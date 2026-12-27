// Klassenzimmer der Hundertwasserschule: 42 Räume vom Typ klasse, dazu die Baumzimmer und Baumkammern (raum-klasse-baum.js). Sitzordnung je Raum fest vergeben, damit Nachbarn sich unterscheiden; Farben, Wände und Kleinkram würfelt b.r() (fest je Raum).
//   Ordnungen: reihen, ustellung, gruppen, bogen, klausur, hoch (Stühle auf den Tischen), kreis (Stuhlkreis), atelier (Gruppen und Staffeleien)
//   Stoffe je Raum: lack, holz, wand, tafel, laub, Bodenschatten (alles andere legt b.ersatz zusammen) und das Kreidebild
import * as M from './moebel.js';
import { ton } from '../lib-hundert.js';
import { Lage, wellenband, kachelwand, aufhaengen, girlande, wimpel, tafelbild } from './raum-klasse-lage.js';
import { FACH, fachkram } from './raum-klasse-fach.js';
import { baumzimmer, kammer } from './raum-klasse-baum.js';

const { sin, cos, min, max, PI, asin } = Math, wahl = (b, l) => l[b.r() * l.length | 0];
const ORDNUNG = { N0B: 'atelier', N0D: 'ustellung', S1A: 'gruppen', S1C: 'reihen', S1E: 'bogen', S1F: 'reihen', N1A: 'gruppen', N1B: 'hoch', N1C: 'gruppen', N1F: 'ustellung', M1W4: 'gruppen', M1O2: 'ustellung', M1O3: 'reihen', S2A: 'bogen', S2F: 'reihen', N2A: 'klausur', N2B: 'reihen', N2C: 'klausur', N2D: 'gruppen', N2E: 'ustellung', N2F: 'kreis', M2W2: 'ustellung', M2W3: 'reihen', M2W4: 'bogen', M2O2: 'hoch', M2O3: 'klausur', S3B: 'gruppen', S3C: 'ustellung', S3D: 'bogen', S3E: 'reihen', N3A: 'reihen', N3B: 'kreis', N3C: 'hoch', N3D: 'gruppen', N3E: 'reihen', S4C: 'klausur', S4D: 'reihen', S4E: 'bogen' };
/** Stoffe zusammenlegen und Schatten unter den Möbeln einschalten */
export const vorbereiten = (b) => { b.ersatz = { papier: 'wand', stoff: 'wand', metall: 'lack', keramik: 'lack', fliese: 'lack', glatt: 'lack', gold: 'lack' }; b.def('schatten', M.schattenStoff(), { noShadow: true }); };

