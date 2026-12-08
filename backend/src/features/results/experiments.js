// Reads the experiment results (experiments/results/*.json, written by the Python scripts you
// run on your laptop) and turns each into one headline for the Results page.
// A file that isn't there yet shows as "not run yet" with the command to run.
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../../config.js';

const DIR = path.resolve(config.root, '..', 'experiments', 'results');

// One results file as JSON, or null if it isn't there yet.
export async function readResult(file) {
  try {
    return JSON.parse(await fs.readFile(path.join(DIR, file), 'utf8'));
  } catch {
    return null;
  }
}

const pct = (n) => (n === null || n === undefined || Number.isNaN(n) ? '?' : `${n > 0 ? '+' : ''}${Number(n).toFixed(1)}%`);
const range = (pair) => (Array.isArray(pair) && pair.length === 2 ? `${pct(pair[0])} to ${pct(pair[1])}` : null);

// One entry per iteration, in order. `read` turns the JSON into { headline, detail }.
const EXPERIMENTS = [
  {
    iteration: 2,
    file: 'crowd_effect.json',
    command: 'python -m experiments.crowd_effect',
    question: 'Do more ideas give a better winner?',
    read: (d) => {
      const four = (d.results ?? []).find((r) => r.ideas === 4) ?? {};
      return { headline: `Best of 4 ideas: ${pct(four.real)} clicks vs 1 idea`, detail: `${d.counts?.stories_compared ?? '?'} real Upworthy stories. 95% range ${pct(four.low)} to ${pct(four.high)}. Luck check: ${pct(four.luck)}.` };
    },
  },
  {
    iteration: 3,
    file: 'recheck_flagged.json',
    command: 'python -m experiments.recheck_flagged',
    question: 'Does it hold without the flagged tests?',
    read: (d) => {
      const four = (d.without_flagged?.rows ?? []).find((r) => r.ideas === 4) ?? {};
      return { headline: `Still ${pct(four.real)} without them (${d.verdict ?? 'checked'})`, detail: `${d.without_flagged?.stories_compared ?? '?'} stories left after removing the flagged dates.` };
    },
  },
  {
    iteration: 4,
    file: 'with_without.json',
    command: 'python -m experiments.with_without',
    question: 'With vs without CrowdCampaign',
    read: (d) => {
      const m = d.more_ideas_4 ?? {};
      return {
        headline: `${pct(m.gain_pct?.['4'])} clicks with CrowdCampaign (best of 4 vs the first idea)`,
        detail: `${m.first_idea_clicks_per_1000 ?? '?'} → ${m.best_of_4_clicks_per_1000 ?? '?'} clicks per 1,000 readers, ${m.stories ?? '?'} stories.${range(m.ci_best4) ? ` 95% range ${range(m.ci_best4)}.` : ''}`,
      };
    },
  },
  {
    iteration: 5,
    file: 'ai_judge.json',
    command: 'python -m experiments.ai_judge',
    question: 'Does the AI judge pick the real winner?',
    read: (d) => ({
      headline: `AI judge picked the real winner ${d.accuracy ?? '?'}% of the time (chance: 50%)`,
      detail: `${d.pairs ?? '?'} real headline pairs${d.ci ? `, 95% range ${d.ci[0]}% to ${d.ci[1]}%` : ''}. Same answer when the order was swapped: ${d.consistent ?? '?'}%.${d.lift_vs_first !== undefined ? ` Best of 4 by the AI judge vs the first idea: ${pct(d.lift_vs_first)} clicks.` : ''}${d.dry_run ? ' DRY RUN (not AI).' : ''}`,
    }),
  },
  {
    iteration: 6,
    file: 'virtual_audience.json',
    command: 'python -m experiments.virtual_audience',
    question: 'Do the virtual audience and the trust score agree with real readers?',
    read: (d) => {
      const t = d.by_trust ?? {};
      const part = (k) => (t[k] ? `${k}: ${t[k].accuracy}% (${t[k].n})` : null);
      return {
        headline: `Virtual audience picked the real winner ${d.accuracy ?? '?'}% of the time`,
        detail: `${d.pairs ?? '?'} pairs, ${d.audience_size ?? '?'} AI people each. By trust: ${[part('high'), part('medium'), part('low')].filter(Boolean).join(', ') || '?'}.${d.dry_run ? ' DRY RUN (not AI).' : ''}`,
      };
    },
  },
  {
    iteration: 7,
    file: 'three_crowds.json',
    command: 'python -m experiments.three_crowds',
    question: '3-crowd test: people vs AI vs mixed',
    read: (d) => {
      const c = d.crowds ?? {};
      const line = (k, name) => (c[k] ? `${name}: variety ${c[k].variety}, best ${c[k].best_score}` : null);
      return {
        headline: d.verdict ?? 'People vs AI vs mixed crowds compared',
        detail: `${d.stories ?? '?'} stories. ${[line('people', 'People'), line('ai', 'AI'), line('mixed', 'Mixed')].filter(Boolean).join(' · ')}.${d.dry_run ? ' DRY RUN (not AI).' : ''}`,
      };
    },
  },
  {
    iteration: 8,
    file: 'gap_fill.json',
    command: 'python -m experiments.gap_fill',
    question: 'Does filling the gaps give more variety than random AI ideas?',
    read: (d) => ({
      headline: d.verdict ?? 'Gap-filling vs random AI ideas compared',
      detail: `${d.stories ?? '?'} stories. Angles covered: gap-filling ${d.gap?.angles ?? '?'} vs random ${d.random?.angles ?? '?'} (of 4 headlines). Variety ${d.gap?.variety ?? '?'} vs ${d.random?.variety ?? '?'}. Best idea ${d.gap?.best_score ?? '?'} vs ${d.random?.best_score ?? '?'}.${d.dry_run ? ' DRY RUN (not AI).' : ''}`,
    }),
  },
  {
    iteration: 9,
    file: 'graded_audience.json',
    command: 'python -m experiments.graded_audience',
    question: 'Do AI people with a good track record vote better?',
    read: (d) => ({
      headline: `Graded audience ${d.graded_accuracy ?? '?'}% vs equal votes ${d.equal_accuracy ?? '?'}%`,
      detail: `${d.pairs ?? '?'} pairs, ${d.splits ?? '?'} random train/test splits. Difference ${d.difference ?? '?'} points (95% range ${d.difference_range?.[0] ?? '?'} to ${d.difference_range?.[1] ?? '?'}).${d.dry_run ? ' DRY RUN (not AI).' : ''}`,
    }),
  },
  {
    iteration: 10,
    file: 'honest_gain.json',
    command: 'python -m experiments.honest_gain',
    question: 'Does the honest gain estimate match readers it hasn’t seen?',
    read: (d) => ({
      headline: `A test showing ${pct(d.naive_gain)} really gave ${pct(d.actual_gain)}; corrected estimate ${pct(d.corrected_gain)}`,
      detail: `${d.stories ?? '?'} stories, picked on ${Math.round((d.settings?.pick_share ?? 0) * 100)}% of readers. Shrink factor ${d.shrink_factor ?? '?'}. Error: naive ${d.naive_error ?? '?'} points, corrected ${d.corrected_error ?? '?'} points.`,
    }),
  },
];

export async function experimentResults() {
  return Promise.all(
    EXPERIMENTS.map(async ({ read, ...e }) => {
      try {
        const data = JSON.parse(await fs.readFile(path.join(DIR, e.file), 'utf8'));
        const shown = read(data);
        if (data.partial) shown.detail += ' Not finished yet: run the same command again (done work is saved).';
        return { ...e, done: true, run_at: data.run_at ?? null, ...shown };
      } catch {
        return { ...e, done: false, headline: 'Not run yet', detail: `Run: ${e.command}` };
      }
    }),
  );
}
