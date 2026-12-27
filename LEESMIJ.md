# Ocean Motion – de app (versie 0.1, 6 december 2026)

## 27-12-2026: app 0.5.0 bij firmware 6.4.6

- **Standaardgolven** (Bron, bovenaan): 13 vaste golven uit het menu Replay > Presets van de kist, met Nederlandse naam en uitleg.
  Zeven ervan zitten al in 6.4.5; de zes andere vragen 6.4.6. Ontbreekt een golf in de kist, dan zegt de app dat.
- De strook bovenaan noemt geen firmwaregetal meer: dat leek op de versie van de kist.

## 9-12-2026 (avond): app 0.4.0 bij firmware 6.4.5

- **Factor per lier** (Afstellen → Lieren → Factor in de kist): lezen, zetten, en "Reken uit met mijn meting"
  (nieuw = factor die in de kist stond × gemeten factor). Gaat rechtstreeks via Bluetooth (`K?`, `K5=2.15`), niet via de knop.
  Alleen als de boei gepauzeerd is. Vraagt firmware 6.4.5; oudere firmware antwoordt niet en de app zegt dat.
- Firmware 6.4.5 start met de metingen van 9-12 als factor: 1,23 1,02 1,12 1,15 2,15 0,60 1,10 0,73.
- Getest tegen de demo-kist (130 + 8 controles). Nog niet op de echte kist.

## 9-12-2026 (later): app 0.3.1

- **Lieren → Wat je mat** kan nu ook **toeren van de spoel** tellen. De app zegt hoeveel toeren er horen (100 mm = 3,2 toeren,
  want de firmware rekent met een spoel van 10 mm). Toeren hangen niet af van de draadlagen op de spoel.
- Bij lengte van de lijn geldt 0,95 tot 1,30 als normaal (dikkere spoel door 2 m draad in lagen); bij toeren moet het binnen 10 % liggen.

## Stand 9-12-2026: app 0.3.0 bij firmware 6.4.4

- **Zelf verbinden:** de app zoekt 4 seconden. Vindt ze precies één kist, dan verbindt ze meteen (geen Android-venster meer
  waar je op de regel moest tikken). Vindt ze er meer, dan komt het venster wel. Vindt ze niets: duidelijke melding.
- **Vaste sleutel:** elke nieuwe APK installeert over de vorige heen. Eén laatste keer: 0.2.0 verwijderen, dan 0.3.0 installeren.
- **Scherm blijft aan** zolang de app met de echte kist verbonden is.
- Het versienummer staat onderaan in het verbindingsvenster.
- Getest: 130 controles tegen de Demo-kist, plus een proef van het zoeken met 1, 2 en 0 kisten (nagebootst). Nog niet op de echte kist.

## Stand 8-12-2026: app 0.2.0 bij firmware 6.4.4

- **Op de echte kist gezien (7-12 en 8-12):** verbinden via Bluetooth vanaf de tablet, het scherm meelezen, het menu bedienen,
  de richtingstest en het spannen via de app.
- **Nieuw in 0.2.0, alleen getest tegen de Demo-kist (130 controles), nog NIET op de echte kist:**
  - **Play / Pauze** bovenaan op elk scherm. Firmware 6.4.4 start de zee nooit vanzelf: na opstarten en na spannen wacht de boei.
  - **Afstellen → Lieren werkt nu op de echte kist**: één lier 5 / 25 / 100 mm in of uit, blijven winden met Stop, een richting
    omkeren. De app bedient daarvoor het menu **Winch by hand** van de kist. De richting wordt in de kist bewaard en de app leest
    ze terug van het scherm ("Lees ze uit de kist").
  - Afsluiten van de lieren: "dit is nul" (boei op het blokje, alle 8 strak) of alle 8 opnieuw spannen.
  - Na de richtingstest vraagt de kist of ze mag spannen; het is geen verplichting meer.
- **Vraagt firmware 6.4.4.** Met oudere firmware melden Lieren en Pauze dat het menu of de pauze niet gevonden werd.
- **Nog open (0.2.0):** vaste ondertekening van de APK, het scherm wakker houden tijdens
  Afstellen (beide opgelost in 0.3.0), echte golfgegevens, en de rechtstreekse opdrachten van protocol v2 (factor per lier, instellingen, slapen).

Dag Andries. Dit is de eerste werkende versie van je app. Lees eerst dit stukje, het is belangrijk.

## Eerlijk vooraf

- **Niets hiervan is getest op je echte kist.** Firmware 6.4.0 (de eerste met Bluetooth) is nog niet gebouwd en staat nog niet op de print.
  De app is getest tegen een nagebootste kist die in de app zelf zit: de **Demo-kist**. Die volgt de broncode van firmware 6.4.0 zo
  trouw mogelijk, maar een nabootsing is geen bewijs.
