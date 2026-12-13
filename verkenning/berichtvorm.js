// Toont de vorm van de berichten in één al gelezen gesprek. Wijzigt niets.
import { chromium } from 'playwright-core';
import { homedir } from 'node:os';
import path from 'node:path';
import { vorm } from './vorm.js';

const context = await chromium.launchPersistentContext(
  path.join(homedir(), '.bodbot', 'chrome-profiel'),
  { channel: 'chrome', headless: false, viewport: null },
);
try {
  await context.route(/marktplaats\.nl\/messages\/api\//, (route) =>
    route.request().method() === 'GET' ? route.continue() : route.abort());
  const pagina = context.pages()[0] ?? await context.newPage();
  const wacht = (naam) => pagina.waitForResponse((r) => r.url().includes(naam), { timeout: 30000 });
  const [lijst] = await Promise.all([wacht('getConversations'), pagina.goto('https://www.marktplaats.nl/messages')]);
  const gesprek = (await lijst.json()).result.data.find((g) => g.unreadMessagesCount === 0);
  if (!gesprek) throw new Error('Geen al gelezen gesprek');
  const [berichten, advertentie] = await Promise.all([
    wacht('getMessagesForConversation'), wacht('getAdvertisement'),
    pagina.goto(`https://www.marktplaats.nl/messages/${encodeURIComponent(gesprek.conversationId)}`),
  ]);
  console.log('invoer', JSON.stringify(vorm(JSON.parse(new URL(berichten.url()).searchParams.get('input')))));
  console.log(JSON.stringify(vorm(await berichten.json()), null, 1));
  const a = (await advertentie.json()).result.data.advertisement;
  console.log('prijsmodel', a.priceModel.modelType, 'acties', a.actionTypes, 'vraagprijs in centen?', Number.isInteger(a.priceModel.askingPrice) && a.priceModel.askingPrice % 50 === 0);
} catch (fout) {
  console.log('MISLUKT:', fout.message);
} finally {
  await context.close();
}
