// Boule auf dem Kiesplatz am Luthergarten, neben dem Spielplatz, gegen Opa Herbert (81, ungeschlagen seit 1987) und seinen Dackel Melanchthon.
// Idee: Jede Kugel die Frage „legen oder wegschießen?". Buckel und Wurzel sind sichtbar, Bogen und Rückdrall helfen darüber hinweg. Ist es knapp, kommt das Maßband, und man darf vorher schätzen.
// Rechnung: lib/boule-physik.js in Bahnkoordinaten (Wurfkreis 0,0; -z zur Sau). Alles hängt in einer gedrehten Gruppe. Ablauf als Generator (match).
import { makeKit, underhand, clamp, lerp, damp, ease, bag } from '../lib/wikingerschach-kit.js';
import { makeStage } from '../lib/boule-buehne.js';
import { OPA, SCHLUSS } from '../lib/boule-sprueche.js';
import * as P from '../lib/boule-physik.js';
const A = { x: -150.5, z: 168.2, h: -1.38 }, NB = 3, SWING = 1.85, ZIEL = 7, KUCHEN = 3, HAND = { x: .17, y: .74, z: -.22 }, DU = 0, HE = 1;
const CSS = `.kb-plan{right:26px;top:86px;width:176px;height:176px;opacity:0;transition:opacity .25s;filter:drop-shadow(0 4px 9px #0007)}.kb-plan canvas{width:100%;height:100%;display:block}.kb-plan span{position:absolute;left:50%;top:100%;transform:translate(-50%,-8px);background:var(--gruen,#0f2f2e);border-radius:.2em;padding:.16em .6em;font:800 16px/1.3 var(--schrift-plakat,sans-serif);white-space:nowrap}.kb-plan span:empty{display:none}
.kb-kg{left:50%;bottom:66px;transform:translateX(-50%);display:flex;gap:8px;align-items:center;opacity:0;transition:opacity .2s}.kb-kg i{width:15px;height:15px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#7fb2dd 38%,#2c5f92);box-shadow:0 2px 4px #0008}.kb-kg i.o{background:radial-gradient(circle at 35% 30%,#ffe2c4,#b1683f 40%,#5f2e17)}.kb-kg i.weg{background:#0006;box-shadow:none}.kb-kg s{width:10px}
.kb-dr{left:50%;bottom:20px;margin-left:-324px;width:108px;white-space:nowrap;text-align:center;opacity:0;transition:opacity .2s;font:800 12px/1.2 var(--schrift-plakat,sans-serif);letter-spacing:.03em;text-transform:uppercase;text-shadow:0 1px 3px #000}.kb-dr.r{margin-left:210px}.kb-dr div{height:9px;border-radius:5px;background:#17140fcc;margin-top:5px;overflow:hidden;box-shadow:0 0 0 2px #17140f66}.kb-dr div i{display:block;height:100%;width:50%;background:var(--messing,#d9a441)}.kb-dr kbd{font:inherit;background:var(--papier,#f3ead6);color:#14110f;padding:0 .4em;border-radius:.2em;margin:0 .1em}
.kb-mass{left:50%;top:21%;transform:translateX(-50%);display:flex;gap:30px;font:800 23px/1.1 var(--schrift-plakat,sans-serif);text-align:center;opacity:0;transition:opacity .2s;text-shadow:0 2px 6px #000a}.kb-mass div{min-width:190px;padding:.45em .7em;border-radius:.2em;background:rgb(12 38 37/.88);box-shadow:inset 0 0 0 .07em rgb(243 234 214/.2);transition:background .2s,transform .2s}.kb-mass b{display:block;font-size:44px;font-variant-numeric:tabular-nums}.kb-mass .du b{color:#a9d4fb}.kb-mass .he b{color:#ffc09c}.kb-mass .sieg{background:var(--siegel,#b5392b);transform:scale(1.1)}.kb-mass .wahl{box-shadow:inset 0 0 0 3px var(--messing,#d9a441)}.kb-mass kbd{font:inherit;font-size:16px;background:var(--papier,#f3ead6);color:#14110f;padding:.05em .5em;border-radius:.2em}
@media (max-width:760px){.kb-plan{width:116px;height:116px;right:10px}.kb-dr{display:none}}`;

