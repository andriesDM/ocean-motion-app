#!/usr/bin/env node
/* Zet de Bluetooth-toestemmingen in android/app/src/main/AndroidManifest.xml.
   Wordt door .github/workflows/apk.yml uitgevoerd na "npx cap add android". Mag meerdere keren lopen.
   - Android 12 en nieuwer: BLUETOOTH_SCAN met neverForLocation (geen locatietoestemming nodig) en BLUETOOTH_CONNECT.
   - Android 11 en ouder: BLUETOOTH, BLUETOOTH_ADMIN en locatie (daar eist Android locatie om te scannen), begrensd met maxSdkVersion 30.
   Bron: README van @capacitor-community/bluetooth-le 8.4.0, "(Optional) Android 12 Bluetooth permissions". */
const fs = require("fs"), path = require("path");
const file = process.argv[2] || path.join(__dirname, "..", "android", "app", "src", "main", "AndroidManifest.xml");
let xml = fs.readFileSync(file, "utf8");
const MARK = "<!-- Ocean Motion: Bluetooth -->";
if (xml.includes(MARK)) { console.log("AndroidManifest.xml had de Bluetooth-toestemmingen al."); process.exit(0); }
if (!/<manifest[^>]*xmlns:tools=/.test(xml)) xml = xml.replace(/<manifest\b/, '<manifest xmlns:tools="http://schemas.android.com/tools"');
const block = `    ${MARK}
    <uses-permission android:name="android.permission.BLUETOOTH" android:maxSdkVersion="30" />
    <uses-permission android:name="android.permission.BLUETOOTH_ADMIN" android:maxSdkVersion="30" />
    <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" android:maxSdkVersion="30" />
    <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" android:maxSdkVersion="30" />
    <uses-permission android:name="android.permission.BLUETOOTH_SCAN" android:usesPermissionFlags="neverForLocation" tools:targetApi="s" />
    <uses-permission android:name="android.permission.BLUETOOTH_CONNECT" />
    <uses-feature android:name="android.hardware.bluetooth_le" android:required="true" />
`;
if (!xml.includes("</manifest>")) { console.error("Onverwacht AndroidManifest.xml: </manifest> niet gevonden."); process.exit(1); }
xml = xml.replace("</manifest>", block + "</manifest>");
fs.writeFileSync(file, xml);
console.log("Bluetooth-toestemmingen toegevoegd aan " + file);
