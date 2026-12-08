// Claude, via Anthropic's Messages API.
import { config } from '../../config.js';
import { pace } from './pace.js';
import { record } from './recorder.js';
import { AiError, postJson } from './request.js';

export async function askClaude({ system, prompt, temperature }) {
  await pace(); // stay under the free tier's requests-per-minute cap
  const started = Date.now();
  try {
    const text = await askClaudeOnce({ system, prompt, temperature });
    record({ provider: 'claude', model: config.ai.anthropicModel, system, prompt, reply: text, ms: Date.now() - started });
    return text;
  } catch (err) {
    record({ provider: 'claude', model: config.ai.anthropicModel, system, prompt, error: err.message, ms: Date.now() - started });
    throw err;
  }
}

async function askClaudeOnce({ system, prompt, temperature }) {
  const data = await postJson(
    'Claude',
    'https://api.anthropic.com/v1/messages',
    { 'x-api-key': config.ai.anthropicKey, 'anthropic-version': '2023-06-01' },
    {
      model: config.ai.anthropicModel,
      max_tokens: 2000,
      system,
      messages: [{ role: 'user', content: prompt }],
      ...(temperature === undefined ? {} : { temperature }),
    },
  );
  const text = (data?.content ?? [])
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('');
  if (!text.trim()) throw new AiError('Claude returned an empty reply');
  return text;
}
