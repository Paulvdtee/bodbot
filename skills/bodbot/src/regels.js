// De onderhandelregels. Pure code, geen AI. Alle bedragen zijn hele eurocenten.
// Claude beslist hier niets over en krijgt de bodemprijs nooit te zien.

const MAX_CONCESSIES = 3;
const STAP = [0.35, 0.5, 0.7]; // deel van het gat dat we per ronde toegeven

// Rondt naar boven af op een gewoon bedrag, zodat afronden nooit onder de bodem komt.
export function rondOp(centen) {
  const stap = centen < 5000 ? 100 : centen < 50000 ? 500 : 1000;
  return Math.ceil(centen / stap) * stap;
}

export function controleerAdvertentie({ vraagprijs, bodem }) {
  for (const [naam, b] of Object.entries({ vraagprijs, bodem })) {
    if (!Number.isSafeInteger(b) || b <= 0) throw new Error(`${naam} moet een positief bedrag in centen zijn`);
  }
  if (bodem > vraagprijs) throw new Error('bodem ligt boven de vraagprijs');
}

export const nieuweStand = () => ({ onsAanbod: null, hoogsteBod: null, concessies: 0, klaar: false });

const meld = (stand, reden, deal = false) => ({ actie: { soort: 'melden', reden, deal }, stand: { ...stand, klaar: true } });

// Alleen als de verkoper dit per advertentie heeft aangezet ("verkopen").
const accepteer = (stand, bedrag) => ({ actie: { soort: 'accepteren', bedrag }, stand: { ...stand, klaar: true } });

// gelezen: { soort, bod, antwoordbaar }
// soort: bod | akkoord | prijsvraag | vraag | afhaken | praatje | verdacht | persoonlijk
export function beslis(advertentie, stand, gelezen) {
  controleerAdvertentie(advertentie);
  const { vraagprijs, bodem, verkopen = false } = advertentie;
  const huidig = stand.onsAanbod ?? vraagprijs;

  if (stand.klaar) return { actie: { soort: 'niets', reden: 'ligt al bij de verkoper' }, stand };

  switch (gelezen.soort) {
    case 'verdacht': return meld(stand, 'Dit bericht lijkt verdacht. Er is niets geantwoord.');
    case 'persoonlijk': return meld(stand, gelezen.bod
      ? `Biedt ${euro(gelezen.bod)} en vraagt iets dat je zelf moet beantwoorden.`
      : 'Deze persoon vraagt iets dat je zelf moet beantwoorden.');
    case 'akkoord': return verkopen && gelezen.antwoordbaar !== false
      ? accepteer(stand, huidig)
      : meld(stand, `Gaat akkoord met ${euro(huidig)}.`, true);
    case 'afhaken': return { actie: { soort: 'niets', reden: 'bieder haakt af' }, stand };
    case 'bod': break;
    case 'prijsvraag':
      return { actie: { soort: 'vasthouden', bedrag: huidig }, stand: { ...stand, onsAanbod: huidig } };
    case 'vraag':
    case 'praatje':
      return gelezen.antwoordbaar
        ? { actie: { soort: 'antwoorden' }, stand }
        : meld(stand, 'Stelt een vraag waarop ik het antwoord niet weet.');
    default: return meld(stand, 'Ik begrijp dit bericht niet.');
  }

  const bod = gelezen.bod;
  if (!Number.isSafeInteger(bod) || bod <= 0) return meld(stand, 'Doet een bod, maar het bedrag is onduidelijk.');
  if (gelezen.antwoordbaar === false) return meld(stand, `Biedt ${euro(bod)} en stelt een vraag waarop ik het antwoord niet weet.`);
  if (bod > vraagprijs) return meld(stand, `Biedt ${euro(bod)}, meer dan je vraagprijs. Kijk even of dat klopt.`);
  if (verkopen && bod >= bodem) return accepteer(stand, bod);
  if (bod >= huidig) return meld(stand, `Biedt ${euro(bod)}. Dat is minstens wat we vroegen.`, true);

  const verhoogd = stand.hoogsteBod === null || bod > stand.hoogsteBod;
  const volgende = { ...stand, onsAanbod: huidig, hoogsteBod: Math.max(bod, stand.hoogsteBod ?? 0) };

  // Wie niet verhoogt, krijgt geen lagere prijs. Zo kan niemand de bodem aftasten.
  const uitgepraat = !verhoogd || stand.concessies >= MAX_CONCESSIES;
  if (uitgepraat && bod >= bodem) {
    return meld(volgende, `Blijft op ${euro(bod)}. Dat is boven je bodem van ${euro(bodem)}.`, true);
  }
  if (uitgepraat || bod < vraagprijs / 2) {
    return { actie: { soort: 'vasthouden', bedrag: huidig }, stand: volgende };
  }

  const doel = Math.max(bod, bodem);
  const voorstel = Math.min(huidig, Math.max(bodem, rondOp(huidig - (huidig - doel) * STAP[stand.concessies])));
  if (voorstel <= bod) return meld(volgende, `Biedt ${euro(bod)}. Verder onderhandelen levert bijna niets op.`, true);
  if (voorstel === huidig) {
    return bod >= bodem
      ? meld(volgende, `Biedt ${euro(bod)}. Dat is boven je bodem van ${euro(bodem)}.`, true)
      : { actie: { soort: 'vasthouden', bedrag: huidig }, stand: volgende };
  }
  return {
    actie: { soort: 'tegenbod', bedrag: voorstel },
    stand: { ...volgende, onsAanbod: voorstel, concessies: stand.concessies + 1 },
  };
}

export function euro(centen) {
  return centen % 100 === 0 ? `€${centen / 100}` : `€${(centen / 100).toFixed(2).replace('.', ',')}`;
}
