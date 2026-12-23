// Verhalten der wilden Tiere: Angst, Laufen, Fliegen, Schwimmen und je Gruppe ein kleines Hirn. Gruppen halten Mitglieder, Heimat und gemeinsame Ziele.
import { Tier } from './animals-rig.js';
const { sin, cos, PI, abs, min, max, hypot, atan2, exp, floor, random } = Math, TAU = PI * 2, klemm = (v, a, b) => v < a ? a : v > b ? b : v, zuf = (a, b) => a + random() * (b - a), wahl = (l) => l[floor(random() * l.length)], wk = (a) => atan2(sin(a), cos(a));
/** Fluchtabstand: [Spieler ruhig, Spieler rennt, Fahrzeug fest, Fahrzeug je m/s, Anteil am Lärmradius] */
const SCHEU = { gans: [4, 11, 9, .6, 1], rotkehlchen: [1, 4, 3, .3, .8], taube: [1.0, 4.8, 2.6, .38, .8], spatz: [1.8, 5, 3, .4, .9], ente: [1.3, 4.5, 3, .3, .7], entin: [1.3, 4.5, 3, .3, .7], schwan: [0, 0, 2.5, .25, .3], storch: [7, 13, 12, .5, .9], schaf: [1.0, 7, 4, .5, 1], katze: [0, 2.6, 3, .4, .7], hund: [0, 0, 1.6, .3, 0], huhn: [.8, 5, 3, .4, .9], kuh: [0, 0, 2.4, .35, 0], pferd: [0, 0, 2.6, .35, .5], reh: [15, 34, 30, 1, 2], biber: [7, 13, 14, .4, 1], frosch: [1.5, 3.4, 4, .3, .4] };
const ZUTRAULICH = { schaf: 1, katze: 1, huhn: 1 }; // normales Laufen (4,1 m/s) ist in Ordnung, nur Sprinten erschreckt: sonst könnte man sie nie streicheln
let nr = 0;

/** Umwelt: gemeinsamer Zustand für alle Hirne (füllt animals.js) */
export class Umwelt {
  constructor(ctx, fx) { this.ctx = ctx; this.world = ctx.world; this.fx = fx; this.gefahren = []; this.stunde = 12; this.nacht = 0; this.s = { x: 0, y: 0, z: 0, v: 0, fuss: true, frei: true }; this.still = new Map(); this.V = new ctx.THREE.Vector3(); this.wetter = 'clear'; }
  /** Stimme mit Entfernung und Pause je Name */
  laut(n, x, y, z, vol = .6, rate = 1, pause = .12, weit = 70) { const s = this.s, d = hypot(x - s.x, z - s.z); if (d > weit) return; const t = this.ctx.time.now; if (t - (this.still.get(n) ?? -9) < pause) return; this.still.set(n, t); this.ctx.audio.play(n, { pos: { x, y: y + .3, z }, vol, rate }); }
  wasser(x, z) { return this.world.classAt(x, z) === 8; }
  /** Boden: y und Art; Dächer nur, wenn yHint hoch genug */
  boden(x, z, y) { return this.world.ground(x, z, y, .6).y; }
  /** höchstes Dach im Umkreis, für Flugrunden */
  dach(x, z, r) { let h = this.world.height(x, z); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; h = max(h, this.world.ground(x + cos(a) * r, z + sin(a) * r, 1e6).y); } return h; }
}
export function angst(U, w) {
  const t = w.t, s = SCHEU[t.id]; if (!s) return null; let b = null, m = 0; const f = w.zahm > 0 ? .35 : 1;
  for (const g of U.gefahren) { const dx = t.x - g.x, dz = t.zz - g.z, d = hypot(dx, dz), R = g.art === 0 ? (s[0] + (s[1] - s[0]) * (ZUTRAULICH[t.id] ? klemm((g.v - 4.5) / 3, 0, 1) : klemm((g.v - 2.2) / 3.4, 0, 1))) * f : g.art === 1 ? s[2] + g.v * s[3] : g.r * s[4]; if (d < R && abs(g.y - t.y) < (g.art === 2 ? 40 : 5)) { const q = 1.001 - d / R; if (q > m) { m = q; b = g; } } }
  return b;
}

/** ein wildes Tier */
export class Wild {
  constructor(g, id, x, z, o = {}) { this.g = g; this.i = nr++; const t = this.t = o.tier ?? new Tier(id, o); this.U = g.U; t.x = x; t.zz = z; t.y = o.y ?? 0; if (o.y == null) t.y = this.U.world.ground(x, z, this.U.world.height(x, z) + .6, .6).y; t.heading = o.heading ?? random() * TAU; this.zust = o.zust ?? 'ruhe'; this.u = zuf(0, 3); this.vx = this.vy = this.vz = 0; this.akk = 0; this.takt_ = random() * .15; this.r = t.art.mass.r * (o.scale ?? 1); this.zx = x; this.zz = z; this.geht = false; this.zahm = 0; this.name = o.name; this.gross = o.scale ?? 1; this.yz = t.y; this.stau = 0; this.wendig = o.wendig ?? (t.art.mass.gleit ? 1 : 2.6); }
  takt(dt, n = .13) { return (this.takt_ -= dt) < 0 ? (this.takt_ = n, true) : false; }
  get x() { return this.t.x; } get z() { return this.t.zz; }
  hin(x, z, v) { this.zx = x; this.zz = z; this.tempo = v; this.geht = true; this.stau = 0; }
  ruf(vol = .6, n) { const t = this.t, a = t.art.toene; this.U.laut(n ?? a.ruf, t.x, t.y, t.zz, vol, 1 / Math.sqrt(this.gross) * zuf(.94, 1.06), t.id === 'taube' ? 1.2 : .15); }
  weiche(x, z, d) { const a = atan2(this.t.x - x, this.t.zz - z) + zuf(-.6, .6); return [this.t.x + sin(a) * d, this.t.zz + cos(a) * d]; }
}

