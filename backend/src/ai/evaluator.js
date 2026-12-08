// The AI layer's single entry point. The rest of the app only calls describeJudge()
// and evaluateIdeas(); swapping providers never touches routes or the database.
import { config } from '../config.js';
import { offlineSummary, scoreFactorsOffline } from './offline.js';
import { buildPrompt, parseScores, SYSTEM_PROMPT } from './prompt.js';
import { askClaude } from './providers/anthropic.js';
import { askGemini } from './providers/gemini.js';

const BATCH_SIZE = 8; // ideas per AI request: fewer requests, gentler on rate limits

// Which judge is active. AI_PROVIDER=auto (the default) uses Gemini's free tier when its key
// is set, a Claude key only if there is no Gemini key (Claude is paid and never needed), and
// otherwise the offline estimate, which is always labelled "not AI".
export function describeJudge() {
  const { provider, anthropicKey, anthropicModel, geminiKey, geminiModel } = config.ai;
  const allowed = (name) => provider === 'auto' || provider === name;
  if (allowed('gemini') && geminiKey) {
    return { provider: 'gemini', model: geminiModel, is_ai: true, label: `Gemini (${geminiModel})` };
  }
  if (allowed('anthropic') && anthropicKey) {
    return { provider: 'anthropic', model: anthropicModel, is_ai: true, label: `Claude (${anthropicModel})` };
  }
  return offlineJudge(provider === 'offline' ? 'offline mode' : 'no AI key set');
}

// The keyword heuristic: no AI calls, so it always works (for example when the free AI's daily
// limit is used up). The organizer can also choose it with the "Offline" button.
export function offlineJudge(why = 'chosen by the organizer') {
  return { provider: 'offline', model: 'keyword heuristic', is_ai: false, label: `Offline estimate, not AI (${why})` };
}

// Overall = the average of the brand factor scores (the only things ideas are scored on).
function finalize(submissionId, scores, method, factorNames = []) {
  const factorScores = factorNames
    .map((name, n) => ({ name, score: scores.factors?.[n] ?? null }))
    .filter((f) => f.score !== null);
  const overall = factorScores.length ? factorScores.reduce((sum, f) => sum + f.score, 0) / factorScores.length : 0;
  return {
    submission_id: submissionId,
    summary: scores.summary,
    factor_scores: factorScores,
    overall: Math.round(overall * 100) / 100,
    method,
  };
}

// One retry for brief hiccups (rate limit, overload, network blip). Timeouts are not
// retried: the organizer is waiting in the browser, and a second 45-second wait helps nobody.
async function withRetry(task, attempts = 2) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await task();
    } catch (err) {
      if (!err.retryable || attempt >= attempts) throw err;
      await new Promise((resolve) => setTimeout(resolve, Math.min(err.retryAfterMs ?? 2000, 10_000)));
    }
  }
}

// A fresh random order, so no idea always sits first (LLM judges favour what they read first).
function shuffled(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const mean = (values) => values.reduce((sum, n) => sum + n, 0) / values.length;

// Several runs of the same idea -> one score. Factor scores are averaged (and rounded, they are
// whole numbers); `spread` is how far apart the runs' overall scores were (0 = full agreement).
function combine(submissionId, runScores, method, factorNames) {
  const factors = factorNames.map((_, n) => {
    const values = runScores.map((p) => p.factors?.[n]).filter((v) => v !== null && v !== undefined);
    return values.length ? Math.round(mean(values)) : null;
  });
  const merged = { factors, summary: runScores[0].summary };
  // The overall stays "the average of the scores shown", so anyone can check it by hand.
  const result = finalize(submissionId, merged, method, factorNames);
  const overalls = runScores.map((p) => finalize(submissionId, p, method, factorNames).overall);
  result.runs = runScores.length;
  result.spread = runScores.length > 1 ? Math.round((Math.max(...overalls) - Math.min(...overalls)) * 100) / 100 : null;
  return result;
}

// Scores ideas. Never throws because of the AI: a failed batch is reported in
// `failures`, and every idea that did get scored is kept.
// With an AI judge each idea is scored config.judge.runs times, each run in a new random
// order and new batches, and the runs are averaged (see combine above).
export async function evaluateIdeas(campaign, ideas, { runs = config.judge.runs, offline = false } = {}) {
  const judge = offline ? offlineJudge() : describeJudge();
  const results = [];
  const failures = [];

  const factorNames = campaign.score_factors ?? [];
  if (!factorNames.length) {
    // Nothing to score on: ideas are judged only on the brand factors.
    return { results, failures: ideas.map((idea) => ({ submission_id: idea.id, error: 'no brand factors yet' })) };
  }
  if (!judge.is_ai) {
    for (const idea of ideas) {
      const scores = { summary: offlineSummary(idea), factors: scoreFactorsOffline(idea, factorNames) };
      results.push({ ...finalize(idea.id, scores, 'offline', factorNames), runs: 1, spread: null });
    }
    return { results, failures };
  }

  const ask = judge.provider === 'anthropic' ? askClaude : askGemini;
  const method = `${judge.provider}:${judge.model}`;
  const byIdea = new Map(ideas.map((idea) => [idea.id, []]));
  const lastError = new Map();
  let outage = null; // once the provider fails, stop calling it (a simple circuit breaker)

  for (let run = 0; run < runs && !outage; run += 1) {
    const order = shuffled(ideas);
    for (let start = 0; start < order.length && !outage; start += BATCH_SIZE) {
      const batch = order.slice(start, start + BATCH_SIZE);
      // Short ids like "idea-1" instead of database UUIDs: nothing for the model to mangle,
      // and the model never sees who wrote an idea (less room for bias).
      const ids = batch.map((_, n) => `idea-${n + 1}`);
      try {
        const reply = await withRetry(() => ask({ system: SYSTEM_PROMPT, prompt: buildPrompt(campaign, batch, ids) }));
        const scores = parseScores(reply, ids, factorNames.length);
        batch.forEach((idea, n) => {
          const score = scores.get(ids[n]);
          if (score) byIdea.get(idea.id).push(score);
          else lastError.set(idea.id, 'the AI skipped this idea');
        });
      } catch (err) {
        outage = err.message;
      }
    }
  }

  for (const idea of ideas) {
    const passScores = byIdea.get(idea.id);
    if (passScores.length) results.push(combine(idea.id, passScores, method, factorNames));
    else failures.push({ submission_id: idea.id, error: outage ?? lastError.get(idea.id) ?? 'not scored' });
  }
  return { results, failures };
}
