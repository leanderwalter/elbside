// Licht bei Nacht: Lichtpunkte aller Laternen der Stadt (ein Aufruf), warme Lichtkreise am Boden (ein Aufruf), bis zu vier echte Punktlichter am Spieler. Dazu das Wasser der Bäche.
import * as THREE from 'three';
import { TYPEN } from './furniture-models.js';
export const FARBE = [new THREE.Color('#ffb866'), new THREE.Color('#ffdcae'), new THREE.Color('#ffc27a')];
const rand = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };
/** Lampenkopf in Weltkoordinaten */
export function kopf(L, out) { const l = TYPEN[L.t]?.licht ?? { y: 5.6, z: 0 }, s = L.s ?? 1; out.x = L.x + Math.sin(L.rot) * l.z * s; out.z = L.z + Math.cos(L.rot) * l.z * s; out.y = L.y + l.y * s; return out; }

export class Lichter {
  constructor(ctx, gruppe) {
    this.ctx = ctx; this.g = gruppe; this.v = new THREE.Vector3(); this.u = { uNacht: { value: 0 }, uPx: { value: 500 }, uNebel: { value: 0 }, uAuge: { value: new THREE.Vector3() }, uZeit: { value: 0 } };
    // Lichtkreise: Netz 5×5 je Laterne, Höhe vom Boden abgetastet
    const N = this.N = 340, Q = this.Q = 5, V = Q * Q, geo = new THREE.BufferGeometry(), ix = []; this.pos = new THREE.BufferAttribute(new Float32Array(N * V * 3), 3); this.dat = new THREE.BufferAttribute(new Float32Array(N * V * 4), 4); this.pos.setUsage(THREE.DynamicDrawUsage); this.dat.setUsage(THREE.DynamicDrawUsage);
    for (let n = 0; n < N; n++) for (let i = 0; i < Q - 1; i++) for (let j = 0; j < Q - 1; j++) { const a = n * V + j * Q + i; ix.push(a, a + Q, a + 1, a + 1, a + Q, a + Q + 1); } geo.setIndex(ix); geo.setAttribute('position', this.pos); geo.setAttribute('aDat', this.dat); this.frei = Array.from({ length: N }, (_, i) => N - 1 - i);
    const m = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, toneMapped: false,
      vertexShader: `attribute vec4 aDat; uniform vec3 uAuge; varying vec4 vD; varying float vF; varying vec2 vW; void main() { vD = aDat; vW = position.xz; vF = 1. - smoothstep(190., 250., distance(position, uAuge)); gl_Position = vF <= 0. ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(position, 1.); }`,
      fragmentShader: `uniform float uNacht, uNebel; varying vec4 vD; varying float vF; varying vec2 vW; float h(vec2 p) { return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); }
        void main() { float r = length(vD.xy), k = 1. - smoothstep(0., 1., r); k = k * k * .75 + k * .12; vec2 z = vW * 5.; vec2 f = abs(fract(z + vec2(floor(z.y) * .5, 0.)) - .5); float korn = mix(.86 + .24 * h(floor(z + vec2(floor(z.y) * .5, 0.))), 1., smoothstep(12., 40., (1. - vF) * 60. + 12.)); korn *= 1. - .22 * smoothstep(.36, .5, max(f.x, f.y));
          vec3 c = vD.w < .5 ? vec3(1., .66, .33) : vD.w < 1.5 ? vec3(1., .84, .62) : vec3(1., .72, .42); gl_FragColor = vec4(c * k * korn * vD.z * uNacht * vF * .34 * (1. - uNebel * .4), 1.); }` });
    this.kreise = new THREE.Mesh(geo, m); this.kreise.frustumCulled = false; this.kreise.renderOrder = 3; this.kreise.visible = false; this.kreise.name = 'lichtkreise'; gruppe.add(this.kreise);
    // echte Lichter: feste Zahl, damit sich kein Material neu übersetzen muss
    const n = [0, 3, 4][ctx.quality] ?? 3; this.echt = Array.from({ length: n }, () => { const l = new THREE.PointLight('#ffb866', 0, 17, 1.7); l.position.set(0, -200, 0); l.userData = { an: null, k: 0 }; gruppe.add(l); return l; });
  }
  /** Lichtpunkte der ganzen Stadt: liste [{x,y,z,art,gr}] */
  punkte(liste) {
    const N = liste.length, p = new Float32Array(N * 3), d = new Float32Array(N * 3); liste.forEach((l, i) => { p[i * 3] = l.x; p[i * 3 + 1] = l.y; p[i * 3 + 2] = l.z; d[i * 3] = l.art; d[i * 3 + 1] = l.gr; d[i * 3 + 2] = rand(l.x, l.z); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aDat', new THREE.BufferAttribute(d, 3));
    const m = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      vertexShader: `attribute vec3 aDat; uniform float uPx, uNacht, uNebel, uZeit; uniform vec3 uAuge; varying vec3 vC; varying float vA; void main() { vec4 v = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * v; float d = length(v.xyz), an = smoothstep(aDat.z * .5, aDat.z * .5 + .2, uNacht), roh = uPx * aDat.y / max(d, .5); gl_PointSize = clamp(roh, 1.7, 150.);
        float nah = smoothstep(2., 9., d); vA = an * mix(.34, 1., smoothstep(20., 160., d)) * nah * exp(-d * mix(.00016, .011, uNebel)) * min(1., roh / 1.7 * .8 + .12) * (aDat.z > .985 ? step(.12, fract(sin(floor(uZeit * 9.)) * 91.7)) : 1.); vC = aDat.x < .5 ? vec3(1., .62, .28) : aDat.x < 1.5 ? vec3(1., .82, .58) : vec3(1., .7, .4); if (vA < .004) gl_Position = vec4(2., 2., 2., 1.); }`,
      fragmentShader: `varying vec3 vC; varying float vA; void main() { float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard; float k = pow(1. - r, 2.6) * .55 + exp(-r * r * 26.) * .8; gl_FragColor = vec4(vC * k * vA, 1.); }` });
    if (this.halo) { this.halo.geometry.dispose(); this.halo.removeFromParent(); } this.halo = new THREE.Points(g, m); this.halo.frustumCulled = false; this.halo.renderOrder = 20; this.halo.visible = false; this.halo.name = 'laternenschein'; this.g.add(this.halo);
  }
  /** Lichtkreis für eine Laterne anlegen; gibt die Nummer zurück (für weg()) */
  kreis(L, boden) {
    const n = this.frei.pop(); if (n == null) return -1; const { Q } = this, k = kopf(L, this.v), kx = k.x, kz = k.z, art = L.t === 'girlande' ? 2 : TYPEN[L.t].licht.art, R = L.t === 'girlande' ? 7.6 : L.t === 'mast' ? 9.5 * L.s : L.t === 'pilz' ? 7 : 7.4, st = L.t === 'girlande' ? .6 : L.t === 'mast' ? .82 : 1;
    for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) { const a = i / (Q - 1) * 2 - 1, b = j / (Q - 1) * 2 - 1, x = kx + a * R, z = kz + b * R, e = n * Q * Q + j * Q + i; this.pos.setXYZ(e, x, boden(x, z) + .05, z); this.dat.setXYZW(e, a, b, st, art); } this._neu(n); return n;
  }
  weg(n) { if (n < 0) return; const V = this.Q * this.Q; for (let e = n * V; e < (n + 1) * V; e++) this.pos.setXYZ(e, 0, -500, 0); this._neu(n); this.frei.push(n); }
  _neu(n) { const V = this.Q * this.Q; this.pos.addUpdateRange(n * V * 3, V * 3); this.pos.needsUpdate = true; this.dat.addUpdateRange(n * V * 4, V * 4); this.dat.needsUpdate = true; }
  /** nah: Laternen in der Umgebung */
  frame(real, auge, spieler, nah, night) {
    const { ctx, u } = this, an = night > .02; u.uNacht.value = THREE.MathUtils.smoothstep(night, .12, .55); u.uAuge.value.copy(auge); u.uZeit.value += real; const w = ctx.sky?.weather; u.uNebel.value += ((w === 'fog' ? 1 : w === 'storm' || w === 'rain' ? .25 : w === 'snow' ? .3 : 0) - u.uNebel.value) * Math.min(1, real);
    this.kreise.visible = an; if (this.halo) { this.halo.visible = an; u.uPx.value = ctx.renderer.domElement.height / (2 * Math.tan(ctx.camera.fov * Math.PI / 360)); }
    if (!this.echt.length) return; if (an && (this.t = (this.t ?? 0) - real) < 0) { // nächste Laternen suchen
      this.t = .25; const p = spieler, D = []; for (const L of nah) { if (L.t === 'girlande') continue; const d = (L.x - p.x) ** 2 + (L.z - p.z) ** 2; if (d < 900) D.push([d, L]); } D.sort((a, b) => a[0] - b[0]); const soll = D.slice(0, this.echt.length).map((q) => q[1]), rest = new Set(soll); for (const l of this.echt) if (l.userData.an) { rest.has(l.userData.an) ? rest.delete(l.userData.an) : l.userData.geht = true; } this.warte = [...rest];
    }
    for (const l of this.echt) { const d = l.userData; if (!an) { d.an = null; l.intensity = 0; d.k = 0; continue; } if (d.geht || !d.an) { d.k = Math.max(0, d.k - real * 3); if (d.k === 0) { d.geht = false; d.an = this.warte?.shift() ?? null; if (d.an) { kopf(d.an, l.position); l.position.y -= .25; l.color.copy(FARBE[TYPEN[d.an.t].licht.art]); l.distance = d.an.t === 'mast' ? 22 : 17; } } } else d.k = Math.min(1, d.k + real * 3); l.intensity = d.k * u.uNacht.value * (d.an?.t === 'mast' ? 46 : 24); }
  }
}

