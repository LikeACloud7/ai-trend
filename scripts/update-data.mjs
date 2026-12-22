// Incremental collector for accepted-paper lists.
//
// Every run starts from what is already in data/full and only adds to or corrects it:
// a source that is down, blocked or returns a suspiciously short list never erases collected papers.
//
//   REFRESH=auto (default)  re-check venue-years that can still change (current year, unfinished, failed)
//   REFRESH=full            re-check every venue-year
//   ONLY=neurips-2026,...   re-check just these venue-years
//   DETAIL_BUDGET=3000      max per-paper page requests in one run (unfinished venues resume next run)
//   ALLOW_SHRINK=iclr-2023  accept a list that is much shorter than the cached one for these venue-years

import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { CONFERENCES } from './conferences.mjs';
import { compactShard } from './lib/aggregate.mjs';
import { titleKey } from './lib/text.mjs';
import { aclEventUrl, collectAclVenue } from './sources/acl-anthology.mjs';
import {
  fetchVirtualDetail,
  listVirtualVenue,
  topicAreaKeywords,
  virtualListUrl,
  virtualPaperUrl,
} from './sources/virtual-site.mjs';
import { collectPresentations, presentationFromSubtype, presentationSource } from './sources/presentations.mjs';
import { classifyPaper, FIELDS, TOPICS } from './taxonomy.mjs';

const NOW = new Date();
const TODAY = NOW.toISOString().slice(0, 10);
const CURRENT_YEAR = NOW.getUTCFullYear();
const CURRENT_MONTH = NOW.getUTCMonth() + 1;
const YEAR_START = Number.parseInt(process.env.YEAR_START ?? '2023', 10);
const YEAR_END = Number.parseInt(process.env.YEAR_END ?? `${CURRENT_YEAR}`, 10);
const REFRESH = process.env.REFRESH === 'full' ? 'full' : 'auto';
const DETAIL_BUDGET = Number.parseInt(process.env.DETAIL_BUDGET ?? '3000', 10);
const DETAIL_CONCURRENCY = Number.parseInt(process.env.DETAIL_CONCURRENCY ?? '3', 10);
// Accepted lists lose a handful of papers to withdrawals, never a tenth of the venue.
const SHRINK_GUARD = 0.9;

const csvSet = (value) => new Set((value ?? '').split(',').map((item) => item.trim()).filter(Boolean));
const ONLY = process.env.ONLY ? csvSet(process.env.ONLY) : null;
const ALLOW_SHRINK = csvSet(process.env.ALLOW_SHRINK);

const venueKey = (conf, year) => `${conf.id}-${year}`;
// Plain code-point order: the same on every machine, unlike locale-aware comparison.
const byCodePoint = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const range = (start, end) => Array.from({ length: end - start + 1 }, (_, index) => start + index);

async function readJson(path, fallback) {
  try {
    return JSON.parse(await readFile(path, 'utf8'));
  } catch {
    return fallback;
  }
}

function baseStatus(conf, year) {
  const virtual = conf.source === 'virtual';
  return {
    conference: conf.id,
    conferenceName: conf.name,
    year,
    source: virtual ? 'Conference site' : 'ACL Anthology',
    url: virtual ? virtualListUrl(conf, year) : aclEventUrl(conf, year),
  };
}

// Nothing collected yet: either the list is still to come or the venue was not held that year.
function emptyStatus(conf, year) {
  const upcoming = year > CURRENT_YEAR || (year === CURRENT_YEAR && CURRENT_MONTH <= conf.expectedMonth + 2);
  return { ...baseStatus(conf, year), status: upcoming ? 'upcoming' : 'not_published', papers: 0 };
}

function shouldRefresh(conf, year, cached, previous) {
  if (ONLY) return ONLY.has(venueKey(conf, year));
  if (REFRESH === 'full') return true;
  // Anything left unfinished or failing is retried whatever its year.
  if (['error', 'stale', 'partial'].includes(previous?.status)) return true;
  if (cached?.some((paper) => paper.detailsPending)) return true;
  if (!cached?.length) return year >= CURRENT_YEAR - 1;
  if (previous?.status !== 'ok') return true;
  if (year >= CURRENT_YEAR) return true;
  return year === CURRENT_YEAR - 1 && CURRENT_MONTH <= 3;
}

