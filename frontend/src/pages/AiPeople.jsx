// AI people: the made-up people who pitch ideas next to real ones and react as the virtual
// audience. Add your own, edit them, retire or bring them back, or let the AI make more.
import { useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';
import { Alert, Button, ConfirmDialog, EmptyState, PageLoader } from '../components/ui.jsx';
import PersonaForm from '../features/agents/PersonaForm.jsx';
import { initials, plural } from '../lib/format.js';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'builtin', label: 'Built in' },
  { key: 'ai', label: 'Made by AI' },
  { key: 'person', label: 'Added by people' },
  { key: 'retired', label: 'Retired' },
];
const ORIGIN = { builtin: 'Built in', ai: 'Made by AI', person: 'Added by a person' };

function PersonaCard({ p, busy, onEdit, onRetire, onDelete }) {
  return (
    <article className={`persona ${p.retired ? 'persona-retired' : ''}`}>
      <header className="persona-head">
        <span className={`persona-avatar persona-${p.made}`} aria-hidden="true">
          {initials(p.name)}
        </span>
        <div>
          <h2 className="persona-name">
            {p.name}, {p.age}
          </h2>
          <p className="persona-place">{[p.city, p.country].filter(Boolean).join(', ')}</p>
        </div>
      </header>
      <p className="persona-job">{p.job}</p>
      {p.voice ? <p className="persona-voice">“{p.voice}”</p> : null}
      {p.interests?.length ? (
        <ul className="persona-tags" aria-label="Interests">
          {p.interests.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      ) : null}
      {p.languages ? <p className="persona-langs">Speaks {p.languages}</p> : null}
      <footer className="persona-foot">
        <span className="persona-meta">
          {p.yours ? 'Added by you' : ORIGIN[p.made]} · {plural(p.ideas, 'idea')}
          {p.edited ? ' · edited' : ''}
          {p.retired ? ' · retired' : ''}
        </span>
        {p.can_edit ? (
          <span className="persona-actions">
            <Button size="small" variant="secondary" onClick={onEdit} disabled={busy}>
              Edit
            </Button>
            <Button size="small" variant="ghost" onClick={onRetire} disabled={busy}>
              {p.retired ? 'Bring back' : 'Retire'}
            </Button>
            {p.made !== 'builtin' && !p.ideas ? (
              <Button size="small" variant="danger-ghost" onClick={onDelete} disabled={busy}>
                Delete
              </Button>
            ) : null}
          </span>
        ) : null}
      </footer>
    </article>
  );
}

export default function AiPeople() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(undefined); // undefined = closed, null = new, object = edit
  const [removing, setRemoving] = useState(null);
  const [count, setCount] = useState(4);
  const [about, setAbout] = useState('');

  useEffect(() => {
    let live = true;
    api('/api/agents')
      .then((d) => live && setData(d))
      .catch((err) => live && setError(err.message));
    return () => {
      live = false;
    };
  }, []);

  const agents = data?.agents ?? [];
  const shown = useMemo(() => {
    const words = search.trim().toLowerCase();
    return agents.filter((p) => {
      if (filter === 'retired' ? !p.retired : filter !== 'all' && p.made !== filter) return false;
      if (!words) return true;
      return [p.name, p.city, p.country, p.job, p.voice, ...(p.interests ?? [])].join(' ').toLowerCase().includes(words);
    });
  }, [agents, filter, search]);

  async function run(key, request) {
    setBusy(key);
    setError('');
    setNote('');
    try {
      const result = await request();
      setData((d) => ({ ...d, agents: result.agents }));
      setNote(result.message);
      return result;
    } catch (err) {
      setError(err.message);
      return null;
    } finally {
      setBusy('');
    }
  }

  // The form shows its own error and stays open when saving fails.
  async function save(values) {
    const path = editing ? `/api/agents/${editing.key}` : '/api/agents';
    const result = await api(path, { method: editing ? 'PUT' : 'POST', body: values });
    setData((d) => ({ ...d, agents: result.agents, left: editing ? d.left : Math.max(0, (d.left ?? 1) - 1) }));
    setNote(result.message);
    setError('');
    setEditing(undefined);
  }

  const invent = () =>
    run('invent', async () => {
      const result = await api('/api/agents/invent', { method: 'POST', body: { count, about: about.trim() } });
      setData((d) => ({ ...d, left: Math.max(0, (d.left ?? 0) - result.added.length) }));
      return result;
    });

  const counts = {
    all: agents.length,
    builtin: agents.filter((p) => p.made === 'builtin').length,
    ai: agents.filter((p) => p.made === 'ai').length,
    person: agents.filter((p) => p.made === 'person').length,
    retired: agents.filter((p) => p.retired).length,
  };

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1 className="display">AI people</h1>
          <p className="lede">
            The made-up people who pitch ideas next to real ones and react as the virtual audience. Add your own, edit them, or let the AI make more.
          </p>
        </div>
      </header>

      <Alert tone="error">{error}</Alert>
      <Alert tone="success">{note}</Alert>
      {!data && !error ? <PageLoader label="Loading the AI people" /> : null}

      {data ? (
        <>
          <section className="panel persona-tools" aria-label="Add AI people">
            <div className="persona-tool">
              <h2 className="persona-tool-title">Add one yourself</h2>
              <p className="muted small">Name, age, city, job and how they think.</p>
              <Button onClick={() => setEditing(null)} disabled={Boolean(busy) || data.left === 0}>
                New AI person
              </Button>
            </div>
            <div className="persona-tool">
              <h2 className="persona-tool-title">Let the AI make more</h2>
              <div className="persona-invent">
                <label className="persona-inline">
                  <span>How many</span>
                  <select value={count} onChange={(e) => setCount(Number(e.target.value))} disabled={Boolean(busy)}>
                    {[1, 2, 4, 6, 8].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="persona-inline persona-about">
                  <span>For whom (optional)</span>
                  <input value={about} maxLength={200} placeholder="for example: students in New York" onChange={(e) => setAbout(e.target.value)} disabled={Boolean(busy)} />
                </label>
                <Button variant="secondary" onClick={invent} loading={busy === 'invent'} disabled={(Boolean(busy) && busy !== 'invent') || data.left === 0}>
                  Make {count} with AI
                </Button>
              </div>
              <p className="muted small">
                Each one is checked: adults only, made-up names, no famous people. You can add {data.left} more.
              </p>
            </div>
          </section>

          <div className="persona-bar">
            <div className="seg" role="group" aria-label="Show">
              {FILTERS.map((f) => (
                <button key={f.key} type="button" aria-pressed={filter === f.key} onClick={() => setFilter(f.key)}>
                  {f.label} {counts[f.key]}
                </button>
              ))}
            </div>
            <input className="persona-search" type="search" value={search} placeholder="Search name, city, job, interest" aria-label="Search AI people" onChange={(e) => setSearch(e.target.value)} />
          </div>

          {shown.length ? (
            <div className="persona-list">
              {shown.map((p) => (
                <PersonaCard
                  key={p.key}
                  p={p}
                  busy={Boolean(busy)}
                  onEdit={() => setEditing(p)}
                  onRetire={() => run(p.key, () => api(`/api/agents/${p.key}/retire`, { method: 'POST', body: { retired: !p.retired } }))}
                  onDelete={() => setRemoving(p)}
                />
              ))}
            </div>
          ) : (
            <EmptyState title="No AI people match">Try another filter or search.</EmptyState>
          )}
        </>
      ) : null}

      <PersonaForm open={editing !== undefined} persona={editing ?? null} onSave={save} onCancel={() => setEditing(undefined)} />

      <ConfirmDialog
        open={Boolean(removing)}
        title={`Delete ${removing?.name ?? ''}?`}
        confirmLabel="Delete"
        tone="danger"
        busy={busy === 'delete'}
        onConfirm={async () => {
          const p = removing;
          await run('delete', () => api(`/api/agents/${p.key}`, { method: 'DELETE' }));
          setRemoving(null);
        }}
        onCancel={() => setRemoving(null)}
      >
        <p>They never gave an idea, so nothing else changes.</p>
      </ConfirmDialog>
    </div>
  );
}
