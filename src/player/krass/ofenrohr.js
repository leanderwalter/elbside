// Ofenrohr: Rakete geradeaus, dicke Rauchfahne, Rückstrahl nach hinten. Bild und Wirkung des Einschlags: lib-wumms.js.
import * as THREE from 'three';
import { fertig } from '../waffe-bild.js';
import { wumms, HELL, RUSS, RAUCH } from './lib-wumms.js';
import { rakete } from './ofenrohr-bau.js';
const { hypot, min, max, random, sin, cos, atan2, asin, PI } = Math, rr = (a, b) => a + random() * (b - a), aus = (l) => l[random() * l.length | 0], O = new THREE.Vector3(), D = new THREE.Vector3(), V = new THREE.Vector3();
const HINTEN = ['Hinter dem Ofenrohr steht man nicht. Steht außen dran. In Sütterlin.', 'Vorn kommt die Rakete raus, hinten der Rest.', 'Heißluft von hinten. Der ist jetzt durch.'], WAND = ['Wand im Rücken, Feuer am Hintern. Lehrgeld.', 'Hinter dir war eine Wand. Vor dir jetzt auch gleich.'], NAH = ['So nah dran? Mutig. Kurz, aber mutig.'];
export default class {
  constructor(ctx, waffe) { this.ctx = ctx; this.w = waffe; this.l = []; this.pool = []; this.sagT = 0; const los = () => waffe.bild ? this._baue() : setTimeout(los, 250); los(); }
  _baue() {
    if (this.W) return; const { ctx } = this; this.W = wumms(ctx); const g = fertig(rakete()); for (let i = 0; i < 3; i++) { const n = new THREE.Mesh(g, this.w.bild.mat); n.name = 'ofenrohr:rakete'; n.castShadow = true; n.visible = false; n.raycast = () => {}; n.scale.setScalar(1.35); ctx.scene.add(n); this.pool.push(n); } ctx.programme?.vorrat?.(this.pool[0]); ctx.audio?.preload?.(['rakete', 'ofenrohr_laden', 'rakete_flug', 'rakete_knall']);
  }
  get aktiv() { return this.l.length > 0 || !!this.W?.aktiv; }
  weg() {}
  /** Fotomodus: Die Zeit steht, da pfeift auch nichts. Danach geht es weiter */
  _still() { for (const b of this.l) { b.ton?.stop?.(.1); b.ton = null; b.stumm = true; } }
  leer() { while (this.l.length) this._ende(this.l.length - 1); this.W?.leer(); }
  _ende(i) { const b = this.l[i]; b.n.visible = false; b.ton?.stop?.(.05); this.l[i] = this.l[this.l.length - 1]; this.l.pop(); }

