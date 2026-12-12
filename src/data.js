import { useEffect, useState } from 'react';

const DATA_BASE = `${import.meta.env.BASE_URL}data/`;

async function fetchJson(path, signal) {
  const response = await fetch(`${DATA_BASE}${path}`, { cache: 'no-cache', signal });
  if (!response.ok) throw new Error(`${path} returned ${response.status}`);
  return response.json();
}

function paperUrl(source, id, conference, year) {
  if (source === 0) return `https://aclanthology.org/${id}/`;
  if (source === 1) return `https://openreview.net/forum?id=${id}`;
  return `https://${conference.host}/virtual/${year}/poster/${id.split('-').at(-1)}`;
}

// Rows are positional; see compactShard() in scripts/lib/aggregate.mjs.
function decodeShard(shard, summary) {
  const conference = summary.conferences.find((item) => item.id === shard.conference);
  return shard.rows.map(([id, title, authors, track, subtype, topic, topics, keywords, source, pending]) => ({
    key: `${shard.conference}-${shard.year}-${id}`,
    title,
    authors,
    keywords,
    conference: shard.conference,
    conferenceName: conference.name,
    year: shard.year,
    month: conference.expectedMonth ?? 0,
    track: summary.tracks[track].id,
    subtype: summary.subtypes[subtype],
    topic: summary.categories[topic].id,
    topics: topics.map((index) => summary.categories[index].id),
    url: paperUrl(source, id, conference, shard.year),
    pending: Boolean(pending),
    haystack: `${title}\n${authors.join(' ')}\n${keywords.join(' ')}`.toLowerCase(),
  }));
}

export function useSummary() {
  const [state, setState] = useState({ summary: null, error: null });

  useEffect(() => {
    let alive = true;
    fetchJson('summary.json')
      .then((summary) => alive && setState({ summary, error: null }))
      .catch((error) => alive && setState({ summary: null, error }));
    return () => {
      alive = false;
    };
  }, []);

  return state;
}

// The charts only need summary.json. Paper rows arrive afterwards, newest venues first,
// so search and the paper list fill in without holding up the first paint.
export function usePapers(summary) {
  const [state, setState] = useState({ papers: [], loaded: 0, total: 0, failed: 0 });

  useEffect(() => {
    if (!summary) return undefined;
    const controller = new AbortController();
    const alive = () => !controller.signal.aborted;

    const queue = summary.venues
      .filter((venue) => venue.file)
      .sort((a, b) => b.year - a.year || b.papers - a.papers);
    setState({ papers: [], loaded: 0, total: queue.length, failed: 0 });

    let cursor = 0;
    const worker = async () => {
      while (alive() && cursor < queue.length) {
        const venue = queue[cursor];
        cursor += 1;
        try {
          const rows = decodeShard(await fetchJson(venue.file, controller.signal), summary);
          if (!alive()) return;
          setState((current) => ({ ...current, papers: current.papers.concat(rows), loaded: current.loaded + 1 }));
        } catch {
          if (!alive()) return;
          setState((current) => ({ ...current, loaded: current.loaded + 1, failed: current.failed + 1 }));
        }
      }
    };
    Promise.all([worker(), worker(), worker(), worker()]);

    return () => controller.abort();
  }, [summary]);

  return { ...state, done: state.total > 0 && state.loaded === state.total };
}

export function defaultFilters(summary) {
  return {
    conferences: new Set(summary.conferences.map((conference) => conference.id)),
    years: new Set(summary.years),
    track: 'all',
    topic: null,
    query: '',
  };
}

export function isDefaultFilters(filters, summary) {
  return (
    filters.conferences.size === summary.conferences.length &&
    filters.years.size === summary.years.length &&
    filters.track === 'all' &&
    !filters.topic &&
    !filters.query.trim()
  );
}

// Filters live in the address bar so a view can be bookmarked or shared.
export function filtersFromUrl(summary) {
  const filters = defaultFilters(summary);
  const params = new URLSearchParams(window.location.search);

  const pick = (name, allowed, parse = (value) => value) => {
    if (!params.has(name)) return null;
    const values = params.get(name).split(',').map(parse).filter((value) => allowed.includes(value));
    return values.length ? new Set(values) : null;
  };

  filters.conferences = pick('venues', summary.conferences.map((item) => item.id)) ?? filters.conferences;
  filters.years = pick('years', summary.years, Number) ?? filters.years;
  if (summary.tracks.some((track) => track.id === params.get('track'))) filters.track = params.get('track');
  if (summary.categories.some((topic) => topic.id === params.get('topic'))) filters.topic = params.get('topic');
  filters.query = params.get('q') ?? '';
  return filters;
}

export function filtersToUrl(filters, summary) {
  const params = new URLSearchParams();
  if (filters.conferences.size !== summary.conferences.length) {
    params.set('venues', summary.conferences.filter((item) => filters.conferences.has(item.id)).map((item) => item.id).join(','));
  }
  if (filters.years.size !== summary.years.length) {
    params.set('years', summary.years.filter((year) => filters.years.has(year)).join(','));
  }
  if (filters.track !== 'all') params.set('track', filters.track);
  if (filters.topic) params.set('topic', filters.topic);
  if (filters.query.trim()) params.set('q', filters.query.trim());
  const search = params.toString();
  const next = `${window.location.pathname}${search ? `?${search}` : ''}${window.location.hash}`;
  window.history.replaceState(null, '', next);
}
