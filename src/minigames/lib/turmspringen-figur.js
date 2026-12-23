// Der Springer: eine normale Figur aus dem Baukasten mit eigener Bewegung „turmspringer". Haltung über person.ctl:
//   hocke, hecht (0..1) · hoch 0..1 Arme über den Kopf · weit 0..1 Arme seitlich · zappel 0..1 · knie 0..1 (Absprung, Ausholen)
import * as THREE from 'three';
import { ANIM } from '../../life/people-anim.js';
import { B } from '../../life/people-rig.js';
import { Bau } from './rasen-werkzeug.js';
const { sin, cos, max, PI } = Math, mix = (a, b, t) => a + (b - a) * t;

/** Höhe des Schwerpunkts über den Füßen, Reichweite bis zu den Zehen und bis zu den Händen über dem Kopf */
export const SP = .98, FUSS = .98, HAND = 1.16;

ANIM.turmspringer ??= { loop: 1, f(R, t, c) {
  const k = c.ctl ?? {}, h = k.hocke ?? 0, p = (k.hecht ?? 0) * (1 - h), a = k.hoch ?? 0, w = (k.weit ?? 0) * (1 - h), z = k.zappel ?? 0, kn = k.knie ?? 0, zz = (f, o) => sin(t * f + o) * z;
  R.hips(0, -.16 * kn, .05 * h + .06 * kn, -.18 * kn + .1 * p); R.rot(B.spine, -.6 * h - .55 * p - .16 * kn + .03 * a, 0, zz(9, 1) * .2); R.rot(B.chest, -.42 * h - .5 * p - .1 * kn + .05 * a, 0, zz(8, 0) * .15); R.rot(B.neck, -.3 * h - .1 * p); R.rot(B.head, -.22 * h + .1 * kn - .12 * a * (1 - h), zz(7, 2) * .4);
  for (const s of [1, -1]) {
    R.leg(s, 2.2 * h + 2.05 * p + .55 * kn + zz(11, s) * .7, 2.42 * h + .02 * p + 1.05 * kn + max(0, zz(9, s * 2)) * .9, mix(-1.05, -.35, max(h, kn)) + .5 * kn, mix(.025, .1, h) + z * .3);
    const ua = s > 0 ? B.uaR : B.uaL; if (h > .02 || p > .02) { R.arm(s, mix(.16, .1, max(h, p)), mix(.95, h > p ? 1.07 : 1.2, max(h, p)), mix(-.1, h > p ? -.42 : -.6, max(h, p)), .9, -.4, .3, .4); }
    else { const vor = 3.02 * a - .8 * kn * (1 - a) + zz(13, s * 1.7) * 1.5, seit = mix(.07, 1.45, w) * (1 - a) - .1 * a + z * .8; R.rot(ua, vor, 0, s * seit); R.rot(ua + 1, .06 + .3 * z); }
    R.hand(s, a > .5 ? .02 : h > .3 ? .8 : .15);
  }
  R.face(z > .3 ? -.4 : .25, z * .9 + h * .15, z > .3 ? 1.2 : .1, 0, h > .6 ? .5 : 0); R.P.f[9] = 1 - max(h, p);
} };

/** Gestellter Springer: Drehpunkt im Schwerpunkt. setze(x, y, z, salto, schraube): Blick nach +x, Salto vorwärts positiv */
export class Springer {
  constructor(g, look) {
    this.g = g; this.dreh = new THREE.Group(); this.p = g.person({ ...look, outfit: 'ruderer', hat: 'bade', bag: false, glasses: false, lod: false }); this.dreh.add(this.p.object3d); this.p.object3d.position.y = -SP; this.k = this.p.ctl ??= {}; this.q = new THREE.Quaternion(); this.y = new THREE.Quaternion(); this.Z = new THREE.Vector3(0, 0, 1); this.Y = new THREE.Vector3(0, 1, 0); this.modus = '';
  }
  setze(x, y, z, salto = 0, schraube = 0) { this.dreh.position.set(x, y, z); this.dreh.quaternion.setFromAxisAngle(this.Z, -salto).multiply(this.y.setFromAxisAngle(this.Y, schraube - PI / 2)); }
  stehen(anim = 'idle') { if (this.modus !== anim) { this.modus = anim; this.p.setSpeed?.(0); this.p.play(anim); } }
  laufen(v) { this.modus = 'lauf'; this.p.play('idle'); this.p.setSpeed?.(v); }
  springen() { if (this.modus !== 'sprung') { this.modus = 'sprung'; this.p.play('turmspringer', { fade: .08 }); } }
  haltung(o, dt, k = 12) { const f = 1 - Math.exp(-k * dt); for (const n of ['hocke', 'hecht', 'hoch', 'weit', 'zappel', 'knie']) this.k[n] = (this.k[n] ?? 0) + ((o[n] ?? 0) - (this.k[n] ?? 0)) * f; }
  update(dt) { this.p.update(dt); }
}

/** durchscheinender Umriss: so würdest du eintauchen, wenn du jetzt aufmachst */
export function geist() {
  const b = new Bau(), W = '#ffffff'; b.add(new THREE.CapsuleGeometry(.15, .46, 6, 14), W, { y: .28, sz: .75 }).kugel(.115, W, 0, .72, 0, { sy: 1.15 }); for (const s of [-1, 1]) b.add(new THREE.CapsuleGeometry(.068, .72, 5, 10), W, { x: s * .078, y: -.48 }).add(new THREE.CapsuleGeometry(.045, .5, 5, 10), W, { x: s * .13, y: .8, rz: s * .07 });
  const m = new THREE.Mesh(b.geo(), new THREE.MeshBasicMaterial({ color: '#5dff9a', transparent: true, opacity: .5, depthWrite: false })); m.renderOrder = 5; return m;
}
