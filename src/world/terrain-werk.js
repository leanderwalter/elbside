// Worker des Geländes: zwei Rechnungen über das ganze 4-m-Gitter (5 Millionen Knoten), die sonst beim Start das Ladebild anhalten. Ohne Worker ruft terrain.js sie direkt auf.
import { X0, Z0 } from '../core/geo.js';
const W = 2561, H = 1921, STEP = 4;

/** Wasserspiegel auf dem Geländegitter: lv (cm, 32767 = keiner), gross = Knoten großer Gewässer */
export function pegel(bodies) {
  const lv = new Int16Array(W * H).fill(32767), gross = []; let rand = [];
  for (const b of bodies) {
    const y = Math.round(b.y * 100), ringe = [b.o, ...(b.h ?? [])]; let z0 = 1e9, z1 = -1e9, A = 0; for (let i = 0, j = b.o.length - 2; i < b.o.length; j = i, i += 2) { z0 = Math.min(z0, b.o[i + 1]); z1 = Math.max(z1, b.o[i + 1]); A += b.o[j] * b.o[i + 1] - b.o[i] * b.o[j + 1]; }
    const big = b.k !== 'stream' && Math.abs(A) / 2 > 1500;
    for (let j = Math.max(0, Math.ceil((z0 - Z0) / STEP)); j <= Math.min(H - 1, Math.floor((z1 - Z0) / STEP)); j++) { const z = Z0 + j * STEP, xs = []; for (const p of ringe) for (let a = 0, c = p.length - 2; a < p.length; c = a, a += 2) if ((p[a + 1] > z) !== (p[c + 1] > z)) xs.push(p[a] + (p[c] - p[a]) * (z - p[a + 1]) / (p[c + 1] - p[a + 1])); xs.sort((p, q) => p - q);
      for (let s = 0; s + 1 < xs.length; s += 2) for (let i = Math.max(0, Math.ceil((xs[s] - X0) / STEP)), e = Math.min(W - 1, Math.floor((xs[s + 1] - X0) / STEP)); i <= e; i++) { const k = j * W + i; lv[k] = y; rand.push(k); if (big) gross.push(k); } }
    for (const p of ringe) for (let a = 0, c = p.length - 2; a < p.length; c = a, a += 2) { const dx = p[a] - p[c], dz = p[a + 1] - p[c + 1], n = Math.ceil(Math.hypot(dx, dz) / 3); for (let s = 0; s < n; s++) { const i = Math.round((p[c] + dx * s / n - X0) / STEP), j = Math.round((p[c + 1] + dz * s / n - Z0) / STEP); if (i < 0 || j < 0 || i >= W || j >= H) continue; const k = j * W + i; if (lv[k] === 32767) { lv[k] = y; rand.push(k); } } }
  }
  for (let it = 0; it < 4; it++) { const neu = []; for (const k of rand) { const i = k % W; for (const [d, ok] of [[-1, i > 0], [1, i < W - 1], [-W, k >= W], [W, k < W * (H - 1)]]) if (ok && lv[k + d] === 32767) { lv[k + d] = lv[k]; neu.push(k + d); } } rand = neu; }
  return { lv, gross: Int32Array.from(gross) };
}

/** RGBA8 auf dem 4-m-Gitter: Normale x/z (Wurzel-kodiert), Höhe über Wasser (±3 m), Mulde */
export function boden(h, lv) {
  const d = new Uint8Array(W * H * 4), enc = (v) => 127.5 + (v < 0 ? -127.5 : 127.5) * Math.sqrt(Math.abs(v));
  for (let j = 0, k = 0; j < H; j++) { const o = j > 0 ? W : 0, u = j < H - 1 ? W : 0, o3 = Math.min(j, 3) * W, u3 = Math.min(H - 1 - j, 3) * W; for (let i = 0; i < W; i++, k++) {
    const l = i > 0 ? 1 : 0, r = i < W - 1 ? 1 : 0, a = (h[k - l] - h[k + r]) / ((l + r) * 400), b = (h[k - o] - h[k + u]) / ((o + u) / W * 400), n = 1 / Math.sqrt(1 + a * a + b * b), y = h[k], m = (h[k - Math.min(i, 3)] + h[k + Math.min(W - 1 - i, 3)] + h[k - o3] + h[k + u3]) / 4 - y, q = lv[k] === 32767 ? 300 : y - lv[k];
    const t = k * 4; d[t] = enc(a * n); d[t + 1] = enc(b * n); d[t + 2] = q <= -300 ? 0 : q >= 300 ? 255 : (q + 300) * .425 + .5; const c = 127.5 + m * .55; d[t + 3] = c < 0 ? 0 : c > 255 ? 255 : c; } }
  return d;
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) onmessage = ({ data: { h, bodies } }) => { const p = pegel(bodies), d = boden(h, p.lv); postMessage({ ...p, d }, [p.lv.buffer, p.gross.buffer, d.buffer]); close(); };
