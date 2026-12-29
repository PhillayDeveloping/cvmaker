// Motorn för frågorna, delad av CV:t (js/skapa.js) och brevet (js/brev.js): byggklossarna, stegen och sidan som växer fram bredvid.
import { ACCENTS, LABELS, TEMPLATES, clean, containsPersonnummer, isEmpty } from './model.js';
import { FIELDS, findJob, searchJobs } from './bank.js';
import { $, h, setupActions, toast } from './app.js';
import { isLocked, onAccess } from './shop.js';
import { guard } from './protect.js';
import { PAGE_H, PAGE_W, framePage, loadCvFonts, measureHost, renderPages, scaleFrame } from './render.js';

let flow = null; // Se startFlow
let step = '';
export let pageCount = 1;
const host = measureHost();
export const go = (id) => { location.hash = id; };
export const next = () => flow.next(step);

/* ---------- Byggklossar ---------- */

let syncs = []; // Det som ska ritas om på frågan när ett svar ändras
let timer;
export function touch() {
  flow.refresh();
  for (const f of syncs) f();
  label();
  clearTimeout(timer);
  timer = setTimeout(() => { flow.save(); preview(); }, 120);
}
window.addEventListener('pagehide', () => { if (flow) { clearTimeout(timer); flow.save(); } });
export const live = (f) => { syncs.push(f); f(); };

export const button = (text, onclick, cls = 'chip') => h('button', { type: 'button', class: cls, onclick }, text);

/** Svar att klicka på. options hämtas på nytt efter varje ändring så att egna svar också får en knapp. */
export function chips(options, isOn, pick, { name = (x) => x, label: groupLabel, cls = '' } = {}) {
  const box = h('div', { class: `chips ${cls}`, role: 'group', 'aria-label': groupLabel });
  const made = new Map();
  live(() => {
    for (const x of options()) {
      if (!made.has(x)) {
        made.set(x, button(name(x), () => pick(x)));
        box.append(made.get(x));
      }
      made.get(x).setAttribute('aria-pressed', String(isOn(x)));
    }
  });
  return box;
}

let uid = 0;
export function field(text, value, set, { hint, multiline, wide, ...attrs } = {}) {
  const id = `f${(uid += 1)}`;
  const warn = h('p', { class: 'warn', hidden: true }, 'Det här ser ut som ett personnummer. Ta bort det.');
  const check = () => { warn.hidden = attrs.type === 'tel' || !containsPersonnummer(input.value); };
  const input = h(multiline ? 'textarea' : 'input', {
    id, type: multiline ? null : 'text', value, autocomplete: 'off', 'aria-describedby': hint ? `${id}h` : null, ...attrs,
    oninput: () => { set(clean(input.value)); check(); touch(); },
  });
  check();
  return h('div', { class: `field${wide ? ' wide' : ''}` }, h('label', { for: id }, text), input, hint && h('small', { id: `${id}h` }, hint), warn);
}

/** Eget svar när inget av förslagen passar. */
export function own(text, onadd, placeholder) {
  const id = `f${(uid += 1)}`;
  const submit = () => {
    const v = clean(input.value).trim();
    if (!v) return;
    if (containsPersonnummer(v)) { toast('Det där ser ut som ett personnummer. Arbetsgivaren behöver det först vid anställning.'); return; }
    input.value = '';
    onadd(v);
    touch();
  };
  const input = h('input', { id, type: 'text', autocomplete: 'off', placeholder, onkeydown: (ev) => {
    if (ev.key !== 'Enter' || !input.value.trim()) return;
    ev.preventDefault();
    submit();
  } });
  // Text som ligger kvar i rutan räknas som ett svar, så att den inte försvinner vid Nästa.
  leftovers.push(submit);
  return h('div', { class: 'field own' }, h('label', { for: id }, text), h('div', { class: 'add' }, input, button('Lägg till', () => { submit(); input.focus(); }, 'btn btn--line')));
}
let leftovers = [];

