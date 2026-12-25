// Gemeinsame Fahrzeugbasis: Starrkörper mit festen Teilschritten (120 Hz), Zwischenbildern, Kollision mit der Welt, Wasser, Aufrichten.
//
// class Vehicle        Basis für alles (Boote, Flugzeuge, Reittiere ...). Eigene Fahrzeuge erben davon und überschreiben:
//   forces(h)          Kräfte eines Teilschritts: this.force(fx,fy,fz, px,py,pz) in N an einem Weltpunkt, this.torque(x,y,z) in Nm (Welt),
//                      this.impulse(jx,jy,jz, px,py,pz), this.accel(ax,ay,az) in m/s² am Schwerpunkt. Achsen (Welt): this.R rechts, this.U oben, this.B hinten.
//                      Schwerkraft ist schon drin (def.gravity = 0 schaltet sie ab). this.velAt(px,py,pz,out) = Geschwindigkeit eines Punkts.
//   visual(dt)         einmal je Bild, nachdem Lage und object3d stehen (Propeller drehen, Ruder bewegen ...)
//   input(input, dt)   eigene Tastenbelegung, wenn der Spieler steuert (sonst Voreinstellung aus vehicles.js)
//   onWater(dt, level) eigener Umgang mit Wasser (sonst: Autos treiben kurz und sinken)
// class WheelVehicle   Raycast-Federung mit beliebig vielen Rädern, Reifen mit Schräglaufkurve. Autos, Lkw, Traktor; Zweiräder mit phys.lean.
//
// def (Auszug): { kind, name:{de}, dims:{l,w,h}, seat:[x,y,z], mass, com:[y,z], wheels:[{x,z,r,steer,drive,...}], phys:{...} }
// Lage: Ursprung = Bodenhöhe unter der Fahrzeugmitte, Blick nach -z. heading/pitch/roll = Euler YXZ; pitch > 0 = Nase hoch, roll > 0 = rechte Seite hoch (Neigung nach links).
// Von außen setzen geht immer: v.pos, v.heading, v.vel verändern oder v.place(x, z, heading, y?). v.kinematic = true: Lage kommt nur von außen (Verkehr), ein harter Stoß macht das Fahrzeug wieder frei.
import * as THREE from 'three';
import { along, ribbon } from '../world/world.js';
import { edition } from '../core/edition.js';
import { Drift } from './drift.js';
export const H = 1 / 120, G = 9.81;
/** Haftung je Belag (1 = trockener Asphalt), Rollwiderstand in m/s², Unebenheit in m */
export const GRIP = { asphalt: 1, bridge: 1, cobble: .87, paving: .95, solid: .95, platform: .95, gravel: .7, ballast: .62, grass: .64, pitch: .68, park: .66, garden: .64, meadow: .58, field: .55, forest: .58, sand: .52, water: .4 };
export const ROLL = { asphalt: .12, bridge: .12, cobble: .18, paving: .13, gravel: .4, ballast: .9, grass: .75, pitch: .6, park: .65, garden: .7, meadow: .95, field: 1.3, forest: 1, sand: 2, water: 2.5 };
export const BUMP = { cobble: .006, gravel: .012, ballast: .035, grass: .016, park: .012, garden: .014, meadow: .026, field: .04, forest: .03, sand: .02 };
export const LOOSE = { gravel: 1, ballast: 1, grass: .5, meadow: .6, field: 1.2, forest: .8, sand: 1.4, park: .4, garden: .5, pitch: .3 };
/** Haftungsfaktor des Wetters */
export function wetGrip(weather) { if (edition.winter) return weather === 'snow' ? .87 : weather === 'fog' ? .94 : .96; /* Winter-Edition: gestreut, die Schwalbe bleibt fahrbar */ return { rain: .78, storm: .7, snow: .5, fog: .96 }[weather] ?? 1; }

const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const _e = new THREE.Euler(0, 0, 0, 'YXZ'), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _w = new THREE.Vector3();
let ids = 0; const TOUCH = []; TOUCH.n = 0;
function pip(p, x, z) { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; }

export class Vehicle {
  /** Radkasten/Bodenfreiheit für Kontakt mit dem Boden */
  constructor(ctx, type, def, o = {}) {
    this.ctx = ctx; this.world = ctx.world; this.type = type; this.def = def; this.id = ++ids; this.kind = def.kind ?? 'other'; this.name = def.name ?? { de: type };
    this.dims = { l: 4, w: 1.8, h: 1.5, ...def.dims }; this.color = o.color ?? null; this.temp = !!o.temp; this.driver = o.driver ?? null; this.health = 100; this.parked = false; this.asleep = false; this.kinematic = false; this.removed = false;
    this.object3d = new THREE.Group(); this.object3d.name = 'fahrzeug:' + type; this.object3d.rotation.order = 'YXZ';
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.heading = 0; this.pitch = 0; this.roll = 0; this.speed = 0; this.wheelsOnGround = 0; this.wheels = [];
    this.seat = new THREE.Vector3(...(def.seat ?? [0, .9, 0])); this.controls = { throttle: 0, steer: 0, brake: 0, handbrake: 0, up: 0, pitch: 0, roll: 0, yaw: 0, horn: false, boost: false };
    const { l, w, h } = this.dims, m = this.mass = def.mass ?? 1000; const c = def.com ?? [h * .34, 0]; this.com = { y: c[0], z: c[1] ?? 0 };
    const k = def.inertia ?? [1, 1, 1]; this.I = { x: m / 12 * (l * l + h * h) * k[0], y: m / 12 * (l * l + w * w) * k[1], z: m / 12 * (w * w + h * h) * 1.3 * k[2] };
    this.p = new THREE.Vector3(); this.p0 = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.q0 = new THREE.Quaternion(); this.w = new THREE.Vector3();
    this.R = new THREE.Vector3(1, 0, 0); this.U = new THREE.Vector3(0, 1, 0); this.B = new THREE.Vector3(0, 0, 1); this.N = new THREE.Vector3(0, 1, 0);
    this._pub = { x: 0, y: 0, z: 0, h: 0 }; this.near = []; this.walk = []; this.rad = Math.hypot(l, w) / 2; this.contacts = 0; this.age = 0; this.still = 0; this.water = 0; this.sunk = 0; this.sinking = 0; this.good = null; this.goodT = 0; this.stuckT = 0; this.flipT = 0; this.righting = 0; this.crashT = 0; this.airT = 0; this.surface = 'asphalt'; this.grip = 1; this.collider = null; this._bs = null; this._bn = 0;
    // Prüfpunkte rundum für Mauern: Ecken und Seitenmitten, leicht eingerückt
    const r = this.hr = Math.min(.24, w * .22), a = w / 2 - r, b = l / 2 - r, n = Math.max(1, Math.round(l / 2.2)); this.hull = []; for (const s of [-1, 1]) { for (let i = 0; i <= n; i++) this.hull.push([s * a, -b + 2 * b * i / n]); } this.hull.push([0, -b], [0, b]);
  }

