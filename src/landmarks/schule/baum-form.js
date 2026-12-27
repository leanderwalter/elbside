// Gestalt der sechs Baummieter als reine Rechnung, ohne three.js: Stammverlauf, Krone, Äste, Blattkarten. So fragen auch Weihnachtsdeko (weihnachtsstadt-orte.js) und Mission (mission-kulisse.js) hier nach, wo Krone und Ast wirklich sind.
//   FORM[id]            Maße einer Gestalt nach den Fotos      krone(B) -> { x, y, z, r, h } Mitte, Halbmesser, halbe Höhe      stammpunkt(B, t) -> [x, y, z]
//   geripp(B)           -> { stamm: [{ p, r }], holz: [[A, B, r1, r2]…], blatt: [{ p, a, s, n, l, w, hell }…] }      rutsche(B, boden) -> [[x, y, z]…] mit .sitz = Stelle des Sitzplatzes
// Eigenes Maß je Fenster: u nach rechts (von außen gesehen), y über der Sohle, o aus der Fassade heraus; 0 = Mitte der Öffnung in der Putzfläche. Örtliches System wie plan.js.
import { BAUM, Y } from './plan.js';

const { sin, cos, sqrt, hypot, min, max, PI } = Math, misch = (a, b, t) => a + (b - a) * t;
const zufall = (seed) => { let a = seed >>> 0 || 1; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

/**
 * stamm: [u, y, o] vom Trog nach oben, r0/r1 Halbmesser unten/oben; mitte/rad: Ellipsoid der Krone; aeste: Zahl der Hauptäste; steil: wie weit unter der Astspitze der Ast ansetzt (je m Auslage); tief: unterste Astrichtung (-1..1)
 * dicht: Karten je Zweig; karte: Länge einer Blattkarte; haengt: Spitzen neigen sich; kegel: unten breit, oben schmal; triebe: Zweige aus dem Stamm [ab t, Ziel u, y, o], auch nach innen ins Zimmer; drin: Zahl der Zweige, die den Platz hinter dem Fenster füllen; herein: Zahl der Zweige durch den offenen Flügel ins Zimmer; strick: Höhe der Bindung, stern: Halteseile nach drei Seiten
 */
export const FORM = {
  // Linde am gelben Bogen (Foto 2015): Stamm hinter dem Riegel nach links unten, Krone breit wie ein Stern über dem Bogen, Zweige hängen bis in die Öffnung
  S3: { seed: 31, art: 0, stamm: [[-.42, -.2, -.68], [-.3, .42, -.44], [-.12, 1.0, -.08], [.06, 1.52, .42], [.1, 2.1, .78], [.04, 2.8, .94], [-.02, 3.5, .98], [.02, 4.15, .98]], r0: .11, r1: .018, drin: 9, mitte: [.02, 2.62, .92], rad: [1.36, 1.46, 1], aeste: 20, steil: .35, tief: -.55, dicht: 4, karte: .5, haengt: .28, rinde: '#6d5f4c', ton: [1, 1, .9],
    triebe: [[.42, .3, .95, .12], [.46, -.42, 1.2, .3], [.36, .12, .72, .02], [.14, .5, .8, -1.72], [.2, .62, 1.15, -1.95]], strick: .93 },
  // Rotdorn am kleinen Bogen (Foto um 2016): Stamm knapp über der Sohlbank rechts heraus, weit schräg nach links, runde Krone frei vor der Wand
  S2: { seed: 12, art: 1, stamm: [[.5, -.2, -.66], [.42, .14, -.3], [.24, .6, .36], [.0, 1.12, 1.0], [-.16, 1.62, 1.42], [-.24, 2.1, 1.6], [-.3, 2.75, 1.68], [-.34, 3.35, 1.7]], r0: .078, r1: .016, mitte: [-.28, 2.62, 1.52], rad: [1.14, 1.1, 1.06], aeste: 20, steil: .95, tief: -.42, dicht: 4, karte: .47, haengt: -.12, rinde: '#8a8055', ton: [.72, .82, .62],
    triebe: [[.3, .32, .95, .3], [.42, .12, 1.45, .6], [.5, -.42, 1.35, .85], [.12, -.48, .85, -1.75]], strick: .24 },
  // am blauen Bogen neben dem Ziegelturm: jung, licht, hellgrün
  S1: { seed: 25, art: 3, stamm: [[-.18, -.2, -.66], [-.12, .3, -.34], [.0, .84, .14], [.1, 1.35, .62], [.12, 1.9, .9], [.06, 2.5, 1.02], [.1, 3.1, 1.06]], r0: .06, r1: .012, mitte: [.04, 2.28, 1], rad: [.98, 1, .88], aeste: 13, steil: .8, tief: -.4, dicht: 3, karte: .44, haengt: .1, rinde: '#8c8472', ton: [.98, 1.04, .84],
    triebe: [[.35, -.3, 1.05, .35], [.14, .5, .8, -1.72]], strick: .62 },
  // Nordseite am roten Rahmen (Foto 2012): schlank, fast senkrecht, luftige Schirmkrone bis vor die nächste Reihe
  N1: { seed: 47, art: 2, stamm: [[.42, -.2, -.62], [.3, .32, -.34], [.14, .9, .06], [-.02, 1.5, .44], [-.12, 2.1, .72], [-.12, 2.8, .86], [-.05, 3.5, .92], [-.04, 4.1, .92]], r0: .07, r1: .015, mitte: [-.06, 3.18, .9], rad: [1.28, 1.08, 1], aeste: 18, steil: .75, tief: -.45, dicht: 3, karte: .43, haengt: .05, rinde: '#77705a', ton: [1.42, 1.3, 1],
    triebe: [[.4, .5, 1.32, .4], [.44, -.55, 1.1, .3], [.13, -.58, .9, -1.75]], strick: .86, stern: true },
  // Nordseite am blauen Rahmen: der kräftigste, dichter dunkler Kegel, unten breit
  N2: { seed: 58, art: 2, stamm: [[.38, -.2, -.62], [.28, .3, -.34], [.1, .9, .1], [-.08, 1.55, .56], [-.2, 2.2, .84], [-.22, 3, .96], [-.16, 3.8, 1], [-.14, 4.7, 1]], r0: .1, r1: .015, drin: 9, mitte: [-.18, 3.02, .96], rad: [1.44, 1.64, 1.1], aeste: 24, steil: .32, tief: -.72, dicht: 4, karte: .5, haengt: .12, kegel: .62, rinde: '#6f6a4e', ton: [1.15, 1.14, .86],
    triebe: [[.36, .62, 1.1, .35], [.4, -.6, 1.3, .4], [.12, -.6, .8, -1.72], [.18, -.74, 1.15, -1.9]], strick: .9, stern: true },
  // oben am Nordostturm (Foto der Eröffnung): licht, kleinblättrig, gelbgrün
  N3: { seed: 63, art: 3, stamm: [[.24, -.2, -.64], [.18, .26, -.36], [.04, .8, .1], [-.1, 1.35, .56], [-.16, 1.95, .84], [-.12, 2.6, .96], [-.16, 3.25, 1]], r0: .06, r1: .012, mitte: [-.12, 2.36, .94], rad: [1.06, 1.02, .9], aeste: 13, steil: .7, tief: -.4, dicht: 3, karte: .43, haengt: .16, rinde: '#80775f', ton: [1.5, 1.3, .85],
    triebe: [[.36, .36, 1.15, .4], [.14, -.5, .8, -1.72]], strick: .7 },
};

const nachWelt = (B) => ([u, y, o]) => [B.x + B.n * u, B.y + y, B.z + B.n * o], nachRichtung = (B) => ([u, y, o]) => [B.n * u, y, B.n * o];
/** weiche Linie durch die Stützpunkte, t 0..1 über die Stützstellen */
const kurve = (p) => (t) => { const n = p.length - 1, x = min(n - 1e-6, max(0, t * n)), i = x | 0, f = x - i, a = p[max(0, i - 1)], b = p[i], c = p[i + 1], d = p[min(n, i + 2)]; return [0, 1, 2].map((k) => .5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f)); };
const norm = (v) => { const l = hypot(...v) || 1; return v.map((q) => q / l); }, kreuz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export const krone = (B) => { const F = FORM[B.id], [x, y, z] = nachWelt(B)(F.mitte); return { x, y, z, r: F.rad[0], h: F.rad[1], q: F.rad[2] }; };
export const stammpunkt = (B, t) => nachWelt(B)(kurve(FORM[B.id].stamm)(t));

