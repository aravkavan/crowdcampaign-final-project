// The small charts on the Insights tab, built from plain HTML so every number is real text.
// Specs: thin bars (18px) with a 2px gap between parts and a rounded end, values at the tip,
// a legend whenever there are 2+ colours, and a hover/focus tooltip that only adds detail.
import { useRef, useState } from 'react';
import { ORDINAL, SOURCES, SOURCE_LABEL, pct, seqColor } from './viz.js';

// One tooltip per chart. bind(content) goes on any mark; content leads with the value.
export function useTip() {
  const [tip, setTip] = useState(null);
  const ref = useRef(null);
  function place(event, content) {
    const area = ref.current?.getBoundingClientRect();
    if (!area) return;
    const mark = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX ?? mark.left + mark.width / 2) - area.left;
    const y = (event.clientY ?? mark.top) - area.top;
    setTip({ x, y, content, flip: x > area.width * 0.6 });
  }
  const bind = (content) => ({
    tabIndex: 0,
    onPointerEnter: (e) => place(e, content),
    onPointerMove: (e) => place(e, content),
    onPointerLeave: () => setTip(null),
    onFocus: (e) => place(e, content),
    onBlur: () => setTip(null),
  });
  const node = tip ? (
    <div className={`viz-tip ${tip.flip ? 'viz-tip-left' : ''}`} style={{ left: tip.x, top: tip.y }} role="status">
      {tip.content}
    </div>
  ) : null;
  return { ref, bind, node };
}

export function SourceLegend({ keys = ['people', 'ai', 'merged'] }) {
  return (
    <ul className="viz-legend" aria-label="Legend">
      {SOURCES.filter((s) => keys.includes(s.key)).map((s) => (
        <li key={s.key}>
          <span className={`swatch-box src-bg-${s.key}`} aria-hidden="true" />
          {s.label}
        </li>
      ))}
    </ul>
  );
}

