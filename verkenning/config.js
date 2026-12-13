// Toont de velden van een eigen advertentie die de bot nodig heeft. Alleen-lezen.
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import path from 'node:path';
import { vorm } from './vorm.js';
const { chromium } = createRequire(path.resolve('package.json'))('playwright-core');
const context = await chromium.launchPersistentContext(path.join(homedir(), '.bodbot', 'chrome-profiel'), { channel: 'chrome', headless: false, viewport: null });
try {
  const p = context.pages()[0] ?? await context.newPage();
  await p.goto(`https://www.marktplaats.nl/seller/view/${process.argv[2]}`, { waitUntil: 'domcontentloaded' });
  const c = await p.evaluate(() => window.__CONFIG__);
  const l = c.listing;
  for (const k of ['price', 'deliveryMethod', 'shippingInformation', 'shippingServices', 'attributes', 'closeDate', 'buyItNowEnabled', 'reserved', 'suspended']) console.log(k, JSON.stringify(l[k])?.slice(0, 1200));
  
  console.log('bids', JSON.stringify(vorm(c.bids)), 'conversations', JSON.stringify(vorm(c.conversations)));
} finally { await context.close(); }
