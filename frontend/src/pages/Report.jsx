// The brand report: one printable page about the campaign's winner. Why it won, how sure we
// are, the risks checked, the poster, and the numbers. "Save as PDF" uses the browser's print.
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, imageSrc } from '../api.js';
import { Alert, Button, PageLoader, ScoreBar } from '../components/ui.jsx';
import { Funnel, StatTiles } from '../features/insights/Charts.jsx';
import { HonestGain } from '../features/insights/InsightsTab.jsx';
import { SOURCE_LABEL, pct } from '../features/insights/viz.js';
import { loadArt } from '../features/poster/export.js';
import { loadPosterFonts } from '../features/poster/fonts.js';
import { SIZES, TEMPLATES, drawPoster } from '../features/poster/render.js';
import { seedOf } from '../features/poster/shapes.js';
import { formatDate } from '../lib/format.js';

const TRUST = { high: 'High trust', medium: 'Medium trust', low: 'Low trust' };
const sourceOf = (idea) => (idea.author.merge ? 'merged' : idea.author.agent ? 'ai' : 'people');

// The saved poster drawn to a picture (so it prints like any image).
async function posterPicture(campaignId, design, images) {
  await loadPosterFonts();
  const pic = images.find((i) => i.id === design.art_id);
  const art = pic && TEMPLATES[design.template]?.art !== false ? await loadArt(pic.url).catch(() => null) : null;
  const canvas = document.createElement('canvas');
  drawPoster(canvas, design, { art, seed: seedOf(campaignId) });
  return canvas.toDataURL('image/png');
}

async function loadReport(id) {
  const [campaign, list, insights] = await Promise.all([
    api(`/api/campaigns/${id}`),
    api(`/api/campaigns/${id}/submissions`),
    api(`/api/campaigns/${id}/insights`),
  ]);
  const winner = list.submissions.find((s) => s.is_winner) ?? null;
  let poster = null;
  if (winner && campaign.poster) {
    const pictures = await api(`/api/campaigns/${id}/images`);
    poster = { design: campaign.poster, src: await posterPicture(campaign.id, campaign.poster, pictures.images), kept: pictures.images.filter((i) => i.kept) };
  }
  return { campaign, winner, ideas: list.submissions, insights, poster };
}

function Section({ title, children }) {
  return (
    <section className="report-section">
      <h2 className="report-h2">{title}</h2>
      {children}
    </section>
  );
}

