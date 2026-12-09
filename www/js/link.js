/* Ocean Motion – verbinding met de kist (protocol v1, firmware 6.4.0).
   Eén interface:  OM.Link.connect(kind?) · disconnect() · send(char) · onScreen(fn) · onState(fn)
   Drie achterkanten, vanzelf gekozen (OM.Link.pick()):
     "native" = Capacitor-plugin @capacitor-community/bluetooth-le (in de APK)
     "web"    = Web Bluetooth (Chrome op Android of pc)
     "sim"    = ingebouwde Demo-kist (OM.FwSim, bootst firmware 6.4.0 na)
   De kist stuurt haar scherm als UTF-8-tekst in stukjes van 20 bytes; een regel met alleen "~" sluit af. */
(function (OM) {
  "use strict";
  const NUS = "6e400001-b5a3-f393-e0a9-e50e24dcca9e";
  const RX  = "6e400002-b5a3-f393-e0a9-e50e24dcca9e";   /* app -> kist */
  const TX  = "6e400003-b5a3-f393-e0a9-e50e24dcca9e";   /* kist -> app (notify) */
  const NAME_PREFIX = "Ocean Motion";
  const VALID = "LRPH?";

  /* ---- stukjes aaneenrijgen tot een volledig scherm ---- */
  function Assembler(onFrame) {
    let dec = new TextDecoder("utf-8"), buf = "";
    return {
      reset() { dec = new TextDecoder("utf-8"); buf = ""; },
      push(bytes) {
        buf += dec.decode(bytes, { stream: true });
        for (;;) {
          let cut = -1, skip = 0;
          if (buf.startsWith("~\n")) { cut = 0; skip = 2; }
          else { const i = buf.indexOf("\n~\n"); if (i >= 0) { cut = i; skip = 3; } }
          if (cut < 0) break;
          const frame = buf.slice(0, cut); buf = buf.slice(cut + skip);
          onFrame(frame);
        }
        if (buf.length > 8192) buf = buf.slice(-2048);   /* nooit eindeloos groeien als de afsluiter zoek raakt */
      }
    };
  }

  const screenSubs = [], stateSubs = [], factorSubs = [];
  const Link = {
    NUS, RX, TX,
    state: "idle",            /* idle | connecting | connected | error */
    kind: null,               /* native | web | sim */
    deviceName: "", error: "", lastScreen: null, lastScreenAt: 0, frames: 0,
    onScreen(fn) { screenSubs.push(fn); }, onState(fn) { stateSubs.push(fn); },
    isNative() { try { return !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()); } catch (e) { return false; } },
    hasWebBluetooth() { return !!(navigator.bluetooth && navigator.bluetooth.requestDevice); },
    hasBluetooth() { return this.isNative() || this.hasWebBluetooth(); },
    pick() { return this.isNative() ? "native" : this.hasWebBluetooth() ? "web" : "sim"; },
    isReal() { return this.state === "connected" && this.kind !== "sim"; },
    isSim() { return this.state === "connected" && this.kind === "sim"; }
  };
  let backend = null, session = 0;
  const asm = Assembler(text => {
    /* firmware 6.4.5: het antwoord op "K?" / "K5=2.15" komt als eigen regel "FACTORS ok 1.23 …", geen scherm */
    if (/^FACTORS /.test(text)) { factorSubs.slice().forEach(f => { try { f(text); } catch (e) { console.error(e); } }); return; }
    Link.lastScreen = text; Link.lastScreenAt = Date.now(); Link.frames++; screenSubs.slice().forEach(f => { try { f(text); } catch (e) { console.error(e); } }); });
  function setState(st, extra) { Link.state = st; Object.assign(Link, extra || {}); stateSubs.slice().forEach(f => { try { f(Link); } catch (e) { console.error(e); } }); }
  function dropped(mySession, why) { if (mySession !== session) return; backend = null; asm.reset(); setState("idle", { error: why || "", lastScreen: null }); }

  /* ---- Demo-kist ---- */
  function simBackend(opts, mySession) {
    const fw = new OM.FwSim(Object.assign({ onNotify: bytes => { if (mySession === session) asm.push(bytes); } }, opts || {}));
    return {
      name: "Demo-kist", fw,
      async open() { fw.start(); fw.bleConnect(); },
      async write(ch) { fw.bleWrite(ch); },
      async close() { fw.stop(); }
    };
  }

  /* ---- Web Bluetooth ---- */
  function webBackend(opts, mySession) {
    let dev = null, rx = null, tx = null;
    const onVal = e => { const v = e.target.value; asm.push(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)); };
    const onGone = () => dropped(mySession, "De verbinding met de kist is weggevallen.");
    return {
      name: "",
      async open() {
        const filters = opts && opts.wide ? [{ services: [NUS] }] : [{ namePrefix: NAME_PREFIX }, { services: [NUS] }];
        dev = await navigator.bluetooth.requestDevice({ filters, optionalServices: [NUS] });
        this.name = dev.name || "Ocean Motion";
        dev.addEventListener("gattserverdisconnected", onGone);
        const gatt = await dev.gatt.connect();
        const svc = await gatt.getPrimaryService(NUS);
        rx = await svc.getCharacteristic(RX); tx = await svc.getCharacteristic(TX);
        tx.addEventListener("characteristicvaluechanged", onVal);
        await tx.startNotifications();
      },
      async write(ch) {
        const data = new TextEncoder().encode(ch);
        if (rx.writeValueWithResponse) await rx.writeValueWithResponse(data); else await rx.writeValue(data);
      },
      async close() { try { if (dev) { dev.removeEventListener("gattserverdisconnected", onGone); if (dev.gatt.connected) dev.gatt.disconnect(); } } catch (e) { /* al weg */ } }
    };
  }

  /* ---- Capacitor (APK): BleClient komt uit js/vendor/capacitor-ble.js (gebouwd uit src/ble-native.js) ---- */
  function nativeBackend(opts, mySession) {
    const Ble = window.OMNative && window.OMNative.BleClient;
    let id = null;
    return {
      name: "",
      async open() {
        if (!Ble) throw new Error("De Bluetooth-module zit niet in deze app (capacitor-ble.js ontbreekt).");
        await Ble.initialize({ androidNeverForLocation: true });
        if (!(await Ble.isEnabled())) { try { await Ble.requestEnable(); } catch (e) { throw new Error("Bluetooth staat uit. Zet Bluetooth aan en probeer opnieuw."); } }
        let last = null; try { last = JSON.parse(localStorage.getItem("om-last-device") || "null"); } catch (e) { /* geen */ }
        let dev = null;
        if (last && last.id && !(opts && (opts.fresh || opts.wide))) {
          try { await Ble.connect(last.id, () => dropped(mySession, "De verbinding met de kist is weggevallen."), { timeout: 6000 }); dev = { deviceId: last.id, name: last.name }; }
          catch (e) { dev = null; }
        }
        /* Eerst zelf 4 s zoeken. Precies één kist gevonden: meteen verbinden, zonder het venster van Android
           (daar moest je op de regel tikken, anders "Geen kist gekozen"). Meer dan één, of zoeken lukt niet: wel het venster. */
        if (!dev && !(opts && opts.wide)) {
          let found = null;
          try { found = await scanForBoxes(Ble, 4000); } catch (e) { found = null; }
          if (found && found.length === 0) throw new Error("NOBOX");
          if (found && found.length === 1) {
            await Ble.connect(found[0].deviceId, () => dropped(mySession, "De verbinding met de kist is weggevallen."), { timeout: 15000 });
            dev = found[0];
          }
        }
        if (!dev) {
          dev = await Ble.requestDevice(opts && opts.wide ? { services: [NUS] } : { namePrefix: NAME_PREFIX, optionalServices: [NUS] });
          await Ble.connect(dev.deviceId, () => dropped(mySession, "De verbinding met de kist is weggevallen."), { timeout: 15000 });
        }
        id = dev.deviceId; this.name = dev.name || "Ocean Motion";
        try { localStorage.setItem("om-last-device", JSON.stringify({ id, name: this.name })); } catch (e) { /* mag mislukken */ }
        await Ble.startNotifications(id, NUS, TX, v => asm.push(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)));
      },
      async write(ch) { await Ble.write(id, NUS, RX, new DataView(new TextEncoder().encode(ch).buffer)); },
      async rssi() { return Ble.readRssi(id); },
      async close() { try { if (id) { await Ble.stopNotifications(id, NUS, TX).catch(() => {}); await Ble.disconnect(id); } } catch (e) { /* al weg */ } }
    };
  }

  /* zoekt ms milliseconden naar toestellen waarvan de naam met "Ocean Motion" begint; geeft de lijst (elk toestel één keer) */
  async function scanForBoxes(Ble, ms) {
    const seen = new Map();
    await Ble.requestLEScan({ namePrefix: NAME_PREFIX }, r => {
      const d = r && r.device; if (!d || !d.deviceId) return;
      const name = d.name || r.localName || "";
      if (name.indexOf(NAME_PREFIX) !== 0) return;
      seen.set(d.deviceId, { deviceId: d.deviceId, name });
    });
    await new Promise(res => setTimeout(res, ms));
    try { await Ble.stopLEScan(); } catch (e) { /* al gestopt */ }
    return Array.from(seen.values());
  }

  function explain(e) {
    if (e && e.message === "NOBOX") return "Geen kist gevonden. Staat de schakelaar aan en ben je binnen 10 meter? Probeer opnieuw, of tik op “Niet gevonden? Zoek breder”.";
    const n = e && e.name, m = (e && e.message) || String(e);
    if (n === "NotFoundError" || /cancel/i.test(m)) return "Geen kist gekozen. Staat de schakelaar aan en ben je binnen 10 meter?";
    if (n === "SecurityError") return "Deze pagina mag hier geen Bluetooth gebruiken. Open de app zelf (APK) of de pagina rechtstreeks in Chrome.";
    if (n === "NotAllowedError") return "Bluetooth is niet toegestaan. Geef de app toestemming voor 'Apparaten in de buurt'.";
    if (/denied|permission/i.test(m)) return "De app kreeg geen toestemming voor Bluetooth ('Apparaten in de buurt').";
    if (/location/i.test(m)) return "Op deze Android-versie moet 'Locatie' aan staan om Bluetooth-toestellen te vinden.";
    return "Verbinden lukte niet: " + m;
  }

  /* kind: "sim", "native", "web" of niets (= vanzelf). opts: {wide, fresh} voor Bluetooth, {scenario, speed} voor de demo. */
  Link.connect = async function (kind, opts) {
    if (backend) await Link.disconnect();
    kind = kind || Link.pick();
    const my = ++session; asm.reset();
    setState("connecting", { kind, error: "", deviceName: kind === "sim" ? "Demo-kist" : "", lastScreen: null });
    const b = kind === "sim" ? simBackend(opts, my) : kind === "native" ? nativeBackend(opts, my) : webBackend(opts, my);
    try {
      await b.open();
      if (my !== session) { b.close(); return false; }
      backend = b; setState("connected", { deviceName: b.name || "Ocean Motion" });
      /* de kist stuurt haar scherm 0,6 s na het verbinden; vraag het voor de zekerheid nog eens */
      setTimeout(() => { if (my === session && backend && !Link.lastScreen) Link.send("?").catch(() => {}); }, 1500);
      return true;
    } catch (e) {
      try { await b.close(); } catch (x) { /* niets */ }
      if (my === session) { backend = null; setState("error", { error: explain(e) }); }
      return false;
    }
  };
  Link.disconnect = async function () {
    const b = backend; backend = null; session++;
    if (b) { try { await b.close(); } catch (e) { /* niets */ } }
    asm.reset(); setState("idle", { error: "", lastScreen: null });
  };
  /* één teken: L R P H of ? */
  Link.send = async function (ch) {
    if (!backend || Link.state !== "connected") throw new Error("Niet verbonden met de kist.");
    if (typeof ch !== "string" || ch.length !== 1 || VALID.indexOf(ch) < 0) throw new Error("Onbekend teken: " + ch);
    await backend.write(ch);
  };
  /* firmware 6.4.5: factor per lier. "K?" vraagt alle 8, "K5=2.15" zet lier 5. */
  Link.onFactors = function (fn) { factorSubs.push(fn); return () => { const i = factorSubs.indexOf(fn); if (i >= 0) factorSubs.splice(i, 1); }; };
  Link.sendRaw = async function (txt) {
    if (!backend || Link.state !== "connected") throw new Error("Niet verbonden met de kist.");
    if (!/^K(\?|[1-8]=\d(\.\d{1,2})?)$/.test(txt)) throw new Error("Onbekende opdracht: " + txt);
    await backend.write(txt);
  };
  /* signaalsterkte in dBm; alleen in de APK te meten (Web Bluetooth geeft ze niet) */
  Link.rssi = async function () { if (backend && backend.rssi) { try { return await backend.rssi(); } catch (e) { return null; } } return null; };
  Link.sim = function () { return backend && backend.fw ? backend.fw : null; };
  Link._Assembler = Assembler;   /* voor de tests */
  Link._scanForBoxes = scanForBoxes;

  OM.Link = Link;
})(window.OM = window.OM || {});
