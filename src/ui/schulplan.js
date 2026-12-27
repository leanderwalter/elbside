// Gebäudeplan der Hundertwasserschule: Grundriss je Blatt aus landmarks/schule/plan.js, für die kleine runde Karte (Kleinplan, benutzt in ui.js) und den Schulplan auf der großen Karte (map-schule.js).
// Alles im örtlichen System des Hauses (x Osten, z Süden, Meter). Blätter: 0 bis 4 = Etagen wie in plan.js, 5 = Türme, 6 = Loggia im Westturm, 7 = Sternwarte. Auf der großen Karte liegen 6 und 7 als Beiblatt neben Blatt 5.
//   welt(x, z) / haus(X, Z): Umrechnen · blattVon(ctx) -> Blatt der Figur | -1 · blatt(k, gross) -> { formen, treppen } · male(g, k, o) · zeilen(m, name, b, h, von, bis) -> { px, z: [Zeilen] } | null · stelle(R) -> Platz zum Hinstellen
import { RAUM, FLUR, TREPPE, AUSSENTUER, DACHTUER, BAUM, ETAGE, Y, EINGANG, SUED, NORD, etage } from '../landmarks/schule/plan.js';

const PI = Math.PI, hyp = Math.hypot, klemm = (v, a, b) => v < a ? a : v > b ? b : v, ORT = { x: 949.76, z: -1117.43 };
export const DREH = 5.14 * PI / 180, GRENZE = [-28.6, -31.9, 30.3, 31.7]; // Lage wie in hundertwasserschule.js
const CO = Math.cos(DREH), SI = Math.sin(DREH);
export const welt = (x, z) => [ORT.x + x * CO + z * SI, ORT.z - x * SI + z * CO], haus = (X, Z) => { const a = X - ORT.x, b = Z - ORT.z; return [a * CO - b * SI, a * SI + b * CO]; };
/** Umschalter der großen Karte, oben nach unten */
export const ETAGEN = [{ k: 5, kurz: 'Turm', name: 'Turm und Dach' }, { k: 4, kurz: '3. OG', name: ETAGE[4].name }, { k: 3, kurz: '2. OG', name: ETAGE[3].name }, { k: 2, kurz: '1. OG', name: ETAGE[2].name }, { k: 1, kurz: 'EG', name: ETAGE[1].name }, { k: 0, kurz: 'UG', name: ETAGE[0].name }];
export const etagenName = (k) => k >= 5 ? 'Turm' : ETAGE[k]?.name ?? '';

// Tönung nach Art, matt wie auf einem Aushang
export const GRUPPEN = { klasse: ['Klassen', '#eadfc3'], fach: ['Fachräume', '#d3dcd2'], werk: ['Kunst und Werken', '#e8cfb6'], alle: ['Für alle', '#e6d49b'], amt: ['Büro und Lehrer', '#d6d3df'], wc: ['WC', '#c6dbe2'], rest: ['Technik, Lager', '#d3cbbb'] };
const ART = { klasse: 'klasse', bio: 'fach', physik: 'fach', chemie: 'fach', informatik: 'fach', astro: 'fach', sternwarte: 'fach', medien: 'fach', musik: 'fach', kunst: 'werk', keramik: 'werk', druck: 'werk', textil: 'werk', werken: 'werk', band: 'werk', bigband: 'werk', sekretariat: 'amt', direktor: 'amt', lehrer: 'amt', beratung: 'amt', kopierer: 'amt', kranken: 'amt', wc: 'wc', hausmeister: 'rest', heizung: 'rest', fahrrad: 'rest', archiv: 'rest', lager: 'rest', server: 'rest', karten: 'rest', sammlung: 'rest', fundus: 'rest', kueche: 'rest' };
export const gruppe = (R) => ART[R.typ] ?? 'alle'; // Aula, Mensa, Foyer, Bibliothek, Turmzimmer …
const TINTE = '#3a3127', FLURF = '#fdf8ea', TREPPF = '#f3ead2', GRUEN = '#2c8a54', GOLD = '#f0b93a', GRUND = '#d9cba6';
const R4 = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]], kreis = (x, z, r, n = 20) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 2 * PI) * r, z + Math.sin(i / n * 2 * PI) * r]);
const WENDEL = { x: 1.42, z: -26.62, r: .95 }; // haus.js

