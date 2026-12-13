<img src="assets/logo.svg" alt="Bodbot: een knipogend prijskaartje met een euroteken als oog" width="140">

# Bodbot

Een skill voor Claude Code die met bieders onderhandelt over je eigen Marktplaats-advertenties. Jij stelt een geheime bodemprijs in. De bot doet de tegenbiedingen, altijd vriendelijk en met je/jij.

> Bieder: Hoi, zou je hem voor 80 euro willen verkopen?
> Bodbot: Hoi, bedankt voor je bod! Dat vind ik net wat te weinig voor deze tafel, maar voor €110 mag je hem hebben. Wat denk je?

(Uit de meegeleverde simulatie, met een verzonnen tafel en een verzonnen bieder.)

## Lees dit eerst

Dit is een hobbyproject, geen product van Marktplaats.

- **Je account:** er is geen officiële koppeling voor particulieren. De bot leest en antwoordt via een eigen Chrome-profiel waarin jij bent ingelogd. De voorwaarden noemen dit niet, maar Marktplaats mag je account beperken bij gebruik dat het onredelijk vindt. Dat risico is voor jou.
- **Een ja is een ja:** standaard meldt de bot een goed bod alleen aan jou. Zet je `--verkopen ja` aan, dan zegt hij de verkoop zelf toe, en dat kan bindend zijn.
- **Privacy:** berichten van bieders gaan naar Claude om te worden gelezen, via jouw eigen abonnement. Instellingen en je sessie blijven op je computer, in `~/.bodbot`. In die map zit je ingelogde Marktplaats-sessie: deel of kopieer hem nooit.
- **Hij kan stukgaan:** verandert Marktplaats de site, dan werkt hij niet meer tot iemand hem aanpast.

## Installeren

Nodig: een Mac, Claude Code (ingelogd), Node 21 of nieuwer en Google Chrome. Op Linux en Windows is hij niet getest; op Windows werkt vanzelf draaien niet.

Typ in Claude Code:

```
/plugin marketplace add Paulvdtee/bodbot
/plugin install bodbot@bodbot
```

Start Claude Code opnieuw en zeg: **zet bodbot op**. Claude helpt je met inloggen, bodemprijzen en een proef waarbij niets wordt verstuurd.

## Wat hij doet

- Kijkt elk kwartier tussen 8 en 22 uur, zolang je computer wakker is. Na opnieuw opstarten moet je hem zelf weer starten.
- Leest omschrijving, kenmerken en verzendkosten uit je advertentie.
- Zakt alleen als de bieder omhoog gaat, en nooit onder je bodemprijs.
- Stopt met andere bieders zodra er een deal ligt.
- Stuurt je een melding bij een deal, een vraag die hij niet kan beantwoorden of een verdacht bericht. Adres, afspraak en betaling regel je zelf.

Hij is nog jong: een tegenbod is uitgebreid getest met verzonnen bieders, maar nog niet in een echt gesprek. Begin dus met `proef`.

Biedingen via de aparte biedknop op Marktplaats ziet hij nog niet, alleen chatberichten.

## Prompt injection

Bieders zullen proberen de bot te misleiden. Daarom:

- beslist gewone code over elk bedrag, niet Claude;
- heeft de Claude die berichten leest geen gereedschappen, en kent die je bodemprijs niet;
- krijgt de Claude Code-sessie waarmee je de bot bedient alleen een samenvatting te zien, nooit de letterlijke tekst van een bieder;
- gaan links, nep-systeemteksten en onzichtbare tekens meteen naar jou;
- telt een bod alleen als het bedrag in cijfers in het bericht staat;
- wordt elk antwoord voor verzending gecontroleerd op bedragen, toezeggingen en contactgegevens.

Waterdicht is dat niet. Vind je een gat, maak dan een issue aan.

## Stoppen en verwijderen

Zeg "stop bodbot", of voer in de map van de skill `node bodbot.js stop` uit. Verwijder daarna `~/.bodbot` om alle gegevens en de login te wissen.