const THIS_YEAR = new Date().getFullYear();
export function when(text, entry, prefix, minYears = 0) {
  const last = THIS_YEAR + minYears;
  const pick = (part, title, options) => {
    const select = h('select', { 'aria-label': `${text}, ${title.toLowerCase()}`, onchange: () => { entry[prefix + part] = select.value; touch(); } },
      h('option', { value: '' }, title), options.map(([v, t]) => h('option', { value: v }, t)));
    const now = entry[prefix + part];
    if (now && !options.some(([v]) => v === now)) select.append(h('option', { value: now }, now));
    select.value = now;
    live(() => { select.disabled = prefix === 'to' && entry.now; });
    return select;
  };
  return h('div', { class: 'field', role: 'group', 'aria-label': text }, h('span', { class: 'label', 'aria-hidden': 'true' }, text), h('div', { class: 'when' },
    pick('M', 'Månad', LABELS.sv.months.map((m, i) => [String(i + 1), m])),
    pick('Y', 'År', Array.from({ length: 65 + minYears }, (_, i) => [String(last - i), String(last - i)]))));
}

export const check = (text, entry) => {
  const box = h('input', { type: 'checkbox', checked: entry.now, onchange: () => { entry.now = box.checked; touch(); } });
  return h('label', { class: 'check wide' }, box, text);
};

/** Välj yrke: sök, eller gå via område. */
export function jobPicker(value, set, startField, known = '') {
  let area = findJob(value())?.field ?? startField ?? '';
  const areas = h('div', { class: 'chips' });
  const input = field('Skriv ett yrke', value(), set, { placeholder: 'Till exempel: undersköterska' });
  const pick = (title) => {
    set(title);
    input.querySelector('input').value = title;
    touch();
    next();
  };
  const draw = () => {
    const typed = value().trim();
    const exact = findJob(typed)?.title.toLowerCase() === typed.toLowerCase();
    const hits = typed && !exact ? searchJobs(typed) : [];
    const title = (t) => h('p', { class: 'group' }, t);
    const jobs = (xs) => xs.map((t) => {
      const b = button(t, () => pick(t));
      b.setAttribute('aria-pressed', String(t.toLowerCase() === typed.toLowerCase()));
      return b;
    });
    if (hits.length) areas.replaceChildren(title('Menar du något av de här?'), ...jobs(hits));
    else if (typed && !exact) areas.replaceChildren(title('Det går bra att använda ett eget yrke. Klicka på Nästa.'));
    else if (area) {
      if (known && !Object.hasOwn(FIELDS[area].jobs, known)) areas.replaceChildren(title('Samma som i ditt CV'), ...jobs([known]));
      else areas.replaceChildren();
      areas.append(title(FIELDS[area].name), ...jobs(Object.keys(FIELDS[area].jobs)),
        button('Andra områden', () => { area = ''; draw(); areas.querySelector('button').focus(); }, 'chip chip--more'));
    } else {
      areas.replaceChildren(...(known ? [title('Samma som i ditt CV'), ...jobs([known])] : []), title('Eller välj ett område'), ...Object.entries(FIELDS).map(([key, f]) =>
        button(f.name, () => { area = key; draw(); areas.querySelector('button').focus(); }, 'chip chip--area')));
    }
  };
  live(draw);
  return [input, areas];
}

export const question = (title, intro) => [h('h1', { id: 'q', tabindex: -1 }, title), intro && h('p', { class: 'intro' }, intro)];

/** Frågan om utseende. */
export const looksStep = (design) => ({
  section: 'contact', done: () => true,
  draw() {
    const ids = Object.keys(TEMPLATES);
    const chosen = design().template;
    // Den valda mallen ska synas även när den ligger långt ner i listan.
    const first = [...new Set([chosen, ...ids])].slice(0, 8);
    const looks = h('div', { class: 'looks', role: 'group', 'aria-label': 'Mall' });
    const make = (id) => {
      const b = h('button', { type: 'button', class: 'pick', onclick: () => { design().template = id; touch(); } },
        h('div', { class: 'thumb', 'data-thumb': id }), h('b', {}, TEMPLATES[id].name), h('small', {}, TEMPLATES[id].info));
      live(() => b.setAttribute('aria-pressed', String(design().template === id)));
      return b;
    };
    looks.append(...first.map(make));
    const more = button(`Visa alla ${ids.length} mallar`, () => {
      const rest = ids.filter((id) => !first.includes(id)).map(make);
      looks.append(...rest);
      more.remove();
      rest[0].focus({ preventScroll: true });
      drawThumbs();
    }, 'btn btn--line');
    const swatch = h('div', { class: 'swatches', role: 'group', 'aria-label': 'Färg' }, ['', ...Object.keys(ACCENTS)].map((c) => {
      const b = h('button', { type: 'button', 'aria-label': c ? ACCENTS[c] : 'Mallens egen färg', title: c ? ACCENTS[c] : 'Mallens egen färg',
        onclick: () => { design().accent = c; touch(); for (const t of looks.querySelectorAll('.thumb')) t.replaceChildren(); drawThumbs(); } });
      live(() => {
        b.style.setProperty('--c', c || TEMPLATES[design().template].accent);
        b.setAttribute('aria-pressed', String(design().accent === c));
      });
      return h('div', {}, b, !c && h('span', { 'aria-hidden': 'true' }, 'Mallens'));
    }));
    return [
      ...question('Hur ska det se ut?', 'Du kan byta när du vill. Texten är densamma.'),
      h('p', { class: 'group' }, 'Färg'), swatch, h('p', { class: 'group' }, 'Mall'), looks, more,
    ];
  },
  after: () => drawThumbs(),
});

