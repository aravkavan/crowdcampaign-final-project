// Draws a poster on a canvas. The same function makes the live preview, the PNG download, the
// print/PDF copy and the picture in the brand report, so they always match. The words are typeset
// here in real fonts (never painted by the AI), and every text colour is picked by contrast.
import { contrast, mix, readableColors, textOn } from './color.js';
import { bodyFont, displayFont } from './fonts.js';
import { circle, dots, drawShapes, random, roundRect, stripes } from './shapes.js';
import { drawText, fitText } from './text.js';

export const SIZES = {
  poster: { label: 'Poster', note: '2:3', w: 1200, h: 1800 },
  post: { label: 'Instagram post', note: '1:1', w: 1080, h: 1080 },
  story: { label: 'Story', note: '9:16', w: 1080, h: 1920 },
  banner: { label: 'Banner', note: '16:9', w: 1920, h: 1080 },
};

export const TEMPLATES = {
  headline: { label: 'Big headline', art: true },
  split: { label: 'Split', art: true },
  band: { label: 'Picture + colour card', art: true },
  type: { label: 'Words only', art: false },
};

// Everything a template needs: size, unit (1% of the short side), margin, colours, fonts, words.
function frame(design, W, H) {
  const u = Math.min(W, H) / 100;
  const shape = W / H > 1.25 ? 'wide' : H / W > 1.25 ? 'tall' : 'square';
  return {
    W,
    H,
    u,
    shape,
    m: (shape === 'wide' ? 6 : 7) * u,
    c: readableColors(design.colors),
    copy: design.copy ?? {},
    display: displayFont(design.font),
    body: bodyFont(400),
    label: bodyFont(700, { upper: true, tracking: 0.16, lineHeight: 1.2 }),
    cta: bodyFont(700, { upper: true, tracking: 0.06, lineHeight: 1.1 }),
  };
}

const soft = (text, bg) => mix(text, bg, 0.12); // body text: a touch quieter, still high contrast

// A picture scaled to fill a box (cropping the edges), or generated artwork when there is none.
function artBox(ctx, f, box, art, seed) {
  if (!art) {
    drawShapes(ctx, box, f.c, seed);
    return;
  }
  const iw = art.naturalWidth || art.width;
  const ih = art.naturalHeight || art.height;
  const scale = Math.max(box.w / iw, box.h / ih);
  ctx.save();
  roundRect(ctx, box.x, box.y, box.w, box.h, box.radius ?? 0);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(art, box.x + (box.w - iw * scale) / 2, box.y + (box.h - ih * scale) / 2, iw * scale, ih * scale);
  ctx.restore();
}

function brandLabel(ctx, f, x, y, color, maxWidth) {
  const block = fitText(ctx, f.copy.brand, f.label, { maxWidth, maxHeight: 4 * f.u, maxLines: 1, min: 1.8 * f.u, max: 2.4 * f.u });
  drawText(ctx, block, x, y, { color });
  return block;
}

// The brand name on a small paper-coloured tag, for posters where it sits on the picture.
function brandChip(ctx, f, x, y, align = 'left') {
  const { u, c } = f;
  const block = fitText(ctx, f.copy.brand, f.label, { maxWidth: f.W * 0.5, maxHeight: 4 * u, maxLines: 1, min: 1.7 * u, max: 2.1 * u });
  if (!block.lines.length) return;
  const w = block.width + 3.6 * u;
  const h = block.cap + 2.6 * u;
  const left = align === 'right' ? x - w : x;
  roundRect(ctx, left, y, w, h, 0.9 * u);
  ctx.fillStyle = c.paper;
  ctx.fill();
  drawText(ctx, block, left, y + 1.3 * u, { color: c.ink, align: 'center', width: w });
}

