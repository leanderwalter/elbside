// Gemeinsame Effekte für Torwand und Streetball: Konfetti, Qualm/Funken, springende Zahlen, Ballhaut, Hilfen für Leinwandtexturen.
import * as THREE from 'three';

const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color(), V = new THREE.Vector3();
export const klemm = (v, a, b) => v < a ? a : v > b ? b : v;
export const weich = (a, b, x) => { const t = klemm((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const misch = (a, b, t) => a + (b - a) * t;
/** zufälliger Eintrag ohne direkte Wiederholung: ziehe(liste, merker) */
export function ziehe(liste, merk) { const k = merk.map ??= new Map(); let r = k.get(liste); if (!r?.length) { r = [...liste]; for (let i = r.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [r[i], r[j]] = [r[j], r[i]]; } k.set(liste, r); } return r.pop(); }

/** Papierschnipsel, Grashalme, Laub: kleine Blättchen mit Luftwiderstand. Ein Zeichenaufruf. */
export class Schnipsel {
  constructor(max = 260) {
    this.max = max; this.i = 0; this.n = 0; this.d = Array.from({ length: max }, () => ({ t: 0, l: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, a: 0, b: 0, c: 0, wa: 0, wb: 0, s: 1, g: 3, k: 2, u: 0 }));
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, .62), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .8 }), max); this.mesh.frustumCulled = false;
    M4.makeScale(0, 0, 0); for (let i = 0; i < max; i++) { this.mesh.setMatrixAt(i, M4); this.mesh.setColorAt(i, C.set('#fff')); } this.boden = 0;
  }
  /** o: {n, farben, tempo, hoch, streu, leben, groesse, g, zug, dir:[x,z]} */
  wurf(x, y, z, o = {}) {
    const F = o.farben ?? ['#d8483a', '#f0c23c', '#3d7fb8', '#5fa04e', '#f4efe2'], v = o.tempo ?? 3, up = o.hoch ?? 3, st = o.streu ?? .1;
    for (let q = 0; q < (o.n ?? 40); q++) { const i = this.i = (this.i + 1) % this.max, p = this.d[i], w = Math.random() * 6.283, r = v * (.25 + Math.random() * .75);
      Object.assign(p, { t: 0, l: (o.leben ?? 2.2) * (.6 + Math.random() * .6), x: x + (Math.random() - .5) * st, y: y + (Math.random() - .5) * st, z: z + (Math.random() - .5) * st, vx: Math.cos(w) * r + (o.dir?.[0] ?? 0), vz: Math.sin(w) * r + (o.dir?.[1] ?? 0), vy: up * (.4 + Math.random() * .8), a: Math.random() * 6, b: Math.random() * 6, c: Math.random() * 6, wa: (Math.random() - .5) * 16, wb: (Math.random() - .5) * 16, s: (o.groesse ?? .07) * (.7 + Math.random() * .6), g: o.g ?? 5, k: o.zug ?? 1.8, u: Math.random() * 6 });
      this.mesh.setColorAt(i, C.set(F[Math.random() * F.length | 0])); } this.mesh.instanceColor.needsUpdate = true; this.n = 1;
  }
  update(dt, wind) {
    if (!this.n) return; let lebt = 0;
    for (let i = 0; i < this.max; i++) { const p = this.d[i]; if (p.t >= p.l) { if (p.l) { p.l = 0; M4.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, M4); } continue; }
      p.t += dt; lebt++; const k = Math.exp(-p.k * dt); p.vx = p.vx * k + (wind?.x ?? 0) * (1 - k); p.vz = p.vz * k + (wind?.z ?? 0) * (1 - k); p.vy = p.vy * k - p.g * dt;
      if (p.y > this.boden + .01) { p.x += (p.vx + Math.sin(p.t * 6 + p.u) * .35) * dt; p.z += (p.vz + Math.cos(p.t * 5 + p.u) * .35) * dt; p.y = Math.max(this.boden + .008, p.y + p.vy * dt); p.a += p.wa * dt; p.b += p.wb * dt; } else { p.a = Math.PI / 2; p.b = 0; }
      const s = p.s * Math.min(1, (p.l - p.t) * 3); M4.compose(P.set(p.x, p.y, p.z), Q.setFromEuler(E.set(p.a, p.b, p.c)), S.set(s, s, s)); this.mesh.setMatrixAt(i, M4); }
    this.mesh.instanceMatrix.needsUpdate = true; if (!lebt) this.n = 0;
  }
  weg() { this.mesh.material.dispose(); this.mesh.dispose(); }
}

