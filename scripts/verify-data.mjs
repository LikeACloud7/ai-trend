// Checks that the generated data is internally consistent and that a run did not
// silently lose a venue-year that was already collected. Run after `npm run data:update`.

import { execFileSync } from 'node:child_process';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const PUBLIC_DIR = 'public/data';
const FULL_DIR = 'data/full';
const KNOWN_STATUSES = new Set(['ok', 'partial', 'stale', 'upcoming', 'not_published', 'error']);
// ALLOW_SHRINK=iclr-2023,… acknowledges an intended drop, the same switch the collector uses.
const allowShrink = new Set((process.env.ALLOW_SHRINK ?? '').split(',').map((item) => item.trim()).filter(Boolean));

const problems = [];
function check(condition, message) {
  if (!condition) problems.push(message);
}

async function readJson(file) {
  return JSON.parse(await readFile(file, 'utf8'));
}

function previousSummary() {
  try {
    const text = execFileSync('git', ['show', `HEAD:${PUBLIC_DIR}/summary.json`], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      maxBuffer: 64 * 1024 * 1024,
    });
    const summary = JSON.parse(text);
    return summary.schema === 3 ? summary : null;
  } catch {
    return null; // not a git checkout, or the committed data predates this format
  }
}

const summary = await readJson(path.join(PUBLIC_DIR, 'summary.json'));
const venueKey = (venue) => `${venue.conference}-${venue.year}`;

check(summary.schema === 3, `summary.json has schema ${summary.schema}, expected 3`);
check(summary.yearStart >= 2023, `summary starts at ${summary.yearStart}, before 2023`);
check(summary.totalPapers > 0, 'summary reports no papers');
check(summary.topics.at(-1)?.id === 'other', 'the "other" topic is missing');

const conferenceIds = new Set(summary.conferences.map((conference) => conference.id));
const fieldIds = new Set(summary.fields.map((field) => field.id));
for (const topic of summary.topics) check(fieldIds.has(topic.field), `topic ${topic.id} belongs to unknown field "${topic.field}"`);
check(new Set(summary.topics.map((topic) => topic.id)).size === summary.topics.length, 'a topic id is used twice');

// 1. venue list
const seenVenues = new Set();
for (const venue of summary.venues) {
  const key = venueKey(venue);
  check(!seenVenues.has(key), `${key} is listed twice`);
  seenVenues.add(key);
  check(conferenceIds.has(venue.conference), `${key} belongs to an unknown conference`);
  check(venue.year >= summary.yearStart && venue.year <= summary.yearEnd, `${key} is outside ${summary.yearStart}–${summary.yearEnd}`);
  check(KNOWN_STATUSES.has(venue.status), `${key} has unknown status "${venue.status}"`);
  check(Number.isInteger(venue.papers) && venue.papers >= 0, `${key} has an invalid paper count`);
  if (venue.papers > 0) check(Boolean(venue.file), `${key} has papers but no shard file`);
  if (['upcoming', 'not_published'].includes(venue.status)) check(venue.papers === 0, `${key} is "${venue.status}" but has papers`);
}
check(summary.venues.some((venue) => venue.status === 'ok'), 'no venue was collected successfully');
check(
  summary.venues.reduce((sum, venue) => sum + venue.papers, 0) === summary.totalPapers,
  'venue paper counts do not add up to totalPapers',
);

