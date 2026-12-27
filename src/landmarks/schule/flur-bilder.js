// Eigene Bildtafel der Flure und Foyers (der große Atlas in bilder.js ist voll): Wegweiser, Etagen- und Treppenschilder, Schriftzüge über den Durchgängen, Schülerarbeiten in Schwarz-Weiß, Hundertwasser-Schautafel, Aushänge.
//   b.def('flurtafel', yield* flurtafel(), { uv: true })    vor dem ersten haenge(); gezeichnet wird einmal, Pause alle 2 ms
//   haenge(b, name, x, y, z, ry, w, { rahmen, rb, tief })   Mitte auf der Wand, ry wie bei b.bild; Höhe folgt dem Feld
//   wegweiser(R) -> [{ name, s }]                            Felder eines Flurs und die Stelle (x bzw. z), für die sie gelten: Pfeile stimmen nur an der Hofwand (Flügel) und an der Ostwand (Mitte)
import * as THREE from 'three';
import { stoff } from './stoffe.js';
import { T, L, K, R as Q, pfeil, grund, schriften, zufall } from './bilder-stift.js';
import { ETAGE, RAUM, FLUR } from './plan.js';

const TINTE = '#1f2326', KURZ = ['UG', 'EG', '1. OG', '2. OG', '3. OG', 'Turm'], FLUEGEL = { S: 'Südflügel', N: 'Nordflügel', M: 'Mittelbau' }, MITTE = ['Mensa, Werkräume', 'Aula', 'Lehrerzimmer', 'Bio, Physik, Chemie, Musik'];

// ---------------------------------------------------------------- Wegweiser
const STELLEN = { S: [-16.6, 3.4, 17.4], N: [-16.6, 3.4, 17.4], M: [9.8, -10.2] }, mitteVon = (r, ax) => ax === 'x' ? (r.x0 + r.x1) / 2 : (r.z0 + r.z1) / 2;
/** Räume auf einer Seite als kurze Zeile: Nummern von … bis, dazu die Namen, die keine Klasse sind */
function zeile(L) { if (!L.length) return ''; const n = L.map((r) => r.nr).sort(), k = L.filter((r) => r.typ !== 'klasse' && r.typ !== 'wc' && r.typ !== 'lager').map((r) => r.name).slice(0, 3); return (n.length > 1 ? `${n[0]} bis ${n.at(-1)}` : n[0]) + (k.length ? '  ' + k.join(', ') : '  Klassen'); }
function angaben(F, s) {
  const { trakt: t, etage: e } = F, ax = t === 'M' ? 'z' : 'x', L = RAUM.filter((r) => r.trakt === t && r.etage === e && r.typ !== 'foyer' && r.typ !== 'galerie'), vor = t === 'S' ? -1 : 1, Z = []; // vor: Richtung der Achse, die rechts vom Betrachter liegt, mal −1
  const auf = [-1, 1].map((v) => zeile(L.filter((r) => (mitteVon(r, ax) - s) * v > .8))), links = vor < 0 ? 0 : 1; // Hofwand Süd: links ist Westen; Hofwand Nord: links ist Osten; Ostwand der Mitte: links ist Norden
  if (t === 'M') { Z.push(['l', 'Nordflügel' + (e === 1 ? ', Nordeingang' : '')], ['r', 'Südflügel' + (e === 1 ? ', Haupteingang' : '')]); if (auf[0]) Z.push(['l', auf[0]]); if (auf[1]) Z.push(['r', auf[1]]); }
  else { if (auf[links]) Z.push(['l', auf[links]]); if (auf[1 - links]) Z.push(['r', auf[1 - links]]); if (e < 4) Z.push([(-.65 - s) * vor > 0 ? 'l' : 'r', `Mittelbau  ${MITTE[e]}`], [(-.65 - s) * vor > 0 ? 'l' : 'r', FLUEGEL[t === 'S' ? 'N' : 'S']]); }
  return Z.slice(0, 4);
}
export const wegweiser = (F) => (STELLEN[F.trakt] ?? []).map((s, i) => ({ name: `weg_${F.id}_${i}`, s }));
function weg(F, s) {
  return (g, w, h) => {
    const E = ETAGE[F.etage]; grund(g, w, h, '#f1efe8'); Q(g, -4, -4, w + 8, 28, E.tuer); T(g, E.name, 10, 18, 15, '#fff', { d: 700 }); T(g, FLUEGEL[F.trakt], w - 10, 18, 12, '#e8e8e2', { a: 'r' });
    angaben(F, s).forEach(([r, t], i) => { const y = 41 + i * 22; if (i) L(g, [10, y - 14.5, w - 10, y - 14.5], '#d3d0c6', 1); if (r === 'l') pfeil(g, 26, y - 4, 10, y - 4, TINTE, 2.4, 7); else pfeil(g, 10, y - 4, 26, y - 4, TINTE, 2.4, 7); T(g, t, 36, y, 13, TINTE, { m: w - 46, d: 500 }); });
  };
}

