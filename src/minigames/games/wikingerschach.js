// Wikingerschach (Kubb) auf der Wallwiese unter dem Schloss, gegen Jule und Malte. In Wittenberg steht kein König in der Mitte, sondern der Kurfürst.
// Idee: Jede Sekunde die Frage: sicher einen Klotz treffen oder flach durchkegeln und den Kurfürsten riskieren? Fällt er zu früh, rettet genau einmal ein Ablassbrief.
// Bogen: zwei Runden aufbauen, ab der dritten Dämmerung (Abkürzung zum Kurfürsten), in der fünften Stechen: immer abwechselnd ein Wurf auf ihn, und er wird jedes Mal wackliger. Wer beim Gegner stört, sammelt Punkte und Klötze.
// Physik: Rapier über g.rapier(), zwei Teilschritte je 1/60 s, eigene Zwischenbilder für die Zeitlupe. Ablauf: ein Generator (match), der je Bild mit dt weiterläuft.
import { makeKit, underhand, clamp, lerp, damp, ease, bag } from '../lib/wikingerschach-kit.js';
import { makeStage, DIM } from '../lib/wikingerschach-buehne.js';
import { SAY, RUFE, ENDE } from '../lib/wikingerschach-sprueche.js';
const C = { x: -368, z: 163 }, HW = 2.2, HL = 3.6, NK = 5, NS = 5, G = 9.81, SWING = 1.15, LATE = 3, STECHEN = 5, NAI = 4, SCHWER = 460, LEICHT = 340, { kh, kw, qh, sl } = DIM;
const CSS = `.kb-st{left:50%;bottom:72px;transform:translateX(-50%);display:flex;gap:7px;opacity:0;transition:opacity .2s}.kb-st i{display:block;width:26px;height:7px;border-radius:4px;background:#e0b26a;box-shadow:inset 6px 0 0 #2f6fa8,0 2px 4px #0007;transition:.2s}.kb-st i.weg{background:#0005;box-shadow:none}.kb-st i.klotz{width:12px;height:20px;border-radius:3px;box-shadow:inset 0 5px 0 #c8402f,0 2px 4px #0007}.kb-st i.klotz.weg{box-shadow:none}.kb-st i.brief{width:17px;height:21px;margin:-7px 0 0 9px;border-radius:2px;background:radial-gradient(circle at 70% 78%,#b5392b 0 3.5px,transparent 4px),repeating-linear-gradient(#0000 0 3px,#8a6b3d 3px 4px),#f3ead6;box-shadow:0 2px 4px #0007}`;
/** Zielhilfe: bis zu welchem Winkel (rad) und Abstand (m) sie greift, und wie viel des Fehlers sie wegnimmt. Wer ohnehin trifft, bekommt keine */
const HILFE = [.08, 1.1, .3], hilft = (s) => s.fin || s.stats.hits > s.stats.throws * .3 ? .05 : HILFE[2];
const upY = (q) => 1 - 2 * (q.x * q.x + q.z * q.z);

