// Bauteile für alles, was man auf der Karte findet: Zettel am Pflock, Tafel, Gartenzwerg, Schanze, Münzfernrohr. Dazu ein kleiner Baukasten,
// den auch jobs-*.js und shop-*.js benutzen: teil(geo, farbe, x, y, z, rx, ry, rz), kiste(w, h, d, farbe, x, y, z, …), rohr(r0, r1, h, farbe, …), kugel(r, farbe, …), fuege([...]) und stoff() (gemeinsames Material mit Eckpunktfarben).
// Große Modelle (Zwerg, Schanze, Fernrohr) entstehen in Stücken: ...Bau(…) ist ein Generator, der nach jedem kleinen Teil anhält, auf(gen) holt alles auf einmal.
// Blickrichtung aller Modelle: -z ist vorn, Füße im Ursprung.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
const { PI, sin, cos, min, max, hypot, atan2 } = Math;
const C = new THREE.Color(), M = new THREE.Matrix4(), EU = new THREE.Euler();

/** Geometrie einfärben und an ihren Platz setzen (Drehung YXZ, streu = kleine Helligkeitsunterschiede) */
export function teil(geo, farbe, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, streu = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo; g.applyMatrix4(M.makeRotationFromEuler(EU.set(rx, ry, rz, 'YXZ')).setPosition(x, y, z)); g.deleteAttribute('uv'); C.set(farbe);
  const n = g.attributes.position.count, c = new Float32Array(n * 3), f = 1 + (((x * 12.9 + y * 78.2 + z * 37.7) % 1 + 1) % 1 - .5) * streu; for (let i = 0; i < n; i++) { c[i * 3] = C.r * f; c[i * 3 + 1] = C.g * f; c[i * 3 + 2] = C.b * f; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
export const kiste = (w, h, d, ...r) => teil(new THREE.BoxGeometry(w, h, d), ...r), rohr = (a, b, h, ...r) => teil(new THREE.CylinderGeometry(a, b, h, r.seg ?? 12), ...r), kugel = (r, f, x, y, z, sx = 1, sy = 1, sz = 1) => teil(new THREE.SphereGeometry(r, 14, 10).scale(sx, sy, sz), f, x, y, z);
export const fuege = (l) => mergeGeometries(l);
export const auf = (gen) => { let r; do r = gen.next(); while (!r.done); return r.value; };
let MAT = null; export const stoff = () => MAT ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .84 });
/** Mesh mit Schatten aus einer gefügten Geometrie */
export function ding(geo, mat = stoff()) { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; return m; }
export const PLAKAT = '"Avenir Next Condensed","Arial Narrow","Roboto Condensed",Impact,sans-serif', BUCH = '"Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif';
export function leinwand(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
/** größte Schrift, die in die Breite passt */
export function passt(g, text, breite, von, bis, font) { let s = von; do g.font = font(s); while (g.measureText(text).width > breite && --s > bis); return s; }
/** Zeilenumbruch -> Zahl der Zeilen */
export function umbruch(g, text, x, y, breite, hoehe) { let z = '', n = 0; for (const w of text.split(' ')) { if (z && g.measureText(z + ' ' + w).width > breite) { g.fillText(z, x, y + n++ * hoehe); z = w; } else z = z ? z + ' ' + w : w; } g.fillText(z, x, y + n++ * hoehe); return n; }
/** Papierkorn, einmal gemalt und dann als Muster gelegt: tausende Pünktchen je Tafel ließen die Fahrt 10 bis 17 ms stocken */
let korn = null; const kornBlatt = () => { const N = 512, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); for (let i = 0; i < N * N / 90; i++) { g.fillStyle = Math.random() < .5 ? 'rgba(90,60,20,.05)' : 'rgba(255,255,255,.12)'; g.fillRect(Math.random() * N, Math.random() * N, 1 + Math.random() * 3, 1); } return c; };
const papierGrund = (g, w, h, f = '#f3ead6') => { g.fillStyle = f; g.fillRect(0, 0, w, h); g.fillStyle = g.createPattern(korn ??= kornBlatt(), 'repeat') ?? f; g.fillRect(0, 0, w, h); };

