// Ein Passant: Figur aus people.make + Bewegung + Zustand. Was er vorhat, entscheidet peds.js (verhalten) oder ein Ereignis (auftrag).
import * as THREE from 'three';
import { TYPEN, EXTRA, tuetenfarbe, kofferfarbe, taschenfarbe, radfarbe, wagenfarbe, buchfarbe, becherfarbe, geschenkfarbe } from './peds-typen.js';
import { HUNDE, SCHIRMFARBEN } from './peds-dinge.js';
import { wrap, clamp, TAU, PI } from './peds-netz.js';
const Q1 = new THREE.Quaternion(), E1 = new THREE.Euler(0, 0, 0, 'YXZ'), ONE = new THREE.Vector3(1, 1, 1), V1 = new THREE.Vector3(), K = { x: 0, y: 0, z: 0 };
const wahl = (l, r) => l[r() * l.length | 0];
/** eigene Bewegungen: Schirm halten, Kinderwagen schieben (falls people-anim.js da ist) */
import('./people-anim.js').then(({ ANIM, idle, gait }) => {
  ANIM.schirm ??= { up: 1, loop: 6, f(R, t, c) { idle(R, t, c); R.arm(1, .1, 1.2 + Math.sin(t * 1.4) * .006, -.24, .8, -1, .3, .25); R.wrist(1, .1); R.hand(1, .92); } };
  ANIM.hochschirm ??= { up: 1, loop: 6, f(R, t, c) { idle(R, t, c); R.arm(1, .24, 1.72 + Math.sin(t * 1.4) * .02, -.14, .9, -1, .1, -.3); R.hand(1, .95); R.face(.6, .1, .4); } };
  ANIM.schieben ??= { loop: 1, f(R, t, c) { if (Math.abs(c.v) > .15) gait(R, c); else idle(R, t, c); for (const s of [1, -1]) { R.arm(s, .16, .97, -.36, .7, -1, .5, .3); R.wrist(s, .35); R.hand(s, .85); } R.face(.4, 0, .1, .1, 0); } };
  ANIM.leine ??= { up: 1, loop: 5, f(R, t, c) { idle(R, t, c); R.arm(1, .22, .98 + Math.sin(t * 3) * .012, -.2, .8, -1, .4, .2); R.hand(1, .9); } };
  // Winter: Tannenbaum auf der Schulter
  ANIM.schulter ??= { up: 1, loop: 5, f(R, t, c) { idle(R, t, c); R.arm(1, .2, 1.36 + Math.sin(t * 2) * .006, -.3, .8, -1, .2, .1); R.wrist(1, .2); R.hand(1, .7); } };
  ANIM.ziehen ??= { up: 1, loop: 5, f(R, t, c) { idle(R, t, c); R.arm(-1, .25, .9, .14, .8, -.4, 1, .2); R.hand(-1, .9); } };
}).catch(() => {});

