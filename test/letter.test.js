import test from 'node:test';
import assert from 'node:assert/strict';
import { REASONS, SOURCES, STARTS, YEARS, followCv, letters, refreshLetter, reviewLetter, subjectFor, taskOptions } from '../js/letter.js';
import { emptyLetter, fileName, isEmpty } from '../js/model.js';
import { exampleCv, exampleLetter } from '../js/example.js';

const NOW = new Date(2026, 11, 29);
const make = (change = {}, answers = {}) => {
  const doc = { ...emptyLetter(), job: 'Undersköterska', company: 'Regionen', ...change };
  Object.assign(doc.answers, answers);
  return doc;
};
const linked = (answers) => {
  const doc = make({ cv: '11111111-2222-4333-8444-555555555555' }, answers);
  followCv(doc, exampleCv());
  return doc;
};

test('brevet bygger på CV:t: år, arbetsplats och uppgifter', () => {
  const { rak } = letters(linked({ source: 'platsbanken', tasks: ['Kontakt med anhöriga'], start: 'nu' }), NOW);
  assert.match(rak, /^Hej!\n\nJag såg er annons på Platsbanken och söker tjänsten som undersköterska hos Regionen\./);
  assert.match(rak, /åtta års erfarenhet inom vård och omsorg\. Just nu arbetar jag som undersköterska hos Regionsjukhuset\. I arbetet är jag van vid kontakt med anhöriga\./);
  assert.match(rak, /Jag kan börja omgående\. Jag skickar med mitt CV/);
  assert.match(rak, /Med vänlig hälsning$/);
});

test('utan CV hittar brevet inte på någon erfarenhet', () => {
  const { rak } = letters(make({ person: 'Anna Berg' }, { years: 'ny', tasks: ['Matlagning'] }), NOW);
  assert.match(rak, /^Hej Anna Berg!/);
  assert.match(rak, /Jag är ny i yrket/);
  assert.match(rak, /Det som lockar mig mest är matlagning\./);
  assert.doesNotMatch(rak, /van vid|mitt CV|Just nu arbetar/);
});

test('inga svar ger inga tomma stycken, dubbla mellanslag eller undefined', () => {
  const all = [make(), make({ job: '' }), make({ company: '' }), linked({})];
  for (const source of ['', ...Object.keys(SOURCES)]) for (const doc of [make({}, { source }), make({ job: '', company: '' }, { source })]) all.push(doc);
  for (const reasons of Object.keys(REASONS)) all.push(make({}, { reasons: [reasons] }));
  for (const start of Object.keys(STARTS)) all.push(make({}, { start }));
  for (const years of Object.keys(YEARS)) all.push(make({}, { years }));
  for (const doc of all) for (const text of Object.values(letters(doc, NOW))) assert.doesNotMatch(text, /undefined|null|\n{3}| {2}| \n|\.\.| \./, text);
});

test('egna meningar får stor bokstav och punkt', () => {
  const { rak } = letters(make({}, { proud: 'jag lärde upp\nfyra kollegor ', why: 'Ni verkar bra!' }), NOW);
  assert.match(rak, /Jag lärde upp fyra kollegor\./);
  assert.match(rak, /Ni verkar bra!(\n|$)/);
});

test('brevet skrivs om när svaren ändras, men aldrig en egen text', () => {
  const doc = make();
  refreshLetter(doc, NOW);
  assert.equal(doc.subject, 'Ansökan om tjänsten som undersköterska');
  doc.company = 'Kommunen';
  refreshLetter(doc, NOW);
  assert.match(doc.text, /Kommunen/);
  doc.text += ' Egen rad.';
  doc.subject = 'Min rubrik';
  const mine = doc.text;
  doc.company = 'Regionen';
  refreshLetter(doc, NOW);
  assert.deepEqual([doc.text, doc.subject], [mine, 'Min rubrik']);
  assert.ok(reviewLetter(doc).some((x) => x.level === 'fix' && /nämner inte Regionen/.test(x.text)));
});

test('uppgifter från CV:t uppdateras, men inte det som är ändrat i brevet', () => {
  const doc = linked({});
  const cv = exampleCv();
  doc.contact.city = 'Kumla';
  cv.contact.phone = '070-174 06 99';
  cv.contact.city = 'Hallsberg';
  cv.design.template = 'ram';
  followCv(doc, cv);
  assert.deepEqual([doc.contact.phone, doc.contact.city, doc.design.template], ['070-174 06 99', 'Kumla', 'ram']);
  doc.design.template = 'kant';
  cv.design.template = 'luft';
  followCv(doc, cv);
  assert.equal(doc.design.template, 'kant');
});

test('uppgifter ur CV:t räknas inte som ett påbörjat brev', () => {
  const doc = emptyLetter();
  followCv(doc, exampleCv());
  refreshLetter(doc, NOW);
  assert.ok(isEmpty(doc));
  assert.ok(!isEmpty(exampleLetter()));
});

test('småsaker: rubrik, filnamn, förslag och genomgång', () => {
  assert.equal(subjectFor(make({ job: 'IT-tekniker' }, { source: 'spontan' })), 'Spontanansökan: IT-tekniker');
  assert.equal(fileName(exampleLetter(), 'pdf'), 'Personligt brev Sara Lindqvist.pdf');
  assert.ok(taskOptions(make({ job: 'Astronaut' })).length >= 6);
  assert.equal(taskOptions(linked({})).length, new Set(taskOptions(linked({}))).size);
  assert.deepEqual(reviewLetter(exampleLetter()), []);
  assert.ok(reviewLetter(exampleLetter(), 2).some((x) => /2 sidor/.test(x.text)));
});
