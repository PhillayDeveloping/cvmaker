// Datamodell för CV:n och personliga brev. Inga DOM-beroenden, så allt här går att testa i Node.

export const GROUPS = { enkel: 'Enkla', klassisk: 'Klassiska', spalt: 'Med sidospalt', farg: 'Färgstarka' };

// Ordningen är den som visas i galleriet. Blanda grupperna, för startsidan visar bara de första åtta.
// side: kontakt, kompetenser och språk får en egen kolumn. wideHead: namnet går över hela sidan även då.
// mono: initialer i sidhuvudet. marks: prickar vid varje post. frame: ram runt sidan.
export const TEMPLATES = {
  rak: { name: 'Rak', group: 'enkel', accent: '#0e5c4a', font: 'figtree', info: 'Årtalen i en egen kolumn. Lätt att skumma.' },
  kontrast: { name: 'Kontrast', group: 'spalt', side: 'left', accent: '#1b2f52', font: 'lato', info: 'Mörk sidospalt med vit text.' },
  klassisk: { name: 'Klassisk', group: 'klassisk', accent: '#22282e', font: 'serif', info: 'Centrerat namn och tunna linjer.' },
  rubrik: { name: 'Rubrik', group: 'farg', accent: '#8a1f3c', font: 'figtree', info: 'Namnet på en färgad platta.' },
  spalt: { name: 'Spalt', group: 'spalt', side: 'left', accent: '#1f4e8c', font: 'familjen', info: 'Ljust tonad sidospalt.' },
  tidslinje: { name: 'Tidslinje', group: 'farg', marks: true, accent: '#0b6472', font: 'figtree', info: 'Jobb och skolor längs en linje.' },
  ledare: { name: 'Ledare', group: 'klassisk', accent: '#1b2f52', font: 'garamond', info: 'Stort namn och gott om luft. För chefsroller.' },
  monogram: { name: 'Monogram', group: 'farg', mono: true, accent: '#a3325f', font: 'montserrat', info: 'Dina initialer som märke.' },
  luft: { name: 'Luft', group: 'enkel', accent: '#22282e', font: 'lato', info: 'Avskalad, med stora marginaler.' },
  delad: { name: 'Delad', group: 'spalt', side: 'left', wideHead: true, accent: '#0e5c4a', font: 'montserrat', info: 'Färgat sidhuvud och tonad spalt.' },
  marginal: { name: 'Marginal', group: 'enkel', accent: '#1f4e8c', font: 'atkinson', info: 'Rubrikerna ute i vänstermarginalen.' },
  pastell: { name: 'Pastell', group: 'farg', accent: '#5a3a7e', font: 'figtree', info: 'Mjuka toner och rundade rubriker.' },
  akademisk: { name: 'Akademisk', group: 'klassisk', accent: '#22282e', font: 'garamond', info: 'Tät och svartvit. För forskning och studier.' },
  hogerspalt: { name: 'Högerspalt', group: 'spalt', side: 'right', wideHead: true, accent: '#a03c1a', font: 'lato', info: 'Erfarenheten först, resten till höger.' },
  etikett: { name: 'Etikett', group: 'farg', accent: '#1f4e8c', font: 'lato', info: 'Rubriker som färgade etiketter.' },
  kompakt: { name: 'Kompakt', group: 'enkel', accent: '#0b6472', font: 'lato', info: 'Får plats med mycket på en sida.' },
  ram: { name: 'Ram', group: 'klassisk', frame: true, accent: '#7a5a10', font: 'serif', info: 'Tunn ram runt hela sidan.' },
  kant: { name: 'Kant', group: 'farg', accent: '#a03c1a', font: 'familjen', info: 'En färgad kant längs sidan.' },
  affisch: { name: 'Affisch', group: 'farg', accent: '#8a1f3c', font: 'familjen', info: 'Namnet riktigt stort. För kreativa yrken.' },
  teknisk: { name: 'Teknisk', group: 'enkel', accent: '#0e5c4a', font: 'mono', info: 'Skrivmaskinsstil. För utvecklare och tekniker.' },
};

export const ACCENTS = {
  '#0e5c4a': 'Grön',
  '#0b6472': 'Petrol',
  '#1f4e8c': 'Blå',
  '#1b2f52': 'Marinblå',
  '#5a3a7e': 'Lila',
  '#a3325f': 'Cerise',
  '#8a1f3c': 'Vinröd',
  '#a03c1a': 'Rost',
  '#7a5a10': 'Ockra',
  '#22282e': 'Svart',
};

