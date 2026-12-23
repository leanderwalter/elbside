// Ereignisse: bus.on(name, fn) -> abmelden(); bus.emit(name, daten). Fehler eines Hörers (auch in async-Funktionen) stören die anderen nicht.
export class Bus {
  #m = new Map();
  on(name, fn) { if (!this.#m.has(name)) this.#m.set(name, new Set()); const h = { fn }; this.#m.get(name).add(h); return () => { this.#m.get(name)?.delete(h); }; } // eigener Eintrag je Anmeldung: dieselbe Funktion darf zweimal hören
  once(name, fn) { const off = this.on(name, (d) => { off(); return fn(d); }); return off; }
  emit(name, data) { const l = this.#m.get(name); if (!l?.size) return; for (const { fn } of [...l]) try { const r = fn(data); if (typeof r?.catch === 'function') r.catch((e) => console.error('[bus]', name, e)); } catch (e) { console.error('[bus]', name, e); } }
}
