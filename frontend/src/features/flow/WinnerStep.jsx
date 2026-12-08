// Step 5: the winner. Only a person can pick it (from the Top 10 above), and undo it.
// Then two optional helpers: "Improve with AI" (a person keeps the new version or not)
// and "Final check" (rules + AI brand-safety review). Poster artwork runs the final check anyway.
import { useState } from 'react';
import { api } from '../../api.js';
import { Alert, Button } from '../../components/ui.jsx';
import Step from './Step.jsx';
import SourceTag from '../ideas/SourceTag.jsx';

const CHECK = { pass: 'Passed', warn: 'Passed, with things to look at', block: 'Blocked' };

function FinalCheck({ check }) {
  if (!check) return <p className="muted small">Final check: not run yet. It runs by itself before any artwork is made.</p>;
  return (
    <div className={`final-check final-${check.status}`}>
      <p>
        <strong>Final check: {CHECK[check.status]}</strong>{' '}
        <span className="muted small">
          ({check.version === 'improved' ? 'improved version' : 'original'}; rules{check.ai.startsWith('not run') ? `, AI ${check.ai}` : ' + AI'})
        </span>
      </p>
      {check.reasons.length ? (
        <ul className="trust-reasons">
          {check.reasons.map((r, n) => (
            <li key={n}>
              {r.level === 'block' ? 'Blocked: ' : 'Look at: '}
              {r.why}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export default function WinnerStep({ campaign, onUndo, onChanged }) {
  const winner = campaign.winner;
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  async function act(key, path, body = {}) {
    setBusy(key);
    setError('');
    try {
      await api(`/api/campaigns/${campaign.id}/${path}`, { method: 'POST', body });
      await onChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  }

  const improved = winner?.improved;
  const kept = improved?.accepted;
  const shown = kept ? improved : winner;

  return (
    <Step
      id="step-winner"
      number={5}
      title="Winner"
      hint="You pick. The AI never does."
      done={Boolean(winner)}
      locked={!winner}
      action={winner ? <Button variant="secondary" onClick={onUndo}>Undo winner</Button> : null}
    >
      {winner ? (
        <>
          <div className="winner-mini">
            <p className="winner-mini-title">
              <span className="marker">{shown.title}</span>
              {kept ? <span className="improved-tag">Improved with AI</span> : null}
            </p>
            <SourceTag author={winner.author} origin={winner.origin} />
            <p className="idea-text">{shown.content}</p>
            {kept ? (
              <details className="more-ideas">
                <summary>See the original</summary>
                <p className="idea-text"><strong>{winner.title}</strong></p>
                <p className="idea-text">{winner.content}</p>
              </details>
            ) : null}
          </div>

          {improved && !kept ? (
            <div className="suggestion">
              <p className="suggestion-head">AI suggestion{improved.method === 'offline' ? ' (offline sample)' : ''}</p>
              <p><strong>{improved.title}</strong></p>
              <p className="idea-text">{improved.content}</p>
              {improved.changes?.length ? (
                <ul className="trust-reasons">
                  {improved.changes.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              ) : null}
              <div className="form-actions">
                <Button size="small" onClick={() => act('keep', 'improve/decide', { keep: true })} loading={busy === 'keep'} disabled={Boolean(busy)}>
                  Use this version
                </Button>
                <Button size="small" variant="ghost" onClick={() => act('drop', 'improve/decide', { keep: false })} loading={busy === 'drop'} disabled={Boolean(busy)}>
                  No thanks
                </Button>
              </div>
            </div>
          ) : null}

          <Alert tone="error">{error}</Alert>
          {busy === 'improve' ? <p className="step-wait" role="status">The AI is improving the idea. About 10 seconds.</p> : null}
          <FinalCheck check={winner.final_check} />
          <div className="form-actions">
            <Button size="small" variant="secondary" onClick={() => act('improve', 'improve')} loading={busy === 'improve'} disabled={Boolean(busy)}>
              {improved ? 'Improve again' : 'Improve with AI'}
            </Button>
            <Button size="small" variant="ghost" onClick={() => act('check', 'final-check')} loading={busy === 'check'} disabled={Boolean(busy)}>
              Final check
            </Button>
          </div>
        </>
      ) : (
        <p className="muted">Press “Pick as winner” on an idea in the Top 10.</p>
      )}
    </Step>
  );
}
