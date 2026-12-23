// Die Wagen des Güterzugs. Modellraum: vorn = -z, x = u (rechts), y über Schienenoberkante. s läuft von hinten (0) nach vorn (len): z = len/2 - s.
// Ein Wagen: { art, len, o (Object3D), boden: [{a,b,l,r,y|f(s,u),k,schub?(u,s)}], huerden: [{s,u0,u1,d,y0,y1}], dinge: [{s,u,y,gold?}], tick?(dt,t,nah), … }
import * as THREE from 'three';
import { Bau, klemm, glatt } from './zugdach-bau.js';

const TAU = Math.PI * 2, STAHL = '#3b3e41', RAD = '#2b2d30', HOLZ = '#9a7a52', D = new THREE.Object3D(), F = new THREE.Color();

// --- Beschriftung: eine Tafel für alle Wagen ---
const TEXT = ['Nicht nachmachen!', 'Zur Lok ▲', 'Fast da!', 'Kopf einziehen', 'Weizen aus Zahna', 'Bitte nicht füttern', 'RAPSÖL', 'Luther war hier', 'Ziemlich langes Teil', 'ELBWASSER, STILL', 'SPEISEWAGEN', '21 80 1459 096-1', 'Käthes Eck', '232 096-9', 'Kupplung: na ja', 'HIER STULLE HALTEN', 'ELBKONTOR', 'TINTENFASS', 'SCHWAN & SÖHNE', 'BRANDENBURG? KENN ICH NICHT', 'NUR BEI WINDSTILLE', 'Halbzeit. Trink was.', 'Schön ist es hier oben', '96', 'Eiche, 1a', 'Vorne ist das Ziel', 'RUHEABTEIL (unten)', 'Achtung, Schaf'];
export function tafel() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
  TEXT.forEach((t, i) => { const x = i % 2 * 512 + 256, y = (i >> 1) * 72 + 36, kreide = [0, 1, 2, 3, 5, 7, 14, 21, 22, 25, 27].includes(i); let s = kreide ? 52 : 50; do g.font = kreide ? `700 ${s}px "Chalkboard SE","Comic Sans MS","Segoe Print",cursive` : `800 ${s}px "Helvetica Neue",Arial,sans-serif`; while (g.measureText(t).width > 490 && --s); g.fillStyle = kreide ? '#fbf7e6' : '#f3efe2'; g.fillText(t, x, y);
    if (kreide) { g.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 260; k++) { g.fillStyle = `rgba(0,0,0,${.25 + Math.random() * .5})`; g.fillRect(x - 256 + Math.random() * 512, y - 34 + Math.random() * 68, 1 + Math.random() * 3, 1 + Math.random() * 2); } g.globalCompositeOperation = 'source-over'; } });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false });
}
/** Schild auf dem Dach (oben) oder an beiden Seiten (seite) */
function schild(l, i, w, x, y, z, art = 'dach') {
  const h = w * 72 / 512, u0 = i % 2 / 2, v1 = 1 - (i >> 1) * 72 / 1024, uv = (g) => { const a = g.attributes.uv; for (let k = 0; k < 4; k++) a.setXY(k, u0 + a.getX(k) * .5, v1 - (1 - a.getY(k)) * 72 / 1024); return g; };
  if (art === 'dach') l.push(uv(new THREE.PlaneGeometry(w, h)).rotateX(-Math.PI / 2).translate(x, y, z)); else for (const s of [1, -1]) l.push(uv(new THREE.PlaneGeometry(w, h)).rotateY(s * Math.PI / 2).translate(s * x, y, z));
}
function schilder(l, mat) { const g = l[0]; if (!g) return null; const b = new THREE.BufferGeometry(), n = l.length, p = new Float32Array(n * 12), q = new Float32Array(n * 12), u = new Float32Array(n * 8), ix = []; l.forEach((g, i) => { p.set(g.attributes.position.array, i * 12); q.set(g.attributes.normal.array, i * 12); u.set(g.attributes.uv.array, i * 8); ix.push(...[...g.index.array].map((v) => v + i * 4)); g.dispose(); }); b.setAttribute('position', new THREE.BufferAttribute(p, 3)); b.setAttribute('normal', new THREE.BufferAttribute(q, 3)); b.setAttribute('uv', new THREE.BufferAttribute(u, 2)); b.setIndex(ix); const m = new THREE.Mesh(b, mat); m.renderOrder = 2; return m; }

