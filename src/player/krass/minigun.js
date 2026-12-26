// Dreschflegel: sechs Läufe, 30 Schuss je Sekunde. vor() lässt das Bündel anlaufen und gibt erst bei voller Drehzahl frei. Jeder zweite Schuss läuft durch waffe._treffer (Leute, Autos, Loch, Splitter), die übrigen sind Leuchtspur und Dreck.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Glut, rr, brenne, meins, schieb, RAUCH, FUNKE, BLITZ, SCHEIN } from './lib-glut.js';
import { ACHSE, REIF } from './minigun-bau.js';
const { min, max, hypot, sin, cos, random, PI } = Math, V = THREE.Vector3, NH = 120, AN = .5, AUS = 1.7, DREH = 27;
const A = new V(), B = new V(), C = new V(), D = new V(), M = new V(), R = new THREE.Quaternion(), X = new THREE.Matrix4(), S = new V(), E = new THREE.Euler();
const FARBE = { mauer: .62, boden: .42, holz: .4, metall: .5, schnee: 1, stoff: .5 };

export default class Minigun {
  constructor(ctx, w) {
    this.ctx = ctx; this.w = w; const G = this.G = new Glut(ctx, 'minigun', 260); G.vor = () => this._zeigen(); this.dreh = 0; this.winkel = 0; this.hitze = 0; this.seit = 9; this.n = 0; this.blitz = 0; this.rest = this.staub = this.tT = 0; this.H = Array.from({ length: NH }, () => ({ t: 0, p: new V(), v: new V(), q: new THREE.Quaternion(), w: new V() })); this.hi = 0; this.hLebt = false; this.offen = 0; this.ende = new V();
    ctx.audio?.preload?.(['minigun', 'minigun_lauf', 'minigun_an', 'minigun_aus', 'minigun_laden']); this._bau();
  }
  /** Hülsen in Form und Material der Pistolenhülsen, dazu die Glut auf den Läufen */
  _bau() {
    const b = this.w.bild; if (!b?.huelsen) return; const h = this.huelsen = new THREE.InstancedMesh(b.huelsen.geometry, b.huelsen.material, NH); h.name = 'krass:huelsen'; h.frustumCulled = false; h.castShadow = false; h.receiveShadow = true; h.raycast = () => {}; h.visible = false; h.instanceMatrix.setUsage(THREE.DynamicDrawUsage); X.makeScale(0, 0, 0); for (let i = 0; i < NH; i++) h.setMatrixAt(i, X); this.ctx.scene.add(h);
    const T = []; for (let i = 0; i < 6; i++) { const a = i * PI / 3 + PI / 2, g = new THREE.CylinderGeometry(.0109, .0098, .3, 12, 6, true).rotateX(-PI / 2).translate(cos(a) * REIF, ACHSE + sin(a) * REIF, -.452); g.deleteAttribute('uv'); g.deleteAttribute('normal'); const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let k = 0; k < p.count; k++) { const t = max(0, min(1, (-p.getZ(k) - .3) / .3)) ** 1.6; c[k * 3] = t; c[k * 3 + 1] = t * t * .32; c[k * 3 + 2] = t ** 4 * .08; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); T.push(g); }
    const m = this.glutMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); m.name = 'krass:laeufe'; this.glut = new THREE.Mesh(mergeGeometries(T), m); for (const g of T) g.dispose(); this.glut.name = 'krass:laeufe'; this.glut.castShadow = false; this.glut.raycast = () => {}; this.glut.visible = false; this.ctx.programme?.vorrat?.(this.glut); this.ctx.programme?.vorrat?.(h);
  }
  get aktiv() { return this.G.lebt || this.hLebt || this.hitze > 0 || this.dreh > 0; }

  schuss({ nach, richtung, H, p, v }) {
    const { ctx, w } = this; this.seit = 0; this.n++; this.blitz = .045; this.offen = min(3, this.offen + 1); this.ende.copy(nach); this.hitze = min(1, this.hitze + .0105); D.copy(richtung); this.treff = !(this.n & 1); this.funkt = !!H.art && H.stoff !== 'wasser'; if (w._schule(nach.x, nach.z)) return;
    if (this.treff) { w._treffer(H); if (H.art === 'auto' && H.v) this._auto(H.v, nach, richtung); } else if (H.art && H.stoff !== 'wasser' && H.stoff !== 'stoff') this._dreck(H, nach);
    if (v) { if (v.vel && !v.kinematic) { v.vel.x -= richtung.x * .035; v.vel.z -= richtung.z * .035; } }
  }
  _auto(v, p, d) {
    const { ctx } = this; if (!v.kinematic) schieb(ctx, v, d, .3, p); if (meins(ctx, v) || v.wrack || v.brennt > 0 || !Number.isFinite(v.health)) return; v.health = max(0, v.health - 5); if (v.health <= 0 && !brenne(ctx, v)) v.health = 1; if (random() < .4) ctx.vehicles?.fx?.debris?.(p.x, p.y, p.z, 2, '#3a3d40', 4); if (random() < .12) ctx.audio?.play?.('glass', { pos: p, vol: .35, rate: 1.3 });
  }
  /** Einschlag ohne Loch: Dreckfontäne und Funken */
  _dreck(H, p) {
    const { G } = this, h = FARBE[H.stoff] ?? .5, n = H.stoff === 'metall' ? 1 : 5; for (let i = 0; i < n; i++) { const v = rr(2.2, 7.5); G.neu({ art: RAUCH, x: p.x + H.nx * .05, y: p.y + H.ny * .05, z: p.z + H.nz * .05, vx: H.nx * v + rr(-.9, .9), vy: H.ny * v + rr(-.2, 1.4), vz: H.nz * v + rr(-.9, .9), zug: 3.4, g: 1.5, t: rr(.45, 1.1), g0: .2, g1: rr(.8, 2), a: .78, hell: h }); }
    if (H.stoff !== 'schnee' && H.stoff !== 'holz' && random() < .55) { const v = rr(26, 52), q = D.x * H.nx + D.y * H.ny + D.z * H.nz; G.neu({ art: FUNKE, x: p.x, y: p.y, z: p.z, vx: (D.x - 1.7 * q * H.nx + rr(-.55, .55)) * v, vy: Math.abs(D.y - 1.7 * q * H.ny + rr(-.1, .8)) * v, vz: (D.z - 1.7 * q * H.nz + rr(-.55, .55)) * v, g: 14, zug: .8, zieh: .05, t: rr(.35, .8), g0: .12, g1: .05, warm: random() < .4 ? .2 : 1 }); } // Querschläger, steigen glühend auf
    for (let i = 0; i < (H.stoff === 'metall' ? 9 : H.stoff === 'schnee' ? 1 : 4); i++) { const v = rr(3, 8); G.neu({ art: FUNKE, x: p.x, y: p.y, z: p.z, vx: H.nx * v + rr(-3, 3), vy: H.ny * v + rr(-1, 4), vz: H.nz * v + rr(-3, 3), g: 12, zieh: .035, t: rr(.18, .5), g0: .03, g1: .014, warm: .6 }); }
  }

  vor(dt, ab) {
    const { ctx, w } = this, p = ctx.player.pos, au = ctx.audio, P = ctx.player; this.seit += dt; this.dreh = ab ? min(1, this.dreh + dt / AN) : max(0, this.dreh - dt / AUS); const feuert = ab && this.seit < .12;
    if (ab && !this.dr) { this.dr = true; au?.play?.('minigun_an', { pos: p, vol: .9 }); } else if (!ab && this.dr) { this.dr = false; }
    if (this.dreh > 0 && !this.surr) this.surr = au?.play?.('minigun_lauf', { pos: p, vol: 0, rate: .4, loop: true }); if (this.surr) { if (this.dreh <= 0) { this.surr.stop?.(.1); this.surr = null; } else { this.surr.setPos?.(p); this.surr.setVolume?.(.9 * this.dreh ** .7); this.surr.setRate?.(.35 + .65 * this.dreh); } }
    if (feuert && !this.ton) this.ton = au?.play?.('minigun', { pos: p, vol: 1, loop: true }); if (this.ton) { this.ton.setPos?.(p); if (!feuert) { this.ton.stop?.(.04); this.ton = null; au?.play?.('minigun_aus', { pos: p, vol: 1 }); } }
    const z = w.bild?.modelle?.minigun?.schlitten; if (z) { this.winkel = (this.winkel + this.dreh ** 1.4 * DREH * dt) % (PI * 2); const a = this.winkel; z.rotation.z = a; z.position.x = ACHSE * sin(a); z.position.y = ACHSE * (1 - cos(a)); if (this.glut && this.glut.parent !== z) z.add(this.glut); }
    // der Rückstoß schiebt einen Schritt für Schritt nach hinten
    if (feuert && !P.vehicle && P.mode === 'foot' && P.grounded && !P.platform) { const R0 = hypot(D.x, D.z) || 1, s = (w.zielt ? .38 : .62) * dt, x = P.pos.x - D.x / R0 * s, y = P.pos.z - D.z / R0 * s, g = ctx.world.collideCircle(x, y, .34, P.pos.y, 1.7, .5); P.pos.x = g.x; P.pos.z = g.z; if ((this.staub -= dt) <= 0) { this.staub = .1; this.G.neu({ art: RAUCH, x: P.pos.x + rr(-.2, .2), y: P.pos.y + .06, z: P.pos.z + rr(-.2, .2), vx: -D.x * rr(.4, 1.4) + rr(-.3, .3), vy: rr(.1, .5), vz: -D.z * rr(.4, 1.4) + rr(-.3, .3), zug: 2, t: rr(.5, .9), g0: .1, g1: rr(.4, .75), a: .4, hell: ctx.edition?.winter ? .95 : .42 }); } }
    return this.dreh >= .97;
  }
  weg() { this._still(); this.dreh = 0; this.dr = false; this.seit = 9; }
  leer() { this.weg(); this.hitze = this.blitz = 0; this.G.leer(); for (const h of this.H) h.t = 0; this._huelsen(0); if (this.glut) this.glut.visible = false; }
  _still() { for (const n of ['ton', 'surr']) { this[n]?.stop?.(.06); this[n] = null; } }

  update(dt) {
    if (!(dt > 0)) return; this.G.schritt(dt); this.blitz = max(0, this.blitz - dt); if (this.hLebt) this._huelsen(dt); if (this.seit > .15) this.hitze = max(0, this.hitze - dt * .17); const g = this.glut; if (g) { const k = max(0, this.hitze - .12) / .88; g.visible = k > .01; if (g.visible) this.glutMat.color.setScalar(k ** 1.3 * 3.4); }
    const w = this.w; if (this.hitze > .22 && w.an && w.art.id === 'minigun' && w.bild) { const los = this.seit < .15; for (this.rest += dt * (los ? 5 : 26 * this.hitze); this.rest >= 1; this.rest--) { w.bild.muendung(M); const v = this.ctx.player.vel; this.G.neu({ art: RAUCH, x: M.x + rr(-.05, .05), y: M.y + rr(-.02, .04), z: M.z + rr(-.05, .05), vx: v.x * .6 + rr(-.1, .1), vy: rr(.35, .8), vz: v.z * .6 + rr(-.1, .1), auf: .6, zug: .6, wirbel: .5, t: rr(.9, 1.8), g0: .05, g1: rr(.25, .5), a: .34 * min(1, this.hitze * 1.4), hell: .3 }); } }
  }
  /** die Figur steht: Feuer, Spur und Hülsen an die echte Mündung */
  _zeigen() {
    const { G, w } = this, b = w.bild; if (!b || b.A?.id !== 'minigun') { this.offen = 0; return; } if (this.offen || this.blitz > 0) b.muendung(M); const m = b.gun.matrixWorld;
    if (this.offen) {
      const v = this.ctx.player.vehicle?.vel ?? this.ctx.player.vel, r = C.copy(this.ende).sub(M), l = r.length(); r.divideScalar(l || 1); for (let i = 0; i < this.offen; i++) { const dick = this.n % 3 === 0; if (l > 2.5) { const L = min(14, l * .55), sp = 260, q = l * i / 3 * .3; G.neu({ art: FUNKE, x: M.x + r.x * (.5 + L / 2 + q), y: M.y + r.y * (.5 + L / 2 + q), z: M.z + r.z * (.5 + L / 2 + q), vx: r.x * sp, vy: r.y * sp, vz: r.z * sp, zieh: L / sp, t: max(.018, (l - L) / sp), g0: dick ? .19 : .09, g1: dick ? .16 : .07, warm: dick ? .3 : 1, a: 1 }); } this._huelse(m, v); }
      if (random() < .5) G.neu({ art: RAUCH, x: M.x + r.x * .5, y: M.y + r.y * .5, z: M.z + r.z * .5, vx: r.x * rr(2, 5) + v.x, vy: rr(.2, .9), vz: r.z * rr(2, 5) + v.z, zug: 3, t: rr(.5, 1), g0: .2, g1: rr(.7, 1.3), a: .28, hell: .5 }); for (let i = 0; i < 2; i++) { const q = rr(6, 14); G.neu({ art: FUNKE, x: M.x, y: M.y, z: M.z, vx: r.x * q + rr(-2, 2), vy: r.y * q + rr(-1.5, 2), vz: r.z * q + rr(-2, 2), g: 6, zieh: .02, t: rr(.05, .14), g0: .014, g1: .008, warm: .5 }); } this.offen = 0; this.saat = random(); this.sinnt = rr(.8, 1.2);
    }
    if (this.blitz > 0) {
      const ich = b.ich ? .55 : 1, k = this.sinnt * ich, r = C.copy(this.ende).sub(M), n = r.length(); r.divideScalar(n || 1); const l = min(1.9 * k, n), s = this.saat, F = this.ctx.time.frame;
      G.setz(BLITZ, M.x + r.x * .14, M.y + r.y * .14, M.z + r.z * .14, 1.3 * k, 0, s, 1); G.setz(BLITZ, M.x + r.x * l * .42, M.y + r.y * l * .42, M.z + r.z * l * .42, .5 * k, 0, s * .7, 1, r.x * l, r.y * l, r.z * l); G.setz(BLITZ, M.x + r.x * .06, M.y + r.y * .06, M.z + r.z * .06, .6 * k, 0, 1 - s, 1); const p = this.ctx.player.pos; G.setz(SCHEIN, M.x + r.x * 1.2, p.y + .06, M.z + r.z * 1.2, 2.6, 0, 0, .3 * k, 0, 1, 0);
      // Leuchtspuren als stehende Kette zwischen Mündung und Einschlag: Bei 30 Schuss je Sekunde ist immer etwas unterwegs, egal wie viele Bilder der Rechner schafft
      if (n > 3) for (let i = 0; i < 4; i++) { const f = ((i + ((s * 7.3 + F * .31) % 1)) / 4), L = min(3.4, n * .2), q = min(n - L / 2, .8 + f * n), w = (1 - f) * .07 + .015, h = i * 2.1 + F; G.setz(FUNKE, M.x + r.x * q + cos(h) * w, M.y + r.y * q + sin(h) * w, M.z + r.z * q - cos(h) * w, (.07 + .016 * q) * (b.ich ? .7 : 1), 0, 0, 1, r.x * L, r.y * L, r.z * L, i & 1 ? 1 : .45); }
      if (this.funkt && n > 2.5) { const e = this.ende, z = .55 + min(.9, n * .022); G.setz(BLITZ, e.x - r.x * .12, e.y - r.y * .12, e.z - r.z * .12, z * this.sinnt, 0, s * .5 + .3, 1); }
    }
  }
  _huelse(m, v) {
    if (!this.huelsen) return; const h = this.H[this.hi]; this.hi = (this.hi + 1) % NH; const re = A.set(1, 0, 0).transformDirection(m), ho = B.set(0, 1, 0).transformDirection(m); h.p.set(...this.w.bild.M.auswurf).applyMatrix4(m); h.v.set(v.x, 0, v.z).addScaledVector(re, rr(1.5, 3)).addScaledVector(ho, rr(.2, 1.7)); h.v.x += rr(-.4, .4); h.v.z += rr(-.4, .4); h.q.setFromRotationMatrix(m); h.w.set(rr(-28, 28), rr(-20, 20), rr(-28, 28)); h.t = rr(7, 11); h.liegt = h.kl = false; if (this.bT === undefined || this.n % 4 === 0) { const g = this.ctx.player.vehicle ? this.ctx.world.ground(h.p.x, h.p.z, h.p.y, .3) : this.ctx.player.ground(h.p.x + re.x * .8, h.p.z + re.z * .8, h.p.y - .4); this.bT = g.y; } h.b = this.bT + .012 + (this.hi % 5) * .003; this.hLebt = true;
  }
  _huelsen(dt) {
    const N = this.huelsen; if (!N) return; let n = 0; for (let i = 0; i < NH; i++) { const h = this.H[i]; if (h.t <= 0) { if (dt === 0) N.setMatrixAt(i, X.makeScale(0, 0, 0)); continue; } h.t -= dt; n++; const k = h.t > 0 ? min(1, h.t * 1.5) * 2.8 : 0; if (h.liegt && k >= 2.8) continue; if (!h.liegt) { h.v.y -= 9.8 * dt; h.p.addScaledVector(h.v, dt); const w = h.w.length(); if (w > .01) h.q.premultiply(R.setFromAxisAngle(S.copy(h.w).divideScalar(w), w * dt)); if (h.p.y < h.b) { h.p.y = h.b; if (!h.kl) { h.kl = true; if (i % 5 === 0 && !this.ctx.edition?.winter) this.ctx.audio?.play?.('huelse', { pos: h.p, vol: .8 }); } if (h.v.y < -.6) { h.v.y *= -.38; h.v.x *= .6; h.v.z *= .6; h.w.multiplyScalar(.6); } else { h.liegt = true; h.q.setFromEuler(E.set(PI / 2, rr(0, 6.28), 0, 'YXZ')); } } } N.setMatrixAt(i, X.compose(h.p, h.q, S.setScalar(k))); }
    N.instanceMatrix.needsUpdate = true; this.hLebt = n > 0; N.visible = n > 0;
  }
}
