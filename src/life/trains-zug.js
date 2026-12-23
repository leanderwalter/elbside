// Ein Zug: Fahrdynamik, Halte, Türen, Lage aller Wagen auf dem Gleis.
import * as THREE from 'three';
import { modell, DOSTO, FLAEM } from './trains-modelle.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = (a) => a - TAU * Math.round(a / TAU), A = {}, B = {};
const mitte = (n, a, b, x) => Array.from({ length: n }, (_, i) => a + (b - a) * (i + .5) / n);
/** v in m/s, a Anfahren, b Bremsen in m/s². wagen(n, zufall) -> Modellnamen, '!' = gedreht */
export const ARTEN = {
  express: { name: { de: 'Elbflitz' }, v: 52, a: .55, b: .85, n: 8, wagen: (n) => ['ekopf', ...Array.from({ length: Math.max(0, n - 2) }, (_, i) => i === 0 || i === n - 3 && n > 5 ? (i ? 'estrom!' : 'estrom') : 'emitte'), 'ekopf!'] },
  regio: { name: { de: 'Regio' }, v: 38, a: .85, b: .95, n: 5, halte: true, wagen: (n, r) => { const m = Array(Math.max(0, n - 2)).fill('dosto'); return r() < .5 ? ['rlok', ...m, 'dsteuer!'] : ['dsteuer', ...m, 'rlok!']; } },
  triebwagen: { name: { de: 'Flämingbahn' }, v: 28, a: .8, b: .95, n: 2, halte: true, wagen: (n) => Array.from({ length: Math.max(2, n) }, (_, i) => i % 2 ? 'flaem!' : 'flaem') },
  gueter: { name: { de: 'Güterzug' }, v: 23, a: .22, b: .5, n: 21, wagen: (n, r) => { const k = r(), l = ['glok']; let art = k < .45 ? 'c' : k < .7 ? 's' : 't'; for (let i = 1; i < n; i++) { if (k > .3 && i % 7 === 0) art = 'cst'[r() * 3 | 0]; l.push(art === 'c' ? r() < .5 ? 'tragA' : 'tragB' : art === 's' ? 'silo' : 'kessel'); } return l; } },
};
const ALIAS = { ice: 'express', ic: 'express', elbflitz: 'express', hochgeschwindigkeit: 'express', highspeed: 'express', re: 'regio', rb: 'regio', regional: 'regio', dosto: 'regio', fracht: 'gueter', freight: 'gueter', cargo: 'gueter', güter: 'gueter', gueterzug: 'gueter', güterzug: 'gueter', railcar: 'triebwagen', flaeming: 'triebwagen', private: 'triebwagen', privat: 'triebwagen' };
export const artVon = (k) => ARTEN[k] ? k : ALIAS[String(k ?? '').toLowerCase()] ?? 'regio';

/** begehbare Rechtecke innen (Wagenmaße): [x0,x1,z0,z1,y0,y1(bei Rampe längs z),tür] */
const spiegel = (r) => [-r[1], -r[0], -r[3], -r[2], r[5] ?? r[4], r[5] == null ? undefined : r[4], r[6]];
const paar = (...l) => l.flatMap((r) => [r, spiegel(r)]);
export const INNEN = {
  dosto: () => { const D = DOSTO, e = D.zU + D.treppe; return [[-.28, .28, -5, 5, D.unten], ...paar([-1, 1, 4.95, 7.05, D.unten], [.62, 1, 7, e, D.unten, D.oben], [-1, -.05, 7.15, e + .5, D.oben], [-1, 1, e, e + .5, D.oben], [-.1, .1, e + .3, 12.3, D.oben]), [-.1, .1, -7.25, 7.25, D.oben]]; },
  flaeming: () => { const D = FLAEM; return [[-.28, .28, -2.8, 2.8, D.unten], ...paar([-1, 1, 2.7, 4.75, D.unten], [-.25, .25, 4.7, 5.25, D.unten, 1.12]), [-.28, .28, 5.2, 9.9, 1.12], [-.28, .28, -7.3, -5.2, 1.12]]; },
};
const hoehe = (r, z) => r[5] == null ? r[4] : r[4] + (r[5] - r[4]) * clamp((z - r[2]) / (r[3] - r[2]), 0, 1);

