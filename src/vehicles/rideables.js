// Reiten und Pumpen: Pferd (Schritt, Trab, Galopp, Sprung, Steigen, Grasen, Schwimmen) und Handhebeldraisine auf den Gleisen der Welt (Weichen, Züge haben Vorfahrt).
//
// v = vehicles.spawn('pferd', x, z, heading, {fell: 0..5 | [A, B, Muster, Maßstab], decke: '#rrggbb', name: 'Fluse', scale, angebunden: true})
//   v.steigen(sek)  v.springen(vy?)  v.schreck(x, z)  v.sturz(k)  v.gangart 'steht'|'schritt'|'trab'|'galopp'|'sprung'|'schwimmt'  v.puste 0..1  v.heim {x, z}
//   Ereignisse: horse:jump {v, hoehe, auto}, horse:refuse {v}, horse:rear {v}, horse:call {v}, bike:sturz {v, k, art} (Reiter fällt)
// v = vehicles.spawn('draisine', x, z, heading): rastet auf dem nächsten Gleis ein (bis 60 m)
//   v.ort {i, s, d}: Linie in world.rail.lines, Meter, Richtung  v.wahl -1|0|1 (nächste Weiche)  v.wenden()  v.vorschau {dist, opt} | null  v.wartet (Zug kommt)
//   Ereignisse: draisine:weiche {v, von, nach}, draisine:zug {v, train}
import * as THREE from 'three';
import { Gefaehrt, Dienst, Bau, lack, wolke, klemm, misch, glatt, dreh, zuf, aus, PI } from './bikes.js';
import { G } from './physics.js';
import { Tier, einzel } from '../life/animals-rig.js';
import { Bau as TierBau, rgb, stufe } from '../life/animals-bau.js';
import { ANIM } from '../life/people-anim.js';
import { B as KN } from '../life/people-rig.js';

const { sin, cos, abs, min, max, hypot, atan2, sqrt, exp, sign, floor, random } = Math, V3 = THREE.Vector3;
const A = new V3(), C = new V3(), P = new V3(), S1 = new V3(1, 1, 1), SK = new V3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), M2 = new THREE.Matrix4();
const zu = (h, tau) => 1 - exp(-h / tau);

// ================================================================ Pferd
const GANG = { schritt: 1.7, trab: 4.4, kanter: 7.8, galopp: 13.8 }, SITZ = 1.35, SATTEL = 1.6, GW = .32; // GW: wie viel der Sattel vom vorderen Rumpfknochen mitbekommt
const FELLE = [['#7a4527', '#6a3a20', 3, 5], ['#c08a4f', '#ad783f', 3, 5], ['#3d2b22', '#33241c', 3, 5], ['#d9d5cc', '#aeaaa3', 3, 6], ['#efe9dd', '#7a4a2c', 1, 1.5], ['#8d5a33', '#a06a3e', 3, 5]], DECKEN = ['#7d2f34', '#2f5d50', '#33507c', '#c79a3a'];
const NAMEN = ['Fluse', 'These', 'Elbgraf', 'Käthchen', 'Donnerbalken', 'Melli', 'Haferkeks', 'Tintenfass'];
const GRAS = new Set(['grass', 'meadow', 'park', 'garden', 'pitch', 'field', 'forest']), STAUB = { asphalt: '#b9b9b5', cobble: '#b0aaa0', paving: '#b8b2a6', gravel: '#b5a88e', field: '#8f7656', sand: '#d8c698', ballast: '#a39a8c', forest: '#7e6f52' };
const ABWURF = [{ de: 'Es hat ja „hü“ gesagt. Ich hab nicht zugehört.' }, { de: 'Höher zu Ross, tiefer der Fall.' }, { de: 'Das Pferd hatte eine andere Meinung.' }, { de: 'Weich gelandet. Ist ein Pferdeapfel.' }, { de: 'Abgestiegen. Absichtlich. Ungefähr.' }];

/** Tier mit Zuschlägen auf jede Haltung: E wird nach der Animation und vor dem Dämpfen addiert (das ist der Moment, in dem die Basis „hart“ liest) */
class Ross extends Tier {
  get hart() { if (this._neu) { this._neu = false; const { T, E } = this; for (const k in E) T[k] += E[k]; } return this._hart ?? 0; }
  set hart(v) { this._hart = v; }
  schritt(dt) { this._neu = !!this.E && dt > 0; super.schritt(dt); this._neu = false; }
}

// --- Sattel und Zaumzeug: hängen an denselben Knochen wie das Fell, deshalb ein einziger Zeichenaufruf ---
const RUMPF = [[-.56, 1.33, .21, .25, .29], [-.3, 1.27, .26, .25, .32], [.1, 1.26, .27, .235, .3], [.5, 1.31, .275, .245, .27]];
const quer = (z) => { let i = 0; while (i < 2 && z > RUMPF[i + 1][0]) i++; const a = RUMPF[i], b = RUMPF[i + 1], t = klemm((z - a[0]) / (b[0] - a[0]), 0, 1); return a.map((v, k) => misch(v, b[k], t)); };
/** Stoffbahn um den Rumpf: Winkel von der Wirbelsäule aus, d = Abstand zum Fell */
function tuch(B, z0, z1, w1, d, c, o = {}) {
  const nz = o.nz ?? 5, na = o.na ?? 14, base = B.pos.length / 3, col = rgb(c), rand = rgb(o.rand ?? c);
  for (let i = 0; i <= nz; i++) for (let j = 0; j <= na; j++) {
    const v = i / nz, u = j / na * 2 - 1, f = u * w1, ab = o.rund ? (1 - (1 - 4 * (v - .5) ** 2) ** .5) * o.rund * max(0, abs(u) * 1.6 - .6) : 0, z = misch(z0, z1, v), [, cy, rx, ro, ru] = quer(z), g = f * (1 - ab), s = sin(g), k = cos(g), r = k > 0 ? ro : ru, am = i === 0 || i === nz || j === 0 || j === na;
    B.pos.push(s * (rx + d), cy + k * (r + d), z); B.nor.push(s, k, 0); B.col.push(...(am ? rand : col)); const w = stufe(0, 1, (.1 - z) / .4); B.bone.push(0, 1, Math.round((o.starr ? GW : w) * 255), 0);
  }
  for (let i = 0; i < nz; i++) for (let j = 0; j < na; j++) { const a = base + i * (na + 1) + j, b = a + 1, e = a + na + 1, f = e + 1; B.idx.push(a, e, b, b, e, f); }
}
const GESCHIRR = new Map();
function geschirr(roh, decke) {
  if (GESCHIRR.has(decke)) return GESCHIRR.get(decke); let gross = 0; const B = new TierBau(), L = '#6b4024', D = '#38251b', E = '#b4b7bb', starr = (fn) => { const n = B.bone.length; fn(); for (let i = n; i < B.bone.length; i += 4) { B.bone[i] = 0; B.bone[i + 1] = 1; B.bone[i + 2] = Math.round(GW * 255); B.bone[i + 3] = 0; } };
  tuch(B, -.4, .3, 1.62, .013, decke, { rand: '#efe4cb', nz: 8, na: 18, rund: .1 }); tuch(B, -.27, .07, 1.5, .03, L, { rand: D, starr: true, rund: .3, nz: 7 }); tuch(B, -.27, -.2, PI, .01, D, { nz: 1, na: 22, starr: true });
  starr(() => {
    B.rohr([{ p: [0, 1.5, -.27], r: [.07, .05], c: D }, { p: [0, 1.495, -.1], r: [.135, .062] }, { p: [0, 1.495, .06], r: [.16, .066] }, { p: [0, 1.52, .19], r: [.13, .06], c: D }], { seg: 12, sub: 3 }); // Kissen zwischen Sitz und Rücken
    B.rohr([{ p: [0, 1.585, -.31], r: [.05, .03], c: D }, { p: [0, 1.6, -.26], r: [.095, .045], c: L }, { p: [0, 1.555, -.08], r: [.135, .05] }, { p: [0, 1.555, .06], r: [.165, .052] }, { p: [0, 1.6, .18], r: [.165, .05] }, { p: [0, 1.625, .23], r: [.12, .03], c: D }], { seg: 12, sub: 3 }); gross = B.idx.length;
    B.paar((s) => { B.rohr([{ p: [s * .3, 1.38, -.13], r: [.018, .005], c: D }, { p: [s * .315, 1.12, -.13], r: [.018, .005] }], { seg: 6, sub: 1, seite: [0, 0, 1] }); const n = 9; B.rohr(Array.from({ length: n + 1 }, (_, i) => { const a = i / n * 2 * PI; return { p: [s * .315 + sin(a) * .062, 1.045 + cos(a) * .07, -.13], r: i > 3 && i < 6 ? [.028, .009] : .009, c: E }; }), { seg: 6, sub: 1, seite: [0, 0, 1] }); });
  });
  // Zaum am Kopf (Knochen 3)
  const h = [0, -.59, -.807], n = [0, .807, -.59], ring = (y, z, rx, ry, c = D, r = .011) => B.rohr(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * 2 * PI; return { p: [cos(a) * rx, y + n[1] * sin(a) * ry, z + n[2] * sin(a) * ry], r: [r * 1.4, r * .5], b: 3, c }; }), { seg: 5, sub: 1, seite: h });
  ring(1.755, -1.315, .077, .083); ring(1.885, -1.135, .106, .12); B.paar((s) => { B.rohr([{ p: [s * .075, 1.695, -1.39], r: [.012, .005], b: 3, c: D }, { p: [s * .083, 1.77, -1.3], r: [.012, .005] }, { p: [s * .106, 1.9, -1.1], r: [.012, .005] }, { p: [s * .06, 2.0, -1.02], r: [.012, .005] }], { seg: 5, sub: 2, seite: [0, .5, -1] }); B.kugel([s * .073, 1.69, -1.395], [.008, .026, .026], { b: 3, c: E, w: 8, h: 5 }); });
  B.plan.length = 0; const z = B.geometrie(), g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color', 'aBone']) { const a = roh.attributes[k], b = z.attributes[k], v = new a.array.constructor(a.array.length + b.array.length); v.set(a.array); v.set(b.array, a.array.length); g.setAttribute(k, new THREE.BufferAttribute(v, a.itemSize, a.normalized)); }
  // Reihenfolge im Index: Fell fein, Riemen und Schnallen, Decke mit Sattel, Fell grob. Fein sind die ersten drei, grob die letzten zwei.
  const na = roh.attributes.position.count, ia = roh.index.array, ib = z.index.array, F = roh.userData.stufen[1], T = ib.length, ix = new Uint32Array(ia.length + T); ix.set(ia.subarray(0, F)); ix.set(ia.subarray(F), F + T); for (let i = 0; i < T; i++) ix[F + i] = ib[(i + gross) % T] + na; g.setIndex(new THREE.BufferAttribute(ix, 1)); g.userData.stufen = [0, F + T, F + T - gross, ix.length - F - T + gross]; g.setDrawRange(0, F + T); g.boundingSphere = roh.boundingSphere.clone(); g.boundingSphere.radius *= 1.25; GESCHIRR.set(decke, g); return g;
}
let RIEMEN;
const riemen = () => RIEMEN ??= new THREE.MeshStandardMaterial({ color: '#2c1d15', roughness: .7, side: THREE.DoubleSide });
/** Punkt der Ruheform in der aktuellen Haltung (Raum des Tiers, unskaliert) */
const punkt = (O, b, x, y, z, v) => { const o = b * 12; return v.set(O[o] * x + O[o + 1] * y + O[o + 2] * z + O[o + 3], O[o + 4] * x + O[o + 5] * y + O[o + 6] * z + O[o + 7], O[o + 8] * x + O[o + 9] * y + O[o + 10] * z + O[o + 11]); };
/** Takt der Hufe je Gangart: wann welches Bein aufsetzt (gleiche Werte wie im Bewegungsmodell der Tiere) */
const TAKT = { schritt: [.25, .75, 0, .5], trab: [0, .5, .5, 0], galopp: [.5, .62, 0, .12] };

