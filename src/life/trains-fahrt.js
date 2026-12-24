// Spieler und Züge: einsteigen, mitfahren (innen, Sitzplatz, Dach), Fahrtwind, Zusammenstöße mit Figur und Fahrzeugen, Fahrgäste am Bahnsteig.
import * as THREE from 'three';
import { TEXTE } from './trains-ton.js';

const V = new THREE.Vector3(), U = new THREE.Vector3(), Q = new THREE.Quaternion(), Eu = new THREE.Euler(0, 0, 0, 'YXZ'), TAU = Math.PI * 2, wrap = (a) => a - TAU * Math.round(a / TAU), clamp = (v, a, b) => v < a ? a : v > b ? b : v, pick = (l) => l[Math.random() * l.length | 0];
const LOOK = ['alltag', 'alltag', 'alltag', 'tourist', 'anzug', 'student', 'oma', 'opa', 'regen', 'sport', 'arbeiter'];

export class Fahrt {
  constructor(sys) {
    this.sys = sys; this.ctx = sys.ctx; /** {zug, car, art: 'innen'|'dach', sitz} oder null */ this.an = null; this.koerper = new Map(); this.leute = []; this.geschubst = []; this.bereit = new Map(); this.wahl = null; this.not = null; this.takt = 0; this.schub = 0; this.blick = 'innen';
    const it = this.it = { x: 0, z: 0, r: 3, prio: .55, label: () => this.wahl?.label ?? '', enabled: () => !!this.wahl, action: () => this.wahl?.tu() }, nb = this.nb = { x: 0, z: 0, r: 3, prio: .5, key: 'talk', label: () => this.not?.label ?? '', enabled: () => !!this.not, action: () => this.not?.tu() }; this.ctx.interact?.add(it); this.ctx.interact?.add(nb);
  }

  // --- Ein- und Aussteigen ---
  steigEin(car, art = 'innen', lokal = null) {
    const p = this.ctx.player; if (!car || !p?.pos || art === 'innen' && !car.innen) return false; if (p.vehicle) p.exit?.(true, true); if (this.an) this.steigAus(true, true); const L = lokal ?? V.set(0, art === 'dach' ? car.roofY : car.m.bodenY, art === 'dach' ? car.m.daecher ? (car.m.daecher[0][0] + car.m.daecher[0][1]) / 2 : 0 : car.m.tueren[0].z).clone(), zug = car.zug;
    this.koerperWeg(car); this.an = { zug, car, art, sitz: null, h: car.heading, L: L.clone(), frisch: true, seit: this.sys.zeit }; car.ly = art === 'innen' ? car.flaeche(L.x, L.y, L.z).y : 0; p.pos.copy(car.toWorld(U.copy(L))); if (!lokal) p.vel?.set(0, 0, 0); p.platform = art === 'dach' ? car.aufDach : car.innen; p.pObj = null; p.grounded = true; p.deckY = p.pos.y;
    if (art === 'innen') { this.blick = 'innen'; this.kamera(true); this.ctx.ui.toast?.({ de: `${zug.nr} nach ${zug.ziel.name}. [C] Ansicht` }); this.naechst = this.sys.zeit + 4; } this.ctx.bus.emit('train:board', { train: zug, car, art }); return true;
  }
  steigAus(zwang = false, still = false) {
    const a = this.an, p = this.ctx.player; if (!a) return; const { car, zug } = a; if (a.sitz) { p.unlock?.('zug'); a.sitz = null; } this.an = null; p.platform = null; p.pObj = null; if (a.art === 'innen') this.kamera(false);
    if (zwang && !still) { const s = zug.offen === 'eine' ? (zug.seite > 0) !== car.dreh ? 1 : -1 : 1, T = car.m.tueren?.[0]?.z ?? 0; V.set(s * 2.7, 0, T); car.toWorld(V); const g = this.ctx.world.ground(V.x, V.z, car.object3d.position.y + 1.2, .6); p.pos.set(V.x, g.y, V.z); p.vel?.set(0, 0, 0); } this.ctx.bus.emit('train:leave', { train: zug, car });
  }
  /** Zug verschwindet: niemand bleibt darin zurück */
  weg(z) { if (this.an?.zug === z) this.steigAus(true); this.bereit.delete(z); }
  setzen(sitz) { const { player: p } = this.ctx, a = this.an; if (!a) return; a.sitz = sitz; p.lock?.('zug'); p.platform = null; p.pObj = null; p.vel?.set(0, 0, 0); p.person?.play?.('sit'); this.ctx.cam.yaw = wrap(a.car.heading + (sitz[3] > 0 ? Math.PI : 0) + (sitz[0] > 0 ? -.75 : .75)); this.ctx.cam.pitch = .02; }
  aufstehen() { const a = this.an, p = this.ctx.player; if (!a?.sitz) return; const [x, , z] = a.sitz; a.sitz = null; a.car.ly = a.L.y; const f = a.car.flaeche(x * .1, a.L.y, z); a.L.set(f.x, f.y, f.z); p.pos.copy(a.car.toWorld(V.copy(a.L))); p.unlock?.('zug'); p.platform = a.car.innen; p.pObj = null; p.grounded = true; p.deckY = p.pos.y; a.frisch = true; }

