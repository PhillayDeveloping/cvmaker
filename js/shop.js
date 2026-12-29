// Köp i webbläsaren: håller reda på vad som är betalt, visar kassan och hämtar PDF-koden.
// I gratisläge (js/mode.js) är allt upplåst och inget här anropar någon server.
import { h } from './app.js';
import { PLANS, conf, isPaidMode } from './prices.js';

const KEY = conf.demo ? 'meritparmen.testkop.kop' : 'meritparmen.kop';
const from = location.pathname.includes('/redigera') ? 'redigera' : 'skapa';

/* ---------- Det som sparas i webbläsaren ---------- */

// sub och cvs: numret på köpet hos Stripe. pending: betalning som har påbörjats men inte bekräftats.
const blank = () => ({ sub: '', cvs: {}, pending: null });
function read() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    return { ...blank(), ...raw, cvs: { ...raw?.cvs } };
  } catch {
    return blank();
  }
}
function write(change) {
  const next = read();
  change(next);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch { /* Koden på kvittot fungerar ändå. */ }
}
const keep = (session, plan, cv) => write((s) => {
  if (plan === 'sub') s.sub = session;
  else s.cvs[cv] = session;
  if (s.pending?.session === session) s.pending = null;
});

/* ---------- Servern ---------- */

export class ShopError extends Error {}
const PROBLEMS = {
  'not-configured': 'Det går inte att betala just nu. Försök igen senare.',
  'slow-down': 'Det blev för många försök. Vänta en minut och försök igen.',
  stripe: 'Betaltjänsten svarar inte som den ska. Försök igen om en stund.',
};
export async function call(path, body) {
  let res;
  let out;
  try {
    const init = { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) };
    res = conf.demo ? await (await import('./testkop.js')).serve(path, init) : await fetch(new URL(`../api/${path}`, import.meta.url), init);
    out = await res.json();
  } catch {
    throw new ShopError('Vi når inte servern. Kontrollera din uppkoppling och försök igen.');
  }
  if (res.ok) return out;
  if (res.status === 404 || res.status === 400) return { ok: false, reason: out.reason };
  throw new ShopError(PROBLEMS[out.reason] ?? 'Något gick fel hos oss. Försök igen om en stund.');
}

/* ---------- Vad är upplåst? ---------- */

let status = { ok: !conf.paid }; // Senaste svaret från servern
let statusCv = ''; // CV:t som svaret gällde. Ett abonnemang gäller alla.
const listeners = [];

export const isLocked = (cv) => conf.paid && !(status.ok && (status.plan === 'sub' || (cv.id && statusCv === cv.id)));
export const onAccess = (f) => listeners.push(f);
export const currentAccess = () => status;

/** Frågar servern om det finns ett köp som gäller cv. download ger också nyckeln till PDF-koden. */
export async function checkAccess(cv, download = false) {
  if (!conf.paid) return { ok: true };
  const store = read();
  const tries = [store.sub, cv.id && store.cvs[cv.id]].filter(Boolean);
  let result = { ok: false };
  for (const session of tries) {
    const now = await call('access', { session, cv: cv.id, download });
    if (now.ok || !result.reason) result = { ...now, session };
    if (now.ok) break;
  }
  const was = isLocked(cv);
  status = result;
  statusCv = cv.id;
  if (was !== isLocked(cv)) for (const f of listeners) f();
  return result;
}

let pdfModule; // Hämtas en gång per sidvisning
export async function loadPdf(cv) {
  const result = await checkAccess(cv, true);
  if (!result.ok) return null;
  pdfModule ??= import(`../server/pdf.js${result.grant ? `?g=${result.grant}` : ''}`);
  try {
    return await pdfModule;
  } catch (err) {
    pdfModule = null;
    throw err;
  }
}

/* ---------- Dialogerna ---------- */

function openDialog(...content) {
  const dialog = h('dialog', { class: 'shop', 'aria-labelledby': 'shop-title' }, ...content);
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}
const title = (text) => h('h2', { id: 'shop-title' }, text);
const btn = (text, onclick, cls = 'btn btn--line') => h('button', { type: 'button', class: cls, onclick }, text);
const terms = (text, hash = '') => h('a', { href: `../villkor/index.html${conf.demo ? '?testkop' : ''}${hash}`, target: '_blank' }, text);
const date = (s) => new Date(s * 1000).toLocaleDateString('sv-SE', { day: 'numeric', month: 'long', year: 'numeric' });

