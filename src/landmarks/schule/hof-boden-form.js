// Form des Schulhofs: feines Höhengitter (1 m) und feine Bodenklassen (0,5 m) über dem 4-m-Gelände. Nur Rechnen; world.js legt das Ergebnis als world.fein ab, height() und classAt() lesen es,
// also stehen Figuren, Räder, Halme, Laternen und Bäume von selbst richtig. Das 4-m-Gitter (world.h) bekommt dieselben Knoten: Straßen, ferne Stufen und Häuser passen dazu.
import { RAHMEN, RUHE, KUPPEN, MULDEN, INSELN, KLASSE, HART, STOFF, stoffe, ort, hausAbstand } from './hof-plan.js';
const X0 = -5120, Z0 = -4096, W = 2561, KW = 5120, laenge = (a, b) => Math.sqrt(a * a + b * b), glatt = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (a, b, c) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c, 1442695041); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 2147483648 - 1; };
/** weiches Rauschen −1..1 */
export const rausch = (x, z, s) => { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), p = hash(i, j, s), q = hash(i + 1, j, s), r = hash(i, j + 1, s); return p + (q - p) * a + (r - p) * b + (p - q - r + hash(i + 1, j + 1, s)) * a * b; };

/** Bodenklassen des Hofs ins 2-m-Raster (auch für die Karte); Gewässer bleiben */
export function hofKlassen(k) { const { a, nx, nz } = stoffe(2), i0 = (RAHMEN.x0 - X0) / 2, j0 = (RAHMEN.z0 - Z0) / 2; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const q = (j0 + j) * KW + i0 + i; if (k[q] !== 8 && !(a[j * nx + i] === 0 && k[q] === 10)) k[q] = KLASSE[a[j * nx + i]]; } }

