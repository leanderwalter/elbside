// Blitzableiter: ein Schlag, der vom ersten Ziel auf bis zu fünf weitere Leute oder Autos im Umkreis von 9 m springt. Leute zucken, man sieht kurz ihr Gerippe, dann fliegen sie mit Haaren zu Berge um. Autos machen einen Satz und gehen aus, Laternen flackern.
// Bilder: lib-strom-bild.js, Leute in der Luft: lib-schwerelos.js. Das Bild hellt sich nur am Rand und höchstens zweimal je Sekunde auf (kein Stroboskop).
import * as THREE from 'three';
import { Schwerelos } from './lib-schwerelos.js';
import { Blitze, Frisuren } from './lib-strom-bild.js';
import { gelenk } from '../../life/blut-bild.js';
import { kopf } from '../../world/furniture-lights.js';
const { sin, cos, hypot, min, max, random, PI, abs, acos } = Math, V = THREE.Vector3, rr = (a, b) => a + random() * (b - a), klemm = (v, a, b) => v < a ? a : v > b ? b : v, aus = (l) => l[random() * l.length | 0];
const SPRUNG = 9, KETTE = 5, HOP = .075, HALT = .46, AUS = 6.5, O = new V(), P = new V(), Q = new V(), W = new V(), A = new V(), RUSS = [.05, .045, .045], RAUCH = [.32, .32, .34], FUNKEN = [2.4, 3.6, 7];
const KALT = ['Springt nicht an. Springt einfach nicht an!', 'War das jetzt der TÜV?', 'Das Radio spielt nur noch Knistern.', 'Eben ging er noch!', 'Ich riech was. Das bin ich.', 'Wer hat hier den Stecker gezogen?', 'Hallo, Pannendienst? Ja, Blitz. Ja, innen.'];
/** Spitzen der drei Fangstangen und der Ring dahinter, in Metern der Waffe (blitz-bau.js) */
const SPITZE = [PI / 2, PI / 2 + PI * 2 / 3, PI / 2 - PI * 2 / 3].map((a) => new V(cos(a) * .02, .066 + sin(a) * .02, -.592)), BUG = [PI / 2, PI / 2 + PI * 2 / 3, PI / 2 - PI * 2 / 3].map((a) => new V(cos(a) * .058, .066 + sin(a) * .058, -.5));

export default class Blitzableiter {
  constructor(ctx, waffe) {
    this.ctx = ctx; this.w = waffe; this.S = new Schwerelos(ctx, waffe); this.B = new Blitze(ctx); this.F = waffe.bild ? new Frisuren(ctx, waffe.bild.mat) : null; this.reihe = []; this.opfer = []; this.autos = []; this.lampen = []; this.qualm = []; this.zeit = 0; this.hellT = -9; this.heiss = 0; this.da = 0; this.ton = null; this.rand = 0;
    this.B.vor = () => this._knistern(); ctx.audio?.preload?.(['blitz', 'blitz_sprung', 'blitz_knistern', 'blitz_aus', 'blitz_laden']); ctx.bus.on('photo:on', () => this._still());
  }
  get aktiv() { return this.da > 0 || this.reihe.length > 0 || this.opfer.length > 0 || this.autos.length > 0 || this.lampen.length > 0 || this.qualm.length > 0 || this.rand > 0 || this.B.lebt || !!this.F?.lebt; }
  vor() { this.da = 2; return true; }
  weg() { this.da = 0; this.B.dauernd = false; this._still(); }
  leer() { this.weg(); this.reihe.length = this.qualm.length = 0; for (const o of this.opfer.splice(0)) if (o.D.da()) this.S.los(o.D); for (const a of this.autos.splice(0)) this._an(a); for (const l of this.lampen.splice(0)) this._lampe(l, true); this.B.leer(); this.F?.leer(); this.rand = 0; this.ctx.ui?.vignette?.('blitz', null); }
  _still() { this.ton?.stop?.(.1); this.ton = null; }

