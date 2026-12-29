// Gratisläge. Den här filen gäller när sajten ligger som vanliga filer, till exempel på GitHub Pages.
// Med betalning svarar servern med egna uppgifter på samma adress, se server/worker.js.
window.MERIT = { paid: false };

// Testläge: så ser sajten ut med betalning, med en låtsaskassa. true visar det för alla, false bara för den som
// har ?testkop i adressen. ?testkop=av stänger av det. Valet i adressen gäller bara den fliken.
const TEST_MODE = true;

(() => {
  const KEY = 'meritparmen.testkop';
  const asked = new URLSearchParams(location.search).get('testkop');
  let choice = asked === null ? null : asked === 'av' ? '0' : '1';
  try {
    if (choice) sessionStorage.setItem(KEY, choice);
    choice = sessionStorage.getItem(KEY);
  } catch { /* Utan lagring gäller valet bara sidor med ?testkop i adressen. */ }
  const on = choice ? choice === '1' : TEST_MODE;
  if (!on) return;
  window.MERIT = {
    paid: true, test: true, demo: true, cv: 49, brev: 29, paket: 69, sub: 99, days: 7,
    seller: { name: 'Exempelbolaget', orgnr: '000000-0000', address: 'Exempelgatan 1, 123 45 Exempelstad', email: 'exempel@example.com' },
  };
  document.documentElement.classList.add('paid');
  document.addEventListener('DOMContentLoaded', () => {
    const bar = document.createElement('p');
    bar.className = 'testbar';
    const off = document.createElement('a');
    off.href = `${location.pathname}?testkop=av`;
    off.textContent = 'Avsluta testläget';
    bar.append('Testläge: köpen är på låtsas och inga pengar dras. ', off);
    document.body.prepend(bar);
  });
})();