export const FONTS = {
  figtree: { name: 'Figtree', family: 'Figtree', file: 'figtree', fallback: 'sans-serif' },
  lato: { name: 'Lato', family: 'Lato', file: 'lato', fallback: 'sans-serif' },
  montserrat: { name: 'Montserrat', family: 'Montserrat', file: 'montserrat', fallback: 'sans-serif' },
  atkinson: { name: 'Atkinson', family: 'Atkinson Hyperlegible Next', file: 'atkinson-hyperlegible-next', fallback: 'sans-serif' },
  familjen: { name: 'Familjen', family: 'Familjen Grotesk', file: 'familjen-grotesk', fallback: 'sans-serif' },
  serif: { name: 'Source Serif', family: 'Source Serif 4', file: 'source-serif-4', fallback: 'serif' },
  garamond: { name: 'Garamond', family: 'EB Garamond', file: 'eb-garamond', fallback: 'serif' },
  mono: { name: 'Plex Mono', family: 'IBM Plex Mono', file: 'ibm-plex-mono', fallback: 'monospace' },
};

/** Tom färg eller tomt typsnitt betyder mallens eget. */
export const lookOf = (design) => ({
  accent: design.accent || TEMPLATES[design.template].accent,
  font: design.font || TEMPLATES[design.template].font,
});

export function initials(name) {
  const words = name.trim().split(/\s+/).filter((w) => /^\p{L}/u.test(w));
  const picked = words.length > 1 ? [words[0], words.at(-1)] : words;
  return picked.map((w) => [...w][0].toLocaleUpperCase('sv')).join('');
}

export const SIZES = { liten: 9, normal: 10, stor: 11 };

export const LANG_LEVELS = ['modersmal', 'flytande', 'mycketgoda', 'goda', 'grund'];

export const LABELS = {
  sv: {
    profile: 'Profil', work: 'Arbetslivserfarenhet', education: 'Utbildning', skills: 'Kompetenser',
    languages: 'Språk', courses: 'Kurser och certifikat', volunteer: 'Ideella uppdrag', references: 'Referenser',
    contact: 'Kontakt', other: 'Övrigt', now: 'pågående', onRequest: 'Referenser lämnas på begäran.', license: 'Körkort',
    months: ['jan', 'feb', 'mars', 'apr', 'maj', 'juni', 'juli', 'aug', 'sep', 'okt', 'nov', 'dec'],
    levels: { modersmal: 'modersmål', flytande: 'flytande', mycketgoda: 'mycket goda kunskaper', goda: 'goda kunskaper', grund: 'grundläggande' },
  },
  en: {
    profile: 'Profile', work: 'Work experience', education: 'Education', skills: 'Skills',
    languages: 'Languages', courses: 'Courses and certificates', volunteer: 'Volunteering', references: 'References',
    contact: 'Contact', other: 'Other', now: 'present', onRequest: 'References available on request.', license: 'Driving licence',
    months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    levels: { modersmal: 'native', flytande: 'fluent', mycketgoda: 'advanced', goda: 'intermediate', grund: 'basic' },
  },
};

// Avsnitt som kan byta plats i CV:t.
export const SECTIONS = ['profile', 'work', 'education', 'skills', 'languages', 'courses', 'volunteer', 'references', 'other'];

const ENTRY = { title: '', org: '', city: '', fromM: '', fromY: '', toM: '', toY: '', now: false, desc: '' };
export const BLANK = {
  work: ENTRY,
  education: ENTRY,
  volunteer: ENTRY,
  courses: { title: '', org: '', year: '' },
  languages: { name: '', level: 'goda' },
  people: { name: '', role: '', phone: '', email: '' },
};

export function emptyCv() {
  return {
    version: 1,
    type: 'cv',
    id: '', // Slumpat. Köpet hör till det, så det följer med när CV:t sparas som fil.
    label: '', // Namnet i pärmen. Tomt betyder att titeln används.
    updated: 0,
    contact: { name: '', title: '', email: '', phone: '', city: '', linkedin: '', web: '', license: '', photo: '' },
    profile: '',
    work: [], education: [], skills: [], languages: [], courses: [], volunteer: [],
    references: { mode: 'none', people: [] },
    other: { title: '', text: '' },
    design: { template: 'rak', accent: '', font: '', size: 'normal', lang: 'sv' },
    order: [...SECTIONS],
    // Svar från frågorna som inte syns direkt i CV:t. auto: profiltexten som senast skrevs åt personen.
    answers: { traits: [], goal: '', variant: '', auto: '', step: '' },
  };
}

