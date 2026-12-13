import test from 'node:test';
import assert from 'node:assert/strict';
import { keurTekst, vasteTekst } from '../src/controle.js';
import { ronde } from '../src/onderhandelaar.js';
import { nieuweStand } from '../src/regels.js';

const tegen = { soort: 'tegenbod', bedrag: 8500 };
const ok = (t, o = {}) => assert.deepEqual(keurTekst(t, { actie: tegen, ...o }), []);
const fout = (t, o = {}) => assert.notEqual(keurTekst(t, { actie: tegen, ...o }).length, 0, t);

test('goede teksten komen erdoor', () => {
  ok('Bedankt voor je bod! Ik kan zakken naar €85.');
  ok('Voor 85 euro mag je hem hebben wat mij betreft?');
  ok('Het zijn 24 delen. €85 lijkt me netjes.', { feiten: '24 delen' });
});

test('verzendkosten mogen alleen als ze in de advertentie staan', () => {
  const feiten = 'Verzenden via PostNL kost €4,40.';
  ok('Ik kan zakken naar €85. Verzenden kost €4,40.', { feiten });
  fout('Ik kan zakken naar €85. Of anders €4,40.', { feiten });
  fout('Ik kan zakken naar €85. Verzenden kost €3,40.', { feiten });
  fout('Ik kan zakken naar € 85.');
});

test('foute teksten worden afgekeurd', () => {
  for (const t of [
    '€70 mag ook.', '€85, of 70 als je snel bent.', 'Akkoord, €85!', '€85, dan reserveer ik hem.',
    '€85, bel 0612345678', '€85 via www.x.nl', '€85 of zeventig euro', 'Ik wil er iets meer voor.',
    '€85, er zijn andere bieders.', 'Ik heb al een hoger bod, dus €85.', '',
  ]) fout(t);
  fout('€85, of €24.', { feiten: '24 delen' });
});

test('vaste zinnen halen de eigen controle', () => {
  for (const actie of [tegen, { soort: 'vasthouden', bedrag: 8550 }]) assert.deepEqual(keurTekst(vasteTekst(actie), { actie }), []);
});

test('ronde: bodem gaat nooit naar Claude en foute tekst valt terug op een vaste zin', async () => {
  const gezien = [];
  const ai = {
    leesBericht: async (...a) => { gezien.push(a); return { soort: 'bod', bod: 6000, antwoordbaar: true }; },
    schrijfBericht: async (...a) => { gezien.push(a); return 'Deal, €60!'; },
  };
  const ad = { titel: 'Lamp', feiten: '', vraagprijs: 10000, bodem: 7531 };
  const u = await ronde(ad, nieuweStand(), [{ van: 'bieder', tekst: '60?' }], ai);
  assert.equal(u.tekst, vasteTekst(u.actie));
  assert.ok(!/7531|75,31|bodem/.test(JSON.stringify(gezien)));
});

test('ronde: geen actie als wij als laatste schreven', async () => {
  const u = await ronde({ titel: 'x', vraagprijs: 100, bodem: 50 }, nieuweStand(), [{ van: 'ik', tekst: 'hoi' }], {});
  assert.equal(u.actie.soort, 'niets');
});
