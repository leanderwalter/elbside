// Kulisse für „Sandsäcke am Deich": Deichabschnitt bei Pratau, Laster, Festzelt, Zwerge, Schafe, Pumpen, Schwan. Alles eigene Geometrie mit Eckenfarben.
// Rahmen: u = am Deich entlang (rechts), v = zur Landseite (Mauer bei v = 0, Wasser bei v < 0), y = Welthöhe.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const ORT = { x: -44.12, z: 2307.87, a: 22.5 * Math.PI / 180 };   // Deich am Sportplatz Pratau, gerades Stück ohne Straße
export const C = 6.9, HALB = 14, KRONE = 4.2, FUSS = 14.2;               // Kronenhöhe, halbe Länge, Kronenkante landseits, Böschungsfuß
const ca = Math.cos(ORT.a), sa = Math.sin(ORT.a);
export const wx = (u, v) => ORT.x + u * ca - v * sa, wz = (u, v) => ORT.z + u * sa + v * ca;
/** Drehung der Kulissengruppe um y */
export const DREH = -ORT.a;
const st = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const stufe = st;

/** Wasserkante: gerade bis u = 20, dann folgt sie dem echten Knick der Krone */
export const kante = (u) => u > 20 ? -(u - 20) * .414 * st(20, 27, u) : 0;

/** Bodenhöhe im Spielfeld (Deichkörper über dem 4-m-Gelände) */
export function boden(world, u, v) {
  const t = world.height(wx(u, v), wz(u, v)), r = 1 - st(19.5, 25, Math.abs(u)); if (r <= 0 || v < -18 || v > 18) return t;
  const p = v < -.9 ? C - (-.9 - v) / 2.5 : v < KRONE ? C + .04 : C + .04 - (C - 3.9) * st2((v - KRONE) / (FUSS - KRONE)), s = r * (1 - st(FUSS, FUSS + 2.6, v));
  return Math.max(t, t + (p - t) * s) + .05 * s;
}
const st2 = (x) => x <= 0 ? 0 : x >= 1.3 ? 1.3 : x < .12 ? x * x / .24 : x - .06; // sanfte Kante oben, sonst gerade

