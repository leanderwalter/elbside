// Kulisse und Ladung für das Minispiel "hafenkran": Kran, Kai, Schubleichter, Container, Flügel, Gips-Luther, Schwan. Alles aus Kästen, Rohren und Drehkörpern, je Teil zusammengefasst.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), Z = new THREE.Vector3(0, 0, 1), V = new THREE.Vector3(), C = new THREE.Color();
export const CL = 6, CH = 2.6, CD = 2.5; // Container: Länge (x), Höhe, Breite (z)

/** Sammelt Geometrie mit Farbe je Ecke; mesh() macht einen einzigen Zeichenaufruf daraus. */
export class Teile {
  g = [];
  add(geo, farbe, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { return this.setz(geo, farbe, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S)); }
  setz(geo, farbe, m) {
    const g = geo.index ? geo.toNonIndexed() : geo; if (geo !== g) geo.dispose(); g.deleteAttribute('uv'); if (m) g.applyMatrix4(m);
    if (farbe != null && !g.attributes.color) { const n = g.attributes.position.count, c = new Float32Array(n * 3); C.set(farbe); for (let i = 0; i < n; i++) { c[i * 3] = C.r; c[i * 3 + 1] = C.g; c[i * 3 + 2] = C.b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
    this.g.push(g); return this;
  }
  box(w, h, d, farbe, x, y, z, rx, ry, rz) { return this.add(new THREE.BoxGeometry(w, h, d), farbe, x, y, z, rx, ry, rz); }
  rohr(r0, r1, h, farbe, x, y, z, rx, ry, rz, n = 12) { return this.add(new THREE.CylinderGeometry(r0, r1, h, n), farbe, x, y, z, rx, ry, rz); }
  kugel(r, farbe, x, y, z, sx = 1, sy = 1, sz = 1, n = 14) { return this.add(new THREE.SphereGeometry(r, n, Math.ceil(n * .7)).scale(sx, sy, sz), farbe, x, y, z); }
  /** Stab von a nach b, Querschnitt t × t2 */
  stab(ax, ay, az, bx, by, bz, t, farbe, t2 = t) { V.set(bx - ax, by - ay, bz - az); const l = V.length(); return this.setz(new THREE.BoxGeometry(t, t2, l), farbe, M.compose(P.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2), Q.setFromUnitVectors(Z, V.divideScalar(l)), S)); }
  mesh(mat, schatten = true) { const m = new THREE.Mesh(mergeGeometries(this.g), mat); for (const g of this.g) g.dispose(); this.g = []; m.castShadow = schatten; m.receiveShadow = true; return m; }
}

/** Eigene Werkstoffe eines Durchlaufs. weg() gibt sie samt Texturen frei. */
export function stoffe() {
  const alle = [], neu = (m) => (alle.push(m), m), st = (o) => neu(new THREE.MeshStandardMaterial(o));
  return {
    lack: st({ vertexColors: true, roughness: .58, metalness: .12 }), matt: st({ vertexColors: true, roughness: .92 }), glanz: st({ vertexColors: true, roughness: .16, metalness: .05 }), gips: st({ vertexColors: true, roughness: .85 }),
    scheibe: st({ color: '#a9c8cf', roughness: .06, metalness: .2, transparent: true, opacity: .3, depthWrite: false }), seil: st({ color: '#26282a', roughness: .6, metalness: .5 }),
    licht: st({ color: '#fff1cf', emissive: '#ffdf9a', emissiveIntensity: 1.4 }), neu,
    /** Material mit Leinwandtextur; mal(c2d, w, h) zeichnet */
    bild(w, h, mal, o = {}) { const c = document.createElement('canvas'); c.width = w; c.height = h; mal(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; alle.push(t); return st({ map: t, roughness: .75, ...o }); },
    weg() { for (const m of alle) m.dispose(); alle.length = 0; },
  };
}
const FONT = '"Avenir Next Condensed","Roboto Condensed","Arial Narrow",Arial,sans-serif';
const zufall = (a) => () => (a = a * 1664525 + 1013904223 >>> 0) / 4294967296;
/** Schrift so groß wie möglich in die Breite */
function text(c, s, x, y, breite, hoehe, fett = 800) { let g = hoehe; do { c.font = `${fett} ${g}px ${FONT}`; g -= 2; } while (c.measureText(s).width > breite && g > 8); c.fillText(s, x, y); }

// ---------------------------------------------------------------- Container
/** Trapezblech zwischen zwei Punkten (x-Richtung), Tiefe nach innen; senkrechte Rippen */
function wellblech(L, y0, y1, farbe, seed, periode = .42, tief = .07) {
  const pos = [], col = [], r = zufall(seed), prof = [[0, 0], [.28, 0], [.42, -tief], [.86, -tief], [1, 0]], n = Math.round(L / periode), p = L / n; C.set(farbe);
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) {
    const xa = -L / 2 + (i + prof[k][0]) * p, xb = -L / 2 + (i + prof[k + 1][0]) * p, za = prof[k][1], zb = prof[k + 1][1], f = .93 + r() * .11, u = f * (.72 + r() * .1);
    pos.push(xa, y0, za, xb, y0, zb, xb, y1, zb, xa, y0, za, xb, y1, zb, xa, y1, za);
    for (const v of [u, u, f, u, f, f]) col.push(C.r * v, C.g * v, C.b * v);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
const dunkler = (f, k) => '#' + new THREE.Color(f).multiplyScalar(k).getHexString();
function ecken(t, farbe, h = CH) { for (const x of [-1, 1]) for (const z of [-1, 1]) for (const y of [-1, 1]) t.box(.24, .16, .22, farbe, x * (CL / 2 - .12), y * (h / 2 - .08), z * (CD / 2 - .11)); }

/** Normaler Container, Mitte im Ursprung */
export function container(st, farbe, zeilen, seed = 7) {
  const t = new Teile(), d = dunkler(farbe, .72), Lx = CL - .3, y0 = -CH / 2 + .16, y1 = CH / 2 - .13, g = new THREE.Group();
  t.setz(wellblech(Lx, y0, y1, farbe, seed), null, new THREE.Matrix4().makeTranslation(0, 0, CD / 2 - .03));
  t.setz(wellblech(Lx, y0, y1, farbe, seed + 5), null, new THREE.Matrix4().makeRotationY(Math.PI).setPosition(0, 0, -CD / 2 + .03));
  t.setz(wellblech(CD - .3, y0, y1, farbe, seed + 9), null, new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(-CL / 2 + .03, 0, 0));
  t.setz(wellblech(CD - .24, -CL / 2 + .2, CL / 2 - .2, dunkler(farbe, 1.04), seed + 11, .5, .05), null, new THREE.Matrix4().makeRotationX(-Math.PI / 2).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2)).setPosition(0, CH / 2 - .02, 0)); // Dach
  t.box(CL - .1, .12, CD - .1, d, 0, -CH / 2 + .1, 0); // Boden
  for (const x of [-1, 1]) for (const z of [-1, 1]) t.box(.16, CH - .1, .16, d, x * (CL / 2 - .08), 0, z * (CD / 2 - .08));
  for (const z of [-1, 1]) t.box(CL - .3, .12, .1, d, 0, CH / 2 - .06, z * (CD / 2 - .05)).box(CL - .3, .16, .12, d, 0, -CH / 2 + .08, z * (CD / 2 - .06));
  for (const x of [-1, 1]) t.box(.1, .12, CD - .3, d, x * (CL / 2 - .05), CH / 2 - .06, 0).box(.12, .16, CD - .3, d, x * (CL / 2 - .06), -CH / 2 + .08, 0);
  for (const z of [-.55, .55]) { t.box(.05, CH - .34, 1.02, dunkler(farbe, .95), CL / 2 - .06, .01, z); for (const q of [-.28, .28]) t.rohr(.025, .025, CH - .3, '#b9bcbc', CL / 2 - .01, 0, z + q, 0, 0, 0, 6).box(.04, .06, .26, '#8e9294', CL / 2, -.25, z + q * .6); }
  ecken(t, dunkler(farbe, .5)); g.add(t.mesh(st.lack));
  // Aufschrift: beide Seiten und Dach
  const m = st.bild(1024, 384, (c, w, h) => {
    c.fillStyle = '#f4efe2'; c.textBaseline = 'middle'; c.textAlign = 'left'; text(c, zeilen[0], 24, h * .36, w - 48, 210, 900);
    if (zeilen[1]) { c.globalAlpha = .92; text(c, zeilen[1], 28, h * .76, w - 300, 74, 600); }
    c.globalAlpha = .8; c.textAlign = 'right'; text(c, `WBKU ${1517 + seed} 95 4`, w - 20, h * .92, 250, 38, 600);
    const r = zufall(seed * 77); c.globalCompositeOperation = 'destination-out'; c.globalAlpha = .5; for (let i = 0; i < 260; i++) c.fillRect(r() * w, r() * h, 1 + r() * r() * 26, 1 + r() * 3);
  }, { transparent: true, polygonOffset: true, polygonOffsetFactor: -2 }), pl = (w, h) => new THREE.PlaneGeometry(w, h);
  const a = mergeGeometries([pl(5, 1.8).translate(0, .05, CD / 2 + .012), pl(5, 1.8).rotateY(Math.PI).translate(0, .05, -CD / 2 - .012), pl(5, 1.8).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, CH / 2 + .012, 0)]), am = new THREE.Mesh(a, m); am.receiveShadow = true; g.add(am);
  return g;
}

