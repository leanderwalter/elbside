// Grillmeister: Flammenwerfer. Der Strahl besteht aus Feuerwolken, die fliegen, abprallen und als Rauch enden (lib-glut.js); getroffen wird, wo die heißen Kerne durchkommen, also mit derselben Flugzeit und um dieselbe Ecke wie das Bild.
//   Kerne    20 je Sekunde, höchstens 26 zugleich: heizen Leute, Autos und Möbel auf, wo sie landen, brennt eine Pfütze
//   Pfützen  höchstens 14, brennen gut fünf Sekunden (im Schnee kürzer, dafür dampft es), danach bleibt ein Rußfleck
//   Brenner  Leute mit qualmender Jacke: rennen kurz, fallen dann rußig um. Wer nicht zu treffen ist (waffe._trifft), wird nie heiß
import * as THREE from 'three';
import { Glut, rr, aus, brenne, meins, schieb, RAUCH, FEUER, ZUNGE, FUNKE, BRAND, SCHEIN, STRAHL } from './lib-glut.js';
import { ZUENDER } from './flammen-bau.js';
const { min, max, hypot, abs, sqrt, exp, sin, cos, random, PI } = Math, V = THREE.Vector3, NK = 26, NP = 14, NR = 26, NB = 12, GROSS = 1.14;
const A = new V(), B = new V(), C = new V(), D = new V(), M = new V(), Z = new V();
const HEISS = ['Heiß, heiß, heiß!', 'Ich wollte medium!', 'Das war meine gute Jacke!', 'Ich bin doch kein Nackensteak!', 'Wer grillt denn im Stehen?!', 'Löschen! Bitte mit Bier!'], EIGEN = ['Dein Auto. Dein Lack. Deine Entscheidung.', 'Der eigene Wagen brennt nicht. Der ist nur beleidigt.'], NASS = ['Zisch. Die Elbe gewinnt.', 'Fisch ist jetzt gedünstet.'];

export default class Flammen {
  constructor(ctx, w) {
    this.ctx = ctx; this.w = w; const G = this.G = new Glut(ctx, 'flammen', [300, 390, 460][ctx.quality] ?? 390); G.vor = () => this._zeigen(); this.menge = [.62, .85, 1][ctx.quality] ?? .85;
    this.K = Array.from({ length: NK }, () => ({ t: 0 })); this.P = Array.from({ length: NP }, () => ({ t: 0 })); this.R = Array.from({ length: NR }, () => ({ t: 0 })); this.ki = this.ri = 0; this.B = []; this.russig = []; this.autos = new Map(); this.auf = 0; this.seit = 9; this.kraft = 0; this.rest = this.restR = 0; this.hand = -9; this.nT = this.sT = this.mT = this.tT = this.wT = 0; this.von = new V(); this.ri3 = new V(0, 0, -1); this.wand = null; this.boden = [0, 0, 0]; this.weit = 13; this.dampfT = 0;
    ctx.bus.on('pause', (v) => { if (v !== false) this._still(); }); ctx.audio?.preload?.(['flammen', 'flammen_an', 'flammen_aus', 'flammen_pilot', 'flammen_laden', 'flammen_zisch']);
  }
  get aktiv() { return this.G.lebt || this.kraft > 0 || this.B.length > 0 || this.autos.size > 0 || this.russig.length > 0 || this.P.some((p) => p.t > 0) || this.R.some((r) => r.t > 0) || this.K.some((k) => k.t > 0); }

