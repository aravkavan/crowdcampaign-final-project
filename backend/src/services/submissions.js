// Every idea for a campaign, best AI score first. Ideas without a score come last.
// Ideas the safety check blocked are never ranked and never enter the Top 10.
import { query } from '../db.js';
import { agentDetails, mergeDetails } from '../features/agents/personas.js';
import { audienceSummary, trustFor } from '../features/audience/trust.js';

export const SHORTLIST_SIZE = 10;

function authorOf(row) {
  const agent = row.agent_profile;
  return {
    id: row.author_id,
    username: row.author_username,
    // Present only for AI agents: name, age, city, country, job.
    agent: agentDetails(agent),
    // Present only for merged ideas: which ideas were combined.
    merge: mergeDetails(agent),
  };
}

// Every audience reaction for a campaign, grouped by idea.
async function reactionsByIdea(campaignId) {
  const { rows } = await query(
    'SELECT submission_id, persona, reaction, why, method FROM audience_reactions WHERE campaign_id = $1 ORDER BY persona_key',
    [campaignId],
  );
  const map = new Map();
  for (const row of rows) {
    if (!map.has(row.submission_id)) map.set(row.submission_id, []);
    map.get(row.submission_id).push(row);
  }
  return map;
}

export async function rankedSubmissions(campaignId) {
  const reactions = await reactionsByIdea(campaignId);
  const { rows } = await query(
    `SELECT s.id, s.title, s.content, s.is_winner, s.created_at, s.origin, s.merged_from, s.theme,
            s.author_id, u.username AS author_username, u.agent_profile,
            e.creativity, e.relevance, e.feasibility, e.marketing_potential,
            e.overall, e.summary, e.method, e.evaluated_at, e.factor_scores, e.runs, e.spread,
            c.status AS safety_status, c.reasons AS safety_reasons
       FROM submissions s
       JOIN users u ON u.id = s.author_id
       LEFT JOIN evaluations e ON e.submission_id = s.id
       LEFT JOIN safety_checks c ON c.submission_id = s.id
      WHERE s.campaign_id = $1
      ORDER BY (c.status = 'block') NULLS FIRST, e.overall DESC NULLS LAST, e.relevance DESC NULLS LAST, s.created_at ASC`,
    [campaignId],
  );

  let rank = 0;
  return rows.map((row) => {
    const blocked = row.safety_status === 'block';
    const scored = row.overall !== null && !blocked;
    const position = scored ? ++rank : null;
    const evaluation =
      row.overall !== null
        ? {
            creativity: row.creativity,
            relevance: row.relevance,
            feasibility: row.feasibility,
            marketing_potential: row.marketing_potential,
            factors: row.factor_scores ?? [],
            overall: Math.round(row.overall * 100) / 100,
            summary: row.summary,
            method: row.method,
            evaluated_at: row.evaluated_at,
            runs: row.runs ?? 1,
            spread: row.spread === null || row.spread === undefined ? null : Math.round(row.spread * 100) / 100,
          }
        : null;
    const audience = audienceSummary(reactions.get(row.id));
    return {
      id: row.id,
      title: row.title,
      content: row.content,
      is_winner: row.is_winner,
      created_at: row.created_at,
      origin: row.origin,
      merged_from: row.merged_from ?? null,
      // The kind of idea (one of 8, see features/themes/themes.js); null until it is sorted.
      theme: row.theme ?? null,
      author: authorOf(row),
      rank: position,
      shortlisted: scored && position <= SHORTLIST_SIZE,
      safety: row.safety_status ? { status: row.safety_status, reasons: row.safety_reasons ?? [] } : null,
      evaluation,
      audience,
      // Only ideas with a score get one; see features/audience/trust.js for the rule.
      trust: scored ? trustFor(evaluation, audience) : null,
    };
  });
}
