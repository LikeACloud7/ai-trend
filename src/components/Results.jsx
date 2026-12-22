import { useEffect, useRef, useState } from 'react';
import { useText } from '../language.jsx';
import { MarkTag, VenueTag } from './Tags.jsx';

const PAGE = 60;

function Highlighted({ text, tokens }) {
  if (!tokens.length) return text;
  const pattern = new RegExp(`(${tokens.map((token) => token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '[-\\u2010-\\u2013\\s]')).join('|')})`, 'gi');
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

export function Results({ papers, tokens, selected, done, filters, summary, onSelect, onShowOtherYears, onReset }) {
  const t = useText();
  const [visible, setVisible] = useState(PAGE);
  const scroller = useRef(null);
  const sentinel = useRef(null);
  const row = useRef(null);

  useEffect(() => {
    setVisible(PAGE);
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

  useEffect(() => {
    row.current?.scrollIntoView({ block: 'nearest' });
  }, [selected?.key]);

  if (!papers.length) {
    return done ? <Empty filters={filters} summary={summary} onShowOtherYears={onShowOtherYears} onReset={onReset} /> : null;
  }

  return (
    <div className="list-scroll" ref={scroller}>
      <ol className="papers">
        {papers.slice(0, visible).map((paper) => {
          const on = paper === selected;
          return (
            <li key={paper.key} ref={on ? row : null}>
              <button type="button" className={`paper ${on ? 'is-on' : ''}`} aria-current={on || undefined} onClick={() => onSelect(paper)}>
                <span className="paper-tags">
                  <VenueTag paper={paper} />
                  <MarkTag mark={paper.mark} />
                </span>
                <span className="paper-text">
                  <span className="paper-title">
                    <Highlighted text={paper.title} tokens={tokens} />
                  </span>
                  <span className="paper-authors">
                    <Highlighted text={paper.authors.slice(0, 5).join(', ')} tokens={tokens} />
                    {paper.authors.length > 5 && t.moreAuthors(paper.authors.length - 5)}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      {papers.length > visible && <div ref={sentinel} className="sentinel" />}
    </div>
  );
}