  // --- von waffe.js ---
  schuss({ nach, richtung, H, p, v }) {
    const { ctx, w } = this; w.bild?.muendung?.(M); if (this.seit > .3) { ctx.audio?.play?.('flammen_an', { pos: p, vol: 1 }); this.kraft = max(this.kraft, .25); } this.seit = 0; const l = M.distanceTo(nach); if (l < 1.4) { A.set(p.x, p.y + (v ? 1.35 : 1.42), p.z); D.copy(richtung); if (l < .7) M.copy(A).addScaledVector(D, .4); } else D.copy(nach).sub(M).normalize(); // dicht vor der Wand zählt die Richtung ab Schulter
    this.von.copy(M); this.ri3.copy(D); const t = min(13, l); this.weit = t; this.wand = H.art && H.art !== 'tier' && H.art !== 'ped' && H.stoff !== 'wasser' && l < 14 ? { x: nach.x, y: nach.y, z: nach.z, nx: H.nx, ny: H.ny, nz: H.nz } : null;
    for (let i = 0; i < 3; i++) { const s = t * (i + .6) / 2.6; this.boden[i] = this._grund(M.x + D.x * s, M.z + D.z * s, M.y + D.y * s + .6); } if (H.art === 'tier') w._tier(H, { x: nach.x, y: nach.y, z: nach.z });
    const k = this.K[this.ki], s = this._schwung(v, C); this.ki = (this.ki + 1) % NK; Object.assign(k, { t: .95, x: M.x, y: M.y, z: M.z, vx: D.x * 19 + s.x, vy: D.y * 19 + .6 + s.y, vz: D.z * 19 + s.z, wand: this.wand, stoff: H.stoff, art: H.art, an: false, boden: this.boden, d: 0, q: null, v: null });
  }
  vor(dt, ab) {
    const { ctx, w } = this; this.hand = ctx.time.frame; this.seit += dt; const an = ab && this.seit < .16; this.kraft = an ? min(1, this.kraft + dt * 7) : max(0, this.kraft - dt * 9); const p = ctx.player.pos, au = ctx.audio;
    if (!this.pilot) this.pilot = au?.play?.('flammen_pilot', { pos: p, vol: .5, loop: true }); this.pilot?.setPos?.(p);
    if (an && !this.ton) this.ton = au?.play?.('flammen', { pos: p, vol: 1, loop: true }); if (this.ton) { this.ton.setPos?.(p); if (this.seit > .16) { this.ton.stop?.(.12); this.ton = null; au?.play?.('flammen_aus', { pos: p, vol: .9 }); } }
    if (this.kraft > .02 && this.seit < .2) this._strahl(dt); return true;
  }
  weg() { this._still(); this.kraft = 0; this.seit = 9; this.hand = -9; }
  leer() { this.weg(); this.G.leer(); for (const l of [this.K, this.P, this.R]) for (const q of l) q.t = 0; this.B.length = 0; this.autos.clear(); this._sauber(true); }
  _still() { for (const n of ['ton', 'pilot', 'knistern']) { this[n]?.stop?.(.08); this[n] = null; } }
  _schwung(v, o) { const q = v?.vel ?? this.ctx.player.vel; return o.set(q?.x ?? 0, 0, q?.z ?? 0); }
  _grund(x, z, y) { const { world: w, roads } = this.ctx, g = w.ground(x, z, y, .3); let h = g.y; if (g.kind === 'terrain') { const r = roads?.height?.(x, z); if (r > 0 && r < .5) h += r; const l = w.waterLevel(x, z); if (l != null && l > h) h = l; } return h; }
  _schnee(x, z) { const { edition, roads, world: w } = this.ctx; if (!edition?.winter) return false; const r = roads?.height?.(x, z); return !(r > 0 && r < .5) && !(w.waterDepth?.(x, z) > .05); }

