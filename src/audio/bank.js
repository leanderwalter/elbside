// Lager für gerechnete Klänge: zwei Worker (eilig / Vorrat), Zwischenspeicher mit Obergrenze. get() liefert sofort oder null, load() ein Versprechen.
import { render } from './render.js';
export class Bank {
  constructor({ limit = 48e6, worker = true } = {}) {
    this.map = new Map(); this.wait = new Map(); this.bytes = 0; this.limit = limit; this.id = 0; this.jobs = new Map(); this.q = [[], []]; this.busy = [0, 0]; this.w = []; this.done = 0; this.errors = [];
    if (worker) try { for (let i = 0; i < 2; i++) { const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); w.onmessage = ({ data }) => this.#end(i, data); w.onerror = (e) => { console.warn('[klang] Worker', e.message); this.w = []; for (const j of this.jobs.values()) this.#main(j); this.jobs.clear(); this.busy = [0, 0]; this.#pump(); }; this.w.push(w); } } catch { this.w = []; }
  }
  /** fertiger Puffer oder null (und wird dann angefordert) */
  get(key, art, args, fast = false) { const e = this.map.get(key); if (e) { e.t = performance.now(); return e; } this.load(key, art, args, fast).catch(() => {}); return null; }
  has(key) { return this.map.has(key); }
  load(key, art, args, fast = false) {
    const e = this.map.get(key); if (e) { e.t = performance.now(); return Promise.resolve(e); } const w = this.wait.get(key); if (w) { if (fast && !w.fast) { const i = this.q[1].indexOf(w); if (i >= 0) { this.q[1].splice(i, 1); w.fast = true; this.q[0].push(w); this.#pump(); } } return w.p; }
    const j = { key, art, args, fast }; j.p = new Promise((res, rej) => { j.res = res; j.rej = rej; }); this.wait.set(key, j); this.q[fast ? 0 : 1].push(j); this.#pump(); return j.p;
  }
  #pump() {
    if (!this.w.length) { if (this.idle) return; const j = this.q[0].shift() ?? this.q[1].shift(); if (j) { this.idle = true; setTimeout(() => { this.idle = false; this.#main(j); this.#pump(); }, j.fast ? 0 : 60); } return; }
    for (let i = 0; i < 2; i++) while (this.busy[i] < 2) { const j = this.q[i].shift(); if (!j) break; j.id = ++this.id; j.w = i; this.jobs.set(j.id, j); this.busy[i]++; this.w[i].postMessage({ id: j.id, art: j.art, args: j.args }); }
  }
  #main(j) { let r = null; try { r = render(j.art, j.args); } catch (e) { r = { err: String(e) }; } this.#store(j, r); }
  #end(i, d) { this.busy[i]--; const j = this.jobs.get(d.id); this.jobs.delete(d.id); if (j) this.#store(j, d); this.#pump(); }
  #store(j, d) {
    this.wait.delete(j.key); if (!d?.data) { if (d?.err) { this.errors.push(j.key + ': ' + d.err); console.warn('[klang]', j.key, d.err); } j.rej(new Error(d?.err ?? 'leer')); return; }
    const b = new AudioBuffer({ length: d.data.length, numberOfChannels: d.r ? 2 : 1, sampleRate: d.sr }); b.copyToChannel(d.data, 0); if (d.r) b.copyToChannel(d.r, 1);
    const e = { buf: b, loop: !!d.loop, t: performance.now(), n: b.length * b.numberOfChannels * 4 }; this.done++; if (j.art !== 'voice') { this.map.set(j.key, e); this.bytes += e.n; if (this.bytes > this.limit) this.trim(); } j.res(e);
  }
  /** wirft lange nicht Benutztes weg */
  trim() { const now = performance.now(), l = [...this.map].filter(([, e]) => now - e.t > 25e3 && !e.keep).sort((a, b) => a[1].t - b[1].t); for (const [k, e] of l) { if (this.bytes < this.limit * .8) break; this.map.delete(k); this.bytes -= e.n; } }
}
