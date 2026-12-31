// Straßenverkehr rund um den Spieler. Spurnetz: traffic-net.js, Fahrerlogik: traffic-sim.js, Busse: traffic-bus.js, Taxis: traffic-taxi.js, Bolle: traffic-police.js, Texte: traffic-texte.js.
//
// ctx.traffic:
//   cars        [Car]  alle Wagen im Verkehr. Car: vehicle (Vehicle), kind, mode 'rail'|'phys', u (m/s), why (Grund fürs Stehen), route, want
//   setDensity(f)      0 = leere Straßen, 1 = normal; density
//   sperre({x,z,r}) -> aufheben()   dort fährt niemand los und Leute in Autos meiden den Kreis nicht, werden aber unsichtbar entfernt (Rennen, Feste)
//   spawn(art, x, z, {route, want}) -> Car | null   Wagen auf der nächsten Spur einsetzen;  remove(car);  carOf(vehicle)
//   goto(car, x, z) -> bool   Wagen fährt auf dem kürzesten Weg dorthin
//   buses       [{ line, nr, ziel, next: Halt, vehicle|null, x, z, min(halt) }], lines, stops, busAt(halt)
//   callTaxi() -> Promise<bool>, taxis;   police { anger 0..1, active, report(grund, gewicht), stop() };   riding: null | { art: 'bus'|'taxi', car }
//   anhalten(v, sek = 6.5) -> bool   Vollbremsung für den Spieler, der einsteigen will;  weiterfahren(v);  bremsweg(u) Meter;  tempo(v) m/s
//   net         Spurnetz (nearest, route, crossings [{x,z,closed}])
// v.takeable = der Fahrer steigt aus, wenn der Spieler das Auto will (auch wenn es gerade fährt: erst anhalten).
// Ereignisse: traffic:taken {vehicle, car}, traffic:crash {car, force}, bus:stop {bus, stop}, bus:board, bus:leave, taxi:start, taxi:end {ziel}, police:start {grund}, police:end {art: 'strafe'|'entkommen'|'abbruch', n}
import * as THREE from 'three';
import { Net, wrap, clamp } from './traffic-net.js';
import { Sim, Car, KINDS, BREMS } from './traffic-sim.js';
import { Leute } from './traffic-leute.js';
import { Busse } from './traffic-bus.js';
import { Taxis } from './traffic-taxi.js';
import { Bolle } from './traffic-police.js';
import * as T from './traffic-texte.js';
import { Bubble } from './people-bubble.js';

const ZAHL = [25, 35, 45], ZELLE = 128, { aus } = T;
/** Betrieb nach Uhrzeit */
const TAG = [[0, .2], [3, .12], [5, .35], [7, .95], [8.5, 1], [10, .8], [13, .85], [15.5, 1], [17.5, 1], [19, .65], [21, .42], [24, .2]];
/** Gewicht je Meter und Mindestabstand (m Straße je Wagen) nach Klasse */
const KLASSE = [6, 5, 3.4, 1.15, .1], ABSTAND = [38, 45, 60, 150, 900];
const lerpT = (l, h) => { for (let i = 1; i < l.length; i++) if (h <= l[i][0]) { const [a, u] = l[i - 1], [b, v] = l[i]; return u + (v - u) * (h - a) / (b - a); } return l[l.length - 1][1]; };
const PIESTERITZ = { x: -4300, z: -640 }, LABETZ = { x: 4300, z: -700 };

