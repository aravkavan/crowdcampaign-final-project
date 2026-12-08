// Trend finder (organizer or admin):
//   POST /api/campaigns/:id/trends              find the top 5 trends (Join / Flip / Stay away), saved
//   POST /api/campaigns/:id/trends/:n/use       use trend n (0-4) as the campaign's moment
import { Router } from 'express';
import { query } from '../../db.js';
import { HttpError } from '../../lib/http.js';
import { campaignDetail } from '../../routes/campaigns.js';
import { cleanContext } from '../context/card.js';
import { organizerRoute } from '../shared/organizer.js';
import { findTrends } from './find.js';

export const trendsRouter = Router();

organizerRoute(trendsRouter, 'post', '/campaigns/:id/trends', async (req, res, campaign) => {
  let trends;
  try {
    trends = await findTrends(campaign);
  } catch (err) {
    throw new HttpError(502, `The AI couldn’t find trends right now (${err.message}). Nothing was changed.`);
  }
  await query('UPDATE campaigns SET trends = $1 WHERE id = $2', [JSON.stringify(trends), campaign.id]);
  res.json(await campaignDetail(campaign.id, req.user));
});

organizerRoute(trendsRouter, 'post', '/campaigns/:id/trends/:n/use', async (req, res, campaign) => {
  const n = Number.parseInt(req.params.n, 10);
  const trend = campaign.trends?.items?.[n];
  if (!trend) throw new HttpError(404, 'That trend isn’t on the list. Press “Find trends” again.');
  if (trend.label === 'avoid') throw new HttpError(409, 'That one is a “Stay away” trend, so it can’t be the moment.');

  const before = campaign.context ?? {};
  const moment = trend.label === 'flip' ? `${trend.title} (our twist: ${trend.how})` : `${trend.title}: ${trend.line}`;
  const context = cleanContext({ ...before, moment });
  // A person chose it, so the moment now counts as typed by a person: "Try another" won't change it.
  context.ai_fields = (Array.isArray(before.ai_fields) ? before.ai_fields : []).filter((key) => key !== 'moment' && context[key]);
  await query('UPDATE campaigns SET context = $1 WHERE id = $2', [JSON.stringify(context), campaign.id]);
  res.json(await campaignDetail(campaign.id, req.user));
});
