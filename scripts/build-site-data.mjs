// Prepares the files the site loads besides the paper lists: abstracts for the reader pane, in small files so
// opening a paper costs one short request, and the counts behind the trends view. Both are derived from
// data/full and public/data/papers, so they are generated before `dev` and `build` and not committed.

import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { cleanTitle, PRESENTATIONS, ROWS_PER_ABSTRACT_FILE } from './lib/aggregate.mjs';
import { buildTrends } from './lib/trends.mjs';

const ABSTRACTS = 'public/data/abstracts';
const readJson = async (file) => JSON.parse(await readFile(file, 'utf8'));
const summary = await readJson('public/data/summary.json');

await rm(ABSTRACTS, { recursive: true, force: true });
const sources = await Promise.all(
  summary.venues
    .filter((venue) => venue.papers)
    .map(async ({ conference, year, file }) => {
      const key = `${conference}-${year}`;
      const papers = (await readJson(`data/full/${key}.json`)).filter((paper) => paper.track === 'main');
      const { rows } = await readJson(`public/data/${file}`);

      await mkdir(`${ABSTRACTS}/${key}`, { recursive: true });
      for (let start = 0; start < papers.length; start += ROWS_PER_ABSTRACT_FILE) {
        const chunk = papers.slice(start, start + ROWS_PER_ABSTRACT_FILE);
        const body = Object.fromEntries(chunk.map((paper) => [paper.id, [cleanTitle(paper.abstract), paper.keywords ?? [], paper.openreviewId ?? '']]));
        await writeFile(`${ABSTRACTS}/${key}/${start / ROWS_PER_ABSTRACT_FILE}.json`, JSON.stringify(body));
      }

      // Rows and records are in the same order; verify-data.mjs checks that.
      const marked = papers.map((paper, index) => ({
        ...paper,
        presentation: PRESENTATIONS[rows[index][3]],
        topics: rows[index][4].map((topic) => summary.topics[topic].id),
      }));
      return { conference, year, papers: marked };
    }),
);

const trends = JSON.stringify(buildTrends(sources, summary.topics));
await writeFile('public/data/trends.json', trends);
console.log(`Prepared abstracts for ${summary.totalPapers} papers and ${Math.round(trends.length / 1024)} KB of trend counts.`);
