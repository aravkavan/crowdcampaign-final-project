// Getting the poster out: a full-size PNG, or the browser's print dialog (choose "Save as PDF").
import { imageSrc } from '../../api.js';
import { SIZES, drawPoster } from './render.js';

// Pictures are fetched once and kept: fetching (not <img crossorigin>) keeps the canvas exportable.
const pictures = new Map();

export function loadArt(path) {
  const url = imageSrc(path);
  if (!pictures.has(url)) {
    const job = (async () => {
      const res = await fetch(url);
      if (!res.ok) throw new Error('The picture could not be loaded.');
      const img = new Image();
      img.src = URL.createObjectURL(await res.blob());
      await img.decode();
      return img;
    })();
    job.catch(() => pictures.delete(url));
    pictures.set(url, job);
  }
  return pictures.get(url);
}

const slug = (text) =>
  String(text ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'campaign';

export function posterFileName(campaign, design) {
  return `${slug(campaign.brand)}-${slug(campaign.title)}-${design.size}.png`;
}

// The poster size prints at double resolution; social sizes are exact pixel sizes.
export function posterBlob(design, art, seed) {
  const canvas = document.createElement('canvas');
  drawPoster(canvas, design, { art, seed, scale: design.size === 'poster' ? 2 : 1 });
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The PNG could not be made.'))), 'image/png');
  });
}

export function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

// Prints the poster on a page of exactly its shape, from a hidden frame (no pop-up needed).
export function printBlob(blob, design) {
  const size = SIZES[design.size] ?? SIZES.poster;
  const url = URL.createObjectURL(blob);
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.append(frame);
  const doc = frame.contentDocument;
  doc.open();
  doc.write(
    `<!doctype html><html><head><title>Poster</title><style>@page{size:${size.w}px ${size.h}px;margin:0}` +
      'html,body{margin:0;padding:0}img{display:block;width:100%;height:auto}</style></head>' +
      `<body><img alt="" src="${url}"></body></html>`,
  );
  doc.close();
  const img = doc.querySelector('img');
  const go = () => {
    frame.contentWindow.focus();
    frame.contentWindow.print();
    setTimeout(() => {
      frame.remove();
      URL.revokeObjectURL(url);
    }, 60_000);
  };
  if (img.complete) go();
  else img.addEventListener('load', go, { once: true });
}
