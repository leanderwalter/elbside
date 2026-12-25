// Flunkyball auf dem Osthof der Hundertwasserschule: Ort, Feldmaße, die Ehemaligen und was auf dem Hof steht. Benutzt vom Minispiel (games/flunky.js) und vom Klassentreffen in der freien Stadt (story/klassentreffen.js).
// Feldkoordinaten: x nach rechts, z zur eigenen Linie (positiv = dein Team, negativ = die anderen), Mitte = Flasche. Der Spieler schaut in Richtung -z und hat die bunte Schulwand vor sich.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
/** Mitte des Feldes, gemessen mit .shots/flunky/suche2.mjs: gepflastert, eben (4 cm auf 12 m), nächster Baum 6,6 m links. Die Hauptmission endet 80 m weiter auf der anderen Seite der Schule. */
export const ORT = { x: 983.5, z: -1138.54, h: Math.PI / 2 + 5.14 * Math.PI / 180 };
/** L: Abstand der Wurflinien von der Mitte, B: halbe Breite, FL: Flasche in der Mitte, BR: Ball */
export const L = 6, B = 3, FL = { r: .058, h: .36, bauch: .23 }, BR = .092, BAUM = { x: -6.6, z: .9, r: .2 };
/** Wohin der Ball rollen darf: [links, rechts, hinten bei den anderen, hinten bei dir] */
export const RAND = [-6.4, 6.2, -9.2, 8.6];
const SI = Math.sin(ORT.h), CO = Math.cos(ORT.h);
/** Feld -> Welt [x, z] und zurück */
export const welt = (x, z) => [ORT.x + CO * x + SI * z, ORT.z - SI * x + CO * z];
export const feld = (X, Z) => { const a = X - ORT.x, b = Z - ORT.z; return [CO * a - SI * b, SI * a + CO * b]; };
/** Startplatz an der eigenen Linie */
export const PLATZ = (() => { const [x, z] = welt(0, L + 1.2); return { x, z, heading: ORT.h }; })();

/** Abijahrgang von vor zehn Jahren, alle Ende zwanzig. treff: Können beim Werfen, zug: Flasche je Sekunde, lauf: m/s */
export const LEUTE = {
  franzi: { name: 'Franzi', team: 'A', x: -1.9, treff: .56, zug: .033, lauf: 4.4, o: { seed: 7333, outfit: 'alltag', female: true, age: 28, height: 1.71, hair: 'lang', hairColor: '#a4582c', color: '#c8553d', glasses: false, hat: false, bag: false } },
  rico: { name: 'Rico', team: 'A', x: 1.9, treff: .38, zug: .038, lauf: 3.8, o: { seed: 7346, outfit: 'alltag', age: 29, height: 1.86, hair: 'kurz', beard: 'voll', fat: .55, color: '#3c6e58', glasses: false, hat: false, bag: false } },
  nadine: { name: 'Nadine', team: 'B', x: -1.9, treff: .6, zug: .036, lauf: 4.3, o: { seed: 7313, outfit: 'alltag', female: true, age: 28, height: 1.74, hair: 'bob', hairColor: '#2c211c', glasses: true, color: '#2f5f9a', hat: false, bag: false } },
  marko: { name: 'Marko', team: 'B', x: 1.1, treff: .36, zug: .047, lauf: 3.9, o: { seed: 7314, outfit: 'sport', age: 29, height: 1.83, hair: 'stoppel', beard: 'stoppel', color: '#7a3f8e', glasses: false, hat: 'cap' } },
  steffen: { name: 'Steffen', team: 'B', x: 2.6, treff: .5, zug: .033, lauf: 4.1, o: { seed: 7315, outfit: 'anzug', age: 29, height: 1.78, hair: 'scheitel', beard: false, glasses: true, hat: false } },
};
/** Was in der Flasche ist. saft: Farbe, glas, etikett */
export const TRANK = {
  sterni: { name: 'Sterni', saft: '#d9962e', glas: '#5a3416', etikett: '#e9e2cf', schrift: '#b5392b', wort: 'STERNI' },
  frei: { name: 'Alkoholfrei', saft: '#e0ab45', glas: '#2f5a3a', etikett: '#dfeaf2', schrift: '#2f5f9a', wort: '0,0' },
  brause: { name: 'Brause', saft: '#e2622d', glas: '#c9d8d2', etikett: '#f4d25a', schrift: '#8a2f1c', wort: 'BRAUSE' },
};

