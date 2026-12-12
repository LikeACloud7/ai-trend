import { useEffect, useRef, useState } from 'react';
import { formatNumber, formatPercent } from '../analytics.js';
import { TipBody, hideTip, showTip } from './Tooltip.jsx';

const HEIGHT = 250;
const MARGIN = { top: 14, right: 18, bottom: 28, left: 46 };
const TICK_STEPS = [0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.25, 0.5];

function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(640);
  useEffect(() => {
    if (!ref.current) return undefined;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(280, entry.contentRect.width)));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}

function axisTicks(max) {
  const step = TICK_STEPS.find((candidate) => max / candidate <= 5) ?? 0.5;
  const top = Math.ceil(max / step) * step;
  const ticks = [];
  for (let value = 0; value <= top + step / 2; value += step) ticks.push(value);
  return { top, ticks, digits: step < 0.01 ? 1 : 0 };
}

// Lines break where a venue has no papers for a year instead of bridging the gap.
function segments(points, years) {
  const runs = [];
  let run = [];
  for (const year of years) {
    const point = points.find((item) => item.year === year);
    if (point) run.push(point);
    else if (run.length) {
      runs.push(run);
      run = [];
    }
  }
  if (run.length) runs.push(run);
  return runs;
}

function LineChart({ series, colorOf, label }) {
  const [ref, width] = useWidth();
  const [hover, setHover] = useState(null);
  const { years, overall, venues } = series;
  const plotWidth = width - MARGIN.left - MARGIN.right;
  const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const peak = Math.max(...overall.map((point) => point.share), ...venues.flatMap((venue) => venue.points.map((point) => point.share)), 0.001);
  const { top, ticks, digits } = axisTicks(peak);
  const x = (year) => MARGIN.left + (years.length > 1 ? (years.indexOf(year) / (years.length - 1)) * plotWidth : plotWidth / 2);
  const y = (share) => MARGIN.top + (1 - share / top) * plotHeight;
  const path = (points) => points.map((point, index) => `${index ? 'L' : 'M'}${x(point.year).toFixed(1)},${y(point.share).toFixed(1)}`).join(' ');

  const onMove = (event) => {
    const box = event.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (event.clientX - box.left - MARGIN.left) / plotWidth));
    const year = years[Math.round(ratio * (years.length - 1))];
    setHover(year);
    const at = (points) => points.find((point) => point.year === year);
    showTip(
      event.clientX,
      event.clientY,
      <TipBody
        title={`${label} in ${year}`}
        rows={[
          { color: 'var(--ink)', value: formatPercent(at(overall)?.share ?? 0, 2), label: `all selected venues, ${formatNumber(at(overall)?.count ?? 0)} papers` },
          ...venues
            .filter((venue) => at(venue.points))
            .map((venue) => ({
              color: colorOf(venue.conference.id),
              value: formatPercent(at(venue.points).share, 2),
              label: `${venue.conference.name}, ${formatNumber(at(venue.points).count)} of ${formatNumber(at(venue.points).total)}`,
            })),
        ]}
      />,
    );
  };

  return (
    <div ref={ref} className="line-chart">
      <svg
        width={width}
        height={HEIGHT}
        role="img"
        aria-label={`${label}: share of papers per year, overall and per venue`}
        onPointerMove={onMove}
        onPointerLeave={() => {
          setHover(null);
          hideTip();
        }}
      >
        {ticks.map((tick) => (
          <g key={tick}>
            <line className="grid-line" x1={MARGIN.left} x2={width - MARGIN.right} y1={y(tick)} y2={y(tick)} />
            <text className="axis-text" x={MARGIN.left - 8} y={y(tick) + 4} textAnchor="end">
              {(tick * 100).toFixed(digits)}%
            </text>
          </g>
        ))}
        <line className="base-line" x1={MARGIN.left} x2={width - MARGIN.right} y1={y(0)} y2={y(0)} />
        {years.map((year) => (
          <text className="axis-text" key={year} x={x(year)} y={HEIGHT - 8} textAnchor="middle">
            {year}
          </text>
        ))}
        {hover !== null && <line className="cross-line" x1={x(hover)} x2={x(hover)} y1={MARGIN.top} y2={y(0)} />}

        {venues.map((venue) => (
          <g key={venue.conference.id}>
            {segments(venue.points, years).map((run) => (
              <path key={run[0].year} className="series-line" d={path(run)} stroke={colorOf(venue.conference.id)} />
            ))}
            {venue.points.map((point) => (
              <circle
                key={point.year}
                className="series-dot"
                cx={x(point.year)}
                cy={y(point.share)}
                r={hover === point.year || venue.points.length === 1 ? 4 : 0}
                fill={colorOf(venue.conference.id)}
              />
            ))}
          </g>
        ))}
        <path className="series-line series-total" d={path(overall)} />
        {overall.map((point) => (
          <circle
            key={point.year}
            className="series-dot series-dot-total"
            cx={x(point.year)}
            cy={y(point.share)}
            r={hover === point.year || point === overall.at(-1) ? 4.5 : 0}
          />
        ))}
      </svg>
      <ul className="legend">
        <li>
          <i className="line-key line-key-total" />
          All selected venues
        </li>
        {venues.map((venue) => (
          <li key={venue.conference.id}>
            <i className="line-key" style={{ background: colorOf(venue.conference.id) }} />
            {venue.conference.name}
          </li>
        ))}
      </ul>
    </div>
  );
}

function ShareTable({ series }) {
  const rows = [{ name: 'All selected venues', points: series.overall }, ...series.venues.map((venue) => ({ name: venue.conference.name, points: venue.points }))];
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>
            <th scope="col">Venue</th>
            {series.years.map((year) => (
              <th scope="col" key={year} className="num">
                {year}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.name}>
              <th scope="row">{row.name}</th>
              {series.years.map((year) => {
                const point = row.points.find((item) => item.year === year);
                return (
                  <td key={year} className="num">
                    {point ? `${formatPercent(point.share, 2)} (${formatNumber(point.count)})` : ''}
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

function TopicMix({ topics, onFocus }) {
  const top = topics.filter((topic) => topic.count > 0).slice(0, 8);
  const max = Math.max(...top.map((topic) => topic.count), 1);
  return (
    <div className="mix">
      <h3>Topics of the matching papers</h3>
      {top.map((topic) => (
        <button type="button" className="mix-row" key={topic.id} onClick={() => onFocus(topic.id)} title={`Focus on ${topic.label}`}>
          <span className="mix-label">{topic.label}</span>
          <span className="mix-plot">
            <i style={{ width: `${(topic.count / max) * 100}%` }} />
          </span>
          <span className="mix-value">{formatPercent(topic.share, 0)}</span>
        </button>
      ))}
    </div>
  );
}

export function SelectionPanel({ label, series, view, colorOf, mix, onFocus }) {
  return (
    <div className={`selection ${mix ? 'has-mix' : ''}`}>
      {view === 'table' ? <ShareTable series={series} /> : <LineChart series={series} colorOf={colorOf} label={label} />}
      {mix && <TopicMix topics={mix} onFocus={onFocus} />}
    </div>
  );
}
