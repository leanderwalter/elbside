// Bäume im Winter: Laubbäume ohne Laub. Aus dem Stamm wachsen Äste bis an den Umriss der Sommerkrone, daran Zweige, daran Karten mit gemaltem Reisig (vegetation-winter-malen.js).
// Gleiche Maße wie die Sommermodelle, deshalb steht im Winter jeder Baum am selben Platz und ist genauso hoch. Nadelbäume behalten ihr Modell, nur die Bilder sind verschneit.
import { buildModel, trunk, branch } from './vegetation-models.js';
import { LAYER } from './vegetation-textures.js';

const { sin, cos, PI, sqrt, max, min, hypot, abs } = Math, TAU = PI * 2, GA = PI * (3 - sqrt(5)), mix = (a, b, t) => a + (b - a) * t;
const norm = (v) => { const l = hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], plus = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

/** Zweigkarte: Ansatz bei p, wächst in Richtung d. n Karten gekreuzt */
function reisig(b, r, p, d, s, layer, { n = 2, wind = .5, ao = 1, breit = 1 } = {}) {
  d = norm(d); const c = plus(p, d, s * .46), a0 = r() * PI, h = abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0], q = norm(cross(h, d)), w = cross(d, q);
  for (let i = 0; i < n; i++) { const a = a0 + i * PI / n, u = [0, 1, 2].map((k) => (q[k] * cos(a) + w[k] * sin(a)) * s * .5 * breit), f = norm([d[0], .28 + max(0, d[1]) * .3, d[2]]); b.card(c, u, [d[0] * s * .5, d[1] * s * .5, d[2] * s * .5], layer, { bb: 0, wind, ao: () => ao, nrm: () => f, flip: r() < .5 }); }
}
/** Kahler Laubbaum. H Höhe, y0 Kronenansatz, R Radius, n Äste, m Zweige je Ast, steil 0..1, taper: oben schmaler */
const kahl = (o) => (b, r, lod) => {
  const { H, y0, R, n = 12, m = 4, r0, leaf, size, bark = LAYER.bark, steil = .4, taper = .8, tr = .8, bend = .03, vs, sag = .12 } = o, holz = bark === LAYER.birch ? LAYER.wood : bark, cy = (H + y0) / 2, ry = (H - y0) / 2;
  const at = trunk(b, r, { h: H * tr, r0, r1: r0 * .2, bend, sides: lod ? 4 : 8, seg: lod ? 3 : 7, layer: bark, vs, us: lod ? 1 : 2 }), N = lod ? Math.ceil(n * .7) : n;
  const rad = (h) => { const u = min(.98, max(-.96, (h - cy) / ry)); return R * sqrt(1 - u * u) * mix(1, taper, max(0, u)); };
  for (let i = 0; i < N; i++) {
    const t = (i + .5) / N, y = mix(y0 * .8, H * tr * .93, t ** .85), f = at(y), a = i * GA + (r() - .5) * .5, ty = min(H * .93, y + (H - y) * mix(.24, .74, t) + steil * ry * .55 * (1 - t) + (r() - .5) * ry * .12), q = rad(ty) * (.8 + r() * .16), tip = [f[0] + cos(a) * q, ty, f[2] + sin(a) * q], L = hypot(tip[0] - f[0], tip[1] - f[1], tip[2] - f[2]), w = max(.035, min(f[3] * .62, r0 * .42));
    branch(b, f, tip, w, { sides: lod ? 3 : 5, seg: lod ? 1 : 3, layer: holz, sag, ao: .8 });
    const dir = norm([tip[0] - f[0], tip[1] - f[1], tip[2] - f[2]]), P = (k) => { const v = [0, 1, 2].map((j) => mix(f[j], tip[j], k)); v[1] -= sin(k * PI) * sag * L; return v; };
    reisig(b, r, P(.93), plus(dir, [0, .35, 0]), size * (lod ? 1.25 : 1.05), leaf, { n: lod ? 1 : 2 }); if (lod) { reisig(b, r, P(.55), plus(dir, [sin(a) * .8, .5, -cos(a) * .8]), size * 1.3, leaf, { n: 1, ao: .9 }); reisig(b, r, P(.68), plus(dir, [-sin(a) * .8, .4, cos(a) * .8]), size * 1.3, leaf, { n: 1, ao: .9 }); continue; }
    for (let k = 0; k < m; k++) { const u = mix(.3, .86, (k + .5) / m), v = P(u), s = k % 2 ? 1 : -1, l = L * mix(.5, .26, u) * (.8 + r() * .4), d = norm([dir[0] + -sin(a) * s * (.75 + r() * .3), dir[1] + .28 + r() * .3, dir[2] + cos(a) * s * (.75 + r() * .3)]), e = plus(v, d, l); branch(b, v, e, max(.02, w * (1 - u * .72) * .55), { sides: 3, seg: 1, layer: holz, sag: 0, ao: .85 }); reisig(b, r, plus(v, d, l * .86), d, size * (.8 + r() * .35), leaf, { n: 2 }); reisig(b, r, plus(v, d, l * .45), plus(d, [dir[0] * .6, .5, dir[2] * .6]), size * .72, leaf, { n: 1, ao: .9 }); }
  }
  // Wipfel
  const g = at(H * tr * .97); for (let i = 0; i < (lod ? 2 : 4); i++) reisig(b, r, [g[0], g[1] - (i > 1 ? H * .05 : 0), g[2]], [(r() - .5) * .7, 1, (r() - .5) * .7], (H - g[1]) * (lod ? 1.15 : 1.05), leaf, { n: lod ? 1 : 2 });
};
/** Trauerweide: goldene Ruten hängen rundum */
const trauer = ({ H, R }) => (b, r, lod) => {
  const at = trunk(b, r, { h: H * .55, r0: .52, r1: .26, bend: .05, sides: lod ? 4 : 8, seg: lod ? 2 : 5, us: 3 }), n = lod ? 7 : 13;
  for (let i = 0; i < n; i++) {
    const t = (i + .5) / n, a = i * GA + r() * .4, q = R * mix(.86, .4, t) * (.9 + r() * .15), f = at(H * mix(.3, .53, t)), tip = [cos(a) * q, H * mix(.76, .97, t), sin(a) * q]; branch(b, f, tip, .2 * (1 - t * .4), { sides: lod ? 3 : 5, seg: lod ? 2 : 4, sag: -.16, ao: .8 });
    for (let k = 0; k < (lod ? 2 : 5); k++) { const u = mix(.42, 1, (k + .6) / (lod ? 2 : 5)), px = mix(f[0], tip[0], u) + (r() - .5) * R * .22, pz = mix(f[2], tip[2], u) + (r() - .5) * R * .22, py = mix(f[1], tip[1], u) + sin(u * PI) * .16 * hypot(q, tip[1] - f[1]), l = min(py - .5, H * (.4 + r() * .34)), w = R * (lod ? .62 : .4), z = a + (r() - .5) * 2, d = norm([px, R * .5, pz]); b.card([px * 1.05, py - l / 2, pz * 1.05], [-sin(z) * w / 2, 0, cos(z) * w / 2], [cos(a) * -.1 * l * .5, l / 2, sin(a) * -.1 * l * .5], LAYER.willow, { bb: 0, wind: 1.3, ao: (p) => mix(.8, 1.08, min(1, hypot(p[0], p[2]) / R)), nrm: () => d, flip: r() < .5 }); }
  }
};
/** Kopfweide: knorriger Kopf mit Rutenschopf, oben drauf eine Schneemütze */
const kopf = ({ H, h0, R }) => (b, r, lod) => {
  b.tube([[0, -.35, 0, .72], [.03, .25, 0, .5], [.08, h0 * .55, .03, .43], [.04, h0 * .86, 0, .55], [.02, h0, 0, .66], [0, h0 + .32, 0, .34]], lod ? 5 : 9, LAYER.bark, { ao0: .7, ao: .85, vs: 1.8, us: 3, cap: true }); const m = lod ? 9 : 24, q = H - h0;
  for (let i = 0; i < m; i++) { const t = (i + .5) / m, el = Math.asin(mix(1, .5, t)), a = i * GA + r() * .3, l = q * (.8 + r() * .25) * mix(1, .84, t), d = norm([cos(a) * cos(el), sin(el), sin(a) * cos(el)]), p = [d[0] * .35, h0 + .1, d[2] * .35], w = l * (lod ? .5 : .3), s = norm(cross(d, [sin(a * 3 + i), .3, cos(a * 3 + i)])), c = plus(p, d, l * .5), n = norm([d[0], .4, d[2]]); if (!lod && i % 2 === 0) branch(b, p, plus(p, d, l * .75), .045, { layer: LAYER.wood, seg: 1, sides: 3, sag: 0 }); b.card(c, s.map((v) => v * w / 2), d.map((v) => -v * l / 2), LAYER.willow, { bb: 0, wind: .9, nrm: () => n }); }
};
const strauch = ({ H, R, leaf }) => (b, r, lod) => { const n = lod ? 4 : 9; for (let i = 0; i < n; i++) { const a = i * GA, q = R * .55 * sqrt((i + .5) / n), d = norm([cos(a) * .42, 1, sin(a) * .42]), s = H * (.82 + r() * .22); if (!lod) branch(b, [cos(a) * .1, -.1, sin(a) * .1], [cos(a) * q, H * .5, sin(a) * q], .04, { layer: LAYER.wood, seg: 1, sides: 3 }); reisig(b, r, [cos(a) * q * .7, -.08, sin(a) * q * .7], d, s * (lod ? 1.1 : 1), leaf, { n: lod ? 2 : 3, breit: 1.15 }); } };

