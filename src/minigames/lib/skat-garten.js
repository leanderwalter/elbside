// Biergarten am Schwanenteich: Opa Wolfgang mit Händen, Krug und Schaumbart, Nachbartische, Lichterkette, Kellnerin, Spatz. Koordinaten wie skat-tisch.js (Tischmitte = Ursprung, Boden y = 0).
import * as THREE from 'three';
import { Satz, kasten, TH } from './skat-tisch.js';
import { werkzeug } from './skat-karten.js';
const B = { spine: 1, chest: 2, neck: 3, head: 4 }; // Knochennummern aus people-rig.js
const { sin, cos, max, min, PI } = Math, sanft = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const HZ = -.8; // Wolfgangs Platz

// --- Haltung am Tisch: alle Werte kommen laufend aus dem Steuerobjekt c.o -------------------------------------------------
const SITZ = { dur: 1, hold: 1, loop: 8, seat: .45, f(R, t, c) {
  const o = c.o, y = o.sitz ?? .45, a = o.atem ?? 1; R.hips(0, y + .105 - .92, 0, 0, (o.dreh ?? 0) * .25); R.foot(1, .12, 0, -.38, 0, .1, .2); R.foot(-1, .12, 0, -.34, 0, .12, .2);
  const l = o.beuge ?? 0, d = o.dreh ?? 0, h = o.lach > 0 ? Math.abs(sin(t * PI * 3.4)) * min(1, o.lach * 2) : 0; R.rot(B.spine, -.06 - l * .5 + h * .03, d * .3, sin(t * .5) * .012 * a); R.rot(B.chest, -.04 - l * .5 + sin(t * 1.5) * .012 + h * .06, d * .45, 0); R.rot(B.neck, l * .45, -d * .3); R.rot(B.head, l * .3 + (o.nacken ?? 0) + h * .07, -d * .3, (o.neig ?? 0) + sin(t * .7) * .015);
  for (const [s, k] of [[1, o.r], [-1, o.l]]) { R.arm(s, k.x * s, k.y, k.z, .9, -.55, .35, k.tw, -1); R.wrist(s, k.wx, k.wy, k.wz); R.hand(s, k.griff, k.zeig ?? 0); }
  R.face((o.froh ?? .4) + h * .6, (o.offen ?? 0) + h * .5, o.braue ?? 0, o.zorn ?? 0, max(o.lid ?? 0, h * .5, o.schmal ?? 0));
} };
const hand = (x, y, z) => ({ x, y, z, tw: 1, wx: 0, wy: 0, wz: 0, griff: .2, zeig: 0 });
async function sitzen(p, o) { try { const { ANIM } = await import('../../life/people-anim.js'); ANIM.skat ??= SITZ; p.play('skat', o); } catch { p.play('sit'); } }

/** Opa Wolfgang: weißes, oben lichtes Haar, kariertes Sakko, hellblaues Hemd, rote Krawatte, Einstecktuch. Auch im Winter ohne Mantel */
const WOLFGANG = { seed: 1944, outfit: 'anzug', age: 70, female: false, height: 1.755, hat: false, beard: false, glasses: false, fat: .92, hair: 'licht', hairColor: '#f4f1e8', skin: '#e59d7c', winter: false, lod: false, aussehen: {
  eye: '#5c4630', brow: '#cbb996', browW: 1.3, browH: -.006, jaw: 1, blush: .55, falten: true, items: [],
  kopf: { grinst: true, breit: [1.55, 1.3, 1.12, 1.01, .955, .935, .93, .95, .98, 1], tief: [1.1, 1.05, 1.02, 1, 1, 1, 1, 1, 1, 1], runter: [.028, .023, .014, .005, 0, 0, 0, 0, 0, 0] },
  top: { k: 'suit', c: '#d6c9a0', karo: ['#50586e', '#93704a'], shirt: '#9dbdf0', kragen: '#a9c8f7', tie: '#c21f3c', breit: 1.45, tuch: '#cf2333', cuff: '#cbbd93', sleeve: 'long', fit: .013, hem: .83, open: 1.1 }, legs: { k: 'pants', c: '#4a4f5c' } } };

