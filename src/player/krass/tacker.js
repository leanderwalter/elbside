// Thesentacker: rasend schnell Nägel mit Zetteln, jeder zwölfte ist ein Plakat (1,5 m, rummst, schubst Autos). In Wand, Boden und Blech bleibt der Zettel stecken (lib-zettel.js), Leute hängen am Ärmel an der Wand oder kleben mit den Schuhen am Boden, dann fallen sie um.
import * as THREE from 'three';
import { Zettel } from './lib-zettel.js';
const { sin, cos, hypot, atan2, min, max, exp, random, PI } = Math, V = THREE.Vector3, rr = (a, b) => a + random() * (b - a), aus = (l) => l[random() * l.length | 0], wk = (a) => atan2(sin(a), cos(a)), TEMPO = 85, HOECHST = 6, LOHN = 3, PLAKAT = 12;
const O = new V(), D = new V(), P = new V(), T = new V(), MI = new THREE.Matrix4(), KREM = [.93, .84, .62], BUNT = [KREM, [1, .76, .19], [.62, .8, .89], [1, .62, .54]], WEISS = [2.2, 2, 1.5], STAUB = [.62, .56, .46], LUFT = [.95, .96, 1], SPUR = [1.5, 1.35, 1], STRICH = 1, STERN = 2, FETZEN = 6;
const WAND = ['Ich häng hier nur kurz ab.', 'Das war mein gutes Hemd!', 'Bin ich jetzt ein Aushang?', 'Kann mich mal wer abnehmen?', 'So wollte ich nie berühmt werden!', 'Hängt das gerade?', 'Ich bin doch keine Pinnwand!'], BODEN = ['Meine Schuhe! Die sind fest!', 'Ich steh dazu. Notgedrungen.', 'Wer nagelt denn hier Leute an?!', 'Ich komm hier nicht weg!', 'Die waren im Angebot!'];
const TUERORT = [-375.6, -1], LOB = ['95 Thesen, 95 Treffer. Die Druckerei bittet um eine Pause.', '95 von 95. Der letzte Wittenberger, der so fleißig war, steht heute auf dem Markt.', 'Magazin leer, Wand voll. Der Tapezierer kündigt.', '95 Stück. Die Stadt dankt für die kostenlose Plakatierung.', '95! Das liest doch kein Mensch. Aber schön ist es.'], TUER = 'Der Platz ist seit 1517 vergeben. Versuch es mal am Bauzaun.';

export default class Tacker {
  constructor(ctx, waffe) { this.ctx = ctx; this.w = waffe; this.z = new Zettel(ctx); this.l = []; this.h = []; this.zahl = this.nr = 0; this.autoT = this.tonT = this.redeT = this.tuerT = 0; ctx.audio?.preload?.(['tacker', 'tacker_laden', 'tacker_treffer', 'tacker_ratsch']); }
  get aktiv() { return this.l.length > 0 || this.h.length > 0 || this.z.lebt; }
  vor() { return true; }
  weg() {}
  leer() { while (this.h.length) this._frei(this.h.length - 1); this.l.length = 0; this.z.leeren(); }

