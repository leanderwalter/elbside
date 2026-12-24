// Mitfahrer: Leute am Straßenrand winken, steigen auf, erzählen von Orten, an denen man vorbeikommt, halten sich fest, zahlen und verabschieden sich.
// Und manchmal landet Martin der Schwan auf dem Gepäckträger. Wer was sagt, steht in schwalbe-leute.js.
//
// new Sozius(sys): mit {l, p, …} | null (sitzt hinten), warten [] (höchstens 2), gast (Martin) | null, update(dt), weg(still), rufe(id) (für Proben), martin() (für Proben)
// Ereignisse: 'schwalbe:sozius' {id, name, was: 'auf' | 'ab' | 'weg', euro?}, 'schwalbe:martin' {was: 'auf' | 'ab'}
import { LEUTE, SPRUECHE, MARTIN } from './schwalbe-leute.js';
import { gleise, randplatz } from './schwalbe-platz.js';
const { abs, min, max, hypot, sin, cos, atan2, random, round } = Math, aus = (l) => l[random() * l.length | 0], dreh = (a) => atan2(sin(a), cos(a));
const GELB = '#d9a441', TIEF = .24; // so weit sinkt Martin in die Hocke, Bauch auf dem Träger

export class Sozius {
  constructor(sys) {
    this.sys = sys; this.ctx = sys.ctx; this.warten = []; this.gehen = []; this.mit = null; this.gast = null; this.naechst = 40; this.gefahren = 0; this.martinT = 200 + random() * 120; this.schweigen = 0; this.sperre = {}; this.zuletzt = []; const { bus } = this.ctx;
    bus.on('schwalbe:stil', (e) => { if (e.v !== this.sys.faehrt) return; if (this.mit) this.mit.stil += e.punkte; this.meint(e.art, e.punkte); }); bus.on('schwalbe:sattel', () => this.meint('sturz', 99)); bus.on('schwalbe:sturz', () => this.gast && this._martinAb('sturz'));
    for (const n of ['story:start', 'minigame:start', 'player:teleport']) bus.on(n, () => { if (n !== 'player:teleport' || !this.ctx.player?.vehicle) this.weg(true); }); bus.on('save:reset', () => this.weg(true));
    bus.on('ready', () => (this.ctx.spaeter ?? ((f) => f()))(() => gleise(this.ctx.world))); // sonst rechnet es die erste Suche mitten in der Fahrt
  }
  get ruhig() { const c = this.ctx; return !!c.story?.active || !!c.minigames?.active || !!c.jobs?.active || !!c.player?.locked; }

