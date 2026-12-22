// Figuren für „tintenfass": kleine Teufel (Sorten), Kater Erasmus samt Doppelgänger, Oberteufel. Blick nach +z (zur Kamera), Ursprung an den Füßen.
import * as THREE from 'three';
import { Bau } from './tintenfass-bau.js';
const PI = Math.PI, TINTE = new THREE.Color('#0d1030'), WEISS = new THREE.Color('#ffffff');
export const SORTEN = {
  frech: { haut: '#d8402e', bauch: '#f0906a', horn: '#f3dfb4' }, frech2: { haut: '#e0782a', bauch: '#f7b878', horn: '#5a3524' }, frech3: { haut: '#c23a6b', bauch: '#ee94ad', horn: '#f3dfb4' },
  jongleur: { haut: '#7d4bb0', bauch: '#bb93dd', horn: '#f3dfb4' }, dieb: { haut: '#4f9a4a', bauch: '#a6d68a', horn: '#3b2c20' }, puster: { haut: '#3f7fc0', bauch: '#a5cdee', horn: '#f0f0ea' }, ablass: { haut: '#d9a21f', bauch: '#f6dc7a', horn: '#7a3f1c' },
};
/** gemeinsame Materialien einer Runde */
export function stoffe() { return { auge: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .25, emissive: '#ffffff', emissiveIntensity: .22 }), haut: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62 }), zunge: new THREE.MeshStandardMaterial({ color: '#f0788c', roughness: .5 }) }; }

