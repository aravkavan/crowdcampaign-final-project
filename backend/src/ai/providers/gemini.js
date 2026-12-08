// Gemini, via Google's OpenAI-compatible endpoint (a stable, widely used request shape).
import { config } from '../../config.js';
import { pace } from './pace.js';
import { record } from './recorder.js';
import { AiError, postJson } from './request.js';

export async function askGemini({ system, prompt, temperature }) {
  await pace(); // stay under the free tier's requests-per-minute cap
  const started = Date.now();
  try {
    const text = await askGeminiOnce({ system, prompt, temperature });
    record({ provider: 'gemini', model: config.ai.geminiModel, system, prompt, reply: text, ms: Date.now() - started });
    return text;
  } catch (err) {
    record({ provider: 'gemini', model: config.ai.geminiModel, system, prompt, error: err.message, ms: Date.now() - started });
    throw err;
  }
}

async function askGeminiOnce({ system, prompt, temperature }) {
  const data = await postJson(
    'Gemini',
    config.ai.geminiUrl,
    { authorization: `Bearer ${config.ai.geminiKey}` },
    {
      model: config.ai.geminiModel,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: prompt },
      ],
      ...(temperature === undefined ? {} : { temperature }),
    },
  );
  const content = data?.choices?.[0]?.message?.content;
  const text = Array.isArray(content) ? content.map((part) => part?.text ?? '').join('') : String(content ?? '');
  if (!text.trim()) throw new AiError('Gemini returned an empty reply');
  return text;
}
