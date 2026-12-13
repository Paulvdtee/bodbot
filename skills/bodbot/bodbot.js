#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { inloggen, metMarktplaats } from './src/marktplaats.js';
import { leesAdvertenties, bewaarAdvertenties } from './src/opslag.js';
import { controleerAdvertentie, nieuweStand, euro } from './src/regels.js';
import { ronde } from './src/onderhandelaar.js';

const UITLEG = `Gebruik: node bodbot.js <opdracht>

  inloggen                     opent Chrome; log zelf in bij Marktplaats
  advertenties                 toont je advertenties waarover gesprekken lopen
  instellen <nummer> --bodem 90 [--vraagprijs 120] [--feiten "..."]
  vergeten <nummer>            bot bemoeit zich niet meer met deze advertentie
  proef                        toont wat de bot zou antwoorden; verstuurt niets`;

function centen(tekst, naam) {
  if (!/^\d+([.,]\d{1,2})?$/.test(tekst)) throw new Error(`${naam} moet een bedrag in euro's zijn, bijvoorbeeld 90 of 89,50`);
  return Math.round(Number(tekst.replace(',', '.')) * 100);
}

const opdrachten = {
  async inloggen() {
    console.log('Log in het geopende Chrome-venster in en open Berichten. Het venster sluit vanzelf.');
    await inloggen();
    console.log('Ingelogd.');
  },

  async advertenties() {
    const ingesteld = await leesAdvertenties();
    await metMarktplaats(async ({ lijst, gesprek }) => {
      const perAd = Map.groupBy(await lijst(), (g) => g.itemId);
      if (!perAd.size) console.log('Geen gesprekken over eigen advertenties.');
      for (const [itemId, gesprekken] of perAd) {
        const { advertentie: a } = await gesprek(gesprekken[0].id);
        const eigen = ingesteld[itemId];
        if (a.vraagprijs && !eigen) ingesteld[itemId] = { titel: a.titel, vraagprijs: a.vraagprijs };
        console.log(`${itemId}  ${a.titel}  vraagprijs ${a.vraagprijs ? euro(a.vraagprijs) : 'onbekend'}  gesprekken ${gesprekken.length}  ${a.actief ? '' : '(niet actief) '}${eigen?.bodem ? `bodem ${euro(eigen.bodem)}` : 'nog geen bodemprijs'}`);
      }
    });
    await bewaarAdvertenties(ingesteld);
  },

  async instellen([itemId], opties) {
    if (!itemId) throw new Error('Geef het advertentienummer mee.');
    const alles = await leesAdvertenties();
    const ad = { ...alles[itemId] };
    if (opties.bodem) ad.bodem = centen(opties.bodem, 'bodem');
    if (opties.vraagprijs) ad.vraagprijs = centen(opties.vraagprijs, 'vraagprijs');
    if (opties.feiten !== undefined) ad.feiten = opties.feiten;
    if (opties.titel) ad.titel = opties.titel;
    controleerAdvertentie(ad);
    alles[itemId] = ad;
    await bewaarAdvertenties(alles);
    console.log(`${ad.titel ?? itemId}: vraagprijs ${euro(ad.vraagprijs)}, bodem ${euro(ad.bodem)}, feiten: ${ad.feiten || 'geen'}`);
  },

  async vergeten([itemId]) {
    const alles = await leesAdvertenties();
    if (!alles[itemId]) throw new Error('Deze advertentie staat niet in de instellingen.');
    delete alles[itemId];
    await bewaarAdvertenties(alles);
    console.log('Verwijderd. Je advertentie op Marktplaats is niet aangeraakt.');
  },

  async proef() {
    const ingesteld = await leesAdvertenties();
    console.log('PROEF: er wordt niets verstuurd.');
    await metMarktplaats(async ({ lijst, gesprek }) => {
      for (const g of await lijst()) {
        const kop = `\n${g.titel} / ${g.bieder}`;
        const ad = ingesteld[g.itemId];
        if (!ad?.bodem) { console.log(`${kop}\n  Overgeslagen: nog geen bodemprijs.`); continue; }
        if (!g.laatsteVanBieder) { console.log(`${kop}\n  Bieder is aan zet.`); continue; }
        const { berichten, advertentie } = await gesprek(g.id);
        if (!advertentie.actief || advertentie.gereserveerd) { console.log(`${kop}\n  Overgeslagen: gereserveerd of niet actief.`); continue; }
        if (berichten.some((b) => b.van === 'ik')) { console.log(`${kop}\n  Overgeslagen: hier praat je zelf al.`); continue; }
        const laatste = berichten.at(-1);
        console.log(`${kop}\n  Bieder: ${laatste.tekst}`);
        if (laatste.type !== 'text') { console.log(`  Voor jou: onbekend soort bericht (${laatste.type}).`); continue; }
        const u = await ronde({ ...ad, titel: advertentie.titel }, nieuweStand(), berichten);
        console.log(u.tekst ? `  Bot zou sturen: ${u.tekst}` : `  ${u.actie.soort === 'melden' ? 'Voor jou' : 'Niets'}: ${u.actie.reden}`);
      }
    });
  },
};

try {
  const { positionals: [opdracht, ...rest], values } = parseArgs({
    allowPositionals: true,
    options: { bodem: { type: 'string' }, vraagprijs: { type: 'string' }, feiten: { type: 'string' }, titel: { type: 'string' } },
  });
  if (!Object.hasOwn(opdrachten, opdracht ?? '')) { console.log(UITLEG); process.exitCode = opdracht ? 1 : 0; }
  else await opdrachten[opdracht](rest, values);
} catch (e) {
  console.error(`Fout: ${e.message}`);
  process.exitCode = 1;
}