  schuss({ von, nach, richtung, H }) {
    const gross = ++this.nr % PLAKAT === 0, n = P.subVectors(nach, von).length(), sek = max(.02, n / TEMPO), z = this.z.wirf(von, nach, sek, gross ? 1.25 : .46), R = this.w.bild?.teile; if (this.l.length > 40) this._an(this.l.shift()); const Q = { ...H }; if (H.v?.object3d) { H.v.object3d.updateWorldMatrix(true, false); Q.lage = new V().copy(nach).applyMatrix4(MI.copy(H.v.object3d.matrixWorld).invert()); } /* fährt weiter, während der Nagel fliegt */ this.l.push({ z, nr: z.nr, gross, t: sek, H: Q, dx: richtung.x, dy: richtung.y, dz: richtung.z, x: nach.x, y: nach.y, z0: nach.z });
    if (gross) { const { ctx } = this; ctx.cam?.shake?.(.3); ctx.audio?.play?.('boeller', { pos: von, vol: .3, rate: 1.9 }); } if (!R) return; const d = richtung, k = gross ? 2 : 1;
    for (let i = 0; i < 3 * k; i++) { const v = rr(3, 8) * k; R.neu({ x: von.x, y: von.y, z: von.z, vx: d.x * v + rr(-2, 2), vy: d.y * v + rr(.2, 2.6), vz: d.z * v + rr(-2, 2), t: rr(.6, 1.2), g: 3.2, zug: 2.8, gr: rr(.07, .13), bild: FETZEN, f: aus(BUNT), vd: rr(-16, 16) }); } // Papierschnipsel
    R.neu({ x: von.x + d.x * .08, y: von.y + d.y * .08, z: von.z + d.z * .08, t: .05, gr: .55 * k, bild: STERN, glut: 1, f: WEISS, a: .9 }); { const s = rr(1.4, 2.8), g = this.ctx.player.vehicle ? von.y - 1.3 : (this.ctx.player.pos.y ?? von.y - 1.4) + .03; R.neu({ x: von.x - d.x * .25, y: von.y + .04, z: von.z - d.z * .25, vx: d.z * s + rr(-.4, .4), vy: rr(1.2, 2.6), vz: -d.x * s + rr(-.4, .4), g: 3.4, zug: 1.5, t: rr(1.6, 2.6), gr: rr(.13, .2) * (this.w.bild.ich ? .55 : 1), bild: FETZEN, f: aus(BUNT), vd: rr(-9, 9), boden: g }); } /* Abrisse segeln nach links weg */ for (let i = 0; i < k; i++) R.neu({ x: von.x + d.x * .2, y: von.y + d.y * .2, z: von.z + d.z * .2, vx: d.x * 5 + rr(-.6, .6), vy: d.y * 5 + rr(0, .6), vz: d.z * 5 + rr(-.6, .6), t: .34, zug: 5, gr: .14 * k, w: 1.3 * k, a: .4, f: LUFT }); // Druckluft
    const L = min(n * .8, gross ? 7 : 4.5), T0 = L / TEMPO; if (n > 2) R.neu({ x: von.x + d.x * L * .5, y: von.y + d.y * L * .5, z: von.z + d.z * L * .5, vx: d.x * TEMPO, vy: d.y * TEMPO, vz: d.z * TEMPO, t: max(.03, sek - T0 * .5), zieh: T0, gr: gross ? .3 : .11, bild: STRICH, a: .75, glut: 1, f: SPUR }); R.netz.visible = true; // Strich hinterm Zettel, damit man ihn fliegen sieht
  }
  update(dt) {
    this.autoT -= dt; this.tonT -= dt; this.redeT -= dt; this.tuerT -= dt; if (!(dt > 0)) return; for (let i = 0; i < this.l.length; i++) if ((this.l[i].t -= dt) <= 0) { const b = this.l[i]; this.l.splice(i--, 1); this._an(b); } for (let i = this.h.length - 1; i >= 0; i--) this._haengt(i, dt); this.z.update(dt);
  }

