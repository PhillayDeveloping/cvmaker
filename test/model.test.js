import test from 'node:test';
import assert from 'node:assert/strict';
import {
  containsPersonnummer, emptyCv, fileName, formatPeriod, isEmpty, isNewestFirst, looksLikeDoc, newestFirst, normalize, parseText, review, safeUrl, SECTIONS,
  ACCENTS, FONTS, GROUPS, TEMPLATES, clean, initials, lookOf,
} from '../js/model.js';
import { existsSync, readFileSync } from 'node:fs';
import { exampleCv } from '../js/example.js';

test('formatPeriod skriver svenska och engelska perioder', () => {
  const e = { fromM: '3', fromY: '2020', toM: '', toY: '', now: true };
  assert.equal(formatPeriod(e), 'mars 2020 – pågående');
  assert.equal(formatPeriod(e, 'en'), 'Mar 2020 – present');
  assert.equal(formatPeriod({ fromM: '', fromY: '2015', toM: '', toY: '2018', now: false }), '2015 – 2018');
  assert.equal(formatPeriod({ fromM: '', fromY: '2018', toM: '', toY: '2018', now: false }), '2018');
  assert.equal(formatPeriod({ fromM: '5', fromY: '', toM: '', toY: '', now: false }), '');
});

test('newestFirst lägger pågående först och odaterat sist', () => {
  const mk = (title, fromY, toY, now = false) => ({ title, fromY, toY, fromM: '', toM: '', now });
  const list = [mk('gammal', '2001', '2005'), mk('odaterad', '', ''), mk('nu', '2019', '', true), mk('ny', '2010', '2018')];
  assert.deepEqual(newestFirst(list).map((e) => e.title), ['nu', 'ny', 'gammal', 'odaterad']);
  assert.equal(isNewestFirst(list), false);
  assert.equal(isNewestFirst(newestFirst(list)), true);
});

test('containsPersonnummer hittar giltiga nummer men inte telefonnummer', () => {
  // Skatteverkets och Wikipedias exempelnummer
  assert.ok(containsPersonnummer('född 811218-9876'));
  assert.ok(containsPersonnummer('19811218-9876'));
  assert.ok(!containsPersonnummer('811218-9875'));
  assert.ok(!containsPersonnummer('070-174 06 35'));
  assert.ok(!containsPersonnummer('2018 – 2021'));
});

test('parseText skiljer på punkter och stycken', () => {
  assert.deepEqual(parseText('Hej\n\n- ett\n• två\n-inte punkt'), [
    { bullet: false, text: 'Hej' }, { bullet: true, text: 'ett' }, { bullet: true, text: 'två' }, { bullet: false, text: '-inte punkt' },
  ]);
});

test('normalize klarar skräp och släpper inte igenom farliga värden', () => {
  assert.deepEqual(normalize(null), emptyCv());
  assert.deepEqual(normalize('x'), emptyCv());
  const cv = normalize({
    contact: { name: 5, photo: 'javascript:alert(1)' }, work: [null, { title: 'A', now: 'ja' }], languages: [{ name: 'Svenska', level: 'x' }],
    design: { template: '__proto__', accent: 'red;}', font: 'constructor' }, order: ['work', 'work', 'hittepå'],
  });
  assert.equal(cv.contact.name, '5');
  assert.equal(cv.contact.photo, '');
  assert.equal(cv.work[1].now, false);
  assert.equal(cv.languages[0].level, 'goda');
  assert.deepEqual(cv.design, emptyCv().design);
  assert.equal(cv.order[0], 'work');
  assert.deepEqual([...cv.order].sort(), [...SECTIONS].sort());
});

test('ett CV överlever att sparas och öppnas', () => {
  const cv = exampleCv();
  assert.deepEqual(normalize(JSON.parse(JSON.stringify(cv))), cv);
  assert.ok(looksLikeDoc(cv));
  assert.ok(!looksLikeDoc({ hej: 1 }));
  assert.ok(isEmpty(emptyCv()));
  assert.ok(!isEmpty(cv));
});

test('safeUrl släpper bara igenom webbadresser', () => {
  assert.equal(safeUrl('linkedin.com/in/sara'), 'https://linkedin.com/in/sara');
  assert.equal(safeUrl('javascript:alert(1)'), '');
  assert.equal(safeUrl('hej'), '');
});

test('fileName tar bort tecken som inte får finnas i filnamn', () => {
  assert.equal(fileName({ contact: { name: ' Åsa / Öberg ' } }, 'pdf'), 'CV Åsa Öberg.pdf');
  assert.equal(fileName(emptyCv(), 'pdf'), 'CV.pdf');
});

test('review är nöjd med exemplet och fångar brister', () => {
  assert.deepEqual(review(exampleCv(), 1), []);
  const cv = exampleCv();
  cv.contact.email = 'sara@';
  cv.profile += ' 811218-9876';
  cv.work[1].toY = '2017';
  const fixes = review(cv, 3).filter((x) => x.level === 'fix').map((x) => x.tab);
  assert.deepEqual(fixes.sort(), ['contact', 'profile', 'work']);
  assert.ok(review(cv, 3).some((x) => x.tab === 'design'));
});

test('varje mall har grupp, färg, typsnitt och egen css', () => {
  const css = readFileSync(new URL('../css/cv.css', import.meta.url), 'utf8');
  for (const [id, t] of Object.entries(TEMPLATES)) {
    assert.ok(Object.hasOwn(GROUPS, t.group), id);
    assert.ok(Object.hasOwn(ACCENTS, t.accent), id);
    assert.ok(Object.hasOwn(FONTS, t.font), id);
    assert.ok(css.includes(`.cv--${id}`), id);
  }
  assert.ok(readFileSync(new URL('../index.html', import.meta.url), 'utf8').includes('Tjugo mallar') === (Object.keys(TEMPLATES).length === 20));
});

test('alla typsnittsfiler finns', () => {
  for (const f of Object.values(FONTS)) for (const set of ['latin', 'latin-ext']) for (const w of [400, 700]) for (const ext of ['woff', 'woff2']) {
    assert.ok(existsSync(new URL(`../fonts/${f.file}-${set}-${w}-normal.${ext}`, import.meta.url)), `${f.file} ${set} ${w} ${ext}`);
  }
});

test('färgerna går att läsa mot vitt', () => {
  const lum = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((a, c, i) => a + c * [0.2126, 0.7152, 0.0722][i], 0);
  for (const hex of Object.keys(ACCENTS)) assert.ok(1.05 / (lum(hex) + 0.05) >= 4.5, hex);
});

test('lookOf tar mallens färg och typsnitt när inget eget är valt', () => {
  assert.deepEqual(lookOf({ template: 'kontrast', accent: '', font: '' }), { accent: TEMPLATES.kontrast.accent, font: TEMPLATES.kontrast.font });
  assert.deepEqual(lookOf({ template: 'kontrast', accent: '#a03c1a', font: 'mono' }), { accent: '#a03c1a', font: 'mono' });
});

test('initials tar första och sista namnet', () => {
  assert.equal(initials('Åsa Maria von Öberg'), 'ÅÖ');
  assert.equal(initials(' sara '), 'S');
  assert.equal(initials(''), '');
});

test('clean städar text som klistrats in från Word', () => {
  assert.equal(clean('a\u030akeri\u00adet\u200b e\u2011post'), 'åkeriet e-post');
});
