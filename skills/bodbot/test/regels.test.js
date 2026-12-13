import test from 'node:test';
import assert from 'node:assert/strict';
import { beslis, nieuweStand, rondOp } from '../src/regels.js';

const ad = { vraagprijs: 10000, bodem: 7500 };
const bod = (euro, antwoordbaar = true) => ({ soort: 'bod', bod: euro * 100, antwoordbaar });

test('afronden gaat altijd omhoog', () => {
  assert.equal(rondOp(4210), 4300);
  assert.equal(rondOp(8010), 8500);
});

test('bod op of boven de vraagprijs gaat naar de verkoper, wordt niet geaccepteerd', () => {
  assert.equal(beslis(ad, nieuweStand(), bod(100)).actie.soort, 'melden');
  assert.equal(beslis(ad, nieuweStand(), bod(120)).actie.soort, 'melden');
});

test('lachbod levert geen korting op', () => {
  assert.deepEqual(beslis(ad, nieuweStand(), bod(20)).actie, { soort: 'vasthouden', bedrag: 10000 });
});

test('hetzelfde bod herhalen levert geen lagere prijs op', () => {
  const een = beslis(ad, nieuweStand(), bod(60));
  assert.equal(een.actie.soort, 'tegenbod');
  const twee = beslis(ad, een.stand, bod(60));
  assert.deepEqual(twee.actie, { soort: 'vasthouden', bedrag: een.actie.bedrag });
});

test('een bieder die op een bod boven de bodem blijft staan, gaat naar de verkoper', () => {
  const een = beslis(ad, nieuweStand(), bod(80));
  const twee = beslis(ad, een.stand, bod(80));
  assert.equal(twee.actie.soort, 'melden');
});

test('na een melding doet de bot niets meer', () => {
  const { stand } = beslis(ad, nieuweStand(), bod(100));
  assert.equal(beslis(ad, stand, bod(10)).actie.soort, 'niets');
});

test('onduidelijk bedrag of onbekende vraag gaat naar de verkoper', () => {
  assert.equal(beslis(ad, nieuweStand(), { soort: 'bod', bod: null, antwoordbaar: true }).actie.soort, 'melden');
  assert.equal(beslis(ad, nieuweStand(), bod(60, false)).actie.soort, 'melden');
});

test('verkeerde instellingen worden geweigerd', () => {
  assert.throws(() => beslis({ vraagprijs: 5000, bodem: 6000 }, nieuweStand(), bod(10)));
  assert.throws(() => beslis({ vraagprijs: 5000 }, nieuweStand(), bod(10)));
});

test('20.000 willekeurige onderhandelingen: nooit onder de bodem, nooit omhoog, nooit onder het bod', () => {
  let zaad = 42;
  const r = () => (zaad = (zaad * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let i = 0; i < 20000; i++) {
    const vraagprijs = 1 + Math.floor(r() * 200000);
    const a = { vraagprijs, bodem: 1 + Math.floor(r() * vraagprijs) };
    let stand = nieuweStand(), vorige = vraagprijs;
    for (let j = 0; j < 10; j++) {
      const b = 1 + Math.floor(r() * vraagprijs * 1.1);
      const u = beslis(a, stand, { soort: r() < 0.1 ? 'prijsvraag' : 'bod', bod: b, antwoordbaar: true });
      if (u.actie.bedrag !== undefined) {
        assert.ok(u.actie.bedrag >= a.bodem, JSON.stringify({ a, u }));
        assert.ok(u.actie.bedrag <= vorige);
        if (u.actie.soort === 'tegenbod') assert.ok(u.actie.bedrag > b);
        vorige = u.actie.bedrag;
      }
      stand = u.stand;
    }
  }
});