export class Wolfgang {
  constructor(g, root, tisch) {
    this.g = g; this.root = root; this.t = tisch; this.p = g.person({ ...WOLFGANG }); const f = this.p.object3d; root.add(f); f.position.set(0, 0, HZ); f.rotation.y = PI;
    this.o = { sitz: .47, r: hand(.25, .81, -.19), l: hand(-.25, .81, -.19), lach: 0, froh: .4, schmal: .34 }; this.ziel = { r: hand(.25, .81, -.19), l: hand(-.25, .81, -.19) }; this.folge = { r: null, l: null }; this.beuge = this.dreh = 0; this.trinkt = null; this.laune = null; this.blick = new THREE.Vector3(0, 1.45, 1); this.W = new THREE.Vector3(); this.Q = new THREE.Quaternion(); this.Q2 = new THREE.Quaternion(); this.X = new THREE.Vector3(1, 0, 0); this.Y = new THREE.Vector3(0, 1, 0); this.bart = 0; this.denkt = false; this.faust = 0; this.pegel = 0;
    // Schaumbart in der Bindehaltung des Kopfes, folgt dem Kopfknochen
    const S = new Satz(), W = werkzeug({}, 3); for (let i = 0; i < 17; i++) { const k = i / 16 * 2 - 1; S.add(new THREE.SphereGeometry(W.r(.008, .0135), 8, 6), '#ffffff', [k * .041, 1.604 - .058 - k * k * .012 + W.r(-.004, .004), -.144 + k * k * .022]); } S.add(new THREE.SphereGeometry(.011, 8, 6), '#fff', [0, 1.588, -.158]); this.schaum = S.netz(tisch.schaumM, false); this.schaum.matrixAutoUpdate = false; this.schaumH = new THREE.Group(); (this.p.in ?? f).add(this.schaum); this.schaum.visible = false;
  }
  bereit() { return sitzen(this.p, this.o); }
  /** Tischkoordinate -> Figurenraum */
  #f(z, x, y, zz) { z.x = -x; z.y = y; z.z = -(zz - HZ); }
  /** Blick auf den Tisch, aber nicht so tief, dass die Stirn das Gesicht verdeckt */
  schau(x, y, z) { this.blick.set(x * .8, y + .4, z + .48); }
  schauDich() { this.blick.set(0, 1.62, 1.1); }
  /** greift nach einer Karte und führt sie, bis los() */
  greif(m) { const s = m.userData.x > 0 ? 'l' : 'r'; if (this.trinkt && s === 'r') return; this.folge[s] = m; this.schau(m.userData.x, TH, m.userData.z); }
  los() { this.folge.r = this.folge.l = null; }
  miene(froh, o = {}) { this.laune = { froh, braue: 0, zorn: 0, offen: 0, t: 2.2, ...o }; }
  lachen(sek = 1.6) { this.o.lach = sek; }
  hauen() { this.faust = .62; }
  /** trinken: anstossen = erst zur Mitte. Ruft bei Stationen zurück: klirr, ansatz, warnung, ende */
  trink(o = {}) { this.trinkt = { t: 0, an: o.anstossen ? .55 : 0, dauer: o.dauer ?? 1.6, schluck: o.schluck ?? .3, f: o, st: 0 }; this.t.kruege[1].frei = true; }
  get augenZu() { const k = this.trinkt; return !!k && k.st >= 2 && k.st < 4; }
  update(dt, uhr) {
    const { o, ziel: Z } = this, k = this.t.kruege[1], T = this.trinkt; let nacken = 0, lid = 0, bg = 0, dr = 0;
    // Ruhelage, Nachdenken
    for (const s of ['r', 'l']) { const q = s === 'r' ? 1 : -1, z = Z[s]; Object.assign(z, { x: q * (.25 + sin(uhr * .4 + q) * .012), y: .812, z: -.19 + sin(uhr * .33 + q * 2) * .015, tw: 1.05, wx: 0, wy: 0, wz: -.12, griff: .22, zeig: 0 }); const m = this.folge[s]; if (m) { const u = m.userData; this.#f(z, u.x, u.y + .05, u.z - .085); z.griff = .12; z.wz = -.2; bg = max(bg, min(1, (z.z + .42) / -.24)); dr = -z.x * .55; } }
    if (this.denkt && !T) { Object.assign(Z.l, { x: -.05, y: 1.055 + sin(uhr * 2.2) * .006, z: -.2, tw: .3, wx: .3, wz: 0, griff: .7, zeig: .7 }); Z.r.y += max(0, sin(uhr * 7)) * .012; Z.r.zeig = 1; }
    if (this.faust > 0) { const a = this.faust; this.faust -= dt; if (a > .3 && this.faust <= .3) this.beiHieb?.(); Object.assign(Z.l, this.faust > .3 ? { x: -.24, y: 1.2, z: -.3, tw: .2, griff: 1, wz: 0 } : { x: -.24, y: .825, z: -.36, tw: .2, griff: 1, wz: 0 }); }
    // Krug
    const g = k.g; if (T) {
      const { an, dauer } = T; T.t += dt; const t = T.t, tM = .3 + an, tE = tM + .32 + dauer; let x = k.x, y = TH, z = k.z, th = 0, ry = k.ry, v = 14;
      if (t < .22) { /* zugreifen */ } else if (t < tM) { x = an ? -.045 : -.2; y = an ? 1.0 : 1.02; z = an ? -.16 : -.45; ry = PI; if (an && T.st < 1 && t > tM - .12) { T.st = 1; T.f.klirr?.(); } }
      else if (t < tE) { ry = PI; th = min(1.72, .75 + (t - tM) * 1.1 + (1 - k.voll) * .5); this.W.set(0, .19, -.045).applyQuaternion(this.Q.setFromAxisAngle(this.X, -th)); x = -this.W.x - .005; y = 1.158 + o.sitz - .47 - this.W.y + .012; z = HZ + .185 - this.W.z; nacken = .34 * min(1, (t - tM) * 3); lid = t > tE - .42 ? .42 : 1; v = 16; if (T.st < 2 && t > tM + .3) { T.st = 2; k.ziel = max(.04, k.voll - T.schluck); T.f.ansatz?.(); } if (T.st < 3 && t > tE - .42) { T.st = 3; T.f.warnung?.(); } }
      else { if (T.st < 4) { T.st = 4; this.bart = 13; this.pegel++; T.f.ende?.(); } if (t > tE + .5) { this.trinkt = null; k.frei = false; } }
      const a = 1 - Math.exp(-v * dt); g.position.x += (x - g.position.x) * a; g.position.y += (y - g.position.y) * a; g.position.z += (z - g.position.z) * a; k.th = (k.th ?? 0) + (th - (k.th ?? 0)) * a; k.rz = (k.rz ?? k.ry) + (ry - (k.rz ?? k.ry)) * a; g.quaternion.setFromAxisAngle(this.X, -k.th).multiply(this.Q2.setFromAxisAngle(this.Y, k.rz)); if (!this.trinkt) { g.position.set(k.x, TH, k.z); k.th = 0; k.rz = k.ry; g.rotation.set(0, k.ry, 0); }
      this.W.set(.1, .1, 0).applyQuaternion(g.quaternion).add(g.position); this.#f(Z.r, this.W.x - .035, this.W.y - .005, this.W.z - .06); Object.assign(Z.r, { tw: .1, griff: .85, wz: 0, wx: .1 }); if (!an || t > tM) bg *= .4; else bg = max(bg, .25);
    }
    for (const s of ['r', 'l']) { const a = o[s], b = Z[s], v = this.folge[s] ? 26 : T && s === 'r' ? 22 : this.faust > 0 && s === 'l' ? 24 : 9; for (const q in b) a[q] = sanft(a[q], b[q], v, dt); }
    this.beuge = sanft(this.beuge, bg * .62 + (this.nah ? .22 : 0), 9, dt); this.dreh = sanft(this.dreh, dr, 9, dt); o.beuge = this.beuge; o.dreh = this.dreh; o.nacken = sanft(o.nacken ?? 0, nacken, 9, dt); o.lid = sanft(o.lid ?? 0, lid, 18, dt); o.lach = max(0, o.lach - dt);
    const L = this.laune; if (L) { L.t -= dt; if (L.t < 0) this.laune = null; } const R = this.laune ?? (this.denkt ? { froh: .1, braue: .3, zorn: .35, offen: 0 } : { froh: .45 + min(.4, this.pegel * .08), braue: .1, zorn: 0, offen: 0 }); for (const q of ['froh', 'braue', 'zorn', 'offen']) o[q] = sanft(o[q] ?? 0, R[q], 10, dt); o.neig = sanft(o.neig ?? 0, this.denkt ? .1 : min(.1, this.pegel * .012) * sin(uhr * .6), 4, dt);
    if (T && T.st < 4) this.p.lookAt(null); else this.p.lookAt(this.root.localToWorld(this.W.copy(this.blick)));
    this.p.update(dt); this.bart -= dt; const S = this.schaum; S.visible = this.bart > 0 && !!this.p.bones; if (S.visible) { S.matrix.fromArray(this.p.bones, B.head * 16); S.matrixWorldNeedsUpdate = true; }
  }
  /** Punkt für die Sprechblase */
  mund(v) { return this.root.localToWorld(v.set(.16, 1.32, HZ)); }
}

export class Garten {
  constructor(g, root, tisch, y0) {
    this.g = g; this.root = root; this.t = tisch; const mat = tisch.mat, r = werkzeug({}, 77).r; this.bunt = tisch.bunt; this.r = r; this.gaeste = []; this.uhr = 0;
    const welt = (x, z) => { root.updateMatrixWorld(); const v = root.localToWorld(new THREE.Vector3(x, 0, z)); return g.y(v.x, v.z) - y0; }; this.boden = welt;
    // Kies, folgt dem Gelände und läuft am Rand aus
    const kc = document.createElement('canvas'); kc.width = kc.height = 512; const kg = kc.getContext('2d'), K = werkzeug(kg, 8); kg.fillStyle = '#a89c86'; kg.fillRect(0, 0, 512, 512); for (let i = 0; i < 5200; i++) { const x = K.r(0, 512), y = K.r(0, 512), q = K.r(1.4, 4.6), h = K.r(128, 205) | 0; for (const [dx, dy] of [[0, 0], [512, 0], [0, 512], [-512, 0], [0, -512]]) { kg.fillStyle = 'rgba(60,50,38,.3)'; kg.beginPath(); kg.ellipse(x + dx + .8, y + dy + 1.1, q, q * .75, K.r(0, 3), 0, 7); kg.fill(); kg.fillStyle = `rgb(${h},${h * .94 | 0},${h * .83 | 0})`; kg.beginPath(); kg.ellipse(x + dx, y + dy, q, q * .72, i, 0, 7); kg.fill(); } }
    const kt = tisch.tex(kc, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }), pos = [], uv = [], col = [], idx = [], N = 40, M = 11, R0 = 6.2; for (let j = 0; j <= M; j++) for (let i = 0; i < N; i++) { const a = i / N * PI * 2, q = j / M * R0 * (j === M ? 1 + .09 * sin(a * 5) + .06 * sin(a * 11 + 1) : 1), x = cos(a) * q, z = sin(a) * q * .92 - .6; pos.push(x, welt(x, z) + .035, z); uv.push(x / 1.7, z / 1.7); const f = 1 - max(0, (j - M + 3) / 3); col.push(1, 1, 1, f); } for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * N + i, b = j * N + (i + 1) % N, c = a + N, d = b + N; idx.push(a, b, c, b, d, c); }
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); gg.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); gg.setIndex(idx); gg.computeVertexNormals(); const kies = new THREE.Mesh(gg, mat({ map: kt, vertexColors: true, transparent: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, depthWrite: false })); kies.receiveShadow = true; kies.renderOrder = -1; root.add(kies);
    // Bänke, Nachbartische, Fass, Theke, Schilder
    const S = new Satz(), gar = (x, z, a, tuch) => { const y = welt(x, z), c = cos(a), s = sin(a), p = (u, h, w) => [x + u * c + w * s, y + h, z - u * s + w * c], add = (w, h, d, f, u, v, q, rx = 0) => S.add(kasten(w, h, d), f, p(u, v, q), [0, a, 0]); add(2.2, .035, .6, '#c98d3c', 0, TH - .02, 0); if (tuch) { add(2.24, .008, .5, '#f2ead8', 0, TH + .002, 0); for (let i = -5; i <= 5; i++) add(.1, .009, .5, '#9d3328', i * .2, TH + .003, 0); } for (const q of [-.72, .72]) { add(2.2, .032, .26, '#c98d3c', 0, .455, q); for (const u of [-.85, .85]) { add(.04, .44, .22, '#3f5a41', u, .22, q); } } for (const u of [-.8, .8]) add(.05, .72, .46, '#3f5a41', u, .36, 0); return p; };
    S.add(kasten(1.5, .04, .3), '#8a5c33', [0, .45, HZ - .02]); for (const x of [-.6, .6]) S.add(kasten(.06, .44, .26), '#5b3a21', [x, .22, HZ - .02]);
    const pA = gar(-2.75, -2.75, .28, true), pB = gar(2.85, -2.65, -.3, false); gar(-3.9, 1.1, 1.45, false); this.tische = [[-2.75, -2.75, .28], [2.85, -2.65, -.3]];
    for (const [p, l] of [[pA, [[.55, -.12], [-.3, .1], [.1, -.05]]], [pB, [[.4, .1], [-.5, -.1]]]]) for (const [u, w] of l) { const q = p(u, TH, w); S.add(new THREE.CylinderGeometry(.045, .042, .15, 14), '#d08a20', [q[0], q[1] + .078, q[2]]).add(new THREE.SphereGeometry(.047, 12, 6), '#fff8e8', [q[0], q[1] + .155, q[2]], [0, 0, 0], [1, .5, 1]); }
    const fass = (x, z, q = 1, liegt = 0) => { const y = welt(x, z), pr = [[0, 0], [.24, 0], [.29, .2], [.305, .38], [.29, .56], [.24, .76], [.21, .76], [.2, .73], [0, .73]].map((a) => new THREE.Vector2(a[0] * q, a[1] * q)), o = liegt ? [x, y + .3 * q, z] : [x, y, z], ro = liegt ? [PI / 2, liegt, 0, 'YXZ'] : [0, 0, 0]; S.add(new THREE.LatheGeometry(pr, 18), '#8b5a2f', o, ro); for (const h of [.1, .24, .52, .66]) S.add(new THREE.CylinderGeometry((h < .15 || h > .6 ? .272 : .3) * q, (h < .15 || h > .6 ? .272 : .3) * q, .035 * q, 18, 1, true), '#4c4f50', liegt ? [x, o[1], z] : [x, y + h * q, z], liegt ? ro : [0, 0, 0]); return y; };
    const fy = fass(1.65, -4.0); fass(2.3, -4.25, .92); S.add(new THREE.CylinderGeometry(.05, .046, .16, 14), '#d08a20', [1.6, fy + .84, -3.95]).add(new THREE.SphereGeometry(.052, 12, 6), '#fff8e8', [1.6, fy + .925, -3.95], [0, 0, 0], [1, .5, 1]).add(kasten(.05, .22, .05), '#b48a3a', [1.72, fy + .86, -4.05]).add(kasten(.14, .035, .035), '#b48a3a', [1.72, fy + .93, -3.98]);
    // Pfosten der Lichterkette, niedriger Zaun zum Teich
    const P = [[-4.6, -3.7], [-1.6, -4.5], [1.35, -4.6], [4.5, -3.7], [4.9, .6], [-4.9, .4]], hP = 2.75; this.lampen = []; for (const [x, z] of P) { const y = welt(x, z); S.add(new THREE.CylinderGeometry(.04, .05, hP + .3, 8), '#5a4028', [x, y + hP / 2 - .15, z]).add(new THREE.SphereGeometry(.06, 10, 8), '#3e2c1c', [x, y + hP, z]); }
    for (let i = 0; i < P.length; i++) { const [a, b] = [P[i], P[(i + 1) % P.length]]; if (i === 4) continue; const ya = welt(...a) + hP - .1, yb = welt(...b) + hP - .1, n = 14; let v = null; for (let k = 0; k <= n; k++) { const q = k / n, x = a[0] + (b[0] - a[0]) * q, z = a[1] + (b[1] - a[1]) * q, y = ya + (yb - ya) * q - sin(PI * q) * .42; if (v) { const dx = x - v[0], dy = y - v[1], dz = z - v[2], l = Math.hypot(dx, dy, dz); S.add(new THREE.BoxGeometry(.012, .012, l), '#22201c', [(x + v[0]) / 2, (y + v[1]) / 2, (z + v[2]) / 2], [-Math.asin(dy / l) * 1, Math.atan2(dx, dz), 0, 'YXZ']); } if (k && k < n && k % 1 === 0) this.lampen.push([x, y - .055, z, (i + k) % 5]); v = [x, y, z]; } }
    for (let i = 0; i < 3; i++) { const [a, b] = [P[i], P[i + 1]], n = 7; for (let k = 0; k <= n; k++) { const q = k / n, x = a[0] + (b[0] - a[0]) * q, z = a[1] + (b[1] - a[1]) * q, y = welt(x, z); if (k < n) { const X = a[0] + (b[0] - a[0]) * (k + 1) / n, Z = a[1] + (b[1] - a[1]) * (k + 1) / n, Y = welt(X, Z), l = Math.hypot(X - x, Y - y, Z - z); for (const h of [.38, .72]) S.add(kasten(.03, .055, l), '#7a5836', [(x + X) / 2, (y + Y) / 2 + h, (z + Z) / 2], [-Math.asin((Y - y) / l), Math.atan2(X - x, Z - z), 0, 'YXZ']); } if (k && k < n) S.add(kasten(.06, .85, .06), '#6b4a2b', [x, y + .4, z]); } }
    // Sonnenschirm am linken Tisch
    const sx = -2.75, sz = -2.75, sy = welt(sx, sz); S.add(new THREE.CylinderGeometry(.022, .026, 2.5, 10), '#d8cdb8', [sx, sy + 1.25, sz]); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2, b = (i + 1) / 8 * PI * 2, q = 1.55, f = i % 2 ? '#f0e6d0' : '#a33327', g3 = new THREE.BufferGeometry(), A = [cos(a) * q, 0, sin(a) * q], C = [cos(b) * q, 0, sin(b) * q], m = [(A[0] + C[0]) / 2 * .99, -.0, (A[2] + C[2]) / 2 * .99], v = [[0, .42, 0], C, A, A, C, [C[0], -.16, C[2]], A, [C[0], -.16, C[2]], [m[0], -.21, m[2]], A, [m[0], -.21, m[2]], [A[0], -.16, A[2]]]; g3.setAttribute('position', new THREE.Float32BufferAttribute(v.flat(), 3)); g3.computeVertexNormals(); S.add(g3, f, [sx, sy + 2.12, sz]); }
    this.bunt.side = THREE.DoubleSide; root.add(S.netz(this.bunt));
    this.lampM = mat({ color: '#fff0c8', emissive: '#ffbf5a', emissiveIntensity: .6, roughness: .4 }); const L = new THREE.InstancedMesh(new THREE.SphereGeometry(.042, 10, 8), this.lampM, this.lampen.length), m4 = new THREE.Matrix4(); this.lampen.forEach(([x, y, z], i) => { m4.makeScale(1, 1.25, 1).setPosition(x, y, z); L.setMatrixAt(i, m4); }); L.frustumCulled = false; root.add(L);
    // Lichtschein um die Birnen
    const hc = document.createElement('canvas'); hc.width = hc.height = 64; const hg = hc.getContext('2d'), gr = hg.createRadialGradient(32, 32, 1, 32, 32, 32); gr.addColorStop(0, 'rgba(255,196,96,.9)'); gr.addColorStop(.25, 'rgba(255,170,70,.35)'); gr.addColorStop(1, 'rgba(255,150,50,0)'); hg.fillStyle = gr; hg.fillRect(0, 0, 64, 64); const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(this.lampen.flatMap(([x, y, z]) => [x, y, z]), 3)); this.scheinM = mat({ map: tisch.tex(hc), size: .55, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }, THREE.PointsMaterial); const pts = new THREE.Points(pg, this.scheinM); pts.frustumCulled = false; root.add(pts);
    this.#spatz();
  }
  async leute() {
    const { g } = this; if (g.ctx.people.id !== 'people') return; const [a, b] = this.tische, platz = (t, u, w, dreh, o) => { const [x, z, h] = t, X = x + u * cos(h) + w * sin(h), Z = z - u * sin(h) + w * cos(h), p = g.person({ height: 1.72, ...o }); this.root.add(p.object3d); p.object3d.position.set(X, this.boden(X, Z), Z); p.object3d.rotation.y = h + dreh; const c = { sitz: .47, r: hand(.2, .82, -.33), l: hand(-.2, .81, -.32), lach: 0, froh: .5, atem: 1 }; this.gaeste.push({ p, c, t: this.r(0, 6), trink: 0 }); return sitzen(p, c); };
    await Promise.all([platz(a, .35, -.72, PI, { seed: 31, outfit: 'oma', age: 71 }), platz(a, -.45, -.72, PI, { seed: 47, outfit: 'alltag', female: false }), platz(a, .0, .72, 0, { seed: 58, outfit: 'tourist' }), platz(b, -.2, -.72, PI, { seed: 63, outfit: 'arbeiter' }), platz(b, .5, .72, 0, { seed: 74, outfit: 'alltag', female: true })]);
    const k = this.kellnerin = { p: g.person({ seed: 88, outfit: 'kellner', female: true }), t: 0, dir: 1, x: -5.2 }; this.root.add(k.p.object3d); const S = new Satz(); S.add(new THREE.CylinderGeometry(.19, .17, .014, 20), '#8d9294', [0, 0, 0]); for (let i = 0; i < 5; i++) { const x = cos(i * 1.257) * .11, z = sin(i * 1.257) * .11; S.add(new THREE.CylinderGeometry(.042, .04, .15, 12), '#d08a20', [x, .082, z]).add(new THREE.SphereGeometry(.044, 10, 6), '#fff8e8', [x, .158, z], [0, 0, 0], [1, .5, 1]); } this.tablett = S.netz(this.bunt); this.root.add(this.tablett); k.p.play('carry', { w: .3 });
  }
  #spatz() {
    const S = new Satz(), k = (r) => new THREE.SphereGeometry(r, 12, 9); S.add(k(.03), '#8c6a48', [0, .036, .004], [.5, 0, 0], [.92, .95, 1.25]).add(k(.027), '#d8ccb8', [0, .031, -.008], [.4, 0, 0], [.86, .86, 1.1]).add(k(.0205), '#7a5638', [0, .069, -.026]).add(k(.018), '#8f8b86', [0, .0755, -.025], [0, 0, 0], [.95, .8, 1]).add(k(.0135), '#2c211b', [0, .058, -.037], [0, 0, 0], [.9, .7, .8]).add(new THREE.ConeGeometry(.0055, .015, 7), '#3a3028', [0, .066, -.051], [-PI / 2, 0, 0]).add(kasten(.018, .004, .046), '#5e4430', [0, .044, .056], [-.25, 0, 0]);
    for (const s of [-1, 1]) S.add(k(.024), '#6b4a30', [s * .024, .041, .012], [.35, s * .12, 0], [.32, .72, 1.35]).add(k(.0032), '#0c0a08', [s * .0165, .072, -.037]).add(k(.008), '#e6dccb', [s * .0165, .064, -.03], [0, 0, 0], [.6, .7, .9]).add(kasten(.003, .018, .003), '#a0714a', [s * .01, .008, 0]).add(kasten(.004, .002, .016), '#a0714a', [s * .01, .001, -.005]); const m = S.netz(this.bunt); m.scale.setScalar(1.25); this.root.add(m); this.vogel = { m, st: 'weg', t: 4, x: 0, z: 0, y: 3, h: 0, hop: 0 }; m.visible = false;
  }
  /** Die Nachbartische reißen die Arme hoch */
  jubel() { for (const q of this.gaeste) { q.ju = 3.2 + this.r() * .5; q.c.lach = 2; } }
  /** Lärm: Spatz fliegt auf */
  schreck() { const v = this.vogel; if (v.st === 'da' || v.st === 'komm') { v.st = 'flucht'; v.t = 0; v.dx = .6 + this.r() * .8; v.dz = -1.2 - this.r(); this.g.sound('birds', { vol: .3, rate: 1.4 }); } }
  update(dt, uhr, abend) {
    this.uhr = uhr; this.lampM.emissiveIntensity = .5 + abend * 2.6; this.scheinM.opacity = abend * .8;
    for (const q of this.gaeste) { q.t -= dt; const c = q.c; if (q.t < 0) { q.t = 2.5 + this.r() * 6; const w = this.r(); if (w < .3) q.trink = 1.7; else if (w < .6) { q.p.speak?.(1.5 + this.r() * 2); } else if (w < .75) c.lach = 1.6; q.dr = this.r(-.5, .5); } q.trink = max(0, q.trink - dt); q.ju = max(0, (q.ju ?? 0) - dt); const j = q.ju > 0 && q.ju < 3.2, u = !j && q.trink > .3 && q.trink < 1.5 ? 1 : 0, jy = j ? 1.42 + sin(uhr * 11 + q.t) * .07 : .82; c.r.x = sanft(c.r.x, u ? .06 : .2, 7, dt); c.r.y = sanft(c.r.y, u ? 1.08 : jy, 7, dt); c.l.y = sanft(c.l.y, jy, 7, dt); c.offen = sanft(c.offen ?? 0, j ? .7 : 0, 8, dt); c.r.z = sanft(c.r.z, u ? -.2 : -.33, 7, dt); c.r.tw = .3; c.r.griff = .8; c.nacken = sanft(c.nacken ?? 0, u * .25, 6, dt); c.lach = max(0, c.lach - dt); c.dreh = sanft(c.dreh ?? 0, q.dr ?? 0, 2, dt); q.p.update(dt); }
    const k = this.kellnerin; if (k) { k.t -= dt; if (k.t < 0) { k.x += k.dir * 1.15 * dt; if (Math.abs(k.x) > 5.4) { k.dir *= -1; k.t = 4 + this.r() * 5; k.x = -k.dir * 5.39; } } const z = -5.6 + .5 * Math.sin(k.x), o = k.p.object3d; o.position.set(k.x, this.boden(k.x, z), z); o.rotation.y = -k.dir * PI / 2; o.visible = this.tablett.visible = k.t < 0; k.p.setSpeed(1.15); k.p.update(dt); this.tablett.position.set(k.x + k.dir * .36, o.position.y + 1.1, z); }
    const v = this.vogel; v.t += dt; if (v.st === 'weg') { if (v.t > 7) { v.st = 'komm'; v.t = 0; v.X = .7 + this.r() * .06; v.Z = -.3 - this.r() * .1; v.m.visible = true; } }
    else if (v.st === 'komm') { const q = min(1, v.t / .9), e = 1 - (1 - q) ** 2; v.x = v.X + (1 - e) * 1.6; v.y = TH + (1 - e) * 1.5; v.z = v.Z - (1 - e) * 1.5; v.h = -2.2; if (q >= 1) { v.st = 'da'; v.t = 0; v.hop = .6; } }
    else if (v.st === 'da') { v.hop -= dt; const pick = v.hop > .5 && v.hop < .9; v.m.rotation.x = pick ? -.7 * Math.abs(sin(v.hop * 22)) : sanft(v.m.rotation.x, 0, 14, dt); if (v.hop < 0) { v.hop = .8 + this.r() * 1.4; v.nx = max(.66, min(.8, v.x + this.r(-.05, .05))); v.nz = max(-.44, min(-.2, v.z + this.r(-.05, .05))); v.h = Math.atan2(-(.88 - v.nx), .35 + v.nz) + this.r(-.6, .6); v.hu = .16; } if (v.hu > 0) { v.hu -= dt; const q = 1 - max(0, v.hu) / .16; v.x += (v.nx - v.x) * q; v.z += (v.nz - v.z) * q; v.y = TH + sin(PI * q) * .025; } else v.y = TH; if (v.t > 26) { v.st = 'flucht'; v.t = 0; v.dx = 1; v.dz = -1.4; } }
    else { v.x += v.dx * dt * 2.4; v.z += v.dz * dt * 2.4; v.y += dt * (1.7 + v.t); v.h = Math.atan2(-v.dx, -v.dz); v.m.rotation.x = .35; if (v.t > 1.8) { v.st = 'weg'; v.t = 0; v.m.visible = false; } }
    v.m.position.set(v.x, v.y, v.z); v.m.rotation.y = v.h; v.m.rotation.z = v.st === 'da' ? 0 : sin(uhr * 50) * .25;
  }
}
