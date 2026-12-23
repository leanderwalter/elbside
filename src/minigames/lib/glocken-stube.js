// Glockenstube für "glocken": Raum, Glocken, Seile, Noten, Stockspieltisch, Tauben, Funken. Alles in Ortskoordinaten der Stube: x rechts, y hoch, -z hinaus auf den Platz, Boden der Spielbühne y = 0.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mat } from '../../gfx/materials.js';
export const FARBEN = ['#ff5a3c', '#ffb01f', '#8fd14a', '#2fb4e8', '#a27bf0', '#ff7fb2'], TASTEN = ['A', 'S', 'D', 'F', 'J', 'K'], PAD = ['←', '↑', '→', 'X', 'Y', 'B'];
export const AUGE = new THREE.Vector3(0, 1.7, 3.9), BLICK = new THREE.Vector3(0, .6, -3.2);
const V = THREE.Vector3, UP = new V(0, 1, 0), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new V(), S = new V(), C = new THREE.Color(), E = new THREE.Euler(), A = new V(), B = new V(), NULL = new THREE.Matrix4().makeScale(0, 0, 0);
const kasten = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.applyMatrix4(M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(1, 1, 1))); return g; };
const faerbe = (g, c, f) => { C.set(c); const n = g.attributes.position.count, a = new Float32Array(n * 3), p = g.attributes.position; for (let i = 0; i < n; i++) { const k = f ? f(p.getX(i), p.getY(i), p.getZ(i)) : 1; a[i * 3] = C.r * k; a[i * 3 + 1] = C.g * k; a[i * 3 + 2] = C.b * k; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const glatt = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const PROFIL = [[.001, .9], [.17, .9], [.2, .97], [.235, .96], [.262, .88], [.275, .82], [.29, .815], [.287, .78], [.3, .6], [.322, .42], [.36, .27], [.415, .15], [.43, .148], [.44, .12], [.505, .035], [.535, 0], [.505, -.012], [.47, .03], [.37, .2], [.3, .45], [.24, .78], [.001, .82]].map(([x, y]) => new THREE.Vector2(x, y - 1));
/** Glocke, Aufhängung im Ursprung, Mündungsradius r, hängt nach unten */
function glocke(r, band, seg = 28, schrift) {
  const k = r / .535, h = 1.02 * k, g = new THREE.LatheGeometry(PROFIL, seg); g.scale(k, h, k); g.translate(0, -.12 * k, 0); const t = [faerbe(g, '#e6b868', (x, y) => .72 + .34 * glatt(-1.1 * k, -.2 * k, y))];
  const b = new THREE.CylinderGeometry(.297 * k, .305 * k, .1 * h, seg, 1, true); b.translate(0, -.42 * h - .02 * k, 0); if (band) t.push(faerbe(b, band));
  for (const s of [-1, 1]) t.push(faerbe(new THREE.TorusGeometry(.075 * k, .028 * k, 6, 12, Math.PI).applyMatrix4(M.makeTranslation(s * .06 * k, -.14 * k, 0)), '#a9803f'));
  const st = new THREE.CylinderGeometry(.018 * k, .018 * k, .85 * h, 6); st.translate(0, -.62 * h, 0); t.push(faerbe(st, '#3a332c')); const kl = new THREE.SphereGeometry(.075 * k, 12, 9); kl.translate(0, -1.08 * h, 0); t.push(faerbe(kl, '#4a4038'));
  return mergeGeometries(t.map((x) => { x = x.index ? x.toNonIndexed() : x; x.deleteAttribute('uv'); return x; }));
}

export class Stube {
  constructor(g, kuestler) {
    this.g = g; this.root = new THREE.Group(); this.root.name = 'glockenstube'; this.zeit = 0; this.eigene = []; this.n = 0; this.kipp = 0; this.wackel = 0;
    this.#raum(); this.#auguste(); this.#noten(); this.#tauben(); this.#funken();
  }
  #m(m) { this.eigene.push(m); return m; }
  #mesh(geo, m, schatten = false) { const x = new THREE.Mesh(geo, m); x.castShadow = schatten; x.receiveShadow = true; x.userData.noShadow = !schatten; this.root.add(x); return x; }

  // --- Raum ---
  #raum() {
    const stein = mat('sandstone', { color: '#c9b08a' }), holz = mat('darkwood', { color: '#6b4a30' }), hell = mat('wood', { color: '#a77c4d' });
    // Stirnwand mit weitem Bogen bis zum Boden hinunter
    const sh = new THREE.Shape(); sh.moveTo(-9, -7); sh.lineTo(9, -7); sh.lineTo(9, 9); sh.lineTo(-9, 9); sh.closePath(); const loch = new THREE.Path(), w = 5, y0 = 3.05; loch.moveTo(-w, -7); loch.lineTo(-w, y0); loch.absellipse(0, y0, w, 1.75, Math.PI, 0, true); loch.lineTo(w, -7); loch.closePath(); sh.holes.push(loch);
    const wand = new THREE.ExtrudeGeometry(sh, { depth: .7, bevelEnabled: false, curveSegments: 28 }); wand.translate(0, 0, -5.3); const steine = [wand];
    // Keilsteine am Bogen, Kämpfer, Gesims
    for (let i = 0; i <= 16; i++) { const a = Math.PI * i / 16, x = Math.cos(a) * (w + .16), y = y0 + Math.sin(a) * (1.75 + .16), n = Math.atan2(Math.sin(a) / 1.75, Math.cos(a) / w); steine.push(kasten(i % 2 ? .5 : .62, .62 + (i === 8 ? .1 : 0), .16, x, y, -4.56, 0, 0, n)); }
    for (const s of [-1, 1]) { steine.push(kasten(.5, .26, 1, s * (w + .12), y0 - .1, -4.9)); for (let y = -6; y < y0 - .5; y += .62) steine.push(kasten(Math.round(y / .62) % 2 ? .42 : .6, .54, .14, s * (w + .2), y, -4.57)); steine.push(kasten(.5, 14, 9.5, s * 6.05, 1, .2)); steine.push(kasten(.22, .16, 9, s * 5.72, 2.35, 0)); }
    const ohneUv = (l) => mergeGeometries(l.map((x) => { x = x.index ? x.toNonIndexed() : x; x.deleteAttribute('uv'); return x; }));
    this.#mesh(ohneUv(steine), stein);
    // Glockenstuhl, Decke, Bühne, Balkon des Küsters
    const h = [kasten(11.4, .3, .34, 0, 4.1, -3.2), kasten(11.4, .26, .3, 0, 5.05, -1), kasten(11.4, .26, .3, 0, 5.05, 1.4)]; for (const s of [-1, 1]) { h.push(kasten(.3, 11, .3, s * 5.6, -.6, -3.2), kasten(.2, 2, .2, s * 4.9, 3.33, -3.2, 0, 0, s * .8)); } for (let x = -5; x <= 5; x += 1.25) h.push(kasten(.2, .24, 8.6, x, 5.3, 0));
    h.push(kasten(2.5, .16, .2, -4.3, -.14, .55), kasten(2.5, .16, .2, -4.3, -.14, -1.15), kasten(.09, 1.02, .09, -3.12, .5, .62), kasten(.09, 1.02, .09, -3.12, .5, -1.18), kasten(.09, .09, 1.9, -3.12, 1.0, -.28), kasten(.06, .06, 1.9, -3.12, .55, -.28), kasten(2.4, .09, .09, -4.3, 1.0, -1.2), kasten(2.4, .06, .06, -4.3, .55, -1.2), kasten(.14, 1.5, .14, -4.3, -.7, -1.0, .75, 0, 0));
    this.#mesh(ohneUv(h), holz, false);
    this.#mesh(ohneUv([kasten(2.5, .08, 1.9, -4.35, -.04, -.28), kasten(12, .12, 3, 0, -.06, 4.1), kasten(11.6, .06, 9.5, 0, 5.46, 0)]), hell);
    // Laterne neben dem Küster
    this.laterne = this.#mesh(ohneUv([new THREE.CylinderGeometry(.09, .11, .24, 6).applyMatrix4(M.makeTranslation(-3.12, 1.22, .62))]), mat('glow', { color: '#ffcf7a', glow: 1.4 }));
  }
  /** Spieltisch, Seile und Glocken für n Stimmen */
  seile(n, tasten = TASTEN) {
    if (this.satz) { this.root.remove(this.satz); this.satz.traverse((o) => o.geometry?.dispose()); }
    this.n = n; const G = this.satz = new THREE.Group(); this.root.add(G); const hell = mat('wood', { color: '#b98a55' }), dunkel = mat('darkwood', { color: '#57391f' }), bronze = mat('bronze', { color: '#ffffff', vertexColors: true, metalness: .32, roughness: .38 });
    this.S = []; this.B = []; this.dir = []; this.len = []; this.q = []; this.druckt = Array(n).fill(0); this.glueh = Array(n).fill(0); this.zug = Array(n).fill(0); this.puls = Array(n).fill(9); this.ampl = Array(n).fill(0); this.glocken = [];
    for (let i = 0; i < n; i++) { const u = i - (n - 1) / 2; this.S.push(new V(u * .37, .74, 1.75)); this.B.push(new V(u * .82, 3.08, -3.2)); const d = this.B[i].clone().sub(this.S[i]); this.len.push(d.length()); this.dir.push(d.normalize()); this.q.push(new THREE.Quaternion().setFromUnitVectors(UP, d)); }
    // Glocken: links groß und tief, rechts klein und hell; je Seil noch zwei Glöckchen am Balken
    for (let i = 0; i < n; i++) { const r = .46 - .2 * i / (n - 1), b = new THREE.Mesh(glocke(r, FARBEN[i]), bronze); b.position.set(this.B[i].x, RAND + 2.12 * r, -3.2); b.castShadow = false; G.add(b); const o = { b, r, w: 0, v: 0 }; this.glocken.push(o); this.B[i].y = RAND; const d = this.B[i].clone().sub(this.S[i]); this.len[i] = d.length(); this.dir[i] = d.normalize(); this.q[i].setFromUnitVectors(UP, d); }
    const br = (n - 1) * .37 + .62, tisch = [kasten(br, .1, .34, 0, .3, 2.06), kasten(br + .1, .07, .1, 0, .37, 2.26), kasten(.1, .9, .1, -br / 2 + .1, -.1, 2.1), kasten(.1, .9, .1, br / 2 - .1, -.1, 2.1), ...this.glocken.map((o) => { const y = o.b.position.y; return kasten(.05, 3.98 - y, .05, o.b.position.x, (3.98 + y) / 2, -3.2); })].map((x) => { x = x.toNonIndexed(); x.deleteAttribute('uv'); return x; }); G.add(new THREE.Mesh(mergeGeometries(tisch), dunkel));
    // Stöcke mit Tastenschild
    const c = this.schild = document.createElement('canvas'); c.width = 128 * 6; c.height = 128; const T = this.schildT = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace; T.anisotropy = 4; this.schildM ??= this.#m(new THREE.MeshBasicMaterial({ map: T, transparent: true })); this.schildM.map?.dispose?.(); this.schildM.map = T; this.beschrifte(tasten);
    this.stoecke = []; for (let i = 0; i < n; i++) { const s = new THREE.Group(); s.position.set(this.S[i].x, .52, 1.72); const st = new THREE.Mesh(new THREE.CapsuleGeometry(.042, .36, 4, 10).rotateX(Math.PI / 2).translate(0, -.02, .12), hell); s.add(st); const p = new THREE.PlaneGeometry(.235, .235), uv = p.attributes.uv; for (let k = 0; k < 4; k++) uv.setX(k, (i + uv.getX(k)) / 6); const m = new THREE.Mesh(p, this.schildM); m.position.set(0, .085, .27); m.rotation.x = -.56; m.renderOrder = 8; s.add(m); G.add(s); this.stoecke.push(s); }
    // Bahnen: dunkler Hintergrund je Seil, leuchtet beim Ziehen
    const pos = [], uv = [], id = []; for (let i = 0; i < n; i++) { const a = this.S[i].clone().addScaledVector(this.dir[i], -.34), b = this.B[i], w0 = .168, w1 = .3, nx = [a.x - w0, a.y, a.z, a.x + w0, a.y, a.z, b.x + w1, b.y, b.z, b.x - w1, b.y, b.z]; for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(nx[k * 3], nx[k * 3 + 1] - .05, nx[k * 3 + 2] - .05); uv.push(k === 1 || k === 2 ? 1 : 0, k > 1 ? 1 : 0); id.push(i); } }
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); bg.setAttribute('spur', new THREE.Float32BufferAttribute(id, 1));
    this.bahnM ??= this.#m(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { an: { value: new Float32Array(6) }, farbe: { value: FARBEN.map((x) => new THREE.Color(x)) }, gold: { value: 0 }, sicht: { value: 1 } },
      vertexShader: 'attribute float spur; uniform float an[6]; uniform vec3 farbe[6]; varying vec2 vU; varying float vA; varying vec3 vF; void main() { vU = uv; int i = int(spur + .5); vA = an[i]; vF = farbe[i]; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform float gold, sicht; varying vec2 vU; varying float vA; varying vec3 vF; void main() { float r = abs(vU.x - .5) * 2., rand = smoothstep(.84, .97, r), v = 1. - vU.y; vec3 c = mix(vec3(.012, .016, .022), vF * .5, rand * .75); float a = mix(.62, .5, rand) * smoothstep(1., .8, vU.y); float l = vA * pow(v, 1.6) * (1. - r * .45); c = mix(c, mix(vF, vec3(1.), .12), l * .75); a = mix(a, .82, l * .7); c = mix(c, vec3(1., .72, .24), gold * rand * .3); gl_FragColor = vec4(c, a * sicht);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
    const bm = new THREE.Mesh(bg, this.bahnM); bm.renderOrder = 4; bm.frustumCulled = false; G.add(bm);
    // Seile: ein Netz, das nur beim Schwingen neu gerechnet wird
    const N = this.glied = 26, K = 5, si = []; for (let i = 0; i < n; i++) for (let j = 0; j < N - 1; j++) for (let k = 0; k < K; k++) { const a = (i * N + j) * K + k, b = (i * N + j) * K + (k + 1) % K; si.push(a, b, a + K, b, b + K, a + K); }
    const sg = this.seilG = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * N * K * 3), 3)); sg.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * N * K * 3), 3)); sg.setIndex(si); const sm = new THREE.Mesh(sg, this.seilM ??= this.#m(new THREE.MeshStandardMaterial({ color: '#e8d3a2', roughness: .9, emissive: '#8a7446', emissiveIntensity: .75 }))); sm.frustumCulled = false; G.add(sm); this.seilNeu = true; this.#seilform(true);
    this.ringe.count = n; for (let i = 0; i < n; i++) { this.ringe.setMatrixAt(i, M.compose(this.S[i], this.q[i], S.set(1, 1, 1))); this.ringe.setColorAt(i, C.set('#ffe3a0')); } this.ringe.instanceMatrix.needsUpdate = true; this.ringe.instanceColor.needsUpdate = true;
  }
  beschrifte(tasten) { const c = this.schild.getContext('2d'); c.clearRect(0, 0, 768, 128); for (let i = 0; i < 6; i++) { const x = i * 128; c.fillStyle = '#14110f'; c.beginPath(); c.roundRect(x + 6, 6, 116, 116, 24); c.fill(); c.fillStyle = FARBEN[i]; c.beginPath(); c.roundRect(x + 12, 12, 104, 104, 19); c.fill(); c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.roundRect(x + 18, 16, 92, 38, 14); c.fill(); c.fillStyle = '#14110f'; c.font = '800 84px "Avenir Next Condensed","HelveticaNeue-CondensedBlack","Arial Narrow",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; if (tasten[i]) c.fillText(tasten[i], x + 64, 69); else { c.lineWidth = 9; c.strokeStyle = '#14110f'; c.beginPath(); c.arc(x + 64, 66, 25, 0, 7); c.stroke(); c.beginPath(); c.arc(x + 64, 66, 9, 0, 7); c.fill(); } } this.schildT.needsUpdate = true; }
  #seilform(alle) {
    const p = this.seilG.attributes.position, nn = this.seilG.attributes.normal, N = this.glied, K = 5; let neu = false;
    for (let i = 0; i < this.n; i++) { if (!alle && this.ampl[i] < .001 && this.puls[i] > 2 && !this.zug[i]) continue; neu = true; const s = this.S[i], d = this.dir[i], L = this.len[i], t = this.zeit, a = this.ampl[i], pu = this.puls[i];
      for (let j = 0; j < N; j++) { const u = j / (N - 1), l = -.16 + (L + .16) * u, w = Math.sin(Math.PI * u) * (a * Math.sin(t * 34 + i) + .02), k = u - pu * 5, b = pu < 1 ? Math.exp(-k * k * 90) * .1 * (1 - pu) : 0, cx = s.x + d.x * l + w, cy = s.y + d.y * l + b - Math.sin(Math.PI * u) * .03 - this.zug[i] * .06 * (1 - u), cz = s.z + d.z * l;
        for (let k2 = 0; k2 < K; k2++) { const q = k2 / K * 6.283, ca = Math.cos(q), sa = Math.sin(q), o = (i * N + j) * K + k2; p.setXYZ(o, cx + ca * .013, cy + sa * .013 * .88, cz + sa * .013 * .47); nn.setXYZ(o, ca, sa * .88, sa * .47); } } }
    if (neu) { p.needsUpdate = true; nn.needsUpdate = true; }
  }
  // --- Auguste ---
  #auguste() {
    const a = this.aug = new THREE.Group(); a.position.set(3.55, 3.75, -1.3); this.root.add(a); const bronze = mat('bronze', { color: '#ffffff', vertexColors: true, metalness: .34, roughness: .36 }), b = new THREE.Mesh(glocke(.98, null, 44), bronze); b.position.y = -.05; a.add(b); const joch = mat('darkwood', { color: '#6b4a30' }); a.add(new THREE.Mesh(kasten(.62, .5, .36, 0, .12, 0), joch));
    const c = document.createElement('canvas'); c.width = 1024; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#5d4522'; x.fillRect(0, 0, 1024, 64); x.fillStyle = '#ffe2a0'; x.font = '700 46px "Iowan Old Style",Palatino,Georgia,serif'; x.textBaseline = 'middle'; x.textAlign = 'center'; for (const u of [256, 768]) x.fillText('AUGUSTE · BITTE NICHT WECKEN', u, 35, 490); const T = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace; T.anisotropy = 4;
    const k = .98 / .535, band = new THREE.CylinderGeometry(.312 * k, .328 * k, .11 * k, 44, 1, true).toNonIndexed(); band.translate(0, -.57 * k - .05, 0); band.rotateY(-1.2); this.augBand = this.#m(new THREE.MeshStandardMaterial({ map: T, roughness: .5, metalness: .2, emissive: '#ffb040', emissiveMap: T, emissiveIntensity: .15 })); a.add(new THREE.Mesh(band, this.augBand));
    const st = [kasten(3.4, .24, .24, 4.6, 3.86, -2.05), kasten(3.4, .24, .24, 4.6, 3.86, -.55), kasten(.2, 2.2, .2, 5.3, 2.9, -2.05, 0, 0, .75)].map((q) => { q = q.toNonIndexed(); q.deleteAttribute('uv'); return q; }); this.#mesh(mergeGeometries(st), joch); this.augW = 0; this.augA = 0; this.augZiel = 0;
  }
  // --- Noten: Perlen auf den Seilen ---
  #noten() {
    const licht = (x, y, z) => .62 + .5 * glatt(-.15, .15, y * .6 - z * -.6 + .02), perle = faerbe(new THREE.SphereGeometry(.142, 22, 14).scale(1, .72, 1), '#ffffff', (x, y, z) => .58 + .5 * glatt(-.14, .14, z * .75 + y * .8)), ring = new THREE.TorusGeometry(.143, .026, 8, 26).rotateX(Math.PI / 2);
    const basis = (o = {}) => this.#m(new THREE.MeshBasicMaterial({ toneMapped: false, ...o })), inst = (geo, m, n, ord = 0) => { const x = new THREE.InstancedMesh(geo, m, n); x.frustumCulled = false; x.castShadow = x.receiveShadow = false; x.userData.noShadow = true; x.count = 0; x.renderOrder = ord; x.setColorAt(0, C.set('#fff')); this.root.add(x); return x; };
    this.perlen = inst(perle, basis({ vertexColors: true }), 64); this.kragen = inst(ring, basis(), 64); this.schweif = inst(new THREE.CylinderGeometry(1, 1, 1, 10), basis({ transparent: true, opacity: .86 }), 24, 5);
    this.striche = inst(new THREE.BoxGeometry(1, 1, 1), basis({ transparent: true, opacity: .9 }), 10, 5); this.ringe = inst(new THREE.TorusGeometry(.172, .017, 8, 34).rotateX(Math.PI / 2), basis(), 6);
    this.wellen = inst(new THREE.TorusGeometry(1, .035, 6, 40), basis({ transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false }), 14, 9); this.welle = []; this.fall = [];
  }
  ort(spur, s, out = P) { return out.copy(this.S[spur]).addScaledVector(this.dir[spur], this.len[spur] * s); }
  /** Liedzeit t: alles auf den Seilen neu setzen */
  zeichne(partie, t, augusteAn, hinweis) {
    const vor = partie.lied.vorlauf; let n = 0, h = 0, k = 0, tb = 0; const D = this.dove; D.length = 0;
    for (let i = partie.vorn; i < partie.noten.length; i++) { const o = partie.noten[i]; if (o.t > t + vor) break; const s = (o.t - t) / vor, haelt = partie.haelt[o.spur] === o; if (o.urteil !== null && !haelt) continue;
      if (o.hold) { const a = haelt ? 0 : s, b = Math.min(1, (o.t + o.d - t) / vor); if (b > a && h < 24) { this.ort(o.spur, (a + b) / 2, P); const l = (b - a) * this.len[o.spur], r = haelt ? .075 + .012 * Math.sin(this.zeit * 40) : .058; this.schweif.setMatrixAt(h, M.compose(P, this.q[o.spur], S.set(r, l, r))); this.schweif.setColorAt(h++, C.set(FARBEN[o.spur]).lerp(WEISS, haelt ? .26 : .1)); } }
      if (haelt || n >= 64) continue; const z = 1 + .12 * glatt(.12, 0, Math.abs(s)); this.ort(o.spur, s, P); this.perlen.setMatrixAt(n, M.compose(P, this.q[o.spur], S.setScalar(z))); this.perlen.setColorAt(n, C.set(FARBEN[o.spur])); this.kragen.setMatrixAt(n, M); this.kragen.setColorAt(n, o.taube ? C.set('#ffd23c') : C.set('#ffffff')); n++; if (o.taube) D.push({ x: P.x, y: P.y + .1, z: P.z + .02 }); }
    for (let i = partie.haelt.length; i--;) { const o = partie.haelt[i]; if (o && partie.noten.indexOf(o) < partie.vorn) { const b = Math.min(1, (o.t + o.d - t) / vor); if (b > 0 && h < 24) { this.ort(i, b / 2, P); const r = .075 + .012 * Math.sin(this.zeit * 40); this.schweif.setMatrixAt(h, M.compose(P, this.q[i], S.set(r, b * this.len[i], r))); this.schweif.setColorAt(h++, C.set(FARBEN[i]).lerp(WEISS, .26)); } }
      if (o && n < 64) { this.perlen.setMatrixAt(n, M.compose(this.S[i], this.q[i], S.setScalar(1.04 + .06 * Math.sin(this.zeit * 30)))); this.perlen.setColorAt(n, C.set(FARBEN[i]).lerp(WEISS, .14)); this.kragen.setMatrixAt(n, M); this.kragen.setColorAt(n++, C.set('#ffe9b0')); } }
    // verpasste Perlen kullern hinunter
    for (let i = this.fall.length; i--;) { const f = this.fall[i]; f.vy -= 9 * this.dt; f.p.x += f.vx * this.dt; f.p.y += f.vy * this.dt; f.p.z += f.vz * this.dt; f.t += this.dt; if (f.t > 1) { this.fall.splice(i, 1); continue; } if (n < 64) { this.perlen.setMatrixAt(n, M.compose(f.p, Q.setFromEuler(E.set(f.t * 7, f.t * 4, 0)), S.setScalar(.8 - f.t * .6))); this.perlen.setColorAt(n, C.set('#6d6a66')); this.kragen.setMatrixAt(n, M); this.kragen.setColorAt(n, C.set('#a8a29a')); n++; } }
    // Taktstriche; läutet Auguste, sind sie golden und wollen gezogen werden
    partie.takte.forEach((b, i) => { const s = (b.t - t) / vor; if (s > 1 || s < -.03 || b.zug || k >= 10 || !partie.gilt(b)) return; const m = this.n - 1, L = this.ort(0, s, A), R = this.ort(m, s, B), br = Math.hypot(R.x - L.x, R.y - L.y) + .36 + .24 * Math.max(0, s), gold = augusteAn || hinweis && i >= hinweis.von && i < hinweis.bis; P.copy(L).add(R).multiplyScalar(.5); P.y -= .012; this.striche.setMatrixAt(k, M.compose(P, Q.setFromAxisAngle(ACHSE, Math.atan2(R.y - L.y, R.x - L.x)), S.set(br + (gold ? .22 : 0), gold ? .05 : .012, gold ? .1 : .03))); this.striche.setColorAt(k++, gold ? C.set('#ffc02e').multiplyScalar(1 + .25 * Math.sin(this.zeit * 12)) : C.set('#7f8a90')); });
    for (const [x, c] of [[this.perlen, n], [this.kragen, n], [this.schweif, h], [this.striche, k]]) { x.count = c; x.instanceMatrix.needsUpdate = true; if (x.instanceColor) x.instanceColor.needsUpdate = true; }
  }
  // --- Rückmeldungen ---
  druck(spur, an) { this.druckt[spur] = an ? 1 : 0; if (an) this.zug[spur] = 1; }
  treffer(spur, q, stark = 1) { const o = this.glocken[spur]; o.v += (o.v >= 0 ? 1 : -1) * (3.4 - q * .6) * stark; this.glueh[spur] = 1; this.puls[spur] = 0; this.ampl[spur] = .035; const p = this.S[spur], f = FARBEN[spur]; this.welle.push({ p: p.clone(), t: 0, d: .32, r0: .15, r1: q ? .3 : .46, f, q: this.q[spur] }); this.welle.push({ p: this.glocken[spur].b.position.clone().add(P.set(0, -o.r * 1.1, .1)), t: -.1, d: .5, r0: o.r * .6, r1: o.r * 2, f: '#ffe9b0' }); this.spritz(p, f, q ? 7 : 16, q ? 1.5 : 2.4); }
  fehl(note) { const p = this.ort(note.spur, -.03, new V()); this.fall.push({ p, vx: (note.spur - this.n / 2 + .5) * .25 + .2, vy: 1.1, vz: .5, t: 0 }); this.ampl[note.spur] = .02; }
  spritz(p, f, n, v = 2) { for (let i = 0; i < n; i++) { const k = this.fi = (this.fi + 1) % 220, u = this.g.rnd(-1, 1), a = this.g.rnd(0, 6.283); this.fp[k] = [p.x, p.y, p.z, Math.cos(a) * v * (.4 + Math.abs(u)), Math.abs(Math.sin(a)) * v * 1.1 + .5, u * v * .6, 0, this.g.rnd(.3, .65), f]; } }
  augusteSchwung(n) { this.augZiel = Math.min(.82, .3 + n * .055); this.welle.push({ p: this.aug.position.clone().add(P.set(-.1, -1.5, .3)), t: 0, d: .8, r0: .7, r1: 2.6, f: '#ffb52e' }); this.wackel = Math.max(this.wackel, .35); }
  augusteAus() { this.augZiel = 0; }
  // --- Funken und Tauben ---
  #funken() { const g = new THREE.BufferGeometry(); this.fp = Array(220).fill(null); this.fi = 0; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(660).fill(-99), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(660), 3)); const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), v = x.createRadialGradient(16, 16, 1, 16, 16, 15); v.addColorStop(0, '#fff'); v.addColorStop(.35, '#ffffffd0'); v.addColorStop(1, '#ffffff00'); x.fillStyle = v; x.fillRect(0, 0, 32, 32);
    const m = this.#m(new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), size: .085, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); this.funken = new THREE.Points(g, m); this.funken.frustumCulled = false; this.funken.renderOrder = 9; this.root.add(this.funken); }
  #tauben() {
    const N = this.nT = 14, K = N + 6, grau = mat('white', { color: '#ffffff', vertexColors: true, pattern: 'white' }), rumpf = [faerbe(new THREE.SphereGeometry(.1, 12, 9).scale(.8, .82, 1.5).translate(0, .11, 0), '#c9ced6'), faerbe(new THREE.SphereGeometry(.052, 10, 8).translate(0, .235, -.14), '#aab3c2'), faerbe(new THREE.CylinderGeometry(.036, .062, .13, 8).rotateX(.55).translate(0, .175, -.105), '#8fb0a4'), faerbe(new THREE.ConeGeometry(.016, .05, 6).rotateX(-Math.PI / 2).translate(0, .23, -.205), '#e8b45a'), faerbe(new THREE.BoxGeometry(.09, .018, .16).rotateX(.25).translate(0, .095, .2), '#8b93a0'), faerbe(new THREE.BoxGeometry(.012, .06, .012).translate(-.03, .015, 0), '#d8664f'), faerbe(new THREE.BoxGeometry(.012, .06, .012).translate(.03, .015, 0), '#d8664f')];
    for (const s of [-1, 1]) rumpf.push(faerbe(new THREE.SphereGeometry(.009, 5, 4).translate(s * .043, .245, -.165), '#1a1512'));
    const fluegel = (s) => { const g = new THREE.BufferGeometry(), v = [0, 0, -.1, s * .17, .01, -.11, s * .36, 0, .0, s * .2, 0, .09, 0, 0, .1]; g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); const ix = s > 0 ? [0, 4, 1, 1, 4, 3, 1, 3, 2] : [0, 1, 4, 1, 3, 4, 1, 2, 3]; g.setIndex([...ix, ...ix.slice().reverse()]); g.computeVertexNormals(); return faerbe(g.toNonIndexed(), '#b6bdc8', (x) => Math.abs(x) > .3 ? .5 : 1); };
    const ohne = (l) => mergeGeometries(l.map((x) => { x = x.index ? x.toNonIndexed() : x; x.deleteAttribute('uv'); return x; })), inst = (g) => { const x = new THREE.InstancedMesh(g, grau, K); x.frustumCulled = false; x.castShadow = false; x.receiveShadow = false; x.userData.noShadow = true; for (let i = 0; i < K; i++) { x.setMatrixAt(i, NULL); x.setColorAt(i, i < N ? C.setHSL(.6, .06, [.95, .8, .62, .9, 1][i % 5]) : C.set('#ffffff')); } this.root.add(x); return x; };
    const f1 = fluegel(-1), f2 = fluegel(1); f1.computeVertexNormals(); f2.computeVertexNormals(); this.tR = inst(ohne(rumpf)); this.tL = inst(f1); this.tF = inst(f2); this.dove = [];
    // Sitzplätze: Balken, Balkongeländer, Augustes Joch, Gesims
    this.sitz = [[-2.9, 4.25, -3.12], [-2.2, 4.25, -3.12], [-1.2, 4.25, -3.12], [-.2, 4.25, -3.12], [.9, 4.25, -3.12], [2.2, 4.25, -3.12], [-3.12, 1.05, .35], [-3.12, 1.05, -.6], [3.3, 3.98, -2.05], [2.98, 3.98, -.55], [-5.55, 2.43, -2.3], [5.55, 2.43, -3.1], [-4.95, 3.08, -4.6], [4.95, 3.08, -4.6], [-5.55, 2.43, -3.1], [-4.2, 1.05, -1.2], [3.9, 3.98, -2.05]].map(([x, y, z]) => ({ x, y, z, frei: true }));
    this.tb = Array.from({ length: N }, (_, i) => { const p = this.sitz[i]; p.frei = false; return { p, x: p.x, y: p.y, z: p.z, h: this.g.rnd(-1, 1) + Math.PI, flug: 0, ph: this.g.rnd(0, 9), dreh: 0 }; }); this.gast = [];
  }
  /** `anteil` der sitzenden Tauben fliegt eine Runde */
  scheuche(anteil, lang = 1) { for (const b of this.tb) if (!b.flug && this.g.rnd() < anteil) this.#start(b, lang); }
  #start(b, lang = 1) { const frei = this.sitz.filter((s) => s.frei); const z = frei[Math.floor(this.g.rnd(0, frei.length))] ?? b.p; b.p.frei = true; b.von = { x: b.x, y: b.y, z: b.z }; b.p = z; z.frei = false; b.flug = 1e-4; b.dauer = this.g.rnd(2.2, 3.4) * lang; b.o = { r: this.g.rnd(2.6, 5.4), y: this.g.rnd(1.2, 3.6), z: this.g.rnd(-11, -7), a: this.g.rnd(0, 6.28), w: (this.g.rnd() < .5 ? -1 : 1) * this.g.rnd(4.5, 7) }; }
  /** weiße Taube von einer Note auffliegen lassen */
  weisse(p) { this.gast.push({ x: p.x, y: p.y, z: p.z, vx: this.g.rnd(-1.4, 1.4), t: 0 }); }

  frame(dt, takt) {
    this.dt = dt; this.zeit += dt; const t = this.zeit;
    for (let i = 0; i < this.n; i++) { this.glueh[i] = Math.max(0, this.glueh[i] - dt * 3.2); this.puls[i] += dt; this.ampl[i] *= Math.exp(-dt * 5); const z = this.druckt[i]; this.zug[i] = z ? 1 : Math.max(0, this.zug[i] - dt * 9); this.bahnM.uniforms.an.value[i] = Math.max(z * .75, this.glueh[i]); this.stoecke[i].rotation.x = this.zug[i] * .2; this.stoecke[i].position.y = .52 - this.zug[i] * .045;
      const o = this.glocken[i]; o.v += (-o.w * 46 - o.v * 1.15) * dt; o.w += o.v * dt; o.w = Math.max(-.75, Math.min(.75, o.w)); o.b.rotation.x = o.w;
      const g = this.glueh[i]; this.ringe.setMatrixAt(i, M.compose(this.S[i], this.q[i], S.setScalar(1 + .16 * g - .06 * this.zug[i]))); this.ringe.setColorAt(i, C.set('#ffe3a0').lerp(WEISS, g).lerp(KF.set(FARBEN[i]), z * .55)); }
    this.ringe.instanceMatrix.needsUpdate = true; this.ringe.instanceColor.needsUpdate = true; this.#seilform(false);
    // Auguste schwingt im Zwei-Takte-Pendel, genau zur Musik
    this.augA += (this.augZiel - this.augA) * Math.min(1, dt * (this.augZiel > this.augA ? 2.6 : .9)); this.augW = this.augA * Math.sin(takt * Math.PI + Math.PI / 2 * 0); this.aug.rotation.z = this.augW; this.augBand.emissiveIntensity = .12 + this.augA * 1.1; this.bahnM.uniforms.gold.value = Math.min(1, this.augA * 2.5);
    // Schallwellen
    let n = 0; for (let i = this.welle.length; i--;) { const w = this.welle[i]; w.t += dt; if (w.t > w.d) { this.welle.splice(i, 1); continue; } if (w.t < 0 || n >= 14) continue; const u = w.t / w.d, r = w.r0 + (w.r1 - w.r0) * (1 - (1 - u) ** 2); if (w.q) Q.copy(w.q).multiply(FLACH); else Q.identity(); this.wellen.setMatrixAt(n, M.compose(w.p, Q, S.set(r, r, r))); this.wellen.setColorAt(n++, C.set(w.f).multiplyScalar((1 - u) ** 1.5)); } this.wellen.count = n; this.wellen.instanceMatrix.needsUpdate = true; this.wellen.instanceColor.needsUpdate = true;
    // Funken
    const pp = this.funken.geometry.attributes.position, pc = this.funken.geometry.attributes.color; this.fp.forEach((f, i) => { if (!f) return; f[6] += dt; if (f[6] > f[7]) { this.fp[i] = null; pp.setXYZ(i, 0, -99, 0); return; } f[4] -= 5.5 * dt; f[0] += f[3] * dt; f[1] += f[4] * dt; f[2] += f[5] * dt; pp.setXYZ(i, f[0], f[1], f[2]); C.set(f[8]).lerp(WEISS, .35).multiplyScalar(1 - f[6] / f[7]); pc.setXYZ(i, C.r, C.g, C.b); }); pp.needsUpdate = true; pc.needsUpdate = true;
    // Tauben
    const setze = (i, x, y, z, h, nick, fl, sk = 1) => { M.compose(P.set(x, y, z), Q.setFromEuler(E.set(nick, h, 0, 'YXZ')), S.setScalar(sk)); this.tR.setMatrixAt(i, M); for (const [m, s] of [[this.tL, -1], [this.tF, 1]]) { if (fl == null) M2.compose(P.set(s * .062, .14, .01), Q.setFromEuler(E.set(.12, s * -1.25, s * -.5)), S.set(.62, 1, .95)); else M2.compose(P.set(s * .05, .15, 0), Q.setFromEuler(E.set(0, 0, s * fl)), S.set(1, 1, 1)); m.setMatrixAt(i, M2.premultiply(M)); } };
    this.tb.forEach((b, i) => { b.ph += dt; if (!b.flug) { const e = Math.sin(b.ph * 1.3) > .92 ? Math.abs(Math.sin(b.ph * 9)) * .5 : 0; if (Math.sin(b.ph * .7) > .96) b.dreh = Math.sin(b.ph * 31) * 1.1; b.h += ((b.dreh + Math.PI * (b.p.z < -2 ? 1 : .6)) - b.h) * dt * 3; b.x = b.p.x; b.y = b.p.y + Math.abs(Math.sin(takt * Math.PI * 4)) * .025 * this.stim; b.z = b.p.z; setze(i, b.x, b.y, b.z, b.h, e, null, 1.15); return; }
      b.flug += dt / b.dauer; const u = Math.min(1, b.flug), a = b.o.a + b.o.w * u, e1 = glatt(0, .28, u), e2 = glatt(.68, 1, u), ox = Math.cos(a) * b.o.r, oy = b.o.y + Math.sin(a * 2) * .4, oz = b.o.z + Math.sin(a) * b.o.r * .6, x = (b.von.x + (ox - b.von.x) * e1) * (1 - e2) + b.p.x * e2, y = (b.von.y + (oy - b.von.y) * e1) * (1 - e2) + b.p.y * e2 + Math.sin(u * Math.PI) * .3, z = (b.von.z + (oz - b.von.z) * e1) * (1 - e2) + b.p.z * e2, dx = x - b.x, dz = z - b.z; if (Math.hypot(dx, dz) > .001) b.h = Math.atan2(-dx, -dz); b.x = x; b.y = y; b.z = z; setze(i, x, y, z, b.h, .12, Math.sin(b.ph * 46) * .95 + .25, 1.15); if (u >= 1) { b.flug = 0; } });
    let k = this.nT; for (const d of this.dove) if (k < this.nT + 3) setze(k++, d.x, d.y, d.z, Math.PI + Math.sin(t * 5) * .3, 0, null, 1.1); while (k < this.nT + 3) setze(k++, 0, -50, 0, 0, 0, null, .01);
    for (let i = this.gast.length; i--;) { const w = this.gast[i]; w.t += dt; w.x += w.vx * dt * 1.4; w.y += (1.7 + w.t) * dt; w.z -= (2.2 + w.t * 3.2) * dt; if (w.t > 2.2) this.gast.splice(i, 1); } for (let i = 0; i < 3; i++) { const w = this.gast[i]; if (w) setze(k++, w.x, w.y, w.z, -w.vx * .4, .3, Math.sin(w.t * 52) * 1.05 + .2, 1.15); else setze(k++, 0, -50, 0, 0, 0, null, .01); }
    for (const m of [this.tR, this.tL, this.tF]) m.instanceMatrix.needsUpdate = true;
    this.wackel = Math.max(0, this.wackel - dt * 1.8);
  }
  stim = 0;
  dispose() { for (const m of this.eigene) { m.map?.dispose?.(); m.emissiveMap?.dispose?.(); m.dispose(); } this.root.traverse((o) => o.isInstancedMesh && o.dispose()); }
}
const RAND = 2.99, ACHSE = new V(0, 0, 1), WEISS = new THREE.Color('#ffffff'), KF = new THREE.Color(), M2 = new THREE.Matrix4(), FLACH = new THREE.Quaternion().setFromAxisAngle(new V(1, 0, 0), Math.PI / 2);
