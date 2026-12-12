import { useEffect, useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { formatNumber, parseQuery } from '../analytics.js';

const PAGE = 40;
const SUBTYPE_LABELS = { oral: 'Oral', spotlight: 'Spotlight', short: 'Short paper', findings: 'Findings' };

const SORTS = {
  newest: { label: 'Newest first', compare: (a, b) => b.year - a.year || b.month - a.month || a.conferenceName.localeCompare(b.conferenceName) || a.title.localeCompare(b.title) },
  venue: { label: 'Venue', compare: (a, b) => a.conferenceName.localeCompare(b.conferenceName) || b.year - a.year || a.title.localeCompare(b.title) },
  topic: { label: 'Topic', compare: (a, b) => a.topic.localeCompare(b.topic) || b.year - a.year || a.title.localeCompare(b.title) },
  title: { label: 'Title', compare: (a, b) => a.title.localeCompare(b.title) },
};

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function Highlighted({ text, tokens }) {
  if (!tokens.length) return text;
  const pattern = new RegExp(`(${tokens.map(escapeRegExp).join('|')})`, 'gi');
  return text.split(pattern).map((part, index) => (index % 2 ? <mark key={index}>{part}</mark> : part));
}

function toCsv(papers, topicLabel) {
  const quote = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
  const lines = [['title', 'authors', 'venue', 'year', 'track', 'topic', 'url'].join(',')];
  for (const paper of papers) {
    lines.push(
      [paper.title, paper.authors.join('; '), paper.conferenceName, paper.year, paper.track, topicLabel(paper.topic), paper.url].map(quote).join(','),
    );
  }
  return lines.join('\n');
}

export function PaperList({ papers, progress, topics, query, focus, onFocus }) {
  const [sort, setSort] = useState('newest');
  const [visible, setVisible] = useState(PAGE);
  const labels = useMemo(() => new Map(topics.map((topic) => [topic.id, topic.label])), [topics]);
  const tokens = useMemo(() => parseQuery(query), [query]);
  const sorted = useMemo(() => [...papers].sort(SORTS[sort].compare), [papers, sort]);

  useEffect(() => setVisible(PAGE), [papers.length, sort, query]);

  const download = () => {
    const blob = new Blob([toCsv(sorted, (id) => labels.get(id) ?? id)], { type: 'text/csv;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'ai-research-trend-atlas-papers.csv';
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const loading = !progress.done;

  return (
    <div className="papers">
      <div className="papers-bar">
        <p className="papers-count" aria-live="polite">
          {loading
            ? `Loading paper lists, ${progress.loaded} of ${progress.total || '…'} venue-years ready. ${formatNumber(sorted.length)} papers so far.`
            : `${formatNumber(sorted.length)} ${sorted.length === 1 ? 'paper' : 'papers'}`}
        </p>
        <label className="field">
          <span>Sort by</span>
          <select value={sort} onChange={(event) => setSort(event.target.value)}>
            {Object.entries(SORTS).map(([id, option]) => (
              <option key={id} value={id}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="button" onClick={download} disabled={!sorted.length || loading}>
          <Download size={15} aria-hidden="true" />
          Download CSV
        </button>
      </div>

      {loading && (
        <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.loaded}>
          <i style={{ width: `${progress.total ? (progress.loaded / progress.total) * 100 : 0}%` }} />
        </div>
      )}
      {progress.failed > 0 && (
        <p className="empty-note">{progress.failed} venue-year files could not be loaded. Reload the page to try again.</p>
      )}

      {!sorted.length && !loading && (
        <p className="empty-note">
          No papers match. Try fewer search words, another topic, or widen the venues and years in the table at the top.
        </p>
      )}

      <ol className="paper-list">
        {sorted.slice(0, visible).map((paper) => (
          <li key={paper.key} className="paper">
            <div className="paper-main">
              <a href={paper.url} target="_blank" rel="noreferrer">
                <Highlighted text={paper.title} tokens={tokens} />
              </a>
              <p>
                {paper.authors.length ? (
                  <Highlighted text={paper.authors.slice(0, 6).join(', ')} tokens={tokens} />
                ) : (
                  'Authors are still being collected'
                )}
                {paper.authors.length > 6 ? ' and others' : ''}
              </p>
            </div>
            <div className="paper-venue">
              {paper.conferenceName} {paper.year}
              {SUBTYPE_LABELS[paper.subtype] && <span>{SUBTYPE_LABELS[paper.subtype]}</span>}
            </div>
            <div className="paper-topics">
              <button
                type="button"
                className={`chip ${focus === paper.topic ? 'is-on' : ''}`}
                onClick={() => onFocus(paper.topic)}
                title={`Focus on ${labels.get(paper.topic)}`}
              >
                {labels.get(paper.topic)}
              </button>
              {paper.topics.length > 1 && (
                <span className="paper-also">also {paper.topics.slice(1).map((id) => labels.get(id)).join(', ')}</span>
              )}
            </div>
          </li>
        ))}
      </ol>

      {sorted.length > visible && (
        <button type="button" className="button button-wide" onClick={() => setVisible((count) => count + PAGE)}>
          Show {Math.min(PAGE, sorted.length - visible)} more of {formatNumber(sorted.length - visible)} remaining
        </button>
      )}
    </div>
  );
}