/** zu Fuß Richtung Ziel; true bei Ankunft. o: {nass: auch Wasser, dreh, nah} */
export function gehe(w, dt, x, z, v, o = {}) {
  const t = w.t, U = w.U, dx = x - t.x, dz = z - t.zz, d = hypot(dx, dz), nah = o.nah ?? max(.12, w.r * .5); if (d < nah) { t.v += (0 - t.v) * (1 - exp(-10 * dt)); return true; }
  const dreh = o.dreh ?? (t.art.typ === 'vogel' ? 7 : 3.4), a = wk(atan2(-dx, -dz) - t.heading), k = klemm(a, -dreh * dt, dreh * dt); t.heading += k; const ziel = min(v, d * 3 + .3) * max(abs(a) > 1.2 ? .15 : 0, cos(min(abs(a), 1.5)));
  t.v += (ziel - t.v) * (1 - exp(-(v > 3 ? 4.5 : 7) * dt)); const s = t.v * dt, nx = t.x - sin(t.heading) * s, nz = t.zz - cos(t.heading) * s;
  if (!o.nass && t.lage === 'boden' && U.wasser(nx - sin(t.heading) * w.r, nz - cos(t.heading) * w.r)) { w.stau = 9; t.v = 0; return true; }
  t.x = nx; t.zz = nz; if ((w.i + U.ctx.time.frame) % 3 === 0 && !o.frei) { const c = U.world.collideCircle(t.x, t.zz, max(.12, w.r * .45), t.y, .5 * t.s, .35); if (c.hit) { t.x = c.x; t.zz = c.z; if (++w.stau > 5) return true; } }
  boden(w, dt); return false;
}
export function boden(w, dt) { const t = w.t, U = w.U; if (t.lage !== 'boden') return; if ((w.i + U.ctx.time.frame) % 2 === 0 || dt > .04) w.yz = U.boden(t.x, t.zz, t.y); t.y += (w.yz - t.y) * (1 - exp(-16 * dt)); if (t.art.typ === 'vier' && w.r > .4) { const e = w.r * .8, s = sin(t.heading) * e, c = cos(t.heading) * e, p = atan2(U.world.height(t.x - s, t.zz - c) - U.world.height(t.x + s, t.zz + c), 2 * e); t.pitch += (klemm(p, -.6, .6) - t.pitch) * (1 - exp(-6 * dt)); } }
export function steh(w, dt) { const t = w.t; t.v += (0 - t.v) * (1 - exp(-9 * dt)); if (t.v > .02 && t.lage === 'boden') { t.x -= sin(t.heading) * t.v * dt; t.zz -= cos(t.heading) * t.v * dt; boden(w, dt); } else if (t.lage === 'boden' && (w.i + w.U.ctx.time.frame) % 20 === 0) boden(w, .1); }
export function schau(w, x, z, dt, k = 4) { const t = w.t, a = wk(atan2(-(x - t.x), -(z - t.zz)) - t.heading); t.heading += a * (1 - exp(-k * dt)); return a; }
/** Flug zum Punkt; landen: bremst, richtet sich auf, setzt auf. true bei Ankunft */
export function fliege(w, dt, x, y, z, v, landen) {
  const t = w.t, U = w.U, dx = x - t.x, dz = z - t.zz, hd = hypot(dx, dz); let dy = y - t.y; const B = max(1.6, v * (t.art.mass.gleit ? 1.1 : .42)); if (landen && hd > B) dy += min(5, hd * .22); const d = hypot(dx, dy, dz) || .001; let g = v; t.landet = false; if (landen && d < B) { g = max(.9, v * d / B * .9); t.landet = true; }
  const k = 1 - exp(-w.wendig * (t.landet ? 3 : 1) * dt), ax = w.vx, az = w.vz; w.vx += (dx / d * g - w.vx) * k; w.vy += (dy / d * g - w.vy) * k * 1.2; w.vz += (dz / d * g - w.vz) * k; t.x += w.vx * dt; t.y += w.vy * dt; t.zz += w.vz * dt; const h = hypot(w.vx, w.vz);
  if (h > .5) { const a = wk(atan2(-w.vx, -w.vz) - t.heading); t.heading += a * (1 - exp(-7 * dt)); const q = dt ? wk(atan2(-w.vx, -w.vz) - atan2(-ax, -az)) / dt : 0; t.kurve += (klemm(q * .8, -1.4, 1.4) - t.kurve) * (1 - exp(-4 * dt)); } t.v = h; t.steig = w.vy; if (t.pitch) t.pitch *= exp(-5 * dt);
  if (!landen && (w.i + U.ctx.time.frame) % 4 === 0) { const b = U.world.height(t.x, t.zz) + .8; if (t.y < b) { t.y = b; w.vy = max(w.vy, 1.5); } }
  if (d < .16 + g * dt * 1.5 || landen && hd < .5 && t.y <= y + .05) { if (landen) { t.x = x; t.y = y; t.zz = z; w.yz = y; w.vx = w.vy = w.vz = t.v = t.steig = t.kurve = 0; t.landet = false; } return true; } return false;
}
export function abheben(w, von, kraft = 1) { const t = w.t, a = von ? atan2(t.x - von.x, t.zz - von.z) + zuf(-.7, .7) : -t.heading + PI, s = t.art.mass.gleit ? 1 : 1.3; w.vx = sin(a) * zuf(2, 4) * kraft; w.vz = cos(a) * zuf(2, 4) * kraft; w.vy = zuf(3.4, 5) * kraft * s * (t.art.mass.gleit ? .45 : 1); t.lage = 'luft'; t.landet = false; t.spiel('idle'); }

// ---------------------------------------------------------------- Gruppen
export class Gruppe {
  constructor(U, art, x, z, o = {}) { Object.assign(this, { U, art, x, z, r: o.r ?? 6, l: [], flug: null, futter: null, zeit: 0, o, tod: false }); this.y = U.world.height(x, z); }
  neu(id, x, z, o) { const w = new Wild(this, id, x, z, o); this.l.push(w); return w; }
  update(dt) { this.zeit += dt; if (this.futter && (this.futter.t -= dt) < 0) this.futter = null; const f = this.flug; if (f) { f.w += dt * f.dir * f.v / f.r; f.t -= dt; } this.tick?.(dt); }
  denke(w, dt) { if (w.zahm > 0) w.zahm -= dt; HIRN[this.art](this.U, w, dt, this); }
  platz(r = this.r) { const a = random() * TAU, d = Math.sqrt(random()) * r; return [this.x + cos(a) * d, this.z + sin(a) * d]; }
  /** freier Platz am Boden: kein Wasser, kein Haus */
  frei(r = this.r) { let p; for (let i = 0; i < 8; i++) { p = this.platz(r); if (!this.U.wasser(...p) && !this.U.world.collideCircle(p[0], p[1], .35, this.y + .1, 1, .3).hit) return p; } return p; }
}

