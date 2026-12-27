/* Ocean Motion – één plek waar de app met de kist praat (OM.Box).
   De schermen roepen alleen de functies hieronder aan. Er zijn twee uitvoeringen:
     SimBox  = de volledige Demo-kist: kent ALLE opdrachten (zoals de firmware met protocol v2 ze moet kennen).
     RealBox = de echte kist met firmware 6.4.4: alleen wat via de knop op afstand (protocol v1) kan.
               Lieren bewegen en omkeren gaat via het menu "Winch by hand" van de kist; wat daar gebeurt, staat in de kist zelf.
   Wat de echte kist nog niet kan, geeft {ok:false, nyi:true}: het scherm toont dan "nog niet in de kist (firmware volgt)".
   Alle functies geven een Promise van {ok:true, ...} of {ok:false, err:"..."}. */
(function (OM) {
  "use strict";
  const Link = OM.Link, Knob = OM.Knob;
  const NYI = "nog niet in de kist (firmware volgt)";

  /* ---------- vaste gegevens van de app ---------- */
  const DATA = {
    /* [naam, bron, Hs m, Tp s, richting] – de drie getallen zijn VOORBEELDEN, geen metingen */
    BUOYS: [["Westhinder","Open-Meteo",1.4,5.8,240],["Wandelaar","Open-Meteo",1.1,5.2,250],["Westhinder (Meetnet)","Meetnet",1.5,5.9,238],["Wandelaar (Meetnet)","Meetnet",1.2,5.3,247],["Europlatform","Rijkswaterstaat",1.8,6.4,260],["Schiermonnikoog Noord","Open-Meteo",2.1,7.0,300],["K13","Open-Meteo",2.0,6.8,285],["Ouessant, Bretagne","Open-Meteo",3.2,11.5,275],["Golf van Biskaje","Open-Meteo",2.6,10.2,290],["M2 Ierse Zee","Ierse boeien",1.3,5.0,200],["M3 Keltische Zee","Ierse boeien",3.4,10.8,250],["M4 Donegal","Ierse boeien",4.1,12.0,270],["M5 Wexford","Ierse boeien",2.2,7.4,210],["M6 Atlantische Oceaan","Ierse boeien",4.8,13.1,265],["Monterey Bay","Amerikaans boeiennet",2.4,12.9,305],["Cape Hatteras","Amerikaans boeiennet",1.9,8.0,120],["Long Island","Amerikaans boeiennet",1.2,6.5,150],["Hawaï","Amerikaans boeiennet",2.7,11.0,330],["Golf van Alaska","Amerikaans boeiennet",3.9,10.5,220],["Lofoten","Open-Meteo",2.8,9.0,240],["Faeröer","Open-Meteo",3.6,10.0,255]],
    /* Sferen (beslist 29-11): geen meting. [naam, Hs van, tot, Tp van, tot, uitleg] */
    MOODS: [["Smooth",.4,.8,9,13,"lange, trage deining"],["Chill",.8,1.3,7,10,"rustig wiegen"],["Mellow",1.2,1.8,6,8,"gelijkmatig en zacht"],["Wild",2.2,3.5,5,7,"kort, steil en druk"],["Heavy",3.5,5.5,11,15,"hoog en traag"]],
    /* Standaardgolven in de kist (Replay > Presets), van rustig naar zwaar. [naam in de firmware, naam in de app, uitleg] */
    WAVES: [
      ["Calm North Sea", "Rustig weer", "0,4 m · 4 s · kleine rimpels"],
      ["Light breeze", "Lichte bries", "0,7 m · 4,5 s · zacht wiegen"],
      ["Fresh breeze Westh.", "Frisse bries", "1,3 m · 5,5 s · levendige Noordzee"],
      ["Choppy sea", "Korte, woelige zee", "1,5 m · 5 s · snel en onrustig"],
      ["Long ground swell", "Lange lage deining", "1,8 m · 18 s · heel traag"],
      ["Long swell", "Lange deining", "2 m · 13 s · rustig op en neer"],
      ["Hawaii north swell", "Hawaï, noorddeining", "2,4 m · 15 s · lang en gelijkmatig"],
      ["Atlantic swell", "Atlantische deining", "3 m · 14 s · met wat windgolven"],
      ["Big slow swell", "Hoge, trage golf", "4 m · 16 s · groot en langzaam"],
      ["Short storm", "Korte storm", "3 m · 7 s · steil en druk"],
      ["North Sea storm", "Noordzeestorm", "4,5 m · 8,5 s · ruw"],
      ["Heavy storm", "Zware storm", "5 m · 11,5 s · hoog en wild"],
      ["Biscay winter storm", "Winterstorm Biskaje", "7,5 m · 12 s · het zwaarste weer"]],
    PRESETS: [["Kalm",0.3,4.0,220],["Deining",1.6,11.0,280],["Storm",4.5,9.5,300]],
    /* harde grenzen (ontwerp v1.2 en v1.5); de firmware moet ze zelf ook bewaken */
    LIM: { run:[50,200], hold:[30,100], spd:[5,60], tilt:[0,20], heave:[0,40], sway:[0,10], yaw:[0,3], pz:[300,380], pin:[0,20], scale:[5,40], rest:[45,75], bright:[5,100], heading:[0,345], gain:[0.3,1.5], jog:100 },
    REC_MAX: 24, LIB_MAX: 200, NYI
  };
  const { BUOYS, MOODS, PRESETS, LIM } = DATA;

  const subs = [], logSubs = [], evSubs = [];
  function emit() { subs.slice().forEach(f => { try { f(Box.st); } catch (e) { console.error(e); } }); }
  function log(t) { const d = new Date(), s = [d.getHours(), d.getMinutes(), d.getSeconds()].map(v => String(v).padStart(2, "0")).join(":") + "  " + t; Box.logLines.push(s); if (Box.logLines.length > 300) Box.logLines.shift(); logSubs.forEach(f => { try { f(s); } catch (e) { console.error(e); } }); }
  function event(ev) { evSubs.slice().forEach(f => { try { f(ev); } catch (e) { console.error(e); } }); }

  /* =====================================================================
     SimBox – de volledige Demo-kist
     ===================================================================== */
  const world = { winch: [], dirSign: [1, 1, 1, 1, 1, 1, 1, 1], kf: [1, 1, 1, 1, 1, 1, 1, 1] };
  [1, 1, 0.5, 1, 1, 0.92, 1, 1].forEach((f, i) => world.winch.push({ factor: f, wired: i === 5 ? -1 : 1, out: 0 }));
  const sim = {
    world,
    st: { real: false, state: "live", mode: "lib", buoy: -1, label: BUOYS[0][0], hs: 1.4, tp: 5.8, dir: 240, age: 12, data: "offline", temp: 27.4, fan: false, fanMode: "auto", fanOn: 30, fanOff: 27, up: 3, wifi: false,
      bright: 70, tightStart: false, speed: 1, fw: "demo (v2-voorstel)", pos: [0, 0, 0, 0, 0, 0, 0, 0], dirSign: world.dirSign, rest: 60, heading: 0,
      set: { run: 150, hold: 60, spd: 60, tilt: 20, heave: 40, sway: 10, yaw: 3, pz: 366, pin: 7.8, scale: 20 }, autoScale: false, scr: { clock: true, swap: 20, sleepClock: true },
      recs: [{ n: "Storm bij Westhinder", info: "voorbeeld · 6 uur · tot 3,9 m", hs: 3.9, tp: 8.2, dir: 300 }, { n: "Lange deining bij Ouessant", info: "voorbeeld · 12 uur · tot 4,6 m", hs: 4.6, tp: 14.0, dir: 270 }, { n: "Een rustige avond", info: "voorbeeld · 3 uur · tot 0,6 m", hs: 0.6, tp: 4.5, dir: 200 }],
      lib: [{ n: "Westhinder", hs: 1.4, tp: 5.8, dir: 240, when: "vandaag om 14.10 u" }, { n: "Wandelaar", hs: 1.1, tp: 5.2, dir: 250, when: "vandaag om 14.10 u" }, { n: "Europlatform", hs: 1.8, tp: 6.4, dir: 260, when: "gisteren" }, { n: "M6 Atlantische Oceaan", hs: 4.8, tp: 13.1, dir: 265, when: "3 dagen geleden" }, { n: "Waimea Bay (boei)", hs: 2.7, tp: 11.0, dir: 330, when: "3 dagen geleden" }],
      auto: true, sleep: { timer: 0, night: false, from: "23:00", to: "07:00" }, log: { n: 412, from: "20 november" },
      clock: null, rssi: -58, heap: 212, reset: "inschakelen", phones: 1, test: null },
    setSea(label, hs, tp, dir, mode) { Object.assign(this.st, { label, hs, tp, dir, mode, state: "live", age: mode === "live" ? 1 : 0 }); },
    fwOpts() { const st = this.st; return { winch: world.winch, dirSign: world.dirSign, S: { restZ: st.rest, brightness: st.bright, tightenEveryStart: st.tightStart, heading: st.heading, kf: world.kf },
      external: { sea: () => ({ name: st.label, hs: st.hs, tp: st.tp }) } }; },
    exec(c) { return new Promise(res => setTimeout(() => { const r = this.handle(c); log((r.ok ? "ok   " : "geweigerd  ") + c.cmd + (r.err ? " · " + r.err : "")); emit(); res(r); }, 120)); },
    handle(c) {
      const s = this.st, fw = Link.sim();
      switch (c.cmd) {
        case "status": return { ok: true, status: s };
        case "time_set": s.clock = c.t; return { ok: true };
        case "pause": if (s.state === "parked") return { ok: false, err: "de boei is geparkeerd" }; s.state = "paused"; return { ok: true };
        case "play": case "wake": s.state = "live"; return { ok: true };
        case "sleep": if (s.state === "parked") return { ok: false, err: "de boei is geparkeerd" }; s.state = "sleep"; return { ok: true };
        case "sleep_set": if (c.v.from !== undefined && c.v.from === c.v.to) return { ok: false, err: "begin en einde van de nacht zijn gelijk" }; Object.assign(s.sleep, c.v); return { ok: true };
        case "park": s.state = "parked"; return { ok: true };
        case "source":
          if (c.mode === "spot") { s.buoy = -1; this.setSea(c.label, c.hs, c.tp, c.dir, "live"); }
          else if (c.mode === "storm") { s.buoy = -1; this.setSea(c.label, c.hs, c.tp, c.dir, "replay"); }
          else if (c.mode === "live") { const b = BUOYS[c.buoy]; if (!b) return { ok: false, err: "die boei ken ik niet" }; s.buoy = c.buoy; this.setSea(b[0], b[2], b[3], b[4], "live"); }
          else if (c.mode === "mood") { const m = MOODS[c.i]; if (!m) return { ok: false, err: "die sfeer bestaat niet" }; s.buoy = -1; s.mood = c.i; this.setSea("Sfeer · " + m[0], (m[1] + m[2]) / 2, (m[3] + m[4]) / 2, 200 + Math.random() * 120, "mood"); }
          else if (c.mode === "preset") { const p = PRESETS[c.i]; if (!p) return { ok: false, err: "die vaste zee bestaat niet" }; s.buoy = -1; this.setSea(p[0], p[1], p[2], p[3], "preset"); }
          else if (c.mode === "log") { if (!s.log.n) return { ok: false, err: "het logboek is leeg" }; s.buoy = -1; this.setSea("Tijdopname uit het logboek", 2.2, 7.5, 260, "replay"); }
          else { const r = s.recs[c.i]; if (!r) return { ok: false, err: "die opname bestaat niet meer" }; s.buoy = -1; this.setSea(r.n, r.hs, r.tp, r.dir, "replay"); }
          return { ok: true };
        case "data": s.data = c.v; s.wifi = (c.v === "wifi"); return { ok: true };
        case "speed": s.speed = c.v; return { ok: true };
        case "bright": if (!(c.v >= 5 && c.v <= 100)) return { ok: false, err: "helderheid tussen 5 en 100 %" }; s.bright = c.v; if (fw) fw.S.brightness = c.v; return { ok: true };
        case "rest": if (!(c.v >= LIM.rest[0] && c.v <= LIM.rest[1])) return { ok: false, err: "rusthoogte tussen 45 en 75 mm" }; s.rest = c.v; if (fw) fw.S.restZ = c.v; return { ok: true };
        case "heading": if (!(c.v >= 0 && c.v < 360)) return { ok: false, err: "richting tussen 0 en 345°" }; s.heading = c.v; if (fw) fw.S.heading = c.v; return { ok: true };
        case "tight_start": s.tightStart = !!c.v; if (fw) fw.S.tightenEveryStart = !!c.v; return { ok: true };
        case "fan": if (c.mode) s.fanMode = c.mode; if (c.on !== undefined) { if (!(c.off < c.on)) return { ok: false, err: "'uit onder' moet lager zijn dan 'aan vanaf'" }; if (c.on > 40) return { ok: false, err: "aan vanaf hoogstens 40 °C" }; s.fanOn = c.on; s.fanOff = c.off; } return { ok: true };
        case "wifi": s.wifi = c.v; if (!c.v && s.data === "wifi") s.data = "phone"; return { ok: true };
        case "jog": {
          if (s.state !== "paused") return { ok: false, err: "eerst pauzeren" };
          if (!(c.n >= 0 && c.n < 8)) return { ok: false, err: "lier 1 tot 8" };
          if (!Number.isFinite(c.mm) || Math.abs(c.mm) > LIM.jog) return { ok: false, err: "hoogstens 100 mm per keer" };
          const w = world.winch[c.n], actual = c.mm * world.dirSign[c.n] * w.wired * w.factor / (world.kf[c.n] || 1); w.out += actual; s.pos[c.n] += c.mm;
          event({ type: "motion", n: c.n, mm: actual, ms: Math.abs(c.mm) / 10 * 1000 });
          return { ok: true, ms: Math.abs(c.mm) / 10 * 1000 }; }
        case "dir_set": if (!(c.n >= 0 && c.n < 8)) return { ok: false, err: "lier 1 tot 8" }; world.dirSign[c.n] = c.sign < 0 ? -1 : 1; return { ok: true };
        case "dir_get": return { ok: true, dir: world.dirSign.slice() };
        case "wind": { if (s.state !== "paused") return { ok: false, err: "eerst pauzeren" }; if (!(c.n >= 0 && c.n < 8)) return { ok: false, err: "lier 1 tot 8" };
          this.windStop(); const w = world.winch[c.n], d = c.dir === "in" ? -1 : 1; s.winding = { n: c.n, dir: c.dir, mm: 0 };
          this._wind = setInterval(() => { const a = 2.5 * d * world.dirSign[c.n] * w.wired * w.factor / (world.kf[c.n] || 1); w.out += a; s.pos[c.n] += 2.5 * d; s.winding.mm += 2.5; event({ type: "motion", n: c.n, mm: a, ms: 100 }); if (s.winding.mm >= 2500) this.windStop(); emit(); }, 100);
          return { ok: true }; }
        case "wind_stop": { const m = s.winding ? s.winding.mm * (s.winding.dir === "in" ? -1 : 1) : 0; this.windStop(); return { ok: true, moved: Math.round(m) }; }
        case "winch_done": this.windStop(); if (c.mode === "tighten" || c.mode === "zero") world.winch.forEach(w => { w.out = 0; }); return { ok: true };
        case "screen_set": Object.assign(s.scr, c.v); return { ok: true };
        case "scale_auto": s.autoScale = !!c.v; return { ok: true };
        case "settings_get": return { ok: true, v: Object.assign({}, s.set) };
        case "settings_set": for (const k in c.v) { const v = c.v[k], L = LIM[k]; if (!L) return { ok: false, err: "onbekende instelling " + k }; if (!Number.isFinite(v)) return { ok: false, err: "geen getal bij " + k }; if (v < L[0] || v > L[1]) return { ok: false, err: k + " moet tussen " + L[0] + " en " + L[1] + " liggen" }; } Object.assign(s.set, c.v); return { ok: true };
        case "rec_save": if (s.recs.length >= DATA.REC_MAX) return { ok: false, err: "het geheugen voor opnames is vol (24)" }; s.recs.unshift({ n: c.n, info: c.info, hs: c.hs, tp: c.tp, dir: c.dir }); return { ok: true };
        case "rec_delete": if (!s.recs[c.i]) return { ok: false, err: "die opname bestaat niet meer" }; s.recs.splice(c.i, 1); return { ok: true };
        case "lib_put": { const e = s.lib.find(x => x.n === c.n); if (e) Object.assign(e, { hs: c.hs, tp: c.tp, dir: c.dir, when: "zonet" }); else { if (s.lib.length >= DATA.LIB_MAX) return { ok: false, err: "de kist is vol (200 boeien)" }; s.lib.push({ n: c.n, hs: c.hs, tp: c.tp, dir: c.dir, when: "zonet" }); } return { ok: true }; }
        case "lib_play": { const e = s.lib.find(x => x.n === c.n); if (!e) return { ok: false, err: "die boei staat niet in de kist" }; s.buoy = -1; this.setSea(e.n, e.hs, e.tp, e.dir, "lib"); return { ok: true }; }
        case "lib_sync": s.lib.forEach(x => { x.when = "zonet (voorbeeld)"; }); return { ok: true };
        case "auto": s.auto = c.v; return { ok: true };
        case "lib_remove": s.lib = s.lib.filter(x => x.n !== c.n); return { ok: true };
        case "log_clear": s.log = { n: 0, from: "" }; return { ok: true };
        case "reboot": s.up = 0; s.state = "live"; return { ok: true };
        case "ota_done": s.fw = c.ver; s.up = 0; s.state = "live"; return { ok: true };
        case "test_display": s.test = { type: "display", until: Date.now() + 6000 }; setTimeout(() => { s.test = null; emit(); }, 6100); return { ok: true };
        case "test_knob": s.test = c.on ? { type: "knob", turns: 0, presses: 0, longs: 0 } : null; return { ok: true };
        case "test_fan": s.test = { type: "fan", until: Date.now() + 5000 }; s.fan = true; setTimeout(() => { s.test = null; emit(); }, 5100); return { ok: true };
        case "pair": return c.code === "482913" ? { ok: true } : { ok: false, err: "die code klopt niet met het scherm" };
        default: return { ok: false, err: "onbekende opdracht" };
      }
    },
    windStop() { if (this._wind) { clearInterval(this._wind); this._wind = null; } this.st.winding = null; },
    /* de "echte" knop van de demo-kist, voor de knoptest */
    physKnob(kind) { const t = this.st.test; if (!t || t.type !== "knob") return; if (kind === "L" || kind === "R") t.turns += kind === "R" ? 1 : -1; else if (kind === "P") t.presses++; else t.longs++; t.last = kind; emit(); }
  };
  /* de demo-kist leeft: warmte, ventilator, sferen */
  setInterval(() => {
    if (Box.impl !== sim) return; const s = sim.st; s.up += 1 / 60 * 5;
    if (s.mode === "mood" && s.state === "live") { const m = MOODS[s.mood], w = (v, a, b, k) => Math.max(a, Math.min(b, v + (Math.random() - .5) * (b - a) * k)); s.hs = w(s.hs, m[1], m[2], .45); s.tp = w(s.tp, m[3], m[4], .3); s.dir = (s.dir + (Math.random() - .5) * 14 + 360) % 360; }
    if (s.mode === "live") s.age = Math.min(s.age + 5 / 60, 90);
    s.temp += (s.state === "live" ? 0.02 : -0.03) + (Math.random() - .5) * 0.04; s.temp = Math.max(22, Math.min(46, s.temp));
    if (!(s.test && s.test.type === "fan")) { if (s.fanMode === "on") s.fan = true; else if (s.fanMode === "off") s.fan = false; else { if (s.temp >= s.fanOn) s.fan = true; if (s.temp <= s.fanOff) s.fan = false; } }
    s.rssi = Math.round(-58 + (Math.random() - .5) * 8);
    emit();
  }, 5000);

  /* =====================================================================
     RealBox – de echte kist, firmware 6.4.0, via de knop op afstand
     ===================================================================== */
  function blankReal() {
    return { real: true, state: "unknown", mode: "box", buoy: -1, label: null, hs: null, tp: null, dir: null, age: null, data: null, temp: null, fan: null, fanMode: null, fanOn: null, fanOff: null, up: null, wifi: null,
      bright: null, tightStart: null, speed: null, fw: null, pos: [null, null, null, null, null, null, null, null], dirSign: [null, null, null, null, null, null, null, null], rest: null, heading: null,
      set: { run: null, hold: null, spd: null, tilt: null, heave: null, sway: null, yaw: null, pz: null, pin: null, scale: null }, autoScale: null, scr: { clock: null, swap: null, sleepClock: null },
      recs: null, lib: null, boxBuoys: null, boxPresets: null, auto: null, sleep: { timer: null, night: null, from: null, to: null }, log: null, clock: null, rssi: null, heap: null, reset: null, phones: null, test: null, busy: "" };
  }
  /* wat 6.4.0 kan, en hoe: "knop" = reeks met de knop op afstand; "stap" = via het begeleide scherm Afstellen */
  const REAL_HOW = { status: "scherm", park: "knop", play: "knop", pause: "knop", jog: "knop", wind: "knop", wind_stop: "knop", dir_set: "knop", dir_get: "knop", winch_done: "knop", bright: "knop", rest: "knop", heading: "knop", gain: "knop", tight_start: "knop",
    tighten: "stap", directions: "stap", slack: "stap", box_buoys: "knop", box_buoy: "knop", box_presets: "knop", box_preset: "knop", box_recs: "knop", box_rec_play: "knop", box_rec_delete: "knop",
    box_save: "knop", box_speed: "knop", box_last: "knop", box_history: "knop", wifi_update: "knop", close_menu: "knop" };
  const KNOB_FLOW = { tighten: 1, directions: 1, slack: 1, close_menu: 1 };
  const real = {
    st: blankReal(),
    reset() { this.st = blankReal(); },
    fromScreen(s) {
      const st = this.st;
      if (s.kind === "splash") st.fw = s.version;
      st.winchOpen = s.kind === "winchsel" || s.kind === "winchstep" || s.kind === "winchjog" || s.kind === "winchrun";
      st.winding = s.kind === "winchrun" ? { n: s.lineIndex, dir: s.dir } : null;
      if (s.kind === "winchsel") st.dirSign[s.lineIndex] = s.sign;
      if (s.kind === "playing") { st.state = s.paused ? "paused" : "live"; st.label = s.buoy; st.hs = s.hs; st.tp = s.tp; }
      else if (s.kind === "message" && s.id === "parked") st.state = "parked";
      else if (s.kind === "message" && s.id === "too_warm") st.state = "hot";
      else if (s.kind === "menu") st.state = "menu";
      else if (s.kind !== "empty") st.state = "busy";
      else st.state = "unknown";
      if (s.kind === "set" && s.num != null) { if (s.title === "Brightness") st.bright = s.num; if (s.title === "Rest height") st.rest = s.num; if (s.title === "Display faces") st.heading = s.num; if (s.title === "Motion gain") st.gain = s.num; }
      if (s.kind === "yesno" && s.title === "Tighten at start") st.tightStartSeen = /^is ON/.test(s.line1);
      if (s.kind === "menu" && s.title === "Buoy") st.boxBuoys = s.items.slice();
      if (s.kind === "menu" && s.title === "Presets") st.boxPresets = s.items.slice();
      if (s.kind === "menu" && (s.title === "Recordings" || s.title === "Delete which?")) st.recs = s.items.map(n => ({ n, info: "in de kist" }));
    },
    async exec(c) {
      const how = REAL_HOW[c.cmd];
      if (!how) return { ok: false, nyi: true, err: NYI };
      if (c.cmd === "status") return { ok: true, status: this.st };
      const st = this.st, K = Knob;
      const inMenu = async (item, body) => { await K.gotoMain(item); const r = await body(); return r; };
      /* naar het scherm "kies een lier" van Winch by hand, vanwaar de kist ook staat */
      const winchSel = async () => {
        let s = await K.refresh();
        if (s.kind === "winchrun") { await K.send("P"); s = await K.waitFor(x => x.kind === "winchjog", 6000, "De lier stopte niet"); }
        if (s.kind === "winchjog" || s.kind === "winchstep") { await K.send("H"); s = await K.waitFor(x => x.kind === "winchsel", 6000, "De kist ging niet terug naar de keuze van de lier"); }
        if (s.kind !== "winchsel") {
          if (s.kind === "playing" || s.kind === "menu") { await K.gotoMain("Winch by hand"); s = await K.waitFor(x => x.kind === "winchsel", 8000, "“Winch by hand” ging niet open. Dat vraagt firmware 6.4.4 of nieuwer"); }
          else throw new K.KnobError("De kist is ergens mee bezig. Maak dat eerst af onder Bedienen", s);
        }
        return s;
      };
      /* lier n klaarzetten op het beweegscherm met de gevraagde stap (5, 25, 100, 0 = blijven winden; null = om het even) */
      const winch = async (n, step) => {
        let s = K.screen;
        if (s.kind === "winchjog" && s.lineIndex === n && (step == null || st.winchStep === step)) return s;
        s = await winchSel();
        let guard = 12;
        while (s.lineIndex !== n) {
          if (--guard < 0) throw new K.KnobError("De keuze van de lier volgt de knop niet", s);
          const cur = s.n, right = ((n - s.lineIndex + 8) % 8) <= 4; await K.send(right ? "R" : "L");
          s = await K.waitFor(x => x.kind !== "winchsel" || x.n !== cur, 5000, "De keuze van de lier bewoog niet");
          if (s.kind !== "winchsel") throw new K.KnobError("De kist verliet de keuze van de lier onverwacht", s);
        }
        await K.send("P"); s = await K.waitFor(x => x.kind === "winchstep" && x.lineIndex === n, 6000, "De kist vroeg de stap niet");
        const want = step == null ? 5 : step; guard = 6;
        while (s.step !== want) {
          if (--guard < 0) throw new K.KnobError("De stap volgt de knop niet", s);
          const cur = s.step; await K.send("R");
          s = await K.waitFor(x => x.kind !== "winchstep" || x.step !== cur, 5000, "De stap veranderde niet");
          if (s.kind !== "winchstep") throw new K.KnobError("De kist verliet de keuze van de stap onverwacht", s);
        }
        await K.send("P"); st.winchStep = want;
        return K.waitFor(x => x.kind === "winchjog" && x.lineIndex === n, 6000, "De kist kwam niet op het lierscherm");
      };
      const backToSea = async () => { await K.waitFor(s => s.kind === "menu" || s.kind === "playing", 30000, "De kist kwam niet terug in het menu"); await K.closeMenu(); };
      try {
        const out = await K.run(c.label || c.cmd, async () => {
          switch (c.cmd) {
            case "close_menu": await K.closeMenu(); return {};
            case "park": await K.gotoMain("Park & switch off"); await K.waitFor(s => s.kind === "message" && s.id === "parked", 40000, "De kist meldde niet dat ze geparkeerd is"); return {};
            case "play": { let s = await K.refresh();
              if (s.kind === "message" && s.id === "parked" && s.line1 === "switch off now,") { await K.send("P"); s = await K.waitFor(x => x.kind === "menu" || x.kind === "playing", 8000, "De kist ging niet verder"); }
              if (s.kind === "menu") s = await K.closeMenu();
              if (s.kind !== "playing") throw new K.KnobError("De kist speelt nog niet", s);
              /* firmware 6.4.4: de zee start nooit vanzelf; een korte druk op het speelscherm = play */
              if (s.paused) { await K.send("P"); await K.waitFor(x => x.kind === "playing" && !x.paused, 6000, "De kist bleef in pauze"); }
              return {}; }
            case "pause": { let s = await K.refresh();
              if (s.kind !== "playing") throw new K.KnobError("Pauzeren kan alleen op het speelscherm", s);
              if (!s.paused) { await K.send("P"); await K.waitFor(x => x.kind === "playing" && x.paused, 6000, "De kist ging niet in pauze. Dat vraagt firmware 6.4.4 of nieuwer"); }
              return {}; }
            case "jog": { const mm = Math.abs(c.mm);
              if ([5, 25, 100].indexOf(mm) < 0) throw new K.KnobError("De kist beweegt een lier per 5, 25 of 100 mm", K.screen);
              let s = await winch(c.n, mm); const cur = s.moved;
              await K.send(c.mm < 0 ? "L" : "R");
              s = await K.waitFor(x => x.kind !== "winchjog" || x.moved !== cur, mm * 100 + 12000, "De lier meldde geen beweging");
              if (s.kind !== "winchjog") throw new K.KnobError("De kist verliet het lierscherm onverwacht", s);
              event({ type: "motion", n: c.n, mm: s.moved - cur, ms: mm / (mm > 5 ? 20 : 10) * 1000 });
              return { ms: 600, moved: s.moved - cur, total: s.moved }; }
            case "wind": { await winch(c.n, 0); await K.send(c.dir === "in" ? "L" : "R");
              await K.waitFor(x => x.kind === "winchrun", 5000, "De lier begon niet te winden"); return {}; }
            case "wind_stop": { let s = await K.refresh(); if (s.kind !== "winchrun") return { moved: s.kind === "winchjog" ? s.moved : 0 };
              await K.send("P"); s = await K.waitFor(x => x.kind === "winchjog", 6000, "De lier stopte niet"); return { moved: s.moved }; }
            case "dir_set": { const want = c.sign < 0 ? -1 : 1;
              await winch(c.n, null);
              if (st.dirSign[c.n] === want) return { same: true };
              await K.send("P"); await K.waitFor(x => x.kind === "yesno" && x.title === "Flip direction", 6000, "De vraag om de richting om te keren kwam niet");
              await K.answer(true); await K.waitFor(x => x.kind === "winchjog", 6000, "De kist kwam niet terug op het lierscherm");
              st.dirSign[c.n] = want;
              /* nalezen wat de kist bewaard heeft: terug naar de keuze van de lier, daar staat het teken */
              await K.send("H"); const v = await K.waitFor(x => x.kind === "winchsel", 6000, "De kist toonde de keuze van de lier niet");
              if (v.lineIndex === c.n && v.sign !== want) throw new K.KnobError("De kist bewaarde de nieuwe richting niet", v);
              return { saved: v.lineIndex === c.n }; }
            case "dir_get": { let s = await winchSel();
              for (let i = 0; i < 8; i++) { st.dirSign[s.lineIndex] = s.sign; const cur = s.n; await K.send("R"); s = await K.waitFor(x => x.kind !== "winchsel" || x.n !== cur, 5000, "De keuze van de lier bewoog niet"); if (s.kind !== "winchsel") throw new K.KnobError("De kist verliet de keuze van de lier", s); }
              return { dir: st.dirSign.slice() }; }
            case "winch_done": { let s = await K.refresh();
              if (!(s.kind === "winchsel" || s.kind === "winchstep" || s.kind === "winchjog" || s.kind === "winchrun")) return { closed: true };
              s = await winchSel(); await K.send("H");
              await K.waitFor(x => x.kind === "yesno" && x.title === "Tighten lines", 6000, "De vraag om te spannen kwam niet");
              if (c.mode === "tighten") { await K.answer(true); await K.waitFor(x => x.kind === "message" && x.id === "tighten_slide", 6000, "De kist begon niet aan het spannen"); return {}; }
              await K.answer(false); await K.waitFor(x => x.kind === "yesno" && x.title === "Taut on block?", 6000, "De vraag over het nulpunt kwam niet");
              if (c.mode === "zero") { await K.answer(true); await K.waitFor(x => x.kind === "message" && x.id === "almost", 30000, "De kist tilde de boei niet van het blokje"); return {}; }
              await K.answer(false); await K.waitFor(x => x.kind === "winchsel", 6000, "De kist kwam niet terug bij de lieren"); return { stayed: true }; }
            case "bright": case "rest": case "heading": case "gain": {
              const M = { bright: ["Brightness", 5], rest: ["Rest height", 1], heading: ["Display faces", 15], gain: ["Motion gain", 0.05] }[c.cmd];
              await K.gotoMain(M[0]); const v = await K.setValue(M[0], c.v, M[1]); st[c.cmd] = v; await backToSea(); return { v }; }
            case "tight_start": await K.gotoMain("Tighten at start");
              await K.waitFor(s => s.kind === "yesno" && s.title === "Tighten at start", 5000, "De vraag over spannen bij de start kwam niet");
              /* "is ON. Keep it on?" en "is OFF. Turn it on?": JA betekent in beide gevallen AAN */
              await K.answer(!!c.v); st.tightStart = !!c.v; await backToSea(); return {};
            case "tighten": await K.gotoMain("Tighten lines"); return {};
            case "directions": await K.gotoMain("Motor directions"); return {};
            case "slack": await K.gotoMain("Slack lines"); return {};
            case "box_buoys": await inMenu("Choose buoy", async () => { const s = await K.waitFor(x => x.kind === "menu" && x.title === "Buoy", 5000, "De boeienlijst ging niet open"); st.boxBuoys = s.items.slice(); st.boxBuoySel = s.sel; await K.send("H"); }); await backToSea(); return { items: st.boxBuoys };
            case "box_buoy": { await K.gotoMain("Choose buoy"); await K.menuChoose(c.name, "Buoy"); await backToSea();
              /* De firmware bewaart de keuze, maar haalt de metingen pas als ze online is (wifi). Offline speelt ze verder wat ze speelde.
                 Daarom nalezen op het speelscherm in plaats van "speelt nu" te beloven. */
              const s = await K.refresh(); st.boxBuoyChosen = c.name;
              if (s.kind === "playing" && s.buoy && s.buoy !== c.name) return { chosenOnly: true, playing: s.buoy };
              return {}; }
            case "box_presets": await K.gotoMain("Replay"); await K.menuChoose("Presets", "Replay"); { const s = await K.waitFor(x => x.kind === "menu" && x.title === "Presets", 5000, "De lijst met vaste zeeën ging niet open"); st.boxPresets = s.items.slice(); await K.send("H"); } await backToSea(); return { items: st.boxPresets };
            case "box_preset": await K.gotoMain("Replay"); await K.menuChoose("Presets", "Replay");
              { const m = await K.waitFor(x => x.kind === "menu" && x.title === "Presets", 5000, "De lijst met standaardgolven ging niet open");
                if (m.items.indexOf(c.name) < 0) { await K.send("H"); await backToSea(); throw new Error("Deze golf staat nog niet in je kist. Daarvoor is firmware 6.4.6 nodig."); } }
              await K.menuChoose(c.name, "Presets"); await backToSea(); return {};
            case "box_last": await K.gotoMain("Replay"); await K.menuChoose("Last stored sea", "Replay"); await backToSea(); return {};
            case "box_history": await K.gotoMain("Replay"); await K.menuChoose("History (time-lapse)", "Replay"); await backToSea(); return {};
            case "box_recs": case "box_rec_play": {
              await K.gotoMain("Replay"); await K.menuChoose("Saved recordings", "Replay");
              const s = await K.waitFor(x => (x.kind === "menu" && x.title === "Recordings") || (x.kind === "message" && x.id === "no_rec"), 6000, "De lijst met opnames ging niet open");
              if (s.kind === "message") { st.recs = []; await backToSea(); if (c.cmd === "box_rec_play") throw new K.KnobError("Er zijn geen opnames in de kist", s); return { items: [] }; }
              st.recs = s.items.map(n => ({ n, info: "in de kist" }));
              if (c.cmd === "box_recs") await K.send("H"); else await K.menuChoose(c.name, "Recordings");
              await backToSea(); return { items: st.recs }; }
            case "box_rec_delete": {
              await K.gotoMain("Delete recording");
              const s = await K.waitFor(x => (x.kind === "menu" && x.title === "Delete which?") || (x.kind === "message" && x.id === "no_rec"), 6000, "De lijst om te wissen ging niet open");
              if (s.kind === "message") { st.recs = []; await backToSea(); throw new K.KnobError("Er zijn geen opnames in de kist", s); }
              await K.menuChoose(c.name, "Delete which?"); await K.waitFor(x => x.kind === "message" && x.id === "deleted", 6000, "De kist meldde niet dat de opname gewist is");
              st.recs = (st.recs || []).filter(r => r.n !== c.name); await backToSea(); return {}; }
            case "box_save": { await K.gotoMain(c.last24h ? "Save last 24 h" : "Save this sea");
              const s = await K.waitFor(x => x.kind === "message" && (x.id === "saved" || x.id === "not_saved" || x.id === "storage_err"), 8000, "De kist meldde niet of het bewaren gelukt is");
              await backToSea(); if (s.id !== "saved") throw new K.KnobError("De kist kon niet bewaren (" + s.title + ")", s);
              if (st.recs) st.recs.push({ n: s.line1, info: "in de kist" }); return { name: s.line1 }; }
            case "box_speed": { const items = { 1: "Real time", 10: "10 x faster", 60: "60 x faster", 360: "360 x (1 day in 4 min)" };
              await K.gotoMain("Replay speed"); await K.menuChoose(items[c.v], "Replay speed"); st.speed = c.v; await backToSea(); return {}; }
            case "wifi_update": { await K.gotoMain("Update firmware");
              await K.waitFor(s => s.kind === "yesno" && s.title === "Update firmware", 5000, "De vraag over de update kwam niet"); await K.answer(true);
              const s = await K.waitFor(x => x.kind === "message" && x.id === "update_qr", 60000, "De kist kwam niet in de update-stand"); return { line1: s.line1, line2: s.line2 }; }
          }
          return {};
        });
        log("ok   " + c.cmd + " (knop op afstand)"); emit(); return Object.assign({ ok: true }, out);
      } catch (e) { log("gestopt  " + c.cmd + " · " + (e.message || e)); emit(); return { ok: false, err: e.message || String(e) }; }
    }
  };
  Knob.onScreen(s => { if (Link.isReal()) { real.fromScreen(s); real.st.busy = Knob.busy ? Knob.busyLabel : ""; emit(); } });
  Link.onState(l => {
    const was = Box.impl;
    if (l.state === "connected" && l.kind !== "sim") { real.reset(); Box.impl = real; log("verbonden met " + l.deviceName + " (protocol v1, knop op afstand)"); }
    else { Box.impl = sim; if (was === real) log("verbinding met de kist verbroken"); }
    emit();
    if (l.state === "connected" && l.kind === "sim") { log("verbonden met de demo-kist (nagebootst)"); Box.timeSet(); }
  });

  /* =====================================================================
     De functies die de schermen gebruiken
     ===================================================================== */
  function factorCmd(txt, label) {
    return new Promise(res => {
      if (Link.state !== "connected") { res({ ok: false, err: "Niet verbonden met de kist." }); return; }
      let done = false; const off = Link.onFactors(t => {
        if (done) return; done = true; clearTimeout(to); off();
        const p = t.trim().split(/\s+/), st = p[1], kf = p.slice(2, 10).map(Number);
        if (kf.length === 8 && kf.every(v => isFinite(v))) Box.impl.st.kf = kf;
        log((st === "ok" ? "ok   " : "geweigerd  ") + label + " · " + kf.map(v => v.toFixed(2)).join(" ")); emit();
        if (st === "ok") res({ ok: true, kf });
        else res({ ok: false, kf, err: st === "busy" ? "De boei speelt. Pauzeer eerst." : "De kist aanvaardt alleen 0,25 tot 4." });
      });
      const to = setTimeout(() => { if (done) return; done = true; off(); log("geen antwoord  " + label);
        res({ ok: false, old: true, err: "De kist antwoordt niet. Dat vraagt firmware 6.4.5 of nieuwer." }); }, 4000);
      Link.sendRaw(txt).catch(e => { if (done) return; done = true; clearTimeout(to); off(); res({ ok: false, err: e.message }); });
    });
  }
  const Box = {
    DATA, NYI, impl: sim, sim, real, logLines: [],
    get st() { return this.impl.st; },
    isReal() { return this.impl === real; },
    on(fn) { subs.push(fn); }, onLog(fn) { logSubs.push(fn); }, onEvent(fn) { evSubs.push(fn); }, emit, log,
    /* kan de kist waarmee we nu praten deze opdracht aan? */
    can(cmd) { return KNOB_FLOW[cmd] ? true : this.impl === sim ? cmd.indexOf("box_") !== 0 && cmd !== "wifi_update" : !!REAL_HOW[cmd]; },
    how(cmd) { return this.impl === sim ? "demo" : (REAL_HOW[cmd] || null); },
    exec(c) { if (KNOB_FLOW[c.cmd] && Link.state === "connected") return real.exec(c);   /* deze gaan altijd via de knop, ook op de demo-kist */
      if (!this.can(c.cmd)) { log("nog niet  " + c.cmd); return Promise.resolve({ ok: false, nyi: true, err: NYI }); } return this.impl.exec(c); },

    /* toestand */
    getStatus() { return this.exec({ cmd: "status" }); },
    timeSet(d) { d = d || new Date(); return this.exec({ cmd: "time_set", t: Math.floor(d.getTime() / 1000), tz: -d.getTimezoneOffset() }); },
    /* spelen */
    play() { return this.exec({ cmd: "play", label: "weer laten spelen" }); }, pause() { return this.exec({ cmd: "pause" }); },
    sleep() { return this.exec({ cmd: "sleep" }); }, wake() { return this.exec({ cmd: "wake" }); },
    park() { return this.exec({ cmd: "park", label: "parkeren" }); },
    setSleep(v) { return this.exec({ cmd: "sleep_set", v }); },
    /* welke zee */
    setSea(o) { return this.exec(Object.assign({ cmd: "source", mode: "spot" }, o)); },                 /* meting of berekening van de telefoon */
    playStorm(o) { return this.exec(Object.assign({ cmd: "source", mode: "storm" }, o)); },
    playBuoy(i) { return this.exec({ cmd: "source", mode: "live", buoy: i }); },
    playMood(i) { return this.exec({ cmd: "source", mode: "mood", i }); },
    playPreset(i) { return this.exec({ cmd: "source", mode: "preset", i }); },
    playRecording(i) { return this.exec({ cmd: "source", mode: "replay", i }); },
    playLog() { return this.exec({ cmd: "source", mode: "log" }); },
    setDataMode(v) { return this.exec({ cmd: "data", v }); }, setSpeed(v) { return this.exec({ cmd: "speed", v }); },
    /* geheugen van de kist */
    recSave(o) { return this.exec(Object.assign({ cmd: "rec_save" }, o)); }, recDelete(i) { return this.exec({ cmd: "rec_delete", i }); },
    libPut(o) { return this.exec(Object.assign({ cmd: "lib_put" }, o)); }, libPlay(n) { return this.exec({ cmd: "lib_play", n }); }, libRemove(n) { return this.exec({ cmd: "lib_remove", n }); },
    libSync() { return this.exec({ cmd: "lib_sync" }); }, setAuto(v) { return this.exec({ cmd: "auto", v }); }, logClear() { return this.exec({ cmd: "log_clear" }); },
    /* onderhoud */
    tighten() { return this.exec({ cmd: "tighten", label: "naar Lijnen spannen" }); }, learnDirections() { return this.exec({ cmd: "directions", label: "naar Draairichtingen" }); },
    slackLines() { return this.exec({ cmd: "slack", label: "naar Lijnen vieren" }); },
    setTightenAtStart(v) { return this.exec({ cmd: "tight_start", v, label: "spannen bij de start " + (v ? "aan" : "uit") }); },
    setBrightness(v) { return this.exec({ cmd: "bright", v, label: "helderheid " + v + " %" }); },
    setRestHeight(v) { return this.exec({ cmd: "rest", v, label: "rusthoogte " + v + " mm" }); },
    setHeading(v) { return this.exec({ cmd: "heading", v, label: "schermrichting " + v + "°" }); },
    setGain(v) { return this.exec({ cmd: "gain", v, label: "sterkte " + v }); },
    setFan(o) { return this.exec(Object.assign({ cmd: "fan" }, o)); }, setWifi(v) { return this.exec({ cmd: "wifi", v }); },
    setScreen(v) { return this.exec({ cmd: "screen_set", v }); }, setScaleAuto(v) { return this.exec({ cmd: "scale_auto", v }); },
    settingsGet() { return this.exec({ cmd: "settings_get" }); }, settingsSet(v) { return this.exec({ cmd: "settings_set", v }); },
    reboot() { return this.exec({ cmd: "reboot" }); }, pair(code) { return this.exec({ cmd: "pair", code }); },
    /* service en tests */
    jog(n, mm) { return this.exec({ cmd: "jog", n, mm, label: "lier " + (n + 1) + " bewegen" }); }, setDirection(n, sign) { return this.exec({ cmd: "dir_set", n, sign, label: "richting van lier " + (n + 1) }); },
    wind(n, dir) { return this.exec({ cmd: "wind", n, dir, label: "lier " + (n + 1) + " blijven winden" }); }, windStop() { return this.exec({ cmd: "wind_stop", label: "lier stoppen" }); },
    readDirections() { return this.exec({ cmd: "dir_get", label: "richtingen uit de kist lezen" }); }, winchDone(mode) { return this.exec({ cmd: "winch_done", mode, label: "lieren afsluiten" }); },
    testDisplay() { return this.exec({ cmd: "test_display" }); }, testKnob(on) { return this.exec({ cmd: "test_knob", on }); }, testFan() { return this.exec({ cmd: "test_fan" }); },
    /* firmware 6.4.5: factor per lier (gemeten ÷ gevraagd), rechtstreeks via Bluetooth, niet via de knop */
    async factors() { return factorCmd("K?", "factoren lezen"); },
    async setFactor(n, v) { return factorCmd("K" + (n + 1) + "=" + (Math.round(v * 100) / 100).toFixed(2), "factor lier " + (n + 1) + " = " + v.toFixed(2).replace(".", ",")); },
    /* updates */
    otaDone(ver) { return this.exec({ cmd: "ota_done", ver }); },
    wifiUpdateStart() { return this.exec({ cmd: "wifi_update", label: "update-stand starten" }); },
    /* alleen firmware 6.4.0: wat de kist zelf in haar menu heeft */
    boxBuoys() { return this.exec({ cmd: "box_buoys", label: "boeienlijst lezen" }); }, boxPlayBuoy(name) { return this.exec({ cmd: "box_buoy", name, label: "boei " + name }); },
    boxPresets() { return this.exec({ cmd: "box_presets", label: "vaste zeeën lezen" }); }, boxPlayPreset(name) { return this.exec({ cmd: "box_preset", name, label: "vaste zee " + name }); },
    boxRecordings() { return this.exec({ cmd: "box_recs", label: "opnames lezen" }); }, boxPlayRecording(name) { return this.exec({ cmd: "box_rec_play", name, label: "opname " + name }); },
    boxDeleteRecording(name) { return this.exec({ cmd: "box_rec_delete", name, label: "opname wissen" }); }, boxSave(last24h) { return this.exec({ cmd: "box_save", last24h, label: "zee bewaren" }); },
    boxSpeed(v) { return this.exec({ cmd: "box_speed", v, label: "afspeelsnelheid" }); }, boxPlayLast() { return this.exec({ cmd: "box_last", label: "laatst bewaarde zee" }); },
    boxPlayHistory() { return this.exec({ cmd: "box_history", label: "logboek versneld" }); }, closeMenu() { return this.exec({ cmd: "close_menu", label: "menu sluiten" }); }
  };
  /* de knop-demo en de volledige demo horen bij dezelfde kist: houd ze gelijk */
  Link.onState(l => { const fw = Link.sim(); if (!fw || fw._boxHooked) return; fw._boxHooked = true;
    fw.onEvent(ev => { const s = sim.st;
      if (ev.type === "buoy") { s.buoy = -1; sim.setSea(ev.name, ev.hs, ev.tp, 240, "lib"); }
      if (ev.type === "settings") { s.rest = ev.S.restZ; s.bright = ev.S.brightness; s.tightStart = ev.S.tightenEveryStart; s.heading = ev.S.heading; }
      event(ev); emit(); });
    fw.onMotion((n, mm, ms) => event({ type: "motion", n, mm, ms }));
  });

  OM.Box = Box;
})(window.OM = window.OM || {});
