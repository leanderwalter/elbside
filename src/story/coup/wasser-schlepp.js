// Szene „wasser“: der goldene Schwan am Seil (Schlepp), dazu alles, was auf der Elbe schwimmt und knallt: Schanzen, Sprengfässer, Raketeneinschläge. Bedienung und Ablauf: wasser.js, Boote: wasser-boote.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Kit, cbox, mats, sign } from '../../vehicles/boats-modelle.js';
const { sin, cos, atan2, hypot, min, max, abs, random, PI, exp, sign: vz } = Math, wk = (a) => atan2(sin(a), cos(a)), klemm = (v, a, b) => v < a ? a : v > b ? b : v, rr = (a, b) => a + random() * (b - a);
const A = new THREE.Vector3(), B = new THREE.Vector3(), H = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), S1 = new THREE.Vector3(1, 1, 1), NULL = new THREE.Matrix4().makeScale(0, 0, 0);

/** Wasseroberfläche samt Wellen und Schanzen; am Ufer das Gelände. tief: so weit taucht der Körper ein */
export function flaeche(ctx, x, z, tief = 0) { const l = ctx.world.waterLevel(x, z), h = ctx.world.height(x, z); return l == null ? h : max(l + ctx.boats.wave(x, z) - tief, h); }

/**
 * Der Schwan am Seil. Rechnet mit kleinen Schritten: Seil (zieht nur), Wasserwiderstand, Auftrieb, dazu ein Schub nach außen, sobald man lenkt. Leertaste gibt Schwung: Seil länger, doppelter Schub.
 * p, v, L (Seil jetzt), schwung (0..1), quer (Tempo quer zum Seil), winkel (0 = genau hinten, positiv = links), stoss(n, tempo): prallt ab
 */