/** Offenes Gestell (Flat Rack) mit Konzertflügel darin; stapelbar */
export function fluegel(st) {
  const g = new THREE.Group(), t = new Teile(), y0 = -CH / 2, b = '#2f5d8c', d = '#234567';
  t.box(CL - .1, .2, CD - .06, d, 0, y0 + .12, 0); for (let i = 0; i < 14; i++) t.box(.38, .05, CD - .3, i % 2 ? '#a57d4f' : '#97714a', -2.7 + i * .415, y0 + .24, 0);
  for (const x of [-1, 1]) for (const z of [-1, 1]) t.box(.2, CH - .1, .2, b, x * (CL / 2 - .1), 0, z * (CD / 2 - .1));
  for (const z of [-1, 1]) t.box(CL - .4, .16, .14, b, 0, CH / 2 - .08, z * (CD / 2 - .07)); for (const x of [-1, 1]) t.box(.14, .16, CD - .4, b, x * (CL / 2 - .07), CH / 2 - .08, 0).stab(x * (CL / 2 - .1), y0 + .3, -CD / 2 + .2, x * (CL / 2 - .1), CH / 2 - .2, CD / 2 - .2, .06, b);
  ecken(t, '#1c3047'); for (const [x, z] of [[-1.5, 1], [1.6, 1], [-1.5, -1], [1.6, -1]]) t.stab(x, y0 + .95, z * .62, x * 1.35, y0 + .28, z * 1.12, .07, '#e39a2b', .015); // Zurrgurte
  t.box(.9, .7, .9, '#b58a57', 2.25, y0 + .62, -.5).box(.96, .06, .96, '#8b673d', 2.25, y0 + .98, -.5).box(.62, .5, .62, '#c0955f', 2.3, y0 + .52, .62); // Kiste: Notenständer
  g.add(t.mesh(st.lack));
  // Flügel: Korpus liegt mit den Tasten nach -x
  const f = new Teile(), sch = '#0c0c0e', form = new THREE.Shape(); form.moveTo(-.95, -.75); form.lineTo(-.95, .75); form.lineTo(-.2, .75); form.bezierCurveTo(.5, .72, .55, .1, 1.05, 0); form.bezierCurveTo(1.6, -.12, 1.55, -.75, 1.05, -.75); form.closePath();
  const korpus = new THREE.ExtrudeGeometry(form, { depth: .32, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 2, curveSegments: 14 }).rotateX(-Math.PI / 2);
  f.add(korpus, sch, -.2, y0 + .95, 0); f.add(new THREE.ShapeGeometry(form, 14).scale(.92, .9, 1).rotateX(-Math.PI / 2), '#b98a35', -.2, y0 + 1.3, 0); // Gussplatte
  for (let i = 0; i < 9; i++) f.stab(-.95, y0 + 1.315, -.6 + i * .13, .75 - i * .1, y0 + 1.315, -.6 + i * .1, .012, '#e6d9b0');
  f.add(new THREE.ExtrudeGeometry(form, { depth: .035, bevelEnabled: false, curveSegments: 14 }).rotateX(-Math.PI / 2).translate(0, 0, -.75), sch, -.2, y0 + 1.34, .75, -.62, 0, 0); // Deckel, zur Seite -z angeschlagen
  f.stab(.2, y0 + 1.3, .55, .1, y0 + 1.95, .22, .03, sch);
  f.box(.36, .1, 1.46, sch, -1.3, y0 + 1.03, 0).box(.2, .03, 1.24, '#f3efe4', -1.32, y0 + 1.1, 0); for (let i = 0; i < 17; i++) if (![2, 6, 9, 13].includes(i)) f.box(.12, .03, .035, '#0a0a0a', -1.28, y0 + 1.125, -.58 + i * .073);
  for (const [x, z] of [[-1.05, .6], [-1.05, -.6], [.85, -.4]]) f.rohr(.075, .05, .68, sch, x, y0 + .6, z, 0, 0, 0, 10).kugel(.05, '#c79a3c', x, y0 + .3, z, 1, 1, 1, 8);
  f.box(.34, .09, .9, sch, -2.1, y0 + .7, 0); for (const z of [-.36, .36]) f.box(.06, .42, .06, sch, -2.1, y0 + .46, z);
  g.add(f.mesh(st.glanz)); return g;
}