/** Alles Holz und Laub eines Baumes. Gerechnet in (u, y, o), geliefert im Hausystem */
export function geripp(B) {
  const F = FORM[B.id], r = zufall(F.seed), K = kurve(F.stamm), W = nachWelt(B), V = nachRichtung(B), stamm = [], holz = [], blatt = [], [mu, my, mo] = F.mitte, [ru, ry, ro] = F.rad, frei = (p, a = .14) => { if (p[1] > B.h - .15 || Math.abs(p[0]) > B.b / 2 - .1) p[2] = max(p[2], a); return p; };
  const n = 10, dicke = (t) => misch(F.r0, F.r1, t ** .8); for (let i = 0; i <= n; i++) { const t = i / n; stamm.push({ p: W(K(t)), r: dicke(t) }); }
  const ast = (A, E, hub, r0, r1, m) => { const C = [misch(A[0], E[0], .5), misch(A[1], E[1], .5) + hub, misch(A[2], E[2], .5)], at = (t) => [0, 1, 2].map((k) => (1 - t) ** 2 * A[k] + 2 * t * (1 - t) * C[k] + t * t * E[k]); for (let i = 0; i < m; i++) holz.push([W(at(i / m)), W(at((i + 1) / m)), misch(r0, r1, i / m), misch(r0, r1, (i + 1) / m)]); return at; };
  const karte = (p, a, l) => { // eine Blattkarte: Fuß p, Richtung a, quer dazu mit zufälliger Rolle; Licht wie auf einer Kugel um die Kronenmitte
    a = norm([a[0], a[1] - F.haengt * (.6 + r() * .8), a[2]]); if (p[2] + a[2] * l < .1 && p[2] > -.1) a = norm([a[0], a[1], Math.abs(a[2]) + .15]); const q = norm(kreuz(a, Math.abs(a[1]) > .93 ? [1, 0, 0] : [0, 1, 0])), o = kreuz(q, a), t = (r() - .5) * 2.1, s = [0, 1, 2].map((k) => q[k] * cos(t) + o[k] * sin(t));
    const c = [(p[0] + a[0] * l * .5 - mu) / ru, (p[1] + a[1] * l * .5 - my) / ry, (p[2] + a[2] * l * .5 - mo) / ro], d = min(1.2, hypot(...c)); blatt.push({ p: W(p), a: V(a), s: V(s), n: V(norm([c[0] * .9 + a[0] * .2, c[1] * .8 + .5, c[2] * .9 + .12])), l, w: l * .88, hell: (.55 + .33 * d + .16 * max(-.6, c[1])) * (.88 + r() * .24) }); };
  const zweig = (A, E, r0, m, l = F.karte) => { const at = ast(A, E, (r() - .3) * .1, r0, .005, 1), d = [0, 1, 2].map((k) => E[k] - A[k]), L = hypot(...d); for (let i = 0; i < m; i++) { const t = m === 1 ? 1 : .3 + .7 * i / (m - 1), a = norm(d), s = (i % 2 ? 1 : -1) * (t > .95 ? .15 : .75); karte(at(t * .98), [a[0] + -a[2] * s + (r() - .5) * .5, a[1] + (r() - .35) * .6, a[2] + a[0] * s + (r() - .5) * .5], l * (.8 + r() * .4) * (L < .25 ? .85 : 1)); } };
  // Hauptäste zielen gleichmäßig verteilt auf die Kronenhülle, setzen am Stamm entsprechend tiefer an und verzweigen sich zweimal
  const y0 = F.stamm[0][1], yE = F.stamm.at(-1)[1], tBei = (y) => { let a = 0, b = 1; for (let i = 0; i < 14; i++) { const m = (a + b) / 2; if (K(m)[1] < y) a = m; else b = m; } return (a + b) / 2; };
  for (let i = 0; i < F.aeste; i++) {
    const v = misch(.93, F.tief, (i + .5) / F.aeste) + (r() - .5) * .08, w = i * 2.39996 + r() * .5 + F.seed, q = sqrt(max(0, 1 - v * v)) * (F.kegel ? 1 - F.kegel * max(0, v) : 1), g = .86 + r() * .24, E = frei([mu + cos(w) * q * ru * g, my + v * ry * g, mo + sin(w) * q * ro * g], .22);
    const a0 = K(tBei(E[1])), weit = hypot(E[0] - a0[0], E[2] - a0[2]), ya = max(my - ry * .92, min(yE - .12, E[1] - weit * F.steil - .1)), tA = tBei(ya), A = K(tA), rA = min(dicke(tA) * .62, .012 + .02 * hypot(E[0] - A[0], E[1] - A[1], E[2] - A[2])), at = ast(A, E, weit * (F.haengt > .2 ? .16 : -.05), rA, .006, 2);
    zweig(at(.86), E, .008, 3); for (const [t, s] of [[.42, 1], [.6, -1], [.76, 1]]) { const p = at(t), d = norm([E[0] - A[0], 0, E[2] - A[2]]), l = min(.62, .3 + weit * .22) * (1.1 - t * .35), z = frei([p[0] + (d[0] * .55 - d[2] * s * .8) * l, p[1] + (r() - .28) * l * .9, p[2] + (d[2] * .55 + d[0] * s * .8) * l], .2); zweig(p, z, rA * .5, F.dicht); }
  }
  for (const [t, ...E] of F.triebe) { const A = K(t); zweig(A, E, .009, E[2] < -.9 ? 6 : 3, F.karte * .72); } // Wassertriebe am Stamm, einer davon ins Zimmer
  // Hinter dem Fenster: junge Triebe über den ganzen Pflanzplatz verteilt. Alles, was weiter als 36 cm hinter dem Putz liegt, baut nische() mit dem Licht des Zimmers (drin: true)
  for (let i = 0, m = F.drin ?? 7; i < m; i++) { const s = i % 2 ? 1 : -1, A = K(.05 + .22 * (i + .5) / m); zweig(A, [s * (.12 + (B.b / 2 - .08) * (.35 + .65 * r())), .28 + 1.15 * (i + r()) / m, -.46 - .5 * r()], .008, 3, F.karte * .74); }
  { const s = -Math.sign(F.stamm[0][0]), uc = s * (B.b / 2 + .24) * .64, hoch = min(Y[B.etage] + 2.5 - B.y, B.h + .3) - .22; for (let i = 0, m = F.herein ?? 4; i < m; i++) { // und zum offenen Flügel herein: im Bogen durch die Mitte des Feldes, ohne Knick
    const A = K(.05 + .04 * i), T = [uc + (r() - .5) * .2, .3 + (hoch - .3) * (i + .5 + .4 * r()) / m, -1.12], E = [uc - s * (.05 + .55 * r()), min(hoch + .3, T[1] + .1 + .34 * r()), -1.62 - .42 * r()], C = [0, 1, 2].map((k) => T[k] - (E[k] - T[k]) * .75), at = (t) => [0, 1, 2].map((k) => (1 - t) ** 2 * A[k] + 2 * t * (1 - t) * C[k] + t * t * T[k]); for (let j = 0; j < 5; j++) holz.push([W(at(j / 5)), W(at((j + 1) / 5)), .016 - j * .0016, .0144 - j * .0016]); zweig(T, E, .008, 5, F.karte * .8); } }
  const tief = (p) => B.n * (p[2] - B.z) < -.36; for (const q of blatt) q.drin = tief(q.p); for (const h of holz) h.drin = tief(h[0]) && tief(h[1]);
  void y0; return { stamm, holz, blatt };
}

