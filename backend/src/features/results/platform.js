// Live numbers from the app itself, across every campaign: where ideas came from, what the
// safety check blocked, how sure the judge was, what the audience liked, and who won.
import { query } from '../../db.js';
import { PERSONAS } from '../agents/personas.js';
import { rankedSubmissions } from '../../services/submissions.js';
import { isAdmin } from '../shared/admin.js';

const source = (idea) => (idea.author.merge ? 'merged' : idea.author.agent ? 'ai' : 'people');
const share = (part, whole) => (whole ? Math.round((part / whole) * 100) : null);

// Totals are counts only. Idea titles appear only where the viewer could see them anyway:
// the winner (public on the campaign page) and, for campaigns they manage, the AI's top pick.
export async function platformResults(viewer) {
  const { rows: campaigns } = await query('SELECT id, brand, title, organizer_id FROM campaigns ORDER BY created_at DESC LIMIT 50');
  const { rows: made } = await query(
    `SELECT count(*) FILTER (WHERE agent_profile->>'made' = 'ai')::int AS n,
            count(*) FILTER (WHERE agent_profile->>'made' = 'person')::int AS people
       FROM users WHERE agent_profile IS NOT NULL`,
  );

  const totals = { ideas: { people: 0, ai: 0, merged: 0 }, top10: { people: 0, ai: 0, merged: 0 }, winners: { people: 0, ai: 0, merged: 0 } };
  const safety = { blocked: 0, warned: 0 };
  const trust = { high: 0, medium: 0, low: 0 };
  const spreads = [];
  const likeRates = [];
  let audienceTests = 0;
  let audienceAgrees = 0;
  const perCampaign = [];

  for (const c of campaigns) {
    const ideas = await rankedSubmissions(c.id);
    const top = ideas.filter((i) => i.shortlisted);
    const winner = ideas.find((i) => i.is_winner);
    for (const i of ideas) totals.ideas[source(i)] += 1;
    for (const i of top) totals.top10[source(i)] += 1;
    if (winner) totals.winners[source(winner)] += 1;
    safety.blocked += ideas.filter((i) => i.safety?.status === 'block').length;
    safety.warned += ideas.filter((i) => i.safety?.status === 'warn').length;
    for (const i of top) {
      if (i.evaluation?.spread !== null && i.evaluation?.spread !== undefined) spreads.push(i.evaluation.spread);
      if (i.audience) likeRates.push(i.audience.like_rate);
      if (i.trust?.level) trust[i.trust.level] += 1;
    }
    // Does the audience's favourite sit in the judge's top 3?
    const tested = top.filter((i) => i.audience);
    if (tested.length >= 3) {
      audienceTests += 1;
      const fav = [...tested].sort((a, b) => b.audience.like_rate - a.audience.like_rate)[0];
      if (fav.rank <= 3) audienceAgrees += 1;
    }
    perCampaign.push({
      id: c.id,
      brand: c.brand,
      title: c.title,
      ideas: ideas.length,
      from_ai: ideas.filter((i) => source(i) !== 'people').length,
      // Idea titles stay private to the organizer (and the admin), like everywhere else.
      top_pick_hidden: !(c.organizer_id === viewer?.id || isAdmin(viewer)),
      top_pick: c.organizer_id === viewer?.id || isAdmin(viewer) ? (top[0]?.title ?? null) : null,
      winner: winner ? { title: winner.title, source: source(winner), trust: winner.trust?.label ?? null } : null,
    });
  }

  const avg = (list) => (list.length ? Math.round((list.reduce((a, b) => a + b, 0) / list.length) * 100) / 100 : null);
  const allIdeas = totals.ideas.people + totals.ideas.ai + totals.ideas.merged;
  const allTop = totals.top10.people + totals.top10.ai + totals.top10.merged;
  return {
    campaigns: campaigns.length,
    ideas: { ...totals.ideas, total: allIdeas, ai_share: share(totals.ideas.ai + totals.ideas.merged, allIdeas) },
    top10: { ...totals.top10, total: allTop, ai_share: share(totals.top10.ai + totals.top10.merged, allTop) },
    winners: totals.winners,
    ai_people: { built_in: PERSONAS.length, made_by_ai: made[0].n, made_by_people: made[0].people },
    safety,
    judge: { average_spread: avg(spreads), sure_share: share(spreads.filter((s) => s <= 1).length, spreads.length) },
    audience: { tests: audienceTests, average_like_rate: avg(likeRates), agrees_with_judge: share(audienceAgrees, audienceTests) },
    trust,
    per_campaign: perCampaign,
  };
}
