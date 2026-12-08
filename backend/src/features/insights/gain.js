// The honest gain estimate: what a brand can really expect, in plain words, from OUR measured
// data (Upworthy, real readers), never from a guess. Three numbers, each from one experiment:
//   - testing the top ideas on half the readers      (iteration 4: already measured on held-back readers)
//   - picking with the AI judge alone, no test        (iteration 5)
//   - how much a test's winner usually shrinks         (iteration 10: the "winner's curse" correction)
import { readResult } from '../results/experiments.js';

const pct = (n) => `${n > 0 ? '+' : ''}${Math.round(n * 10) / 10}%`;

export async function honestGain(ideaCount) {
  const [withWithout, judge, shrink] = await Promise.all([
    readResult('with_without.json'),
    readResult('ai_judge.json'),
    readResult('honest_gain.json'),
  ]);
  const lines = [];
  const out = { ideas: ideaCount, test: null, judge_only: null, shrink: null, lines };

  if (ideaCount < 2) {
    lines.push('Collect at least 2 ideas: with one idea there is nothing to pick between.');
    return out;
  }
  const k = ideaCount >= 6 && withWithout?.more_ideas_6 ? 6 : Math.min(4, ideaCount);
  const block = k === 6 ? withWithout?.more_ideas_6 : withWithout?.more_ideas_4;
  const gain = block?.gain_pct?.[String(k)];
  if (gain !== undefined) {
    const range = k === 6 ? block.ci_best6 : k === 4 ? block.ci_best4 : null;
    out.test = { ideas: k, gain, range: range ?? null, stories: block.stories };
    lines.push(
      `Test your top ${k} ideas on half your audience, then run the winner: about ${pct(gain)} more clicks than running one idea${range ? ` (95% range ${pct(range[0])} to ${pct(range[1])})` : ''}.`,
    );
  } else {
    lines.push('Run iteration 4 (with vs without) to get the measured gain from testing.');
  }

  if (judge && !judge.dry_run && judge.lift_vs_first !== null && judge.lift_vs_first !== undefined) {
    out.judge_only = { gain: judge.lift_vs_first, pairs_accuracy: judge.accuracy };
    lines.push(`Run the AI judge’s pick with no test: about ${pct(judge.lift_vs_first)} (the judge picked the real winner ${judge.accuracy}% of the time).`);
  } else {
    lines.push('AI judge alone: not measured yet (iteration 5).');
  }

  if (shrink && !shrink.dry_run && shrink.shrink_factor) {
    out.shrink = { factor: shrink.shrink_factor, test_size: shrink.settings?.pick_share };
    lines.push(
      `A small test flatters its winner: a test that shows +10% usually gives about ${pct(10 * shrink.shrink_factor)} for real (iteration 10).`,
    );
  } else {
    lines.push('Winner’s-curse correction: not measured yet (iteration 10).');
  }
  lines.push('These come from real headline tests (Upworthy), not from this brand: a guide, not a promise.');
  return out;
}