// 2. shards: the browser copy holds exactly the main-track papers of the full archive, in the same order
let pending = 0;
for (const venue of summary.venues.filter((item) => item.papers > 0)) {
  const key = venueKey(venue);
  let shard;
  let full;
  try {
    shard = await readJson(path.join(PUBLIC_DIR, venue.file));
    full = await readJson(path.join(FULL_DIR, `${key}.json`));
  } catch (error) {
    problems.push(`${key}: cannot read its shards (${error.message})`);
    continue;
  }

  check(shard.conference === venue.conference && shard.year === venue.year, `${key}: shard is labelled ${shard.conference}-${shard.year}`);
  check(shard.rows.length === venue.papers, `${key}: shard has ${shard.rows.length} rows, summary says ${venue.papers}`);
  const main = full.filter((paper) => paper.track === 'main');
  check(main.length === venue.papers, `${key}: full archive has ${main.length} main-track papers, summary says ${venue.papers}`);
  check(shard.rows.every((row, index) => row[0] === main[index]?.id), `${key}: shard and full archive list different papers`);
  const marked = (index) => shard.rows.filter((row) => row[3] === index).length;
  check(marked(1) === venue.oral && marked(2) === venue.spotlight, `${key}: oral or spotlight counts differ from the summary`);

  const ids = new Set();
  let venuePending = 0;
  for (const row of shard.rows) {
    const [id, title, authors, presentation, topics, keywords, source, isPending] = row;
    if (!id || !title) problems.push(`${key}: a row is missing its id or title (${JSON.stringify(row).slice(0, 80)})`);
    if (ids.has(id)) problems.push(`${key}: duplicate paper id ${id}`);
    ids.add(id);
    if (!Array.isArray(authors) || !Array.isArray(topics) || !Array.isArray(keywords)) problems.push(`${key}: ${id} has malformed list fields`);
    if (![0, 1, 2].includes(presentation)) problems.push(`${key}: ${id} has presentation ${presentation}`);
    if (!topics.length || topics.some((index) => !summary.topics[index])) problems.push(`${key}: ${id} has topics ${JSON.stringify(topics)}`);
    if (![0, 1, 2].includes(source)) problems.push(`${key}: ${id} has source index ${source}`);
    if (isPending) venuePending += 1;
    if (problems.length > 60) break;
  }
  pending += venuePending;
  if (venue.status === 'ok') check(venuePending === 0, `${key}: status is ok but ${venuePending} papers still await details`);

  // A parser that silently stops finding a field shows up here before it reaches the charts.
  const settled = full.filter((paper) => !paper.detailsPending && !paper.detailsUnavailable);
  const blank = settled.filter((paper) => !paper.abstract && !paper.authors?.length).length;
  const noAbstract = settled.filter((paper) => !paper.abstract).length;
  check(blank <= settled.length * 0.02, `${key}: ${blank} of ${settled.length} collected papers have neither authors nor an abstract`);
  check(noAbstract <= settled.length * 0.5, `${key}: ${noAbstract} of ${settled.length} collected papers have no abstract`);
}

// 3. no stray shard files
const listed = new Set(summary.venues.filter((venue) => venue.file).map((venue) => path.basename(venue.file)));
for (const file of await readdir(path.join(PUBLIC_DIR, 'papers'))) {
  if (file.endsWith('.json')) check(listed.has(file), `public/data/papers/${file} is not referenced by summary.json`);
}

// 4. nothing that was already collected may vanish or collapse
const previous = previousSummary();
if (previous) {
  const current = new Map(summary.venues.map((venue) => [venueKey(venue), venue]));
  for (const before of previous.venues.filter((venue) => venue.papers > 0)) {
    const key = venueKey(before);
    if (before.year < summary.yearStart || before.year > summary.yearEnd || allowShrink.has(key)) continue;
    const after = current.get(key);
    check(Boolean(after) && after.papers > 0, `${key} had ${before.papers} papers in the last commit and now has none`);
    if (after?.papers > 0) {
      check(after.papers >= before.papers * 0.9, `${key} shrank from ${before.papers} to ${after.papers} papers (set ALLOW_SHRINK=${key} if intended)`);
      const marksBefore = before.oral + before.spotlight;
      check(after.oral + after.spotlight >= marksBefore * 0.9, `${key} lost oral or spotlight marks (${marksBefore} to ${after.oral + after.spotlight})`);
    }
  }
}

if (problems.length) {
  console.error(`Data verification failed with ${problems.length} problem${problems.length === 1 ? '' : 's'}:`);
  for (const problem of problems.slice(0, 60)) console.error(`  - ${problem}`);
  process.exit(1);
}

const collected = summary.venues.filter((venue) => venue.papers > 0).length;
console.log(
  `Verified ${summary.totalPapers} main-track papers in ${collected} venue-years (${summary.yearStart}–${summary.yearEnd})` +
    `${pending ? `, ${pending} still awaiting details` : ''}` +
    `${previous ? '; nothing collected earlier was lost' : '; no earlier commit in this format to compare against'}.`,
);