/** Kör en knapps arbete och visar felet i dialogen. */
async function busy(button, problem, work) {
  if (button.getAttribute('aria-busy')) return;
  button.setAttribute('aria-busy', 'true');
  problem.hidden = true;
  try {
    await work();
  } catch (err) {
    if (!(err instanceof ShopError)) console.error(err);
    problem.textContent = err instanceof ShopError ? err.message : 'Något gick fel. Försök igen.';
    problem.hidden = false;
  } finally {
    button.removeAttribute('aria-busy');
  }
}

export function openShop({ get, save, reason }) {
  let plan = 'cv';
  const problem = h('p', { class: 'problem', role: 'alert', hidden: true });
  const consent = h('input', { type: 'checkbox', id: 'shop-consent' });
  const consentRow = h('label', { class: 'consent' }, consent, h('span', {}, 'Jag vill ha mitt CV direkt och förstår att ångerrätten upphör när jag laddar ner PDF:en.'));
  const subNote = h('p', { class: 'fine' }, 'Dras varje månad tills du säger upp. Du har 14 dagars ångerrätt och får då tillbaka hela beloppet.');
  const buy = btn('', () => busy(buy, problem, async () => {
    if (plan === 'cv' && !consent.checked) throw new ShopError('Kryssa i rutan om ångerrätten först.');
    const cv = get();
    cv.id ||= crypto.randomUUID();
    save();
    const out = await call('checkout', { plan, cv: cv.id, from, consent: consent.checked });
    if (!out.url) throw new ShopError('Något gick fel hos oss. Försök igen om en stund.');
    write((s) => { s.pending = { session: out.session, plan, cv: cv.id, at: Date.now() }; });
    location.href = out.url;
    await new Promise((r) => { setTimeout(r, 4000); }); // Knappen ska inte gå att trycka på medan Stripe laddas.
  }), 'btn btn--main');
  const draw = () => {
    buy.textContent = PLANS[plan].buy;
    consentRow.hidden = plan !== 'cv';
    subNote.hidden = plan !== 'sub';
    problem.hidden = true;
  };
  const dialog = openDialog(
    title('Ladda ner ditt CV'),
    h('p', {}, reason ?? 'Du får en ren PDF utan vattenstämpel, med text som går att markera och söka i.'),
    h('fieldset', { class: 'plans' }, h('legend', { class: 'sr' }, 'Välj hur du vill betala'),
      Object.entries(PLANS).map(([id, p]) => h('label', { class: 'plan' },
        h('input', { type: 'radio', name: 'plan', value: id, checked: id === plan, onchange: () => { plan = id; draw(); } }),
        h('span', {}, h('b', {}, p.name), h('small', {}, p.info)), h('strong', {}, p.price)))),
    consentRow, subNote, problem,
    h('div', { class: 'dialog-row' }, btn('Avbryt', () => dialog.close()), buy),
    h('p', { class: 'fine' }, 'Priserna är inklusive moms. Du betalar hos Stripe. Ditt CV skickas varken dit eller till oss. Köpet följer våra ', terms('köpvillkor'), '. ',
      h('button', { type: 'button', class: 'as-link', onclick: () => { dialog.close(); openPurchase({ get, save }); } }, 'Har du redan köpt?')),
    conf.demo && h('p', { class: 'fine test' }, 'Testläge: nästa sida är en låtsaskassa. Inga pengar dras.'),
    conf.test && !conf.demo && h('p', { class: 'fine test' }, 'Testläge: inga riktiga pengar dras. Betala med kortnummer 4242 4242 4242 4242, valfritt framtida datum och valfri kod.'));
  draw();
}

