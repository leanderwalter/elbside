// Wichteltour: Kulisse und Requisiten. Alles aus eingefärbten Grundkörpern, je Oberfläche ein Netz (b = matt, l = leuchtet).
// Zielstücke stehen im Wandrahmen: Wand bei z = 0, Straße bei +z, x entlang der Wand. basis = Drehung um y und Lage.
import * as THREE from 'three';
import { Bau, MATT } from './paketbote-modelle.js';
const { PI, sin, cos, round } = Math, TAU = PI * 2, SCHNEE = '#f3f7fb', TANNE = '#2f5a3a', TANNE2 = '#3d6d47', ROT = '#b5342a', GOLD = '#e0b04a', HOLZ = '#8a5d38', HOLZ2 = '#6f4a2c', STEIN = '#cfc4ad', STEIN2 = '#b7ab95', KERZE = '#ffd58a';
export { Bau, MATT };
const FARBE = ['#7c2f28', '#2f5146', '#31496b', '#5a3a24', '#6b2440', '#3c5a2e'], BIRNE = ['#ffcf6b', '#ff7a5c', '#8fd6ff', '#ffe9b8', '#9be58a'];

/** Zweigkranz mit Schleife, Mitte (x, y, z), Blick +z */
function kranz(b, l, x, y, z, R = .24) { b.ring(R, R * .3, x, y, z, TANNE, 0, 0, 18); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; b.kugel(.035, x + cos(a) * R, y + sin(a) * R, z + .07, i % 3 ? ROT : GOLD, 1, 1, 1, 6); } for (const s of [-1, 1]) b.box(.16, .09, .03, x + s * .08, y - R, z + .09, ROT, 0, 0, s * .4).box(.06, .2, .02, x + s * .06, y - R - .13, z + .08, ROT, 0, 0, s * .25); void l; }
/** Tännchen im Topf mit Lichtern */
export function tanne(b, l, x, z, h, topf = true, y = 0) {
  if (topf) b.zyl(.17, .13, .26, x, y + .13, z, '#9a5436', 0, 0, 0, 10); else b.zyl(.05, .06, .3, x, y + .15, z, HOLZ2, 0, 0, 0, 7); const y0 = y + .22, n = h > 1.4 ? 4 : 3;
  for (let i = 0; i < n; i++) { const k = i / n, r = h * .3 * (1 - k * .72), q = h * .42; b.add(new THREE.ConeGeometry(r, q, 10), i % 2 ? TANNE2 : TANNE, b.m(x, y0 + q / 2 + k * h * .72, z)); b.add(new THREE.ConeGeometry(r * .8, q * .5, 9), SCHNEE, b.m(x, y0 + q * .79 + k * h * .72, z)); }
  for (let i = 0; i < n * 4; i++) { const k = i / (n * 4), a = i * 2.4, r = h * .29 * (1 - k * .85) + .03; l.kugel(.026, x + cos(a) * r, y0 + .1 + k * h * .86, z + sin(a) * r, BIRNE[i % 5], 1, 1, 1, 5); }
}
/** Lichterkette, durchhängend, von a nach b */
export function kette(b, l, p, q, tief, n, bunt = false) { const pt = (t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - tief * 4 * t * (1 - t), p[2] + (q[2] - p[2]) * t]; for (let i = 0; i < 8; i++) b.stab(pt(i / 8), pt((i + 1) / 8), .011, '#1c2a22', .011, 4); for (let i = 0; i < n; i++) { const [x, y, z] = pt((i + .5) / n); l.kugel(.042, x, y - .045, z, bunt ? BIRNE[i % 5] : KERZE, 1, 1.25, 1, 6); } }