let ids = 0;
export class Wagen {
  constructor(zug, i, id) {
    this.zug = this.train = zug; this.index = i; this.dreh = id.endsWith('!'); this.typ = id.replace('!', ''); const m = this.m = modell(this.typ); this.object3d = new THREE.Object3D(); this.object3d.name = `wagen:${this.typ}`; this.object3d.rotation.order = 'YXZ'; this.object3d.matrixAutoUpdate = false; this.object3d.userData.car = this;
    this.length = m.L; this.width = m.breite; this.roofY = m.dachY; this.roofWidth = m.dachB; this.velocity = new THREE.Vector3(); this.heading = 0; this.inv = new THREE.Matrix4(); this.dg = [0, 1].map(() => ({ x: 0, y: 0, z: 0, h: 0 })); this.saat = zug.saat * 7 + i * 13 % 97; this.licht = [0, 0, 0, 0]; this.extra = [0, 0, this.saat, zug.zielNr]; this.phase = Math.random() * 9;
    this.dims = { l: m.L, w: m.breite, h: m.dachY }; const halb = m.L / 2;
    /** fertige Mitfahrgelegenheiten für player.platform: aufDach, innen */
    this.aufDach = { object3d: this.object3d, velocity: this.velocity, car: this, dach: true, top: (x, z) => Math.abs(x) > m.breite / 2 + .15 || Math.abs(z) > halb ? null : m.daecher ? (m.daecher.some(([a, b]) => z > a - .2 && z < b + .2) ? m.dachY : 1.22) : Math.abs(z) > halb - (m.lampen || m.innen ? 0 : .7) && zug.kind === 'gueter' ? 1.2 : m.dachY };
    this.innen = m.innen ? { object3d: this.object3d, velocity: this.velocity, car: this, innen: true, top: (x, z) => this.flaeche(x, this.ly ?? .6, z).y } : null; this.ly = m.bodenY; this.flur = m.innen ? INNEN[m.innen]() : null; this.pf = { x: 0, y: 0, z: 0, tuer: 0 };
  }
  /** nächster begehbarer Punkt innen zu (x,y,z) in Wagenmaßen; tuer: ±1 wenn in der offenen Tür */
  flaeche(x, y, z) {
    const o = this.pf; let b = 1e9; o.tuer = 0; const t = (r, k) => { const X = clamp(x, r[0], r[1]), Z = clamp(z, r[2], r[3]), Y = hoehe(r, Z), h = Math.abs(Y - y); if (h > .75) return; const d = (X - x) ** 2 + (Z - z) ** 2 + h * h * .05; if (d < b - 1e-9) { b = d; o.x = X; o.y = Y; o.z = Z; o.tuer = k; } }; o.x = x; o.y = y; o.z = z; if (!this.flur) return o;
    for (const r of this.flur) t(r, 0); for (const T of this.m.tueren) for (const s of [-1, 1]) if (this.tuerOffen(s) > .55) t([s < 0 ? -2.3 : .9, s < 0 ? -.9 : 2.3, T.z - .5, T.z + .5, this.m.bodenY], s); return o;
  }
  /** an Sitzreihe oder Türrahmen hängen geblieben: seitlich zum nächsten Durchgang schieben. L gewünschter, f erreichter Ort, weg in m */
  vorbei(L, f, weg) {
    const d = L.z - f.z; if (Math.abs(d) < .003) return; const Z = f.z + Math.sign(d) * .3; let b = .78, X = 0; for (const r of this.flur) { if (Z < r[2] || Z > r[3] || Math.abs(hoehe(r, Z) - f.y) > .5) continue; const x = clamp(f.x, r[0], r[1]), e = Math.abs(x - f.x); if (e > .001 && e < b) { b = e; X = x; } }
    if (b < .78) f.x += clamp(X - f.x, -weg, weg);
  }
  /** Öffnung der Türen auf Wagenseite s (±1 = rechts/links im Wagenmaß) 0..1 */
  tuerOffen(s) { return this.extra[s > 0 ? 1 : 0]; }
  toWorld(v) { return v.applyMatrix4(this.object3d.matrix); }
  toLocal(v) { return v.applyMatrix4(this.inv.copy(this.object3d.matrix).invert()); }
  get speed() { return this.zug.v; }
}

