// Persoonlijke gegevens staan in ~/.bodbot, nooit in de map van de skill.
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';

export const MAP = path.join(homedir(), '.bodbot');
export const PROFIEL = path.join(MAP, 'chrome-profiel');
const ADVERTENTIES = path.join(MAP, 'advertenties.json');

// Per gesprek: wat de bot aanbood en verstuurde.
const GESPREKKEN = path.join(MAP, 'gesprekken.json');

async function lees(bestand) {
  try { return JSON.parse(await readFile(bestand, 'utf8')); } catch (e) {
    if (e.code === 'ENOENT') return {};
    throw new Error(`Kan ${bestand} niet lezen: ${e.message}`);
  }
}

async function bewaar(bestand, alles) {
  await mkdir(MAP, { recursive: true, mode: 0o700 });
  await writeFile(`${bestand}.nieuw`, JSON.stringify(alles, null, 2), { mode: 0o600 });
  await rename(`${bestand}.nieuw`, bestand);
}

export const leesAdvertenties = () => lees(ADVERTENTIES);
export const bewaarAdvertenties = (alles) => bewaar(ADVERTENTIES, alles);
export const leesGesprekken = () => lees(GESPREKKEN);
export const bewaarGesprekken = (alles) => bewaar(GESPREKKEN, alles);
