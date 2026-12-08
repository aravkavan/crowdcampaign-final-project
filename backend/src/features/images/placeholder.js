// Placeholder artwork, used when no Cloudflare key is set, so the poster studio still works.
// Abstract graphic art in the poster's colours, one look per style, different every time.
// It has no words in it (the poster adds those); the app labels it "placeholder art".
import { randomInt } from 'node:crypto';

const DEFAULT = { paper: '#fff7ec', ink: '#1d1a17', primary: '#e8590c', accent: '#2b8a3e', soft: '#ffd8a8' };
const HEX = /^#[0-9a-f]{6}$/i;
const S = 1024;

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mix(a, b, t) {
  const p = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const q = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `#${p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
}

const n = (v) => Math.round(v);

// Flat illustration: a sun, clouds and rolling hills with round trees.
function flat(c, r) {
  const hills = [0, 1, 2]
    .map((i) => {
      const y = 600 + i * 130;
      const a = 60 + r() * 50;
      const shift = r() * 300;
      return `<path d="M0 ${y} C ${n(250 + shift)} ${y - a * 2}, ${n(520 + shift)} ${y + a}, ${S} ${y - a} L${S} ${S} L0 ${S} Z" fill="${mix(c.primary, c.ink, i * 0.22)}"/>`;
    })
    .join('');
  const trees = [0, 1, 2, 3]
    .map(() => {
      const x = 80 + r() * 860;
      const y = 700 + r() * 160;
      return `<rect x="${n(x - 6)}" y="${n(y)}" width="12" height="70" fill="${c.ink}"/><circle cx="${n(x)}" cy="${n(y)}" r="${n(34 + r() * 20)}" fill="${c.accent}"/>`;
    })
    .join('');
  const cloud = (x, y) => `<g fill="${c.paper}"><circle cx="${x}" cy="${y}" r="38"/><circle cx="${x + 45}" cy="${y - 18}" r="48"/><circle cx="${x + 95}" cy="${y}" r="36"/><rect x="${x}" y="${y}" width="95" height="36"/></g>`;
  return `<rect width="${S}" height="${S}" fill="${c.soft}"/><circle cx="${n(650 + r() * 200)}" cy="${n(220 + r() * 80)}" r="130" fill="${c.accent}"/>${cloud(n(120 + r() * 200), 230)}${cloud(n(520 + r() * 150), 380)}${hills}${trees}`;
}

// Paper cut: stacked wavy paper layers, each casting a soft shadow.
function papercut(c, r) {
  const layers = [0, 1, 2, 3, 4]
    .map((i) => {
      const y = 260 + i * 150;
      const p = r() * 200;
      return `<path filter="url(#shadow)" d="M0 ${y} Q ${n(200 + p)} ${y - 120} ${n(420 + p)} ${y} T ${n(860 + p)} ${y} T ${S + 200} ${y} L${S} ${S} L0 ${S} Z" fill="${mix(c.soft, c.primary, 0.2 + i * 0.18)}"/>`;
    })
    .join('');
  return `<defs><filter id="shadow" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="-8" stdDeviation="10" flood-opacity="0.25"/></filter></defs><rect width="${S}" height="${S}" fill="${c.paper}"/><circle cx="${n(300 + r() * 420)}" cy="200" r="110" fill="${c.accent}"/>${layers}`;
}

// Screen print: two inks overprinting, halftone dots and a slightly offset outline.
function print(c, r) {
  const x1 = 380 + r() * 80;
  const x2 = 620 + r() * 80;
  return `<defs><pattern id="dots" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="11" cy="11" r="4.5" fill="${c.ink}" opacity="0.35"/></pattern></defs><rect width="${S}" height="${S}" fill="${c.paper}"/><rect x="0" y="${n(560 + r() * 80)}" width="${S}" height="${S}" fill="url(#dots)"/><circle cx="${n(x1)}" cy="430" r="260" fill="${c.primary}" style="mix-blend-mode:multiply"/><circle cx="${n(x2)}" cy="560" r="230" fill="${c.accent}" style="mix-blend-mode:multiply" opacity="0.9"/><circle cx="${n(x1 + 14)}" cy="442" r="260" fill="none" stroke="${c.ink}" stroke-width="6"/><rect x="80" y="880" width="${S - 160}" height="18" fill="${c.ink}"/>`;
}

// Bold shapes: a Bauhaus-style grid of quarter circles, bars and discs.
function shapes(c, r) {
  const g = 24;
  const w = (S - g * 3) / 2;
  const cells = [
    [g, g],
    [g * 2 + w, g],
    [g, g * 2 + w],
    [g * 2 + w, g * 2 + w],
  ];
  if (r() < 0.5) cells.reverse();
  const [a, b, d, e] = cells.map(([x, y]) => [n(x), n(y)]);
  const bars = [0, 1, 2, 3, 4].map((i) => `<rect x="${n(d[0] + i * (w / 5) + 12)}" y="${n(d[1] + 50)}" width="${n(w / 5 - 24)}" height="${n(w - 100)}" fill="${c.primary}"/>`).join('');
  return `<rect width="${S}" height="${S}" fill="${c.soft}"/>
<rect x="${a[0]}" y="${a[1]}" width="${n(w)}" height="${n(w)}" fill="${c.paper}"/><path d="M${a[0]} ${n(a[1] + w)} L${a[0]} ${a[1]} A ${n(w)} ${n(w)} 0 0 1 ${n(a[0] + w)} ${n(a[1] + w)} Z" fill="${c.primary}"/>
<rect x="${b[0]}" y="${b[1]}" width="${n(w)}" height="${n(w)}" fill="${c.ink}"/><circle cx="${n(b[0] + w / 2)}" cy="${n(b[1] + w / 2)}" r="${n(w * 0.3)}" fill="${c.accent}"/>
<rect x="${d[0]}" y="${d[1]}" width="${n(w)}" height="${n(w)}" fill="${c.paper}"/>${bars}
<rect x="${e[0]}" y="${e[1]}" width="${n(w)}" height="${n(w)}" fill="${c.accent}"/><path d="M${n(e[0] + w * 0.14)} ${n(e[1] + w)} A ${n(w * 0.36)} ${n(w * 0.36)} 0 0 1 ${n(e[0] + w * 0.86)} ${n(e[1] + w)} Z" fill="${c.paper}"/>`;
}

const DRAW = { flat, papercut, print, paint: shapes, shapes };

export function placeholderImage(style, { colors, seed = randomInt(2 ** 31) } = {}) {
  const c = { ...DEFAULT };
  for (const key of Object.keys(DEFAULT)) if (HEX.test(String(colors?.[key] ?? ''))) c[key] = colors[key];
  const draw = DRAW[style] ?? shapes;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}">${draw(c, rng(seed))}</svg>`;
  return { bytes: Buffer.from(svg, 'utf8'), mime: 'image/svg+xml' };
}