  // --- Kamera innen ---
  kamera(an) {
    const { cam, player: p } = this.ctx; if (!an) { cam.override?.(null, { blend: .25 }); p.setVisible?.(true); return; } p.setVisible?.(false); if (cam.pitch > .5) cam.pitch = .1;
    cam.override?.((c) => { const a = this.an; if (!a) return; const k = a.car.object3d; if (this.blick === 'innen') { V.copy(p.pos); V.y += a.sitz ? 1.18 : 1.56; if (a.sitz) { U.copy(a.L); U.x *= .92; U.y += 1.14; V.copy(a.car.toWorld(U)); } c.position.copy(V); Eu.set(-cam.pitch, cam.yaw, (a.car.dreh ? -1 : 1) * k.rotation.z * Math.cos(cam.yaw - a.car.heading) * .8); c.quaternion.setFromEuler(Eu); if (c.fov !== 68) { c.fov = 68; c.updateProjectionMatrix(); } if (c.near !== .06) { c.near = .06; c.updateProjectionMatrix(); } }
      else { const d = 17, q = clamp(cam.pitch, -.15, 1.3), h = Math.cos(q) * d; V.copy(k.position); c.position.set(V.x + Math.sin(cam.yaw) * h, V.y + 3 + Math.sin(q) * d, V.z + Math.cos(cam.yaw) * h); const g = this.ctx.world.height(c.position.x, c.position.z) + .6; if (c.position.y < g) c.position.y = g; c.lookAt(V.x, V.y + 2.4, V.z); } }, { blend: .3 });
  }
  schau(dt = 1 / 60) {
    const a = this.an, ctx = this.ctx, { input, cam, ui } = ctx; if (a?.art !== 'innen' || ctx.paused || ui.isOpen?.() || !cam.fn) return; const s = .0024 * ctx.settings.sens, g = input.gamepad, d = (v) => Math.abs(v ?? 0) < .14 ? 0 : v; cam.yaw = wrap(cam.yaw - input.look.x * s); cam.pitch = clamp(cam.pitch + input.look.y * s * (ctx.settings.invertY ? -1 : 1), -1.2, 1.2); if (g) { cam.yaw = wrap(cam.yaw - d(g.axes[2]) * 2.1 * dt); cam.pitch = clamp(cam.pitch + d(g.axes[3]) * 1.5 * dt, -1.2, 1.2); }
  }

  // --- vor der Zugbewegung: Figur im Bezug zum Wagen führen ---
  vor() {
    const p = this.ctx.player, a = this.an; if (!p?.pos) return;
    if (a) {
      if (!a.sitz && (!p.platform || p.platform !== a.car.aufDach && p.platform !== a.car.innen)) { this.an = null; if (a.art === 'innen') this.kamera(false); this.ctx.bus.emit('train:leave', { train: a.zug, car: a.car }); return; }
      if (a.sitz || a.frisch) return; const L = a.L.copy(p.pos); // frisch: Platz im Wagen steht fest, nach() setzt die Figur dorthin
      a.car.toLocal(L);
      if (a.art === 'innen') { const c = a.car, f = c.flaeche(L.x, c.ly, L.z); if (f.tuer && Math.abs(L.x) > 1.5) { this.steigAus(); return; } if (!f.tuer) c.vorbei(L, f, (this.ctx.time.dt ?? .016) * 1.9); c.ly = f.y; L.set(f.x, f.y, f.z); p.grounded = true; if (p.vel) p.vel.y = 0; p.pos.copy(c.toWorld(V.copy(L))); }
      else this.aufDach(p, a); return;
    }
    if (p.mode !== 'foot' || p.locked || p.vehicle) return; const c = p.g?.collider?.car ?? null; if (c && p.grounded && Math.abs(p.pos.y - c.object3d.position.y - c.roofY) < .3) { this.steigEin(c, 'dach', c.toLocal(V.copy(p.pos)).clone()); return; }
    for (const [c, k] of this.koerper) if (k.offen) { c.toLocal(V.copy(p.pos)); if (Math.abs(V.x) < 1.2 && V.y > .25 && V.y < 1.4 && c.m.tueren.some((t) => Math.abs(V.z - t.z) < .8)) { this.steigEin(c, 'innen', V.clone()); return; } }
  }

