// Turns collected papers into the small files the browser loads.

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

// Titles arrive with LaTeX markup; the site shows a readable plain-text form.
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

const SOURCE_INDEX = { 'ACL Anthology': 0, OpenReview: 1, 'Conference site': 2 };
export const PRESENTATIONS = ['none', 'oral', 'spotlight'];
export const ROWS_PER_ABSTRACT_FILE = 150;

// Row layout, kept positional to keep the browser payload small:
// [id, title, authors, presentation, topics, keywords, source, detailsPending]
export function compactShard(conference, year, papers, topicIndex) {
  return {
    v: 2,
    conference,
    year,
    rows: papers.map((paper) => [
      paper.id,
      cleanTitle(paper.title),
      paper.authors ?? [],
      Math.max(0, PRESENTATIONS.indexOf(paper.presentation)),
      paper.topics.map((id) => topicIndex.get(id)),
      (paper.keywords ?? []).slice(0, 6).map((keyword) => String(keyword).slice(0, 48)),
      SOURCE_INDEX[paper.source] ?? 0,
      paper.detailsPending ? 1 : 0,
    ]),
  };
}
