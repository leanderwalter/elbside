// Woran man sieht, welches Fach hier unterrichtet wird: Geodreieck und Körper (Mathe), Lektüren (Deutsch), Vokabelposter und Lesekiste (Englisch), Karten und Globus (Geografie), Thesen an der Pinnwand (Geschichte), Farbkreis und Pinselgläser (Kunst), Klangschale (Ethik).
import * as THREE from 'three';
import * as M from './moebel.js';
import { F_, ton } from './moebel-form.js';
import { liegend, bild, seite } from './bilder.js';
import { aufhaengen } from './raum-klasse-lage.js';

const { sin, cos, PI, max } = Math, wahl = (b, l) => l[b.r() * l.length | 0], dreher = (b, l) => { const i = b.r() * l.length | 0; return [...l.slice(i), ...l.slice(0, i)]; }, sonst = ['tafel_vertretung', 'tafel_galgen', 'tafel_abi'];
export const FACH = {
  liegend, mathe: { tafel: (b) => ['tafel_mathe', ...dreher(b, sonst)] }, deutsch: { tafel: (b) => ['tafel_deutsch', ...dreher(b, sonst)] }, englisch: { tafel: (b) => ['tafel_englisch', ...dreher(b, sonst)] }, geografie: { tafel: (b) => ['tafel_geografie', ...dreher(b, sonst)] }, geschichte: { tafel: (b) => ['tafel_geschichte', ...dreher(b, sonst)] },
  kunst: { tafel: (b) => dreher(b, ['tafel_galgen', 'tafel_vertretung']) }, ethik: { tafel: (b) => dreher(b, ['tafel_vertretung', 'tafel_deutsch', 'tafel_galgen']) }, raute: { tafel: (b) => dreher(b, ['tafel_englisch', 'tafel_mathe', 'tafel_vertretung', 'tafel_geschichte', 'tafel_deutsch', 'tafel_abi']) }, baum: { tafel: (b) => ['tafel_bio', ...dreher(b, sonst)] },
  /** Bilder fürs Whiteboard, das passende zuerst */
  weiss: (b, tag) => ({ mathe: ['wb_mathe', 'whiteboard', 'wb_vokabeln'], englisch: ['wb_vokabeln', 'whiteboard', 'wb_mathe'] })[tag] ?? dreher(b, ['whiteboard', 'wb_mathe', 'wb_vokabeln']),
};
/** zwei Wände nacheinander versuchen */
const haeng = (L, w, ...a) => aufhaengen(L, w[0], ...a) || (w[1] && aufhaengen(L, w[1], ...a));
/** halbhohes Regal zum Draufstellen; gibt { x, y, z, w, p(a, d) } der Deckplatte oder null */
function kommode(S, inhalt, o = {}) { const { b, L, R } = S, w = o.w ?? 1.2, q = L.suche(o.wand ?? 'hinten', w, .36, 0, 1.5, { wo: o.wo }) ?? L.suche('flur', w, .36, 0, 1.5) ?? L.suche('licht', w, .36, 0, 1.5) ?? L.suche('hinten', w, .36, 0, 1.5); if (!q) return null; M.regal(b, q.x, R.y, q.z, q.rot, { w, h: .92, d: .34, faecher: 2, inhalt, oben: false, farbe: o.farbe ?? F_.buche, k: o.k ?? 'holz' }); return { y: R.y + .922, q, p: (a, d = .17) => q.w.P(q.a + a, d) }; }