/** fließendes Wasser der Bäche: ein gemeinsames Material, u = längs in Metern (Fließrichtung), v = quer 0..1 */
export function bachwasser(uZeit) {
  const m = new THREE.MeshStandardMaterial({ color: '#43524a', roughness: .12, metalness: .05 }); m.customProgramCacheKey = () => 'bachwasser';
  m.onBeforeCompile = (s) => { s.uniforms.uZeit = uZeit; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aFl; varying vec2 vFl;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFl = aFl;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vFl; uniform float uZeit; float bh(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float bn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(bh(i), bh(i + vec2(1., 0.)), f.x), mix(bh(i + vec2(0., 1.)), bh(i + 1.), f.x), f.y); }
      float bw(vec2 p) { return bn(vec2(p.x * 2.2 - uZeit * 1.5, p.y * 3.4)) * .6 + bn(vec2(p.x * 6. - uZeit * 2.6, p.y * 7. + uZeit * .3)) * .4; }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      { float r = abs(vFl.y - .5) * 2., st = bn(vec2(vFl.x * 5., vFl.y * 5.)), w = bw(vFl); diffuseColor.rgb = mix(diffuseColor.rgb * (.55 + .8 * st), diffuseColor.rgb * .35, smoothstep(.55, 1., r)); diffuseColor.rgb += vec3(.5, .56, .54) * smoothstep(.7, .82, w) * .55; }`)
      .replace('#include <normal_fragment_maps>', `{ float e = .06, a = bw(vFl), b = bw(vFl + vec2(e, 0.)), c = bw(vFl + vec2(0., e)); normal = normalize(normal + (viewMatrix * vec4((a - b) * 1.1, 0., (a - c) * 1.1, 0.)).xyz); }`); };
  return m;
}
