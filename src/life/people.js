// Figuren: ctx.people.make(opts) baut eine Person (ein SkinnedMesh, ein Zeichenaufruf), ctx.people.crowd(n) eine instanzierte Menge.
//
// make({ seed, outfit, color, height, hat, female, age,   // wie im Bauplan
//        hair, hairColor, skin, beard, glasses, fat, bag, items, lod, fern })
//   lod: false = immer die feine Fassung · fern: true = entsteht mit der groben Fassung, die feine wird erst in der Nähe und in Häppchen gebaut (Passanten)
//   hair: kurz scheitel strubbel tolle locken bob pony lang wellig zopf dutt knoten zoepfe kranz tonsur stoppel · beard: voll lang gabel spitz schnauz stoppel | false
//   hat: cap muetze stroh hut trachten zylinder schieber helm feuerwehr fahrrad polizei schaffner kapitaen koch pilot doktor barett haube kopftuch gugel eisenhut regen kapuze schleier band hoerer krone party bade | {k, c} | false
//   items/bag: rucksack ranzen tasche kamera schal tuch umhang kette flasche schwert …
//   figur: 'held' = die Spielfigur (ctx.player.look hat das schon): eigenes Gesicht, eigener Körper in jeder Kleidung, siehe held.js
// Figur: object3d (Füße im Ursprung, Blick -z), update(dt), dispose()
//   play(name, { once, speed, fade, onEnd, onMark, … }) -> Dauer in s. onMark(): Moment des Loslassens/Treffers bei throw, kick, hammer, cast, dig, press.
//        Weitere Angaben je Bewegung in people-anim.js (sit {seat, pose}, bike {seat, barY, barZ, crankY…}, hammer {y, wall}, wave/point {hand}, carry {w, h}).
//        Oberkörper-Bewegungen (wave, talk, carry, clap …) laufen auch beim Gehen und im Sitzen (erst play('sit'), dann play('wave')). play('idle') kehrt zu Stehen/Gehen/Laufen zurück.
//   setSpeed(m/s)  negativ = rückwärts; Schritte passen genau zum Tempo. Treibt auch swim, ride, push, pull, sneak.
//   ctl { steer -1..1, phase (rad: bike, row, paddle, climb, ride), pull 0..1, reel, flare, aimYaw, aimPitch }  Steuerwerte für laufende Bewegungen
//   lookAt(vec|Object3D|Figur|null), hold(obj|null, 'right'|'left'|'both'), hand('right') -> Object3D
//        Gegenstand in der Hand: Griff im Ursprung, +y zur Daumenseite (Stiel nach oben), -z vom Körper weg. obj.userData.hang = true: hängt senkrecht (Eimer, Koffer).
//   say(text, sek), speak(sek) (nur Mund), face('froh'|'traurig'|'wuetend'|'staunen'|'muede'|null, sek)
// Sitzhöhen über dem Ursprung: people.SEAT.sit usw.
import * as THREE from 'three';
import { NB, B, Rig, Pose, makeBody } from './people-rig.js';
import { ANIM, ALIAS, idle, gait, gaitOf } from './people-anim.js';
import { buildPerson, personTeile } from './people-build.js';
import * as held from './held.js';
import { makeLook, rng, OUTFITS } from './people-look.js';
import { Bubble } from './people-bubble.js';
import { Crowd } from './people-crowd.js';
import { t as tr } from '../core/i18n.js';

