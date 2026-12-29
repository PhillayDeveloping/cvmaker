import test from 'node:test';
import assert from 'node:assert/strict';
import { COMMON_TASKS, EXTRA_TASKS, FIELDS, GOALS, SCHOOLS, TRAITS, VOLUNTEER, fieldsOf, findJob, joinTitle, searchJobs, splitTitle } from '../js/bank.js';
import { hasLine, list, lower, profiles, refreshProfile, toggleLine, yearsOf } from '../js/write.js';
import { emptyCv, normalize } from '../js/model.js';

const TODAY = new Date(2026, 11, 29);
const job = (title, fromY, toY, more = {}) => ({ title, org: '', city: '', fromM: '', fromY, toM: '', toY, now: !toY, desc: '', ...more });
function person(more = {}) {
  const cv = emptyCv();
  cv.contact.title = 'Undersköterska';
  cv.answers.goal = 'fast';
  return Object.assign(cv, more);
}

test('banken är komplett och utan dubbletter', () => {
  const titles = Object.values(FIELDS).flatMap((f) => Object.keys(f.jobs));
  assert.equal(new Set(titles.map((t) => t.toLowerCase())).size, titles.length);
  const lists = [...Object.values(FIELDS).flatMap((f) => [...Object.values(f.jobs), f.skills]), ...Object.values(VOLUNTEER)];
  for (const xs of lists) {
    assert.ok(xs.length >= 5, String(xs));
    assert.equal(new Set(xs.map((x) => x.toLowerCase())).size, xs.length, String(xs));
  }
  for (const f of Object.values(FIELDS)) assert.ok(f.certs.length >= 3, f.name);
  // Färdiga rader ska inte sluta med punkt eller börja med ett verb i förfluten tid.
  for (const t of [...lists.flat(), ...COMMON_TASKS, ...EXTRA_TASKS]) assert.ok(!/[.!]$|^(Jag|Har|Ansvarade|Jobbade|Skötte|Gjorde)\b/.test(t), t);
  for (const s of Object.values(TRAITS)) assert.match(s, /\.$/);
  for (const s of Object.values(SCHOOLS)) assert.ok(s.ask.endsWith('?'));
});

test('findJob hittar yrket även med tillägg, men inte mitt i ord', () => {
  assert.equal(findJob('undersköterska').title, 'Undersköterska');
  assert.equal(findJob('Undersköterska, ortopedavdelning').field, 'vard');
  assert.equal(findJob('Lärarassistent'), null);
  assert.equal(findJob('VVS-montör').field, 'bygg');
  assert.equal(findJob('(['), null);
  assert.equal(findJob(''), null);
});

test('searchJobs lägger träffar i början av ordet först', () => {
  assert.equal(searchJobs('lager')[0], 'Lagerarbetare');
  assert.ok(searchJobs('chaufför').includes('Busschaufför'));
  assert.deepEqual(searchJobs('  '), []);
});

test('typ av jobb läggs till och plockas bort igen', () => {
  assert.equal(joinTitle('Kock', 'sommarjobb'), 'Kock, sommarjobb');
  assert.equal(joinTitle('', 'praktik'), '');
  assert.deepEqual(splitTitle('Kock, sommarjobb'), { title: 'Kock', kind: 'sommarjobb' });
  assert.deepEqual(splitTitle('Undersköterska, natt'), { title: 'Undersköterska, natt', kind: '' });
});

test('yearsOf räknar överlappande jobb en gång', () => {
  assert.equal(yearsOf([job('a', '2018', '2020'), job('b', '2019', '2022')], TODAY), 4);
  assert.equal(yearsOf([job('a', '2021', '', { fromM: '3' })], TODAY), 5);
  assert.equal(yearsOf([job('a', '2020', '2018'), job('b', '', '')], TODAY), 0);
});

