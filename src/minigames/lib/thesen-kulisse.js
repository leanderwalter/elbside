// Bühne, Hände, Papier und Schwan zum Minispiel „Thesen“. Alles im Bühnenmaß: u (rechts), v (hoch, 0 = Podest), n (aus der Tür heraus zur Kamera).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mat } from '../../gfx/materials.js';

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
const rnd = (a = 1, b) => b == null ? Math.random() * a : a + Math.random() * (b - a);

/** Sammelt Teile je Material und fügt sie zu einem Netz je Material zusammen (Farbe je Teil in den Eckpunkten) */
export class Bau {
  constructor() { this.m = new Map(); }
  add(name, geo, color, pos = [0, 0, 0], rot = [0, 0, 0], sc = [1, 1, 1]) {
    let g = geo.index ? geo.toNonIndexed() : geo; if (g !== geo) geo.dispose(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.applyMatrix4(M.compose(P.set(...pos), Q.setFromEuler(EU.set(...rot)), S.set(...sc))); C.set(color); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = C.r; a[i * 3 + 1] = C.g; a[i * 3 + 2] = C.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    if (!this.m.has(name)) this.m.set(name, []); this.m.get(name).push(g); return this;
  }
  /** opt: Materialangaben je Name */
  fertig(ziel, opt = {}) { const r = {}; for (const [k, l] of this.m) { const g = mergeGeometries(l); for (const q of l) q.dispose(); const [name] = k.split(':'), m = new THREE.Mesh(g, opt[k]?.isMaterial ? opt[k] : mat(name, { color: '#ffffff', vertexColors: true, local: true, ...opt[k] })); m.castShadow = m.receiveShadow = true; ziel.add(m); r[k] = m; } this.m.clear(); return r; }
}
const kiste = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const ton = (hex, d = .08) => '#' + C.set(hex).multiplyScalar(1 + rnd(-d, d)).getHexString();
/** Kette aus Kugeln und Kegelstümpfen: Finger, Hals, Äste */
function glied(b, name, color, pts, radii, seg = 9) {
  for (let i = 0; i < pts.length; i++) { b.add(name, new THREE.SphereGeometry(radii[i], seg, 6), color, pts[i]);
    if (i) { const a = new THREE.Vector3(...pts[i - 1]), e = new THREE.Vector3(...pts[i]), l = a.distanceTo(e), d = e.clone().sub(a).normalize(), q = new THREE.Quaternion().setFromUnitVectors(Y, d), r = new THREE.Euler().setFromQuaternion(q); b.add(name, new THREE.CylinderGeometry(radii[i], radii[i - 1], l, seg, 1, true), color, a.add(e).multiplyScalar(.5).toArray(), [r.x, r.y, r.z]); } }
}

// --- Maße der Tür ---
export const TUER = { hw: 1.8, eck: 2.95, first: 4.35, dick: .14 };
export const BLATT = { w: .66, h: .8, nagel: .31 }; // nagel: Nagelpunkt über der Blattmitte
export const PLAETZE = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) PLAETZE.push({ u: (c - 1.5) * .87, v: .53 + r * .88, reihe: r });
const bogen = (t) => { const a = 1 - t; return [a * a * TUER.hw + 2 * a * t * TUER.hw, a * a * TUER.eck + 2 * a * t * 3.95 + t * t * TUER.first]; };

/** Punkt des Bogens und der um .36 nach außen versetzte: [x, y, X, Y] */
const rand = (t) => { const p = bogen(t), q = bogen(Math.min(1, t + .01)), o = bogen(Math.max(0, t - .01)), dx = q[0] - o[0], dy = q[1] - o[1], l = Math.hypot(dx, dy); return [p[0] + .03, p[1], t > .99 ? 0 : Math.max(0, p[0] + dy / l * .36), t > .99 ? p[1] + .5 : p[1] - dx / l * .36]; };

