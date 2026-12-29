// Om sajten tar betalt och vad det kostar. Uppgifterna kommer från js/mode.js.
export const conf = window.MERIT ?? { paid: false };
export const isPaidMode = conf.paid;

const kr = (n) => `${n.toLocaleString('sv-SE')}\u00a0kr`;
const once = (what) => `Betala en gång. Du kan ändra och ladda ner ${what} i ${conf.days} dagar.`;
// Det som paketet sparar jämfört med att köpa var för sig.
const saved = conf.paid ? conf.cv + conf.brev - conf.paket : 0;
export const PLANS = conf.paid ? {
  cv: { name: 'Ett CV', price: kr(conf.cv), info: once('det'), buy: `Köp för ${kr(conf.cv)}` },
  brev: { name: 'Ett personligt brev', price: kr(conf.brev), info: once('det'), buy: `Köp för ${kr(conf.brev)}` },
  paket: { name: 'CV och personligt brev', price: kr(conf.paket), save: saved > 0 ? `Spara ${kr(saved)}` : '',
    info: `Ett av varje. Brevet kostar bara ${kr(conf.paket - conf.cv)} extra. ${once('båda')}`,
    // I kassan utgår texten från det som är öppet.
    add: { cv: `Lägg till ett personligt brev för ${kr(conf.paket - conf.cv)}. ${once('båda')}`, brev: `Lägg till ett CV för ${kr(conf.paket - conf.brev)}. ${once('båda')}` },
    buy: `Köp för ${kr(conf.paket)}` },
  sub: { name: 'Obegränsat', price: `${kr(conf.sub)} i månaden`, info: 'Så många CV:n och brev du vill. Säg upp när du vill, så gäller det månaden ut.', buy: `Köp för ${kr(conf.sub)} i månaden` },
} : {};
