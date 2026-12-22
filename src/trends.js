import { useEffect, useState } from 'react';
import { fetchJson } from './data.js';
import { plainWords } from './words.js';

// A change counts as real when it is unlikely to be chance (about 1 in 100) …
const SURE = 2.58;
// … and, for topics, when counting only each paper's main topic points the same way. Papers carry slightly more
// topics every year, which alone makes most shares creep up.

export function useTrends(wanted) {
  const [state, setState] = useState({ trends: null, failed: false });
  useEffect(() => {
    if (!wanted || state.trends) return;
    fetchJson('trends.json').then(
      (trends) => setState({ trends, failed: false }),
      () => setState({ trends: null, failed: true }),
    );
  }, [wanted, state.trends]);
  return state;
}

function zScore(before, beforeTotal, after, afterTotal) {
  if (!beforeTotal || !afterTotal) return 0;
  const pooled = (before + after) / (beforeTotal + afterTotal);
  const spread = Math.sqrt(pooled * (1 - pooled) * (1 / beforeTotal + 1 / afterTotal));
  return spread ? (after / afterTotal - before / beforeTotal) / spread : 0;
}

// Everything the trends view shows for one choice of venues. Shares compare the first and the last year, so they
// use only venues held in both; a venue missing from one of them would shift every share by its absence.
export function scopeTrends(trends, venues, summary) {
  const editions = trends.editions.map((edition, index) => ({ ...edition, index })).filter((edition) => !venues.size || venues.has(edition.conference));
  const years = trends.years.filter((year) => editions.some((edition) => edition.year === year));
  const first = years[0];
  const last = years.at(-1);
  const heldIn = (conference, year) => editions.some((edition) => edition.conference === conference && edition.year === year);
  const compared = editions.filter(({ conference }) => heldIn(conference, first) && heldIn(conference, last));
  const leftOut = summary.conferences.filter(({ id }) => heldIn(id, first) && !heldIn(id, last)).map(({ name }) => name);

  const add = (counts, year, from = compared) => from.reduce((sum, edition) => (edition.year === year ? sum + (counts?.[edition.index] ?? 0) : sum), 0);
  const papers = years.map((year) => compared.reduce((sum, edition) => (edition.year === year ? sum + edition.papers : sum), 0));

  const measure = (counts, mainCounts) => {
    const n = years.map((year) => add(counts, year));
    const shares = n.map((value, index) => (papers[index] ? value / papers[index] : 0));
    const change = shares.at(-1) - shares[0];
    const z = zScore(n[0], papers[0], n.at(-1), papers.at(-1));
    const mainChange = mainCounts ? add(mainCounts, last) / papers.at(-1) - add(mainCounts, first) / papers[0] : change;
    return { counts: n, shares, change, z, ratio: shares[0] ? shares.at(-1) / shares[0] : Infinity, direction: directionOf(shares[0], shares.at(-1), z, mainChange) };
  };

  const topicStat = (topic) => ({ ...topic, ...measure(trends.any[topic.id], trends.main[topic.id]) });
  const topics = summary.topics.filter((topic) => topic.id !== 'other').map(topicStat);
  const fields = summary.fields.filter((field) => field.id !== 'other').map((field) => topicStat({ ...field, id: `field:${field.id}` }));
  const byId = new Map([...topics, ...fields].map((item) => [item.id, item]));
  const rising = topics.filter((topic) => topic.direction === 'up').sort((a, b) => b.change - a.change);
  const falling = topics.filter((topic) => topic.direction === 'down').sort((a, b) => a.change - b.change);

  return {
    editions,
    compared,
    leftOut,
    years,
    first,
    last,
    papers,
    measure,
    topics,
    fields,
    byId,
    rising,
    falling,
    languageModel: measure(trends.languageModel),
    models: Object.entries(trends.models)
      .map(([name, counts]) => ({ name, ...measure(counts) }))
      .sort((a, b) => b.shares.at(-1) - a.shares.at(-1)),
    pairs: trends.pairs.map(([a, b, counts]) => ({ a: byId.get(a), b: byId.get(b), ...measure(counts) })).filter((pair) => pair.a && pair.b),
    picks: pickRates(trends, editions, topics),
    authors: trends.authors.map((counts) => measure(counts)),
  };
}