/** Werkzeug zum Zusammenlegen: alles in eine Geometrie mit Eckpunktfarben */
export function bunt(THREE) {
  const c = new THREE.Color(), teile = [], F = (geo, farbe) => { const q = geo.index ? geo.toNonIndexed() : geo; for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k); c.set(farbe); const n = q.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); teile.push(q); return q; };
  return { F, kasten: (w, h, d, x, y, z, farbe, ry = 0, rz = 0) => F(new THREE.BoxGeometry(w, h, d).rotateZ(rz).rotateY(ry).translate(x, y, z), farbe), rohr: (a, b, h, x, y, z, farbe, n = 10) => F(new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z), farbe), fertig: () => mergeGeometries(teile) };
}
/** Flasche als Drehkörper, Boden bei y = 0. gross: die in der Mitte (Brauseflasche, halb voll mit Wasser), sonst eine aus dem Kasten */
export function flasche(THREE, art = null) {
  const P = (l) => new THREE.LatheGeometry(l.map(([r, y]) => new THREE.Vector2(r, y)), 18), b = bunt(THREE);
  if (!art) { const { r, h, bauch } = FL; b.F(P([[0, .004], [r * .8, 0], [r, .02], [r, bauch * .48]]), '#5fa9c4'); b.F(P([[r, bauch * .48], [r * .97, bauch * .5], [r * .97, bauch * .56]]), '#bfe0e6'); b.F(P([[r * 1.02, bauch * .56], [r * 1.02, bauch * .98]]), '#d8402f'); b.F(P([[r * 1.025, bauch * .68], [r * 1.025, bauch * .82]]), '#f6efdd'); b.F(P([[r, bauch * .98], [r * .82, bauch * 1.13], [r * .36, h - .06], [r * .32, h - .03]]), '#bfe0e6'); b.F(P([[r * .4, h - .032], [r * .4, h - .002], [0, h]]), '#f2c33c'); return b.fertig(); }
  const T = TRANK[art]; b.F(P([[0, .003], [.03, 0], [.033, .012], [.033, .15], [.028, .172], [.014, .2], [.0125, .245], [.015, .247], [.015, .258], [.01, .259]]), T.glas); b.F(P([[.0338, .045], [.0338, .125]]), T.etikett); b.F(P([[.0341, .073], [.0341, .097]]), T.schrift); b.F(P([[.0145, .205], [.0145, .228]]), T.etikett); return b.fertig();
}

