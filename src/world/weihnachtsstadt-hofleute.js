// Leute im Adventshof (Cranach-Hof): Verkäufer an den Ständen, Gäste, ein paar Bummler. Eine instanzierte Menge mit wenigen Fassungen, dieselbe Machart wie auf dem Markt (weihnachtsmarkt-leute.js).
// plan: { mitte: [x, z], weit, gaeste: [{ x, z, zu: [x, z], anim, kind }], runde: [[x, z], …], bummler }. Nur da, solange der Markt offen ist und die Kamera in der Nähe; dem Spieler treten sie aus dem Weg.
// Mit gezogener Waffe sind die Erwachsenen zu treffen: kippen um und liegen, bis der Hof außer Sicht war oder ein Spiel beginnt. Die anderen hocken sich hin.
import * as THREE from 'three';
import { saaten, warmeMenge } from './weihnachtsmarkt-leute.js';
import { hash } from './weihnachtsmarkt-plaetze.js';
const { hypot, min, atan2, sin, cos, abs, random, PI } = Math, KIPP = .8, dreh = (a, b, k) => { let d = b - a; d -= PI * 2 * Math.round(d / (PI * 2)); return a + d * k; }, WALK = 1.35;

export class Hofleute {
  constructor(H, plan) {
    this.H = H; this.ctx = H.ctx; this.plan = plan; this.warm = { value: 0 }; this.uhr = 0; this.an = this.scharf = false; this.P = []; this.ab = this.ctx.bus.on('waffe:schuss', (e) => this._ducken(e)); }
  /** je Schritt eine Fassung, damit beim Heranfahren nichts ruckt */
  *baue() {
    const { plan, H } = this; if (!this.ctx.people?.crowd) return;
    const m = Math.min(plan.bummler, [4, 8, 10][this.ctx.quality]), G = plan.gaeste.slice(0, [14, 40, 40][this.ctx.quality]), C = warmeMenge(this.ctx, this.warm, G.length + m, ['winter', 'kind', 'oma', 'alltag'], 4, { fern: [10, 13, 20][this.ctx.quality], seed: 61, ruhig: true }); this.C = C; C.object3d.visible = false; this.ctx.scene.add(C.object3d); yield; for (const _ of C.bauen()) yield; if (this.fort) return; const kinder = saaten(C, 1), gross = saaten(C, null, 1);
    for (const g of G) this.neu({ x: g.x, z: g.z, h: atan2(-(g.zu[0] - g.x), -(g.zu[1] - g.z)), anim: g.anim, kind: g.kind, y: H.boden(g.x, g.z) + (g.hoch ?? 0), fest: g.fest }, g.kind ? kinder : gross);
    const K = this.K = new THREE.CatmullRomCurve3(plan.runde.map(([x, z]) => new THREE.Vector3(x, 0, z)), true); this.lang = K.getLength(); this.v = new THREE.Vector3(); this.t = new THREE.Vector3();
    for (let i = 0; i < m; i++) { const paar = i % 3 === 1, a = paar ? this.P[this.P.length - 1] : null; this.neu({ s: a ? a.s : hash(i, 3) * this.lang, r: a ? a.r : i % 2 ? -1 : 1, v: a ? a.v : .7 + hash(i, 4) * .35, q: a ? .74 : .08, kind: paar && i % 2 === 0, anim: 'walk', x: 0, z: 0, y: 0, h: 0, geht: true }, paar && i % 2 === 0 ? kinder : gross); }
    for (const p of this.P) { if (p.geht) this.ort(p, 1); this.setz(p); if (p.geht) this.schritt(p); } this.fertig = true;
  }
  neu(p, saat) { p.i = this.P.length; p.seed = saat(p.i + 700); p.ox = p.oz = 0; this.P.push(p); }
  setz(p) { this.C.set(p.i, { x: p.x + p.ox, y: p.y, z: p.z + p.oz, heading: p.h, anim: p.anim, seed: p.seed }); }
  schritt(p) { const c = this.C.p[p.i]; if (c) { c.rate = p.v / WALK / this.C.map.walk.dur; c.ph = hash(p.i, 9) - this.C.t * c.rate; } }
  ort(p, k) { const u = p.s / this.lang; this.K.getPointAt(u, this.v); this.K.getTangentAt(u, this.t); const tx = this.t.x * p.r, tz = this.t.z * p.r; p.x = this.v.x - tz * p.q; p.z = this.v.z + tx * p.q; p.h = dreh(p.h, atan2(-tx, -tz), k); }
  offen() { const h = this.ctx.sky?.hour ?? 14; return h >= 11 && h < 19.2; }
  _waffe() { const W = this.ctx.waffe, an = this.an && !!W?.an; if (an === this.scharf) return; this.scharf = an; for (const p of this.P) if (!p.kind) { if (an) W.gaeste.add(p.ziel ??= this._ziel(p)); else W.gaeste.delete(p.ziel); } }
  _ziel(p) { return { get pos() { return { x: p.x + p.ox, y: p.y, z: p.z + p.oz }; }, groesse: 1.74, rund: .32, gast: { o3: null, wort: 'Erwischt', treffbar: () => !p.tot && this.an && this.ctx.waffe.statisten.frei(), getroffen: (d, wo) => this._faellt(p, d, wo) } }; }
  _faellt(p, d, wo) {
    if (p.tot) return; const { audio, blut, traffic } = this.ctx, C = this.C, h = atan2(d.x, d.z), w = h - p.h, T = { t: 0, alt: { x: p.x, z: p.z, h: p.h } }; p.x += p.ox; p.z += p.oz; p.ox = p.oz = p.duckt = 0; if (abs(w - PI * 2 * Math.round(w / (PI * 2))) < 1.9) p.h = h; p.tot = T; C.set(p.i, { x: p.x, y: p.y, z: p.z, heading: p.h, anim: 'kipp' }); const c = C.p[p.i]; c.rate = 1 / KIPP; c.ph = -C.t / KIPP;
    audio?.play?.('peds-uff', { pos: { x: p.x, y: p.y + 1.4, z: p.z }, vol: .7, rate: .9 + random() * .45 }); blut?.spritz(wo.x, wo.y, wo.z, d.x, d.y, d.z, 1.2); blut?.lache(() => T.t > 1.1 && { x: p.x + sin(p.h) * .75, y: p.y, z: p.z + cos(p.h) * .75 }, () => p.tot === T); traffic?.police?.geschossen?.(1.1);
  }
  _ducken(e) { if (!this.an) return; for (const p of this.P) if (!p.tot && hypot(p.x - e.x, p.z - e.z) < 27) { if (!(p.duckt > 0)) this.C.set(p.i, { anim: 'duck' }); p.duckt = 4 + random() * 4; } }
  _auf(p) { Object.assign(p, p.tot.alt); p.tot = null; this.setz(p); if (p.geht) this.schritt(p); }
  update(dt) {
    if (!this.fertig) return; const { ctx, C } = this, c = ctx.camera.position, [mx, mz] = this.plan.mitte;
    if ((this.uhr -= dt) < 0) { this.uhr = .4; const an = this.offen() && hypot(c.x - mx, c.z - mz) < this.plan.weit; if (an !== this.an) { this.an = an; C.object3d.visible = an; } if (!an || !ctx.waffe?.statisten.frei()) for (const p of this.P) if (p.tot) this._auf(p); this.warm.value = this.H.system.licht * .42; if (an) for (const p of this.P) if (p.geht) p.y = this.H.boden(p.x, p.z); }
    this._waffe(); if (!this.an) return; const v = ctx.player?.vehicle, s = v ?? ctx.player, sp = v?.pos ?? ctx.player?.pos, vel = s?.vel, tempo = vel ? hypot(vel.x, vel.z) : 0, r = tempo > 1.2 ? 1.6 : .75;
    for (const p of this.P) {
      if (p.tot) { if ((p.tot.t += dt) > KIPP * .93 && !p.tot.liegt) { p.tot.liegt = true; C.set(p.i, { anim: 'tot' }); C.p[p.i].t0 = -9; } continue; }
      if (p.duckt > 0) { if ((p.duckt -= dt) <= 0) { this.setz(p); if (p.geht) this.schritt(p); } continue; }
      if (p.geht) { p.s = (p.s + p.r * p.v * dt + this.lang) % this.lang; this.ort(p, min(1, dt * 5)); } let zx = 0, zz = 0;
      if (sp && !p.fest) { let dx = p.x + p.ox - sp.x, dz = p.z + p.oz - sp.z; if (dx * dx + dz * dz < 90) { if (tempo > 1.2) { const fx = vel.x / tempo, fz = vel.z / tempo, f = Math.max(0, min(tempo * .9, dx * fx + dz * fz)); dx -= fx * f; dz -= fz * f; if (hypot(dx, dz) < .05) { dx = -fz * .05; dz = fx * .05; } } const d = hypot(dx, dz) || .01; if (d < r) { zx = dx / d * (r - d + .1); zz = dz / d * (r - d + .1); } } }
      if (!zx && !zz && !p.ox && !p.oz) { if (p.geht) C.set(p.i, { x: p.x, y: p.y, z: p.z, heading: p.h }); continue; }
      const weg = zx || zz, k = min(1, dt * (weg ? 9 : .9)); p.ox = weg ? p.ox + zx * k : p.ox * (1 - k); p.oz = weg ? p.oz + zz * k : p.oz * (1 - k); const m = hypot(p.ox, p.oz); if (m > 1.7) { p.ox *= 1.7 / m; p.oz *= 1.7 / m; } else if (m < .02) p.ox = p.oz = 0; C.set(p.i, { x: p.x + p.ox, y: p.y, z: p.z + p.oz, heading: p.h });
    }
  }
  dispose() { this.fort = true; this.fertig = this.an = false; this._waffe(); this.ab?.(); this.C?.dispose(); this.C = null; this.P.length = 0; }
}