  // --- Strahl ---
  _strahl(dt) {
    const { G } = this, k = this.kraft, s = this._schwung(this.ctx.player.vehicle, C), d = this.ri3, q = B.set(d.z, 0, -d.x).normalize(), t = this.weit; this.w.bild?.muendung?.(M); if (M.distanceTo(this.von) < 1.5) this.von.copy(M); const { x, y, z } = this.von, bo = (v) => { const u = min(1, v / 19); return this.boden[0] * (1 - u) + this.boden[2] * u; };
    for (this.rest += dt * 150 * this.menge * k; this.rest >= 1; this.rest--) { // rollende Feuerwolken
      const f = random() * dt, v = rr(14.5, 20.5), a = rr(-1, 1) * .062, b = rr(-1, 1) * .05, gr = rr(1.15, 2.05), vx = d.x * v + q.x * a * v + s.x, vy = d.y * v + b * v + .5, vz = d.z * v + q.z * a * v + s.z, L = rr(.5, .95);
      G.neu({ art: FEUER, x: x + d.x * .25 + vx * f, y: y + d.y * .25 + vy * f, z: z + d.z * .25 + vz * f, vx, vy, vz, zug: rr(1, 1.5), auf: rr(3, 7.5), wirbel: 5, t: L, g0: .14, g1: gr, a: .8, boden: min(y, bo(t)), wand: this.wand }); }
    for (this.restR += dt * 24 * this.menge * k; this.restR >= 1; this.restR--) { const u = rr(.45, 1) * t, p = u / 19; G.neu({ art: RAUCH, x: x + d.x * u + rr(-.4, .4), y: y + d.y * u + rr(.3, .9), z: z + d.z * u + rr(-.4, .4), vx: d.x * 3 + rr(-.8, .8) + s.x * .5, vy: rr(1.4, 2.8), vz: d.z * 3 + rr(-.8, .8) + s.z * .5, zug: .9, auf: 1, wirbel: 1.5, t: rr(1.3, 2.4) + p, g0: .8, g1: rr(2.4, 4), a: .5, hell: 0, wand: this.wand }); }
    if (random() < dt * 34 * k) { const v = rr(9, 17); G.neu({ art: FUNKE, x, y, z, vx: d.x * v + rr(-2, 2), vy: d.y * v + rr(-.5, 3), vz: d.z * v + rr(-2, 2), g: 7, zug: .8, zieh: .022, t: rr(.5, 1.1), g0: .02, g1: .012, warm: .4, boden: bo(t) }); }
  }
  /** hinter dem Bewegen der Figur, kurz vor dem Zeichnen: was an der Mündung klebt, dazu Pfützen und Ruß */
  _zeigen() {
    const { G, ctx, w } = this, f = ctx.time.now, b = w.bild, da = w.an && w.art.id === 'flammen' && b?.gun?.visible && b.s?.z > .5 && b.A?.id === 'flammen';
    if (da) { const m = b.gun.matrixWorld; b.gun.updateWorldMatrix(true, false); A.set(...ZUENDER).applyMatrix4(m); D.set(0, 0, -1).transformDirection(m); const fl = .5 + .12 * sin(f * 31) + .1 * sin(f * 47); if (this.kraft < .05) { G.setz(ZUNGE, A.x, A.y - .004, A.z, .075 + .03 * fl, 0, .3, 1, D.x * .6, -.3, D.z * .6, -1); G.setz(ZUNGE, A.x, A.y - .002, A.z, .045, 0, .7, .9, D.x * .5, -.2, D.z * .5, 1); }
      if (this.kraft > .05) { b.muendung(M); const k = this.kraft, d = M.distanceTo(this.von) < 2 ? this.ri3 : D, L = min(4.2, max(.6, this.weit * .8)) * k; for (let i = 0; i < 2; i++) { const l = L * (i ? .55 : 1); G.setz(STRAHL, M.x + d.x * l * .5, M.y + d.y * l * .5, M.z + d.z * l * .5, (i ? .5 : .95) * (.55 + .45 * k), 0, i * .37 + .1, .95, d.x * l, d.y * l, d.z * l, l * .5); } const t = this.weit; for (let i = 0; i < 3; i++) { const u = t * (i + .7) / 3; G.setz(SCHEIN, M.x + this.ri3.x * u, this.boden[i] + .06, M.z + this.ri3.z * u, 2.2 + i * .7, 0, 0, (.34 + .06 * sin(f * 29 + i)) * k, 0, 1, 0); } const h = this.wand; if (h && abs(h.ny) < .6) G.setz(SCHEIN, h.x + h.nx * .05, h.y, h.z + h.nz * .05, 2.4, 0, 0, .4 * k, h.nx, h.ny, h.nz); } }
    for (const r of this.R) if (r.t > 0) G.setz(BRAND, r.x, r.y, r.z, r.g, 0, r.s, min(1, r.t / 4) * min(1, r.alt * 3), r.nx, r.ny, r.nz, max(0, min(1, r.glut)));
    for (const p of this.P) if (p.t > 0) { const e = min(1, p.t / 1.3) * min(1, p.alt * 4), g = p.g; G.setz(SCHEIN, p.x + p.nx * .05, p.y + .05, p.z + p.nz * .05, 1.1 + g * 1.5, 0, 0, .3 * e * (.85 + .15 * sin(f * 23 + p.s * 40)), p.nx, p.ny, p.nz); const flach = p.ny > .6, n = flach ? 4 : 6; for (let i = 0; i < n; i++) { const a = i * 2.4 + p.s * 30, q = i ? g * (flach ? .42 : .3 + .11 * i) : 0, x = flach ? cos(a) * q : -p.nz * cos(a) * q, z = flach ? sin(a) * q : p.nx * cos(a) * q, y = flach ? 0 : sin(a) * q * .55 - g * .25; G.setz(ZUNGE, p.x + x + p.nx * .06, p.y + y - .05, p.z + z + p.nz * .06, (flach ? .55 + .75 * ((p.s * 7 + i * .37) % 1) : .4 + .5 * ((p.s * 7 + i * .37) % 1)) * (.55 + g * .75) * e * (.88 + .12 * sin(f * 9 + i * 2 + p.s * 9)), 0, (p.s + i * .31) % 1, .95, sin(f * 1.7 + i) * .12, 0, cos(f * 1.3 + i) * .12, 1); } }
  }

