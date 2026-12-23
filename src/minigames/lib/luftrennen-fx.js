// Luftrennen: Teilchen (Rauch, Gischt, Funken, Konfetti in einem Zeichenaufruf je Mischart), Fahrtwindstriche, Schattenfleck, Leitpfeile.
import * as THREE from 'three';
const VS = /* glsl */`attribute vec4 a0; attribute vec4 a1; attribute vec4 a2; attribute vec4 a3; uniform float uZ, uH; uniform vec2 uW; varying vec4 vC; varying float vA; varying vec2 vR;
void main() { float t = uZ - a0.w, l = a1.w, q = t/l; if (t < 0. || q >= 1.) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; return; }
  float br = a2.w; vec3 p = a0.xyz + a1.xyz*(br > 0. ? (1. - exp(-br*t))/br : t); p.y -= .5*a2.z*t*t; p.xz += uW*min(t, 6.)*step(a2.z, .5); vec4 m = modelViewMatrix*vec4(p, 1.);
  float s = mix(a2.x, a2.y, 1. - pow(1. - q, 2.2)); gl_Position = projectionMatrix*m; gl_PointSize = min(520., s*uH*projectionMatrix[1][1]/max(.1, -m.z)); float art = floor(a3.w);
  vA = fract(a3.w)*smoothstep(0., .04, q)*pow(1. - q, art > 1.5 ? .4 : 1.4)*(art < .5 ? smoothstep(s*.7, s*2.2 + 4., -m.z) : 1.); vC = vec4(a3.rgb, art); float w = fract(sin(a0.w*91.7 + a0.x)*437.)*6.28 + (art > 2.5 ? t*7. : t*.4); vR = vec2(cos(w), sin(w)); }`;