/** Luther-Figur (Vorderseite -z): Rumpf und Kopf getrennt, damit der Wackel-Luther wackeln kann. Fußpunkt im Ursprung, ~2,75 m */
export function luther(mat, { robe = '#efe9dc', haut = '#f3eee3', haar = '#e4ddcd', buch = '#f1ebdf' } = {}) {
  const t = new Teile(), pr = [[0, 0], [.62, 0], [.64, .05], [.6, .3], [.52, .9], [.46, 1.35], [.47, 1.6], [.5, 1.9], [.44, 2.1], [.26, 2.23], [.16, 2.3], [0, 2.3]].map((p) => new THREE.Vector2(...p)), l = new THREE.LatheGeometry(pr, 44), p = l.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), k = Math.min(1, y / .3) * Math.max(0, 1 - y / 2.15), f = 1 + .1 * Math.sin(a * 11 + y * .7) * k + .04 * Math.sin(a * 5) * k; p.setXYZ(i, x * f * 1.04, y, z * f * .82); } l.computeVertexNormals();
  t.add(l, robe); t.box(.16, 1.7, .05, dunkler(robe, .92), -.14, .95, -.44, .1, 0, 0).box(.16, 1.7, .05, dunkler(robe, .92), .14, .95, -.44, .1, 0, 0); // Schaube
  for (const s of [-1, 1]) { const k = new THREE.CatmullRomCurve3([new THREE.Vector3(s * .42, 1.98, 0), new THREE.Vector3(s * .6, 1.55, -.12), new THREE.Vector3(s * .42, 1.32, -.5), new THREE.Vector3(s * .16, 1.42, -.66)]); t.add(new THREE.TubeGeometry(k, 12, .15, 10), robe); t.kugel(.17, robe, s * .42, 1.98, 0).kugel(.1, haut, s * .15, 1.41, -.68, 1.2, .8, 1); t.rohr(.2, .24, .3, dunkler(robe, .94), s * .5, 1.42, -.3, 1.1, 0, s * .3); }
  for (const s of [-1, 1]) t.box(.36, .5, .06, buch, s * .17, 1.6, -.7, -.5, s * .3, 0).box(.33, .46, .05, dunkler(buch, .97), s * .165, 1.62, -.66, -.5, s * .3, 0); // offenes Buch
  const kopf = new Teile(); kopf.rohr(.13, .15, .2, haut, 0, .02, 0).kugel(.26, haut, 0, .28, 0, .92, 1.1, 1, 20).kugel(.15, haut, 0, .12, -.1, 1.15, .7, 1);
  for (let i = 0; i < 15; i++) { const a = -2.35 + i / 14 * 4.7, h = i % 2 ? .3 : .2; kopf.kugel(.1, haar, Math.sin(a) * .25, h, Math.cos(a) * .24, 1, 1.15, 1, 8); } // Locken hinten herum
  kopf.kugel(.27, haar, 0, .36, .04, .97, .85, .98, 16); for (const s of [-1, 1]) kopf.kugel(.035, dunkler(haut, .55), s * .09, .3, -.245, 1, .7, .6, 8).box(.11, .03, .05, haar, s * .095, .365, -.25, 0, 0, s * -.12); kopf.box(.13, .018, .03, dunkler(haut, .7), 0, .145, -.245);
  const g = new THREE.Group(), K = new THREE.Group(), n = new Teile().kugel(.045, haut, 0, .23, -.28, .85, 1.15, 1.2, 10).mesh(mat); K.position.y = 2.3; K.add(kopf.mesh(mat), n); g.add(t.mesh(mat), K);
  return { g, kopf: K, nase: n };
}
/** Fracht: Gips-Luther auf Palette mit Tragbügel. Mitte des Ganzen im Ursprung, Höhe LH */
export const LH = 3.9;
export function lutherFracht(st) {
  const g = new THREE.Group(), t = new Teile(), y0 = -LH / 2; for (let i = 0; i < 7; i++) t.box(.3, .06, 2.4, i % 2 ? '#a57d4f' : '#97714a', -1.05 + i * .35, y0 + .27, 0); for (const z of [-1, 0, 1]) t.box(2.4, .18, .22, '#7d5d3a', 0, y0 + .11, z);
  t.box(1.5, .34, 1.4, '#d8d2c4', 0, y0 + .47, 0).box(1.3, .1, 1.2, '#e6e0d2', 0, y0 + .69, 0);
  for (const x of [-1, 1]) for (const z of [-1, 1]) t.stab(x * 1.1, y0 + .3, z * 1.1, x * 1.1, LH / 2 - .1, z * .9, .05, '#e39a2b', .02); g.add(t.mesh(st.lack));
  const l = luther(st.gips); l.g.position.y = y0 + .72; l.g.scale.setScalar(1.03); g.add(l.g); const s = st.bild(512, 128, (c, w, h) => { c.fillStyle = '#c9b88f'; c.fillRect(0, 0, w, h); c.fillStyle = '#3a2c1a'; c.textAlign = 'center'; c.textBaseline = 'middle'; text(c, 'HIER STEH ICH', w / 2, h / 2 + 4, w - 40, 84); }), sm = new THREE.Mesh(new THREE.PlaneGeometry(1.2, .3), s); sm.position.set(-.756, y0 + .48, 0); sm.rotation.y = -Math.PI / 2; g.add(sm); l.g.rotation.y = 2; // schaut zu Kabine und Wasser
  return { ...l, g, fig: l.g }; // g zuletzt: die Fracht mit Palette, nicht die Figur allein
}

/** Höckerschwan Martin, Vorderseite -z, Füße im Ursprung */
export function schwan(st) {
  const g = new THREE.Group(), w = '#f6f5f0', t = new Teile().kugel(.34, w, 0, .34, .05, .92, .78, 1.5, 18).kugel(.2, w, 0, .42, .5, .8, .6, 1.3, 12); t.rohr(0, .12, .34, w, 0, .5, .74, -1.9, 0, 0, 8); g.add(t.mesh(st.matt));
  const hals = new THREE.Group(); hals.position.set(0, .42, -.36); const k = new THREE.CatmullRomCurve3([[0, -.06, .1], [0, .12, -.12], [0, .38, -.12], [0, .62, .02], [0, .8, -.02], [0, .84, -.14]].map((p) => new THREE.Vector3(...p))), h = new Teile(); h.add(new THREE.TubeGeometry(k, 20, .072, 10), w).kugel(.1, w, 0, .84, -.16, .85, .85, 1.25, 12);
  h.add(new THREE.ConeGeometry(.05, .2, 8).rotateX(-Math.PI / 2).scale(1.1, .7, 1), '#e07a24', 0, .81, -.35).kugel(.032, '#1a1a1a', 0, .87, -.27, 1, 1, 1, 8); for (const s of [-1, 1]) h.kugel(.016, '#111', s * .07, .86, -.22, 1, 1, 1, 6); hals.add(h.mesh(st.matt)); g.add(hals);
  const papier = new Teile().box(.3, .004, .22, '#fbf9f0', 0, .78, -.5, .35, .2, .1).box(.2, .006, .012, '#555', 0, .79, -.47, .35, .2, .1).mesh(st.matt); hals.add(papier);
  const fl = [-1, 1].map((s) => { const f = new THREE.Group(); f.position.set(s * .24, .46, -.05); const q = new Teile().kugel(.3, w, s * .1, 0, .22, .3, .42, 1.6, 12); for (let i = 0; i < 4; i++) q.kugel(.18, '#eceae2', s * .13, -.04 + i * .035, .5 + i * .08, .16, .3, 1.5, 8); f.add(q.mesh(st.matt)); g.add(f); return f; });
  let ph = 0;
  return { g, hals, papier, /** zorn 0..1, flug: Flügelschlag */ regt(dt, zorn, flug) { ph += dt * (flug ? 13 : 2 + zorn * 9); hals.rotation.x = -zorn * .55 + Math.sin(ph * .5) * .06; hals.rotation.y = Math.sin(ph * .37) * .35 * (1 - zorn); for (const [i, f] of fl.entries()) { const s = i ? 1 : -1, a = flug ? .9 + Math.sin(ph) * .8 : zorn * .9 + (zorn > .5 ? Math.sin(ph) * .22 : 0); f.rotation.z = s * a * (flug ? 1.1 : .8); f.rotation.y = s * (flug ? 1.25 : zorn * .5); f.scale.setScalar(flug ? 1.5 : 1 + zorn * .25); } } };
}