const HIRN = {
  // Tauben und Spatzen: picken, weglaufen, in einer Welle auffliegen, Runde drehen, aufs Dach oder zurück
  schwarm(U, w, dt, g) {
    const t = w.t, spatz = !!t.art.mass.huepf, V = t.art.mass.flug; w.u -= dt;
    if (w.zust === 'ruhe' || w.zust === 'dach') {
      if (w.takt(dt, .1)) { const a = angst(U, w); if (a) return auf(U, w, a); const s = U.s, d = hypot(s.x - t.x, s.z - t.zz); if (w.zust === 'ruhe' && s.fuss && d < 2.6 && !g.futter && s.v > .4 && (!w.geht || w.eilig < 1)) { const p = w.weiche(s.x, s.z, 1.6); w.hin(...p, t.art.mass.lauf); w.eilig = 1; } }
      if (w.geht) { if (gehe(w, dt, w.zx, w.zz, w.tempo)) { w.geht = false; w.eilig = 0; w.u = zuf(1.4, 5); t.spiel(random() < .75 ? 'picken' : 'idle'); } return; }
      steh(w, dt); if (w.u > 0) return; const q = random();
      if (w.zust === 'dach') { if (q < .35 && !U.nachtruhe) { const p = g.frei(); if (sicher(U, ...p, 5)) return landeAn(w, p[0], U.world.height(...p), p[1], 'ruhe'); } t.spiel(q < .6 ? 'putzen' : 'idle'); if (q > .8) laut(); w.u = zuf(2, 6); return; }
      if (g.futter) { const f = g.futter, a = random() * TAU, d = zuf(.1, .9); if (hypot(f.x - t.x, f.z - t.zz) > 1.1) w.hin(f.x + cos(a) * d, f.z + sin(a) * d, t.art.mass.lauf * 1.25); else { t.spiel('picken', { neu: true, speed: 1.4 }); w.u = zuf(.8, 2); } return; }
      if (q < .42) { t.spiel('picken'); w.u = zuf(1.9, 5.5); } else if (q < .78) { const p = hypot(t.x - g.x, t.zz - g.z) > g.r ? g.platz(g.r * .6) : [t.x + zuf(-2, 2), t.zz + zuf(-2, 2)]; w.hin(...p, t.art.mass.gang * zuf(.8, 1.4)); } else if (q < .86) { t.spiel('putzen'); w.u = zuf(2.5, 5); } else laut();
      return;
    }
    if (w.zust === 'start') { if (w.u < 0) { w.zust = 'flug'; w.u = zuf(5, 9); w.ph = zuf(-.7, .7); w.hoch = zuf(-1.6, 1.6); w.rad = zuf(.75, 1.2); w.geht = false; abheben(w, w.von, spatz ? .8 : 1); if (random() < .5) U.laut(t.art.toene.schreck, t.x, t.y, t.zz, .75, zuf(.9, 1.1), .06, 60); if (random() < .3) U.fx.federn(t.x, t.y, t.zz, spatz ? '#8a6a4c' : t.id === 'gans' ? '#b3a796' : '#aeb7c0', 2); } else { steh(w, dt); t.spiel('wachsam'); } return; }
    if (w.zust === 'flug') { const f = g.flug; if (!f) { w.u = -1; } else { const a = f.w + w.ph; fliege(w, dt, f.x + cos(a) * f.r * w.rad, f.y + w.hoch + sin(a * 2) * .8, f.z + sin(a) * f.r * w.rad, V); } if (w.u < 0) { if (random() < (f?.heftig ? .7 : .4) && (g.daecher ??= U.daecher?.(U, g.x, g.z, 36) ?? []).length) { const d = wahl(g.daecher); /* Dächer erst beim ersten Landen suchen, nicht im selben Bild wie den Abflug */ w.dx = d[0] + zuf(-.5, .5) * d[3]; w.dz = d[2] + zuf(-.5, .5) * d[4]; return landeAn(w, w.dx, d[1], w.dz, 'dach'); } const p = g.frei(); if (sicher(U, ...p, 6)) landeAn(w, p[0], U.world.height(...p), p[1], 'ruhe'); else w.u = zuf(1.5, 3); } return; }
    if (w.zust === 'landen') { if (fliege(w, dt, w.lx, w.ly, w.lz, V * .85, true)) { t.lage = 'boden'; w.zust = w.danach; w.u = w.danach === 'dach' ? zuf(5, 16) : zuf(.5, 2); t.spiel('idle'); } else if (w.danach === 'ruhe' && w.takt(dt, .3) && !sicher(U, w.lx, w.lz, 4)) { w.zust = 'flug'; w.u = zuf(2, 4); if (!g.flug || g.flug.t < 0) runde(U, g, false); } }
    function laut() { t.spiel('rufen', { once: true, dauer: 1.3 }); w.u = zuf(1.5, 4); if (random() < .6) w.ruf(spatz ? .35 : .4); }
  },
  // Enten, Schwäne, Küken
  wasser(U, w, dt, g) {
    const t = w.t, m = t.art.mass, schwan = t.id === 'schwan', s = U.s; w.u -= dt; const dS = hypot(s.x - t.x, s.z - t.zz); t.blick = dS < 7 && s.fuss ? { x: s.x, y: s.y + 1.4, z: s.z } : null;
    if (w.folgt) { const f = w.folgt.t, x = f.x + sin(f.heading) * w.abst, z = f.zz + cos(f.heading) * w.abst, d = hypot(x - t.x, z - t.zz); schwimm(w, dt, x, z, min(1.6, .25 + d * 1.3), .06); if (random() < dt * .12) { w.ruf(.18); t.spiel('rufen', { once: true, dauer: .5 }); } return; }
    if (w.zust === 'ruhe') {
      if (w.takt(dt, .14)) { const a = angst(U, w); if (a) { if (a.art && !schwan && !g.kueken) { g.flug = null; runde(U, g, true); for (const o of g.l) if (!o.folgt) { o.zust = 'start'; o.u = zuf(0, .5); o.von = a; } return; } w.zust = 'flieh'; w.u = 3; const p = fern(g, a); w.hin(...p, 1.7); w.ruf(.6); t.spiel('rufen', { once: true, dauer: .7 }); return; }
        if (schwan && !g.futter && (w.martin || (g.grimm ?? 1)) && s.fuss && s.frei && s.sicht && dS < (w.martin ? 8 : 5) && abs(s.y - t.y) < 3 && !(w.pause > U.ctx.time.now)) return drohe(U, w); }
      if (g.futter) { const f = g.futter; if (hypot(f.x - t.x, f.z - t.zz) > .9) schwimm(w, dt, f.x + sin(w.i) * .5, f.z + cos(w.i * 3) * .5, 1.3); else { t.v *= .9; if (w.u < 0) { t.spiel('trinken'); w.u = 1.5; if (random() < .4) w.ruf(.4); } } return; }
      if (w.geht) { if (schwimm(w, dt, w.zx, w.zz, w.tempo)) { w.geht = false; const q = random(); t.spiel(q < .3 && !schwan ? 'gruendeln' : q < .5 ? 'putzen' : q < .58 ? 'fluegeln' : q < .7 ? 'trinken' : q < .8 ? 'rufen' : 'idle'); if (t.anim === 'rufen') w.ruf(.5); if (t.anim === 'fluegeln') { U.laut('tier_fluegel', t.x, t.y, t.zz, .4); U.fx.platsch(t.x, g.wy, t.zz, .7); } w.u = t.anim === 'fluegeln' ? 1.5 : t.anim === 'rufen' ? .9 : zuf(2.5, 7); } return; }
      t.v *= exp(-1.2 * dt); treib(w, dt); if (w.u < 0) { t.spiel('idle'); const p = wahl(g.pts); if (p) w.hin(p[0], p[1], zuf(.3, .55)); else w.u = 3; } return;
    }
    if (w.zust === 'flieh') { if (schwimm(w, dt, w.zx, w.zz, 1.8) || w.u < 0) { w.zust = 'ruhe'; w.geht = false; w.u = 1; } if (random() < dt * 8) U.fx.platsch(t.x, g.wy, t.zz, .35); return; }
    if (w.zust === 'start') { if (w.u < 0) { w.zust = 'flug'; w.u = zuf(9, 15); w.ph = zuf(-.4, .4); w.hoch = zuf(-1, 1); w.rad = zuf(.9, 1.1); abheben(w, w.von, .9); w.ruf(.8); U.fx.platsch(t.x, g.wy, t.zz, 1.1); U.laut('tier_fluegel', t.x, t.y, t.zz, .6); } return; }
    if (w.zust === 'flug') { const f = g.flug, a = (f?.w ?? 0) + w.ph; if (f) fliege(w, dt, f.x + cos(a) * f.r, f.y + w.hoch, f.z + sin(a) * f.r, m.flug); if (w.u < 0 || !f) { const p = wahl(g.pts); landeAn(w, p[0], g.wy - m.tief * t.s, p[1], 'ruhe'); } return; }
    if (w.zust === 'landen') { if (fliege(w, dt, w.lx, w.ly, w.lz, m.flug * .8, true)) { t.lage = 'wasser'; w.zust = 'ruhe'; w.u = 2; w.geht = false; U.fx.platsch(t.x, g.wy, t.zz, 1.3); U.laut('tier_platsch', t.x, t.y, t.zz, .5); } return; }
    jagd(U, w, dt, g);
  },
  // Schafe
  herde(U, w, dt, g) {
    const t = w.t; w.u -= dt; if (w.hund) return huete(U, w, dt, g);
    if (w.zust === 'flucht') { if (w.takt(dt, .2)) { const a = angst(U, w); if (a) w.u = zuf(1.5, 3); if (a) { const p = w.weiche(a.x, a.z, 14); w.zx = p[0] * .75 + g.x * .25; w.zz = p[1] * .75 + g.z * .25; } } if (gehe(w, dt, w.zx, w.zz, 4.2 * w.eile, { dreh: 5 }) || w.u < 0) { w.zust = 'ruhe'; w.geht = false; w.u = zuf(1, 3); t.spiel('wachsam'); } return; }
    if (w.takt(dt, .16)) { const a = angst(U, w); if (a) { if (random() < .5) w.ruf(.7); for (const o of g.l) if (!o.hund && o.zust !== 'flucht') { const d = hypot(o.t.x - t.x, o.t.zz - t.zz); if (d < 5 || a.v > 3 && d < 12 || a.art === 2) flucht(o, a, zuf(2.5, 4.5) - d * .1); } return; } trenne(w, g, .75); }
    if (w.geht) { if (gehe(w, dt, w.zx, w.zz, w.tempo)) { w.geht = false; t.spiel('grasen'); w.u = zuf(4, 12); } return; } steh(w, dt); if (w.u > 0) return; const q = random(), weit = hypot(t.x - g.x, t.zz - g.z) > g.r;
    if (weit) { t.spiel('idle'); const p = g.platz(g.r * .7); w.hin(...p, .9); } else if (q < .5) { t.spiel('grasen'); w.u = zuf(5, 14); } else if (q < .75) { t.spiel('idle'); w.hin(t.x + zuf(-3, 3), t.zz + zuf(-3, 3), .5); } else if (q < .85) { t.spiel('liegen'); w.u = zuf(10, 25); } else { t.spiel('rufen', { once: true, dauer: 1.2 }); w.ruf(.55); w.u = zuf(1.5, 3); }
  },
  // Kühe und Pferde: grasen, gucken, neugierig kommen, Pferde galoppieren ihre Runde
  weide(U, w, dt, g) {
    const t = w.t, s = U.s, pferd = t.id === 'pferd', d = hypot(s.x - t.x, s.z - t.zz); w.u -= dt; t.blick = d < 16 && s.fuss ? { x: s.x, y: s.y + 1.5, z: s.z } : null;
    if (w.zust === 'runde') { const k = g.koppel, a = w.wa += dt * w.tempo / (min(k.w, k.d) * .4) * .92, [x, z] = koppelPunkt(k, cos(a) * k.w * .38, sin(a) * k.d * .38); gehe(w, dt, x, z, w.tempo, { frei: true, nah: .01, dreh: 3 }); if (random() < dt * 5) U.fx.staub(t.x, t.y, t.zz, 1); if (w.u < 0) { w.zust = 'ruhe'; w.u = 2; w.geht = false; t.spiel('schuetteln', { once: true, dauer: 1 }); U.laut('tier_schnauben', t.x, t.y, t.zz, .7); } return; }
    if (w.takt(dt, .2)) { const a = angst(U, w); if (a) { w.geht = false; if (pferd && g.koppel) { for (const o of g.l) laufRunde(o, zuf(6, 9), zuf(6.5, 8)); w.ruf(.8); return; } const p = w.weiche(a.x, a.z, 9); w.hin(...halt(g, p), 3.4); w.ruf(.6); t.spiel('idle'); } else if (U.laerm && random() < .4) { t.spiel('wachsam', { dauer: 2.5 }); w.u = 2.5; if (random() < .4) w.ruf(.6); } trenne(w, g, pferd ? 1.8 : 2); }
    if (w.streich > 0) { w.streich -= dt; steh(w, dt); return; }
    if (w.geht) { if (gehe(w, dt, w.zx, w.zz, w.tempo, { nah: .5, frei: !!g.koppel })) { w.geht = false; t.spiel(d < 4 ? 'idle' : 'grasen'); w.u = d < 4 ? zuf(3, 6) : zuf(5, 15); } return; } steh(w, dt);
    if (d < 13 && s.fuss && s.v < 1.6 && w.u < 4 && !w.kommt && random() < dt * .7) { w.kommt = true; const a = atan2(t.x - s.x, t.zz - s.z), p = halt(g, [s.x + sin(a) * (w.r + .35), s.z + cos(a) * (w.r + .35)]); t.spiel('idle'); w.hin(...p, pferd ? 1.5 : .9); return; } if (d > 16) w.kommt = false; if (w.u > 0) { if (d < 3.4 && s.fuss) schau(w, s.x, s.z, dt, 1.4); return; }
    const q = random(); if (q < .5) { t.spiel('grasen'); w.u = zuf(6, 18); } else if (q < .72) { t.spiel('idle'); w.hin(...halt(g, hypot(t.x - g.x, t.zz - g.z) > g.r ? g.platz(g.r * .7) : [t.x + zuf(-6, 6), t.zz + zuf(-6, 6)]), pferd ? 1.2 : .7); } else if (q < .82 && !pferd) { t.spiel('liegen'); w.u = zuf(14, 40); } else if (q < .92) { t.spiel('rufen', { once: true, dauer: 1.3 }); w.ruf(.5); w.u = 2; } else { t.spiel('schuetteln', { once: true, dauer: 1 }); if (pferd) U.laut('tier_schnauben', t.x, t.y, t.zz, .5); w.u = zuf(2, 5); }
  },
  reh(U, w, dt, g) {
    const t = w.t, s = U.s, d = hypot(s.x - t.x, s.z - t.zz); w.u -= dt;
    if (w.zust === 'flucht') { if (gehe(w, dt, w.zx, w.zz, 9 * w.eile, { dreh: 4 }) || w.stau > 3) { const p = waldwaerts(U, t, w.von); w.zx = p[0]; w.zz = p[1]; w.stau = 0; } if (w.u < 0) { if (d > 60) w.weg = true; else w.u = 2; } return; }
    if (w.takt(dt, .15)) { const a = angst(U, w); if (a) { U.laut('tier_reh', t.x, t.y, t.zz, .9, 1, .5, 90); for (const o of g.l) if (o.zust !== 'flucht') { o.von = a; const p = waldwaerts(U, o.t, a); o.zust = 'flucht'; o.eile = zuf(.88, 1.08); o.u = zuf(6, 9); o.t.spiel('idle'); o.hin(...p, 9); } return; } }
    if (d < 46 && s.v > .5) { t.blick = { x: s.x, y: s.y + 1, z: s.z }; if (t.anim !== 'wachsam') t.spiel('wachsam'); steh(w, dt); w.geht = false; w.u = 2.5; return; } t.blick = null;
    if (w.geht) { if (gehe(w, dt, w.zx, w.zz, .6)) { w.geht = false; w.u = zuf(4, 9); t.spiel('grasen'); } return; } steh(w, dt); if (w.u > 0) return; const q = random(); if (q < .55) { t.spiel('grasen'); w.u = zuf(4, 9); } else if (q < .8) { t.spiel('wachsam'); w.u = zuf(1.5, 4); } else { t.spiel('idle'); w.hin(...g.platz(), .6); }
  },
  katze(U, w, dt, g) {
    const t = w.t, s = U.s, d = hypot(s.x - t.x, s.z - t.zz); w.u -= dt; t.blick = d < 9 ? { x: s.x, y: s.y + 1.4, z: s.z } : null;
    if (w.zust === 'flucht') { if (gehe(w, dt, w.zx, w.zz, 5.5, { dreh: 8 }) || w.u < 0) { w.zust = 'ruhe'; w.geht = false; t.spiel('sitzen'); w.u = zuf(3, 7); } return; }
    if (w.takt(dt, .12)) { const a = angst(U, w); if (a && w.streich <= 0) { U.laut('tier_fauch2', t.x, t.y, t.zz, .5, 1, 2); if (w.oben) { t.spiel('drohen', { dauer: 2.2, danach: 'sitzen' }); w.u = 3; } else { w.zust = 'flucht'; w.u = 2.4; const p = w.weiche(a.x, a.z, 9); w.hin(...p, 5.5); t.spiel('idle'); } return; } }
    if (w.streich > 0) { w.streich -= dt; steh(w, dt); schau(w, s.x, s.z, dt, 2); if (w.streich <= 0) { t.spiel('sitzen'); w.u = 4; } return; }
    if (w.geht) { if (gehe(w, dt, w.zx, w.zz, w.tempo)) { w.geht = false; t.spiel(wahl(['sitzen', 'liegen', 'sitzen'])); w.u = zuf(6, 16); } return; } steh(w, dt);
    if (!w.oben && d < 6 && d > 1.4 && s.fuss && s.v < .5 && random() < dt * .22) { w.hin(s.x + (t.x - s.x) / d * .8, s.z + (t.zz - s.z) / d * .8, .9); t.spiel('idle'); w.ruf(.4); return; }
    if (w.u > 0) { if (t.anim === 'schlafen' && random() < dt * .35 && d < 14) U.fx.zeichen(t.kopfOrt(U.V, .15), 'schlaf', '#dfe9f5'); return; } const q = random(); if (q < .3) { t.spiel('sitzen'); w.u = zuf(6, 15); } else if (q < .5) { t.spiel('liegen'); w.u = zuf(8, 20); } else if (q < .72) { t.spiel('schlafen'); w.u = zuf(12, 35); } else if (q < .8) { t.spiel('rufen', { once: true, dauer: 1, danach: 'sitzen' }); w.ruf(.35); w.u = 4; } else if (!w.oben) { t.spiel('idle'); w.hin(...g.frei(), .75); } else w.u = 3;
  },
  hund(U, w, dt, g) {
    const t = w.t, s = U.s, d = hypot(s.x - t.x, s.z - t.zz); w.u -= dt; t.blick = d < 12 ? { x: s.x, y: s.y + 1.4, z: s.z } : null;
    if (w.streich > 0) { w.streich -= dt; steh(w, dt); schau(w, s.x, s.z, dt, 3); return; }
    if (w.folge > 0) { w.folge -= dt; const v = klemm((d - 1.5) * 1.5, 0, 9); if (d > 60) w.folge = 0; if (d > 2) { t.spiel('idle'); gehe(w, dt, s.x, s.z, max(v, s.v * .9), { nah: 1.6, dreh: 7 }); } else { steh(w, dt); if (t.anim !== 'sitzen' && s.v < .3) { if ((w.wart = (w.wart ?? 0) + dt) > 1.2) t.spiel('sitzen'); } else if (s.v > .3) w.wart = 0; } if (w.folge <= 0) { U.ctx.ui.toast({ de: `${w.name} hat genug gesehen und geht nach Hause.` }); w.hin(...g.platz(3), 2.4); g.x = t.x; g.z = t.zz; } return; }
    if (w.takt(dt, .2)) { const a = U.gefahren.find((a) => (a.art === 1 && a.v > 4 || a.art === 2 || a.art === 0 && a.v > 5) && hypot(a.x - t.x, a.z - t.zz) < 13); if (a && !(w.bellt > 0) && random() < .6) { w.bellt = zuf(1.4, 3); w.ax = a; w.geht = false; } }
    if (w.bellt > 0) { w.bellt -= dt; steh(w, dt); schau(w, w.ax.x, w.ax.z, dt, 6); t.spiel('rufen'); if ((w.wau = (w.wau ?? 0) - dt) < 0) { w.wau = .74; U.laut('bark', t.x, t.y, t.zz, .7, 1.05 / Math.sqrt(w.gross), .1); } if (w.bellt <= 0) { t.spiel('idle'); w.u = 1; } return; }
    if (d < 8 && s.fuss && s.v < 3.5 && !w.gruess && hypot(s.x - g.x, s.z - g.z) < g.r + 8) { w.gruess = true; w.hin(s.x + (t.x - s.x) / d * 1.1, s.z + (t.zz - s.z) / d * 1.1, 3); w.freude = true; t.spiel('idle'); } if (d > 20) w.gruess = false;
    if (w.geht) { if (gehe(w, dt, w.zx, w.zz, w.tempo, { dreh: 6 })) { w.geht = false; if (w.freude) { t.spiel('froh'); w.u = 3.5; w.freude = false; U.laut('bark', t.x, t.y, t.zz, .4, 1.2); } else { t.spiel(random() < .5 ? 'grasen' : 'idle'); w.u = zuf(2, 5); } } return; } steh(w, dt); if (d < 2.5) schau(w, s.x, s.z, dt, 3); if (w.u > 0) return;
    const q = random(); if (q < .45) { t.spiel('idle'); w.hin(...g.frei(), zuf(.9, 2.6)); } else if (q < .65) { t.spiel('sitzen'); w.u = zuf(5, 12); } else if (q < .8) { t.spiel('liegen'); w.u = zuf(8, 20); } else if (q < .9) { t.spiel('schuetteln', { once: true, dauer: 1 }); w.u = 1.5; } else { t.spiel('grasen'); w.u = 3; }
  },
  huhn(U, w, dt, g) {
    const t = w.t; w.u -= dt; if (w.zust === 'flucht') { if (random() < dt * 3) w.zx += zuf(-2, 2); if (gehe(w, dt, w.zx, w.zz, 2.6, { dreh: 9 }) || w.u < 0) { w.zust = 'ruhe'; w.geht = false; t.spiel('schuetteln', { once: true, dauer: .8 }); w.u = 1; } if (random() < dt * 2) U.fx.federn(t.x, t.y, t.zz, '#d9b48c', 1); return; }
    if (w.takt(dt, .14)) { const a = angst(U, w); if (a) { w.zust = 'flucht'; w.u = zuf(1.4, 2.6); w.zx = 0; const p = w.weiche(a.x, a.z, 6); w.hin(...p, 2.6); t.spiel('angriff'); U.laut('tier_gack', t.x, t.y, t.zz, .6, zuf(.95, 1.15), .25); U.fx.federn(t.x, t.y, t.zz, '#d9b48c', 2); return; } }
    if (w.streich > 0) { w.streich -= dt; steh(w, dt); return; } if (w.geht) { if (gehe(w, dt, w.zx, w.zz, .45)) { w.geht = false; w.u = zuf(2, 5); t.spiel('picken'); } return; } steh(w, dt); if (w.u > 0) return; const q = random(); if (q < .4) { t.spiel('scharren'); w.u = zuf(3, 7); } else if (q < .6) { t.spiel('picken'); w.u = zuf(2, 5); } else if (q < .9) { t.spiel('idle'); w.hin(...g.frei(), .45); } else { t.spiel('rufen', { once: true, dauer: 1.2 }); w.ruf(.35); w.u = 2; }
  },
  biber(U, w, dt, g) {
    const t = w.t; w.u -= dt;
    if (w.zust === 'unten') { t.v = 0; if (w.u < 0) { const p = wahl(g.pts); t.x = p[0]; t.zz = p[1]; w.aus = false; w.zust = 'ruhe'; w.geht = false; w.u = .5; U.fx.ring(t.x, g.wy, t.zz, 1.2); } return; }
    if (w.takt(dt, .15) && w.zust !== 'klatsch' && angst(U, w)) { if (t.lage === 'wasser') { w.zust = 'klatsch'; w.u = .5; t.spiel('klatsch', { neu: true }); return; } w.zust = 'rein'; const p = nahe(g.pts, t.x, t.zz); w.hin(...p, 2.4); t.spiel('idle'); }
    if (w.zust === 'klatsch') { t.y -= dt * (w.u < .3 ? .6 : 0); if (w.u < .32 && !w.kl) { w.kl = true; U.fx.platsch(t.x, g.wy, t.zz, 1.9); U.laut('splash', t.x, g.wy, t.zz, 1, 1.2, .3, 90); } if (w.u < 0) { w.kl = false; w.aus = true; w.zust = 'unten'; w.u = zuf(10, 20); } return; }
    if (w.zust === 'rein') { if (U.wasser(t.x, t.zz)) { t.lage = 'wasser'; w.zust = 'klatsch'; w.u = .5; t.y = g.wy - .15 * t.s; t.spiel('klatsch', { neu: true }); return; } gehe(w, dt, w.zx, w.zz, 2.4, { nass: true }); return; }
    if (t.lage === 'wasser') { if (w.geht) { if (schwimm(w, dt, w.zx, w.zz, w.tempo, .5)) { w.geht = false; if (w.raus) { t.lage = 'boden'; w.zust = 'raus'; } } } else { t.v *= exp(-dt); treib(w, dt); if (w.u < 0) { w.raus = random() < .4; const p = w.raus ? nahe(g.pts, g.ux, g.uz) : wahl(g.pts); w.hin(...p, .7); w.u = 2; } } return; }
    if (w.zust === 'raus') { if (gehe(w, dt, g.ux, g.uz, .6, { nass: true })) { w.zust = 'ruhe'; w.u = zuf(14, 30); t.spiel('nagen'); } return; }
    steh(w, dt); if (t.anim === 'nagen' && random() < dt * 2.5) { U.laut('tier_nagen', t.x, t.y, t.zz, .5, 1, .3, 40); } if (w.u < 0) { w.zust = 'rein2'; const p = nahe(g.pts, t.x, t.zz); w.hin(...p, .6); t.spiel('idle'); }
    if (w.zust === 'rein2') { if (U.wasser(t.x, t.zz)) { t.lage = 'wasser'; w.zust = 'ruhe'; w.geht = false; w.u = 0; U.fx.ring(t.x, g.wy, t.zz, 1); } else gehe(w, dt, w.zx, w.zz, .6, { nass: true }); }
  },
  frosch(U, w, dt, g) {
    const t = w.t; w.u -= dt;
    if (w.zust === 'sprung') { w.vy -= 7 * dt; t.x += w.vx * dt; t.y += w.vy * dt; t.zz += w.vz * dt; t.steig = w.vy; const nass = U.wasser(t.x, t.zz), y = nass ? g.wy : U.world.height(t.x, t.zz); if (w.vy < 0 && t.y <= y) { t.y = y; w.yz = y; if (nass) { U.fx.platsch(t.x, y, t.zz, .5); U.laut('tier_platsch', t.x, y, t.zz, .4, 1.3); w.aus = true; w.zust = 'unten'; w.u = zuf(8, 22); } else { w.zust = 'ruhe'; t.spiel('idle'); w.u = w.flieht ? .08 : zuf(3, 9); } } return; }
    if (w.zust === 'unten') { if (w.u < 0) { t.x = w.hx; t.zz = w.hz; t.y = w.yz = U.world.height(t.x, t.zz); w.aus = false; w.flieht = false; w.zust = 'ruhe'; t.spiel('idle'); w.u = zuf(2, 5); } return; }
    if (w.takt(dt, .12)) { if (angst(U, w)) { w.flieht = true; w.u = 0; } } if (w.u > 0) { t.v = 0; return; }
    if (w.flieht || random() < .25) { const p = w.flieht ? nahe(g.pts, t.x, t.zz) : [w.hx + zuf(-.6, .6), w.hz + zuf(-.6, .6)], a = atan2(p[0] - t.x, p[1] - t.zz), v = w.flieht ? 1.7 : .8; w.vx = sin(a) * v; w.vz = cos(a) * v; w.vy = w.flieht ? 2.1 : 1.3; t.heading = atan2(-w.vx, -w.vz); w.zust = 'sprung'; t.spiel('sprung'); return; }
    if (U.stunde > 17 || U.stunde < 7 || random() < .25) { w.ruf(.5); t.spiel('rufen', { once: true, dauer: .9 }); } w.u = zuf(2.5, 9);
  },
  // Störche: Nest, klappern, zur Wiese, stochern, heim
  storch(U, w, dt, g) {
    const t = w.t, n = g.nest; w.u -= dt; const V = 9.5;
    if (w.zust === 'nest') { t.y = n.y; t.v = 0; if (w.jung) { if (w.u < 0) { t.spiel(wahl(['idle', 'fluegeln', 'putzen', 'rufen', 'idle']), { once: true, dauer: 2.2 }); w.u = zuf(3, 8); } return; } if (w.u < 0) { const q = random(); if (q < .45) { t.spiel('rufen', { neu: true, dauer: 2.5 }); U.laut('tier_klappern', t.x, t.y, t.zz, .9, zuf(.95, 1.08), .6, 160); w.u = zuf(5, 12); } else if (q < .6) { t.spiel('putzen', { dauer: 4 }); w.u = 6; } else if (q < .8 && !g.l.some((o) => o !== w && !o.jung && o.zust !== 'nest') && !U.nachtruhe && U.wetter !== 'storm') { w.zust = 'weg'; w.wiese = g.wiese(); w.k = 0; abheben(w, null, .8); U.laut('tier_fluegel', t.x, t.y, t.zz, .5, .7); } else { t.spiel('idle'); w.u = zuf(4, 9); } } return; }
    if (w.zust === 'weg') { const [x, z] = w.wiese, y = U.world.height(x, z), d = hypot(x - t.x, z - t.zz); if (d > 38) fliege(w, dt, x, max(y + 16, n.y + 5), z, V); else if (fliege(w, dt, x, y, z, V, true)) { t.lage = 'boden'; w.zust = 'wiese'; w.zeit = zuf(35, 80); w.u = 2; w.geht = false; w.yz = y; } return; }
    if (w.zust === 'heim') { const d = hypot(n.x - t.x, n.z - t.zz); if (d > 24) fliege(w, dt, n.x, n.y + 7, n.z, V); else if (fliege(w, dt, n.x + w.nx, n.y, n.z + w.nz, V, true)) { t.lage = 'boden'; w.zust = 'nest'; w.u = zuf(3, 6); for (const o of g.l) if (o.zust === 'nest' && !o.jung) o.t.spiel('rufen', { neu: true, dauer: 2.5 }); U.laut('tier_klappern', t.x, t.y, t.zz, 1, 1, .6, 160); } return; }
    if (w.takt(dt, .2) && angst(U, w) || (w.zeit -= dt) < 0) { w.zust = 'heim'; w.geht = false; abheben(w, null, .9); U.laut('tier_fluegel', t.x, t.y, t.zz, .6, .7); return; }
    if (w.geht) { if (gehe(w, dt, w.zx, w.zz, .7, { dreh: 2 })) { w.geht = false; t.spiel(random() < .65 ? 'picken' : 'wachsam', { neu: true, dauer: 1.35 }); w.u = 1.5; } return; } steh(w, dt); if (w.u < 0) { t.spiel('idle'); w.hin(t.x + zuf(-6, 6), t.zz + zuf(-6, 6), .7); w.u = 2; }
  },
};

