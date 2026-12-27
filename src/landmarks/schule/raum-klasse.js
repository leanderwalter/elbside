// Klassenzimmer der Schule: 42 Räume vom Typ klasse, dazu die Baumzimmer und Baumkammern (raum-klasse-baum.js). Sitzordnung je Raum fest vergeben, damit Nachbarn sich unterscheiden; Kleinkram würfelt b.r() (fest je Raum).
// Aussehen: weißer Putz, darunter der Sockel in der Etagenfarbe mit gerader Kante, helle Doppeltische auf dunkelroten oder grauen Gestellen, graue Schalenstühle, Klapptafel oder Whiteboard mit Beamer, Buche-Schrank. Nur das Rautenzimmer hat eine gemusterte Wand.
//   Ordnungen: reihen, ustellung, gruppen, klausur (Einzeltische), hoch (Stühle auf den Tischen), kreis (Stuhlkreis). Gänge mindestens 1,1 m, vor der Tür 1,3 m frei
//   Stoffe je Raum: lack, holz, wand, tafel, laub, Bodenschatten (alles andere legt b.ersatz zusammen) und das Tafelbild
import * as M from './moebel.js';
import { F_, ton } from './moebel-form.js';
import { seite } from './bilder.js';
import { Lage, sockel, kachelwand, aufhaengen, bilderreihe, dose, tafelbild } from './raum-klasse-lage.js';
import { FACH, fachkram } from './raum-klasse-fach.js';
import { baumzimmer, kammer } from './raum-klasse-baum.js';

const { sin, cos, min, max, PI } = Math, wahl = (b, l) => l[b.r() * l.length | 0];
const ORDNUNG = { N0B: 'gruppen', N0D: 'ustellung', S1A: 'gruppen', S1C: 'reihen', S1E: 'reihen', S1F: 'reihen', N1A: 'gruppen', N1B: 'hoch', N1C: 'reihen', N1F: 'ustellung', M1W4: 'reihen', M1O2: 'ustellung', M1O3: 'reihen', S2A: 'gruppen', S2F: 'reihen', N2A: 'klausur', N2B: 'reihen', N2C: 'klausur', N2D: 'gruppen', N2E: 'ustellung', N2F: 'kreis', M2W2: 'ustellung', M2W3: 'reihen', M2W4: 'gruppen', M2O2: 'hoch', M2O3: 'klausur', S3B: 'gruppen', S3C: 'ustellung', S3D: 'reihen', S3E: 'reihen', N3A: 'reihen', N3B: 'kreis', N3C: 'hoch', N3D: 'gruppen', N3E: 'reihen', S4C: 'klausur', S4D: 'reihen', S4E: 'gruppen' };
const WEISS = new Set(['N0D', 'S1F', 'N1C', 'M1W4', 'M1O3', 'S2A', 'N2A', 'N2F', 'M2W2', 'M2O2', 'S3C', 'S3E', 'N3B', 'N3E']), RAUTE = 'S4D'; // Räume mit Whiteboard und Beamer; die eine Rautenwand
/** Stoffe zusammenlegen und Schatten unter den Möbeln einschalten */
export const vorbereiten = (b) => { b.ersatz = { papier: 'wand', stoff: 'wand', metall: 'lack', keramik: 'lack', fliese: 'lack', glatt: 'lack', gold: 'lack' }; b.def('schatten', M.schattenStoff(), { noShadow: true }); };

