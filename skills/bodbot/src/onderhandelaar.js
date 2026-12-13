// Eén ronde: lezen, beslissen, schrijven, controleren. Verstuurt zelf niets.
import { beslis } from './regels.js';
import { keurTekst, vasteTekst } from './controle.js';
import * as claude from './claude.js';

export async function ronde(advertentie, stand, berichten, ai = claude) {
  if (berichten.at(-1)?.van !== 'bieder') return { actie: { soort: 'niets', reden: 'bieder is aan zet' }, stand, tekst: null };
  if (stand.klaar) return { actie: { soort: 'niets', reden: 'ligt al bij de verkoper' }, stand, tekst: null };

  // De bodemprijs gaat bewust niet mee naar Claude.
  const openbaar = { titel: advertentie.titel, feiten: advertentie.feiten ?? '' };
  const gelezen = await ai.leesBericht(openbaar, berichten);
  const uitkomst = beslis(advertentie, stand, gelezen);
  if (['niets', 'melden'].includes(uitkomst.actie.soort)) return { ...uitkomst, gelezen, tekst: null };

  let fouten = [];
  for (let poging = 0; poging < 2; poging++) {
    const tekst = await ai.schrijfBericht(openbaar, berichten, uitkomst.actie, fouten);
    fouten = keurTekst(tekst, { actie: uitkomst.actie, feiten: `${openbaar.titel} ${openbaar.feiten}` });
    if (!fouten.length) return { ...uitkomst, gelezen, tekst };
  }
  const tekst = vasteTekst(uitkomst.actie);
  if (tekst) return { ...uitkomst, gelezen, tekst, terugval: fouten };
  return {
    actie: { soort: 'melden', reden: 'Ik kreeg geen veilig antwoord geschreven.' },
    stand: { ...stand, klaar: true }, gelezen, tekst: null, terugval: fouten,
  };
}