  // ---------------------------------------------------------------- Wer steht wo
  _abends() { const h = this.ctx.sky?.hour ?? 12; return h >= 18 || h < 6; }
  /** kann gerade winken: Uhrzeit passt, und Figuren der Geschichte kennt man schon */
  _da(l) { return (!l.abends || this._abends()) && (!l.kap || !!this.ctx.story?.byId?.(l.kap)?.done); }
  _platz(l) { return this.sys.cache[l.id] ??= randplatz(this.ctx, ...l.von) ?? 0; }
  _ziel(l) { return this.sys.cache['>' + l.id] ??= randplatz(this.ctx, ...l.nach) ?? { x: l.nach[0], z: l.nach[1], y: this.ctx.world.height(...l.nach), sx: l.nach[0], sz: l.nach[1], h: 0 }; }
  /** sucht jemanden, der in Fahrtrichtung steht; sonst wartet irgendwer am Straßenrand vor dir. Je Bild wird höchstens ein neuer Platz gesucht: undefined heißt, im nächsten Bild noch mal fragen */
  _suche() {
    const v = this.sys.faehrt, p = v.pos, fx = -sin(v.heading), fz = -cos(v.heading), st = this.sys.st.mit; let b = null, bs = 1e9, neu = 0;
    for (const l of LEUTE) {
      if (!this._da(l) || this.warten.some((w) => w.l === l) || this.zuletzt.includes(l.id)) continue; const d = hypot(l.von[0] - p.x, l.von[1] - p.z); if (d > 340 || d < 75) continue; if (this.sys.cache[l.id] === undefined && neu++) return undefined; const q = this._platz(l); if (!q) continue;
      const vor = ((q.x - p.x) * fx + (q.z - p.z) * fz) / d; if (d < 130 && vor > .3 && this._sieht(q)) continue; const s = d * (vor > 0 ? 1 : 1.8) + (st[l.id] ?? 0) * 260 + random() * 60; if (s < bs) { bs = s; b = { l, q }; }
    }
    if (b || (this.leer = (this.leer ?? 0) + 1) < 5) return b; this.leer = 0; // eine Weile niemand Passendes: jemand, der von hier aus los will
    const l = LEUTE.filter((q) => this._da(q) && !this.zuletzt.includes(q.id)).map((q) => ({ q, d: hypot(q.nach[0] - p.x, q.nach[1] - p.z), n: st[q.id] ?? 0 })).filter((q) => q.d > 420 && q.d < 2400).sort((a, c) => a.n - c.n || random() - .5)[0]?.q; if (!l) return null;
    for (const m of [150, 200, 115]) { const q = randplatz(this.ctx, p.x + fx * m, p.z + fz * m, { max: 60 }); if (q && hypot(q.x - p.x, q.z - p.z) > 85 && !(hypot(q.x - p.x, q.z - p.z) < 120 && this._sieht(q))) return { l, q, frei: true }; } return null;
  }
  _sieht(q) { const c = this.ctx.camera, v = this.v ??= c.position.clone(), d = this.d ??= c.position.clone(); v.set(q.x, q.y + 1, q.z); if (!this._imBild(v)) return false; d.copy(v).sub(c.position); const L = d.length(); d.divideScalar(L || 1); return !this.ctx.world.raycast(c.position, d, L - 1); }
  _imBild(v) { const c = this.ctx.camera, k = v.clone().project(c); return k.z < 1 && abs(k.x) < 1.05 && abs(k.y) < 1.1; }
  /** jemanden hinstellen */
  stelle(l, q, frei) {
    const p = this.ctx.people.make({ name: l.name, fern: true, ...l.f }), o = p.object3d; o.position.set(q.x, q.y, q.z); o.rotation.y = q.h; if (!o.parent) this.ctx.scene.add(o); p.play('wave'); const w = { l, p, q, frei, z: 'warten', t: 0 }; this.warten.push(w); this._zeichen(w); return w;
  }
  _zeichen({ l, q }) { this.ctx.ui.marker('sozius:' + l.id, { x: q.x, y: q.y + 2.35, z: q.z, label: l.name, icon: 'hand', color: GELB, edge: false, max: 260 }); }