  // --- Lage ---
  /** an einen Ort stellen, Geschwindigkeit null. y: Hinweis für Brücken/Dächer (Bodenhöhe wird gesucht) */
  place(x, z, heading = this.heading, y) {
    this.vel.set(0, 0, 0); this.w.set(0, 0, 0); this.wake(); this.p.set(x, y ?? this.world.height(x, z), z); this._broad(); this.level = this.world.waterLevel(x, z);
    if (y == null) { const g = this.world.ground(x, z), t = this.world.height(x, z); y = this.kind === 'boat' && this.level != null ? Math.max(this.level, t) : g.kind === 'bridge' ? g.y : this.groundY(x, z, t, .6); } else y = Math.max(y, this.groundY(x, z, y, .8)); // Brücke ja, Hausdach nur mit y
    this._set(x, y, z, heading, 0, 0); this.settle?.(); this._publish(1); this.still = this.sinking = this.water = this.righting = this.flipT = 0; return this;
  }
  _set(x, y, z, h, p, r) { this.q.setFromEuler(_e.set(p, h, r, 'YXZ')); this.q0.copy(this.q); this._axes(); const { y: cy, z: cz } = this.com; this.p.set(x + this.U.x * cy + this.B.x * cz, y + this.U.y * cy + this.B.y * cz, z + this.U.z * cy + this.B.z * cz); this.p0.copy(this.p); }
  _axes() { const { x, y, z, w } = this.q; this.R.set(1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)); this.U.set(2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)); this.B.set(2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)); }
  /** Lage für dieses Bild: a = Anteil zwischen den letzten beiden Teilschritten */
  _publish(a) {
    const o = this.object3d; _q.slerpQuaternions(this.q0, this.q, a); _v.lerpVectors(this.p0, this.p, a); _w.set(0, this.com.y, this.com.z).applyQuaternion(_q); this.pos.subVectors(_v, _w); _e.setFromQuaternion(_q, 'YXZ'); this.heading = _e.y; this.pitch = _e.x; this.roll = _e.z;
    this.speed = -(this.vel.x * this.B.x + this.vel.y * this.B.y + this.vel.z * this.B.z); o.position.copy(this.pos); o.quaternion.copy(_q); const u = this._pub; u.x = this.pos.x; u.y = this.pos.y; u.z = this.pos.z; u.h = this.heading;
  }
  /** übernimmt Änderungen, die jemand von außen an pos/heading gemacht hat */
  _sync() { const u = this._pub, dx = this.pos.x - u.x, dy = this.pos.y - u.y, dz = this.pos.z - u.z; if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) > 1e-3) { this.wake(); this.p.x += dx; this.p.y += dy; this.p.z += dz; this.p0.copy(this.p); } if (Math.abs(this.heading - u.h) > 1e-4) { this.wake(); _q.setFromAxisAngle(_v.set(0, 1, 0), this.heading - u.h); _w.subVectors(this.p, this.pos).applyQuaternion(_q); this.p.addVectors(this.pos, _w); this.p0.copy(this.p); this.q.premultiply(_q); this.q0.copy(this.q); this._axes(); } }
  /** ein Punkt des Fahrzeugs (rechts, oben, hinten) in Weltkoordinaten, passend zum Bild */
  local(x, y, z, out = new THREE.Vector3()) { return out.set(x, y, z).applyQuaternion(this.object3d.quaternion).add(this.object3d.position); }

  // --- Kräfte ---
  impulse(jx, jy, jz, px, py, pz) {
    const m = 1 / this.mass; this.vel.x += jx * m; this.vel.y += jy * m; this.vel.z += jz * m; if (px === undefined) return;
    const rx = px - this.p.x, ry = py - this.p.y, rz = pz - this.p.z; this.torqueImpulse(ry * jz - rz * jy, rz * jx - rx * jz, rx * jy - ry * jx);
  }
  torqueImpulse(tx, ty, tz) { const { R, U, B, I, w } = this, a = (tx * R.x + ty * R.y + tz * R.z) / I.x, b = (tx * U.x + ty * U.y + tz * U.z) / I.y, c = (tx * B.x + ty * B.y + tz * B.z) / I.z; w.x += R.x * a + U.x * b + B.x * c; w.y += R.y * a + U.y * b + B.y * c; w.z += R.z * a + U.z * b + B.z * c; }
  force(fx, fy, fz, px, py, pz) { this.impulse(fx * H, fy * H, fz * H, px, py, pz); }
  accel(ax, ay, az) { this.vel.x += ax * H; this.vel.y += ay * H; this.vel.z += az * H; }
  torque(tx, ty, tz) { this.torqueImpulse(tx * H, ty * H, tz * H); }
  /** Drehbeschleunigung (rad/s²) um eine Weltachse, unabhängig von der Masse */
  spin(ax, ay, az) { this.w.x += ax * H; this.w.y += ay * H; this.w.z += az * H; }
  velAt(px, py, pz, out = _v) { const rx = px - this.p.x, ry = py - this.p.y, rz = pz - this.p.z, w = this.w; return out.set(this.vel.x + w.y * rz - w.z * ry, this.vel.y + w.z * rx - w.x * rz, this.vel.z + w.x * ry - w.y * rx); }

  // --- Umgebung ---
  /** Körper in der Nähe für dieses Bild sammeln (einmal je Bild) */
  _broad() {
    const r = this.rad + Math.hypot(this.vel.x, this.vel.z) * .06 + 1.2, { near, walk } = this; near.length = walk.length = 0;
    for (const c of this.world.near(this.p.x, this.p.z, r)) { if (c.kind === 'vehicle' || c.data === this) continue; if (c.walkable) walk.push(c); if (!c.ghost) near.push(c); }
  }
  /** Bodenhöhe inkl. Brücken und Straßenaufbau, höchstens y + step */
  groundY(x, z, y = 1e9, step = .5) {
    let g = this.world.height(x, z); const f = this._road; if (f) { const o = f(x, z, g); if (o > g) g = o; }
    for (const c of this.walk) { if (x < c.bb[0] || x > c.bb[2] || z < c.bb[1] || z > c.bb[3]) continue; const t = c.top ? c.top(x, z) : c.y1; if (t == null || t <= g || t > y + step) continue; if (c.type === 'circle' ? (x - c.x) ** 2 + (z - c.z) ** 2 < c.r * c.r : pip(c.pts, x, z)) g = t; }
    return g;
  }

  // --- Ablauf ---
  /** Contract: einmal je Bild. Der Fuhrpark ruft stattdessen begin / step / end im Gleichtakt aller Fahrzeuge. */
  update(dt) { this.begin(dt); this._acc = Math.min(.05, (this._acc ?? 0) + dt); while (this._acc >= H) { this.step(H); this._acc -= H; } this.end(dt, this._acc / H); }
  begin(dt) { this._sync(); this.age += dt; this._broad(); this.crashT -= dt; if ((this._wt = (this._wt ?? this.id % 7 * .02) - dt) <= 0) { this._wt = .12; this.level = this.world.waterLevel(this.p.x, this.p.z); } this.water = this.level == null ? 0 : Math.max(0, this.level - this.pos.y); this.prepare?.(dt); }
  step(h) {
    this.p0.copy(this.p); this.q0.copy(this.q); this._axes(); if (this.def.gravity !== 0) this.vel.y -= G * (this.def.gravity ?? 1) * h;
    if (this.righting > 0) this._right(h); else { this.forces(h); this._ground(h); }
    const { p, q, w, vel } = this, s = vel.length(), a = w.length(); const vm = this.def?.vmax ?? 200; if (!(s < vm)) vel.multiplyScalar(s > 0 && s < 1e6 ? vm / s : 0); if (!(a < 12)) w.multiplyScalar(a > 0 && a < 1e6 ? 12 / a : 0);
    p.x += vel.x * h; p.y += vel.y * h; p.z += vel.z * h; const x = w.x * h / 2, y = w.y * h / 2, z = w.z * h / 2, { x: a1, y: b1, z: c1, w: d1 } = q; q.set(a1 + x * d1 + y * c1 - z * b1, b1 + y * d1 + z * a1 - x * c1, c1 + z * d1 + x * b1 - y * a1, d1 - x * a1 - y * b1 - z * c1).normalize();
    if (this.near.length) this._walls(h);
    if (!Number.isFinite(p.x + p.y + p.z + q.x + q.w)) { this.w.set(0, 0, 0); this.vel.set(0, 0, 0); const g = this.good ?? { x: this._pub.x || 0, z: this._pub.z || 0, h: 0 }; this._set(g.x, this.world.height(g.x, g.z), g.z, g.h, 0, 0); }
  }
  forces() {}
  end(dt, a) {
    this._publish(a); const g = this.world.height(this.p.x, this.p.z); if (this.p.y < g - 3) this.p.y = this.p0.y = g + this.com.y; // nie unter der Welt
    this._stuck(dt); if (this.onWater) this.onWater(dt, this.level); this.visual?.(dt);
    // einschlafen: steht still und niemand sitzt drin
    const quiet = !this.driver && !this.kinematic && this.vel.lengthSq() < .02 && this.w.lengthSq() < .01 && !this.controls.throttle && !this.righting; this.still = quiet ? this.still + dt : 0; if (this.still > 1.2 && this.canSleep !== false && !(this.sinking && !this.temp)) this.sleep(); // Versunkene bleiben wach, bis der Fuhrpark sie birgt oder wegräumt
  }
  /** Lage nur aus Boden bestimmen (Höhe, Nicken, Wanken) für von außen geführte Fahrzeuge: v.pos.x/z, v.heading setzen, dann v.snap() */
  snap() { const { x, z } = this.pos; this.p.set(x, this.pos.y, z); this._broad(); this._set(x, this.groundY(x, z, this.pos.y, 1), z, this.heading, 0, 0); if (this.settle) this.settle(); else this._publish(1); }
  /** ein Bild als geführtes Fahrzeug */
  kin(dt) {
    const o = this.pos, u = this._pub; if (dt > 0) { (this._kv ??= new THREE.Vector3()).set(o.x - u.x, 0, o.z - u.z).multiplyScalar(1 / dt); if (this._kv.lengthSq() > 3600) this._kv.set(0, 0, 0); this.vel.copy(this._kv); } this._set(o.x, o.y, o.z, this.heading, this.pitch, this.roll); u.x = o.x; u.y = o.y; u.z = o.z; u.h = this.heading; this.object3d.position.copy(o); this.object3d.quaternion.copy(this.q);
    if (dt > 0) { this.speed = -(this.vel.x * this.B.x + this.vel.z * this.B.z); if (this.P) { this.steerAngle += (this.controls.steer * this.P.steer * .7 - this.steerAngle) * Math.min(1, dt * 8); for (const w of this.wheels) { w.omega = this.speed / w.r; w.angle = w.steer ? this.steerAngle * w.steer : 0; w.c = 0; w.slip = 0; w.on = true; } this.rpm = .15 + .7 * Math.min(1, Math.abs(this.speed) / this.vm * 1.6 % 1); } this.age += dt; this.visual?.(dt); }
  }
  sleep() { if (this.asleep) return; this.asleep = true; this.vel.set(0, 0, 0); this.w.set(0, 0, 0); this.p0.copy(this.p); this.q0.copy(this.q); this._publish(1); if (this.solid !== false) this._body(); }
  _body() { const { l, w, h } = this.dims; this.world.removeCollider(this.collider); this.collider = this.world.addCollider({ type: 'box', x: this.pos.x, z: this.pos.z, w: w * .96, d: l * .98, rot: this.heading, y0: this.pos.y - .3, y1: this.pos.y + h * Math.max(.4, this.U.y), top: this.def.top ? (x, z) => this.def.top(this, x, z) : undefined, walkable: true, kind: 'vehicle', data: this }); }
  wake() { this.still = 0; if (!this.asleep) return; this.asleep = false; this.world.removeCollider(this.collider); this.collider = null; }
  repair() { this.health = 100; this.sinking = 0; }
  dispose() { this.removed = true; this.world.removeCollider(this.collider); this.collider = null; this.object3d.removeFromParent(); }

  // --- Boden gegen Aufbau (Überschlag, Aufsetzen) ---
  _ground(h) {
    const { l, w, h: H0 } = this.dims, { R, U, B, p, com } = this, up = U.y, clr = this.def.clear ?? .16; let n = 0; const calm = this.wheelsOnGround === this.wheels.length && this.wheels.length > 2 && up > .96 && !this.bodyContacts && (this._cg = (this._cg ?? 0) + 1) % 4;
    for (let i = calm ? 8 : 0; i < 8; i++) {
      const top = i > 3; if (top && up > .75) break; const lx = (i & 1 ? 1 : -1) * w * (top ? .36 : .46), ly = (top ? H0 * .97 : clr) - com.y, lz = (i & 2 ? 1 : -1) * l * (top ? .3 : .47) - com.z;
      const x = p.x + R.x * lx + U.x * ly + B.x * lz, y = p.y + R.y * lx + U.y * ly + B.y * lz, z = p.z + R.z * lx + U.z * ly + B.z * lz, g = this.groundY(x, z, y, .6), pen = g - y; if (pen <= 0) continue; n++;
      const v = this.velAt(x, y, z), N = this.N; const nx = N.x * .7, nz = N.z * .7, ny = Math.sqrt(1 - nx * nx - nz * nz), vn = v.x * nx + v.y * ny + v.z * nz, m = this.mass * .28; let j = 0; if (vn < 0) j = -vn * 1.1 * m; j += Math.min(pen, .2) * m * 6 * (h * 120) * .5; const tx = v.x - nx * vn, ty = v.y - ny * vn, tz = v.z - nz * vn, t = Math.hypot(tx, ty, tz) || 1, f = Math.min(t * m, .45 * j + .2 * m * G * h) / t;
      if (vn < -3 && this.crashT <= 0) this._crash(-vn * .5, x, y, z, null, null); this.impulse(nx * j - tx * f, ny * j - ty * f, nz * j - tz * f, x, y, z); if (pen > .05) { const k = (pen - .05) * .15; p.y += k; } this.scrapeAt = { x, y, z, v: t };
    }
    this.scrape = n ? Math.min(1, (this.scrape ?? 0) + h * 8) : Math.max(0, (this.scrape ?? 0) - h * 8); this.bodyContacts = n;
    if (!this.wheelsOnGround && n < 3 || up < .6) { // sanft Richtung „Räder unten“ drehen, damit Sprünge gelingen
      const k = (this.def.upright ?? 1) * (n ? 9 : 1.8) * (up < 0 ? 1.5 : 1) * h; this.w.x -= U.z * k; this.w.z += U.x * k; }
  }
  _stuck(dt) {
    const up = this.U.y, slow = this.vel.lengthSq() < 4, c = this.controls;
    if (up < .45 && slow && !this.kinematic && this.def.upright !== 0) { this.flipT += dt; if (this.flipT > .9 && !this.righting) { this.righting = 1; this._rh = this.heading; this._ry = null; } } else this.flipT = 0;
    if (this.wheelsOnGround >= Math.min(3, this.wheels.length) && up > .9 && this.water < .4) { this.goodT -= dt; if (this.goodT <= 0 && this.vel.lengthSq() > 9) { this.goodT = 1; this.good2 = this.good; this.good = { x: this.pos.x, y: this.pos.y, z: this.pos.z, h: this.heading }; } }
    if (this.driver && this.wheels.length && !this.sinking) { const t = c.throttle; if (Math.abs(t) > .5 && this.vel.lengthSq() < .16 && !c.handbrake) { this.stuckT += dt; if (Math.sign(t) !== this._st) { this._st = Math.sign(t); this._sw = (this._sw ?? 0) + 1; } if (this.stuckT > 3.5 && this._sw > 1 || this.stuckT > 9) this.rescue(); } else if (this.vel.lengthSq() > 2) { this.stuckT = 0; this._sw = 0; } }
  }
  /** weich auf die Räder stellen */
  _right(h) { const g = this.groundY(this.p.x, this.p.z, this.p.y, .5); this.righting = Math.max(0, this.righting - h / .85); this.vel.multiplyScalar(.96); this.w.multiplyScalar(.9); this.vel.y += G * (this.def.gravity ?? 1) * h; const y = g + this.com.y + Math.sin(Math.min(1, this.righting * 1.15) * Math.PI) * .5 + .04; this.p.y += (y - this.p.y) * Math.min(1, h * 9); _q.setFromEuler(_e.set(0, this._rh, 0, 'YXZ')); this.q.slerp(_q, Math.min(1, h * 7)); if (this.righting === 0) { this.vel.set(0, 0, 0); this.w.set(0, 0, 0); this.flipT = 0; } }
  /** zurück an die letzte gute Stelle, sonst auf die nächste Straße */
  rescue() { this.stuckT = 0; this._sw = 0; const g = this.good2 ?? this.good; this.good = this.good2 = null; if (g && Math.hypot(g.x - this.pos.x, g.z - this.pos.z) < 80) { this.place(g.x, g.z, g.h, g.y + .3); } else { const r = this.world.roads.nearest(this.pos.x, this.pos.z, 200, (e) => e.c <= 7 && !e.tu); if (r) this.place(r.x, r.z, r.heading, r.y); } this.ctx.bus.emit('vehicle:rescue', { v: this }); }

  // --- Mauern, Pfosten, Bäume ---
  _walls() {
    const R = this.rad + .3, px = this.p.x, pz = this.p.z, lo = this.p.y - this.com.y, hi = lo + this.dims.h;
    for (let i = this.near.length - 1; i >= 0; i--) {
      const c = this.near[i]; if (c.bb[0] > px + R || c.bb[2] < px - R || c.bb[1] > pz + R || c.bb[3] < pz - R || c.y0 > hi || c.gone) continue;
      if (!c.top && c.y1 < lo + .32) continue; if (c.kind === 'bridge' && c === this._bs && (this._bn = (this._bn + 1) % 5)) continue; if (c.kind === 'bridge') { const t = c.top(px, pz); if (t != null && (t < lo + .6 || t - 1.2 > hi)) { this._bs = c; this._bn = 0; continue; } this._bs = null; } if (c.type === 'circle') this._post(c, lo, hi); else this._wall(c, lo, hi);
    }
  }
  _axis2() { let fx = this.B.x, fz = this.B.z; const l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l; return [fx, fz]; } // hinten in der Ebene; rechts = (fz, -fx)
  _post(c, lo, hi) {
    if (c.top) { const t = c.top(c.x, c.z) ?? c.y1; if (t < lo + .32 || t < lo) return; } const [bx, bz] = this._axis2(), o = this.pos0(), dx = c.x - o.x, dz = c.z - o.z, lx = dx * bz - dz * bx, lz = dx * bx + dz * bz, a = this.dims.w / 2, b = this.dims.l / 2;
    let qx = clamp(lx, -a, a), qz = clamp(lz, -b, b), nx = lx - qx, nz = lz - qz, d = Math.hypot(nx, nz), pen; if (d >= c.r) return;
    if (d < 1e-5) { const ex = a - Math.abs(lx), ez = b - Math.abs(lz); if (ex < ez) { nx = Math.sign(lx) || 1; nz = 0; pen = ex + c.r; qx = nx * a; } else { nx = 0; nz = Math.sign(lz) || 1; pen = ez + c.r; qz = nz * b; } } else { nx /= d; nz /= d; pen = c.r - d; }
    // Normale zeigt vom Pfosten zum Auto
    this._hit(c, o.x + bz * qx + bx * qz, o.z - bx * qx + bz * qz, -(bz * nx + bx * nz), -(-bx * nx + bz * nz), pen);
  }
  /** Fußpunkt der Mitte (x,z) im Teilschritt */
  pos0() { const o = this._o0 ??= { x: 0, y: 0, z: 0 }; o.x = this.p.x - this.U.x * this.com.y - this.B.x * this.com.z; o.y = this.p.y - this.U.y * this.com.y - this.B.y * this.com.z; o.z = this.p.z - this.U.z * this.com.y - this.B.z * this.com.z; return o; }
  _wall(c, lo, hi) {
    const p = c.pts, [bx, bz] = this._axis2(), r = this.hr; if (c._s == null) { let s = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) s += p[j] * p[i + 1] - p[i] * p[j + 1]; c._s = s > 0 ? 1 : -1; }
    const cin = pip(p, this.p.x, this.p.z);
    for (const [lx, lz] of this.hull) {
      const o = this.pos0(), x = o.x + bz * lx + bx * lz, z = o.z - bx * lx + bz * lz; if (x < c.bb[0] - r || x > c.bb[2] + r || z < c.bb[1] - r || z > c.bb[3] + r) continue;
      if (c.top) { const t = c.top(x, z); if (t == null) continue; if (t < lo + (c.kind === 'bridge' ? .8 : .35) || c.kind === 'bridge' && t - 1.1 > hi) continue; }
      let bd = 1e9, nx = 0, nz = 0, qx = 0, qz = 0, inn = pip(p, x, z);
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
        const ex = p[i] - p[j], ez = p[i + 1] - p[j + 1], L = Math.hypot(ex, ez); if (L < 1e-4) continue; const ox = ez / L * c._s, oz = -ex / L * c._s; if (!cin && (this.p.x - p[j]) * ox + (this.p.z - p[j + 1]) * oz < 0) continue; // nur Kanten, die zum Auto zeigen
        const t = clamp(((x - p[j]) * ex + (z - p[j + 1]) * ez) / L / L, 0, 1), X = p[j] + ex * t, Z = p[j + 1] + ez * t, d = Math.hypot(x - X, z - Z); if (d < bd) { bd = d; qx = X; qz = Z; if (inn || d < 1e-4) { nx = ox; nz = oz; } else { nx = (x - X) / d; nz = (z - Z) / d; } }
      }
      if (bd > 1e8 || !inn && bd >= r) continue; this._touch(x - nx * r, z - nz * r, nx, nz, inn ? bd + r : r - bd);
    }
    // Hausecken, die in die Seite ragen
    const a = this.dims.w / 2, b = this.dims.l / 2; if (!cin && !c.top) for (let i = 0; i < p.length; i += 2) { const o = this.pos0(), dx = p[i] - o.x, dz = p[i + 1] - o.z, lx = dx * bz - dz * bx, lz = dx * bx + dz * bz, ex = a - Math.abs(lx), ez = b - Math.abs(lz); if (ex <= .01 || ez <= .01) continue; let nx, nz, pen; if (ex < ez) { nx = -Math.sign(lx); nz = 0; pen = ex; } else { nx = 0; nz = -Math.sign(lz); pen = ez; } this._touch(p[i], p[i + 1], bz * nx + bx * nz, -bx * nx + bz * nz, pen); }
    // Berührungen mit gleicher Richtung zu einer zusammenfassen: das Auto legt sich ruhig an die Wand
    const T = TOUCH; for (let i = 0; i < T.n; i++) { const t = T[i]; if (t.w) this._hit(c, t.x / t.w, t.z / t.w, t.nx, t.nz, t.pen); } T.n = 0;
  }
  _touch(x, z, nx, nz, pen) { const T = TOUCH; for (let i = 0; i < T.n; i++) { const t = T[i]; if (t.nx * nx + t.nz * nz > .985) { const w = pen + .002; t.x += x * w; t.z += z * w; t.w += w; if (pen > t.pen) t.pen = pen; return; } } const t = T[T.n] ??= {}; T.n++; t.w = pen + .002; t.x = x * t.w; t.z = z * t.w; t.nx = nx; t.nz = nz; t.pen = pen; }
  /** Stoß gegen etwas Festes: Punkt (x,z), Normale zum Auto, Eindringtiefe */
  _hit(c, x, z, nx, nz, pen) {
    const m = this.mass, I = this.I.y, rx = x - this.p.x, rz = z - this.p.z, rn = rz * nx - rx * nz, K = 1 / m + rn * rn / I, v = this.vel, w = this.w; let vx = v.x + w.y * rz, vz = v.z - w.y * rx; const vn = vx * nx + vz * nz;
    const soft = c.onHit ?? c.data?.onHit; if (vn < -1.5 && typeof soft === 'function') { try { if (soft.call(c.data ?? c, this, -vn, { x, z, nx, nz }) === true) { c.gone = true; const i = this.near.indexOf(c); if (i >= 0) this.near.splice(i, 1); v.multiplyScalar(Math.max(.6, 1 - 60 / m)); this._crash(-vn * .25, x, this.p.y, z, c, null, true); return; } } catch (e) { console.error('[fahrzeug] onHit', e); } }
    if (c.gone) return; if (c.bruch && vn < -2.5) { const r = c.bruch(this, -vn, x, z); if (r != null) { this._umgefahren(c); const d = -vn - r, k = d * (.7 + .3 / (K * m)); v.x += nx * k; v.z += nz * k; w.y += clamp(rn * d / (K * I) * .4, -1.6, 1.6); this._crash(d, x, this.p.y, z, c, null); return; } } // knickt ab: stark gebremst, aber weiter
    const l = Math.min(pen, .5) / K * .8; this.p.x += nx * l / m; this.p.z += nz * l / m; const da = l * rn / I; if (Math.abs(da) > 1e-6) { _q.setFromAxisAngle(_v.set(0, 1, 0), da); this.q.premultiply(_q); this._axes(); }
    if (vn >= 0) return; const e = vn < -2 ? (c.bounce ?? this.def.bounce ?? .16) : 0, j = -(1 + e) * vn / K, tx = -nz, tz = nx, vt = vx * tx + vz * tz, rt = rz * tx - rx * tz, Kt = 1 / m + rt * rt / I, jt = clamp(-vt / Kt, -.22 * j, .22 * j), y = this.p.y - this.com.y * .3;
    this.impulse(nx * j + tx * jt, 0, nz * j + tz * jt, x, y, z); this._crash(j / m, x, this.p.y, z, c, null); this.wallT = .2; if (Math.abs(vt) > 3) { this.scrape = 1; this.scrapeAt = { x, y: this.p.y, z, v: Math.abs(vt) }; }
  }
  /** Körper c ist umgefahren und steht nicht mehr im Weg */
  _umgefahren(c) { c.gone = true; for (const L of [this.near, this.walk]) { const i = L.indexOf(c); if (i >= 0) L.splice(i, 1); } }
  /** meldet einen Aufprall; force = Tempoänderung in m/s */
  _crash(force, x, y, z, collider, other, light) {
    if (force < 1.1 || this.crashT > 0 && force < (this.lastCrash ?? 0) * 1.5) return; this.crashT = .25; this.lastCrash = force; if (!light && !this.def.tough) this.health = Math.max(0, this.health - Math.max(0, force - 2.5) * (this.def.fragile ?? 1.3));
    if (force > 3) this.mk?.aus(); this.onCrash?.(force, x, y, z); this.ctx.bus.emit('vehicle:crash', { v: this, force, x, y, z, collider, other });
  }

  /** Auto im Wasser: treibt kurz, blubbert, sinkt. */
  onWater(dt, level) {
    const d = this.water, h = this.dims.h; if (d < .05 || this.kind === 'boat') { if (this.sinking && d < .3) this.sinking = 0; return; }
    if ((d > Math.max(.6, h * .42) || this.sinking && d > h * .28) && !this.kinematic) this.sinking += dt; else this.sinking = 0; // flache Furten gehen
  }
}

