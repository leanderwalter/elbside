// Flure, Verbinder, Treppenhäuser und Vorräume der Hundertwasserschule: Raumschilder, Lichtschalter, graue Spinde, Bänke, Bilderleiste mit Schülerarbeiten, Pinnwände, Vertretungsplan, Wegweiser, Uhren mit echter Zeit, Fluchtpläne.
// Aufbau: waende() fragt den Rohbau nach allen Öffnungen und liefert je Wand die freien Stücke; darin verteilt stelle() Möbel (nur an der Türseite tief), Bilder und Schilder. So steht nie etwas vor Tür, Fenster oder Durchgang, auch wenn sich der Rohbau ändert.
// Aktionen (b.tu): Aushang lesen, am Spind rütteln, Thesen lesen (Verbinder 2. OG)
import * as THREE from 'three';
import * as moebel from './moebel.js';
import * as S from './flur-teile.js';
import { flurtafel, haenge, wegweiser, kunstwerke } from './flur-bilder.js';
import { raumschild, namen } from './bilder.js';
import { stoff } from './stoffe.js';
import { zufall } from '../lib-hundert.js';
import { Y } from './plan.js';

const P2 = Math.PI * 2, SCHWARZ = '#1b1a1a', TOPF = ['#6d7276', '#e2dfd6', '#4b5054'], SPIND = { farben: ['#8b9094', '#93989b', '#858a8e'], korpus: '#7a7f83' }, nr = (id) => [...id].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 5) >>> 0;
const sag = (ctx, s) => ctx.ui?.toast?.({ de: s }, { icon: 'info' }), klang = (H, b, n, x, y, z, o) => { const [X, Z] = b.w(x, z); H.ctx.audio?.play?.(n, { pos: { x: X, y, z: Z }, ...o }); };
/** Stoffe zusammenlegen: sechs je Flur (lack, holz, stoff, tafel, flurtafel, Bodenschatten). 'weg' fällt nach dem Bauen heraus */
function* anfang(b, dazu = {}) { b.ersatz = { metall: 'lack', papier: 'lack', glatt: 'lack', lampe: 'lack', keramik: 'lack', glas: 'weg', ...dazu }; b.def('weg', stoff('glas')); b.def('schatten', moebel.schattenStoff(), { noShadow: true }); b.def('flurtafel', yield* flurtafel(), { uv: true }); return () => b.T.delete('weg'); }