const lager = new Map();
/** Formen eines Blatts: { art: 'raum'|'flur'|'treppe', R?, p: Umriss, x, z (Mitte), w, d } · luecken: Durchgänge ohne Tür [x0, z0, x1, z1] · tueren · treppen: { x, z, w, d, auf?, ab? } · versatz: Beiblätter der großen Karte */
export function blatt(k, gross = false) {
  const id = k + (gross ? 'g' : ''), da = lager.get(id); if (da) return da;
  const F = [], L = [], T = [], S = [], G = [], dazu = (art, p, R) => { const x = p.map((q) => q[0]), z = p.map((q) => q[1]), a = Math.min(...x), b = Math.min(...z), c = Math.max(...x), d = Math.max(...z); F.push({ art, p, R, x: (a + c) / 2, z: (b + d) / 2, w: c - a, d: d - b }); };
  const e = Math.min(k, 6), flur = (x0, z0, x1, z1) => dazu('flur', R4(x0, z0, x1, z1));
  if (k < 7) for (const f of FLUR) if (f.etage === e) flur(f.x0, f.trakt === 'M' ? -14.67 : f.z0, f.x1, f.trakt === 'M' ? 14.5 : f.z1);
  if (k === 2 || k === 3) { flur(-3.54, -1.3, -.74, 1.1); L.push([-.8, -1.3, -.4, 1.1]); } // Nische vor Sprachkabinett und Geografie
  if (k < 4) L.push([-3.29, 23.7, 1.99, 24], [-3.29, -24.2, 1.99, -23.9], [-.54, 14.3, 1.99, 14.7], [-.54, -14.8, 1.99, -14.5]); // Nahtstellen der Flure
  if (k === 5) { flur(-2, -31.12, 3.68, -24.03); dazu('flur', [[3.62, 29.7], [3.6, 27.5], [2.05, 25.95], [-.14, 25.97], [-1.67, 27.5], [-1.66, 29.75], [-.35, 31], [2.35, 31]]); flur(-20.96, -27.21, -18.16, -26.04); } // Turmstube, Kuppel, Treppenturm
  for (const R of RAUM) if (k === 7 ? R.typ === 'sternwarte' : R.etage === e && R.typ !== 'sternwarte') {
    dazu(R.typ === 'galerie' ? 'flur' : 'raum', R.rund ? kreis(R.rund.x, R.rund.z, R.rund.r) : R.umriss ?? R4(R.x0, R.z0, R.x1, R.z1), R); for (const t of R.tueren) T.push(t);
    const s = R.trakt === 'S' ? SUED : NORD; if (R.typ === 'galerie') L.push([R.x0, Math.min(s.flur - s.s * .3, s.flur + s.s * .3), R.x1, Math.max(s.flur - s.s * .3, s.flur + s.s * .3)]); if (R.typ === 'foyer') { const x = R.x0 < 0 ? R.x1 : R.x0; L.push([x - .3, Math.min(s.aussen, s.aussen - s.s * 1.9), x + .3, Math.max(s.aussen, s.aussen - s.s * 1.9)]); }
  }
  if (k < 7) for (const t of TREPPE) if (t.von <= e && e <= t.bis) {
    const M = t.trakt === 'M', s = t.an === 'z0' ? 1 : -1, kante = s > 0 ? t.z0 : t.z1; dazu('treppe', R4(t.x0, t.z0, t.x1, t.z1)); if (M) L.push([-.84, Math.min(kante, kante + s * 1.9), -.44, Math.max(kante, kante + s * 1.9)]); else L.push([t.x0 + .1, Math.min(kante, kante - s * .4), t.x1 - .1, Math.max(kante, kante - s * .4)]);
    const a = kante + s * (M ? 2.2 : 1), b = kante + s * (M ? 5.1 : 3.4), m = (t.x0 + t.x1) / 2; S.push({ x0: t.x0, x1: t.x1, m, a, b, z: (a + b) / 2, auf: e < t.bis || t.id === 'ST1' ? [(m + t.x1) / 2, (a + b) / 2] : null, ab: e > t.von ? [(m + t.x0) / 2, (a + b) / 2] : null });
  }
  if (k === 5 || k === 7) S.push({ rund: WENDEL, auf: k === 5 ? [WENDEL.x, WENDEL.z] : null, ab: k === 7 ? [WENDEL.x, WENDEL.z] : null }); // Wendeltreppe
  for (const t of AUSSENTUER) if (t.y === EINGANG ? k < 2 : e === etage(t.y)) G.push({ ...t, name: { sued: 'Haupteingang', nord: 'Nordeingang' }[t.id] ?? 'Hof' }); for (const t of DACHTUER) if (t.etage === e && k < 7) G.push({ ...t, dach: true, name: /terr/.test(t.id) ? 'Terrasse' : 'Dach' });
  const o = { k, formen: F, luecken: L, tueren: T, treppen: S, raus: G, baeume: BAUM.filter((b) => b.etage === e && k < 7), beiblatt: gross && k === 5 ? [{ B: blatt(6), dx: 0, dz: -13.5, text: 'eins höher' }, { B: blatt(7), dx: 0, dz: 10.5, text: 'eins höher' }] : [] };
  lager.set(id, o); return o;
}