  // --- was weiterläuft ---
  update(dt) {
    if (!(dt > 0)) return; const { G } = this; G.schritt(dt); this.sT -= dt; this.mT -= dt; this.tT -= dt; this.nT -= dt; this.wT -= dt; this.dampfT -= dt; if (this.hand < this.ctx.time.frame - 2) this.kraft = max(0, this.kraft - dt * 9); let ziele = null;
    for (const k of this.K) if (k.t > 0) { ziele ??= this._ziele(); this._kern(k, dt, ziele); } this._pfuetzen(dt); this._brenner(dt); this._wagen(dt); if (this.russig.length) this._sauber(false);
    for (const r of this.R) if (r.t > 0) { r.t -= dt; r.alt += dt; r.glut -= dt * .22; }
  }
  _ziele() { const p = this.ctx.player.vehicle?.pos ?? this.ctx.player.pos; return this.w._ziele().filter((q) => hypot(q.pos.x - p.x, q.pos.z - p.z) < 20 && !this.B.some((b) => b.q === q)); }
  _kern(k, dt, ziele) {
    const { ctx, w } = this, x0 = k.x, y0 = k.y, z0 = k.z, b = exp(-1.1 * dt); k.t -= dt; k.vx *= b; k.vz *= b; k.vy = k.vy * b - 2.4 * dt; let dx = k.vx * dt, dy = k.vy * dt, dz = k.vz * dt; const l = hypot(dx, dy, dz) || 1e-6; k.d += l; const R = min(.95, .24 + k.d * .075); k.x += dx; k.y += dy; k.z += dz; let fest = false; const W = k.wand;
    if (W && !k.an) { const d = (k.x - W.x) * W.nx + (k.y - W.y) * W.ny + (k.z - W.z) * W.nz; if (d < .12) { k.an = true; const u = min(1, max(0, l - max(0, .12 - d)) / l); k.x = x0 + dx * u + W.nx * .1; k.y = y0 + dy * u + W.ny * .1; k.z = z0 + dz * u + W.nz * .1; const v = k.vx * W.nx + k.vy * W.ny + k.vz * W.nz; k.vx = (k.vx - W.nx * v * 1.15) * .5; k.vy = (k.vy - W.ny * v * 1.15) * .5; k.vz = (k.vz - W.nz * v * 1.15) * .5; k.t = min(k.t, .3); fest = true; if (k.art === 'welt') this._pfuetze(k.x, W.ny > .6 ? W.y : k.y, k.z, W.nx, W.ny, W.nz, k.stoff); else if (k.art === 'moebel') this._pfuetze(k.x, this._grund(W.x, W.z, W.y + .3), k.z, 0, 1, 0, 'holz'); } }
    if (!fest) { const bo = this._boden(k); if (k.y < bo + .08) { const u = ctx.world.waterLevel(k.x, k.z); if (u != null && u >= bo - .02 && ctx.world.height(k.x, k.z) < u - .05) { this._dampf(k.x, u, k.z, 3); if (this.nT <= 0) { this.nT = 14; ctx.ui?.toast?.({ de: aus(NASS) }); } k.t = 0; return; } this._pfuetze(k.x, bo, k.z, 0, 1, 0, this._schnee(k.x, k.z) ? 'schnee' : 'boden'); k.y = bo + .1; k.vy = 0; k.t = min(k.t, .25); } }
    if (w._schule(k.x, k.z)) { k.t = 0; return; }
    for (const q of ziele) { const g = q.groesse ?? 1.75; dx = q.pos.x - x0; dz = q.pos.z - z0; const ux = k.x - x0, uz = k.z - z0, L2 = ux * ux + uz * uz || 1e-6, u = min(1, max(0, (dx * ux + dz * uz) / L2)), n = hypot(dx - ux * u, dz - uz * u), y = y0 + (k.y - y0) * u; if (n > R + .28 || y < q.pos.y - .4 || y > q.pos.y + g + .3 || !w._trifft(q)) continue; if (k.q !== q) { k.q = q; if (this._heiss(q)) ziele.splice(ziele.indexOf(q), 1); } break; } // jeder Kern zählt je Ziel einmal, sonst hinge die Hitze an der Bildrate
    for (const v of ctx.vehicles?.list ?? []) { if (v === ctx.player.vehicle || !v.dims || v.removed || !v.pos) continue; dx = k.x - v.pos.x; dz = k.z - v.pos.z; const m = v.dims.l / 2 + R + .3; if (dx * dx + dz * dz > m * m || k.y < v.pos.y - .3 || k.y > v.pos.y + v.dims.h + .5) continue; const s = sin(v.heading), c = cos(v.heading); if (abs(dx * c - dz * s) < v.dims.w / 2 + R * .5 && abs(dx * s + dz * c) < v.dims.l / 2 + R * .5) { if (k.v !== v) { k.v = v; this._auto(v, k); } break; } }
    if (this.mT <= 0 && ctx.furniture?.knock) { const n = ctx.furniture.knock(k.x, k.z, .5, k.vx * .28, k.vz * .28); if (n) { this.mT = .12; this._pfuetze(k.x, this._boden(k), k.z, 0, 1, 0, 'holz'); } }
  }
  _boden(k) { const u = min(1, k.d / max(1, this.weit)); return k.an ? this._grund(k.x, k.z, k.y + .5) : k.boden[0] * (1 - u) + k.boden[2] * u; }

