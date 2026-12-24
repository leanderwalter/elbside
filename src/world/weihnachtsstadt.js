// Die geschmückte Stadt der Winteredition (den Markt selbst macht weihnachtsmarkt.js): Girlanden und Lichtfiguren über Schlossstraße, Coswiger Straße und Collegienstraße, Christbäume am Schlossplatz,
// am Hauptbahnhof und an der Hundertwasserschule, Adventshof im Cranach-Hof, Sternenhimmel im Lutherhof, der große Stern am Turm der Schlosskirche, Schneehaufen, Kränze, Rodelhang, dazu die Schwalbe im Winterkleid.
// Dateien: -bau (Werkbank, Materialien), -orte (was wo hängt), -streu (Schneehaufen, Kränze, Rentierautos), -rodel (Bunkerberg), -hofleute (Menge im Adventshof), -schwalbe (Anbauten, Mütze, Abschnitt in der App). Sterne und Lichterbögen
// in den Fenstern malt der Fassadenshader (buildings-shader.js, U.uAdvent). Im Sommer ist alles davon weg: keine Netze, keine Körper, kein Aufwand.
//
// ctx.weihnachtsstadt: an (bool), orte (Map id -> { fertig }), schwalbe (SchwalbenSchmuck), rodel, streu, bereit(id) -> bool, licht 0..1
import * as THREE from 'three';
import { takt } from '../core/takt.js';
import { U as FASSADE } from './buildings-shader.js';
import { Werk, U } from './weihnachtsstadt-bau.js';
import { ORTE } from './weihnachtsstadt-orte.js';
import { Streu } from './weihnachtsstadt-streu.js';
import { Rodel, START } from './weihnachtsstadt-rodel.js';
import { SchwalbenSchmuck } from './weihnachtsstadt-schwalbe.js';
const NAH = 150, { min, max, hypot, cos, sin } = Math, glatt = (a, b, v) => { const t = max(0, min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

export default {
  id: 'weihnachtsstadt', an: false, licht: 0, orte: new Map(),
  init(ctx) { this.ctx = ctx; this.schwalbe = new SchwalbenSchmuck(ctx); this.pos = new THREE.Vector3(); ctx.bus.on('edition', () => this._wechsel()); ctx.bus.on('save:reset', () => { if (this.streu) this.streu.n = 0; if (this.rodel) this.rodel.best = null; }); ctx.bus.once('ready', () => { this.bereitet = true; this._wechsel(); }); if (ctx.edition?.winter) this._auf(); },
  bereit(id) { return !!this.orte.get(id)?.fertig; },
  /** hinter dem Ladebild entsteht, was gleich über einem hängt: Girlanden und Lichter bis NAH m um die Kamera. main.js wartet darauf */
  get startet() { if (!this.an || this.ctx.booted) return false; for (const e of this.orte.values()) if (!e.fertig && this._weit(e) < NAH) return true; return false; },
  get fertige() { let n = this.job ? this.job.w.voran ?? 0 : 0; for (const e of this.orte.values()) n += e.fertig ? 1e3 : 0; return n; },
  _weit(e) { return max(0, hypot(e.o.x - this.pos.x, e.o.z - this.pos.z) - e.o.r); },
  _wechsel() { const w = !!this.ctx.edition?.winter; if (w && !this.an) this._auf(); else if (!w && this.an) this._zu(); if (this.bereitet) { this.schwalbe.anlegen(); this.schwalbe.huete(); } },

  _auf() {
    this.an = true; const { ctx } = this, g = this.wurzel = new THREE.Group(); g.name = 'weihnachtsstadt'; ctx.scene.add(g); this.job = null; this.uhr = 0; for (const o of ORTE) this.orte.set(o.id, { o, fertig: false, netze: null, weg: [] });
    this.orte.set('rodelhang', { o: { id: 'rodelhang', x: START.x, z: 320, r: 26, nah: 420, weit: 380, fern: 700, *bau(w, H) { yield; H.system.rodel.bau(w); } }, fertig: false, netze: null, weg: [] }); this.rodel = new Rodel(ctx, null); g.add(this.rodel.g); this.streu = new Streu(ctx, g);
  },
  _zu() {
    this.an = false; this.job = null; this.rodel.dispose(); this.rodel = null; this.streu.dispose(); this.streu = null; for (const e of this.orte.values()) this._ab(e); this.orte.clear(); this.wurzel.removeFromParent(); this.wurzel = null; FASSADE.uAdvent.value = 0; U.uAn.value = this.licht = 0;
  },
  _ab(e) { for (const f of e.weg) f(); e.weg.length = 0; for (const m of e.netze ?? []) { m.removeFromParent(); m.geometry.dispose(); } e.netze = null; e.fertig = false; },

  /** Helfer für die Orte; alles darüber Angemeldete verschwindet mit dem Ort */
  _helfer(e) {
    const { ctx } = this, w = ctx.world, D = new THREE.Vector3(), O = new THREE.Vector3(), boden = (x, z) => { const h = w.height(x, z), r = ctx.roads?.height?.(x, z) ?? 0; return r > 0 && r < .5 ? h + r : w.ground(x, z, h + .3, .5).y; };
    const leer = (x, z, r) => { const y = w.height(x, z); for (const c of w.near(x, z, r + .1)) { if (c.y1 < y + .3 || c.y0 > y + 2 || c.walkable && (c.kind === 'paving' || c.y1 < y + .5)) continue; /* Pflaster der Höfe reicht als Körper weit hinauf, gemeint ist nur seine Oberfläche */ if (c.type === 'circle') { if (hypot(c.x - x, c.z - z) < c.r + r) return false; } else { const p = c.pts; let drin = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const ex = p[i] - p[j], ez = p[i + 1] - p[j + 1], t = max(0, min(1, ((x - p[j]) * ex + (z - p[j + 1]) * ez) / (ex * ex + ez * ez || 1))); if (hypot(p[j] + ex * t - x, p[j + 1] + ez * t - z) < r) return false; if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) drin = !drin; } if (drin) return false; } } return true; };
    return { ctx, system: this, boden, leer, weg: (f) => { if (typeof f === 'function') e.weg.push(f); },
      koerper: (c) => { w.addCollider(c); e.weg.push(() => w.removeCollider(c)); return c; }, lebt: (f) => { e.leben = f; e.weg.push(() => { f.dispose(); e.leben = null; }); }, tun: (it) => { const f = ctx.interact?.add?.(it) ?? (() => {}); e.weg.push(f); return f; },
      frei(x, z, r) { const gut = (X, Z) => { if (!leer(X, Z, r)) return false; const q = w.roads.nearest(X, Z, 14, (k) => k.c <= 6 && !k.tu); return !q || q.dist > q.edge.w / 2 + min(r, 1.6); }; if (gut(x, z)) return [x, z]; for (let d = .6; d < 9; d += .6) for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + d, X = x + cos(a) * d, Z = z + sin(a) * d; if (gut(X, Z)) return [X, Z]; } return [x, z]; },
      spanne(x, z, h, y, hoehen = [7.1, 6.3, 5.5, 4.9], weit = 18) { const nx = cos(h), nz = -sin(h); for (const H of hoehen) { const t = [-1, 1].map((q) => { const k = w.raycast(O.set(x, y + H, z), D.set(nx * q, 0, nz * q), weit, { noTerrain: true }); return k && k.dist > 1.8 && !['tree', 'post', 'furniture'].includes(k.kind) ? [k.x + nx * q * .04, y + H, k.z + nz * q * .04] : null; }); if (t[0] && t[1]) return t; } return null; },
    };
  },
  /** nächsten Ort bauen, in Zeitscheiben; Hauswände müssen schon geladen sein. true = da geht gleich noch mehr */
  _baue() {
    const { ctx } = this; if (!this.job) {
      let best = null, m = 1e9; for (const e of this.orte.values()) { if (e.fertig || e.wart) continue; const d = this._weit(e); if (d < (ctx.booted ? e.o.nah : NAH) && d < m) { m = d; best = e; } } if (!best) return;
      if (!best.da) { best.wart = true; ctx.world.loadAround(best.o.x, best.o.z, best.o.r + 20).then(() => { best.wart = false; best.da = true; }).catch(() => { best.wart = false; best.da = true; }); return true; }
      const w = new Werk(), H = this._helfer(best); if (best.o.id === 'rodelhang') this.rodel.H = H; this.job = { e: best, w, H, it: best.o.bau(w, H) };
    }
    const J = this.job, soll = takt.zeit(ctx, 'schmuck', ctx.booted ? 2.2 : 12); if (!soll) return; const t0 = performance.now(); let r; try { do r = J.it.next(); while (!r.done && performance.now() - t0 < soll); } catch (f) { console.error('[weihnachtsstadt]', J.e.o.id, f); r = { done: true }; }
    if (r.done) { const f = J.w.fertig(J.H.boden), N = [f.netz, f.punkte, f.flecken].filter(Boolean); J.e.netze = N; Object.assign(J.e, { netz: f.netz, punkte: f.punkte, flecken: f.flecken, fertig: true, dreiecke: f.dreiecke }); if (J.e.o.weitlauf) { const g = new Werk(); J.e.o.weitlauf(g, J.H); N.push(J.e.grob = g.fertig().netz); } ctx.programme?.ding([f.netz, f.punkte, f.flecken]); for (const m of N) { m.visible = false; m.updateMatrix(); this.wurzel.add(m); } this.job = null; this.uhr = 0; }
    takt.nimm(ctx, performance.now() - t0); return true;
  },
  /** Sichtbarkeit und Schatten nach Entfernung */
  _zeige() {
    const c = this.pos, q = [.75, 1, 1.25][this.ctx.quality] ?? 1, hell = U.uAn.value > .02; for (const e of this.orte.values()) { if (!e.fertig || !e.netze) continue; const d = max(0, hypot(e.o.x - c.x, e.o.z - c.z) - e.o.r); if (e.netz) { const nah = e.netz.visible = d < e.o.weit * (e.o.weit > 2000 ? 1 : q); if (e.grob) e.grob.visible = !nah && d < e.o.fern * .6; e.netz.castShadow = !!e.o.schatten && this.ctx.quality > 0 && d < 60; } if (e.punkte) e.punkte.visible = hell && d < e.o.fern; if (e.flecken) e.flecken.visible = hell && d < 210; }
  },

  frame(real, ctx) {
    this.schwalbe.frame(real); if (!this.an) return; this.pos.copy(ctx.camera.position); const n = ctx.sky?.night ?? 0, h = ctx.sky?.hour ?? 12, w = ctx.sky?.weather;
    // An ab der Dämmerung; am Tag glimmt es nur, bei Schneefall und Nebel etwas mehr. Tief in der Nacht bleiben die Lichter an: Es ist Dezember.
    const soll = max(.1 + (w === 'snow' || w === 'fog' ? .16 : 0), glatt(.02, .34, n)); this.licht += (soll - this.licht) * min(1, real * 1.5); U.uAn.value = this.licht; U.uZeit.value = (U.uZeit.value + (ctx.paused ? 0 : real)) % 3600; U.uAuge.value.copy(this.pos); U.uPx.value = ctx.renderer.bildHoehe / (2 * Math.tan(ctx.camera.fov * Math.PI / 360)); U.uNebel.value += ((w === 'fog' ? 1 : w === 'snow' ? .16 : 0) - U.uNebel.value) * min(1, real);
    FASSADE.uAdvent.value = .05 + .95 * glatt(0, .22, n) * (h > .6 && h < 5 ? .25 : 1); // Fenster: nach halb eins gehen die Bögen nach und nach aus
    const t = performance.now(); while (this._baue() && !ctx.booted && performance.now() - t < 24); if ((this.uhr -= real) < 0) { this.uhr = .35; this._zeige(); }
  },
  update(dt) { if (!this.an || !dt) return; this.streu.update(dt); this.rodel.update(dt); for (const e of this.orte.values()) e.leben?.update(dt); },
};