export default {
  id: 'wikingerschach', cat: 'sport', wette: true, name: { de: 'Wikingerschach' },
  desc: { de: 'Fünf Klötze, fünf Stöcke, zwei Studenten. In der Mitte steht kein König, sondern der Kurfürst. Er fällt zuletzt. Fällt er vorher, rettet dich ein Ablassbrief. Du hast genau einen.' },
  how: [{ keys: 'Maus / ← →', de: 'Zielen' }, { keys: 'Leertaste / Maus links', de: 'Halten: Schwung holen. Loslassen: werfen' }, { keys: 'A D', de: 'An der Linie entlanggehen' }, { keys: 'W S', de: 'Hoher Bogen oder flach' }, { keys: 'Shift', de: 'Beim Loslassen: Überschlag, der Stock kegelt weiter' }, { keys: 'Leertaste', de: 'Dazwischenrufen, wenn die anderen den Arm hochreißen. Zu früh hilft ihnen' }],
  place: { x: C.x, z: C.z + HL + 1.8, heading: 0 }, radius: 3, hour: 18.2, weather: 'clear', countdown: false,
  score: { unit: { de: 'Punkte' }, better: 'high', medals: [20, 155, 245] },

  async load(g) {
    const s = g.s, { THREE, ctx } = g, w = g.world; s.dt = 0; s.bodies = []; s.kubbs = []; s.sticks = []; s.pts = 0; s.round = 1; s.loft = .5; s.px = 0; s.yaw = 0; s.t = 0; s.ablass = true; s.stats = { throws: 0, hits: 0 };
    // Ebene durch das Gelände, damit die Klötze sauber stehen (Abweichung hier unter 5 cm)
    let n = 0, sy = 0, sxy = 0, szy = 0, sxx = 0, szz = 0; for (let x = -4; x <= 4; x++) for (let z = -6; z <= 6; z++) { const y = w.height(C.x + x, C.z + z); n++; sy += y; sxy += x * y; szy += z * y; sxx += x * x; szz += z * z; } const a = sy / n + .02, bx = sxy / sxx, bz = szy / szz;
    this._g = a; s.y = (x, z) => a + bx * (x - C.x) + bz * (z - C.z); const nrm = new THREE.Vector3(-bx, 1, -bz).normalize(), q = s.qP = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), nrm), e = new THREE.Euler().setFromQuaternion(q);
    const K = s.K = makeKit(g, CSS), S = s.S = makeStage(g, K, C, HW, HL, s.y), P = s.P = await g.rapier();
    P.fixed({ x: C.x - nrm.x * .5, y: a - nrm.y * .5, z: C.z - nrm.z * .5, w: 60, h: 1, d: 60, rot: [e.x, e.y, e.z], friction: .95, bounce: .1 });
    const W = P.w, step = W.step.bind(W); W.timestep = 1 / 120; s.acc = 0; s.hits = [];
    W.step = () => { for (const o of s.bodies) { o.p0.copy(o.p1); o.q0.copy(o.q1); } for (let i = 0; i < 2; i++) { step(); this.impacts(g); } for (const o of s.bodies) { o.p1.copy(o.b.translation()); o.q1.copy(o.b.rotation()); } };
    for (let i = 0; i < NK * 2; i++) { const k = this.body(g, P.box({ x: C.x, y: a + 1, z: C.z, w: kw, h: kh, d: kw, density: 480, friction: .7, bounce: .12, ccd: true }), S.kubb(), 'k'); k.mark = S.mark(); k.home = ((i % NK) / (NK - 1) - .5) * 2 * (HW - .22); s.kubbs.push(k); }
    s.king = this.body(g, P.box({ x: C.x, y: a + 1, z: C.z, w: DIM.qw, h: qh, d: DIM.qw, density: SCHWER, friction: .8, bounce: .08, ccd: true }), S.king, 'q'); s.king.mark = S.mark(); s.king.up = true;
    s.kubbs.forEach((k, i) => { k.side = i < NK ? 'N' : 'S'; k.base = true; this.stand(g, k, k.home, (i < NK ? -1 : 1) * (HL - .04)); }); this.stand(g, s.king, 0, 0);
    // Figuren
    await underhand();
    s.ai = [{ name: 'Jule', x: -1.5, o: { seed: 417, outfit: 'student', female: true, age: 23, height: 1.7, hair: 'zopf', hairColor: '#b5652f', hat: false }, flat: true }, { name: 'Malte', x: 1.6, o: { seed: 902, outfit: 'student', age: 24, height: 1.86, hair: 'strubbel', beard: 'stoppel', glasses: true, hat: false }, flat: false }];
    for (const p of s.ai) { p.fig = g.person(p.o); p.obj = p.fig.object3d; p.h = p.name === 'Malte' ? 2.05 : 1.92; p.z = -HL - 1.35; p.hx = p.x; p.head = Math.PI; p.sw = { a: 0 }; p.stick = S.stick(); p.stick.visible = false; this.seat(g, p); }
    s.you = { name: 'Du', obj: ctx.player.object3d, h: 1.95 };
    for (const [k, l] of Object.entries(SAY)) (s.say ??= {})[k] = bag(() => g.rnd(), l); s.ruf = bag(() => g.rnd(), RUFE);
    // Räder am Rand, falls es Fahrzeuge gibt
    for (const [x, z, h, c] of [[HW + 2.6, 2.1, .5, '#c8402f'], [HW + 3.1, 2.9, .62, '#2f6fa8']]) try { g.vehicle('fahrrad', C.x + x, C.z + z, h, { color: c }); } catch { /* ohne Rad geht es auch */ }
    s.held = { stock: S.stick(), klotz: S.kubb() }; for (const [k, m] of Object.entries(s.held)) { m.visible = false; m.castShadow = false; S.grip.add(m); m.position.set(0, 0, k === 'stock' ? -.15 : -.09); m.rotation.x = -Math.PI / 2; }
    s.stEl = K.mk('kb-st'); g.tick((dt) => this.tick(g, dt)); this.parkPlayer(g, true); K.view(this.v(3.4, 1.9, 5.6), this.v(-1, .7, -2), { cut: true, fov: 42 }); K.useCam(); this.hudAll(g);
  },
  start(g) { g.ctx.audio.music('festival'); g.s.co = this.match(g); g.s.co.next(); },
  stop(g) { g.ctx.audio.music(null); g.ctx.time.scale = 1; g.ctx.player.setVisible?.(true); g.ctx.sky.setHour?.(g.oldHour ?? g.ctx.sky.hour); },
  update(g, dt) { const s = g.s; s.dt = dt; s.t += dt; s.co?.next(dt); },

  // ---------- Hilfen ----------
  v(x, y, z) { return { x: C.x + x, y: this._g + y, z: C.z + z }; },
  body(g, b, m, type) { const { THREE } = g, o = { b, m, type, p0: new THREE.Vector3(), p1: new THREE.Vector3(), q0: new THREE.Quaternion(), q1: new THREE.Quaternion(), v: { x: 0, y: 0, z: 0 }, up: true, tw: null }; b.enableCcd(true); g.s.bodies.push(o); return o; },
  /** Körper hart setzen */
  set(o, p, q) { o.b.setTranslation(p, true); o.b.setRotation(q, true); o.b.setLinvel({ x: 0, y: 0, z: 0 }, true); o.b.setAngvel({ x: 0, y: 0, z: 0 }, true); o.p0.copy(p); o.p1.copy(p); o.q0.copy(q); o.q1.copy(q); o.v.x = o.v.y = o.v.z = 0; },
  /** Klotz bei (x, z) (Feldkoordinaten) aufrecht hinstellen, wahlweise mit Bewegung */
  stand(g, k, x, z, T = 0, delay = 0) {
    const s = g.s, { THREE } = g, h = k.type === 'q' ? qh : kh, X = C.x + x, Z = C.z + z, p = new THREE.Vector3(X, s.y(X, Z) + h / 2 + .002, Z), yaw = k.type === 'q' ? 0 : g.rnd(-.12, .12), q = s.qP.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw)); k.x = x; k.z = z; k.up = true; k.got = false; k.rest = q;
    if (!T) { k.b.setEnabled(true); return this.set(k, p, q); } k.b.setEnabled(false); k.tw = { t: -delay, T, p, q, a: k.m.position.clone(), b: k.m.quaternion.clone() };
  },
  up(k) { return upY(k.q1); },
  standing(g, side) { return g.s.kubbs.filter((k) => k.side === side && k.up); },
  /** Was darf jetzt umfallen? Erst Klötze auf der Wiese, dann die Grundlinie, dann der Kurfürst */
  targets(g, side) { const l = this.standing(g, side), f = l.filter((k) => !k.base), t = f.length ? f : l.length ? l : [g.s.king]; return t[0] !== g.s.king && this.frei(g, side) ? [...t, g.s.king] : t; },
  /** Darf der Kurfürst fallen? Ab der Dämmerung reicht es, wenn vorn nichts mehr steht */
  frei(g, side) { const l = this.standing(g, side); return !l.length || !!g.s.late && l.every((k) => k.base); },
  /** Der Kurfürst steht fest, solange er nicht dran ist. Danach genügt ein ordentlicher Treffer */
  gewicht(g, w) { const s = g.s; if (s.wiegt !== w) { s.wiegt = w; s.king.b.collider(0).setDensity?.(w); } },
  hudAll(g) { const s = g.s; const st = s.stechen; g.hud('r', { de: 'Runde' }, st ? 'Stechen' : s.round); g.hud('d', { de: 'Klötze drüben' }, st ? null : this.standing(g, 'N').length); g.hud('m', { de: 'Klötze bei dir' }, st ? null : this.standing(g, 'S').length); g.hud('points', { de: 'Punkte' }, s.pts); g.points = s.pts; },
  pts(g, n, pos, txt, big) { const s = g.s; s.pts = Math.max(0, s.pts + n); s.K.pop(txt ?? '+' + n, pos, { size: big ? 46 : 32, color: big ? '#fff0a8' : '#ffe08a' }); this.hudAll(g); },
  quip(g, k, chance = 1) { const s = g.s; if (chance < 1 && Math.random() > chance) return; const [n, x] = s.say[k](), w = s.ai.find((p) => p.name === n); s.K.say(w, x); if (!w.stick.visible) w.fig.play?.('talk', { once: true }); w.fig.lookAt?.(g.ctx.camera.position); },
  sticks(g, n, all = NS, cls = '') { const e = g.s.stEl; e.style.opacity = all ? 1 : 0; e.innerHTML = Array.from({ length: all }, (_, i) => `<i class="${cls}${i >= n ? ' weg' : ''}"></i>`).join('') + (g.s.ablass && !g.s.stechen ? '<i class="brief"></i>' : ''); },
  parkPlayer(g, show) { const p = g.ctx.player, x = C.x + HW + .6, z = C.z + HL - 2.2; p.teleport(x, z, .5); p.setVisible?.(show); },
  seat(g, p) { const X = C.x + p.x, Z = C.z + p.z; p.obj.position.set(X, g.s.y(X, Z), Z); p.obj.rotation.y = p.head; },
  /** Figur zu x gehen lassen */
  walk(g, p, x, z, dt) { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), v = 2.9; if (d < .04) { if (p.go) { p.go = false; p.fig.setSpeed?.(0); } p.head = damp(p.head, Math.PI, 9, dt); this.seat(g, p); return true; } const k = Math.min(1, v * dt / d); p.x += dx * k; p.z += dz * k; p.go = true; p.fig.setSpeed?.(v); let h = Math.atan2(-dx, -dz); while (h < Math.PI - Math.PI) h += Math.PI * 2; p.head = damp(p.head, h, 12, dt); this.seat(g, p); return false; },

  // ---------- Physikfolgen ----------
  impacts(g) {
    const s = g.s; let wood = 0, w = null, soil = 0, so = null;
    for (const o of s.bodies) { if (!o.b.isEnabled() || o.tw) continue; const v = o.b.linvel(), dx = v.x - o.v.x, dy = v.y - o.v.y + (Math.abs(v.y) > .1 ? G / 120 : 0), dz = v.z - o.v.z, d = Math.hypot(dx, dy, dz); o.v.x = v.x; o.v.y = v.y; o.v.z = v.z; if (d < .45) continue; if (o.type !== 's' && o !== s.fly) { if (d > wood) { wood = d; w = o; } } else if (d > soil) { soil = d; so = o; } if (o.type === 's' || o === s.fly) if (!o.ground && dy > .5) { o.ground = true; o.b.setAngularDamping(o.type === 's' ? o.topspin ? .7 : 2.4 : 5); o.b.setLinearDamping(o.type === 's' ? o.topspin ? .5 : 1.3 : 3.4); } }
    if (wood) s.hits.push({ wood, o: w }); else if (soil > .8) s.hits.push({ soil, o: so });
  },
  tick(g, dt) {
    const s = g.s, { K, S } = s; s.acc = Math.min(.1, s.acc + dt); while (s.acc >= 1 / 60) s.acc -= 1 / 60; const a = s.acc * 60;
    for (const o of s.bodies) { if (o.tw) { const t = o.tw; t.t += dt; const k = ease(t.t / t.T); if (t.t > 0) { o.m.position.lerpVectors(t.a, t.p, k); o.m.position.y += Math.sin(k * Math.PI) * .12; o.m.quaternion.slerpQuaternions(t.b, t.q, k); } if (t.t >= t.T) { o.tw = null; o.b.setEnabled(true); this.set(o, t.p, t.q); g.sound('wood', { pos: t.p, vol: .25, rate: .7 }); K.dust(t.p.clone().setY(t.p.y - kh / 2), { n: 4, color: '#a7b56c', v: .4, up: .2, life: .4, a: .35 }); } } else { o.m.position.lerpVectors(o.p0, o.p1, a); o.m.quaternion.slerpQuaternions(o.q0, o.q1, a); } }
    // Töne und Späne gesammelt, höchstens drei je Bild
    let n = 0; for (const h of s.hits) { if (n++ > 2) break; const p = h.o.p1; if (h.wood) { g.sound('wood', { pos: p, vol: clamp(.25 + h.wood * .16, 0, 1), rate: h.o.type === 'q' ? .72 : .95 + Math.random() * .25 }); if (h.wood > 1) { K.chips(p, { n: 5 + h.wood * 2 | 0, v: 1.2 + h.wood * .3, floor: s.y(p.x, p.z) }); K.shake(clamp(h.wood * .11, .1, .5)); } } else { g.sound('thud', { pos: p, vol: clamp(h.soil * .09, .1, .5), rate: 1.2 }); K.chips(p, { n: 5, colors: ['#6f9a45', '#4c7030', '#8b7048'], v: 1.1, up: 1.8, size: .8, floor: s.y(p.x, p.z) }); } } s.hits.length = 0;
    // Marken
    const list = s.show ?? []; for (const k of [...s.kubbs, s.king]) { const m = k.mark, on = list.includes(k) && k.up && !k.tw; m.visible = on; if (on) { const h = k.type === 'q' ? qh + .22 : kh + .14; m.position.set(k.p1.x, s.y(k.p1.x, k.p1.z) + .06, k.p1.z); m.a.position.y = h + Math.sin(s.t * 5 + k.p1.x * 2) * .03; m.a.rotation.y = s.t * 2; m.r.scale.setScalar(k.type === 'q' ? 1.35 : 1); } }
    S.update(s.t); const f = s.fly; for (const p of s.ai) { if (p.goal) { if (this.walk(g, p, p.goal[0], p.goal[1], dt)) p.goal = null; } else if (!p.go && Math.abs(p.head - Math.PI) > .01) { p.head = damp(p.head, Math.PI, 7, dt); this.seat(g, p); } p.hop = Math.max(0, (p.hop ?? 0) - dt); if (f?.type === 's' && !p.hop && !p.stick.visible && f.v.z < -.5 && Math.hypot(f.p1.x - C.x - p.x, f.p1.z - C.z - p.z) < .75 && f.p1.y < this._g + 1.2) { p.hop = 3; p.fig.play?.('jump', { once: true }); this.quip(g, 'hui'); } p.fig.update?.(dt); } K.frame(dt);
  },
  /** Wurf: Ort, Kurs ψ (0 = nach Norden, + = nach Osten), Steigung, Weite bis zur Zielhöhe */
  launch(g, { type, k, from, psi, loft, dist, spin, m }) {
    const s = g.s, { THREE } = g, gy = s.y(from.x, from.z), h = from.y - gy - .15, cl = Math.cos(loft), v = Math.sqrt(G * dist * dist / (2 * cl * cl * Math.max(.05, dist * Math.tan(loft) + h))), f = new THREE.Vector3(Math.sin(psi), 0, -Math.cos(psi)), r = new THREE.Vector3(Math.cos(psi), 0, Math.sin(psi));
    let o = k; const tilt = g.rnd(.3, .52) * (g.rnd() < .5 ? -1 : 1), ax = f.clone().multiplyScalar(.45).add(new THREE.Vector3(0, 1, 0)).normalize().applyAxisAngle(f, tilt), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), ax);
    if (type === 's') { const b = s.P.cylinder({ x: from.x, y: from.y, z: from.z, r: DIM.sr, h: sl, density: 690, friction: .5, bounce: .22 }); o = this.body(g, b, m ?? s.S.stick(), 's'); o.topspin = spin < 0; s.sticks.push(o); } else { o.b.setEnabled(true); o.b.setAngularDamping(.1); o.b.setLinearDamping(0); }
    o.ground = false; this.set(o, from, q); const vx = f.x * v * cl, vz = f.z * v * cl, vy = v * Math.sin(loft); o.b.setLinvel({ x: vx, y: vy, z: vz }, true); o.v.x = vx; o.v.y = vy; o.v.z = vz; o.b.setAngvel({ x: r.x * spin + f.x * .6 * tilt, y: 0, z: r.z * spin + f.z * .6 * tilt }, true); o.m.position.copy(from); o.m.visible = true; s.fly = o; g.sound('whoosh', { pos: from, vol: .5, rate: .9 + v * .03 }); return o;
  },
  /** Stock liegt: bleibt sichtbar, stört aber nicht mehr */
  dead(g, o) { const c = o.b.collider(0); c.setSensor(true); o.b.setBodyType(g.s.P.R.RigidBodyType.Fixed, false); },
  clearSticks(g) { const s = g.s; for (const o of s.sticks) { s.P.remove(o.b); o.m.removeFromParent(); s.bodies.splice(s.bodies.indexOf(o), 1); } s.sticks = []; },
  /** wartet, bis der Wurf ausgelaufen ist. watch(t, o) je Bild. Zählt Umfaller auf Seite side. */
  *flight(g, o, side, watch) {
    const s = g.s, K = s.K, mine = side === 'N', valid = this.targets(g, side), res = { n: 0, bad: [], king: false, wob: false, valid }; let t = 0, calm = 0, first = true, kt = 0; this.gewicht(g, s.stechen ? Math.max(150, 490 - 60 * s.stechen) : this.frei(g, side) ? LEICHT : SCHWER);
    while (t < 5) {
      const dt = yield; t += dt; watch?.(t, o); const alive = this.standing(g, side);
      for (const k of alive) { const u = this.up(k); if (u < .62 && !k.got) { const free = !k.base || !alive.some((q) => !q.base && !q.got && q.up); if (free) { k.got = true; k.up = false; res.n++; s.stats.hits += mine; this.scored(g, k, res, mine); } else if (!res.bad.includes(k)) res.bad.push(k); } else if (u < .995 && u > .8) res.wob = true; }
      // vordere liegen inzwischen: hintere zählen doch
      if (res.bad.length && !alive.some((q) => !q.base && q.up)) for (const k of res.bad.splice(0)) { k.got = true; k.up = false; res.n++; s.stats.hits += mine; this.scored(g, k, res, mine); }
      const ku = this.up(s.king); if (ku < .9985 && first && ku > .6) { res.near = true; } if (ku < .985 && !kt && ku > .5) { kt = 1; K.slow(.3, .9); K.shake(.25); g.sound('creak', { vol: .6 }); K.view(K.cam.P, s.king.p1, { fov: 34, k: 7 }); } if (ku < .55 && !res.king) { res.king = true; s.king.up = false; res.ok = this.frei(g, side); K.slow(.22, 1.3); K.shake(.7); g.sound(res.ok ? 'cheer' : 'fail', { vol: .9 }); g.sound('thud', { vol: .9, rate: .6 }); }
      const v = o.b.linvel(), w = o.b.angvel(), sp = Math.hypot(v.x, v.y, v.z), far = Math.hypot(o.p1.x - C.x, o.p1.z - C.z) > 11, move = [...alive, s.king].some((k) => { if (k.tw || k.b.isSleeping()) return false; const a = k.b.angvel(), b = k.b.linvel(); return Math.hypot(a.x, a.y, a.z) > .25 || Math.hypot(b.x, b.y, b.z) > .12; });
      calm = (far || sp < .45 && Math.hypot(w.x, w.y, w.z) < 2.2) && !move ? calm + dt : 0; if (t > .5 && calm > (res.king ? .8 : .12)) break; if (t > 2.6 && !move && !res.king) break;
    }
    s.fly = null; if (o.type === 's') this.dead(g, o); return res;
  },
  /** ein Klotz ist gefallen */
  scored(g, k, res, mine) { const s = g.s, K = s.K, p = k.p1.clone(); p.y += .35; K.dust(k.p1, { n: 7, color: '#b7a878', v: .9 }); if (mine) { const m = res.n, n = (k.base ? 10 : 5) + (m === 1 ? 0 : m === 2 ? 5 : 15); this.pts(g, n, p, m === 1 ? '+' + n : m === 2 ? 'Doppelt! +' + n : `${m} auf einmal! +${n}`, m > 1); g.sound(m > 1 ? 'chime' : 'pickup', { vol: .7, rate: 1 + m * .12 }); if (m === 1) K.slow(.35, .3); else { K.slow(.25, .5); K.shake(.4); } } else { K.pop('−1', p, { color: '#ffb3a1', size: 28 }); this.hudAll(g); K.slow(.45, .22); } if (!this.standing(g, k.side).length) { K.slow(.25, .7); } },
  *wait(sec) { let t = 0; while (t < sec) t += yield; },
  pressed(g) { const i = g.input; return i.pressed('jump') || i.pressed('fire') || i.pressed('use'); },

  // ---------- Ablauf ----------
  *match(g) {
    const s = g.s, K = s.K; this._g = s.y(C.x, C.z); if (g.ctx.save.get('best', {})[this.id] == null || g.opt.intro) yield* this.intro(g); else { K.big('Du fängst an', 'Leuchtende Klötze zählen', 1.7); g.sound('whistle', { vol: .4 }); yield* this.wait(.5); }
    for (; ; s.round++) { this.hudAll(g); if (s.round === STECHEN) { this.dusk(g); yield* this.stechen(g); break; } if (s.round === LATE) { s.late = true; K.big('Dämmerung!', 'Die hintere Reihe ist egal: vorn abräumen, dann der Kurfürst', 2.4, '#ffcf8a'); this.quip(g, 'daemmerung'); g.ctx.audio.music('tense'); g.sound('bell', { vol: .6 }); yield* this.wait(1.4); } this.dusk(g); yield* this.yourTurn(g); if (s.over) break; yield* this.theirTurn(g); if (s.over) break; }
    yield* this.ending(g);
  },
  dusk(g) { const s = g.s, S = g.ctx.sky, u = 18.2 + Math.min(1, (s.round - 1) / 4) * 2.2, h = S.tagstunde?.(u) ?? u; if (Math.abs((s.h ?? 0) - h) > .05) { s.h = h; S.setHour?.(h); } },
  *intro(g) {
    const s = g.s, K = s.K; K.bars(true); let skip = false; const shot = function* (self, p0, p1, look, fov, sec, big, sub, show) { K.view(p0, look, { fov, cut: true }); s.show = show; K.big(big, sub, sec); g.sound('pop', { vol: .5 }); let t = 0; while (t < sec && !skip) { const dt = yield; t += dt; const k = t / sec; K.view(self.mixv(p0, p1, k), look, { fov, k: 30 }); if (t > .3 && self.pressed(g)) skip = true; } };
    const V = (x, y, z) => ({ x: C.x + x, y: this._g + y, z: C.z + z });
    yield* shot(this, V(-2.6, 1.1, -.6), V(2, 1.1, -.4), V(0, .2, -HL), 38, 3, 'Wirf ihre Klötze um', 'Fünf Stöcke je Runde. Was leuchtet, zählt.', this.standing(g, 'N'));
    if (!skip) yield* shot(this, V(1.9, .8, 5.7), V(-.6, .9, 5.5), V(.2, .15, HL - .4), 36, 3, 'Was fällt, fliegt zurück', 'Und steht dann mitten auf der Wiese. Die kommen zuerst dran.', this.standing(g, 'S'));
    if (!skip) yield* shot(this, V(.9, .5, 1.35), V(-.5, .62, 1.1), V(0, .34, 0), 38, 3.4, 'Der Kurfürst fällt zuletzt', 'Fällt er früher, hilft nur dein Ablassbrief. Einmal.', [s.king]);
    s.show = null; K.bars(false); K.big('Du fängst an!', '', 1.2); g.sound('whistle', { vol: .4 });
  },
  mixv(a, b, k) { const o = this._m ??= { x: 0, y: 0, z: 0 }; o.x = lerp(a.x, b.x, k); o.y = lerp(a.y, b.y, k); o.z = lerp(a.z, b.z, k); return o; },

  // ----- Du -----
  *yourTurn(g) {
    const s = g.s, K = s.K; this.clearSticks(g); this.parkPlayer(g, false); s.show = null; for (const p of s.ai) p.goal = [p.name === 'Jule' ? -HW - .55 : HW + .55, -HL - 1.2];
    const back = s.kubbs.filter((k) => k.side === 'S' && !k.up); s.line = HL;
    if (back.length) { this.quip(g, 'duZurueck', s.round < 4 ? 1 : .4); let i = 0; for (const k of back) { this.sticks(g, back.length - i, back.length, 'klotz'); yield* this.yourThrow(g, 'klotz', k); i++; } yield* this.settle(g, back, 'N'); }
    const left = this.standing(g, 'S').filter((k) => !k.base); if (left.length) { s.line = clamp(Math.min(...left.map((k) => k.z)), .8, HL); this.quip(g, 'duVor'); K.big('Du darfst vorrücken', '', 1.3); }
    for (let i = 0; i < NS; i++) { const t = this.targets(g, 'N'), fin = t[0] === s.king; if (fin && !s.fin) { s.fin = true; this.quip(g, 'finale'); K.big('Jetzt der Kurfürst!', 'Ruhige Hand', 1.6, '#ffe08a'); g.ctx.audio.music('tense'); g.sound('chime', { vol: .7 }); } if (fin) s.line = HL;
      s.show = t; this.sticks(g, NS - i); const res = yield* this.yourThrow(g, 'stock'); s.stats.throws++; s.left = NS - i - 1;
      if (res.king) { if (res.ok) s.over = 'sieg'; else if (s.ablass) yield* this.ablass(g); else s.over = 'koenig'; return; } for (const k of res.bad) { this.stand(g, k, k.home, -(HL - .04), .5); } if (res.bad.length) { this.quip(g, 'ungueltig'); K.pop('Zählt nicht!', res.bad[0].p1, { color: '#ffb3a1', size: 28 }); yield* this.wait(.55); }
      else if (res.n) this.quip(g, res.n > 2 ? 'dreifach' : res.n > 1 ? 'doppelt' : 'treffer', res.n > 1 ? 1 : .55); else if (res.near) this.quip(g, 'koenigKnapp'); else if (res.wob) this.quip(g, 'kippelt'); else this.quip(g, 'daneben', .6);
      if (res.n) for (const p of s.ai) if (Math.random() < .4) p.fig.play?.('shrug', { once: true }); }
    this.sticks(g, 0, 0); s.show = null; yield* this.wait(.35);
  },
  /** Der Kurfürst fiel zu früh: einmal verzeiht er. Er steht wieder auf, der Rest des Zuges ist weg */
  *ablass(g) {
    const s = g.s, K = s.K, k = s.king; s.ablass = false; this.sticks(g, 0, 0); yield* this.wait(.5); K.big('Ablassbrief!', 'Der Kurfürst verzeiht. Genau einmal.', 2.2, '#ffe08a'); K.pop('Dein Zug ist vorbei', k.p1, { color: '#ffb3a1', size: 26, ms: 1500 }); g.sound('bell', { vol: .6 }); g.sound('paper', { vol: .7 }); this.quip(g, 'ablass'); K.view(this.v(1.1, .9, 2), this.v(0, .3, 0), { fov: 40, k: 3 }); yield* this.wait(1); this.stand(g, k, 0, 0, .7); s.show = null; yield* this.wait(1.3);
  },
  /** letzte Runde: immer abwechselnd ein Stock auf den Kurfürsten. Wer mehr eigene Klötze stehen hat, darf vorweg werfen. Nach jedem Paar steht er wackliger */
  *stechen(g) {
    const s = g.s, K = s.K, vor = clamp(this.standing(g, 'S').length - this.standing(g, 'N').length, -2, 2), n = Math.abs(vor), ich = vor >= 0; s.stechen = 1; s.late = true; s.show = null; this.clearSticks(g); this.sticks(g, 0, 0); this.hudAll(g); g.ctx.audio.music('tense'); g.sound('bell', { vol: .7 }); this.parkPlayer(g, true);
    s.kubbs.forEach((k, i) => { k.side = 'Z'; k.b.setLinearDamping(0); k.b.setAngularDamping(0); this.stand(g, k, (i % 2 ? 1 : -1) * (HW + .3), -1.7 + (i >> 1) * .85, .8, i * .05); }); if (this.up(s.king) < .98 || Math.hypot(s.king.p1.x - C.x, s.king.p1.z - C.z) > .05) this.stand(g, s.king, 0, 0, .5);
    K.view(this.v(2.6, 1.5, 3.4), this.v(0, .3, 0), { fov: 40, k: 2.4 }); K.big('Stechen!', 'Nur noch der Kurfürst zählt, immer abwechselnd', 2.6, '#ffcf8a'); this.quip(g, 'stechen'); yield* this.wait(2.5); K.big(n ? ich ? `${n === 1 ? 'Ein Wurf' : 'Zwei Würfe'} extra für dich` : `${n === 1 ? 'Ein Wurf' : 'Zwei Würfe'} extra für die beiden` : 'Gleichstand', n ? 'Weil mehr Klötze stehen geblieben sind' : 'Du fängst an', 1.7, ich ? '#cfe8a8' : '#ffb3a1'); yield* this.wait(1.2);
    const zug = [...Array(n).fill(ich), ...Array.from({ length: 12 }, (_, i) => i % 2 === 0 === ich)]; let w = 0;
    for (const [i, du] of zug.entries()) {
      s.stechen = 1 + Math.max(0, i - n >> 1); s.show = [s.king]; if (i === n + 2) K.big('Er wackelt schon', 'Jeder Wurf lockert ihn weiter', 1.4, '#ffe08a');
      if (du) { this.parkPlayer(g, false); s.line = HL; for (const p of s.ai) p.goal = [p.name === 'Jule' ? -HW - .75 : HW + .75, -HL - 1.2]; this.sticks(g, 1, 1); const res = yield* this.yourThrow(g, 'stock'); s.stats.throws++; this.sticks(g, 0, 0); if (res.king) { s.over = 'sieg'; return; } this.quip(g, res.near || res.wob ? 'koenigKnapp' : 'daneben', .8); }
      else { this.parkPlayer(g, true); s.rufe = 0; const res = yield* this.theirThrow(g, s.ai[w++ % 2], [s.king], HL, true); if (res.king) { s.over = 'verloren'; return; } if (!res.dis) this.quip(g, 'wirDaneben', .7); }
    }
    K.big('Windstoß!', 'Dem Kurfürsten reicht’s. Er legt sich hin.', 2, '#cfe8ff'); g.sound('wind', { vol: .7 }); s.king.b.setAngvel({ x: -5, y: 0, z: 0 }, true); s.over = 'wind'; yield* this.wait(1.4);
  },
  /** ein eigener Wurf: zielen, schwingen, loslassen */
  *yourThrow(g, type, k) {
    const s = g.s, { K, S } = s, I = g.input, { THREE, ctx } = g, stock = type === 'stock', z0 = s.line, fin = s.show?.[0] === s.king, arm = S.arm; let p = 0, hold = 0, on = false, age = 0, st = 0, ruhe = 0, mode = s.mode ?? 'taste', mx = I.mouse.x;
    for (const [n, m] of Object.entries(s.held)) m.visible = n === type; arm.visible = true; arm.position.set(.3, -.6, .1); if (k) { k.m.visible = false; k.b.setEnabled(false); }
    const D0 = .9, D1 = z0 + HL + 2.4, P = (d) => (d - D0) / (D1 - D0), from = new THREE.Vector3(), ray = new THREE.Vector3(), hx = .17, hz = .3;
    const marks = stock ? [{ p: P(z0 - hz), icon: 'hut', on: fin, color: fin ? '#ffe08a' : '#ff8a70' }, ...(fin ? [] : [...new Set((s.show ?? []).map((q) => Math.round((z0 - q.p1.z + C.z - hz) * 2) / 2))].map((d) => ({ p: P(d), icon: 'klotz', on: true, color: '#ffe08a' })))] : [{ p: P(z0 - hz), icon: 'hut', color: '#ff8a70' }], zone = stock ? null : [P(z0 - hz + .55), P(z0 + HL - hz - .25)];
    K.gauge.show(true); K.gauge.set({ p: 0, marks, zone }); K.hint(s.stats.throws < 2 ? (stock ? '<kbd>Leertaste</kbd> halten und beim gelben Klotz-Zeichen loslassen' : '<kbd>Leertaste</kbd> halten, im grünen Bereich loslassen') : '');
    let psi = 0; const amp = (fin ? .017 : .0065) * (s.late ? 1.2 : 1);
    for (;;) {
      const dt = yield; age += dt; ruhe += dt; if (on || I.axis('x') || I.axis('y')) ruhe = 0; if (ruhe > 10) { ruhe = -6; this.quip(g, 'warten'); } // Gehen
      const arrows = (I.keys?.has('ArrowRight') ? 1 : 0) - (I.keys?.has('ArrowLeft') ? 1 : 0), ax = clamp(I.axis('x') - arrows, -1, 1); s.px = clamp(s.px + ax * 2.1 * dt, -HW + .05, HW - .05); if (Math.abs(ax) > .3) { st += dt; if (st > .34) { st = 0; g.sound('step', { vol: .3 }); } }
      s.loft = clamp(s.loft + I.axis('y') * .75 * dt, .2, .98); // Bogen
      if (Math.abs(I.mouse.x - mx) > 1) { mode = 'maus'; mx = I.mouse.x; ruhe = Math.min(ruhe, 0); } if (arrows || I.lastDevice === 'gamepad' && Math.abs(I.look.x) > .5) mode = 'taste'; s.mode = mode; from.set(C.x + s.px + hx, s.y(C.x + s.px, C.z + z0) + .82, C.z + z0 - hz);
      if (mode === 'taste') s.yaw += arrows * .5 * dt + (I.lastDevice === 'gamepad' ? I.look.x * (I.klein ? .001 : .0016) : 0); else if (!s.bot) { ray.set(I.mouse.x / innerWidth * 2 - 1, -(I.mouse.y / innerHeight) * 2 + 1, .5).unproject(ctx.camera).sub(ctx.camera.position).normalize(); const q = ray.y < -.02 ? (ctx.camera.position.y - this._g - .15) / -ray.y : 99, L = Math.min(q, 9), X = ctx.camera.position.x + ray.x * L, Z = ctx.camera.position.z + ray.z * L; if (Z < from.z - .5) s.yaw = Math.atan2(X - from.x, from.z - Z); }
      s.yaw = clamp(s.yaw, -.6, .6); psi = s.yaw + (s.bot ? 0 : 1) * amp * (1 + hold * .5) * (Math.sin(s.t * 1.9) + .6 * Math.sin(s.t * 3.1 + 1));
      // Schwung: Pendel, 0 → 1 → 0
      if (!on && age > .12 && (I.pressed('jump') || I.pressed('fire'))) { on = true; hold = 0; g.sound('whoosh', { vol: .22, rate: .6 }); }
      if (on) { hold += dt; const q = p; p = .5 - .5 * Math.cos(Math.PI * hold / SWING); if (fin && Math.floor(hold * 3) !== Math.floor((hold - dt) * 3)) g.sound('thud', { vol: .3, rate: .5 }); if (!I.down('jump') && !I.down('fire')) { if (hold < .1) { on = false; p = 0; } else { p = Math.max(p, .02); break; } } }
      // Bild: Arm, Bogen, Linie, Kamera
      const back = on ? p * 1.5 : Math.sin(s.t * 1.6) * .05; arm.rotation.set(damp(arm.rotation.x, 1.3 - back * 1.2, 16, dt), 0, .05); arm.position.y = damp(arm.position.y, -.04 - back * .05, 9, dt); arm.position.x = .25; arm.position.z = back * .06;
      const dist = lerp(D0, D1, on ? p : P(z0 + (stock ? fin ? 0 : HL : 1.5) - hz)); this.preview(g, from, psi, s.loft, dist, on); K.gauge.set({ p, marks, zone });
      const cx = s.px * .97, cy = psi * .32, yy = this._g; K.view({ x: C.x + cx - .02, y: yy + 1.58, z: C.z + z0 + .75 }, { x: C.x + cx + Math.sin(cy) * 6, y: yy + (z0 < 2.4 ? .3 : .44), z: C.z + z0 + .75 - Math.cos(cy) * 6 }, { fov: fin ? 31 : z0 < 2.4 ? 44 : 35.5, k: age < .9 ? 6 : 12 });
    }
    // los
    const topspin = stock && I.down('sprint'); let dist = lerp(D0, D1, p); if (stock) { let m = 1, z = null; for (const q of s.show ?? []) { const a = Math.atan2(q.p1.x - from.x, from.z - q.p1.z), d = Math.hypot(q.p1.x - from.x, q.p1.z - from.z), e = Math.hypot((a - psi) / HILFE[0], (d - dist) / HILFE[1]); if (e < m) { m = e; z = [a, d]; } } if (z) { const h = hilft(s); psi = lerp(psi, z[0], h); dist = lerp(dist, z[1], h); } } /* knapp daneben wird ein Stück herangezogen */ K.gauge.show(false); K.hint(''); S.aim.visible = S.dots.visible = false; s.held[type].visible = false; const o = this.launch(g, { type: stock ? 's' : 'k', k, from, psi, loft: s.loft, dist, spin: stock ? topspin ? -15 : 7 : 3.5 }); if (k) k.m.visible = true;
    const swingOut = (t) => { arm.rotation.x = lerp(arm.rotation.x, 2.3, .3); if (t > .28) arm.position.y -= .03; if (t > .6) arm.visible = false; };
    if (!stock) { let t = 0; while (t < .62) { t += yield; swingOut(t); } arm.visible = false; return null; }
    const f = { x: Math.sin(psi), z: -Math.cos(psi) }, tz = fin ? 0 : -HL, res = yield* this.flight(g, o, 'N', (t, q) => { swingOut(t); if (t > .16 && !s.kcam) { const b = q.p1, lz = Math.max(b.z, C.z + tz - .2); K.view({ x: b.x - f.x * 2.5, y: this._g + Math.max(.95, (b.y - this._g) * .7 + .55), z: Math.max(lz + 2.5, C.z + tz + 2.3) }, { x: b.x + f.x * .8, y: Math.min(b.y, this._g + 1) * .6 + this._g * .4 + .08, z: b.z - .5 }, { fov: 40, k: 5.5 }); } }); arm.visible = false;
    if (!res.king) yield* this.wait(res.n ? .3 : .12); return res;
  },
  preview(g, from, psi, loft, dist, on) { const { S, y } = g.s, sx = Math.sin(psi), cz = -Math.cos(psi), M = this._mx ??= new g.THREE.Matrix4(), cl = Math.cos(loft), h = from.y - y(from.x, from.z) - .15, v = Math.sqrt(G * dist * dist / (2 * cl * cl * Math.max(.05, dist * Math.tan(loft) + h))); S.dots.visible = true; S.aim.visible = true; S.aim.position.set(from.x, y(from.x, from.z) + .05, from.z); S.aim.rotation.y = -psi; S.aim.scale.set(1, 1, 8); for (let i = 0; i < 22; i++) { const t = (.1 + i * .031) * (dist / (v * cl)), d = v * cl * t, r = Math.min(1, .35 + i * .12) * (1 - (i / 25) ** 2) * (on ? 1 : .75); M.makeScale(r, r, r).setPosition(from.x + sx * d, from.y + v * Math.sin(loft) * t - G / 2 * t * t, from.z + cz * d); S.dots.setMatrixAt(i, M); } S.dots.instanceMatrix.needsUpdate = true; },
  /** zurückgeworfene Klötze auslaufen lassen und aufstellen; Aus-Würfe stellt der Gegner neben den Kurfürsten */
  *settle(g, list, side) {
    const s = g.s, K = s.K, sg = side === 'N' ? -1 : 1; let t = 0; while (t < 1.8) { t += yield; if (list.every((k) => { const v = k.b.linvel(); return k.ground && Math.hypot(v.x, v.y, v.z) < .2; })) break; } s.fly = null; if (this.up(s.king) < .93) { let u = 0; while (u < 1.2 && this.up(s.king) > .2) u += yield; K.pop('Zählt nicht!', s.king.p1, { color: '#ffb3a1', size: 28 }); this.stand(g, s.king, 0, 0, .6, .1); this.quip(g, 'geschubst'); } let out = 0; const taken = this.standing(g, side).map((k) => [k.x, k.z]);
    list.forEach((k, i) => { let x = k.p1.x - C.x, z = k.p1.z - C.z; if (Math.abs(x) > HW + .12 || z * sg > HL + .12 || z * sg < .12) { x = (out % 2 ? -1 : 1) * (.42 + .22 * (out >> 1)); z = sg * .55; out++; } x = clamp(x, -HW + .1, HW - .1); z = sg * clamp(z * sg, .5, HL - .45);
      for (let n = 0; n < 12; n++) { const c = taken.find(([a, b]) => Math.hypot(a - x, b - z) < kw * 1.28); if (!c) break; const dx = x - c[0] || .01, dz = z - c[1], d = Math.hypot(dx, dz) || .01; x = c[0] + dx / d * kw * 1.32; z = c[1] + dz / d * kw * 1.32; } taken.push([x, z]); k.side = side; k.base = false; k.b.setLinearDamping(0); k.b.setAngularDamping(0); this.stand(g, k, x, z, .42, i * .07); });
    if (out && side === 'N') this.quip(g, 'aus'); this.hudAll(g); yield* this.wait(.45 + list.length * .07);
  },

  // ----- Jule und Malte -----
  *theirTurn(g) {
    const s = g.s, K = s.K; this.clearSticks(g); this.parkPlayer(g, true); s.show = null; s.rufe = 0; const V = (x, y, z) => ({ x: C.x + x, y: this._g + y, z: C.z + z }); K.view(V(-.5, 1.5, HL + 3.5), V(.15, .62, -1), { fov: 42, k: 3.2 }); K.hush(); K.big('Jule und Malte', s.round === 1 ? 'Ruf dazwischen, wenn der Arm hochgeht' : '', s.round === 1 ? 1.6 : .8); if (s.round === 1) this.quip(g, g.ctx.edition?.winter ? 'winter' : 'vier'); yield* this.wait(s.round === 1 ? 1.1 : .4);
    const back = s.kubbs.filter((k) => k.side === 'N' && !k.up); let line = HL;
    if (back.length) { yield* this.wait(.3); this.quip(g, 'zurueck', .8); for (const [i, k] of back.entries()) { const w = s.ai[i % 2]; w.fig.play?.('throw', { once: true }); const from = new g.THREE.Vector3(C.x + w.x, this._g + .9, C.z - HL - .5), tx = g.rnd(-1.5, 1.5) * (g.rnd() < .5 ? .5 : 1), tz = g.rnd(1.05, 2.7), dx = C.x + tx - from.x, dz = C.z + tz - from.z; this.launch(g, { type: 'k', k, from, psi: Math.atan2(dx, -dz), loft: g.rnd(.6, .85), dist: Math.hypot(dx, dz), spin: 2.5 }); yield* this.wait(.24); } yield* this.settle(g, back, 'S'); }
    const left = this.standing(g, 'N').filter((k) => !k.base); if (left.length) { line = clamp(Math.min(...left.map((k) => -k.z)), .8, HL); this.quip(g, 'vor'); yield* this.wait(.5); }
    for (let i = 0; i < NAI; i++) { const t = this.targets(g, 'S'), fin = t[0] === s.king; if (fin) { if (!s.fin2) { s.fin2 = true; this.quip(g, 'wirFinale'); K.big('Sie zielen auf den Kurfürsten!', 'Jetzt gut dazwischenrufen!', 1.8, '#ffb3a1'); g.ctx.audio.music('tense'); yield* this.wait(1); } line = HL; } s.show = t;
      const res = yield* this.theirThrow(g, s.ai[(i + s.round) % 2], t, line, fin || s.late && t.includes(s.king) && g.rnd() < .7); if (res.king) { s.over = res.ok ? 'verloren' : 'geschenkt'; return; } for (const k of res.bad) this.stand(g, k, k.home, HL - .04, .5);
      if (!res.dis) this.quip(g, res.n ? 'wirTreffer' : 'wirDaneben', .5); if (res.bad.length) yield* this.wait(.5); }
    s.show = null; K.hint(''); yield* this.wait(.25);
  },
  *theirThrow(g, w, targets, line, fin) {
    const s = g.s, K = s.K, I = g.input, rn = () => g.rnd(-1, 1) + g.rnd(-1, 1) + g.rnd(-1, 1), V = (x, y, z) => ({ x: C.x + x, y: this._g + y, z: C.z + z });
    // Ziel mit den meisten Nachbarn; Standort so, dass der Kurfürst nicht im Weg steht
    let best = targets[0], bs = -9; for (const k of targets) { if (k === s.king && !fin) continue; const q = (fin && k === s.king ? 9 : 0) + targets.filter((o) => o !== k && Math.hypot(o.x - k.x, o.z - k.z) < .45).length + g.rnd(0, 1.4); if (q > bs) { bs = q; best = k; } }
    const tx = best.p1.x - C.x, tz = best.p1.z - C.z; let x = clamp(tx * .6 + g.rnd(-.5, .5), -HW + .2, HW - .2); if (best !== s.king) for (const c of [x, x + .5, x - .5, x + 1, x - 1, x + 1.5, x - 1.5, x + 2, x - 2]) { if (Math.abs(c) > HW) continue; const kx = c + (tx - c) * line / (line + tz); if (Math.abs(kx - (s.king.p1.x - C.x)) > .42 || s.late) { x = c; break; } }
    const o2 = s.ai.find((q) => q !== w); w.goal = null; w.wirft = true; w.stick.visible = true; w.stick.position.set(0, 0, -.15); w.stick.rotation.set(Math.PI / 2, 0, 0); w.fig.hold?.(w.stick, 'right'); let t = 0; while (t < 2.2) { const dt = yield; t += dt; const a = this.walk(g, w, x, -line - .3, dt); if (o2 && t < .1) o2.goal = [o2.name === 'Jule' ? -HW - .55 : HW + .55, -HL - 1.2]; if (a && t > .12) break; } w.head = Math.PI; w.fig.setSpeed?.(0); this.seat(g, w);
    // Ausholen: ein bis drei Schwünge, der letzte mit Schmackes. Genau dann hilft ein Zwischenruf.
    const n = 1 + (g.rnd() < .6) + (g.rnd() < .25), T = .6, W0 = (n - 1) * T + T * .5, END = n * T, zug = Math.min(3, s.rufe), spaet = zug * .03; let dis = false, early = false, cue = false, darf = true; t = 0; w.fig.play?.('unterhand', { sw: w.sw }); K.hint(`<kbd>Leertaste</kbd> Zwischenruf, wenn ${w.name} den Arm hochreißt`);
    K.view(V(-.5 + x * .15, 1.42, HL + 3.3), V(x * .3 + .1, .62, -1), { fov: fin ? 34 : 39, k: 2.6 });
    while (t < END) { const dt = yield; t += dt; const c = t / T, last = t > (n - 1) * T; w.sw.a = last ? lerp(-1.25, 1.35, ease((t - (n - 1) * T) / T)) : -Math.sin(c * Math.PI * 2) * .7; if (!cue && t > W0 - .1 + spaet) { cue = true; g.sound('whoosh', { vol: .3, rate: .7 }); if (darf) K.pop('!', { x: w.obj.position.x, y: this._g + 2.1, z: w.obj.position.z }, { color: '#ffd84d', size: 54, ms: 420, rise: 10 }); }
      if (darf && this.pressed(g)) { darf = false; const txt = s.ruf(); K.say(s.you, txt, 1.5); g.sound('crowd', { vol: .5 }); g.ctx.player.person?.play?.('cheer', { once: true }); if (t > W0 - .16 + spaet) { dis = true; s.rufe++; this.pts(g, 3, { x: w.obj.position.x, y: this._g + 2, z: w.obj.position.z }, zug ? `Gestört! +3` : 'Voll gestört! +3', !zug); if (!zug) K.slow(.4, .35); K.shake(.2); g.sound('laugh', { vol: .7 }); } else { early = true; K.pop('Zu früh!', { x: w.obj.position.x, y: this._g + 2, z: w.obj.position.z }, { color: '#ffb3a1', size: 30 }); g.sound('ooh', { vol: .3 }); } K.hint(''); } }
    // Können: ordentlich, aber menschlich. Wer führt, wird etwas leichtsinnig.
    const stark = [1, .7, .5, .4][zug], lead = s.stechen ? 0 : this.standing(g, 'N').length - this.standing(g, 'S').length, skill = clamp(1 + lead * .07, .75, 1.3), sy = (fin ? .036 : .023) * skill * (dis ? 1 + 3 * stark : early ? .6 : 1), sd = (fin ? .34 : .33) * skill * (dis ? 1 + 2 * stark : early ? .6 : 1), from = new g.THREE.Vector3(C.x + x - .18, this._g + .95, C.z - line - .02), dx = C.x + tx - from.x, dz = C.z + tz - from.z;
    w.stick.visible = false; w.fig.hold?.(null, 'right'); s.S.grip && w.stick.removeFromParent(); g.add(w.stick); K.hint('');
    const o = this.launch(g, { type: 's', from, psi: Math.atan2(dx, -dz) + rn() * sy, loft: w.flat ? g.rnd(.28, .42) : g.rnd(.5, .72), dist: Math.max(1.2, Math.hypot(dx, dz) - .06 + rn() * sd + (dis ? g.rnd(-.8, .8) * stark : 0)), spin: w.flat ? -11 : 7 }); s.stats.ai = (s.stats.ai ?? 0) + 1;
    const res = yield* this.flight(g, o, 'S', (q, b) => { w.sw.a = damp(w.sw.a, .2, 4, s.dt); if (q > .5 && w.wirft) { w.wirft = false; w.fig.play?.('idle'); if (!s.stechen) { w.goal = [w.name === 'Jule' ? -HW - .55 : HW + .55, -HL - 1.2]; if (o2) o2.goal = [o2.name === 'Jule' ? -1 : 1, -line - .4]; } } if (q > .3) K.view(V(-.4 + (b.p1.x - C.x) * .3, 1.3, HL + 2.9), { x: lerp(C.x, b.p1.x, .7), y: this._g + .4, z: C.z + clamp(b.p1.z - C.z, -.5, HL - .8) }, { fov: fin ? 34 : 38, k: 3.4 }); });
    res.dis = dis; if (dis) this.quip(g, 'gestoert', zug ? .5 : 1); else if (early) this.quip(g, 'zuFrueh'); if (res.n && !dis) w.fig.play?.('cheer', { once: true }); s.stats.aiHits = (s.stats.aiHits ?? 0) + res.n; return res;
  },

  // ----- Ende -----
  *ending(g) {
    const s = g.s, K = s.K, win = s.over === 'sieg' || s.over === 'geschenkt' || s.over === 'wind', kp = s.king.p1; s.show = null; K.hint(''); K.gauge.show(false); this.sticks(g, 0, 0); K.hush(); g.ctx.audio.music(null);
    const a = s.round * 1.3; K.view({ x: kp.x + 1.1, y: kp.y + .75, z: kp.z + 1.5 }, kp, { fov: 40, k: 3 });
    if (win) { const b = s.over === 'sieg' ? 100 : s.over === 'wind' ? 30 : 60, tempo = Math.max(0, 6 - s.round) * 20, rest = (s.left ?? 0) * 5; if (s.over !== 'wind') K.big(s.over === 'sieg' ? 'Kurfürst gefällt!' : 'Eigentor!', s.over === 'sieg' ? 'Er trägt es mit Würde' : 'Der Kurfürst liegt, und du warst es nicht', 2.8, '#ffe08a'); K.confetti({ x: kp.x, y: kp.y + .4, z: kp.z }, 60); g.sound('applause', { vol: .8 }); for (const p of s.ai) p.fig.play?.(p.name === 'Jule' ? 'clap' : 'shrug'); yield* this.wait(1.1); this.pts(g, b, kp, s.over === 'wind' ? `Unentschieden +${b}` : `Sieg +${b}`, true); g.sound('coin'); yield* this.wait(.5); if (tempo && s.over !== 'wind') { this.pts(g, tempo, kp, `Runde ${s.round}: +${tempo}`); g.sound('coin', { rate: 1.1 }); yield* this.wait(.45); } if (rest && s.over === 'sieg') { this.pts(g, rest, kp, `Stöcke übrig: +${rest}`); g.sound('coin', { rate: 1.2 }); yield* this.wait(.45); } }
    else { K.big(s.over === 'koenig' ? 'Zu früh!' : 'Kurfürst gefallen', s.over === 'koenig' ? 'Majestätsbeleidigung. Spiel vorbei.' : 'Diesmal waren sie schneller', 2.8, '#ffb3a1'); g.sound(s.over === 'koenig' ? 'glass' : 'crowd', { vol: .6 }); for (const p of s.ai) p.fig.play?.('laugh'); K.say(s.ai[s.over === 'koenig' ? 1 : 0], s.over === 'koenig' ? 'Er schaut dich an. Im Liegen.' : 'Revanche? Ich hab heute nur noch Vorlesung.', 2.6); yield* this.wait(1.2); }
    let t = 0; while (t < 1.9) { const dt = yield; t += dt; K.view({ x: kp.x + Math.cos(a + t * .4) * 1.7, y: kp.y + .8, z: kp.z + Math.abs(Math.sin(a + t * .4)) * 1.4 + .5 }, kp, { fov: 38, k: 2.5 }); }
    const l = ENDE[s.over]; g.finish(s.pts, { text: { de: l[Math.random() * l.length | 0] }, won: win });
  },
};