// ---------------------------------------------------------------- Sitzordnungen
/** Tischreihe an (u, v), Blick h; meldet Plätze und Belegung */
export function reihe(S, u, v, h, n, o = {}) { const { b, L, R, H } = S, [x, z] = L.p(u, v), w = o.w ?? 1.3, q = M.tischreihe(b, x, R.y, z, h, { n, farbe: S.farbe, stuhl: S.stuhl, holz: S.holz, w, kram: L.W < 8 || b.r() < (S.tag === 'geografie' ? .3 : .5), ranzen: L.W < 8 || b.r() < .2, ...o }); for (const p of q.plaetze) H.platz({ raum: R.id, ...p }); const l = n * (w + .02) / 2, c = Math.abs(cos(h - L.h.tafel)), s = Math.abs(sin(h - L.h.tafel)), a = l * c + .28 * s, d = l * s + .28 * c; L.nimm(u - a, u + a, v - d, v + d, .8); return q; }
const V0 = 2.6; // erste Reihe
const SITZ = {
  *reihen(S, o = {}) { // Blöcke nebeneinander, dazwischen Gang
    const { L } = S, bl = L.W < 5 ? [2] : L.W < 8 ? wahl(S.b, [[2, 1], [1, 2], [1, 1, 1]]) : o.hoch ? [2, 1] : wahl(S.b, [[1, 2], [1, 1, 1], [2, 1]]), br = bl.reduce((a, n) => a + n * 1.32, 0), gang = min(L.W > 8 ? 1.7 : 1.15, (L.W - br) / (bl.length + 1) + .08), rand = (L.W - br - gang * (bl.length - 1)) / 2, m = max(2, min(L.W < 5 ? 3 + (S.b.r() < .4) : L.W < 8 ? 4 : 3, 1 + Math.floor((L.D - V0 - 1.1) / 1.18)));
    for (let j = 0; j < m; j++) { let u = rand; for (const n of bl) { const l = n * 1.32; reihe(S, u + l / 2 + (S.b.r() - .5) * .05, V0 + j * 1.18 + (S.b.r() - .5) * .06, S.L.h.tafel + (S.b.r() - .5) * .03, n, o); u += l + gang; yield; } }
  },
  *hoch(S) { yield* SITZ.reihen(S, { hoch: true, kram: false, ranzen: false }); },
  *ustellung(S) {
    const { L } = S, W = L.W, g = W < 5 ? 0 : W < 8 ? .85 : 2.1, a0 = 1.02 + g, a1 = W - 1.02 - g, n = L.D > 6.9 || W < 5 ? 2 : 2, l = n * 1.32, v = V0 + l / 2 - .2; reihe(S, a0, v, L.h.flur, n); yield; reihe(S, a1, v, L.h.licht, n); yield; // die Schenkel schauen nach innen
    const vb = V0 + l + .42, breit = a1 - a0, m = max(1, Math.floor((breit + .2) / 1.32)); reihe(S, W / 2, vb, L.h.tafel, m); yield; if (W > 8) { reihe(S, W / 2, V0 + .5, L.h.tafel, 1); yield; }
  },
  *gruppen(S) {
    const { L, b } = S, G = L.W < 5 ? [[1.05, 3.2], [3.3, 3.75], [1.05, 5.55]] : L.W < 8 ? [[1.35, 3.3], [3.75, 3.7], [1.6, 5.6], [4.2, 5.75]] : [[1.5, 3.2], [4.1, 3.5], [6.6, 3.1], [2.6, 5.5], [5.4, 5.6]];
    for (const [u, v] of G) { if (v > L.D - 1.1) continue; const h = L.h.tafel + (b.r() - .5) * .3 + (L.W > 5 && b.r() < .4 ? PI / 2 : 0), s = L.l2(-sin(h), -cos(h)); reihe(S, u - s[0] * .28, v - s[1] * .28, h, 1); reihe(S, u + s[0] * .28, v + s[1] * .28, h + PI, 1); yield; }
  },
  *bogen(S) { // zwei Bögen um die Tafel; im schmalen Zimmer zur Fensterseite gerückt, damit der Gang an der Tür frei bleibt
    const { L } = S, um = L.W < 5 ? 1.95 : (L.l(...L.waende.vorn.P((L.vorn[0] + L.vorn[1]) / 2))[0] * .3 + L.W * .7 * .5 + L.W * .15), k = L.W < 5 ? [[.6, 2, .74], [.6, 3.45, .74]] : [[.2, 2.75, 2.4], [.2, 4.3, 2.5]]; for (const [vm, r, halb] of k) { const w = asin(min(.96, halb / r)), n = max(2, Math.floor(w * 2 * r / 1.36) + (L.W < 5 ? 0 : 1)); for (let i = 0; i < n; i++) { const a = (n === 1 ? 0 : -1 + 2 * i / (n - 1)) * w * .98, u = um + sin(a) * r, v = vm + cos(a) * r; if (u < .75 || u > L.W - .75 || v > L.D - .85) continue; const [mx, mz] = L.p(u, v); if (S.R.tueren.some((t) => Math.hypot(t.x - t.n[0] * .6 - mx, t.z - t.n[1] * .6 - mz) < 1.4) || S.pult && Math.hypot(S.pult[0] - mx, S.pult[1] - mz) < 1.3) continue; const d = [um - u, vm - v], [x, z] = [L.U[0] * d[0] + L.N[0] * d[1], L.U[1] * d[0] + L.N[1] * d[1]]; reihe(S, u, v, Math.atan2(-x, -z), 1); yield; } }
  },
  *klausur(S) { // einzeln, weit auseinander, auf jedem Tisch ein Blatt
    const { L, b, R } = S, n = L.W < 5 ? 3 : L.W < 8 ? 4 : 5, m = L.W < 8 ? 4 : 3, d = (L.W - 1.3) / (n - 1); for (let j = 0; j < m; j++) { const v = V0 + j * 1.2; if (v > L.D - .9) break; for (let i = 0; i < n; i++) { const u = .65 + i * d; reihe(S, u, v, L.h.tafel, 1, { w: .65, kram: false, ranzen: false }); const [x, z] = L.p(u, v + .05), blatt = [x, R.y + .744, z]; S.blatt(b, 'blatt_klausur', ...blatt, L.h.tafel + (b.r() - .5) * .3, .2); b.stab('lack', [x + .13, R.y + .75, z - .08], [x + .15, R.y + .75, z + .06], .005, '#24458f', 3); } yield; }
    const q = L.suche('hinten', 1.5, .4, 0, .5, { wo: .8 }); if (q) for (let i = 0; i < 4; i++) { const [x, z] = q.w.P(q.a - .55 + i * .37, .16), c = wahl(b, ['#b5342c', '#2f6db0', '#e0a81e', '#3c8a4e', '#7a4a94']); b.box('wand', x, R.y, z, .3, .38, .17, c, { rot: q.ry + (b.r() - .5) * .4, keil: .86 }); } // die Taschen bleiben hinten
  },
  *kreis(S) {
    const { L, b, R, H } = S, k = L.W < 5, u = k ? L.W / 2 : L.W / 2 + .1, v = k ? 4.1 : 4.2, r = k ? 1.62 : 2.05, n = k ? 11 : 15, [cx, cz] = L.p(u, v); S.mitte = [cx, cz]; for (let i = 0; i < n; i++) { if (i === n - 1) continue; const a = i / n * 2 * PI + .3, x = cx + sin(a) * r, z = cz + cos(a) * r, q = M.schalenstuhl(b, x, R.y, z, a + (b.r() - .5) * .16, { farbe: i % 3 ? S.stuhl : wahl(b, ['#d9a92e', '#4f7fa8', '#b5483a']), gestell: S.farbe, koll: false }); for (const p of q.plaetze) H.platz({ raum: R.id, ...p, art: 'schueler' }); if (i % 4 === 3) yield; } L.nimm(u - r - .3, u + r + .3, v - r - .3, v + r + .3, .3);
    M.teppich(b, cx, R.y, cz, 0, { w: k ? 1.9 : 2.5, d: k ? 1.9 : 2.5, art: 'rund' }); yield; for (const w of ['hinten', 'flur', 'licht']) { const q = L.suche(w, 1.35, .6, 0, .78); if (q) { const [x, z] = q.w.P(q.a, .3); M.schultisch(b, x, R.y, z, q.rot, { farbe: S.farbe, kram: true }); } } // die Tische stehen am Rand
  },
  *atelier(S) { const { L } = S; for (const [u, v] of [[1.15, 3.1], [1.15, 5.3]]) { reihe(S, u, v - .28, L.h.hinten, 1); reihe(S, u, v + .28, L.h.tafel, 1); yield; } },
};