const pfad = (g, p, dx = 0, dz = 0) => { g.moveTo(p[0][0] + dx, p[0][1] + dz); for (let i = 1; i < p.length; i++) g.lineTo(p[i][0] + dx, p[i][1] + dz); g.closePath(); };
/** nach außen verschobener Umriss für die Wände: dick umranden ist dasselbe und kostet weniger */
const wand = (g, F, breit, farbe) => { g.beginPath(); for (const f of F) pfad(g, f.p); g.lineJoin = 'miter'; g.lineWidth = breit; g.strokeStyle = farbe; g.stroke(); g.fillStyle = farbe; g.fill(); };
/** Grundriss malen. g steht schon im örtlichen System (1 Einheit = 1 m), px = Punkte je Meter. Ohne Schrift. In Teilen (Generator), damit es nie ruckelt */
export function* male(g, k, { px = 10, gross = false } = {}) {
  const B = blatt(k, gross), duenn = Math.max(.09, 1 / px);
  g.beginPath(); for (const q of [[-28.6, 23.3, 30.3, 31.4], [-28.6, -31.5, 30.3, -23.6], [-14.8, -14.8, 13.4, 14.6], [-3.9, 14, 2.6, 24], [-3.9, -24, 2.6, -14]]) g.rect(q[0], q[1], q[2] - q[0], q[3] - q[1]); g.fillStyle = GRUND; g.fill(); // was hier nicht gebaut ist: Dach oder Erde, damit man das H auf jedem Blatt wiederfindet
  for (const b of B.baeume) krone(g, b, px); yield;
  yield* haelfte(g, B, px, duenn); for (const q of B.beiblatt) { g.save(); g.translate(q.dx, q.dz); yield* haelfte(g, q.B, px, duenn); g.restore(); const f = q.B.formen.at(-1), u = Math.sign(q.dz), z0 = f.z - u * f.d / 2, z1 = f.z + q.dz - u * (f.d / 2 + .5) * 1; g.beginPath(); for (const x of [f.x - f.w / 2, f.x + f.w / 2]) { g.moveTo(x, z0 + u * f.d); g.lineTo(x, z1); } g.setLineDash([.5, .4]); g.lineWidth = duenn; g.strokeStyle = TINTE; g.stroke(); g.setLineDash([]); }
}
function* haelfte(g, B, px, duenn) {
  wand(g, B.formen, .66, TINTE); yield; // innen bleiben davon 20 cm, außen 33 cm stehen
  for (const f of B.formen) { g.beginPath(); pfad(g, f.p); g.fillStyle = f.art === 'raum' ? GRUPPEN[gruppe(f.R)][1] : f.art === 'treppe' ? TREPPF : FLURF; g.fill(); } yield;
  g.fillStyle = FLURF; for (const q of B.luecken) g.fillRect(q[0], q[1], q[2] - q[0], q[3] - q[1]); for (const t of B.tueren) tuer(g, t, Math.max(t.b, 1.2), .5);
  for (const t of B.raus) { g.fillStyle = GRUEN; const b = Math.max(t.b, 1.3); tuer(g, t, b, t.dach ? .6 : .9, .1); if (t.dach && px < 7) continue; g.beginPath(); const [x, z] = [t.x + t.n[0] * .75, t.z + t.n[1] * .75], [u, v] = [-t.n[1], t.n[0]], q = t.dach ? .62 : .95; g.moveTo(x + u * q, z + v * q); g.lineTo(x - u * q, z - v * q); g.lineTo(x + t.n[0] * q * 1.15, z + t.n[1] * q * 1.15); g.closePath(); g.fill(); } yield; // Pfeil nach draußen
  g.strokeStyle = 'rgba(58,49,39,.62)'; g.lineWidth = duenn; for (const t of B.treppen) { g.beginPath(); if (t.rund) { const r = t.rund; for (let i = 0; i < 9; i++) { const w = i / 9 * 2 * PI; g.moveTo(r.x + Math.cos(w) * .2, r.z + Math.sin(w) * .2); g.lineTo(r.x + Math.cos(w) * r.r, r.z + Math.sin(w) * r.r); } g.moveTo(r.x + r.r, r.z); g.arc(r.x, r.z, r.r, 0, 7); g.stroke(); continue; } const n = Math.max(4, Math.min(9, Math.round(Math.abs(t.b - t.a) * px / 4))); for (let i = 0; i <= n; i++) { const z = t.a + (t.b - t.a) * i / n; if (t.auf) { g.moveTo(t.m + .08, z); g.lineTo(t.x1, z); } if (t.ab) { g.moveTo(t.x0, z); g.lineTo(t.m - .08, z); } } g.moveTo(t.m, t.a); g.lineTo(t.m, t.b); g.stroke(); } yield;
}
function tuer(g, t, b, tief, vor = 0) { const x = t.x + t.n[0] * vor, z = t.z + t.n[1] * vor; if (t.n[0]) g.fillRect(x - tief / 2, z - b / 2, tief, b); else g.fillRect(x - b / 2, z - tief / 2, b, tief); }
/** Baummieter: Laub vor dem Fenster */
function krone(g, b, px) { const z = b.z + b.n * .7, r = 1.75; g.beginPath(); for (let i = 0; i < 8; i++) { const w = i / 8 * 2 * PI + .2; g.moveTo(b.x + Math.cos(w) * r * .62 + r * .5, z + Math.sin(w) * r * .55); g.arc(b.x + Math.cos(w) * r * .62, z + Math.sin(w) * r * .55, r * .5, 0, 7); } g.fillStyle = '#6f9a5b'; g.fill(); g.lineWidth = Math.max(.12, 1 / px); g.strokeStyle = '#3f6a3c'; g.beginPath(); g.arc(b.x, z, r * .42, 0, 7); g.stroke(); }
/** Raum hervorheben, in dem man steht oder den man meint */
export function leuchte(g, p, px, { fuell = 'rgba(240,185,58,.55)', rand = '#b5392b', dx = 0, dz = 0 } = {}) { g.beginPath(); pfad(g, p, dx, dz); if (fuell) { g.fillStyle = fuell; g.fill(); } g.lineJoin = 'round'; g.lineWidth = 2.4 / px; g.strokeStyle = rand; g.stroke(); }

