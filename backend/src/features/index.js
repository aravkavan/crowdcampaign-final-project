// All the new feature routes in one place. app.js mounts this under /api.
import { Router } from 'express';
import { agentsRouter } from './agents/routes.js';
import { personasRouter } from './agents/manage.js';
import { audienceRouter } from './audience/routes.js';
import { finalRouter } from './final/routes.js';
import { mergeRouter } from './merge/routes.js';
import { resultsRouter } from './results/routes.js';
import { trendsRouter } from './trends/routes.js';
import { insightsRouter } from './insights/routes.js';
import { scoreboardRouter } from './insights/scoreboard.js';
import { posterRouter } from './poster/routes.js';
import { profileRouter } from './profile/routes.js';
import { runnerRouter } from './results/runner.js';
import { brandRouter } from './brand/routes.js';
import { contextRouter } from './context/routes.js';
import { editRouter } from './edit/routes.js';
import { factorsRouter } from './factors/routes.js';
import { imagesRouter } from './images/routes.js';
import { imageMakerLabel, imageMakerReady } from './images/cloudflare.js';
import { requireAuth } from '../auth/requireAuth.js';

export const featuresRouter = Router();

// What is switched on, so the UI can label things honestly.
featuresRouter.get('/features/status', requireAuth, (req, res) => {
  res.json({ images: { real: imageMakerReady(), label: imageMakerLabel() } });
});

featuresRouter.use(brandRouter);
featuresRouter.use(contextRouter);
featuresRouter.use(agentsRouter);
featuresRouter.use(personasRouter);
featuresRouter.use(imagesRouter);
featuresRouter.use(editRouter);
featuresRouter.use(factorsRouter);
featuresRouter.use(trendsRouter);
featuresRouter.use(audienceRouter);
featuresRouter.use(mergeRouter);
featuresRouter.use(finalRouter);
featuresRouter.use(resultsRouter);
featuresRouter.use(insightsRouter);
featuresRouter.use(scoreboardRouter);
featuresRouter.use(posterRouter);
featuresRouter.use(profileRouter);
featuresRouter.use(runnerRouter);
