// Everything the Insights tab shows for one campaign, worked out live from the database
// every time it is asked (the idea map redraws itself as ideas arrive).
import { query } from '../../db.js';
import { rankedSubmissions } from '../../services/submissions.js';
import { THEMES, tagThemes } from '../themes/themes.js';
import { honestGain } from './gain.js';

export const AGE_GROUPS = ['18-24', '25-34', '35-44', '45-54', '55-64', '65+'];
export function ageGroup(age) {
  const a = Number(age);
  if (!Number.isFinite(a) || a < 18) return null;
  return a < 25 ? '18-24' : a < 35 ? '25-34' : a < 45 ? '35-44' : a < 55 ? '45-54' : a < 65 ? '55-64' : '65+';
}

export const sourceOf = (idea) => (idea.author.merge ? 'merged' : idea.author.agent ? 'ai' : 'people');
const round2 = (n) => Math.round(n * 100) / 100;

export async function buildInsights(campaign) {
  const tagged = await tagThemes(campaign.id);
  const ideas = await rankedSubmissions(campaign.id);
  const { rows: people } = await query(
    `SELECT u.id, u.age_group, u.country FROM users u
      WHERE u.id IN (SELECT author_id FROM submissions WHERE campaign_id = $1) AND u.agent_profile IS NULL`,
    [campaign.id],
  );
  const profileOf = new Map(people.map((p) => [p.id, p]));
  const { rows: reactions } = await query(
    `SELECT r.submission_id, r.reaction, (r.persona->>'age')::int AS age FROM audience_reactions r WHERE r.campaign_id = $1`,
    [campaign.id],
  );
  const { rows: arrival } = await query(
    `SELECT s.id FROM submissions s WHERE s.campaign_id = $1 ORDER BY s.created_at, s.id`,
    [campaign.id],
  );

  const safe = ideas.filter((i) => i.safety?.status !== 'block');
  const top = ideas.filter((i) => i.shortlisted);
  const winner = ideas.find((i) => i.is_winner);
  const themeOf = new Map(ideas.map((i) => [i.id, i.theme]));

  // Themes: counts by source, Top 10 places, and whether people left it empty (a gap).
  const themes = THEMES.map((t) => {
    const inTheme = safe.filter((i) => i.theme === t.key);
    const count = (src) => inTheme.filter((i) => sourceOf(i) === src).length;
    return {
      key: t.key,
      label: t.label,
      people: count('people'),
      ai: count('ai'),
      merged: count('merged'),
      top10: inTheme.filter((i) => i.shortlisted).length,
      gap: count('people') === 0,
      filled_by_ai: count('people') === 0 && count('ai') + count('merged') > 0,
    };
  });

  // The dots of the idea map (organizer-only view, so titles are fine here).
  const dots = safe.map((i) => ({
    id: i.id,
    title: i.title,
    theme: i.theme,
    source: sourceOf(i),
    by: i.author.agent ? `${i.author.agent.name}, ${i.author.agent.age}, ${i.author.agent.city} (AI)` : i.author.merge ? 'Merged idea' : `@${i.author.username}`,
    rank: i.rank,
    top10: Boolean(i.shortlisted),
    winner: Boolean(i.is_winner),
    score: i.evaluation?.overall ?? null,
    like_rate: i.audience?.like_rate ?? null,
  }));

  // Who gave ideas: age groups and countries (AI people from their card, people from their
  // optional profile). Unknown is counted, never guessed.
  const ages = new Map(AGE_GROUPS.map((g) => [g, { group: g, people: 0, ai: 0 }]));
  ages.set('Not given', { group: 'Not given', people: 0, ai: 0 });
  const countries = new Map();
  for (const i of ideas) {
    const src = sourceOf(i);
    if (src === 'merged') continue;
    const group = src === 'ai' ? ageGroup(i.author.agent.age) : profileOf.get(i.author.id)?.age_group ?? null;
    ages.get(group && ages.has(group) ? group : 'Not given')[src] += 1;
    const country = src === 'ai' ? i.author.agent.country : profileOf.get(i.author.id)?.country ?? 'Not given';
    if (!countries.has(country)) countries.set(country, { country, people: 0, ai: 0 });
    countries.get(country)[src] += 1;
  }

  // Audience likes: overall, per theme, and the heat map (age group x theme).
  const liked = (r) => r.reaction !== 'skip';
  const heat = [];
  for (const g of AGE_GROUPS) {
    for (const t of THEMES) {
      const cell = reactions.filter((r) => ageGroup(r.age) === g && themeOf.get(r.submission_id) === t.key);
      if (cell.length) heat.push({ age_group: g, theme: t.key, n: cell.length, like_rate: round2(cell.filter(liked).length / cell.length) });
    }
  }
  const byTheme = THEMES.map((t) => {
    const rs = reactions.filter((r) => themeOf.get(r.submission_id) === t.key);
    return { theme: t.key, n: rs.length, like_rate: rs.length ? round2(rs.filter(liked).length / rs.length) : null };
  }).filter((x) => x.n);

  // Safety: what got blocked or flagged, and why (grouped by the reason's words).
  const reasons = new Map();
  for (const i of ideas) {
    for (const r of i.safety?.reasons ?? []) {
      const key = `${r.level}|${r.why}`;
      reasons.set(key, { level: r.level, why: r.why, count: (reasons.get(key)?.count ?? 0) + 1 });
    }
  }

  const trust = { high: 0, medium: 0, low: 0, none: 0 };
  for (const i of top) trust[i.trust?.level ?? 'none'] += 1;

  const scoreKeys = (e) => (e?.factors ?? []).map((f) => ({ label: f.name, value: f.score }));

  const sourceById = new Map(ideas.map((i) => [i.id, sourceOf(i)]));
  return {
    tagged_now: tagged,
    totals: {
      ideas: ideas.length,
      people: ideas.filter((i) => sourceOf(i) === 'people').length,
      ai: ideas.filter((i) => sourceOf(i) === 'ai').length,
      merged: ideas.filter((i) => sourceOf(i) === 'merged').length,
      blocked: ideas.length - safe.length,
      themes_by_people: themes.filter((t) => !t.gap).length,
      gaps: themes.filter((t) => t.gap).length,
      gaps_filled: themes.filter((t) => t.filled_by_ai).length,
    },
    themes,
    dots,
    funnel: [
      { label: 'Ideas', value: ideas.length },
      { label: 'Passed safety', value: safe.length },
      { label: 'Top 10', value: top.length },
      { label: 'Winner', value: winner ? 1 : 0 },
    ],
    trust,
    audience: {
      size: reactions.length,
      share: reactions.filter((r) => r.reaction === 'share').length,
      click: reactions.filter((r) => r.reaction === 'click').length,
      skip: reactions.filter((r) => r.reaction === 'skip').length,
      by_theme: byTheme,
      heat,
    },
    contributors: {
      age_groups: [...ages.values()].filter((a) => a.people + a.ai),
      countries: [...countries.values()].sort((a, b) => b.people + b.ai - (a.people + a.ai)).slice(0, 8),
    },
    top3: top.slice(0, 3).map((i) => ({ id: i.id, title: i.title, source: sourceOf(i), scores: scoreKeys(i.evaluation) })),
    safety: { blocked: ideas.length - safe.length, warned: ideas.filter((i) => i.safety?.status === 'warn').length, reasons: [...reasons.values()].sort((a, b) => b.count - a.count).slice(0, 6) },
    arrival: arrival.map((r) => sourceById.get(r.id) ?? 'people'),
    honest_gain: await honestGain(safe.length),
  };
}
