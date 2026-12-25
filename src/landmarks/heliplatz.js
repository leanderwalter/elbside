// Hubschrauberplatz am Schwanenteich: Betonkreis mit H und Lampen, daneben die Tafel für die Rundflüge. Was hier startet, steht in src/story/fluege.js.
// Lage geprüft: gepflasterte freie Fläche, dort liegt auch in Wirklichkeit ein Landeplatz (docs/recherche/orte.json, helipad-schwanenteich). Höhenunterschied rund um den Kreis unter 30 cm, nächster Baum 19 m, nächster Stellplatz 17 m entfernt.
import * as THREE from 'three';
import { Kit, lack } from '../vehicles/aircraft-modelle.js';

export const HELIPLATZ = { x: 33, z: -378, h: -2.6, r: 7, tafel: { x: 21.6, z: -370.4, rot: .35 } };
const { x: X, z: Z, r: R, tafel: T } = HELIPLATZ, TAU = Math.PI * 2;

function tafelbild() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 640; const g = c.getContext('2d'); g.fillStyle = '#24475e'; g.fillRect(0, 0, 1024, 640); g.strokeStyle = '#d9a441'; g.lineWidth = 10; g.strokeRect(18, 18, 988, 604); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.save(); g.translate(512, 150); g.strokeStyle = g.fillStyle = '#f3ead6'; g.lineCap = 'round'; g.lineWidth = 13; g.beginPath(); g.moveTo(-190, -78); g.lineTo(170, -78); g.moveTo(-10, -78); g.lineTo(-10, -46); g.moveTo(-70, 78); g.lineTo(76, 78); g.moveTo(-36, 50); g.lineTo(-42, 76); g.moveTo(40, 50); g.lineTo(46, 76); g.stroke(); g.beginPath(); g.ellipse(0, 2, 92, 50, 0, 0, TAU); g.fill(); g.beginPath(); g.moveTo(60, -34); g.lineTo(232, -28); g.lineTo(250, -62); g.lineTo(268, -62); g.lineTo(258, -4); g.lineTo(60, 16); g.fill(); g.fillStyle = '#24475e'; g.beginPath(); g.moveTo(-82, 4); g.quadraticCurveTo(-68, -36, -16, -38); g.lineTo(-16, 4); g.fill(); g.restore();
  g.fillStyle = '#f3ead6'; g.font = '700 128px Georgia, serif'; g.fillText('RUNDFLÜGE', 512, 345, 920); g.font = '400 50px Georgia, serif'; g.fillText('Altstadt · Elbe · frei fliegen', 512, 452, 920); g.fillStyle = '#d9a441'; g.font = 'italic 400 44px Georgia, serif'; g.fillText('Flugsportverein Elbaue e. V.', 512, 540, 920);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function kreisbild() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const q = c.getContext('2d'); q.strokeStyle = '#f1ebdc'; q.lineWidth = 17; q.beginPath(); q.arc(256, 256, 224, 0, 7); q.stroke(); q.strokeStyle = '#d9a63f'; q.lineWidth = 8; q.beginPath(); q.arc(256, 256, 243, 0, 7); q.stroke(); q.fillStyle = '#f1ebdc'; q.fillRect(160, 130, 44, 252); q.fillRect(308, 130, 44, 252); q.fillRect(200, 234, 112, 44);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const trocken = (m) => { m.defines = { ...m.defines, TROCKEN: '' }; return m; }; // der Platz ist geräumt, auch im Winter

