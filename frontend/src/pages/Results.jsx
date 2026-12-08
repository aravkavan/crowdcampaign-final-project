// Results: every number in one place. Top: the experiments on real Upworthy data (run them all
// with one button, or from the terminal). Below: live numbers from the app itself.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { Alert, Button, PageLoader } from '../components/ui.jsx';
import { formatDate } from '../lib/format.js';
import { SHOW_EXPERIMENTS } from '../lib/flags.js';
import { GainHow } from '../features/insights/InsightsTab.jsx';

function Experiment({ e }) {
  return (
    <li className={`result-row ${e.done ? '' : 'result-todo'}`}>
      <span className="result-iter">#{e.iteration}</span>
      <div>
        <p className="result-question">{e.question}</p>
        <p className="result-headline">{e.headline}</p>
        <p className="muted small">
          {e.done ? e.detail : <>Run: <code>{e.command}</code></>}
          {e.run_at ? ` Run ${formatDate(e.run_at)}.` : ''}
        </p>
      </div>
    </li>
  );
}

// "Run all experiments" (grader account): starts iterations 5 to 10 on this computer and
// shows the progress every 3 seconds. The results fill in below when it finishes.
function RunAll({ onDone }) {
  const [run, setRun] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const logBox = useRef(null);

  const check = useCallback(async () => {
    try {
      setRun(await api('/api/experiments/run'));
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    check();
  }, [check]);

  // Keep the newest log lines in view.
  useEffect(() => {
    if (logBox.current) logBox.current.scrollTop = logBox.current.scrollHeight;
  }, [run?.log?.length, run?.log?.[run.log.length - 1]]);

  const running = Boolean(run?.running);
  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(async () => {
      const next = await api('/api/experiments/run').catch(() => null);
      if (!next) return;
      setRun(next);
      if (!next.running) onDone();
    }, 3000);
    return () => clearInterval(timer);
  }, [running, onDone]);

  async function start() {
    setBusy(true);
    setError('');
    try {
      setRun(await api('/api/experiments/run', { method: 'POST', body: {} }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (!run) return null;
  if (!run.can_run) return <p className="muted small">The grader account can run all the experiments from this page.</p>;
  const status = running
    ? `Running since ${new Date(run.started_at).toLocaleTimeString()}. About 25 minutes; you can leave this page open.`
    : run.finished_at
      ? `Last run finished ${new Date(run.finished_at).toLocaleTimeString()}${run.exit_code === 0 ? '.' : ' with some steps to re-run (see the log).'}`
      : 'Runs iterations 5 to 10 in one go: about 130 free AI calls and 25 minutes. Iterations 9 and 10 need no AI.';
  return (
    <div className="run-all">
      <div className="run-all-head">
        <Button onClick={start} loading={busy || running} disabled={running}>
          {running ? 'Running' : 'Run all experiments'}
        </Button>
        <p className="muted small">{status}</p>
      </div>
      <Alert tone="error">{error || run.error}</Alert>
      {run.log?.length ? (
        <pre className="run-log" aria-label="Progress log" ref={logBox}>
          {run.log.join('\n')}
        </pre>
      ) : null}
    </div>
  );
}

// One bar split into parts (people / AI / merged), with the numbers written out too.
function Split({ parts }) {
  const total = parts.reduce((sum, p) => sum + p.value, 0);
  return (
    <div>
      <div className="split" aria-hidden="true">
        {total
          ? parts.map((p) => (p.value ? <span key={p.label} className={`split-part split-${p.tone}`} style={{ width: `${(p.value / total) * 100}%` }} /> : null))
          : null}
      </div>
      <p className="split-legend">
        {parts.map((p) => (
          <span key={p.label}>
            <i className={`dot split-${p.tone}`} /> {p.label} {p.value}
          </span>
        ))}
      </p>
    </div>
  );
}

function Card({ title, big, children }) {
  return (
    <section className="stat-card">
      <h3 className="stat-title">{title}</h3>
      {big !== undefined ? <p className="stat-big">{big}</p> : null}
      {children}
    </section>
  );
}

const show = (n, unit = '') => (n === null || n === undefined ? '–' : `${n}${unit}`);
const SOURCE = { people: 'Person', ai: 'AI agent', merged: 'Merged' };

export default function Results() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setData(await api('/api/results'));
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const p = data?.platform;
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1 className="display">Results</h1>
          <p className="lede">Every number in one place.</p>
        </div>
      </header>

      <Alert tone="error">{error}</Alert>
      {!data && !error ? <PageLoader label="Loading results" /> : null}

      {data ? (
        <>
          <section className="panel" aria-labelledby="exp-heading">
            <h2 id="exp-heading" className="panel-title">Experiments on real reader data</h2>
            <GainHow test={data.top_gain} />
            {SHOW_EXPERIMENTS ? (
              <>
                <p className="muted small">Upworthy: thousands of real headline tests with real clicks. Run on your laptop; this page reads the results.</p>
                <RunAll onDone={load} />
                <ol className="result-list">
                  {data.experiments.map((e) => (
                    <Experiment key={e.iteration} e={e} />
                  ))}
                </ol>
              </>
            ) : null}
          </section>

          <section className="panel" aria-labelledby="app-heading">
            <h2 id="app-heading" className="panel-title">In the app</h2>
            <p className="muted small">Live, across the {p.campaigns} newest campaigns.</p>
            <div className="stat-grid">
              <Card title="Ideas" big={p.ideas.total}>
                <Split parts={[{ label: 'People', value: p.ideas.people, tone: 'people' }, { label: 'AI', value: p.ideas.ai, tone: 'ai' }, { label: 'Merged', value: p.ideas.merged, tone: 'merged' }]} />
              </Card>
              <Card title="In the Top 10s" big={`${show(p.top10.ai_share, '%')} AI`}>
                <Split parts={[{ label: 'People', value: p.top10.people, tone: 'people' }, { label: 'AI', value: p.top10.ai, tone: 'ai' }, { label: 'Merged', value: p.top10.merged, tone: 'merged' }]} />
              </Card>
              <Card title="Winners (picked by people)">
                <Split parts={[{ label: 'People', value: p.winners.people, tone: 'people' }, { label: 'AI', value: p.winners.ai, tone: 'ai' }, { label: 'Merged', value: p.winners.merged, tone: 'merged' }]} />
              </Card>
              <Card title="AI people" big={p.ai_people.built_in + p.ai_people.made_by_ai + (p.ai_people.made_by_people ?? 0)}>
                <p className="muted small">
                  {p.ai_people.built_in} built in + {p.ai_people.made_by_ai} made by the AI + {p.ai_people.made_by_people ?? 0} added by people ·{' '}
                  <Link to="/ai-people">manage</Link>
                </p>
              </Card>
              <Card title="Safety check" big={p.safety.blocked}>
                <p className="muted small">blocked · {p.safety.warned} to check</p>
              </Card>
              <Card title="AI judge" big={`${show(p.judge.sure_share, '%')} sure`}>
                <p className="muted small">Its two scores within 1 point · average gap {show(p.judge.average_spread)}</p>
              </Card>
              <Card title="Virtual audience" big={`${show(p.audience.agrees_with_judge, '%')}`}>
                <p className="muted small">
                  audience favourite in the judge’s top 3 ({p.audience.tests} tests) · average like rate {p.audience.average_like_rate === null ? '–' : `${Math.round(p.audience.average_like_rate * 100)}%`}
                </p>
              </Card>
              <Card title="Trust scores">
                <p className="trust-counts">
                  <span className="trust trust-high">High {p.trust.high}</span>
                  <span className="trust trust-medium">Medium {p.trust.medium}</span>
                  <span className="trust trust-low">Low {p.trust.low}</span>
                </p>
              </Card>
            </div>
          </section>

          <section className="panel" aria-labelledby="camp-heading">
            <h2 id="camp-heading" className="panel-title">By campaign</h2>
            <div className="table-wrap">
              <table className="result-table">
                <thead>
                  <tr>
                    <th>Campaign</th>
                    <th>Ideas (AI)</th>
                    <th>AI’s top pick</th>
                    <th>Winner</th>
                  </tr>
                </thead>
                <tbody>
                  {p.per_campaign.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <Link to={`/campaigns/${c.id}`}>{c.brand}</Link>
                        <span className="muted small"> {c.title}</span>
                      </td>
                      <td>
                        {c.ideas} ({c.from_ai})
                      </td>
                      <td>{c.top_pick_hidden ? <span className="muted small">organizer only</span> : (c.top_pick ?? '–')}</td>
                      <td>{c.winner ? `${c.winner.title} · ${SOURCE[c.winner.source]}${c.winner.trust ? ` · trust ${c.winner.trust}` : ''}` : '–'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
