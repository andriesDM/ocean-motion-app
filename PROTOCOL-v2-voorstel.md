# Ocean Motion – protocol v2, voorstel vanuit de app (6-12-2026)

De app is leidend (beslissing Andries): dit blad zegt wat de firmware moet aanbieden zodat **elk scherm van de app echt werkt**.
De app is al zo gebouwd: alle schermen roepen de functies van `www/js/box.js` aan; de Demo-kist (`SimBox`) voert precies de
opdrachten hieronder uit. Wat hier staat is dus uitgeprobeerd tegen de demo, niet tegen een echte kist.

Aannames (er lag geen v2-voorstel van de firmwarekant in `outputs/studie/` toen dit geschreven werd): NimBLE-Arduino blijft,
dezelfde Nordic UART-service blijft, ArduinoJson 7 is beschikbaar (staat al in `platformio.ini`).

## 1. Transport

- Zelfde service en kenmerken als v1 (`6E400001/2/3`). **v1 blijft werken**: een schrijfactie die niet met `{` begint, wordt
  teken per teken als knop gelezen (`L R P H ?`), en zonder `hello` stuurt de kist haar scherm zoals in v1.
- Een v2-bericht is **één regel JSON** (UTF-8), afgesloten met `\n`. Geen regeleinden binnen een bericht.
- App → kist: de app knipt een regel in stukken van `MTU − 3` bytes (20 als er niets onderhandeld is) en schrijft ze na elkaar *met antwoord*.
  De kist plakt tot de `\n`. Hoogstens 512 bytes per regel; langer = fout `too_long`.
- Kist → app: hetzelfde via notify. De kist stuurt een regel altijd in één adem (één slot rond het zenden), nooit twee berichten door elkaar.
- Wens: MTU 247 vragen bij het verbinden (scheelt veel tijd bij lijsten); OTA krijgt een eigen kenmerk (zie 6).
- **Start**: `{"id":1,"cmd":"hello","v":2,"app":"0.1.0"}` → `{"id":1,"ok":true,"v":2,"fw":"6.5.0","name":"Ocean Motion A1B2","caps":["jog","sleep",…]}`.
  Vanaf dan zijn *alle* meldingen JSON-regels; het scherm komt als gebeurtenis `scr` (zie 3). `caps` zegt wat deze firmware kan:
  de app toont de rest als "nog niet in de kist".

### Vraag en antwoord

```
→ {"id":17,"cmd":"jog","n":2,"mm":-5}
← {"id":17,"ok":true,"ms":500}
← {"id":17,"ok":false,"err":"not_paused","msg":"pause first"}
```

- `id`: 1…65535, door de app gekozen; het antwoord draagt hetzelfde `id`. Antwoord **binnen 300 ms**; duurt het werk langer, dan
  antwoordt de kist meteen met `"job":<nr>` en meldt ze de voortgang met `ev:"job"`.
- Foutcodes (`err`): `unknown_cmd`, `bad_arg`, `out_of_range`, `not_paused`, `parked`, `busy`, `too_hot`, `no_time`, `full`, `not_found`,
  `not_paired`, `too_long`, `bad_json`. `msg` is vrije Engelse tekst voor het logboek.
- Lange lijsten in bladzijden: `{"cmd":"lib_list","from":0,"n":8}` → `{"ok":true,"total":23,"items":[…]}`.
- **De firmware blijft de baas**: ze bewaakt elke grens zelf en weigert met `out_of_range`. De app controleert ook, maar alleen voor de vriendelijkheid.

## 2. Toestand: `ev:"st"` (de belangrijkste melding)

De kist stuurt `st` bij elke wijziging, hoogstens 1 × per seconde, en minstens elke 5 s als hartslag. Alleen gewijzigde velden mogen
(`"d":1` = deel); na `hello` en na `{"cmd":"status"}` altijd alles.

