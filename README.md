# Meritpärmen

En svensk CV-byggare. Besökaren svarar på en fråga i taget, klickar i det som stämmer, ser CV:t växa fram på en A4-sida bredvid och laddar ner en PDF. Den som vill kan ändra allt för hand i redigeraren. Inget konto, ingen server och inga anrop till tredje part.

## Kom igång

```sh
npm start      # http://localhost:8080
npm test       # enhetstester, kräver Node 22
```

Det finns inget byggsteg. Lägg upp mappen som den är på valfri statisk webbplats, till exempel GitHub Pages, Netlify eller Cloudflare Pages.

## Så hänger det ihop

| Fil | Gör |
| --- | --- |
| `index.html`, `js/landing.js` | Startsidan |
| `skapa/index.html`, `js/skapa.js` | Frågorna |
| `redigera/index.html`, `js/editor.js` | Redigeraren |
| `js/app.js` | Det som frågorna och redigeraren delar: spara, meddelanden, menyn Arkiv |
| `js/bank.js` | Yrken, arbetsuppgifter, kunskaper och utbildningar att välja mellan |
| `js/write.js` | Skriver profiltexten av svaren. Regler, ingen AI. |
| `js/model.js` | Datamodell, mallar, färger, svenska och engelska rubriker, granskning. Ingen DOM. |
| `js/render.js`, `css/cv.css` | Bygger A4-sidor och bryter dem. Används överallt där ett CV visas. |
| `js/pdf.js` | Läser av de färdiga sidorna och skriver en PDF med markerbar text |

**Ny mall:** lägg till den i `TEMPLATES` i `js/model.js` med grupp, färg och typsnitt, och skriv `.cv--namn` i `css/cv.css`. Ändra antalet i rubriken i `index.html`. Läs kommentaren överst i `cv.css` om vad PDF-exporten klarar.

**Nytt yrke:** lägg till det i `FIELDS` i `js/bank.js` med minst sex arbetsuppgifter, skrivna som substantiv.

**Byta namn på sajten:** sök efter `Meritpärmen` i `index.html`, `skapa/index.html`, `redigera/index.html`, `js/` och `README.md`.

## Bra att veta

- Uppgifterna ligger i `localStorage` i besökarens webbläsare. De flyttas mellan datorer med Arkiv, Spara som fil.
- Typsnitten täcker latinska tecken. Skriver någon till exempel arabiska eller kyrilliska erbjuds utskrift till PDF i stället.
- Fonterna finns som `woff2` för webben och `woff` för PDF:en, eftersom fontkit inte kan plocka ut enskilda tecken ur `woff2`. Lägger du till ett typsnitt: lägg `woff2`-filerna i `fonts/`, kör `python3 tools/make-pdf-fonts.py` och lägg till det i `css/fonts.css` och `FONTS`.

Typsnitten är licensierade under SIL OFL, pdf-lib och fontkit under MIT. Licenserna ligger i `fonts/` och `vendor/`.
