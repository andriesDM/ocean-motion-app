#!/usr/bin/env node
/* Maakt van www/ één los bestand (demo-enkel-bestand.html): alle CSS en JS erin, alleen de lettertypes komen nog van Google Fonts.
   De Bluetooth-module van de APK (capacitor-ble.js) gaat er niet in: in een browser gebruikt de app Web Bluetooth, of de demo-kist. */
const fs = require("fs"), path = require("path");
const www = path.join(__dirname, "..", "www"), out = process.argv[2] || path.join(__dirname, "..", "demo-enkel-bestand.html");
let html = fs.readFileSync(path.join(www, "index.html"), "utf8");
html = html.replace(/<link rel="stylesheet" href="(css\/[^"]+)">/g, (m, f) => "<style>\n" + fs.readFileSync(path.join(www, f), "utf8") + "\n</style>");
html = html.replace(/<script src="(js\/[^"]+)"><\/script>\n?/g, (m, f) => {
  if (/capacitor-ble\.js$/.test(f)) return "";
  const js = fs.readFileSync(path.join(www, f), "utf8").replace(/<\/script/gi, "<\\/script");
  return "<script>/* " + f + " */\n" + js + "\n</script>\n";
});
if (/<script src=|<link rel="stylesheet" href="(?!https:\/\/fonts\.googleapis\.com)/.test(html)) { console.error("Er bleef een los bestand over."); process.exit(1); }
fs.writeFileSync(out, html);
console.log(out + "  " + Math.round(html.length / 1024) + " kB");
