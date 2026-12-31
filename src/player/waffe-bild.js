// Die Waffe, wie man sie sieht und hört (Pistole hier, gekaufte in waffen-modelle.js, Kennwerte in waffen-arten.js): Modell mit laufendem Schlitten, Holster an der Hüfte, Haltung, Mündungsfeuer, Leuchtspur, Hülsen, Einschüsse, Fadenkreuz und Magazinanzeige. Wer schießen darf und was getroffen wird, entscheidet waffe.js.
//   zeigen(an)                       ziehen oder wegstecken (das Holster bleibt an der Hüfte)
//   update(dt, { an, zielt, laedt, richtung, fahrt })  jedes Bild, auch weggesteckt; richtung = Welt, normiert; fahrt = eine Hand bleibt am Lenker
//   schuss(von, nach)                Feuer, Spur, Hülse, Rückstoß, Knall. Beginnt im nächsten Bild an der echten Mündung (die Figur hebt den Arm erst noch)
//   waehle(art)                      andere Waffe in die Hand (Eintrag aus waffen-arten.js); die Pistole bleibt solange im Holster
//   spur(nach)                       nur eine Leuchtspur mehr (Schrot)
//   fernrohr(an)                     Waffe aus dem Bild, solange man durchs Zielfernrohr schaut
//   muendung(out)                    Mündung in der Welt
//   einschlag(punkt, normale, stoff, an)  Loch und Splitter; an = Object3D: das Loch fährt mit. stoff 'stoff' (Kleidung): nur Fussel, kein Loch
//   fadenkreuz({ sichtbar, zielt, streuung (Radiant, halber Kegel), treffer })
// Klänge spielt dieses Modul selbst (audio/fx.js: pistole, pistole_laden, pistole_raus, pistole_weg, huelse, einschlag_*).
// Alles liegt fest bereit: ein Zeichenaufruf für alle Teilchen, einer für alle Löcher, einer für alle Hülsen. Keine Lichter. Die Programme übersetzt ctx.programme.vorrat vor dem ersten Schuss.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { pistole, HOLSTER } from '../life/people-anim.js';
import { geometry as autoform } from '../vehicles/car-models.js';
import { ARTEN } from './waffen-arten.js';
import { baue } from './waffen-modelle.js';
import { umriss } from './waffen-anzeige.js';
import './waffe.css';

const { PI, sin, cos, min, max, abs, hypot, random } = Math, TAU = PI * 2, V = THREE.Vector3, rr = (a, b) => a + random() * (b - a), clamp = (v, a, b) => v < a ? a : v > b ? b : v, ss = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const GROSS = 1.14, LAUF = [0, .0565, -.187], AUSWURF = [.015, .066, -.075], NT = 260, NL = 120, NH = 24, BLEIBT = 60;
const _a = new V(), _b = new V(), _c = new V(), _d = new V(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _n = new THREE.Matrix4(), _e = new THREE.Euler(), _f = new THREE.Color(), VORN = new V(0, 0, 1), EINS = new V(1, 1, 1);

// ---------- Modell ----------
// Maße in mm: v nach vorn (zur Mündung), h nach oben, b Breite. Ursprung = Mitte der Griffschalen, wo die Faust sitzt.
export const FARBE = { stahl: ['#343538', .29], kante: ['#66645f', .27], rahmen: ['#3b3a37', .52], dunkel: ['#0b0c0e', .8], blank: ['#aab2ba', .2], nuss: ['#6b3a1c', .58], nussHell: ['#87502a', .5], messing: ['#d9a441', .22], tinte: ['#221a12', .6], punkt: ['#f4efe0', .5], rot: ['#d8442e', .45], leder: ['#54331d', .62], lederHell: ['#7a4e2c', .55], naht: ['#d8bd8a', .8] };
const KIPP = new THREE.Matrix4().makeBasis(new V(0, 0, -1), new V(0, 1, 0), new V(1, 0, 0)); // Profil (v, h) steht hochkant in Laufrichtung
/** Eckpunktfarbe, Alpha = Rauheit */
const faerbe = (g, [f, r]) => { if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); const n = g.attributes.position.count, c = new Float32Array(n * 4); _f.set(f); for (let i = 0; i < n; i++) c.set([_f.r, _f.g, _f.b, r], i * 4); g.setAttribute('color', new THREE.BufferAttribute(c, 4)); return g; };
const form = (p) => new THREE.Shape(p.map(([v, h]) => new THREE.Vector2(v, h)));
export const profil = (p, b, f, { fase = 1.2, loch, x = 0 } = {}) => { const s = form(p); if (loch) s.holes.push(form(loch)); return faerbe(new THREE.ExtrudeGeometry(s, { depth: b - 2 * fase, bevelThickness: fase, bevelSize: fase, bevelOffset: -fase, bevelSegments: 1, curveSegments: 4 }).translate(0, 0, fase - b / 2).applyMatrix4(KIPP).translate(x, 0, 0), f); };
export const klotz = (v, h, x, lv, lh, lx, f, kipp = 0) => faerbe(new THREE.BoxGeometry(lx, lh, lv).rotateX(kipp).translate(x, h, -v), f);
export const rolle = (v, h, x, r, l, f, n = 14, achse = 'v') => { const g = new THREE.CylinderGeometry(r, r, l, n); if (achse === 'v') g.rotateX(PI / 2); else if (achse === 'x') g.rotateZ(PI / 2); return faerbe(g.translate(x, h, -v), f); };
export const fertig = (l) => { const g = mergeGeometries(l); g.scale(.001, .001, .001); g.computeBoundingSphere(); return g; };