// ---------------------------------------------------------------- Dinge
/** Flachstück an der Wand aus Punkten [a, h] */
const flach = (b, w, a, y, pts, loch, k, c, d = .02) => { const N = [w.n[0], 0, w.n[1]], at = (t) => (u, h) => { const [x, z] = w.P(a + u, t); return [x, y + h, z]; }; b.poly(k, pts, loch, at(d), N, c); };
function geodreieck(b, q, y, s) { const { w, a } = q, h = s * .5; flach(b, w, a, y, [[-s, 0], [s, 0], [0, s]], [[[-s * .5, h * .34], [s * .5, h * .34], [0, h * 1.34]]], 'lack', '#cba873', .024); for (let i = -9; i <= 9; i++) { const c = a + i * s * .09, [x, z] = w.P(c, .027), [X, Z] = w.P(c, .027); b.stab('lack', [x, y + .008, z], [X, y + (i % 5 ? .03 : .055), Z], .003, '#26282a', 3); } }
function zirkel(b, q, y) { const { w, a } = q, P = (u, h, d = .04) => { const [x, z] = w.P(a + u, d); return [x, y + h, z]; }; b.stab('holz', P(0, .62), P(-.13, .04), .018, F_.buche, 5, .012); b.stab('holz', P(0, .62), P(.15, .06), .018, F_.buche, 5, .012); b.stab('lack', P(-.13, .04), P(-.137, 0), .006, '#c8ccd0', 4); b.stab('lack', P(.15, .06), P(.158, 0), .013, '#f4f4ee', 5); b.stab('lack', P(0, .6), P(0, .7), .022, '#8a8f93', 6); }
/** Körper aus lackiertem Holz */
const koerper = [(b, x, y, z) => b.box('lack', x, y, z, .15, .15, .15, '#c4a077', { rot: .5 }), (b, x, y, z) => b.dreh('lack', x, z, [[.085, y], [0, y + .2]], 14, '#6f3634'), (b, x, y, z) => b.dreh('lack', x, z, [[0, y], [.06, y + .025], [.09, y + .09], [.06, y + .155], [0, y + .18]], 14, '#b9965a'), (b, x, y, z) => b.dreh('lack', x, z, [[.1, y], [0, y + .17]], 4, '#4a617f', { hart: true }), (b, x, y, z) => b.dreh('lack', x, z, [[.065, y], [.065, y + .19], [0, y + .19]], 12, '#8d9296')];
/** Pinnwand, die für die Kirchentür einspringt: voll mit Thesen */
function thesen(S) { const { b, L, R } = S, q = L.suche('hinten', 1.25, 0, 1.05, 2.05) ?? L.suche('flur', 1.25, 0, 1.05, 2.05); if (!q) return; M.pinnwand(b, q.x, R.y, q.z, q.rot, { w: 1.2, h: .9, y: 1.1, zettel: 0 }); const P = (a, d) => q.w.P(q.a + a, d); for (let i = 0; i < 8; i++) { const [x, z] = P(-.42 + (i % 4) * .28, .034 + i * .0006); bild(b, i % 4 === 1 ? 'blatt_klausur' : 'blatt_heft', x, R.y + 1.76 - (i / 4 | 0) * .41, z, q.ry, .21, { ab: .001, kipp: (b.r() - .5) * .08 }); } const [x, z] = P(0, .7); b.tu(x, z, R.y, 'These lesen', () => { S.these = ((S.these ?? -1) + 1) % THESEN.length; S.ctx.audio?.play?.('paper', { vol: .5 }); S.ctx.ui?.toast?.({ de: THESEN[S.these] }); }, { r: 1.1 }); }
const THESEN = ['These 1: Hausaufgaben sind Heimarbeit und gehören bezahlt.', 'These 7: Montag möge auf Mittwoch verlegt werden.', 'These 23: Der Gong irret nicht, aber er kommt zu spät.', 'These 41: Ablass für vergessene Turnbeutel: zwei Gummibärchen.', 'These 95: Wer das liest, hat gerade keinen Unterricht. Beneidenswert.'];

