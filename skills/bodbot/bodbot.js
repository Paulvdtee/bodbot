#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { inloggen, metMarktplaats, plat } from './src/marktplaats.js';
import { leesAdvertenties, bewaarAdvertenties, leesGesprekken, bewaarGesprekken } from './src/opslag.js';
import { controleerAdvertentie, nieuweStand, euro } from './src/regels.js';
import { start, stop, status, waak } from './src/dienst.js';
import { naam, bericht } from './src/weergave.js';
import { ronde } from './src/onderhandelaar.js';

const UITLEG = `Gebruik: node bodbot.js <opdracht>

  inloggen                     opent Chrome; log zelf in bij Marktplaats
  advertenties                 toont je advertenties waarover gesprekken lopen
  instellen <nummer> --bodem 90 [--feiten "..."]
                               feiten zijn extra; de advertentietekst leest hij zelf
  vergeten <nummer>            bot bemoeit zich niet meer met deze advertentie
                               --verkopen ja: bot mag zelf ja zeggen vanaf de bodem
  proef                        toont wat de bot zou antwoorden; verstuurt niets
  live                         één ronde echt antwoorden
  start | stop | status        vanzelf draaien, elk kwartier tussen 8 en 22 uur
  heropen <nummer>             koper haakte af: praat weer met andere bieders`;

function centen(tekst, naam) {
  if (!/^\d+([.,]\d{1,2})?$/.test(tekst)) throw new Error(`${naam} moet een bedrag in euro's zijn, bijvoorbeeld 90 of 89,50`);
  return Math.round(Number(tekst.replace(',', '.')) * 100);
}

// Leest alle gesprekken, beslist, en verstuurt daarna (alleen bij live).
// Geeft terug wat de verkoper moet weten.
async function werk({ versturen }) {
  const meldingen = [];
  const ingesteld = await leesAdvertenties();
  const geheugen = await leesGesprekken();
  if (!versturen) console.log('PROEF: er wordt niets verstuurd.');
  await metMarktplaats(async ({ lijst, gesprek, advertentie, verstuur }) => {
    const gelezen = new Map();
    const plannen = [];
    for (const g of await lijst()) {
      const toon = (regel) => console.log(`\n${g.titel} / ${naam(g.bieder)}\n  ${regel}`);
      const eigen = ingesteld[g.itemId];
      const onthouden = geheugen[g.id] ?? { itemId: g.itemId, stand: nieuweStand(), verstuurd: [] };
      if (!eigen?.bodem) { toon('Overgeslagen: nog geen bodemprijs.'); continue; }
      if (onthouden.stand.klaar) { toon('Ligt bij jou.'); continue; }
      if (!g.laatsteVanBieder) { toon('Bieder is aan zet.'); continue; }
      if (!gelezen.has(g.itemId)) gelezen.set(g.itemId, await advertentie(g.itemId));
      const ad = gelezen.get(g.itemId);
      if (!ad.beschikbaar) { toon('Overgeslagen: gereserveerd, verlopen of niet actief.'); continue; }
      const berichten = await gesprek(g.id);
      if (berichten.some((b) => b.van === 'ik' && !onthouden.verstuurd.includes(plat(b.tekst)))) { toon('Overgeslagen: hier praat je zelf al.'); continue; }
      const laatste = berichten.at(-1);
      const u = berichten.some((b) => b.van === 'bieder' && b.type !== 'text')
        ? { actie: { soort: 'melden', reden: 'Onbekend soort bericht.' }, stand: { ...onthouden.stand, klaar: true }, tekst: null }
        : await ronde({
          titel: ad.titel, vraagprijs: ad.vraagprijs ?? eigen.vraagprijs, bodem: eigen.bodem, verkopen: eigen.verkopen === true,
          feiten: [ad.feiten, eigen.feiten].filter(Boolean).join('\n'),
        }, onthouden.stand, berichten);
      plannen.push({ g, onthouden, laatste, u });
    }

    // Verkopen eerst, hoogste bod voorop. Daarna krijgt niemand anders nog een aanbod.
    const rang = ({ u }) => (u.actie.soort === 'accepteren' ? u.actie.bedrag : 0);
    plannen.sort((x, y) => rang(y) - rang(x));
    const vergeven = new Set(Object.values(geheugen).filter((x) => x.vergeven).map((x) => x.itemId));
    for (const { g, onthouden, laatste, u } of plannen) {
      console.log(`\n${g.titel} / ${naam(g.bieder)}\n  ${bericht(laatste.tekst, u.gelezen)}`);
      if (vergeven.has(g.itemId)) { console.log('  Wacht: er ligt al een akkoord of acceptabel bod van iemand anders.'); continue; }
      if (u.terugval) console.log(`  (eerdere versie afgekeurd: ${u.terugval.join(', ')})`);
      const dealInZicht = u.actie.soort === 'accepteren' || (u.actie.soort === 'melden' && u.actie.deal);
      if (!u.tekst) {
        console.log(`  ${u.actie.soort === 'melden' ? 'Voor jou' : 'Niets'}: ${u.actie.reden}`);
        if (dealInZicht) vergeven.add(g.itemId);
        if (u.actie.soort === 'melden') meldingen.push({ titel: g.titel, tekst: u.actie.reden });
        if (versturen) { geheugen[g.id] = { ...onthouden, stand: u.stand, vergeven: dealInZicht }; await bewaarGesprekken(geheugen); }
        continue;
      }
      if (dealInZicht) vergeven.add(g.itemId);
      console.log(`  Bot${versturen ? '' : ' zou sturen'}: ${u.tekst}`);
      if (!versturen) continue;
      // Eerst vastleggen, dan versturen: na een storing sturen we nooit iets dubbel.
      geheugen[g.id] = { itemId: g.itemId, stand: { ...u.stand, klaar: true }, verstuurd: [...onthouden.verstuurd, u.tekst], vergeven: dealInZicht };
      await bewaarGesprekken(geheugen);
      if (!await verstuur(g.id, u.tekst, laatste.id)) throw new Error('Ik zie het bericht niet terug in het gesprek. Kijk zelf even op Marktplaats; de bot laat dit gesprek nu met rust.');
      geheugen[g.id].stand = u.stand;
      await bewaarGesprekken(geheugen);
      if (u.actie.soort === 'accepteren') meldingen.push({ titel: g.titel, tekst: `Verkocht voor ${euro(u.actie.bedrag)}. Zet op gereserveerd en regel de rest zelf.` });
      console.log(`  Verstuurd.${u.actie.soort === 'accepteren' ? ` Verkocht voor ${euro(u.actie.bedrag)}: zet de advertentie op gereserveerd en regel betaling en levering zelf.` : ''}`);
    }
  });
  return meldingen;
}

