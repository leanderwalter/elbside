// Hilfen für die Szenen „luft“ und „sprung“: Lichtringe, Raketen mit Warnton und Ausweichfenster, Werferrohre, Gleitschirme, Feuerwerkslaster.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const { sin, cos, min, max, hypot, random, PI } = Math, rr = (a, b) => a + random() * (b - a), klemm = (v, a, b) => v < a ? a : v > b ? b : v;
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), N = new THREE.Vector3(), C = new THREE.Color();

/** Leuchtende Reifen in der Luft, ein Zeichenaufruf. setze(i, {x,y,z}, normale, radius, hell 0..1), aus(i), update(dt), weg() */
export class Ringe {
  constructor(K, n) {
    this.K = K; this.n = n; this.l = Array.from({ length: n }, () => null); this.t = 0; const m = new THREE.MeshBasicMaterial({ toneMapped: false, fog: false, transparent: true, opacity: .92 });
    this.netz = new THREE.InstancedMesh(new THREE.TorusGeometry(1, .035, 8, 44), m, n); this.netz.name = 'coup-ringe'; this.netz.frustumCulled = false; for (let i = 0; i < n; i++) { this.netz.setMatrixAt(i, M4.makeScale(0, 0, 0)); this.netz.setColorAt(i, C.set('#ffd36b')); } K.wurzel.add(this.netz); K.s.merke(() => this.weg());
  }
  setze(i, p, normale, r, hell = 1) { this.l[i] = { x: p.x, y: p.y, z: p.z, n: new THREE.Vector3().copy(normale).normalize(), r, hell }; this.netz.setColorAt(i, C.set(hell > .6 ? '#ffc83d' : '#fff0c8').multiplyScalar(hell > .6 ? 1.7 : .55 + hell)); this.netz.instanceColor.needsUpdate = true; }
  aus(i) { if (!this.l[i]) return; this.l[i] = null; this.netz.setMatrixAt(i, M4.makeScale(0, 0, 0)); this.netz.instanceMatrix.needsUpdate = true; }
  /** Durchflug: Funken in Ringform */
  funken(i, farbe = '#ffd36b') { const q = this.l[i], f = this.K.ctx.vehicles.fx; if (!q || !f) return; Q.setFromUnitVectors(Z, q.n); for (let k = 0; k < 30; k++) { const a = k / 30 * PI * 2; P.set(cos(a), sin(a), 0).applyQuaternion(Q); f.puff({ x: q.x + P.x * q.r, y: q.y + P.y * q.r, z: q.z + P.z * q.r, vx: P.x * 9 + q.n.x * 14, vy: P.y * 9 + q.n.y * 14, vz: P.z * 9 + q.n.z * 14, life: rr(.4, .8), s0: .5, s1: .1, color: k % 3 ? farbe : '#fff6dc', a: 1, add: true, glow: 4, drag: 1.4 }); } }
  update(dt) { this.t += dt; for (let i = 0; i < this.n; i++) { const q = this.l[i]; if (!q) continue; Q.setFromUnitVectors(Z, q.n); const r = q.r * (1 + .04 * sin(this.t * 5 + i)); this.netz.setMatrixAt(i, M4.compose(P.set(q.x, q.y, q.z), Q, S.set(r, r, r))); } this.netz.instanceMatrix.needsUpdate = true; }
  weg() { if (this.fort) return; this.fort = true; this.netz.removeFromParent(); this.netz.geometry.dispose(); this.netz.material.dispose(); this.netz.dispose(); }
}

/** Raketen, denen man ausweichen kann: Sie zielen auf den Treffpunkt, fliegen das letzte Stück aber geradeaus. Wer dann die Richtung ändert, ist durch.
 *  schiess(von, { v, r, schaden, fenster s, farbe }) ; koeder(liste von Punkten) lenkt alles ab ; mitte() = was getroffen werden soll ; bei: { treffer(p), knapp(p, m), koeder(p) } */
