// Gemeinsame Bildtafel der Schule: ein Atlas 2048 × 2048 mit allen Tafeln, Postern, Schülerbildern, Schildern und Papieren. Die Plätze stehen sofort fest (uv() geht ohne Zeichnung),
// gezeichnet wird erst, wenn jemand die Schule betritt: yield* zeichnen(ctx). Bis dahin zeigt der Stoff 'tafel' ein helles Grau.
//   stoffe.js:  tafel: map = textur()          raeume.js: b.bild = (...a) => bild(b, ...a)          b.bild('tafel_mathe', x, y, z, ry, 2, 1)
import * as THREE from 'three';
import { schriften, zufall } from './bilder-stift.js';
import { tafeln } from './bilder-tafeln.js';
import { kunst } from './bilder-kunst.js';
import { karten } from './bilder-karten.js';
import { poster } from './bilder-poster.js';
import { aushang } from './bilder-aushang.js';
import { schilder, raumschilder, planPunkt } from './bilder-schilder.js';
import { ETAGE } from './plan.js';

const G = 2048, LUFT = 4, B = { ...tafeln, ...kunst, ...karten, ...poster, ...aushang, ...schilder, ...raumschilder };
// ---------- Plätze: Liste größter freier Rechtecke, jedes Feld so weit oben wie möglich, hohe zuerst (von 18 erprobten Reihenfolgen die dichteste). Noch frei: rund 5 %
const PLATZ = {}; let voll = 0;
(() => {
  let frei = [[0, 0, G, G]];
  for (const [n, w0, h0] of Object.entries(B).map(([n, [w, h, , a]]) => [n, Math.round(w * (a?.fein ?? 1)), Math.round(h * (a?.fein ?? 1))]).sort((a, b) => b[2] - a[2] || b[1] - a[1])) {
    const w = w0 + LUFT, h = h0 + LUFT; let best = null; for (const f of frei) if (f[2] >= w && f[3] >= h && (!best || f[1] < best[1] || f[1] === best[1] && f[0] < best[0])) best = f;
    if (!best) { console.warn('[schule] Bildtafel voll bei ' + n); PLATZ[n] = [0, 0, 8, 8]; continue; }
    const [x, y] = best, N = []; PLATZ[n] = [x + LUFT / 2, y + LUFT / 2, w0, h0]; voll += w * h;
    for (const f of frei) { const [a, c, d, e] = f; if (x >= a + d || x + w <= a || y >= c + e || y + h <= c) { N.push(f); continue; } if (x > a) N.push([a, c, x - a, e]); if (x + w < a + d) N.push([x + w, c, a + d - x - w, e]); if (y > c) N.push([a, c, d, y - c]); if (y + h < c + e) N.push([a, y + h, d, c + e - y - h]); }
    frei = N.filter((f, i) => f[2] > 16 && f[3] > 16 && !N.some((q, j) => i !== j && f[0] >= q[0] && f[1] >= q[1] && f[0] + f[2] <= q[0] + q[2] && f[1] + f[3] <= q[1] + q[3] && (j < i || f[2] !== q[2] || f[3] !== q[3] || f[0] !== q[0] || f[1] !== q[1])));
  }
})();
/** belegter Anteil des Atlas (für die Prüfung) */
export const belegt = () => voll / G / G;
const angabe = (n) => B[n]?.[3] ?? {}, fehlt = new Set();
const platz = (n) => { const p = PLATZ[n]; if (p) return p; if (!fehlt.has(n)) { fehlt.add(n); console.warn(`[schule] Bild „${n}“ gibt es nicht`); } return PLATZ.hier; };
/** alle Namen, wahlweise nur mit diesem Anfang: namen('kunst_') */
export const namen = (anfang = '') => Object.keys(B).filter((n) => n.startsWith(anfang));
/** Feld im Atlas [u0, v0, u1, v1], v nach oben (wie Bau.quad) */
export function uv(name) { const [x, y, w, h] = platz(name), e = .5; return [(x + e) / G, 1 - (y + h - e) / G, (x + w - e) / G, 1 - (y + e) / G]; }
/** Seitenverhältnis Breite / Höhe */
export const seite = (name) => { const p = platz(name); return p[2] / p[3]; };