// --- kleine Baukastenhelfer ---
const col = new THREE.Color(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);
export function teil(g, farbe, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
  g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  g.applyMatrix4(M.compose(P.set(x, y, z), Q.setFromEuler(EU.set(rx, ry, rz)), typeof s === 'number' ? S.setScalar(s) : S.set(...s)));
  const n = g.attributes.position.count, c = new Float32Array(n * 3); col.set(farbe); for (let i = 0; i < n; i++) { c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
export const box = (w, h, d, f, x, y, z, rx, ry, rz) => teil(new THREE.BoxGeometry(w, h, d), f, x, y, z, rx, ry, rz);
export const zyl = (a, b, h, f, x, y, z, rx, ry, rz, n = 10) => teil(new THREE.CylinderGeometry(a, b, h, n), f, x, y, z, rx, ry, rz);
export const kug = (r, f, x, y, z, s = 1, n = 10) => teil(new THREE.SphereGeometry(r, n, Math.max(6, n * .7 | 0)), f, x, y, z, 0, 0, 0, s);
export const eins = (l) => { const g = mergeGeometries(l); for (const x of l) x.dispose(); return g; };
const zufall = (n) => { n = Math.sin(n * 127.1 + 311.7) * 43758.5453; return n - Math.floor(n); };

function leinwand(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

/** Alle Materialien und Texturen eines Spiels; weg() gibt sie wieder frei */
export function stoffe() {
  const jute = leinwand(128, 128, (g) => { g.fillStyle = '#e6dcc4'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 128; i += 4) for (let j = 0; j < 128; j += 4) { const a = zufall(i * 7 + j * 131); g.fillStyle = (i + j) / 4 % 2 ? `rgba(120,96,58,${.1 + a * .16})` : `rgba(255,250,232,${.1 + a * .2})`; g.fillRect(i, j, 4, 4); } for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(96,74,44,${zufall(i) * .16})`; g.beginPath(); g.ellipse(zufall(i + 9) * 128, zufall(i + 40) * 128, 6 + zufall(i + 3) * 18, 4 + zufall(i + 5) * 9, i, 0, 7); g.fill(); } });
  const gras = leinwand(256, 256, (g) => { g.fillStyle = '#b9b9a8'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 5200; i++) { const x = zufall(i) * 256, y = zufall(i + .5) * 256, h = 3 + zufall(i + .2) * 8, l = 120 + zufall(i + .7) * 135 | 0; g.strokeStyle = `rgba(${l},${l},${l * .86 | 0},.5)`; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (zufall(i + .9) - .5) * 5, y - h); g.stroke(); } });
  for (const t of [jute, gras]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const plane = leinwand(512, 128, (g, w, h) => { g.fillStyle = '#f3efe2'; g.fillRect(0, 0, w, h); g.fillStyle = '#1d4f7c'; g.fillRect(0, 0, w, 14); g.fillRect(0, h - 14, w, 14); g.font = 'bold 72px Georgia,serif'; g.textAlign = 'center'; g.fillText('DEICHFEST', w / 2, 90, w - 40); });
  const schild = leinwand(512, 320, (g, w, h) => { g.fillStyle = '#f4c81c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1a1a1a'; g.lineWidth = 10; g.strokeRect(12, 12, w - 24, h - 24); g.fillStyle = '#1a1a1a'; g.textAlign = 'center'; g.font = 'bold 96px Arial,sans-serif'; g.fillText('Pratau', w / 2, 140); g.font = '40px Arial,sans-serif'; g.fillText('Lutherstadt Wittenberg', w / 2, 210); g.font = '34px Arial,sans-serif'; g.fillText('Landkreis Wittenberg', w / 2, 268); });
  const marken = leinwand(256, 512, (g, w, h) => { g.fillStyle = '#b9b2a2'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${zufall(i) > .5 ? '255,255,250' : '60,56,48'},.09)`; g.fillRect(zufall(i + .3) * w, zufall(i + .6) * h, 5, 4); } g.fillStyle = '#2c2a26'; g.textAlign = 'center'; g.font = 'bold 34px Georgia,serif'; g.fillText('Hochwasser', w / 2, 54); g.font = '27px Georgia,serif'; const z = (y, a, b) => { g.fillRect(24, y, w - 48, 5); g.fillText(a, w / 2, y + 36); g.font = 'bold 34px Georgia,serif'; g.fillText(b, w / 2, y + 74); g.font = '27px Georgia,serif'; }; z(110, '18.8.2002', '706 cm'); z(230, '8.6.2013', '691 cm'); g.font = 'italic 25px Georgia,serif'; g.fillText('Danke allen,', w / 2, 400); g.fillText('die geholfen haben', w / 2, 432); });
  const m = {
    bunt: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72 }), sack: new THREE.MeshStandardMaterial({ map: jute, roughness: .95 }),
    deich: new THREE.MeshStandardMaterial({ map: gras, vertexColors: true, roughness: .93 }), glanz: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .3, metalness: .2 }),
    licht: new THREE.MeshBasicMaterial({ color: '#ffd68a', toneMapped: false }), plane: new THREE.MeshStandardMaterial({ map: plane, roughness: .9, side: THREE.DoubleSide }), schild: new THREE.MeshStandardMaterial({ map: schild, roughness: .5 }), marken: new THREE.MeshStandardMaterial({ map: marken, roughness: .9 }),
    zelt: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, side: THREE.DoubleSide, emissive: '#ffb45a', emissiveIntensity: .1 }),
  };
  m.sack.defines = { ...m.sack.defines, BEWEGT: '' }; // im Winter bleibt auf Säcken kein Schnee: sonst weiß auf weiß
  return { ...m, weg() { for (const x of Object.values(m)) { x.map?.dispose(); x.dispose(); } } };
}

