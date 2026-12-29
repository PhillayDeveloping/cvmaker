// Frågorna om det personliga brevet. Motorn finns i js/flow.js, reglerna för texten i js/letter.js.
import { docName, formatPeriod, hasText, isEmpty } from './model.js';
import { TRAITS, findJob } from './bank.js';
import { toggle } from './write.js';
import {
  LETTER_VARIANTS, REASONS, SOURCES, STARTS, YEARS,
  followCv, isExperienced, letters, needsYears, refreshLetter, reviewLetter, taskOptions,
} from './letter.js';
import { addressOf, h, openDoc, storeDoc, toast } from './app.js';
import { exampleLetter } from './example.js';
import { button, chips, field, go, jobPicker, live, looksStep, next, own, pageCount, question, startFlow, touch } from './flow.js';
import { get, list } from './library.js';

const CHAPTERS = { jobbet: 'Jobbet', du: 'Du', varfor: 'Varför', brevet: 'Brevet', klart: 'Klart' };
const IN = {
  cv: 'jobbet', jobb: 'jobbet', var: 'jobbet', erfarenhet: 'du', lyfta: 'du', exempel: 'du', egenskaper: 'du',
  varfor: 'varfor', start: 'varfor', text: 'brevet', kontakt: 'klart', utseende: 'klart', klar: 'klart',
};
const MAX = { tasks: 3, traits: 3, reasons: 2 };

const wantedCv = new URLSearchParams(location.search).get('cv');
const cvs = list('cv');
let doc = openDoc('brev');

/** Kopplar brevet till ett CV, eller till inget. */
function link(cv) {
  doc.cv = cv?.id ?? '';
  if (cv) followCv(doc, cv);
  else Object.assign(doc, { work: [], education: [] });
}
const suggested = cvs.find((c) => c.id === wantedCv) ?? (cvs.length === 1 ? cvs[0] : null);
if (doc.cv) followCv(doc, get('cv', doc.cv));
else if (isEmpty(doc) && suggested) link(suggested);

// Frågor som inte behövs hoppas över: val av CV när det inte finns något, och erfarenhet när den står i CV:t.
const order = () => Object.keys(IN).filter((id) => (id === 'cv' ? cvs.length > 0 : id === 'erfarenhet' ? needsYears(doc) : true));

/** Väljer flera, men inte fler än att brevet håller sig kort. */
function pick(key, x) {
  const now = toggle(doc.answers[key], x);
  if (now.length > MAX[key]) {
    toast(`${MAX[key] === 2 ? 'Två' : 'Tre'} räcker. Ta bort något först.`);
    return;
  }
  doc.answers[key] = now;
  touch();
}

/* ---------- Frågorna ---------- */

