// Kugelphysik für Minigolf: eine rollende Kugel auf Höhenfunktionen, mit Banden, Bögen, Pfosten, Kuppeln, bewegten Kästen, Rohren und Loch.
// Ohne three und ohne Browser, damit ein Bot dieselben Bahnen rechnen kann. Feste Schrittweite, bewegte Teile sind reine Funktionen der Bahnzeit T: gleicher Schlag zur gleichen Zeit = gleiches Ergebnis.
export const R = .055, CUP = .135, DT = 1 / 600, G = 9.81, VMAX = 7.4;
/** Schlagstärke 0..1 -> Anfangstempo m/s (unten fein, oben kräftig) */
export const tempo = (p) => .35 + (VMAX - .35) * Math.pow(p, 1.4);
const GRID = .6, { hypot, min, max, abs, floor, sqrt, atan2, cos, sin, PI } = Math, TAU = PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function innen(p, x, z) { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; }

/** Eine Bahn: alles, woran die Kugel stoßen kann. Bahnmaße: Abschlag (0,0), gespielt wird nach -z, Filz auf y = 0. */
export class Bahn {
  constructor() { this.flaechen = []; this.waende = []; this.boegen = []; this.pfosten = []; this.kuppeln = []; this.kaesten = []; this.rohre = []; this.zonen = []; this.wasser = []; this.dyn = []; this.raster = new Map(); this.loch = null; this.boden = -.14; }
  /** Rollfläche: {pts|in, h, fr, art, v(x,z,T)} */
  flaeche(f) { if (typeof f.h !== 'function') { const y = f.h ?? 0; f.h = () => y; f.eben = true; } if (f.pts) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < f.pts.length; i += 2) { a = min(a, f.pts[i]); c = max(c, f.pts[i]); b = min(b, f.pts[i + 1]); d = max(d, f.pts[i + 1]); } f.bb = [a - 1e-4, b - 1e-4, c + 1e-4, d + 1e-4]; const rect = f.pts.length === 8 && [0, 2, 4, 6].every((i) => abs(f.pts[i] - f.pts[(i + 2) % 8]) < 1e-6 || abs(f.pts[i + 1] - f.pts[(i + 3) % 8]) < 1e-6); f.in ??= rect ? () => true : (x, z) => innen(f.pts, x, z); } f.fr ??= 1; f.art ??= 'filz'; this.flaechen.push(f); if (f.set) this.dyn.push(f); return f; }
  /** Bande als stehende Kapsel: Mittellinie (x0,z0)-(x1,z1), unten a0/a1, oben b0/b1, halbe Dicke t */
  wand(w) { w.t ??= .05; w.e ??= .7; w.a1 ??= w.a0; w.b1 ??= w.b0; w.dx = w.x1 - w.x0; w.dz = w.z1 - w.z0; w.l2 = w.dx * w.dx + w.dz * w.dz || 1e-9; this.waende.push(w); const q = w.t + R + .02; for (let i = floor((min(w.x0, w.x1) - q) / GRID); i <= floor((max(w.x0, w.x1) + q) / GRID); i++) for (let j = floor((min(w.z0, w.z1) - q) / GRID); j <= floor((max(w.z0, w.z1) + q) / GRID); j++) { const k = i * 4096 + j; if (!this.raster.has(k)) this.raster.set(k, []); this.raster.get(k).push(w); } return w; }
  /** Bogenbande: Mittelpunkt cx,cz, Radius r, Winkel w0..w1 (Punkt = c + r*(cos w, -sin w)), Höhen linear über den Winkel */
  bogen(b) { b.t ??= .05; b.e ??= .5; b.a1 ??= b.a0; b.b1 ??= b.b0; this.boegen.push(b); return b; }
  pfost(p) { p.e ??= .75; p.y0 ??= -1; p.y1 ??= 1; this.pfosten.push(p); if (p.set) this.dyn.push(p); return p; }
  kuppel(k) { k.e ??= 1; this.kuppeln.push(k); if (k.set) { k.px = k.x; k.pz = k.z; this.dyn.push(k); } return k; }
  /** Kasten {x,y,z (Mitte), yaw, hx,hy,hz, set?(T)}; bewegte Kästen schieben die Kugel mit ihrer Geschwindigkeit */
  kasten(k) { k.e ??= .55; k.yaw ??= 0; this.kaesten.push(k); if (k.set) this.dyn.push(k); return k; }
  /** Rohr: pts [[x,y,z],…], w/h Öffnung (halbe Breite, Höhe), v(u, vEin) Tempo entlang 0..1 */
  rohr(r) { const P = glatt(r.pts, .04), n = P.length; r.P = P; r.L = 0; for (let i = 1; i < n; i++) r.L += hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]); r.w ??= .16; r.h ??= .3; const d = (a, b) => { const l = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l]; }; r.ein = d(P[0], P[2]); r.aus = d(P[n - 3], P[n - 1]); r.v ??= () => 2; this.rohre.push(r); return r; }
  stelle(T) { for (const d of this.dyn) d.set(T); }
  /** höchste Fläche unter der Kugelmitte */
  trag(x, y, z) { let f = null, m = -1e9; for (const p of this.flaechen) { if (p.aus) continue; const b = p.bb; if (b && (x < b[0] || x > b[2] || z < b[1] || z > b[3]) || p.in && !p.in(x, z)) continue; const h = p.h(x, z); if (h < y && h > m) { m = h; f = p; } } this.th = m; return f; }
  hoehe(x, z, y = 9) { return this.trag(x, y, z) ? this.th : this.boden; }
  neu(x = 0, z = 0) { this.stelle(this.T ?? 0); const y = this.hoehe(x, z) + R; return { x, y, z, vx: 0, vy: 0, vz: 0, rohr: null, halt: 0, imLoch: false, ende: null, still: 0, lauf: 0, boden: true, flug: 0, art: 'filz' }; }
}

