// Personligt brev: svaren att klicka på och reglerna som skriver texten av dem. Ingen AI, inget nätverk, ingen DOM.
import { COMMON_TASKS, TRAITS, findJob, isBankTask } from './bank.js';
import { containsPersonnummer, emptyCv, hasText, parseText } from './model.js';
import { background, facts, list, lower } from './write.js';

/* ---------- Svaren ---------- */

export const SOURCES = {
  platsbanken: { name: 'Platsbanken', text: 'på Platsbanken' },
  linkedin: { name: 'LinkedIn', text: 'på LinkedIn' },
  webb: { name: 'Arbetsgivarens webbplats', text: 'på er webbplats' },
  sociala: { name: 'Sociala medier', text: 'i sociala medier' },
  bekant: { name: 'Någon tipsade mig' },
  spontan: { name: 'Ingen annons, jag hör av mig ändå' },
};

// Frågas bara när det inte går att läsa ut ur ett CV.
export const YEARS = {
  ny: { name: 'Nej, inte än', text: 'Jag är ny i yrket och vill gärna lära mig.' },
  under1: { name: 'Ja, mindre än ett år', text: 'Jag har börjat skaffa mig erfarenhet av arbetet.' },
  par: { name: 'Ja, ett par år', text: 'Jag har ett par års erfarenhet av arbetet.' },
  flera: { name: 'Ja, tre till fem år', text: 'Jag har flera års erfarenhet av arbetet.' },
  lang: { name: 'Ja, mer än fem år', text: 'Jag har mer än fem års erfarenhet av arbetet.' },
};

export const REASONS = {
  uppgifter: { name: 'Jag gillar arbetsuppgifterna', text: 'Arbetsuppgifterna är sådana som jag trivs med.' },
  hjalpa: { name: 'Jag vill hjälpa andra', text: 'Jag vill ha ett arbete där jag märker att jag gör nytta för andra.' },
  utvecklas: { name: 'Jag vill utvecklas', text: 'Jag vill lära mig mer och tror att jag kan göra det hos er.' },
  utbildning: { name: 'Det passar min utbildning', text: 'Arbetet ligger nära det jag är utbildad till.' },
  rykte: { name: 'Jag har hört gott om arbetsgivaren', text: 'Jag har hört gott om er som arbetsgivare.' },
  kund: { name: 'Jag är kund där själv', text: 'Jag är själv kund hos er och gillar hur ni bemöter folk.' },
  nara: { name: 'Det ligger nära', text: 'Jag bor i närheten och tar mig lätt till jobbet.' },
  tider: { name: 'Arbetstiderna passar mig', text: 'Arbetstiderna passar mig bra.' },
  byta: { name: 'Jag vill byta bana', text: 'Jag vill byta bana och har bestämt mig för att det är det här jag vill arbeta med.' },
};

export const STARTS = {
  nu: { name: 'Omgående', text: 'Jag kan börja omgående.' },
  m1: { name: 'Om en månad', text: 'Jag har en månads uppsägningstid.' },
  m2: { name: 'Om två månader', text: 'Jag har två månaders uppsägningstid.' },
  m3: { name: 'Om tre månader', text: 'Jag har tre månaders uppsägningstid.' },
  sommar: { name: 'Till sommaren', text: 'Jag kan börja till sommaren.' },
  examen: { name: 'Efter min examen', text: 'Jag kan börja efter min examen.' },
  sen: { name: 'Det bestämmer vi tillsammans', text: 'När jag kan börja bestämmer vi gärna tillsammans.' },
};

export const LETTER_VARIANTS = { rak: 'Rak', varm: 'Personlig', kort: 'Kort' };

const textOf = (bank, key) => (Object.hasOwn(bank, key) ? bank[key].text ?? '' : '');

/* ---------- Det som hämtas från CV:t ---------- */

const factsFor = (doc, today) => {
  const base = emptyCv();
  return facts({ ...base, work: doc.work, education: doc.education, contact: { ...base.contact, title: doc.job } }, today);
};
const tasksIn = (doc) => [...new Set(doc.work.flatMap((e) => parseText(e.desc)).filter((l) => l.bullet && isBankTask(l.text)).map((l) => l.text))];