// ---------------------------------------------------------------- Vorn: Tafel, Pult, Uhr, Waschbecken
export function* vorne(S, o = {}) {
  const { b, L, R, H, tag } = S, y = R.y, w = L.wand('vorn'), [g0, g1] = L.vorn, frei = g1 - g0, bw = o.bw ?? min(2, (frei - (frei > 4 ? 1.05 : .12)) / 2), bh = bw > 1.8 ? 1.05 : .95, licht0 = L.l(...w.P(g0))[0] < L.l(...w.P(g1))[0], rand = frei > bw * 2 + 1 ? .12 : (frei - bw * 2) / 2, a = o.a ?? (licht0 ? g0 + rand + bw : g1 - rand - bw), [x, z] = w.P(a); // zur Fensterseite gerückt
  M.klapptafel(b, x, y, z, w.rot, { w: bw, h: bh, fluegel: .22 + b.r() * .5 }); w.zu.push({ a0: a - bw, a1: a + bw, y0: y, y1: y + 2.3, art: 'ding' }); L.nimm(...L.vor(w, a - bw, bw * 2, .3)); yield;
  const namen = o.tafel ?? FACH[tag].tafel(b), m = w.P(a, .141), T = tafelbild(b, { x: m[0], y: y + .85 + bh / 2, z: m[1], ry: w.ry }, bw - .06, bh - .06, namen), C = w.P(a, .95); S.lauf.push((dt) => T.update(dt));
  const lu = L.l(...w.P(a))[0], pu = o.pult?.[0] ?? min(max(L.W < 5 ? 1.2 : lu, 1.1), L.W - 1.1), pv = o.pult?.[1] ?? 1.22, [px, pz] = L.p(pu, pv), P = M.lehrerpult(b, px, y, pz, L.h.hinten + (b.r() - .5) * .1, { w: 1.4, farbe: S.farbe === 'gruen' ? 'grau' : 'gruen' }); for (const p of P.plaetze) if (p.art === 'lehrer') H.platz({ raum: R.id, ...p }); L.nimm(pu - .7, pu + .7, pv - .75, pv + .4, .1); S.pult = [px, pz];
  { const u = o.pult ? null : [1.1, -1.1].map((d) => pu + (pu < L.W / 2 ? d : -d)).find((v) => v > .4 && v < L.W - .4 && L.frei(v - .22, v + .22, 1.2, 1.7)), q = u ? L.p(u, 1.45) : w.P(a - bw * .3 * (w.n[0] + w.n[1]), 1); H.platz({ raum: R.id, art: 'lehrer', x: q[0], y, z: q[1], h: L.h.hinten }); if (u) { const s = u > pu ? 1 : -1, t = min(max(u + s * .65, lu - bw + .15), lu + bw - .15); [C[0], C[1]] = L.p(L.frei(t - .2, t + .2, .6, 1) || Math.abs(t - pu) > 1 ? t : u, .8); } } yield; // die Lehrkraft steht neben dem Pult, nicht darin
  b.tu(C[0], C[1], y, 'Tafel wischen', () => { if (T.weiter()) { S.ctx.audio?.play?.('whoosh', { vol: .3 }); S.ctx.ui?.toast?.({ de: SPRUCH[T.name] ?? 'Sauber gewischt. Drunter stand schon was.' }); } }, { r: 1.15 }); yield;
  { const [ux, uz] = w.P(a, 0); M.uhr(b, ux, y + 2.42, uz, w.rot, { stunde: 7 + b.r() * 7 }); }
  const wb = L.suche('vorn', .95, .5, 0, 2, { wo: licht0 ? 1 : 0 }) ?? L.suche('flur', .95, .5, 0, 2, { wo: .3 }) ?? L.suche('hinten', .95, .5, 0, 2); if (wb) { M.waschbecken(b, wb.x, y, wb.z, wb.rot, {}); } yield;
}
const SPRUCH = { tafel_galgen: 'Drunter: Galgenmännchen. Seit den Ferien ungelöst.', tafel_vertretung: 'Gewischt. Neues Thema: leise beschäftigen.', tafel_abi: 'Noch 142 Tage. Der Rest ist Kreide.', tafel_mathe: 'Jetzt steht da Mathe. Wisch weiter.', tafel_deutsch: 'Opa lebt. Dank Komma.', tafel_englisch: 'If you had a swan. Haben wir. Im Hof.', tafel_geschichte: '1517. Das Jahr kannst du hier überall abschreiben.', tafel_geografie: 'Die Elbe. Fließt immer noch bergab.', tafel_bio: 'Pflanzenzelle. Die große wohnt im Fenster.', tafel_musik: 'Noten. Zum Glück keine Zensuren.' };

