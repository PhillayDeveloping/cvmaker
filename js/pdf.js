// Gör en PDF med riktig, markerbar text genom att läsa av de färdiga sidorna i webbläsaren.
import { FONTS, fileName, lookOf } from './model.js';
import { PAGE_W, loadCvFonts, renderPages } from './render.js';

const PT = 0.75; // CSS-pixel till punkt
const W = 595.2756;
const H = 841.8898;
const LAYOUT = { liga: false, clig: false, calt: false, dlig: false };

export class UnsupportedText extends Error {}

const scripts = new Map();
function loadScript(path) {
  if (!scripts.has(path)) {
    scripts.set(path, new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = new URL(path, import.meta.url);
      s.onload = resolve;
      s.onerror = () => {
        scripts.delete(path);
        s.remove();
        reject(new Error(`Kunde inte läsa in ${path}`));
      };
      document.head.append(s);
    }));
  }
  return scripts.get(path);
}

const fetchBytes = async (path) => {
  const res = await fetch(new URL(path, import.meta.url));
  if (!res.ok) throw new Error(`Kunde inte läsa in ${path}`);
  return res.arrayBuffer();
};

function parseColor(value) {
  const n = value.match(/[\d.]+/g)?.map(Number);
  if (!n || n.length < 3 || n[3] === 0) return null;
  return n.slice(0, 3).map((x) => x / 255);
}

/** Rektangel med runda hörn som SVG-bana. En kvadrat med radien halva sidan blir en cirkel. */
function roundedRect(w, h, r) {
  const c = r * 0.4477; // Avståndet från hörnet till bézierkurvans kontrollpunkt
  return `M${r},0 L${w - r},0 C${w - c},0 ${w},${c} ${w},${r} L${w},${h - r} C${w},${h - c} ${w - c},${h} ${w - r},${h} `
    + `L${r},${h} C${c},${h} 0,${h - c} 0,${h - r} L0,${r} C0,${c} ${c},0 ${r},0 Z`;
}

/** Beskär bilden som object-fit: cover och ger den rund form. */
async function roundPhoto(img) {
  await img.decode();
  const size = 480;
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const ctx = canvas.getContext('2d');
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
  ctx.clip();
  const side = Math.min(img.naturalWidth, img.naturalHeight);
  ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, size, size);
  return canvas.toDataURL('image/png');
}

