// Campaign stats (organizer or admin, like the ideas themselves):
//   GET /api/campaigns/:id/insights     everything the Insights tab draws (live, every time)
//   GET /api/campaigns/:id/export.csv   the ideas and their stats as a CSV download
import { Router } from 'express';
import { query } from '../../db.js';
import { rankedSubmissions } from '../../services/submissions.js';
import { organizerRoute } from '../shared/organizer.js';
import { tagThemes } from '../themes/themes.js';
import { buildInsights } from './build.js';
import { ideasCsv } from './csv.js';

export const insightsRouter = Router();

organizerRoute(insightsRouter, 'get', '/campaigns/:id/insights', async (req, res, campaign) => {
  res.json(await buildInsights(campaign));
});

organizerRoute(insightsRouter, 'get', '/campaigns/:id/export.csv', async (req, res, campaign) => {
  await tagThemes(campaign.id);
  const ideas = await rankedSubmissions(campaign.id);
  const { rows } = await query(
    'SELECT id, age_group, country FROM users WHERE id IN (SELECT author_id FROM submissions WHERE campaign_id = $1)',
    [campaign.id],
  );
  const name = `${campaign.brand}-${campaign.title}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'campaign';
  res.set('Content-Type', 'text/csv; charset=utf-8');
  res.set('Content-Disposition', `attachment; filename="${name}-ideas.csv"`);
  res.send(ideasCsv(ideas, new Map(rows.map((r) => [r.id, r]))));
});
