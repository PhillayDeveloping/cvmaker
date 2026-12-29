// Bygger A4-sidor av ett CV eller ett personligt brev. Samma sidor används i förhandsvisningen, på startsidan, vid utskrift och i PDF:en.
import { FONTS, LABELS, SIZES, TEMPLATES, displayUrl, formatPeriod, hasText, initials, isEmpty, isLetter, lookOf, parseText, safeUrl } from './model.js';

export const PAGE_W = 793.7008; // 210 mm i CSS-pixlar
export const PAGE_H = 1122.5197; // 297 mm

const SIDE_SECTIONS = ['skills', 'languages'];

function el(cls, content, tag = 'div') {
  const node = document.createElement(tag);
  node.className = cls;
  for (const c of [content].flat()) if (c != null && c !== '') node.append(c);
  return node;
}

function link(href, text) {
  if (!href) return text;
  const a = el('cv-link', text, 'a');
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener';
  return a;
}

/** Blandar en accentfärg med vitt. amount 0 = vitt, 1 = full färg. */
function tint(hex, amount) {
  const ch = [1, 3, 5].map((i) => Math.round(255 + (parseInt(hex.slice(i, i + 2), 16) - 255) * amount));
  return `rgb(${ch.join(', ')})`;
}

/* ---------- Innehåll till block ---------- */

function contactItems(cv, L) {
  const c = cv.contact;
  const items = [];
  const add = (v, node) => v.trim() && items.push(el('cv-contact-item', node ?? v.trim(), 'span'));
  add(c.phone);
  add(c.email, link(/^\S+@\S+$/.test(c.email.trim()) ? `mailto:${c.email.trim()}` : '', c.email.trim()));
  add(c.city);
  add(c.linkedin, link(safeUrl(c.linkedin), displayUrl(c.linkedin)));
  add(c.web, link(safeUrl(c.web), displayUrl(c.web)));
  add(c.license, `${L.license} ${c.license.trim()}`);
  return items;
}

const textBlocks = (text) => parseText(text).map((p) =>
  (p.bullet ? el('cv-li', [el('cv-dot', '•', 'span'), el('cv-t', p.text)]) : el('cv-p', el('cv-t', p.text))));

function entryBlocks(entries, lang) {
  return entries.filter(hasText).flatMap((e) => {
    const place = [e.org, e.city].map((s) => s.trim()).filter(Boolean).join(', ');
    const title = e.title.trim();
    const head = el('cv-entry', [
      el('cv-when', formatPeriod(e, lang)),
      el('cv-what', [el('cv-title', title || place), title && place ? el('cv-org', place) : null]),
    ]);
    const desc = textBlocks(e.desc);
    if (desc.length) head.dataset.keep = '1';
    desc.forEach((d) => d.classList.add('cv-in'));
    return [head, ...desc];
  });
}

const plain = (node) => el('cv-p', el('cv-t', node));

const builders = {
  profile: (cv) => textBlocks(cv.profile),
  work: (cv, L, lang) => entryBlocks(cv.work, lang),
  education: (cv, L, lang) => entryBlocks(cv.education, lang),
  volunteer: (cv, L, lang) => entryBlocks(cv.volunteer, lang),
  skills: (cv, L, lang, side) => (side ? cv.skills.map(plain) : cv.skills.length ? [plain(cv.skills.join(', '))] : []),
  languages: (cv, L, lang, side) => {
    const list = cv.languages.filter(hasText);
    if (side) return list.map((l) => el('cv-pair', [el('cv-title', l.name.trim()), el('cv-org', L.levels[l.level])]));
    return list.length ? [plain(list.map((l) => `${l.name.trim()} (${L.levels[l.level]})`).join(', '))] : [];
  },
  courses: (cv) => cv.courses.filter(hasText).map((c) => el('cv-entry cv-tight', [
    el('cv-when', c.year.trim()),
    el('cv-what', el('cv-t', [c.title, c.org].map((s) => s.trim()).filter(Boolean).join(', '))),
  ])),
  references: (cv, L) => {
    if (cv.references.mode === 'request') return [plain(L.onRequest)];
    if (cv.references.mode === 'list') {
      return cv.references.people.filter(hasText).map((p) => {
        const name = [p.name, p.role].map((s) => s.trim()).filter(Boolean).join(', ');
        const reach = [p.phone, p.email].map((s) => s.trim()).filter(Boolean).join(', ');
        return el('cv-pair', [el('cv-title', name || reach), name && reach ? el('cv-org', reach) : null]);
      });
    }
    return [];
  },
  other: (cv) => textBlocks(cv.other.text),
};

const today = () => new Date().toLocaleDateString('sv-SE', { day: 'numeric', month: 'long', year: 'numeric' });

