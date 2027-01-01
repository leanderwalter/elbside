// Klassentreffen auf dem Hof der Hundertwasserschule: Franzi, Rico, Nadine, Marko und Steffen (alle Ende zwanzig, Abi vor zehn Jahren) stehen herum, werfen sich den Ball zu und suchen jemanden für die sechste Flasche.
// Wer auf den Hof kommt, wird gerufen (RUF m) und gefragt (FRAGE m): Ja startet das Minispiel „flunky“ (auf Wunsch um Geld, der Einsatz steht auf der Startkarte), Später hält PAUSE Sekunden und bis man einmal weg war. Danach fragen sie wieder.
// Vorn an der Schule sieht man den Hof nicht: Wer noch nie gefragt wurde, hört sie von weitem (FERN m) und bekommt eine Marke, bis er da ist.
// Kein Auftrag und kein Kapitel: Läuft irgendwo ein Spiel, eine Mission oder ein Film, ist der Hof leer. Gebaut wird erst in der Nähe, je Bild ein Stück (core/takt.js).
import * as THREE from 'three';
import { takt } from '../core/takt.js';
import { ORT, L, BR, LEUTE, welt, feld, bunt, flasche, baueHof } from '../minigames/lib/flunky-hof.js';
import { HOF } from '../minigames/lib/flunky-texte.js';
const { hypot, sin, cos, atan2, min, max, abs, PI, random } = Math, NAH = 125, WEG = 160, FERN = 112, RUF = 34, FRAGE = 15, RAUS = 45, PAUSE = 240, WER = 'Franzi', G = 9.81;
/** Wo sie stehen (Feldmaß): locker an den Linien. was: womit sie sich die Zeit vertreiben */
const STAND = { franzi: [-.9, 4.9, 'ball'], rico: [1.7, 5.5, 'trinkt'], nadine: [-2.1, -5.3, 'ball'], marko: [.5, -5.9, 'ball'], steffen: [2.4, -5, 'trinkt'] };
/** Was in den Weg darf: Tisch, Kästen, Stühle als Kästen, die beiden Bannerpfosten rund */
const PFOSTEN = [[-2.9, -L - 2.6], [2.9, -L - 2.6]], zieh = (l) => l[random() * l.length | 0], wrap = (a) => a - 2 * PI * Math.round(a / (2 * PI));

