// Skelett der Figuren: 32 Knochen, flache Zahlenfelder statt Bone-Objekten (eine Figur = ein SkinnedMesh, kein Szenenbaum aus Gelenken).
// Bindehaltung: Arme hängen, Blick -z, rechts = +x, Maße in m für 1,75 m Körpergröße. +x-Drehung bewegt hängende Glieder nach vorn und hebt die Fußspitze.
export const B = { hips: 0, spine: 1, chest: 2, neck: 3, head: 4, uaR: 5, laR: 6, haR: 7, fiR: 8, ixR: 9, uaL: 10, laL: 11, haL: 12, fiL: 13, ixL: 14, thR: 15, shR: 16, ftR: 17, thL: 18, shL: 19, ftL: 20, iris: 21, lids: 22, brR: 23, brL: 24, mUp: 25, mLo: 26, mCo: 27, dyn: 28, cape: 29, toR: 30, toL: 31 };
export const NB = 32, NQ = 21, PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 7, 7, 2, 10, 11, 12, 12, 0, 15, 16, 0, 18, 19, 4, 4, 4, 4, 4, 4, 4, 4, 2, 17, 20];
/** Kopfmitte (y), Augenhöhe, Mundhöhe in der Bindehaltung */
export const HC = 1.612, HP = 1.49, UA = .255, LA = .225, TH = .4, SH = .395, AN = .085, HIP = .92, SY = 1.348;
/** Gesicht und Hände einer Haltung */
export const F = { smile: 0, open: 1, brow: 2, tilt: 3, lid: 4, gripR: 5, gripL: 6, ixR: 7, ixL: 8, look: 9, blink: 10 }, NF = 11;
const LOWER = new Uint8Array(NQ); for (const i of [0, 15, 16, 17, 18, 19, 20]) LOWER[i] = 1;

/** Körpermaße: sh Schulter, hp Hüfte, fat -0.5..1.5, hs Kopfgröße */
export function makeBody({ female = false, fat = 0, hs = 1, sh = female ? .144 : .16 } = {}) {
  sh += .012 * Math.max(0, fat); const hp = female ? .09 : .086, bind = new Float32Array(NB * 3), S = (i, x, y, z) => { bind[i * 3] = x; bind[i * 3 + 1] = y; bind[i * 3 + 2] = z; }, H = (i, x, y, z) => S(i, x * hs, HP + (y - HP) * hs, z * hs);
  S(0, 0, HIP, 0); S(1, 0, 1.04, 0); S(2, 0, 1.19, 0); S(3, 0, 1.43, .012); S(4, 0, HP, 0);
  for (const [k, s] of [[5, 1], [10, -1]]) { S(k, s * sh, SY, .005); S(k + 1, s * sh, SY - UA, .005); S(k + 2, s * sh, SY - UA - LA, .005); S(k + 3, s * sh, .785, .012); S(k + 4, s * sh, .785, -.024); }
  for (const [k, s] of [[15, 1], [18, -1]]) { S(k, s * hp, .88, 0); S(k + 1, s * hp, .88 - TH, 0); S(k + 2, s * hp, AN, 0); S(s > 0 ? 30 : 31, s * hp, .024, -.1); }
  H(21, 0, HC - .004, -.11); H(22, 0, HC + .0215, -.105); H(23, .046, HC + .038, -.115); H(24, -.046, HC + .038, -.115); H(25, 0, HC - .078, -.118); H(26, 0, HC - .078, -.118); H(27, 0, HC - .078, -.118); H(28, 0, HC + .03, .12); S(29, 0, 1.38, .1);
  return { female, fat, hs, sh, hp, bind };
}

