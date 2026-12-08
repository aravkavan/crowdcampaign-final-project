// Brand card route (organizer only). The organizer types the card (or fills it with the
// Shuffle button in the browser, which picks from safe lists); no AI writes it, so nothing
// about the brand is made up.
//   PUT  /api/campaigns/:id/brand-card        { ...card } -> save the organizer's card
import { Router } from 'express';
import { query } from '../../db.js';
import { HttpError, bodyOf } from '../../lib/http.js';
import { organizerRoute } from '../shared/organizer.js';
import { cleanBrandCard, isEmptyBrandCard } from './card.js';

export const brandRouter = Router();

async function save(campaignId, card) {
  await query('UPDATE campaigns SET brand_card = $1 WHERE id = $2', [JSON.stringify(card), campaignId]);
}

organizerRoute(brandRouter, 'put', '/campaigns/:id/brand-card', async (req, res, campaign) => {
  const card = cleanBrandCard(bodyOf(req));
  if (isEmptyBrandCard(card)) throw new HttpError(400, 'Fill in at least one part of the brand card.');
  await save(campaign.id, card);
  res.json({ brand_card: card });
});
