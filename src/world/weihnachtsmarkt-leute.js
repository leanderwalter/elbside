// Leute auf dem Weihnachtsmarkt: Gäste an Hütten, Stehtischen und Feuerkörben, Zuhörer, Verkäufer, Chor, Kinder auf dem Karussell. Alles als Menge (people-crowd.js), dazu Weihnachtsmann und Chorleiterin.
// Wer im Weg steht, macht Platz: Kommt der Spieler (auf der Schwalbe mit Vorlauf), tritt die Figur zur Seite und danach zurück.
import * as THREE from 'three';
import { ground } from './weihnachtsmarkt-boden.js';
import { BAUM, BUEHNE, HUETTEN, KAETHE, KARUSSELL, KOERBE, KRIPPE, MASTEN, PYRAMIDE, TANNEN, TISCHE } from './weihnachtsmarkt-plan.js';
import { CHOR } from './weihnachtsmarkt-dinge.js';
const PI = Math.PI, { sin, cos } = Math, lokal = (o, x, z) => { const c = cos(o.rot ?? 0), s = sin(o.rot ?? 0); return [o.x + x * c + z * s, o.z - x * s + z * c]; }, hash = (a, b = 0) => { const s = sin(a * 91.7 + b * 47.3 + 3.1) * 43758.5; return s - Math.floor(s); };
const ESSEN = new Set(['mandeln', 'kreppel', 'wurst', 'puffer', 'suppe', 'crepes', 'fisch', 'stollen']), WARM = new Set(['gluehwein', 'kakao']);
/** hier fährt und startet man: niemand stellt sich dauerhaft hin [x, z, r] */
const FREI = [[-2, 14, 2.6], [-2, 10, 2], [-2, 6, 1.6], [18.3, 14, 2], [-41, 5, 1.6], [20, 9.5, 2], [21, 4.4, 1.8]], GASSE = [-47, 5, -38, 4, -27.1, 5.5, -20, 6.1, -9.5, 7.4, 0, 7.7, 7.4, 10.2, 14.6, 11.7, 22.6, 13.9, 26.5, 10.4];
const imWeg = (x, z) => { for (const [a, b, r] of FREI) if (Math.hypot(a - x, b - z) < r) return true; for (let i = 0; i + 3 < GASSE.length; i += 2) { const ax = GASSE[i], az = GASSE[i + 1], ex = GASSE[i + 2] - ax, ez = GASSE[i + 3] - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez))); if (Math.hypot(x - ax - ex * t, z - az - ez * t) < 1.25) return true; } return false; };