  /** auf dem Dach: zum Nachbarwagen wechseln, kleine Stufen steigen, in der Lücke zwischen Güterwagen stehen statt durchzufallen */
  aufDach(p, a) {
    const L = a.L, c = a.car, D = c.aufDach, halb = c.length / 2, n = Math.abs(L.z) > halb ? a.zug.cars[c.index + (L.z > 0 ? 1 : -1) * (c.dreh ? -1 : 1)] : null;
    if (n) { this.koerperWeg(n); a.car = n; p.platform = n.aufDach; p.pObj = null; a.frisch = true; a.h = n.heading; L.copy(p.pos); n.toLocal(L); const h = n.aufDach.top(L.x, clamp(L.z, .01 - n.length / 2, n.length / 2 - .01)), d = h == null ? 9 : h - L.y; if ((p.grounded || (p.airT ?? 1) < .06 && p.vel.y < 1) && Math.abs(d) < 1) { if (Math.abs(d) > .3) p.yOff = clamp((p.yOff ?? 0) - d, -.6, .6); L.y = h; p.grounded = true; if (p.vel) p.vel.y = 0; } p.deckY = h == null ? p.pos.y : n.toWorld(V.set(L.x, Math.min(h, L.y), L.z)).y; return; }
    let t = D.top(L.x, L.z); if (t == null) return; const hoch = p.grounded ? .56 : .31; // so hohe Stufen nimmt die Figur von selbst
    if (L.y < t - hoch) { for (let e = .05, z; e < 2; e += .05) { z = [L.z - e, L.z + e].find((z) => Math.abs(z) < halb && D.top(L.x, z) < L.y + hoch); if (z == null) continue; L.z = z; t = D.top(L.x, z); if (L.y < t + .1) { L.y = t; p.grounded = true; if (p.vel) p.vel.y = 0; } p.pos.copy(c.toWorld(V.copy(L))); break; } } // Stirnwand
    if (!p.grounded) p.deckY = c.toWorld(V.set(L.x, Math.min(t, L.y), L.z)).y; // Sprung oder Sturz in die Lücke: an Bord, solange noch etwas darunter ist
  }

  // --- nach der Zugbewegung ---
  nach(dt) {
    const { player: p, cam } = this.ctx; if (!p?.pos) return; const a = this.an;
    if (a) {
      const c = a.car; if (a.sitz) { a.L.set(a.sitz[0], a.sitz[1], a.sitz[2]); p.pos.copy(c.toWorld(V.copy(a.L))); p.heading = wrap(c.heading + (a.sitz[3] > 0 ? Math.PI : 0)); p.object3d?.position.copy(p.pos); if (p.object3d) p.object3d.rotation.set(0, p.heading, 0); } else if (a.frisch) { p.pos.copy(c.toWorld(V.copy(a.L))); }
      a.frisch = false; if (cam) cam.yaw = wrap((cam.yaw ?? 0) + wrap(c.heading - a.h)); a.h = c.heading; if (a.art === 'dach') this.bruecke(p, a); else this.reise(a);
      if (a.zug.weg.len - a.zug.s + c.ab < 230 && !(a.zug.temp && this.ctx.minigames?.active)) this.endstation(a);
    }
    this.koerperNeu(p); if ((this.takt -= dt) < 0) { this.takt = .12; this.waehle(p); this.warten(); } this.fahrzeuge(dt); if (!a) this.wind(p, dt); this.gefahr(p); this.gehen(dt);
  }
  /** Durchsagen und Schaffner während der Fahrt */
  reise(a) { const z = a.zug, t = this.sys.zeit; if (this.naechst && t > this.naechst && z.state !== 'halt') { this.naechst = 0; this.naechsterHalt(z); } if (z.v > 15 && t - a.seit > 28 && !a.kontrolle) { a.kontrolle = true; this.sys.untertitel({ de: 'Zugbegleiterin' }, pick(TEXTE.schaffner), 3600); this.ctx.audio.play('door', { vol: .3 }); } }
  naechsterHalt(z) { this.naechst = 0; const h = z.next; if (this.an?.zug !== z || this.an.art !== 'innen' || this.an.sagte === (h ?? 0)) return; this.an.sagte = h ?? 0; this.sys.redet = 0; this.sys.ansage(h ? TEXTE.halte[h.kurz] ?? TEXTE.halt[0] : TEXTE.letzte, null, { h: h?.name ?? '', r: h?.side < 0 ? 'links' : 'rechts' }); }
  bruecke(p, a) { // im Sprung unter einer Brücke durch: keine gute Idee
    if (a.zug.v < 6) return; const y = p.pos.y; if (p.grounded) { if (!a.gemeckert && this.sys.zeit - a.seit > 6) { a.gemeckert = true; this.sys.untertitel({ de: 'Lokführer' }, pick(TEXTE.dach), 3200); this.sys.hupe(a.zug, .9); } return; } for (const c of this.ctx.world.near(p.pos.x, p.pos.z, .4)) if (c.kind === 'bridge') { const o = (c.top?.(p.pos.x, p.pos.z) ?? c.y1) - 1.2; if (o > y + .4 && o < y + 1.75) { const v = a.car.velocity; this.steigAus(true, true); p.launch?.(v.x * .3, 2, v.z * .3); p.ragdoll?.(2); this.ctx.cam.shake?.(.8); this.ctx.audio.play('thud', { pos: p.pos, vol: 1 }); this.ctx.ui.toast?.({ de: 'Brücke. Immer diese Brücken.' }); return; } }
  }
  async endstation(a) { // Kartenrand: zurück zum letzten Halt
    if (this.endet) return; this.endet = true; const { ui, player: p } = this.ctx, T = a.zug.T, S = T.stops.at(-1) ?? this.sys.tracks[0].stops[0]; await ui.fade?.(true, 350); const x = S?.platform.x ?? p.pos.x, z = S?.platform.z ?? p.pos.z, y = S?.platform.y; if (this.an) this.steigAus(true, true); p.teleport?.(x, z, 0, y); await ui.fade?.(false, 400); ui.toast?.({ de: `Eingeschlafen, umgedreht, zurückgebracht: ${S?.name ?? 'Wittenberg'}.` }); this.endet = false; }

