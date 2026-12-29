// Datamodell för ett CV. Inga DOM-beroenden, så allt här går att testa i Node.

export const STORAGE_KEY = 'meritparmen.cv';

export const TEMPLATES = {
  rak: { name: 'Rak', info: 'En spalt med årtalen till vänster. Lätt att skumma.' },
  spalt: { name: 'Spalt', info: 'Kontakt, språk och kompetenser i en egen kolumn.' },
  klassisk: { name: 'Klassisk', info: 'Centrerat namn och tunna linjer. Passar formella tjänster.' },
  rubrik: { name: 'Rubrik', info: 'Namnet på en färgad platta. Syns i högen.' },
};

export const ACCENTS = {
  '#0e5c4a': 'Grön',
  '#1f4e8c': 'Blå',
  '#8a1f3c': 'Vinröd',
  '#a03c1a': 'Rost',
  '#5a3a7e': 'Lila',
  '#22282e': 'Svart',
};

export const FONTS = {
  figtree: { name: 'Figtree', family: 'Figtree', file: 'figtree', fallback: 'sans-serif' },
  atkinson: { name: 'Atkinson', family: 'Atkinson Hyperlegible Next', file: 'atkinson-hyperlegible-next', fallback: 'sans-serif' },
  familjen: { name: 'Familjen', family: 'Familjen Grotesk', file: 'familjen-grotesk', fallback: 'sans-serif' },
  serif: { name: 'Source Serif', family: 'Source Serif 4', file: 'source-serif-4', fallback: 'serif' },
};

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
    contact: { name: '', title: '', email: '', phone: '', city: '', linkedin: '', web: '', license: '', photo: '' },
    profile: '',
    work: [], education: [], skills: [], languages: [], courses: [], volunteer: [],
    references: { mode: 'none', people: [] },
    other: { title: '', text: '' },
    design: { template: 'rak', accent: '#0e5c4a', font: 'figtree', size: 'normal', lang: 'sv' },
    order: [...SECTIONS],
  };
}

const str = (v, max = 5000) => (typeof v === 'string' ? v.slice(0, max) : typeof v === 'number' ? String(v) : '');
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const arr = (v) => (Array.isArray(v) ? v.slice(0, 100) : []);
const pick = (v, allowed, fallback) => (Object.hasOwn(allowed, v) ? v : fallback);

function shape(blank, raw) {
  const src = obj(raw);
  const out = {};
  for (const [key, def] of Object.entries(blank)) out[key] = typeof def === 'boolean' ? src[key] === true : str(src[key]) || '';
  return out;
}

/** Gör om vad som helst (sparad data, öppnad fil) till ett giltigt CV. */
export function normalize(raw) {
  const src = obj(raw);
  const cv = emptyCv();
  cv.contact = shape(cv.contact, { ...obj(src.contact), photo: '' });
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
  const d = obj(src.design);
  cv.design = {
    template: pick(d.template, TEMPLATES, 'rak'),
    accent: pick(d.accent, ACCENTS, '#0e5c4a'),
    font: pick(d.font, FONTS, 'figtree'),
    size: pick(d.size, SIZES, 'normal'),
    lang: d.lang === 'en' ? 'en' : 'sv',
  };
  const order = arr(src.order).filter((s, i, a) => SECTIONS.includes(s) && a.indexOf(s) === i);
  cv.order = [...order, ...SECTIONS.filter((s) => !order.includes(s))];
  return cv;
}

/** Är det här en fil från Meritpärmen? */
export const looksLikeCv = (raw) => Object.hasOwn(obj(raw), 'contact') && Object.hasOwn(obj(raw), 'work');

export const hasText = (entry) =>
  Object.entries(entry).some(([k, v]) => k !== 'level' && typeof v === 'string' && v.trim() !== '');

export function isEmpty(cv) {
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
  return `CV${name ? ` ${name}` : ''}.${ext}`;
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