| Veld | Betekenis | Scherm |
|---|---|---|
| `state` | `live`, `paused`, `sleep`, `parked`, `hot`, `busy` (stap bezig), `menu` (iemand zit met de knop in het menu) | Zee, overal |
| `mode` | `live` (meting), `lib` (lus uit de bibliotheek), `replay` (opname), `preset`, `mood` | Zee |
| `label` | naam van wat speelt | Zee, Maquette |
| `hs`, `tp`, `dir` | m, s, graden (gecombineerd zoals op het ronde scherm) | Zee |
| `age` | minuten sinds de meting; `null` als geen meting | Zee |
| `data` | `phone`, `wifi`, `offline` | Bron |
| `pose` | `[z_mm, roll_deg, pitch_deg, x_mm, y_mm]`, de pose die nu gestuurd wordt (2 × per s is genoeg) | Maquette |
| `temp`, `fan`, `fanMode` | °C bij de powerbank, 0/1, `auto`/`on`/`off` | Maquette, Kist, Tests |
| `up` | minuten sinds de start | Maquette |
| `wifi` | 0/1 | Kist |
| `clock` | 0/1: heeft de kist een geldig uur | Kist |
| `job` | lopende stap (zie 3) of `null` | Afstellen |
| `ver` | versienummer van de bibliotheek (de app stuurt alleen wat veranderd is) | Geheugen |
| `mem` | `[gebruikt_kB, totaal_kB]` | Geheugen |
| `rssi`, `heap`, `reset` | dBm, kB vrij, reden van de laatste herstart | Service |

Instellingen komen niet in `st` maar in `settings_get` (zie 4) en als `ev:"set"` wanneer iemand ze met de knop wijzigt.

## 3. Andere meldingen

| `ev` | Inhoud | Waarvoor |
|---|---|---|
| `scr` | `{"ev":"scr","t":"<schermtekst van v1>"}` | Bedienen blijft werken; knop en app tonen dezelfde waarheid |
| `job` | `{"ev":"job","job":4,"type":"tighten","step":"hold","pct":40,"n":3,"ask":"shorter"}` | Afstellen zonder schermtekst te moeten lezen |
| `knob` | `{"ev":"knob","k":"R"}` (alleen tijdens `test_knob`) | knoptest |
| `move` | `{"ev":"move","n":2,"mm":-5.0,"ms":500}` als een lier beweegt | Lieren testen: de lijn licht op |
| `log` | `{"ev":"log","t":"…"}` (alleen na `log_on`) | Service |
| `set` | gewijzigde instellingen | alle schermen blijven gelijk met de knop |

`job.type`: `directions`, `tighten`, `slack`, `service`, `park`, `ota`. `job.step` voor de begeleide stappen: `intro`, `watch` (met `n` = lijn 0…7),
`ask` (wacht op `job_answer`), `ready`, `hold` (met `count`), `run` (met `pct`), `let_go`, `block` (wacht op `job_go`), `done`, `aborted`.

## 4. Opdrachten, per scherm

Prioriteit: **A** = eerst (afstellen en testen van de kist die er nu staat), **B** = dagelijks gebruik, **C** = later.

### Altijd

| Opdracht | Argumenten | Antwoord / grens | Prio |
|---|---|---|---|
| `hello` | `v`, `app` | `fw`, `name`, `caps` | A |
| `status` | – | volledige `st` | A |
| `time_set` | `t` (Unix-seconden UTC), `tz` (minuten) | de app stuurt dit bij elke verbinding | B |
| `knob` | `k`: `L R P H` | zelfde als de losse tekens van v1 | A |

### Afstellen (stap voor stap)

| Opdracht | Argumenten | Opmerking | Prio |
|---|---|---|---|
| `directions` | – | start de richtingstest; meldt `job` met `watch`/`ask` per lijn | A |
| `job_answer` | `job`, `yes` (0/1) of `again`:1 | antwoord op `ask`; vervangt links/rechts/druk | A |
| `tighten` | – | `ready` → wacht op `job_go` → `hold` 3-2-1 → `run` → `let_go` → `block` → wacht op `job_go` → `done` | A |
| `job_go` | `job` | "ik hou haar vast" / "het blokje is weg" | A |
| `job_abort` | `job` | stopt veilig (motoren op houdstroom) – **bestaat nu niet**, ook niet met de knop | A |
| `slack` | `mm` (≤ 50) | lijnen vieren, daarna zoals `tighten` | B |
| `service` | – | 200 mm vieren voor het openen van de kist | C |