/** Weiche Punkte: Qualm, Staub, Funken, Flammen, Leuchtspur. Vormultipliziertes Alpha, damit Rauch und Glut in einem Aufruf gehen. */
export class Dunst {
  constructor(max = 420) {
    this.max = max; this.i = 0; this.p = Array.from({ length: max }, () => ({ t: 1, l: 0 })); const g = this.geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 4); this.inf = new Float32Array(max * 2);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('farbe', new THREE.BufferAttribute(this.col, 4)); g.setAttribute('info', new THREE.BufferAttribute(this.inf, 2)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation, uniforms: { hoehe: { value: 720 } },
      vertexShader: 'attribute vec4 farbe;attribute vec2 info;uniform float hoehe;varying vec4 vF;varying float vG;void main(){vF=farbe;vG=info.y;vec4 q=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*q;gl_PointSize=info.x*hoehe*projectionMatrix[1][1]*.5/max(.1,-q.z);}',
      fragmentShader: 'varying vec4 vF;varying float vG;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.15,d);a*=a*vF.a;if(a<.004)discard;gl_FragColor=vec4(vF.rgb*(1.+vG*1.6),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\ngl_FragColor=vec4(gl_FragColor.rgb*a,a*(1.-vG));}' });
    this.mesh = new THREE.Points(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
  }
  /** o: {n, farbe, ende, tempo, hoch, streu, leben, groesse, wuchs, glut 0..1, g, zug, alpha, v:[x,y,z]} */
  wurf(x, y, z, o = {}) {
    for (let q = 0; q < (o.n ?? 8); q++) { this.i = (this.i + 1) % this.max; const w = Math.random() * 6.283, h = Math.random() * 2 - 1, r = Math.sqrt(1 - h * h), v = (o.tempo ?? 1) * (.4 + Math.random() * .6), s = o.streu ?? .05;
      C.set(o.farbe ?? '#ddd6c8'); const a = [C.r, C.g, C.b]; C.set(o.ende ?? o.farbe ?? '#ddd6c8');
      this.p[this.i] = { t: 0, l: (o.leben ?? .7) * (.6 + Math.random() * .6), x: x + (Math.random() - .5) * s, y: y + (Math.random() - .5) * s, z: z + (Math.random() - .5) * s, vx: Math.cos(w) * r * v + (o.v?.[0] ?? 0), vy: h * v + (o.hoch ?? 0) + (o.v?.[1] ?? 0), vz: Math.sin(w) * r * v + (o.v?.[2] ?? 0), a, b: [C.r, C.g, C.b], s: (o.groesse ?? .2) * (.7 + Math.random() * .6), w: o.wuchs ?? 1.5, e: o.glut ?? 0, g: o.g ?? 0, k: o.zug ?? 1.5, al: o.alpha ?? .7 }; }
  }
  update(dt, hoehe) {
    this.mat.uniforms.hoehe.value = hoehe; const { pos, col, inf } = this;
    for (let i = 0; i < this.max; i++) { const p = this.p[i]; if (p.t >= p.l) { inf[i * 2] = 0; col[i * 4 + 3] = 0; continue; } p.t += dt; const u = Math.min(1, p.t / p.l), k = Math.exp(-p.k * dt); p.vx *= k; p.vy = p.vy * k - p.g * dt; p.vz *= k; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; for (let j = 0; j < 3; j++) col[i * 4 + j] = p.a[j] + (p.b[j] - p.a[j]) * u; col[i * 4 + 3] = p.al * (1 - u) * Math.min(1, u * 12 + .3); inf[i * 2] = p.s * (1 + p.w * u); inf[i * 2 + 1] = p.e; }
    for (const a of ['position', 'farbe', 'info']) this.geo.attributes[a].needsUpdate = true;
  }
  weg() { this.mat.dispose(); this.geo.dispose(); }
}

