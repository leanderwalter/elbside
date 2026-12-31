// Leute auf dem Weihnachtsmarkt: Gäste an Hütten, Stehtischen und Feuerkörben, Grüppchen mitten auf dem Platz, Bummler auf festen Runden, Zuhörer, Verkäufer, Chor, Kinder auf dem Karussell. Alles als Menge (people-crowd.js), dazu Weihnachtsmann und Chorleiterin. Wer wo steht und geht: weihnachtsmarkt-plaetze.js
// Wer im Weg steht, macht Platz: Kommt der Spieler (auf der Schwalbe mit Vorlauf), tritt die Figur zur Seite und danach zurück.
// Von außen: stand(offen, licht), weiche(trifft), singt(an), mund(t | null) Lied läuft seit t Sekunden, jubel(sek), freiblick(von, nach | null) wer der Kamera im Bild steht, tritt aus.
import * as THREE from 'three';
import { B } from '../life/people-rig.js';
import { ground } from './weihnachtsmarkt-boden.js';
import { BUEHNE, HUETTEN, KAETHE, KARUSSELL } from './weihnachtsmarkt-plan.js';
import { CHOR } from './weihnachtsmarkt-dinge.js';
import { ESSEN, gaeste, hash, wege } from './weihnachtsmarkt-plaetze.js';
import { LAUTE, LIEDLAENGE, SCHLAG, zeile } from './weihnachtsmarkt-klang.js';
const PI = Math.PI, TAU = PI * 2, { sin, cos, hypot, min, max, floor, random } = Math, lokal = (o, x, z) => { const c = cos(o.rot ?? 0), s = sin(o.rot ?? 0); return [o.x + x * c + z * s, o.z - x * s + z * c]; }, wrap = (a) => a - TAU * Math.round(a / TAU);
/** Mundform je Vokal: Breite, Höhe */
const MUND = { a: [1, 1], ä: [1.05, .85], e: [1.1, .55], i: [1.15, .4], o: [.72, .95], u: [.5, .6] }, WALK = 1.35;