  // --- Auswahl für F und E ---
  waehle(p) {
    this.wahl = this.not = null; const a = this.an, set = (it, x, y, z) => { it.x = x; it.z = z; it.y = undefined; };
    if (a) {
      set(this.it, p.pos.x, 0, p.pos.z); set(this.nb, p.pos.x, 0, p.pos.z); if (a.sitz) return; const c = a.car, L = a.L, z = a.zug;
      if (a.art === 'dach') { const ab = z.v < 4 ? { label: { de: 'Runterklettern' }, tu: () => { this.steigAus(true, true); const s = L.x < 0 ? -1 : 1; V.set(s * (c.width / 2 + .7), 0, L.z); c.toWorld(V); const g = this.ctx.world.ground(V.x, V.z, c.object3d.position.y + 1, .6); p.teleport?.(V.x, V.z, p.heading, g.y); } } : null; if (L.y < c.roofY - 1) { this.wahl = { label: { de: 'Hochklettern' }, tu: () => { this.ctx.audio.play('metal', { pos: p.pos, vol: .4 }); L.set(0, c.roofY, this.dachPlatz(c, L.z)); a.frisch = true; p.vel?.set(0, 0, 0); p.grounded = true; } }; this.not = ab; } else this.wahl = ab; return; }
      const T = c.m.tueren.find((t) => Math.abs(t.z - L.z) < 1.15 && Math.abs(L.y - c.m.bodenY) < .4); if (T) { const s = c.tuerOffen(1) > .5 ? 1 : c.tuerOffen(-1) > .5 ? -1 : 0; if (s) { this.wahl = { label: { de: 'Aussteigen' }, tu: () => { V.set(s * 2.5, 0, T.z); c.toWorld(V); const g = this.ctx.world.ground(V.x, V.z, c.object3d.position.y + 1.2, .6); this.steigAus(true, true); p.teleport?.(V.x, V.z, wrap(c.heading - s * Math.PI / 2), g.y); } }; return; } if (z.v > 3 && !z.fest) this.not = { label: { de: 'Notbremse ziehen (30 €)' }, tu: () => { z.notbremse = true; z.offen = 'beide'; this.not = null; this.ctx.save?.addMoney?.(-30, 'notbremse'); this.ctx.audio.play('zug-bremse', { vol: .8, dauer: 5 }); this.ctx.cam.shake?.(.6); setTimeout(() => this.sys.untertitel({ de: 'Zugbegleiterin' }, pick(TEXTE.notbremse), 3600), 2500); this.ctx.bus.emit('train:brake', { train: z }); } }; }
      let b = null, m = .95; for (const s of c.m.plaetze) { if (Math.abs(s[1] - L.y) > .4) continue; const d = Math.hypot(s[0] - L.x, s[2] - L.z); if (d < m) { m = d; b = s; } } if (b) this.wahl = { label: { de: 'Hinsetzen' }, tu: () => this.setzen(b) }; return;
    }
    if (p.mode !== 'foot' || p.locked) return; const n = this.sys.nearest(p.pos.x, p.pos.z, 20); if (!n) return; const z = n.train; if (z.v > 3) return;
    let best = null, m = 2.6; for (const i of [-1, 0, 1]) { const c = z.cars[n.car.index + i]; if (!c?.innen) continue; for (const s of [-1, 1]) if (c.tuerOffen(s) > .5) for (const T of c.m.tueren) { V.set(s * 1.5, .6, T.z); c.toWorld(V); const d = Math.hypot(V.x - p.pos.x, V.z - p.pos.z); if (d < m && Math.abs(V.y - p.pos.y) < 2) { m = d; best = [c, s, T, V.x, V.z]; } } }
    if (best) { const [c, s, T, x, Z] = best; set(this.it, x, 0, Z); this.wahl = { label: { de: `Einsteigen: ${z.nr} nach ${z.ziel.name}` }, tu: () => { this.steigEin(c, 'innen', new THREE.Vector3(s * .7, c.m.bodenY, T.z)); this.ctx.cam.yaw = wrap(c.heading + s * Math.PI / 2); } }; return; }
    const c = n.car, L = c.toLocal(V.copy(p.pos)); if (Math.abs(L.x) < c.width / 2 + 1.5 && Math.abs(L.z) < c.length / 2 && L.y < 1.6 && !z.fest) { const zz = L.z; set(this.it, p.pos.x, 0, p.pos.z); this.wahl = { label: { de: 'Aufs Dach klettern' }, tu: () => { const q = this.dachPlatz(c, zz); this.ctx.audio.play('metal', { pos: p.pos, vol: .4 }); this.steigEin(c, 'dach'); this.an.L.set(0, c.roofY, q); this.an.frisch = true; } }; }
  }
  /** nächster fester Platz auf dem Dach zur Stelle z (Wagenmaß) */
  dachPlatz(c, z) { const o = c.m.daecher ?? [[1.1 - c.length / 2, c.length / 2 - 1.1]]; return o.map(([a, b]) => clamp(z, a + .5, b - .5)).sort((a, b) => Math.abs(a - z) - Math.abs(b - z))[0]; }
  tasten() { const a = this.an, { input, ui } = this.ctx; if (!a || a.art !== 'innen' || ui.isOpen?.()) { if (this.hin) { this.hin = false; ui.prompt?.('zug', null); } return; } if (input.pressed('camera')) { this.blick = this.blick === 'innen' ? 'aussen' : 'innen'; this.kamera(true); input.eat('camera'); } if (a.sitz) { if (!this.hin) { this.hin = true; ui.prompt?.('zug', { de: `[${this.ctx.t(input.label('use'))}] Aufstehen` }, { key: 'use', label: { de: 'Aufstehen' } }); } if (input.pressed('use') || input.pressed('jump')) { input.eat('use'); this.aufstehen(); } } else if (this.hin) { this.hin = false; ui.prompt?.('zug', null); } }
  inTuer(z) { const a = this.an; if (a?.zug !== z || a.art !== 'innen' || a.sitz || z.t > 75) return false; return a.car.m.tueren.some((t) => Math.abs(t.z - a.L.z) < .5) && Math.abs(a.L.x) > .95; }