export const needsYears = (doc) => !doc.work.some(hasText);

/** Har personen gjort arbetet förut? Annars skriver brevet om vad som lockar i stället för vad man är van vid. */
export const isExperienced = (doc) => (needsYears(doc) ? !['', 'ny'].includes(doc.answers.years) : tasksIn(doc).length > 0 || factsFor(doc).near.length > 0);

/** Arbetsuppgifter att lyfta fram: de som passar jobbet och står i CV:t först. */
export function taskOptions(doc) {
  const wanted = findJob(doc.job)?.tasks ?? [];
  const done = tasksIn(doc);
  const all = [...done.filter((t) => wanted.includes(t)), ...wanted, ...done];
  return [...new Set(all.length ? all : COMMON_TASKS)].slice(0, 14);
}

/** Kopierar jobb, kontaktuppgifter och utseende från CV:t. Uppgifter och utseende som har ändrats i brevet får vara i fred. */
export function followCv(doc, cv) {
  if (!cv) return;
  Object.assign(doc, { work: structuredClone(cv.work), education: structuredClone(cv.education) });
  let before = {};
  try {
    before = JSON.parse(doc.answers.from) ?? {};
  } catch { /* Inget är kopierat än. */ }
  const fresh = { contact: {}, design: {} };
  for (const key of ['name', 'title', 'email', 'phone', 'city', 'linkedin', 'web']) fresh.contact[key] = cv.contact[key];
  for (const key of ['template', 'accent', 'font', 'size']) fresh.design[key] = cv.design[key];
  for (const part of ['contact', 'design']) {
    for (const [key, value] of Object.entries(fresh[part])) {
      const old = before[part]?.[key];
      if (old === undefined ? part === 'design' || !doc[part][key].trim() : doc[part][key] === old) doc[part][key] = value;
    }
  }
  doc.answers.from = JSON.stringify(fresh);
}

/* ---------- Texten ---------- */

const join = (...parts) => parts.filter(Boolean).join(' ');
function sentence(text) {
  const t = text.trim().replace(/\s*\n\s*/g, ' ');
  if (!t) return '';
  return t[0].toLocaleUpperCase('sv') + t.slice(1) + (/[.!?]$/.test(t) ? '' : '.');
}

export function subjectFor(doc) {
  const job = lower(doc.job.trim());
  if (doc.answers.source === 'spontan') return job ? `Spontanansökan: ${job}` : 'Spontanansökan';
  return job ? `Ansökan om tjänsten som ${job}` : 'Ansökan';
}

function opening(doc, warm) {
  const job = lower(doc.job.trim());
  const company = doc.company.trim();
  const at = company ? ` hos ${company}` : '';
  const { source } = doc.answers;
  const work = `arbeta${job ? ` som ${job}` : ''}${at || ' hos er'}`;
  if (source === 'bekant') return `Jag fick höra av en bekant att ni söker folk, och jag vill gärna ${work}.`;
  if (source === 'spontan') return `Jag vill gärna ${work} och undrar om ni behöver förstärkning.`;
  const apply = `söker ${job ? `tjänsten som ${job}` : 'jobb'}${at}`;
  const ad = textOf(SOURCES, source);
  if (ad && warm) return `Jag blev glad när jag såg er annons ${ad}. Det är precis ett sådant jobb jag letar efter, och därför ${apply.replace('söker', 'söker jag')}.`;
  return ad ? `Jag såg er annons ${ad} och ${apply}.` : `Jag ${apply}.`;
}

/** Vad man har gjort: erfarenhet, senaste jobbet och arbetsuppgifterna man har valt. */
function past(doc, today) {
  const f = factsFor(doc, today);
  const last = f.near.find((j) => j.now) ?? f.near[0];
  const title = last && lower(last.title.split(',')[0].trim());
  const place = last?.org.trim() && `${last.now ? 'Just nu arbetar' : 'Senast arbetade'} jag som ${title} hos ${last.org.trim()}.`;
  const tasks = list(doc.answers.tasks.map(lower));
  return {
    who: join(background(f, true), needsYears(doc) && textOf(YEARS, doc.answers.years), place),
    tasks: tasks && (isExperienced(doc) ? `I arbetet är jag van vid ${tasks}.` : `Det som lockar mig mest är ${tasks}.`),
  };
}

