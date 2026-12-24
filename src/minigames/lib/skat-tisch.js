// Alles auf dem Tisch: Holzplatte, 32 Karten als Körper, Schatten, Leuchtrahmen, Bierdeckel, Krüge mit Schaum, Krümel. Koordinaten: Tischmitte = Ursprung, Spieler bei +z, Wolfgang bei -z, Platte auf TH.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bogen, deckel, werkzeug, KW, KH, BOGEN, SPALTEN } from './skat-karten.js';
export const TH = .76, CW = .15, CH = .234, REIHE = .362, ABSTAND = .163; // Platte, Kartenmaß (Seniorenblatt), Lage der Reihen
/** Lage eines Stapels: p 0 Spieler, 1 Wolfgang; i 0..7 von links */
export const platz = (p, i) => ({ x: (i - 3.5) * ABSTAND, z: p ? -REIHE : REIHE });

/** Sammelt eingefärbte Geometrie und macht ein Netz daraus */
export class Satz {
  constructor() { this.l = []; this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.c = new THREE.Color(); }
  add(geo, farbe, p = [0, 0, 0], r = [0, 0, 0], s = 1) {
    const g = geo.index ? geo.toNonIndexed() : geo; if (geo !== g) geo.dispose(); this.m.compose(new THREE.Vector3(...p), this.q.setFromEuler(this.e.set(r[0], r[1], r[2], r[3] ?? 'XYZ')), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s)); g.applyMatrix4(this.m); g.deleteAttribute('uv');
    const n = g.attributes.position.count, a = new Float32Array(n * 3); this.c.set(farbe); for (let i = 0; i < n; i++) this.c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); this.l.push(g); return this;
  }
  netz(mat, schatten = true) { const g = mergeGeometries(this.l); for (const x of this.l) x.dispose(); this.l = []; const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = schatten; return m; }
}
const kasten = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export { kasten };

