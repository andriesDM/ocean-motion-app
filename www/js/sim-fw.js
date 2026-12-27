/* Ocean Motion – Demo-kist: bootst de schermen en het knopgedrag van firmware 6.4.4 na.
   Geschreven naast main.cpp / ui.cpp / ble.cpp: zelfde functies, zelfde teksten, zelfde volgorde, zelfde wachttijden.
   Niet uit de broncode bekend en dus VERZONNEN voor de demo: de namen van de boeien en vaste zeeën (config.h),
   de standaard rusthoogte, de update-adressen en hoe lang een beweging duurt (motion.cpp).
   Extra voor de testschermen: elke lier heeft een eigen factor (werkelijke weg / gevraagde weg) en kan verkeerd om bedraad zijn. */
(function (OM) {
  "use strict";
  const STOP = { stop: true };
  const LINE_NAME = OM.Screen.LINE_NAME, MAIN_MENU = OM.Screen.MAIN_MENU;
  const BUOYS = ["Westhinder", "Wandelaar", "Europlatform", "K13", "M6 Atlantic", "Monterey Bay"];           /* demo */
  const BUOY_SEA = [[1.4, 5.8], [1.1, 5.2], [1.8, 6.4], [2.0, 6.8], [4.8, 13.1], [2.4, 12.9]];                 /* demo */
  const PRESETS = [["Calm North Sea", 0.4, 4], ["Fresh breeze Westh.", 1.3, 5.5], ["North Sea storm", 4.5, 8.5], ["Atlantic swell", 3.0, 14], ["Biscay winter storm", 7.5, 12],
    ["Hawaii north swell", 2.4, 15], ["Long ground swell", 1.8, 18],                                            /* 6.4.5; hoogste van windzee en deining */
    ["Light breeze", 0.7, 4.5], ["Long swell", 2.0, 13], ["Big slow swell", 4.0, 16], ["Choppy sea", 1.5, 5], ["Short storm", 3.0, 7], ["Heavy storm", 5.0, 11.5]];   /* 6.4.6 */
  const TENSION_MM = 250, TENSION_SPEED = 10;
  const fmt = (v, d) => Number(v).toFixed(d);

  function FwSim(opts) {
    opts = opts || {};
    this.onNotify = opts.onNotify || function () {};
    this.speed = opts.speed || 1;                 /* 1 = echte tijd; 4 = vier keer sneller */
    this.scenario = opts.scenario || "normal";    /* normal | first | powerloss */
    this.version = "6.4.5";
    this.S = { buoy: 0, brightness: 70, restZ: 60, heading: 0, dirSign: [1, 1, 1, 1, 1, 1, 1, 1], calibrated: true, gain: 1.0,
               online: false, replaySpr: 1800, tightenEveryStart: false, kf: [1, 1, 1, 1, 1, 1, 1, 1] };
    /* lieren: factor = werkelijke weg per gevraagde mm; wired = -1 als de motor verkeerd om draait bij "in" */
    this.winch = [];
    const F = opts.factors || [1, 1, 0.5, 1, 1, 0.92, 1, 1], inv = opts.inverted == null ? 5 : opts.inverted;
    for (let i = 0; i < 8; i++) this.winch.push({ factor: F[i], wired: i === inv ? -1 : 1, out: 0, moving: 0 });
    if (opts.winch) this.winch = opts.winch;       /* gedeeld met de volledige demo-kist (box.js) */
    if (opts.dirSign) this.S.dirSign = opts.dirSign;
    if (opts.S) Object.assign(this.S, opts.S);
    this.recordings = ["Westhinder 14-11", "Westhinder 02-12 24h"];
    this.replayName = ""; this.sea = { hs: BUOY_SEA[0][0], tp: BUOY_SEA[0][1] };
    this.parked = false; this.seaEnabled = false; this.userPaused = true; this.motionSubs = []; this.eventSubs = [];
    this.enc = 0; this.encLast = 0; this.shortEvt = false; this.longEvt = false;
    this.dead = true; this.connected = false; this.resend = false; this.last = ""; this.mirrorLast = null;
    this.external = opts.external || null;         /* {sea(): {name,hs,tp}|null} – de volledige demo-kist kan de zee opleggen */
  }
  const P = FwSim.prototype;

  /* ---------- tijd ---------- */
  P.delay = function (ms) { return new Promise((res, rej) => { setTimeout(() => this.dead ? rej(STOP) : res(), Math.max(0, ms / this.speed)); }); };
  P.tick = function () { return new Promise((res, rej) => { setTimeout(() => this.dead ? rej(STOP) : res(), 12); }); };

  /* ---------- knop (ui.cpp) ---------- */
  P.takeDelta = function () { const d = this.enc - this.encLast; this.encLast = this.enc; return d; };
  P.takePress = function () { const e = this.shortEvt; this.shortEvt = false; return e; };
  P.takeLongPress = function () { const e = this.longEvt; this.longEvt = false; return e; };
  P.inject = function (delta, press, longPress) { this.enc += delta; if (press) this.shortEvt = true; if (longPress) this.longEvt = true; };

  /* ---------- Bluetooth (ble.cpp) ---------- */
  P.bleConnect = function () { this.connected = true; this.resend = true; };
  P.bleDisconnect = function () { this.connected = false; };
  P.bleWrite = function (str) {
    str = String(str);
    if (/^K/i.test(str)) {   /* 6.4.5: factor per lier */
      const line = st => "FACTORS " + st + " " + this.S.kf.map(v => v.toFixed(2)).join(" ");
      const m = /^K(\d)=([\d.]+)$/i.exec(str);
      if (str[1] === "?") this.extra = line("ok");
      else if (!m || +m[1] < 1 || +m[1] > 8 || !(+m[2] >= 0.25 && +m[2] <= 4)) this.extra = line("bad");
      else if (this.seaEnabled) this.extra = line("busy");
      else { this.S.kf[+m[1] - 1] = Math.round(+m[2] * 100) / 100; this.extra = line("ok"); }
      return;
    }
    for (const ch of String(str)) switch (ch) {
      case "L": case "l": this.inject(-1, false, false); break;
      case "R": case "r": this.inject(+1, false, false); break;
      case "P": case "p": this.inject(0, true, false); break;
      case "H": case "h": this.inject(0, false, true); break;
      case "?": this.resend = true; break;
      default: break;
    }
  };
  P.bleTask = async function () {
    let sent = ""; const enc = new TextEncoder();
    for (;;) {
      await this.delay(60);
      if (!this.connected) { sent = ""; continue; }
      if (this.extra) { const x = this.extra; this.extra = null; const b = enc.encode(x + "\n~\n"); for (let i = 0; i < b.length; i += 20) { this.onNotify(b.slice(i, i + 20)); await this.delay(8); } }
      const cur = this.last;
      if (this.resend || cur !== sent) {
        if (this.resend) await this.delay(600);
        this.resend = false; sent = cur;
        const bytes = enc.encode(cur + "\n~\n");
        for (let i = 0; i < bytes.length; i += 20) { if (!this.connected) break; this.onNotify(bytes.slice(i, i + 20)); await this.delay(8); }
      }
    }
  };

  /* ---------- schermen als tekst (ui.cpp, mirror) ---------- */
  P.mirror = function (t) { if (t === this.mirrorLast) return; this.mirrorLast = t; this.last = t; };
  P.splash = function (v) { this.mirror("OCEAN MOTION " + v); };
  P.message = function (title, l1, l2) { this.mirror(title + "\n" + (l1 || "") + "\n" + (l2 || "")); };
  P.status = function () {
    const ext = this.external && this.external.sea && this.external.sea();
    const name = ext ? ext.name : (this.replayName || BUOYS[this.S.buoy]), sea = ext || this.sea;
    this.mirror("PLAYING: " + name + "\nwave " + fmt(sea.hs, 1) + " m, period " + fmt(sea.tp, 0) + " s" + (this.userPaused ? "\nPAUSED - press = play" : ""));
  };
  P.menu = function (title, items, sel) { let m = "MENU: " + title; items.forEach((it, i) => { m += "\n" + (i === sel ? "  --> " : "      ") + it; }); this.mirror(m); };
  P.valueEdit = function (title, value, hint) { this.mirror("SET: " + title + "\n  " + value + "\n" + hint); };
  P.progress = function (title, pct, line) { this.mirror(title + "  " + (Math.floor(pct / 10) * 10) + " %\n" + line); };
  P.qr = function (title, l1, l2) { this.mirror(title + "\n" + l1 + "\n" + l2); };

  /* ---------- lieren ---------- */
  P.onMotion = function (fn) { this.motionSubs.push(fn); };
  P.onEvent = function (fn) { this.eventSubs.push(fn); };
  P.emit = function (ev) { this.eventSubs.forEach(f => { try { f(ev); } catch (e) { console.error(e); } }); };
  /* mm > 0 = lijn uit, mm < 0 = lijn in (zoals motion.jog); sign = richtingsteken waarmee de firmware nu rekent */
  P.moveWinch = function (i, mm, speed, sign) {
    const w = this.winch[i], actual = mm * (sign == null ? this.S.dirSign[i] : sign) * w.wired * w.factor / (this.S.kf[i] || 1);
    w.out += actual; const ms = Math.abs(mm) / speed * 1000;
    this.motionSubs.forEach(f => { try { f(i, actual, ms / this.speed); } catch (e) { console.error(e); } });
    return ms;
  };
  P.jog = async function (i, mm, speed, sign) { await this.delay(this.moveWinch(i, mm, speed, sign)); };

  /* ---------- wachten op de knop ---------- */
  P.waitPress = async function () { while (!this.takePress()) await this.tick(); };
  P.waitPressOrBack = async function () {
    await this.delay(50); this.takePress(); this.takeLongPress();
    for (;;) { if (this.takeLongPress()) { this.takePress(); return false; } if (this.takePress()) return true; await this.tick(); }
  };
  P.askYesNo = async function (title, line1) {
    let yes = true;
    await this.delay(50); this.takePress(); this.takeLongPress(); this.takeDelta();
    this.message(title, line1, "> YES <    no");
    for (;;) {
      const d = this.takeDelta();
      if (d) { yes = d > 0 ? false : true; this.message(title, line1, yes ? "> YES <    no" : "yes    > NO <"); }
      if (this.takePress()) return yes;
      await this.tick();
    }
  };
  P.runMenu = async function (title, items, sel) {
    const n = items.length; this.menu(title, items, sel);
    for (;;) {
      const d = this.takeDelta();
      if (d) { sel = (sel + (d > 0 ? 1 : -1)) % n; if (sel < 0) sel += n; this.menu(title, items, sel); await this.delay(100); /* het hertekenen duurt ~0,1 s */ }
      if (this.takePress()) return sel;
      if (this.takeLongPress()) return -1;
      await this.tick();
    }
  };
  P.editValue = async function (title, v, lo, hi, step, dec, unit, live) {
    let redraw = true;
    for (;;) {
      if (redraw) { this.valueEdit(title, fmt(v, dec) + unit, "turn to change, press to save"); redraw = false; }
      const d = this.takeDelta();
      if (d) { v = Math.max(lo, Math.min(hi, v + (d > 0 ? step : -step))); v = Math.round(v * 1000) / 1000; if (live) await live(v); redraw = true; }
      if (this.takePress()) return v;
      await this.tick();
    }
  };

  /* ---------- afstellen (main.cpp) ---------- */
  P.learnDirections = async function () {
    const S = this.S;
    for (let i = 0; i < 8; i++) {
      let isIn = true;
      for (;;) {
        this.message("Line " + (i + 1), LINE_NAME[i], "watch it now");
        await this.delay(1200);
        await this.jog(i, -15, 10, 1);
        await this.delay(50); this.takePress(); this.takeLongPress(); this.takeDelta();
        let repeat = false; isIn = true;
        this.message(LINE_NAME[i], "shorter? > YES <  no", "hold 1 s = again");
        for (;;) {
          const d = this.takeDelta();
          if (d) { isIn = d < 0; this.message(LINE_NAME[i], isIn ? "shorter? > YES <  no" : "shorter?  yes  > NO <", "hold 1 s = again"); }
          if (this.takeLongPress()) { this.takePress(); repeat = true; break; }
          if (this.takePress()) break;
          await this.tick();
        }
        if (!repeat) break;
        await this.jog(i, 15, 10, 1);
      }
      S.dirSign[i] = isIn ? 1 : -1;
      await this.jog(i, isIn ? 15 : -15, 10, S.dirSign[i]);
    }
    this.emit({ type: "directions", dirSign: S.dirSign.slice() });
  };
  P.tightenAll = async function () {
    this.seaEnabled = false; await this.delay(30);
    this.message("Tighten the lines", "buoy in its cup,", "hold it upright, press");
    await this.waitPress();
    for (let s = 3; s > 0; s--) { this.message("Hold the buoy", "upright, in its cup", String(s)); await this.delay(1000); }
    for (let i = 0; i < 8; i++) this.moveWinch(i, -TENSION_MM, TENSION_SPEED);
    const total = TENSION_MM / TENSION_SPEED * 1000; let t = 0;
    while (t < total) { this.progress("Tightening", Math.min(100, Math.floor(t * 100 / total)), "keep holding"); await this.delay(100); t += 100; }
    /* een lijn die de goede kant op draait staat nu strak (de motor slipt); een verkeerd draaiende lier heeft 250 mm gevierd */
    this.winch.forEach((w, i) => { w.out = (this.S.dirSign[i] * w.wired > 0) ? 0 : 250 * w.factor; });
    this.emit({ type: "tightened", slack: this.winch.map(w => w.out > 1) });
    this.message("Let go now", "all 8 lines pull", "");
    await this.delay(1500);
  };
  P.liftOffBlock = async function () {
    await this.delay(800);
    this.message("Almost there", "take the block away", "then press");
    await this.waitPress();
    await this.delay(800);
    this.parked = false; this.userPaused = true; this.seaEnabled = false;     /* 6.4.4: wacht in rust op play */
  };
  /* 6.4.4: één lier met de hand winden (main.cpp winchByHand) */
  P.flushKnob = async function () { await this.delay(50); this.takePress(); this.takeLongPress(); this.takeDelta(); };
  P.zeroOnBlock = function () { this.winch.forEach(w => { w.out = 0; }); this.emit({ type: "tightened", slack: this.winch.map(() => false) }); };
  P.winchByHand = async function () {
    const S = this.S, STEPS = [5, 25, 100, 0]; this.seaEnabled = false; await this.delay(30);
    let w = 0;
    const selScr = () => this.message("Winch " + (w + 1) + "  dir " + (S.dirSign[w] > 0 ? "+" : "-"), LINE_NAME[w], "press=take  1 s=done");
    const stepTxt = si => STEPS[si] ? "step " + STEPS[si] + " mm" : "keeps winding";
    for (;;) {
      let done = false;
      await this.flushKnob(); selScr();
      for (;;) {
        const d = this.takeDelta();
        if (d) { w = ((w + (d > 0 ? 1 : -1)) % 8 + 8) % 8; selScr(); }
        if (this.takeLongPress()) { this.takePress(); done = true; break; }
        if (this.takePress()) break;
        await this.tick();
      }
      if (done) {
        if (await this.askYesNo("Tighten lines", "wind all 8 in now?")) {
          this.message("Tighten lines", "slide the block", "under the buoy, press"); await this.flushKnob(); await this.waitPress();
          await this.tightenAll(); await this.liftOffBlock(); return;
        }
        if (await this.askYesNo("Taut on block?", "use this as zero")) { this.zeroOnBlock(); await this.liftOffBlock(); return; }
        continue;
      }
      let si = 0, back = false;
      await this.flushKnob(); this.message(LINE_NAME[w], stepTxt(si), "turn=change  press=ok");
      for (;;) {
        const d = this.takeDelta();
        if (d) { si = ((si + (d > 0 ? 1 : -1)) % 4 + 4) % 4; this.message(LINE_NAME[w], stepTxt(si), "turn=change  press=ok"); }
        if (this.takeLongPress()) { this.takePress(); back = true; break; }
        if (this.takePress()) break;
        await this.tick();
      }
      if (back) continue;
      const stepMm = STEPS[si]; let total = 0;
      const jogScr = () => this.message(LINE_NAME[w], "left=in  right=out", "moved " + (total >= 0 ? "+" : "") + total + " mm");
      await this.flushKnob(); jogScr();
      for (;;) {
        let d = this.takeDelta();
        if (d) {
          d = d > 0 ? 1 : -1;
          if (stepMm) { await this.jog(w, stepMm * d, stepMm > 5 ? 20 : 10); total += stepMm * d; }
          else {
            this.message(LINE_NAME[w], d < 0 ? "winding IN ..." : "paying OUT ...", "any tap = stop");
            let mm = 0;
            while (mm < 2500) { if (this.takeDelta() || this.takePress() || this.takeLongPress()) break; this.moveWinch(w, 2.5 * d, 25); mm += 2.5; await this.delay(100); }
            await this.delay(100); this.takePress(); this.takeLongPress();
            total += Math.round(mm) * d;
          }
          this.takeDelta(); jogScr();
        }
        if (this.takeLongPress()) { this.takePress(); break; }
        if (this.takePress()) {
          if (await this.askYesNo("Flip direction", "of this winch?")) { S.dirSign[w] = -S.dirSign[w]; this.emit({ type: "directions", dirSign: S.dirSign.slice() }); }
          await this.flushKnob(); jogScr();
        }
        await this.tick();
      }
    }
  };
  P.serviceMode = async function () {
    this.seaEnabled = false; await this.delay(50);
    this.message("Service", "paying out 200 mm", "on all 8 lines");
    for (let i = 0; i < 8; i++) this.moveWinch(i, 200, 25);
    await this.delay(8000);
    this.parked = false;
    this.message("Lines are slack", "lay the buoy on the deck", "open the box from below");
    await this.delay(2500);
    this.message("Service", "when the box is closed", "again: press the knob");
    await this.waitPress();
    this.message("Tighten lines", "slide the block", "under the buoy, press"); await this.waitPress();
    await this.tightenAll(); await this.liftOffBlock();
  };
  P.parkNow = async function (l1, l2) { this.seaEnabled = false; await this.delay(50); await this.delay(1500); this.parked = true; this.message("Parked", l1, l2); };

  /* ---------- menu's ---------- */
  P.chooseBuoy = async function () {
    const sel = await this.runMenu("Buoy", BUOYS, this.S.buoy);
    if (sel >= 0 && sel !== this.S.buoy) { this.S.buoy = sel; this.replayName = ""; this.sea = { hs: BUOY_SEA[sel][0], tp: BUOY_SEA[sel][1] }; this.emit({ type: "buoy", name: BUOYS[sel], hs: this.sea.hs, tp: this.sea.tp }); }
  };
  P.startReplay = async function (name, hs, tp) {
    if (name == null) { this.message("Nothing stored", "go online first", "or pick a preset"); await this.delay(1800); return; }
    this.replayName = name; this.sea = { hs, tp }; this.emit({ type: "buoy", name, hs, tp });
  };
  P.replayMenu = async function () {
    const sel = await this.runMenu("Replay", ["Last stored sea", "History (time-lapse)", "Saved recordings", "Presets", "Back"], 0);
    if (sel < 0 || sel === 4) return;
    const b = this.S.buoy;
    if (sel === 0 || sel === 1) await this.startReplay(BUOYS[b], BUOY_SEA[b][0], BUOY_SEA[b][1]);
    else if (sel === 2) {
      if (!this.recordings.length) { this.message("No recordings", "use Save this sea", "while online"); await this.delay(1800); return; }
      const r = await this.runMenu("Recordings", this.recordings, 0); if (r < 0) return;
      await this.startReplay(this.recordings[r], 2.6, 7.5);
    } else { const p = await this.runMenu("Presets", PRESETS.map(x => x[0]), 0); if (p < 0) return; await this.startReplay(PRESETS[p][0], PRESETS[p][1], PRESETS[p][2]); }
  };
  P.replaySpeedMenu = async function () {
    const spr = [1800, 180, 30, 5]; let cur = 0; spr.forEach((v, i) => { if (Math.abs(this.S.replaySpr - v) < 1) cur = i; });
    const sel = await this.runMenu("Replay speed", ["Real time", "10 x faster", "60 x faster", "360 x (1 day in 4 min)"], cur);
    if (sel >= 0) this.S.replaySpr = spr[sel];
  };
  P.saveThisSea = async function (last24h) {
    const d = new Date(), who = this.replayName || BUOYS[this.S.buoy];
    const nm = who.slice(0, 14) + " " + String(d.getDate()).padStart(2, "0") + "-" + String(d.getMonth() + 1).padStart(2, "0") + (last24h ? " 24h" : "");
    const ok = this.recordings.length < 24; if (ok) this.recordings.push(nm);
    this.message(ok ? "Saved" : "Not saved", ok ? nm : "memory full?", ""); await this.delay(1500);
  };
  P.deleteRecording = async function () {
    if (!this.recordings.length) { this.message("No recordings", "", ""); await this.delay(1200); return; }
    const sel = await this.runMenu("Delete which?", this.recordings, 0); if (sel < 0) return;
    const nm = this.recordings.splice(sel, 1)[0]; this.message("Deleted", nm, ""); await this.delay(1200);
  };
  P.updateFirmware = async function () {
    if (!(await this.askYesNo("Update firmware", "Buoy parks first. Go on?"))) return;
    await this.parkNow("starting Wi-Fi", "for the update..."); await this.delay(2500);
    this.qr("Update", "Wi-Fi OceanMotion-demo", "pw demo-1234");     /* verzonnen voor de demo */
    this.takePress();
    await this.waitPress();                                           /* in de demo: druk = stoppen */
  };
  P.settingsMenu = async function () {
    const S = this.S; this.seaEnabled = false; await this.delay(30);
    let sel = 0;
    for (;;) {
      sel = await this.runMenu("Settings", MAIN_MENU, sel);
      if (sel < 0 || sel === MAIN_MENU.length - 1) break;
      switch (sel) {
        case 0: await this.chooseBuoy(); break;
        case 1: S.restZ = await this.editValue("Rest height", S.restZ, 45, 75, 1, 0, " mm", async () => { await this.delay(400); }); break;
        case 2: S.gain = await this.editValue("Motion gain", S.gain, 0.3, 1.5, 0.05, 2, ""); break;
        case 3: S.brightness = await this.editValue("Brightness", S.brightness, 5, 100, 5, 0, " %"); break;
        case 4: S.heading = await this.editValue("Display faces", S.heading, 0, 345, 15, 0, " deg"); break;
        case 5: this.message("Tighten lines", "block under the buoy", "press. Hold 1 s = back"); if (!(await this.waitPressOrBack())) break;
                await this.tightenAll(); await this.liftOffBlock(); break;
        case 6: for (let i = 0; i < 8; i++) this.moveWinch(i, 30, 25); await this.delay(1200);
                this.message("Slack lines", "30 mm paid out", "press when done"); await this.waitPress();
                await this.tightenAll(); await this.liftOffBlock(); break;
        case 7: this.message("Motor directions", "press = start", "hold 1 s = back"); if (!(await this.waitPressOrBack())) break;
                await this.learnDirections();
                if (await this.askYesNo("Tighten lines", "now?")) { await this.tightenAll(); await this.liftOffBlock(); }   /* 6.4.4: spannen is een keuze */
                break;
        case 8: await this.winchByHand(); break;
        case 9: await this.serviceMode(); break;
        case 10: this.message("Wi-Fi", "forgotten", "restarting..."); await this.delay(1500); throw { restart: true };
        case 11: this.message("Online", "connecting...", ""); await this.delay(3000); this.message("No Wi-Fi", "staying offline", ""); await this.delay(1500); break;
        case 12: await this.replayMenu(); break;
        case 13: await this.replaySpeedMenu(); break;
        case 14: await this.saveThisSea(false); break;
        case 15: await this.saveThisSea(true); break;
        case 16: await this.deleteRecording(); break;
        case 17: S.tightenEveryStart = await this.askYesNo("Tighten at start", S.tightenEveryStart ? "is ON. Keep it on?" : "is OFF. Turn it on?"); break;
        case 18: await this.parkNow("switch off now,", "or press to go on"); await this.waitPress(); break;
        case 19: await this.updateFirmware(); break;
      }
      this.emit({ type: "settings", S: Object.assign({}, S) });
    }
    this.parked = false; this.seaEnabled = !this.userPaused;      /* 6.4.4: zoals het was vóór het menu */
    await this.flushKnob();
  };

  /* ---------- setup() en loop() ---------- */
  P.main = async function () {
    for (;;) {
      try {
        this.enc = this.encLast = 0; this.shortEvt = this.longEvt = false;
        this.splash(this.version);
        await this.delay(1500);
        if (this.scenario === "first") { this.S.calibrated = false; this.scenario = "normal"; }
        const powerloss = this.scenario === "powerloss"; this.scenario = "normal";
        if (!this.S.calibrated) {
          this.message("First start", "buoy in the cup", "of its block, press"); await this.waitPress();
          await this.learnDirections(); await this.tightenAll(); this.S.calibrated = true; await this.liftOffBlock();
        } else if (this.S.tightenEveryStart || (powerloss && await this.askYesNo("Power was lost", "Re-tighten the lines?"))) {
          this.message("Tighten lines", "slide the block", "under the buoy, press"); await this.waitPress();
          await this.tightenAll(); await this.liftOffBlock();
        }
        this.userPaused = true; this.seaEnabled = false;          /* 6.4.4: start in pauze, korte druk = play */
        await this.flushKnob();
        for (;;) {
          if (this.takePress()) { this.userPaused = !this.userPaused; this.parked = false; this.seaEnabled = !this.userPaused; this.emit({ type: "play", paused: this.userPaused }); }
          if (this.takeLongPress()) { await this.settingsMenu(); continue; }
          if (this.takeDelta() !== 0) { await this.chooseBuoy(); }
          this.status();
          await this.delay(200);
        }
      } catch (e) { if (e && e.restart) continue; if (e === STOP) return; throw e; }
    }
  };
  P.start = function () {
    if (!this.dead) return; this.dead = false;
    this.main().catch(e => { if (e !== STOP) console.error("Demo-kist:", e); });
    this.bleTask().catch(e => { if (e !== STOP) console.error("Demo-kist:", e); });
  };
  P.stop = function () { this.dead = true; this.connected = false; };

  FwSim.BUOYS = BUOYS; FwSim.BUOY_SEA = BUOY_SEA; FwSim.PRESETS = PRESETS;
  OM.FwSim = FwSim;
})(window.OM = window.OM || {});
