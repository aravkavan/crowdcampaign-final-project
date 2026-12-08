// Artwork drawn in code from the poster's own colours: used when there is no AI picture, and
// for the decorations on the "Words only" poster. Seeded, so the same poster always looks the same.
import { alpha, mix } from './color.js';

export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seedOf(text) {
  let h = 2166136261;
  for (const ch of String(text)) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function circle(ctx, x, y, r, color) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

// Stripes in `color`, only inside the current clip.
function stripes(ctx, x, y, w, h, gap, thick, color) {
  ctx.fillStyle = color;
  for (let sy = y; sy < y + h; sy += gap) ctx.fillRect(x, sy, w, thick);
}

// 1. A sun with sunset stripes, a half disc and a thin ring (screen-print feel).
function sunset(ctx, { x, y, w, h }, c, rnd) {
  const s = Math.min(w, h);
  const cx = x + w * (0.55 + rnd() * 0.12);
  const cy = y + h * (0.4 + rnd() * 0.08);
  const r = s * 0.33;
  circle(ctx, cx, cy, r, c.primary);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  stripes(ctx, cx - r, cy + r * 0.05, r * 2, r, s * 0.055, s * 0.022, c.paper);
  ctx.restore();
  ctx.beginPath();
  ctx.arc(x + w * (0.18 + rnd() * 0.1), y + h, s * 0.27, Math.PI, 0);
  ctx.fillStyle = c.accent;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.28, Math.PI * 1.08, Math.PI * 1.75);
  ctx.strokeStyle = c.ink;
  ctx.lineWidth = s * 0.012;
  ctx.lineCap = 'round';
  ctx.stroke();
  circle(ctx, x + w * 0.16, y + h * 0.2, s * 0.035, c.ink);
}

// 2. A Bauhaus grid: quarter circles, a full circle, bars and a half disc.
function bauhaus(ctx, { x, y, w, h }, c, rnd) {
  const gap = Math.min(w, h) * 0.025;
  const cw = (w - gap * 3) / 2;
  const ch = (h - gap * 3) / 2;
  const cells = [
    [x + gap, y + gap],
    [x + gap * 2 + cw, y + gap],
    [x + gap, y + gap * 2 + ch],
    [x + gap * 2 + cw, y + gap * 2 + ch],
  ];
  const order = rnd() < 0.5 ? [0, 1, 2, 3] : [1, 0, 3, 2];
  const [a, b, d, e] = order.map((i) => cells[i]);
  const r = Math.min(cw, ch);
  // quarter circle
  ctx.fillStyle = mix(c.soft, c.paper, 0.4);
  ctx.fillRect(a[0], a[1], cw, ch);
  ctx.beginPath();
  ctx.moveTo(a[0], a[1] + ch);
  ctx.arc(a[0], a[1] + ch, r, -Math.PI / 2, 0);
  ctx.closePath();
  ctx.fillStyle = c.primary;
  ctx.fill();
  // full circle
  ctx.fillStyle = c.ink;
  ctx.fillRect(b[0], b[1], cw, ch);
  circle(ctx, b[0] + cw / 2, b[1] + ch / 2, r * 0.38, c.accent);
  // bars
  ctx.fillStyle = c.paper;
  ctx.fillRect(d[0], d[1], cw, ch);
  ctx.fillStyle = c.primary;
  const bars = 5;
  for (let i = 0; i < bars; i += 1) ctx.fillRect(d[0] + (cw / bars) * i + cw * 0.04, d[1] + ch * 0.12, cw / bars - cw * 0.08, ch * 0.76);
  // half disc
  ctx.fillStyle = c.accent;
  ctx.fillRect(e[0], e[1], cw, ch);
  ctx.beginPath();
  ctx.arc(e[0] + cw / 2, e[1] + ch, r * 0.46, Math.PI, 0);
  ctx.fillStyle = c.paper;
  ctx.fill();
}

// 3. Paper-cut hills under a sun, each layer casting a soft shadow.
function hills(ctx, { x, y, w, h }, c, rnd) {
  const s = Math.min(w, h);
  circle(ctx, x + w * (0.7 + rnd() * 0.1), y + h * 0.27, s * 0.13, c.accent);
  const layers = 4;
  for (let i = 0; i < layers; i += 1) {
    const base = y + h * (0.48 + i * 0.13);
    const amp = h * (0.07 - i * 0.008);
    const phase = rnd() * Math.PI * 2;
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.18)';
    ctx.shadowBlur = s * 0.03;
    ctx.shadowOffsetY = -s * 0.006;
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    for (let px = 0; px <= w; px += w / 40) ctx.lineTo(x + px, base + Math.sin((px / w) * Math.PI * 2 + phase) * amp);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
    ctx.fillStyle = mix(c.primary, c.ink, i / (layers + 1));
    ctx.fill();
    ctx.restore();
  }
}

const KINDS = [sunset, bauhaus, hills];

// Fills a (rounded) box with generated artwork.
export function drawShapes(ctx, box, colors, seed) {
  const rnd = random(seed);
  ctx.save();
  roundRect(ctx, box.x, box.y, box.w, box.h, box.radius ?? 0);
  ctx.clip();
  ctx.fillStyle = colors.soft;
  ctx.fillRect(box.x, box.y, box.w, box.h);
  KINDS[Math.floor(rnd() * KINDS.length)](ctx, box, colors, rnd);
  ctx.restore();
}

// A small grid of dots, for decoration.
export function dots(ctx, x, y, cols, rows, gap, r, color) {
  for (let i = 0; i < cols; i += 1) for (let j = 0; j < rows; j += 1) circle(ctx, x + i * gap, y + j * gap, r, color);
}

export { circle, stripes, alpha };
