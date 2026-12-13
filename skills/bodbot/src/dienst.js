// Draait op de achtergrond zolang de computer aanstaat. Na opnieuw opstarten
// begint hij niet vanzelf: dan is "start" nodig.
import { spawn, execFile } from 'node:child_process';
import { mkdir, open, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { MAP } from './opslag.js';

const PID = path.join(MAP, 'dienst.json');
const LOG = path.join(MAP, 'bodbot.log');
const HOOFD = fileURLToPath(new URL('../bodbot.js', import.meta.url));
const VAN = 8, TOT = 22, MINUTEN = 15, MAX_FOUTEN = 3;
const pauze = (ms) => new Promise((r) => setTimeout(r, ms));
const nu = () => new Date().toLocaleString('nl-NL');

// De tekst gaat als los argument mee en wordt dus nooit als script uitgevoerd.
export function meld(titel, tekst) {
  const [prog, args] = process.platform === 'darwin'
    ? ['osascript', ['-e', 'on run argv', '-e', 'display notification (item 2 of argv) with title (item 1 of argv) sound name "Glass"', '-e', 'end run', `Bodbot: ${titel}`, tekst]]
    : ['notify-send', [`Bodbot: ${titel}`, tekst]];
  return new Promise((klaar) => execFile(prog, args, (fout) => klaar(!fout)));
}

async function lopend() {
  let gegevens;
  try { gegevens = JSON.parse(await readFile(PID, 'utf8')); } catch { return null; }
  // Een oud nummer kan na herstarten van een ander programma zijn: controleer dat.
  const opdracht = await new Promise((k) => execFile('ps', ['-p', String(gegevens.pid), '-o', 'command='], (f, uit) => k(f ? '' : uit)));
  return opdracht.includes('bodbot.js waak') ? gegevens : null;
}

export async function start() {
  if (process.platform === 'win32') throw new Error('Vanzelf draaien werkt nog niet op Windows. Gebruik "live" voor één ronde.');
  if (await lopend()) { console.log('Bodbot draait al.'); return; }
  await mkdir(MAP, { recursive: true, mode: 0o700 });
  const grootte = await stat(LOG).then((s) => s.size, () => 0);
  const log = await open(LOG, grootte > 1_000_000 ? 'w' : 'a', 0o600);
  const kind = spawn(process.execPath, [HOOFD, 'waak'], { detached: true, stdio: ['ignore', log.fd, log.fd] });
  await new Promise((ok, mis) => { kind.once('spawn', ok); kind.once('error', mis); });
  await writeFile(PID, JSON.stringify({ pid: kind.pid, sinds: nu() }), { mode: 0o600 });
  kind.unref();
  await log.close();
  console.log(`Bodbot draait. Hij kijkt elk kwartier tussen ${VAN} en ${TOT} uur, zolang deze computer wakker is.\nStoppen: node bodbot.js stop. Logboek: ${LOG}`);
}

export async function stop() {
  const l = await lopend();
  if (l) process.kill(l.pid, 'SIGTERM');
  for (let i = 0; i < 40 && await lopend(); i++) await pauze(250);
  if (await lopend()) throw new Error(`Stoppen lukt niet. Sluit proces ${l.pid} zelf af.`);
  await rm(PID, { force: true });
  console.log(l ? 'Bodbot is gestopt.' : 'Bodbot draaide niet.');
}

export async function status() {
  const l = await lopend();
  console.log(l ? `Bodbot draait sinds ${l.sinds}.` : 'Bodbot draait niet.');
  const log = await readFile(LOG, 'utf8').catch(() => '');
  if (log) console.log(`\nLaatste regels uit het logboek:\n${log.trimEnd().split('\n').slice(-15).join('\n')}`);
}

export const binnenUren = (d = new Date()) => d.getHours() >= VAN && d.getHours() < TOT;

export async function waak(ronde, { slaap = pauze, waarschuw = meld, open: isOpen = binnenUren } = {}) {
  let fouten = 0;
  for (;;) {
    if (isOpen()) {
      console.log(`\n=== ${nu()}`);
      try {
        for (const m of await ronde() ?? []) await waarschuw(m.titel, m.tekst);
        fouten = 0;
      } catch (e) {
        fouten++;
        console.error(`Fout: ${e.message}`);
        if (e.definitief || fouten >= MAX_FOUTEN) {
          await waarschuw('gestopt', e.message);
          throw new Error('Bodbot is gestopt. Los de fout op en voer "start" opnieuw uit.');
        }
      }
    }
    await slaap((MINUTEN + Math.random() * 3) * 60_000);
  }
}