/* ---------- Rita frågan ---------- */

function label() {
  $('next').hidden = step === 'klar';
  $('next').textContent = step === 'utseende' ? flow.showLabel : flow.current(step).done() ? 'Nästa' : 'Hoppa över';
  $('back').hidden = !flow.neighbour(step, -1);
}

const flik = (chapter) => `var(--flik-${(Object.keys(flow.chapters).indexOf(chapter) % 5) + 1})`;

function drawChapters() {
  const now = flow.chapterOf(step);
  const keys = Object.keys(flow.chapters);
  $('chapters').replaceChildren(...keys.map((c) => h('button', {
    type: 'button', style: `--flik:${flik(c)}`, 'aria-current': c === now ? 'step' : null, class: keys.indexOf(c) > keys.indexOf(now) ? 'later' : null, onclick: () => go(flow.start(c)),
  }, h('span', {}, flow.chapters[c]))));
}

export function show() {
  const id = location.hash.slice(1);
  if (!flow.valid(id)) {
    const { step: last } = flow.get().answers;
    history.replaceState(null, '', `#${flow.valid(last) ? last : isEmpty(flow.get()) ? flow.first() : 'klar'}`);
    return show();
  }
  flow.enter?.(id);
  const moved = step !== id;
  step = id;
  flow.get().answers.step = id;
  syncs = [];
  leftovers = [];
  const now = flow.current(step);
  document.documentElement.style.setProperty('--flik', flik(flow.chapterOf(id)));
  $('step').replaceChildren(...now.draw().flat().filter(Boolean));
  $('step').classList.remove('in');
  void $('step').offsetWidth; // Startar om animationen
  if (moved) $('step').classList.add('in');
  drawChapters();
  if (moved) baseline = texts;
  touch();
  now.after?.();
  if (moved) {
    window.scrollTo({ top: 0 });
    // På dator kan man skriva direkt. På mobil skulle tangentbordet täcka svaren.
    const text = $('step').querySelector('h1 ~ .grid input[type="text"], h1 ~ .grid input[type="tel"], h1 + .intro + .field input');
    (matchMedia('(pointer: fine)').matches && text ? text : $('q')).focus({ preventScroll: true });
  }
}

let thumbRun = 0;
async function drawThumbs() {
  const mine = (thumbRun += 1);
  const doc = flow.get();
  const base = isEmpty(doc) ? flow.example() : doc;
  for (const box of $('step').querySelectorAll('[data-thumb]')) {
    if (box.childElementCount) continue;
    const shown = { ...base, design: { ...doc.design, template: box.dataset.thumb } };
    await loadCvFonts(shown);
    if (mine !== thumbRun || !box.isConnected) return;
    const page = await guard(renderPages(shown, host)[0], host, isLocked(doc), box.clientWidth);
    if (mine !== thumbRun || !box.isConnected) return;
    const frame = framePage(page, box.clientWidth);
    frame.inert = true;
    frame.setAttribute('aria-hidden', 'true');
    box.replaceChildren(frame);
  }
}

/* ---------- Sidan bredvid ---------- */

const LEAVES = '.cv-name, .cv-role, .cv-contact-item, .cv-t, .cv-title, .cv-org, .cv-when, .cv-subject, .cv-sign';
let texts = new Set(); // Det som stod på sidan vid förra ritningen
let baseline = texts; // Det som stod där när frågan öppnades
let pageAt = 0;

