import { useEffect, useLayoutEffect, useRef, useState } from 'react';

// One tooltip for the whole page. Marks call tip() and spread the handlers; keyboard focus shows the same content.
let publish = null;

export function showTip(x, y, content) {
  publish?.({ x, y, content });
}

export function hideTip() {
  publish?.(null);
}

export function tip(render) {
  return {
    onPointerMove: (event) => showTip(event.clientX, event.clientY, render()),
    onPointerLeave: hideTip,
    onFocus: (event) => {
      const box = event.currentTarget.getBoundingClientRect();
      showTip(box.left + box.width / 2, box.bottom - 8, render());
    },
    onBlur: hideTip,
  };
}

export function TooltipLayer() {
  const [state, setState] = useState(null);
  const [position, setPosition] = useState({ left: 0, top: 0 });
  const ref = useRef(null);

  useEffect(() => {
    publish = setState;
    return () => {
      publish = null;
    };
  }, []);

  useLayoutEffect(() => {
    if (!state || !ref.current) return;
    const { width, height } = ref.current.getBoundingClientRect();
    let left = state.x + 14;
    if (left + width > window.innerWidth - 8) left = state.x - width - 14;
    let top = state.y + 18;
    if (top + height > window.innerHeight - 8) top = state.y - height - 12;
    setPosition({ left: Math.max(8, left), top: Math.max(8, top) });
  }, [state]);

  if (!state) return null;
  return (
    <div ref={ref} className="tooltip" role="tooltip" style={position}>
      {state.content}
    </div>
  );
}

// Values lead, labels follow; series are keyed with a short stroke of their colour.
export function TipBody({ title, rows = [], note }) {
  return (
    <>
      {title && <div className="tooltip-title">{title}</div>}
      {rows.map((row) => (
        <div className={`tooltip-row ${row.active ? 'is-active' : ''}`} key={row.label}>
          {row.color && <i className="line-key" style={{ background: row.color }} />}
          <strong>{row.value}</strong>
          <span>{row.label}</span>
        </div>
      ))}
      {note && <div className="tooltip-note">{note}</div>}
    </>
  );
}
