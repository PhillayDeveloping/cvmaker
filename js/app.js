// Det som frågorna, brevet och redigeraren delar: spara, meddelanden, foto och menyn Arkiv.
import { ID, docName, fileName, isEmpty, isLetter, looksLikeDoc, normalize } from './model.js';
import { exampleCv, exampleLetter } from './example.js';
import { blank, clearAll, get as getDoc, latest, migrate, put, remember } from './library.js';
import { loadCvFonts, renderPages } from './render.js';
import { isPaidMode } from './prices.js';
import { ShopError, checkAccess, claimSlot, isLocked, loadPdf, newId, openPurchase, openShop, startShop, useSlot } from './shop.js';

export const $ = (id) => document.getElementById(id);

/* ---------- Spara ---------- */

/** Öppnar det som står i adressen (?id=), ett nytt (?ny) eller det som användes senast. */
export function openDoc(type) {
  try {
    migrate();
  } catch { /* Utan plats eller lagring börjar man på ett tomt. */ }
  const params = new URLSearchParams(location.search);
  const id = ID.test(params.get('id') ?? '') ? params.get('id') : '';
  let doc = null;
  try {
    doc = id ? getDoc(type, id) : params.has('ny') ? null : latest(type);
  } catch { /* Lagringen är avstängd. */ }
  // Den som kommer från kassan i en annan webbläsare har inte CV:t här. Då behövs id:t för att kunna säga det, se startShop.
  doc ??= blank(type, id && params.has('kop') ? id : newId(type));
  pointTo(doc);
  return doc;
}

export const addressOf = (doc, page = isLetter(doc) ? 'brev' : 'skapa') => `../${page}/index.html?id=${doc.id}`;

/** Lägger id:t i adressen, så att varje flik håller fast vid sitt CV eller brev. */
export function pointTo(doc) {
  const url = new URL(location.href);
  for (const key of ['ny', 'cv', 'brev']) url.searchParams.delete(key);
  url.searchParams.set('id', doc.id);
  history.replaceState(null, '', url);
  for (const a of document.querySelectorAll('a[data-same]')) a.href = addressOf(doc, a.dataset.same);
}

export function storeDoc(doc) {
  try {
    put(doc);
    remember(doc);
    if (!isEmpty(doc)) useSlot(doc.id);
    $('saved').textContent = isEmpty(doc) ? '' : 'Sparat i den här webbläsaren';
  } catch {
    $('saved').textContent = 'Kunde inte sparas';
    toast('Webbläsaren kan inte spara. Välj Arkiv, Spara som fil så att du inte tappar det du har skrivit.');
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

/** Kopplar knapparna med data-action. get ger CV:t eller brevet som visas, replace byter ut det, save sparar det. */
export function setupActions({ get, replace: show, save, host }) {
  const shop = { get, save };
  const replace = (next) => {
    show(next);
    pointTo(next);
    checkAccess(next).catch(() => {}); // Filen kan vara ett CV som är köpt.
  };
  /** Lägger ett annat CV eller brev i pärmen och öppnar det. */
  const open = (next) => {
    try {
      put(next);
    } catch {
      toast('Webbläsaren har inte plats för fler. Ta bort något i din pärm först.');
      return;
    }
    location.href = addressOf(next);
  };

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
        toast('Svara på några frågor först, så finns det något att ladda ner.');
        return;
      }
      const btns = document.querySelectorAll('[data-action="pdf"]');
      if (btns[0]?.getAttribute('aria-busy')) return;
      btns.forEach((b) => b.setAttribute('aria-busy', 'true'));
      try {
        const pdf = await loadPdf(get()) ?? (await claimSlot(shop) ? await loadPdf(get()) : null);
        if (!pdf) {
          await openShop(shop);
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
      try {
        if (isLocked(get())) await openShop({ ...shop, reason: `Du kan skriva ut ${isLetter(get()) ? 'brevet' : 'ditt CV'} när det är betalt. Då får du också en ren PDF utan vattenstämpel.` });
        else await printCv();
      } catch (err) {
        if (!(err instanceof ShopError)) throw err;
        toast(err.message);
      }
    },
    purchase: () => openPurchase(shop),
    'save-file'() {
      saveBlob(new Blob([JSON.stringify(get(), null, 2)], { type: 'application/json' }), fileName(get(), 'json'));
      toast('Filen är sparad. Öppna den här igen när du vill fortsätta.');
    },
    'open-file': () => $('file').click(),
    example() {
      const now = get();
      const next = isLetter(now) ? exampleLetter() : exampleCv();
      next.design = { ...now.design };
      if (isEmpty(now)) replace({ ...next, id: now.id });
      else open({ ...next, id: newId(now.type) });
    },
    async clear() {
      const note = isPaidMode ? ' Har du köpt något följer köpet med filen.' : '';
      if (!(await ask('Rensa allt?', `Alla dina CV:n och brev tas bort från den här webbläsaren. Det går inte att ångra. Spara dem som filer först om du vill ha kvar dem.${note}`, 'Rensa allt'))) return;
      clearAll();
      replace(blank(get().type, newId(get().type)));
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
    if (!looksLikeDoc(raw)) {
      toast('Filen gick inte att öppna. Välj en fil som du har sparat från Meritpärmen (.json).');
      return;
    }
    const next = normalize(raw);
    next.id ||= newId(next.type);
    if (isEmpty(next)) {
      toast('Filen är tom.');
      return;
    }
    const here = next.id === get().id ? get() : getDoc(next.type, next.id);
    if (here && !isEmpty(here) && !(await ask('Ersätta det du har?', `Filen är en annan version av ”${docName(here)}”, som redan ligger i din pärm. Innehållet i filen ersätter det.`, 'Ersätt'))) return;
    if (next.id === get().id) replace(next);
    else open(next);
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
