// Außenanlagen der Schule: Hofmöbel. Vorlagen aus der Werkbank der Stadtmöbel (furniture-kit): ein Material, ein Atlas, sinken in der Ferne von selbst ein.
// dinge(b, setz): setz(kit|Vorlage, x, z, r, weit, o) stellt eine Vorlage auf den Boden, Körper und Aktionen legt b an.
import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';
import { Kit } from '../../world/furniture-kit.js';
import { vorlage } from '../../world/furniture-models.js';
import { BAENKE, PARKBAENKE, LATERNEN, KOERBE, FINDLINGE, STAENDER, UNTERSTAENDE, HARLEKIN } from './hof-park-plan.js';

const PI = Math.PI, ZINK = { c: '#a9b0b2', r: .45, m: .65 }, SCHWARZ = { c: '#26292b', r: .5, m: .4 }, DUNKEL = { c: '#4a382b', sw: 'wood', r: .8 }, BRONZE = { c: '#4c3c27', r: .36, m: .82 }, BETON = { c: '#a8a49b', sw: 'stone', r: .95 };
/** Punkt u rechts, v hinten von (x, z) bei Drehung r */
export const um = (x, z, r, u, v) => [x + u * Math.cos(r) + v * Math.sin(r), z - u * Math.sin(r) + v * Math.cos(r)];
const bau = (seed, f) => { const k = new Kit(seed); f(k); return k.done(); };