  // ---------------------------------------------------------------- Ablauf
  update(dt) {
    const v = this.sys.faehrt, P = this.ctx.player, pos = P?.vehicle?.pos ?? P?.pos; if (!pos) return; this.schweigen -= dt; for (const k in this.sperre) this.sperre[k] -= dt; if (v) this.gefahren += dt * min(1, abs(v.speed) / 4);
    if (v?.pillion && !this.ruhig) { this.naechst -= dt * (abs(v.speed) > 2 ? 1 : .25); if (!this.mit && !this.gast && this.warten.length < 2 && this.naechst <= 0) { const s = this._suche(); if (s !== undefined) this.naechst = 4; if (s) { this.stelle(s.l, s.q, s.frei); this.naechst = this.warten.length > 1 ? 150 : 70; } } }
    let hin = null; for (const w of [...this.warten]) this._wartet(w, dt, v, pos) && (hin = w); this._frage(hin, v);
    for (const w of [...this.gehen]) this._geht(w, dt, pos); if (this.mit) this._faehrtMit(dt, v, pos); this._martin(dt, v);
  }
  _wartet(w, dt, v, pos) {
    const o = w.p.object3d, d = hypot(pos.x - o.position.x, pos.z - o.position.z); w.t += dt; o.visible = d < 260; if (o.visible) w.p.update(dt);
    if (w.z === 'kommt') return this._kommt(w, dt, v), false; if (d > 420 || w.t > 420 && d > 90 || this.ruhig && d > 60) { this._raus(w); this.naechst = min(this.naechst, 25); return false; }
    if (d < 46) { w.p.lookAt?.(this.ctx.player.person ?? this.ctx.player); const h = atan2(-(pos.x - o.position.x), -(pos.z - o.position.z)), a = dreh(h - o.rotation.y); if (abs(a) > .5 || w.dr) { w.dr = abs(a) > .08; o.rotation.y += a * min(1, dt * 4); } if (!w.rief && v && d < 34) { w.rief = true; w.stumm = w.t + 4.6; this.ctx.ui.marker('sozius:' + w.l.id, null); /* das Schild läge genau auf der Sprechblase */ w.p.say?.(w.l.ruf, 4.5); this._stimme(w, w.l.ruf); this.sys.tipp?.('sozius'); } }
    if (w.stumm && w.t > w.stumm) { w.stumm = 0; this._zeichen(w); }
    return v?.pillion && !this.mit && !this.gast && !this.ruhig && d < 6.5 && abs(v.speed) < 2.4 && abs(v.pos.y - o.position.y) < 2.5;
  }
  _frage(w, v) {
    const { ui, input } = this.ctx; if (this.gefragt && this.gefragt !== w) { this.gefragt.p.play('wave'); this.gefragt = null; } if (!w) { if (this.fragt) { ui.prompt('sozius', null); this.fragt = false; } return; }
    if (this.gefragt !== w) { this.gefragt = w; w.p.play('talk'); } this.fragt = true; ui.prompt('sozius', { de: `${w.l.name.split(/[ ,]/).slice(0, /^(Frau|Herr|Dr\.|Oma)/.test(w.l.name) ? 2 : 1).join(' ')} mitnehmen: ${w.l.ziel}` }, { key: 'talk' });
    if (input.pressed('talk')) { input.eat?.('talk'); ui.prompt('sozius', null); this.fragt = false; this.gefragt = null; w.z = 'kommt'; w.kt = 0; w.p.play('walk'); w.p.lookAt?.(null); void v; }
  }
  /** geht zur Schwalbe und steigt auf */
  _kommt(w, dt, v) {
    const o = w.p.object3d; w.kt += dt; if (!v || abs(v.speed) > 3.2 || w.kt > 7) { w.z = 'warten'; w.p.setSpeed?.(0); w.p.play('wave'); w.p.say?.({ de: v ? 'He! Ich war doch schon fast drauf!' : 'Na, dann eben zu Fuß.' }, 2.6); return; }
    const h = v.heading, rx = cos(h), rz = -sin(h), sg = (o.position.x - v.pos.x) * rx + (o.position.z - v.pos.z) * rz >= 0 ? 1 : -1, tx = v.pos.x + rx * sg * .8 + sin(h) * .5, tz = v.pos.z + rz * sg * .8 + cos(h) * .5, dx = tx - o.position.x, dz = tz - o.position.z, d = hypot(dx, dz);
    if (d < .28 || w.kt > 5) { this._auf(w, v); return; } const s = min(1.9, d * 3 + .4); o.rotation.y += dreh(atan2(-dx, -dz) - o.rotation.y) * min(1, dt * 10); o.position.x += dx / d * s * dt; o.position.z += dz / d * s * dt; o.position.y = this.ctx.world.ground(o.position.x, o.position.z, o.position.y, .5).y; w.p.setSpeed?.(s);
  }
  _auf(w, v) {
    const { l, p } = w, { ui, audio, bus } = this.ctx, z = this._ziel(l), start = hypot(z.sx - v.pos.x, z.sz - v.pos.z); this.warten.splice(this.warten.indexOf(w), 1); ui.marker('sozius:' + l.id, null); p.setSpeed?.(0); p.lookAt?.(null); v.pillion(p); audio?.play?.('cloth', { pos: v.pos, vol: .4 }) ?? 0;
    this.mit = { l, p, v, z, start, stil: 0, gesagt: new Set(), t: 0, still: 6.5, frei: w.frei, sturz: 0, langsam: 0 }; ui.marker('sozius:ziel', { x: z.sx, z: z.sz, label: { de: `${l.name.split(',')[0]}: ${l.ziel}` }, icon: 'ziel', color: GELB }); if (!this.ctx.map?.ziele?.nutzer) this.ctx.map?.setRoute?.(z.sx, z.sz, { label: { de: l.ziel } });
    this.sage(l.auf, true); this.sys.st.mit[l.id] ??= 0; bus.emit('schwalbe:sozius', { id: l.id, name: l.name, was: 'auf' });
  }
  _faehrtMit(dt, v, pos) {
    const M = this.mit, { l, z } = M, b = M.v; M.t += dt; M.still -= dt;
    if (b.removed || b.sozius !== M.p) { this._ende('weg'); return; } if (this.ctx.story?.active || this.ctx.minigames?.active) { this._ende('weg'); return; }
    if (v !== b) { M.allein = (M.allein ?? 0) + dt; if (M.allein > 1 && !M.fragt) { M.fragt = true; this.sage(aus([{ de: 'Ich wart hier. Bequem ist es ja.' }, { de: 'Kommst du wieder? Ich kann das Ding nicht fahren.' }]), true); } if (M.allein > 75 || hypot(pos.x - b.pos.x, pos.z - b.pos.z) > 70) this._ende('weg', { de: 'Ich lauf den Rest. War trotzdem schön.' }); return; } M.allein = 0; M.fragt = false;
    const d = hypot(z.sx - b.pos.x, z.sz - b.pos.z), av = abs(b.speed); if (M.p.ctl) M.p.ctl.wink = max(0, (M.p.ctl.wink ?? 0) - dt * .9);
    if (d < 34 && !M.nah) { M.nah = true; this.ctx.ui.prompt('sozius:halt', { de: 'Hier anhalten' }, {}); } else if (d > 60 && M.nah) { M.nah = false; this.ctx.ui.prompt('sozius:halt', null); } if (d < 15 && av < 1.6 && b.wheelsOnGround) { this._ende('ab'); return; }
    if (av > 21 && M.t > 8) this.meint('schnell', 60); if (av < .6 && M.t > 14 && d > 60) { if ((M.langsam += dt) > 9) { M.langsam = -40; this.meint('langsam', 60); } } else if (M.langsam > 0) M.langsam = 0;
    if (this.schweigen > 0 || d < 26) return; const hier = l.z.findIndex((q, i) => q[1] != null && !M.gesagt.has(i) && hypot(q[1] - b.pos.x, q[2] - b.pos.z) < (q[3] ?? 70)); // Orte zuerst, dann der Reihe nach
    let i = hier; if (i < 0 && M.still < 0) i = l.z.findIndex((q, k) => q[1] == null && !M.gesagt.has(k)); if (i < 0 || av > 1 && this.sys.fahrtwind?.kette?.rest > .9 && b.stil && hier < 0) return; M.gesagt.add(i); this.sage(l.z[i][0], true); M.still = 9 + random() * 5;
  }
  /** Bemerkung zum Fahrstil; nicht zu oft, nie dazwischen */
  meint(art, punkte) {
    if (this.gast) { if (art === 'sprung' && !(this.sperre.martin > 0)) { this.sperre.martin = 20; this.gast.m.play('fluegeln', { once: true, dauer: 1.4 }); this.erzaehle(aus(MARTIN.sprung)); } return; } const M = this.mit; if (!M || this.schweigen > .4 || this.sperre[art] > 0 || this.sperre.alle > 0 || M.t < 5) return; const l = SPRUECHE[M.l.art]?.[art]; if (!l || punkte < { schraeglage: 26, drift: 24, knapp: 22 }[art]) return;
    this.sperre[art] = 34; this.sperre.alle = 9; const t = aus(l); this.sage(t, false); M.p.face?.(M.l.art === 'zaghaft' ? 'staunen' : 'froh', 2.5); M.still = max(M.still, 4);
  }
  sage(text, voll) { const M = this.mit; if (!M) return; const s = this.ctx.t(text), ms = max(2100, 1000 + s.length * 58); this.schweigen = ms / 1000 + (voll ? 1.6 : .8); M.p.speak?.(min(ms / 1000 * .8, s.length * .055)); this.ctx.ui.subtitle(M.l.name.split(',')[0], s, ms, { voice: this._klang(M.l) }); }
  erzaehle(text) { this.ctx.ui.subtitle('', text, max(2600, 1100 + text.length * 56)); this.schweigen = 4; }
  _klang(l) { return { seed: l.f.seed, female: !!l.f.female, age: l.f.age ?? 40 }; }
  _stimme(w, text) { try { this.ctx.audio?.voice?.(this._klang(w.l), this.ctx.t(text), { pos: w.p.object3d.position }); } catch { /* stumm */ } }