// ---------------------------------------------------------------- Wände und ihre freien Stücke
/** alle Wände eines Ortes: { P(s, y, o), n, L, ry (Bild), rot (heading), H (Löcher), eng: [[a, b]…] gesperrte Strecken bis 2 m Höhe, frei(rand) } */
function waende(H, R) {
  const s = H.haus.spaces.find((q) => q.F === R || q.R === R), W = []; if (!s) return W;
  s.pts.forEach((p, i) => { const q = s.pts[(i + 1) % s.pts.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = [-(q[1] - p[1]) / L, (q[0] - p[0]) / L], k = H.haus.loecher(p, q, n, R.y, R.y + R.h), r = k.r, w = { p, n, r, L, H: k.H.sort((a, b) => a.k[0] - b.k[0]), ry: Math.atan2(n[0], n[1]), rot: Math.atan2(-n[0], -n[1]), belegt: [], P: (t, y, o = 0) => [p[0] + r[0] * t + n[0] * o, y, p[1] + r[1] * t + n[1] * o], s: (x, z) => (x - p[0]) * r[0] + (z - p[1]) * r[1] };
    for (const h of w.H) w.belegt.push(h.art === 'tuer' ? [h.k[0] - .3, h.k[2] + .3] : h.art === 'fenster' ? [h.k[0] - .14, h.k[2] + .14, h.k[1] - R.y] : [h.k[0] - .12, h.k[2] + .12]); for (const [a, c, d, f, e] of H.haus.stellen) { if (e !== R.etage) continue; const m = [(a + d) / 2, (c + f) / 2], o = (m[0] - p[0]) * n[0] + (m[1] - p[1]) * n[1], u = [w.s(a, c), w.s(d, f)].sort((v, q) => v - q); if (Math.abs(o) < .4 && u[0] > -.1 && u[1] < L + .1) w.belegt.push([u[0] - .08, u[1] + .08]); } W.push(w); }); return W; // stellen: Pfeiler und offene Brandschutztüren aus haus.js
}
const sperre = (w, a, c) => { w.belegt.push([a, c]); };
/** freie Strecken einer Wand, mindestens so lang; y: nur Hindernisse, die so tief herunterreichen (Fensterbank darüber stört nicht) */
function frei(w, min = .3, y = 9) { let st = [[.12, w.L - .12]]; for (const [a, c, u = 0] of w.belegt) if (u < y) st = st.flatMap(([p, q]) => c <= p || a >= q ? [[p, q]] : [[p, a], [c, q]].filter((v) => v[1] > v[0])); return st.filter(([a, c]) => c - a >= min); }
// ---------------------------------------------------------------- Bausteine
/** Raumschild neben (oder über) jeder Tür, die hierher zeigt, darunter der Lichtschalter */
function* tuerschilder(b, H, W, box) {
  for (const t of H.tueren.liste) { if (!t.R || t.aussen) continue; const x = t.x + t.n[0] * .5, z = t.z + t.n[1] * .5; if (Math.abs(t.y - box[4]) > .6 || x < box[0] - .05 || x > box[2] + .05 || z < box[1] - .05 || z > box[3] + .05) continue;
    const q = Math.abs(t.n[0]) > .5, dw = q ? .1 : .12, r = [t.n[1], -t.n[0]], ry = Math.atan2(t.n[0], t.n[1]), P = (s, y, o) => [t.x + t.n[0] * (dw + o) + r[0] * s, y, t.z + t.n[1] * (dw + o) + r[1] * s], w = W?.find((v) => v.n[0] * t.n[0] + v.n[1] * t.n[1] > .9 && Math.abs((v.p[0] - t.x) * t.n[0] + (v.p[1] - t.z) * t.n[1]) < .3);
    // Seite der Klinke: dort hängt das Schild. Ist da kein Platz, kommt es über die Tür
    const F = t.fluegel?.[0], u = F ? Math.sign((F.hx - t.x) * r[0] + (F.hz - t.z) * r[1]) || 1 : 1, m = t.b / 2, platz = (v) => { const a = v * (m + .14), c = v * (m + .54), lo = Math.min(a, c), hi = Math.max(a, c); if (!w) return false; /* Nische: die Wand hört gleich neben dem Rahmen auf */ const s0 = w.s(t.x, t.z), k = w.r[0] * r[0] + w.r[1] * r[1]; const A = s0 + k * lo, B = s0 + k * hi, l = Math.min(A, B), g = Math.max(A, B); return l > .02 && g < w.L - .02 && !w.H.some((h) => h.o?.tuer?.R !== t.R && h.k[0] < g + .1 && h.k[2] > l - .1); };
    const v = t.fluegel?.length > 1 ? (platz(1) ? 1 : platz(-1) ? -1 : 0) : platz(-u) ? -u : 0; if (v) { const p = P(v * (m + .34), t.y + 1.6, 0); raumschild(b, t.R, p[0], p[1], p[2], ry, { w: .36 }); const s0 = w.s(t.x, t.z), k = w.r[0] * r[0] + w.r[1] * r[1], a = s0 + k * v * (m + .54); S.schalter(b, w, s0 + k * v * (m + .22), t.y + 1.06); sperre(w, Math.min(a, s0), Math.max(a, s0)); } else { const p = P(0, t.y + t.h + .2, 0); raumschild(b, t.R, p[0], p[1], p[2], ry, { w: .42 }); } yield; }
}
/** Schriftzug auf dem Unterzug über einem Durchgang */
function sturz(b, R, w, h, name) { const hoch = R.y + R.h - h.k[3]; if (hoch < .2) return; const p = w.P((h.k[0] + h.k[2]) / 2, h.k[3] + hoch / 2); haenge(b, name, p[0], p[1], p[2], w.ry, Math.min(1.7, h.k[2] - h.k[0] - .3)); }
/** Schwarzer Rahmen mit einer Schülerarbeit an der Bilderleiste (oben = Höhe der Leiste) */
function arbeit(b, w, s, y, br, X, oben) { const n = X.bild(), p = w.P(s, y), eigen = n.startsWith('bild_'), h = eigen ? haenge(b, n, p[0], p[1], p[2], w.ry, br, { rahmen: SCHWARZ, rb: .03 }) : br; if (!eigen) b.bild(n, p[0], p[1], p[2], w.ry, br, br, { rahmen: SCHWARZ, rb: .03 }); if (oben) S.draehte(b, w, s, br, y + h / 2 + .03, oben); }
const melder = (b, H, R) => { const l = H.haus.spaces.find((q) => q.F === R || q.R === R)?.lampen ?? []; for (let i = 0; i < l.length; i += 3) { const a = l[i], c = l[i + 1] ?? l[i - 1]; if (c) S.rauchmelder(b, (a[0] + c[0]) / 2 + .25, R.y + R.h, (a[2] + c[2]) / 2 + .25); } };
/** Schild unter der Decke, von beiden Seiten lesbar; quer zum Gang. hinten = Bild der Rückseite: ein Pfeil zeigt von dort aus andersherum */
function schild(b, bild, x, y, z, ry, hinten = bild, w = .5, h = .25) { b.box('lack', x, y - h / 2 - .012, z, w + .024, h + .024, .04, '#e4e6e2', { rot: ry, unten: true }); const s = Math.sin(ry), c = Math.cos(ry); b.bild(bild, x + s * .02, y, z + c * .02, ry, w, h, { ab: .004 }); b.bild(hinten, x - s * .02, y, z - c * .02, ry + Math.PI, w, h, { ab: .004 }); for (const v of [-1, 1]) b.stab('lack', [x + c * w * .4 * v, y + h / 2, z - s * w * .4 * v], [x + c * w * .4 * v, y + h / 2 + .32, z - s * w * .4 * v], .005, '#9aa0a4', 3); }
/** Uhren: ein gemeinsames Netz für alle Zeiger eines Ortes, gestellt nach ctx.sky.hour */
class Uhren { constructor() { this.l = []; this.alt = -1; }
  dazu(b, w, s, y) { const p = w.P(s, y), g = w.P(s, y, .03); b.bild('uhr', p[0], p[1], p[2], w.ry, .4, .4, { rahmen: SCHWARZ, rb: .02, tief: .025 }); this.l.push({ p: w.P(s, y, .045), r: [Math.cos(w.ry), -Math.sin(w.ry)], n: w.n }); return g; }
  bauen(b) { const n = this.l.length; if (!n) return; const g = this.g = new THREE.BufferGeometry(), N = new Float32Array(n * 24), L = new Float32Array(n * 32), I = []; this.a = new Float32Array(n * 24); this.l.forEach((u, i) => { for (let k = 0; k < 8; k++) { N.set([u.n[0], 0, u.n[1]], (i * 8 + k) * 3); L.set([.5, .6, 0, 0], (i * 8 + k) * 4); } for (const k of [0, 4]) { const j = i * 8 + k; I.push(j, j + 1, j + 2, j, j + 2, j + 3); } }); g.setAttribute('position', new THREE.BufferAttribute(this.a, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 24).fill(.01), 3)); g.setAttribute('aL', new THREE.BufferAttribute(L, 4)); g.setIndex(I); this.stell(9.6); g.computeBoundingSphere(); g.boundingSphere.radius += .3; const m = new THREE.Mesh(g, stoff('lack')); m.name = 'zeiger'; m.userData.noShadow = true; b.extra.push(m); }
  stell(h) { if (!this.g || Math.abs(h - this.alt) < .008) return; this.alt = h; const A = this.a; this.l.forEach((u, i) => { let j = i * 24; for (const [w, l, d, o] of [[h / 12 * P2, .095, .009, 0], [h % 1 * P2, .145, .006, .004]]) { const s = Math.sin(w), c = Math.cos(w); for (const [a, q] of [[-.03, d], [-.03, -d], [l, -d * .5], [l, d * .5]]) { const x = s * a - c * q, y = c * a + s * q; A[j++] = u.p[0] + u.r[0] * x + u.n[0] * o; A[j++] = u.p[1] + y; A[j++] = u.p[2] + u.r[1] * x + u.n[1] * o; } } }); this.g.attributes.position.needsUpdate = true; } }
