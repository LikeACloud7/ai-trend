import { useMemo, useState } from 'react';
import { useText } from '../../language.jsx';
import { share, signed, textWidth, ticksUpTo, useFontReady, useTip, useWidth } from './parts.jsx';

/* Topic map: how common a topic is now against how much its share grew. */

const X_TICKS = [0.003, 0.01, 0.03, 0.1, 0.3];
const Y_TICKS = [0.25, 0.5, 1, 2, 4, 8, 16];
const CAP = 16;

export function TopicMap({ scope, selected, onSelect }) {
  const t = useText();
  const tip = useTip();
  const [ref, width] = useWidth();
  const [near, setNear] = useState(null);
  const fontReady = useFontReady();
  const height = width < 520 ? 460 : 560;
  const margin = { top: 14, right: 14, bottom: 44, left: 46 };

  const { dots, labels, xTicks, yTicks, x, y } = useMemo(() => {
    const topics = scope.topics.filter((topic) => topic.counts[0] + topic.counts.at(-1) >= 12 && topic.counts.at(-1) > 0);
    const shares = topics.map((topic) => topic.shares.at(-1));
    const ratios = topics.map((topic) => Math.min(CAP, Math.max(1 / CAP, topic.ratio)));
    const x0 = Math.log(Math.min(...shares) * 0.8);
    const x1 = Math.log(Math.max(...shares) * 1.25);
    const y0 = Math.log2(Math.min(0.5, ...ratios)) - 0.25;
    const y1 = Math.log2(Math.max(2, ...ratios)) + 0.3;
    const x = (value) => margin.left + ((Math.log(value) - x0) / (x1 - x0)) * (width - margin.left - margin.right);
    const y = (value) => height - margin.bottom - ((Math.log2(value) - y0) / (y1 - y0)) * (height - margin.top - margin.bottom);
    const dots = topics.map((topic, index) => ({ topic, cx: x(shares[index]), cy: y(ratios[index]) }));

    // Label the topics that matter most first and skip a name when no side of its dot is free.
    const boxes = dots.map(({ cx, cy }) => [cx - 6, cy - 6, cx + 6, cy + 6]);
    const free = (box) =>
      box[0] >= margin.left && box[2] <= width - 2 && box[1] >= 2 && box[3] <= height - margin.bottom && !boxes.some((other) => box[0] < other[2] && box[2] > other[0] && box[1] < other[3] && box[3] > other[1]);
    const weight = ({ topic }) => (topic.id === selected ? 1000 : Math.abs(topic.change) * 200 + Math.abs(Math.log2(Math.min(CAP, Math.max(1 / CAP, topic.ratio)))) + topic.shares.at(-1) * 12);
    const labels = [];
    for (const dot of [...dots].sort((a, b) => weight(b) - weight(a))) {
      const w = textWidth(dot.topic.label) + 2;
      const { cx, cy } = dot;
      const options = [
        [cx + 9, cy - 8],
        [cx - 9 - w, cy - 8],
        [cx - w / 2, cy - 23],
        [cx - w / 2, cy + 7],
        [cx - w + 8, cy - 23],
        [cx - w + 8, cy + 7],
        [cx - 8, cy - 23],
        [cx - 8, cy + 7],
      ];
      const spot = options.find(([left, top]) => free([left, top, left + w, top + 16]));
      if (!spot) continue;
      boxes.push([spot[0], spot[1], spot[0] + w, spot[1] + 16]);
      labels.push({ topic: dot.topic, middle: spot[0] + w / 2, top: spot[1] + 12.5 });
    }
    const inside = (value, low, high) => value >= low && value <= high;
    return { dots, labels, x, y, xTicks: X_TICKS.filter((tick) => inside(Math.log(tick), x0, x1)), yTicks: Y_TICKS.filter((tick) => inside(Math.log2(tick), y0, y1)) };
  }, [scope, width, height, selected, fontReady]);

  const nearest = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const px = event.clientX - rect.left;
    const py = event.clientY - rect.top;
    let best = null;
    for (const dot of dots) {
      const distance = Math.hypot(dot.cx - px, dot.cy - py);
      if (distance < 26 && (!best || distance < best.distance)) best = { ...dot, distance };
    }
    return best;
  };
  const lit = near ?? selected;

  return (
    <div ref={ref}>
      <svg
        className="map"
        width={width}
        height={height}
        role="img"
        aria-label={`${t.mapLabel(scope.first, scope.last)} ${t.sameAsTable}`}
        style={{ cursor: near ? 'pointer' : undefined }}
        onPointerMove={(event) => {
          const dot = nearest(event);
          setNear(dot?.topic.id ?? null);
          if (!dot) return tip('').onPointerLeave();
          const { topic } = dot;
          return tip(topic.label, [...scope.years.map((year, index) => [t.year(year), `${share(topic.shares[index])} (${t.papers(topic.counts[index])})`]), [t.column.change, `${t.points(signed(topic.change))}, ${t.direction[topic.direction]}`]]).onPointerMove(event);
        }}
        onPointerLeave={() => {
          setNear(null);
          tip('').onPointerLeave();
        }}
        onClick={(event) => {
          const dot = nearest(event);
          if (dot) onSelect(dot.topic.id);
        }}
      >
        {yTicks.map((tick) => (
          <g key={tick}>
            <line className={tick === 1 ? 'reference' : 'grid'} x1={margin.left} x2={width - margin.right} y1={y(tick)} y2={y(tick)} />
            <text className="tick" x={margin.left - 8} y={y(tick) + 4} textAnchor="end">
              {t.times(tick < 1 ? `1/${1 / tick}` : tick)}
            </text>
          </g>
        ))}
        {xTicks.map((tick) => (
          <text key={tick} className="tick" x={x(tick)} y={height - margin.bottom + 18} textAnchor="middle">
            {Number((tick * 100).toFixed(1))}%
          </text>
        ))}
        <line className="axis" x1={margin.left} x2={width - margin.right} y1={height - margin.bottom} y2={height - margin.bottom} />
        <text className="axis-title" x={width - margin.right} y={height - 6} textAnchor="end">
          {t.mapAxis(scope.last)}
        </text>
        {dots.map(({ topic, cx, cy }) => (
          <circle key={topic.id} className={`dot tone-${topic.direction} ${lit === topic.id ? 'is-on' : ''}`} cx={cx} cy={cy} r={lit === topic.id ? 8 : 5.5} />
        ))}
        {labels.map(({ topic, middle, top }) => (
          <text key={topic.id} className={`dot-label ${lit === topic.id ? 'is-on' : ''}`} x={middle} y={top} textAnchor="middle">
            {topic.label}
          </text>
        ))}
      </svg>
      <p className="legend">
        <span className="key-dot tone-up" /> {t.risingTopics} <span className="key-dot tone-down" /> {t.fallingTopics} <span className="key-dot tone-flat" /> {t.direction.flat}
      </p>
    </div>
  );
}