// ---------------------------------------------------------------- Sitzordnungen
/** Tischreihe an (u, v), Blick h; meldet Plätze und Belegung */
export function reihe(S, u, v, h, n, o = {}) { const { b, L, R, H } = S, [x, z] = L.p(u, v), w = o.w ?? 1.3, q = M.tischreihe(b, x, R.y, z, h, { n, farbe: S.farbe, stuhl: S.stuhl, w, kram: L.W < 5 || b.r() < .4, ranzen: L.W < 5 || b.r() < .2, jacken: L.W < 5 || b.r() < .4, ...o }); for (const p of q.plaetze) H.platz({ raum: R.id, ...p }); L.nimm(...fuss(L, u, v, h, n, w), .8); L.boden.at(-1).tisch = true; return q; }
/** Grundfläche der Tischreihe im Maß des Raums */
const fuss = (L, u, v, h, n, w = 1.3) => { const l = n * (w + .02) / 2, c = Math.abs(cos(h - L.h.tafel)), s = Math.abs(sin(h - L.h.tafel)), a = l * c + .28 * s, d = l * s + .28 * c; return [u - a, u + a, v - d, v + d]; };
/** wie reihe, aber nur, wo der Boden frei ist (Tür, Pult, Baum) */
const stell = (S, u, v, h, n, o) => S.L.frei(...fuss(S.L, u, v, h, n, o?.w), true) && reihe(S, u, v, h, n, o), krumm = (S, a) => (S.b.r() - .5) * a;
/** n gleich breite Stücke quer durchs Zimmer: Mitten in u. An der Fensterseite bleibt Platz für den Heizkörper, dazwischen gleich breite Gänge */
const spalten = (W, n, w = 1.3) => { const l = W > 8 ? .55 : .3, r = W > 8 ? .55 : .06, g = (W - l - r - n * w) / (n - 1); return Array.from({ length: n }, (_, i) => l + w / 2 + i * (w + g)); };
const V0 = 2.6; // erste Reihe
const SITZ = {
  *reihen(S, o = {}) { // Doppeltische hintereinander; im Mittelbau bleibt eine Ecke hinten frei
    const { L } = S, U = spalten(L.W, L.W < 5 ? 2 : L.W < 8 ? 3 : 4), m = 3, eck = L.W > 5 && L.W < 8, d = eck ? 1.36 : 1.3, v0 = eck ? V0 + .18 : V0; /* im Eckzimmer führt der Weg zum Pult zwischen Pult und erster Reihe durch */ for (let j = 0; j < m; j++) { for (const u of U) if (L.W < 8 || o.hoch || j < m - 1 || u !== U[U.length - 1]) stell(S, u + krumm(S, .04), v0 + j * d + krumm(S, .05), L.h.tafel + krumm(S, .02), 1, o); yield; }
  },
  *hoch(S) { yield* SITZ.reihen(S, { hoch: true, kram: false, ranzen: false }); },
  *ustellung(S) { // die Schenkel schauen nach innen
    const { L } = S, W = L.W, g = W < 5 ? 0 : W < 8 ? .85 : 2.1, a0 = 1.05 + g, a1 = W - .95 - g, n = 2, l = n * 1.32, v = V0 + l / 2 - .2; for (const [u, h] of [[a0, L.h.flur], [a1, L.h.licht]]) { stell(S, u, v, h, n); yield; } stell(S, (a0 + a1) / 2, V0 + l + .42, L.h.tafel, max(1, Math.floor((a1 - a0 + .2) / 1.32))); yield;
  },
  *gruppen(S) { // vier Leute um zwei Tische
    const { L } = S, U = spalten(L.W, L.W < 5 ? 2 : 3); for (const [v, k] of [[3.15, 0], [5.4, 1]]) for (const u of U) { if (L.W > 5 && k && u === U[1]) continue; /* hinten in der Mitte bleibt Platz zum Durchgehen */ const a = krumm(S, .03), v0 = v + krumm(S, .08); if (!L.frei(u - .6, u + .6, v0 - .56, v0 + .56, true)) continue; reihe(S, u, v0 - .28, L.h.hinten + a, 1); reihe(S, u, v0 + .28, L.h.tafel + a, 1); yield; }
  },
  *klausur(S) { // einzeln, weit auseinander, auf jedem Tisch ein Blatt
    const { L, b, R } = S, U = spalten(L.W, L.W < 5 ? 3 : L.W < 8 ? 4 : 5, .65), m = L.W < 8 ? 4 : 3; for (let j = 0; j < m; j++) { const v = V0 + j * 1.2; if (v > L.D - .9) break; for (const u of U) { if (!stell(S, u, v, L.h.tafel, 1, { w: .65, kram: false, ranzen: false, jacken: false })) continue; const [x, z] = L.p(u, v + .05), [sx, sz] = L.p(u + .14, v + .05); S.blatt(b, 'blatt_klausur', x, R.y + .744, z, L.h.tafel + krumm(S, .3), .2); b.stab('lack', [sx, R.y + .75, sz - .07], [sx + .02, R.y + .75, sz + .07], .005, '#2e3f63', 3); } yield; }
    const q = L.suche('hinten', 1.5, .4, 0, .5, { wo: .8 }); if (q) for (let i = 0; i < 4; i++) { const [x, z] = q.w.P(q.a - .55 + i * .37, .16); b.box('wand', x, R.y, z, .3, .38, .17, ['#2b2e34', '#3a4c66', '#5c5f5a', '#6a3b3a'][i], { rot: q.ry + krumm(S, .4), keil: .86 }); } // die Taschen bleiben hinten
  },
  *kreis(S) {
    const { L, b, R, H } = S, k = L.W < 5, u = L.W / 2 + (k ? 0 : .1), v = k ? 4.1 : 4.2, r = k ? 1.62 : 2.05, n = k ? 11 : 15, [cx, cz] = L.p(u, v); S.mitte = [cx, cz]; for (let i = 0; i < n - 1; i++) { const a = i / n * 2 * PI + .3, q = M.schalenstuhl(b, cx + sin(a) * r, R.y, cz + cos(a) * r, a + krumm(S, .16), { farbe: S.stuhl, gestell: S.farbe, koll: false }); for (const p of q.plaetze) H.platz({ raum: R.id, ...p, art: 'schueler' }); if (i % 4 === 3) yield; } L.nimm(u - r - .3, u + r + .3, v - r - .3, v + r + .3, .3); yield;
    for (const w of ['hinten', 'flur', 'licht']) { const q = L.suche(w, 1.35, .6, 0, .78); if (q) { const [x, z] = q.w.P(q.a, .3); M.schultisch(b, x, R.y, z, q.rot, { farbe: S.farbe, kram: true }); } } // die Tische stehen am Rand
  },
};

