/* Ocean Motion – Afstellen: Lieren testen en de andere tests.
   Op de echte kist (firmware 6.4.4) gaat één lier bewegen, blijven winden en een richting omkeren via het menu
   "Winch by hand" van de kist: de app draait daarvoor zelf aan de knop en leest op het scherm wat de kist deed en bewaarde. */
(function (OM) {
  "use strict";
  const $ = id => document.getElementById(id), Box = OM.Box, Knob = OM.Knob, Link = OM.Link, NL = OM.Screen.LINE_NL, W = OM.Wizard;
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const c1 = v => v == null || !isFinite(v) ? "–" : String(Math.round(v * 10) / 10).replace(".", ",");
  const c2 = v => v == null || !isFinite(v) ? "–" : v.toFixed(2).replace(".", ",");
  const num = s => { const v = parseFloat(String(s).replace(",", ".")); return isFinite(v) ? v : null; };

  /* ---------- Lieren testen ---------- */
  let sel = 0, step = 25, seen = "", diag = null, res = [];
  try { const j = JSON.parse(localStorage.getItem("om-winch") || "null"); if (Array.isArray(j) && j.length === 8) res = j; } catch (e) { /* leeg */ }
  for (let i = 0; i < 8; i++) res[i] = res[i] || { seen: "", exp: null, meas: null, note: "", when: "", src: "" };
  /* Toeren tellen: de firmware rekent met een spoel van 10 mm, dus 31,4 mm lijn per toer. Toeren hangen niet af van
     hoeveel draad er op de spoel ligt; de lengte van de lijn wel (meer lagen = dikkere spoel = meer mm per toer). */
  const MM_PER_REV = Math.PI * 10;
  let unit = "mm";
  const expRev = mm => mm / MM_PER_REV;
  /* goed of niet: bij lengte is 0,95 tot 1,30 normaal door de draadlagen; bij toeren moet het binnen 10 % liggen */
  const isBad = (f, u) => f != null && (u === "rev" ? Math.abs(f - 1) > 0.1 : (f < 0.95 || f > 1.3));
  const save = () => { try { localStorage.setItem("om-winch", JSON.stringify(res)); } catch (e) { /* mag mislukken */ } };
  const factor = r => r.exp && r.meas != null ? (r.unit === "rev" ? r.meas / expRev(r.exp) : r.meas / r.exp) : null;
  function setUnit(u) { unit = u; document.querySelectorAll("#ltUnit button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.u === u)));
    $("ltMeasLbl").textContent = u === "rev" ? "Getelde toeren van de spoel" : "Gemeten met de lat (mm)"; $("ltMeas").placeholder = u === "rev" ? "bv. 3,2" : "bv. 14,5"; showFactor(); }
  function stamp() { const d = new Date(); return String(d.getDate()).padStart(2, "0") + "-" + String(d.getMonth() + 1).padStart(2, "0") + " " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); }

  function pick(i) {
    sel = i; const r = res[i]; if (diag) diag.select(i);
    document.querySelectorAll("#ltChips .chip").forEach((c, k) => c.setAttribute("aria-pressed", String(k === i)));
    $("ltName").textContent = "Lier " + (i + 1) + ": " + NL[i]; $("ltWhere").textContent = W.where(i);
    setUnit(r.unit || unit); $("ltMeas").value = r.meas == null ? "" : String(r.meas).replace(".", ","); $("ltNote").value = r.note || ""; $("ltExp").value = r.exp || step; seen = r.seen || "";
    document.querySelectorAll("#ltSeen button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.v === seen)));
    showFactor(); state(); table();
  }
  function showFactor() { const e = num($("ltExp").value), m = num($("ltMeas").value), f = e && m != null ? (unit === "rev" ? m / expRev(e) : m / e) : null;
    $("ltRevHint").hidden = unit !== "rev"; if (e) $("ltRevHint").textContent = "Bij " + c1(e) + " mm hoort de spoel " + c1(expRev(e)) + " toeren te draaien. Zet een streepje op de rand van de spoel en tel.";
    $("ltFactor").textContent = "Factor: " + (f == null ? "–" : c2(f) + (isBad(f, unit) ? " (wijkt af)" : unit === "mm" && f > 1.05 ? " (normaal door de draadlagen)" : " (goed)")); }
  function kfDraw() { const kf = Box.st.kf; $("kfNow").value = kf ? c2(kf[sel]) : "–"; }
  function state() {
    const s = Box.st, R = Box.isReal();
    const winding = !!s.winding, busy = !!s.busy;
    $("ltRealNote").hidden = !R; $("ltPauseRow").hidden = R || s.state === "paused";
    $("ltDone").hidden = !(R && s.winchOpen);
    $("ltIn").disabled = $("ltOut").disabled = $("ltWindIn").disabled = $("ltWindOut").disabled = winding || busy || (!R && s.state !== "paused");
    $("ltWindStop").disabled = !winding; $("ltFlip").disabled = winding || busy; $("ltReadDir").disabled = winding || busy;
    $("ltDoneZero").disabled = $("ltDoneTight").disabled = busy;
    if (winding) $("ltMoved").textContent = "Lier " + (s.winding.n + 1) + " blijft " + (s.winding.dir === "in" ? "opwinden" : "vieren") + ". Tik op Stop.";
    kfDraw(); $("kfSet").disabled = $("kfFromMeas").disabled = $("kfRead").disabled = winding || busy;
    const sign = s.dirSign ? s.dirSign[sel] : null; $("ltFlip").checked = sign === -1;
    $("ltDirSub").textContent = sign == null ? "Nog niet gelezen. De app leest de richting uit de kist zodra je deze lier beweegt, of tik op “Lees ze uit de kist”." : sign === -1 ? "Deze lier staat omgedraaid, zo bewaard in de kist." : "Deze lier staat op de gewone richting, zo bewaard in de kist.";
    document.querySelectorAll("#ltChips .chip").forEach((c, k) => c.classList.toggle("has", res[k].meas != null || !!res[k].seen));
    if (diag) res.forEach((r, k) => { const f = factor(r); diag.mark(k, r.seen === "out" || isBad(f, r.unit) ? "bad" : (r.seen === "in" || f != null) ? "ok" : null); });
  }
  async function jog(dir) {
    const mm = dir === "in" ? -step : step;
    lastMotion = null;
    const r = await Box.jog(sel, mm);
    if (!r.ok) { toast(r.nyi ? "Eén lier los bewegen kan je kist nog niet. De firmware volgt." : "Dat lukt niet: " + r.err, true); return; }
    $("ltExp").value = step; showFactor();
    if (Box.isReal() && r.moved != null && Math.abs(r.moved) !== step) toast("De kist meldt " + Math.abs(r.moved) + " mm in plaats van " + step + " mm.", true);
    if (diag) diag.move(sel, dir, Math.max(900, r.ms || 1500));
    $("ltMoved").textContent = "Gevraagd: lier " + (sel + 1) + ", " + step + " mm " + (dir === "in" ? "IN (korter)" : "UIT (langer)") + ". Meet nu met de lat."
      + (!Box.isReal() && lastMotion && lastMotion.n === sel ? " Op de demo-kist zou je zien: de lijn wordt " + c1(Math.abs(lastMotion.mm)) + " mm " + (lastMotion.mm < 0 ? "korter" : "langer") + "." : "");
    W.log("Lier " + (sel + 1) + " " + NL[sel] + ": " + step + " mm " + (dir === "in" ? "in" : "uit") + " gevraagd");
  }
  async function wind(dir) {
    const r = await Box.wind(sel, dir);
    if (!r.ok) { toast(r.nyi ? "Blijven winden kan je kist nog niet. De firmware volgt." : "Dat lukt niet: " + r.err, true); return; }
    if (diag) diag.move(sel, dir, 0);
    W.log("Lier " + (sel + 1) + " " + NL[sel] + ": blijven " + (dir === "in" ? "opwinden" : "vieren") + " gestart"); state();
  }
  let lastMotion = null;
  Box.onEvent(ev => { if (ev.type === "motion") lastMotion = ev; });
  function table() {
    const T = $("ltTable"); T.textContent = ""; const h = el("tr"); ["Lier", "Bij IN werd ze", "Gevraagd → gemeten", "Factor"].forEach(x => h.append(el("th", "", x))); T.append(h);
    res.forEach((r, i) => { const f = factor(r), tr = el("tr", i === sel ? "sel" : ""), c0 = el("td", "w");
      c0.append(el("b", "", (i + 1) + " "), document.createTextNode(NL[i])); if (r.note) c0.append(el("div", "sub", r.note));
      tr.append(c0, el("td", r.seen === "out" ? "badf" : r.seen === "in" ? "okf" : "", r.seen === "in" ? "korter" : r.seen === "out" ? "langer: omdraaien" : "–"),
        el("td", "", r.exp && r.meas != null ? c1(r.exp) + " mm → " + c1(r.meas) + (r.unit === "rev" ? " toeren" : " mm") : "–"), el("td", f == null ? "" : isBad(f, r.unit) ? "badf" : "okf", c2(f)));
      tr.onclick = () => pick(i); T.append(tr); });
  }
  function asText() {
    const s = Box.st, L = ["Ocean Motion – lieren testen (" + stamp() + (Box.isReal() ? ", echte kist" : ", DEMO-kist: geen echte metingen") + ")", "lier | waar | bij IN werd ze | gevraagd mm | gemeten | factor | factor in de kist | richting in de kist | opmerking"];
    res.forEach((r, i) => { const f = factor(r), sg = s.dirSign ? s.dirSign[i] : null;
      L.push([i + 1, NL[i], r.seen === "in" ? "korter" : r.seen === "out" ? "langer" : "-", r.exp ? c1(r.exp) : "-", r.meas != null ? c1(r.meas) + (r.unit === "rev" ? " toeren" : " mm") : "-", f == null ? "-" : c2(f), s.kf ? c2(s.kf[i]) : "onbekend", sg == null ? "onbekend" : sg === -1 ? "omgedraaid" : "gewoon", (r.note || "-") + (r.src ? " (" + r.src + ")" : "")].join(" | ")); });
    L.push("Factor = gemeten / gevraagd (bij toeren: getelde toeren / (gevraagde mm / 31,4)). 1,00 = goed.");
    return L.join("\n");
  }
  function note(i, o) { Object.assign(res[i], o, { when: stamp() }); save(); if (i === sel) pick(i); else { state(); table(); } }

  function initLier() {
    diag = W.Diagram($("ltSvg"), { onPick: pick });
    const chips = $("ltChips"); for (let i = 0; i < 8; i++) { const b = el("button", "chip", String(i + 1)); b.type = "button"; b.setAttribute("aria-label", "Lier " + (i + 1) + ", " + NL[i]); b.onclick = () => pick(i); chips.append(b); }
    document.querySelectorAll("#ltStep button").forEach(b => b.onclick = () => { step = +b.dataset.mm; document.querySelectorAll("#ltStep button").forEach(x => x.setAttribute("aria-pressed", String(x === b))); $("ltExp").value = step; showFactor(); });
    document.querySelectorAll("#ltUnit button").forEach(b => b.onclick = () => setUnit(b.dataset.u));
    document.querySelectorAll("#ltSeen button").forEach(b => b.onclick = () => { seen = b.dataset.v; document.querySelectorAll("#ltSeen button").forEach(x => x.setAttribute("aria-pressed", String(x === b))); });
    $("ltIn").onclick = () => jog("in"); $("ltOut").onclick = () => jog("out");
    $("ltWindIn").onclick = () => wind("in"); $("ltWindOut").onclick = () => wind("out");
    $("ltWindStop").onclick = async () => { const r = await Box.windStop(); if (!r.ok) { toast("Stoppen lukt niet: " + r.err + " Tik onder Bedienen op een knop.", true); return; }
      const mm = Math.abs(r.moved || 0); $("ltMoved").textContent = "Gestopt. De kist telde " + mm + " mm op deze lier sinds je ze koos."; $("ltExp").value = mm || step; showFactor(); W.log("Lier " + (sel + 1) + " " + NL[sel] + ": winden gestopt, de kist telde " + mm + " mm"); state(); };
    $("ltReadDir").onclick = async () => { const r = await Box.readDirections(); if (!r.ok) { toast(r.nyi ? "Dat kan je kist nog niet." : "Dat lukt niet: " + r.err, true); return; }
      toast("Richtingen gelezen uit de kist"); W.log("Richtingen in de kist: " + r.dir.map((d, i) => (i + 1) + (d < 0 ? " omgedraaid" : " gewoon")).join(", ")); state(); table(); };
    const done = async mode => { const r = await Box.winchDone(mode); if (!r.ok) { toast("Dat lukt niet: " + r.err, true); return; }
      W.log(mode === "zero" ? "Lieren afgesloten: de stand op het blokje is het nieuwe nulpunt" : "Lieren afgesloten: alle 8 opnieuw spannen"); if (Box.isReal()) W.open("stap"); state(); };
    $("ltDoneZero").onclick = () => done("zero"); $("ltDoneTight").onclick = () => done("tighten");
    $("ltPause").onclick = async () => { const r = await Box.pause(); if (!r.ok) toast("Pauzeren lukt niet: " + r.err, true); else toast("De boei wacht. Je kan nu één lier bewegen."); };
    $("ltExp").oninput = $("ltMeas").oninput = showFactor;
    $("ltSave").onclick = async () => { const e = num($("ltExp").value), m = num($("ltMeas").value);
      if (m == null && !seen && !$("ltNote").value.trim()) { toast("Vul eerst in wat je mat of zag.", true); return; }
      /* welke factor stond in de kist tijdens deze meting? (oudere firmware: geen factor = 1,00) */
      if (Link.state === "connected" && !Box.st.kf) { const r = await Box.factors(); if (!r.ok && !r.old) { toast(r.err, true); } }
      const kfAt = Box.st.kf ? Box.st.kf[sel] : 1;
      note(sel, { kfAt, exp: m == null ? res[sel].exp : e, meas: m, unit, seen, note: $("ltNote").value.trim(), src: "" });
      W.log("Lier " + (sel + 1) + " " + NL[sel] + ": genoteerd" + (m != null ? ", " + c1(m) + (unit === "rev" ? " toeren geteld" : " mm gemeten") + " bij " + c1(e) + " mm (factor " + c2(factor(res[sel])) + ")" : "") + (seen ? ", bij IN werd ze " + (seen === "in" ? "korter" : "langer") : ""));
      toast("Genoteerd voor lier " + (sel + 1)); };
    $("ltFlip").onchange = async e => { const want = e.target.checked ? -1 : 1, r = await Box.setDirection(sel, want);
      if (!r.ok) { e.target.checked = !e.target.checked; toast(r.nyi ? "Dat kan je kist nog niet. Gebruik “Richtingen leren”." : "Niet bewaard: " + r.err, true); state(); return; }
      W.log("Lier " + (sel + 1) + " " + NL[sel] + ": richting " + (want === -1 ? "omgedraaid" : "terug gewoon") + (Box.isReal() ? ", bewaard in de kist en nagelezen" : " gezet")); toast((want === -1 ? "Lier " + (sel + 1) + " draait voortaan andersom" : "Lier " + (sel + 1) + " draait weer gewoon") + (Box.isReal() ? ". Bewaard in de kist." : "")); state(); };
    $("kfRead").onclick = async () => { const r = await Box.factors(); if (!r.ok) { toast(r.err, true); return; }
      W.log("Factoren in de kist: " + r.kf.map((v, i) => (i + 1) + " = " + c2(v)).join(", ")); toast("Factoren gelezen"); state(); table(); };
    const setK = async v => {
      if (!(v >= 0.25 && v <= 4)) { toast("Een factor ligt tussen 0,25 en 4.", true); return; }
      const r = await Box.setFactor(sel, v); if (!r.ok) { toast("Niet gezet: " + r.err, true); state(); return; }
      W.log("Lier " + (sel + 1) + " " + NL[sel] + ": factor in de kist " + c2(r.kf[sel]) + " (bewaard)"); toast("Lier " + (sel + 1) + ": factor " + c2(r.kf[sel]) + " staat in de kist. Meet nu opnieuw."); $("kfNew").value = ""; state(); table(); };
    $("kfSet").onclick = () => setK(num($("kfNew").value));
    $("kfFromMeas").onclick = async () => {
      const f = factor(res[sel]); if (f == null) { toast("Noteer eerst een meting voor deze lier.", true); return; }
      /* de meting is gedaan met de factor die toen in de kist stond: nieuw = die factor × gemeten factor */
      const at = res[sel].kfAt != null ? res[sel].kfAt : 1, v = Math.round(at * f * 100) / 100; $("kfNew").value = c2(v);
      toast("Je meting gaf " + c2(f) + " terwijl in de kist " + c2(at) + " stond. Nieuwe factor: " + c2(v) + ". Tik op “Zet in de kist”."); };
    $("ltCopy").onclick = () => OM.copyText(asText(), $("ltText"));
    $("ltClear").onclick = () => { res = res.map(() => ({ seen: "", exp: null, meas: null, unit: "mm", note: "", when: "", src: "" })); save(); pick(sel); toast("Resultaten gewist"); };
    pick(0);
  }

  /* ---------- strak-controle ---------- */
  let tdiag = null;
  function tautDraw() {
    const t = W.taut(); if (tdiag) t.forEach((v, i) => tdiag.mark(i, v ? "ok" : null));
    document.querySelectorAll("#tautList input").forEach((c, i) => { c.checked = t[i]; });
    $("tautSum").textContent = t.filter(Boolean).length + " van 8 strak";
  }
  function initTaut() {
    const t = W.taut(), tog = i => { t[i] = !t[i]; $("tautAdvice").hidden = true; tautDraw(); };
    tdiag = W.Diagram($("tautSvg"), { onPick: tog });
    NL.forEach((n, i) => { const lab = el("label"), c = el("input"); c.type = "checkbox"; c.onchange = () => { t[i] = c.checked; $("tautAdvice").hidden = true; tautDraw(); }; lab.append(c, el("span", "", (i + 1) + " · " + n)); $("tautList").append(lab); });
    $("tautSave").onclick = () => { const bad = t.map((v, i) => v ? null : (i + 1) + " " + NL[i]).filter(Boolean), a = $("tautAdvice");
      W.log(bad.length ? "Strak-controle: NIET strak: " + bad.join("; ") : "Strak-controle: alle 8 lijnen strak"); toast("Genoteerd in het logboek");
      a.hidden = !bad.length; a.textContent = bad.length ? "Niet strak: " + bad.join(", ") + ". Zo’n lier draaide bij het spannen waarschijnlijk de verkeerde kant op, of sloeg over. Doe “Richtingen leren” opnieuw en let op die lijn; daarna spant de kist meteen opnieuw." : ""; };
    tautDraw();
  }

  /* ---------- knop, scherm, ventilator ---------- */
  function drawTestPattern() { const cv = $("dispCv"), g = cv.getContext("2d"), c = ["#ff3b30", "#34c759", "#0a84ff", "#ffffff", "#f6c431", "#000000"]; for (let i = 0; i < 6; i++) { g.fillStyle = c[i]; g.fillRect(i * 40, 0, 40, 240); } g.strokeStyle = "#888"; for (let i = 0; i <= 240; i += 24) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 240); g.moveTo(0, i); g.lineTo(240, i); g.stroke(); } }
  function renderTests(s) {
    const R = Box.isReal(), t = s.test;
    $("ktDemo").hidden = R || !(t && t.type === "knob"); $("ktRealNote").hidden = !R;
    $("knobTestOn").checked = !!(t && t.type === "knob");
    $("knobTestSub").textContent = t && t.type === "knob" ? "Staat aan. Draai en druk nu." + (t.last ? " Laatste: " + ({ L: "klik links", R: "klik rechts", P: "kort gedrukt", H: "lang gedrukt" })[t.last] + "." : "") : "Staat uit.";
    $("ktTurns").textContent = t && t.type === "knob" ? (t.turns > 0 ? "+" : "") + t.turns : "0"; $("ktPress").textContent = t && t.type === "knob" ? t.presses : "0"; $("ktLong").textContent = t && t.type === "knob" ? t.longs : "0";
    const dOn = !!(t && t.type === "display"); if (dOn && $("dispCv").hidden) drawTestPattern(); $("dispCv").hidden = !dOn;
    $("fanTest").disabled = !!(t && t.type === "fan");
    if (!$("a-lier").hidden) state();
  }
  function link() {
    const st = Knob.stats, on = Link.state === "connected", avg = st.rtt.length ? Math.round(st.rtt.reduce((a, b) => a + b, 0) / st.rtt.length) : null;
    $("lqName").textContent = on ? Link.deviceName : "niet verbonden";
    $("lqKind").textContent = !on ? "–" : Link.kind === "sim" ? "demo-kist in de app" : Link.kind === "native" ? "Bluetooth van de telefoon (APK)" : "Web Bluetooth (Chrome)";
    $("lqFrames").textContent = on ? st.frames : "–"; $("lqSent").textContent = on ? st.sent : "–";
    $("lqRtt").textContent = st.lastRttMs == null ? "–" : st.lastRttMs + " ms / " + avg + " ms"; $("lqTo").textContent = on ? st.timeouts : "–";
  }
  async function rssi() { let v = null; if (Link.kind === "sim") v = Box.sim.st.rssi; else if (Link.state === "connected") v = await Link.rssi();
    $("lqRssi").textContent = v == null ? (Link.kind === "web" ? "niet te meten in Chrome" : "–") : v + " dBm" + (Link.kind === "sim" ? " (voorbeeld)" : v > -70 ? " (goed)" : v > -85 ? " (matig)" : " (zwak)"); }
  const trace = [];
  Knob.onTrace((dir, txt) => { const d = new Date(), t = [d.getHours(), d.getMinutes(), d.getSeconds()].map(v => String(v).padStart(2, "0")).join(":");
    trace.push(t + (dir === "out" ? "  →  " + txt : dir === "in" ? "  ←  " + String(txt).split("\n").filter(Boolean).slice(0, 2).join(" / ").slice(0, 70) : "  ·  " + txt)); if (trace.length > 80) trace.shift();
    const L = $("lqTrace"); if (L && !$("a-test").hidden) { L.textContent = trace.join("\n"); L.scrollTop = L.scrollHeight; } link(); });

  function initTests() {
    $("knobTestOn").onchange = async e => { const r = await Box.testKnob(e.target.checked); if (!r.ok) { e.target.checked = false; toast(r.nyi ? "Dat kan je kist nog niet. De firmware volgt." : r.err, true); } };
    document.querySelectorAll("#ktDemo [data-pk]").forEach(b => b.onclick = () => Box.sim.physKnob(b.dataset.pk));
    $("dispTest").onclick = async () => { const r = await Box.testDisplay(); if (r.ok) toast("Het testbeeld staat 6 seconden op het scherm"); else toast(r.nyi ? "Dat kan je kist nog niet. De firmware volgt." : r.err, true); };
    $("fanTest").onclick = async () => { const r = await Box.testFan(); if (r.ok) { toast("De ventilator draait 5 seconden"); W.log("Ventilatortest gestart"); } else toast(r.nyi ? "Dat kan je kist nog niet. De firmware volgt." : r.err, true); };
    $("lqPing").onclick = async () => { const out = $("lqPingOut"), T = []; out.textContent = "Meten…";
      try { for (let i = 0; i < 5; i++) { const t0 = Date.now(); await Knob.refresh(); T.push(Date.now() - t0); out.textContent = "Meten… " + (i + 1) + " van 5"; }
        const avg = Math.round(T.reduce((a, b) => a + b, 0) / T.length); out.textContent = "5 keer gevraagd, 5 keer antwoord. Gemiddeld " + avg + " ms, traagste " + Math.max(...T) + " ms. De kist wacht zelf 600 ms voor ze antwoordt; wat daarboven komt, is de verbinding.";
        W.log("Verbindingstest: 5 van 5, gemiddeld " + avg + " ms, traagste " + Math.max(...T) + " ms"); }
      catch (e) { out.textContent = "Na " + T.length + " van 5 kwam er geen antwoord meer. " + e.message; W.log("Verbindingstest: mislukt na " + T.length + " van 5"); }
      link(); rssi(); };
  }

  initLier(); initTaut(); initTests();
  Box.on(renderTests); Link.onState(() => { link(); rssi(); });
  OM.Tests = { note, asText, shown(sub) { if (sub === "test") { tautDraw(); link(); rssi(); $("lqTrace").textContent = trace.join("\n"); } if (sub === "lier") { state(); table(); } }, results: () => res };
})(window.OM = window.OM || {});