// ---------------------------------------------------------------- was an der Wand stehen und hängen kann: { w Breite, tief, bau(b, w, s Mitte, r, X) }. X = { R, e, H, bild() }
const sitz = (X, m) => { for (const p of m?.plaetze ?? []) X.H.platz({ raum: X.R.id, ...p }); return m; };
const HINWEIS = [['nicht_rennen', 'rechts_gehen', 'schuhe'], ['rechts_gehen', 'kein_aufzug', 'handy'], ['nicht_rennen', 'handy', 'raucher', 'baummieter'], ['ruhe', 'nicht_rennen', 'server'], ['aufs_dach', 'kein_aufzug', 'nicht_giessen', 'raucher'], ['aufs_dach', 'nicht_rennen']];
const AG = ['ag_schach', 'ag_imker', 'ag_flunky', 'ag_theater', 'ag_garten', 'ag_astro', 'ag_chor', 'plakat_theater', 'zettel_party', 'zettel_katze', 'zettel_nachhilfe', 'fundsachen'];
const LESEN = ['Nachhilfe in Mathe, 8 Euro die Stunde. Darunter: „Kann er selber nicht.“', 'Suche Mitfahrgelegenheit nach Hause. 400 Meter. Es ist aber steil.', 'Die Schach-AG sucht einen Gegner. Sie hat nur noch einen Spieler.', 'Die Imker-AG bittet, das Fenster zuzulassen. Das hat Gründe.', 'Der Chor probt Dienstag. Der Hausmeister hat Dienstag frei. Zufall.'];
const SPRUCH = ['Zu. Es riecht nach Sportbeutel, Sommer 2023.', 'Drinnen klappert was. Du willst es nicht wissen.', 'Zahlenschloss. 1-2-3-4 geht nicht. 4-3-2-1 auch nicht. Respekt.', 'Klemmt. Mit Tritt ginge er auf, sagt die 9b. Die 9b hat Sozialdienst.'];
let gelesen = 0, geruettelt = 0;
const zettel = (b, w, s, y, X, n, br = .32) => { for (let i = 0; i < n; i++) { const p = w.P(s + (i - (n - 1) / 2) * .4, y + (i % 2 ? .06 : -.03), .034); b.bild(AG[(X.ag = (X.ag ?? nr(X.R.id) % 12) + 1) % 12], p[0], p[1], p[2], w.ry, br, { ab: .004, kipp: (i % 3 - 1) * .03 }); } };
const DING = {
  spinde: { w: 1.72, tief: .47, bau(b, w, s, r, X) { moebel.spinde(b, ...w.P(s, X.R.y), w.rot, { n: 5, reihen: 2, ...SPIND }); if (X.rapp) return; X.rapp = 1; const q = w.P(s, X.R.y, .85); b.tu(q[0], q[2], X.R.y, 'Am Spind rütteln', () => { klang(X.H, b, 'metal', q[0], X.R.y + 1.2, q[2], { vol: .45 }); sag(X.H.ctx, SPRUCH[geruettelt++ % 4]); }, { r: 1 }); } },
  spinde4: { w: 1.4, tief: .47, bau(b, w, s, r, X) { moebel.spinde(b, ...w.P(s, X.R.y), w.rot, { n: 4, reihen: 3, ...SPIND }); } },
  vitrine: { w: 1.2, tief: .44, bau(b, w, s, r, X) { moebel.vitrine(b, ...w.P(s, X.R.y), w.rot, { inhalt: X.e % 2 ? 'pokale' : 'keramik', farbe: '#3b3e42' }); } },
  bank: { w: 1.75, tief: .42, bau(b, w, s, r, X) { sitz(X, moebel.bank(b, ...w.P(s, X.R.y, .225), w.rot, { l: 1.6, farbe: '#b8956a' })); if (r() < .5) { const q = w.P(s + .5, X.R.y + .455, .2); b.box('stoff', q[0], q[1], q[2], .3, .34, .17, ['#39424d', '#6b3a34', '#3f5247'][r() * 3 | 0], { rot: w.rot, keil: .82 }); } arbeit(b, w, s - .4, X.R.y + 1.78, .46, X); arbeit(b, w, s + .3, X.R.y + 1.78, .46, X); } },
  bilder: { w: 2.5, tief: .05, bau(b, w, s, r, X) { const o = X.R.y + 2.46; S.leiste(b, w, s - 1.22, s + 1.22, o); for (let i = 0; i < 3; i++) arbeit(b, w, s + (i - 1) * .8, X.R.y + 1.76, .52, X, o); } },
  bildpaar: { w: 1.5, tief: .05, bau(b, w, s, r, X) { const o = X.R.y + 2.46; S.leiste(b, w, s - .72, s + .72, o); for (const v of [-.36, .36]) arbeit(b, w, s + v, X.R.y + 1.76, .5, X, o); } },
  bild: { w: .8, tief: .05, bau(b, w, s, r, X) { arbeit(b, w, s, X.R.y + 1.78, .5, X); } },
  brett: { w: 1.55, tief: .06, bau(b, w, s, r, X) { moebel.pinnwand(b, ...w.P(s, X.R.y), w.rot, { w: 1.4, h: 1, y: 1.12, zettel: 5 }); zettel(b, w, s, X.R.y + 1.62, X, 3); if (X.les) return; X.les = 1; const q = w.P(s, X.R.y, .8); b.tu(q[0], q[2], X.R.y, 'Aushang lesen', () => { klang(X.H, b, 'paper', q[0], X.R.y + 1.5, q[2], { vol: .4 }); sag(X.H.ctx, LESEN[gelesen++ % 5]); }, { r: 1 }); } },
  pflanze: { w: .62, tief: .42, bau(b, w, s, r, X) { moebel.zimmerpflanze(b, ...w.P(s, X.R.y, .24), w.rot, { art: ['gummibaum', 'palme', 'bogenhanf'][r() * 3 | 0], h: 1 + r() * .35, topf: TOPF[r() * 3 | 0] }); } },
  papierkorb: { w: .4, tief: .3, bau(b, w, s, r, X) { moebel.papierkorb(b, ...w.P(s, X.R.y, .17), w.rot, { farbe: '#4b5054' }); S.steckdose(b, w, s + .1, X.R.y + .32 + .3); } },
  hinweis: { w: .6, tief: .03, bau(b, w, s, r, X) { const p = w.P(s, X.R.y + 1.7), L = HINWEIS[X.e]; b.bild(L[(X.hw = (X.hw ?? r() * 4 | 0) + 1) % L.length], p[0], p[1], p[2], w.ry, .4, { rahmen: '#c9ccce', rb: .01, tief: .008 }); } },
  loescher: { w: .42, tief: .22, bau(b, w, s, r, X) { moebel.feuerloescher(b, ...w.P(s, X.R.y), w.rot, { bild: 'feuerloescher' }); } },
  flucht: { w: .62, tief: .03, bau(b, w, s, r, X) { const p = w.P(s, X.R.y + 1.66); b.bild('flucht_' + X.e, p[0], p[1], p[2], w.ry, .42, { rahmen: '#c9ccce', rb: .012, tief: .012 }); } },
  vertretung: { w: 1.75, tief: .06, bau(b, w, s, r, X) { moebel.pinnwand(b, ...w.P(s, X.R.y), w.rot, { w: 1.6, h: 1.1, y: 1.08, zettel: 3, farbe: '#7c8288' }); const p = w.P(s - .27, X.R.y + 1.64, .034), q = w.P(s + .52, X.R.y + 1.66, .034); b.bild('vertretungsplan', p[0], p[1], p[2], w.ry, .98, { ab: .004 }); haenge(b, 'suche', q[0], q[1], q[2], w.ry, .34, { ab: .004 }); } },
  ordnung: { w: .7, tief: .03, bau(b, w, s, r, X) { const p = w.P(s, X.R.y + 1.68); if (X.e % 2) b.bild('hausordnung', p[0], p[1], p[2], w.ry, .46, { rahmen: SCHWARZ, rb: .015 }); else haenge(b, 'spind', p[0], p[1], p[2], w.ry, .42, { rahmen: SCHWARZ, rb: .015 }); } },
  haken: { w: 1.7, tief: .35, bau(b, w, s, r, X) { sitz(X, moebel.garderobe(b, ...w.P(s, X.R.y), w.rot, { w: 1.6, haken: 6, voll: .5, farbe: '#b8956a', seed: nr(X.R.id) % 6 })); } },
};

