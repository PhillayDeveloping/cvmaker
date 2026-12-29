import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { checkGrant, form, judge, makeGrant, settings, tidyCode } from '../server/worker.js';
import { emptyCv, isEmpty, normalize } from '../js/model.js';

const CV = '11111111-2222-4333-8444-555555555555';
const OTHER = '99999999-2222-4333-8444-555555555555';
const LETTER = '77777777-2222-4333-8444-555555555555';
const T = 1_800_000_000;
const conf = settings({ CV_DAYS: '7' });
const env = { STRIPE_SECRET_KEY: 'sk_test_x', ASSETS: { fetch: async () => new Response('export const x = 1;') } };

const single = (change = {}) => ({
  id: 'cs_test_1234567890', status: 'complete', payment_status: 'paid', amount_total: 4900, created: T,
  metadata: { app: 'meritparmen', plan: 'cv', cv: CV, code: 'ABCDEFGHJKLM' },
  payment_intent: { id: 'pi_1', status: 'succeeded', metadata: {}, latest_charge: { created: T, refunded: false, disputed: false } }, ...change,
});
const monthly = (change = {}) => ({
  ...single(), payment_intent: null, metadata: { app: 'meritparmen', plan: 'sub', code: 'ABCDEFGHJKLM' },
  subscription: { id: 'sub_1', status: 'active', start_date: T, items: { data: [{ current_period_end: T + 30 * 86400 }] }, ...change },
});

/** Kör anropet mot servern med ett påhittat Stripe. */
async function post(path, body, replies = {}, e = env) {
  const calls = [];
  const real = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const call = `${init.method} ${String(url).split('/v1/')[1].split('?')[0]}`;
    calls.push([call, init.body?.toString() ?? String(url)]);
    return Object.hasOwn(replies, call) ? Response.json(replies[call]) : Response.json({ error: {} }, { status: 404 });
  };
  try {
    const res = await worker.fetch(new Request(`https://cv.example${path}`, { method: 'POST', body: JSON.stringify(body) }), e);
    return { status: res.status, body: await res.json(), calls };
  } finally {
    globalThis.fetch = real;
  }
}

test('ett köp gäller bara sitt CV och bara så länge det är tänkt', () => {
  assert.equal(judge(single(), CV, conf, T + 1).ok, true);
  assert.equal(judge(single(), OTHER, conf, T + 1).reason, 'other-doc');
  assert.equal(judge(single(), CV, conf, T + 8 * 86400).reason, 'ended');
  assert.equal(judge(single({ payment_status: 'unpaid' }), CV, conf, T).reason, 'unpaid');
  assert.equal(judge(single({ status: 'open', payment_status: 'unpaid' }), CV, conf, T).ok, false);
  assert.equal(judge(single({ metadata: {} }), CV, conf, T).reason, 'unknown');
  const refunded = single();
  refunded.payment_intent.latest_charge.refunded = true;
  assert.equal(judge(refunded, CV, conf, T).reason, 'ended');
});

test('ett abonnemang gäller alla CV:n tills det tar slut', () => {
  assert.equal(judge(monthly(), OTHER, conf, T).ok, true);
  assert.equal(judge(monthly({ status: 'past_due' }), OTHER, conf, T).ok, true);
  assert.equal(judge(monthly({ status: 'canceled' }), OTHER, conf, T).ok, false);
  assert.equal(judge(monthly({ status: 'unpaid' }), OTHER, conf, T).ok, false);
  assert.equal(judge(monthly({ cancel_at_period_end: true }), OTHER, conf, T).ending, true);
});

test('PDF-koden lämnas bara ut med en färsk och äkta nyckel', async () => {
  const get = (q) => worker.fetch(new Request(`https://cv.example/server/pdf.js${q}`), env);
  const grant = await makeGrant(env);
  assert.equal((await get('')).status, 403);
  assert.equal((await get(`?g=${grant}`)).status, 200);
  assert.equal((await get(`?g=${Number(grant.split('.')[0]) + 999}.${grant.split('.')[1]}`)).status, 403);
  assert.equal(await checkGrant(env, await makeGrant(env, T), T + 121), false);
  assert.equal(await checkGrant({ STRIPE_SECRET_KEY: 'annan' }, grant), false);
  assert.equal(await checkGrant({}, await makeGrant({})), false);
  assert.equal((await worker.fetch(new Request('https://cv.example/server/worker.js'), env)).status, 403);
});

test('nyckeln följer bara med när köpet gäller', async () => {
  const now = Math.floor(Date.now() / 1000);
  const fresh = single();
  fresh.payment_intent.latest_charge.created = now;
  const replies = { 'GET checkout/sessions/cs_test_1234567890': fresh, 'POST payment_intents/pi_1': {} };
  const good = await post('/api/access', { session: fresh.id, doc: CV, download: true }, replies);
  assert.ok(await checkGrant(env, good.body.grant));
  assert.match(good.calls[1][1], /metadata%5Bhamtad%5D/);
  assert.equal((await post('/api/access', { session: fresh.id, doc: CV }, replies)).body.grant, undefined);
  assert.equal((await post('/api/access', { session: fresh.id, doc: OTHER, download: true }, replies)).body.grant, undefined);
  const forged = await post('/api/access', { session: '../customers', doc: CV }, replies);
  assert.deepEqual([forged.status, forged.calls.length], [400, 0]);
});

