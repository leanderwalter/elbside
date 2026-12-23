// Ballphysik für Tischtennis: Flug mit Luftwiderstand und Magnus-Kraft, Abprall mit Reibung und Drall, Netz, Kante. Reine Rechnung ohne three.js.
// Tischraum: x rechts, y über dem Boden, z längs (Spielerende +z, Gegner -z). Drall s: + = Topspin (rad/s), - = Unterschnitt; q = Seitdrall um y.
export const HL = 1.37, HW = .7625, TY = .76, NH = .16, R = .021, G = 9.81, H = 1 / 240;
const DRAG = .05, MAG = .0027, MU = .26, NET = TY + NH;

/** Ein Rechenschritt für b = {x,y,z,vx,vy,vz,s,q}. Gibt '' | 'tisch' | 'netz' | 'netzroller' | 'kante' | 'boden' zurück. */
export function step(b, h = H) {
  const v = Math.hypot(b.vx, b.vy, b.vz), hv = Math.hypot(b.vx, b.vz) || 1e-6, dx = b.vx / hv, dz = b.vz / hv, k = DRAG * v;
  // ω = s·(up × d) + q·up ; a = MAG·ω×v
  const wx = b.s * dz, wz = -b.s * dx, wy = b.q, ax = MAG * (wy * b.vz - wz * b.vy) - k * b.vx, ay = -G + MAG * (wz * b.vx - wx * b.vz) - k * b.vy, az = MAG * (wx * b.vy - wy * b.vx) - k * b.vz;
  const oy = b.y, oz = b.z; b.vx += ax * h; b.vy += ay * h; b.vz += az * h; b.x += b.vx * h; b.y += b.vy * h; b.z += b.vz * h;
  if (oz * b.z <= 0 && oz !== b.z && Math.abs(b.x) < HW + .15) { // Netzebene
    const u = oz / (oz - b.z || 1e-6), y = oy + (b.y - oy) * u - NET;
    if (y < -.006 && b.y > TY - .1) { const s = Math.sign(oz || -b.vz); b.z = s * (R + .004); b.vz = s * Math.min(.5, Math.abs(b.vz) * .09); b.vx *= .25; b.vy = Math.min(b.vy * .3, .2); b.s = b.q = 0; return 'netz'; }
    if (y < R * .9 && b.y > TY - .1) { b.vz *= .52; b.vx *= .7; b.vy = .85 + Math.max(0, y) * 6; b.s *= .2; b.q = 0; return 'netzroller'; }
  }
  if (b.y < TY + R && oy >= TY + R - 1e-9 && b.vy < 0) {
    const ox = Math.abs(b.x) - HW, ol = Math.abs(b.z) - HL;
    if (ox < 0 && ol < 0) { b.y = TY + R; bounce(b, .87, MU); return ox > -.012 || ol > -.012 ? 'kante' : 'tisch'; }
    if (ox < R * .8 && ol < R * .8) { b.y = TY + R; b.vy = -b.vy * .35; if (ox > 0) b.vx += Math.sign(b.x) * 1.4; else b.vz += Math.sign(b.z) * 1.4; b.vz *= .7; return 'kante'; }
  }
  if (b.y < R && b.vy < 0) { b.y = R; bounce(b, .74, .3); return 'boden'; }
  return '';
}
function bounce(b, e, mu) { // dünne Hohlkugel: gleiten bis rollen
  const vn = -b.vy, hv = Math.hypot(b.vx, b.vz) || 1e-6, dx = b.vx / hv, dz = b.vz / hv, slip = hv - b.s * R, a = Math.abs(slip) || 1e-6, f = Math.min(mu * (1 + e) * vn / a, .4), dv = -slip * f;
  const nv = Math.max(.02, hv + dv); b.vx = dx * nv; b.vz = dz * nv; b.s -= 1.5 * dv / R * .62; b.q *= .6; b.vy = vn * e; // Drall bleibt spielerisch etwas länger erhalten
}

/** ganze Flugbahn vorausrechnen: {n, p: Float32Array [x,y,z]*n, s: Float32Array, ev: [{i, k, x, z}]}; Zeit = i·H */
export function flight(b, maxT = 3.2, maxEv = 99) {
  const N = Math.ceil(maxT / H), p = new Float32Array((N + 1) * 3), s = new Float32Array(N + 1), ev = []; b = { ...b }; p[0] = b.x; p[1] = b.y; p[2] = b.z; s[0] = b.s; let n = 1, fl = 0;
  for (; n <= N; n++) { const k = step(b); p[n * 3] = b.x; p[n * 3 + 1] = b.y; p[n * 3 + 2] = b.z; s[n] = b.s; if (k) { ev.push({ i: n, k, x: b.x, z: b.z, vy: Math.abs(b.vy) }); if (k === 'boden' && ++fl > 5 || ev.length >= maxEv) { n++; break; } } }
  return { n, p, s, ev };
}

