import {
  ACCENTS, BLANK, FONTS, GROUPS, LABELS, LANG_LEVELS, SIZES, STORAGE_KEY, TEMPLATES,
  clean, containsPersonnummer, emptyCv, fileName, formatPeriod, isEmpty, isNewestFirst, looksLikeCv, newestFirst, normalize, review,
} from './model.js';
import { exampleCv } from './example.js';
import { framePage, loadCvFonts, measureHost, renderPages, scaleFrame } from './render.js';
import { UnsupportedText, createPdf, saveBlob } from './pdf.js';

const $ = (id) => document.getElementById(id);
const TABS = [
  ['contact', 'Kontakt'], ['profile', 'Profil'], ['work', 'Erfarenhet'], ['education', 'Utbildning'], ['skills', 'Kompetenser'],
  ['languages', 'Språk'], ['courses', 'Kurser'], ['volunteer', 'Ideellt'], ['references', 'Referenser'], ['other', 'Övrigt'],
  ['templates', 'Mallar'], ['design', 'Utseende'], ['review', 'Granska'],
];

let cv = load();
let tab = 'contact';
let pageCount = 1;
let group = 'alla'; // Valt filter bland mallarna
const opened = new WeakSet(); // Utfällda poster
const host = measureHost();

/* ---------- Spara ---------- */

function load() {
  try {
    return normalize(JSON.parse(localStorage.getItem(STORAGE_KEY)));
  } catch {
    return emptyCv();
  }
}

function save() {
  try {
    if (isEmpty(cv)) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, JSON.stringify(cv));
    $('saved').textContent = isEmpty(cv) ? '' : 'Sparat i den här webbläsaren';
  } catch {
    $('saved').textContent = 'Kunde inte sparas';
    toast('Webbläsaren kan inte spara ditt CV. Välj Arkiv, Spara som fil så att du inte tappar det.');
  }
}

let timer;
function changed() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    save();
    preview();
  }, 140);
}
window.addEventListener('pagehide', () => {
  clearTimeout(timer);
  save();
});

/* ---------- Små byggklossar ---------- */

function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k === 'class') node.className = v;
    else if (k === 'value') node.value = v;
    else if (k === 'checked') node.checked = v;
    else if (k === 'style') node.style.cssText = v;
    else node.setAttribute(k, v === true ? '' : v);
  }
  node.append(...children.flat().filter((c) => c != null && c !== false));
  return node;
}