export default {
  id: 'heliplatz', x: X, z: Z, radius: 13,
  *build(ctx) {
    const { world: W } = ctx, g = new THREE.Group(), K = new Kit(0); g.name = 'heliplatz'; let y = -1e9; for (let i = 0; i < 12; i++) y = Math.max(y, W.height(X + Math.cos(i / 12 * TAU) * R, Z + Math.sin(i / 12 * TAU) * R)); y = Math.max(y, W.height(X, Z)) + .1; HELIPLATZ.y = y;
    K.add(new THREE.CylinderGeometry(R, R + .25, .9, 44).translate(X, y - .45, Z), '#9c9a92', { r: .95 }); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; K.add(new THREE.CylinderGeometry(.09, .12, .1, 8).translate(X + Math.cos(a) * (R - .3), y + .05, Z + Math.sin(a) * (R - .3)), '#ffe2a0', { l: 1 }); }
    yield; const ty = W.height(T.x, T.z), k = new Kit(0); for (const s of [-1, 1]) { k.rod([s * 1.15, -.3, 0], [s * 1.15, 2.75, 0], .06, '#6b4a30', { n: 8 }); k.add(new THREE.CylinderGeometry(.16, .2, .14, 10).translate(s * 1.15, .05, 0), '#8b857b', { r: .9 }); } k.box(2.5, 1.56, .07, 0, 1.78, 0, '#5d4a38', { r: .8, b: .02 }); for (const s of [-1, 1]) k.box(2.9, .07, .42, 0, 2.86, s * .17, '#94523c', { r: .8, rot: [s * .42, 0, 0], b: .02 }); k.box(1.5, .06, .1, 0, 2.62, .16, '#fff3d0', { l: 1, b: .02 });
    const M = new THREE.Matrix4().makeRotationY(T.rot).setPosition(T.x, ty, T.z); for (const q of k.g) { q.applyMatrix4(M); K.g.push(q); }
    yield; const mat = trocken(lack(THREE.DoubleSide)), m = new THREE.Mesh(K.body(), mat); m.castShadow = m.receiveShadow = true; g.add(m); const u = mat.userData.u.uL.value; u.set(.2, 0, 0, 0);
    yield; const h = new THREE.Mesh(new THREE.CircleGeometry(R - .1, 44).rotateX(-Math.PI / 2), trocken(new THREE.MeshStandardMaterial({ map: kreisbild(), transparent: true, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))); h.position.set(X, y + .012, Z); h.rotation.y = HELIPLATZ.h; h.castShadow = false; h.receiveShadow = true; g.add(h);
    { const a = new THREE.PlaneGeometry(2.4, 1.5).translate(0, 0, .045), p = new THREE.Mesh(a, trocken(new THREE.MeshStandardMaterial({ map: tafelbild(), roughness: .7 }))); const b = p.clone(); for (const [o, r] of [[p, 0], [b, Math.PI]]) { o.position.set(T.x, ty + 1.78, T.z); o.rotation.y = T.rot + r; o.userData.maxDist = 260; o.castShadow = false; o.receiveShadow = true; g.add(o); } }
    ctx.geraeumt = [...ctx.geraeumt ?? [], { x: X, z: Z }]; // kein Schneehaufen auf dem H
    const weg = {}, raeumen = () => { const { vegetation: V, furniture: F } = ctx; if (V?.ground?.masks && !weg.v) { weg.v = true; V.clear(X, Z, R + 3); V.clear(T.x, T.z, 1.6); } if (F?.clear && !weg.f) { weg.f = true; F.clear(X, Z, R + 3); F.clear(T.x, T.z, 1.8); } }; raeumen(); if (!weg.v || !weg.f) ctx.bus.once('ready', raeumen);
    const c = Math.cos(T.rot), s = Math.sin(T.rot);
    return {
      object3d: g, lodDist: 420, maxDist: 2600, update: () => { u.x = .25 + .75 * (ctx.sky?.night ?? 0); },
      colliders: [{ type: 'circle', x: X, z: Z, r: R, y0: y - .9, y1: y, walkable: true, kind: 'paving' }, ...[-1, 1].map((q) => ({ type: 'circle', x: T.x + c * q * 1.15, z: T.z - s * q * 1.15, r: .12, y0: ty - .5, y1: ty + 2.8, kind: 'post' })), { type: 'box', x: T.x, z: T.z, w: 2.5, d: .12, rot: T.rot, y0: ty + 1, y1: ty + 2.6, kind: 'wood' }],
    };
  },
};
