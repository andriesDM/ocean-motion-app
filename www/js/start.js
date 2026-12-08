/* Ocean Motion – verbinden en opstarten. */
(function (OM) {
  "use strict";
  const $ = id => document.getElementById(id), Link = OM.Link;
  const q = new URLSearchParams(location.search);
  let wanted = null;   /* de demo-instellingen die het laatst gekozen zijn */

  function draw() {
    const on = Link.state === "connected", real = on && Link.kind !== "sim", bt = Link.hasBluetooth();
    $("csDot").className = "dot " + (Link.state === "connecting" ? "d-wait" : real ? "d-on" : on ? "d-demo" : "d-off");
    $("csState").textContent = Link.state === "connecting" ? (Link.kind === "sim" ? "De demo-kist start…" : "Zoeken naar je kist…") : real ? "Verbonden met " + Link.deviceName : on ? "Je gebruikt de demo-kist" : "Niet verbonden";
    $("csDetail").textContent = real ? "De app leest het scherm van de kist mee en bedient de knop op afstand." : on ? "Er beweegt niets echt. Alle waarden zijn voorbeelden." : "Zet de schakelaar van de kist aan en blijf binnen 10 meter. Koppel de kist NIET in het Bluetooth-menu van Android: verbind alleen hier in de app.";
    const e = $("csErr"); e.hidden = !Link.error; e.textContent = Link.error || "";
    $("csFind").disabled = !bt || Link.state === "connecting"; $("csWide").hidden = !bt; $("csDrop").hidden = !real;
    $("csFind").textContent = real ? "Zoek een andere kist" : "Zoek mijn kist via Bluetooth";
    $("csHow").textContent = Link.isNative() ? "Deze app gebruikt de Bluetooth van je telefoon. Android vraagt één keer toestemming voor “Apparaten in de buurt”." : Link.hasWebBluetooth() ? "Deze pagina gebruikt Web Bluetooth (Chrome). Je kiest de kist in het venster dat Chrome toont." : "Hier is geen Bluetooth beschikbaar (deze browser of dit voorbeeldvenster kan het niet). Je kan alleen de demo-kist gebruiken. Voor je echte kist: installeer de app (APK) of open de pagina in Chrome op Android.";
  }
  function demo() { const o = wanted || { scenario: "normal", speed: +(q.get("simspeed") || 1) }; return Link.connect("sim", o); }
  async function find(wide) {
    const ok = await Link.connect(Link.isNative() ? "native" : "web", { wide, fresh: wide || Link.isReal() });
    if (ok) { $("connSheet").hidden = true; toast("Verbonden met " + Link.deviceName); OM.Wizard.log("Verbonden met " + Link.deviceName); go("bedien"); }
    else { const err = Link.error; await demo(); Link.error = err; draw(); }
  }
  $("connBtn").onclick = () => open();
  function open() { draw(); $("connSheet").hidden = false; }
  $("csClose").onclick = () => { $("connSheet").hidden = true; };
  $("csFind").onclick = () => find(false); $("csWide").onclick = () => find(true);
  $("csDrop").onclick = async () => { await Link.disconnect(); toast("Verbinding verbroken. Je bent terug bij de demo-kist."); };
  $("csDemo").onclick = async () => { wanted = { scenario: $("csScenario").value, speed: +$("csSpeed").value }; await demo(); wanted.scenario = "normal"; $("connSheet").hidden = true; toast("De demo-kist is gestart"); go(wanted && $("csScenario").value !== "normal" ? "afstel" : "bedien"); };
  /* sluit een blad met een tik ernaast */
  document.querySelectorAll(".sheet").forEach(s => s.addEventListener("click", e => { if (e.target === s) s.hidden = true; }));
  document.addEventListener("keydown", e => { if (e.key === "Escape") document.querySelectorAll(".sheet").forEach(s => { s.hidden = true; }); });

  /* Zonder echte kist draait de app op de demo-kist. Valt de echte verbinding weg, dan ook. */
  Link.onState(l => { draw(); if (l.state === "idle") { if (l.error) toast(l.error, true); setTimeout(() => { if (Link.state === "idle") demo(); }, 50); } });

  OM.Conn = { open, demo };
  show(location.hash.slice(1));
  render(OM.Box.st); OM.Remote.render(); OM.Wizard.render();
  if (q.get("demo") !== "0") demo();
})(window.OM = window.OM || {});