export class Pferd extends Gefaehrt {
  constructor(ctx, type, def, o = {}) {
    super(ctx, type, def, o); const f = Array.isArray(o.fell) ? o.fell : o.color ? [o.color, o.color, 3, 5] : FELLE[(o.fell ?? this.nr) % FELLE.length], s = o.scale ?? .97 + this.nr * .37 % 1 * .06, t = this.tier = new Ross('pferd', { fell: f, scale: s }); this.gr = t.s;
    t.art = { ...t.art, geo: geschirr(t.art.geo, o.decke ?? DECKEN[this.nr % DECKEN.length]) }; t.E = { p: 0, y: 0, n1: 0, h: 0, nw: 0, hw: 0, l0: 0, l1: 0, l2: 0, l3: 0, m0: 0, m1: 0, ol: 0, or: 0, sw: 0, s1: 0, j: 0 };
    this.fell = einzel(t); const m = this.fell.mesh; m.matrixAutoUpdate = false; m.name = 'pferd'; this.object3d.add(m); this.eigenname = o.name ?? NAMEN[this.nr % NAMEN.length]; this.name = { de: `Pferd „${this.eigenname}“` }; this.color = f[0];
    const g = new THREE.BufferGeometry(), n = 2 * 7 * 2, ix = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const no = new Float32Array(n * 3); for (let i = 0; i < n; i++) no[i * 3 + 1] = 1; g.setAttribute('normal', new THREE.BufferAttribute(no, 3)); for (let k = 0; k < 2; k++) for (let i = 0; i < 6; i++) { const a = k * 14 + i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(ix); this.zuegel = new THREE.Mesh(g, riemen()); this.zuegel.frustumCulled = false; this.object3d.add(this.zuegel);
    this.seat.set(0, SATTEL * this.gr - SITZ, -.06); this.canSleep = false; this.angebunden = !!o.angebunden; this.puste = 1; this.gasT = 0; this.steigT = 0; this.stoppT = 0; this.vorT = 0; this.schreckN = 0; this.schreckT = 0; this.ruheT = 0; this.hangH = 0; this.fed = 0; this.fedV = 0; this.wv = 0; this.ws = 0; this.hT = zuf(0, 5); this.tun = 'steht'; this.gangart = 'steht'; this.lacher = ABWURF; this.camRange = 5.8; this.rahmenP = new V3(); this.rahmenQ = new THREE.Quaternion(); this.fu = 0;
    this.aus = [ctx.bus.on('vehicle:horn', (d) => d?.v !== this && d?.art !== 'klingel' && this._hoert(d?.v?.pos ?? d)), ctx.bus.on('traffic:horn', (d) => this._hoert(d?.pos ?? d?.v?.pos ?? d))]; this.anfang();
  }
  anfang() { Object.assign(this.s, { m: 0, nick: 0, neig: 0, st: 0 }); this.vel?.set(0, 0, 0); this.steigT = this.stoppT = 0; this.gut = null; this.heim = { x: this.s.x, z: this.s.z }; }
  versetzt() { this.s.m = 0; this.heim = { x: this.s.x, z: this.s.z }; }

  // --- Bewegung ---
  teil(h) {
    const { s, controls: c, vel, w } = this, wer = !!(this.driver || this.path); let fx = -sin(s.h), fz = -cos(s.h), v = vel.x * fx + vel.z * fz, u = vel.x * -fz + vel.z * fx; const luft = s.m === 2, av = abs(v), hang = this.hangH, mu = klemm(this.haft ?? 1, .45, 1.05);
    // was es will
    let ziel = 0, k = av > 5 ? 2.4 : 3.4, st = klemm(c.steer, -1, 1); const g = klemm(c.throttle, -1, 1);
    if (this.stoppT > 0) { this.stoppT -= h; k = 9.5; } else if (this.steigT > 0) k = 9.5;
    else if (!wer) { ziel = this.wv; st = this.ws; k = 3; }
    else if (g > 0) { this.gasT += h; const voll = c.boost && !this.erschoepft; ziel = this.gemach ? GANG.schritt : voll ? GANG.galopp : this.gasT < 1.5 && av < 5 ? GANG.trab : GANG.kanter; if (this.path) ziel = GANG.galopp; ziel *= misch(.45, 1, g); }
    else if (g < 0) { if (v > .5) k = 7; else ziel = -1.25; }
    if (g <= 0) this.gasT = max(0, this.gasT - h * 3); if (c.brake > 0 && this.steigT <= 0) { ziel = 0; k = max(k, 7.5 * c.brake); }
    this.puste = klemm(this.puste + (av > 9.5 ? -h / 26 : av < 5 ? h / 9 : h / 20), 0, 1); if (this.puste <= 0) this.erschoepft = true; else if (this.puste > .35) this.erschoepft = false;
    const tief = this.tiefe ?? 0; ziel *= klemm(1 - max(0, hang) * .9, .3, 1); if (this.schwimmt) ziel = klemm(ziel, -.8, 2.1); else if (tief > .25) ziel *= klemm(1.15 - tief * .7, .3, 1); if ((this.lose ?? 0) > 1) ziel *= .9;
    if (!luft) {
      const auf = av < 4.4 ? 4.6 : c.boost ? 4 : 2.2, d = ziel - v; v += klemm(d, -(ziel * v < 0 || abs(ziel) < av ? k * max(.75, mu) : auf) * h, (v < 0 ? 5 : auf) * h); const halt = mu * 9.5 * h; u -= klemm(u, -halt, halt);
      const rate = this.steigT > 0 ? .4 : min(2.5, 7.2 * mu / max(.6, av)) * (av < .3 ? .8 : 1); s.st += klemm(st - s.st, -8 * h, 8 * h); this.wandZ = max(0, (this.wandZ ?? 0) - h); if (this.wand > 0) { this.wand -= h; if (g > .1) w.y += this.wandS * 12 * h; } w.y += (-s.st * rate * (v < -.2 ? -1 : 1) - w.y) * zu(h, .11);
    } else w.y += (-st * .7 - w.y) * h * 2;
    s.h += w.y * h; fx = -sin(s.h); fz = -cos(s.h); vel.x = fx * v - fz * u; vel.z = fz * v + fx * u; s.x += vel.x * h; s.z += vel.z * h; this.v_ = v;
    // Boden, Wasser, Luft
    const b = .62, gM = this.groundY(s.x, s.z, s.y, .55), gV = this.groundY(s.x + fx * b, s.z + fz * b, s.y, .6), gH = this.groundY(s.x - fx * b, s.z - fz * b, s.y, .6); this.hangH = klemm(atan2(gV - gH, 2 * b), -.75, .75); let boden = klemm((gV + gH) / 2, gM - .12, gM + .12); const L = this.level; this.tiefe = L == null ? 0 : max(0, L - boden); this.schwimmt = this.tiefe > 1.3 * this.gr; if (this.schwimmt) boden = L - 1.22 * this.gr;
    if (luft) {
      vel.y -= G * 1.05 * h; s.y += vel.y * h; this.luftT += h; if (s.y <= boden && vel.y <= v * Math.tan(this.hangH) + .5) { const wucht = max(0, v * Math.tan(this.hangH) - vel.y); s.y = boden; s.m = 0; this.vb = 0; this._landung(wucht); }
    } else {
      const d = boden - s.y; if (d < -.42 && av > 1.4 || d < -1) { s.m = 2; this.luftT = 0; vel.y = min(1.5, this.vb ?? 0); } else { const y0 = s.y; s.y += klemm(v * Math.tan(this.hangH), -9, 9) * h; s.y += (boden - s.y) * zu(h, .05); this.vb = misch(this.vb ?? 0, (s.y - y0) / h, zu(h, .06)); vel.y = this.vb; }
    }
    s.nick += ((luft ? klemm(vel.y * .02, -.12, .12) : this.schwimmt ? 0 : this.hangH * .92) - s.nick) * zu(h, luft ? .25 : .1); s.neig += (klemm(Math.atan(v * w.y / G) * .4, -.3, .3) - s.neig) * zu(h, .12); this.fedV += (-this.fed * 240 - this.fedV * 17) * h; this.fed += this.fedV * h; this.wheelsOnGround = luft ? 0 : 4;
    if (this.steigT > 0) this.steigT = max(0, this.steigT - h); if (this.schreckT > 0) this.schreckT -= h; if (wer && !luft && !this.schwimmt && (this.vorT -= h) <= 0) { this.vorT = .033; if (v > 2.6 && this.steigT <= 0 && this.stoppT <= 0) this._voraus(v, fx, fz); }
  }
  /** Hindernis voraus: niedrig genug und Platz dahinter? Drüber. Sonst verweigern. */
  _voraus(v, fx, fz) {
    const { s, world } = this, o = (this._o ??= {}), d = (this._d ??= { y: 0 }), max_ = v * .62 + 1.8, strahl = (q) => { o.x = s.x + fx * .8 - fz * q; o.y = s.y + .5; o.z = s.z + fz * .8 + fx * q; d.x = fx; d.z = fz; return world.raycast(o, d, max_, { noTerrain: true }); }; const r = strahl(0) ?? strahl(.26) ?? strahl(-.26); if (!r?.collider) return; const K = r.collider; if (K.data === this) return;
    const top = K.top ? K.top(r.x + fx * .15, r.z + fz * .15) ?? K.y1 : K.y1, h = top - s.y, D = r.dist + .8; if (h < .4) return; const seit = strahl(.42), schraeg = seit?.collider === K && K.type !== 'circle' ? abs(seit.dist - r.dist) : 0;
    const dick = K.type === 'circle' ? K.r * 2 : .3, T = min(.5, (1.2 + dick / 2) / v), R = max(.6, h - .24 + G * 1.05 / 2 * T * T), vy = sqrt(2 * G * 1.05 * R), auf = vy / (G * 1.05);
    if (h < 1.56 && R < 1.95 && v > 3.4 && schraeg < .8) { const weg = D + v * auf + .6, x = s.x + fx * weg, z = s.z + fz * weg, y = world.ground(x, z, s.y + 1).y, frei = abs(y - s.y) < 1.6 && !world.collideCircle(x, z, .45, y, 1.7).hit; if (frei) { if (D <= v * auf + dick / 2 + v * .034) { if (D > v * auf * .55) return this.springen(vy, true); } else return; } }
    if (schraeg < .36 && v > 3.2 && D < v * v / 17 + 1.7 && !(K.onHit || K.data?.onHit)) { this.stoppT = .75; this.scheute = v > 6.5; this.ton('tier_schnauben', { vol: .6 }); this._staub(10, .25); this.ctx.bus.emit('horse:refuse', { v: this }); if (this.scheute) this.steigen(1.5, false, .35); }
  }
  /** Absprung; vy in m/s */
  springen(vy = 4.6, auto = false) { const s = this.s; if (s.m === 2 || this.steigT > 0 || this.schwimmt) return false; s.m = 2; this.luftT = 0; this.vel.y = vy; s.y += .02; this.absprung = s.y; const v = this.v_ ?? 0; if (v < 1.2) { this.vel.x -= sin(s.h) * 1.8; this.vel.z -= cos(s.h) * 1.8; } this.ton('jump', { vol: .4, rate: .7 }); this._staub(5, .2); this.ctx.bus.emit('horse:jump', { v: this, hoehe: vy * vy / 2 / G / 1.05, auto }); return true; }
  _landung(w) { this.fedV += min(5, w * .55); this.fed = max(this.fed, 0); if (w > 1) { this.ton(this.weich ? 'pferd:dumpf' : 'pferd:huf', { vol: klemm(w * .13, .25, .9), rate: .85 }); this._staub(min(12, w * 2 | 0), .22); } if (this.driver === 'player' && w > 4) this.ctx.cam?.shake?.(klemm(w * .02, 0, .25)); if (w > 13.5) this.sturz(w * .6, 'landung'); }
  /** Vorderbeine hoch. tief 0..1 = wie hoch */
  steigen(sek = 1.5, laut = true, tief = 1) { if (this.steigT > .3 || this.s.m === 2 || this.schwimmt) return false; this.steigT = this.steigD = sek; this.steigH = tief; if (laut) this.ton('tier_wiehern', { vol: .85, rate: zuf(.94, 1.06) }); this.ctx.bus.emit('horse:rear', { v: this }); return true; }
  _hoert(p) { if (!(p?.x != null) || this.removed) return; const d = hypot(p.x - this.pos.x, p.z - this.pos.z); if (d < 19) this.schreck(p.x, p.z); }
  /** erschrickt vor etwas bei (x, z): steigt; ohne Reiter läuft es danach ein Stück weg. Zweimal kurz hintereinander mag es gar nicht. */
  schreck(x, z) {
    if (this.steigT > 0 || this.s.m === 2) return; this.schreckN = this.schreckT > 0 ? this.schreckN + 1 : 1; this.schreckT = 7; if (!this.steigen(1.6)) return;
    if (this.driver) { if (this.schreckN > 1 && random() < .5) this.dienst.spaeter(.55, () => this.driver && this.sturz(5, 'scheut')); else if (this.driver === 'player' && !this.ctx.minigames?.active) this.ctx.ui.toast({ de: aus([`${this.eigenname} nimmt Hupen persönlich.`, `${this.eigenname} hat Einspruch erhoben. Auf zwei Beinen.`, 'Festhalten. Das war eine Hupe, kein Startsignal.']) }); } else this._weg(x, z, 1.4);
  }
  _weg(x, z, pause = 0) { if (this.angebunden) return; const a = atan2(this.s.x - x, this.s.z - z) + zuf(-.4, .4); this.dienst.spaeter(pause, () => { if (this.driver || this.removed) return; const d = zuf(9, 15); this.zx = this.s.x + sin(a) * d; this.zz = this.s.z + cos(a) * d; this.tun = 'flieht'; this.hT = 4; }); }
  /** Reiter fällt; das Pferd bleibt stehen oder läuft ein paar Meter weiter */
  sturz(k = 6, art = 'aufprall') { if (!this.driver || this.wurf || this.fest) return; const v = this.vel, q = hypot(v.x, v.z), s = this.s; this.wurf = { vx: v.x * .7 + sin(s.h) * (q < 2 ? 2 : 0), vy: 2.6 + min(3, k * .2), vz: v.z * .7 + cos(s.h) * (q < 2 ? 2 : 0), t: klemm(.9 + q * .06, 1, 2.2), k }; this.ctx.bus.emit('bike:sturz', { v: this, k, art }); this._weg(s.x + sin(s.h) * 3, s.z + cos(s.h) * 3, .5); }
  _crash(k, x, y, z, c, o) { if (k > 1.2) this.ton('thud', { vol: klemm(k * .08, .1, .7), rate: .8 }); if (o && k > 3) this.schreck(x ?? this.pos.x, z ?? this.pos.z); }
  _hit(c, x, z, nx, nz, pen) {
    const { vel, s } = this, soft = c.onHit ?? c.data?.onHit, vn = vel.x * nx + vel.z * nz; if (vn < -1.2 && typeof soft === 'function') { try { if (soft.call(c.data ?? c, this, -vn, { x, z, nx, nz }) === true) { c.gone = true; const i = this.near.indexOf(c); if (i >= 0) this.near.splice(i, 1); vel.x *= .93; vel.z *= .93; return; } } catch (e) { console.error('[pferd] onHit', e); } }
    this.p.x += nx * min(pen, .35); this.p.z += nz * min(pen, .35); if (vn >= 0) return; const fx = -sin(s.h), fz = -cos(s.h), vorn = (x - this.p.x) * fx + (z - this.p.z) * fz > .5, frontal = -(fx * nx + fz * nz), hart = -vn; vel.x -= vn * nx * 1.04; vel.z -= vn * nz * 1.04; if (!(this.wandZ > 0 && vorn && frontal > .5)) this.wandS = sign(nx * fz - nz * fx) || 1; if (vorn) { this.wand = .2; this.wandZ = 1.8; } /* Ecke: bei einer Seite bleiben */ this._crash(hart, x, 0, z);
    if (vorn && frontal > .7 && hart > 7.5) { this.sturz(hart, 'aufprall'); this.steigen(1.2, true, .5); } else if (vorn && frontal > .8 && hart > 4) this.steigen(1.1, false, .4);
  }

  // --- Eingabe, Eigenleben ---
  input(i, dt, frei) {
    super.input(i, dt, frei); const c = this.controls; if (this.auto) return; this.gemach = i.down('walk'); const sp = c.handbrake; c.handbrake = 0; if (sp && !this.spT) { this.spT = true; const v = max(0, this.v_ ?? 0); if (this.s.m !== 2) this.springen(v < 1.2 ? 3.3 : klemm(4 + v * .11, 4, 5.4)); } else if (!sp) this.spT = false;
    if (c.pitch && !this.qT) { this.qT = true; if (abs(this.v_ ?? 0) < 2) this.steigen(1.5); else { this.stoppT = .7; this.dienst.spaeter(.45, () => this.driver && this.steigen(1.3)); } } else if (!c.pitch) this.qT = false;
    if (c.horn) { c.horn = false; if (!this.hT2) { this.hT2 = true; this.tier.spiel('rufen', { neu: true, once: true, dauer: 1.2 }); this.ton('tier_wiehern', { vol: .8, rate: zuf(.95, 1.08) }); this.ctx.bus.emit('horse:call', { v: this }); } } else this.hT2 = false;
  }
  begin(dt) { super.begin(dt); if (!this.driver && !this.path) this._leben(dt); else if (this.driver) { const c = this.controls; this.ruheT = abs(this.v_ ?? 0) < .15 && !c.throttle && !c.steer && this.steigT <= 0 ? this.ruheT + dt : 0; } this.weich = GRAS.has(this.surface) || this.surface === 'sand' || this.surface === 'gravel'; }
  /** allein: grasen, gucken, ein paar Schritte in der Nähe */
  _leben(dt) {
    this.wv = this.ws = 0; const s = this.s, w = this.world; this.hT -= dt;
    if (this.tun === 'geht' || this.tun === 'flieht') { const dx = this.zx - s.x, dz = this.zz - s.z, d = hypot(dx, dz), a = dreh(atan2(-dx, -dz) - s.h); if (d < .8 || this.hT < 0) { if (this.tun === 'flieht') { this.heim.x = s.x; this.heim.z = s.z; } this.tun = 'steht'; this.hT = zuf(2, 5); } else { this.ws = klemm(-a * 1.8, -1, 1); this.wv = (this.tun === 'flieht' ? 6.2 : 1.35) * klemm(1.3 - abs(a) * .8, .12, 1); } return; }
    if (this.hT > 0) return; const gras = GRAS.has(this.surface), q = random(); this.hT = zuf(5, 14); if (gras && q < .6) { this.tun = 'grast'; return; } this.tun = 'steht'; if (q < .85 && !this.angebunden) for (let i = 0; i < 5; i++) { const a = random() * 7, d = zuf(2, 7), x = this.heim.x + sin(a) * d, z = this.heim.z + cos(a) * d; if (!GRAS.has(w.surface(x, z)) || w.waterLevel(x, z) != null || w.collideCircle(x, z, 1, s.y, 1.6).hit || abs(w.height(x, z) - s.y) > 1) continue; this.zx = x; this.zz = z; this.tun = 'geht'; this.hT = 9; break; } else if (random() < .3) this.ton('tier_schnauben', { vol: .35 });
  }
  onWater(dt) { if (this.tiefe > .1 && abs(this.v_ ?? 0) > 1.2 && this.camD < 80 && random() < dt * 18) { const s = this.s; wolke(this.ctx, s.x + zuf(-.5, .5), this.level + .05, s.z + zuf(-.5, .5), zuf(-1.2, 1.2) + this.vel.x * .3, zuf(1, 2.6), zuf(-1.2, 1.2) + this.vel.z * .3, '#dcebee', .07, .5, .8, 9); } }
  wechsel(neu, alt) {
    super.wechsel(neu, alt); this.tier.spiel('idle'); this.tun = 'steht'; this.hT = zuf(2, 5); if (alt === 'player') this.ctx.player?.person?.setSpeed?.(0); if (!neu) { this.heim = { x: this.s.x, z: this.s.z }; return; } this.ton('tier_schnauben', { vol: .5 });
    if (neu === 'player' && !this.ctx.minigames?.active && !Pferd.erklaert) { Pferd.erklaert = true; this.dienst.spaeter(1.2, () => { if (this.driver === 'player') this.ctx.ui.toast({ de: 'W antraben, Shift Galopp, Alt Schritt, S halten. Zäune und Hecken springt es von selbst, Leertaste springt auch so. Q steigen, H wiehern' }); }); }
  }

  // --- Bild ---
  haltung() { const c = this._hc ??= {}; c.phase = this.tier.phase * 2 * PI; return { anim: 'ride', o: { seat: SITZ, w: .31 * this.gr }, ctl: c }; }
  fahrerBild(dt) { this.figur()?.setSpeed?.(this.schwimmt ? .4 : abs(this.v_ ?? 0)); super.fahrerBild(dt); }
  stufen() { const n = this.camD > 430 ? 2 : this.camD > 45 ? 1 : 0; if (n === this.stufe) return; this.stufe = n; this.fell.mesh.visible = n < 2; this.fell.mesh.userData.grob = n > 0; this.zuegel.visible = n < 1; }
  bild(r, dt) {
    if (this.stufe < 0) this.stufen(); const t = this.tier, E = t.E, s = this.s; if (this.kinematic) { this.v_ = this.speed; this.hangH = r.nick; this.s.m = 0; } const v = this.v_ ?? 0, av = abs(v), luft = s.m === 2; this.fu++; this.tdt = (this.tdt ?? 0) + dt; const teil = this.camD > 150 ? 6 : this.camD > 60 ? 2 : 1;
    if (this.stufe < 2 && this.tdt > 0 && this.fu % teil === 0) {
      const d = min(.1, this.tdt); this.tdt = 0; t.x = r.x; t.y = r.y; t.zz = r.z; t.heading = r.h; t.lage = this.schwimmt ? 'wasser' : 'boden'; const dr = abs(this.w.y) * .55; t.v = luft ? av * .15 : max(av, av < .7 ? dr : 0);
      if (v < -.05) t.phase = (t.phase + 1 - av * d * 2 / (1.75 * klemm(.7 + .36 * av, .5, 1.9)) % 1) % 1; // rückwärts treten
      // Haltung: Sprung, Steigen, Grasen, sonst Grundhaltung mit Gangart
      const p = this.steigT > 0 ? 1 - this.steigT / this.steigD : 0, st = this.steigT > 0 ? glatt(0, .24, p) * (1 - glatt(.66, 1, p)) * (this.steigH ?? 1) : 0, gal = klemm((av - 7) / 6, 0, 1), an = t.anim; let will = 'idle';
      if (luft) { will = 'sprung'; t.steig = klemm(this.vel.y * .75, -2.9, 3.4); } else if (st > .02) will = 'idle'; else if (av < .25 && (this.driver ? this.ruheT > 4 && GRAS.has(this.surface) : this.tun === 'grast' && this.steigT <= 0)) will = 'grasen'; else if (this.schreckT > 4) will = 'wachsam'; if (an !== will && !(an === 'rufen' && t.dauer && will === 'idle')) t.spiel(will);
      const pl = this.ctx.player?.pos; t.blick = !this.driver && will === 'idle' && pl && this.ctx.player.vehicle !== this && hypot(pl.x - r.x, pl.z - r.z) < 9 ? { x: pl.x, y: pl.y + 1.6, z: pl.z } : null;
      const tr = sin(t.uhr * 11) * st, bein = t.art.mass.bein; E.p = st * .82; E.y = -this.fed * .5 - st * .1; E.n1 = -st * .12 - gal * .2 + (luft ? -.12 : 0); E.h = -st * .28 + gal * .12; E.l0 = st * (.02 + tr * .16); E.l1 = st * (-.08 - tr * .16); E.m0 = st * (bein * 1.08 + tr * .13); E.m1 = st * (bein * 1.2 - tr * .13); E.l2 = E.l3 = -st * .3; E.ol = E.or = gal * .35 + st * .7; E.s1 = -st * 1.05 - (gal * .55 + klemm(av - 3, 0, 1) * .12) * (1 - st); E.j = st * .22; E.nw = -s.st * .2 * klemm(av, .4, 1); E.hw = -s.st * .16; if (st > .02) t.hart = 16;
      t.schritt(d); this._hufe(av, luft); this.fell.aktuell();
    }
    this.gangart = luft ? 'sprung' : this.schwimmt ? 'schwimmt' : av < .25 ? 'steht' : av < 2.5 ? 'schritt' : av < 6.05 ? 'trab' : 'galopp'; this._rahmen(); if (this.stufe === 0) this._zuegel();
    if (!luft && av > 5 && this.camD < 70 && random() < dt * av * (this.weich ? 1.1 : .12)) this._staub(1, .16);
  }
  /** object3d reitet auf dem Rücken mit: Sattel und Reiter sitzen darin fest, das Fell wird zurückgerechnet */
  _rahmen() {
    const O = this.tier.out, k = this.gr, m = M.elements, a = 1 - GW; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) m[c * 4 + r] = O[r * 4 + c] * a + O[12 + r * 4 + c] * GW; m[3] = m[7] = m[11] = 0; m[15] = 1; M.decompose(P, Q, SK); P.multiplyScalar(k); this.rahmenP.copy(P); this.rahmenQ.copy(Q);
    M2.compose(P, Q, S1).invert(); this.zuegel.matrixAutoUpdate = false; this.zuegel.matrix.copy(M2); M2.scale(SK.setScalar(k)); this.fell.mesh.matrix.copy(M2); this.fell.mesh.matrixWorldNeedsUpdate = this.zuegel.matrixWorldNeedsUpdate = true; const o = this.object3d; o.position.add(A.copy(P).applyQuaternion(o.quaternion)); o.quaternion.multiply(Q);
  }
  kin(dt) { super.kin(dt); if (!(dt > 0)) this._rahmen(); }
  _zuegel() { // vom Gebiss zur Hand, ohne Reiter locker über den Hals
    const O = this.tier.out, k = this.gr, a = this.zuegel.geometry.attributes.position, X = a.array, reiter = !!this.driver; let n = 0;
    for (const s of [-1, 1]) {
      punkt(O, 3, s * .078, 1.69, -1.395, A).multiplyScalar(k); if (reiter) C.set(s * .07, this.seat.y + SITZ + .34, this.seat.z - .37).applyQuaternion(this.rahmenQ).add(this.rahmenP); else punkt(O, 2, s * .02, 1.77, -.66, C).multiplyScalar(k);
      const L = A.distanceTo(C), hx = (A.x + C.x) / 2 + s * (reiter ? .05 : .2), hy = (A.y + C.y) / 2 - (reiter ? .1 : .22) - max(0, 1.1 - L) * .3, hz = (A.z + C.z) / 2; for (let i = 0; i < 7; i++) { const t = i / 6, q = 1 - t, x = q * q * A.x + 2 * q * t * hx + t * t * C.x, y = q * q * A.y + 2 * q * t * hy + t * t * C.y, z = q * q * A.z + 2 * q * t * hz + t * t * C.z; X[n++] = x; X[n++] = y + .011; X[n++] = z; X[n++] = x + s * .003; X[n++] = y - .011; X[n++] = z; }
    } a.needsUpdate = true;
  }
  _hufe(av, luft) { const t = this.tier, f = t.phase, f0 = this.f0 ?? f; this.f0 = f; if (luft || av < .3 || this.camD > 55 || this.schwimmt) return; const T = av > 6.05 ? TAKT.galopp : av > 2.5 ? TAKT.trab : TAKT.schritt; let n = 0; for (let i = 0; i < 4; i++) { const a = (f0 + T[i]) % 1, b = (f + T[i]) % 1; if (b < a && a - b > .5) n++; } if (n) this.ton(this.weich ? 'pferd:dumpf' : 'pferd:huf', { vol: klemm(.14 + av * .028, 0, .5) * (this.driver === 'player' ? 1 : .7) * (n > 1 ? 1.2 : 1), rate: zuf(.92, 1.08) * (av > 9 ? 1.06 : 1) }); }
  _staub(n, r) { if (this.camD > 70) return; const s = this.s, c = STAUB[this.surface] ?? '#8f9a68'; for (let i = 0; i < n; i++) wolke(this.ctx, s.x + zuf(-.3, .3) + sin(s.h) * .5, s.y + .06, s.z + zuf(-.3, .3) + cos(s.h) * .5, this.vel.x * .2 + zuf(-.9, .9), zuf(.5, 1.7), this.vel.z * .2 + zuf(-.9, .9), c, r * zuf(.6, 1.2), zuf(.4, .9), .5); }
  _stuck(dt) { super._stuck(dt); if (this.tiefe > .3 && !this.driver && this.good && (this.nassT = (this.nassT ?? 0) + dt) > 12) { this.nassT = 0; this.place(this.good.x, this.good.z, this.good.h); } }
  dispose() { if (this.removed) return; for (const f of this.aus) f?.(); this.fell.weg(); this.zuegel.geometry.dispose(); super.dispose(); }
}

