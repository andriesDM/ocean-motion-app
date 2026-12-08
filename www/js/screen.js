/* Ocean Motion – wat de kist op haar ronde scherm toont, als tekst (protocol v1).
   Dit bestand leest die tekst (parse) en vertaalt ze naar het Nederlands (nl).
   De Engelse teksten komen letterlijk uit firmware 6.4.4 (main.cpp, ui.cpp). */
(function (OM) {
  "use strict";

  const LINE_NAME = ["TOP right-back", "TOP left-back", "TOP left-front", "TOP right-front",
                     "DECK right-back", "DECK left-back", "DECK left-front", "DECK right-front"];
  const LINE_NL = ["toplijn rechtsachter", "toplijn linksachter", "toplijn linksvoor", "toplijn rechtsvoor",
                   "deklijn rechtsachter", "deklijn linksachter", "deklijn linksvoor", "deklijn rechtsvoor"];
  const MAIN_MENU = ["Choose buoy", "Rest height", "Motion gain", "Brightness", "Display faces",
                     "Tighten lines", "Slack lines", "Motor directions", "Winch by hand", "Service (open box)", "Forget Wi-Fi",
                     "Online / Offline", "Replay", "Replay speed", "Save this sea", "Save last 24 h",
                     "Delete recording", "Tighten at start", "Park & switch off", "Update firmware", "Back"];

  /* Vertalingen van vaste teksten. Namen van boeien en opnames blijven zoals ze zijn. */
  const T = {
    /* menutitels */
    "Settings": "Instellingen", "Buoy": "Boei kiezen", "Replay": "Afspelen uit het geheugen", "Recordings": "Opnames",
    "Presets": "Vaste zeeën", "Delete which?": "Welke opname wissen?",
    /* hoofdmenu */
    "Choose buoy": "Boei kiezen", "Rest height": "Rusthoogte", "Motion gain": "Sterkte van de beweging",
    "Brightness": "Helderheid van het scherm", "Display faces": "Richting waarin het scherm kijkt",
    "Tighten lines": "Lijnen spannen", "Slack lines": "Lijnen wat vieren", "Motor directions": "Draairichting van de motoren",
    "Winch by hand": "Eén lier met de hand winden", "Flip direction": "Richting omkeren", "Taut on block?": "Strak op het blok?",
    "Service (open box)": "Service (kist openen)", "Forget Wi-Fi": "Wifi vergeten", "Online / Offline": "Online / offline",
    "Replay speed": "Afspeelsnelheid", "Save this sea": "Bewaar deze zee", "Save last 24 h": "Bewaar de laatste 24 uur",
    "Delete recording": "Opname wissen", "Tighten at start": "Spannen bij elke start", "Park & switch off": "Parkeren en uitzetten",
    "Update firmware": "Firmware bijwerken", "Back": "Terug",
    /* submenu's */
    "Last stored sea": "De laatst bewaarde zee", "History (time-lapse)": "Logboek, versneld", "Saved recordings": "Bewaarde opnames",
    "Real time": "Echte tijd", "10 x faster": "10 × sneller", "60 x faster": "60 × sneller", "360 x (1 day in 4 min)": "360 × (1 dag in 4 minuten)",
    /* losse regels */
    "watch it now": "kijk nu naar deze lijn", "hold 1 s = again": "lang drukken = nog eens tonen",
    "turn to change, press to save": "draai om te veranderen, druk om te bewaren",
    "keep holding": "blijf vasthouden", "do not switch off": "niet uitzetten",
    "press = start": "druk = starten", "hold 1 s = back": "lang drukken = terug", "press = cancel": "druk = annuleren"
  };
  LINE_NAME.forEach((n, i) => { T[n] = LINE_NL[i]; });

  /* Bekende meldingen: herkend aan titel (en soms regel 1). nl = wat het betekent; knob = wat de knop nu doet. */
  const MSG = [
    { id: "first_start", t: "First start", nl: "Eerste start. Zet de boei in de cup van haar blokje.", knob: { P: "beginnen" } },
    { id: "dir_intro", t: "Motor directions", nl: "De kist test de draairichting van elke motor, lijn per lijn.", knob: { P: "starten", H: "terug naar het menu" } },
    { id: "tighten_ask", t: "Tighten lines", l1: "block under the buoy", nl: "Lijnen spannen. Schuif het blokje onder de boei.", knob: { P: "verder", H: "terug naar het menu" } },
    { id: "tighten_slide", t: "Tighten lines", l1: "slide the block", nl: "Lijnen spannen. Schuif het blokje onder de boei.", knob: { P: "verder" } },
    { id: "tighten_ready", t: "Tighten the lines", nl: "Zet de boei in de cup van het blokje en hou haar rechtop. Druk als je haar vast hebt.", knob: { P: "het spannen begint na 3 tellen" } },
    { id: "hold", t: "Hold the buoy", nl: "Hou de boei rechtop in haar cup. Het spannen begint zo.", knob: {} },
    { id: "let_go", t: "Let go now", nl: "Laat nu los. Alle 8 lijnen trekken.", knob: {} },
    { id: "almost", t: "Almost there", nl: "Bijna klaar. Neem het blokje weg en druk dan.", knob: { P: "het blokje is weg, de boei zakt naar haar rusthoogte" } },
    { id: "slack_done", t: "Slack lines", l1: "30 mm paid out", nl: "Alle lijnen zijn 30 mm gevierd. Druk als je klaar bent; daarna worden ze opnieuw gespannen.", knob: { P: "klaar, opnieuw spannen" } },
    { id: "service_pay", t: "Service", l1: "paying out 200 mm", nl: "Service: de kist viert 200 mm op alle 8 lijnen.", knob: {} },
    { id: "service_slack", t: "Lines are slack", nl: "De lijnen hangen los. Leg de boei op het dek en open de kist van onderen.", knob: {} },
    { id: "service_wait", t: "Service", l1: "when the box is closed", nl: "Service. Druk op de knop als de kist weer dicht is.", knob: { P: "de kist is dicht, verder" } },
    { id: "parked", t: "Parked", nl: "Geparkeerd. De boei hangt stil op haar rusthoogte.", knob: {} },
    { id: "too_warm", t: "Too warm", nl: "Te warm bij de powerbank. De motoren staan stil tot het afgekoeld is.", knob: {} },
    { id: "wifi_forgot", t: "Wi-Fi", l1: "forgotten", nl: "Het wifi-netwerk is vergeten. De kist start opnieuw.", knob: {} },
    { id: "wifi_conn", t: "Wi-Fi", l1: "connecting", nl: "De kist zoekt verbinding met de wifi.", knob: {} },
    { id: "wifi_setup", t: "Set up Wi-Fi", nl: "Wifi instellen: de kist toont een QR-code met een eigen netwerk en wachtwoord (de twee regels hieronder).", knob: {} },
    { id: "online", t: "Online", nl: "Online: de kist zoekt verbinding met de wifi.", knob: {} },
    { id: "no_wifi", t: "No Wi-Fi", nl: "Geen wifi gevonden.", knob: {} },
    { id: "offline", t: "Offline", nl: "Offline: wifi uit, de kist speelt uit haar geheugen.", knob: {} },
    { id: "nothing", t: "Nothing stored", nl: "Er is nog niets bewaard. Ga eerst online of kies een vaste zee.", knob: {} },
    { id: "no_rec", t: "No recordings", nl: "Er zijn geen opnames.", knob: {} },
    { id: "saved", t: "Saved", nl: "Bewaard in de kist.", knob: {} },
    { id: "not_saved", t: "Not saved", nl: "Niet bewaard. Misschien is het geheugen vol.", knob: {} },
    { id: "deleted", t: "Deleted", nl: "Gewist.", knob: {} },
    { id: "storage_err", t: "Storage error", nl: "Fout in het geheugen van de kist.", knob: {} },
    { id: "updated", t: "Updated", nl: "De nieuwe firmware staat erop. De kist start opnieuw.", knob: {} },
    { id: "update_failed", t: "Update failed", nl: "De update is mislukt. De oude firmware blijft staan.", knob: { P: "verder" } },
    { id: "update_qr", t: "Update", nl: "Update-stand. De twee regels hieronder zeggen waar je de update naartoe stuurt (adres, of wifi-naam en wachtwoord).", knob: { P: "annuleren (als de kist 'press = cancel' toont)" } }
  ];
  const PARKED_L1 = { "switch off now,": "Je mag de schakelaar nu uitzetten, of druk om verder te gaan.", "too warm (>45 C)": "Te warm (meer dan 45 °C). De kist koelt af.", "starting Wi-Fi": "De wifi start voor de update." };
  const YESNO = {
    "Power was lost": "De stroom viel weg terwijl de boei bewoog. De lijnen opnieuw spannen?",
    "Update firmware": "Firmware bijwerken. De boei parkeert eerst. Doorgaan?",
    "Tighten at start": null, /* hangt af van regel 1 */
    "Flip direction": "De richting van deze lier omkeren en bewaren in de kist?",
    "Taut on block?": "Staat de boei op het blokje en zijn alle 8 lijnen strak? Dan neemt de kist deze stand als nulpunt, zonder te winden.",
    "Tighten lines": null /* hangt af van regel 1 */
  };

  function tr(s) { return Object.prototype.hasOwnProperty.call(T, s) ? T[s] : null; }

  /* Tekst van één scherm -> voorwerp met soort (kind) en velden. Onbekende tekst wordt 'message' of 'text'. */
  function parse(text) {
    const raw = String(text == null ? "" : text).replace(/\r/g, "");
    const lines = raw.split("\n");
    const s = { raw, lines, kind: "text" };
    if (!raw.trim()) { s.kind = "empty"; return s; }
    let m;
    if ((m = /^OCEAN MOTION (.+)$/.exec(lines[0])) && lines.length === 1) { s.kind = "splash"; s.version = m[1]; return s; }
    if ((m = /^PLAYING: (.*)$/.exec(lines[0]))) {
      s.kind = "playing"; s.buoy = m[1];
      const w = /^wave (-?[\d.]+) m, period (-?[\d.]+) s$/.exec(lines[1] || "");
      s.hs = w ? parseFloat(w[1]) : null; s.tp = w ? parseFloat(w[2]) : null;
      s.paused = /^PAUSED/.test(lines[2] || "");      /* firmware 6.4.4: de zee wacht op een korte druk */
      return s;
    }
    if ((m = /^MENU: (.*)$/.exec(lines[0]))) {
      s.kind = "menu"; s.title = m[1]; s.items = []; s.sel = -1;
      for (let i = 1; i < lines.length; i++) {
        const L = lines[i];
        if (L.startsWith("  --> ")) { s.sel = s.items.length; s.items.push(L.slice(6)); }
        else if (L.startsWith("      ")) s.items.push(L.slice(6));
        else if (L.length) s.items.push(L.trim());
      }
      return s;
    }
    if ((m = /^SET: (.*)$/.exec(lines[0]))) {
      s.kind = "set"; s.title = m[1]; s.value = (lines[1] || "").trim(); s.hint = lines[2] || "";
      const n = /^(-?[\d.]+)\s*(.*)$/.exec(s.value); s.num = n ? parseFloat(n[1]) : null; s.unit = n ? n[2] : ""; return s;
    }
    if (lines.length <= 2 && (m = /^(.*) {2}(\d+) %$/.exec(lines[0]))) { s.kind = "progress"; s.title = m[1]; s.pct = +m[2]; s.line = lines[1] || ""; return s; }
    const l1 = lines[1] || "", l2 = lines[2] || "";
    /* richtingsvraag: titel = naam van de lijn, regel 1 = "shorter? > YES <  no" */
    if (/^shorter\?/.test(l1) && (/> YES </.test(l1) || /> NO </.test(l1))) {
      s.kind = "dirq"; s.lineName = lines[0]; s.lineIndex = LINE_NAME.indexOf(lines[0]); s.yes = /> YES </.test(l1); return s;
    }
    if ((m = /^Line (\d+)$/.exec(lines[0])) && l2 === "watch it now") { s.kind = "dirwatch"; s.n = +m[1]; s.lineName = l1; s.lineIndex = LINE_NAME.indexOf(l1); return s; }
    /* firmware 6.4.4, "Winch by hand": lier kiezen, stap kiezen, bewegen, blijven winden */
    if ((m = /^Winch (\d)  dir ([+-])$/.exec(lines[0]))) { s.kind = "winchsel"; s.n = +m[1]; s.lineIndex = s.n - 1; s.sign = m[2] === "-" ? -1 : 1; s.lineName = l1; return s; }
    if (LINE_NAME.indexOf(lines[0]) >= 0) {
      const li = LINE_NAME.indexOf(lines[0]);
      if (l2 === "turn=change  press=ok") { s.kind = "winchstep"; s.lineIndex = li; s.lineName = lines[0]; const q = /^step (\d+) mm$/.exec(l1); s.step = q ? +q[1] : 0; return s; }
      if (l1 === "left=in  right=out") { s.kind = "winchjog"; s.lineIndex = li; s.lineName = lines[0]; const q = /^moved ([+-]?\d+) mm$/.exec(l2); s.moved = q ? +q[1] : 0; return s; }
      if (l2 === "any tap = stop") { s.kind = "winchrun"; s.lineIndex = li; s.lineName = lines[0]; s.dir = /IN/.test(l1) ? "in" : "out"; return s; }
    }
    if (/> YES <\s+no/.test(l2) || /yes\s+> NO </.test(l2)) { s.kind = "yesno"; s.title = lines[0]; s.line1 = l1; s.yes = /> YES </.test(l2); return s; }
    s.kind = "message"; s.title = lines[0]; s.line1 = l1; s.line2 = l2;
    for (const k of MSG) { if (k.t === s.title && (!k.l1 || l1.startsWith(k.l1))) { s.id = k.id; break; } }
    if (s.id === "hold") s.count = parseInt(l2, 10) || null;
    return s;
  }

  /* Nederlandse uitleg bij een scherm: {title, text, knob:{L,R,P,H}} */
  function nl(s) {
    const o = { title: "", text: "", knob: {} };
    switch (s.kind) {
      case "empty": o.title = "Nog niets ontvangen"; o.text = "De kist heeft nog geen scherm gestuurd."; break;
      case "splash": o.title = "Startscherm"; o.text = "De kist start op. Firmware " + s.version + "."; break;
      case "playing":
        o.title = s.paused ? "De boei wacht (pauze)" : "De boei speelt"; o.text = s.buoy + (s.hs != null ? ": golven van " + String(s.hs).replace(".", ",") + " m, periode " + String(s.tp).replace(".", ",") + " s." : ".") + (s.paused ? " Ze hangt stil tot je op play tikt." : "");
        o.knob = { L: "boeienlijst openen", R: "boeienlijst openen", P: s.paused ? "play: de zee starten" : "pauze: de boei blijft staan", H: "menu openen (de boei wacht dan)" }; break;
      case "winchsel": o.title = "Lier " + s.n + ": " + (tr(s.lineName) || s.lineName); o.text = "Kies de lier die je met de hand wil winden. In de kist staat ze nu " + (s.sign < 0 ? "omgekeerd" : "op de gewone richting") + ".";
        o.knob = { L: "vorige lier", R: "volgende lier", P: "deze lier nemen", H: "klaar (de kist vraagt dan om te spannen)" }; break;
      case "winchstep": o.title = (tr(s.lineName) || s.lineName); o.text = "Hoeveel lijn per tik: " + (s.step ? s.step + " mm" : "blijven winden tot je opnieuw tikt") + ".";
        o.knob = { L: "andere stap", R: "andere stap", P: "deze stap nemen", H: "terug naar de keuze van de lier" }; break;
      case "winchjog": o.title = (tr(s.lineName) || s.lineName); o.text = "Links = inhalen (korter), rechts = vieren (langer). Tot nu bewogen: " + (s.moved > 0 ? "+" : "") + s.moved + " mm volgens de kist.";
        o.knob = { L: "inhalen (korter)", R: "vieren (langer)", P: "richting van deze lier omkeren (ze vraagt het eerst)", H: "andere lier" }; break;
      case "winchrun": o.title = (tr(s.lineName) || s.lineName); o.text = "De lier blijft " + (s.dir === "in" ? "opwinden" : "vieren") + ". Eén tik op om het even welke knop stopt haar.";
        o.knob = { L: "stop", R: "stop", P: "stop", H: "stop" }; break;
      case "menu":
        o.title = "Menu: " + (tr(s.title) || s.title);
        o.text = s.sel >= 0 ? "Gekozen regel: " + (tr(s.items[s.sel]) || s.items[s.sel]) + " (" + (s.sel + 1) + " van " + s.items.length + ")." : "";
        o.knob = { L: "één regel omhoog", R: "één regel omlaag", P: "deze regel kiezen", H: "terug" }; break;
      case "set":
        o.title = "Instellen: " + (tr(s.title) || s.title); o.text = "Waarde nu: " + s.value.replace(".", ",") + ". Draai om te veranderen, druk om te bewaren.";
        if (s.title === "Rest height") o.text += " De boei beweegt meteen mee naar de nieuwe hoogte.";
        o.knob = { L: "lager", R: "hoger", P: "bewaren" }; break;
      case "progress":
        o.title = (s.title === "Tightening" ? "De lijnen worden gespannen" : s.title === "Updating" ? "De firmware wordt bijgewerkt" : s.title) + ": " + s.pct + " %";
        o.text = tr(s.line) ? tr(s.line).charAt(0).toUpperCase() + tr(s.line).slice(1) + "." : s.line; break;
      case "dirwatch": o.title = "Lijn " + s.n + " van 8: " + (tr(s.lineName) || s.lineName); o.text = "De motor draait nu even. Kijk naar deze lijn: wordt ze korter of langer?"; break;
      case "dirq":
        o.title = (tr(s.lineName) || s.lineName); o.text = "Werd de lijn korter? Nu staat " + (s.yes ? "JA" : "NEE") + " gekozen.";
        o.knob = { L: "JA kiezen", R: "NEE kiezen", P: "bevestigen", H: "de beweging nog eens tonen" }; break;
      case "yesno": {
        let q = YESNO[s.title];
        if (s.title === "Tighten at start") q = /^is ON/.test(s.line1) ? "Spannen bij elke start staat AAN. Aan laten?" : "Spannen bij elke start staat UIT. Aanzetten?";
        if (s.title === "Tighten lines") q = /^wind all 8/.test(s.line1) ? "Je stopt met winden met de hand. Alle 8 lijnen nu opwinden en spannen op het blokje?" : "De richtingstest is klaar. Nu meteen alle lijnen spannen op het blokje?";
        o.title = tr(s.title) || s.title; o.text = (q || s.title + " – " + s.line1) + " Nu staat " + (s.yes ? "JA" : "NEE") + " gekozen.";
        o.knob = { L: "JA kiezen", R: "NEE kiezen", P: "bevestigen" }; break; }
      case "message": {
        const k = MSG.find(x => x.id === s.id);
        o.title = tr(s.title) || (k ? "" : s.title);
        if (k) { o.title = o.title || s.title; o.text = k.nl; o.knob = Object.assign({}, k.knob);
          if (s.id === "parked" && PARKED_L1[s.line1]) { o.text = "Geparkeerd. " + PARKED_L1[s.line1]; if (s.line1 === "switch off now,") o.knob = { P: "verder gaan zonder uit te zetten" }; }
          if (s.id === "hold" && s.count) o.text = "Hou de boei rechtop in haar cup. Nog " + s.count + "…";
          if (s.id === "saved" || s.id === "deleted") o.text += " (" + s.line1 + ")";
          if (s.id === "update_qr" || s.id === "wifi_setup") o.text += " Regel 1: " + s.line1 + " · regel 2: " + s.line2;
          if (s.id === "too_warm") o.text += " (" + s.line2 + ")";
        } else { o.title = s.title; o.text = "Deze melding ken ik nog niet. Ze staat hierboven zoals de kist ze stuurt."; }
        break; }
      default: o.title = "Onbekend scherm"; o.text = "Deze tekst ken ik nog niet. Ze staat hierboven zoals de kist ze stuurt.";
    }
    return o;
  }

  OM.Screen = { parse, nl, tr, LINE_NAME, LINE_NL, MAIN_MENU };
})(window.OM = window.OM || {});
