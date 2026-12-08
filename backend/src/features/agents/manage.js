// The "AI people" page: see every AI person, add your own, edit, retire or bring back, delete
// unused ones, and let the AI make more.
//   GET    /api/agents                    everyone (any logged-in user)
//   POST   /api/agents                    add one   { name, age, city, country, job, voice, languages, tags }
//   POST   /api/agents/invent             the AI makes 1-8 more { count?, about? }
//   PUT    /api/agents/:key               edit (whoever added it, or the grader account)
//   POST   /api/agents/:key/retire        { retired: true | false } (same people)
//   DELETE /api/agents/:key               only one that never gave an idea (same people)
// Built-in people and ones the AI made for a campaign can be changed by the grader account only.
// Every text field is checked like an idea (no real famous people) and is escaped in prompts.
import { Router } from 'express';
import crypto from 'node:crypto';
import { requireAuth } from '../../auth/requireAuth.js';
import { query } from '../../db.js';
import { HttpError, bodyOf } from '../../lib/http.js';
import { checkText } from '../safety/check.js';
import { isAdmin } from '../shared/admin.js';
import { clip, clipList, plain } from '../shared/text.js';
import { inventPeople } from './invent.js';
import { agentDetails, agentProfile, personaFromProfile } from './personas.js';
import { allAgents } from './pool.js';
import { ensureAgentUser } from './store.js';

export const personasRouter = Router();