// ================================================================ Gleisnetz
/** Alle Linien aus world.rail.lines mit Weichen: Linienenden, die eine andere Linie berühren */
class Gleisnetz {
  static von(ctx) { const r = ctx.world.rail; return r?.lines?.length ? (r._draisine ??= new Gleisnetz(r.lines)) : null; }
  constructor(lines) {
    const L = this.l = lines.map((l) => { const p = l.p, n = p.length / 3, s = new Float64Array(n); let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < n; i++) { const x = p[i * 3], z = p[i * 3 + 2]; if (i) s[i] = s[i - 1] + hypot(x - p[i * 3 - 3], z - p[i * 3 - 1]); a = min(a, x); c = max(c, x); b = min(b, z); d = max(d, z); } return { p, n, s, len: s[n - 1], bb: [a, b, c, d], ab: [], ende: [[], []], k: l.k, name: l.n }; });
    const o = {}; for (let i = 0; i < L.length; i++) for (const e of [0, 1]) {
      const f = L[i], q = (e ? f.n - 1 : 0) * 3, x = f.p[q], z = f.p[q + 2]; for (let j = 0; j < L.length; j++) { if (j === i) continue; const g = L[j], b = g.bb; if (x < b[0] - 1 || x > b[2] + 1 || z < b[1] - 1 || z > b[3] + 1) continue; const r = this.lot(j, x, z, o); if (r.d > .95) continue;
        for (const d of [1, -1]) if (d > 0 ? r.s < g.len - 1.5 : r.s > 1.5) f.ende[e].push({ i: j, s: r.s, d }); if (r.s > 1.5 && r.s < g.len - 1.5) g.ab.push({ s: r.s, i, s2: e ? f.len : 0, d2: e ? -1 : 1 }); }
    } for (const g of L) g.ab.sort((a, b) => a.s - b.s);
  }
  /** nächster Punkt auf Linie j */
  lot(j, x, z, o = {}) { const { p, n, s } = this.l[j]; o.d = 1e9; for (let i = 1; i < n; i++) { const a = p[i * 3 - 3], b = p[i * 3 - 1], ex = p[i * 3] - a, ez = p[i * 3 + 2] - b, l2 = ex * ex + ez * ez || 1e-9, t = klemm(((x - a) * ex + (z - b) * ez) / l2, 0, 1), d = hypot(x - a - ex * t, z - b - ez * t); if (d < o.d) { o.d = d; o.s = s[i - 1] + sqrt(l2) * t; } } return o; }
  /** nächstes Gleis: {i, s, d} */
  nah(x, z, max_ = 60, filter) { let b = null; const o = {}; for (let j = 0; j < this.l.length; j++) { const q = this.l[j].bb; if (x < q[0] - max_ || x > q[2] + max_ || z < q[1] - max_ || z > q[3] + max_ || filter && !filter(this.l[j], j)) continue; this.lot(j, x, z, o); if (o.d < (b?.d ?? max_)) b = { i: j, s: o.s, d: o.d }; } return b; }
  /** Punkt und Richtung (in Fahrtrichtung d) bei s */
  punkt(i, s, d, o) { const { p, n, s: S } = this.l[i]; let a = 0, b = n - 1; while (b - a > 1) { const m = a + b >> 1; if (S[m] <= s) a = m; else b = m; } const l = S[b] - S[a] || 1, t = (s - S[a]) / l, k = a * 3, q = b * 3; o.x = p[k] + (p[q] - p[k]) * t; o.y = p[k + 1] + (p[q + 1] - p[k + 1]) * klemm(t, -1, 2); o.z = p[k + 2] + (p[q + 2] - p[k + 2]) * t; o.hx = (p[q] - p[k]) / l * d; o.hz = (p[q + 2] - p[k + 2]) / l * d; return o; }
  /** Wege, die an einer Stelle offenstehen, nach Winkel (links positiv). (hx, hz) = Fahrtrichtung */
  wege(liste, hx, hz) { const r = [], o = {}; for (const w of liste) { this.punkt(w.i, klemm(w.s + w.d * 1.2, 0, this.l[w.i].len), w.d, o); const c = hx * o.hx + hz * o.hz; if (c < .8) continue; r.push({ i: w.i, s: w.s, d: w.d, w: atan2(hz * o.hx - hx * o.hz, c), gerade: w.gerade }); } return r; }
  waehle(r, wahl) { if (r.length < 2) return r[0]; return wahl ? r.reduce((a, b) => (b.w - a.w) * -wahl > 0 ? b : a) : r.find((q) => q.gerade) ?? r.reduce((a, b) => abs(b.w) < abs(a.w) ? b : a); }
  /** fährt ein Stück weiter: ort {i, s, d}; ds < 0 rollt zurück. Gibt den nicht gefahrenen Rest zurück (Prellbock). cb(von, nach) an Weichen */
  fahre(ort, ds, wahl = 0, cb) {
    if (ds < 0) { ort.d = -ort.d; const r = this.fahre(ort, -ds, wahl, cb); ort.d = -ort.d; return r; } const o = {}; let n = 0;
    while (ds > 1e-9 && n++ < 12) {
      const g = this.l[ort.i], ziel = ort.s + ort.d * ds, end = ort.d > 0 ? g.len : 0; let ab = null; // nächste Abzweigung vor dem Ziel
      for (const q of g.ab) { const v = (q.s - ort.s) * ort.d; if (v <= 1e-6 || v > ds + 1e-6 || (q.s - end) * ort.d > 0) continue; if (!ab || v < ab.v - .01) ab = { v, s: q.s, l: [q] }; else if (abs(v - ab.v) <= .01) ab.l.push(q); }
      if (ab) { this.punkt(ort.i, ab.s, ort.d, o); const l = this.wege([{ i: ort.i, s: ab.s, d: ort.d, gerade: true }, ...ab.l.map((q) => ({ i: q.i, s: q.s2, d: q.d2 }))], o.hx, o.hz), w = this.waehle(l, wahl) ?? { i: ort.i, s: ab.s, d: ort.d }, von = ort.i; ds -= ab.v; if (l.length > 1) cb?.(von, w.i); ort.i = w.i; ort.s = w.s; ort.d = w.d; if (w.i === von) { const e = min(ds, .002); ort.s += ort.d * e; ds -= e; } continue; }
      const bis = (end - ort.s) * ort.d; if (bis >= ds) { ort.s = ziel; return 0; } ds -= bis; ort.s = end; this.punkt(ort.i, end, ort.d, o); const l = this.wege(g.ende[ort.d > 0 ? 1 : 0], o.hx, o.hz), w = this.waehle(l, wahl); if (!w) return ds; if (l.length > 1) cb?.(ort.i, w.i); ort.i = w.i; ort.s = w.s; ort.d = w.d;
    } return 0;
  }
  /** nächste Weiche voraus: {dist, opt: [Winkel links +]} | null */
  vorschau(ort, weit) {
    const q = { ...ort }, o = {}; let dist = 0; for (let n = 0; n < 8 && dist < weit; n++) {
      const g = this.l[q.i], end = q.d > 0 ? g.len : 0, l = g.ab.filter((a) => (a.s - q.s) * q.d > .05).sort((a, b) => (a.s - b.s) * q.d); let weiter = false;
      for (const a of l) { const v = (a.s - q.s) * q.d; if (dist + v > weit) return null; this.punkt(q.i, a.s, q.d, o); const w = this.wege([{ i: q.i, s: a.s, d: q.d, gerade: true }, { i: a.i, s: a.s2, d: a.d2 }], o.hx, o.hz); if (w.length > 1) return { dist: dist + v, opt: w }; }
      dist += (end - q.s) * q.d; if (dist > weit) return null; this.punkt(q.i, end, q.d, o); const w = this.wege(g.ende[q.d > 0 ? 1 : 0], o.hx, o.hz); if (!w.length) return { dist, ende: true, opt: [] }; if (w.length > 1) return { dist, opt: w }; q.i = w[0].i; q.s = w[0].s; q.d = w[0].d; weiter = true; if (!weiter) break;
    } return null;
  }
}