/** Plätze der Gäste: { x, z, h, anim, kind? } nach Wichtigkeit gemischt */
export function gaeste() {
  const L = [], setz = (x, z, zx, zz, anim, kind) => { if (!imWeg(x, z)) L.push({ x, z, h: Math.atan2(-(zx - x), -(zz - z)), anim, kind }); };
  for (const h of HUETTEN) { const n = [2, 1, 3, 2, 1][h.nr % 5] + (WARM.has(h.ware) ? 2 : ESSEN.has(h.ware) ? 1 : 0) - (h.ware === 'santa' ? 1 : 0); for (let i = 0; i < n; i++) { const u = (hash(h.nr, i) - .5) * 1.7 + (i % 2 ? .5 : -.5), v = -1.95 - (i > 2 ? 1 : 0) - hash(h.nr, i + 5) * .35, [x, z] = lokal(h, u, v), [a, b] = lokal(h, u * .5, 0); setz(x, z, a, b, ['idle', 'talk', 'point', 'idle', 'laugh'][(h.nr + i * 2) % 5], h.ware === 'santa' || h.nr % 6 === 2 && i === 1); } }
  TISCHE.forEach(([x, z], i) => { const n = 2 + i % 3; for (let k = 0; k < n; k++) { const a = i * 1.3 + k / n * PI * 2, r = .82; setz(x + sin(a) * r, z + cos(a) * r, x, z, k === 0 ? 'talk' : k === 1 ? 'drink' : 'laugh'); } });
  KOERBE.forEach(([x, z], i) => { for (let k = 0; k < 2 + i % 2; k++) { const a = i * 2.2 + k * 1.5, r = 1.15; setz(x + sin(a) * r, z + cos(a) * r, x, z, k ? 'idle' : 'arms'); } });
  for (let i = 0; i < 13; i++) { const r = i < 6 ? 5 : 6.3, a = (i < 6 ? (i - 2.5) * .27 : (i - 9) * .23), [x, z] = lokal(BUEHNE, sin(a) * r, -cos(a) * r + .4); setz(x, z, BUEHNE.x, BUEHNE.z, 'publikum', i % 5 === 3); }
  for (let i = 0; i < 6; i++) { const a = [2.2, 2.6, 3.5, 4.1, 5.3, .4][i], r = KARUSSELL.r + 1.35; setz(KARUSSELL.x + sin(a) * r, KARUSSELL.z + cos(a) * r, KARUSSELL.x, KARUSSELL.z, ['wave', 'photo', 'idle', 'wave', 'photo', 'cheer'][i]); }
  for (let i = 0; i < 5; i++) { const a = [2.7, 3.3, .5, 5.5, 4.2][i], r = 4.4; setz(BAUM.x + sin(a) * r, BAUM.z + cos(a) * r, BAUM.x, BAUM.z, ['photo', 'point', 'idle', 'photo', 'idle'][i], i === 2); }
  for (let i = 0; i < 3; i++) { const [x, z] = lokal(KRIPPE, (i - 1) * 1, -3.3 - (i % 2) * .4); setz(x, z, KRIPPE.x, KRIPPE.z, 'idle', i === 1); } for (let i = 0; i < 3; i++) { const a = [1.2, 5.9, 4.6][i]; setz(PYRAMIDE.x + sin(a) * 3.1, PYRAMIDE.z + cos(a) * 3.1, PYRAMIDE.x, PYRAMIDE.z, ['point', 'photo', 'idle'][i], i === 2); }
  const dicht = [...TISCHE.map((t) => [...t, .62]), ...KOERBE.map((t) => [...t, .75]), ...MASTEN.map((t) => [...t, .5]), ...TANNEN.map(([x, z]) => [x, z, .8])], aus = []; for (const p of L) if (!dicht.some(([x, z, r]) => Math.hypot(p.x - x, p.z - z) < r) && !aus.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < .56)) aus.push(p);
  return aus.map((p, i) => ({ ...p, w: hash(i, 21) * (p.anim === 'publikum' ? .6 : 1) })).sort((a, b) => a.w - b.w);
}

