// Which accepted papers were chosen as orals or spotlights.
//
// OpenReview-era records already carry the decision in their subtype. Everything else comes from lists the
// conferences publish themselves:
//   virtual   /virtual/<year>/events/oral and …/spotlight… on the ICLR, ICML, NeurIPS and COLM sites
//   pages     ICLR 2023 prints "top 5% paper" / "top 25% paper" on each paper's own page
//   archive   COLM's accepted-paper archive marks spotlights with a badge
//   sheet     the public programme spreadsheets linked from the ACL, EMNLP and NAACL programme pages
//
// Results are kept in data/presentations.json by paper id, so a source that later disappears or fails
// never takes a paper's oral or spotlight mark away.

import { fetchText } from '../lib/http.mjs';
import { titleKey } from '../lib/text.mjs';
import { decodeHtml } from '../taxonomy.mjs';

const sheet = (page, id, gid, title, where) => ({ kind: 'sheet', page, id, gid, title, where });

// `title` is the column holding the paper title; `where` keeps main-conference orals only.
const SOURCES = {
  'acl-2025': sheet('https://2025.aclweb.org/program/', '1O-n3HPvv8vY0L_kjyP5AtRTcWWjqLk2deCYtrMgCGw4', '580461323', 'B', "F contains 'Oral' and A contains 'MAIN'"),
  'acl-2026': sheet('https://2026.aclweb.org/program/', '16ZuzEVhY1BAeZGK9LJskLcvqacy-7YuoAaK1yXoRcFQ', '0', 'B', "J contains 'Oral Session' and A contains 'MAIN'"),
  'emnlp-2023': sheet('https://2023.emnlp.org/program/', '1CB9fsADV_U2Dce6Pe47AT-OlmyTOXkEmYqEqt8RMH5c', '1086044152', 'G', 'G is not null'),
  'emnlp-2026': sheet('https://2026.emnlp.org/program/', '1aXGTy_7Xeh-OXIs3iJSbDpUsZ6YhbfA76b17kBZH0Yk', '943432490', 'B', "lower(C) = 'oral' and A contains 'MAIN'"),
  'naacl-2025': sheet('https://2025.naacl.org/program/overview/', '1SXIF0ovLudQ4UvR0nTyagDcgnn9zdulhUY578mvQpRk', '1679189789', 'G', "D = 'Oral' and B = 'Main'"),
  'colm-2024': { kind: 'archive', page: 'https://colmweb.org/2024/AcceptedPapers.html' },
  'colm-2025': { kind: 'archive', page: 'https://colmweb.org/2025/AcceptedPapers.html' },
  'iclr-2023': { kind: 'pages', page: 'https://iclr.cc/virtual/2023/papers.html' },
};

export function presentationSource(conf, year) {
  const known = SOURCES[`${conf.id}-${year}`];
  if (known) return known;
  // Orals sit on the conference site; the lists before 2026 are already in the OpenReview records.
  if (conf.source === 'virtual' && year >= 2026) return { kind: 'virtual', page: `https://${conf.host}/virtual/${year}/events/oral` };
  return null;
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char !== '"') cell += char;
      else if (text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === ',') {
      row.push(cell);
      cell = '';
    } else if (char === '\n') {
      rows.push([...row, cell]);
      row = [];
      cell = '';
    } else if (char !== '\r') cell += char;
  }
  if (cell || row.length) rows.push([...row, cell]);
  return rows;
}

async function sheetTitles(source) {
  // Only the title column of the matching rows is requested; the sheets also hold presenter details nobody needs here.
  const query = encodeURIComponent(`select ${source.title} where ${source.where}`);
  const url = `https://docs.google.com/spreadsheets/d/${source.id}/gviz/tq?tqx=out:csv&headers=0&gid=${source.gid}&tq=${query}`;
  const text = await fetchText(url, { accept: 'text/csv' });
  if (/^\s*</.test(text)) throw new Error('programme sheet did not answer with rows');
  return parseCsv(text).map((row) => row[0]?.trim()).filter((title) => title && !/^(paper )?title$/i.test(title));
}

// Event cards: <a href="/virtual/2026/oral/123">Title</a>. A spotlight page can list posters, so every link type counts.
function cardTitles(html, year) {
  const titles = new Set();
  const regex = new RegExp(`href="/virtual/${year}/(?:loc/[^/"]+/)?(?:oral|poster|spotlight)/\\d+"[^>]*>([\\s\\S]*?)</a>`, 'g');
  for (const match of html.matchAll(regex)) {
    const title = decodeHtml(match[1]);
    if (title && title !== 'View full details') titles.add(title);
  }
  return [...titles];
}

