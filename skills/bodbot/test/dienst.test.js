import test from 'node:test';
import assert from 'node:assert/strict';
import { waak, binnenUren } from '../src/dienst.js';

const opties = (meldingen, extra) => ({ slaap: async () => {}, waarschuw: async (...a) => meldingen.push(a), open: () => true, ...extra });

test('stopt meteen bij uitloggen en waarschuwt', async () => {
  const m = []; let n = 0;
  await assert.rejects(waak(async () => { n++; throw Object.assign(new Error('uitgelogd'), { definitief: true }); }, opties(m)));
  assert.equal(n, 1); assert.equal(m.length, 1);
});

test('probeert een storing drie keer en stopt dan', async () => {
  const m = []; let n = 0;
  await assert.rejects(waak(async () => { n++; throw new Error('storing'); }, opties(m)));
  assert.equal(n, 3); assert.equal(m.length, 1);
});

test('geeft meldingen door en doet buiten de uren niets', async () => {
  const m = []; let n = 0, slapen = 0;
  const slaap = async () => { if (++slapen === 4) throw new Error('klaar'); };
  await assert.rejects(waak(async () => { n++; return [{ titel: 'x', tekst: 'y' }]; }, opties(m, { slaap, open: () => slapen < 2 })), /klaar/);
  assert.equal(n, 2); assert.deepEqual(m, [['x', 'y'], ['x', 'y']]);
  assert.equal(binnenUren(new Date(2026, 0, 1, 7, 59)), false);
  assert.equal(binnenUren(new Date(2026, 0, 1, 8, 0)), true);
  assert.equal(binnenUren(new Date(2026, 0, 1, 22, 0)), false);
});
