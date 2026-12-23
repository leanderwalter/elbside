// Kugelphysik für Boule ohne Grafik, damit Opa Würfe im Kopf durchrechnen kann. Bahnkoordinaten: x rechts, y hoch, -z vom Wurfkreis weg (Kreis bei 0,0).
// Kugel: { x, y, z, vx, vy, vz, wx, wy, wz, r, m, live, rest, out }. Hohlkugel: I = 2/3 m r², Rollen koppelt mit k = 0.4.
export const W = 2, ZN = 13, ZH = 1.1, R = .058, RS = .034, G = 9.81; // halbe Breite, Länge nach vorn, nach hinten, Radien Kugel und Sau
const CELL = .05, NX = Math.ceil(W * 2 / CELL) + 3, NZ = Math.ceil((ZN + ZH) / CELL) + 3, MU = .52, CRR = .115;

/** Bahn mit Buckeln, Mulden und Wurzel aus einem Startwert */
export function makeLane(seed) {
  let s = seed >>> 0 || 1; const rnd = (a = 0, b = 1) => { s = Math.imul(s ^ s >>> 15, 2246822519) + 374761393 >>> 0; s ^= s >>> 13; return a + (s >>> 0) / 4294967296 * (b - a); }; for (let i = 0; i < 5; i++) rnd();
  const H = new Float32Array(NX * NZ), waves = Array.from({ length: 7 }, () => [rnd(1.2, 3.8), rnd(-2.2, 2.2), rnd(0, 7), rnd(.0011, .0028)]), hills = []; for (let i = 0; i < 9; i++) hills.push([rnd(-1.6, 1.6), -rnd(2.2, 11), rnd(.28, .7), rnd(.012, .03) * (rnd() < .45 ? -1 : 1)]);
  const wz = -rnd(3.2, 5.2), wx = rnd() < .5 ? -1 : 1, root = [wx * 2, wz, wx * rnd(-.1, .5), wz - rnd(.2, .7)]; // Wurzel ragt vom Rand herein
  const seg = (x, z) => { const ex = root[2] - root[0], ez = root[3] - root[1], t = Math.max(0, Math.min(1, ((x - root[0]) * ex + (z - root[1]) * ez) / (ex * ex + ez * ez))); return [Math.hypot(x - root[0] - ex * t, z - root[1] - ez * t), t]; };
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = -W + (i - 1) * CELL, z = ZH - (j - 1) * CELL; let h = 0; for (const [a, b, c, d] of waves) h += Math.sin(x * a + z * b + c) * d; for (const [a, b, c, d] of hills) { const q = ((x - a) ** 2 + (z - b) ** 2) / (c * c); if (q < 4) h += d * Math.exp(-q * 1.6); } const [d, t] = seg(x, z); h += .026 * (1 - t * .75) * Math.exp(-(d * d) / .0075); h *= Math.min(1, Math.max(.15, (-z + .2) / 1.6)); H[j * NX + i] = h; }
  const K = new Float32Array(64 * 64 * 2); for (let i = 0; i < K.length; i++) K[i] = rnd(-1, 1);
  const L = { H, NX, NZ, CELL, hills, root, gx: 0, gz: 0,
    /** Höhe über der Bahnebene; setzt nebenbei die Neigung gx, gz */
    h(x, z) { let u = (x + W) / CELL + 1, v = (ZH - z) / CELL + 1; if (u < 0 || v < 0 || u >= NX - 1 || v >= NZ - 1) { L.gx = L.gz = 0; return 0; } const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * NX + i, p = H[k], q = H[k + 1], r = H[k + NX], t = H[k + NX + 1]; L.gx = ((q - p) * (1 - b) + (t - r) * b) / CELL; L.gz = -((r - p) * (1 - a) + (t - q) * a) / CELL; return (p * (1 - a) + q * a) * (1 - b) + (r * (1 - a) + t * a) * b; },
    /** Kieselstoß an der Stelle, -1..1 */
    grit(x, z, o) { const i = Math.floor(x / .07) & 63, j = Math.floor(z / .07) & 63, k = (j * 64 + i) * 2; o[0] = K[k]; o[1] = K[k + 1]; return o; } };
  return L;
}
/** Bahn ohne Buckel für Krafttabellen */
export const flat = { gx: 0, gz: 0, h() { this.gx = this.gz = 0; return 0; }, grit(x, z, o) { o[0] = o[1] = 0; return o; } };
export const ball = (o) => ({ x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, r: R, m: .72, live: true, rest: false, out: false, hits: 0, ...o });
const g2 = [0, 0];