export class Teufel {
  constructor(sorte, st) {
    const F = SORTEN[sorte], b = new Bau(sorte.length * 31), h = F.haut; this.sorte = sorte; this.object3d = new THREE.Group(); this.koerper = new THREE.Group(); this.object3d.add(this.koerper); this.mat = st.haut.clone(); this.tinte = 0; this.t = Math.random() * 9; this.blinz = 1 + Math.random() * 2; this.pose = 'frech'; this.blick = new THREE.Vector2();
    // Rumpf, Kopf, Ohren, Hörner, Füße
    b.kugel(.15, h, { y: .18, sy: 1.08, sx: 1, sz: .92 }).kugel(.115, F.bauch, { y: .165, z: .05, sy: 1.05 }).kugel(.18, h, { y: .43, sx: 1.12, sy: .96, sz: .98, seg: 24, seg2: 16 }).kugel(.058, F.bauch, { y: .385, z: .165, sx: 1.35, sy: .85, sz: .8 }).kugel(.012, '#401818', { x: .02, y: .392, z: .212 }).kugel(.012, '#401818', { x: -.02, y: .392, z: .212 });
    for (const s of [-1, 1]) { b.kugel(.06, h, { x: s * .075, y: .035, z: .035, sx: .85, sy: .6, sz: 1.35 }); b.put(new THREE.ConeGeometry(.055, .19, 10).scale(1, 1, .42), h, { x: s * .245, y: .47, rz: -s * 1.25 }); b.put(new THREE.ConeGeometry(.034, .13, 8).scale(1, 1, .4), F.bauch, { x: s * .24, y: .468, z: .014, rz: -s * 1.25 }); b.horn(.036, .16, F.horn, { x: s * .09, y: .575, z: .01, rz: -s * .35, k: s * .38 }); }
    b.put(new THREE.TorusGeometry(.075, .012, 6, 16, PI * .82), '#4a0f16', { y: .375, z: .148, rz: PI + PI * .09, rx: -.12, sx: 1.1, sy: .72 }); b.put(new THREE.ConeGeometry(.011, .03, 6), '#fffdf2', { x: .05, y: .334, z: .163, rx: PI }).put(new THREE.ConeGeometry(.011, .03, 6), '#fffdf2', { x: -.05, y: .334, z: .163, rx: PI });
    for (const s of [-1, 1]) { const w = new THREE.Shape(); w.moveTo(0, 0); w.quadraticCurveTo(s * .08, .13, s * .2, .12); w.quadraticCurveTo(s * .17, .06, s * .17, .01); w.quadraticCurveTo(s * .12, .03, s * .1, -.04); w.quadraticCurveTo(s * .05, .0, 0, -.03); b.platte(w, .008, '#5b2333', { x: s * .06, y: .25, z: -.12, ry: s * .35 }); }
    if (sorte === 'jongleur') for (const [s, c] of [[-1, '#e8c33a'], [1, '#d8402e']]) b.rohr([[s * .02, .59, 0], [s * .11, .74, 0], [s * .23, .72, .02], [s * .27, .62, .03]], .042, c, { t: 8 }).kugel(.03, '#f6dc7a', { x: s * .275, y: .595, z: .03 });
    if (sorte === 'dieb') { b.put(new THREE.SphereGeometry(.183, 24, 6, 0, PI * 2, PI * .4, PI * .2), '#201d24', { y: .43, sx: 1.125, sy: .97, sz: 1.0 }); b.kugel(.1, '#a08457', { x: -.1, y: .3, z: -.17, sy: 1.2 }).cyl(.02, .045, .06, '#a08457', { x: -.1, y: .43, z: -.17, seg: 8 }); }
    if (sorte === 'ablass') { b.cyl(.12, .13, .1, '#7a2330', { y: .63, seg: 18 }).cyl(.2, .2, .018, '#7a2330', { y: .585, seg: 20 }).ring(.125, .012, '#f6dc7a', { y: .6, rx: PI / 2 }); b.box(.26, .16, .16, '#7a4f2a', { y: .19, z: .2 }).box(.27, .02, .17, '#e3b341', { y: .26, z: .2 }).box(.02, .165, .165, '#e3b341', { x: .1, y: .19, z: .2 }).box(.02, .165, .165, '#e3b341', { x: -.1, y: .19, z: .2 }); }
    this.rumpf = b.mesh(this.mat); this.koerper.add(this.rumpf);
    // Augen (bleiben weiß, auch voller Tinte)
    this.augen = new THREE.Group(); this.augen.position.set(0, .465, .125); const e = new Bau(); for (const s of [-1, 1]) e.kugel(.058, '#ffffff', { x: s * .068, seg: 14, seg2: 10, sz: .8, sy: 1.12 }); this.weiss = e.mesh(st.auge, false); const p = new Bau(); for (const s of [-1, 1]) p.kugel(.026, '#15121c', { x: s * .06, z: .042, sz: .5, seg: 10, seg2: 8 }).kugel(.008, '#ffffff', { x: s * .06 + .01, y: .012, z: .055, seg: 6, seg2: 5 }); this.pup = p.mesh(st.auge, false); this.augen.add(this.weiss, this.pup); this.koerper.add(this.augen);
    if (sorte === 'puster') { const k = new Bau(); for (const s of [-1, 1]) k.kugel(.07, h, { x: s * .1, y: .37, z: .1 }); this.backen = k.mesh(this.mat); this.koerper.add(this.backen); }
    this.zunge = new THREE.Mesh(new THREE.SphereGeometry(.032, 10, 8).scale(1, .35, 1.8).translate(0, -.004, .045), st.zunge); this.zunge.position.set(0, .335, .13); this.zunge.rotation.x = .75; this.zunge.visible = false; this.koerper.add(this.zunge);
    // Arme und Schwanz
    const arm = (s) => { const a = new Bau(); a.put(new THREE.CapsuleGeometry(.026, .15, 4, 8), h, { y: -.09 }).kugel(.042, h, { y: -.2 }); for (const k of [-1, 0, 1]) a.kugel(.017, h, { x: k * .03, y: -.238 + Math.abs(k) * .008, seg: 8, seg2: 6 }); const m = a.mesh(this.mat); m.position.set(s * .125, .285, .02); this.koerper.add(m); return m; }; this.armL = arm(-1); this.armR = arm(1); this.armL.rotation.order = this.armR.rotation.order = 'ZXY';
    const w = new Bau(); w.rohr([[0, 0, 0], [.03, -.02, -.08], [.12, .02, -.14], [.2, .13, -.12], [.19, .24, -.08]], .014, h, { seg: 18 }); w.put(new THREE.ConeGeometry(.042, .085, 4).scale(1, 1, .5), h, { x: .18, y: .27, z: -.07, rz: .15 }); this.schwanz = w.mesh(this.mat); this.schwanz.position.set(0, .12, -.12); this.koerper.add(this.schwanz);
  }
  setTinte(a) { this.tinte = a; this.mat.color.copy(WEISS).lerp(TINTE, a); this.mat.roughness = .62 - a * .4; }
  /** pose: frech | wink | lauf | jongl | haeng | pust | schreck | klau | tanz */
  update(dt) {
    this.t += dt; const t = this.t, L = this.armL.rotation, R = this.armR.rotation, k = 1 - Math.exp(-dt * 16), zu = (r, x, z) => { r.x += (x - r.x) * k; r.z += (z - r.z) * k; }; this.zunge.visible = false; let kipp = 0, hopp = 0;
    switch (this.pose) {
      case 'frech': zu(L, 0, -2.5 + Math.sin(t * 13) * .25); zu(R, 0, 2.5 - Math.sin(t * 13) * .25); this.zunge.visible = Math.sin(t * 5) > -.3; kipp = Math.sin(t * 6) * .13; break;
      case 'wink': zu(L, -.4, -.5); zu(R, 0, 2.7 + Math.sin(t * 15) * .45); kipp = Math.sin(t * 5) * .1; break;
      case 'tanz': zu(L, Math.sin(t * 9) * 1.2, -1.2); zu(R, -Math.sin(t * 9) * 1.2, 1.2); hopp = Math.abs(Math.sin(t * 9)) * .06; kipp = Math.sin(t * 9) * .22; break;
      case 'lauf': zu(L, Math.sin(t * 22) * 1.3, -.4); zu(R, -Math.sin(t * 22) * 1.3, .4); hopp = Math.abs(Math.sin(t * 22)) * .07; kipp = Math.sin(t * 22) * .12; break;
      case 'klau': zu(L, 0, -2.95); zu(R, 0, 2.95); hopp = Math.abs(Math.sin(t * 20)) * .06; kipp = Math.sin(t * 20) * .1; break;
      case 'jongl': zu(L, -1.35 + Math.sin(t * 9) * .4, -.45); zu(R, -1.35 - Math.sin(t * 9) * .4, .45); kipp = Math.sin(t * 4.5) * .06; break;
      case 'haeng': zu(L, 0, -2.2 + Math.sin(t * 7) * .5); zu(R, 0, 2.2 + Math.sin(t * 7 + 1) * .5); this.zunge.visible = Math.sin(t * 4) > 0; break;
      case 'pust': zu(L, -.9, -.9); zu(R, -.9, .9); break;
      case 'schreck': zu(L, 0, -2.8 + Math.sin(t * 40) * .15); zu(R, 0, 2.8 - Math.sin(t * 40) * .15); break;
    }
    this.koerper.rotation.z = kipp; this.koerper.position.y = hopp; this.schwanz.rotation.y = Math.sin(t * 4.2) * .5; this.schwanz.rotation.z = Math.sin(t * 3.1) * .2;
    if ((this.blinz -= dt) < 0) this.blinz = 1.2 + Math.random() * 2.6; this.augen.scale.y = this.blinz < .1 && this.tinte < .5 ? .12 : this.pose === 'schreck' ? 1.3 : 1; this.pup.position.set(this.blick.x * .02, this.blick.y * .02, 0); this.pup.scale.setScalar(this.pose === 'schreck' ? .6 : 1);
    if (this.backen) this.backen.scale.setScalar(this.pust ?? .8);
  }
  dispose() { this.mat.dispose(); }
}

