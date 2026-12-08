// "Run all experiments" from the Results page: starts `python -m experiments.run_all` on this
// computer and shows its progress. Admin only (it uses your AI key). One run at a time.
// The command and its arguments are fixed: nothing from the request reaches the shell.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { requireAuth } from '../../auth/requireAuth.js';
import { config } from '../../config.js';
import { HttpError } from '../../lib/http.js';
import { isAdmin } from '../shared/admin.js';

export const runnerRouter = Router();

const ROOT = path.resolve(config.root, '..');
const LOG_DIR = path.join(ROOT, 'experiments', 'cache');
const LOG = path.join(LOG_DIR, 'run_all.log');
const state = { running: false, started_at: null, finished_at: null, exit_code: null, python: null, error: null };

// The first Python that answers: $PYTHON, then the usual names for this system.
function findPython() {
  const names = [process.env.PYTHON, ...(process.platform === 'win32' ? ['py', 'python', 'python3'] : ['python3', 'python'])].filter(Boolean);
  for (const name of names) {
    const probe = spawnSync(name, ['--version'], { encoding: 'utf8', timeout: 10_000 });
    if (probe.status === 0 && /Python 3\.(1\d|[89])/.test(`${probe.stdout}${probe.stderr}`)) return name;
  }
  return null;
}

function tail(lines = 40) {
  try {
    return fs.readFileSync(LOG, 'utf8').split(/\r?\n/).filter(Boolean).slice(-lines);
  } catch {
    return [];
  }
}

function requireAdmin(req) {
  if (!isAdmin(req.user)) throw new HttpError(403, 'Only the grader account can run the experiments.');
}

runnerRouter.get('/experiments/run', requireAuth, (req, res) => {
  res.json({ ...state, can_run: isAdmin(req.user), log: isAdmin(req.user) ? tail() : [] });
});

runnerRouter.post('/experiments/run', requireAuth, (req, res) => {
  requireAdmin(req);
  if (state.running) throw new HttpError(409, 'The experiments are already running.');
  const python = findPython();
  if (!python) throw new HttpError(500, 'Python 3.8+ wasn’t found on this computer. Install it from python.org, then try again.');

  fs.mkdirSync(LOG_DIR, { recursive: true });
  const out = fs.openSync(LOG, 'w');
  Object.assign(state, { running: true, started_at: new Date().toISOString(), finished_at: null, exit_code: null, python, error: null });
  const child = spawn(python, ['-m', 'experiments.run_all'], {
    cwd: ROOT,
    env: { ...process.env, PYTHONUNBUFFERED: '1', PYTHONIOENCODING: 'utf-8' },
    stdio: ['ignore', out, out],
    windowsHide: true,
  });
  child.on('error', (err) => {
    Object.assign(state, { running: false, finished_at: new Date().toISOString(), exit_code: -1, error: err.message });
  });
  child.on('close', (code) => {
    fs.closeSync(out);
    Object.assign(state, { running: false, finished_at: new Date().toISOString(), exit_code: code });
  });
  res.status(202).json({ ...state, can_run: true, log: [] });
});
