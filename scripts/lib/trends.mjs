// Counts behind the trends view, one number per conference edition (ACL 2024, ICLR 2025, …). Everything here
// adds up across editions, so the browser can combine any choice of venues without reading the papers again.

import { cleanTitle, PRESENTATIONS } from './aggregate.mjs';

const FIRST_YEAR = 2024;
// A new year joins once this many venues have published, so January does not compare ICLR alone with a full year.
const VENUES_FOR_A_YEAR = 4;
export const MAX_AUTHORS = 16;

const LANGUAGE_MODEL = /\b(?:language models?|(?:ml|vl|lv|lvl|s|v|d|l)?lms?)\b/i;
const MODEL_FAMILIES = {
  GPT: /\b(?:chat)?gpt(?![a-z])/i,
  Llama: /\b(?:code)?llama(?!-?index)/i,
  Qwen: /\bqwen/i,
  DeepSeek: /\bdeepseek/i,
  Gemini: /\bgemini\b/i,
  Claude: /\bclaude\b(?! (?:shannon|bernard))/i,
  Mistral: /\bmi(?:s|x)tral\b/i,
  Gemma: /\bgemma\b/i,
};

const STOPWORDS = new Set(
  `a an the of for and or nor but in on with to from by via as at is are was were be been being can could may might
  should would will do does did how what why when where which who whom whose this that these those it its their our
  your we you they i he she not no all any more most less least than then also both each other such only very vs
  versus up out off into over under between across through against among about without within beyond toward towards
  using use used based new novel improving improved improve better make makes making get need needs
  really just one two three first second et al if so too there here while during after before`.split(/\s+/),
);
// Fine inside a phrase, but they say nothing on their own ("Position:" only marks a paper type).
const DULL_ALONE = new Set(
  `aware guided based driven free long short large small test time approach method framework system study analysis model
  leveraging exploring enhancing understanding towards trained pre post shot zero multiple multi position high low level
  end single cross non self semi evidence flow action language`.split(/\s+/),
);
const MAX_PHRASE_WORDS = 4;
const KEEP_PLURAL = new Set(['series', 'species', 'bayes', 'lens', 'news', 'means', 'always', 'analysis']);
const PLURAL = new Map([['videos', 'video'], ['photos', 'photo']]);

function singular(token) {
  if (PLURAL.has(token)) return PLURAL.get(token);
  if (token.length <= 3 || KEEP_PLURAL.has(token) || /(?:ss|us|is|as|[^i]os|ics)$/.test(token)) return token;
  if (token.length > 4 && token.endsWith('ies')) return `${token.slice(0, -3)}y`;
  return token.endsWith('s') ? token.slice(0, -1) : token;
}

// Words and phrases of up to four words; a stopword or a number ends the phrase. Hyphens count as spaces.
export function titleTerms(title) {
  const terms = new Set();
  let run = [];
  for (const raw of cleanTitle(title).toLowerCase().split(/[^a-z0-9+]+/)) {
    if (raw.length < 2 || STOPWORDS.has(raw) || /^\d+$/.test(raw)) {
      run = [];
      continue;
    }
    run = [...run, singular(raw)].slice(-MAX_PHRASE_WORDS);
    for (let size = 1; size <= run.length; size += 1) {
      const term = run.slice(-size).join(' ');
      if (!DULL_ALONE.has(term)) terms.add(term);
    }
  }
  return terms;
}

// How surely a share differs between two groups: the usual two-proportion z score.
function zScore(before, beforeTotal, after, afterTotal) {
  const pooled = (before + after) / (beforeTotal + afterTotal);
  const spread = Math.sqrt(pooled * (1 - pooled) * (1 / beforeTotal + 1 / afterTotal));
  return spread ? (after / afterTotal - before / beforeTotal) / spread : 0;
}