/** Kater Erasmus (falsch = Teufel in Katzengestalt: Pfeilschwanz, rote Augen, ab und zu Hörnchen) */
export class Kater {
  constructor(st, falsch) {
    const b = new Bau(5), f = falsch ? '#6d6060' : '#6a6865', d = '#474443', w = '#ded6ca'; this.falsch = falsch; this.object3d = new THREE.Group(); this.koerper = new THREE.Group(); this.object3d.add(this.koerper); this.mat = st.haut.clone(); this.t = Math.random() * 5; this.tinte = 0; this.pose = 'sitz'; this.blinz = 2;
    b.dreh([[.001, 0], [.135, .01], [.155, .08], [.13, .2], [.085, .3], [.05, .33], [.001, .34]], f, { sz: 1.15 }).kugel(.075, w, { y: .17, z: .09, sy: 1.5, sz: .7 }).kugel(.115, f, { y: .385, z: .03, sx: 1.08, sy: .95, seg: 22, seg2: 14 }).kugel(.04, w, { x: .022, y: .35, z: .125, sy: .8 }).kugel(.04, w, { x: -.022, y: .35, z: .125, sy: .8 }).kugel(.014, '#c77f80', { y: .372, z: .152, sy: .7 });
    for (const s of [-1, 1]) { b.put(new THREE.ConeGeometry(.045, .1, 4).scale(1, 1, .5), f, { x: s * .07, y: .49, z: .02, rz: -s * .22 }).put(new THREE.ConeGeometry(.026, .065, 4).scale(1, 1, .4), '#c79a94', { x: s * .07, y: .485, z: .037, rz: -s * .22 }); b.put(new THREE.CapsuleGeometry(.03, .17, 4, 8), f, { x: s * .05, y: .11, z: .13, rx: -.1 }).kugel(.036, w, { x: s * .052, y: .025, z: .155, sy: .7, sz: 1.2 }); for (const k of [-1, 0, 1]) b.cyl(.0022, .0022, .13, '#f4f1ea', { x: s * .1, y: .352 + k * .012, z: .12, rz: PI / 2 + s * k * .16, seg: 4 }); }
    for (const y of [.12, .19, .26]) b.put(new THREE.TorusGeometry(y > .2 ? .108 : .142 - Math.abs(y - .12) * .25, .011, 5, 20, PI * 1.1), d, { y, rx: PI / 2, rz: PI * .95, sy: 1.12 }); for (const x of [-.035, 0, .035]) b.box(.012, .05, .012, d, { x, y: .478, z: .075, rx: -.5 });
    this.koerper.add(b.mesh(this.mat)); this.augen = new THREE.Group(); this.augen.position.set(0, .4, .118); const e = new Bau(); for (const s of [-1, 1]) e.kugel(.026, falsch ? '#ff5a30' : '#a9cf52', { x: s * .046, sz: .6, seg: 12, seg2: 8 }).kugel(.014, '#0c0c10', { x: s * .046, z: .012, sx: .45, sy: 1.3, sz: .5, seg: 8, seg2: 6 }); this.augen.add(e.mesh(st.auge, false)); this.koerper.add(this.augen);
    const q = new Bau(); q.rohr([[0, 0, 0], [.09, -.02, 0], [.19, .03, .03], [.22, .15, .05], [.17, .24, .05]], falsch ? .02 : .027, f, { seg: 20 }); if (falsch) q.put(new THREE.ConeGeometry(.055, .1, 4).scale(1, 1, .5), '#d8402e', { x: .155, y: .285, z: .05, rz: .4 }); else q.kugel(.03, d, { x: .165, y: .255, z: .05 }); this.schwanz = q.mesh(this.mat); this.schwanz.position.set(.09, .05, -.04); this.koerper.add(this.schwanz);
    if (falsch) { const h = new Bau(); for (const s of [-1, 1]) h.horn(.02, .1, '#d8402e', { x: s * .03, y: .485, rz: -s * .3, k: s * .3 }); this.hoerner = h.mesh(this.mat); this.koerper.add(this.hoerner); }
  }
  setTinte(a) { this.tinte = a; this.mat.color.copy(WEISS).lerp(TINTE, a); this.mat.roughness = .62 - a * .4; }
  update(dt) { this.t += dt; const t = this.t; this.koerper.scale.set(1, 1 + Math.sin(t * 2.4) * .015, 1); this.schwanz.rotation.set(Math.sin(t * 1.7) * .2, Math.sin(t * 2.3) * .35, 0); if ((this.blinz -= dt) < 0) this.blinz = 1.5 + Math.random() * 3; this.augen.scale.y = this.blinz < .14 ? .1 : this.falsch ? 1 : .8; if (this.hoerner) { const h = Math.max(0, Math.sin(t * 2.6)) ** 2; this.hoerner.scale.set(1, .02 + h, 1); this.hoerner.position.y = .485 * (1 - (.02 + h)); this.hoerner.visible = h > .04; } if (this.pose === 'schreck') { this.koerper.scale.set(1.25, 1.15, 1.25); } }
  dispose() { this.mat.dispose(); }
}

