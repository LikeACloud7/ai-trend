import { MARKS, spaced } from './papers.js';

// Empty sets mean "no restriction", so the first click on a venue narrows to it and the next one adds to it.
export function emptyFilters() {
  return { venues: new Set(), years: new Set(), marks: new Set(), topic: null, query: '' };
}

export function isEmpty(filters) {
  return !filters.venues.size && !filters.years.size && !filters.marks.size && !filters.topic && !filters.query.trim();
}

export function toggled(set, value) {
  const next = new Set(set);
  if (!next.delete(value)) next.add(value);
  return next;
}

// Words must all occur; "quoted words" must occur together.
export function parseQuery(query) {
  return [...spaced(query).matchAll(/"([^"]+)"|([^\s"]+)/g)].map((match) => (match[1] ?? match[2]).trim()).filter(Boolean);
}

// `topic` is either a topic id or "field:<id>" for everything in a field.
function topicTest(topic) {
  if (!topic) return () => true;
  if (topic.startsWith('field:')) {
    const field = topic.slice(6);
    return (paper) => paper.topics.some((item) => item.field === field);
  }
  return (paper) => paper.topics.some((item) => item.id === topic);
}

const bump = (map, key) => map.set(key, (map.get(key) ?? 0) + 1);

// One pass over the corpus: the matching papers, and for every filter the count each of its options would give
// with the other filters left as they are.
export function search(papers, filters) {
  const tokens = parseQuery(filters.query);
  const inTopic = topicTest(filters.topic);
  const matches = [];
  const counts = { venues: new Map(), years: new Map(), marks: new Map(), topics: new Map(), fields: new Map(), allTopics: 0 };
  const yearTotals = new Map();
  const { venues, years, marks } = filters;

  for (const paper of papers) {
    const venue = !venues.size || venues.has(paper.conference);
    const year = !years.size || years.has(paper.year);
    const mark = !marks.size || marks.has(paper.mark);
    if (venue && mark) bump(yearTotals, paper.year);
    const misses = !venue + !year + !mark;
    if (misses > 1) continue;
    if (tokens.length && !tokens.every((token) => paper.haystack.includes(token))) continue;

    if (inTopic(paper)) {
      if (year && mark) bump(counts.venues, paper.conference);
      if (venue && mark) bump(counts.years, paper.year);
      if (venue && year && paper.mark) bump(counts.marks, paper.mark);
      if (!misses) matches.push(paper);
    }
    if (!misses) {
      counts.allTopics += 1;
      // A paper has up to three topics; a field counts once however many of them it holds.
      const { topics } = paper;
      for (let index = 0; index < topics.length; index += 1) {
        const { id, field } = topics[index];
        bump(counts.topics, id);
        if (!(index > 0 && topics[0].field === field) && !(index > 1 && topics[1].field === field)) bump(counts.fields, field);
      }
    }
  }

  // `papers` is already in display order. Under a topic, papers mainly about it come before those that touch on it.
  if (filters.topic) {
    const isSecondary = ({ topics: [first] }) => (first.id === filters.topic || `field:${first.field}` === filters.topic ? 0 : 1);
    matches.sort((a, b) => a.group - b.group || isSecondary(a) - isSecondary(b) || a.order - b.order);
  }
  return { matches, total: matches.length, counts, yearTotals, tokens };
}

export function filtersFromUrl(summary) {
  const filters = emptyFilters();
  const params = new URLSearchParams(window.location.search);
  const pick = (name, allowed, parse = (value) => value) =>
    new Set((params.get(name) ?? '').split(',').filter(Boolean).map(parse).filter((value) => allowed.includes(value)));

  filters.venues = pick('venues', summary.conferences.map((item) => item.id));
  filters.years = pick('years', summary.years, Number);
  filters.marks = pick('type', MARKS.map((mark) => mark.id));
  const topic = params.get('topic');
  const known = topic?.startsWith('field:') ? summary.fields.some((field) => `field:${field.id}` === topic) : summary.topics.some((item) => item.id === topic);
  if (known) filters.topic = topic;
  filters.query = params.get('q') ?? '';
  return { filters, paperKey: params.get('paper'), view: params.get('view') === 'trends' ? 'trends' : 'papers' };
}

// Switching between the two views is a step the back button undoes; changing a filter is not.
export function filtersToUrl(filters, paperKey, view, step) {
  const params = new URLSearchParams();
  if (view === 'trends') params.set('view', view);
  if (filters.venues.size) params.set('venues', [...filters.venues].join(','));
  if (filters.years.size) params.set('years', [...filters.years].join(','));
  if (filters.marks.size) params.set('type', [...filters.marks].join(','));
  if (filters.topic) params.set('topic', filters.topic);
  if (filters.query.trim()) params.set('q', filters.query.trim());
  if (paperKey) params.set('paper', paperKey);
  const search = params.toString().replaceAll('%2C', ',').replaceAll('%3A', ':').replaceAll('%2F', '/');
  if (window.location.search === (search ? `?${search}` : '')) return;
  window.history[step ? 'pushState' : 'replaceState'](null, '', `${window.location.pathname}${search ? `?${search}` : ''}`);
}
