// The Insights tab: this campaign's ideas as charts. Worked out live by the server and
// refreshed every 10 seconds, so the idea map and charts follow new ideas as they arrive.
import { useState } from 'react';
import { downloadFile } from '../../api.js';
import { Alert, Button, PageLoader } from '../../components/ui.jsx';
import { ArrivalStrip, Funnel, Heatmap, ReactionBar, ScoreCards, SourceLegend, StackedBars, StatTiles } from './Charts.jsx';
import IdeaMap from './IdeaMap.jsx';
import { SHORT_THEME, useInsights } from './viz.js';
import { SHOW_EXPERIMENTS } from '../../lib/flags.js';

const TRUST = [
  { key: 'high', label: 'High trust' },
  { key: 'medium', label: 'Medium' },
  { key: 'low', label: 'Low' },
  { key: 'none', label: 'Not tested' },
];

function Card({ title, hint, wide = false, children }) {
  return (
    <section className={`insight-card ${wide ? 'insight-wide' : ''}`}>
      <h3 className="insight-title">{title}</h3>
      {hint ? <p className="insight-hint">{hint}</p> : null}
      {children}
    </section>
  );
}

const signed = (n) => `${n > 0 ? '+' : ''}${n}%`;

// The top-6 test result in one line, and how it was measured (iteration 4, real Upworthy tests).
export function GainHow({ test }) {
  if (!test) return null;
  return (
    <div className="gain-how">
      <p className="gain-line">
        Test your top {test.ideas} ideas on half your audience, then run the winner: about {signed(test.gain)} more clicks than running one idea
        {test.range ? ` (95% range ${signed(test.range[0])} to ${signed(test.range[1])})` : ''}.
      </p>
      <p className="gain-steps">
        How: on {test.stories} real Upworthy stories, we picked the best of the first {test.ideas} headlines on half the readers and counted its
        clicks on the other half, against the writer’s first headline.
      </p>
    </div>
  );
}

