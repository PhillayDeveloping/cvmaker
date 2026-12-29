// Frågeflödet: en fråga i taget, svar att klicka på och ett CV som växer fram bredvid.
import {
  ACCENTS, BLANK, LABELS, LANG_LEVELS, TEMPLATES,
  clean, containsPersonnummer, formatPeriod, hasText, isEmpty, newestFirst, parseText, review,
} from './model.js';
import {
  COMMON_SKILLS, COMMON_TASKS, EXTRA_TASKS, FIELDS, GOALS, JOB_KINDS, LANGUAGES, LICENSES, SCHOOLS, TRAITS, VOLUNTEER,
  fieldsOf, findJob, joinTitle, pickFrom, searchJobs, splitTitle,
} from './bank.js';
import { VARIANTS, hasLine, lower, profiles, refreshProfile, toggle, toggleLine } from './write.js';
import { $, h, loadCv, setupActions, storeCv, toast } from './app.js';
import { exampleCv } from './example.js';
import { PLANS, isPaidMode } from './prices.js';
import { isLocked, onAccess } from './shop.js';
import { guard } from './protect.js';
import { PAGE_H, PAGE_W, framePage, loadCvFonts, measureHost, renderPages, scaleFrame } from './render.js';

const CHAPTERS = { du: 'Du', jobb: 'Jobb', skola: 'Utbildning', kan: 'Kunskaper', profil: 'Profil', klart: 'Klart' };
// Frågorna i ordning. Varje jobb och utbildning får egna följdfrågor, se SUBSTEPS.
const ORDER = ['namn', 'yrke', 'soker', 'jobb', 'skola', 'kan', 'sprak', 'kort', 'egenskaper', 'profil', 'kontakt', 'utseende', 'klar'];
const START = { du: 'namn', jobb: 'jobb', skola: 'skola', kan: 'kan', profil: 'egenskaper', klart: 'kontakt' };
const LISTS = { jobb: 'work', ideellt: 'volunteer', skola: 'education' };
const SUBSTEPS = { jobb: ['roll', 'var', 'gjorde'], ideellt: ['roll', 'var', 'gjorde'], skola: ['vad'] };

let cv = loadCv();
let step = '';
let pageCount = 1;
let schoolKind = ''; // Vald skolform för utbildningen som fylls i just nu
const host = measureHost();
const save = () => storeCv(cv);

/* ---------- Vägen genom frågorna ---------- */

function parse(id) {
  const m = id.match(/^(jobb|ideellt|skola)-(\d+)-(roll|var|gjorde|vad)$/);
  if (!m || !SUBSTEPS[m[1]].includes(m[3])) return null;
  const entry = cv[LISTS[m[1]]][Number(m[2])];
  return entry ? { kind: m[1], i: Number(m[2]), part: m[3], entry, key: LISTS[m[1]] } : null;
}
const valid = (id) => ORDER.includes(id) || parse(id) !== null;
const hub = (kind) => (kind === 'skola' ? 'skola' : 'jobb');
const chapterOf = (id) => {
  const sub = parse(id);
  if (sub) return hub(sub.kind);
  const at = ORDER.indexOf(id);
  return Object.keys(START).findLast((c) => ORDER.indexOf(START[c]) <= at);
};

function neighbour(id, delta) {
  const sub = parse(id);
  if (!sub) return ORDER[ORDER.indexOf(id) + delta];
  const parts = SUBSTEPS[sub.kind];
  const part = parts[parts.indexOf(sub.part) + delta];
  // Utan titel finns inget att fråga vidare om.
  if (!part || (delta > 0 && !sub.entry.title.trim())) return hub(sub.kind);
  return `${sub.kind}-${sub.i}-${part}`;
}

const go = (id) => { location.hash = id; };
function next() {
  const sub = parse(step);
  const to = neighbour(step, 1);
  if (sub && to === hub(sub.kind)) cv[sub.key] = newestFirst(cv[sub.key]);
  if (to) go(to);
}

