// Das Pausenbrot: Beläge als Formen, der wachsende, schwankende Turm in der Hand und abgeworfene Scheiben.
import * as THREE from 'three';
import { Bau } from './zugdach-bau.js';

const F = {
  gurke: { h: .032, name: 'Gurke', f: '#8fce5a', b: (b) => { b.rohr(.15, .15, .03, 0, 0, 0, '#4f8a35', { seg: 18 }); b.rohr(.128, .128, .034, 0, 0, 0, '#cfe59a', { seg: 18 }); for (let i = 0; i < 6; i++) b.kugel(.012, Math.cos(i * 1.05) * .06, .034, Math.sin(i * 1.05) * .06, '#f3f4d0', { sy: .4, seg: 5 }); } },
  kaese: { h: .034, name: 'Käse', f: '#ffd45a', b: (b) => { b.box(.27, .03, .27, 0, 0, 0, ['#e0a92c', '#ffd45a']); for (const [x, z, r] of [[.06, .05, .03], [-.07, -.03, .024], [.02, -.09, .02], [-.05, .09, .018]]) b.rohr(r, r, .002, x, .031, z, '#c98f1e', { seg: 10 }); } },
  salami: { h: .028, name: 'Salami', f: '#e2584a', b: (b) => { b.rohr(.145, .145, .026, 0, 0, 0, '#7e2a22', { seg: 18 }); b.rohr(.134, .134, .028, 0, 0, 0, '#c4483c', { seg: 18 }); for (let i = 0; i < 9; i++) b.rohr(.011, .011, .002, Math.cos(i * 2.4) * (.03 + i * .01), .028, Math.sin(i * 2.4) * (.03 + i * .01), '#f0cdbf', { seg: 6 }); } },
  tomate: { h: .036, name: 'Tomate', f: '#ff6b4f', b: (b) => { b.rohr(.14, .14, .034, 0, 0, 0, '#c9321f', { seg: 18 }); for (let i = 0; i < 5; i++) b.rohr(.032, .032, .003, Math.cos(i * 1.257) * .075, .034, Math.sin(i * 1.257) * .075, '#f28a5a', { seg: 8 }); } },
  salat: { h: .03, name: 'Salat', f: '#a9dd5f', b: (b) => { const g = new THREE.CircleGeometry(.19, 26, 0, Math.PI * 2).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 1; i < p.count; i++) { const a = i / (p.count - 2) * Math.PI * 2; p.setY(i, .018 + Math.sin(a * 7) * .02); } g.computeVertexNormals(); b.geo(g, '#8ecb48'); const u = g.clone(); b.geo(new THREE.CircleGeometry(.185, 26).rotateX(Math.PI / 2), '#5e9a30', 0, .008); u.dispose(); } },
  ei: { h: .03, name: 'Ei', f: '#fff3b8', b: (b) => { b.kugel(.15, 0, .014, 0, '#fbf8ee', { sx: 1.08, sy: .13, seg: 16 }); b.kugel(.068, .02, .024, 0, '#f6b52c', { sy: .32, seg: 12 }); } },
  zwiebel: { h: .026, name: 'Zwiebel', f: '#e7b3e6', b: (b) => { b.ring(.125, .017, 0, .014, 0, '#b265a5', { achse: 'y', seg: 22 }); b.ring(.082, .014, 0, .014, 0, '#e6c4e2', { achse: 'y', seg: 18 }); b.ring(.045, .012, 0, .014, 0, '#b265a5', { achse: 'y', seg: 12 }); } },
  leberkaese: { h: .045, name: 'Leberkäse', f: '#ffb39a', b: (b) => { b.box(.28, .042, .22, 0, 0, 0, ['#8a4a34', '#e39a80']); } },
  senf: { h: .02, name: 'Senf vom Koch', f: '#ffcf3a', b: (b) => { for (let i = 0; i < 13; i++) b.kugel(.026, Math.sin(i * 1.7) * .09, .012, -.1 + i * .017, '#e8b21e', { sy: .5, seg: 6 }); } },
  gold: { h: .07, name: 'Goldene Gurke', f: '#ffd23e', b: (b) => { for (const s of [-1, 0, 1]) b.kugel(.052, s * .078, .036, Math.abs(s) * .02, ['#b57d10', '#ffd95a'], { sz: 3.1, seg: 10 }); } },
};
export const REIHE = ['salat', 'kaese', 'gurke', 'salami', 'tomate', 'ei', 'zwiebel', 'leberkaese'];
export const BELAG = F;