/** dunkle Holzbank ohne Lehne auf Betonfüßen */
const hofbank = () => bau(3, (k) => { for (const s of [-1, 1]) { k.box(.12, .4, .42, { x: s * .68, ...BETON, taper: .86 }); k.box(.05, .04, .44, { x: s * .68, y: .4, ...SCHWARZ }); } for (let i = 0; i < 4; i++) k.box(1.9, .045, .1, { y: .43, z: -.17 + i * .113, ...DUNKEL, c: ['#4a382b', '#524032', '#43332a', '#4d3a2e'][i] }); });
/** verzinkter Mast, sechseckiger Laternenkopf mit Haube */
const laterne = () => bau(5, (k) => {
  k.lathe([[.13, -.1], [.13, .06], [.1, .1], [.085, .62], [.1, .66], [.06, .74], [.048, 2.98], [.075, 3.02], [.075, 3.06], [.04, 3.1]], 10, ZINK); k.cyl(.07, .1, .05, 6, { y: 3.1, ...ZINK }); k.cyl(.115, .2, .42, 6, { y: 3.15, c: '#fff3d8', r: .3, g: .8, open: true });
  for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI, c = Math.sin(a), s = Math.cos(a); k.tube([[c * .118, 3.14, s * .118], [c * .205, 3.58, s * .205]], .009, 3, ZINK); } k.cyl(.25, .25, .025, 6, { y: 3.57, ...ZINK }); k.cyl(.24, .06, .17, 6, { y: 3.595, ...ZINK }); k.cyl(.05, .05, .05, 6, { y: 3.765, ...ZINK }); k.ball(.035, 6, 4, { y: 3.85, ...ZINK });
});
/** schlichter Mast mit flachem Kopf nach −z */
const mast = () => bau(6, (k) => { k.cyl(.07, .045, 4.6, 8, { ...ZINK, y: -.1 }); k.box(.05, .05, .5, { y: 4.42, z: -.24, ...ZINK }); k.box(.24, .07, .5, { y: 4.42, z: -.56, ...SCHWARZ }); k.box(.18, .012, .4, { y: 4.412, z: -.56, c: '#ffe9c8', g: .9, r: .3, mid: 1 }); });
const korb = () => bau(7, (k) => { const B = { c: '#2b5da8', r: .45, m: .1 }; k.cyl(.035, .035, 1.15, 6, { ...SCHWARZ, y: -.1 }); k.cyl(.17, .2, .5, 12, { y: .42, z: -.2, ...B }); k.cyl(.215, .215, .04, 12, { y: .92, z: -.2, ...B, c: '#234c8c' }); k.cyl(.165, .165, .01, 12, { y: .955, z: -.2, c: '#14171a', r: .9 }); k.box(.05, .3, .05, { y: .52, z: -.03, ...SCHWARZ }); });
/** Feld des Fahrradständers, 1 m: unten Schiene, je Rad ein schräger Bügel */
const staender = () => bau(8, (k) => { const S = { c: '#8b9295', r: .45, m: .6 }; for (const [y, z] of [[.05, -.3], [.05, .12], [.42, -.34]]) k.tube([[-.5, y, z], [.5, y, z]], .017, 4, S); for (const x of [-.25, .25]) for (const q of [-.035, .035]) k.tube([[x + q, .05, .12], [x + q, .3, -.05], [x + q, .56, -.3], [x + q, .5, -.4], [x + q, .05, -.3]], .009, 3, S); k.box(.05, .1, .5, { x: -.5, z: -.09, ...SCHWARZ }); });
const stein = (s) => bau(20 + s, (k) => { k.lump(.5, { y: .2, sy: .78, sx: 1.15, det: 2, noise: .1, c: ['#a39a8a', '#8f8d88', '#b09a7c', '#97877a'][s], sw: 'stone', r: .95 }); });
/** Pausenunterstand 3,4 × 1,7 m: Stahlrahmen, schräge Lamellen als Dach, zwei Bildtafeln hinter schwarzem Gitter (die Bilder malt hof-park-bilder.js), Sitzkasten */
const unterstand = () => bau(9, (k) => {
  const S = { c: '#1f2b33', r: .55, m: .4 }; for (const x of [-1.7, 1.7]) for (const z of [-.8, .8]) k.box(.09, 2.75, .09, { x, z, y: -.2, ...S }); for (const z of [-.8, .8]) k.box(3.5, .12, .09, { z, y: 2.52, ...S }); for (const x of [-1.7, 1.7]) k.box(.09, .12, 1.6, { x, y: 2.52, ...S });
  for (let i = 0; i < 13; i++) k.box(.03, .16, 1.68, { x: -1.56 + i * .26, y: 2.56, rz: -.5, ...S, c: '#33434d' });
  for (const s of [-1, 1]) { const x = s * 1.7; k.box(.05, 2.24, 1.5, { x, y: .2, c: '#e9e7e0', r: .8 }); for (const q of [-1, 1]) { for (let i = 0; i <= 6; i++) k.box(.012, 2.26, .014, { x: x + q * .05, z: -.72 + i * .24, y: .2, ...S }); for (let i = 0; i <= 9; i++) k.box(.012, .014, 1.5, { x: x + q * .05, y: .21 + i * .248, ...S }); } }
  k.box(2.1, .42, .5, { z: .5, x: .1, ...S }); for (let i = 0; i < 4; i++) k.box(2.16, .035, .115, { x: .1, y: .42, z: .31 + i * .127, ...DUNKEL, c: '#6b4c34' });
});
/** weiches Glied: Rohr mit wechselndem Halbmesser durch Stützpunkte [x, y, z, r], an beiden Enden gerundet */
function glied(k, P, o, n = 7) {
  const Q = [], m = 3, C = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3); for (let i = 0; i + 1 < P.length; i++) for (let j = 0; j < m; j++) Q.push([0, 1, 2, 3].map((e) => C(P[Math.max(0, i - 1)][e], P[i][e], P[i + 1][e], P[Math.min(P.length - 1, i + 2)][e], j / m))); Q.push(P.at(-1));
  const pos = [], nor = [], ix = [], T = new Vector3(), A = new Vector3(), B = new Vector3(), H = new Vector3(.3, .1, 1).normalize(); Q.forEach((q, i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(Q.length - 1, i + 1)]; T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); A.crossVectors(H, T).normalize(); B.crossVectors(T, A); for (let j = 0; j <= n; j++) { const w = j / n * 2 * PI, c = Math.cos(w), s = Math.sin(w), v = [0, 1, 2].map((e) => A.getComponent(e) * c + B.getComponent(e) * s); pos.push(q[0] + v[0] * q[3], q[1] + v[1] * q[3], q[2] + v[2] * q[3]); nor.push(...v); if (i && j < n) { const e = i * (n + 1) + j, f = e - n - 1; ix.push(f, f + 1, e, e, f + 1, e + 1); } } });
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new Float32BufferAttribute(nor, 3)); g.setIndex(ix); k.geo(g, { dim: [1, 1], ...o }); for (const q of [P[0], P.at(-1)]) k.ball(q[3] * .99, n, 5, { x: q[0], y: q[1], z: q[2], ...o });
}
/** Harlekin aus Bronze, knapp lebensgroß: Spielbein auf der Kugel, Hut mit drei Zipfeln, eine Hand am Ohr, Rautenkragen. Schaut nach −z */
const harlekin = () => bau(11, (k) => {
  const o = BRONZE, d = { ...o, c: '#35291b' }, h = { ...o, c: '#7d6138', r: .3 }, G = (P, e = o) => glied(k, P, e);
  k.box(.86, .42, .86, { y: -.12, ...BETON, taper: .93 }); k.box(.7, .06, .7, { y: .3, ...d }); k.box(.34, .13, .012, { y: .1, z: -.425, rx: -.03, c: '#8a6d42', r: .4, m: .8 });
  k.ball(.16, 14, 10, { x: .2, y: .52, z: -.12, ...d }); G([[-.1, .39, .05, .045], [-.12, .56, .05, .062], [-.12, .76, .02, .056], [-.1, .96, .03, .08], [-.07, 1.12, .03, .088]]); G([[-.1, .385, .08, .04], [-.12, .385, -.06, .045], [-.14, .39, -.17, .026], [-.15, .44, -.22, .014]], d);
  G([[.2, .73, -.13, .042], [.23, .84, -.2, .058], [.22, .98, -.24, .058], [.13, 1.07, -.1, .078], [.07, 1.13, .03, .088]]); G([[.2, .705, -.08, .038], [.21, .7, -.2, .042], [.22, .71, -.3, .024], [.22, .77, -.34, .013]], d); for (const [x, y, z] of [[-.15, .46, -.22], [.22, .79, -.34]]) k.ball(.024, 7, 5, { x, y, z, ...h });
  G([[0, 1.04, .03, .13], [0, 1.14, .03, .155], [.01, 1.28, .02, .13], [.015, 1.42, .01, .145], [.01, 1.55, 0, .15], [0, 1.64, 0, .1], [0, 1.72, -.01, .05]], o); for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI + .1, c = Math.sin(a), s = Math.cos(a), t = i % 2 ? .19 : .15; glied(k, [[c * .06, 1.67, s * .06, .03], [c * t * .7, 1.65, s * t * .7, .022], [c * t, 1.58, s * t, .008]], i % 2 ? h : d, 5); } // Kragen
  for (let j = 0; j < 4; j++) for (let i = 0; i < 7; i++) { const a = (i + j * .5) / 7 * 2 * PI, r = [.153, .136, .14, .15][j]; k.box(.05, .05, .008, { x: Math.sin(a) * r + .01, y: 1.2 + j * .1, z: Math.cos(a) * r + .015, ry: a, rz: PI / 4, mid: 1, ...h }); } // Rauten im Wams
  G([[-.13, 1.58, 0, .056], [-.25, 1.5, -.02, .046], [-.33, 1.4, -.06, .038], [-.3, 1.3, -.17, .036], [-.25, 1.25, -.27, .028], [-.22, 1.25, -.33, .034], [-.2, 1.26, -.38, .02]]); G([[.13, 1.58, 0, .056], [.26, 1.57, -.02, .046], [.35, 1.62, -.03, .038], [.29, 1.75, -.03, .034], [.2, 1.85, -.02, .028], [.165, 1.9, -.02, .034], [.15, 1.95, -.03, .018]]);
  k.ball(.105, 14, 11, { y: 1.86, z: -.01, sy: 1.2, sx: .92, ...o }); G([[0, 1.9, -.1, .012], [0, 1.865, -.135, .02], [0, 1.84, -.115, .014]]); k.tube([[-.045, 1.815, -.092], [-.02, 1.798, -.106], [.02, 1.798, -.106], [.05, 1.82, -.09]], .007, 4, d); for (const s of [-1, 1]) { k.ball(.012, 6, 4, { x: s * .037, y: 1.888, z: -.1, ...d }); k.tube([[s * .02, 1.915, -.105], [s * .055, 1.92, -.09]], .006, 4, d); }
  k.lathe([[.1, 1.91], [.118, 1.93], [.112, 1.97], [.07, 2.02], [0, 2.04]], 14, h); for (const [a, l] of [[PI / 2, .25], [-PI / 2, .25], [PI, .2]]) { const c = Math.sin(a), s = -Math.cos(a), E = [c * l * 1.1, 1.93, s * l * 1.1]; G([[c * .03, 1.98, s * .03, .062], [c * l * .45, 2.1, s * l * .45, .052], [c * l * .88, 2.07, s * l * .88, .032], [...E, .012]]); k.ball(.026, 8, 6, { x: E[0], y: E[1] - .02, z: E[2], ...h }); }
});

