import { STORAGE_KEY, TEMPLATES, isEmpty, normalize } from './model.js';
import { exampleCv } from './example.js';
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

const frames = [];
function fit() {
  for (const [frame, box] of frames) scaleFrame(frame, box.clientWidth);
}
function place(design, box) {
  const frame = framePage(renderPages({ ...cv, design: { ...cv.design, ...design } }, host)[0], box.clientWidth);
  box.replaceChildren(frame);
  frame.inert = true;
  frames.push([frame, box]);
}

const list = document.getElementById('templates');
const looks = { rak: '#0e5c4a', spalt: '#1f4e8c', klassisk: '#22282e', rubrik: '#8a1f3c' };
Object.entries(TEMPLATES).forEach(([id, t], i) => {
  const li = document.createElement('li');
  li.innerHTML = '<a><div class="thumb"><div class="thumb-in" aria-hidden="true"></div></div><strong></strong><span></span></a>';
  const a = li.firstElementChild;
  a.href = `skapa/?mall=${id}`;
  a.style.setProperty('--tone', `var(--flik-${i + 1})`);
  a.querySelector('strong').textContent = t.name;
  a.querySelector('span').textContent = t.info;
  list.append(li);
});

await loadCvFonts(cv);
place({}, sheet);
requestAnimationFrame(() => requestAnimationFrame(() => choose('profile')));
await Promise.all(['serif', 'familjen'].map((font) => loadCvFonts({ design: { font } })));
[...list.children].forEach((li, i) => {
  const id = Object.keys(TEMPLATES)[i];
  place({ template: id, accent: looks[id], font: { klassisk: 'serif', spalt: 'familjen' }[id] ?? 'figtree' }, li.querySelector('.thumb-in'));
});
new ResizeObserver(fit).observe(document.body);

try {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved && !isEmpty(normalize(JSON.parse(saved)))) {
    for (const a of document.querySelectorAll('[data-start]')) a.textContent = 'Fortsätt på ditt CV';
  }
} catch { /* Ingen sparad data att fortsätta på. */ }
