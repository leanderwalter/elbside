// Baummodelle aus Code: Stamm und Äste als Röhren, Laub als Blattkarten mit nach außen gebogenen Normalen. Je Modell eine nahe und eine mittlere Fassung.
// Ecken-Attribute: position (Röhre: Punkt, Karte: Mittelpunkt), normal, uv, aOff (Ecke relativ zum Mittelpunkt), aDat (Ebene, Kamera-Ausrichtung 0..1, Flattern, Verschattung).
import * as THREE from 'three';
import { LAYER, rng } from './vegetation-textures.js';

const TAU = Math.PI * 2, GA = Math.PI * (3 - Math.sqrt(5)), cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { v = cl((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const norm = (v) => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export class Builder {
  constructor() { this.p = []; this.n = []; this.u = []; this.o = []; this.d = []; this.i = []; }
  get count() { return this.p.length / 3; }
  v(p, n, u, v, o, d) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.u.push(u, v); this.o.push(o[0], o[1], o[2]); this.d.push(d[0], d[1], d[2], d[3]); return this.p.length / 3 - 1; }
  /** Röhre durch Punkte [x,y,z,r]; vs = Meter je Texturhöhe */
  tube(pts, sides, layer, { vs = 1.6, ao = 1, ao0 = ao, us = 1, cap = false } = {}) {
    let prev = null, len = 0, ref = [1, 0, 0];
    for (let k = 0; k < pts.length; k++) {
      const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)], t = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), q = pts[k]; if (Math.abs(t[0]) > .9) ref = [0, 0, 1];
      const e = norm(cross(ref, t)), f = cross(t, e), ring = []; if (k) len += Math.hypot(q[0] - a[0], q[1] - a[1], q[2] - a[2]);
      for (let s = 0; s <= sides; s++) { const w = s / sides * TAU, c = Math.cos(w), z = Math.sin(w), n = [e[0] * c + f[0] * z, e[1] * c + f[1] * z, e[2] * c + f[2] * z]; ring.push(this.v([q[0] + n[0] * q[3], q[1] + n[1] * q[3], q[2] + n[2] * q[3]], n, s / sides * us, len / vs, [0, 0, 0], [layer, 0, 0, mix(ao0, ao, k / (pts.length - 1))])); }
      if (prev) for (let s = 0; s < sides; s++) this.i.push(prev[s], prev[s + 1], ring[s], prev[s + 1], ring[s + 1], ring[s]); prev = ring;
    }
    if (cap) { const q = pts[pts.length - 1], m = this.v([q[0], q[1] + q[3] * .3, q[2]], [0, 1, 0], .5, .5, [0, 0, 0], [layer, 0, 0, ao]); for (let s = 0; s < sides; s++) this.i.push(prev[s], prev[s + 1], m); }
  }
  /** Karte um c mit halben Kanten a (rechts) und b (oben). nrm(p) und ao(p) je Ecke. */
  card(c, a, b, layer, { bb = 0, wind = 1, ao = () => 1, nrm, flip = false, u0 = 0, u1 = 1, v0 = 0, v1 = 1 } = {}) {
    const k = []; for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const o = [a[0] * s + b[0] * t, a[1] * s + b[1] * t, a[2] * s + b[2] * t], p = [c[0] + o[0], c[1] + o[1], c[2] + o[2]]; k.push(this.v(c, nrm(p), (flip ? -s : s) < 0 ? u0 : u1, t < 0 ? v0 : v1, o, [layer, bb, wind, ao(p)])); }
    this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]);
  }
  append(b) { const o = this.count; for (const k of ['p', 'n', 'u', 'o', 'd']) for (const v of b[k]) this[k].push(v); for (const v of b.i) this.i.push(v + o); return o; }
  geometry() { const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('uv', f(this.u, 2)); g.setAttribute('aOff', f(this.o, 3)); g.setAttribute('aDat', f(this.d, 4)); g.setIndex(this.i); return g; }
}

