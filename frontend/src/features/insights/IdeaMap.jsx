// The live idea map: one bubble per kind of idea, one dot per idea (blue = people, orange = AI
// people, green = merged). A dark ring marks the Top 10, a star the winner, a dashed bubble a
// kind people left empty (a gap). "Before AI" shows only people's ideas, so you see what AI added.
// It redraws itself as ideas arrive: new dots fade in, the rest slide to make room.
import { useEffect, useMemo, useRef, useState } from 'react';
import { SOURCES, SOURCE_LABEL, pct } from './viz.js';

const CELL_W = 240;
const DOT = 7;
const SPACE = 18;
const R_MIN = 48;
const R_MAX = 106;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

// Sunflower packing: the best-ranked ideas sit in the middle of their bubble.
function layout(dots) {
  const n = dots.length;
  const c = 0.6 * SPACE;
  let R = Math.max(R_MIN, c * Math.sqrt(n) + DOT + 12);
  let k = 1;
  if (R > R_MAX) {
    k = (R_MAX - 12) / (c * Math.sqrt(n) + DOT);
    R = R_MAX;
  }
  const r = Math.max(4, DOT * k);
  const placed = dots.map((d, i) => {
    const rho = c * k * Math.sqrt(i + 0.5);
    return { ...d, x: rho * Math.cos(i * GOLDEN), y: rho * Math.sin(i * GOLDEN), r };
  });
  return { R, placed };
}

const order = (a, b) => Number(b.winner) - Number(a.winner) || Number(b.top10) - Number(a.top10) || (a.rank ?? 999) - (b.rank ?? 999);

function star(r) {
  const points = [];
  for (let i = 0; i < 10; i += 1) {
    const rad = i % 2 ? r * 0.45 : r;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    points.push(`${(rad * Math.cos(a)).toFixed(1)},${(rad * Math.sin(a)).toFixed(1)}`);
  }
  return `M${points.join('L')}Z`;
}

function describe(d, themeLabel) {
  const parts = [`${d.title}`, `by ${d.by}`, themeLabel];
  if (d.winner) parts.push('the winner');
  else if (d.top10) parts.push(`Top 10, rank ${d.rank}`);
  if (d.score != null) parts.push(`score ${d.score}`);
  return parts.join(', ');
}

export function MapLegend() {
  return (
    <ul className="viz-legend" aria-label="Legend">
      {SOURCES.map((s) => (
        <li key={s.key}>
          <svg width="14" height="14" aria-hidden="true">
            <circle cx="7" cy="7" r="5" className={`map-dot src-${s.key}`} />
          </svg>
          {s.label}
        </li>
      ))}
      <li>
        <svg width="16" height="16" aria-hidden="true">
          <circle cx="8" cy="8" r="7" className="map-ring" />
          <circle cx="8" cy="8" r="4" className="map-dot src-none" />
        </svg>
        Top 10
      </li>
      <li>
        <svg width="16" height="16" aria-hidden="true">
          <path d={star(7)} transform="translate(8 8)" className="map-star src-none" />
        </svg>
        Winner
      </li>
      <li>
        <svg width="16" height="16" aria-hidden="true">
          <circle cx="8" cy="8" r="6.5" className="map-bubble map-gap" />
        </svg>
        Gap: no ideas from people
      </li>
    </ul>
  );
}

