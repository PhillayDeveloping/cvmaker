// Frågorna om CV:t. Motorn finns i js/flow.js.
import { BLANK, LABELS, LANG_LEVELS, docName, formatPeriod, hasText, isEmpty, newestFirst, parseText, review } from './model.js';
import {
  COMMON_SKILLS, COMMON_TASKS, EXTRA_TASKS, FIELDS, GOALS, JOB_KINDS, LANGUAGES, LICENSES, SCHOOLS, TRAITS, VOLUNTEER,
  fieldsOf, findJob, joinTitle, pickFrom, splitTitle,
} from './bank.js';
import { VARIANTS, hasLine, lower, profiles, refreshProfile, toggle, toggleLine } from './write.js';
import { $, addressOf, h, openDoc, storeDoc, toast } from './app.js';
import { exampleCv } from './example.js';
import { button, check, chips, field, go, jobPicker, live, looksStep, next, own, pageCount, question, show, startFlow, touch, when } from './flow.js';
import { get, list, put } from './library.js';

const CHAPTERS = { du: 'Du', jobb: 'Jobb', skola: 'Utbildning', kan: 'Kunskaper', profil: 'Profil', klart: 'Klart' };
// Frågorna i ordning. Varje jobb och utbildning får egna följdfrågor, se SUBSTEPS.
const ORDER = ['namn', 'yrke', 'soker', 'jobb', 'skola', 'kan', 'sprak', 'kort', 'egenskaper', 'profil', 'kontakt', 'utseende', 'klar'];
const START = { du: 'namn', jobb: 'jobb', skola: 'skola', kan: 'kan', profil: 'egenskaper', klart: 'kontakt' };
const LISTS = { jobb: 'work', ideellt: 'volunteer', skola: 'education' };
const SUBSTEPS = { jobb: ['roll', 'var', 'gjorde'], ideellt: ['roll', 'var', 'gjorde'], skola: ['vad'] };

const fromLetter = get('brev', new URLSearchParams(location.search).get('brev'));
let cv = openDoc('cv');
if (fromLetter && isEmpty(cv)) {
  // Den som började med brevet slipper skriva samma sak igen.
  Object.assign(cv.contact, fromLetter.contact, { title: fromLetter.contact.title || fromLetter.job });
  cv.design = { ...fromLetter.design };
  cv.answers.step = 'namn';
  storeDoc(cv);
  put({ ...fromLetter, cv: cv.id });
}
let schoolKind = ''; // Vald skolform för utbildningen som fylls i just nu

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

function leave(step) {
  const sub = parse(step);
  const to = neighbour(step, 1);
  if (sub && to === hub(sub.kind)) cv[sub.key] = newestFirst(cv[sub.key]);
  if (to) go(to);
}

function add(kind, values = {}) {
  cv[LISTS[kind]].unshift({ ...BLANK[LISTS[kind]], ...values });
  go(`${kind}-0-${SUBSTEPS[kind][0]}`);
}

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

/** Breven som hör till CV:t, och vägen till ett nytt. */
function letterPart() {
  const letters = list('brev').filter((b) => b.cv === cv.id);
  return [
    h('h2', { class: 'group' }, letters.length ? 'Personliga brev till det här CV:t' : 'Behöver du ett personligt brev också?'),
    letters.length ? h('ul', { class: 'cards' }, letters.map((b) => h('li', {}, h('a', { class: 'card', href: addressOf(b) }, h('b', {}, docName(b))))))
      : h('p', { class: 'aside aside--near' }, 'Svara på några frågor till, så skriver vi ett brev som hör ihop med ditt CV och ser likadant ut.'),
    h('div', { class: 'finish' }, h('a', { class: 'btn btn--line', href: `../brev/index.html?ny&cv=${cv.id}` }, letters.length ? 'Skriv ett brev till' : 'Skriv ett personligt brev')),
  ];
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
  utseende: looksStep(() => cv.design),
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
          type: 'button', onclick: () => { if (to(it)) go(to(it)); else location.href = `${addressOf(cv, 'redigera')}#${it.tab}`; },
        }, h('b', {}, it.level === 'fix' ? 'Rätta' : 'Tips'), h('span', {}, it.text))))),
        h('div', { class: 'finish' }, h('button', { type: 'button', class: 'btn btn--sun', 'data-action': 'pdf' }, 'Ladda ner PDF'),
          h('button', { type: 'button', class: 'btn btn--line', 'data-action': 'save-file' }, 'Spara som fil')),
        ...letterPart(),
        h('p', { class: 'aside' }, 'Vill du lägga till foto eller referenser, eller ändra varje ord? ', h('a', { href: addressOf(cv, 'redigera') }, 'Öppna redigeraren'), '. Allt du har svarat följer med.'),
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

const current = (id) => {
  const sub = parse(id);
  if (!sub) return STEPS[id];
  return {
    section: sub.key, draw: () => PARTS[sub.part](sub),
    done: () => ({ roll: sub.entry.title, var: sub.entry.org + sub.entry.fromY, gjorde: sub.entry.desc, vad: sub.entry.title })[sub.part].trim(),
  };
};

startFlow({
  get: () => cv,
  set: (next) => { cv = next; },
  save: () => storeDoc(cv),
  chapters: CHAPTERS, start: (chapter) => START[chapter], first: () => 'namn',
  valid, chapterOf, neighbour, next: leave, current,
  refresh: () => refreshProfile(cv),
  enter(id) {
    // Påbörjade poster utan innehåll städas bort när man lämnar dem.
    if (!parse(id)) for (const key of Object.values(LISTS)) cv[key] = cv[key].filter((e) => e.title.trim() || e.org.trim());
    if (id === 'skola') schoolKind = '';
  },
  example: exampleCv, your: 'ditt CV', showLabel: 'Visa mitt CV',
});