// ---------------------------------------------------------------- Schilder
const etage = (e) => (g, w, h) => { grund(g, w, h, '#f1efe8'); Q(g, -4, h - 14, w + 8, 20, ETAGE[e].sockel); T(g, KURZ[e], w / 2, h * .6, e > 1 && e < 5 ? 50 : 62, TINTE, { a: 'm', d: 700, m: w - 20 }); };
const podest = (e) => (g, w, h) => { grund(g, w, h, '#f1efe8'); for (const [i, k] of [e + 1, e].entries()) { const y = h * (.42 + i * .42); if (i) pfeil(g, 20, y - 20, 20, y, TINTE, 3, 8); else pfeil(g, 20, y, 20, y - 20, TINTE, 3, 8); T(g, KURZ[k], 38, y, 24, TINTE, { d: 700 }); } L(g, [10, h / 2, w - 10, h / 2], '#cfccc2', 1.5); };
const sturz = (t) => (g, w, h) => { grund(g, w, h, '#efebe0'); T(g, t, w / 2, h * .68, h * .5, '#4a4d4f', { a: 'm', d: 500, m: w - 12 }); };

// ---------------------------------------------------------------- Schülerarbeiten, schwarz-weiß im Passepartout (kleine Farbtupfer nur, wo sie hingehören)
const blatt = (bau, kl) => (g, w, h, r) => { grund(g, w, h, '#f3f1ea'); const x = w * .13, y = h * .1, W = w * .74, H = h * .74; g.save(); g.beginPath(); g.rect(x, y, W, H); g.clip(); g.translate(x, y); Q(g, 0, 0, W, H, '#e6e3da'); bau(g, W, H, r); g.restore(); Q(g, x, y, W, H, null, '#c9c5b8', .8); T(g, kl, w - x, h * .93, 7.5, '#6b675e', { a: 'r', f: 'kreide' }); };
const strich = (g, x0, y0, x1, y1, n, r, c = 'rgba(30,30,30,.55)', b = .7) => { for (let i = 0; i < n; i++) { const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0), l = 3 + r() * 6; L(g, [x, y, x + l, y - l * .8], c, b); } };
const KUNST = {
  block: blatt((g, W, H, r) => { for (const [x0, x1, t, b, c] of [[0, W * .55, .12, .8, '#b9b6ad'], [W * .55, W, .34, .72, '#8a877f']]) { L(g, [x0, H * t, x1, H * (x0 ? .42 : .26), x1, H * (x0 ? .66 : .74), x0, H * b], '#22201e', 1, true, c); for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) { const u = (i + .3) / 7, v = (j + .3) / 7, X = x0 + (x1 - x0) * u, o = H * (t + ((x0 ? .42 : .26) - t) * u), m = H * (b + ((x0 ? .66 : .74) - b) * u); Q(g, X, o + (m - o) * v, (x1 - x0) * .07, (m - o) * .08, r() < .12 ? '#e8b53a' : '#2b2a28'); } } strich(g, 0, H * .8, W, H, 60, r); }, 'Zwei-Punkt-Perspektive, 9b'),
  baum: blatt((g, W, H, r) => { const ast = (x, y, a, l, b) => { const X = x + Math.cos(a) * l, Y = y - Math.sin(a) * l; L(g, [x, y, X, Y], '#1c1b19', b); if (b > .5) for (let i = 0; i < (b > 3 ? 3 : 2); i++) ast(X, Y, a + (r() - .5) * 1.5, l * (.62 + r() * .2), b * .6); }; ast(W * .5, H * .95, 1.57, H * .22, 8); L(g, [0, H * .95, W, H * .94], '#1c1b19', 1); }, 'Tusche, 8a'),
  gesicht: blatt((g, W, H, r) => { K(g, W * .5, H * .5, W * .3, '#cfcbc0', '#24221f', 1.4, H * .34); K(g, W * .5, H * .28, W * .33, '#2a2825', null, 1, H * .16); for (const s of [-1, 1]) { K(g, W * (.5 + s * .13), H * .48, W * .06, '#f2f0ea', '#24221f', 1.2, H * .022); K(g, W * (.5 + s * .13), H * .48, W * .024, '#1c1b19'); L(g, [W * (.5 + s * .06), H * .43, W * (.5 + s * .2), H * .42], '#24221f', 2); } L(g, [W * .5, H * .48, W * .46, H * .6, W * .52, H * .61], '#24221f', 1.4); L(g, [W * .4, H * .7, W * .5, H * .715, W * .6, H * .69], '#24221f', 2); strich(g, W * .5, H * .4, W * .78, H * .8, 90, r); }, 'Selbst, müde. 10c'),
  rad: blatt((g, W, H) => { for (const x of [.27, .73]) { K(g, W * x, H * .66, W * .19, null, '#1c1b19', 2); for (let i = 0; i < 9; i++) L(g, [W * x, H * .66, W * x + Math.cos(i * .7) * W * .19, H * .66 + Math.sin(i * .7) * W * .19], '#4a4844', .5); } L(g, [W * .27, H * .66, W * .4, H * .44, W * .66, H * .44, W * .48, H * .67, W * .27, H * .66], '#b3372c', 2.6); L(g, [W * .48, H * .67, W * .37, H * .38, W * .32, H * .38, W * .43, H * .38], '#1c1b19', 2.2); L(g, [W * .73, H * .66, W * .64, H * .36, W * .72, H * .33], '#1c1b19', 2.2); }, 'Geklaut im Mai. 7a'),
  bruecke: blatt((g, W, H, r) => { Q(g, 0, 0, W, H * .55, '#d9d6cc'); Q(g, 0, H * .7, W, H * .3, '#77756f'); for (const x of [.12, .5, .88]) Q(g, W * x - 5, H * .52, 10, H * .24, '#2a2926'); L(g, [0, H * .53, W, H * .53], '#1c1b19', 4); for (let k = 0; k < 2; k++) { const a = W * (.12 + k * .38), p = []; for (let i = 0; i <= 12; i++) p.push(a + W * .38 * i / 12, H * .52 - Math.sin(i / 12 * Math.PI) * H * .2); L(g, p, '#1c1b19', 2.4); for (let i = 1; i < 12; i++) L(g, [p[i * 2], p[i * 2 + 1], p[i * 2], H * .52], '#1c1b19', 1); } for (let i = 0; i < 26; i++) { const y = H * (.74 + r() * .24), x = r() * W; L(g, [x, y, x + 14 + r() * 20, y], 'rgba(240,238,230,.6)', 1); } }, 'Elbe, 6b'),
  quadrate: blatt((g, W, H) => { for (let j = 0; j < 12; j++) for (let i = 0; i < 9; i++) if ((i + j) % 2) { const q = (a, n) => { const t = a / n; return t + .09 * Math.sin(t * 6.283); }; Q(g, q(i, 9) * W, q(j, 12) * H, (q(i + 1, 9) - q(i, 9)) * W, (q(j + 1, 12) - q(j, 12)) * H, '#1c1b19'); } }, 'Schwindel, 11d'),
  treppe: blatt((g, W, H) => { Q(g, 0, 0, W, H, '#a5a299'); for (let i = 0; i < 11; i++) { const t = i / 11, y = H * (.96 - t * .72), x = W * (.06 + t * .4); Q(g, x, y - H * .065, W - x * 1.6, H * .066, i % 2 ? '#d9d6cc' : '#c4c0b5', '#1c1b19', 1); Q(g, x, y - H * .02, W - x * 1.6, H * .02, '#3a3835'); } L(g, [W * .04, H * .6, W * .46, H * .02], '#1c1b19', 3); }, 'Dritter Stock, 9c'),
  schuh: blatt((g, W, H, r) => { g.beginPath(); g.moveTo(W * .1, H * .66); g.quadraticCurveTo(W * .12, H * .36, W * .34, H * .34); g.quadraticCurveTo(W * .5, H * .5, W * .72, H * .54); g.quadraticCurveTo(W * .94, H * .56, W * .92, H * .68); g.closePath(); g.fillStyle = '#5a5751'; g.fill(); g.strokeStyle = '#1c1b19'; g.lineWidth = 2; g.stroke(); Q(g, W * .08, H * .66, W * .86, H * .07, '#f0eee6', '#1c1b19', 1.6, 6); for (let i = 0; i < 5; i++) L(g, [W * (.38 + i * .06), H * (.42 + i * .022), W * (.46 + i * .06), H * (.36 + i * .03)], '#f0eee6', 2.4); strich(g, W * .15, H * .45, W * .7, H * .66, 60, r); strich(g, 0, H * .75, W, H * .8, 50, r); }, 'Sport vergessen, 7d'),
  flaschen: blatt((g, W, H, r) => { Q(g, 0, H * .68, W, H * .32, '#b5b1a5'); for (const [x, b, h, c] of [[.28, .16, .5, '#3a3835'], [.5, .2, .36, '#8a877f'], [.72, .13, .58, '#5a5751']]) { g.beginPath(); g.moveTo(W * (x - b / 2), H * .8); g.lineTo(W * (x - b / 2), H * (.8 - h * .62)); g.quadraticCurveTo(W * (x - .03), H * (.8 - h * .72), W * (x - .03), H * (.8 - h)); g.lineTo(W * (x + .03), H * (.8 - h)); g.quadraticCurveTo(W * (x + .03), H * (.8 - h * .72), W * (x + b / 2), H * (.8 - h * .62)); g.lineTo(W * (x + b / 2), H * .8); g.fillStyle = c; g.fill(); L(g, [W * (x - b * .3), H * .77, W * (x - b * .3), H * (.82 - h * .6)], 'rgba(255,255,255,.55)', 2); } K(g, W * .42, H * .82, W * .07, '#c9692a', '#1c1b19', 1); strich(g, W * .3, H * .82, W, H * .9, 60, r); }, 'Stillleben mit Apfelsine, 8c'),
  spirale: blatt((g, W, H) => { const p = []; for (let i = 0; i < 300; i++) { const a = i * .13, q = i / 300 * W * .47; p.push(W / 2 + Math.cos(a) * q, H / 2 + Math.sin(a) * q * 1.2); } L(g, p, '#1c1b19', 2.6); K(g, W / 2, H / 2, 5, '#b3372c'); }, 'Ohne Lineal, 5a'),
};