// --- Fahrwerk ---
function achse(b, z, r = .46) { for (const s of [1, -1]) { b.rohr(r, r, .13, s * .75, r, z, RAD, { achse: 'x', seg: 16 }); b.rohr(r * .42, r * .42, .17, s * .77, r, z, '#63676b', { achse: 'x', seg: 8 }); b.box(.12, .22, .3, s * .98, r - .1, z, STAHL); } b.rohr(.08, .08, 1.5, 0, r, z, STAHL, { achse: 'x', seg: 6 }); }
function fahrwerk(b, len, vier = true) {
  b.box(2.5, .2, len - .5, 0, .98, 0, ['#26282a', '#44484b']); b.box(.5, .3, len - 2, 0, .72, 0, '#2c2e31');
  if (vier) for (const e of [1, -1]) { const z = e * (len / 2 - 2.6); achse(b, z - .9); achse(b, z + .9); for (const s of [1, -1]) { b.box(.14, .26, 2.7, s * .98, .5, z, '#34373a'); b.box(.2, .3, .3, s * .98, .62, z, '#5a5e61'); } } else for (const e of [1, -1]) { achse(b, e * (len / 2 - 2.4), .5); for (const s of [1, -1]) b.box(.1, .12, 1.3, s * .98, .86, e * (len / 2 - 2.4), '#55595c'); }
  for (const e of [1, -1]) { b.box(2.6, .34, .14, 0, .92, e * (len / 2 - .2), '#3a3d40'); for (const s of [1, -1]) { b.rohr(.08, .08, .5, s * .87, 1.06, e * (len / 2 + .12), '#77797b', { achse: 'z', seg: 8 }); b.rohr(.23, .23, .06, s * .87, 1.06, e * (len / 2 + .38), '#54575a', { achse: 'z', seg: 14 }); } b.box(.12, .12, .8, 0, .96, e * (len / 2 + .35), '#55585b'); }
}
const bogen = (u) => 3.3 + .36 * (1 - (u / 1.5) ** 2);
/** gewölbtes Dach mit Nähten und Laufsteg */
function dach(b, len, farbe, naht, steg = true) {
  const P = []; for (let i = 0; i <= 10; i++) { const u = 1.52 - i * .304; P.push([u, bogen(u)]); } P.push([-1.52, 3.18], [1.52, 3.18]); b.profil(P, -len / 2 + .3, len / 2 - .3, farbe);
  for (let z = -len / 2 + .9; z < len / 2 - .4; z += 1.45) b.profil(P.map(([x, y]) => [x * 1.012, y + .028]), z, z + .07, naht);
  if (steg) { for (const x of [-.2, 0, .2]) b.box(.17, .05, len - 1, x, 3.67, 0, x ? '#a5865c' : HOLZ); for (let z = -len / 2 + 1; z < len / 2 - .6; z += 1.45) b.box(.66, .05, .07, 0, 3.64, z, '#5b5f62'); }
  return (s, u) => bogen(u) + (steg && Math.abs(u) < .3 ? .055 : 0);
}