const opdrachten = {
  async inloggen() {
    console.log('Log in het geopende Chrome-venster in en open Berichten. Het venster sluit vanzelf.');
    await inloggen();
    console.log('Ingelogd.');
  },

  async advertenties() {
    const ingesteld = await leesAdvertenties();
    await metMarktplaats(async ({ lijst, advertentie }) => {
      const perAd = Map.groupBy(await lijst(), (g) => g.itemId);
      if (!perAd.size) console.log('Geen gesprekken over eigen advertenties.');
      for (const [itemId, gesprekken] of perAd) {
        const a = await advertentie(itemId);
        const eigen = ingesteld[itemId];
        ingesteld[itemId] = { ...eigen, titel: a.titel, vraagprijs: a.vraagprijs ?? eigen?.vraagprijs };
        console.log(`${itemId}  ${a.titel}\n  vraagprijs ${a.vraagprijs ? euro(a.vraagprijs) : 'onbekend'}, ${eigen?.bodem ? `bodem ${euro(eigen.bodem)}` : 'nog geen bodemprijs'}, ${gesprekken.length} gesprek(ken), loopt tot ${a.sluit.toLocaleString('nl-NL')}${a.beschikbaar ? '' : ' (niet beschikbaar)'}`);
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
    if (opties.verkopen) {
      if (!['ja', 'nee'].includes(opties.verkopen)) throw new Error('--verkopen moet ja of nee zijn');
      ad.verkopen = opties.verkopen === 'ja';
    }
    if (opties.titel) ad.titel = opties.titel;
    controleerAdvertentie(ad);
    alles[itemId] = ad;
    await bewaarAdvertenties(alles);
    console.log(`${ad.titel ?? itemId}: vraagprijs ${euro(ad.vraagprijs)}, bodem ${euro(ad.bodem)}, zelf verkopen: ${ad.verkopen ? 'ja' : 'nee'}, feiten: ${ad.feiten || 'geen'}`);
  },

  async vergeten([itemId]) {
    const alles = await leesAdvertenties();
    if (!alles[itemId]) throw new Error('Deze advertentie staat niet in de instellingen.');
    delete alles[itemId];
    await bewaarAdvertenties(alles);
    console.log('Verwijderd. Je advertentie op Marktplaats is niet aangeraakt.');
  },

  proef: () => werk({ versturen: false }),
  live: () => werk({ versturen: true }),

  // Koper haakt af: laat de bot weer met de andere bieders praten.
  async heropen([itemId]) {
    if (!itemId) throw new Error('Geef het advertentienummer mee.');
    const alles = await leesGesprekken();
    const rij = Object.values(alles).filter((x) => x.itemId === itemId && x.vergeven);
    if (!rij.length) throw new Error('Er ligt bij deze advertentie geen deal vast.');
    for (const x of rij) x.vergeven = false;
    await bewaarGesprekken(alles);
    console.log('Heropend. De bot praat weer met andere bieders; het gesprek met de afgehaakte koper blijft bij jou.');
  },

  start: () => start(),
  stop: () => stop(),
  status: () => status(),
  async waak() { await waak(() => werk({ versturen: true })); },
};

try {
  const { positionals: [opdracht, ...rest], values } = parseArgs({
    allowPositionals: true,
    options: { bodem: { type: 'string' }, vraagprijs: { type: 'string' }, feiten: { type: 'string' }, titel: { type: 'string' }, verkopen: { type: 'string' } },
  });
  if (!Object.hasOwn(opdrachten, opdracht ?? '')) { console.log(UITLEG); process.exitCode = opdracht ? 1 : 0; }
  else await opdrachten[opdracht](rest, values);
} catch (e) {
  console.error(`Fout: ${e.message}`);
  process.exitCode = 1;
}