// ---------------------------------------------------------------- Aushänge und Tafeln
const LEBEN = [['1928', 'geboren in Wien, als Friedrich Stowasser'], ['1948', 'Kunstakademie. Nach drei Monaten reicht es ihm.'], ['1949', 'nennt sich Hundertwasser: „Sto“ heißt slawisch hundert'], ['1953', 'malt die erste Spirale. Es bleibt nicht bei einer.'], ['1958', 'Verschimmelungsmanifest gegen gerade Linien'], ['1973', 'die ersten Baummieter ziehen in Mailand ein'], ['1985', 'Hundertwasserhaus in Wien, Boden mit Absicht krumm'], ['1999', 'unsere Schule ist fertig umgebaut. Du stehst drin.'], ['2000', 'stirbt auf See im Pazifik, begraben unter einem Tulpenbaum']];
function* leben(g, w, h) {
  grund(g, w, h, '#f3f0e6'); T(g, 'Friedensreich Hundertwasser', 28, 46, 32, TINTE, { d: 700 }); T(g, 'ein Leben ohne Lineal', w - 28, 46, 17, '#7a756a', { a: 'r', f: 'buch' }); L(g, [28, 60, w - 28, 60], '#b8945a', 3); yield; L(g, [122, 78, 122, h - 24], '#a9a498', 2);
  for (const [i, [j, t]] of LEBEN.entries()) { const y = 90 + i * 31; T(g, j, 30, y + 7, 21, '#8a5a30', { d: 700 }); K(g, 122, y, 5.5, i === 7 ? '#b3372c' : '#8a857a', '#f3f0e6', 2); T(g, t, 142, y + 6, 17, TINTE); yield; }
  const p = []; for (let a = 0; a < 24; a += .15) p.push(w - 74 + Math.cos(a) * a * 2, h - 72 + Math.sin(a) * a * 2); L(g, p, '#b3372c', 3.4);
}
const zettel = (titel, zeilen, fuss) => (g, w, h) => { grund(g, w, h, '#f7f5ee'); T(g, titel, w / 2, 26, 17, TINTE, { a: 'm', d: 700, m: w - 20 }); L(g, [14, 34, w - 14, 34], '#8d8a80', 1); zeilen.forEach((t, i) => T(g, t, 14, 52 + i * 17, 11, '#2c2f31', { m: w - 26 })); if (fuss) T(g, fuss, w - 14, h - 10, 10, '#6b675e', { a: 'r', f: 'kreide' }); };
const plakette = (oben, mitte, unten, c) => (g, w, h) => { grund(g, w, h, '#e9e8e3'); Q(g, -4, -4, w + 8, 26, c); T(g, oben, w / 2, 16, 11.5, '#fff', { a: 'm', d: 700, m: w - 12 }); T(g, mitte, w / 2, 52, 19, TINTE, { a: 'm', d: 700, m: w - 14 }); T(g, unten, w / 2, h - 12, 10, '#5a5d5f', { a: 'm', m: w - 12 }); for (const x of [6, w - 6]) for (const y of [30, h - 6]) K(g, x, y, 1.8, '#8d9296'); };