/** Menge mit warmem Schein: nachts leuchten die Buden den Leuten ins Gesicht, ohne echte Lampen. warm = { value: 0..1 } */
export function warmeMenge(ctx, warm, n, outfits, variants, o = {}) {
  const c = ctx.people.crowd(n, { outfits, variants, shadow: false, seed: 40, fern: [14, 19, 30][ctx.quality], ...o }), m = c.mat, alt = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { alt.call(m, s, r); s.uniforms.uWarm = warm; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uWarm;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3( 1., .6, .3 ) * uWarm * ( .3 + .9 * max( 0., .35 + .65 * normal.y ) * ( .55 + .45 * abs( normal.x ) ) );'); }; m.customProgramCacheKey = () => 'figurmengeMarkt'; return c;
}
/** Saat, die genau die Variante nur ergibt oder ausser vermeidet: (i) -> seed */
export function saaten(c, nur, ausser) { const n = c.v.length, v = (s) => floor(hash(s, 1) * n) % n; return (i) => { for (let s = i * 41 + 3; s < i * 41 + 400; s++) { const k = v(s); if (nur != null ? k === nur : k !== ausser) return s; } return i + 1; }; }

export class Leute {
  constructor(ctx, wurzel, UM) {
    this.ctx = ctx; this.UM = UM; this.w = wurzel; this.warm = { value: 0 }; const q = ctx.quality, P = ctx.people, n = [44, 96, 130][q], nl = [8, 24, 32][q]; this.offen = true; this.t = 0; this.lauf = 0; if (!P?.crowd) return;
    const g = this.g = gaeste().slice(0, n); this.n = g.length; const A = this.A = this.menge(g.length + nl, ['winter', 'alltag', 'kind', 'opa', 'alltag', 'oma'], 6), kinder = saaten(A, 2), gross = saaten(A, null, 2);
    g.forEach((p, i) => { const k = p.kind; p.y = ground(ctx, p.x, p.z); p.seed = k ? kinder(i) : gross(i); A.set(i, { x: p.x, y: p.y, z: p.z, heading: p.h, anim: p.anim, seed: p.seed }); p.ox = p.oz = 0; p.i = i; });
    this._bummler(nl, kinder, gross); this.alle = [...g, ...this.l];
    // Verkäufer und Chor stehen erhöht und bleiben, wo sie sind
    const V = this.B = this.menge(HUETTEN.length + CHOR.length, ['winter', 'koch', 'alltag', 'oma'], 4), koch = saaten(V, 1), rest = saaten(V, null, 1), L = [];
    for (const h of HUETTEN) if (h.ware !== 'santa') { const [x, z] = lokal(h, h.ware === 'handbrot' ? .7 : h.nr % 2 ? .42 : -.35, .12); L.push({ x, z, y: ground(ctx, h.x, h.z) + .13, h: h.rot + (hash(h.nr) - .5) * .4, anim: ['idle', 'talk', 'wave', 'idle', 'arms'][h.nr % 5], seed: (ESSEN.has(h.ware) ? koch : rest)(h.nr), nr: h.nr, laden: 1, hr: h.rot }); }
    const yb = ground(ctx, BUEHNE.x, BUEHNE.z); CHOR.forEach(([x, y, z], i) => { const [a, b] = lokal(BUEHNE, x, z); L.push({ x: a, z: b, y: yb + y, h: BUEHNE.rot, anim: 'sing', seed: rest(i + 40), chor: 1 }); }); this.fest = L; L.forEach((p, i) => Object.assign(p, { i, ox: 0, oz: 0 })); L.forEach((p, i) => V.set(i, { x: p.x, y: p.y, z: p.z, heading: p.h, anim: p.anim, seed: p.seed }));
    const R = this.R = this.menge(6, ['kind', 'winter'], 2), rk = saaten(R, 0); this.reiter = [0, 2, 3, 6, 9, 11].map((t, i) => ({ t, i })); for (const r of this.reiter) R.set(r.i, { x: KARUSSELL.x, y: 0, z: KARUSSELL.z, anim: r.i % 3 === 1 ? 'sitclap' : 'sit', seed: rk(r.i) });
    // Schatten: grobe Ersatzkörper, die niemand sieht (im Bild nur ihre Schatten)
    const sg = new THREE.CapsuleGeometry(.21, 1.18, 1, 6); sg.translate(0, .86, 0); const sm = this.sm = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); this.S = new THREE.InstancedMesh(sg, sm, g.length + nl); this.S.castShadow = q > 0; this.S.frustumCulled = false; this.S.name = 'weihnachtsmarkt:schattenleute'; this.S.raycast = () => {}; this.sNeu = true; wurzel.add(this.S); const mg = new THREE.SphereGeometry(1, 8, 6), mm = new THREE.MeshBasicMaterial({ color: '#3a1015' }); this.M = new THREE.InstancedMesh(mg, mm, CHOR.length); this.M.frustumCulled = false; this.M.visible = false; this.M.name = 'weihnachtsmarkt:muender'; this.M.raycast = () => {}; wurzel.add(this.M); // Münder des Chors: nur zu sehen, solange gesungen wird
    // zwei echte Figuren
    const sh = HUETTEN.find((h) => h.ware === 'santa'), [sx, sz] = lokal(sh, 0, .28); this.santa = this.figur({ outfit: 'opa', winter: false, seed: 6124, age: 71, female: false, color: '#b8272c', hat: { k: 'zipfel', c: '#b8272c' }, beard: 'lang', hairColor: '#f3efe6', fat: .95, height: 1.84, fern: true }, sx, ground(ctx, sh.x, sh.z) + .12, sz, sh.rot); this.santa?.play('sit', { seat: .52 }); const [lx, lz] = lokal(BUEHNE, 0, -1.0); this.leiterin = this.figur({ outfit: 'winter', seed: 4417, female: true, age: 46, color: '#6e1f22', fern: true }, lx, yb + .62, lz, BUEHNE.rot + PI); this.leiterin?.play('idle'); const K = KAETHE; this.kaethe = this.figur({ outfit: 'oma', seed: 11, female: true, age: 78, fern: true }, K.x - .3, Math.max(ground(ctx, K.x - 1.6, K.z), ground(ctx, K.x + 1.6, K.z), ground(ctx, K.x, K.z - .8)) + .27, K.z - .98, PI); this.kaethe?.play('stir'); // hinter ihrem Tresen, auf einer Kiste, sonst sieht man nur den Hut
  }
  figur(o, x, y, z, h) { try { const p = this.ctx.people.make({ ...o, schatten: false }); /* stehen in Bude, Stand und Bühne ohnehin im Dunkeln */ p.object3d.position.set(x, y, z); p.object3d.rotation.y = h; this.w.add(p.object3d); return p; } catch (e) { console.warn('[weihnachtsmarkt] Figur', e); return null; } }
  menge(n, outfits, variants) { const c = warmeMenge(this.ctx, this.warm, n, outfits, variants); this.w.add(c.object3d); return c; }

  // --- Bummler: dieselbe Menge A, Nummern ab n. s = Weg auf der Runde, r = Richtung, q = Versatz nach rechts, paar = geht neben dem davor ---
  _bummler(m, kinder, gross) {
    const W = wege(), F = [.34, .3, .22, .14], voll = W.map(() => 0); this.l = []; for (let i = 0; i < m; i++) { const paar = i % 3 === 1; let k = 0; W.forEach((_, j) => { if (voll[j] / F[j] < voll[k] / F[k] - 1e-6) k = j; }); const w = paar ? this.l[i - 1].W : W[k]; voll[W.indexOf(w)]++;
      const a = paar ? this.l[i - 1] : null, r = a ? a.r : i % 2 ? -1 : 1, kind = a ? hash(i, 5) < .4 : false, p = { i: this.n + i, W: w, s: a ? a.s : hash(i, 3) * w.l, r, v: a ? a.v : .72 + hash(i, 4) * .4, q: a ? .72 : .1, kind, paar: !!a, chef: a, h: 0, ox: 0, oz: 0, anim: 'walk', pause: 6 + hash(i, 6) * 30, halt: 0, seed: (kind ? kinder : gross)(i + 300), im: true, da: true }; this._ort(p); p.y = ground(this.ctx, p.x, p.z); p.h = p.hs; this.l.push(p); this._hin(this.A, p.i, p); this._schritt(p); }
  }
  /** Ort und Blick auf der Runde */
  _ort(p) { const { P, n, l } = p.W, f = p.s / l * n, i = floor(f) % n, t = f - floor(f), j = (i + 1) % n, k = (i + 2) % n, h = (i + n - 1) % n, dx = (P[j * 2] - P[h * 2]) * (1 - t) + (P[k * 2] - P[i * 2]) * t, dz = (P[j * 2 + 1] - P[h * 2 + 1]) * (1 - t) + (P[k * 2 + 1] - P[i * 2 + 1]) * t, m = (hypot(dx, dz) || 1) * p.r, q = p.q; p.x = P[i * 2] * (1 - t) + P[j * 2] * t - dz / m * q; p.z = P[i * 2 + 1] * (1 - t) + P[j * 2 + 1] * t + dx / m * q; p.hs = Math.atan2(-dx / m, -dz / m); }
  /** Schritttempo passend zur Geschwindigkeit, damit niemand rutscht (Crowd.pick setzt es bei jedem Wechsel der Bewegung zurück) */
  _schritt(p) { const c = this.A.p[p.i]; if (c && p.anim === 'walk') { c.rate = p.v / WALK / this.A.map.walk.dur; c.ph = hash(p.i, 9) - this.A.t * c.rate; } }
  _gang(p, anim) { p.anim = anim; if (p.im && p.da) { this.A.set(p.i, { anim }); this._schritt(p); } }
  _laufen(dt) {
    for (const p of this.l) { if (p.da === false || p.tot || p.flucht || p.duckt) continue; const c = p.chef;
      if (c) { p.s = c.s; p.halt = c.halt; if (c.halt > 0 && p.anim === 'walk') this._gang(p, 'talk'); else if (!(c.halt > 0) && p.anim !== 'walk') this._gang(p, 'walk'); }
      else if (p.halt > 0) { if ((p.halt -= dt) <= 0) { p.pause = 14 + random() * 26; this._gang(p, 'walk'); } } else { p.s = (p.s + p.r * p.v * dt + p.W.l) % p.W.l; if ((p.pause -= dt) <= 0) { p.pause = 3; const z = this._ziel(p); if (z != null) { p.halt = 4 + random() * 6; p.zu = z; this._gang(p, random() < .4 ? 'point' : 'idle'); } } }
      if (p.halt > 0) { const zu = c ? Math.atan2(-(c.x - p.x), -(c.z - p.z)) : p.zu; p.h += wrap(zu - p.h) * min(1, dt * 4); } else { this._ort(p); p.h += wrap(p.hs - p.h) * min(1, dt * 5); p.y += (ground(this.ctx, p.x, p.z) - p.y) * min(1, dt * 8); }
      if (p.im && !p.ox && !p.oz) this.A.set(p.i, { x: p.x, y: p.y, z: p.z, heading: p.h }); } this.sNeu = true;
  }
  /** Gibt es hier etwas zu sehen? -> Blickrichtung zur nächsten Theke, sonst null (dann geht es weiter) */
  _ziel(p) { let b = null, m = 5.2; for (const h of HUETTEN) { const d = hypot(h.x - p.x, h.z - p.z), v = -((p.x - h.x) * sin(h.rot) + (p.z - h.z) * cos(h.rot)); if (v > 1.5 && d < m) { m = d; b = Math.atan2(-(h.x - p.x), -(h.z - p.z)); } } return b; }

  /** Läden auf oder zu: Verkäufer da oder weg, Gäste bleiben noch (bis 22 Uhr dünner) */
  stand(offen, licht) { if (!this.A) return; this.offen = offen; const n = offen ? 1 : licht ? .45 : 0, setz = (C, i, p, da) => { if (da === (p.da ?? true)) return; p.da = da; p.im = true; da ? this._hin(C, i, p) : C.hide(i); }; this.voll = n; this.g.forEach((p, i) => setz(this.A, i, p, i < this.g.length * n && !p.weg && !this._davor(p))); this.l.forEach((p, i) => setz(this.A, p.i, p, i < this.l.length * n && !p.weg && !this._davor(p))); this.fest.forEach((p, i) => setz(this.B, i, p, offen && !p.weg)); for (const f of [this.santa, this.leiterin]) if (f) f.object3d.visible = offen; this.sNeu = true; }
  /** Käthe steht am Stand, wenn sie nicht gerade in der Geschichte, im Spiel oder auf Sonntagsfahrt ist */
  _kaethe(licht) { const { story: S, minigames: M } = this.ctx, da = licht > .5 && !S?.active && !M?.active && !((S?.progress?.percent ?? 0) >= 100); if (this.kaethe && this.kaethe.object3d.visible !== da) this.kaethe.object3d.visible = da; return da; }
  /** Nur wer im Blickfeld steht, wird gezeichnet (spart gut die Hälfte der Dreiecke). Fünfmal je Sekunde, mit Rand für schnelle Drehungen */
  blick() {
    const c = this.ctx.camera; if (!c?.matrixWorld) return; const e = c.matrixWorld.elements, l = Math.hypot(e[8], e[10]), steil = Math.abs(e[9]) > .75 || l < .3, fx = -e[8] / (l || 1), fz = -e[10] / (l || 1), k = Math.cos(Math.min(PI, Math.atan(Math.tan(c.fov * PI / 360) * c.aspect) + .42)), X = e[12], Z = e[14];
    this.l.forEach((p, i) => { p.weg = !!this.trifft?.(p.x, p.z, .35, p); const da = i < this.l.length * this.voll && !p.weg && !this._davor(p); if (da !== p.da) { p.da = da; p.im = true; da ? this._hin(this.A, p.i, p) : this.A.hide(p.i); } }); // Bummler laufen auch in freigeräumte Kreise hinein, dort sind sie eben nicht zu sehen
    for (const [L, C] of [[this.alle, this.A], [this.fest, this.B]]) for (let i = 0; i < L.length; i++) { const p = L[i]; if (p.da === false) continue; const dx = p.x - X, dz = p.z - Z, d = Math.hypot(dx, dz), v = p.laden ? -(dx * sin(p.hr) + dz * cos(p.hr)) : 0 /* > 0: Kamera hinter der Hütte, da sieht man niemanden */, im = v < 1.4 && !(d < 1.05 && Math.abs(e[13] - p.y - 1.3) < 1.1) /* direkt vor der Linse wäre nur noch eine Mütze zu sehen */ && (steil || d < 5 || dx * fx + dz * fz > d * k); if (im === (p.im ?? true)) continue; p.im = im; if (im) this._hin(C, i, p); else C.hide(i); }
  }
  _hin(C, i, p) { C.set(i, { x: p.x + (p.ox ?? 0), y: p.y, z: p.z + (p.oz ?? 0), heading: p.h, anim: p.anim, seed: p.seed }); if (p.W) this._schritt(p); else if (p.chor && !p.tot) this._takt(i); }
  /** Leute in den Kreisen (oder alle) verschwinden */
  weiche(trifft) { if (!this.A) return; this.trifft = trifft; for (const p of [...this.alle, ...this.fest]) p.weg = trifft(p.x, p.z, .35, p); this.stand(this.offen, this.licht); }
  /** Beim Mitsingen: Wer der Kamera direkt vor der Linse steht, tritt aus dem Bild. von, nach: Kamera und Ziel, null = alle zurück */
  freiblick(von, nach) { if (!this.A) return; const l = von && (hypot(nach.x - von.x, nach.z - von.z) || 1); this.kegel = von ? { x: von.x, z: von.z, fx: (nach.x - von.x) / l, fz: (nach.z - von.z) / l } : null; this.stand(this.offen, this.licht); }
  _davor(p) { if (p.fort) return true; /* geflohen: weihnachtsmarkt-panik.js */ const k = this.kegel; if (!k) return false; const dx = p.x - k.x, dz = p.z - k.z, v = dx * k.fx + dz * k.fz; return v > -.9 && v < 4.6 && Math.abs(dx * k.fz - dz * k.fx) < .55 + max(0, v) * .16; }

  // --- Chor ---
  /** Chorleiterin dirigiert, solange gesungen wird; der Chor wiegt sich im Takt und macht den Mund auf */
  singt(an) { this.leiterin?.play(an ? 'balance' : 'idle'); this.gesang = an; this.lt = this.lied ?? 0; if (this.M) this.M.visible = false; if (an && this.B) { this.A.excite(.02); this.fest.forEach((p, i) => p.chor && !p.tot && this._takt(i)); } else if (!(this.freude > 0)) this.A?.excite(.15); }
  /** t: Sekunden seit Liedbeginn, null = der Chor singt gerade ohne uns */
  mund(t) { this.lied = t; }
  _takt(i) { const c = this.B.p[i]; if (!c) return; c.rate = 1 / (4 * SCHLAG); c.ph = (this.gesang ? this.lt : hash(i) * 3) * c.rate - this.B.t * c.rate; this.B.dirty = true; }
  _singen(dt) {
    const c = this.ctx.camera.position; if (hypot(c.x - BUEHNE.x, c.z - BUEHNE.z) > 42) { this.M.visible = false; return; } this.lt = this.lied ?? ((this.lt ?? 0) + dt) % LIEDLAENGE; let z = 0; while (z < 7 && this.lt > zeile(z).t + zeile(z).d + .4) z++; const rel = this.lt - zeile(z).t, b = min(7, max(0, floor(rel / SCHLAG))), f = rel / SCHLAG - b, form = MUND[LAUTE[z >> 2][z % 4][b]] ?? MUND.a, auf = rel < 0 ? (rel > -.4 ? .3 : 0) : rel > zeile(z).d + .2 ? 0 : min(1, .25 + f * 7) * (1 - .3 * min(1, f)), V = this.v3 ??= new THREE.Vector3(), Q = this.q4 ??= new THREE.Quaternion(), W = this.w3 ??= new THREE.Vector3(), M = this.m4 ??= new THREE.Matrix4(), O = this.o3 ??= new THREE.Vector3(0, 1, 0); let n = 0; this.puste = (this.puste ?? 0) - dt; const wer = this.puste <= 0 ? floor(random() * CHOR.length) : -1; if (wer >= 0) this.puste = .16;
    this.fest.forEach((p, i) => { if (!p.chor || p.tot || p.duckt) return; const k = n; if (p.da === false || p.im === false || auf < .05 || !this.B.punkt(i, B.head, V.set(0, 1.534, -.119))) return; const e = .8 + hash(i, 3) * .35; this.M.setMatrixAt(n++, M.compose(V, Q.setFromAxisAngle(O, p.h), W.set(.0225 * form[0] * (.6 + .4 * auf) * e, .021 * form[1] * auf * e, .011))); if (k === wer && auf > .5) this.ctx.peds?.winter?.dunst?.neu?.(V.x - sin(p.h) * .1, V.y, V.z - cos(p.h) * .1, { vx: -sin(p.h) * .4, vz: -cos(p.h) * .4, vy: .06, s: .05, s2: .24, leben: 1.3, a: .3 }); }); this.M.count = n; this.M.visible = n > 0; this.M.instanceMatrix.needsUpdate = true;
  }
  /** Beifall und gute Laune für sek Sekunden */
  jubel(sek = 5) { this.A?.excite(.9); this.freude = sek; }
  /** real: nur wenn die Kamera nah ist (die Mengen selbst taktet people.js, hier noch einmal liefe alles doppelt so schnell). karussell: { w, hub(t), fahrt } */
  update(dt, spieler, tempo, dunkel, licht, karussell) {
    if (!this.A) return; this.licht = licht > .5; this.warm.value = dunkel * licht * .52; if ((this.tb = (this.tb ?? 0) - dt) < 0) { this.tb = .2; this.blick(); } this._laufen(dt); if (this.freude > 0 && (this.freude -= dt) <= 0) this.A.excite(this.gesang ? .02 : .15); if (this.gesang && this.offen) this._singen(dt); this.santa?.update(dt); this.leiterin?.update(dt); if (this._kaethe(licht)) this.kaethe?.update(dt);
    // Platz machen
    const A = this.A, p = spieler?.pos, v = spieler?.vel, s = tempo > 1.2, r0 = s ? 1.5 : .72; if (p) for (let i = 0; i < this.alle.length; i++) { const g = this.alle[i]; if (g.da === false || g.im === false || g.tot) continue; const qx = g.x + g.ox, qz = g.z + g.oz; let dx = qx - p.x, dz = qz - p.z, zx = 0, zz = 0; const d0 = dx * dx + dz * dz; if (d0 < 90) { if (s && v) { const l = Math.hypot(v.x, v.z) || 1, fx = v.x / l, fz = v.z / l, f = Math.max(0, Math.min(l * .9, dx * fx + dz * fz)); dx -= fx * f; dz -= fz * f; if (Math.hypot(dx, dz) < .05) { dx = -fz * .05; dz = fx * .05; } } const d = Math.hypot(dx, dz) || .01; if (d < r0) { zx = dx / d * (r0 - d + .1); zz = dz / d * (r0 - d + .1); } }
      if (!zx && !zz && !g.ox && !g.oz) continue; const soll = zx || zz, k = soll ? Math.min(1, dt * 9) : Math.min(1, dt * .9), nx = soll ? g.ox + zx * k : g.ox * (1 - k), nz = soll ? g.oz + zz * k : g.oz * (1 - k), m = Math.hypot(nx, nz), c = m > 1.7 ? 1.7 / m : 1; g.ox = m < .02 ? 0 : nx * c; g.oz = m < .02 ? 0 : nz * c; if (soll && s && !g.schreck && !g.W) { g.schreck = 1.6; A.set(i, { anim: 'arms' }); } else if (g.schreck && (g.schreck -= dt) <= 0) { g.schreck = 0; A.set(i, { anim: g.anim }); } A.set(i, { x: g.x + g.ox, z: g.z + g.oz, y: g.y, heading: g.h }); this.sNeu = true; }
    if (this.sNeu) { this.sNeu = false; const m = new THREE.Matrix4(); let n = 0; for (const g of this.alle) if (g.da !== false && !g.tot) { const k = g.kind ? .74 : 1; this.S.setMatrixAt(n++, m.makeScale(k, k, k).setPosition(g.x + g.ox, g.y, g.z + g.oz)); } this.S.count = n; this.S.instanceMatrix.needsUpdate = true; }
    // Kinder auf den Pferden
    const da = this.offen && karussell.da; if (da !== this.rDa) { this.rDa = da; this.R.object3d.visible = da; } if (da) { for (const r of this.reiter) if (karussell.besetzt !== r.t) { const q = karussell.sitz(r.t); this.R.set(r.i, { x: q.x, y: q.y - .4, z: q.z, heading: q.h }); } else this.R.set(r.i, { x: KARUSSELL.x, y: -40, z: KARUSSELL.z, heading: 0 }); }
  }
  dispose() { for (const c of [this.A, this.B, this.R]) c?.dispose(); for (const f of [this.santa, this.leiterin, this.kaethe]) if (f) { f.object3d.removeFromParent(); f.dispose?.(); } if (this.M) { this.M.removeFromParent(); this.M.geometry.dispose(); this.M.material.dispose(); this.M.dispose(); } if (this.S) { this.S.removeFromParent(); this.S.geometry.dispose(); this.S.dispose(); this.sm.dispose(); } }
}