// ---------------------------------------------------------------- Zettel am Pflock
export function pflockGeo() { return fuege([kiste(.07, 1.42, .06, '#8c6a43', 0, .55, .03, .03, 0, .02), kiste(.085, .03, .075, '#6d5030', .015, 1.265, .01, .03, 0, .02), kiste(.3, .035, .03, '#7a5a37', 0, .92, -.005), teil(new THREE.CylinderGeometry(.017, .012, .05, 7), '#2b2a28', 0, 1.215, -.045, PI / 2)]); }
/** leicht gewelltes Blatt, unten hebt es sich ab */
export function blattGeo() { const g = new THREE.PlaneGeometry(.36, .49, 4, 7), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), t = (.245 - y) / .49; p.setZ(i, .015 + t * t * .075 + sin(x * 9 + t * 3) * .008 * t); } g.rotateY(PI); g.translate(0, 1.01, -.02); g.computeVertexNormals(); return g; }
export const blattBild = () => leinwand(192, 256, (g, w, h) => { papierGrund(g, w, h, '#fbf3df'); g.fillStyle = '#14110f'; g.textAlign = 'center'; g.font = `800 40px ${PLAKAT}`; g.fillText('THESE', w / 2, 56); g.fillRect(28, 68, w - 56, 3); for (let i = 0; i < 7; i++) { g.globalAlpha = .8; g.fillRect(28, 88 + i * 15, (i === 6 ? .55 : .86 + .14 * sin(i * 5)) * (w - 56), 5); } g.globalAlpha = 1; g.fillStyle = '#b5392b'; g.beginPath(); for (let i = 0; i <= 28; i++) { const a = i / 28 * 2 * PI, r = 23 + (i % 2) * 3.5; g.lineTo(w / 2 + cos(a) * r, 218 + sin(a) * r); } g.fill(); g.fillStyle = '#f3ead6'; g.font = `800 25px ${PLAKAT}`; g.fillText('95', w / 2, 227); });
/** weicher Schein, der sich immer zur Kamera dreht (eine Instanz je Zettel). uniform zeit, nacht */
export function scheinMat() {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { zeit: { value: 0 }, nacht: { value: 0 } }, vertexShader: `uniform float zeit; varying vec2 u; varying float a; void main() { u = uv * 2. - 1.; vec4 m = modelViewMatrix * instanceMatrix * vec4(0., 0., 0., 1.); float s = length(instanceMatrix[0].xyz), d = -m.z; a = smoothstep(140., 60., d) * smoothstep(1., 4., d) * (.78 + .22 * sin(zeit * 2.1 + instanceMatrix[3].x)); m.xy += position.xy * s * (1. + d * .012); gl_Position = projectionMatrix * m; }`,
    fragmentShader: `uniform float zeit, nacht; varying vec2 u; varying float a; void main() { float r = length(u), w = atan(u.y, u.x), k = pow(max(0., 1. - r), 2.4), s = pow(max(0., sin(w * 6. + zeit * .35)), 6.) * smoothstep(1., .15, r) * .22; vec3 c = mix(vec3(1., .74, .32), vec3(1., .9, .66), k); gl_FragColor = vec4(c * (k * .85 + s) * a * mix(.55, 1., nacht), 1.); }` });
}

// ---------------------------------------------------------------- Tafel
const TW = 1.02, TH = 1.3;
export function tafelGeo() { const l = [], g = '#17403d', d = '#0c2625'; for (const s of [-1, 1]) l.push(kiste(.075, 2.2, .075, d, s * (TW / 2 + .06), 1.02, 0), kiste(.1, .04, .1, '#d9a441', s * (TW / 2 + .06), 2.14, 0)); l.push(kiste(TW + .06, TH + .06, .05, g, 0, 1.35, 0), kiste(TW + .24, .06, .12, d, 0, 2.06, 0), kiste(TW + .1, .045, .09, d, 0, .68, 0)); return fuege(l); }
export function tafelFlaeche() { return new THREE.PlaneGeometry(TW, TH).rotateY(PI).translate(0, 1.35, -.029); }
/** ernst: ohne Farbe, ohne Schmuck */
export const tafelBild = (f) => leinwand(512, 656, (g, w, h) => {
  const ernst = f.ton === 'ernst'; papierGrund(g, w, h, ernst ? '#ece8df' : '#f3ead6'); g.strokeStyle = '#14110f'; g.lineWidth = 5; g.strokeRect(20, 20, w - 40, h - 40); if (!ernst) { g.lineWidth = 1.5; g.strokeRect(30, 30, w - 60, h - 60); }
  g.fillStyle = ernst ? '#14110f' : '#b5392b'; g.textAlign = 'left'; g.font = `700 25px ${PLAKAT}`; g.fillText(f.ort.toUpperCase().slice(0, 34), 52, 82); g.fillStyle = '#14110f'; g.font = `800 56px ${PLAKAT}`; const n = umbruch(g, f.titel, 52, 142, w - 100, 58); let y = 142 + (n - 1) * 58 + 26; g.fillRect(52, y, ernst ? w - 104 : 120, 5); y += 46; g.font = `500 29px ${BUCH}`; umbruch(g, f.text, 52, y, w - 104, 37);
});

