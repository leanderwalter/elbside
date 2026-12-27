// Die Baummieter: sechs Bäume, die in Trögen mit Lavaerde hinter der Fassade stehen und aus unverglasten Fenstern hinauswachsen. Gestalt (Stamm, Äste, Blattlage) rechnet baum-form.js nach den Fotos, hier wird gebaut.
//   *baum(b, B)    Außenbau, b = Bau im Hausystem: Baum ganz (auch der Stamm im Trog), Rahmen mit Kreuzsprosse ohne Glas, Gitter, Taubenspieße, Kokosstrick und die Nische, soweit man sie von draußen sieht (Seiten, Decke, Erde, hintere Scheibe).
//                  Die hintere Scheibe zeigt nur nach außen: vom Zimmer aus ist sie unsichtbar, dort schaut man durch die Glaswand aus nische() auf denselben Stamm. Ein Baum, ein Zeichenaufruf, kein doppelter Bestand.
//   *nische(b, B)  Innen, b = Bau des Raums mit den Stoffen aus stoffe.js (wand, glatt, holz, metall, glas): Brüstung, Wangen, Glaswand mit offenem Flügel zum Zimmer, Kollision.
//   rutsche(B, boden)  Weg in den Baum und hinunter, siehe baum-form.js
//   oeffnung(B, s, farben)  Eintrag für die Fensterliste der Fassade
import * as THREE from 'three';
import { ton, form } from '../lib-hundert.js';
import { edition } from '../../core/edition.js';
import { U } from '../../world/vegetation-material.js';
import { NISCHE, LICHT, ETAGE, raum } from './plan.js';
import { FORM, geripp } from './baum-form.js';
import { InnenMaterial } from './stoffe.js';
export { rutsche, krone, stammpunkt, sohle, mieter, FORM } from './baum-form.js';

const RAHMEN = '#2f353b', STRICK = '#94633a', SCHEIBE = '#4c6662', TIEF = .34; // Fassadenwand; dahinter beginnt die Nische
/** halbe Breite der Nische: etwas breiter als das Fenster, aber nie durch eine Trennwand */
const seiten = (B) => { const R = raum(B.raum), h = B.b / 2 + .24, l = Math.max(R.x0, B.x - h), r = Math.min(R.x1, B.x + h); return [l - R.x0 < .3 ? R.x0 : l, R.x1 - r < .3 ? R.x1 : r]; };
export const oeffnung = (B, s, band) => ({ s, y: B.y, w: B.b, h: B.h, k: B.k, band, bw: .34, leer: 1, tief: TIEF, baum: B.id });

