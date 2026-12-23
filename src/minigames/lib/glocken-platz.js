// Der Platz unter der Glockenstube für "glocken": Leute, die erst zuhören, dann klatschen, dann tanzen; dazu Zaungäste, Lichterkette, Konfetti. Weltkoordinaten.
import * as THREE from 'three';
import { mat } from '../../gfx/materials.js';
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler(), C = new THREE.Color();
const BUNT = ['#c8433a', '#2f7d8c', '#e0a53a', '#6d8f3f', '#8d5a9b', '#d9d2c2', '#3d5a94', '#b86a3c'];
const LEUTE = [['oma', 11, 1], ['opa', 23, 0], ['tourist', 31, 0], ['kellner', 42, 0], ['koch', 57, 0], ['kind', 64, 1], ['student', 73, 1], ['magd', 85, 1], ['polizei', 66, 0], ['musiker', 97, 0]];
export class Platz {
  /** stelle(x, z) rechnet Stubenkoordinaten in Weltkoordinaten um */
  constructor(g, stelle, hoehe) {
    this.g = g; this.stelle = stelle; this.stim = 0; this.zeit = 0; this.dreh = 0; this.schreck = 0; this.jubel = 0; this.eigene = []; const nah = g.ctx.quality > 0 ? 10 : 7;
    this.ringe = [{ x: -7.3, z: -11.6, r: 2.1 }, { x: 7.1, z: -11.9, r: 2.0 }]; this.leute = [];
    LEUTE.slice(0, nah).forEach(([outfit, seed, female], i) => { let p; try { p = g.person({ outfit, seed, female: !!female, color: BUNT[i % 8], ...(outfit === 'kind' ? { height: 1.28, age: 9 } : {}) }); } catch (e) { console.warn('[glocken] Figur', outfit, e); return; }
      const solo = i >= 8, R = this.ringe[i % 2], k = i >> 1; this.leute.push({ p, i, solo, R, a: k / 4 * Math.PI * 2 + (i % 2) * .5, x: solo ? (i === 8 ? -2.6 : 2.4) : 0, z: solo ? -19 : 0, anim: '', h: 0, spr: 0, ab: .16 + (i * 7 % 10) * .022 }); });
    this.leute.forEach((l) => { l.p.play?.('idle'); l.anim = 'idle'; });
    // Zaungäste: instanzierte Menge; je besser es läuft, desto mehr kommen angelaufen (fehlt das Figurensystem, bleibt es leer)
    const n = g.ctx.quality > 1 ? 56 : g.ctx.quality ? 44 : 24; this.gaeste = [];
    try { this.menge = g.ctx.people?.crowd?.(n, { outfits: ['alltag', 'tourist', 'kind', 'student', 'oma', 'alltag', 'opa', 'sport'], variants: 8, shadow: g.ctx.quality > 0 }); } catch (e) { console.warn('[glocken] Menge', e); }
    if (this.menge) { g.add(this.menge.object3d); g.off.push(() => this.menge.dispose()); for (let i = 0; i < n; i++) { const w = (i / (n - 1) - .5) * 1.5 + g.rnd(-.05, .05), d = 21.5 + (i * 5 % 4) * 1.5 + g.rnd(-.5, .5), [X, Z] = stelle(Math.sin(w) * d * 1.02, -Math.cos(w) * d + 2), hit = g.world.collideCircle(X, Z, .35, g.y(X, Z)); this.gaeste.push({ x: hit.x, z: hit.z, ab: .02 + (i * 13 % n) / n * .72, da: 0, weg: 8 + i % 3 * 2, anim: '', tanzt: i % 5 < 3 }); } }
    // Lichterkette
    const pt = [], add = (a, b, hang, k) => { for (let i = 0; i <= k; i++) { const t = i / k; pt.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(Math.PI * t) * hang, a[2] + (b[2] - a[2]) * t]); } };
    const hp = -hoehe + 5.6; add([-5.4, 2.6, -5.5], [-11, hp, -22], .9, 18); add([5.4, 2.6, -5.5], [11, hp, -22], .9, 18); add([-11, hp, -22], [11, hp, -22], 1.5, 22);
    this.lampM = new THREE.MeshBasicMaterial({ toneMapped: false }); this.eigene.push(this.lampM); const lm = this.lampen = new THREE.InstancedMesh(new THREE.SphereGeometry(.11, 9, 7).scale(1, 1.2, 1), this.lampM, pt.length), L = []; const y0 = this.boden = g.y(...stelle(0, -11)) ; pt.forEach(([x, y, z], i) => { const [X, Z] = stelle(x, z); P.set(X, y0 + hoehe + y, Z); L.push(P.x, P.y + .12, P.z); lm.setMatrixAt(i, M.makeTranslation(P.x, P.y, P.z)); lm.setColorAt(i, C.set(['#ffd27a', '#ff8d5c', '#ffe9b8', '#8fd0c8'][i % 4])); }); lm.frustumCulled = false; lm.castShadow = false; g.add(lm); this.lampN = pt.length;
    const seg = []; for (let i = 0; i + 5 < L.length; i += 3) { if (Math.hypot(L[i] - L[i + 3], L[i + 2] - L[i + 5]) < 3) seg.push(...L.slice(i, i + 6)); } const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3)); const lnm = new THREE.LineBasicMaterial({ color: '#2a2622' }); this.eigene.push(lnm); g.add(new THREE.LineSegments(lg, lnm));
    for (const s of [-1, 1]) { const [X, Z] = stelle(s * 11, -22), Y = g.y(X, Z), m = new THREE.Mesh(new THREE.CylinderGeometry(.06, .09, 5.9, 8), mat('darkwood')); m.position.set(X, Y + 2.95, Z); m.castShadow = true; g.add(m); }
    // Konfetti
    const kg = new THREE.PlaneGeometry(.11, .07), km = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); this.eigene.push(km); this.konf = new THREE.InstancedMesh(kg, km, 200); this.konf.frustumCulled = false; this.konf.castShadow = false; this.kd = Array(200).fill(null); this.ki = 0; for (let i = 0; i < 200; i++) { this.konf.setMatrixAt(i, M.makeScale(0, 0, 0)); this.konf.setColorAt(i, C.set(BUNT[i % 8]).lerp(new THREE.Color('#fff'), .25)); } g.add(this.konf);
  }
  konfetti(x, y, z, n, kraft = 4) { const [X, Z] = this.stelle(x, z), g = this.g; for (let i = 0; i < n; i++) { this.ki = (this.ki + 1) % 200; this.kd[this.ki] = { x: X, y: this.boden + y, z: Z, vx: g.rnd(-1, 1) * kraft, vy: g.rnd(.5, 1.5) * kraft, vz: g.rnd(-1, 1) * kraft, t: 0, d: g.rnd(2, 4), w: g.rnd(4, 12), a: g.rnd(0, 6) }; } }
  zucke() { this.schreck = 1.3; }
  juble(sek = 2) { this.jubel = Math.max(this.jubel, sek); }
  #anim(l, a, speed = 1) { if (l.anim !== a || Math.abs((l.tempo ?? 1) - speed) > .08) { l.anim = a; l.tempo = speed; l.p.play?.(a, { speed }); } }
  /** stim 0..1, takt = Liedzeit in Schlägen, bpm */
  frame(dt, stim, takt, bpm, blick, nacht = 0) {
    this.zeit += dt; this.stim += (stim - this.stim) * Math.min(1, dt * 1.6); const s = this.stim, g = this.g; this.schreck = Math.max(0, this.schreck - dt); this.jubel = Math.max(0, this.jubel - dt); this.dreh += dt * Math.max(0, s - .5) * 1.5; const huepf = Math.abs(Math.sin(takt * Math.PI)), bild = this.bild = (this.bild ?? 0) + 1;
    for (const l of this.leute) {
      const o = l.p.object3d, voll = s > .62, a = l.a + (voll || l.fest ? this.dreh * (l.R === this.ringe[0] ? 1 : -1) : 0); l.fest ||= voll; const px = l.solo ? l.x + Math.sin(this.zeit * .4 + l.i) * .3 * s : l.R.x + Math.sin(a) * l.R.r, pz = l.solo ? l.z : l.R.z + Math.cos(a) * l.R.r, [X, Z] = this.stelle(px, pz); if (l.y == null || bild % 12 === 0) l.y = g.y(X, Z);
      const mit = s > l.ab + .12; l.hop = (l.hop ?? 0) + ((mit ? Math.max(0, s - .3) * .22 : 0) - (l.hop ?? 0)) * Math.min(1, dt * 4); o.position.set(X, l.y + huepf * l.hop * (l.i % 2 ? 1 : .8), Z);
      let h; if (l.solo || s < .5 || this.schau) h = Math.atan2(-(blick.x - X), -(blick.z - Z)); else { const [cx, cz] = this.stelle(l.R.x, l.R.z); h = Math.atan2(-(cx - X), -(cz - Z)) + Math.sin(takt * Math.PI / 2 + l.i) * .5; } let dh = h - l.h; dh -= Math.round(dh / 6.2832) * 6.2832; l.h += dh * Math.min(1, dt * 5); o.rotation.y = l.h;
      if (this.jubel > 0 && (l.i % 3 !== 1 || this.jubel > 1)) this.#anim(l, 'cheer'); else if (this.schreck > .2 && l.i % 3 === 0 && s < .75) this.#anim(l, 'point'); else if (this.singt && s > .22 && l.i % 2 && s < .8) this.#anim(l, 'wave'); else if (s < l.ab) this.#anim(l, l.i % 4 === 2 ? 'talk' : 'idle'); else if (s < l.ab + .16) this.#anim(l, 'clap', bpm / 120); else this.#anim(l, 'dance', bpm / 120);
      l.p.update?.(dt);
    }
    if (this.menge) { const C = this.menge; if (this.zeit > (this.launeT ?? 0)) { this.launeT = this.zeit + .8; C.excite(this.jubel > 0 ? .95 : s * .8); }
      this.gaeste.forEach((b, i) => { const ziel = s > b.ab - (b.da ? .08 : 0) ? 1 : 0; if (b.da === ziel) { if (!ziel) return; const an = this.jubel > 0 ? (i % 4 ? 'cheer' : 'clap') : b.tanzt && s > Math.max(.5, b.ab + .1) ? 'dance' : 'publikum'; if (an !== b.anim) C.set(i, { anim: b.anim = an }); return; }
        const tempo = ziel ? 3.4 : 1.35, dx = blick.x - b.x, dz = blick.z - b.z, L = Math.hypot(dx, dz) || 1; b.da = ziel ? Math.min(1, b.da + dt * tempo / b.weg) : Math.max(0, b.da - dt * tempo / b.weg); if (!b.da) { C.hide(i); b.anim = ''; return; } const f = (1 - b.da) * b.weg / L, h = Math.atan2(-dx, -dz); b.anim = ziel ? 'run' : 'walk'; C.set(i, { x: b.x - dx * f, z: b.z - dz * f, heading: b.da === 1 || ziel ? h : h + Math.PI, anim: b.anim, scale: Math.min(1, .2 + b.da * 5) }); });
    }
    this.lampM.color.setScalar(.55 + nacht * .9 + .18 * nacht * huepf + .1 * s);
    let neu = false; this.kd.forEach((k, i) => { if (!k) return; neu = true; k.t += dt; if (k.t > k.d) { this.kd[i] = null; this.konf.setMatrixAt(i, M.makeScale(0, 0, 0)); return; } const br = Math.exp(-dt * 1.6); k.vx *= br; k.vz *= br; k.vy = Math.max(-1.3, k.vy - 5 * dt); k.x += (k.vx + Math.sin(k.t * k.w) * .5) * dt; k.y += k.vy * dt; k.z += k.vz * dt; this.konf.setMatrixAt(i, M.compose(P.set(k.x, k.y, k.z), Q.setFromEuler(E.set(k.t * k.w, k.a, k.t * k.w * .7)), S.setScalar(Math.min(1, (k.d - k.t) * 3)))); }); if (neu) this.konf.instanceMatrix.needsUpdate = true;
  }
  dispose() { for (const m of this.eigene) m.dispose(); for (const m of [this.konf, this.lampen]) m.dispose(); }
}
