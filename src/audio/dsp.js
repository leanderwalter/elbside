// Klangwerkzeug in reinem JavaScript: läuft im Worker, im Browser und in Node. Alles arbeitet auf Float32Array, Zeiten in Sekunden, t60 = Abklingzeit auf -60 dB.
export const TAU = Math.PI * 2;
/** reproduzierbarer Zufall 0..1 (mulberry32) */
export function rng(seed = 1) { let a = Math.imul(seed | 0 || 7, 2654435761) | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; };
export const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
/** Stützpunkte [t,v, t,v, ...] -> Funktion(t), linear */
export const line = (...p) => (t) => { if (t <= p[0]) return p[1]; for (let i = 2; i < p.length; i += 2) if (t <= p[i]) return p[i - 1] + (p[i + 1] - p[i - 1]) * (t - p[i - 2]) / (p[i] - p[i - 2] || 1e-9); return p[p.length - 1]; };

/** Werkzeugkasten für eine Abtastrate */
export class Kit {
  constructor(sr, seed = 1) { this.sr = sr; this.r = rng(seed); }
  rr(a, b) { return a + (b - a) * this.r(); }
  pick(a) { return a[this.r() * a.length | 0]; }
  buf(sec) { return new Float32Array(Math.max(1, Math.round(sec * this.sr))); }
  /** mischt src ab t in o */
  add(o, src, t = 0, g = 1) { const k = Math.round(t * this.sr), n = Math.min(src.length, o.length - k); for (let i = Math.max(0, -k); i < n; i++) o[k + i] += src[i] * g; return o; }
  /** wie add, aber läuft am Ende vorne weiter (für Schleifen) */
  wrap(o, src, t = 0, g = 1) { const n = o.length; let k = Math.round(t * this.sr) % n; if (k < 0) k += n; for (let i = 0; i < src.length; i++) { o[k] += src[i] * g; if (++k === n) k = 0; } return o; }
  /** Rauschen: 'w' weiß, 'p' rosa, 'b' braun */
  noise(sec, col = 'w') {
    const o = this.buf(sec), r = this.r; let a = 0, b = 0, c = 0, d = 0;
    if (col === 'w') for (let i = 0; i < o.length; i++) o[i] = r() * 2 - 1;
    else if (col === 'p') for (let i = 0; i < o.length; i++) { const w = r() * 2 - 1; a = .99765 * a + w * .099046; b = .963 * b + w * .2965164; c = .57 * c + w * 1.0526913; o[i] = (a + b + c + w * .1848) * .25; }
    else for (let i = 0; i < o.length; i++) { d = (d + (r() * 2 - 1) * .06) * .996; o[i] = d * 2.4; }
    return o;
  }
  /** Schwingung: f Zahl oder f(t); art 'sin'|'tri'|'saw'|'sq'|'pulse'; säge und rechteck bandbegrenzt (polyBLEP) */
  osc(sec, f, art = 'sin', o = {}) {
    const x = this.buf(sec), sr = this.sr, fn = typeof f === 'function'; let p = o.phase ?? 0, F = fn ? 0 : f; const w = o.width ?? .5;
    const bl = (t, d) => { if (t < d) { t /= d; return t + t - t * t - 1; } if (t > 1 - d) { t = (t - 1) / d; return t * t + t + t + 1; } return 0; };
    for (let i = 0; i < x.length; i++) { if (fn) F = f(i / sr); const d = Math.abs(F) / sr; p += F / sr; p -= Math.floor(p);
      x[i] = art === 'sin' ? Math.sin(TAU * p) : art === 'tri' ? 1 - 4 * Math.abs(p - .5) : art === 'saw' ? 2 * p - 1 - bl(p, d) : (p < w ? 1 : -1) + bl(p, d) - bl((p + 1 - w) % 1, d); }
    return x;
  }
  /** Zustandsfilter an Ort und Stelle. art lp|hp|bp|notch, f Zahl oder f(t), q Güte */
  flt(x, art, f, q = .707) {
    const sr = this.sr, fn = typeof f === 'function'; let i1 = 0, i2 = 0, g, k = 1 / q, a1, a2, a3; const set = (F) => { g = Math.tan(Math.PI * clamp(F, 10, sr * .46) / sr); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; }; set(fn ? f(0) : f);
    for (let i = 0; i < x.length; i++) { if (fn && !(i & 15)) set(f(i / sr)); const v0 = x[i], v3 = v0 - i2, v1 = a1 * i1 + a2 * v3, v2 = i2 + a2 * i1 + a3 * v3; i1 = 2 * v1 - i1; i2 = 2 * v2 - i2; x[i] = art === 'lp' ? v2 : art === 'bp' ? v1 * k : art === 'hp' ? v0 - k * v1 - v2 : v0 - k * v1; }
    return x;
  }
  lp(x, f, q) { return this.flt(x, 'lp', f, q); } hp(x, f, q) { return this.flt(x, 'hp', f, q); } bp(x, f, q) { return this.flt(x, 'bp', f, q); }
  /** Hüllkurve f(t) */
  env(x, f) { for (let i = 0; i < x.length; i++) x[i] *= f(i / this.sr); return x; }
  /** Anschlag: linear a s hoch, dann exponentiell mit t60 */
  perc(x, a, t60) { const k = -6.9078 / t60, n = a * this.sr; for (let i = 0; i < x.length; i++) x[i] *= i < n ? i / n : Math.exp(k * (i - n) / this.sr); return x; }
  /** weiche Ränder */
  fade(x, a = .003, b = .01) { const A = Math.min(x.length, a * this.sr | 0), B = Math.min(x.length, b * this.sr | 0); for (let i = 0; i < A; i++) x[i] *= i / A; for (let i = 0; i < B; i++) x[x.length - 1 - i] *= i / B; return x; }
  gain(x, g) { for (let i = 0; i < x.length; i++) x[i] *= g; return x; }
  drive(x, k) { const n = Math.tanh(k); for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * k) / n; return x; }
  /** Rauschimpuls: gefiltert und abklingend */
  hit(sec, art, f, q, a, t60, col = 'w') { return this.perc(this.flt(this.noise(sec, col), art, f, q), a, t60); }
  /** Modalsynthese: Summe abklingender Sinusse [[f, stärke, t60], ...] */
  modes(sec, list, o = {}) {
    const x = this.buf(sec), sr = this.sr, dt = o.detune ?? 0;
    for (const [f0, a, t] of list) { const f = f0 * (1 + (this.r() - .5) * dt); if (f > sr * .47) continue; const r = Math.exp(-6.9078 / (t * sr)), w = TAU * f / sr, c = 2 * r * Math.cos(w), r2 = r * r, n = Math.min(x.length, t * sr * 1.15 | 0); let y1 = 0, y2 = -a * Math.sin(w) / r; for (let i = 0; i < n; i++) { const y = c * y1 - r2 * y2; x[i] += y1; y2 = y1; y1 = y; } }
    return x;
  }
  /** regt Resonatoren mit einem Signal an (Körperklang) */
  body(x, list, mix = 1, dry = 0) {
    const o = new Float32Array(x.length), sr = this.sr;
    for (const [f, a, t] of list) { if (f > sr * .47) continue; const r = Math.exp(-6.9078 / (t * sr)), w = TAU * f / sr, c = 2 * r * Math.cos(w), r2 = r * r, g = a * Math.sin(w) * mix; let y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const y = c * y1 - r2 * y2 + x[i] * g; o[i] += y; y2 = y1; y1 = y; } }
    if (dry) for (let i = 0; i < x.length; i++) o[i] += x[i] * dry; return o;
  }
  /** gezupfte Saite (Karplus-Strong mit Bruchteilverzögerung). hell 0..1, pos Zupfstelle, t60 bei der Grundschwingung */
  pluck(sec, f, { hell = .5, pos = .18, t60 = 2, weich = 0 } = {}) {
    const o = this.buf(sec), sr = this.sr, P = sr / f, s = 1 - hell * .92, del = P - s * .5 - 1, N = Math.floor(del), fr = del - N, A = new Float32Array(N + 2), g = Math.exp(-6.9078 / (t60 * f)); let lp = 0, m = 0;
    const L = Math.max(2, Math.round(P)), ex = new Float32Array(L); for (let i = 0; i < L; i++) { const w = this.r() * 2 - 1; lp += (w - lp) * (1 - weich * .93); ex[i] = lp; m += lp; } m /= L; const pp = Math.max(1, Math.round(L * pos)); let z = 0, w = 0;
    for (let i = 0; i < o.length; i++) { const a = A[w], b = A[(w + 1) % (N + 2)], y = a * fr + b * (1 - fr); const f1 = y * (1 - s * .5) + z * s * .5; z = y; let e = 0; if (i < L) e = ex[i] - m; if (i >= pp && i < L + pp) e -= ex[i - pp] - m; const v = f1 * g + e; A[w] = v; w = (w + 1) % (N + 2); o[i] = v; }
    return o;
  }
  /** kleiner Raum: 4 Kammfilter + 2 Allpässe, verlängert den Klang nicht über o.length hinaus */
  room(x, { size = 1, t60 = .8, mix = .25, lp = 4000 } = {}) {
    const sr = this.sr, o = new Float32Array(x.length), c = Math.exp(-TAU * lp / sr);
    for (const ms of [29.7, 37.1, 41.1, 43.7]) { const N = Math.max(8, Math.round(ms * size * sr / 1000)), B = new Float32Array(N), g = 10 ** (-3 * N / sr / t60); let k = 0, z = 0; for (let i = 0; i < x.length; i++) { const y = B[k]; z = y + (z - y) * c; B[k] = x[i] + z * g; o[i] += y * .25; if (++k === N) k = 0; } }
    for (const ms of [5, 1.7]) { const N = Math.round(ms * sr / 1000), B = new Float32Array(N); let k = 0; for (let i = 0; i < o.length; i++) { const b = B[k], v = o[i] + b * .7, y = b - .7 * v; B[k] = v; o[i] = y; if (++k === N) k = 0; } }
    for (let i = 0; i < x.length; i++) x[i] = x[i] * (1 - mix * .3) + o[i] * mix; return x;
  }
  /** nahtlose Schleife: blendet das Ende über den Anfang, Ergebnis ist xf Sekunden kürzer. Ähneln sich die beiden Stücke (Töne), wird der Pegel danach ausgeglichen, sonst schwillt oder sackt die Naht. such: um so viele Sekunden darf die Schleife kürzer werden, damit die Schwingungen aufeinander passen */
  loop(x, xf = .3, such = 0) {
    const k = Math.min(x.length >> 1, xf * this.sr | 0), gleich = (n, st) => { let ab = 0, aa = 1e-12, bb = 1e-12; for (let i = 0; i < k; i += st) { const u = x[i], v = x[n + i]; ab += u * v; aa += u * u; bb += v * v; } return ab / Math.sqrt(aa * bb); };
    let n = x.length - k; if (such) { let b = -2, m = n; for (let d = Math.min(such * this.sr | 0, n - k); d >= 0; d--) { const q = gleich(n - d, 8); if (q > b) { b = q; m = n - d; } } n = m; }
    const o = x.slice(0, n), r = clamp(gleich(n, 1), -.5, 1); for (let i = 0; i < k; i++) { const a = Math.sin(i / k * Math.PI / 2), b = Math.cos(i / k * Math.PI / 2); o[i] = (x[i] * a + x[n + i] * b) / Math.sqrt(1 + 2 * a * b * r); } return o;
  }
  /** Raumklang für Schleifen: der Nachhall des Endes klingt am Anfang weiter */
  roomLoop(x, o) { const y = new Float32Array(x.length * 2); y.set(x); y.set(x, x.length); return this.room(y, o).slice(x.length); }
  /** Gleichanteil weg; loop = Filter läuft einmal vor, damit die Naht sauber bleibt */
  dc(x, loop) { let z = 0, p = 0; const k = 1 - TAU * 18 / this.sr; if (loop) for (let i = 0; i < x.length; i++) { z = x[i] - p + k * z; p = x[i]; } for (let i = 0; i < x.length; i++) { const v = x[i]; z = v - p + k * z; p = v; x[i] = z; } return x; }
  /** Stimmquelle mit Formanten. f0(t), F(t) -> [f1,f2,f3], amp(t), hauch 0..1 (auch Funktion). Für Sprache, Tiere, Menge */
  voice(sec, { f0, F, amp = () => 1, breath = .06, jitter = .012, bw = [80, 100, 150, 240], g = [1, .65, .35, .16], tilt = .35, open = .62 }) {
    const o = this.buf(sec), sr = this.sr, st = Array.from({ length: 4 }, () => [0, 0, 0, 0, 0]); let p = 0, f = 100, j = 0, A = 0, H = 0, z = 0, u0 = 0; const hf = typeof breath === 'function';
    for (let i = 0; i < o.length; i++) {
      if (!(i & 31)) { const t = i / sr; f = f0(t); A = Math.max(0, amp(t)); H = hf ? breath(t) : breath; const L = F(t); for (let k = 0; k < 4; k++) { const fr = clamp(L[k] ?? L[2] * 1.38, 60, sr * .45), r = Math.exp(-Math.PI * bw[k] / sr); st[k][0] = 2 * r * Math.cos(TAU * fr / sr); st[k][1] = r * r; st[k][2] = (1 - r) * Math.sqrt(1 - 2 * r * Math.cos(2 * TAU * fr / sr) + r * r) * g[k]; } }
      p += f * (1 + j) / sr; if (p >= 1) { p -= 1; j = (this.r() * 2 - 1) * jitter; }
      const q = p / open, u = q < 1 ? q * q * (3 - 2 * q) * (q < .8 ? 1 : (1 - q) * 5) : 0, d = (u - u0) * sr / Math.max(60, f) * .16; u0 = u; z += (d - z) * (1 - tilt * .8); // Glottisimpuls, abgeleitet
      const s = (z + (this.r() * 2 - 1) * H * (.35 + .65 * (q < 1 ? 1 : .3))) * A; let y = 0;
      for (let k = 0; k < 4; k++) { const b = st[k], v = s * b[2] + b[0] * b[3] - b[1] * b[4]; b[4] = b[3]; b[3] = v; y += k & 1 ? -v : v; }
      o[i] = y * 9;
    }
    return o;
  }
}
/** größter Betrag; NaN zählt als Fehler */
export function peak(x) { let m = 0; for (let i = 0; i < x.length; i++) { const v = Math.abs(x[i]); if (v > m) m = v; else if (v !== v) return NaN; } return m; }
/** gehörte Lautheit: lautestes 80-ms-Fenster, Tiefen abgeschwächt, Präsenz angehoben (grobe K-Bewertung). dB relativ zu Vollaussteuerung */
export function loudness(x, sr) {
  const W = Math.max(32, Math.round(sr * .08)), a = 1 - Math.exp(-TAU * 110 / sr), b = 1 - Math.exp(-TAU * 1800 / sr); let l = 0, h = 0, e = 0, best = 0; const q = new Float32Array(W); let k = 0;
  for (let i = 0; i < x.length; i++) { l += (x[i] - l) * a; const v = x[i] - l; h += (v - h) * b; const w = v + (v - h) * .55, s = w * w; e += s - q[k]; q[k] = s; if (++k === W) k = 0; if (e > best) best = e; }
  return 10 * Math.log10(best / W + 1e-12);
}
/** bringt x auf Ziel-Lautheit (dB), höchstens Spitze max */
export function level(x, sr, target = -15, max = .97) { const p = peak(x); if (!(p > 0)) return x; const g = Math.min(10 ** ((target - loudness(x, sr)) / 20), max / p); for (let i = 0; i < x.length; i++) x[i] *= g; return x; }