export function StatTiles({ items }) {
  return (
    <dl className="stat-tiles">
      {items.map((item) => (
        <div key={item.label} className="stat-tile">
          <dt>{item.label}</dt>
          <dd>{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

// Horizontal bars split by source (people / AI / merged). rows: [{ key, label, values, note }].
export function StackedBars({ rows, keys = ['people', 'ai', 'merged'], unit = 'idea' }) {
  const { ref, bind, node } = useTip();
  const max = Math.max(1, ...rows.map((r) => keys.reduce((sum, k) => sum + (r.values[k] ?? 0), 0)));
  return (
    <div className="viz-box" ref={ref}>
      <div className="bars">
        {rows.map((row) => {
          const total = keys.reduce((sum, k) => sum + (row.values[k] ?? 0), 0);
          const parts = keys.filter((k) => row.values[k] > 0);
          return (
            <div key={row.key} className="bar-row">
              <span className="bar-label">
                {row.label}
                {row.note ? <span className={`bar-note ${row.noteTone ?? ''}`}>{row.note}</span> : null}
              </span>
              <span className="bar-track">
                <span className="bar-fill" style={{ width: `${(total / max) * 100}%` }}>
                  {parts.map((k) => (
                    <span
                      key={k}
                      className={`bar-seg src-bg-${k}`}
                      style={{ flexGrow: row.values[k] }}
                      aria-label={`${row.label}: ${row.values[k]} from ${SOURCE_LABEL[k]}`}
                      {...bind(
                        <>
                          <strong>
                            {row.values[k]} {row.values[k] === 1 ? unit : `${unit}s`}
                          </strong>
                          <span>
                            {SOURCE_LABEL[k]} · {row.label}
                          </span>
                        </>,
                      )}
                    />
                  ))}
                </span>
                <span className="bar-value">{total}</span>
              </span>
            </div>
          );
        })}
      </div>
      {node}
    </div>
  );
}

// Age group x kind of idea: how often the AI audience liked it (shared or clicked).
export function Heatmap({ rows, cols, cell }) {
  const { ref, bind, node } = useTip();
  return (
    <div className="viz-box heat-wrap" ref={ref}>
      <table className="heat">
        <thead>
          <tr>
            <th scope="col">
              <span className="visually-hidden">Age group</span>
            </th>
            {cols.map((c) => (
              <th key={c.key} scope="col" title={c.label}>
                {c.short ?? c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key}>
              <th scope="row">{r.label}</th>
              {cols.map((c) => {
                const v = cell(r.key, c.key);
                if (!v) {
                  return (
                    <td key={c.key} className="heat-empty">
                      <span aria-label="no reactions">–</span>
                    </td>
                  );
                }
                const color = seqColor(v.like_rate);
                return (
                  <td
                    key={c.key}
                    style={{ background: color.bg, color: color.fg }}
                    {...bind(
                      <>
                        <strong>{pct(v.like_rate)} liked</strong>
                        <span>
                          {r.label} · {c.label} · {v.n} {v.n === 1 ? 'reaction' : 'reactions'}
                        </span>
                      </>,
                    )}
                  >
                    {pct(v.like_rate)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="heat-scale" aria-hidden="true">
        <span>0%</span>
        <span className="heat-ramp" />
        <span>100% liked</span>
      </div>
      {node}
    </div>
  );
}

// Ordered stages (ideas, passed safety, Top 10, winner): one blue, darker as it narrows.
export function Funnel({ steps }) {
  const max = Math.max(1, ...steps.map((s) => s.value));
  return (
    <div className="bars funnel">
      {steps.map((s, i) => (
        <div key={s.label} className="bar-row">
          <span className="bar-label">{s.label}</span>
          <span className="bar-track">
            <span className="bar-fill" style={{ width: `${(s.value / max) * 100}%` }}>
              <span className="bar-seg" style={{ flexGrow: 1, background: ORDINAL[Math.min(i, ORDINAL.length - 1)] }} />
            </span>
            <span className="bar-value">{s.value}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

// The AI audience's reactions as one whole: shared, clicked, skipped.
export function ReactionBar({ audience }) {
  const { ref, bind, node } = useTip();
  const parts = [
    { key: 'share', label: 'Shared', value: audience.share, color: ORDINAL[3], fg: '#ffffff' },
    { key: 'click', label: 'Clicked', value: audience.click, color: ORDINAL[1], fg: '#0b0b0b' },
    { key: 'skip', label: 'Skipped', value: audience.skip, color: ORDINAL[0], fg: '#0b0b0b' },
  ];
  const total = Math.max(1, audience.size);
  return (
    <div className="viz-box" ref={ref}>
      <div className="seg-bar" role="img" aria-label={parts.map((p) => `${p.label} ${p.value} (${pct(p.value / total)})`).join(', ')}>
        {parts
          .filter((p) => p.value > 0)
          .map((p) => (
            <span
              key={p.key}
              className="seg-part"
              style={{ flexGrow: p.value, background: p.color, color: p.fg }}
              {...bind(
                <>
                  <strong>
                    {p.value} ({pct(p.value / total)})
                  </strong>
                  <span>{p.label}</span>
                </>,
              )}
            >
              {p.value / total >= 0.12 ? pct(p.value / total) : ''}
            </span>
          ))}
      </div>
      <ul className="viz-legend" aria-hidden="true">
        {parts.map((p) => (
          <li key={p.key}>
            <span className="swatch-box" style={{ background: p.color }} />
            {p.label}
          </li>
        ))}
      </ul>
      {node}
    </div>
  );
}

// Ideas in the order they arrived, one square each.
export function ArrivalStrip({ arrival }) {
  const { ref, bind, node } = useTip();
  return (
    <div className="viz-box" ref={ref}>
      <div className="arrival" aria-label={`${arrival.length} ideas in the order they arrived`}>
        {arrival.map((src, i) => (
          <span key={i} className={`arrival-cell src-bg-${src}`} {...bind(<><strong>Idea {i + 1}</strong><span>{SOURCE_LABEL[src]}</span></>)} />
        ))}
      </div>
      <p className="viz-caption">First idea on the left.</p>
      {node}
    </div>
  );
}

// The Top 3 side by side: the judge's scores out of 10 (small multiples, one card each).
export function ScoreCards({ top3 }) {
  return (
    <div className="score-cards">
      {top3.map((idea, i) => (
        <article key={idea.id} className="score-card">
          <p className="score-card-rank">#{i + 1}</p>
          <h4 className="score-card-title">{idea.title}</h4>
          <p className="score-card-src">
            <span className={`swatch-dot src-bg-${idea.source}`} aria-hidden="true" />
            {SOURCE_LABEL[idea.source]}
          </p>
          <div className="bars bars-tight">
            {idea.scores.map((s) => (
              <div key={s.label} className="bar-row">
                <span className="bar-label">{s.label}</span>
                <span className="bar-track">
                  <span className="bar-fill" style={{ width: `${(Number(s.value) / 10) * 100}%` }}>
                    <span className={`bar-seg src-bg-${idea.source}`} style={{ flexGrow: 1 }} />
                  </span>
                  <span className="bar-value">{s.value}</span>
                </span>
              </div>
            ))}
          </div>
        </article>
      ))}
    </div>
  );
}