/* Topic pairs: arcs between topics that increasingly share papers. */

export function PairArcs({ scope, pairs, order, selected, onSelect }) {
  const t = useText();
  const tip = useTip();
  const [ref, width] = useWidth(420);
  const [hover, setHover] = useState(null);
  useFontReady();
  const nodes = useMemo(() => {
    const used = new Map(pairs.flatMap(({ a, b }) => [[a.id, a], [b.id, b]]));
    return order.filter((id) => used.has(id)).map((id) => used.get(id));
  }, [pairs, order]);
  const step = 30;
  const top = 18;
  const height = top * 2 + step * (nodes.length - 1);
  const labelWidth = Math.min(width * 0.56, Math.max(...nodes.map((node) => textWidth(node.label))) + 18);
  const y = (id) => top + nodes.findIndex((node) => node.id === id) * step;
  const reach = width - labelWidth - 14;
  const span = Math.max(...pairs.map(({ a, b }) => Math.abs(y(a.id) - y(b.id))));
  const thickest = Math.max(...pairs.map((pair) => pair.change));
  const focus = hover ?? (nodes.some((node) => node.id === selected) ? selected : null);

  return (
    <div ref={ref}>
      <svg className="arcs" width={width} height={height} role="img" aria-label={`${t.pairsLabel} ${t.sameAsTable}`}>
        {pairs.map((pair) => {
          const y1 = y(pair.a.id);
          const y2 = y(pair.b.id);
          const out = labelWidth + 8 + (Math.abs(y2 - y1) / span) * reach * 1.28;
          const on = !focus || focus === pair.a.id || focus === pair.b.id;
          const path = `M${labelWidth + 8},${y1} C${out},${y1} ${out},${y2} ${labelWidth + 8},${y2}`;
          return (
            <g key={`${pair.a.id}-${pair.b.id}`} className={`arc ${on ? '' : 'is-off'}`} {...tip(`${pair.a.label} + ${pair.b.label}`, scope.years.map((year, index) => [t.year(year), t.papers(pair.counts[index])]))}>
              <path className="arc-line" d={path} strokeWidth={1.5 + (pair.change / thickest) * 8} />
              <path className="arc-hit" d={path} />
            </g>
          );
        })}
        {nodes.map((node) => (
          <g key={node.id} className={`arc-node ${selected === node.id ? 'is-on' : ''}`} onPointerEnter={() => setHover(node.id)} onPointerLeave={() => setHover(null)} onClick={() => onSelect(node.id)}>
            <rect x="0" y={y(node.id) - step / 2} width={labelWidth + 12} height={step} fill="transparent" />
            <circle cx={labelWidth + 4} cy={y(node.id)} r="4.5" />
            <text x={labelWidth - 7} y={y(node.id) + 4.5} textAnchor="end">
              {node.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

/* Lines for the words someone types, one colour per position in the list. */

export function WordLines({ scope, series }) {
  const t = useText();
  const tip = useTip();
  const [ref, width] = useWidth();
  const [column, setColumn] = useState(null);
  useFontReady();
  const height = 280;
  const labelRoom = Math.min(170, Math.max(60, ...series.map(({ word }) => textWidth(word) + 60)));
  const margin = { top: 12, right: labelRoom, bottom: 28, left: 40 };
  const max = Math.max(0.001, ...series.flatMap(({ shares }) => shares));
  const ticks = ticksUpTo(max);
  const top = ticks.at(-1);
  const x = (index) => margin.left + 10 + (scope.years.length > 1 ? index / (scope.years.length - 1) : 0.5) * (width - margin.left - margin.right - 20);
  const y = (value) => height - margin.bottom - (value / top) * (height - margin.top - margin.bottom);

  // Names sit at the line ends; where ends crowd together the names spread out and a hairline ties each to its line.
  const ends = series.map(({ word, shares }, index) => ({ word, index, value: shares.at(-1), at: y(shares.at(-1)) })).sort((a, b) => a.at - b.at);
  ends.forEach((end, index) => {
    end.label = index ? Math.max(end.at, ends[index - 1].label + 18) : end.at;
  });
  const overflow = Math.max(0, (ends.at(-1)?.label ?? 0) - (height - margin.bottom));
  if (overflow) for (let index = ends.length - 1; index >= 0; index -= 1) ends[index].label = Math.min(ends[index].label, index === ends.length - 1 ? height - margin.bottom : ends[index + 1].label - 18);

  const move = (event) => {
    const px = event.clientX - event.currentTarget.getBoundingClientRect().left;
    const index = scope.years.reduce((best, _, candidate) => (Math.abs(x(candidate) - px) < Math.abs(x(best) - px) ? candidate : best), 0);
    setColumn(index);
    tip(t.titlesIn(scope.years[index]), [...series].sort((a, b) => b.shares[index] - a.shares[index]).map(({ word, shares, counts }) => [word, `${share(shares[index])} (${t.papers(counts[index])})`])).onPointerMove(event);
  };

  return (
    <div ref={ref}>
      <svg
        className="lines"
        width={width}
        height={height}
        role="img"
        aria-label={series.map(({ word, shares }) => `${word}: ${scope.years.map((year, index) => `${t.year(year)} ${share(shares[index])}`).join(', ')}`).join('. ')}
        onPointerMove={move}
        onPointerLeave={() => {
          setColumn(null);
          tip('').onPointerLeave();
        }}
      >
        {ticks.map((tick) => (
          <g key={tick}>
            <line className="grid" x1={margin.left} x2={width - margin.right} y1={y(tick)} y2={y(tick)} />
            <text className="tick" x={margin.left - 8} y={y(tick) + 4} textAnchor="end">
              {Number((tick * 100).toFixed(1))}%
            </text>
          </g>
        ))}
        {scope.years.map((year, index) => (
          <text key={year} className="tick" x={x(index)} y={height - 8} textAnchor="middle">
            {year}
          </text>
        ))}
        {column !== null && <line className="crosshair" x1={x(column)} x2={x(column)} y1={margin.top} y2={height - margin.bottom} />}
        {series.map(({ word, shares }, index) => (
          <g key={word} className={`series series-${index + 1}`}>
            <polyline points={shares.map((value, year) => `${x(year)},${y(value)}`).join(' ')} />
            {shares.map((value, year) => (
              <circle key={scope.years[year]} cx={x(year)} cy={y(value)} r="4.5" />
            ))}
          </g>
        ))}
        {ends.map((end) => (
          <g key={end.word}>
            {Math.abs(end.label - end.at) > 3 && <line className="leader" x1={x(scope.years.length - 1) + 7} y1={end.at} x2={width - margin.right + 4} y2={end.label} />}
            <text className="end-label" x={width - margin.right + 8} y={end.label + 4}>
              {end.word} <tspan>{share(end.value)}</tspan>
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

/* Authors per paper, first year against last. */

export function AuthorColumns({ scope }) {
  const t = useText();
  const tip = useTip();
  const last = scope.years.length - 1;
  const max = Math.max(...scope.authors.flatMap(({ shares }) => [shares[0], shares[last]]));
  return (
    <div>
      <div className="authors" role="img" aria-label={`${t.authorsLabel(scope.first, scope.last)} ${t.sameAsTable}`}>
        {scope.authors.map(({ shares }, index) => {
          const label = index === scope.authors.length - 1 ? `${index + 1}+` : index + 1;
          return (
            <div key={label} className="authors-slot" {...tip(t.authorSlot(index + 1, index === scope.authors.length - 1), [[t.year(scope.first), share(shares[0])], [t.year(scope.last), share(shares[last])]])}>
              <div>
                <i className="is-first" style={{ height: `${(shares[0] / max) * 100}%` }} />
                <i style={{ height: `${(shares[last] / max) * 100}%` }} />
              </div>
              <span>{label}</span>
            </div>
          );
        })}
      </div>
      <p className="legend">
        <span className="key-bar is-first" /> {t.year(scope.first)} <span className="key-bar" /> {t.year(scope.last)}
        <span className="legend-note">{t.authorsAxis}</span>
      </p>
    </div>
  );
}
