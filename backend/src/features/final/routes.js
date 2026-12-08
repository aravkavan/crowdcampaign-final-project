// The winner's last steps (organizer or admin):
//   POST /api/campaigns/:id/improve              AI proposes an improved version of the winner
//   POST /api/campaigns/:id/improve/decide       { keep: true|false } a person keeps it or not
//   POST /api/campaigns/:id/final-check          rules + AI brand-safety review of the final text
// Pictures (images/routes.js) run the final check themselves if it is missing or out of date.
import { Router } from 'express';
import { query } from '../../db.js';
import { HttpError, bodyOf } from '../../lib/http.js';
import { campaignDetail } from '../../routes/campaigns.js';
import { organizerRoute } from '../shared/organizer.js';
import { finalCheck, finalText } from './check.js';
import { improveIdea } from './improve.js';

export const finalRouter = Router();

export async function winnerRow(campaign) {
  const { rows } = await query(
    `SELECT s.id, s.title, s.content, s.improved, s.final_check, e.summary AS judge_summary
       FROM submissions s LEFT JOIN evaluations e ON e.submission_id = s.id
      WHERE s.campaign_id = $1 AND s.is_winner`,
    [campaign.id],
  );
  if (!rows[0]) throw new HttpError(409, 'Pick a winner first.');
  return rows[0];
}

// Runs the final check on the current final text and saves it.
export async function runFinalCheck(campaign, winner) {
  const result = await finalCheck(campaign, finalText(winner));
  await query('UPDATE submissions SET final_check = $1 WHERE id = $2', [JSON.stringify(result), winner.id]);
  return result;
}

organizerRoute(finalRouter, 'post', '/campaigns/:id/improve', async (req, res, campaign) => {
  const winner = await winnerRow(campaign);
  const [{ rows: skips }, { rows: safety }] = await Promise.all([
    query(
      `SELECT persona->>'name' AS name, why FROM audience_reactions WHERE submission_id = $1 AND reaction = 'skip' LIMIT 8`,
      [winner.id],
    ),
    query('SELECT reasons FROM safety_checks WHERE submission_id = $1', [winner.id]),
  ]);
  const notes = {
    judge: winner.judge_summary ?? '',
    skips: skips.map((s) => `${s.name}: ${s.why}`),
    safety: (safety[0]?.reasons ?? []).map((r) => r.why),
  };
  let improved;
  try {
    improved = await improveIdea(campaign, winner, notes);
  } catch (err) {
    throw new HttpError(502, `The AI couldn’t improve it right now (${err.message}). Nothing was changed.`);
  }
  const saved = { ...improved, accepted: false, made_at: new Date().toISOString() };
  await query('UPDATE submissions SET improved = $1 WHERE id = $2', [JSON.stringify(saved), winner.id]);
  res.json(await campaignDetail(campaign.id, req.user));
});

organizerRoute(finalRouter, 'post', '/campaigns/:id/improve/decide', async (req, res, campaign) => {
  const winner = await winnerRow(campaign);
  if (!winner.improved) throw new HttpError(409, 'Press “Improve with AI” first.');
  const keep = bodyOf(req).keep === true;
  const improved = keep ? { ...winner.improved, accepted: true } : null; // "No thanks" drops it
  await query('UPDATE submissions SET improved = $1, final_check = NULL WHERE id = $2', [improved ? JSON.stringify(improved) : null, winner.id]);
  res.json(await campaignDetail(campaign.id, req.user));
});

organizerRoute(finalRouter, 'post', '/campaigns/:id/final-check', async (req, res, campaign) => {
  const winner = await winnerRow(campaign);
  await runFinalCheck(campaign, winner);
  res.json(await campaignDetail(campaign.id, req.user));
});
