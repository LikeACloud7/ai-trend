import { useEffect, useMemo, useRef } from 'react';
import { X } from 'lucide-react';
import { useText } from '../../language.jsx';
import { perVenue } from '../../trends.js';
import { MarkTag, VenueTag } from '../Tags.jsx';
import { MiniTrend, share, signed, Trend, YearBars } from './parts.jsx';

function Related({ rows, max, first, onTopic }) {
  const t = useText();
  return (
    <ul className="related">
      {rows.map((row) => (
        <li key={row.id}>
          <button type="button" onClick={() => onTopic(row.id)}>
            <span>{row.label}</span>
            <span className="related-value">
              {share(row.from)} <span aria-hidden="true">→</span> <strong>{share(row.to)}</strong>
            </span>
            <span className="related-bar" aria-hidden="true">
              <i style={{ width: `${(row.to / max) * 100}%` }} />
              <b style={{ left: `${Math.min(100, (row.from / max) * 100)}%` }} title={t.year(first)} />
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function TopicPanel({ stat, chosen, scope, trends, summary, papers, wide, onTopic, onOpenPapers, onOpenPaper, onClose }) {
  const t = useText();
  const panel = useRef(null);
  const close = useRef(null);
  const isField = stat.id.startsWith('field:');
  const { first, last, years } = scope;

  useEffect(() => {
    panel.current?.scrollTo({ top: 0 });
    if (!wide) close.current?.focus({ preventScroll: true });
  }, [stat.id, wide]);

  const venues = useMemo(() => perVenue(trends, stat.id, summary), [trends, stat.id, summary]);
  const venueMax = Math.max(...venues.flatMap((venue) => venue.shares));

  const related = useMemo(() => {
    if (isField) return scope.topics.filter((topic) => `field:${topic.field}` === stat.id).map((topic) => ({ id: topic.id, label: topic.label, from: topic.shares[0], to: topic.shares.at(-1) })).sort((a, b) => b.to - a.to);
    return scope.pairs
      .filter((pair) => pair.a.id === stat.id || pair.b.id === stat.id)
      .map((pair) => {
        const other = pair.a.id === stat.id ? pair.b : pair.a;
        return { id: other.id, label: other.label, from: stat.counts[0] ? pair.counts[0] / stat.counts[0] : 0, to: stat.counts.at(-1) ? pair.counts.at(-1) / stat.counts.at(-1) : 0 };
      })
      .sort((a, b) => b.to - a.to)
      .slice(0, 6);
  }, [scope, stat, isField]);

  const pick = scope.picks.find((row) => row.id === stat.id);
  const pickRate = pick && t.pickRate(pick.lift.toFixed(2), Math.abs(pick.pickZ) >= 2);
  const examples = useMemo(() => {
    const inTopic = (topic) => (isField ? `field:${topic.field}` === stat.id : topic.id === stat.id);
    const inScope = new Set(scope.editions.filter((edition) => edition.year === last).map((edition) => edition.conference));
    const found = papers.filter((paper) => paper.year === last && paper.mark && inScope.has(paper.conference) && inTopic(paper.topics[0]));
    // One from each venue in turn, so the five are not all from the venue that happens to come first.
    const turns = new Map();
    const turn = new Map(found.map((paper) => {
      const taken = turns.get(paper.conference) ?? 0;
      turns.set(paper.conference, taken + 1);
      return [paper, taken];
    }));
    return found.sort((a, b) => turn.get(a) - turn.get(b)).slice(0, 5);
  }, [papers, scope, stat.id, isField, last]);

  return (
    <>
      {!wide && <button type="button" className="backdrop" aria-label={t.closeTopics} onClick={onClose} />}
      <aside className="reader topic-panel is-open" ref={panel} aria-label={t.chosenTopic} role={wide ? undefined : 'dialog'} aria-modal={wide ? undefined : true}>
        <div className="reader-tags">
          <span className="muted">{chosen ? (isField ? t.fieldKind : summary.fields.find((field) => field.id === stat.field)?.label) : t.finding.rising}</span>
          {!wide && (
            <button type="button" className="icon-button" ref={close} onClick={onClose} aria-label={t.close}>
              <X size={20} />
            </button>
          )}
        </div>
        <h2>{stat.label}</h2>

        <div className="topic-change">
          <div>
            <p className="topic-now">{share(stat.shares.at(-1))}</p>
            <p>
              <Trend direction={stat.direction} /> {t.changeSince(first, share(stat.shares[0]), t.points(signed(stat.change)))}
              {stat.direction === 'flat' && ` (${t.direction.flat})`}
            </p>
          </div>
          <div className="topic-bars">
            <YearBars values={stat.shares} direction={stat.direction} />
            <span>
              {years.map((year) => (
                <span key={year}>{year}</span>
              ))}
            </span>
          </div>
        </div>

        <button type="button" className="button button-main" onClick={() => onOpenPapers({ topic: stat.id, years: new Set([last]) })}>
          {t.seePapers(last, stat.counts.at(-1))}
        </button>

        <h3>{t.byConference}</h3>
        <div className="minis minis-panel">
          {venues.map((venue) => (
            <MiniTrend key={venue.id} label={venue.name} years={venue.years} shares={venue.shares} counts={venue.counts} max={venueMax} direction={venue.direction} muted={!scope.editions.some((edition) => edition.conference === venue.id)} />
          ))}
        </div>

        <h3>{isField ? t.topicsInField : t.studiedWith(first, last)}</h3>
        {related.length ? <Related rows={related} max={Math.max(0.01, ...related.flatMap((row) => [row.from, row.to]))} first={first} onTopic={onTopic} /> : <p className="muted">{t.noRelated}</p>}

        {pick && (
          <>
            <h3>{t.oralsAndSpotlights}</h3>
            <p>
              {pickRate[0]}
              <strong>{pickRate[1]}</strong>
              {pickRate[2]}
            </p>
          </>
        )}

        {examples.length > 0 && (
          <>
            <h3>{t.pickedPapers(last)}</h3>
            <ul className="examples">
              {examples.map((paper) => (
                <li key={paper.key}>
                  <button type="button" onClick={() => onOpenPaper(paper, stat.id)}>
                    <span className="example-tags">
                      <VenueTag paper={paper} />
                      <MarkTag mark={paper.mark} />
                    </span>
                    {paper.title}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </aside>
    </>
  );
}