/** Ett personligt brev. contact har samma form som i ett CV, så att sidhuvudet kan ritas på samma sätt. */
export function emptyLetter() {
  const { contact, design } = emptyCv();
  return {
    version: 1,
    type: 'brev',
    id: '', label: '', updated: 0,
    cv: '', // Id för CV:t som brevet hör till
    contact,
    work: [], education: [], // Kopierade från CV:t, så att brevet klarar sig om CV:t tas bort
    job: '', company: '', person: '',
    subject: '', text: '',
    design,
    // autoSubject och auto: det som senast skrevs åt personen. from: det som kopierades från CV:t.
    answers: { source: '', years: '', tasks: [], traits: [], reasons: [], proud: '', why: '', start: '', variant: 'rak', autoSubject: '', auto: '', from: '', step: '' },
  };
}
export const isLetter = (doc) => doc.type === 'brev';
export const ID = /^[0-9a-f-]{36}$/;

/** Städar inklistrad text: osynliga tecken bort, hårt bindestreck blir vanligt, å som a + ring blir å. */
export const clean = (text) => text.normalize('NFC').replace(/[\u00ad\u200b\u2060\ufeff]/g, '').replace(/\u2011/g, '-');

const str = (v, max = 5000) => (typeof v === 'string' ? clean(v).slice(0, max) : typeof v === 'number' ? String(v) : '');
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const arr = (v) => (Array.isArray(v) ? v.slice(0, 100) : []);
const pick = (v, allowed, fallback) => (Object.hasOwn(allowed, v) ? v : fallback);

function shape(blank, raw) {
  const src = obj(raw);
  const out = {};
  for (const [key, def] of Object.entries(blank)) out[key] = typeof def === 'boolean' ? src[key] === true : str(src[key]) || '';
  return out;
}

const design = (raw) => {
  const d = obj(raw);
  return {
    template: pick(d.template, TEMPLATES, 'rak'),
    accent: pick(d.accent, ACCENTS, ''),
    font: pick(d.font, FONTS, ''),
    size: pick(d.size, SIZES, 'normal'),
    lang: d.lang === 'en' ? 'en' : 'sv',
  };
};

/** Det som CV:n och brev har gemensamt. */
function common(doc, src) {
  if (typeof src.id === 'string' && ID.test(src.id)) doc.id = src.id;
  doc.label = str(src.label, 80).trim();
  doc.updated = Number.isFinite(src.updated) ? src.updated : 0;
  doc.contact = shape(doc.contact, { ...obj(src.contact), photo: '' });
  doc.design = design(src.design);
}

function normalizeLetter(src) {
  const doc = emptyLetter();
  common(doc, src);
  doc.design.lang = 'sv';
  if (typeof src.cv === 'string' && ID.test(src.cv)) doc.cv = src.cv;
  for (const key of ['work', 'education']) doc[key] = arr(src[key]).map((x) => shape(BLANK[key], x));
  for (const key of ['job', 'company', 'person', 'subject']) doc[key] = str(src[key], 200);
  doc.text = str(src.text, 10_000);
  const a = obj(src.answers);
  const words = (v) => arr(v).map((x) => str(x, 200).trim()).filter(Boolean);
  for (const key of ['source', 'years', 'start', 'step']) doc.answers[key] = str(a[key], 30);
  for (const key of ['proud', 'why', 'autoSubject', 'auto', 'from']) doc.answers[key] = str(a[key], 10_000);
  for (const key of ['tasks', 'traits', 'reasons']) doc.answers[key] = words(a[key]).slice(0, 4);
  if (['kort', 'rak', 'varm'].includes(a.variant)) doc.answers.variant = a.variant;
  return doc;
}

