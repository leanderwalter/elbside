// Angeln: kleine Rechenhilfen.
export const TAU = Math.PI * 2;
export const klemm = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const glatt = (a, b, v) => { const t = klemm((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const misch = (a, b, t) => a + (b - a) * t;
export const hash = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
export function rausch(x, y) { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return misch(misch(hash(i, j), hash(i + 1, j), a), misch(hash(i, j + 1), hash(i + 1, j + 1), a), b); }
/** Stützstellen glatt verbinden */
export function kurve(x, y, s) { let k = 1; while (k < x.length - 1 && s > x[k]) k++; const a = x[k - 1], b = x[k], t = klemm((s - a) / (b - a)), m0 = k > 1 ? (y[k] - y[k - 2]) / (x[k] - x[k - 2]) : (y[k] - y[k - 1]) / (b - a) * 1.6, m1 = k < x.length - 1 ? (y[k + 1] - y[k - 1]) / (x[k + 1] - x[k - 1]) : (y[k] - y[k - 1]) / (b - a), h = b - a, t2 = t * t, t3 = t2 * t; return y[k - 1] * (2 * t3 - 3 * t2 + 1) + m0 * h * (t3 - 2 * t2 + t) + y[k] * (3 * t2 - 2 * t3) + m1 * h * (t3 - t2); }
/** gleitet unabhängig von der Bildrate zum Ziel */
export const folge = (a, b, tempo, dt) => a + (b - a) * (1 - Math.exp(-tempo * dt));
export const waehle = (liste, gew, r = Math.random()) => { let s = 0; const g = liste.map((x) => Math.max(0, gew(x))); for (const v of g) s += v; if (s <= 0) return null; r *= s; for (let i = 0; i < liste.length; i++) if ((r -= g[i]) < 0) return liste[i]; return liste[liste.length - 1]; };
export const zufall = (a, b) => a + Math.random() * (b - a);