/** Greifrahmen (Spreader), Mitte im Ursprung, Höhe .5 */
export function spreader(st) {
  const t = new Teile(), g = '#e2a621', k = '#26241f'; for (const z of [-1, 1]) t.box(CL - .3, .24, .2, g, 0, 0, z * .62); for (const x of [-1, 1]) { t.box(.26, .28, CD - .1, g, x * (CL / 2 - .13), 0, 0); for (const z of [-1, 1]) t.box(.2, .3, .2, k, x * (CL / 2 - .12), -.12, z * (CD / 2 - .11)).box(.05, .5, .3, '#c0392b', x * (CL / 2 + .05), -.22, z * (CD / 2 - .4), 0, 0, x * .3); }
  for (let i = -2; i <= 2; i++) for (const z of [-1, 1]) t.box(.22, .245, .205, k, i * 1.02, .002, z * .62); t.box(1.5, .3, 1.5, k, 0, .05, 0).box(1.2, .14, 1.1, g, 0, .22, 0); for (const x of [-1.25, 1.25]) for (const z of [-.5, .5]) t.rohr(.2, .2, .1, '#5b5f62', x, .22, z, Math.PI / 2, 0, 0, 14);
  return t.mesh(st.lack);
}

// ---------------------------------------------------------------- Kran
/** H = Höhe der Laufkatze über dem Kai. Gibt fest (Portal) und dreh (Oberteil, Ausleger entlang +z) zurück. */
export function kran(st, H, reich) {
  const F = '#2f7f83', F2 = '#256569', hell = '#e8dfc8', rot = '#c2402e', eis = '#4c5357', fest = new THREE.Group(), dreh = new THREE.Group(), t = new Teile();
  for (const x of [-1, 1]) for (const z of [-1, 1]) { t.stab(x * 2.9, .7, z * 2.7, x * 1.5, 5, z * 1.5, .5, F, .5).box(1.5, .5, .55, eis, x * 2.9, .5, z * 2.7); for (const q of [-.45, .45]) t.rohr(.26, .26, .2, '#7a7f82', x * 2.9 + q, .26, z * 2.7, Math.PI / 2, 0, 0, 14); }
  for (const s of [-1, 1]) t.box(5.8, .4, .4, F2, 0, 1.15, s * 2.7).stab(s * 2.75, 1.2, -2.6, s * 1.7, 4.6, 1.7, .16, F2).stab(s * 2.75, 1.2, 2.6, s * 1.7, 4.6, -1.7, .16, F2);
  t.box(4, .5, 4, F, 0, 5.1, 0).box(4.6, .1, 4.6, eis, 0, 5.4, 0).rohr(1.45, 1.5, .4, eis, 0, 5.62, 0, 0, 0, 0, 28); gelaender(t, 2.25, 5.45, hell);
  for (let i = 0; i < 9; i++) t.box(.5, .05, .22, '#8d9396', 2.75, .9 + i * .5, 1.9 - i * .32); // Treppe
  fest.add(t.mesh(st.lack));
  // Oberteil
  const a = 1.05, u = t; for (const x of [-1, 1]) for (const z of [-1, 1]) u.stab(x * a, 5.8, z * a, x * .8, H + .6, z * .8, .2, F);
  for (let y = 5.9, s = 1, i = 0; y < H - .4; y += 1.5, s = -s, i++) for (const q of [-1, 1]) { const b = a - .02 * i, y2 = Math.min(H + .4, y + 1.5); u.stab(-s * b, y, q * b, s * b, y2, q * b, .1, F2).stab(q * b, y, s * b, q * b, y2, -s * b, .1, F2).box(b * 2, .1, .1, F2, 0, y2, q * b).box(.1, .1, b * 2, F2, q * b, y2, 0); }
  u.box(3, 2.4, 3.4, hell, 0, 7.4, -2.3).box(3.2, .14, 3.7, F2, 0, 8.67, -2.3).box(3.1, .16, 3.5, F2, 0, 6.16, -2.3); for (let i = 0; i < 6; i++) u.box(.05, .7, .28, '#6b7072', 1.52, 7.5, -3.5 + i * .42); // Maschinenhaus
  const y = H + .75; // Ausleger: Dreigurtbinder
  for (const x of [-.75, .75]) u.box(.16, .22, reich + 2.2, F, x, y - .25, (reich + 2.2) / 2 - 1).box(.1, .08, reich, eis, x * .72, y - .42, reich / 2); u.stab(0, y + 1.25, -1, 0, y + .75, reich + .9, .16, F);
  for (let z = 0, i = 0; z < reich; z += 1.5, i++) { const h = y + 1.22 - .5 * z / reich, h2 = y + 1.22 - .5 * (z + 1.5) / reich; for (const x of [-.75, .75]) u.stab(x, y - .2, z, 0, i % 2 ? h : h2, z + (i % 2 ? 0 : 1.5), .07, F2).stab(x, y - .2, z + 1.5, 0, i % 2 ? h : h2, z + (i % 2 ? 0 : 1.5), .07, F2); u.box(1.5, .08, .08, F2, 0, y - .22, z); if (i % 2) u.stab(-.75, y - .22, z, .75, y - .22, z + 1.5, .05, F2); }
  for (let i = 0; i < 3; i++) u.box(1.7, .3, .5, i % 2 ? hell : rot, 0, y - .22, reich + .1 + i * .5);
  u.box(.2, .3, 7, F, -.8, y - .2, -4).box(.2, .3, 7, F, .8, y - .2, -4); for (let i = 0; i < 4; i++) u.box(2.3, 2, .72, i % 2 ? '#8d8a83' : '#9b978f', 0, y - 1.2, -7.1 + i * .78); // Gegengewicht
  const T = H + 6.2; for (const x of [-.8, .8]) u.stab(x, H + .6, .8, 0, T, 0, .2, F).stab(x, H + .6, -.8, 0, T, 0, .2, F); for (const x of [-.3, .3]) u.stab(x, T, 0, x * 2, y + .5, reich * .78, .07, eis).stab(x, T, 0, x * 1.5, y + .9, reich * .42, .07, eis).stab(x, T, 0, x * 2.5, y - .1, -6.4, .08, eis);
  u.rohr(.35, .35, .3, eis, 0, T, 0, 0, 0, Math.PI / 2); for (const x of [-.95, .95]) for (let z = -6; z < 1; z += 1.4) u.box(.04, .9, .04, hell, x, y + .4, z); for (const x of [-.95, .95]) u.box(.04, .04, 7, hell, x, y + .85, -3.4);
  dreh.add(u.mesh(st.lack));
  const schild = new THREE.Mesh(mergeGeometries([new THREE.PlaneGeometry(3, 1).rotateY(-Math.PI / 2).translate(-1.53, 7.5, -2.3), new THREE.PlaneGeometry(3, 1).rotateY(Math.PI / 2).translate(1.56, 7.95, -2.3), new THREE.PlaneGeometry(2.2, .73).rotateY(Math.PI).translate(0, y - 1.2, -7.48)]), st.bild(768, 256, (c, w, h) => { c.fillStyle = '#e8dfc8'; c.fillRect(0, 0, w, h); c.fillStyle = '#1f5558'; c.textAlign = 'center'; c.textBaseline = 'middle'; text(c, 'KRAN 2', w / 2, h * .4, w - 60, 190, 900); text(c, 'HAFEN KLEINWITTENBERG', w / 2, h * .84, w - 90, 56, 700); })); dreh.add(schild);
  // Kabine: außen Kasten mit viel Glas, innen Hebel. Mitte x = -1.9
  const PX = .66, kx = -1.95, k = new Teile(), y0 = H - 3.35, y1 = H - .75, za = 1, zb = 3.7, b = 1.42; for (const x of [-b, b]) { k.box(.11, y1 - y0, .11, hell, kx + x, (y0 + y1) / 2, zb).box(.11, y1 - y0, .11, hell, kx + x, (y0 + y1) / 2, za).box(.09, .1, zb - za, hell, kx + x, y0 + .05, (za + zb) / 2).box(.09, .8, 1.3, hell, kx + x, y0 + .45, za + .65).box(.09, .1, zb - za, hell, kx + x, y1 - .05, (za + zb) / 2); }
  k.box(2 * b + .3, .14, zb - za + .4, F, kx, y1 + .05, (za + zb) / 2).box(2 * b, y1 - y0, .1, hell, kx, (y0 + y1) / 2, za).box(2 * b, .09, 1.2, eis, kx, y0, za + .6).stab(kx, y1, 1.2, -.7, y, 1.2, .16, F).stab(kx, y1, 3, -.7, y - .2, 3, .16, F);
  k.box(.62, .5, .6, '#3a3d40', kx, y0 + .42, za + .55).box(.62, .8, .14, '#3a3d40', kx, y0 + 1, za + .3); // Sitz
  for (const s of [-1, 1]) k.box(.34, .1, .7, '#474c4f', kx + s * PX, y0 + .86, za + 2.2).box(.2, .8, .2, '#3a3f42', kx + s * PX, y0 + .42, za + 1.95).box(.07, .03, .07, '#c33', kx + s * (PX + .1), y0 + .92, za + 2.48).box(.07, .03, .07, '#3a3', kx + s * (PX - .1), y0 + .92, za + 2.48);
  for (const x of [-.8, .8]) k.box(.06, y1 - y0, .07, hell, kx + x, (y0 + y1) / 2, zb); k.box(2 * b, .07, .07, hell, kx, y1 - .12, zb).box(.17, .02, .13, '#5b4632', kx + .78, y0 + 1.22, zb - .06).stab(kx + .8, y0 + 1.08, zb - .02, kx + .76, y0 + 1.21, zb - .08, .014, '#3a3d40'); // Sprossen, Bord
  const kabine = new THREE.Group(); kabine.add(k.mesh(st.lack)); const hebel = [-1, 1].map((s) => { const h = new THREE.Group(); h.position.set(kx + s * PX, y0 + .9, za + 2.22); h.add(new Teile().rohr(.022, .028, .26, '#1d1f20', 0, .13, 0, 0, 0, 0, 8).kugel(.06, '#15171a', 0, .28, 0, 1, 1.25, 1, 12).kugel(.022, '#d33', 0, .36, 0, 1, .6, 1, 8).rohr(.09, .1, .05, '#2a2d2f', 0, .01, 0, 0, 0, 0, 14).mesh(st.lack)); kabine.add(h); return h; });
  const glas = new THREE.Mesh(mergeGeometries([new THREE.PlaneGeometry(2 * b, y1 - y0).translate(kx, (y0 + y1) / 2, zb), new THREE.PlaneGeometry(zb - za, y1 - y0 - .8).rotateY(-Math.PI / 2).translate(kx - b, (y0 + y1) / 2 + .4, (za + zb) / 2), new THREE.PlaneGeometry(zb - za, y1 - y0 - .8).rotateY(Math.PI / 2).translate(kx + b, (y0 + y1) / 2 + .4, (za + zb) / 2)]), st.scheibe); glas.renderOrder = 5; kabine.add(glas); dreh.add(kabine);
  // Wackel-Luther auf dem linken Pult (vom Fahrer aus)
  const wl = luther(st.lack, { robe: '#23252b', haut: '#dca57e', haar: '#5a4030', buch: '#efe7d2' }); wl.g.scale.setScalar(.044); wl.kopf.scale.setScalar(1.75); wl.g.position.set(kx + .775, y0 + 1.23, zb - .06); wl.g.rotation.y = -.5; kabine.add(wl.g);
  const katze = new Teile().box(1.5, .3, 1.7, rot, 0, .32, 0).box(1.1, .22, 1.2, eis, 0, .1, 0); for (const x of [-.55, .55]) for (const z of [-.6, .6]) katze.rohr(.14, .14, .1, '#80868a', x, .5, z, 0, 0, Math.PI / 2, 12).rohr(.17, .17, .1, '#80868a', x * .9, -.02, z * .8, Math.PI / 2, 0, 0, 12);
  const km = katze.mesh(st.lack); km.position.y = H; dreh.add(km);
  // Windsack an der Auslegerspitze
  const ws = new THREE.Group(); ws.position.set(0, y + 2.1, reich + .6); const mast = new Teile().rohr(.035, .045, 1.9, hell, 0, y + 1.2, reich + .6, 0, 0, 0, 6).mesh(st.lack); dreh.add(mast); const glied = []; let el = ws; for (let i = 0; i < 5; i++) { const s = new THREE.Group(); if (i) s.position.x = .5; const q = new Teile().rohr(.27 - i * .035, .24 - i * .035, .5, i % 2 ? '#f0ebe0' : rot, .25, 0, 0, 0, 0, Math.PI / 2, 12).mesh(st.matt); s.add(q); el.add(s); glied.push(s); el = s; } dreh.add(ws);
  return { fest, dreh, kabine, glas, hebel, wackel: wl, katze: km, windsack: ws, glieder: glied, auge: new THREE.Vector3(kx, y0 + 1.72, za + 1.85), sitz: new THREE.Vector3(kx, y0 + .2, za + .75) };
}
function gelaender(t, r, y, farbe) { for (const [ax, az, bx, bz] of [[-r, -r, r, -r], [r, r, -r, r], [-r, r, -r, -r], [r, -r, r, r]]) { t.stab(ax, y + 1, az, bx, y + 1, bz, .05, farbe).stab(ax, y + .5, az, bx, y + .5, bz, .03, farbe); for (let i = 0; i < 4; i++) t.box(.05, 1, .05, farbe, ax + (bx - ax) * i / 4, y + .5, az + (bz - az) * i / 4); } }