export class Pose {
  constructor() { this.q = new Float32Array(NQ * 4); this.p = new Float32Array(3); this.f = new Float32Array(NF); this.reset(); }
  reset() { this.q.fill(0); for (let i = 3; i < NQ * 4; i += 4) this.q[i] = 1; this.p[0] = 0; this.p[1] = HIP; this.p[2] = 0; this.f.fill(0); this.f[F.look] = 1; this.f[F.gripR] = this.f[F.gripL] = .22; this.f[F.blink] = 1; }
  copy(o) { this.q.set(o.q); this.p.set(o.p); this.f.set(o.f); return this; }
  /** this = a → b; up: Gewicht Oberkörper, low: Gewicht Beine und Hüfte */
  mix(a, b, up, low = up) {
    const A = a.q, D = b.q, O = this.q;
    for (let i = 0, k = 0; i < NQ; i++, k += 4) { const w = LOWER[i] ? low : up, d = A[k] * D[k] + A[k + 1] * D[k + 1] + A[k + 2] * D[k + 2] + A[k + 3] * D[k + 3], v = d < 0 ? -w : w, u = 1 - w, x = A[k] * u + D[k] * v, y = A[k + 1] * u + D[k + 1] * v, z = A[k + 2] * u + D[k + 2] * v, r = A[k + 3] * u + D[k + 3] * v, l = 1 / Math.sqrt(x * x + y * y + z * z + r * r || 1); O[k] = x * l; O[k + 1] = y * l; O[k + 2] = z * l; O[k + 3] = r * l; }
    for (let i = 0; i < 3; i++) this.p[i] = a.p[i] + (b.p[i] - a.p[i]) * low; for (let i = 0; i < NF; i++) this.f[i] = a.f[i] + (b.f[i] - a.f[i]) * up; return this;
  }
}
function qm(o, i, a, j, b, k) { const ax = a[j], ay = a[j + 1], az = a[j + 2], aw = a[j + 3], bx = b[k], by = b[k + 1], bz = b[k + 2], bw = b[k + 3]; o[i] = ax * bw + aw * bx + ay * bz - az * by; o[i + 1] = ay * bw + aw * by + az * bx - ax * bz; o[i + 2] = az * bw + aw * bz + ax * by - ay * bx; o[i + 3] = aw * bw - ax * bx - ay * by - az * bz; }
function euler(o, i, x, y, z) { const a = Math.cos(x / 2), b = Math.cos(y / 2), c = Math.cos(z / 2), d = Math.sin(x / 2), e = Math.sin(y / 2), f = Math.sin(z / 2); o[i] = d * b * c + a * e * f; o[i + 1] = a * e * c - d * b * f; o[i + 2] = a * b * f - d * e * c; o[i + 3] = a * b * c + d * e * f; }
let rx = 0, ry = 0, rz = 0; // Ergebnis von rot()
function rot(q, i, x, y, z) { const a = q[i], b = q[i + 1], c = q[i + 2], w = q[i + 3], tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); rx = x + w * tx + b * tz - c * ty; ry = y + w * ty + c * tx - a * tz; rz = z + w * tz + a * ty - b * tx; }
const E = new Float64Array(4), G = new Float64Array(4), R0 = new Float64Array(4), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
function basis(o, xx, xy, xz, yx, yy, yz, zx, zy, zz) { // Spalten X,Y,Z -> Quaternion
  const t = xx + yy + zz; let s;
  if (t > 0) { s = .5 / Math.sqrt(t + 1); o[3] = .25 / s; o[0] = (yz - zy) * s; o[1] = (zx - xz) * s; o[2] = (xy - yx) * s; }
  else if (xx > yy && xx > zz) { s = 2 * Math.sqrt(1 + xx - yy - zz); o[3] = (yz - zy) / s; o[0] = .25 * s; o[1] = (yx + xy) / s; o[2] = (zx + xz) / s; }
  else if (yy > zz) { s = 2 * Math.sqrt(1 + yy - xx - zz); o[3] = (zx - xz) / s; o[0] = (yx + xy) / s; o[1] = .25 * s; o[2] = (zy + yz) / s; }
  else { s = 2 * Math.sqrt(1 + zz - xx - yy); o[3] = (xy - yx) / s; o[0] = (zx + xz) / s; o[1] = (zy + yz) / s; o[2] = .25 * s; }
}