  /** jemand steht im Feuer: nach einer Viertelsekunde brennt die Jacke */
  _heiss(q) {
    const { ctx, w } = this, n = ctx.time.now; if (q._gluehT == null || n - q._gluehT > 1.2) q._glueh = 0; q._gluehT = n; q._glueh += 1; w.treffT = .1; if (q._glueh < 3 || this.B.length >= NB) return false; q._glueh = 0; const p = ctx.player.vehicle?.pos ?? ctx.player.pos;
    this.B.push({ q, t: q.gast ? .7 : q.leute ? rr(.8, 1.1) : rr(1.3, 1.9), alt: 0, rest: 0, L: null }); if (!q.gast && !q.leute) { ctx.peds.verhalten?.fliehen?.(q, p.x + rr(-3, 3), p.z + rr(-3, 3)); q.hast = max(q.hast ?? 0, 5.4); } if (this.sT <= 0) { this.sT = 1.6; if (q.leute) q.p.say?.('Ich brenne! Dienstlich!', 1.6); else q.sage?.(aus(HEISS), 1.8); } ctx.audio?.play?.('flammen_zisch', { pos: q.pos, vol: .7 }); return true;
  }
  _brenner(dt) {
    const { ctx, w, G } = this; for (let i = this.B.length - 1; i >= 0; i--) {
      const b = this.B[i], { q } = b, liegt = b.L != null, wo = q.pos, g = q.groesse ?? 1.75; b.t -= dt; b.alt += dt; const weg = q.removed || q.leute && q.tot || !liegt && (q.leute ? q.liegt : q.tot) || liegt && !q.gast && !(q.leute ? q.liegt : q.tot) || !q.gast && !q.leute && !liegt && !q.aktiv; if (weg) { this.B.splice(i, 1); continue; }
      const st = liegt ? min(1, b.t / 3) : 1, x0 = liegt && q.mx != null ? q.mx : wo.x, z0 = liegt && q.mz != null ? q.mz : wo.z, h0 = liegt ? .15 : g * .35, hh = liegt ? .2 : g * .55; for (b.rest += dt * (liegt ? 7 : 30) * st * this.menge; b.rest >= 1; b.rest--) { const f = !liegt && random() < .55; G.neu(f ? { art: FEUER, x: x0 + rr(-.2, .2), y: wo.y + h0 + random() * hh, z: z0 + rr(-.2, .2), vx: rr(-.3, .3), vy: rr(.8, 1.8), vz: rr(-.3, .3), auf: 2, zug: 1, t: rr(.28, .5), g0: .3, g1: rr(.5, .85), a: .8 } : { art: RAUCH, x: x0 + rr(-.25, .25), y: wo.y + h0 + random() * hh + .1, z: z0 + rr(-.25, .25), vx: rr(-.3, .3), vy: rr(.9, 1.7), vz: rr(-.3, .3), auf: .6, zug: .8, wirbel: 1, t: rr(.9, 1.7), g0: .3, g1: rr(.9, 1.6), a: .5 * st + .1, hell: .03 }); }
      if (b.t > 0) continue; if (liegt) { this.B.splice(i, 1); continue; } if (!w._trifft(q)) { this.B.splice(i, 1); continue; } const p = ctx.player.vehicle?.pos ?? ctx.player.pos; let dx = wo.x - p.x, dz = wo.z - p.z; const n = hypot(dx, dz) || 1; dx /= n; dz /= n; if (q.vx || q.vz) { const m = hypot(q.vx, q.vz); if (m > 1) { dx = q.vx / m; dz = q.vz / m; } } const e = { x: wo.x, y: wo.y + g * .6, z: wo.z };
      if (q.gast) { q.gast.getroffen?.({ x: dx, y: .2, z: dz }, e); this.B.splice(i, 1); ctx.bus.emit('waffe:treffer', { art: 'gegner', gast: q.gast, feuer: true, ...e }); continue; } if (!(q.leute ? ctx.traffic.leute : ctx.peds).faellt(q, dx, dz)) { this.B.splice(i, 1); continue; } w.treffT = .22; this._schwarz(q); ctx.bus.emit('waffe:treffer', { art: q.polizist ? 'polizist' : 'ped', ped: q, feuer: true, ...e }); b.L = 1; b.t = 5; for (let j = 0; j < 5; j++) G.neu({ art: RAUCH, x: wo.x + rr(-.2, .2), y: wo.y + rr(.6, 1.5), z: wo.z + rr(-.2, .2), vx: rr(-.8, .8), vy: rr(.6, 1.6), vz: rr(-.8, .8), zug: 1, t: rr(.9, 1.6), g0: .4, g1: 1.7, a: .6 });
    }
  }
  /** rußig: gleiches Material in dunkel, bis die Figur wieder in den Vorrat geht */
  _schwarz(q) { const f = q.figur ?? q.p, m = f?.mesh; if (!m || this.russig.some((r) => r.m === m)) return; if (!this.russ) { this.russ = this.ctx.people.material(); this.russ.color.set('#3b332e'); } this.russig.push({ q, m, alt: m.material, L: q.liegen }); m.material = this.russ; }
  _sauber(alle) { for (let i = this.russig.length - 1; i >= 0; i--) { const r = this.russig[i]; if (!alle && (r.q.leute ? !r.q.tot : r.q.tot && r.q.liegen === r.L)) continue; if (r.m.material === this.russ) r.m.material = r.alt; this.russig.splice(i, 1); } }

