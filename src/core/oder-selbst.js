import { HANDY } from './handy.js';
/** Ergebnis eines Workers, aber nicht um jeden Preis: Ist es nach ms noch nicht da (Rechner voll ausgelastet) oder scheitert der Worker, rechnet selbst() im Hauptfaden. Was zuerst fertig ist, zählt. */
export function oderSelbst(worker, ms, selbst) {
  if (HANDY) ms = 20e3; // dort braucht der Worker länger, und beides zugleich kostet doppelt Speicher
  return new Promise((ok, no) => {
    let fertig = false, dran = false; const da = (r) => { fertig = true; ok(r); }, los = () => { if (fertig || dran) return; dran = true; Promise.resolve().then(selbst).then(da, no); };
    worker.then(da, los); setTimeout(los, ms);
  });
}