// ---------------------------------------------------------------- Schrift
const STAMM = /(?<=\p{L}{3})(?=(?:werkstatt|zimmer|kammer|zeitung|raum|keller|küche|bibliothek|kabinett|sammlung|saal|praktikum|leitung|mittel|club|ecke|fundus|wasser|nomie|matik|tariat|grafie|schichte)$)/u, SCHRIFT = (px) => `800 ${px}px "Avenir Next", "Segoe UI", system-ui, sans-serif`;
export const schrift = SCHRIFT;
/** so auf Zeilen verteilt, dass es in b × h passt, möglichst groß; null = unlesbar klein */
export function zeilen(g, name, b, h, von, bis) {
  const T = name.split(' ').flatMap((w) => w.split(/(?<=-)/).flatMap((s) => { const q = s.split(STAMM); return q.map((t, i) => ({ t, strich: i < q.length - 1 })); }).map((o, i) => ({ ...o, luft: i === 0 }))); g.font = SCHRIFT(10); const mass = (s) => g.measureText(s).width / 10, br = (i, j) => { let s = ''; for (let k = i; k < j; k++) s += (k > i && T[k].luft ? ' ' : '') + T[k].t; return s + (T[j - 1].strich ? '-' : ''); };
  let best = null; const n = T.length, probe = (Z) => { const w = Math.max(...Z.map(mass)), px = Math.min(bis, b / w, h / (Z.length * 1.08)); if (px >= von && (!best || px > best.px * 1.06)) best = { px, z: Z }; };
  for (let m = 0; m < 1 << Math.min(n - 1, 4); m++) { const Z = []; let a = 0; for (let i = 1; i <= n; i++) if (i === n || m >> i - 1 & 1) { Z.push(br(a, i)); a = i; } if (Z.length < 4) probe(Z); } return best;
}
export const kurz = (R) => R.typ === 'wc' ? 'WC' : /^(?:Klasse|Baumzimmer) (\S+)$/.exec(R.name)?.[1] ?? R.name;
export function text(g, L, x, y, farbe = '#1d1712', hof = 'rgba(253,248,234,.85)') { g.font = SCHRIFT(L.px); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; L.z.forEach((s, i) => { const Q = y + (i - (L.z.length - 1) / 2) * L.px * 1.08; if (hof) { g.lineWidth = L.px * .3; g.strokeStyle = hof; g.strokeText(s, x, Q); } g.fillStyle = farbe; g.fillText(s, x, Q); }); }
/** Dreieck hoch oder runter, immer aufrecht zum Bild */
export function pfeil(g, x, y, r, hoch) { const s = hoch ? -1 : 1; g.beginPath(); g.moveTo(x, y + s * r); g.lineTo(x + r, y - s * r * .75); g.lineTo(x - r, y - s * r * .75); g.closePath(); g.lineJoin = 'round'; g.lineWidth = r * .75; g.strokeStyle = '#fdf8ea'; g.stroke(); g.fillStyle = hoch ? '#b5392b' : '#24556f'; g.fill(); }