  // --- Einschlag ---
  _zaehlt() { if (++this.zahl < 95) return; this.zahl = 0; const { ui, save, audio } = this.ctx; save?.addMoney?.(LOHN, 'thesen'); audio?.play?.('success', { vol: .5 }); ui?.toast?.({ de: aus(LOB) }, { icon: 'hammer', ms: 5200 }); }
  _klack(x, y, z, nx, ny, nz, blech, gross) {
    const pos = { x, y, z }, R = this.w.bild?.teile; if (this.tonT <= 0) { this.tonT = .05; this.ctx.audio?.play?.(blech ? 'tacker_blech' : 'tacker_treffer', { pos, vol: .8 }); } if (!R) return; R.neu({ x: x + nx * .06, y: y + ny * .06, z: z + nz * .06, t: .08, gr: gross ? 1.7 : .6, bild: STERN, glut: 1, f: WEISS, a: .85 }); if (gross) { this.ctx.audio?.play?.('thud', { pos, vol: 1, rate: .75 }); this.ctx.audio?.play?.('tacker_ratsch', { pos, vol: .5, rate: 1.6 }); }
    for (let i = 0; i < (gross ? 5 : 1); i++) R.neu({ x: x + nx * .08 + rr(-.2, .2) * (gross ? 2.5 : .5), y: y + ny * .08 + rr(-.2, .2) * (gross ? 2.5 : .5), z: z + nz * .08 + rr(-.2, .2) * (gross ? 2.5 : .5), vx: nx * 1.4, vy: ny * 1.4 + .2, vz: nz * 1.4, t: rr(.4, .8), zug: 2.4, gr: gross ? .34 : .16, w: .7, a: .5, f: STAUB }); // Putz
    for (let i = 0; i < (gross ? 14 : 4); i++) if (!blech) R.neu({ x, y, z, vx: nx * rr(1, 4) + rr(-2, 2), vy: ny * 3 + rr(-.2, 3), vz: nz * rr(1, 4) + rr(-2, 2), t: rr(.6, 1.3), g: 4, zug: 1.6, gr: rr(.08, .15), bild: FETZEN, f: aus(BUNT), vd: rr(-14, 14) }); for (let i = 0; i < 3; i++) R.neu({ x, y, z, vx: nx * rr(1, 2.6) + rr(-1, 1), vy: ny * 2 + rr(-.2, 1.4), vz: nz * rr(1, 2.6) + rr(-1, 1), t: rr(.3, .6), g: 6, gr: rr(.014, .03), bild: 4, f: blech ? [2, 1.5, .7] : STAUB, glut: blech ? 1 : 0, vd: rr(-14, 14) }); R.netz.visible = true;
  }
  _boden(b, x, z, y0) { const W = this.ctx.world, g = W.ground(x, z, y0, .4); this._zettel(b, { x, y: g.y + (g.kind === 'terrain' ? this.ctx.peds?.belag?.(x, z) ?? 0 : 0), z, nx: 0, ny: 1, nz: 0, oben: { x: b.dx, z: b.dz }, g: b.gross ? 1.3 : rr(.44, .56) }); }
  _zettel(b, o) { return this.z.steck(b.z, { ...o, nr: b.nr }); }
  _an(b) {
    const { ctx, w } = this, { H } = b, pos = { x: b.x, y: b.y, z: b.z0 }, e = { art: H.art, ...pos }; if (H.figur) w._duck(H.figur); if (!H.art || w._schule(b.x, b.z0)) return this.z.los(b.z); D.set(b.dx, b.dy, b.dz);
    if (H.stoff === 'wasser') { this.z.los(b.z); ctx.player.fx?.splash?.(pos.x, pos.y, pos.z, .12); ctx.audio?.play?.('splash', { pos, vol: .2, rate: 1.7 }); return; }
    if (H.art === 'tier') { this._boden(b, pos.x - b.dx * .5, pos.z - b.dz * .5, pos.y + .4); w._tier(H, pos); ctx.bus.emit('waffe:treffer', e); return; }
    if (H.art === 'ped') { this._mensch(b, H.ped, e); this._zaehlt(); return; }
    if (H.art === 'auto') {
      const v = H.v; if (v.removed) return this.z.los(b.z); const o = v.object3d; T.set(H.nx, H.ny, H.nz); P.set(b.x, b.y, b.z0); if (H.lage) P.copy(H.lage).applyMatrix4(o.matrixWorld); let da = null; try { da = w.bild?._blech?.(o, P, T); } catch { /* dann eben die Kiste */ } if (da !== null || !w.bild) this._zettel(b, { x: P.x, y: P.y, z: P.z, nx: T.x, ny: T.y, nz: T.z, an: o, g: b.gross ? .8 : rr(.36, .46), wind: 1.5, lebt: () => !v.removed }); else this.z.los(b.z);
      this._klack(P.x, P.y, P.z, T.x, T.y, T.z, true, b.gross); if (b.gross) w.flug.stoss(v, b.dx * 1.1 * min(1, 1300 / v.mass), .35, b.dz * 1.1 * min(1, 1300 / v.mass), P.x, P.y, P.z); w.treffT = .1; if (this.autoT <= 0) { this.autoT = .7; e.v = v; w._auto(v); ctx.bus.emit('waffe:treffer', e); } this._zaehlt(); return;
    }
    if (H.art === 'moebel') { ctx.furniture?.knock?.(pos.x, pos.z, .5, b.dx * 2, b.dz * 2); this._klack(pos.x, pos.y, pos.z, H.nx, 0, H.nz); this._boden(b, pos.x, pos.z, pos.y); this._zaehlt(); return; }
    const l = hypot(H.nx, H.ny, H.nz) || 1, nx = H.nx / l, ny = H.ny / l, nz = H.nz / l; this._zettel(b, { x: pos.x, y: pos.y, z: pos.z, nx, ny, nz, oben: { x: b.dx, z: b.dz }, g: b.gross ? rr(1.35, 1.6) : rr(.48, .66) }); this._klack(pos.x, pos.y, pos.z, nx, ny, nz, H.stoff === 'metall', b.gross); if (this.tuerT <= 0 && !ctx.nurRaum) { if (hypot(pos.x - TUERORT[0], pos.z - TUERORT[1]) < 3.2 && ny < .5) { this.tuerT = 60; ctx.ui?.toast?.({ de: TUER }, { ms: 4600 }); } } this._zaehlt();
  }