  /** Mitfahrt zu Ende. ab = am Ziel, weg = abgebrochen */
  _ende(was, text) {
    const M = this.mit; if (!M) return; const { l, p, v } = M, { ui, save, bus } = this.ctx; if (text) this.sage(text, true); else if (was === 'ab') this.sage(l.ab, true); this.mit = null; ui.marker('sozius:ziel', null); ui.prompt('sozius:halt', null); if (!this.ctx.story?.active && this.ctx.map?.ziele?.auftrag) this.ctx.map.clearRoute?.();
    if (v.sozius === p) v.pillion(null); this.zuletzt.push(l.id); if (this.zuletzt.length > 8) this.zuletzt.shift(); this.naechst = 60 + random() * 50; let euro = 0; const w = { l, p, t: 0, h: v.heading, was };
    if (was === 'ab') { const stil = min(6, round((M.stil / 90) ** .7)); euro = l.geld + round(M.start / 220) + stil; save.addMoney(euro, 'sozius'); this.sys.st.mit[l.id] = (this.sys.st.mit[l.id] ?? 0) + 1; this.sys.st.fahrten = (this.sys.st.fahrten ?? 0) + 1; this.sys.merken(); ui.toast({ de: `${l.name.split(',')[0]} zahlt ${euro} €${stil > 1 ? `, davon ${stil} € für den Fahrstil` : ''}.` }, { icon: 'hand' }); p.play('wave'); this.sys.zubehoer?.pruefe(); }
    bus.emit('schwalbe:sozius', { id: l.id, name: l.name, was, euro }); if (p.object3d.parent) this.gehen.push(w); else p.dispose?.();
  }
  /** nach dem Absteigen: winken, davongehen, verschwinden, wenn niemand hinsieht */
  _geht(w, dt, pos) {
    const o = w.p.object3d, W = this.ctx.world; w.t += dt; w.p.update(dt); const d = hypot(pos.x - o.position.x, pos.z - o.position.z); if (w.t < 2.6 && w.was === 'ab') { const h = atan2(-(pos.x - o.position.x), -(pos.z - o.position.z)); o.rotation.y += dreh(h - o.rotation.y) * min(1, dt * 5); return; }
    if (!w.los) { w.los = true; w.p.play('walk'); w.hw = null; const e = W.roads.nearest(o.position.x, o.position.z, 20); w.hw = e ? e.heading + (cos(dreh(e.heading - w.h)) > 0 ? Math.PI : 0) : o.rotation.y; if (e && e.dist < e.edge.w / 2 + .4) { const r = [cos(e.heading), -sin(e.heading)], s = (o.position.x - e.x) * r[0] + (o.position.z - e.z) * r[1] >= 0 ? 1 : -1; w.rand = [r[0] * s, r[1] * s, e.edge.w / 2 + .6 - e.dist]; } }
    let hx = -sin(w.hw), hz = -cos(w.hw); if (w.rand?.[2] > 0) { hx = w.rand[0]; hz = w.rand[1]; w.rand[2] -= 1.25 * dt; } const x = o.position.x + hx * 1.25 * dt, z = o.position.z + hz * 1.25 * dt, c = W.collideCircle(x, z, .3, o.position.y, 1.7, .4); if (c.hit && hypot(c.x - x, c.z - z) > .02) w.hw += dt * 2.4; o.position.set(c.x, W.ground(c.x, c.z, o.position.y, .5).y, c.z); o.rotation.y += dreh(atan2(-hx, -hz) - o.rotation.y) * min(1, dt * 7); w.p.setSpeed?.(1.25);
    if (d > 75 || w.t > 14 && !this._imBild(o.position) || w.t > 60) { w.p.dispose?.(); this.gehen.splice(this.gehen.indexOf(w), 1); }
  }
  _raus(w) { this.ctx.ui.marker('sozius:' + w.l.id, null); if (this.gefragt === w) { this.gefragt = null; } w.p.dispose?.(); const i = this.warten.indexOf(w); if (i >= 0) this.warten.splice(i, 1); }
  weg() { for (const w of [...this.warten]) this._raus(w); if (this.fragt) { this.ctx.ui.prompt('sozius', null); this.fragt = false; } if (this.mit) this._ende('weg'); for (const w of this.gehen) w.p.dispose?.(); this.gehen.length = 0; if (this.gast) this._martinWeg(); }
  /** für Proben: bestimmte Person hier am Straßenrand hinstellen */
  rufe(id, m = 14) { const l = LEUTE.find((q) => q.id === id) ?? LEUTE[0], v = this.sys.faehrt ?? this.ctx.player, h = v.heading, q = randplatz(this.ctx, v.pos.x - sin(h) * m, v.pos.z - cos(h) * m); return q && this.stelle(l, q, true); }