/** Stryker över det som är nytt sedan frågan öppnades. Byte av mall räknas inte som nytt. */
function mark(pages) {
  const quiet = ['utseende', 'klar'].includes(step);
  const now = new Set();
  for (const leaf of pages.flatMap((p) => [...p.querySelectorAll(LEAVES)])) {
    const text = leaf.textContent;
    now.add(text);
    if (quiet || baseline.has(text) || leaf.childElementCount || !text || leaf.classList.contains('cv-ghost') || leaf.closest('.cv-ghost')) continue;
    leaf.replaceChildren(h('mark', { class: texts.has(text) ? null : 'new' }, text));
  }
  texts = now;
}

function sheetWidth() {
  const side = $('side');
  if (!side.clientWidth) return 0;
  const tabs = $('chapters').offsetWidth + 24;
  return Math.max(180, Math.min(side.clientWidth - tabs, (innerHeight - 150) * (PAGE_W / PAGE_H)));
}
function fit() {
  const w = sheetWidth();
  if (!w) return;
  $('holder').style.width = `${w}px`;
  if ($('page').firstChild) scaleFrame($('page').firstChild, w);
}

let run = 0;
let shownPages = [];
async function preview() {
  const mine = (run += 1);
  const doc = flow.get();
  await loadCvFonts(doc);
  if (mine !== run) return;
  const pages = renderPages(doc, host);
  const plain = pages[0].cloneNode(true);
  if (pages.length !== pageCount) {
    pageCount = pages.length;
    if (step === 'klar') show();
  }
  mark(pages);
  const locked = isLocked(doc);
  const mini = await guard(plain, host, locked, 46);
  const shown = [];
  for (const [i, p] of pages.entries()) shown.push(await guard(p, host, locked, PAGE_W, `Förhandsvisning av ${flow.your}, sida ${i + 1}`));
  if (mine !== run) return;
  shownPages = shown;
  const { section } = flow.current(step);
  const hit = pages.findLastIndex((p) => p.querySelector(`[data-section="${section}"]`));
  pageAt = ['klar', 'utseende'].includes(step) ? 0 : Math.max(0, hit);
  $('mini-page').replaceChildren(framePage(mini, 46));
  drawPage();
}

function drawPage() {
  $('page').replaceChildren(framePage(shownPages[pageAt], sheetWidth() || 300));
  $('page').firstChild.inert = true;
  $('pager').replaceChildren(...(shownPages.length > 1 ? shownPages.map((_, i) => {
    const b = button(`Sida ${i + 1}`, () => { pageAt = i; drawPage(); $('pager').children[i].focus(); }, 'page-no');
    b.setAttribute('aria-pressed', String(i === pageAt));
    return b;
  }) : []));
  fit();
}
new ResizeObserver(fit).observe($('side'));
window.addEventListener('resize', fit);

$('mini').addEventListener('click', async () => {
  $('look').showModal();
  const w = Math.min(794, $('look-pages').clientWidth);
  const pages = await Promise.all(renderPages(flow.get(), host).map((p) => guard(p, host, isLocked(flow.get()), PAGE_W, `Förhandsvisning av ${flow.your}`)));
  $('look-pages').replaceChildren(...pages.map((p) => framePage(p, w)));
});

/* ---------- Start ---------- */

/**
 * get, set, save: CV:t eller brevet. chapters: flikarna. start(kapitel): första frågan där. first(): första frågan för ett tomt.
 * valid, chapterOf, neighbour(id, delta), next(id), current(id): vägen genom frågorna. refresh: skriver om texten när ett svar ändras.
 * enter(id): körs innan en fråga ritas. example: visas i miniatyrerna. your: ”ditt CV”. showLabel: knappen till sista frågan.
 */
export function startFlow(config) {
  flow = config;
  onAccess(() => {
    $('look').close();
    show();
  });
  setupActions({
    host,
    save: flow.save,
    get: flow.get,
    replace(next) {
      flow.set(next);
      step = '';
      texts = new Set();
      history.replaceState(null, '', `#${isEmpty(next) ? flow.first() : 'klar'}`);
      flow.save();
      show();
    },
  });
  const wanted = new URLSearchParams(location.search).get('mall');
  if (wanted !== null) {
    if (Object.hasOwn(TEMPLATES, wanted)) flow.get().design.template = wanted;
    const url = new URL(location.href);
    url.searchParams.delete('mall');
    history.replaceState(null, '', url);
  }
  flow.save();
  show();
}

$('ask').addEventListener('submit', (ev) => {
  ev.preventDefault();
  for (const f of leftovers) f();
  next();
});
$('back').addEventListener('click', () => {
  const to = flow.neighbour(step, -1);
  if (to) go(to);
});
window.addEventListener('hashchange', () => show());