function rahmen() {
  const F = FARBE, l = [
    profil([[-36, 42], [-22, 33], [-27, 8], [-43, -57], [-41, -63], [3, -63], [7, -59], [22, -4], [30, 20], [33, 29], [84, 29], [90, 31], [160, 32], [164, 36], [164, 45], [-27, 45], [-35, 44]], 25, F.rahmen, { fase: 2 }),
    profil([[28, 31], [29, 6], [35, 1.5], [73, 1.5], [84, 9], [90, 32]], 11, F.rahmen, { fase: 1.6, loch: [[35, 28], [35, 11], [39, 7], [70, 7], [78, 12.5], [82, 28]] }), // Abzugsbügel
    profil([[58, 30], [54, 20], [51.5, 9], [55, 9], [60, 18], [65, 30]], 6, F.stahl, { fase: .8 }), // Abzug
    profil([[-30, 44], [-36, 52], [-35, 60], [-29, 61], [-24, 52], [-22, 44]], 8, F.stahl, { fase: 1 }), // Hahn
    rolle(168, 50.5, 0, 3.2, 8, F.kante, 10), klotz(46, 40, -13.4, 34, 5, 2.4, F.stahl), klotz(33, 41.5, -14.2, 9, 7, 2.6, F.kante), rolle(28, 14, -13.4, 4.2, 3, F.stahl, 12, 'x'), klotz(-13, 40, -13.6, 14, 5, 2.6, F.stahl, .3), rolle(82, 38, 0, 2.4, 26, F.kante, 10, 'x'), rolle(4, 38, 0, 2, 26, F.kante, 10, 'x'),
  ];
  for (const v of [104, 118, 132, 146]) l.push(klotz(v, 31.4, 0, 5, 3.4, 25.4, F.dunkel)); // Schiene vorn unten
  for (let i = 0; i < 5; i++) l.push(klotz(29.5 - i * 5.6, 13 - i * 15, 0, 3, 2.4, 19, F.stahl, -.27)); // Griffrillen vorn
  for (const s of [1, -1]) {
    const x = s * 13.9; l.push(profil([[-19, 27], [-24, 6], [-38, -52], [-35, -56], [0, -56], [3, -52], [17, -2], [23, 16], [22, 25], [18, 29], [-15, 30]], 4.6, F.nuss, { fase: 1.6, x }));
    for (let r = 0; r < 11; r++) for (let c = 0; c < 6; c++) { const h = -48 + r * 5.4, v = -31 + c * 5.4 + (h + 48) * .262 + (r & 1 ? 2.7 : 0); if (hypot(v - 2.5, h - 11) < 11.5 || c === 5 && r & 1) continue; const g = new THREE.ConeGeometry(2.5, 1.7, 4, 1, true).rotateZ(-s * PI / 2); l.push(faerbe(g.translate(x + s * 2.9, h, -v), F.nussHell)); } // Fischhaut
    l.push(rolle(2.5, 11, x + s * 2.2, 8.4, 2, F.messing, 24, 'x'), rolle(2.5, 11, x + s * 3, 7.1, .9, F.tinte, 24, 'x'), rolle(-25, -44, x + s * 2.3, 2.6, 1.6, F.blank, 10, 'x'));
    // Plakette: eine fliegende Schwalbe
    l.push(profil([[7.6, 14.6], [5.6, 14], [3.6, 12.6], [.6, 16.6], [-3.6, 17.2], [-.2, 13.6], [.4, 11.4], [-2, 9.4], [-4, 5.4], [-1.4, 7.2], [.4, 4.8], [1.6, 8.8], [4.4, 10.2], [6, 12.6]], .9, F.messing, { fase: .2, x: x + s * 3.7 }));
  }
  return fertig(l);
}
function schlitten() {
  const F = FARBE, l = [profil([[-25, 45.5], [-25, 63], [-21, 70], [161, 70], [167, 65], [167, 45.5]], 27, F.stahl, { fase: 2.6 }), klotz(70, 70.2, 0, 178, .8, 11, F.dunkel), // matte Bahn oben
    klotz(76, 65, 7.4, 31, 11.4, 13.4, F.blank), klotz(76, 66.4, 7.8, 32.5, 1, 13.6, F.dunkel), klotz(58.6, 60.5, 13.4, 5, 4, 1.6, F.kante), // Auswurffenster
    rolle(168.5, 56.5, 0, 7.2, 8, F.blank, 20), rolle(172.7, 56.5, 0, 4.7, .5, F.dunkel, 16),
    klotz(156, 73, 0, 9, 6, 3.6, F.stahl), rolle(151.3, 74, 0, 1.5, .6, F.rot, 10), klotz(-14, 73, 7.6, 9, 6.4, 8, F.stahl), klotz(-14, 73, -7.6, 9, 6.4, 8, F.stahl), klotz(-14, 71, 0, 9, 2.4, 23, F.stahl), rolle(-18.7, 74, 7, 1.5, .6, F.punkt, 10), rolle(-18.7, 74, -7, 1.5, .6, F.punkt, 10)];
  for (const s of [1, -1]) { for (let i = 0; i < 7; i++) l.push(klotz(-18 + i * 4.6, 57.5, s * 13.4, 2.2, 17, 1.6, F.kante, .16)); for (let i = 0; i < 4; i++) l.push(klotz(134 + i * 4.6, 57.5, s * 13.4, 2.2, 15, 1.6, F.kante, .16)); l.push(klotz(76, 49, s * 13.5, 176, .9, .5, F.dunkel)); }
  return fertig(l);
}
const magazin = () => fertig([profil([[-37, -60], [2, -60], [22, 14], [-14, 14]], 16, FARBE.kante, { fase: 1 }), profil([[-45, -63], [6, -63], [4, -71], [-44, -71]], 26, FARBE.dunkel, { fase: 2 }), rolle(4, 17, 0, 4.4, 22, FARBE.messing, 10)]);
/** Holster in den Achsen der weggesteckten Pistole: Lauf nach unten, Griff nach hinten offen */
function holster() {
  const F = FARBE, um = [[34, 0], [44, -5], [82, -1], [98, 22], [168, 27], [178, 34], [178, 72], [168, 79], [40, 79], [26, 70], [22, 40]], l = [profil(um, 37, F.leder, { fase: 6 }), profil([[-30, 26], [-34, 34], [-34, 58], [-28, 66], [60, 66], [60, 26]], 5, F.leder, { fase: 1.5, x: -19 }), klotz(-20, 46, -15.6, 10, 44, 1.6, F.lederHell), klotz(30, 71, 0, 16, 17, 39, F.lederHell), rolle(30, 66, 20, 4.6, 3, F.messing, 16, 'x'), rolle(160, 53, 18.4, 3, 1.6, F.messing, 12, 'x')];
  const n = [[47, 3], [80, 7], [93, 29], [165, 34], [171, 40], [171, 67], [164, 72], [44, 72]]; for (let i = 0; i < n.length; i++) { const p = n[i], q = n[(i + 1) % n.length], L = hypot(q[0] - p[0], q[1] - p[1]), m = max(1, Math.round(L / 6)); if (i === n.length - 1) break; for (let k = 0; k < m; k++) { const t = (k + .5) / m, w = Math.atan2(q[1] - p[1], q[0] - p[0]); l.push(klotz(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, 18.5, 3.4, 1.1, .9, F.naht, w)); } }
  return fertig(l);
}
/** ein Material für Pistole, Holster und Hülsen: Rauheit steckt im Alpha der Eckpunktfarbe, Glattes ist Metall */
function stahl() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 }); m.name = 'pistole'; m.defines = { ...m.defines, BEWEGT: '' };
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vColor.a; diffuseColor.a = 1.;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = .45 * smoothstep( .5, .25, vColor.a );').replace('#include <opaque_fragment>', 'float rand = 1. - saturate( dot( normal, normalize( vViewPosition ) ) ); outgoingLight += reflectedLight.indirectDiffuse * rand * rand * 1.4 + .012 * reflectedLight.indirectDiffuse / max( diffuseColor.rgb, vec3( .02 ) );\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => 'pistole'; return m;
}