/** Baukasten der Leute; die Spielfigur (look.held) hat ihren eigenen Körper aus held.js */
const BAU = { makeBody, buildPerson, personTeile };
const { sin, cos, abs, max, min, PI } = Math, sat = (v) => v < 0 ? 0 : v > 1 ? 1 : v, ss = (a, b, v) => { v = sat((v - a) / (b - a)); return v * v * (3 - 2 * v); }, TW = NB * 4;
const rig = new Rig(), pI = new Pose(), pG = new Pose(), pL = new Pose(), pO = new Pose(), pT = new Pose(), _v = new THREE.Vector3(), _m = new THREE.Matrix4(), E = { yaw: 0, pitch: 0, gx: 0, gy: 0, dynX: 0, dynZ: 0, capeX: 0, capeZ: 0, breath: 0, mouth: 0, blink: 0, bank: 0, leanX: 0 }, cx = { v: 0, ph: 0, k: null, seed: 0, st: null, o: {}, ctl: {} };
// Bewegungen, die setSpeed() nicht abbricht
const DRIVEN = new Set(['swim', 'bike', 'moped', 'scooter', 'drive', 'row', 'paddle', 'ride', 'climb', 'push', 'pull', 'sneak', 'jump', 'fall', 'dive', 'skydive', 'chute', 'glide', 'dead', 'stumble', 'land', 'kick', 'bow']);
const FACE = { froh: [1, .2, .5, 0, 0], happy: [1, .2, .5, 0, 0], traurig: [-1, 0, .4, -1, .3], sad: [-1, 0, .4, -1, .3], wuetend: [-.8, .1, -.7, 1, .1], angry: [-.8, .1, -.7, 1, .1], staunen: [0, .7, 1.3, -.2, 0], surprised: [0, .7, 1.3, -.2, 0], muede: [-.2, 0, -.3, -.3, .6], sleepy: [-.2, 0, -.3, -.3, .6], neutral: [.1, 0, 0, 0, 0], skeptisch: [-.4, 0, .2, .6, .35] };
const sit = (x) => x && (x.d.seat != null || x.name === 'kneel'), cache = new Map(); let S = null, warned = new Set();
function geometry(key, look, body) { let e = cache.get(key); if (!e) { e = { g: [], n: 0, look, body }; cache.set(key, e); if (cache.size > 220) for (const [k, q] of cache) if (!q.n && k !== key) { for (const g of q.g) g?.dispose(); cache.delete(k); if (cache.size < 180) break; } } return e; }

/** gemeinsames Material; Eckpunktfarbe ist wurzelkodiert, Alpha = matt */
export function material(patch) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, metalness: 0 }); m.defines = { ...m.defines, BEWEGT: '' }; // gfx/welt.js: liegender Schnee nicht auf Leuten
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n vColor.rgb *= vColor.rgb;'); patch?.(s);
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb *= vColor.rgb;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( .24, roughness, vColor.a );').replace('#include <opaque_fragment>', 'float rim = 1. - saturate( dot( normal, normalize( vViewPosition ) ) ); outgoingLight += reflectedLight.indirectDiffuse * rim * rim * rim * .9;\n#include <opaque_fragment>');
  }; m.customProgramCacheKey = () => 'figur' + (patch?.name ?? ''); return m;
}