// ---------------------------------------------------------------- Helfer der Hirne
function sicher(U, x, z, r) { for (const g of U.gefahren) if ((g.art !== 0 || g.v > 1.5) && hypot(g.x - x, g.z - z) < r) return false; return hypot(U.s.x - x, U.s.z - z) > r * .55; }
function landeAn(w, x, y, z, danach) { w.lx = x; w.ly = y; w.lz = z; w.danach = danach; w.zust = 'landen'; if (w.t.lage !== 'luft') { w.t.lage = 'luft'; w.vy = 2; w.t.spiel('idle'); } }
function runde(U, g, heftig) { if (g.flug && g.flug.t > 0) { g.flug.heftig ||= heftig; return; } const r = heftig ? zuf(15, 20) : zuf(9, 13); if (!g.hoch) g.hoch = U.dach(g.x, g.z, 15); g.flug = { x: g.x, z: g.z, r, y: max(g.hoch + 2.5, g.y + 8) + random() * 2, w: random() * TAU, dir: random() < .5 ? 1 : -1, v: g.l[0]?.t.art.mass.flug ?? 8, t: 14, heftig }; }
/** Welle: die Nachbarn reißt es mit */
export function auf(U, w, a) { const g = w.g, heftig = a.art > 0 || a.v > 3.2; runde(U, g, heftig); const f = g.flug; if (f.t < 3) f.t = 12; for (const o of g.l) { if (o.zust !== 'ruhe' && o.zust !== 'dach') continue; const d = hypot(o.t.x - w.t.x, o.t.zz - w.t.zz); if (o === w || d < (heftig ? 16 : 2.6) * (.7 + random() * .6)) { o.zust = 'start'; o.von = a; o.u = d * .035 + random() * .1; } } if (heftig) U.laut('tier_fluegel', w.t.x, w.t.y, w.t.zz, 1, .9, .3, 80); }
function flucht(o, a, u) { o.zust = 'flucht'; o.eile = zuf(.85, 1.1); o.u = u; o.t.spiel('idle'); const p = o.weiche(a.x, a.z, 12); o.hin(...p, 4); }
function trenne(w, g, d) { const t = w.t; for (const o of g.l) { if (o === w || o.hund) continue; const dx = t.x - o.t.x, dz = t.zz - o.t.zz, q = hypot(dx, dz); if (q < d && q > .001) { const f = (d - q) * .12; t.x += dx / q * f; t.zz += dz / q * f; } } }
export function schwimm(w, dt, x, z, v, nah = .4) { const t = w.t, U = w.U, dx = x - t.x, dz = z - t.zz, d = hypot(dx, dz); if (d < nah) return true; const a = wk(atan2(-dx, -dz) - t.heading); t.heading += klemm(a, -2.6 * dt, 2.6 * dt); t.v += (v * max(.12, cos(min(abs(a), 1.5))) - t.v) * (1 - exp(-2.4 * dt)); if (t.anim !== 'idle' && t.anim !== 'drohen' && t.anim !== 'rufen' && t.anim !== 'tragen') t.spiel('idle'); return treib(w, dt) || false; }
/** gleiten auf dem Wasser, Kielwelle; true, wenn das Ufer kommt */
function treib(w, dt) { const t = w.t, U = w.U, s = t.v * dt, nx = t.x - sin(t.heading) * s, nz = t.zz - cos(t.heading) * s, y = w.g.wy - t.art.mass.tief * t.s; t.y += (y - t.y) * (1 - exp(-8 * dt)); if (t.pitch) t.pitch *= exp(-6 * dt); if (!U.wasser(nx - sin(t.heading) * w.r * .8, nz - cos(t.heading) * w.r * .8)) { t.v *= .5; t.heading += dt * 2; return true; } t.x = nx; t.zz = nz; if ((w.welle = (w.welle ?? random()) - dt * (.6 + t.v * 1.6)) < 0) { w.welle = 1; if (t.v > .15 && hypot(U.s.x - t.x, U.s.z - t.zz) < 45) U.fx.ring(t.x + sin(t.heading) * w.r * .7, w.g.wy, t.zz + cos(t.heading) * w.r * .7, w.r * 2.6, .28); } return false; }
function fern(g, a) { let b = g.pts[0], m = -1; for (const p of g.pts) { const d = min(18, hypot(p[0] - a.x, p[1] - a.z)) + random() * 3; if (d > m) { m = d; b = p; } } return b; }
export function nahe(l, x, z) { let b = l[0], m = 1e9; for (const p of l) { const d = hypot(p[0] - x, p[1] - z); if (d < m) { m = d; b = p; } } return b; }
function waldwaerts(U, t, a) { let b = [t.x, t.zz], m = -1e9; for (let i = 0; i < 12; i++) { const w = i / 12 * TAU, x = t.x + sin(w) * 22, z = t.zz + cos(w) * 22, c = U.world.classAt(x, z), q = hypot(x - a.x, z - a.z) + (c === 2 || c === 13 ? 9 : c === 8 || c === 6 || c === 7 || c === 11 ? -40 : 0) + random() * 5; if (q > m) { m = q; b = [x, z]; } } return b; }
export function koppelPunkt(k, u, v) { const c = cos(k.rot), s = sin(k.rot); return [k.x + u * c + v * s, k.z - u * s + v * c]; }
/** Ziel innerhalb der Koppel halten */
function halt(g, [x, z]) { const k = g.koppel; if (!k) return [x, z]; const c = cos(k.rot), s = sin(k.rot), dx = x - k.x, dz = z - k.z, u = klemm(dx * c - dz * s, -k.w / 2 + 1.5, k.w / 2 - 1.5), v = klemm(dx * s + dz * c, -k.d / 2 + 1.5, k.d / 2 - 1.5); return koppelPunkt(k, u, v); }
export function laufRunde(w, dauer, v) { const k = w.g.koppel, c = cos(k.rot), s = sin(k.rot), dx = w.t.x - k.x, dz = w.t.zz - k.z; w.zust = 'runde'; w.u = dauer; w.tempo = v; w.wa = atan2((dx * s + dz * c) / k.d, (dx * c - dz * s) / k.w) + .5; w.t.spiel('idle'); }
function huete(U, w, dt, g) {
  const t = w.t, s = U.s, d = hypot(s.x - t.x, s.z - t.zz); t.blick = d < 10 ? { x: s.x, y: s.y + 1.4, z: s.z } : { x: g.x, y: t.y + .5, z: g.z }; if (w.streich > 0) { w.streich -= dt; steh(w, dt); schau(w, s.x, s.z, dt, 3); return; }
  if (w.zust === 'kreis') { w.wa += dt * 6.4 / (g.r + 5) * w.dir; gehe(w, dt, g.x + cos(w.wa) * (g.r + 5), g.z + sin(w.wa) * (g.r + 5), 7, { dreh: 6, nah: .01 }); if (w.takt(dt, .25)) for (const o of g.l) if (!o.hund && o.zust === 'ruhe' && hypot(o.t.x - t.x, o.t.zz - t.zz) < 5.5) { o.t.spiel('idle'); o.hin(...g.platz(g.r * .5), 1.9); if (random() < .2) o.ruf(.6); } if ((w.wau = (w.wau ?? 0) - dt) < 0) { w.wau = zuf(1.2, 2.6); U.laut('bark', t.x, t.y, t.zz, .6, 1.1, .2, 110); } if (w.u < 0) { w.zust = 'ruhe'; w.hin(g.hx, g.hz, 3.2); } return; }
  if (w.geht) { if (gehe(w, dt, w.zx, w.zz, w.tempo, { dreh: 6 })) { w.geht = false; t.spiel('liegen'); w.u = zuf(9, 20); } return; } steh(w, dt); if (w.u < 0) { w.zust = 'kreis'; w.wa = atan2(t.zz - g.z, t.x - g.x); w.dir = random() < .5 ? 1 : -1; w.u = zuf(7, 13); t.spiel('idle'); }
}

