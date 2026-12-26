// Blut im Comicstil: Tropfen, Flecken, Lachen, rote Reifenspuren und Körperteile, die abgehen. Zeichnen und Rechnen der Stücke: blut-bild.js. Wer umfällt: peds.js (faellt), wer umgefahren wird: peds-umfahren.js, Marktgäste: world/weihnachtsmarkt-panik.js.
// ctx.blut: an (Schalter „Blut“ in den Einstellungen, settings.blut, Vorgabe an). Ist er aus, tun alle Aufrufe nichts, die Leute fallen nur um.
//   spritz(x, y, z, dx, dy, dz, stärke = 1)   Spritzer an einem Punkt in eine Richtung; 1 = Schuss, 2 = Aufprall
//   fleck({ x, y, z, nx, ny, nz, feld, g, … })  einzelner Fleck, siehe Flecken.neu
//   lache(wo, lebt, g?)     wo() -> { x, y, z } | null (noch nicht gelandet), lebt() -> liegt er noch? Solange bleibt die Lache
//   ab(figur, was, vel, lebt) -> bool   'kopf' | 'armR' | 'armL' | 'beinR' | 'beinL' geht ab und fliegt mit vel los; sobald lebt() falsch ist, ist die Figur wieder heil
//   haube(v), reifen(v)     Flecken vorn am Fahrzeug, rote Spur der Hinterräder für ein paar Meter
//   leeren()
// Fest begrenzt: 260 Flecken, 190 Tropfen, 8 Körperteile. Ohne Blut zeichnet und rechnet hier nichts.
import * as THREE from 'three';
import { geometry as autoform } from '../vehicles/car-models.js';
import { Flecken, Tropfen, Teil, GLIED, TEILE, stauche, gelenk, rr } from './blut-bild.js';
const { min, max, hypot, abs, sin, cos, random } = Math, V = THREE.Vector3, A = new V(), B = new V(), N = new V(), S = new THREE.Raycaster(), SPUR = 11, NAH = 4.2, PANIK = () => import('../world/weihnachtsmarkt-panik.js');