function schild(zeilen, w, h, grund = '#2f2a22', farbe = '#f3ead6') {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const g = c.getContext('2d'); g.fillStyle = grund; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = farbe; g.lineWidth = 5; g.strokeRect(14, 14, c.width - 28, c.height - 28); g.fillStyle = farbe; g.textAlign = 'center'; g.textBaseline = 'middle';
  let y = 0; const sum = zeilen.reduce((s, z) => s + z[1] * 1.25, 0); y = (c.height - sum) / 2; for (const [t, px, f] of zeilen) { g.font = `${f ?? '700'} ${px}px "Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif`; g.fillText(t, c.width / 2, y + px * .62, c.width - 50); y += px * 1.25; }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** Bühne mit Drehtür. -> { st, tuer, hand…, update(dt, wind) , frei() } */
export function baueBuehne(wette = false) {
  const st = new THREE.Group(), tuer = new THREE.Group(), b = new Bau(), d = new Bau(), muell = []; st.add(tuer);
  // Türblatt: Spitzbogen aus Eichenbohlen, beide Seiten gleich
  const sh = new THREE.Shape(); sh.moveTo(-TUER.hw, .03); sh.lineTo(TUER.hw, .03); sh.lineTo(TUER.hw, TUER.eck); sh.quadraticCurveTo(TUER.hw, 3.95, 0, TUER.first); sh.quadraticCurveTo(-TUER.hw, 3.95, -TUER.hw, TUER.eck); sh.closePath();
  d.add('wood', new THREE.ExtrudeGeometry(sh, { depth: TUER.dick, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -TUER.dick / 2), '#7d5636');
  for (const s of [1, -1]) { const z = s * (TUER.dick / 2 + .008);
    d.add('metal', kiste(.028, 2.9, .012), '#3a2a1c', [0, 1.5, z]); // Fuge
    for (const y of [.08, .97, 1.85, 2.8]) d.add('darkwood', kiste(3.56, .045, .02), '#6a4a30', [0, y, z]); // Querleisten, liegen in den Lücken
    for (const y of [.53, 1.41, 2.29]) for (const e of [1, -1]) { d.add('metal', kiste(.62, .075, .016), '#33353a', [e * 1.46, y, z + s * .002]); d.add('metal', new THREE.CylinderGeometry(.07, .07, .016, 12).rotateX(Math.PI / 2), '#33353a', [e * 1.13, y, z + s * .002]); }
    d.add('metal', kiste(.15, .34, .02), '#45474c', [0, 1.42, z + s * .004]); d.add('metal', new THREE.TorusGeometry(.055, .013, 6, 14), '#6d6f74', [0, 1.34, z + s * .022]); d.add('metal', new THREE.SphereGeometry(.022, 8, 6), '#6d6f74', [0, 1.4, z + s * .02]);
    for (const y of [.08, .97, 1.85, 2.8]) for (let i = 0; i < 9; i++) { const x = (i - 4) * .43; if (Math.abs(x) > .01) d.add('metal', new THREE.SphereGeometry(.02, 7, 4), '#4b4d52', [x, y, z + s * .012], [0, 0, 0], [1, 1, .6]); }
    // Bogenfeld: geschnitzte Rosette
    d.add('darkwood', new THREE.TorusGeometry(.42, .035, 6, 28), '#5d402a', [0, 3.42, z]); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; d.add('darkwood', new THREE.TorusGeometry(.13, .022, 5, 14), '#5d402a', [Math.sin(a) * .23, 3.42 + Math.cos(a) * .23, z]); } d.add('gold', new THREE.SphereGeometry(.07, 12, 8), '#d9ae4a', [0, 3.42, z], [0, 0, 0], [1, 1, .4]);
  }
  d.add('metal', new THREE.CylinderGeometry(.09, .12, .1, 12), '#3a3c40', [0, -.02, 0]); d.fertig(tuer, { wood: { local: true, strength: 1.2 } });
  // Steinrahmen (steht fest, die Tür dreht sich darin)
  for (const s of [1, -1]) { for (let i = 0; i < 6; i++) b.add('sandstone', kiste(rnd(.33, .36), .488, .56), ton('#d2bb95', .07), [s * 2.02, .25 + i * .492, 0]); b.add('sandstone', kiste(.46, .12, .66), '#c4ab82', [s * 2.02, .06, 0]); b.add('sandstone', kiste(.46, .11, .66), '#c4ab82', [s * 2.02, 2.98, 0]);
    for (let i = 0; i < 7; i++) { const a = rand(i / 7), e = rand((i + 1) / 7), k = new THREE.Shape([[a[0] - .02, a[1]], [a[2], a[3]], [e[2], e[3]], [e[0] - .02, e[1]]].map(([x, y]) => new THREE.Vector2(s * x, y))); b.add('sandstone', new THREE.ExtrudeGeometry(k, { depth: .56 + (i % 2) * .03, bevelEnabled: false }).translate(0, 0, -.28 - (i % 2) * .015), ton('#d2bb95', .09)); }
    b.add('sandstone', new THREE.ConeGeometry(.13, .62, 4), '#c9b189', [s * 2.02, 3.36, 0], [0, Math.PI / 4, 0]); b.add('sandstone', new THREE.SphereGeometry(.07, 8, 6), '#c9b189', [s * 2.02, 3.7, 0]); }
  b.add('sandstone', kiste(.3, .5, .64), '#c4ab82', [0, 4.6, 0]); b.add('sandstone', new THREE.ConeGeometry(.16, .5, 4), '#c9b189', [0, 5.08, 0], [0, Math.PI / 4, 0]);
  // Podest
  for (let i = 0; i < 9; i++) b.add('wood', kiste(4.96, .05, .3), ton('#a98558', .1), [0, -.026, -.95 + i * .312], [0, 0, 0]);
  b.add('darkwood', kiste(4.9, .75, .05), '#5b4029', [0, -.42, 1.66]); for (const s of [1, -1]) b.add('darkwood', kiste(.05, .75, 2.75), '#5b4029', [s * 2.45, -.42, .28]); for (const s of [1, -1]) b.add('wood', kiste(.5, .17, .5), '#a98558', [s * 2.72, -.27, .55]);
  // Nageleimer, Papierstapel, Kleistereimer
  b.add('metal', new THREE.CylinderGeometry(.15, .115, .26, 16, 1, false), '#8f979c', [-1.86, .13, .62]); for (let i = 0; i < 16; i++) b.add('metal', new THREE.CylinderGeometry(.006, .006, .14, 5), '#c9ced2', [-1.86 + rnd(-.09, .09), .28 + rnd(0, .05), .62 + rnd(-.09, .09)], [rnd(-1, 1), 0, rnd(-1, 1)]);
  for (let i = 0; i < 7; i++) b.add('white', kiste(.42, .022, .32), ton('#eee3c8', .05), [1.86 + rnd(-.015, .015), .012 + i * .023, .62], [0, rnd(-.14, .14), 0]);
  // Masten, Leinen, Schilder
  for (const s of [1, -1]) { b.add('darkwood', new THREE.CylinderGeometry(.045, .055, 4.4, 9), '#6a4a30', [s * 4.05, 1.6, -.55]); b.add('gold', new THREE.SphereGeometry(.08, 10, 8), '#d9ae4a', [s * 4.05, 3.85, -.55]); b.add('darkwood', kiste(1.5, .05, .05), '#6a4a30', [s * 3.35, 2.98, -.55]); for (const e of [.42, -.42]) b.add('metal', new THREE.CylinderGeometry(.008, .008, .16, 5), '#33353a', [s * 3.32 + e, 2.88, -.55]); }
  const teile = b.fertig(st, { sandstone: { local: true } }); teile.wood.castShadow = false;
  const tafel = [schild([['ÜBUNGSTÜR', 74], ['Die echte ist aus Bronze.', 40, '500'], ['(Ja, wir haben’s probiert.)', 34, 'italic 500']], 1.16, .56), schild([['NAGELAUSGABE', 62], ['Meinung: frei', 44, '500'], ['Nagel: 5 Cent', 44, '500']], 1.16, .56, '#5e2119')];
  const schilder = [1, -1].map((s, i) => { const m = new THREE.Mesh(kiste(1.06, .53, .035), [0, 0, 0, 0, 1, 0].map((k) => k ? new THREE.MeshStandardMaterial({ map: tafel[i], roughness: .8 }) : mat('darkwood'))); m.geometry.translate(0, -.265, 0); m.position.set(s * 3.32, 2.81, -.55); m.castShadow = true; st.add(m); muell.push(tafel[i], m.material[4]); return m; });
  // Schildchen am Rahmen auf Höhe der obersten Reihe: Dort zählt es mehr
  if (wette) { const t = schild([['+50 %', 128, '800']], .33, .15, '#8f2f22', '#ffe7a8'), m = new THREE.MeshStandardMaterial({ map: t, roughness: .8 }), geo = kiste(.33, .15, .03); muell.push(t, m); for (const s of [1, -1]) { const p = new THREE.Mesh(geo, [0, 0, 0, 0, 1, 0].map((k) => k ? m : mat('darkwood'))); p.position.set(s * 2.02, 2.29, .3); p.rotation.z = s * -.05; p.castShadow = true; st.add(p); } }
  // Wimpelkette (zeigt den Wind) und Fahnen am Rahmen
  const wim = new THREE.BufferGeometry(); wim.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-.09, 0, 0, .09, 0, 0, 0, -.24, 0]), 3)); wim.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]), 3));
  const wm = new THREE.MeshStandardMaterial({ color: '#fff', roughness: .9, side: THREE.DoubleSide }), wimpel = new THREE.InstancedMesh(wim, wm, 20), farben = ['#b5392b', '#f3ead6', '#2f6f73', '#d9a441']; muell.push(wm, wimpel);
  const wp = []; for (const s of [1, -1]) for (let i = 0; i < 10; i++) { const t = (i + .5) / 10; wp.push([s * (2.1 + t * 1.93), 3.42 + t * .3 - Math.sin(t * Math.PI) * .3, -.05 - t * .48, rnd(6.28)]); wimpel.setColorAt(wp.length - 1, C.set(farben[i % 4])); }
  wimpel.frustumCulled = false; st.add(wimpel); const leine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(wp.slice(0, 10).map((p) => new THREE.Vector3(p[0], p[1], p[2]))), new THREE.LineBasicMaterial({ color: '#4a4036' })), l2 = new THREE.Line(new THREE.BufferGeometry().setFromPoints(wp.slice(10).map((p) => new THREE.Vector3(p[0], p[1], p[2]))), leine.material); st.add(leine, l2); muell.push(leine.material);
  const hahn = new THREE.Group(), hb = new Bau(); hb.add('gold', kiste(.5, .02, .02), '#d9ae4a').add('gold', new THREE.ConeGeometry(.06, .16, 8), '#d9ae4a', [.32, 0, 0], [0, 0, -Math.PI / 2]).add('gold', new THREE.SphereGeometry(.11, 12, 8), '#d9ae4a', [0, .14, 0], [0, 0, 0], [1.2, 1, .4]).add('gold', new THREE.SphereGeometry(.05, 8, 6), '#d9ae4a', [.12, .25, 0]).add('gold', new THREE.ConeGeometry(.12, .24, 6), '#d9ae4a', [-.16, .22, 0], [0, 0, .9], [1, 1, .3]).add('gold', new THREE.CylinderGeometry(.012, .012, .4, 6), '#d9ae4a', [0, -.15, 0]); hb.fertig(hahn); hahn.position.set(0, 5.45, 0); st.add(hahn);
  let t = 0, dreh = 0;
  return { st, tuer, muell, teile,
    update(dt, wind) { t += dt * (1 + Math.abs(wind) * 3); const w = wind + Math.sin(t * .7) * .08;
      for (let i = 0; i < wp.length; i++) { const p = wp[i], k = w * 1.15 + Math.sin(t * 5 + p[3]) * (.1 + Math.abs(w) * .22); wimpel.setMatrixAt(i, M.compose(P.set(p[0], p[1], p[2]), Q.setFromEuler(EU.set(Math.cos(t * 4 + p[3]) * (.12 + Math.abs(w) * .35), 0, k)), S.set(1, 1, 1))); } wimpel.instanceMatrix.needsUpdate = true;
      schilder.forEach((m, i) => { m.rotation.x = Math.sin(t * 2.1 + i * 2) * (.02 + Math.abs(w) * .22); m.rotation.z = Math.sin(t * 1.7 + i) * (.01 + Math.abs(w) * .05); }); dreh += ((w > 0 ? 0 : Math.PI) - dreh) * Math.min(1, dt * 2.5); hahn.rotation.y = dreh + Math.sin(t * 3) * .1; },
  };
}

