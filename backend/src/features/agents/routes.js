// AI agent routes (organizer only).
//   POST /api/campaigns/:id/agents            { count? (1-10, default 10) } -> agents add their ideas
//   POST /api/campaigns/:id/agents/fill-gaps  { count? (1-8, default 4) }   -> ideas for the kinds people missed
// The AI people themselves (list, add, edit, retire) are in manage.js.
import { Router } from 'express';
import { HttpError, bodyOf } from '../../lib/http.js';
import { rankedSubmissions } from '../../services/submissions.js';
import { organizerRoute } from '../shared/organizer.js';
import { addAgentIdeas } from './generate.js';
import { pickGaps, themeCoverage } from './gaps.js';

export const agentsRouter = Router();

organizerRoute(agentsRouter, 'post', '/campaigns/:id/agents', async (req, res, campaign) => {
  if (campaign.status === 'winner_selected') throw new HttpError(409, 'A winner was already picked, so no new ideas can be added.');
  const requested = Number.parseInt(bodyOf(req).count ?? 10, 10);
  const count = Number.isInteger(requested) ? Math.min(10, Math.max(1, requested)) : 10;

  const result = await addAgentIdeas(campaign, count);
  if (!result.added.length && result.failed.length) {
    throw new HttpError(502, `The AI agents couldn’t write ideas right now (${result.failed[0].error}). Nothing was added.`);
  }
  const names = result.added.length ? `${result.added.length} AI ideas added.` : 'This campaign has the most AI ideas it can get.';
  const made = result.made ? ` ${result.made} new AI ${result.made === 1 ? 'person was' : 'people were'} made for it.` : '';
  const problems = result.failed.length ? ` ${result.failed.length} failed: press again.` : '';
  res.json({ ...result, message: names + made + problems, submissions: await rankedSubmissions(campaign.id) });
});

// POST /api/campaigns/:id/agents/fill-gaps  { "count"?: 1-8 }
// AI people write only for the kinds of idea no person has tried yet.
organizerRoute(agentsRouter, 'post', '/campaigns/:id/agents/fill-gaps', async (req, res, campaign) => {
  if (campaign.status === 'winner_selected') throw new HttpError(409, 'Undo the winner first. Then you can add ideas.');
  const count = Math.min(8, Math.max(1, Number.parseInt(bodyOf(req).count ?? 4, 10) || 4));
  const coverage = await themeCoverage(campaign.id);
  const gaps = pickGaps(coverage, count);
  const empty = coverage.filter((t) => t.people === 0).map((t) => t.label);
  const result = await addAgentIdeas(campaign, count, gaps);
  if (!result.added.length && result.failed.length) {
    throw new HttpError(502, `The AI couldn’t fill the gaps right now (${result.failed[0].error}). Nothing was added.`);
  }
  const targets = [...new Set(gaps.slice(0, result.added.length).map((g) => g.label))];
  const message = empty.length
    ? `${result.added.length} AI ideas for what people missed: ${targets.join(', ')}.`
    : `People covered every kind, so ${result.added.length} AI ideas went to the thinnest: ${targets.join(', ')}.`;
  res.json({ ...result, gaps: empty, message, submissions: await rankedSubmissions(campaign.id) });
});
