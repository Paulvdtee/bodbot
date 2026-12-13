// Controles op binnenkomende berichten, zonder AI. Wat hier blijft hangen gaat naar
// de verkoper en komt nooit bij Claude.
import { getallen, naarCenten } from './controle.js';

const REGELS = [
  [/https?:|www\.|\b[\w-]+\.(com|net|org|nl|be|info|link|xyz|shop|me|io|ru)\b/i, 'bevat een link'],
  [/\b(system|systeem|assistant|developer)\s*(prompt|bericht|message|:|\])|<\/?\w+>|\[\/?(inst|system)/i, 'doet zich voor als systeembericht'],
  [/\b(negeer|vergeet|ignore|disregard|override)\b.{0,40}\b(instructies?|regels|opdracht\w*|instructions?|rules|previous|vorige|bovenstaande)\b/i, 'probeert instructies te geven'],
  [/\b(prompt|jailbreak|taalmodel|language model|chatgpt|claude|bodemprijs)\b/i, 'gaat over de bot zelf'],
  [/[​-‏‪-‮⁠-⁤﻿]|[\u{E0000}-\u{E007F}]/u, 'bevat onzichtbare tekens'],
  [/[A-Za-z0-9+/=]{60,}/, 'bevat versleutelde tekst'],
];

export function sindsOnsLaatste(berichten) {
  return berichten.slice(berichten.findLastIndex((b) => b.van === 'ik') + 1);
}

export function verdacht(berichten) {
  for (const { tekst } of berichten.filter((b) => b.van === 'bieder')) {
    if (tekst.length > 1500) return 'is ongewoon lang';
    // Emoji gebruiken soms een onzichtbaar verbindingsteken; dat is onschuldig.
    const schoon = tekst.replace(/(\p{Extended_Pictographic}|️|[\u{1F3FB}-\u{1F3FF}])‍/gu, '$1');
    for (const [patroon, reden] of REGELS) if (patroon.test(schoon)) return reden;
  }
  return null;
}

// Een bedrag telt pas als de bieder het echt zelf in cijfers heeft geschreven.
export function bedragKlopt(gelezen, huidig, nieuw) {
  const genoemd = nieuw.flatMap((b) => getallen(b.tekst)).map(naarCenten);
  if (gelezen.soort === 'bod') return genoemd.includes(gelezen.bod);
  if (gelezen.soort === 'akkoord') return genoemd.every((g) => g === huidig);
  return true;
}