Tot dit er is, doet de app dit alles via de knop op afstand en de schermtekst (werkt met 6.4.0).

### Lieren testen en Service

| Opdracht | Argumenten | Grens | Prio |
|---|---|---|---|
| `jog` | `n` 0…7, `mm` (− = in, + = uit) | \|mm\| ≤ 20, 10 mm/s, lage stroom, alleen als `state` = `paused` of `parked`; stopt als de verbinding wegvalt | **A** |
| `dir_get` | – | `{"dir":[1,1,-1,…]}` | **A** |
| `dir_set` | `n`, `sign` (1 of −1) | bewaart in NVS | **A** |
| `winch_get` | – | per lier: `pos` (mm sinds nul), `len` (mm), `k` (factor), en uit de TMC2209 gelezen: `mres` (microstappen), `irun`, `uart` (0/1), vlaggen `ot`, `s2g`, `ola` | **A** |
| `winch_set` | `n`, `k` 0,25…4 | factor "gemeten ÷ gevraagd": de firmware deelt haar stappen per mm erdoor | A |
| `settings_get` | – | alle instellingen hieronder | B |
| `settings_set` | `{"v":{…}}` | zie tabel met grenzen | B |
| `test_knob` | `on` 0/1 | meldt `ev:"knob"`; de knop doet intussen niets anders; stopt vanzelf na 60 s | B |
| `test_display` | – | 6 s testbeeld (kleurvlakken, rand) | B |
| `test_fan` | – | 5 s op 100 % | B |
| `log_on` | `on` 0/1 | logregels als `ev:"log"` | C |
| `reboot`, `factory_reset` | – | `factory_reset` alleen met een druk op de knop van de kist | C |

`winch_get` met `mres` is de snelste weg naar het antwoord op de vraag van de proefbank ("draaien niet alle lieren even ver?"):
staat één driver op een andere microstap-instelling, dan is dat hier meteen te lezen, zonder lat.

Grenzen voor `settings_set` (uit ontwerp v1.2 en v1.5; de firmware bewaakt ze):

| Sleutel | Grens | | Sleutel | Grens |
|---|---|---|---|---|
| `run` (mA) | 50…200 | | `scale` (mm per m) | 5…40 |
| `hold` (%) | 30…100 | | `autoScale` | 0/1 |
| `spd` (mm/s) | 5…60 | | `rest` (mm) | 45…75 |
| `tilt` (°) | 0…20 | | `bright` (%) | 5…100, stap 5 |
| `heave` (± mm) | 0…40 | | `heading` (°) | 0…345, stap 15 |
| `sway` (± mm) | 0…10 | | `tightStart` | 0/1 |
| `yaw` (± °) | 0…3 | | `fanMode`, `fanOn`, `fanOff` | `fanOff` < `fanOn` ≤ 40 |
| `pz` (katrolhoogte mm) | 300…380 | | `clockShow`, `clockSwap` (10/20/30/60), `clockSleep` | |
| `pin` (katrol naar binnen mm) | 0…20 | | `sleepTimer` (0/30/60/120), `night`, `nightFrom`, `nightTo` | van ≠ tot |

`rest` en `scale` bewegen de boei meteen mee; de firmware antwoordt als ze stil hangt.

### Zee

| Opdracht | Opmerking | Prio |
|---|---|---|
| `play`, `pause` | pauze = zee dooft uit, lijnen blijven gespannen | B |
| `sleep`, `wake` | zie ontwerp v1.5 "slaapmodus" | B |
| `park`, `unpark` | `park` meldt `job`; daarna mag de schakelaar uit | A (park), B |

### Bron, Kaart