/** Halbe Kanten einer Karte der Größe s, die nach n schaut, gedreht um roll */
function frame(n, s, roll, t = s) { const h = Math.abs(n[1]) > .95 ? [1, 0, 0] : [0, 1, 0], r = norm(cross(h, n)), u = cross(n, r), c = Math.cos(roll) / 2, z = Math.sin(roll) / 2; return [[(r[0] * c + u[0] * z) * s, (r[1] * c + u[1] * z) * s, (r[2] * c + u[2] * z) * s], [(u[0] * c - r[0] * z) * t, (u[1] * c - r[1] * z) * t, (u[2] * c - r[2] * z) * t]]; }

const ICO = (() => { const t = (1 + Math.sqrt(5)) / 2, v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(norm); return { v, f: [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1] }; })();
/** dunkler, blickdichter Kern in einem Ballen: man schaut nicht durch die Krone, Lücken wirken wie Schatten */
function kern(b, B, k, ao) {
  // Jede Fläche in ihrer eigenen Ebene abgebildet: keine Naht, keine Streifen, wenn der Kern aus der Nähe durch das Laub scheint
  const a = B[0] * 3 + B[2] * 5, c = Math.cos(a), s = Math.sin(a), V = ICO.v.map(([X, y, Z]) => { const x = X * c + Z * s, z = Z * c - X * s; return [[B[0] + x * B[3] * k, B[1] + y * B[4] * k, B[2] + z * B[3] * k], norm([x, y + .3, z])]; });
  for (let f = 0; f < ICO.f.length; f += 3) {
    const [P, Q, R] = [0, 1, 2].map((i) => V[ICO.f[f + i]]), d = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]], dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2], e = d(Q[0], P[0]), L = Math.hypot(...e), g = d(R[0], P[0]), t = dot(g, e) / L, h = Math.sqrt(Math.max(0, dot(g, g) - t * t)), o = b.count, W = f * 1.7, w = Math.cos(W), q = Math.sin(W);
    [[P, 0, 0], [Q, L, 0], [R, t, h]].forEach(([v, x, y]) => b.v(v[0], v[1], (x * w - y * q) / 3 + f * .37, (x * q + y * w) / 3 + f * .61, [0, 0, 0], [LAYER.hedge, 0, .3, ao(v[0]) * .88])); b.i.push(o, o + 1, o + 2);
  }
}
/** Laub auf Ballen verteilen. blobs: [x,y,z,rx,ry]; C: Kronenmitte [x,y,z,rx,ry] */
function foliage(b, r, blobs, C, { layer, size, per, bb, wind = 1, tilt = .9, inner = .3, low = .78, bright = 1, floor = .6, core = .47, detail = true }) {
  const ao = (p) => { const q = Math.hypot((p[0] - C[0]) / C[3], (p[1] - C[1]) / C[4], (p[2] - C[2]) / C[3]); return bright * mix(floor, 1, ss(.25, 1.02, q)) * mix(low, 1.04, ss(-1.05, .55, (p[1] - C[1]) / C[4])); };
  for (const B of blobs) {
    if (core && (detail || B === blobs[0])) kern(b, B, core, ao);
    const n = Math.max(3, Math.round(per * (B[3] * B[3] + 2 * B[3] * B[4]) / 3 / (size * size)));
    for (let i = 0; i < n; i++) {
      const y = 1 - 2 * (i + .5) / n, R = Math.sqrt(1 - y * y), a = i * GA + B[0] * 7 + B[2] * 3, d = [Math.cos(a) * R, y, Math.sin(a) * R], k = r() < inner ? .5 + r() * .25 : .8 + r() * .3, c = [B[0] + d[0] * B[3] * k, B[1] + d[1] * B[4] * k, B[2] + d[2] * B[3] * k];
      // tief in anderen Ballen versteckte Karten sparen
      if (blobs.some((o) => o !== B && Math.hypot((c[0] - o[0]) / o[3], (c[1] - o[1]) / o[4], (c[2] - o[2]) / o[3]) < .55) && r() < .8) continue;
      const nr = (p) => { const u = norm([(p[0] - B[0]) / B[3], (p[1] - B[1]) / B[4], (p[2] - B[2]) / B[3]]), w = norm([(p[0] - C[0]) / C[3], (p[1] - C[1]) / C[4] + .15, (p[2] - C[2]) / C[3]]); return norm([u[0] * .42 + w[0] * .58, u[1] * .42 + w[1] * .58 + .12, u[2] * .42 + w[2] * .58]); };
      const f = norm([d[0] + (r() - .5) * tilt * 2, d[1] * .8 + (r() - .5) * tilt * 2, d[2] + (r() - .5) * tilt * 2]), s = size * (.82 + r() * .4), [A, U] = frame(f, s, (r() - .5) * 1.3);
      b.card(c, A, U, layer, { bb, wind, ao, nrm: nr, flip: r() < .5 });
    }
  }
}
/** Stamm mit leichtem Schwung, Wurzelanlauf; gibt die Mittellinie zurück */
export function trunk(b, r, { h, r0, r1, bend = .03, sides = 7, seg = 6, layer = LAYER.bark, flare = 1.5, ao0 = .7, vs = 1.6, lean = 0, us = 2 }) {
  const A = r() * TAU, pts = []; for (let k = 0; k <= seg; k++) { const t = k / seg, w = Math.sin(t * Math.PI * 1.3) * bend * h + lean * h * t * t, y = k === 0 ? -.35 : t * h; pts.push([Math.cos(A) * w, y, Math.sin(A) * w, mix(r0, r1, Math.pow(t, .8)) * (k === 0 ? flare : 1)]); if (k === 0) pts.push([0, h * .035 + .12, 0, r0 * 1.06]); }
  b.tube(pts, sides, layer, { ao0, ao: 1, vs, us }); return (y) => { const t = cl(y / h), w = Math.sin(t * Math.PI * 1.3) * bend * h + lean * h * t * t; return [Math.cos(A) * w, y, Math.sin(A) * w, mix(r0, r1, Math.pow(t, .8))]; };
}
export function branch(b, from, to, r0, { sides = 4, seg = 2, layer = LAYER.bark, sag = .12, ao = .72 } = {}) { const pts = [], L = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]); for (let k = 0; k <= seg; k++) { const t = k / seg; pts.push([mix(from[0], to[0], t), mix(from[1], to[1], t) - Math.sin(t * Math.PI) * sag * L, mix(from[2], to[2], t), r0 * (1 - t * .72)]); } b.tube(pts, sides, layer, { ao, vs: 1.4 }); }

