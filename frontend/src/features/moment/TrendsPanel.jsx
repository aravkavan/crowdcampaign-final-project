// Trend finder, inside step 2: the top 5 trends, each Join / Flip / Stay away.
// One line each; "More" opens why, how and the source. "Use as moment" fills the moment.
// Trend text can come from the web, so it is only ever shown as text.
import { useState } from 'react';
import { api } from '../../api.js';
import { Alert, Button } from '../../components/ui.jsx';
import { hostOf, safeHref } from '../../lib/format.js';

const LABEL = { join: 'Join', flip: 'Flip', avoid: 'Stay away' };
const FROM = {
  web: 'From a live web search',
  intel: 'From your market intel',
  ai: 'From the AI’s own knowledge (no web search): check before using',
  sample: 'Sample trends (no AI key set)',
};

function Trend({ trend, index, canUse, busy, onUse }) {
  const [open, setOpen] = useState(false);
  const href = trend.source?.url ? safeHref(trend.source.url) : null;
  return (
    <li className="trend">
      <span className={`trend-tag trend-${trend.label}`}>{LABEL[trend.label]}</span>
      <div className="trend-body">
        <p className="trend-title">
          <strong>{trend.title}</strong> <span className="trend-line">{trend.line}</span>
        </p>
        {open ? (
          <div className="trend-more">
            {trend.why ? <p><b>Why:</b> {trend.why}</p> : null}
            {trend.how ? <p><b>{trend.label === 'avoid' ? 'Instead:' : 'How:'}</b> {trend.how}</p> : null}
            {trend.source ? (
              <p className="muted small">
                Source ({trend.source.from}):{' '}
                {href ? (
                  <a href={href} target="_blank" rel="noopener noreferrer">{hostOf(href)}</a>
                ) : (
                  <span>{trend.source.title}</span>
                )}
              </p>
            ) : null}
          </div>
        ) : null}
        <div className="trend-actions">
          <button type="button" className="text-button" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? 'Less' : 'More'}
          </button>
          {canUse && trend.label !== 'avoid' ? (
            <Button variant="ghost" size="small" loading={busy === index} disabled={busy !== null} onClick={() => onUse(index)}>
              Use as moment
            </Button>
          ) : null}
        </div>
      </div>
    </li>
  );
}

export default function TrendsPanel({ campaign, onSaved }) {
  const trends = campaign.trends;
  const [finding, setFinding] = useState(false);
  const [using, setUsing] = useState(null);
  const [error, setError] = useState('');

  async function find() {
    setFinding(true);
    setError('');
    try {
      await api(`/api/campaigns/${campaign.id}/trends`, { method: 'POST', body: {} });
      await onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setFinding(false);
    }
  }

  async function use(index) {
    setUsing(index);
    setError('');
    try {
      await api(`/api/campaigns/${campaign.id}/trends/${index}/use`, { method: 'POST', body: {} });
      await onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setUsing(null);
    }
  }

  return (
    <div className="trends">
      <div className="trends-head">
        <h3 className="trends-heading">Trends right now</h3>
        <Button size="small" variant="secondary" onClick={find} loading={finding}>
          {trends ? 'Find again' : 'Find trends'}
        </Button>
      </div>
      {finding ? <p className="step-wait" role="status">Looking for the top 5 trends. About 10 seconds.</p> : null}
      <Alert tone="error">{error}</Alert>
      {trends?.items?.length ? (
        <>
          <ol className="trend-list">
            {trends.items.map((t, n) => (
              <Trend key={`${t.title}-${n}`} trend={t} index={n} canUse busy={using} onUse={use} />
            ))}
          </ol>
          <p className="muted small">{FROM[trends.grounded] ?? ''}</p>
        </>
      ) : !finding ? (
        <p className="muted small">Join it, flip it, or stay away: the AI tags the top 5.</p>
      ) : null}
    </div>
  );
}
