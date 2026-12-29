// Testläget: kör den riktiga servern (server/worker.js) i webbläsaren mot ett låtsas-Stripe som sparas i localStorage.
import worker from '../server/worker.js';

const KEY = 'meritparmen.testkop.stripe';
const MONTH = 30 * 86_400;
const now = () => Math.floor(Date.now() / 1000);
const id = (prefix) => `${prefix}_${crypto.randomUUID().replaceAll('-', '')}`;

function read() {
  try {
    return { sessions: {}, payments: {}, subs: {}, ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return { sessions: {}, payments: {}, subs: {} };
  }
}
function change(f) {
  const db = read();
  const out = f(db);
  localStorage.setItem(KEY, JSON.stringify(db));
  return out;
}
const page = (query) => new URL(`../testkop/index.html?testkop&${query}`, import.meta.url).href;

// Servern kör på roten, men testsajten kan ligga i en undermapp. /brev/?id=1#klar blir ../brev/index.html?id=1#klar.
const local = (address) => { const { pathname, search, hash } = new URL(address); return `..${pathname}index.html${search}${hash}`; };

/** a[b]=1 blir { a: { b: '1' } }. */
function parse(params) {
  const out = {};
  for (const [name, value] of params) {
    const keys = name.replaceAll(']', '').split('[');
    const last = keys.pop();
    keys.reduce((o, k) => (o[k] ??= {}), out)[last] = value;
  }
  return out;
}

function answer(db, call, data) {
  const [kind, key] = call.split(' ')[1].split('/').slice(-2);
  if (call === 'POST checkout/sessions') {
    const item = data.line_items[0].price_data;
    const s = {
      id: id('cs_test'), mode: data.mode, status: 'open', payment_status: 'unpaid', created: now(), metadata: data.metadata,
      amount_total: Number(item.unit_amount), name: item.product_data.name, back: local(data.cancel_url),
    };
    s.url = page(`kassa=${s.id}`);
    db.sessions[s.id] = s;
    return s;
  }
  if (call === 'GET checkout/sessions') return { data: Object.values(db.sessions).filter((s) => (data.subscription ? s.subscription === data.subscription : s.payment_intent === data.payment_intent)) };
  if (key === 'search') return { data: Object.values(kind === 'subscriptions' ? db.subs : db.payments).filter((x) => data.query.includes(`'${x.metadata.code}'`)) };
  if (call.startsWith('GET checkout/sessions/')) {
    const s = db.sessions[key];
    return s && { ...s, payment_intent: db.payments[s.payment_intent] ?? null, subscription: db.subs[s.subscription] ?? null };
  }
  if (kind === 'payment_intents') return Object.assign(db.payments[key].metadata, data.metadata);
  if (kind === 'subscriptions') {
    const sub = db.subs[key];
    if (call.startsWith('DELETE')) sub.status = 'canceled';
    return { ...sub, latest_invoice: { payments: { data: [{ status: 'paid', payment: { payment_intent: sub.payment } }] } } };
  }
  if (call === 'POST refunds') return (db.payments[data.payment_intent].latest_charge.refunded = true) && {};
  if (call === 'GET billing_portal/configurations') return { data: [{ id: 'bpc_test', metadata: { app: 'meritparmen' } }] };
  if (call === 'POST billing_portal/sessions') return { url: page(`abonnemang=${data.customer}&tillbaka=${encodeURIComponent(local(data.return_url))}`) };
  return null;
}

async function pretendStripe(address, { method, body }) {
  const url = new URL(address);
  const call = `${method} ${url.pathname.replace('/v1/', '')}`;
  const out = change((db) => answer(db, call, parse(body ?? url.searchParams)));
  return out ? Response.json(out) : Response.json({ error: { code: 'resource_missing' } }, { status: 404 });
}

export const serve = (path, init) => worker.fetch(new Request(`${location.origin}/api/${path}`, init), { STRIPE_SECRET_KEY: 'sk_test_testlage', FETCH: pretendStripe });

/* ---------- Det som låtsaskassan behöver ---------- */

export const getOrder = (key) => read().sessions[key];
export const getSub = (key) => read().subs[key];
export const cancelSub = (key) => change((db) => { db.subs[key].cancel_at_period_end = true; });
export const pay = (key) => change((db) => {
  const s = db.sessions[key];
  if (s.status === 'complete') return;
  const payment = { id: id('pi'), status: 'succeeded', metadata: s.mode === 'payment' ? { ...s.metadata } : {}, latest_charge: { created: now(), refunded: false, disputed: false } };
  db.payments[payment.id] = payment;
  Object.assign(s, { status: 'complete', payment_status: 'paid' });
  if (s.mode === 'payment') s.payment_intent = payment.id;
  else {
    const sub = { id: id('sub'), status: 'active', start_date: now(), cancel_at_period_end: false, metadata: s.metadata, items: { data: [{ current_period_end: now() + MONTH }] }, payment: payment.id };
    db.subs[sub.id] = sub;
    s.subscription = sub.id;
    s.customer = sub.id;
  }
});
