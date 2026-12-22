import { useEffect, useRef, useState } from 'react';
import { plainWords } from './words.js';

const DATA_BASE = `${import.meta.env.BASE_URL}data/`;
// Matches ROWS_PER_ABSTRACT_FILE in scripts/lib/aggregate.mjs.
const ROWS_PER_ABSTRACT_FILE = 150;

export const MARKS = [
  { id: 'oral', label: 'Oral' },
  { id: 'spotlight', label: 'Spotlight' },
];

export async function fetchJson(path, signal) {
  const response = await fetch(`${DATA_BASE}${path}`, { cache: 'no-cache', signal });
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.json();
}

function paperLinks(source, id, conference, year) {
  if (source === 0) return { url: `https://aclanthology.org/${id}/`, pdf: `https://aclanthology.org/${id}.pdf` };
  if (source === 1) return { url: `https://openreview.net/forum?id=${id}`, pdf: `https://openreview.net/pdf?id=${id}` };
  return { url: `https://${conference.host}/virtual/${year}/poster/${id.split('-').at(-1)}`, pdf: null };
}

// Hyphens read as spaces in a search, so "multi agent" and "multi-agent" find the same papers.
export const spaced = (text) => text.toLowerCase().replace(/[-\u2010-\u2013]/g, ' ');

// Rows are positional; see compactShard() in scripts/lib/aggregate.mjs.
function decodeShard(shard, summary) {
  const venueOrder = summary.conferences.findIndex((item) => item.id === shard.conference);
  const conference = summary.conferences[venueOrder];
  return shard.rows.map(([id, title, authors, mark, topics, keywords, source], index) => ({
    key: `${shard.conference}-${shard.year}/${id}`,
    id,
    title,
    authors,
    keywords,
    mark: mark ? MARKS[mark - 1].id : null,
    conference: shard.conference,
    conferenceName: conference.name,
    year: shard.year,
    // Newest year first, orals then spotlights within it, then the latest venue; rows arrive in title order.
    group: (3000 - shard.year) * 3 + (mark ? mark - 1 : 2),
    order: ((12 - (conference.expectedMonth ?? 0)) * 100 + venueOrder) * 100_000 + index,
    topics: topics.map((topic) => summary.topics[topic]),
    abstractFile: `abstracts/${shard.conference}-${shard.year}/${Math.floor(index / ROWS_PER_ABSTRACT_FILE)}.json`,
    ...paperLinks(source, id, conference, shard.year),
    haystack: spaced(`${title}\n${authors.join(', ')}\n${keywords.join(', ')}`),
    titleWords: ` ${plainWords(title)}`,
  }));
}

const byGroupAndOrder = (a, b) => a.group - b.group || a.order - b.order;

export function useSummary() {
  const [state, setState] = useState({ summary: null, error: null });
  useEffect(() => {
    const controller = new AbortController();
    fetchJson('summary.json', controller.signal)
      .then((summary) => setState({ summary, error: null }))
      .catch((error) => !controller.signal.aborted && setState({ summary: null, error }));
    return () => controller.abort();
  }, []);
  return state;
}

// Newest lists first, so the default view is complete after the first few files.
export function usePapers(summary) {
  const [state, setState] = useState({ papers: [], loaded: 0, total: 0, failed: 0 });

  useEffect(() => {
    if (!summary) return undefined;
    const controller = new AbortController();
    const alive = () => !controller.signal.aborted;
    const queue = summary.venues.filter((venue) => venue.file).sort((a, b) => b.year - a.year || b.papers - a.papers);
    setState({ papers: [], loaded: 0, total: queue.length, failed: 0 });

    let cursor = 0;
    const worker = async () => {
      while (alive() && cursor < queue.length) {
        const venue = queue[cursor];
        cursor += 1;
        try {
          const rows = decodeShard(await fetchJson(venue.file, controller.signal), summary);
          if (alive()) setState((current) => ({ ...current, papers: current.papers.concat(rows).sort(byGroupAndOrder), loaded: current.loaded + 1 }));
        } catch {
          if (alive()) setState((current) => ({ ...current, loaded: current.loaded + 1, failed: current.failed + 1 }));
        }
      }
    };
    Promise.all([worker(), worker(), worker(), worker()]);
    return () => controller.abort();
  }, [summary]);

  return { ...state, done: state.total > 0 && state.loaded === state.total };
}

const abstractFiles = new Map();

function loadAbstractFile(file) {
  if (!abstractFiles.has(file)) {
    abstractFiles.set(
      file,
      fetchJson(file).catch((error) => {
        abstractFiles.delete(file);
        throw error;
      }),
    );
  }
  return abstractFiles.get(file);
}

// status: loading, ready or failed. `retry` asks for the same file again.
export function useDetails(paper) {
  const [state, setState] = useState({ key: null, status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const latest = useRef(null);

  useEffect(() => {
    if (!paper) return;
    latest.current = paper.key;
    loadAbstractFile(paper.abstractFile).then(
      (file) => {
        if (latest.current !== paper.key) return;
        const [abstract, keywords, openreviewId] = file[paper.id] ?? ['', [], ''];
        setState({ key: paper.key, status: 'ready', abstract, keywords, openreviewId });
      },
      () => latest.current === paper.key && setState({ key: paper.key, status: 'failed' }),
    );
  }, [paper, attempt]);

  const current = paper && state.key === paper.key ? state : { status: 'loading' };
  return { ...current, retry: () => setAttempt((value) => value + 1) };
}
