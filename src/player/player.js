// Spielfigur: Laufen, Springen, Klettern, Schwimmen, Stürzen, Ein- und Aussteigen, Mitfahren auf Zügen und Schiffen. Fall und Fallschirm: chute.js, Kamera: camera.js.
// Für andere Systeme:
//   lock(grund)/unlock(grund)      Eingaben sperren. Gesperrt darf man player.pos/heading selbst setzen, die Figur bleibt dann dort (ohne Schwerkraft).
//   mode = 'free'                  Figur ganz selbst führen (pos, object3d, Animation); teleport() oder mode = 'foot' beendet das.
//   platform = {object3d, velocity?, y?, bounds?, top?(lx,lz)}  Mitfahren: Figur bewegt sich im Bezug zum Objekt. Boden = top(lokal) | y (lokal, in bounds [x0,z0,x1,z1]) | sonst Strahl auf das Netz. Fällt man herunter: platform = null, Ereignis 'player:platform' {off}.
//   sit({x,y,z,heading,anim?})/stand(), kick(), launch(vx,vy,vz), ragdoll(s), addProp({x,z,r,mesh,…}), restyle({outfit,…}), fireHandler = fn (statt Tritt), canExit (Aussteigen im Minispiel), chuteAllowed
//   angebot() -> {art, text: {de}, v} | null   was F gerade tut: 'auf' (freies Fahrzeug), 'klauen' (Auto, das einem nicht gehört), 'winken' (fahrendes Auto: hält an, man steigt ein), 'besetzt' (Anklopfen), 'ab', 'springen' (bremst schon, noch mal F springt ab)
//   near                           nehmbares Fahrzeug in Reichweite oder null;  bremstAb = bremst nach F von allein und steigt dann ab
//   hof                            erkennt Höfe ohne Ausgang und bietet einen Weg hinaus an (hof.js)
// Ereignisse: player:teleport, player:enter {v}, player:exit {v}, player:land {x,z,speed,chute,hSpeed,height,water}, player:splash {x,z,speed}, player:hit {v,speed}, player:jump, player:climb {h}, player:chute, player:kick {ball}, player:platform
import { pip, X0, X1, Z0, Z1 } from '../world/world.js';
import { roofs } from './roofs.js';
import { Fx, steps, stepKind, DUST } from './fx.js';
import { Props } from './props.js';
import { Chute } from './chute.js';
import { Hof } from './hof.js';
import { drueber } from './sicht.js';
import { waterAt } from './water.js';
import { HALB } from './drinnen.js';

const R = .3, H = 1.78, STEP = .55, TAU = Math.PI * 2, SIT = .36, WALK = 1.7, ZIELT = 2.5 /* mit angelegter Waffe */, RUN = 4.1, FLUR = 3.4 /* gewöhnliches Tempo im Haus */, SPRINT = 7.8, SWIM_Y = 1.32;
const wrap = (a) => a - TAU * Math.round(a / TAU), clamp = (v, a, b) => v < a ? a : v > b ? b : v, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), pick = (l) => l[Math.random() * l.length | 0], ease = (t) => t * t * (3 - 2 * t);
const AUA = [{ de: 'Aua.' }, { de: 'Aua! Das Knie!' }, { de: 'Nichts passiert. Fast nichts.' }, { de: 'Uff.' }, { de: 'Das gibt einen blauen Fleck.' }], HIT = [{ de: 'He! Ich geh hier!' }, { de: 'Aua! Zebrastreifen, schon mal gehört?' }, { de: 'Mir geht’s gut. Dem Auto auch?' }, { de: 'Links gucken, rechts gucken. Merk ich mir.' }];
const EDGE = [{ de: 'Hier endet Wittenberg. Dahinter kommt nur noch Landkarte.' }, { de: 'Weiter geht’s nicht. Käthe wartet mit dem Essen.' }, { de: 'Dort draußen liegt Dessau. Lieber umdrehen.' }];
const COLD = [{ de: 'Kalt! Kalt! Kalt!' }, { de: 'Elbwasser. Schmeckt nach Hamburg, nur umgekehrt.' }, { de: 'Die Jacke war frisch gewaschen. Jetzt noch mal.' }];
const FREE = new Set(['bike']); // Räder: dünn, stehen nicht im Weg
const WEIT = { car: 4.5, truck: 4.5, bus: 4.5, moto: 3.5, bike: 3.5 }, NAH = 3; // so weit (m bis zur Karosserie) greift F, alles andere NAH. Mit Eintrag: Die Figur läuft hin, und beim Absteigen bremst es von allein
const LANGSAM = 2, ANHALT = 15.5, RUFWEIT = 9; // m/s: darunter steigt man sofort ab | m/s, bis zu dem ein fahrendes Auto anhält (flotte Fahrer nehmen Tempo 50 mit 15) | m
const BESETZT = [{ de: 'Besetzt. Und die Tür ist zu.' }, { de: 'Da sitzt schon wer. Freundlich winken hilft auch nicht.' }, { de: 'Trampen war in den Achtzigern leichter.' }];

