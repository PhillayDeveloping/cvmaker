// Det som frågorna och redigeraren delar: spara, meddelanden, foto och menyn Arkiv.
import { STORAGE_KEY, emptyCv, fileName, isEmpty, looksLikeCv, normalize } from './model.js';
import { exampleCv } from './example.js';
import { loadCvFonts, renderPages } from './render.js';
import { isPaidMode } from './prices.js';
import { ShopError, checkAccess, isLocked, loadPdf, openPurchase, openShop, startShop } from './shop.js';

export const $ = (id) => document.getElementById(id);

/* ---------- Spara ---------- */

export function loadCv() {
  try {
    return normalize(JSON.parse(localStorage.getItem(STORAGE_KEY)));
  } catch {
    return emptyCv();
  }
}

export function storeCv(cv) {
  try {
    if (isEmpty(cv)) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, JSON.stringify(cv));
    $('saved').textContent = isEmpty(cv) ? '' : 'Sparat i den här webbläsaren';
  } catch {
    $('saved').textContent = 'Kunde inte sparas';
    toast('Webbläsaren kan inte spara ditt CV. Välj Arkiv, Spara som fil så att du inte tappar det.');
  }
}

// Bakåtknappen kan visa en gammal kopia av sidan. Ladda om, annars skriver den över nyare ändringar.
window.addEventListener('pageshow', (ev) => { if (ev.persisted) location.reload(); });

/* ---------- Element ---------- */

export function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k === 'class') node.className = v;
    else if (k === 'value') node.value = v;
    else if (k === 'checked') node.checked = v;
    else if (k === 'style') node.style.cssText = v;
    else node.setAttribute(k, v === true ? '' : v);
  }
  node.append(...children.flat().filter((c) => c != null && c !== false));
  return node;
}

/* ---------- Meddelanden ---------- */

let toastTimer;
export function toast(text, action) {
  const t = $('toast');
  t.replaceChildren(text);
  if (action) {
    t.append(' ', h('button', { type: 'button', style: 'pointer-events:auto;background:none;border:0;padding:.3rem .5rem;color:var(--marker);font-weight:700;text-decoration:underline', onclick: () => { t.classList.remove('on'); t.replaceChildren(); action[1](); } }, action[0]));
  }
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.classList.remove('on'); t.replaceChildren(); }, action ? 8000 : 5000);
}

export function ask(title, text, yes) {
  $('confirm-title').textContent = title;
  $('confirm-text').textContent = text;
  $('confirm-yes').textContent = yes;
  const dialog = $('confirm');
  dialog.returnValue = '';
  dialog.showModal();
  return new Promise((resolve) => dialog.addEventListener('close', () => resolve(dialog.returnValue === 'yes'), { once: true }));
}

export async function readPhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const size = Math.min(480, side);
    const canvas = h('canvas', { width: size, height: size });
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, size, size);
    // Stående porträtt beskärs lite ovanför mitten, där ansiktet brukar vara.
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) * 0.3, side, side, 0, 0, size, size);
    return canvas.toDataURL('image/jpeg', 0.88);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/* ---------- Arkivmenyn ---------- */