  // --- Schuss ---
  schuss({ von, nach, richtung, H, A: art }) {
    const { w } = this, B = this.B, M = (o) => w.bild ? w.bild.muendung(o) : o.copy(von); this.heiss = 1; M(A); this.von = this.von ?? new V(); this.von.copy(von);
    if (w._schule(nach.x, nach.z)) { Q.copy(von).addScaledVector(richtung, 2.4); Q.y += 1.6; B.strahl(A, Q, { dick: .05, aeste: 3, dauer: .12, nach: .25, von: M }); return; } // rund um die Schule verpufft er
    if (H.figur) w._duck(H.figur); let z = null; const pp = this.ctx.player.vehicle?.pos ?? this.ctx.player.pos; if (H.art === 'ped') z = { art: 'ped', q: H.ped }; else if (H.art === 'auto' && this._auto(H.v)) z = { art: 'auto', q: H.v }; else z = this._nahe(von, richtung, art.weit, H.t);
    if (H.t > art.weit && !z) { P.copy(von).addScaledVector(richtung, rr(24, 32)); } else if (z) this._ort(z, P); else P.copy(nach); const gut = z || H.t <= art.weit;
    B.strahl(A, P, { dick: .2, aeste: 8, dauer: .24, nach: .5, von: M, an: z ? (o) => this._ort(z, o) : null }); B.strahl(A, P, { dick: .07, aeste: 3, dauer: .16, nach: .28, von: M, an: z ? (o) => this._ort(z, o) : null }); B.glanz(A.x, A.y, A.z, .7, .14, 1, M); this._hell();
    const schon = new Set(z ? [z.q] : []); if (z) this._schlag(z, von, 0); else if (gut) { this._einschlag(P, H); if (H.art === 'tier') { w._tier(H, { x: nach.x, y: nach.y, z: nach.z }); this.ctx.bus.emit('waffe:treffer', { art: 'tier', x: nach.x, y: nach.y, z: nach.z }); } } if (!gut) return;
    this.reihe.push({ t: HOP, x: P.x, y: P.y, z: P.z, von: z, n: 0, schon, r: z ? SPRUNG : 4.5 }); if (this.reihe.length > 4) this.reihe.shift(); this._laternen(P, pp);
  }
  /** schlägt es daneben, aber jemand steht fast in der Bildmitte: Der Blitz sucht sich den kürzesten Weg */
  _nahe(von, d, weit, bis) {
    let best = null, wert = .1; const pr = (art, q, x, y, z, g) => { const dx = x - von.x, dy = y - von.y, dz = z - von.z, l = hypot(dx, dy, dz); if (l > min(weit, bis + 5) || l < .6) return; const a = acos(klemm((dx * d.x + dy * d.y + dz * d.z) / l, -1, 1)) - g / l; if (a < wert && !this.w._schule(x, z) && this._frei(von.x, von.y, von.z, x, y, z)) { wert = a; best = { art, q }; } };
    for (const q of this.w._ziele()) if (q.pos && abs(q.pos.x - von.x) < weit && abs(q.pos.z - von.z) < weit && this.w._trifft(q)) pr('ped', q, q.pos.x, q.pos.y + 1.1, q.pos.z, .3); for (const v of this.ctx.vehicles?.list ?? []) if (v.dims && abs(v.pos.x - von.x) < weit && abs(v.pos.z - von.z) < weit && this._auto(v)) pr('auto', v, v.pos.x, v.pos.y + v.dims.h * .6, v.pos.z, v.dims.w * .5); return best;
  }
  _auto(v) { return !!v && !v.removed && !v.gast && !v.coup && v.solid !== false && v.mass > 0 && v !== this.ctx.player.vehicle && !['boat', 'plane', 'heli'].includes(v.kind) && !this.w._schule(v.pos.x, v.pos.z) && this.ctx.traffic?.riding?.car?.v !== v; }
  _ort(z, o) { const q = z.q; if (z.art === 'auto') return o.set(q.pos.x, q.pos.y + q.dims.h * .72, q.pos.z); const F = z.D?.F; return F ? o.set(F.x, F.y + .15, F.z) : o.set(q.pos.x, q.pos.y + 1.15, q.pos.z); }
  _frei(x, y, z, u, v, w) { Q.set(u - x, v - y, w - z); const L = Q.length(); if (L < .8) return true; Q.divideScalar(L); W.set(x, y, z); let o = 0; for (let i = 0; i < 3; i++) { const h = this.ctx.world.raycast(W, Q, L - o - .5); if (!h || h.kind === 'furniture') return true; if (h.kind !== 'vehicle') return false; o += h.dist + 2.5; if (o > L - .6) return true; W.addScaledVector(Q, h.dist + 2.5); } return true; }

