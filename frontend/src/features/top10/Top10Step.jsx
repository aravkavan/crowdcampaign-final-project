// Step 4: safety check, then the AI ranks the best 10 (scored twice, in shuffled order).
// Then: test the Top 10 on a virtual audience (trust score), or merge 2-3 ideas into one.
// A person picks the winner from here.
import { useState } from 'react';
import { api } from '../../api.js';
import { Alert, Button } from '../../components/ui.jsx';
import { plural } from '../../lib/format.js';
import Step from '../flow/Step.jsx';
import SourceTag from '../ideas/SourceTag.jsx';
import FactorsBar from './FactorsBar.jsx';
import RankedIdea from './RankedIdea.jsx';
import SafetyTag from './SafetyTag.jsx';

export default function Top10Step({ campaign, ideas, judge, decided, onIdeas, onPick, onChanged }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [testing, setTesting] = useState(false);
  const [merging, setMerging] = useState(false);
  const [picked, setPicked] = useState([]);
  const [mergeBusy, setMergeBusy] = useState(false);

  const top = ideas.filter((i) => i.shortlisted);
  const blocked = ideas.filter((i) => i.safety?.status === 'block');
  const warned = ideas.filter((i) => i.safety?.status === 'warn');
  const checked = ideas.some((i) => i.safety);

  // mode: 'ai' (the AI judge) or 'offline' (the keyword estimate, no AI calls).
  // force: re-score every idea (after new brand factors, or for a second opinion).
  async function makeTop10(mode, force = false) {
    setBusy(mode);
    setError('');
    setNote('');
    try {
      const result = await api(`/api/campaigns/${campaign.id}/evaluate`, { method: 'POST', body: { mode, ...(force ? { force: true } : {}) } });
      onIdeas(result.submissions);
      setNote(result.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function testAudience() {
    setTesting(true);
    setError('');
    setNote('');
    try {
      const result = await api(`/api/campaigns/${campaign.id}/audience`, { method: 'POST', body: {} });
      onIdeas(result.submissions);
      setNote(result.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setTesting(false);
    }
  }

  function toggle(id) {
    setPicked((list) => (list.includes(id) ? list.filter((x) => x !== id) : list.length < 3 ? [...list, id] : list));
  }

  async function merge() {
    setMergeBusy(true);
    setError('');
    setNote('');
    try {
      const result = await api(`/api/campaigns/${campaign.id}/merge`, { method: 'POST', body: { submission_ids: picked } });
      onIdeas(result.submissions);
      setNote(result.message);
      setMerging(false);
      setPicked([]);
    } catch (err) {
      setError(err.message);
    } finally {
      setMergeBusy(false);
    }
  }

  const ranked = top.length > 0;
  const twice = top.some((i) => i.evaluation?.runs > 1);
  const scoredOffline = ranked && top.every((i) => i.evaluation?.method === 'offline');
  const tested = top.some((i) => i.audience);
  // Ideas are scored only on the brand factors, so ranking waits until there is at least one.
  const hasFactors = (campaign.score_factors ?? []).length > 0;

  return (
    <Step
      id="step-top10"
      number={4}
      title="Top 10"
      hint="Safety check first, then the AI ranks the best 10."
      done={top.length > 0}
      locked={!ideas.length}
      action={
        !decided && ideas.length ? (
          <span className="form-actions">
            <Button onClick={() => makeTop10('ai', ranked)} loading={busy === 'ai'} disabled={Boolean(busy) || !hasFactors}>
              {ranked ? 'Re-rank with AI' : 'Top 10 with AI'}
            </Button>
            <Button variant="ghost" onClick={() => makeTop10('offline', ranked)} loading={busy === 'offline'} disabled={Boolean(busy) || !hasFactors}>
              {ranked ? 'Re-rank offline' : 'Offline (no AI)'}
            </Button>
          </span>
        ) : null
      }
    >
      {busy ? <p className="step-wait" role="status">{busy === 'ai' ? 'Checking safety and scoring ideas with the AI judge. This takes up to a minute.' : 'Checking safety and scoring ideas offline. A few seconds.'}</p> : null}
      {testing ? <p className="step-wait" role="status">12 AI people are reacting to the Top 10. About 20 seconds.</p> : null}
      {mergeBusy ? <p className="step-wait" role="status">Merging the ideas. About 10 seconds.</p> : null}
      <Alert tone="error">{error}</Alert>
      <Alert tone="success">{note}</Alert>
      {ranked ? (
        <p className={`judge-note ${scoredOffline ? 'judge-note-offline' : ''}`}>
          Judge: <strong>{scoredOffline ? 'Offline estimate, not AI' : judge?.label ?? 'AI judge'}</strong>
          {twice ? ' · scored twice, in shuffled order' : ''}
        </p>
      ) : judge && !judge.is_ai ? (
        <p className="judge-note judge-note-offline">No AI key is set, so both buttons use the offline estimate.</p>
      ) : null}

      {ranked && !decided ? (
        <div className="top10-tools">
          {merging ? (
            <>
              <span className="muted small">Tick 2 or 3 ideas to combine.</span>
              <Button size="small" onClick={merge} loading={mergeBusy} disabled={picked.length < 2}>
                Merge ({picked.length})
              </Button>
              <Button size="small" variant="ghost" onClick={() => { setMerging(false); setPicked([]); }} disabled={mergeBusy}>
                Cancel
              </Button>
            </>
          ) : (
            <>
              <Button size="small" variant="secondary" onClick={testAudience} loading={testing} disabled={busy}>
                {tested ? 'Test again' : 'Test with audience'}
              </Button>
              <Button size="small" variant="ghost" onClick={() => setMerging(true)} disabled={busy || testing}>
                Merge ideas
              </Button>
            </>
          )}
        </div>
      ) : null}

      {ideas.length ? <FactorsBar campaign={campaign} onChanged={onChanged} disabled={decided} /> : null}

      {checked ? (
        <div className="counts">
          <span className="count count-ok">{ideas.length - blocked.length - warned.length} safe</span>
          {warned.length ? <span className="count count-warn">{warned.length} to check</span> : null}
          {blocked.length ? <span className="count count-block">{blocked.length} blocked</span> : null}
        </div>
      ) : null}

      {top.length ? (
        <ol className="leaderboard">
          {top.map((idea) => (
            <RankedIdea
              key={idea.id}
              idea={idea}
              canPick={!decided}
              onPick={() => onPick(idea)}
              merging={merging}
              selected={picked.includes(idea.id)}
              onToggle={() => toggle(idea.id)}
            />
          ))}
        </ol>
      ) : ideas.length && !hasFactors ? (
        <p className="muted">Ideas are scored only on the brand factors. Add 1 to 3 below (type them, or let the AI suggest), then press “Top 10 with AI”.</p>
      ) : ideas.length ? (
        <p className="muted">Press “Top 10 with AI”, or “Offline (no AI)” if the AI is out of requests.</p>
      ) : (
        <p className="muted">Waiting for ideas.</p>
      )}

      {blocked.length ? (
        <details className="more-ideas">
          <summary>Blocked by the safety check ({blocked.length})</summary>
          <ul className="idea-mini-list">
            {blocked.map((idea) => (
              <li key={idea.id} className="idea-mini">
                <p className="idea-mini-title">{idea.title}</p>
                <div className="entry-tags">
                  <SourceTag author={idea.author} origin={idea.origin} />
                  <SafetyTag safety={idea.safety} />
                </div>
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      {top.length && ideas.length > top.length + blocked.length ? (
        <p className="step-foot muted">{plural(ideas.length - top.length - blocked.length, 'other idea')} scored below the Top 10.</p>
      ) : null}
    </Step>
  );
}