/** Brevets text: mottagare och datum, rubrik, stycken och namnet under hälsningen. */
function letterBlocks(doc) {
  const [company, person, city, name] = [doc.company, doc.person, doc.contact.city, doc.contact.name].map((s) => s.trim());
  const to = el('cv-to', [
    el('cv-what', [company || person ? el('cv-title', company || person) : null, company && person ? el('cv-org', person) : null]),
    el('cv-when', [city, today()].filter(Boolean).join(', ')),
  ]);
  to.dataset.section = 'to';
  const subject = doc.subject.trim() ? el('cv-subject', doc.subject.trim()) : null;
  const text = textBlocks(doc.text);
  if (text.length && name) {
    text.at(-1).dataset.keep = '1';
    text.push(el('cv-sign', name));
  }
  const blocks = [subject, ...text].filter(Boolean);
  if (subject) subject.dataset.keep = '1';
  for (const b of blocks) b.dataset.section = 'text';
  return [to, ...blocks];
}

function build(cv) {
  const { template, lang } = cv.design;
  const L = LABELS[lang];
  const { side: split, wideHead, mono, marks } = TEMPLATES[template];
  const main = [];
  const side = [];

  const section = (target, key, title, blocks) => {
    if (!blocks.length) return;
    const h = el('cv-h', title);
    h.dataset.keep = '1';
    for (const b of [h, ...blocks]) b.dataset.section = key;
    target.push(h, ...blocks);
  };

  const c = cv.contact;
  const header = el('cv-head');
  header.dataset.section = 'contact';
  const name = el('cv-name', c.name.trim() || (lang === 'en' ? 'Your name' : 'Ditt namn'));
  if (!c.name.trim()) name.classList.add('cv-ghost');
  const items = contactItems(cv, L);
  let photo = null;
  if (c.photo) {
    photo = el('cv-photo', null, 'img');
    photo.src = c.photo;
    photo.alt = '';
  }
  header.append(el('cv-head-text', [
    name,
    c.title.trim() ? el('cv-role', c.title.trim()) : null,
    !split && items.length ? el('cv-contact', items) : null,
  ]));
  const photoInSide = split && !wideHead;
  if (photo && !photoInSide) header.append(photo);
  if (mono && !photo && initials(c.name)) header.prepend(el('cv-mono', initials(c.name)));
  if (split) {
    if (photo && photoInSide) {
      photo.dataset.section = 'contact';
      side.push(photo);
    }
    section(side, 'contact', L.contact, items.map((i) => {
      const p = plain([...i.childNodes]);
      p.classList.add('cv-fit');
      return p;
    }));
  }

  if (isLetter(cv)) main.push(...letterBlocks(cv));
  else for (const key of cv.order) {
    const inSide = split && SIDE_SECTIONS.includes(key);
    const title = key === 'other' ? cv.other.title.trim() || L.other : L[key];
    section(inSide ? side : main, key, title, builders[key](cv, L, lang, inSide));
  }
  if (isEmpty(cv)) main.push(el('cv-p cv-ghost', el('cv-t', isLetter(cv) ? 'Ditt brev växer fram här.' : 'Ditt CV växer fram här.')));
  if (marks) for (const b of main) if (b.classList.contains('cv-entry')) b.prepend(el('cv-mark'));
  return { header, main, side };
}

/* ---------- Sidbrytning ---------- */

function newPage(cv) {
  const { template, size } = cv.design;
  const { accent, font } = lookOf(cv.design);
  const { side: split, frame } = TEMPLATES[template];
  const page = el(`cv cv--${template}${split ? ` cv--split cv--${split}` : ''}${isLetter(cv) ? ' cv--brev' : ''}`);
  const f = FONTS[font];
  page.style.setProperty('--cv-accent', accent);
  page.style.setProperty('--cv-tint', tint(accent, 0.09));
  page.style.setProperty('--cv-soft', tint(accent, 0.45));
  page.style.setProperty('--cv-line', tint(accent, 0.35));
  page.style.setProperty('--cv-font', `"${f.family}", ${f.fallback}`);
  page.style.setProperty('--cv-fs', `${SIZES[size]}pt`);
  const main = el('cv-col cv-main');
  const side = split ? el('cv-col cv-side') : null;
  if (frame) page.append(el('cv-frame'));
  page.append(el('cv-body', split === 'right' ? [main, side] : [side, main]));
  return { page, main, side };
}

const overflows = (col) => {
  const last = col.lastElementChild;
  if (!last) return false;
  const style = getComputedStyle(col);
  return last.getBoundingClientRect().bottom > col.getBoundingClientRect().bottom - parseFloat(style.paddingBottom) + 0.5;
};