/** Linien, Kästen, Klapptisch, Banner, Lichterkette. h(x, z): Bodenhöhe in Feldkoordinaten, root: Gruppe in Feldkoordinaten. -> { update(t), weg(), koerper: [[x, z, w, d, h]] } */
export function baueHof(ctx, root, h) {
  const { THREE } = ctx, winter = !!ctx.edition?.winter, b = bunt(THREE), weg = [], neu = (geo, m, schatten = true) => { const o = new THREE.Mesh(geo, m); o.castShadow = schatten; o.receiveShadow = true; root.add(o); weg.push(() => { geo.dispose(); o.removeFromParent(); }); return o; }, M = (C, o) => { const m = new C(o); weg.push(() => m.dispose()); return m; };
  // Kreide auf dem Pflaster, im Schnee rote Farbe. Folgt dem Boden
  const strich = [], linie = (x0, z0, x1, z1, w) => { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(l / .5)), q = new THREE.PlaneGeometry(l, w, n, 1).rotateX(-Math.PI / 2).rotateY(Math.atan2(-(z1 - z0), x1 - x0)).translate((x0 + x1) / 2, 0, (z0 + z1) / 2), p = q.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, h(p.getX(i), p.getZ(i)) + .014); strich.push(q); };
  for (const s of [1, -1]) linie(-B, s * L, B, s * L, .085); for (const s of [1, -1]) for (let i = 0; i < 5; i++) linie(s * B, -L + .4 + i * 2.4, s * B, -L + 1.6 + i * 2.4, .05);
  { const q = new THREE.RingGeometry(.3, .345, 40).rotateX(-Math.PI / 2), p = q.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, h(p.getX(i), p.getZ(i)) + .015); strich.push(q); }
  const kreide = M(THREE.MeshStandardMaterial, { color: winter ? '#c23a2c' : '#f4f1e6', roughness: 1, transparent: true, opacity: winter ? .85 : .78, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); kreide.defines = { ...kreide.defines, TROCKEN: '' }; neu(mergeGeometries(strich), kreide, false).renderOrder = 1;
  // Kästen, je einer pro Team, dazu einer auf dem Tisch
  const kasten = (x, y, z, ry, farbe, voll) => { const c = Math.cos(ry), s = Math.sin(ry), K = (w, H, d, u, v, q, f) => b.kasten(w, H, d, x + u * c + q * s, y + v, z - u * s + q * c, f, ry); K(.4, .03, .3, 0, .015, 0, farbe); for (const e of [-1, 1]) { K(.4, .1, .02, 0, .07, e * .14, farbe); K(.4, .07, .02, 0, .235, e * .14, farbe); K(.02, .27, .3, e * .19, .135, 0, farbe); } for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { if (!voll && (i * 3 + j * 5) % 4 === 0) continue; const u = -.135 + i * .09, q = -.09 + j * .09, X = x + u * c + q * s, Z = z - u * s + q * c; b.rohr(.032, .032, .16, X, y + .11, Z, '#5a3416', 7); b.rohr(.013, .03, .08, X, y + .23, Z, '#5a3416', 7); b.rohr(.015, .015, .012, X, y + .275, Z, '#d8b24a', 6); } };
  const E = [[3.75, L + .7, .3, '#c8402f', 1], [-3.7, -L - .7, -.4, '#2f6b4a', 0]]; for (const [x, z, r, f, v] of E) kasten(x, h(x, z), z, r, f, v);
  // Klapptisch mit Kühlbox, Bechern und Radio
  const tx = 5.35, tz = 3.1, ty = h(tx, tz); b.kasten(.72, .035, 1.7, tx, ty + .73, tz, '#d9d3c4'); for (const [u, v] of [[-.3, -.75], [.3, -.75], [-.3, .75], [.3, .75]]) b.kasten(.035, .72, .035, tx + u, ty + .36, tz + v, '#8d9296'); b.kasten(.36, .3, .5, tx + .05, ty + .9, tz + .5, '#2f6fa8'); b.kasten(.38, .06, .52, tx + .05, ty + 1.07, tz + .5, '#f1ede2');
  b.kasten(.14, .2, .42, tx + .12, ty + .85, tz - .5, '#2a2c30'); for (const v of [-.13, .13]) b.F(new THREE.CylinderGeometry(.065, .065, .02, 14).rotateZ(Math.PI / 2).translate(tx + .04, ty + .85, tz - .5 + v), '#7d8388'); b.kasten(.02, .02, .3, tx + .12, ty + 1, tz - .5, '#7d8388');
  for (let i = 0; i < 4; i++) b.rohr(.036, .026, .1, tx - .2 + (i & 1) * .1, ty + .8, tz - .16 + i * .09, winter ? '#8e2f2b' : ['#f2c33c', '#e2574c', '#f1ede2', '#4a90c2'][i], 9); if (winter) { b.rohr(.075, .085, .26, tx - .16, ty + .88, tz + .22, '#7d2422', 12); b.rohr(.04, .07, .05, tx - .16, ty + 1.03, tz + .22, '#d9d3c4', 10); } // Thermoskanne: der Glühwein
  // Rucksäcke und zwei Klappstühle
  for (const [x, z, f, r] of [[5.5, 1.5, '#3f5f6a', .4], [5.7, 1, '#8a4a2f', 1.2], [4.9, 5.1, '#4a4f3c', -.5]]) { const y = h(x, z); b.kasten(.3, .42, .2, x, y + .21, z, f, r); b.kasten(.24, .2, .07, x + Math.sin(r) * .13, y + .16, z + Math.cos(r) * .13, f, r); b.kasten(.3, .05, .21, x, y + .43, z, '#2a2c30', r); }
  for (const [x, z, r, f] of [[4.6, -2.4, 1.2, '#c8553d'], [5, -3.6, 1.9, '#2f6fa8']]) { const y = h(x, z), c = Math.cos(r), s = Math.sin(r), K = (w, H, d, u, v, q, g) => b.kasten(w, H, d, x + u * c + q * s, y + v, z - u * s + q * c, g, r); K(.46, .03, .42, 0, .44, 0, f); K(.46, .36, .03, 0, .72, .22, f); for (const e of [-1, 1]) { K(.025, .9, .025, e * .23, .45, .22, '#8d9296'); K(.025, .44, .025, e * .23, .22, -.18, '#8d9296'); } }
  // Pfosten für Banner und Lichterkette
  const bz = -L - 2.6, by = [h(-2.9, bz), h(2.9, bz)]; for (const [i, x] of [-2.9, 2.9].entries()) { b.rohr(.03, .035, 2.9, x, by[i] + 1.45, bz, '#6e553b', 8); b.rohr(.2, .24, .16, x, by[i] + .08, bz, '#9a9890', 12); }
  const bm = M(THREE.MeshStandardMaterial, { vertexColors: true, roughness: .75 }); neu(b.fertig(), bm);
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 176; { const x = cv.getContext('2d'); x.fillStyle = '#f1ead9'; x.fillRect(0, 0, 1024, 176); x.fillStyle = '#b5392b'; x.fillRect(0, 0, 1024, 12); x.fillRect(0, 164, 1024, 12); x.textAlign = 'center'; x.font = '800 86px "Avenir Next Condensed","Arial Narrow",Impact,sans-serif'; x.fillText('10 JAHRE ABI', 512, 96); x.fillStyle = '#2f4a6a'; x.font = '600 38px "Avenir Next","Segoe UI",sans-serif'; x.fillText(winter ? 'Klassentreffen. Diesmal mit Schal.' : 'Klassentreffen. Nachsitzen freiwillig.', 512, 146); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; weg.push(() => tex.dispose()); const tuch = new THREE.PlaneGeometry(5.3, .9, 16, 1), tp = tuch.attributes.position; for (let i = 0; i < tp.count; i++) { const u = tp.getX(i) / 2.65; tp.setY(i, tp.getY(i) - .1 * (1 - u * u)); tp.setZ(i, .05 * Math.sin(u * 5)); } tuch.computeVertexNormals(); const tm = M(THREE.MeshStandardMaterial, { map: tex, roughness: .95, side: THREE.DoubleSide }); tm.defines = { ...tm.defines, TROCKEN: '' }; const banner = neu(tuch, tm); banner.position.set(0, (by[0] + by[1]) / 2 + 2.25, bz + .04);
  const birne = new THREE.SphereGeometry(.035, 7, 5), kette = []; for (let i = 0; i < 17; i++) { const u = i / 16 * 2 - 1; kette.push(birne.clone().translate(u * 2.9, (by[0] + by[1]) / 2 + 2.86 - .22 * (1 - u * u), bz)); } const km = M(THREE.MeshBasicMaterial, { color: '#ffd58a' }); neu(mergeGeometries(kette), km, false); birne.dispose();
  return { koerper: [[tx, tz, .75, 1.75, .8], [E[0][0], E[0][1], .42, .32, .3], [E[1][0], E[1][1], .42, .32, .3], [4.6, -2.4, .5, .5, .8], [5, -3.6, .5, .5, .8]], update(t) { banner.rotation.x = Math.sin(t * 1.3) * .03; }, weg() { for (const f of weg.reverse()) f(); } };
}
