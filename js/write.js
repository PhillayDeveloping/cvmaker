// Skriver profiltexten utifrån svaren. Bara regler, ingen AI och inget nätverk. Ingen DOM.
import { GOALS, FIELDS, TRAITS, findJob, isBankTask, splitTitle } from './bank.js';
import { hasText, parseText } from './model.js';

/** Gemen i början, utom i förkortningar som IT-tekniker och HLR. */
export const lower = (s) => (/^\p{Lu}(?![\p{Lu}\d-])/u.test(s) ? s[0].toLocaleLowerCase('sv') + s.slice(1) : s);
/** ”a, b och c”. Innehåller någon del redan ett ”och” blir det ”samt” före den sista. */
export const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} ${xs.some((x) => / och /.test(x)) ? 'samt' : 'och'} ${xs.at(-1)}` : xs[0] ?? '');
const upper = (s) => s[0].toLocaleUpperCase('sv') + s.slice(1);
const NUMBERS = ['noll', 'ett', 'två', 'tre', 'fyra', 'fem', 'sex', 'sju', 'åtta', 'nio', 'tio', 'elva', 'tolv'];

/** Hela år i arbete. Jobb som överlappar räknas en gång. Saknas månad räknas bara skillnaden mellan årtalen. */
export function yearsOf(entries, today = new Date()) {
  const spans = entries.filter((e) => Number(e.fromY) && (e.now || Number(e.toY))).map((e) => {
    const from = Number(e.fromY) * 12 + (Number(e.fromM) || 1) - 1;
    const to = e.now ? today.getFullYear() * 12 + today.getMonth() : Number(e.toY) * 12 + (Number(e.toM) || 0);
    return [from, to];
  }).filter(([a, b]) => b > a).sort((a, b) => a[0] - b[0]);
  let months = 0;
  let end = -Infinity;
  for (const [a, b] of spans) {
    months += Math.max(0, b - Math.max(a, end));
    end = Math.max(end, b);
  }
  return Math.floor(months / 12);
}

/** Det som profilen bygger på, uttolkat ur CV:t. */
export function facts(cv, today) {
  const target = cv.contact.title.trim();
  const jobs = cv.work.filter((e) => e.title.trim()).map((e) => ({ ...e, ...splitTitle(e.title) }));
  const employed = jobs.filter((j) => j.kind !== 'praktik');
  const field = findJob(target)?.field;
  const same = (t) => t.toLowerCase() === target.toLowerCase();
  const near = employed.filter((j) => same(j.title) || (field && findJob(j.title)?.field === field));
  const years = yearsOf(near, today);
  // Titeln man kallar sig ska man ha haft. Annars nämns den bara som det man söker.
  const title = near.find((j) => same(j.title))?.title ?? near[0]?.title ?? '';
  const tasks = (near.length ? near : jobs).flatMap((j) => parseText(j.desc).filter((l) => l.bullet && isBankTask(l.text)).map((l) => l.text));
  return {
    target, title, years, near, employed, jobs, tasks: [...new Set(tasks)].slice(0, 3),
    where: field ? ` inom ${lower(FIELDS[field].name)}` : '',
    traits: cv.answers.traits.map(lower),
    program: cv.education.find((e) => /programmet$/i.test(e.title.trim())),
  };
}

const yearText = (n) => `${NUMBERS[n] ?? n} års erfarenhet`;

export function background(f, me) {
  if (f.near.length) {
    const amount = f.years ? yearText(f.years) : 'erfarenhet';
    return me ? `Jag har ${amount}${f.where || ` som ${lower(f.title)}`}.` : `${upper(f.title)} med ${amount}${f.where || ' i yrket'}.`;
  }
  const titles = (xs) => list([...new Set(xs.map((j) => lower(j.title)))].slice(0, 3));
  if (f.employed.length) return `${me ? 'Jag har' : 'Har'} jobbat som ${titles(f.employed)}.`;
  if (f.jobs.length) return `${me ? 'Jag har' : 'Har'} gjort praktik som ${titles(f.jobs)}.`;
  if (f.program) {
    const verb = f.program.now ? (me ? 'Jag läser' : 'Läser') : (me ? 'Jag har gått' : 'Har gått');
    return `${verb} ${f.program.title.trim()}.`;
  }
  return '';
}

function wish(cv, f, me) {
  const goal = Object.hasOwn(GOALS, cv.answers.goal) ? GOALS[cv.answers.goal].text : '';
  const named = !me && f.near.length && f.title.toLowerCase() === f.target.toLowerCase();
  const as = f.target && !named ? ` som ${lower(f.target)}` : '';
  if (!goal && !as) return '';
  return `${me ? 'Nu söker jag' : 'Söker nu'} ${goal || 'jobb'}${as}.`;
}

export const VARIANTS = { kort: 'Kort', lagom: 'Lagom', personlig: 'Personlig' };

/** Tre förslag på profil. Tomma svar hoppas över. */
export function profiles(cv, today = new Date()) {
  const f = facts(cv, today);
  const used = list(f.tasks.map(lower));
  const join = (...parts) => parts.filter(Boolean).join(' ');
  const first = cv.answers.traits.find((t) => Object.hasOwn(TRAITS, t));
  return {
    kort: join(background(f), wish(cv, f)),
    lagom: join(background(f), used && `Van vid ${used}.`, f.traits.length && `Är ${list(f.traits)}.`, wish(cv, f)),
    personlig: join(f.traits.length && `Jag är ${list(f.traits)}.`, first && TRAITS[first], background(f, true), wish(cv, f, true)),
  };
}

/** Skriver om profilen när svaren ändras, men rör aldrig en text som personen själv har ändrat. */
export function refreshProfile(cv, today) {
  const a = cv.answers;
  if (!a.variant || (cv.profile.trim() && cv.profile !== a.auto)) return;
  a.auto = profiles(cv, today)[a.variant];
  cv.profile = a.auto;
}

/* Arbetsuppgifter är punkter i beskrivningen. Så finns svaret på ett ställe och följer med till redigeraren. */

export const hasLine = (desc, line) => parseText(desc).some((l) => l.text.toLowerCase() === line.toLowerCase());
export function toggleLine(desc, line) {
  const lines = desc.split('\n').filter((l) => l.trim());
  const kept = lines.filter((l) => parseText(l)[0].text.toLowerCase() !== line.toLowerCase());
  return (kept.length < lines.length ? kept : [...lines, `- ${line}`]).join('\n');
}
export const toggle = (xs, x) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x]);
export const filled = (xs) => xs.filter(hasText);
