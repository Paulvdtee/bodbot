// Alleen-lezen verkenning: opent een apart Chrome-venster, kijkt mee terwijl jij
// klikt en noteert hoe de berichtenpagina in elkaar zit. Klikt en typt zelf niets.
import { chromium } from 'playwright-core';
import { mkdir, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import { vorm, schoonAdres } from './vorm.js';

// Het profiel bevat je ingelogde sessie en staat daarom buiten de projectmap.
const PROFIEL = path.join(homedir(), '.bodbot', 'chrome-profiel');
const UIT = path.join(import.meta.dirname, '..', 'data', 'verkenning.json');

await mkdir(PROFIEL, { recursive: true, mode: 0o700 });
await mkdir(path.dirname(UIT), { recursive: true });

const gezien = { verzoeken: {}, sockets: [], paginas: {} };
const vanMarktplaats = (host) => host === 'marktplaats.nl' || host.endsWith('.marktplaats.nl');
const isInlog = (u) => /^(auth|login)\./.test(u.hostname) || /login|oauth|password|identity/i.test(u.pathname);

const context = await chromium.launchPersistentContext(PROFIEL, {
  channel: 'chrome',
  headless: false,
  viewport: null,
});

context.on('response', async (antwoord) => {
  try {
    const verzoek = antwoord.request();
    const u = new URL(antwoord.url());
    if (!['xhr', 'fetch'].includes(verzoek.resourceType())) return;
    if (!vanMarktplaats(u.hostname) || isInlog(u)) return;
    if (!(antwoord.headers()['content-type'] ?? '').includes('json')) return;
    gezien.verzoeken[`${verzoek.method()} ${schoonAdres(u.href)}`] = {
      status: antwoord.status(),
      antwoord: vorm(await antwoord.json()),
    };
  } catch { /* antwoord al weg of geen geldige JSON */ }
});

const volg = (pagina) => pagina.on('websocket', (ws) => {
  const adres = schoonAdres(ws.url());
  if (!gezien.sockets.includes(adres)) gezien.sockets.push(adres);
});
context.pages().forEach(volg);
context.on('page', volg);

// Opbouw van de pagina: alleen elementnamen en technische kenmerken, geen tekst.
async function noteerPaginas() {
  for (const pagina of context.pages()) {
    try {
      const u = new URL(pagina.url());
      if (!vanMarktplaats(u.hostname) || isInlog(u)) continue;
      gezien.paginas[schoonAdres(u.href)] = await pagina.evaluate(() => {
        const regels = new Set();
        for (const el of document.querySelectorAll('[data-testid],[role],textarea,input,button,[contenteditable]')) {
          const test = el.getAttribute('data-testid');
          const klasse = typeof el.className === 'string' ? el.className : '';
          regels.add([
            el.tagName.toLowerCase(),
            test && `testid=${test.replace(/\d{3,}/g, '<id>')}`,
            el.getAttribute('role') && `role=${el.getAttribute('role')}`,
            el.getAttribute('type') && `type=${el.getAttribute('type')}`,
            klasse && `class=${klasse.slice(0, 100).replace(/\d{3,}/g, '<id>')}`,
          ].filter(Boolean).join(' '));
        }
        return [...regels].slice(0, 300);
      });
    } catch { /* pagina navigeert of is dicht */ }
  }
  await writeFile(UIT, JSON.stringify(gezien, null, 2));
}

let bezig = false;
const klok = setInterval(async () => {
  if (bezig) return;
  bezig = true;
  await noteerPaginas().finally(() => { bezig = false; });
}, 3000);

context.on('close', async () => {
  clearInterval(klok);
  await writeFile(UIT, JSON.stringify(gezien, null, 2));
  console.log(`Klaar: ${Object.keys(gezien.verzoeken).length} soorten verzoeken, ${Object.keys(gezien.paginas).length} pagina's.`);
  process.exit(0);
});

const pagina = context.pages()[0] ?? await context.newPage();
await pagina.goto('https://www.marktplaats.nl/', { waitUntil: 'domcontentloaded' });
console.log('Venster open. Log in, open Berichten, open een gesprek en sluit daarna het venster.');