// ---------------------------------------------------------------- Vorn: Tafel, Pult, Uhr, Waschbecken
export function* vorne(S, o = {}) {
  const { b, L, R, H, tag } = S, y = R.y, w = L.wand('vorn'), [g0, g1] = L.vorn, frei = g1 - g0, weiss = WEISS.has(R.id), bw = weiss ? min(1.2, (frei - .3) / 2) : o.bw ?? min(2, (frei - (frei > 4 ? 1.05 : .12)) / 2), bh = weiss ? bw : bw > 1.8 ? 1.05 : .95, licht0 = L.l(...w.P(g0))[0] < L.l(...w.P(g1))[0], rand = frei > bw * 2 + 1 ? .12 + (weiss ? (frei - bw * 2 - 1) * .5 : 0) : (frei - bw * 2) / 2, a = o.a ?? (licht0 ? g0 + rand + bw : g1 - rand - bw), [x, z] = w.P(a); // bw = halbe Breite; zur Fensterseite gerückt
  if (weiss) { M.whiteboard(b, x, y, z, w.rot, { w: bw * 2, h: bh, leer: true }); const [u, v] = L.l(x, z), [X, Z] = L.p(u, max(v, 2.35)); M.beamer(b, X, y + R.h, Z, L.h.tafel, { stange: .3 }); } else M.klapptafel(b, x, y, z, w.rot, { w: bw, h: bh, fluegel: .22 + b.r() * .5 }); w.zu.push({ a0: a - bw, a1: a + bw, y0: y, y1: y + 2.3, art: 'ding' }); L.nimm(...L.vor(w, a - bw, bw * 2, .3)); yield;
  const namen = o.tafel ?? (weiss ? FACH.weiss(b, tag) : FACH[tag].tafel(b)), m = w.P(a, weiss ? .045 : .141), T = tafelbild(b, { x: m[0], y: y + (weiss ? .95 : .85) + bh / 2, z: m[1], ry: w.ry }, (weiss ? bw * 2 : bw) - .06, bh - .06, namen), C = w.P(a, .95); S.lauf.push((dt) => T.update(dt));
  const lu = L.l(...w.P(a))[0], pu = o.pult?.[0] ?? min(max(L.W < 5 ? 1.2 : lu, 1.1), L.W - 1.1), pv = o.pult?.[1] ?? 1.22, [px, pz] = L.p(pu, pv), P = M.lehrerpult(b, px, y, pz, L.h.hinten + krumm(S, .06), { w: 1.4, farbe: S.farbe }); for (const p of P.plaetze) if (p.art === 'lehrer') H.platz({ raum: R.id, ...p }); L.nimm(pu - .7, pu + .7, pv - .75, pv + .4, .1); S.pult = [px, pz];
  { const u = o.pult ? null : [1.1, -1.1].map((d) => pu + (pu < L.W / 2 ? d : -d)).find((v) => v > .4 && v < L.W - .4 && L.frei(v - .22, v + .22, 1.2, 1.7)), q = u ? L.p(u, 1.45) : w.P(a - bw * .3 * (w.n[0] + w.n[1]), 1); H.platz({ raum: R.id, art: 'lehrer', x: q[0], y, z: q[1], h: L.h.hinten }); if (u) { const s = u > pu ? 1 : -1, t = min(max(u + s * .65, lu - bw + .15), lu + bw - .15); [C[0], C[1]] = L.p(L.frei(t - .2, t + .2, .6, 1) || Math.abs(t - pu) > 1 ? t : u, .8); } } yield; // die Lehrkraft steht neben dem Pult, nicht darin
  b.tu(C[0], C[1], y, 'Tafel wischen', () => { if (T.weiter()) { S.ctx.audio?.play?.('whoosh', { vol: .3 }); S.ctx.ui?.toast?.({ de: SPRUCH[T.name] ?? 'Sauber gewischt. Drunter stand schon was.' }); } }, { r: 1.15 }); yield;
  { const [ux, uz] = w.P(a, 0); M.uhr(b, ux, y + 2.42, uz, w.rot, { stunde: 7 + b.r() * 7 }); }
  const wb = L.suche('vorn', .95, .5, 0, 2, { wo: licht0 ? 1 : 0 }) ?? L.suche('flur', .95, .5, 0, 2, { wo: .3 }) ?? L.suche('hinten', .95, .5, 0, 2); if (wb) { M.waschbecken(b, wb.x, y, wb.z, wb.rot, {}); } yield;
}
const SPRUCH = { tafel_galgen: 'Drunter: Galgenmännchen. Seit den Ferien ungelöst.', tafel_vertretung: 'Gewischt. Neues Thema: leise beschäftigen.', tafel_abi: 'Noch 142 Tage. Der Rest ist Kreide.', tafel_mathe: 'Jetzt steht da Mathe. Wisch weiter.', tafel_deutsch: 'Opa lebt. Dank Komma.', tafel_englisch: 'If you had a swan. Haben wir. Im Hof.', tafel_geschichte: '1517. Das Jahr kannst du hier überall abschreiben.', tafel_geografie: 'Die Elbe. Fließt immer noch bergab.', tafel_bio: 'Pflanzenzelle. Die große wohnt im Fenster.', wb_vokabeln: 'Vokabeln. Die Hälfte davon kommt dran. Welche, sagt keiner.', wb_mathe: 'Lineare Funktionen. Das m steht für: muss man können.', whiteboard: 'Projektwoche 2019. Der Stift war nicht abwischbar.' };