const HAUS = [[4, 'Klassen 12, Informatik 3, Atelier, Astronomie'], [3, 'Bio, Physik, Chemie, Musik, Informatik, Klassen 11'], [2, 'Sekretariat, Lehrerzimmer, Klassen 8 bis 11'], [1, 'Aula, Bibliothek, Hundertwasser, Klassen 5 bis 8'], [0, 'Mensa, Kunst, Werken, Bandraum, Schach']];
/** Übersicht im Foyer: man steht auf halber Treppe, das zeigt die rote Linie */
function uebersicht(g, w, h) { grund(g, w, h, '#f1efe8'); Q(g, -4, -4, w + 8, 44, '#3c4144'); T(g, 'Wo ist was?', 16, 29, 23, '#f3f1ea', { d: 700 }); HAUS.forEach(([e, t], i) => { const y = 74 + i * 42 + (e ? 0 : 14); Q(g, 14, y - 21, 62, 28, ETAGE[e].sockel); T(g, KURZ[e], 45, y - 1, 17, TINTE, { a: 'm', d: 700 }); T(g, t, 90, y - 1, 14.5, TINTE, { m: w - 104, d: 500 }); }); const y = 74 + 3.5 * 42 + 3; L(g, [14, y, w - 14, y], '#b3372c', 2); Q(g, w - 150, y - 9, 136, 18, '#b3372c'); T(g, 'Du bist hier, halbe Treppe', w - 82, y + 4, 10.5, '#fff', { a: 'm', d: 700 }); }

