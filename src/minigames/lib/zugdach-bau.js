// Gemeinsamer Baukasten für zugdach und draisine: Formen mit Eckenfarben (ein Zeichenaufruf je Modell), Gleisverlauf, Funken, Zahlen, die hochspringen.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const C = new THREE.Color(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), E = new THREE.Euler();
export const klemm = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, glatt = (a, b, v) => { v = klemm((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, daempf = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

/** Materialien des Spiels, werden in stop() mit weg() freigegeben */
export function stoffe() {
  const m = {
    matt: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, metalness: .02 }),
    blech: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .46, metalness: .22 }),
    licht: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    rauch: new THREE.MeshLambertMaterial({ color: '#f1efe9', transparent: true, opacity: .4, depthWrite: false }),
  };
  m.weg = () => { for (const k in m) if (m[k].dispose) { m[k].map?.dispose(); m[k].dispose(); } };
  return m;
}

/** Sammelt Formen zu einer Geometrie. Alle Formen: Farbe als '#rrggbb' oder [unten, oben] für einen weichen Verlauf nach oben. */
export class Bau {
  constructor() { this.l = []; }
  /** beliebige Geometrie mit Lage und Farbe aufnehmen */
  geo(g, farbe, x = 0, y = 0, z = 0, r = {}) {
    if (g.index) { const n = g.toNonIndexed(); g.dispose(); g = n; } for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.computeBoundingBox(); const b = g.boundingBox, n = g.attributes.position.count, c = new Float32Array(n * 3), two = Array.isArray(farbe), A = C.set(two ? farbe[0] : farbe).toArray(), B = two ? C.set(farbe[1]).toArray() : A, h = b.max.y - b.min.y || 1, p = g.attributes.position;
    for (let i = 0; i < n; i++) { const t = two ? (p.getY(i) - b.min.y) / h : 0; for (let k = 0; k < 3; k++) c[i * 3 + k] = A[k] + (B[k] - A[k]) * t; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.applyMatrix4(M.compose(P.set(x, y, z), Q.setFromEuler(E.set(r.x ?? 0, r.y ?? 0, r.z ?? 0, 'YXZ')), S)); this.l.push(g); return this;
  }
  /** Kasten: Breite x, Höhe y, Tiefe z; (x,y,z) = Mitte der Unterseite */
  box(w, h, d, x, y, z, farbe, r) { return this.geo(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), farbe, x, y, z, r); }
  /** Zylinder; achse 'x' | 'y' | 'z', (x,y,z) = Mitte (bei 'y': Mitte unten) */
  rohr(r0, r1, h, x, y, z, farbe, { achse = 'y', seg = 14, offen = false, von = 0, bis = Math.PI * 2, r } = {}) { const g = new THREE.CylinderGeometry(r1, r0, h, seg, 1, offen, von, bis); if (achse === 'y') g.translate(0, h / 2, 0); else if (achse === 'z') g.rotateX(-Math.PI / 2); else g.rotateZ(-Math.PI / 2); return this.geo(g, farbe, x, y, z, r); }
  kugel(r, x, y, z, farbe, { sx = 1, sy = 1, sz = 1, seg = 10, r: d } = {}) { return this.geo(new THREE.SphereGeometry(r, seg, Math.max(5, seg * .7 | 0)).scale(sx, sy, sz), farbe, x, y, z, d); }
  /** Profil [[x,y],…] (gegen den Uhrzeigersinn) entlang z von z0 bis z1 */
  profil(pts, z0, z1, farbe, x = 0, y = 0) { const s = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))), g = new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false, steps: 1 }); g.translate(0, 0, z0); return this.geo(g, farbe, x, y, 0); }
  /** Seitenprofil [[z,y],…] über die Breite w (z. B. Autos) */
  seite(pts, w, farbe, x = 0, y = 0, z = 0) { const s = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))), g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }); g.translate(0, 0, -w / 2).rotateY(-Math.PI / 2); return this.geo(g, farbe, x, y, z); }
  ring(r, d, x, y, z, farbe, { achse = 'x', seg = 18 } = {}) { const g = new THREE.TorusGeometry(r, d, 6, seg); if (achse === 'x') g.rotateY(Math.PI / 2); else if (achse === 'y') g.rotateX(Math.PI / 2); return this.geo(g, farbe, x, y, z); }
  /** Stange zwischen zwei Punkten */
  stab(a, b, r, farbe, seg = 6) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), l = d.length(), g = new THREE.CylinderGeometry(r, r, l, seg); g.applyMatrix4(new THREE.Matrix4().compose(A.add(B).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), S)); return this.geo(g, farbe); }
  get leer() { return !this.l.length; }
  geometrie() { const g = mergeGeometries(this.l, false); for (const x of this.l) x.dispose(); this.l = []; g.computeBoundingSphere(); return g; }
  netz(mat, schatten = true) { const m = new THREE.Mesh(this.geometrie(), mat); m.castShadow = m.receiveShadow = schatten; return m; }
}