// ---------------------------------------------------------------- Wände und Ränder
/** Wand mit der ersten Tür: [Wand, Türöffnung] */
const tuerwand = (L) => { const w = Object.values(L.waende).find((w) => w.zu.some((q) => q.art === 'tuer')); return [w, w?.zu.find((q) => q.art === 'tuer')]; };
export function* waende(S) {
  const { b, L, R } = S, E = R.E, y = R.y, r = b.r, alle = ['hinten', 'flur', 'licht', 'vorn'];
  if (R.id === RAUTE) { let best = null, l = 0; for (const n of ['flur', 'hinten']) { const w = L.wand(n), q = w.zu.filter((e) => e.art === 'fenster').reduce((a, e) => a + e.a1 - e.a0, 0), t = w.hi - w.lo - q * 1.6 + (w.zu.some((e) => e.art === 'tuer') ? 1.5 : 0); if (t > l) { l = t; best = n; } } S.raute = best; yield* kachelwand(b, L, best, 'raute', 1.2, 1.8); L.wand(best).voll = true; yield; }
  yield* sockel(b, L, alle.filter((n) => n !== S.raute), E.sockel, E.streifen); yield; technik(S); yield;
  // Fenster: Jalousie, selten ein Vorhang, dazu Töpfe auf der Bank
  const stil = R.id === RAUTE ? 'nichts' : wahl(b, L.W < 5 ? ['jalousie', 'jalousie', 'vorhang', 'nichts'] : ['jalousie', 'jalousie', 'nichts']), jf = wahl(b, [F_.orange, '#b4b2aa', '#a7acae']), vf = wahl(b, ['#7d8894', '#a39c8c']); let toepfe = 0; for (const n of alle) { const w = L.wand(n); for (const q of w.zu.slice()) { if (q.art !== 'fenster') continue; const l = q.a1 - q.a0, m = (q.a0 + q.a1) / 2; if (l < .75) continue; const [x, z] = w.P(m, .02);
    if (stil === 'jalousie' && r() < .8) { const N = max(1, Math.round(l / 1.5)); for (let i = 0; i < N; i++) { const [X, Z] = w.P(q.a0 + l * (i + .5) / N, .015), zu = wahl(b, [.15, .2, .35, .5]); M.jalousie(b, X, q.y0, Z, w.rot, { w: l / N - .03, h: q.y1 - q.y0 + .04, zu: L.D * L.W > 45 ? min(zu, .3) : zu, farbe: jf }); } }
    else if (stil === 'vorhang' && w.n && L.wandfrei(w, q.a0 - .34, q.a0 - .03, y + .1, y + 2.8) && L.wandfrei(w, q.a1 + .03, q.a1 + .34, y + .1, y + 2.8)) { M.vorhang(b, x, y, z, w.rot, { w: l + .7, h: 2.8, offen: 1 - .72 / (l + .7), farbe: vf }); w.zu.push({ a0: q.a0 - .36, a1: q.a0, y0: y, y1: y + 2.9, art: 'ding' }, { a0: q.a1, a1: q.a1 + .36, y0: y, y1: y + 2.9, art: 'ding' }); }
    if (toepfe < (L.W < 5 ? 2 : 1) && l > 1.1 && r() < .5 && q.y0 > y + .6) { const [X, Z] = w.P(q.a0 + .25 + r() * (l - .5), .04); M.zimmerpflanze(b, X, q.y0 + .008, Z, w.rot, { art: wahl(b, ['kaktus', 'bogenhanf', 'bogenhanf']), h: .28 + r() * .12, topf: wahl(b, ['#8f5b45', '#d9d5ca', '#6f7577']), koll: false }); toepfe++; } yield; } }
}
/** Schalter und Steckdosen an der Tür, Kabelkanal hinter dem Pult, Lautsprecher, Rauchmelder */
function technik(S) {
  const { b, L, R } = S, D = '#3a3c3f', [tw, tq] = tuerwand(L), auf = (w, a, h, n = 1) => { for (let i = 0; i < n; i++) { const e = a + i * .081; dose(b, L, w, e, h, .08, .08, .012); dose(b, L, w, e, h, .036, .036, .0145, D); } };
  if (tw) { for (const a of [tq.a1 + .1, tq.a0 - .1]) { if (!L.wandfrei(tw, a - .06, a + .06, R.y + .2, R.y + 1.2)) continue; dose(b, L, tw, a, 1.08, .08, .08, .012); dose(b, L, tw, a, 1.08, .054, .056, .017, '#fbfaf6'); auf(tw, a, .3); tw.zu.push({ a0: a - .06, a1: a + .06, y0: R.y + .95, y1: R.y + 1.2, art: 'ding' }); break; } const q = L.suche(tw, .3, 0, 2.38, 2.62, { wo: .9 }); if (q) { dose(b, L, tw, q.a, 2.5, .26, .18, .08, '#e4e2da'); dose(b, L, tw, q.a, 2.5, .21, .13, .083, '#8d8f8e'); } }
  { const w = L.wand('vorn'), [g0, g1] = L.vorn, a0 = max(g0, w.lo) + .06, a1 = min(g1, w.hi) - .06, l = a1 - a0; dose(b, L, w, (a0 + a1) / 2, .34, l, .1, .05, '#e9e7df'); for (const t of [.22, .7]) for (const k of [0, 1]) { dose(b, L, w, a0 + l * t + k * .09, .34, .076, .076, .056); dose(b, L, w, a0 + l * t + k * .09, .34, .036, .036, .058, D); } }
  for (const [n, t] of [['hinten', .3], ['flur', .75]]) { const w = L.wand(n), a = w.lo + (w.hi - w.lo) * t; if (!w.voll && L.wandfrei(w, a - .1, a + .2, R.y + .2, R.y + .4)) auf(w, a, .3, 2); }
  { const [x, z] = L.p(L.W * .5 + .35, L.D * .5 + .3), y = R.y + R.h; b.dreh('lack', x, z, [[0, y - .05], [.035, y - .05], [.052, y - .032], [.055, y]], 12, '#f3f2ed'); }
}
/** Dreiecke bisher: volle Zimmer verzichten auf Zugaben */
const dreiecke = (b) => { let n = 0; for (const q of b.T.values()) n += q.i.length / 3; return n; };
/** Schränke, Haken, Papierkorb, Aushänge, Bilder: was noch frei ist */
export function* raender(S) {
  const { b, L, R, tag } = S, y = R.y, r = b.r, [tw, tq] = tuerwand(L), wo = tw ? ((tq.a0 + tq.a1) / 2 - tw.lo) / (tw.hi - tw.lo) : .5, nah = { wo };
  { const s = L.suche('hinten', 1.02, .5, 0, 1.95) ?? L.suche('flur', 1.02, .5, 0, 1.95); if (s) M.schrank(b, s.x, y, s.z, s.rot, { w: 1, k: 'lack', farbe: '#c9ae88', tuer: '#d0b690' }); } yield;
  if (r() < .7 && dreiecke(b) < 5300) { const g = L.suche('hinten', 1.25, .32, 0, 1.75) ?? L.suche('flur', 1.25, .32, 0, 1.75); if (g) M.garderobe(b, g.x, y, g.z, g.rot, { w: 1.2, haken: 6, voll: L.W < 5 ? .5 : .35, bank: false }); } yield;
  { const p = L.suche('flur', 1.08, .34, 0, .66, nah) ?? L.suche('hinten', 1.08, .34, 0, .66) ?? L.suche('vorn', 1.08, .34, 0, .66), e = p ?? L.suche('flur', .32, .32, 0, .4) ?? L.suche('hinten', .32, .32, 0, .4) ?? L.suche('vorn', .32, .32, 0, .4); if (e) { const [x, z] = e.w.P(e.a, .19); M.papierkorb(b, x, y, z, e.rot, { art: p && dreiecke(b) < 6500 ? 'trio' : 'papier' }); } } yield;
  if (r() < .5 && dreiecke(b) < 5700) { const t = L.suche('hinten', .5, .5, 0, 1.6) ?? L.suche('licht', .5, .5, 0, 1.6); if (t) { const [x, z] = t.w.P(t.a, .27); M.zimmerpflanze(b, x, y, z, t.rot, { art: wahl(b, ['gummibaum', 'palme']), h: 1.1 + r() * .3, topf: '#d9d5ca' }); } } yield;
  // Aushang neben der Tür: Stundenplan, Hausordnung
  if (tw) { if (!tw.voll) { aufhaengen(L, tw, 'stundenplan', .5, 1.6, { ...nah, kipp: 0 }); if (r() < .6) aufhaengen(L, tw, wahl(b, ['hausordnung', 'vertretungsplan', 'flucht_' + min(5, R.etage)]), .34, 1.6, { ...nah, kipp: 0 }); } aufhaengen(L, tw, wahl(b, ['tafeldienst', 'handy', 'nicht_rennen', 'essen_verboten', 'ruhe']), .24, 1.55, nah); } yield;
  if (r() < .8) { const q = L.suche('hinten', 1.25, 0, 1.05, 2) ?? L.suche('flur', 1.25, 0, 1.05, 2); if (q && !q.w.voll) M.pinnwand(b, q.x, y, q.z, q.rot, { w: 1.2, h: .85, y: 1.1, zettel: 8 }); } yield;
  // Schülerarbeiten: gleich große schwarze Rahmen in einer Reihe, je Reihe ein Format
  const arten = [S.kunst.filter((n) => seite(n) < .9), S.kunst.filter((n) => seite(n) > 1.2), S.kunst.filter((n) => Math.abs(seite(n) - 1) < .1)]; let k = r() * 3 | 0; for (const [wd, n] of L.W < 5 ? [['hinten', 4], ['flur', 3]] : [['hinten', 5], ['flur', 4], ['vorn', 3], ['licht', 2]]) { const w = L.wand(wd), a = arten[k++ % 3]; if (w.voll) continue; const h = bilderreihe(L, w, a.slice(0, n), [.36, .5, .4][(k - 1) % 3], 1.68, { rahmen: r() < .8 ? '#1a1b1d' : '#8a7357' }); a.splice(0, h); yield; }
}