export class Raketen {
  constructor(K, mitte, bei = {}) { this.K = K; this.mitte = mitte; this.bei = bei; this.l = new Set(); this.piep = 0; this.kn = []; K.s.merke(() => this.weg()); }
  schiess(von, { v = 66, r = 5, schaden = 17, fenster = 1.15, farbe } = {}) {
    const { K } = this, R = { fest: false, nah: 1e9, koeder: null, t: 0 }, ich = { x: 0, y: 0, z: 0 };
    const o = { von, v, r, farbe, wende: .9, dauer: 6, ziel: () => {
      if (R.koeder) return R.koeder; const m = this.mitte(), p = R.r?.p ?? von, d = hypot(m.x - p.x, m.y - p.y, m.z - p.z); R.d = d; R.nah = min(R.nah, d); if (R.fest) return m; const tt = min(3, d / v); ich.x = m.x + m.vx * tt; ich.y = m.y + m.vy * tt; ich.z = m.z + m.vz * tt; return ich;
    }, stoert: (p) => R.fest && !R.koeder && (R.d > R.nah + 11), bei: (t, p) => { this.l.delete(R); if (R.koeder) this.bei.koeder?.(p); else if (t) { K.treffer(schaden, p); this.bei.treffer?.(p); } else if (R.nah < 26) this.bei.knapp?.(p, R.nah); } };
    R.o = o; R.fenster = fenster; R.v = v; R.r = K.fx.rakete(o); this.l.add(R); for (let i = 0; i < 6; i++) K.ctx.vehicles.fx?.puff({ x: von.x, y: von.y, z: von.z, vx: rr(-3, 3), vy: rr(0, 3), vz: rr(-3, 3), life: rr(.5, 1.1), s0: .4, s1: 2.4, color: '#e6e0d6', a: .5, drag: 1.5 }); return R;
  }
  /** Köder: alles, was unterwegs ist, fliegt jetzt dorthin */
  koeder(punkte, weit = 260) { let n = 0; for (const R of this.l) if (!R.koeder && (R.d ?? 0) < weit) { R.koeder = punkte[n++ % punkte.length]; R.o.wende = 5; R.o.dauer = R.r.t + 2.4; R.o.r = 4; } return n; }
  /** nächste Rakete, die einen noch erwischen kann */
  get gefahr() { let b = null; for (const R of this.l) if (!R.koeder && !(R.fest && R.d > R.nah + 2) && (!b || R.d < b.d)) b = R; return b; }
  update(dt) {
    const { ctx } = this.K, fx = ctx.vehicles.fx, m = this.mitte();
    for (const R of this.l) { R.t += dt; const { p, d } = R.r; if (!R.fest && !R.koeder && R.d != null) { const zu = max(8, (d.x * R.v - m.vx) * (m.x - p.x) / R.d + (d.y * R.v - m.vy) * (m.y - p.y) / R.d + (d.z * R.v - m.vz) * (m.z - p.z) / R.d); if (R.d / zu < R.fenster) { R.fest = true; R.o.wende = 0; } } fx?.puff({ x: p.x, y: p.y, z: p.z, life: .09, s0: 2.6, s1: 1.6, color: '#fff1c4', a: 1, add: true, glow: 6 }); if ((R.q = (R.q ?? 0) - dt) < 0) { R.q = .035; fx?.puff({ x: p.x - d.x, y: p.y - d.y, z: p.z - d.z, vy: .5, life: 2.1, s0: .9, s1: 3.4, color: '#f0e9de', a: .55 }); } }
    const g = this.gefahr, ui = ctx.ui; if (g) { const p = g.r.p, k = klemm(1 - (g.d ?? 200) / 220, 0, 1); ui.marker('story:rakete', { x: p.x, y: p.y, z: p.z, label: g.fest ? 'Ausweichen!' : 'Rakete', color: '#e0402c', icon: 'warnung' }); this.an = true; if ((this.piep -= dt) <= 0) { this.piep = g.fest ? .085 : .42 - .24 * k; ctx.audio?.play?.('flieger:piep', { vol: g.fest ? .5 : .32, rate: g.fest ? 1.7 : 1.1 + k * .3 }); } } else if (this.an) { this.an = false; ui.marker('story:rakete', null); }
  }
  weg() { for (const R of this.l) { R.r.aus = true; } this.l.clear(); this.K.ctx.ui.marker('story:rakete', null); this.an = false; }
}