/** Kurve durch Punkte, gleichmäßig abgetastet */
export function glatt(p, ds = .04) {
  const out = [], n = p.length, at = (i) => p[clamp(i, 0, n - 1)], raw = [];
  for (let i = 0; i < n - 1; i++) { const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), l = hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]), m = max(2, Math.ceil(l / .03)), k = (u, v) => Math.pow(hypot(u[0] - v[0], u[1] - v[1], u[2] - v[2]) || 1e-3, .5), t1 = k(a, b), t2 = t1 + k(b, c), t3 = t2 + k(c, d);
    for (let j = 0; j < m; j++) { const t = t1 + (t2 - t1) * j / m; raw.push([0, 1, 2].map((q) => { const A1 = (t1 - t) / t1 * a[q] + t / t1 * b[q], A2 = (t2 - t) / (t2 - t1) * b[q] + (t - t1) / (t2 - t1) * c[q], A3 = (t3 - t) / (t3 - t2) * c[q] + (t - t2) / (t3 - t2) * d[q], B1 = (t2 - t) / t2 * A1 + t / t2 * A2, B2 = (t3 - t) / (t3 - t1) * A2 + (t - t1) / (t3 - t1) * A3; return (t2 - t) / (t2 - t1) * B1 + (t - t1) / (t2 - t1) * B2; })); } }
  raw.push(p[n - 1].slice()); let s = 0, want = 0; out.push(raw[0]); for (let i = 1; i < raw.length; i++) { const a = raw[i - 1], b = raw[i], l = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); while (want + ds <= s + l) { want += ds; const t = (want - s) / l; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]); } s += l; } out.push(raw.at(-1)); return out;
}