// What a venue-year looks like when this run does not re-check it.
function carryOver(conf, year, cached, previous) {
  if (!cached?.length) {
    return { papers: [], status: previous?.status === 'error' ? previous : emptyStatus(conf, year) };
  }
  const base = previous?.papers === cached.length ? previous : { ...baseStatus(conf, year), status: 'ok', papers: cached.length };
  const pendingDetails = cached.filter((paper) => paper.detailsPending).length;
  return { papers: cached, status: pendingDetails ? { ...base, status: 'partial', pendingDetails } : base };
}

// A refresh that failed or looked unsafe keeps the cached papers and says so.
function keepCached(conf, year, cached, previous, reason) {
  const stillStale = previous?.status === 'stale';
  console.warn(`${conf.name} ${year}: keeping ${cached.length} cached papers (${reason})`);
  return {
    papers: cached,
    status: {
      ...(previous ?? baseStatus(conf, year)),
      status: 'stale',
      papers: cached.length,
      // The first reason and date are kept while the failure lasts, so a flapping error message does not rewrite the file daily.
      note: stillStale ? previous.note : reason,
      staleSince: stillStale ? (previous.staleSince ?? TODAY) : TODAY,
    },
  };
}

function errorStatus(conf, year, previous, error) {
  const stillFailing = previous?.status === 'error';
  console.warn(`${conf.name} ${year}: ${error.message}`);
  return {
    ...baseStatus(conf, year),
    status: 'error',
    papers: 0,
    note: stillFailing ? previous.note : describeError(error),
    errorSince: stillFailing ? (previous.errorSince ?? TODAY) : TODAY,
  };
}

function countByTrack(papers) {
  const counts = new Map();
  for (const paper of papers) counts.set(paper.track, (counts.get(paper.track) ?? 0) + 1);
  return counts;
}

// A whole track can go missing (a volume dropped from the page) while the total still looks plausible.
function shrunkTrack(cached, papers) {
  const after = countByTrack(papers);
  for (const [track, before] of countByTrack(cached)) {
    const now = after.get(track) ?? 0;
    if (now < before * SHRINK_GUARD) return `${track} track has ${now} papers, down from ${before}`;
  }
  return null;
}

function describeError(error) {
  return error?.status ? `HTTP ${error.status}` : String(error?.message ?? error).slice(0, 160);
}

async function processAclVenue(conf, year, cached, previous) {
  let result;
  try {
    result = await collectAclVenue(conf, year);
  } catch (error) {
    if (cached?.length) return keepCached(conf, year, cached, previous, `source request failed: ${describeError(error)}`);
    if (error.status === 404) return { papers: [], status: emptyStatus(conf, year) };
    return { papers: [], status: errorStatus(conf, year, previous, error) };
  }

  const { papers, volumes } = result;
  if (!papers.length) {
    return cached?.length
      ? keepCached(conf, year, cached, previous, 'source returned no papers')
      : { papers: [], status: emptyStatus(conf, year) };
  }
  if (cached?.length && !ALLOW_SHRINK.has(venueKey(conf, year))) {
    const shrunk = shrunkTrack(cached, papers);
    if (shrunk) return keepCached(conf, year, cached, previous, `source page looks incomplete: ${shrunk}`);
  }

  // A markup change can blank a field for every paper at once; what was already collected fills the gap.
  const cachedById = new Map((cached ?? []).map((paper) => [paper.id, paper]));
  for (const paper of papers) {
    const known = cachedById.get(paper.id);
    if (!known) continue;
    if (!paper.abstract && known.abstract) paper.abstract = known.abstract;
    if (!paper.authors.length && known.authors?.length) paper.authors = known.authors;
  }

  const status = { ...baseStatus(conf, year), status: 'ok', papers: papers.length, volumes };
  const withoutAbstract = papers.filter((paper) => !paper.abstract).length;
  if (withoutAbstract > papers.length * 0.2) {
    status.withoutAbstract = withoutAbstract;
    console.log(`::warning title=${conf.name} ${year}::${withoutAbstract} of ${papers.length} papers have no abstract; the page markup may have changed.`);
  }

  console.log(`${conf.name} ${year}: ${papers.length} papers from ${volumes.length} volumes`);
  return { papers, status };
}

function virtualStub(conf, year, item, ordinal) {
  return {
    id: `${conf.id}-${year}-${item.virtualId}`,
    title: item.title,
    authors: [],
    abstract: '',
    year,
    conference: conf.id,
    conferenceName: conf.name,
    track: 'main',
    subtype: 'accepted',
    source: 'Conference site',
    sourceVenueId: `${conf.host}/virtual/${year}`,
    url: virtualPaperUrl(conf, year, item.virtualId),
    keywords: [],
    ordinal,
    virtualId: Number(item.virtualId),
    detailsPending: true,
  };
}