  /** weiterspringen: vom letzten Treffer zum nächsten, den es noch nicht erwischt hat */
  _springen(R) {
    if (R.von) { this._ort(R.von, O); R.x = O.x; R.y = O.y; R.z = O.z; } else O.set(R.x, R.y + .3, R.z); let best = null, wert = R.r; const pr = (art, q, x, y, z, bonus) => { if (R.schon.has(q)) return; const l = hypot(x - O.x, y - O.y, z - O.z); if (l - bonus < wert && !this.w._schule(x, z) && this._frei(O.x, O.y, O.z, x, y, z)) { wert = l - bonus; best = { art, q }; } };
    for (const q of this.w._ziele()) if (q.pos && abs(q.pos.x - O.x) < SPRUNG && abs(q.pos.z - O.z) < SPRUNG && !R.schon.has(q) && this.w._trifft(q)) pr('ped', q, q.pos.x, q.pos.y + 1.1, q.pos.z, 0); for (const v of this.ctx.vehicles?.list ?? []) if (v.dims && !R.schon.has(v) && abs(v.pos.x - O.x) < 12 && abs(v.pos.z - O.z) < 12 && this._auto(v)) pr('auto', v, v.pos.x, v.pos.y + v.dims.h * .7, v.pos.z, v.dims.l * .3);
    if (!best) return false; R.schon.add(best.q); R.n++; const von = R.von, a = this._ort(best, P); this.B.strahl(O, a, { dick: .13, aeste: 4, dauer: .2, nach: .42, von: von ? (o) => this._ort(von, o) : null, an: (o) => this._ort(best, o) }); if (hypot(a.x - O.x, a.z - O.z) > 2.5) this.B.strahl(O, a, { dick: .05, aeste: 2, dauer: .13, nach: .25 }); this.ctx.audio?.play?.('blitz_sprung', { pos: { x: a.x, y: a.y, z: a.z }, vol: 1 - R.n * .08, rate: .9 + R.n * .08 }); this._schlag(best, O.clone(), R.n); R.von = best; R.r = SPRUNG; return R.n < KETTE;
  }
  _schlag(z, von, n) {
    const { ctx, w } = this, q = z.q; this._ort(z, P); const x = P.x, y = P.y, zz = P.z, dx = x - von.x, dz = zz - von.z, l = hypot(dx, dz) || 1; this.B.glanz(x, y, zz, z.art === 'auto' ? 1.7 : 1.15, .2); const g = ctx.world.ground(x, zz, y, .5).y; this.B.boden(x, g + .06, zz, z.art === 'auto' ? 5.5 : 3.6, .75); this._funken(x, y, zz, 9); w.treffT = .22;
    if (z.art === 'auto') return this._strom(q, x, y, zz); if (q.gast) return void q.gast.getroffen?.({ x: dx / l, y: .3, z: dz / l }, { x, y, z: zz });
    const D = this.S.nimm('ped', q, dx / l, dz / l); if (!D) return; z.D = D; const L = q.liegen, gilt = D.polizist ? () => !q.tot : () => !!q.tot && q.liegen === L, fig = D.fig; if (D.polizist) q.p.play?.('fall', { once: false, speed: 3.4 }); else q.figur.play?.('fall', { once: false, speed: 3.4 }); this.opfer.push({ D, t: 0, dx: dx / l, dz: dz / l, y: D.p.y, fig, gilt }); if (this.opfer.length > 8) this.S.los(this.opfer.shift().D);
    if (n < 4) this.B.knochen(fig, HALT, () => D.da() && fig.object3d?.visible !== false); this.F?.setz(fig, gilt); this.qualm.push({ fig, gilt, t: 0, d: rr(4.5, 6), n: 0 }); if (this.qualm.length > 10) this.qualm.shift(); ctx.bus.emit('waffe:treffer', { art: q.polizist ? 'polizist' : 'ped', ped: q, x, y, z: zz, feuer: true });
  }
  /** Autos: Satz nach oben, Licht flackert, Motor aus. Das eigene erholt sich ohne Kratzer */
  _strom(v, x, y, z) {
    const { ctx, w } = this, c = ctx.traffic?.carOf?.(v), k = min(1, 1500 / v.mass), alt = this.autos.find((a) => a.v === v); w.flug.stoss(v, rr(-.3, .3) * k, 2.3 * k, rr(-.3, .3) * k, v.pos.x + rr(-.5, .5) * v.dims.w, v.pos.y + .5, v.pos.z + rr(-.5, .5) * v.dims.w); if (c) { c.stun = max(c.stun ?? 0, AUS); c.panic = 0; if (c.kind !== 'bus' && c.kind !== 'polizei' && random() < .75) ctx.traffic.rede?.(c, aus(KALT), 3); } if (alt) alt.t = 0; else if (!v.wrack) { this.autos.push({ v, c, t: 0, mode: v.lightMode, n: 0, q: 0, dampf: 0 }); if (this.autos.length > 8) this._an(this.autos.shift()); }
    ctx.audio?.play?.('blitz_aus', { pos: { x, y, z }, vol: .9 }); ctx.bus.emit('waffe:treffer', { art: 'auto', v, x, y, z }); if (!this.S.eigen(v) && !v.wrack && (v.health = max(0, v.health - 30)) <= 0 && ['car', 'truck', 'bus'].includes(v.kind) && !(v.brennt > 0) && !ctx.vehicles.feuer?._ruhe?.()) ctx.vehicles.feuer?.zuende?.(v);
  }
  _an({ v, mode }) { if (!v.removed && !v.wrack) v.lightMode = mode; }
  _einschlag(p, H) { this.B.glanz(p.x, p.y, p.z, 1.5, .22); const g = this.ctx.world.ground(p.x, p.z, p.y, .5).y; if (p.y - g < 3) this.B.boden(p.x, g + .06, p.z, H.stoff === 'wasser' ? 9 : 4.5, .8); this._funken(p.x, p.y, p.z, 20); if (H.stoff === 'wasser') { this.ctx.player.fx?.splash?.(p.x, p.y, p.z, 1); this.ctx.audio?.play?.('splash', { pos: { x: p.x, y: p.y, z: p.z }, vol: .7 }); } else this._puff(p.x, p.y, p.z, 6, RAUCH, .3); this.ctx.audio?.play?.('blitz_sprung', { pos: { x: p.x, y: p.y, z: p.z }, vol: .9, rate: .8 }); }

