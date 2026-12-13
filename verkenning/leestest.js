// Leest met de bewaarde login de gesprekkenlijst en één al gelezen gesprek.
// Toont alleen vormen en aantallen. Alles wat iets zou wijzigen wordt geblokkeerd.
import { chromium } from 'playwright-core';
import { homedir } from 'node:os';
import path from 'node:path';
import { vorm, schoonAdres } from './vorm.js';

const context = await chromium.launchPersistentContext(
  path.join(homedir(), '.bodbot', 'chrome-profiel'),
  { channel: 'chrome', headless: false, viewport: null },
);
try {
  await context.route(/marktplaats\.nl\/messages\/api\//, (route) =>
    route.request().method() === 'GET' ? route.continue() : route.abort());

  const pagina = context.pages()[0] ?? await context.newPage();
  const types = [];
  let log = false;
  pagina.on('response', (r) => {
    if (log && r.url().includes('marktplaats.nl/messages')) {
      types.push(`${r.request().method()} ${r.status()} ${r.headers()['content-type']} ${new URL(r.url()).pathname.replace(/\d{4,}/g, '<id>').slice(0, 110)}`);
    }
  });

  const lijstAntwoord = pagina.waitForResponse((r) => r.url().includes('conversations.getConversations'), { timeout: 30000 }).catch(() => null);
  const eerste = await pagina.goto('https://www.marktplaats.nl/messages', { waitUntil: 'domcontentloaded' });
  console.log('status', eerste.status(), schoonAdres(pagina.url()));
  const antwoord = await lijstAntwoord;
  if (!antwoord) throw new Error('Geen gesprekkenlijst ontvangen (uitgelogd of controlepagina?)');
  const invoer = new URL(antwoord.url()).searchParams.get('input');
  console.log('invoer lijst', JSON.stringify(vorm(JSON.parse(invoer ?? 'null'))));
  const lijst = (await antwoord.json()).result.data;
  const tel = (f) => lijst.reduce((t, g) => { const k = String(f(g)); t[k] = (t[k] ?? 0) + 1; return t; }, {});
  console.log('gesprekken', lijst.length,
    'als verkoper', lijst.filter((g) => g.sellerId !== g.otherParticipant.id).length,
    'ongelezen', lijst.filter((g) => g.unreadMessagesCount > 0).length);
  console.log('messageType', tel((g) => g.latestMessage?.messageType), 'type', tel((g) => g.latestMessage?.type), 'from', tel((g) => g.latestMessage?.from));

  const gesprek = lijst.find((g) => g.unreadMessagesCount === 0 && g.sellerId !== g.otherParticipant.id)
    ?? lijst.find((g) => g.unreadMessagesCount === 0);
  if (!gesprek) throw new Error('Geen al gelezen gesprek om te openen');
  log = true;
  await pagina.goto(`https://www.marktplaats.nl/messages/${encodeURIComponent(gesprek.conversationId)}`, { waitUntil: 'domcontentloaded' });
  await pagina.waitForTimeout(7000);
  console.log('na openen:\n' + types.join('\n'));

  const ruw = await pagina.evaluate((id) => {
    const scripts = [...document.scripts].filter((s) => !s.src)
      .map((s) => ({ id: s.id, type: s.type, lengte: s.textContent.length, begin: s.textContent.slice(0, 25), heeftGesprek: s.textContent.includes(id), next: s.id === '__NEXT_DATA__' ? s.textContent : null }));
    const klassen = {};
    for (const el of document.querySelectorAll('main [class*="module-"], #__next [class*="module-"], body [class*="essage"]')) {
      for (const k of el.classList) if (/module-/.test(k)) klassen[k] = (klassen[k] ?? 0) + 1;
    }
    return { scripts, klassen };
  }, gesprek.conversationId);
  for (const s of ruw.scripts) {
    if (s.heeftGesprek || s.next) console.log('script', s.id, s.type, s.lengte, s.begin.replace(/\d{4,}/g, '<id>'));
    if (s.next) console.log('NEXT', JSON.stringify(vorm(JSON.parse(s.next).props)).slice(0, 5000));
  }
  console.log('klassen', JSON.stringify(ruw.klassen));
} catch (fout) {
  console.log('MISLUKT:', fout.message);
} finally {
  await context.close();
}
