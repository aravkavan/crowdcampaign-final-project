// The brand card's Shuffle button: fills "stands for", values, personality and the "never" list
// with random picks from these safe, friendly lists. No AI and no facts: history and "about"
// are left for the organizer to type. The brand name stays as it is.
const STANDS_FOR = [
  'Simple, friendly products that make everyday life a little better.',
  'Bringing people together over small, happy moments.',
  'Quality you can trust, made for real people.',
  'Making ordinary days feel a bit more special.',
  'Easy, welcoming and always there when you need it.',
  'Helping people do what they love, every day.',
  'A warm, local feel, wherever you are.',
  'Good things, made with care and shared with friends.',
];

const VALUES = [
  'Kindness', 'Quality', 'Community', 'Fun', 'Care', 'Creativity', 'Honesty', 'Simplicity',
  'Friendliness', 'Warmth', 'Togetherness', 'Curiosity', 'Comfort', 'Joy', 'Helpfulness', 'Value',
];

const PERSONALITY = [
  'Warm, friendly, easygoing', 'Bright, playful, kind', 'Calm, thoughtful, welcoming',
  'Cheerful, upbeat, down to earth', 'Classic, honest, relaxed', 'Creative, curious, gentle',
  'Bold, encouraging, positive', 'Cozy, caring, simple',
];

// Always on the list, then one or two of the rest.
const NEVER_ALWAYS = ['Mention other brands', 'Use real celebrities', 'Make jokes about politics or religion'];
const NEVER_EXTRA = [
  'Make fun of any group of people',
  'Promise things the brand cannot do',
  'Show anything unsafe',
  'Talk about diets or weight',
  'Pressure people to buy',
];

const pick = (list) => list[Math.floor(Math.random() * list.length)];

function pickSome(list, count) {
  const copy = [...list];
  const out = [];
  while (out.length < count && copy.length) out.push(copy.splice(Math.floor(Math.random() * copy.length), 1)[0]);
  return out;
}

export function shuffleCard() {
  return {
    stands_for: pick(STANDS_FOR),
    values: pickSome(VALUES, 3),
    personality: pick(PERSONALITY),
    never: [...NEVER_ALWAYS, ...pickSome(NEVER_EXTRA, 1)],
  };
}
