import { useState } from 'react';
import { formatNumber, formatPercent, formatPoints } from '../analytics.js';
import { TipBody, hideTip, showTip } from './Tooltip.jsx';

const WIDTH = 100;
const HEIGHT = 44;

function Sparkline({ topic, max }) {
  const [hover, setHover] = useState(null);
  const { points } = topic;
  const x = (index) => (points.length > 1 ? (index / (points.length - 1)) * WIDTH : WIDTH / 2);
  const y = (share) => HEIGHT - 2 - (share / max) * (HEIGHT - 6);
  const line = points.map((point, index) => `${index ? 'L' : 'M'}${x(index).toFixed(2)},${y(point.share).toFixed(2)}`).join(' ');
  const area = `${line} L${x(points.length - 1)},${HEIGHT} L${x(0)},${HEIGHT} Z`;
  const marked = hover ?? points.length - 1;

  const onMove = (event) => {
    const box = event.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    const index = Math.round(ratio * (points.length - 1));
    setHover(index);
    showTip(
      event.clientX,
      event.clientY,
      <TipBody
        title={topic.label}
        rows={points.map((point, pointIndex) => ({
          value: formatPercent(point.share),
          label: `${point.year}, ${formatNumber(point.count)} of ${formatNumber(point.total)}`,
          active: pointIndex === index,
        }))}
      />,
    );
  };

  return (
    <span
      className="spark"
      onPointerMove={onMove}
      onPointerLeave={() => {
        setHover(null);
        hideTip();
      }}
    >
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true">
        <path className="spark-area" d={area} />
        <path className="spark-line" d={line} vectorEffect="non-scaling-stroke" />
      </svg>
      {hover !== null && <i className="spark-cross" style={{ left: `${x(hover)}%` }} />}
      {points.length > 0 && (
        <i className="spark-dot" style={{ left: `${x(marked)}%`, top: `${(y(points[marked].share) / HEIGHT) * 100}%` }} />
      )}
    </span>
  );
}

function TrendTable({ series, years }) {
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>
            <th scope="col">Topic</th>
            {years.map((year) => (
              <th scope="col" key={year} className="num">
                {year}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {series.map((topic) => (
            <tr key={topic.id}>
              <th scope="row">{topic.label}</th>
              {years.map((year) => {
                const point = topic.points.find((item) => item.year === year);
                return (
                  <td key={year} className="num" title={point ? `${formatNumber(point.count)} papers` : ''}>
                    {point ? formatPercent(point.share) : ''}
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

// Small multiples: one panel per topic, all on the same scale unless "fit each" is chosen.
export function TopicTrends({ series, view, scale, focus, onFocus }) {
  const ranked = series
    .filter((topic) => topic.points.length && topic.id !== 'other')
    .sort((a, b) => b.points.at(-1).share - a.points.at(-1).share);
  if (!ranked.length) return <p className="empty-note">No papers in this selection.</p>;

  const years = ranked[0].points.map((point) => point.year);
  if (view === 'table') return <TrendTable series={ranked} years={years} />;

  const sharedMax = Math.max(...ranked.flatMap((topic) => topic.points.map((point) => point.share)), 0.01);

  return (
    <div className="trend-grid">
      {ranked.map((topic) => {
        const last = topic.points.at(-1);
        const previous = topic.points.at(-2);
        const ownMax = Math.max(...topic.points.map((point) => point.share), 0.005);
        return (
          <button
            type="button"
            key={topic.id}
            className={`trend ${focus === topic.id ? 'is-focus' : ''}`}
            aria-pressed={focus === topic.id}
            onClick={() => onFocus(topic.id)}
          >
            <span className="trend-name">{topic.label}</span>
            <span className="trend-figure">
              <strong>{formatPercent(last.share)}</strong>
              {previous && <span>{formatPoints(last.share - previous.share)}</span>}
            </span>
            <Sparkline topic={topic} max={scale === 'shared' ? sharedMax : ownMax * 1.15} />
            <span className="trend-axis">
              <span>{years[0]}</span>
              <span>{years.at(-1)}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
