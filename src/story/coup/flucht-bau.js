// Bauteile der Szene „flucht“: Dachlast (Schwan am Wagen festgezurrt), Pfeile auf der Straße, Stände zum Rammen, Schanze, Nagelband, Absperrung. Alles steht vor der Fahrt fertig da.
import * as THREE from 'three';
const { sin, cos, random, PI, min, max, exp, hypot, abs } = Math, klemm = (v, a, b) => v < a ? a : v > b ? b : v, rr = (a, b) => a + random() * (b - a);
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), C = new THREE.Color(), weg3 = (o) => { o.removeFromParent(); o.traverse((c) => { c.geometry?.dispose(); if (c.material) { c.material.map?.dispose(); c.material.dispose(); } c.dispose?.(); }); };
const mat = (color, o) => new THREE.MeshStandardMaterial({ color, roughness: .75, ...o });
/** Schild oder Muster als Textur */
function bild(w, h, mal) { const c = document.createElement('canvas'); c.width = w; c.height = h; mal(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const schild = (text, grund, schrift = '#fff') => bild(512, 128, (g, w, h) => { g.fillStyle = grund; g.fillRect(0, 0, w, h); g.strokeStyle = schrift; g.lineWidth = 8; g.strokeRect(9, 9, w - 18, h - 18); g.fillStyle = schrift; g.textAlign = 'center'; g.textBaseline = 'middle'; let n = 84; do g.font = `900 ${n}px "Archivo", "Arial Narrow", sans-serif`; while (g.measureText(text).width > w - 56 && --n > 30); g.fillText(text, w / 2, h / 2 + 5); });

/** Schwan auf dem Dach: hängt am Wagen, schwankt mit der Querkraft, hebt im Sprung ab und knallt wieder drauf. locker 0..1 */
export class Dachlast {
  constructor(K, v, schwan) {
    this.K = K; this.v = v; this.sw = schwan; this.locker = 0; this.r = 0; this.rv = 0; this.n = 0; this.nv = 0; this.heb = 0; this.hv = 0; this.alt = new THREE.Vector3().copy(v.vel); this.dach = v.dims.h - .035;
    const g = this.g = new THREE.Group(); g.name = 'dachlast'; v.object3d.add(g); g.position.set(0, this.dach, .16); g.add(schwan.o3); schwan.o3.position.set(0, 0, 0); schwan.o3.rotation.set(0, 0, 0); schwan.o3.scale.setScalar(.92);
    const seil = mat('#e9e2d0', { roughness: .95 }), bogen = (z, h) => { const p = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * PI; p.push(new THREE.Vector3(-cos(a) * .86, -.12 + sin(a) ** .75 * h, z)); } return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 26, .022, 5), seil); }; this.leine = new THREE.Group(); this.leine.add(bogen(.34, 1.2), bogen(-.16, 1.18)); // Muttis Wäscheleine samt Klammern
    const kl = new THREE.InstancedMesh(new THREE.BoxGeometry(.03, .13, .045), mat('#ffffff'), 10); for (let i = 0; i < 10; i++) { const a = (i % 5 + .8) / 5.6 * PI; kl.setMatrixAt(i, M.makeTranslation(-cos(a) * .86, -.16 + sin(a) ** .75 * 1.19, i < 5 ? .34 : -.16)); kl.setColorAt(i, C.set(['#e0483c', '#3f8fd0', '#f0b52c', '#4fa85a'][i % 4])); } this.leine.add(kl); g.add(this.leine);
  }
  update(dt) {
    const { v, K } = this; if (!(dt > 0) || K.da.schwan !== this.sw || this.sw.o3.parent !== this.g) return; const h = v.heading, ax = (v.vel.x - this.alt.x) / dt, az = (v.vel.z - this.alt.z) / dt, ay = (v.vel.y - this.alt.y) / dt; this.alt.copy(v.vel); const quer = klemm(ax * cos(h) - az * sin(h), -28, 28), laengs = klemm(-ax * sin(h) - az * cos(h), -28, 28), l = 1 + this.locker * 1.6;
    this.rv += (-150 * this.r - 9 * this.rv + quer * .62 * l) * dt; this.r = klemm(this.r + this.rv * dt, -.5, .5); this.nv += (-150 * this.n - 9 * this.nv + laengs * .3 * l) * dt; this.n = klemm(this.n + this.nv * dt, -.3, .3);
    const luft = v.airT > .15; this.hv += (luft ? 3.2 - this.heb * 7 : -16) * dt; this.heb += this.hv * dt; if (this.heb > .8) { this.heb = .8; this.hv = min(0, this.hv); } if (this.heb <= 0) { if (this.hv < -1.6) this.bums?.(); this.heb = 0; this.hv = 0; }
    const o = this.sw.o3; o.position.set(this.r * .25, this.heb, 0); o.rotation.set(this.n + this.heb * .3, sin(performance.now() / 400) * this.locker * .06, this.r); this.leine.scale.set(1, 1 + this.heb * .72, 1); this.leine.rotation.z = this.r * .6;
  }
  /** Schwan frei in die Welt stellen (er rutscht vom Dach) */
  frei() { const o = this.sw.o3; if (o.parent !== this.g) return; this.K.ctx.scene.attach(o); this.leine.visible = false; }
  weg() { this.frei(); this.sw.o3.scale.setScalar(1); weg3(this.g); }
}