const ICONS = { up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6', remove: 'M6 6l12 12M18 6L6 18' };
function icon(name, label, onclick, disabled) {
  const b = h('button', { type: 'button', class: 'icon', 'aria-label': label, title: label, onclick, disabled });
  b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`;
  return b;
}
const button = (label, onclick, cls = 'btn btn--line') => h('button', { type: 'button', class: cls, onclick }, label);

let uid = 0;
function field(label, target, key, opts = {}) {
  const id = `f${(uid += 1)}`;
  const { wide, hint, multiline, onchange, ...attrs } = opts;
  const warn = h('p', { class: 'warn', hidden: true }, 'Det här ser ut som ett personnummer. Ta bort det ur ditt CV.');
  const check = () => (warn.hidden = key === 'phone' || !containsPersonnummer(input.value));
  const input = h(multiline ? 'textarea' : 'input', {
    id, type: multiline ? null : 'text', value: target[key], autocomplete: 'off', 'aria-describedby': hint ? `${id}h` : null, ...attrs,
    oninput: () => {
      target[key] = clean(input.value);
      check();
      onchange?.();
      changed();
    },
  });
  check();
  return h('div', { class: `field${wide ? ' wide' : ''}` }, h('label', { for: id }, label), input, hint && h('small', { id: `${id}h` }, hint), warn);
}

function monthYear(label, entry, prefix, sync) {
  const id = `f${(uid += 1)}`;
  const off = prefix === 'to' && entry.now;
  const month = h('select', { 'aria-label': `${label}, månad`, disabled: off, onchange: () => { entry[`${prefix}M`] = month.value; sync(); } },
    h('option', { value: '' }, 'Månad'),
    LABELS.sv.months.map((m, i) => h('option', { value: String(i + 1) }, m)));
  month.value = entry[`${prefix}M`];
  const year = h('input', {
    id, type: 'text', inputmode: 'numeric', maxlength: 4, placeholder: 'År', value: entry[`${prefix}Y`], disabled: off, autocomplete: 'off',
    oninput: () => {
      year.value = year.value.replace(/\D/g, '');
      entry[`${prefix}Y`] = year.value;
      sync();
    },
  });
  return h('div', { class: 'field' }, h('label', { for: id }, label), h('div', { class: 'when' }, month, year));
}

function radios(name, options, current, draw, onpick) {
  return Object.entries(options).map(([value, opt]) => h('label', {},
    h('input', { type: 'radio', name, value, checked: value === String(current), onchange: () => onpick(value) }), draw(value, opt)));
}

function move(list, i, delta) {
  const [x] = list.splice(i, 1);
  list.splice(i + delta, 0, x);
}

const heading = (title, intro) => [h('h2', { id: 'panel-title' }, title), intro && h('p', { class: 'intro' }, intro)];

function rerender(focus) {
  drawPanel();
  changed();
  if (focus) $('panel').querySelector(focus)?.focus();
}

/** Tar bort en post och erbjuder ångra. */
function removeFrom(list, i, what) {
  const [gone] = list.splice(i, 1);
  rerender();
  $('panel').focus();
  toast(`${what} togs bort.`, ['Ångra', () => { list.splice(i, 0, gone); rerender(); }]);
}

/* ---------- Flikarnas innehåll ---------- */

function entryPanel(key, t) {
  const list = cv[key];
  if (!list.length) list.push({ ...BLANK[key] });
  if (list.length === 1) opened.add(list[0]);

  const cards = list.map((e, i) => {
    const title = h('b', {});
    const sub = h('span', {});
    const label = () => {
      title.textContent = e.title.trim() || e.org.trim() || t.blank;
      sub.textContent = [e.title.trim() && e.org.trim(), formatPeriod(e)].filter(Boolean).join(', ');
    };
    const sync = () => { label(); changed(); };
    label();
    const open = opened.has(e);
    const desc = field(t.desc, e, 'desc', { wide: true, multiline: true, placeholder: t.descExample });
    const area = desc.querySelector('textarea');
    const setDesc = (value) => {
      area.value = value;
      area.dispatchEvent(new Event('input'));
      area.focus();
    };
    const tools = h('div', { class: 'text-tools' },
      button('Gör om till punkter', () => {
        const lines = area.value.split('\n').filter((l) => l.trim());
        setDesc(lines.length ? lines.map((l) => (/^\s*[-*•–]\s/.test(l) ? l : `- ${l.trim()}`)).join('\n') : '- ');
      }, 'mini'),
      (t.starters ?? []).map((s) => button(s, () => setDesc(`${area.value.trimEnd()}${area.value.trim() ? '\n' : ''}- ${s} `), 'mini')));
    desc.insertBefore(tools, desc.querySelector('.warn'));

    const now = h('input', { type: 'checkbox', checked: e.now, onchange: () => { e.now = now.checked; rerender(`[data-now="${i}"]`); }, 'data-now': i });
    const body = h('div', { class: 'entry-body', hidden: !open }, h('div', { class: 'grid' },
      field(t.title, e, 'title', { wide: true, onchange: label, placeholder: t.titleExample, 'data-first': i }),
      field(t.org, e, 'org', { onchange: label }),
      field('Ort', e, 'city'),
      monthYear('Från', e, 'from', sync),
      monthYear('Till', e, 'to', sync),
      h('label', { class: 'check wide' }, now, t.now),
      desc));
    const toggle = h('button', {
      type: 'button', class: 'entry-toggle', 'aria-expanded': String(open),
      onclick: () => {
        const show = body.hidden;
        body.hidden = !show;
        toggle.setAttribute('aria-expanded', String(show));
        if (show) opened.add(e);
        else opened.delete(e);
      },
    }, title, sub);
    return h('article', { class: 'entry' },
      h('div', { class: 'entry-top' }, toggle,
        list.length > 1 && icon('up', 'Flytta upp', () => { move(list, i, -1); rerender(); }, i === 0),
        list.length > 1 && icon('down', 'Flytta ner', () => { move(list, i, 1); rerender(); }, i === list.length - 1),
        icon('remove', `Ta bort ${t.noun}`, () => removeFrom(list, i, t.removed))),
      body);
  });

  return [
    ...heading(t.heading, t.intro), ...cards,
    h('div', { class: 'actions' },
      button(t.add, () => {
        const e = { ...BLANK[key] };
        for (const x of list) opened.delete(x);
        list.unshift(e);
        opened.add(e);
        rerender('[data-first="0"]');
      }),
      list.length > 1 && !isNewestFirst(list) && button('Lägg senaste först', () => { cv[key] = newestFirst(list); rerender(); })),
  ];
}

function rowsPanel(list, blank, noun, draw, addLabel, removed) {
  if (!list.length) list.push({ ...blank });
  return [
    ...list.map((x, i) => h('div', { class: 'row', 'data-row': i }, draw(x), icon('remove', `Ta bort ${noun}`, () => removeFrom(list, i, removed)))),
    h('div', { class: 'actions' }, button(addLabel, () => { list.push({ ...blank }); rerender(`[data-row="${list.length - 1}"] input`); })),
  ];
}

const PANELS = {
  contact() {
    const c = cv.contact;
    const file = h('input', { type: 'file', accept: 'image/*', class: 'sr', 'aria-label': 'Välj foto', tabindex: -1, onchange: async () => {
      if (!file.files[0]) return;
      try {
        c.photo = await readPhoto(file.files[0]);
        rerender();
      } catch {
        toast('Bilden gick inte att öppna. Prova en JPG- eller PNG-bild.');
      }
    } });
    return [
      ...heading('Kontakt', 'Det här står överst. Kontrollera telefonnumret en extra gång.'),
      h('div', { class: 'grid' },
        field('För- och efternamn', c, 'name', { wide: true, autocomplete: 'name' }),
        field('Yrke eller titel', c, 'title', { wide: true, hint: 'Gärna samma ord som i annonsen, till exempel ”Undersköterska”.' }),
        field('Telefon', c, 'phone', { type: 'tel', autocomplete: 'tel' }),
        field('E-post', c, 'email', { type: 'email', autocomplete: 'email' }),
        field('Ort', c, 'city', { autocomplete: 'address-level2' }),
        field('Körkort', c, 'license', { hint: 'Till exempel B eller B, C, CE.' }),
        field('LinkedIn', c, 'linkedin', { inputmode: 'url', placeholder: 'linkedin.com/in/…' }),
        field('Webbplats', c, 'web', { inputmode: 'url' }),
        h('div', { class: 'wide' }, h('span', { class: 'label' }, 'Foto (frivilligt)'),
          h('div', { class: 'photo' },
            c.photo ? h('img', { class: 'photo-pic', src: c.photo, alt: 'Ditt foto' }) : h('div', { class: 'photo-pic' }),
            h('div', { class: 'actions', style: 'margin:0' },
              button(c.photo ? 'Byt foto' : 'Lägg till foto', () => file.click()),
              c.photo && button('Ta bort foto', () => { c.photo = ''; rerender(); }), file)))),
    ];
  },
  profile: () => [
    ...heading('Profil', 'Två till fyra meningar. Vem är du i arbetet, vad kan du och vad söker du?'),
    h('div', { class: 'grid' }, field('Din profil', cv, 'profile', {
      wide: true, multiline: true,
      placeholder: 'Till exempel: Lagerarbetare med truckkort A och B och tre års erfarenhet av plock och pack. Van vid skiftarbete. Söker en fast tjänst i Jönköping.',
      hint: 'Skriv om den lite för varje jobb du söker.',
    })),
  ],
  work: () => entryPanel('work', {
    heading: 'Arbetslivserfarenhet', intro: 'Det senaste jobbet först. Extrajobb, vikariat och praktik räknas.', noun: 'jobbet', removed: 'Jobbet',
    blank: 'Nytt jobb', add: 'Lägg till jobb', title: 'Tjänst', titleExample: 'Till exempel: Undersköterska', org: 'Arbetsgivare', now: 'Jag jobbar kvar här',
    desc: 'Vad gjorde du?', descExample: '- Ansvarade för …\n- Införde …',
    starters: ['Ansvarade för', 'Ledde', 'Införde', 'Förbättrade'],
  }),
  education: () => entryPanel('education', {
    heading: 'Utbildning', intro: 'Gymnasium, yrkeshögskola, högskola, folkhögskola eller komvux. Den senaste först.', noun: 'utbildningen', removed: 'Utbildningen',
    blank: 'Ny utbildning', add: 'Lägg till utbildning', title: 'Utbildning eller examen', titleExample: 'Till exempel: El- och energiprogrammet', org: 'Skola', now: 'Jag läser fortfarande',
    desc: 'Mer om utbildningen (frivilligt)', descExample: 'Inriktning, LIA, examensarbete',
  }),
  volunteer: () => entryPanel('volunteer', {
    heading: 'Ideella uppdrag', intro: 'Föreningsliv, tränaruppdrag och förtroendeuppdrag visar ansvar, särskilt om du har få jobb bakom dig.', noun: 'uppdraget', removed: 'Uppdraget',
    blank: 'Nytt uppdrag', add: 'Lägg till uppdrag', title: 'Uppdrag', titleExample: 'Till exempel: Fotbollstränare, flickor 12 år', org: 'Förening eller organisation', now: 'Jag gör det fortfarande',
    desc: 'Vad gjorde du?', descExample: '',
  }),
  skills() {
    const input = h('input', { type: 'text', id: 'skill', autocomplete: 'off', placeholder: 'Till exempel: Excel' });
    const add = () => {
      const have = new Set(cv.skills.map((s) => s.toLowerCase()));
      for (const s of clean(input.value).split(/[,;\n]/).map((x) => x.trim()).filter(Boolean)) {
        if (!have.has(s.toLowerCase())) cv.skills.push(s);
        have.add(s.toLowerCase());
      }
      rerender('#skill');
    };
    return [
      ...heading('Kompetenser', 'Läs annonsen och ta med det du faktiskt kan: system, maskiner, metoder och legitimationer.'),
      h('form', { class: 'field', style: 'margin-top:1.4rem', onsubmit: (ev) => { ev.preventDefault(); add(); } },
        h('label', { for: 'skill' }, 'Kompetens'), h('div', { class: 'add' }, input, h('button', { class: 'btn btn--line' }, 'Lägg till')),
        h('small', {}, 'Skriv flera på en gång med kommatecken emellan.')),
      h('ul', { class: 'chips' }, cv.skills.map((s, i) => h('li', {}, s, icon('remove', `Ta bort ${s}`, () => removeFrom(cv.skills, i, s))))),
    ];
  },
  languages: () => [
    ...heading('Språk', 'Ta med alla språk du kan använda på jobbet, även svenska.'),
    ...rowsPanel(cv.languages, BLANK.languages, 'språket', (l) => {
      const level = h('select', { onchange: () => { l.level = level.value; changed(); } }, LANG_LEVELS.map((v) => h('option', { value: v }, LABELS.sv.levels[v])));
      level.value = l.level;
      return [field('Språk', l, 'name'), h('div', { class: 'field' }, h('label', {}, h('span', { class: 'label', style: 'font-weight:400' }, 'Nivå'), level))];
    }, 'Lägg till språk', 'Språket'),
  ],
  courses: () => [
    ...heading('Kurser och certifikat', 'Truckkort, heta arbeten, HLR, körkortsbehörigheter och kortare kurser.'),
    ...rowsPanel(cv.courses, BLANK.courses, 'kursen', (c) => [
      field('Kurs', c, 'title'), field('Utfärdare', c, 'org'),
      (() => { const f = field('År', c, 'year', { inputmode: 'numeric', maxlength: 4 }); f.style.flex = '0 0 4.5rem'; return f; })(),
    ], 'Lägg till kurs', 'Kursen'),
  ],
  references() {
    const r = cv.references;
    const modes = { none: 'Visa inget', request: 'Lämnas på begäran', list: 'Visa namn' };
    const out = [
      ...heading('Referenser', 'Vänta gärna med namnen tills arbetsgivaren frågar. Då hinner du förvarna personen.'),
      h('fieldset', { class: 'block' }, h('legend', {}, 'I ditt CV'),
        h('div', { class: 'pills' }, radios('refmode', modes, r.mode, (v, name) => h('span', {}, name), (v) => { r.mode = v; rerender(`[name="refmode"][value="${v}"]`); }))),
    ];
    if (r.mode !== 'list') return out;
    if (!r.people.length) r.people.push({ ...BLANK.people });
    return [...out,
      ...r.people.map((p, i) => h('article', { class: 'entry' }, h('div', { class: 'entry-body' },
        h('div', { class: 'grid', style: 'margin-top:1rem' },
          field('Namn', p, 'name'), field('Titel och arbetsplats', p, 'role'), field('Telefon', p, 'phone', { type: 'tel' }), field('E-post', p, 'email', { type: 'email' })),
        h('div', { class: 'actions' }, button('Ta bort referens', () => removeFrom(r.people, i, 'Referensen'), 'mini'))))),
      h('div', { class: 'actions' }, button('Lägg till referens', () => { r.people.push({ ...BLANK.people }); rerender(); })),
    ];
  },
  other: () => [
    ...heading('Övrigt', 'En egen rubrik för det som inte passar någon annanstans, till exempel intressen eller publikationer.'),
    h('div', { class: 'grid' },
      field('Rubrik', cv.other, 'title', { wide: true, placeholder: 'Övrigt' }),
      field('Text', cv.other, 'text', { wide: true, multiline: true, hint: 'Börja en rad med - för att göra en punkt.' })),
  ],
  templates() {
    const looks = h('div', { class: 'looks' }, radios('template', TEMPLATES, cv.design.template,
      (v, t) => [h('div', { class: 'thumb', 'data-thumb': v }), h('b', {}, t.name), h('small', {}, t.info)],
      (v) => { cv.design.template = v; changed(); }));
    const filter = (value) => {
      group = value;
      for (const label of looks.children) label.hidden = value !== 'alla' && TEMPLATES[label.firstChild.value].group !== value;
      drawThumbs();
    };
    const out = [
      ...heading('Mallar', `${Object.keys(TEMPLATES).length} att välja mellan. Texten följer med när du byter.`),
      h('fieldset', { class: 'block' }, h('legend', { class: 'sr' }, 'Visa mallar'),
        h('div', { class: 'pills', style: 'margin:0' }, radios('group', { alla: 'Alla', ...GROUPS }, group, (v, name) => h('span', {}, name), filter))),
      h('fieldset', { class: 'block' }, h('legend', { class: 'sr' }, 'Mall'), looks),
    ];
    for (const label of looks.children) label.hidden = group !== 'alla' && TEMPLATES[label.firstChild.value].group !== group;
    return out;
  },
  design() {
    const d = cv.design;
    const pick = (key) => (value) => {
      d[key] = value;
      changed();
    };
    const own = TEMPLATES[d.template];
    return [
      ...heading('Utseende', `Du använder mallen ${own.name}. Här ändrar du färg, typsnitt och ordning.`),
      h('fieldset', { class: 'block' }, h('legend', {}, 'Färg'),
        h('div', { class: 'pills swatches' },
          radios('accent', { '': 'Mallens färg' }, d.accent, (v, name) => h('span', { class: 'own' }, h('i', { style: `background:${own.accent}` }), name), pick('accent')),
          radios('accent', ACCENTS, d.accent, (v, name) => h('span', { class: 'swatch', style: `--c:${v}`, title: name }, h('i', { class: 'sr' }, name)), pick('accent')))),
      h('fieldset', { class: 'block' }, h('legend', {}, 'Typsnitt'),
        h('div', { class: 'pills' },
          radios('font', { '': `Mallens (${FONTS[own.font].name})` }, d.font, (v, name) => h('span', {}, name), pick('font')),
          radios('font', FONTS, d.font, (v, f) => h('span', { style: `font-family:"${f.family}"` }, f.name), pick('font')))),
      h('fieldset', { class: 'block' }, h('legend', {}, 'Textstorlek'),
        h('div', { class: 'pills' }, radios('size', SIZES, d.size, (v) => h('span', {}, v[0].toUpperCase() + v.slice(1)), pick('size')))),
      h('fieldset', { class: 'block' }, h('legend', {}, 'Språk på rubriker och datum'),
        h('div', { class: 'pills' }, radios('lang', { sv: 'Svenska', en: 'Engelska' }, d.lang, (v, name) => h('span', {}, name), pick('lang')))),
      h('div', { class: 'block' }, h('h3', {}, 'Ordning på avsnitten'),
        h('ol', { class: 'order' }, cv.order.map((key, i) => h('li', {}, h('span', {}, LABELS.sv[key]),
          icon('up', `Flytta upp ${LABELS.sv[key]}`, () => { move(cv.order, i, -1); rerender(); }, i === 0),
          icon('down', `Flytta ner ${LABELS.sv[key]}`, () => { move(cv.order, i, 1); rerender(); }, i === cv.order.length - 1))))),
    ];
  },
  review() {
    const items = review(cv, pageCount);
    return [
      ...heading('Granska', items.length ? 'Klicka på en rad för att komma till rätt flik. Be gärna någon annan läsa igenom också.' : 'Be gärna någon annan läsa igenom innan du skickar.'),
      items.length
        ? h('ul', { class: 'review' }, items.map((it) => h('li', { class: it.level }, h('button', { type: 'button', onclick: () => go(it.tab) }, h('b', {}, it.level === 'fix' ? 'Rätta' : 'Tips'), h('span', {}, it.text)))))
        : h('p', { class: 'done' }, 'Allt ser bra ut. Ditt CV är klart att laddas ner.'),
      h('div', { class: 'actions' }, button('Ladda ner PDF', actions.pdf, 'btn btn--main')),
    ];
  },
};

/* ---------- Rita ---------- */

const flik = (key) => `var(--flik-${(TABS.findIndex((t) => t[0] === key) % 5) + 1})`;

function drawTabs() {
  const fixes = isEmpty(cv) ? 0 : review(cv, pageCount).filter((x) => x.level === 'fix').length;
  $('tabs').replaceChildren(...TABS.map(([key, label]) => h('button', {
    type: 'button', style: `--flik:${flik(key)}`, 'aria-current': key === tab ? 'true' : null, 'data-tab': key, onclick: () => go(key),
  }, label, key === 'review' && fixes > 0 && h('span', { class: 'badge' }, String(fixes), h('span', { class: 'sr' }, ' att rätta')))));
}

function drawPanel() {
  const i = TABS.findIndex((t) => t[0] === tab);
  const next = TABS[i + 1];
  const panel = $('panel');
  panel.style.setProperty('--flik', flik(tab));
  panel.replaceChildren(...PANELS[tab]().flat().filter(Boolean),
    ...(next ? [h('div', { class: 'next' }, button(`Nästa: ${next[1]}`, () => go(next[0]), 'btn btn--main'))] : []));
  if (tab === 'templates') drawThumbs();
}

function go(key) {
  tab = key;
  $('desk').dataset.view = 'edit';
  syncSwitch();
  drawTabs();
  drawPanel();
  const current = $('tabs').querySelector('[aria-current]');
  $('tabs').scrollTo({ left: current.offsetLeft - 60 });
  window.scrollTo({ top: 0 });
  $('panel').focus({ preventScroll: true });
}

let thumbRun = 0;
async function drawThumbs() {
  const mine = (thumbRun += 1);
  const base = isEmpty(cv) ? exampleCv() : cv;
  for (const box of $('panel').querySelectorAll('[data-thumb]')) {
    if (box.childElementCount || !box.clientWidth) continue;
    const shown = { ...base, design: { ...cv.design, template: box.dataset.thumb } };
    await loadCvFonts(shown);
    if (mine !== thumbRun || !box.isConnected) return;
    const frame = framePage(renderPages(shown, host)[0], box.clientWidth);
    frame.inert = true;
    frame.setAttribute('aria-hidden', 'true');
    box.replaceChildren(frame);
  }
}

const sheetWidth = () => {
  const cs = getComputedStyle($('preview'));
  return Math.max(200, Math.min(794, $('preview').clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)));
};

let run = 0;
async function preview() {
  const mine = (run += 1);
  await loadCvFonts(cv);
  if (mine !== run) return;
  const pages = renderPages(cv, host);
  pageCount = pages.length;
  $('sheets').replaceChildren(...pages.map((p) => framePage(p, sheetWidth())));
  $('pages').textContent = pageCount === 1 ? '1 sida' : `${pageCount} sidor`;
  drawTabs();
}
new ResizeObserver(() => {
  if ($('preview').clientWidth) for (const f of $('sheets').children) scaleFrame(f, sheetWidth());
}).observe($('preview'));

/* ---------- Meddelanden ---------- */

let toastTimer;
function toast(text, action) {
  const t = $('toast');
  t.replaceChildren(text);
  if (action) {
    t.append(' ', h('button', { type: 'button', style: 'pointer-events:auto;background:none;border:0;padding:.3rem .5rem;color:var(--marker);font-weight:700;text-decoration:underline', onclick: () => { t.classList.remove('on'); t.replaceChildren(); action[1](); } }, action[0]));
  }
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.classList.remove('on'); t.replaceChildren(); }, action ? 8000 : 5000);
}

function ask(title, text, yes) {
  $('confirm-title').textContent = title;
  $('confirm-text').textContent = text;
  $('confirm-yes').textContent = yes;
  const dialog = $('confirm');
  dialog.returnValue = '';
  dialog.showModal();
  return new Promise((resolve) => dialog.addEventListener('close', () => resolve(dialog.returnValue === 'yes'), { once: true }));
}

/* ---------- Arkivmenyn ---------- */

async function readPhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const size = Math.min(480, side);
    const canvas = h('canvas', { width: size, height: size });
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, size, size);
    // Stående porträtt beskärs lite ovanför mitten, där ansiktet brukar vara.
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) * 0.3, side, side, 0, 0, size, size);
    return canvas.toDataURL('image/jpeg', 0.88);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function replaceCv(next) {
  cv = next;
  save();
  go('contact');
  preview();
}

async function printCv() {
  await loadCvFonts(cv);
  $('print').replaceChildren(...renderPages(cv, host));
  const title = document.title;
  document.title = fileName(cv, 'pdf').replace(/\.pdf$/, '');
  window.print();
  document.title = title;
}

const actions = {
  async pdf() {
    if (isEmpty(cv)) {
      toast('Fyll i dina uppgifter först, så finns det något att ladda ner.');
      return;
    }
    const btns = document.querySelectorAll('[data-action="pdf"]');
    if (btns[0].getAttribute('aria-busy')) return;
    btns.forEach((b) => b.setAttribute('aria-busy', 'true'));
    try {
      saveBlob(await createPdf(cv, host), fileName(cv, 'pdf'));
      toast('PDF:en är nedladdad.');
    } catch (err) {
      if (!(err instanceof UnsupportedText)) console.error(err);
      const why = err instanceof UnsupportedText
        ? `Typsnittet saknar tecknet ”${err.message}”.` : 'PDF:en gick inte att skapa.';
      if (await ask('Skriv ut till PDF i stället', `${why} Öppna utskriften och välj ”Spara som PDF” som skrivare, så kommer allt med.`, 'Öppna utskriften')) await printCv();
    } finally {
      btns.forEach((b) => b.removeAttribute('aria-busy'));
    }
  },
  print: printCv,
  'save-file'() {
    saveBlob(new Blob([JSON.stringify(cv, null, 2)], { type: 'application/json' }), fileName(cv, 'json'));
    toast('Filen är sparad. Öppna den här igen när du vill fortsätta.');
  },
  'open-file': () => $('file').click(),
  async example() {
    if (!isEmpty(cv) && !(await ask('Fyll i ett exempel?', 'Exemplet ersätter det du har skrivit. Spara som fil först om du vill ha kvar det.', 'Ersätt med exempel'))) return;
    const next = exampleCv();
    next.design = { ...cv.design };
    replaceCv(next);
  },
  async clear() {
    if (isEmpty(cv)) return;
    if (await ask('Rensa allt?', 'Ditt CV tas bort från den här webbläsaren. Det går inte att ångra om du inte har sparat det som fil.', 'Rensa allt')) replaceCv(emptyCv());
  },
};

$('file').addEventListener('change', async (ev) => {
  const [file] = ev.target.files;
  ev.target.value = '';
  if (!file) return;
  let raw = null;
  try {
    raw = JSON.parse(await file.text());
  } catch { /* Hanteras nedan. */ }
  if (!looksLikeCv(raw)) {
    toast('Filen gick inte att öppna. Välj en fil som du har sparat från Meritpärmen (.json).');
    return;
  }
  if (!isEmpty(cv) && !(await ask('Öppna filen?', 'Innehållet i filen ersätter det du har skrivit här.', 'Öppna filen'))) return;
  replaceCv(normalize(raw));
});

document.addEventListener('click', (ev) => {
  const menu = $('menu');
  const act = ev.target.closest('[data-action]');
  if (act || !menu.contains(ev.target)) menu.open = false;
  if (act) actions[act.dataset.action]();
});
$('menu').addEventListener('keydown', (ev) => {
  if (ev.key !== 'Escape') return;
  $('menu').open = false;
  $('menu').querySelector('summary').focus();
});

function syncSwitch() {
  for (const b of document.querySelectorAll('[data-show]')) b.setAttribute('aria-pressed', String(b.dataset.show === $('desk').dataset.view));
}
document.querySelector('.switch').addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-show]');
  if (!b) return;
  $('desk').dataset.view = b.dataset.show;
  syncSwitch();
  window.scrollTo({ top: 0 });
});

// Ctrl+P ska skriva ut CV:t, inte formuläret.
window.addEventListener('beforeprint', () => $('print').replaceChildren(...renderPages(cv, host)));

/* ---------- Start ---------- */

const wanted = new URLSearchParams(location.search).get('mall');
if (Object.hasOwn(TEMPLATES, wanted ?? '')) {
  cv.design.template = wanted;
  history.replaceState(null, '', location.pathname);
}
save();
drawTabs();
drawPanel();
preview();