const FS = /* glsl */`varying vec4 vC; varying float vA; varying vec2 vR; void main() { vec2 p = gl_PointCoord*2. - 1.; float a; vec3 c = vC.rgb; vec2 r = vec2(p.x*vR.x - p.y*vR.y, p.x*vR.y + p.y*vR.x);
  if (vC.w < .5) { float d = length(p) + .16*sin(r.x*5.)*cos(r.y*4.3); a = smoothstep(1., .15, d); c *= .84 + .2*clamp(-p.y*.8 + .3, 0., 1.); }
  else if (vC.w < 1.5) { a = smoothstep(1., .0, length(p)); }
  else if (vC.w < 2.5) { a = pow(max(0., 1. - length(p)), 1.6)*1.6; c *= 1.6; }
  else { a = step(abs(r.x), .72)*step(abs(r.y*(1.4 + 2.*abs(vR.x))), .7); }
  a *= vA; if (a < .004) discard; gl_FragColor = vec4(c, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
/** Teilchenwolke. art 0 Rauch, 1 Gischt, 2 Glut, 3 Konfetti */
export class Wolke {
  constructor(N = 5200, add = false) {
    this.N = N; this.i = 0; this.z = 0; const b = this.b = new THREE.InterleavedBuffer(new Float32Array(N * 16).fill(-99), 16); b.setUsage(THREE.DynamicDrawUsage); const g = new THREE.BufferGeometry(); for (let k = 0; k < 4; k++) g.setAttribute('a' + k, new THREE.InterleavedBufferAttribute(b, 4, k * 4)); g.setAttribute('position', new THREE.InterleavedBufferAttribute(b, 3, 0)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
    this.u = { uZ: { value: 0 }, uH: { value: 360 }, uW: { value: new THREE.Vector2() } }; const m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: this.u, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }); this.o = new THREE.Points(g, m); this.o.frustumCulled = false; this.o.renderOrder = add ? 6 : 5; this.o.name = 'teilchen'; this.von = -1; this.c = new THREE.Color(); this.ck = '';
  }
  /** ein Teilchen: Ort, Geschwindigkeit, Lebensdauer, Größe anfangs/am Ende (m), Fall (m/s²), Bremsung, Farbe, Deckkraft, Art, Alter (für gleichmäßige Spuren) */
  neu(x, y, z, vx, vy, vz, l, s0, s1, fall, brems, f, a, art = 0, alter = 0) { const o = this.i * 16, d = this.b.array; if (f !== this.ck) { this.c.set(f); this.ck = f; } d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = this.z - alter; d[o + 4] = vx; d[o + 5] = vy; d[o + 6] = vz; d[o + 7] = l; d[o + 8] = s0; d[o + 9] = s1; d[o + 10] = fall; d[o + 11] = brems; d[o + 12] = this.c.r; d[o + 13] = this.c.g; d[o + 14] = this.c.b; d[o + 15] = art + Math.min(.99, a); if (this.von < 0) this.von = this.i; this.n = (this.n ?? 0) + 1; this.i = (this.i + 1) % this.N; }
  stoss(x, y, z, n, o = {}) { const { v = 8, l = .8, s0 = .3, s1 = .6, fall = 9, brems = 1, f = '#fff', a = .9, art = 1, vx = 0, vy = 0, vz = 0, r = .3 } = o, F = Array.isArray(f) ? f : [f]; for (let i = 0; i < n; i++) { const w = Math.random() * 6.283, u = Math.random() * 2 - 1, q = Math.sqrt(1 - u * u), k = v * (.35 + Math.random() * .8); this.neu(x + Math.cos(w) * r * q, y + u * r, z + Math.sin(w) * r * q, vx + Math.cos(w) * q * k, vy + u * k, vz + Math.sin(w) * q * k, l * (.6 + Math.random() * .7), s0, s1, fall, brems, F[i % F.length], a, art); } }
  update(dt, h, W) { this.z += dt; const u = this.u; u.uZ.value = this.z; u.uH.value = h; if (W) u.uW.value.set(W.x * .35, W.z * .35); if (this.von >= 0) { const b = this.b; b.clearUpdateRanges(); if (this.n >= this.N || this.von + this.n > this.N) { b.addUpdateRange(0, this.i * 16); b.addUpdateRange(this.von * 16, (this.N - this.von) * 16); } else b.addUpdateRange(this.von * 16, this.n * 16); b.needsUpdate = true; this.von = -1; this.n = 0; } }
  weg() { this.o.geometry.dispose(); this.o.material.dispose(); }
}

/** Fahrtwind: Striche rund um die Kamera, laufen nach hinten */
export function fahrtwind() {
  const N = 90, p = new Float32Array(N * 6), e = new Float32Array(N * 2); for (let i = 0; i < N; i++) { const a = Math.random() * 6.283, r = 3 + Math.random() * 9, z = Math.random(); for (let k = 0; k < 2; k++) { p.set([Math.cos(a) * r, Math.sin(a) * r, z], (i * 2 + k) * 3); e[i * 2 + k] = k; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1)); const u = { uT: { value: 0 }, uA: { value: 0 }, uL: { value: 3 }, uC: { value: new THREE.Color('#ffffff') } };
  const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: 'attribute float e; uniform float uT, uL; varying float v; void main() { float z = fract(position.z + uT); vec3 p = vec3(position.xy*(1. + .35*sin(position.z*40.)), -70. + z*76. + e*uL); v = (1. - e)*smoothstep(0., .25, z)*smoothstep(1., .8, z); gl_Position = projectionMatrix*modelViewMatrix*vec4(p, 1.); }', fragmentShader: 'uniform float uA; uniform vec3 uC; varying float v; void main() { gl_FragColor = vec4(uC, v*uA); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const o = new THREE.LineSegments(g, m); o.frustumCulled = false; o.renderOrder = 8; o.visible = false;
  return { o, update(dt, cam, v, k) { u.uT.value = (u.uT.value + dt * v / 76) % 1; u.uA.value = k * .5; u.uL.value = 2 + v * .025; o.visible = k > .02; o.position.copy(cam.position); o.quaternion.copy(cam.quaternion); }, farbe(c) { u.uC.value.set(c); }, weg() { g.dispose(); m.dispose(); } };
}

/** weicher dunkler Fleck unter dem Flugzeug: zeigt Höhe und Lage über Grund */
export function schattenfleck() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.filter = 'blur(5px)'; x.fillStyle = '#000'; x.beginPath(); x.ellipse(64, 64, 7, 40, 0, 0, 7); x.fill(); x.fillRect(16, 44, 96, 15); x.fillRect(44, 92, 40, 8); const t = new THREE.CanvasTexture(c), g = new THREE.PlaneGeometry(11, 11).rotateX(-Math.PI / 2), m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), o = new THREE.Mesh(g, m); o.renderOrder = 2; o.rotation.order = 'YXZ';
  return { o, setze(x, y, z, h, hoehe, b) { o.position.set(x, y + .22, z); o.rotation.y = h; const s = 1 + hoehe * .012; o.scale.set(s * Math.max(.3, Math.abs(Math.cos(b))), 1, s); m.opacity = .62 * Math.max(0, 1 - hoehe / 75); o.visible = hoehe < 72; }, weg() { g.dispose(); m.dispose(); t.dispose(); } };
}

/** Leitpfeile auf der Ideallinie vor dem Spieler */
export function leitpfeile(n = 18) {
  const s = new THREE.Shape(); s.moveTo(0, 1.5); s.lineTo(2.2, -.7); s.lineTo(2.2, -1.7); s.lineTo(0, .45); s.lineTo(-2.2, -1.7); s.lineTo(-2.2, -.7); s.closePath(); const g = new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2 + .85), m = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .8, depthWrite: false, side: THREE.DoubleSide }), o = new THREE.InstancedMesh(g, m, n); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.frustumCulled = false; o.renderOrder = 4; for (let i = 0; i < n; i++) o.setColorAt(i, new THREE.Color('#fff'));
  return { o, n, weg() { g.dispose(); m.dispose(); o.dispose(); } };
}