// --- Papier ---
/** Umbruch; zu lange Wörter trennen am weichen Trennstrich oder Bindestrich */
const zeilen = (g, text, breite) => { const r = [], w = text.split(' '), ohne = (t) => t.replaceAll('\u00ad', ''), passt = (t) => g.measureText(ohne(t)).width <= breite; let z = '';
  for (let i = 0; i < w.length; i++) { const n = z ? z + ' ' + w[i] : w[i]; if (passt(n)) { z = n; continue; } if (!passt(w[i])) { const t = w[i].split(/\u00ad|(?<=-)/); let k = t.length - 1; for (; k > 0; k--) { const a = t.slice(0, k).join(''), b = (z ? z + ' ' : '') + a + (a.endsWith('-') ? '' : '-'); if (passt(b)) { r.push(ohne(b)); w[i--] = t.slice(k).join('\u00ad'); z = ''; break; } } if (k > 0) continue; }
    if (z) { r.push(ohne(z)); z = ''; if (!passt(w[i])) { i--; continue; } } z = w[i]; if (!passt(z)) { r.push(ohne(z)); z = ''; } }
  if (z) r.push(ohne(z)); return r; };
const BUCH = '"Iowan Old Style","Palatino Linotype",Palatino,"Book Antiqua",Georgia,serif', FETT = '"Avenir Next Condensed","HelveticaNeue-CondensedBlack","Roboto Condensed","Arial Narrow",Impact,sans-serif';
function satz(g, text, font, px, breite, hoehe, x, y, farbe) { let l; for (; px > 14; px -= 2) { g.font = font.replace('#', px); l = zeilen(g, text, breite); if (l.length * px * 1.16 <= hoehe && l.every((s) => g.measureText(s).width <= breite)) break; } g.fillStyle = farbe; g.textAlign = 'center'; g.textBaseline = 'middle'; l.forEach((s, i) => g.fillText(s, x, y + (i - (l.length - 1) / 2) * px * 1.16)); }
/** o: {nr, text, gold, plakat:[gross, klein, grund, schrift], gross} */
export function blattBild(o) {
  const W = o.gross ? 560 : 330, H = W * BLATT.h / BLATT.w | 0, c = document.createElement('canvas'), k = W / 330; c.width = W; c.height = H; const g = c.getContext('2d');
  if (o.plakat) { const [a, b, bg, fg] = o.plakat; g.fillStyle = bg; g.fillRect(0, 0, W, H); g.save(); g.globalAlpha = .16; g.fillStyle = fg; g.beginPath(); g.arc(W * .5, H * .62, W * .42, 0, 7); g.fill(); g.restore(); g.fillStyle = fg; g.fillRect(0, H * .4, W, 5); g.save(); g.translate(W / 2, H * .23); g.rotate(-.07); satz(g, a, `900 #px ${FETT}`, 92, W - 26, H * .34, 0, 0, fg); g.restore(); satz(g, b, `700 #px ${FETT}`, 48, W - 50, H * .46, W / 2, H * .68, fg); }
  else { const v = g.createLinearGradient(0, 0, W, H); if (o.gold) { v.addColorStop(0, '#fff2b8'); v.addColorStop(.5, '#f0c95a'); v.addColorStop(1, '#ffe9a0'); } else { v.addColorStop(0, '#f7eed6'); v.addColorStop(1, '#eadcb8'); } g.fillStyle = v; g.fillRect(0, 0, W, H);
    g.globalAlpha = .07; g.fillStyle = '#5b3a12'; for (let i = 0; i < 60; i++) g.fillRect(rnd(W), rnd(H), rnd(3, 26) * k, 1); g.globalAlpha = 1;
    g.strokeStyle = o.gold ? '#8a5a10' : '#2a211a'; g.lineWidth = 4 * k; g.strokeRect(14 * k, 14 * k, W - 28 * k, H - 28 * k); g.lineWidth = 1.5 * k; g.strokeRect(21 * k, 21 * k, W - 42 * k, H - 42 * k);
    g.fillStyle = '#8f2f22'; g.font = `700 ${62 * k}px ${BUCH}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(o.nr + '.', W / 2, 98 * k); g.fillStyle = '#2a211a'; for (const s of [1, -1]) { g.fillRect(W / 2 + s * 86 * k - 28 * k, 98 * k, 56 * k, 2.5 * k); g.beginPath(); g.arc(W / 2 + s * 86 * k, 99 * k, 5 * k, 0, 7); g.fill(); }
    satz(g, o.text, `700 #px ${BUCH}`, o.gross ? 74 : 40, W - 60 * k, H - 180 * k, W / 2, H * .625, '#1d1713');
    if (o.gold) { g.fillStyle = '#a4271c'; g.beginPath(); for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, r = (i % 2 ? 23 : 28) * k; g.lineTo(W - 46 * k + Math.cos(a) * r, H - 46 * k + Math.sin(a) * r); } g.fill(); g.fillStyle = '#e8a08f'; g.font = `700 ${26 * k}px ${BUCH}`; g.fillText('×' + (o.mal ?? 3), W - 46 * k, H - 45 * k); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const rueck = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nif ( ! gl_FrontFacing ) diffuseColor.rgb = vec3( .74, .68, .52 );'); };
/** Ein biegsames Blatt: mesh, biegen(art, t, wind) */
export class Blatt {
  constructor(o) {
    this.o = o; this.k = o.gross ? 1.85 : 1; const w = BLATT.w * this.k, h = BLATT.h * this.k; this.geo = new THREE.PlaneGeometry(w, h, 5, 7); this.tex = blattBild(o); this.m = new THREE.MeshStandardMaterial({ map: this.tex, roughness: .93, side: THREE.DoubleSide, emissive: o.gold ? '#6a4300' : '#000000', emissiveIntensity: .5 }); this.m.defines = { ...this.m.defines, TROCKEN: '' }; // auf fliegendem Papier und warmen Händen bleibt kein Schnee liegen
    this.m.onBeforeCompile = rueck; this.m.customProgramCacheKey = () => 'thesenblatt';
    this.mesh = new THREE.Mesh(this.geo, this.m); this.mesh.castShadow = this.mesh.receiveShadow = true; this.ur = this.geo.attributes.position.array.slice(); this.f = rnd(20); this.w = w; this.h = h; this.ny = this.h / 2 - .09 * this.k; this.ruhig = false;
  }
  /** art: 'flug' | 'hand' | 'lose' (nur ein Nagel, halb drin) | 'fest'; locker 0..1 */
  biegen(art, t, wind = 0, locker = 0) {
    const a = this.geo.attributes.position, p = a.array, u = this.ur, W = Math.abs(wind), f = this.f; if (art === 'fest' && W < .03 && this.ruhig) return; this.ruhig = art === 'fest' && W < .03;
    for (let i = 0; i < p.length; i += 3) { const x = u[i], y = u[i + 1]; let z, dx = 0;
      if (art === 'flug') z = Math.sin(x * 5 + t * 5 + f) * .06 + Math.sin(y * 5.5 - t * 6.3 + f) * .075 + x * y * .25 * Math.sin(t * 2.2 + f);
      else { const d = Math.max(0, this.ny - y) / this.h, s = Math.abs(x) / this.w * 2; // Abstand unter dem Nagel
        if (art === 'hand') z = d * d * (.1 + W * .5) + Math.sin(t * 7 + d * 6 + f) * d * (.02 + W * .13) + s * s * .02;
        else if (art === 'lose') { z = .015 + d * d * (.12 + W * .75) + Math.sin(t * (9 + W * 9) + d * 6 + x * 3 + f) * d * (.03 + W * .17) * (.4 + locker) + s * s * .035; dx = Math.sin(t * 3 + f) * d * .03 * (1 + W * 3); }
        else z = d * d * .018 + s * s * d * .02 + W * Math.max(0, d - .25) * (.03 + .045 * Math.sin(t * 16 + x * 5 + f)); }
      p[i] = x + dx; p[i + 1] = y; p[i + 2] = z * (this.k > 1 ? 1.2 : 1); }
    a.needsUpdate = true; this.geo.computeVertexNormals();
  }
  weg() { this.mesh.removeFromParent(); this.geo.dispose(); this.tex.dispose(); this.m.dispose(); }
}

export function nagelBau() { const b = new Bau(); b.add('metal', new THREE.CylinderGeometry(.012, .007, .2, 7).rotateX(Math.PI / 2), '#8b9197', [0, 0, 0]).add('metal', new THREE.SphereGeometry(.036, 14, 8), '#4d525a', [0, 0, .098], [0, 0, 0], [1, 1, .42]); return b; }
/** Nagel: Spitze bei z = 0, Kopf bei 0,2 */
export function nagel(krumm = false) { const g = new THREE.Group(); if (!krumm) { const b = nagelBau(); b.fertig(g); g.children[0].geometry.translate(0, 0, .1); } else { const b = new Bau(); glied(b, 'metal', '#b9bec3', [[0, 0, 0], [0, 0, .05], [.035, -.01, .085], [.085, -.035, .095]], [.009, .011, .012, .012], 7); b.add('metal', new THREE.CylinderGeometry(.036, .032, .016, 12), '#4d525a', [.098, -.042, .097], [0, 0, -1.15]); b.fertig(g); } for (const m of g.children) m.receiveShadow = false; return g; }

// --- Hände ---
const HAUT = '#e3ae88', HAUT2 = '#d99c78', KUPPE = '#f3cdb2';
function finger(b, p, r) { glied(b, 'skin', HAUT, p, r); const e = p[p.length - 1], a = p[p.length - 2], w = Math.atan2(e[0] - a[0], e[1] - a[1]); b.add('skin', new THREE.SphereGeometry(r[r.length - 1] * .8, 8, 6), KUPPE, [e[0] - Math.sin(w) * .004, e[1] - Math.cos(w) * .004, e[2] + r[r.length - 1] * .62], [0, 0, -w], [.78, 1.05, .45]); }
const trocken = (m) => { m.defines = { ...m.defines, TROCKEN: '' }; return m; }, hautMat = () => trocken(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72 }));
function handflaeche(b) { b.add('skin', new THREE.SphereGeometry(.1, 16, 12), HAUT, [-.004, .115, 0], [0, 0, 0], [.92, 1.12, .42]); b.add('skin', new THREE.SphereGeometry(.07, 12, 8), HAUT2, [.045, .075, -.006], [0, 0, -.5], [.75, 1.15, .6]); glied(b, 'skin', HAUT, [[-.004, -.09, .01], [-.002, .05, .002]], [.052, .058], 12); for (const x of [-.063, -.021, .021, .062]) b.add('skin', new THREE.SphereGeometry(.026, 9, 7), HAUT2, [x, .198 - Math.abs(x) * .16, .016], [0, 0, 0], [1, .9, .8]); }
/** linke Hand: Ursprung = Nagelpunkt zwischen Daumen und Zeigefinger; .griff / .offen, .daumen (schwillt an) */
export function linkeHand() {
  const root = new THREE.Group(), in_ = new THREE.Group(), m = hautMat(), mk = (f) => { const g = new THREE.Group(), b = new Bau(); f(b); b.fertig(g, { skin: m }); in_.add(g); return g; }, off = [-.152, -.262, 0];
  const griff = mk((b) => { handflaeche(b); finger(b, [[-.063, .185, .004], [-.07, .236, .03], [-.052, .238, -.012]], [.023, .022, .019]); finger(b, [[-.021, .2, .006], [-.022, .262, .036], [-.004, .262, -.01]], [.026, .025, .021]); finger(b, [[.021, .2, .006], [.03, .268, .042], [.052, .262, -.004]], [.026, .025, .021]); finger(b, [[.06, .19, .008], [.096, .262, .062], [.14, .288, .05]], [.026, .023, .019]); });
  const offen = mk((b) => { handflaeche(b); finger(b, [[-.063, .19, 0], [-.105, .25, .01], [-.135, .3, -.02]], [.021, .019, .016]); finger(b, [[-.021, .2, 0], [-.04, .295, .016], [-.05, .362, -.018]], [.024, .021, .018]); finger(b, [[.021, .2, .002], [.026, .3, .018], [.032, .375, -.016]], [.025, .022, .019]); finger(b, [[.062, .19, .004], [.094, .278, .018], [.12, .345, -.012]], [.025, .022, .019]); });
  const dm = m.clone(), daumen = new THREE.Group(), db = new Bau(); finger(db, [[0, 0, 0], [.062, .085, .035], [.072, .165, .035]], [.032, .027, .023]); db.fertig(daumen, { skin: dm }); daumen.position.set(.07, .07, 0); in_.add(daumen);
  const pb = new Bau(), pflaster = new THREE.Group(); pb.add('fabric', new THREE.CylinderGeometry(.031, .031, .05, 12), '#f0d9b4', [.067, .13, .035], [.0, 0, -.12]); pb.add('fabric', kiste(.026, .03, .008), '#fff6e4', [.067, .13, .066]); pb.fertig(pflaster); pflaster.visible = false; daumen.add(pflaster);
  in_.position.set(...off); root.add(in_); root.traverse((o) => { if (o.isMesh) o.receiveShadow = false; }); offen.visible = true; griff.visible = false;
  return { root, in_, griff, offen, daumen, dm, pflaster, mats: [m, dm], pose(p) { griff.visible = p === 'griff'; offen.visible = p !== 'griff'; daumen.rotation.z = p === 'griff' ? 0 : -.42; } };
}
/** Hammer mit Faust: Ursprung in der Faust, Stiel nach +y, Schlagfläche nach -z auf Höhe .len */
export function hammerHand() {
  const root = new THREE.Group(), b = new Bau(), m = hautMat(), L = .6;
  b.add('wood', new THREE.CylinderGeometry(.021, .027, .8, 10), '#c79a5e', [0, L / 2 - .08, 0]); b.add('paint', new THREE.CylinderGeometry(.031, .033, .27, 10), '#b5392b', [0, 0, 0]); b.add('paint', new THREE.SphereGeometry(.036, 10, 6), '#b5392b', [0, -.14, 0], [0, 0, 0], [1, .6, 1]);
  b.add('metal', kiste(.066, .078, .1), '#7f878d', [0, L, -.01]); b.add('metal', new THREE.CylinderGeometry(.034, .034, .06, 12).rotateX(Math.PI / 2), '#7f878d', [0, L, -.08]); b.add('metal', new THREE.CylinderGeometry(.052, .048, .05, 14).rotateX(Math.PI / 2), '#aeb6bb', [0, L, -.125]);
  for (const s of [1, -1]) glied(b, 'metal', '#7f878d', [[s * .016, L + .004, .03], [s * .024, L - .002, .09], [s * .03, L - .035, .15], [s * .034, L - .085, .18]], [.027, .023, .016, .007], 7);
  for (let i = 0; i < 4; i++) { const y = -.075 + i * .05; b.add('skin', new THREE.TorusGeometry(.05, .0245, 7, 12, 4.4).rotateX(Math.PI / 2).rotateY(-.9), i % 2 ? HAUT : HAUT2, [0, y, 0]); b.add('skin', new THREE.SphereGeometry(.028, 9, 7), HAUT, [.048, y, .028]); }
  b.add('skin', new THREE.SphereGeometry(.09, 14, 10), HAUT, [.052, -.004, .034], [0, .5, 0], [.62, 1.16, .74]); glied(b, 'skin', HAUT, [[.058, .055, .05], [.018, .1, .062], [-.016, .145, .046]], [.031, .027, .023]); glied(b, 'skin', HAUT, [[.07, -.02, .05], [.13, -.1, .1]], [.056, .05], 12);
  b.fertig(root, { skin: m, wood: { dry: true }, paint: { dry: true }, metal: { dry: true } }); root.traverse((o) => { if (o.isMesh) o.receiveShadow = false; }); return { root, len: L, face: .15, mats: [m] };
}
/** Ärmel, der zum Bildrand hin ausläuft; stelle(von, richtung) */
export function aermel(farbe = '#2c5f7c') {
  const g = new THREE.CylinderGeometry(.135, .072, 1, 14, 8, true).translate(0, .5, 0), n = g.attributes.position, c = new Float32Array(n.count * 4), A = new THREE.Color(farbe), B = A.clone().multiplyScalar(.72); for (let i = 0; i < n.count; i++) { const y = n.getY(i), k = y < .1 ? B : A, f = Math.max(0, Math.min(1, (1 - y) / .62)); c.set([k.r, k.g, k.b, f * f * (3 - 2 * f)], i * 4); const w = 1 + Math.sin(y * 38) * .035; n.setX(i, n.getX(i) * w); n.setZ(i, n.getZ(i) * w); } g.setAttribute('color', new THREE.BufferAttribute(c, 4)); g.computeVertexNormals();
  const m = trocken(new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, roughness: .95, side: THREE.DoubleSide })), mesh = new THREE.Mesh(g, m); mesh.renderOrder = 3; const d = new THREE.Vector3();
  return { mesh, m, stelle(x, y, z, dx, dy, dz, l = .95) { mesh.position.set(x, y, z); mesh.quaternion.setFromUnitVectors(Y, d.set(dx, dy, dz).normalize()); mesh.scale.set(1, l, 1); } };
}