/** Gleisverlauf aus rail.main: gleichmäßig alle 1 m, leicht geglättet. s in m, Richtung wie in den Daten. Außerhalb geht es gerade weiter. */
export class Gleis {
  constructor(roh, von = 0, bis = 1e9) {
    const n = roh.length / 3, S = [0]; for (let i = 1; i < n; i++) S.push(S[i - 1] + Math.hypot(roh[i * 3] - roh[i * 3 - 3], roh[i * 3 + 2] - roh[i * 3 - 1]));
    this.s0 = Math.max(0, von); const L = Math.min(S[n - 1], bis) - this.s0, N = this.n = Math.max(3, Math.floor(L) + 1), r = new Float32Array(N * 3);
    for (let i = 0, j = 0; i < N; i++) { const s = this.s0 + i; while (j < n - 2 && S[j + 1] < s) j++; const t = klemm((s - S[j]) / (S[j + 1] - S[j] || 1), 0, 1); for (let k = 0; k < 3; k++) r[i * 3 + k] = lerp(roh[j * 3 + k], roh[j * 3 + 3 + k], t); }
    this.p = new Float32Array(N * 3); const W = 7; for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) { let a = 0; const w = Math.min(W, i, N - 1 - i); for (let j = -w; j <= w; j++) a += r[(i + j) * 3 + k]; this.p[i * 3 + k] = a / (2 * w + 1); }
    this.k = new Float32Array(N); for (let i = 20; i < N - 20; i++) { let d = this._h(i + 18) - this._h(i - 18); d -= Math.PI * 2 * Math.round(d / Math.PI / 2); this.k[i] = d / 36; }
  }
  _h(i) { i = klemm(i, 1, this.n - 2); const p = this.p, a = i * 3; return Math.atan2(p[a - 3] - p[a + 3], p[a - 1] - p[a + 5]); }
  /** Punkt bei s, seitlich u (+ = rechts der Fahrtrichtung), Höhe v über Schienenoberkante */
  at(s, out, u = 0, v = 0) { const f = klemm(s - this.s0, -400, this.n + 400), i = klemm(Math.floor(f), 0, this.n - 2), t = f - i, a = i * 3, p = this.p; out.x = p[a] + (p[a + 3] - p[a]) * t; out.y = p[a + 1] + (p[a + 4] - p[a + 1]) * klemm(t, -2, 3) + v; out.z = p[a + 2] + (p[a + 5] - p[a + 2]) * t; if (u) { const h = this.heading(s); out.x += Math.cos(h) * u; out.z -= Math.sin(h) * u; } return out; }
  heading(s) { const f = s - this.s0, i = Math.floor(f), a = this._h(i), b = this._h(i + 1); return a + (b - a) * (f - i); }
  /** Krümmung 1/m, + = Linkskurve */
  kruemmung(s) { return this.k[klemm(Math.round(s - this.s0), 0, this.n - 1)]; }
  steigung(s) { const i = klemm(Math.round(s - this.s0), 3, this.n - 4), p = this.p; return (p[i * 3 + 10] - p[i * 3 - 8]) / 6; }
  /** nächster Punkt zu (x,z): s und Abstand */
  nahe(x, z) { let b = 1e18, k = 0; for (let i = 0; i < this.n; i += 4) { const d = (this.p[i * 3] - x) ** 2 + (this.p[i * 3 + 2] - z) ** 2; if (d < b) { b = d; k = i; } } for (let i = Math.max(0, k - 4); i <= Math.min(this.n - 1, k + 4); i++) { const d = (this.p[i * 3] - x) ** 2 + (this.p[i * 3 + 2] - z) ** 2; if (d < b) { b = d; k = i; } } return { s: this.s0 + k, d: Math.sqrt(b) }; }
}