// ---------------------------------------------------------------- Wo man ist, wo man hinkommt
/** Blatt, auf dem die Figur steht, -1 = nicht im Haus */
export function blattVon(ctx) { const S = ctx.schule, p = ctx.player?.pos, R = S?.raum; if (!S?.drinnen || !p) return -1; if (R?.id === 'N5T2') return 7; return R?.typ === 'treppe' && R.eingang && p.y > EINGANG - .4 && p.y < Y[1] ? 1 : klemm(S.etage, 0, 6); } // Eingangspodest: liegt zwischen den Etagen, gehört zum Erdgeschoss
/** Etage und Ort für die Ortstafel */
export function ortstafel(ctx) { const k = blattVon(ctx), R = ctx.schule?.raum; return k < 0 ? null : { etage: etagenName(k), ort: R?.name ?? 'Flur' }; }
/** Wo man in einem Raum landet: einen Schritt hinter der Tür, Blick hinein. { x, z, h, y } in Weltmaß */
export function stelle(R) {
  const t = R.tueren[0]; let x, z, n; if (t) { n = t.n; x = t.x - n[0] * 1.05; z = t.z - n[1] * 1.05; } else if (R.typ === 'foyer') { const s = R.z0 > 0 ? 1 : -1, w = R.x0 < 0 ? -1 : 1; n = [-w, 0]; x = w < 0 ? R.x1 - .7 : R.x0 + .7; z = (s > 0 ? R.z1 : R.z0) - s * 1.1; } else if (R.rund) { n = [0, 1]; x = R.rund.x - .9; z = R.rund.z + 1; } else { const s = R.trakt === 'S' ? 1 : -1; n = [0, -s]; x = (R.x0 + R.x1) / 2; z = (s > 0 ? SUED.flur : NORD.flur) + s * .8; }
  const [X, Z] = welt(x, z); return { x: X, z: Z, y: R.y, h: Math.atan2(n[0], n[1]) + DREH };
}

