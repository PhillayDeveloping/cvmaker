// Servern: tar betalt via Stripe och lämnar ut PDF-koden till den som har betalat. Körs som en Cloudflare Worker.
// Här finns ingen databas. Stripe vet vem som har betalat, och webbläsaren sparar bara numret på köpet.
// CV:t och brevet skickas aldrig hit, bara slumpade id:n för dem.

const APP = 'meritparmen';
const DAY = 86_400;
const WITHDRAW_DAYS = 14;
const GRANT_SECONDS = 120;
const STRIPE_VERSION = '2026-09-30.endive';
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // 32 tecken, utan 0, 1, I och O som är lätta att blanda ihop

const now = () => Math.floor(Date.now() / 1000);
const noStore = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' };
const json = (body, status = 200) => Response.json(body, { status, headers: noStore });

class Fail extends Error {
  constructor(status, reason) {
    super(reason);
    Object.assign(this, { status, reason });
  }
}

/* ---------- Inställningar ---------- */

export function settings(env) {
  return {
    paid: true,
    test: !/^(sk|rk)_live_/.test(env.STRIPE_SECRET_KEY ?? ''),
    cv: Number(env.PRICE_CV) || 49,
    brev: Number(env.PRICE_BREV) || 29,
    paket: Number(env.PRICE_PAKET) || 69,
    sub: Number(env.PRICE_SUB) || 99,
    days: Number(env.CV_DAYS) || 7,
    seller: { name: env.SELLER_NAME ?? '', orgnr: env.SELLER_ORGNR ?? '', address: env.SELLER_ADDRESS ?? '', email: env.SELLER_EMAIL ?? '' },
  };
}

/* ---------- Stripe ---------- */

/** Stripe vill ha formulärdata: { a: { b: 1 }, c: ['x'] } blir a[b]=1&c[0]=x. */
export function form(data, prefix = '', out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(data)) {
    const key = prefix ? `${prefix}[${k}]` : k;
    if (v == null) continue;
    if (typeof v === 'object') form(v, key, out);
    else out.append(key, String(v));
  }
  return out;
}

async function stripe(env, method, path, data, idempotencyKey) {
  const body = data ? form(data) : null;
  const url = `${env.STRIPE_API || 'https://api.stripe.com'}/v1/${path}${body && method === 'GET' ? `?${body}` : ''}`;
  // I testläget (js/testkop.js) körs samma kod i webbläsaren mot ett låtsas-Stripe.
  const res = await (env.FETCH ?? fetch)(url, {
    method,
    headers: {
      authorization: `Bearer ${env.STRIPE_SECRET_KEY}`,
      'stripe-version': STRIPE_VERSION,
      ...(method === 'GET' ? {} : { 'content-type': 'application/x-www-form-urlencoded' }),
      ...(idempotencyKey ? { 'idempotency-key': idempotencyKey } : {}),
    },
    body: method === 'GET' ? undefined : body,
  });
  const out = await res.json();
  if (res.ok) return out;
  if (res.status === 404) throw new Fail(404, 'unknown');
  console.error('Stripe', method, path.split('/')[0], res.status, out.error?.code, out.error?.message);
  throw Object.assign(new Fail(502, 'stripe'), { code: out.error?.code });
}

/* ---------- Köpet ---------- */

const CODE = /^[2-9A-HJ-NP-Z]{12}$/;
const SESSION = /^cs_(test|live)_[A-Za-z0-9]{10,250}$/;
const ID = /^[0-9a-f-]{36}$/;
// needs: vad köpet gäller. Varje CV och brev har ett eget id och betalas för sig.
const PLANS = {
  cv: { name: 'ett CV', needs: ['cv'] },
  brev: { name: 'ett personligt brev', needs: ['brev'] },
  paket: { name: 'ett CV och ett personligt brev', needs: ['cv', 'brev'] },
  sub: { name: 'obegränsat antal CV:n och brev', needs: [] },
};
const PAGES = ['skapa', 'redigera', 'brev'];
/** Tillbaka till sidan och dokumentet som köpet startade från. */
const pageUrl = (origin, from, doc, query = '') => {
  const page = PAGES.includes(from) ? from : 'skapa';
  const id = ID.test(doc ?? '') ? `id=${doc}` : '';
  const search = [id, query].filter(Boolean).join('&');
  return `${origin}/${page}/${search ? `?${search}` : ''}${page === 'redigera' ? '' : '#klar'}`;
};

