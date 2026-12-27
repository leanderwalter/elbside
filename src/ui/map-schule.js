// Schulplan auf der großen Karte (map.js): Zeichnung, Räume zum Antippen, Zettel, Umschalter der Etagen. Eingaben, Schieben und Zoomen macht map.js wie im Stadtplan; solange der Schulplan offen ist, rechnet die Karte im örtlichen System der Schule (schulplan.js).
import { ETAGEN, GRUPPEN, GRENZE, blatt, male, gruppe, zeilen, kurz, text, pfeil, leuchte, etagenName, schrift } from './schulplan.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const BAUM = '<svg class="baum" viewBox="0 0 20 20" aria-label="Baumzimmer"><path d="M9 12h2v7H9z" fill="#6d5230"/><path d="M10 1.500c2.400 0 4.200 1.500 4.400 3.500 1.900.4 3.100 1.800 3.100 3.500 0 2.400-1.900 4-4.500 4H7c-2.600 0-4.500-1.600-4.500-4C2.500 6.800 3.700 5.400 5.600 5 5.800 3 7.600 1.500 10 1.500z" fill="#5f8f4e" stroke="#2f5a30" stroke-width="1.200"/></svg>';
/** Versatz der Beiblätter (Loggia, Sternwarte) neben Blatt 5 */
export const BEIBLATT = blatt(5, true).beiblatt.map((b) => b.dz);
const mitBaum = (k) => blatt(k).baeume.length > 0;

/** Umschalter und Farben. Ziffern 1 bis 6 von unten nach oben */
export const umschalter = () => `<nav class="karte-etagen papier" aria-label="Etage wählen"><h3 class="druck">Etage</h3><div class="wahl">${ETAGEN.map((e, i) => `<button data-e="${e.k}" aria-pressed="false" aria-label="${e.name}${mitBaum(e.k) ? ', mit Baumzimmer' : ''}"><span class="n">${e.kurz}</span>${mitBaum(e.k) ? BAUM : '<i></i>'}<span class="t">${6 - i}</span></button>`).join('')}</div><ul>${Object.values(GRUPPEN).map(([n, f]) => `<li><i style="background:${f}"></i>${n}</li>`).join('')}<li>${BAUM}Baumzimmer</li></ul></nav>`;

const WITZ = {
  aula: 'Reden, Theater, Abschlussball. Die letzte Reihe hört nichts und klatscht trotzdem.', mensa: 'Dienstag ist Nudeltag. Die anderen Tage auch oft.', sekretariat: 'Hier liegen Krankmeldungen, Fundsachen und die wahre Macht.', direktor: 'Man wird gebeten. Man kommt selten freiwillig.', lehrer: 'Kaffee, Korrekturen, Kopierstau.', wc: 'Die Seife ist diesmal wirklich da.', bibliothek: 'Leise. Auch die Chipstüte.', schach: 'Der König kippt, die Uhr läuft.', heizung: 'Hier ist es warm. Oben manchmal auch.', hausmeister: 'Er hat einen Schlüssel für alles und eine Meinung dazu.', kopierer: 'Papierstau in Fach zwei. Immer in Fach zwei.', loggia: 'Unterricht an der frischen Luft. Hefte festhalten.', sternwarte: 'Näher kommt man den Sternen im Unterricht nicht.', server: 'Bitte nichts ausstecken. Auch nicht kurz.', chemie: 'Riecht nach Schwefel und schlechten Ideen.', band: 'Drei Akkorde, vier Leute, viel Lautstärke.', foyer: 'Hier geht es rein, raus und nach oben.', kranken: 'Einmal hinlegen, bitte.', fahrrad: 'Platz für viele Räder und ein vergessenes Einrad.', kueche: 'Zutritt nur mit Haube und guter Laune.', informatik: 'Hast du schon aus- und wieder eingeschaltet?', musik: 'Das Klavier ist gestimmt. Die Klasse nicht immer.', kunst: 'Der Pinsel gehört ins Wasserglas, nicht in den Tee.',
};
/** Räume eines Blatts als Kartenzeichen, Lage samt Beiblatt */
export function raeume(k) {
  const B = blatt(k, true), L = []; for (const [q, dx, dz] of [[B, 0, 0], ...B.beiblatt.map((b) => [b.B, b.dx, b.dz])]) for (const f of q.formen) if (f.R) L.push({ id: 'raum:' + f.R.id, art: 'raum', R: f.R, f, dx, dz, x: f.x + dx, z: f.z + dz, name: f.R.name, da: true, wie: 'bild' }); return L;
}
export const treffer = (L, x, z) => L.find((o) => drin(o.f.p, x - o.dx, z - o.dz)) ?? null;
function drin(p, x, z) { let i = false; for (let a = 0, b = p.length - 1; a < p.length; b = a++) if (p[a][1] > z !== p[b][1] > z && x < (p[b][0] - p[a][0]) * (z - p[a][1]) / (p[b][1] - p[a][1]) + p[a][0]) i = !i; return i; }

export function zettel(o, hier, kappe) {
  const R = o.R, G = GRUPPEN[gruppe(R)]; return `<div class="kopf"><b class="raumnr" style="background:${G[1]}">${esc(R.nr)}</b><div><span class="art kapital">${esc(R.baum ? 'Baumzimmer' : R.typ === 'klasse' ? 'Klassenraum' : { fach: 'Fachraum', werk: 'Kunst und Werken', amt: 'Büro', wc: 'Toilette', rest: 'Nebenraum' }[gruppe(R)] ?? 'Für alle')}</span><h3 class="druck">${esc(R.name)}</h3></div></div>${R.baum ? '<p>Hier wächst ein Baum aus dem Fenster. Die Miete zahlt er in Laub.</p>' : WITZ[R.typ] ? `<p>${WITZ[R.typ]}</p>` : ''}<div class="zeile ziffern"><span>${etagenName(R.etage)}</span><span>${hier ? 'Du stehst drin' : ''}</span></div><div class="knoepfe">${hier ? '' : `<button class="knopf rot sofort" data-k="sofort">Sofort hin ${kappe}</button>`}</div>`;
}