  // --- Körper naher Wagen in der Welt ---
  koerperWeg(c) { const k = this.koerper.get(c); if (!k) return; for (const q of k.l) this.ctx.world.removeCollider(q); this.koerper.delete(c); }
  koerperNeu(p) {
    const P = p.vehicle?.pos ?? p.pos; for (const c of this.koerper.keys()) { const o = c.object3d.position; if (Math.abs(o.x - P.x) > 60 || Math.abs(o.z - P.z) > 60) this.koerperWeg(c); }
    for (const z of this.sys.list) { if ((z.nahD ?? 0) > 80) continue; for (const c of z.cars) { if (c === this.an?.car) continue; const o = c.object3d.position; if (Math.abs(o.x - P.x) > 45 || Math.abs(o.z - P.z) > 45) continue; const offen = !!c.innen && z.v < .05 && (c.tuerOffen(1) > .55 ? 1 : 0) + (c.tuerOffen(-1) > .55 ? 2 : 0), key = (z.v < .05 ? 's' : 'f') + offen, k = this.koerper.get(c); if (k && k.key === key && z.v < .05) continue; this.koerperWeg(c); this.koerper.set(c, { key, offen, l: this.bau(c, offen) }); } }
  }
  bau(c, offen) {
    const o = c.object3d.position, s = Math.sin(c.heading), k = Math.cos(c.heading), m = c.m, l = [], hw = m.breite / 2, hl = m.L / 2 - .3, add = (x0, x1, z0, z1, y0, y1, walkable) => { const pt = (x, z) => [o.x + x * k + z * s, o.z - x * s + z * k]; l.push(this.ctx.world.addCollider({ type: 'poly', pts: [...pt(x0, z0), ...pt(x1, z0), ...pt(x1, z1), ...pt(x0, z1)], y0: o.y + y0, y1: o.y + y1, walkable, kind: 'train', surface: 'metal', car: c })); };
    if (offen) { // Wände mit Türöffnungen, Boden, Dach, Trittstufen
      add(-1.32, 1.32, -hl, hl, .2, m.bodenY, true); add(-hw, hw, -hl, hl, m.dachY - .25, m.dachY, true); add(-hw, hw, -hl, -hl + .15, 0, m.dachY - .25, false); add(-hw, hw, hl - .15, hl, 0, m.dachY - .25, false);
      for (const q of [1, -1]) { const auf = offen & (q > 0 ? 1 : 2), T = auf ? m.tueren.slice().sort((a, b) => a.z - b.z) : []; let z = -hl; const w = (a, b) => b > a && add(q > 0 ? hw - .12 : -hw, q > 0 ? hw : -hw + .12, a, b, 0, m.dachY - .25, false); for (const t of T) { w(z, t.z - t.w / 2); z = t.z + t.w / 2; add(q > 0 ? 1.3 : -2.1, q > 0 ? 2.1 : -1.3, t.z - t.w / 2, t.z + t.w / 2, .3, m.bodenY - .03, true); add(q > 0 ? 1.3 : -2.45, q > 0 ? 2.45 : -1.3, t.z - t.w / 2, t.z + t.w / 2, -.3, .22, true); } w(z, hl); }
    } else if (m.daecher) { add(-1.2, 1.2, -hl, hl, .2, 1.22, true); for (const [a, b] of m.daecher) add(-1.22, 1.22, a, b, 1.2, m.dachY, true); } else if (c.typ === 'kessel') { add(-1.2, 1.2, -hl, hl, .2, 1.2, true); add(-1.3, 1.3, -hl + 1, hl - 1, 1.2, m.dachY - .5, false); add(-.5, .5, -hl + 1, hl - 1, 1.2, m.dachY, true); } else if (c.typ === 'silo') { add(-1.2, 1.2, -hl, hl, .2, 1.2, true); add(-hw, hw, -hl + 1.2, hl - 1.2, 1.2, m.dachY, true); }
    else { const q = m.spitze != null ? 1.2 : 0; add(-hw, hw, -hl + q, hl, .1, m.dachY, true); if (q) add(-hw * .85, hw * .85, -hl, -hl + q, .1, m.typ === 'ekopf' ? 1.3 : 2.2, false); } return l;
  }