function add(kind, values = {}) {
  cv[LISTS[kind]].unshift({ ...BLANK[LISTS[kind]], ...values });
  go(`${kind}-0-${SUBSTEPS[kind][0]}`);
}

/* ---------- Byggklossar ---------- */

let syncs = []; // Det som ska ritas om på frågan när ett svar ändras
let timer;
function touch() {
  refreshProfile(cv);
  for (const f of syncs) f();
  label();
  clearTimeout(timer);
  timer = setTimeout(() => { save(); preview(); }, 120);
}
window.addEventListener('pagehide', () => { clearTimeout(timer); save(); });
const live = (f) => { syncs.push(f); f(); };

const button = (text, onclick, cls = 'chip') => h('button', { type: 'button', class: cls, onclick }, text);

/** Svar att klicka på. options hämtas på nytt efter varje ändring så att egna svar också får en knapp. */
function chips(options, isOn, pick, { name = (x) => x, label: groupLabel, cls = '' } = {}) {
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
function field(text, value, set, { hint, multiline, wide, ...attrs } = {}) {
  const id = `f${(uid += 1)}`;
  const warn = h('p', { class: 'warn', hidden: true }, 'Det här ser ut som ett personnummer. Ta bort det ur ditt CV.');
  const check = () => { warn.hidden = attrs.type === 'tel' || !containsPersonnummer(input.value); };
  const input = h(multiline ? 'textarea' : 'input', {
    id, type: multiline ? null : 'text', value, autocomplete: 'off', 'aria-describedby': hint ? `${id}h` : null, ...attrs,
    oninput: () => { set(clean(input.value)); check(); touch(); },
  });
  check();
  return h('div', { class: `field${wide ? ' wide' : ''}` }, h('label', { for: id }, text), input, hint && h('small', { id: `${id}h` }, hint), warn);
}

/** Eget svar när inget av förslagen passar. */
function own(text, onadd, placeholder) {
  const id = `f${(uid += 1)}`;
  const submit = () => {
    const v = clean(input.value).trim();
    if (!v) return;
    if (containsPersonnummer(v)) { toast('Det där ser ut som ett personnummer. Det ska inte stå i ett CV.'); return; }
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
function when(text, entry, prefix, minYears = 0) {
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

const check = (text, entry) => {
  const box = h('input', { type: 'checkbox', checked: entry.now, onchange: () => { entry.now = box.checked; touch(); } });
  return h('label', { class: 'check wide' }, box, text);
};

/** Välj yrke: sök, eller gå via område. */
function jobPicker(value, set, startField) {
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
      areas.replaceChildren(title(FIELDS[area].name), ...jobs(Object.keys(FIELDS[area].jobs)),
        button('Andra områden', () => { area = ''; draw(); areas.querySelector('button').focus(); }, 'chip chip--more'));
    } else {
      areas.replaceChildren(title('Eller välj ett område'), ...Object.entries(FIELDS).map(([key, f]) =>
        button(f.name, () => { area = key; draw(); areas.querySelector('button').focus(); }, 'chip chip--area')));
    }
  };
  live(draw);
  return [input, areas];
}

const question = (title, intro) => [h('h1', { id: 'q', tabindex: -1 }, title), intro && h('p', { class: 'intro' }, intro)];

function cards(kind, noun) {
  return cv[LISTS[kind]].map((e, i) => h('li', {},
    h('button', { type: 'button', class: 'card', onclick: () => go(`${kind}-${i}-${SUBSTEPS[kind][0]}`) },
      h('b', {}, e.title.trim() || e.org.trim()), h('span', {}, [e.org.trim(), formatPeriod(e)].filter(Boolean).join(', ') || 'Klicka för att fylla i mer')),
    button('Ta bort', () => {
      const [gone] = cv[LISTS[kind]].splice(i, 1);
      show();
      toast(`${noun} togs bort.`, ['Ångra', () => { cv[LISTS[kind]].splice(i, 0, gone); show(); }]);
    }, 'drop')));
}

/* ---------- Frågorna ---------- */

// draw: innehållet. section: delen av CV:t som visas. done: är frågan besvarad? Annars står det ”Hoppa över”.
const STEPS = {
  namn: {
    section: 'contact', done: () => cv.contact.name.trim(),
    draw: () => [
      ...question('Vad heter du?', 'Svara på frågorna, så skriver vi ditt CV medan du klickar. Det tar ungefär fem minuter.'),
      h('div', { class: 'grid' },
        field('För- och efternamn', cv.contact.name, (v) => { cv.contact.name = v; }, { wide: true, autocomplete: 'name' }),
        field('Var bor du?', cv.contact.city, (v) => { cv.contact.city = v; }, { wide: true, autocomplete: 'address-level2', hint: 'Orten räcker.' })),
    ],
  },
  yrke: {
    section: 'contact', done: () => cv.contact.title.trim(),
    draw: () => [
      ...question('Vad vill du jobba som?', 'Välj det som ligger närmast. Det hamnar under ditt namn och styr vilka förslag du får.'),
      ...jobPicker(() => cv.contact.title, (v) => { cv.contact.title = v; }),
    ],
  },
  soker: {
    section: 'profile', done: () => cv.answers.goal,
    draw: () => [
      ...question('Vad söker du?'),
      chips(() => Object.keys(GOALS), (x) => cv.answers.goal === x, (x) => { cv.answers.goal = x; touch(); next(); }, { name: (x) => GOALS[x].name, cls: 'chips--big' }),
    ],
  },
  jobb: {
    section: 'work', done: () => cv.work.length || cv.volunteer.length,
    draw() {
      const some = cv.work.length + cv.volunteer.length > 0;
      return [
        ...question(some ? 'Har du gjort något mer?' : 'Vad har du jobbat med?',
          some ? 'Lägg till fler jobb, eller gå vidare.' : 'Börja med det senaste. Extrajobb, praktik och hjälp i en förening räknas också.'),
        some && h('ul', { class: 'cards' }, cards('jobb', 'Jobbet'), cards('ideellt', 'Uppdraget')),
        h('div', { class: 'chips chips--big chips--add' },
          button(cv.work.length ? 'Lägg till ett jobb till' : 'Lägg till ett jobb', () => add('jobb')),
          button('Lägg till praktik', () => { add('jobb'); newKind = 'praktik'; }),
          button('Lägg till ett ideellt uppdrag', () => add('ideellt'))),
        !some && h('p', { class: 'aside' }, 'Har du inte jobbat än? Hoppa över, så lyfter vi fram din utbildning i stället.'),
      ];
    },
  },
  skola: {
    section: 'education', done: () => cv.education.length,
    draw() {
      const some = cv.education.length > 0;
      return [
        ...question(some ? 'Har du gått någon mer utbildning?' : 'Vad har du gått för utbildning?',
          some ? 'Lägg till fler, eller gå vidare. Har du gått gymnasiet kan du hoppa över grundskolan.' : 'Börja med den senaste. Det gör inget om du inte är klar än.'),
        some && h('ul', { class: 'cards' }, cards('skola', 'Utbildningen')),
        h('div', { class: 'chips chips--add' }, Object.entries(SCHOOLS).map(([key, s]) => button(s.name, () => { schoolKind = key; add('skola', { title: s.title ?? '' }); }))),
      ];
    },
  },
  kan: {
    section: 'skills', done: () => cv.skills.length,
    draw() {
      const areas = fieldsOf(cv);
      const base = [...new Set([...pickFrom(areas, 'skills', 4), ...COMMON_SKILLS])];
      const has = (x) => cv.skills.some((s) => s.toLowerCase() === x.toLowerCase());
      return [
        ...question('Vad kan du?', 'Klicka i det du faktiskt kan. Fem till tio räcker, gärna sådant som står i annonsen.'),
        chips(() => [...base, ...cv.skills.filter((s) => !base.some((b) => b.toLowerCase() === s.toLowerCase()))], has,
          (x) => { cv.skills = has(x) ? cv.skills.filter((s) => s.toLowerCase() !== x.toLowerCase()) : [...cv.skills, x]; touch(); }),
        own('Något annat du kan', (v) => { for (const s of v.split(/[,;]/).map((x) => x.trim()).filter(Boolean)) if (!has(s)) cv.skills.push(s); }, 'Till exempel: AutoCAD'),
      ];
    },
  },
  sprak: {
    section: 'languages', done: () => cv.languages.some(hasText),
    draw() {
      const at = (x) => cv.languages.findIndex((l) => l.name.trim().toLowerCase() === x.toLowerCase());
      const put = (x) => { cv.languages = cv.languages.filter(hasText); if (at(x) < 0) cv.languages.push({ name: x, level: 'goda' }); };
      const levels = h('div', { class: 'levels' });
      const rows = new Map();
      live(() => {
        const list = cv.languages.filter(hasText);
        for (const l of list) {
          if (rows.has(l)) continue;
          const select = h('select', { onchange: () => { l.level = select.value; touch(); } }, LANG_LEVELS.map((v) => h('option', { value: v }, LABELS.sv.levels[v])));
          select.value = l.level;
          rows.set(l, h('label', {}, h('span', {}, `Hur bra kan du ${lower(l.name.trim())}?`), select));
        }
        levels.replaceChildren(...list.map((l) => rows.get(l)));
      });
      return [
        ...question('Vilka språk kan du?', 'Ta med alla du kan använda på jobbet, även svenska.'),
        chips(() => [...LANGUAGES, ...cv.languages.filter(hasText).map((l) => l.name.trim()).filter((n) => !LANGUAGES.some((x) => x.toLowerCase() === n.toLowerCase()))],
          (x) => at(x) >= 0, (x) => { if (at(x) >= 0) cv.languages.splice(at(x), 1); else put(x); touch(); }),
        own('Ett annat språk', put, 'Till exempel: teckenspråk'),
        levels,
      ];
    },
  },
  kort: {
    section: 'courses', done: () => cv.contact.license.trim() || cv.courses.some(hasText),
    draw() {
      const areas = fieldsOf(cv);
      const base = pickFrom(areas.length ? areas : ['lager', 'vard', 'restaurang'], 'certs', 2);
      const mine = () => cv.contact.license.split(',').map((x) => x.trim()).filter(Boolean);
      const at = (x) => cv.courses.findIndex((c) => c.title.trim().toLowerCase() === x.toLowerCase());
      const put = (x) => { cv.courses = cv.courses.filter(hasText); if (at(x) < 0) cv.courses.push({ ...BLANK.courses, title: x }); };
      return [
        ...question('Har du körkort eller certifikat?', 'Välj alla som gäller.'),
        h('p', { class: 'group' }, 'Körkort'),
        chips(() => LICENSES, (x) => mine().includes(x), (x) => {
          const now = toggle(mine(), x);
          cv.contact.license = [...LICENSES.filter((l) => now.includes(l)), ...now.filter((l) => !LICENSES.includes(l))].join(', ');
          touch();
        }, { label: 'Körkort' }),
        h('p', { class: 'group' }, 'Kurser och certifikat'),
        chips(() => [...base, ...cv.courses.map((c) => c.title.trim()).filter((t) => t && !base.some((b) => b.toLowerCase() === t.toLowerCase()))],
          (x) => at(x) >= 0, (x) => { if (at(x) >= 0) cv.courses.splice(at(x), 1); else put(x); touch(); }, { label: 'Kurser och certifikat' }),
        own('Något annat', put, 'Till exempel: motorsågskörkort'),
      ];
    },
  },
  egenskaper: {
    section: 'profile', done: () => cv.answers.traits.length,
    draw: () => [
      ...question('Hur är du på jobbet?', 'Välj två till fyra ord som dina kollegor skulle hålla med om. Vi skriver din profil av dem.'),
      chips(() => Object.keys(TRAITS), (x) => cv.answers.traits.includes(x), (x) => {
        const now = toggle(cv.answers.traits, x);
        if (now.length > 4) { toast('Fyra räcker. Ta bort ett ord först.'); return; }
        cv.answers.traits = now;
        cv.answers.variant ||= cv.profile.trim() ? '' : 'lagom';
        touch();
      }),
    ],
  },
  profil: {
    section: 'profile', done: () => cv.profile.trim(),
    draw() {
      const texts = profiles(cv);
      const area = field('Ändra texten om du vill', cv.profile, (v) => { cv.profile = v; }, { wide: true, multiline: true });
      const input = area.querySelector('textarea');
      const isOwn = cv.profile.trim() && !Object.values(texts).includes(cv.profile);
      const kept = cv.profile;
      const use = (text, variant) => {
        Object.assign(cv.answers, { variant, auto: variant ? text : '' });
        cv.profile = text;
        input.value = text;
        touch();
      };
      const options = [...(isOwn ? [['egen', 'Din egen text', kept]] : []), ...Object.entries(VARIANTS).map(([v, name]) => [v, name, texts[v]])].filter(([, , text]) => text);
      if (!options.length) return [...question('Berätta kort om dig', 'Skriv två till fyra meningar om vad du kan och vad du söker.'), area];
      const list = options.map(([v, name, text]) => {
        const b = h('button', { type: 'button', class: 'card card--text', onclick: () => use(text, v === 'egen' ? '' : v) }, h('b', {}, name), h('span', {}, text));
        live(() => b.setAttribute('aria-pressed', String(cv.profile === text)));
        return b;
      });
      return [...question('Vilken text låter som du?', 'Den här står överst i ditt CV. Välj en och ändra den om något inte stämmer.'), h('div', { class: 'cards' }, list), area];
    },
  },
  kontakt: {
    section: 'contact', done: () => cv.contact.phone.trim() || cv.contact.email.trim(),
    draw: () => [
      ...question('Hur når arbetsgivaren dig?', 'Kontrollera telefonnumret en extra gång.'),
      h('div', { class: 'grid' },
        field('Telefon', cv.contact.phone, (v) => { cv.contact.phone = v; }, { type: 'tel', autocomplete: 'tel', wide: true }),
        field('E-post', cv.contact.email, (v) => { cv.contact.email = v; }, { type: 'email', autocomplete: 'email', wide: true }),
        field('LinkedIn (frivilligt)', cv.contact.linkedin, (v) => { cv.contact.linkedin = v; }, { inputmode: 'url', placeholder: 'linkedin.com/in/…', wide: true })),
    ],
  },
  utseende: {
    section: 'contact', done: () => true,
    draw() {
      const ids = Object.keys(TEMPLATES);
      const chosen = cv.design.template;
      // Den valda mallen ska synas även när den ligger långt ner i listan.
      const first = [...new Set([chosen, ...ids])].slice(0, 8);
      const looks = h('div', { class: 'looks', role: 'group', 'aria-label': 'Mall' });
      const make = (id) => {
        const b = h('button', { type: 'button', class: 'pick', onclick: () => { cv.design.template = id; touch(); } },
          h('div', { class: 'thumb', 'data-thumb': id }), h('b', {}, TEMPLATES[id].name), h('small', {}, TEMPLATES[id].info));
        live(() => b.setAttribute('aria-pressed', String(cv.design.template === id)));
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
          onclick: () => { cv.design.accent = c; touch(); for (const t of looks.querySelectorAll('.thumb')) t.replaceChildren(); drawThumbs(); } });
        live(() => {
          b.style.setProperty('--c', c || TEMPLATES[cv.design.template].accent);
          b.setAttribute('aria-pressed', String(cv.design.accent === c));
        });
        return h('div', {}, b, !c && h('span', { 'aria-hidden': 'true' }, 'Mallens'));
      }));
      return [
        ...question('Hur ska det se ut?', 'Du kan byta när du vill. Texten är densamma.'),
        h('p', { class: 'group' }, 'Färg'), swatch, h('p', { class: 'group' }, 'Mall'), looks, more,
      ];
    },
    after: () => drawThumbs(),
  },
  klar: {
    section: 'contact', done: () => true,
    draw() {
      if (isEmpty(cv)) return [...question('Här är det tomt än', 'Svara på några frågor först, så finns det ett CV att ladda ner.'), button('Börja från början', () => go('namn'), 'btn btn--sun')];
      const items = review(cv, pageCount);
      const fixes = items.filter((x) => x.level === 'fix').length;
      const to = (it) => {
        if (it.tab === 'contact') return cv.contact.name.trim() ? 'kontakt' : 'namn';
        return { profile: 'profil', work: 'jobb', volunteer: 'jobb', education: 'skola', skills: 'kan', languages: 'sprak', courses: 'kort', design: 'utseende' }[it.tab];
      };
      return [
        ...question(fixes ? 'Nästan klart' : 'Ditt CV är klart', fixes ? 'Rätta det här innan du skickar ditt CV.' : 'Läs igenom det en gång och be gärna någon annan göra det också.'),
        items.length > 0 && h('ul', { class: 'review' }, items.map((it) => h('li', { class: it.level }, h('button', {
          type: 'button', onclick: () => { if (to(it)) go(to(it)); else location.href = `../redigera/index.html#${it.tab}`; },
        }, h('b', {}, it.level === 'fix' ? 'Rätta' : 'Tips'), h('span', {}, it.text))))),
        h('div', { class: 'finish' }, h('button', { type: 'button', class: 'btn btn--sun', 'data-action': 'pdf' }, 'Ladda ner PDF'),
          h('button', { type: 'button', class: 'btn btn--line', 'data-action': 'save-file' }, 'Spara som fil')),
        isPaidMode && isLocked(cv) && h('p', { class: 'aside' }, `PDF:en kostar ${PLANS.cv.price} för det här CV:t. Med ett abonnemang för ${PLANS.sub.price} gör du så många du vill.`),
        h('p', { class: 'aside' }, 'Vill du lägga till foto eller referenser, eller ändra varje ord? ', h('a', { href: '../redigera/index.html' }, 'Öppna redigeraren'), '. Allt du har svarat följer med.'),
      ];
    },
  },
};

