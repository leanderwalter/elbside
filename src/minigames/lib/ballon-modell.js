// Der eigene Ballon: Hülle mit 24 Bahnen, Korb aus Weide, Brenner mit Flamme, Postsäcke am Korbrand. Ursprung = Korbboden Mitte, Blick nach -z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const C = new THREE.Color(), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S1 = new THREE.Vector3();
export const FARBE = { rot: '#b5392b', gruen: '#1c5a50', creme: '#f3ead6', messing: '#e0a840', tinte: '#1b1613', gelb: '#ffc83a' };

/** Sammelt Teile mit Eckenfarben zu einer Geometrie: ein Zeichenaufruf je Ding */
export class Bau {
  constructor() { this.l = []; }
  add(g, farbe, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    if (g.index) g = g.toNonIndexed(); else g = g.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    M4.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S1.set(sx, sy, sz)); g.applyMatrix4(M4); C.set(farbe);
    const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { c[i * 3] = C.r; c[i * 3 + 1] = C.g; c[i * 3 + 2] = C.b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); this.l.push(g); return this;
  }
  /** Stab von a nach b */
  stab(a, b, r, farbe, n = 5) { const A = V.set(...a).clone(), B = new THREE.Vector3(...b), d = B.clone().sub(A), l = d.length(), g = new THREE.CylinderGeometry(r, r, l, n, 1).toNonIndexed(); g.applyMatrix4(M4.compose(A.add(B).multiplyScalar(.5), Q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), S1.set(1, 1, 1))); return this.add(g, farbe); }
  fertig() { const g = mergeGeometries(this.l); for (const q of this.l) q.dispose(); this.l = []; return g; }
}
/** gemeinsames mattes Material für Eckenfarben; o: Leuchten usw. */
export const matt = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, metalness: 0, ...o });

