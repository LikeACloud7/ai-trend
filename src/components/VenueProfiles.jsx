import { formatNumber, formatPercent } from '../analytics.js';
import { TipBody, tip } from './Tooltip.jsx';

const STEPS = 8;

// Heatmap of topic share inside each venue. One hue, light to dark; every cell also prints its value.
export function VenueProfiles({ profiles, focus, onFocus }) {
  const { rows, order, overallShare } = profiles;
  if (!rows.length) return <p className="empty-note">No papers in this selection.</p>;

  const topics = [...order.filter((topic) => topic.id !== 'other'), ...order.filter((topic) => topic.id === 'other')];
  const max = Math.max(...rows.flatMap((row) => topics.map((topic) => row.topics.get(topic.id)?.share ?? 0)), 0.01);
  const step = (share) => Math.min(STEPS - 1, Math.floor((share / max) * STEPS));

  return (
    <div className="table-scroll">
      <table className="heatmap">
        <caption className="visually-hidden">Share of each venue's papers per topic, in percent.</caption>
        <thead>
          <tr>
            <th scope="col" className="heatmap-corner">
              Venue
            </th>
            {topics.map((topic) => (
              <th scope="col" key={topic.id} className={focus === topic.id ? 'is-focus' : ''}>
                <button type="button" onClick={() => onFocus(topic.id)} title={`Focus on ${topic.label}`}>
                  <span>{topic.short ?? topic.label}</span>
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.conference.id}>
              <th scope="row">
                {row.conference.name}
                <small>{formatNumber(row.total)}</small>
              </th>
              {topics.map((topic) => {
                const cell = row.topics.get(topic.id);
                const share = cell?.share ?? 0;
                const average = overallShare.get(topic.id) ?? 0;
                return (
                  <td
                    key={topic.id}
                    className={`heat heat-${step(share)} ${focus === topic.id ? 'is-focus' : ''}`}
                    tabIndex={0}
                    {...tip(() => (
                      <TipBody
                        title={`${topic.label} at ${row.conference.name}`}
                        rows={[
                          { value: formatPercent(share), label: `${formatNumber(cell?.count ?? 0)} of ${formatNumber(row.total)} papers` },
                          { value: average ? `${(share / average).toFixed(1)}×` : '–', label: 'the share across selected venues' },
                        ]}
                      />
                    ))}
                  >
                    {(share * 100).toFixed(share < 0.0995 ? 1 : 0)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