/** Haustür mit Stufe, Kranz, zwei Tännchen und Laterne. Zielpunkt: (0, .2, .75) */
export function tuer(b, l, basis, i) {
  b.basis = l.basis = basis; const f = FARBE[i % FARBE.length], dunkel = new THREE.Color(f).multiplyScalar(.7), h = .17;
  b.box(1.9, 2.8, .46, 0, 1.4 + h, -.09, STEIN).box(2.1, .15, .6, 0, 2.86 + h, -.05, STEIN2).box(2.06, .09, .56, 0, 2.97 + h, -.05, SCHNEE); b.box(1.3, 2.26, .06, 0, 1.13 + h, .15, '#1f1a16').box(1.22, 2.18, .06, 0, 1.1 + h, .17, f);
  for (const s of [-1, 1]) b.box(.46, .72, .03, s * .3, .52 + h, .205, dunkel).box(.46, .8, .03, s * .3, 1.42 + h, .205, dunkel); b.box(.03, 2.16, .035, 0, 1.1 + h, .21, dunkel).kugel(.035, .08, 1.02 + h, .25, GOLD);
  l.box(1.14, .3, .03, 0, 2.05 + h, .2, '#ffcf7d'); kranz(b, l, 0, 1.5 + h, .25);
  b.box(1.9, .44, 1.3, 0, h - .22, .6, STEIN).box(2.3, .3, 1.7, 0, h - .235, .72, STEIN2).box(.34, .05, 1.26, .8, h + .02, .6, SCHNEE).box(.3, .05, 1.26, -.82, h + .02, .6, SCHNEE).box(.92, .022, .56, 0, h + .012, .62, '#7a4b34'); // Stufe, Schnee an den Rändern, Fußmatte
  for (const s of [-1, 1]) tanne(b, l, s * 1.34, .5, .95 + (i % 3) * .12); b.box(.04, .04, .28, 1.06, 2.36, .28, '#26292c'); l.zyl(.08, .055, .2, 1.06, 2.2, .42, '#ffe2a0', 0, 0, 0, 7); b.zyl(.02, .115, .09, 1.06, 2.35, .42, SCHNEE, 0, 0, 0, 8);
  kette(b, l, [-.98, 2.84 + h, .26], [.98, 2.84 + h, .26], .22, 9, i % 2 === 0); b.basis = l.basis = null;
}
export const BALKON = { y: 3.1, w: 2.9, d: 1.3 };
/** Balkon mit Lichterkette am Geländer. Zielpunkt: (0, y + .9, .8), jemand steht oben */
export function balkon(b, l, basis, i) {
  b.basis = l.basis = basis; const { w, d, y } = BALKON, E = '#24302f'; b.box(w, .16, d + .12, 0, y - .08, d / 2 - .02, STEIN); for (const s of [-1, 1]) b.box(.18, .5, .7, s * w * .36, y - .38, .3, STEIN2).box(.17, .22, .34, s * w * .36, y - .26, .72, STEIN2);
  b.box(1.46, 2.4, .34, 0, y + 1.2, -.02, '#e9e1cd').box(1.5, .08, .4, 0, y + 2.43, 0, SCHNEE); for (const s of [-1, 1]) l.box(.5, 1.9, .03, s * .3, y + 1.12, .17, '#ffc873'); for (const s of [-1, 1]) b.box(.05, 2, .05, s * .57, y + 1.1, .18, '#e9e1cd'); b.box(.06, 2, .05, 0, y + 1.1, .19, '#e9e1cd').box(1.1, .05, .05, 0, y + 1.3, .19, '#e9e1cd');
  b.box(w, .05, .06, 0, y + .92, d, E).box(w, .06, .1, 0, y + .97, d, SCHNEE).box(w, .03, .03, 0, y + .1, d, E); for (const s of [-1, 1]) b.box(.05, .05, d, s * (w / 2 - .02), y + .92, d / 2, E).box(.03, .03, d, s * (w / 2 - .02), y + .1, d / 2, E); for (let k = 0; k <= 12; k++) b.box(.02, .84, .02, -w / 2 + .03 + k * (w - .06) / 12, y + .5, d, E); for (const s of [-1, 1]) for (let k = 1; k < 5; k++) b.box(.02, .84, .02, s * (w / 2 - .02), y + .5, k * d / 5, E);
  for (let k = 0; k < 15; k++) { const u = k / 14, x = -w / 2 + u * w; b.kugel(.085, x, y + .84 - sin(u * PI * 3) ** 2 * .1, d + .06, k % 2 ? TANNE : TANNE2, 1.35, .9, .9, 6); if (k % 2) l.kugel(.038, x, y + .76 - sin(u * PI * 3) ** 2 * .1, d + .13, BIRNE[(k + i) % 5], 1, 1, 1, 6); } // Tannengirlande
  b.basis = l.basis = null;
}
export const HUETTE = { w: 2.7, d: 2.1, h: 2.15, schlot: [.72, 3.5, -.9] };
/** Bretterhütte mit rauchendem Schornstein, Vorderseite bei z = 0. Zielpunkt: Schornsteinkopf */
export function huette(b, l, basis, i, schild) {
  b.basis = l.basis = basis; const { w, d, h, schlot: [sx, sy, sz] } = HUETTE, f = ['#9a6a40', '#8b5a3a', '#a4744a'][i % 3];
  b.box(w, h, d, 0, h / 2, -d / 2, f); for (let k = 0; k < 7; k++) b.box(w + .03, .02, d + .03, 0, .18 + k * .3, -d / 2, HOLZ2); for (const s of [-1, 1]) b.box(.12, h, .12, s * (w / 2), h / 2, .01, HOLZ2);
  b.box(1.5, .95, .06, 0, 1.42, .02, HOLZ2); l.box(1.36, .8, .05, 0, 1.42, .035, '#ffc46a'); b.box(.05, .8, .06, 0, 1.42, .05, HOLZ2).box(1.36, .05, .06, 0, 1.42, .05, HOLZ2).box(1.7, .08, .4, 0, .9, .16, HOLZ).box(1.7, .05, .4, 0, .965, .16, SCHNEE); // Fenster mit Brett davor
  // Satteldach, First quer zur Straße hin sichtbar
  for (const s of [-1, 1]) b.box(w / 2 + .42, .1, d + .7, s * (w / 4 + .06), h + .42, -d / 2 + .05, HOLZ2, 0, 0, -s * .52).box(w / 2 + .4, .13, d + .66, s * (w / 4 + .06), h + .52, -d / 2 + .05, SCHNEE, 0, 0, -s * .52); { const g = new THREE.CylinderGeometry(.001, w / 2 * 1.14, .82, 3, 1); g.rotateY(PI); g.scale(1, 1, .05); b.add(g, f, b.m(0, h + .41, -.02)); }
  b.box(.5, 1.5, .5, sx, sy - .75, sz, '#8c4b39').box(.62, .12, .62, sx, sy - .06, sz, '#a65c46').box(.66, .07, .3, sx, sy + .02, sz + .2, SCHNEE); l.box(.3, .02, .3, sx, sy + .005, sz, '#ff8a3c');
  kette(b, l, [-w / 2 - .2, h + .12, .34], [w / 2 + .2, h + .12, .34], .2, 11, true); kranz(b, l, 0, h + .36, .06, .2); if (schild) b.box(.02, .02, .02, 0, 0, 0, HOLZ); tanne(b, l, -w / 2 - .45, .1, 1.3); b.basis = l.basis = null;
}
/** Zielbogen über der Straße: zwei Pfosten, Tannengirlande, Sterne; Höhe 4,4 m, Breite w */
export function bogen(b, l, basis, w) {
  b.basis = l.basis = basis; for (const s of [-1, 1]) { b.box(.62, .34, .62, s * w / 2, .17, 0, STEIN2).box(.64, .08, .64, s * w / 2, .38, 0, SCHNEE).zyl(.11, .13, 4.4, s * w / 2, 2.2, 0, HOLZ2, 0, 0, 0, 9); for (let k = 0; k < 12; k++) { const a = k * 1.3; b.kugel(.15, s * w / 2 + cos(a) * .1, .6 + k * .32, sin(a) * .12, k % 2 ? TANNE : TANNE2, 1, 1, 1, 6); l.kugel(.042, s * w / 2 + cos(a + 1) * .2, .7 + k * .32, sin(a + 1) * .2, KERZE, 1, 1, 1, 5); } }
  const n = 26; for (let k = 0; k <= n; k++) { const u = k / n, x = (u - .5) * w, y = 4.4 + sin(u * PI) * .75; b.kugel(.19, x, y, 0, k % 2 ? TANNE : TANNE2, 1.3, .95, .95, 6).kugel(.15, x, y + .11, 0, SCHNEE, 1.4, .5, .9, 5); l.kugel(.05, x, y - .17, (k % 2 - .5) * .24, k % 4 ? KERZE : '#ff8a6a', 1, 1, 1, 5); }
  for (const s of [-1, 0, 1]) { const y = 4.4 + sin((s * .3 + .5) * PI) * .75 - (s ? .52 : .66); l.add(sternGeo(s ? .26 : .42, .06), '#ffd76a', l.m(s * w * .3, y, 0)); b.stab([s * w * .3, y + .2, 0], [s * w * .3, y + .7, 0], .008, '#26292c'); } b.basis = l.basis = null;
}
/** fünfzackiger Stern, Mitte im Ursprung, Blick +z */
export function sternGeo(r, d = .04, zacken = 5, innen = .45) { const f = new THREE.Shape(); for (let i = 0; i < zacken * 2; i++) { const a = PI / 2 + i / zacken * PI, q = i % 2 ? r * innen : r; i ? f.lineTo(cos(a) * q, sin(a) * q) : f.moveTo(cos(a) * q, sin(a) * q); } const g = new THREE.ExtrudeGeometry(f, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); return g; }

