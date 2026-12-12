// Pure calculations over "cells": { c: conference, y: year, t: track, n: papers, k: { topicId: count } }.
// summary.json ships them pre-aggregated; a search builds the same shape from the matching papers.

export function filterCells(cells, filters) {
  return cells.filter(
    (cell) =>
      filters.conferences.has(cell.c) &&
      filters.years.has(cell.y) &&
      (filters.track === 'all' || cell.t === filters.track),
  );
}

export function cellsFromPapers(papers) {
  const cells = new Map();
  for (const paper of papers) {
    const key = `${paper.conference}:${paper.year}:${paper.track}`;
    let cell = cells.get(key);
    if (!cell) {
      cell = { c: paper.conference, y: paper.year, t: paper.track, n: 0, k: {} };
      cells.set(key, cell);
    }
    cell.n += 1;
    cell.k[paper.topic] = (cell.k[paper.topic] ?? 0) + 1;
  }
  return [...cells.values()];
}

// Reduces every cell to the papers of one topic, so a topic focus needs no paper rows.
export function cellsForTopic(cells, topicId) {
  return cells
    .map((cell) => ({ ...cell, n: cell.k[topicId] ?? 0, k: { [topicId]: cell.k[topicId] ?? 0 } }))
    .filter((cell) => cell.n > 0);
}

export function total(cells) {
  return cells.reduce((sum, cell) => sum + cell.n, 0);
}

function tally(cells, keyOf) {
  const counts = new Map();
  for (const cell of cells) counts.set(keyOf(cell), (counts.get(keyOf(cell)) ?? 0) + cell.n);
  return counts;
}

export const totalsByYear = (cells) => tally(cells, (cell) => cell.y);
export const totalsByConference = (cells) => tally(cells, (cell) => cell.c);
export const totalsByVenue = (cells) => tally(cells, (cell) => `${cell.c}:${cell.y}`);

export function topicTotals(cells, topics) {
  const counts = new Map(topics.map((topic) => [topic.id, 0]));
  for (const cell of cells) {
    for (const [id, count] of Object.entries(cell.k)) counts.set(id, (counts.get(id) ?? 0) + count);
  }
  const all = total(cells);
  return topics
    .map((topic) => ({ ...topic, count: counts.get(topic.id) ?? 0, share: all ? (counts.get(topic.id) ?? 0) / all : 0 }))
    .sort((a, b) => b.count - a.count);
}

// Share of each topic per year, for the small-multiple trend grid.
export function topicYearSeries(cells, topics, years) {
  const yearTotals = totalsByYear(cells);
  const counts = new Map();
  for (const cell of cells) {
    for (const [id, count] of Object.entries(cell.k)) {
      const key = `${id}:${cell.y}`;
      counts.set(key, (counts.get(key) ?? 0) + count);
    }
  }
  return topics.map((topic) => ({
    ...topic,
    points: years
      .filter((year) => yearTotals.get(year))
      .map((year) => {
        const count = counts.get(`${topic.id}:${year}`) ?? 0;
        return { year, count, total: yearTotals.get(year), share: count / yearTotals.get(year) };
      }),
  }));
}

// Year-over-year share change between the two latest years, counting only venues that reported in both
// so a year that is still filling in is compared like for like.
export function topicMovers(cells, topics) {
  const years = [...totalsByYear(cells).keys()].sort((a, b) => a - b);
  if (years.length < 2) return null;
  const recentYear = years.at(-1);
  const baseYear = years.at(-2);
  const recentVenues = new Set(cells.filter((cell) => cell.y === recentYear).map((cell) => cell.c));
  const shared = [...new Set(cells.filter((cell) => cell.y === baseYear && recentVenues.has(cell.c)).map((cell) => cell.c))];
  if (!shared.length) return null;

  const recent = cells.filter((cell) => cell.y === recentYear && shared.includes(cell.c));
  const base = cells.filter((cell) => cell.y === baseYear && shared.includes(cell.c));
  const baseShares = new Map(topicTotals(base, topics).map((topic) => [topic.id, topic.share]));

  const rows = topicTotals(recent, topics)
    .filter((topic) => topic.id !== 'other')
    .map((topic) => ({
      ...topic,
      recentShare: topic.share,
      baseShare: baseShares.get(topic.id) ?? 0,
      delta: topic.share - (baseShares.get(topic.id) ?? 0),
    }))
    .sort((a, b) => b.delta - a.delta);

  return { recentYear, baseYear, conferences: shared, rows };
}

// Topic share inside each venue, plus the same share across the whole selection for comparison.
export function venueProfiles(cells, conferences, topics) {
  const overall = topicTotals(cells, topics);
  const overallShare = new Map(overall.map((topic) => [topic.id, topic.share]));
  const rows = conferences
    .map((conference) => {
      const own = cells.filter((cell) => cell.c === conference.id);
      const totals = topicTotals(own, topics);
      return { conference, total: total(own), topics: new Map(totals.map((topic) => [topic.id, topic])) };
    })
    .filter((row) => row.total > 0);
  return { rows, order: overall, overallShare };
}

// How large the current selection is inside the corpus, per year, overall and per venue.
export function selectionSeries(selectionCells, corpusCells, conferences, years) {
  const corpusYear = totalsByYear(corpusCells);
  const corpusVenue = totalsByVenue(corpusCells);
  const selectionYear = totalsByYear(selectionCells);
  const selectionVenue = totalsByVenue(selectionCells);
  const activeYears = years.filter((year) => corpusYear.get(year));

  const point = (count, all, year) => ({ year, count, total: all, share: all ? count / all : 0 });
  return {
    years: activeYears,
    overall: activeYears.map((year) => point(selectionYear.get(year) ?? 0, corpusYear.get(year), year)),
    venues: conferences
      .map((conference) => ({
        conference,
        points: activeYears
          .filter((year) => corpusVenue.get(`${conference.id}:${year}`))
          .map((year) =>
            point(selectionVenue.get(`${conference.id}:${year}`) ?? 0, corpusVenue.get(`${conference.id}:${year}`), year),
          ),
      }))
      .filter((series) => series.points.length),
  };
}

// `"world model" agent` → every quoted phrase and bare word must appear.
export function parseQuery(query) {
  const tokens = [];
  const pattern = /"([^"]+)"|(\S+)/g;
  let match;
  while ((match = pattern.exec(query.toLowerCase()))) {
    const token = (match[1] ?? match[2]).trim();
    if (token) tokens.push(token);
  }
  return tokens;
}

export function filterPapers(papers, filters) {
  const tokens = parseQuery(filters.query);
  return papers.filter(
    (paper) =>
      filters.conferences.has(paper.conference) &&
      filters.years.has(paper.year) &&
      (filters.track === 'all' || paper.track === filters.track) &&
      (!filters.topic || paper.topic === filters.topic) &&
      tokens.every((token) => paper.haystack.includes(token)),
  );
}

const number = new Intl.NumberFormat('en-US');
export const formatNumber = (value) => number.format(value ?? 0);

export function formatPercent(value, digits = 1) {
  const scaled = (value ?? 0) * 100;
  if (scaled > 0 && scaled < 0.05 && digits <= 1) return '<0.1%';
  return `${scaled.toFixed(digits)}%`;
}

export function formatPoints(value) {
  const scaled = (value ?? 0) * 100;
  return `${scaled >= 0 ? '+' : '−'}${Math.abs(scaled).toFixed(1)} pp`;
}

export function formatDate(value, options = { day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!value) return '';
  return new Intl.DateTimeFormat('en-GB', options).format(new Date(value));
}

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
