// Prepares the files the site loads. They are derived from data/full and public/data, so they are generated
// before `dev` and `build` and not committed:
//   start.json       what the first screen shows; vite.config.js puts it inside index.html
//   browse/<venue>   titles, topics and marks: enough to filter and count
//   people/<venue>   authors and keywords, which only a text search and the list rows need
//   abstracts/<venue>/<n>.json   small files, so opening a paper costs one short request
//   trends.json      the counts behind the trends view

import { createHash } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { emptyFilters, search } from '../src/filters.js';
import { addPeople, byGroupAndOrder, venueDecoder } from '../src/papers.js';
import { cleanTitle, PRESENTATIONS, ROWS_PER_ABSTRACT_FILE } from './lib/aggregate.mjs';
import { buildTrends } from './lib/trends.mjs';

const OUT = 'public/data';
const FIRST_ROWS = 40;
const readJson = async (file) => JSON.parse(await readFile(file, 'utf8'));
const versionOf = (...bodies) => bodies.reduce((hash, body) => hash.update(body), createHash('sha256')).digest('hex').slice(0, 10);
const summary = await readJson(`${OUT}/summary.json`);

await Promise.all(['abstracts', 'browse', 'people'].map((name) => rm(`${OUT}/${name}`, { recursive: true, force: true })));
await Promise.all(['browse', 'people'].map((name) => mkdir(`${OUT}/${name}`, { recursive: true })));

const editions = await Promise.all(
  summary.venues
    .filter((venue) => venue.papers)
    .map(async (venue) => {
      const { conference, year, file } = venue;
      const key = `${conference}-${year}`;
      const papers = (await readJson(`data/full/${key}.json`)).filter((paper) => paper.track === 'main');
      const { rows } = await readJson(`${OUT}/${file}`);
      const column = (index) => rows.map((row) => row[index]);
      const browse = { ids: column(0), titles: column(1), marks: column(3), topics: column(4), sources: column(6) };
      const people = { authors: column(2), keywords: column(5) };

      // Rows and records are in the same order; verify-data.mjs checks that.
      const abstracts = papers.map((paper) => [cleanTitle(paper.abstract), paper.keywords ?? [], paper.openreviewId ?? '']);
      const version = versionOf(JSON.stringify([browse, people, abstracts]));
      await mkdir(`${OUT}/abstracts/${key}`, { recursive: true });
      await Promise.all([
        writeFile(`${OUT}/browse/${key}.json`, JSON.stringify({ version, ...browse })),
        writeFile(`${OUT}/people/${key}.json`, JSON.stringify({ version, ...people })),
        ...Array.from({ length: Math.ceil(papers.length / ROWS_PER_ABSTRACT_FILE) }, (_, index) => {
          const start = index * ROWS_PER_ABSTRACT_FILE;
          const body = Object.fromEntries(papers.slice(start, start + ROWS_PER_ABSTRACT_FILE).map((paper, offset) => [paper.id, abstracts[start + offset]]));
          return writeFile(`${OUT}/abstracts/${key}/${index}.json`, JSON.stringify(body));
        }),
      ]);

      const marked = papers.map((paper, index) => ({ ...paper, presentation: PRESENTATIONS[rows[index][3]], topics: rows[index][4].map((topic) => summary.topics[topic].id) }));
      return { venue: { ...venue, version }, rows, abstracts, source: { conference, year, papers: marked } };
    }),
);

const trends = JSON.stringify(buildTrends(editions.map(({ source }) => source), summary.topics));
await writeFile(`${OUT}/trends.json`, trends);

// The unfiltered list, worked out with the same code the browser runs.
const rowOf = new Map();
const everything = editions.flatMap(({ venue, rows, abstracts }) => {
  const decode = venueDecoder(summary, venue);
  return rows.map(([id, title, authors, mark, topics, keywords, source], index) => {
    const paper = decode(index, id, title, mark, topics, source);
    addPeople(paper, authors, keywords);
    rowOf.set(paper, { venue: `${venue.conference}-${venue.year}`, row: [index, id, title, mark, topics, source, authors, keywords], abstract: abstracts[index] });
    return paper;
  });
});
const { matches, total, counts, yearTotals } = search(everything.sort(byGroupAndOrder), emptyFilters());
const first = matches.slice(0, FIRST_ROWS).map((paper) => rowOf.get(paper));
const versions = new Map(editions.map(({ venue }) => [venue.file, venue.version]));
const start = {
  summary: { ...summary, venues: summary.venues.map((venue) => ({ ...venue, version: versions.get(venue.file) })) },
  trendsVersion: versionOf(trends),
  total,
  counts: Object.fromEntries(Object.entries(counts).map(([name, value]) => [name, value instanceof Map ? [...value] : value])),
  yearTotals: [...yearTotals],
  rows: first.map(({ venue, row }) => [venue, ...row]),
  // The reader pane opens on the first paper.
  abstract: first[0].abstract,
};
await writeFile(`${OUT}/start.json`, JSON.stringify(start));
console.log(`Prepared ${total} papers in ${editions.length} lists, their abstracts and ${Math.round(trends.length / 1024)} KB of trend counts.`);