// ================================================================ Draisine
const ACHSE = .62, RAD = .26, DECK = .47, DREH = 1.4, ARM = .86, HUB = .36;
// Pumpen: ctl.hy, ctl.hz = Griffhöhe und -abstand zu den Füßen
ANIM.draisine ??= { loop: 4, f(R, t, c) {
  const y = c.ctl.hy ?? .95, z = c.ctl.hz ?? -.3, u = klemm((1.25 - y) / .65, 0, 1), k = c.ctl.kraft ?? 0; R.hips(0, -.03 - u * .17, .06 + u * .12, -.1 - u * .5); R.rot(KN.spine, -.04 - u * .16); R.rot(KN.chest, .04 - u * .1); R.rot(KN.neck, .04 + u * .22); R.rot(KN.head, .06 + u * .3 + sin(t * 1.4) * .01, sin(t * .6) * .12 * (1 - k));
  R.foot(1, .16, 0, .1, 0, .25, .3); R.foot(-1, .16, 0, -.12, 0, .12, .3); for (const s of [1, -1]) { R.arm(s, .2, y + .02, z + .05, .9, -.5, .7, .4, -1); R.wrist(s, .1); R.hand(s, .95); } R.face(.3 + k * .2, u * k * .35, 0, k * .4, 0);
} };
function baueDraisine(lod) {
  const B = new Bau(lod), HOLZ = '#a9814f', HELL = '#c49a62', EISEN = '#4a4d52', STAHL = '#9aa0a6'; B.bone(0);
  // Rahmen, Bohlen, Bock
  for (const x of [-.5, .5]) B.lackiert(1).kasten(.09, .12, 2.24, x, DECK - .105, 0, { f: .015 }); for (const z of [-1.08, 0, 1.08]) B.lackiert(1).kasten(1.06, .1, .08, 0, DECK - .1, z, { f: .012 });
  for (let i = 0; i < 12; i++) B.mat(i % 3 ? HOLZ : HELL, .82).kasten(1.44, .042, .172, 0, DECK - .021, -1.01 + i * .1836, { f: .008 });
  for (const x of [-.5, .5]) for (const z of [-ACHSE, ACHSE]) B.mat(EISEN, .55, .6).kasten(.13, .12, .16, x, RAD + .01, z, { f: .02 });
  B.beide((s) => { B.lackiert(1).stab([s * .22, DECK, -.34], [s * .07, DREH + .02, 0], .032, .026).stab([s * .22, DECK, .34], [s * .07, DREH + .02, 0], .032, .026); B.mat(EISEN, .5, .7).kasten(.09, .02, .1, s * .22, DECK + .01, -.34).kasten(.09, .02, .1, s * .22, DECK + .01, .34); }); B.lackiert(1).stab([-.16, .92, -.17], [.16, .92, -.17], .018).stab([-.16, .92, .17], [.16, .92, .17], .018); B.mat(STAHL, .3, .9).welle(.034, .24, 0, DREH, 0, 14);
  // Getriebekasten, Kiste, Glocke, Laternen
  B.mat(EISEN, .5, .5).kasten(.2, .2, .34, 0, DECK + .1, .16, { f: .03 }); B.lackiert(2, .5).kasten(.46, .24, .34, .44, DECK + .12, -.1, { f: .025 }).mat(EISEN, .4, .8).kasten(.05, .05, .02, .44, DECK + .17, -.28); B.mat('#c9a13a', .25, .9).kugel(.062, -.46, DECK + .24, -.72, 1, .8, 1, 14).mat(EISEN, .5, .7).stab([-.46, DECK, -.72], [-.46, DECK + .2, -.72], .012);
  for (const [z, ch] of [[-1.1, 1], [1.1, 2]]) { B.mat('#2f3236', .5, .4).kasten(.11, .15, .1, .52, DECK + .075, z * .96, { f: .015 }).welle(.02, .03, .52, DECK + .17, z * .96); B.mat(ch === 1 ? '#fff0c4' : '#c22a20', .2, 0, ch).topf(.04, .04, .012, .52, DECK + .08, z * .96 + sign(z) * .052, 14); }
  // Radsätze
  for (const [b, z] of [[1, -ACHSE], [2, ACHSE]]) { B.bone(b); B.mat(STAHL, .35, .85).welle(.03, 1.5, 0, RAD, z, 12); for (const s of [-1, 1]) { const x = s * .755; B.mat(STAHL, .28, .9).ring(RAD - .02, .022, x, RAD, z, { bx: 1.9, n: 28, t: 7 }).mat(EISEN, .4, .8).ring(RAD + .012, .014, x - s * .05, RAD, z, { bx: .8, n: 28, t: 5 }); B.lackiert(1, .4).welle(.06, .12, x, RAD, z, 12); for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI; B.stab([x, RAD + sin(a) * .05, z + cos(a) * .05], [x, RAD + sin(a) * (RAD - .03), z + cos(a) * (RAD - .03)], .016, .013, 6); } } }
  // Hebel und Stange
  B.bone(3).lackiert(1).kasten(.075, .1, 1.5, 0, DREH, 0, { f: .02 }); for (const s of [-1, 1]) { B.mat(EISEN, .5, .7).kasten(.1, .11, .1, 0, DREH, s * .78, { f: .015 }).mat(HELL, .6).stab([-.42, DREH, s * ARM], [.42, DREH, s * ARM], .021, .021, 10).mat(EISEN, .5, .7).stab([0, DREH, s * .76], [0, DREH, s * ARM], .022); } B.bone(4).mat(STAHL, .35, .8).stab([0, DREH, .34], [0, DECK + .12, .2], .017).kugel(.03, 0, DREH, .34);
  return B.geo();
}
const DGEO = [];
export class Draisine extends Gefaehrt {
  constructor(ctx, type, def, o = {}) {
    super(ctx, type, def, o); const f = o.color ?? def.farben[this.nr % def.farben.length]; this.farbe = Array.isArray(f) ? f : [f, '#e6dcc0']; this.color = this.farbe[0]; this.lack = lack(...this.farbe); this.licht = this.lack.userData.u.uLicht.value; this.lampe = [DECK + .08, -1.12, DECK + .08, 1.12]; this.seat.set(0, DECK, ARM + .32); this.geist = true; this.camRange = 5.4;
    this.netz = Gleisnetz.von(ctx); this.ort = null; this.hebel = -.2; this.druck = 0; this.wahl = 0; this.aus_ = 0; this.seite = 1; this.zugT = 0; this.vT = 0; this.achse = 'y'; this.vorschau = null; this.wartet = null; this.kraft = 0; this.vo = { x: 0, y: 0, z: 0 }; this.hi = { x: 0, y: 0, z: 0 };
    const g = DGEO[0] ??= baueDraisine(0), B = this.bn = [], wu = B[0] = new THREE.Bone(), add = (i, x, y, z) => { const b = B[i] = new THREE.Bone(); b.position.set(x, y, z); wu.add(b); return b; }; add(1, 0, RAD, -ACHSE); add(2, 0, RAD, ACHSE); add(3, 0, DREH, 0); add(4, 0, DREH, .34); const m = this.haut = new THREE.SkinnedMesh(g, this.lack); m.add(wu); m.updateMatrixWorld(true); m.bind(new THREE.Skeleton(B)); m.boundingSphere = g.boundingSphere.clone(); m.castShadow = m.receiveShadow = true; const n = this.fern = new THREE.Mesh(DGEO[1] ??= baueDraisine(1), this.lack); n.visible = false; this.object3d.add(m, n); this.anfang();
  }
  anfang() { Object.assign(this.s, { nick: 0, neig: 0, rad: this.s.rad ?? 0, heb: this.hebel ?? 0, aus: 0 }); if (this.ctx) this._einrasten(); }
  versetzt() { this._einrasten(); }
  /** auf das nächste Gleis stellen, Richtung nach heading */
  _einrasten() { const s = this.s, n = this.netz?.nah(s.x, s.z, 60); this.aus_ = 0; if (!n) { this.ort = null; return; } const o = {}; this.netz.punkt(n.i, n.s, 1, o); this.ort = { i: n.i, s: klemm(n.s, .8, max(.8, this.netz.l[n.i].len - .8)), d: -sin(s.h) * o.hx - cos(s.h) * o.hz >= 0 ? 1 : -1 }; this._lage(); }
  /** Ort auf dem Gleis -> Lage. Beide Achsen folgen dem Gleis, so fährt der Wagen sauber durch Weichen. */
  _lage() {
    const { netz, ort, s, vo, hi } = this, a = this._a ??= {}, b = this._b ??= {}; Object.assign(a, ort); Object.assign(b, ort); const ra = netz.fahre(a, ACHSE, this.wahl), rb = netz.fahre(b, -ACHSE); netz.punkt(a.i, a.s, a.d, vo); netz.punkt(b.i, b.s, b.d, hi); if (ra) { vo.x += vo.hx * ra; vo.z += vo.hz * ra; } if (rb) { hi.x -= hi.hx * rb; hi.z -= hi.hz * rb; }
    const dx = vo.x - hi.x, dz = vo.z - hi.z, h = atan2(-dx, -dz); s.h += dreh(h - s.h); s.nick = Math.asin(klemm((vo.y - hi.y) / (2 * ACHSE), -.5, .5)); s.x = (vo.x + hi.x) / 2; s.z = (vo.z + hi.z) / 2; s.y = (vo.y + hi.y) / 2; const q = glatt(0, 1, this.aus_); if (q > 0) { const k = 3.1 * this.seite * q; s.x += cos(s.h) * k; s.z -= sin(s.h) * k; const y = this.world.height(s.x, s.z); s.y = misch(s.y, y + .03, glatt(.4, 1, q)) + sin(q * PI) * .35; s.nick *= 1 - q; }
  }
  wenden() { if (!this.ort) return; this.ort.d *= -1; this._lage(); for (const k of ['h', 'x', 'y', 'z', 'nick']) this.o[k] = this.s[k]; this.ctx.audio.play('metal', { pos: this.pos, vol: .3 }); this.wahl = 0; this.vT = 0; }
  input(i, dt, frei) {
    super.input(i, dt, frei); if (this.auto) return; const c = this.controls, y = abs(i.axis('throttle')) > .4 ? i.axis('throttle') : i.axis('y'), x = i.axis('x'); if (frei === false || !(!this.ctx.player?.locked && !this.ctx.ui.isOpen?.())) { this.druck = 0; return; }
    this.achsT = (this.achsT ?? 9) + dt; if (abs(y) > .4) { this.druck = sign(y); this.achse = 'y'; this.achsT = 0; } else if (abs(x) > .4 && !(this.achse === 'y' && this.achsT < 2.5)) { this.druck = sign(x); this.achse = 'x'; } else this.druck = 0;
    if (i.pressed('yawL')) this.wahl = this.wahl === -1 ? 0 : -1; else if (i.pressed('yawR')) this.wahl = this.wahl === 1 ? 0 : 1; else if (this.achse === 'y' && this.achsT < 2.5 && abs(x) > .5) this.wahl = sign(x);
    if (c.handbrake && abs(this.v_ ?? 0) < .25 && !this.spT) { this.spT = true; this.wenden(); } else if (!c.handbrake) this.spT = false; else if (abs(this.v_ ?? 0) > .25) this.spT = true;
    if (abs(y) > .4 && abs(this.v_ ?? 0) < .4) { this.hiT = (this.hiT ?? 0) + dt; if (this.hiT > 2 && !this.ctx.minigames?.active) { this.hiT = -20; this.ctx.ui.toast({ de: 'Abwechselnd! W, S, W, S. Oder A, D. Der Hebel geht hoch und runter, das ist sein ganzes Geheimnis.' }); } } else if (this.hiT > 0) this.hiT = 0;
  }
  teil(h) {
    const s = this.s, c = this.controls, vel = this.vel; if (!this.ort) { vel.set(0, 0, 0); s.y = this.groundY(s.x, s.z, s.y, .5); return; }
    let v = vel.x * -sin(s.h) + vel.z * -cos(s.h); if (!this.driver && !this.path && abs(v) < .05 && abs(s.nick) < .02) v = 0;
    // Hebel: Kraft gibt es nur, solange er sich bewegt
    let dr = this.driver === 'player' && !this.auto ? this.druck : c.throttle > .05 ? this.selbst ?? 1 : 0; if (this.aus_ > 0 || this.wartet) dr = 0; const alt = this.hebel; if (dr) { this.hebel = klemm(this.hebel + dr * (5 + (c.boost ? 1.4 : 0)) * h, -1, 1); if ((this.driver !== 'player' || this.auto) && abs(this.hebel) >= 1) this.selbst = -sign(this.hebel); } const rate = abs(this.hebel - alt) / h; this.kraft += ((rate > .5 ? 1 : 0) - this.kraft) * zu(h, .12); if (rate > .5 && abs(this.hebel) >= 1) this.klack = 1;
    let a = rate * .36 * klemm(1 - v / 11.5, 0, 1) * (c.boost ? 1.12 : 1) * (this.auto || this.driver !== 'player' ? max(.35, c.throttle) : 1); a -= G * sin(s.nick) * .92; const rb = .035 + .0045 * v * v + (this.driver || this.path ? 0 : .5); a -= klemm(v / h, -rb, rb); const br = max(c.handbrake, c.brake, (this.driver !== 'player' || this.auto) && c.throttle < 0 ? -c.throttle : 0, this.wartet ? 1 : 0) * 3.4; v += a * h; if (br) v -= klemm(v, -br * h, br * h); if (this.aus_ > 0) v *= exp(-h * 9);
    this.brT = br && abs(v) > .4 ? 1 : 0; const rest = this.netz.fahre(this.ort, v * h, v >= 0 ? this.wahl : 0, (von, nach) => { this.wahl = 0; this.weiche = 1; this.vT = 0; this.ctx.bus.emit('draisine:weiche', { v: this, von, nach }); });
    if (rest) { if (abs(v) > 1) { this.stoss = abs(v); v *= -.28; } else v = 0; } const z = this.wartet ? 1 : 0; this.aus_ = klemm(this.aus_ + (z && (abs(v) < 1.6 || this.zeit < 2.6) ? h / .7 : z ? 0 : -h / .8), 0, 1);
    this._lage(); this.v_ = v; vel.set(-sin(s.h) * v, 0, -cos(s.h) * v); s.rad -= v / RAD * h; s.heb = this.hebel; s.neig += (klemm(v * dreh(s.h - (this.hAlt ?? s.h)) / h / G * .12, -.04, .04) - s.neig) * zu(h, .2); this.hAlt = s.h; this.w.set(0, 0, 0); this.wheelsOnGround = 4;
  }
  _hit() {}
  _crash(k) { if (k > 1) this.ton('metal', { vol: klemm(k * .1, .1, .7) }); }
  /** kommt ein Zug auf diesem Gleis? Dann runter, bis er durch ist. */
  _zuege(dt) {
    if ((this.zugT -= dt) > 0) return; this.zugT = .2; const T = this.ctx.trains; let da = null, zeit = 1e9; if (T?.list && this.ort) { const q = this._q ??= {}, x = (this.vo.x + this.hi.x) / 2, z = (this.vo.z + this.hi.z) / 2; for (const t of T.list) { if (!t.weg?.project) continue; const v = t.v ?? t.speed ?? 0, weit = max(60, v * 9 + 30); t.weg.project(x, z, t.s - (t.length ?? 60) - 14, t.s + weit, q); const d = q.s - t.s; if (q.d > 2.7 || d > weit || d < -(t.length ?? 60) - 12) continue; if (v < .5 && d > 12) continue; const tt = d / max(3, v); if (tt < zeit) { zeit = tt; da = t; } } }
    this.zeit = zeit; if (da && !this.wartet) { this.wartet = da; this._seite(); this.ctx.bus.emit('draisine:zug', { v: this, train: da }); if (this.driver === 'player' && !this.ctx.minigames?.active) this.ctx.ui.toast({ de: aus(['Zug! Runter vom Gleis. Der Größere hat Vorfahrt.', 'Einmal zur Seite, bitte. Da kommt jemand mit Fahrplan.', 'Zug von der Bahn. Wir warten höflich im Schotter.']) }); this.ton('bell', { vol: .5 }); } else if (!da && this.wartet) { this.freiT = (this.freiT ?? 0) + .2; if (this.freiT > 1) { this.wartet = null; this.freiT = 0; } } else this.freiT = 0;
  }
  _seite() { const s = this.s, w = this.world, note = (k) => { const x = s.x + cos(s.h) * 3.1 * k, z = s.z - sin(s.h) * 3.1 * k, n = this.netz.nah(x, z, 4); return (n ? n.d < 1.9 ? 9 : 4 - n.d : 0) + (w.collideCircle(x, z, 1, w.height(x, z), 1.5).hit ? 6 : 0) + abs(w.height(x, z) - s.y) * 1.5 + (w.waterLevel(x, z) != null ? 8 : 0); }; this.seite = note(1) <= note(-1) ? 1 : -1; }
  begin(dt) {
    super.begin(dt); this._zuege(dt); const sp = this.driver === 'player'; if (!sp) return; if ((this.vT -= dt) <= 0) { this.vT = .25; this.vorschau = this.ort && (this.v_ ?? 0) > -.3 ? this.netz.vorschau(this.ort, 30 + abs(this.v_ ?? 0) * 6) : null; this._hinweis(); }
  }
  _hinweis() {
    const u = this.ctx.ui, V = this.vorschau; let t = null; if (V?.opt.length > 1 && !this.ctx.minigames?.active) { const l = V.opt.some((o) => o.w > .015), r = V.opt.some((o) => o.w < -.015), i = this.ctx.input, k = (a) => { const q = i.label?.(a) ?? '?'; return q.de ?? q; }, z = this.wahl < 0 && l ? 'links' : this.wahl > 0 && r ? 'rechts' : 'geradeaus'; t = `Weiche in ${max(5, Math.round(V.dist / 5) * 5)} m: ${z}${l ? `  [${k('yawL')}] links` : ''}${r ? `  [${k('yawR')}] rechts` : ''}`; }
    if (t !== this.text) { this.text = t; u.prompt?.('draisine', t && { de: t }); }
  }
  wechsel(neu, alt) {
    super.wechsel(neu, alt); this.stufe = -1; if (alt === 'player') { this.text = null; this.ctx.ui.prompt?.('draisine', null); this.druck = 0; } if (neu === 'player' && !this.ctx.minigames?.active) { if (!this.ort) this.ctx.ui.toast({ de: 'Ohne Gleis ist das nur ein sehr schwerer Tisch.' }); else if (!Draisine.erklaert) { Draisine.erklaert = true; this.dienst.spaeter(1.1, () => { if (this.driver === 'player') this.ctx.ui.toast({ de: 'Pumpen: W und S im Wechsel, oder A und D. Leertaste bremst, im Stand dreht sie dich um. Q und E stellen Weichen, H klingelt' }); }); } }
  }
  haltung(r) { const c = this._hc ??= {}, f = (r.heb ?? 0) * HUB; c.hy = DREH - sin(f) * ARM - DECK; c.hz = cos(f) * ARM - this.seat.z; c.kraft = this.kraft; return { anim: 'draisine', o: {}, ctl: c }; }
  stufen() { const d = this.camD, n = d > 420 ? 2 : d > 80 ? 1 : 0; if (n === this.stufe) return; this.stufe = n; this.haut.visible = n === 0; this.fern.visible = n === 1; }
  bild(r, dt) {
    if (this.stufe < 0) this.stufen(); const v = this.kinematic ? this.speed : this.v_ ?? 0, av = abs(v), n = this.ctx.sky?.night ?? 0, B = this.bn; if (this.kinematic) { r.rad = this.s.rad -= v / RAD * dt; r.heb = this.s.heb = sin(r.rad * .5); }
    if (this.stufe === 0) { const f = r.heb * HUB; B[1].rotation.x = B[2].rotation.x = r.rad; B[3].rotation.x = f; B[4].position.set(0, DREH - sin(f) * .34, cos(f) * .34); }
    this.licht.x = this.driver ? .5 + n * 2.4 : 0; this.licht.y = this.driver ? .4 + n + this.brT * 1.5 : 0; if (this.camD > 90) return; const au = this.ctx.audio;
    // Rollen, Schienenstöße, Hebel, Weiche, Prellbock
    if (av > .4 && this.aus_ <= 0) { this.weg = (this.weg ?? 0) + av * dt; if (this.weg > (this.halb ? 1.24 : 13.8)) { this.weg = 0; this.halb = !this.halb; au.play('draisine:stoss', { pos: this.pos, vol: klemm(.1 + av * .05, 0, .5), rate: zuf(.95, 1.05) }); } }
    if (av > .3 && this.aus_ <= 0) { this.rollTon ??= au.play('draisine:rollen', { pos: this.pos, vol: 0, loop: true }); this.rollTon?.setPos?.(this.pos); this.rollTon?.setVolume?.(klemm(av * .07, 0, .5)); this.rollTon?.setRate?.(.7 + av * .06); } else if (this.rollTon) { this.rollTon.stop?.(); this.rollTon = null; }
    if (this.klack) { this.klack = 0; au.play('draisine:hebel', { pos: this.pos, vol: .35, rate: this.hebel > 0 ? 1 : .86 }); } if (this.weiche) { this.weiche = 0; au.play('draisine:stoss', { pos: this.pos, vol: .6, rate: .8 }); if (this.driver === 'player') this.ctx.cam?.shake?.(.08); }
    if (this.stoss) { const k = this.stoss; this.stoss = 0; au.play('metal', { pos: this.pos, vol: klemm(k * .12, .2, .9) }); if (this.driver === 'player') { this.ctx.cam?.shake?.(klemm(k * .05, .1, .5)); if (k > 3 && !this.ctx.minigames?.active) this.ctx.ui.toast({ de: 'Endstation. Der Prellbock war zuerst da. Leertaste dreht dich um.' }); } }
    if (this.brT && av > 1) { this.qT = (this.qT ?? 0) - dt; if (this.qT <= 0) { this.qT = .3; au.play('zweirad:quietsch', { pos: this.pos, vol: .16, rate: zuf(.7, .8) }); for (const x of [-.75, .75]) if (random() < .6) { this.local(x, .03, ACHSE, A); this.ctx.vehicles.fx?.sparks?.(A.x, A.y, A.z, 0, 1, 3, 2); } } }
    if (this.controls.horn && !this.hupt) { this.hupt = true; this.ton('bell', { vol: .6, rate: .8 }); this.ctx.bus.emit('vehicle:horn', { v: this, x: this.pos.x, z: this.pos.z, art: 'klingel' }); } else if (!this.controls.horn) this.hupt = false;
  }
  _stuck() {}
  onWater() {}
  dispose() { if (this.removed) return; this.rollTon?.stop?.(); if (this.text) this.ctx.ui.prompt?.('draisine', null); super.dispose(); }
}

