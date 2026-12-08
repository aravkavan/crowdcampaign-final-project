// Typesetting on a canvas: pick the biggest font size that fits a box, wrap the words into
// even-looking lines, and draw them. Sizes are measured with the real font, so nothing spills.

export function setFont(ctx, spec, size) {
  ctx.font = `${spec.weight} ${Math.max(1, Math.round(size * 10) / 10)}px ${spec.stack}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${Math.round((spec.tracking ?? 0) * size * 10) / 10}px`;
}

function wrap(ctx, words, maxWidth) {
  const lines = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

// Height of a block of lines, from the top of the capitals to the bottom of the last line.
function measure(ctx, lines, size, lineHeight) {
  const cap = ctx.measureText('H').actualBoundingBoxAscent;
  const descent = lines.length ? Math.max(0, ctx.measureText(lines[lines.length - 1]).actualBoundingBoxDescent) : 0;
  const width = Math.max(0, ...lines.map((l) => ctx.measureText(l).width));
  return { cap, width, height: lines.length ? cap + (lines.length - 1) * size * lineHeight + descent : 0 };
}

function attempt(ctx, words, spec, size, box) {
  setFont(ctx, spec, size);
  const lines = wrap(ctx, words, box.maxWidth);
  const m = measure(ctx, lines, size, spec.lineHeight);
  const ok = lines.length <= box.maxLines && m.width <= box.maxWidth + 0.5 && m.height <= box.maxHeight;
  return { lines, size, spec, ...m, ok };
}

// Same number of lines, but as even as possible: "GRAB YOUR / FREE SAMPLE" beats "GRAB YOUR FREE / SAMPLE".
function balance(ctx, words, spec, best, maxWidth) {
  if (best.lines.length < 2) return best;
  setFont(ctx, spec, best.size);
  let lo = maxWidth * 0.5;
  let hi = maxWidth;
  let lines = best.lines;
  for (let i = 0; i < 12; i += 1) {
    const mid = (lo + hi) / 2;
    const tried = wrap(ctx, words, mid);
    if (tried.length === best.lines.length && Math.max(...tried.map((l) => ctx.measureText(l).width)) <= mid + 0.5) {
      lines = tried;
      hi = mid;
    } else {
      lo = mid;
    }
  }
  return { ...best, lines, ...measure(ctx, lines, best.size, spec.lineHeight) };
}

// Cut to maxLines and end with "…" (only for text far too long for its box).
function clipLines(ctx, result, maxLines, maxWidth) {
  if (result.lines.length <= maxLines) return result;
  const lines = result.lines.slice(0, maxLines);
  let last = `${lines[maxLines - 1]}…`;
  while (last.length > 1 && ctx.measureText(last).width > maxWidth) last = `${last.slice(0, -2).trimEnd()}…`;
  lines[maxLines - 1] = last;
  return { ...result, lines, ...measure(ctx, lines, result.size, result.spec.lineHeight) };
}

// box: { maxWidth, maxHeight, maxLines, min, max } in pixels. Returns lines, size and height.
export function fitText(ctx, text, spec, box) {
  const content = String(text ?? '').trim();
  const words = (spec.upper ? content.toUpperCase() : content).split(/\s+/).filter(Boolean);
  if (!words.length) return { lines: [], size: box.min, spec, cap: 0, width: 0, height: 0, ok: true };

  let best = attempt(ctx, words, spec, box.max, box);
  if (!best.ok) {
    best = null;
    let lo = box.min * 0.6; // allow a little smaller than min before giving up
    let hi = box.max;
    for (let i = 0; i < 16; i += 1) {
      const mid = (lo + hi) / 2;
      const tried = attempt(ctx, words, spec, mid, box);
      if (tried.ok) {
        best = tried;
        lo = mid;
      } else {
        hi = mid;
      }
    }
  }
  if (!best) {
    const smallest = attempt(ctx, words, spec, box.min * 0.6, box);
    return clipLines(ctx, smallest, box.maxLines, box.maxWidth);
  }
  return balance(ctx, words, spec, best, box.maxWidth);
}

// Draws a fitted block. top is where the capitals start; align is left, center or right.
export function drawText(ctx, block, x, top, { color, align = 'left', width = 0 }) {
  if (!block.lines.length) return;
  setFont(ctx, block.spec, block.size);
  ctx.fillStyle = color;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  block.lines.forEach((line, i) => {
    const w = ctx.measureText(line).width;
    const left = align === 'center' ? x + (width - w) / 2 : align === 'right' ? x + width - w : x;
    ctx.fillText(line, left, top + block.cap + i * block.size * block.spec.lineHeight);
  });
}
