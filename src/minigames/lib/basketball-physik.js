// Ballphysik für Streetball, ohne three.js. Koordinaten: Korbmitte bei (0, 3.05, 0), Brett bei z = -BZ, Spieler steht bei +z.
export const BB = { r: .121, H: 3.05, R: .2286, rohr: .011, BZ: .38, BB: 1.8, BH: 1.05, BU: 2.9, zaun: -2.6, G: 9.81 };
const LUFT = .006;
/** Netz: Knoten n × m, 12 Fäden im Zickzack, als Verlet-Tuch */
export class Netz {
  constructor() {
    this.n = 12; this.m = 6; const N = this.n * this.m; this.p = new Float32Array(N * 3); this.q = new Float32Array(N * 3); this.l = []; this.ruhe = true;
    for (let j = 0; j < this.m; j++) for (let i = 0; i < this.n; i++) { const a = (i + (j % 2) * .5) / this.n * 6.28318, u = j / (this.m - 1), r = j ? .215 - u * .105 + u * u * .018 : BB.R - .004, k = (j * this.n + i) * 3; this.p[k] = this.q[k] = Math.cos(a) * r; this.p[k + 1] = this.q[k + 1] = BB.H - .008 - u * .42; this.p[k + 2] = this.q[k + 2] = Math.sin(a) * r; }
    for (let j = 1; j < this.m; j++) for (let i = 0; i < this.n; i++) { const a = j * this.n + i, o = j % 2 ? [i, (i + 1) % this.n] : [(i + this.n - 1) % this.n, i]; for (const c of o) this.#feder(a, (j - 1) * this.n + c); } this.zug = this.l.length; for (let i = 0; i < this.n; i++) this.#feder((this.m - 1) * this.n + i, (this.m - 1) * this.n + (i + 1) % this.n);
  }
  #feder(a, b) { const p = this.p; this.l.push([a * 3, b * 3, Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 1] - p[b * 3 + 1], p[a * 3 + 2] - p[b * 3 + 2])]); }
  /** ruck: Stoß nach oben, wenn der Ball unten herausfällt */
  ruck(v) { for (let k = this.n * 3; k < this.p.length; k += 3) { const u = (BB.H - this.p[k + 1]) / .42; this.q[k + 1] -= v * u * .012; this.q[k] += (Math.random() - .5) * v * .003 * u; this.q[k + 2] += (Math.random() - .5) * v * .003 * u; } this.ruhe = false; }
  schritt(h, baelle, g = BB.G) {
    const { p, q, l } = this; let nah = false; for (const b of baelle) if (b.y < BB.H + .2 && b.y > BB.H - .8 && Math.hypot(b.x, b.z) < .5) nah = true; if (!nah && this.ruhe) return; let e = 0; const d = Math.exp(-2.6 * h);
    for (let k = this.n * 3; k < p.length; k += 3) for (let c = 0; c < 3; c++) { const v = (p[k + c] - q[k + c]) * d; q[k + c] = p[k + c]; p[k + c] += v - (c === 1 ? g * h * h : 0); e += v * v; }
    for (let it = 0; it < 5; it++) { for (let i = 0; i < l.length; i++) { const [a, b, r] = l[i], dx = p[a] - p[b], dy = p[a + 1] - p[b + 1], dz = p[a + 2] - p[b + 2], w = Math.hypot(dx, dy, dz) || 1e-6; if (i >= this.zug ? w > r * .75 && w < r * 1.7 : w < r) continue; const z = i >= this.zug ? (w < r ? r * .75 : r * 1.7) : r, f = (w - z) / w, fest = b < this.n * 3; const u = fest ? 1 : .5; p[a] -= dx * f * u; p[a + 1] -= dy * f * u; p[a + 2] -= dz * f * u; if (!fest) { p[b] += dx * f * .5; p[b + 1] += dy * f * .5; p[b + 2] += dz * f * .5; } }
      if (nah) for (const b of baelle) { const R = BB.r + .012; for (let k = this.n * 3; k < p.length; k += 3) { const dx = p[k] - b.x, dy = p[k + 1] - b.y, dz = p[k + 2] - b.z, w = Math.hypot(dx, dy, dz); if (w < R && w > 1e-5) { const f = R / w; p[k] = b.x + dx * f; p[k + 1] = b.y + dy * f; p[k + 2] = b.z + dz * f; } } } }
    this.ruhe = !nah && e < 2e-7;
  }
}

export class Wurf {
  constructor(p, v, o = {}) { this.p = { ...p }; this.v = { ...v }; this.g = o.g ?? BB.G; this.t = 0; this.ev = []; this.ring = 0; this.brett = 0; this.boden = 0; this.drin = false; this.tief = false; this.aus = false; this.dreh = 0; this.netzT = 0; }
  schritt(dt) { const n = Math.max(1, Math.ceil(dt * 480)), h = dt / n; for (let i = 0; i < n; i++) this.#h(h); }
  #e(art, kraft, m) { this.ev.push({ art, kraft, ...m }); }
  #h(h) {
    const { p, v } = this, r = BB.r; this.t += h; const s = Math.hypot(v.x, v.y, v.z), k = 1 - LUFT * s * h; v.x *= k; v.y = v.y * k - this.g * h; v.z *= k; const oy = p.y; p.x += v.x * h; p.y += v.y * h; p.z += v.z * h; const q = Math.hypot(p.x, p.z);
    // Korbebene von oben durchquert?
    if (!this.drin && v.y < 0 && oy >= BB.H - .03 && p.y < BB.H - .03 && q < BB.R - .02) { this.drin = true; this.#e('korb', s, { sauber: !this.ring && !this.brett, brett: this.brett > 0, ring: this.ring }); }
    if (this.drin && !this.tief) { const f = Math.exp(-4.2 * h), m = BB.R - r - .035; v.x *= f; v.z *= f; if (v.y < -2.6) v.y += (-2.6 - v.y) * Math.min(1, 14 * h); if (q > m && p.y < BB.H - .05) { p.x *= m / q; p.z *= m / q; } if (p.y < BB.H - .4) { this.tief = true; this.#e('netz', s); } }
    // Ring
    const dy = p.y - BB.H; if (Math.abs(dy) < .2 && q > .02 && q < BB.R + .2 && !this.tief) { const nx = p.x / q, nz = p.z / q, dq = q - BB.R, d = Math.hypot(dq, dy), R = r + BB.rohr; if (d < R && d > 1e-5) { const a = dq / d, b = dy / d, N = { x: nx * a, y: b, z: nz * a }, tie = R - d; p.x += N.x * tie; p.y += N.y * tie; p.z += N.z * tie; const c = v.x * N.x + v.y * N.y + v.z * N.z; if (c < 0) { const e = this.ring > 2 ? .38 : .52; v.x -= (1 + e) * c * N.x; v.y -= (1 + e) * c * N.y; v.z -= (1 + e) * c * N.z; v.x *= .985; v.z *= .985; if (-c > .35) { this.ring++; this.#e('ring', -c, { x: nx * BB.R, z: nz * BB.R }); } } } }
    // Brett (Kasten) und Halter
    const bx = Math.max(-BB.BB / 2, Math.min(BB.BB / 2, p.x)), by = Math.max(BB.BU, Math.min(BB.BU + BB.BH, p.y)), bz = Math.max(-BB.BZ - .045, Math.min(-BB.BZ, p.z)); let ex = p.x - bx, ey = p.y - by, ez = p.z - bz, d = Math.hypot(ex, ey, ez); if (d < r) { if (d < 1e-5) { ex = ey = 0; ez = 1; d = 1; p.z = -BB.BZ + r; } else { p.x += ex / d * (r - d); p.y += ey / d * (r - d); p.z += ez / d * (r - d); } ex /= d; ey /= d; ez /= d; const c = v.x * ex + v.y * ey + v.z * ez; if (c < 0) { v.x -= 1.66 * c * ex; v.y -= 1.66 * c * ey; v.z -= 1.66 * c * ez; if (-c > .4) { if (!this.ring || ez > .9) this.brett++; this.#e('brett', -c, { x: bx, y: by }); } } }
    // Boden, Ballfangzaun, Mast
    if (p.y < r) { p.y = r; if (v.y < 0) { const a = -v.y; v.y = a > .7 ? a * .74 : 0; const f = a > .7 ? .93 : Math.exp(-.9 * h); v.x *= f; v.z *= f; if (a > .7) { this.boden++; this.#e('boden', a); } } }
    if (p.z < BB.zaun + r && p.y < 4.2 && Math.abs(p.x) < 6.2) { p.z = BB.zaun + r; if (v.z < 0) { if (v.z < -.6) this.#e('zaun', -v.z); v.z *= -.42; v.x *= .8; } }
    if (p.y < 3.4) { const mx = p.x, mz = p.z + 1.25, m = Math.hypot(mx, mz), R = r + .08; if (m < R && m > 1e-5) { const c = (v.x * mx + v.z * mz) / m; p.x += mx / m * (R - m); p.z += mz / m * (R - m); if (c < 0) { v.x -= 1.6 * c * mx / m; v.z -= 1.6 * c * mz / m; this.#e('mast', -c); } } }
  }
}
/** freier Flug bis zur Höhe y im Fallen, optional mit Brett -> {x, z, t, brett, hoch} */
function flug(p0, v0, y, g, brett) { const p = { ...p0 }, v = { ...v0 }, h = 1 / 240; let b = false; for (let t = 0; t < 3.5; t += h) { const s = Math.hypot(v.x, v.y, v.z), k = 1 - LUFT * s * h; v.x *= k; v.y = v.y * k - g * h; v.z *= k; const oy = p.y; p.x += v.x * h; p.y += v.y * h; p.z += v.z * h; if (brett && !b && p.z < -BB.BZ + BB.r && v.z < 0) { b = true; v.z *= -.66; p.z = -BB.BZ + BB.r; if (p.y < BB.BU + .02 || p.y > BB.BU + BB.BH || Math.abs(p.x) > BB.BB / 2) b = 'neben'; } if (v.y < 0 && p.y <= y) { const f = (oy - y) / (oy - p.y || 1e-6); return { x: p.x - v.x * h * (1 - f), z: p.z - v.z * h * (1 - f), t: t + h * f, brett: b }; } } return null; }
/** Wurf von p genau in die Korbmitte; winkel in Grad. mitBrett: Bande über das Brett. -> v oder null */
export function wurfLoesung(p, winkel = 52, g = BB.G, mitBrett = false) {
  const w = winkel * Math.PI / 180, L = Math.hypot(p.x, p.z), dy = BB.H - p.y; let s = Math.sqrt(g * L * L / (2 * Math.cos(w) ** 2 * Math.max(.05, L * Math.tan(w) - dy))) * (mitBrett ? 1.14 : 1.01), a = Math.atan2(-p.x, -p.z); if (mitBrett) a = Math.atan2(-p.x * 1.0 + 0, -p.z - BB.BZ * 1.9);
  const V = (s, a) => ({ x: Math.sin(a) * Math.cos(w) * s, y: Math.sin(w) * s, z: Math.cos(a) * Math.cos(w) * s });
  for (let i = 0; i < 18; i++) { const f = flug(p, V(s, a), BB.H, g, mitBrett); if (!f) return null; if (Math.hypot(f.x, f.z) < .004) { if (mitBrett && f.brett !== true) return null; return V(s, a); } const e = .004, f1 = flug(p, V(s + e, a), BB.H, g, mitBrett), f2 = flug(p, V(s, a + e), BB.H, g, mitBrett); if (!f1 || !f2) return null; const A = (f1.x - f.x) / e, B = (f2.x - f.x) / e, C = (f1.z - f.z) / e, D = (f2.z - f.z) / e, det = A * D - B * C; if (Math.abs(det) < 1e-9) return null; const ds = (-f.x * D + f.z * B) / det, da = (-A * f.z + C * f.x) / det; s += Math.max(-.7, Math.min(.7, ds)); a += Math.max(-.12, Math.min(.12, da)); } return null;
}
