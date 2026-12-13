// Leest gesprekken in een apart Chrome-profiel waarin de gebruiker zelf is ingelogd.
// Alleen-lezen: elk verzoek dat in Berichten iets zou wijzigen wordt geblokkeerd,
// dus er gaat niets weg en ongelezen berichten blijven ongelezen.
import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
import { PROFIEL } from './opslag.js';

const BERICHTEN = 'https://www.marktplaats.nl/messages';
const pauze = (ms) => new Promise((r) => setTimeout(r, ms));
const wachtOp = (pagina, naam, timeout = 30_000) =>
  pagina.waitForResponse((r) => r.url().includes(`/messages/api/rpc/${naam}`) && r.ok(), { timeout });

async function open() {
  await mkdir(PROFIEL, { recursive: true, mode: 0o700 });
  return chromium.launchPersistentContext(PROFIEL, { channel: 'chrome', headless: false, viewport: null });
}

export async function inloggen() {
  const context = await open();
  try {
    const pagina = context.pages()[0] ?? await context.newPage();
    const ingelogd = wachtOp(pagina, 'conversations.getConversations', 10 * 60_000);
    ingelogd.catch(() => {});
    await pagina.goto(BERICHTEN, { waitUntil: 'domcontentloaded' });
    await ingelogd;
    await pauze(2000); // sessie laten wegschrijven
  } finally { await context.close(); }
}

// Geeft lijst() en gesprek(id) aan de meegegeven functie en sluit Chrome daarna altijd.
export async function metMarktplaats(doe) {
  const context = await open();
  try {
    await context.route(/marktplaats\.nl\/messages\/api\//, (route) =>
      route.request().method() === 'GET' ? route.continue() : route.abort());
    const pagina = context.pages()[0] ?? await context.newPage();

    const lijst = async () => {
      const antwoord = wachtOp(pagina, 'conversations.getConversations').catch(() => null);
      await pagina.goto(BERICHTEN, { waitUntil: 'domcontentloaded' });
      const r = await antwoord;
      if (!r) throw new Error('Geen gesprekken ontvangen. Waarschijnlijk ben je uitgelogd: voer "inloggen" opnieuw uit. Toont Marktplaats een controlepagina, stop dan en gebruik de gewone site.');
      return (await r.json()).result.data
        .filter((g) => g.sellerId !== g.otherParticipant.id) // alleen eigen advertenties
        .map((g) => ({
          id: g.conversationId, itemId: g.itemId, titel: g.title, bieder: g.otherParticipant.name,
          laatsteVanBieder: g.latestMessage?.from === 'otherParticipant',
        }));
    };

    const gesprek = async (id) => {
      await pauze(2000 + Math.random() * 2000); // rustig aan, één gesprek tegelijk
      const [b, a] = await Promise.all([
        wachtOp(pagina, 'conversations.getMessagesForConversation'),
        wachtOp(pagina, 'conversations.getAdvertisement'),
        pagina.goto(`${BERICHTEN}/${encodeURIComponent(id)}`, { waitUntil: 'domcontentloaded' }),
      ]);
      const ad = (await a.json()).result.data.advertisement;
      const berichten = (await b.json()).result.data.messages
        .toSorted((x, y) => new Date(x.receivedDate) - new Date(y.receivedDate))
        .map((m) => ({ van: m.from === 'otherParticipant' ? 'bieder' : 'ik', tekst: m.text ?? '', type: m.type }));
      return {
        berichten,
        advertentie: { itemId: ad.itemId, titel: ad.title, vraagprijs: ad.priceModel?.askingPrice ?? null, actief: ad.isActive, gereserveerd: ad.isReserved },
      };
    };
    return await doe({ lijst, gesprek });
  } finally { await context.close(); }
}