/** Stoß zwischen zwei Fahrzeugen (Rechtecke von oben, Trennachsen). Wird vom Fuhrpark je Teilschritt gerufen. true bei Berührung. nurPruefen: nichts bewegen.
 *  b darf der Wagen eines Mitspielers sein (b.gast): Er wiegt, was er wiegt, damit a genau seinen Anteil abbekommt, verschoben wird hier aber nur a. Den anderen Anteil rechnet sein eigener Rechner, b.anstoss zeigt ihn schon einmal an. */
export function collidePair(a, b, nurPruefen = false) {
  const oa = a.pos0(), ob = b.pos0(); if (Math.abs(oa.y - ob.y) > (oa.y > ob.y ? b.dims.h : a.dims.h)) return false; const dx = ob.x - oa.x, dz = ob.z - oa.z; if (dx * dx + dz * dz > (a.rad + b.rad) ** 2) return false;
  const [ax, az] = a._axis2(), [bx, bz] = b._axis2(), A = [[az, -ax, a.dims.w / 2], [ax, az, a.dims.l / 2]], Bx = [[bz, -bx, b.dims.w / 2], [bx, bz, b.dims.l / 2]]; let best = 1e9, nx = 0, nz = 0;
  for (const S of [A, Bx]) for (const [ux, uz] of S) { let ra = 0, rb = 0; for (const [vx, vz, e] of A) ra += Math.abs(ux * vx + uz * vz) * e; for (const [vx, vz, e] of Bx) rb += Math.abs(ux * vx + uz * vz) * e; const s = dx * ux + dz * uz, o = ra + rb - Math.abs(s); if (o <= 0) return false; if (o < best) { best = o; const g = s > 0 ? 1 : -1; nx = ux * g; nz = uz * g; } } // Normale von a nach b
  if (nurPruefen) return true;
  let cx = 0, cz = 0, n = 0; const add = (P, S, o, D, q) => { for (const i of [-1, 1]) for (const j of [-1, 1]) { const x = o.x + S[0][0] * S[0][2] * i + S[1][0] * S[1][2] * j, z = o.z + S[0][1] * S[0][2] * i + S[1][1] * S[1][2] * j, ex = x - q.x, ez = z - q.z; if (Math.abs(ex * D[0][0] + ez * D[0][1]) <= D[0][2] + .02 && Math.abs(ex * D[1][0] + ez * D[1][1]) <= D[1][2] + .02) { cx += x; cz += z; n++; } } }; add(a, A, oa, Bx, ob); add(b, Bx, ob, A, oa); if (n) { cx /= n; cz /= n; } else { cx = (oa.x + ob.x) / 2; cz = (oa.z + ob.z) / 2; }
  if (a.asleep) a.wake(); if (b.asleep) b.wake(); const fa = a.kinematic, fb = b.kinematic, va = fa ? a._kv ?? a.vel : a.vel, vb = fb ? b._kv ?? b.vel : b.vel, wa = fa ? 0 : a.w.y, wb = fb ? 0 : b.w.y;
  const rax = cx - a.p.x, raz = cz - a.p.z, rbx = cx - b.p.x, rbz = cz - b.p.z, ka = raz * nx - rax * nz, kb = rbz * nx - rbx * nz, vx = vb.x + wb * rbz - va.x - wa * raz, vz = vb.z - wb * rbx - va.z + wa * rax, vn = vx * nx + vz * nz;
  if (vn < -2.2) { if (fa) { free(a); return collidePair(a, b); } if (fb && !b.gast) { free(b); return collidePair(a, b); } }
  const gast = !!b.gast, lose = gast ? !!b.driver && !b.fest : !fb, ma = fa ? 0 : 1 / a.mass, mb = lose ? 1 / b.mass : 0, ia = fa ? 0 : 1 / a.I.y, ib = lose ? 1 / b.I.y : 0; if (!ma && !mb) return true; const S = ma + mb, c = Math.min(best, .5) * (gast ? .3 / ma : .5 / S); if (ma) { a.p.x -= nx * c * ma; a.p.z -= nz * c * ma; } if (mb && !gast) { b.p.x += nx * c * mb; b.p.z += nz * c * mb; }
  if (vn >= 0) return true; const K = S + ka * ka * ia + kb * kb * ib, j = -(1 + (vn < -1.5 ? .3 : 0)) * vn / K, tx = -nz, tz = nx, vt = vx * tx + vz * tz, jt = clamp(-vt / (S * 1.6), -.3 * j, .3 * j), ix = nx * j + tx * jt, iz = nz * j + tz * jt, y = (a.p.y + b.p.y) / 2;
  if (ma) { a.impulse(-ix, 0, -iz, cx, a.p.y - a.com.y * .25, cz); a.bumped = .35; a._crash(j * ma, cx, y, cz, null, b); } if (gast) { b.vel.x += ix * mb; b.vel.z += iz * mb; b.anstoss?.(ix, iz, mb, cx - b.p.x, cz - b.p.z); } else if (mb) { b.impulse(ix, 0, iz, cx, b.p.y - b.com.y * .25, cz); b.bumped = .35; b._crash(j * mb, cx, y, cz, null, a); } return true;
}
/** ein von außen geführtes Fahrzeug wird durch einen Stoß wieder zum freien Körper */
function free(v) { v.kinematic = false; v.knocked = 4; if (v._kv) v.vel.copy(v._kv); v._sync(); v.ctx.bus.emit('vehicle:knocked', { v }); }