/** Delar ett textblock som är högre än en hel sida. Returnerar resten, eller null om det inte går. */
function splitBlock(col, block) {
  const target = block.querySelector('.cv-t');
  if (!target || target.childElementCount) return null;
  const words = target.textContent.split(' ');
  let lo = 1;
  let hi = words.length - 1;
  if (hi < 1) return null;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    target.textContent = words.slice(0, mid).join(' ');
    if (overflows(col)) hi = mid - 1;
    else lo = mid;
  }
  target.textContent = words.slice(0, lo).join(' ');
  const rest = block.cloneNode(true);
  rest.querySelector('.cv-t').textContent = words.slice(lo).join(' ');
  return rest;
}

/** Krymper långa mejladresser och länkar i sidospalten så att de slipper brytas mitt i. */
function fitContact(col, blocks) {
  const items = blocks.filter((b) => b.classList.contains('cv-fit'));
  col.append(...items);
  for (const item of items) {
    const text = item.firstElementChild;
    item.style.whiteSpace = 'nowrap';
    const ratio = text.clientWidth / text.scrollWidth;
    if (ratio < 1) item.style.fontSize = `${Math.max(0.75, ratio * 0.985)}em`;
    if (ratio < 0.75) item.style.whiteSpace = '';
  }
  items.forEach((item) => item.remove());
}

/** Krymper långa namn tills inget ord bryts och namnet får plats på två rader. */
function fitName(name) {
  const full = parseFloat(getComputedStyle(name).fontSize);
  name.style.overflowWrap = 'normal';
  for (let share = 1; share >= 0.4; share -= 0.05) {
    name.style.fontSize = `${full * share}px`;
    const lines = Math.round(name.clientHeight / parseFloat(getComputedStyle(name).lineHeight));
    if (name.scrollWidth <= name.clientWidth && lines <= 2) return;
  }
  name.style.overflowWrap = '';
}

function flow(blocks, colAt) {
  // Rubriker hålls ihop med det som följer.
  const groups = [];
  let open = null;
  for (const b of blocks) {
    if (open) open.push(b);
    else groups.push((open = [b]));
    if (!b.dataset.keep) open = null;
  }
  let i = 0;
  let col = colAt(0);
  while (groups.length) {
    const group = groups.shift();
    const wasEmpty = !col.childElementCount;
    col.append(...group);
    if (!overflows(col)) continue;
    if (!wasEmpty) {
      group.forEach((b) => b.remove());
      groups.unshift(group);
    } else {
      const rest = splitBlock(col, group.at(-1));
      if (!rest) continue; // Går inte att dela, låt den ligga.
      groups.unshift([rest]);
    }
    i += 1;
    col = colAt(i);
  }
}

/**
 * Returnerar en lista med färdiga sidor. host måste ligga i dokumentet och ha layout
 * (den får ligga utanför skärmen) eftersom sidbrytningen mäts på riktigt.
 */
export function renderPages(cv, host) {
  const { header, main, side } = build(cv);
  const { side: split, wideHead } = TEMPLATES[cv.design.template];
  const pages = [];
  const pageAt = (i) => {
    while (pages.length <= i) {
      const p = newPage(cv);
      if (pages.length) p.page.classList.add('cv--next');
      host.append(p.page);
      pages.push(p);
    }
    return pages[i];
  };
  const first = pageAt(0);
  (split && !wideHead ? first.page.querySelector('.cv-main') : first.page).prepend(header);
  fitName(header.querySelector('.cv-name'));
  if (split) fitContact(first.side, side);
  if (split) flow(side, (i) => pageAt(i).side);
  flow(main, (i) => pageAt(i).main);
  const out = pages.map((p) => p.page);
  out.forEach((p) => p.remove());
  return out;
}

/** Osynlig yta att mäta sidor på. */
export function measureHost() {
  const host = el('cv-measure');
  host.setAttribute('aria-hidden', 'true');
  host.inert = true;
  document.body.append(host);
  return host;
}

export const loadCvFonts = (cv) => {
  const { family } = FONTS[lookOf(cv.design).font];
  const sample = 'aåłş'; // Tvingar fram både latin och latin-ext.
  return Promise.all([400, 700].map((w) => document.fonts.load(`${w} 16px "${family}"`, sample))).catch(() => {});
};

/** Lägger sidan i en ram som skalas till given bredd. */
export function framePage(page, width) {
  const frame = el('sheet', page);
  scaleFrame(frame, width);
  return frame;
}

export function scaleFrame(frame, width) {
  const s = width / PAGE_W;
  frame.style.width = `${width}px`;
  frame.style.height = `${PAGE_H * s}px`;
  frame.firstElementChild.style.transform = `scale(${s})`;
}
