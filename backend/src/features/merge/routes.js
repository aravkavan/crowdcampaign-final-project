// Merge ideas (organizer or admin):
//   POST /api/campaigns/:id/merge  { submission_ids: [2 or 3 ids] }  -> a new, labelled merged idea,
//        safety-checked and scored, returned with every idea.
import crypto from 'node:crypto';
import { Router } from 'express';
import { query } from '../../db.js';
import { HttpError, bodyOf } from '../../lib/http.js';
import { isUuid } from '../../lib/validate.js';
import { evaluateIdeas } from '../../ai/evaluator.js';
import { saveScores } from '../../routes/ai.js';
import { checkText } from '../safety/check.js';
import { rankedSubmissions } from '../../services/submissions.js';
import { organizerRoute } from '../shared/organizer.js';
import { mergeIdeas } from './merge.js';

export const mergeRouter = Router();

// Each merged idea gets its own author account (one idea per author per campaign is a
// database rule). It can never log in, like the AI agents.
async function mergeAuthor(from) {
  const key = `merge-${crypto.randomBytes(4).toString('hex')}`;
  const profile = { kind: 'merge', key, name: 'Merged idea', from };
  const { rows } = await query(
    `INSERT INTO users (username, email, password_hash, agent_profile) VALUES ($1, NULL, $2, $3) RETURNING id`,
    [`agent.${key}`, 'merge-account-cannot-log-in', JSON.stringify(profile)],
  );
  return rows[0].id;
}

organizerRoute(mergeRouter, 'post', '/campaigns/:id/merge', async (req, res, campaign) => {
  if (campaign.status === 'winner_selected') throw new HttpError(409, 'Undo the winner first. Then you can merge ideas.');
  const ids = [...new Set((Array.isArray(bodyOf(req).submission_ids) ? bodyOf(req).submission_ids : []).map(String))];
  if (ids.length < 2 || ids.length > 3 || !ids.every(isUuid)) throw new HttpError(400, 'Pick 2 or 3 ideas to merge.');

  const all = await rankedSubmissions(campaign.id);
  const ideas = ids.map((id) => all.find((s) => s.id === id));
  if (ideas.some((i) => !i)) throw new HttpError(404, 'One of those ideas isn’t part of this campaign.');
  if (ideas.some((i) => i.safety?.status === 'block')) throw new HttpError(409, 'Blocked ideas can’t be merged.');

  let merged;
  try {
    merged = await mergeIdeas(campaign, ideas);
  } catch (err) {
    throw new HttpError(502, `The AI couldn’t merge them right now (${err.message}). Nothing was changed.`);
  }

  // Credit every idea it came from (shown on the merged idea).
  const from = ideas.map((i, n) => ({
    id: i.id,
    title: i.title,
    by: i.author.agent ? `${i.author.agent.name} (AI)` : i.author.merge ? 'a merged idea' : `@${i.author.username}`,
    took: merged.took[n] ?? null,
  }));
  const authorId = await mergeAuthor(from);
  const { rows } = await query(
    `INSERT INTO submissions (campaign_id, author_id, title, content, origin, merged_from)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, title, content`,
    [campaign.id, authorId, merged.title, merged.content, `merge:${merged.method}`, JSON.stringify(from)],
  );
  const idea = rows[0];

  // Same checks as every idea: safety first, then the judge.
  const safety = checkText(`${idea.title}\n${idea.content}`, campaign.brand_card);
  await query(
    `INSERT INTO safety_checks (submission_id, status, reasons) VALUES ($1, $2, $3)
     ON CONFLICT (submission_id) DO UPDATE SET status = EXCLUDED.status, reasons = EXCLUDED.reasons, checked_at = now()`,
    [idea.id, safety.status, JSON.stringify(safety.reasons)],
  );
  let scored = false;
  if (safety.status !== 'block') {
    const { results } = await evaluateIdeas(campaign, [idea]);
    if (results.length) {
      await saveScores(results);
      scored = true;
    }
  }

  const sample = merged.method === 'offline' ? ' (offline sample, not AI)' : '';
  const note = safety.status === 'block' ? ' The safety check blocked it.' : scored ? '' : ' It isn’t scored yet: press Re-rank.';
  res.json({
    merged_id: idea.id,
    message: `Merged ${ideas.length} ideas into “${idea.title}”${sample}.${note}`,
    submissions: await rankedSubmissions(campaign.id),
  });
});