/** ”Mitt köp” i Arkiv: status, koden från kvittot och abonnemanget. */
export function openPurchase({ get, save }) {
  const problem = h('p', { class: 'problem', role: 'alert', hidden: true });
  const { ok, plan, code, until, ending, session } = isLocked(get()) ? {} : status;
  const input = h('input', { id: 'shop-code', type: 'text', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', placeholder: 'XXXX-XXXX-XXXX' });
  const open = h('button', { class: 'btn btn--main' }, 'Lås upp');
  const manage = btn('Hantera abonnemanget', () => busy(manage, problem, async () => {
    const out = await call('portal', { session, from });
    if (!out.url) throw new ShopError('Abonnemanget gick inte att öppna. Försök igen om en stund.');
    location.href = out.url;
  }));
  const state = ok && [
    h('p', {}, plan === 'sub'
      ? `Du har ett abonnemang med obegränsat antal CV:n. ${ending ? `Det är uppsagt och gäller till ${date(until)}.` : `Det förnyas ${date(until)}.`}`
      : `Det här CV:t är köpt. Du kan ändra och ladda ner det till ${date(until)}.`),
    codeBox(code),
    plan === 'sub' && h('div', { class: 'dialog-row' }, manage),
  ];
  const dialog = openDialog(
    title('Mitt köp'),
    ...(state || [
      h('p', {}, 'Har du köpt i en annan webbläsare? Skriv koden från kvittot så låses köpet upp här. En kod för ett enstaka CV gäller det CV du har öppet nu.'),
      h('form', { class: 'code-form', onsubmit: (ev) => { ev.preventDefault(); busy(open, problem, async () => {
        const out = await call('restore', { code: input.value });
        if (!out.ok) throw new ShopError(out.reason === 'ended' ? 'Köpet med den koden gäller inte längre.' : 'Vi hittar inget köp med den koden. Är köpet alldeles nytt kan det ta någon minut.');
        if (out.plan === 'cv') { get().id = out.cv; save(); }
        keep(out.session, out.plan, out.cv);
        await checkAccess(get());
        dialog.close();
        openPurchase({ get, save });
      }); } }, h('label', { for: 'shop-code' }, 'Kod'), h('div', { class: 'code-row' }, input, open)),
    ]).filter(Boolean),
    problem,
    h('p', { class: 'fine' }, terms('Köpvillkor'), ' och ', terms('ångra ett köp', '#angra')),
    h('div', { class: 'dialog-row' }, btn('Stäng', () => dialog.close())));
}

function codeBox(code) {
  const copy = btn('Kopiera', async () => {
    try {
      await navigator.clipboard.writeText(code);
      copy.textContent = 'Kopierad';
    } catch { /* Koden går att markera för hand. */ }
  });
  return [h('div', { class: 'code' }, h('b', {}, code), copy),
    h('p', { class: 'fine' }, 'Spara koden. Med den låser du upp köpet i en annan webbläsare.')];
}

/* ---------- Start ---------- */

/** Körs när sidan öppnas: tar hand om den som kommer tillbaka från kassan och kollar gamla köp. */
export async function startShop({ get, save, download }) {
  if (!conf.paid) return;
  const params = new URLSearchParams(location.search);
  const back = params.get('kop');
  if (back) {
    params.delete('kop');
    history.replaceState(null, '', `${location.pathname}${params.size ? `?${params}` : ''}${location.hash}`);
  }
  const { pending } = read();
  // Stängdes fliken efter betalningen finns köpet kvar i pending och hittas nästa gång.
  const session = back ?? pending?.session;
  if (back && !pending) write((s) => { s.pending = { session: back, cv: get().id, at: Date.now() }; });
  try {
    if (session) {
      const cv = pending?.cv ?? get().id;
      const result = await call('access', { session, cv });
      if (result.ok) {
        keep(session, result.plan, cv);
        await checkAccess(get());
        const dialog = openDialog(title('Tack för ditt köp'),
          h('p', {}, result.plan === 'sub' ? 'Nu kan du ladda ner så många CV:n du vill.' : `Vattenstämpeln är borta. Du kan ändra och ladda ner ditt CV till ${date(result.until)}.`),
          codeBox(result.code),
          h('div', { class: 'dialog-row' }, btn('Stäng', () => dialog.close()), btn('Ladda ner PDF', () => { dialog.close(); download(); }, 'btn btn--main')));
        return;
      }
      if (back && result.reason === 'other-cv') {
        // På mobilen kan Swish öppna en annan webbläsare än den där CV:t gjordes.
        const dialog = openDialog(title('Tack för ditt köp'), h('p', {}, 'Köpet hör till ett CV som inte är öppet här. Gå tillbaka till webbläsaren där du gjorde ditt CV och ladda om sidan, så är det upplåst.'),
          codeBox(result.code), h('div', { class: 'dialog-row' }, btn('Stäng', () => dialog.close())));
      } else if (back) {
        openDialog(title('Betalningen är inte klar än'), h('p', {}, 'Vi har inte fått bekräftat att pengarna har kommit fram. Ladda om sidan om en stund. Du behöver inte betala igen.'),
          h('div', { class: 'dialog-row' }, btn('Stäng', (ev) => ev.target.closest('dialog').close())));
      } else if (Date.now() - pending.at > 2 * 86_400_000) write((s) => { s.pending = null; });
    }
    await checkAccess(get());
  } catch (err) {
    if (!(err instanceof ShopError)) throw err;
    if (back) openDialog(title('Vi kunde inte kontrollera köpet'), h('p', {}, `${err.message} Ditt köp är sparat, så ladda om sidan om en stund.`),
      h('div', { class: 'dialog-row' }, btn('Stäng', (ev) => ev.target.closest('dialog').close())));
  }
}