// ---------------------------------------------------------------- Zwerg
/** art 0 Laterne, 1 Angel, 2 Schaufel, 3 Buch */
export const zwergGeo = (...a) => auf(zwergBau(...a));
export function* zwergBau(muetze, jacke, art) {
  const haut = '#e0a47e', bart = '#f1ece2', stiefel = '#4a3524', hose = '#3f5570', l = [];
  for (const s of [-1, 1]) { l.push(kugel(.075, stiefel, s * .075, .045, -.02, 1, .7, 1.5), rohr(.05, .058, .12, hose, s * .072, .13, 0)); yield; l.push(kugel(.052, haut, s * .205, .265, -.075), teil(new THREE.CylinderGeometry(.04, .052, .2, 9), jacke, s * .175, .345, -.02, .5, 0, s * .45)); yield; }
  l.push(kugel(.165, jacke, 0, .29, 0, 1, .98, .9)); yield; l.push(rohr(.158, .165, .035, '#2b2118', 0, .235, 0), kiste(.045, .04, .02, '#d9a441', 0, .235, -.152)); yield; for (const k of [[.105, haut, 0, .485, -.01], [.03, '#d58763', 0, .48, -.118, 1, .9, 1], [.11, bart, 0, .42, -.05, 1, 1.25, .75], [.05, bart, 0, .315, -.098, 1, 1.5, .7]]) { l.push(kugel(...k)); yield; }
  for (const s of [-1, 1]) { l.push(kugel(.013, '#1c1613', s * .036, .508, -.1)); yield; l.push(teil(new THREE.CapsuleGeometry(.012, .035, 3, 6), bart, s * .037, .534, -.099, 0, 0, PI / 2 + s * .25), kugel(.024, haut, s * .105, .485, .005, .6, 1, 1)); yield; l.push(kugel(.034, bart, s * .035, .452, -.115, 1.25, .62, .7)); yield; }
  l.push(rohr(.112, .118, .03, muetze, 0, .553, 0)); for (let i = 0; i < 5; i++) { const a = i / 5, r = .108 * (1 - a * .85); l.push(teil(new THREE.CylinderGeometry(max(.012, r - .021), r, .07, 12), muetze, 0, .59 + i * .058, a * a * .075, a * .35)); } yield; l.push(kugel(.017, muetze, 0, .86, .085)); yield;
  if (art === 0) l.push(kiste(.004, .05, .004, '#2a2a2a', .21, .235, -.1), rohr(.03, .034, .07, '#ffd98a', .21, .17, -.1), rohr(.012, .036, .022, '#2a2a2a', .21, .215, -.1), rohr(.036, .036, .014, '#2a2a2a', .21, .13, -.1));
  if (art === 1) l.push(teil(new THREE.CylinderGeometry(.006, .011, .95, 6), '#9a6b3a', .22, .55, -.3, -.75), kiste(.003, .52, .003, '#e8e4da', .22, .62, -.63), kugel(.018, '#b5392b', .22, .36, -.63));
  if (art === 2) l.push(teil(new THREE.CylinderGeometry(.011, .011, .6, 7), '#9a6b3a', .22, .33, -.09), kiste(.1, .13, .012, '#8b9296', .22, .045, -.09));
  if (art === 3) l.push(kiste(.16, .02, .12, '#b5392b', 0, .27, -.17, .5), kiste(.15, .022, .11, '#f7f0df', 0, .281, -.172, .5));
  yield; return fuege(l);
}