/** Schwan Martin: fliegt nach +x, Ursprung Körpermitte. fluegel(phase) */
export function schwan() {
  const g = new THREE.Group(), b = new Bau(), W = '#f7f5ee', m = new THREE.MeshStandardMaterial({ color: '#fff', vertexColors: true, roughness: .85, side: THREE.DoubleSide });
  b.add('w', new THREE.SphereGeometry(.24, 16, 12), W, [0, 0, 0], [0, 0, .06], [1.75, .86, .9]); b.add('w', new THREE.ConeGeometry(.15, .36, 10), W, [-.5, .05, 0], [0, 0, 1.35], [1, 1, .6]); glied(b, 'w', W, [[.3, .06, 0], [.5, .15, 0], [.72, .17, 0], [.92, .2, 0]], [.13, .08, .06, .058]); b.add('w', new THREE.SphereGeometry(.085, 12, 9), W, [.99, .21, 0], [0, 0, 0], [1.25, .95, .85]);
  b.add('o', new THREE.ConeGeometry(.045, .19, 9), '#e8792b', [1.16, .185, 0], [0, 0, -1.68]); b.add('o', new THREE.SphereGeometry(.03, 8, 6), '#1a1a1a', [1.075, .225, 0]); for (const s of [1, -1]) { b.add('o', new THREE.SphereGeometry(.013, 7, 5), '#141414', [1.03, .235, s * .068]); b.add('o', new THREE.SphereGeometry(.05, 8, 5), '#33312e', [-.52, -.1, s * .07], [0, 0, 0], [1.9, .35, .8]); }
  b.fertig(g, { w: m, o: m });
  const fl = [1, -1].map((s) => { const a = new THREE.Group(), e = new THREE.Group(), blatt = (l, w, sp) => { const v = [], n = 8; for (let i = 0; i <= n; i++) { const t = i / n, c = w * (1 - t * sp), b0 = .16 * Math.sin(t * 2.4); v.push(c * .42 - t * .1, b0 * .35, s * t * l, -c * .58 - t * .1 - (i % 2) * .035, b0 * .2, s * t * l); } const ix = []; for (let i = 0; i < n; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); q.setAttribute('color', new THREE.Float32BufferAttribute(v.map(() => .95), 3)); q.setIndex(ix); q.computeVertexNormals(); const k = new THREE.Mesh(q, m); k.castShadow = true; return k; };
    a.position.set(.08, .1, s * .16); a.add(blatt(.55, .46, .12)); e.position.set(-.1, .035, s * .55); e.add(blatt(.62, .4, .72)); a.add(e); g.add(a); return [a, e, s]; });
  return { root: g, m, fluegel(p) { const h = Math.sin(p); for (const [a, e, s] of fl) { a.rotation.x = -s * (h * .75 + .12); e.rotation.x = -s * (Math.sin(p - .9) * .6); } } };
}