export class Zug {
  constructor(sys, o) {
    const kind = this.kind = artVon(o.kind), K = this.K = ARTEN[kind]; this.sys = sys; this.id = ++ids; let s = o.seed ?? this.id * 31 + 7; this.saat = s % 53; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 3; i++) rnd();
    this.line = o.line; const T = this.T = sys.tracks[o.line]; this.fest = !!o.fest; this.temp = !!o.temp; this.stopping = !!(o.halte ?? (K.halte && !o.fest)); this.weg = this.stopping ? T.halt : T.main; this.name = K.name; this.ziel = o.ziel ?? sys.ziel(o.line, kind); this.zielNr = this.ziel.nr; this.nr = o.nr ?? (kind === 'regio' ? 'RE ' : kind === 'triebwagen' ? 'FB ' : kind === 'express' ? 'EF ' : 'GZ ') + (kind === 'gueter' ? 40000 + this.saat * 37 : (this.saat * 2 + (o.line & 1)) % 90 + 5);
    const L = Array.isArray(o.cars) ? o.cars : K.wagen(o.cars ?? K.n, rnd); this.cars = L.map((id, i) => new Wagen(this, i, id)); this.length = 0; for (const c of this.cars) { c.ab = this.length + c.length / 2; this.length += c.length; }
    this.vmax = o.speed ?? K.v; this.v = o.v ?? this.vmax; this.a = 0; this.s = this.stopping ? T.fromMain(o.s ?? 0) : o.s ?? 0; this.state = 'fahrt'; this.t = 0; this.tuer = 0; this.tuerSoll = 0; this.seite = 1; this.alt = 0; this.hupt = 0; this.gehupt = new Set(); this.not = 0; this.notD = null; this.disposed = false; this.dwell = 0; this.notbremse = false; this.warnung = 0; this.gesagt = {}; this.passenger = kind !== 'gueter';
    this.stops = this.stopping ? T.stops.filter((S) => S.s1 > this.s + 30).map((S) => ({ S, s: Math.min(S.s1 - .8, (S.s0 + S.s1) / 2 + this.length / 2) })).filter((h) => h.s > this.s + 5) : []; for (const c of this.cars) sys.wurzel.add(c.object3d); this.lage(0);
  }
  get speed() { return this.v; }
  get next() { return this.stops[0]?.S ?? null; }
  /** Lage auf der durchgehenden Strecke: Spitze und Schluss */
  get u() { return this.stopping ? this.T.toMain(this.s) : this.s; }
  get uEnde() { return this.stopping ? this.T.toMain(this.s - this.length) : this.s - this.length; }
  /** steht ganz auf einem Bahnhofsgleis neben der Strecke? */
  imNebengleis() { if (!this.stopping) return null; for (const L of this.T.loops) if (this.s - this.length > L.s0 + 14 && this.s < L.s1 - 14) return L; return null; }
  /** Bremskurve: höchste Geschwindigkeit, mit der man in d Metern halten kann */
  kurve(d, b) { return d <= 0 ? 0 : Math.sqrt(2 * b * d); }

  fahre(dt) {
    if (this.disposed) return; this.t += dt; const K = this.K; let soll = this.vmax, b = K.b, ziel = 0;
    if (this.fest) { this.a = 0; this.v = this.vmax; } else {
      const h = this.stops[0];
      if (this.state === 'halt') { this.halten(dt); soll = 0; }
      else if (h && !this.notbremse) { const d = h.s - this.s, n = d > .001 ? this.v * this.v / 2 / d : 9; soll = Math.min(soll, this.kurve(d + .02, K.b * .8)); if (n > K.b * .74 && d < 900) ziel = n; if (d < .03 || d < .5 && this.v < .12) { this.v = 0; this.a = 0; this.halt(h); } }
      if (this.state !== 'halt') { const g = this.sys.signal(this); if (g < 1e6) soll = Math.min(soll, this.kurve(g - 8, b * .7)); }
      if (this.not > 0) { this.not -= dt; soll = Math.min(soll, this.notD == null ? this.v * .3 : this.kurve(this.notD - 6, 1.3)); b = 1.5; } // notD: Meter bis zu dem, der auf dem Gleis steht
      if (this.notbremse) { soll = 0; b = 2.4; if (this.v < .02 && this.state !== 'halt') { this.state = 'halt'; this.t = 0; this.dwell = 14; this.offen = 'beide'; this.tuerSoll = 1; this.sys.ereignis('auf', this, null); } }
      let w = clamp((soll - this.v) * 2.5, -b * 1.25, K.a * (1 - .55 * Math.min(1, this.v / K.v)) + .02); if (ziel) w = Math.min(w, -Math.min(ziel, 2)); // Zielbremsung: genau so stark, dass es am Haltepunkt aufgeht
 this.a += (w - this.a) * Math.min(1, dt * (w < this.a ? 5 : 2)); if (this.state === 'halt') { this.v = 0; this.a = 0; } this.v = Math.max(0, this.v + this.a * dt);
    }
    this.s += this.v * dt; const z = this.tuerSoll - this.tuer; if (z) this.tuer += clamp(z, -dt / 1.7, dt / 1.5);
  }
  halt(h) { this.state = 'halt'; this.t = 0; this.seite = h.S.side; this.offen = 'eine'; this.dwell = this.sys.haltezeit(this, h.S); this.sys.ereignis('halt', this, h.S); }
  halten(dt) {
    const S = this.stops[0]?.S, t = this.t; if (this.tuerSoll === 0 && t > 1 && t < this.dwell) { this.tuerSoll = 1; this.sys.ereignis('auf', this, S); }
    if (this.tuerSoll === 1 && t > this.dwell) { if (this.sys.aufhalten(this, S)) { this.dwell = t + 3; return; } if (!this.warnung) { this.warnung = 1; this.dwell = t + 2.2; this.sys.ereignis('warn', this, S); return; } this.tuerSoll = 0; this.sys.ereignis('zu', this, S); }
    if (this.tuerSoll === 0 && this.tuer <= 0 && t > this.dwell + 1.8) { if (!this.notbremse && !this.sys.ausfahrtFrei(this)) return; this.state = 'fahrt'; this.t = 0; this.warnung = 0; if (this.notbremse) this.notbremse = false; else this.stops.shift(); this.sys.ereignis('ab', this, S); }
  }
  /** stellt alle Wagen auf das Gleis */
  lage(dt, nah = false) {
    const T = this.weg, v = this.v, k = Math.min(1, v / 22), now = this.sys.zeit;
    for (const c of this.cars) {
      const s = this.s - c.ab, m = c.m, o = c.object3d, z = m.drehz; T.at(s + z, A); T.at(s - z, B); const dx = A.x - B.x, dy = A.y - B.y, dz = A.z - B.z, l = Math.hypot(dx, dz); let h = Math.atan2(-dx, -dz), p = Math.atan2(dy, l), r = 0;
      if (c.nah) { const kr = wrap(T.heading(s + z) - T.heading(s - z)) / (2 * z); r = clamp(kr * v * v * .025, -.05, .05) + k * (Math.sin(now * 5.3 + c.phase) * .0035 + Math.sin(now * 2.1 + c.phase * 1.7) * .005); const [f, q] = c.dreh ? [c.dg[1], c.dg[0]] : c.dg; T.at(s + z, f); f.h = T.heading(s + z); T.at(s - z, q); q.h = T.heading(s - z); }
      const w = this.fest || v ? v : 0; c.velocity.set(-Math.sin(h) * Math.cos(p) * w, Math.sin(p) * w, -Math.cos(h) * Math.cos(p) * w); if (c.dreh) { h = wrap(h + Math.PI); p = -p; r = -r; } c.heading = h; o.position.set((A.x + B.x) / 2, (A.y + B.y) / 2 + (c.nah ? k * Math.sin(now * 7.1 + c.phase) * .006 : 0), (A.z + B.z) / 2); o.rotation.set(p, h, r); o.updateMatrix(); o.matrixWorld.copy(o.matrix);
      const L = c.licht, n = this.cars.length - 1; L[0] = c.index === 0 && !c.dreh ? 1 : c.index === n && c.dreh ? -1 : 0; L[1] = 0; L[2] = this.passenger ? 1 : 0; L[3] = this.warnung && Math.sin(now * 16) > 0 ? 1 : 0;
      const X = c.extra, t = this.tuer, rechts = (this.seite > 0) !== c.dreh; X[0] = this.offen === 'beide' || !rechts ? t : 0; X[1] = this.offen === 'beide' || rechts ? t : 0;
    }
  }
  /** Wagen, dessen Mitte (x,z) am nächsten ist: {car, d} */
  naechster(x, z) { let b = null, m = 1e18; for (const c of this.cars) { const p = c.object3d.position, d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < m) { m = d; b = c; } } return { car: b, d: Math.sqrt(m) }; }
  dispose() { this.sys.entferne(this); }
}