/** alle Felder: Name -> [Breite, Höhe, zeichnen(g, w, h, r)] in Bildpunkten */
const B = { leben: [720, 372, leben], uebersicht: [400, 272, uebersicht] };
for (const F of FLUR) if (F.etage < 5) for (const [i, s] of (STELLEN[F.trakt] ?? []).entries()) B[`weg_${F.id}_${i}`] = [284, 118, weg(F, s)];
for (const k in KUNST) B['bild_' + k] = [150, 200, KUNST[k]];
for (let e = 0; e < 6; e++) { B['etage_' + e] = [150, 100, etage(e)]; if (e < 5) B['podest_' + e] = [118, 84, podest(e)]; if (e < 4) B['sturz_' + e] = [300, 34, sturz(`Mittelbau  ·  ${MITTE[e]}`)]; }
Object.assign(B, {
  sturz_S: [300, 34, sturz('Südflügel  ·  Haupteingang')], sturz_N: [300, 34, sturz('Nordflügel  ·  Nordeingang')],
  willkommen: [250, 200, (g, w, h) => { grund(g, w, h, '#23282a'); T(g, 'Herzlich', w / 2, 74, 50, '#f1efe6', { a: 'm', f: 'kreide' }); T(g, 'willkommen', w / 2, 126, 44, '#f1efe6', { a: 'm', f: 'kreide', m: w - 24 }); L(g, [40, 142, 120, 146, 210, 141], '#d9b45a', 3); T(g, 'Bitte Schuhe abtreten. Ernsthaft.', w / 2, 174, 14, '#c9c6ba', { a: 'm', f: 'kreide' }); }],
  willkommen_hell: [250, 200, (g, w, h) => { grund(g, w, h, '#f3f0e6'); T(g, 'Herzlich', w / 2, 70, 48, TINTE, { a: 'm', f: 'kreide', d: 700 }); T(g, 'willkommen', w / 2, 128, 42, TINTE, { a: 'm', f: 'kreide', d: 700, m: w - 26 }); L(g, [16, 150, 70, 146, 130, 151, 190, 146, w - 16, 150], '#4f7a45', 3); for (const [x, c] of [[34, '#8a4a34'], [78, '#3f5f86'], [126, '#8a4a34'], [174, '#b8945a'], [216, '#3f5f86']]) { Q(g, x - 7, 162, 14, 22, c); L(g, [x - 8, 162, x, 152, x + 8, 162], TINTE, 1.6, true, c); } }],
  thesen: [150, 200, zettel('Thesen der Zehnten', ['1. Pausen sind zu kurz.', '2. Der Vertretungsplan irrt nie.', '3. Wer rennt, kommt auch zu spät.', '4. Freitag nach der Sechsten', '    ist heilig.', '5. Der Kopierer lebt.', '6. Ein Apfel ist kein', '    Radiergummi.'], 'Fortsetzung bis 95 folgt')],
  spind: [150, 200, zettel('Spindordnung', ['Ein Spind, ein Schloss.', 'Kein zweites Frühstück', 'über die Ferien.', '', 'Letztes Jahr: eine Banane.', 'Wir reden nicht darüber.', '', 'Schlüssel weg? Sekretariat.'], 'Der Hausmeister')],
  suche: [150, 200, zettel('Gesucht', ['Rechter Turnschuh, Gr. 47.', 'Der linke liegt in der', 'Fundkiste und ist einsam.', '', 'Hinweise bitte an die 9b,', 'erste Reihe, Fensterplatz.'], 'Finderlohn: 1 Brezel')],
  anmeldung: [284, 60, (g, w, h) => { grund(g, w, h, '#3c4144'); T(g, 'Anmeldung', 14, 32, 25, '#f3f1ea', { d: 700 }); T(g, 'Besucher tragen sich bitte ein. Lesbar.', 14, 50, 12, '#c9ccce'); }],
  plakette_1: [150, 100, plakette('STROMSPAR-WETTBEWERB', '2. Platz', 'Platz 1: der Fahrradkeller', '#5f7a4a')], plakette_2: [150, 100, plakette('UMBAU NACH HUNDERTWASSER', '1999', 'vorher: Typ Erfurt, sehr gerade', '#7a5f45')], plakette_3: [150, 100, plakette('SCHULE MIT BÄUMEN', '6 Baummieter', 'zahlen pünktlich in Sauerstoff', '#4a6a7a')],
  preis: [284, 71, (g, w, h) => { grund(g, w, h, '#3c4144'); T(g, 'Andenken', 14, 26, 19, '#f3f1ea', { d: 700 }); T(g, 'Postkarte 1 €  ·  Tasse 6 €', 14, 45, 13, '#e2e0d8'); T(g, 'Puzzle 9 €, 999 von 1 000 Teilen', 14, 62, 13, '#e2e0d8'); }],
  modell: [284, 71, (g, w, h) => { grund(g, w, h, '#f1efe8'); T(g, 'Unsere Schule, 1 : 40', 14, 28, 20, TINTE, { d: 700 }); T(g, 'Bäume im Original größer.', 14, 47, 13, '#4a4d4f'); T(g, 'Gerade Linien bitte melden.', 14, 63, 13, '#4a4d4f'); }],
});
// Zeilen von hohen nach flachen Feldern, je Zeile so viel wie passt
const G = 2048, PLATZ = {}; let HOCH = 0; { let x = 0, y = 0, z = 0; for (const [n, [w, h]] of Object.entries(B).sort((a, b) => b[1][1] - a[1][1])) { if (x + w + 4 > G) { x = 0; y += z; z = 0; } PLATZ[n] = [x + 2, y + 2, w, h]; x += w + 4; z = Math.max(z, h + 4); } HOCH = Math.ceil((y + z) / 4) * 4; }