/** Zahlen und Rufe, die an einer Stelle der Welt hochspringen */
export class Rufe {
  constructor(g, praefix) {
    this.g = g; this.box = g.html(`<style>.${praefix}ruf{position:absolute;left:0;top:0;white-space:nowrap;font-weight:800;letter-spacing:.01em;will-change:transform,opacity;text-shadow:0 2px 0 #0006,0 0 14px #0007;font-variant-numeric:tabular-nums}</style>`); this.kl = praefix + 'ruf'; this.l = [];
  }
  /** o: {farbe, px, leben, hoch} */
  neu(x, y, z, text, o = {}) { const d = document.createElement('div'); d.className = this.kl; d.textContent = text; d.style.color = o.farbe ?? '#fff'; d.style.fontSize = `${o.px ?? 30}px`; this.box.append(d); this.l.push({ d, x, y, z, t: 0, l: o.leben ?? 1.25, h: o.hoch ?? .7, dreh: (Math.random() - .5) * 7 }); if (this.l.length > 14) this.l.shift().d.remove(); }
  update(dt) {
    const c = this.g.ctx.camera, w = innerWidth, h = innerHeight;
    for (const r of this.l) { r.t += dt; const u = r.t / r.l; if (u >= 1) { r.d.remove(); r.aus = true; continue; } V.set(r.x, r.y + r.h * (1 - (1 - u) ** 3), r.z).project(c); const s = u < .12 ? misch(.4, 1.3, u / .12) : u < .22 ? misch(1.3, 1, (u - .12) / .1) : 1; r.d.style.opacity = V.z > 1 ? 0 : Math.min(1, (1 - u) * 3.2); r.d.style.transform = `translate(${klemm((V.x * .5 + .5) * w, 70, w - 70).toFixed(1)}px,${klemm((-V.y * .5 + .5) * h, h * .27, h - 60).toFixed(1)}px) translate(-50%,-50%) rotate(${r.dreh.toFixed(1)}deg) scale(${s.toFixed(3)})`; }
    if (this.l.some((r) => r.aus)) this.l = this.l.filter((r) => !r.aus);
  }
}

/** Leinwand -> Textur; malen(ctx2d, b, h) */
export function leinwand(b, h, malen, o = {}) { const c = document.createElement('canvas'); c.width = b; c.height = h; malen(c.getContext('2d'), b, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = o.aniso ?? 8; if (o.wieder) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }

const phi = (1 + Math.sqrt(5)) / 2;
function ecken() { // Flächenmitten des Fußballs: 12 Fünfecke, 20 Sechsecke
  const n = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); }, f = [], s = []; for (const a of [-1, 1]) for (const b of [-1, 1]) { f.push(n([0, a, b * phi]), n([a, b * phi, 0]), n([b * phi, 0, a])); s.push(n([0, a / phi, b * phi]), n([a / phi, b * phi, 0]), n([b * phi, 0, a / phi])); for (const c of [-1, 1]) s.push(n([a, b, c])); } return [f, s];
}
/** Klassischer Ball mit schwarzen Fünfecken als Hülle für SphereGeometry; farben: [sechseck, fünfeck, naht] */
export function fussballhaut(farben = ['#f3f1ea', '#1c1d20', '#8d8a82'], b = 512) {
  const h = b / 2, [F, S6] = ecken(), rgb = farben.map((f) => { C.set(f); C.convertLinearToSRGB(); return [C.r * 255, C.g * 255, C.b * 255]; });
  return leinwand(b, h, (g) => { const im = g.createImageData(b, h), d = im.data; for (let j = 0; j < h; j++) { const th = (j + .5) / h * Math.PI, sy = Math.cos(th), sr = Math.sin(th); for (let i = 0; i < b; i++) { const ph = (i + .5) / b * 2 * Math.PI, x = -Math.cos(ph) * sr, z = Math.sin(ph) * sr; let m1 = 0, m2 = 0, art = 0; for (let k = 0; k < 32; k++) { const q = k < 12 ? F[k] : S6[k - 12], v = (q[0] * x + q[1] * sy + q[2] * z) / (k < 12 ? 2.32744 : 2.26728); if (v > m1) { m2 = m1; m1 = v; art = k < 12 ? 1 : 0; } else if (v > m2) m2 = v; } const e = (m1 - m2) * 90, naht = klemm(1 - e, 0, 1), c = rgb[art], k = (j * b + i) * 4, rau = .97 + .03 * Math.sin(i * 1.7) * Math.sin(j * 2.1); for (let q = 0; q < 3; q++) d[k + q] = (c[q] + (rgb[2][q] - c[q]) * naht) * rau; d[k + 3] = 255; } } g.putImageData(im, 0, 0); });
}
/** Basketballhaut: Noppen, vier Rippen */
export function basketballhaut(farben = ['#c8622a', '#22191a'], b = 512) {
  const h = b / 2, rgb = farben.map((f) => { C.set(f); C.convertLinearToSRGB(); return [C.r * 255, C.g * 255, C.b * 255]; });
  return leinwand(b, h, (g) => { const im = g.createImageData(b, h), d = im.data; for (let j = 0; j < h; j++) { const th = (j + .5) / h * Math.PI, y = Math.cos(th), sr = Math.sin(th); for (let i = 0; i < b; i++) { const ph = (i + .5) / b * 2 * Math.PI, x = Math.cos(ph) * sr, z = Math.sin(ph) * sr, n1 = Math.abs(x), n2 = Math.abs(y), n3 = Math.abs(Math.abs(z) - .62 - y * y * .26 + x * x * .0) * .9, m = Math.min(n1, n2, n3), naht = klemm((.026 - m) * 90, 0, 1), nop = .9 + .1 * Math.sin(i * 1.05 + (j & 1) * 1.5) * Math.sin(j * 1.25) + (Math.sin(i * 12.9 + j * 78.2) * 43758.5 % 1) * .03, k = (j * b + i) * 4; for (let q = 0; q < 3; q++) d[k + q] = klemm((rgb[0][q] * nop) * (1 - naht) + rgb[1][q] * naht, 0, 255); d[k + 3] = 255; } } g.putImageData(im, 0, 0); });
}
/** Geometrien mit fester Farbe je Teil zu einer zusammenfassen. teile: [[geometrie, '#farbe'], ...] -> BufferGeometry mit color */
export function einfaerben(teile) {
  const p = [], n = [], c = []; for (const [g0, f] of teile) { const g = g0.index ? g0.toNonIndexed() : g0; C.set(f); const a = g.attributes.position, b = g.attributes.normal; for (let i = 0; i < a.count; i++) { p.push(a.getX(i), a.getY(i), a.getZ(i)); n.push(b.getX(i), b.getY(i), b.getZ(i)); c.push(C.r, C.g, C.b); } g0.dispose(); if (g !== g0) g.dispose(); }
  const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); r.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); r.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return r;
}
/** Quader/Zylinder schon verschoben und gedreht */
export const kasten = (w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => new THREE.BoxGeometry(w, h, d).applyMatrix4(M4.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(1, 1, 1)));
export const rohr = (r1, r2, h, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 12) => new THREE.CylinderGeometry(r1, r2, h, s).applyMatrix4(M4.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(1, 1, 1)));
/** Stange zwischen zwei Punkten */
export function stange(a, b, r = .03, s = 8) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), l = d.length(); Q.setFromUnitVectors(V.set(0, 1, 0), d.normalize()); return new THREE.CylinderGeometry(r, r, l, s).applyMatrix4(M4.compose(A.add(B).multiplyScalar(.5), Q, S.set(1, 1, 1))); }