// ---------------------------------------------------------------- Kai
/** kai: {x0,x1,z0,z1} im Hafenmaß, Oberkante y = 0; feld: Stapelfläche; wasser: Höhe des Spiegels */
export function kai(st, r, feld, wasser) {
  const g = new THREE.Group(), w = r.x1 - r.x0, d = r.z1 - r.z0, px = 36, mx = (r.x0 + r.x1) / 2, mz = (r.z0 + r.z1) / 2;
  const deck = st.bild(Math.round(w * px), Math.round(d * px), (c, W, H) => {
    const X = (x) => (x - r.x0) * px, Y = (z) => (z - r.z0) * px, R = zufall(95); c.fillStyle = '#a8a59c'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 5200; i++) { const v = R(); c.fillStyle = `rgba(${v > .5 ? '235,230,215' : '60,58,52'},${.03 + R() * .06})`; c.fillRect(R() * W, R() * H, 2 + R() * 26, 2 + R() * 9); }
    c.strokeStyle = 'rgba(60,58,54,.42)'; c.lineWidth = 2.5; for (let x = r.x0; x <= r.x1; x += 4) { c.beginPath(); c.moveTo(X(x), 0); c.lineTo(X(x), H); c.stroke(); } for (let z = r.z0; z <= r.z1; z += 3.5) { c.beginPath(); c.moveTo(0, Y(z)); c.lineTo(W, Y(z)); c.stroke(); }
    for (let i = 0; i < 26; i++) { const x = R() * W, y = R() * H, s = 20 + R() * 60, q = c.createRadialGradient(x, y, 0, x, y, s); q.addColorStop(0, `rgba(40,36,30,${.1 + R() * .16})`); q.addColorStop(1, 'rgba(40,36,30,0)'); c.fillStyle = q; c.fillRect(x - s, y - s, 2 * s, 2 * s); }
    c.fillStyle = '#e0b02c'; c.fillRect(0, H - px * .75, W, px * .28); for (let i = 0; i < w * 2; i++) if (i % 2) { c.fillStyle = 'rgba(30,28,25,.8)'; c.fillRect(i * px * .5, H - px * .75, px * .5, px * .28); }
    const f = feld; c.strokeStyle = '#efe9d8'; c.lineWidth = 6; c.setLineDash([26, 16]); c.strokeRect(X(f.x0), Y(f.z0), (f.x1 - f.x0) * px, (f.z1 - f.z0) * px); c.setLineDash([]);
    c.save(); c.translate(X(f.x0) + 26, Y((f.z0 + f.z1) / 2)); c.rotate(Math.PI / 2); c.fillStyle = 'rgba(239,233,216,.85)'; c.textAlign = 'center'; c.textBaseline = 'middle'; text(c, 'LADEPLAN', 0, 0, 260, 44); c.restore();
    c.save(); c.translate(X(f.x1) - 24, Y((f.z0 + f.z1) / 2)); c.rotate(Math.PI / 2); c.fillStyle = 'rgba(239,233,216,.6)'; c.textAlign = 'center'; c.textBaseline = 'middle'; text(c, 'PARKEN NUR FÜR REFORMATOREN', 0, 0, 380, 30); c.restore();
  }, { roughness: .95 });
  const top = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(mx, 0, mz), deck); top.receiveShadow = true; g.add(top);
  const t = new Teile(), sp = '#6d5644'; t.box(w, 6, d - .3, '#8d8a82', mx, -3.02, mz - .15).box(w + .3, .5, .7, '#99958b', mx, -.26, r.z1 - .2);
  const n = Math.floor(w / .8); for (let i = 0; i < n; i++) t.box(.42, 5.4, .22, i % 3 ? sp : dunkler(sp, .85), r.x0 + .4 + i * .8, -3.2, r.z1 + .02 + (i % 2) * .16); // Spundwand
  for (const z of [-2.7, 2.7]) for (const q of [-.06, .06]) t.box(w - 3, .05, .05, '#6f5b4b', mx, .03, z + q); // Kranbahn
  for (let x = r.x0 + 2; x < r.x1; x += 7.2) { t.rohr(.17, .22, .5, '#33383b', x, .25, r.z1 - 1.3, 0, 0, 0, 14).kugel(.25, '#33383b', x, .52, r.z1 - 1.3, 1.25, .5, 1, 12); t.add(new THREE.TorusGeometry(.5, .2, 8, 18), '#1b1c1e', x + 3, -1.1, r.z1 + .42); }
  for (let i = 0; i < 7; i++) t.box(.5, .05, .06, '#d9a52b', r.x0 + 12.2, -.2 - i * .36, r.z1 + .3); for (const s of [-.25, .25]) t.box(.05, 2.7, .06, '#d9a52b', r.x0 + 12.2 + s, -1.3, r.z1 + .32); // Leiter
  // Hütte des Hafenamts
  const hx = r.x0 + 3.4, hz = r.z0 + 2.3; t.box(4, 2.5, 3, '#d9c9a3', hx, 1.25, hz).box(4.5, .16, 3.6, '#7e4632', hx, 2.62, hz).box(.9, 2, .06, '#3d6b62', hx + 1.2, 1, hz + 1.53).box(1.5, .95, .06, '#2c3b42', hx - .7, 1.45, hz + 1.53).box(1.7, .08, .22, '#efe8d6', hx - .7, .94, hz + 1.6); for (let i = 0; i < 5; i++) t.kugel(.13, i % 2 ? '#c8452f' : '#d98a2f', hx - 1.35 + i * .32, 1.06, hz + 1.62, 1, 1, 1, 7); t.rohr(.12, .12, .8, '#55595b', hx - 1.4, 3, hz - .8);
  t.box(1.5, .07, .8, '#9a7348', hx + 3.6, .74, hz + 2).box(1.3, .7, .08, '#7d5d3a', hx + 3.6, .37, hz + 2).box(1.5, .07, .3, '#9a7348', hx + 3.6, .45, hz + 2.8).box(1.3, .42, .06, '#7d5d3a', hx + 3.6, .22, hz + 2.8).rohr(.05, .04, .12, '#f3efe6', hx + 3.3, .84, hz + 2).rohr(.09, .09, .26, '#b5502f', hx + 3.9, .9, hz + 1.9); // Pausentisch
  for (const [x, z] of [[r.x0 + .8, r.z1 - 2.4], [r.x1 - .8, r.z0 + .8]]) t.rohr(.07, .1, 6.4, '#4a5054', x, 3.2, z, 0, 0, 0, 8).stab(x, 6.3, z, x + (x < mx ? 1.4 : -1.4), 6.5, z, .08, '#4a5054'); // Laternen
  for (let i = 0; i < 5; i++) t.rohr(.29, .29, .86, ['#3f6d8a', '#a8432f', '#3f6d8a', '#6b7a3a', '#a8432f'][i], r.x0 + 8.9 + i % 3 * .66, .43, r.z0 + .8 + (i > 2 ? .6 : 0), 0, 0, 0, 16); // Fässer
  g.add(t.mesh(st.matt));
  const lampen = new THREE.Mesh(mergeGeometries([new THREE.BoxGeometry(.5, .08, .24).translate(r.x0 + 2.2, 6.42, r.z1 - 2.4), new THREE.BoxGeometry(.5, .08, .24).translate(r.x1 - 2.2, 6.42, r.z0 + .8)]), st.licht); g.add(lampen);
  const s = new THREE.Mesh(new THREE.PlaneGeometry(3.2, .5), st.bild(640, 100, (c, W, H) => { c.fillStyle = '#23484a'; c.fillRect(0, 0, W, H); c.fillStyle = '#f2ead6'; c.textAlign = 'center'; c.textBaseline = 'middle'; text(c, 'HAFENAMT · Di 10 bis 11 Uhr · außer Di', W / 2, H / 2 + 3, W - 30, 60); })); s.position.set(hx, 2.28, hz + 1.54); g.add(s);
  return g;
}