// ---------- Bilder ----------
const blatt = (b, h, malen) => { const c = document.createElement('canvas'); c.width = b; c.height = h; malen(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const WOLKE = 0, STRICH = 1, STERN = 2, ZUNGE = 3, SPLITTER = 4, FLOCKE = 5, FETZEN = 6;
/** Teilchen: 4 × 2 Felder zu 128 px */
const teilchenBild = () => blatt(512, 256, (g) => {
  const feld = (i, f) => { g.save(); g.translate(i % 4 * 128 + 64, (i >> 2) * 128 + 64); g.beginPath(); g.rect(-62, -62, 124, 124); g.clip(); f(); g.restore(); }, hof = (x, y, r, a, f = '255,255,255') => { const v = g.createRadialGradient(x, y, 0, x, y, r); v.addColorStop(0, `rgba(${f},${a})`); v.addColorStop(.45, `rgba(${f},${a * .55})`); v.addColorStop(1, `rgba(${f},0)`); g.fillStyle = v; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  feld(WOLKE, () => { hof(0, 0, 50, .5); for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 8 + i * 1.7; hof(cos(a) * r, sin(a) * r, 24 - i * .6, .3); } });
  feld(STRICH, () => { const v = g.createLinearGradient(-60, 0, 60, 0); v.addColorStop(0, 'rgba(255,255,255,0)'); v.addColorStop(.75, 'rgba(255,255,255,1)'); v.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = v; for (const [h, a] of [[60, .1], [36, .2], [18, .4], [9, 1]]) { g.globalAlpha = a; g.beginPath(); g.ellipse(0, 0, 60, h / 2, 0, 0, 7); g.fill(); } });
  feld(STERN, () => { hof(0, 0, 60, .5); g.fillStyle = 'rgba(255,255,255,.92)'; g.beginPath(); for (let i = 0; i < 22; i++) { const a = i / 22 * TAU, r = i & 1 ? 15 + (i * 7) % 5 : 30 + (i * 37) % 27; g.lineTo(cos(a) * r, sin(a) * r); } g.closePath(); g.shadowColor = '#fff'; g.shadowBlur = 9; g.fill(); hof(0, 0, 30, 1); });
  feld(ZUNGE, () => { g.shadowColor = '#fff'; g.shadowBlur = 8; g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.moveTo(-58, -5); g.quadraticCurveTo(-30, -26, -4, -15); g.lineTo(12, -21); g.lineTo(18, -8); g.lineTo(54, -2); g.lineTo(20, 7); g.lineTo(9, 19); g.lineTo(-6, 13); g.quadraticCurveTo(-32, 24, -58, 5); g.closePath(); g.fill(); hof(-24, 0, 30, 1); });
  feld(SPLITTER, () => { g.fillStyle = '#fff'; g.beginPath(); for (const [x, y] of [[-30, -12], [-4, -34], [28, -20], [34, 10], [6, 32], [-26, 20]]) g.lineTo(x, y); g.closePath(); g.fill(); g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); for (const [x, y] of [[34, 10], [6, 32], [-26, 20], [4, 4]]) g.lineTo(x, y); g.fill(); });
  feld(FLOCKE, () => { for (const [x, y, r] of [[0, 0, 34], [-20, 12, 22], [18, -14, 24], [16, 18, 20], [-14, -18, 20]]) hof(x, y, r, .95); });
  feld(FETZEN, () => { g.fillStyle = '#17120e'; g.beginPath(); for (const [x, y] of [[-42, -26], [34, -34], [42, 18], [20, 26], [8, 20], [-10, 32], [-38, 24]]) g.lineTo(x, y); g.closePath(); g.fill(); g.fillStyle = '#fff'; g.beginPath(); for (const [x, y] of [[-35, -20], [28, -27], [35, 14], [19, 19], [7, 13], [-12, 24], [-31, 18]]) g.lineTo(x, y); g.closePath(); g.fill(); g.fillStyle = 'rgba(20,14,10,.8)'; g.fillRect(-24, -12, 44, 7); g.fillRect(-22, 2, 30, 6); }); // Papierfetzen mit Schrift
});
/** Einschüsse: 4 × 2 Felder zu 256 px. 0, 1 Putz und Stein · 2 Blech · 3 Holz · 4 Straße · 5 Schnee · 6 Blech, zweite Fassung · 7 Scheibe */
const lochBild = () => blatt(1024, 512, (g) => {
  let k = 9; const r = () => (k = (k * 16807) % 2147483647) / 2147483647, feld = (i, f) => { g.save(); g.translate(i % 4 * 256 + 128, (i >> 2) * 256 + 128); f(); g.restore(); };
  const zack = (n, a, b, f, qx = 1) => { g.fillStyle = f; g.beginPath(); for (let i = 0; i < n; i++) { const w = i / n * TAU, q = a + r() * (b - a); g.lineTo(cos(w) * q * qx, sin(w) * q); } g.closePath(); g.fill(); }, hof = (R, l) => { const v = g.createRadialGradient(0, 0, 0, 0, 0, R); for (const [p, f] of l) v.addColorStop(p, f); g.fillStyle = v; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill(); }, riss = (n, a, b, f, w) => { g.strokeStyle = f; for (let i = 0; i < n; i++) { let t = (i + r() * .7) / n * TAU, q = a; g.lineWidth = w; g.beginPath(); g.moveTo(cos(t) * q, sin(t) * q); const e = a + (.4 + r() * .6) * (b - a); while (q < e) { q += 9; t += (r() - .5) * .3; g.lineTo(cos(t) * q, sin(t) * q); } g.stroke(); } };
  for (const i of [0, 1]) feld(i, () => { hof(118, [[0, 'rgba(70,58,46,.42)'], [.55, 'rgba(90,78,64,.2)'], [1, 'rgba(90,78,64,0)']]); riss(7, 50, 112, 'rgba(38,30,24,.6)', 2.4); zack(24, 54, 82, '#b3a68f'); g.save(); g.translate(2, 3); zack(22, 42, 66, '#d9cdb6'); g.restore(); zack(18, 26, 42, '#8d7f6c'); hof(34, [[0, '#0c0907'], [.6, '#15100c'], [.82, 'rgba(40,30,22,.85)'], [1, 'rgba(60,48,38,0)']]); });
  for (const i of [2, 6]) feld(i, () => { hof(112, [[0, 'rgba(20,20,22,.6)'], [.6, 'rgba(30,30,32,.22)'], [1, 'rgba(30,30,32,0)']]); zack(16, 58, 86, '#7b8187'); zack(16, 52, 74, '#d5dade'); hof(62, [[0, '#fbfdff'], [.72, '#eef2f5'], [.86, '#aab2b9'], [1, 'rgba(90,96,102,.0)']]); hof(43, [[0, '#050506'], [.75, '#08090a'], [.92, '#24282c'], [1, 'rgba(40,44,48,0)']]); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 46, .5, 2.4); g.stroke(); });
  feld(3, () => { hof(96, [[0, 'rgba(40,24,12,.55)'], [1, 'rgba(40,24,12,0)']]); for (let i = 0; i < 16; i++) { const s = i & 1 ? 1 : -1, x = (r() - .5) * 52, h = 40 + r() * 66; g.fillStyle = r() < .5 ? '#d9b27a' : '#b98a52'; g.beginPath(); g.moveTo(x - 6, 0); g.lineTo(x + 6, 0); g.lineTo(x + (r() - .5) * 9, s * h); g.closePath(); g.fill(); } hof(40, [[0, '#090503'], [.7, '#120a05'], [1, 'rgba(50,28,12,0)']]); });
  feld(4, () => { hof(116, [[0, 'rgba(190,184,172,.5)'], [.5, 'rgba(190,184,172,.24)'], [1, 'rgba(190,184,172,0)']]); riss(6, 40, 92, 'rgba(24,22,20,.5)', 2.4); zack(20, 40, 64, '#a9a398'); zack(16, 28, 44, '#6e6960'); hof(32, [[0, '#0b0a09'], [.65, '#171512'], [1, 'rgba(50,46,42,0)']]); });
  feld(7, () => { hof(60, [[0, 'rgba(235,246,250,.9)'], [.5, 'rgba(225,240,246,.5)'], [1, 'rgba(225,240,246,0)']]); riss(15, 14, 122, 'rgba(240,250,253,.95)', 2.6); riss(9, 14, 80, 'rgba(180,205,214,.9)', 1.6); g.strokeStyle = 'rgba(240,250,253,.75)'; g.lineWidth = 2; for (const R of [34, 58]) { g.beginPath(); for (let i = 0; i <= 13; i++) { const w = i / 13 * TAU, q = R * (.85 + .3 * ((i * 7) % 5) / 5); g.lineTo(cos(w) * q, sin(w) * q); } g.stroke(); } hof(17, [[0, '#0a0c0d'], [.7, '#14181a'], [1, 'rgba(200,220,228,.5)']]); });
  feld(5, () => { hof(110, [[0, 'rgba(112,114,118,.95)'], [.34, 'rgba(158,160,164,.8)'], [.56, 'rgba(255,255,255,.95)'], [.78, 'rgba(250,250,252,.5)'], [1, 'rgba(250,250,252,0)']]); zack(18, 22, 36, 'rgba(70,71,74,.92)'); });
});