export default {
  id: 'klassentreffen',
  init(ctx) {
    this.ctx = ctx; this.da = null; this.takt = 0; this.pause = 0; this.war = false; this.gerufen = false; this.stand = 0; this.gespielt = false; this.nr = random() * HOF.plausch.length | 0; if (ctx.query.has('nohof')) return;
    ctx.bus.on('minigame:start', () => { this.blende = performance.now() + 240; setTimeout(() => this._weg(), 245); /* erst wenn die Blende zu ist, sonst verschwinden alle vor deinen Augen */ }); ctx.bus.on('mission:start', () => this._weg()); ctx.bus.on('minigame:end', (e) => { if (e?.id !== 'flunky') return; this.gespielt = !e.quit; this.pause = e.quit ? 90 : 150; this.war = this.gerufen = true; this.eilig = true; }); ctx.bus.on('edition', () => this._weg()); this.an = true;
  },
  /** darf der Hof überhaupt belebt sein? */
  frei() { const { minigames: M, missionen: A, ui } = this.ctx; return !M?.active && !A?.lauf && !ui.imFilm?.(); },
  /** darf gerade gefragt werden? */
  darf(tempo = 3.5) { const { minigames: M, jobs: J, fluege: F, max: X, traffic: T, ui, player: p, playing, cam } = this.ctx, v = p.vehicle; return playing && !this.redet && !ui.isOpen?.() && !p.locked && !p.entering && !p.tumble && !cam?.photo && !J?.active && !F?.aktiv && !X?.aktiv && !T?.riding && !T?.police?.active && !M.vorrang?.() && abs((v ?? p).pos.y - this.y0) < 3.5 && !this.ctx.innen?.raum?.(p.pos.x, p.pos.y + 1, p.pos.z) /* nicht durch die Schulwand */ && (v ? abs(v.speed) < tempo : p.mode === 'foot'); },

  // --- Auf- und Abbau ---
  *_bau() {
    const { ctx } = this, w = ctx.world, D = this.da = { P: {}, weg: [], fertig: false }, y0 = this.y0 = w.height(ORT.x, ORT.z), h = D.h = (x, z) => { const [X, Z] = welt(x, z); return w.height(X, Z) - y0; }, R = D.R = new THREE.Group(); R.name = 'klassentreffen'; R.position.set(ORT.x, y0, ORT.z); R.rotation.y = ORT.h; R.visible = true; R.updateMatrixWorld(true); D.weg.push(() => R.removeFromParent());
    const sp = ctx.peds?.sperre?.({ x: ORT.x, z: ORT.z, r: 24 }); if (sp) D.weg.push(sp); const f = ctx.furniture?.clear?.(ORT.x, ORT.z, 9); if (typeof f === 'function') D.weg.push(f); yield;
    const hof = D.hof = baueHof(ctx, R, h); D.weg.push(() => hof.weg()); ctx.scene.add(R); for (const [x, z, bw, bd, bh] of hof.koerper) this._koerper({ type: 'box', ...this._w(x, z), w: bw, d: bd, rot: ORT.h, y0: y0 - .3, y1: y0 + h(x, z) + bh }); for (const [x, z] of PFOSTEN) this._koerper({ type: 'circle', ...this._w(x, z), r: .14, y0: y0 - .3, y1: y0 + 2.8 }); yield;
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 }); m.defines = { ...m.defines, TROCKEN: '' }; D.weg.push(() => m.dispose()); const M = (geo) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; o.receiveShadow = true; R.add(o); D.weg.push(() => { geo.dispose(); o.removeFromParent(); }); return o; };
    M(flasche(THREE)).position.set(0, h(0, 0), 0); { const b = bunt(THREE), q = new THREE.IcosahedronGeometry(BR, 2); b.F(q, '#f0c53a'); const p = q.attributes.position, c = q.attributes.color, C = new THREE.Color('#c8402f'); for (let i = 0; i < p.count; i++) if (abs(p.getY(i)) < BR * .3) c.setXYZ(i, C.r, C.g, C.b); D.ball = M(b.fertig()); } D.pulle = new Map(); yield;
    for (const id in STAND) { const [x, z, was] = STAND[id], d = LEUTE[id], p = ctx.people.make({ ...d.o, fern: true }), o = p.object3d; o.rotation.order = 'YXZ'; const q = D.P[id] = { id, p, o, x, z, ox: 0, oz: 0, was, h: atan2(x, z), uhr: 2 + random() * 5 }; q.kopf = q.h; o.position.set(x, h(x, z), z); o.rotation.y = q.h; R.add(o); D.weg.push(() => p.dispose()); if (was === 'trinkt') { const u = M(flasche(THREE, id === 'rico' ? 'sterni' : 'frei')); u.castShadow = false; u.position.set(0, -.1, -.045); p.hold(u, 'right'); } yield; }
    this._fang(D.P.franzi); D.fertig = true;
  },
  _w(x, z) { const [X, Z] = welt(x, z); return { x: X, z: Z }; },
  _koerper(c) { const w = this.ctx.world, k = w.addCollider(c); this.da.weg.push(() => w.removeCollider(k)); },
  _weg() { const D = this.da; this.bau = null; this._marke(false); if (!D) return; this.da = null; for (const f of D.weg.reverse()) try { f(); } catch (e) { console.error('[klassentreffen]', e); } },
  /** ein Bauschritt je Bild, wenn das Zeitkonto reicht. Wer gerade vom Spiel zurückkommt, soll keinen leeren Hof sehen: dann alles auf einmal */
  _bauen() { this.bau ??= this._bau(); for (; ;) { if (!this.eilig && !takt.darf(this.ctx, 'klassentreffen', 3, 200)) return; const t = performance.now(), r = this.bau.next(); takt.nimm(this.ctx, performance.now() - t, 60); if (r.done) { this.bau = null; this.eilig = false; return; } if (!this.eilig) return; } },

  // --- Zeitvertreib ---
  /** Ball kommt bei p an */
  _fang(p) { const D = this.da; D.wer = p; D.flug = null; D.halt = 1.4 + random() * 2.6; D.ball.removeFromParent(); D.ball.position.set(0, 0, -.075); D.ball.rotation.set(0, 0, 0); p.p.hold(D.ball, 'right'); },
  /** Ball zum Nächsten: Werfen dauert einen Moment (.42 s), dann fliegt er im Bogen */
  _wurf() { const D = this.da, a = D.wer, l = Object.values(D.P).filter((p) => p.was === 'ball' && p !== a && p.z * a.z < 0), b = zieh(l); if (!b) return; a.kopf = atan2(a.x - b.x, a.z - b.z); a.p.play('throw', { once: true }); D.flug = { a, b, t: -.38, T: 1.05 + random() * .2 }; D.wer = null; b.p.lookAt?.(null); },
  _ball(dt) {
    const D = this.da, F = D.flug; if (!F) { if (!this.redet && (D.halt -= dt) < 0 && D.wer) this._wurf(); return; } F.t += dt; if (F.t < 0) return; const { a, b, T } = F;
    if (!F.los) { F.los = true; a.p.hold(null, 'right'); D.R.add(D.ball); const s = sin(a.h), c = cos(a.h); F.x = a.x + a.ox - s * .4 + c * .2; F.z = a.z + a.oz - c * .4 - s * .2; F.y = D.h(a.x, a.z) + 1.5; b.kopf = atan2(b.x - a.x, b.z - a.z); if (this.d < 40) this.ctx.audio.play('whoosh', { pos: this._v(F.x, F.y, F.z), vol: .2 }); }
    const k = min(1, F.t / T), zx = b.x + b.ox - sin(b.kopf) * .38, zz = b.z + b.oz - cos(b.kopf) * .38, zy = D.h(b.x, b.z) + 1.15, vy = (zy - F.y + G / 2 * T * T) / T; D.ball.position.set(F.x + (zx - F.x) * k, F.y + vy * F.t - G / 2 * F.t * F.t, F.z + (zz - F.z) * k); D.ball.rotation.x += dt * 9;
    if (k >= 1) { this._fang(b); if (this.d < 40) this.ctx.audio.play('ball', { pos: this._v(zx, zy, zz), vol: .22, rate: 1.2 }); }
  },
  _v(x, y, z) { const [X, Z] = welt(x, z); return new THREE.Vector3(X, this.y0 + y, Z); },
  /** Leute: atmen, trinken, reden, vor Fahrzeugen und vor dem Spieler zur Seite treten */
  _leute(dt) {
    const { ctx } = this, D = this.da, pl = ctx.player, v = pl.vehicle, S = v ?? pl, [sx, sz] = feld(S.pos.x, S.pos.z), vel = S.vel, tempo = vel ? hypot(vel.x, vel.z) : 0, r = v ? max(1.3, (v.dims?.l ?? 2) * .5 + .45) + min(1.6, tempo * .16) : .62, nah = this.d < 14, oben = abs(S.pos.y - this.y0) < 2.4;
    for (const id in D.P) {
      const q = D.P[id]; let zx = 0, zz = 0, dx = q.x + q.ox - sx, dz = q.z + q.oz - sz, d = hypot(dx, dz); if (oben && d < r + .25) { if (d < .05) { dx = 1; d = 1; } const k = max(0, r - d) + .02; zx = q.ox + dx / d * k * 1.6; zz = q.oz + dz / d * k * 1.6; const l = hypot(zx, zz); if (l > 3.2) { zx *= 3.2 / l; zz *= 3.2 / l; } if (d < r) { if (v && tempo > 3 && !(q.schreck > 0)) { q.schreck = 6; q.p.say(zieh(['Ey! Hier ist Pausenhof!', 'Langsam! Das ist ein Klassentreffen!', 'Mensch! Zebrastreifen gilt auch gefühlt!'])); } } }
      if (q.schreck > 0) q.schreck -= dt; const eng = d < r + .25 && oben, k = 1 - Math.exp(-(eng ? 9 : 1.6) * dt), ax = q.ox, az = q.oz; q.ox += (zx - q.ox) * k; q.oz += (zz - q.oz) * k; const g = hypot(q.ox - ax, q.oz - az) / max(dt, .001); q.p.setSpeed(g > .25 ? min(3.2, g) : 0);
      let ziel = q.kopf; if (this.redet || nah && q.was !== 'ball') ziel = atan2(-(sx - q.x - q.ox), -(sz - q.z - q.oz)); q.h += wrap(ziel - q.h) * (1 - Math.exp(-6 * dt)); if (nah !== q.blick) { q.blick = nah; q.p.lookAt?.(nah ? pl.object3d ?? pl.pos : null); }
      q.o.position.set(q.x + q.ox, D.h(q.x + q.ox, q.z + q.oz), q.z + q.oz); q.o.rotation.y = q.h; if (q.was === 'trinkt' && (q.uhr -= dt) < 0) { q.uhr = 6 + random() * 7; q.p.play(random() < .7 ? 'drink' : 'laugh', { once: true }); } q.p.update(dt);
    }
    if (this.d < 24 && !this.redet && !ctx.ui._sub && (this.wort = (this.wort ?? 4) - dt) < 0) { const [id, x] = HOF.plausch[this.nr = (this.nr + 1) % HOF.plausch.length]; D.P[id].p.say(x); D.P[id].p.play('talk', { once: true }); this.wort = 9 + random() * 5; }
  },

  // --- Rufen und fragen ---
  /** Marke über dem Hof, solange dich hier noch niemand gefragt hat */
  _marke(an) { if (an === !!this.markiert) return; this.markiert = an; this.ctx.ui.marker('klassentreffen', an ? { x: ORT.x, y: this.y0 + 3.2, z: ORT.z, label: { de: 'Klassentreffen' }, color: '#2f6b4a', icon: 'ball' } : null); },
  /** von weitem: einmal je Besuch der Stadt */
  _fern(dt, d) {
    const neu = !this.war && !(this.pause > 0) && d < FERN && !(this.ctx.save.get('flunky', {}).gefragt) && this.darf(16); this._marke(neu && d > FRAGE + 4); this.weit = neu && !this.gerufen && d > RUF + 6 ? (this.weit ?? 0) + dt : 0;
    if (this.weit < 1.6 || this.hallo || this.ctx.ui._sub) return; this.hallo = true; this.ctx.ui.subtitle(WER, { de: zieh(HOF.fern) }, 3600, { voice: false });
  },
  async fragen() {
    const { ctx } = this, { ui, player, save } = ctx, e = ctx.edition?.winter ? 'winter' : 'sommer', S = save.get('flunky', {}), F = this.da?.P.franzi; if (this.redet || !F) return false; this.redet = true; this.war = true; this.pause = PAUSE; ui.subtitle('', '');
    F.p.play('talk'); const x = this.gespielt || S.mal ? zieh(HOF.revanche) : S.gefragt ? zieh(HOF.wieder) : zieh(HOF.frage[e]); save.set('flunky', { ...S, gefragt: true }); let i = -1; try { i = await ui.dialog({ name: WER, portrait: LEUTE.franzi.o, voice: false, text: { de: x }, options: [HOF.ja, HOF.geld, HOF.nein].map((de) => ({ de })) }); } finally { this.redet = false; }
    if (this.da) F.p.play('idle'); if ((i === 0 || i === 1) && this.frei()) { ctx.minigames.start('flunky', { einsatz: i ? 10 : 0 }); return true; } if (i >= 0 && this.da) { ui.subtitle(WER, { de: zieh(HOF.spaeter) }, 3200, { voice: false }); F.p.play('shrug', { once: true }); } return false;
  },
  update(dt) {
    if (!this.an) return; const { ctx } = this, S = ctx.player.vehicle ?? ctx.player, p = S.pos, d = this.d = hypot(p.x - ORT.x, p.z - ORT.z); if (this.pause > 0) this.pause -= dt; if (d > RAUS) { this.war = this.gerufen = false; }
    if (d > WEG || !this.frei()) { if (this.da && !(performance.now() < this.blende)) this._weg(); return; } if (!this.da || this.bau) { if (d < NAH || this.bau) this._bauen(); if (!this.da?.fertig) return; }
    this.da.hof.update(ctx.time.now); this._ball(dt); this._leute(dt);
    if (this.redet) { const v = ctx.player.vehicle; if (v?.vel && v.kind !== 'boat') { const k = Math.exp(-4 * dt); v.vel.x *= k; v.vel.z *= k; } return; }
    this._fern(dt, d); if (this.war || this.pause > 0) return; const kann = this.darf();
    if (d < RUF && !this.gerufen && kann) { this.gerufen = true; const F = this.da.P.franzi; F.p.play('wave', { once: true }); F.kopf = atan2(-(feld(p.x, p.z)[0] - F.x), -(feld(p.x, p.z)[1] - F.z)); ctx.ui.subtitle(WER, { de: zieh(HOF.ruf[ctx.edition?.winter ? 'winter' : 'sommer']) }, 2600, { voice: false }); this.da.P.rico.p.play('wave', { once: true }); }
    this.stand = d < FRAGE && kann ? this.stand + dt : 0; if (this.stand > .35) { this.stand = 0; this.fragen(); }
  },
};