// ================================================================ Klänge
function klaenge(audio) {
  const rausch = (ac, d) => { const b = ac.createBuffer(1, ac.sampleRate * d | 0, ac.sampleRate), x = b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = random() * 2 - 1; const s = ac.createBufferSource(); s.buffer = b; return s; }, huell = (ac, out, v, t, a = .002) => { const g = ac.createGain(), n = ac.currentTime; g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(v, n + a); g.gain.exponentialRampToValueAtTime(.0008, n + t); g.connect(out); return g; }, halt = (...l) => ({ stop() { for (const s of l) try { s.stop(); } catch { /* aus */ } } });
  const ton = (ac, out, f0, f1, v, t, typ = 'sine') => { const o = ac.createOscillator(); o.type = typ; o.frequency.setValueAtTime(f0, ac.currentTime); o.frequency.exponentialRampToValueAtTime(f1, ac.currentTime + t); o.connect(huell(ac, out, v, t)); o.start(); o.stop(ac.currentTime + t + .02); return o; }, zisch = (ac, out, typ, f, q, v, t) => { const s = rausch(ac, t), b = ac.createBiquadFilter(); b.type = typ; b.frequency.value = f; b.Q.value = q; s.connect(b).connect(huell(ac, out, v, t)); s.start(); return s; };
  audio.register('pferd:huf', (ac, out, o = {}) => { const r = o.rate ?? 1; return halt(ton(ac, out, 980 * r, 620 * r, .55, .045, 'triangle'), ton(ac, out, 210 * r, 120 * r, .7, .07), zisch(ac, out, 'bandpass', 2300 * r, 2.5, .8, .022)); });
  audio.register('pferd:dumpf', (ac, out, o = {}) => { const r = o.rate ?? 1; return halt(ton(ac, out, 120 * r, 52 * r, 1, .11), zisch(ac, out, 'lowpass', 520 * r, .7, .7, .08)); });
  audio.register('draisine:stoss', (ac, out, o = {}) => { const r = o.rate ?? 1; return halt(ton(ac, out, 160 * r, 80 * r, .8, .09), zisch(ac, out, 'bandpass', 1500 * r, 3, .9, .05)); });
  audio.register('draisine:hebel', (ac, out, o = {}) => { const r = o.rate ?? 1; return halt(ton(ac, out, 330 * r, 210 * r, .35, .12, 'triangle'), zisch(ac, out, 'bandpass', 900 * r, 4, .5, .09)); });
  audio.register('draisine:rollen', (ac, out) => { const s = rausch(ac, 2), b = ac.createBiquadFilter(), c = ac.createBiquadFilter(), g = ac.createGain(); s.loop = true; b.type = 'lowpass'; b.frequency.value = 420; c.type = 'peaking'; c.frequency.value = 180; c.gain.value = 9; g.gain.value = .5; s.connect(b).connect(c).connect(g).connect(out); s.start(); return halt(s); });
}

