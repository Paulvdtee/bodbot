// Bedoeld voor wie de uitvoer leest. Draait de bot vanuit Claude Code of op de
// achtergrond, dan leest een AI met gereedschappen mee. Die krijgt nooit de
// letterlijke tekst van een bieder, alleen een samenvatting in onze woorden.
import { euro } from './regels.js';

const SOORT = {
  bod: 'doet een bod', akkoord: 'gaat akkoord', prijsvraag: 'vraagt naar de prijs', vraag: 'stelt een vraag',
  afhaken: 'haakt af', praatje: 'maakt een praatje', verdacht: 'stuurt iets verdachts', persoonlijk: 'vraagt iets persoonlijks',
};

export function naam(ruw) {
  return String(ruw ?? '').replace(/\s+/g, ' ').replace(/[^\p{L} .'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 20).trim() || 'onbekend';
}

export function bericht(tekst, gelezen, isMens = process.stdout.isTTY === true) {
  if (isMens) return `Bieder: ${String(tekst).replace(/[\p{Cc}\p{Cf}]+/gu, ' ')}`;
  const wat = SOORT[gelezen?.soort] ?? 'stuurt een bericht';
  const bod = Number.isSafeInteger(gelezen?.bod) ? ` (${euro(gelezen.bod)})` : '';
  return `Bieder ${wat}${bod}. De tekst staat op Marktplaats.`;
}