// ---------------------------------------------------------------- Schanze (Anfahrt aus +z, Absprung bei -z)
export const RL = 9, RB = 4.2, RH = 1.75, rampe = (s) => RH * (max(0, min(RL, s)) / RL) ** 1.45;
export const rampenGeo = () => auf(rampenBau());
export function* rampenBau() {
  const l = [], N = 22, z0 = RL / 2, holz = ['#b98f5c', '#a97f4e', '#c39c69', '#9f7647', '#b58a5a'];
  for (let i = 0; i < N; i++) { const a = i / N * RL, b = (i + 1) / N * RL, m = (a + b) / 2, t = hypot(b - a, rampe(b) - rampe(a)), w = atan2(rampe(b) - rampe(a), b - a), rot = i % 5 === 3; l.push(kiste(RB + (i % 3 - 1) * .05, .05, t - .02, rot ? '#b5392b' : holz[i * 7 % 5], 0, rampe(m) - .027, z0 - m, w, 0, 0, .14)); if (i % 3 === 2) yield; }
  for (const s of [-1, 1]) { for (let i = 0; i < 9; i++) { const a = i, b = i + 1; l.push(kiste(.1, .16, hypot(1, rampe(b) - rampe(a)) + .02, '#6f5233', s * (RB / 2 - .2), (rampe(a) + rampe(b)) / 2 - .13, z0 - a - .5, atan2(rampe(b) - rampe(a), 1), 0, 0, .1)); if (i % 3 === 2) yield; } for (const a of [4.4, 6.6, 8.75]) { const y = rampe(a) - .14; l.push(kiste(.13, y + .3, .13, '#5f4529', s * (RB / 2 - .2), y / 2 - .15, z0 - a)); if (y > .5) l.push(kiste(.06, .1, hypot(1.9, y * .8), '#7d5c3a', s * (RB / 2 - .11), y * .5, z0 - a + .95, -atan2(y * .8, 1.9))); yield; }
    for (let i = 0; i < 2; i++) { l.push(teil(new THREE.CylinderGeometry(.29, .29, .86, 16), i ? '#0f2f2e' : '#d9a441', s * (RB / 2 + .66), .42, z0 - 7.6 + i * .75), teil(new THREE.CylinderGeometry(.302, .302, .05, 16), '#14110f', s * (RB / 2 + .66), .6, z0 - 7.6 + i * .75), teil(new THREE.CylinderGeometry(.302, .302, .05, 16), '#14110f', s * (RB / 2 + .66), .26, z0 - 7.6 + i * .75)); yield; } }
  for (const a of [6.6, 8.75]) { const y = rampe(a) - .2; l.push(kiste(hypot(RB - .4, y * .8), .07, .04, '#8a6741', 0, y * .5, z0 - a + .08, 0, 0, atan2(y * .8, RB - .4))); }
  yield; for (let i = 0; i < 12; i++) l.push(kiste(RB / 12, .12, .04, i % 2 ? '#f3ead6' : '#b5392b', -RB / 2 + RB / 24 + i * RB / 12, RH - .07, z0 - RL - .02)); yield; return fuege(l);
}
export function mastGeo() { return fuege([kiste(.1, 2.9, .1, '#6f5233', -.62, 1.2, .06), kiste(.1, 2.9, .1, '#6f5233', .62, 1.2, .06), kiste(1.62, .9, .05, '#0f2f2e', 0, 2.1, 0), kiste(1.7, .06, .09, '#d9a441', 0, 2.58, 0)]); }
export const mastFlaeche = () => mergeGeometries([new THREE.PlaneGeometry(1.52, .8).translate(0, 2.1, .028), new THREE.PlaneGeometry(1.52, .8).rotateY(PI).translate(0, 2.1, -.028)]);
export const mastBild = (name, weite) => leinwand(608, 320, (g, w, h) => { g.fillStyle = '#0f2f2e'; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.fillStyle = '#f3ead6'; passt(g, name, w - 60, 66, 24, (s) => `800 ${s}px ${PLAKAT}`); g.fillText(name, w / 2, 82); g.fillStyle = '#d9a441'; g.fillRect(40, 104, w - 80, 4); g.font = `800 150px ${PLAKAT}`; g.fillText(weite ? weite.toFixed(1).replace('.', ',') + ' m' : '–', w / 2, 246); g.fillStyle = '#f3ead6'; g.font = `600 30px ${PLAKAT}`; g.fillText(weite ? 'BESTE WEITE' : 'NOCH KEIN SPRUNG', w / 2, 296); });

// ---------------------------------------------------------------- Münzfernrohr. Kopf getrennt, er dreht sich mit.
export function fernrohrFuss() { return fuege([rohr(.24, .3, .1, '#0c2625', 0, .04, 0), rohr(.055, .085, 1.05, '#17403d', 0, .6, 0), rohr(.1, .07, .08, '#d9a441', 0, 1.14, 0), kiste(.52, .05, .34, '#8c6a43', 0, .16, .42), kiste(.05, .16, .3, '#5f4529', -.2, .06, .42), kiste(.05, .16, .3, '#5f4529', .2, .06, .42)]); }
export const fernrohrKopf = () => auf(kopfBau());
export function* kopfBau() { const l = [kiste(.2, .2, .18, '#17403d', 0, .1, 0), kiste(.1, .012, .006, '#d9a441', 0, .12, .093), kiste(.012, .03, .005, '#14110f', 0, .06, .093)]; yield; for (const s of [-1, 1]) { l.push(teil(new THREE.CylinderGeometry(.075, .062, .5, 14), '#1e4d49', s * .083, .24, -.04, PI / 2), teil(new THREE.CylinderGeometry(.082, .082, .04, 14), '#d9a441', s * .083, .24, -.29, PI / 2)); yield; l.push(teil(new THREE.CylinderGeometry(.068, .068, .01, 14), '#20303a', s * .083, .24, -.312, PI / 2), teil(new THREE.CylinderGeometry(.045, .05, .07, 12), '#14110f', s * .083, .24, .23, PI / 2)); yield; } return fuege(l); }