let newKind = ''; // Typ av anställning för jobbet som just lades till
const PARTS = {
  roll({ kind, entry }) {
    const now = splitTitle(entry.title);
    const jobKind = now.kind || newKind;
    newKind = '';
    if (kind === 'ideellt') {
      const input = field('Skriv själv', entry.title, (v) => { entry.title = v; }, { placeholder: 'Till exempel: scoutledare' });
      return [
        ...question('Vad gjorde du?', 'Föreningsliv visar att du tar ansvar.'),
        chips(() => Object.keys(VOLUNTEER), (x) => entry.title === x, (x) => { entry.title = x; touch(); next(); }), input,
      ];
    }
    const taken = cv.work.filter((e) => e !== entry).length;
    return [
      ...question(jobKind === 'praktik' ? 'Vad gjorde du praktik som?' : taken ? 'Vad jobbade du som där?' : 'Vad jobbade du som?', 'Välj det som ligger närmast.'),
      ...jobPicker(() => splitTitle(entry.title).title, (v) => { entry.title = joinTitle(v, splitTitle(entry.title).kind || jobKind); }, fieldsOf(cv)[0]),
    ];
  },
  var({ kind, entry }) {
    const jobKind = () => splitTitle(entry.title).kind;
    const volunteer = kind === 'ideellt';
    return [
      ...question(volunteer ? 'Var och när?' : 'Var jobbade du och när?', 'Minns du inte månaden räcker det med året.'),
      h('div', { class: 'grid' },
        field(volunteer ? 'Förening eller organisation' : 'Arbetsgivare', entry.org, (v) => { entry.org = v; }),
        field('Ort', entry.city, (v) => { entry.city = v; }),
        when('Från', entry, 'from'), when('Till', entry, 'to'),
        check(volunteer ? 'Jag gör det fortfarande' : 'Jag jobbar kvar här', entry)),
      !volunteer && h('p', { class: 'group' }, 'Vad var det för jobb?'),
      !volunteer && chips(() => Object.keys(JOB_KINDS), (x) => jobKind() === x, (x) => { entry.title = joinTitle(splitTitle(entry.title).title, x); touch(); }, { name: (x) => JOB_KINDS[x], label: 'Typ av jobb' }),
    ];
  },
  gjorde({ kind, entry }) {
    const { title } = splitTitle(entry.title);
    const base = (kind === 'ideellt' ? VOLUNTEER[title] : findJob(title)?.tasks) ?? COMMON_TASKS;
    const known = new Set([...base, ...EXTRA_TASKS].map((x) => x.toLowerCase()));
    const mine = () => parseText(entry.desc).filter((l) => l.bullet && !known.has(l.text.toLowerCase())).map((l) => l.text);
    const flip = (x) => { entry.desc = toggleLine(entry.desc, x); touch(); };
    const on = (x) => hasLine(entry.desc, x);
    return [
      ...question(`Vad gjorde du som ${lower(title)}?`, 'Klicka i det som stämmer. Tre till sex punkter räcker.'),
      chips(() => [...base, ...mine()], on, flip),
      h('p', { class: 'group' }, 'Hade du extra ansvar?'),
      chips(() => EXTRA_TASKS, on, flip, { label: 'Extra ansvar' }),
      own('Något annat du gjorde', (v) => { if (!on(v)) flip(v); }, 'Till exempel: ansvar för julskyltningen'),
    ];
  },
  vad({ entry }) {
    const known = SCHOOLS[schoolKind] ?? Object.values(SCHOOLS).find((s) => s.titles.includes(entry.title.trim())) ?? SCHOOLS.annan;
    const input = field('Utbildning', entry.title, (v) => { entry.title = v; }, { wide: true });
    return [
      ...question(known.ask),
      known.titles.length > 1 && chips(() => known.titles, (x) => entry.title === x, (x) => { entry.title = x; input.querySelector('input').value = x; touch(); }),
      h('div', { class: 'grid' }, input,
        field('Skola', entry.org, (v) => { entry.org = v; }), field('Ort', entry.city, (v) => { entry.city = v; }),
        when('Från', entry, 'from'), when('Till', entry, 'to', 6), check('Jag läser fortfarande', entry)),
    ];
  },
};