test('profilen skrivs av svaren', () => {
  const cv = person({ work: [job('Undersköterska', '2018', '', { desc: '- Såromläggning och provtagning\n- Kontaktmannaskap\n- Tog fram en checklista' })] });
  cv.answers.traits = ['Noggrann', 'Lugn'];
  const p = profiles(cv, TODAY);
  assert.equal(p.kort, 'Undersköterska med åtta års erfarenhet inom vård och omsorg. Söker nu ett fast jobb.');
  assert.equal(p.lagom, 'Undersköterska med åtta års erfarenhet inom vård och omsorg. Van vid såromläggning och provtagning samt kontaktmannaskap. Är noggrann och lugn. Söker nu ett fast jobb.');
  assert.match(p.personlig, /^Jag är noggrann och lugn\. .* Jag har åtta års erfarenhet inom vård och omsorg\. Nu söker jag ett fast jobb som undersköterska\.$/);
});

test('profilen påstår inte mer än svaren säger', () => {
  assert.equal(profiles(person({ work: [job('Vårdbiträde', '2020', '2023')] }), TODAY).kort,
    'Vårdbiträde med tre års erfarenhet inom vård och omsorg. Söker nu ett fast jobb som undersköterska.');
  assert.equal(profiles(person({ work: [job('Kock', '2020', '2023'), job('IT-tekniker', '2023', '')] }), TODAY).kort,
    'Har jobbat som kock och IT-tekniker. Söker nu ett fast jobb som undersköterska.');
  assert.equal(profiles(person({ work: [job('Undersköterska, praktik', '2025', '2026')] }), TODAY).kort,
    'Har gjort praktik som undersköterska. Söker nu ett fast jobb som undersköterska.');
  assert.equal(profiles(person({ education: [job('Vård- och omsorgsprogrammet', '2024', '')] }), TODAY).kort,
    'Läser Vård- och omsorgsprogrammet. Söker nu ett fast jobb som undersköterska.');
  assert.deepEqual(profiles(emptyCv(), TODAY), { kort: '', lagom: '', personlig: '' });
  for (const goal of Object.keys(GOALS)) assert.match(profiles(person({ answers: { ...emptyCv().answers, goal } }), TODAY).kort, /^Söker nu .+ som undersköterska\.$/);
});

test('refreshProfile rör inte en text som personen har ändrat', () => {
  const cv = person();
  cv.answers.variant = 'kort';
  refreshProfile(cv, TODAY);
  assert.equal(cv.profile, 'Söker nu ett fast jobb som undersköterska.');
  cv.answers.goal = 'extra';
  refreshProfile(cv, TODAY);
  assert.match(cv.profile, /extrajobb/);
  cv.profile += ' Egen mening.';
  cv.answers.goal = 'fast';
  refreshProfile(cv, TODAY);
  assert.match(cv.profile, /extrajobb.*Egen mening/);
});

test('arbetsuppgifter läggs till och tas bort utan att röra annan text', () => {
  const start = 'Eget stycke.\n- Egen punkt';
  const more = toggleLine(start, 'Kassaarbete');
  assert.equal(more, `${start}\n- Kassaarbete`);
  assert.ok(hasLine(more, 'kassaarbete'));
  assert.equal(toggleLine(more, 'Kassaarbete'), start);
});

test('svaren överlever att sparas och skräp städas bort', () => {
  const cv = person();
  cv.answers = { traits: ['Lugn'], goal: 'fast', variant: 'kort', auto: 'x', step: 'jobb-0-var' };
  assert.deepEqual(normalize(JSON.parse(JSON.stringify(cv))).answers, cv.answers);
  assert.deepEqual(normalize({ answers: { traits: [{}, 'Lugn'], variant: '__proto__', goal: 7 } }).answers, { traits: ['Lugn'], goal: '7', variant: '', auto: '', step: '' });
  assert.deepEqual(normalize({ contact: {}, work: [] }).answers, emptyCv().answers);
});

test('små språkhjälpare', () => {
  assert.equal(lower('IT-tekniker'), 'IT-tekniker');
  assert.equal(lower('HLR'), 'HLR');
  assert.equal(lower('Öppning av butiken'), 'öppning av butiken');
  assert.equal(list(['a', 'b och c', 'd']), 'a, b och c samt d');
  assert.deepEqual(fieldsOf(person({ work: [job('Kock', '', '')] })), ['vard', 'restaurang']);
});