function applyDetail(paper, detail) {
  paper.authors = detail.authors;
  paper.abstract = detail.abstract;
  paper.keywords = topicAreaKeywords(detail.topicArea);
  if (detail.topicArea) paper.topicArea = detail.topicArea;
  if (detail.openreviewId) paper.openreviewId = detail.openreviewId;
  delete paper.detailsPending;
}

async function fetchDetails(conf, year, pending, budget, checkpoint) {
  let cursor = 0;
  let fetched = 0;
  let consecutiveFailures = 0;
  let aborted = false;

  const worker = async () => {
    while (!aborted && budget.remaining > 0) {
      const paper = pending[cursor];
      cursor += 1;
      if (!paper) return;
      budget.remaining -= 1;
      try {
        applyDetail(paper, await fetchVirtualDetail(conf, year, paper.virtualId));
        consecutiveFailures = 0;
        fetched += 1;
        if (fetched % 250 === 0) console.log(`${conf.name} ${year}: details ${fetched}/${pending.length}`);
        if (fetched % 1000 === 0) await checkpoint();
      } catch (error) {
        if (error.status === 404) {
          // The page is gone; keep the listed title and stop asking for it.
          delete paper.detailsPending;
          paper.detailsUnavailable = true;
          continue;
        }
        consecutiveFailures += 1;
        if (consecutiveFailures >= 12) {
          aborted = true;
          console.warn(`${conf.name} ${year}: stopping detail requests after repeated failures (${describeError(error)})`);
        }
      }
    }
  };

  await Promise.all(Array.from({ length: Math.max(1, DETAIL_CONCURRENCY) }, worker));
  return fetched;
}

async function processVirtualVenue(conf, year, cached, previous, budget, otherTrackIds) {
  let listing;
  try {
    listing = await listVirtualVenue(conf, year);
  } catch (error) {
    if (cached?.length) return keepCached(conf, year, cached, previous, `source request failed: ${describeError(error)}`);
    if (error.status === 404) return { papers: [], status: emptyStatus(conf, year) };
    return { papers: [], status: errorStatus(conf, year, previous, error) };
  }

  const key = venueKey(conf, year);
  const { listed, excluded } = listing;
  // Papers already identified as belonging to another track (see resolveAgainstOpenReview) are not asked about again.
  const setAside = new Set(otherTrackIds[key] ?? []);
  const items = listing.items.filter((item) => !setAside.has(Number(item.virtualId)));
  if (setAside.size) excluded.other = setAside.size;
  if (!items.length) {
    return cached?.length
      ? keepCached(conf, year, cached, previous, 'official list is empty')
      : { papers: [], status: emptyStatus(conf, year) };
  }
  if (cached?.length && !ALLOW_SHRINK.has(key)) {
    if (items.length < cached.length * SHRINK_GUARD) {
      return keepCached(conf, year, cached, previous, `official list has only ${items.length} main-track papers`);
    }
    // If a track page came back without its posters, those papers would be counted as main-track.
    for (const [track, before] of Object.entries(previous?.excludedTracks ?? {})) {
      const now = excluded[track] ?? 0;
      if (now < before * SHRINK_GUARD) {
        return keepCached(conf, year, cached, previous, `the ${track} track listing looks incomplete (${now} papers, was ${before})`);
      }
    }
  }

  // The official list decides which papers exist; cached records supply everything already known about them.
  const byVirtualId = new Map();
  const byTitle = new Map();
  for (const record of cached ?? []) {
    if (record.virtualId) byVirtualId.set(String(record.virtualId), record);
    const key = titleKey(record.title);
    if (key && !byTitle.has(key)) byTitle.set(key, record);
  }

  const used = new Set();
  let reused = 0;
  let papers = items.map((item, index) => {
    let record = byVirtualId.get(item.virtualId) ?? byTitle.get(titleKey(item.title));
    if (record && used.has(record)) record = null;
    if (!record) return virtualStub(conf, year, item, index + 1);
    used.add(record);
    reused += 1;
    const merged = { ...record, virtualId: Number(item.virtualId) };
    if (record.source === 'Conference site') merged.title = item.title;
    return merged;
  });

  const pending = papers.filter((paper) => paper.detailsPending);
  const fetched = pending.length
    ? await fetchDetails(conf, year, pending, budget, () => writeFullShard(key, papers))
    : 0;

  // A venue-year first collected from OpenReview already has its complete main-track list. An official
  // entry that matched nothing there is either the same paper under its camera-ready title, which its
  // page links back to, or a paper from a track the site does not list separately (position, journal).
  let relinked = 0;
  const openReviewRecords = (cached ?? []).filter((record) => record.source === 'OpenReview');
  if (openReviewRecords.length) {
    const unmatched = new Map(openReviewRecords.filter((record) => !used.has(record)).map((record) => [record.id, record]));
    papers = papers.flatMap((paper) => {
      if (paper.source !== 'Conference site' || paper.detailsPending) return [paper];
      const known = paper.openreviewId ? unmatched.get(paper.openreviewId) : null;
      if (!known) {
        setAside.add(paper.virtualId);
        return [];
      }
      unmatched.delete(known.id);
      relinked += 1;
      return [{ ...known, title: paper.title, virtualId: paper.virtualId }];
    });
  }
  if (setAside.size) {
    otherTrackIds[key] = [...setAside].sort((a, b) => a - b);
    excluded.other = setAside.size;
  }
  const pendingDetails = papers.filter((paper) => paper.detailsPending).length;

  console.log(
    `${conf.name} ${year}: ${papers.length} main-track papers (${reused} cached, ${fetched} fetched, ${relinked} matched by OpenReview link, ` +
      `${setAside.size} set aside as other tracks, ${pendingDetails} awaiting details)`,
  );

  const status = {
    ...baseStatus(conf, year),
    status: pendingDetails ? 'partial' : 'ok',
    papers: papers.length,
    listed,
  };
  if (Object.keys(excluded).length) status.excludedTracks = excluded;
  if (pendingDetails) status.pendingDetails = pendingDetails;
  return { papers, status };
}