/** Gör om vad som helst (sparad data, öppnad fil) till ett giltigt CV eller brev. */
export function normalize(raw) {
  const src = obj(raw);
  if (src.type === 'brev') return normalizeLetter(src);
  const cv = emptyCv();
  common(cv, src);
  const photo = obj(src.contact).photo;
  if (typeof photo === 'string' && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(photo)) cv.contact.photo = photo;
  cv.profile = str(src.profile);
  for (const key of ['work', 'education', 'volunteer', 'courses', 'languages']) cv[key] = arr(src[key]).map((x) => shape(BLANK[key], x));
  for (const l of cv.languages) if (!LANG_LEVELS.includes(l.level)) l.level = 'goda';
  cv.skills = arr(src.skills).map((s) => str(s, 200).trim()).filter(Boolean);
  const refs = obj(src.references);
  cv.references = {
    mode: ['none', 'request', 'list'].includes(refs.mode) ? refs.mode : 'none',
    people: arr(refs.people).map((x) => shape(BLANK.people, x)),
  };
  cv.other = shape(cv.other, src.other);
  const order = arr(src.order).filter((s, i, a) => SECTIONS.includes(s) && a.indexOf(s) === i);
  cv.order = [...order, ...SECTIONS.filter((s) => !order.includes(s))];
  const a = obj(src.answers);
  cv.answers = {
    traits: arr(a.traits).map((t) => str(t, 60).trim()).filter(Boolean).slice(0, 4),
    goal: str(a.goal, 20),
    variant: ['kort', 'lagom', 'personlig'].includes(a.variant) ? a.variant : '',
    auto: str(a.auto),
    step: str(a.step, 30),
  };
  return cv;
}

/** Är det här en fil från Meritpärmen? */
export const looksLikeDoc = (raw) => Object.hasOwn(obj(raw), 'contact') && Object.hasOwn(raw, 'work');

export const hasText = (entry) =>
  Object.entries(entry).some(([k, v]) => k !== 'level' && typeof v === 'string' && v.trim() !== '');

export function isEmpty(cv) {
  // Kontaktuppgifterna hämtas från CV:t, så de räknas inte som något man har skrivit.
  if (isLetter(cv)) return ![cv.job, cv.company, cv.person, cv.text, cv.answers.proud, cv.answers.why].some((v) => v.trim());
  return !hasText(cv.contact) && !cv.profile.trim() && !cv.skills.length && !hasText(cv.other) &&
    cv.references.mode === 'none' &&
    ['work', 'education', 'volunteer', 'courses', 'languages'].every((k) => !cv[k].some(hasText));
}

function formatPoint(m, y, lang) {
  const year = y.trim();
  if (!year) return '';
  const month = LABELS[lang].months[Number(m) - 1];
  return month ? `${month} ${year}` : year;
}

export function formatPeriod(e, lang = 'sv') {
  const from = formatPoint(e.fromM, e.fromY, lang);
  const to = e.now ? LABELS[lang].now : formatPoint(e.toM, e.toY, lang);
  if (from && to) return from === to ? from : `${from} – ${to}`;
  return from || to;
}

const sortValue = (y, m) => (Number(y) || 0) * 12 + (Number(m) || 0);
const endValue = (e) => (e.now ? Infinity : sortValue(e.toY || e.fromY, e.toY ? e.toM : e.fromM));

/** Senaste först: efter slutdatum, sedan startdatum. Poster utan datum hamnar sist. */
export function newestFirst(entries) {
  return [...entries].sort((a, b) => {
    const [ea, eb] = [endValue(a), endValue(b)];
    if (ea !== eb) return ea > eb ? -1 : 1;
    return sortValue(b.fromY, b.fromM) - sortValue(a.fromY, a.fromM);
  });
}

export const isNewestFirst = (entries) => newestFirst(entries).every((e, i) => e === entries[i]);

/** Delar upp fritext i stycken och punkter. Rader som börjar med -, * eller • blir punkter. */
export function parseText(text) {
  return text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((line) => {
    const m = line.match(/^[-*•–]\s+(.*)$/);
    return m ? { bullet: true, text: m[1] } : { bullet: false, text: line };
  });
}