class Person {
  constructor(o = {}) {
    const m = makeLook(o), H = m.look.held ? held : BAU, body = H.makeBody(m.body), key = JSON.stringify([m.look, m.body]); Object.assign(this, { look: m.look, style: m.style, height: m.height, seed: m.seed, outfit: m.outfit, female: m.female, age: m.age, body, opt: o }); this.r = rng(m.seed + 77); this.sd = this.r();
    this.ent = geometry(key, m.look, body); this.ent.n++; this.ent.H = H; this.scale = m.height / 1.755; this.legs = this.scale; // Kinder haben denselben Bauplan, nur kleiner
    this.object3d = new THREE.Group(); this.object3d.name = 'figur:' + m.outfit; this.object3d.userData.person = this; this.in = new THREE.Group(); this.in.scale.setScalar(this.scale); this.object3d.add(this.in);
    this.bones = new Float32Array(NB * 16); const tex = new THREE.DataTexture(this.bones, TW, 1, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true; this.skeleton = { boneTexture: tex, boneMatrices: this.bones, bones: [], frame: -1, update() {}, computeBoneTexture() { return this; }, calculateInverses() {}, pose() {}, dispose() {} };
    this.lod = o.fern ? 1 : 0; const mesh = this.mesh = new THREE.SkinnedMesh(this.geo(this.lod), H.stoffe?.(material, m.look) ?? S.mat); mesh.bindMode = THREE.DetachedBindMode; mesh.skeleton = this.skeleton; mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .95, 0), 1.45); mesh.boundingBox = new THREE.Box3(new THREE.Vector3(-1, -.3, -1), new THREE.Vector3(1, 2.2, 1)); mesh.raycast = () => {}; mesh.castShadow = mesh.receiveShadow = true; this.in.add(mesh);
    this.hands = { right: new THREE.Group(), left: new THREE.Group(), both: new THREE.Group() }; this.in.add(this.hands.right, this.hands.left, this.hands.both); this.held = { right: null, left: null, both: null };
    this.v = this.vAlt = 0; this.auto = null; this.ph = this.sd; this.t = this.r() * 20; this.now = this.t; this.cur = null; this.back = this.base = null; this.pose = new Pose(); this.from = new Pose(); this.fade = 1; this.fadeDur = .2; this.fadeLow = true; this.ctl = {}; this.since = 9; this.look = m.look; this.target = null; this.yaw = this.pitch = this.gx = this.gy = this.lw = 0; this.nextBlink = 1 + this.r() * 4; this.blink = 0; this.nextGlance = 1; this.gl = { y: 0, p: 0, gx: 0, gy: 0 }; this.talkT = 0; this.mood = null; this.dyn = { x: 0, z: 0, vx: 0, vz: 0, cx: 0, cz: 0 }; this.lastH = null; this.bank = 0; this.lastV = 0; this.acc = 0; this.skip = 0; this.since2 = 0; this.fern = false; this.fresh = true; this.eval(0);
  }
  geo(l) { return this.ent.g[l] ??= this.ent.H.buildPerson(this.ent.look, this.ent.body, l); }
  /** Fassung l, falls fertig; sonst bestellen (S.frame baut sie in Häppchen) und so lange bei der jetzigen bleiben */
  geoBald(l) { const e = this.ent; if (!e.g[l] && !e.will) { e.will = true; S.bau.push({ e, l, it: e.H.personTeile(e.look, e.body, l) }); } return e.g[l]; }
  /** Bewegung starten, siehe Kopf der Datei */
  play(name, o = {}) {
    name = ALIAS[name ?? 'idle'] ?? name ?? 'idle'; let d = ANIM[name]; if (!d) { if (!warned.has(name)) { warned.add(name); console.warn('[figur] unbekannte Bewegung:', name); } d = ANIM.idle; name = 'idle'; }
    const c = this.cur, once = !!o.once || !!d.hold, dur = (d.dur ?? d.loop) / (o.speed ?? 1); if (this.flach) { if (!once) this.flach.danach = { n: name, o }; else if (o.onEnd) setTimeout(() => o.onEnd(this), dur * 1000); return dur; } // liegt: erst nach dem Aufstehen
    if (d.loco) { this.auto = name === 'idle' ? (abs(this.v) > .05 && this.since < 2 ? null : 0) : this.auto === null && abs(this.v) > .05 ? null : d.v * (o.speed ?? 1); if (c) { this.start(null, o.fade ?? .22); } this.back = this.base = null; return 0; }
    if (c && c.name === name && (!o.once || d.hold)) { c.o = o; c.rate = o.speed ?? 1; return dur; }
    const oben = d.up && !d.legs; if (o.once && c && (!c.once || sit(c))) this.back = c; else if (!o.once) this.back = null;
    this.base = oben ? sit(c) ? c : this.base : null; // wer sitzt, winkt, redet und jubelt im Sitzen
    this.start({ name, d, o, t: o.once || d.hold ? 0 : this.sd * 3, k: once ? 0 : null, once, dur: d.dur ?? d.loop, rate: o.speed ?? 1, marked: false }, o.fade ?? (o.once && (d.dur ?? d.loop) < 1.3 ? .1 : .22)); return dur;
  }
  start(c, fade) { const old = this.cur, low = (x) => x && (!x.d.up || x.d.legs); this.from.copy(this.pose); this.fade = 0; this.fadeDur = max(.001, fade); this.fadeLow = low(old) || low(c) || !!this.base || abs(this.auto ?? this.v) < .3; this.cur = c; }
  get anim() { return this.cur?.name ?? (abs(this.auto ?? this.v) < .1 ? 'idle' : abs(this.auto ?? this.v) > 2.5 ? 'run' : 'walk'); }
  setSpeed(v) { const gap = this.since > 1, c = this.base ?? this.cur; this.since = 0; this.auto = null; this.v = v || 0; if (c && !c.d.up && !(c.once && !c.d.hold)) if (gap || abs(v) > .3 && !DRIVEN.has(c.name)) this.play('idle'); }
  /** getroffen: fällt um und bleibt liegen, was auch immer sein Besitzer ihn tun lässt (player/waffe-statisten.js). danach { n, o } = womit es weitergeht, sonst das, was gerade lief */
  umwerfen(danach) { const c = this.cur?.once ? this.back : this.cur; danach ??= c ? { n: c.name, o: c.o } : { n: 'idle', o: {} }; this.say(null); this.target = null; this.play('dead', { once: true, speed: 1.15 }); this.base = this.back = null; this.flach = { danach }; }
  aufstehen() { const f = this.flach; if (!f) return; this.flach = null; this.play(f.danach.n, f.danach.o); }
  lookAt(p) { this.target = this.flach ? null : p ?? null; }
  hand(side = 'right') { return this.hands[side]; }
  hold(obj, side = 'right') { const h = this.hands[side]; if (!h) return; if (this.held[side]) this.held[side].removeFromParent(); this.held[side] = obj ?? null; h.userData.hang = !!obj?.userData?.hang; if (obj) h.add(obj); this.dirty = true; }
  say(text, sec) { text = this.flach ? null : tr(text); if (!text) { this.bubble?.free(); this.bubble = null; this.talkT = 0; return; } sec ??= max(1.8, 1.1 + text.length * .055); this.bubble ??= Bubble.get(); this.bubble.set(text, sec); this.bubble.sprite.position.y = 1.9 + (this.look.hat ? .06 : 0) + (this.body.hs - 1) * .25; this.in.add(this.bubble.sprite); this.talkT = min(sec * .8, .3 + text.length * .05); return sec; }
  speak(sec) { this.talkT = sec; }
  face(name, sec = 3) { this.mood = name && FACE[name] ? { f: FACE[name], t: sec, w: this.mood?.w ?? 0 } : null; }

  update(dt) {
    if (this.gone) return; const o = this.object3d, cam = S.ctx.camera, e = o.matrixWorld.elements; if (this.fresh) { o.updateWorldMatrix(true, false); }
    this.since++; const v = (this.auto ?? this.v) / this.legs; this.now += dt; const c = this.cur;
    if (c) { c.t += dt * c.rate; if (c.once) { const k0 = c.k; c.k = min(1, c.k + dt * c.rate / c.dur); if (c.d.mark && k0 < c.d.mark && c.k >= c.d.mark) c.o.onMark?.(this); if (c.k >= 1 && !c.ended) { c.ended = true; if (!c.d.hold) { const b = this.back; this.back = null; if (b && sit(b)) this.base = null; this.start(b ?? this.base ?? null, .22); if (this.cur === this.base) this.base = null; } c.o.onEnd?.(this); } } else if (c.d.mark && c.o.onMark) { const p = c.d.loop, a = (c.t - dt * c.rate) / p % 1, b = c.t / p % 1; if (a < c.d.mark && b >= c.d.mark) c.o.onMark(this); } }
    if (this.base) this.base.t += dt * this.base.rate;
    if (abs(v - this.vAlt) > .45) { if (!this.fresh && this.fade >= 1) { this.from.copy(this.pose); this.fade = 0; this.fadeDur = .2; this.fadeLow = true; } else this.fadeLow = true; } this.vAlt = v; // plötzlicher Tempowechsel: weich überblenden
    if (abs(v) > .02) { this.ph += gaitOf(v, this.style).f * dt; this.ph -= Math.floor(this.ph); } if (this.fade < 1) this.fade = min(1, this.fade + dt / this.fadeDur);
    if (this.talkT > 0) this.talkT -= dt; const vh = S.vh; if (this.bubble && !this.bubble.update(dt || .0001, cam, vh, this.scale * (this.worldScale ?? 1))) { this.bubble.free(); this.bubble = null; }
    if (!o.visible) return; if (this.since2-- <= 0) { this.since2 = 30; let r = o; while (r.parent) r = r.parent; this.fern = r !== S.ctx.scene; } const dx = e[12] - cam.position.x, dy = e[13] + 1 - cam.position.y, dz = e[14] - cam.position.z, z = Math.tan(cam.fov * PI / 360) * 1.732, d = Math.sqrt(dx * dx + dy * dy + dz * dz) * z;
    const nah = this.opt.lod === false || this.fern; if (nah) { if (this.lod) { this.lod = 0; this.mesh.geometry = this.geo(0); } } else { const L = this.lod, lim = [11, 17, 30][S.ctx.quality] ?? 17, n = d > lim * (L ? .92 : 1.08) ? this.ent.H.WEIT && d > lim * (L > 1 ? 3 : 3.3) ? 2 : 1 : 0; if (n !== L) { const g = this.geoBald(n); if (g) { this.lod = n; this.mesh.geometry = g; } } this.mesh.castShadow = d < 75 && this.opt.schatten !== false; }
    this.acc += dt; if (!this.fresh && !nah) { const f = S.fwd, back = dx * f.x + dy * f.y + dz * f.z; if (back < -3 && d > 9 && this.skip++ < 20 || d > 45 && ++this.skip % (d > 100 ? 4 : 2)) return; } this.skip = 0; const q = this.acc; this.acc = 0; this.fresh = false; this.eval(min(.1, q));
  }
  eval(dt) {
    const { body, style: st, pose, cur } = this, v = (this.auto ?? this.v) / this.legs, w = ss(.04, .5, abs(v)); cx.v = v; cx.ph = this.ph; cx.seed = this.sd; cx.st = st; cx.ctl = this.ctl; cx.ly = this.yaw; cx.k = null; cx.o = cur?.o ?? cx;
    const upOnly = cur?.d.up && !cur.d.legs, bs = this.base; let T = null; if (bs) { cx.k = bs.k; cx.o = bs.o; rig.begin(pL, body); bs.d.f(rig, bs.t, cx); T = pL; } else if (!cur || upOnly && w > 0) { cx.o = cur?.o ?? {}; if (w < 1) { rig.begin(pI, body); idle(rig, this.now, cx); T = pI; } if (w > 0) { rig.begin(pG, body); gait(rig, cx); if (this.look.held) held.laufarme(pG.q, v); T = pG; } if (w > 0 && w < 1) T = pL.mix(pI, pG, w); }
    if (cur) { cx.k = cur.k; cx.o = cur.o; rig.begin(pO, body); cur.d.f(rig, cur.t, cx); T = T ? pT.mix(T, pO, 1, bs ? 0 : 1 - w) : pO; }
    // Gegenstand in der Hand: Arm anwinkeln, wenn nichts anderes läuft
    if (!cur) { for (const s of [1, -1]) { const side = s > 0 ? 'right' : 'left', h = this.held[side]; if (h) { if (T !== pT) { pT.copy(T); T = pT; } const k = s > 0 ? B.uaR : B.uaL; rig.begin(pO, body); if (h.userData.hang) { rig.rot(k, sin(this.ph * 6.283 + (s > 0 ? 0 : PI)) * .12 * w, 0, s * (.14 + st.arms)); rig.rot(k + 1, .06); } else { rig.rot(k, .12 + sin(this.ph * 6.283 + (s > 0 ? PI : 0)) * -.12 * w, s * .15, s * (.12 + st.arms)); rig.rot(k + 1, 1.25, s * .2); } for (let i = k * 4; i < k * 4 + 12; i++) T.q[i] = pO.q[i]; T.f[s > 0 ? 5 : 6] = .92; } } } else for (const s of [5, 6]) if (this.held[s === 5 ? 'right' : 'left'] && T.f[s] < .6) T.f[s] = .75;
    if (this.fade < 1) { const f = ss(0, 1, this.fade); pose.mix(this.from, T, f, this.fadeLow ? f : 1); } else pose.copy(T);
    this.extras(dt, v, w); rig.solve(pose, body, E, this.bones, this.hands); this.skeleton.boneTexture.needsUpdate = true;
  }
  extras(dt, v, w) {
    const r = this.r, t = this.now, k = (s) => 1 - Math.exp(-dt * s), f = this.pose.f; E.breath = sin(t * (1.7 + (w > .5 ? 1.6 : 0)) + this.sd * 9);
    // Blinzeln
    this.nextBlink -= dt; if (this.nextBlink < 0) { this.blink = .15; this.nextBlink = r() < .15 ? .22 : 1.8 + r() * 4.2; } this.blink = max(0, this.blink - dt); E.blink = this.blink > 0 ? sin(this.blink / .15 * PI) : 0;
    // Blick
    let ty = 0, tp = 0, gx = 0, gy = 0, on = 0; const tg = this.target; if (tg) { const g = tg.object3d ?? tg; if (g.isObject3D) { _v.setFromMatrixPosition(g.matrixWorld); if (tg.object3d) _v.y += (tg.height ?? 1.7) * .92; } else _v.set(g.x, g.y ?? this.object3d.matrixWorld.elements[13] + this.height * .92, g.z); _m.copy(this.in.matrixWorld).invert(); _v.applyMatrix4(_m); const y = Math.atan2(-_v.x, -_v.z), p = Math.atan2(_v.y - 1.6, Math.hypot(_v.x, _v.z)); on = 1 - ss(1.7, 2.3, abs(y)); ty = max(-1.3, min(1.3, y)) * on; tp = max(-.7, min(.75, p)) * on; }
    if (!on) { this.nextGlance -= dt; if (this.nextGlance < 0) { this.nextGlance = .8 + r() * 3.2; const big = r() < .4; this.gl.y = big ? (r() - .5) * .8 : 0; this.gl.p = big ? (r() - .6) * .15 : 0; this.gl.gx = (r() - .5) * 1.1; this.gl.gy = (r() - .5) * .4; } const q = this.cur && !this.cur.d.up ? .3 : 1; ty = this.gl.y * q * (1 - w * .5); tp = this.gl.p * q; gx = this.gl.gx; gy = this.gl.gy; }
    this.yaw += (ty - this.yaw) * k(on ? 9 : 5); this.pitch += (tp - this.pitch) * k(on ? 9 : 5); gx -= max(-1, min(1, (ty - this.yaw) * 2.2)); gy += max(-1, min(1, (tp - this.pitch) * 2)); this.gx += (gx - this.gx) * k(26); this.gy += (gy - this.gy) * k(26); E.yaw = this.yaw; E.pitch = this.pitch; E.gx = this.gx; E.gy = this.gy;
    // Mund, Stimmung
    E.mouth = this.talkT > 0 ? max(0, .3 + sin(t * 19 + this.sd) * .4 + sin(t * 12.7) * .32) * min(1, this.talkT * 6) : 0; const m = this.mood; if (m) { m.t -= dt; m.w += ((m.t > 0 ? 1 : 0) - m.w) * k(9); for (let i = 0; i < 5; i++) f[i] += (m.f[i] - f[i]) * m.w; if (m.t < 0 && m.w < .02) this.mood = null; }
    // Kurvenlage, Beschleunigung, Zopf und Umhang
    const h = this.object3d.rotation.y, D = this.dyn; if (dt > 0) { let dh = this.lastH == null ? 0 : h - this.lastH; dh = Math.atan2(sin(dh), cos(dh)) / dt; const av = max(-6, min(6, (v - this.lastV) / dt)); this.lastV = v; const loco = !this.cur || this.cur.d.up ? 1 : 0; this.bank += (max(-.3, min(.3, dh * abs(v) * .022)) * loco - this.bank) * k(7); this.leanX = (this.leanX ?? 0) + (max(-.14, min(.16, -av * .035)) * loco - (this.leanX ?? 0)) * k(8); const bob = this.pose.p[1] - (this.lastP ?? this.pose.p[1]); this.lastP = this.pose.p[1]; const n = min(3, Math.ceil(dt / .02)), q = dt / n; for (let i = 0; i < n; i++) { D.vx += ((min(1.2, abs(v) * .11) - D.x) * 60 - D.vx * 6 + max(-3, min(3, bob / dt)) * -9) * q; D.vz += ((max(-.7, min(.7, dh * .16)) + sin(this.ph * 6.283) * .16 * w - D.z) * 60 - D.vz * 6) * q; D.x += D.vx * q; D.z += D.vz * q; } D.x = max(-.25, min(1.6, D.x)); D.z = max(-.9, min(.9, D.z)); const c = min(1.15, abs(v) * .12) + sin(t * 9) * .03 * min(1, abs(v) * .3); D.cx += (c - D.cx) * k(6); D.cz += (max(-.4, min(.4, dh * .08)) - D.cz) * k(6); } this.lastH = h;
    E.bank = this.bank; E.leanX = this.leanX ?? 0; E.dynX = D.x; E.dynZ = D.z; E.capeX = D.cx; E.capeZ = D.cz;
  }
  /** gleiche Person, neu angezogen (die Edition hat gewechselt, siehe people-winter.js) */
  umziehen() { if (this.gone || !this.ent || this.opt.winter != null) return; const m = makeLook({ ...this.opt, seed: this.seed }), key = JSON.stringify([m.look, m.body]), e = geometry(key, m.look, this.body); if (e === this.ent) return; e.H ??= this.ent.H; this.ent.n--; this.ent = e; e.n++; this.look = m.look; this.style = m.style; this.mesh.geometry = this.geo(this.lod); if (this.ent.H.stoffe) this.mesh.material = this.ent.H.stoffe(material, m.look); }
  dispose() { if (this.gone) return; this.gone = true; this.bubble?.free(); this.bubble = null; for (const s of ['right', 'left', 'both']) this.hold(null, s); this.object3d.removeFromParent(); this.ent.n--; this.skeleton.boneTexture.dispose(); S.all.delete(this); }
}

