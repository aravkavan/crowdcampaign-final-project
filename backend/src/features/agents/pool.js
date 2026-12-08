// Every AI person the app can use. All of them are saved as agent accounts (they can't log in):
// the 24 built-in ones (copied from personas.js on first use, so they can be edited), the ones
// the AI made when a campaign ran out, and the ones people added on the AI people page.
// Retired AI people keep their old ideas but are never picked again.
import { query } from '../../db.js';
import { PERSONAS, personaFromProfile } from './personas.js';
import { ensureAgentUser } from './store.js';

let builtinsSaved = null;

// Saves any built-in person not saved yet. An edited one keeps its edits (see ensureAgentUser).
export function saveBuiltins() {
  builtinsSaved ??= (async () => {
    for (const persona of PERSONAS) await ensureAgentUser(persona);
  })().catch((err) => {
    builtinsSaved = null; // try again next time
    throw err;
  });
  return builtinsSaved;
}

const ORDER = new Map(PERSONAS.map((p, i) => [p.key, i]));

// All AI people with how many ideas each gave, built-in ones first (in their usual order).
export async function allAgents() {
  await saveBuiltins();
  const { rows } = await query(
    `SELECT u.id, u.agent_profile AS p, u.created_at,
            (SELECT count(*)::int FROM submissions s WHERE s.author_id = u.id) AS ideas
       FROM users u
      WHERE u.agent_profile IS NOT NULL AND coalesce(u.agent_profile->>'kind', '') <> 'merge'
      ORDER BY u.created_at, u.id`,
  );
  return rows
    .filter((row) => row.p?.key)
    .map((row) => ({ id: row.id, profile: row.p, ideas: row.ideas, created_at: row.created_at }))
    .sort((a, b) => (ORDER.get(a.profile.key) ?? 1e6) - (ORDER.get(b.profile.key) ?? 1e6));
}

// The AI people who can be picked to write ideas or react as the audience (not retired).
export async function agentPool() {
  return (await allAgents()).map((row) => personaFromProfile(row.profile)).filter((p) => !p.retired);
}