async function virtualTitles(conf, year) {
  const base = `https://${conf.host}/virtual/${year}`;
  const home = await fetchText(`${base}/papers.html`);
  const locations = [...new Set([...home.matchAll(new RegExp(`/virtual/${year}/loc/([a-z0-9_-]+)`, 'gi'))].map((match) => match[1]))];
  const slugs = [...new Set([...home.matchAll(new RegExp(`href="/virtual/${year}/(?:loc/[^/"]+/)?events/([^"/?#]+)"`, 'g'))].map((match) => match[1]))];

  const collect = async (slug) => {
    const paths = locations.length ? locations.map((location) => `${base}/loc/${location}/events/${slug}`) : [`${base}/events/${slug}`];
    const titles = [];
    for (const path of paths) titles.push(...cardTitles(await fetchText(path), year));
    return titles;
  };

  const oral = slugs.includes('oral') ? await collect('oral') : [];
  const spotlight = [];
  for (const slug of slugs.filter((item) => /spotlight/i.test(item))) spotlight.push(...(await collect(slug)));
  // The site's current title for each paper: records first collected from OpenReview may carry an older one.
  const siteTitles = [...home.matchAll(new RegExp(`<li><a href="/virtual/${year}/poster/(\\d+)">([\\s\\S]*?)</a></li>`, 'g'))].map((match) => [
    Number(match[1]),
    decodeHtml(match[2]),
  ]);
  return { oral, spotlight, siteTitles };
}

async function archiveTitles(source) {
  const html = await fetchText(source.page);
  const spotlight = [...html.matchAll(/Spotlight\s*<\/span>\s*<a href="[^"]*"[^>]*>([\s\S]*?)<\/a>/g)].map((match) => decodeHtml(match[1]));
  return { oral: [], spotlight };
}

const words = (key) => new Set(key.split(' '));

function overlap(a, b) {
  let shared = 0;
  for (const word of a) if (b.has(word)) shared += 1;
  return shared / (a.size + b.size - shared);
}

// Programme titles predate the camera-ready version, so a title without an exact match falls back to the one
// paper that shares most of its words.
function matchTitles(titles, papers, siteTitles = []) {
  const byKey = new Map();
  const byVirtualId = new Map(papers.map((paper) => [paper.virtualId, paper.id]));
  for (const [virtualId, title] of siteTitles) if (byVirtualId.has(virtualId)) byKey.set(titleKey(title), byVirtualId.get(virtualId));
  for (const paper of papers) byKey.set(titleKey(paper.title), paper.id);
  const candidates = papers.map((paper) => ({ id: paper.id, words: words(titleKey(paper.title)) }));
  const ids = new Set();
  const unmatched = [];
  for (const title of titles) {
    const key = titleKey(title);
    if (!key) continue;
    if (byKey.has(key)) {
      ids.add(byKey.get(key));
      continue;
    }
    const wanted = words(key);
    let best = null;
    for (const candidate of candidates) {
      const score = overlap(wanted, candidate.words);
      if (!best || score > best.score) best = { id: candidate.id, score };
    }
    if (wanted.size >= 4 && best?.score >= 0.6) ids.add(best.id);
    else unmatched.push(title);
  }
  return { ids, unmatched };
}

async function pageMarks(papers, year, host) {
  const oral = [];
  const spotlight = [];
  for (const paper of papers) {
    if (paper.subtype === 'poster' || !paper.virtualId) continue;
    const html = await fetchText(`https://${host}/virtual/${year}/poster/${paper.virtualId}`);
    if (/top 5% paper/i.test(html)) oral.push(paper.id);
    else if (/top 25% paper/i.test(html)) spotlight.push(paper.id);
  }
  return { oral, spotlight, unmatched: [] };
}

// Returns { oral: [ids], spotlight: [ids], unmatched: [titles] } for one venue-year.
export async function collectPresentations(conf, year, papers) {
  const source = presentationSource(conf, year);
  const main = papers.filter((paper) => paper.track === 'main');
  if (source.kind === 'pages') return pageMarks(main, year, conf.host);

  let titles;
  if (source.kind === 'sheet') titles = { oral: await sheetTitles(source), spotlight: [] };
  else if (source.kind === 'archive') titles = await archiveTitles(source);
  else titles = await virtualTitles(conf, year);

  const oral = matchTitles(titles.oral, main, titles.siteTitles);
  const spotlight = matchTitles(titles.spotlight, main, titles.siteTitles);
  // ICML lists its orals among the spotlight posters as well; the higher distinction is the one shown.
  for (const id of oral.ids) spotlight.ids.delete(id);
  return { oral: [...oral.ids], spotlight: [...spotlight.ids], unmatched: [...oral.unmatched, ...spotlight.unmatched] };
}

// "ICML 2023 OralPoster", "spotlight" and the like, from OpenReview's venue strings.
export function presentationFromSubtype(subtype) {
  if (/oral/i.test(subtype ?? '')) return 'oral';
  if (/spotlight/i.test(subtype ?? '')) return 'spotlight';
  return null;
}