const MAX_PER_PERSON = 40; // AI people one account can add (by hand or with the AI)
const KEY = /^[a-z0-9-]{1,40}$/;
const NAME = /^\p{L}[\p{L}'-]{1,29}$/u;

const mayEdit = (user, profile) => isAdmin(user) || (Boolean(profile.created_by) && profile.created_by === user.id);

function shape(row, user) {
  return {
    ...agentDetails(row.profile),
    ideas: row.ideas,
    can_edit: mayEdit(user, row.profile),
    yours: row.profile.created_by === user.id,
    edited: row.profile.edited === true,
  };
}

// Never trust input: known lengths, adults only, a made-up first name, nothing famous.
export function cleanInput(raw) {
  const text = (value, max) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
  const person = {
    name: text(raw?.name, 30),
    age: Number.parseInt(raw?.age, 10),
    city: text(raw?.city, 60),
    country: text(raw?.country, 60),
    job: text(raw?.job, 80),
    voice: text(raw?.voice, 160),
    languages: text(raw?.languages, 80),
    tags: clipList(typeof raw?.tags === 'string' ? raw.tags.split(/[,;\n]/) : raw?.tags, 5, 24).map((t) => t.toLowerCase()),
  };
  if (!NAME.test(person.name)) throw new HttpError(400, 'Give a made-up first name: one word, letters only (2 to 30).');
  if (!Number.isInteger(person.age) || person.age < 18 || person.age > 85) throw new HttpError(400, 'Age must be 18 to 85: AI people are adults.');
  if (!person.city) throw new HttpError(400, 'Say which city they live in.');
  if (!person.job) throw new HttpError(400, 'Say what they do (their job).');
  const all = `${person.name} ${person.city} ${person.country} ${person.job} ${person.voice} ${person.languages} ${person.tags.join(' ')}`;
  if (/[<>{}]/.test(all)) throw new HttpError(400, 'Please leave out < > { } characters.');
  const check = checkText(all);
  if (check.status === 'block') {
    throw new HttpError(400, `This AI person can’t be used: ${check.reasons.find((r) => r.level === 'block')?.why ?? 'a safety rule'}.`);
  }
  return person;
}

async function findRow(key) {
  if (!KEY.test(String(key))) throw new HttpError(404, 'That AI person doesn’t exist.');
  const row = (await allAgents()).find((r) => r.profile.key === key);
  if (!row) throw new HttpError(404, 'That AI person doesn’t exist.');
  return row;
}

async function editable(req) {
  const row = await findRow(req.params.key);
  if (!mayEdit(req.user, row.profile)) {
    throw new HttpError(403, row.profile.created_by ? 'Only the person who added this AI person (or the grader) can change it.' : 'Built-in AI people can be changed by the grader account only.');
  }
  return row;
}

async function save(id, profile) {
  await query('UPDATE users SET agent_profile = $1 WHERE id = $2', [JSON.stringify({ ...profile, kind: 'ai-agent' }), id]);
}

function sameAs(rows, person, exceptKey = null) {
  return rows.find((r) => r.profile.key !== exceptKey && plain(r.profile.name) === plain(person.name) && plain(r.profile.city) === plain(person.city));
}

async function addedBy(user) {
  const { rows } = await query(`SELECT count(*)::int AS n FROM users WHERE agent_profile->>'created_by' = $1`, [user.id]);
  return rows[0].n;
}

const listOf = async (user) => (await allAgents()).map((row) => shape(row, user));

personasRouter.get('/agents', requireAuth, async (req, res) => {
  res.json({ agents: await listOf(req.user), can_edit_builtin: isAdmin(req.user), left: Math.max(0, MAX_PER_PERSON - (await addedBy(req.user))) });
});

personasRouter.post('/agents', requireAuth, async (req, res) => {
  const person = cleanInput(bodyOf(req));
  if ((await addedBy(req.user)) >= MAX_PER_PERSON) throw new HttpError(409, `You can add up to ${MAX_PER_PERSON} AI people.`);
  if (sameAs(await allAgents(), person)) throw new HttpError(409, `There is already an AI person called ${person.name} in ${person.city}.`);
  const slug = plain(person.name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 20) || 'person';
  const key = `p-${slug}-${crypto.randomBytes(3).toString('hex')}`;
  if (!(await ensureAgentUser({ ...person, key, made: 'person', created_by: req.user.id }))) throw new HttpError(409, 'That name is taken. Try another.');
  res.status(201).json({ key, message: `${person.name} joined the AI people.`, agents: await listOf(req.user) });
});

personasRouter.post('/agents/invent', requireAuth, async (req, res) => {
  const body = bodyOf(req);
  const count = Math.min(8, Math.max(1, Number.parseInt(body.count ?? 4, 10) || 4));
  const about = String(body.about ?? '').replace(/\s+/g, ' ').trim().slice(0, 200);
  const left = MAX_PER_PERSON - (await addedBy(req.user));
  if (left <= 0) throw new HttpError(409, `You can add up to ${MAX_PER_PERSON} AI people.`);
  const rows = await allAgents();
  // The AI sees a short "who for" note as the campaign it is making people for.
  const forWhom = { brand: 'CrowdCampaign', title: about || 'A varied crowd for any brand', context: about ? { audience: about } : {} };
  let people;
  try {
    people = await inventPeople(forWhom, rows.map((r) => personaFromProfile(r.profile)), Math.min(count, left));
  } catch (err) {
    throw new HttpError(502, `The AI couldn’t make new people right now (${err.message}). Nothing was added.`);
  }
  const added = [];
  for (const person of people) {
    if (await ensureAgentUser({ ...person, created_by: req.user.id })) added.push(person.name);
  }
  const offline = people.some((p) => p.method === 'offline') ? ' (no AI key: sample people)' : '';
  res.status(201).json({ added, message: added.length ? `Made ${added.length} new AI people${offline}: ${added.join(', ')}.` : 'No new people this time. Try again.', agents: await listOf(req.user) });
});

personasRouter.put('/agents/:key', requireAuth, async (req, res) => {
  const row = await editable(req);
  const person = cleanInput(bodyOf(req));
  if (sameAs(await allAgents(), person, row.profile.key)) throw new HttpError(409, `There is already an AI person called ${person.name} in ${person.city}.`);
  const kept = personaFromProfile(row.profile);
  const profile = { ...agentProfile({ ...kept, ...person, key: row.profile.key }), edited: true, edited_at: new Date().toISOString() };
  if (row.profile.created_by) profile.created_by = row.profile.created_by;
  await save(row.id, profile);
  res.json({ message: `Saved ${person.name}. New ideas and audience tests use the new version.`, agents: await listOf(req.user) });
});

personasRouter.post('/agents/:key/retire', requireAuth, async (req, res) => {
  const row = await editable(req);
  const retired = bodyOf(req).retired !== false;
  const profile = { ...row.profile };
  if (retired) profile.retired = true;
  else delete profile.retired;
  await save(row.id, profile);
  const name = row.profile.name;
  res.json({ message: retired ? `${name} is retired: their old ideas stay, but they won’t be picked again.` : `${name} is back in the crowd.`, agents: await listOf(req.user) });
});

personasRouter.delete('/agents/:key', requireAuth, async (req, res) => {
  const row = await editable(req);
  if (agentDetails(row.profile).made === 'builtin') throw new HttpError(409, 'Built-in AI people can’t be deleted. Retire them instead.');
  if (row.ideas > 0) throw new HttpError(409, `${row.profile.name} already gave ideas, so they can only be retired.`);
  await query('DELETE FROM users WHERE id = $1 AND agent_profile IS NOT NULL', [row.id]);
  res.json({ message: `Deleted ${row.profile.name}.`, agents: await listOf(req.user) });
});