  _auto(v, k) {
    const { ctx, w } = this, eig = meins(ctx, v); w.treffT = .08; let a = this.autos.get(v); if (!a) { if (this.autos.size > 24) this.autos.clear(); this.autos.set(v, a = { h: 0, rest: 0, meld: 0 }); } a.h = min(2.2, a.h + .056); a.x = k.x; a.y = k.y; a.z = k.z; a.seit = 0; if ((a.meld -= .05) <= 0) { a.meld = .5; w._auto?.(v); ctx.bus.emit('waffe:treffer', { art: 'auto', v, feuer: true, x: k.x, y: k.y, z: k.z }); }
    A.set(k.vx, 0, k.vz).normalize(); B.set(k.x, v.pos.y + .4, k.z); if (!v.kinematic && v.mass) schieb(ctx, v, A, eig ? .3 : .16, B); if (eig) { if (a.h > 1.4 && !a.sag) { a.sag = 1; ctx.ui?.toast?.({ de: aus(EIGEN) }); } return; } if (Number.isFinite(v.health) && !(v.brennt > 0) && !v.wrack) v.health = max(12, v.health - 2.4); if (a.h >= 1.5 && !a.an) { a.an = 1; if (brenne(ctx, v)) { ctx.audio?.play?.('flammen_an', { pos: v.pos, vol: 1, rate: .7 }); for (let i = 0; i < 12; i++) this.G.neu({ art: FEUER, x: v.pos.x + rr(-1, 1), y: v.pos.y + rr(.4, 1.2), z: v.pos.z + rr(-1, 1), vx: rr(-2.5, 2.5), vy: rr(2, 5), vz: rr(-2.5, 2.5), zug: 1.6, auf: 3, t: rr(.5, .9), g0: .8, g1: rr(1.8, 2.8), a: .9 }); } }
  }
  /** was heiß ist, qualmt und kühlt ab */
  _wagen(dt) { for (const [v, a] of this.autos) { a.seit += dt; if (a.seit > .3) a.h -= dt * .3; if (a.h <= 0 || v.removed || v.brennt > 0 || v.wrack) { this.autos.delete(v); continue; } for (a.rest += dt * (4 + a.h * 9) * this.menge; a.rest >= 1; a.rest--) { const s = sin(v.heading), c = cos(v.heading), q = rr(-.45, .45) * v.dims.w, l = rr(-.4, .4) * v.dims.l, x = v.pos.x + c * q + s * l, z = v.pos.z - s * q + c * l, f = a.h > .7 && random() < .5; this.G.neu({ art: f ? FEUER : RAUCH, x, y: v.pos.y + v.dims.h * rr(.5, .95), z, vx: rr(-.4, .4), vy: rr(1, 2.2), vz: rr(-.4, .4), auf: 1.5, zug: .8, wirbel: 1, t: f ? rr(.35, .6) : rr(1.2, 2.2), g0: f ? .4 : .5, g1: f ? rr(.7, 1.2) : rr(1.6, 2.6), a: f ? .8 : .45 }); } } }