// ---------------------------------------------------------------- Leichter
/** Frachtschiff, Mitte der Ladefläche im Ursprung, y = 0 auf Wasserhöhe; Bug nach -x, Steuerhaus bei +x. deck = Höhe des Laderaumbodens */
export function schiff(st, deck) {
  const g = new THREE.Group(), t = new Teile(), sh = new THREE.Shape(), B = 5.2; sh.moveTo(-24.5, 0); sh.bezierCurveTo(-24, -3.2, -21.5, -B, -18, -B); sh.lineTo(21, -B); sh.quadraticCurveTo(23, -B, 23, -B + 1.6); sh.lineTo(23, B - 1.6); sh.quadraticCurveTo(23, B, 21, B); sh.lineTo(-18, B); sh.bezierCurveTo(-21.5, B, -24, 3.2, -24.5, 0);
  const auf = sh.clone(), loch = new THREE.Path(); loch.moveTo(-18.2, -4.35); loch.lineTo(-18.2, 4.35); loch.lineTo(13, 4.35); loch.lineTo(13, -4.35); loch.closePath(); auf.holes.push(loch); // Laderaum
  const ring = (y, h, f, k = 1) => t.add(new THREE.ExtrudeGeometry(y > .2 ? auf : sh, { depth: h, bevelEnabled: false, curveSegments: 10 }).rotateX(-Math.PI / 2).scale(k, 1, k), f, 0, y, 0);
  ring(-1.5, 1.62, '#7c2f25', .985); ring(.12, .16, '#efe7d4', .99); ring(.28, 1.02, '#27424e'); ring(1.3, .12, '#8f8a7c', 1.006); // Rumpf
  t.box(31.2, .1, 8.7, '#6a5644', -2.6, deck, 0); for (let i = 0; i < 26; i++) t.box(1.14, .05, 8.6, ['#7a6650', '#705c47', '#806b53'][i % 3], -17.55 + i * 1.196, deck + .07, 0);
  for (const z of [-1, 1]) t.box(31.4, .75, .16, '#b8563a', -2.6, 1.75, z * 4.35); for (const x of [-18.3, 13.1]) t.box(.16, .75, 8.8, '#b8563a', x, 1.75, 0);
  // Steuerhaus und Aufbauten
  const s = '#efe9da'; t.box(5.4, 2.3, 6.6, s, 17.6, 2.55, 0).box(5.9, .14, 7.2, '#b8563a', 17.6, 3.76, 0).box(3.1, 1.95, 4.2, s, 17.2, 4.75, 0).box(3.7, .14, 4.9, '#b8563a', 17.2, 5.8, 0).box(3.16, .85, 3.7, '#22323a', 17.2, 4.95, 0).box(2.6, .85, 4.26, '#22323a', 17.2, 4.95, 0); for (const z of [-2.1, -.7, .7, 2.1]) t.box(.1, .6, .8, '#22323a', 14.88, 2.8, z); for (const x of [16, 17.6, 19.2]) for (const z of [-3.32, 3.32]) t.box(.8, .6, .06, '#22323a', x, 2.8, z);
  t.rohr(.3, .36, 2.2, '#27424e', 20.6, 4.6, 1.8).rohr(.31, .31, .35, '#e0b02c', 20.6, 5.2, 1.8).rohr(.05, .07, 3.2, s, 17.2, 7.4, 0, 0, 0, 0, 8).box(.06, .06, 1.8, s, 17.2, 8.2, 0); t.add(new THREE.TorusGeometry(.38, .1, 8, 18), '#d8582f', 14.84, 2.1, 2.9, 0, Math.PI / 2, 0);
  gel(t, 14.4, 22.8, 4.9, 1.42); gel(t, -23, -18.6, 3, 1.42); for (const z of [-1, 1]) t.rohr(.14, .18, .5, '#2a2f31', -20.5, 1.65, z * 2.4).rohr(.14, .18, .5, '#2a2f31', 22, 1.65, z * 3.6); t.box(1.6, .5, 1.2, '#4d5457', -21, 1.65, 0).rohr(.35, .35, 1.1, '#6b7276', -21, 2.05, 0, Math.PI / 2, 0, 0);
  // Trabi an Deck, wie es sich gehört
  const a = '#9fc0cf'; t.box(1.7, .5, 1.35, a, 22 - .4, 1.42 + .55, -2.6).box(1, .46, 1.2, '#dfe8e6', 21.6, 2.42, -2.6).box(.9, .3, 1.24, '#26343c', 21.6, 2.42, -2.6); for (const x of [-.52, .52]) for (const z of [-.62, .62]) t.rohr(.24, .24, .14, '#1b1c1e', 21.6 + x, 1.66, -2.6 + z, Math.PI / 2, 0, 0, 12);
  g.add(t.mesh(st.lack));
  const n = st.bild(1024, 110, (c, w, h) => { c.fillStyle = '#efe7d4'; c.textAlign = 'center'; c.textBaseline = 'middle'; text(c, 'FRIEDRICH DER SCHWERE', w / 2, h / 2 + 4, w - 20, 104, 800); }, { transparent: true, polygonOffset: true, polygonOffsetFactor: -2 });
  g.add(new THREE.Mesh(mergeGeometries([new THREE.PlaneGeometry(8.2, .88).rotateY(Math.PI).translate(-12, .8, -5.215), new THREE.PlaneGeometry(8.2, .88).translate(-12, .8, 5.215)]), n));
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.05, 10, 2).translate(.85, 0, 0), st.bild(170, 105, (c, w, h) => { for (const [i, f] of ['#1d1d1f', '#c2342c', '#e6b62e'].entries()) { c.fillStyle = f; c.fillRect(0, i * h / 3, w, h / 3 + 1); } }, { side: THREE.DoubleSide, roughness: .9 })); fl.position.set(22.8, 3.6, 0); g.add(fl, new Teile().rohr(.04, .05, 2.9, s, 22.8, 2.7, 0, 0, 0, 0, 8).mesh(st.lack)); fl.castShadow = true;
  return { g, fahne: fl };
}
function gel(t, xa, xb, z, y) { for (const s of [-1, 1]) { t.box(xb - xa, .04, .04, '#e8e2d2', (xa + xb) / 2, y + .95, s * z).box(xb - xa, .03, .03, '#e8e2d2', (xa + xb) / 2, y + .5, s * z); for (let x = xa; x <= xb + .01; x += (xb - xa) / 4) t.box(.05, .95, .05, '#e8e2d2', x, y + .47, s * z); } }