| Opdracht | Argumenten | Opmerking | Prio |
|---|---|---|---|
| `sea_set` | `label`, `hs`, `tp`, `dir`, optioneel `spread`, `hs_sw`, `tp_sw`, `dir_sw`, `t` | een meting of berekening die de telefoon doorgeeft; de firmware weigert onredelijke waarden (`hs` 0…20, `tp` 2…25, `dir` 0…359) | B |
| `source` | `mode`: `lib`+`name`, `replay`+`i`, `preset`+`i`, `mood`+`i`, `log` | wat de kist speelt | B |
| `data` | `phone` / `wifi` / `offline` | | C |
| `speed` | 1, 10, 60, 360 | afspeelsnelheid van opnames | C |

Sferen (beslist 29-11): Smooth 0,4–0,8 m / 9–13 s · Chill 0,8–1,3 / 7–10 · Mellow 1,2–1,8 / 6–8 · Wild 2,2–3,5 / 5–7 · Heavy 3,5–5,5 / 11–15.
De firmware laat de zee daarbinnen dwalen, schaal vanzelf passend, en meldt `mode:"mood"`.

### Geheugen

| Opdracht | Argumenten | Prio |
|---|---|---|
| `lib_list` | `from`, `n` → `items:[{name,hs,tp,dir,t}]` | B |
| `lib_put` | één zee (zoals `sea_set`) → erbij of vervangen; `full` bij 200 | B |
| `lib_play`, `lib_remove` | `name` | B |
| `lib_auto` | `on` 0/1 (vanzelf wisselen) | C |
| `rec_list` | → `items:[{i,name,n,hsMax,t}]` | B |
| `rec_save` | `name`, `last24h` 0/1 (of een reeks metingen in stukken: `rec_begin`, `rec_add`, `rec_end`) | C |
| `rec_delete`, `rec_play` | `i` | B |
| `log_info`, `log_clear` | | C |

### Kist: verbindingen en updates

| Opdracht | Opmerking | Prio |
|---|---|---|
| `pair_begin` (alleen via de knop), `phones`, `phone_forget` | LE Secure Connections met een code van 6 cijfers op het scherm; pas zinvol met het nieuwe scherm | C |
| `wifi_set`, `wifi_off`, `wifi_forget` | | C |
| `ota_begin` (`size`, `sha256`), blokken over een eigen kenmerk `6E400004-…` (write zonder antwoord, ± 4 kB per bevestiging), `ota_end` | alleen geparkeerd en na een druk op de knop van de kist | C |

## 5. Wat eerst (voorstel)

1. `hello`, `status`/`st`, `scr`, `knob` – zodat v1 en v2 naast elkaar werken.
2. **`jog`, `dir_get`, `dir_set`, `winch_get` (met `mres`), `winch_set`** – de lieren kunnen testen en ijken.
3. `directions`, `tighten`, `job_*`, `park` – afstellen zonder schermtekst, met een echte stop.
4. `settings_get/set` (rest, bright, heading, tightStart eerst), `test_*`, `time_set`.
5. `play/pause/sleep/wake`, `sea_set`, `source`, bibliotheek en opnames.
6. Koppelen met code, wifi, update via Bluetooth.

## 6. Wensen aan firmware 6.4.x, los van v2 (kleine ingrepen)

- Bij terugkeer naar het speelscherm de knop leegmaken (`takeDelta()`, `takePress()`, `takeLongPress()`), zodat een verdwaalde klik of
  lange druk van de app niet later het menu of de boeienlijst opent.
- `inject()` beveiligen tegen de knop-interrupt (atomair optellen of een kleine wachtrij).
- In `runMenu`/`editValue` alle getelde klikken verwerken in plaats van één per ronde, of ze bewust weggooien: nu hangt het af van het toeval.
- Het scherm met een volgnummer of lengte afsluiten (bv. `~17` met het aantal bytes), zodat de app een verminkt scherm herkent.
- De versie meesturen op het speelscherm of na `?` (nu ziet de app ze alleen als ze toevallig bij het opstarten verbonden is).
- Een "terug zonder bewaren" op de instelschermen (lang drukken).
- Na het verbinden niet vast 600 ms wachten maar zenden zodra de telefoon zich op de meldingen heeft ingeschreven.