export async function createPdf(cv, host) {
  await Promise.all([loadScript('../vendor/pdf-lib.min.js'), loadScript('../vendor/fontkit.umd.min.js'), loadCvFonts(cv)]);
  const P = window.PDFLib;
  const doc = await P.PDFDocument.create();
  doc.registerFontkit(window.fontkit);
  doc.setTitle(fileName(cv, 'pdf').replace(/\.pdf$/, ''), { showInWindowTitleBar: true });
  if (cv.contact.name.trim()) doc.setAuthor(cv.contact.name.trim());
  doc.setLanguage(cv.design.lang === 'en' ? 'en' : 'sv-SE');
  doc.setCreator('Meritpärmen');
  doc.setProducer('Meritpärmen');

  // Fyra filer per typsnitt: normal/fet x latin/latin-ext. De bäddas in först när de används.
  // woff och inte woff2: fontkit klarar inte att plocka ut enskilda tecken ur woff2.
  const base = FONTS[lookOf(cv.design).font].file;
  const fonts = {};
  await Promise.all([400, 700].flatMap((w) => ['latin', 'latin-ext'].map(async (set) => {
    const bytes = await fetchBytes(`../fonts/${base}-${set}-${w}-normal.woff`);
    fonts[`${w}-${set}`] = { bytes, probe: window.fontkit.create(new Uint8Array(bytes)), embedded: null };
  })));
  const fontFor = (char, weight) => {
    const cp = char.codePointAt(0);
    for (const set of ['latin', 'latin-ext']) {
      const f = fonts[`${weight}-${set}`];
      if (f.probe.hasGlyphForCodePoint(cp)) return f;
    }
    throw new UnsupportedText(char);
  };

  const pages = renderPages(cv, host);
  host.append(...pages);
  try {
    for (const dom of pages) {
      const page = doc.addPage([W, H]);
      await drawPage(dom, page);
    }
  } finally {
    pages.forEach((p) => p.remove());
  }
  // Går något fel inne i fontkit svarar doc.save() aldrig. Ge upp i så fall, så att reservvägen kan ta vid.
  const bytes = await Promise.race([
    doc.save(),
    new Promise((_, reject) => { setTimeout(() => reject(new Error('PDF:en tog för lång tid')), 20_000); }),
  ]);
  return new Blob([bytes], { type: 'application/pdf' });

  async function drawPage(dom, page) {
    const origin = dom.getBoundingClientRect();
    const k = (PAGE_W / origin.width) * PT;
    const box = (r) => ({ x: (r.left - origin.left) * k, y: H - (r.bottom - origin.top) * k, width: r.width * k, height: r.height * k });
    const keys = new Map();
    const measure = document.createElement('canvas').getContext('2d');

    // 1. Bakgrunder, linjer och bilder
    for (const node of [dom, ...dom.querySelectorAll('*')]) {
      const cs = getComputedStyle(node);
      const rect = node.getBoundingClientRect();
      const { left, top, right, bottom, width, height } = rect;
      const bg = parseColor(cs.backgroundColor);
      if (bg && width && height) {
        const value = parseFloat(cs.borderTopLeftRadius);
        const radius = Math.min(cs.borderTopLeftRadius.endsWith('%') ? (width * value) / 100 : value, width / 2, height / 2) * k;
        const b = box(rect);
        if (radius > 0) page.drawSvgPath(roundedRect(b.width, b.height, radius), { x: b.x, y: b.y + b.height, color: P.rgb(...bg) });
        else page.drawRectangle({ ...b, color: P.rgb(...bg) });
      }
      const line = (side, r) => {
        const color = parseColor(cs[`border${side}Color`]);
        if (color && r.width > 0 && r.height > 0) page.drawRectangle({ ...box({ ...r, bottom: r.top + r.height }), color: P.rgb(...color) });
      };
      const bw = (side) => parseFloat(cs[`border${side}Width`]);
      line('Top', { left, top, width, height: bw('Top') });
      line('Bottom', { left, top: bottom - bw('Bottom'), width, height: bw('Bottom') });
      line('Left', { left, top, width: bw('Left'), height });
      line('Right', { left: right - bw('Right'), top, width: bw('Right'), height });
      if (node.tagName === 'IMG') page.drawImage(await doc.embedPng(await roundPhoto(node)), box(rect));
    }

    // 2. Text, ord för ord på exakt samma plats som på skärmen
    const walker = document.createTreeWalker(dom, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const cs = getComputedStyle(node.parentElement);
      const weight = Number(cs.fontWeight) >= 600 ? 700 : 400;
      const sizePx = parseFloat(cs.fontSize);
      const color = parseColor(cs.color);
      measure.font = `${weight} ${sizePx}px ${cs.fontFamily}`;
      const m = measure.measureText('x');
      const ascentShare = m.fontBoundingBoxAscent / (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent);

      for (const word of node.data.matchAll(/\S+\s?/g)) {
        for (const run of await splitRuns(word[0], word.index, node, weight)) {
          range.setStart(node, run.start);
          range.setEnd(node, run.start + run.text.trimEnd().length);
          const rect = range.getClientRects()[0];
          if (!rect || !rect.width) continue;
          const y = H - (rect.top - origin.top + rect.height * ascentShare) * k;
          drawRun(page, keys, run, (rect.left - origin.left) * k, y, sizePx * PT, color);
        }
      }
    }

    // 3. Klickbara länkar
    for (const a of dom.querySelectorAll('a[href]')) {
      for (const r of a.getClientRects()) {
        const b = box(r);
        page.node.addAnnot(doc.context.register(doc.context.obj({
          Type: 'Annot', Subtype: 'Link', Border: [0, 0, 0], Rect: [b.x, b.y, b.x + b.width, b.y + b.height],
          A: { Type: 'Action', S: 'URI', URI: P.PDFHexString.of([...a.href].map((c) => c.charCodeAt(0).toString(16).padStart(2, '0')).join('')) },
        })));
      }
    }
  }

  /** Delar ett ord där typsnittsfilen byts (t.ex. Ł) eller där webbläsaren har brutit mitt i ordet. */
  async function splitRuns(text, index, node, weight) {
    const runs = [];
    const range = document.createRange();
    let offset = index;
    for (const raw of text) {
      const char = /\s/.test(raw) ? ' ' : raw;
      const font = char === ' ' && runs.length ? runs.at(-1).font : fontFor(char, weight);
      font.embedded ??= await doc.embedFont(font.bytes, { subset: true, features: LAYOUT });
      range.setStart(node, offset);
      range.setEnd(node, offset + raw.length);
      const top = char === ' ' ? null : range.getClientRects()[0]?.top;
      const last = runs.at(-1);
      if (last && last.font === font && (top == null || Math.abs(top - last.top) < 2)) last.text += char;
      else runs.push({ text: char, font, start: offset, top });
      offset += raw.length;
    }
    return runs;
  }

  function drawRun(page, keys, run, x, y, size, color) {
    const { embedded } = run.font;
    if (!keys.has(embedded)) keys.set(embedded, page.node.newFontDictionary(embedded.name, embedded.ref));
    const { font } = embedded.embedder;
    const { glyphs, positions } = font.layout(run.text, LAYOUT);
    const hex = embedded.encodeText(run.text).asString();
    // Kerning: TJ-operatorn flyttar nästa tecken lika mycket som webbläsaren gör.
    const parts = doc.context.obj([]);
    let chunk = '';
    glyphs.forEach((g, i) => {
      chunk += hex.slice(i * 4, i * 4 + 4);
      const diff = ((g.advanceWidth - positions[i].xAdvance) * 1000) / font.unitsPerEm;
      if (Math.abs(diff) > 0.5 || i === glyphs.length - 1) {
        parts.push(P.PDFHexString.of(chunk));
        if (i < glyphs.length - 1) parts.push(P.PDFNumber.of(Math.round(diff)));
        chunk = '';
      }
    });
    page.pushOperators(
      P.beginText(),
      P.setFillingRgbColor(...color),
      P.setFontAndSize(keys.get(embedded), size),
      P.setTextMatrix(1, 0, 0, 1, x, y),
      P.PDFOperator.of('TJ', [parts]),
      P.endText(),
    );
  }
}

export function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
