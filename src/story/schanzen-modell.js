// Aussehen der selbst gebauten Schanzen: Bretter, Paletten, Erde, rot-weiße Kante. Anfahrt aus +z, Absprung bei -z, Ursprung am Boden unter der Mitte. Ein Zeichenaufruf je Schanze.
// Die Teile liegen in Baureihenfolge in der Geometrie (erst Unterbau, dann Belag vom Fuß zur Kante), damit setDrawRange sie nacheinander erscheinen lässt.
import * as THREE from 'three';
import { kiste, rohr, teil, fuege, stoff, ding } from './collectibles-bau.js';
import { GROESSEN, hoch } from './schanzen-mass.js';
const { max, ceil, round, hypot, atan2, sin, PI } = Math, HOLZ = ['#b98f5c', '#a97f4e', '#c39c69', '#9f7647', '#b58a5a'], PAL = ['#c2a06f', '#b18d5b', '#cdb07f'];

/** Europalette, Oberkante bei y. grob: aus dem Inneren eines Stapels, da sieht man nur die Ränder */
function palette(l, x, y, z, ry = 0, grob = false, w = 1.2, t = .8) { const c = Math.cos(ry), s = sin(ry), an = (dx, dz) => [x + dx * c + dz * s, z - dx * s + dz * c]; if (grob) l.push(kiste(w, .022, t, PAL[1], x, y - .011, z, 0, ry, 0, .2)); else for (let i = 0; i < 5; i++) { const [a, b] = an(0, -t / 2 + .07 + i * (t - .14) / 4); l.push(kiste(w, .022, .1, PAL[i % 3], a, y - .011, b, 0, ry, 0, .14)); } for (const dx of [-w / 2 + .07, 0, w / 2 - .07]) { const [a, b] = an(dx, 0); l.push(kiste(.1, .1, t, PAL[2], a, y - .072, b, 0, ry, 0, .12)); if (!grob) l.push(kiste(.1, .02, t, PAL[1], a, y - .134, b, 0, ry)); } }
/** Erdkörper unter dem Belag: seitlich angeböscht, oben etwas tiefer als die Fahrfläche */
function erde(G, von, bis, farbe) {
  const n = 9, k = G.B / 2, p = [], add = (...v) => p.push(...v), y = (s) => max(.01, hoch(G, s) - .07), z = (s) => G.L / 2 - s, aus = (s, i) => .2 + y(s) * .3 + .07 * sin(i * 5.1 + s);
  const tri = (a, b, c) => add(...a, ...b, ...c), vier = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); };
  for (let i = 0; i < n; i++) { const a = von + (bis - von) * i / n, b = von + (bis - von) * (i + 1) / n, A = aus(a, i), B = aus(b, i + 1);
    vier([-k, y(a), z(a)], [k, y(a), z(a)], [k, y(b), z(b)], [-k, y(b), z(b)]); vier([k, y(a), z(a)], [k + A, -.3, z(a)], [k + B, -.3, z(b)], [k, y(b), z(b)]); vier([-k - A, -.3, z(a)], [-k, y(a), z(a)], [-k, y(b), z(b)], [-k - B, -.3, z(b)]); }
  const e = aus(bis, n); vier([k, y(bis), z(bis)], [k + e, -.3, z(bis)], [-k - e, -.3, z(bis)], [-k, y(bis), z(bis)]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return teil(g, farbe);
}
export function baue(name) {
  const G = GROESSEN[name], { L, B } = G, l = [], z0 = L / 2, y = (s) => hoch(G, s), nei = (a, b) => atan2(y(b) - y(a), b - a);
  // --- Unterbau
  if (name === 'kicker') { l.push(erde(G, .5, L - .12, '#6b4a2f')); for (let i = 0; i < 9; i++) l.push(teil(new THREE.IcosahedronGeometry(.1 + (i * 7 % 5) * .035, 0), i % 3 ? '#5b3e27' : '#8d8578', (i % 2 ? 1 : -1) * (B / 2 + .25 + (i * 3 % 4) * .1), .03, z0 - L * (.35 + (i * 5 % 9) * .07), i, i * 2, 0)); for (const x of [-1, 0, 1]) l.push(kiste(.16, G.H + .2, .07, '#6f5233', x * B * .36, G.H / 2 - .22, z0 - L + .06, 0, 0, x * .02)); for (let i = 0; i < 4; i++) l.push(kiste(B - .1, .24, .05, HOLZ[i], 0, .16 + i * .31, z0 - L + .1, 0, 0, (i % 2 - .5) * .015, .15)); }
  if (name === 'lang') l.push(erde(G, .8, L * .56, '#70502f'));
  if (name === 'klein' || name === 'lang' || name === 'mittel') { // Palettenstapel, so hoch der Belag es zulässt
    const st = name === 'klein' ? [[L - .55, 2], [L - 1.75, 2]] : name === 'mittel' ? [[L - .55, 2], [L - 2.1, 2]] : [[L - .6, 3], [L - 2.6, 3], [L - 4.6, 3]]; for (const [s, n] of st) { const h = y(s - .4) - .17, k = max(1, Math.floor(h / .145)); for (let i = 0; i < k; i++) for (let j = 0; j < n; j++) palette(l, (j - (n - 1) / 2) * (B - 1.3) / max(1, n - 1), .145 * (i + 1) + (h - k * .145) * (i + 1) / k * .9, z0 - s, ((i * 3 + j * 5) % 4 - 1.5) * .035, i < k - 1); }
  }
  if (name !== 'kicker' && name !== 'klein') for (const s of [-1, 1]) for (let a = name === 'lang' ? L * .56 : L * .36; a < L; a += name === 'mittel' ? 1.5 : 1.9) { const h = y(a) - .16; l.push(kiste(.13, h + .3, .13, '#5f4529', s * (B / 2 - .2), h / 2 - .15, z0 - a)); if (h > .55) l.push(kiste(.06, .1, hypot(1.7, h * .8), '#7d5c3a', s * (B / 2 - .1), h * .5, z0 - a + .85, -atan2(h * .8, 1.7))); }
  if (name === 'gross') { for (const a of [L * .62, L * .8, L - .2]) { const h = y(a) - .22; l.push(kiste(hypot(B - .4, h * .8), .08, .045, '#8a6741', 0, h * .5, z0 - a + .08, 0, 0, atan2(h * .8, B - .4)), kiste(B - .3, .12, .1, '#6f5233', 0, h + .04, z0 - a)); } for (const s of [-1, 1]) for (let i = 0; i < 3; i++) l.push(teil(new THREE.TorusGeometry(.25, .1, 7, 14), i === 1 ? '#3b3a38' : '#262524', s * (B / 2 + .42) + i * .03, .1 + i * .2, z0 - L + .55, PI / 2)); } // alte Reifen an den Ecken
  for (const s of name === 'kicker' ? [] : [-1, 0, 1]) { const n = ceil(L / 1.1); for (let i = 0; i < n; i++) { const a = i * L / n, b = (i + 1) * L / n; l.push(kiste(.1, .13, hypot(b - a, y(b) - y(a)) + .03, '#6f5233', s * (B / 2 - .2), (y(a) + y(b)) / 2 - .115, z0 - (a + b) / 2, nei(a, b), 0, 0, .1)); } }
  // --- Belag: schmale Bohlen, dazwischen ein paar fremde Bretter
  const n = round(L / .4); for (let i = 0; i < n; i++) { const a = i / n * L, b = (i + 1) / n * L, m = (a + b) / 2, d = hypot(b - a, y(b) - y(a)); l.push(kiste(B + (i % 3 - 1) * .05, .05, d - .018, i % 7 === 4 ? '#7f8f86' : i % 9 === 6 ? '#c9b48c' : HOLZ[i * 7 % 5], (i * 5 % 3 - 1) * .015, y(m) - .027, z0 - m, nei(a, b), 0, 0, .16)); }
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const a = L * (.3 + i * .34), b = a + L * .2; l.push(kiste(.16, .012, hypot(b - a, y(b) - y(a)), '#f3ead6', s * B * .3, (y(a) + y(b)) / 2 + .008 - (y(a) + y(b) - 2 * y((a + b) / 2)) / 2 + .012, z0 - (a + b) / 2, nei(a, b))); } // Leitstriche
  const f = round(B / .34); for (let i = 0; i < f; i++) l.push(kiste(B / f, .14, .045, i % 2 ? '#f3ead6' : '#b5392b', -B / 2 + (i + .5) * B / f, G.H - .075, z0 - L - .02)); // Kante
  if (name !== 'klein') for (const s of [-1, 1]) l.push(rohr(.018, .018, 1.1, '#5f4529', s * (B / 2 + .12), G.H + .3, z0 - L + .25), kiste(.012, .2, .32, s > 0 ? '#b5392b' : '#d9a441', s * (B / 2 + .12), G.H + .73, z0 - L + .41, 0, s * .2)); // Wimpel, damit man die Kante von unten sieht
  for (const g of l) for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); return fuege(l);
}
const geos = {}, bau = {}; export const geo = (g) => geos[g] ??= baue(g);
/** dieselben Punkte mit eigenem drawRange, für die Bauanimation */
export function bauGeo(g) { if (bau[g]) return bau[g]; const a = geo(g), b = new THREE.BufferGeometry(); for (const k of Object.keys(a.attributes)) b.setAttribute(k, a.attributes[k]); a.computeBoundingSphere(); b.boundingSphere = a.boundingSphere; return bau[g] = b; }
/** Lage eines Meshes: gedreht wie die Schanze und in den Hang geschert, so liegt das Bild genau auf dem Körper. hub = Anteil der Höhe */
export function stelle(m, o, hub = 1) { const G = GROESSEN[o.g], c = Math.cos(o.h), s = sin(o.h), k = -o.kipp, q = o.quer; m.matrixAutoUpdate = false; m.matrix.set(c, 0, s, o.x, q, hub, k, o.y + o.kipp * G.L / 2, -s, 0, c, o.z, 0, 0, 0, 1); m.matrixWorldNeedsUpdate = true; return m; }
let HOLZSTOFF = null; /* frisch gefegt: Im Winter bliebe sonst weiß auf weiß, und vom Anlauf aus sähe man die Schanze nicht */ const gefegt = () => { if (!HOLZSTOFF) { HOLZSTOFF = stoff().clone(); HOLZSTOFF.defines = { ...HOLZSTOFF.defines, BEWEGT: '' }; } return HOLZSTOFF; };
export const mesh = (g) => { const m = ding(geo(g), gefegt()); m.name = 'schanze:' + g; return m; };
/** durchsichtige Vorschau samt Pfeil in Sprungrichtung */
export class Vorschau {
  constructor(scene) { this.mat = new THREE.MeshBasicMaterial({ transparent: true, opacity: .46, depthWrite: false, toneMapped: false }); this.g = new THREE.Group(); this.g.name = 'schanze:vorschau'; this.m = new THREE.Mesh(geo('klein'), this.mat); this.m.renderOrder = 5; const f = new THREE.Shape(); f.moveTo(-.28, 0); f.lineTo(-.28, 1.5); f.lineTo(-.75, 1.5); f.lineTo(0, 2.6); f.lineTo(.75, 1.5); f.lineTo(.28, 1.5); f.lineTo(.28, 0); this.p = new THREE.Mesh(new THREE.ShapeGeometry(f).rotateX(-PI / 2), this.mat); this.p.renderOrder = 5; this.g.add(this.m, this.p); this.g.visible = false; scene.add(this.g); this.ton = new THREE.Color(); }
  zeig(o, gut) { this.g.visible = true; const G = GROESSEN[o.g]; this.m.geometry = geo(o.g); this.mat.color.set(gut ? '#4fd46a' : '#ff4a36'); stelle(this.m, o); this.p.position.set(o.x - sin(o.h) * (G.L / 2 + .7), o.y + o.kipp * G.L + .12, o.z - Math.cos(o.h) * (G.L / 2 + .7)); this.p.rotation.y = o.h; }
  weg() { this.g.visible = false; }
}