/** Kleines Motorboot für die Bugwelle, Bug nach -x */
export function motorboot(st) {
  const sh = new THREE.Shape(); sh.moveTo(-3.2, 0); sh.quadraticCurveTo(-1.8, -1.15, 0, -1.15); sh.lineTo(2.6, -1); sh.lineTo(2.6, 1); sh.lineTo(0, 1.15); sh.quadraticCurveTo(-1.8, 1.15, -3.2, 0);
  const t = new Teile(); t.add(new THREE.ExtrudeGeometry(sh, { depth: .7, bevelEnabled: false }).rotateX(-Math.PI / 2), '#f1ede2', 0, -.2, 0).add(new THREE.ExtrudeGeometry(sh, { depth: .12, bevelEnabled: false }).rotateX(-Math.PI / 2).scale(1.02, 1, 1.03), '#b23c2f', 0, .42, 0).box(1.2, .5, 1.7, '#8fb0b8', -.3, .8, 0, 0, 0, -.5).box(.6, .35, 1.5, '#7a4c33', 1, .7, 0).box(.4, .7, .5, '#26292b', 2.8, .4, 0).kugel(.16, '#d8a883', .9, 1.5, .3).box(.36, .55, .42, '#d9822b', .9, 1.1, .3);
  return t.mesh(st.lack);
}

/** Kantenrahmen aus Stäben (für Umrisse), Maße w,h,d, Mitte im Ursprung */
export function rahmen(w, h, d, s = .06) { const g = []; for (const a of [-1, 1]) for (const b of [-1, 1]) g.push(new THREE.BoxGeometry(w + s, s, s).translate(0, a * h / 2, b * d / 2), new THREE.BoxGeometry(s, h + s, s).translate(a * w / 2, 0, b * d / 2), new THREE.BoxGeometry(s, s, d + s).translate(a * w / 2, b * h / 2, 0)); return mergeGeometries(g); }
/** flacher Rahmen am Boden */
export function flachrahmen(w, d, s = .14) { return mergeGeometries([new THREE.BoxGeometry(w + s, .03, s).translate(0, 0, d / 2), new THREE.BoxGeometry(w + s, .03, s).translate(0, 0, -d / 2), new THREE.BoxGeometry(s, .03, d - s).translate(w / 2, 0, 0), new THREE.BoxGeometry(s, .03, d - s).translate(-w / 2, 0, 0)]); }

