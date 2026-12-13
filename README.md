# Bodbot

Een skill voor Claude Code die onderhandelt over je eigen Marktplaats-advertenties. Jij stelt een geheime bodemprijs in, de bot doet de tegenbiedingen en jij beslist over de verkoop.

**Vroege versie:** `proef` laat zien wat de bot zou antwoorden, `live` doet één ronde echt. Hij draait nog niet vanzelf door en stuurt nog geen meldingen.

## Hoe het werkt

Gewone code bepaalt elk bedrag. Claude leest wat de bieder bedoelt en schrijft het antwoord, maar krijgt je bodemprijs nooit te zien. Daarna controleert code of er geen ander bedrag, ongewenste toezegging of contactgegeven in de tekst staat.

Bieders kunnen proberen de bot te misleiden. Verdachte berichten gaan daarom meteen naar jou, Claude kan niets op je computer uitvoeren, en een bod telt alleen als het bedrag echt in het bericht staat. Waterdicht is dat nooit: zet `--verkopen ja` alleen aan bij een bodemprijs waar je achter staat.

## Installeren

Nodig: Claude Code, Node 20.11 of nieuwer en Google Chrome. Alleen getest op een Mac.

Zet de map `skills/bodbot` in `~/.claude/skills/` en vraag Claude: "zet bodbot op".

## Lees dit eerst

- Dit is geen product van Marktplaats en er is geen officiële koppeling. De bot leest mee in een Chrome-venster waarin jij bent ingelogd. Marktplaats kan je account beperken als het dat onredelijk gebruik vindt. Gebruik is op eigen risico.
- Berichten van bieders gaan naar Claude om te worden gelezen. Instellingen en je sessie blijven op je eigen computer, in `~/.bodbot`.
- Marktplaats kan de site wijzigen. Dan werkt de bot niet meer tot iemand hem aanpast.
