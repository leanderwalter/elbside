// Ladenschilder mit echten Namen: je Kachel eine Schrifttafel (Canvas) und ein Netz.
import * as THREE from 'three';
import { rnd } from './buildings-build.js';
import { einmal } from '../core/sparen.js';
const LOOK = { // Tafel, Schrift, Schriftart
  shop: [['#f3f0e8', '#1f2a33', 'H'], ['#1d2b2a', '#e9dfc4', 'S'], ['#8f2b25', '#fbf4e6', 'H'], ['#24425f', '#f5f2ea', 'H'], ['#e8e3d6', '#7c2a24', 'S'], ['#2c2d2f', '#f1efe9', 'H'], ['#dcd3bd', '#2f3b2d', 'S'], ['#f6f4ee', '#2b5b8a', 'H']],
  food: [['#20382d', '#ead9a8', 'S'], ['#3b231a', '#f0dcb4', 'S'], ['#f1e8d4', '#7b2b1e', 'I'], ['#7c2320', '#f7e9c8', 'S'], ['#1f2326', '#e7c98a', 'I'], ['#efe6cf', '#28402f', 'S']],
  pub: [['#2a1b13', '#e8c57c', 'S'], ['#1f3327', '#e9d9a6', 'S'], ['#191b1d', '#e6e0d2', 'I']],
  bakery: [['#f2e6cb', '#7a3f1c', 'I'], ['#6d3a1f', '#f5e3bd', 'I'], ['#b98a4a', '#fff6e0', 'S']],
  pharmacy: [['#f7f5ef', '#b3221f', 'S'], ['#b3221f', '#fbf6ec', 'S']],
  hotel: [['#20262b', '#e6cf94', 'S'], ['#efe9da', '#3a2e22', 'S']], museum: [['#ece7da', '#2a2f33', 'H'], ['#3a4650', '#f0ece1', 'H']],
};
const FONT = { H: '600 {}px "Helvetica Neue", Arial, sans-serif', S: '600 {}px Georgia, "Times New Roman", serif', I: 'italic 600 {}px Georgia, "Times New Roman", serif' };
let probe;

/** Text und Breite festlegen; Höhe der Tafel 44 px = 0,44 bis 0,5 m */
function measure(q, i, w) {
  const l = LOOK[q.k] ?? LOOK.shop, look = l[Math.floor(rnd(i, 1) * l.length)]; probe ??= document.createElement('canvas').getContext('2d'); let t = q.n.replace(/\s+/g, ' ').trim(); if (t.length > 34) t = t.split(/ [-–|/(] ?|, /)[0].slice(0, 34).trim();
  if (look[2] === 'H' && t.length < 13 && rnd(i, 2) < .4) t = t.toUpperCase(); let px = 30; probe.font = FONT[look[2]].replace('{}', px); let tw = probe.measureText(t).width; const max = Math.min(w, 5) * 88 - 28; if (tw > max) { px = Math.max(13, px * max / tw); tw = Math.min(max, tw * px / 30); }
  return { t, look, px, tw, pw: Math.ceil(tw + 30) };
}
/** Teilaufgabe: malt in kleinen Schritten; ruft done(mesh) */
export function signJob(signs, poi, done) {
  const it = signs.map((s) => ({ s, ...measure(poi[s.p], s.p, s.w) })).sort((a, b) => b.pw - a.pw), W = 1024, RH = 48; let x = 0, y = 0; for (const q of it) { if (x + q.pw + 4 > W) { x = 0; y += RH; } q.x = x; q.y = y; x += q.pw + 4; }
  let H = 128; while (H < y + RH) H *= 2; if (H > 2048) H = 2048; const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.textBaseline = 'middle'; g.textAlign = 'center'; let k = 0;
  return () => { // ein Schritt: bis zu 8 Schilder; true = fertig
    for (let n = 0; n < 8 && k < it.length; n++, k++) { const q = it[k]; g.fillStyle = q.look[0]; g.fillRect(q.x, q.y, q.pw + 3, RH - 2); g.strokeStyle = q.look[1]; g.globalAlpha = .45; g.lineWidth = 1.5; if (q.look[2] !== 'H') g.strokeRect(q.x + 4, q.y + 4, q.pw - 8, 36); g.globalAlpha = 1; g.fillStyle = q.look[1]; g.font = FONT[q.look[2]].replace('{}', q.px); g.fillText(q.t, q.x + q.pw / 2, q.y + 23, q.pw - 14); }
    if (k < it.length) return false;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; einmal(tex); const m = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: 0, roughness: .55 }); m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -2; m.name = 'schilder';
    const P = [], N = [], T = [], I = [], quad = (a, b, d, e, n, t) => { const i = P.length / 3; P.push(...a, ...b, ...d, ...e); for (let j = 0; j < 4; j++) N.push(...n); T.push(...t); I.push(i, i + 1, i + 2, i, i + 2, i + 3); };
    for (const q of it) { const s = q.s, h = .46, w = Math.min(s.w, q.pw / 88), tx = s.nz, tz = -s.nx, D = .07, X = (a, o, v) => [s.x + tx * a * w / 2 + s.nx * o, s.y + v * h / 2, s.z + tz * a * w / 2 + s.nz * o], u0 = (q.x + .5) / W, u1 = (q.x + q.pw - .5) / W, v0 = 1 - (q.y + 43.5) / H, v1 = 1 - (q.y + .5) / H, e = (q.x + 2) / W, f = 1 - (q.y + 2) / H, E = [e, f, e, f, e, f, e, f];
      quad(X(-1, D, -1), X(1, D, -1), X(1, D, 1), X(-1, D, 1), [s.nx, 0, s.nz], [u0, v0, u1, v0, u1, v1, u0, v1]); quad(X(-1, 0, 1), X(-1, D, 1), X(1, D, 1), X(1, 0, 1), [0, 1, 0], E); quad(X(1, 0, -1), X(1, D, -1), X(-1, D, -1), X(-1, 0, -1), [0, -1, 0], E); quad(X(-1, 0, -1), X(-1, D, -1), X(-1, D, 1), X(-1, 0, 1), [-tx, 0, -tz], E); quad(X(1, D, -1), X(1, 0, -1), X(1, 0, 1), X(1, D, 1), [tx, 0, tz], E); }
    const b = new THREE.BufferGeometry(), ox = P[0], oz = P[2]; for (let i = 0; i < P.length; i += 3) { P[i] -= ox; P[i + 2] -= oz; } b.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); b.setIndex(I); b.computeBoundingSphere();
    const o = new THREE.Mesh(b, m); o.position.set(ox, 0, oz); o.receiveShadow = true; o.matrixAutoUpdate = false; o.updateMatrix(); o.updateMatrixWorld(true); done(o); return true; };
}
