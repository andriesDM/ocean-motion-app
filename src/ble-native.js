/* Wordt met esbuild gebundeld tot www/js/vendor/capacitor-ble.js (npm run build:ble).
   Geeft de Bluetooth-plugin door aan de gewone scripts van de app (js/link.js gebruikt window.OMNative). */
import { Capacitor } from "@capacitor/core";
import { BleClient } from "@capacitor-community/bluetooth-le";
window.OMNative = { Capacitor, BleClient };