// Terms worth sending: those that moved most over all venues, and within each venue on its own.
function movingTerms(counts, editions, first, last) {
  const scopes = [{ limit: 260, min: 14, venue: null }, ...[...new Set(editions.map((item) => item.conference))].map((venue) => ({ limit: 70, min: 6, venue }))];
  const keep = new Set();
  for (const { limit, min, venue } of scopes) {
    const mine = editions.map((item, index) => ({ ...item, index })).filter((item) => !venue || item.conference === venue);
    const years = [...new Set(mine.map((item) => item.year))].sort();
    const from = mine.filter((item) => item.year === (venue ? years[0] : first));
    const to = mine.filter((item) => item.year === (venue ? years.at(-1) : last));
    const total = (items) => items.reduce((sum, item) => sum + item.papers, 0);
    const scored = [];
    for (const [term, perEdition] of counts) {
      const before = from.reduce((sum, item) => sum + perEdition[item.index], 0);
      const after = to.reduce((sum, item) => sum + perEdition[item.index], 0);
      if (Math.max(before, after) >= min) scored.push([zScore(before, total(from), after, total(to)), term]);
    }
    scored.sort((a, b) => b[0] - a[0] || (a[1] < b[1] ? -1 : 1));
    for (const [, term] of [...scored.slice(0, limit), ...scored.slice(-limit)]) keep.add(term);
  }
  return keep;
}

// `sources` holds one { conference, year, papers } per edition; each paper has title, abstract, authors,
// topics (ids, main topic first) and presentation.
export function buildTrends(sources, topics) {
  const venuesPerYear = new Map();
  for (const { year } of sources) venuesPerYear.set(year, (venuesPerYear.get(year) ?? 0) + 1);
  const years = [...venuesPerYear].filter(([year, venues]) => year >= FIRST_YEAR && venues >= VENUES_FOR_A_YEAR).map(([year]) => year).sort();
  const used = sources.filter((source) => years.includes(source.year));
  const zeros = () => new Array(used.length).fill(0);
  const fieldOf = new Map(topics.map((topic) => [topic.id, topic.field]));

  const any = {};
  const main = {};
  const picked = {};
  const pairs = new Map();
  const authors = Array.from({ length: MAX_AUTHORS }, zeros);
  const languageModel = zeros();
  const models = Object.fromEntries(Object.keys(MODEL_FAMILIES).map((name) => [name, zeros()]));
  const terms = new Map();
  const bump = (table, id, edition) => {
    (table[id] ??= zeros())[edition] += 1;
  };

  used.forEach(({ papers }, edition) => {
    for (const paper of papers) {
      const fields = new Set(paper.topics.map((id) => `field:${fieldOf.get(id)}`));
      for (const id of [...paper.topics, ...fields]) {
        bump(any, id, edition);
        if (PRESENTATIONS.indexOf(paper.presentation) > 0) bump(picked, id, edition);
      }
      bump(main, paper.topics[0], edition);
      bump(main, `field:${fieldOf.get(paper.topics[0])}`, edition);

      const sorted = [...paper.topics].sort();
      sorted.forEach((a, index) => {
        for (const b of sorted.slice(index + 1)) {
          const key = `${a}|${b}`;
          if (!pairs.has(key)) pairs.set(key, zeros());
          pairs.get(key)[edition] += 1;
        }
      });

      if (paper.authors?.length) authors[Math.min(paper.authors.length, MAX_AUTHORS) - 1][edition] += 1;
      const text = `${paper.title} ${paper.abstract ?? ''}`;
      if (LANGUAGE_MODEL.test(text)) languageModel[edition] += 1;
      for (const [name, pattern] of Object.entries(MODEL_FAMILIES)) if (pattern.test(text)) models[name][edition] += 1;
      for (const term of titleTerms(paper.title)) {
        if (!terms.has(term)) terms.set(term, zeros());
        terms.get(term)[edition] += 1;
      }
    }
  });

  const editions = used.map(({ conference, year, papers }) => ({
    conference,
    year,
    papers: papers.length,
    // Papers marked as oral or spotlight; 0 where the conference has no list we can read.
    picked: papers.filter((paper) => PRESENTATIONS.indexOf(paper.presentation) > 0).length,
  }));
  const moving = movingTerms(terms, editions, years[0], years.at(-1));
  const sum = (counts) => counts.reduce((total, value) => total + value, 0);

  return {
    v: 1,
    years,
    editions,
    any,
    main,
    picked,
    pairs: [...pairs].filter(([, counts]) => sum(counts) >= 10).map(([key, counts]) => [...key.split('|'), counts]),
    authors,
    languageModel,
    models,
    terms: [...terms].filter(([term]) => moving.has(term)),
  };
}