/** Reihenfolge in die freien Strecken setzen: jedes Stück dort, wo es noch passt; tief nur, wo es darf. Was sich wiederholt und nicht nebeneinander gehört (WEIT), hängt so weit weg vom ersten, wie es geht. Rückgabe: was nicht mehr hineinging */
const WEIT = new Set(['flucht', 'loescher', 'hinweis', 'papierkorb', 'spinde', 'bank', 'bilder']);
function* stelle(b, W, liste, r, X, { tiefe = 1, luft = .1 } = {}) { const rest = []; for (const n of liste) { const d = DING[n], pl = []; if (!d) continue; if (d.tief <= tiefe) for (const w of W) for (const [a, c] of frei(w, d.w)) pl.push([w, a, c]); if (!pl.length) { rest.push(n); continue; } let z = pl[r() * pl.length | 0]; const da = (X.da ??= {})[n] ??= []; if (WEIT.has(n) && da.length) { const weit = ([w, a, c]) => { const p = w.P((a + c) / 2, 0); return Math.min(...da.map((q) => Math.hypot(p[0] - q[0], p[2] - q[2]))); }; z = pl.reduce((p, q) => weit(q) > weit(p) ? q : p); } const [w, a, c] = z, o = c - a - d.w, s = a + d.w / 2 + (o < .5 ? o / 2 : r() < .5 ? luft : o - luft); da.push(w.P(s, 0)); d.bau(b, w, s, r, X); sperre(w, s - d.w / 2 - .06, s + d.w / 2 + .06); yield; } return rest; }
const mische = (l, r) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
// jede sechste Arbeit ist ein farbiges Schülerbild aus der großen Tafel, sonst Schwarz-Weiß
const bildlager = (id) => { const r = zufall(nr(id)), l = mische(kunstwerke, r), f = mische(namen('kunst_'), r); let i = nr(id) % 4; return () => ++i % 6 ? l[i % l.length] : f[i % f.length]; };