  // --- Zusammenstöße ---
  fahrzeuge(dt) {
    for (let i = this.geschubst.length - 1; i >= 0; i--) { const g = this.geschubst[i], v = g.v.vel; if ((g.t -= dt) < 0 || !v) { this.geschubst.splice(i, 1); continue; } const k = Math.exp(-dt * .75); v.x *= k; v.z *= k; } // nach dem Schubs: schlittert aus statt bis Dessau
    const { vehicles, bus, player: p, cam, audio } = this.ctx; for (const v of vehicles?.list ?? []) { if (!v.pos || !v.dims || v.zugT > this.sys.zeit) continue;
      for (const z of this.sys.list) { if ((z.nahD ?? 1e9) > 450) continue; for (const c of z.cars) { const o = c.object3d.position; if (Math.abs(o.x - v.pos.x) > 20 || Math.abs(o.z - v.pos.z) > 20) continue; V.copy(v.pos); c.toLocal(V); const dh = v.heading - c.heading, a = Math.abs(Math.cos(dh)), b = Math.abs(Math.sin(dh)), rx = a * v.dims.w / 2 + b * v.dims.l / 2, rz = b * v.dims.w / 2 + a * v.dims.l / 2, ox = c.width / 2 + rx - Math.abs(V.x), oz = c.length / 2 + rz - Math.abs(V.z); if (ox <= .05 || oz <= 0 || V.y > c.roofY - .4 || V.y + v.dims.h < .3) continue;
          const zz = z.v, f = c.dreh ? -1 : 1, vorn = c.index === 0 && V.z * f < -c.length / 2 + 2.5, hx = c.velocity.x, hz = c.velocity.z; if (zz < 1.5) continue; const s = V.x < 0 ? -1 : 1, nx = Math.cos(c.heading) * s, nz = -Math.sin(c.heading) * s, l = zz || 1, ex = hx / l, ez = hz / l; v.zugT = this.sys.zeit + (vorn ? .35 : .12); if (v.kinematic) { v.kinematic = false; v.knocked = 6; bus.emit('vehicle:knocked', { v }); } v.wake?.();
          const seit = 2.5 + Math.min(13, zz * .25), vor = vorn ? Math.min(zz * 1.12 + 2, 20 + zz * .3) : Math.min(16, zz * .45); if (!this.geschubst.some((g) => g.v === v)) this.geschubst.push({ v, t: 4 }); v.vel.set(ex * vor + nx * seit * (vorn ? 1 : 1.3), vorn ? 3 + Math.min(7, zz * .14) : 1.6, ez * vor + nz * seit * (vorn ? 1 : 1.3)); if (vorn) { v.pos.x += ex * Math.min(1.2, oz); v.pos.z += ez * Math.min(1.2, oz); v.pos.y += .25; } else { v.pos.x += nx * (ox + .1); v.pos.z += nz * (ox + .1); } v.w?.set((Math.random() - .5) * 5, s * (2 + zz * .06) * (Math.random() < .5 ? 1 : -1), (Math.random() - .5) * 6);
          const kraft = Math.min(16, 3 + zz * .4); if (v._crash) v._crash(kraft, v.pos.x, v.pos.y + .7, v.pos.z, null, null); else { audio.play('crash', { pos: v.pos, vol: 1 }); bus.emit('vehicle:crash', { v, force: kraft }); } bus.emit('train:hit', { train: z, car: c, v }); this.sys.hupe(z); if (v === p?.vehicle) { cam.shake?.(1); if (vorn) this.ctx.ui.toast?.(pick(TEXTE.getroffen)); } break; } if (v.zugT > this.sys.zeit) break; } }
  }
  /** Ereignis player:hit von der Spielfigur: war es ein Zug, dann mit Schwung */
  getroffen(e) { const c = e?.v, z = c?.zug, p = this.ctx.player; if (!z?.cars || !p?.launch) return; const L = c.toLocal(V.copy(p.pos)), f = c.dreh ? -1 : 1, vorn = c.index === 0 && L.z * f < -c.length / 2 + 2.2, s = L.x < 0 ? -1 : 1, nx = Math.cos(c.heading) * s, nz = -Math.sin(c.heading) * s, v = z.v, k = vorn ? Math.min(24, v * .7) / (v || 1) : Math.min(9, v * .28) / (v || 1), q = vorn ? 4 + v * .06 : 5; p.launch(c.velocity.x * k + nx * q, vorn ? 5.5 + v * .1 : 3, c.velocity.z * k + nz * q); p.ragdoll?.(vorn ? 2.6 : 1.5); p.hitCd = 1.6; this.ctx.cam.shake?.(vorn ? 1 : .5); this.sys.hupe(z); if (this.sys.zeit > (this.spruch ?? 0)) { this.spruch = this.sys.zeit + 12; this.ctx.ui.toast?.(pick(TEXTE.getroffen)); } this.ctx.bus.emit('train:hit', { train: z, car: c, player: true, front: vorn }); }
  /** jemand steht auf dem Gleis: hupen, davor anhalten und warten. Wer nur an der Bahnsteigkante steht, wird angehupt; wer unter der Brücke geht, stört nicht. */
  gefahr(p) {
    const P = p.vehicle?.pos ?? p.pos, t = this.sys.zeit; for (const z of this.sys.list) {
      if (z.state === 'halt' || (z.nahD ?? 1e9) > 420 || this.an?.zug === z) { z.haelt = 0; continue; } const c = z.cars[0]; V.copy(P); c.toLocal(V); const q = this.sys.sp[z.line]; let D = -V.z * (c.dreh ? -1 : 1) - c.length / 2, x = Math.abs(V.x), y = V.y;
      if (!(D > 0 && D < Math.max(50, z.v * 3) && x < 2.1)) { D = q.s - z.u; x = Math.abs(q.side); if (!(q.d < 2.3 && x < 2.1 && D > 0 && D < z.v * 7 + 40)) { z.haelt = 0; continue; } y = P.y - z.T.main.at(q.s, U).y; }
      if (y < -1.2 || y > 3.2) { z.haelt = 0; continue; } const kante = x > 1.45 && y > .3; if (kante && z.v < 3) continue; if (z.v > 1 || t > z.hupt + 5) this.sys.hupe(z); if (z.fest) continue;
      z.not = .4; z.notD = kante ? null : D; if (kante || z.v > .3) { z.haelt = 0; continue; } z.haelt ||= t; if (t - z.haelt > 1.5 && t > (this.mecker ?? 0)) { this.mecker = t + 14; this.sys.untertitel({ de: 'Lokführer' }, TEXTE.gleis[this.satz = ((this.satz ?? -1) + 1) % TEXTE.gleis.length], 3600); }
    }
  }
  /** Druckwelle schneller Züge: schiebt weg, am Zugschluss kurzer Sog */
  wind(p, dt) {
    if (p.mode !== 'foot' || p.vehicle) return; let best = 0; for (const z of this.sys.list) { if (z.v < 14 || (z.nahD ?? 1e9) > 40) continue; const c = z.nahC, L = c.toLocal(V.copy(p.pos)), d = Math.abs(L.x) - c.width / 2; if (d < 0 || d > 6.5 || Math.abs(L.z) > c.length / 2 + 3 || L.y > 4 || L.y < -3) continue; const k = (z.v / 50) ** 2 * (1 - d / 6.5) ** 1.5, kopf = c.index === 0 ? 2.1 : c.index === z.cars.length - 1 ? -1.2 : 1, s = L.x < 0 ? -1 : 1, nx = Math.cos(c.heading) * s, nz = -Math.sin(c.heading) * s, w = k * kopf * 2.6, w2 = k * 1.1; if (!z.fauch) { z.fauch = true; this.ctx.audio.play('whoosh', { pos: p.pos, vol: Math.min(1, .3 + k), rate: .7 }); }
      if (!p.locked) { const vx = c.velocity.x / z.v, vz = c.velocity.z / z.v, x = p.pos.x + (nx * w + vx * w2) * dt, y = p.pos.z + (nz * w + vz * w2) * dt, q = this.ctx.world.collideCircle(x, y, .3, p.pos.y, 1.78, .5); p.pos.x = q.x; p.pos.z = q.z; } best = Math.max(best, k * Math.abs(kopf)); }
    for (const z of this.sys.list) if (z.fauch && (z.nahD > 60)) z.fauch = false; if (best > .04 && (this.schub -= dt) < 0) { this.schub = .12; this.ctx.cam.shake?.(Math.min(.35, best * .3)); }
  }

