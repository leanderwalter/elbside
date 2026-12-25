// Zeiten der Wettrennen: eigene beste drei je Strecke, dazu je Freund die beste, mit Zwischenzeiten der eigenen Bestfahrt. Gespeichert unter 'rennen.rek' = { strecke: { L: [{ n: Name | '' = ich, t: ms, am: Unix-s }], z: [ms…] } }.
import { STRECKEN, NAMEN } from './rennen-strecken.js';
const MAX = 8, gut = (t) => Number.isFinite(t) && t > 20e3 && t < 36e5;
export const TEILE = 6, MED = ['', 'Bronze', 'Silber', 'Gold'];
export const zeit = (ms) => { const z = Math.floor(ms / 100); return `${Math.floor(z / 600)}:${String(Math.floor(z / 10) % 60).padStart(2, '0')},${z % 10}`; };
export class Rekorde {
  constructor(save) { this.save = save; this.lies(); }
  lies() {
    const d = this.save.get('rennen.rek', null), alt = this.save.get('rennen.best', null); this.d = {};
    for (const id of NAMEN) { const q = d?.[id], L = Array.isArray(q?.L) ? q.L.filter((e) => e && gut(e.t) && typeof e.n === 'string') : []; if (!L.some((e) => !e.n) && gut(alt?.[id])) L.push({ n: '', t: alt[id], am: 0 }); this.d[id] = { L, z: Array.isArray(q?.z) ? q.z : [] }; this.#ordne(id); }
  }
  #ordne(id) { const s = new Map(), q = this.d[id]; q.L = q.L.sort((a, b) => a.t - b.t).filter((e) => { const n = (s.get(e.n) ?? 0) + 1; s.set(e.n, n); return n <= (e.n ? 1 : 3); }).slice(0, MAX); }
  #merke() { this.save.set('rennen.rek', this.d); }
  liste(id) { return this.d[id]?.L ?? []; }
  best(id) { return this.liste(id).find((e) => !e.n)?.t ?? 0; }
  spitze(id) { return this.liste(id)[0] ?? null; }
  zwischen(id) { return this.d[id]?.z ?? []; }
  /** eigene Fahrt eintragen -> { alt: bisherige Bestzeit | 0, neu: Bestzeit, spitze: schneller als alle bisher } */
  eigene(id, t, z) { const alt = this.best(id), s = this.spitze(id), neu = !alt || t < alt; this.d[id].L.push({ n: '', t: Math.round(t), am: Math.round(Date.now() / 1000) }); if (neu) this.d[id].z = z.map(Math.round); this.#ordne(id); this.#merke(); return { alt, neu, spitze: !!s && t < s.t }; }
  /** Zeit eines Freundes; nur Verbesserungen zählen */
  fremde(name, id, t) { if (!name || !Object.hasOwn(STRECKEN, id) || !gut(t)) return false; const a = this.d[id].L.find((e) => e.n === name); if (a && a.t <= t) return false; this.d[id].L.push({ n: name, t: Math.round(t), am: Math.round(Date.now() / 1000) }); this.#ordne(id); this.#merke(); return true; }
  meine() { return Object.fromEntries(NAMEN.map((id) => [id, this.best(id)]).filter((q) => q[1])); }
  medaille(id, t = this.best(id)) { const z = STRECKEN[id].ziel; return !z || !t ? 0 : t <= z[0] * 1000 ? 3 : t <= z[1] * 1000 ? 2 : t <= z[2] * 1000 ? 1 : 0; }
}
