// Poster fonts: free Google Fonts (SIL Open Font License), loaded in the browser the same way
// index.html loads the app's own heading font. Each one is added under its own name, so a mood
// always gets the right weight. If they can't load (no internet), close system fonts stand in
// and the poster still works.
const CSS_URL = 'https://fonts.googleapis.com/css2?display=swap&family=';
const WAIT_MS = 6000;

export const MOODS = {
  bold: {
    label: 'Bold',
    query: 'Anton',
    name: 'Poster Bold',
    weight: 700, // Anton has one weight; added as 700 so the stand-in fonts are bold too
    upper: true,
    lineHeight: 0.98,
    tracking: 0.004,
    fallback: 'Impact, Haettenschweiler, "Arial Narrow Bold", "DejaVu Sans Condensed", sans-serif',
  },
  classic: {
    label: 'Classic',
    query: 'DM+Serif+Display',
    name: 'Poster Classic',
    weight: 400,
    upper: false,
    lineHeight: 1.04,
    tracking: -0.012,
    fallback: 'Georgia, "Times New Roman", Lora, serif',
  },
  punchy: {
    label: 'Punchy',
    query: 'Archivo+Black',
    name: 'Poster Punchy',
    weight: 900,
    upper: false,
    lineHeight: 1.02,
    tracking: -0.02,
    fallback: '"Arial Black", "Helvetica Neue", Arial, sans-serif',
  },
  modern: {
    label: 'Modern',
    query: 'Space+Grotesk:wght@700',
    name: 'Poster Modern',
    weight: 700,
    upper: false,
    lineHeight: 1.02,
    tracking: -0.03,
    fallback: '"Trebuchet MS", "Segoe UI", Poppins, Arial, sans-serif',
  },
  friendly: {
    label: 'Friendly',
    query: 'Fredoka:wght@600',
    name: 'Poster Friendly',
    weight: 600,
    upper: false,
    lineHeight: 1.04,
    tracking: -0.01,
    fallback: '"Arial Rounded MT Bold", Verdana, Poppins, sans-serif',
  },
};

const BODY = {
  query: 'Inter:wght@400;700',
  name: 'Poster Body',
  fallback: '"Helvetica Neue", Arial, "Liberation Sans", sans-serif',
};

const stack = (font) => `"${font.name}", ${font.fallback}`;

// What the drawing code needs to set a font: weight, family list, case, spacing.
export function displayFont(mood) {
  const font = MOODS[mood] ?? MOODS.bold;
  return { weight: font.weight, stack: stack(font), upper: font.upper, lineHeight: font.lineHeight, tracking: font.tracking };
}

export function bodyFont(weight = 400, { upper = false, tracking = 0, lineHeight = 1.32 } = {}) {
  return { weight, stack: stack(BODY), upper, lineHeight, tracking };
}

// For the font buttons in the studio: each label is shown in its own font.
export function fontStyle(mood) {
  const font = MOODS[mood] ?? MOODS.bold;
  return { fontFamily: stack(font), fontWeight: font.weight };
}

// Google returns one @font-face per character set. Keep Latin and Latin Extended (accents).
export function parseFontCss(css) {
  const faces = [];
  const pattern = /(?:\/\*\s*([\w-]+)\s*\*\/\s*)?@font-face\s*{([^}]*)}/g;
  let match;
  while ((match = pattern.exec(css))) {
    const [, subset, body] = match;
    if (subset && subset !== 'latin' && subset !== 'latin-ext') continue;
    const src = /src:\s*([^;]+);/.exec(body)?.[1]?.trim();
    if (!src || !/url\(\s*['"]?https:\/\//.test(src)) continue;
    faces.push({
      src,
      weight: /font-weight:\s*(\d+)/.exec(body)?.[1] ?? '400',
      range: /unicode-range:\s*([^;]+);/.exec(body)?.[1]?.trim(),
    });
  }
  return faces;
}

async function loadFamily(font, fixedWeight) {
  const res = await fetch(`${CSS_URL}${font.query}`);
  if (!res.ok) throw new Error(`Font list returned ${res.status}`);
  const faces = parseFontCss(await res.text());
  if (!faces.length) throw new Error('No fonts in the list');
  await Promise.all(
    faces.map(async ({ src, weight, range }) => {
      const face = new FontFace(font.name, src, {
        weight: String(fixedWeight ?? weight),
        style: 'normal',
        ...(range ? { unicodeRange: range } : {}),
      });
      document.fonts.add(face); // added first, so the page hears when it finishes loading
      await face.load();
    }),
  );
}

let settled = null;
let quick = null;

function start() {
  if (settled) return;
  const jobs = [loadFamily(BODY), ...Object.values(MOODS).map((font) => loadFamily(font, font.weight))];
  settled = Promise.allSettled(jobs).then((results) => {
    const ok = results.filter((r) => r.status === 'fulfilled').length;
    return ok === results.length ? 'ready' : ok ? 'partial' : 'fallback';
  });
  const timeout = new Promise((resolve) => setTimeout(() => resolve('slow'), WAIT_MS));
  quick = Promise.race([settled, timeout]);
}

// Resolves to 'ready' (all fonts), 'partial' (some), 'fallback' (system fonts) or 'slow' (still
// loading after a few seconds: draw with system fonts for now). Never rejects.
export function loadPosterFonts() {
  start();
  return quick;
}

// Resolves once every font has loaded or failed, however long that takes.
export function posterFontsSettled() {
  start();
  return settled;
}