  // ---------------------------------------------------------------- Martin
  _martin(dt, v) {
    const G = this.gast; if (!G) { if (!v?.traeger || this.mit || this.warten.some((w) => w.z === 'kommt') || this.ruhig || !this.ctx.animals?.make) return; if (abs(v.speed) > 2) this.martinT -= dt; if (this.martinT < 0 && abs(v.speed) > 3 && abs(v.speed) < 15 && v.wheelsOnGround === 2 && !this.warten.some((w) => hypot(w.q.x - v.pos.x, w.q.z - v.pos.z) < 60)) this.martin(); return; }
    const o = G.m.object3d, b = G.v; G.t += dt; if (b.removed) return this._martinWeg(); const T = this.v2 ??= o.position.clone(), m = b.object3d;
    if (G.z === 'an') { // Anflug von hinten, dann sitzt er
      const k = min(1, G.t / 1.7), e = k * k * (3 - 2 * k); m.updateWorldMatrix(true, false); T.copy(b.traeger).applyMatrix4(m.matrixWorld); T.y -= TIEF * e; const h = b.heading; o.position.set(T.x + sin(h) * (1 - e) * 13 + cos(h) * (1 - e) * 3, T.y + (1 - e) * 6.5 + sin(k * Math.PI) * .4, T.z + cos(h) * (1 - e) * 13 - sin(h) * (1 - e) * 3); o.rotation.set(0, h, 0); G.m.update(dt);
      if (k >= 1) { G.z = 'sitzt'; G.t = 0; m.add(o); o.position.copy(b.traeger); o.position.y -= TIEF; o.position.z += .05; o.rotation.set(0, 0, 0); G.m.play('idle'); G.m.lage = 'boden'; G.m.play('sitzen'); G.m.ruf?.(.7); this.ctx.audio?.play?.('land', { pos: b.pos, vol: .35 }); if (b.s?.vR != null) b.s.vR -= .7; this.erzaehle(aus(MARTIN.auf)); this.naechst = max(this.naechst, 80); this.ctx.bus.emit('schwalbe:martin', { was: 'auf' }); } return;
    }
    if (G.z === 'sitzt') {
      o.rotation.z += (-(b.r?.neig ?? 0) * .35 - o.rotation.z) * min(1, dt * 6); o.rotation.x += (min(.2, max(-.25, -(b.a_ ?? 0) * .02)) - o.rotation.x) * min(1, dt * 6); G.m.update(dt); if ((G.w -= dt) < 0 && this.schweigen <= 0 && abs(b.speed) > 4) { G.w = 17 + random() * 9; const l = MARTIN.unterwegs.filter((q) => !G.weg.has(q)); if (l.length) { const s = aus(l); G.weg.add(s); this.erzaehle(s); random() < .6 ? G.m.ruf?.(.6) : G.m.play('fluegeln', { once: true, dauer: 1.2 }); } }
      if (G.t > 78 && abs(b.speed) > 9 || G.t > 170 || v !== b || this.ruhig) this._martinAb('ab'); return;
    }
    const s = G.v0 * dt; G.steig = min(3.6, (G.steig ?? 1.4) + dt * 1.5); o.rotation.y += G.bogen * dt; o.position.x -= sin(o.rotation.y) * s; o.position.z -= cos(o.rotation.y) * s; o.position.y += G.steig * dt; G.v0 = min(28, G.v0 + dt * 3); G.m.update(dt); if (G.t > 6) this._martinWeg();
  }
  martin() {
    const v = this.sys.faehrt; if (!v?.traeger || this.gast || this.mit) return null; const m = this.ctx.animals?.make?.('schwan', { scale: .86, name: 'Martin' }); if (!m) return null; this.ctx.animals.martin?.verstecken?.(true); if (!m.object3d.parent) this.ctx.scene.add(m.object3d); m.object3d.position.set(v.pos.x + sin(v.heading) * 13, v.pos.y + 7, v.pos.z + cos(v.heading) * 13);
    m.play('fliegen', { v: 12 }); this.ctx.audio?.play?.('whoosh', { pos: m.object3d.position, vol: .4, rate: .7 }); this.gast = { m, v, z: 'an', t: 0, w: 9, weg: new Set() }; this.martinT = 420 + random() * 300; return this.gast;
  }
  _martinAb(was) {
    const G = this.gast; if (!G || G.z === 'ab') return; const o = G.m.object3d, b = G.v; o.updateWorldMatrix(true, false); const p = o.getWorldPosition(this.v2 ??= o.position.clone()); this.ctx.scene.add(o); o.position.copy(p); o.rotation.set(0, b.heading, 0); G.z = 'ab'; G.t = 0; G.v0 = max(10, abs(b.speed) + 6.5); G.bogen = (random() < .5 ? -1 : 1) * .22; G.m.play('fliegen', { v: 13, climb: 3 }); this.ctx.audio?.play?.('whoosh', { pos: p, vol: .5, rate: .65 }); G.m.ruf?.(.7);
    if (this.sys.faehrt) this.erzaehle(aus(MARTIN[was])); if (was === 'ab') { this.sys.st.martin = (this.sys.st.martin ?? 0) + 1; this.ctx.save.addMoney(5, 'martin'); this.sys.merken(); } this.ctx.bus.emit('schwalbe:martin', { was: 'ab' });
  }
  _martinWeg() { const G = this.gast; this.gast = null; G?.m.dispose?.(); this.ctx.animals?.martin?.verstecken?.(false); }
}