test('kassan tar priset från servern och kräver samtycke', async () => {
  const replies = { 'POST checkout/sessions': { id: 'cs_test_1234567890', url: 'https://checkout.stripe.com/x' } };
  const buy = { plan: 'cv', cv: CV, doc: CV, from: 'skapa', consent: true, price: 1 };
  const out = await post('/api/checkout', buy, replies, { ...env, PRICE_CV: '49' });
  const sent = new URLSearchParams(out.calls[0][1]);
  assert.equal(sent.get('line_items[0][price_data][unit_amount]'), '4900');
  assert.equal(sent.get('payment_intent_data[metadata][cv]'), CV);
  assert.equal(sent.get('success_url'), `https://cv.example/skapa/?id=${CV}&kop={CHECKOUT_SESSION_ID}#klar`);
  assert.equal((await post('/api/checkout', { ...buy, consent: false }, replies)).body.reason, 'consent');
  assert.equal((await post('/api/checkout', { ...buy, cv: 'x' }, replies)).status, 400);
  const live = { ...env, STRIPE_SECRET_KEY: 'sk_live_x' };
  assert.equal((await post('/api/checkout', buy, replies, live)).status, 503);
  const seller = { SELLER_NAME: 'a', SELLER_ORGNR: 'b', SELLER_ADDRESS: 'c', SELLER_EMAIL: 'd' };
  assert.equal((await post('/api/checkout', buy, replies, { ...live, ...seller })).status, 200);
});

test('ett paket gäller sitt CV och sitt brev, men inga andra', async () => {
  const bundle = single({ metadata: { app: 'meritparmen', plan: 'paket', cv: CV, brev: LETTER, code: 'ABCDEFGHJKLM' } });
  assert.equal(judge(bundle, CV, conf, T).ok, true);
  assert.equal(judge(bundle, LETTER, conf, T).ok, true);
  assert.equal(judge(bundle, OTHER, conf, T).reason, 'other-doc');
  assert.equal(judge(single(), LETTER, conf, T).reason, 'other-doc');
  // Utan id får ett köp utan brev inte matcha ”inget brev”.
  assert.equal(judge(single(), undefined, conf, T).ok, false);
  const { cv, brev } = judge(bundle, OTHER, conf, T);
  assert.deepEqual([cv, brev], [CV, LETTER]);
});

test('kassan för brev och paket', async () => {
  const replies = { 'POST checkout/sessions': { id: 'cs_test_1234567890', url: 'https://checkout.stripe.com/x' } };
  const buy = (body) => post('/api/checkout', { from: 'brev', doc: LETTER, consent: true, ...body }, replies);
  const sent = async (body) => new URLSearchParams((await buy(body)).calls[0][1]);
  const letter = await sent({ plan: 'brev', brev: LETTER, cv: CV });
  assert.equal(letter.get('line_items[0][price_data][unit_amount]'), '2900');
  assert.equal(letter.get('metadata[cv]'), null); // Bara det som är köpt hamnar på köpet
  assert.equal(letter.get('cancel_url'), `https://cv.example/brev/?id=${LETTER}#klar`);
  const both = await sent({ plan: 'paket', brev: LETTER, cv: CV });
  assert.equal(both.get('line_items[0][price_data][unit_amount]'), '5900');
  assert.deepEqual([both.get('metadata[cv]'), both.get('metadata[brev]')], [CV, LETTER]);
  assert.equal((await buy({ plan: 'paket', cv: CV })).status, 400);
  assert.equal((await buy({ plan: 'paket', cv: CV, brev: LETTER, consent: false })).body.reason, 'consent');
  assert.equal((await buy({ plan: 'constructor' })).status, 400);
});

test('ånger: pengarna tillbaka, men inte efter nedladdning eller för sent', async () => {
  const now = Math.floor(Date.now() / 1000);
  const run = (session, confirm = true) => post('/api/withdraw', { code: 'abcd-efgh-jklm', name: 'Sara', confirm }, {
    'GET subscriptions/search': { data: [] }, 'GET payment_intents/search': { data: [{ id: 'pi_1' }] },
    'GET checkout/sessions': { data: [{ id: session.id }] }, [`GET checkout/sessions/${session.id}`]: session, 'POST refunds': {},
  });
  const s = single();
  s.payment_intent.latest_charge.created = now;
  assert.equal((await run(s, false)).calls.some(([c]) => c === 'POST refunds'), false);
  const done = await run(s);
  assert.ok(done.body.done && done.calls.some(([c]) => c === 'POST refunds'));
  s.payment_intent.metadata.hamtad = 'ja';
  assert.equal((await run(s)).body.reason, 'delivered');
  s.payment_intent.latest_charge.created = now - 16 * 86400;
  assert.equal((await run(s)).body.reason, 'too-late');
});

test('småsaker: formulärdata, koder och CV-id', () => {
  assert.equal(form({ a: { b: 1 }, c: ['x'], d: undefined }).toString(), 'a%5Bb%5D=1&c%5B0%5D=x');
  assert.equal(tidyCode(' abcd-efgh jklm '), 'ABCDEFGHJKLM');
  assert.equal(normalize({ id: CV }).id, CV);
  assert.equal(normalize({ id: '<b>' }).id, '');
  assert.ok(isEmpty({ ...emptyCv(), id: CV }));
});
