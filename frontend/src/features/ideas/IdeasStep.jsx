// Step 3: ideas from people and from AI agents. "Fill the gaps" asks AI people only for the
// kinds of idea people haven't tried; the live idea map shows the gaps closing.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api.js';
import { Alert, Button } from '../../components/ui.jsx';
import { plural } from '../../lib/format.js';
import Step from '../flow/Step.jsx';
import LiveIdeaMap from '../insights/LiveIdeaMap.jsx';
import SourceTag from './SourceTag.jsx';

export default function IdeasStep({ campaign, ideas, decided, onIdeas }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [left, setLeft] = useState(null);
  const [mapOpen, setMapOpen] = useState(true);

  const fromAgents = ideas.filter((i) => i.author.agent).length;
  const merged = ideas.filter((i) => i.author.merge).length;
  const fromPeople = ideas.length - fromAgents - merged;

  async function run(key, request) {
    setBusy(key);
    setError('');
    setNote('');
    try {
      const result = await request();
      onIdeas(result.submissions);
      return result;
    } catch (err) {
      setError(err.message);
      return null;
    } finally {
      setBusy('');
    }
  }

  async function removeAgents() {
    const result = await run('remove', () => api(`/api/campaigns/${campaign.id}/agents`, { method: 'DELETE' }));
    if (result) {
      setNote(`Removed ${plural(result.removed, 'AI idea')}.`);
      setLeft(null);
    }
  }

  async function addAgents() {
    const result = await run('add', () => api(`/api/campaigns/${campaign.id}/agents`, { method: 'POST', body: { count: 10 } }));
    if (result) {
      setNote(result.message);
      setLeft(result.left);
    }
  }

  async function fillGaps() {
    const result = await run('gaps', () => api(`/api/campaigns/${campaign.id}/agents/fill-gaps`, { method: 'POST', body: { count: 4 } }));
    if (result) {
      setNote(result.message);
      setLeft(result.left);
    }
  }

  const noneLeft = left === 0; // the per-campaign limit (60); new AI people are made before that
  return (
    <Step
      id="step-ideas"
      number={3}
      title="Ideas"
      hint="People pitch here. AI agents add more."
      done={ideas.length > 0}
      action={
        !decided ? (
          <span className="step-buttons">
            <Button variant="secondary" onClick={fillGaps} loading={busy === 'gaps'} disabled={noneLeft || (Boolean(busy) && busy !== 'gaps')}>
              Fill the gaps
            </Button>
            <Button onClick={addAgents} loading={busy === 'add'} disabled={noneLeft || (Boolean(busy) && busy !== 'add')}>
              {noneLeft ? 'AI idea limit reached' : 'Add AI ideas'}
            </Button>
          </span>
        ) : null
      }
    >
      {busy === 'add' ? <p className="step-wait" role="status">10 AI agents are writing ideas (new ones are made if needed). About 20 to 40 seconds.</p> : null}
      {busy === 'gaps' ? <p className="step-wait" role="status">Finding the kinds of idea people missed, then AI people write those. About 20 seconds.</p> : null}
      <Alert tone="error">{error}</Alert>
      <Alert tone="success">{note}</Alert>

      <div className="counts">
        <span className="count count-person">{plural(fromPeople, 'idea')} from people</span>
        <span className="count count-agent">{plural(fromAgents, 'idea')} from AI agents</span>
        {merged ? <span className="count count-merge">{plural(merged, 'merged idea')}</span> : null}
        {fromAgents && !decided ? (
          <button type="button" className="text-button" onClick={removeAgents} disabled={Boolean(busy)}>
            Remove AI ideas
          </button>
        ) : null}
        <Link to="/ai-people" className="text-link-small">Manage AI people</Link>
      </div>

      {ideas.length ? (
        <details className="map-details" open={mapOpen} onToggle={(e) => setMapOpen(e.currentTarget.open)}>
          <summary>Idea map (live)</summary>
          {mapOpen ? <LiveIdeaMap campaignId={campaign.id} refreshKey={ideas.map((i) => i.id).join()} /> : null}
        </details>
      ) : null}

      {ideas.length ? (
        <details className="more-ideas">
          <summary>See all {plural(ideas.length, 'idea')}</summary>
          <ul className="idea-mini-list">
            {ideas.map((idea) => (
              <li key={idea.id} className="idea-mini">
                <p className="idea-mini-title">{idea.title}</p>
                <SourceTag author={idea.author} origin={idea.origin} />
                <p className="idea-mini-text">{idea.content}</p>
              </li>
            ))}
          </ul>
        </details>
      ) : (
        <p className="muted">No ideas yet. Share the campaign, or press “Add AI ideas”.</p>
      )}
    </Step>
  );
}
