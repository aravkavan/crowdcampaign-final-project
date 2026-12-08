// Colour helpers for the poster. Text colours are always picked by contrast (WCAG), so the
// words stay readable whatever colours the AI or the person chooses.
const HEX = /^#[0-9a-f]{6}$/i;

export const isHex = (value) => HEX.test(String(value ?? ''));

export const COLOR_KEYS = ['paper', 'ink', 'primary', 'accent', 'soft'];

// The same hand-picked palettes the server uses for a starter design.
export const PALETTES = [
  { paper: '#fff7ec', ink: '#1d1a17', primary: '#e8590c', accent: '#2b8a3e', soft: '#ffd8a8' },
  { paper: '#f4f1ea', ink: '#14213d', primary: '#14213d', accent: '#fca311', soft: '#e5e5e5' },
  { paper: '#fdf6f0', ink: '#2d132c', primary: '#c72c41', accent: '#ffb400', soft: '#f6d6d6' },
  { paper: '#eef6f2', ink: '#0b3d2e', primary: '#1b7f5b', accent: '#ff6b35', soft: '#bfe6d3' },
  { paper: '#f5f3ff', ink: '#1e1b4b', primary: '#4338ca', accent: '#f97316', soft: '#ddd6fe' },
  { paper: '#fffbea', ink: '#1f2933', primary: '#f0b429', accent: '#cb2f3c', soft: '#fce588' },
];

export function rgb(hex) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

function luminance(hex) {
  const [r, g, b] = rgb(hex)
    .map((c) => c / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

// The first option that reads well on bg (4.5:1), else whichever option reads best.
export function textOn(bg, options = []) {
  const all = [...options, '#111111', '#ffffff'].filter(isHex);
  return all.find((c) => contrast(bg, c) >= 4.5) ?? all.sort((p, q) => contrast(bg, q) - contrast(bg, p))[0];
}

// Blend two colours: t = 0 gives a, t = 1 gives b.
export function mix(a, b, t) {
  const [p, q] = [rgb(a), rgb(b)];
  return `#${p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
}

export function alpha(hex, a) {
  const [r, g, b] = rgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

// The same rule as the server: every colour valid, and the text colour must stand out on the background.
export function readableColors(colors, fallback = PALETTES[0]) {
  const out = {};
  for (const key of COLOR_KEYS) out[key] = isHex(colors?.[key]) ? colors[key].toLowerCase() : fallback[key];
  if (contrast(out.ink, out.paper) < 4.5) out.ink = textOn(out.paper);
  return out;
}