  _hell() { if (this.zeit - this.hellT < .6) return; this.hellT = this.zeit; this.rand = 1; }
  _funken(x, y, z, n) { const R = this.w.bild?.teile; if (!R) return; for (let i = 0; i < n; i++) { const a = random() * PI * 2, v = rr(2, 7.5); R.neu({ x, y, z, vx: cos(a) * v, vy: rr(.5, 6), vz: sin(a) * v, g: 13, zug: .6, t: rr(.25, .7), gr: .014, zieh: .035, bild: 1, glut: 1, f: FUNKEN, boden: y - 1.6 }); } R.netz.visible = true; }
  _puff(x, y, z, n, f, a, gr = .16) { const R = this.w.bild?.teile; if (!R) return; for (let i = 0; i < n; i++) R.neu({ x: x + rr(-.1, .1), y, z: z + rr(-.1, .1), vx: rr(-.3, .3), vy: rr(.5, 1.3), vz: rr(-.3, .3), g: -.5, zug: 1, t: rr(.8, 1.6), gr: gr * rr(.7, 1.3), w: .1 + gr * .8, a, f, vd: rr(-1, 1) }); R.netz.visible = true; }

  // --- Laternen ---
  _laternen(p) {
    const F = this.ctx.furniture; if (!F?.licht?.schalte || !F.zellen) return; const l = []; for (const Z of F.zellen.values()) { if (abs(Z.x - p.x) > 90 || abs(Z.z - p.z) > 90) continue; for (const L of Z.lampen ?? []) { if (L.aus || L.schief || L.t === 'girlande' || this.lampen.some((q) => q.L === L)) continue; const d = hypot(L.x - p.x, L.z - p.z); if (d < 17) l.push({ L, d }); } } l.sort((a, b) => a.d - b.d);
    l.slice(0, 5).forEach(({ L, d }, i) => { if (this.lampen.length >= 8) return; const o = kopf(L, {}); this.lampen.push({ L, t: -.05 - i * .06, plan: [0, rr(.09, .16), rr(.3, .42), rr(.5, .62), rr(.95, 1.15), rr(1.25, 1.5)], i: 0, an: true, o }); if (i < 2 && d < 10) this.B.strahl(p, W.set(o.x, o.y, o.z), { dick: .06, aeste: 4, dauer: .16, nach: .35 }); });
  }
  /** Laterne aus und wieder an, ohne ihren Lichtkreis abzugeben: der wird nur dunkel */
  _lampe(q, an) {
    if (q.an === an) return; q.an = an; const F = this.ctx.furniture, l = F.licht, { L } = q, k = L.k; if (!an && L.aus) return; L.k = -1; l.schalte(L, an); L.k = k; F.nahLampen = null; if (!(k >= 0) || !l.dat) return; const n = l.Q * l.Q; if (!an) q.st = l.dat.getZ(k * n); for (let e = k * n; e < (k + 1) * n; e++) l.dat.setZ(e, an ? q.st : 0); l._neu(k);
  }