/** Tischplatte: Dielen, Maserung, Bierringe, Herz mit Jahreszahl */
function platte() {
  const c = document.createElement('canvas'); c.width = 1536; c.height = 832; const g = c.getContext('2d'), W = werkzeug(g, 1962), r = W.r, n = 5, h = 832 / n;
  for (let i = 0; i < n; i++) {
    const y = i * h, t = r(-9, 9); g.fillStyle = `rgb(${146 + t},${101 + t * .8},${62 + t * .6})`; g.fillRect(0, y, 1536, h); g.save(); g.beginPath(); g.rect(0, y, 1536, h); g.clip();
    const ast = [r(150, 1380), y + r(35, h - 35), r(14, 26)], zieh = (x, yy) => { const dx = (x - ast[0]) / 90, dy = yy - ast[1]; return Math.sign(dy || 1) * ast[2] * 1.5 * Math.exp(-dx * dx) * Math.exp(-Math.abs(dy) / 46); };
    for (let k = 0; k < 64; k++) { const y0 = y + r(-4, h + 4), a = r(1.5, 6), f = r(.002, .006), ph = r(0, 6); g.beginPath(); for (let x = -10; x <= 1546; x += 22) { const yy = y0 + Math.sin(x * f + ph) * a; g.lineTo(x, yy + zieh(x, yy)); } g.lineWidth = r(.6, 3.2); g.strokeStyle = r() < .7 ? `rgba(84,50,24,${r(.08, .32)})` : `rgba(214,168,112,${r(.08, .26)})`; g.stroke(); }
    W.kreis(ast[0], ast[1], ast[2], ast[2] * .7, 'rgba(70,40,20,.75)', 0).kreis(ast[0], ast[1], ast[2] * .5, ast[2] * .34, 'rgba(42,24,12,.8)', 0);
    g.restore(); const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, 'rgba(30,16,8,.75)'); q.addColorStop(.035, 'rgba(255,225,180,.13)'); q.addColorStop(.1, 'rgba(0,0,0,0)'); q.addColorStop(.95, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(30,16,8,.8)'); g.fillStyle = q; g.fillRect(0, y, 1536, h);
  }
  for (const [x, y, R] of [[190, 560, 52], [1370, 250, 50], [250, 170, 47], [1210, 690, 53], [905, 420, 46], [560, 395, 50]]) for (let k = 0; k < 3; k++) { g.beginPath(); const a = r(0, 6); g.arc(x + r(-2, 2), y + r(-2, 2), R + r(-3, 3), a, a + r(3.4, 5.8)); g.lineWidth = r(1.5, 5); g.strokeStyle = `rgba(58,32,14,${r(.1, .24)})`; g.stroke(); }
  // eingeritzt: Herz, H + K 1962
  const k = (p, w) => { W.schnitt(p.map((v, i) => v + (i % 2 ? 2 : 1.4)), w, 'rgba(226,182,126,.55)', .5); W.schnitt(p, w, 'rgba(44,24,11,.86)', .5); }; g.save(); g.translate(768, 418); g.scale(.92, .92);
  k([0, 62, -40, 28, -62, -4, -50, -38, -22, -42, 0, -18], 5); k([0, 62, 40, 28, 62, -4, 50, -38, 22, -42, 0, -18], 5); g.font = '700 27px Georgia, serif'; g.textAlign = 'center'; for (const [o, f] of [[1.6, 'rgba(226,182,126,.5)'], [0, 'rgba(44,24,11,.86)']]) { g.fillStyle = f; g.fillText('H + K', o, 2 + o); g.font = '700 21px Georgia, serif'; g.fillText('1962', o, 27 + o); g.font = '700 27px Georgia, serif'; } g.restore();
  const v = g.createRadialGradient(768, 416, 240, 768, 416, 900); v.addColorStop(0, 'rgba(255,220,170,.07)'); v.addColorStop(1, 'rgba(25,12,5,.34)'); g.fillStyle = v; g.fillRect(0, 0, 1536, 832); return c;
}
/** Kartenkörper: Vorderseite oben (+y), oberer Rand nach -z, runde Ecken, Rückseite unten, helle Kante */
function kartenform(c) {
  const n = 5, R = .0105, d = .0011, P = []; for (const [sx, sz, a] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= n; i++) { const w = (a + i / n) * Math.PI / 2; P.push([sx * (CW / 2 - R) + Math.cos(w) * R, sz * (CH / 2 - R) + Math.sin(w) * R]); }
  const pos = [], nor = [], uv = [], U = (feld, x, z) => [((feld % SPALTEN) + .5 + x / CW * .985) * KW / BOGEN, 1 - ((feld / SPALTEN | 0) + .5 + z / CH * .985) * KH / BOGEN], tri = (y, ny, feld, a, b, sp) => { for (const [x, z] of ny > 0 ? [[0, 0], b, a] : [[0, 0], a, b]) { pos.push(x, y, z); nor.push(0, ny, 0); uv.push(...U(feld, x * sp, z)); } };
  const weiss = [(1.5 * KW) / BOGEN, 1 - 4.5 * KH / BOGEN];
  for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; tri(d, 1, c, a, b, 1); tri(-d, -1, 32, a, b, -1); const nx = (a[0] + b[0]), nz = (a[1] + b[1]), l = Math.hypot(nx, nz) || 1; for (const [q, y] of [[a, d], [b, d], [a, -d], [b, d], [b, -d], [a, -d]]) { pos.push(q[0], y, q[1]); nor.push(nx / l, 0, nz / l); uv.push(...weiss); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
}
const E = { rein: (t) => t * t, raus: (t) => 1 - (1 - t) ** 3, beide: (t) => t * t * (3 - 2 * t), knall: (t) => t ** 3.2, zurueck: (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2 };

export class Tisch {
  constructor(frei, quality = 1) {
    this.root = new THREE.Group(); this.frei = frei; this.uhr = 0; const tex = (c, o = {}) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; Object.assign(t, o); frei.push(t); return t; }, mat = (o, K = THREE.MeshStandardMaterial) => { const m = new K(o); frei.push(m); return m; }; this.mat = mat; this.tex = tex;
    // Tisch
    const holz = tex(platte()); this.holz = mat({ map: holz, roughness: .62, emissive: '#ffffff', emissiveMap: holz, emissiveIntensity: .05 }); const seite = mat({ color: '#6d4526', roughness: .8 }), top = new THREE.Mesh(kasten(2.08, .055, 1.13), [seite, seite, this.holz, seite, seite, seite]); top.position.y = TH - .0275; top.castShadow = top.receiveShadow = true; this.root.add(top);
    this.bunt = mat({ vertexColors: true, roughness: .8 }); const S = new Satz(); for (const x of [-.82, .82]) { S.add(kasten(.09, .09, .92), '#5b3a21', [x, TH - .1, 0]).add(kasten(.1, .7, .1), '#64401f', [x, .35, -.33]).add(kasten(.1, .7, .1), '#64401f', [x, .35, .33]).add(kasten(.12, .08, .98), '#553519', [x, .04, 0]); } S.add(kasten(1.6, .1, .05), '#5b3a21', [0, .3, 0]); this.root.add(S.netz(this.bunt));
    // Karten
    const blatt = tex(bogen(), { generateMipmaps: true }); this.blatt = blatt; this.karten = []; for (let c = 0; c < 32; c++) { const m = new THREE.Mesh(kartenform(c), mat({ map: blatt, roughness: .5, emissive: '#ffffff', emissiveMap: blatt, emissiveIntensity: .12 })); m.receiveShadow = true; m.rotation.order = 'YXZ'; m.visible = false; m.userData = { c, x: 0, y: TH, z: 0, ry: 0, tx: 0, fl: 0, weg: null, ton: 1, zielton: 1 }; this.root.add(m); this.karten.push(m); }
    // weiche Schatten unter Karten, Leuchtrahmen
    const bild = (f, w = 128, h = 192) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
    const sch = bild((g, w, h) => { g.shadowColor = 'rgba(0,0,0,1)'; g.shadowBlur = 15; g.shadowOffsetX = 400; g.fillStyle = '#000'; g.fillRect(24 - 400, 26, w - 48, h - 52); }), schein = bild((g, w, h) => { for (const [b, a] of [[16, .8], [9, .9], [4, 1]]) { g.shadowColor = `rgba(255,196,64,${a})`; g.shadowBlur = b; g.shadowOffsetX = 400; g.strokeStyle = '#fff'; g.lineWidth = 5; g.strokeRect(22 - 400, 24, w - 44, h - 48); } g.shadowColor = 'transparent'; g.fillStyle = 'rgba(255,205,90,.55)'; g.fillRect(22, 24, w - 44, h - 48); });
    const flach = new THREE.PlaneGeometry(1, 1); flach.rotateX(-Math.PI / 2);
    this.schatten = new THREE.InstancedMesh(flach, mat({ map: tex(sch), transparent: true, opacity: .5, depthWrite: false, toneMapped: false }, THREE.MeshBasicMaterial), 32); this.schatten.renderOrder = 1; this.schatten.frustumCulled = false; this.root.add(this.schatten);
    this.rahmen = new THREE.InstancedMesh(flach.clone(), mat({ map: tex(schein), transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }, THREE.MeshBasicMaterial), 8); this.rahmen.renderOrder = 2; this.rahmen.frustumCulled = false; this.rahmen.count = 8; for (let i = 0; i < 8; i++) this.rahmen.setColorAt(i, new THREE.Color(0, 0, 0)); this.root.add(this.rahmen); this.glanz = new Float32Array(8); this.glanzZiel = new Float32Array(8);
    // Bierdeckel: fünf Ansagen, ein Anschreibedeckel
    const rund = () => new THREE.CylinderGeometry(.075, .075, .0045, 40), rand = mat({ color: '#d9c79f', roughness: .95 }); this.deckel = [0, 1, 2, 3, 4].map((s) => { const t = tex(deckel(s)), m = new THREE.Mesh(rund(), [rand, mat({ map: t, roughness: .9, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .1 }), rand]); m.rotation.order = 'YXZ'; m.receiveShadow = true; m.visible = false; m.userData = { x: 0, y: TH, z: 0, ry: 0, tx: 0, fl: 0, weg: null, gr: 1 }; this.root.add(m); return m; });
    this.zettel = document.createElement('canvas'); this.zettel.width = this.zettel.height = 512; this.zettelTex = tex(this.zettel); const z = new THREE.Mesh(new THREE.CylinderGeometry(.098, .098, .005, 44), [rand, mat({ map: this.zettelTex, roughness: .95, emissive: '#ffffff', emissiveMap: this.zettelTex, emissiveIntensity: .16 }), rand]); z.position.set(-.82, TH + .0025, .115); z.rotation.y = .1 - Math.PI / 2; z.receiveShadow = true; this.root.add(z); for (const m of [...this.deckel, z]) { const u = m.geometry.attributes.uv, q = m.geometry.groups[1]; for (let i = q.start; i < q.start + q.count; i++) { const j = m.geometry.index.getX(i), x = m.geometry.attributes.position.getX(j) / (m === z ? .098 : .075), zz = m.geometry.attributes.position.getZ(j) / (m === z ? .098 : .075); m === z ? u.setXY(j, .5 - zz * .5, .5 - x * .5) : u.setXY(j, .5 + x * .5, .5 - zz * .5); } }
    // Krümel, Schaumflocken, Staub
    this.krumen = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), mat({ roughness: .9 }), 60); this.krumen.frustumCulled = false; this.kr = Array.from({ length: 60 }, () => ({ t: 0 })); this.krn = 0; for (let i = 0; i < 60; i++) this.krumen.setColorAt(i, new THREE.Color('#fff')); this.root.add(this.krumen);
    this.kruege = [this.#krug(.84, .2, -.5), this.#krug(-.8, -.36, Math.PI - .5)]; this.#brezel(); this.M = new THREE.Matrix4(); this.V = new THREE.Vector3(); this.Q = new THREE.Quaternion(); this.S = new THREE.Vector3(); this.C = new THREE.Color(); this.Eu = new THREE.Euler(0, 0, 0, 'YXZ'); this.wege = new Set(); this.hub = 0; this.abend = 0;
  }
  #krug(x, z, ry) {
    const g = new THREE.Group(), p = [[.0001, 0], [.05, 0], [.055, .012], [.052, .03], [.05, .1], [.053, .185], [.0555, .2], [.0505, .2], [.047, .185], [.045, .03], [.0001, .02]].map((a) => new THREE.Vector2(...a)); this.glas ??= this.mat({ color: '#e6f3ee', transparent: true, opacity: .26, roughness: .06, metalness: .1, depthWrite: false }); this.bier ??= this.mat({ color: '#e09a12', roughness: .25, emissive: '#a86400', emissiveIntensity: .5 }); this.schaumM ??= this.mat({ color: '#fff8e8', roughness: .95, emissive: '#fff2d8', emissiveIntensity: .14 });
    const rippen = new THREE.LatheGeometry(p, 28), po = rippen.attributes.position; for (let i = 0; i < po.count; i++) { const X = po.getX(i), Z = po.getZ(i), Y = po.getY(i), a = Math.atan2(Z, X), k = Y > .035 && Y < .15 && Math.hypot(X, Z) > .0485 ? 1 + .035 * Math.cos(a * 8) : 1; po.setX(i, X * k); po.setZ(i, Z * k); } rippen.computeVertexNormals();
    const glas = new THREE.Mesh(rippen, this.glas), henkel = new THREE.Mesh(new THREE.TorusGeometry(.052, .0095, 8, 18, Math.PI), this.glas); henkel.rotation.z = -Math.PI / 2; henkel.scale.y = .82; henkel.position.set(.05, .105, 0); glas.renderOrder = henkel.renderOrder = 4;
    const bier = new THREE.Mesh(new THREE.CylinderGeometry(.0462, .0445, 1, 24), this.bier); bier.castShadow = true; const S = new Satz(), W = werkzeug({}, 5 + x * 99 | 0), kugel = (r) => new THREE.SphereGeometry(r, 9, 7); S.add(new THREE.CylinderGeometry(.0475, .0458, .03, 20), '#fff', [0, .004, 0]); for (let i = 0; i < 26; i++) { const a = i * 2.4, q = Math.sqrt(i / 26) * .043; S.add(kugel(W.r(.011, .019)), i % 5 ? '#ffffff' : '#fff3dc', [Math.cos(a) * q, .019 + W.r(-.002, .008) - q * .12, Math.sin(a) * q], [0, 0, 0], [1, .78, 1]); }
    for (let i = 0; i < 4; i++) { const a = W.r(0, 6.28); S.add(kugel(.01), '#fff', [Math.cos(a) * .054, .004 - i * .004, Math.sin(a) * .054], [0, 0, 0], [1, 1.7, 1]); } const schaum = S.netz(this.schaumM, false); g.add(bier, schaum, glas, henkel); g.position.set(x, TH, z); g.rotation.order = 'YXZ'; g.rotation.y = ry; this.root.add(g);
    const k = { g, bier, schaum, voll: 1, ziel: 1, x, z, ry, frei: false, hops: 0, dampf: 0 }; return k;
  }
  #brezel() { const S = new Satz(), c = '#8a4a1c'; S.add(new THREE.CylinderGeometry(.13, .1, .014, 30), '#ece7da', [0, .007, 0]).add(new THREE.TorusGeometry(.118, .005, 6, 30), '#5b7f8f', [0, .0145, 0], [Math.PI / 2, 0, 0]);
    const kurve = new THREE.CatmullRomCurve3([[-.02, .03], [.05, -.01], [.085, -.055], [.05, -.085], [0, -.05], [-.05, -.085], [-.085, -.055], [-.05, -.01], [.02, .03]].map(([x, z], i) => new THREE.Vector3(x * 1.05, .03 + (i === 1 || i === 7 ? .006 : 0) + (i > 3 && i < 5 ? .004 : 0), -z - .02))); S.add(new THREE.TubeGeometry(kurve, 60, .0135, 8), c); for (let i = 0; i < 22; i++) { const q = kurve.getPoint((i * .618) % 1); S.add(kasten(.004, .004, .004), '#fff8ea', [q.x + (i % 3 - 1) * .004, q.y + .0135, q.z + (i % 2) * .004]); } const m = S.netz(this.bunt); m.position.set(.88, TH, -.35); m.rotation.y = .35; this.root.add(m); this.brezel = m; }

  // --- Bewegung ---
  /** Karte oder Deckel m bewegen: o { x, y, z, ry, tx, fl, dauer, bogen (Höhe), art, warte } -> Promise */
  weg(m, o) { const u = m.userData; return new Promise((res) => { u.weg = { t: -(o.warte ?? 0), d: o.dauer ?? .3, a: E[o.art ?? 'raus'], h: o.bogen ?? 0, v: { x: u.x, y: u.y, z: u.z, ry: u.ry, tx: u.tx, fl: u.fl }, n: { x: o.x ?? u.x, y: o.y ?? u.y, z: o.z ?? u.z, ry: o.ry ?? u.ry, tx: o.tx ?? u.tx, fl: o.fl ?? u.fl }, res, start: o.start, stapel: o.stapel ?? 0 }; this.wege.add(m); }); }
  setze(m, o) { Object.assign(m.userData, o); m.userData.weg = null; this.#lage(m); }
  #lage(m) { const u = m.userData; m.position.set(u.x, u.y, u.z); m.rotation.set(u.tx, u.ry, u.fl); if (u.gr) m.scale.setScalar(u.gr); }
  /** Schlag auf den Tisch: alles hüpft, Schaum spritzt */
  knall(kraft, x = 0, z = 0) { this.hub = Math.max(this.hub, kraft); this.hubT = 0; for (const k of this.kruege) if (!k.frei && kraft > .4) { k.hops = kraft; if (kraft > .7) for (let i = 0; i < 7 * kraft; i++) this.krume(k.g.position.x, TH + .2 * k.voll + .03, k.g.position.z, .5, '#fffaf0', .0052); } for (let i = 0; i < 6 + kraft * 16; i++) { const a = Math.random() * 6.28, q = .07 + Math.random() * .07; this.krume(x + Math.cos(a) * q, TH + .006, z + Math.sin(a) * q * 1.4, .45 + kraft * .5, i % 3 ? '#cdb58a' : '#8a4a1c', .0026, a); } }
  krume(x, y, z, v, farbe, r, a = Math.random() * 6.28) { const i = this.krn++ % 60, k = this.kr[i], s = v * (.3 + Math.random() * .7); Object.assign(k, { t: 1.1, x, y, z, vx: Math.cos(a) * s * .7, vz: Math.sin(a) * s * .7, vy: v * (1 + Math.random() * 1.3), r: r * (.7 + Math.random() * .8) }); this.krumen.setColorAt(i, this.C.set(farbe)); this.krumen.instanceColor.needsUpdate = true; }

  update(dt, zeit) {
    this.uhr += zeit;
    for (const m of this.wege) { const u = m.userData, w = u.weg; if (!w) { this.wege.delete(m); continue; } w.t += dt; if (w.t < 0) continue; if (!w.stapel) u.stapel = 0; if (w.start) { w.start(); w.start = null; } const k = Math.min(1, w.t / w.d), e = w.a(k); for (const q in w.n) u[q] = w.v[q] + (w.n[q] - w.v[q]) * e; if (w.h) u.y += Math.sin(Math.PI * Math.min(1, e)) * w.h; this.#lage(m); if (k >= 1) { this.wege.delete(m); u.weg = null; u.stapel = w.stapel; w.res(); } }
    // Hüpfer nach einem Schlag
    let hy = 0; if (this.hub > 0) { this.hubT += dt; const k = this.hubT / .26; if (k >= 1) this.hub = 0; else hy = Math.sin(Math.PI * k) * .02 * this.hub; }
    const ab = this.abend; this.holz.emissiveIntensity = .05 + ab * .26;
    for (let i = 0; i < 32; i++) {
      const m = this.karten[i], u = m.userData; if (m.visible) { u.ton += (u.zielton - u.ton) * Math.min(1, zeit * 9); const f = u.ton; m.material.color.setRGB(f, f * .98 + .0, f * .95); m.material.emissiveIntensity = (.12 + ab * .42) * f; if (hy && !u.weg) m.position.y = u.y + hy * (.4 + (i * 37 % 10) / 14); else if (!u.weg && m.position.y !== u.y) m.position.y = u.y; }
      const h = Math.max(0, m.position.y - TH), gr = 1 + h * 1.6; if (!m.visible || u.ohneSchatten || u.stapel) this.M.makeScale(0, 0, 0); else { const c = Math.abs(Math.cos(u.fl)), kt = Math.abs(Math.cos(u.tx)); this.M.compose(this.V.set(m.position.x + h * .3, TH + .0009 + i * 4e-6, m.position.z + h * .16 + .003), this.Q.setFromEuler(this.Eu.set(0, u.ry, 0)), this.S.set(CW * 1.6 * gr * Math.max(.12, c), 1, CH * 1.37 * gr * Math.max(.15, kt))); } this.schatten.setMatrixAt(i, this.M);
    } this.schatten.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 8; i++) { this.glanz[i] += (this.glanzZiel[i] - this.glanz[i]) * Math.min(1, zeit * 10); const p = platz(0, i), m = this.oben?.(i), y = m ? m.position.y - .0024 : TH, g = this.glanz[i] * (.62 + .16 * Math.sin(this.uhr * 4.2 + i * .5)); this.M.compose(this.V.set(m?.position.x ?? p.x, y, m?.position.z ?? p.z), this.Q.setFromEuler(this.Eu.set(m?.userData.tx ?? 0, m?.userData.ry ?? 0, 0)), this.S.set(CW * 1.52, 1, CH * 1.33)); this.rahmen.setMatrixAt(i, this.M); this.rahmen.setColorAt(i, this.C.setRGB(g, g * .86, g * .5)); } this.rahmen.instanceMatrix.needsUpdate = this.rahmen.instanceColor.needsUpdate = true;
    for (const k of this.kruege) { k.voll += (k.ziel - k.voll) * Math.min(1, zeit * 2.2); const h = .012 + .152 * k.voll; k.bier.scale.y = Math.max(.001, h); k.bier.position.y = .019 + h / 2; k.schaum.position.y = .022 + h; const s = .8 + .2 * Math.min(1, k.voll * 2); k.schaum.scale.set(s, .55 + .55 * k.voll, s); if (!k.frei) { k.hops = Math.max(0, k.hops - dt * 3.4); k.g.position.y = TH + Math.abs(Math.sin(k.hops * 9)) * k.hops * .014; k.g.rotation.z = Math.sin(k.hops * 14) * k.hops * .05; } }
    for (let i = 0; i < 60; i++) { const k = this.kr[i]; if (k.t > 0) { k.t -= zeit; k.vy -= 9.8 * zeit; k.x += k.vx * zeit; k.y += k.vy * zeit; k.z += k.vz * zeit; if (k.y < TH + .003 && Math.abs(k.x) < 1.03 && Math.abs(k.z) < .56) { k.y = TH + .003; k.vy *= -.3; k.vx *= .6; k.vz *= .6; } const r = k.r * Math.min(1, k.t * 3); this.M.makeScale(r, r, r).setPosition(k.x, k.y, k.z); } else this.M.makeScale(0, 0, 0); this.krumen.setMatrixAt(i, this.M); } this.krumen.instanceMatrix.needsUpdate = true;
  }
}