export default {
  id: 'traffic', cars: [], density: 1, riding: null, net: null,
  init(ctx) {
    this.ctx = ctx; this.cars = []; this.byV = new Map(); this.sperren = new Set(); this.waisen = []; this.net = new Net(ctx.world); this.V = new THREE.Vector3(); this.D = new THREE.Vector3(); this.E = new THREE.Euler(0, 0, 0, 'YXZ'); this.blasen = [];
    const { world, roads } = ctx; if (typeof roads?.height === 'function') this.net.hoehe = (x, z) => { const g = world.height(x, z), h = roads.height(x, z, g); return Number.isFinite(h) && h > 0 && h < 1.2 ? g + h : g; };
    this.crossings = this.net.crossings; const sig = typeof roads?.signal === 'function'; this.sim = new Sim(this.net, { signal: sig ? (n, d) => { const s = roads.signal(n, d >> 1); return s === 'red' ? 'r' : s === 'green' ? 'g' : s === 'yellow' ? 'y' : null; } : null, onHonk: (c, w) => this.hupe(c, w) });
    this.zellen = new Map(); for (let d = 0; d < this.net.ok.length; d++) { if (!this.net.ok[d]) continue; const e = this.net.edge(d), p = e.p, m = (p.length >> 2) << 1, k = this.zkey(p[m], p[m + 1]); if (!this.zellen.has(k)) this.zellen.set(k, []); this.zellen.get(k).push(d); }
    this.leute = new Leute(ctx, (x, y, z, m) => this.verdeckt(x, y, z, m)); this.bus = new Busse(this); this.taxi = new Taxis(this); this.police = new Bolle(this);
    ctx.bus.on('vehicle:knocked', ({ v }) => this.gestossen(v)); ctx.bus.on('vehicle:crash', (e) => this.gekracht(e)); ctx.bus.on('player:enter', ({ v, vehicle }) => this.uebernommen(v ?? vehicle)); ctx.bus.on('player:exit', ({ v, vehicle }) => { const w = v ?? vehicle; if (this.riding?.car.v === w) this.fahrtEnde(true); else if (w && !w.temp && w.warVerkehr) this.waisen.push(w); });
    ctx.bus.on('player:teleport', ({ x, z }) => { if (this.riding || Math.hypot(x - (this.ort?.x ?? 1e6), z - (this.ort?.z ?? 1e6)) < 180) return; this.frisch(); }); ctx.bus.on('play', () => this.frisch()); ctx.bus.on('minigame:start', () => { this.spiel = .45; }); ctx.bus.on('minigame:end', () => { this.spiel = 1; });
    this.spiel = 1; this.voll = 1.5;
  },
  get buses() { return this.bus?.busse ?? []; }, get lines() { return this.bus?.linien ?? []; }, get stops() { return this.bus?.halte ?? []; }, get taxis() { return this.cars.filter((c) => c.kind === 'taxi'); },
  busAt(h) { return this.bus.naechster(h); }, callTaxi() { return this.taxi.rufen(); },
  zkey(x, z) { return Math.floor(x / ZELLE) * 4096 + Math.floor(z / ZELLE); },
  setDensity(f) { this.density = Math.max(0, f); if (!f) for (const c of [...this.cars]) if (!c.fest && this.verdeckt(c.F.x, c.F.y + 1, c.F.z, 20)) this.remove(c); },
  sperre(o) { const s = { r: 60, ...o }; this.sperren.add(s); for (const c of [...this.cars]) if (!c.fest && Math.hypot(c.F.x - s.x, c.F.z - s.z) < s.r && (o.sofort || this.verdeckt(c.F.x, c.F.y + 1, c.F.z, 20))) this.remove(c); return () => this.sperren.delete(s); },
  carOf(v) { return this.byV.get(v) ?? null; },
  /** alles neu verteilen (Ortswechsel) */
  frisch() { this.voll = 1.2; this.ort = null; for (const c of [...this.cars]) if (!c.fest) this.remove(c); this.leute.leeren(); },

  // --- Wagen anlegen und entfernen ---
  /** Fahrzeug bauen (noch nicht auf der Straße) */
  bauen(kind, o = {}) {
    const { vehicles } = this.ctx, def = vehicles.types?.[kind]; if (!def) return null; const v = vehicles.spawn(kind, 0, 0, 0, { driver: 'npc', temp: true, y: 0, ...o }); if (!v) return null; v.kinematic = true; v.driver = 'npc'; v.temp = true; v.warVerkehr = true;
    let zf = 0, zr = 0; for (const w of v.wheels ?? []) { zf = Math.min(zf, w.z); zr = Math.max(zr, w.z); } const l = v.dims.l, c = new Car(kind, { l, w: v.dims.w, fo: zf ? l / 2 + zf : l * .2, ro: zr ? l / 2 - zr : l * .21 }); c.v = c.vehicle = v; c.zf = l / 2 - c.fo; c.zr = l / 2 - c.ro; c.dy = c.dp = c.dr = c.nick = c.nickV = c.wank = c.wankV = 0; if (kind === 'bus') v.enterable = false; this.byV.set(v, c); return c;
  },
  /** auf die Straße stellen */
  stellen(c, d, k, s, u) { this.sim.place(c, d, k, s, Math.min(u ?? this.net.speedAt(this.net.lane(d, k), s) * .8, this.auslauf(d, k, s, c))); if (!this.cars.includes(c)) this.cars.push(c); c.v.kinematic = true; this.stumm(c.v); c.v.vel?.set(0, 0, 0); c.dy = c.dp = c.dr = 0; c.stun = c.stuckT = c.revT = c.tries = c.physT = 0; c.warn = false; c.v.blink = 0; this.lage(c, 0); c.v.kin?.(0); return c; },
  /** höchstes Tempo, mit dem man hier hinter einem Stau noch sanft zum Stehen kommt */
  auslauf(d, k, s, c) { const o = this.net.at(this.net.lane(d, k), s, this._al ??= {}), h = this.net.angle(this.net.lane(d, k), s), fx = -Math.sin(h), fz = -Math.cos(h), n = this.net.to(d); let v = 99; if (this.net.degree(n) > 2 || this.sim.env.signal?.(n, d)) v = Math.sqrt(3.4 * Math.max(0, this.net.lane(d, k).len - s - c.fo - 1)); /* vor der Kreuzung eingesetzt: muss bei Rot noch halten können */ for (const q of this.cars) { if (q === c || q.off) continue; const x = q.R.x - o.x, z = q.R.z - o.z, f = x * fx + z * fz; if (f < 0 || f > 70 || Math.abs(x * fz - z * fx) > 3 + f * .12) continue; const g = f - q.ro - c.fo - 3; v = Math.min(v, Math.sqrt(q.u * q.u + 3.4 * Math.max(0, g))); } for (const q of this.sim.obst) { const x = q.x - o.x, z = q.z - o.z, f = x * fx + z * fz; if (f > 0 && f < 60 && Math.abs(x * fz - z * fx) < 2.4 + f * .06) v = Math.min(v, Math.sqrt(3.4 * Math.max(0, f - c.fo - 5))); } return v; },
  remove(c) { if (!c) return; this.sim.remove(c); const i = this.cars.indexOf(c); if (i >= 0) this.cars.splice(i, 1); this.byV.delete(c.v); this.police.verloren(c); this.taxi.verloren(c); this.bus.verloren(c); if (!c.v.removed) this.ctx.vehicles.remove(c.v); c.off = true; },
  spawn(kind, x, z, o = {}) { const q = this.net.nearest(x, z, 200, o.heading); if (!q) return null; const c = this.bauen(kind, o); if (!c) return null; if (o.route) c.route = o.route; if (o.want) c.want = o.want; c.fest = !!o.fest; const L = this.net.lane(q.d, 0); return this.stellen(c, q.d, 0, this.net.project(L, x, z).s, 0); },
  goto(c, x, z) { const q = this.net.nearest(x, z, 300); if (!q || !c.seg) return false; const l = this.net.route(this.letzte(c), q.d, { big: c.big }); if (!l) return false; c.route = { list: l, i: 0 }; this.sim.replan(c); return true; },
  /** gerichtete Kante, ab der der Weg noch frei wählbar ist */
  letzte(c) { let j = c.i; if (c.path[j].turn) j++; else if (c.res.has(c.path[j + 1])) j += 2; return (c.path[j] ?? c.seg).d; },

  // --- Sicht ---
  /** Kann die Kamera die Stelle gerade nicht sehen? */
  verdeckt(x, y, z, min = 45) {
    const { camera, world } = this.ctx, C = camera.position, dx = x - C.x, dy = y - C.y, dz = z - C.z, d = Math.hypot(dx, dy, dz); if (d > 520) return true; if (d < min) return false; const e = camera.matrixWorld.elements, f = (-e[8] * dx - e[9] * dy - e[10] * dz) / d, h = Math.tan((camera.fov ?? 60) * Math.PI / 360) * Math.hypot(1, camera.aspect); if (f < Math.cos(Math.atan(h) + .1)) return true;
    this.V.copy(C); this.D.set(dx / d, dy / d, dz / d); const r = world.raycast(this.V, this.D, d - 2); return !!r && r.dist < d - 3 && r.kind !== 'vehicle';
  },

  // --- Bestand ---
  /** Straßenkanten im Umkreis samt Gewicht, alle 40 m neu */
  umfeld(C, R) {
    if (this.uf && Math.hypot(this.uf.x - C.x, this.uf.z - C.z) < 40 && Math.abs(this.uf.R - R) < 60) return this.uf; const N = this.net, l = [], w = []; let sum = 0, cap = 0; const i0 = Math.floor((C.x - R) / ZELLE), i1 = Math.floor((C.x + R) / ZELLE), j0 = Math.floor((C.z - R) / ZELLE), j1 = Math.floor((C.z + R) / ZELLE);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const d of this.zellen.get(i * 4096 + j) ?? []) { const e = N.edge(d), p = e.p, m = (p.length >> 2) << 1; if (e.len < 9 || Math.hypot(p[m] - C.x, p[m + 1] - C.z) > R) continue; const g = e.len * KLASSE[e.c] * (e.w < 5 && !e.ow ? .4 : 1); l.push(d); sum += g; w.push(sum); cap += e.len / ABSTAND[e.c] * (e.ow ? 1 : .5); } return this.uf = { x: C.x, z: C.z, R, l, w, sum, cap };
  },
  soll(C, R) { const h = this.ctx.sky?.hour ?? 14, wet = { rain: .9, storm: .6, snow: .6, fog: .8 }[this.ctx.sky?.weather] ?? 1; return Math.round(Math.min(ZAHL[this.ctx.quality ?? 1] * lerpT(TAG, h) * wet * this.density * this.spiel, this.umfeld(C, R).cap * 1.1 * this.density)); },
  /** Wagenart passend zu Ort und Uhrzeit */
  art(d, x, z) {
    const e = this.net.edge(d), h = this.ctx.sky?.hour ?? 14, c = e.c, west = x < -2100, rand = Math.abs(x) > 2700 || z > 1500 || z < -2200, n = (k) => { let q = 0; for (const o of this.cars) if (o.kind === k) q++; return q; }, narrow = c > 2 && e.w < 5.5;
    const M = [['kleinwagen', 27], ['kombi', 20], ['limousine', 19], ['transporter', 11], ['trabant', 4.5], ['wartburg', 2], ['pickup', 3.5], ['sportwagen', 1.8], ['taxi', n('taxi') < 3 ? 6 : 0], ['polizei', n('polizei') < 2 ? 4 : 0], ['krankenwagen', n('krankenwagen') ? 0 : .7], ['lkw', narrow || c > 3 ? 0 : (c <= 1 ? 9 : 3) * (west ? 2 : 1) * (h > 21 || h < 5 ? .5 : 1)], ['traktor', !narrow && rand && h > 6 && h < 20 && n('traktor') < 2 ? 7 : 0], ['muellwagen', !narrow && h > 5.5 && h < 11.5 && !n('muellwagen') ? 5 : 0], ['kehrmaschine', h > 5 && h < 9 && c <= 3 && !n('kehrmaschine') ? 1.2 : 0]];
    const t = this.ctx.vehicles.types; let s = 0; for (const q of M) { if (!t[q[0]]) q[1] = 0; s += q[1]; } let r = Math.random() * s; for (const q of M) if ((r -= q[1]) < 0) return q[0]; return 'kleinwagen';
  },
  /** freie, ungesehene Stelle suchen: {d, k, s} */
  stelle(C, R, l, big, sofort) {
    const u = this.umfeld(C, R); if (!u.sum) return null; const N = this.net, p = this.ctx.player?.pos ?? C; for (let t = 0; t < 3; t++) { const x = Math.random() * u.sum; let a = 0, b = u.w.length - 1; while (a < b) { const m = a + b >> 1; if (u.w[m] < x) a = m + 1; else b = m; } const d = u.l[a], e = N.edge(d); if (big && e.c > 2 && e.w < 5.5) continue; const k = Math.random() * N.count(d) | 0, L = N.lane(d, k); if (L.len < l + 3) continue; const s = l * .6 + Math.random() * (L.len - l * .8), o = N.at(L, Math.min(s, L.len), this._at ??= {}), D = Math.hypot(o.x - C.x, o.z - C.z), Dp = Math.hypot(o.x - p.x, o.z - p.z); if (Dp < (sofort ? 26 : 75)) continue; let z = false; for (const q of this.sperren) if (Math.hypot(o.x - q.x, o.z - q.z) < q.r + 10) z = true; if (z) continue; if (!sofort && D < 400 && !this.verdeckt(o.x, o.y + 1.1, o.z, 60)) continue; if (!this.sim.free(L, Math.min(s, L.len), l)) continue; return { d, k, s: Math.min(s, L.len), x: o.x, z: o.z }; } return null;
  },
  bestand(dt) {
    const { camera, player, vehicles } = this.ctx; if (!vehicles?.types || !Object.keys(vehicles.types).length) return; const p = player?.pos ?? camera.position, C = player?.mode === 'free' ? camera.position : p, hoch = clamp((camera.position.y - this.ctx.world.height(C.x, C.z) - 25) * 2.2, 0, 260), R = [330, 390, 430][this.ctx.quality ?? 1] + hoch; this.ort = { x: C.x, z: C.z };
    let n = 0; for (const c of this.cars) if (!c.fest) n++; const soll = this.soll(C, R); this.zielzahl = soll; const sofort = this.voll > 0; if (sofort) this.voll -= dt;
    // ein paar Wagen je Bild prüfen: zu weit weg, am Ende der Welt, hoffnungslos verkeilt -> woanders neu
    for (let q = 0; q < 3 && this.cars.length; q++) { this._i = ((this._i ?? 0) + 1) % this.cars.length; const c = this.cars[this._i]; if (!c || c.fest) continue; const D = Math.hypot(c.F.x - C.x, c.F.z - C.z), weg = D > R + 90 && (D > R + 200 || this.verdeckt(c.F.x, c.F.y + 1, c.F.z, 60)), aus = c.gone || (c.wait > 30 && c.why !== 'rot' && c.why !== 'schranke' || c.tot > 25 || c.tries > 3 || (c.v.sinking ?? 0) > 6) && this.verdeckt(c.F.x, c.F.y + 1, c.F.z, 45); if (!weg && !aus) continue; if (n > soll) { this.remove(c); n--; continue; } const S = this.stelle(C, R, c.l, c.big, false); if (!S) { if (D > R + 330 || c.gone) { this.remove(c); n--; } continue; } if (Math.random() < .3 || c.kind === 'traktor' || c.big || c.mode === 'phys') { this.remove(c); this.neu(S); } else { this.sim.lift(c); c.v.repair?.(); c.route = null; c.want = null; c.panic = 0; c.siren = false; this.stellen(c, S.d, S.k, S.s); } }
    for (let q = 0; q < (sofort ? 5 : 1) && n < soll; q++) { const S = this.stelle(C, R, 5, false, sofort); if (S && this.neu(S)) n++; }
  },
  neu(S) { const kind = this.art(S.d, S.x, S.z), c = this.bauen(kind); if (!c) return null; if (c.big && !this.sim.free(this.net.lane(S.d, S.k), S.s, c.l)) { this.wegwerfen(c); return null; } if (kind === 'lkw' && Math.random() < .75) c.want = Math.random() < .7 ? PIESTERITZ : LABETZ; if (kind === 'muellwagen') c.limit = 8; return this.stellen(c, S.d, S.k, S.s); },
  wegwerfen(c) { this.byV.delete(c.v); this.ctx.vehicles.remove(c.v); },

  // --- je Bild ---
  update(dt) {
    const { player, camera } = this.ctx, P = player?.pos ?? camera.position; this.bestand(dt); if ((this._ot = (this._ot ?? 0) - dt) <= 0) { this._ot = .1; this.hindernisse(P); }
    for (const c of this.cars) { const dx = c.F.x - P.x, dz = c.F.z - P.z; c.near = dx * dx + dz * dz < 38000; } this.sim.step(dt); for (const c of this.cars) if (c.mode === 'rail') this.lage(c, dt); else this.lenken(c, dt);
    this.leute.update(dt); this.bus.update(dt); this.taxi.update(dt); this.police.update(dt); if (this.riding) this.mitfahren(dt); if (this.waisen.length && (this._wt = (this._wt ?? 2) - dt) < 0) { this._wt = 2; this.aufraeumen(); }
    for (let i = this.blasen.length - 1; i >= 0; i--) { const b = this.blasen[i]; b.o.position.set(b.c.v.pos.x, b.c.v.pos.y + b.c.v.dims.h + .25, b.c.v.pos.z); b.o.updateMatrixWorld(); if (b.c.off || !b.b.update(dt || 1e-4, camera, innerHeight, 1)) { b.b.free(); b.o.removeFromParent(); b.c.blase = null; this.blasen.splice(i, 1); } }
  },
  late() { if (this.riding) this.sitzen(); },
  /** Lage der Simulation auf das Fahrzeug übertragen, mit etwas Nicken und Wanken */
  lage(c, dt) {
    const v = c.v, F = c.F, R = c.R, h = c.heading, s = Math.sin(h), k = Math.cos(h); if (dt) { const tn = clamp(c.a * .0055, -.034, .02), al = (c.yawRate ?? 0) * c.u, tw = clamp(-al * .0085, -.045, .045); c.nickV += ((tn - c.nick) * 70 - c.nickV * 9) * dt; c.nick += c.nickV * dt; c.wankV += ((tw - c.wank) * 60 - c.wankV * 8) * dt; c.wank += c.wankV * dt; const q = Math.exp(-dt * 3); c.dy *= q; c.dp *= q; c.dr *= q; if (!(Math.abs(c.nick) < .2)) c.nick = c.nickV = 0; if (!(Math.abs(c.wank) < .2)) c.wank = c.wankV = 0; }
    v.pos.set(F.x + s * c.zf, R.y + (F.y - R.y) * c.zr / c.wb + c.dy, F.z + k * c.zf); v.heading = h; v.pitch = c.pitch + c.nick + c.dp; v.roll = c.wank + c.dr; v.controls.steer = clamp(c.steer / ((v.P?.steer ?? .6) * .7), -1.6, 1.6); v.controls.throttle = c.back ? -1 : c.a > .3 ? .5 : 0; v.controls.brake = 0; v.braking = c.brake; v.blink = c.blink === 2 ? 2 : -c.blink; v.blueOn = c.siren; v.takeable = !c.fest && c.kind !== 'bus';
    v.object3d.position.copy(v.pos); v.object3d.quaternion.setFromEuler(this.E.set(v.pitch, h, v.roll));
  },
  /** Alles, worauf Fahrer achten müssen */
  hindernisse(P) {
    const S = this.sim, O = S.obst, pool = this._pool ??= [], { player, vehicles, peds, animals, world } = this.ctx; let n = 0; O.length = 0; S.own = 0; const pv = player?.mode === 'vehicle' && !this.riding && ['car', 'truck', 'bus', 'moto', 'bike'].includes(player.vehicle?.kind) ? player.vehicle : this.riding?.art === 'max' ? this.riding.car.v : null; /* bei Rocco mitgefahren (story/max.js): Der Verkehr achtet auf seinen Wagen wie auf den des Spielers */ S.gast = pv ? this.gastLage(pv) : null; const add = (kind, x, y, z, r, vx, vz, still, ref, gast = false, weit = 0) => { const o = pool[n++] ??= {}; o.gast = gast; o.weit = weit; o.kind = kind; o.x = x; o.y = y; o.z = z; o.r = r; o.vx = vx; o.vz = vz; o.still = still; o.ref = ref; O.push(o); };
    if (player?.pos && player.mode !== 'vehicle' && !this.riding && player.mode !== 'swim' && player.mode !== 'free') { const v = player.vel, sp = Math.hypot(v.x, v.z); this._ps = sp < .4 ? (this._ps ?? 0) + .1 : 0; add('player', P.x, P.y, P.z, .35, v.x, v.z, this._ps, player); }
    for (const v of vehicles?.list ?? []) { if (!v.pos || !v.dims) continue; const c = this.byV.get(v); if (c && c.mode === 'rail') continue; const dx = v.pos.x - P.x, dz = v.pos.z - P.z; if (dx * dx + dz * dz > 48000 || v.kind === 'plane' && v.pos.y > world.height(v.pos.x, v.pos.z) + 3 || v.kind === 'heli' && v.pos.y > world.height(v.pos.x, v.pos.z) + 3) continue;
      if (v.asleep) { const k = Math.round(v.pos.x * 4) * 65536 + Math.round(v.pos.z * 4); if (v._vk !== k) { v._vk = k; const q = this.ctx.world.roads.nearest(v.pos.x, v.pos.z, 14, (e) => e.c <= 4); v._aufStr = !!q && q.dist < q.edge.w / 2 + 1.6; } if (!v._aufStr) continue; }
      const sp = Math.hypot(v.vel?.x ?? 0, v.vel?.z ?? 0); v._st = v.asleep ? 99 : sp < .35 ? (v._st ?? 0) + .1 : 0; const gast = v === pv, rad = v.kind === 'moto' || v.kind === 'bike', weit = gast ? rad ? 1 : .3 : rad ? .25 : 0; if (gast) v._st = S.gast.still > S.gast.geduld && !S.gast.wartet ? 9 : 0; /* wer im Sattel sitzt, wird nicht wie ein Falschparker umkurvt */ const { l, w } = v.dims, r = w / 2, m = Math.max(1, Math.min(5, Math.round(l / w))), s = Math.sin(v.heading), k = Math.cos(v.heading), h = (l - w) / 2; for (let i = 0; i < m; i++) { const q = m > 1 ? h * (2 * i / (m - 1) - 1) : 0; add('car', v.pos.x - s * q, v.pos.y, v.pos.z - k * q, r, v.vel?.x ?? 0, v.vel?.z ?? 0, v._st, c ?? v, gast, weit); } }
    for (const q of peds?.list ?? []) { const a = q.pos; if (!a) continue; const dx = a.x - P.x, dz = a.z - P.z; if (dx * dx + dz * dz > 16900) continue; const k = q.kante, ohne = q.zustand === 'geh' && !!k && !k.sw && k.c <= 4 && !q.via, x = ohne || q.zustand === 'quer', t = x ? Math.hypot(q.vx ?? 0, q.vz ?? 0) : 0; add('ped', a.x, a.y, a.z, .32, x ? q.vx ?? 0 : 0, x ? q.vz ?? 0 : 0, ohne && t > .3 && t < 2.6 ? 9 : 0, q); } // Straße ohne Gehweg: Wer dort am Rand läuft, wird überholt wie etwas Geparktes, statt dass sich dahinter alles im Schritttempo staut
    for (const q of this.leute.l) add('ped', q.x, q.y, q.z, .3, 0, 0, 0, q);
    for (const q of this.ctx.schanzen?.obst ?? []) add('car', q.x, q.y, q.z, q.r, 0, 0, 99, q); // selbst gebaute Schanzen: wie etwas Geparktes umfahren (story/schanzen.js)
    for (const q of animals?.list ?? []) { const a = q.pos ?? q.object3d?.position; if (!a) continue; const dx = a.x - P.x, dz = a.z - P.z; if (dx * dx + dz * dz > 6400 || a.y - world.height(a.x, a.z) > 1.2) continue; add('animal', a.x, a.y, a.z, .4, 0, 0, 0, q); }
  },
  /** Der Spieler als Verkehrsteilnehmer: welche Kreuzungen er als Nächstes erreicht (für die Vorfahrt der anderen) und ob er mit Grund steht (Rot, Schranke, Schlange). -> Sim.gast */
  gastLage(v) {
    const N = this.net, g = this._gast ??= { an: new Map(), still: 0 }, u = Math.hypot(v.vel.x, v.vel.z), h = u > 2 ? Math.atan2(-v.vel.x, -v.vel.z) : v.heading, x = v.pos.x, z = v.pos.z; g.an.clear(); g.x = x; g.z = z; g.u = u; g.fx = -Math.sin(h); g.fz = -Math.cos(h); g.w = v.dims.w; g.wartet = false; g.geduld = 3.5;
    const q = N.nearest(x, z, 9, h); if (q) { let L = null, p = null; for (let k = 0; k < N.count(q.d); k++) { const M = N.lane(q.d, k), o = N.project(M, x, z); if (!p || o.dist < p.dist) { L = M; p = o; } }
      if (p.dist < Math.max(4, L.edge.w * .8) && Math.abs(wrap(N.angle(L, p.s) - h)) < .9) { let D = L.len - p.s - v.dims.l / 2, ab = p.s + v.dims.l / 2;
        for (let i = 0; i < 8 && D < 100; i++) { for (const t of L.gates) if (t.g.closed && t.s - ab > -1 && t.s - ab < 45) g.wartet = true; const n = N.to(L.d), B = N.next(L.d).map((b) => N.turn(L, N.lane(b, Math.min(L.k, N.count(b) - 1)))); if (!B.length) break; const s = this.sim.env.signal?.(n, L.d) ?? null, rot = s === 'r' || s === 'y' && D > u * u / 8; if (!B[0].free) { g.an.set(n, { d: L.d, D, B, rot }); if (D < 8) g.geduld = s === null ? 7 : 4.5; /* Grün und niemand fährt: da wartet man nicht lange */ } if (rot) { if (D < 45) g.wartet = true; break; }
          let b = B[0]; for (const t of B) if (Math.abs(t.angle) < Math.abs(b.angle)) b = t; ab -= L.len + b.len; D += b.len + b.b.len; L = b.b; } } }
    if (u < 1 && !g.wartet) for (const c of this.cars) { if (c.off || c.u > 1 || !c.why || c.why === 'hindernis') continue; const dx = c.R.x - x, dz = c.R.z - z, f = dx * g.fx + dz * g.fz; if (f > 0 && f < 14 && Math.abs(dx * g.fz - dz * g.fx) < 1.8) { g.wartet = true; break; } }
    if (u > .9) g.still = 0; else if (!g.wartet) g.still += .1; /* Rot hält die Uhr nur an: Wer bei Grün stehen bleibt, wird in der nächsten Phase gleich überholt */ return g;
  },
  /** freie Physik: Fahrer lenkt selbst und findet auf seine Spur zurück */
  lenken(c, dt) {
    const v = c.v, k = v.controls, S = this.sim; if (v.removed) return this.remove(c); S.sync(c, v.pos.x, v.pos.z, v.heading, v.speed); c.F.y = c.R.y = v.pos.y; c.physT += dt; v.takeable = c.kind !== 'bus' && (!c.fest || Math.abs(v.speed) < 5); v.blueOn = c.siren; /* nur das Licht, den Ton macht traffic-police.js */ v.blink = c.warn || c.stun > 0 ? 2 : -c.blink; const tu = (t, b, s) => { k.throttle = t; k.brake = b; k.steer += (s - k.steer) * Math.min(1, dt * 9); k.handbrake = 0; };
    if (c.stun > 0) { c.stun -= dt; tu(0, .7, 0); return; } if (v.health <= 0 || v.sinking > 0 || v.righting) { c.tot = v.righting ? 0 : (c.tot ?? 0) + dt; c.warn = !v.righting; tu(0, 1, 0); return; } if (c.jagd) return this.police.jagen(c, dt, tu); if (c.off2 > 9 && (c._nw = (c._nw ?? 0) - dt) < 0) { c._nw = 1; this.neuerWeg(c); }
    if ((c.next -= dt) <= 0) { c.next = .1; c.limit0 ??= c.limit; c.limit = c.off2 > 1.3 || Math.abs(c.herr) > .5 ? 5.5 : c.limit0; S.think(c, .1); } this.spurlenken(c, dt, tu);
    if (c.off2 < .8 && Math.abs(c.herr) < .22 && c.physT > 1.2 && v.speed > -.2 && Math.abs(v.roll) < .16 && v.wheelsOnGround >= Math.min(3, v.wheels.length)) this.anheften(c);
  },
  spurlenken(c, dt, tu) {
    const v = c.v, S = this.sim, h = c.heading, La = clamp(3.4 + Math.abs(c.u) * .45, 3.6, 14); let j = c.i, s = c.s + La; while (s > c.path[j].len && j + 1 < c.path.length) s -= c.path[j++].len; const o = this.net.at(c.path[j], s, this._ld ??= {}), dx = o.x - c.R.x, dz = o.z - c.R.z, lr = dx * Math.cos(h) - dz * Math.sin(h), lf = -dx * Math.sin(h) - dz * Math.cos(h), st = lf < 0 ? Math.sign(lr || 1) : clamp(Math.atan2(2 * c.wb * lr, dx * dx + dz * dz) / Math.min(v.P?.steer ?? .6, .6) * 1.15, -1, 1);
    if (c.rev > 0 && (c.knapp > S.now || c.blocker?.gast && c.blockT > 3)) { if (S._back(c)) c.revT = 1.5; c.rev = -4; } else if (c.rev < 0 && (c.rev += dt) >= 0) c.rev = undefined; /* Nase an Nase mit dem Moped (traffic-sim.js, scan) */ if (c.revT > 0) { c.revT -= dt; c.okD = (c.okD ?? -9) + Math.max(0, -v.speed) * dt; tu(-.7, 0, -Math.sign(st || 1)); return; } const a = c.a; tu(a > 0 ? clamp(a / 3 + .1, 0, 1) : 0, a < -.3 ? clamp(-a / 8, .05, 1) : c.u < .3 && a <= 0 ? 1 : 0, st); if (a > .3 && Math.abs(v.speed) < .4 || lf < 0 && Math.abs(c.herr) > 2.2 && Math.abs(v.speed) < 1.5) c.stuckT += dt; else c.stuckT = Math.max(0, c.stuckT - dt * .5); if (c.stuckT > 1.3) { c.stuckT = 0; c.revT = 1.1 + Math.random() * .8; c.tries++; } void S;
  },
  neuerWeg(c) { const v = c.v, q = this.net.nearest(v.pos.x, v.pos.z, 70, v.heading); if (!q) { c.tot = (c.tot ?? 0) + 1; return; } const L = this.net.lane(q.d, 0); this.sim.lift(c); c.path = [L]; c.i = c.tail = 0; c.plan.length = 0; const r = c.route; if (r && !r.list.includes(q.d)) { const w = this.net.route(q.d, r.list[Math.min(r.i, r.list.length - 1)]); c.route = w ? { list: w, i: 0, dann: r } : r; } this.sim.sync(c, v.pos.x, v.pos.z, v.heading, v.speed); },
  /** wieder auf die Schiene, ohne Sprung */
  anheften(c) { const v = c.v, y = v.pos.y, p = v.pitch, r = v.roll; c.limit = c.limit0 ?? 0; c.limit0 = undefined; c.tries = 0; c.tot = 0; c.warn = false; this.sim.attach(c); this.sim.pose(c, 0); v.kinematic = true; this.stumm(v); c.dy = c.dp = c.dr = c.nick = c.wank = c.nickV = c.wankV = 0; this.lage(c, 0); c.dy = clamp(y - v.pos.y, -.6, .6); c.dp = clamp(p - v.pitch, -.2, .2); c.dr = clamp(r, -.2, .2); this.lage(c, 0); },
  /** Auf der Schiene kümmert sich vehicles.js nicht mehr um Quietschen, Hupe und Sirene: Schleifen beenden, sonst bleiben sie an der Stelle in der Luft hängen */
  stumm(v) { for (const k of ['_sq', '_hn', '_sr']) if (v[k]) { v[k].stop?.(); v[k] = null; } },
  /** auf freie Physik umschalten */
  loesen(c, stun = 0) { if (c.mode === 'phys') return; this.sim.detach(c); c.v.kinematic = false; c.v.controls.steer = 0; c.stun = stun; c.physT = 0; c.stuckT = c.revT = 0; c.tries = 0; c.next = 0; },

  // --- Zusammenstöße ---
  gestossen(v) { const c = this.byV.get(v); if (!c) return; this.loesen(c, .8 + Math.random() * 1.3); },
  gekracht({ v, force, other }) {
    const c = this.byV.get(v) ?? this.byV.get(other), pv = this.ctx.player?.vehicle, mit = pv && (v === pv || other === pv) && !this.riding; if (!c || force < 1.2) return; if (mit && c.v === pv) return; this.ctx.bus.emit('traffic:crash', { car: c, force, player: !!mit }); if (c.mode === 'phys' && force > 2) { c.stun = Math.max(c.stun, (.6 + force * .12) * (c.fe ? .4 : 1)); if (!c.jagd) c.panic = 9; }
    if (mit && (this._ct ?? 0) < this.ctx.time.now) { this._ct = this.ctx.time.now + 2.4; if (c.kind !== 'polizei' && c.kind !== 'bus') this.rede(c, aus(force > 3 ? T.GERAMMT : T.LEICHT), 3.2); setTimeout(() => { if (!c.off) this.ton(c, .7); }, 350); }
  },
  /** Fahrer sagt etwas (Blase über dem Wagen) */
  rede(c, text, sek = 3) { const p = this.ctx.camera.position; if (Math.hypot(p.x - c.F.x, p.z - c.F.z) > 55) return; try { const b = c.blase && this.blasen.includes(c.blase) ? c.blase : (c.blase = { b: Bubble.get(), c, o: new THREE.Group() }); b.b.set(text, sek); b.b.sprite.position.set(0, 0, 0); if (!this.blasen.includes(b)) { b.o.add(b.b.sprite); b.o.position.set(c.v.pos.x, c.v.pos.y + c.v.dims.h + .25, c.v.pos.z); this.ctx.scene.add(b.o); this.blasen.push(b); } } catch (e) { if (!this._bw) console.warn('[verkehr] Blase', e); this._bw = true; } },
  ton(c, vol = .6) { const p = this.ctx.player?.pos ?? this.ctx.camera.position; if (Math.hypot(p.x - c.F.x, p.z - c.F.z) < 140) this.ctx.audio.play('horn', { pos: { x: c.F.x, y: c.F.y + 1, z: c.F.z }, vol, rate: c.v.def?.hornRate ?? 1 }); this.ctx.bus.emit('vehicle:horn', { v: c.v, x: c.F.x, z: c.F.z, npc: true }); },
  hupe(c, warum) { const n = this.ctx.time.now; if (c.siren || warum !== 'player' && n < (this._ht ?? 0)) return; this._ht = n + 9 + Math.random() * 8; this.ton(c, .55); const b = c.blocker, pv = this.ctx.player?.vehicle; if (warum === 'player') this.rede(c, aus(T.IM_WEG)); else if (b?.gast) this.rede(c, aus(T.STEHT_DA)); else if (b && b.ref && (b.ref === pv || b.ref.warVerkehr || b.ref.mine)) this.rede(c, aus(T.PARKT_DOOF)); },

  // --- Spieler nimmt ein Auto ---
  /** Tempo ohne Zittern: Auf der Schiene misst v.speed den Weg je Bild und springt, wenn die Bildzeit springt */
  tempo(v) { const c = this.byV.get(v); return c && c.mode === 'rail' ? c.u : Math.abs(v.speed ?? 0); },
  bremsweg(u) { return u * u / 2 / BREMS + u * .08; },
  /** Der Spieler hält einen Wagen an: Vollbremsung, ein Wort durchs Fenster, dann einige Sekunden Stillstand. Danach fährt er weiter, wenn niemand einsteigt */
  anhalten(v, sek = 6.5) {
    const c = this.byV.get(v); if (!c || c.off || !v.takeable) return false; const neu = !(c.anhalt > 0), u = this.tempo(v); c.anhalt = sek; if (c.mode === 'phys') c.stun = Math.max(c.stun, sek); else { c.rev = undefined; c.back = 0; if (c.u > .5) c.a = -BREMS * .7; c.next = 0; }
    if (neu) { if (u > 4) this.ctx.audio.play('skid', { pos: v.pos, vol: Math.min(.5, u * .05), rate: 1.05 }); if (u > 2 && Math.random() < .6) this.ton(c, .5); this.rede(c, aus(T.ANGEHALTEN), 2); } return true;
  },
  weiterfahren(v) { const c = this.byV.get(v); if (!c || !(c.anhalt > 0)) return; c.anhalt = 0; if (c.mode === 'phys') c.stun = Math.min(c.stun, .3); },
  uebernommen(v) {
    const c = this.byV.get(v); if (!c || this.riding?.car === c) return; const { world } = this.ctx, h = v.heading, s = Math.sin(h), k = Math.cos(h), u = c.mode === 'rail' ? c.u : v.speed, draussen = v.showDriver === false; /* Bolle steht schon neben dem Wagen */ v.showDriver = undefined; this.sim.remove(c); this.cars.splice(this.cars.indexOf(c), 1); this.byV.delete(v); c.off = true; this.police.verloren(c); this.taxi.verloren(c); v.kinematic = false; v.temp = false; v.takeable = undefined; v.siren = v.blueOn = false; v.blink = undefined; v.braking = false; Object.assign(v.controls, { throttle: 0, brake: 0, steer: 0 }); v.vel.set(-s * u, 0, -k * u); this.waisen = this.waisen.filter((w) => w !== v);
    const links = -(v.dims.w / 2 + 1.1), x = v.pos.x + k * links, z = v.pos.z - s * links, frei = !world.collideCircle(x, z, .3, v.pos.y).hit, X = frei ? x : v.pos.x + k * -links, Z = frei ? z : v.pos.z - s * -links, ol = 1, q = { x: v.pos.x + k * (v.dims.w / 2 + 4.5) + s * 5 * ol, z: v.pos.z - s * (v.dims.w / 2 + 4.5) + k * 5 * ol }, art = c.kind; if (['motorrad', 'moped'].includes(art)) return;
    if (!draussen) this.leute.add({ x: X, z: Z, y: v.pos.y, h: h + Math.PI / 2, outfit: { polizei: 'polizei', feuerwehr: 'feuerwehr', muellwagen: 'warnweste', kehrmaschine: 'warnweste', lkw: 'arbeiter', traktor: 'bauer', krankenwagen: 'warnweste' }[art] ?? (Math.random() < .2 ? 'anzug' : Math.random() < .2 ? 'opa' : 'alltag'), text: aus(T.AUSGESTIEGEN_ART[art] && Math.random() < .75 ? T.AUSGESTIEGEN_ART[art] : T.AUSGESTIEGEN), warten: 2.6, weg: 12, weicht: true, ziel: { x: q.x + s * 14, z: q.z + k * 14 } }); this.ctx.bus.emit('traffic:taken', { vehicle: v, car: c }); if (art === 'polizei') this.police.geklaut();
  },
  /** verlassene Verkehrsautos: höchstens drei bleiben stehen, der Rest verschwindet ungesehen */
  aufraeumen() { const p = this.ctx.player; this.waisen = this.waisen.filter((v) => { if (v.removed || v === p.vehicle || v === this.ctx.vehicles.own) return false; const d = Math.hypot(v.pos.x - p.pos.x, v.pos.z - p.pos.z), alt = this.waisen.length > 3 && v === this.waisen[0]; if ((d > 330 || alt && d > 60) && this.verdeckt(v.pos.x, v.pos.y + 1, v.pos.z, 50)) { this.ctx.vehicles.remove(v); return false; } return true; }); },

  // --- Mitfahren (Bus, Taxi) ---
  /** platz: [x, y, z] im Fahrzeug, rechts sitzt man auf der Gehwegseite */
  einsteigen(c, platz, art) { const { player } = this.ctx, v = c.v; this.riding = { car: c, art, platz: new THREE.Vector3(...platz) }; v.exitable = false; c.fest = true; player.enter?.(v); v.driver = 'npc'; v.kinematic = c.mode === 'rail'; const f = player.person; f?.play?.('sit', { seat: .45 }); player.setVisible?.(true); this.ctx.vehicles.wheelMesh?.removeFromParent?.(); },
  /** Figur auf den Fahrgastplatz statt auf den Fahrersitz */
  sitzen() { const r = this.riding, o = this.ctx.player.object3d, v = r?.car.v; if (!v || !o) return; o.position.copy(r.platz).applyQuaternion(v.object3d.quaternion).add(v.object3d.position); o.quaternion.copy(v.object3d.quaternion); },
  mitfahren() { const r = this.riding, { player } = this.ctx; if (player.vehicle !== r.car.v || r.car.off) { this.fahrtEnde(true); return; } this.sitzen(); },
  /** aussteigen zur Gehwegseite */
  aussteigen() { const r = this.riding; if (!r) return; const v = r.car.v, { player } = this.ctx, alt = v.seat; v.exitable = undefined; const z = r.art === 'bus' ? -v.dims.l * .1 : 0; v.seat = new THREE.Vector3(.5, alt.y, z); this.riding = null; r.car.fest = r.fest0 ?? r.art === 'bus'; if (player.vehicle === v) player.exit?.(true); v.seat = alt; v.driver = 'npc'; player.person?.play?.('idle'); this.bus.ausgestiegen(r); this.taxi.ausgestiegen(r); },
  fahrtEnde(weg) { const r = this.riding; if (!r) return; this.riding = null; r.car.v.exitable = undefined; r.car.fest = r.art === 'bus'; if (!r.car.v.removed) r.car.v.driver = 'npc'; this.bus.ausgestiegen(r); this.taxi.ausgestiegen(r, weg); },
};
export { wrap, clamp, KINDS };