export class Schlepp {
  constructor(K, jet, schwan) {
    Object.assign(this, { K, ctx: K.ctx, jet, schwan, L0: 6.6, L: 6.6, schwung: 0, pause: 0, st: 0, quer: 0, winkel: 0, h: jet.heading, dreh: 0, neig: 0, roll: 0, wT: 0, an: true, luft: 0, zug: 0 });
    const s = sin(jet.heading), c = cos(jet.heading), q = schwan.pos, d = hypot(q.x - jet.pos.x, q.z - jet.pos.z); this.p = d < 16 && d > 2.5 ? q.clone() : new THREE.Vector3(jet.pos.x + s * 7, jet.pos.y, jet.pos.z + c * 7); this.v = new THREE.Vector3(jet.vel.x, 0, jet.vel.z); this.h0 = this.haken(new THREE.Vector3());
    this.seil = K.fx.seil(.042); this.y0 = null; this.nase = new THREE.Vector3(); this.#bild(0);
  }
  haken(v = H) { return this.jet.local(0, .52, 1.5, v); }
  setze(x, z) { this.p.set(x, flaeche(this.ctx, x, z, .2), z); this.v.set(0, 0, 0); this.haken(this.h0); this.y0 = null; }
  update(dt, ziel) {
    if (!(dt > 0) || !this.an) return; const { jet, p, v, ctx } = this, h1 = this.haken(), n = klemm(Math.ceil(dt * 120), 1, 8), q = dt / n, hvx = (h1.x - this.h0.x) / dt, hvy = (h1.y - this.h0.y) / dt, hvz = (h1.z - this.h0.z) / dt; if (hypot(h1.x - this.h0.x, h1.z - this.h0.z) > 12) { this.setze(jet.pos.x + sin(jet.heading) * 7, jet.pos.z + cos(jet.heading) * 7); return; }
    this.pause -= dt; this.schwung = max(0, this.schwung - dt / .85); const c = jet.controls, st = jet.driver === 'player' ? klemm(c.steer, -1, 1) : 0; this.st += (st - this.st) * min(1, dt * 9); this.L += (this.L0 + (this.schwung > 0 ? 3.6 : 0) - this.L) * min(1, dt * (this.schwung > 0 ? 7 : 1.6));
    const tempo = hypot(jet.vel.x, jet.vel.z), rx = cos(jet.heading), rz = -sin(jet.heading), y1 = flaeche(ctx, p.x + v.x * dt, p.z + v.z * dt, .2), y0 = this.y0 == null || abs(this.y0 - y1) > 4 ? y1 : this.y0; this.y0 = y1; let zug = 0;
    const dx = p.x - h1.x, dz = p.z - h1.z, bx = sin(jet.heading), bz = cos(jet.heading); this.winkel = atan2(-(dx * rx + dz * rz), dx * bx + dz * bz); // lenkt man rechts, schwingt er nach links aus, höchstens bis neben den Bug
    const kraft = (this.winkel * vz(this.st || 1) > 2 ? 0 : 1) * min(1, tempo / 13) * (26 + 30 * this.schwung) * this.st;
    for (let i = 1; i <= n; i++) {
      const k = i / n, hx = this.h0.x + (h1.x - this.h0.x) * k, hy = this.h0.y + (h1.y - this.h0.y) * k, hz = this.h0.z + (h1.z - this.h0.z) * k, yw = y0 + (y1 - y0) * k, nass = p.y < yw + .12;
      if (nass) { const w = exp(-(1.05 - .5 * this.schwung) * q); v.x *= w; v.z *= w; const dy = (y1 - y0) / dt; if (yw - p.y > .22) { p.y = yw - .22; if (v.y < dy) v.y = min(9, dy); } v.y += ((yw - p.y) * 65 - v.y * 7) * q; } else v.y -= 9.81 * q;
      v.x -= rx * kraft * q * (nass ? 1 : .5); v.z -= rz * kraft * q * (nass ? 1 : .5); if (ziel) { const ax = ziel.x - p.x, az = ziel.z - p.z, l = hypot(ax, az) || 1; v.x += ax / l * 26 * q; v.z += az / l * 26 * q; }
      p.x += v.x * q; p.y += v.y * q; p.z += v.z * q; const ex = p.x - hx, ey = p.y + .6 - hy, ez = p.z - hz, l = hypot(ex, ey, ez) || .01;
      if (l > this.L) { const f = this.L / l, nx = ex / l, ny = ey / l, nz = ez / l; p.x = hx + ex * f; p.y = hy + ey * f - .6; p.z = hz + ez * f; const vr = (v.x - hvx) * nx + (v.y - hvy) * ny + (v.z - hvz) * nz; if (vr > 0) { v.x -= nx * vr; v.y -= ny * vr; v.z -= nz * vr; zug += vr; } }
      else if (l < 3.1) { const nx = ex / l, nz = ez / l; p.x += nx * (3.1 - l); p.z += nz * (3.1 - l); const vr = (v.x - hvx) * nx + (v.z - hvz) * nz; if (vr < 0) { v.x -= nx * vr; v.z -= nz * vr; } } // fährt sich nie selbst über den Schwanz
    }
    this.zug = zug; const ex = p.x - h1.x, ez = p.z - h1.z, l = hypot(ex, ez) || 1; if (zug > .5) { jet.vel.x += ex / l * min(zug, 6) * .045; jet.vel.z += ez / l * min(zug, 6) * .045; } this.quer = ((v.x - hvx) * -ez + (v.z - hvz) * ex) / l; this.straff = l > this.L - .6; this.h0.copy(h1);
    const war = this.luft; this.luft = p.y > y1 + .35 ? this.luft + dt : 0; if (war > .3 && !this.luft) { this.platsch(1.6); ctx.cam?.shake?.(.25); } this.#bild(dt, tempo);
  }
  /** Leertaste: der Schwan holt aus */
  hol() { if (this.pause > 0) return false; this.pause = 1; this.schwung = 1; this.v.y += this.luft ? 0 : 1.6; this.ctx.audio?.play?.('swoosh', { pos: this.p, vol: .9, rate: .7 }); return true; }
  /** prallt an etwas ab: n zeigt vom Hindernis zum Schwan */
  stoss(nx, nz, vx = 0, vz_ = 0, e = .4) { const v = this.v, r = (v.x - vx) * nx + (v.z - vz_) * nz; if (r < 0) { v.x -= nx * r * (1 + e); v.z -= nz * r * (1 + e); } return -r; }
  platsch(k = 1) { const { x, z } = this.p, y = this.ctx.world.waterLevel(x, z); if (y == null) return; this.ctx.water?.splash?.(x, y, z, k); this.ctx.audio?.play?.('splash', { pos: this.p, vol: min(1, .35 + k * .25), rate: .85 }); }
  #bild(dt, tempo = 0) {
    const { p, v, schwan, ctx } = this, o = schwan.o3, hk = this.haken(), zu = atan2(-(hk.x - p.x), -(hk.z - p.z)); this.dreh *= exp(-1.5 * dt); this.h = abs(this.dreh) > 1.2 ? this.h + this.dreh * dt : wk(this.h + this.dreh * dt + wk(zu - this.h) * (1 - exp(-7 * dt))); const t = ctx.time.now, luft = this.luft > .12;
    this.neig += ((luft ? klemm(-v.y * .07, -.6, .7) : -min(.2, tempo * .008) + sin(t * 1.9) * .04) - this.neig) * min(1, dt * (luft ? 3 : 7)); this.roll += (klemm(-this.quer * .045, -.6, .6) + sin(t * 1.3) * .05 - this.roll) * min(1, dt * 7);
    o.position.copy(p); o.rotation.set(-this.neig, this.h, this.roll, 'YXZ'); o.updateMatrixWorld(true); this.nase.set(0, .92, -.78).applyMatrix4(o.matrixWorld); const frei = max(0, this.L - this.nase.distanceTo(hk) - .8); this.seil.setze(hk, this.nase, min(.55, frei * .22));
    if (dt > 0 && !luft && (this.wT -= dt) <= 0) { const sp = hypot(v.x, v.z), y = p.y + .28, f = ctx.vehicles.fx; this.wT = sp > 14 ? .022 : .05; if (sp > 3 && f) { const k = min(1.6, sp / 16), c = cos(this.h), s = sin(this.h), q = klemm(this.quer * .12, -1.4, 1.4); for (const e of [-1, 1]) { const w = 1 + max(0, -e * q) * 1.3; f.puff({ x: p.x + c * e * .75 - s * .7, y, z: p.z - s * e * .75 - c * .7, vx: v.x * .35 + c * e * 3.2 * k * w, vy: rr(1.4, 3.2) * k * w, vz: v.z * .35 - s * e * 3.2 * k * w, life: rr(.45, .85), s0: .2, s1: rr(.8, 1.5) * k, color: '#f1f7f7', a: .6, g: 7.5, drag: 1 }); } } ctx.water?.wake?.(p.x, p.z, atan2(-v.x, -v.z), sp); }
  }
  weg() { this.seil.weg(); }
}