const PH = { acc: 5.5, pow: 60, vmax: 160, vrev: 28, brk: 10, mu: 1.12, muR: 1.0, slide: .74, peak: .13, freq: 1.75, damp: .42, travel: .16, arb: .35, rollInf: .8, pitchInf: 1.15, steer: .6, steerRate: 5.5, counter: .55, yawDamp: .9, stab: 3.2, drive: 'f', coast: .7, hb: .42, gears: 5, shift: .18, air: 1, biss: 1.8 };
export class WheelVehicle extends Vehicle {
  constructor(ctx, type, def, o) {
    super(ctx, type, def, o); const P = this.P = { ...PH, ...def.phys }, ws = def.wheels; this.wb = 1;
    let zf = 1e9, zr = -1e9; for (const w of ws) { zf = Math.min(zf, w.z); zr = Math.max(zr, w.z); } this.wb = Math.max(.5, zr - zf); const mid = (zf + zr) / 2, cz = this.com.z, nF = ws.filter((w) => w.z <= mid).length, nR = ws.length - nF, sf = nR ? clamp((zr - cz) / this.wb, .15, .85) : 1; // Achslast vorn
    this.wheels = ws.map((w, i) => { const front = w.z <= mid || !nR, share = (front ? sf / nF : (1 - sf) / nR), m = this.mass * share, om = 2 * Math.PI * (w.freq ?? P.freq), c0 = G / om / om; return { i, x: w.x, z: w.z, r: w.r ?? .31, w: w.w ?? .2, front, share, m, k: m * om * om, d: 2 * P.damp * m * om, c0, steer: w.steer ?? (front ? 1 : 0), drive: w.drive ?? (P.drive === 'a' || (P.drive === 'f') === front), hb: w.hb ?? !front, c: 0, gy: null, on: false, Fn: 0, spin: 0, omega: 0, angle: 0, slip: 0, surf: 'asphalt', load: 1, px: 0, py: 0, pz: 0 }; });
    let xl = 0, xr = 0; for (const w of ws) { xl = Math.min(xl, w.x); xr = Math.max(xr, w.x); } this.track = Math.max(.3, xr - xl);
    this.nd = this.wheels.filter((w) => w.drive).length || 1; this.steerAngle = 0; this.steerIn = 0; this.hb = 0; this.gear = 1; this.rpm = 0; this.shiftT = 0; this.load = 0; this.slide = 0; this.spinning = 0; this._sf = 0; this.gravX = 0;
    const vm = P.vmax / 3.6, rr = ROLL.asphalt; this.ca = Math.max(.00005, (P.pow / vm - rr) / vm / vm); this.vm = vm; if (def.engine === false) this.ca = def.ca ?? .0012;
  }
  /** ruhige Lage aus den vier Radpunkten (Abstellen ohne Zappeln) */
  settle() {
    const h = this.heading0(), s = Math.sin(h), k = Math.cos(h), o = this.pos0(); let f = 0, r = 0, L = 0, R = 0, nf = 0, nr = 0, nl = 0, n2 = 0, xs = 0, zf = 0, zr = 0; const y = o.y;
    for (const w of this.wheels) { const g = this.groundY(o.x + k * w.x + s * w.z, o.z - s * w.x + k * w.z, y, 1); if (w.front) { f += g; zf += w.z; nf++; } else { r += g; zr += w.z; nr++; } if (w.x < 0) { L += g; nl++; } else { R += g; n2++; } xs += Math.abs(w.x); w.gy = g; w.c = 0; w.on = true; }
    const F = f / (nf || 1), B = nr ? r / nr : F, zF = zf / (nf || 1), zR = nr ? zr / nr : zF + 1, p = nr ? Math.atan2(F - B, zR - zF) : 0, t = xs / this.wheels.length * 2, ro = nl && n2 && t > .3 ? Math.atan2(R / n2 - L / nl, t) : 0; this._set(o.x, B + (F - B) * (zR / ((zR - zF) || 1)), o.z, h, clamp(p, -.6, .6), clamp(ro, -.5, .5)); this.wheelsOnGround = this.wheels.length; this._publish(1);
  }
  heading0() { return Math.atan2(this.B.x, this.B.z); }
  prepare(dt) {
    // Belag reihum je Rad, Wetter
    const w = this.wheels[this._sf++ % this.wheels.length], c = this.ctx, near = this.driver === 'player' || this._sf < 5; if (near || this._sf % 3 === 0) { const s = Math.abs(this.p.y - this.com.y - this.world.height(w.px || this.p.x, w.pz || this.p.z)) > 1.2 ? 'asphalt' : this.world.surface(w.px || this.p.x, w.pz || this.p.z); w.surf = s; if (this._sf < 5) for (const q of this.wheels) q.surf = s; if (w.i === 0) this.surface = s; }
    this.wx = wetGrip(c.sky?.weather); this.bumped = Math.max(0, (this.bumped ?? 0) - dt); this.wallT = Math.max(0, (this.wallT ?? 0) - dt);
  }
  forces(h) {
    const { P, controls: c, wheels: ws, R, U, B, p, N, com, mass: M } = this, ox = p.x - U.x * com.y - B.x * com.z, oy = p.y - U.y * com.y - B.y * com.z, oz = p.z - U.z * com.y - B.z * com.z, uy = Math.max(.35, U.y), two = !!P.lean;
    const eng = this.def.engine !== false && this.health > 0 ? (this.health < 25 ? .55 : this.health < 50 ? .8 : 1) : this.def.engine === false ? 0 : .5, dead = this.sinking > 1.5 || !!this.wrack;
    // --- Federung ---
    let on = 0, fy = 0, ry = 0, ly = 0, riy = 0, nf = 0, nr = 0, nl = 0, nri = 0; const spd = this.vel.length();
    for (const w of ws) {
      const x = ox + R.x * w.x + B.x * w.z, y = oy + R.y * w.x + B.y * w.z, z = oz + R.z * w.x + B.z * w.z; let g = this.groundY(x, z, y, Math.max(.45, w.r)); const b = BUMP[w.surf]; if (b && spd > .5) g += b * (Math.sin(x * 2.1 + z * 1.3) + Math.sin(x * -1.2 + z * 2.7 + 1)) * (this.def.bumpy ?? 1);
      w.gy = w.gy == null || Math.abs(g - w.gy) > 1.5 ? g : w.gy + (g - w.gy) * .45; w.px = x; w.py = y; w.pz = z; if (w.front) { fy += w.gy; nf++; } else { ry += w.gy; nr++; } if (w.x < 0) { ly += w.gy; nl++; } else { riy += w.gy; nri++; }
    }
    { // Ebene unter den Rädern
      let bx = B.x, bz = B.z; const l = Math.hypot(bx, bz) || 1; bx /= l; bz /= l; const sl = clamp(nr && nf ? (ry / nr - fy / nf) / this.wb : 0, -1.2, 1.2); let sr = 0; if (nl && nri && !two) sr = clamp((riy / nri - ly / nl) / this.track, -1, 1); else { const n = this.world.normal(p.x, p.z, _w); sr = -(n.x * bz - n.z * bx) / n.y; }
      const nx = -(bx * sl + bz * sr), nz = -(bz * sl - bx * sr), q = 1 / Math.sqrt(nx * nx + nz * nz + 1); N.x += (nx * q - N.x) * .3; N.y += (q - N.y) * .3; N.z += (nz * q - N.z) * .3; }
    const UN = Math.max(.4, U.x * N.x + U.y * N.y + U.z * N.z); let cl = 0, cr = 0;
    for (const w of ws) { const v = this.velAt(w.px, w.py, w.pz); w.cv = -(v.x * N.x + v.y * N.y + v.z * N.z) / UN; w.c = (w.gy - w.py) / uy; w.on = w.c > -w.c0 && U.y > .25; if (w.x < 0) cl += w.on ? w.c : -w.c0; else cr += w.on ? w.c : -w.c0; }
    const arb = nl && nri ? P.arb * (cl / nl - cr / nri) / 2 : 0;
    for (const w of ws) {
      if (!w.on) { w.Fn = 0; continue; } on++; let f = w.k * (w.c + w.c0) + w.d * w.cv + (w.x < 0 ? 1 : -1) * arb * w.k; const o = w.c - P.travel; if (o > 0) f += w.k * 7 * o + (w.cv > 0 ? w.d * 2.4 * w.cv : 0); w.Fn = clamp(f, 0, w.m * G * 7); if (w.Fn <= 0) continue;
      const j = w.Fn * h; this.impulse(N.x * j, N.y * j, N.z * j, w.px, w.py, w.pz);
      if (o > .22) { const k = (o - .22) * .2; p.y += k; }
    }
    this.wheelsOnGround = on; const vf = -(this.vel.x * B.x + this.vel.y * B.y + this.vel.z * B.z), av = Math.abs(vf);
    if (on) { if (this.airT > .35 && this.onLand) this.onLand(this.airT); this.airT = 0; } else this.airT += h;
    // --- Lenkung: schnell da, bei Tempo begrenzt auf das, was die Reifen halten ---
    const vs0 = this.vel.x * R.x + this.vel.y * R.y + this.vel.z * R.z, beta = av > 3 ? Math.atan2(vs0, av) * Math.sign(vf || 1) : 0; this.beta = beta; // > 0: rutscht nach rechts
    let tgt = clamp(c.steer, -1, 1); const rate = P.steerRate * (Math.abs(tgt) < Math.abs(this.steerIn) || tgt * this.steerIn < 0 ? 1.7 : 1) / (1 + av * .022); this.steerIn += clamp(tgt - this.steerIn, -rate * h, rate * h);
    const muA = P.mu * (GRIP[this.surface] ?? .8) * this.wx, lim = Math.min(P.steer, Math.atan(this.wb * muA * G * 1.02 / Math.max(4, vf * vf)) + P.peak * .8), sl = clamp(Math.abs(beta) / .35, 0, 1), want = this.steerIn * lerp(lim, P.steer, sl * .7) + (vf > 3 ? clamp(beta, -.7, .7) * P.counter * (1 - Math.abs(this.hb) * .5) : 0); this.steerAngle += clamp(want, -P.steer, P.steer) - this.steerAngle;
    // --- Antrieb ---
    let thr = clamp(c.throttle, -1, 1), a = 0; const boost = c.boost ? P.boost ?? 1 : 1; if (dead) thr = 0; if (this.shiftT > 0) this.shiftT -= h;
    const berg = Math.max(0, -B.y) * G * clamp(1.4 - av / 8, 0, 1); // kleiner Gang: am Berg mehr Zugkraft
    if (thr > 0) a = Math.min(P.acc + berg, P.pow / Math.max(1.5, vf)) * thr * (vf < -1 ? 1.4 : 1) * (this.shiftT > 0 ? Math.min(1, .15 + berg * .6) : 1); else if (thr < 0) { const vr = P.vrev / 3.6; a = -Math.min(P.acc * .75, P.pow / Math.max(1.5, av)) * -thr * clamp((vr + vf) / 1.2, 0, 1); } a *= eng * boost; if (this.def.engine === false && thr && !dead) a = Math.sign(thr) * 1.3 * clamp(2.4 - vf * Math.sign(thr), 0, 1); // anschieben
    this.load = thr; const hb = c.handbrake ? 1 : 0; this.hb += (hb - this.hb) * Math.min(1, h * (hb ? 22 : 1.9)); let brk = clamp(c.brake, 0, 1); const biss = brk && !two && this.driver === 'player' ? P.biss : 1; /* fester Tritt des Spielers: mehr Bremskraft und längs mehr Haftung, Lenken bleibt möglich */ const V0 = Math.hypot(this.vel.x, this.vel.z), mk = this.driver === 'player' && !two && this.kind === 'car' && !this.def.freeroll && !this.kinematic ? (this.mk ??= new Drift(this)) : (this.mk?.aus(), null);
    const quer = mk ? mk.teil(h, { hb, lenk: clamp(c.steer, -1, 1), gas: thr, brems: brk, V: V0, boden: on >= Math.min(3, ws.length), ist: beta, q: muA * G * 1.32, vor: vf > 2 }) : false; if (quer) { this.hb = 0; if (mk.hops) { mk.hops = false; this.vel.y += .4; } this.steerAngle = clamp(beta * .9 + mk.st * .12, -P.steer, P.steer); } if (mk?.dir && a > 0) a *= clamp(.6 - (V0 - mk.v0) * .09, .08, .6); /* im Drift hält er das Tempo, schnell wird er danach */ if (mk?.turbo > 0 && V0 < this.vm * 1.12) a += mk.schub; const hold = !this.driver || !thr && av < .5 && !this.def.freeroll;
    // --- Reifen ---
    let slide = 0, spinS = 0; const vx0 = this.vel.x, vy0 = this.vel.y, vz0 = this.vel.z;
    for (const w of ws) {
      w.lock = false; if (!w.on || w.Fn <= 0) { w.slip *= .9; w.lat = 0; if (w.drive && thr) w.omega += (thr * 60 - w.omega) * h * 2; else w.omega *= 1 - h * .6; w.jx = w.jy = w.jz = 0; continue; }
      const d = w.steer ? this._acker(w) : 0; w.angle = d; const s = Math.sin(d), k = Math.cos(d); let fx = -B.x * k + R.x * s, fyy = -B.y * k + R.y * s, fz = -B.z * k + R.z * s; const q = fx * N.x + fyy * N.y + fz * N.z; fx -= N.x * q; fyy -= N.y * q; fz -= N.z * q; const l = 1 / (Math.hypot(fx, fyy, fz) || 1); fx *= l; fyy *= l; fz *= l; const sx = fyy * N.z - fz * N.y, sy = fz * N.x - fx * N.z, sz = fx * N.y - fyy * N.x; // rechts
      const v = this.velAt(w.px, w.py, w.pz), vl = v.x * fx + v.y * fyy + v.z * fz, vs = v.x * sx + v.y * sy + v.z * sz, sg = GRIP[w.surf] ?? .8, ld = w.m * G, Fe = .45 * ld + .55 * Math.min(w.Fn, ld * 2.2); let mu = (w.front ? P.mu : P.mu * P.muR) * sg * this.wx * (this.driver || this.kinematic ? 1 : .55); const lim2 = mu * Fe * h, limL = lim2 * biss;
      // längs
      let jl = 0, lock = false; if (w.drive) jl = a * M / this.nd * h; const rr = (ROLL[w.surf] ?? .5) * (P.rollRes ?? 1) + (thr || c.brake ? 0 : P.coast * (this.def.freeroll ? 0 : 1)); jl -= clamp(vl * w.m, -rr * w.m * h, rr * w.m * h);
      if (brk) { const b = P.brk * biss * brk * w.m * h; jl -= clamp(vl * w.m, -b, b); } if (hold) jl -= clamp(vl * w.m, -4 * w.m * h, 4 * w.m * h); let muL = 1; if (hb && w.hb && !quer) { lock = av > .8; jl = -clamp(vl * w.m, -lim2 * .62, lim2 * .62); }
      if (w.hb) muL = 1 - (1 - P.hb) * this.hb; let wsp = 0; if (Math.abs(jl) > limL) { wsp = Math.min(1, Math.abs(jl) / limL - 1 + .25) * (thr ? 1 : .6); jl = Math.sign(jl) * limL * .93; }
      // quer: Schräglaufkurve mit Abfall hinter dem Höhepunkt
      const al = Math.atan2(Math.abs(vs), Math.abs(vl) + .6), xx = al / P.peak, sh0 = xx < 1 ? Math.sin(xx * 1.5708) : 1 - (1 - P.slide) * clamp((xx - 1) / 2.4, 0, 1), lo = clamp((spd - 1.5) / 4, 0, 1), sh = lerp(1, sh0, lo), room = Math.sqrt(Math.max(.2, 1 - (jl / limL) ** 2 * (lock ? .85 : .62))); let js = Math.min(Math.abs(vs) * w.m * .85, lim2 * sh * muL * room) * -Math.sign(vs); if (quer) { js = 0; if (mk.dir && !w.front) wsp = Math.max(wsp, .9); }
      w.jx = fx * jl + sx * js; w.jy = fyy * jl + sy * js; w.jz = fz * jl + sz * js; w.fj = jl; w.sj = js; w.lock = lock;
      const sk = Math.max(xx > 1.25 ? clamp((xx - 1.25) / 2, 0, 1) * clamp(Math.abs(vs) / 3, 0, 1) : 0, lock ? clamp(av / 6, 0, 1) : 0, wsp * (av < 14 ? 1 : .4)); w.slip += (sk - w.slip) * Math.min(1, h * 25); slide = Math.max(slide, sk); spinS = Math.max(spinS, wsp);
      const om = lock ? 0 : vl / w.r * (1 + wsp * (thr ? .8 : -.6)) + (wsp && av < 3 ? Math.sign(a) * wsp * 22 : 0); w.omega += (om - w.omega) * Math.min(1, h * 40);
    }
    const rg = clamp(1.6 - Math.abs(R.x * N.x + R.y * N.y + R.z * N.z) * 7, 0, 1); // je schräger, desto weniger kippt die Reifenkraft: nur Bordsteine und Stöße werfen um
    for (const w of ws) if (w.jx || w.jz || w.jy) { const hS = com.y * (1 - P.rollInf * rg), hL = com.y * (1 - P.pitchInf * (biss > 1 ? 1.2 / biss : 1)), t = Math.abs(w.sj) / (Math.abs(w.sj) + Math.abs(w.fj) + 1e-6), hh = lerp(hL, hS, t); this.impulse(w.jx, w.jy, w.jz, w.px + U.x * hh, w.py + U.y * hh, w.pz + U.z * hh); }
    this.slide += (slide - this.slide) * Math.min(1, h * 20); this.spinning = spinS;
    if (quer) { // im Drift führt nicht der Reifen, sondern der Drift: Fahrtrichtung dreht mit om, die Nase steht um beta dazu quer, das Tempo bleibt
      const ph = mk.om * h, cs = Math.cos(ph), sn = Math.sin(ph), { x, z } = this.vel; this.vel.x = x * cs + z * sn; this.vel.z = z * cs - x * sn; const e = Math.atan2(B.x, B.z) - Math.atan2(-this.vel.x, -this.vel.z), ist = Math.atan2(Math.sin(e), Math.cos(e)), wu = this.w.x * U.x + this.w.y * U.y + this.w.z * U.z, d = (clamp(mk.om + (mk.beta - ist) * mk.zieh, -3.2, 3.2) - wu) * (1 - Math.exp(-14 * h)), wank = mk.dir * 2.6 * h;
      this.w.x += U.x * d + B.x * wank; this.w.y += U.y * d + B.y * wank; this.w.z += U.z * d + B.z * wank; if (mk.dir) slide = Math.max(slide, .85);
    }
    // Luftwiderstand, Gierdämpfung, sanfte Stabilisierung
    const df = this.ca * av * h * (boost > 1 ? .7 : 1); this.vel.x -= this.vel.x * df; this.vel.z -= this.vel.z * df; const wy = this.w.x * U.x + this.w.y * U.y + this.w.z * U.z;
    if (on && !quer) { const k = P.yawDamp * h * (this.hb > .3 ? .5 : 1); let yaw = -wy * k; if (av > 4 && vf > 0) yaw += -beta * h * clamp(on / ws.length, 0, 1) * (P.stab * (1 - this.hb * .85) + Math.max(0, Math.abs(beta) - .55) * 9 * (1 - this.hb * .4)); this.w.x += U.x * yaw; this.w.y += U.y * yaw; this.w.z += U.z * yaw; const wr = this.w.x * B.x + this.w.y * B.y + this.w.z * B.z, dr = -wr * h * .8; this.w.x += B.x * dr; this.w.y += B.y * dr; this.w.z += B.z * dr; }
    else if (this.airT > .12) { const k = P.air * h; const st = c.steer, th = c.throttle, dy = -st * .9 * k, dp = -th * .7 * k; this.w.x += U.x * dy + R.x * dp; this.w.y += U.y * dy + R.y * dp; this.w.z += U.z * dy + R.z * dp; this.w.multiplyScalar(1 - h * .5); }
    // Zweirad: legt sich in die Kurve
    if (two && U.y > .2) { const al = on && av > .6 ? clamp(Math.atan(-wy * vf / G) * (P.leanK ?? 1), -P.lean, P.lean) : 0, ro = Math.asin(clamp(R.y, -1, 1)), wr = this.w.x * B.x + this.w.y * B.y + this.w.z * B.z, tq = ((-al - ro) * 130 - wr * 20) * h; this.w.x += B.x * tq; this.w.y += B.y * tq; this.w.z += B.z * tq; }
    if (this.health < 40 && av > 5 && this.driver) this.w.y += Math.sin(this.age * 7) * (40 - this.health) * .0006 * h * 60 * .3; // eiert
    if (this.water > .12) this._swim(h);
    // Getriebe nur für Klang und das kurze Nicken beim Schalten
    const G1 = P.gears, top = this.vm * (thr < 0 || vf < -.5 ? .3 : 1), bounds = (g) => top * Math.pow(g / G1, 1.25); if (vf > 0 && G1 > 1) { if (this.gear < G1 && vf > bounds(this.gear) * .96 && thr > .1 && this.shiftT <= -.35 + P.shift) { this.gear++; this.shiftT = P.shift; this.shifted = true; } else if (this.gear > 1 && vf < bounds(this.gear - 1) * .72) this.gear--; } else this.gear = 1; if (this.shiftT <= 0) this.shiftT -= h;
    const lo = this.gear > 1 ? bounds(this.gear - 1) * .35 : 0, hi = bounds(this.gear), rp = clamp(.12 + .88 * (av - lo) / Math.max(1, hi - lo), .1, 1), rq = on < ws.length / 2 && thr ? .95 : Math.max(rp, spinS * .9, Math.abs(thr) * .22 + .1); this.rpm += (rq - this.rpm) * Math.min(1, h * (rq > this.rpm ? 7 : 5));
  }
  _acker(w) { const d = this.steerAngle * w.steer; if (Math.abs(d) < .02 || this.wheels.length < 4) return d; const L = this.wb; return Math.atan(L / (L / Math.tan(d) - w.x)); }
  _swim(h) {
    const d = this.water, hh = this.dims.h, sub = clamp(d / (hh * .8), 0, 1), t = this.sinking, fl = t < 3.2 ? 1.06 : Math.max(.8, 1.06 - (t - 3.2) * .12), k = clamp(sub * 1.9, 0, 1); if (d > .5) this.vel.y += G * k * fl * h; const dr = 1 - (.5 + 2.2 * sub) * h * clamp(d / .4, 0, 1.4); this.vel.x *= dr; this.vel.z *= dr; this.vel.y *= 1 - 1.6 * sub * h; this.w.multiplyScalar(1 - 1.8 * sub * h);
    if (d > .5) { const n = t > 3 ? -.25 * clamp(t - 3, 0, 2) : 0, U = this.U; this.w.x += (this.R.x * n - U.z * 2.2) * h; this.w.z += (this.R.z * n + U.x * 2.2) * h; }
  }
  /** Punktliste abfahren: points [{x,z}] oder [x,z,...]; {speed m/s, loop, radius, onDone}. Bremst vor Hindernissen und Kurven. Gibt {done, stop(), promise} */
  driveTo(points, o = {}) {
    const p = Array.isArray(points[0]) ? points.map(([x, z]) => ({ x, z })) : typeof points[0] === 'number' ? points.reduce((a, v, i) => (i % 2 ? a[a.length - 1].z = v : a.push({ x: v, z: 0 }), a), []) : points; let end; const promise = new Promise((r) => { end = r; });
    this.path?.stop(); const path = this.path = { pts: p, i: 0, speed: o.speed ?? 10, loop: !!o.loop, radius: o.radius ?? 3, brakeFor: o.obstacles !== false, done: false, promise, wait: 0, stop: () => { if (path.done) return; path.done = true; end(false); if (this.path === path) this.path = null; if (this.driver === 'npc') Object.assign(this.controls, { throttle: 0, brake: 1, steer: 0 }); }, finish: () => { path.done = true; this.path = null; Object.assign(this.controls, { throttle: 0, brake: 1, steer: 0 }); o.onDone?.(this); end(true); } }; if (this.driver !== 'player') this.driver = 'npc'; this.wake(); return path;
  }
  /** Fahrerverstand für driveTo, einmal je Bild; others: Fahrzeuge in der Nähe */
  follow(dt, others, walkers) {
    const P = this.path, c = this.controls, pts = P.pts, x = this.pos.x, z = this.pos.z, v = this.speed; if (!P || P.done) return; if (P.i >= pts.length) return P.finish();
    let g = 0; for (; g < 40; g++) { const t = pts[P.i], last = P.i === pts.length - 1 && !P.loop, d = Math.hypot(t.x - x, t.z - z), nx = pts[(P.i + 1) % pts.length], pas = !last && (nx.x - t.x) * (x - t.x) + (nx.z - t.z) * (z - t.z) > 0 && d < 12; if (d < (last ? P.radius : Math.max(P.radius, 1.5 + v * .25)) || pas) { P.i++; if (P.i >= pts.length) { if (P.loop) P.i = 0; else return P.finish(); } } else break; }
    // Zielpunkt voraus auf der Linie
    let look = 4 + Math.max(0, v) * .55 + this.wb * .5, i = P.i, ax = x, az = z, tx = pts[i].x, tz = pts[i].z; for (let n = 0; n < 30; n++) { const l = Math.hypot(tx - ax, tz - az); if (l >= look) { const k = look / l; tx = ax + (tx - ax) * k; tz = az + (tz - az) * k; break; } look -= l; ax = tx; az = tz; if (++i >= pts.length) { if (!P.loop) break; i = 0; } tx = pts[i].x; tz = pts[i].z; }
    const F = [-Math.sin(this.heading), -Math.cos(this.heading)], Rr = [Math.cos(this.heading), -Math.sin(this.heading)], dx = tx - x, dz = tz - z, lf = dx * F[0] + dz * F[1], lr = dx * Rr[0] + dz * Rr[1], ds = Math.hypot(dx, dz), del = Math.atan2(2 * this.wb * lr, ds * ds), st = lf < 0 ? Math.sign(lr || 1) : clamp(del / Math.min(this.P.steer, .6) * 1.15, -1, 1); c.steer += (st - c.steer) * Math.min(1, dt * 10);
    // Kurventempo aus den nächsten Knicken, Haltepunkt am Ende
    let vt = P.speed; { let bx = x, bz = z, k = P.i, s = 0, hx = F[0], hz = F[1]; for (let n = 0; n < 12 && s < 10 + v * 3; n++) { const t = pts[k], ex = t.x - bx, ez = t.z - bz, l = Math.hypot(ex, ez); if (l > .5) { const cr = clamp((hx * ex + hz * ez) / l, -1, 1), an = Math.acos(cr); if (an > .12) { const R = Math.max(4, Math.min(l, 14) / 2 / Math.tan(an / 2)), vk = Math.sqrt(4.2 * R); vt = Math.min(vt, Math.sqrt(vk * vk + 2 * 3.2 * Math.max(0, s - 2))); } hx = ex / l; hz = ez / l; bx = t.x; bz = t.z; s += l; } if (++k >= pts.length) { if (!P.loop) { vt = Math.min(vt, Math.sqrt(2 * 2.6 * Math.max(.3, s))); break; } k = 0; } } }
    if (P.brakeFor) { const need = 3 + Math.max(0, v) * .5 + v * v / 9, W = this.dims.w / 2 + .45, hl = this.dims.l / 2, cv = Math.tan(this.steerAngle) / this.wb / 2; let free = 1e9; const test = (q, r) => { const ex = q.x - x, ez = q.z - z, f = ex * F[0] + ez * F[1], s = Math.abs(ex * Rr[0] + ez * Rr[1] - cv * Math.min(f, 16) ** 2); if (f > hl * .5 && s < W + r && f - hl - r < free) free = f - hl - r; }; for (const o of others ?? []) if (o !== this && Math.abs(o.pos.y - this.pos.y) < 3) test(o.pos, Math.max(o.dims.w / 2, Math.abs((o.heading - this.heading) % Math.PI) > .5 && Math.abs((o.heading - this.heading) % Math.PI) < 2.6 ? o.dims.l * .42 : o.dims.w * .5)); for (const q of walkers ?? []) test(q, .5); if (free < need) vt = Math.min(vt, free < 2 ? 0 : Math.max(0, v * (free - 1.5) / need)); P.blocked = free < 3 ? (P.blocked ?? 0) + dt : 0; }
    // festgefahren (Haus, zu enge Kehre): zurücksetzen mit Gegenlenken, nach mehreren Versuchen den Punkt auslassen
    if (P.rev > 0) { P.rev -= dt; c.steer = -Math.sign(st || 1); c.throttle = v > .5 ? -1 : -.7; c.brake = c.handbrake = 0; if (P.rev <= 0) P.jam = 0; return; }
    P.jam = vt > 1 && Math.abs(v) < .4 ? (P.jam ?? 0) + dt : 0; if (P.jam > .9) { P.rev = 1.5 + this.wb * .15; P.tries = P.at === P.i ? P.tries + 1 : 1; P.at = P.i; if (P.tries > 4 && P.i < pts.length - 1) { P.i++; P.tries = 0; } }
    const e = vt - v; if (vt < .3) { c.throttle = 0; c.brake = .9; } else if (e > 0) { c.brake = 0; c.throttle = clamp(e * .5 + .12, 0, .9); } else { c.throttle = 0; c.brake = e < -1 ? clamp(-e * .16, 0, 1) : 0; } c.handbrake = 0;
  }
}