// ================================================================ Flur
function* flur(b, R, H) {
  const auf = yield* anfang(b), e = Math.min(R.etage, 5), W = waende(H, R), r = zufall(nr(R.id)), X = { R, e, H, bild: bildlager(R.id) }, y = R.y, lang = R.trakt === 'M', U = new Uhren(), box = [R.x0, lang ? -14.67 : R.z0, R.x1, lang ? 14.5 : R.z1, y];
  yield* tuerschilder(b, H, W, box); if (lang && R.etage > 1) yield* tuerschilder(b, H, null, [-3.54, -1.3, -.74, 1.1, y]); melder(b, H, R);
  if (e > 4) { yield* stelle(b, W, ['flucht', 'loescher', 'hinweis', 'bild', 'bild', 'pflanze'], r, X, { tiefe: .45 }); auf(); return null; } // Vorplätze in den Türmen
  const L = W.filter((w) => w.L > 8), tuer = L.find((w) => w.H.some((h) => h.art === 'treppe')) ?? L[0], hof = L.find((w) => w !== tuer), kurz = W.filter((w) => w.L < 8); if (hof) S.kanal(b, hof, y + 2.84); yield;
  for (const w of W) for (const h of w.H) if (h.art === 'gang' && h.k[2] - h.k[0] > 2) sturz(b, R, w, h, lang ? (w.n[1] < 0 ? 'sturz_S' : 'sturz_N') : 'sturz_' + e);
  // Notausgang quer im Gang, vor jeder Treppe eins; der Pfeil zeigt zur Treppenseite (Südflügel Süden, Nordflügel Norden, Mitte Westen)
  if (!lang) for (const x of [-17.6, 2.8, 19.3]) schild(b, R.trakt === 'S' ? 'notausgang_l' : 'notausgang_r', x, y + 2.52, (R.z0 + R.z1) / 2, Math.PI / 2, R.trakt === 'S' ? 'notausgang_r' : 'notausgang_l'); else for (const z of [6.6, -6.8]) schild(b, 'notausgang_l', .86, y + 2.52, z, 0, 'notausgang_r'); yield;
  // Wegweiser: so nah wie möglich an der Treppe oder am Flurkreuz, immer auf der Seite, für die die Pfeile gelten (flur-bilder.js)
  const wand = lang ? L.find((w) => w.n[0] < -.5) : hof; for (const { name, s } of wegweiser(R)) { let best = null; const z = lang ? wand.s(wand.p[0], s) : wand.s(s, wand.p[1]); for (const [a, c] of frei(wand, 1.36, 2.2)) { const q = Math.max(a + .68, Math.min(c - .68, z)); if (!best || Math.abs(q - z) < Math.abs(best - z)) best = q; } if (best == null || Math.abs(best - z) > 4.5) continue; const p = wand.P(best, y + 1.78); haenge(b, name, p[0], p[1], p[2], wand.ry, 1.24, { rahmen: '#5a5e61', rb: .012, tief: .014 }); sperre(wand, best - .7, best + .7); } yield;
  yield* stelle(b, [tuer], [...(R.id === 'FS1' || R.id === 'FN1' || R.id === 'FM2' ? ['vertretung'] : []), ...(lang ? ['flucht', 'loescher'] : ['flucht', 'loescher', 'flucht', 'loescher', 'hinweis'])], r, X);
  { let n = 0; for (const w of [tuer, hof]) for (const [a, c] of mische(frei(w, .55), r)) if (n < 2 && c - a < 2.4) { U.dazu(b, w, (a + c) / 2, y + 2.05); sperre(w, (a + c) / 2 - .24, (a + c) / 2 + .24); n++; break; } }
  yield* stelle(b, [tuer], lang ? ['spinde', 'brett', 'bank', 'bilder', 'papierkorb', 'vitrine', 'spinde', 'ordnung'] : ['spinde', 'bank', 'brett', 'vitrine', 'spinde', 'haken', 'papierkorb', 'bilder', 'bank', 'spinde4', 'pflanze', 'papierkorb', 'ordnung', 'bildpaar', 'bild', 'bild'], r, X);
  if (hof) yield* stelle(b, [hof], ['bilder', 'bilder', 'bildpaar', 'bilder', 'bildpaar', 'hinweis', 'bild', 'bild', 'bild'], r, X, { tiefe: .25 }); // Hofseite flach, damit in der Mitte anderthalb Meter bleiben
  yield* stelle(b, kurz, ['bild'], r, X, { tiefe: .1 });
  U.bauen(b); auf(); const sky = H.ctx.sky; return { update() { U.stell(sky?.hour ?? 10); } };
}