/** ein Schritt für alle Kugeln; ev sammelt {t:'boden'|'klack'|'balken', v, a, b} */
export function step(L, B, dt, ev) {
  for (let i = 0; i < B.length; i++) {
    const b = B[i]; if (!b.live || b.rest) continue; b.vy -= G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    if (!b.out && !L.open) { const lim = W - b.r, low = b.y < .15; if (Math.abs(b.x) > lim) { if (low) { b.x = Math.sign(b.x) * lim; if (b.vx * b.x > 0) { ev?.push({ t: 'balken', v: Math.abs(b.vx), a: b }); b.vx *= -.35; b.vz *= .8; b.wz *= -.3; } } else if (Math.abs(b.x) > W + .08) b.out = true; } const zf = -(ZN - b.r), zb = ZH - b.r; if (b.z < zf || b.z > zb) { if (low) { b.z = b.z < zf ? zf : zb; if (b.vz * (b.z < 0 ? -1 : 1) > 0) { ev?.push({ t: 'balken', v: Math.abs(b.vz), a: b }); b.vz *= -.35; b.vx *= .8; b.wx *= -.3; } } else if (b.z < -(ZN + .08) || b.z > ZH + .08) b.out = true; } }
    const h = b.out ? -.03 : L.h(b.x, b.z), y0 = h + b.r;
    if (b.y <= y0 + .0006) {
      let gx = b.out ? 0 : L.gx, gz = b.out ? 0 : L.gz; const l = 1 / Math.sqrt(1 + gx * gx + gz * gz), nx = -gx * l, ny = l, nz = -gz * l, vn = b.vx * nx + b.vy * ny + b.vz * nz; b.y = Math.max(b.y, y0);
      if (vn < 0) {
        const hard = vn < -.45, j = (hard ? 1.24 : 1) * -vn; if (vn < -.7) { b.hits++; ev?.push({ t: 'boden', v: -vn, a: b, n: b.hits }); } b.vx += j * nx; b.vy += j * ny; b.vz += j * nz;
        const cx = b.vx + (b.wy * -nz - b.wz * -ny) * b.r, cy = b.vy + (b.wz * -nx - b.wx * -nz) * b.r, cz = b.vz + (b.wx * -ny - b.wy * -nx) * b.r, cn = cx * nx + cy * ny + cz * nz, tx = cx - cn * nx, ty = cy - cn * ny, tz = cz - cn * nz, c = Math.sqrt(tx * tx + ty * ty + tz * tz); // Schlupf am Boden
        if (c > 1e-5) { const J = Math.min((b.out ? .9 : MU) * j, .4 * c), ax = -tx / c * J, ay = -ty / c * J, az = -tz / c * J, q = 1.5 / b.r; b.vx += ax; b.vy += ay; b.vz += az; b.wx += (-ny * az + nz * ay) * q; b.wy += (-nz * ax + nx * az) * q; b.wz += (-nx * ay + ny * ax) * q; }
      }
      const sp = Math.sqrt(b.vx * b.vx + b.vz * b.vz); if (sp > .001) { if (sp > .12 && !b.out) { L.grit(b.x, b.z, g2); const q = .55 * dt * (b.m < .1 ? 1.5 : 1); b.vx += g2[0] * q; b.vz += g2[1] * q; } const f = Math.max(0, 1 - CRR * (b.out ? 5 : b.m < .1 ? 1.5 : 1) * G * dt / sp); b.vx *= f; b.vz *= f; b.wx *= f; b.wz *= f; b.wy *= .985; }
      if (sp < .05 && Math.abs(b.vy) < .1 && Math.hypot(gx, gz) < .17) { b.rest = true; b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0; b.y = y0; }
    }
  }
  for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { // Kugel gegen Kugel
    const a = B[i], b = B[j]; if (!a.live || !b.live || a.rest && b.rest) continue; const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, rr = a.r + b.r, d2 = dx * dx + dy * dy + dz * dz; if (d2 >= rr * rr || d2 < 1e-9) continue;
    const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, nz = dz / d, o = rr - d, ma = 1 / a.m, mb = 1 / b.m, ms = ma + mb; a.x -= nx * o * ma / ms; a.y -= ny * o * ma / ms; a.z -= nz * o * ma / ms; b.x += nx * o * mb / ms; b.y += ny * o * mb / ms; b.z += nz * o * mb / ms;
    const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny + (b.vz - a.vz) * nz; if (vn >= 0) continue; const J = -(vn < -.15 ? 1.74 : 1) * vn / ms; a.vx -= J * nx * ma; a.vy -= J * ny * ma; a.vz -= J * nz * ma; b.vx += J * nx * mb; b.vy += J * ny * mb; b.vz += J * nz * mb; a.rest = b.rest = false; if (vn < -.05) ev?.push({ t: 'klack', v: -vn, a, b });
  }
}
/** Wurf setzen: psi Kurs (0 geradeaus, + rechts), loft Steigung, v Tempo, back Rückdrall 0..1 */
export function launch(b, { x, y, z, psi, loft, v, back = 0 }) { const c = Math.cos(loft), w = back * (6 + v * 5); Object.assign(b, { x, y, z, vx: Math.sin(psi) * v * c, vy: v * Math.sin(loft), vz: -Math.cos(psi) * v * c, wx: Math.cos(psi) * w, wy: 0, wz: Math.sin(psi) * w, rest: false, live: true, out: false, hits: 0 }); return b; }
/** bis zur Ruhe rechnen; gibt Zeit zurück */
export function run(L, B, dt = 1 / 150, max = 9, ev) { let t = 0; while (t < max) { step(L, B, dt, ev); t += dt; let on = false; for (const b of B) if (b.live && !b.rest) { on = true; break; } if (!on) break; } return t; }
/** Krafttabelle für eine Haltung: Tempo -> Flugweite (carry) und Ruheweite (rest) auf ebener Bahn */
export function table(loft, back, h = .72, r = R, m = .72) { const T = []; for (let i = 0; i < 15; i++) { const v = 1.6 + i * .72, b = launch(ball({ r, m }), { x: 0, y: h, z: 0, psi: 0, loft, v, back }); let c = 0, t = 0; while (t < 12 && !b.rest) { step(open, [b], 1 / 120); t += 1 / 120; if (!c && b.hits) c = -b.z; } T.push([v, c || -b.z, -b.z]); if (-b.z > 19) break; } return T; }
const open = { open: true, gx: 0, gz: 0, h() { this.gx = this.gz = 0; return 0; }, grit: flat.grit };
/** Tempo für eine Weite, k = 1 Flugweite, k = 2 Ruheweite */
export function speed(T, d, k = 2) { for (let i = 1; i < T.length; i++) if (T[i][k] >= d) { const a = T[i - 1], b = T[i]; return a[0] + (b[0] - a[0]) * Math.max(-1, (d - a[k]) / (b[k] - a[k] || 1)); } const a = T[T.length - 2], b = T[T.length - 1]; return Math.min(13, b[0] + (b[0] - a[0]) * (d - b[k]) / (b[k] - a[k] || 1)); }
export function dist(a, b) { return Math.hypot(a.x - b.x, a.z - b.z); }
export const gap = (a, j) => Math.max(0, dist(a, j) - a.r - j.r);