/* ---------- Rita frågan ---------- */

const current = () => {
  const sub = parse(step);
  if (!sub) return STEPS[step];
  return {
    section: sub.key, draw: () => PARTS[sub.part](sub),
    done: () => ({ roll: sub.entry.title, var: sub.entry.org + sub.entry.fromY, gjorde: sub.entry.desc, vad: sub.entry.title })[sub.part].trim(),
  };
};

function label() {
  $('next').hidden = step === 'klar';
  $('next').textContent = step === 'utseende' ? 'Visa mitt CV' : current().done() ? 'Nästa' : 'Hoppa över';
  $('back').hidden = step === 'namn';
}

const flik = (chapter) => `var(--flik-${(Object.keys(CHAPTERS).indexOf(chapter) % 5) + 1})`;

function drawChapters() {
  const now = chapterOf(step);
  const keys = Object.keys(CHAPTERS);
  $('chapters').replaceChildren(...keys.map((c) => h('button', {
    type: 'button', style: `--flik:${flik(c)}`, 'aria-current': c === now ? 'step' : null, class: keys.indexOf(c) > keys.indexOf(now) ? 'later' : null, onclick: () => go(START[c]),
  }, h('span', {}, CHAPTERS[c]))));
}

function show() {
  const id = location.hash.slice(1);
  if (!valid(id)) {
    history.replaceState(null, '', `#${valid(cv.answers.step) ? cv.answers.step : isEmpty(cv) ? 'namn' : 'klar'}`);
    return show();
  }
  // Påbörjade poster utan innehåll städas bort när man lämnar dem.
  if (!parse(id)) for (const key of Object.values(LISTS)) cv[key] = cv[key].filter((e) => e.title.trim() || e.org.trim());
  if (id === 'skola') schoolKind = '';
  const moved = step !== id;
  step = id;
  cv.answers.step = id;
  syncs = [];
  leftovers = [];
  const now = current();
  document.documentElement.style.setProperty('--flik', flik(chapterOf(id)));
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
  const base = isEmpty(cv) ? exampleCv() : cv;
  for (const box of $('step').querySelectorAll('[data-thumb]')) {
    if (box.childElementCount) continue;
    const shown = { ...base, design: { ...cv.design, template: box.dataset.thumb } };
    await loadCvFonts(shown);
    if (mine !== thumbRun || !box.isConnected) return;
    const page = await guard(renderPages(shown, host)[0], host, isLocked(cv), box.clientWidth);
    if (mine !== thumbRun || !box.isConnected) return;
    const frame = framePage(page, box.clientWidth);
    frame.inert = true;
    frame.setAttribute('aria-hidden', 'true');
    box.replaceChildren(frame);
  }
}