// The call-to-action button. Its colour must stand out from the surface it sits on.
function ctaPill(ctx, f, x, y, surface, { height, maxWidth, align = 'left' }) {
  const { c } = f;
  if (!f.copy.cta?.trim()) return;
  const bg = contrast(c.accent, surface) >= 1.8 ? c.accent : textOn(surface, [c.paper, c.ink]);
  const pad = height * 0.55;
  const block = fitText(ctx, f.copy.cta, f.cta, { maxWidth: maxWidth - pad * 2, maxHeight: height * 0.5, maxLines: 1, min: height * 0.22, max: height * 0.34 });
  const w = Math.min(maxWidth, block.width + pad * 2);
  const left = align === 'right' ? x - w : x;
  roundRect(ctx, left, y, w, height, height / 2);
  ctx.fillStyle = bg;
  ctx.fill();
  drawText(ctx, block, left, y + (height - block.cap) / 2, { color: textOn(bg, [c.paper, c.ink]), align: 'center', width: w });
}

// Headline then line (on `surface`), the line getting whatever room is left above `bottom`.
// anchor 'bottom' pushes the pair down to sit just above `bottom`. Returns where it started.
function words(ctx, f, x, top, bottom, width, color, surface, { headMax, headLines, headMaxSize, headMinSize, anchor = 'top' }) {
  const { u } = f;
  const gap = 3.6 * u;
  const head = fitText(ctx, f.copy.headline, f.display, {
    maxWidth: width,
    maxHeight: Math.min(headMax, bottom - top),
    maxLines: headLines,
    min: headMinSize ?? 5.5 * u,
    max: headMaxSize,
  });
  const room = bottom - top - head.height - gap;
  const line =
    room > 2.4 * u
      ? fitText(ctx, f.copy.line, f.body, { maxWidth: width * 0.94, maxHeight: Math.min(room, 13 * u), maxLines: 3, min: 2.3 * u, max: 3.1 * u })
      : null;
  const total = head.height + (line?.lines.length ? gap + line.height : 0);
  const start = anchor === 'bottom' ? Math.max(top, bottom - total) : top;
  drawText(ctx, head, x, start, { color });
  if (line) drawText(ctx, line, x, start + head.height + gap, { color: soft(color, surface) });
  return start;
}

// 1. Big headline: brand, giant headline, the picture, then the line and the button.
function headlineTemplate(ctx, f, art, seed) {
  const { W, H, u, m, c, shape } = f;
  ctx.fillStyle = c.paper;
  ctx.fillRect(0, 0, W, H);
  const labelColor = contrast(c.primary, c.paper) >= 3 ? c.primary : c.ink;
  const pillH = 7 * u;

  if (shape === 'wide') {
    const colW = W * 0.47 - m;
    const label = brandLabel(ctx, f, m, m, labelColor, colW);
    const top = m + label.cap + 7 * u;
    words(ctx, f, m, top, H - m - pillH - 5 * u, colW, c.ink, c.paper, { headMax: H * 0.5, headLines: 4, headMaxSize: 17 * u });
    ctaPill(ctx, f, m, H - m - pillH, c.paper, { height: pillH, maxWidth: colW });
    artBox(ctx, f, { x: W * 0.52, y: m, w: W * 0.48 - m, h: H - 2 * m, radius: 2.4 * u }, art, seed);
    return;
  }

  const inner = W - 2 * m;
  const label = brandLabel(ctx, f, m, m, labelColor, inner * 0.75);
  circle(ctx, W - m - 1.3 * u, m + label.cap / 2, 1.3 * u, c.accent);
  const line = fitText(ctx, f.copy.line, f.body, { maxWidth: inner * 0.58, maxHeight: 13 * u, maxLines: 3, min: 2.4 * u, max: 3.1 * u });
  const bottomH = Math.max(line.height, pillH);
  const bottomTop = H - m - bottomH;
  const headTop = m + label.cap + 6 * u;
  const head = fitText(ctx, f.copy.headline, f.display, {
    maxWidth: inner,
    maxHeight: H * (shape === 'tall' ? 0.3 : 0.27),
    maxLines: shape === 'tall' ? 4 : 3,
    min: 6 * u,
    max: 21 * u,
  });
  drawText(ctx, head, m, headTop, { color: c.ink });
  const artTop = headTop + head.height + 5 * u;
  const artH = bottomTop - 5 * u - artTop;
  if (artH > 12 * u) artBox(ctx, f, { x: m, y: artTop, w: inner, h: artH, radius: 2.4 * u }, art, seed);
  drawText(ctx, line, m, bottomTop + (bottomH - line.height) / 2, { color: soft(c.ink, c.paper) });
  ctaPill(ctx, f, W - m, bottomTop + (bottomH - pillH) / 2, c.paper, { height: pillH, maxWidth: inner * 0.38, align: 'right' });
}