export default function Report() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    loadReport(id)
      .then((d) => live && setData(d))
      .catch((err) => live && setError(err.status === 403 ? 'Only the organizer can see the brand report.' : err.message));
    return () => {
      live = false;
    };
  }, [id]);

  if (error) {
    return (
      <div className="page">
        <Alert tone="error">{error}</Alert>
        <Link to={`/campaigns/${id}`} className="back-link">Back to the campaign</Link>
      </div>
    );
  }
  if (!data) return <div className="page"><PageLoader label="Writing the report" /></div>;

  const { campaign, winner, ideas, insights, poster } = data;
  const final = winner?.improved?.accepted ? winner.improved : winner;
  const check = campaign.winner?.final_check ?? null;
  const e = winner?.evaluation;
  const t = insights.totals;

  return (
    <div className="page report">
      <div className="report-tools no-print">
        <Link to={`/campaigns/${id}`} className="back-link">Back to the campaign</Link>
        <Button onClick={() => window.print()}>Save as PDF</Button>
      </div>

      <header className="report-cover">
        <p className="report-eyebrow">{campaign.brand} · Brand report</p>
        <h1 className="report-title">{campaign.title}</h1>
        <p className="muted">
          {formatDate(new Date().toISOString())} · {t.ideas} ideas · prize: {campaign.prize}
        </p>
      </header>

      {!winner ? (
        <Alert tone="info">No winner yet. Pick one in step 5, and this report fills in.</Alert>
      ) : (
        <>
          <Section title="The winning idea">
            <h3 className="report-idea-title">{final.title}</h3>
            <p className="report-idea-text">{final.content}</p>
            <p className="report-meta">
              <span>
                From {SOURCE_LABEL[sourceOf(winner)]}
                {winner.author.agent ? ` (${winner.author.agent.name}, AI)` : winner.author.merge ? '' : ` (@${winner.author.username})`}
              </span>
              <span>Rank {winner.rank ?? '–'} of {ideas.filter((i) => i.shortlisted).length} in the Top 10</span>
              {winner.trust?.level ? <span className={`trust trust-${winner.trust.level}`}>{TRUST[winner.trust.level]}</span> : null}
              {winner.improved?.accepted ? <span>Improved by AI, kept by a person</span> : null}
            </p>
          </Section>

          <Section title="Why it won">
            {e ? (
              <div className="report-two">
                <div>
                  {(e.factors ?? []).map((f) => (
                    <ScoreBar key={f.name} label={f.name} value={f.score} />
                  ))}
                </div>
                <div className="report-notes">
                  <p>
                    <strong>Overall {e.overall} / 10.</strong> {e.summary}
                  </p>
                  <p className="muted small">
                    The AI judge scored it {e.runs ?? 1} {e.runs === 1 ? 'time' : 'times'}, in shuffled order; its scores were {e.spread ?? 0} apart.
                  </p>
                  {winner.audience ? (
                    <p>
                      The virtual audience liked it {pct(winner.audience.like_rate)}: {winner.audience.share} shared, {winner.audience.click} clicked,{' '}
                      {winner.audience.skip} skipped.
                    </p>
                  ) : (
                    <p className="muted small">Not tested with the virtual audience.</p>
                  )}
                  {winner.trust?.reasons?.length ? (
                    <ul className="report-list">
                      {winner.trust.reasons.map((r) => (
                        <li key={r}>{r}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </div>
            ) : (
              <p className="muted">Not scored by the AI judge.</p>
            )}
            <p className="muted small">The AI only ranks. A person picked this winner.</p>
          </Section>

          <Section title="Risks checked">
            <ul className="report-list">
              <li>
                Safety check on the idea:{' '}
                <strong>{winner.safety?.status === 'pass' ? 'passed' : winner.safety?.status === 'warn' ? 'flagged, to check' : 'blocked'}</strong>
                {winner.safety?.reasons?.length ? ` (${winner.safety.reasons.map((r) => r.why).join('; ')})` : ''}.
              </li>
              <li>
                Final check before the poster:{' '}
                <strong>{check ? (check.status === 'pass' ? 'passed' : check.status === 'warn' ? 'passed with notes' : 'blocked') : 'not run yet'}</strong>
                {check?.reasons?.length ? ` (${check.reasons.map((r) => r.why).join('; ')})` : ''}.
              </li>
              <li>
                {t.blocked} {t.blocked === 1 ? 'idea was' : 'ideas were'} blocked in this campaign (famous names, trademarks or attempts to trick the AI).
              </li>
            </ul>
          </Section>

          <Section title="Poster">
            {poster ? (
              <div className="report-poster">
                <img src={poster.src} alt={`Poster: ${poster.design.copy.headline}`} className={`report-poster-img report-${poster.design.size}`} />
                <div>
                  <p>
                    {TEMPLATES[poster.design.template]?.label} layout, {SIZES[poster.design.size]?.label.toLowerCase()} size. The words are typeset by the app; any
                    artwork is AI-made in a graphic style (no photos, no real people).
                  </p>
                  {poster.kept.length ? (
                    <>
                      <p className="muted small">Artwork kept:</p>
                      <div className="report-art">
                        {poster.kept.map((img) => (
                          <img key={img.id} src={imageSrc(img.url)} alt={`${img.label} artwork`} />
                        ))}
                      </div>
                    </>
                  ) : null}
                </div>
              </div>
            ) : (
              <p className="muted">No poster saved yet (step 6).</p>
            )}
          </Section>
        </>
      )}

      <Section title="The numbers">
        <StatTiles
          items={[
            { label: 'Ideas', value: t.ideas },
            { label: 'From people', value: t.people },
            { label: 'From AI people', value: t.ai },
            { label: 'Merged', value: t.merged },
            { label: 'Blocked', value: t.blocked },
            { label: 'Kinds people covered', value: `${t.themes_by_people} of ${insights.themes.length}` },
            { label: 'Gaps AI filled', value: `${t.gaps_filled} of ${t.gaps}` },
          ]}
        />
        <div className="report-two">
          <Funnel steps={insights.funnel} />
          <p className="muted small">
            Top 10 trust: {insights.trust.high} high, {insights.trust.medium} medium, {insights.trust.low} low, {insights.trust.none} not tested.
          </p>
        </div>
      </Section>

      <Section title="Honest gain estimate">
        <HonestGain gain={insights.honest_gain} />
      </Section>

      <footer className="report-foot print-only">Made with CrowdCampaign on {formatDate(new Date().toISOString())}. AI ranks; people pick.</footer>
    </div>
  );
}
