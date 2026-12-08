// Asks each picked agent for one idea (separate calls, a few at a time) and saves them.
// When the campaign has used every agent there is, the AI first invents new ones,
// so the crowd keeps growing (up to MAX_AGENTS_PER_CAMPAIGN per campaign).
import { aiAvailable, aiMethod, askJson } from '../../ai/ask.js';
import { config } from '../../config.js';
import { mapLimit } from '../shared/text.js';
import { inventPeople } from './invent.js';
import { offlineAgentIdea } from './offline.js';
import { MAX_AGENTS_PER_CAMPAIGN } from './personas.js';
import { pickAgents } from './pick.js';
import { agentPool } from './pool.js';
import { AGENT_SYSTEM, agentPrompt, parseAgentIdea } from './prompt.js';
import { ensureAgentUser, saveAgentIdea, usedAgentKeys } from './store.js';

async function oneIdea(persona, campaign, index, gap) {
  if (!aiAvailable()) {
    const idea = offlineAgentIdea(persona, campaign, index);
    if (gap) idea.title = `${gap.label}: ${idea.title}`.slice(0, 120); // labelled sample, not AI
    return { idea, origin: 'agent:offline' };
  }
  // A higher temperature keeps agents from sounding alike.
  const reply = await askJson({ system: AGENT_SYSTEM, prompt: agentPrompt(persona, campaign, gap), temperature: 1.0 });
  const idea = parseAgentIdea(reply);
  if (!idea) throw new Error('the AI reply had no usable idea');
  return { idea, origin: `agent:${aiMethod()}` };
}

// Returns { added: [names], failed: [{ name, error }], made: number of new agents, left }.
// `left` = how many more AI ideas this campaign can still get (new agents are made as needed).
// `gaps` (optional, from "Fill the gaps"): one gap per agent, in order; each idea is saved with
// that gap as its theme.
export async function addAgentIdeas(campaign, count, gaps = null) {
  const used = await usedAgentKeys(campaign.id);
  const room = Math.max(0, MAX_AGENTS_PER_CAMPAIGN - used.size);
  const wanted = Math.min(count, room);
  let pool = await agentPool();
  let chosen = pickAgents(campaign.context, used, wanted, pool);

  // Not enough unused agents: invent the rest, save them, and use them right away.
  let made = 0;
  const failed = [];
  if (chosen.length < wanted) {
    try {
      const people = await inventPeople(campaign, pool, wanted - chosen.length);
      for (const person of people) {
        if (await ensureAgentUser(person)) {
          chosen.push(person);
          made += 1;
        }
      }
      pool = [...pool, ...people];
    } catch (err) {
      failed.push({ name: 'new agents', error: `couldn’t make new agents (${err.message})` });
    }
  }

  const added = [];
  await mapLimit(chosen, config.agents.parallel, async (persona, index) => {
    try {
      const userId = await ensureAgentUser(persona);
      if (!userId) return;
      const gap = gaps ? gaps[index % gaps.length] : null;
      const { idea, origin } = await oneIdea(persona, campaign, used.size + index, gap);
      if (await saveAgentIdea(campaign.id, userId, idea, origin, gap?.key ?? null)) added.push(persona.name);
    } catch (err) {
      failed.push({ name: persona.name, error: err.message });
    }
  });

  const left = Math.max(0, MAX_AGENTS_PER_CAMPAIGN - used.size - added.length);
  return { added, failed, made, left };
}
