// Köp i webbläsaren: håller reda på vad som är betalt, visar kassan och hämtar PDF-koden.
// I gratisläge (js/mode.js) är allt upplåst och inget här anropar någon server.
import { addressOf, ask, h, pointTo } from './app.js';
import { docName, isEmpty, isLetter } from './model.js';
import { TYPES, changeId, get as getDoc, has, list } from './library.js';
import { PLANS, conf, isPaidMode } from './prices.js';

const KEY = conf.demo ? 'meritparmen.testkop.kop' : 'meritparmen.kop';
const from = ['redigera', 'brev'].find((p) => location.pathname.includes(`/${p}/`)) ?? 'skapa';
// Ord som skiljer mellan CV och brev.
const words = (doc) => (isLetter(doc) ? { a: 'ett brev', your: 'ditt brev', it: 'Det här brevet är köpt' } : { a: 'ett CV', your: 'ditt CV', it: 'Det här CV:t är köpt' });

/* ---------- Det som sparas i webbläsaren ---------- */

// sub och cvs: numret på köpet hos Stripe, i cvs per CV och brev. pending: betalning som har påbörjats men inte bekräftats.
// slots: id:n som är betalda men inte använda än, till exempel brevet i ett paket som ska skrivas senare.
const blank = () => ({ sub: '', cvs: {}, slots: [], pending: null });
function read() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    return { ...blank(), ...raw, cvs: { ...raw?.cvs }, slots: [...(raw?.slots ?? [])] };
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
/** Sparar ett köp. result är svaret från servern, med id för det som köpet gäller. */
const keep = (session, result) => write((s) => {
  if (result.plan === 'sub') s.sub = session;
  else for (const type of TYPES) {
    const id = result[type];
    if (!id) continue;
    s.cvs[id] = session;
    if (!has(id) && !s.slots.some((x) => x.id === id)) s.slots.push({ type, id });
  }
  if (s.pending?.session === session) s.pending = null;
});

/** Id för ett nytt CV eller brev. Finns det ett som redan är betalt används det. */
const freeSlot = (type) => (conf.paid ? read().slots.find((x) => x.type === type && !has(x.id)) : undefined);
export const newId = (type) => freeSlot(type)?.id ?? crypto.randomUUID();
export const useSlot = (id) => { if (conf.paid && read().slots.some((x) => x.id === id)) write((s) => { s.slots = s.slots.filter((x) => x.id !== id); }); };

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

const answers = new Map(); // Senaste svaret från servern för varje CV och brev. Nyckeln 'sub' är abonnemanget.
const listeners = [];

const answerFor = (doc) => (answers.get('sub')?.ok ? answers.get('sub') : answers.get(doc.id) ?? { ok: false });
export const isLocked = (doc) => conf.paid && !answerFor(doc).ok;
export const onAccess = (f) => listeners.push(f);
export const accessOf = answerFor;

/** Frågar servern om det finns ett köp som gäller doc. download ger också nyckeln till PDF-koden. */
export async function checkAccess(doc, download = false) {
  if (!conf.paid) return { ok: true };
  const was = isLocked(doc);
  const { sub, cvs } = read();
  let result = { ok: false };
  for (const [key, session] of [['sub', sub], [doc.id, cvs[doc.id]]]) {
    if (!session) {
      answers.delete(key);
      continue;
    }
    const now = await call('access', { session, doc: doc.id, download });
    answers.set(key, { ...now, session });
    if (now.ok || !result.reason) result = { ...now, session };
    if (now.ok) break;
  }
  if (was !== isLocked(doc)) for (const f of listeners) f();
  return result;
}

/** Finns det ett betalt CV eller brev som inte är använt än? Då kan det här få ta den platsen. */
export async function claimSlot({ get, save }) {
  const doc = get();
  const slot = freeSlot(doc.type);
  if (!slot) return false;
  if (!(await checkAccess({ id: slot.id })).ok) {
    useSlot(slot.id); // Köpet gäller inte längre.
    return false;
  }
  const letter = isLetter(doc);
  if (!(await ask(letter ? 'Använd brevet du har betalat?' : 'Använd CV:t du har betalat?', `Du har köpt ${words(doc).a} som du inte har använt än. Vill du använda köpet till ”${docName(doc)}”?`, 'Använd köpet'))) return false;
  take(doc, slot.id);
  save();
  return true;
}
/** Ger doc det id som köpet gäller. */
function take(doc, id) {
  changeId(doc, id);
  useSlot(id);
  pointTo(doc);
}