/** Schanze auf Pontons. Die Boote reiten darauf wie auf einer Welle (boats.swell wird für die Szene ergänzt). o: { x, z, h, schild } */
export class Schanze {
  constructor(K, o) {
    Object.assign(this, { K, L: 13, W: 10.5, hoch: 3.3, ...o }); const { L, W, hoch } = this, k = new Kit(), g = new THREE.Group(), n = 9, w = atan2(hoch, L); this.s = sin(o.h); this.c = cos(o.h);
    for (let i = 0; i < n; i++) k.add('matt', cbox(W, .16, hypot(L, hoch) / n - .04, .02), i % 2 ? '#e9e2d0' : '#c8402f', { p: [0, hoch * (i + .5) / n - .06, -L * (i + .5) / n], r: [w, 0, 0] }); // Streifen, Blick −z ist bergauf
    for (const s of [-1, 1]) { k.add('matt', cbox(.3, .5, L + 1, .04), '#3b4246', { p: [s * (W / 2 - .3), .02, -L / 2] }); for (let i = 1; i < 5; i++) { const z = -L * i / 4.2, y = hoch * i / 4.2; k.add('matt', cbox(.18, y, .18, .02), '#59646a', { p: [s * (W / 2 - .4), y / 2 - .15, z] }); } k.add('matt', new THREE.CylinderGeometry(.12, .15, 6.4, 7), '#e9e2d0', { p: [s * (W / 2 + .5), 2.6, -L] }); k.add('light', new THREE.SphereGeometry(.3, 10, 7), '#ffb02e', { p: [s * (W / 2 + .5), 5.95, -L] }); for (let i = 0; i < 5; i++) k.add('light', new THREE.SphereGeometry(.13, 7, 5), '#ffd98a', { p: [s * (W / 2 - .1), hoch * i / 4 + .2, -L * i / 4] }); }
    for (let i = 0; i < 6; i++) k.add('matt', new THREE.CylinderGeometry(.42, .42, 1.6, 12), '#2f5f8f', { p: [(i % 3 - 1) * W * .36, -.12, i > 2 ? -L + .4 : -L * .45], r: [0, 0, PI / 2] });
    const b = k.out(), T = mats(); for (const m of ['matt', 'light']) { const q = new THREE.Mesh(b[m], T[m]); q.castShadow = m === 'matt'; g.add(q); } b.far?.dispose(); const t = this.tafel = sign(o.schild ?? [['KRAUSE AUTOMOBILE', 54], ['Probefahrt ab hier', 40]], W * .82, 1.6); t.position.set(0, 5.1, -L); g.add(t); g.position.set(o.x, K.ctx.world.waterLevel(o.x, o.z) ?? 0, o.z); g.rotation.y = o.h; K.wurzel.add(g); this.o3 = g; this.x = o.x; this.z = o.z; this.h = o.h;
  }
  /** längs (0 Fuß, L Kante), quer */
  lokal(x, z) { const dx = x - this.x, dz = z - this.z, o = this.o ??= { l: 0, q: 0 }; o.l = -(dx * this.s + dz * this.c); o.q = dx * this.c - dz * this.s; return o; }
  hoehe(x, z) { const q = this.lokal(x, z); return q.l < 0 || q.l > this.L || abs(q.q) > this.W / 2 ? 0 : this.hoch * q.l / this.L; }
  weg() { this.o3.removeFromParent(); this.o3.traverse((m) => { if (!m.isMesh) return; m.geometry.dispose(); if (Array.isArray(m.material)) { m.material[4].map?.dispose(); m.material[4].dispose(); } }); }
}

