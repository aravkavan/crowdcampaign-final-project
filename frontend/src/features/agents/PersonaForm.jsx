// The form for adding or editing one AI person, inside a dialog.
import { useEffect, useState } from 'react';
import { Alert, ConfirmDialog, Field } from '../../components/ui.jsx';

const EMPTY = { name: '', age: '', city: '', country: '', job: '', voice: '', languages: '', tags: '' };

function fromPersona(p) {
  if (!p) return EMPTY;
  return {
    name: p.name ?? '',
    age: String(p.age ?? ''),
    city: p.city ?? '',
    country: p.country ?? '',
    job: p.job ?? '',
    voice: p.voice ?? '',
    languages: p.languages ?? '',
    tags: (p.interests ?? []).join(', '),
  };
}

// persona: the one being edited, or null for a new one. onSave(values) returns a promise.
export default function PersonaForm({ open, persona, onSave, onCancel }) {
  const [values, setValues] = useState(EMPTY);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setValues(fromPersona(persona));
      setError('');
    }
  }, [open, persona]);

  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));

  async function save() {
    setBusy(true);
    setError('');
    try {
      await onSave({
        ...values,
        age: Number.parseInt(values.age, 10),
        tags: values.tags.split(',').map((t) => t.trim()).filter(Boolean),
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <ConfirmDialog
      open={open}
      title={persona ? `Edit ${persona.name}` : 'New AI person'}
      confirmLabel={persona ? 'Save changes' : 'Add AI person'}
      busy={busy}
      onConfirm={save}
      onCancel={onCancel}
    >
      <form
        className="persona-form"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        noValidate
      >
        <Alert tone="error">{error}</Alert>
        <p className="muted small">A made-up adult, never a real or famous person. They write ideas in their own voice and react as the virtual audience.</p>
        <div className="persona-grid">
          <Field label="First name" value={values.name} maxLength={30} onChange={set('name')} autoComplete="off" />
          <Field label="Age" type="number" min={18} max={85} value={values.age} onChange={set('age')} hint="18 to 85" />
          <Field label="City" value={values.city} maxLength={60} onChange={set('city')} />
          <Field label="Country" value={values.country} maxLength={60} onChange={set('country')} />
        </div>
        <Field label="Job" value={values.job} maxLength={80} onChange={set('job')} hint="For example: night-shift nurse, gamer and IT student" />
        <Field as="textarea" rows={2} label="How they think and talk" value={values.voice} maxLength={160} onChange={set('voice')} hint="One line, for example: practical, budget-minded, loves a good deal" />
        <div className="persona-grid">
          <Field label="Languages" value={values.languages} maxLength={80} onChange={set('languages')} />
          <Field label="Interests" value={values.tags} maxLength={140} onChange={set('tags')} hint="Up to 5, separated by commas" />
        </div>
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
    </ConfirmDialog>
  );
}