/** Tre förslag på hela brevet, från hälsningen till avslutet. Namnet läggs till när brevet ritas. */
export function letters(doc, today = new Date()) {
  const a = doc.answers;
  const hello = `Hej${doc.person.trim() ? ` ${doc.person.trim()}` : ''}!`;
  const { who, tasks } = past(doc, today);
  const traits = a.traits.length ? `Som person är jag ${list(a.traits.map(lower))}.` : '';
  const said = a.traits.map((t) => (Object.hasOwn(TRAITS, t) ? TRAITS[t] : '')).filter(Boolean);
  const why = join(...a.reasons.map((r) => textOf(REASONS, r)), sentence(a.why));
  const start = textOf(STARTS, a.start);
  const proud = sentence(a.proud);
  const meet = doc.cv ? 'Jag skickar med mitt CV och kommer gärna på en intervju.' : 'Jag kommer gärna på en intervju och berättar mer.';
  const letter = (...paragraphs) => [hello, ...paragraphs, 'Med vänlig hälsning'].filter(Boolean).join('\n\n');
  return {
    rak: letter(opening(doc), join(who, tasks, proud), join(traits, said[0]), why, join(start, meet)),
    varm: letter(opening(doc, true), join(traits, ...said.slice(0, 2)), join(who, tasks, proud), why, join(start, doc.cv && 'Mitt CV skickar jag med.', 'Jag hoppas att vi får träffas, så berättar jag mer om mig själv och vad jag kan bidra med.')),
    kort: letter(opening(doc), join(who, tasks), join(start, meet)),
  };
}

/** Skriver om brevet när svaren ändras, men rör aldrig en text som personen själv har ändrat. */
export function refreshLetter(doc, today) {
  if (!doc.job.trim() && !doc.company.trim()) return;
  const a = doc.answers;
  if (!doc.subject.trim() || doc.subject === a.autoSubject) doc.subject = a.autoSubject = subjectFor(doc);
  if (!doc.text.trim() || doc.text === a.auto) doc.text = a.auto = letters(doc, today)[a.variant];
}

/* ---------- Genomgång ---------- */

/** Som review för CV:n. tab är frågan där det går att rätta. */
export function reviewLetter(doc, pageCount = 1) {
  const out = [];
  const add = (level, tab, text) => out.push({ level, tab, text });
  const c = doc.contact;
  const company = doc.company.trim();
  if (!c.name.trim()) add('fix', 'kontakt', 'Skriv ditt namn.');
  if (!c.email.trim()) add('fix', 'kontakt', 'Lägg till en e-postadress så att arbetsgivaren kan svara.');
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c.email.trim())) add('fix', 'kontakt', 'E-postadressen ser inte rätt ut. Kontrollera att den är hel.');
  if (!c.phone.trim()) add('fix', 'kontakt', 'Lägg till ett telefonnummer.');
  if (!doc.text.trim()) add('fix', 'text', 'Brevet är tomt. Välj ett av förslagen eller skriv själv.');
  if ([doc.text, doc.subject, c.name, c.title, c.city].some(containsPersonnummer)) add('fix', 'text', 'Det ser ut att stå ett personnummer här. Ta bort det, arbetsgivaren behöver det först vid anställning.');
  // Lätt att missa när man har kopierat ett brev till nästa ansökan.
  if (company && doc.text.trim() && !doc.text.toLowerCase().includes(company.toLowerCase())) add('fix', 'text', `Brevet nämner inte ${company}. Kontrollera att det är skrivet till rätt arbetsgivare.`);
  if (!company) add('tip', 'var', 'Skriv vilken arbetsgivare brevet går till.');
  if (!doc.answers.proud.trim() && doc.text === doc.answers.auto) add('tip', 'exempel', 'Lägg till något du är stolt över. Det är det som skiljer ditt brev från andras.');
  if (!doc.answers.reasons.length && !doc.answers.why.trim() && doc.text === doc.answers.auto) add('tip', 'varfor', 'Berätta varför du vill ha just det här jobbet.');
  if (pageCount > 1) add('fix', 'text', `Brevet är ${pageCount} sidor. Korta det så att det får plats på en.`);
  return out;
}
