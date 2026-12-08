// Shared bits for the demo campaigns: short, plain and the same for every brand.
// The brands are real, well-known US brands, used only as demo examples: the app is not
// affiliated with any of them, and nothing here claims facts about them.
export const PRIZE = 'A gift card and the chance to see your idea run';

export const OFF_LIMITS = 'Off-limits: other brands, real celebrities, jokes about politics or religion';

// The brand card's "never" list every owner starts from.
export const NEVER = ['Mention other brands', 'Use real celebrities', 'Make jokes about politics or religion'];

// brief(text, extra) -> the brief with its off-limits line.
export function brief(text, extra = '') {
  return `${text}\n\n${OFF_LIMITS}${extra ? `, ${extra}` : ''}.`;
}
