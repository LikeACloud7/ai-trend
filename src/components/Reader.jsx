import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { useDetails } from '../data.js';
import { useText } from '../language.jsx';
import { MarkTag, VenueTag } from './Tags.jsx';

export function Reader({ paper, wide, activeTopic, onTopic, onClose }) {
  const t = useText();
  const details = useDetails(paper);
  const panel = useRef(null);
  const close = useRef(null);

  useEffect(() => {
    panel.current?.scrollTo({ top: 0 });
    if (paper && !wide) close.current?.focus();
  }, [paper?.key, wide]);

  if (!paper) return wide ? <aside className="reader" /> : null;

  const pdf = paper.pdf ?? (details.openreviewId ? `https://openreview.net/pdf?id=${details.openreviewId}` : null);

  return (
    <>
      {!wide && <button type="button" className="backdrop" aria-label={t.closePaper} onClick={onClose} />}
      <aside className="reader is-open" ref={panel} aria-label={t.chosenPaper} role={wide ? undefined : 'dialog'} aria-modal={wide ? undefined : true}>
        <div className="reader-tags">
          <VenueTag paper={paper} />
          <MarkTag mark={paper.mark} />
          {!wide && (
            <button type="button" className="icon-button" ref={close} onClick={onClose} aria-label={t.close}>
              <X size={20} />
            </button>
          )}
        </div>
        <h2>{paper.title}</h2>
        <p className="reader-authors">{paper.authors?.join(', ')}</p>

        <div className="reader-links">
          <a className="button button-main" href={paper.url} target="_blank" rel="noreferrer">
            {t.openPaper}
          </a>
          {pdf && (
            <a className="button" href={pdf} target="_blank" rel="noreferrer">
              {t.openPdf}
            </a>
          )}
        </div>

        <div className="reader-abstract" aria-busy={details.status === 'loading'}>
          {details.status === 'ready' && (details.abstract ? <p>{details.abstract}</p> : <p className="muted">{t.noAbstract}</p>)}
          {details.status === 'failed' && (
            <p className="muted">
              {t.abstractFailed}{' '}
              <button type="button" className="text-button" onClick={details.retry}>
                {t.retry}
              </button>
            </p>
          )}
        </div>

        <h3>{t.topics}</h3>
        <div className="reader-topics">
          {paper.topics.map((topic) => (
            <button type="button" key={topic.id} className={`chip ${activeTopic === topic.id ? 'is-on' : ''}`} onClick={() => onTopic(topic.id)}>
              {topic.label}
            </button>
          ))}
        </div>
        {details.keywords?.length > 0 && (
          <>
            <h3>{t.authorKeywords}</h3>
            <p className="reader-keywords">{details.keywords.join(', ')}</p>
          </>
        )}
      </aside>
    </>
  );
}