/** schwimmende Sprengfässer, ein Zeichenaufruf. lege({x, z}) → Fass; treffer: knallt, wenn Jetski, Schwan oder Boot sie berühren oder ein Schuss sie trifft; Nachbarn gehen mit hoch */
export class Faesser {
  constructor(K, R, n = 64) {
    this.K = K; this.R = R; this.l = []; const c = (r, h, y, f) => { const g = new THREE.CylinderGeometry(r, r, h, 14).translate(0, y, 0), q = new THREE.Color(f), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) a.set([q.r, q.g, q.b], i); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }, T = [c(.62, 1.7, 0, '#c22a1c'), c(.635, .42, .1, '#f4c52a'), c(.66, .08, .84, '#2a2c2e'), c(.66, .08, -.84, '#2a2c2e'), c(.66, .07, .45, '#8e1d13'), c(.66, .07, -.3, '#8e1d13'), c(.16, .3, 1, '#ffdf7a')];
    this.m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45, metalness: .25, emissive: '#5a1206', emissiveIntensity: .55 }); this.m.defines = { ...this.m.defines, TROCKEN: '' }; this.netz = new THREE.InstancedMesh(mergeGeometries(T), this.m, n); this.netz.frustumCulled = false; this.netz.castShadow = true; this.netz.count = 0; for (const g of T) g.dispose(); K.wurzel.add(this.netz); this.n = n; this.los = K.ctx.bus.on('waffe:schuss', () => this.#schuss());
  }
  lege(o) { if (this.l.length >= this.n) this.l.shift(); const f = { x: o.x, z: o.z, y: o.y ?? null, vx: o.vx ?? 0, vy: o.vy ?? 0, vz: o.vz ?? 0, ph: random() * 6, t: 0, zu: -1, reihe: o.reihe }; this.l.push(f); return f; }
  zuend(f, nach = 0) { if (f.zu < 0 || f.zu > nach) f.zu = nach; }
  /** Fadenkreuz auf einem Fass? */
  #schuss() { const { camera } = this.K.ctx; camera.getWorldDirection(A); let b = null, m = 1e9; for (const f of this.l) { B.set(f.x, f.y ?? 1, f.z).sub(camera.position); const l = B.length(), t = B.dot(A); if (t < 4 || l > 130) continue; const q = Math.sqrt(max(0, l * l - t * t)); if (q < 1 + l * .022 && t < m) { m = t; b = f; } } if (b) { this.K.lauf.treffer++; this.zuend(b, .02); } }
  update(dt) {
    const { K, R, l } = this, { ctx } = K, J = R.jet, S = R.schlepp; for (let i = l.length - 1; i >= 0; i--) {
      const f = l[i]; f.t += dt; const wy = (R.pegel ?? .94) + ctx.boats.wave(f.x, f.z) + .12 + sin(ctx.time.now * 1.6 + f.ph) * .07; if (f.y == null) f.y = wy; if (f.vy || f.y > wy + .1) { f.vy -= 9.81 * dt; f.y += f.vy * dt; if (f.y < wy) { f.y = wy; f.vy = 0; ctx.vehicles.fx?.splash(f.x, wy, f.z, 1); } } else f.y = wy; f.x += f.vx * dt; f.z += f.vz * dt; f.vx *= exp(-dt); f.vz *= exp(-dt);
      const dj = hypot(J.pos.x - f.x, J.pos.z - f.z), ds = hypot(S.p.x - f.x, S.p.z - f.z); if (f.zu < 0 && f.t > .35) { if (dj < 2 && J.pos.y < f.y + 1.4) this.zuend(f); else if (ds < 2 && S.p.y < f.y + 2.2) { this.zuend(f); f.schwan = true; } else for (const b of R.boote) if (!b.tot && f.von !== b && hypot(b.pos.x - f.x, b.pos.z - f.z) < 2.6 && !f.reihe) { this.zuend(f); break; } }
      if (f.zu >= 0 && (f.zu -= dt) < 0) { l.splice(i, 1); this.#knall(f, dj); }
      else { EU.set(sin(ctx.time.now * 1.2 + f.ph) * .16, f.ph, cos(ctx.time.now * 1.4 + f.ph) * .16); if (f.y > wy + .2) EU.x += f.t * 6; M.compose(A.set(f.x, f.y, f.z), Q.setFromEuler(EU), S1); this.netz.setMatrixAt(i, M); }
    }
    this.netz.count = l.length; this.netz.instanceMatrix.needsUpdate = true;
  }
  #knall(f, dj) {
    const { K, R } = this; wasserKnall(K, f, 1.05, f.reihe && f.nr % 3); for (const g of this.l) if (g !== f && hypot(g.x - f.x, g.z - f.z) < 7.5) this.zuend(g, .07 + random() * .06); for (const b of [...R.boote]) if (!b.tot && hypot(b.pos.x - f.x, b.pos.z - f.z) < 7) b.sprengt(f);
    if (dj < 6 && K.ctx.player.vehicle === R.jet) { const k = 1 - dj / 8; K.treffer(22 * k + 4, f); R.jet.vel.y += 4.5 * k; } if (hypot(R.schlepp.p.x - f.x, R.schlepp.p.z - f.z) < 4) { R.schlepp.v.y += 5; R.schlepp.dreh += rr(-9, 9); }
  }
  weg() { this.los?.(); this.netz.removeFromParent(); this.netz.geometry.dispose(); this.netz.dispose(); this.m.dispose(); }
}