/** Laubkrone: ein Kern und Ballen ringsum. Gibt {blobs, C} zurück */
function crown(r, { H, y0, R, n, rb, top = .92, squash = .82, taper = .75, core = .62 }) {
  const cy = (H + y0) / 2, ry = (H - y0) / 2, C = [0, cy, 0, R, ry], out = [[0, cy + ry * .08, 0, R * core, ry * core]];
  for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, a = i * GA + r() * .7, k = Math.sqrt(1 - y * y) * mix(1, taper, cl(y)), s = rb * (.8 + r() * .45) * mix(1, .82, cl(y)); const q = [Math.cos(a) * k * (R - s * .8), cy + y * (ry - s * squash) * top, Math.sin(a) * k * (R - s * .8), s, s * squash]; out.push(q); }
  return { blobs: out, C };
}

/** Alle Modelle. h = natürliche Höhe, art = Index aus trees.bin, w = Häufigkeit, wald = Häufigkeit im Wald */
const decid = (o) => (b, r, lod) => {
  const { H, y0, R, n, rb, leaf, size, bark = LAYER.bark, r0, perN = 9.5, perM = 8.5, squash, taper, core, bend, bs = {}, bright, low, tr = .74, vs, inner } = o, k = crown(r, { H, y0, R, n, rb, squash, taper, core });
  const at = trunk(b, r, { h: H * tr, r0, r1: r0 * .28, bend: bend ?? .025, sides: lod ? 4 : 8, seg: lod ? 2 : 6, layer: bark, vs, us: lod ? 1 : 2 });
  if (!lod) k.blobs.slice(1).forEach((q, i) => { if (i % (n > 12 ? 2 : 1)) return; const y = mix(y0 * .72, H * tr * .92, cl((q[1] - y0) / (H - y0)) * .8), f = at(y); branch(b, f, [q[0] * .86, q[1] - q[4] * .1, q[2] * .86], Math.max(.05, f[3] * .5), { layer: bark === LAYER.birch ? LAYER.wood : bark, ...bs }); });
  else for (let i = 1; i < 4; i++) { const q = k.blobs[1 + (i * 3) % n], f = at(mix(y0 * .8, H * .5, i / 4)); branch(b, f, [q[0] * .8, q[1], q[2] * .8], f[3] * .45, { sides: 3, seg: 1, layer: bark }); }
  foliage(b, r, k.blobs, k.C, lod ? { layer: leaf, size: size * 1.65, per: perM * 1.15, bb: 1, wind: .6, inner: .05, bright, low, detail: false } : { layer: leaf, size: size * 1.3, per: perN * 1.75, bb: .72, tilt: .7, bright, low, inner });
};
function spruce(o) { return (b, r, lod) => {
  const { H, y0, R } = o; b.tube([[0, -.3, 0, .3], [0, .4, 0, .2], [0, H * .9, 0, .04]], lod ? 4 : 6, LAYER.bark, { ao0: .6, ao: .5 });
  // dunkler Kern, damit man nicht durch den Baum schaut
  b.tube([[0, y0 + .3, 0, R * .5], [0, H * .45, 0, R * .33], [0, H * .9, 0, .12]], lod ? 5 : 7, LAYER.hedge, { ao0: .3, ao: .45, vs: 2, us: 3 });
  const tiers = lod ? 8 : 16; for (let i = 0; i < tiers; i++) { const t = i / (tiers - 1), y = mix(y0, H * .95, Math.pow(t, .92)), L = R * Math.pow(1 - t, .82) + .28, m = Math.max(3, Math.round((lod ? 5 : 9) * (1 - t * .6))), wd = L * (lod ? 1.2 : .9) + .2;
    for (let j = 0; j < m; j++) { const a = j / m * TAU + i * 1.9 + r() * .3, l = L * (.88 + r() * .24), dr = .42 + (1 - t) * .22 + r() * .12, o0 = [Math.cos(a), 0, Math.sin(a)], dir = norm([o0[0], -dr, o0[2]]), side = [-o0[2], 0, o0[0]], up = norm(cross(side, dir)), c = [o0[0] * l * .52, y - dr * l * .4, o0[2] * l * .52];
      const nr = (p) => norm([p[0] / R * 1.1, .42, p[2] / R * 1.1]), ao = (p) => mix(.45, 1.04, ss(.12, .92, Math.hypot(p[0], p[2]) / (L + .1))) * mix(.72, 1.05, t);
      for (const s of lod ? [0] : [-1, 1]) { const tl = s * .5, A = [side[0] * Math.cos(tl) + up[0] * Math.sin(tl), side[1] * Math.cos(tl) + up[1] * Math.sin(tl), side[2] * Math.cos(tl) + up[2] * Math.sin(tl)]; b.card(c, A.map((v) => v * wd / 2), dir.map((v) => -v * l * .56), LAYER.spruce, { bb: 0, wind: .5, ao, nrm: nr }); } } }
  b.card([0, H * .95, 0], [.32, 0, 0], [0, .5, 0], LAYER.spruce, { bb: 1, wind: .4, nrm: () => [0, 1, 0], v0: 1, v1: 0 });
}; }
function pine(o) { return (b, r, lod) => {
  const { H, y0, R, n, lean = .02 } = o, at = trunk(b, r, { h: H * .93, r0: o.r0, r1: .07, bend: .018, lean, sides: lod ? 4 : 8, seg: lod ? 3 : 7, layer: LAYER.pine, ao0: .62, vs: 2.2, flare: 1.35 }), blobs = [], C = [...at((H + y0) / 2).slice(0, 3), R, (H - y0) / 2 + .3];
  for (let i = 0; i < n; i++) { const t = (i + .5) / n, y = mix(y0 + .5, H - .6, t), a = i * GA + r() * .8, f = at(Math.min(y, H * .9)), d = R * (1 - Math.pow(t, 2.2) * .8) * (.5 + r() * .36), s = R * (.42 + r() * .18) * (1 - t * .2), q = [f[0] + Math.cos(a) * d, y + d * .12, f[2] + Math.sin(a) * d, s, s * .58]; blobs.push(q); if (!lod) branch(b, at(Math.max(y0 * .9, y - d * .3)), [q[0], q[1] - .1, q[2]], .075 + .05 * (1 - t), { layer: LAYER.pine, sag: .06, seg: 2, sides: 4 }); }
  blobs.push([...at(H * .92).slice(0, 3), R * .34, R * .3]);
  if (!lod) for (let i = 0; i < 6; i++) { const y = mix(H * .3, y0, r()), a = r() * TAU, f = at(y), l = .5 + r() * 1.1; branch(b, f, [f[0] + Math.cos(a) * l, y + .12 - r() * .3, f[2] + Math.sin(a) * l], .035, { layer: LAYER.wood, seg: 1, sides: 3 }); }
  foliage(b, r, blobs, C, { layer: LAYER.needle, detail: !lod, size: lod ? 2.3 : 1.7, per: lod ? 5 : 15, bb: lod ? 1 : .72, wind: .6, tilt: .7, inner: .15, low: .7, floor: .6, core: .6 });
}; }
function weeping(o) { return (b, r, lod) => {
  const { H, R } = o, y0 = H * .5, at = trunk(b, r, { h: H * .5, r0: .52, r1: .3, bend: .05, sides: lod ? 4 : 8, seg: lod ? 2 : 4, us: 3 }), k = crown(r, { H, y0: H * .44, R: R * .96, n: 13, rb: R * .37, squash: .72 });
  if (!lod) k.blobs.slice(1).forEach((q, i) => { if (i % 2 === 0) branch(b, at(H * (.36 + .1 * r())), [q[0] * .9, q[1], q[2] * .9], .2, { sag: -.12, seg: 3, sides: 5 }); });
  foliage(b, r, k.blobs, k.C, { layer: LAYER.small, detail: !lod, size: lod ? 2.7 : 1.9, per: lod ? 4.4 : 12, bb: lod ? 1 : .72, bright: 1.03, low: .7, inner: .15 });
  // hängende Vorhänge ringsum in zwei Ringen
  const m = lod ? 17 : 64; for (let i = 0; i < m; i++) { const a = i * GA * 1.5 + r() * .3, q = i % 3 === 0 ? .52 : .84, rr = R * q * (.88 + r() * .2), top = mix(H * .95, H * .76, q) * (.92 + r() * .1), l = Math.min(top - .35, H * (.42 + r() * .32)), w = R * (lod ? .72 : .36), t = a + (r() - .5) * 1.1, c = [Math.cos(a) * rr, top - l / 2, Math.sin(a) * rr];
    b.card(c, [-Math.sin(t) * w / 2, 0, Math.cos(t) * w / 2], [Math.cos(a) * -.12 * l * .5, l / 2, Math.sin(a) * -.12 * l * .5], LAYER.willow, { bb: 0, wind: 1.6, ao: (p) => mix(.6, 1, ss(.3, .95, Math.hypot(p[0], p[2]) / R)) * mix(.78, 1.05, ss(0, H * .8, p[1])), nrm: (p) => norm([p[0], R * .45, p[2]]), flip: r() < .5 }); }
}; }
function pollard(o) { return (b, r, lod) => { // Kopfweide: dicker kurzer Stamm, knorriger Kopf, Rutenschopf
  const { H, h0, R } = o; b.tube([[0, -.35, 0, .72], [.03, .25, 0, .5], [.08, h0 * .55, .03, .43], [.04, h0 * .86, 0, .55], [.02, h0, 0, .66], [0, h0 + .32, 0, .34]], lod ? 5 : 9, LAYER.bark, { ao0: .65, ao: .75, vs: 1.8, us: 3, cap: true });
  const m = lod ? 7 : 22, q = H - h0, C = [0, h0 + q * .42, 0, R, q * .62], k = crown(r, { H, y0: h0 - .3, R: R * .94, n: 8, rb: R * .44, squash: .8, core: .66 }); for (let i = 0; i < m; i++) { const t = (i + .5) / m, el = Math.asin(mix(1, .42, t)), a = i * GA + r() * .3, l = q * (.84 + r() * .26) * mix(1, .8, t), d = norm([Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)]), w = l * (lod ? .7 : .42), s = norm(cross(d, [Math.sin(a * 3 + i), .3, Math.cos(a * 3 + i)])), c = [d[0] * (l * .5 + .25), h0 + .15 + d[1] * l * .5, d[2] * (l * .5 + .25)];
    if (!lod && i % 3 === 0) branch(b, [d[0] * .3, h0, d[2] * .3], [d[0] * l * .6, h0 + d[1] * l * .6, d[2] * l * .6], .06, { layer: LAYER.wood, seg: 1, sides: 3 });
    b.card(c, s.map((v) => v * w / 2), d.map((v) => -v * l / 2), LAYER.willow, { bb: 0, wind: 1.2, ao: (p) => mix(.6, 1.05, ss(.15, .95, Math.hypot(p[0] / R, (p[1] - h0) / q, p[2] / R))), nrm: (p) => norm([p[0] / R, (p[1] - h0) / q + .3, p[2] / R]) }); }
  foliage(b, r, k.blobs, C, { layer: LAYER.small, detail: !lod, size: lod ? 2 : 1.35, per: lod ? 4.6 : 11, bb: lod ? 1 : .72, bright: 1.06, core: .42 });
}; }
function bush(o) { return (b, r, lod) => { const { H, R, leaf, n, size } = o, k = crown(r, { H, y0: -.15, R, n, rb: R * .42, squash: .85, core: .7 }); if (!lod) for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + r(), q = R * .5; branch(b, [Math.cos(a) * .12, -.1, Math.sin(a) * .12], [Math.cos(a) * q, H * .6, Math.sin(a) * q], .045, { layer: LAYER.wood, seg: 1, sides: 3 }); } foliage(b, r, k.blobs, k.C, { layer: leaf, detail: !lod, size: lod ? size * 1.5 : size * 1.1, per: lod ? 4.4 : 13, bb: lod ? 1 : .72, low: .6, inner: .15 }); }; }

