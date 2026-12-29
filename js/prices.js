// Om sajten tar betalt och vad det kostar. Uppgifterna kommer från js/mode.js.
export const conf = window.MERIT ?? { paid: false };
export const isPaidMode = conf.paid;

const kr = (n) => `${n.toLocaleString('sv-SE')}\u00a0kr`;
const once = (what) => `Betala en gång. Du kan ändra och ladda ner ${what} i ${conf.days} dagar.`;
export const PLANS = conf.paid ? {
  cv: { name: 'Ett CV', price: kr(conf.cv), info: once('det'), buy: `Köp för ${kr(conf.cv)}` },
  brev: { name: 'Ett personligt brev', price: kr(conf.brev), info: once('det'), buy: `Köp för ${kr(conf.brev)}` },
  paket: { name: 'CV och personligt brev', price: kr(conf.paket), info: `Ett av varje, ${kr(conf.cv + conf.brev - conf.paket)} billigare än var för sig. ${once('båda')}`, buy: `Köp för ${kr(conf.paket)}` },
  sub: { name: 'Obegränsat', price: `${kr(conf.sub)} i månaden`, info: 'Så många CV:n och brev du vill. Säg upp när du vill, så gäller det månaden ut.', buy: `Köp för ${kr(conf.sub)} i månaden` },
} : {};
