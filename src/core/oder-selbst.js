/** Ergebnis eines Workers, aber nicht um jeden Preis: Ist es nach ms noch nicht da (Rechner voll ausgelastet) oder scheitert der Worker, rechnet selbst() im Hauptfaden. Was zuerst fertig ist, zählt. */
export function oderSelbst(worker, ms, selbst) {
  return new Promise((ok, no) => {
    let fertig = false, dran = false; const da = (r) => { fertig = true; ok(r); }, los = () => { if (fertig || dran) return; dran = true; Promise.resolve().then(selbst).then(da, no); };
    worker.then(da, los); setTimeout(los, ms);
  });
}