// Orals and spotlights a topic got against what it would get if every paper of an edition had the same chance.
function pickRates(trends, editions, topics) {
  const listed = editions.filter((edition) => edition.picked);
  return topics
    .map((topic) => {
      let expected = 0;
      let variance = 0;
      let observed = 0;
      for (const { index, picked, papers } of listed) {
        const chance = picked / papers;
        const n = trends.any[topic.id]?.[index] ?? 0;
        expected += n * chance;
        variance += n * chance * (1 - chance);
        observed += trends.picked[topic.id]?.[index] ?? 0;
      }
      return { ...topic, expected, observed, lift: expected ? observed / expected : 1, pickZ: variance ? (observed - expected) / Math.sqrt(variance) : 0 };
    })
    .filter((topic) => topic.expected >= 8);
}

const share = (counts, edition) => (edition ? (counts?.[edition.index] ?? 0) / edition.papers : 0);

function directionOf(before, after, z, mainChange = after - before) {
  const change = after - before;
  if (Math.abs(z) < SURE || Math.sign(mainChange) !== Math.sign(change)) return 'flat';
  return change > 0 ? 'up' : 'down';
}

// Share of one topic at each venue on its own; without a topic, of papers on language models.
export function perVenue(trends, topic, summary) {
  const counts = topic ? trends.any[topic] : trends.languageModel;
  const mainCounts = topic ? trends.main[topic] : undefined;
  return summary.conferences.map((conference) => {
    const editions = trends.editions.map((edition, index) => ({ ...edition, index })).filter((edition) => edition.conference === conference.id);
    return {
      ...conference,
      years: editions.map((edition) => edition.year),
      counts: editions.map((edition) => counts?.[edition.index] ?? 0),
      papers: editions.map((edition) => edition.papers),
      shares: editions.map((edition) => (counts?.[edition.index] ?? 0) / edition.papers),
      direction: directionOf(share(counts, editions[0]), share(counts, editions.at(-1)), zScore(counts?.[editions[0]?.index] ?? 0, editions[0]?.papers, counts?.[editions.at(-1)?.index] ?? 0, editions.at(-1)?.papers), mainCounts && share(mainCounts, editions.at(-1)) - share(mainCounts, editions[0])),
    };
  });
}

const contains = (longer, shorter) => longer.term.length > shorter.term.length && ` ${longer.term} `.includes(` ${shorter.term} `);

// Title words and phrases that moved most, without near-duplicates: a word that mostly occurs inside a longer
// phrase gives way to it, and a phrase stays next to a word it contains only if it moved clearly faster.
export function movingTerms(trends, scope, direction, limit) {
  const up = direction === 'up';
  const end = up ? scope.years.length - 1 : 0;
  const pool = trends.terms
    .map(([term, counts]) => ({ term, ...scope.measure(counts) }))
    .filter((row) => row.direction === direction && Math.max(...row.counts) >= 8)
    .sort((a, b) => (up ? b.z - a.z : a.z - b.z))
    .slice(0, limit * 8);
  const speed = (row) => Math.abs(Math.log((row.shares.at(-1) + 1e-4) / (row.shares[0] + 1e-4)));

  const covered = new Set();
  for (const shorter of pool) {
    if (pool.some((longer) => contains(longer, shorter) && longer.counts[end] >= shorter.counts[end] * 0.6)) covered.add(shorter);
  }
  const weaker = new Set();
  for (const shorter of pool) {
    if (covered.has(shorter)) continue;
    for (const longer of pool) if (contains(longer, shorter) && speed(longer) < speed(shorter) * 1.25) weaker.add(longer);
  }
  return pool.filter((row) => !covered.has(row) && !weaker.has(row)).slice(0, limit);
}

export const MAX_WORDS = 5;

export function parseWords(text) {
  return [...new Set(text.split(',').map(plainWords).filter(Boolean))].slice(0, MAX_WORDS);
}

// Titles per year with a word that starts like the given one ("agent" also counts "agents" and "agentic").
export function countWords(papers, scope, words) {
  const compared = new Set(scope.compared.map((edition) => `${edition.conference}-${edition.year}`));
  const counts = words.map(() => scope.years.map(() => 0));
  for (const paper of papers) {
    if (!compared.has(`${paper.conference}-${paper.year}`)) continue;
    const year = scope.years.indexOf(paper.year);
    words.forEach((word, index) => {
      if (paper.titleWords.includes(` ${word}`)) counts[index][year] += 1;
    });
  }
  return words.map((word, index) => ({ word, counts: counts[index], shares: counts[index].map((value, year) => value / scope.papers[year]) }));
}
