// Persoonlijke gegevens staan in ~/.bodbot, nooit in de map van de skill.
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';

export const MAP = path.join(homedir(), '.bodbot');
export const PROFIEL = path.join(MAP, 'chrome-profiel');
const ADVERTENTIES = path.join(MAP, 'advertenties.json');

export async function leesAdvertenties() {
  try { return JSON.parse(await readFile(ADVERTENTIES, 'utf8')); } catch (e) {
    if (e.code === 'ENOENT') return {};
    throw new Error(`Kan ${ADVERTENTIES} niet lezen: ${e.message}`);
  }
}

export async function bewaarAdvertenties(alles) {
  await mkdir(MAP, { recursive: true, mode: 0o700 });
  await writeFile(`${ADVERTENTIES}.nieuw`, JSON.stringify(alles, null, 2), { mode: 0o600 });
  await rename(`${ADVERTENTIES}.nieuw`, ADVERTENTIES);
}
