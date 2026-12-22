import { X } from 'lucide-react';
import { useText } from '../language.jsx';

// `figure(id)` is what stands at the right of a topic: a paper count, or how its share changed.
export function TopicRail({ summary, caption, figure, hidden, active, open, onClose, onPick }) {
  const t = useText();
  const activeField = active?.startsWith('field:') ? active.slice(6) : summary.topics.find((topic) => topic.id === active)?.field;

  return (
    <>
      {open && <button type="button" className="backdrop" aria-label={t.closeTopics} onClick={onClose} />}
      <nav className={`rail ${open ? 'is-open' : ''}`} aria-label={t.topics}>
        <div className="rail-head">
          <h2>{t.chooseTopic}</h2>
          <button type="button" className="icon-button" onClick={onClose} aria-label={t.close}>
            <X size={18} />
          </button>
        </div>
        <button type="button" className={`topic topic-all ${active ? '' : 'is-on'}`} aria-pressed={!active} onClick={() => onPick(null)}>
          {t.allTopics}
          <span>{figure(null)}</span>
        </button>
        {caption && <p className="rail-caption">{caption}</p>}
        {summary.fields.filter((field) => field.id !== hidden).map((field) => {
          const topics = summary.topics.filter((topic) => topic.field === field.id);
          const single = topics.length === 1;
          const id = `field:${field.id}`;
          const expanded = !single && activeField === field.id;
          return (
            <div key={field.id} className={`field ${expanded ? 'is-expanded' : ''}`}>
              <button
                type="button"
                className={`topic topic-field ${active === id ? 'is-on' : ''}`}
                aria-pressed={active === id}
                aria-expanded={single ? undefined : expanded}
                onClick={() => onPick(id)}
              >
                {field.label}
                <span>{figure(id)}</span>
              </button>
              {expanded &&
                topics.map((topic) => (
                  <button
                    type="button"
                    key={topic.id}
                    className={`topic topic-child ${active === topic.id ? 'is-on' : ''}`}
                    aria-pressed={active === topic.id}
                    onClick={() => onPick(topic.id)}
                  >
                    {topic.label}
                    <span>{figure(topic.id)}</span>
                  </button>
                ))}
            </div>
          );
        })}
      </nav>
    </>
  );
}
