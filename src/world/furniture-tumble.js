// Loses zum Umwerfen: Kegel, Stühle, Tonnen, Schirme, Zwerge. Steht im verschmolzenen Netz, bis jemand dagegenkommt; dann verschwindet es dort und purzelt als eigenes kleines Netz.
// Einfache Körper: Schwerpunkt, Drehung, Bodenkontakt über die Zylinderhülle. Höchstens 26 gleichzeitig, nach einer Weile stellt sie jemand wieder auf (wenn keiner hinsieht).
import * as THREE from 'three';
import { merge, lod } from './furniture-kit.js';
import { TYPEN, vorlage } from './furniture-models.js';
const G = 4, gk = (x, z) => (Math.floor(x / G) + 4096) * 8192 + Math.floor(z / G) + 4096, MAX = 26, O = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), up = new THREE.Vector3(), ax = new THREE.Vector3(), dq = new THREE.Quaternion(), wq = new THREE.Vector3();
export class Umfaller {
  constructor(f) { this.f = f; this.gitter = new Map(); this.los = []; this.ton = 0; }
  rein(s, Z) { s.Z = Z; const k = s.gk = gk(s.x, s.z); this.gitter.has(k) ? this.gitter.get(k).push(s) : this.gitter.set(k, [s]); }
  raus(Z) { for (const s of Z.stuecke) if (s.gk != null) { const l = this.gitter.get(s.gk), i = l?.indexOf(s) ?? -1; if (i >= 0) l.splice(i, 1); s.gk = null; } for (let i = this.los.length; i--;) if (this.los[i].s.Z === Z) this._heim(i, false); }
  _code(s, c) { const m = s.Z?.haupt; if (!m || !s.ref?.N) return; const a = m.geometry.attributes.aLod, { off, N } = s.ref; for (let k = off; k < off + N; k++) a.array[k * 4 + 3] = c; a.addUpdateRange(off * 4, N * 4); a.needsUpdate = true; }
  /** Stück s loslassen, mit Tempo (vx,vy,vz) */
  los_(s, vx, vy, vz, dreh) {
    if (s.weg) return; if (this.los.length >= MAX) { let b = 0, m = -1; const e = this.f.eye; this.los.forEach((q, i) => { const d = Math.hypot(q.p.x - e.x, q.p.z - e.z) + q.t * 2; if (d > m) { m = d; b = i; } }); this._heim(b, true); }
    const T = TYPEN[s.t], h = T.stoss.h * s.s, r = T.stoss.r * s.s, it = merge([{ tpl: vorlage(s.t, s.art).nah.fest, x: 0, y: 0, z: 0, rot: 0, s: s.s, tint: s.tint, code: lod(0, 260) }], O); let q; while (!(q = it.next()).done); const g = q.value; g.translate(0, -h / 2, 0); { const a = g.attributes.aLod; for (let k = 0; k < a.count; k++) a.array[k * 4 + 1] = -h * 32; g.boundingSphere.radius += h; }
    const m = this.f._netz(g, this.f.mat.fest, s, this.f.mat.tiefe); m.matrixAutoUpdate = true; m.quaternion.setFromAxisAngle(Y, s.rot); m.position.set(s.x, s.y + h / 2, s.z); this._code(s, -1); s.weg = true;
    const b = { s, m, h, r, t: 0, ruhig: 0, p: m.position, v: new THREE.Vector3(vx, vy, vz), w: new THREE.Vector3(vz, (Math.random() - .5) * 3, -vx).multiplyScalar(dreh), masse: T.stoss.m, ein: 0 }; this.los.push(b);
    const v = Math.hypot(vx, vz); if (this.ton <= 0 && v > .6) { this.f.ctx.audio?.play(T.stoss.ton, { pos: b.p, vol: Math.min(1, .25 + v * .06), rate: .9 + Math.random() * .3 }); this.ton = .05; } this.f.ctx.bus.emit('furniture:knock', { t: s.t, x: s.x, z: s.z, v }); return b;
  }
  /** zurück an den alten Platz */
  _heim(i, sicht) { const q = this.los[i]; this.los.splice(i, 1); this.f._weg(q.m); q.s.weg = false; if (q.s.Z?.nah) this._code(q.s, lod(0, 96, !!vorlage(q.s.t, q.s.art).fern)); }
  _nahe(x, z, r, fn) { for (let i = Math.floor((x - r) / G); i <= Math.floor((x + r) / G); i++) for (let j = Math.floor((z - r) / G); j <= Math.floor((z + r) / G); j++) { const l = this.gitter.get((i + 4096) * 8192 + j + 4096); if (l) for (const s of l) if (!s.weg) fn(s); } }
  stoss(x, z, r, vx, vz) { let n = 0; this._nahe(x, z, r + .5, (s) => { const dx = s.x - x, dz = s.z - z, d = Math.hypot(dx, dz) || .01; if (d > r + TYPEN[s.t].stoss.r) return; n++; this.los_(s, vx + dx / d * 2.5, 2, vz + dz / d * 2.5, 1.6); }); return n; }
  update(dt, ctx) {
    this.ton -= dt; const P = ctx.player, e = this.f.eye, v = P?.vel;
    if (P?.mode === 'foot' && P.pos && !P.seat && v) { const sp = Math.hypot(v.x, v.z); if (sp > .4) { this._nahe(P.pos.x, P.pos.z, .9, (s) => { const T = TYPEN[s.t].stoss, dx = s.x - P.pos.x, dz = s.z - P.pos.z, d = Math.hypot(dx, dz) || .01; if (d > T.r + .27 || dx * v.x + dz * v.z < 0 || P.pos.y > s.y + T.h * .8) return; const k = Math.min(1.15, 9 / (T.m + 4)), rennt = sp > 4; if (T.m > 40 && !rennt) return; this.los_(s, v.x * k + dx / d * .5, rennt ? 1.2 * k : .1, v.z * k + dz / d * .5, rennt ? 1.5 : .25); if (rennt && T.m > 8) { v.x *= .75; v.z *= .75; ctx.cam?.shake?.(.12); } }); this._schieb(P.pos.x, P.pos.z, .3, v.x, v.z, sp); } }
    for (const c of ctx.vehicles?.list ?? []) { const V = c.vel, q = c.pos; if (!V || !q || c.kind === 'boat' || Math.abs(q.x - e.x) > 100 || Math.abs(q.z - e.z) > 100) continue; const sp = Math.hypot(V.x, V.z); if (sp < .7) continue; const L = (c.dims?.l ?? 4) / 2, W = (c.dims?.w ?? 1.8) / 2, sn = Math.sin(c.heading), cs = Math.cos(c.heading), fy = q.y - (c.dims?.h ?? 1.4) * .5;
      const trifft = (x, z, r) => { const dx = x - q.x, dz = z - q.z, f = -dx * sn - dz * cs, u = dx * cs - dz * sn; return Math.abs(f) < L + r && Math.abs(u) < W + r ? u : null; };
      this._nahe(q.x, q.z, L + .6, (s) => { const T = TYPEN[s.t].stoss, u = trifft(s.x, s.z, T.r); if (u == null || q.y > s.y + 2.5 || fy > s.y + T.h) return; const k = 1.12 - Math.min(.7, T.m / 90), a = Math.sign(u || 1) * Math.min(3, sp * .22); this.los_(s, V.x * k + cs * a, 1.2 + sp * .16 * k, V.z * k - sn * a, .5 + Math.min(1.4, 5 / sp)); if (c.driver === 'player') { const br = 1 - Math.min(.25, T.m / 400); V.x *= br; V.z *= br; ctx.cam?.shake?.(Math.min(.4, .05 + T.m / 200)); } });
      for (const b of this.los) { const u = b.t > .3 ? trifft(b.p.x, b.p.z, b.r) : null; if (u != null && b.p.y < q.y + 1.5 && Math.hypot(b.v.x, b.v.z) < sp * .8) { b.v.set(V.x * 1.05 + cs * Math.sign(u) * 1.2, Math.max(b.v.y, .8 + sp * .08), V.z * 1.05 - sn * Math.sign(u) * 1.2); b.w.set(b.v.z, 1, -b.v.x).multiplyScalar(.8); b.ruhig = 0; b.t = .1; } } }
    for (let i = this.los.length; i--;) { const b = this.los[i]; b.t += dt; if (b.ruhig < .6) this._koerper(b, dt, ctx); else if (b.t > 38) { const d = Math.hypot(b.s.x - e.x, b.s.z - e.z), fern = d > 60, c = ctx.camera; ax.set(b.s.x - e.x, 0, b.s.z - e.z).normalize(); c.getWorldDirection(up); if (fern && (d > 95 || ax.dot(up) < .2) || b.t > 150 && ax.dot(up) < .1) this._heim(i, false); } }
  }
  /** Liegendes vor sich herschieben */
  _schieb(x, z, r, vx, vz, sp) { for (const b of this.los) { const dx = b.p.x - x, dz = b.p.z - z, d = Math.hypot(dx, dz); if (d > r + Math.max(b.r, .24) || d < .01 || b.t < .25) continue; const k = Math.min(1, 10 / (b.masse + 5)); b.v.x += (vx * k + dx / d * .8 - b.v.x) * .4; b.v.z += (vz * k + dz / d * .8 - b.v.z) * .4; if (sp > 5) b.v.y = Math.max(b.v.y, 1.2); b.w.set(b.v.z, 0, -b.v.x).multiplyScalar(.6); b.ruhig = 0; } }
  _koerper(b, dt, ctx) {
    const W = ctx.world, n = dt > .02 ? 2 : 1, h = dt / n; for (let k = 0; k < n; k++) {
      b.v.y -= 9.8 * h; b.p.addScaledVector(b.v, h); up.copy(Y).applyQuaternion(b.m.quaternion); const c = Math.abs(up.y), ext = b.h / 2 * c + b.r * Math.sqrt(Math.max(0, 1 - c * c)), y = W.ground(b.p.x, b.p.z, b.p.y, .3).y; let boden = false;
      if (b.p.y - ext <= y) { b.p.y = y + ext; boden = true; if (b.v.y < -1.6) { if (this.ton <= 0) { ctx.audio?.play(TYPEN[b.s.t].stoss.ton, { pos: b.p, vol: Math.min(.7, -b.v.y * .09), rate: .8 + Math.random() * .4 }); this.ton = .12; } b.v.y *= -.32; b.w.multiplyScalar(.7); } else b.v.y = Math.max(0, b.v.y); }
      if (boden) { const fr = Math.exp(-h * (c < .4 ? 2.4 : 5)); b.v.x *= fr; b.v.z *= fr; // Kippmoment: fast senkrecht -> stellt sich auf, sonst -> legt sich hin
        ax.crossVectors(up, Y); const s = ax.length(); if (s > 1e-3) { ax.multiplyScalar(1 / s); const kipp = b.h / 2 > b.r ? Math.min(.35, b.r / b.h * .9) : .8, ri = s < kipp && up.y > 0 ? 1 : -1; if (!(ri < 0 && c < .06)) b.w.addScaledVector(ax, ri * 15 * h * (ri > 0 ? s / kipp : Math.max(.25, c)) * Math.sign(up.y || 1)); }
        if (c < .3) { wq.set(b.v.z, 0, -b.v.x).multiplyScalar(1 / b.r); b.w.lerp(wq, 1 - Math.exp(-h * 5)); } b.w.multiplyScalar(Math.exp(-h * 3.2)); }
      const w = b.w.length(); if (w > 1e-3) { dq.setFromAxisAngle(ax.copy(b.w).multiplyScalar(1 / w), Math.min(w, 22) * h); b.m.quaternion.premultiply(dq).normalize(); }
      const q = W.collideCircle(b.p.x, b.p.z, b.r * .8, b.p.y - ext + .1, .5, .12); if (q.hit && q.collider?.kind !== 'vehicle') { b.p.x = q.x; b.p.z = q.z; const vn = b.v.x * q.nx + b.v.z * q.nz; if (vn < 0) { b.v.x -= 1.4 * vn * q.nx; b.v.z -= 1.4 * vn * q.nz; } }
      const wasser = W.waterLevel(b.p.x, b.p.z); if (wasser != null && b.p.y < wasser) { b.p.y += (wasser - b.p.y) * Math.min(1, h * 4); b.v.multiplyScalar(Math.exp(-h * 2)); b.v.y = Math.max(b.v.y, 0); }
      b.ruhig = b.v.lengthSq() < .03 && w < .35 ? b.ruhig + h : 0;
    }
  }
}