  schuss({ von, nach, richtung: R, A, p, v }) {
    this._baue(); const { ctx } = this, n = this.pool.find((q) => !q.visible); if (!n) return; const y = p.y + (v ? 1.35 : 1.46), x = p.x + -R.z * .16, z = p.z + R.x * .16; // ab der Schulter: Beim Schuss aus der Hüfte steht die Mündung im ersten Bild noch unten
    const nah = hypot(nach.x - x, nach.y - y, nach.z - z), a = min(.75, max(.05, nah - .3)); D.copy(nach).sub(V.set(x, y, z)).normalize(); const s = 26, u = v?.vel; n.visible = true;
    this.l.push({ n, x: x + D.x * a, y: y + D.y * a, z: z + D.z * a, dx: D.x, dy: D.y, dz: D.z, s: s + (u ? max(0, u.x * D.x + u.y * D.y + u.z * D.z) : 0), tempo: A.tempo, weit: A.weit, r: A.radius, t: 0, weg: 0, rauch: 1.6, dreh: random() * 6, ph: random() * 6, ton: ctx.audio?.play?.('rakete_flug', { pos: { x, y, z }, vol: 1, loop: true }) }); this._stelle(this.l[this.l.length - 1]);
    this._strahl(x, y, z, p, v, R); void von;
  }
  /** Rückstrahl: Feuer und Qualm nach hinten; wer dort steht, fällt */
  _strahl(x, y, z, p, v, R) {
    const { ctx, W, w } = this, l = hypot(R.x, R.z) || 1, bx = -R.x, by = -R.y, bz = -R.z, X = x + bx * .75, Y = y + by * .75, Z = z + bz * .75, fx = ctx.vehicles?.fx; O.set(x, y, z); D.set(bx, by, bz); const h = ctx.world.raycast(O, D, 6), frei = h && h.collider?.data !== v ? h.dist : 6, k = min(1, frei / 4);
    for (let i = 0; i < 9; i++) { const s = rr(9, 24) * k; W.ballen({ x: X, y: Y, z: Z, vx: bx * s + rr(-1.8, 1.8), vy: by * s + rr(-.8, 1.8), vz: bz * s + rr(-1.8, 1.8), zug: 4.6, schrumpft: true, t: rr(.28, .5), r0: .16, r1: rr(.42, .78), heiss: 1.5, kalt: .45, f: RAUCH, weg: .35, dehn: .7, auf: .04 }); }
    for (let i = 0; i < 11; i++) { const s = rr(6, 24) * k, a = rr(0, 6.28); W.ballen({ x: X + bx * .3, y: Y, z: Z + bz * .3, vx: bx * s + cos(a) * 1.7, vy: by * s + rr(-.4, 1.4), vz: bz * s + sin(a) * 1.7, zug: 3.4, g: -.5, schrumpft: true, t: rr(.7, 1.5), r0: .24, r1: rr(.6, 1.15), heiss: .5, kalt: .3, f: i % 3 ? HELL : RAUCH, weg: .2, warte: rr(0, .06) }); }
    for (let i = 0; i < 16; i++) { const s = rr(8, 22) * k; fx?.puff?.({ x: X, y: Y, z: Z, vx: bx * s + rr(-2.5, 2.5), vy: by * s + rr(-1, 3), vz: bz * s + rr(-2.5, 2.5), life: rr(.3, .8), s0: .09, s1: .03, color: '#ffc061', a: 1, add: true, glow: 5, g: 8, drag: 1.4 }); }
    const vor = this.w._schule(X + bx * 4, Z + bz * 4); if (!vor) for (const q of [...w._ziele()]) { const dx = q.pos.x - x, dz = q.pos.z - z, d = hypot(dx, dz); if (d < .4 || d > min(5.2, frei + .4) || Math.abs(q.pos.y - p.y) > 1.6 || (dx * bx + dz * bz) / d / l < .86 || w._schule(q.pos.x, q.pos.z) || !w._trifft(q)) continue; this._um(q, bx / l, bz / l); if (this.sagT <= 0) { this.sagT = 8; ctx.ui.toast?.({ de: aus(HINTEN) }); } }
    if (!vor) for (const e of [1.4, 3, 4.6]) if (e < frei) ctx.furniture?.knock?.(p.x + bx * e, p.z + bz * e, .8, bx * 7, bz * 7);
    const P = ctx.player; if (frei < 1.7 && !v && P.mode === 'foot') { P.vel.x += R.x * 4; P.vel.z += R.z * 4; for (let i = 0; i < 6; i++) W.ballen({ x: x + rr(-.5, .5), y: p.y + rr(.4, 1), z: z + rr(-.5, .5), vx: R.x * 2, vy: 1.4, vz: R.z * 2, t: rr(.8, 1.4), r0: .15, r1: .5, heiss: .8, kalt: .3, f: RUSS, schrumpft: true }); if (this.sagT <= 0) { this.sagT = 8; ctx.ui.toast?.({ de: aus(WAND) }); } }
  }
  _um(q, fx, fz) { const { ctx } = this; if (q.gast) { if (!ctx.coup) q.gast.getroffen?.({ x: fx, y: .3, z: fz }, { x: q.pos.x, y: q.pos.y + 1.1, z: q.pos.z }); return; } if ((q.leute ? ctx.traffic.leute : ctx.peds).faellt(q, fx, fz)) ctx.bus.emit('waffe:treffer', { art: q.polizist ? 'polizist' : 'ped', ped: q, x: q.pos.x, y: q.pos.y + 1, z: q.pos.z }); }
  _stelle(b) { b.n.position.set(b.x, b.y, b.z); b.n.rotation.set(asin(max(-1, min(1, b.dy))), atan2(-b.dx, -b.dz), b.dreh, 'YXZ'); }