let m = null, lauf = null;
function* malen() {
  const c = document.createElement('canvas'); c.width = G; c.height = HOCH; const g = c.getContext('2d'); g.fillStyle = '#e6e3da'; g.fillRect(0, 0, G, HOCH); yield; yield* schriften(g); let t0 = performance.now(), i = 0;
  for (const n in B) { const [x, y, w, h] = PLATZ[n]; g.save(); g.beginPath(); g.rect(x - 2, y - 2, w + 4, h + 4); g.clip(); g.translate(x, y); const s = B[n][2](g, w, h, zufall(++i * 613 + 7)); if (s?.next) while (!s.next().done) if (performance.now() - t0 > 2) { yield; t0 = performance.now(); } g.restore(); if (performance.now() - t0 > 2) { yield; t0 = performance.now(); } }
  const q = stoff('tafel').clone(); q.name = 'schule-flurtafel'; q.map = new THREE.CanvasTexture(c); q.map.colorSpace = THREE.SRGBColorSpace; q.map.anisotropy = 6; m = q;
}
/** Stoff der Tafel; gezeichnet wird beim ersten Mal, wer dazukommt, wartet auf dieselbe Zeichnung */
export function* flurtafel() { lauf ??= malen(); while (!m) { if (lauf.next().done) break; yield; } return m; }
export const kunstwerke = Object.keys(KUNST).map((k) => 'bild_' + k);
export const seite = (n) => B[n][0] / B[n][1];
/** Feld im Atlas [u0, v0, u1, v1] */
export const feld = (n) => { const [x, y, w, h] = PLATZ[n], e = .5; return [(x + e) / G, 1 - (y + h - e) / HOCH, (x + w - e) / G, 1 - (y + e) / HOCH]; };
export function haenge(b, name, x, y, z, ry, w, o = {}) {
  const h = w / seite(name), c = Math.cos(ry), s = Math.sin(ry), P = (a, e, d) => [x + c * a + s * d, y + e, z - s * a + c * d], t = o.tief ?? .02, v = o.rahmen ? t + .003 : o.ab ?? .008, a = w / 2, e = h / 2; b.quad('flurtafel', P(-a, -e, v), P(a, -e, v), P(a, e, v), P(-a, e, v), '#ffffff', feld(name));
  if (!o.rahmen) return h; const r = o.rb ?? .025, A = a + r, E = e + r, f = t + .008, S = [[-A, -E], [A, -E], [A, E], [-A, E]], I = [[-a, -e], [a, -e], [a, e], [-a, e]]; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; b.quad('lack', P(...S[i], f), P(...S[j], f), P(...I[j], f), P(...I[i], f), o.rahmen); b.quad('lack', P(...S[i], 0), P(...S[j], 0), P(...S[j], f), P(...S[i], f), o.rahmen); } return h;
}
