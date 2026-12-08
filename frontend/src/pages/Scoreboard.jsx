// Scoreboard: who gives the ideas that make it, across all campaigns. People are ranked by wins,
// then Top 10 places, then the AI judge's average score. AI people get their own table.
import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Alert, EmptyState, PageLoader } from '../components/ui.jsx';

function Board({ rows, you, ai = false }) {
  const most = Math.max(1, ...rows.map((r) => r.top10));
  return (
    <div className="table-wrap">
      <table className="score-table">
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col">{ai ? 'AI person' : 'Person'}</th>
            <th scope="col">Wins</th>
            <th scope="col">Top 10 places</th>
            <th scope="col">Average score</th>
            <th scope="col">Ideas</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={`${r.name}${r.detail ?? ''}`} className={!ai && r.name === you ? 'score-you' : ''}>
              <td>{i + 1}</td>
              <td>
                {ai ? r.name : `@${r.name}`}
                {r.detail ? <span className="muted small"> {r.detail}</span> : null}
                {!ai && r.name === you ? <span className="you-tag">you</span> : null}
              </td>
              <td className="num">{r.wins ? `${r.wins} ★` : 0}</td>
              <td>
                <span className={`mini-bar ${ai ? 'mini-bar-ai' : ''}`} aria-hidden="true">
                  <span style={{ width: `${(r.top10 / most) * 100}%` }} />
                </span>
                <span className="num">{r.top10}</span>
              </td>
              <td className="num">{r.average ?? '–'}</td>
              <td className="num">{r.ideas}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Scoreboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    api('/api/scoreboard')
      .then((d) => live && setData(d))
      .catch((err) => live && setError(err.message));
    return () => {
      live = false;
    };
  }, []);

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1 className="display">Scoreboard</h1>
          <p className="lede">Whose ideas make it: wins first, then Top 10 places, then the judge’s average score.</p>
        </div>
      </header>
      <Alert tone="error">{error}</Alert>
      {!data && !error ? <PageLoader label="Counting" /> : null}
      {data ? (
        <>
          <section className="panel" aria-labelledby="people-board">
            <h2 id="people-board" className="panel-title">People</h2>
            <p className="muted small">Across the {data.campaigns} newest campaigns. Counts only; nobody sees anyone else’s ideas here.</p>
            {data.people.length ? <Board rows={data.people} you={user.username} /> : <EmptyState title="No ideas from people yet" />}
          </section>
          <section className="panel" aria-labelledby="ai-board">
            <h2 id="ai-board" className="panel-title">AI people</h2>
            <p className="muted small">The AI personas, for comparison. They never win unless a person picks their idea.</p>
            {data.ai.length ? <Board rows={data.ai} ai /> : <EmptyState title="No AI ideas yet" />}
          </section>
        </>
      ) : null}
    </div>
  );
}
