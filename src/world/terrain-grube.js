// Geländenetz um Gruben (world.grube): Welche 4-m-Felder einer Kachel ein Umriss berührt und das zugeschnittene Netz für den Rest dieser Felder. Nur Rechnen, gerufen von terrain.js, sobald sich eine Grube ändert.
import { X0, Z0, TILE, NTX, NTZ } from '../core/geo.js';
import { pip } from './world.js';
const STEP = 4, W = 2561, H = 1921, N = TILE / STEP;

/** -> [{ tx, tz, felder: [i + j * 128], g: BufferGeometry }]; grob = Höhengitter mit 8 m für den Übergang zur nächsten Stufe; gruben = nur diese */
export function flicken(THREE, world, grob, gruben = world.gruben) {
  const h = world.h, T = new Map();
  for (const G of gruben) for (let j = Math.floor((G.bb[1] - Z0) / STEP); j <= (G.bb[3] - Z0) / STEP; j++) for (let i = Math.floor((G.bb[0] - X0) / STEP); i <= (G.bb[2] - X0) / STEP; i++) {
    if (i < 0 || j < 0 || i >= W - 1 || j >= H - 1 || !beruehrt(G.pts, X0 + i * STEP, Z0 + j * STEP)) continue; const tx = i / N | 0, tz = j / N | 0; if (tx >= NTX || tz >= NTZ) continue; const k = tz * NTX + tx; if (!T.has(k)) T.set(k, { tx, tz, felder: new Set() }); T.get(k).felder.add(i - tx * N + (j - tz * N) * N);
  }
  /** Knoten wie in terrain.js (_fuelle, Stufe 0): [x, z, y, Unterschied zur gröberen Stufe, Normale x, y, z] */
  const punkt = (I, J) => { const y = h[J * W + I], a = grob.a, q = (J >> 1) * grob.w + (I >> 1), c = I & 1 ? (J & 1 ? (a[q + 1] + a[q + grob.w]) / 2 : (a[q] + a[q + 1]) / 2) : J & 1 ? (a[q] + a[q + grob.w]) / 2 : a[q], k = J * W + I, l = I > 0 ? 1 : 0, r = I < W - 1 ? 1 : 0, o = J > 0 ? W : 0, u = J < H - 1 ? W : 0, nx = (h[k - l] - h[k + r]) / ((l + r) * 400), nz = (h[k - o] - h[k + u]) / ((o + u) / W * 400), L = 1 / Math.sqrt(1 + nx * nx + nz * nz); return [X0 + I * STEP, Z0 + J * STEP, y / 100, (c - y) / 100, nx * L, L, nz * L]; };
  return [...T.values()].map(({ tx, tz, felder }) => {
    const p = [], n = [], m = []; for (const f of felder) { const I = tx * N + f % N, J = tz * N + (f / N | 0), a = punkt(I, J), b = punkt(I, J + 1), c = punkt(I + 1, J), d = punkt(I + 1, J + 1); for (const t of [[a, b, c], [c, b, d]]) for (const s of ausserhalb(t, gruben)) for (let k = 1; k + 1 < s.length; k++) for (const v of [s[0], s[k], s[k + 1]]) { p.push(v[0], v[2], v[1]); n.push(v[4] * 127, v[5] * 127, v[6] * 127, 0); m.push(v[3], 0); } }
    if (!p.length) { p.push(0, -99, 0, 0, -99, 0, 0, -99, 0); n.push(...new Array(12).fill(0)); m.push(...new Array(6).fill(0)); } // liegt ganz im Umriss
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(n), 4, true)); g.setAttribute('aM', new THREE.BufferAttribute(new Float32Array(m), 2)); g.setIndex(new THREE.BufferAttribute(Uint32Array.from({ length: p.length / 3 }, (_, i) => i), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return { tx, tz, felder: [...felder], g };
  });
}
/** ragt der Umriss in das Feld mit der Ecke (x, z)? */
function beruehrt(P, x, z) { if (pip(P, x, z) || pip(P, x + STEP, z) || pip(P, x, z + STEP) || pip(P, x + STEP, z + STEP)) return true; for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) { let a = 0, b = 1; const dx = P[i] - P[j], dz = P[i + 1] - P[j + 1]; for (const [o, d, u] of [[P[j], dx, x], [P[j + 1], dz, z]]) { if (Math.abs(d) < 1e-9) { if (o < u || o > u + STEP) a = 2; continue; } const s = (u - o) / d, t = (u + STEP - o) / d; a = Math.max(a, Math.min(s, t)); b = Math.min(b, Math.max(s, t)); } if (a <= b) return true; } return false; }
/** Dreieck an allen Kanten der Umrisse teilen, die es treffen, und nur die Stücke draußen behalten */
export function ausserhalb(t, gruben) {
  let S = [t]; for (const { pts: P } of gruben) { for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) { const ax = P[j], az = P[j + 1], ex = P[i] - ax, ez = P[i + 1] - az, neu = []; for (const s of S) { const d = s.map((v) => (v[0] - ax) * ez - (v[1] - az) * ex), q = s.map((v) => ((v[0] - ax) * ex + (v[1] - az) * ez) / (ex * ex + ez * ez)); if (Math.max(...d) < 1e-6 || Math.min(...d) > -1e-6 || Math.max(...q) < 0 || Math.min(...q) > 1) { neu.push(s); continue; } for (const v of [1, -1]) neu.push(halb(s, d, v)); } S = neu.filter((s) => s.length > 2); }
    S = S.filter((s) => { let x = 0, z = 0; for (const v of s) { x += v[0]; z += v[1]; } return !pip(P, x / s.length, z / s.length); }); } return S;
}
/** Teil eines konvexen Vielecks auf der Seite v einer Geraden (d = Abstand je Ecke) */
function halb(s, d, v) { const aus = []; for (let i = 0; i < s.length; i++) { const k = (i + 1) % s.length, a = d[i] * v, b = d[k] * v; if (a >= 0) aus.push(s[i]); if (a > 0 && b < 0 || a < 0 && b > 0) { const t = a / (a - b); aus.push(s[i].map((w, n) => w + (s[k][n] - w) * t)); } } return aus; }
