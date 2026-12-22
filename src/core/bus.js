// Ereignisse: bus.on(name, fn) -> abmelden(); bus.emit(name, daten)
export class Bus {
  #m = new Map();
  on(name, fn) { if (!this.#m.has(name)) this.#m.set(name, new Set()); this.#m.get(name).add(fn); return () => this.#m.get(name)?.delete(fn); }
  once(name, fn) { const off = this.on(name, (d) => { off(); fn(d); }); return off; }
  emit(name, data) { for (const fn of [...(this.#m.get(name) ?? [])]) try { fn(data); } catch (e) { console.error('[bus]', name, e); } }
}
