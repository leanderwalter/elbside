// Kamera: Verfolger mit Kollision, Weit-, Ich-Ansicht, im Fahrzeug auch von oben und von vorn (SICHT), Fahrzeuge, Schütteln, Fremdführung mit weichem Übergang, Fotomodus (P).
// yaw = Blickrichtung wie heading (0 = Norden, positiv = Westen), pitch > 0 = Kamera steht höher und blickt hinab.
//   override(fn(camera, dt) | null, {blend: s})  fremde Führung; fn sieht immer ihre eigene letzte Lage. Weit entfernte Bilder werden hart geschnitten.
//   Fahrzeuge dürfen mitgeben: camRange (Abstand), camY (Drehpunkt über pos), camPitch, eye {x,y,z} (Ich-Ansicht)
//   shake(0..1) (mal settings.shake 0..1; ohne Angabe 1, bei „Bewegung reduzieren“ im Betriebssystem .3), setFov(grad|null), snap() (ohne Übergang hinter die Figur), lookTo(yaw, pitch), zoom (Mausrad), follow (bool: folgt Fahrzeugen von selbst), photo (Fotomodus an)
import { waterAt } from './water.js';
import { drueber, schirme, stand, unterSchirm, unterTuch } from './sicht.js';
import { Drinnen } from './drinnen.js';
const TAU = Math.PI * 2, wrap = (a) => a - TAU * Math.round(a / TAU), clamp = (v, a, b) => v < a ? a : v > b ? b : v, K = (k, dt) => 1 - Math.exp(-k * dt), ease = (t) => t * t * (3 - 2 * t), misch = (a, b, t) => a + (b - a) * t;
const MODES = ['third', 'far', 'first'], FAHRT = ['third', 'far', 'oben', 'vorn', 'first'];
/** Ansichten im Fahrzeug: w = Winkel zur Fahrtrichtung, ab = Abstand (mal), neig = Neigung (ohne: basePitch), vor = [Vorausschau höchstens, je m/s], hang = wie die Neigung am Berg mitgeht */
const SICHT = { third: { w: 0, ab: 1, vor: [3, .055], hang: 1 }, far: { w: 0, ab: 1.75, vor: [3, .055], hang: 1 }, oben: { w: 0, ab: 2.1, neig: 1.16, vor: [8, .3], hang: 0 }, vorn: { w: Math.PI, ab: 1.6, neig: .56, vor: [9, .42], hang: -1 } };
const EYE = { drive: .74, bike: 1.6, moped: 1.55, scooter: 1.68, idle: 1.63, row: 1.05, paddle: 1.05, sit: 1.2, ride: 2.05 }; // Augenhöhe über v.seat je Haltung; v.eye {x,y,z} geht vor
const OFF = [[0, 0], [.26, 0], [-.26, 0], [0, .24], [0, -.2]]; // Fühler um die Kamera

