/* Ocean Motion – tabblad Afstellen: begeleid door de schermen van de kist (nooit blind op tijd).
   Elke kaart hier hoort bij één scherm dat de kist toont. De knoppen sturen dezelfde tekens als de knop (L R P H). */
(function (OM) {
  "use strict";
  const $ = id => document.getElementById(id), Knob = OM.Knob, Link = OM.Link, Screen = OM.Screen, Box = OM.Box;
  const NL = Screen.LINE_NL;
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const btn = (txt, cls, fn) => { const b = el("button", "btn" + (cls ? " " + cls : ""), txt); b.type = "button"; b.onclick = fn; return b; };
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const now = () => { const d = new Date(); return String(d.getDate()).padStart(2, "0") + "-" + String(d.getMonth() + 1).padStart(2, "0") + " " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0") + ":" + String(d.getSeconds()).padStart(2, "0"); };
  function where(i) { const corner = NL[i].replace(/^(toplijn|deklijn) /, ""); return i < 4 ? "Toplijn: ze loopt over het katrolletje bovenaan de paal " + corner + " naar de rand van de vlotter." : "Deklijn: ze loopt van het oogje in het dek " + corner + " naar een arm van de boei."; }

  /* ---------- tekening: de kist van boven. Schets, niet op schaal. Voor = de kant met scherm en knop. ---------- */
  const NS = "http://www.w3.org/2000/svg";
  function svg(tag, attrs, txt) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (txt != null) e.textContent = txt; return e; }
  function Diagram(host, opts) {
    opts = opts || {};
    const root = svg("svg", { viewBox: "0 0 320 336", role: "img", "aria-label": "De kist van boven gezien, met de 8 lijnen. Voor is de kant met scherm en knop." });
    root.append(svg("rect", { x: 30, y: 26, width: 260, height: 260, rx: 14, fill: "#3f6f62", stroke: "#2c5146", "stroke-width": 2 }));
    root.append(svg("rect", { x: 30, y: 288, width: 260, height: 26, rx: 8, fill: "#2c5146" }));
    root.append(svg("circle", { cx: 138, cy: 301, r: 9, fill: "#081a2c", stroke: "#e6bd45", "stroke-width": 2 }));
    root.append(svg("circle", { cx: 184, cy: 301, r: 6.5, fill: "#b58a4a" }));
    root.append(svg("text", { x: 160, y: 329, class: "lbl" }, "VOOR: scherm en knop"));
    root.append(svg("text", { x: 160, y: 17, class: "lbl" }, "ACHTER"));
    root.append(svg("text", { x: 15, y: 158, class: "lbl", transform: "rotate(-90 15 158)" }, "LINKS"));
    root.append(svg("text", { x: 305, y: 158, class: "lbl", transform: "rotate(90 305 158)" }, "RECHTS"));
    const C = { x: 160, y: 156 }, P = [[262, 54], [58, 54], [58, 258], [262, 258]];   /* rechtsachter, linksachter, linksvoor, rechtsvoor */
    root.append(svg("circle", { cx: C.x, cy: C.y, r: 40, fill: "#f6c431", stroke: "#14181b", "stroke-width": 3 }));
    P.forEach(p => { const ux = (p[0] - C.x), uy = (p[1] - C.y), d = Math.hypot(ux, uy); root.append(svg("line", { x1: C.x, y1: C.y, x2: C.x + ux / d * 26, y2: C.y + uy / d * 26, stroke: "#14181b", "stroke-width": 5, "stroke-linecap": "round" })); });
    root.append(svg("circle", { cx: C.x, cy: C.y, r: 7, fill: "#14181b" }));
    const groups = [];
    const rot = (x, y, a) => { const c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; };
    for (let i = 0; i < 8; i++) {
      const p = P[i % 4], top = i < 4, ux = (p[0] - C.x), uy = (p[1] - C.y), d = Math.hypot(ux, uy), nx = ux / d, ny = uy / d;
      const a = (top ? 1 : -1) * 0.2, r = rot(nx, ny, a), from = [C.x + r[0] * (top ? 40 : 26), C.y + r[1] * (top ? 40 : 26)];
      const to = top ? p : [p[0] - nx * 30 + ny * -(-14), p[1] - ny * 30 + nx * (-14)];
      const g = svg("g", { class: "L", "data-line": i, tabindex: opts.onPick ? 0 : -1, role: opts.onPick ? "button" : "img", "aria-label": "Lijn " + (i + 1) + ", " + NL[i] });
      const dpath = "M" + from[0].toFixed(1) + " " + from[1].toFixed(1) + " L" + to[0].toFixed(1) + " " + to[1].toFixed(1);
      g.append(svg("path", { d: dpath, class: "ln" + (top ? "" : " deck") }), svg("path", { d: dpath, class: "hit" }));
      g.append(svg("circle", { cx: to[0], cy: to[1], r: 11.5, class: "num" }), svg("text", { x: to[0], y: to[1] + 0.5, class: "numt" }, String(i + 1)));
      if (opts.onPick) { g.addEventListener("click", () => opts.onPick(i)); g.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); opts.onPick(i); } }); }
      root.append(g); groups.push(g);
    }
    host.textContent = ""; host.append(root);
    if (!opts.bare) { const cap2 = el("div", "note", "Schets van boven, niet op schaal. 1–4: toplijnen (volle lijn, vanaf de paal). 5–8: deklijnen (streepjes, vanaf het oogje in het dek)."); cap2.style.textAlign = "center"; cap2.style.marginTop = "4px"; host.append(cap2); }
    let mvT = null;
    return {
      select(i) { groups.forEach((g, k) => g.classList.toggle("sel", k === i)); },
      mark(i, cls) { groups[i].classList.remove("ok", "bad"); if (cls) groups[i].classList.add(cls); },
      clearMarks() { groups.forEach(g => g.classList.remove("ok", "bad")); },
      move(i, dir, ms) { groups.forEach(g => g.classList.remove("mv", "out")); clearTimeout(mvT); if (i == null || i < 0) return; groups[i].classList.add("mv"); if (dir === "out") groups[i].classList.add("out"); if (ms) mvT = setTimeout(() => groups[i].classList.remove("mv", "out"), ms); }
    };
  }

  /* ---------- logboek en antwoorden (blijven op de telefoon bewaard) ---------- */
  const store = { log: [], ans: [] };
  try { const j = JSON.parse(localStorage.getItem("om-wiz") || "null"); if (j && Array.isArray(j.log)) { store.log = j.log; store.ans = j.ans || []; } } catch (e) { /* leeg beginnen */ }
  for (let i = 0; i < 8; i++) store.ans[i] = store.ans[i] || { ans: null, via: "", repeats: 0, when: "", mm: null };
  function save() { try { localStorage.setItem("om-wiz", JSON.stringify(store)); } catch (e) { /* mag mislukken */ } }
  function log(t) { store.log.push(now() + "  " + (Link.kind === "sim" ? "[demo] " : "") + t); if (store.log.length > 400) store.log.shift(); save(); drawLog(); }
  function logText() {
    const rows = store.ans.map((a, i) => "Lijn " + (i + 1) + " " + NL[i] + ": " + (a.ans ? (a.ans === "ja" ? "korter = JA (richting blijft)" : "korter = NEE (de kist keert deze lier om)") + ", " + a.via + (a.repeats ? ", " + a.repeats + " keer opnieuw getoond" : "") + (a.mm != null ? ", gemeten " + String(a.mm).replace(".", ",") + " mm bij 15 mm" : "") + " (" + a.when + ")" : "nog geen antwoord"));
    return "Ocean Motion – afstellen\n\nAntwoorden per lijn\n" + rows.join("\n") + "\n\nLogboek\n" + (store.log.join("\n") || "(leeg)");
  }
  function drawLog() {
    const L = $("wizLog"); if (!L) return; L.textContent = store.log.length ? store.log.join("\n") : "Nog niets genoteerd."; L.scrollTop = L.scrollHeight;
    const T = $("wizAnsTable"); T.textContent = "";
    const h = el("tr"); ["Lijn", "Korter?", "Hoe"].forEach(x => h.append(el("th", "", x))); T.append(h);
    store.ans.forEach((a, i) => { const r = el("tr"), c0 = el("td", "w"); c0.append(el("b", "", (i + 1) + " "), document.createTextNode(NL[i]));
      r.append(c0, el("td", a.ans === "nee" ? "badf" : a.ans ? "okf" : "", a.ans ? a.ans.toUpperCase() : "–"), el("td", "w", (a.via || "–") + (a.repeats ? ", " + a.repeats + " × opnieuw getoond" : ""))); T.append(r); });
  }

  /* ---------- toestand van de begeleiding ---------- */
  let diag = null, prev = Screen.parse(""), pending = null, flow = { active: false, done: false, slackSeen: null }, taut = [false, false, false, false, false, false, false, false], slackOpen = false, cardKey = "";
  function fail(e) { const m = (e && e.message) || String(e); const b = $("wizErr"); b.hidden = false; b.textContent = ""; b.append(el("b", "", "Gestopt. "), document.createTextNode(m + " Kijk onder Bedienen wat de kist toont.")); log("gestopt: " + m); toast(m, true); }
  function press(ch, note) { $("wizErr").hidden = true; if (note) log(note); Knob.send(ch).catch(fail); }

  function track(s) {
    /* wat veranderde er tegenover het vorige scherm? */
    if (prev.kind === "dirq" && !(s.kind === "dirq" && s.lineIndex === prev.lineIndex)) {
      const i = prev.lineIndex, a = store.ans[i];
      if (i >= 0) {
        if (s.kind === "dirwatch" && s.lineIndex === i) { a.repeats++; if (!(pending && pending.i === i && pending.repeat)) log("Lijn " + (i + 1) + " " + NL[i] + ": beweging opnieuw getoond (met de knop op de kist)"); }
        else if (!(pending && pending.i === i && !pending.repeat)) { a.ans = prev.yes ? "ja" : "nee"; a.via = "met de knop op de kist (laatst getoonde keuze)"; a.when = now(); log("Lijn " + (i + 1) + " " + NL[i] + ": laatst getoonde keuze was " + (prev.yes ? "JA" : "NEE") + ", bevestigd met de knop op de kist"); }
        save();
      }
      pending = null;
    }
    if (s.kind === "dirwatch" && s.n === 1 && !(prev.kind === "dirq" && prev.lineIndex === 0)) { flow = { active: true, done: false }; taut.fill(false); store.ans.forEach(a => { a.repeats = 0; }); log("Richtingen leren gestart"); }
    if (s.kind === "message" && s.id !== prev.id) {
      if (s.id === "tighten_ready") { flow.active = true; flow.done = false; taut.fill(false); slackOpen = false; }
      if (s.id === "let_go") log("Lijnen gespannen: de kist zegt “Let go now”");
      if (s.id === "parked") log("De kist meldt: geparkeerd");
    }
    if (prev.kind === "message" && prev.id === "almost" && s.id !== "almost" && s.kind !== "empty") { log("Blokje weg bevestigd; de boei gaat naar haar rusthoogte"); flow.done = flow.active; flow.active = false; }
    prev = s;
  }

  function stepOf(s) {
    if (s.kind === "dirwatch" || s.kind === "dirq" || s.id === "dir_intro" || s.id === "first_start") return 1;
    if (s.id === "tighten_ask" || s.id === "tighten_slide" || s.id === "tighten_ready" || s.id === "hold" || s.id === "let_go" || (s.kind === "progress" && s.title === "Tightening")) return 2;
    if (s.id === "almost") return 3;
    if (flow.done && (s.kind === "playing" || s.kind === "menu")) return 4;
    return 0;
  }

  function tautBlock(card) {
    card.append(el("div", "wizP", "Voel eerst elke lijn, mét het blokje er nog onder. Tik aan wat strak staat."));
    const box = el("div", "checks");
    NL.forEach((n, i) => { const lab = el("label"), c = el("input"); c.type = "checkbox"; c.checked = taut[i]; c.onchange = () => { taut[i] = c.checked; if (diag) diag.mark(i, c.checked ? "ok" : null); upd(); }; lab.append(c, el("span", "", (i + 1) + " · " + n)); box.append(lab); });
    card.append(box);
    const go = btn("Alle 8 strak: het blokje is weg", "primary", () => { log("Controle vóór het blokje weg: alle 8 lijnen strak"); press("P"); });
    const all = btn("Vink alle 8 aan", "small", () => { taut.fill(true); box.querySelectorAll("input").forEach(c => { c.checked = true; }); if (diag) taut.forEach((t, i) => diag.mark(i, "ok")); upd(); });
    const slack = btn("Er hangt een lijn slap", "small", () => { slackOpen = true; upd(); });
    const adv = el("div", "warnbox");
    adv.append(el("b", "", "Een lijn hangt slap. "), document.createTextNode("Dan draaide die lier waarschijnlijk de verkeerde kant op: bij het spannen heeft ze dan 250 mm gevierd in plaats van ingehaald. Of ze sloeg over. Neem het blokje pas weg als de boei vanzelf blijft hangen en blijf erbij: de app weet niet hoe hoog de boei boven het blokje hangt. Ga daarna verder en doe “Richtingen leren” opnieuw; let dan extra op de slappe lijn."));
    const force = btn("Toch verder: het blokje is weg", "warm", () => { const bad = taut.map((t, i) => t ? null : (i + 1) + " " + NL[i]).filter(Boolean); log("Controle vóór het blokje weg: NIET strak: " + (bad.join("; ") || "niet aangeduid")); press("P"); });
    adv.append(el("div", "btns")); adv.lastChild.style.marginTop = "10px"; adv.lastChild.append(force);
    const r = el("div", "btns"); r.append(all, slack); card.append(go, r, adv);
    function upd() { const n = taut.filter(Boolean).length; go.disabled = n < 8; go.textContent = n < 8 ? n + " van 8 strak. Vink ze alle 8 aan" : "Alle 8 strak: het blokje is weg"; adv.hidden = !slackOpen; }
    upd();
  }

  function startButtons(card) {
    const r = el("div", "btns");
    r.append(btn("Begin: richtingen, spannen, blokje weg", "primary", () => start("Motor directions")), btn("Alleen de lijnen spannen", "", () => start("Tighten lines")));
    card.append(r);
  }

  function renderCard(s) {
    const card = $("wizCard"), key = s.raw + "|" + Link.state + "|" + (pending ? pending.i + (pending.repeat ? "r" : "a") : "") + "|" + flow.done + "|" + Knob.busy;
    const step = stepOf(s);
    document.querySelectorAll("#wizSteps li").forEach(li => { const n = +li.dataset.s; li.classList.toggle("on", n === step); li.classList.toggle("done", step > 0 && n < step); });
    /* tekening */
    const showDiag = s.kind === "dirwatch" || s.kind === "dirq" || s.id === "almost";
    $("wizDiagram").hidden = !showDiag;
    if (showDiag) {
      if (!diag) diag = Diagram($("wizSvg"), { bare: true });
      if (s.id === "almost") { diag.select(-1); diag.move(-1); taut.forEach((t, i) => diag.mark(i, t ? "ok" : null)); $("wizWhere").textContent = "Groen = aangevinkt als strak. Schets, niet op schaal."; }
      else { diag.clearMarks(); diag.select(s.lineIndex); if (s.kind === "dirwatch") diag.move(s.lineIndex, "in", 0); else diag.move(-1); $("wizWhere").textContent = s.lineIndex >= 0 ? where(s.lineIndex) + " Rechts en links zoals je vóór de kist staat. Schets, niet op schaal." : ""; }
    }
    if (key === cardKey) return; cardKey = key;
    card.textContent = "";
    const T = t => card.append(el("div", "wizT", t)), Pp = t => card.append(el("div", "wizP", t));
    if (Link.state !== "connected") { T("Niet verbonden"); Pp("Verbind eerst met je kist, of start de demo-kist om te oefenen."); card.append(btn("Verbinden", "primary", () => OM.Conn.open())); return; }
    if (Knob.busy) { T("De app draait aan de knop…"); Pp(cap(Knob.busyLabel) + ". Even geduld, ze leest mee op het scherm van de kist."); return; }
    const d = Screen.nl(s);
    switch (s.kind === "message" ? s.id : s.kind) {
      case "first_start": case "dir_intro":
        T(s.id === "first_start" ? "Eerste start" : "Richtingen leren");
        Pp("De kist laat lijn per lijn één motor even draaien (15 mm). Jij kijkt of die lijn korter wordt. Daarna vraagt ze of je meteen wil spannen; dat mag, het moet niet.");
        { const u = el("ul", "todo"); ["Schuif het blokje in het midden onder de boei en zet de boei in de cup.", "Hou je ogen bij de lijn die de app aanwijst.", "Twijfel je? Tik op “Nog eens tonen”."].forEach(x => u.append(el("li", "", x))); card.append(u); }
        { const r = el("div", "btns"); r.append(btn(s.id === "first_start" ? "Begin" : "Start de test", "primary", () => press("P"))); if (s.id === "dir_intro") r.append(btn("Terug naar het menu", "", () => press("H"))); card.append(r); }
        break;
      case "dirwatch": T("Lijn " + s.n + " van 8: " + (NL[s.lineIndex] || s.lineName)); card.append(el("div", "wizBig", "Kijk nu")); Pp("De motor draait 15 mm. Wordt deze lijn korter of langer?"); break;
      case "dirq": {
        const i = s.lineIndex; T("Lijn " + (i + 1) + " van 8: " + (NL[i] || s.lineName));
        if (pending && pending.i === i) { Pp(pending.repeat ? "De motor draait terug en toont het zo nog eens…" : "Genoteerd: " + (pending.yes ? "korter (ja)" : "langer (nee)") + ". De motor draait terug…"); break; }
        Pp("Werd deze lijn korter?");
        const w = el("div", "ynbig");
        const ans = yes => { $("wizErr").hidden = true; pending = { i, yes, repeat: false }; const a = store.ans[i]; a.ans = yes ? "ja" : "nee"; a.via = "via de app"; a.when = now(); save();
          log("Lijn " + (i + 1) + " " + NL[i] + ": korter = " + (yes ? "JA" : "NEE (de kist keert deze lier om)") + (a.repeats ? " na " + a.repeats + " keer opnieuw tonen" : ""));
          cardKey = ""; renderCard(Knob.screen);
          Knob.run("antwoord lijn " + (i + 1), () => Knob.answer(yes)).catch(e => { pending = null; a.ans = null; a.via = ""; save(); log("Lijn " + (i + 1) + ": het antwoord kwam NIET aan"); cardKey = ""; fail(e); renderCard(Knob.screen); }); };
        w.append(btn("Korter (ja)", "primary", () => ans(true)), btn("Langer (nee)", "", () => ans(false))); card.append(w);
        card.append(btn("Nog eens tonen", "", () => { pending = { i, repeat: true }; log("Lijn " + (i + 1) + " " + NL[i] + ": nog eens tonen"); cardKey = ""; renderCard(Knob.screen); Knob.send("H").catch(fail); }));
        const f = el("label", "f", "Wil je meten? Hoeveel mm bewoog de lijn (de kist vroeg 15 mm)"), inp = el("input"); inp.type = "text"; inp.maxLength = 6; inp.inputMode = "decimal"; inp.autocomplete = "off"; inp.placeholder = "leeg laten mag";
        if (store.ans[i].mm != null) inp.value = store.ans[i].mm;
        inp.onchange = () => { const v = parseFloat(String(inp.value).replace(",", ".")); store.ans[i].mm = isFinite(v) ? v : null; save(); if (isFinite(v) && OM.Tests) OM.Tests.note(i, { exp: 15, meas: v, src: "richtingen leren" }); if (isFinite(v)) log("Lijn " + (i + 1) + ": gemeten " + String(v).replace(".", ",") + " mm bij 15 mm gevraagd"); };
        f.append(inp); card.append(f);
        break; }
      case "tighten_ask": case "tighten_slide":
        T("Lijnen spannen"); Pp("Schuif het blokje in het midden onder de boei.");
        { const r = el("div", "btns"); r.append(btn("Het blokje ligt eronder: verder", "primary", () => press("P"))); if (s.id === "tighten_ask") r.append(btn("Terug naar het menu", "", () => press("H"))); card.append(r); }
        break;
      case "tighten_ready":
        T("Hou de boei vast");
        { const u = el("ul", "todo"); ["Het blokje ligt in het midden.", "Druk de boei in de cup op het blokje.", "Hou haar rechtop tot hier “Laat nu los” staat.", "Het spannen duurt ongeveer 25 seconden. De motoren slippen zacht als een lijn strak staat: dat hoort zo."].forEach(x => u.append(el("li", "", x))); card.append(u); }
        card.append(btn("Ik hou haar vast: start", "primary", () => press("P", "Spannen gestart")));
        break;
      case "hold": T("Hou de boei rechtop in de cup"); card.append(el("div", "wizBig", String(s.count || ""))); Pp("Het spannen begint zo."); break;
      case "progress": {
        T(s.title === "Tightening" ? "De lijnen worden gespannen" : d.title); card.append(el("div", "wizBig", s.pct + " %"));
        const b = el("div", "bar"), i2 = el("i"); i2.style.width = s.pct + "%"; b.append(i2); card.append(b); Pp(s.title === "Tightening" ? "Blijf vasthouden, rechtop in de cup." : d.text); break; }
      case "let_go": T("Laat nu los"); Pp("Alle 8 lijnen trekken. De kist tilt de boei zo een klein beetje uit de cup. Laat het blokje nog liggen."); break;
      case "almost": T("Eerst voelen, dan het blokje weg"); tautBlock(card); break;
      case "winchsel": case "winchstep": case "winchjog": case "winchrun":
        T("De lieren staan open in de kist"); Pp(d.title + ". " + d.text);
        Pp("Eén lier bewegen, blijven winden, een richting omkeren en afsluiten doe je onder Lieren.");
        card.append(btn("Naar Lieren", "primary", () => open("lier")));
        if (s.kind === "winchrun") card.append(btn("Stop de lier", "danger", () => press("P", "Lier gestopt vanuit Stap voor stap")));
        break;
      case "yesno": {
        T(d.title); Pp(d.text.replace(/ Nu staat (JA|NEE) gekozen\.$/, ""));
        const w = el("div", "ynbig"); w.append(btn("Ja", "primary", () => { log(d.title + ": JA"); Knob.run("antwoord ja", () => Knob.answer(true)).catch(fail); }), btn("Nee", "", () => { log(d.title + ": NEE"); Knob.run("antwoord nee", () => Knob.answer(false)).catch(fail); })); card.append(w); break; }
      case "set": {
        T(d.title.replace(/^Instellen: /, "")); card.append(el("div", "wizBig", s.value.replace(".", ",")));
        Pp(s.title === "Rest height" ? "De boei beweegt meteen mee. Tik één keer en wacht tot ze stil hangt. Van 45 tot 75 mm." : "Tik − of + en bewaar.");
        const w = el("div", "valrow"); w.append(btn("−", "", () => press("L")), btn("Bewaar", "primary", () => press("P", cap(d.title) + " bewaard op " + s.value)), btn("+", "", () => press("R"))); card.append(w); break; }
      case "playing": case "menu": case "splash":
        if (flow.done) { T("Klaar. Je boei hangt vrij."); Pp("De richtingen zijn bewaard en de lijnen staan gespannen. Wat je antwoordde, staat in het logboek." + (s.kind === "playing" && s.paused ? " De boei wacht in rust: tik bovenaan op Play als je klaar bent om te kijken of te filmen." : "")); const r = el("div", "btns"); r.append(btn("Bekijk het logboek", "", () => open("log"))); if (s.kind === "menu") r.append(btn("Menu sluiten, weer spelen", "primary", () => start("@close"))); card.append(r); }
        else { T(s.kind === "playing" ? (s.paused ? "De boei wacht (pauze)" : "De boei speelt") : s.kind === "menu" ? "Het menu van de kist staat open" : "De kist start op"); Pp(s.kind === "playing" ? (s.paused ? "Ze hangt stil tot je bovenaan op Play tikt. " : "") + "Wil je afstellen? De app opent zelf het menu van de kist en brengt je naar de juiste plek." : s.kind === "menu" ? "De boei wacht zolang het menu open staat." : "Even wachten tot ze klaar is."); }
        if (s.kind !== "splash") startButtons(card);
        if (s.kind === "menu" && !flow.done) card.append(btn("Menu sluiten, weer spelen", "", () => start("@close")));
        break;
      case "empty": T("Nog geen scherm ontvangen"); Pp("De kist heeft nog niets gestuurd."); card.append(btn("Vraag het scherm opnieuw", "", () => Knob.refresh().catch(fail))); break;
      default: {
        T(d.title || "De kist toont iets"); Pp(d.text);
        const r = el("div", "btns"), K = d.knob || {};
        if (K.P) r.append(btn("Druk: " + K.P, "primary", () => press("P")));
        if (K.H) r.append(btn("Lang: " + K.H, "", () => press("H")));
        if (r.children.length) card.append(r);
        if (s.kind === "message" && !s.id) card.append(el("div", "note", "Letterlijk van de kist: “" + s.lines.filter(Boolean).join(" / ") + "”"));
      }
    }
  }

  /* ---------- snel naar een plek in het menu ---------- */
  function start(item) {
    go("afstel"); open("stap"); $("wizErr").hidden = true;
    if (Link.state !== "connected") { OM.Conn.open(); return; }
    const done = r => { if (r && r.ok === false) fail(new Error(r.err)); };
    if (item === "Motor directions") { flow.done = false; cardKey = ""; return Box.learnDirections().then(done); }
    if (item === "Tighten lines") { flow.done = false; cardKey = ""; return Box.tighten().then(done); }
    if (item === "Slack lines") return Box.slackLines().then(done);
    if (item === "@close") { flow.done = false; return Box.closeMenu().then(done); }
    return Knob.run("naar " + (Screen.tr(item) || item), () => Knob.gotoMain(item)).then(() => log("Naar “" + (Screen.tr(item) || item) + "” gegaan")).catch(fail);
  }
  function open(sub) {
    go("afstel");
    document.querySelectorAll("#afSeg button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.a === sub)));
    ["stap", "lier", "test", "log"].forEach(k => { $("a-" + k).hidden = k !== sub; });
    if (sub === "log") drawLog();
    if (OM.Tests) OM.Tests.shown(sub);
    window.scrollTo(0, 0);
  }
  document.querySelectorAll("#afSeg button").forEach(b => b.onclick = () => open(b.dataset.a));
  document.querySelectorAll("#wizShort [data-go]").forEach(b => b.onclick = () => start(b.dataset.go));
  $("wizLogCopy").onclick = () => OM.copyText(logText(), $("wizLogText"));
  $("wizLogClear").onclick = () => { store.log = []; store.ans = store.ans.map(() => ({ ans: null, via: "", repeats: 0, when: "", mm: null })); save(); drawLog(); toast("Logboek gewist"); };

  /* tekst kopiëren; lukt dat niet, dan tonen we ze om zelf te kopiëren */
  OM.copyText = function (text, area) {
    const show = () => { if (area) { area.hidden = false; area.value = text; area.focus(); area.select(); } };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(() => toast("Gekopieerd. Plak het in een bericht."), () => { show(); toast("Kopiëren lukte niet vanzelf. De tekst staat hieronder, selecteer ze zelf."); });
    else { show(); try { document.execCommand("copy"); toast("Gekopieerd. Plak het in een bericht."); } catch (e) { toast("De tekst staat hieronder, selecteer ze zelf."); } }
  };

  Knob.onScreen(s => { track(s); renderCard(s); });
  Link.onState(() => { if (Link.state !== "connected") { pending = null; prev = Screen.parse(""); } cardKey = ""; renderCard(Knob.screen); });

  OM.Wizard = { start, open, log, logText, Diagram, where, store, render: () => { cardKey = ""; renderCard(Knob.screen); drawLog(); }, taut: () => taut };
})(window.OM = window.OM || {});
