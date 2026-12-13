// Leest gesprekken in een apart Chrome-profiel waarin de gebruiker zelf is ingelogd.
// Elk verzoek dat in Berichten iets zou wijzigen wordt geblokkeerd, behalve het
// ene bericht dat verstuur() op dat moment mag versturen.
import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
import { PROFIEL } from './opslag.js';
import { euro } from './regels.js';

const BERICHTEN = 'https://www.marktplaats.nl/messages';
const pauze = (ms) => new Promise((r) => setTimeout(r, ms));
const wachtOp = (pagina, naam, timeout = 30_000) =>
  pagina.waitForResponse((r) => r.url().includes(`/messages/api/rpc/${naam}`) && r.ok(), { timeout });

export const plat = (s) => s.replace(/\s+/g, ' ').trim();

export function bevatTekst(body, tekst) {
  const zoek = (w) => (typeof w === 'string' ? plat(w) === tekst : w && typeof w === 'object' && Object.values(w).some(zoek));
  try { return Boolean(zoek(JSON.parse(body))); } catch { return false; }
}

export function feitenUit(l) {
  const regels = [l.description?.trim()];
  for (const a of l.attributes ?? []) if (a.value) regels.push(`${a.label}: ${a.value}.`);
  if (l.deliveryMethod) regels.push(`Levering: ${l.deliveryMethod}.`);
  for (const o of l.shippingInformation?.selectedShippingOptions ?? []) {
    regels.push(`Verzendkosten voor de koper: ${euro(o.cost)} via ${o.carrierName} (${o.label}).`);
  }
  return regels.filter(Boolean).join('\n');
}

async function open({ zichtbaar = false } = {}) {
  await mkdir(PROFIEL, { recursive: true, mode: 0o700 });
  return chromium.launchPersistentContext(PROFIEL, { channel: 'chrome', headless: !zichtbaar, viewport: null });
}

export async function inloggen() {
  const context = await open({ zichtbaar: true });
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
    // Standaard alleen-lezen. Tijdens verstuur() mag precies één verzoek door:
    // het verzoek waarin de goedgekeurde tekst staat.
    let toegestaan = null;
    await context.route(/marktplaats\.nl\/messages\/api\//, (route) => {
      const v = route.request();
      if (v.method() === 'GET') return route.continue();
      if (toegestaan && bevatTekst(v.postData(), toegestaan)) { toegestaan = null; return route.continue(); }
      return route.abort();
    });
    const pagina = context.pages()[0] ?? await context.newPage();

    const lijst = async () => {
      const antwoord = wachtOp(pagina, 'conversations.getConversations').catch(() => null);
      await pagina.goto(BERICHTEN, { waitUntil: 'domcontentloaded' });
      const r = await antwoord;
      if (!r) throw Object.assign(new Error('Geen gesprekken ontvangen. Waarschijnlijk ben je uitgelogd: log opnieuw in. Toont Marktplaats een controlepagina, stop dan en gebruik de gewone site.'), { definitief: true });
      return (await r.json()).result.data
        .filter((g) => g.sellerId !== g.otherParticipant.id) // alleen eigen advertenties
        .map((g) => ({
          id: g.conversationId, itemId: g.itemId, titel: g.title, bieder: g.otherParticipant.name,
          laatsteVanBieder: g.latestMessage?.from === 'otherParticipant',
        }));
    };

    const gesprek = async (id) => {
      await pauze(2000 + Math.random() * 2000); // rustig aan, één gesprek tegelijk
      const [b] = await Promise.all([
        wachtOp(pagina, 'conversations.getMessagesForConversation'),
        pagina.goto(`${BERICHTEN}/${encodeURIComponent(id)}`, { waitUntil: 'domcontentloaded' }),
      ]);
      return (await b.json()).result.data.messages
        .toSorted((x, y) => new Date(x.receivedDate) - new Date(y.receivedDate))
        .map((m) => ({ van: m.from === 'otherParticipant' ? 'bieder' : 'ik', id: m.messageId, tekst: m.text ?? '', type: m.type }));
    };
    // Verstuurt één bericht, mits er sinds het beslissen niets is bijgekomen.
    // Geeft pas true als het bericht daarna echt in het gesprek staat.
    const verstuur = async (id, tekst, verwachtLaatste) => {
      const nu = await gesprek(id);
      if (nu.at(-1)?.id !== verwachtLaatste) throw new Error('Er kwam net een nieuw bericht binnen. Niets verstuurd.');
      const vak = pagina.locator('[role="textbox"][contenteditable]');
      await vak.waitFor({ timeout: 15_000 });
      if ((await vak.innerText()).trim()) throw new Error('Er staat al een concept in het tekstvak. Niets verstuurd.');
      await vak.click();
      await vak.pressSequentially(tekst, { delay: 25 });
      if (plat(await vak.innerText()) !== tekst) throw new Error('De tekst kwam niet goed in het tekstvak. Niets verstuurd.');
      toegestaan = tekst;
      try {
        await pagina.locator('button[class*="MessageComposer-module-send"]').click();
        await pauze(4000);
      } finally { toegestaan = null; }
      return (await gesprek(id)).some((b) => b.van === 'ik' && plat(b.tekst) === tekst);
    };

    // Leest de eigen advertentiepagina: prijs, omschrijving, kenmerken en verzending.
    const advertentie = async (itemId) => {
      await pauze(1500 + Math.random() * 1500);
      await pagina.goto(`https://www.marktplaats.nl/seller/view/${encodeURIComponent(itemId)}`, { waitUntil: 'domcontentloaded' });
      const l = await pagina.evaluate(() => window.__CONFIG__?.listing ?? null);
      if (!l) throw new Error(`Kan advertentie ${itemId} niet lezen.`);
      return {
        itemId, titel: l.title, vraagprijs: l.price?.priceCent ?? null, feiten: feitenUit(l),
        beschikbaar: !l.reserved && !l.suspended && l.closeDate > Date.now(),
        gereserveerd: l.reserved, sluit: new Date(l.closeDate), direct: Boolean(l.buyItNowEnabled),
      };
    };
    return await doe({ lijst, gesprek, advertentie, verstuur });
  } finally { await context.close(); }
}