/** Werkzeug zum Schreiben einer Haltung: rot() für einzelne Gelenke, arm()/foot() mit Zwei-Knochen-IK. Eine Instanz für alle. */
export class Rig {
  constructor() { this.mq = new Float64Array(NB * 4); this.mp = new Float64Array(NB * 3); this.dirty = true; }
  begin(pose, body) { this.P = pose; this.b = body; this.bd = body.bind; pose.reset(); this.dirty = true; return this; }
  hips(x, y, z, a = 0, b = 0, c = 0) { const p = this.P.p; p[0] = x; p[1] = HIP + y; p[2] = z; euler(this.P.q, 0, a, b, c); this.dirty = true; }
  rot(i, x, y = 0, z = 0) { euler(this.P.q, i * 4, x, y, z); if (i < 5) this.dirty = true; }
  /** zusätzliche Drehung im Gelenk */
  add(i, x, y = 0, z = 0) { euler(E, 0, x, y, z); qm(this.P.q, i * 4, this.P.q, i * 4, E, 0); if (i < 5) this.dirty = true; }
  face(smile, open = 0, brow = 0, tilt = 0, lid = 0) { const f = this.P.f; f[0] = smile; f[1] = open; f[2] = brow; f[3] = tilt; f[4] = lid; }
  hand(s, grip, ix = 0) { const f = this.P.f; f[s > 0 ? F.gripR : F.gripL] = grip; f[s > 0 ? F.ixR : F.ixL] = ix; }
  _chain() { this.dirty = false; for (let i = 0; i < 5; i++) this._fk(i); }
  _fk(i) { const { mq, mp, bd } = this, q = this.P.q, par = PARENT[i]; if (par < 0) { mq[0] = q[0]; mq[1] = q[1]; mq[2] = q[2]; mq[3] = q[3]; mp[0] = this.P.p[0]; mp[1] = this.P.p[1]; mp[2] = this.P.p[2]; return; } qm(mq, i * 4, mq, par * 4, q, i * 4); rot(mq, par * 4, bd[i * 3] - bd[par * 3], bd[i * 3 + 1] - bd[par * 3 + 1], bd[i * 3 + 2] - bd[par * 3 + 2]); mp[i * 3] = mp[par * 3] + rx; mp[i * 3 + 1] = mp[par * 3 + 1] + ry; mp[i * 3 + 2] = mp[par * 3 + 2] + rz; }
  /** Zwei-Knochen-IK von Gelenk k (Eltern par) zum Ziel; flex +1 = Ellbogen, -1 = Knie */
  _ik(k, par, tx, ty, tz, px, py, pz, la, lb, flex) {
    this._fk(k); const { mq, mp } = this, q = this.P.q, sx = mp[k * 3], sy = mp[k * 3 + 1], sz = mp[k * 3 + 2]; let dx = tx - sx, dy = ty - sy, dz = tz - sz, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4; dx /= d; dy /= d; dz /= d; d = clamp(d, Math.abs(la - lb) + .03, la + lb - .0015);
    let k0 = px * dx + py * dy + pz * dz; px -= k0 * dx; py -= k0 * dy; pz -= k0 * dz; let l = Math.sqrt(px * px + py * py + pz * pz); if (l < 1e-4) { px = 0; py = 0; pz = flex > 0 ? 1 : -1; k0 = pz * dz; px -= k0 * dx; py -= k0 * dy; pz -= k0 * dz; l = Math.sqrt(px * px + py * py + pz * pz) || 1; } px /= l; py /= l; pz /= l;
    const ca = clamp((la * la + d * d - lb * lb) / (2 * la * d), -1, 1), sa = Math.sqrt(1 - ca * ca), ux = dx * ca + px * sa, uy = dy * ca + py * sa, uz = dz * ca + pz * sa; // Richtung Oberglied
    // Z-Achse: Ellbogen zeigt zur Polseite (Z = Pol), Knie andersherum (Z = -Pol)
    k0 = px * ux + py * uy + pz * uz; let zx = px - k0 * ux, zy = py - k0 * uy, zz = pz - k0 * uz; l = (flex > 0 ? 1 : -1) / (Math.sqrt(zx * zx + zy * zy + zz * zz) || 1); zx *= l; zy *= l; zz *= l;
    const yx = -ux, yy = -uy, yz = -uz; basis(G, yy * zz - yz * zy, yz * zx - yx * zz, yx * zy - yy * zx, yx, yy, yz, zx, zy, zz);
    R0[0] = -mq[par * 4]; R0[1] = -mq[par * 4 + 1]; R0[2] = -mq[par * 4 + 2]; R0[3] = mq[par * 4 + 3]; qm(q, k * 4, R0, 0, G, 0);
    const phi = Math.PI - Math.acos(clamp((la * la + lb * lb - d * d) / (2 * la * lb), -1, 1)); euler(q, (k + 1) * 4, flex * phi, 0, 0); this._fk(k); this._fk(k + 1);
  }
  /** Handgelenk (s: +1 rechts, -1 links; x nach außen) zum Punkt. space = Knochen, an dem das Ziel hängt (Koordinaten der Bindehaltung), -1 = Figurenraum. p = Richtung des Ellbogens, tw = Unterarm drehen (+ = Handfläche nach unten/innen) */
  arm(s, x, y, z, px = .6, py = -1, pz = .4, tw = 0, space = B.chest) {
    if (this.dirty) this._chain(); const { mq, mp, bd } = this, k = s > 0 ? B.uaR : B.uaL; x *= s; px *= s;
    if (space >= 0) { const i = space * 3, j = space * 4; rot(mq, j, x - bd[i], y - bd[i + 1], z - bd[i + 2]); x = mp[i] + rx; y = mp[i + 1] + ry; z = mp[i + 2] + rz; rot(mq, j, px, py, pz); px = rx; py = ry; pz = rz; }
    this._ik(k, B.chest, x, y, z, px, py, pz, UA, LA, 1); if (tw) this.add(k + 1, 0, s * tw, 0);
  }
  /** Handgelenk drehen: x beugen nach vorn (Daumenrichtung), y verdrehen, z zur Handfläche knicken */
  wrist(s, x, y = 0, z = 0) { this.rot(s > 0 ? B.haR : B.haL, x, s * y, -s * z); }
  /** Hand so drehen, dass ein Gegenstand darin (-z) genau in die Richtung yaw/pitch zeigt (Figurenraum), roll kippt ihn. Nach arm() */
  zeige(s, yaw, pitch, roll = 0) { const k = s > 0 ? B.haR : B.haL, j = (k - 1) * 4, mq = this.mq; euler(E, 0, pitch, yaw, roll); G[0] = Math.SQRT1_2; G[1] = G[2] = 0; G[3] = Math.SQRT1_2; qm(E, 0, E, 0, G, 0); R0[0] = -mq[j]; R0[1] = -mq[j + 1]; R0[2] = -mq[j + 2]; R0[3] = mq[j + 3]; qm(this.P.q, k * 4, R0, 0, E, 0); }
  /** Kopf in eine Richtung (Figurenraum) drehen */
  blicke(yaw, pitch, roll = 0) { if (this.dirty) this._chain(); const mq = this.mq, j = B.neck * 4; euler(E, 0, pitch, yaw, roll); R0[0] = -mq[j]; R0[1] = -mq[j + 1]; R0[2] = -mq[j + 2]; R0[3] = mq[j + 3]; qm(this.P.q, B.head * 4, R0, 0, E, 0); this.dirty = true; }
  /** Fuß auf Punkt (Sohle unter dem Knöchel). pitch > 0 Spitze hoch (Drehpunkt Ferse), < 0 Ferse hoch (Drehpunkt Ballen); yaw nach außen; out = Knie nach außen */
  foot(s, x, y, z, pitch = 0, yaw = 0, out = .08) {
    if (this.dirty) this._chain(); const k = s > 0 ? B.thR : B.thL, piv = pitch > 0 ? .05 : -.1, c = Math.cos(pitch), n = Math.sin(pitch), Y = -s * yaw, cy = Math.cos(Y), sy = Math.sin(Y);
    const ay = AN * c + piv * n, az = piv + AN * n - piv * c; // Knöchel gegenüber dem Punkt
    this._ik(k, B.hips, s * x + sy * az, y + ay, z + cy * az, s * out - sy, 0, -cy, TH, SH, -1);
    euler(E, 0, pitch, Y, 0); const mq = this.mq, j = (k + 1) * 4; R0[0] = -mq[j]; R0[1] = -mq[j + 1]; R0[2] = -mq[j + 2]; R0[3] = mq[j + 3]; qm(this.P.q, (k + 2) * 4, R0, 0, E, 0);
  }
  /** Bein ohne Bodenkontakt: Oberschenkel, Knie, Fuß in Winkeln */
  leg(s, thigh, knee, foot = 0, out = .06) { const k = s > 0 ? B.thR : B.thL; this.rot(k, thigh, 0, s * out); this.rot(k + 1, -knee); this.rot(k + 2, foot); }