export function leinwand(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); f(g, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
/** weicher Lichtfleck */
export const fleck = () => leinwand(64, 64, (g) => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.35, 'rgba(255,255,255,.55)'); q.addColorStop(.7, 'rgba(255,255,255,.13)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); });
export const SCHRIFT = '"Avenir Next Condensed","HelveticaNeue-CondensedBlack","Roboto Condensed","Bahnschrift","Arial Narrow",Impact,sans-serif';

// --- Hülle ---
const PROFIL = new THREE.SplineCurve([[.155, 0], [.27, .07], [.5, .18], [.76, .32], [.93, .45], [1, .58], [.985, .68], [.9, .79], [.7, .895], [.42, .965], [.12, .996], [.001, 1]].map(([r, y]) => new THREE.Vector2(r, y)));
export const HUELLE = { r: 9.4, h: 21, y: 4.3 };
export function huellenForm(bahnen = 24, je = 6, reihen = 36, r = HUELLE.r, h = HUELLE.h) {
  const nu = bahnen * je, pos = [], uv = [], idx = [], P = new THREE.Vector2();
  for (let j = 0; j <= reihen; j++) { const t = j / reihen; PROFIL.getPointAt(t, P); for (let i = 0; i <= nu; i++) { const a = i / nu * Math.PI * 2, b = Math.abs(Math.sin(a * bahnen / 2)), q = P.x * r * (1 - .035 * (1 - Math.sqrt(b)) * Math.sin(Math.PI * Math.min(1, P.y * 1.05))); pos.push(Math.sin(a) * q, P.y * h, Math.cos(a) * q); uv.push(i / nu, P.y); } }
  for (let j = 0; j < reihen; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.normal; for (let j = 0; j <= reihen; j++) { const a = j * (nu + 1), b = a + nu; V.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, V.x, V.y, V.z); n.setXYZ(b, V.x, V.y, V.z); }
  return g;
}
/** Stoffbahnen: grüner Sockel mit Messingzacken, Spruchband, rote Krone */
function stoff(g, W, H) {
  const N = 24, b = W / N, Y = (t) => H * (1 - t); g.fillStyle = FARBE.creme; g.fillRect(0, 0, W, H);
  const zacken = (von, spitz, tal, farbe, faktor = 1) => { g.fillStyle = farbe; g.beginPath(); g.moveTo(0, Y(von)); for (let i = 0; i <= N * 2; i++) g.lineTo(i * b / 2, Y(i % 2 ? spitz : tal)); g.lineTo(W, Y(von)); g.closePath(); g.fill(); };
  zacken(0, .43, .33, FARBE.messing); zacken(0, .39, .29, FARBE.rot); zacken(0, .345, .245, FARBE.gruen); for (let i = 0; i < N; i += 2) { g.fillStyle = '#2b6f63'; g.beginPath(); g.moveTo(i * b, Y(0)); g.lineTo(i * b, Y(.245)); g.lineTo((i + .5) * b, Y(.345)); g.lineTo((i + 1) * b, Y(.245)); g.lineTo((i + 1) * b, Y(0)); g.fill(); }
  zacken(1, .665, .765, FARBE.messing); zacken(1, .705, .805, FARBE.rot); zacken(1, .8, .88, FARBE.gruen); for (let i = 0; i < N; i += 2) { g.fillStyle = '#c84a38'; g.beginPath(); g.moveTo(i * b, Y(.9)); g.lineTo(i * b, Y(.805)); g.lineTo((i + .5) * b, Y(.705)); g.lineTo((i + 1) * b, Y(.805)); g.lineTo((i + 1) * b, Y(.9)); g.fill(); }
  g.fillStyle = FARBE.gruen; g.textAlign = 'center'; g.textBaseline = 'middle'; const s = H * .175;
  for (const x of [.25, .75]) { g.save(); g.translate(W * x, Y(.553)); g.scale(1.02, 1); g.font = `900 ${s}px ${SCHRIFT}`; g.fillStyle = FARBE.rot; g.fillText('LUFTPOST', 5, 5); g.fillStyle = FARBE.gruen; g.fillText('LUFTPOST', 0, 0); g.restore(); }
  for (const x of [0, .5, 1]) { const w = W * .062, h = w * .66; g.save(); g.translate(W * x, Y(.553)); g.fillStyle = FARBE.gelb; g.strokeStyle = FARBE.tinte; g.lineWidth = 6; g.beginPath(); g.rect(-w / 2, -h / 2, w, h); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-w / 2, -h / 2); g.lineTo(0, h * .1); g.lineTo(w / 2, -h / 2); g.stroke(); g.fillStyle = FARBE.rot; g.beginPath(); g.arc(0, h * .1, h * .17, 0, 7); g.fill(); g.restore(); }
  g.strokeStyle = 'rgba(40,24,10,.26)'; g.lineWidth = 3; for (let i = 0; i <= N; i++) { g.beginPath(); g.moveTo(i * b, 0); g.lineTo(i * b, H); g.stroke(); }
  g.strokeStyle = 'rgba(40,24,10,.1)'; g.lineWidth = 2; for (let t = .06; t < 1; t += .047) { g.beginPath(); g.moveTo(0, Y(t)); g.lineTo(W, Y(t)); g.stroke(); }
}

const FLAMME_V = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const FLAMME_F = `uniform float t, k; varying vec2 vUv; float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
void main(){ float y = vUv.y, x = abs(vUv.x - .5) * 2.; float w = n(vec2(vUv.x * 5., y * 4. - t * 9.)) * .6 + n(vec2(vUv.x * 11., y * 9. - t * 17.)) * .4; float b = (.34 + .3 * sin(min(y * 3.4, 3.1))) * (1. - y * .72) + (w - .5) * .42 * y; float a = smoothstep(b, b * .35, x) * smoothstep(1., .55, y + (w - .5) * .5);
vec3 c = mix(vec3(.25, .5, 1.6), vec3(2.4, 1.15, .32), smoothstep(.02, .22, y)); c = mix(c, vec3(3.2, 2.5, 1.5), smoothstep(.3, .0, x / max(b, .05)) * smoothstep(.75, .1, y)); gl_FragColor = vec4(c * a * k, a * k); }`;

/** baut den Ballon. -> { gruppe, korb, brennen(k), saecke(n), tick(dt, …) } */
export function ballonBauen() {
  const gruppe = new THREE.Group(); gruppe.name = 'ballon'; const eigen = [];
  const map = leinwand(2048, 1024, stoff), licht = leinwand(1024, 512, (g, w, h) => { g.drawImage(map.image, 0, 0, w, h); g.globalCompositeOperation = 'multiply'; const q = g.createLinearGradient(0, h, 0, 0); q.addColorStop(0, '#fff'); q.addColorStop(.3, '#f2c79a'); q.addColorStop(.62, '#a8683c'); q.addColorStop(1, '#3a2014'); g.fillStyle = q; g.fillRect(0, 0, w, h); }); eigen.push(map, licht);
  const mh = new THREE.MeshStandardMaterial({ map, emissiveMap: licht, emissive: new THREE.Color('#ffb877'), emissiveIntensity: .25, roughness: .62, side: THREE.DoubleSide }); eigen.push(mh);
  const huelle = new THREE.Mesh(huellenForm(), mh); huelle.position.y = HUELLE.y; huelle.castShadow = true; gruppe.add(huelle);

  // Korb: Weide als Muster, Lederrand, Gestell, Flaschen, Seile
  const weide = leinwand(256, 128, (g, w, h) => { g.fillStyle = '#7b532c'; g.fillRect(0, 0, w, h); for (let y = 0; y < 16; y++) for (let x = -1; x < 17; x++) { const o = y % 2 * 8, q = g.createLinearGradient(0, y * 8, 0, y * 8 + 8); q.addColorStop(0, '#5a3a1c'); q.addColorStop(.35, ['#c08d4f', '#b27f45', '#cb9a5b'][(x * 7 + y * 3 + 21) % 3]); q.addColorStop(1, '#6b4522'); g.fillStyle = q; g.beginPath(); g.roundRect(x * 16 + o + .6, y * 8 + .8, 15, 6.6, 3); g.fill(); } }); weide.wrapS = weide.wrapT = THREE.RepeatWrapping; eigen.push(weide);
  const mw = new THREE.MeshStandardMaterial({ map: weide, roughness: .9 }); eigen.push(mw); const korb = new THREE.Group(); gruppe.add(korb);
  const wand = (w, x, z, ry) => { const g = new THREE.BoxGeometry(w, 1.12, .09); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w * .75, u.getY(i) * 1.6); g.applyMatrix4(M4.compose(V.set(x, .6, z), Q.setFromEuler(E.set(0, ry, 0)), S1.set(1, 1, 1))); return g; };
  const kw = mergeGeometries([wand(2.6, 0, -.98, 0), wand(2.6, 0, .98, 0), wand(2.05, -1.3, 0, Math.PI / 2), wand(2.05, 1.3, 0, Math.PI / 2)]); const mk = new THREE.Mesh(kw, mw); mk.castShadow = true; korb.add(mk);
  const b = new Bau(); b.add(new THREE.BoxGeometry(2.7, .1, 2.05), '#4a3018', 0, .05, 0); for (const z of [-.98, .98]) b.add(new THREE.CylinderGeometry(.095, .095, 2.72, 8), '#6e3a1e', 0, 1.2, z, 0, 0, Math.PI / 2); for (const x of [-1.3, 1.3]) b.add(new THREE.CylinderGeometry(.095, .095, 2.05, 8), '#6e3a1e', x, 1.2, 0, Math.PI / 2);
  for (const x of [-1.28, 1.28]) for (const z of [-.96, .96]) { b.stab([x, 1.1, z], [x * .56, 2.75, z * .56], .045, '#e6dcc0', 6); for (const s of [.97, 1.35]) b.stab([x * .56, 2.75, z * .56], [x * s, HUELLE.y + .15, z * s], .018, '#3b332a', 4); }
  for (const s of [-1, 1]) { b.stab([-.72 * s, 2.75, -.54], [-.72 * s, 2.75, .54], .05, '#b9bcbe', 6); b.stab([-.72, 2.75, -.54 * s], [.72, 2.75, -.54 * s], .05, '#b9bcbe', 6); b.add(new THREE.CylinderGeometry(.17, .21, .46, 12), '#c9ccce', .27 * s, 2.92, 0); b.add(new THREE.TorusGeometry(.2, .03, 6, 14), '#8c6a3c', .27 * s, 2.82, 0, Math.PI / 2); b.add(new THREE.TorusGeometry(.19, .03, 6, 14), '#8c6a3c', .27 * s, 2.98, 0, Math.PI / 2); }
  for (const [x, z] of [[-1.05, -.72], [-1.05, .72]]) { b.add(new THREE.CylinderGeometry(.19, .19, .95, 12), '#c33a2c', x, .6, z); b.add(new THREE.SphereGeometry(.19, 12, 6), '#c33a2c', x, 1.07, z, 0, 0, 0, 1, .6, 1); b.add(new THREE.CylinderGeometry(.05, .05, .14, 6), '#d9ae4a', x, 1.23, z); }
  b.stab([1.3, 1.2, .98], [1.3, 2.9, 1.0], .02, '#d8c9a4', 5).add(new THREE.BoxGeometry(.02, .42, .7), '#f3ead6', 1.3, 2.66, 1.36).add(new THREE.BoxGeometry(.03, .14, .7), '#b5392b', 1.3, 2.8, 1.36);
  const mb = matt(); eigen.push(mb); const teile = new THREE.Mesh(b.fertig(), mb); teile.castShadow = true; korb.add(teile);

  // Postsäcke außen am Korb
  const sg = sackForm(), saecke = []; for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(sg, mb), s = i % 2 ? 1 : -1, r = i >> 1; m.position.set(-.95 + r * .63, .62, s * 1.24); m.scale.setScalar(.82); m.rotation.y = r * 1.3; m.castShadow = true; korb.add(m); saecke.push(m); }

  // Flamme und Schein
  const fm = new THREE.ShaderMaterial({ vertexShader: FLAMME_V, fragmentShader: FLAMME_F, uniforms: { t: { value: 0 }, k: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); eigen.push(fm);
  const fq = [0, Math.PI / 3, Math.PI * 2 / 3].map((a) => new THREE.PlaneGeometry(1.7, 4.4).translate(0, 2.2, 0).rotateY(a)), flamme = new THREE.Mesh(mergeGeometries(fq), fm); flamme.position.y = 3.1; flamme.visible = false; gruppe.add(flamme);
  const ft = fleck(); eigen.push(ft); const sm = new THREE.SpriteMaterial({ map: ft, color: '#ff9d4a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, fog: false }), schein = new THREE.Sprite(sm); eigen.push(sm); schein.scale.setScalar(9); schein.position.y = 4.2; gruppe.add(schein);

  let glut = 0, T = 0; const feder = { x: 0, z: 0, vx: 0, vz: 0, s: 0, vs: 0 };
  return {
    gruppe, korb, huelle, feder,
    saecke(n) { saecke.forEach((m, i) => { m.visible = i < n; }); },
    /** Stoß gegen die Hülle */
    stoss(k = 1) { feder.vs -= k; },
    /** ax, az: Beschleunigung waagerecht (m/s²), an: Brenner 0..1, nacht 0..1 */
    tick(dt, ax, az, an, nacht = .5) {
      T += dt; glut += (an - glut) * (1 - Math.exp(-dt * (an > glut ? 14 : 4.5))); const f = .9 + .1 * Math.sin(T * 41) * Math.sin(T * 23.7);
      mh.emissiveIntensity = .1 + .16 * nacht + glut * f * (.75 + .5 * nacht); flamme.visible = glut > .03; fm.uniforms.t.value = T; fm.uniforms.k.value = Math.min(1, glut * 1.3); flamme.scale.set(.8 + .3 * glut, .35 + .75 * glut * f, .8 + .3 * glut); sm.opacity = glut * f * .7; schein.scale.setScalar(6 + glut * 6);
      feder.vx += (-ax * .02 - feder.x * 5 - feder.vx * 1.5) * dt; feder.vz += (-az * .02 - feder.z * 5 - feder.vz * 1.5) * dt; feder.x += feder.vx * dt; feder.z += feder.vz * dt; feder.vs += (-feder.s * 42 - feder.vs * 4.2) * dt; feder.s += feder.vs * dt;
      gruppe.rotation.set(-feder.z, 0, feder.x); korb.rotation.set(feder.z * 1.6, 0, -feder.x * 1.6); const s = feder.s * .09; huelle.scale.set(1 - s * .6, 1 + s, 1 - s * .6);
    },
    weg() { for (const e of eigen) e.dispose(); },
  };
}

/** Postsack mit Schnur; Knoten bei y=0 */
export function sackForm() { const b = new Bau(), p = [[0, -.72], [.22, -.7], [.31, -.5], [.29, -.25], [.17, -.06], [.09, 0], [.15, .1], [0, .12]].map(([x, y]) => new THREE.Vector2(x, y)); b.add(new THREE.LatheGeometry(p, 12), '#ffc83a'); b.add(new THREE.TorusGeometry(.1, .032, 6, 12), '#b5392b', 0, 0, 0, Math.PI / 2); b.add(new THREE.BoxGeometry(.3, .2, .03), '#f8f2e2', 0, -.4, .29, -.12); b.add(new THREE.BoxGeometry(.3, .2, .03), '#f8f2e2', 0, -.4, -.29, .12); return b.fertig(); }
/** Fallender Sack mit drei Flatterbändern (viel größer als echt, damit man ihn aus der Höhe sieht) */
export function fallSack() {
  const b = new Bau(); const s = sackForm(); s.scale(2.4, 2.4, 2.4); const band = (farbe, a) => { const g = new THREE.PlaneGeometry(.34, 7, 1, 18).translate(0, 3.7, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + Math.sin(y * 1.5 + a) * .12 * y); p.setZ(i, Math.cos(y * 1.2 + a * 2) * .13 * y); } g.computeVertexNormals(); b.add(g, farbe, 0, .1, 0, 0, a); };
  band('#e2412d', 0); band('#fff4dc', 2.1); band('#ffb12e', 4.2); const g = b.fertig(), alt = g; const n = mergeGeometries([alt, s]); alt.dispose(); s.dispose(); return n;
}
