// The poster studio (organizer or admin, after a winner):
//   GET  /api/campaigns/:id/poster            the saved design, or a starter one
//   POST /api/campaigns/:id/poster/suggest    AI suggests colours, font and words (saved)
//   PUT  /api/campaigns/:id/poster            save a design { template, size, font, colors, copy, art_id }
// The words are safety-checked like ideas: blocked words are refused, flagged ones are saved with a note.
import { Router } from 'express';
import { query } from '../../db.js';
import { HttpError, bodyOf } from '../../lib/http.js';
import { organizerRoute } from '../shared/organizer.js';
import { finalText } from '../final/check.js';
import { winnerRow } from '../final/routes.js';
import { FONTS, SIZES, TEMPLATES, checkCopy, cleanDesign, starterDesign, suggestDesign } from './design.js';

export const posterRouter = Router();

async function winnerText(campaign) {
  const row = await winnerRow(campaign); // 409 "Pick a winner first." when there is none
  return finalText(row);
}

const options = { templates: TEMPLATES, sizes: SIZES, fonts: FONTS };

async function save(campaign, design) {
  await query('UPDATE campaigns SET poster = $1 WHERE id = $2', [JSON.stringify(design), campaign.id]);
  return design;
}

organizerRoute(posterRouter, 'get', '/campaigns/:id/poster', async (req, res, campaign) => {
  const winner = await winnerText(campaign);
  res.json({ design: campaign.poster ?? starterDesign(campaign, winner), saved: Boolean(campaign.poster), ...options });
});

// The picture must belong to this campaign (a stale or foreign id is refused).
async function checkArt(campaign, artId) {
  if (!artId) return;
  const { rows } = await query('SELECT 1 FROM idea_images WHERE id = $1 AND campaign_id = $2', [artId, campaign.id]);
  if (!rows[0]) throw new HttpError(404, 'That picture isn’t part of this campaign.');
}

organizerRoute(posterRouter, 'post', '/campaigns/:id/poster/suggest', async (req, res, campaign) => {
  const winner = await winnerText(campaign);
  // Layout, size and picture stay as the person has them (even unsaved); the AI changes the rest.
  const body = bodyOf(req);
  const saved = campaign.poster ?? starterDesign(campaign, winner);
  const base = cleanDesign({ ...saved, template: body.template, size: body.size, art_id: body.art_id === undefined ? saved.art_id : body.art_id }, saved);
  await checkArt(campaign, base.art_id);
  let design;
  try {
    design = await suggestDesign(campaign, winner, base);
  } catch (err) {
    throw new HttpError(502, `The AI couldn’t suggest a design right now (${err.message}). Nothing was changed.`);
  }
  design.warnings = checkCopy(design, campaign.brand_card).reasons.map((r) => r.why);
  await save(campaign, design);
  const note = design.method === 'starter' ? ' (no AI key: a starter design)' : '';
  res.json({ design, saved: true, message: `New colours, font and words${note}.`, ...options });
});

organizerRoute(posterRouter, 'put', '/campaigns/:id/poster', async (req, res, campaign) => {
  const winner = await winnerText(campaign);
  const base = campaign.poster ?? starterDesign(campaign, winner);
  const design = cleanDesign({ ...bodyOf(req), method: 'person' }, base);
  if (!design.copy.headline) throw new HttpError(400, 'The poster needs a headline.');
  await checkArt(campaign, design.art_id);
  const check = checkCopy(design, campaign.brand_card);
  if (check.status === 'block') {
    throw new HttpError(400, `The poster’s words can’t be used: ${check.reasons.find((r) => r.level === 'block')?.why ?? 'a safety rule'}.`);
  }
  design.warnings = check.reasons.map((r) => r.why);
  res.json({ design: await save(campaign, design), saved: true, ...options });
});
