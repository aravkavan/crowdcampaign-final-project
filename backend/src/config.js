// Reads every setting from environment variables (.env and .env.local).
// The full list, with explanations, is in backend/.env.example.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const BACKEND_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// .env.local is loaded first so its values win (dotenv never overwrites a variable
// that is already set). It holds personal keys and is ignored by git.
dotenv.config({ path: path.join(BACKEND_ROOT, '.env.local'), quiet: true });
dotenv.config({ path: path.join(BACKEND_ROOT, '.env'), quiet: true });

const DEFAULT_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
];

function list(value, fallback) {
  const items = (value ?? '').split(',').map((item) => item.trim()).filter(Boolean);
  return items.length ? items : fallback;
}

function wholeNumber(value, fallback) {
  const number = Number.parseInt(value ?? '', 10);
  return Number.isInteger(number) && number >= 0 ? number : fallback;
}

function positiveInt(value, fallback) {
  const number = Number.parseInt(value ?? '', 10);
  return Number.isInteger(number) && number > 0 ? number : fallback;
}

// The token-signing key is a real secret, so it never goes into git.
//   Deployed: set JWT_SECRET.
//   Local:    generate a random key on first start and keep it in
//             backend/.secrets/jwt-secret (git-ignored), so logins survive restarts.
function resolveJwtSecret() {
  const fromEnv = process.env.JWT_SECRET?.trim();
  if (fromEnv) {
    if (fromEnv.length < 32) {
      throw new Error('JWT_SECRET must be at least 32 characters. Delete the line to let the server generate one.');
    }
    return fromEnv;
  }
  const file = path.join(BACKEND_ROOT, '.secrets', 'jwt-secret');
  try {
    const saved = fs.readFileSync(file, 'utf8').trim();
    if (saved.length >= 32) return saved;
  } catch {
    // First start on this machine: no key yet.
  }
  const secret = crypto.randomBytes(48).toString('base64url');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${secret}\n`, { mode: 0o600 });
  console.log('[config] Created a token-signing key in backend/.secrets/jwt-secret (git-ignored).');
  return secret;
}

let jwtSecret = null;

export const config = {
  root: BACKEND_ROOT,
  port: positiveInt(process.env.PORT, 4000),
  databaseUrl: process.env.DATABASE_URL?.trim() ?? '',
  corsOrigins: list(process.env.CORS_ORIGINS, DEFAULT_ORIGINS),
  tokenTtlSeconds: positiveInt(process.env.TOKEN_TTL_SECONDS, 2 * 60 * 60),
  // Accounts that can manage EVERY campaign (edit, undo, re-rank). Others manage only their own.
  adminUsernames: list(process.env.ADMIN_USERNAMES, ['NYUgrader']).map((name) => name.toLowerCase()),

  // Resolved on first use, so scripts that never sign tokens (like the seed) skip it.
  get jwtSecret() {
    jwtSecret ??= resolveJwtSecret();
    return jwtSecret;
  },

  ai: {
    provider: (process.env.AI_PROVIDER ?? 'auto').trim().toLowerCase(),
    anthropicKey: process.env.ANTHROPIC_API_KEY?.trim() ?? '',
    anthropicModel: process.env.ANTHROPIC_MODEL?.trim() || 'claude-haiku-4-5-20251001',
    geminiKey: process.env.GEMINI_API_KEY?.trim() ?? '',
    geminiModel: process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite',
    timeoutMs: positiveInt(process.env.AI_TIMEOUT_SECONDS, 45) * 1000,
    // Most AI calls the app sends in any minute. Gemini's free tier allows 15; 14 leaves room.
    // Extra calls wait their turn instead of being refused. 0 = no limit.
    rpm: wholeNumber(process.env.AI_RPM, 14),
    // Only change these to point at a test server.
    geminiUrl: process.env.GEMINI_API_URL?.trim() || 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
  },

  // AI agents: how many write at the same time (higher = faster, but free tiers rate-limit).
  agents: {
    parallel: Math.min(8, positiveInt(process.env.AGENT_PARALLEL, 4)),
  },

  // AI judge: how many times each idea is scored, in a different shuffled order each time.
  // 2 (default) cancels most "first in the list" bias and shows how sure the judge is.
  judge: {
    runs: Math.min(3, positiveInt(process.env.JUDGE_RUNS, 2)),
  },

  // Trend finder web search (optional). Without a key, trends come from the market-intel
  // tracker's saved findings and the AI's own knowledge, and are labelled that way.
  search: {
    tavilyKey: process.env.TAVILY_API_KEY?.trim() ?? '',
    tavilyUrl: process.env.TAVILY_API_URL?.trim() || 'https://api.tavily.com',
  },

  // Image maker (optional). Without both values the app shows labelled placeholders.
  images: {
    accountId: process.env.CLOUDFLARE_ACCOUNT_ID?.trim() ?? '',
    apiToken: process.env.CLOUDFLARE_API_TOKEN?.trim() ?? '',
    // FLUX.2 [klein] 4B (Jan 2026): free within Cloudflare's 10,000 daily neurons (about 95
    // pictures a day), and newer than FLUX.1 schnell (2024), which is the automatic backup.
    // Bigger models (FLUX.2 klein 9B, Leonardo Lucid Origin, Phoenix) cost 13 to 25 times more:
    // only 3 to 7 free pictures a day.
    model: process.env.CLOUDFLARE_IMAGE_MODEL?.trim() || '@cf/black-forest-labs/flux-2-klein-4b',
    // Only for FLUX.1 schnell (FLUX.2 klein's steps are fixed).
    steps: Math.min(8, positiveInt(process.env.CLOUDFLARE_IMAGE_STEPS, 8)),
    apiUrl: process.env.CLOUDFLARE_API_URL?.trim() || 'https://api.cloudflare.com/client/v4',
    timeoutMs: positiveInt(process.env.IMAGE_TIMEOUT_SECONDS, 60) * 1000,
  },
};
