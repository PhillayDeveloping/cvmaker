// Köpvillkoren: fyller i priser och säljare, och sköter ångerfunktionen.
import { h, saveBlob } from './app.js';
import { PLANS, conf } from './prices.js';
import { ShopError, call } from './shop.js';

const $ = (id) => document.getElementById(id);

if (conf.paid) {
  for (const n of document.querySelectorAll('[data-price]')) n.textContent = PLANS[n.dataset.price].price;
  document.querySelector('[data-days]').textContent = conf.days;
  const { name, orgnr, address, email } = conf.seller;
  $('seller').replaceChildren(...(name
    ? [`${name}, organisationsnummer ${orgnr}. ${address}. `, h('a', { href: `mailto:${email}` }, email)]
    : ['Uppgifterna om säljaren är inte ifyllda än, så det går inte att köpa.']));
}

const REFUSED = {
  unknown: 'Vi hittar inget köp med den koden. Kontrollera den mot kvittot.',
  'too-late': 'Det har gått mer än 14 dagar sedan köpet, så det går inte att ångra. Ett abonnemang kan du alltid säga upp under Mitt köp i menyn Arkiv.',
  delivered: 'PDF:en är redan nedladdad, och då upphörde ångerrätten. Är något fel med den? Mejla oss, så hjälper vi dig.',
};
const BOUGHT = { cv: 'köpet av ett CV', brev: 'köpet av ett personligt brev', paket: 'köpet av ett CV och ett personligt brev', sub: 'abonnemanget med obegränsat antal CV:n och brev' };
const what = (r) => `${BOUGHT[r.plan]} (kod ${r.code}, ${r.amount.toLocaleString('sv-SE')} kr)`;
const time = (iso) => new Date(iso).toLocaleString('sv-SE', { dateStyle: 'long', timeStyle: 'short' });

async function send(button, confirm) {
  if (button.getAttribute('aria-busy')) return;
  button.setAttribute('aria-busy', 'true');
  try {
    const out = await call('withdraw', { name: $('undo-name').value, code: $('undo-code').value, confirm });
    if (!out.ok) throw new ShopError(REFUSED[out.reason] ?? 'Kontrollera namnet och koden.');
    if (!out.done) {
      const yes = h('button', { type: 'button', class: 'btn btn--main', onclick: () => send(yes, true) }, 'Bekräfta att jag ångrar avtalet');
      $('undo-result').replaceChildren(h('p', {}, `Du är på väg att ångra ${what(out)}. Hela beloppet betalas tillbaka och köpet slutar gälla.`), yes);
      return;
    }
    const text = `Mottagningsbevis\n\n${out.name} har ångrat ${what(out)} hos Meritpärmen.\nVi tog emot meddelandet ${time(out.at)}.\nBeloppet betalas tillbaka på samma sätt som du betalade.\n`;
    $('undo').hidden = true;
    $('undo-result').replaceChildren(
      h('p', {}, h('b', {}, 'Vi har tagit emot ditt meddelande om att du ångrar avtalet.')),
      h('p', {}, `Mottaget ${time(out.at)}. Du får tillbaka ${out.amount.toLocaleString('sv-SE')} kr på samma sätt som du betalade.`),
      h('button', { type: 'button', class: 'btn btn--line', onclick: () => saveBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), 'Mottagningsbevis Meritpärmen.txt') }, 'Spara mottagningsbeviset'));
  } catch (err) {
    if (!(err instanceof ShopError)) console.error(err);
    $('undo-result').replaceChildren(h('p', { class: 'problem' }, err instanceof ShopError ? err.message : 'Något gick fel. Försök igen.'));
  } finally {
    button.removeAttribute('aria-busy');
  }
}
$('undo').addEventListener('submit', (ev) => { ev.preventDefault(); send($('undo-next'), false); });