// ================================================================ Anmeldung und Plätze
const PFERD = { name: { de: 'Pferd' }, kind: 'other', dims: { l: 2.3, w: .64, h: 1.75 }, mass: 520, com: [1, 0], seat: [0, SATTEL - SITZ, -.06], pose: 'ride', outfit: 'bauer', vmax: GANG.galopp, core: true, price: 2400, radio: false, upright: 0 };
const DRAISINE = { name: { de: 'Draisine' }, kind: 'other', dims: { l: 2.3, w: 1.5, h: 1.1 }, mass: 330, com: [.5, 0], seat: [0, DECK, ARM + .32], pose: 'draisine', outfit: 'warnweste', vmax: 9, farben: [['#b5472d', '#e6dcc0'], ['#2f6a5a', '#e6dcc0'], ['#d9a22e', '#3b4a57']], price: 900, radio: false, upright: 0 };
export default function register(ctx, vehicles) {
  PFERD.create = (c, o = {}) => new Pferd(c ?? ctx, 'pferd', PFERD, o); PFERD.model = (c, o = {}) => { const t = new Ross('pferd', { fell: o.color ? [o.color, o.color, 3, 5] : FELLE[0] }); t.art = { ...t.art, geo: geschirr(t.art.geo, DECKEN[0]) }; t.uhr = 3; t.schritt(0); return einzel(t).mesh; };
  DRAISINE.create = (c, o = {}) => new Draisine(c ?? ctx, 'draisine', DRAISINE, o); DRAISINE.model = (c, o = {}) => { const f = o.color ?? DRAISINE.farben[0], l = o.far ? 1 : 0, m = new THREE.Mesh(DGEO[l] ??= baueDraisine(l), Array.isArray(f) ? lack(...f) : lack(f)); m.castShadow = m.receiveShadow = true; return m; };
  vehicles.register('pferd', PFERD); vehicles.register('draisine', DRAISINE); klaenge(ctx.audio); const D = Dienst.von(ctx);
  // Pferde: an der Koppel in den Elbwiesen, am Reitplatz Trajuhn, am Marina-Camp und im Stadtwald. Draisinen: Anfang der Strecke nach Straach, Abstellgleis am Hauptbahnhof, Werksgleise im Westen.
  for (const [x, z, h, fell, name] of [[-486, 560, 1.2, 0, 'Fluse'], [-487, 565, 1.9, 4, 'These'], [-486.5, 571, 1.4, 2, 'Elbgraf'], [2030, -2940, .6, 1, 'Käthchen'], [2034, -2938, .2, 3, 'Haferkeks'], [-300, 1090, 2.4, 5, 'Donnerbalken'], [-1890, -1874, -.6, 0, 'Melli'], [1396, 1338, .4, 4, 'Tintenfass']]) D.platz({ type: 'pferd', x, z, heading: h, such: 9, opt: { fell, name } });
  for (const [x, z, h] of [[-2113, -430, 0], [1246, -30, .5], [-3440, -636, 1.5], [2700, -1206, 1.4]]) D.platz({ type: 'draisine', x, z, heading: h });
  ctx.reiten = { Pferd, Draisine, Gleisnetz, netz: () => Gleisnetz.von(ctx) };
}