const nix = () => {};
/** Ein Schritt (DT). melde(art, stärke) für Ton und Funken. b.ende: 'loch' | 'wasser' | 'aus' */
export function schritt(B, b, T, melde = nix) {
  B.stelle(T); b.lauf += DT;
  if (b.halt > 0) { b.halt -= DT; if (b.halt <= 0) { b.halt = 0; const l = b.los; b.los = null; b.platt = false; if (l) { b.x = l.x; b.y = l.y; b.z = l.z; b.vx = l.vx; b.vy = 0; b.vz = l.vz; melde('plopp', 1); } } return; }
  if (b.rohr) { const r = b.rohr, v = r.v(b.s / r.L, b.vein); b.s += v * DT; if (b.s >= r.L) { const e = r.P.at(-1), v2 = r.v(1, b.vein); b.x = e[0] + r.aus[0] * .02; b.y = e[1] + .001; b.z = e[2] + r.aus[2] * .02; b.vx = r.aus[0] * v2; b.vy = r.aus[1] * v2; b.vz = r.aus[2] * v2; b.rohr = null; b.sperre = .25; b.letztes = r; melde('rohraus', v2); return; } const i = min(r.P.length - 2, floor(b.s / .04)), t = clamp(b.s / .04 - i, 0, 1), p = r.P[i], q = r.P[i + 1]; b.x = p[0] + (q[0] - p[0]) * t; b.y = p[1] + (q[1] - p[1]) * t; b.z = p[2] + (q[2] - p[2]) * t; b.vx = v * (q[0] - p[0]) / .04; b.vy = v * (q[1] - p[1]) / .04; b.vz = v * (q[2] - p[2]) / .04; b.still = 0; return; }
  if (b.sperre > 0) b.sperre -= DT;
  const L = B.loch, ox = b.x, oy = b.y, oz = b.z; let lx = L ? b.x - L.x : 9, lz = L ? b.z - L.z : 9, ld = hypot(lx, lz); const drin = L && ld < CUP && b.y < L.y + R + .03;
  b.vy -= G * (drin ? 1.7 : 1) * DT; for (const q of B.zonen) q(b, T, DT, melde);
  b.x += b.vx * DT; b.y += b.vy * DT; b.z += b.vz * DT;
  let rollt = false;
  // Rohröffnungen
  for (const r of B.rohre) { if (r.zu?.() || b.sperre > 0 && b.letztes === r) continue; const m = r.P[0], d = r.ein, a = (ox - m[0]) * d[0] + (oz - m[2]) * d[2], c = (b.x - m[0]) * d[0] + (b.z - m[2]) * d[2]; if (a <= 0 && c > 0 && abs((b.x - m[0]) * d[2] - (b.z - m[2]) * d[0]) < r.w && b.y - m[1] > -.12 && b.y - m[1] < r.h) { b.rohr = r; b.s = 0; b.vein = hypot(b.vx, b.vz); melde('rohr', b.vein); return; } }
  if (drin) { // über dem Loch trägt nur der Rand
    lx = b.x - L.x; lz = b.z - L.z; ld = hypot(lx, lz) || 1e-6; const nx = lx / ld, nz = lz / ld;
    if (b.y < L.y) { if (ld > CUP - R) { const p = ld - CUP + R, vn = b.vx * nx + b.vz * nz; b.x -= nx * p; b.z -= nz * p; if (vn > 0) { b.vx -= 1.35 * vn * nx; b.vz -= 1.35 * vn * nz; if (vn > .2) melde('becher', vn); } } if (b.y < L.y - .17 + R) { b.y = L.y - .17 + R; if (b.vy < -.4) melde('becher', -b.vy); b.vy = abs(b.vy) > .4 ? -b.vy * .3 : 0; b.vx *= .98; b.vz *= .98; } if (b.y < L.y - R * .4 && !b.ende) { b.imLoch = true; b.ende = 'loch'; } }
    else if (!b.imLoch) { const qx = L.x + nx * CUP, qz = L.z + nz * CUP, dx = b.x - qx, dy = b.y - L.y, dz = b.z - qz, d = hypot(dx, dy, dz); if (d < R && d > 1e-6) stoss(b, dx / d, dy / d, dz / d, R - d, .25, .02, 0, 0, 0); }
    if (b.imLoch) return;
  } else {
    const f = B.trag(b.x, b.y, b.z);
    if (f) {
      const h = B.th; let nx = 0, ny = 1, nz = 0; if (!f.eben) { const e = .012, gx = (f.h(b.x + e, b.z) - f.h(b.x - e, b.z)) / (2 * e), gz = (f.h(b.x, b.z + e) - f.h(b.x, b.z - e)) / (2 * e), l = 1 / sqrt(1 + gx * gx + gz * gz); nx = -gx * l; ny = l; nz = -gz * l; }
      const d = (b.y - h) * ny - R;
      if (d < .0035) {
        const v = f.v ? f.v(b.x, b.z, T) : null, ux = v ? v[0] : 0, uz = v ? v[1] : 0; let rx = b.vx - ux, ry = b.vy, rz = b.vz - uz; const vn = rx * nx + ry * ny + rz * nz;
        if (d < 0) { b.x -= nx * d; b.y -= ny * d; b.z -= nz * d; }
        if (vn < 0 && d < .001) { const e = vn < -.7 ? (f.e ?? .32) : 0; rx -= (1 + e) * vn * nx; ry -= (1 + e) * vn * ny; rz -= (1 + e) * vn * nz; if (vn < -.7) { const s = hypot(rx, rz); if (s > 0) { const k = 1 - min(.18, .22 * -vn / s); rx *= k; rz *= k; } melde('boden', -vn, f.art); } }
        if (vn < .5) { rollt = true; b.art = f.art; // Rollen: Hangabtrieb nur zu 5/7, dazu Rollreibung
          const gt = -G * DT, tx = -gt * ny * nx, ty = gt - gt * ny * ny, tz = -gt * ny * nz; rx -= tx * 2 / 7; ry -= ty * 2 / 7; rz -= tz * 2 / 7;
          const s = hypot(rx, ry, rz), a = (.62 * f.fr + .1 * s) * DT; if (s <= a) { rx = ry = rz = 0; } else { const k = 1 - a / s; rx *= k; ry *= k; rz *= k; }
          b.still = s < .035 && !(v && (ux || uz)) ? b.still + DT : 0; }
        b.vx = rx + ux; b.vy = ry; b.vz = rz + uz;
      }
    }
    if (b.y - R < B.boden) { b.y = B.boden + R; if (b.vy < -.5) melde('gras', -b.vy); b.vy = b.vy < -1 ? -b.vy * .25 : 0; const k = Math.exp(-5 * DT); b.vx *= k; b.vz *= k; b.gras = (b.gras ?? 0) + DT; if (b.gras > .5) b.ende ??= 'aus'; }
  }
  b.boden = rollt; b.flug = rollt ? 0 : b.flug + DT; if (!rollt) b.still = 0;
  // Banden
  const W = B.raster.get(floor(b.x / GRID) * 4096 + floor(b.z / GRID));
  if (W) for (const w of W) { const u = clamp(((b.x - w.x0) * w.dx + (b.z - w.z0) * w.dz) / w.l2, 0, 1), dx = b.x - w.x0 - w.dx * u, dz = b.z - w.z0 - w.dz * u, q = w.t + R; if (dx * dx + dz * dz > q * q) continue; const lo = w.a0 + (w.a1 - w.a0) * u, hi = w.b0 + (w.b1 - w.b0) * u - w.t, dy = b.y - clamp(b.y, lo, max(lo, hi)), d = hypot(dx, dy, dz); if (d < q && d > 1e-6) { const s = stoss(b, dx / d, dy / d, dz / d, q - d, w.e, .07, 0, 0, 0); if (s > .12) melde(w.art ?? 'bande', s, w); } }
  for (const w of B.boegen) { const dx = b.x - w.cx, dz = b.z - w.cz, r = hypot(dx, dz); if (abs(r - w.r) > w.t + R) continue; let a = atan2(-dz, dx); while (a < w.w0) a += TAU; while (a >= w.w0 + TAU) a -= TAU; let u = (a - w.w0) / (w.w1 - w.w0); if (u > 1) u = a - w.w1 < w.w0 + TAU - a ? 1 : 0; a = w.w0 + (w.w1 - w.w0) * u; const qx = b.x - w.cx - w.r * cos(a), qz = b.z - w.cz + w.r * sin(a), lo = w.a0 + (w.a1 - w.a0) * u, hi = w.b0 + (w.b1 - w.b0) * u - w.t, qy = b.y - clamp(b.y, lo, max(lo, hi)), d = hypot(qx, qy, qz), q = w.t + R; if (d < q && d > 1e-6) { const s = stoss(b, qx / d, qy / d, qz / d, q - d, w.e, .02, 0, 0, 0); if (s > .25) melde('bande', s, w); } }
  for (const p of B.pfosten) { if (p.aus) continue; const dx = b.x - p.x, dz = b.z - p.z, r = hypot(dx, dz); if (r > p.r + R || b.y - R > p.y1 || b.y + R < p.y0) continue; const k = r > p.r ? p.r / r : 1, qx = dx * (1 - k), qz = dz * (1 - k), qy = b.y - clamp(b.y, p.y0, p.y1), d = hypot(qx, qy, qz); let nx, ny, nz, t; if (d > 1e-6) { nx = qx / d; ny = qy / d; nz = qz / d; t = R - d; } else { nx = dx / (r || 1); ny = 0; nz = dz / (r || 1); t = p.r - r + R; } if (t > 0) { const s = stoss(b, nx, ny, nz, t, p.e, .05, 0, 0, 0); if (s > .1) melde(p.art ?? 'pfosten', s, p); } }
  for (const k of B.kuppeln) { const dx = b.x - k.x, dy = b.y - k.y, dz = b.z - k.z, d = hypot(dx, dy, dz); if (d < k.r + R && d > 1e-6) { const s = stoss(b, dx / d, dy / d, dz / d, k.r + R - d, k.e, .04, k.vx ?? 0, 0, k.vz ?? 0, k.schub); if (s > .05) melde(k.art ?? 'kuppel', s, k); } }
  for (const k of B.kaesten) {
    if (k.aus) continue; const c = cos(k.yaw), s = sin(k.yaw), dx = b.x - k.x, dy = b.y - k.y, dz = b.z - k.z; if (abs(dy) > k.hy + R || dx * dx + dz * dz > (k.hx + k.hz + R) ** 2) continue;
    const lx = dx * c - dz * s, lz = dx * s + dz * c, qx = clamp(lx, -k.hx, k.hx), qy = clamp(dy, -k.hy, k.hy), qz = clamp(lz, -k.hz, k.hz); let ex = lx - qx, ey = dy - qy, ez = lz - qz, d = hypot(ex, ey, ez), t;
    if (d >= R) continue; if (d < 1e-6) { const a = k.hx - abs(lx), g = k.hz - abs(lz), o = k.hy - dy; ex = ey = ez = 0; if (o < a && o < g) { ey = 1; t = o + R; } else if (a < g) { ex = lx < 0 ? -1 : 1; t = a + R; } else { ez = lz < 0 ? -1 : 1; t = g + R; } } else { ex /= d; ey /= d; ez /= d; t = R - d; }
    const nx = ex * c + ez * s, nz = -ex * s + ez * c, w = k.w ?? 0; // Tempo der Kontaktstelle: Schub + Drehung um den Drehpunkt
    const px = b.x - (k.dx ?? k.x), pz = b.z - (k.dz ?? k.z), f = stoss(b, nx, ey, nz, t, k.e, .05, (k.vx ?? 0) + w * pz, k.vy ?? 0, (k.vz ?? 0) - w * px); if (f > .12) melde(k.art ?? 'bande', f, k);
  }
  for (const w of B.wasser) if (b.y - R < w.y && w.in(b.x, b.z)) b.ende ??= 'wasser';
  if (b.lauf > 25 && !b.ende) { if (rollt) b.still = 1; else if (b.lauf > 28) b.ende = 'aus'; }
}
/** Stoß an Normale n mit Eindringtiefe t; Wand bewegt sich mit u. Gibt die Aufprallstärke zurück. */
function stoss(b, nx, ny, nz, t, e, mu, ux, uy, uz, schub = 0) {
  b.x += nx * t; b.y += ny * t; b.z += nz * t; const vx = b.vx - ux, vy = b.vy - uy, vz = b.vz - uz, vn = vx * nx + vy * ny + vz * nz; if (vn >= 0) return 0;
  const j = -(1 + (vn < -.22 ? e : 0)) * vn + (vn < -.12 ? schub : 0), tx = vx - vn * nx, ty = vy - vn * ny, tz = vz - vn * nz, s = hypot(tx, ty, tz), k = s > 1e-6 ? min(1, mu * j / s) : 0; b.vx += j * nx - k * tx; b.vy += j * ny - k * ty; b.vz += j * nz - k * tz; if (vn < -.04 || ux || uz) b.still = 0; return -vn;
}
/** Schlag: Winkel a (0 = nach -z, positiv = nach links wie überall), Stärke p 0..1 */
export function schlag(b, a, p) { const v = tempo(p); b.vx = -sin(a) * v; b.vz = -cos(a) * v; b.vy = 0; b.still = 0; b.lauf = 0; b.gras = 0; b.ende = null; }
/** Ruht die Kugel? */
export const ruht = (b) => !b.rohr && !b.halt && b.still > .28;