export const tidyCode = (text) => String(text ?? '').toUpperCase().replace(/[^0-9A-Z]/g, '');
const showCode = (code) => code.match(/.{4}/g).join('-');
const newCode = () => [...crypto.getRandomValues(new Uint8Array(12))].map((b) => ALPHABET[b % 32]).join('');

const getSession = (env, id) => {
  if (!SESSION.test(id ?? '')) throw new Fail(400, 'unknown');
  return stripe(env, 'GET', `checkout/sessions/${id}`, { expand: ['payment_intent.latest_charge', 'subscription'] });
};

/** Vad ger köpet rätt till just nu? doc: id för det CV eller brev som ska öppnas. */
export function judge(session, doc, conf, time = now()) {
  const { app, plan, code } = session.metadata ?? {};
  if (app !== APP) return { ok: false, reason: 'unknown' };
  if (session.status === 'expired') return { ok: false, reason: 'unknown' };
  if (session.status !== 'complete' || session.payment_status !== 'paid') return { ok: false, reason: 'unpaid' };
  const { cv, brev } = session.metadata;
  const base = { plan, code: showCode(code), ...(cv && { cv }), ...(brev && { brev }) };
  if (plan === 'sub') {
    const s = session.subscription;
    // past_due: kortet nekades vid en förnyelse och Stripe försöker igen. Stäng inte ute någon under tiden.
    if (!['active', 'trialing', 'past_due'].includes(s?.status)) return { ...base, ok: false, reason: 'ended' };
    return { ...base, ok: true, until: s.items.data[0].current_period_end, ending: Boolean(s.cancel_at_period_end || s.cancel_at) };
  }
  const charge = session.payment_intent?.latest_charge;
  if (session.payment_intent?.status !== 'succeeded' || !charge || charge.refunded || charge.disputed) return { ...base, ok: false, reason: 'ended' };
  const until = charge.created + conf.days * DAY;
  if (time > until) return { ...base, ok: false, reason: 'ended' };
  if (!doc || ![cv, brev].includes(doc)) return { ...base, ok: false, reason: 'other-doc' };
  return { ...base, ok: true, until };
}

async function checkout(env, conf, origin, { plan, from, doc, consent, ...ids }) {
  const what = Object.hasOwn(PLANS, plan ?? '') ? PLANS[plan] : null;
  if (!what || what.needs.some((type) => !ID.test(ids[type] ?? ''))) throw new Fail(400, 'bad-request');
  if (plan !== 'sub' && consent !== true) throw new Fail(400, 'consent');
  // Lagen kräver att köparen får veta vem som säljer. Ta inte emot riktiga pengar förrän det är ifyllt.
  if (!env.STRIPE_SECRET_KEY || (!conf.test && Object.values(conf.seller).some((v) => !v))) {
    console.error('STRIPE_SECRET_KEY eller någon av SELLER_-uppgifterna saknas');
    throw new Fail(503, 'not-configured');
  }
  const sub = plan === 'sub';
  const code = newCode();
  const metadata = { app: APP, plan, code, ...Object.fromEntries(what.needs.map((type) => [type, ids[type]])), ...(sub ? {} : { samtycke: new Date().toISOString() }) };
  const session = await stripe(env, 'POST', 'checkout/sessions', {
    mode: sub ? 'subscription' : 'payment',
    locale: 'sv',
    line_items: [{
      quantity: 1,
      price_data: {
        currency: 'sek',
        unit_amount: Math.round(conf[plan] * 100),
        tax_behavior: 'inclusive',
        // Namnet hamnar på kvittot, och därmed koden.
        product_data: { name: `Meritpärmen, ${what.name}. Din kod: ${showCode(code)}` },
        ...(sub ? { recurring: { interval: 'month' } } : {}),
      },
    }],
    success_url: pageUrl(origin, from, doc, 'kop={CHECKOUT_SESSION_ID}'),
    cancel_url: pageUrl(origin, from, doc),
    metadata,
    ...(sub ? { subscription_data: { metadata } } : { payment_intent_data: { metadata } }),
  });
  return { url: session.url, session: session.id };
}

