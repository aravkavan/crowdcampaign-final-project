// Step 1: the brand card. The organizer types it, or presses Shuffle for random, safe picks to
// start from (no AI, so nothing about the brand is made up), then edits and saves it.
import { useState } from 'react';
import { api } from '../../api.js';
import { Alert, Button, Field } from '../../components/ui.jsx';
import Step from '../flow/Step.jsx';
import BrandCardView, { hasBrandCard } from './BrandCardView.jsx';
import { shuffleCard } from './shuffle.js';

const lines = (list) => (list ?? []).join('\n');
const toList = (text) => text.split('\n').map((s) => s.trim()).filter(Boolean);

function formFrom(card) {
  return {
    stands_for: card.stands_for ?? '',
    values: lines(card.values),
    personality: card.personality ?? '',
    history: card.history ?? '',
    never: lines(card.never),
  };
}

export default function BrandStep({ campaign, onSaved }) {
  const card = campaign.brand_card ?? {};
  const done = hasBrandCard(card);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');

  function startEdit() {
    setForm(formFrom(card));
    setEditing(true);
    setNote('');
  }

  // Random, safe picks for everything except the history, which stays as typed.
  function shuffle() {
    const picked = shuffleCard();
    setForm((f) => ({ ...formFrom(picked), history: f?.history ?? card.history ?? '' }));
    setEditing(true);
    setNote('Shuffled. Change anything you like, then save.');
  }

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api(`/api/campaigns/${campaign.id}/brand-card`, {
        method: 'PUT',
        body: { ...form, values: toList(form.values), never: toList(form.never), about: card.about ?? '' },
      });
      setEditing(false);
      setNote('');
      await onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  return (
    <Step
      id="step-brand"
      number={1}
      title="Brand card"
      hint="Who the brand is. You write it; Shuffle gives you a safe start."
      done={done}
      action={
        done && !editing ? (
          <Button variant="ghost" size="small" onClick={startEdit}>
            Edit
          </Button>
        ) : null
      }
    >
      <Alert tone="error">{error}</Alert>
      <Alert tone="success">{note}</Alert>

      {editing && form ? (
        <form className="stack" onSubmit={save}>
          <p className="muted">Brand: <strong>{campaign.brand}</strong></p>
          <Field label="Stands for" value={form.stands_for} onChange={set('stands_for')} maxLength={300} />
          <div className="field-pair">
            <Field as="textarea" rows={4} label="Values (one per line)" value={form.values} onChange={set('values')} />
            <Field as="textarea" rows={4} label="Never (one per line)" value={form.never} onChange={set('never')} hint="The safety check warns about these." />
          </div>
          <Field label="Personality" value={form.personality} onChange={set('personality')} maxLength={200} />
          <Field
            as="textarea"
            rows={2}
            label="History (optional)"
            hint="Only what you know is true. Leave it empty if you are not sure."
            value={form.history}
            onChange={set('history')}
            maxLength={400}
          />
          <div className="form-actions">
            <Button type="submit" loading={busy}>Save</Button>
            <Button variant="ghost" onClick={shuffle} disabled={busy}>Shuffle</Button>
            <Button variant="ghost" onClick={() => setEditing(false)} disabled={busy}>Cancel</Button>
          </div>
        </form>
      ) : done ? (
        <BrandCardView card={card} />
      ) : (
        <div className="form-actions">
          <Button onClick={startEdit}>Write it</Button>
          <Button variant="ghost" onClick={shuffle}>Shuffle</Button>
        </div>
      )}
    </Step>
  );
}
