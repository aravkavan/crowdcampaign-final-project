// Free AI tiers cap requests per minute (Gemini's free Flash-Lite: 15 a minute). Every text AI
// call waits here first, so the app never sends more than AI_RPM calls in any minute, even when
// AI people write in parallel or the 12-person audience reacts at once. Calls under the cap go
// straight through; extra ones simply wait their turn. AI_RPM=0 turns this off.
import { config } from '../../config.js';

// A little over a minute, so network delays can't squeeze two "minutes" of calls into one.
const WINDOW_MS = 61_000;

// Returns a function that resolves when the next call may start.
export function createPacer({ limit, windowMs = WINDOW_MS }) {
  const starts = []; // start times already handed out (some may be in the future), oldest first
  return async function waitTurn() {
    if (!limit) return;
    const now = Date.now();
    while (starts.length && starts[0] <= now - windowMs) starts.shift();
    // Room in the last minute: go now. Otherwise start one minute after the call `limit` places back.
    const at = starts.length < limit ? now : starts[starts.length - limit] + windowMs;
    starts.push(at);
    if (at > now) await new Promise((resolve) => setTimeout(resolve, at - now));
  };
}

let shared = null;
// One shared queue for Gemini and Claude calls (the judge, AI people, audience, briefs, posters).
export function pace() {
  shared ??= createPacer({ limit: config.ai.rpm });
  return shared();
}
