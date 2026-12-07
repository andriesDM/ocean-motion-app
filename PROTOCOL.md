# Ocean Motion – Bluetooth-protocol v1 (firmware 6.4.0)

Dit is wat firmware 6.4.0 (`ble.cpp`, `ui.cpp`) doet en wat de app (`www/js/link.js`, `knob.js`, `screen.js`) ervan gebruikt.
**Niets hiervan is getest op de echte kist**: firmware 6.4.0 is nog niet gebouwd of geladen. Getest is alleen tegen de
nagebootste firmware in de app (`www/js/sim-fw.js`).

## Verbinding

| | |
|---|---|
| Naam | `Ocean Motion XXXX` (4 hex-tekens uit het MAC-adres) |
| Service | Nordic UART, `6E400001-B5A3-F393-E0A9-E50E24DCCA9E` |
| RX (app schrijft) | `6E400002-…`, write of write-zonder-antwoord |
| TX (kist meldt) | `6E400003-…`, notify |
| Beveiliging | **geen**: geen koppelen, geen code, geen versleuteling. Wie binnen ± 10 m is, kan verbinden. Afspraak tot het nieuwe scherm erin zit. |

## App → kist: één teken per handeling

| Teken | Betekenis |
|---|---|
| `L` | knop één klik naar links |
| `R` | knop één klik naar rechts |
| `P` | kort drukken |
| `H` | lang drukken (1 s) |
| `?` | stuur het huidige scherm opnieuw (de kist antwoordt na ± 0,6 s) |

Wat de knop doet (firmware 6.3.7 en later): in een menu is rechts = omlaag, links = omhoog, drukken = kiezen,
lang drukken = terug; het menu loopt rond. Op het speelscherm opent lang drukken het menu en opent draaien de boeienlijst.
Bij een ja/nee-vraag is **links = JA, rechts = NEE**, drukken bevestigt. In de richtingstest herhaalt lang drukken de beweging.

## Kist → app: het scherm als tekst

UTF-8, in notify-stukjes van 20 bytes, afgesloten met een regel die alleen `~` bevat. De kist stuurt alleen als de tekst verandert,
na een `?`, en 0,6 s na het verbinden.

| Scherm | Tekst |
|---|---|
| start | `OCEAN MOTION <versie>` |
| spelen | `PLAYING: <boei>` / `wave X.X m, period Y s` |
| menu | `MENU: <titel>` en per regel 6 spaties + tekst; de gekozen regel begint met `  --> ` |
| waarde | `SET: <titel>` / 2 spaties + waarde / hint |
| voortgang | `<titel>  NN %` (twee spaties, NN in tientallen) / regel |
| melding, QR | `<titel>` / regel 1 / regel 2 |
| ja/nee | melding met als regel 2 `> YES <    no` of `yes    > NO <` |
| richtingsvraag | `<naam van de lijn>` / `shorter? > YES <  no` of `shorter?  yes  > NO <` / `hold 1 s = again` |

De 8 lijnen: `TOP right-back`, `TOP left-back`, `TOP left-front`, `TOP right-front`, `DECK right-back`, `DECK left-back`,
`DECK left-front`, `DECK right-front`.

## Hoe de app ermee omgaat

- **Nooit blind op tijd.** Na elke klik wacht de app op het nieuwe scherm. Reden, uit de broncode: de firmware leest de knop niet
  terwijl ze tekent of een motor beweegt, en `runMenu`/`editValue` tellen meerdere klikken in één ronde als één klik. Bij het begin
  van een vraag gooit ze oude klikken en drukken weg.
- Ja/nee: de app stuurt `L` of `R`, wacht tot het scherm de keuze toont, en stuurt dan pas `P`.
- Naar een menuregel: klik per klik, langs de kortste kant, telkens het scherm controleren. Klopt het scherm niet, dan stopt de
  reeks met een melding.
- Tekens over een stukjesgrens (é, ð) worden correct samengevoegd.

## Bekende zwakke punten van v1 (zie ook PROTOCOL-v2-voorstel.md)

1. Geen beveiliging.
2. Geen controlegetal of lengte: een verloren stukje geeft een verminkt scherm dat de app niet kan herkennen.
3. De app kent de toestand alleen uit de schermtekst: geen richting, temperatuur, ventilator, versie (behalve bij het opstarten), rusthoogte, richtingstekens.
4. Een `H` of een draai die niemand "opeet" blijft in de firmware staan (`longEvt_`, `encCount_`) en doet later iets onverwachts:
   terug op het speelscherm opent hij dan het menu of de boeienlijst. De app stuurt daarom geen losse `H`/`L`/`R` op schermen waar ze niets doen,
   maar de gebruiker kan dat via Bedienen wel.
5. Instelschermen (`SET:`) hebben geen "terug zonder bewaren".
6. `inject()` wordt vanuit de Bluetooth-taak aangeroepen en verhoogt `encCount_` zonder vergrendeling, terwijl de knop-interrupt hetzelfde getal wijzigt.
7. Eén lier los bewegen kan niet; alleen binnen "Motor directions" (15 mm in, daarna terug).