/** Zuschauer: billige, aber lebendige Leute in fünf Zeichenaufrufen. leute: [{x,y,z,h (Blick), g (Größe)}] */
export class Publikum {
  constructor(leute, seed = 7) {
    let a = seed; const r = () => (a = a * 1664525 + 1013904223 >>> 0) / 4294967296, n = leute.length; this.l = leute.map((q) => ({ g: 1, ...q, ph: r() * 6.28, tr: .8 + r() * .5, laut: .55 + r() * .45 })); this.jubel = 0; this.schreck = 0; this.t = 0;
    const gesicht = leinwand(128, 64, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 128, 64); c.fillStyle = '#2b2422'; for (const x of [90, 102]) { c.beginPath(); c.ellipse(x, 31, 2, 2.9, 0, 0, 7); c.fill(); } c.strokeStyle = '#8a4a3c'; c.lineWidth = 1.6; c.beginPath(); c.arc(96, 39, 5, .35, 2.8); c.stroke(); });
    const M = (o) => new THREE.MeshStandardMaterial({ roughness: .9, ...o }), kap = (o, u, h) => { const g = new THREE.CapsuleGeometry(1, 1.3, 4, 10); g.scale(o, h, u); return g; };
    const rumpf = kap(.185, .115, .175); rumpf.translate(0, 1.12, 0); const bein = new THREE.CylinderGeometry(.075, .06, .8, 8); bein.translate(0, .42, 0); const b2 = bein.clone(); bein.translate(-.09, 0, 0); b2.translate(.09, 0, 0); const beine = einfaerben([[bein, '#fff'], [b2, '#fff'], [kasten(.11, .07, .24, -.09, .035, -.04), '#444'], [kasten(.11, .07, .24, .09, .035, -.04), '#444']]);
    const kopf = new THREE.SphereGeometry(.118, 14, 10); kopf.scale(.92, 1.12, 1); const haar = new THREE.SphereGeometry(.127, 12, 7, 0, 6.29, 0, 1.75); haar.scale(.95, 1.08, 1.02); haar.rotateX(.42); const arm = new THREE.CapsuleGeometry(.043, .46, 3, 8); arm.translate(0, -.27, 0);
    this.teile = { rumpf: new THREE.InstancedMesh(rumpf, M(), n), beine: new THREE.InstancedMesh(beine, M({ vertexColors: true }), n), kopf: new THREE.InstancedMesh(kopf, M({ map: gesicht, roughness: .75 }), n), haar: new THREE.InstancedMesh(haar, M(), n), arme: new THREE.InstancedMesh(arm, M(), n * 2) }; this.tex = gesicht;
    const O = ['#b8443c', '#3f6f9e', '#e2b64a', '#5b8a55', '#e9e4d8', '#7a5a86', '#d9824a', '#4d6b74', '#c9b79a', '#2f3e52'], B = ['#33415a', '#54504a', '#7c7466', '#2c2e33', '#6d5a46'], H = ['#e3b48e', '#d9a57e', '#c98f68', '#f0c6a4', '#8d5b3e'], K = ['#3a2a20', '#6b4a2c', '#b98f4e', '#1f1c1b', '#8f8c88', '#d9d4cc', '#7d3b22'];
    this.root = new THREE.Group(); for (const [k, m] of Object.entries(this.teile)) { m.frustumCulled = false; m.castShadow = k === 'rumpf' || k === 'beine'; this.root.add(m); }
    this.l.forEach((q, i) => { const o = q.farbe ?? O[r() * O.length | 0]; this.teile.rumpf.setColorAt(i, C.set(o)); this.teile.beine.setColorAt(i, C.set(B[r() * B.length | 0])); this.teile.kopf.setColorAt(i, C.set(H[r() * H.length | 0])); this.teile.haar.setColorAt(i, C.set(K[r() * K.length | 0])); this.teile.arme.setColorAt(i * 2, C.set(o)); this.teile.arme.setColorAt(i * 2 + 1, C.set(o)); });
    this.G = new THREE.Matrix4(); this.L = new THREE.Matrix4(); this.update(0);
  }
  /** 1 = Freudentaumel, klingt von selbst ab */
  juble(v = 1) { this.jubel = Math.max(this.jubel, v); this.schreck = 0; }
  stoehne(v = 1) { this.schreck = Math.max(this.schreck, v); this.jubel *= .3; }
  update(dt) {
    this.t += dt; this.jubel = Math.max(0, this.jubel - dt * .42); this.schreck = Math.max(0, this.schreck - dt * .7); const { G, L, t } = this, T = this.teile;
    this.l.forEach((q, i) => {
      const j = klemm(this.jubel * 1.5 * q.laut, 0, 1), e = klemm(this.schreck * 1.4 * q.laut, 0, 1) * (1 - j), tk = t * 7.5 * q.tr + q.ph, hop = j * Math.abs(Math.sin(tk)) * .2, wieg = Math.sin(t * 1.1 * q.tr + q.ph) * .03;
      E.set(-e * .08, q.h + Math.sin(t * .35 + q.ph) * .12 * (1 - j), wieg); M4.compose(P.set(q.x, q.y + hop, q.z), Q.setFromEuler(E), S.setScalar(q.g)); G.copy(M4);
      T.rumpf.setMatrixAt(i, G); T.beine.setMatrixAt(i, G); L.compose(P.set(0, 1.545, -.01), Q.setFromEuler(E.set(e * -.18 + j * .15 + Math.sin(t * .7 + q.ph) * .04, Math.sin(t * .5 + q.ph * 2) * .25, 0)), S.set(1, 1, 1)); L.premultiply(G); T.kopf.setMatrixAt(i, L); L.compose(P.set(0, 1.56, .012), Q, S.set(1, 1, 1)); L.premultiply(G); T.haar.setMatrixAt(i, L);
      for (const s of [-1, 1]) { const hoch = j * (2.5 + Math.sin(tk + s) * .35) + e * 2.35 + .08 + Math.sin(t * .9 + q.ph + s) * .03, au = s * (j * .28 - e * .75 + .12); L.compose(P.set(s * .215, 1.33, 0), Q.setFromEuler(E.set(hoch, 0, au)), S.set(1, 1, 1)); L.premultiply(G); T.arme.setMatrixAt(i * 2 + (s > 0 ? 1 : 0), L); }
    });
    for (const m of Object.values(T)) m.instanceMatrix.needsUpdate = true;
  }
  weg() { this.tex.dispose(); for (const m of Object.values(this.teile)) { m.material.dispose(); m.dispose(); } }
}
