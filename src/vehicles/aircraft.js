// Alles, was fliegt: sportflugzeug, doppeldecker, gleiter, hubschrauber, ballon. Flugmodell mit Fluglehrer im Hintergrund: losgelassen fliegt jede Maschine von selbst waagerecht weiter.
//
// Tasten   Flugzeuge: W/S Gas, A/D Kurve, Leertaste hoch, Shift runter, Q/E Seitenruder (Doppeldecker: Rolle), X Rauch (Doppeldecker)
//          Gleiter: W Seilstart und schneller, S Bremsklappen; Hubschrauber: Leertaste/Shift steigen/sinken, W/S vor/zurück, A/D drehen, Q/E seitwärts, X Haken; Ballon: Leertaste Brenner, Shift Ventil, A/D drehen
// v.controls {throttle 0..1 (Hubschrauber -1..1), steer +1 rechts, pitch/up +1 hoch, yaw, roll, brake} gilt auch für Mitspieler. v.flyTo([{x,y,z}], {speed, loop}) fliegt eine Punktliste ab.
// v.place(x, z, heading, y) hoch über dem Boden stellt die Maschine gleich in den Reiseflug. v.eject = false: beim Absturz bleibt man sitzen, die Maschine steht wieder am Start. v.assist (Hubschrauber): Schwebehilfe.
// v.agl Höhe über Grund, v.stalled, v.airborne, v.flying (s in der Luft), v.crashed; Hubschrauber: v.hook (aircraft-haken.js)
//
// ctx.aircraft { strip {x,z,heading,length,width}, pad, meadow, homes, windAt(y) -> {x,z}, thermalAt(x,z,y) -> m/s, gates, addLoad(object3d, masse, {h,r,name}) -> entfernen(), loads, fallen, score, fleet, reset(type) }
// Ereignisse: stunt {id, name, points, combo, v}, aircraft:takeoff {v}, aircraft:land {v, sink, grade 0..3, onStrip}, aircraft:crash {v, force, reason}, aircraft:respawn {v}, heli:attach/release/landed/bump
import * as THREE from 'three';
import { Vehicle, H, G } from './physics.js';
import { modell } from './aircraft-modelle.js';
import { Haken, fallen } from './aircraft-haken.js';
import { BAHN, PLAETZE, Platz, Stoerche, maehen, ort, windAt, thermalAt, tore, durch } from './aircraft-platz.js';
import { X0, X1, Z0, Z1 } from '../core/geo.js';

const PI = Math.PI, TAU = 2 * PI, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, glatt = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, wrap = (a) => a - TAU * Math.round(a / TAU), zieh = (a, b, d) => a + clamp(b - a, -d, d);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _v = new THREE.Vector3(), W2 = { x: 0, z: 0 }, aus = (l) => l[Math.random() * l.length | 0], AS = .26; // kritischer Anstellwinkel, 15 Grad

// Vs Überziehtempo m/s, vc Reise, Tm Standschub m/s², Pw Leistung je Masse, kd/ki Widerstand, phi größte Schräglage, p Rollrate, n Lastvielfache, gam Steigwinkel, wh Räder [x, z, Bremse, Lenkung, y], pts Prüfpunkte
const TYPEN = {
  sportflugzeug: { kind: 'plane', name: { de: 'Elbschwalbe' }, dims: { l: 7.4, w: 2.3, h: 2.3 }, span: 10.4, seat: [-.25, .62, -.28], mass: 850, com: [1.05, -.02], Vs: 19, vc: 52, Tm: 4.6, Pw: 150, kd: 5.6e-4, ki: 5.6, phi: 1.06, p: 2.0, kp: 3.4, n: [-1.1, 3.6], gam: .4, wh: [[0, -2.8, 0, 1, 0], [-1.18, .36, 1, 0, 0], [1.18, .36, 1, 0, 0]], f: 1.7, sound: 'plane', cam: [12.5, 2.3, .17], nase: [0, 1.2, -3.5], heck: [0, 1.5, 4], kiel: [0, 2.8, 3.7], bauch: .55, fluegel: [5.2, 2.2, -.2], hood: [1.3, -2.8] },
  doppeldecker: { kind: 'plane', name: { de: 'Rote Katharina' }, dims: { l: 6.2, w: 2, h: 2.4 }, span: 8.2, seat: [0, 1.0, .62], mass: 720, com: [1.2, -.5], Vs: 17, vc: 46, Tm: 8, Pw: 285, kd: 1.35e-3, ki: 4.6, phi: 1.2, p: 3.1, kp: 4.2, n: [-2.6, 5.4], gam: .5, acro: true, wh: [[-.98, -1.1, 1, 0, 0], [.98, -1.1, 1, 0, 0], [0, 3.22, 0, 1, .52]], f: 1.6, stand: .12, sound: 'plane', cam: [11.5, 2.2, .17], nase: [0, 1.42, -2.7], heck: [0, 1.6, 3.4], kiel: [0, 2.6, 3], bauch: .75, fluegel: [4.0, 2.4, -.7], unten: [3.7, 1.05, -.2], hood: [1.6, -2.3] },
  gleiter: { kind: 'plane', name: { de: 'Leiser Storch' }, dims: { l: 6.6, w: 1.1, h: 1.6 }, span: 15.4, seat: [0, .32, -1.1], mass: 420, com: [.9, -.22], Vs: 16, vc: 27, Tm: 0, Pw: 0, kd: 1.9e-4, ki: 1.2, phi: .92, p: 1.35, kp: 2.6, n: [-1, 3.4], gam: .5, segel: true, wh: [[0, -.38, 1, 0, 0], [0, 3.3, 0, 1, .02]], f: 1.8, cam: [12.5, 2.2, .15], nase: [0, .8, -3], heck: [0, 1, 4], kiel: [0, 2.2, 3.8], bauch: .42, fluegel: [7.5, 1.5, -.2], hood: [.8, -2] },
  hubschrauber: { kind: 'heli', name: { de: 'Libelle' }, dims: { l: 6.4, w: 2.4, h: 2.9 }, span: 10, seat: [-.4, .74, -.6], mass: 1500, com: [1.5, 0], wh: [[-1.05, -1.6, 1, 0, 0], [1.05, -1.6, 1, 0, 0], [-1.05, 1.4, 1, 0, 0], [1.05, 1.4, 1, 0, 0]], f: 2.1, sound: 'heli', cam: [14.5, 2.6, .24], nase: [0, 1.2, -2.6], heck: [0, 2, 6], kiel: [0, 2.9, 5.8], bauch: .5, fluegel: [4.9, 3.2, 0], haken: [0, .48, 0], hood: [2.5, 1.4], inertia: [1, 1, 1.4] },
  ballon: { kind: 'heli', name: { de: 'Oha' }, dims: { l: 1.4, w: 1.65, h: 2.4 }, span: 17, seat: [-.3, .1, .1], mass: 620, com: [1.2, 0], wh: [[-.7, -.58, 1, 0, 0], [.7, -.58, 1, 0, 0], [-.7, .58, 1, 0, 0], [.7, .58, 1, 0, 0]], f: 2.4, cam: [27, 7.5, .1], nase: [0, .6, -.7], heck: [0, .6, .7], kiel: [0, 2.4, 0], bauch: .05, fluegel: [.7, .6, 0], hood: [1, 0], pose: 'idle', inertia: [6, 6, 6] },
};
const HILFE = {
  sportflugzeug: { de: 'W Gas, S bremsen. Ab 90 km/h Leertaste: hoch. Shift: runter. A/D Kurve. Loslassen: Sie fliegt von selbst geradeaus.' },
  doppeldecker: { de: 'W Gas, Leertaste ziehen (halten: Looping), Shift drücken, A/D Kurve, Q/E Rolle, X Rauch. Loslassen richtet sie auf.' },
  gleiter: { de: 'W halten: Seilstart. Dann Leertaste langsam und hoch, Shift schnell und runter, S Bremsklappen. Wo Störche kreisen, geht es aufwärts.' },
  hubschrauber: { de: 'Leertaste hoch, Shift runter, W/S vor und zurück, A/D drehen, Q/E seitwärts, X Lasthaken. Loslassen: Er schwebt.' },
  ballon: { de: 'Leertaste: Brenner. Shift: Ventil. A/D dreht den Korb. Lenken tut der Wind, und der weht in jeder Höhe woandershin.' },
};
const LANDUNG = [[{ de: 'Butterweich. Nicht mal der Kaffee hat gewackelt.' }, { de: 'So landet sonst nur Staub.' }], [{ de: 'Saubere Landung.' }, { de: 'Aufgesetzt, ausgerollt, fertig.' }], [{ de: 'Unten. Das ist die Hauptsache.' }, { de: 'Fest, aber herzlich.' }], [{ de: 'Kängurulandung. Die Bandscheibe schickt eine Rechnung.' }, { de: 'Das war weniger eine Landung als eine Ankunft.' }]];
const ABSTURZ = [{ de: 'Alles heil. Außer dem Flugzeug, und das ist gleich wieder da.' }, { de: 'Der Verein hat ein Ersatzflugzeug. Und noch eins.' }, { de: 'Schleudersitz im Vereinsflieger: Hartmuts beste Idee.' }];