  /** Haltung -> Hautmatrizen (Float32Array NB*16) und Handpunkte. e: Zusätze {yaw, pitch, gx, gy, dynX, dynZ, capeX, capeZ, breath, mouth, blink, bank, leanX} */
  solve(pose, body, e, out, hands) {
    this.P = pose; this.b = body; this.bd = body.bind; const { mq, mp, bd } = this, f = pose.f, q = pose.q; this.tmp ??= new Float32Array(NQ * 4); this.tmp.set(q); const P = this.P2 ??= { q: null, p: null }; P.q = this.tmp; P.p = pose.p; this.P = P; const t = this.tmp;
    const add = (i, x, y, z) => { euler(E, 0, x, y, z); qm(t, i * 4, t, i * 4, E, 0); }, w = f[F.look], yw = e.yaw * w, pt = e.pitch * w;
    if (e.bank || e.leanX) add(0, e.leanX, 0, e.bank); if (yw || pt) { add(2, pt * .1, yw * .18, 0); add(3, pt * .35, yw * .32, 0); add(4, pt * .55, yw * .5, 0); }
    add(2, e.breath * .012, 0, 0); add(B.uaR, 0, 0, e.breath * .012); add(B.uaL, 0, 0, -e.breath * .012);
    if (body.zusatz) { P.f = f; this.dirty = true; body.zusatz(this, bd); } // letzte Hand an der Haltung: Pistole (player/waffe-bild.js)
    for (let i = 0; i < NQ; i++) if (i !== 8 && i !== 9 && i !== 13 && i !== 14) this._fk(i);
    for (const [h, s, g, x] of FI) { const c = -s * (f[g] * 2.4 + .04); euler(t, (h + 1) * 4, 0, 0, c); euler(t, (h + 2) * 4, 0, 0, c + (-s * .04 - c) * f[x]); this._fk(h + 1); this._fk(h + 2); }
    for (let i = 0; i < NQ; i++) mat(out, i, mq, i * 4, mp[i * 3], mp[i * 3 + 1], mp[i * 3 + 2], bd, i === 2 ? 1 + e.breath * .006 : 1, i === 2 ? 1 + e.breath * .02 : 1);
    const hs = body.hs, op = Math.min(1, f[F.open] + e.mouth), sm = f[F.smile], lid = clamp(Math.max(f[F.lid], e.blink * f[F.blink]), 0, 1), fb = (i, x, y, z, rzz, sy) => { rot(mq, 16, bd[i * 3] - bd[12] + x * hs, bd[i * 3 + 1] - bd[13] + y * hs, bd[i * 3 + 2] - bd[14] + z * hs); const X = mp[12] + rx, Y = mp[13] + ry, Z = mp[14] + rz; if (rzz) { euler(E, 0, 0, 0, rzz); qm(E, 0, mq, 16, E, 0); mat(out, i, E, 0, X, Y, Z, bd, 1, 1, sy); } else mat(out, i, mq, 16, X, Y, Z, bd, 1, 1, sy); };
    fb(21, e.gx * .006, e.gy * .005, 0, 0, 1); fb(22, 0, 0, 0, 0, .13 + lid * .92); fb(23, 0, f[2] * .009, 0, -f[3] * .32, 1); fb(24, 0, f[2] * .009, 0, f[3] * .32, 1);
    fb(25, 0, op * .006 - sm * .002, 0, 0, 1); fb(26, 0, -op * .021 - sm * .004, op * .004, 0, 1); fb(27, 0, sm * .0085 - op * .004, .001 * sm, 0, 1);
    for (const [i, par, x, z] of [[28, 4, e.dynX, e.dynZ], [29, 2, e.capeX, e.capeZ]]) { rot(mq, par * 4, bd[i * 3] - bd[par * 3], bd[i * 3 + 1] - bd[par * 3 + 1], bd[i * 3 + 2] - bd[par * 3 + 2]); const X = mp[par * 3] + rx, Y = mp[par * 3 + 1] + ry, Z = mp[par * 3 + 2] + rz; euler(E, 0, x, 0, z); qm(E, 0, mq, par * 4, E, 0); mat(out, i, E, 0, X, Y, Z, bd, 1, 1); }
    for (const [i, par] of TO) { const j = par * 4; rot(mq, j, 0, 0, -1); const toe = clamp(-Math.asin(clamp(ry, -1, 1)), 0, 1.1) * clamp(1 - (mp[par * 3 + 1] - .2) * 6, 0, 1); rot(mq, j, bd[i * 3] - bd[par * 3], bd[i * 3 + 1] - bd[par * 3 + 1], bd[i * 3 + 2] - bd[par * 3 + 2]); const X = mp[par * 3] + rx, Y = mp[par * 3 + 1] + ry, Z = mp[par * 3 + 2] + rz; euler(E, 0, toe, 0, 0); qm(E, 0, mq, j, E, 0); mat(out, i, E, 0, X, Y, Z, bd); }
    if (hands) for (const [h, s] of FI) { const o = s > 0 ? hands.right : hands.left, j = h * 4; if (!o) continue; rot(mq, j, -s * .024, -.072, -.004); o.position.set(mp[h * 3] + rx, mp[h * 3 + 1] + ry, mp[h * 3 + 2] + rz); if (o.userData.hang) o.quaternion.identity(); else { G[0] = -Math.SQRT1_2; G[1] = G[2] = 0; G[3] = Math.SQRT1_2; qm(E, 0, mq, j, G, 0); o.quaternion.set(E[0], E[1], E[2], E[3]); } }
    if (hands?.both) { const a = hands.right.position, c = hands.left.position, o = hands.both; o.position.set((a.x + c.x) / 2, (a.y + c.y) / 2, (a.z + c.z) / 2); rot(mq, 8, 0, 0, 1); o.quaternion.set(0, Math.sin(Math.atan2(rx, rz) / 2), 0, Math.cos(Math.atan2(rx, rz) / 2)); }
    return out;
  }
  /** Punkt eines Knochens nach solve() im Figurenraum */
  joint(i, v) { return v.set(this.mp[i * 3], this.mp[i * 3 + 1], this.mp[i * 3 + 2]); }
}
const TO = [[30, 17], [31, 20]], FI = [[B.haR, 1, F.gripR, F.ixR], [B.haL, -1, F.gripL, F.ixL]];
function mat(o, i, q, j, px, py, pz, bd, sx = 1, sz = 1, sy = 1) {
  const x = q[j], y = q[j + 1], z = q[j + 2], w = q[j + 3], k = i * 16, bx = bd[i * 3], by = bd[i * 3 + 1], bz = bd[i * 3 + 2];
  const a = (1 - 2 * (y * y + z * z)) * sx, b = 2 * (x * y + w * z) * sx, c = 2 * (x * z - w * y) * sx, d = 2 * (x * y - w * z) * sy, e = (1 - 2 * (x * x + z * z)) * sy, f = 2 * (y * z + w * x) * sy, g = 2 * (x * z + w * y) * sz, h = 2 * (y * z - w * x) * sz, l = (1 - 2 * (x * x + y * y)) * sz;
  o[k] = a; o[k + 1] = b; o[k + 2] = c; o[k + 3] = 0; o[k + 4] = d; o[k + 5] = e; o[k + 6] = f; o[k + 7] = 0; o[k + 8] = g; o[k + 9] = h; o[k + 10] = l; o[k + 11] = 0;
  o[k + 12] = px - (a * bx + d * by + g * bz); o[k + 13] = py - (b * bx + e * by + h * bz); o[k + 14] = pz - (c * bx + f * by + l * bz); o[k + 15] = 1;
}
