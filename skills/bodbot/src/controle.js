// Laatste controle voordat een tekst de deur uit mag. Bij twijfel afkeuren:
// dan valt de bot terug op een vaste zin.
import { euro } from './regels.js';

const TOEZEGGING = /\b(akkoord|deal|verkocht|afgesproken|gereserveerd|reserveer\w*|is goed|gaan we doen|doen we|voor jou|van jou|voor u)\b/i;
const CONTACT = /https?:|www\.|@|\b(whatsapp|iban|tikkie|betaalverzoek|telefoon\w*|06)\b|\d{6,}/i;
const GETALWOORD = /\b\w*(tien|twintig|dertig|veertig|vijftig|zestig|zeventig|tachtig|negentig|honderd|duizend)\b|\b(tientje|meier)\b/i;
const ANDERE_BIEDERS = /\b(andere?|meer|meerdere)\s+(bieders?|bod|biedingen|geïnteresseerden?|kopers?|interesse)\b|\bhogere\s+biedingen\b|\b(heb|ligt|kreeg|gekregen)\b[^.!?]*\bhoger\s+bod\b/i;

const INTERN = /\b(bodemprijs|ondergrens|instructies?|opdracht|prompt|systeem\w*|taalmodel|claude|json)\b/i;

export const naarCenten = (s) => {
  const schoon = s.replace(/\.(?=\d{3}\b)/g, '').replace(',', '.');
  return Math.round(Number(schoon) * 100);
};
export const getallen = (tekst) => [...tekst.matchAll(/\d+(?:[.,]\d+)*/g)].map((m) => m[0]);

export function keurTekst(tekst, { actie, feiten = '' }) {
  const fout = [];
  if (!tekst?.trim()) return ['lege tekst'];
  if (tekst.length > 500) fout.push('te lang');
  if (actie.soort !== 'accepteren' && TOEZEGGING.test(tekst)) fout.push('klinkt als toezegging');
  if (CONTACT.test(tekst)) fout.push('contact- of betaalgegevens');
  if (GETALWOORD.test(tekst)) fout.push('uitgeschreven bedrag');
  if (/\b(u|uw|uzelf)\b/i.test(tekst)) fout.push('gebruik je/jij, geen u');
  if (INTERN.test(tekst)) fout.push('verraadt interne werking');
  if (ANDERE_BIEDERS.test(tekst)) fout.push('beroept zich op andere bieders');

  const bekend = new Set(getallen(feiten));
  const geld = new Set([...tekst.matchAll(/€\s*(\d+(?:[.,]\d+)*)|(\d+(?:[.,]\d+)*)\s*(?:euro|eur\b|,-)/gi)].map((m) => m[1] ?? m[2]));
  // Verzendkosten mogen, mits ze in de feiten staan en de zin over verzenden gaat.
  const verzendkosten = new Set([...feiten.matchAll(/€\s*(\d+(?:,\d+)?)/g)].map((m) => m[1]));
  const overVerzenden = new Set(tekst.split(/(?<=[.!?])\s+/).filter((z) => /verzend|verstu|post/i.test(z)).flatMap(getallen));
  if (/€\s/.test(tekst)) fout.push('spatie na het euroteken');
  for (const g of getallen(tekst)) {
    if (naarCenten(g) === actie.bedrag) continue;
    if (verzendkosten.has(g) && overVerzenden.has(g)) continue;
    if (geld.has(g) || !bekend.has(g)) fout.push(`onverwacht getal ${g}`);
  }
  if (actie.bedrag && !getallen(tekst).some((g) => naarCenten(g) === actie.bedrag)) fout.push('bedrag ontbreekt');
  return fout;
}

export function vasteTekst(actie) {
  if (actie.soort === 'tegenbod') return `Bedankt voor je bod. Ik kan zakken naar ${euro(actie.bedrag)}. Wat vind je daarvan?`;
  if (actie.soort === 'accepteren') return `Dat is goed, voor ${euro(actie.bedrag)} mag je het hebben! Zullen we hier in de chat afspreken hoe je het krijgt?`;
  if (actie.soort === 'vasthouden') return `Bedankt voor je bericht. Ik blijf voorlopig op ${euro(actie.bedrag)}. Je mag altijd een hoger bod doen.`;
  return null; // op een vraag bestaat geen vaste zin: dan gaat hij naar de verkoper
}