export class Stulle {
  constructor(mat, matGold) {
    this.mat = mat; this.matGold = matGold; this.geo = {}; for (const k in F) { const b = new Bau(); F[k].b(b); this.geo[k] = b.geometrie(); }
    const b = new Bau(), brot = (y, oben) => { b.box(.3, .05, .26, 0, y, .01, ['#b87d3e', '#d9a765']); b.rohr(.13, .13, .05, -.02, y, -.12, ['#b87d3e', '#d9a765'], { seg: 16 }); if (oben) for (let i = 0; i < 14; i++) b.kugel(.009, Math.sin(i * 2.4) * .11, y + .052, Math.cos(i * 1.7) * .1, '#fff0cf', { sy: .5, seg: 5 }); };
    const t = new Bau(); t.rohr(.24, .2, .014, 0, -.02, 0, '#e8e3d8', { seg: 22 }); t.ring(.235, .008, 0, -.006, 0, '#3f6fa8', { achse: 'y', seg: 24 }); this.o = new THREE.Group(); this.o.name = 'stulle'; this.o.add(t.netz(mat)); brot(0); this.o.add(b.netz(mat));
    const c = new Bau(); { const q = b; q.l.length = 0; brot(0, true); c.l.push(...q.l); q.l = []; } c.rohr(.004, .004, .2, 0, .05, 0, '#e9d3a2', { seg: 5 }); c.box(.11, .06, .004, .056, .185, 0, '#c8402f'); this.deckel = c.netz(mat); this.o.add(this.deckel);
    this.lagen = []; this.kx = this.kz = this.vx = this.vz = 0; this.hub = 0; this.neig = 0; this.ordnen();
  }
  /** Scheibe auflegen */
  drauf(art, wert) { const m = new THREE.Mesh(this.geo[art], art === 'gold' ? this.matGold : this.mat); m.castShadow = true; m.rotation.y = Math.random() * 6; this.o.add(m); this.lagen.push({ art, wert, m }); this.hub = .12; this.vx += (Math.random() - .5) * 1.5; this.ordnen(); }
  /** oberste Scheibe abnehmen; gibt {art, wert, m} oder null (m hängt danach an keiner Szene) */
  runter() { const l = this.lagen.pop(); if (!l) return null; l.m.updateWorldMatrix(true, false); l.welt = new THREE.Vector3().setFromMatrixPosition(l.m.matrixWorld); l.m.removeFromParent(); this.ordnen(); return l; }
  ordnen() { let y = .052; for (const l of this.lagen) { l.y = y; y += F[l.art].h * 1.2; } this.hoehe = y; }
  get wert() { let w = 0; for (const l of this.lagen) w += l.wert; return w; }
  /** ax, az: Beschleunigung in Körperrichtung; der Turm hinkt hinterher. neig: Schieflage durch Wind (+ = nach rechts) */
  update(dt, ax, az) {
    const n = Math.min(1, this.lagen.length / 16), k = 95 - 55 * n, d = 7 - 3 * n; this.vx += (-this.kx * k - this.vx * d - ax * .55) * dt; this.vz += (-this.kz * k - this.vz * d - az * .3) * dt; this.kx = Math.max(-.7, Math.min(.7, this.kx + this.vx * dt)); this.kz = Math.max(-.7, Math.min(.7, this.kz + this.vz * dt)); this.hub *= Math.exp(-dt * 9);
    const H = this.hoehe, X = this.kx + this.neig, leg = (m, y) => { const f = y / Math.max(.4, H); m.position.set(X * y * (.25 + .75 * f), y * (1 - Math.min(.3, X * X * .35) * f) + this.hub * f, this.kz * y * (.25 + .75 * f)); m.rotation.z = -X * f * .9; m.rotation.x = this.kz * f * .9; }; for (const l of this.lagen) leg(l.m, l.y); leg(this.deckel, H);
  }
}