/** Weg in den Baum: am Stamm aus dem Trog hinaus, auf den Sitzast (Stelle .sitz), dann am Laub vorbei hinunter auf den Boden. Fußpunkte im Haussystem, für fahrt() in lib-hundert.js nach Welt umrechnen (Bau.w) */
export function rutsche(B, boden = B.n > 0 ? 12.5 : 12.6) {
  const F = FORM[B.id], K = kurve(F.stamm), W = nachWelt(B), P = [], tS = .55; for (let i = 0; i <= 8; i++) { const p = K(.1 + (tS - .1) * i / 8); P.push(W([p[0], p[1] + .06, p[2]])); }
  P.sitz = P.length - 1; const s = K(tS), aus = s[2] + 1.15, h = B.y + s[1] - boden, m = max(9, Math.round(h * 1.3)); for (let i = 1; i <= m; i++) { const t = i / m; P.push([B.x + B.n * (s[0] + t * .25), max(boden, B.y + s[1] + .12 * sin(PI * min(1, t * 3)) - h * t * t), B.z + B.n * misch(s[2], aus + .5, sqrt(t))]); } return P;
}
/** Sitzplatz für jemanden im Baumfenster (Martin): Sohlbank vorn, neben dem Stamm. seite -1 links, 1 rechts von außen gesehen */
export const sohle = (B, seite = 1) => nachWelt(B)([seite * (B.b / 2 - .42), .02, -.08]);
export const mieter = (id) => BAUM.find((q) => q.id === id);
