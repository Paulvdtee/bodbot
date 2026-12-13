# Bodbot

Een skill voor Claude Code die onderhandelt over je eigen Marktplaats-advertenties. Jij stelt een geheime bodemprijs in, de bot doet de tegenbiedingen en jij beslist over de verkoop.

**Proefversie:** de bot leest berichten en laat zien wat hij zou antwoorden. Versturen kan hij nog niet.

## Hoe het werkt

Gewone code bepaalt elk bedrag. Claude leest wat de bieder bedoelt en schrijft het antwoord, maar krijgt je bodemprijs nooit te zien. Daarna controleert code of er geen ander bedrag, toezegging of contactgegeven in de tekst staat.

## Installeren

Nodig: Claude Code, Node 20.11 of nieuwer en Google Chrome. Alleen getest op een Mac.

Zet de map `skills/bodbot` in `~/.claude/skills/` en vraag Claude: "zet bodbot op".

## Lees dit eerst

- Dit is geen product van Marktplaats en er is geen officiële koppeling. De bot leest mee in een Chrome-venster waarin jij bent ingelogd. Marktplaats kan je account beperken als het dat onredelijk gebruik vindt. Gebruik is op eigen risico.
- Berichten van bieders gaan naar Claude om te worden gelezen. Instellingen en je sessie blijven op je eigen computer, in `~/.bodbot`.
- Marktplaats kan de site wijzigen. Dan werkt de bot niet meer tot iemand hem aanpast.