const KAHL = {
  linde: kahl({ H: 9, y0: 2.3, R: 3.3, n: 13, m: 4, r0: .24, leaf: LAYER.linden, size: 1.7, steil: .5 }), ahorn: kahl({ H: 14, y0: 3.2, R: 5, n: 15, m: 4, r0: .36, leaf: LAYER.linden, size: 2.4, steil: .5 }), eiche: kahl({ H: 20, y0: 4.4, R: 7.6, n: 15, m: 5, r0: .56, leaf: LAYER.lobed, size: 3.3, steil: .12, taper: .95, sag: .07 }),
  birke: kahl({ H: 12, y0: 2.8, R: 2.5, n: 16, m: 3, r0: .17, leaf: LAYER.small, size: 1.6, bark: LAYER.birch, steil: .85, taper: .6, tr: .92, vs: 2.2, sag: -.06 }), esche: kahl({ H: 17, y0: 4.2, R: 4.2, n: 14, m: 4, r0: .35, leaf: LAYER.small, size: 2.5, steil: .7, taper: .7 }), buche: kahl({ H: 24, y0: 5.6, R: 6, n: 17, m: 4, r0: .5, leaf: LAYER.linden, size: 3.3, steil: .6, taper: .7, bark: LAYER.wood }),
  saeulenpappel: kahl({ H: 27, y0: 2, R: 2.5, n: 26, m: 2, r0: .46, leaf: LAYER.small, size: 3, steil: 1, taper: .6, tr: .93, sag: .05 }), schwarzpappel: kahl({ H: 26, y0: 5.4, R: 7, n: 16, m: 4, r0: .58, leaf: LAYER.small, size: 3.5, steil: .55, taper: .85, bend: .04 }), silberweide: kahl({ H: 18, y0: 3.4, R: 6.4, n: 15, m: 5, r0: .52, leaf: LAYER.small, size: 2.9, steil: .4, taper: .9, bend: .05 }),
  trauerweide: trauer({ H: 11, R: 5.2 }), kopfweide: kopf({ H: 6.5, h0: 2.5, R: 3.1 }), holunder: strauch({ H: 3.2, R: 1.75, leaf: LAYER.elder }), hasel: strauch({ H: 2.2, R: 1.4, leaf: LAYER.linden }),
  apfel: kahl({ H: 4.8, y0: 1.35, R: 2.3, n: 9, m: 3, r0: .15, leaf: LAYER.fruit, size: 1.3, steil: .2, taper: .95, bend: .05, sag: .06 }), kirsche: kahl({ H: 6.4, y0: 1.7, R: 2.6, n: 10, m: 3, r0: .18, leaf: LAYER.cherry, size: 1.5, steil: .5 }),
};
/** Modell m im Winterkleid, sonst wie buildModel */
export const winterModell = (m, seed) => buildModel({ ...m, make: KAHL[m.id] ?? m.make }, seed);
