// The trust score: how much to trust that a Top 10 idea really works. It is a simple,
// explainable rule, not a black box. It combines two checks:
//   1. Is the AI judge sure?   It scored the idea twice in different orders. Close scores = sure.
//   2. Does the audience like it?   The share of the 12 AI personas who would click or share.
// High   = both checks look good.   Low = either one looks bad.   Medium = in between.
// Iteration 6 of the experiments tests whether this rule really predicts winners.
export const SURE_SPREAD = 1.0; // judge runs within 1 point of each other
export const UNSURE_SPREAD = 2.0; // more than 2 points apart
export const LIKED = 0.6; // 60%+ of the audience would click or share
export const DISLIKED = 0.35; // under 35%

export function audienceSummary(reactions) {
  if (!reactions?.length) return null;
  const count = (kind) => reactions.filter((r) => r.reaction === kind).length;
  const share = count('share');
  const click = count('click');
  const size = reactions.length;
  return {
    size,
    share,
    click,
    skip: size - share - click,
    like_rate: Math.round(((share + click) / size) * 100) / 100,
    method: reactions[0].method,
    reactions: reactions.map((r) => ({ name: r.persona.name, age: r.persona.age, city: r.persona.city, reaction: r.reaction, why: r.why })),
  };
}

export function trustFor(evaluation, audience) {
  if (!evaluation) return null;
  const reasons = [];
  let points = 0;
  let checks = 0;

  if (evaluation.runs > 1 && evaluation.spread !== null) {
    checks += 1;
    if (evaluation.spread <= SURE_SPREAD) {
      points += 1;
      reasons.push(`The judge gave it almost the same score twice (${evaluation.spread} apart).`);
    } else if (evaluation.spread > UNSURE_SPREAD) {
      points -= 1;
      reasons.push(`The judge’s two scores were far apart (${evaluation.spread}).`);
    } else {
      reasons.push(`The judge’s two scores were a bit apart (${evaluation.spread}).`);
    }
  }

  if (audience) {
    checks += 1;
    const liked = audience.share + audience.click;
    if (audience.like_rate >= LIKED) {
      points += 1;
      reasons.push(`${liked} of ${audience.size} in the audience would click or share.`);
    } else if (audience.like_rate < DISLIKED) {
      points -= 1;
      reasons.push(`Only ${liked} of ${audience.size} in the audience would click or share.`);
    } else {
      reasons.push(`${liked} of ${audience.size} in the audience would click or share.`);
    }
  }

  if (!checks) return { level: null, label: 'Not checked yet', reasons: ['Run the audience test to get a trust score.'] };
  // High needs BOTH checks to look good; one bad check is enough for Low.
  const level = points <= -1 ? 'low' : checks === 2 && points === 2 ? 'high' : 'medium';
  const label = { high: 'High', medium: 'Medium', low: 'Low' }[level];
  if (checks === 1) reasons.push(audience ? 'The judge scored it once, so this is the audience only.' : 'Run the audience test for a full score.');
  return { level, label, reasons };
}