// ---------------------------------------------------------------- Wände und Ränder
export function* waende(S) {
  const { b, L, R, tag } = S, E = R.E, y = R.y, r = b.r, alle = ['hinten', 'flur', 'licht', 'vorn'];
  if (tag === 'raute') { let best = null, l = 0; for (const n of ['flur', 'hinten']) { const w = L.wand(n), q = w.zu.filter((e) => e.art === 'fenster').reduce((a, e) => a + e.a1 - e.a0, 0), t = w.hi - w.lo - q * 1.6 + (w.zu.some((e) => e.art === 'tuer') ? 1.5 : 0); if (t > l) { l = t; best = n; } } S.raute = best; yield* kachelwand(b, L, best, 'raute', 1.2, 1.8); L.wand(best).voll = true; yield; }
  const art = tag === 'raute' ? 'fuss' : wahl(b, ['welle', 'welle', 'huegel', 'fuss', 'bunt']), ph = r() * 6, f1 = wahl(b, [E.sockel, E.sockel, '#d9942f', '#5f9a4e', '#4681b8', '#c4473a', '#8d63a6', '#d0a93a']), W = alle.filter((n) => n !== S.raute), welle = (h, a, k = 1.3) => (s) => h + a * (sin(s * k + ph) + .5 * sin(s * k * 2.3 + ph * 2)); // Klassen streichen ihre Wände selbst
  if (art === 'welle') { yield* wellenband(b, L, W, ton(f1, .62), welle(.98, .09), {}); yield* wellenband(b, L, W, f1, welle(.9, .09), { ab: .009 }); }
  else if (art === 'huegel') { yield* wellenband(b, L, W, ton(f1, 1.05), welle(.82, .2, .8)); yield* wellenband(b, L, W, ton(f1, .66), welle(.5, .16, 1.1), { ab: .009 }); }
  else if (art === 'fuss') yield* wellenband(b, L, W, f1, welle(.42, .05, 1.8));
  else { const F = ['#c4473a', '#d9942f', '#d0b13a', '#5f9a4e', '#4681b8']; for (let i = 0; i < 5; i++) yield* wellenband(b, L, ['hinten'], F[i], welle(1.16 - i * .2, .06), { ab: .006 + i * .002 }); yield* wellenband(b, L, ['flur', 'licht', 'vorn'].filter((n) => n !== S.raute), F[4], welle(.36, .06)); }
  yield;
  // Fenster: Jalousie, Vorhang oder nichts, dazu Töpfe auf der Bank
  const stil = tag === 'raute' ? 'jalousie' : wahl(b, ['vorhang', 'jalousie', 'nichts', 'vorhang']), vf = wahl(b, ['#24458f', '#d0902a', '#8a3a30', '#3f7a5a']); let toepfe = 0; for (const n of alle) { const w = L.wand(n); for (const q of w.zu.slice()) { if (q.art !== 'fenster') continue; const l = q.a1 - q.a0, m = (q.a0 + q.a1) / 2; if (l < .75) continue; const [x, z] = w.P(m, .02);
    if (stil === 'jalousie' && r() < .75) { const N = max(1, Math.round(l / 1.5)); for (let i = 0; i < N; i++) { const [X, Z] = w.P(q.a0 + l * (i + .5) / N, .015), zu = wahl(b, [.2, .35, .5, .9]); M.jalousie(b, X, q.y0, Z, w.rot, { w: l / N - .03, h: q.y1 - q.y0 + .04, zu: L.D * L.W > 45 ? min(zu, .4) : zu, farbe: '#e8870f' }); } }
    else if (stil === 'vorhang' && w.n && L.wandfrei(w, q.a0 - .34, q.a0 - .03, y + .1, y + 2.8) && L.wandfrei(w, q.a1 + .03, q.a1 + .34, y + .1, y + 2.8)) { M.vorhang(b, x, y, z, w.rot, { w: l + .7, h: 2.8, offen: 1 - .72 / (l + .7), farbe: vf }); w.zu.push({ a0: q.a0 - .36, a1: q.a0, y0: y, y1: y + 2.9, art: 'ding' }, { a0: q.a1, a1: q.a1 + .36, y0: y, y1: y + 2.9, art: 'ding' }); }
    if (toepfe < 2 && l > 1.1 && r() < .5 && q.y0 > y + .6) { const [X, Z] = w.P(q.a0 + .25 + r() * (l - .5), .04); M.zimmerpflanze(b, X, q.y0 + .008, Z, w.rot, { art: wahl(b, ['kaktus', 'bogenhanf', 'kaktus']), h: .28 + r() * .12, topf: wahl(b, ['#a8553a', '#2f8f7a', '#28508f', '#d0902a']), koll: false }); toepfe++; } yield; } }
}
/** Schränke, Haken, Papierkorb, Aushänge, Bilder: was noch frei ist */
export function* raender(S) {
  const { b, L, R, tag } = S, y = R.y, r = b.r, ein = (f, q, o) => q && (f(b, q.x, y, q.z, q.rot, o), q);
  const g = L.suche('hinten', 1.25, .32, 0, 1.75) ?? L.suche('flur', 1.25, .32, 0, 1.75); if (g) M.garderobe(b, g.x, y, g.z, g.rot, { w: 1.2, haken: 5, voll: .6, bank: false }); yield;
  const p = L.suche('flur', .32, .32, 0, .4, { wo: r() }) ?? L.suche('hinten', .32, .32, 0, .4) ?? L.suche('vorn', .32, .32, 0, .4); if (p) { const [x, z] = p.w.P(p.a, .17); M.papierkorb(b, x, y, z, p.rot, {}); } yield;
  if (r() < .75) { const s = L.suche('hinten', .92, .5, 0, 1.95) ?? L.suche('flur', .92, .5, 0, 1.95); if (s) M.schrank(b, s.x, y, s.z, s.rot, { w: .9, farbe: wahl(b, ['#d9d4c6', '#c9cfcf', '#b9c8b4', '#d8c79a']), tuer: wahl(b, [null, '#c4473a', '#4681b8', '#d9942f', '#5f9a4e', '#8d63a6']) }); } yield;
  if (r() < .6) { const t = L.suche('hinten', .5, .5, 0, 1.6) ?? L.suche('licht', .5, .5, 0, 1.6); if (t) { const [x, z] = t.w.P(t.a, .27); M.zimmerpflanze(b, x, y, z, t.rot, { art: wahl(b, ['gummibaum', 'palme']), h: 1.15 + r() * .35 }); } } yield;
  // Aushang neben der Tür: Stundenplan, Hausordnung, Pinnwand
  const tw = Object.values(L.waende).find((w) => w.zu.some((q) => q.art === 'tuer')), tq = tw.zu.find((q) => q.art === 'tuer'), wo = ((tq.a0 + tq.a1) / 2 - tw.lo) / (tw.hi - tw.lo), nah = { wo }; if (!tw.voll) { aufhaengen(L, tw, 'stundenplan', .52, 1.62, { ...nah, kipp: 0 }); if (r() < .6) aufhaengen(L, tw, wahl(b, ['hausordnung', 'vertretungsplan', 'flucht_' + min(5, R.etage)]), .42, 1.65, nah); } aufhaengen(L, tw, wahl(b, ['tafeldienst', 'handy', 'nicht_rennen', 'essen_verboten', 'ruhe']), .3, 1.55, nah); yield;
  if (r() < .7) { const q = L.suche('hinten', 1.25, 0, 1.05, 2) ?? L.suche('flur', 1.25, 0, 1.05, 2); if (q && !q.w.voll) M.pinnwand(b, q.x, y, q.z, q.rot, { w: 1.2, h: .85, y: 1.1, zettel: 9 }); } yield;
  // Schülerbilder: gerahmt, geklebt, schief
  if (L.W > 8) S.kunst.splice(0, 3).forEach((n, k) => aufhaengen(L, 'vorn', n, [1.05, .8, .95][k], [1.75, 1.6, 1.8][k], { rahmen: ['#1a1b1d', '#c79a3e', '#28508f'][k], luft: .12, kipp: 0, wo: .5 })); // breite Säle: neben der Tafel bleibt sonst eine kahle Wand
  const K = S.kunst; let i = r() * K.length | 0, n = tag === 'kunst' ? 12 : L.W > 8 ? 8 : 6; const satz = r() < .5; for (let v = 0; n > 0 && v < 14; v++) { const name = K[i++ % K.length], wd = wahl(b, ['hinten', 'flur', 'licht', 'hinten']), w = L.wand(wd); if (w.voll) continue; if (aufhaengen(L, w, name, satz ? .46 : .36 + r() * .26, satz ? 1.72 : 1.6 + r() * .4, { rahmen: r() < .6 ? wahl(b, ['#1a1b1d', '#c79a3e', '#b5342c', '#28508f', '#efeeea']) : null, luft: .05 })) n--; if (v % 3 === 2) yield; }
}

