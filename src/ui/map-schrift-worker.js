// Schreibstube des Stadtplans: malt die Beschriftung auf ein durchsichtiges Blatt und schickt es zurück. Gegenstück: Schrift.blatt in map-schrift.js.
import { male } from './map-schrift-maler.js';
let c = null;
onmessage = ({ data: { L, u, dpr, w, h } }) => {
  if (c?.width !== w || c.height !== h) c = new OffscreenCanvas(w, h); const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); g.setTransform(dpr, 0, 0, dpr, 0, 0); male(g, L, u, dpr); const b = c.transferToImageBitmap(); postMessage(b, [b]);
};