/** Die Spielfigur: ein Mann Ende zwanzig. Kleidung wechselt über restyle, Gesicht und Statur bleiben. */
const DU = { seed: 1, figur: 'held', female: false, age: 29, height: 1.86, fat: -.12, hs: .98, skin: '#d9a178', hair: 'fade', hairColor: '#2a1c14', beard: 'stoppel', outfit: 'held' };
export default {
  id: 'player', heading: 0, mode: 'foot', locked: false, vehicle: null, platform: null, visible: true, camHidden: false, grounded: true, chuteAllowed: true, canExit: null, fireHandler: null,
  sprinting: false, drin: null, tumble: null, climb: null, seat: null, entering: null, near: null, rollt: null, besetzt: null, runter: null, eben: null, ebenT: 0, frueh: 0,

  init(ctx) {
    const V = ctx.THREE.Vector3, M = ctx.THREE.Matrix4, Q = ctx.THREE.Quaternion; this.ctx = ctx; this.pos = new V(-40, 0, 20); this.vel = new V(); this.locks = new Set(); this.safe = new V(); this.last = new V(); this.lastO = new V();
    this.v1 = new V(); this.v2 = new V(); this.v3 = new V(); this.n = new V(); this.q1 = new Q(); this.q2 = new Q(); this.e1 = new ctx.THREE.Euler(0, 0, 0, 'YXZ'); this.pm = new M(); this.pObj = null; this.up = new V(0, 1, 0); this.ray = new ctx.THREE.Raycaster(); this.prompts = {};
    Object.assign(this, { coyote: 0, jumpBuf: 0, stumble: 0, airT: 0, topY: 0, yOff: 0, squash: 0, squashV: 0, lean: 0, pitch: 0, stride: 0, level: null, held: false, off: false, hitCd: 0, splashT: 0, idle: 0, scan: 0, near: null, latch: false, wall: null, turning: false, ballistic: false, seatT: 1, since: 0, slide: false, animName: '', chilled: 0 });
    roofs(ctx); this.fx = new Fx(ctx); this.props = new Props(ctx, this); this.chute = new Chute(ctx, this); this.hof = new Hof(ctx, this); steps(ctx.audio);
    const alt = Object.fromEntries(Object.entries(ctx.save.get('player.look', {})).filter(([k, v]) => k in DU ? typeof v === typeof DU[k] && v === v : ['string', 'number', 'boolean'].includes(typeof v))); /* Unsinn aus einem kaputten Spielstand fällt weg */ this.look = { ...DU, ...alt, ...(alt.outfit === 'alltag' ? { outfit: 'held' } : null) }; this._body();
    this.teleport(-40, 20, 0);
  },
  _body() { const o = this.object3d; this.person?.dispose?.(); o?.removeFromParent(); this.person = this.ctx.people.make(this.look); this.object3d = this.person.object3d; this.object3d.rotation.order = 'YXZ'; this.object3d.name = 'spieler'; this.ctx.scene.add(this.object3d); this.animName = ''; this.loop = null; this.moveV = null; this.off = false; },
  /** Aussehen ändern (Kleidung, Hut, …), wird gespeichert */
  restyle(o, keep = true) { Object.assign(this.look, o); if (keep) this.ctx.save.set('player.look', this.look); const a = this.animName; this._body(); if (a) this.anim(a); this._place(0); return this.person; },

  // --- Öffentliche Handgriffe ---
  teleport(x, z, h = 0, y) {
    const { world, bus } = this.ctx; if (this.vehicle) this.exit(true, true); this._clear(); this.mode = 'foot'; let Y = y;
    if (y == null) { const t = world.vorTuer?.(x, z); if (t) { x = t.x; z = t.z; h = t.h; } /* mitten in ein begehbares Haus: vor die Tür */ const g = world.ground(x, z), low = world.height(x, z), k = g.kind; Y = g.y; if (g.collider && k !== 'bridge' && k !== 'platform' && Y > low + 2.6) { Y = low; } const c = this._freeSpot(x, z, Y); x = c.x; z = c.z; Y = world.ground(x, z, Y + .3, STEP).y; }
    else { const g = world.ground(x, z, y + .2, .4); if (y - g.y < .7) Y = g.y; }
    this.pos.set(x, Y, z); this.heading = h; this.vel.set(0, 0, 0); this.grounded = y == null || Y <= world.ground(x, z, Y + .1, .3).y + .02; this.topY = Y; this.yOff = 0; this.held = this.off = false; this.last.copy(this.pos); this.safe.copy(this.pos); this.level = null; this.fresh = 90;
    this._place(0); this.ctx.cam?.snap?.(); bus.emit('player:teleport', { x, y: Y, z }); if (!world.loadAround) return; const px = x, pz = z;
    world.loadAround(x, z, 500).then(() => { if (y == null && Math.hypot(this.pos.x - px, this.pos.z - pz) < .5 && !this.vehicle && this.mode === 'foot') { const c = this._freeSpot(px, pz, this.pos.y); if (Math.hypot(c.x - px, c.z - pz) > .05) { this.pos.x = c.x; this.pos.z = c.z; this.pos.y = world.ground(c.x, c.z, this.pos.y + .3).y; this.last.copy(this.pos); this.ctx.cam?.snap?.(); } } });
  },
  /** nächste freie Stelle auf Höhe y */
  _freeSpot(x, z, y) { const w = this.ctx.world, ok = (X, Z) => { const g = w.ground(X, Z, y + .3, STEP).y; return Math.abs(g - y) < 2.5 && w.waterDepth(X, Z) < 1 && !w.collideCircle(X, Z, R + .05, g + .02, H, .5).hit; }; if (ok(x, z)) return { x, z }; for (let r = .5; r < 40; r *= 1.22) for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + r, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (ok(X, Z)) return { x: X, z: Z }; } return { x, z }; },
  lock(r = 'x') { if (!this.locks.size) { this.last.copy(this.pos); this.latch = false; if (!this.vehicle && this.grounded) { this.vel.set(0, 0, 0); this._speed(0); } } this.locks.add(r); this.locked = true; this.entering = null; this.prompt('use', null); },
  unlock(r = 'x') { this.locks.delete(r); this.locked = this.locks.size > 0; if (!this.locked && (this.held || this.off)) { this.held = this.off = false; this.grounded = false; this.topY = this.pos.y; this.object3d.rotation.order = 'YXZ'; } if (!this.locked) { this.animName = this.vehicle ? this.animName : ''; this.moveV = null; } },
  setVisible(v) { this.visible = !!v; this.object3d.visible = this.visible && !this.camHidden; },
  /** wirft die Figur (m/s); bis zur Landung gilt normale Schwerkraft */
  launch(vx, vy, vz) { this._clear(); if (this.mode !== 'foot') this.mode = 'foot'; this.vel.set(vx, vy, vz); this.grounded = false; this.ballistic = true; this.coyote = 0; this.topY = this.pos.y; if (vy > 0) this.pos.y += .05; if (Math.hypot(vx, vz) > 1) this.heading = Math.atan2(-vx, -vz); this.anim('fall'); },
  /** Stolpern und Kullern für s Sekunden, danach steht die Figur von selbst auf */
  ragdoll(s = 1.4) { if (this.vehicle) return; const v = Math.hypot(this.vel.x, this.vel.z); this.stand(); this.climb = this.entering = null; if (this.mode !== 'foot') { this.chute.cut(); this.chute.reset(); this.mode = 'foot'; } this.tumble = { t: 0, s, a: 0, w: (4 + v * 1.1) * (Math.random() < .5 ? -1 : 1), rise: 0, side: (Math.random() - .5) * 2 }; this.grounded = false; this.topY = this.pos.y; this.anim('fall'); },
  sit(o) { this._clear(); this.seat = { x: o.x, y: o.y ?? this.ctx.world.ground(o.x, o.z).y, z: o.z, h: o.heading ?? this.heading }; this.vel.set(0, 0, 0); this.anim(o.anim ?? 'sit'); },
  stand() { if (!this.seat) return; const s = this.seat; this.seat = null; this.pos.set(s.x - Math.sin(s.h) * .5, this.pos.y, s.z - Math.cos(s.h) * .5); this.grounded = false; this.animName = ''; this.moveV = null; },
  addProp(o) { return this.props.add(o); },
  say(s, sec = 2) { this.person.say?.(this.ctx.t(s), sec); },
  prompt(id, text, key = 'use') { const k = text ? this.ctx.t(text) + key : null; if (this.prompts[id] === k) return; this.prompts[id] = k; const { ui, input, t } = this.ctx; ui.prompt?.('player:' + id, text ? { de: `[${t(input.label(key))}] ${t(text)}` } : null, { key, label: text }); },
  anim(n, o) { if (o?.once) { this.moveV = null; this.person.play?.(n, o); return; } if (this.animName === n) return; this.animName = n; this.moveV = null; if (n !== 'x') { this.loop = n; this.person.play?.(n, o); } },
  /** einmalige Bewegung aus der Luft heraus: erst die Sprungschleife beenden, sonst kehrt die Figur dorthin zurück */
  _once(n, o) { if (this.animName || this.loop) this.person.play?.('idle', { fade: .08 }); this.animName = ''; this.loop = null; this.moveV = null; this.person.play?.(n, { once: true, ...o }); },
  _speed(v) { if (this.animName || this.loop) { this.animName = ''; this.loop = null; this.person.play?.('idle'); this.moveV = null; } if (Math.abs(v) < .12) v = 0; if (this.moveV == null || Math.abs(this.moveV - v) > .03 || !v && this.moveV) { this.moveV = v; this.person.setSpeed?.(v); } },
  _clear() { this.tumble = this.climb = this.entering = this.runter = null; this.ctx.input.bremse = 0; if (this.seat) this.seat = null; this.platform = null; this.pObj = null; this.chute?.reset(); this.stumble = 0; this.jumpBuf = 0; this.coyote = 0; this.ballistic = false; this.animName = ''; this.moveV = null; this.prompt('chute', null); this.prompt('use', null); },

  // --- Ablauf ---
  update(dt, ctx) {
    if (!(dt > 0)) return; const { input } = ctx; if (!Number.isFinite(this.vel.x + this.vel.y + this.vel.z)) this.vel.set(0, 0, 0); // das allererste Bild kann rückwärts laufen (dt < 0)
    this.free = !this.locked && ctx.playing && !ctx.ui.isOpen?.() && !ctx.cam?.photo; this.hitCd -= dt; this.stumble -= dt; this.since += dt; this.chilled -= dt; if (!this.vehicle) input.bremse = 0; this.fx.update(dt); this.props.update(dt); if (this.shot && (this.shot.t -= dt) < 0) { const b = this.shot.b; this.shot = null; if (!this.vehicle) this._shoot(b); }
    if (this.mode === 'free') return;
    if (this.vehicle) return this._riding(dt);
    if (this.locked && !this.tumble && !this.climb) { if (this.last.distanceToSquared(this.pos) > 4e-4 || this.lastO.distanceToSquared(this.object3d.position) > 1e-6) { this.held = true; if (this.last.distanceToSquared(this.pos) <= 4e-4) this.off = true; } if (this.held) { this.vel.set(0, 0, 0); return; } }
    if (this.seat) { const s = this.seat; this.pos.set(s.x, s.y, s.z); this.heading = s.h; if (this.free && (Math.hypot(input.axis('x'), input.axis('y')) > .5 || input.pressed('jump') || input.pressed('use'))) this.stand(); return; }
    if (!Number.isFinite(this.pos.x + this.pos.y + this.pos.z)) this._rescue();
    if (this.entering) this._approach(dt); else if (this.climb) this._climbing(dt); else if (this.tumble) this._tumbling(dt); else if (this.mode === 'swim') this._swim(dt); else if (this.mode === 'fall' || this.mode === 'chute') this.chute.update(dt, this.free); else this._foot(dt);
    if (this.vehicle) return; this._traffic(); this._bounds(this.pos); this._entry(dt); this.hof.update(dt);
    if (this.mode === 'foot' && this.free && !this.tumble && !this.climb && input.pressed('fire') && (input.locked || !(input.mouse?.buttons & 1))) { if (this.fireHandler) this.fireHandler(); else if (!ctx.minigames?.active) this.kick(); }
    if ((this.scanS = (this.scanS ?? 0) + dt) > 1) { this.scanS = 0; const h = ctx.world.boden?.(this.pos.x, this.pos.z, this.pos.y) ?? ctx.world.height(this.pos.x, this.pos.z); if (this.pos.y < h - 2.5) this._rescue(); else if (this.grounded && !this.platform && this.mode === 'foot' && !this.slide) { this.safe.copy(this.pos); } }
  },
  late(dt) {
    if (!(dt > 0)) { dt = 0; this.ctx.input.bremse = 0; /* angehalten: Karte und Fotokamera lesen die Achsen selbst, update() setzt es danach neu */ } if (this.mode === 'free') { if (dt) this.person.update?.(dt); return; }
    if (this.platform && !this.vehicle) this._carry(dt); else this.pObj = null;
    if (this.vehicle) this._seated(dt); else if (!this.off) this._place(dt); this.chute.late(dt);
    if (dt) this.person.update?.(dt); this.last.copy(this.pos); this.lastO.copy(this.object3d.position); const vis = this.visible && !this.camHidden && !(this.vehicle && this.vehicle.hideDriver); if (this.object3d.visible !== vis) this.object3d.visible = vis;
  },

  // --- Boden ---
  /** Boden an (x,z): Welt, Mitfahrgelegenheit, Fahrzeugdächer. -> {y, kind, collider, platform?, vehicle?} */
  ground(x, z, y, step = STEP) {
    const g = this.ctx.world.ground(x, z, y, step), P = this.platform;
    if (g.kind === 'terrain') { const r = this.ctx.roads?.height?.(x, z); if (r > 0 && r < .5) { g.y += r; g.r = r; } } // Fahrbahn und Gehweg liegen über dem Gelände
    if (P) { const f = this._deck(P, x, z, y + step); if (f != null && f >= g.y - .01) { g.y = f; g.kind = 'deck'; g.collider = null; g.platform = P; } }
    else for (const v of this.cars ?? []) { const t = v.pos.y + v.dims.h; if (t > g.y && t <= y + step && this._over(v, x, z, .1)) { g.y = t; g.kind = 'deck'; g.collider = null; g.vehicle = v; } }
    return g;
  },
  _over(v, x, z, m) { const s = Math.sin(v.heading), c = Math.cos(v.heading), dx = x - v.pos.x, dz = z - v.pos.z; return Math.abs(dx * c - dz * s) < v.dims.w / 2 + m && Math.abs(dx * s + dz * c) < v.dims.l / 2 + m; },
  _deck(P, x, z, max) {
    const o = P.object3d, l = this.v3.set(x, max, z), hasTop = typeof P.top === 'function'; if (!o) return null;
    if (hasTop || P.y != null) { o.worldToLocal(l); const b = P.bounds; if (b && (l.x < b[0] || l.x > b[2] || l.z < b[1] || l.z > b[3])) return null; const y = hasTop ? P.top(l.x, l.z) : P.y; if (y == null) return null; l.y = y; o.localToWorld(l); return l.y <= max + .01 ? l.y : null; }
    this.ray.set(l, this.v2.set(0, -1, 0)); this.ray.near = 0; this.ray.far = 4; const h = this.ray.intersectObject(o, true); return h.length ? h[0].point.y : null;
  },
  /** Bewegung des Untergrunds auf die Figur übertragen */
  _carry(dt) {
    const P = this.platform, o = P.object3d; if (!o) return; o.updateWorldMatrix(true, P.y == null && !P.top);
    if (this.pObj === o && dt >= 0) { const p = this.v1.copy(this.pos).applyMatrix4(this.pm).applyMatrix4(o.matrixWorld); (this.pv ??= p.clone()).copy(p).sub(this.pos); if (this.pv.lengthSq() < 400) { this.pos.copy(p); const a = this.v2.set(0, 0, -1).transformDirection(o.matrixWorld), h = Math.atan2(-a.x, -a.z), d = wrap(h - this.pH); if (this.grounded) this.heading += d; const cam = this.ctx.cam; if (cam?.yaw != null && !P.car && Math.abs(d) < .5) cam.yaw += d; this.pH = h; if (dt) this.pv.divideScalar(dt); } }
    else { const a = this.v2.set(0, 0, -1).transformDirection(o.matrixWorld); this.pH = Math.atan2(-a.x, -a.z); (this.pv ??= this.pos.clone()).set(0, 0, 0); }
    if (P.velocity) this.pv.copy(P.velocity); this.pObj = o; this.pm.copy(o.matrixWorld).invert();
  },
  _dismount() { const P = this.platform; if (!P) return; this.platform = null; this.pObj = null; if (this.pv) { this.vel.add(this.pv); } this.ballistic = true; this.ctx.bus.emit('player:platform', { off: true, platform: P }); if (this.pv && Math.hypot(this.pv.x, this.pv.z) > 7) { this.ragdoll(1.8); this.say({ de: 'Notausstieg!' }); } },

  // --- Laufen und Springen ---
  _foot(dt) {
    const { input, world, cam, audio, bus } = this.ctx, free = this.free, p = this.pos, v = this.vel; let ix = free ? input.axis('x') : 0, iy = free ? input.axis('y') : 0, m; if (cam?.kehrt && iy < 0) iy = -iy; /* gerade umgedreht: läuft weiter, wohin sie lief */ if (this.ctx.waffe?.dreht) ix *= .15; m = Math.hypot(ix, iy); if (m > 1) { ix /= m; iy /= m; m = 1; }
    const drin = this.drin = cam?.drin?.haus(p) ? cam.drin : null; /* im Haus mit Geschossen, siehe drinnen.js */ const a = drin ? drin.richtung(ix, iy) : cam?.yaw ?? 0, s = Math.sin(a), c = Math.cos(a), dx = ix * c - iy * s, dz = -ix * s - iy * c, pad = input.lastDevice === 'gamepad' && !input.klein; // ohne Stick wie mit Tasten: halten heißt rennen
    if (pad && free && input.pressed('sprint')) this.latch = !this.latch; if (m < .3) this.latch = false; const sprint = this.sprinting = free && m > .5 && (pad ? this.latch : input.down('sprint')) && this.stumble < 0;
    const hv = Math.hypot(v.x, v.z), depth = this.level == null ? 0 : this.level - p.y; const W = this.ctx.waffe, anschlag = !!W?.imAnschlag; let sp = (input.down('walk') || W?.zielt && input.finger) && free ? W?.zielt ? ZIELT : WALK : sprint ? SPRINT : pad ? WALK + (RUN - WALK) * clamp((m - .35) / .5, 0, 1) : RUN; if (drin && sp > FLUR && !sprint) sp = FLUR; if (m < .1) sp = 0;
    if (this.stumble > 0) sp *= .3; if (depth > .2) sp *= 1 - Math.min(.6, depth * .55);
    // Neigung: bergauf zäher, zu steil rutscht
    this.slide = false; const nr = this._normal(p.x, p.z, this.g); if (this.grounded && nr.y < .999) { const up = m > .1 ? -(nr.x * dx + nr.z * dz) / m / nr.y : 0; sp *= clamp(1 - up * .55, .4, 1.12); const lim = this.g?.kind === 'terrain' ? .7 : .6; if (nr.y < lim) { this.slide = true; const k = 13 * dt / Math.hypot(nr.x, nr.z); v.x += nr.x * k; v.z += nr.z * k; const q = v.x * nr.x + v.z * nr.z; if (q < 0) { const l = nr.x * nr.x + nr.z * nr.z; v.x -= q * nr.x / l; v.z -= q * nr.z / l; } } }
    const k = m > .1 ? 1 / m : 0, tx = dx * k * sp, tz = dz * k * sp, ex = tx - v.x, ez = tz - v.z, el = Math.hypot(ex, ez), acc = (this.slide ? 5 : this.grounded ? sp ? sprint ? 24 : 30 : 32 : this.ballistic ? 3.5 : sp ? 12 : 1.2) * dt, f = el > acc && el > 1e-6 ? acc / el : 1; v.x += ex * f; v.z += ez * f;
    // Drehen
    if (this.slide) this.heading += wrap((hv > 2 ? Math.atan2(-v.x, -v.z) : Math.atan2(-nr.x, -nr.z)) - this.heading) * (1 - Math.exp(-9 * dt)); else if (anschlag) this.lean = damp(this.lean, 0, 9, dt); /* mit der Waffe im Anschlag dreht waffe.js die Figur */ else if (m > .1) { const d = wrap(Math.atan2(-dx, -dz) - this.heading), t = d * (1 - Math.exp(-(this.grounded ? drin ? 21 : hv > 5.5 ? 10 : 15 : 6) * dt)); this.heading = wrap(this.heading + t); this.lean = damp(this.lean, clamp(t / dt * hv * .004, -.12, .12), 9, dt); if (sprint && this.grounded && hv > 6 && Math.abs(d) > 2.2 && this.since > .35) { this.since = 0; this._dust(9, 1.6); audio.play('step-gravel', { pos: p, vol: .5, rate: .8 }); } } else { this.lean = damp(this.lean, 0, 9, dt); if (cam?.mode === 'first' && free) this.heading += wrap(a - this.heading) * (1 - Math.exp(-14 * dt)); }
    this.pitch = damp(this.pitch, this.grounded ? clamp((sprint ? -.05 : 0) + (sp < hv - 1.5 ? .09 : 0), -.1, .1) : 0, 8, dt);
    // Springen, Hochziehen
    if (free && input.pressed('jump')) this.jumpBuf = .14; else this.jumpBuf -= dt; this.coyote = this.grounded ? .12 : this.coyote - dt; const fx = m > .1 ? dx * k : -Math.sin(this.heading), fz = m > .1 ? dz * k : -Math.cos(this.heading);
    if (this.jumpBuf > 0 && this.stumble < .2) {
      const L = this._ledge(fx, fz, 2.25, .55 + hv * .07); if (L && (this.grounded || L.h > .3)) return this._climbUp(L);
      if (this.coyote > 0) { this.jumpBuf = this.coyote = 0; this.grounded = false; this.ballistic = false; this.jumpY = p.y; v.y = 5.75; this.topY = p.y; this.squashV = 2.6; if (this.pv && this.platform == null) this.pv.set(0, 0, 0); this.anim('jump'); audio.play('jump', { pos: p, vol: .35 }); this._dust(4, .8); bus.emit('player:jump', {}); }
    } else if (free && this.wall && m > .5 && (this.fxT = (this.fxT ?? 0) + 1) % 3 === 0) { // von selbst: im Sprung an die Kante, im Sprint über Niedriges
      if (!this.grounded && v.y < 3 && v.y > -13) { const L = this._ledge(fx, fz, 1.95, .35); if (L && L.y - (this.jumpY ?? p.y) < 2.9 && L.h > .2) return this._climbUp(L); } else if (sprint) { const L = this._ledge(fx, fz, 1.25, .45); if (L) return this._climbUp(L); }
    }
    if (drin && sp && this.grounded && !this.slide) drin.fuehre(p, v, dx * k, dz * k, this.wall, dt);
    this._move(dt, STEP);
    // Laufbild
    if (this.climb || this.tumble || this.mode !== 'foot') return; const nv = Math.hypot(v.x, v.z);
    if (this.grounded) { if (this.slide) this.anim('sit'); else this._speed(nv < .15 ? 0 : W?.rueckw && anschlag ? -nv : nv); this.idle = nv < .2 ? this.idle + dt : 0; this.stride += nv * dt; const L = nv < 2.4 ? .72 : nv < 5.5 ? 1.12 : 1.62; if (this.stride > L && !this.slide) { this.stride = 0; this._step(nv, sprint); } }
    else { this.idle = 0; if (this.airT > .16 && (this.animName !== 'jump' || v.y < -8.5)) this.anim(v.y < -7 || this.ballistic ? 'fall' : 'jump'); const h = v.y < -10.5 && !this.ctx.innen?.stock?.(p.x, p.y + 1, p.z) /* im Treppenauge fliegt niemand Fallschirm */ ? p.y - world.height(p.x, p.z) : 0; if (h > 9 && this.ground(p.x, p.z, p.y, .3).y < p.y - 9) { this.chute.top = this.topY; this.chute.fall(); } else if (h > 26 && free && this.jumpBuf > 0 && this.chuteAllowed) { this.chute.top = this.topY; this.chute.fall(); this.chute.deploy(); } }
  },
  _step(v, sprint) { const { world, audio } = this.ctx, w = this.level != null && this.level > this.pos.y + .06, k = w ? 'water' : stepKind(world, this.pos.x, this.pos.z, this.g ?? { kind: 'terrain' }); audio.play(k === 'stone' || !w && !this.platform && (this.g?.kind ?? 'terrain') === 'terrain' ? 'step' : 'step-' + k, { pos: this.pos, vol: clamp(.14 + v * .05, .15, .55), rate: .92 + Math.random() * .16 }); /* 'step' sucht sich den Belag selbst: Pflaster, Asphalt, Wiese, Schnee … */ this.foot = !this.foot; if (w) { this.fx.splash(this.pos.x, this.level, this.pos.z, .1 + v * .02); } else if (sprint && (k === 'gravel' || k === 'sand' || k === 'grass')) this.fx.burst(this.pos.x, this.pos.y + .05, this.pos.z, { n: 3, color: DUST[k], size: .055, speed: .5, up: .8, vx: this.vel.x * .15, vz: this.vel.z * .15 }); this.ctx.bus.emit('player:step', { kind: k, v }); },
  _dust(n, sp) { const k = stepKind(this.ctx.world, this.pos.x, this.pos.z, this.g ?? { kind: 'terrain' }); this.fx.burst(this.pos.x, this.pos.y + .06, this.pos.z, { n, color: DUST[k], speed: sp, size: .07, up: .7 }); },
  /** Normale unter den Füßen (Gelände oder schräger Körper) */
  _normal(x, z, g) { const n = this.n; if (!g || g.kind === 'terrain') return this.ctx.world.normal(x, z, n); const t = g.collider?.top; if (!t) return n.set(0, 1, 0); const e = .22, y = t(x, z) ?? g.y, q = (X, Z) => { const v = t(X, Z); return v == null || Math.abs(v - y) > 1.2 ? null : v; }, ax = q(x - e, z), bx = q(x + e, z), az = q(x, z - e), bz = q(x, z + e), sx = ax != null && bx != null ? (ax - bx) / 2 / e : ax != null ? (ax - y) / e : bx != null ? (y - bx) / e : 0, sz = az != null && bz != null ? (az - bz) / 2 / e : az != null ? (az - y) / e : bz != null ? (y - bz) / e : 0; return Math.abs(sx) + Math.abs(sz) > 4 ? n.set(0, 1, 0) : n.set(sx, 1, sz).normalize(); },
  /** ein Schritt mit Kollision, Boden, Schwerkraft */
  _move(dt, step) {
    const { world } = this.ctx, p = this.pos, v = this.vel, moving = this.platform && this.pv && Math.hypot(this.pv.x, this.pv.z) > 1.5; this.wall = null; const vy0 = v.y, r = this.drin ? HALB : R;
    if (!this.grounded) { this.airT += dt; const g = this.ballistic ? 9.81 : v.y > 0 ? this.ctx.input.down('jump') || this.tumble ? 15 : 27 : v.y > -17 ? 18 : 9.81; v.y = Math.max(-54, v.y - g * dt); this.topY = Math.max(this.topY, p.y); } else this.airT = 0; const vy = this.grounded ? 0 : (vy0 + v.y) / 2; // Mittel aus altem und neuem Tempo: gleiche Sprunghöhe bei jeder Bildrate
    const l = Math.hypot(v.x, v.z) * dt, n = Math.max(1, Math.ceil(l / .22)); for (let i = 0; i < n; i++) {
      const nx = p.x + v.x * dt / n, nz = p.z + v.z * dt / n; if (moving) { p.x = nx; p.z = nz; continue; }
      const q = world.collideCircle(nx, nz, r, p.y, H, this.grounded ? .5 : .28); if (q.hit) { const D = Math.hypot(q.x - nx, q.z - nz); if (D > .75 && this.fresh-- < 0 && (this.stuck = (this.stuck ?? 0) + 1) < 40) { v.x *= .5; v.z *= .5; break; } this.stuck = 0; const k = v.x * q.nx + v.z * q.nz; if (k < 0) { v.x -= k * q.nx; v.z -= k * q.nz; } this.wall = q; } p.x = q.x; p.z = q.z;
      this._blocks(r);
    }
    const oy = p.y; if (!this.grounded) { if (!(vy > 0 && !moving && this._ceiling(vy * dt))) p.y += vy * dt; }
    const g = this.g = this.ground(p.x, p.z, Math.max(oy, this.grounded ? oy : p.y), this.grounded ? step : .3);
    if (this.grounded) { const d = oy - g.y; if (d > .5 + l * .8 && !(g.kind === 'terrain' && d < 1 + l * 1.4 && !this.platform)) { this.grounded = false; this.coyote = .12; this.ballistic = false; v.y = 0; this.topY = oy; this.jumpY = oy; } else { if (Math.abs(d) > .04 && !this.platform && (g.kind !== 'terrain' || this.gk !== g.kind)) this.yOff = clamp(this.yOff + d, -.6, .6); else if (g.kind === 'terrain') { const k = (this.gr ?? 0) - (g.r ?? 0); if (Math.abs(k) > .03) this.yOff = clamp(this.yOff + k, -.6, .6); } p.y = g.y; v.y = 0; } } // Bordstein: der Fuß springt, das Bild gleitet
    else if (p.y <= g.y) { if (v.y <= .5) { p.y = g.y; this.land(g, -v.y, { hSpeed: Math.hypot(v.x, v.z), height: this.topY - g.y }); } else p.y = g.y; }
    this.gk = g.kind; this.gr = g.r ?? 0;
    // Auf- und Absteigen von Fahrendem
    if (this.platform) { if (g.platform) this.deckY = g.y; else if (this.grounded || p.y < (this.deckY ?? p.y) - .5) this._dismount(); } else if (g.vehicle && this.grounded) { const w = g.vehicle; this.platform = { object3d: w.object3d, velocity: w.vel, vehicle: w, y: w.dims.h, bounds: [-w.dims.w / 2 - .1, -w.dims.l / 2 - .1, w.dims.w / 2 + .1, w.dims.l / 2 + .1], auto: true }; this.pObj = null; this.deckY = g.y; }
    this._water();
  },
  _ceiling(d) { const p = this.pos, top = p.y + H; for (const c of this.ctx.world.near(p.x, p.z, .2)) if (!c.ghost && c.y0 >= top - .12 && c.y0 < top + d && (c.type === 'circle' ? Math.hypot(p.x - c.x, p.z - c.z) < c.r : pip(c.pts, p.x, p.z))) { this.vel.y = Math.min(0, this.vel.y); p.y = Math.min(p.y, c.y0 - H - .01); if (this.airT > .08) this.ctx.audio.play('thud', { pos: p, vol: .3 }); return true; } return false; },
  _water() { const { world } = this.ctx, p = this.pos; if (this.wx == null || Math.abs(p.x - this.wx) + Math.abs(p.z - this.wz) > .25 || !this.grounded) { this.wx = p.x; this.wz = p.z; this.level = waterAt(world, p.x, p.z); } const l = this.level; if (l == null || this.platform) return; if (this.mode === 'foot' && p.y < l - 1.12 && (this.g?.y ?? -99) < l - 1.0) this._dive(-this.vel.y); else if (!this.grounded && p.y < l && this.vel.y < -4 && this.splashT < this.ctx.time.now) { this.splashT = this.ctx.time.now + .5; this.fx.splash(p.x, l, p.z, .4); this.ctx.audio.play('splash', { pos: p, vol: .4 }); } },
  /** Landung: Staub, Ton, Federn, Stolpern oder Purzeln. Auch vom Fallschirm gerufen. */
  land(g, speed, o = {}) {
    const { audio, cam, bus, minigames } = this.ctx, p = this.pos, v = this.vel, ch = !!o.chute, hs = o.hSpeed ?? Math.hypot(v.x, v.z); if (!o.water) { this.grounded = true; this.g = g; } const fall = Math.max(0, o.height ?? 0); this.mode = 'foot'; this.chute.top = -1e9; this.ballistic = false; this.airT = 0;
    if (o.water) { bus.emit('player:land', { x: p.x, z: p.z, speed, chute: ch, hSpeed: hs, height: fall, water: true }); this.level = g.y; this._dive(speed); return; }
    v.y = 0; if (speed > 2.2 || fall > .4 || ch) bus.emit('player:land', { x: p.x, y: p.y, z: p.z, speed, chute: ch, hSpeed: hs, height: fall });
    this.squashV = -Math.min(5.5, speed * .55); audio.play('land', { pos: p, vol: clamp(speed * .05, .12, .9) }); if (speed > 4) this._dust(Math.min(22, 4 + speed | 0), .8 + speed * .12); this.jumpY = p.y;
    if (this.tumble) { if (speed > 3.5) { v.y = speed * .28; this.grounded = false; this.tumble.w *= .6; audio.play('thud', { pos: p, vol: Math.min(.8, speed * .06) }); cam.shake?.(Math.min(.5, speed * .03)); } return; }
    const bad = ch ? speed * 2.6 + Math.max(0, hs - 11) * .8 : speed; if (bad < 11.5) { this.animName = this.animName || 'x'; if (speed > 5.6 && hs < 1.4) { this._once('land', { hard: clamp(speed / 9, .6, 1.3) }); } return; }
    audio.play('thud', { pos: p, vol: Math.min(1, bad * .05) }); cam.shake?.(clamp(bad * .025, .2, .85)); this.say(pick(AUA), 2.2); if (bad < 16.5) { this.stumble = .7; v.x *= .4; v.z *= .4; this._once('stumble'); return; }
    v.x *= .55; v.z *= .55; this.ragdoll(clamp(bad * .06, 1, 2.6)); if (!ch && fall > 40 && !minigames?.active) this.ctx.ui.toast({ de: `Tipp: ${this.ctx.t(this.ctx.input.label('jump'))} öffnet den Fallschirm. Vorher.` });
  },

  // --- Klettern ---
  /** sucht eine Kante vor der Figur bis max m über den Füßen: {x, y, z, h, top, over} */
  _ledge(fx, fz, max, reach) {
    const { world } = this.ctx, p = this.pos, o = this.v1, d = this.v2.set(fx, 0, fz); let D = 1e9, col = null; const lim = R + reach;
    for (const h of [.4, .95, 1.5, 2.05]) { if (h > max) break; const r = world.raycast(o.set(p.x, p.y + h, p.z), d, lim, { noTerrain: true }); if (r && r.dist < D) { D = r.dist; col = r.collider; } }
    for (const v of this.cars ?? []) if (v.dims.h < max && v.dims.h > .5 && v.pos.y + v.dims.h > p.y + .4) for (let s = .2; s <= lim; s += .2) if (this._over(v, p.x + fx * s, p.z + fz * s, 0)) { if (s < D) { const x = p.x + fx * (s + .35), z = p.z + fz * (s + .35), y = v.pos.y + v.dims.h; return Math.abs(v.speed) > 4 ? null : { x, y, z, h: y - p.y, top: y, D: s }; } break; }
    if (D > lim) return null; let L = null; for (const s of [.2, .42]) { const x = p.x + fx * (D + s), z = p.z + fz * (D + s), g = world.ground(x, z, p.y + max, 0); if (g.y > p.y + .42 && g.y <= p.y + max && !world.collideCircle(x, z, .2, g.y + .04, 1.5, .35).hit) { L = { x, y: g.y, z, h: g.y - p.y, top: g.y, D }; break; } }
    const top = L ? L.y : col ? col.top?.(p.x + fx * (D + .1), p.z + fz * (D + .1)) ?? col.y1 : 1e9, th = top - p.y; if (th > Math.min(max, 2.2) || th < .3 || L && (th > 1.35 || Math.hypot(this.vel.x, this.vel.z) < 5)) return L;
    for (let s = D + .35; s < D + 2; s += .15) { const x = p.x + fx * s, z = p.z + fz * s; if (world.collideCircle(x, z, R, p.y, H, .5).hit) continue; const g = world.ground(x, z, p.y + .8, 0); if (g.y > top - .35 || L && s > D + 1.1) break; if (p.y - g.y > 3) break; if (th > 1.35) return s > D + 1.3 ? null : { x, y: top + .02, z, h: th, top, D, drop: true }; return { x, y: Math.max(g.y, p.y - 1.2), z, h: th, top, D, over: true }; } return L;
  },
  _climbUp(L) { const p = this.pos, v = Math.hypot(this.vel.x, this.vel.z), len = Math.hypot(L.x - p.x, L.z - p.z); this.climb = { ...L, t: 0, dur: L.over ? clamp(len / Math.max(5, v), .24, .42) : .2 + Math.max(.3, L.h) * .24, x0: p.x, y0: p.y, z0: p.z, v }; this.heading = Math.atan2(-(L.x - p.x), -(L.z - p.z)); this.jumpBuf = 0; this.grounded = false; this.mode = 'foot'; this.vel.set(0, 0, 0); this.lean = 0; if (L.over || L.h < .8) this.anim('jump'); else this.anim('climb'); this.ctx.audio.play(L.over ? 'whoosh' : 'step-stone', { pos: p, vol: .35, rate: 1.2 }); this.ctx.bus.emit('player:climb', { h: L.h, over: !!L.over }); },
  _climbing(dt) {
    const c = this.climb, p = this.pos; c.t += dt; const t = Math.min(1, c.t / c.dur); if (c.over) { const e = t; p.set(c.x0 + (c.x - c.x0) * e, c.y0 + (c.y - c.y0) * e + Math.sin(Math.PI * e) * (Math.max(c.top - c.y0, .5) + .08), c.z0 + (c.z - c.z0) * e); this.pitch = -Math.sin(Math.PI * t) * .35; }
    else { const u = ease(Math.min(1, t / .68)), f = ease(clamp((t - .5) / .5, 0, 1)), n = Math.min(1, t / .25) * Math.max(0, c.D - R - .02) / Math.max(.01, Math.hypot(c.x - c.x0, c.z - c.z0)), k = n + (1 - n) * f; p.set(c.x0 + (c.x - c.x0) * k, c.y0 + (c.y - c.y0) * u + Math.sin(Math.PI * f) * .06, c.z0 + (c.z - c.z0) * k); this.pitch = -Math.sin(Math.PI * t) * .22; }
    if (t < 1) return; this.climb = null; const s = c.over ? Math.max(4, c.v) : Math.min(2.2, Math.max(1, c.v * .4)); this.vel.set(-Math.sin(this.heading) * s, 0, -Math.cos(this.heading) * s); this.jumpY = p.y; this.topY = p.y; this.animName = 'x'; this.grounded = this.ground(p.x, p.z, p.y, .3).y > p.y - .25; this.squashV = -1.6; this.ctx.audio.play('land', { pos: p, vol: .2 });
  },

  // --- Purzeln ---
  _tumbling(dt) {
    const T = this.tumble, v = this.vel, d = this.grounded ? 3.2 : .25; T.t += dt; const k = Math.exp(-d * dt); v.x *= k; v.z *= k; this.jumpBuf = 0; this._move(dt, STEP); if (this.mode !== 'foot' || !this.tumble) return; const hv = Math.hypot(v.x, v.z), still = this.grounded && hv < 1.2;
    if (hv > 1) this.heading += wrap(Math.atan2(-v.x, -v.z) - this.heading) * Math.min(1, 6 * dt);
    if (!T.up) { if (this.grounded) { T.w = damp(T.w, -Math.max(hv * 1.6, 0), 5, dt); if (hv < 2) { const g = Math.round((T.a - Math.PI / 2) / TAU) * TAU + Math.PI / 2; T.a = damp(T.a, g, 9, dt); } else T.a += T.w * dt; } else T.a += T.w * dt; if (still && !T.lie && Math.abs(wrap(T.a - Math.PI / 2)) < .35) { T.lie = .001; T.a0 = wrap(T.a); this.anim('dead', { speed: 5, fade: .12 }); } if (T.lie) { T.lie += dt / .15; v.x = v.z = 0; } if (T.t > T.s && T.lie > 1.5 || T.t > T.s + 5) { T.up = .001; T.lie ||= 2; this.anim('x', null); this.person.play?.('idle', { fade: .5 }); } }
    else { T.up += dt / .55; if (T.up >= 1 || this.free && this.ctx.input.pressed('jump') && T.up > .6) { this.tumble = null; this.animName = 'x'; } }
      },

  // --- Wasser ---
  _dive(speed) { const { audio, bus, cam } = this.ctx, p = this.pos, f = clamp(speed / 16, .12, 1); this.chute.reset(); this.mode = 'swim'; this.tumble = null; this.climb = null; this.grounded = false; this.vel.y = clamp(-speed * .45, -7, 0); this.vel.x *= .5; this.vel.z *= .5; this.fx.splash(p.x, this.level, p.z, f); audio.play('splash', { pos: p, vol: .3 + f * .7, rate: 1.1 - f * .3 }); if (speed > 6) cam.shake?.(f * .4); this.anim('swim'); this.stride = 0; bus.emit('player:splash', { x: p.x, z: p.z, speed }); if (this.chilled <= 0) { this.chilled = 120; this.say(pick(COLD), 2.6); } },
  _swim(dt) {
    const { input, world, cam, audio } = this.ctx, free = this.free, p = this.pos, v = this.vel; let ix = free ? input.axis('x') : 0, iy = free ? input.axis('y') : 0; const m = Math.min(1, Math.hypot(ix, iy)), a = cam?.yaw ?? 0, s = Math.sin(a), c = Math.cos(a); let dx = ix * c - iy * s, dz = -ix * s - iy * c; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const fast = free && input.down('sprint'), sp = m > .1 ? (fast ? 3.5 : 2.2) * m : 0, k = 1 - Math.exp(-2.6 * dt), cur = this._current(p.x, p.z); v.x += (dx * sp + cur.x - v.x) * k; v.z += (dz * sp + cur.z - v.z) * k; if (m > .1) { const d = wrap(Math.atan2(-dx, -dz) - this.heading); this.heading += d * (1 - Math.exp(-5 * dt)); this.lean = damp(this.lean, clamp(d * .25, -.35, .35), 5, dt); } else this.lean = damp(this.lean, 0, 4, dt);
    const L = waterAt(world, p.x, p.z) ?? this.level, t = this.ctx.time.now, want = L - SWIM_Y + Math.sin(t * 2.1) * .035; this.level = L; v.y += ((want - p.y) * 16 - v.y * 5.5) * dt; this.pitch = 0;
    const nx = p.x + v.x * dt, nz = p.z + v.z * dt, q = world.collideCircle(nx, nz, R + .05, p.y + .5, 1.2, .1), wall = q.hit && Math.hypot(q.x - nx, q.z - nz) < 1.5; p.x = wall ? q.x : nx; p.z = wall ? q.z : nz; if (wall) { const b = v.x * q.nx + v.z * q.nz; if (b < 0) { v.x -= b * q.nx; v.z -= b * q.nz; } } this._blocks(R); p.y += v.y * dt;
    const g = this.g = this.ground(p.x, p.z, p.y + .6, .3); if (p.y < g.y) { p.y = g.y; v.y = Math.max(0, v.y); }
    if (g.y > L - 1.02 || waterAt(world, p.x, p.z) == null) { p.y = Math.max(p.y, g.y); this.mode = 'foot'; this.grounded = p.y - g.y < .4; this.topY = p.y; this.animName = 'x'; this.pitch = 0; this.fx.splash(p.x, L, p.z, .15); return; }
    if (free && (input.pressed('jump') || wall && m > .4)) { const f = m > .1 ? [dx, dz] : [-Math.sin(this.heading), -Math.cos(this.heading)], e = this._ledge(f[0], f[1], input.down('jump') ? 3.6 : 2.7, .6); if (e) { this.fx.splash(p.x, L, p.z, .3); audio.play('splash', { pos: p, vol: .35, rate: 1.3 }); return this._climbUp(e); } if (input.pressed('jump')) { v.y = 3.2; this.fx.splash(p.x, L, p.z, .25); audio.play('splash', { pos: p, vol: .3, rate: 1.4 }); } }
    this.stride += (m > .1 ? fast ? 1.7 : 1 : .35) * dt; if (this.stride > .95) { this.stride = 0; if (m > .1) { this.fx.burst(p.x - Math.sin(this.heading) * .5, L, p.z - Math.cos(this.heading) * .5, { n: fast ? 9 : 5, color: '#dcebea', size: .045, speed: .9, up: 1.5, g: -9, life: .5, grow: .4 }); audio.play('splash', { pos: p, vol: fast ? .2 : .11, rate: 1.5 + Math.random() * .3 }); } this.fx.ring(p.x, L, p.z, m > .1 ? 1.3 : .9); }
  },
  /** Strömung: in der Elbe leicht flussabwärts */
  _current(x, z) { const C = this.cur ??= { x: 0, z: 0, t: 0 }; if (C.t++ % 40) return C; C.x = C.z = 0; const l = this.ctx.world.water?.river?.line; if (!l) return C; let b = 1e9, i = 0; for (let k = 2; k < l.length; k += 2) { const d = (l[k] - x) ** 2 + (l[k + 1] - z) ** 2; if (d < b) { b = d; i = k; } } const w = (this.ctx.world.water.river.width?.[i / 2] ?? 120) * .6; if (b > w * w) return C; const X = l[i] - l[i - 2], Z = l[i + 1] - l[i - 1], n = Math.hypot(X, Z) || 1; C.x = X / n * .5; C.z = Z / n * .5; return C; },

  // --- Verkehr ---
  /** nahe Fahrzeuge merken (für Stöße, Dächer, Einsteigen) */
  _traffic() {
    const { vehicles, trains } = this.ctx, p = this.pos, l = this.cars ??= []; l.length = 0; for (const v of vehicles?.list ?? []) if (v.pos && v.dims) { const r = v.dims.l / 2 + 7; if (Math.abs(v.pos.x - p.x) < r && Math.abs(v.pos.z - p.z) < r && Math.abs(v.pos.y - p.y) < 9) l.push(v); }
    if (this.hitCd > 0 || this.mode === 'chute' || this.climb || this.platform || this.locked) return;
    for (const v of l) { const V = v.vel, s = Math.hypot(V.x, V.z); if (s < 3.2 || v === this.entering?.v || p.y > v.pos.y + v.dims.h - .3 || p.y + H < v.pos.y) continue; const m = .32 + s * .012; if (!this._over(v, p.x, p.z, m)) continue; const dx = p.x - v.pos.x, dz = p.z - v.pos.z, q = Math.hypot(dx, dz) || 1, c = (V.x - this.vel.x) * dx / q + (V.z - this.vel.z) * dz / q; if (c < 2.6) continue; this._hit(V.x, V.z, s, dx / q, dz / q, v, FREE.has(v.kind) ? .45 : 1); return; }
    for (const t of trains?.list ?? []) for (const w of t.cars ?? t.wagons ?? t.vehicles ?? [t]) { const o = w.object3d, q = w.pos ?? o?.position; if (!q || Math.abs(q.x - p.x) > 16 || Math.abs(q.z - p.z) > 16 || p.y > q.y + 3.2 || p.y < q.y - 1.5) continue; /* darunter: Unterführung */ const h = w.heading ?? o?.rotation?.y ?? 0, sp = Math.abs(w.speed ?? t.speed ?? 0); if (sp < 2) continue; const L = w.dims?.l ?? w.len ?? 24, c = Math.cos(h), s = Math.sin(h), dx = p.x - q.x, dz = p.z - q.z, u = dx * c - dz * s; if (Math.abs(u) > 1.9 || Math.abs(dx * s + dz * c) > L / 2 + .4) continue; const k = Math.sign(u) || 1, V = w.velocity; this._hit(V ? V.x * .4 : -s * sp * .4, V ? V.z * .4 : -c * sp * .4, sp * .6, c * k, -s * k, w, 1); return; }
  },
  _hit(vx, vz, s, nx, nz, v, k) { const { audio, cam, bus } = this.ctx; this.hitCd = 1.2; const f = Math.min(s, 22) * k; this._clearSoft(); this.vel.set(vx * .72 * k + nx * (1.5 + f * .16), 2.3 + f * .27, vz * .72 * k + nz * (1.5 + f * .16)); this.pos.y += .06; if (f > 4) this.ragdoll(clamp(.8 + f * .07, .9, 2.4)); else { this.stumble = .7; this.anim('stumble', { once: true }); } this.grounded = false; audio.play('thud', { pos: this.pos, vol: clamp(f * .08, .3, 1) }); cam.shake?.(clamp(f * .05, .15, .8)); this.say(pick(f > 4 ? HIT : AUA), 2.4); bus.emit('player:hit', { v, speed: s }); },
  _clearSoft() { this.climb = this.entering = null; if (this.mode === 'fall') { this.chute.reset(); this.mode = 'foot'; } },
  /** stehende und langsame Fahrzeuge sind Hindernisse */
  _blocks(r) { const p = this.pos; if (this.platform && !this.platform.auto) return; for (const v of this.cars ?? []) { if (FREE.has(v.kind) || v === this.platform?.vehicle || p.y > v.pos.y + v.dims.h - .35 || p.y + H < v.pos.y + .1 || v.solid === false) continue; const s = Math.sin(v.heading), c = Math.cos(v.heading), dx = p.x - v.pos.x, dz = p.z - v.pos.z, u = dx * c - dz * s, w = dx * s + dz * c, a = v.dims.w / 2 + r - .06, b = v.dims.l / 2 + r - .06, ou = a - Math.abs(u), ow = b - Math.abs(w); if (ou <= 0 || ow <= 0) continue; let nx, nz, o; if (ou < ow) { const k = Math.sign(u) || 1; nx = c * k; nz = -s * k; o = ou; } else { const k = Math.sign(w) || 1; nx = s * k; nz = c * k; o = ow; } p.x += nx * Math.min(o, .5); p.z += nz * Math.min(o, .5); const q = this.vel.x * nx + this.vel.z * nz; if (q < 0) { this.vel.x -= q * nx; this.vel.z -= q * nz; } this.wall ??= { nx, nz, vehicle: v }; } },

  // --- Einsteigen, Aussteigen ---
  /** Was tut F gerade? Liegt auf F etwas anderes (Laden, Spiel, Geschichte, siehe interact.js), dann nichts von hier */
  angebot() {
    const v = this.vehicle; if (!this.free) return null; if (v) return !this._darfAb(v) || v.sturzT > 0 /* fliegt gerade */ ? null : this.bremstAb ? { art: 'springen', text: { de: 'Abspringen' }, v } : { art: 'ab', text: runter(v), v };
    if (this.seat || this.entering || this.ctx.interact?.cur?.use) return null; const w = this.near ?? this.rollt; if (w) return { art: w === this.rollt ? 'winken' : w.driver || this._fremd(w) ? 'klauen' : 'auf', text: this._verb(w), v: w }; return this.besetzt ? { art: 'besetzt', text: { de: 'Anklopfen' }, v: this.besetzt } : null;
  },
  get bremstAb() { return !!this.runter?.v0; },
  /** gehört das Auto jemand anderem? Eigene, gekaufte, geliehene, die der Geschichte und schon einmal gefahrene nicht */
  _fremd(v) { const { vehicles, minigames, story } = this.ctx; if (!['car', 'truck', 'bus'].includes(v.kind) || v.mine || v.owned || v.gefahren || v === vehicles.own || minigames?.active) return false; for (const e of story?.szene?.fahrzeuge?.values?.() ?? []) if (e?.v === v) return false; return true; },
  _verb(v) { return this._fremd(v) ? { de: KLAU[v.type] ?? KLAU[v.kind] ?? 'Auto klauen' } : { bike: { de: 'Aufsteigen' }, moto: { de: 'Aufsteigen' }, boat: { de: 'An Bord gehen' } }[v.kind] ?? (v.type === 'pferd' ? { de: 'Aufsitzen' } : { de: 'Einsteigen' }); },
  _entry(dt) {
    const { input, ui } = this.ctx; if (!this.free || this.entering || this.tumble || this.climb || this.mode === 'chute' || this.mode === 'fall') { this.near = this.rollt = this.besetzt = null; this.prompt('use', null); return; }
    let F = input.pressed('use'); if (F && this.scan > .13 && this.stumble > 0) this.frueh = this.ctx.time.now + .8; /* gleich nach dem Sturz gedrückt: gilt, sobald die Figur steht */ if ((this.scan -= dt) < 0 || F && !this.near && this.scan < .13) { this.scan = .12; this._umschau(); } let a = this.angebot(); this.prompt('use', a?.text ?? null); const n = this.ctx.time.now; if (a?.art === 'auf' && n < this.frueh) { F = true; this.frueh = 0; } if (a?.art === 'winken') { this.eben = a; this.ebenT = n + .35; } else if (F && !a && n < this.ebenT && !this.eben.v.removed && this.eben.v.takeable && !this.ctx.interact?.cur?.use) a = this.eben; /* Das Auto war eben noch zu haben: Der Druck kam für das Auge rechtzeitig */ if (!a || !F) return;
    input.eat('use'); if (a.art === 'besetzt') { ui.toast(pick(BESETZT)); this.anim('wave', { once: true }); } else this._greif(a.v);
  },
  _tempo(v) { return this.ctx.traffic?.tempo?.(v) ?? Math.abs(v.speed ?? 0); },
  /** Was steht oder fährt in Reichweite? near: darf man nehmen und steht (fast). rollt: fährt vorbei und hält an, wenn man will. besetzt: Der steigt nicht aus. Was vor einem liegt, geht vor */
  _umschau() {
    const { vehicles: V, minigames, story, missionen, schwalbe: S } = this.ctx, p = this.pos, spiel = !!minigames?.active, s = Math.sin(this.heading), c = Math.cos(this.heading); let m = 1e9, b = null, M = 1e9, z = null;
    for (const v of V?.gap ? this.cars ?? [] : []) { if (v.enterable === false || v.driver === 'player' || v.sinking || this._tempo(v) >= 5 || Math.abs(v.pos.y - p.y) >= 4) continue; const g = V.gap(v, p.x, p.z), voll = v.driver === 'npc' && !v.takeable, ruf = v === S?.mine && S.eben > this.ctx.time.now && !spiel && !this.platform; /* eben hergepfiffen oder von ihr gestürzt: F gehört ihr, auch auf ein paar Schritte und neben einem Auto */ if (g > (spiel || voll || this.platform ? NAH : ruf || v.nachSturz /* wartet noch auf ihren Fahrer */ ? 7.5 : WEIT[v.kind] ?? NAH)) continue;
      const dx = v.pos.x - p.x, dz = v.pos.z - p.z, w = g + (v.driver ? 1 : 0) + Math.max(0, dx * s + dz * c) / (Math.hypot(dx, dz) || 1) * Math.min(2, g) - (ruf ? 12 : 0); if (w >= (voll ? M : m) || !this._dran(v)) continue; if (voll) { M = w; z = v; } else { m = w; b = v; } }
    this.near = b; this.rollt = b || spiel || this.platform || story?.active || missionen?.lauf || this.mode !== 'foot' ? null : this._rollend(s, c); this.besetzt = b || this.rollt ? null : z;
  },
  /** fahrendes Auto, das man anhalten kann: nah genug, nicht zu schnell, vor oder neben einem (Figur oder Blick), und es kommt in Laufweite zum Stehen */
  _rollend(s, c) {
    const { traffic, vehicles: V, cam } = this.ctx, p = this.pos, S = Math.sin(cam?.yaw ?? this.heading), C = Math.cos(cam?.yaw ?? this.heading); let b = null, m = 1e9; for (const q of traffic?.bremsweg ? traffic.cars : []) {
      const v = q.v, alt = v === this.rollt ? 1 : 0, u = this._tempo(v), dx = v.pos.x - p.x, dz = v.pos.z - p.z, d = Math.hypot(dx, dz) || 1; if (d > 18 || q.off || !v.takeable || v.enterable === false || u > ANHALT + alt || Math.abs(v.pos.y - p.y) > 2.5) continue; const g = V.gap(v, p.x, p.z); if (g > RUFWEIT + alt || g > 2.5 && Math.min(dx * s + dz * c, dx * S + dz * C) / d > .3 + alt * .3) continue;
      const w = traffic.bremsweg(u), D = Math.hypot(dx - Math.sin(v.heading) * w, dz - Math.cos(v.heading) * w), k = D + g * .5 - alt * 3; if (D > 14 + alt || k >= m) continue; m = k; b = v; } return b && this._dran(b) ? b : null;
  },
  /** kommt man heran, ohne durch eine Mauer zu greifen? Mitte, Bug oder Heck müssen in Brusthöhe frei liegen. Niedriges, Pfosten und Bäume stören nicht. */
  _dran(v) {
    const p = this.pos, w = this.ctx.world, l = v.dims.l / 2, X = v.pos.x - p.x, Z = v.pos.z - p.z; if (Math.abs(X) + Math.abs(Z) > l * 1.5 + v.dims.w + 15) return false; if (v.kind === 'boat' || !w.raycast || (this.ctx.vehicles.gap?.(v, p.x, p.z) ?? 9) < .35) return true;
    const G = this.durch ??= []; for (const k of [0, -.8, .8]) {
      const x = X + Math.sin(v.heading) * l * k, z = Z + Math.cos(v.heading) * l * k, y = v.pos.y + 1 - p.y - 1.1, d = Math.hypot(x, y, z) || 1, o = this.v1.set(p.x, p.y + 1.1, p.z), D = this.v2.set(x / d, y / d, z / d); let zu = false;
      for (let i = 0; i < 6; i++) { const h = w.raycast(o, D, d, { noTerrain: true }), c = h?.collider; if (!c) break; if (c.kind !== 'vehicle' && !(c.type === 'circle' && c.r < .75) && c.y1 >= p.y + 1.45 && !drueber(h, D)) { zu = true; break; } c.ghost = true; G.push(c); }
      while (G.length) G.pop().ghost = false; if (!zu) return true;
    } return false;
  },
  /** F auf ein Fahrzeug: Ein Auto im Verkehr hält an, dann läuft die Figur hin und steigt ein */
  _greif(v) {
    const npc = v.driver === 'npc'; if (npc) { const u = this._tempo(v); this.ctx.traffic?.anhalten?.(v); if (u > 3 && this.mode === 'foot') this.anim('wave', { once: true }); } this.prompt('use', null); if (!WEIT[v.kind] || this.mode !== 'foot' || this.platform) return this._startEnter(v); this.near = this.rollt = null; this.entering = { v, lauf: true, npc, t: 0, fest: 0, k: 0 };
  },
  /** Laufen bis zur Tür, außen um den Wagen herum. Fährt er noch, geht es dorthin, wo er stehen wird. Klappt es nicht, bleibt alles, wie es war */
  _hinlauf(dt) {
    const E = this.entering, v = E.v, p = this.pos, { input, traffic, vehicles, world } = this.ctx, u = this._tempo(v), w = E.npc ? traffic?.bremsweg?.(u) ?? 0 : 0, s = Math.sin(v.heading), c = Math.cos(v.heading), W = v.dims.w / 2, l = v.dims.l / 2, X = v.pos.x - s * w, Z = v.pos.z - c * w, z = clamp(v.seat?.z ?? 0, .4 - l, l - .4); E.t += dt;
    const ende = (rein) => { this.entering = null; this.vel.set(0, this.vel.y, 0); if (rein) this._startEnter(v); else if (E.npc) traffic?.weiterfahren?.(v); }, nah = () => u < 1.5 && vehicles.gap(v, p.x, p.z) <= NAH; if (v.removed || v.driver === 'player' || v.enterable === false || E.npc && v.driver !== 'npc' || input.pressed('back') || input.pressed('jump')) return ende(false); if (E.t > (E.npc ? 6 : 3.5) || E.t > 1.4 && v.dims.w < 1.1 && nah()) return ende(nah()); /* Zweirad zwischen Tafel und Wagen: nicht lange davor zappeln */
    const dx = p.x - X, dz = p.z - Z, q = dx * c - dz * s, r = dx * s + dz * c, an = (k) => { const a = k * (W + .42), x = v.pos.x + c * a + s * z, y = v.pos.z - s * a + c * z; return !world.collideCircle(x, y, .22, p.y + .05, 1.6, .5).hit && !this._occupied(x, y, p.y, v); };
    if (!E.k) E.k = Math.abs(q) > (v.dims.w < 1.1 ? .05 : W * .6) ? Math.sign(q) : (v.seat?.x ?? -1) > .1 ? 1 : -1; if (!E.sah && u < 1.5) { E.sah = true; if (!an(E.k) && an(-E.k)) E.k = -E.k; } // Tür auf der eigenen Seite, außer dort ist zu
    const vorn = Math.abs(r) > l + .1 && q * E.k < W + .3, falsch = !vorn && Math.abs(r) <= l + .1 && q * E.k < 0, a = falsch ? -E.k * (W + .55) : E.k * (W + (vorn ? .75 : .42)), b = falsch ? (Math.sign(r) || 1) * (l + .6) : vorn ? Math.sign(r) * (l + .45) : z, zx = X + c * a + s * b, zz = Z - s * a + c * b; let tx = zx - p.x, tz = zz - p.z, d = Math.hypot(tx, tz); if (!vorn && !falsch && d < 1.15 && u < 1.2) return ende(true); const U = E.um; if (U) { tx = U.x - p.x; tz = U.z - p.z; d = Math.hypot(tx, tz); if (d < .4) E.um = null; }
    const sp = !U && !vorn && !falsch && d < .5 ? 0 : Math.min(6.6, 2 + E.t * 14), x0 = p.x, z0 = p.z; this.vel.x = sp && tx / d * sp; this.vel.z = sp && tz / d * sp; this._move(dt, STEP); if (this.entering !== E) return; if (this.mode !== 'foot') return ende(false); const h = this.wall?.vehicle; if (h && h !== v && !E.um && (E.umN = (E.umN ?? 0) + 1) < 5) this._drumherum(E, h, zx, zz); const weg = Math.hypot(p.x - x0, p.z - z0); E.fest = sp && weg < sp * dt * .3 ? E.fest + dt : Math.max(0, E.fest - dt); if (E.fest > .12 && this.grounded && (E.hops ?? 0) < 3) { const L = this._ledge(tx / d, tz / d, 1.9, .6); if (L && !(this.cars ?? []).some((o) => this._over(o, L.x, L.z, .1))) { E.hops = (E.hops ?? 0) + 1; E.fest = 0; return this._climbUp(L); } } /* Hecke, Zaun: drüber */ if (E.fest > .45 && nah()) return ende(true); if (E.fest > 1) return ende(false);
    const fx = sp ? tx : -dx, fz = sp ? tz : -dz; this.heading += wrap(Math.atan2(-fx, -fz) - this.heading) * (1 - Math.exp(-14 * dt)); this._speed(Math.min(sp, weg / dt)); if ((this.stride += weg) > 1.4) { this.stride = 0; this._step(sp, false); }
  },
  /** Ein anderer Wagen steht im Weg: um das Ende herum, über das es kürzer ist */
  _drumherum(E, h, zx, zz) { const p = this.pos, s = Math.sin(h.heading), c = Math.cos(h.heading), q = (p.x - h.pos.x) * c - (p.z - h.pos.z) * s, W = h.dims.w / 2 + .5, a = Math.abs(q) > h.dims.w / 2 ? Math.sign(q) * W : clamp(q, -W, W); let m = 1e9; for (const k of [-1, 1]) { const b = k * (h.dims.l / 2 + .55), x = h.pos.x + c * a + s * b, z = h.pos.z - s * a + c * b, w = Math.hypot(x - p.x, z - p.z) + Math.hypot(zx - x, zz - z) + (this._occupied(x, z, p.y, h) ? 6 : 0); if (w < m) { m = w; E.um = { x, z }; } } },
  _startEnter(v) { const p = this.pos, s = Math.sin(v.heading), c = Math.cos(v.heading), u = (p.x - v.pos.x) * c - (p.z - v.pos.z) * s, narrow = v.dims.w < 1.1 || WEIT[v.kind] && Math.abs(u) > v.dims.w / 2 - .1, k = narrow ? Math.sign(u) || -1 : (v.seat?.x ?? -1) > .1 ? 1 : -1, a = k * (v.dims.w / 2 + .32), z = v.seat?.z ?? 0; let x = v.pos.x + c * a + s * z, Z = v.pos.z - s * a + c * z; if (v.kind === 'boat' || Math.hypot(x - p.x, Z - p.z) > 3.4 || this.ctx.world.collideCircle(x, Z, .25, p.y, 1.6, .5).hit) { x = p.x; Z = p.z; } const d = Math.hypot(x - p.x, Z - p.z); this.entering = { v, t: 0, dur: clamp(d / 5.2, .06, .55), x0: p.x, z0: p.z, x, z: Z, h: v.dims.w < 1.1 ? v.heading : v.heading - k * Math.PI / 2 * -1 }; this.vel.set(0, 0, 0); this.prompt('use', null); },
  _approach(dt) { const E = this.entering, p = this.pos; if (E.lauf) return this.climb ? this._climbing(dt) : this._hinlauf(dt); if (this._tempo(E.v) > 6 || Math.abs(E.v.pos.x - E.x) > E.v.dims.l + 3) { this.entering = null; return; } E.t += dt; const t = Math.min(1, E.t / E.dur), e = ease(t); p.x = E.x0 + (E.x - E.x0) * e; p.z = E.z0 + (E.z - E.z0) * e; if (this.mode === 'foot') { p.y = Math.max(p.y - 3 * dt, this.ctx.world.ground(p.x, p.z, p.y + .1).y); this._speed(t < .9 ? 4 : 0); } const h = t < .6 && E.dur > .15 ? Math.atan2(-(E.x - E.x0), -(E.z - E.z0)) : E.h; this.heading += wrap(h - this.heading) * (1 - Math.exp(-16 * dt)); if (t >= 1) { this.entering = null; this.enter(E.v); } },
  /** sofort in ein Fahrzeug setzen (Figur gleitet in 0,35 s auf den Sitz) */
  enter(v) {
    if (!v || this.vehicle === v) return false; const { bus, audio } = this.ctx; if (this.vehicle) this.exit(true, true); this._clear(); this.held = this.off = false; this.from = (this.from ?? this.pos.clone()).copy(this.object3d.position); this.fromQ = (this.fromQ ?? this.object3d.quaternion.clone()).copy(this.object3d.quaternion); this.seatT = this.from.distanceTo(v.pos) < 9 + v.dims.l ? 0 : 1;
    this.vehicle = v; this.mode = 'vehicle'; v.driver = 'player'; v.gefahren ||= v.exitable !== false; /* als Fahrgast in Bus und Taxi nicht */ this.near = this.rollt = this.besetzt = null; this.grounded = false; this.vehT = 0; this.object3d.scale.setScalar(1); this.anim(pose(v)); this.pos.copy(v.pos); this.vel.copy(v.vel); this.heading = v.heading; if (['car', 'truck', 'bus', 'plane', 'heli'].includes(v.kind)) audio.play('door', { pos: v.pos, vol: .6 }); else audio.play(v.kind === 'boat' ? 'wood' : 'metal', { pos: v.pos, vol: .3 }); bus.emit('player:enter', { v, vehicle: v, type: v.type }); return true;
  },
  /** aussteigen; force = immer und ohne Schwung, auch ohne freie Seite */
  exit(force = false, quiet = false) {
    const v = this.vehicle; if (!v) return false; const { world, bus, audio } = this.ctx, s = Math.sin(v.heading), c = Math.cos(v.heading), w = v.dims.w / 2, l = v.dims.l / 2, sp = Math.hypot(v.vel.x, v.vel.z), boat = v.kind === 'boat', baseY = v.pos.y, side = (v.seat?.x ?? -1) > .1 ? 1 : -1, sz = v.seat?.z ?? 0; let best = null, high = !boat && baseY - world.ground(v.pos.x, v.pos.z, baseY + 1).y > 4;
    if (!high) { const T = [[side * (w + .55), sz], [-side * (w + .55), sz], [side * (w + .55), sz + l * .5], [-side * (w + .55), sz + l * .5], [0, l + .6], [0, -l - .6]]; if (boat) for (const r of [1.6, 2.8, 4.2]) for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; T.push([Math.sin(a) * (w + r), Math.cos(a) * (l + r)]); }
      let wet = null; for (const [a, b] of T) { const x = v.pos.x + c * a + s * b, z = v.pos.z - s * a + c * b, g = world.ground(x, z, baseY + (boat ? 2.4 : .6), .6), y = g.y, lv = waterAt(world, x, z), water = lv != null && lv - y > 1.1; if (water) { wet ??= { x, y: lv - .9, z, water: true }; continue; } if (Math.abs(y - baseY) > (boat ? 3.2 : 2.2) || world.collideCircle(x, z, R, y + .02, H, .5).hit || (this.cars2 = this._occupied(x, z, y, v))) continue; best = { x, y, z }; break; } best ??= wet; }
    if (!best) { if (high) best = { x: v.pos.x + c * side * (w + .9), y: baseY, z: v.pos.z - s * side * (w + .9), air: true }; else best = { x: v.pos.x, y: baseY + v.dims.h + .05, z: v.pos.z }; }
    this.vehicle = null; if (v.driver === 'player') v.driver = null; if (v.controls && !quiet) Object.assign(v.controls, { throttle: 0, steer: 0, up: 0, boost: 0, horn: false }); this.mode = 'foot'; this._clear(); const y0 = this.object3d.position; this.exitFrom = quiet ? null : { x: y0.x - best.x, y: clamp(y0.y - best.y, -1.5, 1.5), z: y0.z - best.z, t: 1 }; if (force) this.exitFrom = null;
    this.pos.set(best.x, best.y, best.z); this.heading = v.heading; this.object3d.rotation.order = 'YXZ'; this.object3d.scale.setScalar(1); this.vel.set(0, 0, 0); this.grounded = !best.air && !best.water; this.topY = this.pos.y; this.last.copy(this.pos); this.hitCd = 1; this.scan = .7; this.near = null; this.level = null; this.wx = null;
    if (!force) { if (best.air || sp > 6.5) { this.vel.copy(v.vel); if (best.air) { this.topY = baseY; if (baseY - world.height(best.x, best.z) > 14) { this.chute.top = baseY; this.chute.fall(); } else { this.grounded = false; this.ballistic = true; } } else { this.vel.multiplyScalar(.85); this.vel.y = 1.6; this.grounded = false; this.ragdoll(1 + sp * .04); this.say({ de: 'Im Film sieht das eleganter aus.' }); } } else if (['car', 'truck', 'bus', 'plane', 'heli'].includes(v.kind)) audio.play('door', { pos: v.pos, vol: .6 }); }
    bus.emit('player:exit', { v, vehicle: v, type: v.type }); return true;
  },
  /** vom Moped geflogen: Die Figur steht dort auf, wo sie hingerollt ist, und muss selbst wieder aufsteigen */
  abgeworfen(x, y, z, h) { if (!this.vehicle) return; const F = this.runter && !this.runter.v0; /* im Flug gedrückt: will wieder rauf */ this.exit(true, true); this.frueh = F ? this.ctx.time.now + 1.3 : 0; const o = this.object3d; this.pos.set(x, y, z); this.heading = h ?? this.heading; this.topY = y; this.last.copy(this.pos); o.position.copy(this.pos); o.rotation.set(0, this.heading, 0, 'YXZ'); this.stumble = .5; this.scan = .5; },
  _occupied(x, z, y, self) { for (const v of this.ctx.vehicles?.list ?? []) if (v !== self && v.dims && Math.abs(v.pos.x - x) < 14 && Math.abs(v.pos.z - z) < 14 && Math.abs(v.pos.y - y) < 3 && this._over(v, x, z, .3)) return true; return false; },
  _riding(dt) {
    const v = this.vehicle, { vehicles } = this.ctx; this.pos.copy(v.pos); this.vel.copy(v.vel); this.heading = v.heading; this.vehT += dt; this.level = null; if (vehicles?.list && v.disposed) return void this.exit(true);
    if (this._absteigen(v, dt)) return; this._bounds(v.pos, v);
  },
  /** Darf man hier runter? Nach einem Sturz sitzt man erst wieder auf, F gilt so lange als gemerkt */
  _darfAb(v) { return this.free && (this.canExit ?? !this.ctx.minigames?.active) && (v.exitable !== false || v.sturzT > 0); },
  /** F im Sattel und am Steuer. Langsam: sofort runter. Schnell: bremst von allein (gut 2 s, Lenken geht weiter), dann runter; noch mal F springt ab, neues Gas fährt weiter. Boot, Flugzeug, Pferd: immer sofort */
  _absteigen(v, dt) {
    const { input } = this.ctx, darf = this._darfAb(v); let r = this.runter; if (!darf) { if (r) { this.runter = null; input.bremse = 0; } return false; } const u = Math.hypot(v.vel.x, v.vel.z), bereit = this.vehT > .5 && v.exitable !== false, gleich = u <= LANGSAM || !WEIT[v.kind] || v.auto || v.kinematic || v.sinking > 0;
    if (input.pressed('use')) { input.eat('use'); if (this.vehT < .5 && v.exitable !== false) return false; /* Wer beim Einsteigen zweimal drückt, will nicht gleich wieder raus */ if (r?.v0) { this.exit(); return true; } r = this.runter ??= { t: 0, ges: 0, v0: 0, gas: true }; } if (!r || !bereit) return false; if (!r.v0) { if (gleich) { this.exit(); return true; } r.v0 = u; }
    const g = Math.max(input.axis('throttle', true), input.axis('y', true)); if (g < .3) r.gas = false; else if (!r.gas && g > .5) { this.runter = null; input.bremse = 0; return false; } // Gas, das beim Drücken schon lag, zählt nicht
    r.ges += dt; if (u < 1.2 || r.t > 2.5 || r.ges > 5) { this.exit(); return true; } input.bremse = v.speed < -.5 ? 1 : -1; if (v.wheelsOnGround === 0) { r.v0 = u; r.t = 0; return false; } r.t += dt; const soll = Math.max(1, r.v0 + (1 - r.v0) * r.t / 2.2); if (u > soll) { v.vel.x *= soll / u; v.vel.z *= soll / u; } return false;
  },
  /** Figur auf dem Sitz halten */
  _seated(dt) {
    const v = this.vehicle, o = this.object3d, m = v.object3d; m.updateWorldMatrix(true, false); this.pos.copy(v.pos); const p = this.v1.copy(v.seat ?? this.v2.set(0, 0, 0)).applyMatrix4(m.matrixWorld), q = m.getWorldQuaternion(this.q1), ctl = this.person.ctl; if (this.animName === 'drive') { p.addScaledVector(this.v2.set(0, 1, 0).applyQuaternion(q), -SIT); if (ctl) ctl.steer = damp(ctl.steer ?? 0, v.controls?.steer ?? 0, 9, dt); } if (v.seatHeading) q.multiply(this.q2.setFromAxisAngle(this.up, v.seatHeading));
    if (this.seatT < 1) { this.seatT = Math.min(1, this.seatT + dt / .35); const e = ease(this.seatT); o.position.lerpVectors(this.from, p, e); o.position.y += Math.sin(Math.PI * e) * .25; o.quaternion.slerpQuaternions(this.fromQ, q, e); } else { o.position.copy(p); o.quaternion.copy(q); }
  },

  // --- Darstellung ---
  _place(dt) {
    const o = this.object3d, p = this.pos, T = this.tumble; this.yOff *= Math.exp(-13 * dt); this.squashV += (-this.squash * 210 - this.squashV * 17) * dt; this.squash = clamp(this.squash + this.squashV * dt, -.22, .16); const sq = this.squash;
    if (T) { const a = T.lie ? (T.a0 ?? 0) * (1 - ease(Math.min(1, T.lie))) : T.a, up = T.up ? 1 : 0, lie = Math.abs(Math.sin(a)), h = .22 + (.9 - .22) * (1 - lie * (this.grounded ? 1 : .4)); this.e1.set(a, this.heading, T.side * .35 * (1 - up) * lie); this.q1.setFromEuler(this.e1); this.v1.set(0, .9, 0).applyQuaternion(this.q1); o.quaternion.copy(this.q1); o.position.set(p.x - this.v1.x, p.y + h - this.v1.y, p.z - this.v1.z); o.scale.setScalar(1); return; }
    this.butt = damp(this.butt ?? 0, this.slide && this.animName === 'sit' ? .34 : 0, 14, dt); let x = p.x, y = p.y + this.yOff - this.butt, z = p.z, rx = this.pitch, rz = this.lean; if (this.mode === 'fall' || this.mode === 'chute') { const C = this.chute, f = this.mode === 'fall'; rx = -C.tilt * (f ? 1 : .5); rz = C.bank * (f ? 1 : 1.1); }
    const E = this.exitFrom; if (E) { E.t -= dt / .32; if (E.t <= 0) this.exitFrom = null; else { const k = ease(E.t); x += E.x * k; y += E.y * k + Math.sin(Math.PI * k) * .15; z += E.z * k; } }
    if ((rx || rz) && (this.mode === 'fall' || this.mode === 'chute')) { this.e1.set(rx, this.heading, rz); this.v1.set(0, .95, 0).applyEuler(this.e1); x -= this.v1.x; y += .95 - this.v1.y; z -= this.v1.z; } o.rotation.set(rx, this.heading, rz, 'YXZ'); o.position.set(x, y, z); o.scale.set(1 - sq * .5, 1 + sq, 1 - sq * .5);
  },

  // --- Treten ---
  kick() {
    const { audio } = this.ctx, p = this.pos, a = Math.sin(this.heading), c = Math.cos(this.heading); if (this.kickT > this.ctx.time.now) return null; this.kickT = this.ctx.time.now + .42; const b = this.props.target(p.x, p.y, p.z, -a, -c, 1.6);
    this.anim('kick', { once: true, speed: 2.1 }); if (!b) audio.play('whoosh', { pos: p, vol: .25, rate: 1.3 }); this.shot = { b, t: .13 }; return b;
  },
  _shoot(b) {
    const { audio, cam, bus, furniture } = this.ctx, p = this.pos, V = Math.hypot(this.vel.x, this.vel.z); if (!b) { const x = p.x - Math.sin(this.heading) * .7, z = p.z - Math.cos(this.heading) * .7; if (furniture?.knock?.(x, z, .55, -Math.sin(this.heading) * 4, -Math.cos(this.heading) * 4)) { audio.play('clank', { pos: p, vol: .5 }); cam.shake?.(.1); } return; }
    if (Math.hypot(b.x - p.x, b.z - p.z) > 2.4) return; const yaw = cam?.yaw ?? this.heading, m = b.prop?.mass ?? 1, k = (8.5 + V * 1.1) / m, aim = Math.abs(wrap(yaw - this.heading)) < 1.2 ? yaw : this.heading; b.vx = -Math.sin(aim) * k; b.vz = -Math.cos(aim) * k; b.vy = (3.4 - clamp((cam?.pitch ?? .2) - .2, -.5, .5) * 5) / m; b.rest = false; if (b.prop) b.prop.sleep = 0; audio.play('ball', { pos: p, vol: .8, rate: .85 }); cam.shake?.(.08); bus.emit('player:kick', { ball: b });
  },

  // --- Weltrand und Rettung ---
  _bounds(p, v) {
    const air = v && (v.kind === 'plane' || v.kind === 'heli'), m = air ? 160 : v ? 70 : 40; if (this.turning || p.x > X0 + m && p.x < X1 - m && p.z > Z0 + m && p.z < Z1 - m) return; const V = v ? v.vel : this.vel, out = (p.x <= X0 + m && V.x < 0) || (p.x >= X1 - m && V.x > 0) || (p.z <= Z0 + m && V.z < 0) || (p.z >= Z1 - m && V.z > 0); const far = p.x < X0 + m - 25 || p.x > X1 - m + 25 || p.z < Z0 + m - 25 || p.z > Z1 - m + 25; if (!out && !far) return;
    this.turning = true; const { ui, cam } = this.ctx; ui.toast(pick(EDGE)); ui.fade(true, 260).then(() => {
      const M = m + (air ? 260 : v ? 45 : 8), x = clamp(p.x, X0 + M, X1 - M), z = clamp(p.z, Z0 + M, Z1 - M), h = Math.atan2(x, z); // Blick zur Stadtmitte
      if (v && this.vehicle === v) { const sp = Math.hypot(v.vel.x, v.vel.z), y = air ? v.pos.y : null; if (v.place) v.place(x, z, h, y ?? undefined); else if (v.teleport) v.teleport(x, z, h, y ?? undefined); else { v.pos.set(x, y ?? (v.kind === 'boat' ? v.pos.y : this.ctx.world.ground(x, z).y), z); v.heading = h; v.object3d.position.copy(v.pos); } const k = air ? sp : sp * .4; v.vel.set(-Math.sin(h) * k, air ? 0 : v.vel.y, -Math.cos(h) * k); if ('speed' in v) try { v.speed = k; } catch { /* nur lesbar */ } }
      else if (this.mode === 'chute' || this.mode === 'fall') { this.pos.x = x; this.pos.z = z; this.heading = h; this.vel.x = -Math.sin(h) * 6; this.vel.z = -Math.cos(h) * 6; } else { this.pos.x = x; this.pos.z = z; this.pos.y = Math.max(this.pos.y, this.ctx.world.height(x, z)); this.heading = h; this.vel.set(-Math.sin(h) * 2, 0, -Math.cos(h) * 2); }
      cam?.snap?.(); return ui.fade(false, 320); }).finally(() => { this.turning = false; });
  },
  _rescue() { const s = this.safe; this.teleport(s.x, s.z, this.heading, Number.isFinite(s.y) ? s.y : undefined); this.ctx.ui.toast({ de: 'Hoppla, durch die Welt gefallen. Kommt vor. Weiter.' }); },
};
const KLAU = { polizei: 'Streifenwagen klauen', amg: 'Sportlimousine klauen', traktor: 'Traktor klauen', truck: 'Laster klauen', bus: 'Bus klauen' };
/** Beschriftung für F im Fahrzeug */
function runter(v) { return { de: v.kind === 'moto' || v.kind === 'bike' || v.type === 'pferd' ? 'Absteigen' : v.kind === 'boat' ? 'Von Bord gehen' : 'Aussteigen' }; }
/** Haltung auf dem Sitz; v.pose geht vor. Bei 'drive' ist v.seat die Hüfte, sonst der Punkt unter den Füßen (Ursprung der Figur). */
function pose(v) { return v.pose ?? v.def?.pose ?? { bike: 'bike', moto: 'moped' }[v.kind] ?? (v.type === 'pferd' ? 'ride' : 'drive'); }