export default {
  id: 'blut', stat: { spritzer: 0, teile: 0, haube: 0, spur: 0 },
  init(ctx) {
    this.ctx = ctx; const w = this.wurzel = new THREE.Group(); w.name = 'blut'; ctx.scene.add(w); this.flecken = new Flecken(w); this.tropfen = new Tropfen(w); this.teile = Array.from({ length: TEILE }, () => new Teil(w, ctx.people.mat)); this.ti = 0; this.wunden = []; this.bald = []; this.pfuetzen = []; this.rot = 0; this.rotAb = 0; this.matsch = new Map(); this.landet = (p) => this._landet(p); this.boden = (x, z, y) => { const g = ctx.world.ground(x, z, y + .3, .5); return g.y + (g.kind === 'terrain' ? ctx.peds?.belag?.(x, z) ?? 0 : 0); }; this.tupf = (x, y, z, k, nx, ny, nz) => { this.fleck({ x, y, z, nx, ny, nz, feld: random() * 4 | 0, g: .25 + k * .5 }); if (k > .25) this.spritz(x, y + .1, z, 0, 1, 0, k * .4); ctx.audio?.play?.('thud', { pos: { x, y, z }, vol: .25 + k * .2, rate: 1.5 }); };
    ctx.bus.on('waffe:treffer', (e) => this._schuss(e)); for (const e of ['minigame:start', 'story:start']) ctx.bus.on(e, () => this.leeren()); ctx.bus.on('settings', ({ k }) => { if (k === 'blut' && !this.an) this.leeren(); });
  },
  get an() { return this.ctx.settings.blut !== false; },
  leeren() { this.flecken.leeren(); this.tropfen.leeren(); for (const t of this.teile) t.weg(); for (const w of this.wunden) delete w.f.eval; this.wunden.length = this.bald.length = this.pfuetzen.length = 0; this.rot = this.rotAb = 0; },

  // --- Spritzer und Flecken ---
  spritz(x, y, z, dx = 0, dy = 0, dz = 0, stark = 1) {
    if (!this.an) return; const l = hypot(dx, dy, dz) || 1, n = min(46, 5 + stark * 15 | 0), b = this.boden(x, z, y), v = 2.2 + stark * 1.5, fx = this.ctx.vehicles?.fx; dx /= l; dy /= l; dz /= l; this.stat.spritzer++;
    for (let i = 0; i < n; i++) { const k = random() < .22 ? -.45 : 1, q = v * rr(.35, 1.5) * k; this.tropfen.neu(x, y, z, dx * q + rr(-1, 1) * (1 + stark * .6), dy * q + rr(.4, 2.6) * (.7 + stark * .35), dz * q + rr(-1, 1) * (1 + stark * .6), rr(.012, .028) * (1 + stark * .25), b); }
    for (let i = 0; i < 2 + stark * 2; i++) fx?.puff?.({ x, y, z, vx: dx * rr(1, 3) + rr(-.8, .8), vy: dy * 2 + rr(0, 1.2), vz: dz * rr(1, 3) + rr(-.8, .8), life: rr(.22, .45), s0: .12, s1: rr(.4, .8) * (.7 + stark * .3), color: '#8c1013', a: .5, drag: 3, g: 3 });
  },
  fleck(o) { return this.an ? this.flecken.neu(o) : null; },
  _landet(p) { const y = this.boden(p.x, p.z, p.y + .5); if (abs(y - p.boden) > .7) return; if (random() < .38) { const w = this.ctx.world; if (w.waterDepth?.(p.x, p.z) > .1 && w.ground(p.x, p.z, y + .3, .5).kind === 'terrain') return; w.normal(p.x, p.z, N); this.flecken.neu({ x: p.x, y, z: p.z, nx: N.x, ny: N.y, nz: N.z, feld: random() * 4 | 0, g: p.r * rr(5, 11), dauer: rr(35, 60) }); } },
  lache(wo, lebt, g = 1.35) { if (this.an) this.bald.push({ wo, lebt, g, t: 0 }); },
  _lachen(dt) {
    for (let i = this.bald.length - 1; i >= 0; i--) { const b = this.bald[i], p = b.lebt() ? b.wo() : null; if (!p) { if ((b.t += dt) > 12 || !b.lebt()) this.bald.splice(i, 1); continue; } this.bald.splice(i, 1); const w = this.ctx.world; if (w.waterDepth?.(p.x, p.z) > .15 && w.ground(p.x, p.z, p.y + .5, .5).kind === 'terrain') continue; w.normal(p.x, p.z, N); const g = b.g * rr(.85, 1.2); this.pfuetzen.push({ x: p.x, y: p.y, z: p.z, g, t: 0, lebt: b.lebt }); this.flecken.neu({ x: p.x, y: this.boden(p.x, p.z, p.y + .2), z: p.z, nx: N.x, ny: N.y, nz: N.z, feld: 4 + (random() * 2 | 0), g, wuchs: 9, dauer: 40, bleibt: b.lebt }); }
    for (let i = this.pfuetzen.length - 1; i >= 0; i--) { const p = this.pfuetzen[i]; p.t += dt; if (p.t > 3 && !p.lebt()) this.pfuetzen.splice(i, 1); }
  },

  // --- Schüsse ---
  _schuss(e) {
    if (e.feuer /* Flammenwerfer: rußig, nicht blutig */ || e.art !== 'ped' && e.art !== 'polizist' && !(e.art === 'gegner' && e.gast?.person)) return; const P = this.ctx.player, p = P.vehicle?.pos ?? P.pos, dx = e.x - p.x, dy = e.y - p.y - 1.4, dz = e.z - p.z, d = hypot(dx, dy, dz) || 1; if (!this.an) return; this.spritz(e.x, e.y, e.z, dx, dy, dz, d < NAH ? 1.7 : 1); if (e.art === 'gegner') return;
    const q = e.ped, f = q.figur ?? q.p, lebt = q.leute ? () => !q.tot : () => !!q.tot && q.liegen === L, L = q.liegen, wo = q.leute ? () => q.liegt > 1 && { x: q.x + sin(q.h) * .75, y: q.y, z: q.z + cos(q.h) * .75 } : () => q.liegen.faellt > .9 && { x: q.mx, y: q.pos.y, z: q.mz }; this.lache(wo, lebt);
    if (d < NAH && random() < .5) { const h = (e.y - q.pos.y) / (q.groesse ?? 1.75), re = (e.x - q.pos.x) * cos(q.h) - (e.z - q.pos.z) * sin(q.h) > 0 ? 'R' : 'L'; this.ab(f, h > .84 ? 'kopf' : h > .5 ? 'arm' + re : 'bein' + re, A.set(dx, 0, dz).multiplyScalar(4 / d).setY(3.4), lebt); }
  },

  // --- Körperteile ---
  ab(f, was, vel, lebt) {
    if (!this.an || !f?.bones || f.gone || !GLIED[was]) return false; const alt = this.wunden.find((w) => w.f === f); if (alt?.was.includes(was)) return false; let t = this.teile.find((q) => q.t < 0); if (!t) { t = this.teile[this.ti]; this.ti = (this.ti + 1) % TEILE; const i = this.tropfen.stumpf.findIndex((s) => s.t === t); if (i >= 0) this.tropfen.stumpf.splice(i, 1); } t.ab(f, was); this.stat.teile++; const G = GLIED[was], ST = this.tropfen.stumpf;
    t.v.set(vel.x * rr(.75, 1.15) + rr(-2.4, 2.4), max(2.2, vel.y) * rr(.9, 1.35), vel.z * rr(.75, 1.15) + rr(-2.4, 2.4)); t.d.set(rr(-13, 13), rr(-8, 8), rr(-13, 13)); const w = alt ?? { f, was: [], lebt }; w.was.push(was);
    if (!alt) { this.wunden.push(w); const eva = Object.getPrototypeOf(f).eval; f.eval = function (dt) { eva.call(this, dt); for (const n of w.was) stauche(this.bones, this.body.bind, GLIED[n]); this.skeleton.boneTexture.needsUpdate = true; }; } stauche(f.bones, f.body.bind, G); f.skeleton.boneTexture.needsUpdate = true;
    ST.push({ f, r: G.stumpf * f.scale, wo: (o) => f.object3d.visible && !!gelenk(f, G.g, o) }, { t, r: G.stumpf * .85 * f.scale, wo: (o) => t.stumpf(o) }); if (ST.length > 24) ST.splice(0, 2); const s = gelenk(f, G.g, B); this.spritz(s.x, s.y, s.z, vel.x, 3, vel.z, 1.2); this.ctx.audio?.play?.('splash', { pos: { x: s.x, y: s.y, z: s.z }, vol: .3, rate: .62 }); return true;
  },
  /** wer weggeräumt ist, ist beim nächsten Auftauchen wieder heil */
  _heilen() { for (let i = this.wunden.length - 1; i >= 0; i--) { const w = this.wunden[i]; if (!w.f.gone && w.lebt()) continue; delete w.f.eval; this.wunden.splice(i, 1); const S = this.tropfen.stumpf; for (let k = S.length - 1; k >= 0; k--) if (S[k].f === w.f) S.splice(k, 1); } },

  // --- Fahrzeug ---
  /** Strahl auf das echte Blech; from, dir in Fahrzeugachsen (rechts, hoch, hinten). -> setzt A (Punkt), N (Normale) | false */
  _blech(v, x, y, z, dx, dy, dz) {
    const o = v.object3d, l = []; o.updateWorldMatrix(true, false); S.ray.origin.set(x, y, z).applyMatrix4(o.matrixWorld); S.ray.direction.set(dx, dy, dz).transformDirection(o.matrixWorld); S.far = 3;
    if (v.instanced && v.def?.build) { const g = autoform(v.type, v.def, 0), m = this.probe ??= new THREE.Mesh(g.solid, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); m.matrixWorld.copy(o.matrixWorld); for (const q of [g.solid, g.glass]) if (q) { m.geometry = q; m.raycast(S, l); } } else o.traverseVisible((q) => { if (q.isMesh && !q.isInstancedMesh && !q.isSkinnedMesh && !q.isBatchedMesh && q.geometry?.attributes?.position && q.material?.depthWrite !== false) THREE.Mesh.prototype.raycast.call(q, S, l); });
    let h = null; for (const q of l) if (q.face && (!h || q.distance < h.distance)) h = q; if (!h) return false; A.copy(h.point); N.copy(h.face.normal).transformDirection(h.object.matrixWorld); if (N.dot(S.ray.direction) > 0) N.negate(); return true;
  },
  /** seite: -1..1, wo an der Front es gekracht hat */
  haube(v, seite = 0) {
    if (!this.an || !v?.object3d || !v.dims || v.speed < 0) return; const { l, w, h } = v.dims, rad = v.kind === 'moto' || v.kind === 'bike'; this.stat.haube++;
    for (const [q, vorn, oben, g] of rad ? [[0, 1, .62, .2], [.12, 1, .5, .14]] : [[0, 0, .3, .52], [.3, 0, .55, .36], [-.32, 0, .75, .3], [.1, 1, .42, .42], [-.2, 1, .3, .3]]) { const x = max(-.46, min(.46, seite * .36 + q + rr(-.06, .06))) * w; if (vorn ? this._blech(v, x, h * oben, -l / 2 - 1.2, 0, 0, 1) : this._blech(v, x, h + .8, -l / 2 + oben * min(1.3, l * .3), 0, -1, 0)) this.flecken.neu({ x: A.x, y: A.y, z: A.z, nx: N.x, ny: N.y, nz: N.z, feld: random() * 4 | 0, g: g * rr(.8, 1.2), an: v.object3d, dauer: 100 }); }
  },
  reifen(v, erst = 0) { if (!this.an) return; this.rot = SPUR; this.rotAb = erst; },
  _fahren() {
    const v = this.ctx.player?.vehicle; if (!v?.dims || !v.wheelsOnGround) { this.radX = null; return; } if (!this.rot && !this.pfuetzen.length && !this.ctx.peds?.tote?.length) { this.radX = null; return; } const s = sin(v.heading), c = cos(v.heading), z = v.dims.l * .33, q = v.kind === 'moto' || v.kind === 'bike' ? 0 : v.dims.w * .4, x0 = v.pos.x + s * z, z0 = v.pos.z + c * z;
    if (this.radX == null || hypot(x0 - this.radX, z0 - this.radZ) > 6) { this.radX = x0; this.radZ = z0; } const weg = hypot(x0 - this.radX, z0 - this.radZ); if (weg < .8) return; const mx = (x0 + this.radX) / 2, mz = (z0 + this.radZ) / 2; A.set(x0 - this.radX, 0, z0 - this.radZ).normalize(); this.radX = x0; this.radZ = z0;
    for (const p of this.pfuetzen) if (abs(p.y - v.pos.y) < 1.2) for (const k of q ? [q, -q] : [0]) if (hypot(mx + c * k - p.x, mz - s * k - p.z) < p.g * .5) { this.rot = SPUR; this.rotAb = 0; }
    for (const p of this.ctx.peds?.tote ?? []) { if (p.liegen?.flug || abs(p.pos.y - v.pos.y) > 1.2 || hypot(p.mx - v.pos.x, p.mz - v.pos.z) > v.dims.l / 2 || abs((p.mx - v.pos.x) * c - (p.mz - v.pos.z) * s) > v.dims.w / 2 + .3) continue; const jetzt = this.ctx.time.now; if (jetzt - (this.matsch.get(p) ?? -9) < 1.5) continue; if (this.matsch.size > 30) this.matsch.clear(); this.matsch.set(p, jetzt); this.ctx.audio?.play?.('thud', { pos: v.pos, vol: .5, rate: .8 }); this.ctx.cam?.shake?.(.12); if (abs(v.speed) > 3) this.spritz(p.mx, p.pos.y + .15, p.mz, A.x, .6, A.z, .7); }
    if (!this.rot || !this.an) return; if (this.rotAb > 0) { this.rotAb -= weg; return; } const a = min(1, this.rot / SPUR + .1); this.rot = max(0, this.rot - weg); this.stat.spur++; this.ctx.world.normal(mx, mz, N); for (const k of q ? [q, -q] : [0]) { const x = mx + c * k, zz = mz - s * k; this.flecken.neu({ x, y: this.boden(x, zz, v.pos.y + .2), z: zz, nx: N.x, ny: N.y, nz: N.z, feld: 6, g: q ? .23 : .11, l: weg * 1.05, richtung: A, a: a * .9, dauer: 45 }); }
  },

  // --- Weihnachtsmarkt ---
  _markt(dt) { const M = this.ctx.weihnachtsmarkt, L = M?.an ? M.leute : null; if (this.panik && this.panik.L !== L) { this.panik.dispose(); this.panik = null; } if (!L?.A) return; if (!this.panik) { if (this.ctx.waffe?.an && !this.holt) { this.holt = true; PANIK().then((m) => { this.Panik = m.Panik; }, () => {}).finally(() => { this.holt = false; }); } if (this.Panik) this.panik = new this.Panik(this.ctx, L); return; } this.panik.update(dt); },

  // --- Ablauf ---
  update(dt) {
    const { world: w } = this.ctx; this._markt(dt); if (this.wunden.length) this._heilen(); if (!this.an) return; if (this.bald.length || this.pfuetzen.length) this._lachen(dt); this._fahren(); this.tropfen.update(dt, this.landet);
    for (const t of this.teile) { if (t.t < 0) continue; t.update(dt, w, this.boden, this.tupf); if (!t.ruht && t.t < 1.1 && (t.tropf -= dt) < 0) { t.tropf = .07; const p = t.g.position; this.tropfen.neu(p.x, p.y, p.z, t.v.x * .4 + rr(-.5, .5), t.v.y * .3, t.v.z * .4 + rr(-.5, .5), rr(.014, .03), this.boden(p.x, p.z, p.y)); } if (t.t > 75 && this.ctx.time.frame % 30 === 0) { const p = t.g.position, s = this.ctx.player.pos; if (hypot(p.x - s.x, p.z - s.z) > 60 || this.ctx.peds?.sicht?.(p.x, p.y + .2, p.z)) { t.weg(); const S = this.tropfen.stumpf, i = S.findIndex((q) => q.t === t); if (i >= 0) S.splice(i, 1); } } }
  },
  late(dt) { this.flecken.late(dt); this.tropfen.late(this.ctx.camera.position); },
};