// ---------------------------------------------------------------- Kleine runde Karte
/** Ein Blatt je Etage auf Vorrat gemalt, je Bild nur verschoben und gedreht; Schrift und Pfeile kleben als fertige Bildchen darauf und bleiben aufrecht */
export class Kleinplan {
  constructor(ctx) { this.ctx = ctx; this.k = -1; this.hier = null; }
  /** true, solange die runde Karte den Grundriss zeigen soll */
  an(v) { this.neu = v ? -1 : blattVon(this.ctx); if (this.neu < 0) this.k = -1; return this.neu >= 0; }
  weite(b) { return b < 150 ? 24 : 30; }
  *_bau(k, e, b) {
    const m = Math.min(16, b / this.weite(b) * e), R = 3.2, c = document.createElement('canvas'), g = c.getContext('2d'), [x0, z0, x1, z1] = GRENZE; c.width = Math.ceil((x1 - x0 + 2 * R) * m); c.height = Math.ceil((z1 - z0 + 2 * R) * m); g.setTransform(m, 0, 0, m, (R - x0) * m, (R - z0) * m); yield; yield* male(g, k, { px: m / e });
    const B = blatt(k), Z = [], q = b / this.weite(b), schild = (w, h, f) => { const s = document.createElement('canvas'); s.width = Math.ceil(w * e); s.height = Math.ceil(h * e); const a = s.getContext('2d'); a.scale(e, e); a.translate(w / 2, h / 2); f(a); return { c: s, w: s.width, h: s.height }; };
    for (const f of B.formen) if (f.art === 'raum') { const lang = (f.R.trakt === 'M' && f.w > 3.2 ? f.d * 1.04 : Math.max(f.w, f.d) * 1.08) * q /* so weit ist der Nachbar weg: gedreht liefen die Namen sonst ineinander */, hoch = Math.min(f.w, f.d) * q * 1.02, L = zeilen(g, kurz(f.R), f.w < 3.2 ? hoch * 1.5 : lang, f.w < 3.2 ? lang * .8 : hoch, 8.6, 12) ?? (b >= 100 ? zeilen(g, f.R.nr, lang, hoch, 8.6, 9.5) : null); if (L) { Z.push({ id: f.R.id, x: f.x, z: f.z, ...schild(Math.max(...L.z.map((s) => { g.font = SCHRIFT(L.px); return g.measureText(s).width; })) + 5, L.z.length * L.px * 1.08 + 5, (a) => text(a, L, 0, 0)) }); yield; } }
    const r = b < 150 ? 3.4 : 4.4, H = this.hoch ??= schild(16, 16, (a) => pfeil(a, 0, 0, r, true)), A = this.runter ??= schild(16, 16, (a) => pfeil(a, 0, 0, r, false)); for (const t of B.treppen) { if (t.auf) Z.push({ x: t.auf[0], z: t.auf[1], ...H }); if (t.ab) Z.push({ x: t.ab[0], z: t.ab[1], ...A }); }
    this.fertig = { k, c, m, R, Z, b, e };
  }
  /** p Figur (Welt), rot Kartendrehung, n Blattbreite in Gerätepixeln, mpp Meter je Gerätepixel */
  male(g, n, p, rot, mpp, e, b) {
    const k = this.neu, F0 = this.fertig; if (!F0 || F0.k !== k || F0.b !== b || F0.e !== e) { if (F0 && F0.e !== e) this.hoch = this.runter = null; if (this.soll !== k + '|' + b) { this.soll = k + '|' + b; this.bau = this._bau(k, e, b); } const t0 = performance.now(); do { if (this.bau.next().done) { this.bau = this.soll = null; break; } } while (performance.now() - t0 < 2); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#cfc09a'; g.fillRect(0, 0, n, n); const F = this.fertig; if (!F) return; const [x, z] = haus(p.x, p.z), w = rot - DREH, c = Math.cos(w), s = Math.sin(w), f = 1 / (F.m * mpp), M = 1 / mpp; g.imageSmoothingEnabled = true;
    g.setTransform(c * f, s * f, -s * f, c * f, n / 2, n / 2); g.drawImage(F.c, -(x - GRENZE[0] + F.R) * F.m, -(z - GRENZE[1] + F.R) * F.m);
    const R = this.ctx.schule.raum; if (F.k === k && R) { if (this.hierR !== R) { this.hierR = R; this.hier = blatt(k).formen.find((q) => q.R && q.R.id === R.id) ?? null; } if (this.hier) { g.setTransform(c * M, s * M, -s * M, c * M, n / 2 - (x * c - z * s) * M, n / 2 - (x * s + z * c) * M); leuchte(g, this.hier.p, M / e, { rand: '#a8741a' }); } }
    g.setTransform(1, 0, 0, 1, 0, 0); for (const q of F.Z) { if (R && q.id === R.id && F.k === k) continue; /* steht schon in der Ortszeile, und darüber liegt der eigene Pfeil */ const a = (q.x - x) * M, d = (q.z - z) * M, X = n / 2 + a * c - d * s, V = n / 2 + a * s + d * c; if (hyp(X - n / 2, V - n / 2) < n / 2 + 10) g.drawImage(q.c, Math.round(X - q.w / 2), Math.round(V - q.h / 2)); }
  }
}