// 2. Split: the picture on one half, a block of the main colour with the words on the other.
function splitTemplate(ctx, f, art, seed) {
  const { W, H, u, m, c, shape } = f;
  const onPrimary = textOn(c.primary, [c.paper, c.ink]);
  const stripe = 1.2 * u;
  const pillH = 7 * u;

  if (shape === 'wide') {
    const half = W * 0.5;
    artBox(ctx, f, { x: 0, y: 0, w: half, h: H }, art, seed);
    ctx.fillStyle = c.accent;
    ctx.fillRect(half, 0, stripe, H);
    ctx.fillStyle = c.primary;
    ctx.fillRect(half + stripe, 0, W - half - stripe, H);
    brandChip(ctx, f, m, m);
    const x = half + stripe + m;
    words(ctx, f, x, m + 2 * u, H - m - pillH - 5 * u, W - x - m, onPrimary, c.primary, { headMax: H * 0.52, headLines: 4, headMaxSize: 16 * u });
    ctaPill(ctx, f, x, H - m - pillH, c.primary, { height: pillH, maxWidth: W - x - m });
    return;
  }

  const artH = H * (shape === 'tall' ? 0.52 : 0.48);
  artBox(ctx, f, { x: 0, y: 0, w: W, h: artH }, art, seed);
  ctx.fillStyle = c.accent;
  ctx.fillRect(0, artH, W, stripe);
  ctx.fillStyle = c.primary;
  ctx.fillRect(0, artH + stripe, W, H - artH - stripe);
  brandChip(ctx, f, m, m);
  const top = artH + stripe + m * 0.9;
  const bottom = H - m - pillH - 4 * u;
  words(ctx, f, m, top, bottom, W - 2 * m, onPrimary, c.primary, {
    headMax: (bottom - top) * 0.66,
    headLines: shape === 'tall' ? 4 : 3,
    headMaxSize: 17 * u,
  });
  ctaPill(ctx, f, m, H - m - pillH, c.primary, { height: pillH, maxWidth: W - 2 * m });
}

// 3. Picture + colour card: the picture fills the poster, the words sit on a floating card.
function bandTemplate(ctx, f, art, seed) {
  const { W, H, u, m, c, shape } = f;
  artBox(ctx, f, { x: 0, y: 0, w: W, h: H }, art, seed);
  const onPrimary = textOn(c.primary, [c.paper, c.ink]);
  const pad = 5 * u;
  const pillH = 6.6 * u;
  const kicker = 1 * u;
  const cardW = shape === 'wide' ? W * 0.44 : W - 2 * m;
  const inner = cardW - 2 * pad;

  const head = fitText(ctx, f.copy.headline, f.display, {
    maxWidth: inner,
    maxHeight: shape === 'wide' ? H * 0.4 : H * (shape === 'tall' ? 0.2 : 0.19),
    maxLines: shape === 'square' ? 2 : 3,
    min: 5 * u,
    max: 14 * u,
  });
  const line = fitText(ctx, f.copy.line, f.body, { maxWidth: inner, maxHeight: 10 * u, maxLines: shape === 'square' ? 2 : 3, min: 2.3 * u, max: 2.9 * u });
  const lineGap = line.lines.length ? 3 * u + line.height : 0;
  const contentH = kicker + 3 * u + head.height + lineGap + 4 * u + pillH;
  const cardH = shape === 'wide' ? H - 2 * m : contentH + 2 * pad;
  const cardX = m;
  const cardY = shape === 'wide' ? m : H - m - cardH;

  brandChip(ctx, f, shape === 'wide' ? W - m : m, m, shape === 'wide' ? 'right' : 'left');
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
  ctx.shadowBlur = 5 * u;
  ctx.shadowOffsetY = 1.2 * u;
  roundRect(ctx, cardX, cardY, cardW, cardH, 2.4 * u);
  ctx.fillStyle = c.primary;
  ctx.fill();
  ctx.restore();

  let y = cardY + pad;
  ctx.fillStyle = contrast(c.accent, c.primary) >= 1.8 ? c.accent : onPrimary;
  ctx.fillRect(cardX + pad, y, 12 * u, kicker);
  y += kicker + 3 * u;
  drawText(ctx, head, cardX + pad, y, { color: onPrimary });
  y += head.height + 3 * u;
  drawText(ctx, line, cardX + pad, y, { color: soft(onPrimary, c.primary) });
  ctaPill(ctx, f, cardX + pad, cardY + cardH - pad - pillH, c.primary, { height: pillH, maxWidth: inner });
}

