import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useText } from '../../language.jsx';

// One decimal below 20%, none above; `beside` is the number it is compared with, so both get the same.
export const share = (value, beside = value) => `${(value * 100).toFixed(Math.max(value, beside) < 0.1995 && value > 0 ? 1 : 0)}%`;
// A signed change in percentage points; one that rounds to nothing carries no sign.
export const signed = (value) => {
  const text = (Math.abs(value) * 100).toFixed(1);
  return text === '0.0' ? text : `${value > 0 ? '+' : '−'}${text}`;
};

// Round steps from 0 to just past `max`, five at most.
export function ticksUpTo(max) {
  const unit = [0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2].find((value) => max / value <= 5) ?? 0.25;
  return Array.from({ length: Math.ceil(max / unit - 1e-9) + 1 }, (_, index) => index * unit);
}

/* One tooltip for the whole view. `tip(title, rows)` returns the handlers a mark needs. */

const TipContext = createContext(null);
export const useTip = () => useContext(TipContext);

export function TipLayer({ children }) {
  const [tip, setTip] = useState(null);
  const box = useRef(null);
  const [place, setPlace] = useState({ left: 0, top: 0 });

  const bind = useCallback((title, rows = []) => {
    const show = (x, y) => setTip({ x, y, title, rows });
    return {
      onPointerMove: (event) => show(event.clientX, event.clientY),
      onPointerLeave: () => setTip(null),
      onFocus: (event) => {
        if (!event.currentTarget.matches(':focus-visible')) return;
        const rect = event.currentTarget.getBoundingClientRect();
        show(rect.left + Math.min(rect.width / 2, 200), rect.top + rect.height / 2);
      },
      onBlur: () => setTip(null),
    };
  }, []);

  useLayoutEffect(() => {
    if (!tip) return;
    const { width, height } = box.current.getBoundingClientRect();
    const left = Math.min(Math.max(8, tip.x + 14), window.innerWidth - width - 8);
    const top = tip.y + 18 + height > window.innerHeight - 8 ? tip.y - height - 12 : tip.y + 18;
    setPlace({ left, top: Math.max(8, top) });
  }, [tip]);

  useEffect(() => {
    const hide = () => setTip(null);
    window.addEventListener('scroll', hide, true);
    return () => window.removeEventListener('scroll', hide, true);
  }, []);

  return (
    <TipContext.Provider value={bind}>
      {children}
      {tip && (
        <div className="tip" ref={box} style={place} role="status">
          <p>{tip.title}</p>
          {tip.rows.length > 0 && (
            <dl>
              {tip.rows.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      )}
    </TipContext.Provider>
  );
}

export function useWidth(fallback = 640) {
  const ref = useRef(null);
  const [width, setWidth] = useState(fallback);
  useLayoutEffect(() => {
    if (!ref.current) return undefined;
    const update = () => setWidth(Math.round(ref.current?.clientWidth || fallback));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [fallback]);
  return [ref, width];
}

/* A chart with its finding, and the same numbers as a table one click away. */

export function Figure({ id, title, lead, note, table, children }) {
  const t = useText();
  const [asTable, setAsTable] = useState(false);
  return (
    <section className="figure" id={id} aria-labelledby={`${id}-title`}>
      <div className="figure-head">
        <h2 id={`${id}-title`}>{title}</h2>
        {table && (
          <button type="button" className="text-button" aria-pressed={asTable} onClick={() => setAsTable((value) => !value)}>
            {asTable ? t.showChart : t.showTable}
          </button>
        )}
      </div>
      {lead && <p className="figure-lead">{lead}</p>}
      <div className="figure-body">{asTable ? <DataTable {...table()} /> : children}</div>
      {note && <p className="figure-note">{note}</p>}
    </section>
  );
}

function DataTable({ columns, rows }) {
  return (
    <div className="data-table">
      <table>
        <thead>
          <tr>
            {columns.map((column, index) => (
              <th key={index} scope="col">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>
              {row.map((cell, column) => (column ? <td key={column}>{cell}</td> : <th key={column} scope="row">{cell}</th>))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Trend({ direction }) {
  const t = useText();
  return <span className={`trend trend-${direction}`} aria-label={t.direction[direction]} role="img" />;
}

/* Three thin columns, one per year, the latest in full colour. */
export function YearBars({ values, max = Math.max(...values), direction = 'flat', className = '' }) {
  return (
    <span className={`year-bars tone-${direction} ${className}`} aria-hidden="true">
      {values.map((value, index) => (
        <i key={index} style={{ height: `${max ? Math.max(value ? 6 : 2, (value / max) * 100) : 2}%` }} />
      ))}
    </span>
  );
}

/* A small line over the years on a scale shared with its neighbours. */
export function MiniTrend({ label, years, shares, counts, max, direction = 'flat', muted = false }) {
  const t = useText();
  const tip = useTip();
  const [ref, width] = useWidth(140);
  const height = 62;
  const pad = 6;
  const x = (index) => (years.length > 1 ? pad + (index / (years.length - 1)) * (width - pad * 2) : width / 2);
  const y = (value) => height - pad - (max ? value / max : 0) * (height - pad * 2);
  return (
    <div className={`mini tone-${direction} ${muted ? 'is-muted' : ''}`} {...tip(label, years.map((year, index) => [t.year(year), `${share(shares[index])} (${t.papers(counts[index])})`]))}>
      <div className="mini-head">
        <strong>{label}</strong>
        <span>{share(shares.at(-1))}</span>
      </div>
      <div ref={ref}>
        <svg width={width} height={height} role="img" aria-label={`${label}: ${years.map((year, index) => `${t.year(year)} ${share(shares[index])}`).join(', ')}`}>
          <line className="axis" x1="0" x2={width} y1={height - 1} y2={height - 1} />
          <polyline className="mini-line" points={shares.map((value, index) => `${x(index)},${y(value)}`).join(' ')} />
          {shares.map((value, index) => (
            <circle key={years[index]} className={index === shares.length - 1 ? 'mini-dot' : 'mini-dot is-past'} cx={x(index)} cy={y(value)} r={index === shares.length - 1 ? 4.5 : 3} />
          ))}
        </svg>
      </div>
      <div className="mini-years">
        <span>{years[0]}</span>
        {years.length > 1 && <span>{years.at(-1)}</span>}
      </div>
    </div>
  );
}

/* Before and after on one scale: a hollow dot for the first year, a solid one for the last. */
export function ShiftRows({ rows, max, ticks, first, last, selected, onSelect }) {
  const t = useText();
  const tip = useTip();
  const at = (value) => `${(value / max) * 100}%`;
  return (
    <div className="shift">
      <div className="shift-axis" aria-hidden="true">
        <span />
        <div>
          {ticks.map((tick) => (
            <span key={tick} style={{ left: at(tick) }}>
              {Math.round(tick * 100)}%
            </span>
          ))}
        </div>
        <span />
      </div>
      {rows.map((row) => {
        const from = Math.min(row.shares[0], row.shares.at(-1));
        const to = Math.max(row.shares[0], row.shares.at(-1));
        const Tag = onSelect ? 'button' : 'div';
        return (
          <Tag
            key={row.id}
            type={onSelect ? 'button' : undefined}
            className={`shift-row tone-${row.direction} ${row.className ?? ''} ${selected === row.id ? 'is-on' : ''}`}
            onClick={onSelect ? () => onSelect(row.id) : undefined}
            {...tip(row.label, row.years.map((year, index) => [t.year(year), `${share(row.shares[index])} (${t.papers(row.counts[index])})`]))}
          >
            <span className="shift-label">{row.label}</span>
            <span className="shift-plot">
              {ticks.map((tick) => (
                <i key={tick} className="shift-grid" style={{ left: at(tick) }} />
              ))}
              <i className="shift-line" style={{ left: at(from), width: `${((to - from) / max) * 100}%` }} />
              <i className="shift-dot is-first" style={{ left: at(row.shares[0]) }} />
              <i className="shift-dot" style={{ left: at(row.shares.at(-1)) }} />
            </span>
            <span className="shift-value">
              {share(row.shares[0], row.shares.at(-1))} <span aria-hidden="true">→</span> <strong>{share(row.shares.at(-1), row.shares[0])}</strong>
            </span>
          </Tag>
        );
      })}
      <p className="legend">
        <span className="key-dot is-first" /> {t.year(first)} <span className="key-dot" /> {t.year(last)}
      </p>
    </div>
  );
}

const LABEL_FONT = '600 13px "Wanted Sans Variable"';

// Text is measured to place labels, so charts lay out again once the web font has arrived.
export function useFontReady() {
  const [ready, setReady] = useState(() => document.fonts.check(LABEL_FONT));
  useEffect(() => {
    let alive = true;
    document.fonts.load(LABEL_FONT).then(() => alive && setReady(true), () => {});
    return () => {
      alive = false;
    };
  }, []);
  return ready;
}

let context;
export function textWidth(text) {
  context ??= document.createElement('canvas').getContext('2d');
  context.font = `${LABEL_FONT}, sans-serif`;
  return context.measureText(text).width;
}