export const MODELS = [
  { id: 'linde', art: 0, h: 9, w: 1, wald: .5, col: .24, make: decid({ H: 9, y0: 2.3, R: 3.3, n: 11, rb: 1.5, leaf: LAYER.linden, size: 1.35, r0: .24 }) },
  { id: 'ahorn', art: 0, h: 14, w: 1, wald: .8, col: .32, make: decid({ H: 14, y0: 3.2, R: 5, n: 14, rb: 2.05, leaf: LAYER.linden, size: 1.85, r0: .36 }) },
  { id: 'eiche', art: 0, h: 20, w: 1, wald: 1, col: .48, make: decid({ H: 20, y0: 4.4, R: 7.6, n: 16, rb: 3, leaf: LAYER.lobed, size: 2.5, r0: .56, squash: .7, bend: .03, bright: .98 }) },
  { id: 'birke', art: 1, h: 12, w: 1, wald: .8, col: .17, make: decid({ H: 12, y0: 2.8, R: 2.5, n: 13, rb: 1.15, leaf: LAYER.small, size: 1.2, r0: .17, bark: LAYER.birch, squash: 1, taper: .55, bright: 1.08, low: .75, tr: .9, perN: 7, vs: 2.2, inner: .15 }) },
  { id: 'esche', art: 1, h: 17, w: 1, wald: .9, col: .33, make: decid({ H: 17, y0: 4.2, R: 4.2, n: 15, rb: 1.85, leaf: LAYER.small, size: 1.8, r0: .35, squash: .95, taper: .65 }) },
  { id: 'buche', art: 1, h: 24, w: 1, wald: 1, col: .45, make: decid({ H: 24, y0: 5.6, R: 6, n: 17, rb: 2.6, leaf: LAYER.linden, size: 2.4, r0: .5, squash: .95, taper: .68, bark: LAYER.wood }) },
  { id: 'fichte', art: 2, h: 13, w: 1, wald: .35, col: .22, make: spruce({ H: 13, y0: 1.1, R: 2.7 }) },
  { id: 'kiefer', art: 2, h: 15, w: .9, wald: 1, col: .24, make: pine({ H: 15, y0: 7.2, R: 3.2, n: 13, r0: .24 }) },
  { id: 'kiefer2', art: 2, h: 22, w: .8, wald: 1.4, col: .3, make: pine({ H: 22, y0: 12.6, R: 3.9, n: 15, r0: .31, lean: .012 }) },
  { id: 'saeulenpappel', art: 3, h: 27, w: 1, wald: .6, col: .42, make: decid({ H: 27, y0: 2, R: 2.5, n: 22, rb: 1.42, leaf: LAYER.small, size: 1.8, r0: .46, squash: 1.7, taper: .5, core: .7, tr: .9, bs: { sag: .2 } }) },
  { id: 'schwarzpappel', art: 3, h: 26, w: 1, wald: 1, col: .55, make: decid({ H: 26, y0: 5.4, R: 7, n: 17, rb: 2.8, leaf: LAYER.small, size: 2.4, r0: .58, squash: .9, taper: .85, bend: .04 }) },
  { id: 'trauerweide', art: 4, h: 11, w: 1, wald: .5, col: .48, make: weeping({ H: 11, R: 5.2 }) },
  { id: 'kopfweide', art: 4, h: 6.5, w: 1.2, wald: 1.2, col: .5, make: pollard({ H: 6.5, h0: 2.5, R: 3.1 }) },
  { id: 'silberweide', art: 4, h: 18, w: 1, wald: 1.2, col: .5, make: decid({ H: 18, y0: 3.4, R: 6.4, n: 17, rb: 2.5, leaf: LAYER.small, size: 2.3, r0: .52, squash: .85, taper: .9, bend: .05, bright: 1.12 }) },
  { id: 'holunder', art: 5, h: 3.2, w: 1, wald: 1, col: 0, make: bush({ H: 3.2, R: 1.75, leaf: LAYER.elder, n: 8, size: 1.05 }) },
  { id: 'hasel', art: 5, h: 2.2, w: 1.3, wald: 1, col: 0, make: bush({ H: 2.2, R: 1.4, leaf: LAYER.linden, n: 7, size: .95 }) },
  { id: 'apfel', art: 6, h: 4.8, w: 1.2, wald: 1, col: .15, make: decid({ H: 4.8, y0: 1.35, R: 2.3, n: 9, rb: .98, leaf: LAYER.fruit, size: 1.05, r0: .15, bend: .05 }) },
  { id: 'kirsche', art: 6, h: 6.4, w: .8, wald: 1, col: .18, make: decid({ H: 6.4, y0: 1.7, R: 2.6, n: 10, rb: 1.12, leaf: LAYER.cherry, size: 1.2, r0: .18 }) },
];

/** Baut Modell m: {geo (nah + mittel in einem Puffer), near:[start,n], mid:[start,n], R, H} */
export function buildModel(m, seed) {
  const near = new Builder(), mid = new Builder(); m.make(near, rng(seed), 0); m.make(mid, rng(seed), 1);
  let R = 0, H = 0; const ext = (b) => { for (let i = 0; i < b.count; i++) { const x = b.p[i * 3] + b.o[i * 3], y = b.p[i * 3 + 1] + b.o[i * 3 + 1], z = b.p[i * 3 + 2] + b.o[i * 3 + 2]; R = Math.max(R, Math.hypot(x, z)); H = Math.max(H, y); } }; ext(near);
  // die mittlere Fassung hängt hinten am nahen Puffer: sie wirft (billig) den Schatten
  const nNear = near.i.length, tris = [nNear / 3, mid.i.length / 3]; near.append(mid);
  return { ...m, R, H, near: near.geometry(), mid: mid.geometry(), range: [0, nNear], shadowRange: [nNear, mid.i.length], tris };
}