  // --- Fahrgäste ---
  // Mensch m: { p (Figur), x, y, z, h, v, t (Wartezeit), alter, zug, c (Wagen), tuer, seite, halt, was: 'warte' | 'gleich' | 'hin' | 'rein' | 'raus' | 'weg' | 'bleibt' }
  get platz() { return ([4, 8, 10][this.ctx.quality] ?? 8) - this.leute.length; }
  /** kurz vor der Einfahrt stehen Leute dort, wo gleich die Türen sind */
  warten() {
    if (this.ctx.minigames?.active) return; for (const zug of this.sys.list) {
      const h = zug.stops[0]; if (!h || !zug.passenger || zug.state === 'halt' || this.bereit.get(zug) === h.S || h.s - zug.s > zug.v * 30 + 120 || !this.sys.nahBei(h.S, 130) || this.platz < 2) continue; this.bereit.set(zug, h.S); const T = zug.weg, A = {}, w = zug.cars.filter((c) => c.m.tueren), S = h.S;
      for (let i = 0, n = Math.min(this.platz, 3 + Math.random() * 2 | 0); i < n && w.length; i++) { const c = pick(w), tuer = pick(c.m.tueren), s = h.s - c.ab - tuer.z * (c.dreh ? -1 : 1) + (Math.random() - .5) * 3; T.at(s, A); const r = T.heading(s), q = S.side * (2.8 + Math.random() * 1.1); this.mensch(A.x + Math.cos(r) * q, S.platform.y, A.z - Math.sin(r) * q, wrap(r + S.side * Math.PI / 2 + Math.random() - .5), { zug, c, tuer, seite: S.side, halt: S, was: 'warte' }); }
    }
  }
  mensch(x, y, z, h, o) { if (o.was === 'warte') { const g = this.ctx.world.ground(x, z, y + .5, .3); if (Math.abs(g.y - y) > .4) return null; } const p = this.ctx.people.make({ seed: Math.random() * 1e5 | 0, outfit: pick(LOOK) }), m = { p, x, y, z, h, v: 0, t: 0, alter: 0, ...o }; p.object3d.position.set(x, y, z); p.object3d.rotation.y = h; this.sys.wurzel.add(p.object3d); this.leute.push(m); return m; }
  /** Punkt vor (x > 1,8) oder in der Tür des Menschen m -> V */
  punkt(m, x) { V.set(((m.seite > 0) !== m.c.dreh ? 1 : -1) * x, m.c.m.bodenY, m.tuer.z); return m.c.toWorld(V); }
  /** Türen offen: erst raus, dann rein */
  wechsel(zug, S) {
    let i = 0; for (const m of this.leute) if (m.zug === zug && m.was === 'warte') { m.was = 'gleich'; m.t = 2.8 + i++ * .8; } if (!this.sys.nahBei(S, 120) || this.ctx.minigames?.active) return; const w = zug.cars.filter((c) => c.m.tueren); if (!w.length) return;
    for (let j = 0, n = Math.min(this.platz, 2 + Math.random() * 3 | 0); j < n; j++) { const m = this.mensch(0, 0, 0, 0, { zug, c: pick(w), seite: S.side, halt: S, was: 'raus', t: .4 + j * .8, tuer: null }); m.tuer = pick(m.c.m.tueren); this.punkt(m, .7); m.x = V.x; m.y = V.y; m.z = V.z; m.h = wrap(m.c.heading - ((m.seite > 0) !== m.c.dreh ? 1 : -1) * Math.PI / 2); m.p.object3d.visible = false; }
  }
  gehen(dt) {
    const L = this.leute, w = this.ctx.world, P = this.ctx.player.pos; for (let i = L.length - 1; i >= 0; i--) {
      const m = L[i], o = m.p.object3d; let ziel = false, zx = 0, zz = 0, ende = m.weg; m.alter += dt; m.t -= dt;
      if (m.was === 'warte') { if (m.zug.disposed || m.alter > 120) m.was = 'bleibt'; } else if (m.was === 'gleich') { if (m.t < 0) m.was = 'hin'; } else if (m.was === 'hin' || m.was === 'rein') { if (m.zug.disposed || m.zug.tuer < .5 && m.was === 'hin') { m.was = 'bleibt'; m.alter = 0; } else { this.punkt(m, m.was === 'hin' ? 2.2 : .6); ziel = true; zx = V.x; zz = V.z; } } else if (m.was === 'raus') { if (m.t < 0) { o.visible = true; this.punkt(m, 2.6); ziel = true; zx = V.x; zz = V.z; } } else if (m.was === 'weg') { ziel = true; zx = m.wx; zz = m.wz; } else if (m.alter > 40) ende = true;
      m.v = 0; if (ziel) { const dx = zx - m.x, dz = zz - m.z, d = Math.hypot(dx, dz), v = m.was === 'hin' ? 1.9 : 1.45; if (d > .12) { const f = Math.min(1, v * dt / d); m.x += dx * f; m.z += dz * f; m.h += wrap(Math.atan2(-dx, -dz) - m.h) * Math.min(1, dt * 8); m.v = v; } else if (m.was === 'hin') m.was = 'rein'; else if (m.was === 'rein') m.weg = ende = true; else if (m.was === 'raus') { const T = m.zug.weg, A = {}, S = m.halt, s = T.project(m.x, m.z, S.s0 - 30, S.s1 + 30).s, e = clamp(s + (Math.random() < .5 ? -1 : 1) * (12 + Math.random() * 25), S.s0 + 2, S.s1 - 2), h = T.heading(e), q = S.side * (3 + Math.random() * .9); T.at(e, A); m.was = 'weg'; m.wx = A.x + Math.cos(h) * q; m.wz = A.z - Math.sin(h) * q; } else { m.was = 'bleibt'; m.alter = 0; } }
      let g = w.ground(m.x, m.z, m.y + .3, .4).y; if ((m.was === 'rein' || m.was === 'raus') && !m.zug.disposed) { m.c.toLocal(V.set(m.x, m.y, m.z)); if (Math.abs(V.x) < 1.9) g = m.c.object3d.position.y + m.c.m.bodenY; } m.y += (g - m.y) * Math.min(1, dt * 12); o.position.set(m.x, m.y, m.z); o.rotation.y = m.h; m.p.setSpeed(m.v); m.p.update(dt);
      const d = Math.hypot(m.x - P.x, m.z - P.z); if (ende && !m.weg && d < 30 && m.alter < 100) ende = false; if (ende || d > 190) { m.p.dispose(); o.removeFromParent(); L.splice(i, 1); }
    }
  }
}
