// Turns classified papers into the small files the dashboard loads.

const LATEX_REPLACEMENTS = {
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
  delta: 'δ',
  Delta: 'Δ',
  epsilon: 'ε',
  theta: 'θ',
  lambda: 'λ',
  mu: 'μ',
  pi: 'π',
  sigma: 'σ',
  Sigma: 'Σ',
  phi: 'φ',
  Phi: 'Φ',
  omega: 'ω',
  Omega: 'Ω',
  times: '×',
  leq: '≤',
  geq: '≥',
  neq: '≠',
  approx: '≈',
  infty: '∞',
};

// Titles arrive with LaTeX markup; the dashboard shows a readable plain-text form.
export function cleanTitle(value) {
  if (!value) return '';
  let title = String(value);

  for (let i = 0; i < 4; i += 1) {
    title = title.replace(
      /\\(?:textit|textbf|texttt|textsc|text|mathrm|mathsf|mathcal|mathscr|mathbb|mathbf|operatorname|emph)\{([^{}]*)\}/g,
      '$1',
    );
    title = title.replace(/\\[a-zA-Z]+\{([^{}]*)\}/g, '$1');
  }

  return title
    .replace(/\$/g, '')
    .replace(/\\([a-zA-Z]+)/g, (_, command) => LATEX_REPLACEMENTS[command] ?? command)
    .replace(/\\([#$%&_^{}])/g, '$1')
    .replace(/[{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// conference × year × track cells with primary-topic counts: everything the charts need.
export function buildCube(papers) {
  const cells = new Map();
  for (const paper of papers) {
    const key = `${paper.conference}:${paper.year}:${paper.track}`;
    let cell = cells.get(key);
    if (!cell) {
      cell = { c: paper.conference, y: paper.year, t: paper.track, n: 0, k: {} };
      cells.set(key, cell);
    }
    cell.n += 1;
    cell.k[paper.primaryCategory] = (cell.k[paper.primaryCategory] ?? 0) + 1;
  }
  const order = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  return [...cells.values()].sort((a, b) => order(a.c, b.c) || a.y - b.y || order(a.t, b.t));
}

const STOPWORDS = new Set(
  `a an the of for and or nor but in on with to from by via as at is are was were be been being can could may might
  should would will do does did how what why when where which who whom whose this that these those it its their our
  your we you they i he she not no all any more most less least than then also both each other such only very vs
  versus up out off into over under between across through against among about without within beyond toward towards
  using use used based new novel towards improving improved improve better via make makes making get need needs
  towards really just one two three first second et al if so too there here while during after before`.split(/\s+/),
);

const MAX_PHRASE_WORDS = 4;
const KEEP_PLURAL = new Set(['series', 'species', 'bayes', 'lens', 'news', 'means', 'always', 'analysis']);

function singular(token) {
  if (token.length <= 4 || KEEP_PLURAL.has(token)) return token;
  if (/(ss|us|is|as|os|ics)$/.test(token)) return token;
  if (token.endsWith('ies')) return `${token.slice(0, -3)}y`;
  if (token.endsWith('s')) return token.slice(0, -1);
  return token;
}

function titleTerms(title) {
  const tokens = cleanTitle(title)
    .toLowerCase()
    .replace(/[^a-z0-9+\- ]+/g, ' ')
    .split(/\s+/)
    .map((token) => token.replace(/^-+|-+$/g, ''))
    .filter(Boolean);

  // Words and phrases of up to four words; a stopword or a number ends the phrase.
  const terms = new Set();
  let run = [];
  for (const raw of tokens) {
    if (STOPWORDS.has(raw) || raw.length < 2 || /^\d+$/.test(raw)) {
      run = [];
      continue;
    }
    run.push(singular(raw));
    if (run.length > MAX_PHRASE_WORDS) run.shift();
    for (let size = 1; size <= run.length; size += 1) terms.add(run.slice(-size).join(' '));
  }
  return terms;
}

function termFrequencies(papers) {
  const counts = new Map();
  for (const paper of papers) {
    for (const term of titleTerms(paper.title)) counts.set(term, (counts.get(term) ?? 0) + 1);
  }
  return counts;
}

// Drops near-duplicates from a ranked list. A term that mostly occurs inside a longer phrase gives way to
// it ("large reasoning" to "large reasoning model", "reinforcement" to "reinforcement learning"), and a
// rarer phrase is only kept next to a term it contains when it moved clearly faster.
function pickTerms(candidates, limit, count = (row) => row.recent) {
  const pool = candidates.slice(0, limit * 8);
  const contains = (longer, shorter) => longer.term.length > shorter.term.length && ` ${longer.term} `.includes(` ${shorter.term} `);

  const covered = new Set();
  for (const shorter of pool) {
    if (pool.some((longer) => contains(longer, shorter) && count(longer) >= count(shorter) * 0.6)) covered.add(shorter.term);
  }

  const weaker = new Set();
  for (const shorter of pool) {
    if (covered.has(shorter.term)) continue;
    for (const longer of pool) {
      if (contains(longer, shorter) && Math.abs(Math.log(longer.lift)) < Math.abs(Math.log(shorter.lift)) * 1.25) weaker.add(longer.term);
    }
  }

  return pool.filter((row) => !covered.has(row.term) && !weaker.has(row.term)).slice(0, limit);
}

// Equal scores are common at small counts; the term itself settles the order so every run agrees.
const byTerm = (a, b) => (a.term < b.term ? -1 : a.term > b.term ? 1 : 0);

function compareTerms(recentPapers, basePapers) {
  const recent = termFrequencies(recentPapers);
  const base = termFrequencies(basePapers);
  const recentTotal = recentPapers.length;
  const baseTotal = basePapers.length;
  const smoothing = 0.5 / Math.max(baseTotal, 1);
  const minCount = Math.max(12, Math.round(recentTotal * 0.0012));

  const rows = [];
  for (const term of new Set([...recent.keys(), ...base.keys()])) {
    const recentCount = recent.get(term) ?? 0;
    const baseCount = base.get(term) ?? 0;
    const recentShare = recentCount / recentTotal;
    const baseShare = baseCount / baseTotal;
    rows.push({
      term,
      recent: recentCount,
      base: baseCount,
      recentShare,
      baseShare,
      lift: (recentShare + smoothing) / (baseShare + smoothing),
    });
  }

  const round = (row) => ({
    term: row.term,
    recent: row.recent,
    base: row.base,
    recentShare: Number(row.recentShare.toFixed(5)),
    baseShare: Number(row.baseShare.toFixed(5)),
    lift: Number(row.lift.toFixed(2)),
  });

  const rising = rows
    .filter((row) => row.recent >= minCount && row.lift >= 1.3)
    .sort((a, b) => (b.recentShare - b.baseShare) * Math.log2(b.lift) - (a.recentShare - a.baseShare) * Math.log2(a.lift) || byTerm(a, b));
  const fading = rows
    .filter((row) => row.base >= Math.max(12, Math.round(baseTotal * 0.0012)) && row.lift <= 0.77)
    .sort((a, b) => (a.recentShare - a.baseShare) * Math.log2(1 / a.lift) - (b.recentShare - b.baseShare) * Math.log2(1 / b.lift) || byTerm(a, b));

  return {
    rising: pickTerms(rising, 28).map(round),
    fading: pickTerms(fading, 14, (row) => row.base).map(round),
  };
}

// Title terms whose share moved most between the two latest years of each scope.
// The "all" scope only compares conferences present in both years so a half-reported year is not skewed.
export function buildEmergingTerms(papers, conferences) {
  const result = {};
  const scopes = [{ id: 'all', papers }, ...conferences.map((conf) => ({ id: conf.id, papers: papers.filter((paper) => paper.conference === conf.id) }))];

  for (const scope of scopes) {
    const years = [...new Set(scope.papers.map((paper) => paper.year))].sort((a, b) => a - b);
    if (years.length < 2) continue;
    const recentYear = years.at(-1);
    const baseYear = years.at(-2);
    let recentPapers = scope.papers.filter((paper) => paper.year === recentYear);
    let basePapers = scope.papers.filter((paper) => paper.year === baseYear);

    const recentConfs = new Set(recentPapers.map((paper) => paper.conference));
    const baseConfs = new Set(basePapers.map((paper) => paper.conference));
    const shared = [...recentConfs].filter((id) => baseConfs.has(id));
    if (!shared.length) continue;
    recentPapers = recentPapers.filter((paper) => shared.includes(paper.conference));
    basePapers = basePapers.filter((paper) => shared.includes(paper.conference));
    if (recentPapers.length < 200 || basePapers.length < 200) continue;

    result[scope.id] = {
      recentYear,
      baseYear,
      conferences: shared.sort(),
      recentTotal: recentPapers.length,
      baseTotal: basePapers.length,
      ...compareTerms(recentPapers, basePapers),
    };
  }

  return result;
}

const SOURCE_INDEX = { 'ACL Anthology': 0, OpenReview: 1, 'Conference site': 2 };

// Row layout, kept positional to keep the browser payload small:
// [id, title, authors, track, subtype, primaryTopic, topics, keywords, source, detailsPending]
export function compactShard(conference, year, papers, dictionaries) {
  const { trackIndex, subtypeIndex, topicIndex } = dictionaries;
  return {
    v: 1,
    conference,
    year,
    rows: papers.map((paper) => [
      paper.id,
      cleanTitle(paper.title),
      (paper.authors ?? []).slice(0, 8),
      trackIndex.get(paper.track) ?? 0,
      subtypeIndex.get(paper.subtype ?? 'accepted') ?? 0,
      topicIndex.get(paper.primaryCategory),
      paper.categories.map((id) => topicIndex.get(id)),
      (paper.keywords ?? []).slice(0, 6).map((keyword) => String(keyword).slice(0, 48)),
      SOURCE_INDEX[paper.source] ?? 0,
      paper.detailsPending ? 1 : 0,
    ]),
  };
}