export function HonestGain({ gain }) {
  if (!gain) return null;
  const value = gain.test?.gain;
  return (
    <div className="gain">
      <p className="gain-hero">
        {value == null ? '–' : signed(value)}
        <span className="gain-unit">more clicks, if you test your top {gain.test?.ideas ?? '–'} ideas first</span>
      </p>
      {gain.test ? <GainHow test={gain.test} /> : <p className="gain-line">{gain.lines[0]}</p>}
      {SHOW_EXPERIMENTS ? (
        <ul className="gain-lines">
          {gain.lines.slice(1).map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export default function InsightsTab({ campaign }) {
  const { data, error, updated } = useInsights(campaign.id, { poll: 10_000 });
  const [csvError, setCsvError] = useState('');
  const [csvBusy, setCsvBusy] = useState(false);

  async function csv() {
    setCsvBusy(true);
    setCsvError('');
    try {
      await downloadFile(`/api/campaigns/${campaign.id}/export.csv`, 'ideas.csv');
    } catch (err) {
      setCsvError(err.message);
    } finally {
      setCsvBusy(false);
    }
  }

  if (!data) return error ? <Alert tone="error">{error}</Alert> : <PageLoader label="Working out the insights" />;

  const { totals, themes, audience, contributors } = data;
  const labelOf = Object.fromEntries(themes.map((t) => [t.key, t.label]));
  const heatCols = audience.by_theme.map((b) => ({ key: b.theme, label: labelOf[b.theme], short: SHORT_THEME[b.theme] }));
  const heatRows = [{ key: 'all', label: 'All ages' }, ...[...new Set(audience.heat.map((h) => h.age_group))].map((g) => ({ key: g, label: g }))];
  const heatCell = (row, col) =>
    row === 'all' ? audience.by_theme.find((b) => b.theme === col) : audience.heat.find((h) => h.age_group === row && h.theme === col);

  return (
    <section className="insights" aria-label="Insights">
      <header className="insights-head">
        <div>
          <h2 className="insights-heading">Insights</h2>
          <p className="muted small">
            Live: refreshes every 10 seconds{updated ? ` · updated ${updated.toLocaleTimeString()}` : ''}
            {data.tagged_now ? ` · ${data.tagged_now} new ideas sorted by kind` : ''}
          </p>
        </div>
        <div className="insights-actions">
          <Button variant="secondary" size="small" onClick={csv} loading={csvBusy}>
            Download CSV
          </Button>
        </div>
      </header>
      <Alert tone="error">{csvError || error}</Alert>

      <StatTiles
        items={[
          { label: 'Ideas', value: totals.ideas },
          { label: 'From people', value: totals.people },
          { label: 'From AI people', value: totals.ai },
          { label: 'Merged', value: totals.merged },
          { label: 'Blocked by safety', value: totals.blocked },
          { label: 'Kinds people covered', value: `${totals.themes_by_people} of ${themes.length}` },
          { label: 'Gaps AI filled', value: `${totals.gaps_filled} of ${totals.gaps}` },
        ]}
      />

      <div className="insights-grid">
        <Card title="Idea map" hint="Every idea that passed the safety check, grouped into 8 kinds. Hover a dot for the idea." wide>
          <IdeaMap themes={themes} dots={data.dots} />
        </Card>

        <Card title="Ideas by kind" hint="Which kinds people tried, and where AI filled in.">
          <SourceLegend />
          <StackedBars
            rows={themes.map((t) => ({
              key: t.key,
              label: t.label,
              values: { people: t.people, ai: t.ai, merged: t.merged },
              note: t.gap ? (t.filled_by_ai ? 'gap · filled by AI' : 'gap') : t.top10 ? `${t.top10} in Top 10` : '',
              noteTone: t.gap ? 'bar-note-gap' : '',
            }))}
          />
        </Card>

        <Card title="Who gave ideas" hint="Age group and country, from optional profiles (people) and the AI people's cards.">
          <SourceLegend keys={['people', 'ai']} />
          <h4 className="insight-sub">Age group</h4>
          <StackedBars keys={['people', 'ai']} rows={contributors.age_groups.map((a) => ({ key: a.group, label: a.group, values: a }))} />
          <h4 className="insight-sub">Country</h4>
          <StackedBars keys={['people', 'ai']} rows={contributors.countries.slice(0, 8).map((c) => ({ key: c.country, label: c.country, values: c }))} />
        </Card>

        <Card
          title="What the AI audience liked"
          hint={audience.size ? `${audience.size} reactions from the virtual audience to the Top 10. “Liked” means shared or clicked.` : 'Press “Test with audience” in the Top 10 step to fill this in.'}
        >
          {audience.size ? (
            <>
              <ReactionBar audience={audience} />
              <h4 className="insight-sub">Liked, by age group and kind of idea</h4>
              <Heatmap rows={heatRows} cols={heatCols} cell={heatCell} />
            </>
          ) : null}
        </Card>

        <Card title="Top 3 scores" hint="The AI judge’s scores out of 10 (each idea scored twice, averaged).">
          {data.top3.length ? <ScoreCards top3={data.top3} /> : <p className="muted small">Make the Top 10 first.</p>}
        </Card>

        <Card title="From ideas to winner" hint="How many ideas made it through each stage, and how sure we are about the Top 10.">
          <Funnel steps={data.funnel} />
          <dl className="trust-tiles">
            {TRUST.map((t) => (
              <div key={t.key} className="trust-tile">
                <dt>
                  <span className={t.key === 'none' ? 'trust trust-none' : `trust trust-${t.key}`}>{t.label}</span>
                </dt>
                <dd>{data.trust[t.key]}</dd>
              </div>
            ))}
          </dl>
        </Card>

        <Card title="Safety" hint="What the safety check blocked or flagged, and why.">
          {data.safety.reasons.length ? (
            <ul className="safety-list">
              {data.safety.reasons.map((r) => (
                <li key={`${r.level}${r.why}`}>
                  <span className={`safety-chip safety-${r.level}`}>{r.level === 'block' ? '✕ Blocked' : '! Flagged'}</span>
                  <span className="safety-why">{r.why}</span>
                  <span className="safety-count">{r.count}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted small">Nothing blocked or flagged.</p>
          )}
        </Card>

        <Card title="Ideas as they arrived" hint="Each square is one idea, in the order it came in.">
          <SourceLegend />
          <ArrivalStrip arrival={data.arrival} />
        </Card>

        <Card title="Honest gain estimate" hint="What testing ideas first is worth, from our experiments on real headline tests." wide>
          <HonestGain gain={data.honest_gain} />
        </Card>
      </div>
    </section>
  );
}