/* ---------- CV:t bredvid ---------- */

const LEAVES = '.cv-name, .cv-role, .cv-contact-item, .cv-t, .cv-title, .cv-org, .cv-when';
let texts = new Set(); // Det som stod i CV:t vid förra ritningen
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
  await loadCvFonts(cv);
  if (mine !== run) return;
  const pages = renderPages(cv, host);
  const plain = pages[0].cloneNode(true);
  if (pages.length !== pageCount) {
    pageCount = pages.length;
    if (step === 'klar') show();
  }
  mark(pages);
  const locked = isLocked(cv);
  const mini = await guard(plain, host, locked, 46);
  const shown = [];
  for (const [i, p] of pages.entries()) shown.push(await guard(p, host, locked, PAGE_W, `Förhandsvisning av ditt CV, sida ${i + 1}`));
  if (mine !== run) return;
  shownPages = shown;
  const { section } = current();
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
  const pages = await Promise.all(renderPages(cv, host).map((p) => guard(p, host, isLocked(cv), PAGE_W)));
  $('look-pages').replaceChildren(...pages.map((p) => framePage(p, w)));
});

/* ---------- Start ---------- */

onAccess(() => {
  $('look').close();
  show();
});
setupActions({
  host,
  save,
  get: () => cv,
  replace(next) {
    cv = next;
    step = '';
    texts = new Set();
    history.replaceState(null, '', `#${isEmpty(cv) ? 'namn' : 'klar'}`);
    save();
    show();
  },
});

$('ask').addEventListener('submit', (ev) => {
  ev.preventDefault();
  for (const f of leftovers) f();
  next();
});
$('back').addEventListener('click', () => {
  const to = neighbour(step, -1);
  if (to) go(to);
});
window.addEventListener('hashchange', show);

const wanted = new URLSearchParams(location.search).get('mall');
if (Object.hasOwn(TEMPLATES, wanted ?? '')) {
  cv.design.template = wanted;
  history.replaceState(null, '', location.pathname + location.hash);
}
save();
show();