// ---------------------------------------------------------------- je Fach
const KRAM = {
  *mathe(S) {
    const { b, L, R } = S, q = L.suche('vorn', 1.3, 0, 1.35, 2.15, { wo: .9 }) ?? L.suche('flur', 1.3, 0, 1.35, 2.15, { wo: .6 }) ?? L.suche('hinten', 1.3, 0, 1.35, 2.15); if (q) { geodreieck(b, { w: q.w, a: q.a - .22 }, R.y + 1.45, .4); zirkel(b, { w: q.w, a: q.a + .4 }, R.y + 1.4); } yield; haeng(L, ['hinten', 'flur'], 'poster_formeln', .75, 1.65, { kipp: 0 }); aufhaengen(L, 'flur', 'zettel_nachhilfe', .22, 1.5); yield;
    const k = kommode(S, 'ordner'); if (k) for (let i = 0; i < 5; i++) { const [x, z] = k.p(-.46 + i * .23); koerper[i](b, x, k.y, z); } yield;
  },
  *deutsch(S) {
    const { b, L } = S, k = kommode(S, 'buecher', { w: 1.2 }); if (k) { const quer = k.q.w.ax === 'x'; for (let i = 0; i < 9; i++) { const [x, z] = k.p(-.4 + (i % 3 === 2 ? .02 : 0), .18); b.box('wand', x, k.y + i * .017, z, .11, .016, .16, ton('#d8b94e', .9 + (i % 3) * .06), { rot: (b.r() - .5) * .4 }); } for (let i = 0; i < 7; i++) { const [x, z] = k.p(-.08 + i * .05, .17); b.box('wand', x, k.y, z, quer ? .04 : .16, .2 + b.r() * .05, quer ? .16 : .04, wahl(b, ['#6f3634', '#46617f', '#56705a', '#d3ccbc', '#4b5560'])); } } yield; // gelbe Heftchen, ein Stapel für die ganze Klasse
    haeng(L, ['hinten', 'flur'], 'portraet_luther', .42, 1.7, { rahmen: '#1a1b1d', kipp: 0 }); for (const n of ['plakat_theater', 'zeitung_1', 'ag_theater']) aufhaengen(L, wahl(b, ['hinten', 'flur']), n, .34, 1.62); yield;
  },
  *englisch(S) {
    const { b, L } = S; haeng(L, ['flur', 'hinten'], 'poster_vokabeln', .7, 1.65, { kipp: 0 }); haeng(L, ['hinten', 'flur'], 'karte_europa', 1.1, 1.72, { kipp: 0 }); yield; const k = kommode(S, 'buecher', { w: 1 }); if (k) { const [x, z] = k.p(.2, .18); b.box('lack', x, k.y, z, .3, .18, .22, '#6f7577', { rot: k.q.ry, keil: 1.06 }); for (let i = 0; i < 5; i++) { const [X, Z] = k.p(.1 + i * .05, .18); b.box('wand', X, k.y + .05, Z, k.q.w.ax === 'x' ? .03 : .14, .2, k.q.w.ax === 'x' ? .14 : .03, ['#46617f', '#84403a', '#d3ccbc', '#56705a', '#4b5560'][i]); } } yield; // Lesekiste
  },
  *geografie(S) {
    const { b, L, R, ctx } = S, K = [['karte_welt', 1.9], ['karte_europa', 1.35], ['karte_deutschland', 1.05], ['karte_wittenberg', 1.35]]; let i = b.r() * 4 | 0, n = L.W < 5 ? 1 : 2; for (let v = 0; v < 8 && n > 0; v++) { const [k, w] = K[i % 4], h = w / seite(k), q = L.suche(wahl(b, ['hinten', 'flur']), w + .14, 0, 2.35 - h - .05, 2.55); if (q && !q.w.voll) { M.wandkarte(b, q.x, R.y, q.z, q.rot, { w, h, y: 2.35 - h, bild: k }); n--; i++; } yield; }
    if (L.W > 5) { const u = L.W - .75, v = 1.3; if (L.frei(u - .5, u + .5, v - .4, v + .4)) { const [x, z] = L.p(u, v); M.landkarte(b, x, R.y, z, L.h.hinten - .3, { w: 1.2, h: 1.2 / seite(K[i % 4][0]), hoch: 2.3, bild: K[i % 4][0] }); L.nimm(u - .5, u + .5, v - .4, v + .4); } } yield;
    const k = kommode(S, 'kisten', { w: 1.3 }), pl = k ? k.p(-.4) : S.pult, y = k ? k.y : R.y + .76, g = M.globus(b, pl[0], y, pl[1], b.r() * 6, { s: k ? 1.15 : 1, beweglich: true }), G = g.teile.kugel; let v = 0, w = b.r() * 6; if (k) for (let j = 0; j < 6; j++) { const [x, z] = k.p(-.05 + j * .125, .17 + (b.r() - .5) * .1); b.dreh('lack', x, z, [[.03, y], [.045 + b.r() * .015, y + .025], [.03, y + .06], [0, y + .07]], 5, ['#8a6a5a', '#6d7a86', '#a8987a', '#5f5669', '#9fb0a8', '#3a3d42'][j], { hart: true }); } // Steinsammlung
    if (G) { M.drehe(G, w); S.lauf.push((dt) => { if (v < .02) return; w += v * dt; v *= Math.exp(-dt * .7); M.drehe(G, w); }); const q = k ? k.p(-.4, .8) : pl; b.tu(q[0], q[1], R.y, 'Globus drehen', () => { v = 9 + Math.random() * 6; ctx.audio?.play?.('whoosh', { vol: .3 }); ctx.ui?.toast?.({ de: wahl(b, ['Zack, einmal um die Welt. Wieder in Wittenberg.', 'Dein Finger landet auf: Pazifik. Wie immer.', 'Neuseeland fehlt. Hat jemand abgeknibbelt.', 'Zu schnell. Australien war kurz links.']) }); }, { r: 1.15 }); } yield;
  },
  *geschichte(S) {
    const { L } = S; thesen(S); yield; haeng(L, ['flur', 'hinten'], 'poster_zeitstrahl', L.W < 5 ? 1.5 : 2, 1.75, { kipp: 0 }); yield; for (const n of ['portraet_luther', 'portraet_melanchthon', 'portraet_katharina']) haeng(L, ['hinten', 'flur'], n, .4, 1.7, { rahmen: '#1a1b1d', kipp: 0 }); yield; kommode(S, 'ordner', { w: 1 }); yield;
  },
  *kunst(S) {
    const { b, L } = S, k = kommode(S, 'kisten', { w: 1.2 }); if (k) for (let i = 0; i < 5; i++) { const [x, z] = k.p(-.42 + i * .2, .12 + (i % 2) * .09); b.dreh('lack', x, z, [[.042, k.y], [.042, k.y + .1], [.036, k.y + .1], [.034, k.y + .07], [0, k.y + .07]], 9, (j) => j > 2 ? '#6d7a80' : '#d8d8d2'); for (let j = 0; j < (i % 2 ? 3 : 0); j++) b.stab('holz', [x, k.y + .07, z], [x + .03 - j * .025, k.y + .24 + j * .01, z + .02 * (j - 1)], .004, '#8a6a48', 3); } yield; haeng(L, ['hinten', 'flur'], 'poster_farbkreis', .65, 1.7, { kipp: 0 }); // Pinselgläser, Wasser schon grau
  },
  *ethik(S) {
    const { b, L, R, ctx } = S, [x, z] = S.mitte ?? L.p(L.W / 2, 4), y = R.y + .008; b.dreh('holz', x, z, [[.2, y], [.2, y + .05], [0, y + .05]], 12, '#6a4a32'); b.dreh('lack', x, z, [[.07, y + .05], [.13, y + .1], [.15, y + .16], [.14, y + .16], [.115, y + .1], [0, y + .07]], 16, '#a3844a'); b.stab('holz', [x + .16, y + .07, z - .1], [x + .22, y + .07, z + .12], .013, '#7d5f41', 5); yield;
    const m = new THREE.MeshBasicMaterial({ color: '#f2d68a', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }), W = []; for (let i = 0; i < 3; i++) { const q = new THREE.Mesh(RING, m); q.name = 'klang'; q.rotation.x = -PI / 2; q.position.set(x, y + .1, z); q.visible = false; b.extra.push(q); W.push(q); } let t = 9; S.lauf.push((dt) => { if (t > 4) return; t += dt; m.opacity = max(0, .55 * (1 - t / 3)); W.forEach((q, i) => { const s = max(.01, (t - i * .35) * .75); q.visible = t < 3 && t > i * .35; q.scale.setScalar(s); }); });
    b.tu(x, z, R.y, 'Klangschale anschlagen', () => { t = 0; ctx.audio?.play?.('chime', { vol: .8, rate: .5 }); ctx.ui?.toast?.({ de: wahl(b, ['Dooong. Wer jetzt noch redet, meint es ernst.', 'Dooong. Alle atmen ein. Einer lacht.', 'Dooong. So klingt es, wenn niemand Hausaufgaben hat.']) }); }, { r: 1.3 }); yield;
    const q = L.suche('hinten', 1.6, .9, 0, .9) ?? L.suche('licht', 1.6, .9, 0, .9); if (q) { const [X, Z] = q.w.P(q.a, .46), s = M.sofa(b, X, R.y, Z, q.rot, { sitze: 2, farbe: wahl(b, ['#5c626a', '#5f6b62']) }); for (const p of s.plaetze) S.H.platz({ raum: R.id, ...p }); } yield; aufhaengen(L, wahl(b, ['hinten', 'flur']), 'ruhe', .24, 1.6); yield; const g = L.suche('hinten', .95, .36, 0, 2) ?? L.suche('flur', .95, .36, 0, 2); if (g) M.regal(b, g.x, R.y, g.z, g.rot, { inhalt: 'buecher', dichte: .7, oben: false }); yield;
  },
  *raute(S) { // Klassenraum ohne festes Fach
    const { b, L, R } = S; aufhaengen(L, wahl(b, ['licht', 'flur']), wahl(b, ['ag_schach', 'ag_chor', 'fundsachen', 'plakat_band']), .3, 1.6); const q = L.suche('hinten', .95, .36, 0, 2) ?? L.suche('licht', .95, .36, 0, 2); if (q) M.regal(b, q.x, R.y, q.z, q.rot, { inhalt: wahl(b, ['buecher', 'kisten', 'ordner']), oben: false, dichte: L.W < 8 ? .8 : .5 }); yield; const [n, w] = wahl(b, [['karte_europa', 1.2], ['poster_formeln', .75], ['poster_zeitstrahl', 1.5]]); aufhaengen(L, S.raute === 'hinten' ? 'flur' : 'hinten', n, w, 1.68, { kipp: 0 }); yield;
  },
};
const RING = new THREE.RingGeometry(.94, 1, 40);
export function* fachkram(S) { yield* (KRAM[S.tag] ?? KRAM.raute)(S); }
