// Zoekt waar de omschrijving van een eigen advertentie staat. Alleen-lezen.
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import path from 'node:path';
const { chromium } = createRequire(path.resolve('package.json'))('playwright-core');
const context = await chromium.launchPersistentContext(path.join(homedir(), '.bodbot', 'chrome-profiel'), { channel: 'chrome', headless: false, viewport: null });
try {
  const p = context.pages()[0] ?? await context.newPage();
  const r = await p.goto(`https://www.marktplaats.nl/seller/view/${process.argv[2]}`, { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(4000);
  console.log(r.status(), p.url());
  console.log(await p.evaluate(() => {
    const el = [...document.querySelectorAll('[class*="escription"]')].map((e) => `${e.tagName}.${e.className} [${e.innerText?.length}]`);
    const ld = [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent.slice(0, 3000));
    const conf = window.__CONFIG__ ? Object.keys(window.__CONFIG__) : null;
    const lst = window.__CONFIG__?.listing ? Object.keys(window.__CONFIG__.listing) : null;
    return JSON.stringify({ el, ld, conf, lst }, null, 1) + '\n=== TEKST\n' + (document.querySelector('main') ?? document.body).innerText.slice(0, 3500);
  }));
} finally { await context.close(); }