// ---------------------------------------------------------------- Laub: Zweige auf einer Tafel (Linde, Rotdorn, Feldahorn, Birke, dazu Ährengras für die Dachwiese), im Winter dieselben Karten als verschneites Reisig
let stoff = null;
const zelle = (i) => [i % 3 / 3, (i / 3 | 0) * .5];
/** malt Feld für Feld, zwischen zwei Feldern wird abgegeben */
function* male(kahl) {
  const n = 1536, m = 1024, h = 512, c = new OffscreenCanvas(n, m), g = c.getContext('2d', { willReadFrequently: true }); let a = 5; const r = () => { a = a * 16807 % 2147483647; return a / 2147483647; }; g.lineCap = 'round'; g.lineJoin = 'round';
  const blatt = [
    (s) => { g.moveTo(0, 0); g.bezierCurveTo(-s * .3, -s * .28, -s * .78, s * .02, -s * .56, s * .5); g.quadraticCurveTo(-s * .4, s * .86, 0, s * 1.2); g.quadraticCurveTo(s * .4, s * .86, s * .56, s * .5); g.bezierCurveTo(s * .78, s * .02, s * .3, -s * .28, 0, 0); }, // Linde: Herz mit Spitze
    (s) => { g.moveTo(0, 0); for (const [x, y] of [[-.18, .3], [-.62, .42], [-.36, .62], [-.56, .92], [-.2, .9], [0, 1.2], [.2, .9], [.56, .92], [.36, .62], [.62, .42], [.18, .3]]) g.lineTo(x * s, y * s); }, // Rotdorn: tief gelappt
    (s) => { g.moveTo(0, 0); for (const [x, y] of [[-.5, .02], [-.42, .3], [-.86, .52], [-.46, .7], [-.34, 1], [0, 1.22], [.34, 1], [.46, .7], [.86, .52], [.42, .3], [.5, .02]]) g.quadraticCurveTo(x * s * .82, y * s, x * s, y * s); }, // Feldahorn: fünf runde Lappen
    (s) => { g.moveTo(0, 0); g.quadraticCurveTo(-s * .62, s * .3, -s * .34, s * .72); g.quadraticCurveTo(-s * .16, s * .95, 0, s * 1.2); g.quadraticCurveTo(s * .16, s * .95, s * .34, s * .72); g.quadraticCurveTo(s * .62, s * .3, 0, 0); }, // Birke: kleine Raute
  ], art = [{ n: 34, s: 62, h: [86, 102], S: 48, l: [23, 42] }, { n: 66, s: 44, h: [88, 106], S: 60, l: [16, 30], bluete: 8 }, { n: 52, s: 46, h: [82, 102], S: 38, l: [20, 37] }, { n: 46, s: 40, h: [72, 90], S: 52, l: [30, 48] }];
  for (let k = 0; k < 4; k++) {
    const [zx, zy] = zelle(k), A = art[k]; g.save(); g.translate(zx * n + h / 2, m - zy * m); g.beginPath(); g.rect(-h / 2 + 3, -h + 3, h - 6, h - 6); g.clip(); // Ursprung unten Mitte, der Zweig wächst nach oben (−y)
    const spitzen = [], zw = (x, y, w, l, d, tiefe) => { const X = x + Math.sin(w) * l, Y = y - Math.cos(w) * l, holz = kahl ? `hsl(${18 + r() * 10} ${16 + r() * 8}% ${22 + r() * 10}%)` : k === 1 ? '#6b5a35' : '#5d5136'; g.strokeStyle = holz; g.lineWidth = d; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + X) / 2 + (r() - .5) * l * .2, (y + Y) / 2, X, Y); g.stroke(); if (kahl && Math.abs(Math.sin(w)) > .12) { g.strokeStyle = `hsl(222 38% ${91 + r() * 7}%)`; g.lineWidth = d * .8 + 1.2; g.beginPath(); g.moveTo(x, y - d * .55); g.quadraticCurveTo((x + X) / 2, (y + Y) / 2 - d * .55, X, Y - d * .55); g.stroke(); }
      spitzen.push([X, Y, w], [(x + X) / 2, (y + Y) / 2, w]); if (tiefe > 0) for (const q of kahl ? [-.62, .05, .66] : [-.7, .05, .74]) zw(X, Y, w + q * (.7 + r() * .5), l * (q > -.1 && q < .1 ? .82 : .62) * (.85 + r() * .3), d * .68, tiefe - 1); };
    zw(0, 4, (r() - .5) * .1, 128, kahl ? 9 : 7, kahl ? 4 : 3);
    if (!kahl) {
      for (let i = 0; i < A.n * 1.6; i++) { const [x, y, w] = spitzen[r() * spitzen.length | 0], t = i / (A.n * 1.6), s = A.s * (.72 + r() * .5); g.save(); g.translate(x + (r() - .5) * 34, y + (r() - .5) * 34); g.rotate(w + Math.PI + (r() - .5) * 2.4); g.scale(.72 + r() * .3, 1); g.fillStyle = `hsl(${A.h[0] + r() * (A.h[1] - A.h[0])} ${A.S + r() * 12}% ${A.l[0] + t * (A.l[1] - A.l[0]) + r() * 7}%)`; g.beginPath(); blatt[k](s); g.closePath(); g.fill(); g.strokeStyle = 'rgba(20,40,10,.32)'; g.lineWidth = 1.4; g.stroke(); g.strokeStyle = `rgba(210,230,150,${k === 1 ? .1 : .28})`; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, s * 1.02); g.stroke(); g.restore(); }
      for (let i = 0; i < (A.bluete ?? 0); i++) { const [x, y] = spitzen[r() * spitzen.length | 0]; for (let j = 0; j < 12; j++) { const X = x + (r() - .5) * 46, Y = y + (r() - .5) * 38, s = 6 + r() * 4; g.fillStyle = `hsl(${334 + r() * 10} ${84 + r() * 12}% ${58 + r() * 14}%)`; g.beginPath(); for (let q = 0; q < 5; q++) { const e = q * 1.257; g.moveTo(X, Y); g.arc(X + Math.cos(e) * s * .7, Y + Math.sin(e) * s * .7, s * .62, 0, 7); } g.fill(); g.fillStyle = '#f3c6d2'; g.beginPath(); g.arc(X, Y, s * .25, 0, 7); g.fill(); } }
    } g.restore(); yield;
  }
  { const [zx, zy] = zelle(4); g.save(); g.translate(zx * n + h / 2, m - zy * m); g.beginPath(); g.rect(-h / 2 + 3, -h + 3, h - 6, h - 6); g.clip(); for (let i = 0; i < 120; i++) { const x = (r() - .5) * h * .84, l = h * (.42 + r() * .5), k = (r() - .5) * 150, t = r(), f = (a) => `hsl(${kahl ? 36 : 30 + r() * 16} ${kahl ? 26 : 48 + r() * 16}% ${a + t * 18}%)`; g.strokeStyle = f(kahl ? 58 : 50); g.lineWidth = 2.6 + r() * 1.6; g.beginPath(); g.moveTo(x, 6); g.quadraticCurveTo(x + k * .2, -l * .6, x + k, -l); g.stroke(); g.strokeStyle = kahl && t > .4 ? '#f2f3f8' : f(kahl ? 62 : 56); g.lineWidth = 6 + r() * 5; g.beginPath(); g.moveTo(x + k * .78, -l * .86); g.quadraticCurveTo(x + k * .92, -l * .94, x + k * 1.06, -l * 1.03); g.stroke(); } g.restore(); } // Gras: Halme mit Ähren
  { const [zx, zy] = zelle(5), x0 = zx * n, y0 = m - zy * m; g.strokeStyle = '#5c6268'; g.lineWidth = 2.2; g.beginPath(); for (let i = 5; i < h - 4; i += 11.5) { g.moveTo(x0 + i, y0 - 4); g.lineTo(x0 + i, y0 - h * .94); if (i < h * .93) { g.moveTo(x0 + 4, y0 - i); g.lineTo(x0 + h - 4, y0 - i); } } g.stroke(); g.strokeStyle = '#8b9094'; g.lineWidth = 2.4; g.beginPath(); for (let i = 6; i < h - 4; i += 8.5) { g.moveTo(x0 + i, y0 - h * .953); g.lineTo(x0 + i + (r() - .5) * 5, y0 - h + 3); } g.stroke(); } // Drahtgitter (Masche 4,5 cm), oben ein Streifen Taubenspieße
  const d = g.getImageData(0, 0, n, m), p = d.data, voll = kahl ? [120, 112, 108] : [70, 98, 44]; for (let i = 0; i < p.length; i += 4) if (p[i + 3] < 110) { p[i] = voll[0]; p[i + 1] = voll[1]; p[i + 2] = voll[2]; } yield; // sonst zieht die Verkleinerung schwarze Ränder
  const out = new Uint8Array(p.length); for (let y = 0; y < m; y++) out.set(p.subarray((m - 1 - y) * n * 4, (m - y) * n * 4), y * n * 4); // Datentexturen beginnen unten
  const t = new THREE.DataTexture(out, n, m, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const VOLL = {}, tafel = (kahl) => { const k = +!!kahl; if (VOLL[k]) return VOLL[k]; const l = male(!!kahl); let e = l.next(); while (!e.done) e = l.next(); return VOLL[k] = e.value; };
/** Stoff aller Blattkarten der Schule, einmal angelegt. Die Kartenspitzen wiegen sich mit dem Wind der Pflanzenwelt (vegetation-material.js), der Schatten bleibt stehen */
export function blattstoff(ctx) {
  if (stoff) return stoff; stoff = new THREE.MeshStandardMaterial({ map: tafel(edition.winter), vertexColors: true, roughness: .82, side: THREE.DoubleSide, name: 'baummieter' });
  const setz = () => { const w = +edition.winter; stoff.map = tafel(!!w); stoff.alphaTest = w ? .3 : .42; stoff.color.setScalar(w ? 1.3 : 1); }; setz(); ctx?.bus?.on?.('edition', setz);
  stoff.onBeforeCompile = (s) => { s.uniforms.uTime = U.uTime; s.uniforms.uWind = U.uWind;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform vec4 uWind;').replace('#include <begin_vertex>', `#include <begin_vertex>
      float bk = uv.x > .667 && uv.y > .5 ? 0. : fract(uv.y * 2.); bk *= bk; float bw = .35 + uWind.z; transformed += vec3(sin(uTime * 1.3 + position.x * 1.7 + position.y), .5 * sin(uTime * 1.9 + position.x * 2.3), cos(uTime * 1.1 + position.z * 1.9 + position.y * .7)) * bk * bw * .035 + vec3(sin(uTime * 6.1 + position.y * 9.), 0., cos(uTime * 5.3 + position.x * 8.)) * bk * bw * .008;`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal); /* beide Blattseiten im selben Licht, sonst ist jede zweite Karte schwarz */'); };
  stoff.customProgramCacheKey = () => 'baummieter'; return stoff;
}
/** dasselbe Laub fürs Zimmer: Licht des Hauses statt Sonne, und immer grün, denn drinnen ist geheizt */
let drinnen = null; const zimmerlaub = () => { if (drinnen) return drinnen; const m = drinnen = new InnenMaterial(); m.name = 'schule-zweige'; m.vertexColors = true; m.color.set('#ffffff'); m.roughness = .85; m.metalness = 0; m.wA.set(0, 1, 1, 0); m.wC.x = 1; m.alphaTest = .42; m.side = THREE.DoubleSide; m.map = VOLL[0]; return m; };
export const blattKarte = (b, Q, art, farbe, stoff = 'baumlaub') => { const t = b.t(stoff), [zu, zv] = zelle(art), e = .004, u0 = zu + e, u1 = zu + 1 / 3 - e, v0 = zv + e, v1 = zv + .5 - e, { p, a, s, n, l } = Q, w = Q.w / 2, P = (i, j) => [p[0] + s[0] * w * i + a[0] * l * j, p[1] + s[1] * w * i + a[1] * l * j, p[2] + s[2] * w * i + a[2] * l * j], i = b._v(t, P(-1, 0), n, farbe, u0, v0); b._v(t, P(1, 0), n, farbe, u1, v0); b._v(t, P(1, 1), n, farbe, u1, v1); b._v(t, P(-1, 1), n, farbe, u0, v1); t.i.push(i, i + 1, i + 2, i, i + 2, i + 3); };

// ---------------------------------------------------------------- draußen
export function* baum(b, B) {
  const F = FORM[B.id], G = geripp(B), n = B.n, X = (u) => B.x + n * u, Z = (o) => B.z + n * o, [xl, xr] = seiten(B); if (!b.T.has('baumlaub')) b.def('baumlaub', blattstoff(b.ctx), { uv: true }); yield;
  // Holz: Stamm rund, Äste kantig; die Rinde wird nach oben heller
  G.stamm.forEach((q, i) => { if (i) b.stab('holz', G.stamm[i - 1].p, q.p, G.stamm[i - 1].r, ton(F.rinde, .8 + .35 * i / G.stamm.length), i < 7 ? 6 : 4, q.r); }); for (const h of G.holz) if (!h.drin) b.stab('holz', h[0], h[1], h[2], ton(F.rinde, .92), 3, h[3]); yield;
  let k = 0; for (const q of G.blatt) { if (q.drin) continue; const h = q.hell; blattKarte(b, q, F.art, [F.ton[0] * h, F.ton[1] * h, F.ton[2] * h]); if (++k % 90 === 0) yield; } yield;
  // Kokosstrick am Riegel: Wicklung um den Stamm, je nach Baum mit Halteseilen nach drei Seiten
  const at = (y) => { let i = 1; while (i < G.stamm.length - 1 && G.stamm[i].p[1] < B.y + y) i++; const a = G.stamm[i - 1], c = G.stamm[i], t = Math.max(0, Math.min(1, (B.y + y - a.p[1]) / (c.p[1] - a.p[1]))); return { p: a.p.map((v, j) => v + (c.p[j] - v) * t), d: c.p.map((v, j) => v - a.p[j]), r: a.r + (c.r - a.r) * t }; }, S = at(F.strick), L = Math.hypot(...S.d);
  for (let i = -.6; i < 1; i += 1.2) { const e = (s) => S.p.map((v, j) => v + S.d[j] / L * s); b.stab('holz', e(i * .05 - .032), e(i * .05 + .032), S.r + .018, ton(STRICK, i < 0 ? .85 : 1.1), 5, S.r + .028); }
  const seil = (E) => { const m = S.p.map((v, j) => (v + E[j]) / 2 - (j === 1 ? .03 : 0)); b.stab('holz', S.p, m, .016, STRICK, 4); b.stab('holz', m, E, .016, ton(STRICK, .85), 4); }, riegel = B.y + B.h * .5; if (F.stern) { seil([X(-B.b / 2 + .1), riegel - .06, Z(-.24)]); seil([X(B.b / 2 - .1), riegel - .02, Z(-.24)]); seil([X(.12), B.y + B.h - .12, Z(-.24)]); } else seil([X(Math.sign(F.stamm[0][0]) * (B.b / 2 - .12)), riegel, Z(-.22)]);
  // Rahmen mit Kreuzsprosse, ohne Glas; Gitter nur in den unteren Feldern und nicht vor dem Stamm; Taubenspieße auf Sohle und Riegel
  const balken = (u, y, w, h, o = -.235, d = .07) => b.box('metall', X(u), B.y + y, Z(o), w, h, d, RAHMEN, { unten: true }); balken(0, B.h * .5 - .035, B.b, .07); const oben = B.k === 'arch' ? B.h - .02 : B.h; balken(F.stamm[0][0] > 0 ? -.03 : .03, 0, .07, oben); for (const s of [-1, 1]) balken(s * (B.b / 2 - .03), 0, .06, B.k === 'arch' ? B.h - B.b / 2 + .1 : B.h - .3); balken(0, 0, B.b, .06);
  const um = form(B.k, B.b, B.h), ium = um.map(([x, y]) => [x * (1 - .13 / B.b * 1.1), y < .01 ? y : y - .07]); for (let i = 1; i < um.length; i++) { const A = um[i], C = um[(i + 1) % um.length], D = ium[(i + 1) % um.length], E = ium[i]; if (A[1] < .02 && C[1] < .02 || C[1] < B.h * .4) continue; const P = ([x, y]) => [X(x), B.y + y, Z(-.2)]; b.quad('metall', P(A), P(C), P(D), P(E), RAHMEN); } yield;
  // Gitter und Spieße sind gemalte Flächen auf der Laubtafel: ein Viereck statt hundert Drähte
  const kreuzt = (() => { for (let i = 1; i < G.stamm.length; i++) if (n * (G.stamm[i].p[2] - B.z) > -.24) return [n * (G.stamm[i].p[0] - B.x), G.stamm[i].p[1] - B.y]; return [0, 9]; })(), uM = kreuzt[1] < B.h * .5 ? kreuzt[0] : 9;
  const draht = (u0, u1, y0, h, o, w0, w1, v0, v1) => { const t = b.t('baumlaub'), c = [1, 1, 1], N = [0, .3, n], P = (u, y) => [X(u), B.y + y, Z(o)], U = (a) => 2 / 3 + a / 3, V = (a) => .5 + a / 2, i = b._v(t, P(u0, y0), N, c, U(w0), V(v0)); b._v(t, P(u1, y0), N, c, U(w1), V(v0)); b._v(t, P(u1, y0 + h), N, c, U(w1), V(v1)); b._v(t, P(u0, y0 + h), N, c, U(w0), V(v1)); t.i.push(i, i + 1, i + 2, i, i + 2, i + 3); };
  const gitter = (a, c) => { const h = B.h * .5 - .07; if (c - a > .06) draht(a, c, .05, h, -.225, .02, .02 + (c - a) * .47, .02, .02 + h * .47); }, e0 = -B.b / 2 + .06; if (uM > 5) gitter(e0, -e0); else { gitter(e0, uM - .13); gitter(uM + .13, -e0); }
  for (const [y, o] of [[.035, -.12], [B.h * .5 + .03, -.215]]) draht(e0, -e0, y, .13, o, .02, .02 + B.b * .45, .955, .995); yield;
  // Nische, wie man sie von draußen sieht: dunkle Seiten, Lavaerde mit Trograd, hinten die zweite Fensterwand
  const zv = Z(-TIEF), zh = Z(-NISCHE), y0 = B.y - .16, y1 = Math.min(B.y + B.h + .22, raum(B.raum).y + LICHT - .04), W = '#8f8b83', q4 = (A, C, D, E, k2, c) => n > 0 ? b.quad(k2, A, C, D, E, c) : b.quad(k2, C, A, E, D, c);
  q4([xl, y0, zv], [xl, y0, zh], [xl, y1, zh], [xl, y1, zv], 'putz', ton(W, .8)); q4([xr, y0, zh], [xr, y0, zv], [xr, y1, zv], [xr, y1, zh], 'putz', ton(W, .72)); q4([xl, y1, zh], [xr, y1, zh], [xr, y1, zv], [xl, y1, zv], 'putz', ton(W, .55)); { const t = '#4a3029'; b.quad('stein', [xl, y0, Math.max(zv, zh)], [xr, y0, Math.max(zv, zh)], [xr, y0, Math.min(zv, zh)], [xl, y0, Math.min(zv, zh)], t); for (let i = 0; i < 4; i++) b.box('stein', xl + .12 + b.r() * (xr - xl - .24), y0 - .02, (zv + zh) / 2 + (b.r() - .5) * .55, .06 + b.r() * .07, .05 + b.r() * .03, .06 + b.r() * .06, ['#5a372c', '#3b2723', '#6d4436'][i % 3], { rot: b.r() * 3 }); } // Lavaerde: grobe rotbraune Brocken
  const R0 = (x0, x1, a, c, o, k2, f) => { const z = zh + n * o; q4([x0, a, z], [x1, a, z], [x1, c, z], [x0, c, z], k2, f); }; R0(xl, xr, y0, y1, .012, 'scheibe', '#ffffff'); const m = xr - xl; for (const t of [0, 1 / 3, 2 / 3, 1]) R0(xl + (m - .07) * t, xl + (m - .07) * t + .07, y0, y1, .03, 'metall', RAHMEN); for (const t of [0, .42, 1]) R0(xl, xr, y0 + (y1 - y0 - .07) * t, y0 + (y1 - y0 - .07) * t + .07, .034, 'metall', RAHMEN); yield;
}

// ---------------------------------------------------------------- drinnen
/** Vom Zimmer aus: Brüstung mit Holzbord, darüber drei Felder Glas, ein Flügel steht offen. Trog, Erde, Stamm und Laub gehören zum Außenbau und stehen schon da */
export function* nische(b, B) {
  const R = raum(B.raum), n = B.n, [xl, xr] = seiten(B), zi = B.z - n * TIEF, zf = B.z - n * NISCHE, yb = B.y - .12, yo = Math.min(R.y + 2.5, B.y + B.h + .3), W = '#efece4', S = ETAGE[R.etage].sockel, q4 = (A, C, D, E, k, c) => n > 0 ? b.quad(k, C, A, E, D, c) : b.quad(k, A, C, D, E, c), vorn = (x0, x1, a, c, o, k, f) => { const z = zf - n * o; q4([x0, a, z], [x1, a, z], [x1, c, z], [x0, c, z], k, f); };
  vorn(xl, xr, R.y, yb, 0, 'wand', S); vorn(xl, xr, yo, R.y + LICHT, 0, 'wand', W); // Brüstung und Sturz
  // Wangen: zum Zimmer hin, und 1 cm vor dem Außenputz noch einmal zur Nische hin. So trägt auch das Innere der Nische das ruhige Licht des Hauses
  const wange = (x, s, y0, y1, c) => { const A = [x, y0, zi], C = [x, y0, zf], D = [x, y1, zf], E = [x, y1, zi]; s * n > 0 ? b.quad('wand', A, C, D, E, c) : b.quad('wand', C, A, E, D, c); };
  for (const [x, s] of [[xl, -1], [xr, 1]]) { if (Math.abs(x - (s < 0 ? R.x0 : R.x1)) > .02) wange(x, s, R.y, R.y + LICHT, ton(W, .9)); wange(x - s * .01, -s, B.y - .15, yo, ton(W, .82)); } yield;
  b.box('holz', (xl + xr) / 2, yb - .02, zf - n * .06, xr - xl + .04, .05, .26, '#b08a5a', { unten: true }); // Fensterbord
  const m = xr - xl, f = m / 3, offen = FORM[B.id].stamm[0][0] * n > 0 ? 0 : 2, p = .07, stab = (x0, x1, a, c) => b.box('metall', (x0 + x1) / 2, a, zf + n * .02, x1 - x0, c - a, .07, RAHMEN, { unten: true });
  stab(xl, xr, yb + .03, yb + .1); stab(xl, xr, yo - p, yo); for (let i = 0; i <= 3; i++) stab(Math.max(xl, xl + f * i - p / 2), Math.min(xr, xl + f * i + p / 2), yb + .03, yo); const ym = yb + (yo - yb) * .44;
  for (let i = 0; i < 3; i++) if (i !== offen) { stab(xl + f * i, xl + f * (i + 1), ym - .03, ym + .03); vorn(xl + f * i + p / 2, xl + f * (i + 1) - p / 2, yb + .1, yo - p, -.02, 'glas', SCHEIBE); } yield;
  // Der offene Flügel steht schräg ins Zimmer, angeschlagen an der Außenseite
  { const s = offen ? 1 : -1, hx = offen ? xr - p / 2 : xl + p / 2, w = f - p, a = 1.25, dx = -s * Math.cos(a), dz = -n * Math.sin(a), P = (t, y) => [hx + dx * w * t, y, zf + dz * w * t], rot = Math.atan2(-dz, dx), y0 = yb + .1, y1 = yo - p; for (const [t, l] of [[.04, .055], [.96, .055]]) { const c = P(t, y0); b.box('metall', c[0], y0, c[2], l, y1 - y0, .05, RAHMEN, { rot }); } for (const y of [y0, ym - .02, y1 - .055]) { const c = P(.5, y); b.box('metall', c[0], y, c[2], w, .055, .045, RAHMEN, { rot, unten: true }); } b.quad('glas', P(.06, y0), P(.94, y0), P(.94, y1), P(.06, y1), SCHEIBE); b.quad('glas', P(.94, y0), P(.06, y0), P(.06, y1), P(.94, y1), SCHEIBE); { const c = P(.93, ym + .16); b.box('metall', c[0], c[1], c[2], .03, .13, .1, '#c9ccce', { rot, unten: true }); } }
  // Pflanzplatz im Licht des Zimmers: Decke, Lavaerde, Wurzelhals, Stamm bis zur Außenwand und die Zweige dahinter. Der Außenbau liegt einen Hauch darunter, bei Nacht wäre er von hier aus schwarz
  const F = FORM[B.id], G = geripp(B), ye = B.y - .145, yd = Math.min(B.y + B.h + .22, R.y + LICHT - .04) - .012, zM = (zi + zf) / 2, za = Math.max(zi, zf), zb = Math.min(zi, zf), rr = () => b.r();
  b.quad('wand', [xl, yd, zb], [xr, yd, zb], [xr, yd, za], [xl, yd, za], ton(W, .8)); b.quad('wand', [xl, ye, za], [xr, ye, za], [xr, ye, zb], [xl, ye, zb], '#3d2820');
  for (let i = 0; i < 46; i++) { const s = .035 + rr() * .075; b.box('wand', xl + .06 + rr() * (xr - xl - .12), ye - .02, zM + (rr() - .5) * (NISCHE - TIEF - .1), s * 1.3, .02 + s * .5, s, ['#6a4030', '#3b2723', '#7c4c38', '#55342a', '#8a5a44'][i % 5], { rot: rr() * 3, keil: .55 }); } yield;
  const fuss = G.stamm[0].p, r0 = G.stamm[0].r; b.dreh('wand', fuss[0], fuss[2], [[r0 * 3.4, ye - .01], [r0 * 2.2, ye + .035], [r0 * 1.25, ye + .1]], 9, '#4a3026');
  for (let i = 0; i < 5; i++) { const a = i * 1.26 + F.seed; b.stab('holz', [fuss[0], ye + .13, fuss[2]], [fuss[0] + Math.cos(a) * r0 * 3.2, ye - .01, fuss[2] + Math.sin(a) * r0 * 3.2], r0 * .55, ton(F.rinde, .8), 5, r0 * .16); }
  for (let i = 1; i < G.stamm.length; i++) { const A = G.stamm[i - 1], E = G.stamm[i], o = (p) => n * (p[2] - B.z), a = o(A.p), e = o(E.p); if (a > -.24) break; const t = e > -.2 ? (-.2 - a) / (e - a) : 1, m = A.p.map((v, j) => v + (E.p[j] - v) * t); b.stab('holz', A.p, m, A.r + .004, ton(F.rinde, .95), 8, A.r + (E.r - A.r) * t + .004); }
  for (const h of G.holz) if (h.drin) b.stab('holz', h[0], h[1], h[2], F.rinde, 4, h[3]); yield; if (!VOLL[0]) VOLL[0] = yield* male(false);
  if (!b.T.has('zweige')) b.def('zweige', zimmerlaub(), { uv: true }); let zahl = 0; for (const q of G.blatt) if (q.drin) { const h = .95 + rr() * .4; blattKarte(b, { ...q, n: [0, .5, -n * .87] }, F.art, [F.ton[0] * h, F.ton[1] * h, F.ton[2] * h], 'zweige'); if (++zahl % 20 === 0) yield; } yield;
  // Hier steht der Trog: niemand läuft hinein, das Bord ist zu hoch zum Hinaufsteigen. In den Baum geht es über rutsche()
  b.kasten((xl + xr) / 2, (zi + zf) / 2, m, Math.abs(zi - zf) + .1, R.y - .05, R.y + 2.1); yield;
}