async function writeFullShard(key, papers) {
  await writeFile(`data/full/${key}.json`, `${JSON.stringify(papers, null, 2)}\n`);
}

// Topics are worked out from the title, keywords and abstract on every run, so the archive in data/full
// holds collected facts only and a taxonomy edit does not rewrite it.
function withoutTopics(paper) {
  const { primaryCategory, categories, categoryScores, ...rest } = paper;
  return rest;
}

// Oral and spotlight lists appear around the conference itself, weeks after the accepted list, and keep
// changing until it is over. A failed or shrunken answer keeps what is already known.
async function refreshPresentations(venues, marks) {
  const due = [...venues.values()].filter(({ conf, year, papers }) => {
    if (!papers.length || !presentationSource(conf, year)) return false;
    if (ONLY) return ONLY.has(venueKey(conf, year));
    if (!marks[venueKey(conf, year)]) return true;
    return year >= (REFRESH === 'full' ? CURRENT_YEAR - 1 : CURRENT_YEAR);
  });

  await Promise.all(
    due.map(async ({ conf, year, papers }) => {
      const key = venueKey(conf, year);
      const known = marks[key];
      try {
        const found = await collectPresentations(conf, year, papers);
        const total = found.oral.length + found.spotlight.length;
        const before = (known?.oral.length ?? 0) + (known?.spotlight.length ?? 0);
        if (!total) return;
        if (total < before * SHRINK_GUARD) {
          console.warn(`${conf.name} ${year}: keeping ${before} oral and spotlight marks, the source now lists ${total}`);
          return;
        }
        marks[key] = { source: presentationSource(conf, year).page, oral: found.oral.sort(byCodePoint), spotlight: found.spotlight.sort(byCodePoint) };
        console.log(`${conf.name} ${year}: ${found.oral.length} orals, ${found.spotlight.length} spotlights (${found.unmatched.length} listed titles match no main-track paper)`);
      } catch (error) {
        console.warn(`${conf.name} ${year}: oral and spotlight list not refreshed (${describeError(error)})`);
      }
    }),
  );
}

