import { formatNumber, formatPercent, formatPoints } from '../analytics.js';
import { TipBody, tip } from './Tooltip.jsx';

// Diverging bars: topics that gained share on the right, topics that lost share on the left.
export function Movers({ movers, focus, onFocus }) {
  if (!movers) {
    return <p className="empty-note">Select at least two years with collected papers to compare them.</p>;
  }

  const rising = movers.rows.filter((row) => row.delta > 0).slice(0, 6);
  const cooling = movers.rows.filter((row) => row.delta < 0).slice(-6);
  const rows = [...rising, ...cooling];
  const max = Math.max(...rows.map((row) => Math.abs(row.delta)), 0.001);

  return (
    <div className="movers" role="list">
      {rows.map((row) => {
        const up = row.delta >= 0;
        const width = (Math.abs(row.delta) / max) * 34;
        return (
          <button
            type="button"
            role="listitem"
            key={row.id}
            className={`mover ${focus === row.id ? 'is-focus' : ''}`}
            onClick={() => onFocus(row.id)}
            {...tip(() => (
              <TipBody
                title={row.label}
                rows={[
                  { value: formatPercent(row.recentShare), label: `of ${movers.recentYear} papers (${formatNumber(row.count)})` },
                  { value: formatPercent(row.baseShare), label: `of ${movers.baseYear} papers` },
                  { value: formatPoints(row.delta), label: 'change in share' },
                ]}
              />
            ))}
          >
            <span className="mover-label">{row.label}</span>
            <span className="mover-plot">
              <i className="mover-axis" />
              <i
                className={`mover-bar ${up ? 'is-up' : 'is-down'}`}
                style={up ? { left: '50%', width: `${width}%` } : { right: '50%', width: `${width}%` }}
              />
              <span
                className={`mover-value ${up ? 'is-up' : 'is-down'}`}
                style={up ? { left: `calc(${50 + width}% + 6px)` } : { right: `calc(${50 + width}% + 6px)` }}
              >
                {formatPoints(row.delta)}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function TermList({ terms, scope, onPick, direction }) {
  return (
    <ul className="terms">
      {terms.map((term) => (
        <li key={term.term}>
          <button
            type="button"
            className="term"
            onClick={() => onPick(term.term)}
            {...tip(() => (
              <TipBody
                title={`“${term.term}” in paper titles`}
                rows={[
                  { value: formatPercent(term.recentShare, 2), label: `of ${scope.recentYear} titles (${formatNumber(term.recent)})` },
                  { value: formatPercent(term.baseShare, 2), label: `of ${scope.baseYear} titles (${formatNumber(term.base)})` },
                ]}
                note="Select to search for it."
              />
            ))}
          >
            <span>{term.term}</span>
            <b>{direction === 'up' ? `×${term.lift >= 10 ? Math.round(term.lift) : term.lift.toFixed(1)}` : `÷${(1 / term.lift).toFixed(1)}`}</b>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function EmergingTerms({ scope, onPick }) {
  if (!scope) return <p className="empty-note">Not enough titles in two consecutive years to compare wording.</p>;
  return (
    <div className="terms-block">
      <h3>Rising in titles</h3>
      <TermList terms={scope.rising.slice(0, 18)} scope={scope} onPick={onPick} direction="up" />
      <h3>Fading from titles</h3>
      <TermList terms={scope.fading.slice(0, 8)} scope={scope} onPick={onPick} direction="down" />
    </div>
  );
}
