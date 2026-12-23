// Baukasten für Schienenfahrzeuge: Dreiecke mit Farbe, Oberfläche, Lichtkanal und Türbewegung in einer Geometrie; ein gemeinsames Material, Instanzen.
// Modellraum: x rechts, y über Schienenoberkante, vorn = -z, Ursprung Wagenmitte.
import * as THREE from 'three';

const farben = new Map(), lin = (h) => { if (!farben.has(h)) { const c = new THREE.Color(h); farben.set(h, [c.r, c.g, c.b]); } return farben.get(h); };
export const PALETTE = ['#a8402f', '#2f5f93', '#2f8076', '#cf7a2c', '#7d8790', '#d9d6cc', '#4f7a45', '#35466b'];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], kreuz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// --- Schildertafel: Zuglaufanzeiger, Aufschriften, Sicken, Lüftergitter. Deckung im Alphakanal, sonst gilt die Farbe der Ecke. ---
export const ZIELE = ['Lutherstadt Wittenberg', 'Berlin über Jüterbog', 'Leipzig über Bitterfeld', 'Halle (Saale)', 'Dessau über Coswig', 'Falkenberg (Elster)', 'Hamburg · Elbflitz 96', 'München · Elbflitz 95', 'Bitte nicht einsteigen', 'Stadtfest-Sonderzug'];
const AT = 1024, feld = (x, y, w, h) => [x / AT, y / AT, (x + w) / AT, (y + h) / AT];
export const F = { leer: feld(4, 4, 8, 8), sicken: feld(64, 2, 512, 60), gitter: feld(592, 2, 120, 60), warn: feld(728, 2, 60, 60), gefahr: feld(796, 2, 60, 60), ziel: feld(2, 65, 508, 30), elbflitz: feld(514, 66, 508, 92), regio: feld(514, 162, 380, 60), flaeming: feld(514, 226, 508, 60), fracht: feld(514, 290, 508, 76), harnstoff: feld(514, 370, 508, 60), kessel: feld(514, 434, 380, 60), nr1: feld(514, 498, 300, 36), nr2: feld(514, 536, 300, 36), nr3: feld(514, 574, 300, 36), erste: feld(900, 162, 60, 60), rad: feld(962, 162, 60, 60), c1: feld(2, 450, 508, 92), c2: feld(2, 546, 508, 92), c3: feld(2, 642, 508, 92), c4: feld(2, 738, 508, 92) };
export function tafel() {
  const c = document.createElement('canvas'); c.width = c.height = AT; const g = c.getContext('2d'); g.textBaseline = 'middle';
  for (let i = 0; i < 32; i++) { const x = 64 + i * 16, q = g.createLinearGradient(x, 0, x + 16, 0); q.addColorStop(0, '#0005'); q.addColorStop(.25, '#0000'); q.addColorStop(.5, '#fff2'); q.addColorStop(.75, '#0000'); q.addColorStop(1, '#0005'); g.fillStyle = q; g.fillRect(x, 0, 16, 64); }
  for (let i = 0; i < 10; i++) { g.fillStyle = '#000a'; g.fillRect(592, 3 + i * 6, 120, 3.4); g.fillStyle = '#fff3'; g.fillRect(592, 6.4 + i * 6, 120, 1); }
  g.fillStyle = '#e8b82a'; g.beginPath(); g.moveTo(758, 5); g.lineTo(785, 56); g.lineTo(731, 56); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.moveTo(762, 18); g.lineTo(751, 38); g.lineTo(757, 38); g.lineTo(753, 52); g.lineTo(767, 32); g.lineTo(760, 32); g.fill(); // Blitz
  g.fillStyle = '#e07b22'; g.fillRect(798, 12, 56, 40); g.strokeStyle = '#111'; g.lineWidth = 3; g.strokeRect(799.5, 13.5, 53, 37); g.beginPath(); g.moveTo(798, 32); g.lineTo(854, 32); g.stroke();
  g.fillStyle = '#0b0c0d'; g.fillRect(0, 64, 512, 384); g.fillStyle = '#ffb02e'; g.save(); g.scale(2.6, 1); g.textAlign = 'center'; ZIELE.forEach((z, i) => { let s = 24; do g.font = `600 ${s}px "Helvetica Neue",Arial,sans-serif`; while (g.measureText(z).width > 188 && --s); g.fillText(z, 98.5, 64 + i * 32 + 17); }); g.restore(); // die Anzeigen sind 6 : 1, das Feld 17 : 1: Schrift vorab strecken
  g.fillStyle = '#0b0c0d99'; for (let x = 0; x < 512; x += 7) g.fillRect(x, 64, 2, 384); for (let y = 64; y < 448; y += 3) g.fillRect(0, y, 512, 1);
  const T = (f, s, px, col, { stil = '700', x = 0, sp = 0, mitte = true } = {}) => { const [a, b, u, v] = f.map((q) => q * AT); g.font = `${stil} ${px}px "Helvetica Neue",Arial,sans-serif`; g.letterSpacing = sp + 'px'; g.fillStyle = col; g.textAlign = mitte ? 'center' : 'left'; g.fillText(s, mitte ? (a + u) / 2 + sp / 2 : a + x, (b + v) / 2 + 2, u - a - 6); g.textAlign = 'left'; g.letterSpacing = '0px'; };
  T(F.elbflitz, 'ELBFLITZ', 74, '#b3261e', { stil: 'italic 800', sp: 6 }); T(F.regio, 'Regio Elbe', 46, '#f5efe2', { stil: '600' }); T(F.flaeming, 'Flämingbahn', 50, '#f4cf3a', { stil: 'italic 700', sp: 2 }); T(F.fracht, 'NORDELBE CARGO', 52, '#f1f0ea', { stil: '800', sp: 2 });
  T(F.harnstoff, 'HARNSTOFF · lose', 44, '#2c5a44', { sp: 1 }); T(F.kessel, 'FLÜSSIGDÜNGER', 40, '#33393d', { sp: 1 }); T(F.nr1, '37 80 9596 151-7', 24, '#f2f0e8', { stil: '500' }); T(F.nr2, '50 80 3115 172-2', 24, '#f2f0e8', { stil: '500' }); T(F.nr3, '33 80 7841 096-1', 24, '#2b2f32', { stil: '500' });
  T(F.erste, '1', 54, '#f1c93b', { stil: '800' }); T(F.c1, 'ELBKONTOR', 66, '#f6f3ea', { stil: '800', sp: 4 }); T(F.c2, 'HANSABOX', 72, '#f6f3ea', { stil: 'italic 800', sp: 3 }); T(F.c3, 'TINTENFASS LINE', 52, '#f6f3ea', { stil: '700', sp: 2 }); T(F.c4, 'SCHWAN & SÖHNE', 52, '#f6f3ea', { stil: '600', sp: 1 });
  g.strokeStyle = '#f2f0e8'; g.lineWidth = 4; for (const x of [978, 1006]) { g.beginPath(); g.arc(x, 200, 11, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(978, 200); g.lineTo(988, 182); g.lineTo(1002, 182); g.lineTo(1006, 200); g.moveTo(988, 182); g.lineTo(994, 200); g.lineTo(978, 200); g.moveTo(994, 200); g.lineTo(1002, 182); g.stroke();
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.premultiplyAlpha = true; return t;
}

// --- Material ---
export const uni = { uNight: { value: 0 }, uPal: { value: PALETTE.map((c) => new THREE.Color(c)) } };
function flicken(m, glas) {
  m.customProgramCacheKey = () => 'zug' + (glas ? 'glas' : 'lack');
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aMat; attribute vec4 aDoor; attribute vec4 iL; attribute vec4 iX; uniform float uNight; uniform vec3 uPal[8]; varying vec4 vMat; varying vec3 vEm;`)
      .replace('#include <uv_vertex>', `#include <uv_vertex>
#ifdef USE_MAP
if (aMat.z > 5.5 && aMat.z < 6.5) vMapUv.y += floor(iX.w + .5) * .03125;
#endif`)
      .replace('#include <color_vertex>', `#include <color_vertex>
{ float ch = aMat.z; vMat = aMat; vEm = vec3(0.);
if (ch > 7.5) { float q = fract(sin((iX.z + 1.) * 12.9898 * (ch - 6.)) * 43758.5); vColor.rgb = uPal[int(q * 7.99)]; }
else if (ch > 6.5) vEm = mix(vec3(.1, .9, .3), vec3(1., .25, .05), step(.5, iL.w)) * 1.6 * step(.001, max(iX.x, iX.y) + iL.w);
else if (ch > 5.5) vEm = vec3(0.);
else if (ch > 4.5) vEm = vec3(1., .82, .56) * aMat.w * iL.z * (.2 + uNight) * (ch > 5.15 ? vec3(1.) : ch > 5.05 ? vColor.rgb * (.62 + .38 * normal.y) : vColor.rgb); // 5 beleuchtete Fläche, 5.1 dazu Licht von oben, 5.2 leuchtet selbst
else if (ch > 3.5) vEm = vec3(1., .05, .02) * 3. * step(.5, -iL.y);
else if (ch > 2.5) vEm = vec3(1., .95, .85) * 5. * step(.5, iL.y);
else if (ch > 1.5) vEm = vec3(1., .05, .02) * 3. * step(.5, -iL.x);
else if (ch > .5) vEm = vec3(1., .95, .85) * 5. * step(.5, iL.x); }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
if (aDoor.w > .5) { float o = aDoor.w < 1.5 ? iX.x : iX.y; transformed.x += aDoor.x * min(1., o * 5.); transformed.z += aDoor.z * smoothstep(.12, 1., o); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vMat; varying vec3 vEm;').replace('#include <map_fragment>', '').replace('#include <color_fragment>', `#include <color_fragment>
${glas ? '' : 'vec4 tafelTx = texture2D(map, vMapUv); diffuseColor.rgb = diffuseColor.rgb * (1. - tafelTx.a) + tafelTx.rgb;'}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMat.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.y;')
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += vEm;${glas ? '' : ' if (vMat.z > 5.5 && vMat.z < 6.5) totalEmissiveRadiance += tafelTx.rgb * 1.4;'}`);
  };
  return m;
}
let mats; export const material = () => mats ??= { lack: flicken(new THREE.MeshStandardMaterial({ vertexColors: true, map: tafel() }), false), glas: flicken(new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: .42, depthWrite: false }), true) };

// --- Geometrie ---
export class Bau {
  constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.d = []; this.u = []; this.tuer = [0, 0, 0, 0]; this.set('#ffffff'); }
  /** Farbe, Rauheit, Metall, Lichtkanal (1/2 vorn weiß/rot, 3/4 hinten, 5 Innenlicht, 6 Anzeige, 7 Türlicht, 8+ Zufallsfarbe), Stärke */
  set(col, r = .5, me = 0, ch = 0, st = 1) { this.col = lin(col); this.mm = [r, me, ch, st]; return this; }
  stil(s) { return this.set(s.c ?? '#888888', s.r ?? .5, s.m ?? 0, s.ch ?? 0, s.st ?? 1); }
  get laenge() { return this.p.length / 3; }
  v(p, n, u) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(...this.col); this.m.push(...this.mm); this.d.push(...this.tuer); this.u.push(u?.[0] ?? F.leer[0], u?.[1] ?? F.leer[1]); }
  tri(a, b, c, na, nb, nc, ua, ub, uc) { if (!na) na = nb = nc = norm(kreuz(sub(b, a), sub(c, a))); this.v(a, na, ua); this.v(b, nb, ub); this.v(c, nc, uc); }
  /** Viereck, von außen gegen den Uhrzeigersinn. n: null | [na,nb,nc,nd]; f: Feld der Tafel (a = unten links, b = unten rechts, c = oben rechts, d = oben links) */
  quad(a, b, c, d, n, f) { const N = n ?? Array(4).fill(norm(kreuz(sub(c, a), sub(d, b)))), U = f && [[f[0], f[3]], [f[2], f[3]], [f[2], f[1]], [f[0], f[1]]]; this.tri(a, b, c, N[0], N[1], N[2], U?.[0], U?.[1], U?.[2]); this.tri(a, c, d, N[0], N[2], N[3], U?.[0], U?.[2], U?.[3]); }
  /** Quader von (x0,y0,z0) bis (x1,y1,z1), f: Fase in m, ohne: weggelassene Seiten 'xXyYzZ' (klein = kleinere Koordinate) */
  box(x0, y0, z0, x1, y1, z1, f = 0, ohne = '') {
    const X = [x0, x1], Y = [y0, y1], Z = [z0, z1], P = (i, j, k, a) => [X[i] + (a === 0 ? 0 : i ? -f : f), Y[j] + (a === 1 ? 0 : j ? -f : f), Z[k] + (a === 2 ? 0 : k ? -f : f)];
    const S = [['X', 0, [1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], ['x', 0, [0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], ['Y', 1, [0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], ['y', 1, [0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], ['Z', 2, [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], ['z', 2, [1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]]];
    for (const [id, a, ...q] of S) if (!ohne.includes(id)) this.quad(...q.map((k) => P(...k, a)));
    if (!f) return this; const N = { 0: (i) => [i ? 1 : -1, 0, 0], 1: (i) => [0, i ? 1 : -1, 0], 2: (i) => [0, 0, i ? 1 : -1] }, fl = (a, b, c, d, n) => { const m = norm(kreuz(sub(c, a), sub(d, b))); if (m[0] * n[0] + m[1] * n[1] + m[2] * n[2] < 0) this.quad(d, c, b, a, null); else this.quad(a, b, c, d, null); };
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { // Kanten
      let n = [N[0](i)[0], N[1](j)[1], 0]; fl(P(i, j, 0, 0), P(i, j, 1, 0), P(i, j, 1, 1), P(i, j, 0, 1), n); n = [N[0](i)[0], 0, N[2](j)[2]]; fl(P(i, 0, j, 0), P(i, 1, j, 0), P(i, 1, j, 2), P(i, 0, j, 2), n); n = [0, N[1](i)[1], N[2](j)[2]]; fl(P(0, i, j, 1), P(1, i, j, 1), P(1, i, j, 2), P(0, i, j, 2), n);
      for (let k = 0; k < 2; k++) { const a = P(i, j, k, 0), b = P(i, j, k, 1), c = P(i, j, k, 2), m = kreuz(sub(b, a), sub(c, a)); if (m[0] * (i ? 1 : -1) + m[1] * (j ? 1 : -1) + m[2] * (k ? 1 : -1) > 0) this.tri(a, b, c); else this.tri(a, c, b); }
    }
    return this;
  }
  /** Zylinder um Mittelpunkt, Achse 'x'|'y'|'z', r0 am kleinen, r1 am großen Ende */
  zyl(x, y, z, r0, len, ax = 'y', n = 12, r1 = r0, deckel = 3) {
    const A = (a, t, r) => { const c = Math.cos(a) * r, s = Math.sin(a) * r; return ax === 'y' ? [x + s, y + t, z + c] : ax === 'z' ? [x + c, y + s, z + t] : [x + t, y + c, z + s]; }, h = len / 2, N = (a) => { const o = A(a, 0, 1); return norm([o[0] - x, o[1] - y, o[2] - z]); };
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2, na = N(a), nb = N(b); this.quad(A(a, -h, r0), A(b, -h, r0), A(b, h, r1), A(a, h, r1), [na, nb, nb, na]); if (deckel & 2 && r1 > .001) this.tri(A(0, h, 0), A(a, h, r1), A(b, h, r1)); if (deckel & 1 && r0 > .001) this.tri(A(0, -h, 0), A(b, -h, r0), A(a, -h, r0)); }
    return this;
  }
  /** Rohr zwischen zwei Punkten */
  rohr(a, b, r, n = 6) { const d = norm(sub(b, a)), s = norm(kreuz(d, Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), t = kreuz(d, s), P = (o, w) => { const c = Math.cos(w), q = Math.sin(w); return [o[0] + (s[0] * c + t[0] * q) * r, o[1] + (s[1] * c + t[1] * q) * r, o[2] + (s[2] * c + t[2] * q) * r]; }, N = (w) => { const c = Math.cos(w), q = Math.sin(w); return [s[0] * c + t[0] * q, s[1] * c + t[1] * q, s[2] * c + t[2] * q]; }; for (let i = 0; i < n; i++) { const u = i / n * Math.PI * 2, v = (i + 1) / n * Math.PI * 2; this.quad(P(a, v), P(a, u), P(b, u), P(b, v), [N(v), N(u), N(u), N(v)]); } return this; }
  /** Schild: face 'r' (rechte Wagenseite), 'l', 'v' (vorn), 'h' (hinten) */
  schild(x, y, z, w, h, face, f) { const a = w / 2, b = h / 2; if (face === 'r') this.quad([x, y - b, z + a], [x, y - b, z - a], [x, y + b, z - a], [x, y + b, z + a], null, f); else if (face === 'l') this.quad([x, y - b, z - a], [x, y - b, z + a], [x, y + b, z + a], [x, y + b, z - a], null, f); else if (face === 'v') this.quad([x + a, y - b, z], [x - a, y - b, z], [x - a, y + b, z], [x + a, y + b, z], null, f); else this.quad([x - a, y - b, z], [x + a, y - b, z], [x + a, y + b, z], [x - a, y + b, z], null, f); return this; }
  /** dreht alles ab Ecke `ab` um 180° um die Hochachse (hinteres Ende = gedrehtes vorderes) und tauscht die Lampenkanäle */
  dreh(ab) { for (let i = ab; i < this.laenge; i++) { for (const q of [this.p, this.n]) { q[i * 3] *= -1; q[i * 3 + 2] *= -1; } const c = this.m[i * 4 + 2]; if (c >= 1 && c <= 4) this.m[i * 4 + 2] = c > 2 ? c - 2 : c + 2; } return this; }
  spiegelnX(ab) { const n = this.laenge; for (let i = ab; i < n; i++) { this.p[i * 3] *= -1; this.n[i * 3] *= -1; } for (let i = ab; i < n; i += 3) for (const [q, k] of [[this.p, 3], [this.n, 3], [this.c, 3], [this.m, 4], [this.d, 4], [this.u, 2]]) for (let j = 0; j < k; j++) { const a = (i + 1) * k + j, b = (i + 2) * k + j, t = q[a]; q[a] = q[b]; q[b] = t; } return this; }

  // --- Wagenkasten ---
  /** Wandstreifen eines Profilabschnitts s zwischen za und zb. si: Seite ±1, off: nach innen versetzt, innen: Blick von innen */
  wand(s, si, za, zb, off = 0, innen = false) {
    const x0 = si * (s.a[0] - off), x1 = si * (s.b[0] - off), y0 = s.a[1], y1 = s.b[1], q = innen ? -1 : 1, a = [s.na[0] * si * q, s.na[1] * q, 0], b = [s.nb[0] * si * q, s.nb[1] * q, 0];
    if (si > 0 !== innen) this.quad([x0, y0, zb], [x0, y0, za], [x1, y1, za], [x1, y1, zb], [a, a, b, b]); else this.quad([x0, y0, za], [x0, y0, zb], [x1, y1, zb], [x1, y1, za], [a, a, b, b]);
  }
  /** Stirnwand über das ganze Profil bei z, dir -1 = nach vorn */
  deckel(prof, z, dir) { const R = [prof[0].a, ...prof.map((s) => s.b)], P = [...R.map(([x, y]) => [x, y, z]), ...R.slice().reverse().map(([x, y]) => [-x, y, z])], m = [0, (R[0][1] + R.at(-1)[1]) / 2, z]; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; if (Math.hypot(...sub(a, b)) < 1e-4) continue; if (dir > 0) this.tri(m, a, b); else this.tri(m, b, a); } }
  geo() { const g = new THREE.BufferGeometry(), A = (n, a, k) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), k)); A('position', this.p, 3); A('normal', this.n, 3); A('color', this.c, 3); A('aMat', this.m, 4); A('aDoor', this.d, 4); A('uv', this.u, 2); g.computeBoundingSphere(); return g; }
}

/** Querschnitt der rechten Seite von unten nach oben: [[x, y, stil bis zum nächsten Punkt], ...]. stil: {c, r, m, ch, st, win, tuer, rund} */
export function profil(P) {
  const S = []; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; S.push({ ...P[i][2], a: [a[0], a[1]], b: [b[0], b[1]], n, na: n, nb: n }); }
  for (let i = 1; i < S.length; i++) if (S[i].rund && (S[i - 1].rund || S[i].n[0] * S[i - 1].n[0] + S[i].n[1] * S[i - 1].n[1] > .8)) { const m = norm([S[i].n[0] + S[i - 1].n[0], S[i].n[1] + S[i - 1].n[1], 0]); S[i].na = S[i - 1].nb = [m[0], m[1]]; }
  if (S.at(-1).rund) S.at(-1).nb = [0, 1]; return S;
}
/** Rundung von (x0,y0) zur Dachmitte (0,y1) mit n Stücken, Exponent e (2 = Ellipse, größer = kantiger) */
export const bogen = (x0, y0, y1, n, stil, e = 2.3) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n * Math.PI / 2, s = { ...stil, rund: true }; return [i === n ? 0 : x0 * Math.cos(t) ** (2 / e), y0 + (y1 - y0) * Math.sin(t) ** (2 / e), s]; });

/** Wagenkasten zwischen z0 und z1. win: {name: [[za,zb],...]}, tueren: [{z,w}], innen: Farbe der Innenwand oder null, ab: Innenwand ab dieser Höhe, frei: [[za,zb]] Ausschnitte in den Schürzenteilen (Stil .frei) */
export function kasten(H, G, { prof, z0, z1, win = {}, tueren = [], frei = [], innen = null, ab = 0, fein = true, tuerFarbe = '#c9ccca' }) {
  for (const s of prof) for (const si of [1, -1]) {
    const L = []; if (s.tuer && fein) for (const t of tueren) L.push([t.z - t.w / 2, t.z + t.w / 2, 't']); if (s.win) for (const w of win[s.win] ?? []) L.push([...w, 'f']); if (s.frei && fein) for (const w of frei) L.push([...w, 't']); const loch = L.filter((l) => l[1] > z0 && l[0] < z1).sort((a, b) => a[0] - b[0]);
    const voll = (a, b) => { if (b - a < .005) return; H.stil(s).wand(s, si, a, b); if (innen && fein && s.b[1] > ab) { H.set(innen, .8, 0, 5, .9); H.wand(s, si, a, b, .07, true); } }; let z = z0;
    for (const [a, b, k] of loch) { voll(z, a); z = b; if (k === 't') continue; if (fein) fenster(H, G, s, si, a, b, !!innen); else { H.set('#1b2226', .15, .2, 5.2, .8); H.wand(s, si, a, b); } } voll(z, z1);
  }
  if (fein) { for (const t of tueren) if (t.z > z0 && t.z < z1) tuer(H, G, prof, t, tuerFarbe); } else for (const t of tueren) if (t.z > z0 && t.z < z1) { H.set(tuerFarbe, .45); for (const s of prof) if (s.tuer) for (const si of [1, -1]) H.wand(s, si, t.z - t.w / 2, t.z + t.w / 2, -.012); }
}
function fenster(H, G, s, si, a, b, tief) {
  const O = (y, z, o) => [si * (s.a[0] + (s.b[0] - s.a[0]) * y - o), s.a[1] + (s.b[1] - s.a[1]) * y, z], q = (...p) => si > 0 ? H.quad(...p) : H.quad(...p.reverse()), t = tief ? .07 : .04; H.set('#17191b', .6);
  q(O(0, b, 0), O(0, a, 0), O(0, a, t), O(0, b, t)); q(O(1, a, 0), O(1, b, 0), O(1, b, t), O(1, a, t)); q(O(0, a, 0), O(1, a, 0), O(1, a, t), O(0, a, t)); q(O(1, b, 0), O(0, b, 0), O(0, b, t), O(1, b, t));
  if (!tief) { H.set('#141a1e', .08, .3, 5.2, .7); H.wand(s, si, a, b, .035); return; } G.set('#1d2b2e', .05, .1, 5.2, .1); G.wand(s, si, a, b, .03);
}
function tuer(H, G, prof, t, farbe) {
  const S = prof.filter((s) => s.tuer), y1 = S.at(-1).b[1], h = t.w / 2;
  for (const si of [1, -1]) {
    for (const k of [-1, 1]) { // zwei Schiebetürblätter, gehen erst nach außen, dann zur Seite
      H.tuer = G.tuer = [si * .1, 0, k * h * .96, si > 0 ? 2 : 1]; const a = k < 0 ? t.z - h : t.z + .006, b = k < 0 ? t.z - .006 : t.z + h, i = .11;
      for (const s of S) { if (s.win) { H.set(farbe, .4); for (const o of [0, 1]) { H.wand(s, si, a, a + i, o ? .05 : .01, !!o); H.wand(s, si, b - i, b, o ? .05 : .01, !!o); } fenster(H, G, { ...s, a: [s.a[0] - .01, s.a[1]], b: [s.b[0] - .01, s.b[1]] }, si, a + i, b - i, true); } else { H.set(farbe, .4); H.wand(s, si, a, b, .01); H.wand(s, si, a, b, .05, true); } }
      const e = k < 0 ? b : a, x = si * (S[0].a[0] + .004), X = si * (S[0].a[0] - .06); H.set('#26282a', .8); H.box(Math.min(x, X), S[0].a[1], e - .02, Math.max(x, X), y1, e + .02, 0, 'yY'); H.set('#e9c22f', .5); H.box(Math.min(si * (S[0].a[0] + .035), si * S[0].a[0] - .001), S[0].a[1] + .8, e + k * .16 - .02, Math.max(si * (S[0].a[0] + .035), si * S[0].a[0] - .001), S[0].a[1] + 1.35, e + k * .16 + .02);
    }
    H.tuer = G.tuer = [0, 0, 0, 0]; const x = si * (S.at(-1).b[0] + .015), n = si * (S.at(-1).b[0] - .08); H.set('#e8f5ea', .4, 0, 7); H.box(Math.min(x, n), y1 + .01, t.z - h * .9, Math.max(x, n), y1 + .055, t.z + h * .9); H.set('#8d9291', .5, .5); H.box(Math.min(si * (S[0].a[0] + .06), si * (S[0].a[0] - .3)), S[0].a[1] - .05, t.z - h, Math.max(si * (S[0].a[0] + .06), si * (S[0].a[0] - .3)), S[0].a[1] - .005, t.z + h);
    H.set('#1f2123', .7); for (const k of [-1, 1]) { const z = t.z + k * (h + .02), a = si * (S[0].a[0] + .012), b = si * (S[0].a[0] - .07); H.box(Math.min(a, b), S[0].a[1], z - .025, Math.max(a, b), y1, z + .025, 0, 'yY'); }
  }
}

/** Fahrzeugkopf bei z0 nach vorn (-z). tiefe(y): Vorbau in m, p: Kantigkeit im Grundriss, scheibe: {y0,y1,u}. Gibt Punkt(u, y) -> [x,y,z] zurück. */
export function kopf(H, { prof, z0, tiefe, p = 3, n = 12, scheibe, stil, fein = true, dy = .22 }) {
  const Y = [prof[0].a[1]], hw = (y) => { for (const s of prof) if (y <= s.b[1] + 1e-6) { const t = (y - s.a[1]) / (s.b[1] - s.a[1] || 1); return s.rund && s === prof.at(-1) ? s.a[0] * Math.sqrt(Math.max(0, 1 - t * t)) : s.a[0] + (s.b[0] - s.a[0]) * Math.max(0, t); } return 0; };
  for (const s of prof) { const l = s.b[1] - s.a[1], k = Math.max(1, Math.round(l / (fein ? dy : .7))); for (let i = 1; i <= k; i++) Y.push(s.a[1] + l * i / k); } if (scheibe) Y.push(scheibe.y0, scheibe.y1); for (const y of stil?.y ?? []) Y.push(y); Y.sort((a, b) => a - b); for (let i = Y.length - 1; i > 0; i--) if (Y[i] - Y[i - 1] < .012) Y.splice(i, 1);
  const N = fein ? n : Math.max(6, n >> 1), th = Array.from({ length: N + 1 }, (_, i) => -Math.PI / 2 + Math.PI * i / N), P = (t, y) => { const w = hw(y), s = Math.sin(t), c = Math.max(0, Math.cos(t)); return [Math.sign(s) * Math.abs(s) ** (2 / p) * w, y, z0 - tiefe(y) * c ** (2 / p)]; };
  const g = Y.map((y) => th.map((t) => P(t, y))), nn = g.map((r, j) => r.map((q, i) => { if (i === 0 || i === N) return [i ? 1 : -1, 0, 0]; const a = r[i - 1], b = r[i + 1], c = g[Math.max(0, j - 1)][i], d = g[Math.min(g.length - 1, j + 1)][i], v = kreuz(sub(d, c), sub(b, a)); return Math.hypot(...v) < 1e-7 ? [0, 1, 0] : norm(v); }));
  for (let j = 0; j < g.length - 1; j++) for (let i = 0; i < N; i++) {
    const y = (Y[j] + Y[j + 1]) / 2, u = Math.sin((th[i] + th[i + 1]) / 2), U = Math.sign(u) * Math.abs(u) ** (2 / p); let s = prof.find((q) => y <= q.b[1]) ?? prof.at(-1); if (s.win) s = stil?.fensterband ?? s; const w = stil?.f?.(U, y); if (w) s = w; if (scheibe && y > scheibe.y0 && y < scheibe.y1 && Math.abs(U) < scheibe.u) s = { c: '#0f1518', r: .07, m: .3, ch: 5, st: .06 };
    H.stil(s); const a = g[j][i], b = g[j + 1][i], c = g[j + 1][i + 1], d = g[j][i + 1]; if (Math.hypot(...kreuz(sub(c, a), sub(d, b))) < 1e-7) continue; H.quad(a, b, c, d, [nn[j][i], nn[j + 1][i], nn[j + 1][i + 1], nn[j][i + 1]]);
  }
  H.set('#202224', .9); for (let i = 0; i < N; i++) H.tri([0, Y[0], z0], g[0][i], g[0][i + 1]);
  return (u, y) => { const s = Math.sign(u) * Math.min(1, Math.abs(u)) ** (p / 2), t = Math.asin(s); return P(t, y); };
}

// --- Einrichtung ---
const KLEID = ['#3f5f86', '#7a3b3b', '#4c6b4a', '#8a7a55', '#4a4550', '#a35d3a', '#2f3b47', '#8c8f94', '#64436b', '#b9a27a'], HAAR = ['#3a2a1e', '#1f1a18', '#8a6a3f', '#b9b4aa', '#5b3a24'], HAUT = ['#e2b08c', '#c98f68', '#8d5b3e', '#edc3a2'];
/** Sitzbank: Blick nach z*dir */
export function sitz(H, x, y, z, w, dir, col = '#3d5568', kopfteil = '#59707f') { H.set(col, .9, 0, 5.1, 1.1); H.box(x - w / 2, y + .36, z - .24, x + w / 2, y + .47, z + .24, 0, 'y'); const b = z - dir * .27; H.box(x - w / 2, y + .4, b - .05, x + w / 2, y + 1.08, b + .05, 0, 'y'); H.set(kopfteil, .9, 0, 5.1, 1.1); H.box(x - w / 2 + .02, y + 1.0, b - .065, x + w / 2 - .02, y + 1.16, b + .065, 0, 'y'); H.set('#5c6265', .6, .4); H.box(x - .05, y, z - .1, x + .05, y + .36, z + .1, 0, 'yY'); }
export function fahrgast(H, x, y, z, dir, n) { // sitzende Figur, grob
  const k = KLEID[n * 7 % KLEID.length], s = (n * 37 % 10) / 100; H.set(k, .9, 0, 5.1, 1.1); H.box(x - .2, y + .46, z - dir * .1 - .12, x + .2, y + .98 + s, z - dir * .1 + .12, .05); H.set(KLEID[(n * 3 + 4) % KLEID.length], .9, 0, 5.1, 1.1); H.box(x - .19, y + .46, Math.min(z, z + dir * .36), x + .19, y + .6, Math.max(z, z + dir * .36), .03); H.box(x - .18, y + .06, z + dir * .34 - .07, x + .18, y + .5, z + dir * .34 + .07); H.set(k, .9, 0, 5.1, 1.1); for (const q of [-1, 1]) H.box(x + q * .24 - .05, y + .55, z - dir * .02 - .16, x + q * .24 + .05, y + .92 + s, z - dir * .02 + .12);
  H.set(HAUT[n * 5 % 4], .7, 0, 5.1, 1.1); H.box(x - .09, y + 1.0 + s, z - dir * .08 - .1, x + .09, y + 1.24 + s, z - dir * .08 + .1, .035); H.set(HAAR[n % 5], .9, 0, 5.1, 1.1); H.box(x - .1, y + 1.17 + s, z - dir * .1 - .115, x + .1, y + 1.28 + s, z - dir * .1 + .1, .035); }

/** Instanzen einer Geometrie. leer(), dazu(matrix, licht[4], extra[4]), fertig() */
export class Satz {
  constructor(szene, geo, mat, max, { schatten = false, ordnung = 0 } = {}) { this.max = max; this.L = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.X = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); geo.setAttribute('iL', this.L); geo.setAttribute('iX', this.X); const m = this.mesh = new THREE.InstancedMesh(geo, mat, max); m.frustumCulled = false; m.castShadow = schatten; m.receiveShadow = true; m.renderOrder = ordnung; m.count = 0; m.visible = false; m.matrixAutoUpdate = false; for (const a of [this.L, this.X, m.instanceMatrix]) a.setUsage(THREE.DynamicDrawUsage); szene.add(m); this.n = 0; }
  leer() { this.n = 0; }
  dazu(M, L, X) { const n = this.n; if (n >= this.max) return; const a = this.mesh.instanceMatrix.array, e = M.elements, k = n * 16; for (let i = 0; i < 16; i++) a[k + i] = e[i]; if (L) { const q = this.L.array, r = this.X.array, j = n * 4; q[j] = L[0]; q[j + 1] = L[1]; q[j + 2] = L[2]; q[j + 3] = L[3]; r[j] = X[0]; r[j + 1] = X[1]; r[j + 2] = X[2]; r[j + 3] = X[3]; } this.n++; }
  fertig() { const m = this.mesh; m.count = this.n; m.visible = this.n > 0; if (!this.n) return; for (const [a, k] of [[m.instanceMatrix, 16], [this.L, 4], [this.X, 4]]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * k); a.needsUpdate = true; } }
}