/** Oberteufel, 2,2 m, mit Topfdeckel. deckel: Vector3 (lokal) */
export class Oberteufel {
  constructor(st) {
    const h = '#a82a26', dk = '#7c1c1f', b = new Bau(77); this.object3d = new THREE.Group(); this.koerper = new THREE.Group(); this.object3d.add(this.koerper); this.mat = st.haut.clone(); this.t = 0; this.tinte = 0; this.maul = 0; this.zorn = 0; this.wurf = 0; this.deckel = new THREE.Vector3(-.3, 1.0, .75);
    b.kugel(.62, h, { y: .78, sy: 1.02, sz: .82, seg: 30, seg2: 20 }).kugel(.5, '#d9785a', { y: .72, z: .17, sy: 1.02, sz: .75, seg: 26, seg2: 18 }).kugel(.03, '#7c1c1f', { y: .66, z: .545 });
    for (const s of [-1, 1]) { b.cyl(.17, .12, .3, dk, { x: s * .27, y: .17 }).kugel(.17, '#2a1c1a', { x: s * .28, y: .07, z: .07, sy: .5, sz: 1.3 }); b.put(new THREE.SphereGeometry(.2, 16, 12), h, { x: s * .56, y: 1.12 }); }
    b.dreh([[.18, .62], [.34, .5], [.62, .16], [.66, 0], [.6, .02], [.3, .4]], '#3a2140', { y: .98, z: -.08, sz: .8, seg: 28 });
    for (let i = 0; i < 9; i++) { const a = -PI * .5 + (i - 4) * .24; b.put(new THREE.ConeGeometry(.05, .14, 4), '#f0c24a', { x: Math.cos(a) * .45, y: 1.24 - Math.abs(i - 4) * .03, z: -Math.sin(a) * .36 - .02, rx: PI, ry: .8 }); }
    this.koerper.add(b.mesh(this.mat));
    const k = new Bau(12), K = this.kopf = new THREE.Group(); K.position.set(0, 1.5, .1); this.koerper.add(K);
    k.kugel(.42, h, { y: .22, sx: 1.12, sy: .92, sz: .94, seg: 32, seg2: 22 }).kugel(.15, '#d9785a', { y: .12, z: .37, sx: 1.4, sy: .8, sz: .8 }).kugel(.03, '#3a0c10', { x: .06, y: .15, z: .48 }).kugel(.03, '#3a0c10', { x: -.06, y: .15, z: .48 });
    for (const s of [-1, 1]) { k.put(new THREE.ConeGeometry(.12, .42, 12).scale(1, 1, .4), h, { x: s * .57, y: .3, rz: -s * 1.2 }).put(new THREE.ConeGeometry(.075, .3, 10).scale(1, 1, .35), '#d9785a', { x: s * .55, y: .295, z: .03, rz: -s * 1.2 }); k.rohr([[s * .24, .5, 0], [s * .36, .68, .02], [s * .52, .72, .05], [s * .58, .6, .12]], .058, '#e8d2a4', { t: 10 }).put(new THREE.ConeGeometry(.058, .18, 10), '#8a6a44', { x: s * .585, y: .52, z: .155, rx: PI - .55 }); k.ring(.066, .014, '#8a6a44', { x: s * .3, y: .6, z: .01, rz: s * .7, ry: PI / 2 }); k.box(.2, .055, .07, '#2a1416', { x: s * .17, y: .4, z: .36, rz: s * .42 }); }
    k.put(new THREE.ConeGeometry(.09, .26, 10), '#2a1416', { y: -.24, z: .26, rx: PI - .25 }); this.koerper.add(K); K.add(k.mesh(this.mat));
    const m = new Bau(); m.kugel(.2, '#2a0508', { sx: 1.25, sz: .35 }); m.kugel(.13, '#e0607a', { y: -.09, z: .02, sx: 1.1, sy: .5, sz: .45 }); for (const s of [-1, 1]) m.put(new THREE.ConeGeometry(.032, .1, 6), '#fffdf2', { x: s * .13, y: .1, z: .05, rx: PI }); this.mund = m.mesh(st.auge, false); this.mund.position.set(0, -.04, .33); K.add(this.mund);
    this.augen = new THREE.Group(); this.augen.position.set(0, .3, .32); const e = new Bau(); for (const s of [-1, 1]) e.kugel(.1, '#fff6c8', { x: s * .16, sz: .7, seg: 16, seg2: 12 }); this.augen.add(e.mesh(st.auge, false)); const p = new Bau(); for (const s of [-1, 1]) p.kugel(.042, '#200a0a', { x: s * .145, z: .066, sz: .4, seg: 10, seg2: 8 }); this.pup = p.mesh(st.auge, false); this.augen.add(this.pup); K.add(this.augen);
    // Topfdeckel und Arme (Arme werden zwischen Schulter und Hand gespannt)
    const d = new Bau(); d.dreh([[.001, .1], [.2, .085], [.36, .03], [.4, 0], [.42, -.02], [.4, -.03], [.001, .03]], '#c07a45', { rx: PI / 2, seg: 32 }).ring(.4, .025, '#8c5228', { seg: 32 }).ring(.24, .01, '#8c5228', { z: .075, seg: 28 }).kugel(.055, '#5b3216', { z: .15 }).cyl(.022, .022, .07, '#5b3216', { z: .1, rx: PI / 2, seg: 8 });
    this.metall = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .32, metalness: .55 }); this.schild = d.mesh(this.metall); this.koerper.add(this.schild);
    const arm = () => { const a = new Bau(); a.cyl(.075, .1, 1, h, { y: .5, seg: 12 }); const g = new THREE.Group(), x = a.mesh(this.mat), f = new Bau(); f.kugel(.13, h); for (const s of [-1, 0, 1]) f.kugel(.05, h, { x: s * .08, z: .09, y: .02 }); const H = f.mesh(this.mat); g.add(x, H); g.x = x; g.h = H; this.koerper.add(g); return g; }; this.armL = arm(); this.armR = arm(); this.hand = new THREE.Vector3(.8, .8, .3);
  }
  setTinte(a) { this.tinte = a; this.mat.color.copy(WEISS).lerp(TINTE, a); this.mat.roughness = .62 - a * .4; }
  _arm(g, sx, sy, sz, p) { g.position.set(sx, sy, sz); A.set(p.x - sx, p.y - sy, p.z - sz); const l = A.length(); g.x.scale.y = l; g.x.quaternion.setFromUnitVectors(U, A.normalize()); g.h.position.copy(p).sub(g.position); }
  update(dt) {
    this.t += dt; const t = this.t; this.koerper.scale.set(1 + Math.sin(t * 3) * .012, 1 - Math.sin(t * 3) * .012, 1); this.koerper.rotation.z = Math.sin(t * 1.6) * .05 + Math.sin(t * 45) * .04 * this.zorn; this.kopf.rotation.set(-this.maul * .28, Math.sin(t * 1.1) * .18, Math.sin(t * 1.6 + 1) * .09); this.mund.scale.set(1, .16 + this.maul * 1.15, 1); this.zorn = Math.max(0, this.zorn - dt * 2.5);
    this.schild.position.lerp(this.deckel, 1 - Math.exp(-dt * 14)); this.schild.rotation.set(-(this.deckel.y - 1.1) * .35, this.deckel.x * .5, 0); B.copy(this.schild.position); B.z -= .05; this._arm(this.armL, -.55, 1.12, .05, B); const w = this.wurf; this.hand.set(.86 + Math.sin(t * 2) * .05, .72 + w * 1.15, .35 - Math.sin(w * PI) * .5); this._arm(this.armR, .55, 1.12, .05, this.hand); this.augen.scale.y = (t % 3.1) < .12 ? .1 : 1;
  }
  dispose() { this.mat.dispose(); this.metall.dispose(); }
}
const A = new THREE.Vector3(), B = new THREE.Vector3(), U = new THREE.Vector3(0, 1, 0);
