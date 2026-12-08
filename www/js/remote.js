/* Ocean Motion – tabblad Bedienen: het ronde scherm en de knop van de kist, op de telefoon. */
(function (OM) {
  "use strict";
  const $ = id => document.getElementById(id), Knob = OM.Knob, Link = OM.Link, Screen = OM.Screen;
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  let lastKey = "", armed = -1;

  function fail(e) { toast((e && e.message) || String(e), true); }
  function tap(ch) { Knob.send(ch).catch(fail); }

  /* het ronde scherm, getekend zoals de kist het toont (Engels, zoals het is) */
  function drawDisplay(s) {
    const d = $("rdisp"); d.textContent = ""; d.className = "rdisp";
    const add = (cls, txt) => { const e = el("div", cls, txt); d.append(e); return e; };
    switch (s.kind) {
      case "empty": d.classList.add("off"); add("l", Link.state === "connecting" ? "Verbinden…" : "Nog geen scherm ontvangen"); break;
      case "splash": add("t", "OCEAN MOTION"); add("dim", s.version); break;
      case "playing": add("t", s.buoy); add("big", s.hs == null ? "–" : s.hs.toFixed(1) + " m"); add("l", s.tp == null ? "" : "Tp " + s.tp.toFixed(0) + " s"); add("dim", s.paused ? "PAUSED  press = play" : "PLAYING"); break;
      case "menu": {
        add("t", s.title); const n = s.items.length; let first = Math.max(0, s.sel - 2); if (first > n - 5) first = n > 5 ? n - 5 : 0;
        for (let i = first; i < Math.min(n, first + 5); i++) add("mi" + (i === s.sel ? " sel" : ""), s.items[i]);
        if (n > 5) add("dim", (s.sel + 1) + "/" + n); break; }
      case "set": add("t", s.title); add("big", s.value); add("dim", s.hint); break;
      case "progress": { add("t", s.title); add("big", s.pct + " %"); const b = add("pbar"); const i = el("i"); i.style.width = s.pct + "%"; b.append(i); add("l", s.line); break; }
      case "dirwatch": add("t", "Line " + s.n); add("l", s.lineName); add("l", "watch it now"); break;
      case "dirq": { add("t", s.lineName); add("l", "shorter?"); const y = add("yn"); y.append(el("span", s.yes ? "sel" : "", "YES"), el("span", s.yes ? "" : "sel", "NO")); add("dim", "hold 1 s = again"); break; }
      case "yesno": { add("t", s.title); add("l", s.line1); const y = add("yn"); y.append(el("span", s.yes ? "sel" : "", "YES"), el("span", s.yes ? "" : "sel", "NO")); break; }
      default: s.lines.forEach((L, i) => { if (L) add(i === 0 ? "t" : "l", L); });
    }
  }

  function drawExtra(s) {
    const x = $("rcExtra"); x.textContent = "";
    if (s.kind === "yesno" || s.kind === "dirq") {
      const w = el("div", "ynbig"), y = el("button", "btn primary" + (s.yes ? " cur" : ""), s.kind === "dirq" ? "Korter (ja)" : "Ja"), n = el("button", "btn" + (s.yes ? "" : " cur"), s.kind === "dirq" ? "Langer (nee)" : "Nee");
      y.type = n.type = "button";
      y.onclick = () => Knob.run("antwoord ja", () => Knob.answer(true)).catch(fail);
      n.onclick = () => Knob.run("antwoord nee", () => Knob.answer(false)).catch(fail);
      w.append(y, n); x.append(w);
    } else if (s.kind === "set") {
      const w = el("div", "valrow"), a = el("button", "btn", "−"), b = el("button", "btn primary", "Bewaar"), c = el("button", "btn", "+");
      a.type = b.type = c.type = "button"; a.setAttribute("aria-label", "Lager"); c.setAttribute("aria-label", "Hoger");
      a.onclick = () => tap("L"); c.onclick = () => tap("R"); b.onclick = () => tap("P"); w.append(a, b, c); x.append(w);
    }
  }

  function drawMenu(s) {
    const card = $("rcMenuCard"); card.hidden = s.kind !== "menu"; if (s.kind !== "menu") { armed = -1; return; }
    $("rcMenuTitle").textContent = Screen.tr(s.title) || s.title; $("rcMenuPos").textContent = (s.sel + 1) + " van " + s.items.length;
    const list = $("rcMenuList"), key = s.title + "|" + s.items.join("|");
    if (list.dataset.key !== key) {
      list.dataset.key = key; list.textContent = ""; armed = -1;
      s.items.forEach((it, i) => { const b = el("button"); b.type = "button"; const nlTxt = Screen.tr(it);
        b.append(el("span", "", nlTxt || it)); if (nlTxt) b.append(el("small", "", it));
        b.onclick = () => {
          const cur = Knob.screen;
          if (cur.kind === "menu" && cur.sel === i) { tap("P"); return; }
          Knob.run("naar “" + (nlTxt || it) + "”", () => Knob.menuGoto(i, s.title)).catch(fail);
        };
        list.append(b); });
    }
    [...list.children].forEach((b, i) => { const on = i === s.sel; b.classList.toggle("sel", on); if (on) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); });
    const cur = list.children[s.sel];
    if (cur) { const top = cur.offsetTop - list.offsetTop; if (top < list.scrollTop + 44 || top + cur.offsetHeight > list.scrollTop + list.clientHeight - 44) list.scrollTop = Math.max(0, top - list.clientHeight / 2 + cur.offsetHeight / 2); }
  }

  function render(s) {
    s = s || Knob.screen;
    drawDisplay(s);
    const d = Screen.nl(s); $("rcNlTitle").textContent = Link.state !== "connected" ? "Niet verbonden" : d.title; $("rcNlText").textContent = Link.state !== "connected" ? "Tik rechtsboven om te verbinden." : d.text;
    const key = s.raw; if (key !== lastKey) { lastKey = key; drawExtra(s); }
    drawMenu(s);
    const K = d.knob || {}; $("kL").textContent = K.L || "links"; $("kR").textContent = K.R || "rechts"; $("kP").textContent = K.P || "kort drukken"; $("kH").textContent = K.H || "lang drukken";
    const on = Link.state === "connected";
    document.querySelectorAll(".kbtn").forEach(b => { b.disabled = !on; });
    $("rcRaw").textContent = s.raw || "–";
    const b = $("rcBusy"); b.hidden = !Knob.busy; b.textContent = Knob.busy ? "De app draait zelf aan de knop: " + Knob.busyLabel + "…" : "";
    age();
  }
  function age() {
    const a = $("rcAge"); if (!a) return;
    if (Link.state !== "connected") { a.textContent = "Niet verbonden."; return; }
    if (!Link.lastScreenAt) { a.textContent = "Nog niets ontvangen."; return; }
    const sec = Math.round((Date.now() - Link.lastScreenAt) / 1000);
    a.textContent = "Laatste scherm: " + (sec < 2 ? "zonet" : sec + " s geleden") + ". De kist stuurt alleen als er iets verandert.";
  }
  setInterval(age, 2000);

  document.querySelectorAll(".kbtn").forEach(b => b.addEventListener("click", () => tap(b.dataset.k)));
  $("rcAsk").onclick = () => Knob.refresh().then(() => toast("Het scherm is opnieuw gestuurd")).catch(fail);
  Knob.onScreen(render); Link.onState(() => render());

  OM.Remote = { render };
})(window.OM = window.OM || {});
