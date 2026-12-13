const MAX_BERICHTEN = 8; // daarna neemt de verkoper het over

// Eén ronde: lezen, beslissen, schrijven, controleren. Verstuurt zelf niets.
import { beslis } from './regels.js';
import { verdacht, sindsOnsLaatste, bedragKlopt } from './poortwachter.js';
import { keurTekst, vasteTekst } from './controle.js';
import * as claude from './claude.js';

export async function ronde(advertentie, stand, berichten, ai = claude) {
  if (berichten.at(-1)?.van !== 'bieder') return { actie: { soort: 'niets', reden: 'bieder is aan zet' }, stand, tekst: null };
  if (stand.klaar) return { actie: { soort: 'niets', reden: 'ligt al bij de verkoper' }, stand, tekst: null };

  const naarVerkoper = (reden, extra = {}) => ({ actie: { soort: 'melden', reden }, stand: { ...stand, klaar: true }, tekst: null, ...extra });
  const reden = verdacht(berichten);
  if (reden) return naarVerkoper(`Pas op: een bericht ${reden}. Er is niets geantwoord.`);
  if (berichten.filter((b) => b.van === 'ik').length >= MAX_BERICHTEN) return naarVerkoper('Dit gesprek duurt lang. Neem het zelf over.');

  // De bodemprijs gaat bewust niet mee naar Claude.
  const openbaar = { titel: advertentie.titel, feiten: `Het artikel is nog te koop.\n${advertentie.feiten ?? ''}`.trim() };
  const gelezen = await ai.leesBericht(openbaar, berichten);
  if (!bedragKlopt(gelezen, stand.onsAanbod ?? advertentie.vraagprijs, sindsOnsLaatste(berichten))) {
    return naarVerkoper('Het bedrag in dit bericht is niet duidelijk.', { gelezen });
  }
  const uitkomst = beslis(advertentie, stand, gelezen);
  if (['niets', 'melden'].includes(uitkomst.actie.soort)) return { ...uitkomst, gelezen, tekst: null };

  let fouten = [];
  for (let poging = 0; poging < 2; poging++) {
    const tekst = (await ai.schrijfBericht(openbaar, berichten, uitkomst.actie, fouten)).replace(/\s+/g, ' ').trim();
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
