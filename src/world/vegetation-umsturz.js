// Bäume geben nach: dünne Stämme knicken um, dicke neigen sich, Sträucher bremsen nur. Das Kippen rechnet der Shader (uFall in vegetation-material.js), hier stehen Winkel und Regeln.
//   bruch(i, v, hart, x, z) ruft der Stammkörper beim Aufprall: Resttempo in Stoßrichtung, wenn der Baum fällt, sonst null (Abprallen wie an jedem Pfosten)
//   hat(i) liegt oder fällt der Baum?    update(dt)
import { U } from './vegetation-material.js';
const PLATZ = 10, klemm = (v, a, b) => v < a ? a : v > b ? b : v, hyp = Math.hypot;

export class Umsturz {
  constructor(veg) { this.veg = veg; this.ctx = veg.ctx; this.liste = new Map(); this.frei = Array.from({ length: PLATZ }, (_, i) => PLATZ - 1 - i); this.busch = new Map(); this.zeit = 0; }
  hat(i) { return !!this.liste.get(i)?.liegt; }
  bruch(i, v, hart, x, z) {
    const { veg, ctx } = this, T = veg.T, alt = this.liste.get(i), m = v.mass ?? 1200; if (alt?.liegt || T.h[i] <= 0 || m < 140) return null;
    const r = veg.models[T.v[i]].col * T.sx[i], zwei = v.kind === 'moto', M = zwei ? 1.4 : klemm(1200 / m, .35, 2), ab = Math.max(2.8, 2.8 + (r - .1) * 42) * Math.sqrt(M), V = v.vel, t = hyp(V.x, V.z) || 1, u = (T.x[i] - v.pos.x) * -V.z / t + (T.z[i] - v.pos.z) * V.x / t, dir = Math.atan2(V.z, V.x) + (Math.sign(u) || 1) * (.5 + Math.random() * .4); // kippt nach vorn und etwas zur Seite, von der Bahn weg
    if (hart < ab || zwei && r > .2) { if (hart > 3) this._neu(i, dir, klemm(.015 + .1 * hart / ab * Math.min(1, .28 / r), 0, .13), false, hart); return null; }
    const e = this._neu(i, dir, Math.PI / 2 - Math.atan(klemm(veg.models[T.v[i]].R * T.sx[i] * .42 / (T.h[i] * .62), .06, .5)), true, hart); if (!e) return null;
    const k = veg.cols.get(i); if (k) { ctx.world.removeCollider(k); veg.cols.delete(i); }
    // das Fernbild kippt nicht mit: weg, solange der Baum liegt
    const h = T.h[i]; T.h[i] = 0; veg.far.refresh(i); T.h[i] = h; ctx.sicht?.neu?.(); veg.dirty = true;
    const p = { x: T.x[i], y: T.y[i] + 1, z: T.z[i] }; ctx.audio?.play?.('einschlag_holz', { pos: p, vol: 1, rate: klemm(1.25 - r, .7, 1.15) }); ctx.audio?.play?.('wood', { pos: p, vol: .9, rate: .6 }); ctx.vehicles?.fx?.debris?.(T.x[i], T.y[i] + .5, T.z[i], 12, '#8a6a48', 4); ctx.bus.emit('tree:fall', { i, x: p.x, z: p.z, h, v });
    const R = klemm(.82 - r * 1.3, .14, .64), rest = Math.min(Math.max(hart * .15, Math.sqrt(hart * hart - ab * ab)), hart * (1 - (1 - R) * Math.min(1.15, Math.sqrt(M)))); return zwei ? rest * .4 : rest;
  }
  _neu(i, dir, ziel, liegt, hart) {
    let e = this.liste.get(i); if (!e) { if (!this.frei.length) this._platz(); const n = this.frei.pop(); if (n == null) return null; e = { i, n, w: 0, om: 0 }; this.liste.set(i, e); }
    const T = this.veg.T; e.dir = dir; e.liegt = liegt; e.ziel = liegt ? ziel : Math.max(ziel, Math.min(.13, e.w)); e.om = liegt ? .35 + hart * .035 : hart * .05; e.t = 0; e.ruhig = false; e.h = T.h[i]; this._setze(e); return e;
  }
  _setze(e) { const T = this.veg.T; U.uFall.value[e.n].set(T.x[e.i], T.z[e.i], e.dir, Math.max(1e-4, e.w)); }
  /** Platz schaffen: zuerst was nur schief steht, dann das am weitesten entfernte */
  _platz() { const c = this.ctx.camera.position, T = this.veg.T; let b = null, m = -1; for (const e of this.liste.values()) { const d = hyp(T.x[e.i] - c.x, T.z[e.i] - c.z) + (e.liegt ? 0 : 1e4); if (d > m) { m = d; b = e; } } if (b) this._heim(b); }
  /** steht wieder wie vorher */
  _heim(e) { U.uFall.value[e.n].set(0, 0, 0, 0); this.frei.push(e.n); this.liste.delete(e.i); if (e.liegt) { this.veg.far.refresh(e.i); this.veg.colDirty = this.veg.dirty = true; this.ctx.sicht?.neu?.(); } }
  update(dt) {
    if (!(dt > 0)) return; const { veg, ctx } = this, T = veg.T, h = Math.min(dt, .05); this.zeit += dt; this._buesche(dt); if (!this.liste.size) return; const c = ctx.camera, e4 = c.matrixWorld.elements;
    for (const e of this.liste.values()) {
      e.t += dt; if (!e.ruhig) {
        if (e.liegt) { e.om += 13 / Math.max(3, e.h) * Math.sin(e.w + .06) * h; e.w += e.om * h; if (e.w >= e.ziel) { e.w = e.ziel; if (e.om > .5) this._schlag(e); e.om *= -.16; if (Math.abs(e.om) < .06) { e.ruhig = true; ctx.sicht?.neu?.(); } } }
        else { const z = e.t < .25 ? e.ziel : e.ziel * .35; e.om += ((z - e.w) * 90 - e.om * 5) * h; e.w += e.om * h; if (e.t > 3) { e.w = z; e.ruhig = true; ctx.sicht?.neu?.(); } }
        this._setze(e);
      } else if (e.t > 120) { const dx = T.x[e.i] - c.position.x, dz = T.z[e.i] - c.position.z, d = hyp(dx, dz); if (d > 230 || d > 90 && -(dx * e4[8] + dz * e4[10]) < 0) this._heim(e); } // außer Sicht richtet er sich wieder auf
    }
  }
  _schlag(e) {
    const { veg, ctx } = this, T = veg.T, X = T.x[e.i] + Math.cos(e.dir) * e.h * .6, Z = T.z[e.i] + Math.sin(e.dir) * e.h * .6, y = ctx.world.height(X, Z), p = { x: X, y, z: Z }, d = hyp(X - ctx.camera.position.x, Z - ctx.camera.position.z); ctx.audio?.play?.('thud', { pos: p, vol: 1, rate: klemm(1.1 - e.h * .025, .5, 1) }); ctx.audio?.play?.('whoosh', { pos: p, vol: .5, rate: .6 });
    veg.fx.leaves({ x: X, y: y - e.h * .1, z: Z, h: e.h * .45, crown: veg.models[T.v[e.i]].R * T.sx[e.i] }, 1.4, veg.laub(e.i), veg.winter || T.kind[e.i] === 2); if (d < 45) ctx.cam?.shake?.(klemm(e.h / 60, .08, .35) * (1 - d / 60));
  }
  /** Sträucher haben keinen Stamm: Wer hindurchfährt, wird gebremst, es raschelt */
  _buesche(dt) {
    const v = this.ctx.player?.vehicle, V = v?.vel; if (!V || v.kind === 'plane' || v.kind === 'heli' || v.kind === 'boat') return; const sp = hyp(V.x, V.z); if (sp < 3) return; const { veg } = this, T = veg.T, W = (v.dims?.w ?? 1) / 2; let n = 0;
    veg.each(v.pos.x, v.pos.z, 2.2 + W, (i, d) => { if (T.kind[i] !== 5 || v.pos.y > T.y[i] + T.h[i] || Math.sqrt(d) > veg.models[T.v[i]].R * T.sx[i] * .6 + W) return; n++; if (this.zeit - (this.busch.get(i) ?? -9) > 1.2) { this.busch.set(i, this.zeit); if (this.busch.size > 60) this.busch.clear(); veg.shake(T.x[i], T.z[i], .9); } });
    if (n) { const k = Math.exp(-dt * (1.1 + 400 / (v.mass ?? 1200))); V.x *= k; V.z *= k; }
  }
}