// ---------- Zeichnen
let tex = null, lauf = null, fertig = false;
/** die Textur selbst, sofort benutzbar; vor dem Zeichnen ein kleines graues Feld */
export function textur() { if (tex) return tex; const c = document.createElement('canvas'); c.width = c.height = 4; const g = c.getContext('2d'); g.fillStyle = '#d8d5cc'; g.fillRect(0, 0, 4, 4); tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 6; tex.name = 'schule-bilder'; return tex; }
export const bereit = () => fertig;
/** Bildtafel zeichnen, Pause spätestens alle 3 ms. Mehrfach aufrufen schadet nicht: alle warten auf dieselbe Zeichnung. ctx nur für das Hochladen in einem eigenen Schritt */
export function* zeichnen(ctx) { const t = textur(); if (fertig) return t; lauf ??= malen(ctx); while (!fertig) { if (lauf.next().done) break; yield; } return t; }
/** Druckfarben: nimmt dem fertigen Feld einen Teil der Sättigung, damit Poster und Aushänge nach Schuldrucker aussehen und nicht nach Bonbon */
const MATT = [[/^(ag_|plakat_|zeitung_|zettel_|fundsachen|buecher|ordner)/, .52], [/^(poster_|karte_|buehnenbild|stundenplan|speiseplan)/, .46], [/^(monitor_|aquarium|wegweiser_|erste_hilfe)/, .24], [/^(raucher|kopierer|sekretariat|schulleitung|lehrerzimmer|essen_|handy|aula|mensa|garderobe|aufs_dach|schuhe|server|kein_aufzug|tafeldienst|ruhe|nicht_|rechts_)/, .4]];
const matt = (g, n, w, h) => { const m = MATT.find(([re]) => re.test(n)); if (!m) return; g.globalCompositeOperation = 'saturation'; g.fillStyle = `rgba(128,128,128,${m[1]})`; g.fillRect(-4, -4, w + 8, h + 8); g.globalCompositeOperation = 'source-over'; };
function* malen(ctx) {
  const c = document.createElement('canvas'); c.width = c.height = G; const g = c.getContext('2d'); g.fillStyle = '#d8d5cc'; g.fillRect(0, 0, G, G); yield; yield* schriften(g); let t0 = performance.now(), i = 0;
  for (const n in B) { const [x, y, W, H] = PLATZ[n], [w, h, d, a] = B[n], f = a?.fein ?? 1; i++; g.save(); g.beginPath(); g.rect(x - LUFT / 2, y - LUFT / 2, W + LUFT, H + LUFT); g.clip(); g.translate(x, y); if (f !== 1) g.scale(f, f); { const s = d(g, w, h, zufall(i * 977 + 13)); if (s?.next) while (!s.next().done) { if (performance.now() - t0 > 2.2) { yield; t0 = performance.now(); } } } matt(g, n, w, h); g.restore(); if (performance.now() - t0 > 2.2) { yield; t0 = performance.now(); } }
  yield; tex.dispose(); tex.image = c; tex.needsUpdate = true; ctx?.renderer?.initTexture?.(tex); fertig = true;
}

// ---------- Aufhängen. b = Bau, (x, y, z) = Mitte auf der Wandfläche, ry = Blickrichtung (0 = +z, Süden; Pi/2 = Osten)
const ecken = (x, y, z, ry, kipp = 0) => { const c = Math.cos(ry), s = Math.sin(ry), kc = Math.cos(kipp), ks = Math.sin(kipp); return (a, h, d = 0) => { const A = a * kc - h * ks, H = a * ks + h * kc; return [x + c * A + s * d, y + H, z - s * A + c * d]; }; };
/** Scheibe oder Viereck mit Bild; P(a, h) -> Punkt, n Normale */
function flaeche(b, name, P, w, h, o) {
  const u = uv(name), f = o.hell ?? '#ffffff', k = o.k ?? 'tafel', a = w / 2, e = h / 2; if (!(o.rund ?? angabe(name).rund)) { b.quad(k, P(-a, -e), P(a, -e), P(a, e), P(-a, e), f, u); return; }
  const n = 24, p = []; for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2; p.push([Math.cos(t) * .985, Math.sin(t) * .985]); } const A = P(0, 0, 0), N = P(0, 0, 1); b.poly(k, p, null, (x, y) => P(x * a, y * e), [N[0] - A[0], N[1] - A[1], N[2] - A[2]], f, (x, y) => [u[0] + (x + 1) / 2 * (u[2] - u[0]), u[1] + (y + 1) / 2 * (u[3] - u[1])]);
}
/**
 * Bild an die Wand. w Breite in m, h Höhe (weglassen = Seitenverhältnis des Feldes). o: rahmen Farbe → schmaler Rahmen; rb Rahmenbreite (.025); tief Ausladung (.02); rk Stoff des Rahmens ('lack');
 * ab Abstand von der Wand (.012 ohne Rahmen); kipp schief hängen (Bogenmaß); hell Eckenfarbe zum Abdunkeln; rund; k anderer Stoff mit derselben Textur; hier [x, z] Standort auf dem Fluchtplan (sonst der Ort des Schilds)
 */