/** Festumzug mit Laternen: n Leute in Zweierreihen, vorneweg ein Banner. Laufrichtung -x; setz(kopf, bahn(x) -> z, hoehe(x, z), t, jubel) stellt die Leute */
export function festumzug(st, zuschauer, n = 18) {
  const g = new THREE.Group(), o = new THREE.Object3D(), c = new THREE.Color(), F = ['#8c2f22', '#2f5d8c', '#d39a2a', '#4f7a4a', '#5b3a63', '#e3d9c2', '#36454f'], im = [false, true].map((a) => { const m = new THREE.InstancedMesh(zuschauer(a), st.matt, n); m.frustumCulled = false; m.castShadow = true; for (let i = 0; i < n; i++) m.setColorAt(i, c.set(F[i * 5 % F.length])); g.add(m); return m; });
  const lm = st.neu(new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })), la = new THREE.InstancedMesh(new THREE.SphereGeometry(.24, 10, 8).scale(1, 1.15, 1), lm, n), sm = new THREE.InstancedMesh(new THREE.CylinderGeometry(.018, .018, 1.3, 5), st.seil, n); for (const m of [la, sm]) { m.frustumCulled = false; g.add(m); } for (let i = 0; i < n; i++) la.setColorAt(i, c.set(['#ffb03a', '#ff7a3c', '#ffd45e', '#ff9d6b'][i % 4]).multiplyScalar(1.5));
  const b = new THREE.Mesh(new THREE.PlaneGeometry(4.4, .95), st.bild(880, 190, (k, w, h) => { k.fillStyle = '#f4ead0'; k.fillRect(0, 0, w, h); k.fillStyle = '#8c2f22'; k.fillRect(0, 0, w, 12); k.fillRect(0, h - 12, w, 12); k.textAlign = 'center'; k.textBaseline = 'middle'; text(k, 'FESTUMZUG', w / 2, h * .42, w - 60, 110, 900); text(k, 'heute mit Luther, sofern lieferbar', w / 2, h * .78, w - 80, 44, 600); }, { side: THREE.DoubleSide, roughness: .9 })); b.rotation.y = -Math.PI / 2; g.add(b); g.visible = false;
  return { g, setz(kopf, bahn, hoehe, t, jubel) { for (let i = 0; i < n; i++) { const r = i >> 1, q = i % 2 ? 1 : -1, x = kopf + (i < 2 ? .1 : .9 + r * 1.55 + Math.sin(i * 7) * .3), z = bahn(x) + (i < 2 ? q * 2.35 : q * .85 + Math.sin(i * 3.1) * .3), y = hoehe(x, z), h = Math.abs(Math.sin(t * (jubel ? 7 : 4.6) + i * 1.7)) * (jubel ? .32 : .07); o.scale.setScalar(.95 + (i * 37 % 10) * .012); o.rotation.set(0, Math.PI / 2, Math.sin(t * 2.3 + i) * .05); o.position.set(x, y + h, z); o.updateMatrix(); im[jubel ? 1 : 0].setMatrixAt(i, o.matrix); o.scale.setScalar(0); o.updateMatrix(); im[jubel ? 0 : 1].setMatrixAt(i, o.matrix); o.scale.setScalar(i < 2 ? 0 : 1); o.position.set(x - .3, y + h + 1.75, z + q * .32); o.rotation.set(.12 * q, 0, Math.sin(t * 2.7 + i * 2) * .1); o.updateMatrix(); sm.setMatrixAt(i, o.matrix); o.position.y += .78; o.updateMatrix(); la.setMatrixAt(i, o.matrix); } b.position.set(kopf - .15, hoehe(kopf, bahn(kopf)) + 1.75 + Math.sin(t * 4.6) * .04, bahn(kopf)); for (const m of [...im, la, sm]) m.instanceMatrix.needsUpdate = true; }, weg() { for (const m of [...im, la, sm]) m.dispose(); } };
}

/** Teilchen: ein InstancedMesh für Staub, Funken, Spritzer, Konfetti, Laub */
export class Teilchen {
  constructor(n = 260) {
    this.n = n; this.i = 0; this.p = Array.from({ length: n }, () => ({ t: 0, T: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, d: 0, s: .1, w: 0, a: 0, art: 0 }));
    this.mat = new THREE.MeshStandardMaterial({ roughness: .8, side: THREE.DoubleSide }); this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, .8, .14), this.mat, n); this.mesh.frustumCulled = false; this.mesh.castShadow = false; this.o = new THREE.Object3D(); this.c = new THREE.Color();
    for (let i = 0; i < n; i++) { this.o.scale.setScalar(0); this.o.updateMatrix(); this.mesh.setMatrixAt(i, this.o.matrix); this.mesh.setColorAt(i, this.c.set('#fff')); }
  }
  /** o: {x,y,z, n, v (Tempo), auf (nach oben), g, d (Bremse), s (Größe), T (Dauer), farben, streu, vx, vz, wachs} */
  los(o) { for (let k = 0; k < (o.n ?? 10); k++) { const p = this.p[this.i], a = Math.random() * 6.283, v = (o.v ?? 2) * (.35 + Math.random() * .75), r = (o.streu ?? .2) * Math.random(); Object.assign(p, { t: 0, T: (o.T ?? 1) * (.6 + Math.random() * .6), x: o.x + Math.cos(a) * r + (o.bx ?? 0) * (Math.random() * 2 - 1), y: o.y + Math.random() * (o.by ?? .1), z: o.z + Math.sin(a) * r + (o.bz ?? 0) * (Math.random() * 2 - 1), vx: Math.cos(a) * v + (o.vx ?? 0), vz: Math.sin(a) * v + (o.vz ?? 0), vy: (o.auf ?? 2) * (.3 + Math.random() * .9), g: o.g ?? 9, d: o.d ?? .6, s: (o.s ?? .12) * (.6 + Math.random() * .8), w: (Math.random() - .5) * (o.w ?? 10), a: Math.random() * 6, wachs: o.wachs ?? 0, boden: o.boden ?? -99 }); this.mesh.setColorAt(this.i, this.c.set(o.farben[Math.random() * o.farben.length | 0])); this.i = (this.i + 1) % this.n; } this.mesh.instanceColor.needsUpdate = true; }
  update(dt) { const o = this.o; for (let i = 0; i < this.n; i++) { const p = this.p[i]; if (p.t >= p.T) continue; p.t += dt; const e = Math.exp(-p.d * dt); p.vx *= e; p.vz *= e; p.vy = p.vy * e - p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < p.boden) { p.y = p.boden; p.vy *= -.3; p.vx *= .8; p.vz *= .8; } p.a += p.w * dt; const k = p.t / p.T, s = p.t >= p.T ? 0 : p.s * (1 + p.wachs * k) * Math.min(1, (1 - k) * 3); o.position.set(p.x, p.y, p.z); o.rotation.set(p.a, p.a * .7, p.a * .4); o.scale.setScalar(s); o.updateMatrix(); this.mesh.setMatrixAt(i, o.matrix); } this.mesh.instanceMatrix.needsUpdate = true; }
  weg() { this.mat.dispose(); this.mesh.dispose(); }
}