async function access(env, conf, { session: id, doc, download }) {
  const session = await getSession(env, id);
  const result = judge(session, doc, conf);
  if (!result.ok || !download) return result;
  // Ångerrätten på ett enstaka köp upphör när PDF:en hämtas, så det behöver synas på köpet.
  if (result.plan !== 'sub' && !session.payment_intent.metadata.hamtad) {
    await stripe(env, 'POST', `payment_intents/${session.payment_intent.id}`, { metadata: { hamtad: new Date().toISOString() } });
  }
  return { ...result, grant: await makeGrant(env) };
}

/** Koden står på kvittot och öppnar köpet i en annan webbläsare. */
async function findByCode(env, text) {
  const code = tidyCode(text);
  if (!CODE.test(code)) throw new Fail(404, 'unknown');
  const query = `metadata['app']:'${APP}' AND metadata['code']:'${code}'`;
  const [subs, payments] = await Promise.all(['subscriptions', 'payment_intents'].map((kind) => stripe(env, 'GET', `${kind}/search`, { query, limit: 1 })));
  const filter = subs.data[0] ? { subscription: subs.data[0].id } : payments.data[0] ? { payment_intent: payments.data[0].id } : null;
  const session = filter && (await stripe(env, 'GET', 'checkout/sessions', { ...filter, limit: 1 })).data[0];
  if (!session) throw new Fail(404, 'unknown');
  return session.id;
}

async function restore(env, conf, { code }) {
  const id = await findByCode(env, code);
  const session = await getSession(env, id);
  const { cv, brev } = session.metadata;
  return { ...judge(session, cv ?? brev, conf), session: id };
}

/** Stripes egen sida för att byta kort, se kvitton och säga upp. */
async function portal(env, origin, { session: id, from, doc }) {
  const session = await getSession(env, id);
  if (session.metadata?.app !== APP || !session.subscription) throw new Fail(400, 'unknown');
  const list = await stripe(env, 'GET', 'billing_portal/configurations', { active: true, limit: 100 });
  const configuration = list.data.find((c) => c.metadata?.app === APP) ?? await stripe(env, 'POST', 'billing_portal/configurations', {
    metadata: { app: APP },
    features: {
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      subscription_cancel: { enabled: true, mode: 'at_period_end' },
    },
  });
  const { url } = await stripe(env, 'POST', 'billing_portal/sessions', {
    customer: session.customer, configuration: configuration.id, locale: 'sv', return_url: pageUrl(origin, from, doc),
  });
  return { url };
}

/** Ångerfunktionen (2 kap. 10 a § distansavtalslagen): hela beloppet tillbaka inom 14 dagar. */
async function withdraw(env, { code, name, confirm }) {
  const who = String(name ?? '').trim().slice(0, 200);
  if (!who) throw new Fail(400, 'name');
  const session = await getSession(env, await findByCode(env, code));
  const { plan } = session.metadata;
  const sub = session.subscription;
  const bought = sub?.start_date ?? session.payment_intent?.latest_charge?.created ?? session.created;
  // Dagen för köpet räknas inte med, därav en extra dag.
  if (now() > bought + (WITHDRAW_DAYS + 1) * DAY) return { ok: false, reason: 'too-late' };
  if (plan !== 'sub' && session.payment_intent?.metadata.hamtad) return { ok: false, reason: 'delivered' };
  const what = { plan, code: showCode(session.metadata.code), amount: session.amount_total / 100, bought };
  if (!confirm) return { ok: true, ...what };

  const at = new Date().toISOString();
  let payment = session.payment_intent?.id;
  if (plan === 'sub') {
    const full = await stripe(env, 'GET', `subscriptions/${sub.id}`, { expand: ['latest_invoice.payments'] });
    payment = full.latest_invoice?.payments?.data.find((p) => p.status === 'paid')?.payment.payment_intent;
  }
  if (!payment) throw new Fail(502, 'stripe');
  try {
    await stripe(env, 'POST', 'refunds', { payment_intent: payment, reason: 'requested_by_customer', metadata: { app: APP, angrat: at, namn: who } }, `angra-${payment}`);
  } catch (err) {
    if (err.code !== 'charge_already_refunded') throw err;
  }
  if (plan === 'sub' && sub.status !== 'canceled') await stripe(env, 'DELETE', `subscriptions/${sub.id}`);
  return { ok: true, done: true, at, name: who, ...what };
}