- **De APK is hier niet gebouwd.** Dat gebeurt bij GitHub (uitleg hieronder). Het Android-project is hier wel aangemaakt en nagekeken,
  maar de eigenlijke bouw kon ik niet draaien. De eerste bouw kan dus een fout geven; stuur me dan de rode regels uit het logboek.
- **Er is nog geen koppelcode.** Wie binnen ongeveer 10 meter deze app heeft, kan met de kist verbinden. Zo is het afgesproken tot het nieuwe scherm erin zit.
- **Golfhoogtes in de app zijn voorbeelden**, geen metingen. De app haalt nog niets op van het internet. Overal waar dat zo is, staat er "voorbeeld" bij.
- Alles wat je echte kist nog niet kan, staat grijs met het etiket **"nog niet in de kist (firmware volgt)"**.

## Wat kan je er morgen mee (met firmware 6.4.0)

| Tabblad | Wat het doet |
|---|---|
| **Bedienen** | Het ronde scherm en de draaiknop op je telefoon: ◀, ▶, Druk, Lang. Met de Nederlandse uitleg eronder. |
| **Afstellen** | Stap voor stap: richtingen leren (met een tekening van de kist), lijnen spannen, blokje weg. Snel naar een plek in het menu. Lieren testen, andere tests, en een logboek dat je kan kopiëren en doorsturen. |
| Zee, Maquette, Kaart, Bron, Geheugen, Kist | Werken volledig op de Demo-kist. Op de echte kist werkt wat via de knop kan: parkeren, een boei of vaste zee uit de kist kiezen, opnames, rusthoogte, helderheid, schermrichting, spannen bij de start, de update-stand starten. |

Zonder verbinding draait de app vanzelf op de Demo-kist. Bovenaan zie je altijd met welke kist je praat: oranje bolletje = Demo-kist, groen = je echte kist.

## Eerst even proberen, zonder iets te installeren

Open het bestand **`demo-enkel-bestand.html`** op je pc (dubbelklik, in Chrome of Edge). Dat is de hele app in één bestand, op de Demo-kist.
Tik rechtsboven op "Demo-kist" om een andere start te kiezen ("eerste start" laat het hele afstellen zien, "4 × sneller" spaart wachttijd).

## De app op je Samsung zetten (APK via GitHub)

Je hebt geen Android Studio nodig. GitHub bouwt de app voor jou. Reken op een half uur voor de eerste keer.

### 1. Maak een GitHub-account
1. Ga op je pc naar **github.com** en kies **Sign up**.
2. Vul je e-mailadres in, kies een wachtwoord en een gebruikersnaam. Bevestig met de code uit de mail.
3. Het gratis account is genoeg.

### 2. Maak een opslagplaats (repository)
1. Klik rechtsboven op **+** en dan **New repository**.
2. Naam: `ocean-motion-app`.
3. Kies **Private** (alleen jij ziet het).
4. Laat de rest zoals het staat en klik **Create repository**.

### 3. Zet de map erin
1. Klik op de nieuwe pagina op de link **uploading an existing file**.
2. Open op je pc de map `ocean-motion-app`. Selecteer **alles wat erin zit** (Ctrl+A) en sleep het naar het venster van GitHub.
   Het bestand `package.json` moet bovenaan in de lijst staan, niet in een map `ocean-motion-app/`.
3. Wacht tot alles geladen is en klik onderaan op **Commit changes**.
4. **Kijk na of de map `.github` er staat.** Die begint met een punt en gaat bij het slepen soms niet mee. Staat ze er niet:
   klik **Add file → Create new file**, typ als naam `.github/workflows/apk.yml`, plak de inhoud van dat bestand uit de map op je pc erin, en klik **Commit changes**.

### 4. Laat GitHub de app bouwen
1. Klik bovenaan op het tabblad **Actions**. Vraagt GitHub of je werkstromen wil toestaan, zeg ja.
2. Je ziet **APK bouwen** lopen (geel bolletje). Dat duurt 5 tot 10 minuten. Start het niet vanzelf: klik links op **APK bouwen** en rechts op **Run workflow**.
3. Groen vinkje = gelukt. Rood kruis = mislukt: klik erop, open de rode stap en stuur me de laatste twintig regels.

### 5. Haal de APK op
1. Klik op de gelukte bouw (de regel met het groene vinkje).
2. Helemaal onderaan staat **Artifacts** met **ocean-motion-apk**. Klik erop: je krijgt een zip-bestand.
3. In dat zip-bestand zit `app-debug.apk`. Zet dat op je telefoon (mail het naar jezelf, of via een USB-kabel, of open GitHub in Chrome op je telefoon en download het daar).