const ART = {
  // gedeckter Güterwagen. o.farbe, o.luefter: [s…] mittig, o.luken: [s…] über die ganze Breite
  g(b, w, o) {
    const len = w.len = o.len ?? 13; fahrwerk(b, len, false); const f = o.farbe ?? '#7c4230', dunkel = F.set(f).multiplyScalar(.62).getHexString(), hell = F.set(f).lerp(new THREE.Color('#d8c8b0'), .16).getHexString();
    b.box(2.86, 2.12, len - .7, 0, 1.18, 0, ['#' + dunkel, '#' + hell]); for (let z = -len / 2 + .6; z < len / 2 - .3; z += 1.18) for (const s of [1, -1]) b.box(.07, 2.05, .09, s * 1.45, 1.2, z, '#' + dunkel);
    for (const s of [1, -1]) { b.box(.07, 1.9, 2.7, s * 1.47, 1.25, 0, ['#' + dunkel, '#' + hell]); b.box(.05, .07, 5.6, s * 1.5, 3.14, 0, STAHL); b.box(.06, .5, .07, s * 1.53, 1.9, 1.1, '#c9c4b6'); }
    const y = dach(b, len, o.dach ?? '#8f8e86', '#75746d'); w.boden.push({ a: .25, b: len - .25, l: -1.48, r: 1.48, f: y, k: 'blech' });
    for (const s of o.luefter ?? []) { const z = len / 2 - s; b.rohr(.16, .16, .3, 0, 3.66, z, '#6f7376'); b.rohr(.34, .2, .16, 0, 3.94, z, '#b9bcb8', { seg: 14 }); b.kugel(.34, 0, 3.94, z, '#aeb1ad', { sy: .35 }); w.huerden.push({ s, u0: -.36, u1: .36, d: .4, y0: 3.4, y1: 4.1 }); }
    for (const s of o.luken ?? []) { const z = len / 2 - s; b.box(2.5, .42, .34, 0, 3.5, z, ['#8a2f25', '#c8483a']); for (let i = -2; i <= 2; i++) b.box(.22, .03, .36, i * .5, 3.92, z, '#f0e7d2'); w.huerden.push({ s, u0: -1.5, u1: 1.5, d: .36, y0: 3.4, y1: 3.95 }); }
    schild(w.sch, o.nr ?? 11, 2.6, 1.52, 2.5, -len / 2 + 2.4, 'seite'); if (o.kreide != null) schild(w.sch, o.kreide, 2.2, .1, 3.75, len / 2 - (o.ks ?? 3.2));
  },
  // Container. o.kisten: [[s0, s1, farbe, text], …]
  c(b, w, o) {
    const len = w.len = o.len ?? 14; fahrwerk(b, len); b.box(2.5, .12, len - .5, 0, 1.12, 0, '#5b4a3a');
    for (const [a, e, f, t] of o.kisten) {
      const L = e - a, z = len / 2 - (a + e) / 2, dk = '#' + F.set(f).multiplyScalar(.7).getHexString(), hl = '#' + F.set(f).lerp(new THREE.Color('#fff'), .13).getHexString(); b.box(2.4, 2.46, L - .06, 0, 1.24, z, [dk, f]);
      for (let k = .3; k < L - .2; k += .34) { b.box(2.2, .035, .17, 0, 3.69, z + L / 2 - k, hl); for (const s of [1, -1]) b.box(.04, 2.2, .17, s * 1.21, 1.36, z + L / 2 - k, dk); }
      for (const s of [1, -1]) { b.box(.1, 2.5, .1, s * 1.18, 1.22, z + L / 2 - .05, hl); b.box(.1, 2.5, .1, s * 1.18, 1.22, z - L / 2 + .05, hl); b.box(.09, .1, L, s * 1.18, 3.66, z, hl); for (const q of [1, -1]) b.box(.2, .15, .2, s * 1.13, 3.62, z + q * (L / 2 - .1), '#d9d6cc'); b.box(.03, 2.2, .05, s * .5, 1.35, z + L / 2 + .01, '#c9c6bd'); }
      for (const q of [1, -1]) b.box(2.3, .1, .12, 0, 3.665, z + q * (L / 2 - .07), '#f0c22e');
      w.boden.push({ a, b: e, l: -1.24, r: 1.24, y: 3.73, k: 'blech' }); if (t != null) schild(w.sch, t, Math.min(4.6, L - .8), 1.26, 2.6, z, 'seite');
    }
  },
  // offener Kornwagen: mittig tiefes Korn (langsam), außen schmaler Rand (schnell)
  k(b, w, o) {
    const len = w.len = 13; fahrwerk(b, len); const f = o.farbe ?? '#6b7a52', dk = '#' + F.set(f).multiplyScalar(.65).getHexString();
    for (const s of [1, -1]) { b.box(.16, 2.2, len - .9, s * 1.37, 1.2, 0, [dk, f]); b.box(.36, .1, len - .6, s * 1.33, 3.4, 0, '#d8b53a'); for (let z = -len / 2 + .8; z < len / 2; z += 1.4) b.box(.1, 2.1, .12, s * 1.48, 1.25, z, dk); }
    for (const q of [1, -1]) { b.box(2.8, 2.25, .16, 0, 1.2, q * (len / 2 - .42), [dk, f]); b.box(2.9, .1, .34, 0, 3.4, q * (len / 2 - .42), '#d8b53a'); } b.box(2.6, 1.5, len - 1, 0, 1.15, 0, '#8a6d2c');
    const g = new THREE.PlaneGeometry(2.58, len - .9, 14, 60).rotateX(-Math.PI / 2), p = g.attributes.position, h = (x, z) => 3.0 + .1 * Math.sin(z * 1.1 + 1) * Math.cos(x * 1.4) + .035 * Math.sin(x * 9 + z * 5) + .03 * Math.sin(z * 13 - x * 6); for (let i = 0; i < p.count; i++) p.setY(i, h(p.getX(i), p.getZ(i))); g.computeVertexNormals(); b.geo(g, ['#c08a28', '#efc65a']);
    for (const s of o.balken ?? []) { b.box(2.7, .16, .22, 0, 3.36, len / 2 - s, '#d8b53a'); w.boden.push({ a: s - .14, b: s + .14, l: -1.2, r: 1.2, y: 3.52, k: 'blech' }); }
    w.boden.push({ a: .3, b: len - .3, l: -1.56, r: -1.12, y: 3.5, k: 'rand' }, { a: .3, b: len - .3, l: 1.12, r: 1.56, y: 3.5, k: 'rand' }, { a: .2, b: .62, l: -1.5, r: 1.5, y: 3.5, k: 'rand' }, { a: len - .62, b: len - .2, l: -1.5, r: 1.5, y: 3.5, k: 'rand' }, { a: .4, b: len - .4, l: -1.25, r: 1.25, f: (s, u) => h(u, len / 2 - s) - .12, k: 'korn', stufe: .6 });
    schild(w.sch, 4, 4.4, 1.5, 2.5, 0, 'seite');
  },
  // Kesselwagen: Laufsteg in der Mitte, daneben rund
  t(b, w, o) {
    const len = w.len = 14, R = 1.36, y0 = 2.34, f = o.farbe ?? '#b9bfc2', dk = '#' + F.set(f).multiplyScalar(.6).getHexString(); fahrwerk(b, len); b.rohr(R, R, len - 1.9, 0, y0, 0, [dk, f], { achse: 'z', seg: 28 });
    for (const q of [1, -1]) { b.kugel(R, 0, y0, q * (len / 2 - .97), [dk, f], { sz: .3, seg: 20 }); b.box(2.3, .6, .5, 0, 1.15, q * (len / 2 - 2.4), dk); } for (const z of [-3.6, -1.2, 1.2, 3.6]) b.ring(R + .015, .035, 0, y0, z, o.band ?? '#d8742c', { achse: 'z', seg: 28 });
    b.box(.74, .05, len - .9, 0, 3.78, 0, '#6c7276'); for (const s of [1, -1]) b.box(.06, .07, len - .9, s * .37, 3.78, 0, '#f0c22e'); for (let z = -len / 2 + .8; z < len / 2 - .4; z += .5) b.box(.7, .02, .05, 0, 3.83, z, '#4d5255'); for (let z = -len / 2 + 1.3; z < len / 2; z += 1.9) b.box(.6, .16, .08, 0, 3.64, z, '#4d5255');
    for (const s of o.dom ?? []) { const z = len / 2 - s; b.rohr(.36, .36, .34, 0, 3.8, z, [dk, f], { seg: 16 }); b.rohr(.4, .34, .1, 0, 4.12, z, '#d8742c', { seg: 16 }); b.stab([-.3, 4.26, z], [.3, 4.26, z], .025, '#e8e3d4'); w.huerden.push({ s, u0: -.44, u1: .44, d: .42, y0: 3.5, y1: 4.2 }); }
    w.boden.push({ a: .35, b: len - .35, l: -.4, r: .4, y: 3.83, k: 'steg' }, { a: .8, b: len - .8, l: -1.12, r: 1.12, f: (s, u) => y0 + Math.sqrt(R * R - u * u), k: 'rund', schub: (u) => u * 2.6 }); schild(w.sch, o.text ?? 9, 4.6, R + .03, y0 + .1, 0, 'seite');
  },
  // Schafe: ganz viele Trampoline mit Meinung
  s(b, w, o) {
    const len = w.len = 13; fahrwerk(b, len, false); const f = '#8b6a44', dk = '#5d452c'; b.box(2.7, .1, len - .7, 0, 1.2, 0, dk); b.box(2.6, .9, len - .8, 0, 1.3, 0, '#4b3a28');
    for (const s of [1, -1]) { for (let i = 0; i < 6; i++) b.box(.06, .2, len - .7, s * 1.4, 1.3 + i * .31, 0, i % 2 ? f : '#9b7a52'); for (let z = -len / 2 + .5; z < len / 2; z += 1.5) b.box(.1, 1.95, .1, s * 1.44, 1.2, z, dk); b.box(.16, .08, len - .7, s * 1.4, 3.12, 0, '#c9a86f'); }
    for (const q of [1, -1]) { for (let i = 0; i < 6; i++) b.box(2.7, .2, .06, 0, 1.3 + i * .31, q * (len / 2 - .42), f); b.box(2.9, .1, .42, 0, 3.14, q * (len / 2 - .42), '#c9a86f'); } b.box(2.6, .08, len - .9, 0, 2.18, 0, '#d9bd6a');
    w.boden.push({ a: .15, b: .75, l: -1.4, r: 1.4, y: 3.24, k: 'holz' }, { a: len - .75, b: len - .15, l: -1.4, r: 1.4, y: 3.24, k: 'holz' }, { a: .7, b: len - .7, l: -1.35, r: 1.35, y: 3.05, k: 'schaf' });
    const q = new Bau(), wolle = ['#cfc4ab', '#f6f0df'], kopf = '#4a4038'; q.kugel(.42, 0, .55, .05, wolle, { sx: .92, sz: 1.32, sy: .92, seg: 12 }); for (let i = 0; i < 16; i++) { const a = i * 2.4, k = -.42 + i * .058; q.kugel(.16, Math.cos(a) * .27, .66 + Math.sin(i * 1.7) * .1, k, wolle, { seg: 6 }); } q.kugel(.17, 0, .84, -.6, kopf, { sz: 1.35, seg: 9 }); q.kugel(.17, 0, .98, -.5, wolle, { seg: 7 }); for (const s of [1, -1]) { q.kugel(.09, s * .2, .9, -.52, kopf, { sx: 1.5, sy: .5, sz: .7, seg: 6 }); q.kugel(.035, s * .1, .92, -.76, '#fff', { seg: 6 }); q.kugel(.018, s * .105, .925, -.79, '#111', { seg: 5 }); for (const z of [-.28, .34]) q.box(.09, .3, .09, s * .2, 0, z, kopf); }
    const n = 14, im = w.schafe = new THREE.InstancedMesh(q.geometrie(), w.stoffe.matt, n); im.castShadow = im.receiveShadow = true; w.o.add(im); w.tier = [];
    for (let i = 0; i < n; i++) { const r = i >> 1, s = 1.35 + r * 1.7, u = (i % 2 ? .68 : -.68) + Math.sin(i * 7.3) * .08; w.tier.push({ s, u, ph: i * 1.9, d: 0, v: 0, ry: Math.sin(i * 5.1) * .45 + (i % 5 === 0 ? 2.6 : 0), kopf: 0 }); im.setColorAt(i, F.set(i === (o.schwarz ?? 9) ? '#5a4d46' : ['#fffaf0', '#f3ead6', '#fff'][i % 3])); }
    w.tick = (dt, t) => { for (let i = 0; i < n; i++) { const a = w.tier[i]; a.v += (-a.d * 190 - a.v * 13) * dt; a.d += a.v * dt; const hop = Math.max(0, Math.sin(t * 2.1 + a.ph) - .8) * .35; D.position.set(a.u, 2.2 + hop, len / 2 - a.s); D.rotation.set(Math.sin(t * 1.3 + a.ph) * .03, a.ry + Math.sin(t * .7 + a.ph) * .1, 0); D.scale.set(1 - a.d * .5, 1 + a.d, 1 - a.d * .5); D.updateMatrix(); im.setMatrixAt(i, D.matrix); } im.instanceMatrix.needsUpdate = true; }; w.tick(0, 0);
    schild(w.sch, 5, 3.4, 1.49, 2.75, 0, 'seite');
  },
  // Trabis auf dem Autozug
  a(b, w, o) {
    const len = w.len = 17.6; fahrwerk(b, len); b.box(2.7, .16, len - .5, 0, 1.2, 0, STAHL); b.box(2.75, .1, len - .6, 0, 2.28, 0, '#8d9295'); for (const s of [1, -1]) { b.box(.1, .3, len - .6, s * 1.36, 2.3, 0, '#c8483a'); for (let z = -len / 2 + .8; z < len / 2; z += 3.2) b.box(.12, 1.1, .12, s * 1.3, 1.25, z, '#9a3529'); for (let i = 0; i < 4; i++) b.box(.4, .02, 3.6, s * .55, 2.38, len / 2 - 2.6 - i * 4.15, '#5d6164'); }
    const farben = o.farben ?? ['#e9e0c8', '#8fb8d0', '#d9b94a', '#9fb894']; w.autos = [];
    farben.forEach((f, i) => { const s = 2.6 + i * 4.15; w.autos.push({ s, z: len / 2 - s, an: 0 }); trabi(b, len / 2 - s, 2.38, f); });
    const prof = (s) => { for (const a of w.autos) { const d = s - a.s; if (Math.abs(d) < 1.72) return d < -.98 ? 3.2 : d < -.42 ? 3.2 + (d + .98) / .56 * .6 : d < .55 ? 3.8 : d < 1.05 ? 3.8 - (d - .55) / .5 * .66 : 3.14; } return null; };
    for (const a of w.autos) w.boden.push({ a: a.s - 1.74, b: a.s + 1.74, l: -.8, r: .8, f: (s) => prof(klemm(s, a.s - 1.715, a.s + 1.715)), k: 'auto', auto: a }); w.boden.push({ a: .25, b: len - .25, l: -1.36, r: 1.36, y: 2.39, k: 'tief' });
    const L = new Bau(); for (const a of w.autos) for (const s of [1, -1]) { L.box(.16, .1, .03, s * .6, 2.98, a.z - 1.78, '#ffb13d'); L.box(.12, .14, .03, s * .62, 2.95, a.z + 1.78, '#ff5a3a'); } w.blink = L.netz(w.stoffe.licht, false); w.blink.visible = false; w.o.add(w.blink); w.tick = (dt, t) => { let an = false; for (const a of w.autos) { a.an -= dt; an ||= a.an > 0; } w.blink.visible = an && t * 3 % 1 < .5; };
  },
  // Speisewagen mit Dampf und Koch
  r(b, w, o) {
    const len = w.len = 19; fahrwerk(b, len); b.box(2.9, 1.0, len - .3, 0, 1.05, 0, ['#4f1518', '#7c2428']); b.box(2.88, .95, len - .3, 0, 2.05, 0, '#e6d9b8'); b.box(2.9, .35, len - .3, 0, 3.0, 0, '#7c2428');
    for (const s of [1, -1]) for (let i = 0; i < 9; i++) b.box(.04, .72, 1.35, s * 1.45, 2.14, -len / 2 + 1.7 + i * 1.95, i % 3 === 1 ? '#f4cf7a' : '#33424a'); const y = dach(b, len, '#a9aba6', '#8c8e89', false); w.boden.push({ a: .2, b: len - .2, l: -1.48, r: 1.48, f: y, k: 'blech' });
    for (const s of o.dampf ?? [5, 13]) { const z = len / 2 - s; b.rohr(.3, .34, .2, 0, 3.62, z, '#4a4e51', { seg: 16 }); b.rohr(.26, .26, .02, 0, 3.82, z, '#15171a', { seg: 16 }); (w.dampf ??= []).push({ s, an: 0 }); }
    { const s = o.koch ?? 9, z = len / 2 - s; b.box(.9, .1, .9, 0, 3.6, z, '#5b5f62'); b.box(.76, .06, .05, 0, 3.7, z + .44, '#c8483a'); b.box(.06, .7, .9, .5, 3.66, z, ['#7d2a26', '#c8483a']); w.koch = { s, z }; w.huerden.push({ s, u0: -.42, u1: .56, d: .5, y0: 3.5, y1: 4.3, weich: true }); }
    schild(w.sch, 10, 5, 1.47, 3.17, 0, 'seite'); schild(w.sch, 26, 2.4, 0, 3.7, len / 2 - 2.2);
  },
  // Holz: die oberen Stämme rollen
  h(b, w, o) {
    const len = w.len = 14; fahrwerk(b, len); b.box(2.6, .14, len - .6, 0, 1.15, 0, STAHL); const R = .27, z1 = len - 1.3; for (let r = 0; r < 4; r++) for (let i = 0; i < 5; i++) { if (r && r < 3 && i > 0 && i < 4) continue; b.rohr(R, R * .94, z1 - (i * 7 + r * 3) % 4 * .12, (i - 2) * .53 + (r % 2 ? .06 : -.04), 1.56 + r * .46, 0, i % 2 ? '#7a5636' : '#8b6642', { achse: 'z', seg: 9 }); }
    b.box(1.6, 1.4, z1 - .4, 0, 1.5, 0, '#5b4029'); for (const s of [1, -1]) for (const z of [-4.8, -1.6, 1.6, 4.8]) { b.box(.1, 2.5, .13, s * 1.42, 1.15, z, '#d8a02c'); b.box(.12, .12, .15, s * 1.42, 3.62, z, '#f0e7d2'); }
    const q = new Bau(); q.rohr(R, R * .97, z1, 0, 0, 0, ['#74512f', '#a67c4e'], { achse: 'z', seg: 11 }); for (const e of [1, -1]) { q.rohr(R * .8, R * .8, .02, 0, 0, e * (z1 / 2 + .005), '#dcb87c', { achse: 'z', seg: 11 }); q.rohr(R * .35, R * .35, .03, 0, 0, e * (z1 / 2 + .01), '#b98d54', { achse: 'z', seg: 9 }); } for (let i = 0; i < 16; i++) { const a = i * 2.1, z = -z1 / 2 + .5 + i * .78; q.box(.1, .05, .22, Math.cos(a) * R * .97, Math.sin(a) * R * .97 - .02, z, i % 3 ? '#5a3d22' : '#7f9a4a', { z: a - Math.PI / 2 }); }
    const im = new THREE.InstancedMesh(q.geometrie(), w.stoffe.matt, 5); im.castShadow = im.receiveShadow = true; w.o.add(im); let win = 0; w.roll = 0; const y0 = 3.24; w.boden.push({ a: .6, b: len - .6, l: -1.33, r: 1.33, f: (s, u) => { const k = (u / .53) - Math.round(u / .53); return y0 + R * Math.sqrt(1 - (k * .9) ** 2 * .75); }, k: 'stamm', schub: () => w.roll });
    w.tick = (dt, t) => { w.roll = Math.sin(t * 1.25 + (o.ph ?? 0)) * (o.st ?? 1.25); win -= w.roll / R * dt; for (let i = 0; i < 5; i++) { D.position.set((i - 2) * .53, y0, 0); D.rotation.set(0, 0, win + i); D.scale.setScalar(1); D.updateMatrix(); im.setMatrixAt(i, D.matrix); } im.instanceMatrix.needsUpdate = true; }; w.tick(0, 0);
  },
  // Rotorblatt eines Windrads auf zwei Wagen: erst breit, dann sehr schmal
  w(b, w) {
    const len = w.len = 32; for (const e of [1, -1]) { const q = new Bau(); fahrwerk(q, 15.2); const g = q.geometrie(); g.translate(0, 0, e * 8.2); b.l.push(g); b.box(2.6, .14, 14.4, 0, 1.15, e * 8.2, '#4a4e51'); for (const z of [-5, 0, 5]) { b.box(2.5, 1.0, .3, 0, 1.25, e * 8.2 + z, ['#7e2620', '#c8483a']); b.box(1.7, .4, .5, 0, 2.2, e * 8.2 + z, '#33363a'); } }
    const breit = (s) => s < 3 ? .98 : s < 9 ? .98 + .3 * glatt(3, 9, s) : 1.28 - 1.0 * glatt(9, 32, s) ** .9, mitte = (s) => .42 * Math.sin((s - 4) / 27 * Math.PI) * glatt(3, 9, s), dick = (s) => s < 3 ? .98 : .98 - .74 * glatt(3, 20, s), oben = (s) => 3.62 - .12 * glatt(8, 32, s);
    const n = 64, m = 20, pos = [], col = [], ix = [], A = new THREE.Color('#ece9e0'), R = new THREE.Color('#c8402f'), G = new THREE.Color('#b9b8b2'); for (let i = 0; i <= n; i++) { const s = .5 + i / n * 31.1, B = breit(s), T = dick(s), c = mitte(s), rot = s > 26.2 && s < 28.2 || s > 30; for (let j = 0; j < m; j++) { const a = j / m * TAU, x = Math.cos(a), y = Math.sin(a); pos.push(c + x * B, oben(s) - T + y * T, len / 2 - s); const k = (rot ? R : A).clone().lerp(G, y < 0 ? .5 : 0); col.push(k.r, k.g, k.b); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * m + j, d = i * m + (j + 1) % m; ix.push(a, d, a + m, d, d + m, a + m); } for (const [e, i0] of [[0, 0], [1, n * m]]) { const c = pos.length / 3, s = e ? 31.6 : .5; pos.push(mitte(s), oben(s) - dick(s), len / 2 - s); col.push(.35, .35, .34); for (let j = 0; j < m; j++) e ? ix.push(i0 + j, i0 + (j + 1) % m, c) : ix.push(i0 + (j + 1) % m, i0 + j, c); }
    let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); const bl = new THREE.Mesh(g, w.stoffe.blech); bl.castShadow = bl.receiveShadow = true; w.o.add(bl); w.mitte = mitte; w.breit = breit;
    b.box(1.6, 1.5, .06, 0, 1.9, len / 2 - .47, '#d8d5cb'); for (let i = 0; i < 12; i++) b.box(.1, .1, .1, Math.cos(i / 12 * TAU) * .8, 2.6 + Math.sin(i / 12 * TAU) * .8, len / 2 - .4, '#6a6e71');
    w.boden.push({ a: .4, b: 31.75, l: -2, r: 2, f: (s, u) => { const d = Math.abs(u - mitte(s)) / Math.max(.3, breit(s)); return d > .92 ? null : oben(s) - dick(s) * (1 - Math.sqrt(1 - d * d)) * .8; }, k: 'blatt', schub: (u, s) => (u - mitte(s)) / breit(s) * 1.5 }); schild(w.sch, 8, 3, .05, 3.66, len / 2 - 5); schild(w.sch, 20, 1.5, .35, 3.62, len / 2 - 14.6);
  },
  // Ludmilla: Diesellok mit Lüfter auf dem Dach
  l(b, w) {
    const len = w.len = 20.8, L = len / 2, rot = '#8f2d27', creme = '#e9dfc4'; b.box(2.7, .3, len - 1.6, 0, .95, 0, '#34373a'); for (const e of [1, -1]) { const z = e * 6.1; for (const d of [-1.8, 0, 1.8]) achse(b, z + d, .52); for (const s of [1, -1]) { b.box(.16, .32, 5, s * 1.0, .58, z, '#404447'); for (const d of [-.9, .9]) b.rohr(.12, .12, .3, s * 1.02, .6, z + d, '#6d7174'); } b.box(2.7, .5, .12, 0, .42, e * (L - .5), '#b8bbb6', { x: e * .25 }); for (const s of [1, -1]) { b.rohr(.09, .09, .5, s * .87, 1.06, e * (L - .1), '#8a8d8f', { achse: 'z', seg: 8 }); b.rohr(.24, .24, .06, s * .87, 1.06, e * (L + .16), '#54575a', { achse: 'z', seg: 14 }); } }
    b.seite([[-L + .5, 1.15], [L - .5, 1.15], [L - .45, 2.3], [L - 1.05, 3.52], [-L + 1.05, 3.52], [-L + .45, 2.3]], 2.86, [rot, rot]); b.seite([[-L + .43, 1.85], [L - .43, 1.85], [L - .43, 2.28], [-L + .43, 2.28]], 2.9, creme); b.seite([[-L + .9, 3.5], [L - .9, 3.5], [L - 1.15, 3.72], [-L + 1.15, 3.72]], 2.7, '#8e9290');
    for (const s of [1, -1]) { for (let i = 0; i < 9; i++) b.box(.05, .8, .9, s * 1.44, 2.42, -4.4 + i * 1.1, i % 2 ? '#5b2320' : '#3a4145'); for (const e of [1, -1]) { b.box(.05, .62, .8, s * 1.44, 2.5, e * (L - 2.1), '#26343c'); b.box(.05, 1.9, .06, s * 1.45, 1.3, e * (L - 3.0), '#5b1d1a'); } }
    for (const e of [1, -1]) { for (const s of [1, -1]) { b.box(1.15, .7, .06, s * .64, 2.55, e * (L - .72), '#22303a', { x: -e * .46 }); b.rohr(.13, .13, .05, s * 1.0, 1.55, e * (L - .46), '#fff4d0', { achse: 'z', seg: 12 }); } b.rohr(.12, .12, .05, 0, 3.4, e * (L - .95), '#fff4d0', { achse: 'z', seg: 12 }); }
    for (const s of [8.2, 11]) { const z = L - s; b.ring(.86, .07, 0, 3.76, z, '#3d4144', { achse: 'y', seg: 26 }); b.rohr(.82, .82, .02, 0, 3.7, z, '#1c1f21', { seg: 24 }); for (let i = -3; i <= 3; i++) b.box(.03, .03, 1.66 * Math.sqrt(1 - (i / 3.6) ** 2), i * .23, 3.8, z, '#73787b'); } for (const s of [5, 14.2]) { b.box(.9, .22, .5, 0, 3.7, L - s, '#33373a'); b.rohr(.14, .16, .2, .22, 3.9, L - s, '#25282a'); b.rohr(.14, .16, .2, -.22, 3.9, L - s, '#25282a'); w.huerden.push({ s, u0: -.5, u1: .5, d: .5, y0: 3.6, y1: 4.1 }); }
    b.box(1.0, .08, 1.0, 0, 3.72, L - 17.9, '#4b5053'); b.box(1.0, .06, .72, 0, 3.79, L - 18.8, ['#5b1d1a', rot], { x: .1 }); /* Deckel liegt nach vorn auf dem Dach, sonst verdeckt er im Schlussbild den Lokführer */ for (const s of [1, -1]) b.rohr(.06, .13, .55, s * .9, 3.84, L - 19, '#c8a23a', { achse: 'z', seg: 10 });
    const f = new Bau(); for (let i = 0; i < 6; i++) f.box(.2, .02, .74, Math.sin(i / 6 * TAU) * .4, 0, Math.cos(i / 6 * TAU) * .4, '#8b9194', { y: i / 6 * TAU, z: .35 }); const g = f.geometrie(); w.luft = [8.2, 11].map((s) => { const m = new THREE.Mesh(g, w.stoffe.blech); m.position.set(0, 3.74, L - s); w.o.add(m); return m; }); w.aufwind = [[7.4, 11.8]]; w.tick = (dt, t) => { for (const m of w.luft) m.rotation.y = t * 17; };
    w.boden.push({ a: .95, b: 19.9, l: -1.32, r: 1.32, y: 3.74, k: 'blech' }); w.ziel = 16.6; w.luke = { s: 17.9, z: L - 17.9 }; schild(w.sch, 13, 1.9, 1.47, 2.06, 0, 'seite'); schild(w.sch, 15, 1.8, 0, 3.78, L - 15.4);
  },
};
/** Trabant, Mitte bei z, Boden y */
function trabi(b, z, y, f) {
  const hell = '#' + F.set(f).lerp(new THREE.Color('#fff'), .25).getHexString(), dk = '#' + F.set(f).multiplyScalar(.72).getHexString(), Z = (l) => l.map(([a, h]) => [z - a, y + h]).reverse();
  b.seite(Z([[-1.74, .3], [1.74, .3], [1.74, .7], [1.6, .78], [1.0, .82], [-1.0, .86], [-1.68, .84], [-1.76, .6]]), 1.5, [dk, f]); b.seite(Z([[-1.0, .84], [1.04, .8], [.56, 1.36], [-.44, 1.38]]), 1.36, '#2b3940'); b.seite(Z([[-.52, 1.34], [.62, 1.32], [.56, 1.42], [-.42, 1.44]]), 1.42, hell);
  for (const s of [1, -1]) { for (const a of [-1.02, -.02, 1.06]) b.stab([s * .69, y + .84, z - a * .98], [s * .68, y + 1.38, z - (a < -.5 ? -.46 : a > .5 ? .58 : 0)], .035, f, 5); for (const a of [-1.1, 1.12]) { b.rohr(.27, .27, .16, s * .68, y + .27, z - a, '#1d1f21', { achse: 'x', seg: 14 }); b.rohr(.15, .15, .18, s * .68, y + .27, z - a, '#c8c9c5', { achse: 'x', seg: 10 }); } b.rohr(.12, .12, .05, s * .55, y + .62, z - 1.76, '#fff6da', { achse: 'z', seg: 12 }); b.box(.04, .05, 3.3, s * .76, y + .56, z, '#e8e4d8'); }
  b.box(1.5, .1, .1, 0, y + .32, z - 1.78, '#c9cbc7'); b.box(1.5, .1, .1, 0, y + .32, z + 1.8, '#c9cbc7'); b.box(.66, .16, .03, 0, y + .54, z - 1.77, '#3b3f42'); b.box(.4, .1, .03, 0, y + .5, z + 1.79, '#f3f1e8');
}

/** baut einen Wagen. art: Buchstabe aus ART, stoffe aus stoffe(), tafelMat aus tafel() */
export function wagen(art, o, stoffe, tafelMat) {
  const w = { art, len: 13, o: new THREE.Group(), boden: [], huerden: [], dinge: o.dinge ?? [], sch: [], stoffe, opt: o }, b = new Bau(); ART[art](b, w, o);
  w.o.add(b.netz('tlc'.includes(art) ? stoffe.blech : stoffe.matt)); const s = schilder(w.sch, tafelMat); if (s) w.o.add(s); delete w.sch; w.o.name = 'wagen:' + art; return w;
}
/** Boden an (s,u) bei Fußhöhe y: höchste Fläche, die mit einer Stufe erreichbar ist. out: {y, k, f} */
export function boden(w, s, u, y, stufe, out) { out.y = -1e9; out.f = null; for (const f of w.boden) { if (s < f.a || s > f.b || u < f.l || u > f.r) continue; const h = f.f ? f.f(s, u) : f.y; if (h == null || h > y + Math.max(stufe, f.stufe ?? 0) || h <= out.y) continue; out.y = h; out.f = f; } return out; }
