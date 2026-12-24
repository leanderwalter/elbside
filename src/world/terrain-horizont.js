// Baumreihen und Gehölze jenseits des Kartenrands, damit der Horizont nie leer ist. Stehende Bildstreifen, ein Netz, ein Zeichenaufruf.
import { X0, X1, Z0, Z1 } from '../core/geo.js';

/** Waldrand als Bild: Kronen aus Laubbüscheln, unten Schatten. links und rechts passt aneinander */
function bild(THREE) {
  const W = 1024, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); let s = 11; const z = () => (s = s * 16807 % 2147483647) / 2147483647;
  const klecks = (x, y, r, f) => { g.fillStyle = f; for (const o of [-W, 0, W]) if (x + o > -r && x + o < W + r) { g.beginPath(); g.arc(x + o, y, r, 0, 7); g.fill(); } };
  for (let lage = 0; lage < 3; lage++) for (let i = 0; i < 17; i++) { // hinten dunkler und höher, vorn heller
    const x = (i + z() * .8) * W / 17 + lage * 21, b = 24 + z() * 26, h = (lage === 0 ? 150 : lage === 1 ? 120 : 82) + z() * 62, ton = 78 + z() * 42, hell = 17 + lage * 5 + z() * 5;
    g.fillStyle = `hsl(${ton * .5 + 20}, 22%, ${hell * .6}%)`; for (const o of [-W, 0, W]) g.fillRect(x + o - 3, H - h * .6, 6, h * .6);
    for (let k = 0; k < 90; k++) { const w = z() * 6.283, q = Math.sqrt(z()), u = Math.cos(w) * q, v = Math.sin(w) * q, y = H - h * .56 + v * h * .43; klecks(x + u * b * (1 - .25 * Math.abs(v)), y, 4 + z() * 7, `hsl(${ton + z() * 12}, ${30 + z() * 12}%, ${hell * (1.02 - .48 * v) + z() * 3}%)`); }
  }
  for (let i = 0; i < 260; i++) klecks(z() * W, H - 6 - z() * 34, 5 + z() * 9, `hsl(${84 + z() * 20}, 32%, ${12 + z() * 8}%)`);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}

/** aussen = { hoehe(x, z), nass(x, z) } für Punkte jenseits des Rands */
export function baumreihen(ctx, aussen) {
  const { THREE } = ctx, P = [], N = [], UV = [], I = []; let s = 77; const z = () => (s = s * 16807 % 2147483647) / 2147483647;
  const streifen = (x, y, dx, dy, laenge, hoch) => { // ab (x, y) in Richtung (dx, dy), leicht geschwungen
    const n = Math.max(2, Math.round(laenge / 46)), u0 = z(), w = z() * 6.28; let v = -1; for (let k = 0; k <= n; k++) { const t = laenge * k / n, q = Math.sin(t * .011 + w) * 16, a = x + dx * t - dy * q, b = y + dy * t + dx * q; if (aussen.nass(a, b)) { v = -1; continue; } const h = aussen.hoehe(a, b), hh = hoch * (.88 + .24 * z()) * (k === 0 || k === n ? .55 : 1), i = P.length / 3; P.push(a, h - 1.5, b, a, h + hh, b); N.push(0, .8, 0, 0, 1, 0); UV.push(u0 + t / 92, 0, u0 + t / 92, 1); if (v >= 0) I.push(v, i, v + 1, v + 1, i, i + 1); v = i; } };
  for (const [a, fest, laengs, aus] of [[Z0, X0, 1, -1], [Z0, X1, 1, 1], [X0, Z0, 0, -1], [X0, Z1, 0, 1]]) { const L = (laengs ? Z1 - Z0 : X1 - X0) + 5200;
    for (const [d, luecke, hoch] of [[190, 460, 13], [520, 330, 15], [980, 260, 17], [1650, 190, 19], [2600, 120, 23]]) for (let t = -2600; t < L - 2600;) { const l = 130 + z() * 420, e = fest + aus * (d + (z() - .5) * d * .55), sch = (z() - .5) * .5; streifen(laengs ? e : a + t, laengs ? a + t : e, laengs ? sch : Math.sqrt(1 - sch * sch), laengs ? Math.sqrt(1 - sch * sch) : sch, l, hoch + z() * 4); t += l * .92 + z() * luecke; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I);
  const mat = new THREE.MeshLambertMaterial({ map: bild(THREE), alphaTest: .45, side: THREE.DoubleSide }); mat.name = 'horizont'; const jahr = () => mat.color.set(ctx.edition?.winter ? '#b7a99c' : '#ffffff'); jahr(); ctx.bus.on('edition', jahr);
  mat.onBeforeCompile = (p) => { p.fragmentShader = p.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal), nonPerturbedNormal = normal;'); }; mat.customProgramCacheKey = () => 'horizont'; // beide Seiten gleich hell
  const m = new THREE.Mesh(g, mat); m.name = 'horizont'; m.raycast = () => {}; m.matrixAutoUpdate = false; ctx.scene.add(m); return m;
}