// --- Teilchen: Funken, Holzstaub, Konfetti, Federn, Laub, Papierfetzen ---
export class Teilchen {
  constructor(n = 260) { const g = new THREE.PlaneGeometry(1, 1); this.m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }); this.mesh = new THREE.InstancedMesh(g, this.m, n); this.mesh.frustumCulled = false; this.p = Array.from({ length: n }, () => ({ l: 0 })); this.i = 0; for (let i = 0; i < n; i++) { this.mesh.setMatrixAt(i, M.makeScale(0, 0, 0)); this.mesh.setColorAt(i, C.set('#fff')); } }
  neu(x, y, z, vx, vy, vz, o) { const p = this.p[this.i], i = this.i; this.i = (this.i + 1) % this.p.length; Object.assign(p, { x, y, z, vx, vy, vz, l: o.l ?? .6, L: o.l ?? .6, g: o.g ?? 4, d: o.d ?? 1.2, s: o.s ?? .03, h: o.h ?? 1, a: rnd(6), b: rnd(6), wa: rnd(-1, 1) * (o.w ?? 9), wb: rnd(-1, 1) * (o.w ?? 9), wind: o.wind ?? 0 }); this.mesh.setColorAt(i, C.set(o.c)); this.mesh.instanceColor.needsUpdate = true; }
  update(dt, wind) { for (let i = 0; i < this.p.length; i++) { const p = this.p[i]; if (p.l <= 0) { if (p.tot) continue; p.tot = true; this.mesh.setMatrixAt(i, M.makeScale(0, 0, 0)); continue; } p.tot = false; p.l -= dt; const d = Math.exp(-p.d * dt); p.vx = p.vx * d + wind * p.wind * dt; p.vz *= d; p.vy = p.vy * d - p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < .02 && p.vy < 0 && Math.abs(p.x) < 2.4) { p.y = .02; p.vy *= -.25; p.vx *= .6; } p.a += p.wa * dt; p.b += p.wb * dt; const s = p.s * Math.min(1, p.l / p.L * 3); this.mesh.setMatrixAt(i, M.compose(P.set(p.x, p.y, p.z), Q.setFromEuler(EU.set(p.a, p.b, p.a * .7)), S.set(s, s * p.h, s))); } this.mesh.instanceMatrix.needsUpdate = true; }
  funken(x, y, z, n = 18, k = 1) { for (let i = 0; i < n; i++) { const a = rnd(6.28), v = rnd(1, 3.4) * k; this.neu(x, y, z, Math.cos(a) * v, Math.sin(a) * v, rnd(.3, 2.2), { l: rnd(.25, .6), s: rnd(.018, .045), c: ['#fff3b0', '#ffd257', '#ff9d2e', '#ffffff'][i & 3], g: 6, d: 3 }); } }
  staub(x, y, z, n = 8) { for (let i = 0; i < n; i++) this.neu(x, y, z, rnd(-.9, .9), rnd(-.3, .9), rnd(.2, 1), { l: rnd(.3, .7), s: rnd(.015, .035), c: ['#c39a64', '#9c7444', '#e0c08c'][i % 3], g: 5 }); }
  konfetti(x, y, z, n = 40, k = 1) { for (let i = 0; i < n; i++) this.neu(x + rnd(-.2, .2), y, z, rnd(-2.4, 2.4) * k, rnd(1.6, 4.4) * k, rnd(-.4, 1.5), { l: rnd(1.4, 2.8), s: rnd(.035, .06), h: rnd(.5, 1.6), c: ['#b5392b', '#d9a441', '#2f8f83', '#f3ead6', '#5c86c4', '#e87aa0'][i % 6], g: 2.6, d: 1.5, wind: 3 }); }
  fetzen(x, y, z, farbe, n = 14) { for (let i = 0; i < n; i++) this.neu(x + rnd(-.3, .3), y + rnd(-.36, .36), z, rnd(-1.2, 1.2), rnd(-.2, 1.6), rnd(.3, 1.6), { l: rnd(.8, 1.6), s: rnd(.05, .12), h: rnd(.6, 1.7), c: i % 3 ? farbe : '#f1e9d4', g: 3, d: 2, wind: 4 }); }
  federn(x, y, z, n = 12) { for (let i = 0; i < n; i++) this.neu(x, y, z, rnd(-1.2, 1.2), rnd(0, 1.6), rnd(-.4, .9), { l: rnd(1.4, 2.6), s: rnd(.04, .06), h: 2.6, c: '#ffffff', g: .9, d: 2.2, w: 4, wind: 3 }); }
  laub(wind) { const s = Math.sign(wind) || 1; this.neu(-s * rnd(3.4, 4.4), rnd(-.2, 3.2), rnd(-.5, 1.6), s * rnd(2.5, 5) * (.5 + Math.abs(wind)), rnd(-.4, .9), rnd(-.3, .3), { l: rnd(1.4, 2.4), s: rnd(.05, .085), h: .7, c: ['#c9862d', '#b5532a', '#8d9a3c', '#d9a441'][Math.random() * 4 | 0], g: .5, d: .25, w: 8, wind: 3 }); }
  weg() { this.mesh.dispose(); this.m.dispose(); }
}