/** Sandsack: 1,06 lang (x), 0,30 hoch, 0,62 tief, Mitte im Ursprung */
export const SACK = { l: 1.1, h: .27 };
export function sackForm() {
  const g = new THREE.BoxGeometry(2, 2, 2, 9, 3, 5), p = g.attributes.position, u = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = (1 - .62 * Math.abs(x) ** 7) * (1 - .55 * Math.abs(z) ** 4), b = .5 + .5 * Math.sin(x * 5 + z * 3.1) * .12;
    p.setXYZ(i, x * .535 * (1 - .05 * z * z), y * .155 * d * (.94 + b * .12) - .012 * (1 - x * x), z * .31 * (1 - .1 * x ** 4)); u.setXY(i, x * .7 + y * .1, z * .4 + y * .18);
  }
  g.computeVertexNormals(); return g;
}

/** Treibender Baumstamm mit Wurzelteller und einem Rest Laub, 4,8 m lang */
export function stamm() { const r = '#6b4a2e', d = '#523722'; return eins([zyl(.3, .4, 4.4, r, 0, 0, 0, 0, 0, Math.PI / 2, 9), zyl(.31, .31, .03, '#cba671', -2.21, 0, 0, 0, 0, Math.PI / 2, 9), zyl(.09, .15, 1.5, r, -.9, .66, .1, .25, 0, .5, 6), zyl(.07, .12, 1.2, d, .5, .42, -.45, -.8, 0, -.3, 6), zyl(.05, .13, .9, d, 2.4, .42, .1, .3, 0, -.9, 5), zyl(.05, .13, .9, d, 2.45, -.1, .42, 1.3, 0, -.9, 5), zyl(.05, .12, .8, d, 2.4, .1, -.45, -1.2, 0, -.8, 5), ...[[-1.25, 1.3, .36, .2], [-1.02, 1.42, .16, .16], [-.98, 1.2, .42, .15], [-1.4, 1.12, .18, .14], [-.72, .98, .3, .13], [.66, .98, -.92, .16], [.86, .84, -.74, .12], [.5, .84, -1.02, .12]].map(([x, y, z, g], i) => kug(g, ['#59702f', '#6c8436', '#4d6229'][i % 3], x, y, z, [1.3, .55, 1.1], 6))]); }

/** Vorrat an Säcken in einem Zeichenaufruf */
export class Saecke {
  constructor(n, form, stoff) { const m = this.mesh = new THREE.InstancedMesh(form, stoff, n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.frei = []; for (let i = n - 1; i >= 0; i--) { this.frei.push(i); m.setMatrixAt(i, M.makeScale(0, 0, 0)); m.setColorAt(i, col.set('#fff')); } }
  neu(farbe) { const i = this.frei.pop(); if (i == null) return -1; this.mesh.setColorAt(i, col.set(farbe ?? '#ffffff')); this.mesh.instanceColor.needsUpdate = true; return i; }
  farbe(i, f) { if (i < 0) return; this.mesh.setColorAt(i, col.set(f)); this.mesh.instanceColor.needsUpdate = true; }
  setz(i, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) { if (i < 0) return; this.mesh.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromEuler(EU.set(rx, ry, rz, 'YXZ')), S.setScalar(s))); this.mesh.instanceMatrix.needsUpdate = true; }
  weg(i) { if (i < 0) return; this.mesh.setMatrixAt(i, M.makeScale(0, 0, 0)); this.mesh.instanceMatrix.needsUpdate = true; this.frei.push(i); }
}
export const SACKFARBEN = ['#d8c49a', '#cdb68a', '#e0cfa8', '#c9b48e', '#d3bf96', '#dacbaa'];

