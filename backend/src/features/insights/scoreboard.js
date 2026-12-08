// GET /api/scoreboard: who gives the ideas that make it. People ranked by wins, then Top 10
// places, then ideas; AI people in their own table. Counts only, never idea text.
import { Router } from 'express';
import { requireAuth } from '../../auth/requireAuth.js';
import { query } from '../../db.js';
import { rankedSubmissions } from '../../services/submissions.js';

export const scoreboardRouter = Router();

scoreboardRouter.get('/scoreboard', requireAuth, async (req, res) => {
  const { rows: campaigns } = await query('SELECT id FROM campaigns ORDER BY created_at DESC LIMIT 100');
  const people = new Map();
  const ai = new Map();
  for (const c of campaigns) {
    for (const i of await rankedSubmissions(c.id)) {
      if (i.author.merge) continue;
      const key = i.author.agent ? `${i.author.agent.name}|${i.author.agent.city}` : i.author.username;
      const board = i.author.agent ? ai : people;
      if (!board.has(key)) {
        board.set(key, {
          name: i.author.agent ? i.author.agent.name : i.author.username,
          detail: i.author.agent ? `${i.author.agent.age}, ${i.author.agent.city}` : null,
          ideas: 0, top10: 0, wins: 0, scores: [],
        });
      }
      const row = board.get(key);
      row.ideas += 1;
      if (i.shortlisted) row.top10 += 1;
      if (i.is_winner) row.wins += 1;
      if (i.evaluation) row.scores.push(i.evaluation.overall);
    }
  }
  const finish = (map, limit) =>
    [...map.values()]
      .map(({ scores, ...r }) => ({ ...r, average: scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : null }))
      .sort((a, b) => b.wins - a.wins || b.top10 - a.top10 || (b.average ?? 0) - (a.average ?? 0) || b.ideas - a.ideas)
      .slice(0, limit);
  res.json({ people: finish(people, 25), ai: finish(ai, 10), campaigns: campaigns.length });
});