const STEPS = {
  cv: {
    section: 'contact', done: () => true,
    draw() {
      const choose = (cv) => () => { link(cv); touch(); next(); };
      const card = (cv, name, info) => {
        const b = h('button', { type: 'button', class: 'card', onclick: choose(cv) }, h('b', {}, name), info && h('span', {}, info));
        live(() => b.setAttribute('aria-pressed', String(doc.cv === (cv?.id ?? ''))));
        return h('li', {}, b);
      };
      return [
        ...question('Vilket CV ska brevet höra till?', 'Vi hämtar dina uppgifter därifrån, och brevet får samma utseende.'),
        h('ul', { class: 'cards cards--pick' },
          cvs.map((cv) => card(cv, docName(cv), [cv.contact.name, cv.work.filter(hasText).slice(0, 1).map((e) => [e.org, formatPeriod(e)].filter(Boolean).join(', '))[0]].filter(Boolean).join('. '))),
          card(null, 'Inget av dem', 'Skriv brevet för sig.')),
      ];
    },
  },
  jobb: {
    section: 'text', done: () => doc.job.trim(),
    draw: () => [
      ...question('Vilket jobb söker du?', doc.cv ? 'Svara på några frågor, så skriver vi brevet medan du klickar. Det du har gjort hämtar vi från ditt CV.' : 'Svara på några frågor, så skriver vi brevet medan du klickar.'),
      ...jobPicker(() => doc.job, (v) => { doc.job = v; }, findJob(doc.contact.title)?.field, doc.contact.title.trim()),
    ],
  },
  var: {
    section: 'to', done: () => doc.company.trim(),
    draw: () => [
      ...question('Var finns jobbet?'),
      h('div', { class: 'grid' },
        field('Arbetsgivare', doc.company, (v) => { doc.company = v; }, { wide: true, autocomplete: 'off', placeholder: 'Till exempel: Region Örebro län' }),
        field('Kontaktperson (frivilligt)', doc.person, (v) => { doc.person = v; }, { wide: true, hint: 'Namnet står ofta längst ner i annonsen. Då kan brevet börja med ”Hej” och namnet.' })),
      h('p', { class: 'group' }, 'Hur hittade du jobbet?'),
      chips(() => Object.keys(SOURCES), (x) => doc.answers.source === x, (x) => { doc.answers.source = doc.answers.source === x ? '' : x; touch(); }, { name: (x) => SOURCES[x].name, label: 'Hur hittade du jobbet?' }),
    ],
  },
  erfarenhet: {
    section: 'text', done: () => doc.answers.years,
    draw: () => [
      ...question('Har du jobbat med det förut?', 'Praktik och extrajobb räknas.'),
      chips(() => Object.keys(YEARS), (x) => doc.answers.years === x, (x) => { doc.answers.years = x; touch(); next(); }, { name: (x) => YEARS[x].name, cls: 'chips--big' }),
    ],
  },
  lyfta: {
    section: 'text', done: () => doc.answers.tasks.length,
    draw() {
      const base = taskOptions(doc);
      const has = (x) => doc.answers.tasks.includes(x);
      return [
        ...(isExperienced(doc) ? question('Vad är du van vid?', 'Välj två eller tre saker som du har gjort och som passar jobbet.')
          : question('Vad lockar dig mest med jobbet?', 'Välj två eller tre saker som du vill arbeta med.')),
        chips(() => [...base, ...doc.answers.tasks.filter((t) => !base.includes(t))], has, (x) => pick('tasks', x)),
        own('Något annat', (v) => { if (!has(v)) pick('tasks', v); }, 'Till exempel: planering av scheman'),
      ];
    },
  },
  exempel: {
    section: 'text', done: () => doc.answers.proud.trim(),
    draw: () => [
      ...question('Vad är du stolt över?', 'En mening räcker. Den gör att ditt brev inte låter som alla andras.'),
      field('Något du har gjort bra', doc.answers.proud, (v) => { doc.answers.proud = v; }, {
        multiline: true, rows: 3, placeholder: 'Till exempel: Förra sommaren lärde jag upp fyra nya kollegor.', hint: 'Det kan vara från ett jobb, skolan eller en förening.' }),
    ],
  },
  egenskaper: {
    section: 'text', done: () => doc.answers.traits.length,
    draw: () => [
      ...question('Hur är du på jobbet?', 'Välj två eller tre ord, gärna sådana som står i annonsen.'),
      chips(() => Object.keys(TRAITS), (x) => doc.answers.traits.includes(x), (x) => pick('traits', x)),
    ],
  },
  varfor: {
    section: 'text', done: () => doc.answers.reasons.length || doc.answers.why.trim(),
    draw: () => [
      ...question('Varför vill du ha just det här jobbet?', 'Välj en eller två anledningar.'),
      chips(() => Object.keys(REASONS), (x) => doc.answers.reasons.includes(x), (x) => pick('reasons', x), { name: (x) => REASONS[x].name }),
      field('Med egna ord (frivilligt)', doc.answers.why, (v) => { doc.answers.why = v; }, { multiline: true, rows: 2, placeholder: 'Till exempel: Jag gillar att ni satsar på att utbilda personalen.' }),
    ],
  },
  start: {
    section: 'text', done: () => doc.answers.start,
    draw: () => [
      ...question('När kan du börja?'),
      chips(() => Object.keys(STARTS), (x) => doc.answers.start === x, (x) => { doc.answers.start = x; touch(); next(); }, { name: (x) => STARTS[x].name, cls: 'chips--big' }),
    ],
  },
  text: {
    section: 'text', done: () => doc.text.trim(),
    draw() {
      const texts = letters(doc);
      const subject = field('Rubrik', doc.subject, (v) => { doc.subject = v; }, { wide: true });
      const area = field('Ditt brev', doc.text, (v) => { doc.text = v; }, { wide: true, multiline: true, rows: 16, hint: 'Ditt namn läggs till under hälsningen.' });
      const input = area.querySelector('textarea');
      const put = (text, auto) => {
        Object.assign(doc, { text });
        doc.answers.auto = auto;
        input.value = text;
        touch();
      };
      const use = (variant) => {
        const [before, auto, was] = [doc.text, doc.answers.auto, doc.answers.variant];
        const mine = before.trim() && before !== auto;
        doc.answers.variant = variant;
        put(texts[variant], texts[variant]);
        if (mine) toast('Din egen text byttes ut.', ['Ångra', () => { doc.answers.variant = was; put(before, auto); }]);
      };
      return [
        ...question('Vilket brev låter som du?', 'Välj ett och ändra det som inte stämmer.'),
        chips(() => Object.keys(LETTER_VARIANTS), (v) => doc.text === texts[v], use, { name: (v) => LETTER_VARIANTS[v], label: 'Förslag' }),
        h('div', { class: 'grid grid--text' }, subject, area),
      ];
    },
  },
  kontakt: {
    section: 'contact', done: () => doc.contact.name.trim() && (doc.contact.phone.trim() || doc.contact.email.trim()),
    draw() {
      const c = doc.contact;
      const f = (text, key, attrs) => field(text, c[key], (v) => { c[key] = v; }, { wide: true, ...attrs });
      return [
        ...question('Vem är brevet från?', doc.cv ? 'Det här är hämtat från ditt CV. Ändrar du här ändras bara brevet.' : 'Det här står överst i brevet.'),
        h('div', { class: 'grid' },
          f('För- och efternamn', 'name', { autocomplete: 'name' }),
          f('Yrke eller titel (frivilligt)', 'title'),
          f('Telefon', 'phone', { type: 'tel', autocomplete: 'tel' }),
          f('E-post', 'email', { type: 'email', autocomplete: 'email' }),
          f('Ort', 'city', { autocomplete: 'address-level2' })),
      ];
    },
  },
  utseende: looksStep(() => doc.design),
  klar: {
    section: 'text', done: () => true,
    draw() {
      if (isEmpty(doc)) return [...question('Här är det tomt än', 'Svara på några frågor först, så finns det ett brev att ladda ner.'), button('Börja från början', () => go('jobb'), 'btn btn--sun')];
      const items = reviewLetter(doc, pageCount);
      const fixes = items.filter((x) => x.level === 'fix').length;
      const cv = get('cv', doc.cv);
      return [
        ...question(fixes ? 'Nästan klart' : 'Ditt brev är klart', fixes ? 'Rätta det här innan du skickar brevet.' : 'Läs igenom det en gång. Låter det som du?'),
        items.length > 0 && h('ul', { class: 'review' }, items.map((it) => h('li', { class: it.level }, h('button', { type: 'button', onclick: () => go(it.tab) },
          h('b', {}, it.level === 'fix' ? 'Rätta' : 'Tips'), h('span', {}, it.text))))),
        h('div', { class: 'finish' }, h('button', { type: 'button', class: 'btn btn--sun', 'data-action': 'pdf' }, 'Ladda ner PDF'),
          h('button', { type: 'button', class: 'btn btn--line', 'data-action': 'save-file' }, 'Spara som fil')),
        h('h2', { class: 'group' }, cv ? 'CV:t som hör till' : 'Behöver du ett CV också?'),
        cv ? h('ul', { class: 'cards' }, h('li', {}, h('a', { class: 'card', href: addressOf(cv) }, h('b', {}, docName(cv)))))
          : [h('p', { class: 'aside aside--near' }, 'Dina uppgifter och utseendet följer med från brevet.'),
            h('div', { class: 'finish' }, h('a', { class: 'btn btn--line', href: `../skapa/index.html?ny&brev=${doc.id}` }, 'Skapa ett CV'))],
        h('p', { class: 'aside' }, 'Söker du fler jobb? Kopiera brevet i ', h('a', { href: '../parm/index.html' }, 'din pärm'), ' och byt arbetsgivare.'),
      ];
    },
  },
};

startFlow({
  get: () => doc,
  set: (next) => { doc = next; },
  save: () => storeDoc(doc),
  chapters: CHAPTERS,
  start: (chapter) => order().find((id) => IN[id] === chapter),
  first: () => (cvs.length && !doc.cv ? 'cv' : 'jobb'),
  valid: (id) => order().includes(id),
  chapterOf: (id) => IN[id],
  neighbour: (id, delta) => order()[order().indexOf(id) + delta],
  next(id) {
    const to = order()[order().indexOf(id) + 1];
    if (to) go(to);
  },
  current: (id) => STEPS[id],
  refresh: () => refreshLetter(doc),
  example: exampleLetter, your: 'ditt brev', showLabel: 'Visa mitt brev',
});