const KUNST = ['kunst_spirale', 'kunst_zwiebeltuerme', 'kunst_baumfenster', 'kunst_schwalbe', 'kunst_schwan', 'kunst_elbnacht', 'kunst_kaethe', 'kunst_katze', 'kunst_f17', 'kunst_fische', 'kunst_regentag', 'kunst_sonne', 'kunst_vonoben', 'kunst_dampfer', 'kunst_blumen', 'kunst_eule', 'kunst_planeten', 'kunst_hausmitaugen', 'kunst_schnecke', 'kunst_fahrrad', 'kunst_drache', 'kunst_lebensbaum', 'kunst_gesichter', 'kunst_bruecke', 'kunst_pferd'];
/** Arbeitszettel eines Raums */
export function start(b, R, H) { vorbereiten(b); const L = new Lage(b, R), K = KUNST.slice(); for (let i = K.length - 1; i > 0; i--) { const j = b.r() * (i + 1) | 0; [K[i], K[j]] = [K[j], K[i]]; } return { b, R, H, L, ctx: H.ctx, tag: R.tag, kunst: K, lauf: [], farbe: wahl(b, ['rot', 'rot', 'gruen', 'blau', 'bunt', 'grau']), stuhl: wahl(b, ['#c6c6c0', '#c6c6c0', '#d9a92e', '#7ea0b8', '#b5483a', '#8fae7a']), holz: b.r() < .22, blatt: (B, n, x, y, z, ry, w) => FACH.liegend(B, n, x, y, z, ry, w) }; }
export const ende = (S) => ({ update(dt, nah) { for (const f of S.lauf) f(dt, nah); }, weg() { for (const f of S.weg ?? []) f(); } });

function* klasse(b, R, H) {
  const S = start(b, R, H); if (R.tag === 'baum') { yield* baumzimmer(S); return ende(S); } if (S.farbe === 'bunt' && ORDNUNG[R.id] === 'kreis') S.farbe = 'rot'; yield;
  yield* vorne(S); yield* SITZ[ORDNUNG[R.id] ?? 'reihen'](S); yield* waende(S); yield* fachkram(S); yield* raender(S); return ende(S);
}
export const typen = { klasse, *baumkammer(b, R, H) { const S = start(b, R, H); yield* kammer(S); return ende(S); } };
export { SITZ };