/** Kleinteile: ein InstancedMesh, Weltkoordinaten. los({x,y,z,n,farbe,v:[x,y,z],streu,g,leben,gross,wind}) */
export class Funken {
  constructor(max = 220, geo = new THREE.IcosahedronGeometry(1, 0)) { this.max = max; this.m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: .8 }), max); this.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.m.frustumCulled = false; this.a = []; for (let i = 0; i < max; i++) { this.a.push({ t: 0 }); this.m.setColorAt(i, C.set('#fff')); this.m.setMatrixAt(i, M.makeScale(0, 0, 0)); } this.i = 0; }
  los(o) { for (let k = 0; k < (o.n ?? 1); k++) { const i = this.i = (this.i + 1) % this.max, q = this.a[i], s = o.streu ?? 1, R = () => (Math.random() - .5) * 2; Object.assign(q, { x: o.x + R() * (o.raum ?? .1), y: o.y + R() * (o.raum ?? .1), z: o.z + R() * (o.raum ?? .1), vx: (o.v?.[0] ?? 0) + R() * s, vy: (o.v?.[1] ?? 0) + (o.auf ?? .5) * s + R() * s, vz: (o.v?.[2] ?? 0) + R() * s, g: o.g ?? 9, zieh: o.zieh ?? 1.2, t: (o.leben ?? .8) * (.6 + Math.random() * .6), r: (o.gross ?? .05) * (.6 + Math.random() * .8), w: R() * (o.dreh ?? 9), wuchs: o.wuchs ?? 0, flach: o.flach ?? 1 }); q.T = q.t; const f = o.farbe; this.m.setColorAt(i, C.set(Array.isArray(f) ? f[Math.random() * f.length | 0] : f ?? '#fff')); } this.m.instanceColor.needsUpdate = true; }
  update(dt) { for (let i = 0; i < this.max; i++) { const q = this.a[i]; if (q.t <= 0) continue; q.t -= dt; if (q.t <= 0) { this.m.setMatrixAt(i, M.makeScale(0, 0, 0)); continue; } const d = Math.exp(-q.zieh * dt); q.vx *= d; q.vz *= d; q.vy = q.vy * d - q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const k = q.t / q.T, r = q.r * (q.wuchs ? 1 + q.wuchs * (1 - k) : 1) * Math.min(1, k * 3); M.compose(P.set(q.x, q.y, q.z), Q.setFromEuler(E.set(q.w * q.t, q.w * q.t * .7, 0)), S.set(r, r * q.flach, r)); S.set(1, 1, 1); this.m.setMatrixAt(i, M); } this.m.instanceMatrix.needsUpdate = true; }
  weg() { this.m.material.dispose(); this.m.dispose(); }
}

/** Zahlen und Rufe, die über einer Stelle der Welt hochspringen (HTML) */
export class Rufe {
  constructor(g) { this.g = g; this.el = g.html(`<style>.zr{position:absolute;font:800 calc(var(--ui,16px)*1.5)/1 var(--schrift-plakat,sans-serif);letter-spacing:.01em;color:#fff;text-shadow:0 2px 0 #0008,0 0 12px #0006;white-space:nowrap;transform:translate(-50%,-50%);animation:zr .95s cubic-bezier(.2,.9,.3,1) forwards}.zr.gross{font-size:calc(var(--ui,16px)*2.5);animation-duration:1.25s}@keyframes zr{0%{opacity:0;margin-top:14px;scale:.5}18%{opacity:1;scale:1.18}30%{scale:1}75%{opacity:1}100%{opacity:0;margin-top:-64px}}</style>`); this.v = new THREE.Vector3(); }
  /** alles weg, damit das Schlussbild frei ist */
  leer() { for (const e of this.el.querySelectorAll('.zr')) e.remove(); }
  ruf(text, pos, { farbe = '#fff', gross = false, dx = 0 } = {}) { const v = this.v.set(pos.x, pos.y, pos.z).project(this.g.ctx.camera), s = document.createElement('div'); s.className = 'zr' + (gross ? ' gross' : ''); s.textContent = text; s.style.color = farbe; s.style.left = klemm((v.x * .5 + .5) * 100 + dx, 12, 88) + '%'; s.style.top = klemm((.5 - v.y * .5) * 100, 14, 80) + '%'; if (v.z > 1) return; this.el.append(s); setTimeout(() => s.remove(), 1300); }
}

/** Name einer Taste am Gerät, das gerade benutzt wird. finger = Aufschrift des Knopfs, pad = Aktion oder fester Text am Gamepad */
export function tastName(g, aktion, finger, pad = aktion) { if (g.ctx.touch?.on) return finger; const p = g.input.lastDevice === 'gamepad', n = p && !g.input.bind?.[pad] ? pad : g.input.label?.(p ? pad : aktion); return n?.de ?? n ?? finger; }

/** Zeitlupe und Wackler, laufen in echter Zeit */
export class Wucht {
  constructor(ctx) { this.ctx = ctx; this.t = 0; this.st = 0; }
  zeitlupe(sek, faktor = .35) { this.t = sek; this.f = faktor; this.ctx.time.scale = faktor; }
  wackel(st) { this.st = Math.max(this.st, st); }
  update() { const r = this.ctx.time.real || .016; if (this.t > 0) { this.t -= r; if (this.t <= 0) this.ctx.time.scale = 1; } this.st = Math.max(0, this.st - r * 1.9 * (.4 + this.st)); }
  kamera(cam, t) { if (this.st <= 0) return; const a = this.st * this.st * .35; cam.position.x += Math.sin(t * 71) * a; cam.position.y += Math.sin(t * 83 + 1) * a; cam.rotation.z += Math.sin(t * 57) * a * .12; }
  ende() { this.ctx.time.scale = 1; }
}

/** Echte Züge von den Spielgleisen nehmen, solange gespielt wird (linien: Nummern aus rail.main). Neue schickt der Fahrplan danach von selbst. */
export function zuegeWeg(ctx, linien) {
  let n = 0; return {
    update() { const T = ctx.trains; if (n++ % 30 || !T?.entferne) return; for (const z of [...(T.list ?? [])]) if (linien.includes(z.line) && z !== T.fahrt?.an?.zug) try { T.entferne(z); } catch { /* fremdes System */ } },
  };
}
