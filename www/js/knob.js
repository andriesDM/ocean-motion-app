/* Ocean Motion – de knop op afstand (protocol v1) en veilige reeksen daarmee.
   Regel: nooit blind op tijd sturen. Elke stap wacht tot het scherm van de kist toont wat verwacht wordt;
   klopt het scherm niet, dan stopt de reeks met een duidelijke melding (KnobError).
   Waarom: de firmware leest de knop niet terwijl ze tekent of een motor beweegt; meerdere klikken na elkaar
   tellen dan als één klik, en bij het begin van een vraag gooit ze oude klikken weg. */
(function (OM) {
  "use strict";
  const Link = OM.Link, Screen = OM.Screen;
  function KnobError(msg, screen) { this.name = "KnobError"; this.message = msg; this.screen = screen; }
  KnobError.prototype = Object.create(Error.prototype);

  const subs = [], traceSubs = [];
  const Knob = {
    screen: Screen.parse(""), busy: false, busyLabel: "", stats: { sent: 0, frames: 0, lastRttMs: null, rtt: [], timeouts: 0, lastFrameAt: 0, connectedAt: 0 },
    onScreen(fn) { subs.push(fn); }, onTrace(fn) { traceSubs.push(fn); }, KnobError
  };
  let seq = 0, waiters = [], sentAt = 0, cancelled = false;
  function trace(dir, txt) { traceSubs.forEach(f => { try { f(dir, txt); } catch (e) { console.error(e); } }); }

  Link.onScreen(text => {
    Knob.screen = Screen.parse(text); seq++;
    const st = Knob.stats; st.frames++; st.lastFrameAt = Date.now();
    if (sentAt) { st.lastRttMs = Date.now() - sentAt; st.rtt.push(st.lastRttMs); if (st.rtt.length > 30) st.rtt.shift(); sentAt = 0; }
    trace("in", text);
    waiters.slice().forEach(w => w());
    subs.slice().forEach(f => { try { f(Knob.screen); } catch (e) { console.error(e); } });
  });
  Link.onState(l => {
    if (l.state === "connected") { Knob.stats = { sent: 0, frames: 0, lastRttMs: null, rtt: [], timeouts: 0, lastFrameAt: 0, connectedAt: Date.now() }; }
    if (l.state !== "connected") { Knob.screen = Screen.parse(""); seq++; cancelled = true; waiters.slice().forEach(w => w()); subs.slice().forEach(f => { try { f(Knob.screen); } catch (e) { console.error(e); } }); }
    else cancelled = false;
  });

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  function nextScreen(sinceSeq, timeout) {
    return new Promise(res => {
      if (seq !== sinceSeq) return res(true);
      let done = false; const w = () => { if (done) return; done = true; clearTimeout(t); waiters = waiters.filter(x => x !== w); res(true); };
      const t = setTimeout(() => { if (done) return; done = true; waiters = waiters.filter(x => x !== w); res(false); }, timeout);
      waiters.push(w);
    });
  }
  /* wacht tot pred(scherm) waar is; kijkt eerst naar het huidige scherm */
  Knob.waitFor = async function (pred, timeout, what) {
    const end = Date.now() + (timeout || 5000);
    for (;;) {
      if (Link.state !== "connected") throw new KnobError("De verbinding met de kist is weg.", Knob.screen);
      if (pred(Knob.screen)) return Knob.screen;
      const left = end - Date.now();
      if (left <= 0) { Knob.stats.timeouts++; throw new KnobError((what || "De kist toont niet wat ik verwachtte") + ". Ze toont nu: " + Knob.describe() + ".", Knob.screen); }
      await nextScreen(seq, left);
    }
  };
  Knob.describe = function (s) {
    s = s || Knob.screen;
    if (s.kind === "empty") return "nog niets";
    const d = Screen.nl(s); return "“" + s.lines.filter(Boolean).slice(0, 2).join(" / ") + "”" + (d.title ? " (" + d.title + ")" : "");
  };

  /* ---- losse tikken, netjes na elkaar: na een draai even wachten op het nieuwe scherm ---- */
  let chain = Promise.resolve();
  Knob.send = function (ch) {
    const run = async () => {
      const s0 = seq; sentAt = Date.now();
      await Link.send(ch); Knob.stats.sent++; trace("out", ch);
      await nextScreen(s0, ch === "L" || ch === "R" ? 700 : ch === "?" ? 2500 : 350);
    };
    chain = chain.then(run, run);
    return chain;
  };
  /* vraag het huidige scherm opnieuw op en wacht erop (de kist antwoordt na ~0,6 s) */
  Knob.refresh = async function () {
    const s0 = seq; await Knob.send("?");
    if (seq === s0 && !(await nextScreen(s0, 2500))) throw new KnobError("De kist antwoordt niet op de vraag om haar scherm", Knob.screen);
    return Knob.screen;
  };

  /* ---- reeksen: één tegelijk ---- */
  Knob.run = async function (label, fn) {
    if (Knob.busy) throw new KnobError("Even geduld: “" + Knob.busyLabel + "” is nog bezig.", Knob.screen);
    if (Link.state !== "connected") throw new KnobError("Niet verbonden met de kist.", Knob.screen);
    Knob.busy = true; Knob.busyLabel = label; trace("note", "start: " + label);
    subs.slice().forEach(f => f(Knob.screen));
    try { const r = await fn(); trace("note", "klaar: " + label); return r; }
    catch (e) { trace("note", "gestopt: " + label + " – " + (e.message || e)); throw e; }
    finally { Knob.busy = false; Knob.busyLabel = ""; subs.slice().forEach(f => f(Knob.screen)); }
  };

  /* kies JA of NEE op een vraagscherm en bevestig. Eerst controleren dat het scherm de keuze toont. */
  Knob.answer = async function (yes) {
    const isQ = s => s.kind === "yesno" || s.kind === "dirq";
    const q = Knob.screen; if (!isQ(q)) throw new KnobError("De kist stelt nu geen ja/nee-vraag", q);
    if (q.yes !== yes) {
      await Knob.send(yes ? "L" : "R");
      await Knob.waitFor(s => isQ(s) && s.yes === yes && s.lines[0] === q.lines[0], 4000, "De kist nam de keuze " + (yes ? "JA" : "NEE") + " niet over");
    }
    await Knob.send("P");
  };
  /* draai in een menu naar de regel met deze naam (kortste weg, het menu loopt rond) */
  Knob.menuGoto = async function (item, title) {
    let s = await Knob.waitFor(x => x.kind === "menu" && (!title || x.title === title), 4000, "Ik verwachtte het menu" + (title ? " “" + title + "”" : ""));
    const target = typeof item === "number" ? item : s.items.indexOf(item);
    if (target < 0 || target >= s.items.length) throw new KnobError("De regel “" + item + "” staat niet in dit menu van de kist", s);
    const n = s.items.length; let guard = n + 3;
    while (s.sel !== target) {
      if (--guard < 0) throw new KnobError("Het menu volgt de knop niet", s);
      const down = (target - s.sel + n) % n, up = (s.sel - target + n) % n, right = down <= up;
      const want = (s.sel + (right ? 1 : n - 1)) % n, t0 = s.title, cur = s.sel;
      await Knob.send(right ? "R" : "L");
      s = await Knob.waitFor(x => x.kind !== "menu" || x.title !== t0 || x.sel !== cur, 4000, "Het menu bewoog niet");
      if (s.kind !== "menu" || s.title !== t0) throw new KnobError("De kist verliet het menu onverwacht", s);
      if (s.sel !== want && s.sel !== target) { /* een klik te veel of te weinig: gewoon opnieuw rekenen */ }
    }
    return s;
  };
  Knob.menuChoose = async function (item, title) { await Knob.menuGoto(item, title); await Knob.send("P"); };
  /* zorg dat het hoofdmenu "Settings" open staat */
  Knob.openSettings = async function () {
    let s = await Knob.refresh();
    if (s.kind === "menu" && s.title === "Settings") return s;
    if (s.kind === "menu") {   /* een submenu: lang drukken = terug naar Settings (of naar het speelscherm vanuit de boeienlijst) */
      await Knob.send("H");
      s = await Knob.waitFor(x => x.kind === "playing" || (x.kind === "menu" && x.title === "Settings"), 5000, "Ik raakte niet terug uit het submenu");
      if (s.kind === "menu") return s;
    }
    if (s.kind !== "playing") throw new KnobError("De kist is ergens mee bezig. Maak dat eerst af onder Bedienen", s);
    await Knob.send("H");
    return Knob.waitFor(x => x.kind === "menu" && x.title === "Settings", 6000, "Het menu ging niet open");
  };
  Knob.gotoMain = async function (item) { await Knob.openSettings(); await Knob.menuChoose(item, "Settings"); };
  /* sluit het hoofdmenu zodat de boei weer speelt */
  Knob.closeMenu = async function () {
    let s = await Knob.refresh();
    for (let i = 0; i < 3 && s.kind === "menu"; i++) {
      const t0 = s.title; await Knob.send("H");
      s = await Knob.waitFor(x => x.kind !== "menu" || x.title !== t0, 6000, "Het menu ging niet dicht");
    }
    return s;
  };
  /* zet een waarde op een "SET:"-scherm, klik per klik, en bewaar */
  Knob.setValue = async function (title, target, step) {
    let s = await Knob.waitFor(x => x.kind === "set" && x.title === title, 5000, "Ik verwachtte het instelscherm “" + title + "”");
    let guard = 80; const eq = (a, b) => Math.abs(a - b) < step / 2;
    while (!eq(s.num, target)) {
      if (--guard < 0) throw new KnobError("De waarde volgt de knop niet", s);
      const cur = s.num; await Knob.send(target > cur ? "R" : "L");
      /* de rusthoogte beweegt de boei mee: dat kan enkele seconden duren */
      s = await Knob.waitFor(x => x.kind !== "set" || x.title !== title || x.num !== cur, 25000, "De waarde veranderde niet (grens bereikt?)");
      if (s.kind !== "set" || s.title !== title) throw new KnobError("De kist verliet het instelscherm onverwacht", s);
    }
    await Knob.send("P");
    return s.num;
  };
  Knob.sleep = sleep;

  OM.Knob = Knob;
})(window.OM = window.OM || {});