export default {
  id: 'people', material, OUTFITS, ANIMS: Object.keys(ANIM), SEAT: Object.fromEntries(Object.entries(ANIM).filter(([, a]) => a.seat).map(([k, a]) => [k, a.seat])), SWIM: 1.32, all: new Set(),
  init(ctx) { this.ctx = ctx; S = this; this.mat = material(); this.fwd = new THREE.Vector3(0, 0, -1); this.vh = innerHeight; this.crowds = new Set(); this.bau = []; this.garderobe = []; ctx.bus.on('edition', () => { this.garderobe = [...this.all]; }); },
  /** Person bauen, siehe Kopf der Datei */
  make(o) { const p = new Person(o); this.all.add(p); return p; },
  /** bestellte Fassungen bauen, rund 1 ms je Bild */
  _bauen(ms = 1) { const t = performance.now(); while (this.bau.length) { const j = this.bau[0]; let r = { done: true }; if (j.e.n > 0 && !j.e.g[j.l]) { r = j.it.next(); if (r.done) j.e.g[j.l] = r.value; } if (r.done) { j.e.will = false; this.bau.shift(); } if (performance.now() - t > ms) return; } },
  /** Menge aus n Figuren in wenigen Zeichenaufrufen: { object3d, count, set(i, {x,y,z,heading,anim,seed,scale}), excite(0..1), dispose() } */
  crowd(n, o) { const c = new Crowd(this, n, o); this.crowds.add(c); return c; },
  update(dt) { for (const c of this.crowds) c.update(dt); },
  frame() { this._bauen(); if (this.garderobe.length) { const t = performance.now(); while (this.garderobe.length && performance.now() - t < 3) this.garderobe.pop().umziehen?.(); } this.ctx.camera.getWorldDirection(this.fwd); this.vh = this.ctx.canvas.clientHeight || innerHeight; Bubble.hell = this.ctx.render && this.ctx.quality > 0 ? 2.3 / (this.ctx.renderer.toneMappingExposure || 1) : 1; },
};
export { Person };
