// Houdt alleen de vorm van gegevens over: veldnamen en typen, nooit de inhoud.
// Zo kunnen we de koppeling bouwen zonder berichten of namen van bieders op te slaan.

const lijktOpId = (s) => /\d/.test(s) || s.length > 30;

export function vorm(waarde, diepte = 0) {
  if (waarde === null) return 'null';
  if (Array.isArray(waarde)) return waarde.length ? [vorm(waarde[0], diepte + 1)] : [];
  if (typeof waarde !== 'object') return typeof waarde;
  if (diepte > 10) return '…';
  const uit = {};
  for (const [sleutel, v] of Object.entries(waarde)) {
    uit[lijktOpId(sleutel) || /[@\s]/.test(sleutel) ? '<id>' : sleutel] = vorm(v, diepte + 1);
  }
  return uit;
}

export function schoonAdres(adres) {
  const u = new URL(adres);
  const pad = u.pathname
    .split('/')
    .map((deel) => (lijktOpId(deel) && !/^v\d+$/.test(deel) ? '<id>' : deel))
    .join('/');
  const namen = [...new Set(u.searchParams.keys())].map((n) => (lijktOpId(n) ? '<id>' : n));
  return u.origin + pad + (namen.length ? `?${namen.join('&')}` : '');
}