/** Pfeile auf der Fahrbahn, immer die nächsten 14 */
export class Pfeile {
  constructor(K, W) {
    this.W = W; const s = new THREE.Shape([[-1.5, 1.6], [0, -1.6], [1.5, 1.6], [1.5, 3.2], [0, .1], [-1.5, 3.2]].map((q) => new THREE.Vector2(...q))), g = new THREE.ShapeGeometry(s).rotateX(PI / 2); this.n = 14; this.m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ transparent: true, opacity: .82, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4 }), this.n); this.m.frustumCulled = false; this.m.renderOrder = 3; K.wurzel.add(this.m); this.an = true;
  }
  update(s, tempo, bis) { const { W, m } = this, T = 13, k0 = Math.ceil((s + 9) / T); m.visible = this.an; if (!this.an) return; for (let i = 0; i < this.n; i++) { const q = (k0 + i) * T, d = q - s; if (q > bis || W.aus?.(q)) { m.setMatrixAt(i, M.makeScale(0, 0, 0)); continue; } const o = W.ort(q, W.linie(q)), n = Math.atan2(W.y(q + 2) - W.y(q - 2), 4), f = klemm((d - 6) / 14, .3, 1) * klemm((this.n * T - d) / 30, .3, 1); Q.setFromEuler(E.set(n, o.h, 0, 'YXZ')); M.compose(V.set(o.x, o.y + .09, o.z), Q, S.setScalar(f)); m.setMatrixAt(i, M); const schnell = tempo > W.tempo(q) * 1.3 + 3; m.setColorAt(i, C.set(schnell ? '#ff4a2e' : '#ffc53d')); } S.set(1, 1, 1); m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
  weg() { weg3(this.m); }
}

