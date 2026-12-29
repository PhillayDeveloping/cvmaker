// Om sajten tar betalt och vad det kostar. Uppgifterna kommer från js/mode.js.
export const conf = window.MERIT ?? { paid: false };
export const isPaidMode = conf.paid;

const kr = (n) => `${n.toLocaleString('sv-SE')}\u00a0kr`;
export const PLANS = conf.paid ? {
  cv: { name: 'Det här CV:t', price: kr(conf.cv), info: `Betala en gång. Du kan ändra och ladda ner igen i ${conf.days} dagar.`, buy: `Köp för ${kr(conf.cv)}` },
  sub: { name: 'Obegränsat', price: `${kr(conf.sub)} i månaden`, info: 'Så många CV:n du vill. Säg upp när du vill, så gäller det månaden ut.', buy: `Köp för ${kr(conf.sub)} i månaden` },
} : {};