/** Anfangsgeschwindigkeit, damit der Ball nach tf Sekunden bei (tx,tz) aufkommt. o: {x,y,z, tx,tz, s, q, tf, clear, tfMax}. Hebt den Bogen an, bis das Netz frei ist. -> {b, tf, clear} */
export function shoot(o) {
  let tf = o.tf, r = null; const want = o.clear ?? .035, lim = o.tfMax ?? 1.1;
  for (let k = 0; k < 16; k++) { r = aim(o, tf, r, H * 4); if (r.clear >= want + .004 || tf >= lim) break; tf = Math.min(lim, tf * 1.07); }
  return aim(o, tf, r, H); // grob suchen, fein nachziehen
}
const T = {};
function aim(o, tf, warm, h = H) {
  const g = G + (o.s ?? 0) * MAG * 5; let vx = (o.tx - o.x) / tf, vz = (o.tz - o.z) / tf, vy = (TY + R - o.y) / tf + .5 * g * tf, clear = 9; if (warm) { const q = warm.tf / tf, w = warm.b; vx = w.vx * q; vz = w.vz * q; vy += w.vy - ((TY + R - o.y) / warm.tf + .5 * g * warm.tf); }
  for (let it = 0; it < 7; it++) {
    Object.assign(T, { x: o.x, y: o.y, z: o.z, vx, vy, vz, s: o.s ?? 0, q: o.q ?? 0 }); let t = 0; clear = 9;
    for (; t < 1.6; t += h) { const oz = T.z, oy = T.y; free(T, h); if (oz * T.z <= 0 && oz !== T.z) clear = oy + (T.y - oy) * (oz / (oz - T.z || 1e-6)) - NET - R; if (T.y <= TY + R && T.vy < 0) { const u = (oy - TY - R) / (oy - T.y || 1e-6); if (h > H) { T.x += (u - 1) * T.vx * h; T.z += (u - 1) * T.vz * h; t += (u - 1) * h; } break; } }
    const ex = o.tx - T.x, ez = o.tz - T.z, et = tf - t; if (Math.abs(ex) + Math.abs(ez) < .008 && Math.abs(et) < H * 2) break;
    vx += ex / tf; vz += ez / tf; vy += et * g * .52;
  }
  return { b: { x: o.x, y: o.y, z: o.z, vx, vy, vz, s: o.s ?? 0, q: o.q ?? 0 }, tf, clear };
}
function free(b, h) { // Flug ohne Hindernisse
  const v = Math.hypot(b.vx, b.vy, b.vz), hv = Math.hypot(b.vx, b.vz) || 1e-6, dx = b.vx / hv, dz = b.vz / hv, k = DRAG * v, wx = b.s * dz, wz = -b.s * dx, wy = b.q;
  const ax = MAG * (wy * b.vz - wz * b.vy) - k * b.vx, ay = -G + MAG * (wz * b.vx - wx * b.vz) - k * b.vy, az = MAG * (wx * b.vy - wy * b.vx) - k * b.vz;
  b.vx += ax * h; b.vy += ay * h; b.vz += az * h; b.x += b.vx * h; b.y += b.vy * h; b.z += b.vz * h;
}

/** Aufschlag: erst eigene Hälfte (bei z = side·own), dann Ziel. o: {x,y,z,tx,tz,s,q,own} */
export function serve(o) {
  const side = Math.sign(o.z); let best = null, be = 1e9;
  const tryTf = (tf) => { const r = aim({ x: o.x, y: o.y, z: o.z, tx: o.x + (o.tx - o.x) * .3, tz: side * (o.own ?? .85), s: o.s, q: o.q ?? 0 }, tf), e = flight(r.b, 1.4, 2).ev; if (e[0]?.k !== 'tisch' || e[1]?.k !== 'tisch' || Math.sign(e[1].z) === side) return; const d = Math.abs(e[1].z - o.tz); if (d < be) { be = d; best = { ...r, ev: e }; } };
  for (let tf = .09; tf < .4; tf += .02) tryTf(tf); if (!best) return null; const m = best.tf; for (const d of [-.012, -.006, .006, .012]) tryTf(m + d);
  for (let k = 0; k < 2; k++) { const b = { ...best.b, vx: best.b.vx + (o.tx - best.ev[1].x) / (best.ev[1].i * H) }, e = flight(b, 1.4, 2).ev; if (e[0]?.k === 'tisch' && e[1]?.k === 'tisch') best = { ...best, b, ev: e }; else break; } // Seitlich nachziehen
  return best;
}

/** Bester Treffpunkt nach dem Aufsprung auf Seite side (+1/-1): {i, x, y, z, high} oder null */
export function contact(f, side) {
  let k = 0, bi = -1, end = f.n - 1; const own = [];
  for (const e of f.ev) { if (e.k === 'tisch' || e.k === 'kante') { if (Math.sign(e.z) === side) { own.push(e.i); if (own.length === 1) bi = e.i; else { end = e.i; break; } } } else if (e.k === 'boden') { end = e.i; break; } }
  if (bi < 0) return null;
  const P = f.p; let i = bi + 6;
  for (; i < end - 8; i++) { const y = P[i * 3 + 1], z = P[i * 3 + 2] * side, down = P[i * 3 + 1] < P[i * 3 - 2]; if (z >= 1.52) break; if (down && y < TY + .13) break; }
  k = Math.min(i, end - 2); return { i: k, b: bi, x: P[k * 3], y: P[k * 3 + 1], z: P[k * 3 + 2], high: P[k * 3 + 1] - TY };
}