// 4. Words only: no picture, a giant headline and a few bold shapes. Needs no AI at all.
function typeTemplate(ctx, f, seed) {
  const { W, H, u, m, c, shape } = f;
  const rnd = random(seed);
  ctx.fillStyle = c.paper;
  ctx.fillRect(0, 0, W, H);

  // Shapes stay clear of the words: top right on tall and square posters, the right side on banners.
  const r = shape === 'wide' ? H * 0.42 : W * (shape === 'tall' ? 0.34 : 0.26);
  const cx = W * 0.86;
  const cy = shape === 'wide' ? H * 0.5 : H * (shape === 'tall' ? 0.13 : 0.15);
  circle(ctx, cx, cy, r, c.primary);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  stripes(ctx, cx - r, cy + r * 0.1, r * 2, r, r * 0.16, r * 0.065, c.paper);
  ctx.restore();
  const angle = Math.PI * (0.62 + rnd() * 0.2);
  circle(ctx, cx + Math.cos(angle) * r, cy + Math.sin(angle) * r, r * 0.19, c.accent);

  const labelColor = contrast(c.primary, c.paper) >= 3 ? c.primary : c.ink;
  const colW = shape === 'wide' ? W * 0.6 - m : W - 2 * m;
  const label = brandLabel(ctx, f, m, m, labelColor, shape === 'wide' ? colW : W * 0.45);
  const pillH = 7 * u;
  const headTop = shape === 'wide' ? m + label.cap + 11 * u : H * (shape === 'tall' ? 0.38 : 0.43);
  const start = words(ctx, f, m, headTop, H - m - pillH - 6 * u, colW, c.ink, c.paper, {
    headMax: shape === 'wide' ? H * 0.5 : H * (shape === 'tall' ? 0.34 : 0.28),
    headLines: shape === 'tall' ? 5 : 3,
    headMaxSize: 26 * u,
    headMinSize: 6 * u,
    anchor: 'bottom',
  });
  ctx.fillStyle = c.accent;
  ctx.fillRect(m, start - 4.5 * u, 14 * u, 1 * u);
  ctaPill(ctx, f, m, H - m - pillH, c.paper, { height: pillH, maxWidth: colW });
  if (shape !== 'wide') dots(ctx, W - m - 9 * u, H - m - pillH / 2 - 3 * u, 4, 3, 3 * u, 0.55 * u, mix(c.soft, c.ink, 0.25));
}

const DRAW = { headline: headlineTemplate, split: splitTemplate, band: bandTemplate };

// design: { template, size, font, colors, copy: { headline, line, cta, brand } }.
// art: a loaded picture (or null for generated shapes). scale 2 gives a print-quality file.
export function drawPoster(canvas, design, { art = null, seed = 1, scale = 1 } = {}) {
  const size = SIZES[design.size] ?? SIZES.poster;
  canvas.width = Math.round(size.w * scale);
  canvas.height = Math.round(size.h * scale);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  const f = frame(design, size.w, size.h);
  if (design.template === 'type') typeTemplate(ctx, f, seed);
  else (DRAW[design.template] ?? headlineTemplate)(ctx, f, art, seed);
}