/** -> { x0, z0, x1, z1, nx, nz, h: Float32Array ((nx + 1) * (nz + 1)), k: Uint8Array je 0,5 m, kx } */
export function feinboden(world) {
  const R = RAHMEN, h = world.h; if (!h) return null; const nx = R.x1 - R.x0, nz = R.z1 - R.z0, w = nx + 1, n = w * (nz + 1), y = new Float32Array(n), dS = new Float32Array(n), I0 = (R.x0 - X0) / 4, J0 = (R.z0 - Z0) / 4, G = (i, j) => h[(J0 + j) * W + I0 + i] / 100,
    mx = nx / 4 + 4, alt = new Float32Array(mx * (nz / 4 + 4)); for (let j = 0; j < nz / 4 + 4; j++) for (let i = 0; i < mx; i++) alt[j * mx + i] = G(i - 1, j - 1); // Knoten vor dem Umbau, ein Rand ringsum
  const st = stoffe(.5), kx = st.nx, k = new Uint8Array(st.a.length); for (let i = 0; i < k.length; i++) { const c = world.classes?.[(R.z0 - Z0 + (i / kx | 0) / 2 >> 1) * KW + (R.x0 - X0 + (i % kx) / 2 >> 1)]; k[i] = c === 8 || st.a[i] === 0 && c === 10 ? c : KLASSE[st.a[i]]; }
  // Abstand jeder weichen Zelle zum nächsten festen Belag (m, höchstens 6)
  const d = new Float32Array(k.length), A = .5, B = .707; for (let i = 0; i < d.length; i++) d[i] = HART[st.a[i]] ? 0 : 6;
  for (let j = 1; j < st.nz; j++) for (let i = 1; i < kx - 1; i++) { const q = j * kx + i; d[q] = Math.min(d[q], d[q - 1] + A, d[q - kx] + A, d[q - kx - 1] + B, d[q - kx + 1] + B); }
  for (let j = st.nz - 2; j >= 0; j--) for (let i = kx - 2; i > 0; i--) { const q = j * kx + i; d[q] = Math.min(d[q], d[q + 1] + A, d[q + kx] + A, d[q + kx + 1] + B, d[q + kx - 1] + B); }
  // Straßen und Wege aus dem Netz: dort gilt das 4-m-Gelände, auf dem sie liegen; an Fahrstraßen bleibt es ganz ruhig
  const seg = []; for (const e of world.roads?.edges ?? []) for (let q = 2; q < e.p.length; q += 2) { const [a, b, c, f] = [e.p[q - 2], e.p[q - 1], e.p[q], e.p[q + 1]]; if (Math.max(a, c) > R.x0 - 12 && Math.min(a, c) < R.x1 + 12 && Math.max(b, f) > R.z0 - 12 && Math.min(b, f) < R.z1 + 12) seg.push([a, b, c - a, f - b, e.w / 2 + (e.sw ? 2.2 : 0), e.c <= 6, Math.min(a, c) - 13, Math.max(a, c) + 13, Math.min(b, f) - 13, Math.max(b, f) + 13]); }
  const huegel = INSELN.map(([p, , H]) => { let x = 0, z = 0; for (const q of p) { x += q[0]; z += q[1]; } x /= p.length; z /= p.length; return [x, z, Math.min(...p.map((q) => laenge(q[0] - x, q[1] - z))), H]; });
  const cr = (a, b, c, e, t) => b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - e + t * (3 * (b - c) + e - a)));
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const X = R.x0 + i, Z = R.z0 + j, q = j * w + i, [x, z] = ort(X, Z), rand = Math.min(i, j, nx - i, nz - j), a = i >> 2, b = j >> 2, u = (i & 3) / 4, v = (j & 3) / 4;
    const o = b * mx + a, zeile = (q) => cr(alt[q], alt[q + 1], alt[q + 2], alt[q + 3], u);
    let g = cr(zeile(o), zeile(o + mx), zeile(o + 2 * mx), zeile(o + 3 * mx), v); // rund statt in 4-m-Facetten
    let dw = 99, df = 99; for (const s of seg) { if (X < s[6] || X > s[7] || Z < s[8] || Z > s[9]) continue; const L = s[2] * s[2] + s[3] * s[3] || 1, t = Math.max(0, Math.min(1, ((X - s[0]) * s[2] + (Z - s[1]) * s[3]) / L)), e = laenge(X - s[0] - s[2] * t, Z - s[1] - s[3] * t) - s[4]; if (e < dw) dw = e; if (s[5] && e < df) df = e; } dS[q] = dw;
    let c = (Math.abs(x) > 35 || Math.abs(z) > 36 ? 1 : glatt(.5, 4, hausAbstand(x, z))) * glatt(0, 5, rand) * glatt(0, 6, df), c0 = c; c = 1; if (c0) for (const [rx, rz, r0, r1, m] of RUHE) { const e = laenge(x - rx, z - rz); if (e < r1) c = Math.min(c, m + (1 - m) * glatt(r0, r1, e)); }
    c *= c0;
    if (c > 0) {
      const dx = d[Math.min(st.nz - 1, j * 2) * kx + Math.min(kx - 1, i * 2)]; let s = .15 * rausch(x / 6.1 + 3, z / 5.3, 1) + .035 * rausch(x / 2.7, z / 3.1 + 9, 2);
      for (const [kx0, kz, r, H] of KUPPEN) { const e = ((x - kx0) ** 2 + (z - kz) ** 2) / (r * r); if (e < 1) s += H * (1 - e) ** 2; }
      for (const [kx0, kz, r, H] of MULDEN) { const e = ((x - kx0) ** 2 + (z - kz) ** 2) / (r * r * 2.2); if (e < 1) s = s * (1 - .6 * (1 - e)) - H * (1 - e) ** 2; }
      if (dx > 0) { const m = glatt(0, 2.4, dx); s += m * (.2 + .22 * (.5 + .5 * rausch(x / 7.7, z / 8.3, 3))) + glatt(.8, 4, dx) * .1 * rausch(x / 3.6, z / 3.9, 4); for (const [kx0, kz, r, H] of huegel) { const e = ((x - kx0) ** 2 + (z - kz) ** 2) / (r * r); if (e < 1.6) s += (H - .2) * (1 - e / 1.6) ** 1.5; } } // Rasen und Beete quellen über den Rand
      g += s * c;
    }
    y[q] = g; if (!(i & 3) && !(j & 3)) { const N = (J0 + b) * W + I0 + a; if (rand) h[N] = Math.round(g * 100); y[q] = h[N] / 100; } }
  // Ränder, Wege und das Bachufer: genau die Dreiecke des groben Geländes, sonst klafft oder flimmert es
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const q = j * w + i, t = glatt(.8, 3.6, dS[q]) * glatt(0, 3, Math.min(i, j, nx - i, nz - j)); if (t >= 1) continue; const a = Math.min(i >> 2, nx / 4 - 1), b = Math.min(j >> 2, nz / 4 - 1), u = i / 4 - a, v = j / 4 - b, l = u + v < 1 ? G(a, b) + (G(a + 1, b) - G(a, b)) * u + (G(a, b + 1) - G(a, b)) * v : G(a + 1, b + 1) + (G(a, b + 1) - G(a + 1, b + 1)) * (1 - u) + (G(a + 1, b) - G(a + 1, b + 1)) * (1 - v); y[q] = l + (y[q] - l) * t; }
  return { ...R, nx, nz, h: y, k, kx, st: st.a };
}
