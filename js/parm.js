// Din pärm: alla sparade CV:n och brev, med öppna, byt namn, kopiera och ta bort.
import { docName, isLetter } from './model.js';
import { $, addressOf, ask, h, toast } from './app.js';
import { clearAll, copy, get, list, migrate, put, remember, remove } from './library.js';
import { ShopError, accessOf, checkAccess, isLocked, newId, useSlot } from './shop.js';
import { isPaidMode } from './prices.js';
import { guard } from './protect.js';
import { framePage, loadCvFonts, measureHost, renderPages } from './render.js';

const host = measureHost();
const SECTIONS = { cv: ['cvs', 'Här samlas dina CV:n. Du kan ha flera, till exempel ett för varje slags jobb.'], brev: ['letters', 'Här samlas dina personliga brev. Vi skriver dem utifrån dina svar och ditt CV.'] };
const day = (ms) => new Date(ms).toLocaleDateString('sv-SE', { day: 'numeric', month: 'long', year: new Date(ms).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });

function save(doc) {
  try {
    put(doc);
    useSlot(doc.id);
    return true;
  } catch {
    toast('Webbläsaren har inte plats för fler. Ta bort något först.');
    return false;
  }
}

function rename(doc) {
  const dialog = $('rename');
  const input = $('rename-name');
  input.value = docName(doc);
  dialog.returnValue = '';
  dialog.addEventListener('close', () => {
    if (dialog.returnValue !== 'yes') return;
    // Läs på nytt, för det kan ha ändrats i en annan flik.
    save({ ...(get(doc.type, doc.id) ?? doc), label: input.value.trim() });
    draw(doc.id);
  }, { once: true });
  dialog.showModal();
  input.select();
}

function info(doc) {
  const cv = isLetter(doc) && get('cv', doc.cv);
  const access = isPaidMode && !isLocked(doc) ? accessOf(doc) : null;
  return [
    h('span', {}, `Ändrat ${day(doc.updated)}`),
    cv && h('span', {}, `Hör till ”${docName(cv)}”`),
    access && access.plan !== 'sub' && h('span', { class: 'paid-until' }, `Betalt till ${day(access.until * 1000)}`),
  ];
}

function card(doc) {
  const name = docName(doc);
  const action = (text, onclick) => h('button', { type: 'button', class: 'as-link', 'aria-label': `${text}: ${name}`, onclick }, text);
  return h('li', { 'data-id': doc.id },
    h('a', { class: 'thumb', href: addressOf(doc), tabindex: -1, 'aria-hidden': 'true' }),
    h('div', { class: 'about' },
      h('h3', {}, h('a', { href: addressOf(doc) }, name)),
      h('p', {}, info(doc)),
      h('div', { class: 'do' },
        action('Byt namn', () => rename(doc)),
        action('Kopiera', async () => {
          const twin = copy(doc, newId(doc.type));
          if (!save(twin)) return;
          await checkAccess(twin).catch(() => {}); // Kopian kan ha fått en plats som redan är betald.
          draw(twin.id);
          toast(isPaidMode && isLocked(twin) ? `Kopian heter ”${docName(twin)}” och betalas för sig.` : `Kopian heter ”${docName(twin)}”.`);
        }),
        action('Ta bort', () => {
          remove(doc);
          draw();
          toast(`”${name}” togs bort.`, ['Ångra', () => { save(doc); draw(doc.id); }]);
        }))));
}

let run = 0;
async function thumbs() {
  const mine = (run += 1);
  for (const type of Object.keys(SECTIONS)) {
    for (const doc of list(type)) {
      const box = document.querySelector(`[data-id="${doc.id}"] .thumb`);
      if (!box) continue;
      await loadCvFonts(doc);
      if (mine !== run) return;
      const width = box.clientWidth;
      const page = await guard(renderPages(doc, host)[0], host, isLocked(doc), width);
      if (mine !== run) return;
      const frame = framePage(page, width);
      frame.inert = true;
      box.replaceChildren(frame);
    }
  }
}

/** focus: id för kortet som ska få fokus. */
function draw(focus) {
  for (const [type, [id, empty]] of Object.entries(SECTIONS)) {
    const docs = list(type);
    $(id).replaceChildren(...(docs.length ? docs.map(card) : [h('li', { class: 'empty' }, empty)]));
  }
  $('clear').hidden = !list('cv').length && !list('brev').length;
  if (focus) document.querySelector(`[data-id="${focus}"] h3 a`)?.focus();
  thumbs();
}

$('rename-no').addEventListener('click', () => $('rename').close());
$('clear').addEventListener('click', async () => {
  const note = isPaidMode ? ' Har du köpt något följer köpet med filen.' : '';
  if (!(await ask('Rensa allt?', `Alla dina CV:n och brev tas bort från den här webbläsaren. Det går inte att ångra. Vill du ha kvar något öppnar du det och väljer Spara som fil först.${note}`, 'Rensa allt'))) return;
  clearAll();
  draw();
});
document.addEventListener('click', (ev) => {
  const li = ev.target.closest('a')?.closest('[data-id]');
  const doc = li && (get('cv', li.dataset.id) ?? get('brev', li.dataset.id));
  if (doc) remember(doc);
});

try {
  migrate();
} catch { /* Lagringen är full. Det gamla CV:t ligger kvar. */ }
draw();
if (isPaidMode) {
  try {
    for (const doc of [...list('cv'), ...list('brev')]) await checkAccess(doc);
    draw();
  } catch (err) {
    if (!(err instanceof ShopError)) throw err;
    toast(err.message);
  }
}
