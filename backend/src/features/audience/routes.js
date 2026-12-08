// Virtual audience (organizer or admin):
//   POST /api/campaigns/:id/audience  -> 12 AI personas react to the current Top 10.
//        Their reactions and each idea's trust score come back on every idea (see submissions.js).
import { Router } from 'express';
import { withTransaction } from '../../db.js';
import { HttpError } from '../../lib/http.js';
import { rankedSubmissions } from '../../services/submissions.js';
import { organizerRoute } from '../shared/organizer.js';
import { runAudience } from './react.js';

export const audienceRouter = Router();

organizerRoute(audienceRouter, 'post', '/campaigns/:id/audience', async (req, res, campaign) => {
  const top = (await rankedSubmissions(campaign.id)).filter((s) => s.shortlisted);
  if (!top.length) throw new HttpError(409, 'Make the Top 10 first. The audience reacts to it.');

  const result = await runAudience(campaign, top);
  if (!result.reactions.length) {
    throw new HttpError(502, `The audience couldn’t react right now (${result.failed[0]?.error ?? 'no replies'}). Nothing was changed.`);
  }
  await withTransaction(async (client) => {
    await client.query('DELETE FROM audience_reactions WHERE campaign_id = $1', [campaign.id]);
    for (const r of result.reactions) {
      const persona = { name: r.persona.name, age: r.persona.age, city: r.persona.city, key: r.persona.key };
      await client.query(
        `INSERT INTO audience_reactions (campaign_id, submission_id, persona_key, persona, reaction, why, method)
         VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT DO NOTHING`,
        [campaign.id, r.submission_id, r.persona.key, JSON.stringify(persona), r.reaction, r.why, result.method],
      );
    }
  });
  const people = new Set(result.reactions.map((r) => r.persona.key)).size;
  const note = result.method === 'offline' ? ' (offline estimate, not AI)' : '';
  const problems = result.failed.length ? ` ${result.failed.length} didn’t answer.` : '';
  res.json({
    method: result.method,
    message: `${people} AI people reacted to the Top ${top.length}${note}.${problems}`,
    submissions: await rankedSubmissions(campaign.id),
  });
});
