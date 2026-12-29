import { GROUPS, TEMPLATES } from './model.js';
import { exampleCv, exampleLetter } from './example.js';
import { list as saved, migrate } from './library.js';
import { PLANS, isPaidMode } from './prices.js';
import { framePage, loadCvFonts, measureHost, renderPages, scaleFrame } from './render.js';

const TIPS = [
  ['contact', 'Kontakt', 'Namn, telefon, e-post och ort räcker. Personnummer och gatuadress behöver inte vara med.'],
  ['profile', 'Profil', 'Två till fyra meningar om vad du kan och vad du söker. Skriv om dem för varje tjänst.'],
  ['work', 'Erfarenhet', 'Det senaste jobbet först. Skriv vad du gjorde och vad det ledde till, inte bara vad tjänsten hette.'],
  ['education', 'Utbildning', 'Har du läst vidare efter gymnasiet kan du nästan alltid stryka grundskolan.'],
  ['skills', 'Kompetenser', 'Välj det som står i annonsen och som du faktiskt kan. System och legitimationer säger mer än ”noggrann”.'],
  ['languages', 'Språk', 'Skriv nivån i ord. ”Flytande” går att förstå, fyra prickar av fem går att missförstå.'],
];

const host = measureHost();
const cv = exampleCv();
const sheet = document.getElementById('hero-sheet');
const register = document.getElementById('register');
const note = document.getElementById('note');

function choose(key) {
  const [, label, tip] = TIPS.find((t) => t[0] === key);
  for (const b of register.children) b.setAttribute('aria-pressed', String(b.dataset.key === key));
  for (const n of sheet.querySelectorAll('[data-section]')) n.classList.toggle('marked', n.dataset.section === key);
  const b = document.createElement('b');
  b.textContent = label;
  note.replaceChildren(b, tip);
}

TIPS.forEach(([key, label], i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.dataset.key = key;
  b.textContent = label;
  b.style.setProperty('--flik', `var(--flik-${(i % 5) + 1})`);
  b.addEventListener('click', () => choose(key));
  register.append(b);
});

if (isPaidMode) {
  for (const n of document.querySelectorAll('[data-price]')) n.textContent = PLANS[n.dataset.price].price;
  for (const n of document.querySelectorAll('[data-price-info]')) n.textContent = PLANS[n.dataset.priceInfo].info;
  for (const n of document.querySelectorAll('[data-price-save]')) {
    n.textContent = PLANS[n.dataset.priceSave].save;
    n.hidden = !n.textContent;
  }
}

try {
  migrate();
  const count = saved('cv').length;
  const all = count + saved('brev').length;
  document.getElementById('to-binder').hidden = !all;
  if (all > 1) {
    for (const a of document.querySelectorAll('[data-start]')) Object.assign(a, { textContent: 'Öppna din pärm', href: 'parm/index.html' });
  } else if (count) {
    for (const a of document.querySelectorAll('[data-start]')) a.textContent = 'Fortsätt på ditt CV';
  }
} catch { /* Lagringen är avstängd eller full. */ }

const frames = [];
function fit() {
  for (const [frame, box] of frames) if (box.clientWidth) scaleFrame(frame, box.clientWidth);
}
async function place(template, box, doc = cv) {
  const shown = { ...doc, design: { ...cv.design, template } };
  await loadCvFonts(shown);
  const frame = framePage(renderPages(shown, host)[0], box.clientWidth);
  box.replaceChildren(frame);
  frame.inert = true;
  frames.push([frame, box]);
}

/* ---------- Mallgalleriet ---------- */

const FIRST = 8;
const list = document.getElementById('templates');
const groups = document.getElementById('groups');
const more = document.getElementById('more');
const all = Object.entries(TEMPLATES);
let group = 'alla';
let expanded = false;

const items = all.map(([id, t], i) => {
  const li = document.createElement('li');
  li.innerHTML = '<a><div class="thumb"><div class="thumb-in" aria-hidden="true"></div></div><strong></strong><span></span></a>';
  const a = li.firstElementChild;
  a.href = `skapa/index.html?mall=${id}`;
  a.style.setProperty('--tone', `var(--flik-${(i % 5) + 1})`);
  a.querySelector('strong').textContent = t.name;
  a.querySelector('span').textContent = t.info;
  list.append(li);
  return { id, li, box: li.querySelector('.thumb-in'), group: t.group, drawn: false };
});

async function showTemplates() {
  items.forEach((it, i) => { it.li.hidden = group === 'alla' ? !expanded && i >= FIRST : it.group !== group; });
  more.hidden = group !== 'alla' || expanded;
  for (const b of groups.children) b.setAttribute('aria-pressed', String(b.dataset.group === group));
  for (const it of items) {
    if (it.li.hidden || it.drawn) continue;
    it.drawn = true;
    await place(it.id, it.box);
  }
}

for (const [key, label] of Object.entries({ alla: 'Alla', ...GROUPS })) {
  const b = document.createElement('button');
  b.type = 'button';
  b.dataset.group = key;
  b.textContent = label;
  b.addEventListener('click', () => { group = key; showTemplates(); });
  groups.append(b);
}
more.textContent = `Visa alla ${all.length} mallar`;
more.addEventListener('click', () => {
  expanded = true;
  showTemplates();
  items[FIRST].li.firstElementChild.focus({ preventScroll: true });
});

await place('rak', sheet);
requestAnimationFrame(() => requestAnimationFrame(() => choose('profile')));
await showTemplates();
await place('delad', document.querySelector('.pair-cv'));
await place('delad', document.querySelector('.pair-letter'), exampleLetter());
new ResizeObserver(fit).observe(document.body);