const KUNST = ['kunst_spirale', 'kunst_zwiebeltuerme', 'kunst_baumfenster', 'kunst_schwalbe', 'kunst_schwan', 'kunst_elbnacht', 'kunst_kaethe', 'kunst_katze', 'kunst_f17', 'kunst_fische', 'kunst_regentag', 'kunst_sonne', 'kunst_vonoben', 'kunst_dampfer', 'kunst_blumen', 'kunst_eule', 'kunst_planeten', 'kunst_hausmitaugen', 'kunst_schnecke', 'kunst_fahrrad', 'kunst_drache', 'kunst_lebensbaum', 'kunst_gesichter', 'kunst_bruecke', 'kunst_pferd'];
/** Arbeitszettel eines Raums */
export function start(b, R, H) { vorbereiten(b); const L = new Lage(b, R), K = KUNST.slice(); for (let i = K.length - 1; i > 0; i--) { const j = b.r() * (i + 1) | 0; [K[i], K[j]] = [K[j], K[i]]; } return { b, R, H, L, ctx: H.ctx, tag: R.tag, kunst: K, lauf: [], farbe: wahl(b, ['rot', 'rot', 'grau']), stuhl: wahl(b, [F_.schale, F_.schale, '#a9adad', ton(F_.schale, 1.06)]), blatt: (B, n, x, y, z, ry, w) => FACH.liegend(B, n, x, y, z, ry, w) }; }
export const ende = (S) => ({ update(dt, nah) { for (const f of S.lauf) f(dt, nah); }, weg() { for (const f of S.weg ?? []) f(); } });

function* klasse(b, R, H) {
  const S = start(b, R, H); if (R.tag === 'baum') { yield* baumzimmer(S); return ende(S); } yield;
  yield* vorne(S); yield* SITZ[ORDNUNG[R.id] ?? 'reihen'](S); yield* waende(S); yield* fachkram(S); yield* raender(S); return ende(S);
}
export const typen = { klasse, *baumkammer(b, R, H) { const S = start(b, R, H); yield* kammer(S); return ende(S); } };
export { SITZ };