  // --- Lauf der Dinge ---
  update(dt) {
    if (!(dt > 0)) return; const { ctx, B } = this; this.zeit += dt; this.da = max(0, this.da - 1); this.heiss = max(0, this.heiss - dt * 1.3); const hand = this.da > 0 && this.w.bild?.A?.id === 'blitz' && this.w.bild.s.z > .5 && !this.w.laedt; B.dauernd = hand; this.hand = hand;
    if (hand && !this.ton) this.ton = ctx.audio?.play?.('blitz_knistern', { pos: ctx.player.pos, vol: .7, loop: true }) ?? null; else if (!hand) this._still(); if (this.ton) { this.ton.setPos?.(ctx.player.pos); this.ton.setVolume?.(.6 + this.heiss * .4); }
    for (let i = this.reihe.length - 1; i >= 0; i--) { const R = this.reihe[i]; R.t -= dt; if (R.t <= 0) { R.t += HOP; if (!this._springen(R)) this.reihe.splice(i, 1); } }
    for (let i = this.opfer.length - 1; i >= 0; i--) { const o = this.opfer[i], D = o.D; if (!D.da()) { this.opfer.splice(i, 1); continue; } o.t += dt; this.S.mess(D);
      if (o.t < HALT) { this.S.halte(D); const z = 1 - o.t / HALT, w = this.zeit; this.S.setze(D, sin(w * 71) * 1.1 * z, (o.y + .42 + sin(w * 53) * .05 - D.p.y) * 9, cos(w * 63) * 1.1 * z, dt); this.S.taumel(D, sin(w * 47) * 5, sin(w * 39) * 7, cos(w * 43) * 5, .6); const q = D.F.q; W.set(0, 1, 0).applyQuaternion(q); W.set(W.z, 0, -W.x).multiplyScalar(-9 * dt); q.premultiply(QE.set(W.x, W.y, W.z, 1).normalize()); }
      else { this.S.los(D); this.S.setze(D, o.dx * rr(3.6, 5), rr(3.4, 4.6), o.dz * rr(3.6, 5), 0); this.S.taumel(D, o.dz * 7, rr(-3, 3), -o.dx * 7, 1); this._funken(D.p.x, D.p.y, D.p.z, 8); this._puff(D.p.x, D.p.y + .3, D.p.z, 6, RUSS, .5, .22); this.opfer.splice(i, 1); } }
    for (let i = this.qualm.length - 1; i >= 0; i--) { const q = this.qualm[i]; q.t += dt; if (q.t > q.d || !q.gilt()) { this.qualm.splice(i, 1); continue; } if ((q.n -= dt) <= 0) { q.n = .08 + q.t * .035; const c = ctx.camera.position; if (q.fig.bones && q.fig.object3d?.visible !== false) { gelenk(q.fig, 4, W); if (hypot(W.x - c.x, W.z - c.z) < 60) this._puff(W.x, W.y + .12, W.z, this.qualm.length > 5 ? 1 : 2, q.t < 2.5 ? RUSS : RAUCH, .85 * (1 - q.t / q.d) + .15, .3); } } }
    for (let i = this.autos.length - 1; i >= 0; i--) { const a = this.autos[i], v = a.v; a.t += dt; if (v.removed || v.wrack) { this.autos.splice(i, 1); continue; } if (a.t > AUS) { this._an(a); this.autos.splice(i, 1); continue; } if (a.c) a.c.stun = max(a.c.stun ?? 0, .5); if (a.t < .75) { if ((a.q -= dt) <= 0) { a.q = rr(.09, .2); v.lightMode = v.lightMode === 'on' ? 'off' : 'on'; } } else v.lightMode = 'off';
      if ((a.dampf -= dt) <= 0) { a.dampf = .11 + a.t * .035; const s = sin(v.heading), c = cos(v.heading), h = v.dims.l * .36; this._puff(v.pos.x - s * h, v.pos.y + v.dims.h * .62, v.pos.z - c * h, 2, a.t < 3 ? RUSS : RAUCH, .85 * (1 - a.t / AUS) + .15, .75); } }
    for (let i = this.lampen.length - 1; i >= 0; i--) { const q = this.lampen[i]; q.t += dt; while (q.i < q.plan.length && q.t > q.plan[q.i]) { this._lampe(q, q.i % 2 === 1); if (q.i === 0) this._funken(q.o.x, q.o.y, q.o.z, 6); q.i++; } if (q.i >= q.plan.length) { this._lampe(q, true); this.lampen.splice(i, 1); } }
    if (this.rand > 0) { this.rand = max(0, this.rand - dt * 5.5); ctx.ui?.vignette?.('blitz', this.rand > 0 ? { color: '#a9ccff', strength: .42 * this.rand } : null); } B.update(dt); this.F?.update(dt);
  }

