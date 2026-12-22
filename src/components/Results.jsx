import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { loadDetails } from '../data.js';
import { useText } from '../language.jsx';
import { MarkTag, VenueTag } from './Tags.jsx';

const PAGE = 60;

const patternOf = (tokens) =>
  tokens.length ? new RegExp(`(${tokens.map((token) => token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '[-\\u2010-\\u2013\\s]')).join('|')})`, 'gi') : null;

function Highlighted({ text, pattern }) {
  if (!pattern) return text;
  return text.split(pattern).map((part, index) => (index % 2 ? <mark key={index}>{part}</mark> : part));
}

function Empty({ filters, summary, onShowOtherYears, onReset }) {
  const t = useText();
  // The usual dead end: a venue that was not held, or has not published, in the chosen year.
  const names = summary.conferences.filter((item) => filters.venues.has(item.id)).map((item) => item.name);
  const nothingThere =
    names.length > 0 &&
    filters.years.size > 0 &&
    !summary.venues.some((venue) => filters.venues.has(venue.conference) && filters.years.has(venue.year) && venue.papers);
  return (
    <div className="empty">
      <h2>{nothingThere ? t.noEdition(names.join(', '), [...filters.years].sort().join(', ')) : t.nothingFound}</h2>
      <p>{nothingThere ? t.noEditionHint : t.nothingFoundHint}</p>
      {nothingThere ? (
        <button type="button" className="button" onClick={onShowOtherYears}>
          {t.otherYears}
        </button>
      ) : (
        <button type="button" className="button" onClick={onReset}>
          {t.clearAll}
        </button>
      )}
    </div>
  );
}

// `authors` is passed on its own: it arrives after the row is first drawn, on the same record.
const Row = memo(function Row({ paper, authors, on, pattern, onSelect }) {
  const t = useText();
  const item = useRef(null);
  const rest = useRef(0);
  useEffect(() => {
    if (on) item.current.scrollIntoView({ block: 'nearest' });
  }, [on]);
  const prefetch = () => {
    rest.current = setTimeout(() => loadDetails(paper).catch(() => {}), 60);
  };
  return (
    <li ref={item}>
      <button
        type="button"
        className={`paper ${on ? 'is-on' : ''}`}
        aria-current={on || undefined}
        onClick={() => onSelect(paper)}
        onPointerEnter={prefetch}
        onPointerLeave={() => clearTimeout(rest.current)}
      >
        <span className="paper-tags">
          <VenueTag paper={paper} />
          <MarkTag mark={paper.mark} />
        </span>
        <span className="paper-text">
          <span className="paper-title">
            <Highlighted text={paper.title} pattern={pattern} />
          </span>
          <span className="paper-authors">
            {authors && <Highlighted text={authors.slice(0, 5).join(', ')} pattern={pattern} />}
            {authors?.length > 5 && t.moreAuthors(authors.length - 5)}
          </span>
        </span>
      </button>
    </li>
  );
});

// `version` changes when authors have been filled in on records that are already shown.
export const Results = memo(function Results({ papers, tokens, selected, done, filters, summary, version, onSelect, onShowOtherYears, onReset }) {
  const [visible, setVisible] = useState(PAGE);
  const [shownFor, setShownFor] = useState(filters);
  // Back to one page before drawing, not after, so a long list is never drawn for a new filter only to be cut.
  if (shownFor !== filters) {
    setShownFor(filters);
    setVisible(PAGE);
  }
  const pattern = useMemo(() => patternOf(tokens), [tokens]);
  const scroller = useRef(null);
  const sentinel = useRef(null);

  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
    // On a phone the page scrolls instead of the list.
    if (scroller.current?.getBoundingClientRect().top < 0) window.scrollTo({ top: 0 });
  }, [filters]);

  useEffect(() => {
    if (!sentinel.current) return undefined;
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setVisible((count) => count + PAGE));
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, [visible, papers]);

  if (!papers.length) {
    return done ? <Empty filters={filters} summary={summary} onShowOtherYears={onShowOtherYears} onReset={onReset} /> : null;
  }

  return (
    <div className="list-scroll" ref={scroller}>
      <ol className="papers">
        {papers.slice(0, visible).map((paper) => (
          <Row key={paper.key} paper={paper} authors={paper.authors} on={paper.key === selected?.key} pattern={pattern} onSelect={onSelect} />
        ))}
      </ol>
      {papers.length > visible && <div ref={sentinel} className="sentinel" />}
    </div>
  );
});