export default {
  id: 'cam', yaw: 0, pitch: .2, mode: 'third', zoom: 1, follow: true, photo: null, fn: null, az: 0,
  init(ctx) {
    // ctx.photo: wahr, solange P dem Fotomodus gehört. Sonst (Minispiel, Filmszene) knipst das Telefon der Oberfläche.
    Object.defineProperty(ctx, 'photo', { configurable: true, enumerable: false, get: () => !!this.photo || !ctx.minigames?.active && !this.fn });
    const { THREE, bus, canvas, input, query } = ctx, V = THREE.Vector3; this.ctx = ctx; this.f = new V(); this.t = new V(); this.o = new V(); this.d = new V(); this.p = new V(); this.r = new V(); this.off = new V(); this.la = new V(); this.e = new THREE.Euler(0, 0, 0, 'YXZ'); this.q = new THREE.Quaternion(); this.q2 = new THREE.Quaternion(); this.raw = { p: new V(), q: new THREE.Quaternion(), fov: 60 }; this.from = { p: new V(), q: new THREE.Quaternion(), fov: 60 }; this.blend = 0; this.blendT = 1;
    Object.assign(this, { dist: 4, len: 4, trauma: 0, fov: ctx.settings.fov, fovSet: null, quiet: 9, turn: 0, kick: 0, eyeY: 0, bob: 0, tick: 0, holdC: 0, lvl: null, gh: [], wh: [1e9, 1e9, 1e9, 1e9, 1e9], sh: .34, voraus: 1, haus: null, hs: 0, drin: new Drinnen(ctx), naht: new V(), nahtN: 0, steil: 0, steilT: 0, steilW: .95, eng: 0, knick: 0, ziel: 0, sonne: [], sv: new V(), need: true, roll: 0 });
    canvas.addEventListener('click', () => { if (ctx.playing && !ctx.paused && !ctx.ui.isOpen?.() && !this.photo && !this.busy()) this.fang(); });
    // Esc beendet zuerst den Fotomodus. Das Menü lauscht selbst auf die Taste, darum vor ihm
    addEventListener('keydown', (e) => { if (!this.photo || !input.bind.pause.k.includes(e.code)) return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) this.photoOff(); }, true);
    bus.on('play', () => { if (!query.has('test') && !this.busy()) this.fang(); }); bus.on('player:teleport', () => this.snap());
    bus.on('player:exit', () => { this.schwenk = null; if (this.mode === 'oben' || this.mode === 'vorn') this.mode = 'third'; });
    for (const n of ['player:enter', 'player:exit']) bus.on(n, () => { if (!this.fn) { this.off.copy(this.f).sub(this.target()); this.f.copy(this.t); if (this.off.lengthSq() > 900) this.off.set(0, 0, 0); this.quiet = Math.max(this.quiet, .6); this.vh = ctx.player.heading; } });
    bus.on('settings', ({ k }) => { if (k === 'fov' && !this.fn) this.need = true; });
  },
  /** Maus fangen, nie bei Bedienung mit dem Finger: mit gefangenem Zeiger kommt jedes Tippen bei 0,0 an */
  fang() { const { input, touch } = this.ctx; if (!input.finger && !touch?.on) input.lock(); },
  /** ein Minispiel braucht den Mauszeiger oder führt die Kamera selbst */
  busy() { const { minigames, player } = this.ctx; return !!(minigames?.active && (this.fn || player.locked)); },
  override(fn, o = {}) {
    const c = this.ctx.camera, had = this.fn; if (!fn && !had) return; const s = this.from; s.p.copy(c.position); s.q.copy(c.quaternion); s.fov = c.fov;
    if (fn && !had) { this.raw.p.copy(c.position); this.raw.q.copy(c.quaternion); this.raw.fov = this.fovSet ?? this.ctx.settings.fov; } this.fn = fn || null; const b = o.blend ?? (fn ? had ? 0 : .5 : .6); this.blend = b > 0 ? 1 : 0; this.blendT = Math.max(.01, b); this.cutTest = true; if (!fn) { c.up.set(0, 1, 0); this.snap(true); }
  },
  shake(s = .3) { s *= this.wackeln(); if (!(s > 0)) return; this.trauma = Math.min(1, Math.max(this.trauma, s * .35) + s * .75); },
  wackeln() { const w = this.ctx.settings.shake; if (w != null) return clamp(+w || 0, 0, 1); return this.ruhig ??= globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ? .3 : 1; },
  setFov(f) { this.fovSet = f ?? null; },
  lookTo(yaw, pitch) { if (yaw != null) this.yaw = wrap(yaw); if (pitch != null) this.pitch = pitch; this.quiet = 0; this.schwenk = null; },
  /** sofort hinter die Figur; keep = Blickrichtung behalten */
  snap(keep) { const p = this.ctx.player; if (!p) return; this.schwenk = null; if (!keep) { const S = this.sicht(); this.yaw = wrap(p.heading + S.w); this.pitch = S.neig ?? .2; } this.off.set(0, 0, 0); this.f.copy(this.target()); this.la.set(0, 0, 0); this.len = this.dist = this.wish(); this.vh = p.heading; this.turn = 0; this.hard = true; this.alt = null; this.naht.set(0, 0, 0); this.nahtN = 0; },

  // --- Ziel und Abstand ---
  /** Punkt, um den sich die Kamera dreht */
  target() {
    const { player: p } = this.ctx, v = p.vehicle, t = this.t; if (v) return t.set(v.pos.x, v.pos.y + (v.camY ?? v.dims.h * .72 + .45), v.pos.z);
    const h = p.mode === 'swim' ? 1.62 : p.mode === 'chute' ? 2.6 : p.mode === 'fall' ? 1 : p.tumble ? .8 : p.seat ? 1.15 : 1.52; return t.set(p.pos.x, p.pos.y + h, p.pos.z);
  },
  /** gültige Ansicht; zu Fuß und mit der Waffe im Sattel nur nah oder weit */
  sicht() { const v = this.ctx.player.vehicle; return SICHT[v && !(this.ctx.waffe?.an && v.kind === 'moto') || this.mode === 'far' ? this.mode : 'third'] ?? SICHT.third; },
  /** nächste Ansicht. Im Fahrzeug schwenkt die Kamera in einem Bogen hinüber (auto), nur in die Ich-Ansicht wird geschnitten */
  wechsle(m) {
    const { player: p, audio, bus } = this.ctx, v = p.vehicle, hart = m === 'first' || this.mode === 'first'; this.mode = m; this.quiet = 9; this.schwenk = null;
    if (m === 'first') { this.yaw = p.heading; this.pitch = 0; } else if (v) { const S = this.sicht(), a = hart ? 0 : wrap(this.yaw - v.heading); this.schwenk = { t: 0, a, d: wrap(S.w - a), p: this.pitch, q: S.neig ?? this.basePitch(v) }; } else this.pitch = Math.max(this.pitch, .16);
    if (hart) this.hard = true; audio.play('click', { vol: .3 }); bus.emit('cam:mode', m);
  },
  /** Wer im Fahrzeug den Blick selbst nach vorn herumdreht, behält die Vordersicht, bis er zurückdreht oder die Ansicht wechselt. dreh = eben gedrehter Winkel */
  herum(dreh) {
    const v = this.ctx.player.vehicle; if (!v || v.kind === 'plane' || v.kind === 'heli' || this.ctx.waffe?.an || this.mode === 'first') return;
    const jetzt = Math.abs(wrap(this.yaw - v.heading)), vorher = Math.abs(wrap(this.yaw + dreh - v.heading)); if (vorher <= 2.1 && jetzt > 2.1) this.mode = 'vorn'; else if (this.mode === 'vorn' && vorher >= 1.1 && jetzt < 1.1) this.mode = 'third';
  },
  wish() {
    const p = this.ctx.player, v = p.vehicle, far = this.mode === 'far', sp = Math.min(60, v ? Math.abs(v.speed ?? 0) : Math.hypot(p.vel?.x ?? 0, p.vel?.z ?? 0)); if (!v) return ({ chute: 9.5, fall: 5.2, swim: 4.6 }[p.mode] ?? (p.tumble ? 4.6 : 3.7 + (p.sprinting ? .5 : 0))) * (far ? 1.9 : 1);
    const l = v.dims.l, d = v.camRange ?? v.def?.cam?.[0] ?? { bike: 4.4, moto: 4.6, boat: l * (l > 14 ? .85 : .95) + 5, plane: l * .9 + 6.5, heli: l * .8 + 7 }[v.kind] ?? (/ballon/.test(v.type) ? 24 : l * .95 + 2.4); return (d + sp * (v.kind === 'plane' ? .05 : .035)) * this.sicht().ab;
  },
  basePitch(v) { return this.ctx.waffe?.an && v.kind === 'moto' ? .06 : v.camPitch ?? { plane: .16, heli: .24, boat: v.dims.l > 14 ? .34 : .24, bike: .2, moto: .19, bus: .24, truck: .24 }[v.kind] ?? .2; },

  frame(real) {
    const { input, ui, player, minigames, playing, paused, settings } = this.ctx; if (input.locked && (ui.isOpen?.() || paused || input.finger)) input.unlock(); if (this.photo) return this.photoFrame(real); if (!playing || paused || ui.isOpen?.()) return;
    if (input.pressed('photo') && !minigames?.active && !this.fn) return this.photoOn();
    // C wechselt die Ansicht (kurz tippen; im Hubschrauber ist Halten „sinken“)
    if (input.down('camera')) this.holdC += real; else { if (this.holdC > 0 && this.holdC < .3 && !this.fn) { const M = player.vehicle ? FAHRT : MODES; this.wechsle(M[(M.indexOf(this.mode) + 1) % M.length]); } this.holdC = 0; }
    if (!this.fn && input.wheel) this.zoom = clamp(this.zoom * (1 + Math.sign(input.wheel) * .1), .55, 2.4);
    if (this.fn || player.locked && minigames?.active) return; let lx = input.look.x, ly = input.look.y; if (this.ctx.waffe?.an && !player.vehicle && (input.lastDevice !== 'gamepad' || input.klein)) { /* mit der Waffe: Was Maus und Trackpad in Stößen melden, verteilt sich auf zwei, drei Bilder. Nichts geht verloren */ const g = this.gl ??= { x: 0, y: 0 }, q = K(input.klein ? 16 : 55, real); g.x += lx; g.y += ly; lx = g.x * q; ly = g.y * q; g.x -= lx; g.y -= ly; if (Math.abs(g.x) + Math.abs(g.y) < .05) g.x = g.y = 0; } else if (this.gl) this.gl.x = this.gl.y = 0; /* der Stick ist darin schon nach Zeit gerechnet (input.js, update) */
    if (lx || ly) { const s = .0024 * settings.sens * (this.fov / 60) * (this.aim && !this.ctx.waffe?.an ? .6 : 1 - .22 * this.az) * (this.ctx.waffe?.an ? this.ctx.waffe.z?.zaeh ?? 1 : 1) * (this.arm && !this.aim && !this.ctx.waffe.z?.ziel ? input.finger || input.lastDevice === 'gamepad' ? 1.5 : 1.25 : 1) /* mit der Waffe flott herum, solange der Blick an niemandem klebt */; this.yaw = wrap(this.yaw - lx * s); this.pitch = clamp(this.pitch + ly * s * (settings.invertY ? -1 : 1), this.mode === 'first' ? -1.35 : -.75, 1.35); this.herum(lx * s); if (Math.abs(lx) + Math.abs(ly) > 1.5) { this.quiet = 0; this.schwenk = null; } } this.quiet += real;
  },

  late(dt) {
    const ctx = this.ctx, { camera: c } = ctx; if (this.photo) return; if (!(dt > 0)) dt = 0; const real = dt ? Math.max(0, Math.min(.05, ctx.time.real)) : 0; if (!Number.isFinite(this.f.x + this.f.y + this.f.z + this.len + this.dist + this.fov)) { this.fov = ctx.settings.fov; this.snap(true); } this.trauma = Math.max(0, this.trauma - real * 1.5);
    if (this.fn) { const r = this.raw; c.position.copy(r.p); c.quaternion.copy(r.q); if (c.fov !== r.fov) { c.fov = r.fov; c.updateProjectionMatrix(); } const n = c.near; if (n !== .15) { c.near = .15; c.updateProjectionMatrix(); } try { this.fn(c, dt); } catch (e) { console.error('[kamera]', e); this.override(null); return; } r.p.copy(c.position); r.q.copy(c.quaternion); r.fov = c.fov; ctx.player.camHidden = false; this.mix(c, real); this.quake(c, .6); return; }
    this.play(c, real, dt); this.mix(c, real); this.ctx.waffe?.nachKamera?.();
  },
  /** weicher Übergang von der letzten Lage */
  mix(c, dt) { if (this.blend <= 0) return; const s = this.from; if (this.cutTest) { this.cutTest = false; if (s.p.distanceTo(c.position) > 70) { this.blend = 0; return; } } this.blend = Math.max(0, this.blend - dt / this.blendT); const k = ease(this.blend); if (k <= 0) return; c.position.lerp(s.p, k); c.quaternion.slerp(s.q, k); const f = c.fov + (s.fov - c.fov) * k; if (Math.abs(f - c.fov) > .01) { c.fov = f; c.updateProjectionMatrix(); this.need = true; } },
  quake(c, k = 1) { const s = this.trauma * this.trauma * k; if (s < .0005) return; const t = this.ctx.time.now * 27 + 3, n = (a) => Math.sin(t * a) * .6 + Math.sin(t * a * 1.73 + a * 5) * .4; c.rotateX(n(1.1) * s * .045); c.rotateY(n(1.37) * s * .045); c.rotateZ(n(.93) * s * .07); c.position.x += n(1.21) * s * .16; c.position.y += n(1.53) * s * .16; c.position.z += n(1.03) * s * .16; },

  // --- Spielkamera ---
  play(c, dt, sim) {
    const { player: p, input, settings, world } = this.ctx, v = p.vehicle, vel = v?.vel ?? p.vel, sp = Math.hypot(vel.x, vel.z), first = this.mode === 'first' && !p.tumble && p.mode !== 'chute' && p.mode !== 'fall', T = this.target(), f = this.f; this.tick++;
    const pad = p.platform && p.pv ? p.pv : null, foot = !v && p.mode === 'foot'; const waffe = this.ctx.waffe, arm = !!waffe?.an && (foot || v?.kind === 'moto') && !first; /* Pistole in der Hand: Schulterblick, zu Fuß und im Sattel */ this.arm = arm; this.aim = arm ? waffe.zielt : foot && !first && input.down('aim') && input.locked; const ziel = !!waffe?.an && waffe.zielt && !waffe.rohr && (foot || arm); this.az += ((ziel ? 1 : arm && !v && waffe.anschlag > 0 ? .4 : 0) - this.az) * K(ziel ? 12 : 7, dt); if (this.az < .002) this.az = 0; const az = this.az; /* wie weit angelegt: Abstand, Schulter und Blickfeld gehen gemeinsam */
    // Nachführen: Geschwindigkeit vorwegnehmen, Rest dämpfen (kein Ruckeln bei Tempo)
    if (this.hard) f.copy(T); else { f.x += (vel.x + (pad?.x ?? 0)) * sim; f.z += (vel.z + (pad?.z ?? 0)) * sim; if (v || !p.grounded) f.y += vel.y * sim; const kx = K(v ? 13 : 22, dt), ky = K(v ? v.kind === 'boat' ? 3.5 : 9 : p.grounded ? 9 : 15, dt); f.x += (T.x - f.x) * kx; f.z += (T.z - f.z) * kx; f.y += (T.y - f.y) * ky; if (f.distanceToSquared(T) > 36 + sp * sp * .05) f.copy(T); } this.off.multiplyScalar(Math.exp(-6 * dt));
    // Haus mit mehreren Geschossen (innen.stock): eigene Kamera (drinnen.js). hs = wie weit das Blickfeld dafür aufgezogen ist. Draußen ist haus null und hs 0, dann rechnet alles wie immer
    const war = this.haus, haus = this.haus = foot ? this.drin.haus(p.pos) : null; if (haus || this.hs) { this.hs = this.hard ? +!!haus : this.hs + (+!!haus - this.hs) * K(haus ? 3 : 2.5, dt); if (!haus && this.hs < .004) this.hs = 0; }
    this.umdrehen(foot && !p.locked, dt); if (haus && !first) this.drin.mitdrehen(p, sp, dt); else this.auto(p, v, sp, dt, first);
    // Blickfeld: Tempo zieht es auf
    const kick = first ? 0 : v ? clamp((sp - 7) * .42, 0, 15) + (v.controls?.boost ? 4 : 0) : p.mode === 'fall' ? clamp(-vel.y * .24, 0, 14) : p.sprinting && sp > 5 ? 5 : p.mode === 'chute' ? 4 : 0, F = (this.fovSet ?? settings.fov + kick) - (this.aim && !arm ? 14 : az * (v ? 9 : first ? 14 : 17)) + (first ? 0 : this.hs * clamp((94 - settings.fov) * .4, 0, 9)); this.fov += (F - this.fov) * K(this.fovSet ? 6 : arm || az ? 18 : 4, dt); if (Math.abs(this.fov - c.fov) > .02 || this.need) { c.fov = this.fov; this.need = false; c.updateProjectionMatrix(); }
    if (first) return this.first(c, p, v, dt, sp);
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw); let cp = Math.cos(this.pitch), spi = Math.sin(this.pitch), want = arm && !v ? misch(this.wish() * this.zoom * 1.12 /* mit der Waffe in der Hand mehr Überblick */, 2.2, az) : this.wish() * this.zoom * (arm ? 1 - .28 * az : this.aim ? .62 : 1); if (haus) want = Math.min(want, 5.2); if (spi < 0) want *= 1 + spi * .45; this.dist += (want - this.dist) * K(arm ? 16 : 3.2, dt);
    // Vorausschau in Fahrtrichtung
    const la = this.la, [weitest, je] = this.sicht().vor, m = v ? Math.min(weitest, sp * je) : p.mode === 'fall' || haus ? 0 : Math.min(.45, sp * .06) * (1 - az), u = K(2.2, dt); la.x += ((sp > .5 ? vel.x / sp * m : 0) - la.x) * u; la.z += ((sp > .5 ? vel.z / sp * m : 0) - la.z) * u;
    if (haus) return this.innen(c, p, haus, dt, !war);
    // Drehpunkt mit Schulterversatz, nicht in die Wand
    const sh = arm ? v ? .8 : misch(.55, .74, az) : foot && !p.seat ? this.aim ? .55 : .32 : 0; this.sh += (sh - this.sh) * K(arm ? 14 : 6, dt); this.shY = (this.shY ?? 0) + ((arm ? v ? .5 : .12 : 0) - (this.shY ?? 0)) * K(6, dt); const o = this.o.set(f.x + la.x + this.off.x, f.y + this.off.y + this.shY, f.z + la.z + this.off.z), base = this.r.set(p.pos.x, f.y, p.pos.z);
    if (foot || !v && p.mode === 'swim' || v && this.sh > .01) { o.x += cy * this.sh; o.z -= sy * this.sh; const x = o.x - base.x, z = o.z - base.z, l = Math.hypot(x, z); if (l > .02) { const h = this.cast(base, this.d.set(x / l, 0, z / l), l + .28); if (h != null) { const q = Math.max(0, h - .28) / l; o.x = base.x + x * q; o.z = base.z + z * q; } } }
    const land = v && v.kind !== 'plane' && v.kind !== 'heli' && v.kind !== 'boat'; if (land) { // Fahrzeuge: die Vorausschau schrumpft weich, je näher vorn etwas steht, und der Drehpunkt endet spätestens 28 cm davor. Sonst steckt die Kamera bei einem Aufprall im Haus
      const x = o.x - base.x, z = o.z - base.z, l = Math.hypot(x, z), weit = sp * .45 + .6; let z1 = 1, fest = 1; if (l > .05) { const h = this.cast(base, this.d.set(x / l, 0, z / l), l + weit); if (h != null) { z1 = clamp((h - .28) / (l + weit - .28), 0, 1); fest = clamp((h - .28) / l, 0, 1); } }
      this.voraus = this.hard ? z1 : this.voraus + (z1 - this.voraus) * K(z1 < this.voraus ? 14 : 2.6, dt); const q = Math.min(fest, this.voraus); o.x = base.x + x * q; o.z = base.z + z * q;
      // Eng (Marktstände, Gassenecken): lieber steil von oben zusehen als dem Fahrer im Nacken sitzen
      const nah = Math.min(2.3, want * .52); if (this.steilT > 0) { this.steilT -= dt; if (this.tick % 6 === 0 && this.freiBei(o, cy, sy, this.pitch, want) < want * .8) this.steilT = Math.max(this.steilT, .5); } else if (this.pitch < .8 && this.eng < nah) { if ((this.engT = (this.engT ?? 0) + dt) > .1 && this.tick % 4 === 0) { const a = this.freiBei(o, cy, sy, .95, want), b = a < want * .7 ? this.freiBei(o, cy, sy, 1.25, want) : 0; if (Math.max(a, b) > this.eng + .9) { this.steilT = 1; this.steilW = b > a + .5 ? 1.25 : .95; } } } else this.engT = 0;
      if (this.steilT > 0 && this.steilW < 1 && this.eng < nah && this.tick % 4 === 0 && this.freiBei(o, cy, sy, 1.25, want) > this.eng + .9) this.steilW = 1.25; this.steilA = (this.steilA ?? .95) + (this.steilW - (this.steilA ?? .95)) * K(5, dt);
    } else { this.voraus = 1; this.steilT = 0; } this.steil += ((this.steilT > 0 ? 1 : 0) - this.steil) * K(this.steilT > 0 ? 5 : 2, dt); if (this.steil < .002) this.steil = 0; let neig = this.pitch + Math.max(0, (this.steilA ?? .95) - this.pitch) * this.steil; const decke = this.unterDach(o, cy, sy, neig); if (this.hard || this.tick % 4 === 0) schirme(this.ctx.furniture, o.x, o.z, Math.min(10, this.dist + 2.5), this.sonne, world); const schirm = this.sonne.length ? unterSchirm(this.sonne, o, cy, sy, neig, this.dist, sp) : neig, kn = Math.max(0, neig - Math.min(decke, schirm)); this.ziel = Math.sin(neig - kn); this.knick = this.hard ? kn : this.knick + (kn - this.knick) * K(kn > this.knick ? decke < schirm ? 16 : 8 : 4, dt); if (this.knick < .002) this.knick = 0; if (this.steil || this.knick) { cp = Math.cos(neig - this.knick); spi = Math.sin(neig - this.knick); neig -= this.knick * .6; } // unter einer Decke oder einem Sonnenschirm schwenkt der Arm flacher, der Blick geht zum Teil mit
    const d = this.d.set(sy * cp, spi, cy * cp); let L = this.dist + .001, soft = L; const W = this.wh; for (let i = 0; i < 5; i++) { if (i && !this.hard && (i - 1 >> 1) !== (this.tick & 1)) { soft = Math.min(soft, W[i]); continue; } let [a, b] = OFF[i]; if (a) { const s = Math.sign(a), w = this.cast(o, this.sv.set(cy * s, 0, -sy * s), .3); if (w != null) a = s * Math.max(0, w - .04); } const q = this.p.set(o.x + cy * a, o.y + b, o.z - sy * a), h = this.cast(q, d, this.dist + .3), k = W[i] = h != null ? Math.max(.03, h - .3) : 1e9; if (i === 0) L = Math.min(L, k); soft = Math.min(soft, k); } // Mitte in jedem Bild, Ränder abwechselnd
    const solid = this.solid(o, d, L); if (solid < L) { L = solid; soft = Math.min(soft, L); } this.eng = soft;
    if (this.hard) this.len = soft; else if (soft < this.len) this.len += (soft - this.len) * K(22, dt); else this.len += (soft - this.len) * K(3.4, dt); if (this.len > L) this.len = L; this.hard = false;
    c.position.copy(o).addScaledVector(d, this.len); this.floor(c, world); neig += this.naehen(c, p, neig, dt, !!war);
    // Neigung in Kurven und in der Luft
    const roll = v ? v.kind === 'plane' ? (v.roll ?? 0) * .35 : v.kind === 'heli' ? (v.roll ?? 0) * .25 : v.kind === 'moto' || v.kind === 'bike' ? v.liegt ? 0 : (v.roll ?? 0) * .16 : 0 : p.mode === 'chute' ? (p.chute?.bank ?? 0) * .3 : 0; this.roll += (clamp(roll, -.5, .5) - this.roll) * K(4, dt); c.quaternion.setFromEuler(this.e.set(-neig, this.yaw, this.roll, 'YXZ')); this.near(c, this.len < 1.2 ? .08 : this.len < 9 ? .2 : .4);
    p.camHidden = v ? !!land && this.len < .7 : arm && az > .5 ? Math.hypot(c.position.x - p.pos.x, c.position.z - p.pos.z) < (p.camHidden ? .72 : .6) /* angelegt steht die Kamera neben der Schulter, nicht im Kopf */ : this.len < (p.mode === 'swim' ? .5 : .78); this.quake(c);
  },
  /** im Haus: Drehpunkt ist genau die Mitte der Figur, kein Schulterversatz, keine Vorausschau */
  innen(c, p, haus, dt, neu) {
    const D = this.drin; if (neu) { D.w0 = null; D.mit = 0; } this.sh = this.shY = 0; this.la.set(0, 0, 0); this.voraus = 1; this.steil = this.steilT = this.knick = 0; let neig = D.stelle(this, c, p, haus, dt, neu || this.hard); neig += this.naehen(c, p, neig, dt, neu); this.hard = false; this.len = D.ab; this.roll = 0;
    c.quaternion.setFromEuler(this.e.set(-neig, this.yaw, 0, 'YXZ')); this.near(c, .08); p.camHidden = D.ab < .5; this.quake(c);
  },
  /** an der Haustür wechselt die Rechnung: Was beide Lagen unterscheidet, klingt in einer halben Sekunde aus. -> Zuschlag zur Neigung */
  naehen(c, p, neig, dt, wechsel) {
    const a = this.alt ??= { p: c.position.clone(), n: neig }, N = this.naht, k = c.position; if (this.hard) { N.set(0, 0, 0); this.nahtN = 0; } else if (wechsel) { N.copy(a.p).add(p.pos).sub(k); this.nahtN = a.n - neig; if (N.lengthSq() > 40) { N.set(0, 0, 0); this.nahtN = 0; } }
    const an = N.lengthSq() > 1e-6 || Math.abs(this.nahtN) > 1e-4; if (an) { const q = Math.exp(-7 * dt); k.add(N.multiplyScalar(q)); this.nahtN *= q; } else { N.set(0, 0, 0); this.nahtN = 0; } a.p.copy(k).sub(p.pos); a.n = neig + this.nahtN; return this.nahtN;
  },
  /** zweimal kurz zurück: Der Blick dreht sich um 180 Grad. Bleibt „zurück“ gedrückt, läuft die Figur in dieser Richtung weiter (kehrt, siehe player.js) */
  umdrehen(darf, dt) {
    const { input, time } = this.ctx, zu = darf && input.axis('y', true) < -.6; if (zu && !this.zuVor) { const t = time.now; if (t - (this.zuT ?? -9) < .34) { this.wende = Math.PI; this.kehrt = false; this.zuT = -9; } else this.zuT = t; } this.zuVor = zu; if (!zu) this.kehrt = false;
    if (!(this.wende > 0)) return; const q = Math.min(this.wende, this.haus ? clamp(this.wende * 7, 1.2, 5.6) * dt /* drinnen ist alles nah: gemächlicher, damit man sieht, wohin es geht */ : Math.max(this.wende * K(11, dt), dt * 1.5)); this.wende -= q; this.yaw = wrap(this.yaw + q); if (zu && this.wende < 1.57) this.kehrt = true; if (!darf || this.wende < .002) this.wende = 0;
  },
  /** hinter Fahrzeuge schwenken, zu Fuß sanft in Kurven mitgehen */
  auto(p, v, sp, dt, first) {
    const { input } = this.ctx; if (first && v) { const h = v.heading; this.yaw = wrap(this.yaw + wrap(h - (this.vh ?? h))); this.vh = h; if (this.quiet > 1 && sp > 2) { this.yaw += wrap(h - this.yaw) * K(2.5, dt); this.pitch += (.04 - this.pitch) * K(1.5, dt); } return; } if (v?.type === 'f17') { this.yaw = wrap(this.yaw + wrap(v.heading - (this.vj ?? v.heading)) * .8); this.vj = v.heading; } else this.vj = null; /* Der Jet dreht schnell: Der Blick geht mit, auch wenn die Maus gerade bewegt wurde */ this.vh = p.heading;
    if (this.ctx.waffe?.an && this.ctx.waffe.zielt) this.schwenk = null; /* beim Zielen dreht nur, wer zielt */ if (v && this.schwenk) { const s = this.schwenk; s.t = Math.min(1, s.t + dt / .9); const e = ease(s.t); this.yaw = wrap(v.heading + s.a + s.d * e); this.pitch = s.p + (s.q - s.p) * e; if (s.t === 1) this.schwenk = null; return; } if (!this.follow || first) return;
    if (v || p.mode === 'chute') {
      const air = v && (v.kind === 'plane' || v.kind === 'heli'), wait = this.ctx.waffe?.an ? 2.6 : input.locked ? 1.3 : .5; if (this.quiet < wait || this.ctx.waffe?.an && this.ctx.waffe.zielt || sp < 1.2 && !air || v?.liegt || v?.sturzT > 0) return; /* beim Sturz ruhig zusehen */
      const S = this.sicht();
      const rad = v && (v.kind === 'moto' || v.kind === 'bike'), V = v?.vel ?? p.vel, h = v?.heading ?? p.heading, back = v && (v.speed ?? 0) < -1.5, dir = sp > 4 && !back && !air ? Math.atan2(-V.x, -V.z) : h, w = wrap(dir - h), goal = h + S.w + clamp(w, -.5, .5) * .5, ein = Math.min(1, (this.quiet - wait) * 1.6), k = (rad ? Math.min(1, (sp + 3) / 7) * (back ? .7 : 4 - Math.min(.9, sp * .06)) : Math.min(1, (sp + 1) / 9) * (back ? .7 : 3.1)) * ein; if (rad && !back) this.yaw = wrap(this.yaw + clamp(v.w?.y ?? 0, -2, 2) * .5 * ein * clamp(1.5 - sp * .07, 0, 1) * dt); // Zweiräder drehen langsam am schnellsten: mitdrehen, damit man sieht, wohin es geht
     
      this.yaw = wrap(this.yaw + wrap(goal - this.yaw) * K(air ? k * 1.15 : k, dt)); const bp = v ? (S.neig ?? this.basePitch(v)) - S.hang * (v.kind === 'plane' ? clamp(v.pitch ?? 0, -.7, .7) * .75 : v.kind === 'heli' ? 0 : clamp(v.pitch ?? 0, -.35, .35) * .6) : .42; this.pitch += (bp - this.pitch) * K(k * .6, dt);
    } else if (p.mode === 'fall') { if (this.quiet > 1.2) this.pitch += (.75 - this.pitch) * K(1, dt); }
    else if (input.klein) { // nur ein Steuerkreuz: Die Kamera schwenkt beim Laufen von selbst hinter die Figur, seitlich am schnellsten, auf sie zu gar nicht
      const W = this.ctx.waffe, frei = this.quiet > .45 && sp > .8 && !p.locked && !(W?.an && (W.zielt || W.anschlag > 0)), x = input.axis('x'), y = input.axis('y'), dreh = W?.dreht && !p.locked && x, soll = dreh ? -Math.sign(x) * 1.9 /* beim Zielen ohne Ziel: links und rechts drehen den Blick, sonst käme man mit dem Steuerkreuz nie herum */ : frei && x ? -Math.sign(x) * (y > .3 ? .8 : y < -.3 ? .45 : 1.3) * Math.min(1, sp / 4) : 0; this.mit = (this.mit ?? 0) + (soll - (this.mit ?? 0)) * K(soll ? 3.2 : 7, dt); if (Math.abs(this.mit) > .002) this.yaw = wrap(this.yaw + this.mit * dt); if (frei) this.pitch += ((p.slide ? .4 : W?.an ? .13 : .2) - this.pitch) * K(.9, dt);
    } else if (this.quiet > (this.ctx.waffe?.an ? .6 : 1.4) && !p.locked && !(this.ctx.waffe?.an && (this.ctx.waffe.zielt || this.ctx.waffe.anschlag > 0))) { const ab = this.ctx.waffe?.an ? .6 : 1.4, x = input.axis('x'), y = input.axis('y'); if (sp > 1 && x) this.yaw = wrap(this.yaw - x * (y < -.3 ? .5 : 1.15) * Math.min(1, sp / 4) * dt * Math.min(1, this.quiet - ab)); if (sp > 1) this.pitch += ((p.slide ? .4 : .2) - this.pitch) * K(.5, dt); }
  },
  first(c, p, v, dt, sp) {
    if (v) { const m = v.object3d, e = v.eye ?? null; this.o.set(e?.x ?? v.seat?.x ?? 0, e?.y ?? (v.seat?.y ?? .9) + (EYE[p.animName] ?? .72), e?.z ?? (v.seat?.z ?? 0) - .1).applyMatrix4(m.matrixWorld); c.position.copy(this.o); this.q2.setFromAxisAngle(this.d.set(0, 1, 0), -v.heading).premultiply(m.quaternion); this.q.setFromEuler(this.e.set(-this.pitch, this.yaw, 0, 'YXZ')); c.quaternion.copy(this.q2).multiply(this.q); this.near(c, .08); p.camHidden = true; }
    else { const h = (p.mode === 'swim' ? 1.6 : p.seat ? 1.12 : 1.63) + (p.yOff ?? 0) + (p.squash ?? 0) * .5; this.bob += sp * dt * 1.9; const b = p.grounded ? Math.min(1, sp / 5) : 0; c.position.set(p.pos.x - Math.sin(this.yaw) * .06, p.pos.y + h + Math.sin(this.bob * 2) * .022 * b, p.pos.z - Math.cos(this.yaw) * .06); c.quaternion.setFromEuler(this.e.set(-this.pitch, this.yaw, Math.sin(this.bob) * .005 * b, 'YXZ')); this.near(c, .06); p.camHidden = true; }
    this.len = this.dist = Math.max(.8, this.len * .5); this.quake(c, .7);
  },
  /** freie Länge bei Neigung w (Mitte und beide Seiten), höchstens max */
  freiBei(o, cy, sy, w, max) { const c = Math.cos(w), d = this.d.set(sy * c, Math.sin(w), cy * c); let m = max; for (const a of [0, .26, -.26]) { const h = this.cast(this.p.set(o.x + cy * a, o.y, o.z - sy * a), d, m + .3); if (h != null) m = Math.min(m, Math.max(0, h - .3)); } return m; },
  /** steilste Neigung des Arms, bei der die Kamera unter der Zimmerdecke oder dem Dach bleibt (ctx.innen), unter dem die Figur steht */
  unterDach(o, cy, sy, w) { const I = this.ctx.innen; if (!I?.raum || w < .02) return w; if (!I.at(o.x, o.y, o.z)) { const H = this.dist * Math.cos(w), T = I.raum(o.x + sy * H, o.y, o.z + cy * H)?.sturz; return T ? Math.min(w, Math.asin(clamp((T - .3 - o.y) / this.dist, 0, 1))) : w; } /* draußen vor einem offenen Garagentor, der Arm reicht noch hinein: unter dem Sturz bleiben */ const y1 = I.raum(o.x, o.y, o.z)?.y1 ?? I.decke(o.x, o.z), h = Math.max(0, y1 - .35 - o.y), s = h / Math.tan(w); if (h >= this.dist * Math.sin(w) || !I.at(o.x + sy * s, y1 - .4, o.z + cy * s)) return w; return Math.asin(clamp(h / this.dist, 0, 1)); },
  near(c, n) { if (c.near !== n) { c.near = n; c.updateProjectionMatrix(); } },
  /** nie unter Gelände oder Wasserspiegel */
  floor(c, world) { const p = c.position, h = (world.boden?.(p.x, p.z, p.y) ?? world.height(p.x, p.z)) + .3; if (p.y < h) p.y = h; if (this.tick % 4 === 0 || this.lx == null || Math.abs(this.lx - p.x) + Math.abs(this.lz - p.z) > 3) { this.lx = p.x; this.lz = p.z; this.lvl = waterAt(world, p.x, p.z); } if (this.lvl != null && p.y < this.lvl + .28) p.y = this.lvl + .28; },
  /** Strahl gegen Welt; dünne Pfosten und Fahrzeuge zählen nicht. -> Abstand oder null */
  cast(o, d, max) { const { world, player } = this.ctx, G = this.gh; let r = null, res = null; for (let i = 0; i < 8; i++) { r = world.raycast(o, d, max); const c = r?.collider; if (!r) break; if (!c || !thin(c) && !drueber(r, d) && !(d.y && stand(c) && unterTuch(c, o, d.y > .5 ? d.y : this.ziel, Math.min(max, r.dist + 3.3))) && c.kind !== 'vehicle' && (!player.vehicle || c.data !== player.vehicle && c.vehicle !== player.vehicle)) { res = r.dist; break; } c.ghost = true; G.push(c); } while (G.length) G.pop().ghost = false; return res; },
  /** steckt der Strahl in einem Körper (Dach, Brückendeck von unten)? -> freie Länge */
  solid(o, d, L) {
    const { world } = this.ctx, n = Math.min(10, Math.ceil(L / .8)); for (let i = 1; i <= n; i++) { const s = L * i / n; if (this.inside(world, o, d, s)) { let a = L * (i - 1) / n, b = s; for (let k = 0; k < 4; k++) { const m = (a + b) / 2; if (this.inside(world, o, d, m)) b = m; else a = m; } return Math.max(.03, a - .25); } } return L;
  },
  inside(world, o, d, s) { const x = o.x + d.x * s, y = o.y + d.y * s, z = o.z + d.z * s, g = world.ground(x, z, y + 12, 0), c = g.collider; return !!c && c.kind !== 'vehicle' && y < g.y + .15 && y > c.y0; },

  // --- Fotomodus ---
  photoOn() {
    const { ctx } = this, c = ctx.camera; this.e.setFromQuaternion(c.quaternion, 'YXZ'); this.photo = { yaw: this.e.y, pitch: this.e.x, roll: 0, fov: c.fov, scale: ctx.time.scale, c: c.position.clone(), v: this.p.clone().set(0, 0, 0), wait: false }; ctx.time.scale = 0; ctx.uiRoot.style.visibility = 'hidden'; ctx.player.camHidden = false; ctx.player.object3d.visible = ctx.player.visible; ctx.bus.emit('photo:on');
    const h = this.hint = document.createElement('div'); h.style.cssText = 'position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:12;padding:9px 16px;border-radius:10px;background:rgba(18,24,26,.72);color:#f4efe4;font:500 13px/1.5 "Helvetica Neue",Arial,sans-serif;letter-spacing:.01em;pointer-events:none;white-space:nowrap'; h.textContent = ctx.t({ de: this.fotoHilfe() }); document.body.append(h); this.fang();
  },
  /** Tasten so, wie sie gerade belegt sind */
  fotoHilfe() { const { input: I, t } = this.ctx, L = (a) => t(I.label(a)), geh = ['fwd', 'left', 'back', 'right'].map(L); return ['Fotomodus', `${geh.every((s) => s.length === 1) ? geh.join('') : I.lastDevice === 'gamepad' ? 'Stick' : geh.join(' ')} fliegen`, `${L('jump')}/${L('sprint')} hoch und runter`, `${L('yawL')}/${L('yawR')} kippen`, I.finger || I.lastDevice === 'gamepad' ? '' : 'Mausrad zoomen', `${L('enter')} knipsen`, `${L(I.lastDevice === 'gamepad' ? 'cancel' : 'photo')} fertig`].filter(Boolean).join(' · '); },
  photoOff() { const { ctx } = this, s = this.photo; if (!s) return; ctx.time.scale = s.scale || 1; this.photo = null; this.hint?.remove(); ctx.uiRoot.style.visibility = ''; this.need = true; const f = this.from; f.p.copy(ctx.camera.position); f.q.copy(ctx.camera.quaternion); f.fov = ctx.camera.fov; this.blend = 1; this.blendT = .5; this.cutTest = true; ctx.bus.emit('photo:off'); },
  photoFrame(dt) {
    const { ctx } = this, { input, camera: c, world, settings } = ctx, s = this.photo; if (input.pressed('photo') || input.pressed('pause') || input.pressed('cancel')) { input.eat('pause'); input.eat('cancel'); input.eat('photo'); return this.photoOff(); }
    if (ctx.paused || !ctx.playing || input.pressed('map') || input.pressed('phone') || input.pressed('job')) return this.photoOff(); // Karte, Telefon und Auftrag gehen danach im selben Bild auf
    const k = .0024 * settings.sens * s.fov / 60; s.yaw -= input.look.x * k; s.pitch = clamp(s.pitch - input.look.y * k * (settings.invertY ? -1 : 1), -1.5, 1.5); if (input.wheel) s.fov = clamp(s.fov * (1 + Math.sign(input.wheel) * .07), 12, 95); s.roll += ((input.down('yawL') ? 1 : 0) - (input.down('yawR') ? 1 : 0)) * dt * .6; if (!input.down('yawL') && !input.down('yawR') && Math.abs(s.roll) < .03) s.roll *= .8;
    c.quaternion.setFromEuler(this.e.set(s.pitch, s.yaw, s.roll, 'YXZ')); const d = this.d.set(input.axis('x'), 0, -input.axis('y')).applyQuaternion(c.quaternion); d.y += (input.down('jump') ? 1 : 0) - (input.down('sprint') ? 1 : 0); s.v.lerp(d.multiplyScalar(7), K(7, dt)); c.position.addScaledVector(s.v, dt); const o = this.o.copy(c.position).sub(ctx.player.pos), R = 140; if (o.length() > R) c.position.copy(ctx.player.pos).add(o.setLength(R)); this.tick++; this.floor(c, world); c.near = .08; if (c.fov !== s.fov || this.need) { c.fov = s.fov; this.need = false; } c.updateProjectionMatrix();
    if (input.pressed('enter') || input.locked && input.pressed('fire')) this.snapPhoto();
  },
  /** Bild sofort zeichnen und als PNG sichern */
  snapPhoto() {
    const { ctx } = this, { renderer, canvas, scene, camera, audio } = ctx; camera.updateMatrixWorld(); if (ctx.render) ctx.render(0); else renderer.render(scene, camera); const n = `elbside-${new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')}.png`;
    canvas.toBlob((b) => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = n; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); this.lastPhoto = { name: n, size: b.size }; }, 'image/png'); try { ctx.ui?.foto?.(); } catch (e) { console.warn('[cam] Telefonfoto', e); } audio.play('click', { vol: .8, rate: .6 });
    const f = document.createElement('div'); f.style.cssText = 'position:fixed;inset:0;z-index:11;background:#fff;opacity:.75;transition:opacity .35s;pointer-events:none'; document.body.append(f); requestAnimationFrame(() => { f.style.opacity = 0; }); setTimeout(() => f.remove(), 420); const h = this.hint; if (h) { h.textContent = ctx.t({ de: 'Im Kasten. Liegt bei deinen Downloads und im Telefon.' }); } ctx.bus.emit('photo', { x: ctx.player.pos.x, z: ctx.player.pos.z, yaw: this.photo?.yaw });
  },
};
/** dünne Körper (Baumstamm, Laterne, Poller, Zaunpfahl) verdecken nichts Wichtiges */
function thin(c) { if (c.type === 'circle') return c.r < .75; const b = c.bb; return b[2] - b[0] < .7 && b[3] - b[1] < .7 || c.thin || c.y1 - c.y0 < .9; }