/** Schneemann, 1,5 m, Blick -z. Ein Netz für alle (Instanzen) */
export function schneemannGeo() {
  const b = new Bau(); b.kugel(.42, 0, .36, 0, SCHNEE, 1, .92, 1, 14).kugel(.31, 0, .92, 0, SCHNEE, 1, .94, 1, 13).kugel(.215, 0, 1.33, 0, SCHNEE, 1, 1, 1, 12);
  for (const s of [-1, 1]) b.kugel(.027, s * .078, 1.38, -.196, '#1b1a19', 1, 1, 1, 6).stab([s * .27, .98, 0], [s * .62, 1.2, -.08], .016, HOLZ2).stab([s * .52, 1.13, -.06], [s * .6, 1.05, -.12], .01, HOLZ2, .01, 4); b.add(new THREE.ConeGeometry(.034, .24, 7), '#e2782c', b.m(0, 1.325, -.31, -PI / 2)); for (let i = 0; i < 5; i++) { const a = (i - 2) * .3; b.kugel(.016, sin(a) * .13, 1.235 + Math.abs(a) * .05, -.17 - cos(a) * .012, '#1b1a19', 1, 1, 1, 5); }
  for (const y of [.8, .94, 1.06]) b.kugel(.028, 0, y, -.305 + Math.abs(y - .92) * .12, '#1b1a19', 1, 1, 1, 6); b.zyl(.21, .21, .03, 0, 1.5, 0, '#23211f', 0, 0, 0, 14).zyl(.135, .145, .24, 0, 1.62, 0, '#23211f', 0, 0, 0, 14).zyl(.149, .149, .05, 0, 1.54, 0, ROT, 0, 0, 0, 14).zyl(.13, .13, .03, 0, 1.75, 0, SCHNEE, 0, 0, 0, 12);
  b.ring(.2, .055, 0, 1.13, 0, ROT, PI / 2, 0, 16).box(.1, .32, .05, .12, .98, -.24, ROT, .1, 0, .1); return b.geo();
}
/** Päckchen als Einheitswürfel: Papier (Farbe je Stück), Schleife (golden) und nur das Band ohne Schlaufen, für Päckchen unter anderen */
export function paketGeos() {
  const p = new Bau(), s = new Bau(); p.box(1, 1, 1, 0, 0, 0, '#ffffff'); s.box(1.02, 1.02, .15, 0, 0, 0, '#ffffff').box(.15, 1.02, 1.02, 0, 0, 0, '#ffffff'); for (const a of [.5, -.5]) s.ring(.17, .05, sin(a) * .17, .62, 0, '#ffffff', 0, 0, 9, TAU, 0).box(.09, .03, .34, a * .35, .53, .12, '#ffffff', 0, a, 0); s.kugel(.07, 0, .56, 0, '#ffffff', 1, 1, 1, 6); const u = new Bau(); u.box(1.02, 1.02, .15, 0, 0, 0, '#ffffff').box(.15, 1.02, 1.02, 0, 0, 0, '#ffffff'); return [p.geo(), s.geo(), u.geo()];
}
export const PAPIER = ['#c2382d', '#2f7a4d', '#2d5aa0', '#d9a02e', '#7d3f8c', '#e6e0d2', '#c95f86', '#2f8f95'];