export default function IdeaMap({ themes, dots, compact = false }) {
  const [mode, setMode] = useState('after');
  const [tip, setTip] = useState(null);
  const [cols, setCols] = useState(4);
  const box = useRef(null);

  // 4 bubbles a row on wide screens, 2 on phones (so the labels stay readable).
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const watch = new ResizeObserver(([entry]) => setCols(entry.contentRect.width < 560 ? 2 : 4));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const labelOf = useMemo(() => Object.fromEntries(themes.map((t) => [t.key, t.label])), [themes]);

  const visible = mode === 'before' ? dots.filter((d) => d.source === 'people') : dots;
  const cells = themes.map((t, i) => {
    const mine = visible.filter((d) => d.theme === t.key).sort(order);
    const n = (src) => mine.filter((d) => d.source === src).length;
    return { ...t, ...layout(mine), count: mine.length, people: n('people'), ai: n('ai'), merged: n('merged'), col: i % cols, row: Math.floor(i / cols) };
  });
  const rows = Math.ceil(themes.length / cols);
  // Rows are as tall as the biggest bubble needs, so the labels sit close under the bubbles.
  const maxR = Math.max(R_MIN, ...cells.map((c) => c.R));
  const rowH = maxR * 2 + 74;
  const covered = cells.filter((c) => c.people > 0).length;
  const filled = cells.filter((c) => c.people === 0 && c.count > 0).length;

  function show(d, event) {
    const area = box.current?.getBoundingClientRect();
    if (!area) return;
    const at = event?.clientX != null ? { x: event.clientX, y: event.clientY } : (() => {
      const r = event.currentTarget.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top };
    })();
    setTip({ d, x: at.x - area.left, y: at.y - area.top, flip: at.x - area.left > area.width * 0.6 });
  }

  return (
    <div className={`idea-map ${compact ? 'idea-map-compact' : ''}`}>
      <div className="idea-map-bar">
        <p className="idea-map-sum" aria-live="polite">
          People covered <strong>{covered} of {themes.length}</strong> kinds of idea.
          {mode === 'after' ? (
            <>
              {' '}AI filled <strong>{filled}</strong> {filled === 1 ? 'gap' : 'gaps'}.
            </>
          ) : null}
        </p>
        <div className="seg" role="group" aria-label="Show ideas">
          <button type="button" aria-pressed={mode === 'before'} onClick={() => setMode('before')}>
            Before AI
          </button>
          <button type="button" aria-pressed={mode === 'after'} onClick={() => setMode('after')}>
            After AI
          </button>
        </div>
      </div>
      <MapLegend />
      <div className="idea-map-canvas" ref={box} onPointerLeave={() => setTip(null)}>
        <svg viewBox={`0 0 ${CELL_W * cols} ${rowH * rows}`} role="group" aria-label="Idea map: ideas grouped by kind">
          {cells.map((c) => {
            const cx = c.col * CELL_W + CELL_W / 2;
            const cy = c.row * rowH + maxR + 10;
            const gap = c.people === 0;
            const sub = gap
              ? c.count
                ? `No ideas from people · AI added ${c.count}`
                : 'No ideas from people yet'
              : [c.people && `${c.people} from people`, c.ai && `${c.ai} AI`, c.merged && `${c.merged} merged`].filter(Boolean).join(' · ');
            return (
              <g key={c.key}>
                <circle cx={cx} cy={cy} r={c.R} className={`map-bubble ${gap ? 'map-gap' : ''}`} />
                {gap && !c.count ? (
                  <text x={cx} y={cy + 5} className="map-gap-text">
                    Gap
                  </text>
                ) : null}
                {c.placed.map((d) => (
                  <g
                    key={d.id}
                    className="map-dot-wrap"
                    style={{ transform: `translate(${cx + d.x}px, ${cy + d.y}px)` }}
                    tabIndex={0}
                    role="img"
                    aria-label={describe(d, c.label)}
                    onPointerEnter={(e) => show(d, e)}
                    onPointerMove={(e) => show(d, e)}
                    onFocus={(e) => show(d, e)}
                    onBlur={() => setTip(null)}
                  >
                    <circle r="12" className="map-hit" />
                    {d.top10 && !d.winner ? <circle r={d.r + 3.5} className="map-ring" /> : null}
                    {d.winner ? <path d={star(d.r * 2)} className={`map-star src-${d.source}`} /> : <circle r={d.r} className={`map-dot src-${d.source}`} />}
                  </g>
                ))}
                <text x={cx} y={cy + maxR + 26} className="map-label">
                  {c.label}
                </text>
                <text x={cx} y={cy + maxR + 43} className="map-sub">
                  {sub}
                </text>
              </g>
            );
          })}
        </svg>
        {tip ? (
          <div className={`viz-tip ${tip.flip ? 'viz-tip-left' : ''}`} style={{ left: tip.x, top: tip.y }} role="status">
            <strong>{tip.d.title}</strong>
            <span>
              {tip.d.winner ? 'Winner' : tip.d.top10 ? `Top 10 · rank ${tip.d.rank}` : tip.d.rank ? `Rank ${tip.d.rank}` : 'Not ranked yet'}
              {tip.d.score != null ? ` · score ${tip.d.score}` : ''}
              {tip.d.like_rate != null ? ` · audience liked ${pct(tip.d.like_rate)}` : ''}
            </span>
            <span className="viz-tip-muted">
              {SOURCE_LABEL[tip.d.source]} · {tip.d.by} · {labelOf[tip.d.theme]}
            </span>
          </div>
        ) : null}
      </div>
      {!compact ? (
        <details className="viz-table">
          <summary>Show the ideas as a table</summary>
          <table>
            <thead>
              <tr>
                <th scope="col">Idea</th>
                <th scope="col">Kind</th>
                <th scope="col">From</th>
                <th scope="col">Rank</th>
                <th scope="col">Score</th>
              </tr>
            </thead>
            <tbody>
              {[...visible].sort(order).map((d) => (
                <tr key={d.id}>
                  <td>
                    {d.title}
                    {d.winner ? ' (winner)' : ''}
                  </td>
                  <td>{labelOf[d.theme]}</td>
                  <td>{d.by}</td>
                  <td>{d.rank ?? '–'}</td>
                  <td>{d.score ?? '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      ) : null}
    </div>
  );
}