/** Kopplar knapparna med data-action. get ger CV:t som visas, replace byter ut det, save sparar det. */
export function setupActions({ get, replace: put, save, host }) {
  const shop = { get, save };
  const replace = (next) => {
    put(next);
    checkAccess(get()).catch(() => {}); // Filen kan vara ett CV som är köpt.
  };
  const keepNote = isPaidMode ? ' Har du köpt ditt CV följer köpet med filen.' : '';

  async function printCv() {
    await loadCvFonts(get());
    $('print').replaceChildren(...renderPages(get(), host));
    const title = document.title;
    document.title = fileName(get(), 'pdf').replace(/\.pdf$/, '');
    window.print();
    document.title = title;
  }

  const actions = {
    async pdf() {
      if (isEmpty(get())) {
        toast('Fyll i dina uppgifter först, så finns det något att ladda ner.');
        return;
      }
      const btns = document.querySelectorAll('[data-action="pdf"]');
      if (btns[0]?.getAttribute('aria-busy')) return;
      btns.forEach((b) => b.setAttribute('aria-busy', 'true'));
      try {
        const pdf = await loadPdf(get());
        if (!pdf) {
          openShop(shop);
          return;
        }
        saveBlob(await pdf.createPdf(get(), host), fileName(get(), 'pdf'));
        toast('PDF:en är nedladdad.');
      } catch (err) {
        if (err instanceof ShopError) {
          toast(err.message);
          return;
        }
        const missing = err.name === 'UnsupportedText';
        if (!missing) console.error(err);
        const why = missing
          ? `Typsnittet saknar tecknet ”${err.message}”.` : 'PDF:en gick inte att skapa.';
        if (await ask('Skriv ut till PDF i stället', `${why} Öppna utskriften och välj ”Spara som PDF” som skrivare, så kommer allt med.`, 'Öppna utskriften')) await printCv();
      } finally {
        btns.forEach((b) => b.removeAttribute('aria-busy'));
      }
    },
    async print() {
      if (isLocked(get())) openShop({ ...shop, reason: 'Du kan skriva ut ditt CV när det är betalt. Då får du också en ren PDF utan vattenstämpel.' });
      else await printCv();
    },
    purchase: () => openPurchase(shop),
    'save-file'() {
      saveBlob(new Blob([JSON.stringify(get(), null, 2)], { type: 'application/json' }), fileName(get(), 'json'));
      toast('Filen är sparad. Öppna den här igen när du vill fortsätta.');
    },
    'open-file': () => $('file').click(),
    async example() {
      if (!isEmpty(get()) && !(await ask('Fyll i ett exempel?', `Exemplet ersätter det du har skrivit. Spara som fil först om du vill ha kvar det.${keepNote}`, 'Ersätt med exempel'))) return;
      const next = exampleCv();
      next.design = { ...get().design };
      replace(next);
    },
    async clear() {
      if (isEmpty(get())) return;
      if (await ask('Rensa allt?', `Ditt CV tas bort från den här webbläsaren. Det går inte att ångra om du inte har sparat det som fil.${keepNote}`, 'Rensa allt')) replace(emptyCv());
    },
  };

  $('file').addEventListener('change', async (ev) => {
    const [file] = ev.target.files;
    ev.target.value = '';
    if (!file) return;
    let raw = null;
    try {
      raw = JSON.parse(await file.text());
    } catch { /* Hanteras nedan. */ }
    if (!looksLikeCv(raw)) {
      toast('Filen gick inte att öppna. Välj en fil som du har sparat från Meritpärmen (.json).');
      return;
    }
    if (!isEmpty(get()) && !(await ask('Öppna filen?', `Innehållet i filen ersätter det du har skrivit här. Spara som fil först om du vill ha kvar det.${keepNote}`, 'Öppna filen'))) return;
    replace(normalize(raw));
  });

  document.addEventListener('click', (ev) => {
    const menu = $('menu');
    const act = ev.target.closest('[data-action]');
    if (act || !menu.contains(ev.target)) menu.open = false;
    if (act) actions[act.dataset.action]();
  });
  $('menu').addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape') return;
    $('menu').open = false;
    $('menu').querySelector('summary').focus();
  });

  // Ctrl+P ska skriva ut CV:t, inte formuläret.
  window.addEventListener('beforeprint', () => {
    if (isLocked(get())) $('print').replaceChildren(h('p', { class: 'no-print' }, 'Förhandsvisningen går inte att skriva ut. Välj Ladda ner PDF i Meritpärmen i stället.'));
    else $('print').replaceChildren(...renderPages(get(), host));
  });
  window.addEventListener('afterprint', () => $('print').replaceChildren());
  startShop({ ...shop, download: actions.pdf });
  return actions;
}
