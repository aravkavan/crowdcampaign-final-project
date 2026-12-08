// GET /api/results -> the experiment headlines (from experiments/results), the top-6 test gain + live app numbers.
// Any logged-in user can see it: it shows only counts and titles, never anyone's private data.
import { Router } from 'express';
import { requireAuth } from '../../auth/requireAuth.js';
import { honestGain } from '../insights/gain.js';
import { experimentResults } from './experiments.js';
import { platformResults } from './platform.js';

export const resultsRouter = Router();

resultsRouter.get('/results', requireAuth, async (req, res) => {
  const [experiments, platform, gain] = await Promise.all([experimentResults(), platformResults(req.user), honestGain(6)]);
  // top_gain: the measured gain from testing the top 6 ideas on half the readers (iteration 4).
  res.json({ experiments, platform, top_gain: gain.test });
});