/** Explosion auf dem Wasser: Feuerball, Rauch und eine Säule, die wieder herunterregnet. sparsam: weniger Teilchen (Kettenreaktion) */
export function wasserKnall(K, p, gr = 1, sparsam = false) {
  const { ctx } = K, f = ctx.vehicles.fx, y = ctx.world.waterLevel(p.x, p.z) ?? p.y ?? 1; if (f) { const n = sparsam ? 4 : 8; for (let i = 0; i < n; i++) f.puff({ x: p.x + rr(-.8, .8) * gr, y: y + rr(.2, 1.4) * gr, z: p.z + rr(-.8, .8) * gr, vx: rr(-5, 5) * gr, vy: rr(2, 8) * gr, vz: rr(-5, 5) * gr, life: rr(.35, .7), s0: 1.4 * gr, s1: rr(3, 5.4) * gr, color: i % 3 ? '#ff8a2a' : '#ffe09a', a: .95, add: true, glow: 3.2, drag: 3 });
    for (let i = 0; i < n; i++) f.puff({ x: p.x + rr(-1, 1) * gr, y: y + rr(1, 3) * gr, z: p.z + rr(-1, 1) * gr, vx: rr(-2, 2), vy: rr(2, 5) * gr, vz: rr(-2, 2), life: rr(1.4, 2.8), s0: .9 * gr, s1: rr(4, 6.5) * gr, color: i % 2 ? '#2d2a28' : '#55504b', a: .55, drag: 1.3 }); for (let i = 0; i < n * 2; i++) { const a = random() * 6.28, r = rr(.2, 3.4) * gr; f.puff({ x: p.x + cos(a) * .7, y, z: p.z + sin(a) * .7, vx: cos(a) * r, vy: rr(5, 12) * gr, vz: sin(a) * r, life: rr(.9, 1.7), s0: .35, s1: rr(1, 2.2) * gr, color: '#eef6f6', a: .7, g: 9.8, drag: .5 }); } if (!sparsam) f.debris(p.x, y + .6, p.z, 8, '#7a2016', 9 * gr); }
  if (!sparsam) ctx.water?.splash?.(p.x, y, p.z, 3); ctx.audio?.play?.('boom', { pos: { x: p.x, y, z: p.z }, vol: sparsam ? .6 : .95, rate: rr(.88, 1.12) }); const d = hypot(ctx.camera.position.x - p.x, ctx.camera.position.z - p.z); if (d < 90) ctx.cam?.shake?.(klemm((sparsam ? .5 : 1) * gr * (1 - d / 90), .04, .9));
}

