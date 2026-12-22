import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { addPeople, byGroupAndOrder, venueDecoder } from './papers.js';

const DATA_BASE = `${import.meta.env.BASE_URL}data/`;
const STORE = 'atlas-data';

/* Files carry a version that changes with their content, so a copy kept from an earlier visit is either current or
   never asked for again. */

// Storage can be missing or refused (private mode, plain http); everything then comes from the network.
const store = Promise.resolve()
  .then(() => caches.open(STORE))
  .catch(() => null);
const urlOf = (path, version) => new URL(`${DATA_BASE}${path}?v=${version}`, window.location.href).href;

async function fetchVersioned(path, version, { keep = false, ...options } = {}) {
  const url = urlOf(path, version);
  const kept = keep && (await store);
  const known = kept && (await kept.match(url).catch(() => null));
  if (known) return known.json();
  const response = await fetch(url, options);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  const copy = kept ? response.clone() : null;
  const body = await response.json();
  // A page left open across an update would get lists that no longer line up with each other.
  if (body.version && body.version !== version) throw new Error(`${path} has changed`);
  if (copy) kept.put(url, copy).catch(() => {});
  return body;
}

async function dropOldCopies(urls) {
  const kept = await store;
  if (!kept) return;
  const current = new Set(urls);
  for (const request of await kept.keys()) if (!current.has(request.url)) await kept.delete(request);
}

/* The first screen, written into index.html by the build. */

function readStart() {
  const data = JSON.parse(document.getElementById('start-data').textContent);
  const venues = new Map(data.summary.venues.map((venue) => [`${venue.conference}-${venue.year}`, venueDecoder(data.summary, venue)]));
  const matches = data.rows.map(([venue, index, id, title, mark, topics, source, authors, keywords]) => {
    const paper = venues.get(venue)(index, id, title, mark, topics, source);
    addPeople(paper, authors, keywords);
    return paper;
  });
  const counts = Object.fromEntries(Object.entries(data.counts).map(([name, value]) => [name, Array.isArray(value) ? new Map(value) : value]));
  if (matches[0]) details.set(matches[0].key, data.abstract);
  return { summary: data.summary, trendsVersion: data.trendsVersion, result: { matches, total: data.total, counts, yearTotals: new Map(data.yearTotals), tokens: [] } };
}

/* Paper lists. Titles, topics and marks of every venue come first, then authors and keywords. */

const PARALLEL = 6;
const PUBLISH_EVERY = 150;

function createLibrary({ summary, result }) {
  // The records of the first screen carry on into the lists, so nothing on it is redrawn.
  const shown = new Map(result.matches.map((paper) => [paper.key, paper]));
  const failed = new Set();
  // `listed`: every title is here. `complete`: authors and keywords too. `version` changes with either.
  let state = { papers: [], loaded: 0, total: 0, failed: 0, listed: false, complete: false, version: 0 };
  const listeners = new Set();
  const byVenue = new Map();
  let arrived = [];
  let timer = 0;
  let started = false;

  const publish = (change = {}) => {
    clearTimeout(timer);
    timer = 0;
    const papers = arrived.length ? state.papers.concat(...arrived).sort(byGroupAndOrder) : state.papers;
    arrived = [];
    state = { ...state, ...change, papers, version: state.version + 1 };
    for (const listener of listeners) listener();
  };
  // Several files land close together; one update for all of them keeps the page responsive.
  const publishSoon = () => {
    timer ||= setTimeout(publish, PUBLISH_EVERY);
  };

  const each = async (venues, job) => {
    let cursor = 0;
    const worker = async () => {
      while (cursor < venues.length) {
        const venue = venues[cursor];
        cursor += 1;
        try {
          await job(venue, `${venue.conference}-${venue.year}`);
        } catch {
          failed.add(venue.file);
        }
        state = { ...state, loaded: state.loaded + 1, failed: failed.size };
        publishSoon();
      }
    };
    await Promise.all(Array.from({ length: PARALLEL }, worker));
  };

  return {
    get: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    // `wanted(venue)` puts the lists the address asks for ahead of the rest; otherwise the newest come first.
    async start(wanted) {
      if (started) return;
      started = true;
      const venues = summary.venues.filter((venue) => venue.file).sort((a, b) => wanted(b) - wanted(a) || b.year - a.year || b.papers - a.papers);
      state = { ...state, total: venues.length * 2 };

      await each(venues, async (venue, key) => {
        const { ids, titles, marks, topics, sources } = await fetchVersioned(`browse/${key}.json`, venue.version, { keep: true });
        const decode = venueDecoder(summary, venue);
        const papers = ids.map((id, index) => shown.get(`${key}/${id}`) ?? decode(index, id, titles[index], marks[index], topics[index], sources[index]));
        byVenue.set(key, papers);
        arrived.push(papers);
      });
      publish({ listed: true });

      await each(venues, async (venue, key) => {
        const papers = byVenue.get(key);
        if (!papers) throw new Error(`${key} has no list`);
        const { authors, keywords } = await fetchVersioned(`people/${key}.json`, venue.version, { keep: true, priority: 'low' });
        papers.forEach((paper, index) => paper.authors ?? addPeople(paper, authors[index], keywords[index]));
      });
      publish({ complete: true });
      dropOldCopies(venues.flatMap((venue) => ['browse', 'people'].map((name) => urlOf(`${name}/${venue.conference}-${venue.year}.json`, venue.version)))).catch(() => {});
    },
  };
}

