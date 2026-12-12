import test from 'node:test';
import assert from 'node:assert/strict';
import { vorm, schoonAdres } from './vorm.js';

test('vorm bewaart veldnamen en typen maar geen inhoud', () => {
  const uit = vorm({ text: 'Is 50 euro ok?', bids: [{ amount: 5000 }], m123: { name: 'Jan' }, 'jan@x.nl': 1 });
  assert.deepEqual(uit, { text: 'string', bids: [{ amount: 'number' }], '<id>': 'number' });
  assert.ok(!JSON.stringify(uit).includes('Jan'));
});

test('schoonAdres verwijdert nummers en zoekwaarden', () => {
  assert.equal(schoonAdres('https://www.marktplaats.nl/v2/x/m123/y?token=geheim'),
    'https://www.marktplaats.nl/v2/x/<id>/y?token');
});
