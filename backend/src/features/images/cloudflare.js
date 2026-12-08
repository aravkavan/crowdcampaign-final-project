// Makes one picture with Cloudflare Workers AI. Both models are free within the daily allowance
// (10,000 neurons, about 95 pictures); on the free plan, requests past the limit simply fail.
//   FLUX.2 [klein] 4B (default, Jan 2026): the newer model. Takes a form upload.
//   FLUX.1 schnell (backup, 2024): the model used before. Takes JSON.
// If the default model can't make a picture (not a key or allowance problem), the backup is tried
// once, so the poster studio keeps working.
import { config } from '../../config.js';

export const BACKUP_MODEL = '@cf/black-forest-labs/flux-1-schnell';
const SIZE = 1024; // square, so the same picture can be cropped for every poster size

const takesForm = (model) => /flux-2/i.test(model);
const shortName = (model) => model.split('/').pop();

export function imageMakerReady() {
  return Boolean(config.images.accountId && config.images.apiToken);
}

export function imageMakerLabel(model = config.images.model) {
  return imageMakerReady() ? `Cloudflare (${shortName(model)})` : 'Placeholders (no Cloudflare key set)';
}

function mimeOf(buffer) {
  if (buffer[0] === 0xff && buffer[1] === 0xd8) return 'image/jpeg';
  if (buffer[0] === 0x89 && buffer[1] === 0x50) return 'image/png';
  if (buffer.slice(0, 4).toString() === 'RIFF') return 'image/webp';
  return null;
}

class PictureError extends Error {
  constructor(message, { tryBackup = false } = {}) {
    super(message);
    this.tryBackup = tryBackup;
  }
}

function requestBody(model, prompt) {
  if (takesForm(model)) {
    // FLUX.2 [klein]: multipart form. Its steps are fixed (4); width and height are allowed.
    const form = new FormData();
    form.append('prompt', prompt);
    form.append('width', String(SIZE));
    form.append('height', String(SIZE));
    return { body: form, headers: {} }; // fetch sets the multipart content-type and boundary
  }
  // FLUX.1 schnell accepts only `prompt` and `steps` (a `seed` gets a 400). 8 steps is its most.
  return { body: JSON.stringify({ prompt, steps: config.images.steps }), headers: { 'content-type': 'application/json' } };
}

async function runModel(model, prompt) {
  const { accountId, apiToken, apiUrl, timeoutMs } = config.images;
  const { body, headers } = requestBody(model, prompt);
  let res;
  try {
    res = await fetch(`${apiUrl}/accounts/${encodeURIComponent(accountId)}/ai/run/${model}`, {
      method: 'POST',
      headers: { authorization: `Bearer ${apiToken}`, ...headers },
      body,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    throw new PictureError(err?.name === 'TimeoutError' ? 'Cloudflare took too long to answer' : 'couldn’t reach Cloudflare');
  }

  // Usually JSON ({result: {image: base64}}); accept a raw picture too.
  let bytes = null;
  let data = null;
  if (res.ok && (res.headers.get('content-type') ?? '').startsWith('image/')) {
    bytes = Buffer.from(await res.arrayBuffer());
  } else {
    data = await res.json().catch(() => null);
  }

  if (!res.ok || data?.success === false) {
    const detail = data?.errors?.[0]?.message;
    const keyProblem = res.status === 401 || res.status === 403;
    const allowance = res.status === 429;
    const hint = keyProblem
      ? 'the Cloudflare token or account ID was rejected'
      : allowance
        ? 'today’s free image allowance is used up'
        : `Cloudflare error ${res.status}`;
    // A key or allowance problem is the same for every model, so only other errors try the backup.
    throw new PictureError(detail ? `${hint} (${String(detail).slice(0, 120)})` : hint, { tryBackup: !keyProblem && !allowance });
  }

  if (!bytes) {
    const base64 = data?.result?.image ?? data?.image;
    if (typeof base64 !== 'string' || !base64) throw new PictureError('Cloudflare sent no image', { tryBackup: true });
    bytes = Buffer.from(base64, 'base64');
  }
  const mime = mimeOf(bytes);
  if (!mime) throw new PictureError('Cloudflare sent something that is not an image', { tryBackup: true });
  return { bytes, mime };
}

let warned = false;
// Returns {bytes, mime, model}: `model` says which one actually drew the picture.
export async function makeImage(prompt) {
  const model = config.images.model;
  try {
    return { ...(await runModel(model, prompt)), model };
  } catch (err) {
    if (!err.tryBackup || model === BACKUP_MODEL) throw err;
    if (!warned) {
      console.warn(`Picture maker: ${shortName(model)} failed (${err.message}); using ${shortName(BACKUP_MODEL)} instead.`);
      warned = true;
    }
    return { ...(await runModel(BACKUP_MODEL, prompt)), model: BACKUP_MODEL };
  }
}
