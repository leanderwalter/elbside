// Fuhrpark: alle Fahrzeuge der Welt. Typen anmelden, hinstellen, fahren, zusammenstoßen, zeichnen, Geräusche, geparkte Autos, eigenes Auto.
//
// vehicles.register(type, def)   def siehe physics.js; def.create(ctx, {type, x, z, heading, ...opts}) -> Fahrzeug für eigene Klassen (sonst WheelVehicle, wenn def.wheels, sonst Vehicle)
// vehicles.spawn(type, x, z, heading, {temp, driver, color, y, parked}) -> v     temp: räumt der Rufer weg, wird nie schlafen gelegt oder ausgeblendet
// vehicles.remove(v), nearest(x, z, r, filter?) (Abstand zur Karosserie, freie zuerst), within(x, z, r) -> [v]
// vehicles.naechstesAuto(x, z, r = 250) -> {v, d} | null     nächstes Auto, das man nehmen darf (parkend vor fahrend); nehmbar(v) -> bool
// vehicles.model(type, {color, far}) -> Object3D ohne Fahrverhalten (Autozug, Schaufenster, Kulisse)
// vehicles.fx                    Partikel, Spuren, Scheinwerferflecken (effects.js)
// vehicles.own                   eigenes Auto; ownCar({type, color, x, z, heading}) setzt es (Laden, Geschichte)
// v.driveTo(points, {speed, loop, onDone}), v.kinematic (Lage von außen + v.snap()), v.place(x, z, h, y?), v.repair(), v.siren, v.lightMode 'auto'|'on'|'off', v.blink -1|0|1|2
// Ereignisse: vehicle:crash {v, force (m/s Tempoänderung), x, y, z, collider, other}, vehicle:horn {v, x, z}, vehicle:radio {v}, vehicle:siren {v, on}, vehicle:sunk {v}, vehicle:knocked {v}, vehicle:rescue {v}, vehicle:land {v, air}
// Kollisionskörper der Welt dürfen onHit(v, kraft, {x,z,nx,nz}) haben (am Körper oder in data): true = umgefahren, das Auto fährt weiter.
import * as THREE from 'three';
import { Vehicle, WheelVehicle, collidePair, bridgeRamps, H, LOOSE } from './physics.js';
import { CarRenderer, ENV, paintOf, staticModel, partMesh, vorbauen } from './car-models.js';
import { Effects } from './effects.js';
import { Parking } from './parking.js';
import { rampMesh } from './rampen-modell.js';
import { Automarke } from '../ui/automarke.js';

const files = import.meta.glob(['./*.js', '!./vehicles.js', '!./physics.js', '!./effects.js', '!./parking.js', '!./drift.js', '!./*-mod*.js']);
const FAR = 240, BLAU = 120, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, _a = new THREE.Vector3();
const DUST = { gravel: '#b9ab90', ballast: '#a59d90', grass: '#a59b72', meadow: '#a1986f', field: '#9a7f5c', forest: '#7d6b50', sand: '#dccb9e', park: '#ada386', garden: '#a59b72', pitch: '#a59b72' };