// ---------------------------------------------------------------- Schwan gegen Mensch
export function drohe(U, w) { w.zust = 'drohen'; w.u = 1.15; w.geht = false; w.sx = w.t.x; w.sz = w.t.zz; w.t.spiel('drohen'); U.laut('tier_fauchen', w.t.x, w.t.y, w.t.zz, .9, 1 / w.gross, .6); U.fx.zeichen(w.t.kopfOrt(U.V, .25), 'ruf', '#ff6b3d'); }
export function zwick(U, w) {
  const name = w.martin;
  const { player, cam, ui } = U.ctx, t = w.t, dx = U.s.x - t.x, dz = U.s.z - t.zz, d = hypot(dx, dz) || 1; if (player.mode === 'foot') player.launch?.(dx / d * 4.4, 3.1, dz / d * 4.4); cam.shake?.(.35); U.laut('hit', U.s.x, U.s.y, U.s.z, .7, 1.2); U.laut('tier_fauchen', t.x, t.y, t.zz, 1, 1.15, 0); U.fx.federn(U.s.x, U.s.y + .6, U.s.z, '#f6f3ec', 7);
  U.zwicks = (U.zwicks ?? 0) + 1; w.pause = U.ctx.time.now + 9; const n = U.ctx.save.get('tiere.zwick', 0) + 1; if (name) U.ctx.save.set('tiere.zwick', n); ui.toast?.({ de: name ? (n === 1 ? 'Martin hat dich gezwickt. Er macht das beruflich.' : `Martin ${n}, du 0.`) : wahl(['Ein Schwan. Kein Kuscheltier.', 'Gezwickt. Vom Wappentier der schlechten Laune.', 'Das war sein Teich. War er schon immer.']) }); U.ctx.bus.emit('animal:zwick', { martin: !!name, n });
}
/** drohen -> jagen -> triumphieren -> heim. Läuft auch für Martin. */
export function jagd(U, w, dt, g) {
  const name = w.martin, t = w.t, s = U.s, d = hypot(s.x - t.x, s.z - t.zz);
  if (w.zust === 'drohen') { t.v *= exp(-3 * dt); schau(w, s.x, s.z, dt, 5); t.blick = null; if (w.u < 0) { if (d > 8.5 || !s.frei) { w.zust = 'heim'; } else { w.zust = 'jagen'; w.u = zuf(5, 7.5); t.spiel('angriff'); } } return; }
  if (w.zust === 'jagen') { landNass(U, w, g, dt); t.blick = null; if (t.lage === 'wasser') { schwimmFrei(w, dt, s.x, s.z, 2.6); if (random() < dt * 9) U.fx.platsch(t.x, g.wy, t.zz, .5); } else gehe(w, dt, s.x, s.z, 4.1 * (name ? 1.08 : 1), { nass: true, dreh: 6, nah: .5 }); if (random() < dt * 1.6) U.laut('tier_fauchen', t.x, t.y, t.zz, .8, 1 / w.gross, .7); if (d < 1.15 + t.s * .1 && abs(s.y - t.y) < 1.6 && s.frei) { zwick(U, w); w.zust = 'triumph'; w.u = 2.2; t.spiel('fluegeln'); return; } if (w.u < 0 || !s.fuss || !s.frei || hypot(t.x - w.sx, t.zz - w.sz) > 17) { w.zust = 'triumph'; w.u = 1.6; w.pause = U.ctx.time.now + 5; t.spiel('fluegeln'); } return; }
  if (w.zust === 'triumph') { steh(w, dt); landNass(U, w, g, dt); if (w.u < 0) { w.zust = 'heim'; U.laut('quack', t.x, t.y, t.zz, .6, .55); } return; }
  if (w.zust === 'heim') { const p = nahe(g.pts, w.sx ?? t.x, w.sz ?? t.zz); if (t.anim !== 'idle') t.spiel('idle'); landNass(U, w, g, dt); if (t.lage === 'wasser' ? schwimmFrei(w, dt, ...p, .8) : gehe(w, dt, ...p, .8, { nass: true, nah: .5 })) { w.zust = 'ruhe'; w.u = 2; w.geht = false; } }
}
/** Wechsel zwischen Ufer und Wasser */
export function landNass(U, w, g, dt) { const t = w.t; if ((w.i + U.ctx.time.frame) % 3) return; const n = U.wasser(t.x, t.zz) && U.world.height(t.x, t.zz) < g.wy - .12; if (n && t.lage !== 'wasser') { t.lage = 'wasser'; U.fx.platsch(t.x, g.wy, t.zz, .9); U.laut('tier_platsch', t.x, t.y, t.zz, .5); } else if (!n && t.lage === 'wasser') { t.lage = 'boden'; w.yz = t.y; } }
export function schwimmFrei(w, dt, x, z, v) { const t = w.t, dx = x - t.x, dz = z - t.zz, d = hypot(dx, dz); if (d < .5) return true; const a = wk(atan2(-dx, -dz) - t.heading); t.heading += klemm(a, -3 * dt, 3 * dt); t.v += (v - t.v) * (1 - exp(-3 * dt)); t.x -= sin(t.heading) * t.v * dt; t.zz -= cos(t.heading) * t.v * dt; t.y += (w.g.wy - t.art.mass.tief * t.s - t.y) * (1 - exp(-7 * dt)); if ((w.welle = (w.welle ?? 1) - dt * (.6 + t.v * 1.6)) < 0) { w.welle = 1; w.U.fx.ring(t.x, w.g.wy, t.zz, w.r * 2.6, .3); } return false; }
export { zuf, wahl, wk, klemm };