// ================================================================ Verbinder: breit, hell, Garderobe und Treffpunkt
function* verbinder(b, R, H) {
  const auf = yield* anfang(b), e = R.etage, W = waende(H, R), r = zufall(nr(R.id)), sued = R.id[1] === 'S', X = { R, e, H, bild: bildlager(R.id) }, y = R.y, U = new Uhren(); melder(b, H, R);
  const kopf = W.find((w) => w.L < 6 && frei(w, 1.6).length), ost = W.find((w) => w.n[0] < -.9), west = W.find((w) => w.n[0] > .9);
  for (const w of W) for (const h of w.H) if (h.art === 'gang' && h.k[2] - h.k[0] > 2) sturz(b, R, w, h, (w.n[1] > 0) === sued ? 'sturz_' + e : sued ? 'sturz_S' : 'sturz_N'); yield;
  // Garderobe an der Stirnwand, eine zweite im Untergeschoss an der langen Seite
  const gard = (w, s, br, h, voll = .6) => { sitz(X, moebel.garderobe(b, ...w.P(s, y), w.rot, { w: br, haken: h, voll, farbe: '#b8956a', seed: (nr(R.id) >> 3) % 6 })); sperre(w, s - br / 2 - .1, s + br / 2 + .1); }; if (kopf) { const [a, c] = frei(kopf, 1.6)[0]; gard(kopf, (a + c) / 2, Math.min(2.2, c - a - .15), [4, 7, 7, 6][e]); } yield; if (!e && !sued) { gard(west, 6.8, 2, 4, .4); yield; }
  if (R.id === 'VS3') { const f = frei(ost, .6).concat(frei(west, .6)), w = frei(ost, .6).length ? ost : west; if (f.length) { const [a, c] = frei(w, .6)[0], s = a + .3 < c ? (a + c) / 2 : a + .3, p = w.P(s, y + 1.62), q = w.P(s, 0, .85); haenge(b, 'thesen', p[0], p[1], p[2], w.ry, .42, { rahmen: SCHWARZ, rb: .015 }); sperre(w, s - .3, s + .3); b.tu(q[0], q[2], y, 'Thesen lesen', () => { klang(H, b, 'paper', q[0], y + 1.5, q[2], { vol: .4 }); sag(H.ctx, 'Angeschlagen von der Zehnten. Mit Klebestreifen, der Hausmeister hat den Hammer versteckt.'); }, { r: 1 }); } }
  { const f = frei(kopf, .5), l = f.length ? [[kopf, f[0]]] : [ost, west].map((v) => [v, frei(v, .6)[0]]).filter((v) => v[1]); if (l.length) { const [w, [a, c]] = l[0]; U.dazu(b, w, (a + c) / 2, y + 2.05); sperre(w, (a + c) / 2 - .25, (a + c) / 2 + .25); } } yield;
  yield* stelle(b, [ost, west], ['flucht', 'loescher', 'papierkorb', 'brett', 'bilder', 'bildpaar', 'spinde', 'pflanze', 'bild', 'bild', 'bild', ...(e ? [] : ['bilder', 'spinde4'])], r, X);
  // Sitzbänke unter den großen Fenstern (die Heizung bleibt frei)
  for (const w of [ost, west]) for (const h of w.H) if (h.art === 'fenster' && h.k[2] - h.k[0] > 1.8 && r() < .75) { const s = (h.k[0] + h.k[2]) / 2; if (Math.abs(w.P(s, 0)[2] - 19.2) < 1.6 && e === 1 && w === ost) continue; sitz(X, moebel.bank(b, ...w.P(s, y, .55), w.rot, { l: 1.6, farbe: '#b8956a' })); yield; }
  U.bauen(b); auf(); const sky = H.ctx.sky; return { update() { U.stell(sky?.hour ?? 10); } };
}

