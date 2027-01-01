// Flunkyball auf dem Hof der Hundertwasserschule, drei gegen drei: Du, Franzi und Rico gegen Nadine, Marko und Steffen (Klassentreffen, zehn Jahre Abi, alle Ende zwanzig).
// Regel: Abwechselnd ein Wurf auf die Flasche in der Mitte. Fällt sie, trinkt das werfende Team, bis die anderen sie wieder aufgestellt, den Ball geholt und hinter ihrer Linie „Stopp“ gerufen haben. Wer zuerst alle drei Flaschen leer hat, gewinnt.
// Drei Handgriffe mit einem Knopf: werfen (halten, im grünen Bereich loslassen), trinken (halten und absetzen, bevor es überschäumt), hinstellen. Rennen mit Stick oder Richtungstasten.
// Aufbau: Alles steht in der Gruppe s.R in Feldkoordinaten (lib/flunky-hof.js), die Physik (Rapier) rechnet ebenfalls darin. Ablauf ist ein Generator (match), der je Bild mit dt weiterläuft. Zum Prüfen: E.minigames.active.s
import { makeKit, underhand, clamp, lerp, damp, ease, bag } from '../lib/wikingerschach-kit.js';
import { ORT, L, B, FL, BR, BAUM, RAND, PLATZ, LEUTE, TRANK, welt, feld, bunt, flasche, baueHof } from '../lib/flunky-hof.js';
import { SAY, STOPP, ENDE, HEIMWEG, WAHL } from '../lib/flunky-texte.js';
import { t as tr } from '../../core/i18n.js';
const G = 9.81, SWING = 1.1, D0 = 1.6, D1 = 9.2, HAND = .92, SCHLUCK = .056, STEIG = .2, P = (d) => (d - D0) / (D1 - D0), LAUF = 5.1, { hypot, sin, cos, atan2, abs, min, max, PI } = Math;
/** Zielhilfe: bis zu welchem Winkel (rad) und Abstand (m) sie greift und wie viel des Fehlers sie wegnimmt */
const HILFE = [.075, 1.3, .35];
const CSS = `
.fk-stand{left:50%;top:10px;transform:translateX(-50%);display:flex;align-items:flex-end;gap:16px;padding:6px 14px 5px;border-radius:.3em;background:rgb(12 38 37/.82);box-shadow:inset 0 0 0 .07em rgb(243 234 214/.2)}
.fk-stand b{display:block;font:800 11px/1 var(--schrift-plakat,sans-serif);letter-spacing:.08em;text-transform:uppercase;text-align:center;margin-top:4px;opacity:.9}.fk-stand .r{display:flex;gap:6px;justify-content:center}.fk-stand .r div{position:relative;width:14px;height:40px;border-radius:2px 2px 3px 3px;background:#f3ead626;box-shadow:inset 0 0 0 1.5px #f3ead699;clip-path:polygon(34% 0,66% 0,66% 26%,100% 42%,100% 100%,0 100%,0 42%,34% 26%);overflow:hidden}.fk-stand .r div.du{width:18px;height:48px}
.fk-stand i{position:absolute;left:0;right:0;bottom:0;height:100%;background:var(--saft,#d9962e);transform-origin:50% 100%}.fk-stand .p{min-width:52px;text-align:center}.fk-stand u{display:block;text-decoration:none;font:800 27px/1 var(--schrift-plakat,sans-serif);padding-bottom:3px}.fk-stand .an b{color:#ffd84d}
.fk-pulle{z-index:9;left:56%;bottom:13%;width:112px;height:300px;opacity:0;transition:opacity .15s;filter:drop-shadow(0 5px 9px #0007)}.fk-pulle p{position:absolute;left:50%;top:-42px;transform:translateX(-50%);margin:0;white-space:nowrap;padding:.28em .55em;border-radius:.2em;background:rgb(12 38 37/.88);font:800 21px/1 var(--schrift-plakat,sans-serif);text-shadow:0 2px 5px #000b}.fk-pulle.rot p{color:#ff9d8a}
@media (max-height:480px){.fk-stand{top:6px;transform:translateX(-50%) scale(.82);transform-origin:50% 0}.fk-pulle{height:190px;width:71px;left:56%;bottom:20%}.fk-pulle p{font-size:17px;top:-31px}}
@media (max-width:560px){.fk-bogen{bottom:calc(228px*var(--et-z,1))!important}.fk-stand{left:58%;gap:9px;padding:5px 9px;transform:translateX(-50%) scale(.85);transform-origin:50% 0;top:64px}.fk-pulle{left:58%;bottom:32%}}`;
const UMRISS = 'M44 6h24v14l3 4v44c0 26 33 34 33 74v138q0 14-14 14H22q-14 0-14-14V142c0-40 33-48 33-74V24l3-4z';

