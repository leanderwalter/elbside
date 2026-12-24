// Licht bei Nacht: Lichtpunkte aller Laternen der Stadt (ein Aufruf), warme Lichtkreise am Boden (ein Aufruf), bis zu vier echte Punktlichter am Spieler. Dazu das Wasser der Bäche.
import * as THREE from 'three';
import { TYPEN } from './furniture-models.js';
export const FARBE = [new THREE.Color('#ffb866'), new THREE.Color('#ffdcae'), new THREE.Color('#ffc27a')];
const rand = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };
/** Lampenkopf in Weltkoordinaten */
export function kopf(L, out) { const l = TYPEN[L.t]?.licht ?? { y: 5.6, z: 0 }, s = L.s ?? 1; out.x = L.x + Math.sin(L.rot) * l.z * s; out.z = L.z + Math.cos(L.rot) * l.z * s; out.y = L.y + l.y * s; return out; }

export class Lichter {
  constructor(ctx, gruppe) {
    this.ctx = ctx; this.g = gruppe; this.v = new THREE.Vector3(); this.u = { uNacht: { value: 0 }, uPx: { value: 500 }, uNebel: { value: 0 }, uAuge: { value: new THREE.Vector3() }, uZeit: { value: 0 }, uEcht: { value: Array.from({ length: 4 }, () => new THREE.Vector3(0, 0, 0)) } };
    // Lichtkreise: Netz 5×5 je Laterne, Höhe vom Boden abgetastet
    const N = this.N = 340, Q = this.Q = 5, V = Q * Q, geo = new THREE.BufferGeometry(), ix = []; this.pos = new THREE.BufferAttribute(new Float32Array(N * V * 3), 3); this.dat = new THREE.BufferAttribute(new Float32Array(N * V * 4), 4); this.pos.setUsage(THREE.DynamicDrawUsage); this.dat.setUsage(THREE.DynamicDrawUsage);
    for (let n = 0; n < N; n++) for (let i = 0; i < Q - 1; i++) for (let j = 0; j < Q - 1; j++) { const a = n * V + j * Q + i; ix.push(a, a + Q, a + 1, a + 1, a + Q, a + Q + 1); } geo.setIndex(ix); geo.setAttribute('position', this.pos); geo.setAttribute('aDat', this.dat); this.frei = Array.from({ length: N }, (_, i) => N - 1 - i);
    const m = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, toneMapped: false,
      vertexShader: `attribute vec4 aDat; uniform vec3 uAuge; varying vec4 vD; varying float vF; varying vec2 vW; void main() { vD = aDat; vW = position.xz; vF = 1. - smoothstep(190., 250., distance(position, uAuge)); gl_Position = vF <= 0. ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(position, 1.); }`,
      fragmentShader: `uniform float uNacht, uNebel; uniform vec3 uEcht[4]; varying vec4 vD; varying float vF; varying vec2 vW; float h(vec2 p) { return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
        void main() { float r = length(vD.xy), k = 1. - smoothstep(0., 1., r); k = k * k * .75 + k * .12; float korn = .93 + .14 * n(vW * 1.7);
          for (int i = 0; i < 4; i++) k *= 1. - .62 * uEcht[i].z * (1. - smoothstep(5., 11., distance(vW, uEcht[i].xy))); // hier leuchtet schon ein echtes Licht
          vec3 c = vD.w < .5 ? vec3(1., .66, .33) : vD.w < 1.5 ? vec3(1., .84, .62) : vec3(1., .72, .42); gl_FragColor = vec4(c * k * korn * vD.z * uNacht * vF * .32 * (1. - uNebel * .4), 1.); }` });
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
  /** Laterne L umgefahren (an = false) oder wieder aufgestellt */
  schalte(L, an) {
    L.aus = !an; if (!an) { this.weg(L.k); L.k = -1; for (const l of this.echt) if (l.userData.an === L) { l.userData.an = null; l.userData.k = 0; l.intensity = 0; } if (this.warte) this.warte = this.warte.filter((q) => q !== L); }
    const a = this.halo?.geometry.attributes.position; if (!a) return; const k = kopf(L, this.v), y = an ? 0 : -900; for (let i = 0; i < a.count; i++) if (Math.abs(a.getX(i) - k.x) < .3 && Math.abs(a.getZ(i) - k.z) < .3) { a.setY(i, an ? k.y : y); a.addUpdateRange(i * 3, 3); a.needsUpdate = true; }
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
    this.kreise.visible = an; if (this.halo) { this.halo.visible = an; u.uPx.value = ctx.renderer.bildHoehe / (2 * Math.tan(ctx.camera.fov * Math.PI / 360)); }
    if (!this.echt.length) return; if (an && (this.t = (this.t ?? 0) - real) < 0) { // nächste Laternen suchen
      this.t = .25; const p = spieler, D = []; for (const L of nah) { if (L.t === 'girlande') continue; const d = (L.x - p.x) ** 2 + (L.z - p.z) ** 2; if (d < 900) D.push([d, L]); } D.sort((a, b) => a[0] - b[0]); const soll = D.slice(0, this.echt.length).map((q) => q[1]), rest = new Set(soll); for (const l of this.echt) if (l.userData.an) { rest.has(l.userData.an) ? rest.delete(l.userData.an) : l.userData.geht = true; } this.warte = [...rest];
    }
    for (const l of this.echt) { const d = l.userData; if (!an) { d.an = null; l.intensity = 0; d.k = 0; continue; } if (d.geht || !d.an) { d.k = Math.max(0, d.k - real * 3); if (d.k === 0) { d.geht = false; d.an = this.warte?.shift() ?? null; if (d.an) { kopf(d.an, l.position); l.position.y -= .25; l.color.copy(FARBE[d.an.art ?? TYPEN[d.an.t].licht.art]); l.distance = d.an.t === 'mast' ? 22 : 17; } } } else d.k = Math.min(1, d.k + real * 3); l.intensity = d.k * u.uNacht.value * (d.an?.t === 'mast' ? 46 : 24) * (d.an?.kraft ?? 1); /* kraft, art: fremde Plätze dicht an einer Wand (Weihnachtsmarkt) brauchen weniger und weißeres Licht */ u.uEcht.value[this.echt.indexOf(l)].set(l.position.x, l.position.z, d.an ? d.k : 0); }
  }
}

