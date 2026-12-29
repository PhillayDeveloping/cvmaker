// Gratisläge. Den här filen gäller när sajten ligger som vanliga filer, till exempel på GitHub Pages.
// Med betalning svarar servern med egna uppgifter på samma adress, se server/worker.js.
window.MERIT = { paid: false };

// Testläge: ?testkop i adressen visar hur sajten ser ut med betalning, med en låtsaskassa. Gäller bara den fliken.
(() => {
  const KEY = 'meritparmen.testkop';
  const params = new URLSearchParams(location.search);
  let on = params.has('testkop');
  try {
    if (params.get('testkop') === 'av') sessionStorage.removeItem(KEY);
    else if (on) sessionStorage.setItem(KEY, '1');
    on = sessionStorage.getItem(KEY) === '1';
  } catch { /* Utan lagring gäller testläget bara sidor med ?testkop i adressen. */ }
  if (!on) return;
  window.MERIT = {
    paid: true, test: true, demo: true, cv: 49, sub: 99, days: 7,
    seller: { name: 'Exempelbolaget', orgnr: '000000-0000', address: 'Exempelgatan 1, 123 45 Exempelstad', email: 'exempel@example.com' },
  };
  document.documentElement.classList.add('paid');
  document.addEventListener('DOMContentLoaded', () => {
    const bar = document.createElement('p');
    bar.className = 'testbar';
    const off = document.createElement('a');
    off.href = `${location.pathname}?testkop=av`;
    off.textContent = 'Avsluta testläget';
    bar.append('Testläge: så här ser sajten ut med betalning. Inga pengar dras. ', off);
    document.body.prepend(bar);
  });
})();