export function bild(b, name, x, y, z, ry = 0, w = 1, h = w / seite(name), o = {}) {
  if (h && typeof h === 'object') { o = h; h = w / seite(name); } const P = ecken(x, y, z, ry, o.kipp), t = o.tief ?? .02, ab = o.rahmen ? t + .003 : o.ab ?? .012, Q = (a, e, d = 0) => P(a, e, ab + d); flaeche(b, name, Q, w, h, o);
  if (o.rahmen) { const r = o.rb ?? .025, a = w / 2 + r, e = h / 2 + r, k = o.rk ?? 'lack', c = o.rahmen; if (o.rund ?? angabe(name).rund) { for (let i = 0; i < 24; i++) { const p = (j, f, d) => P(Math.cos(j / 24 * 6.28319) * (w / 2 + f), Math.sin(j / 24 * 6.28319) * (h / 2 + f), d); b.quad(k, p(i, -.02, t + .006), p(i, r, t + .006), p(i + 1, r, t + .006), p(i + 1, -.02, t + .006), c); b.quad(k, p(i, r, 0), p(i + 1, r, 0), p(i + 1, r, t + .006), p(i, r, t + .006), c); } } else { const v = t + .008, i = w / 2 - .002, j = h / 2 - .002, S = [[-a, -e], [a, -e], [a, e], [-a, e]], I = [[-i, -j], [i, -j], [i, j], [-i, j]]; for (let q = 0; q < 4; q++) { const m = (q + 1) % 4; b.quad(k, P(...S[q], v), P(...S[m], v), P(...I[m], v), P(...I[q], v), c); b.quad(k, P(...S[q], 0), P(...S[m], 0), P(...S[m], v), P(...S[q], v), c); } } }
  if (name.startsWith('flucht_')) { const [u, v] = planPunkt(...(o.hier ?? [x, z])); if (u > .01 && u < .99 && v > .08 && v < .9) { const s = w * .034; flaeche(b, 'hier', (a, e, d = 0) => Q((u - .5) * w + a, (.5 - v) * h + e, d + .002), s, s, {}); } }
}
/** Bild liegend (Teppich, Teller, Blatt, Schachbrett): Mitte x, z, Höhe y, oben im Bild zeigt nach ry (0 = −z, Norden) */
export function liegend(b, name, x, y, z, ry = 0, w = .3, h = w / seite(name), o = {}) { if (h && typeof h === 'object') { o = h; h = w / seite(name); } const c = Math.cos(ry), s = Math.sin(ry); flaeche(b, name, (a, e, d = 0) => [x + c * a - s * e, y + d, z - s * a - c * e], w, h, o); }
/** Wandfläche mit einem kachelbaren Bild füllen (raute, mosaik_1, mosaik_2): x, y, z = Mitte, w × h in m, kw/kh = Maß einer Kachel. Angeschnittene Kacheln werden sauber abgeschnitten */
export function kacheln(b, name, x, y, z, ry, w, h, o = {}) { const A = angabe(name), kw = o.kw ?? A.kw ?? 1, kh = o.kh ?? A.kh ?? 1, u = uv(name), P = ecken(x, y, z, ry), ab = o.ab ?? .01; for (let j = 0; j * kh < h - 1e-4; j++) for (let i = 0; i * kw < w - 1e-4; i++) { const a = i * kw, e = j * kh, a1 = Math.min(w, a + kw), e1 = Math.min(h, e + kh), q = [u[0], u[1], u[0] + (u[2] - u[0]) * (a1 - a) / kw, u[1] + (u[3] - u[1]) * (e1 - e) / kh]; b.quad(o.k ?? 'tafel', P(a - w / 2, e - h / 2, ab), P(a1 - w / 2, e - h / 2, ab), P(a1 - w / 2, e1 - h / 2, ab), P(a - w / 2, e1 - h / 2, ab), o.hell ?? '#ffffff', q); } }
/** Raumschild mit Nummer und Name neben der Tür; R = Eintrag aus RAUM. Vorgabe 40 × 10 cm, Rahmen in der Türfarbe der Etage */
export function raumschild(b, R, x, y, z, ry, o = {}) { bild(b, 'raum_' + R.id, x, y, z, ry, o.w ?? .4, { rahmen: ETAGE[Math.min(5, R.etage)].tuer, rb: .008, tief: .008, ...o }); }