async function main() {
  await mkdir('data/full', { recursive: true });
  await mkdir('public/data/papers', { recursive: true });

  const previousStatuses = new Map(
    (await readJson('data/source-status.json', [])).map((status) => [`${status.conference}-${status.year}`, status]),
  );
  const collectionLog = await readJson('data/collection-log.json', {});
  const otherTrackIds = await readJson('data/other-track-ids.json', {});
  const presentationMarks = await readJson('data/presentations.json', {});
  const previousSummary = await readJson('public/data/summary.json', null);
  const years = range(YEAR_START, YEAR_END);
  const budget = { remaining: DETAIL_BUDGET };
  const venues = new Map();

  const processFamily = async (conferences, orderedYears) => {
    for (const year of orderedYears) {
      for (const conf of conferences) {
        if (year < (conf.firstYear ?? 0)) continue;
        const key = venueKey(conf, year);
        const cached = await readJson(`data/full/${key}.json`, null);
        const previous = previousStatuses.get(key);
        const before = cached?.length ?? 0;
        const beforeJson = cached ? JSON.stringify(cached) : '';

        let outcome;
        if (!shouldRefresh(conf, year, cached, previous)) {
          outcome = carryOver(conf, year, cached, previous);
        } else if (conf.source === 'virtual') {
          outcome = await processVirtualVenue(conf, year, cached, previous, budget, otherTrackIds);
        } else {
          outcome = await processAclVenue(conf, year, cached, previous);
        }

        venues.set(key, { conf, year, before, beforeJson, ...outcome });
      }
    }
  };

  // Newest years first so a limited detail budget goes to freshly published lists.
  const newestFirst = [...years].reverse();
  await Promise.all([
    processFamily(CONFERENCES.filter((conf) => conf.source === 'acl'), newestFirst),
    processFamily(CONFERENCES.filter((conf) => conf.source === 'virtual'), newestFirst),
  ]);

  await refreshPresentations(venues, presentationMarks);

  const mainPapers = [];
  const changes = [];
  let anyShardChanged = false;

  // The two source families finish in whatever order the network allows; everything written below
  // follows the registry order instead, so identical data always produces identical files.
  const orderedKeys = CONFERENCES.flatMap((conf) => years.map((year) => venueKey(conf, year))).filter((key) => venues.has(key));
  for (const key of orderedKeys) {
    const venue = venues.get(key);
    const seen = new Set();
    venue.papers = venue.papers
      .filter((paper) => {
        if (!paper.title || seen.has(paper.id)) return false;
        seen.add(paper.id);
        return true;
      })
      .map(withoutTopics)
      .sort((a, b) => byCodePoint(a.track, b.track) || byCodePoint(a.title, b.title) || byCodePoint(a.id, b.id));
    venue.status.papers = venue.papers.length;

    if (!venue.papers.length) continue;
    // The site covers the main conference; Findings stay in data/full only.
    const marks = presentationMarks[key];
    const orals = new Set(marks?.oral);
    const spotlights = new Set(marks?.spotlight);
    venue.main = venue.papers
      .filter((paper) => paper.track === 'main')
      .map((paper) => ({
        ...paper,
        presentation: orals.has(paper.id) ? 'oral' : spotlights.has(paper.id) ? 'spotlight' : presentationFromSubtype(paper.subtype),
        topics: classifyPaper(paper).topics,
      }));
    mainPapers.push(...venue.main);

    const changed = JSON.stringify(venue.papers) !== venue.beforeJson;
    if (changed) {
      await writeFullShard(key, venue.papers);
      anyShardChanged = true;
    }

    const entry = collectionLog[key] ?? { firstCollectedAt: TODAY };
    if (changed || !collectionLog[key]) entry.lastChangedAt = TODAY;
    entry.papers = venue.papers.length;
    collectionLog[key] = entry;

    if (!venue.before) changes.push({ venue: key, name: `${venue.conf.name} ${venue.year}`, type: 'added', before: 0, after: venue.papers.length });
    else if (venue.before !== venue.papers.length) {
      changes.push({ venue: key, name: `${venue.conf.name} ${venue.year}`, type: 'updated', before: venue.before, after: venue.papers.length });
    } else if (changed) {
      changes.push({ venue: key, name: `${venue.conf.name} ${venue.year}`, type: 'refreshed', before: venue.before, after: venue.papers.length });
    }
  }

  const topicIndex = new Map(TOPICS.map((topic, index) => [topic.id, index]));

  const hash = createHash('sha256');
  const written = new Set();
  const venueSummaries = [];
  for (const conf of CONFERENCES) {
    for (const year of years) {
      const key = venueKey(conf, year);
      const venue = venues.get(key);
      if (!venue) continue;
      const main = venue.main ?? [];
      const summary = { ...venue.status, papers: main.length };
      if (main.length) {
        const file = `papers/${key}.json`;
        const body = `${JSON.stringify(compactShard(conf.id, year, main, topicIndex))}\n`;
        await writeFile(`public/data/${file}`, body);
        written.add(`${key}.json`);
        hash.update(body);
        Object.assign(summary, {
          file,
          oral: main.filter((paper) => paper.presentation === 'oral').length,
          spotlight: main.filter((paper) => paper.presentation === 'spotlight').length,
          firstCollectedAt: collectionLog[key].firstCollectedAt,
          lastChangedAt: collectionLog[key].lastChangedAt,
        });
      }
      hash.update(JSON.stringify(venue.status));
      venueSummaries.push(summary);
    }
  }

  for (const name of await readdir('public/data/papers')) {
    if (name.endsWith('.json') && !written.has(name)) await rm(`public/data/papers/${name}`);
  }

  const fields = [...FIELDS.map(({ id, label }) => ({ id, label })), { id: 'other', label: 'Other' }];
  hash.update(JSON.stringify([fields, TOPICS]));
  const contentHash = hash.digest('hex').slice(0, 16);
  // The timestamp marks the last real change, so a run that finds nothing new leaves every file untouched.
  const unchanged = !anyShardChanged && previousSummary?.contentHash === contentHash;
  const generatedAt = unchanged ? previousSummary.generatedAt : NOW.toISOString();
  // `changes` describes the run that last altered the data, so a quiet run rewrites nothing.
  const previousRun = await readJson('data/run-summary.json', null);
  const reportedChanges = unchanged && Array.isArray(previousRun?.changes) ? previousRun.changes : changes;

  const statuses = orderedKeys.map((key) => venues.get(key).status);
  const summary = {
    schema: 3,
    generatedAt,
    contentHash,
    yearStart: YEAR_START,
    yearEnd: YEAR_END,
    totalPapers: mainPapers.length,
    conferences: CONFERENCES.map(({ id, name, host, expectedMonth, irregular }) => ({ id, name, host, expectedMonth, irregular })),
    years: [...new Set(mainPapers.map((paper) => paper.year))].sort((a, b) => a - b),
    fields,
    topics: TOPICS,
    venues: venueSummaries,
  };

  await writeFile('public/data/summary.json', `${JSON.stringify(summary)}\n`);
  await writeFile('data/source-status.json', `${JSON.stringify(statuses, null, 2)}\n`);
  await writeFile('data/collection-log.json', `${JSON.stringify(collectionLog, null, 2)}\n`);
  await writeFile(
    'data/other-track-ids.json',
    `${JSON.stringify(Object.fromEntries(Object.entries(otherTrackIds).sort(([a], [b]) => byCodePoint(a, b))))}\n`,
  );
  await writeFile(
    'data/presentations.json',
    `${JSON.stringify(Object.fromEntries(Object.entries(presentationMarks).sort(([a], [b]) => byCodePoint(a, b))), null, 1)}\n`,
  );
  await writeFile(
    'data/run-summary.json',
    `${JSON.stringify(
      {
        generatedAt,
        totalPapers: mainPapers.length,
        yearStart: YEAR_START,
        yearEnd: YEAR_END,
        changes: reportedChanges,
        fullDataShards: [...venues.entries()]
          .filter(([, venue]) => venue.papers.length)
          .map(([key]) => `data/full/${key}.json`)
          .sort(),
        collected: statuses.filter((status) => status.status === 'ok'),
        needsAttention: statuses.filter((status) => ['partial', 'stale', 'error'].includes(status.status)),
        notAvailable: statuses.filter((status) => ['upcoming', 'not_published'].includes(status.status)),
      },
      null,
      2,
    )}\n`,
  );

  for (const status of statuses) {
    if (['stale', 'error'].includes(status.status)) {
      console.log(`::warning title=${status.conferenceName} ${status.year}::${status.status}: ${status.note ?? 'refresh failed'}`);
    }
  }
  const changeText = changes.length
    ? changes
        .map((change) => (change.type === 'refreshed' ? `${change.name} details refreshed` : `${change.name} ${change.type} (${change.before} → ${change.after})`))
        .join(', ')
    : 'nothing changed';
  console.log(`Wrote ${mainPapers.length} main-track papers across ${written.size} venue-years; ${changeText}.`);
  if (budget.remaining <= 0) console.log('Detail budget used up; remaining papers will be completed on the next run.');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
