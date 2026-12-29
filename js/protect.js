// Förhandsvisningen innan man har betalat: en bild i låg upplösning med vattenstämpeln inbränd.
// Då finns varken text att markera, ett rent CV att skriva ut eller ett lager att klicka bort.
import { PAGE_H, PAGE_W } from './render.js';

const MARK = 'Meritpärmen  ·  Förhandsvisning';

function drawMark(ctx) {
  ctx.save();
  ctx.font = '700 30px "Familjen Grotesk", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.translate(PAGE_W / 2, PAGE_H / 2);
  ctx.rotate(-Math.PI / 6);
  const step = ctx.measureText(MARK).width + 60;
  for (let row = -9; row <= 9; row += 1) {
    for (let col = -2; col <= 2; col += 1) {
      const x = col * step + (row % 2 ? step / 2 : 0);
      // Grått syns både på vitt papper och på mallarnas mörka fält.
      ctx.fillStyle = 'rgba(125, 134, 140, .4)';
      ctx.fillText(MARK, x, row * 82);
    }
  }
  ctx.restore();
}

const visible = (color) => !/^rgba\(.*,\s*0\)$/.test(color);

/** Ritar av en sida från renderPages. host är samma mätyta. width: bildens bredd i pixlar. */
export async function flatten(page, host, width = PAGE_W) {
  await Promise.all([...page.querySelectorAll('img')].map((img) => img.decode().catch(() => {})));
  await document.fonts.load('700 30px "Familjen Grotesk"', MARK).catch(() => {});
  const scale = Math.min(PAGE_W, width) / PAGE_W;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(PAGE_W * scale);
  canvas.height = Math.round(PAGE_H * scale);
  canvas.className = 'flat';
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  host.append(page);
  try {
    paint(ctx, page);
  } finally {
    page.remove();
  }
  drawMark(ctx);
  return canvas;
}

function paint(ctx, page) {
  const origin = page.getBoundingClientRect();
  const fill = (color, x, y, w, h, radius = 0) => {
    if (!visible(color) || w <= 0 || h <= 0) return;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();
  };

  for (const node of [page, ...page.querySelectorAll('*')]) {
    const cs = getComputedStyle(node);
    const rect = node.getBoundingClientRect();
    const { width: w, height: h } = rect;
    const x = rect.left - origin.left;
    const y = rect.top - origin.top;
    if (node.tagName === 'MARK') {
      for (const r of node.getClientRects()) fill('#ffe25c', r.left - origin.left, r.top - origin.top, r.width, r.height);
      continue;
    }
    const value = parseFloat(cs.borderTopLeftRadius);
    const radius = Math.min(cs.borderTopLeftRadius.endsWith('%') ? (w * value) / 100 : value, w / 2, h / 2);
    fill(cs.backgroundColor, x, y, w, h, radius);
    const bw = (side) => parseFloat(cs[`border${side}Width`]);
    fill(cs.borderTopColor, x, y, w, bw('Top'));
    fill(cs.borderBottomColor, x, y + h - bw('Bottom'), w, bw('Bottom'));
    fill(cs.borderLeftColor, x, y, bw('Left'), h);
    fill(cs.borderRightColor, x + w - bw('Right'), y, bw('Right'), h);
    if (node.tagName === 'IMG' && node.naturalWidth) {
      const side = Math.min(node.naturalWidth, node.naturalHeight);
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, radius);
      ctx.clip();
      ctx.drawImage(node, (node.naturalWidth - side) / 2, (node.naturalHeight - side) / 2, side, side, x, y, w, h);
      ctx.restore();
    }
  }

  const walker = document.createTreeWalker(page, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  ctx.textBaseline = 'alphabetic';
  // Stänger av ligaturer, precis som i css/cv.css.
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0.001px';
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const cs = getComputedStyle(node.parentElement);
    ctx.font = `${Number(cs.fontWeight) >= 600 ? 700 : 400} ${cs.fontSize} ${cs.fontFamily}`;
    ctx.fillStyle = cs.color;
    const m = ctx.measureText('x');
    const ascent = m.fontBoundingBoxAscent / (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent);
    const put = (start, end) => {
      range.setStart(node, start);
      range.setEnd(node, end);
      const rects = [...range.getClientRects()].filter((r) => r.width);
      // Ord som webbläsaren har brutit mitt i ritas tecken för tecken.
      if (rects.length > 1 && end - start > 1) for (let i = start; i < end; i += 1) put(i, i + 1);
      else if (rects[0]) ctx.fillText(node.data.slice(start, end), rects[0].left - origin.left, rects[0].top - origin.top + rects[0].height * ascent);
    };
    for (const word of node.data.matchAll(/\S+/g)) put(word.index, word.index + word[0].length);
  }
}

/** Sidan som får visas: den riktiga när CV:t eller brevet är betalt, annars en vattenstämplad bild. width: hur stor den ska visas. */
export async function guard(page, host, locked, width, label = 'Förhandsvisning av ditt CV') {
  if (!locked) return page;
  // Små miniatyrer får små bilder, så att de inte går att förstora till något användbart.
  const canvas = await flatten(page, host, width < 260 ? width * 2 : PAGE_W);
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', label);
  return canvas;
}

/** Högerklick, långtryck och dra-och-släpp ska inte spara bilden. */
for (const type of ['contextmenu', 'dragstart', 'selectstart']) {
  document.addEventListener(type, (ev) => { if (ev.target.closest?.('.sheet')?.querySelector('.flat')) ev.preventDefault(); });
}
