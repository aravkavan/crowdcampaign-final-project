// "Fill the gaps": find the kinds of idea the PEOPLE in a campaign haven't tried, and send AI
// people only there. The AI then adds what the crowd is missing instead of more of the same.
import { query } from '../../db.js';
import { THEMES, tagThemes } from '../themes/themes.js';

// Each theme with how many ideas people (and AI) gave in it. A gap = no idea from a person.
export async function themeCoverage(campaignId) {
  await tagThemes(campaignId);
  const { rows } = await query(
    `SELECT s.theme,
            count(*) FILTER (WHERE u.agent_profile IS NULL)::int AS people,
            count(*) FILTER (WHERE u.agent_profile IS NOT NULL)::int AS ai
       FROM submissions s JOIN users u ON u.id = s.author_id
       LEFT JOIN safety_checks sc ON sc.submission_id = s.id
      WHERE s.campaign_id = $1 AND coalesce(sc.status, 'pass') <> 'block'
      GROUP BY s.theme`,
    [campaignId],
  );
  return THEMES.map((t) => {
    const row = rows.find((r) => r.theme === t.key);
    return { key: t.key, label: t.label, hint: t.hint, people: row?.people ?? 0, ai: row?.ai ?? 0 };
  });
}

// Up to `count` targets, emptiest first: themes no person tried (fewest AI ideas first),
// then, if people covered everything, the thinnest themes.
export function pickGaps(coverage, count) {
  const covered = coverage.filter((t) => t.people > 0).map((t) => t.label);
  const order = [...coverage].sort((a, b) => (a.people > 0) - (b.people > 0) || a.ai - b.ai || a.people - b.people);
  const empty = order.filter((t) => t.people === 0);
  const pool = empty.length ? empty : order.slice(0, 3);
  return Array.from({ length: count }, (_, n) => ({ ...pool[n % pool.length], covered }));
}