  // --- Leute ---
  _mensch(b, q, e) {
    const { ctx, w } = this; if (!w._trifft(q) || w._schule(q.pos.x, q.pos.z)) return this._boden(b, q.pos.x - b.dx * .6, q.pos.z - b.dz * .6, q.pos.y + .5); w.treffT = .22; const y = q.pos.y, G = q.groesse ?? 1.75; this._klack(q.pos.x, e.y, q.pos.z, -b.dx, 0, -b.dz, false, b.gross);
    if (q.gast) { e.gast = q.gast; e.art = 'gegner'; q.gast.getroffen(D, P.set(e.x, e.y, e.z)); this._boden(b, q.pos.x + b.dx * .3, q.pos.z + b.dz * .3, y + .5); ctx.bus.emit('waffe:treffer', e); return; } // Gäste des Weihnachtsmarkts und Gegner fallen selbst
    if (!(q.leute ? ctx.traffic.leute : ctx.peds).faellt(q, b.dx, b.dz)) return this._boden(b, q.pos.x, q.pos.z, y + .5); e.ped = q; if (q.polizist) e.art = 'polizist'; ctx.bus.emit('waffe:treffer', e); if (this.h.length >= HOECHST) this._frei(0);
    const f = q.figur ?? q.p, o3 = q.o3 ?? f?.object3d; if (!f?.play || !o3 || ctx.world.waterDepth(q.pos.x, q.pos.z) > .2) return this.z.los(b.z); const M = this._wand(q.pos.x, y, q.pos.z, b.dx, b.dz), S = q.leute ? ctx.traffic.leute.l : ctx.peds.tote, i = S.indexOf(q); if (i >= 0) S.splice(i, 1); // solange er hängt, bewegt ihn niemand sonst
    const h = { q, f, o3, L: q.liegen, t: 0, y, G, wand: M, von: { x: q.pos.x, z: q.pos.z, h: q.h ?? 0 }, dauer: M ? rr(2.6, 3.6) : rr(1.5, 2.1), seite: random() < .5 ? 1 : -1, b, s: random() * 6 }; h.lebt = q.leute ? () => !q.tot : () => q.tot && q.liegen === h.L; this.h.push(h); f.setSpeed?.(0); f.lookAt?.(null); f.face?.('staunen', 5); f.play(M ? 'chute' : 'balance', { fade: .12 });
    if (M) { h.nach = { x: M.x + M.nx * .17, z: M.z + M.nz * .17, h: atan2(-M.nx, -M.nz) }; this.z.los(b.z); ctx.audio?.play?.('whoosh', { pos: q.pos, vol: .4, rate: 1.3 }); } else { const c = cos(h.von.h), s = sin(h.von.h); for (const k of [1, -1]) this.z.steck(k > 0 ? b.z : this.z._neuText(), { x: q.pos.x + c * .13 * k - s * .2, y: y + .11, z: q.pos.z - s * .13 * k - c * .2, nx: 0, ny: 1, nz: 0, oben: { x: b.dx, z: b.dz }, g: .3, dreh: k * .3 }); this._ruf(h, BODEN); }
  }
  _ruf(h, L) { if (this.redeT > 0 || hypot(h.q.pos.x - this.ctx.player.pos.x, h.q.pos.z - this.ctx.player.pos.z) > 32) return; this.redeT = 1.6; h.f.say?.(aus(L), 2.4); }
  /** Wand hinter ihm, hoch genug zum Aufhängen: zwei Strahlen nebeneinander geben auch gleich ihre Richtung. -> { x, z, nx, nz } | null */
  _wand(x, y, z, dx, dz) {
    const W = this.ctx.world, n = hypot(dx, dz) || 1; dx /= n; dz /= n; let best = null; const strahl = (px, py, pz, ax, az) => { const r = W.raycast(O.set(px, py, pz), T.set(ax, 0, az), 3, { noTerrain: true }); return r?.collider && r.kind !== 'vehicle' && r.collider.type !== 'circle' && !/tree|hecke|fence|zaun/.test(r.collider.kind ?? '') ? r.dist : null; };
    for (const a of [0, .5, -.5, 1, -1]) { const ax = dx * cos(a) + dz * sin(a), az = dz * cos(a) - dx * sin(a), m = strahl(x, y + 1.95, z, ax, az); if (m == null || best && m > best.m - .3) continue; const l = strahl(x + az * .28, y + 1.4, z - ax * .28, ax, az), r = strahl(x - az * .28, y + 1.4, z + ax * .28, ax, az); if (l == null || r == null || Math.abs(l - r) > .7) continue; const ex = -az * .56 + ax * (r - l), ez = ax * .56 + az * (r - l), e = hypot(ex, ez); let nx = ez / e, nz = -ex / e; if (nx * ax + nz * az > 0) { nx = -nx; nz = -nz; } best = { m, x: x + ax * (l + r) / 2, z: z + az * (l + r) / 2, nx, nz }; } return best;
  }
  _haengt(i, dt) {
    const h = this.h[i], { q, f, o3, G } = h; h.t += dt; if (!h.lebt()) { this.h.splice(i, 1); return; } const vis = hypot(q.pos.x - this.ctx.camera.position.x, q.pos.z - this.ctx.camera.position.z) < 130; if (o3.visible !== vis) o3.visible = vis; f.setSpeed?.(0); /* jedes Bild, sonst hält people.js ihn beim Umfallen für frisch und stellt ihn hin */
    if (h.wand) { // fliegt an die Wand, hängt, zappelt, rutscht ab
      const k = min(1, h.t / .14), N = h.nach, M = h.wand, zap = exp(-1.1 * max(0, h.t - .14)), ab = max(0, h.t - h.dauer), x = h.von.x + (N.x - h.von.x) * k, z = h.von.z + (N.z - h.von.z) * k, y = h.y + .34 * min(1, h.t / .12) - min(.34, ab * ab * 9); o3.position.set(x, y, z); o3.rotation.set(0, h.von.h + wk(N.h - h.von.h) * k, sin(h.t * 15 + h.s) * .17 * zap, 'YXZ'); this._ort(h, x, y, z);
      if (k >= 1 && !h.fest) { h.fest = true; const tx = -M.nz, tz = M.nx; for (const s of [1, -1]) for (const [u, v, g, d] of [[.3, 1.72, .36, .22], [.21, .98, .3, -.12]]) { if (v < 1 && s !== h.seite) continue; this.z.steck(this.z._neuText(), { x: M.x + tx * u * s * G / 1.75, y: h.y + .34 + v * G / 1.75, z: M.z + tz * u * s * G / 1.75, nx: M.nx, ny: 0, nz: M.nz, g, dreh: -s * d }); } this._klack(M.x, h.y + 1.7, M.z, M.nx, 0, M.nz); this.ctx.audio?.play?.('thud', { pos: q.pos, vol: .7, rate: 1.1 }); this._ruf(h, WAND); }
      if (ab > 0 && !h.riss) { h.riss = true; this.ctx.audio?.play?.('tacker_ratsch', { pos: q.pos, vol: .9 }); } if (ab > .2) { this._frei(i); return; }
    } else { const k = min(1, h.t / h.dauer), w = sin(h.t * 7.5 + h.s) * .2 * (1 - k * .4), kipp = k > .8 ? (k - .8) * 2 : 0; o3.position.set(h.von.x, h.y, h.von.z); o3.rotation.set(w * .9 + kipp, h.von.h, cos(h.t * 5.2 + h.s) * .13, 'YXZ'); this._ort(h, h.von.x, h.y, h.von.z); if (k >= 1) { this._frei(i); return; } } // Stehaufmännchen
    f.update?.(dt);
  }
  _ort(h, x, y, z) { const q = h.q; if (q.leute) { q.x = x; q.z = z; q.y = y; } else { q.pos.x = q.mx = x; q.pos.z = q.mz = z; q.pos.y = y; } }
  /** zurück an seinen Besitzer (peds.js, traffic-leute.js), der ihn hinlegt */
  _frei(i) {
    const h = this.h[i], { q, f, o3 } = h, { peds, traffic } = this.ctx; this.h.splice(i, 1); if (!h.lebt()) return; let x = h.wand ? h.nach.x : h.von.x, z = h.wand ? h.nach.z : h.von.z; const M = h.wand, fx = M ? M.nx * .5 - M.nz * h.seite : h.b.dx, fz = M ? M.nz * .5 + M.nx * h.seite : h.b.dz, n = hypot(fx, fz) || 1; if (M) { x += M.nx * .2; z += M.nz * .2; } this._ort(h, x, h.y, z); o3.rotation.set(0, M ? h.nach.h : h.von.h, 0, 'YXZ');
    if (q.leute) { Object.assign(q, { liegt: .001, h: o3.rotation.y, h0: atan2(fx, fz), fx: fx / n * 1.3, fz: fz / n * 1.3 }); f.play('dead', { once: true, speed: 1.15 }); if (!traffic.leute.l.includes(q)) traffic.leute.l.push(q); return; }
    const L = q.liegen; Object.assign(L, { lauf: 0, faellt: 0, auf: false, ruht: false, fx: fx / n, fz: fz / n }); L.da.length = 0; q.h = o3.rotation.y; q.hz = atan2(fx, fz); q.boden = h.y; q.vx = q.vz = q.vy = q.tiltX = 0; if (!peds.tote.includes(q)) peds.tote.push(q); peds.verhalten.sacken(q);
  }
}