### 6. Installeer op de Samsung
1. Open op de telefoon **Mijn bestanden** en tik op `app-debug.apk` (pak eerst het zip-bestand uit als dat nog moet).
2. Samsung zegt dat het installeren van onbekende apps niet mag. Tik op **Instellingen** en zet **Toestaan van deze bron** aan. Ga terug en tik **Installeren**.
3. Vraagt Play Protect of je zeker bent: kies **Toch installeren**. Dat is normaal voor een app die niet uit de winkel komt.
4. **Bij een latere, nieuwe versie**: verwijder eerst de oude app en installeer dan de nieuwe. Elke bouw bij GitHub krijgt een andere
   ondertekening, en Android weigert anders met "App niet geïnstalleerd". (Dat kan later opgelost worden met een vaste sleutel.)

### 7. Verbind met de kist
1. Zet de schakelaar van de kist aan. Zet Bluetooth aan op je telefoon. Blijf binnen 10 meter.
2. Open **Ocean Motion**. Tik rechtsboven op **Demo-kist** en dan op **Zoek mijn kist via Bluetooth**.
3. Android vraagt één keer toestemming voor **Apparaten in de buurt**: kies **Toestaan**. (Op Android 11 of ouder vraagt hij **Locatie**; dat is daar nodig om Bluetooth-toestellen te vinden.)
4. Kies **Ocean Motion** met vier tekens erachter. Het bolletje wordt groen en onder **Bedienen** verschijnt het scherm van je kist.
5. Zie je de kist niet: tik op **Niet gevonden? Zoek breder**.

## De eerste keer met de echte kist: zo zou ik het doen

1. Ga naar **Bedienen**. Staat er wat je verwacht? Tik op ◀ of ▶ en kijk of het scherm op je telefoon mee verandert. Draai ook eens aan de echte knop.
2. Werkt dat, ga dan naar **Afstellen** en tik op **Begin: richtingen, spannen, blokje weg**.
3. Hou het blokje bij de hand. Blijf erbij: de app kan niet zien wat de boei doet, alleen wat de kist op haar scherm zet.
4. Loopt er iets mis: de schakelaar van de kist is altijd de noodstop. Daarna vraagt de kist bij het opstarten of ze opnieuw moet spannen.
5. Kopieer achteraf het logboek (Afstellen → Logboek → Kopieer als tekst) en stuur het me.

## Wat er in de map zit

| | |
|---|---|
| `www/` | de app zelf: `index.html`, `css/`, `js/` |
| `www/js/link.js` | de verbinding: Bluetooth in de APK, Web Bluetooth in Chrome, of de Demo-kist |
| `www/js/sim-fw.js` | de Demo-kist: firmware 6.4.0 nagebootst (schermen en knop) |
| `www/js/screen.js`, `knob.js` | het scherm lezen en vertalen; veilig aan de knop draaien |
| `www/js/box.js` | één plek voor alle opdrachten aan de kist, met de volledige Demo-kist en de echte kist |
| `www/js/remote.js`, `wizard.js`, `tests.js`, `app.js`, `start.js` | de schermen |
| `package.json`, `package-lock.json`, `capacitor.config.json`, `src/`, `tools/` | het Android-jasje (Capacitor 8.3.8, Bluetooth-plugin 8.4.0) |
| `.github/workflows/apk.yml` | het recept waarmee GitHub de APK bouwt |
| `PROTOCOL.md` | wat firmware 6.4.0 over Bluetooth doet |
| `PROTOCOL-v2-voorstel.md` | wat de firmware moet kunnen om de hele app echt te laten werken |
| `tests/e2e.py`, `test-screenshots/` | de test in een echte browser op telefoonmaat, en de schermafdrukken ervan |
| `demo-enkel-bestand.html` | de hele app in één bestand, om te proberen of te tonen |

## Wat ik niet weet of niet kon nagaan

- Of firmware 6.4.0 bouwt en zich op de echte print gedraagt zoals de broncode doet vermoeden.
- Of de APK bij GitHub zonder fout bouwt, en of Bluetooth op jouw Samsung meteen werkt (toestemmingen verschillen per Android-versie).
- De namen van de boeien en vaste zeeën in de Demo-kist zijn verzonnen: de echte lijst staat in een firmwarebestand dat ik niet had.
- "Rechts" en "links" in de tekening: ik ging ervan uit dat je vóór de kist staat, bij scherm en knop. Klopt dat niet, zeg het.
- De lettertypes komen van Google Fonts. Zonder internet gebruikt de telefoon een gewoon lettertype; alles blijft werken.
- De schermen houden je telefoon niet wakker. Valt het scherm in slaap tijdens het afstellen, tik het weer aan: de kist wacht.
