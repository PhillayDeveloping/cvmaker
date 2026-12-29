import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { blank, changeId, clearAll, copy, get, has, latest, list, migrate, put, remember, remove } from '../js/library.js';
import { docName, normalize } from '../js/model.js';
import { exampleCv, exampleLetter } from '../js/example.js';

/** localStorage som i webbläsaren: nycklarna går att räkna upp, metoderna syns inte. */
function storage() {
  const proto = {
    getItem(k) { return Object.hasOwn(this, k) ? this[k] : null; },
    setItem(k, v) { this[k] = String(v); },
    removeItem(k) { delete this[k]; },
  };
  return Object.create(proto);
}
beforeEach(() => { globalThis.localStorage = storage(); });
const id = () => crypto.randomUUID();
const cv = (change = {}) => ({ ...exampleCv(), id: id(), ...change });

test('CV:t från före pärmen följer med, och köpet med det', () => {
  const old = cv();
  delete old.type;
  localStorage.setItem('meritparmen.cv', JSON.stringify(old));
  migrate();
  migrate();
  assert.equal(localStorage.getItem('meritparmen.cv'), null);
  assert.equal(list('cv').length, 1);
  assert.equal(latest('cv').id, old.id);
  assert.equal(latest('cv').contact.name, 'Sara Lindqvist');
});

test('ett gammalt CV utan id får ett, och ett trasigt stoppar inget', () => {
  localStorage.setItem('meritparmen.cv', JSON.stringify({ ...exampleCv(), id: '' }));
  migrate();
  assert.match(list('cv')[0].id, /^[0-9a-f-]{36}$/);
  localStorage.setItem('meritparmen.cv', '{trasig');
  migrate();
  assert.equal(list('cv').length, 1);
});

test('går det inte att spara ligger det gamla CV:t kvar', () => {
  localStorage.setItem('meritparmen.cv', JSON.stringify(cv()));
  Object.getPrototypeOf(localStorage).setItem = () => { throw new Error('fullt'); };
  assert.throws(migrate);
  assert.ok(localStorage.getItem('meritparmen.cv'));
});

test('CV:n och brev sparas var för sig', () => {
  const [a, b, letter] = [cv(), cv({ label: 'Lager' }), { ...exampleLetter(), id: id() }];
  for (const d of [a, b, letter]) put(d);
  assert.equal(list('cv').length, 2);
  assert.equal(list('brev').length, 1);
  assert.equal(get('brev', a.id), null);
  put({ ...a, contact: { ...a.contact, name: 'Ändrad' } });
  assert.equal(get('cv', b.id).contact.name, 'Sara Lindqvist');
  remove(b);
  assert.ok(!has(b.id) && has(a.id));
  clearAll();
  assert.deepEqual(Object.keys(localStorage), []);
});

test('ändringsdatum flyttas bara när innehållet ändras', () => {
  const a = { ...cv(), updated: 5 };
  put(a);
  put({ ...get('cv', a.id), answers: { ...a.answers, step: 'klar' } });
  assert.equal(get('cv', a.id).updated, 5);
  put({ ...get('cv', a.id), profile: 'Ny' });
  assert.ok(get('cv', a.id).updated > 5);
});

test('ett tomt CV sparas inte', () => {
  const a = blank('cv', id());
  put(a);
  remember(a);
  assert.equal(latest('cv'), null);
  put(blank('brev', id()));
  assert.equal(list('brev').length, 0);
});

test('en kopia har eget id och eget namn', () => {
  const a = cv();
  put(a);
  const b = copy(a, id());
  put(b);
  const c = copy(b, id());
  assert.notEqual(a.id, b.id);
  assert.deepEqual([docName(b), docName(c)], ['Undersköterska, kopia', 'Undersköterska, kopia 2']);
});

test('breven följer med när ett CV byter id', () => {
  const a = cv();
  const letter = { ...exampleLetter(), id: id(), cv: a.id };
  put(a);
  put(letter);
  const next = id();
  const old = a.id;
  changeId(a, next);
  assert.equal(get('cv', old), null);
  assert.equal(get('cv', next).profile, a.profile);
  assert.equal(get('brev', letter.id).cv, next);
});

test('normalize klarar trasiga brev', () => {
  const doc = normalize({ type: 'brev', id: 'x', cv: '<b>', job: 5, work: 'nej', answers: { tasks: 'a', variant: '__proto__', traits: [1, 'Lugn'] }, design: { template: 'constructor' } });
  assert.deepEqual([doc.id, doc.cv, doc.job, doc.work.length, doc.answers.variant, doc.design.template], ['', '', '5', 0, 'rak', 'rak']);
  assert.deepEqual(normalize(JSON.parse(JSON.stringify(exampleLetter()))), exampleLetter());
});