// ================================================================ Treppenhaus: Etagenschild am Podest, Pfeile auf halber Höhe, eine Schülerarbeit
function* treppe(b, R, H) {
  const auf = yield* anfang(b, { holz: 'lack', stoff: 'lack' }), { x0, x1, zA, s, tn, run, von, bis, trakt } = R, M = trakt === 'M', Z = (d) => zA + s * d, tief = Math.abs(R.zE - zA), wand = (links) => ({ x: links ? x0 : x1, ry: links ? Math.PI / 2 : -Math.PI / 2 }), X = { bild: bildlager(R.id) }, an = (n, x, y, z, ry, w) => haenge(b, n, x, y, z, ry, w, { rahmen: '#5a5e61', rb: .01, tief: .012 });
  for (let e = von; e <= Math.min(bis, 5); e++) { const y = Y[e]; if (M) { if (e <= 3) { const ry = s > 0 ? 0 : Math.PI; an('etage_' + e, (x0 + x1) / 2 + .35 * s, y + 1.86, zA, ry, .6); b.bild('flucht_' + e, (x0 + x1) / 2 - .75 * s, y + 1.7, zA, ry, .42, { rahmen: '#c9ccce', rb: .012, tief: .01 }); } } else for (const l of [true, false]) { const w = wand(l); if (e === 5 && (R.stube || R.id === 'NT1' && l)) continue; an('etage_' + e, w.x, y + 1.9, Z(.42), w.ry, .46); } yield;
    if (e < Math.min(bis, 5)) { const m = y + 1.65, d = (tn + run + tief) / 2, foyer = R.eingang && !e; if (!foyer) { const A = wand(true), B = wand(false); an('podest_' + e, A.x, m + 1.75, Z(d), A.ry, .42); const n = X.bild(), k = n.startsWith('bild_') ? n : 'bild_treppe'; haenge(b, k, B.x, m + 1.75, Z(d), B.ry, .44, { rahmen: SCHWARZ, rb: .028 }); } } yield; }
  if (M) for (let e = von; e <= bis; e++) yield* tuerschilder(b, H, null, [x0 - .1, Math.min(zA, R.zE), x1 + .1, Math.max(zA, R.zE), Y[e]]);
  auf(); return null;
}

