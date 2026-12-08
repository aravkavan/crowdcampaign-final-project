// Optional "about you" for people (never required, shown only as totals in campaign stats):
//   GET /api/me/profile   -> { age_group, country }
//   PUT /api/me/profile   { age_group: one of AGE_GROUPS or null, country: text or null }
// Kept apart from /api/users/:id so the A1 user record keeps exactly its fields.
import { Router } from 'express';
import { requireAuth } from '../../auth/requireAuth.js';
import { query } from '../../db.js';
import { HttpError, bodyOf } from '../../lib/http.js';
import { AGE_GROUPS } from '../insights/build.js';

export const profileRouter = Router();

profileRouter.get('/me/profile', requireAuth, async (req, res) => {
  const { rows } = await query('SELECT age_group, country FROM users WHERE id = $1', [req.user.id]);
  res.json({ age_group: rows[0]?.age_group ?? null, country: rows[0]?.country ?? null, age_groups: AGE_GROUPS });
});

profileRouter.put('/me/profile', requireAuth, async (req, res) => {
  const body = bodyOf(req);
  const age = body.age_group === null || body.age_group === '' || body.age_group === undefined ? null : String(body.age_group);
  if (age !== null && !AGE_GROUPS.includes(age)) throw new HttpError(400, `Age group must be one of ${AGE_GROUPS.join(', ')}, or empty.`);
  const raw = body.country === null || body.country === undefined ? '' : String(body.country).trim();
  if (raw.length > 56 || /[<>{}]/.test(raw)) throw new HttpError(400, 'Country must be a plain name of at most 56 characters.');
  await query('UPDATE users SET age_group = $1, country = $2 WHERE id = $3', [age, raw || null, req.user.id]);
  res.json({ age_group: age, country: raw || null, age_groups: AGE_GROUPS });
});