const HINSETZEN = ['Du sitzt. Die Hausaufgaben auch.', 'Große Pause. Seit Jahren.', 'Von hier zählt man neun Fensterformen. Dann klingelt es.', 'Kurz mal kein Vorbild sein.', 'Hartes Holz. Weiches Hirn. Passt.', 'Die Bank hat schon Schlimmeres getragen. Referate, zum Beispiel.'];
export function* dinge(b, setz) {
  const { ctx } = b, sitz = (x, z, r, y, R = 1.5) => { const [vx, vz] = um(x, z, r, 0, -.42); b.tu(x, z, y, 'Hinsetzen', () => { const [X, Z] = b.w(vx, vz); ctx.player.sit({ x: X, y, z: Z, heading: b.a(r) }); ctx.audio?.play?.('wood', { pos: { x: X, y, z: Z }, vol: .25 }); ctx.ui?.toast?.({ de: HINSETZEN[Math.random() * HINSETZEN.length | 0] }); }, { r: R, enabled: () => !ctx.player?.seat && ctx.player?.mode === 'foot' }); };
  const A = hofbank(), P = vorlage('bank').nah, H = laterne(), M = mast(), K = korb(); yield;
  for (const [x, z, r] of BAENKE) { const y = setz(A, x, z, r, 130); b.kasten(x, z, 1.9, .46, y - .4, y + .46, { rot: r, walkable: true }); sitz(x, z, r, y); } for (const [x, z, r] of PARKBAENKE) { const y = setz(P, x, z, r, 130); b.kasten(x, z, 1.8, .55, y - .4, y + .8, { rot: r }); sitz(x, z, r, y); } yield;
  for (const [a, x, z, r = 0] of LATERNEN) { const y = setz(a === 'h' ? H : M, x, z, r, 300); b.kreis(x, z, .11, y - .5, y + 3.8, { kind: 'mast' }); } for (const [x, z] of KOERBE) { const y = setz(K, x, z, (x * 7 + z) % 6, 90); b.kreis(x, z, .2, y - .4, y + 1); }
  const F = [0, 1, 2, 3].map(stein); FINDLINGE.forEach(([x, z, s], i) => { const y = setz(F[i % 4], x, z, i * 2.4, 140, { s: s * 1.25, tief: .12 * s }); b.kreis(x, z, s * .52, y - .5, y + s * .62, { walkable: true }); }); yield;
  // Fahrräder in den Ständern: Vorderrad im Bügel, manches steht schief
  const S = staender(), R = vorlage('fahrrad').nah, F2 = [[190, 40, 38], [38, 74, 122], [40, 44, 48], [196, 196, 190], [44, 104, 82], [214, 150, 40], [96, 60, 120]]; let n = 0;
  for (const q of STAENDER) { for (let i = 0; i < q.l; i++) { const [x, z] = um(q.x, q.z, q.r, i + .5 - q.l / 2, 0); setz(S, x, z, q.r, 110); } const y = b.h(q.x, q.z); b.kasten(q.x, q.z, q.l, .5, y - .5, y + .6, { rot: q.r, walkable: true });
    for (const t of q.rad) { const u = (Math.round(t * q.l * 2) + .5) / 2 - q.l / 2, [x, z] = um(q.x, q.z, q.r, u, .5), y2 = setz(R, x, z, q.r + ((n * 37) % 7 - 3) * .03, 110, { tint: F2[n % 7] }); b.kasten(x, z, .46, 1.7, y2 - .4, y2 + 1, { rot: q.r }); n++; } yield; }
  const U = unterstand(); yield; for (const [x, z, r] of UNTERSTAENDE) { const y = setz(U, x, z, r, 260); for (const s of [-1, 1]) { const [px, pz] = um(x, z, r, s * 1.7, 0); b.kasten(px, pz, .14, 1.7, y - .4, y + 2.7, { rot: r }); } const [sx, sz] = um(x, z, r, .1, .5); b.kasten(sx, sz, 2.16, .5, y - .4, y + .45, { rot: r, walkable: true }); b.kasten(x, z, 3.5, 1.7, y + 2.5, y + 2.75, { rot: r, walkable: true }); sitz(sx, sz, r, y, 2.3); }
  const h = HARLEKIN, y = setz(harlekin(), h.x, h.z, h.r, 200); b.kasten(h.x, h.z, .86, .86, y - .4, y + 1.9, { rot: h.r }); yield;
  let w = 0; const W = ['Bronze, seit Oktober 2006. Das Grinsen ist ab Werk.', 'Er hält die Hand ans Ohr. Du sagst nichts. Er wirkt zufrieden.', 'Die Nase glänzt. Das bringt Glück. Oder es waren die Fünftklässler.', 'Er steht seit Jahren auf einem Bein. Du schaffst das nicht mal beim Zähneputzen.'], W2 = ['Er trägt jetzt eine Mütze aus Schnee. Steht ihm besser als dir.'];
  b.tu(h.x, h.z, y, 'Harlekin ansehen', () => ctx.ui?.subtitle?.('Harlekin', { de: ctx.edition?.winter && w % 3 === 0 ? (w++, W2[0]) : W[w++ % W.length] }, 3600), { r: 2 });
}