/** Schlitten mit Kufen, Blick -z, Deichselauge bei (0, .42, -1.55). Ladefläche y .46, x ±.42, z -.75 bis .85 */
export const SCHLITTEN = { deichsel: 1.55, y: .47, w: .42, z0: -.78, z1: .88 };
export function schlitten() {
  const b = new Bau(), l = new Bau(), R = '#8f2f26'; for (const s of [-1, 1]) { b.rohr([[s * .42, .05, 1.02], [s * .42, .035, .5], [s * .42, .035, -.6], [s * .42, .1, -.98], [s * .42, .3, -1.18], [s * .42, .5, -1.1], [s * .41, .5, -.95]], .034, '#c6cdd2', 26); for (const z of [-.6, .05, .75]) b.box(.055, .4, .07, s * .42, .24, z, R); b.box(.06, .07, 1.95, s * .42, .43, .02, R); }
  for (let k = 0; k < 7; k++) b.box(.98, .035, .2, 0, .465, -.72 + k * .26, k % 2 ? HOLZ : '#9c6c43'); for (const s of [-1, 1]) { for (const z of [-.75, .05, .86]) b.box(.045, .5, .045, s * .47, .7, z, HOLZ2); for (const y of [.66, .88]) b.box(.03, .07, 1.72, s * .48, y, .05, HOLZ); b.box(.045, .055, 1.76, s * .48, .96, .05, R); } b.box(.98, .07, .03, 0, .66, .88, HOLZ).box(.98, .07, .03, 0, .88, .88, HOLZ);
  b.stab([-.36, .4, -.9], [0, .42, -1.6], .02, STEIN2).stab([.36, .4, -.9], [0, .42, -1.6], .02, STEIN2); // Deichsel
  b.stab([.47, .9, -.74], [.47, 1.42, -.78], .014, HOLZ2).stab([.47, 1.4, -.78], [.47, 1.4, -.9], .009, '#26292c'); l.zyl(.05, .038, .12, .47, 1.3, -.9, '#ffd98a', 0, 0, 0, 8); b.zyl(.012, .068, .05, .47, 1.385, -.9, '#26292c', 0, 0, 0, 8); l.kugel(.05, 0, .55, .92, '#ff4a35', 1, 1, 1, 8); // Laterne vorn, Rücklicht
  for (let k = 0; k < 9; k++) for (const s of [-1, 1]) l.kugel(.03, s * .52, .99 - sin(k / 8 * PI * 2) ** 2 * .06, -.76 + k * .2, BIRNE[(k + (s > 0 ? 2 : 0)) % 5], 1, 1, 1, 5); for (const s of [-1, 1]) b.kugel(.045, s * .3, .5, -1.08, GOLD, 1, 1, 1, 8);
  return { matt: b.geo(), licht: l.geo() };
}
/** weicher runder Lichtfleck als Bild */
/** aufgewirbelter Pulverschnee: viele kleine weiche Tupfen statt einer runden Scheibe */
export function pulverBild() { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); let q = 11; const z = () => (q = (q * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 74; i++) { const w = z() * 6.283, d = z() ** .8 * 46, r = i < 16 ? 11 + z() * 9 : 1.5 + z() * 4.5, x = 64 + Math.cos(w) * d * (i < 16 ? .6 : 1), y = 64 + Math.sin(w) * d * (i < 16 ? .6 : 1), a = i < 16 ? .2 : .35 + z() * .4, v = g.createRadialGradient(x, y, 0, x, y, r); v.addColorStop(0, `rgba(255,255,255,${a.toFixed(2)})`); v.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = v; g.fillRect(x - r, y - r, r * 2, r * 2); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
export function fleckBild() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), v = g.createRadialGradient(32, 32, 0, 32, 32, 32); v.addColorStop(0, '#fff'); v.addColorStop(.35, 'rgba(255,255,255,.55)'); v.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = v; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
/** Ladung auf dem Schlitten: n Päckchen in Lagen gestapelt -> [{x, y, z, w, h, d, r}] (Mitte) */
export function stapel(n, rnd) { const L = []; let y = SCHLITTEN.y + .02; for (let lage = 0; L.length < n && lage < 5; lage++) { const k = 1 - lage * .13, H = .25 + rnd() * .04; for (let z = SCHLITTEN.z0 + .18 + lage * .07; z < SCHLITTEN.z1 - .1 - lage * .07 && L.length < n;) { const d = .27 + rnd() * .1; for (const x of lage > 3 ? [0] : [-.21 * k, .21 * k]) if (L.length < n) L.push({ x: x + (rnd() - .5) * .02, y: y + H / 2, z, w: .31 + rnd() * .06, h: H * (.86 + rnd() * .14), d: d * .92, r: (rnd() - .5) * .1 }); z += d + .03; } y += H; } return L; }
void round;