/** Bachrinne: ein Band in Straßenhöhe, das im Fragment in die Tiefe schaut (Steinwände .5 m, darunter fließendes Wasser). aFl = (Meter längs, Meter quer zur Mitte), aRi = Fließrichtung (x,z) */
export function bachwasser(uZeit, breite) {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .2, metalness: 0 }); m.customProgramCacheKey = () => 'bachwasser3';
  m.onBeforeCompile = (s) => { s.uniforms.uZeit = uZeit; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aFl, aRi; varying vec2 vFl, vRi; varying vec3 vWo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFl = aFl; vRi = aRi; vWo = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vFl, vRi; varying vec3 vWo; uniform float uZeit; const float HB = ${(breite / 2).toFixed(3)}, TIEF = .5; float bh(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float bn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(bh(i), bh(i + vec2(1., 0.)), f.x), mix(bh(i + vec2(0., 1.)), bh(i + 1.), f.x), f.y); }
      float bw(vec2 p) { return bn(vec2(p.x * 1.6 - uZeit * 1.1, p.y * 3.)) * .6 + bn(vec2(p.x * 4.4 - uZeit * 2.1, p.y * 6. + uZeit * .2)) * .4; }`)
      .replace('#include <map_fragment>', `
      vec2 bT = normalize(vRi), bQ = vec2(-bT.y, bT.x); vec3 bR = normalize(vWo - cameraPosition), bN = vec3(0., 1., 0.); float bA = dot(bR.xz, bT), bC = dot(bR.xz, bQ), bD = max(-bR.y, .015), bt = TIEF / bD, bv = vFl.y + bC * bt, bRau = .16, bSp = .42; vec2 bp;
      if (abs(bv) < HB) { bp = vec2(vFl.x + bA * bt, bv); float st = bn(bp * 5.), kies = bn(bp * 13.), rand = smoothstep(HB, HB - .22, abs(bv)), w = bw(bp); diffuseColor.rgb = mix(vec3(.085, .082, .045), vec3(.27, .235, .145), st * .6 + kies * .4) * mix(.45, 1., rand); diffuseColor.rgb += vec3(.2, .23, .2) * smoothstep(.72, .86, w) * .5 * rand;
        float e = .05, b1 = bw(bp + vec2(e, 0.)), b2 = bw(bp + vec2(0., e)); vec2 g = (vec2(w - b1, w - b2)) * .9; bN = normalize(vec3(bT.x * g.x + bQ.x * g.y, 1., bT.y * g.x + bQ.y * g.y)); }
      else { float se = sign(bC), tt = (se * HB - vFl.y) / bC, y = tt * bD; bp = vec2(vFl.x + bA * tt, y); vec2 q = vec2(bp.x * 1.7 + floor(y / .17) * .5, y / .17), f = abs(fract(q) - .5); float fuge = smoothstep(.5, .4, f.y) * smoothstep(.5, .47, f.x); vec3 stein = mix(vec3(.3, .27, .2), vec3(.4, .36, .28), bh(floor(q))) * (.75 + .4 * bn(bp * 9.)) * mix(.45, 1., fuge); stein = mix(stein, vec3(.075, .1, .04), smoothstep(.22, .5, y + (bn(bp * 6.) - .5) * .2) * .8); diffuseColor.rgb = stein * mix(1., .4, y / TIEF); bN = normalize(vec3(-bQ.x * se, .55, -bQ.y * se)); bRau = .9; bSp = 1.; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = bRau;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(bN, 0.)).xyz);')
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nradiance = mix(vec3(dot(radiance, vec3(.3, .55, .15))), radiance, .5) * bSp;'); }; // Himmel nur gedämpft: ein flacher Bach ist braungrün, nicht tintenblau
  return m;
}