export function useLibrary() {
  return useSyncExternalStore(library.subscribe, library.get);
}

/* Counts behind the trends view. */

let trendsRequest = null;
let loadedTrends = null;

export function loadTrends() {
  trendsRequest ??= fetchVersioned('trends.json', start.trendsVersion).then(
    (trends) => {
      loadedTrends = trends;
      return trends;
    },
    (error) => {
      trendsRequest = null;
      throw error;
    },
  );
  return trendsRequest;
}

export function useTrends(wanted) {
  const [failed, setFailed] = useState(false);
  const [, setReady] = useState(Boolean(loadedTrends));
  useEffect(() => {
    if (!wanted || loadedTrends) return;
    setFailed(false);
    loadTrends().then(
      () => setReady(true),
      () => setFailed(true),
    );
  }, [wanted]);
  return { trends: wanted ? loadedTrends : null, failed };
}

/* Abstracts, a small file at a time. */

const details = new Map();
const requests = new Map();

// Also called when the pointer rests on a row, so the abstract is usually there by the time it is clicked.
export function loadDetails(paper) {
  if (details.has(paper.key)) return Promise.resolve();
  const { file, version } = paper.abstracts;
  if (!requests.has(file)) {
    const venue = paper.key.slice(0, paper.key.indexOf('/'));
    requests.set(
      file,
      fetchVersioned(file, version)
        .then((body) => Object.entries(body).forEach(([id, value]) => details.set(`${venue}/${id}`, value)))
        .finally(() => requests.delete(file)),
    );
  }
  return requests.get(file).then(() => {
    if (!details.has(paper.key)) throw new Error(`${paper.key} is not in ${file}`);
  });
}

// status: loading, ready or failed. `retry` asks for the same file again.
export function useDetails(paper) {
  const [settled, setSettled] = useState({ key: null, failed: false });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!paper || details.has(paper.key)) return undefined;
    let current = true;
    setSettled({ key: null, failed: false });
    loadDetails(paper).then(
      () => current && setSettled({ key: paper.key, failed: false }),
      () => current && setSettled({ key: paper.key, failed: true }),
    );
    return () => {
      current = false;
    };
  }, [paper?.key, attempt]);

  return useMemo(() => {
    const retry = () => setAttempt((value) => value + 1);
    const known = paper && details.get(paper.key);
    if (known) return { status: 'ready', abstract: known[0], keywords: known[1], openreviewId: known[2], retry };
    return { status: paper && settled.key === paper.key && settled.failed ? 'failed' : 'loading', retry };
  }, [paper?.key, settled]);
}

// Missing when the data was never built; App then explains how to.
export const start = document.getElementById('start-data') ? readStart() : null;
export const library = start && createLibrary(start);