let gRohr = null, mRohr = null;
/** Abschussrohr in der Hand */
export const rohr = () => { if (!gRohr) { const a = new THREE.CylinderGeometry(.075, .075, 1.15, 10).rotateX(PI / 2).translate(0, .1, -.25), b = new THREE.CylinderGeometry(.1, .1, .1, 10).rotateX(PI / 2).translate(0, .1, -.8); gRohr = mergeGeometries([a, b]); mRohr = new THREE.MeshStandardMaterial({ color: '#d9622b', roughness: .6 }); } const m = new THREE.Mesh(gRohr, mRohr); m.name = 'rohr'; return m; };

/** Silvesterrakete, die im Heck steckt (Spitze nach vorn oben) */
export const steckrakete = () => { const k = new THREE.Mesh(mergeGeometries([farbig(new THREE.CylinderGeometry(.24, .24, 1.7, 12), '#d8362a'), farbig(new THREE.CylinderGeometry(.25, .25, .3, 12).translate(0, .3, 0), '#f6e9c8'), farbig(new THREE.ConeGeometry(.36, .7, 12).translate(0, 1.2, 0), '#f3c33c'), farbig(new THREE.CylinderGeometry(.05, .05, 3.2, 6).translate(.26, -1.4, 0), '#c9a878')]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6 })); k.rotation.set(-.55, 0, .3); k.name = 'steckrakete'; return k; };
const farbig = (g, f) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); C.set(f); for (let i = 0; i < n; i++) { a[i * 3] = C.r; a[i * 3 + 1] = C.g; a[i * 3 + 2] = C.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
/** Ladung für den Feuerwerkslaster: Kisten voller Raketen (Ursprung auf der Ladefläche) */
export function restposten() {
  const T = [], f = ['#c23b2c', '#f1e8d4', '#2f7f6a', '#d9a441']; for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) T.push(farbig(new THREE.BoxGeometry(1.02, .95, 1.3).translate(-.54 + j * 1.08, .48, -1.6 + i * 1.5), f[(i + j) % 4])); for (let i = 0; i < 24; i++) { const x = -.95 + (i % 6) * .38, z = -2 + Math.floor(i / 6) * 1.1; T.push(farbig(new THREE.CylinderGeometry(.06, .06, .8, 6).translate(x, 1.3, z), f[i % 4]), farbig(new THREE.ConeGeometry(.11, .24, 6).translate(x, 1.8, z), f[(i + 1) % 4])); }
  const g = mergeGeometries(T); for (const q of T) q.dispose(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75 })); m.castShadow = true; m.name = 'restposten'; return m;
}

/** Gleitschirm mit Ronny: { o3, pos (Hände des Ronny), ein(dt) } . Kappe 5,6 m über den Händen */
export function gleitschirm() {
  const g = new THREE.SphereGeometry(1, 18, 5, 0, PI * 2, 0, PI * .42), n = g.toNonIndexed(), p = n.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i += 3) { const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3; C.set(Math.floor((x + 1) * 4.5) % 2 ? '#6b36a3' : '#f3ead6'); for (let k = 0; k < 3; k++) c.set([C.r, C.g, C.b], (i + k) * 3); } n.setAttribute('color', new THREE.BufferAttribute(c, 3)); n.scale(5.4, 2.4, 2.3); n.translate(0, 3.9, 0); n.computeVertexNormals(); g.dispose();
  const o3 = new THREE.Group(); o3.name = 'gleitschirm'; const k = new THREE.Mesh(n, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .8, emissive: '#fff', emissiveIntensity: .05 })); k.castShadow = true; const L = []; for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2; L.push(cos(a) * 5, 4.6, sin(a) * 2.1, cos(a) > 0 ? .22 : -.22, -.2, 0); } const l = new THREE.BufferGeometry(); l.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); o3.add(k, new THREE.LineSegments(l, new THREE.LineBasicMaterial({ color: '#4a4338' }))); return o3;
}
export const weg3 = (o) => { o.removeFromParent(); o.traverse((c) => { c.geometry?.dispose(); c.material?.dispose?.(); }); };
export { rr, klemm, N };
/** Die Uhr läuft in Flug und Fall langsamer, sonst ist es bei der Landung stockdunkel */
export const langsam = (ctx, ab) => { const S = ctx.sky; if (S?.speed !== 1) return; S.speed = .3; ab.push(() => { S.speed = 1; }); };