/** Unsichtbare Auffahrten: Brückendecks liegen an den Enden teils bis 2 m über dem Gelände. Gerade Rampe vom Deck zum Gelände auf den anschließenden Wegen, damit jeder hinaufkommt (gilt für alle, weil als begehbarer Körper der Welt). */
export function bridgeRamps(world) {
  const out = []; for (const e of world.roads.edges) if (e.br && e.y && e.c <= 9) for (const end of [0, 1]) {
    const node = end ? e.b : e.a, k = end ? e.y.length - 1 : 0, x = e.p[k * 2], z = e.p[k * 2 + 1], step = e.y[k] - world.height(x, z); if (step < .2 || step > 4) continue;
    for (const { e: q, dir } of world.roads.adj[node] ?? []) { if (q.br || q.tu || q === e) continue; const L = Math.min(q.len, clamp(step * 9, 8, 30)), p = []; let s = 0; const P = dir > 0 ? q.p : q.p.reduce((a, v, i) => (i % 2 ? a.unshift(q.p[i - 1], v) : 0, a), []);
      for (let i = 0; i < P.length; i += 2) { if (i) { const l = Math.hypot(P[i] - P[i - 2], P[i + 1] - P[i - 1]); if (s + l >= L) { const t = (L - s) / l; p.push(P[i - 2] + (P[i] - P[i - 2]) * t, P[i - 1] + (P[i + 1] - P[i - 1]) * t); break; } s += l; } p.push(P[i], P[i + 1]); } if (p.length < 4) continue;
      const hw = Math.max(e.w, q.w) / 2 + .9, line = { p }, yd = e.y[k], ye = world.height(p.at(-2), p.at(-1)) + .02, top = (X, Z) => { const o = along(line, X, Z); if (o.d > hw + .05) return null; return yd + (ye - yd) * Math.min(1, o.s / L); }; world.addCollider({ type: 'poly', pts: ribbon(p, hw), y0: Math.min(yd, ye) - 1.2, y1: Math.max(yd, ye), top, walkable: true, kind: 'bridge', data: { ramp: true, e } }); out.push({ p, w: q.w, c: q.c, s: q.s, yd, ye, L }); } }
  return out;
}