/* ---------- Tillfällig nyckel till PDF-koden ---------- */

async function sign(env, text) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(`${APP}:${env.STRIPE_SECRET_KEY}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const bytes = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(text)));
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}
export async function makeGrant(env, time = now()) {
  const until = String(time + GRANT_SECONDS);
  return `${until}.${await sign(env, until)}`;
}
export async function checkGrant(env, grant, time = now()) {
  const [until, sig] = String(grant ?? '').split('.');
  if (!env.STRIPE_SECRET_KEY || !/^\d+$/.test(until) || Number(until) < time || sig?.length !== 64) return false;
  const right = await sign(env, until);
  let diff = 0;
  for (let i = 0; i < 64; i += 1) diff |= right.charCodeAt(i) ^ sig.charCodeAt(i);
  return diff === 0;
}

/* ---------- Adresser ---------- */

const ROUTES = {
  '/api/checkout': (env, conf, origin, body) => checkout(env, conf, origin, body),
  '/api/access': (env, conf, origin, body) => access(env, conf, body),
  '/api/restore': (env, conf, origin, body) => restore(env, conf, body),
  '/api/portal': (env, conf, origin, body) => portal(env, origin, body),
  '/api/withdraw': (env, conf, origin, body) => withdraw(env, body),
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const conf = settings(env);

    if (url.pathname === '/js/mode.js') {
      const code = `window.MERIT = ${JSON.stringify(conf).replace(/</g, '\\u003c')};\ndocument.documentElement.classList.add('paid');\n`;
      return new Response(code, { headers: { ...noStore, 'content-type': 'text/javascript; charset=utf-8' } });
    }
    if (url.pathname.startsWith('/server/')) {
      if (url.pathname !== '/server/pdf.js' || !(await checkGrant(env, url.searchParams.get('g')))) return new Response('Inte tillåtet', { status: 403, headers: noStore });
      const file = await env.ASSETS.fetch(new URL('/server/pdf.js', url));
      return new Response(file.body, { headers: { ...noStore, 'content-type': 'text/javascript; charset=utf-8' } });
    }

    const route = Object.hasOwn(ROUTES, url.pathname) ? ROUTES[url.pathname] : null;
    if (!route) return url.pathname.startsWith('/api/') ? json({ ok: false, reason: 'unknown' }, 404) : env.ASSETS.fetch(request);
    if (request.method !== 'POST') return json({ ok: false, reason: 'method' }, 405);
    try {
      if (env.LIMIT && !(await env.LIMIT.limit({ key: request.headers.get('cf-connecting-ip') ?? 'okänd' })).success) throw new Fail(429, 'slow-down');
      const body = await request.json().catch(() => null);
      if (!body || typeof body !== 'object') throw new Fail(400, 'bad-request');
      if (!env.STRIPE_SECRET_KEY) throw new Fail(503, 'not-configured');
      return json(await route(env, conf, url.origin, body));
    } catch (err) {
      if (!(err instanceof Fail)) console.error(err);
      return json({ ok: false, reason: err.reason ?? 'error' }, err.status ?? 500);
    }
  },
};