export default {
  id: 'boule', cat: 'sport', name: { de: 'Boule gegen Opa Herbert' },
  desc: { de: 'Drei Kugeln je Nase, eine kleine Sau. Wer näher liegt, punktet, bis sieben. Opa Herbert ist 81 und seit 1987 ungeschlagen. Sagt er. Der Dackel schweigt dazu.' },
  how: [{ keys: 'Maus / ← →', de: 'Zielen' }, { keys: 'Leertaste / Maus links', de: 'Halten: ausholen. Loslassen: werfen' }, { keys: 'W S', de: 'Bogen: hoch hüpft über Buckel, flach rollt' }, { keys: 'A D', de: 'Rückdrall: weniger oder mehr Bremse' }, { keys: 'Shift', de: 'Halten: schießen statt legen' }],
  place: { x: -152.2, z: 168.5, heading: A.h }, radius: 3, hour: 16.6, weather: 'clear', countdown: false,
  score: { unit: { de: 'Punkte' }, better: 'high', medals: [95, 165, 210] },

  async load(g) {
    const s = g.s, { THREE, ctx } = g, w = g.world, sh = Math.sin(A.h), ch = Math.cos(A.h); Object.assign(s, { t: 0, dt: 0, pts: 0, you: 0, opa: 0, round: 1, mal: 1, loft: .62, back: .55, yaw: 0, balls: [], stats: { d: [], od: [] }, ev: [] });
    // Lage der Bahn: Ebene durchs Gelände, alles Weitere in Bahnkoordinaten
    const wx = (x, z) => A.x + x * ch + z * sh, wz = (x, z) => A.z - x * sh + z * ch; let n = 0, sy = 0, sx = 0, sz = 0, xx = 0, zz = 0; const zm = (P.ZH - P.ZN) / 2; for (let x = -2; x <= 2; x++) for (let z = -7; z <= 7; z++) { const y = w.height(wx(x, zm + z), wz(x, zm + z)); n++; sy += y; sx += x * y; sz += z * y; xx += x * x; zz += z * z; } const bx = sx / xx, bz = sz / zz, y0 = sy / n - bz * zm + .06;
    const root = s.root = new THREE.Group(); root.position.set(A.x, y0, A.z); root.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-bx * ch - bz * sh, 1, bx * sh - bz * ch).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), A.h)); g.add(root); root.updateMatrixWorld(true); s.inv = root.matrixWorld.clone().invert();
    for (let z = .5; z > -14; z -= 2.2) try { const f = ctx.vegetation?.clear?.(wx(0, z), wz(0, z), 2.3); if (typeof f === 'function') g.off.push(f); } catch { /* ohne Bewuchs */ }
    { const T = ctx.terrain, neu = () => { if (T?.halmAlt === false) T.halmAlt = true; }; g.off.push(neu); g.collider({ type: 'box', x: wx(0, zm), z: wz(0, zm), w: 6.4, d: P.ZN + P.ZH + 2.4, rot: A.h, y1: y0 + Math.abs(bz) * 7 + .02, walkable: true, kind: 'spielfeld' }); neu(); }
    s.L = P.makeLane((Math.random() * 1e9 | 0) + 1); const K = s.K = makeKit(g, CSS), S = s.S = makeStage(g, K, s.L, root); await underhand();
    s.jack = P.ball({ r: P.RS, m: .05, live: false, jack: true, m3: S.jack }); s.pool = Array.from({ length: NB * 2 }, (_, i) => P.ball({ live: false, who: i < NB ? DU : HE, m3: S.ball(i < NB ? DU : HE) }));
    s.fig = g.person({ seed: 1987, outfit: 'opa', age: 81, height: 1.7, hat: 'schieber', beard: 'schnauz', glasses: true }); root.add(s.fig.object3d); s.opaP = { name: 'Opa Herbert', obj: s.fig.object3d, h: 1.86, fig: s.fig, seed: 1987, rand: 222 }; s.sw = { a: 0 }; s.hold = S.ball(HE); s.hold.visible = true; this.park(g); s.fig.update?.(.01);
    s.say = {}; for (const [k, l] of Object.entries(OPA)) s.say[k] = bag(Math.random, l);
    s.held = S.ball(DU); s.heldSau = new THREE.Mesh(S.jack.geometry, S.jack.material); S.fist.add(s.held, s.heldSau); s.held.visible = s.heldSau.visible = false; s.held.castShadow = s.heldSau.castShadow = false; s.heldSau.position.y = P.RS - P.R;
    s.kg = K.mk('kb-kg'); s.dr = [K.mk('kb-dr', '<kbd>W</kbd><kbd>S</kbd> Bogen<div><i></i></div>'), K.mk('kb-dr r', '<kbd>A</kbd><kbd>D</kbd> Rückdrall<div><i></i></div>')]; s.mass = K.mk('kb-mass', '<div class="du">Deine<b>?</b></div><div class="he">Opas<b>?</b></div>');
    s.sound = g.loop('rollen', { vol: 0 }); s.sound?.setVolume?.(0); ctx.player.setVisible?.(false); g.tick((dt) => this.tick(g, dt)); this.see(g, [2.4, 1.7, 2.4], [-.4, .6, -5], { fov: 42, cut: true }); K.useCam(); this.hudAll(g);
  },
  start(g) { g.ctx.audio.music('day'); g.s.co = this.match(g); g.s.co.next(); },
  stop(g) { g.ctx.audio.music(null); g.ctx.time.scale = 1; g.ctx.player.setVisible?.(true); },
  update(g, dt) { const s = g.s; s.dt = dt; s.t += dt; s.co?.next(dt); if (s.sim) this.sim(g, dt); },

  // ---------- Hilfen ----------
  /** Bahnpunkt in die Welt */
  w(g, x, y, z) { return new g.THREE.Vector3(x, y, z).applyMatrix4(g.s.root.matrixWorld); },
  wb(g, b, up = 0) { return this.w(g, b.x, b.y + up, b.z); },
  see(g, p, l, o) { g.s.K.view(this.w(g, ...p), this.w(g, ...l), o); },
  opa(g, k, chance = 1) { const s = g.s; if (Math.random() > chance) return; s.K.say(s.opaP, s.say[k]()); if (!s.werfend && !s.hockt) s.fig.play?.(k === 'opaSchlecht' ? 'shrug' : 'talk', { once: true }); },
  hudAll(g) { const s = g.s; g.hud('du', { de: 'Du' }, s.you); g.hud('opa', { de: 'Opa' }, s.opa); g.hud('points', { de: 'Punkte' }, s.pts); g.points = s.pts; },
  pt(g, n, pos, txt, big) { const s = g.s; s.pts += n; s.K.pop(txt ?? '+' + n, pos, { size: big ? 44 : 32, color: big ? '#fff0a8' : '#ffe08a' }); this.hudAll(g); },
  icons(g) { const s = g.s, k = s.kg; k.style.opacity = s.left ? 1 : 0; if (!s.left) return; const r = (n, c) => Array.from({ length: NB }, (_, i) => `<i class="${c}${i >= n ? ' weg' : ''}"></i>`).join(''); k.innerHTML = r(s.left[DU], '') + '<s></s>' + r(s.left[HE], 'o '); },
  /** Opa neben die Bahn stellen */
  park(g) { const s = g.s, o = s.fig.object3d; s.hockt = false; o.position.set(-P.W - .5, -.02, -3.1); o.rotation.y = -2.2; s.fig.play?.('idle'); s.fig.hold?.(s.hold, 'left'); s.hold.position?.set(0, -.02, -.03); s.hold.visible = true; },
  best(g, who) { const s = g.s; let b = null, m = 1e9; for (const k of s.balls) if (k.who === who && k.live && !k.out) { const d = P.gap(k, s.jack); if (d < m) { m = d; b = k; } } return b; },
  gapOf(g, who) { const b = this.best(g, who); return b ? P.gap(b, g.s.jack) : 99; },
  /** Zu knapp fürs Auge? Dann verraten weder Zahl noch Lageplan etwas, das Maßband entscheidet. Nach dem Messen ist es bekannt, bis sich etwas bewegt */
  knapp(g) { const s = g.s, a = this.best(g, DU), b = this.best(g, HE); if (!a || !b) return false; const j = s.jack, da = P.gap(a, j), db = P.gap(b, j); return Math.max(da, db) < 1.6 && Math.abs(da - db) < (s.gemessen ? .1 : .2) && s.bekannt !== this.lage(g, a, b); },
  lage: (g, a, b) => [a, b, g.s.jack].map((o) => o.x.toFixed(2) + o.z.toFixed(2)).join(),
  cm: (d) => d >= 1 ? d.toFixed(2).replace('.', ',') + ' m' : Math.round(d * 100) + ' cm',
  *wait(g, sec, skip) { let t = 0; while (t < sec) { const dt = yield; t += dt; if (skip && t > .3 && this.any(g)) break; } },
  any(g) { const i = g.input; return i.pressed('jump') || i.pressed('fire') || i.pressed('use'); },
  /** Tabelle Kraft -> Weite, gemerkt je Haltung */
  tab(g, loft, back, sau) { const s = g.s, k = `${Math.round(loft * 40)}|${Math.round(back * 12)}|${sau ? 1 : 0}`; s.tabs ??= new Map(); if (!s.tabs.has(k)) { if (s.tabs.size > 60) s.tabs.clear(); s.tabs.set(k, sau ? P.table(loft, back, HAND.y, P.RS, .05) : P.table(loft, back, HAND.y)); } return s.tabs.get(k); },

  // ---------- Physik im Bild ----------
  sim(g, dt) {
    const s = g.s, B = [s.jack, ...s.balls], ev = s.ev, n = Math.max(1, Math.ceil(dt * 240)); for (let i = 0; i < n; i++) P.step(s.L, B, dt / n, ev); const K = s.K;
    for (const e of ev) { const p = this.wb(g, e.a); if (e.t === 'boden') { if (e.v > .8) { g.sound(e.a.jack ? 'tock' : 'thud', { pos: p, vol: clamp(e.v * .13, .1, .8), rate: e.a.jack ? 1.4 : 1.25 }); g.sound('stone', { pos: p, vol: clamp(e.v * .06, .05, .35), rate: 1.3 }); K.dust(p, { n: 3 + e.v * 2.2 | 0, color: '#d8c8a4', v: .35 + e.v * .12, up: .5, life: .8, a: .5 }); K.chips(p, { n: 2 + e.v * 1.6 | 0, colors: ['#d9ceb4', '#a2916f', '#8a7c68'], v: .7 + e.v * .2, up: 1 + e.v * .25, size: .55, life: .5 }); if (!e.a.jack) K.shake(clamp(e.v * .05, 0, .28)); } }
      else if (e.t === 'klack') { const j = e.a.jack || e.b.jack, v = e.v; if (v > .12) { g.sound(j ? 'tock' : 'clank', { pos: p, vol: clamp(.2 + v * .2, 0, 1), rate: j ? 1.1 : 1.05 + Math.random() * .15 }); if (!j) g.sound('metal', { pos: p, vol: clamp(v * .1, 0, .5), rate: 1.5 }); } if (v > 1.3 && !j) { K.slow(.22, .5); K.shake(.45); K.chips(p, { n: 9, colors: ['#fff3c4', '#ffd98a'], v: 1.8, up: 1.6, size: .4, life: .35 }); s.S.dogNod = .8; s.S.wag = 1; } s.hit ??= []; if (v > .1) s.hit.push(e); }
      else { g.sound('wood', { pos: p, vol: clamp(.2 + e.v * .2, 0, 1), rate: .7 }); K.dust(p, { n: 4, v: .4 }); s.rand = true; } } ev.length = 0;
    // Rollen
    let r = 0; for (const b of B) { if (!b.live) continue; const v = Math.hypot(b.vx, b.vz); if (!b.rest && b.y < s.L.h(b.x, b.z) + b.r + .02) r = Math.max(r, v); const q = Math.hypot(b.wx, b.wy, b.wz); if (q > .01) { s.ax ??= new g.THREE.Vector3(); s.qq ??= new g.THREE.Quaternion(); b.m3.quaternion.premultiply(s.qq.setFromAxisAngle(s.ax.set(b.wx / q, b.wy / q, b.wz / q), q * dt)); } } s.sound?.setVolume?.(clamp(r * .16, 0, .45)); s.sound?.setRate?.(clamp(.6 + r * .16, .6, 1.4));
  },
  tick(g, dt) {
    const s = g.s, { K, S } = s, live = s.fly ?? null; for (const b of [s.jack, ...s.pool]) { b.m3.visible = b.live; if (b.live) b.m3.position.set(b.x, b.y, b.z); } const j = s.jack; S.jackRing.visible = j.live && !s.nah; if (j.live) S.jackRing.position.set(j.x, s.L.h(j.x, j.z) + .012, j.z);
    const look = live ?? (j.live ? j : null); S.update(s.t, dt, look ?? { x: 0, z: 0 }); if (look && s.fig.lookAt) { s.lk ??= new g.THREE.Vector3(); s.fig.lookAt(s.lk.set(look.x, look.y, look.z).applyMatrix4(s.root.matrixWorld)); } s.fig.update?.(dt);
    if (j.live && s.zeigPlan) { const a = this.best(g, DU), b = this.best(g, HE), da = a ? P.gap(a, j) : 99, db = b ? P.gap(b, j) : 99, eng = !s.sim && this.knapp(g); for (const k of s.balls) k.best = !eng && k === (da < db ? a : b); S.plan(j, s.balls, s.ghost); S.planText(s.sim || da === 99 && db === 99 ? '' : eng ? 'Zu knapp fürs Auge' : da < db ? `Du liegst vorn: ${this.cm(da)}` : `Opa liegt vorn: ${this.cm(db)}`); } else S.plan(null); K.frame(dt);
  },
  /** laufen lassen, bis alles ruht; Kamera folgt der Kugel und bleibt über der Sau */
  *flight(g, b, he) {
    const s = g.s, j = s.jack; s.sim = true; s.fly = b; s.hit = []; s.rand = false; let t = 0, still = 0, zuruf = false, x = b.x, z = b.z;
    while (t < 11) {
      const dt = yield; t += dt; const all = [j, ...s.balls].every((k) => !k.live || k.rest || k.out && k.y < .1); still = all ? still + dt : 0; if (still > .12) break; x = damp(x, b.x, 9, dt); z = damp(z, b.z, 9, dt);
      const near = j.live && !b.jack && b.z < j.z + 2.4; if (b.jack || !near) { if (t > .16) this.see(g, [x * .6 + .35, 1.02 + clamp(b.y - .5, 0, 1.4) * .4, Math.max(z + 2.7, (j.live && !b.jack ? j.z : -99) + 2.1)], [x, .22 + b.y * .4, z - .7], { fov: 40, k: 4.6 }); }
      else this.see(g, [lerp(j.x, b.x, .35) + .5, 1.5, j.z + 2.15], [lerp(j.x, b.x, .4), .05, lerp(j.z, clamp(b.z, j.z - 1.2, j.z + 1.5), .3) - .05], { fov: 36, k: 3.6 });
      const v = Math.hypot(b.vx, b.vz), d = j.live && !b.jack ? P.gap(b, j) : 9; if (!zuruf && d < .5 && v < .9 && v > .1 && b.hits) { zuruf = true; g.sound('ooh', { vol: .3 }); s.K.slow(.55, .45); }
    }
    s.sim = false; s.fly = null; s.sound?.setVolume?.(0); for (const k of s.balls) if (k.out) k.live = false; if (j.out) j.live = false; void he;
  },

  // ---------- Ablauf ----------
  *match(g) {
    const s = g.s, K = s.K; if (g.ctx.save.get('best', {})[this.id] == null) yield* this.intro(g); else { this.opa(g, 'anfang'); K.big('Bis sieben', 'Du wirfst die Sau', 1.6); yield* this.wait(g, .6); }
    let first = DU; for (; ; s.round++) { if (s.round === KUCHEN) { s.mal = 2; g.ctx.audio.music('tense'); g.sound('churchbell', { vol: .5 }); this.see(g, [-.7, 1.35, -5.3], [-P.W - .5, 1.3, -3.1], { fov: 34, cut: true }); this.opa(g, 'kuchen'); s.S.wag = 2; yield* this.wait(g, 2.8, true); K.hush(); K.big('Ab jetzt zählt alles doppelt', 'Um fünf gibt es Kuchen', 1.9, '#ffe08a'); yield* this.wait(g, .4); } const p = yield* this.end(g, first); if (p.n) { first = p.who; yield* this.points(g, p); if (s.you >= ZIEL || s.opa >= ZIEL) break; } else { this.opa(g, 'null'); K.big('Nullrunde', 'Die Sau ist weg', 1.6); yield* this.wait(g, 1.7); } for (const b of s.pool) { b.live = false; b.m3.visible = false; } s.balls = []; s.jack.live = false; }
    yield* this.ending(g);
  },
  *intro(g) {
    const s = g.s, K = s.K, j = s.jack; Object.assign(j, { x: .2, z: -7, live: true, rest: true, out: false }); j.y = s.L.h(j.x, j.z) + j.r; const demo = [[DU, .28, -.18], [HE, -.42, .3], [HE, .15, .75]].map(([w, x, z], i) => { const b = s.pool[w * NB + (i === 2 ? 1 : 0)]; Object.assign(b, { x: j.x + x, z: j.z + z, live: true, rest: true, out: false }); b.y = s.L.h(b.x, b.z) + b.r; return b; }); s.balls = demo; K.bars(true); let skip = false;
    const shot = function* (self, a, b, l, fov, sec, big, sub) { self.see(g, a, l, { fov, cut: true }); K.big(big, sub, sec); g.sound('pop', { vol: .5 }); let t = 0; while (t < sec && !skip) { t += yield; const k = t / sec; self.see(g, [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)], l, { fov, k: 30 }); if (t > .3 && self.any(g)) skip = true; } };
    yield* shot(this, [-.9, .5, -5.3], [.5, .42, -5.5], [.2, .04, -7], 36, 3, 'Die kleine Orange ist die Sau', 'Blau bist du. Braun ist Opa. Wer näher liegt, punktet.'); if (!skip) yield* shot(this, [1.5, .35, -2.2], [1.3, .5, -4.2], [-.3, 0, -6], 40, 3, 'Der Boden hat Buckel', 'Hoher Bogen fliegt drüber, flache Kugeln rollen rein.'); if (!skip) { this.opa(g, 'anfang'); yield* shot(this, [-.7, 1.35, -5.3], [-1, 1.4, -5], [-P.W - .5, 1.3, -3.1], 34, 3.4, '', ''); }
    for (const b of demo) b.live = false; j.live = false; s.balls = []; K.bars(false); K.big('Bis sieben!', 'Du wirfst zuerst die Sau', 1.6);
  },
  /** eine Aufnahme: Sau, dann Kugeln, dann zählen */
  *end(g, first) {
    const s = g.s, K = s.K, j = s.jack; s.left = null; this.icons(g); s.nah = false; if (s.round > 1) this.opa(g, s.you === ZIEL - 1 && Math.random() < .6 ? 'ballDu' : s.opa === ZIEL - 1 && Math.random() < .6 ? 'ballOpa' : 'geschichte', .7);
    yield* first === DU ? this.yourThrow(g, true) : this.opaSau(g); s.left = [NB, NB]; s.zeigPlan = true; this.icons(g); let turn = first, seen = false;
    while (s.left[DU] + s.left[HE] > 0) {
      if (!s.left[turn]) turn = 1 - turn; if (turn === DU) yield* this.yourThrow(g, false); else yield* this.opaThrow(g); this.icons(g); if (!j.live) { s.zeigPlan = false; return { n: 0 }; }
      const a = this.gapOf(g, DU), b = this.gapOf(g, HE); // Wer weiter weg liegt, wirft; ist es knapp, wird gemessen
      if (!seen && Math.abs(a - b) < .035 && this.knapp(g) && s.left[DU] + s.left[HE] > 0) { seen = true; yield* this.measure(g); } turn = a < b ? HE : DU; if (a === 99 && b === 99) turn = 1 - turn;
    }
    const a = this.gapOf(g, DU), b = this.gapOf(g, HE); s.zeigPlan = false; if (a === 99 && b === 99) return { n: 0 }; if (this.knapp(g)) yield* this.measure(g); const who = a < b ? DU : HE, lim = Math.min(99, Math.max(a, b)); return { who, n: s.balls.filter((k) => k.who === who && k.live && P.gap(k, j) < lim).length, d: Math.min(a, b) };
  },
  *points(g, p) {
    const s = g.s, K = s.K, j = s.jack, me = p.who === DU; s.left = null; this.icons(g); this.see(g, [j.x + .1, 1.75, j.z + 1.5], [j.x, 0, j.z - .02], { fov: 36, k: 3.4 }); const l = s.balls.filter((k) => k.who === p.who && k.live).sort((a, b) => P.gap(a, j) - P.gap(b, j)).slice(0, p.n); let i = 0;
    for (const b of l) { i++; if (me) { s.you = Math.min(ZIEL, s.you + s.mal); this.pt(g, 10 * s.mal, this.wb(g, b, .12), '+' + s.mal, true); } else { s.opa = Math.min(ZIEL, s.opa + s.mal); K.pop(`+${s.mal} Opa`, this.wb(g, b, .12), { color: '#ffb48c', size: 36 }); this.hudAll(g); } K.dust(this.wb(g, b), { n: 6, color: me ? '#bfe0ff' : '#ffc4a8', v: .5 }); g.sound(me ? 'chime' : 'tock', { vol: .7, rate: 1 + i * .12 }); s.S.wag = me ? .5 : 1; yield* this.wait(g, .42); }
    this.opa(g, me ? p.n > 1 ? 'punkteDu' : 'punktDu' : p.n > 1 ? 'punkteOpa' : 'punktOpa'); s.fig.play?.(me ? 'clap' : 'cheer', { once: true }); this.see(g, [1.3, 1.3, -P.ZN + 2.3], [2.2, 1.06, -P.ZN - .95], { fov: 38, k: 3.6 }); yield* this.wait(g, .5); s.S.board(s.you, s.opa); g.sound('scrape', { vol: .35, rate: 1.5 }); g.sound('wood', { vol: .4 }); yield* this.wait(g, 1.5, true);
    if (Math.max(s.you, s.opa) >= ZIEL - s.mal) g.ctx.audio.music('tense');
  },

  // ----- Du -----
  *yourThrow(g, sau) {
    const s = g.s, { K, S } = s, I = g.input, { THREE, ctx } = g, j = s.jack, arm = S.arm; let p = 0, psi = 0, hold = 0, on = false, age = 0, idle = 0, mx = I.mouse.x, mode = s.mode ?? 'taste', nag = false; s.nah = false; s.werfend = false; if (s.fig.object3d.position.x > -P.W) this.park(g);
    s.held.visible = !sau; s.heldSau.visible = sau; arm.visible = true; arm.position.set(.43, -.6, -.2); const dj = sau ? 7 : P.dist(j, HAND), opp = () => this.best(g, HE), ro = new THREE.Vector3(), rd = new THREE.Vector3(); if (mode === 'taste') s.yaw = sau ? 0 : Math.atan2(j.x - HAND.x, HAND.z - j.z) + (Math.random() - .5) * .1;
    let key = '', loft = s.loft, back = s.back, shot = false, T = this.tab(g, loft, back, sau), D0 = dj * .32, D1 = dj + 2.6, marks = [], zone = null; K.gauge.show(true); for (const e of s.dr) e.style.opacity = sau ? 0 : 1; K.hint(sau ? '<kbd>Leertaste</kbd> halten, im grünen Bereich loslassen' : s.stats.d.length < 2 ? '<kbd>Leertaste</kbd> halten, beim orangen Punkt loslassen' : s.stats.d.length < 4 && opp() ? '<kbd>Shift</kbd> halten: Opas Kugel wegschießen' : '');
    for (;;) {
      const dt = yield; age += dt; idle += dt; if (!sau) { const a = I.axis('y'), keys = (I.keys?.has('ArrowRight') ? 1 : 0) - (I.keys?.has('ArrowLeft') ? 1 : 0), b = clamp(I.axis('x') - keys, -1, 1); s.loft = clamp(s.loft + a * .7 * dt, .16, 1.12); s.back = clamp(s.back + b * .85 * dt, 0, 1); if (a || b) idle = 0; }
      const arrows = (I.keys?.has('ArrowRight') ? 1 : 0) - (I.keys?.has('ArrowLeft') ? 1 : 0); if (Math.abs(I.mouse.x - mx) > 1) { mode = 'maus'; mx = I.mouse.x; idle = 0; } if (arrows || I.lastDevice === 'gamepad' && Math.abs(I.look.x) > .5) { mode = 'taste'; idle = 0; } s.mode = mode;
      if (mode === 'taste') s.yaw += arrows * .2 * dt + (I.lastDevice === 'gamepad' ? I.look.x * .0009 : 0); else if (!s.bot) { ro.copy(ctx.camera.position).applyMatrix4(s.inv); rd.set(I.mouse.x / innerWidth * 2 - 1, -(I.mouse.y / innerHeight) * 2 + 1, .5).unproject(ctx.camera).applyMatrix4(s.inv).sub(ro).normalize(); const L = Math.min(rd.y < -.02 ? ro.y / -rd.y : 99, 13), X = ro.x + rd.x * L, Z = ro.z + rd.z * L; if (Z < -1) s.yaw = Math.atan2(X - HAND.x, HAND.z - Z); }
      s.yaw = clamp(s.yaw, -.32, .32); const eng = Math.max(s.you, s.opa) >= ZIEL - 1; psi = s.yaw + (s.bot ? 0 : 1) * (eng ? .0052 : .0036) * (1 + hold * .35) * (Math.sin(s.t * 1.7) + .6 * Math.sin(s.t * 2.9 + 1));
      // Haltung: legen oder schießen
      const o = opp(); shot = !sau && I.down('sprint') && !!o; loft = sau ? .55 : shot ? .3 : s.loft; back = sau ? .3 : shot ? .35 : s.back; T = this.tab(g, loft, back, sau); const k = `${shot}|${sau}|${o ? o.x.toFixed(2) + o.z.toFixed(2) : ''}`; if (k !== key) { key = k; const od = o ? P.dist(o, HAND) : 0; if (shot) { D0 = od * .35; D1 = od + 2.2; } else { D0 = dj * .32; D1 = dj + 2.6; } const q = (d) => (d - D0) / (D1 - D0); marks = sau ? [] : shot ? [{ p: q(od - .06), icon: 'ziel', color: '#ff8a5c', on: true }] : [{ p: q(dj), icon: 'sau', color: '#ff9a44', on: true }]; zone = sau ? [q(5.2), q(8.6)] : shot ? [q(od - .24), q(od + .06)] : [q(dj - .3), q(dj + .3)]; }
      if (!on && age > .15 && (I.pressed('jump') || I.pressed('fire'))) { on = true; hold = 0; g.sound('whoosh', { vol: .18, rate: .55 }); }
      if (on) { idle = 0; hold += dt; p = .5 - .5 * Math.cos(Math.PI * hold / SWING); if (!I.down('jump') && !I.down('fire')) { if (hold < .1) { on = false; p = 0; } else break; } }
      if (idle > 9 && !nag) { nag = true; this.opa(g, 'warten'); }
      const ref = sau ? 7 : shot ? P.dist(o, HAND) - .06 : dj, D = on ? lerp(D0, D1, p) : ref, v = P.speed(T, D, shot ? 1 : 2), carry = this.carry(T, v); this.preview(g, psi, loft, v, carry, on); s.ghost = sau ? null : { x: HAND.x + Math.sin(psi) * D, z: HAND.z - Math.cos(psi) * D }; K.gauge.set({ p, marks, zone }); if (!sau) { s.dr[0].querySelector('i').style.width = clamp((loft - .16) / .96, .04, 1) * 100 + '%'; s.dr[1].querySelector('i').style.width = clamp(back, .04, 1) * 100 + '%'; }
      const b = on ? p * 1.35 : Math.sin(s.t * 1.5) * .04; arm.rotation.set(damp(arm.rotation.x, 1.26 - b * 1.2, 16, dt), 0, -.3); arm.position.y = damp(arm.position.y, -.02 - b * .05, 9, dt); arm.position.x = .465; arm.position.z = -.27 + b * .06; const cy = psi * .5, tz = sau ? 7 : dj; this.see(g, [.02, 1.52, .95], [Math.sin(cy) * tz * .8, .12, .95 - tz * .86], { fov: shot ? 27 : 31, k: age < .8 ? 5 : 9 });
    }
    // los
    const D = lerp(D0, D1, p), v = P.speed(T, D, shot ? 1 : 2); K.gauge.show(false); K.hint(''); S.land.visible = S.dots.visible = false; s.held.visible = s.heldSau.visible = false; s.ghost = null; for (const e of s.dr) e.style.opacity = 0; g.sound('whoosh', { vol: .45, rate: .8 + v * .04 });
    let t0 = 0; s.armOut = g.tick((dt) => { t0 += dt; arm.rotation.x = damp(arm.rotation.x, 2.2, 14, dt); if (t0 > .55) { arm.visible = false; s.armOut?.(); s.armOut = null; } });
    const b = sau ? j : s.pool.find((q) => q.who === DU && !s.balls.includes(q)); P.launch(b, { ...HAND, psi, loft, v, back }); b.m3.visible = true; if (sau) { yield* this.flight(g, b); yield* this.sauCheck(g); return; }
    const before = this.snap(g); s.balls.push(b); s.left[DU]--; yield* this.flight(g, b); yield* this.judge(g, b, before, DU);
  },
  carry(T, v) { for (let i = 1; i < T.length; i++) if (T[i][0] >= v) { const a = T[i - 1], b = T[i]; return a[1] + (b[1] - a[1]) * Math.max(0, (v - a[0]) / (b[0] - a[0])); } return T[T.length - 1][1]; },
  preview(g, psi, loft, v, carry, on) { const s = g.s, { S } = s, M = this._mx ??= new g.THREE.Matrix4(), c = v * Math.cos(loft), u = v * Math.sin(loft), T = carry / c; S.dots.visible = true; for (let i = 0; i < 26; i++) { const t = T * (.12 + i / 26 * .86), d = c * t, r = (on ? 1 : .75) * Math.min(1, .4 + i * .1); M.makeScale(r, r, r).setPosition(HAND.x + Math.sin(psi) * d, HAND.y + u * t - P.G / 2 * t * t, HAND.z - Math.cos(psi) * d); S.dots.setMatrixAt(i, M); } S.dots.instanceMatrix.needsUpdate = true; const x = HAND.x + Math.sin(psi) * carry, z = HAND.z - Math.cos(psi) * carry; S.land.visible = true; S.land.position.set(x, s.L.h(clamp(x, -1.9, 1.9), clamp(z, -12.9, 1)) + .015, z); S.land.scale.setScalar(on ? 1.15 : 1); },
  *sauCheck(g) { const s = g.s, j = s.jack, d = P.dist(j, HAND); if (!j.live || d < 5 || d > 9 || Math.abs(j.x) > P.W - .3) { this.opa(g, 'sauAus'); Object.assign(j, { x: (Math.random() - .5) * 1.6, z: -5.6 - Math.random() * 2.4, live: true, rest: true, out: false }); j.y = s.L.h(j.x, j.z) + j.r; s.K.pop('Plopp', this.wb(g, j, .1), { size: 26 }); g.sound('pop'); } else this.opa(g, 'sau', .8); this.see(g, [j.x + .5, 1.2, j.z + 2.2], [j.x, 0, j.z], { fov: 38, k: 4 }); yield* this.wait(g, .8, true); },
  snap(g) { const s = g.s, j = s.jack; return { jx: j.x, jz: j.z, du: this.gapOf(g, DU), he: this.gapOf(g, HE), pos: s.balls.map((b) => [b, b.x, b.z, P.gap(b, j)]) }; },
  /** Wurf beurteilen: Abstand zeigen, Bonus, Spruch */
  *judge(g, b, q, who) {
    const s = g.s, { K, S } = s, j = s.jack, me = who === DU, d = b.live && j.live ? P.gap(b, j) : 99; s.stats[me ? 'd' : 'od'].push(d); if (!j.live) return; const w = b.live ? clamp(P.dist(b, j), 0, 3) : 0, bx = b.live ? b.x : j.x, bz = b.live ? clamp(b.z, j.z - 3, j.z + 3) : j.z; const q0 = clamp(w / .8, 0, 1); this.see(g, [lerp(j.x, bx, .4) + .28, lerp(.68, 1.45, q0) + w * .5, Math.max(j.z, lerp(j.z, bz, .6)) + lerp(1.15, 1.85, q0) + w * .55], [lerp(j.x, bx, .45), .02, lerp(j.z, bz, .45)], { fov: 36, k: 3.6 });
    const moved = q.pos.filter(([o, x, z]) => !o.live || Math.hypot(o.x - x, o.z - z) > .12), foe = moved.filter(([o]) => o.who !== who), away = foe.filter(([o, , , g0]) => (!o.live || P.gap(o, j) > g0 + .25) && g0 < 1.3), jm = Math.hypot(j.x - q.jx, j.z - q.jz), da = this.gapOf(g, DU), db = this.gapOf(g, HE), turned = me ? q.du >= q.he && da < db : q.he >= q.du && db < da;
    const eng = this.knapp(g) && b === this.best(g, who); if (b.live) { this.link(g, b, d); K.pop(eng ? 'Knapp!' : this.cm(d), this.wb(g, b, .16), { color: me ? '#cfe8ff' : '#ffd0b4', size: d < .15 ? 44 : 32, rise: 60, ms: 1300 }); } if (d < .3) g.sound(me ? 'chime' : 'tock', { vol: .6 });
    if (me) { let k = d === 99 ? 'aus' : d < .1 ? 'press' : d < .38 ? 'gut' : d < .95 ? 'mittel' : s.rand ? 'balken' : b.z < j.z ? 'weit' : 'kurz'; if (d < .1) { this.pt(g, 5, this.wb(g, b, .3), 'Press! +5', true); S.wag = 1; g.sound('ooh', { vol: .5 }); } if (away.length) { k = 'weggeschossen'; if (d < .35) { k = 'carreau'; this.pt(g, 10, this.wb(g, b, .3), 'Carreau! +10', true); g.sound('bark', { pos: this.w(g, ...S.dog.position.toArray()), vol: .8 }); } else this.pt(g, 5, this.wb(g, b.live ? b : j, .3), 'Weggeschossen! +5', true); } else if (jm > .3) k = 'sauVerschoben'; else if (foe.some(([o, , , g0]) => o.live && P.gap(o, j) < g0 - .15)) k = 'selbst'; else if (k === 'mittel' && Math.random() < .2) k = 'wurzel'; this.opa(g, k, ['mittel', 'gut'].includes(k) ? .75 : 1); }
    else { const k = s.schuss ? away.length ? 'opaTrifft' : 'opaVerfehlt' : jm > .3 ? 'sauVerschoben' : d < .4 ? 'opaGut' : d < .9 ? 'opaMittel' : 'opaSchlecht'; this.opa(g, k, k === 'opaMittel' ? .6 : .9); if (k === 'opaGut' || k === 'opaTrifft') S.wag = .9; }
    if (turned && da + db < 90 && !eng) { yield* this.wait(g, .3); K.big(me ? 'Du liegst vorn' : 'Opa liegt vorn', '', 1, me ? '#cfe8ff' : '#ffd0b4'); } yield* this.wait(g, me ? .95 : 1.05, true); S.link.visible = false;
  },
  link(g, b, d) { const { S, jack: j, L } = g.s, x = j.x, z = j.z; S.link.visible = d < 3; S.link.position.set(x, Math.max(L.h(x, z), L.h(b.x, b.z)) + .03, z); S.link.rotation.y = Math.atan2(-(b.z - z), b.x - x); S.link.scale.x = P.dist(b, j); S.link.material.color.set(b.who ? '#ffb48c' : '#a9d4fb'); },

  // ----- Opa -----
  *opaSau(g) { const s = g.s, j = s.jack; yield* this.windup(g, true); P.launch(j, { ...HAND, psi: (Math.random() - .5) * .22, loft: .6, v: P.speed(this.tab(g, .6, .3, true), 5.8 + Math.random() * 2.3), back: .3 }); j.m3.visible = true; yield* this.flight(g, j); if (!j.live || P.dist(j, HAND) < 5 || P.dist(j, HAND) > 9 || Math.abs(j.x) > P.W - .3) { Object.assign(j, { x: (Math.random() - .5) * 1.6, z: -6 - Math.random() * 2, live: true, rest: true, out: false }); j.y = s.L.h(j.x, j.z) + j.r; } this.opa(g, 'sau', .5); this.park(g); yield* this.wait(g, .5, true); },
  /** Opa tritt in den Kreis und holt aus */
  *windup(g, sau, job) {
    const s = g.s, o = s.fig.object3d; s.werfend = true; o.position.set(0, s.L.h(0, 0), .1); o.rotation.y = 0; s.sw.a = 0; s.fig.hold?.(null, 'left'); s.fig.hold?.(s.hold, 'right'); s.hold.visible = !sau; s.fig.play?.('unterhand', { sw: s.sw, tief: .17 }); this.see(g, [1.15, 1.3, -2.5], [-.05, .92, 0], { fov: 36, cut: true }); let t = 0; const T = 1.35; while (t < T) { const dt = yield; t += dt; job?.next(); const k = t / T; s.sw.a = k < .35 ? Math.sin(k / .35 * Math.PI) * .35 : k < .68 ? -.8 * ease((k - .35) / .33) : lerp(-.8, 1.15, ease((k - .68) / .32)); }
    while (job && !job.next().done) yield; s.hold.visible = false; g.sound('whoosh', { vol: .4, rate: .85 });
  },
  *opaThrow(g) {
    const s = g.s, plan = {}, job = this.think(g, plan), n = () => Math.random() + Math.random() + Math.random() + Math.random() - 2; yield; job.next(); if (s.schuss) this.opa(g, 'opaZielt', .55); yield* this.windup(g, false, job);
    const lead = s.opa - s.you, f = clamp(1 + lead * .09, .7, 1.5) * 2.4, c = plan.c, T = this.tab(g, c.loft, c.back), v = P.speed(T, c.D + n() * (c.k === 1 ? .15 : .23) * f, c.k), b = s.pool.find((q) => q.who === HE && !s.balls.includes(q)), before = this.snap(g); P.launch(b, { ...HAND, psi: c.psi + n() * (c.k === 1 ? .011 : .0125) * f, loft: c.loft, v, back: c.back }); b.m3.visible = true; s.balls.push(b); s.left[HE]--;
    let t = 0; const off = g.tick((dt) => { t += dt; s.sw.a = damp(s.sw.a, .1, 3, dt); if (t > 1.3) { off(); if (s.werfend) { s.werfend = false; this.park(g); } } }); yield* this.flight(g, b, true); off(); if (s.werfend) { s.werfend = false; this.park(g); } yield* this.judge(g, b, before, HE); s.schuss = false;
  },
  /** Opa rechnet: legen oder schießen, und wie. Zwei Proben je Bild. */
  *think(g, plan) {
    const s = g.s, j = s.jack, R = (a, b) => a + Math.random() * (b - a), du = this.best(g, DU), a = this.gapOf(g, DU), b = this.gapOf(g, HE); s.schuss = !!du && a < b && a < .5 && s.left[HE] > 0 && Math.random() < (a < .2 ? .75 : .45) * (s.left[HE] > 1 || a < .15 ? 1 : .55); let top = -1e9; const N = s.schuss ? 8 : 18, ang = (o) => Math.atan2(o.x - HAND.x, HAND.z - o.z);
    for (let i = 0; i < N; i++) {
      const c = s.schuss ? { k: 1, loft: R(.26, .36), back: R(.2, .5), D: P.dist(du, HAND) - R(0, .14), psi: ang(du) + R(-.006, .006) } : { k: 2, loft: [.36, .62, .85, 1.02][i & 3], back: [.35, .7, .9][i % 3], D: P.dist(j, HAND) + R(-.35, .22), psi: ang(j) + R(-.045, .045) }, B = [j, ...s.balls].map((o) => ({ ...o })), k = P.launch(P.ball({ who: HE }), { ...HAND, psi: c.psi, loft: c.loft, v: P.speed(this.tab(g, c.loft, c.back), c.D, c.k), back: c.back }); B.push(k); P.run(s.L, B, 1 / 110, 7);
      let me = 99, he = 99; for (const o of B.slice(1)) if (!o.out && (o.live || o === k)) { const d = P.gap(o, B[0]); if (o.who === DU) me = Math.min(me, d); else he = Math.min(he, d); } let v = -.6 * Math.min(he, 2); for (const o of B.slice(1)) if (!o.out) { const d = P.gap(o, B[0]); if (o.who === HE && d < me) v += 1; else if (o.who === DU && d < he) v -= 1; } if (B[0].out) v = -4; if (v > top) { top = v; plan.c = c; } if (i % 2) yield;
    }
  },

  // ----- Maßband -----
  *measure(g) {
    const s = g.s, { K, S } = s, I = g.input, j = s.jack, a = this.best(g, DU), b = this.best(g, HE), da = P.gap(a, j), db = P.gap(b, j), E = s.mass, [L, R] = [E.children?.[0], E.children?.[1]]; const zp = s.zeigPlan; s.nah = true; s.zeigPlan = false; K.hush(); g.ctx.audio.duck?.(6, .5);
    const mx = (a.x + b.x + j.x) / 3, mz = (a.z + b.z + j.z) / 3, sp = Math.max(.42, Math.hypot(a.x - b.x, a.z - b.z) * .62, da, db), o = s.fig.object3d; s.hockt = true; o.position.set(mx - .55 - sp * .5, s.L.h(clamp(mx - 1, -1.9, 1.9), mz) - .01, mz - .35 - sp * .25); o.rotation.y = -Math.PI / 2 - .5; s.fig.hold?.(null, 'left'); s.fig.play?.('kneel'); this.see(g, [mx + .2, .5 + sp * .75, mz + .62 + sp * 1.15], [mx - .06, .03, mz - .04], { fov: 38, k: 3 }); yield* this.wait(g, .35); this.opa(g, 'messen');
    // Schätzen: links deine, rechts seine
    const set = (el, t) => { if (el?.lastChild) el.lastChild.textContent = t; }; for (const el of [L, R]) el?.classList?.remove('sieg', 'wahl'); set(L, '?'); set(R, '?'); E.style.opacity = 1; K.hint('Augenmaß! Wer liegt näher? <kbd>A</kbd> deine <kbd>D</kbd> Opas'); g.sound('drumroll', { vol: .35 }); let t = 0, pick = null; while (t < 3.2) { const dt = yield; t += dt; if (t > .2 && pick == null) { if (I.pressed('left') || I.pressed('yawL')) pick = DU; else if (I.pressed('right') || I.pressed('talk')) pick = HE; if (pick != null) { (pick ? R : L)?.classList?.add('wahl'); g.sound('click'); K.hint(''); } } if (pick != null && t > 1) break; } K.hint('');
    for (const [k, d, el] of [[a, da, L], [b, db, R]]) { const T = .75 + Math.min(1.1, d * 1.5); let q = 0, last = -1; while (q < T) { q += yield; const u = ease(q / T), n = Math.round(d * u * 100); if (n !== last) { last = n; g.sound('tick', { vol: .25, rate: 1 + n * .006 }); set(el, (d * u * 100).toFixed(1).replace('.', ',') + ' cm'); } const f = P.dist(k, j), e = { x: j.x + (k.x - j.x) / f * j.r, z: j.z + (k.z - j.z) / f * j.r }, z = { x: k.x - (k.x - j.x) / f * k.r, z: k.z - (k.z - j.z) / f * k.r }; S.measure(e, z, u); this.see(g, [lerp(j.x, k.x, .5) + .18, .34 + sp * .55, lerp(j.z, k.z, .5) + .5 + sp * .75], [lerp(j.x, k.x, .55), .03, lerp(j.z, k.z, .55)], { fov: 36, k: 3.4 }); } set(el, (d * 100).toFixed(1).replace('.', ',') + ' cm'); g.sound('tock', { vol: .6 }); yield* this.wait(g, .5); }
    const win = da < db ? DU : HE; (win ? R : L)?.classList?.add('sieg'); g.sound(win === DU ? 'success' : 'gasp', { vol: .7 }); K.shake(.2); if (pick != null) { if (pick === win) this.pt(g, 5, this.wb(g, j, .12), 'Augenmaß! +5', true); else K.pop('Verguckt!', this.wb(g, j, .12), { color: '#ffb3a1' }); } this.opa(g, win === DU ? 'messDu' : 'messOpa'); if (win === HE) s.S.wag = 1; yield* this.wait(g, 1.7, true); E.style.opacity = 0; S.tape.visible = S.box.visible = false; s.nah = false; s.gemessen = true; s.bekannt = this.lage(g, a, b); s.zeigPlan = zp; this.park(g);
  },

  // ----- Ende -----
  *ending(g) {
    const s = g.s, K = s.K, win = s.you >= ZIEL, o = s.fig.object3d; s.zeigPlan = false; g.ctx.audio.music(null); K.hush(); o.position.set(-1.02, s.L.h(-1.02, -9.2), -9.2); o.rotation.y = Math.PI; s.fig.play?.(win ? 'clap' : 'cheer'); s.hockt = true; s.hold.visible = false; s.S.dog.position.set(-.3, s.L.h(-.3, -9), -9); s.S.dog.rotation.y = Math.PI - .35; s.S.wag = 3; this.see(g, [.5, 1.3, -5.6], [.1, 1.02, -9.2], { fov: 41, cut: true }); const p = this.w(g, .1, 1.5, -9.1);
    if (win) { K.big(s.opa === 0 ? 'Zu null!' : 'Gewonnen!', `${s.you} : ${s.opa} gegen eine Legende`, 2.6, '#ffe08a'); K.confetti(p, 60); g.sound('applause', { vol: .7 }); g.sound('bark', { pos: p, vol: .7 }); yield* this.wait(g, 1); this.pt(g, 60, p, 'Sieg +60', true); g.sound('coin'); yield* this.wait(g, .5); const v = (ZIEL - s.opa) * 8; this.pt(g, v, p, `Vorsprung +${v}`); g.sound('coin', { rate: 1.15 }); yield* this.wait(g, .5); this.opa(g, 'punktDu'); } else { K.big('Opa gewinnt', `${s.you} : ${s.opa}. Seit 1987 ungeschlagen, weiterhin`, 2.6, '#ffc09c'); g.sound('bark', { pos: p, vol: .7 }); yield* this.wait(g, 1.2); K.say(s.opaP, 'Üb mal. Sonntag bin ich wieder hier. Montag ooch. Eijentlich immer.'); }
    yield* this.wait(g, 2.2, true); const l = win ? s.opa === 0 ? SCHLUSS.hoch : SCHLUSS.sieg : SCHLUSS.verloren; g.finish(s.pts, { text: { de: l[Math.random() * l.length | 0] }, won: win });
  },
};