  update(dt) {
    if (!(dt > 0) || !this.W) return; const { ctx, W, w } = this, eig = ctx.player.vehicle, fx = ctx.vehicles?.fx; this.sagT -= dt;
    for (let i = this.l.length - 1; i >= 0; i--) {
      const b = this.l[i]; b.t += dt; b.s += (b.tempo - b.s) * (1 - Math.exp(-dt * 7)); b.dreh += dt * 5; const s = b.s * dt, wz = sin(b.t * 11 + b.ph) * .006; /* ganz leichtes Schlingern */ D.set(b.dx - b.dz * wz, b.dy + cos(b.t * 9 + b.ph) * .004 - (b.weg > b.weit * .6 ? .1 * dt : 0), b.dz + b.dx * wz).normalize(); const x = b.x, y = b.y, z = b.z; let ende = b.weg > b.weit * 1.25 || b.t > 7;
      let h = ctx.world.raycast(O.set(x, y, z), D, s + .1); if (h && eig && h.collider?.data === eig) h = null; const bis = h ? max(0, h.dist - .05) : s; if (h) ende = true; let tr = null;
      for (let u = min(.45, bis), n = 0; n < 60; u = min(bis, u + .45), n++) { b.x = x + D.x * u; b.y = y + D.y * u; b.z = z + D.z * u; if (w.flug._beruehrt(b)) { ende = true; tr = true; break; } if (u >= bis) break; }
      const gx = b.x - x, gy = b.y - y, gz = b.z - z, g = hypot(gx, gy, gz); b.weg += g; const naess = ctx.world.waterLevel(b.x, b.z); if (naess != null && b.y < naess + .1 && ctx.world.height(b.x, b.z) < naess) { b.y = naess; ende = true; }
      // Rauchfahne je Meter Weg, nicht je Bild. Direkt hinter der Düse der Feuerstrahl
      for (let q = b.rauch, n = 0; q < b.weg && n < 14; q += .8, n++) { const j = .3 + .7 * min(1, q / 16) /* dicht vor einem dünner, sonst sieht man nichts */, k = g > 0 ? 1 - (b.weg - q) / g : 1, X = x + gx * k - D.x * .3, Y = y + gy * k - D.y * .3, Z = z + gz * k - D.z * .3; b.rauch = q + .8; W.ballen({ x: X, y: Y, z: Z, vx: rr(-.5, .5) - D.x * 3, vy: rr(-.2, .6) - D.y * 3, vz: rr(-.5, .5) - D.z * 3, zug: 2.4, schrumpft: true, t: rr(1.2, 1.9) * j, r0: .3 * j, r1: rr(.75, 1.15) * j, heiss: 1.25, kalt: .16, f: random() < .72 ? HELL : RAUCH, weg: .3, auf: .05 }); }
      for (let n = dt * 90 + random(); n >= 1; n--) W.b.neu({ x: b.x - D.x * .3, y: b.y - D.y * .3, z: b.z - D.z * .3, vx: D.x * b.s * .72 + rr(-.6, .6), vy: D.y * b.s * .72 + rr(-.6, .6), vz: D.z * b.s * .72 + rr(-.6, .6), zug: 5, t: rr(.07, .12), r0: .2, r1: .1, heiss: 1.9, kalt: .5, weg: .5, dehn: 1.8, auf: .01 });
      if (b.stumm) { b.stumm = false; b.ton = ctx.audio?.play?.('rakete_flug', { pos: b, vol: 1, loop: true }); } fx?.sparks?.(b.x - D.x * .4, b.y - D.y * .4, b.z - D.z * .4, -D.x * .4, -D.z * .4, 2, 4); this._stelle(b); b.ton?.setPos?.(b); if (!ende) continue;
      const p = { x: b.x - D.x * .2, y: b.y + .12, z: b.z - D.z * .2 }, H = ctx.traffic?.police?.f?.heli?.v, dx = D.x, dz = D.z, r = b.r; this._ende(i); if (tr && H && hypot(H.pos.x - p.x, H.pos.y + 1 - p.y, H.pos.z - p.z) < 7) W.absturz(H, dx * b.s, dz * b.s); if (b.weg < 7 && this.sagT <= 0 && !eig) { this.sagT = 8; ctx.ui.toast?.({ de: aus(NAH) }); } W.sprengen(p, r, { wucht: 1.15, brennt: 4, kette: 8 });
    }
    W.update(dt);
  }
}