export default {
  id: 'flunky', cat: 'sport', wette: true, name: { de: 'Flunkyball' },
  desc: { de: 'Klassentreffen auf dem Schulhof, zehn Jahre Abi. Drei gegen drei, in der Mitte steht eine Flasche. Fällt sie, trinkt dein Team, bis die anderen sie wieder hingestellt haben. Wer zuerst leer ist, gewinnt. Geht auch mit Brause.' },
  how: [{ keys: 'Maus / ← →', de: 'Zielen' }, { keys: 'Leertaste / Maus links', de: 'Werfen: halten und im grünen Bereich loslassen' }, { keys: 'Leertaste', de: 'Trinken: halten, und absetzen, bevor es schäumt. Bei „Stopp“ sofort loslassen' }, { keys: 'W A S D', de: 'Rennen, wenn die anderen treffen: Flasche in den Kreis, Ball holen, zurück hinter die Linie' }],
  place: { ...PLATZ }, radius: 3, hour: 17.6, weather: 'clear', countdown: false, touch: null,
  score: { unit: { de: 'Punkte' }, better: 'high', medals: [25, 160, 260] },

  async load(g) {
    const s = g.s, { THREE, ctx } = g, w = g.world; Object.assign(s, { t: 0, dt: 0, pts: 0, zug: 0, runde: 0, bodies: [], hits: [], phase: 'wahl', stat: { wurf: 0, treffer: 0, schaum: 0, strafe: 0, laeufe: [], schluck: 0 }, mal: ctx.save.get('flunky', {}).mal ?? 0 });
    s.y0 = w.height(ORT.x, ORT.z); s.h = (x, z) => { const [X, Z] = welt(x, z); return w.height(X, Z) - s.y0; };
    const R = s.R = g.add(new THREE.Group()); R.position.set(ORT.x, s.y0, ORT.z); R.rotation.y = ORT.h; R.updateMatrixWorld(true);
    const K = s.K = makeKit(g, CSS); K.gauge.el.classList.add('fk-bogen'); const hof = s.hof = baueHof(ctx, R, s.h); g.off.push(() => hof.weg());
    this.raeumen(g); await this.physik(g);
    // Flasche und Ball
    const fm = K.mat({ vertexColors: true, roughness: .35, trocken: true }), M = (geo, m, sch = true) => { const o = new THREE.Mesh(geo, m); o.castShadow = sch; o.receiveShadow = true; return o; }; s.FL = { m: M(flasche(THREE), fm) }; R.add(s.FL.m);
    const ball = bunt(THREE); { const q = new THREE.IcosahedronGeometry(BR, 3), p = q.attributes.position; ball.F(q, '#f0c53a'); const c = q.attributes.color, C = new THREE.Color(); for (let i = 0; i < p.count; i += 3) { const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3 / BR, y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3 / BR; C.set(abs(y) < .2 ? '#c8402f' : x > 0 ? '#f0c53a' : '#f6efdd'); for (let k = 0; k < 3; k++) c.setXYZ(i + k, C.r, C.g, C.b); } } s.ball = { m: M(ball.fertig(), K.mat({ vertexColors: true, roughness: .7, trocken: true })) }; R.add(s.ball.m);
    this.zeichen(g); await underhand(); await this.bewegung();
    // Leute
    s.A = []; s.B = []; const du = { name: 'Du', team: 'A', x: 0, treff: 0, zug: 0, lauf: LAUF, o: { ...(ctx.player.look ?? { seed: 1, outfit: 'alltag' }), bag: false } }; s.trank = ctx.save.get('flunky', {}).trank ?? 'sterni'; const flg = Object.fromEntries(Object.keys(TRANK).map((k) => [k, flasche(THREE, k)])); s.flg = flg; g.off.push(() => { for (const k in flg) flg[k].dispose(); });
    for (const [id, d] of [['du', du], ...Object.entries(LEUTE)]) { const p = { id, ...d, fig: g.person(d.o), sw: { a: 0, u: 0 }, h: d.o.height > 1.8 ? 2.05 : 1.95, voll: 1, sperre: 0, takt: 1 + g.rnd(), seite: d.team === 'A' ? 1 : -1 }; p.obj = p.fig.object3d; R.add(p.obj); p.hx = p.x; p.hz = p.z = p.seite * (L + (id === 'du' ? .35 : .45)); p.kopf = p.head = d.team === 'A' ? 0 : PI; p.fl = M(flg.sterni, fm); p.fl.castShadow = false; R.add(p.fl); this.absetzen(g, p); this.setze(g, p); s[d.team].push(p); s[id] = p; p.k = s.P.w.createRigidBody(s.P.R.RigidBodyDesc.fixed().setTranslation(p.x, s.h(p.x, p.z) + .85, p.z)); s.P.w.createCollider(s.P.R.ColliderDesc.cylinder(.85, .2).setRestitution(.25), p.k); }
    s.alle = [...s.A, ...s.B]; s.reihe = { A: [s.du, s.franzi, s.du, s.rico], B: [s.steffen, s.nadine, s.marko] };
    for (const [k, l] of Object.entries(SAY)) (s.say ??= {})[k] = bag(() => g.rnd(), l);
    this.stelle(g, true); this.anzeige(g); this.parken(g); g.tick((dt) => this.tick(g, dt)); K.view(this.W(g, 4.4, 1.9, L + 4.4), this.W(g, -.4, .9, -1), { cut: true, fov: 42 }); K.useCam(); this.knopf('Wurf');
  },
  start(g) { g.ctx.audio.music('festival'); g.s.co = this.match(g); g.s.co.next(); },
  stop(g) { this.touch = null; g.ctx.ui._gespraech?.ende?.(-1); g.ctx.audio.music(null); g.ctx.time.scale = 1; g.ctx.player.setVisible?.(true); },
  update(g, dt) { const s = g.s; s.dt = dt; s.t += dt; s.co?.next(dt); },

  // ---------- Hilfen ----------
  W(g, x, y, z) { const [X, Z] = welt(x, z); return new g.THREE.Vector3(X, g.s.y0 + y, Z); },
  /** Beschriftung des einen Knopfs am Handy */
  knopf(text) { this.touch = text ? [['jump', text]] : []; },
  taste(g) { return `<kbd>${tr(g.input.label('jump'))}</kbd>`; },
  richtung(g) { const I = g.input; return g.ctx.touch?.on ? 'Mit dem Stick' : I.lastDevice === 'gamepad' ? I.klein ? 'Mit dem Steuerkreuz' : 'Mit dem Stick' : `Mit <kbd>${['fwd', 'left', 'back', 'right'].map((a) => tr(I.label(a))).join(' ')}</kbd>`; },
  womit(g) { const I = g.input; return g.ctx.touch?.on ? 'Mit dem Finger' : I.lastDevice === 'gamepad' ? this.richtung(g) : `Mit Maus oder <kbd>${tr(I.label('left'))} ${tr(I.label('right'))}</kbd>`; },
  gedrueckt(g) { const i = g.input; return i.pressed('jump') || i.pressed('fire') || i.pressed('use'); },
  haelt(g) { const i = g.input; return i.down('jump') || i.down('fire') || i.down('use'); },
  /** Kamera steht tief auf dem Feld und soll hinter die eigene Linie (vor: umgekehrt): harter Schnitt, sonst fährt sie mitten durch die Leute */
  schnitt(g, vor) { const c = g.s.K.cam.pos; return c.y - g.s.y0 < 2.6 && feld(c.x, c.z)[1] < L + .5 !== !!vor; },
  *warte(sec) { let t = 0; while (t < sec) t += yield; },
  setze(g, p) { p.obj.position.set(p.x, g.s.h(p.x, p.z), p.z); p.obj.rotation.y = p.head; },
  sag(g, k, chance = 1) { const s = g.s; if (Math.random() > chance) return; const [n, x] = s.say[k](), w = s.alle.find((p) => p.name === n); s.K.say(w, x); if (!w.hat && !w.trinkt && w !== s.laeufer) w.fig.play?.('talk', { once: true }); },
  punkte(g, n, pos, text, gross) { const s = g.s; s.pts += n; s.K.pop(text ?? `+${n}`, pos, { size: gross ? 44 : 30, color: '#ffe08a' }); g.points = s.pts; s.stP.textContent = s.pts; },
  rest(l) { return l.reduce((a, p) => a + p.voll, 0) / l.length; },
  parken(g) { const p = g.ctx.player, [x, z] = welt(5.4, L + 2.2); p.teleport(x, z, ORT.h + .6); p.setVisible?.(false); },
  /** Fahrzeuge vom Feld schieben, Möbel und Passanten räumen */
  raeumen(g) {
    const { ctx } = g, f = ctx.furniture?.clear?.(ORT.x, ORT.z, 10); if (typeof f === 'function') g.off.push(f); const q = ctx.peds?.sperre?.({ x: ORT.x, z: ORT.z, r: 24 }); if (typeof q === 'function') g.off.push(q); let n = 0;
    for (const v of [...ctx.vehicles?.list ?? []]) { const dx = v.pos.x - ORT.x, dz = v.pos.z - ORT.z; if (dx * dx + dz * dz > 170 || v.driver) continue; const [x, z] = welt(-9.4 - (n >> 2) * 3, -3.5 + (n & 3) * 3.4); n++; try { v.place(x, z, ORT.h + PI / 2); } catch { /* bleibt stehen */ } }
  },
  async physik(g) {
    const s = g.s, Q = s.P = await g.rapier(), { R, w } = Q, fest = (d, x, y, z, ry = 0) => { const b = w.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(x, y, z).setRotation({ x: 0, y: sin(ry / 2), z: 0, w: cos(ry / 2) })); w.createCollider(d.setFriction(.75).setRestitution(.35), b); return b; };
    // Boden als Höhenraster, folgt dem echten Pflaster
    const n = 24, W = 24, h = new Float32Array((n + 1) * (n + 1)); for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) h[i + j * (n + 1)] = s.h((j / n - .5) * W, (i / n - .5) * W); fest(R.ColliderDesc.heightfield(n, n, h, { x: W, y: 1, z: W }), 0, 0, 0);
    fest(R.ColliderDesc.cylinder(1.5, BAUM.r), BAUM.x, 1.4, BAUM.z); for (const [x, z, bw, bd, bh] of s.hof.koerper) fest(R.ColliderDesc.cuboid(bw / 2, bh / 2, bd / 2), x, s.h(x, z) + bh / 2, z);
    const [x0, x1, z0, z1] = RAND, [tx, tz,, td] = s.hof.koerper[0]; fest(R.ColliderDesc.cuboid((x1 + .5 - tx) / 2, .6, td / 2), (x1 + .5 + tx) / 2, .6, tz); /* hinter dem Tisch käme niemand mehr an Ball oder Flasche */ for (const [x, z, a, b] of [[x0 - .5, 0, .5, 14], [x1 + .5, 0, .5, 14], [0, z0 - .5, 14, .5], [0, z1 + .5, 14, .5]]) { const k = fest(R.ColliderDesc.cuboid(a, 3, b), x, 1.5, z); k.collider(0).setRestitution(.15); }
    // Flasche: unten schwer (halb voll), darum kippelt sie, bevor sie fällt
    const fb = s.fb = w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(0, 1, 0).setCcdEnabled(true).setAngularDamping(.35).setLinearDamping(.12)), T = (H, r, y, dichte) => w.createCollider(R.ColliderDesc.cylinder(H / 2, r).setTranslation(0, y, 0).setDensity(dichte).setFriction(.62).setRestitution(.18), fb); T(FL.bauch * .5, FL.r, FL.bauch * .25, 210); T(FL.bauch * .5, FL.r, FL.bauch * .75, 60); T(FL.h - FL.bauch, FL.r * .42, (FL.h + FL.bauch) / 2, 90);
    const bb = s.bb = w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(0, 2, 5).setCcdEnabled(true).setLinearDamping(.2).setAngularDamping(.45)); w.createCollider(R.ColliderDesc.ball(BR).setDensity(115).setFriction(.6).setRestitution(.62), bb); bb.setEnabled(false);
    const V = () => new g.THREE.Vector3(), Z = () => new g.THREE.Quaternion(), k = (b) => ({ b, p0: V(), p1: V(), q0: Z(), q1: Z(), v: V() }); s.oF = k(fb); s.oB = k(bb); s.bodies.push(s.oF, s.oB);
    const schritt = w.step.bind(w); w.timestep = 1 / 120; w.step = () => { for (const o of s.bodies) { o.p0.copy(o.p1); o.q0.copy(o.q1); } for (let i = 0; i < 2; i++) { schritt(); for (const o of s.bodies) { if (!o.b.isEnabled()) continue; const v = o.b.linvel(), d = hypot(v.x - o.v.x, v.y - o.v.y + G / 120, v.z - o.v.z); o.v.copy(v); if (d > .6 && s.hits.length < 4) s.hits.push([o, d]); } } for (const o of s.bodies) { o.p1.copy(o.b.translation()); o.q1.copy(o.b.rotation()); } }; s.acc = 0;
  },
  hart(o, x, y, z, q = { x: 0, y: 0, z: 0, w: 1 }) { o.b.setTranslation({ x, y, z }, true); o.b.setRotation(q, true); o.b.setLinvel({ x: 0, y: 0, z: 0 }, true); o.b.setAngvel({ x: 0, y: 0, z: 0 }, true); o.p0.set(x, y, z); o.p1.copy(o.p0); o.q0.copy(q); o.q1.copy(q); o.v.set(0, 0, 0); },
  /** Flasche steht in der Mitte */
  stelle(g, sofort) { const s = g.s; s.fb.setEnabled(true); this.hart(s.oF, 0, s.h(0, 0) + .002, 0); s.steht = true; s.traegt = null; s.FL.m.removeFromParent(); s.R.add(s.FL.m); s.FL.tw = null; s.FL.m.scale.setScalar(1); if (!sofort) { g.sound('glass', { pos: this.W(g, 0, .2, 0), vol: .35, rate: .8 }); s.K.dust(this.W(g, 0, s.h(0, 0), 0), { n: 5, v: .4, up: .2, life: .4, a: .35 }); } },
  aufrecht(s) { const q = s.oF.q1; return 1 - 2 * (q.x * q.x + q.z * q.z); },
  /** Zielhilfen und Wegweiser */
  zeichen(g) {
    const s = g.s, { THREE } = g, K = s.K, H = (o, C = THREE.MeshBasicMaterial) => K.mat({ transparent: true, depthWrite: false, toneMapped: false, trocken: true, ...o }, C), N = (geo, m, o = 4) => { const x = new THREE.Mesh(geo, m); x.renderOrder = o; x.visible = false; s.R.add(x); return x; };
    s.punkte = new THREE.InstancedMesh(new THREE.SphereGeometry(.026, 8, 6), H({ color: '#fff6d8', opacity: .9 }), 24); s.punkte.frustumCulled = false; s.punkte.visible = false; s.R.add(s.punkte); g.off.push(() => s.punkte.dispose());
    s.ziel = N(new THREE.RingGeometry(.38, .46, 40).rotateX(-PI / 2), H({ color: '#ffd84d', opacity: .95, side: THREE.DoubleSide, depthTest: false })); s.pfeil = N(new THREE.ConeGeometry(.13, .26, 4).rotateX(PI), H({ color: '#ffd84d', opacity: .95, depthTest: false }), 5);
    s.streif = N(new THREE.PlaneGeometry(B * 2, .5).rotateX(-PI / 2), H({ color: '#ffd84d', opacity: .4, side: THREE.DoubleSide })); s.streif.position.set(0, s.h(0, L + .4) + .04, L + .45);
  },
  weise(g, x, z, hoch = .75) { const s = g.s, an = x != null; s.ziel.visible = s.pfeil.visible = an; if (!an) return; const y = s.h(x, z), p = 1 + sin(s.t * 6) * .08; s.ziel.position.set(x, y + .04, z); s.ziel.scale.set(p, 1, p); s.pfeil.position.set(x, y + hoch + sin(s.t * 5) * .06, z); s.pfeil.rotation.y = s.t * 2; },
  /** eigene Bewegung „flunkytrinken": sw.u 0 = abgesetzt, 1 = Flasche am Mund */
  async bewegung() { const [A, { B: K }] = await Promise.all([import('../../life/people-anim.js'), import('../../life/people-rig.js')]); A.ANIM.flunkytrinken ??= { up: 1, loop: 4, f(R, t, c) { A.ANIM.idle.f(R, t, c); const u = c.o?.sw?.u ?? 0, m = (a, b) => a + (b - a) * u; R.arm(1, m(.2, .075), m(1.1, 1.52), m(-.26, -.25), .9, -.8, .1, .1); R.wrist(1, u * .3); R.hand(1, .8); R.add(K.chest, u * .07); R.add(K.head, u * .3); R.face(.5, 0, .2, 0, u * .5); } }; },
  /** Flasche in die Hand oder neben die Füße */
  greifen(g, p) { p.trinkt = true; p.fl.removeFromParent(); p.fl.position.set(0, -.1, -.045); p.fl.rotation.set(0, 0, 0); p.fig.hold?.(p.fl, 'right'); p.fig.play?.('flunkytrinken', { sw: p.sw }); },
  absetzen(g, p) { p.trinkt = false; if (p.fl.parent && p.fl.parent !== g.s.R) p.fig.hold?.(null, 'right'); g.s.R.add(p.fl); const x = p.hx + .42, z = p.hz + p.seite * .15; p.fl.position.set(x, g.s.h(x, z), z); p.fl.rotation.set(0, 0, 0); p.fig.play?.('idle'); },
  /** Anzeige oben: je Team drei Flaschen */
  anzeige(g) {
    const s = g.s, T = TRANK[s.trank], R = (l) => `<div class="r">${l.map((p) => `<div class="${p === s.du ? 'du' : ''}" style="--saft:${p.team === 'A' ? p === s.du ? T.saft : '#d9962e' : '#d9962e'}"><i></i></div>`).join('')}</div>`; s.st ??= s.K.mk('fk-stand'); s.st.innerHTML = `<div data-t="A">${R([s.franzi, s.du, s.rico])}<b>Ihr</b></div><div class="p"><u>0</u><b>Punkte</b></div><div data-t="B">${R(s.B)}<b>Die anderen</b></div>`;
    s.stP = s.st.querySelector('u'); const i = [...s.st.querySelectorAll('i')]; [s.franzi, s.du, s.rico, ...s.B].forEach((p, k) => { p.bal = i[k]; p.balV = -1; }); s.grp = Object.fromEntries([...s.st.querySelectorAll('[data-t]')].map((d) => [d.dataset.t, d]));
    if (!s.pulle) { s.pulle = s.K.mk('fk-pulle'); s.pulle.innerHTML = `<p></p><svg viewBox="0 0 112 300" width="100%" height="100%"><defs><clipPath id="fkUmriss"><path d="${UMRISS}"/></clipPath></defs><path d="${UMRISS}" fill="#14110f" opacity=".55"/><g clip-path="url(#fkUmriss)"><rect data-k="saft" x="0" width="112" height="300"/><rect data-k="schaum" x="0" width="112" fill="#fffaf0"/><rect y="66" width="112" height="3" fill="#ff7a5c" opacity=".9"/></g><g data-k="etikett"><rect x="8" y="176" width="96" height="66"/><text x="56" y="218" text-anchor="middle" font-family="var(--schrift-plakat,sans-serif)" font-weight="800" font-size="25"></text></g><path d="${UMRISS}" fill="none" stroke="#f3ead6" stroke-width="4"/><path d="M20 150v110" stroke="#fff" stroke-width="5" opacity=".28" stroke-linecap="round"/></svg>`; }
    const q = (k) => s.pulle.querySelector(`[data-k=${k}]`); s.pu = { p: s.pulle.querySelector('p'), saft: q('saft'), schaum: q('schaum') }; s.pu.saft.setAttribute('fill', T.saft); const e = q('etikett'); e.firstChild.setAttribute('fill', T.etikett); e.lastChild.setAttribute('fill', T.schrift); e.lastChild.textContent = T.wort;
  },
  /** große Flasche: Füllstand 0..1, Schaum 0..1 (steigt vom Bier bis zum Rand) */
  zeigePulle(g, voll, schaum, text, rot) { const s = g.s, y = lerp(290, 96, voll), o = lerp(y, 4, clamp(schaum, 0, 1)), k = `${y | 0},${o | 0}`; if (s.pu.k !== k) { s.pu.k = k; s.pu.saft.setAttribute('y', y); s.pu.schaum.setAttribute('y', o); s.pu.schaum.setAttribute('height', max(0, y - o + 1)); } if (s.pu.s !== text) { s.pu.s = text; s.pu.p.textContent = text; } s.pulle.classList.toggle('rot', !!rot); s.pulle.style.opacity = 1; },

  // ---------- je Bild ----------
  tick(g, dt) {
    const s = g.s, { K } = s; s.acc = min(.1, s.acc + dt); while (s.acc >= 1 / 60) s.acc -= 1 / 60; const a = s.acc * 60, f = s.FL;
    if (f.tw) { const t = f.tw; t.t += dt; const k = ease(t.t / t.T); f.m.position.lerpVectors(t.a, t.b, k); f.m.quaternion.slerpQuaternions(t.q, t.r, k); } else if (!s.traegt) { f.m.position.lerpVectors(s.oF.p0, s.oF.p1, a); f.m.quaternion.slerpQuaternions(s.oF.q0, s.oF.q1, a); } if (s.bb.isEnabled()) { s.ball.m.position.lerpVectors(s.oB.p0, s.oB.p1, a); s.ball.m.quaternion.slerpQuaternions(s.oB.q0, s.oB.q1, a); }
    for (const [o, d] of s.hits.splice(0)) { const p = this.W(g, o.p1.x, o.p1.y, o.p1.z); if (o === s.oF) { g.sound('glass', { pos: p, vol: clamp(d * .1, .08, .5), rate: .7 + Math.random() * .15 }); } else { g.sound('ball', { pos: p, vol: clamp(d * .09, .1, .7), rate: 1.05 }); if (d > 2) K.dust(p, { n: 4, v: .5, up: .3, life: .4, a: .3, color: g.ctx.edition?.winter ? '#ffffff' : '#c9bfa8' }); } }
    for (const p of s.alle) { this.gehe(g, p, dt); p.sw.u = damp(p.sw.u, p.trinkt && p.schluckt ? 1 : 0, 9, dt); if (p.trinkt) { p.fl.rotation.x = p.sw.u * 1.9; p.fl.position.z = -.045 - p.sw.u * .03; } const v = p.voll; if (abs(v - p.balV) > .004) { p.balV = v; p.bal.style.transform = `scaleY(${(v * .94).toFixed(3)})`; } const an = p !== s.laeufer && !p.geht; if (p.k.isEnabled() !== an) p.k.setEnabled(an); if (an) { const o = p.k.translation(); if (abs(o.x - p.x) + abs(o.z - p.z) > .05) p.k.setTranslation({ x: p.x, y: s.h(p.x, p.z) + .85, z: p.z }, false); } p.fig.update?.(dt); }
    for (const o of s.bodies) { const p = o.p1; if (o.b.isEnabled() && (p.y < -1.5 || p.x < RAND[0] - .5 || p.x > RAND[1] + .5 || p.z < RAND[2] - .5 || p.z > RAND[3] + .5)) this.hart(o, clamp(p.x, RAND[0] + 1, RAND[1] - 2), .4, clamp(p.z, RAND[2] + 1, RAND[3] - 1), o.q1.clone()); } // nichts verlässt den Hof
    s.hof.update(s.t); K.frame(dt);
  },
  /** Figur läuft zu ihrem Ziel p.ziel = [x, z, v] und dreht sich danach zum Feld */
  gehe(g, p, dt) {
    if (p === s0(g)) return; const T = p.ziel; if (!T) { if (abs(p.head - p.kopf) > .01) { p.head = damp(p.head, p.kopf, 9, dt); this.setze(g, p); } return; }
    const dx = T[0] - p.x, dz = T[1] - p.z, d = hypot(dx, dz), v = T[2] ?? 1.8; if (d < .07) { p.ziel = null; p.geht = false; p.fig.setSpeed?.(0); return; } const k = min(1, v * dt / d); p.x += dx * k; p.z += dz * k; p.geht = true; p.fig.setSpeed?.(v); this.dreh(p, atan2(-dx, -dz), dt); this.setze(g, p);
  },
  dreh(p, h, dt) { let d = h - p.head; while (d > PI) d -= 2 * PI; while (d < -PI) d += 2 * PI; p.head += d * (1 - Math.exp(-13 * dt)); },
  heim(g, p, v = 3) { p.ziel = [p.hx, p.hz, v]; },

  // ---------- Ablauf ----------
  *match(g) {
    const s = g.s, K = s.K; yield* this.wahl(g); s.phase = 'auftakt'; g.points = 0; K.view(this.W(g, -3.6, 1.7, L + 2.6), this.W(g, 1, .8, -2.5), { fov: 40, k: 1.8 }); K.big('Flunkyball', 'Umwerfen, trinken, Stopp rufen', 2, '#ffe08a'); g.sound('whistle', { vol: .4 }); yield* this.warte(1.5); this.sag(g, g.ctx.edition?.winter ? 'winter' : 'los'); yield* this.warte(1.7);
    for (; ;) { s.runde++; for (const T of ['A', 'B']) { const l = s.reihe[T], w = l[(s.runde - 1) % l.length]; for (const k in s.grp) s.grp[k].classList.toggle('an', k === T); const r = yield* (w === s.du ? this.deinWurf(g) : this.ihrWurf(g, w)); if (r) { yield* T === 'A' ? this.trinken(g) : this.rennen(g); if (s.ende) return yield* this.schluss(g); } else yield* this.warte(.5);
      if (!s.eng && min(this.rest(s.A), this.rest(s.B)) < .3) { s.eng = true; g.ctx.audio.music('tense'); K.big('Letzte Schlucke!', '', 1.3, '#ffcf8a'); this.sag(g, 'eng'); } } }
  },
  /** Was trinkst du? */
  *wahl(g) {
    const s = g.s, e = g.ctx.edition?.winter ? 'winter' : 'sommer', S = g.ctx.save; if (!g.opt.nochmal || !S.get('flunky', {}).trank) { let w = null; g.ctx.ui.dialog({ name: 'Franzi', voice: false, portrait: LEUTE.franzi.o, text: { de: WAHL.frage[e] }, options: WAHL.opt.map(([, o]) => ({ de: o[e] })) }).then((i) => { w = i; }); s.franzi.fig.play?.('talk'); while (w == null) yield; s.franzi.fig.play?.('idle'); s.trank = WAHL.opt[w]?.[0] ?? 'sterni'; S.set('flunky', { ...S.get('flunky', {}), trank: s.trank }); }
    s.du.fl.geometry = s.flg[s.trank]; this.anzeige(g); g.sound('pop', { vol: .6 }); while (this.haelt(g)) yield;
  },
  /** Ball in die Hand eines Werfers, Flasche steht, alle auf ihre Plätze */
  bereit(g, w) { const s = g.s; if (!s.steht) this.stelle(g, true); s.bb.setEnabled(false); s.ball.m.removeFromParent(); s.ball.m.position.set(0, 0, -.075); s.ball.m.rotation.set(0, 0, 0); w.fig.hold?.(s.ball.m, 'right'); w.hat = true; s.laeufer = null; for (const p of s.alle) if (p !== w && p !== s.du && hypot(p.x - p.hx, p.z - p.hz) > .1) this.heim(g, p); this.weise(g); s.streif.visible = false; },
  /** Wurf von (x, z) in Richtung psi (0 = zu den anderen, + = rechts), Weite dist */
  wirf(g, w, psi, dist, steig = STEIG) {
    const s = g.s, sg = w.seite, y = s.h(w.x, w.z) + HAND, fx = sin(psi) * sg, fz = -cos(psi) * sg, cl = cos(steig), v = Math.sqrt(G * dist * dist / (2 * cl * cl * max(.05, dist * Math.tan(steig) + HAND - .17))), x = w.x + .2 * sg, z = w.z - .42 * sg; w.fig.hold?.(null, 'right'); w.hat = false; s.R.add(s.ball.m); s.bb.setEnabled(true); this.hart(s.oB, x, y, z); s.bb.setLinvel({ x: fx * v * cl, y: v * sin(steig), z: fz * v * cl }, true); s.bb.setAngvel({ x: fz * 9, y: 0, z: -fx * 9 }, true); s.oB.v.set(fx * v * cl, v * sin(steig), fz * v * cl); s.ball.m.position.set(x, y, z); s.ball.m.scale.setScalar(1); g.sound('whoosh', { pos: this.W(g, x, y, z), vol: .5, rate: .85 + v * .03 });
  },
  /** Flug: wartet, bis die Flasche liegt (true) oder der Ball vorbei ist (false) */
  *flug(g, w, bild) {
    const s = g.s, K = s.K; let t = 0, kipp = false, ruhe = 0; s.beruehrt = false; while (t < 6) {
      const dt = yield; t += dt; bild?.(t); const u = this.aufrecht(s), p = s.oB.p1, v = s.bb.linvel(), av = s.fb.angvel(); if (hypot(p.x - s.oF.p1.x, p.z - s.oF.p1.z) < .2) s.beruehrt = true; if (u < .988 && !kipp) { kipp = true; if (u > .5) { K.slow(.35, .55); g.sound('creak', { vol: .4, rate: 1.4 }); } }
      if (u < .55) { s.steht = false; K.slow(.3, .3); K.shake(.3); g.sound('thud', { vol: .5, rate: 1.4 }); K.chips(this.W(g, s.oF.p1.x, s.oF.p1.y + .1, s.oF.p1.z), { n: 12, colors: ['#bfe0e6', '#ffffff', '#5fa9c4'], v: 1.6, up: 2 }); return true; }
      const vorbei = p.z * w.seite < -1.2 || hypot(v.x, v.y, v.z) < .35 || p.z * w.seite > 0 && v.z * w.seite > .1 && t > .8; ruhe = vorbei && hypot(av.x, av.z) < .35 ? ruhe + dt : 0; if (ruhe > .22) break;
    } if (hypot(s.oF.p1.x, s.oF.p1.z) > .04) { this.stelle(g, true); } s.kipp = kipp; return false;
  },

  // ----- Du wirfst -----
  *deinWurf(g) {
    const s = g.s, K = s.K, I = g.input, { THREE, ctx } = g, w = s.du; s.phase = 'zielen'; this.knopf('Wurf'); w.x = w.hx = [0, -.8, .75, -.4, .4][s.stat.wurf % 5]; w.z = w.hz; w.head = 0; w.ziel = null; w.geht = false; w.fig.setSpeed?.(0); if (ctx.touch?.on) s.maus = false; /* der letzte Fingertipp ist kein Ziel */ this.setze(g, w); this.absetzen(g, w); this.bereit(g, w); w.fig.play?.('unterhand', { sw: w.sw }); for (const p of s.B) p.fig.lookAt?.(null);
    const from = { x: w.x + .2, z: w.z - .42 }, z = (x) => atan2(x - from.x, from.z), soll = z(0), marken = [{ p: P(from.z), icon: 'klotz', on: true, color: '#ffe08a' }], zone = [P(from.z - .55), P(from.z + .95)], ray = new THREE.Vector3(), M = new THREE.Matrix4(); let yaw = soll + (g.rnd() < .5 ? -1 : 1) * g.rnd(.06, .13), cut = this.schnitt(g), p = 0, hold = 0, an = false, alt = 0, ax = 0, mx = I.mouse.x, frei = false, psi = 0;
    K.gauge.show(true); K.gauge.set({ p: 0, marks: marken, zone }); const lern = s.stat.wurf < 2; K.hint(lern ? `${this.womit(g)} ${g.ctx.touch?.on ? '' : 'auf die Flasche '}zielen, ${this.taste(g)} halten${g.ctx.touch?.on ? ',' : ' und'} im grünen Bereich loslassen` : '');
    for (; ;) {
      const dt = yield; alt += dt; if (!this.haelt(g)) frei = true; const x = I.axis('x'); ax = abs(x) > .2 ? ax + dt : 0; if (ax) { s.maus = false; yaw += x * dt * lerp(.13, .55, clamp((ax - .12) / .55, 0, 1)); } if (abs(I.look.x) > .5 && I.lastDevice === 'gamepad') { s.maus = false; yaw += I.look.x * .0009; } if (abs(I.mouse.x - mx) > 1.5) { s.maus = true; mx = I.mouse.x; }
      if (s.maus && !ax) { ray.set(I.mouse.x / innerWidth * 2 - 1, -(I.mouse.y / innerHeight) * 2 + 1, .5).unproject(ctx.camera).sub(ctx.camera.position).normalize(); const c = ctx.camera.position, S = sin(ORT.h), C = cos(ORT.h), dx = C * ray.x - S * ray.z, dz = S * ray.x + C * ray.z, ox = C * (c.x - ORT.x) - S * (c.z - ORT.z), oz = S * (c.x - ORT.x) + C * (c.z - ORT.z); if (dz < -.1) yaw = z(ox + dx * (-oz / dz)); }
      yaw = clamp(yaw, soll - .42, soll + .42); psi = yaw + .0052 * (1 + hold * .7) * (sin(s.t * 1.9) + .6 * sin(s.t * 3.1 + 1));
      if (!an && frei && alt > .15 && this.haelt(g)) { an = true; hold = 0; g.sound('whoosh', { vol: .2, rate: .6 }); } if (an) { hold += dt; p = .5 - .5 * cos(PI * hold / SWING); if (!this.haelt(g)) { if (hold < .1) { an = false; p = 0; } else break; } }
      w.sw.a = damp(w.sw.a, an ? -.2 - p * 1.15 : sin(s.t * 1.6) * .08, 12, dt); w.head = -psi; this.setze(g, w); K.gauge.set({ p, marks: marken, zone });
      // Bahn: Punkte bis zum Aufsetzen
      const d = lerp(D0, D1, an ? p : P(from.z + .2)), y0 = s.h(w.x, w.z) + HAND, cl = cos(STEIG), v = Math.sqrt(G * d * d / (2 * cl * cl * max(.05, d * Math.tan(STEIG) + HAND - .17))); s.punkte.visible = true; for (let i = 0; i < 24; i++) { const t = (i + 1.5) / 25 * d / (v * cl), l = v * cl * t, r = (an ? 1 : .72) * (1 - i / 60); M.makeScale(r, r, r).setPosition(from.x + sin(psi) * l, y0 + v * sin(STEIG) * t - G / 2 * t * t, from.z - cos(psi) * l); s.punkte.setMatrixAt(i, M); } s.punkte.instanceMatrix.needsUpdate = true;
      K.view(this.W(g, w.x + .95, 1.95, w.z + 2.75), this.W(g, w.x * .4 + .18 + sin(psi - soll) * 1.2, .55, -.4), { fov: 31, k: alt < 1 ? 5 : 9, cut }); cut = false; s.sicht = { yaw, soll, p };
    }
    // los: knapp daneben wird ein Stück herangezogen
    let dist = lerp(D0, D1, p); const e = hypot((soll - psi) / HILFE[0], (from.z + .2 - dist) / HILFE[1]); if (e < 1) { psi = lerp(psi, soll, HILFE[2]); dist = lerp(dist, from.z + .2, HILFE[2]); } s.punkte.visible = false; K.gauge.show(false); K.hint(''); s.stat.wurf++; s.phase = 'flug'; s.wurf = { psi: psi - soll, dist, p }; this.wirf(g, w, psi, dist); this.knopf(null);
    const ok = yield* this.flug(g, w, (t) => { w.sw.a = damp(w.sw.a, t < .3 ? 1.3 : 0, 14, s.dt); if (t > .12) { const q = s.oB.p1; K.view(this.W(g, w.x + .62, 1.25, max(2.5, q.z + 2)), this.W(g, q.x * .5, .25, min(q.z, 0) * .3), { fov: 38, k: 4 }); } }); w.fig.play?.('idle');
    if (ok) { s.stat.treffer++; this.punkte(g, 10, this.W(g, 0, .7, 0), 'Umgeworfen! +10', true); g.sound('cheer', { vol: .6 }); this.sag(g, 'treffer', .8); } else { K.pop(s.kipp ? 'Kippelt nur!' : 'Daneben', this.W(g, 0, .7, 0), { color: '#ffb3a1', size: 30 }); this.sag(g, s.kipp ? 'kippelt' : 'daneben', .7); } return ok;
  },

  // ----- Die anderen werfen, auch Franzi und Rico -----
  *ihrWurf(g, w) {
    const s = g.s, K = s.K, wir = w.team === 'A', sg = w.seite; s.phase = 'zusehen'; this.knopf(null); this.bereit(g, w); K.hint(''); w.ziel = null; w.x = w.hx; w.z = w.hz; w.geht = false; w.head = w.kopf; w.fig.setSpeed?.(0); this.setze(g, w); if (hypot(s.du.x - s.du.hx, s.du.z - s.du.hz) > .1) this.heim(g, s.du); /* nach dem Rennen zurück an seinen Platz, sonst steht er der Kamera im Weg */ w.fig.play?.('unterhand', { sw: w.sw });
    if (wir) K.view(this.W(g, w.x * .5 + .5, 1.7, L + 2.6), this.W(g, w.x * .3, .6, 0), { fov: 38, k: 3.4, cut: this.schnitt(g) }); else K.view(this.W(g, -1.5, .95, 2.9), this.W(g, w.x * .35, .72, -L), { fov: 40, k: 3.2, cut: this.schnitt(g, true) }); const n = 1 + (g.rnd() < .5), T = .62, ganz = .45 + n * T; let t = 0;
    if (!wir && s.runde === 1) { K.big(`${w.name} wirft`, 'Fällt die Flasche, rennst du', 1.5); }
    while (t < ganz) { const dt = yield; t += dt; const c = (t - .45) / T; w.sw.a = c < 0 ? 0 : c > n - 1 ? lerp(-1.2, 1.3, ease(c - n + 1)) : -sin(c * PI * 2) * .7; }
    // Können: Wer zurückliegt, strengt sich an. Der erste Wurf der anderen sitzt fast immer, damit jeder das Rennen kennenlernt
    const lage = (wir ? -1 : 1) * (this.rest(s.B) - this.rest(s.A)); let q = clamp(w.treff + lage * .55, .16, wir ? .86 : .82); if (!wir && !s.stat.laeufe.length) q = s.runde === 1 ? .8 : 1; const trifft = g.rnd() < q, a = { x: w.x + .2 * sg, z: w.z - .42 * sg }, soll = atan2(-a.x * sg, abs(a.z)), D = hypot(a.x, a.z), f = trifft ? g.rnd(-.008, .008) : (g.rnd() < .5 ? -1 : 1) * g.rnd(.032, .075);
    this.wirf(g, w, soll + f, D + (trifft ? g.rnd(-.05, .45) : g.rnd(-1.2, 1.4)), g.rnd(.14, .26)); const ok = yield* this.flug(g, w, (t) => { w.sw.a = damp(w.sw.a, t < .25 ? 1.3 : 0, 12, s.dt); }); w.fig.play?.('idle');
    if (ok) { if (wir) this.sag(g, w === s.franzi ? 'franziTrifft' : 'ricoTrifft'); else { this.sag(g, 'sieTreffen'); w.fig.play?.('cheer', { once: true }); } } else { K.pop('Daneben', this.W(g, 0, .7, 0), { color: wir ? '#ffb3a1' : '#cfe8a8', size: 28 }); this.sag(g, wir ? 'wirDaneben' : s.kipp ? 'kippelt' : 'sieDaneben', .75); } return ok;
  },

  // ----- Trinken -----
  /** Läufer der anderen: Flasche, Ball, Linie. Schrittweise, damit alles nebeneinander läuft */
  *laufe(g, w) {
    const s = g.s, v = w.lauf, hin = function* (x, z, nah) { while (hypot(x() - w.x, z() - w.z) > nah) { w.ziel = [x(), z(), v]; yield; } w.ziel = null; w.geht = false; w.fig.setSpeed?.(0); }; let t = 0; while (t < .55) t += yield; yield* hin(() => s.oF.p1.x, () => s.oF.p1.z, .55); this.nimm(g, w); yield* hin(() => 0, () => -.45, .2); w.head = PI; this.dreh(w, PI, 1); let n = 1 + (g.rnd() < .28);
    while (n--) { w.fig.play?.('kneel'); t = 0; this.senke(g, w); while (t < .7) t += yield; if (n) { s.FL.tw = null; g.sound('glass', { vol: .3, rate: .7 }); this.sag(g, 'patzer'); const q = new g.THREE.Quaternion().setFromAxisAngle(new g.THREE.Vector3(1, 0, 0), 1.5); s.FL.m.quaternion.copy(q); s.FL.tw = { t: 0, T: 1, a: s.FL.m.position.clone(), b: s.FL.m.position.clone(), q, r: q }; t = 0; while (t < .45) t += yield; } } this.stelle(g); w.fig.play?.('idle');
    yield* hin(() => s.oB.p1.x, () => s.oB.p1.z, .5); this.ballNimm(g, w); yield* hin(() => clamp(w.x, -2, 2), () => -L - .35, .15); w.kopf = PI;
  },
  nimm(g, w) { const s = g.s; s.fb.setEnabled(false); s.traegt = w; s.FL.tw = null; s.FL.m.position.set(0, -.12, -.06); s.FL.m.quaternion.identity(); w.fig.hold?.(s.FL.m, 'right'); g.sound('pickup', { vol: .3, rate: .8 }); },
  /** Flasche aus der Hand in den Kreis */
  senke(g, w) { const s = g.s, m = s.FL.m; if (m.parent !== s.R) { m.updateWorldMatrix(true, false); s.R.attach(m); w.fig.held.right = null; } m.scale.setScalar(1); s.FL.tw = { t: 0, T: .6, a: m.position.clone(), b: new g.THREE.Vector3(0, s.h(0, 0) + .002, 0), q: m.quaternion.clone(), r: new g.THREE.Quaternion() }; },
  ballNimm(g, w) { const s = g.s; s.bb.setEnabled(false); s.ball.m.removeFromParent(); s.ball.m.position.set(0, 0, -.075); w.fig.hold?.(s.ball.m, 'left'); w.hat = true; g.sound('pickup', { vol: .4 }); },
  *trinken(g) {
    const s = g.s, K = s.K, du = s.du, S = s.stat; s.phase = 'trinken'; const w = s.laeufer = s.B[s.laufNr = ((s.laufNr ?? -1) + 1) % 3], lauf = this.laufe(g, w); lauf.next(); let schaum = 0, hold = 0, sperre = 0, gluck = 0, jubel = 0, sauber = true, t = 0, frei = false, stopp = 0, zuviel = 0; const vor = du.voll, erst = S.schluck++ === 0;
    du.x = du.hx = .25; du.z = du.hz; du.head = 0; this.setze(g, du); for (const p of s.A) { p.ziel = null; this.greifen(g, p); } this.knopf(du.voll > 0 ? 'Trinken' : 'Anfeuern'); K.view(this.W(g, -1.35, 1.6, L + 3), this.W(g, .12, .85, L - 5), { fov: 43, k: 4, cut: this.schnitt(g) }); K.hint(erst ? `${this.taste(g)} halten: trinken. Loslassen, bevor der Schaum oben ist` : '');
    for (; ;) {
      const dt = yield; t += dt; const unten = this.haelt(g); if (!unten) frei = true; const trinkt = unten && frei && sperre <= 0 && du.voll > 0; if (!stopp && lauf.next(dt).done) { stopp = .001; s.phase = 'stopp'; K.big('STOPP!', 'Absetzen!', .9, '#ff9d8a'); if (innerHeight > 480) K.say(w, STOPP[g.rnd() * STOPP.length | 0], 1.2); else K.hush(); /* am Handy läge die Blase auf dem Wort */ g.sound('whistle', { vol: .55 }); w.fig.play?.('wave', { once: true }); }
      if (stopp) { stopp += dt; if (stopp > .45 && trinkt) zuviel += dt; if (stopp > .95) break; }
      // du: Schaum steigt beim Trinken immer schneller, sinkt beim Absetzen
      sperre -= dt; if (trinkt) { hold += dt; schaum += (.4 + .4 * min(1, hold / 1.3)) * dt; const r = SCHLUCK * min(1, hold / .22); du.voll = max(0, du.voll - r * dt); if ((gluck -= dt) <= 0) { gluck = .27; g.sound('bubble', { vol: .7, rate: .8 + schaum * .5 }); } if (du.voll === 0) { K.pop('Leer!', this.W(g, du.x, 2.1, du.z), { size: 44 }); g.sound('chime', { vol: .7 }); this.knopf('Anfeuern'); if (this.rest(s.A) > .001) this.sag(g, 'leer'); } } else { hold = 0; schaum = max(0, schaum - .95 * dt); gluck = 0; }
      if (schaum >= 1) { schaum = .999; sperre = 1.25; hold = 0; sauber = false; S.schaum++; frei = false; g.sound('spray', { vol: .6 }); K.pop('Übergeschäumt!', this.W(g, du.x, 2, du.z), { color: '#fffaf0', size: 34 }); K.chips(this.W(g, du.x + .1, 1.55, du.z - .2), { n: 26, colors: ['#fffaf0', '#ffffff', '#f4e6c4'], v: 1.3, up: 2.2, floor: s.y0 + s.h(du.x, du.z) }); K.shake(.25); this.sag(g, 'schaum', S.schaum === 1 ? 1 : .5); }
      du.schluckt = trinkt; s.schaum = schaum; if (du.voll > 0 || sperre > 0) this.zeigePulle(g, du.voll, schaum, sperre > 0 ? 'Schaum! Kurz warten' : stopp ? 'Stopp!' : schaum > .68 ? 'Absetzen!' : trinkt ? 'Gluck, gluck' : 'Trinken!', sperre > 0 || schaum > .68 || stopp); else s.pulle.style.opacity = 0;
      if (du.voll === 0 && !stopp) { if (this.gedrueckt(g)) { jubel = .5; g.sound('crowd', { vol: .25, rate: 1.1 }); if (du.fig.anim !== 'cheer') du.fig.play?.('cheer', { once: true }); } if (this.rest(s.A) > 0) K.hint(`Deine ist leer. Franzi und Rico anfeuern: ${this.taste(g)} tippen`); } jubel -= dt;
      for (const p of [s.franzi, s.rico]) this.trinke(g, p, stopp ? 0 : dt * (jubel > 0 ? 1.9 : 1)); if (!stopp && this.rest(s.A) <= .0005) { s.ende = 'sieg'; break; }
      if (erst && w.hat && !stopp) K.hint(`${w.name} hat den Ball. Gleich ruft ${w.name} „Stopp“, dann loslassen`);
    }
    s.pulle.style.opacity = 0; K.hint(''); for (const p of s.A) { p.schluckt = false; this.absetzen(g, p); } if (s.ende) return;
    if (zuviel > .08 && du.voll > 0) { S.strafe++; du.voll = min(1, du.voll + .07); K.pop('Nachgetrunken! Strafschluck', this.W(g, du.x, 2, du.z), { color: '#ffb3a1', size: 30, ms: 1500 }); g.sound('fail', { vol: .4 }); this.sag(g, 'strafe'); yield* this.warte(.7); } else if (sauber && vor - du.voll > .2) this.punkte(g, 5, this.W(g, du.x, 2, du.z), 'Sauber getrunken +5'); w.fig.hold?.(null, 'left'); w.hat = false; this.heim(g, w); s.laeufer = null; yield* this.warte(.3);
  },
  /** Mittrinker: eigener Rhythmus, setzt zwischendurch ab */
  trinke(g, p, dt) { if (p.voll <= 0) { p.schluckt = false; if (p.trinkt) { this.absetzen(g, p); p.fig.play?.('cheer', { once: true }); g.sound('pop', { vol: .4 }); } return; } if (!dt) { p.schluckt = false; return; } p.takt -= dt; const T = p.takt % 2.1; p.schluckt = (T < 0 ? T + 2.1 : T) > .55; if (p.schluckt) p.voll = max(0, p.voll - p.zug * 1.35 * dt); },

  // ----- Rennen -----
  *rennen(g) {
    const s = g.s, K = s.K, I = g.input, w = s.du, S = s.stat; s.phase = 'rennen'; s.laeufer = w; const erst = S.laeufe.length === 0, lern = S.laeufe.length < 2; let t = 0, vx = 0, vz = 0, knie = 0, druck = 0, frei = false, schritt = 0, steht = false, ball = false, text = ''; w.x = w.hx; w.z = w.hz; w.ziel = null; w.geht = false; w.fig.play?.('idle'); this.knopf('Hin-stellen'); for (const p of s.B) { p.ziel = null; p.x = p.hx; p.z = p.hz; p.head = PI; this.setze(g, p); this.greifen(g, p); }
    if (erst) K.big('Renn!', 'Flasche hinstellen, Ball holen, zurück', 1.6, '#ffe08a'); else K.big('Renn!', '', .7, '#ffe08a'); const sicht = () => K.view(this.W(g, w.x * .45, 4.7, max(w.z, 1.5) * .35 + L + 2.4), this.W(g, w.x * .6, .3, w.z * .35 - .6), { fov: 46, k: 4.5 }); sicht();
    for (; ;) {
      const dt = yield; t += dt; if (!this.haelt(g)) frei = true; sicht(); for (const p of s.B) this.trinke(g, p, dt * (t < .35 ? 0 : 1)); if (this.rest(s.B) <= .0005) { s.ende = 'verloren'; break; }
      const da = s.traegt === w && hypot(w.x, w.z) < 1; if (this.gedrueckt(g) && frei) druck = .5; else druck -= dt; /* kurz vor dem Kreis gedrückt gilt auch */ let ix = I.axis('x'), iz = -I.axis('y'); const il = hypot(ix, iz); if (il > 1) { ix /= il; iz /= il; }
      if (knie > 0) { knie -= dt; vx = vz = 0; this.dreh(w, atan2(w.x, w.z), dt); if (knie <= 0) { this.stelle(g); steht = true; w.fig.play?.('idle'); K.pop('Steht!', this.W(g, 0, .7, 0), { size: 30 }); } }
      else { const k = 1 - Math.exp(-11 * dt); vx += (ix * LAUF - vx) * k; vz += (iz * LAUF - vz) * k; let x = clamp(w.x + vx * dt, RAND[0] + .3, RAND[1] - .3), z = clamp(w.z + vz * dt, RAND[2] + .2, L + 2.4); for (const [a, b, r] of [[BAUM.x, BAUM.z, .55], ...s.alle.filter((p) => p !== w).map((p) => [p.x, p.z, .5]), ...(steht ? [[0, 0, .33]] : [])]) { const dx = x - a, dz = z - b, d = hypot(dx, dz) || .01; if (d < r) { x = a + dx / d * r; z = b + dz / d * r; } } for (const [a, b, c, d] of s.hof.koerper) { const ux = c / 2 + .26, uz = d / 2 + .26, dx = x - a, dz = z - b; if (abs(dx) < ux && abs(dz) < uz) { if (ux - abs(dx) < uz - abs(dz)) x = a + (dx < 0 ? -ux : ux); else { z = b + (dz < 0 ? -uz : uz); if (abs(ix) < .3) x += (a > 0 ? -1 : 1) * min(3, abs(vz)) * dt; /* von selbst außen herum */ } } } w.x = x; w.z = z; }
      const v = hypot(vx, vz); w.fig.setSpeed?.(v < .15 ? 0 : v); if (v > .4) { this.dreh(w, atan2(-vx, -vz), dt); schritt += v * dt; if (schritt > 1.25) { schritt = 0; g.sound('step', { vol: .5 }); } } this.setze(g, w);
      if (!steht && !s.traegt && hypot(w.x - s.oF.p1.x, w.z - s.oF.p1.z) < .82) this.nimm(g, w); if (!ball && !(knie > 0) && hypot(w.x - s.oB.p1.x, w.z - s.oB.p1.z) < .82 && t > .3) { ball = true; this.ballNimm(g, w); }
      if (da && !(knie > 0) && druck > 0) { druck = 0; knie = .62; w.fig.play?.('kneel'); this.senke(g, w); }
      // Wegweiser und Hinweis zum nächsten Schritt
      if (!steht) { if (s.traegt === w) { this.weise(g, 0, 0); text = da ? g.ctx.touch?.on ? `${this.taste(g)} antippen` : `${this.taste(g)} Flasche hinstellen` : lern ? 'In den Kreis damit' : ''; } else { this.weise(g, s.oF.p1.x, s.oF.p1.z, .6); text = lern ? `${this.richtung(g)} zur Flasche rennen` : ''; } } else if (!ball) { this.weise(g, s.oB.p1.x, s.oB.p1.z, .6); text = lern ? 'Jetzt den Ball holen' : ''; } else { this.weise(g); text = lern ? 'Zurück hinter die Linie!' : ''; } if (!(knie > 0)) K.hint(text); s.streif.visible = steht && ball;
      if (steht && ball && w.z > L + .1) break;
    }
    K.hint(''); this.weise(g); s.streif.visible = false; w.fig.setSpeed?.(0); for (const p of s.B) { p.schluckt = false; this.absetzen(g, p); } if (s.ende) { if (s.traegt) { w.fig.hold?.(null, 'right'); this.stelle(g, true); } return; }
    S.laeufe.push(t); w.fig.hold?.(null, 'left'); w.hat = false; s.bb.setEnabled(false); s.ball.m.removeFromParent(); K.big('STOPP!', '', .9, '#cfe8a8'); K.say(w, 'Stopp!', 1); g.sound('whistle', { vol: .55 }); w.fig.play?.('wave', { once: true }); const b = max(0, Math.round((8 - t) * 3)); if (b) this.punkte(g, b, this.W(g, w.x, 2.1, w.z), `${t.toFixed(1).replace('.', ',')} s  +${b}`); this.sag(g, t < 6 ? 'schnell' : 'langsam', .7); s.laeufer = null; w.ziel = null; yield* this.warte(.85);
  },

  // ----- Ende -----
  *schluss(g) {
    const s = g.s, K = s.K, win = s.ende === 'sieg', S = g.ctx.save, D = S.get('flunky', {}); s.phase = 'schluss'; this.knopf(null); K.hush(); g.ctx.audio.music(null); K.slow(.4, .5); s.laeufer = null; for (const p of s.alle) { p.ziel = null; p.geht = false; p.fig.setSpeed?.(0); p.fig.play?.((p.team === 'A') === win ? 'cheer' : p === s.marko ? 'laugh' : win ? 'clap' : 'shrug'); } S.set('flunky', { ...D, mal: (D.mal ?? 0) + 1, siege: (D.siege ?? 0) + (win ? 1 : 0) });
    s.du.x = s.du.hx; s.du.z = s.du.hz; s.du.head = 0; this.setze(g, s.du);
    const zz = win ? L - 3.6 : -L + 3.8; K.view(this.W(g, .9, 1.5, zz), this.W(g, .1, 1.05, win ? L + .4 : -L - .4), { fov: 44, k: 3 }); K.big(win ? 'Alles leer!' : 'Die anderen sind leer', win ? 'Ihr habt gewonnen' : 'Diesmal hattet ihr den Durst und sie das Tempo', 2.6, win ? '#ffe08a' : '#ffb3a1'); g.sound(win ? 'applause' : 'crowd', { vol: .8 });
    if (win) { K.confetti(this.W(g, 0, 1.4, L - .6), 60); yield* this.warte(.8); this.punkte(g, 100, this.W(g, 0, 2.2, L), 'Sieg +100', true); g.sound('coin'); yield* this.warte(.7); const v = Math.round(this.rest(s.B) * 100); if (v) { this.punkte(g, v, this.W(g, -1.6, 2.1, L), `Vorsprung +${v}`); g.sound('coin', { rate: 1.15 }); }
      const { wurf, treffer, schaum, strafe } = s.stat, extra = (ja, text, x, rate) => { if (ja) { this.punkte(g, 15, this.W(g, x, 1.75, L), text + ' +15'); g.sound('coin', { rate }); } return ja; }; if (extra(wurf > 2 && treffer === wurf, 'Kein Wurf daneben', 1.2, 1.3)) yield* this.warte(.6); extra(!schaum && !strafe, 'Nichts verschüttet', -.6, 1.45); } else { yield* this.warte(1); K.say(s.nadine, 'Setzen. Nächstes Jahr Nachprüfung.', 2.4); }
    // ein bisschen Seegang, nur mit Sterni und nur hier
    let t = 0; const see = s.trank === 'sterni' ? 1 : 0; while (t < 2.8) { const dt = yield; t += dt; const a = see * sin(min(1, t / .6) * PI / 2) * (1 - max(0, t - 2) / .8); K.view(this.W(g, .9 + sin(t * 1.7) * .32 * a, 1.5 + sin(t * 2.3) * .06 * a, zz), this.W(g, .1 + sin(t * 1.7 + .9) * .5 * a, 1.05 + sin(t * 1.3) * .08 * a, win ? L + .4 : -L - .4), { fov: 42 + sin(t * 1.9) * 1.5 * a, k: 6 }); if (t > .9 && !s.heim) { s.heim = true; K.say(win ? s.franzi : s.marko, see ? 'Heimweg nur zu Fuß. Klassenregel.' : 'Du darfst fahren. Lauf trotzdem mit.', 1.9); } }
    const l = ENDE[s.ende]; g.finish(s.pts, { text: { de: `${l[g.rnd() * l.length | 0]} ${HEIMWEG[s.trank]}` }, won: win });
  },
};
/** Wer gerade von Hand gesteuert wird, läuft nicht von selbst */
const s0 = (g) => g.s.phase === 'rennen' || g.s.phase === 'zielen' ? g.s.du : null;