export class Ped {
  constructor(peds, typ, rnd, opt = {}) {
    const T = TYPEN[typ] ?? EXTRA[typ] ?? { art: opt.art ?? 'alltag', outfit: [opt.outfit ?? 'alltag'], tempo: [1.1, 1.4], alter: [25, 60], dinge: {} }; this.peds = peds; this.typ = typ; this.T = T; this.art = opt.art ?? T.art; this.rnd = rnd; this.name = opt.name ?? null;
    const seed = opt.seed ?? 1000 + rnd() * 9e4 | 0, w = opt.female ?? T.weiblich ?? rnd() < .5, a = opt.age ?? Math.round(T.alter[0] + rnd() * (T.alter[1] - T.alter[0])), kind = typ === 'kind' || opt.outfit === 'kind'; this.weiblich = w; this.alter = a;
    this.groesse = opt.height ?? (kind ? 1.22 + rnd() * .22 : (w ? 1.66 : 1.78) + (rnd() - .5) * .14 - (a > 70 ? .05 : 0)); const o = { seed, outfit: opt.outfit ?? wahl(T.outfit, rnd), female: w, age: a, height: this.groesse, fern: true }; if (opt.color ?? T.farbe) o.color = opt.color ?? T.farbe; if (opt.hat !== undefined) o.hat = opt.hat; for (const k of ['skin', 'hair', 'hairColor', 'beard', 'glasses']) if (opt[k] !== undefined) o[k] = opt[k]; // Leute mit festem Gesicht (Henrik)
    this.figur = peds.ctx.people.make(o); this.o3 = this.figur.object3d; this.o3.visible = false; peds.root.add(this.o3); this.meshes = []; this.o3.traverse((m) => { if (m.isMesh) this.meshes.push(m); });
    this.pos = { x: 0, y: 0, z: 0 }; this.vx = this.vz = this.vy = 0; this.h = this.hz = 0; this.r = kind ? .24 : .3; this.m = new THREE.Matrix4(); this.phase = rnd() * TAU; this.tempo = T.tempo[0] + rnd() * (T.tempo[1] - T.tempo[0]); this.aktiv = false; this.stimme = (kind ? 1.75 : w ? 1.32 : .92) * (a > 68 ? .93 : 1) * (.93 + rnd() * .14);
    this.dinge = {}; const D = opt.dinge ?? T.dinge ?? {}, hat = (k) => D[k] && rnd() < D[k]; if (hat('tuete')) this.dinge.tuete = wahl(tuetenfarbe, rnd); if (hat('koffer')) this.dinge.koffer = wahl(kofferfarbe, rnd); if (hat('handtasche')) this.dinge.handtasche = wahl(taschenfarbe, rnd); if (hat('hund')) this.dinge.hund = { ...wahl(HUNDE, rnd), x: 0, z: 0, h: 0, f: 0, v: 0, y: 0, seite: rnd() < .5 ? 1 : -1, sitz: 0 }; if (hat('kinderwagen')) this.dinge.kinderwagen = wahl(wagenfarbe, rnd); if (hat('rad')) this.dinge.rad = wahl(radfarbe, rnd); if (hat('paket')) this.dinge.paket = 1; if (hat('kamera')) this.dinge.kamera = 1; if (hat('handy')) this.dinge.handy = 1; if (hat('buch')) this.dinge.buch = wahl(buchfarbe, rnd); if (hat('becher')) this.dinge.becher = wahl(becherfarbe, rnd); if (hat('geschenk')) this.dinge.geschenk = [wahl(geschenkfarbe, rnd), wahl(geschenkfarbe, rnd)]; if (hat('baum')) this.dinge.baum = .85 + rnd() * .3; if (hat('schlitten')) this.dinge.schlitten = { x: 0, z: 0, h: 0, y: 0, kind: null };
    this.schirmfarbe = opt.schirm ?? wahl(SCHIRMFARBEN, rnd); this.schirm = false; this.hand = new THREE.Object3D(); this.handLinks = new THREE.Object3D(); this.figur.hand?.('right')?.add(this.hand); this.gehalten = !!this.hand.parent; // nur Messpunkte; hold() würde die Arme anwinkeln
    if (this.dinge.tuete || opt.haengt) { this.handLinks.userData.hang = true; this.figur.hold?.(this.handLinks, 'left'); } else this.figur.hand?.('left')?.add(this.handLinks); if (this.dinge.becher) this.figur.hold?.(this.hand, 'right'); this.figur.setSpeed?.(0);
    this.zustand = 'aus'; this.t = 0; this.anim = null; this.rest = 0; this.takt = rnd() * 4 | 0; this.sagt = 0; this.gemieden = 0; this.angesprochen = 0; this.auf = 0;
  }
  /** auftauchen */
  start(x, z, h, y) { const w = this.peds.ctx.world; this.pos.x = x; this.pos.z = z; this.bx = this.bz = 1e9; this.belag = 0; this.boden = this.pos.y = this.#grund(x, z, y ?? w.height(x, z) + 1.2, .6); this.h = this.hz = h; this.vx = this.vz = this.vy = 0; this.aktiv = true; this.o3.visible = true; this.zustand = 'geh'; this.t = 0; this.anim = undefined; this.stille(); this.auftrag = null; this.kante = null; this.gruppe = null; this.fuehrer = this.partner = this.gegen = this.rueck = this.danach = this.platz = this.via = this.ort = null; this.luft = this.fest = false; this.offen = false; this.beschaeftigung = null; this.hochschirm = false; this.leer = 0; this.sterne = 0; this.guck = null; this.fort = false; this.steckt = 0; this.tiltX = this.tiltZ = 0; this.sitz = null; this.angesprochen = 0; this.traeumt = this.rnd() < .09; const d = this.dinge.hund; if (d) { d.x = x + Math.cos(h) * .5; d.z = z - Math.sin(h) * .5; d.h = h; } this.zeichnen(0, 0, true); return this; }
  weg() { this.aktiv = false; this.o3.visible = false; if (this.dinge.schlitten?.kind) { this.dinge.schlitten.kind.object3d.visible = false; this.dinge.schlitten.y = 0; } this.zustand = 'aus'; if (this.sitz) { this.sitz.frei = true; this.sitz = null; } this.figur.lookAt?.(null); this.stumm(); }
  entsorgen() { this.weg(); this.dinge.schlitten?.kind?.dispose(); this.figur.dispose?.(); this.o3.removeFromParent(); }

  // --- Ausdruck ---
  spiel(a, o) { if (this.anim === a && !o?.once) return; this.anim = a; this.figur.play?.(a, o ?? {}); }
  /** zurück zur Grundhaltung (Gehen wählt setSpeed) */
  stille() { const g = this.grundhaltung(); if (this.anim === g) return; this.anim = g; this.figur.play?.(g ?? 'idle', this.dinge.rad ? { seat: .94, crankY: .32, crankZ: -.13, lean: .28 } : {}); }
  /** trägt oder zieht etwas Großes: keine Hand frei zum Plaudern und Gestikulieren */
  get beladen() { const d = this.dinge; return !!(d.baum || d.schlitten || d.geschenk); }
  grundhaltung() { const d = this.dinge; if (d.rad) return 'bike'; if (d.kinderwagen) return 'schieben'; if (d.paket) return 'carry'; if (d.baum) return 'schulter'; if (d.schlitten) return 'ziehen'; if (this.hochschirm) return 'hochschirm'; if (this.schirm) return 'schirm'; if (d.hund) return 'leine'; if (d.koffer) return 'ziehen'; return 'idle'; }
  sage(text, sek) { if (!text) return; sek ??= 1.6 + text.length * .052; this.sagt = sek; this.figur.say?.(text, sek); this.peds.stimme(this, text); }
  stumm() { this.sagt = 0; this.figur.say?.('', 0); }
  blick(v) { this.figur.lookAt?.(v); }
  /** Kopfpunkt für Blick und Sprechblase */
  kopf(out = V1) { return out.set(this.pos.x, this.pos.y + this.groesse * .92, this.pos.z); }

  // --- Bewegung ---
  /** steuert auf (x,z) zu; v = Wunschtempo. Gibt den Abstand zurück */
  steuern(x, z, v, dt) {
    const dx = x - this.pos.x, dz = z - this.pos.z, d = Math.hypot(dx, dz) || 1e-4, a = this.ax ?? 0, b = this.az ?? 0; let wx = dx / d * v + a, wz = dz / d * v + b; const w = Math.hypot(wx, wz), m = Math.max(v, .5) * 1.25; if (w > m) { wx *= m / w; wz *= m / w; }
    const k = Math.min(1, dt * (this.dinge.rad ? 2.2 : 6)); this.vx += (wx - this.vx) * k; this.vz += (wz - this.vz) * k; const s = Math.hypot(this.vx, this.vz); if (s > .12) this.hz = Math.atan2(-this.vx, -this.vz); return d;
  }
  halten(dt, h = null) { const k = Math.exp(-9 * dt); this.vx = this.vx * k + (this.ax ?? 0) * (1 - k); this.vz = this.vz * k + (this.az ?? 0) * (1 - k); if (h != null) this.hz = h; }
  richte(x, z) { this.hz = Math.atan2(-(x - this.pos.x), -(z - this.pos.z)); }
  /** Standhöhe samt Pflaster und Bordstein; die Belaghöhe wird nur alle paar Handbreit neu geholt */
  #grund(x, z, y, stufe) { const g = this.peds.ctx.world.ground(x, z, y, stufe); if (g.kind !== 'terrain') return g.y; if (Math.abs(x - this.bx) + Math.abs(z - this.bz) > .16) { this.bx = x; this.bz = z; this.belag = this.peds.belag(x, z); } return g.y + this.belag; }
  /** Lage fortschreiben: Kollision, Boden, Drehung */
  schritt(dt, genau) {
    const w = this.peds.ctx.world, p = this.pos; if (this.luft) { this.vy -= 13 * dt; p.y += this.vy * dt; }
    if ((this.vx || this.vz) && w.schwelle(p.x, p.z, p.x + this.vx * dt, p.z + this.vz * dt)) { this.vx = this.vz = 0; this.gestossen = true; } /* ins Schulhaus läuft keiner der Passanten */
    if (this.vx || this.vz) { p.x += this.vx * dt; p.z += this.vz * dt; if (genau || this.luft) { const c = w.collideCircle(p.x, p.z, this.r, p.y, 1.6, .45); this.gestossen = c.hit; if (c.hit) { p.x = c.x; p.z = c.z; if (this.luft) { const k = this.vx * c.nx + this.vz * c.nz; if (k < 0) { this.vx -= 1.5 * k * c.nx; this.vz -= 1.5 * k * c.nz; } } } } }
    if (genau && !this.luft && !this.sitz && !this.fest && this.v > .05) { const k = this.peds.kram(p.x, p.z, this.r * .6, p.y); if (k) { const dx = p.x - k.x, dz = p.z - k.z, d = Math.hypot(dx, dz) || .01, o = k.r + this.r * .6; p.x = k.x + dx / d * o; p.z = k.z + dz / d * o; } } // an Stuhl und Tisch vorbei, nicht hindurch
    if (genau || this.luft || this.boden == null) this.boden = this.#grund(p.x, p.z, p.y, .7); if (this.luft) { if (p.y <= this.boden && this.vy < 0) { p.y = this.boden; this.luft = false; this.vy = 0; } } else p.y += (this.boden - p.y) * Math.min(1, dt * 14);
    const q = wrap(this.hz - this.h), s = Math.hypot(this.vx, this.vz); this.h = wrap(this.h + clamp(q, -1, 1) * Math.min(1, dt * (this.dinge.rad ? 5 : 9)) * (Math.abs(q) > 1 ? Math.abs(q) : 1)); this.v = s; return s;
  }
  /** Figur setzen und Mitbringsel zeichnen. sicht: 0 = nah … 3 = kaum zu sehen */
  zeichnen(dt, sicht, sofort) {
    const o = this.o3, p = this.pos; o.position.set(p.x, p.y + (this.hoch ?? 0), p.z); E1.set(this.tiltX ?? 0, this.h, this.tiltZ ?? 0); o.quaternion.setFromEuler(E1);
    this.rest += dt; const n = [1, 1, 2, 4][sicht] ?? 6; this.takt++; if (sofort || this.takt % n === 0) { this.figur.setSpeed?.(this.luft || this.sitz ? 0 : this.dinge.rad ? this.v ?? 0 : this.v < .08 ? 0 : this.v ?? 0); this.figur.update?.(Math.min(.12, this.rest)); this.rest = 0; }
    this.phase += (this.v ?? 0) * dt * 4.4; this.sagt = Math.max(0, this.sagt - dt); if (!sofort) this.#mitbringsel(dt, sicht);
  }
  #mitbringsel(dt, sicht) {
    const D = this.peds.dinge, d = this.dinge, p = this.pos, t = this.peds.zeit, P = this.m; if (sicht > 2 && !d.hund && !d.kinderwagen && !d.rad && !d.schlitten && !d.baum) return; E1.set(this.tiltX ?? 0, this.h, this.tiltZ ?? 0); P.compose(V1.set(p.x, p.y + (this.hoch ?? 0), p.z), Q1.setFromEuler(E1), ONE);
    const sw = Math.sin(this.phase * .5) * Math.min(.35, (this.v ?? 0) * .2), s = this.groesse / 1.75, liegt = this.zustand === 'liegt' || this.zustand === 'flug';
    if (this.schirm && !liegt) { if (this.gehalten) { this.hand.getWorldPosition(V1); D.frei('schirm', V1.x, V1.y - .06, V1.z, .1 + Math.sin(t * 1.3 + p.x) * .03, this.h, -.06, this.schirmfarbe); } else D.an(P, 'schirm', .16, 1.16 * s, -.24, .1, 0, -.05, this.schirmfarbe); }
    if (d.tuete) { if (this.gehalten && !this.schirm && sicht < 2) { (this.handLinks).getWorldPosition(V1); D.frei('tuete', V1.x, V1.y + .06, V1.z, sw, this.h, 0, d.tuete); } else D.an(P, 'tuete', -.27, .86 * s, 0, sw, 0, 0, d.tuete); }
    if (d.handtasche) D.an(P, 'handtasche', .23 * s, .95 * s, .02, 0, PI / 2, sw * .3, d.handtasche);
    if (d.kamera && sicht < 2) { if (this.anim === 'photo') D.an(P, 'kamera', 0, 1.555 * s, -.27, 0, 0, 0); else D.an(P, 'kamera', .02, 1.13 * s, -.19, -.2, 0, sw * .2); }
    if ((this.anim === 'phone' || this.anim === 'photo' && !d.kamera) && sicht < 2) { if (this.gehalten && this.anim === 'phone') { this.hand.getWorldPosition(V1); D.frei('handy', V1.x, V1.y + .05, V1.z, -.7, this.h, 0); } else D.an(P, 'handy', 0, 1.56 * s, -.3, 0, 0, PI / 2); }
    if (this.anim === 'read' && d.buch) D.an(P, 'buch', 0, 1.2 * s, -.34, -.75, 0, 0, d.buch); else if (d.buch && sicht < 2) { this.handLinks.getWorldPosition(V1); D.frei('buch', V1.x, V1.y - .1, V1.z, 0, this.h + PI / 2, .06, d.buch, .85); }
    if (d.geschenk && !liegt) { D.an(P, 'geschenk', 0, 1.1 * s, -.42, 0, .1, 0, d.geschenk[0]); D.an(P, 'geschenk', .02, 1.36 * s, -.41, 0, -.35, 0, d.geschenk[1], .68); } else if (d.paket && !liegt) D.an(P, 'paket', 0, 1.13 * s, -.42);
    if (d.becher && !liegt && sicht < 2) { this.hand.getWorldPosition(V1); D.frei('becher', V1.x, V1.y, V1.z, this.anim === 'drink' ? .25 : 0, this.h, 0, d.becher); }
    if (d.baum && !liegt) D.an(P, 'tanne', .21, 1.49 * s, .1, Math.PI / 2 + .1 + Math.sin(this.phase) * .02, .06, 0, null, d.baum);
    if (d.schlitten && !liegt) this.#schlitten(d.schlitten, dt, D, sicht);
    if (d.koffer) { K.x = -.3; D.an(P, 'koffer', K.x, 0, .5, -.42 * Math.min(1, (this.v ?? 0) * 3), 0, 0, d.koffer); }
    if (d.kinderwagen) D.an(P, 'kinderwagen', 0, 0, -1, 0, 0, Math.sin(t * 21) * .006 * Math.min(1, this.v ?? 0), d.kinderwagen);
    if (d.rad && !liegt) { D.an(P, 'rad', 0, 0, -.22, 0, 0, 0, d.rad); const f = this.figur.ctl?.phase ?? this.phase * .8; for (const q of [1, -1]) D.an(P, 'pedal', q * .07, .32 + Math.cos(f + (q > 0 ? 0 : PI)) * 0, -.13, q > 0 ? f : f + PI, 0, 0); }
    if (d.hund) this.#hund(d.hund, dt, D, sicht);
  }
  /** Schlitten am Strick, mit Kind darauf: läuft hinterher wie ein Anhänger */
  #schlitten(d, dt, D, sicht) {
    const p = this.pos, w = this.peds.ctx.world, L = 1.75, dx = p.x - d.x, dz = p.z - d.z, l = Math.hypot(dx, dz); if (l > 7 || !d.y) { d.h = this.h; d.x = p.x + Math.sin(this.h) * L; d.z = p.z + Math.cos(this.h) * L; } else if (l > L) { d.x += dx / l * (l - L); d.z += dz / l * (l - L); d.h = wrap(d.h + clamp(wrap(Math.atan2(-dx, -dz) - d.h), -1, 1) * Math.min(1, dt * 6)); } if (this.takt % 3 === 0 || !d.y) d.y = w.ground(d.x, d.z, p.y + .3, .7).y + this.peds.belag(d.x, d.z);
    D.frei('schlitten', d.x, d.y, d.z, 0, d.h, 0); if (sicht < 3) { (this.handLinks).getWorldPosition(V1); D.leine(V1.x, V1.y, V1.z, d.x - Math.sin(d.h) * .5, d.y + .24, d.z - Math.cos(d.h) * .5, .05); }
    if (!d.kind) { d.kind = this.peds.ctx.people.make({ seed: 400 + (this.rnd() * 9e3 | 0), outfit: 'kind', age: 5 + this.rnd() * 3, fern: true }); this.peds.root.add(d.kind.object3d); d.kind.play('sit', { seat: .36, pose: 0 }); } const o = d.kind.object3d; o.visible = true; o.position.set(d.x + Math.sin(d.h) * .12, d.y - .01, d.z + Math.cos(d.h) * .12); o.rotation.y = d.h; d.kind.update(Math.min(.1, dt)); if (sicht < 1 && (d.ruf = (d.ruf ?? 5) - dt) < 0) { d.ruf = 14 + this.rnd() * 18; if (this.peds.nahAmSpieler(this, 14)) d.kind.say(['Schneller!', 'Hüh!', 'Noch mal!', 'Papa, du schnaufst.', 'Ich seh den Schneemann!', 'Links! Nein, das andere Links!'][this.rnd() * 6 | 0], 2); }
  }
  #hund(d, dt, D, sicht) {
    // der Hund läuft neben und etwas vor dem Menschen, schnuppert, setzt sich, wenn es länger dauert
    const p = this.pos, w = this.peds.ctx.world, vor = .55 + Math.sin(this.peds.zeit * .5 + this.phase * .02) * .45, q = d.seite * (.62 + Math.sin(this.peds.zeit * .31) * .2), c = Math.cos(this.h), s = Math.sin(this.h), zx = p.x + c * q - s * vor, zz = p.z - s * q - c * vor, dx = zx - d.x, dz = zz - d.z, l = Math.hypot(dx, dz);
    if (l > 6) { d.x = zx; d.z = zz; } const v = l > .12 ? Math.min(l * 3, (this.v ?? 0) + 1.3) : 0; d.v += (v - d.v) * Math.min(1, dt * 7); if (l > .02) { d.x += dx / l * d.v * dt; d.z += dz / l * d.v * dt; } if (d.v > .25) d.h = wrap(d.h + clamp(wrap(Math.atan2(-dx, -dz) - d.h), -1, 1) * Math.min(1, dt * 8)); d.f += d.v * dt * 7.5 / d.s; if (this.takt % 3 === 0 || !d.y) d.y = w.ground(d.x, d.z, p.y, .7).y + this.peds.belag(d.x, d.z); d.sitz = (this.v ?? 0) < .1 ? d.sitz + dt : 0;
    const sitz = d.sitz > 2.5; D.hund(d.x, d.y, d.z, d.h, d.f, Math.min(1, d.v / 1.4), d, this.peds.zeit + this.phase, sitz); if (sicht < 3) { if (this.gehalten) this.hand.getWorldPosition(V1); else V1.set(.2, .95, -.1).applyMatrix4(this.m); const k = d.s * (sitz ? .52 : .5), H = d.hoch ?? 1; D.leine(V1.x, V1.y, V1.z, d.x - Math.sin(d.h) * .24 * d.s, d.y + k - (1 - H) * .28 * d.s, d.z - Math.cos(d.h) * .24 * d.s, .1); }
  }
}