/** Viele Einzelteile mit Flugbahn: erst Stapel, nach stoss(…) Trümmer */
class Haufen {
  constructor(K, geo, m, teile, farben) { this.K = K; this.t = teile.map((p) => ({ x: p[0], y: p[1], z: p[2], a: p[3] ?? 0, b: p[4] ?? 0, vx: 0, vy: 0, vz: 0, wa: 0, wb: 0, an: false })); this.m = new THREE.InstancedMesh(geo, m, teile.length); this.m.castShadow = true; this.m.frustumCulled = false; this.t.forEach((q, i) => { this.#setz(i); if (farben) this.m.setColorAt(i, C.set(farben[i % farben.length])); }); K.wurzel.add(this.m); this.lebt = 0; }
  #setz(i) { const q = this.t[i]; Q.setFromEuler(E.set(q.a, q.b, 0, 'YXZ')); this.m.setMatrixAt(i, M.compose(V.set(q.x, q.y, q.z), Q, S.set(1, 1, 1))); }
  stoss(vx, vz, hoch = 1) { const v = hypot(vx, vz); this.lebt = 6; for (const q of this.t) { const f = rr(.8, 1.35), s = v * .34; /* schneller als der Wagen, sonst fliegt es der Kamera ins Bild */ q.an = true; q.vx = vx * f + rr(-s, s); q.vz = vz * f + rr(-s, s); q.vy = rr(2, 8) * hoch; q.wa = rr(-11, 11); q.wb = rr(-8, 8); } }
  update(dt) { if (!(this.lebt > 0)) return; this.lebt -= dt; const w = this.K.ctx.world; this.t.forEach((q, i) => { if (!q.an) return; q.vy -= 9.8 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.a += q.wa * dt; q.b += q.wb * dt; if (q.vy < 0) { const y = w.height(q.x, q.z) + .22; if (q.y < y) { q.y = y; q.vy *= -.36; q.vx *= .6; q.vz *= .6; q.wa *= .55; q.wb *= .55; if (abs(q.vy) < .6 && hypot(q.vx, q.vz) < .8) q.an = false; } } this.#setz(i); }); this.m.instanceMatrix.needsUpdate = true; }
  weg() { weg3(this.m); }
}

const ART = {
  senf: { text: 'SENF AB HOF', farbe: '#c98a00', schirm: '#f2b91d', dreck: '#e8b010' }, boeller: { text: 'BÖLLER BILLIG', farbe: '#b3202c', schirm: '#d8303b', dreck: '#ff7ad9' }, obst: { text: 'OBST VON HIER', farbe: '#2f7a3c', schirm: '#4fa85a', dreck: '#c2331f' },
};
/** Stand am Straßenrand, der die Verfolger aufhält: rammen, dahinter rutscht alles aus */
export class Stand {
  constructor(K, W, art, s, d) {
    this.K = K; this.W = W; this.art = art; this.s = s; this.d = d; const A = this.A = ART[art], o = this.o = W.ort(s, d), y = this.y = K.ctx.world.ground(o.x, o.z, o.y + .8, .6).y, c = cos(o.h), z = sin(o.h), T = (r, h, l) => [o.x + c * r + z * l, y + h, o.z - z * r + c * l, 0, o.h]; // r rechts, h hoch, l zurück
    const g = this.g = new THREE.Group(); g.position.set(o.x, y, o.z); g.rotation.y = o.h; const stange = mat('#ded8cb'), stab = new THREE.CylinderGeometry(.04, .04, 2.7, 6); for (const [a, b] of [[-1.7, -1.3], [1.7, -1.3], [-1.7, 1.3], [1.7, 1.3]]) { const m = new THREE.Mesh(stab, stange); m.position.set(a, 1.35, b); g.add(m); }
    const dach = new THREE.Mesh(new THREE.ConeGeometry(2.75, .8, 4, 1).rotateY(PI / 4), mat('#fff', { map: bild(256, 32, (x, w, h) => { for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#fff6e2' : A.schirm; x.fillRect(i * 16, 0, 16, h); } }), side: THREE.DoubleSide })); dach.position.y = 3.05; dach.scale.z = .8; dach.castShadow = true; g.add(dach); const tafel = new THREE.Mesh(new THREE.BoxGeometry(3.5, .84, .06), mat('#fff', { map: schild(A.text, A.farbe), emissive: '#fff', emissiveIntensity: .28 })); tafel.material.emissiveMap = tafel.material.map; tafel.position.set(0, 2.45, 1.42); g.add(tafel); K.wurzel.add(g);
    const h = this.h = []; if (art === 'senf') { const p = []; for (let i = 0; i < 9; i++) p.push(T(-1.3 + i % 5 * .66, .45, .6 - (i / 5 | 0) * .7)); for (let i = 0; i < 5; i++) p.push(T(-1 + i * .5, 1.35, .3)); h.push(new Haufen(K, new THREE.CylinderGeometry(.3, .3, .88, 14), mat('#f0b81c', { roughness: .4 }), p, ['#f3bd22', '#e2a312'])); }
    else { const p = [], q = []; for (let i = 0; i < 12; i++) p.push(T(-1.35 + i % 4 * .9, .26 + (i / 4 | 0) * .52, .55 - (i / 4 | 0) * .3)); h.push(new Haufen(K, new THREE.BoxGeometry(.82, .48, .6), mat('#fff'), p, art === 'obst' ? ['#b98a50', '#a87940'] : ['#e0483c', '#3f8fd0', '#f0b52c', '#4fa85a', '#a04fc0'])); if (art === 'obst') { for (let i = 0; i < 60; i++) q.push(T(rr(-1.6, 1.6), rr(.62, 1.75), rr(-.2, .8))); h.push(new Haufen(K, new THREE.SphereGeometry(.12, 8, 6), mat('#fff', { roughness: .45 }), q, ['#d23a25', '#e8a81f', '#7fb33b', '#d85a1c'])); } else { for (let i = 0; i < 24; i++) q.push(T(rr(-1.5, 1.5), 1.75 + rr(0, .3), rr(-.2, .6))); h.push(new Haufen(K, new THREE.CylinderGeometry(.05, .05, .75, 6), mat('#fff'), q, ['#ffd45a', '#ff5a3c', '#6fb4ff'])); } }
    this.offen = true; this.bis = 0;
  }
  /** überfahren? s, d und Tempo des Wagens auf dem Weg */
  probe(s, d, tempo) { return this.offen && abs(s - this.s) < 3.6 && abs(d - this.d) < 3.1 && tempo > 4; }
  platze(vx, vz) {
    const { K, o, y, A } = this, fx = K.ctx.vehicles.fx, { audio, cam } = K.ctx, v = hypot(vx, vz) || 1; this.offen = false; this.t = 0; this.g.visible = false; for (const h of this.h) h.stoss(vx * .8, vz * .8, this.art === 'boeller' ? 1.6 : 1); audio.play('crash', { pos: V.set(o.x, y + 1, o.z).clone(), vol: .9 }); cam?.shake?.(.55); fx?.debris(o.x, y + 1, o.z, 16, '#d8c8a0', 8);
    for (let i = 0; i < (this.art === 'boeller' ? 12 : 34); i++) fx?.puff({ x: o.x + rr(-1.5, 1.5), y: y + rr(.4, 1.8), z: o.z + rr(-1.5, 1.5), vx: vx * rr(.1, .7) + rr(-6, 6), vy: rr(1, 7), vz: vz * rr(.1, .7) + rr(-6, 6), life: rr(.6, 1.4), s0: .18, s1: rr(.4, 1.1), color: A.dreck, a: .9, g: 9 });
    if (this.art === 'boeller') this.feuer = 26; const lz = -vx / v, lx = vz / v; this.spuren = lz + lx;
  }
  update(dt) { if (this.offen) return; this.t += dt; for (const h of this.h) h.update(dt); if (this.feuer > 0 && (this.ft = (this.ft ?? 0) - dt) <= 0) { this.feuer--; this.ft = rr(.05, .22); const a = random() * 6.3, r = rr(1, 9); this.K.fx.bunt(V.set(this.o.x + cos(a) * r, this.y + rr(1.5, 12), this.o.z + sin(a) * r), rr(.7, 1.3), undefined, this.feuer % 3 > 0); } }
  weg() { weg3(this.g); for (const h of this.h) h.weg(); }
}

/** Schanze: Abschleppanhänger mit hochgestellter Ladefläche. Ende bei s, L lang, H hoch, B breit; dreh = Richtung des Absprungs */
export class Schanze {
  constructor(K, W, s, { L = 11, H = 2.3, B = 4.6, h = null } = {}) {
    this.K = K; const { world } = K.ctx, o = W.ort(s), hh = h ?? o.h, fx = -sin(hh), fz = -cos(hh), rx = cos(hh), rz = -sin(hh); Object.assign(this, { s, L, H, B, h: hh, x: o.x, z: o.z, fx, fz }); this.y0 = W.y(s - L); this.y = W.y(s) + H; const y0 = this.y0, y1 = this.y, g = this.g = new THREE.Group(), P = (l, q, y) => [o.x - fx * l + rx * q, y, o.z - fz * l + rz * q];
    const geo = new THREE.BufferGeometry(), b = B / 2, U = W.y(s), ecken = [P(L, -b, y0), P(L, b, y0), P(0, b, y1), P(0, -b, y1)], seite = [P(L, -b, y0 - .3), P(L, b, y0 - .3), P(0, b, U - .3), P(0, -b, U - .3)], v = [], uv = [], q4 = (a, b, c, d, t = [0, 0, 1, 0, 1, 1, 0, 1]) => { for (const [i, p] of [[0, a], [1, b], [2, c], [0, a], [2, c], [3, d]]) { v.push(...p); uv.push(t[i * 2], t[i * 2 + 1]); } }; q4(ecken[0], ecken[1], ecken[2], ecken[3]); const n1 = v.length / 3; q4(seite[1], seite[2], ecken[2], ecken[1]); q4(seite[3], seite[0], ecken[0], ecken[3]); q4(seite[2], seite[3], ecken[3], ecken[2]); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals(); geo.addGroup(0, n1, 0); geo.addGroup(n1, v.length / 3 - n1, 1);
    const pfeil = bild(256, 512, (c, w, hoch) => { c.fillStyle = '#23272b'; c.fillRect(0, 0, w, hoch); c.fillStyle = '#ffc21f'; for (let i = 0; i < 4; i++) { const y = 40 + i * 122; c.beginPath(); c.moveTo(28, y + 76); c.lineTo(w / 2, y); c.lineTo(w - 28, y + 76); c.lineTo(w - 28, y + 112); c.lineTo(w / 2, y + 38); c.lineTo(28, y + 112); c.fill(); } c.fillStyle = '#e8452e'; c.fillRect(0, 0, 14, hoch); c.fillRect(w - 14, 0, 14, hoch); }); const m = new THREE.Mesh(geo, [mat('#fff', { map: pfeil, side: THREE.DoubleSide, emissive: '#fff', emissiveMap: pfeil, emissiveIntensity: .3 }), mat('#c4551c', { side: THREE.DoubleSide, metalness: .3 })]); m.castShadow = m.receiveShadow = true; g.add(m); K.wurzel.add(g);
    this.col = world.addCollider({ type: 'poly', pts: [ecken[0], ecken[1], ecken[2], ecken[3]].flatMap((e) => [e[0], e[2]]), y0: U - 1, y1, top: (x, z) => { const l = (o.x - x) * fx + (o.z - z) * fz; return y1 + (y0 - y1) * klemm(l / L, 0, 1); }, walkable: true, ghost: true, kind: 'rampe', data: { schanze: true } });
  }
  /** Meter bis zur Kante (positiv = davor) und Versatz nach rechts */
  lage(p) { const dx = this.x - p.x, dz = this.z - p.z; return { l: dx * this.fx + dz * this.fz, q: dx * this.fz - dz * this.fx }; }
  weg() { this.K.ctx.world.removeCollider(this.col); this.g.traverse((c) => { for (const m of [c.material].flat()) { m?.map?.dispose(); m?.dispose(); } c.geometry?.dispose(); }); this.g.removeFromParent(); }
}

/** Nagelband quer über die Spur, von d0 bis d1 */
export class Nagelband {
  constructor(K, W, s, d0, d1) { this.s = s; this.d0 = d0; this.d1 = d1; this.offen = true; const n = Math.ceil((d1 - d0) / .11), g = new THREE.Group(), m = this.m = new THREE.InstancedMesh(new THREE.ConeGeometry(.05, .17, 4), mat('#d5dade', { metalness: .8, roughness: .25 }), n * 3); for (let i = 0; i < n * 3; i++) { const o = W.ort(s + (i % 3 - 1) * .17, d0 + (i / 3 | 0) * .11); m.setMatrixAt(i, M.makeTranslation(o.x, K.ctx.world.ground(o.x, o.z, o.y + .5, .4).y + .11, o.z)); } g.add(m); const a = W.ort(s, (d0 + d1) / 2), b = new THREE.Mesh(new THREE.BoxGeometry(d1 - d0, .05, .62), mat('#fff', { map: bild(512, 32, (c, w, h) => { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#fff' : '#d8281e'; c.fillRect(i * 32, 0, 32, h); } }) })); b.position.set(a.x, K.ctx.world.ground(a.x, a.z, a.y + .5, .4).y + .03, a.z); b.rotation.y = a.h; g.add(b); K.wurzel.add(g); this.g = g; }
  weg() { weg3(this.g); }
}

/** rot-weiße Absperrungen: liste [{ s, d, dreh }] in einem Zeichenaufruf, fallen um, wenn man durchfährt */
export class Sperrzaun {
  constructor(K, W, liste) { this.h = new Haufen(K, new THREE.BoxGeometry(1.75, .95, .07), mat('#fff', { map: bild(256, 128, (c, w, h) => { c.fillStyle = '#3a3d40'; c.fillRect(0, 0, w, h); for (const y of [4, 68]) for (let i = -1; i < 8; i++) { c.fillStyle = i % 2 ? '#fff' : '#d8281e'; c.beginPath(); c.moveTo(i * 36, y + 48); c.lineTo(i * 36 + 36, y + 48); c.lineTo(i * 36 + 56, y); c.lineTo(i * 36 + 20, y); c.fill(); } }), emissive: '#ffffff', emissiveIntensity: .06 }), liste.map((q) => { const o = W.ort(q.s, q.d); return [o.x, K.ctx.world.ground(o.x, o.z, o.y + .6, .5).y + .5, o.z, 0, o.h + (q.dreh ?? 0)]; })); }
  update(dt, p, vx, vz) { let hit = false; for (const q of this.h.t) if (!q.weg && p && hypot(q.x - p.x, q.z - p.z) < 1.9 && abs(q.y - p.y) < 1.6 && hypot(vx, vz) > 3) { q.weg = q.an = hit = true; q.vx = vx * rr(.6, 1); q.vz = vz * rr(.6, 1); q.vy = rr(3, 6); q.wa = rr(-9, 9); q.wb = rr(-6, 6); this.h.lebt = 5; } this.h.update(dt); return hit; }
  weg() { this.h.weg(); }
}