/** Raketen, die auf einem angesagten Fleck einschlagen: rote Ringe auf dem Wasser zeigen, wohin. schuss(von, x, z, { flug s, r, schaden }) */
export class Einschlaege {
  constructor(K, R) { this.K = K; this.R = R; this.g = new THREE.RingGeometry(.86, 1, 40).rotateX(-PI / 2); this.g2 = new THREE.CircleGeometry(.86, 32).rotateX(-PI / 2); this.l = Array.from({ length: 8 }, () => { const o = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: '#ff3a20', transparent: true, opacity: .9, depthWrite: false, toneMapped: false, fog: false }), m2 = m.clone(); o.add(new THREE.Mesh(this.g, m), new THREE.Mesh(this.g2, m2)); o.visible = false; o.renderOrder = 5; K.wurzel.add(o); return { o, m, m2, t: 0, an: false }; }); }
  schuss(von, x, z, { flug = 1.35, r = 4.6, schaden = 11 } = {}) {
    const e = this.l.find((q) => !q.an); if (!e || this.K.ruht) return false; const { ctx } = this.K, y = ctx.world.waterLevel(x, z); if (y == null) return false; Object.assign(e, { an: true, t: 0, flug, r, schaden, x, z, y }); e.o.position.set(x, y + .16, z); e.o.visible = true; const ziel = { x, y: y + .3, z }, d = hypot(x - von.x, y - von.y, z - von.z); this.K.fx.rakete({ von, ziel, v: d / flug, wende: 5, streu: .22, r: 2.2, dauer: flug + .7, bei: () => this.#auf(e) }); ctx.audio?.play?.('beep', { vol: .3, rate: 1.5 }); return true;
  }
  #auf(e) { if (!e.an) return; e.an = false; e.o.visible = false; const { K, R } = this, J = R.jet; wasserKnall(K, e, .9); const d = hypot(J.pos.x - e.x, J.pos.z - e.z); if (d < e.r && K.ctx.player.vehicle === J) { K.treffer(e.schaden * (1.2 - d / e.r * .5), e); J.vel.y += 3; } for (const b of [...R.boote]) if (!b.tot && !b.boss && hypot(b.pos.x - e.x, b.pos.z - e.z) < 4) b.sprengt(e); }
  update(dt) { for (const e of this.l) if (e.an) { e.t += dt; const k = min(1, e.t / e.flug), s = e.r * (1.35 - .35 * k); e.o.scale.set(s, 1, s); e.m.opacity = .55 + .4 * sin(e.t * 22); e.m2.opacity = .08 + .3 * k; e.o.position.y = e.y + .16 + this.K.ctx.boats.swell(e.x, e.z); if (e.t > e.flug + .8) this.#auf(e); } }
  weg() { this.g.dispose(); this.g2.dispose(); for (const e of this.l) { e.an = false; e.o.removeFromParent(); e.m.dispose(); e.m2.dispose(); } }
}