/** Hittar svenska person- och samordningsnummer: rimligt datum och rätt kontrollsiffra. */
export function containsPersonnummer(text) {
  for (const m of text.matchAll(/(?<!\d)(?:18|19|20)?(\d{2})(\d{2})(\d{2})[-+ ]?(\d{4})(?!\d)/g)) {
    const month = Number(m[2]);
    const day = Number(m[3]) > 60 ? Number(m[3]) - 60 : Number(m[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31) continue;
    const sum = [...(m[1] + m[2] + m[3] + m[4])].reduce((acc, c, i) => {
      const n = Number(c) * (i % 2 ? 1 : 2);
      return acc + (n > 9 ? n - 9 : n);
    }, 0);
    if (sum % 10 === 0) return true;
  }
  return false;
}

export function safeUrl(value) {
  const v = value.trim();
  if (!v || /\s/.test(v)) return '';
  try {
    const url = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
    return url.hostname.includes('.') ? url.href : '';
  } catch {
    return '';
  }
}

export const displayUrl = (v) => v.trim().replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');

export function fileName(cv, ext) {
  const name = cv.contact.name.trim().replace(/[\\/:*?"<>|\x00-\x1f]/g, '').replace(/\s+/g, ' ');
  return `${isLetter(cv) ? 'Personligt brev' : 'CV'}${name ? ` ${name}` : ''}.${ext}`;
}

/** Det som CV:t eller brevet heter i pärmen. */
export function docName(doc) {
  if (doc.label) return doc.label;
  if (isLetter(doc)) return [doc.job, doc.company].map((s) => s.trim()).filter(Boolean).join(', ') || 'Brev utan namn';
  return doc.contact.title.trim() || 'CV utan titel';
}

/** Genomgång inför nedladdning. level: fix = bör rättas, tip = tips. */
export function review(cv, pageCount = 1) {
  const out = [];
  const add = (level, tab, text) => out.push({ level, tab, text });
  const c = cv.contact;
  if (!c.name.trim()) add('fix', 'contact', 'Skriv ditt namn.');
  if (!c.email.trim()) add('fix', 'contact', 'Lägg till en e-postadress så att arbetsgivaren kan svara.');
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c.email.trim())) add('fix', 'contact', 'E-postadressen ser inte rätt ut. Kontrollera att den är hel.');
  if (!c.phone.trim()) add('fix', 'contact', 'Lägg till ett telefonnummer.');

  const texts = {
    contact: [c.name, c.title, c.city, c.license], profile: [cv.profile], other: [cv.other.title, cv.other.text], skills: cv.skills,
  };
  for (const k of ['work', 'education', 'volunteer', 'courses']) texts[k] = cv[k].flatMap((e) => Object.values(e).filter((v) => typeof v === 'string'));
  for (const [tab, list] of Object.entries(texts)) {
    if (list.some(containsPersonnummer)) add('fix', tab, 'Det ser ut att stå ett personnummer här. Ta bort det, arbetsgivaren behöver det först vid anställning.');
  }

  if (!cv.work.some(hasText) && !cv.education.some(hasText)) add('fix', 'work', 'Lägg till minst ett jobb eller en utbildning.');
  for (const [key, noun] of [['work', 'jobbet'], ['education', 'utbildningen'], ['volunteer', 'uppdraget']]) {
    for (const e of cv[key].filter(hasText)) {
      const name = e.title.trim() || e.org.trim();
      if (!formatPeriod(e)) add('fix', key, name ? `Ange när ${noun} ”${name}” började och slutade.` : `Ange när ${noun} började och slutade.`);
      const start = sortValue(e.fromY, e.fromM || 1);
      if (!e.now && e.fromY && e.toY && sortValue(e.toY, e.toM || 12) < start) add('fix', key, `Slutdatumet ligger före startdatumet för ”${name || 'en post'}”.`);
    }
    if (!isNewestFirst(cv[key].filter(hasText))) add('tip', key, `${LABELS.sv[key]}: lägg det senaste först.`);
  }
  for (const e of cv.work.filter((x) => hasText(x) && !x.desc.trim())) {
    add('tip', 'work', `Beskriv vad du gjorde${e.title.trim() ? ` som ${e.title.trim().toLowerCase()}` : ''}. Ett par punkter räcker.`);
  }
  if (!cv.profile.trim()) add('tip', 'profile', 'Skriv en kort profil överst. Den är det första som läses.');
  else if (cv.profile.length > 700) add('tip', 'profile', 'Profilen är lång. Två till fyra meningar brukar räcka.');
  if (!cv.skills.length) add('tip', 'skills', 'Lägg till några kompetenser som nämns i annonsen.');
  if (!cv.languages.some(hasText)) add('tip', 'languages', 'Lägg till dina språk, även svenska.');
  if (cv.references.mode === 'list' && !cv.references.people.some(hasText)) add('fix', 'references', 'Du har valt att visa referenser men inte fyllt i någon.');
  if (pageCount > 2) add('tip', 'design', `Ditt CV är ${pageCount} sidor. Försök få ner det till en eller två.`);
  return out;
}