// ================================================================ Vorräume im 3. OG: Schülergalerie, weiße Wand, schwarze Rahmen
function* galerie(b, R, H) {
  const auf = yield* anfang(b), W = waende(H, R), r = zufall(nr(R.id)), X = { R, e: 4, H, bild: bildlager(R.id) }, y = R.y, cx = (R.x0 + R.x1) / 2, cz = (R.z0 + R.z1) / 2, w = W.filter((q) => q.L > 4), art = { S4m1: 0, S4m2: 1, N4m1: 2, N4m2: 3 }[R.id] ?? 0, fen = W.find((q) => q.H.some((h) => h.art === 'fenster')), o = y + 2.62; yield;
  for (const q of w) { S.leiste(b, q, .1, q.L - .1, o); const viel = art % 2 ? 4 : 5, bw = (q.L - .5) / viel; for (let i = 0; i < viel; i++) { const m = .25 + bw * (i + .5), br = Math.min(bw - .2, art === 2 && i % 2 ? .72 : .6); arbeit(b, q, m, y + 1.68, br, X, o); S.brett(b, 'lack', q, m + br * .3, y + 1.68 - br * (2 / 3) - .16, .12, .05, .004, '#fbfaf4'); if (i % 2) S.strahler(b, q, m, y + R.h); } yield; }
  if (art % 2 === 0) sitz(X, moebel.bank(b, cx, y, cz + .2, Math.PI / 2, { l: 1.6, farbe: '#b8956a' })); H.platz({ raum: R.id, art: 'steh', x: cx + .7, y, z: cz - 1, h: -Math.PI / 2 });
  if (fen) { const a = fen.P(.4, y, .32); moebel.zimmerpflanze(b, a[0], y, a[2], 0, { art: 'palme', h: 1.35, topf: TOPF[r() * 3 | 0] }); }
  auf(); return null;
}
export const typen = { flur, verbinder, treppe, galerie };