  /** kurz vor dem Zeichnen: Funken zwischen den Fangstangen, Kriechströme auf getroffenen Autos und Leuten */
  _knistern() {
    const { B, zeit: t } = this, bild = this.w.bild; if (this.hand && bild?.gun.visible) { const M = bild.gun.matrixWorld, an = sin(t * 7.3) + sin(t * 11.9) + this.heiss * 3; for (let i = 0; i < 3; i++) { if (an + sin(t * 17 + i * 2.1) < .55 && !(i === 0 && this.heiss > .2)) continue; const j = (i + 1 + (t * 5 | 0) % 2) % 3; O.copy(SPITZE[i]).applyMatrix4(M); P.copy((t * 3 | 0) % 3 === i ? BUG[j] : SPITZE[j]).applyMatrix4(M); B.kurz(O, P, .0032 + this.heiss * .003); } O.set(0, .066, -.585).applyMatrix4(M); B._setz(O.x, O.y, O.z, .07 + .02 * sin(t * 31) + this.heiss * .12, 0, 0, 0, 1, .38 + this.heiss * .5, .1, .3, 1); }
    for (const a of this.autos) { if (a.t > 1.1) continue; const v = a.v, s = sin(v.heading), c = cos(v.heading), { w, l, h } = v.dims, pt = (o) => { const x = rr(-.5, .5) * w, z = rr(-.45, .45) * l; return o.set(v.pos.x + x * c + z * s, v.pos.y + h * (abs(z) < l * .25 ? 1.02 : .68), v.pos.z - x * s + z * c); }; const n = a.t < .5 ? 3 : 1; for (let i = 0; i < n; i++) { pt(O); P.copy(O).add(W.set(rr(-.8, .8), rr(-.1, .5), rr(-.8, .8))); B.kurz(O, P, .012); } }
    for (const o of this.opfer) { const F = o.D.F; for (let i = 0; i < 2; i++) { O.set(F.x + rr(-.3, .3), F.y + rr(-.8, .8), F.z + rr(-.3, .3)); P.copy(O).add(W.set(rr(-.5, .5), rr(-.4, .5), rr(-.5, .5))); B.kurz(O, P, .01); } }
  }
}
const QE = new THREE.Quaternion();
