# Meritpärmen

En svensk byggare för CV:n och personliga brev. Besökaren svarar på en fråga i taget, klickar i det som stämmer, ser CV:t växa fram på en A4-sida bredvid och laddar ner en PDF. Den som vill kan ändra allt för hand i redigeraren. Brevet skrivs på samma sätt, hämtar uppgifter från CV:t och får samma utseende. Allt samlas i en pärm där man kan ha flera CV:n och brev. Inget konto, och inget av det lämnar webbläsaren.

Sajten går att köra på två sätt: gratis, som vanliga filer på till exempel GitHub Pages, eller med betalning, bakom en liten server. Se [Ta betalt](#ta-betalt).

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
| `skapa/index.html`, `js/skapa.js` | Frågorna om CV:t |
| `brev/index.html`, `js/brev.js` | Frågorna om det personliga brevet |
| `js/flow.js` | Motorn som båda frågesidorna delar |
| `parm/index.html`, `js/parm.js` | Din pärm: öppna, byt namn, kopiera och ta bort |
| `js/library.js` | Läser och sparar CV:n och brev i webbläsaren |
| `js/letter.js` | Skriver brevet av svaren. Regler, ingen AI. |
| `redigera/index.html`, `js/editor.js` | Redigeraren |
| `js/app.js` | Det som frågorna och redigeraren delar: spara, meddelanden, menyn Arkiv |
| `js/bank.js` | Yrken, arbetsuppgifter, kunskaper och utbildningar att välja mellan |
| `js/write.js` | Skriver profiltexten av svaren. Regler, ingen AI. |
| `js/model.js` | Datamodell, mallar, färger, svenska och engelska rubriker, granskning. Ingen DOM. |
| `js/render.js`, `css/cv.css` | Bygger A4-sidor och bryter dem. Används överallt där ett CV visas. |
| `server/pdf.js` | Körs i webbläsaren. Läser av de färdiga sidorna och skriver en PDF med markerbar text |
| `js/mode.js`, `js/prices.js`, `js/shop.js` | Gratis eller betalt, priser, kassan och vad som är upplåst |
| `js/protect.js` | Förhandsvisningen före betalning: en bild med inbränd vattenstämpel |
| `server/worker.js`, `wrangler.jsonc` | Servern för betalning och dess inställningar |
| `villkor/index.html`, `js/villkor.js` | Köpvillkor och ångerfunktion |

**Ny mall:** lägg till den i `TEMPLATES` i `js/model.js` med grupp, färg och typsnitt, och skriv `.cv--namn` i `css/cv.css`. Ändra antalet i rubriken i `index.html`. Läs kommentaren överst i `cv.css` om vad PDF-exporten klarar.

**Nytt yrke:** lägg till det i `FIELDS` i `js/bank.js` med minst sex arbetsuppgifter, skrivna som substantiv.

**Byta namn på sajten:** sök efter `Meritpärmen` i `index.html`, `skapa/`, `brev/`, `parm/`, `redigera/`, `villkor/`, `js/`, `server/` och `README.md`.

## Ta betalt

Betalningen sköts av [Stripe](https://stripe.com) och servern är en [Cloudflare Worker](https://developers.cloudflare.com/workers/) som också visar sajten. Det finns ingen databas: Stripe vet vem som har betalat.

**Prova utan konton.** Sajten på GitHub Pages står i testläge: den visar priser, vattenstämpel och en låtsaskassa, och en gul rad överst säger att inga pengar dras. `?testkop=av` efter adressen ger gratisversionen i den fliken. Sätt `TEST_MODE` till `false` i `js/mode.js` för att stänga av testläget för alla.

**Prova med Stripe på din dator.** Skapa ett Stripe-konto, kopiera den hemliga testnyckeln (`sk_test_…`) och lägg den i filen `.dev.vars` (den hamnar inte i git):

```sh
echo 'STRIPE_SECRET_KEY="sk_test_…"' > .dev.vars
npm run paid      # http://localhost:8787
```

Betala med kortnummer `4242 4242 4242 4242`.

**Lägg ut den.**

1. Fyll i `SELLER_…` och priserna i `wrangler.jsonc`. Med en riktig Stripe-nyckel vägrar servern att ta betalt tills alla säljaruppgifter finns.
2. `npx wrangler deploy`
3. `npx wrangler secret put STRIPE_SECRET_KEY` och klistra in nyckeln.
4. I Stripe: slå på Swish och kort under Payment methods, och e-postkvitton för både betalningar och återbetalningar under Customer emails. Kunden behöver kvittot, för där står koden.
5. Stäng av GitHub Pages och gör repot privat. Annars finns gratisversionen kvar, och vem som helst kan hämta PDF-koden.

**Så fungerar det**

- Priserna står i `wrangler.jsonc`: `PRICE_CV`, `PRICE_BREV`, `PRICE_PAKET` (ett av varje) och `PRICE_SUB`.
- Ett enstaka köp hör till ett CV eller brev (dess `id`) och gäller i `CV_DAYS` dagar. En kopia får ett nytt id och betalas för sig. Den som har betalat kan ändra fritt i det under tiden, för servern ser aldrig innehållet.
- Ett paket hör till ett CV och ett brev. Finns inte det ena än sparas platsen i webbläsaren och används för nästa som skapas.
- Abonnemanget gäller alla CV:n och brev tills det sägs upp. Swish fungerar inte för abonnemang, bara kort och liknande.
- Varje köp får en kod. Den låser upp köpet i en annan webbläsare.
- En återbetalning i Stripe stänger av köpet direkt.

**Vad skyddet klarar.** Före betalning visas CV:t som en bild i låg upplösning med vattenstämpeln inbränd. Högerklick, markering och utskrift ger inget användbart, och en skärmbild får med vattenstämpeln. PDF-koden lämnas bara ut till den som har betalat. Men sidan ritas i besökarens webbläsare, så den som kan programmera kan plocka fram ett rent CV. Ska det bli omöjligt måste sidorna ritas på servern, och då måste CV:t skickas dit.

## Bra att veta

- Uppgifterna ligger i `localStorage` i besökarens webbläsare. De flyttas mellan datorer med Arkiv, Spara som fil. Ett CV från tiden då det bara gick att ha ett flyttas in i pärmen automatiskt.
- Typsnitten täcker latinska tecken. Skriver någon till exempel arabiska eller kyrilliska erbjuds utskrift till PDF i stället.
- Fonterna finns som `woff2` för webben och `woff` för PDF:en, eftersom fontkit inte kan plocka ut enskilda tecken ur `woff2`. Lägger du till ett typsnitt: lägg `woff2`-filerna i `fonts/`, kör `python3 tools/make-pdf-fonts.py` och lägg till det i `css/fonts.css` och `FONTS`.

Typsnitten är licensierade under SIL OFL, pdf-lib och fontkit under MIT. Licenserna ligger i `fonts/` och `vendor/`.