class Flieger extends Vehicle {
  constructor(ctx, type, def, o = {}) {
    super(ctx, type, def, o); const D = def; this.span = D.span; this.rad = Math.max(this.rad, D.span / 2); this.camDist = D.cam[0]; this.camY = D.cam[1]; this.camPitch = D.cam[2]; if (D.pose) this.pose = D.pose; this.eject = o.eject ?? true; this.assist = true; this.canSleep = true;
    const M = this.model = modell(type); this.object3d.add(M.root); this.agl = 0; this.luft = new THREE.Vector3(); this.rpm = 0; this.load = 0; this.flying = 0; this.airborne = false; this.gs = 0; this.halt = null; this.acroT = 0; this.stall = 0; this.stalled = false; this.tur = 0; this.nz = Math.random() * 99; this.zug = null; this.rauch = false; this.v0 = 0; this.warnT = 0; this.pull = 0; this.sinkMax = 0; this.crashed = 0; this.va = 0; this.klang = {};
    // Räder: Massenanteil aus der Lage des Schwerpunkts
    const w = D.wh, zc = this.com.z, zs = [...new Set(w.map((q) => q[1]))].sort((a, b) => a - b), vorn = zs[0], hint = zs[zs.length - 1], sf = clamp((hint - zc) / (hint - vorn), .06, .94), nv = w.filter((q) => q[1] === vorn).length, nh = w.length - nv, om = TAU * D.f; this.wk = om * om; this.wd = 2 * (D.segel ? .3 : .34) * om; this.c0 = G / this.wk;
    this.wheels = w.map(([x, z, brake, steer, y], i) => ({ i, x, y, z, m: this.mass * (z === vorn ? sf / nv : (1 - sf) / nh), brake, lenk: steer, r: .2, w: .12, front: z === vorn, on: false, slip: 0, lock: false, surf: 'grass', spin: 0, omega: 0, px: 0, py: 0, pz: 0, gy: null, c: 0, load: 1, angle: 0 }));
    const [fx, fy, fz] = D.fluegel, k = type === 'hubschrauber' || type === 'ballon' ? 1 : .62; this.pts = [[...D.nase, 1], [...D.heck, 1], [...D.kiel, 1], [0, D.bauch, 0, 1]]; this.tips = type === 'ballon' ? [] : [[-fx, fy, fz], [fx, fy, fz]]; if (type === 'hubschrauber') this.tips.push([0, fy, -4.7], [0, fy, 4.9]); if (D.unten) this.tips.push([-D.unten[0], D.unten[1], D.unten[2]], D.unten); this.knapp = this.tips.map(([x, y, z]) => [x * k, y, z]);
    if (type === 'hubschrauber') this.hook = new Haken(this, ctx.aircraft); if (type === 'ballon') { this.heat = .5; this.huv = { x: 0, z: 0, vx: 0, vz: 0 }; this.flamme = 0; } this.kunst = new Kunst(this);
  }
  // --- Hinstellen ---
  place(x, z, heading = this.heading, y) {
    const T = this.type, hoch = y != null && y - this.world.height(x, z) > 9 && T !== 'ballon', g = hoch ? 0 : 1; this.vel.set(0, 0, 0); this.w.set(0, 0, 0); this.wake(); this.p.set(x, y ?? this.world.height(x, z), z); this._broad(); let Y = y; if (y == null) { const q = this.world.ground(x, z), t = this.world.height(x, z); Y = q.kind === 'bridge' || q.kind === 'paving' ? q.y : this.groundY(x, z, t, .6); } else Y = Math.max(y, this.groundY(x, z, y, .8));
    this._set(x, Y, z, heading, g ? this.def.stand ?? 0 : 0, 0); this.home ??= { x, z, h: heading, y: hoch ? y : undefined }; this.crashed = 0; this.wrack = false; this.gs = 0; this.halt = hoch ? y : null; this.zug = null; this.agl = 0; this.flying = 0; this.airborne = hoch; this.pull = 0; this.stall = 0; this.enterable = true; this.model.root.visible = true; this.model.root.scale.setScalar(1); if (T === 'ballon') this.heat = .5; if (this.hook?.warm) this.hook.warm = false;
    if (hoch) { const v = this.kind === 'heli' ? 0 : this.def.vc; this.vel.set(-Math.sin(heading) * v, 0, -Math.cos(heading) * v); if (!this.def.segel) this.controls.throttle = this.kind === 'heli' ? 0 : .8; this.rpm = 1; } else { this.controls.throttle = 0; this.#setzen(); }
    this.level = this.world.waterLevel(x, z); this.water = 0; this.sinking = 0; this._publish(1); this.still = this.righting = this.flipT = this.stuckT = 0; this.luft.set(0, 0, 0); return this;
  }
  /** Fahrwerk einfedern lassen, ohne dass man es sieht */
  #setzen() { const d = this.driver, x = this.p.x, z = this.p.z; this.driver = null; this.ruhig = true; if (this.type === 'gleiter') { const h = Math.atan2(this.B.x, this.B.z), o = this.pos0(), y = o.y; this._set(o.x, y + .02, o.z, h, 0, .17); } for (let i = 0; i < 260; i++) { this.p0.copy(this.p); this.q0.copy(this.q); this.step(H); this.vel.multiplyScalar(.97); this.w.multiplyScalar(.96); this.p.x = x; this.p.z = z; } this.ruhig = false; this.driver = d; this.vel.set(0, 0, 0); this.w.set(0, 0, 0); this.p0.copy(this.p); this.q0.copy(this.q); }
  rescue() { this.stuckT = 0; this._sw = 0; if (this.home) this.place(this.home.x, this.home.z, this.home.h, this.home.y); }
  _broad() { super._broad(); if (this.near.length || this.type === 'ballon') return; }

  // --- Eingaben ---
  input(I, dt, free = true) {
    const c = this.controls, T = this.type; c.horn = false; if (!free) { c.steer = c.pitch = c.yaw = c.up = c.roll = 0; if (this.kind === 'heli') c.throttle = 0; return; } const g = I.axis('throttle'), pad = I.gamepad?.axes, hoch = (I.down('jump') ? 1 : 0) - (I.down('sprint') ? 1 : 0) + (I.virt?.get('up') ? 1 : 0) - (I.virt?.get('downw') ? 1 : 0), q = (I.down('yawR') ? 1 : 0) - (I.down('yawL') ? 1 : 0), x = I.keys?.has('KeyX') || !!I.virt?.get('fire'), xp = x && !this._x; this._x = x;
    c.steer = I.axis('x'); c.yaw = q; c.brake = g < -.2 ? 1 : 0; c.handbrake = 0; const stick = pad && Math.abs(pad[1] ?? 0) > .16 ? pad[1] : 0;
    if (T === 'ballon') { c.up = clamp(hoch + (g > .3 ? 1 : 0) - (g < -.3 ? 1 : 0), -1, 1); c.throttle = 0; return; }
    if (T === 'hubschrauber') { c.up = clamp(hoch, -1, 1); c.throttle = clamp(g - stick, -1, 1); if (xp) this.#haken(); if (I.keysTyped?.includes('KeyB')) { this.assist = !this.assist; this.ctx.ui.toast(this.assist ? { de: 'Schwebehilfe an' } : { de: 'Schwebehilfe aus. Viel Glück.' }, { icon: 'heli' }); } return; }
    c.pitch = clamp(hoch + stick, -1, 1); c.roll = this.def.acro ? q : 0; if (this.def.segel) { c.throttle = g > 0 ? g : 0; return; } c.throttle = clamp(c.throttle + g * dt * (this.airborne ? .75 : 1.5), 0, 1); if (xp && this.def.acro) { this.rauch = !this.rauch; this.ctx.audio.play('click', { vol: .4 }); }
  }
  #haken() { const h = this.hook, api = this.ctx.aircraft; if (h.load) { h.release(); return; } if (!h.soll) { h.out(true); this.ctx.audio.play('clank', { pos: this.pos, vol: .5 }); return; } const l = api.naechste(h.pos, 4.2); if (l) { h.attach(l.object3d, l.mass, l); this.ctx.ui.toast({ de: `${l.name?.de ?? 'Last'} hängt am Haken. X klinkt aus.` }, { icon: 'heli' }); } else h.out(false); }

  // --- je Bild vor den Teilschritten ---
  prepare(dt) {
    const { ctx, world: w, p, pos } = this, t = ctx.time.now; if (!dt) return; const f = w.ground(p.x, p.z, pos.y + 1, .8); let boden = f.y; if (this.level != null && this.level > boden) boden = this.level; this.agl = pos.y - boden; this.bodenArt = f.kind; if (this.agl < 4) { if (f.kind === 'terrain') w.normal(p.x, p.z, this.N); else this.N.set(0, 1, 0); }
    const pl = this.driver === 'player', far = this.dist > 260; if ((this._s = (this._s ?? 0) + 1) % 6 === 0 && this.agl < 3) { const s = f.kind === 'terrain' ? w.surface(p.x, p.z) : 'paving'; this.surface = s; for (const q of this.wheels) q.surf = s; }
    // Luft: Wind, Aufwind, Böen
    windAt(ctx, pos.y, W2); const k = this.type === 'ballon' ? 1 : this.kind === 'heli' ? .12 : .3 * glatt(2, 25, this.agl), sturm = { storm: 1, rain: .35, snow: .2 }[ctx.sky?.weather] ?? 0; let up = 0; if (!far && this.agl > 2 && this.kind === 'plane') { this.auf = thermalAt(ctx, p.x, p.z, pos.y); up = this.auf * (this.def.segel ? 1 : .22); } else this.auf = 0; this.luft.set(W2.x * k, up, W2.z * k);
    const G2 = this.#grenze(pl); this.tur = clamp(sturm * .7 + G2 * .8 + Math.max(0, Math.abs(this.auf) - 1.5) * .06, 0, 1.3) * glatt(3, 20, this.agl); if (this.tur > .01) { const n = this.nz, a = t * 1.7 + n; this.luft.y += this.tur * 2.6 * (Math.sin(a * 1.3) * Math.sin(a * .7 + 1) + .5 * Math.sin(a * 2.9)); this.luft.x += this.tur * 2 * Math.sin(a * .9 + 2); this.luft.z += this.tur * 2 * Math.sin(a * 1.1); }
    if (this.auto) this.#autopilot(dt); this.crashT = Math.max(this.crashT, 0);
    if (!this.driver && this.airborne && this.kind === 'plane') { this.controls.throttle = 0; this.controls.steer = this.controls.pitch = 0; }
    if (pl && this.kind === 'plane' && this.airborne) this.#hindernis(dt);
  }
  /** weiche Weltgrenze: Böen und sanftes Umdrehen, Decke bei 1300 m. -> 0..1 */
  #grenze(pl) {
    const { x, z } = this.p, m = 230, B = 420, d = Math.min(x - X0 - m, X1 - m - x, z - Z0 - m, Z1 - m - z); this.lenkH = null; this.decke = this.pos.y > 1150 ? glatt(1150, 1350, this.pos.y) : 0; if (d > B) return this.decke * .3; const k = clamp(1 - d / B, 0, 1), hc = Math.atan2(x, z); this.lenkH = hc; this.lenkK = k; if (pl && k > .15 && !(this._gr > this.ctx.time.now)) { this._gr = this.ctx.time.now + 25; this.ctx.ui.toast(aus([{ de: 'Hier endet die Karte. Der Wind dreht dich um.' }, { de: 'Dahinter kommt nur noch Sachsen-Anhalt. Umkehren.' }]), { icon: 'warnung' }); } return k;
  }
  /** Warnung vor Hindernissen voraus */
  #hindernis(dt) { if ((this._hz = (this._hz ?? 0) - dt) > 0) return; this._hz = .12; const V = this.vel.length(); if (V < 18) { this.gefahr = false; return; } _a.copy(this.vel).multiplyScalar(1 / V); _b.copy(this.p); const r = this.world.raycast(_b, _a, V * 2.1); this.gefahr = !!r && !(r.kind === 'terrain' && this.vel.y > -4 && r.dist > V * .9) && !(r.top && this.vel.y > -5) && this.agl > 2.5; }

  // --- Kräfte ---
  forces(h) {
    if (this.wrack) { this.vel.multiplyScalar(1 - .25 * h); return; } const k = this.driver ? 1 : 0; this.load = Math.abs(this.controls.throttle);
    if (this.type === 'hubschrauber') return this.#heli(h, k); if (this.type === 'ballon') return this.#ballon(h, k); this.#fluegel(h, k); if (this.tur > .02) { const a = this.age * 2.3 + this.nz, q = this.tur; this.spin(this.R.x * Math.sin(a * 1.7) * q * .6 + this.B.x * Math.sin(a * 1.1 + 2) * q * 1.6, 0, this.R.z * Math.sin(a * 1.7) * q * .6 + this.B.z * Math.sin(a * 1.1 + 2) * q * 1.6); }
  }
  #fluegel(h, an) {
    const D = this.def, { R, U, B, vel, w, luft, controls: c } = this, g = G, ax = vel.x - luft.x, ay = vel.y - luft.y, az = vel.z - luft.z, V = Math.hypot(ax, ay, az) || .001, vF = -(ax * B.x + ay * B.y + az * B.z), vU = ax * U.x + ay * U.y + az * U.z, vR = ax * R.x + ay * R.y + az * R.z, q = (V / D.Vs) ** 2, on = this.wheelsOnGround, gnd = on > 0, lo = glatt(3, 9, V), acro = !!D.acro;
    this.va = V; const pin = clamp(c.pitch || c.up || 0, -1, 1); let st = clamp(c.steer, -1, 1), thr = clamp(c.throttle, 0, 1); if (this.health <= 0) thr = 0;
    if (this.lenkH != null) { const dH = wrap(this.lenkH - Math.atan2(B.x, B.z)), s = clamp(-dH * 1.3, -1, 1); st = lerp(st, s, clamp(this.lenkK * 2.4, 0, 1) * (Math.abs(dH) > .5 ? 1 : .4)); }
    // Schub, Seil
    let T = 0; if (this.zug) T = this.#winde(h, V); else if (an) { this.rpm = zieh(this.rpm, .22 + .78 * thr, h * 1.1); T = Math.min(D.Tm, D.Pw / Math.max(V, 1)) * thr * clamp(this.rpm * 1.3 - .2, 0, 1); } else this.rpm = zieh(this.rpm, 0, h * .4);
    if (gnd && !T && c.brake && V < 1.2 && an && !D.segel) T = -1.6; // rückwärts schieben
    if (acro && pin > 0 && B.y < -.3) T += 2.2 * thr; vel.x -= B.x * T * h; vel.y -= B.y * T * h; vel.z -= B.z * T * h;
    // Auftrieb nach Anstellwinkel, Abriss hinter 15 Grad
    const al = vF > .5 ? Math.atan2(-vU, vF) : 0, i0 = .036, x = (al + i0) / AS, X = Math.abs(x), cl = X <= 1 ? x : Math.sign(x) * Math.max(.5, 1 - (X - 1) * .9); let an_ = clamp(g * q * cl, -7 * g, 7 * g) * lo; const ge = this.agl < D.span * .5 ? 1 - this.agl / (D.span * .5) : 0; an_ *= 1 + .1 * Math.max(0, ge);
    const klappen = D.segel && c.brake && this.airborne ? 1 : 0; const inv = 1 / V; let lx = U.x - ax * vU * inv * inv, ly = U.y - ay * vU * inv * inv, lz = U.z - az * vU * inv * inv; { const l = 1 / (Math.hypot(lx, ly, lz) || 1); lx *= l; ly *= l; lz *= l; } const aL = an_ * (1 - klappen * .16); vel.x += lx * aL * h; vel.y += ly * aL * h; vel.z += lz * aL * h;
    this.stall += ((X > .93 && q < 2.2 && !gnd ? 1 : 0) - this.stall) * h * 6; const abriss = X > 1 ? Math.min(1, (X - 1) * 2) : 0;
    // Widerstand, Seitenkraft
    const aD = (D.kd * V * V * (1 + klappen * 9 + (c.brake && this.airborne ? 1.2 : 0)) + D.ki * an_ * an_ / Math.max(V * V, 220) * (1 - .45 * Math.max(0, ge)) + abriss * 2.5 + (gnd ? 0 : (1 - thr) * (D.segel ? 0 : .35))) * h, dv = Math.min(1, aD * inv); vel.x -= ax * dv; vel.y -= ay * dv; vel.z -= az * dv; const kS = clamp(q, 0, 1.4) * (acro ? 1.9 : 1.6) + .05, aS = -vR * kS; vel.x += R.x * aS * h; vel.y += R.y * aS * h; vel.z += R.z * aS * h;
    // --- Fluglehrer: gewünschte Bahn -> Anstellwinkel und Drehraten ---
    const phi = Math.atan2(R.y, U.y), steil = Math.abs(B.y), kopf = U.y < 0, gm = Math.asin(clamp(ay * inv, -1, 1)), Vs = D.Vs; let nT, pT, yawT = -(acro ? 0 : c.yaw) * .32 * clamp(q, 0, 1); const nmax = D.n[1] * g, nmin = D.n[0] * g;
    if (acro && c.roll) { pT = -c.roll * 2.75; this.acroT = kopf ? 1.3 : .25; } else if (this.acroT > 0) { this.acroT -= h; pT = 0; } else if (acro && pin && Math.abs(st) < .15 && (pin > 0 || kopf)) pT = 0; else if (steil > .93) pT = 0; else { let ph = -st * D.phi * clamp((V / Vs - .85) / .5, .25, 1); if (this.zug) ph = 0; pT = clamp((ph - phi) * D.kp, -D.p, D.p); if (kopf && !st) pT = Math.sign(-phi || 1) * D.p; }
    this.pull = pin ? Math.min(1, this.pull + h * 1.6) : Math.max(0, this.pull - h * 3);
    if (acro && pin && !gnd && !(kopf && pin < 0)) { nT = pin > 0 ? lerp(1.9, D.n[1], this.pull) * g * pin : lerp(-.2, D.n[0], this.pull) * g * -pin; if (pin > 0 && V < Vs * 1.35 && B.y > -.4) nT = Math.min(nT, 1.25 * g); }
    else {
      let gT; if (pin > 0) gT = D.gam * pin * clamp((V - Vs * 1.12) / (Vs * .34), -.25, 1); else if (pin < 0) gT = -.46 * -pin; else {
        if (this.halt == null && Math.abs(vel.y) < 1.6) this.halt = this.p.y; gT = this.halt != null && thr > .3 ? clamp((this.halt - this.p.y) * .012, -.12, .12) : 0; if (!D.segel && thr > .6 && this.agl < 45 && this.airborne) { gT = Math.max(gT, .085); this.halt = null; } if (!D.segel && thr < .3) { gT = -.085 - (.3 - thr) * .12; this.halt = null; } }
      if (pin) this.halt = null; if (D.segel && !this.zug) { const vz = pin > 0 ? Vs * 1.22 : pin < 0 || c.throttle > .3 ? 46 : 27, sink = aD * inv / h * V / g; gT = clamp(-sink + (V - vz) * (pin ? .034 : .02), -.5, .62); if (pin > 0 && V < Vs * 1.3) gT = Math.min(gT, -sink); } if (this.zug) gT = this.zug.gam;
      if (!D.segel && V < Vs * 1.24 && this.agl > 5) gT -= (Vs * 1.24 - V) * .035; gT -= this.decke * .3;
      if (this.agl < 14 && !gnd && gT < 0 && vel.y < 0) { const vy = -(pin < 0 ? 1.5 : .75) - this.agl * (pin < 0 ? .5 : .32); gT = Math.max(gT, Math.asin(clamp(vy * inv, -1, 0))); } // Abfangen und Bodeneffekt
      this.gs = zieh(this.gs, gT, h * (acro ? 1.5 : 1.05)); const cp = Math.cos(phi), gd = clamp((this.gs - gm) * (acro ? 2.4 : 2), -1.1, 1.1); nT = (g * Math.cos(gm) + V * gd) / Math.max(.36, cp); if (Math.abs(phi) > 1.45 && !pin) nT = g * (kopf ? .15 : .6); if (kopf && pin < 0) nT = (g * Math.cos(gm) + V * clamp((.04 - gm) * 2, -.5, .5)) / Math.min(-.4, cp); nT = clamp(nT, nmin, nmax);
    }
    let aT = AS * clamp(nT / Math.max(g * q, .05), -.75, acro && pin > 0 ? 1.0 : .96) - i0; if (gnd) aT = pin > 0 && V > Vs * .75 ? AS * .62 * pin : V > Vs * .55 ? (D.stand ? .012 : 0) : al; if (!gnd && !this.zug && this.agl < 3 && vel.y < 0 && q < 1.7) aT = Math.max(aT, AS * .5);
    // Bahndrehung der Luftmasse plus Regelung auf den Zielwinkel
    const rR = clamp((an_ - g * U.y) * inv, -3, 3) * lo, aR = -g * R.y + aS, be = vF > 1 ? Math.atan2(vR, vF) : 0, rU = clamp(-aR * inv, -2.5, 2.5) * lo; let wr = rR + (aT - al) * 5.5, wu = rU - be * 3.2 + yawT, wb = pT; if (acro && c.yaw && !c.roll) wu -= c.yaw * .3;
    let eR = clamp(q * .9, 0, 1), eU = eR, eB = clamp(q * .75, this.zug ? .6 : 0, 1); if (gnd) { const s = clamp(vF * .24, -1, 1) * (1 - .55 * glatt(8, 30, V)); wu = -st * s - yawT * 0; eU = on > 1 || D.segel ? 1.2 : .8; if (on > 1 && !D.segel) { eB *= .25; wb = clamp(-phi * 3, -1, 1); } else if (D.segel) wb = clamp((-st * .12 - phi) * 3, -1, 1); if (!an) eR = eB = 0; if (V < 2) eR = 0; }
    if (this.stall > .5) { wb += Math.sin(this.age * 9 + this.nz) * .35 * this.stall; wr += Math.sin(this.age * 23) * .18 * this.stall; }
    const kw = (acro ? 11 : D.segel ? 7 : 8.5) * h, wR = w.x * R.x + w.y * R.y + w.z * R.z, wU = w.x * U.x + w.y * U.y + w.z * U.z, wB = w.x * B.x + w.y * B.y + w.z * B.z, dR = (wr - wR) * kw * eR, dU = (wu - wU) * kw * eU, dB = (wb - wB) * kw * eB; w.x += R.x * dR + U.x * dU + B.x * dB; w.y += R.y * dR + U.y * dU + B.y * dB; w.z += R.z * dR + U.z * dU + B.z * dB;
    // Ruderbild
    this.rH = lerp(this.rH ?? 0, clamp((aT - al) * 1.6 + pin * .25, -.45, .45), h * 12); this.rQ = lerp(this.rQ ?? 0, clamp((wb - wB) * .2 - (acro ? c.roll * .3 : 0) - st * .12, -.4, .4), h * 12); this.rS = lerp(this.rS ?? 0, clamp(-st * .18 - c.yaw * .35 + (gnd ? -st * .3 : 0), -.5, .5), h * 10); this.kl = lerp(this.kl ?? 0, klappen, h * 6);
  }
  /** Seilstart des Gleiters: zieht nach vorn und lässt steigen, klinkt oben aus */
  #winde(h, V) {
    const Z = this.zug, dx = Z.x - this.p.x, dz = Z.z - this.p.z, d = Math.hypot(dx, dz), hh = this.p.y - Z.y, w = Math.atan2(hh, d); Z.t += h; const f = glatt(0, 1.2, Z.t); if (V > 24 && this.agl > 1.2) Z.gam = zieh(Z.gam, .72 * (1 - glatt(.75, 1.2, w)), h * .5); else if (V > 21) Z.gam = .12;
    if (w > 1.17 || Z.t > 34 || d < 24 || (this.controls.brake || !this.driver) && Z.t > .4 || Z.t > 3 && V < 5) { this.ausklinken(hh > 60); return 0; } const vt = 33; return clamp((vt - V) * 2.4 + 5.5, 0, 11.5) * f + G * Math.sin(clamp(this.gs, 0, 1)) * .9;
  }
  seilstart() { if (this.zug || !this.def.segel || this.airborne) return; const h = this.heading, a = Math.abs(wrap(h - BAHN.heading)) < .35 && Math.hypot(this.pos.x - BAHN.x, this.pos.z - BAHN.z) < 330, e = a ? ort(247, 27) : { x: this.pos.x - Math.sin(h) * 480, z: this.pos.z - Math.cos(h) * 480 }; this.zug = { x: e.x, z: e.z, y: this.world.height(e.x, e.z) + 1, t: 0, gam: .02 }; this.wake(); this.ctx.audio.play('whoosh', { pos: this.pos, vol: .5, rate: .6 }); }
  ausklinken(gut) { if (!this.zug) return; this.zug = null; this.gs = Math.min(this.gs, .1); this.ctx.audio.play('clank', { pos: this.pos, vol: .8 }); if (this.driver === 'player') this.ctx.ui.toast(gut ? { de: `Ausgeklinkt auf ${Math.round(this.agl)} Metern. Jetzt zählt jeder warme Acker.` } : { de: 'Seil ab.' }, { icon: 'luft' }); }

  #heli(h, an) {
    const { R, U, B, vel, w, controls: c } = this, g = G, on = this.wheelsOnGround; this.rpm = zieh(this.rpm, an ? 1 : this.agl > 1.2 ? .8 : 0, h * (an ? .42 : .16)); const auf = glatt(.62, .92, this.rpm), psi = Math.atan2(B.x, B.z), fx = -Math.sin(psi), fz = -Math.cos(psi), rx = -fz, rz = fx; // rechts = (cos, -sin)
    let up = clamp(c.up, -1, 1), thr = clamp(c.throttle, -1, 1), st = clamp(c.steer, -1, 1), sw = clamp(c.yaw, -1, 1); if (!an) { thr = st = sw = 0; up = this.agl > .4 ? -.45 : -1; } if (on && up <= 0) { if (!this.gelandet) this.gelandet = true; } else if (up > 0) this.gelandet = false;
    const vf = vel.x * fx + vel.z * fz, vs = vel.x * rx + vel.z * rz; if (this.gelandet && on >= 2) { const T = g * .32 * auf; vel.y += U.y * T * h; this.halt = null; const k = Math.min(1, h * 5); w.multiplyScalar(1 - k * .5); return; } if (this.lenkH != null) { const dH = wrap(this.lenkH - psi); if (Math.abs(dH) > .7) st = lerp(st, clamp(-dH, -1, 1), clamp(this.lenkK * 2, 0, 1)); thr = lerp(thr, Math.abs(dH) < 1 ? .6 : 0, clamp(this.lenkK * 1.4 - .3, 0, 1)); }
    const psd = -st * lerp(1.55, .85, glatt(8, 40, Math.abs(vf))); let th, ph, av;
    if (this.assist) {
      const vt = thr > 0 ? thr * 50 : thr * 17, af = clamp((vt - vf) * (thr ? .75 : .62), thr ? -9 : -6.5, 6.8), as = clamp((sw * 15 - vs) * 1.25, -7, 7) - clamp(psd * vf, -9, 9); th = -Math.atan(af / g); ph = -Math.atan(as / g); let vy; if (up) { vy = up > 0 ? up * 9.5 : up * 8.5; this.halt = null; } else { if (this.halt == null && Math.abs(vel.y) < 1.2) this.halt = this.p.y; vy = this.halt != null ? clamp((this.halt - this.p.y) * 1.3, -4, 4) : 0; } if (this.agl < 9 && vy < 0) vy = Math.max(vy, -.55 - this.agl * .62); vy -= this.decke * 9; av = clamp((vy - vel.y) * 2.6, -7.5, 9);
    } else { th = -thr * .5; ph = -sw * .5 - st * .25 * glatt(6, 30, vf); av = up * 6.5 - vel.y * .12 - this.decke * 6; }
    th = clamp(th, -.6, .62); ph = clamp(ph, -.8, .8); const T = (g + av) / Math.max(.55, U.y) * auf * (this.health > 0 ? 1 : .3); vel.x += U.x * T * h; vel.y += U.y * T * h; vel.z += U.z * T * h; const dr = (this.assist ? .035 : .09) * h; vel.x -= (vel.x - this.luft.x) * dr; vel.z -= (vel.z - this.luft.z) * dr; if (this.tur > .02) { vel.y += this.luft.y * h * .9; vel.x += this.luft.x * h * .5; }
    const pit = -Math.asin(clamp(B.y, -1, 1)), phi = Math.atan2(R.y, U.y), wr = clamp((th - pit) * 4.6, -1.9, 1.9), wb = clamp((ph - phi) * 4.6, -2.2, 2.2), kw = 7.5 * h * auf, tx = R.x * wr + B.x * wb, tz = R.z * wr + B.z * wb, ty = psd + R.y * wr + B.y * wb; w.x += (tx - w.x) * kw; w.z += (tz - w.z) * kw; w.y += (ty - w.y) * kw * .8;
  }
  #ballon(h, an) {
    const { vel, w, U, controls: c, luft } = this, up = an ? clamp(c.up, -1, 1) : 0; this.flamme = zieh(this.flamme, up > 0 ? 1 : 0, h * 9); this.heat = clamp(this.heat + (up > 0 ? .3 * up : up < 0 ? .46 * up : 0) * h - (.012 + .012 * this.heat) * h * (this.agl > .3 ? 1 : 0), .3, 1.35); if (!an && this.agl < 1) this.heat = zieh(this.heat, .5, h * .2); if (!an && this.agl > 2) this.heat = Math.min(this.heat, .5);
    let vy = (this.heat - .62) * 12.5; if (this.agl < 14 && vy < 0) vy = Math.max(vy, -.9 - this.agl * .2); vy -= this.decke * 5; const frei = this.agl > .25 || this.heat > .63, av = clamp((vy - vel.y) * .75, -2.2, 2.6), T = frei ? G + av : G * clamp(this.heat / .62, 0, .97), y = 9; this.impulse(0, T * this.mass * h, 0, this.p.x + U.x * y, this.p.y + U.y * y, this.p.z + U.z * y);
    const k = frei ? .32 * glatt(.2, 6, this.agl + .6) : 0; let wx = luft.x, wz = luft.z; if (this.lenkH != null) { const q = clamp(this.lenkK * 1.6, 0, 1); wx = lerp(wx, -Math.sin(this.lenkH) * 7, q); wz = lerp(wz, -Math.cos(this.lenkH) * 7, q); } vel.x += (wx - vel.x) * k * h; vel.z += (wz - vel.z) * k * h; const q = h * 1.1; w.x -= (w.x + U.z * -.35 * -1) * q; w.z -= (w.z - U.x * .35) * q; w.y += (-c.steer * an * .55 - w.y) * h * 1.4;
    // Hülle gegen Häuser
    if ((this._hu = (this._hu ?? 0) + 1) % 3 === 0 && this.agl < 90) { const q2 = this.world.collideCircle(this.p.x, this.p.z, 7.4, this.pos0().y + 6, 15, 0); if (q2.hit) { const d = Math.min(2, Math.hypot(q2.x - this.p.x, q2.z - this.p.z)); vel.x += q2.nx * (d * 2.2) * h * 3; vel.z += q2.nz * (d * 2.2) * h * 3; const vn = vel.x * q2.nx + vel.z * q2.nz; if (vn < 0) { vel.x -= q2.nx * vn * 1.2; vel.z -= q2.nz * vn * 1.2; if (vn < -1.5) this.ctx.audio.play('thud', { pos: this.pos, vol: .3, rate: .6 }); } } }
  }

  // --- Boden ---
  _ground(h) {
    if (this.wrack) return super._ground(h); const { U, R, B, com, vel } = this, o = this.pos0(), N = this.N, ro = { asphalt: .12, paving: .13, pitch: .32, grass: .5, meadow: .62, field: 1.1, gravel: .5, sand: 1.6 }[this.surface] ?? .5, brk = this.controls.brake || this.controls.handbrake || !this.driver, S = this.def, heli = this.kind === 'heli'; let on = 0, stoss = 0;
    for (const w of this.wheels) {
      const x = o.x + R.x * w.x + U.x * w.y + B.x * w.z, y = o.y + R.y * w.x + U.y * w.y + B.y * w.z, z = o.z + R.z * w.x + U.z * w.y + B.z * w.z; w.px = x; w.py = y; w.pz = z; const f = this.groundY(x, z, y, .7), c = f - y; w.gy = f; w.c = c; if (c <= -this.c0 || U.y < .25) { w.on = false; w.omega *= 1 - h * .4; continue; } const v = this.velAt(x, y, z), cv = -(v.x * N.x + v.y * N.y + v.z * N.z); on++; if (!w.on) { w.on = true; stoss = Math.max(stoss, cv); }
      let F = w.m * (this.wk * (c + this.c0) + this.wd * cv); if (c > .3) F += w.m * this.wk * (c - .3) * 4; F = clamp(F, 0, w.m * G * 13); const j = F * h; if (c > .5) this.p.y += (c - .5) * .3;
      const a = w.lenk ? -clamp(this.controls.steer, -1, 1) * .5 : 0, ca = Math.cos(a), sa = Math.sin(a); let sx = R.x * ca - B.x * sa, sz = R.z * ca - B.z * sa; { const l = 1 / (Math.hypot(sx, sz) || 1); sx *= l; sz *= l; } const fx = -sz * -1, fz = sx * -1, vs = v.x * sx + v.z * sz, vl = v.x * fx + v.z * fz, mu = heli ? 1.1 : .75, js = -clamp(vs * w.m * .5, -mu * j, mu * j), jl = -clamp(vl * w.m * .6, -(ro * w.m * h + (heli || brk && w.brake ? (heli ? .9 : .5) * j : 0)), ro * w.m * h + (heli || brk && w.brake ? (heli ? .9 : .5) * j : 0)), hy = this.type === 'ballon' ? 0 : com.y * .72;
      this.impulse(N.x * j, N.y * j, N.z * j, x, y, z); this.impulse(sx * js + fx * jl, 0, sz * js + fz * jl, x + U.x * hy, y + U.y * hy, z + U.z * hy); w.omega = lerp(w.omega, vl / w.r, .2); w.slip = 0;
    }
    if (on && !this.wheelsOnGround && !this.ruhig) this.#aufsetzen(Math.max(stoss, -vel.y)); this.wheelsOnGround = on; this.airT = on ? 0 : this.airT + h;
    // Rumpf, Leitwerk, Flügelspitzen
    const V = vel.length(); for (let i = 0, n = this.pts.length; i < n + this.tips.length; i++) { const q = i < n ? this.pts[i] : this.tips[i - n]; if (this.agl > 12 + this.span * .5) break; const a = q[0], b = q[1] - com.y, d = q[2] - com.z, x = this.p.x + R.x * a + U.x * b + B.x * d, y = this.p.y + R.y * a + U.y * b + B.y * d, z = this.p.z + R.z * a + U.z * b + B.z * d, pen = this.groundY(x, z, y, .5) - y; if (pen <= 0) continue; const v = this.velAt(x, y, z), vn = -v.y; if (!this.ruhig && (vn > (i < n ? 6.5 : 8) || i === 0 && V > 17 && B.y > .16)) return this.absturz(Math.max(vn, V * .4), 'boden', x, y, z); const m = this.mass * (i < n ? .3 : .1), j = Math.max(0, vn) * 1.05 * m + Math.min(pen, .3) * m * 28 * h, t = Math.hypot(v.x, v.z) || 1, fr = Math.min(t * m * .4, .35 * j + .1 * m * G * h) / t; this.impulse(-v.x * fr, j, -v.z * fr, x, y, z); if (pen > .25) this.p.y += (pen - .25) * .2; if (t > 4 && !this.ruhig) { this.scrape = .4; this.scrapeAt = { x, y, z, v: t * .5 }; } }
    this.scrape = Math.max(0, (this.scrape ?? 0) - h * 3);
  }
  #aufsetzen(s) {
    const { ctx } = this, pl = this.driver === 'player'; if (this.flying > 3 && this.kind !== 'x') { const g = s < 1 ? 0 : s < 2.1 ? 1 : s < 4.2 ? 2 : 3; this.landT = .9; this.landG = Math.max(g, this.landT > 0 ? this.landG ?? 0 : 0); this.landS = Math.max(s, this.landS ?? 0); } if (s > 9.5 && this.type !== 'ballon') return this.absturz(s, 'landung', this.p.x, this.p.y - 1, this.p.z);
    if (s > .5 && this.dist < 160) { ctx.audio.play(s > 3 ? 'metal' : 'thud', { pos: this.pos, vol: clamp(s * .14, .1, .8), rate: this.type === 'ballon' ? .8 : 1.1 }); for (const w of this.wheels) if (w.on) for (let i = 0; i < Math.min(5, 1 + s); i++) ctx.vehicles?.fx?.dust?.(w.px, w.gy + .1, w.pz, this.vel.x, this.vel.z, .5 + s * .1, '#a7a07a'); } if (pl && s > 1.6) ctx.cam?.shake?.(clamp(s * .07, .05, .5));
  }
  _walls(h) {
    if (this.wrack || this.type === 'ballon') return super._walls(h); const V = this.vel.length(), lim = this.type === 'hubschrauber' ? 7.5 : 10.5; if (V < lim) { super._walls(h); if (this.wrack) return; }
    const { U, R, B, com, p } = this; for (const L of [this.pts, this.knapp]) for (const q of L) { const a = q[0], b = q[1] - com.y, d = q[2] - com.z, x = p.x + R.x * a + U.x * b + B.x * d, y = p.y + R.y * a + U.y * b + B.y * d, z = p.z + R.z * a + U.z * b + B.z * d; for (const c of this.near) { if (x < c.bb[0] || x > c.bb[2] || z < c.bb[1] || z > c.bb[3] || y < c.y0 || y > c.y1) continue; const t = c.top ? c.top(x, z) : c.y1; if (t == null || y > t - .4) continue; if (c.type === 'circle' ? (x - c.x) ** 2 + (z - c.z) ** 2 > c.r * c.r : !drin(c.pts, x, z)) continue;
      if (V >= lim) return this.absturz(V * .6, c.kind ?? 'wand', x, y, z); // langsam: wegschieben
      const k = this.world.collideCircle(x, z, .25, y - .2, .4, 0); if (k.hit && Math.hypot(k.x - x, k.z - z) < 4) { p.x += (k.x - x) * .5; p.z += (k.z - z) * .5; const vn = this.vel.x * k.nx + this.vel.z * k.nz; if (vn < 0) { this.vel.x -= k.nx * vn * 1.3; this.vel.z -= k.nz * vn * 1.3; if (vn < -1.5) this._crash(-vn, x, y, z, c, null); } } } }
  }

  // --- je Bild danach ---
  onWater(dt, level) { const d = level == null ? 0 : level - this.pos.y; if (d < .35 || this.wrack) { if (this.wrack && d > 0) { this.vel.multiplyScalar(1 - Math.min(1, dt * 2)); this.vel.y += dt * (6 + d * 4); } return; } if (this.type === 'ballon') { this.vel.y += (G * .7 * clamp(d, 0, 1.2) + 2 * d) * dt; this.vel.multiplyScalar(1 - dt * .8); return; } this.ctx.vehicles?.fx?.splash?.(this.pos.x, level, this.pos.z, 3); this.ctx.audio.play('splash', { pos: this.pos, vol: 1 }); this.absturz(this.vel.length() * .4, 'wasser', this.pos.x, level, this.pos.z); }
  _stuck(dt) { if (this.wrack) return; if (this.airborne) { this.flipT = this.stuckT = 0; return; } super._stuck(dt); if (this.driver && this.kind === 'plane') this.stuckT = Math.min(this.stuckT, 8); }
  /** harmloser Absturz: Rauch, Schleudersitz mit Schirm, Maschine kommt wieder */
  absturz(force, reason, x, y, z) {
    if (this.wrack || this.ruhig) return; const { ctx } = this, fx = ctx.vehicles?.fx, pl = ctx.player, mit = pl?.vehicle === this; this.wrack = true; this.crashed = .001; this.airborne = false; this.zug = null; this.enterable = false; this.rauch = false; this.hook?.release(); this.controls.throttle = 0; this.kunst.weg(); const vx = this.vel.x, vz = this.vel.z, f = clamp(force, 3, 20);
    for (let i = 0; i < 26; i++) fx?.puff?.({ x: x + (Math.random() - .5) * 2, y: y + Math.random(), z: z + (Math.random() - .5) * 2, vx: (Math.random() - .5) * 9 + vx * .1, vy: 2 + Math.random() * 6, vz: (Math.random() - .5) * 9 + vz * .1, life: 1.2 + Math.random() * 1.6, s0: .8, s1: 4.5, color: aus(['#efece6', '#cfcac0', '#8d8a86', '#b8b2a4']), a: .55, drag: 1.6 }); fx?.debris?.(x, y, z, 14, '#d9d4c6', 7); fx?.sparks?.(x, y, z, 0, 0, 18, 7);
    ctx.audio.play('crash', { pos: { x, y, z }, vol: 1 }); if (mit) ctx.cam?.shake?.(.9); this.vel.multiplyScalar(.25); if (reason !== 'wasser') this.vel.y = Math.abs(this.vel.y) * .3 + 1.5; this.w.set((Math.random() - .5) * 3, (Math.random() - .5) * 3, (Math.random() - .5) * 3); this.health = 0; ctx.bus.emit('vehicle:crash', { v: this, force: f, x, y, z, collider: null, other: null }); ctx.bus.emit('aircraft:crash', { v: this, force: f, reason, x, y, z });
    if (!mit || !this.eject) return; ctx.ui.toast(aus(ABSTURZ), { icon: 'flugzeug', ms: 4500 }); this.#schleudern(vx, vz);
  }
  #schleudern(vx, vz) { const { ctx } = this, p = ctx.player; p.exit(true, true); if (!p.launch) return; const k = Math.min(1, 9 / (Math.hypot(vx, vz) || 1)); if (p.pos) p.pos.y += 2.2; p.launch(-vx * k * .35, 25, -vz * k * .35); ctx.audio.play('whoosh', { vol: .9 }); const t0 = ctx.time.now, h = () => { if (p.mode === 'vehicle' || p.mode === 'chute') return; if (ctx.time.now - t0 > 1.15 || (p.vel?.y ?? 0) < 9) { p.chute?.fall?.(); p.chute?.deploy?.(true); return; } ctx.aircraft._bald.push(h); }; ctx.aircraft._bald.push(h); }
  /** nach dem Absturz: weiterrauchen, verschwinden, neu am Start */
  #wrack(dt) {
    const fx = this.ctx.vehicles?.fx, c = this.crashed += dt; if (Math.random() < dt * 22 && c < 6) { const p = this.local(0, this.def.hood[0], this.def.hood[1], _a); fx?.puff?.({ x: p.x, y: p.y, z: p.z, vx: (Math.random() - .5) * .8, vy: 2 + Math.random() * 1.5, vz: (Math.random() - .5) * .8, life: 2.5, s0: .5, s1: 4.4, color: aus(['#5b5a58', '#8a8783', '#46474a']), a: .5, drag: .5 }); } const w = this.eject || this.driver !== 'player' ? 6.5 : 1.8; if (c > w - .5) this.model.root.scale.setScalar(Math.max(.01, (w - c) * 2)); if (c > w) { for (let i = 0; i < 10; i++) fx?.smoke?.(this.pos.x + (Math.random() - .5) * 4, this.pos.y + 1, this.pos.z + (Math.random() - .5) * 4, 0, 0, 1.6); this.health = 100; const H0 = this.home ?? { x: this.pos.x, z: this.pos.z, h: this.heading }; this.place(H0.x, H0.z, H0.h, H0.y); this.ctx.bus.emit('aircraft:respawn', { v: this }); }
  }
  visual(dt) {
    const { ctx, model: M, controls: c, type: T } = this, C = ctx.camera.position, d = this.camD = this.object3d.position.distanceTo(C), pl = this.driver === 'player'; M.lod(d); this.object3d.visible = d < 5200; if (!dt) { return; } if (this.wrack) { this.#wrack(dt); this.#ton(dt, pl); if (!this.wrack) return; }
    // Zustand in der Luft
    const luft = !this.wheelsOnGround && this.agl > .8; this.flying = luft ? this.flying + dt : 0; if (luft && !this.airborne && this.flying > .5 && !this.wrack) { this.airborne = true; this.landS = 0; if (pl) ctx.ui.prompt?.('flieger', null); ctx.bus.emit('aircraft:takeoff', { v: this }); } if (this.landT > 0) { this.landT -= dt; if (this.landT <= 0 && this.airborne) { if (luft) this.landT = .3; else { this.airborne = false; this.#gelandet(pl); } } } else if (this.airborne && !luft && !this.wrack && this.wheelsOnGround) { this.airborne = false; } this.stalled = this.stall > .55;
    const u = M.u.uC.value; if (this.kind === 'plane') { u[0] = this.rH ?? 0; u[1] = this.rS ?? 0; u[2] = -(this.rQ ?? 0) - this.kl * .5; u[3] = (this.rQ ?? 0) - this.kl * .5; u[5] = this.wheelsOnGround ? -c.steer * .45 : 0; }
    const n = ctx.sky?.night ?? 0, L = M.u.uL.value, t = this.age, an = this.driver || T === 'ballon' ? 1 : 0; L.set(an * (.4 + n * 3.4), an * (.8 + n * 1.8), an && (t * 1.1) % 1 < .07 ? 5 : .05, an * n * 1.5); if (T !== 'ballon') M.dreh(this.rpm, dt); else this.#huelle(dt, n); this.hook?.visual(dt);
    if (this.rauch && this.airborne && d < 1800) { const p = this.local(0, 1, -.8, _a), s = this.vel.length(); this._ra = (this._ra ?? 0) + dt * Math.min(70, s * 1.2); while (this._ra > 1) { this._ra--; const k = Math.random() * dt; ctx.vehicles?.fx?.puff?.({ x: p.x - this.vel.x * k, y: p.y - this.vel.y * k, z: p.z - this.vel.z * k, vx: this.vel.x * .04, vy: .2, vz: this.vel.z * .04, life: 6 + Math.random() * 2, s0: .7, s1: 5, color: aus(['#f6f2ea', '#efe6dc', '#fbf8f2']), a: .55, drag: 1 }); } }
    if (T === 'hubschrauber' && this.rpm > .6 && this.agl < 13 && d < 200 && Math.random() < dt * 60 * (1 - this.agl / 13)) { const a = Math.random() * TAU, r = 2.5 + Math.random() * 4, x = this.pos.x + Math.cos(a) * r, z = this.pos.z + Math.sin(a) * r, y = this.pos.y - this.agl, s = 7 * (1 - this.agl / 14); ctx.vehicles?.fx?.puff?.({ x, y: y + .15, z, vx: Math.cos(a) * s, vy: .5, vz: Math.sin(a) * s, life: .9, s0: .4, s1: 2.4, color: this.level != null && this.level > this.world.height(x, z) ? '#e4eeee' : '#b5ab84', a: .2, drag: 1.6 }); }
    if (T === 'gleiter') this.#seil(); this.#ton(dt, pl); if (pl) { this.kunst.update(dt); this.#anzeige(dt); }
  }
  #gelandet(pl) { const { ctx } = this, g = this.landG ?? 1, s = this.landS ?? 1, on = Math.abs(-Math.sin(BAHN.heading) * (this.pos.x - BAHN.x) - Math.cos(BAHN.heading) * (this.pos.z - BAHN.z)) < 262 && Math.abs(Math.cos(BAHN.heading) * (this.pos.x - BAHN.x) - Math.sin(BAHN.heading) * (this.pos.z - BAHN.z)) < 40; this.landG = this.landS = 0; ctx.bus.emit('aircraft:land', { v: this, sink: s, grade: g, onStrip: on }); if (pl) ctx.ui.toast(aus(LANDUNG[g]), { icon: g < 2 ? 'haken' : 'warnung' }); }
  #huelle(dt, n) {
    const M = this.model, H0 = this.huv, ax = (this.luft.x - this.vel.x) * .012 + (this.vel.x - (H0.lx ?? this.vel.x)) / Math.max(dt, .008) * -.012, az = (this.luft.z - this.vel.z) * .012 + (this.vel.z - (H0.lz ?? this.vel.z)) / Math.max(dt, .008) * -.012; H0.lx = this.vel.x; H0.lz = this.vel.z; const t = this.age, bx = clamp(ax, -.12, .12) + Math.sin(t * .5) * .012, bz = clamp(az, -.12, .12) + Math.sin(t * .37 + 1) * .012; H0.vx += ((bx - H0.x) * 5 - H0.vx * 1.6) * dt; H0.vz += ((bz - H0.z) * 5 - H0.vz * 1.6) * dt; H0.x += H0.vx * dt; H0.z += H0.vz * dt; const s = Math.sin(this.heading), k = Math.cos(this.heading), lx = H0.x * k - H0.z * s, lz = H0.x * s + H0.z * k; M.huelle.rotation.set(lz, 0, -lx); M.h0.visible = !M.far && this.camD < 400; M.h1.visible = !M.h0.visible; const f = this.flamme * (.85 + .15 * Math.sin(t * 47) * Math.sin(t * 31)); M.flamme.visible = f > .03; M.flamme.scale.set(1, .6 + f * .5, 1); M.flamme.position.y = 2.7 * (1 - M.flamme.scale.y); M.hm.emissiveIntensity = f * (.12 + n * 1.5) + n * .05;
  }
  #seil() { if (!this.zug) { if (this.leine) this.leine.visible = false; return; } if (!this.leine) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(48), 3)); this.leine = new THREE.Line(g, new THREE.LineBasicMaterial({ color: '#3a3a36' })); this.leine.frustumCulled = false; this.ctx.scene.add(this.leine); } this.leine.visible = true; const Z = this.zug, p = this.local(0, .55, -2.4, _a), a = this.leine.geometry.attributes.position; for (let i = 0; i < 16; i++) { const u = i / 15, s = Math.sin(u * PI) * -Math.min(7, 1 + this.agl * .03); a.setXYZ(i, lerp(p.x, Z.x, u), Math.max(this.world.height(lerp(p.x, Z.x, u), lerp(p.z, Z.z, u)) + .06, lerp(p.y, Z.y, u) + s), lerp(p.z, Z.z, u)); } a.needsUpdate = true; }
  #ton(dt, pl) {
    const K = this.klang, au = this.ctx.audio, hoer = pl || this.camD < 260 && this.driver, loop = (n, name, v, r) => { if (v > .02) { K[n] ??= au.play(name, { pos: this.pos, vol: 0, loop: true }); K[n]?.setVolume?.(Math.min(1, v)); K[n]?.setPos?.(this.pos); if (r) K[n]?.setRate?.(r); } else if (K[n]) { K[n].stop?.(); K[n] = null; } }, V = this.va || this.vel.length();
    loop('wind', 'wind', hoer && this.airborne && this.kind === 'plane' ? clamp((V - 14) / 45, 0, 1) * (this.def.segel ? .8 : .35) : 0, .7 + V * .016); if (this.type === 'ballon') loop('brenner', 'burner', this.flamme > .1 && this.camD < 250 ? .9 * this.flamme : 0); loop('warn', 'flieger:warnton', pl && this.airborne && this.stall > .4 ? .5 : 0); if (this.def.segel && this.def.segel && this.zug) loop('zug', 'wind', .5, 1.6); else loop('zug', 'wind', 0);
    if (pl && this.gefahr) { K.gt = (K.gt ?? 0) - dt; if (K.gt <= 0) { K.gt = .34; au.play('flieger:piep', { vol: .35, rate: .8 }); } } if (pl && this.def.segel && this.airborne && !this.zug) { const s = this.vel.y; K.vt = (K.vt ?? 0) - dt; if (K.vt <= 0 && s > .3) { K.vt = clamp(.62 - s * .1, .12, .6); au.play('flieger:piep', { vol: .16, rate: .9 + Math.min(1.2, s * .16) }); } }
  }
  #anzeige(dt) {
    if ((this._hud = (this._hud ?? 0) - dt) > 0) return; this._hud = .14; const { ui } = this.ctx, T = this.type, c = this.controls, L = []; if (this.ctx.minigames?.active) { if (this._hudAn) { ui.hud?.('flieger', null); this._hudAn = false; } } else { const vs = this.vel.y, st = { label: { de: 'Steigen' }, value: `${vs > .05 ? '+' : vs < -.05 ? '−' : ''}${Math.abs(vs).toFixed(1).replace('.', ',')} m/s` }; if (T === 'ballon') { const w = windAt(this.ctx, this.pos.y, W2), W = ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'][Math.round(((Math.atan2(w.x, -w.z) + TAU) % TAU) / (PI / 4)) % 8]; L.push({ label: { de: 'Hitze' }, value: Math.round(this.heat / 1.35 * 100) + ' %' }, st, { label: { de: 'Wind nach' }, value: `${W}, ${Math.round(Math.hypot(w.x, w.z) * 3.6)} km/h` }); } else if (this.def.segel) L.push(st, { label: { de: 'Seil' }, value: this.zug ? 'zieht' : this.airborne ? 'ab' : 'W halten' }); else if (this.kind === 'heli') { L.push(st); if (this.hook.soll) L.push({ label: { de: 'Haken' }, value: this.hook.load ? Math.round(this.hook.load.mass) + ' kg' : this.ctx.aircraft.naechste(this.hook.pos, 4.2) ? 'X: anhängen' : 'leer' }); } else L.push({ label: { de: 'Gas' }, value: Math.round(c.throttle * 100) + ' %' }, st); if (this.stall > .5) L.push({ label: { de: 'Achtung' }, value: 'zu langsam!' }); else if (this.gefahr) L.push({ label: { de: 'Achtung' }, value: 'hochziehen!' }); ui.hud?.('flieger', L); this._hudAn = true; }
    // Starthinweis
    let h = null, k = 'jump'; if (!this.airborne && !this.wrack) { if (T === 'ballon') h = this.heat < .66 ? { de: 'Brenner an' } : null; else if (T === 'hubschrauber') h = this.rpm < .9 ? { de: 'Rotor läuft an …' } : { de: 'Abheben' }; else if (this.def.segel) { h = this.zug ? null : { de: 'Seilstart' }; k = 'fwd'; } else if (this.va > 24) h = { de: 'Abheben' }; else if (c.throttle < .5) { h = { de: 'Gas geben' }; k = 'fwd'; } } ui.prompt?.('flieger', h, { key: k, label: h });
  }
  /** Punktliste abfliegen (Mitspieler oder Vorführung) */
  flyTo(points, o = {}) { this.auto = { pts: points, i: 0, speed: o.speed ?? this.def.vc ?? 20, loop: !!o.loop, onDone: o.onDone }; if (this.driver !== 'player') this.driver = 'npc'; this.canSleep = false; this.wake(); return this.auto; }
  #autopilot(dt) {
    const A = this.auto, c = this.controls, t = A.pts[A.i]; if (!t) { this.auto = null; A.onDone?.(this); return; } const dx = t.x - this.pos.x, dz = t.z - this.pos.z, d = Math.hypot(dx, dz), dh = wrap(Math.atan2(-dx, -dz) - this.heading), V = Math.max(1, this.vel.length()); if (d < Math.max(12, V * 1.1)) { A.i++; if (A.i >= A.pts.length) { if (A.loop) A.i = 0; else { A.i = 1e9; } } return; } c.steer = clamp(-dh * 1.6, -1, 1); const dy = (t.y ?? this.pos.y) - this.pos.y;
    if (this.kind === 'heli') { const h = Math.abs(dh) < .7 ? 1 : 0; c.throttle = h * clamp((Math.min(A.speed, d * .4) - Math.hypot(this.vel.x, this.vel.z)) * .2 + .4, 0, 1); c.up = clamp(dy * .12, -1, 1); c.yaw = 0; } else { const w = clamp(Math.atan2(dy, d) * 3, -1, 1); c.pitch = this.def.acro ? 0 : w; if (this.def.acro) this.halt = clamp(t.y ?? this.p.y, this.p.y - 12, this.p.y + 12); c.throttle = clamp(.6 + (A.speed - V) * .12, .32, 1); }
  }
  dispose() { for (const k of Object.values(this.klang)) k?.stop?.(); this.hook?.dispose(); this.leine?.removeFromParent(); this.leine?.geometry.dispose(); super.dispose(); this.model.dispose(); }
}
function drin(p, x, z) { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; }

// ---------------------------------------------------------------- Kunstflug
const KUNST = { looping: [100, { de: 'Looping' }], rolle: [60, { de: 'Rolle' }], ruecken: [80, { de: 'Rückenflug' }], immelmann: [120, { de: 'Aufschwung' }], messer: [90, { de: 'Messerflug' }], tief: [70, { de: 'Tiefflug' }], knapp: [40, { de: 'Haarscharf vorbei' }], turmrunde: [150, { de: 'Runde um die Schlosskirche' }] };
class Kunst {
  constructor(v) { this.v = v; this.weg(); this.combo = 0; this.comboT = 0; this.oft = {}; this.px = null; this.sperre = {}; this.rd = new THREE.Vector3(); }
  weg() { this.lo = this.ro = this.lt = this.rt = this.rk = this.ms = this.tf = this.tw = this.kn = 0; this.oben = false; this.combo = 0; this.ta = null; this.px = null; }
  gib(id, o = {}) {
    const { v } = this, { ctx } = v, K = KUNST[id], n = this.oft[id] = (this.oft[id] ?? 0) + 1; this.combo = this.comboT > 0 ? this.combo + 1 : 1; this.comboT = 6; const pt = Math.round((o.pt ?? K[0]) * Math.max(.4, 1 - (o.pt ? 0 : (n - 1) * .08)) * Math.min(5, this.combo) / 5) * 5, name = o.name ?? K[1]; const A = ctx.aircraft; A.score += pt; if (A.score > (ctx.save.get('kunstflug', 0))) ctx.save.set('kunstflug', A.score);
    if (o.unter) ctx.ui.banner(name, { de: `${t(o.unter)} +${pt}` }, { ms: 3200 }); else ctx.ui.toast({ de: `${t(name)}${this.combo > 1 ? ` ×${Math.min(5, this.combo)}` : ''} +${pt}` }, { icon: 'stern' }); ctx.audio.play(pt >= 300 ? 'fanfare' : 'coin', { vol: .6, rate: 1 + Math.min(.5, this.combo * .08) }); ctx.bus.emit('stunt', { id, name, points: pt, combo: this.combo, v });
  }
  update(dt) {
    const { v } = this, { w, R, U, B } = v; this.comboT -= dt; for (const k in this.sperre) if ((this.sperre[k] -= dt) <= 0) delete this.sperre[k]; const p = v.pos, y = p.y + v.com.y, px = this.px; if (px && v.airborne && Math.hypot(p.x - px.x, p.z - px.z) < 40) for (const g of v.ctx.aircraft.gates) if (!this.sperre[g.id] && durch(g, px.x, px.y, px.z, p.x, y, p.z)) { this.sperre[g.id] = 12; this.gib(g.id, g); } this.px ??= { x: 0, y: 0, z: 0 }; this.px.x = p.x; this.px.y = y; this.px.z = p.z; if (!v.airborne || v.wrack) { this.lo = this.ro = 0; return; }
    const V = v.vel.length(); if (v.kind === 'plane') {
      const q = w.x * R.x + w.y * R.y + w.z * R.z, r = -(w.x * B.x + w.y * B.y + w.z * B.z); if (Math.abs(q) > .22 && (this.lo * q >= 0 || Math.abs(this.lo) < .3)) { this.lo += q * dt; this.lt = .7; if (U.y < -.7) this.oben = true; } else if ((this.lt -= dt) < 0) { this.lo = 0; this.oben = false; } if (Math.abs(r) > .7 && (this.ro * r >= 0 || Math.abs(this.ro) < .3)) { this.ro += r * dt; this.rt = .5; } else if ((this.rt -= dt) < 0) this.ro = 0;
      if (Math.abs(this.lo) > TAU * .94 && this.oben) { this.gib('looping'); this.lo = 0; this.oben = false; } if (Math.abs(this.ro) > TAU * .94) { this.gib('rolle'); this.ro = 0; } if (this.oben && Math.abs(this.lo) > 2.3 && Math.abs(this.lo) < 4.4) this.im = 3; else this.im = (this.im ?? 0) - dt; if (this.im > 0 && Math.abs(this.ro) > 2.4 && U.y > .85 && Math.abs(B.y) < .4) { this.gib('immelmann'); this.im = 0; this.lo = this.ro = 0; this.oben = false; }
      if (U.y < -.8) { this.rk += dt; if (this.rk > 2.6) { this.gib('ruecken'); this.rk = -3; } } else if (this.rk > 0) this.rk = 0; else this.rk = Math.min(0, this.rk + dt); if (Math.abs(R.y) > .88) { this.ms += dt; if (this.ms > 1.6) { this.gib('messer'); this.ms = -4; } } else if (this.ms > 0) this.ms = 0; else this.ms = Math.min(0, this.ms + dt);
      const platz = Math.hypot(p.x - BAHN.x, p.z - BAHN.z) < 420; if (v.agl < 8 && V > 33 && !platz) { this.tf += dt; if (this.tf > 3) { this.gib('tief'); this.tf = -6; } } else if (this.tf > 0) this.tf = 0; else this.tf = Math.min(0, this.tf + dt);
    }
    // knapp vorbei: Strahlen zu beiden Seiten und nach unten
    if (V > 22 && v.agl > 7) { this.seite = -(this.seite ?? 1); const s = this.seite, d = this.rd.copy(R).multiplyScalar(s), h = v.world.raycast(v.p, d, v.span * .5 + 5.5, { noTerrain: true }); if (h && h.kind !== 'tree' && h.collider && (h.collider.y1 ?? 0) > v.pos.y + 3) { this.kn = 1; } else if (this.kn > 0) { this.kn -= dt * 1.6; if (this.kn <= 0 && !this.sperre.knapp) { this.sperre.knapp = 5; this.gib('knapp'); } } }
    // Runde um den Schlosskirchturm
    const tx = p.x + 408, tz = p.z + 11, td = Math.hypot(tx, tz); if (td < 95 && y < 92 && y > 20) { const a = Math.atan2(tz, tx); if (this.ta != null) this.tw += wrap(a - this.ta); this.ta = a; if (Math.abs(this.tw) > TAU) { this.gib('turmrunde'); this.tw = 0; } } else { this.ta = null; this.tw = 0; }
  }
}
let t = (x) => typeof x === 'string' ? x : x?.de ?? '';

// ---------------------------------------------------------------- Betrieb
class Betrieb {
  constructor(ctx, vehicles) {
    Object.assign(this, { ctx, vehicles, strip: { ...BAHN }, homes: PLAETZE, pad: { ...PLAETZE.hubschrauber, r: 7.5 }, meadow: { ...PLAETZE.ballon, r: 20 }, loads: new Set(), fallen: new Map(), score: 0, fleet: {}, _bald: [], _t: 0 }); this.gates = tore(ctx); this.windAt = (y, out) => windAt(ctx, y, out); this.thermalAt = (x, z, y = ctx.world.height(x, z) + 120) => thermalAt(ctx, x, z, y); this.spot = ort;
  }
  addLoad(object3d, mass = 200, o = {}) { const l = { object3d, mass, ...o }; this.loads.add(l); return () => this.loads.delete(l); }
  /** nächste anhängbare Last am Haken */
  naechste(p, r = 4) { let b = null, m = r; for (const l of this.loads) { const o = l.object3d.position, d = Math.hypot(o.x - p.x, o.z - p.z, Math.max(0, Math.abs(o.y + (l.h ?? 1) - p.y) - 1.5)); if (d < m) { m = d; b = l; } } return b; }
  start() {
    if (this.bereit) return; this.bereit = true; const { ctx } = this; try { this.platz = new Platz(ctx, this); this.pad = this.platz.pad; } catch (e) { console.error('[flugplatz]', e); } this.stoerche = new Stoerche(ctx);
    if (!ctx.query?.has('noflug')) for (const type of Object.keys(PLAETZE)) this.reset(type);
    ctx.bus.on('player:enter', ({ v }) => { if (!(v instanceof Flieger)) return; v.kunst.weg(); const f = ctx.save.get('flughilfe', {}); if (!v.temp || !ctx.minigames?.active) { ctx.ui.toast(HILFE[v.type], { icon: { hubschrauber: 'heli', ballon: 'ballon' }[v.type] ?? 'flugzeug', ms: f[v.type] > 2 ? 4500 : 9000 }); ctx.save.set('flughilfe', { ...f, [v.type]: (f[v.type] ?? 0) + 1 }); } });
    ctx.bus.on('player:exit', ({ v }) => { if (!(v instanceof Flieger)) return; ctx.ui.prompt?.('flieger', null); ctx.ui.hud?.('flieger', null); v._hudAn = false; v.rauch = false; v.gefahr = false; v.controls.pitch = v.controls.yaw = v.controls.roll = 0; v._weg = ctx.time.now; });
  }
  /** Maschine an ihren Platz stellen (oder neu anlegen) */
  reset(type) { const h = PLAETZE[type], v = this.fleet[type]; if (v && !v.removed) { v.repair(); v.home = { x: h.x, z: h.z, h: h.h }; v.place(h.x, h.z, h.h); return v; } return this.fleet[type] = this.vehicles.spawn(type, h.x, h.z, h.h); }
  update(dt) {
    const { ctx } = this; if (!this.bereit) return; const l = this._bald.splice(0); for (const f of l) f(); fallen(this, ctx, dt); this.platz?.update(dt); const pv = ctx.player?.vehicle; this.stoerche.update(dt, pv?.type === 'gleiter' ? pv.pos : null);
    // Gleiter: W startet das Seil
    for (const v of this.vehicles.list) { if (!(v instanceof Flieger)) continue; if (v.def.segel && v.driver && !v.zug && !v.airborne && v.wheelsOnGround && v.controls.throttle > .5 && Math.abs(v.speed) < 14) v.seilstart(); if (v.asleep) { const d = v.object3d.position.distanceTo(ctx.camera.position); v.model.lod(d); v.object3d.visible = d < 5200; if (v.type === 'ballon' && d < 2500) { v.age += dt; v.camD = d; v.luftRuhe(dt, ctx); } } else if (v.driver === 'npc' && v.dist > (v.temp ? 700 : 240)) v.update(dt); }
    if ((this._t -= dt) > 0) return; this._t = 1; const p = ctx.player?.pos; if (!p || ctx.query?.has('noflug')) return;
    for (const [type, h] of Object.entries(PLAETZE)) { const v = this.fleet[type]; if (!v || v.removed) { if (Math.hypot(p.x - h.x, p.z - h.z) > 80) this.reset(type); continue; } if (v.driver || v.wrack || ctx.minigames?.active) continue; const weg = Math.hypot(v.pos.x - h.x, v.pos.z - h.z); if (weg > 30 && Math.hypot(v.pos.x - p.x, v.pos.z - p.z) > 235 && Math.hypot(p.x - h.x, p.z - h.z) > 90 || weg > 30 && ctx.time.now - (v._weg ?? 0) > 420 && Math.hypot(v.pos.x - p.x, v.pos.z - p.z) > 60) this.reset(type); }
  }
}
Flieger.prototype.luftRuhe = function (dt, ctx) { const M = this.model, t = this.age, w = ctx.sky?.wind ?? { x: 0, z: 0 }, s = Math.sin(this.heading), k = Math.cos(this.heading), bx = clamp(w.x * .006, -.07, .07) + Math.sin(t * .5) * .012, bz = clamp(w.z * .006, -.07, .07) + Math.sin(t * .37 + 1) * .012, n = ctx.sky?.night ?? 0; M.huelle.rotation.set(bx * s + bz * k, 0, -(bx * k - bz * s)); M.h0.visible = this.camD < 400; M.h1.visible = !M.h0.visible; const gl = n > .3 && (t % 9) < 1.4 ? 1 : 0; this.flamme = zieh(this.flamme, gl, dt * 6); M.flamme.visible = this.flamme > .05; M.hm.emissiveIntensity = n * .06 + this.flamme * n * 1.4; };

function toene(audio) {
  audio.register?.('flieger:warnton', (ac, out) => { const o = ac.createOscillator(), p = ac.createOscillator(), g = ac.createGain(), m = ac.createGain(), f = ac.createBiquadFilter(); o.type = 'square'; o.frequency.value = 612; f.type = 'lowpass'; f.frequency.value = 1500; p.type = 'square'; p.frequency.value = 5.5; m.gain.value = .11; g.gain.value = .11; p.connect(m).connect(g.gain); o.connect(f).connect(g).connect(out); o.start(); p.start(); return { stop() { try { o.stop(); p.stop(); } catch { /* aus */ } } }; });
  audio.register?.('flieger:piep', (ac, out, o = {}) => { const s = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime; s.type = 'sine'; s.frequency.value = 720 * (o.rate ?? 1); g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(.5, n + .012); g.gain.setValueAtTime(.5, n + .07); g.gain.linearRampToValueAtTime(0, n + .1); s.connect(g).connect(out); s.start(n); s.stop(n + .12); return { stop() { try { s.stop(); } catch { /* aus */ } } }; });
}

/** Typen anmelden, Platz bauen, sobald die Welt steht */
export default function register(ctx, vehicles) {
  const A = ctx.aircraft = new Betrieb(ctx, vehicles); A.Flieger = Flieger; maehen(ctx.world); try { toene(ctx.audio); } catch (e) { console.warn('[flieger] Ton', e); }
  for (const [type, T] of Object.entries(TYPEN)) { const def = { ...T, traffic: false, upright: 1, gravity: 1, tough: true }; def.create = (c, o = {}) => new Flieger(c, type, def, o); def.make = def.create; def.class = Flieger; def.model = () => modell(type).root; vehicles.register(type, def); }
  ctx.bus.once('ready', () => A.start()); ctx.systems.push({ id: 'aircraft', update: (dt) => A.update(dt) }); return A;
}
export { TYPEN, Flieger };