  // --- Pfützen ---
  _pfuetze(x, y, z, nx, ny, nz, stoff) {
    if (this.w._schule(x, z)) return; const schnee = stoff === 'schnee', L = schnee ? 3 : 5.6; let alt = null, m = 9; for (const p of this.P) { if (!(p.t > 0)) { if (!alt || alt.t > 0) alt = p; continue; } const d = hypot(p.x - x, (p.y - y) * (ny > .6 ? .4 : 1), p.z - z); if (d < .85 && p.nx * nx + p.ny * ny + p.nz * nz > .7) { p.t = min(L, p.t + .5); p.g = min(1.35, p.g + .045); if (p.r) { p.r.g = max(p.r.g, p.g * 1.15); p.r.glut = 1; p.r.t = max(p.r.t, 16); } if (schnee) this._dampf(x, y, z, 1); return; } if (!alt || alt.t > p.t) { if (!alt || alt.t > 0) alt = p; } }
    void m; const s = random(); if (schnee) this._dampf(x, y, z, 5); const r = this.R[this.ri]; this.ri = (this.ri + 1) % NR; Object.assign(r, { t: rr(16, 22), alt: 0, x: x + nx * .02, y: y + .03 + ny * .01, z: z + nz * .02, nx, ny, nz, g: .75, s, glut: 1 }); if (ny > .6) { this.ctx.world.normal?.(x, z, Z); if (Z.y > .6 && abs(this.ctx.world.height(x, z) - y) < .5) { r.nx = Z.x; r.ny = Z.y; r.nz = Z.z; } } Object.assign(alt, { t: L * .55, alt: 0, x, y, z, nx, ny, nz, g: .5, s, r, rest: 0, schnee, pruef: 0 });
  }
  _pfuetzen(dt) {
    const { ctx, G } = this, c = ctx.player.pos; let nah = null, m = 40; for (const p of this.P) {
      if (!(p.t > 0)) continue; p.t -= dt; p.alt += dt; const d = hypot(p.x - c.x, p.z - c.z); if (d < m) { m = d; nah = p; } for (p.rest += dt * (p.schnee ? 9 : 5) * this.menge; p.rest >= 1; p.rest--) { const f = random(), x = p.x + rr(-.4, .4) * p.g, z = p.z + rr(-.4, .4) * p.g; if (p.schnee && f < .6) this._dampf(x, p.y, z, 1); else if (f < .45) G.neu({ art: RAUCH, x, y: p.y + .7, z, vx: rr(-.2, .2), vy: rr(1, 1.8), vz: rr(-.2, .2), auf: .5, zug: .5, wirbel: 1, t: rr(1.2, 2.2), g0: .4, g1: rr(1.2, 2.2), a: .36 * min(1, p.t), hell: 0 }); else G.neu({ art: FUNKE, x, y: p.y + .3, z, vx: rr(-.6, .6), vy: rr(1.4, 3.4), vz: rr(-.6, .6), g: 1.2, zug: .6, zieh: .03, wirbel: 6, t: rr(.6, 1.3), g0: .02, g1: .01, warm: .3 }); }
      if ((p.pruef -= dt) <= 0 && p.ny > .6) { p.pruef = .1; for (const q of this.w._ziele()) if (abs(q.pos.x - p.x) < p.g && hypot(q.pos.x - p.x, q.pos.z - p.z) < p.g * .8 && abs(q.pos.y - p.y) < 1 && !this.B.some((b) => b.q === q) && this.w._trifft(q)) { this._heiss(q); break; } }
    }
    const au = ctx.audio; if (nah) { this.knistern ??= au?.play?.('knistern', { pos: nah, vol: .8, loop: true }); this.knistern?.setPos?.(nah); } else if (this.knistern) { this.knistern.stop?.(.4); this.knistern = null; }
  }
  _dampf(x, y, z, n) { for (let i = 0; i < n; i++) this.G.neu({ art: RAUCH, x: x + rr(-.4, .4), y: y + .15, z: z + rr(-.4, .4), vx: rr(-.7, .7), vy: rr(1.4, 3), vz: rr(-.7, .7), zug: 1, auf: .8, wirbel: 1.2, t: rr(.8, 1.7), g0: .4, g1: rr(1.4, 2.6), a: .5, hell: .85 }); if (this.dampfT <= 0) { this.dampfT = .7; this.ctx.audio?.play?.('flammen_zisch', { pos: { x, y, z }, vol: .8 }); } }
}
