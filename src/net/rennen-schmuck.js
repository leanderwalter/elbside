// Was an einer Rennstrecke steht: Start- und Zielbogen, Pfeiltafeln in den Kurven, Fähnchen am Rand. Nur zum Sehen, ohne Körper. Vier Zeichenaufrufe.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const FERN = 420, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), E = new THREE.Vector3(1, 1, 1), NULL = new THREE.Matrix4().makeScale(0, 0, 0), HOCH = new THREE.Vector3(0, 1, 0);
const tex = (w, h, mal) => { const c = document.createElement('canvas'); c.width = w; c.height = h; mal(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const farbe = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3), f = new THREE.Color(c); for (let i = 0; i < n; i++) f.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
export class Schmuck {
  constructor(ctx, S) {
    this.ctx = ctx; this.S = S; this.g = new THREE.Group(); this.g.name = 'rennen'; this.weg_ = []; ctx.scene.add(this.g); this.t = 0;
    const pfeil = tex(256, 128, (c, w, h) => { c.fillStyle = '#b5392b'; c.fillRect(0, 0, w, h); c.fillStyle = '#f7efdc'; for (const x of [28, 108, 188]) { c.beginPath(); c.moveTo(x + 40, 14); c.lineTo(x, 64); c.lineTo(x + 40, 114); c.lineTo(x + 62, 114); c.lineTo(x + 22, 64); c.lineTo(x + 62, 14); c.fill(); } c.strokeStyle = '#f7efdc'; c.lineWidth = 8; c.strokeRect(4, 4, w - 8, h - 8); });
    const karo = tex(512, 64, (c, w, h) => { for (let x = 0; x < 32; x++) for (let y = 0; y < 4; y++) { c.fillStyle = x + y & 1 ? '#14110f' : '#f7efdc'; c.fillRect(x * 16, y * 16, 16, 16); } });
    // Pfeile: eine Tafel zeigt nach links, für Rechtskurven gespiegelt
    this.saetze = []; const K = S.kurven(), tafel = (re) => { const o = new THREE.PlaneGeometry(2.6, 1.3).translate(0, 1.45, 0); if (re) { const u = o.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, 1 - u.getX(i)); } return o; };
    for (const re of [false, true]) { const L = K.filter((k) => k.wie < 0 === re).flatMap((k) => [-9, 0, 9].map((d) => { const s = (k.s + k.e) / 2 + d, p = S.punkt(s, (re ? -1 : 1) * 6.2); return { x: p.x, z: p.z, h: p.h }; })); this._satz(tafel(re), new THREE.MeshStandardMaterial({ map: pfeil, side: THREE.DoubleSide, roughness: .8, emissive: '#ffffff', emissiveMap: pfeil, emissiveIntensity: .28 }), L); }
    // Fähnchen
    const stab = mergeGeometries([farbe(new THREE.CylinderGeometry(.03, .03, 1.5, 5).translate(0, .75, 0).toNonIndexed(), '#ece3cb'), farbe(new THREE.BoxGeometry(.03, .34, .5).translate(0, 1.3, .27).toNonIndexed(), '#dfa21b')]), F = []; for (let s = 10; s < (S.rund ? S.len : S.ganz); s += 32) for (const q of [-5.4, 5.4]) F.push(S.punkt(s, q)); this._satz(stab, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7 }), F);
    const bogen = (s) => { const p = S.punkt(s), w = 13, b = new THREE.Group(), mm = new THREE.MeshStandardMaterial({ map: karo, roughness: .7, emissive: '#ffffff', emissiveMap: karo, emissiveIntensity: .2 }), sm = new THREE.MeshStandardMaterial({ color: '#b5392b', roughness: .6 }), o = new THREE.Mesh(mergeGeometries([-1, 1].map((q) => new THREE.BoxGeometry(.35, 5.4, .35).translate(q * w / 2, 2.7, 0))), sm), q = new THREE.Mesh(new THREE.BoxGeometry(w + .4, 1.1, .3).translate(0, 5.2, 0), mm), l = new THREE.Mesh(new THREE.PlaneGeometry(w - 1, 1.2).rotateX(-Math.PI / 2).translate(0, .06, 0), new THREE.MeshStandardMaterial({ map: karo, roughness: .9, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); b.add(o, q, l); b.position.set(p.x, this._y(p.x, p.z), p.z); b.rotation.y = p.h; this.g.add(b); this.bogen_ = [...this.bogen_ ?? [], { b, x: p.x, z: p.z }]; };
    bogen(0); if (!S.rund) bogen(S.ganz); this.tex = [pfeil, karo]; this.takt(9, S.punkt(0));
  }
  _y(x, z) { const W = this.ctx.world, h = W.height(x, z); return W.ground(x, z, h + 12, 12)?.y ?? h; }
  _satz(geo, mat, L) { if (!L.length) { geo.dispose(); mat.dispose(); return; } const m = new THREE.InstancedMesh(geo, mat, L.length); m.frustumCulled = false; m.castShadow = false; for (let i = 0; i < L.length; i++) m.setMatrixAt(i, NULL); this.g.add(m); this.saetze.push({ m, L }); }
  /** Höhe erst bestimmen, wenn die Kachel da ist: alle halbe Sekunde das, was in die Nähe kommt */
  takt(dt, o) {
    if ((this.t -= dt) > 0) return; this.t = .5; for (const { m, L } of this.saetze) { let neu = false; L.forEach((p, i) => { const nah = Math.hypot(p.x - o.x, p.z - o.z) < FERN; if (nah === !!p.an) return; p.an = nah; neu = true; m.setMatrixAt(i, nah ? M.compose(P.set(p.x, this._y(p.x, p.z), p.z), Q.setFromAxisAngle(HOCH, p.h), E) : NULL); }); if (neu) m.instanceMatrix.needsUpdate = true; }
    for (const q of this.bogen_) q.b.position.y = this._y(q.x, q.z);
  }
  weg() { this.g.removeFromParent(); this.g.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); if (o.isInstancedMesh) o.dispose(); }); for (const t of this.tex) t.dispose(); }
}