/** Deichkörper als eigenes feines Netz über dem Gelände */
export function deichNetz(world) {
  const U = 62, V = 48, p = [], c = [], uv = [], idx = [], a = new THREE.Color('#5f7a3a'), b = new THREE.Color('#7a6547'), d = new THREE.Color('#4c5f30'), e = new THREE.Color('#6b8445');
  for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
    const u = -26 + 52 * i / U, v = -16 + 34 * j / V, rand = Math.min(st(26, 22, Math.abs(u)), st(-16, -13, v), st(18, 15.6, v)), y = boden(world, u, v) + .05 * rand - .3 * (1 - rand);
    p.push(u, y, v); uv.push(u / 2.2, v / 2.2);
    const n = zufall(i * 3.1 + j * 17.7), w = Math.sin(u * .7 + v * .4) * .5 + .5, weg = st(-.7, .2, v) * (1 - st(3.4, 4.4, v)) * (.78 + n * .3); col.copy(a).lerp(d, n * .55).lerp(e, w * .35); if (v > 0) { const mi = Math.sin(v * .55) * .7, pf = Math.max(1 - Math.abs(u + .6 - mi) / 1.5, 1 - Math.abs(u + 8.4 - v * .1 + mi) / 1.1, .8 - Math.abs(u - 6 + v * .18) / 1.2, 0), zone = 1 - Math.hypot((u + 1) / 6.5, (v - 16) / 4); col.lerp(b, Math.min(.92, Math.max(weg, pf * (.6 + n * .5), zone * 1.4 * (.5 + n * .6), .5 * st(12.2, 14, v) * (1 - st(15, 17, v)) * n))); if (v > KRONE && v < FUSS) col.multiplyScalar(.8 + .1 * Math.sin(v * 1.9 + Math.sin(u * .8) * .6)); } if (v < -1) col.lerp(b, .3); c.push(col.r, col.g, col.b);
  }
  for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const k = j * (U + 1) + i; idx.push(k, k + U + 1, k + 1, k + 1, k + U + 1, k + U + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/** fertige Nachbarabschnitte: Plane über Säcken, links bis zum Brückendamm, rechts um den Knick */
export function nachbarWall(world, saecke, rnd) {
  const teile = [], f = ['#c9ccc6', '#b8bdb9', '#d2d3cb'];
  for (const [von, bis, s] of [[-HALB - .15, -92, -1], [HALB + .15, 118, 1]]) {
    const pts = []; for (let u = von; s > 0 ? u <= bis : u >= bis; u += s * 2.4) { const k = kante(u); let y = boden(world, u, k); if (Math.abs(u) > 21) for (let w = -4; w <= 4; w += .8) y = Math.max(y, boden(world, u, k + w)); pts.push([u, y, k]); }
    const prof = [[1.15, -.5], [1.02, .32], [.6, .92], [.1, 1.16], [-.45, 1.0], [-1.1, .3], [-1.5, -.9]], p = [], c = []; // [v, y] landseits -> wasserseits
    for (let i = 0; i + 1 < pts.length; i++) for (let q = 0; q + 1 < prof.length; q++) {
      const A = pts[i], B = pts[i + 1], at = (T, [v, h], n) => [T[0], T[1] + h + (h > 0 ? Math.sin(n * 2.7 + v * 3) * .05 : 0), T[2] + v], e = [at(A, prof[q], i), at(B, prof[q], i + 1), at(B, prof[q + 1], i + 1), at(A, prof[q + 1], i)], o = s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
      col.set(f[(i + (q > 3)) % 3]).multiplyScalar(.86 + .2 * zufall(i * 5 + q)); for (const k of o) { p.push(...e[k]); c.push(col.r, col.g, col.b); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); teile.push(g);
    for (let i = 0; i < pts.length - 1 && i < 24; i++) { const A = pts[i]; for (const [dv, dy] of [[.78, .78], [-.05, 1.28]]) if (rnd() < .8) saecke.setz(saecke.neu(SACKFARBEN[rnd() * 6 | 0]), A[0] + s * (.7 + rnd() * .8), A[1] + dy, A[2] + dv, 0, (rnd() - .5) * 1.1, 0); }
    if (s < 0) saecke.nahL = pts[0]; else saecke.nahR = pts[0];
  }
  return eins(teile);
}

/** Pritschenlaster des Bauhofs, Ladefläche nach +x offen. Ursprung am Boden, Mitte; Länge 8,4 */
export function laster() {
  const o = '#e3872d', g = '#3a3f44', h = '#8c6a45', w = '#eef0ee', l = [
    box(8.2, .28, 1, g, 0, .82, 0), box(2.05, 1.95, 2.35, o, -3.1, 1.95, 0), box(1.5, .75, 2.36, '#26343c', -3.35, 2.42, 0), box(.08, .7, 1.95, '#26343c', -4.12, 2.4, 0), box(2.15, .1, 2.4, w, -3.05, 2.97, 0), box(.2, .5, 2.3, g, -4.15, 1.05, 0), box(.06, .22, .4, '#fff3c4', -4.27, 1.22, .8), box(.06, .22, .4, '#fff3c4', -4.27, 1.22, -.8),
    box(5.9, .14, 2.4, h, 1.15, 1.08, 0), box(5.9, .55, .08, o, 1.15, 1.42, 1.2), box(1.9, .55, .08, o, 3.1, 1.42, -1.2), box(.08, .9, 2.4, o, -1.8, 1.6, 0), box(1.8, .5, .07, o, -.6, .86, -1.28, .15), box(.07, .5, 2.36, o, 4.18, .84, 0, 0, 0, .1),
    box(.5, .28, .5, '#ffb000', -3.1, 3.14, .6), box(.5, .28, .5, '#ffb000', -3.1, 3.14, -.6), box(8, .1, .1, w, 0, .7, 1.22), box(8, .1, .1, w, 0, .7, -1.22)];
  for (const x of [-3.05, 1.5, 2.75]) for (const z of [-1, 1]) { l.push(zyl(.5, .5, .32, '#1c1d1f', x, .5, z, Math.PI / 2, 0, 0, 14), zyl(.24, .24, .34, '#b9bdc0', x, .5, z, Math.PI / 2, 0, 0, 10)); }
  return eins(l);
}

/** Festzelt mit Tresen, Bänken und Lichterkette. Ursprung Boden Mitte, 9 breit (x), 6 tief (z), offen nach -z */
export function zelt() {
  const dach = [], mob = [], lampen = [], W = 4.5, D = 3, h = 2.5, f = 4.1;
  for (let i = 0; i < 12; i++) { const a = -W + i * W / 6, b = a + W / 6, F = i % 2 ? '#f4efe3' : '#2f6ea5'; const q = (pts, fa) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.computeVertexNormals(); dach.push(teil(g, fa)); };
    for (const s of [1, -1]) { const z = s * (D + .25); q(s > 0 ? [a, h, z, b, h, z, b, f, 0, a, h, z, b, f, 0, a, f, 0] : [a, h, z, b, f, 0, b, h, z, a, h, z, a, f, 0, b, f, 0], F); const m = (a + b) / 2; q([a, h, z, m, h - .42, z, b, h, z], F); }
    if (i === 0 || i === 11) { const x = i ? b : a; for (let k = 0; k < 6; k++) { const z0 = -D + k, z1 = z0 + 1, y = (z) => h + (f - h) * (1 - Math.abs(z) / (D + .25)); q([x, h - .05, z0, x, h - .05, z1, x, y(z1), z1, x, h - .05, z0, x, y(z1), z1, x, y(z0), z0], k % 2 ? '#f4efe3' : '#2f6ea5'); } } }
  for (const x of [-W + .1, -1.5, 1.5, W - .1]) for (const z of [-D, D]) mob.push(zyl(.05, .05, h, '#d9dcdc', x, h / 2, z, 0, 0, 0, 6));
  mob.push(box(4.2, 1.05, .6, '#8a5a34', -1.8, .52, 1.9), box(4.4, .07, .8, '#c99a62', -1.8, 1.08, 1.9), box(.5, .5, .3, '#d9ae4a', -2.6, 1.36, 1.95), zyl(.03, .03, .4, '#d9ae4a', -2.6, 1.72, 1.9), zyl(.34, .34, .8, '#7b4a27', -.6, 1.5, 2, 0, 0, Math.PI / 2, 12), zyl(.35, .35, .06, '#c9a24a', -.8, 1.5, 2, 0, 0, Math.PI / 2, 12), zyl(.35, .35, .06, '#c9a24a', -.4, 1.5, 2, 0, 0, Math.PI / 2, 12));
  for (let i = 0; i < 6; i++) mob.push(zyl(.06, .055, .17, '#e9b93c', -3.4 + i * .42, 1.2, 1.68, 0, 0, 0, 8), zyl(.062, .062, .05, '#fffbe8', -3.4 + i * .42, 1.31, 1.68, 0, 0, 0, 8));
  for (const [x, z] of [[-2.6, -.6], [.6, -.7], [.4, -2.3]]) { mob.push(box(2.2, .06, .6, '#e0a13a', x, .78, z)); for (const s of [-1, 1]) mob.push(box(2.2, .05, .26, '#e0a13a', x, .47, z + s * .62), box(.06, .47, .22, '#4a7a48', x + s * .9, .23, z + .62), box(.06, .47, .22, '#4a7a48', x + s * .9, .23, z - .62), box(.06, .78, .5, '#4a7a48', x + s * .85, .39, z)); }
  mob.push(box(2.6, .32, 2, '#6d4a2c', 3, .16, 1.6), box(.5, .8, .4, '#24262a', 2, .72, 2.3), box(.5, .8, .4, '#24262a', 4.1, .72, 2.3));
  for (let i = 0; i <= 26; i++) { const x = -W + i * W / 13, y = h - .1 - Math.abs(Math.sin(i * Math.PI / 6.5)) * .22; for (const z of [-D - .3, D + .3]) lampen.push(kug(.075, '#fff', x, y - .3, z, 1, 6)); }
  const g = new THREE.PlaneGeometry(5.4, 1.1); g.translate(0, 0, 0); return { dach: eins(dach), mob: eins(mob), lampen: eins(lampen), banner: g };
}

/** Gartenzwerg Nr. i, ~0,95 m (dichterische Freiheit). Ursprung am Boden, Blick nach -z */
export function zwerg(i) {
  const H = ['#c5302b', '#2f62a8', '#d08a1e', '#3f8a46', '#8a3d8f', '#c5302b', '#1c1c20'][i % 7], J = ['#2f62a8', '#c5302b', '#3f8a46', '#d08a1e', '#1f8a8a', '#e6c12c', '#2a2a2e'][i % 7], haut = '#eab08c', l = [
    zyl(.13, .15, .16, '#4a3222', -.12, .08, -.02), zyl(.13, .15, .16, '#4a3222', .12, .08, -.02), zyl(.2, .27, .42, J, 0, .36, 0, 0, 0, 0, 12), zyl(.275, .275, .06, '#2b2018', 0, .3, 0, 0, 0, 0, 12), box(.09, .08, .03, '#e2b93c', 0, .3, -.275),
    kug(.17, haut, 0, .66, 0, 1, 10), kug(.05, '#e08a70', 0, .65, -.17, 1, 7), kug(.022, '#1a1a1a', -.06, .7, -.155, 1, 5), kug(.022, '#1a1a1a', .06, .7, -.155, 1, 5), zyl(.02, .17, .3, '#f3efe6', 0, .5, -.12, Math.PI + .18, 0, 0, 9), kug(.09, '#f3efe6', -.13, .6, -.05, 1, 7), kug(.09, '#f3efe6', .13, .6, -.05, 1, 7),
    zyl(.055, .065, .3, J, -.24, .42, -.06, .7, 0, -.35, 7), zyl(.055, .065, .3, J, .24, .42, -.06, .7, 0, .35, 7), kug(.055, haut, -.28, .36, -.18, 1, 6), kug(.055, haut, .28, .36, -.18, 1, 6)];
  if (i % 7 === 6) l.push(zyl(.24, .24, .05, H, 0, .8, 0, 0, 0, 0, 12), zyl(.15, .2, .1, H, 0, .85, 0, 0, 0, 0, 10), box(.24, .32, .02, '#f2ead2', .3, .44, -.27, -.2), box(.15, .02, .025, '#5a4a34', .3, .52, -.29, -.2), box(.15, .02, .025, '#5a4a34', .3, .46, -.278, -.2), box(.1, .02, .025, '#5a4a34', .28, .4, -.266, -.2)); // Lutherzwerg mit Blatt
  else { l.push(teil(new THREE.ConeGeometry(.185, .46, 12), H, 0, .98, .02, .12, 0, .05)); if (i % 3 === 0) l.push(zyl(.012, .016, 1.05, '#8a6440', .3, .72, -.3, -.75, 0, 0, 5)); if (i % 3 === 1) l.push(box(.1, .14, .1, '#ffe08a', .29, .26, -.2), box(.13, .03, .13, '#3a2c20', .29, .345, -.2)); if (i % 3 === 2) l.push(zyl(.015, .015, .7, '#8a6440', -.29, .42, -.22, 0, 0, 0, 5), box(.18, .16, .03, '#9aa1a6', -.29, .1, -.22)); }
  return eins(l);
}

/** Schaf (farblich verdächtig nah am Sandsack), Ursprung am Boden, Blick nach -z */
export function schaf() {
  const w = '#ded1b2', d = '#3b322a', l = [kug(.42, w, 0, .68, .05, [1, .86, 1.45], 10), kug(.24, w, 0, .82, -.52, [1, .95, .9], 8), kug(.15, d, 0, .84, -.74, [.85, .95, 1.35], 8), kug(.1, w, 0, 1.0, -.62, [1.2, .8, 1], 7), box(.2, .045, .09, d, -.18, .92, -.64, 0, 0, .35), box(.2, .045, .09, d, .18, .92, -.64, 0, 0, -.35), kug(.1, w, 0, .74, .68, 1, 6)];
  for (let i = 0; i < 12; i++) { const a = i * 2.4, r = .32; l.push(kug(.19, w, Math.cos(a) * r, .72 + Math.sin(i * 1.7) * .18, .05 + (i / 11 - .5) * .95, 1, 6)); }
  for (const x of [-.2, .2]) for (const z of [-.32, .4]) l.push(zyl(.05, .042, .42, d, x, .21, z, 0, 0, 0, 6)); for (const x of [-.055, .055]) l.push(kug(.022, '#f6f3e8', x * 1.3, .9, -.86, 1, 5)); return eins(l);
}

/** Martin, der Schwan, mit Papier im Schnabel. Ursprung an der Wasserlinie, Blick nach -z */
export function schwan() {
  const w = '#f7f6f1', l = [kug(.4, w, 0, .16, .05, [.95, .72, 1.5], 12), kug(.3, w, -.22, .3, .18, [.5, .6, 1.4], 8), kug(.3, w, .22, .3, .18, [.5, .6, 1.4], 8), teil(new THREE.ConeGeometry(.2, .5, 8), w, 0, .32, .72, 1.1)];
  for (let i = 0; i < 9; i++) { const t = i / 8; l.push(kug(.105 - t * .03, w, 0, .25 + t * .82, -.42 - Math.sin(t * Math.PI) * .2 + t * .12, 1, 7)); }
  l.push(kug(.11, w, 0, 1.12, -.36, [.9, .9, 1.25], 8), teil(new THREE.ConeGeometry(.05, .2, 6), '#e2762c', 0, 1.09, -.55, -Math.PI / 2), kug(.04, '#1a1a1a', 0, 1.14, -.46, 1, 5), box(.34, .24, .012, '#f3ead0', .1, 1.0, -.6, .25, .2, .15), box(.2, .018, .016, '#4a3d2a', .1, 1.03, -.612, .25, .2, .15), box(.22, .018, .016, '#4a3d2a', .1, .97, -.6, .25, .2, .15)); return eins(l);
}

/** Pumpe auf Kufen, Ursprung am Boden */
export function pumpe() { return eins([box(1.5, .1, .1, '#33383c', 0, .06, .35), box(1.5, .1, .1, '#33383c', 0, .06, -.35), box(1.05, .62, .7, '#c8342b', -.1, .5, 0), box(1.08, .12, .74, '#8f1f19', -.1, .86, 0), box(.5, .34, .04, '#1d1e20', -.1, .5, .36), zyl(.26, .26, .24, '#9aa1a6', .58, .45, 0, 0, 0, Math.PI / 2, 14), zyl(.09, .09, .3, '#6b7176', .62, .74, 0, 0, 0, 0, 8), zyl(.05, .05, .5, '#55585c', -.45, 1.1, -.2, 0, 0, 0, 8), box(.24, .2, .03, '#f2f2ee', .15, .66, .37), zyl(.02, .02, .7, '#33383c', -.35, 1.0, .3, 0, 0, Math.PI / 2, 6)]); }
/** Schlauch von der Pumpe über die Krone ins Wasser */
export function schlauch(world, u, v) {
  const p = [new THREE.Vector3(u + .7, boden(world, u, v) + .9, v)]; for (const q of [v - 1.4, 9, 6, KRONE, 2, .7]) p.push(new THREE.Vector3(u + .75 + Math.sin(q) * .16, boden(world, u, q) + .1, q)); p.push(new THREE.Vector3(u + .75, C + 1.6, .15), new THREE.Vector3(u + .75, C + 1.5, -.7), new THREE.Vector3(u + .75, C + .9, -1.3));
  return teil(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 60, .085, 7), '#2f66b0');
}
/** Lichtmast mit vier Strahlern, Blick nach -z */
export function mast() { const l = [box(1.4, .1, 1.4, '#c9a227', 0, .1, 0), box(.7, .6, .7, '#c9a227', 0, .4, 0), zyl(.05, .07, 6.4, '#a9afb3', 0, 3.6, 0, 0, 0, 0, 7), box(1.8, .08, .08, '#a9afb3', 0, 6.8, 0)]; for (const x of [-.7, -.24, .24, .7]) l.push(box(.4, .32, .12, '#33383c', x, 6.8, -.08, .45)); return eins(l); }
export function strahler() { const l = []; for (const x of [-.7, -.24, .24, .7]) l.push(box(.34, .26, .02, '#fff', x, 6.77, -.155, .45)); return eins(l); }
/** Zäune, Beet, Paletten: alles Unbewegte am Boden. y(u,v) liefert die Bodenhöhe */
export function kleinkram(y) {
  const l = [], pf = (u, v, h, f = '#8a6440') => l.push(box(.09, h, .09, f, u, y(u, v) + h / 2, v)), la = (u0, v0, u1, v1, h, f) => { const L = Math.hypot(u1 - u0, v1 - v0), a = y(u0, v0), b = y(u1, v1); l.push(box(L, .09, .035, f, (u0 + u1) / 2, (a + b) / 2 + h, (v0 + v1) / 2, 0, -Math.atan2(v1 - v0, u1 - u0), Math.atan2(b - a, L))); };
  const koppel = [[-20.5, 15.2], [-16, 15.2], [-16, 20], [-20.5, 20]]; koppel.forEach(([u, v], i) => { const [U, V] = koppel[(i + 1) % 4]; if (i !== 1) { la(u, v, U, V, .45, '#9a7850'); la(u, v, U, V, .85, '#9a7850'); } pf(u, v, 1.05); pf((u + U) / 2, (v + V) / 2, 1.05); });
  for (let u = 7.9; u <= 13.8; u += .32) if (u < 10.3 || u > 11.5) l.push(box(.12, .5, .03, '#f1eee4', u, y(u, 19.6) + .27, 19.6), teil(new THREE.ConeGeometry(.085, .1, 4), '#f1eee4', u, y(u, 19.6) + .57, 19.6, 0, .78)); la(7.8, 19.62, 10.3, 19.62, .3, '#e6e1d2'); la(11.5, 19.62, 13.9, 19.62, .3, '#e6e1d2');
  for (let i = 0; i < 26; i++) { const u = 8 + zufall(i) * 5.6, v = 18.75 + zufall(i + .5) * .55, f = ['#e8c23a', '#d8517a', '#e8e4da', '#8a63b8', '#d8552f'][i % 5]; l.push(zyl(.015, .015, .3, '#4d7a35', u, y(u, v) + .15, v, 0, 0, 0, 4), kug(.065, f, u, y(u, v) + .32, v, 1, 5)); }
  for (let k = 0; k < 2; k++) for (let i = 0; i < 5; i++) l.push(box(1.2, .03, .16, '#a58660', -3.2 + k * 1.5, y(-3, 20.4) + .13, 19.9 + i * .24)); return eins(l);
}