let pdfModule; // Hämtas en gång per sidvisning
export async function loadPdf(doc) {
  const result = await checkAccess(doc, true);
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

/** De som kan ingå i ett paket med doc: av andra typen och inte redan betalda. Den som hör ihop med doc först. */
async function partnersOf(doc) {
  const { cvs } = read();
  const belongs = (x) => (isLetter(doc) ? x.id === doc.cv : x.cv === doc.id);
  const out = [];
  for (const x of list(isLetter(doc) ? 'cv' : 'brev')) if (!cvs[x.id] || !(await checkAccess(x)).ok) out.push(x);
  return out.sort((a, b) => belongs(b) - belongs(a)).map((x) => ({ id: x.id, name: docName(x), belongs: belongs(x) }));
}

export async function openShop({ get, save, reason }) {
  const doc = get();
  const { type } = doc;
  const other = isLetter(doc) ? 'cv' : 'brev';
  const partners = await partnersOf(doc);
  const plans = [type, 'paket', 'sub'];
  let plan = type;
  const problem = h('p', { class: 'problem', role: 'alert', hidden: true });
  const consent = h('input', { type: 'checkbox', id: 'shop-consent' });
  const consentText = h('span', {});
  const consentRow = h('label', { class: 'consent' }, consent, consentText);
  const subNote = h('p', { class: 'fine' }, 'Dras varje månad tills du säger upp. Du har 14 dagars ångerrätt och får då tillbaka hela beloppet.');
  // Tomt värde: ett nytt som skrivs efter köpet.
  const partner = h('select', { id: 'shop-partner' }, partners.map((x) => h('option', { value: x.id }, x.name)),
    h('option', { value: '' }, isLetter(doc) ? 'Ett nytt CV som jag gör sedan' : 'Ett nytt brev som jag skriver sedan'));
  partner.value = partners[0]?.belongs ? partners[0].id : '';
  const partnerRow = h('div', { class: 'partner' }, partners.length
    ? [h('label', { for: 'shop-partner' }, isLetter(doc) ? 'Vilket CV ska ingå?' : 'Vilket brev ska ingå?'), partner]
    : h('p', { class: 'fine' }, isLetter(doc) ? 'Du gör ditt CV när du har betalat. Det är upplåst från början.' : 'Du skriver brevet när du har betalat. Det är upplåst från början.'));
  const buy = btn('', () => busy(buy, problem, async () => {
    if (plan !== 'sub' && !consent.checked) throw new ShopError('Kryssa i rutan om ångerrätten först.');
    save();
    const ids = { [type]: doc.id, [other]: partner.value || crypto.randomUUID() };
    const out = await call('checkout', { plan, ...ids, doc: doc.id, from, consent: consent.checked });
    if (!out.url) throw new ShopError('Något gick fel hos oss. Försök igen om en stund.');
    write((s) => { s.pending = { session: out.session, plan, cv: doc.id, at: Date.now() }; });
    location.href = out.url;
    await new Promise((r) => { setTimeout(r, 4000); }); // Knappen ska inte gå att trycka på medan Stripe laddas.
  }), 'btn btn--main');
  const draw = () => {
    buy.textContent = PLANS[plan].buy;
    consentText.textContent = plan === 'paket'
      ? 'Jag vill ha CV:t och brevet direkt och förstår att ångerrätten för hela köpet upphör när jag laddar ner den första PDF:en.'
      : `Jag vill ha ${words(doc).your} direkt och förstår att ångerrätten upphör när jag laddar ner PDF:en.`;
    consentRow.hidden = plan === 'sub';
    subNote.hidden = plan !== 'sub';
    partnerRow.hidden = plan !== 'paket';
    problem.hidden = true;
  };
  const dialog = openDialog(
    title(`Ladda ner ${words(doc).your}`),
    h('p', {}, reason ?? 'Du får en ren PDF utan vattenstämpel, med text som går att markera och söka i.'),
    h('fieldset', { class: 'plans' }, h('legend', { class: 'sr' }, 'Välj hur du vill betala'),
      plans.map((id) => h('label', { class: 'plan' },
        h('input', { type: 'radio', name: 'plan', value: id, checked: id === plan, onchange: () => { plan = id; draw(); } }),
        h('span', {}, h('b', {}, id === type ? (isLetter(doc) ? 'Det här brevet' : 'Det här CV:t') : PLANS[id].name), PLANS[id].save && h('span', { class: 'save' }, PLANS[id].save), h('small', {}, PLANS[id].add?.[type] ?? PLANS[id].info)), h('strong', {}, PLANS[id].price)))),
    partnerRow, consentRow, subNote, problem,
    h('div', { class: 'dialog-row' }, btn('Avbryt', () => dialog.close()), buy),
    h('p', { class: 'fine' }, `Priserna är inklusive moms. Du betalar hos Stripe. ${isLetter(doc) ? 'Ditt brev' : 'Ditt CV'} skickas varken dit eller till oss. Köpet följer våra `, terms('köpvillkor'), '. ',
      h('button', { type: 'button', class: 'as-link', onclick: () => { dialog.close(); openPurchase({ get, save }); } }, 'Har du redan köpt?')),
    conf.demo && h('p', { class: 'fine test' }, 'Testläge: nästa sida är en låtsaskassa. Inga pengar dras.'),
    conf.test && !conf.demo && h('p', { class: 'fine test' }, 'Testläge: inga riktiga pengar dras. Betala med kortnummer 4242 4242 4242 4242, valfritt framtida datum och valfri kod.'));
  draw();
}

/** ”Mitt köp” i Arkiv: status, koden från kvittot och abonnemanget. */
export function openPurchase({ get, save }) {
  const problem = h('p', { class: 'problem', role: 'alert', hidden: true });
  const { ok, plan, code, until, ending, session } = isLocked(get()) ? {} : answerFor(get());
  const input = h('input', { id: 'shop-code', type: 'text', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', placeholder: 'XXXX-XXXX-XXXX' });
  const open = h('button', { class: 'btn btn--main' }, 'Lås upp');
  const manage = btn('Hantera abonnemanget', () => busy(manage, problem, async () => {
    const out = await call('portal', { session, from, doc: get().id });
    if (!out.url) throw new ShopError('Abonnemanget gick inte att öppna. Försök igen om en stund.');
    location.href = out.url;
  }));
  const state = ok && [
    h('p', {}, plan === 'sub'
      ? `Du har ett abonnemang med obegränsat antal CV:n och brev. ${ending ? `Det är uppsagt och gäller till ${date(until)}.` : `Det förnyas ${date(until)}.`}`
      : `${words(get()).it}. Du kan ändra och ladda ner det till ${date(until)}.${plan === 'paket' ? ' Köpet är ett paket med ett CV och ett brev.' : ''}`),
    codeBox(code),
    plan === 'sub' && h('div', { class: 'dialog-row' }, manage),
  ];
  const dialog = openDialog(
    title('Mitt köp'),
    ...(state || [
      h('p', {}, 'Har du köpt i en annan webbläsare? Skriv koden från kvittot så låses köpet upp här. Gäller koden ett enstaka CV eller brev låser den upp det som är öppet nu.'),
      h('form', { class: 'code-form', onsubmit: (ev) => { ev.preventDefault(); busy(open, problem, async () => {
        const out = await call('restore', { code: input.value });
        if (!out.ok) throw new ShopError(out.reason === 'ended' ? 'Köpet med den koden gäller inte längre.' : 'Vi hittar inget köp med den koden. Är köpet alldeles nytt kan det ta någon minut.');
        const doc = get();
        const id = out[doc.type]; // Id för det CV eller brev som köpet gäller, om det gäller den här typen
        const owner = id && getDoc(doc.type, id);
        keep(out.session, out);
        if (id && !owner && !isEmpty(doc)) take(doc, id);
        save();
        await checkAccess(doc);
        if (isLocked(doc)) {
          throw new ShopError(owner ? `Koden hör till ”${docName(owner)}”, som ligger i din pärm. Öppna det där.`
            : id ? 'Köpet är upplåst och gäller nästa CV eller brev som du laddar ner.'
              : `Koden gäller ${isLetter(doc) ? 'ett CV' : 'ett brev'}. Köpet är upplåst här, så gå till ${isLetter(doc) ? 'ditt CV' : 'ditt brev'} och ladda ner det.`);
        }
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

/** Knappen till den andra halvan av ett paket. */
function partnerLink(doc, result) {
  const type = isLetter(doc) ? 'cv' : 'brev';
  const there = getDoc(type, result[type]);
  const href = there ? addressOf(there) : type === 'cv' ? `../skapa/index.html?ny&brev=${doc.id}` : `../brev/index.html?ny&cv=${doc.id}`;
  return h('a', { class: 'btn btn--line', href }, type === 'cv' ? (there ? 'Öppna CV:t' : 'Gör ditt CV') : there ? 'Öppna brevet' : 'Skriv brevet');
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
  if (back && pending?.session !== back) write((s) => { s.pending = { session: back, cv: get().id, at: Date.now() }; });
  try {
    if (session) {
      const result = await call('access', { session, doc: pending?.session === session ? pending.cv : get().id });
      const here = !back || result.plan === 'sub' || TYPES.some((type) => result[type] && getDoc(type, result[type]));
      if (result.ok && here) {
        keep(session, result);
        await checkAccess(get());
        const mine = !isLocked(get());
        const partner = result.plan === 'paket' && partnerLink(get(), result);
        const dialog = openDialog(title('Tack för ditt köp'),
          h('p', {}, result.plan === 'sub' ? 'Nu kan du ladda ner så många CV:n och brev du vill.' : `Vattenstämpeln är borta. Du kan ändra och ladda ner ${result.plan === 'paket' ? 'ditt CV och ditt brev' : result.plan === 'brev' ? 'ditt brev' : 'ditt CV'} till ${date(result.until)}.`),
          codeBox(result.code),
          h('div', { class: 'dialog-row' }, btn('Stäng', () => dialog.close()), partner, mine && btn('Ladda ner PDF', () => { dialog.close(); download(); }, 'btn btn--main')));
        return;
      }
      if (back && (result.ok || result.reason === 'other-doc')) {
        // På mobilen kan Swish öppna en annan webbläsare än den där CV:t gjordes.
        write((s) => { s.pending = null; });
        const dialog = openDialog(title('Tack för ditt köp'), h('p', {}, 'Köpet hör till något som inte finns i den här webbläsaren. Gå tillbaka till webbläsaren där du gjorde det och ladda om sidan, så är det upplåst.'),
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