// ---------- Teilchen: Staub, Funken, Feuer, Splitter und Leuchtspur in einem Zeichenaufruf ----------
class Teilchen {
  constructor() {
    const g = this.g = new THREE.InstancedBufferGeometry(), e = new THREE.PlaneGeometry(1, 1); g.index = e.index; g.setAttribute('position', e.attributes.position); g.setAttribute('normal', e.attributes.normal); g.boundingSphere = new THREE.Sphere(new V(), 1e6); g.instanceCount = 0;
    for (const n of ['iP', 'iA', 'iC', 'iT']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(NT * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); }
    const bild = { value: teilchenBild() }, m = this.m = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }); m.name = 'pistole:teilchen'; m.defines = { ...m.defines, BEWEGT: '', TROCKEN: '' }; this.bild = bild.value;
    m.onBeforeCompile = (s) => {
      s.uniforms.bild = bild; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iP; attribute vec4 iA; attribute vec4 iC; attribute vec4 iT; varying vec2 vU; varying vec4 vC; varying float vG;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3( 0., 1., 0. );').replace('#include <begin_vertex>', 'vec3 transformed = iP.xyz;')
        .replace('#include <project_vertex>', `vec4 mvPosition = viewMatrix * vec4( iP.xyz, 1. ); vec3 ax = ( viewMatrix * vec4( iA.xyz, 0. ) ).xyz; float dick = max( iP.w, - mvPosition.z * .0016 );
        if ( dot( ax, ax ) > 1e-8 ) mvPosition.xyz += ax * position.x + normalize( cross( ax, mvPosition.xyz ) ) * position.y * dick; else { float a = cos( iT.y ), b = sin( iT.y ); mvPosition.xy += mat2( a, b, - b, a ) * position.xy * iP.w; }
        gl_Position = projectionMatrix * mvPosition; vU = vec2( ( mod( iT.x, 4. ) + position.x * .97 + .5 ) * .25, 1. - ( floor( iT.x / 4. ) + .5 - position.y * .97 ) * .5 ); vC = iC; vG = iT.z;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D bild; varying vec2 vU; varying vec4 vC; varying float vG;').replace('#include <map_fragment>', 'vec4 tb = texture2D( bild, vU ); diffuseColor = vec4( min( vC.rgb, vec3( 1. ) ) * tb.rgb, tb.a * vC.a ); if ( diffuseColor.a < .004 ) discard;')
        .replace('#include <opaque_fragment>', 'gl_FragColor = vec4( mix( outgoingLight, vC.rgb * tb.rgb * mix( vec3( .34, .13, .05 ), vec3( 1. ), smoothstep( .35, 1., tb.a ) ), vG ), diffuseColor.a );').replace('#include <premultiplied_alpha_fragment>', 'gl_FragColor = vec4( gl_FragColor.rgb * gl_FragColor.a, gl_FragColor.a * ( 1. - vG ) );');
    }; m.customProgramCacheKey = () => 'pistole:teilchen';
    const o = this.netz = new THREE.Mesh(g, m); o.name = 'pistole:teilchen'; o.frustumCulled = false; o.castShadow = o.receiveShadow = false; o.renderOrder = 6; o.raycast = () => {}; o.visible = false; this.l = Array.from({ length: NT }, () => ({ t: 0 })); this.i = 0; this.lebt = false;
  }
  /** x, y, z, vx, vy, vz, t Leben, gr Größe, w Wachstum, g Schwerkraft, zug Bremse, f [r, g, b], a Deckung, bild, glut 0..1, zieh Sekunden Weg als Strichlänge, dreh, boden Höhe */
  neu(o) { const p = this.l[this.i]; this.i = (this.i + 1) % NT; Object.assign(p, { vx: 0, vy: 0, vz: 0, w: 0, g: 0, zug: 0, a: 1, bild: WOLKE, glut: 0, zieh: 0, dreh: random() * TAU, vd: 0, boden: -1e9, ax: 0, ay: 0, az: 0, frisch: true, folgt: 0 }, o); p.t0 = p.t; this.lebt = true; return p; }
  schritt(dt) {
    if (!this.lebt) return; let n = 0; const luft = this.l;
    for (const p of luft) if (p.t > 0) { if (p.frisch) { p.frisch = false; n++; continue; } p.t -= dt; if (p.t <= 0) continue; n++; const b = Math.exp(-p.zug * dt); p.vx *= b; p.vy = p.vy * b - p.g * dt; p.vz *= b; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.dreh += p.vd * dt; p.gr += p.w * dt; if (p.y < p.boden) { p.y = p.boden; p.vy = abs(p.vy) * .35; p.vx *= .5; p.vz *= .5; p.vd *= .4; } }
    this.lebt = n > 0; this.netz.visible = this.lebt; this.neuMalen = true;
  }
  malen() {
    if (!this.neuMalen) return; this.neuMalen = false; const A = this.g.attributes, P = A.iP.array, X = A.iA.array, C = A.iC.array, T = A.iT.array; let k = 0;
    for (const p of this.l) if (p.t > 0) { const q = p.t / p.t0, z = p.zieh, al = p.a * (p.glut > .5 ? min(1, q * 2.2) : min(1, (1 - q) * 14 + .35) * q ** .8); P[k] = p.x; P[k + 1] = p.y; P[k + 2] = p.z; P[k + 3] = p.gr; X[k] = z ? p.vx * z : p.ax; X[k + 1] = z ? p.vy * z : p.ay; X[k + 2] = z ? p.vz * z : p.az; C[k] = p.f[0]; C[k + 1] = p.f[1]; C[k + 2] = p.f[2]; C[k + 3] = al; T[k] = p.bild; T[k + 1] = p.dreh; T[k + 2] = p.glut; k += 4; }
    this.g.instanceCount = k / 4; for (const n of ['iP', 'iA', 'iC', 'iT']) { const a = A[n]; a.clearUpdateRanges(); a.addUpdateRange(0, max(4, k)); a.needsUpdate = true; }
  }
}
const lin = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }, FEUER = [9, 5.2, 1.7], GLUT = [8, 4.4, 1.3], STAUB = { mauer: lin('#d8cbb4'), boden: lin('#a49c8f'), holz: lin('#b99b74'), metall: lin('#8f959b'), schnee: lin('#f4f8ff'), stoff: lin('#c9c6c0'), rauch: lin('#c6c8cc') }, BROCKEN = { mauer: lin('#a08d74'), boden: lin('#6f6a62'), holz: lin('#c08f56'), schnee: lin('#f6faff') };
const LOCH = { mauer: [[0, 1], .19], metall: [[2, 6], .085], holz: [[3], .15], boden: [[4], .17], glas: [[7], .26], schnee: [[5], .22] };

export class WaffenBild {
  constructor(ctx) {
    this.ctx = ctx; this.an = false; this.s = { z: 0, hoch: 0, yaw: 0, pitch: 0, steh: 1, rueck: 0, laden: null, fahrt: false, ph: 0, lauf: 0 }; this.seit = 9; this.laedt = false; this.offen = []; this.streu = 0;
    const w = this.wurzel = new THREE.Group(); w.name = 'pistole:effekte'; ctx.scene.add(w); this.teile = new Teilchen(); w.add(this.teile.netz);
    // Pistole und Holster
    const m = this.mat = stahl(), netz = (g, n) => { const o = new THREE.Mesh(g, m); o.name = 'pistole:' + n; o.castShadow = o.receiveShadow = true; o.raycast = () => {}; return o; }; this.gun = new THREE.Group(); this.gun.name = 'pistole'; this.gun.scale.setScalar(GROSS); this.schlitten = netz(schlitten(), 'schlitten'); this.magazin = netz(magazin(), 'magazin'); this.gun.add(netz(rahmen(), 'rahmen'), this.schlitten, this.magazin); this.netz = netz; this.A = ARTEN.pistole; this.modelle = { pistole: this.M = { gun: this.gun, schlitten: this.schlitten, magazin: this.magazin, lauf: LAUF, auswurf: AUSWURF, hub: .036 } };
    this.holster = new THREE.Group(); this.holster.name = 'pistole:holster'; this.holster.matrixAutoUpdate = false; const h = netz(holster(), 'leder'); h.scale.setScalar(GROSS); this.holster.add(h, this.gun);
    // Einschusslöcher
    const e = new THREE.PlaneGeometry(1, 1), lo = this.loecher = new THREE.InstancedMesh(e, this._lochStoff(), NL); lo.name = 'pistole:loecher'; lo.frustumCulled = false; lo.castShadow = false; lo.receiveShadow = true; lo.renderOrder = 2; lo.raycast = () => {}; lo.count = 0; lo.visible = false; this.iD = new THREE.InstancedBufferAttribute(new Float32Array(NL * 3), 3); this.iD.setUsage(THREE.DynamicDrawUsage); e.setAttribute('iD', this.iD); lo.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.L = Array.from({ length: NL }, () => ({ t: -1, m: new THREE.Matrix4(), an: null })); this.li = 0; w.add(lo);
    // Hülsen
    const hg = mergeGeometries([faerbe(new THREE.CylinderGeometry(.0052, .0052, .02, 10), FARBE.messing), faerbe(new THREE.CylinderGeometry(.0058, .0058, .002, 10).translate(0, -.0105, 0), FARBE.messing), faerbe(new THREE.CylinderGeometry(.0042, .0042, .001, 8).translate(0, .0101, 0), FARBE.dunkel)]);
    const hu = this.huelsen = new THREE.InstancedMesh(hg, m, NH); hu.name = 'pistole:huelsen'; hu.frustumCulled = false; hu.castShadow = false; hu.receiveShadow = true; hu.raycast = () => {}; hu.visible = false; hu.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.H = Array.from({ length: NH }, () => ({ t: 0, p: new V(), v: new V(), q: new THREE.Quaternion(), w: new V() })); for (let i = 0; i < NH; i++) hu.setMatrixAt(i, _m.makeScale(0, 0, 0)); this.hi = 0; w.add(hu);
    // Kurz vor dem Zeichnen steht die Figur endgültig: Dann erst Feuer an die Mündung, Löcher an die Autos
    const ich = this, auf = w.updateMatrixWorld; w.updateMatrixWorld = function (f) { ich._letzte(); auf.call(this, f); };
    this._anzeige(); if (ctx.player?.person) this._anziehen(ctx.player.person); ctx.programme?.vorrat?.(w); ctx.programme?.vorrat?.(this.gun); ctx.audio?.preload?.(['pistole', 'pistole_laden', 'pistole_raus', 'huelse']);
  }
  _lochStoff() {
    const bild = { value: this.lochTex = lochBild() }, m = this.lochMat = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -12 }); m.name = 'pistole:loecher'; m.defines = { ...m.defines, BEWEGT: '', TROCKEN: '' };
    m.onBeforeCompile = (s) => { s.uniforms.bild = bild; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 iD; varying vec3 vU;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvU = vec3( ( mod( iD.x, 4. ) + position.x * .98 + .5 ) * .25, 1. - ( floor( iD.x / 4. ) + .5 - position.y * .98 ) * .5, iD.y );').replace('#include <project_vertex>', '#include <project_vertex>\nfloat weg = length( mvPosition.xyz ); mvPosition.xyz *= 1. - iD.z * clamp( weg * .12, .4, 2. ) / max( weg, .5 ); gl_Position = projectionMatrix * mvPosition;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D bild; varying vec3 vU;').replace('#include <map_fragment>', 'vec4 tb = texture2D( bild, vU.xy ); diffuseColor = vec4( tb.rgb, tb.a * vU.z ); if ( diffuseColor.a < .01 ) discard;'); };
    m.customProgramCacheKey = () => 'pistole:loecher'; return m;
  }

  // --- Figur ---
  /** an die (neue) Figur hängen: Holster an die Hüfte, Haltung als letzte Schicht in Rig.solve */
  _anziehen(P) {
    if (this.person?.body) this.person.body.zusatz = null; this.person = P; P.in.add(this.holster); const s = this.s, h = this.holster;
    P.body.zusatz = (R) => { if (s.z > 0) pistole(R, s); if (R.dirty) R._chain(); const q = R.mq, p = R.mp; _q.set(q[0], q[1], q[2], q[3]); _a.set(HOLSTER[0], HOLSTER[1] - .92, HOLSTER[2]).applyQuaternion(_q); _a.x += p[0]; _a.y += p[1]; _a.z += p[2]; h.matrix.compose(_a, _q.multiply(_qH), EINS); h.matrixWorldNeedsUpdate = true; };
    this._wohin(true);
  }
  /** Pistole in die Hand, ins Holster oder (Ich-Ansicht) vor die Kamera */
  _wohin(neu) { const c = this.ctx, ich = this.an && this.s.z > .42 && !!c.player?.camHidden && c.player.visible, wo = ich ? c.camera : this.s.z > .42 ? this.person.hand('right') : this.A.id === 'pistole' ? this.holster : null /* wo die lange Flinte steckt? Frag nicht */; this.gun.visible = !(ich && this.rohr); if (this.gun.parent === wo && !neu) return; if (wo) wo.add(this.gun); else this.gun.removeFromParent(); this.ich = ich; this.gun.rotation.set(0, 0, 0); this.gun.position.set(0, 0, 0); }

  waehle(art) {
    if (art.id === this.A.id) return; const M = this.modelle[art.id] ??= this._modell(art.id); if (!M) return; const alt = this.gun; if (this.A.id === 'pistole') { this.holster.add(alt); alt.position.set(0, 0, 0); alt.rotation.set(0, 0, 0); alt.visible = true; this.schlitten.position.z = 0; this.magazin.visible = true; this.magazin.position.set(0, 0, 0); } else alt.removeFromParent();
    this.A = art; this.M = M; this.gun = M.gun; this.schlitten = M.schlitten; this.magazin = M.magazin; const s = this.s; s.vor = art.stuetz[0]; s.nah = art.stuetz[1]; s.tief = art.stuetz[2] ?? 0; s.laden = null; this.laedt = this.leer = this.rohr = false; if (this.an) { s.z = min(s.z, .5); s.hoch *= .3; } this.seit = 9; this._wohin(true); this._magBau(art);
  }
  _modell(id) { const b = baue(id); if (!b) return null; const g = new THREE.Group(), leer = () => new THREE.Object3D(); g.name = 'waffe:' + id; g.scale.setScalar(GROSS); const schlitten = b.zug ? this.netz(b.zug, 'zug') : leer(), magazin = b.mag ? this.netz(b.mag, 'mag') : leer(); g.add(this.netz(b.fest, id), schlitten, magazin); return { gun: g, schlitten, magazin, lauf: b.lauf, auswurf: b.auswurf, hub: b.hub }; }
  fernrohr(an) { this.rohr = !!an; }

  zeigen(an) { an = !!an; if (an === this.an) return; this.an = an; const p = this.ctx.player; this.ctx.audio?.play?.(an ? 'pistole_raus' : 'pistole_weg', { vol: .8, pos: p?.pos }); if (!an) { this.laedt = false; this.s.laden = null; } }
  update(dt, { an = false, zielt = false, laedt = false, richtung = null, fahrt = false } = {}) {
    const { ctx, s } = this, p = ctx.player, P = p?.person; if (!P) return; if (P !== this.person) this._anziehen(P); if (an !== this.an) this.zeigen(an); if (!(dt > 0)) return; this.seit += dt;
    if (an || s.z > 0) {
      const k = (r) => 1 - Math.exp(-dt * r); s.z = clamp(s.z + dt * (an ? 1 / .36 : -1 / .42), 0, 1); if (!an && (p.climb || p.tumble || p.mode !== 'foot' && !p.vehicle)) s.z = 0; // fällt, klettert, schwimmt: sofort weg
      if (laedt && !this.laedt) { s.laden = 0; ctx.audio?.play?.(this.A.ladeklang, { vol: .9, pos: p.pos }); } this.laedt = !!laedt; if (s.laden != null) { s.laden += dt / this.A.laden; if (s.laden >= 1 || !laedt && s.laden > .9) s.laden = null; }
      const hoch = an && s.laden == null && (zielt || this.seit < (fahrt ? 1.7 : 1.1)) ? 1 : 0; s.hoch += (hoch - s.hoch) * k(hoch ? 17 : 8); s.rueck *= Math.exp(-dt * 13); s.fahrt = !!fahrt;
      if (richtung) { _a.copy(richtung).applyQuaternion(_q.copy(P.object3d.quaternion).invert()); const y = Math.atan2(-_a.x, -_a.z), d = y - s.yaw; s.yaw += (d - TAU * Math.round(d / TAU)) * k(26); s.yaw -= TAU * Math.round(s.yaw / TAU); s.pitch += (Math.asin(clamp(_a.y, -1, 1)) - s.pitch) * k(26); }
      const v = abs(P.auto ?? P.v); s.steh = 1 - ss(.1, .7, v); s.lauf = ss(.6, 3.6, v); s.ph = P.ph; this._wohin();
      if (this.ich) { const g = this.gun, z = this.zoom = (this.zoom ?? 0) + ((zielt ? 1 : 0) - (this.zoom ?? 0)) * k(14), t = s.laden == null ? 0 : ss(0, .14, s.laden) * (1 - ss(.86, 1, s.laden)); g.position.set(.12 - .105 * z * (s.tief ? .3 : 1), -.155 + z * .035 - (s.tief ?? 0) * .3 - (1 - s.z) * .3 - t * .05 + (this.A.ich?.[0] ?? 0), -.37 + (this.A.ich?.[1] ?? 0) + z * .05 + s.rueck * .03); g.rotation.set(s.rueck * .16 + t * .5, t * .3, -t * .35); }
      // Schlitten: läuft beim Schuss zurück und wieder vor, bleibt nach dem letzten Schuss offen
      const u = this.seit, L = s.laden; const langsam = this.A.nachklang ? this.A.nachklang[1] : 0, hu = u - langsam; this.schlitten.position.z = this.M.hub * (langsam && L == null ? ss(0, .12, hu) * (1 - ss(.2, .34, hu)) /* Vorderschaft, Riegel: von Hand, nach dem Schuss */ : L != null && this.leer ? 1 - ss(.8, .84, L) : L != null ? ss(.74, .8, L) * (1 - ss(.82, .86, L)) : u < .022 ? 1 : 1 - ss(.022, .085, u)); if (L == null) this.leer = false;
      const M = this.magazin, f = L == null ? 0 : L < .3 ? ((max(.09, L) - .09) / .14) ** 2 * .2 : L < .5 ? 9 : .12 * (1 - ss(.5, .61, L)); M.visible = f < .3; M.position.set(0, f > .3 ? 0 : -f * .966, f > .3 ? 0 : f * .26);
    }
    this.teile.schritt(dt); if (this.hLebt) this._huelsen(dt); if (this.lLebt) this._altern(dt); this._anzeigeBild(dt);
  }

  muendung(out = new V()) { const g = this.gun; g.updateWorldMatrix(true, false); return out.set(...this.M.lauf).applyMatrix4(g.matrixWorld); }
  schuss(von, nach) {
    const s = this.s; if (s.z < 1) { s.z = 1; this._wohin(); } s.hoch = 1; s.rueck = min(1.25, s.rueck + (this.A.feuer?.tritt ?? 1)); this.seit = 0; if (!s.laden) this.leer = (this.ctx.waffe?.magazin ?? 9) <= 0; this.offen.push({ nach: nach ? nach.clone() : null });
    if (this.A.klang) this.ctx.audio?.play?.(this.A.klang, { pos: this.ctx.player.pos, vol: 1 });
  }
  spur(nach) { this.offen.push({ nach: nach.clone(), nur: true }); }
  /** letzte Handgriffe vor dem Zeichnen, die Haltung dieses Bildes steht */
  _letzte() {
    if (this.offen.length) { const g = this.gun; g.updateWorldMatrix(true, false); for (const o of this.offen.splice(0)) this._feuer(o.nach, o.nur); this.teile.neuMalen = true; /* das Feuer steht im selben Bild wie der Rückstoß */ }
    if (this.lLebt) this._mitfahren(); this.teile.malen();
  }
  _feuer(nach, nur) {
    const T = this.teile, M = this.gun.matrixWorld, F = this.A.feuer, wucht = F.gr, a = _a.set(...this.M.lauf).applyMatrix4(M), d = _b.set(0, 0, -1).transformDirection(M), v = this.ctx.player.vehicle?.velocity ?? this.ctx.player.vel, mx = v?.x ?? 0, mz = v?.z ?? 0, ich = (this.ich ? .55 : 1) * (wucht || 1); T.netz.visible = true;
    if (wucht && !nur) { T.neu({ x: a.x + d.x * .05, y: a.y + d.y * .05, z: a.z + d.z * .05, t: .042, gr: rr(.25, .34) * ich, bild: STERN, glut: 1, f: FEUER, a: .95 }); const l = rr(.3, .42) * ich;
      T.neu({ x: a.x + d.x * l * .46, y: a.y + d.y * l * .46, z: a.z + d.z * l * .46, t: .036, gr: rr(.13, .17) * ich, ax: d.x * l, ay: d.y * l, az: d.z * l, bild: ZUNGE, glut: 1, f: FEUER, a: 1 });
      for (let i = 0; i < 4 * wucht; i++) T.neu({ x: a.x, y: a.y, z: a.z, vx: d.x * rr(5, 10) + rr(-1.4, 1.4), vy: d.y * 7 + rr(-.8, 1.6), vz: d.z * rr(5, 10) + rr(-1.4, 1.4), t: rr(.05, .11), gr: .006, zieh: .02, g: 6, bild: STRICH, glut: 1, f: GLUT }); }
    if (this.A.art !== 'senf' && F.rauch !== false && !nur) for (let i = 0; i < (wucht > 1 || !wucht ? 5 : 3); i++) T.neu({ x: a.x + d.x * .06 * i, y: a.y + d.y * .06 * i, z: a.z + d.z * .06 * i, vx: mx + d.x * rr(.6, 1.5) + rr(-.15, .15), vy: rr(.15, .5), vz: mz + d.z * rr(.6, 1.5) + rr(-.15, .15), zug: 3, t: rr(.35, .75), gr: .05 * ich, w: .3, a: .2, f: STAUB.rauch, vd: rr(-1, 1) });
    // Leuchtspur: ein Strich, der hinausfliegt
    if (nach && F.spur) { const r = _c.copy(nach).sub(a), w = r.length(); if (w > 2.5) { r.divideScalar(w); const l = min(9, w * .45), sp = 300, x0 = .4 + l / 2; T.neu({ x: a.x + r.x * x0, y: a.y + r.y * x0, z: a.z + r.z * x0, vx: r.x * sp, vy: r.y * sp, vz: r.z * sp, t: max(.012, (w - l) / sp), gr: .013, ax: r.x * l, ay: r.y * l, az: r.z * l, bild: STRICH, glut: 1, f: [6, 4.2, 1.9], a: .75 }); } }
    if (nur || !F.huelse) return; // Hülse nach rechts oben
    const h = this.H[this.hi]; this.hi = (this.hi + 1) % NH; const re = _c.set(1, 0, 0).transformDirection(M), o = _d.set(0, 1, 0).transformDirection(M); h.p.set(...this.M.auswurf).applyMatrix4(M); h.v.set(mx, 0, mz).addScaledVector(re, rr(1.5, 2.3)).addScaledVector(o, rr(1.5, 2.2)).addScaledVector(d, -rr(.2, .7)); h.q.setFromRotationMatrix(M); h.w.set(rr(-26, 26), rr(-18, 18), rr(-26, 26)); h.t = 18; h.klang = h.liegt = false; const W = this.ctx.world, gr = this.ctx.player.vehicle ? W.ground(h.p.x, h.p.z, h.p.y, .3) : this.ctx.player.ground(h.p.x + re.x * .7, h.p.z + re.z * .7, h.p.y - .4); h.b = gr.y + .007; this.hLebt = true;
  }
  _huelsen(dt) {
    let n = 0; const N = this.huelsen; for (let i = 0; i < NH; i++) { const h = this.H[i]; if (h.t <= 0) continue; h.t -= dt; n++; const k = h.t > 0 ? min(1, h.t) * 1.35 : 0; if (h.liegt && k >= 1.35) continue;
      if (!h.liegt) { h.v.y -= 9.8 * dt; h.p.addScaledVector(h.v, dt); const w = h.w.length(); if (w > .01) h.q.premultiply(_q.setFromAxisAngle(_a.copy(h.w).divideScalar(w), w * dt)); if (h.p.y < h.b) { h.p.y = h.b; if (!h.klang) { h.klang = true; if (!this.ctx.edition?.winter) this.ctx.audio?.play?.('huelse', { pos: h.p, vol: .9 }); } if (h.v.y < -.5) { h.v.y *= -.36; h.v.x *= .6; h.v.z *= .6; h.w.multiplyScalar(.6); } else { h.liegt = true; h.v.set(0, 0, 0); _e.set(PI / 2, rr(0, TAU), 0, 'YXZ'); h.q.setFromEuler(_e); } } }
      N.setMatrixAt(i, _m.compose(h.p, h.q, _b.setScalar(k))); N.instanceMatrix.needsUpdate = true; } this.hLebt = n > 0; N.visible = this.hLebt;
  }

  // --- Einschläge ---
  /** Punkt und Richtung vom gerechneten Kasten auf das echte Blech holen (Autos zeichnet car-models.js als Menge, darum über ihre Form). -> 'metall' | 'glas' | null = dort ist nichts, nur Funken */
  _blech(an, p, n) {
    const S = STRAHL, v = this.ctx.vehicles?.list?.find((q) => q.object3d === an), l = []; S.ray.origin.copy(p).addScaledVector(n, .7); S.ray.direction.copy(n).negate(); S.far = 1.6; an.updateWorldMatrix(true, false); let glas = null;
    if (v?.instanced && v.def?.build) { const g = autoform(v.type, v.def, 0), m = this.probe ??= new THREE.Mesh(g.solid, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); m.matrixWorld.copy(an.matrixWorld); m.geometry = g.solid; m.raycast(S, l); if (g.glass) { m.geometry = g.glass; const k = []; m.raycast(S, k); for (const q of k) if (!glas || q.distance < glas.distance) glas = q; } }
    else an.traverseVisible((o) => { if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !o.isBatchedMesh && o.geometry?.attributes?.position && o.material?.depthWrite !== false) { o.updateWorldMatrix(false, false); THREE.Mesh.prototype.raycast.call(o, S, l); } });
    let h = null; for (const q of l) if (q.face && (!h || q.distance < h.distance)) h = q; const scheibe = glas && (!h || glas.distance < h.distance); if (scheibe) h = glas; if (!h) return null; p.copy(h.point); _e2.copy(h.face.normal).transformDirection(h.object === this.probe ? an.matrixWorld : h.object.matrixWorld); if (_e2.dot(n) < 0) _e2.negate(); if (_e2.dot(n) > .1) n.copy(_e2); return scheibe ? 'glas' : 'metall';
  }
  einschlag(punkt, normale, stoff = 'mauer', an = null) {
    const T = this.teile, n = _d.copy(normale ?? VORN).normalize(), p = _p.copy(punkt), art = an?.isObject3D && stoff === 'metall' ? this._blech(an, p, n) : stoff, au = stoff === 'holz' ? 'holz' : stoff === 'metall' ? 'blech' : stoff === 'schnee' || stoff === 'stoff' ? 'weich' : 'stein', boden = n.y > .6 ? p.y + .01 : this.ctx.world.ground(p.x + n.x * .4, p.z + n.z * .4, p.y, .1).y + .015; this.ctx.audio?.play?.('einschlag_' + au, { pos: p, vol: .9 });
    // Achsen auf der Fläche für die Streuung
    const u = _b.set(n.y, n.z, n.x).cross(n).normalize(), w = _c.crossVectors(n, u), wirf = (v, br, o) => { const a = rr(-1, 1) * br, b = rr(-1, 1) * br, k = v * rr(.5, 1.15); return T.neu({ x: p.x + n.x * .02, y: p.y + n.y * .02, z: p.z + n.z * .02, vx: (n.x + u.x * a + w.x * b) * k, vy: (n.y + u.y * a + w.y * b) * k, vz: (n.z + u.z * a + w.z * b) * k, ...o }); };
    const staub = (m, v, g, a, t = 1) => { for (let i = 0; i < m; i++) wirf(v, .75, { t: rr(.45, 1.05) * t, zug: 4.2, g: -.12, gr: g * rr(.6, 1.1), w: g * 3.2, a, f: STAUB[stoff] ?? STAUB.mauer, vd: rr(-1.5, 1.5) }); }, brocken = (m, v, g) => { for (let i = 0; i < m; i++) wirf(v, .9, { t: rr(.5, 1), g: 11, gr: g * rr(.5, 1.3), bild: stoff === 'schnee' ? FLOCKE : SPLITTER, f: BROCKEN[stoff] ?? BROCKEN.mauer, vd: rr(-14, 14), boden }); }, funken = (m, v) => { for (let i = 0; i < m; i++) wirf(v, 1.1, { t: rr(.12, .5), g: 13, zug: .8, gr: rr(.006, .012), zieh: .028, bild: STRICH, glut: 1, f: GLUT, boden }); };
    if (stoff === 'metall') { T.neu({ x: p.x + n.x * .04, y: p.y + n.y * .04, z: p.z + n.z * .04, t: .05, gr: .26, bild: STERN, glut: 1, f: FEUER, a: .8 }); funken(18, 6.5); staub(2, 1, .05, .22); } else if (stoff === 'holz') { staub(4, 1.6, .07, .4); brocken(8, 3, .035); } else if (stoff === 'schnee') { staub(8, 1.9, .11, .6, 1.2); brocken(9, 2.6, .045); } else if (stoff === 'stoff') { staub(4, .9, .045, .35, .7); } else { staub(9, 2.1, .1, .5, 1.3); brocken(8, 3.4, .03); funken(4, 5); }
    T.netz.visible = true; const S = LOCH[art]; if (!S) return;
    const i = this.li, L = this.L[i]; this.li = (i + 1) % NL; L.t = 0; L.zelle = S[0][random() * S[0].length | 0]; const g = S[1] * rr(.88, 1.15); _q.setFromUnitVectors(VORN, n); if (stoff !== 'holz') _q.multiply(_qR.setFromAxisAngle(VORN, random() * TAU)); _a.copy(p).addScaledVector(n, .003 + (i % 12) * .0004); L.m.compose(_a, _q, _b.set(g, g, 1)); L.an = an?.isObject3D ? an : null; if (L.an) { L.an.updateWorldMatrix(true, false); L.m.premultiply(_n.copy(L.an.matrixWorld).invert()); }
    this.iD.setXYZ(i, L.zelle, 1, n.y > .6 && !L.an ? .14 : .012); /* Vorzug zum Auge: Pflaster und Schnee liegen ein paar Zentimeter über dem Gelände, das der Strahl kennt */ this.iD.needsUpdate = true; this.loecher.setMatrixAt(i, L.an ? _n.multiplyMatrices(L.an.matrixWorld, L.m) : L.m); this.loecher.instanceMatrix.needsUpdate = true; this.loecher.count = max(this.loecher.count, i + 1); this.loecher.visible = true; this.lLebt = true;
  }
  _altern(dt) { let n = 0; for (let i = 0; i < this.loecher.count; i++) { const L = this.L[i]; if (L.t < 0) continue; L.t += dt; const a = 1 - ss(BLEIBT - 5, BLEIBT + 3, L.t); if (a <= 0 || L.an && !this._da(L)) { L.t = -1; L.an = null; this.loecher.setMatrixAt(i, _m.makeScale(0, 0, 0)); this.loecher.instanceMatrix.needsUpdate = true; continue; } n++; if (a < 1) { this.iD.setY(i, a); this.iD.needsUpdate = true; } } this.lLebt = n > 0; this.loecher.visible = this.lLebt; if (!n) { this.loecher.count = 0; this.li = 0; } }
  /** hängt das Auto noch in der Szene? (einmal je Sekunde) */
  _da(L) { if ((L.t % 1) > .05) return true; let o = L.an; while (o.parent) o = o.parent; return o === this.ctx.scene; }
  _mitfahren() { for (let i = 0; i < this.loecher.count; i++) { const L = this.L[i]; if (L.t < 0 || !L.an) continue; L.an.updateWorldMatrix(true, false); let v = L.an.visible; for (let q = L.an.parent; q && v; q = q.parent) v = q.visible; if (v) _n.multiplyMatrices(L.an.matrixWorld, L.m); else _n.makeScale(0, 0, 0); this.loecher.setMatrixAt(i, _n); this.loecher.instanceMatrix.needsUpdate = true; } }

  // --- Anzeige ---
  _anzeige() {
    const neu = (h) => { const d = document.createElement('div'); d.className = 'wf'; d.hidden = true; d.setAttribute('aria-hidden', 'true'); d.innerHTML = h; return d; }, d = this.dom = neu('<div class="wf-kreuz"><i></i><i></i><i></i><i></i><b></b><s></s><u></u></div>'), m = this.magDom = neu(`<div class="wf-magazin"><em>${this.ctx.t({ de: 'lädt nach' })}</em><div class="z"><q>${umriss('pistole')}</q><strong>12</strong><del>∞</del></div><span>${'<i></i>'.repeat(12)}</span></div>`); this.ctx.uiRoot.append(d); this.ctx.uiRoot.prepend(m); // das Magazin liegt unter allem anderen, die Sprechzeile geht vor
    this.kreuz = d.firstChild; this.mag = m.firstChild; this.kugeln = [...this.mag.querySelectorAll('i')]; this.kz = {}; this.je = 1; this.rest = document.createElement('small'); this.rest.hidden = true; this.mag.prepend(this.rest); this.zahl = m.querySelector('strong'); this.vorrat = m.querySelector('del'); this.umriss = m.querySelector('q'); this.trT = 0;
  }
  /** Magazin der gewählten Waffe: bis 32 Schuss einzeln, darüber in Zwölfteln */
  _magBau(A) { const n = A.magazin, k = this.je = n > 32 ? Math.ceil(n / 12) : 1, z = Math.ceil(n / k), s = this.mag.querySelector('span'); s.innerHTML = '<i></i>'.repeat(z); this.kugeln = [...s.children]; this.mag.classList.toggle('viel', z > 12); this.mag.dataset.art = A.id; this.umriss.innerHTML = umriss(A.id); this.alt = {}; }
  /** Trefferzeichen: 1 = getroffen (weiß), 2 = umgefallen (rot, groß) */
  trifft(art) { if (art < this.trA && this.trT > .12) return; this.trA = art; this.trT = art > 1 ? .5 : .26; this.kreuz.classList.remove('treffer', 'um'); void this.kreuz.offsetWidth; this.kreuz.classList.add('treffer'); this.kreuz.classList.toggle('um', art > 1); }
  fadenkreuz({ sichtbar = false, zielt = false, streuung = 0, treffer = false, im = 0, zu = false, rohr = false } = {}) { const z = this.kz; z.im = im; z.zu = zu; z.rohr = rohr; z.sichtbar = sichtbar; z.zielt = zielt; z.streuung = streuung; if (treffer && (typeof treffer !== 'number' || treffer > (z.treffer || 0)) && !(z.treffer === true) && !(this.trT > 0)) this.trifft(1); z.treffer = treffer; if (this.dom.hidden !== !sichtbar) this.dom.hidden = this.magDom.hidden = !sichtbar; }
  _anzeigeBild(dt) {
    const z = this.kz, a = this.alt ??= {}, st = (k, v, f) => { if (a[k] !== v) { a[k] = v; f(v); } }; if (!z.sichtbar) { if (this.trT > 0) { this.trT = 0; this.kreuz.classList.remove('treffer', 'um'); } return; } const c = this.ctx.camera, h = innerHeight;
    const weit = clamp(Math.tan(z.streuung || 0) / Math.tan(c.fov * PI / 360) * h / 2, 0, h * .14) + this.s.rueck * h * .012; this.streu += (weit - this.streu) * (1 - Math.exp(-dt * 24)); st('weit', Math.round(this.streu * 2) / 2, (v) => this.kreuz.style.setProperty('--weit', v + 'px')); st('zielt', !!z.zielt, (v) => this.kreuz.classList.toggle('zielt', v));
    if (this.trT > 0 && (this.trT -= dt) <= 0) this.kreuz.classList.remove('treffer', 'um'); st('im', z.im, (v) => { this.kreuz.classList.toggle('ziel', v === 2); this.kreuz.classList.toggle('blech', v === 1); }); st('zu', !!z.zu, (v) => this.kreuz.classList.toggle('zu', v)); st('rohr', !!z.rohr, (v) => this.kreuz.classList.toggle('rohr', v)); const W = this.ctx.waffe, A = this.A, S = W?.arsenal, voll = A.magazin, n = W?.magazin ?? 12, L = this.s.laden, kommt = A.ohneEnde ? voll : min(voll, n + (S?.vorrat(A.id) ?? 0)); st('laedt', L != null, (v) => { this.mag.classList.toggle('laedt', v); this.kreuz.classList.toggle('laedt', v); }); if (L != null) st('ladeR', Math.round(L * 50) * 2, (v) => this.kreuz.style.setProperty('--lade', v + '%')); st('zahl', n, (v) => { this.zahl.textContent = v; }); st('vorrat', A.ohneEnde ? '∞' : S?.vorrat(A.id) ?? 0, (v) => { this.vorrat.textContent = v; }); st('voll', L != null && !A.einzel ? max(A.ohneEnde ? 0 : n, Math.floor(ss(.5, .95, L) * kommt)) : n, (v) => this.kugeln.forEach((e, i) => e.classList.toggle('weg', i * this.je >= v))); st('rest', S?.mehrere ? A.name : '', (v) => { this.rest.hidden = !v; this.rest.textContent = v; }); st('knapp', L == null && n <= min(3, voll >> 2), (v) => this.mag.classList.toggle('knapp', v)); st('fahrt', !!this.ctx.player.vehicle, (v) => this.magDom.classList.toggle('fahrt', v));
  }
  dispose() { if (this.person?.body) this.person.body.zusatz = null; this.wurzel.removeFromParent(); this.holster.removeFromParent(); this.gun.removeFromParent(); this.dom.remove(); this.magDom.remove(); for (const r of [this.wurzel, this.holster, ...Object.values(this.modelle).map((m) => m.gun)]) r.traverse((o) => { o.geometry?.dispose(); o.isInstancedMesh && o.dispose(); }); for (const q of [this.mat, this.teile.m, this.teile.bild, this.lochMat, this.lochTex]) q.dispose(); this.probe?.material.dispose(); }
}
const _p = new V(), _e2 = new V(), STRAHL = new THREE.Raycaster(), _qH = new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.5, 0, 0)), _qR = new THREE.Quaternion();