export default {
  id: 'vehicles', list: [], gaeste: [] /* Fahrzeuge der Mitspieler (net/mitspieler.js): gezeichnet, zu hören und fest für den eigenen Wagen, sonst weiß niemand von ihnen */, types: {}, Vehicle, WheelVehicle, own: null,
  async vorab(ctx) { await ctx.nach('world'); for (const f of Object.values(files)) f().catch(() => {}); }, // Quelltexte früh holen, init bekommt sie aus dem Modulspeicher
  async init(ctx) {
    this.ctx = ctx; this.acc = 0; this.active = []; this.pairs = []; this.fx = new Effects(ctx); this.render = new CarRenderer(ctx); this.parking = new Parking(ctx, this); this.marke = new Automarke(ctx, this); this.engines = new Map(); this.aus = []; this.focus = new THREE.Vector3(); this.ramps = bridgeRamps(ctx.world); { const m = ctx.roads && !ctx.roads.stub ? rampMesh(ctx.world, this.ramps) : null; if (m) ctx.scene.add(m); }
    // Scheinwerfer des Spielerautos: ein echtes Licht, immer in der Szene (sonst würden alle Materialien neu gebaut)
    const s = this.spot = new THREE.SpotLight('#fff0d2', 0, 75, .52, .65, 1.1); s.target.position.set(0, 0, -1); ctx.scene.add(s, s.target);
    await Promise.all(Object.entries(files).map(async ([p, f]) => { try { const d = (await f()).default; if (typeof d === 'function') await d(ctx, this); } catch (e) { console.error('[fahrzeug]', p, e); } }));
    await vorbauen(this.types); // alle Karosserien beim Laden, sonst stockt die Fahrt beim ersten Wagen jeder Sorte
    const los = () => { this._gsprung = true; }; ctx.bus.on('player:teleport', los); ctx.bus.on('vehicle:rescue', los); ctx.bus.on('vehicle:crash', (e) => this._crash(e)); ctx.bus.on('player:enter', ({ v, vehicle }) => this._entered(v ?? vehicle)); ctx.bus.on('player:exit', ({ v, vehicle }) => this._left(v ?? vehicle));
    ctx.bus.once('ready', () => { if (!ctx.query.has('nopark')) this._ownCar(); }); ctx.bus.on('save:reset', () => { this.own && this.remove(this.own); this.own = null; this._ownCar(); });
  },
  register(type, def) { def.type = type; this.types[type] = def; def.kind ??= 'other'; def.name ??= { de: type }; return def; },
  spawn(type, x, z, heading = 0, o = {}) {
    const def = this.types[type]; if (!def) { console.warn('[fahrzeug] unbekannt:', type); return null; } const ctx = o.gast ?? this.ctx, opt = { type, x, z, heading, ...o }; let v;
    try { const mk = def.create ?? def.make; v = mk ? mk.call(def, ctx, opt) : new (def.wheels ? WheelVehicle : Vehicle)(ctx, type, def, opt); } catch (e) { console.error('[fahrzeug]', type, e); return null; } if (!v) return null;
    v.type ??= type; v.def ??= def; v.name ??= def.name; v.controls ??= {}; v.temp = !!o.temp; if (o.driver) v.driver = o.driver; v.core = v instanceof Vehicle; v.wheeled = v instanceof WheelVehicle; v.removed = v.disposed = false; v.instanced = !!def.build; if (v.instanced) { v.color ??= def.colors ? def.colors[(o.seed ?? Math.random() * 997 | 0) % def.colors.length] : null; v.plate = o.seed != null ? o.seed * .618 % 1 : Math.random(); }
    if (v.core) { v._road = this._road ??= this._roadFn(); if (!v.placed) v.place(x, z, heading, o.y); } else if (!v.placed) { v.pos?.set(x, o.y ?? ctx.world.ground(x, z).y, z); v.heading = heading; } ctx.programme?.ding(v.object3d, null, true); if (v.object3d && !v.object3d.parent) ctx.scene.add(v.object3d);
    if (def.parts) for (const p of def.parts) { const m = partMesh(p.build, true, def.schneefrei); m.position.set(...p.pos); m.userData.part = p; v.object3d.add(m); (v.partMeshes ??= []).push(m); } if (o.gast) { v.gast = true; this.gaeste.push(v); } else this.list.push(v); return v;
  },
  /** Straßenaufbau über dem Gelände (ctx.roads.height), kurz gemerkt je Viertelmeter */
  _roadFn() { const r = this.ctx.roads; return typeof r?.height === 'function' ? (x, z, g) => { const h = r.height(x, z); return h > 0 ? g + h : g; } : null; },
  remove(v) { if (!v || v.removed || v.disposed) return; const L = v.gast ? this.gaeste : this.list, i = L.indexOf(v); if (i >= 0) L.splice(i, 1); if (this.ctx.player?.vehicle === v) this.ctx.player.exit?.(true); v.disposed = true; this._silence(v); for (const m of v.partMeshes ?? []) m.geometry.dispose(); try { v.dispose?.(); } catch (e) { console.error(e); } v.removed = true; /* erst jetzt: dispose() hört bei removed sofort auf, dann bliebe der Körper als unsichtbares Hindernis stehen */ if (v.collider) { this.ctx.world.removeCollider(v.collider); v.collider = null; } v.object3d?.removeFromParent(); for (const w of v.wheels ?? []) this.fx.drop(w); if (this.own === v) this.own = null; },
  /** Abstand zur Karosserie */
  gap(v, x, z) { const s = Math.sin(v.heading), c = Math.cos(v.heading), dx = x - v.pos.x, dz = z - v.pos.z, u = Math.abs(dx * c - dz * s) - (v.dims?.w ?? 1) / 2, w = Math.abs(dx * s + dz * c) - (v.dims?.l ?? 1) / 2; return Math.hypot(Math.max(0, u), Math.max(0, w)); },
  nearest(x, z, r = 4, filter) { let b = null, m = 1e9; for (const v of this.list) { if (filter && !filter(v)) continue; if (Math.abs(v.pos.x - x) > r + 9 || Math.abs(v.pos.z - z) > r + 9) continue; const d = this.gap(v, x, z); if (d > r) continue; const s = d + (v.driver ? 100 : 0); if (s < m) { m = s; b = v; } } return b; },
  /** Darf der Spieler es nehmen? Parkende, verlassene und eigene Autos, dazu fahrende, solange sie langsam sind (schnellere hält F an, siehe player.rollt). Kein Bus und nichts, was Geschichte, Aufträge oder Spiele hingestellt haben (temp und niemand am Steuer) */
  nehmbar(v) { return (v.kind === 'car' || v.kind === 'truck') && v.enterable !== false && !v.sinking && !v.removed && v.driver !== 'player' && (v.driver ? v.driver === 'npc' && !!v.takeable && (this.ctx.traffic?.tempo?.(v) ?? 0) < 5 : !v.temp || v === this.ctx.menu?.leih); },
  /** nächstes Auto zum Mitnehmen; ein fahrendes nur, wenn es deutlich näher ist als das nächste parkende */
  naechstesAuto(x, z, r = 250) { let b = null, d = 0, m = 1e9; for (const v of this.list) { if (Math.abs(v.pos.x - x) > r || Math.abs(v.pos.z - z) > r || !this.nehmbar(v)) continue; const e = Math.hypot(v.pos.x - x, v.pos.z - z), s = e + (v.driver ? 12 : 0); if (e < r && s < m) { m = s; d = e; b = v; } } return b && { v: b, d }; },
  within(x, z, r) { return this.list.filter((v) => Math.hypot(v.pos.x - x, v.pos.z - z) < r); },
  model(type, o = {}) { const def = this.types[type]; return def?.build ? staticModel(type, def, o.color, o.far ? 1 : 0) : def?.model ? def.model(this.ctx, o) : null; },

  // --- je Bild ---
  update(dt) {
    const { ctx, list } = this, { player } = ctx, pv = player?.vehicle, F = this.focus.copy(pv?.pos ?? player?.pos ?? ctx.camera.position), act = this.active; act.length = 0; this._road ??= this._roadFn();
    if (pv && pv.driver === 'player') this._control(pv, dt);
    for (const v of [...list]) {
      if (!v.core) { if (pv === v || Math.abs(v.pos.x - F.x) + Math.abs(v.pos.z - F.z) < 520) try { v.update?.(dt); } catch (e) { if (!v._err) console.error('[fahrzeug]', v.type, e); v._err = true; } continue; }
      const d = v.dist = Math.hypot(v.pos.x - F.x, v.pos.z - F.z); if (v._road !== this._road) v._road = this._road;
      if (v.asleep) { if (v.driver || v.path || v.controls.throttle) v.wake(); else { v._sync(); if (v.asleep) continue; } }
      if (v.kinematic) { v.kin(dt); continue; } if (v.path && !v.path.done && dt) v.follow(dt, d < 150 ? this._around(v) : null, d < 90 ? this._walkers(v) : null);
      if (v !== pv && d > FAR && !v.temp && !v.weiter) { if (v.path) this._slide(v, dt); else if (!v.driver) this._abstellen(v); continue; } if (v !== pv && v.temp && d > 700) continue; v.begin(dt); act.push(v);
    }
    // Paare für diesen Rahmen, dann alle im Gleichtakt
    const P = this.pairs; P.length = 0; for (let i = 0; i < act.length; i++) { const a = act[i]; if (a.kind === 'plane' || a.kind === 'heli' && a.wheelsOnGround === 0 && a.pos.y > 30 || a.solid === false) continue; for (const b of list) { if (b === a || !b.core || b.solid === false || b.kinematic && b.dist > 300) continue; if (!b.asleep && !b.kinematic && b.id < a.id && act.includes(b)) continue; const r = a.rad + b.rad + 1.5; if (Math.abs(a.pos.x - b.pos.x) < r && Math.abs(a.pos.z - b.pos.z) < r) P.push(a, b); } }
    const nG = this.gaeste.length && dt ? this._gastPaare(pv, P) : 0, iG = P.length - nG * 2;
    this.acc = Math.min(.06, this.acc + dt); let n = 0; while (this.acc >= H) { for (const v of act) v.step(H); for (let i = iG; i < P.length; i += 2) P[i + 1].p.addScaledVector(P[i + 1].vel, H); for (let i = 0; i < P.length; i += 2) if (!P[i].removed && !P[i + 1].removed) collidePair(P[i], P[i + 1]); this.acc -= H; n++; }
    const al = this.acc / H; for (const v of act) { v.end(dt, al); if (v.wheeled && dt) this._wheels(v, dt); this._sink(v, dt); if (v.def.tick) v.def.tick(v, dt, this); }
    if (this.own && dt) this._bergen(this.own, dt); this.fx.update(dt); this.parking.update(dt, F); this.marke.update(dt); this.feuer?.update(dt); this._sounds(dt); void n;
  },
  /** Wagen der Mitspieler gegen den eigenen, und nur gegen den: So entscheidet jeder Rechner über seinen Wagen. Wer ineinander auftaucht (Start, Teleport, eingestiegen), fährt erst heraus und ist danach fest. -> Zahl der Paare */
  _gastPaare(pv, P) {
    const neu = this._gp !== pv || this._gsprung; this._gp = pv; this._gsprung = false; if (neu) for (const g of this.gaeste) g.drin = true; if (this.ctx.coup || !pv || pv.driver !== 'player' || pv.kinematic || pv.solid === false || !this.active.includes(pv) || pv.wheelsOnGround === 0 && (pv.kind === 'plane' || pv.kind === 'heli' && pv.pos.y > 30)) return 0; let n = 0;
    for (const g of this.gaeste) { if (!g.core || g.solid === false) continue; const r = pv.rad + g.rad + 4; if (Math.abs(pv.pos.x - g.pos.x) > r || Math.abs(pv.pos.z - g.pos.z) > r) { g.drin = false; continue; } if (g.drin !== false && (g.drin = collidePair(pv, g, true))) continue; P.push(pv, g); n++; } return n;
  },
  _around(v) { const l = this._near ??= []; l.length = 0; for (const o of this.list) if (o !== v && Math.abs(o.pos.x - v.pos.x) < 45 && Math.abs(o.pos.z - v.pos.z) < 45) l.push(o); return l; },
  _walkers(v) { const l = this._walk ??= []; l.length = 0; const p = this.ctx.player; if (p?.pos && p.mode !== 'vehicle') l.push(p.pos); for (const q of this.ctx.peds?.list ?? []) { const o = q.pos ?? q.object3d?.position ?? q; if (Math.abs(o.x - v.pos.x) < 30 && Math.abs(o.z - v.pos.z) < 30) l.push(o); } return l; },
  /** Außer Reichweite und niemand am Steuer: gleich fertig abstellen. Sonst bliebe es mitten in der Bewegung stehen, auch in der Luft, und führe beim Wiederkommen weiter. Flieger in der Luft rechnen weiter (v.weiter), bis sie unten sind */
  _abstellen(v) {
    if (v.weiter !== undefined || v.rail) return; this._silence(v); v.controls.throttle = 0; if (v.canSleep === false || v.sinking || v.kind !== 'boat' && v.water > .3) { v.vel.set(0, 0, 0); v.w.set(0, 0, 0); return; } // Pferd: hat seinen eigenen Kopf; Versunkene birgt _bergen
    if (v.kind !== 'boat') v.place(v.pos.x, v.pos.z, v.heading, v.groundY(v.pos.x, v.pos.z, v.pos.y, .8)); v.sleep();
  },
  /** weit weg: ohne Physik die Punktliste entlang */
  _slide(v, dt) { const P = v.path; let s = P.speed * .8 * dt; for (let k = 0; k < 20 && s > 0; k++) { if (P.i >= P.pts.length) { if (P.loop) P.i = 0; else return P.finish(); } const t = P.pts[P.i], dx = t.x - v.pos.x, dz = t.z - v.pos.z, d = Math.hypot(dx, dz); if (d <= s) { v.pos.x = t.x; v.pos.z = t.z; s -= d; P.i++; } else { v.pos.x += dx / d * s; v.pos.z += dz / d * s; v.heading = Math.atan2(-dx, -dz); s = 0; } } const h = v.heading; v.snap(); v.heading = h; v.vel.set(-Math.sin(h), 0, -Math.cos(h)).multiplyScalar(P.speed * .8); },

  // --- Spieler am Steuer ---
  _control(v, dt) {
    const { input: I, player, ui, audio, bus } = this.ctx, c = v.controls, free = !player.locked && !ui.isOpen?.() && I.enabled; if (v.input) { v.input(I, dt, free); return; } if (v.auto) return;
    if (!free) { c.throttle = c.steer = 0; c.brake = 1; c.handbrake = 0; c.horn = false; return; }
    const t = I.axis('throttle'), s = v.speed; c.steer = I.axis('x'); c.handbrake = I.down('handbrake') ? 1 : 0; c.throttle = 0; c.brake = 0;
    if (t > 0) { if (s > -1.2) c.throttle = t; else c.brake = t; } else if (t < 0) { if (s > 1.2) c.brake = -t; else c.throttle = t; } c.boost = I.down('sprint') && !!v.def.phys?.boost; c.up = (I.down('up') ? 1 : 0) - (I.down('downw') ? 1 : 0); c.yaw = (I.down('yawR') ? 1 : 0) - (I.down('yawL') ? 1 : 0); c.pitch = t; c.roll = c.steer; c.horn = I.down('horn');
    if (I.pressed('horn') && v.def.siren) { v.siren = !v.siren; bus.emit('vehicle:siren', { v, on: v.siren }); } if (I.pressed('horn')) { bus.emit('vehicle:horn', { v, x: v.pos.x, z: v.pos.z }); }
    if (I.pressed('lights') && v.kind !== 'boat') { v.lightMode = v.lit ? 'off' : 'on'; audio.play('click', { vol: .4 }); }
    if (I.pressed('radio') && ['car', 'truck', 'bus'].includes(v.kind) && v.def.radio !== false) this.ctx.bus.emit('vehicle:radio', { v }); // Sender schaltet audio.js selbst
    // Blinker von selbst beim Abbiegen
    if (Math.abs(c.steer) > .6 && Math.abs(s) < 13 && Math.abs(s) > .8) { v._bt = Math.min(1, (v._bt ?? 0) + dt * 2.6); if (v._bt >= 1) v._bl = Math.sign(c.steer); } else { v._bt = Math.max(0, (v._bt ?? 0) - dt * 1.4); if (v._bt <= 0) v._bl = 0; }
  },
  _entered(v) { if (!v) return; if (v._blau != null) { v.siren = this.ctx.time.now - v._blau < BLAU; v._blau = null; } if (v.core) v.wake(); this.last = v; this.parking.taken(v); if (v.path) v.path.stop(); this.wheelMesh ??= partMesh((k) => { const R = .185; k.set('#1b1c1e', { rough: .6 }); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, b = (i + 1) / 16 * 6.283; k.pipe([[Math.cos(a) * R, Math.sin(a) * R, 0], [Math.cos(b) * R, Math.sin(b) * R, 0]], .014, 6); } k.box(R * 1.9, .035, .02, 0, 0, .01, { b: .01 }); k.box(.03, R, .02, 0, -R / 2, .01, { b: .01 }); k.box(.09, .08, .04, 0, 0, 0, { b: .02 }); }, false); if (v.def.wheelAt) { this.wheelMesh.position.set(...v.def.wheelAt); this.wheelMesh.rotation.set(v.def.wheelAt[3] ?? -.42, 0, 0, 'XYZ'); v.object3d.add(this.wheelMesh); } else this.wheelMesh.removeFromParent(); },
  /** ausgestiegen: Das Martinshorn verklingt, das Blaulicht läuft noch zwei Minuten. Wer in der Zeit zurückkommt, hat beides wieder */
  _left(v) { this.wheelMesh?.removeFromParent(); if (!v) return; v._bl = 0; if (v.siren) { v.siren = false; v._blau = this.ctx.time.now; if (v._sr) { this.aus.push([v._sr, 2]); v._sr = null; } this.ctx.bus.emit('vehicle:siren', { v, on: false }); } if (v.core) Object.assign(v.controls, { throttle: 0, steer: 0, brake: 0, handbrake: 1, horn: false }); if (v === this.own) { v._save = 1.5; } },

  // --- Reifen, Rauch, Staub, Spuren, Aufprall ---
  _wheels(v, dt) {
    const fx = this.fx, near = v.dist < 110, sp = Math.abs(v.speed); let sq = 0; for (const w of v.wheels) {
      w.spin = (w.spin + w.omega * dt) % 6.28319; if (!near) continue; const loose = LOOSE[w.surf] ?? 0, y = w.gy ?? v.pos.y, s = w.on ? w.slip : 0; if (s > .15 || w.lock && sp > 1) { sq = Math.max(sq, loose ? 0 : s); fx.skid(w, w.px, y, w.pz, clamp(s * 1.2, .25, 1), w.w * .95, loose > 0); } else fx.skid(w, 0, 0, 0, 0);
      if (w.on && !loose && s > .38 && Math.random() < dt * 38 * s) fx.smoke(w.px, y + .12, w.pz, v.vel.x, v.vel.z, .45 + s * .55); if (w.on && loose && sp + s * 9 > 4.5 && Math.random() < dt * Math.min(30, sp * 1.1 + s * 28) * Math.min(1, loose) * (w.front ? .4 : 1)) fx.dust(w.px, y + .1, w.pz, v.vel.x, v.vel.z, clamp(.35 + sp * .022 + s * .3, .3, 1.2), this.ctx.edition?.winter ? '#e6edf8' : DUST[w.surf]);
      if (w.on && !loose && v.wx < .85 && sp > 7 && Math.random() < dt * sp * .8 && this.ctx.sky.weather !== 'snow') fx.puff({ x: w.px, y: y + .1, z: w.pz, vx: v.vel.x * .35, vy: 1.4, vz: v.vel.z * .35, life: .6, s0: .2, s1: 1.4, color: '#cfd8dc', a: .16, drag: 2.5, g: 3 });
    } v.squeal = lerp(v.squeal ?? 0, sq, Math.min(1, dt * 14)); if (!near) return;
    if (v.mk && (v.mk.dir || v.mk.turbo > 0)) { const s = Math.sin(v.heading), c = Math.cos(v.heading), l = v.dims.l / 2, R = this._rad ??= [[0, 0, 0], [0, 0, 0]]; let i = 0; for (const w of v.wheels) if (!w.front && i < 2) { const r = R[i++]; r[0] = w.px; r[1] = w.gy ?? v.pos.y; r[2] = w.pz; } const H = this._heck ??= [0, 0, 0]; H[0] = v.pos.x + s * l; H[1] = v.pos.y + .35; H[2] = v.pos.z + c * l; v.mk.bild(dt, R, H); }
    if (v.scrape > .3 && v.scrapeAt && v.scrapeAt.v > 2.5 && Math.random() < dt * 40) { const q = v.scrapeAt; fx.sparks(q.x, q.y + .05, q.z, 0, 0, 3, Math.min(6, q.v * .5)); }
    if (v.health < 55 && v.kind !== 'bike' && Math.random() < dt * (v.health < 25 ? 16 : 7)) { const p = v.local(0, v.def.hood?.[0] ?? .85, v.def.hood?.[1] ?? -v.dims.l * .36, _a); fx.smoke(p.x, p.y, p.z, v.vel.x, v.vel.z, v.health < 25 ? 1 : .6, v.health < 25 ? '#4a4a4c' : '#d3d3d0'); }
    if (v.def.fumes && v.driver && Math.random() < dt * v.def.fumes * (.35 + Math.abs(v.controls.throttle) * 1.6)) { const e = v.def.exhaust ?? [.4, .25, v.dims.l / 2], p = v.local(e[0], e[1], e[2], _a); fx.smoke(p.x, p.y, p.z, v.vel.x, v.vel.z, e[3] ?? .42, v.def.fumeColor ?? '#b7bdc6'); }
    if (v.water > .06 && sp > 1.5 && Math.random() < dt * sp * 3) { const w = v.wheels[Math.random() * v.wheels.length | 0]; fx.splash(w.px, v.level, w.pz, clamp(sp * .05, .1, .8)); } if (v.water > .4 && v._splashed == null && v.vel.lengthSq() > 6) { v._splashed = 1; fx.splash(v.pos.x, v.level, v.pos.z, 2.4); this.ctx.audio.play('splash', { pos: v.pos, vol: 1 }); } else if (v.water < .1) v._splashed = null;
  },
  _crash({ v, force, x, y, z, collider, other }) {
    const d = v.camDist ?? v.dist ?? 0; if (d > 160) return; const { audio, cam, player } = this.ctx, mine = player?.vehicle === v || player?.vehicle && player.vehicle === other, k = clamp(force / 9, .08, 1), wood = collider && /tree|baum|wood|fence|zaun/.test(collider.kind ?? ''); if (v.core === false) return;
    if (this.ctx.time.now - (this._cr ?? -1) > .07) { this._cr = this.ctx.time.now; audio.play(force > 4.5 ? 'crash' : wood ? 'wood' : force > 2 ? 'metal' : 'thud', { pos: { x, y, z }, vol: .25 + .75 * k, rate: 1.1 - k * .25 + Math.random() * .1 }); if (force > 6) audio.play('glass', { pos: { x, y, z }, vol: .5 * k }); }
    if (mine) { cam?.shake?.(clamp(force * .075, .08, .9)); const g = this.ctx.input.gamepad; g?.vibrationActuator?.playEffect?.('dual-rumble', { duration: 180, strongMagnitude: k, weakMagnitude: k * .6 })?.catch?.(() => {}); } const nx = v.pos.x - x, nz = v.pos.z - z, l = Math.hypot(nx, nz) || 1; if (force > 1.8 && !wood) this.fx.sparks(x, y + .1, z, nx / l, nz / l, 4 + force * 2 | 0, 2.5 + force * .5); if (force > 3) { this.fx.debris(x, y, z, 3 + force | 0, wood ? '#6b4d33' : undefined, 2 + force * .3); this.fx.dust(x, y, z, 0, 0, .8, '#c9c4ba'); }
  },
  /** Wasser: treiben, blubbern, sinken; der Spieler schwimmt raus */
  _sink(v, dt) {
    if (!v.sinking || v.kind === 'boat' || !dt) return; const t = v.sinking, fx = this.fx, L = v.level ?? v.pos.y; if (v.water > .4 && Math.random() < dt * (t > 2 ? 26 : 9)) fx.bubbles(v.pos.x, L + .03, v.pos.z, v.dims.l * .42); if (v.water > .4 && (v._bub = (v._bub ?? 0) - dt) < 0) { v._bub = .7 + Math.random(); this.ctx.audio.play('bubble', { pos: v.pos, vol: .6 }); }
    const { player, ui } = this.ctx, under = v.water > v.dims.h * .82; if (player?.vehicle === v && (t > 5.5 || under)) { const p = v.pos; player.exit?.(true); if (player.mode !== 'swim' && player.pos && player.pos.y < L - .4 && !player.vehicle) player.pos.y = L - .2; fx.splash(p.x, L, p.z, 1.2); ui.toast({ de: ['Das war kein Amphibienfahrzeug.', 'Tief durchatmen. Schwimmen!', 'Die Elbe hat jetzt ein Auto mehr.'][v.id % 3] }); }
    if (t > 7 && player?.vehicle !== v && !v._sunk) { v._sunk = true; this.ctx.bus.emit('vehicle:sunk', { v }); } if (v._sunk && t > 16 && !v.temp && v !== this.own && (v.dist > 12 || t > 26)) this.remove(v);
  },
  /** eigenes Auto liegt im Wasser: nach einer Weile steht es am nächsten freien Straßenrand, egal wie weit der Spieler inzwischen weg ist */
  _bergen(v, dt) {
    if (!(v._sunk || v.water > v.dims.h * .42 && v.dist > FAR) || this.ctx.player?.vehicle === v) { v._bz = 0; return; } if ((v._bz = (v._bz ?? 0) + dt) < (v.dist > 12 ? 9 : 19)) return; v._bz = 0;
    const { player: { pos: p }, world: w, ui } = this.ctx; let r = null; for (const R of [120, 400, 1200]) if ((r = this.parking.spotNear(p.x, p.z, R))) break; r ??= w.roads.nearest(p.x, p.z, 4000, (e) => e.c >= 2 && e.c <= 4 && !e.br && !e.tu); if (!r) return;
    v._sunk = false; v._splashed = null; v.repair(); v.place(r.x, r.z, r.heading); this._remember(v); const n = Math.hypot(r.x - p.x, r.z - p.z) > 60 ? w.roads.streetName(r.x, r.z) : '';
    ui.toast({ de: `Dein Auto wurde aus dem Wasser geborgen${n ? ` und steht jetzt hier: ${n}` : ''}. Es riecht nach Elbe.` });
  },

  // --- Klang: Spielerauto und die drei nächsten fahrenden ---
  _sounds(dt) {
    const { audio, player } = this.ctx, C = this.ctx.camera.position, pv = player?.vehicle; if ((this._st = (this._st ?? 0) - dt) <= 0) { this._st = .3; const l = (this.gaeste.length ? this.list.concat(this.gaeste) : this.list).filter((v) => v.core && v.def.sound && v.driver && !v.asleep && (v === pv || !v.motor)).map((v) => [v === pv ? -1 : Math.hypot(v.pos.x - C.x, v.pos.z - C.z), v]).filter((q) => q[0] < (q[1].dims.l > 12 && q[1].kind === 'boat' ? 240 : 70)).sort((a, b) => a[0] - b[0]).slice(0, 4).map((q) => q[1]); for (const v of this.engines.keys()) if (!l.includes(v)) this._silence(v); for (const v of l) if (!this.engines.has(v)) this.engines.set(v, audio.engine?.(v.def.sound) ?? {}); }
    for (let i = this.aus.length; i--;) { const a = this.aus[i]; if ((a[1] -= dt) > 0) a[0].setVolume?.(.35 * a[1]); else { a[0].stop?.(); this.aus.splice(i, 1); } }
    for (const [v, e] of this.engines) { e.setRpm?.(clamp(v.rpm, 0, 1)); e.setLoad?.(clamp(Math.abs(v.load ?? 0), 0, 1)); e.setPos?.(v.pos); e.setVolume?.(v === pv ? .8 : .6); }
    for (const v of this.active) { if (v.dist > 80 && !v._sq && !v._hn && !v._sr) continue; const q = clamp(((v.squeal ?? 0) - .22) * 1.5, 0, 1); if (q > .02 && !v._sq && v.dist < 70) v._sq = audio.play('skid', { pos: v.pos, vol: 0, loop: true }); if (v._sq) { v._sq.setVolume?.(q * .5); v._sq.setRate?.(.85 + Math.min(.4, Math.abs(v.speed) * .012)); v._sq.setPos?.(v.pos); if (q <= .01 && (v._sqt = (v._sqt ?? 0) + dt) > .4) { v._sq.stop?.(); v._sq = null; } else if (q > .01) v._sqt = 0; }
      const h = v.controls.horn && !v.def.siren && !v.motor && !v.eigeneHupe; if (h && !v._hn) v._hn = audio.play(v.def.horn ?? 'horn', { pos: v.pos, vol: .8, loop: true, rate: v.def.hornRate ?? 1 }); else if (!h && v._hn) { v._hn.stop?.(); v._hn = null; } v._hn?.setPos?.(v.pos); if (v.siren && !v._sr) v._sr = audio.play('siren', { pos: v.pos, vol: .7, loop: true }); else if (!v.siren && v._sr) { v._sr.stop?.(); v._sr = null; } v._sr?.setPos?.(v.pos); if (v.shifted) { v.shifted = false; } }
  },
  _silence(v) { this.engines.get(v)?.stop?.(); this.engines.delete(v); for (const k of ['_sq', '_hn', '_sr']) { v[k]?.stop?.(); v[k] = null; } },

  // --- eigenes Auto ---
  /** setzt oder ersetzt das eigene Auto; ohne Ort: am nächsten freien Straßenrand */
  ownCar(o = {}) { const g = { type: 'trabant', color: '#9fc0ae', ...this.ctx.save.get('garage.auto', {}), ...o }; if (this.own) this.remove(this.own); this.own = null; if (o.x == null) { const p = this.ctx.player.pos, r = this.parking.spotNear(p.x, p.z, 140) ?? { x: p.x + 4, z: p.z, heading: 0 }; Object.assign(g, { x: r.x, z: r.z, heading: r.heading, y: undefined }); } this.own = this.spawn(g.type, g.x, g.z, g.heading, { color: g.color, y: g.y, seed: 3 }); if (this.own) { this.own.mine = true; this._remember(this.own); } return this.own; },
  _ownCar() { const { save, world } = this.ctx, g = save.get('garage.auto'); if (g?.x != null && world.waterLevel(g.x, g.z) == null) this.ownCar(g); else { const r = this.parking.spotNear(-95, 121, 160) ?? { x: -95, z: 121, heading: 0 }; this.ownCar({ x: r.x, z: r.z, heading: r.heading }); } },
  _remember(v) { const g = { type: v.type, color: v.color, x: +v.pos.x.toFixed(2), y: +(v.pos.y + .1).toFixed(2), z: +v.pos.z.toFixed(2), heading: +v.heading.toFixed(3) }; this.ctx.save.set('garage.auto', g); this.zeigEigenes(); },
  /** Marke „Dein Auto“ */
  zeigEigenes() { const v = this.own; if (!v) return; this.ctx.ui.marker?.('auto', this.ctx.player?.vehicle === v ? null : { x: v.pos.x, y: v.pos.y + 1.8, z: v.pos.z, label: { de: 'Dein Auto' }, icon: 'auto', color: '#9fc0ae', minor: true, own: true }); },

  // --- Zeichnen: nach allen Bewegungen ---
  late(dt) {
    const { ctx, render: R, fx } = this, { sky, player } = ctx, night = sky?.night ?? 0, rain = /rain|storm|fog/.test(sky?.weather ?? ''), dark = Math.max(night, rain ? .45 : 0), T = ctx.time.now, C = ctx.camera.position, bl = T * 1.5 % 1 < .5 ? 1 : 0, blue = Math.max(0, Math.sin(T * 17)) > .4 ? 1 : 0;
    { const k = 1 - night; ENV.uSky.value.set(rain ? '#9aa4aa' : '#7faad0').multiplyScalar(.05 + .95 * k); ENV.uHor.value.set(rain ? '#b9bfc0' : '#e6e6dc').multiplyScalar(.07 + .93 * k); ENV.uGnd.value.set('#6b6a5c').multiplyScalar(.04 + .7 * k); }
    R.begin(); fx.begin(); const pv = player?.vehicle; let lit = false;
    const nE = this.list.length, G0 = this.gaeste; for (let iv = 0; iv < nE + G0.length; iv++) { const v = iv < nE ? this.list[iv] : G0[iv - nE];
      if (!v.instanced) { v.camDist = Math.hypot(v.pos.x - C.x, v.pos.y - C.y, v.pos.z - C.z); if (v.core && v.dims && v.object3d.visible && v.kind !== 'boat' && v.camDist < 60 && v.wheelsOnGround) fx.shadow(v, .4 * (1 - night * .6)); continue; }
      const c = v.controls, on = !!v.driver, L = v._L ??= { paint: null, a: [0, 0, 0, 0], b: [0, 0, 0, 0] }; if (L.c !== v.color) { L.c = v.color; L.paint = paintOf(v.color); } v.lit = v.lightMode === 'on' || v.lightMode !== 'off' && on && dark > .28; const hz = v.lit ? 1 : 0, brk = on && (c.brake > .05 || c.handbrake && Math.abs(v.speed) > .5 || v.kinematic && v.braking) ? 1 : 0, b = v.blink ?? v._bl ?? 0, le = (b < 0 || b === 2) ? bl : 0, ri = b > 0 ? bl : 0, rev = on && v.speed < -.3 && c.throttle < 0 ? 1 : 0;
      L.a[0] = v.lit ? 3.2 : on ? .35 : 0; L.a[1] = brk ? 2.6 : v.lit ? .8 : 0; L.a[2] = le * 2.6; L.a[3] = ri * 2.6; L.b[0] = rev * 2; const ba = v.siren || v.blueOn || v._blau != null && T - v._blau < BLAU; L.b[1] = ba ? (blue ? 4 : .2) : 0; L.b[2] = v.beacon ? (T * 2.2 + v.id * .3) % 1 < .25 ? 3.5 : .1 : 0; L.b[3] = v.plate ?? 0;
      const s = R.draw(v, L); if (s < 0) continue; const D = v.camDist; if (s === 0 && v.pos) { v.gyo = v.wheelsOnGround || v.asleep || v.kinematic ? 0 : clamp(v.pos.y - ctx.world.height(v.pos.x, v.pos.z), 0, 3); if (v.gyo < 2.5 && v.water < .3) fx.shadow(v, .62 * (1 - v.gyo / 2.5) * (1 - night * .55)); }
      for (const m of v.partMeshes ?? []) m.visible = s === 0 && !v.wrack; if (v.partMeshes && s === 0) for (const m of v.partMeshes) m.userData.part.move?.(m, v, dt); if (D > 420) continue;
      if (v.lit && v !== pv && night > .2 && D < 220 && v.wheelsOnGround) fx.beam(v, .32 * night);
      if (v.lit || brk || le || ri || rev || ba || v.beacon) { const e = v.object3d.matrixWorld.compose(v.object3d.position, v.object3d.quaternion, v.object3d.scale).elements, G = this._lamps(v); for (const l of G) { const lv = l.ch === 1 ? hz * dark : l.ch === 2 ? brk * .5 + hz * .22 * dark : l.ch === 3 ? le * .4 : l.ch === 4 ? ri * .4 : l.ch === 5 ? rev * .35 : l.ch === 6 ? L.b[1] * .22 : l.ch === 8 ? L.b[2] * .2 : 0; if (lv < .02) continue; const x = e[0] * l.x + e[4] * l.y + e[8] * l.z + e[12], y = e[1] * l.x + e[5] * l.y + e[9] * l.z + e[13], z = e[2] * l.x + e[6] * l.y + e[10] * l.z + e[14]; let f = 1; if (l.dz) { f = ((C.x - x) * e[8] + (C.y - y) * e[9] + (C.z - z) * e[10]) * l.dz / Math.max(.5, Math.hypot(C.x - x, C.y - y, C.z - z)); if (f < .05) continue; f = Math.pow(f, l.ch === 1 ? 2.5 : 1.2); } const q = lv * f * (.35 + .65 * dark), W = COL[l.ch]; fx.glow(x, y, z, (l.ch === 1 ? .95 + f * .9 : l.ch === 6 ? 2.4 : .85) * l.size, W[0] * q, W[1] * q, W[2] * q); } }
      if (v === pv && v.lit) lit = true;
    }
    if (pv && this.wheelMesh?.parent) this.wheelMesh.rotation.z = -(pv.steerIn ?? 0) * 2.1; const S = this.spot; if (lit) { pv.local(0, .75, -pv.dims.l / 2 - .1, S.position); pv.local(0, -1.4, -pv.dims.l / 2 - 16, S.target.position); S.target.updateMatrixWorld(); S.intensity = lerp(S.intensity, 60 * dark, .3); } else S.intensity *= .7; R.flush(); fx.flush();
    const o = this.own; if (o?._save > 0 && dt) { o._save -= dt; if (o._save <= 0) this._remember(o); } else if (o && pv === o && !o._mk) { o._mk = true; ctx.ui.marker?.('auto', null); } if (o && pv !== o) o._mk = false;
  },
  _lamps(v) { if (!v.def._lamps) { v.def._lamps = this.render.lampsOf(v.type, v.def); } return v.def._lamps; },
};
const COL = { 1: [1, .92, .76], 2: [1, .12, .06], 3: [1, .55, .1], 4: [1, .55, .1], 5: [1, .97, .9], 6: [.15, .35, 1], 8: [1, .62, .12] };