/** Maßstab und Mitte, mit denen das ganze Haus zwischen die Tafeln passt. a = { l, t, r, b } freie Fläche */
export function passend(a, W, H) { const [x0, z0, x1, z1] = GRENZE, s = Math.min((a.r - a.l) / (x1 - x0 + 5), (a.b - a.t) / (z1 - z0 + 5)); return { s, x: (x0 + x1) / 2 - ((a.l + a.r) / 2 - W / 2) / s, z: (z0 + z1) / 2 - ((a.t + a.b) / 2 - H / 2) / s }; }

const schilder = { k: null, L: [] };
/** Namen neu verteilen: nur bei anderem Blatt oder Maßstab */
function verteile(g, k, L, s, u) {
  const key = `${k}|${s.toFixed(2)}|${u}`; if (schilder.k === key) return schilder.L; schilder.k = key; const klein = Math.max(8.6, 8.4 * u), gross = 14.5 * u;
  return schilder.L = L.map((o) => { const b = o.f.w * s - 5, h = o.f.d * s - 5; if (b < h * .7) { const T = zeilen(g, o.R.name, h, b + 2, klein, gross) ?? zeilen(g, o.R.nr, b, h, klein, gross) ?? zeilen(g, o.R.nr, h, b + 2, klein, gross); return T && { o, T, quer: T.z[0] !== o.R.nr || T.px > b / 2 }; } /* schmale Kammern: Name hochkant */ const T = zeilen(g, o.R.name, b, h, klein, gross) ?? zeilen(g, kurz(o.R), b, h, klein, gross) ?? zeilen(g, o.R.nr, b, h, klein, gross); if (!T) return null; const nr = T.px >= 10.5 * u && h - T.z.length * T.px * 1.08 > 13 * u && T.z[0] !== o.R.nr; return { o, T, nr }; }).filter(Boolean);
}
/** ganzes Bild. v = { x, z, s } im örtlichen System; hier = Raum der Figur, ziel = gewählter Raum, ueber = der unterm Zeiger */
export function zeichne(g, { v, W, H, u, dpr, k, L, hier, wahl, ueber }) {
  const X = (x) => (x - v.x) * v.s + W / 2, Y = (z) => (z - v.z) * v.s + H / 2, B = blatt(k, true); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#efe5cb'; g.fillRect(0, 0, W, H); g.save(); g.translate(W / 2, H / 2); g.scale(v.s, v.s); g.translate(-v.x, -v.z);
  for (const q of male(g, k, { px: v.s, gross: true })) void q; const da = hier && L.find((o) => o.R.id === hier); if (da) leuchte(g, da.f.p, v.s, { dx: da.dx, dz: da.dz, rand: '#a8741a' }); if (ueber && ueber !== wahl) leuchte(g, ueber.f.p, v.s, { dx: ueber.dx, dz: ueber.dz, fuell: 'rgba(255,255,255,.4)', rand: '#3a3127' }); if (wahl) leuchte(g, wahl.f.p, v.s, { dx: wahl.dx, dz: wahl.dz, fuell: 'rgba(181,57,43,.16)' }); g.restore();
  for (const [q, dz] of [[B, 0], ...B.beiblatt.map((b) => [b.B, b.dz])]) for (const t of q.treppen) { const r = Math.min(6.5 * u, v.s * .62); if (t.auf) pfeil(g, X(t.auf[0]), Y(t.auf[1] + dz), r, true); if (t.ab) pfeil(g, X(t.ab[0]), Y(t.ab[1] + dz), r, false); }
  for (const { o, T, nr, quer } of verteile(g, k, L, v.s, u)) { const x = X(o.x), y = Y(o.z), d = nr ? 6 * u : 0; if (quer) { g.save(); g.translate(x, y); g.rotate(-Math.PI / 2); text(g, T, 0, 0); g.restore(); continue; } text(g, T, x, y - d); if (nr) { g.font = `600 ${9.5 * u}px ${schrift(9).split('px ')[1]}`; g.fillStyle = 'rgba(29,23,18,.62)'; g.fillText(o.R.nr, x, y - d + (T.z.length * T.px * 1.08) / 2 + 6.5 * u); } }
  const px = Math.max(9, 10.5 * u); for (const t of B.raus) { if (t.dach && v.s < 7 * u) continue; const q = t.n[0] ? 2.4 : 2.1, x = X(t.x + t.n[0] * q), y = Y(t.z + t.n[1] * q) + t.n[1] * px * .5; g.font = schrift(px); g.textAlign = t.n[0] > 0 ? 'left' : t.n[0] < 0 ? 'right' : 'center'; g.textBaseline = 'middle'; g.lineWidth = px * .34; g.strokeStyle = '#efe5cb'; g.strokeText(t.name, x, y); g.fillStyle = '#1f6b40'; g.fillText(t.name, x, y); }
  for (const b of B.beiblatt) { const F = b.B.formen, m = Math.sign(b.dz), x = (Math.min(...F.map((f) => f.x - f.w / 2)) + Math.max(...F.map((f) => f.x + f.w / 2))) / 2, z = m * Math.max(...F.map((f) => m * f.z + f.d / 2)); text(g, { px, z: [b.text] }, X(x), Y(z + b.dz) + m * px * 1.3, '#6d5230', '#efe5cb'); }
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
}