export class Leute {
  constructor(ctx, wurzel, UM) {
    this.ctx = ctx; this.UM = UM; this.w = wurzel; this.warm = { value: 0 }; const q = ctx.quality, P = ctx.people, n = [38, 74, 100][q]; this.offen = true; this.t = 0; this.lauf = 0; if (!P?.crowd) return;
    const g = this.g = gaeste().slice(0, n), A = this.A = this.menge(n, ['winter', 'alltag', 'kind', 'winter', 'opa', 'alltag', 'oma'], 7), kinder = this.saaten(A, 2), gross = this.saaten(A, null, 2);
    g.forEach((p, i) => { const k = p.kind; p.y = ground(ctx, p.x, p.z); p.seed = k ? kinder(i) : gross(i); A.set(i, { x: p.x, y: p.y, z: p.z, heading: p.h, anim: p.anim, seed: p.seed }); p.ox = p.oz = 0; });
    // Verkäufer und Chor stehen erhöht und bleiben, wo sie sind
    const B = this.B = this.menge(HUETTEN.length + CHOR.length, ['winter', 'koch', 'alltag', 'oma'], 4), koch = this.saaten(B, 1), rest = this.saaten(B, null, 1), L = [];
    for (const h of HUETTEN) if (h.ware !== 'santa') { const [x, z] = lokal(h, h.nr % 2 ? .42 : -.35, .12); L.push({ x, z, y: ground(ctx, h.x, h.z) + .13, h: h.rot + (hash(h.nr) - .5) * .4, anim: ['idle', 'talk', 'wave', 'idle', 'arms'][h.nr % 5], seed: (ESSEN.has(h.ware) ? koch : rest)(h.nr), nr: h.nr, laden: 1, hr: h.rot }); }
    const yb = ground(ctx, BUEHNE.x, BUEHNE.z); CHOR.forEach(([x, y, z], i) => { const [a, b] = lokal(BUEHNE, x, z); L.push({ x: a, z: b, y: yb + y, h: BUEHNE.rot, anim: 'photo', seed: rest(i + 40), chor: 1 }); }); this.fest = L; L.forEach((p, i) => B.set(i, { x: p.x, y: p.y, z: p.z, heading: p.h, anim: p.anim, seed: p.seed }));
    const R = this.R = this.menge(6, ['kind', 'winter'], 2), rk = this.saaten(R, 0); this.reiter = [0, 2, 3, 6, 9, 11].map((t, i) => ({ t, i })); for (const r of this.reiter) R.set(r.i, { x: KARUSSELL.x, y: 0, z: KARUSSELL.z, anim: r.i % 3 === 1 ? 'sitclap' : 'sit', seed: rk(r.i) });
    // Schatten: grobe Ersatzkörper, die niemand sieht (im Bild nur ihre Schatten)
    const sg = new THREE.CapsuleGeometry(.21, 1.18, 1, 6); sg.translate(0, .86, 0); const sm = this.sm = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); this.S = new THREE.InstancedMesh(sg, sm, n); this.S.castShadow = q > 0; this.S.frustumCulled = false; this.S.name = 'weihnachtsmarkt:schattenleute'; this.S.raycast = () => {}; this.sNeu = true; wurzel.add(this.S);
    // zwei echte Figuren
    const sh = HUETTEN.find((h) => h.ware === 'santa'), [sx, sz] = lokal(sh, 0, .28); this.santa = this.figur({ outfit: 'opa', winter: false, seed: 6124, age: 71, female: false, color: '#b8272c', hat: { k: 'zipfel', c: '#b8272c' }, beard: 'lang', hairColor: '#f3efe6', fat: .95, height: 1.84, fern: true }, sx, ground(ctx, sh.x, sh.z) + .12, sz, sh.rot); this.santa?.play('sit', { seat: .52 }); const [lx, lz] = lokal(BUEHNE, 0, -1.0); this.leiterin = this.figur({ outfit: 'winter', seed: 4417, female: true, age: 46, color: '#6e1f22', fern: true }, lx, yb + .62, lz, BUEHNE.rot + PI); this.leiterin?.play('idle'); const K = KAETHE; this.kaethe = this.figur({ outfit: 'oma', seed: 11, female: true, age: 78, fern: true }, K.x - .3, Math.max(ground(ctx, K.x - 1.6, K.z), ground(ctx, K.x + 1.6, K.z), ground(ctx, K.x, K.z - .8)) + .27, K.z - .98, PI); this.kaethe?.play('stir'); // hinter ihrem Tresen, auf einer Kiste, sonst sieht man nur den Hut
  }
  figur(o, x, y, z, h) { try { const p = this.ctx.people.make(o); p.object3d.position.set(x, y, z); p.object3d.rotation.y = h; this.w.add(p.object3d); return p; } catch (e) { console.warn('[weihnachtsmarkt] Figur', e); return null; } }
  /** Menge mit warmem Schein: nachts leuchten die Buden den Leuten ins Gesicht, ohne echte Lampen */
  menge(n, outfits, variants) {
    const c = this.ctx.people.crowd(n, { outfits, variants, shadow: false, seed: 40, fern: [14, 19, 30][this.ctx.quality] }), m = c.mat, alt = m.onBeforeCompile, warm = this.warm; m.onBeforeCompile = (s, r) => { alt.call(m, s, r); s.uniforms.uWarm = warm; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uWarm;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3( 1., .6, .3 ) * uWarm * ( .3 + .9 * max( 0., .35 + .65 * normal.y ) * ( .55 + .45 * abs( normal.x ) ) );'); }; m.customProgramCacheKey = () => 'figurmengeMarkt'; this.w.add(c.object3d); return c;
  }
  /** Saat, die genau diese Variante ergibt (nur) oder diese vermeidet (ausser) */
  saaten(c, nur, ausser) { const n = c.v.length, v = (s) => Math.floor(hash(s, 1) * n) % n; return (i) => { for (let s = i * 41 + 3; s < i * 41 + 400; s++) { const k = v(s); if (nur != null ? k === nur : k !== ausser) return s; } return i + 1; }; }
  /** Läden auf oder zu: Verkäufer da oder weg, Gäste bleiben noch (bis 22 Uhr dünner) */
  stand(offen, licht) { if (!this.A) return; this.offen = offen; const n = offen ? 1 : licht ? .45 : 0; this.g.forEach((p, i) => { const da = i < this.g.length * n && !p.weg; if (da !== (p.da ?? true)) { p.da = da; p.im = true; da ? this._hin(this.A, i, p) : this.A.hide(i); } }); this.fest.forEach((p, i) => { const da = offen && !p.weg; if (da !== (p.da ?? true)) { p.da = da; p.im = true; da ? this._hin(this.B, i, p) : this.B.hide(i); } }); for (const f of [this.santa, this.leiterin]) if (f) f.object3d.visible = offen; this.sNeu = true; }
  /** Käthe steht am Stand, wenn sie nicht gerade in der Geschichte, im Spiel oder auf Sonntagsfahrt ist */
  _kaethe(licht) { const { story: S, minigames: M } = this.ctx, da = licht > .5 && !S?.active && !M?.active && !((S?.progress?.percent ?? 0) >= 100); if (this.kaethe && this.kaethe.object3d.visible !== da) this.kaethe.object3d.visible = da; return da; }
  /** Nur wer im Blickfeld steht, wird gezeichnet (spart gut die Hälfte der Dreiecke). Fünfmal je Sekunde, mit Rand für schnelle Drehungen */
  blick() {
    const c = this.ctx.camera; if (!c?.matrixWorld) return; const e = c.matrixWorld.elements, l = Math.hypot(e[8], e[10]), steil = Math.abs(e[9]) > .75 || l < .3, fx = -e[8] / (l || 1), fz = -e[10] / (l || 1), k = Math.cos(Math.min(PI, Math.atan(Math.tan(c.fov * PI / 360) * c.aspect) + .42)), X = e[12], Z = e[14];
    for (const [L, C] of [[this.g, this.A], [this.fest, this.B]]) for (let i = 0; i < L.length; i++) { const p = L[i]; if (p.da === false) continue; const dx = p.x - X, dz = p.z - Z, d = Math.hypot(dx, dz), v = p.laden ? -(dx * sin(p.hr) + dz * cos(p.hr)) : 0 /* > 0: Kamera hinter der Hütte, da sieht man niemanden */, im = v < 1.4 && (steil || d < 5 || dx * fx + dz * fz > d * k); if (im === (p.im ?? true)) continue; p.im = im; if (im) this._hin(C, i, p); else C.hide(i); }
  }
  _hin(C, i, p) { C.set(i, { x: p.x + (p.ox ?? 0), y: p.y, z: p.z + (p.oz ?? 0), heading: p.h, anim: p.anim, seed: p.seed }); }
  /** Leute in den Kreisen (oder alle) verschwinden */
  weiche(trifft) { if (!this.A) return; for (const p of [...this.g, ...this.fest]) p.weg = trifft(p.x, p.z, .35, p); this.stand(this.offen, this.licht); }
  /** Chorleiterin dirigiert, solange gesungen wird */
  singt(an) { this.leiterin?.play(an ? 'balance' : 'idle'); }
  /** real: nur wenn die Kamera nah ist. karussell: { w, hub(t), fahrt } */
  update(dt, spieler, tempo, dunkel, licht, karussell) {
    if (!this.A) return; this.licht = licht > .5; this.warm.value = dunkel * licht * .52; if ((this.tb = (this.tb ?? 0) - dt) < 0) { this.tb = .2; this.blick(); } this.A.update(dt); this.B.update(dt); this.santa?.update(dt); this.leiterin?.update(dt); if (this._kaethe(licht)) this.kaethe?.update(dt);
    // Platz machen
    const A = this.A, p = spieler?.pos, v = spieler?.vel, s = tempo > 1.2, r0 = s ? 1.5 : .72; if (p) for (let i = 0; i < this.g.length; i++) { const g = this.g[i]; if (g.da === false || g.im === false) continue; const qx = g.x + g.ox, qz = g.z + g.oz; let dx = qx - p.x, dz = qz - p.z, zx = 0, zz = 0; const d0 = dx * dx + dz * dz; if (d0 < 90) { if (s && v) { const l = Math.hypot(v.x, v.z) || 1, fx = v.x / l, fz = v.z / l, f = Math.max(0, Math.min(l * .9, dx * fx + dz * fz)); dx -= fx * f; dz -= fz * f; if (Math.hypot(dx, dz) < .05) { dx = -fz * .05; dz = fx * .05; } } const d = Math.hypot(dx, dz) || .01; if (d < r0) { zx = dx / d * (r0 - d + .1); zz = dz / d * (r0 - d + .1); } }
      if (!zx && !zz && !g.ox && !g.oz) continue; const soll = zx || zz, k = soll ? Math.min(1, dt * 9) : Math.min(1, dt * .9), nx = soll ? g.ox + zx * k : g.ox * (1 - k), nz = soll ? g.oz + zz * k : g.oz * (1 - k), m = Math.hypot(nx, nz), c = m > 1.7 ? 1.7 / m : 1; g.ox = m < .02 ? 0 : nx * c; g.oz = m < .02 ? 0 : nz * c; if (soll && s && !g.schreck) { g.schreck = 1.6; A.set(i, { anim: 'arms' }); } else if (g.schreck && (g.schreck -= dt) <= 0) { g.schreck = 0; A.set(i, { anim: g.anim }); } A.set(i, { x: g.x + g.ox, z: g.z + g.oz, y: g.y }); this.sNeu = true; }
    if (this.sNeu) { this.sNeu = false; const m = new THREE.Matrix4(); let n = 0; for (const g of this.g) if (g.da !== false) { const k = g.kind ? .74 : 1; this.S.setMatrixAt(n++, m.makeScale(k, k, k).setPosition(g.x + g.ox, g.y, g.z + g.oz)); } this.S.count = n; this.S.instanceMatrix.needsUpdate = true; }
    // Kinder auf den Pferden
    const da = this.offen && karussell.da; if (da !== this.rDa) { this.rDa = da; this.R.object3d.visible = da; } if (da) { for (const r of this.reiter) if (karussell.besetzt !== r.t) { const q = karussell.sitz(r.t); this.R.set(r.i, { x: q.x, y: q.y - .4, z: q.z, heading: q.h }); } else this.R.set(r.i, { x: KARUSSELL.x, y: -40, z: KARUSSELL.z, heading: 0 }); this.R.update(dt); }
  }
  dispose() { for (const c of [this.A, this.B, this.R]) c?.dispose(); for (const f of [this.santa, this.leiterin, this.kaethe]) if (f) { f.object3d.removeFromParent(); f.dispose?.(); } if (this.S) { this.S.removeFromParent(); this.S.geometry.dispose(); this.S.dispose(); this.sm.dispose(); } }
}
