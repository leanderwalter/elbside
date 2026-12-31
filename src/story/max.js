// Rocco: auf der Flucht vor Bolle, versteckt in der fremden Garage bei seinem Wagen (landmarks/amg.js). Er fährt, man fährt mit, holt an der Lünette den Sportwagen und tritt auf dem Parkplatz am Einkaufspark gegen ihn an.
//   ruhe       Rocco lehnt in der Garage. Klopfen am Tor, das Tor knacken oder hineingehen: Dialog, einmal je Besuch. Wer nur den Wagen will, nimmt ihn einfach.
//   ein        Tor auf, Rocco setzt sich ans Steuer und wartet auf den Beifahrer
//   mitfahrt   auf dem kürzesten Weg zur Lünette: Gustav-Adolf-Straße, einmal rechts ab (max-fahrt.js), Rocco erklärt den Plan. Überspringen geht jederzeit
//   garage     Rocco wartet am Straßenrand, man holt den Reformator aus der rechten Garage (landmarks/garage.js)
//   folgen     hinter Rocco her zum Platz: Er passt sein Tempo an, unterwegs kommt einmal Bolle (traffic.police.gemeldet)
//   start      Aufstellen, 3-2-1     rennen   drei Runden, acht Tore, eins gegen eins (max-gegner.js)     ende   Geld, noch mal oder Abschied; Rocco fährt winkend davon
// Kein Kapitel und kein Auftrag: Beginnt so etwas (oder Spiel, Arbeit, Flug), räumt _ende() alles ab. ctx.max = { aktiv, phase, frei(), anbieten(), starte(), absetzen(), m: laufende Fahrt { a: Wagen von Rocco, v: Wagen des Spielers } }
import * as THREE from 'three';
import { t } from '../core/i18n.js';
import { typ } from '../ui/menu.js';
import { ORT, F } from '../landmarks/lib-amg.js';
import { ORT as LUE, F as LF } from '../landmarks/lib-garage.js';
import { MAX, PUBLIKUM, TEXTE as T, WER } from './max-texte.js';
import { Kurs, PLATZ, RUNDEN, TORE } from './max-kurs.js';
import { Rivale } from './max-gegner.js';
import { Weg, Fahrer } from './max-fahrt.js';

const { hypot, min, max, abs, PI, sin, cos, atan2, floor, round } = Math, wait = (ms) => new Promise((r) => setTimeout(r, ms)), wrap = (a) => a - 2 * PI * round(a / (2 * PI)), GOLD = '#d9a441';
/** Garagenmaß in Weltmaß: x zum Haus, z in die Garage hinein */
const lage = (O) => { const c = cos(O.rot), s = sin(O.rot); return (x, z) => [O.x + x * c + z * s, O.z - x * s + z * c]; }, welt = lage(ORT), weltL = lage(LUE), tiefL = (p) => (p.x - LUE.x) * sin(LUE.rot) + (p.z - LUE.z) * cos(LUE.rot), querL = (p) => (p.x - LUE.x) * cos(LUE.rot) - (p.z - LUE.z) * sin(LUE.rot);
const HIER = { x: 0, z: 0, h: 0 }, ECKE = [1.85, 2.5], AMG = 'amg', SPORT = 'reformator', LOHN = [[25, 9], [14, 6]];
/** Aufstellung: Meter vor der Startlinie, quer */
const SEIN = { s: -7, d: -2.6 }, MEIN = { s: -7, d: 2.6 }, STARTPLATZ = { x: 556, z: -1652 };
/** Kanten im Straßennetz: Gustav-Adolf-Straße nach Osten, rechts in An der Lünette bis hinter die Einfahrt von Nummer 18; dann zum Platz */
const BLOCK = [4278, 2922], ZUFAHRT = 2390, EINFAHRT = [[587, -1637], [577, -1634], [569, -1645]], WARTET = 12;
const NUR = (id) => /^(max|karte:ziel)/.test(id), ART = { icon: 'person' }, TITEL = { de: 'Rocco auf der Flucht' };

class MaxSpiel {
  constructor(ctx) {
    this.ctx = ctx; this.m = null; this.p = null; this.nr = {}; this.v3 = new THREE.Vector3(); this.pr = { prog: 0, s: 0, d: 0, v: 0 }; const { bus } = ctx;
    for (const e of ['minigame:start', 'story:start', 'mission:start', 'job:start']) bus.on(e, () => this._ende('anderes'));
    bus.on('player:enter', ({ v }) => this._rein(v)); bus.on('player:exit', ({ v }) => this._raus(v)); bus.on('police:end', (e) => this._bolle(e)); bus.on('vehicle:crash', (e) => this._stoss(e)); bus.on('money', (e) => this._strafe(e)); bus.once('ready', () => this._bereit());
  }
  get aktiv() { return !!this.m; }
  get phase() { return this.m?.phase ?? 'ruhe'; }
  _belegt() { const { minigames: M, story: S, missionen: A, jobs: J, fluege: L } = this.ctx; return !!(M?.active || S?.active || A?.lauf || J?.active || L?.aktiv); }
  frei() { const { ui, traffic } = this.ctx; return !this._belegt() && !ui.imFilm?.() && !traffic?.riding && !this.m; }
  /** Sprüche der Reihe nach, damit sich nichts sofort wiederholt */
  _zieh(k) { const l = T[k]; if (!Array.isArray(l)) return l; const i = this.nr[k] ?? floor(Math.random() * l.length); this.nr[k] = (i + 1) % l.length; return l[i]; }
  sage(k, o) { return this.sageText(this._zieh(k), o); }
  sageText(de, o = {}) { const ms = max(2600, de.length * 62); this.p?.speak?.(min(4.5, de.length / 16)); if (this.m) { this.m.still = 9; this.m.redetBis = this.ctx.time.now + ms / 1000; } return this.ctx.ui.subtitle(WER, { de }, ms, { voice: false, ...o }); }

  // --- Treffpunkt ---
  _bereit() {
    const { ctx } = this, { interact, map } = ctx; if (ctx.query.has('nomax')) return; const da = () => this.frei() && this.fort !== 'weg' && !!ctx.amg && !ctx.amg.knack && !ctx.player.vehicle, [x, z] = welt(0, -1.5), [a, b] = welt(ECKE[0] - .5, ECKE[1] - .2);
    interact?.add?.({ x, y: F, z, r: 3.2, key: 'talk', prio: 2, label: { de: 'Bei Rocco klopfen' }, enabled: () => da() && ctx.amg.offen === 0 && !ctx.amg.ziel && !ctx.amg.innen(ctx.player.pos), action: () => this.anbieten(false) });
    interact?.add?.({ x: a, y: F, z: b, r: 4, key: 'talk', prio: 2, label: { de: 'Mit Rocco reden' }, enabled: () => da() && !!this.p?.object3d.visible && (ctx.amg.offen > .6 || ctx.amg.innen(ctx.player.pos)), action: () => this.anbieten(true) });
    this.tuer = { x: 1e6, y: F, z: 1e6, r: 3.4, key: 'use', prio: 5, label: { de: 'Bei Rocco einsteigen' }, enabled: () => this.m?.phase === 'ein' && !!this.m.sitzt && !ctx.player.vehicle && !ctx.player.entering, action: () => this._zusteigen() }; interact?.add?.(this.tuer);
    const [mx, mz] = welt(7, 5); map?.add?.({ id: 'max:karte', art: 'auftrag', was: 'Auftrag', x: mx, z: mz, name: 'Rocco', icon: 'person', rang: .5, text: { de: 'Lederjacke, Pilotenbrille, wird von Bolle gesucht und wohnt so lange in einer Garage. Fahr bei ihm mit, hol dir an der Lünette den Sportwagen und schlag ihn auf dem Parkplatz.' }, da: () => this.frei(), tu: () => { const [u, w] = welt(0, -3.5); map.close(); map.setRoute(u, w, { label: 'Rocco', eigen: true }); }, tuName: 'Weg zeigen' }); this._menue();
  }
  /** Rocco steht nur da, wenn jemand in der Nähe ist */
  _figur() { if (this.p) return this.p; const p = this.p = this.ctx.people.make(MAX), o = p.object3d; if (!o.parent) this.ctx.scene.add(o); o.visible = false; return p; }
  _weg() { if (!this.p) return; this.p.object3d.removeFromParent(); this.p.dispose?.(); this.p = null; }
  _hin(x, z, h) { const o = this.p.object3d; if (o.parent !== this.ctx.scene) this.ctx.scene.add(o); o.position.set(x, F, z); o.rotation.set(0, h, 0); o.visible = true; }
  _ruhe(dt) {
    const { ctx } = this, { player, amg } = ctx, p = player?.pos; if (!p) return; const d = hypot(p.x - ORT.x, p.z - ORT.z), frei = this.frei(), pv = player.vehicle; this._marke(frei && !this.fort && !(d < 9 && this.p?.object3d.visible));
    if (this.fort) { if (d > 90) { this.fort = false; this.neu = true; this._weg(); } else { this.p?.update(dt); return; } } // gerade ohne ihn weggefahren
    if (this.neu && d < 75 && amg?.offen === 0 && pv?.type !== AMG) { this.neu = amg.geklaut = false; if (!amg.drin().length) amg.weg = -1; } // wiedergekommen: Es steht wieder alles bereit
    if (!frei || !amg || d > 60) { if (this.p && (d > 75 || !frei)) this._weg(); if (d > 40) this.besuch = false; return; }
    if (!this.p) { this._figur(); this._hin(...welt(...ECKE), ORT.rot + PI * .32); this.p.play('lean'); if (!this.p.lookAt) return; } const o = this.p.object3d; o.visible = amg.offen > 0 || amg.innen(p) || !!amg.ziel; if (!o.visible) { if (d > 14) this.besuch = false; return; }
    if (d < 9 && !this.blick) { this.blick = true; this.p.lookAt?.(player.object3d ?? p); } else if (d > 11 && this.blick) { this.blick = false; this.p.lookAt?.(null); } this.p.update(dt);
    if (!pv && !this.besuch && !this.redet && !amg.knack && !player.entering && !ctx.ui.isOpen?.() && (amg.innen(p) || amg.offen > .9 && d < 4.5)) { this.besuch = true; this.wart = max(.7, amg.tat >= 0 ? 5.3 - amg.tat : 0); /* nach dem Aufbrechen erst die Dame am Fenster ausreden lassen */ } if (this.wart > 0 && (this.wart -= dt) <= 0 && !pv && !player.entering && d < 12) this.anbieten(true);
  }
  _marke(an) { if (an === this.markeAn) return; this.markeAn = an; const [x, z] = welt(1.9, -.6); /* neben dem Tor und so niedrig, dass man sie auch davor noch sieht */ this.ctx.ui.marker('max', an ? { x, y: F + 2.75, z, label: { de: 'Rocco' }, icon: 'person', color: GOLD, edge: false, max: 330 } : null); }
  async anbieten(drin) {
    if (this.redet || !this.frei() || this.ctx.ui.isOpen?.()) return false; this.redet = true; this.besuch = true; try {
      if (!this._wagen(true)) { this.p?.play('talk', { once: true }); this.sage('ohne'); return false; } const mal = this.ctx.save.get('max', {})?.mal ?? 0; this.p?.play('talk'); const i = await this.ctx.ui.dialog({ name: WER, portrait: MAX, voice: false, text: (mal ? T.wieder : drin ? T.drin : T.klopf).map((de) => ({ de })), options: T.wahl.map((de) => ({ de })) }); if (i !== 0) { this.p?.play('lean'); if (i === 1 && this.frei()) this.sage('spaeter'); return false; } return this.starte();
    } finally { this.redet = false; }
  }
  /** Der Wagen von Rocco: der in der Garage, sonst einer in der Einfahrt; kürzlich geklaut = keiner. nur: bloß nachsehen */
  _wagen(nur = false) {
    const { amg, time } = this.ctx, gut = (v) => v && !v.removed && !v.sinking && v.type === AMG; let v = amg?.drin().find(gut); if (!amg) return null; if (!v && amg.offen === 0) { amg.bestuecken(); v = amg.drin().find(gut); }
    v ??= amg.wagen().find((q) => gut(q) && hypot(q.pos.x - ORT.x, q.pos.z - ORT.z) < 26); if (!v && (amg.weg < 0 || time.now - amg.weg > 200)) { if (nur) return true; const [x, z] = welt(0, 3.95); v = this.ctx.vehicles.spawn(AMG, x, z, ORT.rot, { y: F }); } if (!nur && v?.health < 60) v.repair(); return v ?? null;
  }
  starte() {
    const { ctx } = this, { amg, ui, traffic, player } = ctx; if (!this.frei() || !amg) return false; const a = this._wagen(); if (!a) { this.sage('ohne'); return false; } this._marke(false); if (this.abfahrt) this._abfahrtEnde(); this._figur(); if (!this.p.object3d.visible) this._hin(...welt(...ECKE), ORT.rot);
    this.m = { phase: 'ein', a, v: null, t: 0, zu: 0, still: 8, allein: 0, polizei: 0, gut: { x: LUE.x, z: LUE.z, h: 0, y: LF }, gutT: 0, heil: 0, raeum: [], F: new Fahrer(ctx, a) }; const m = this.m; this.fort = false; m.F.stoss = () => this._gerammt(); m.F.hupe = () => { if (m.phase === 'folgen' || m.phase === 'mitfahrt') this._melde('weg_da', 9); }; a.enterable = a.takeable = false; a.owned = false; a.driver = null; a.lightMode = a.blink = undefined;
    if (traffic) { traffic.spiel = .28; /* fast freie Bahn, sonst zieht sich die Mitfahrt */ m.sp = { x: a.pos.x, z: a.pos.z, r: 30 }; if (traffic.sperre) m.raeum.push(traffic.sperre(m.sp)); } { const q = this._zumPlatz().ort(0, .3, {}); this._parkfrei((x, z) => hypot(q.x - x, q.z - z) < 10); for (const v of [...ctx.vehicles.list]) if (v !== a && v !== player.vehicle && !v.driver && v.dims && hypot(v.pos.x - q.x, v.pos.z - q.z) < 7) { if (v.mine || v.owned || v === ctx.vehicles.own) { const [x, z] = weltL(0, -5); v.place(x, z, LUE.rot); } else this._entferne(v); } this._bahnFrei(); } // Parkplatz für Rocco an der Lünette
    if (amg.offen === 0 && amg.innen(a.pos)) amg.auf(true); const o = this.p.object3d; ui.nurMarken = NUR; m.von = { x: o.position.x, z: o.position.z }; this.p.lookAt?.(null); ui.objective({ de: 'Steig bei Rocco ein, Beifahrerseite' }, { title: TITEL }); this._sportwagen(); return true;
  }
  /** Fuß vor Fuß zur Fahrertür, dann ans Steuer */
  _einsteigen(dt) {
    const { m } = this, { a, von } = m, o = this.p.object3d, s = sin(a.heading), c = cos(a.heading), z0 = a.seat?.z ?? 0, tx = a.pos.x - c * 1.42 + s * z0, tz = a.pos.z + s * 1.42 + c * z0, A = this.ctx.amg; if (!m.tuer && A?.ziel && A.offen < .6 && A.innen(a.pos)) { this.p.update(dt); return; } /* erst sehen, dann einsteigen */
    m.punkte ??= this._umWagen(von, tx, tz, a); if (!m.zu) { this.p.play('walk'); this.p.setSpeed?.(1.7); m.i = 0; } m.zu += dt; const P = m.punkte; let rest = 1.7 * dt; while (rest > 0 && m.i < P.length) { const q = P[m.i], dx = q[0] - o.position.x, dz = q[1] - o.position.z, d = hypot(dx, dz); if (d <= rest) { o.position.x = q[0]; o.position.z = q[1]; m.i++; rest -= d; } else { o.position.x += dx / d * rest; o.position.z += dz / d * rest; o.rotation.y += wrap(atan2(-dx, -dz) - o.rotation.y) * min(1, dt * 12); rest = 0; } }
    if (m.i >= P.length) { if (!m.tuer) { m.tuer = m.zu; this.ctx.audio?.play?.('door', { pos: a.pos, vol: .6 }); this.p.setSpeed?.(0); this.p.play('drive'); } const k = min(1, (m.zu - m.tuer) / .55), q = this.v3.copy(this._sitz(a)).applyMatrix4(a.object3d.matrixWorld); o.position.set(tx, a.pos.y, tz).lerp(q, k * k * (3 - 2 * k)); o.rotation.set(0, a.heading, 0); if (k >= 1) { this._ansSteuer(a, this.p); m.sitzt = true; a.driver = 'npc'; a.wake?.(); this.sage('steigt'); this._tuerort(); } } this.p.update(dt);
  }
  /** Weg um den Wagen herum: über Bug oder Heck, was kürzer ist */
  _umWagen(von, tx, tz, a) { const s = sin(a.heading), c = cos(a.heading), dx = von.x - a.pos.x, dz = von.z - a.pos.z, q = dx * c - dz * s, r = dx * s + dz * c, l = a.dims.l / 2 + .5, w = a.dims.w / 2 + .45, W = (x, z) => [a.pos.x + c * x + s * z, a.pos.z - s * x + c * z], P = []; if (q > 0) { const e = r < 1.5 ? -1 : 1, k = this.ctx.amg?.innen(a.pos) ? -1 : e; /* in der Garage ist hinten zu wenig Platz */ P.push(W(w, k * (l - .3)), W(w * .5, k * l), W(-w * .5, k * l), W(-w, k * (l - .3))); } P.push([tx, tz]); return P; }
  /** Hüfte auf dem Sitz: 'drive' sitzt .3 über dem Ursprung */
  _sitz(v) { const S = v.seat ?? { x: -.39, y: .42, z: 0 }; return this.sz ??= new THREE.Vector3(S.x, S.y - .36, S.z); }
  _ansSteuer(v, p) { const o = p.object3d; v.object3d.add(o); o.position.copy(this._sitz(v)); o.rotation.set(0, 0, 0); o.visible = true; p.play('drive'); v.person = p; v.showDriver = false; }
  _tuerort() { const { m } = this, { a } = m, c = cos(a.heading), s = sin(a.heading); this.tuer.x = a.pos.x + c * 1.35; this.tuer.z = a.pos.z - s * 1.35; this.tuer.y = a.pos.y; this.ctx.ui.marker('max:auto', { x: this.tuer.x, y: a.pos.y + 1.9, z: this.tuer.z, label: { de: 'Einsteigen' }, icon: 'auto', color: GOLD }); }
  /** Spiegelbild des Fahrersitzes */
  _rechts(v) { return new THREE.Vector3(-(v.seat?.x ?? -.39), v.seat?.y ?? .42, v.seat?.z ?? 0); }
  _zusteigen() { const { m } = this, { a } = m, { player } = this.ctx; m.sitz0 ??= a.seat; a.seat = this._rechts({ seat: m.sitz0 }); a.enterable = undefined; a.driver = null; m.steigt = 4; player._greif(a); }
  /** Der Spieler sitzt: Er ist Fahrgast wie im Taxi (traffic.riding), am Steuer bleibt Rocco */
  _platzNehmen() {
    const { m, ctx } = this, { a } = m, { traffic, player, vehicles: V } = ctx, S = a.seat; a.seat = m.sitz0; a.enterable = false; a.exitable = false; a.driver = 'npc'; a.owned = false; traffic.riding = { car: { v: a, off: false, fest: true, l: a.dims.l }, art: 'max', platz: new THREE.Vector3(S.x, S.y - .58, S.z + .1) }; player.person?.play?.('sit'); player.setVisible?.(true);
    const R = V.wheelMesh; if (R?.parent === a.object3d) { this.rad = R.clone(); a.object3d.add(this.rad); R.removeFromParent(); } m.phase = 'mitfahrt'; m.t = 0; m.redeT = .6; m.redeI = 0; ctx.ui.marker('max:auto', null); ctx.ui.objective({ de: 'Mitfahren und zuhören' }, { title: TITEL }); ctx.traffic.police?.stop?.(); if (ctx.traffic.police) ctx.traffic.police.anruf = 0;
    m.F.auf(this._block()); m.F.zs = 0; this._sportwagen();
  }
  _aussteigen(sofort) { const { m, ctx } = this, { a } = m, { traffic, player } = ctx; if (traffic?.riding?.car?.v === a) traffic.riding = null; a.exitable = undefined; if (player.vehicle === a) { a.seat = this._rechts({ seat: m.sitz0 ?? a.seat }); player.exit(true, !!sofort); player.person?.play?.('idle'); } if (m.sitz0) a.seat = m.sitz0; a.driver = 'npc'; }

  // --- Wege ---
  _netz() { return this.ctx.traffic.net; }
  _haltS() { const N = this._netz(), L = N.lane(BLOCK.at(-1), 0); return min(L.len - 12, N.project(L, ...weltL(0, -5)).s + WARTET); }
  _block() { const N = this._netz(), L = N.lane(BLOCK[0], 0); return this.wegB ??= new Weg(this.ctx, { vor: [welt(0, 3.95), welt(0, 0), welt(0, -3.5)], kanten: BLOCK, von: N.project(L, ...welt(0, -6)).s + 8, bis: this._haltS(), y: F, vmax: 17, flott: 2.1, mind: 14, quer: 6.4 }); }
  _zumPlatz() { const N = this._netz(); return this.wegP ??= new Weg(this.ctx, { kanten: N.route(BLOCK.at(-1), ZUFAHRT), von: this._haltS(), bis: N.lane(ZUFAHRT, 0).len - 3, nach: EINFAHRT, vmax: 18, flott: 1.7, quer: 5.4 }); }

  // --- Mitfahrt ---
  _mitfahrt(dt) {
    const { m, ctx } = this, { ui, input, amg } = ctx, { F: f } = m, w = f.weg; m.t += dt; if (ctx.player.vehicle !== m.a && !m.laedt) return void this._ende('raus'); const los = m.t > .9 && (amg.offen > .97 || !amg.innen(m.a.pos)); f.rand = f.s > w.len - 45 ? .28 : 0; f.update(dt, { v: 1.32, gas: 7.5, halt: los ? w.len : 0, max: los ? 40 : 0 });
    if (m.redeI < T.mitfahrt.length && (m.redeT -= dt) <= 0 && !ui.isOpen?.()) { const de = T.mitfahrt[m.redeI++]; this.sageText(de); m.redeT = max(2.6, de.length * .062) + .5; if (Math.random() < .5) this.p?.lookAt?.(null); }
    ui.prompt('max:auf', m.t > 1.2 && !m.laedt ? { de: 'Überspringen' } : null, { key: 'skip', label: { de: 'Überspringen' } }); if (m.t > 1.2 && !m.laedt && input.pressed('skip')) { input.eat('skip'); return void this._spring(); } if (!m.gleich && w.len - f.s < 40) { m.gleich = true; if (m.redeI >= T.mitfahrt.length) this.sage('gleich'); }
    if (f.s > w.len - .6 && f.u < .05 && !m.laedt) this._angekommen();
  }
  /** Mitfahrt überspringen: Bild kurz dunkel, der Wagen steht an der Lünette */
  async _spring() { const { m, ctx } = this, { ui } = ctx; m.laedt = true; ui.prompt('max:auf', null); await ui.fade(true, 260); if (this.m === m) { const w = m.F.weg; m.F.auf(w, w.len); m.F.d = m.F.zd = .28; m.F._setz(0); m.a.kin?.(0); ui.subtitle(null, ''); this._angekommen(); ctx.cam?.snap?.(true); } m.laedt = false; ui.fade(false, 300); }
  _angekommen() {
    const { m, ctx } = this, { ui } = ctx; m.phase = 'garage'; m.t = 0; m.hinweis = 16; ui.prompt('max:auf', null); this._sportwagen(); this._aussteigen(); const [x, z] = weltL(0, -.6), q = ctx.player.pos; if (ctx.cam) ctx.cam.yaw = atan2(q.x - x, q.z - z); /* Blick zur Garage */ ui.objective({ de: 'Hol den Sportwagen aus der rechten Garage' }, { title: TITEL }); ui.marker('max:ziel', { x, y: LF + 3, z, label: { de: 'Sportwagen' }, icon: 'auto', color: GOLD }); m.a.lightMode = 'on'; this.sage('halt', { sofort: true });
  }
  /** In der Garage an der Lünette muss ein heiler Sportwagen stehen, egal, wo der letzte geblieben ist */
  _sportwagen() {
    const { ctx } = this, { garage: G, vehicles: V, player } = ctx; if (!G || !V.types?.[SPORT]) return; const L = G.wagen().filter((q) => !q.removed && q !== player.vehicle), [x, z] = weltL(0, 3.12); let v = G.drin().find((q) => q.type === SPORT) ?? L.find((q) => q.owned) ?? L[0];
    for (const q of [...V.list]) { if (q === v || q === player.vehicle || q === this.m?.a || q.driver || !q.dims || abs(q.pos.y - LF) > 3) continue; const a = tiefL(q.pos); if (a < -5.5 || a > 7.5 || abs(querL(q.pos)) > (a > 0 ? 3 : 1.6 + q.dims.w / 2)) continue; if (q.mine || q.owned || q === V.own) { const N = this._netz(), M = N.lane(2923, 0) /* andere Straßenseite, auf dieser hält Rocco */, s = N.project(M, ...weltL(0, -5)).s + 16, o = N.at(M, s, {}), h = N.angle(M, s); q.place(o.x + cos(h) * .75, o.z - sin(h) * .75, h); } else this._entferne(q); } // Einfahrt frei: Eigenes an den Rand, Fremdes weg
    if (!v) v = V.spawn(SPORT, x, z, LUE.rot, { y: LF, seed: 1517 }); if (!v) return; if (!G.innen(v.pos) || v.health < 60 || (v.U && v.U.y < .6)) { v.repair(); v.kinematic = false; v.place(x, z, LUE.rot, LF); } v.gefahren = true; v.sleep?.(); if (this.m) this.m.neu = v;
  }
  _entferne(v) { const { vehicles: V } = this.ctx, s = v.slot; V.remove(v); if (s) { s.v = null; V.parking?.slots?.delete(s.key); } }
  /** weitere Stellen, an denen niemand parken soll, solange die Mission läuft */
  _parkfrei(fn) { const P = this.ctx.vehicles.parking, { m } = this; if (!P?.clear) return; const alt = P.clear, neu = P.clear = function (x, z, ...r) { return !fn(x, z) && alt.call(this, x, z, ...r); }; m.raeum.push(() => { if (P.clear === neu) { delete P.clear; if (P.clear !== alt) P.clear = alt; } }); }

  /** Auf der Spur für die Mitfahrt parkt niemand: Was dort schon steht, verschwindet, solange es keiner sieht. Am anderen Rand bleibt alles */
  _bahnFrei() {
    const { vehicles: V, camera: c, player } = this.ctx, B = this._block(), blick = this.v3.set(0, 0, -1).applyQuaternion(c.quaternion), im = (x, z) => { if (x < -80 || x > 260 || z < -1020 || z > -850) return false; const q = B.nah(x, z); return q.ab < 6 && q.s > 12 && abs(q.d) < 2.5; }; this._parkfrei(im);
    for (const v of [...V.list]) { if (v === this.m.a || v === player.vehicle || v.driver || v.mine || v.owned || v === V.own || !v.dims || !v.slot || !im(v.pos.x, v.pos.z)) continue; const dx = v.pos.x - c.position.x, dz = v.pos.z - c.position.z; if (dx * blick.x + dz * blick.z < 0 || hypot(dx, dz) > 60) this._entferne(v); }
  }

  // --- An der Lünette ---
  _garage(dt) {
    const { m, ctx } = this, { player, ui, garage: G } = ctx, p = player.pos, d = hypot(p.x - LUE.x, p.z - LUE.z), v = player.vehicle; m.t += dt; m.F.update(dt, { halt: m.F.s, max: 0 }); if (d > 170 || m.t > 420) return this._ende('allein');
    if ((m.sucht = (m.sucht ?? 2) - dt) <= 0) { m.sucht = 2; if (!v && !G?.wagen().some((q) => !q.removed && q.health > 25 && !q.sinking && hypot(q.pos.x - LUE.x, q.pos.z - LUE.z) < 60)) this._sportwagen(); }
    if (!v && (m.hinweis -= dt) <= 0 && !ui.isOpen?.()) { m.hinweis = 17; this.sage(d > 45 ? 'draussen' : 'warte'); }
    if (v && v === m.v) { const a = tiefL(v.pos); if (a < -4.4 /* ganz aus dem Tor; die nahe Spur, auf der Rocco hält, beginnt schon bei 5 m */ || a < -3.4 && abs(v.speed) > 3 || hypot(v.pos.x - LUE.x, v.pos.z - LUE.z) > 12) this._losfahren(); }
  }
  _losfahren() { const { m, ctx } = this; m.phase = 'folgen'; m.t = 0; m.ps = 0; if (ctx.traffic) ctx.traffic.spiel = .38; /* noch etwas leerer, damit niemand dazwischensteht */ m.warten = m.fern = 0; m.a.lightMode = undefined; const w = this._zumPlatz(); m.F.auf(w); m.F.rand = 0; this.sage('folge', { sofort: true }); this._ziel(); }

  // --- Hinterher ---
  _rein(v) {
    const { m, ctx } = this; if (!m) { if (v?.type === AMG && this.p?.object3d.visible && ctx.amg?.innen(v.pos) && this.frei()) { this.fort = 'klau'; this.p.play('wave', { once: true }); this.sage('geklaut', { sofort: true }); } return; }
    if (v === m.a) { if (m.phase === 'ein') m.jetzt = true; return; } if (!['garage', 'folgen'].includes(m.phase)) return;
    if (v.type === SPORT) { const neu = m.v !== v; m.v = v; m.allein = 0; m.zeig = false; m.gut.x = v.pos.x; m.gut.z = v.pos.z; m.gut.h = v.heading; m.gut.y = v.pos.y; if (m.phase === 'garage') { ctx.ui.marker('max:ziel', null); ctx.ui.objective({ de: 'Raus aus der Garage und hinter Rocco her' }, { title: TITEL }); if (neu) this.sage('wagen'); } else this._ziel(); } else if (m.phase === 'garage') this.sage('falsch');
  }
  _raus(v) { const { m } = this; if (!m || v !== m.v || m.weg || m.laedt) return; if (m.phase === 'rennen' || m.phase === 'start') this._rennenAus(); if (m.phase === 'folgen') { m.allein = .01; this.sage('draussen'); this.ctx.ui.objective({ de: 'Zurück in den Sportwagen' }, { title: TITEL }); } }
  _ziel() { const { ui, map } = this.ctx, { m } = this; ui.objective({ de: m.amPlatz ? 'Zum Startbogen' : m.polizei === 3 ? 'Bolle abhängen: Bleib an Rocco dran' : 'Fahr Rocco hinterher' }, { title: TITEL }); m.auto = null; map.setRoute(STARTPLATZ.x, STARTPLATZ.z, { label: PLATZ.name, punkte: [...this._zumPlatz().punkte(), STARTPLATZ] }); }
  /** Marke über Rocco; sie fährt mit, darum wird nur der Eintrag verschoben */
  _markeMax() { const { ui } = this.ctx, { m } = this, p = m.a.pos; if (!m.auto || !ui.markers.has('max:auto')) { ui.marker('max:auto', { x: p.x, y: p.y + 2.2, z: p.z, label: { de: 'Rocco' }, icon: 'auto', color: GOLD }); m.auto = ui.markers.get('max:auto'); } if (m.auto) { m.auto.x = p.x; m.auto.y = p.y + 2.2; m.auto.z = p.z; } }
  _melde(k, abstand) { const { m } = this, n = this.ctx.time.now; if (!m || n < (m.redetBis ?? 0) || n < (m[k + 'T'] ?? 0)) return false; m[k + 'T'] = n + abstand; this.sage(k); return true; }
  _gerammt() { const { m } = this; if (!m || m.phase !== 'folgen') return; this._melde('gerammt', 14); }
  _folgen(dt) {
    const { m, ctx } = this, { ui, player, traffic } = ctx, { F: f, a, v } = m, w = f.weg, P = traffic?.police, drin = player.vehicle === v; m.t += dt; const q = w.nah(v.pos.x, v.pos.z, m.ps, 120, 260); if (q.ab < 45) { m.ps = q.s; m.ab = 0; } else m.ab = q.ab;
    const luft = hypot(v.pos.x - a.pos.x, v.pos.z - a.pos.z), vor = m.ab ? luft : f.s - m.ps, u = abs(v.speed), hetzt = m.polizei === 3; m.ut = (m.ut ?? u) + (u - (m.ut ?? u)) * min(1, dt * .9); this._markeMax(); if (luft > 1100) return this._ende('fern');
    // Tempo: Wer zurückfällt, auf den wird gewartet, wer drängelt, scheucht ihn
    let fak = 1, deckel = 40, halt = w.len; if (!m.steht && (vor > (hetzt ? 120 : 85) || !drin && luft > 25 || m.ab > 70)) { m.steht = f.s + f.u * f.u / 7 + 6; while (m.steht < w.len - 1 && !w.steht(m.steht)) m.steht += 4; m.warteT = 0; } else if (m.steht && drin && (vor < 34 || vor < 60 && u > 8 && !m.ab) && !(m.ab > 45)) { m.steht = 0; if (m.warteT > 3) this._melde('wieder_da', 12); f.warn = false; a.blink = 0; }
    if (m.steht) { halt = min(w.len, m.steht); if (f.u < 1) { f.warn = true; a.blink = 2; if ((m.warteT += dt) > 2.5) this._melde('zurueck', 16); } } else if (vor > 28) { fak = .95; deckel = max(vor < 60 ? 9 : 5, m.ut + (hetzt ? 66 - vor : 48 - vor) * .2); /* er passt sich an, statt vorzufahren und zu warten */ } else if (vor < 6) { fak = 1.4; deckel = 30; } else if (vor < 13) { fak = 1.22; if (u > 9 && (m.klebt = (m.klebt ?? 0) + dt) > 4) { m.klebt = 0; this._melde('draengelt', 26); } } else m.klebt = 0; if (hetzt && !m.steht) fak = max(fak, 1.18); f.update(dt, { v: fak, max: deckel, halt, gas: hetzt || vor < 13 ? 7 : 5 });
    const zeigt = vor > 55 && drin; if (zeigt || m.hudA) { if ((m.hudT = (m.hudT ?? 0) - dt) <= 0) { m.hudT = .3; ui.hud('max', zeigt ? [{ label: { de: m.steht ? 'Rocco wartet' : 'Rocco ist voraus' }, value: `${round(vor / 5) * 5} m` }] : null); m.hudA = zeigt; } }
    if (drin) this._verfolgung(dt, f, vor, u); if (drin && !P?.active && (m.still -= dt) <= 0 && u > 4 && vor < 60 && !ui.isOpen?.()) { if (this.ctx.time.now > (m.redetBis ?? 0) && (m.plausch ?? 0) < T.fahrt.length) { m.plausch = (m.plausch ?? 0) + 1; this.sage('fahrt'); } m.still = 17; /* jeden Spruch höchstens einmal je Fahrt */ }
    const bis = hypot(v.pos.x - STARTPLATZ.x, v.pos.z - STARTPLATZ.z); if (!m.kurs && min(bis, w.len - f.s) < 170) this._aufbau(); if (!m.amPlatz && f.s > w.len - 1 && bis > 30) { m.amPlatz = true; this._ziel(); } if (drin && !m.laedt && ctx.world.near && !ui.isOpen?.() && (bis < 24 || bis < 42 && f.s > w.len - 12) && u < 30) this._platz();
  }
  /** Einmal Bolle, auf der langen Geraden. Wer an Rocco dranbleibt, hängt ihn nach gut einer Viertelminute ab */
  _verfolgung(dt, f, vor, u) {
    const { m } = this, P = this.ctx.traffic?.police; if (!P) return; if (m.polizei !== 2 && m.polizei !== 3) { P.ruhe = max(P.ruhe, 3); if (P.active) P.stop(); }
    if (m.polizei === 0 && f.s > 470 && f.s < 1250 && vor < 70 && u > 5) { m.polizei = 2; m.jagdT = m.rufT = 0; P.gemeldet?.('einbruch', 1.5); } if (m.polizei === 2) { m.rufT += dt; if (P.active) { m.polizei = 3; P.locker = true; this.sage('jagd', { sofort: true }); this._aufgabe('Bolle abhängen: Bleib an Rocco dran'); } else if (m.rufT > 22 || f.weg.len - f.s < 420) { m.polizei = 4; P.anruf = 0; } }
    if (m.polizei === 3 && P.active) { if (u > 7 && vor < 90) m.jagdT += dt; if (m.jagdT > 7 && !m.zweit) { m.zweit = true; this._melde('jagd2', 5); } if (P.phase === 'jagd' && (m.jagdT > 16 || f.weg.len - f.s < 220)) P.entkommen(); }
  }
  _bolle(e) { const { m } = this; if (!m || m.phase !== 'folgen' || m.polizei !== 3) return; m.polizei = 4; this._aufgabe('Fahr Rocco hinterher'); if (e?.art === 'entkommen') this.sage('weg', { sofort: true }); else if (e?.art === 'strafe') this.sage('gefasst'); }
  _aufgabe(de) { this.ctx.ui.objective({ de }, { title: TITEL }); }
  /** Strafzettel während der Flucht gehen auf Rocco, sonst wäre das Preisgeld gleich wieder weg */
  _strafe({ delta, why }) { const { m, ctx } = this; if (!(delta < 0) || !m || !m.polizei || !/Bolle/.test(why?.de ?? '') || (m.zettel = (m.zettel ?? 0) + 1) > 2) return; setTimeout(() => { ctx.save.addMoney(-delta, 'max'); ctx.ui.toast({ de: 'Den Strafzettel übernimmt Rocco. Er hat dafür eine eigene Schublade.' }, { icon: 'muenze', ms: 5000 }); }, 900); }
  _stoss({ v, force, other }) { const { m } = this; if (m?.phase !== 'rennen' || v !== m.v || !(force > 2.5) || other !== m.a) return; this._melde('rempler', 9); }
  /** Schon gerufen, weil das Tor geknackt wurde: Bolle kommt nicht, solange man noch in der Garage steht */
  _spaeter() { const P = this.ctx.traffic?.police; if (P && P.rufgrund === 'einbruch' && P.anruf > 0) { if (P.anruf < 3) P.anruf = 3; P.notruf = max(P.notruf ?? 0, 2); } }
  /** Wagen des Spielers heil und trocken halten: Rocco klebt oder zieht heraus */
  _pflege(dt) {
    const { m, ctx } = this, { v } = m, w = ctx.world; if (!v || m.laedt) return; if (v.removed) return this._ende('weg'); const drin = ctx.player.vehicle === v; if (v.sinking && !ctx.ui.isOpen?.() && (drin || !ctx.player.vehicle && m.allein < 12)) return void this._holen('nass'); if (!drin) return; if ((m.gutT -= dt) <= 0) { m.gutT = 1; if (!v.sinking && !(w.waterDepth(v.pos.x, v.pos.z) > .1) && abs(v.pitch) < .4 && abs(v.roll) < .4 && (m.phase === 'rennen' || w.roads.nearest(v.pos.x, v.pos.z, 7))) { m.gut.x = v.pos.x; m.gut.z = v.pos.z; m.gut.h = v.heading; m.gut.y = v.pos.y; } }
    if (v.pos.y < (w.waterLevel(v.pos.x, v.pos.z) ?? -1e9) - .9) return void this._holen('nass'); if (v.health < 14) { v.repair(); if (m.heil++ < 6) this.sage('heil'); }
    if (abs(v.roll) > 1.2 && abs(v.speed) < 2) { if ((m.kopf = (m.kopf ?? 0) + dt) > 2.2) this._holen('heil'); } else m.kopf = 0;
  }
  async _holen(k) { const { m, ctx } = this, { ui } = ctx; if (m.laedt) return; m.laedt = true; await ui.fade(true, 260); if (this.m === m && !m.v.removed) { const g = m.phase === 'rennen' ? this._letztes() : m.gut, v = m.v; v.repair(); v.place(g.x, g.z, g.h, g.y); if (ctx.player.vehicle !== v) ctx.player.enter(v); if (ctx.cam) { ctx.cam.yaw = g.h; ctx.cam.snap(true); } this.sage(k); m.kopf = 0; m.stand = 0; } m.laedt = false; ui.fade(false, 300); }

  // --- Platz und Duell ---
  /** Strecke bauen und freiräumen: keine Parker, kein Verkehr, keine Passanten, keine Einkaufswagen */
  _aufbau() {
    const { m, ctx } = this, { vehicles: V, traffic, peds, furniture, vegetation } = ctx, R = m.raeum, k = m.kurs = new Kurs(ctx), an = R.length; R.push(() => k.weg()); const o = { x: PLATZ.x, z: PLATZ.z, r: PLATZ.r }; if (traffic?.sperre) R.push(traffic.sperre({ ...o, sofort: true })); if (peds?.sperre) R.push(peds.sperre(o));
    const imWeg = (x, z) => hypot(x - PLATZ.x, z - PLATZ.z) < PLATZ.r && abs(k.nah(x, z).d) < 9 && (() => { k.ort(k.q.s, k.q.d, HIER); return hypot(HIER.x - x, HIER.z - z) < 3; })() || x > 562 && x < 575 && z > -1684 && z < -1634; this._parkfrei(imWeg);
    for (const v of [...V.list]) if (v !== m.v && v !== m.a && v !== ctx.player.vehicle && !v.driver && imWeg(v.pos.x, v.pos.z)) { if (v.mine || v.owned || v === V.own) { const q = this._rand(v); v.place(q.x, q.z, q.h); } else this._entferne(v); }
    if (furniture?.frei) { const L = []; for (let s = 0; s < k.len; s += 5) { const q = k.ort(s, 0, {}); L.push({ x: q.x, z: q.z, r: 8 }); } for (const [x, z] of EINFAHRT) L.push({ x, z, r: 5 }); const z = furniture.frei(L); if (typeof z === 'function') R.push(z); } if (ctx.edition?.winter && vegetation?.clear) { /* Schneehaufen meiden Orte in geraeumt */ const n = []; for (let s = 0; s < k.len; s += 14) n.push(k.ort(s, 0, {})); (ctx.geraeumt ??= []).push(...n); R.push(() => { ctx.geraeumt = (ctx.geraeumt ?? []).filter((q) => !n.includes(q)); }); }
    try { this._publikum(); } catch (e) { console.error('[max] publikum', e); } m.kursAb = an;
  }
  /** eigene Autos des Spielers werden nicht gelöscht, sondern an den Rand gestellt */
  _rand() { this.randNr = (this.randNr ?? 0) + 1; return { x: 568.5, z: -1692 - this.randNr * 5 % 25, h: PI / 2 }; }
  /** Kalle, Gerda und Detlef am Rand */
  _publikum() {
    const { m, ctx } = this, L = m.leute = PUBLIKUM.map((g, i) => { const z = -1662 - i * 7, x = 567.5, v = ctx.vehicles.spawn(g.typ, x + 1, z, PI / 2, { temp: true, color: g.farbe }); if (v) { v.enterable = v.takeable = false; } const p = ctx.people.make(g.figur), o = p.object3d; ctx.scene.add(o); const px = x - 3.1, pz = z + 2.2; o.position.set(px, ctx.world.ground(px, pz, ctx.world.height(px, pz) + .5).y, pz); o.rotation.y = PI / 2; p.play('idle'); return { g, v, p }; }); m.zurufT = 8; m.zurufI = floor(Math.random() * 3);
    m.raeum.push(() => { for (const { v, p } of L) { p.dispose?.(); if (v && !v.removed) ctx.vehicles.remove(v); } if (m.leute === L) m.leute = null; });
  }
  _zuschauen(dt) {
    const { m, ctx } = this, q = ctx.player.pos; for (const { p } of m.leute ?? []) { p.lookAt?.((m.phase === 'rennen' ? m.v : m.a)?.object3d ?? null); p.update(dt); } if (!m.leute || !(m.phase === 'rennen' || m.phase === 'start')) return; if ((m.zurufT -= dt) > 0) return; const l = m.leute[m.zurufI % m.leute.length], o = l.p.object3d.position; if (hypot(o.x - q.x, o.z - q.z) > 30) return; m.zurufI++; m.zurufT = 7; const n = l.nr = ((l.nr ?? -1) + 1) % l.g.sagt.length; l.p.play(n % 2 ? 'cheer' : 'wave', { once: true }); l.p.say?.({ de: l.g.sagt[n] });
  }
  _letztes() { const { m } = this, k = m.kurs, da = m.verpasst > 0, i = (da ? m.tor : max(0, m.tor - 1)) % TORE, g = k.tore[i], q = k.ort(g.s - (da ? 15 : 3), 0, {}); m.verpasst = 0; return { x: q.x, z: q.z, h: q.h, y: g.y }; }
  /** Angekommen: Bild kurz dunkel, beide stehen in der Startaufstellung */
  async _platz(noch = false) {
    const { m, ctx } = this, { ui, player, traffic, map, audio, cam } = ctx; if (m.laedt) return; m.laedt = true; m.phase = 'start'; player.lock('max'); try {
      traffic?.police?.stop?.(); if (traffic?.police) traffic.police.anruf = 0; m.polizei = 4; ui.marker('max:auto', null); map.clearRoute(); ui.hud('max', null); m.hudA = false; ui.prompt('max:auf', null); await ui.fade(true, 320); if (this.m !== m) return; if (!m.kurs) this._aufbau(); const k = m.kurs, s0 = k.tore[0].s, q = k.ort(s0 + MEIN.s, MEIN.d, {}), v = m.v; k.ordnen(); v.repair(); v.place(q.x, q.z, q.h); if (player.vehicle !== v) { if (player.vehicle) player.exit(true, true); player.enter(v); } if (cam) { cam.yaw = q.h; cam.pitch = .2; cam.snap?.(true); }
      m.F.weg = null; m.F.warn = false; m.a.blink = 0; m.g ??= new Rivale(ctx, k, m.a); m.g.k = k; m.g.patzt = () => { if (m.phase === 'rennen') this._melde('fehler', 25); }; m.g.mild = 1 - .05 * min(2, this.pech ?? 0); /* wer gerade verloren hat, bekommt es etwas leichter */ m.g.stelle({ s: s0 + SEIN.s, d: SEIN.d }); m.a.repair(); Object.assign(m, { tor: 0, prog: MEIN.s, zeit: 0, stand: 0, warten: 0, ziel: 0, hudT: 0, amPlatz: true }); k.stelle(0, 1); this._hud(true); ui.objective(null); await wait(140); ui.fade(false, 320); this.p?.lookAt?.(player.object3d);
      if (!noch) { this.sage('da', { sofort: true }); await wait(3600); if (this.m !== m) return; this.sageText(T.regeln); await wait(4600); if (this.m !== m) return; this.sageText(T.gast); await wait(1800); } else await wait(350); this.p?.lookAt?.(null);
      for (const n of ['3', '2', '1']) { while (ctx.paused && this.m === m) await wait(120); if (this.m !== m) return; ui.banner(n, '', { big: true, ms: 800 }); audio?.play?.('count', { vol: .8 }); await wait(850); } if (this.m !== m || player.vehicle !== v) return; ui.banner({ de: 'Los!' }, { de: `${RUNDEN} Runden gegen Rocco, immer durchs leuchtende Tor` }, { big: true, ms: 1500 }); audio?.play?.('go', { vol: .9 }); audio?.music?.('race'); m.musik = true; m.phase = 'rennen'; m.still = 8;
    } catch (e) { console.error('[max]', e); ui.fade(false, 200); this._ende('fehler'); } finally { m.laedt = false; player.unlock('max'); if (this.m !== m) ui.fade(false, 200); else if (m.phase === 'start') this._rennenAus(); }
  }
  _rang() { const { m } = this; return m.ziel || m.g.prog > m.prog ? 2 : 1; }
  _hud(neu) { const { m } = this, { ui } = this.ctx, H = this.hz ??= [{ label: { de: 'Platz' }, value: '' }, { label: { de: 'Runde' }, value: '' }, { label: { de: 'Tor' }, value: '' }]; const n = m.tor % TORE; H[0].value = `${this._rang()} / 2`; H[1].value = `${min(RUNDEN, max(1, floor((m.tor - 1) / TORE) + 1))} / ${RUNDEN}`; H[2].value = m.tor ? `${n || TORE} / ${TORE}` : 'Start'; ui.hud('max', H); if (neu) this._tor(); }
  _tor() { const { m } = this, k = m.kurs, g = k.tore[m.tor % TORE], letzt = m.tor >= RUNDEN * TORE; k.stelle(m.tor % TORE, letzt ? -1 : (m.tor + 1) % TORE); this.ctx.ui.marker('max:tor', { x: g.x, y: g.y + 6.6, z: g.z, label: { de: letzt ? 'Ziel' : 'Tor' }, icon: letzt ? 'flagge' : 'ziel', color: GOLD }); }
  _rennen(dt) {
    const { m, ctx } = this, { v, g: w } = m, k = m.kurs, { ui, audio, traffic, input, player } = ctx, p = this.pr; if (player.vehicle !== v) return; m.t += dt; m.zeit += dt; if (traffic?.police) { traffic.police.ruhe = max(traffic.police.ruhe, 5); if (traffic.police.active) traffic.police.stop(); }
    const q = k.nah(v.pos.x, v.pos.z), g = k.tore[m.tor % TORE], bis = k.len / TORE; let ds = ((g.s - q.s) % k.len + k.len) % k.len; const vorbei = k.len - ds; if (ds > bis * 1.6) ds = bis; m.prog = max(m.prog - 4 * dt * 20, m.tor * bis - min(ds, bis)); p.prog = m.prog; p.s = q.s; p.d = q.d; p.v = abs(v.speed);
    w.update(dt, true, p); if (!w.fertig && w.prog >= k.len * RUNDEN) { w.fertig = true; m.ziel = 1; ui.toast({ de: 'Rocco ist im Ziel.' }, { icon: 'flagge', ms: 2600 }); }
    if (k.stoss(v)) audio?.play?.('pop', { pos: v.pos, vol: .7, rate: .7 }); if (w.frei > 0 || abs(w.d) > 3) k.stoss(w.v); k.zeige(v, m.tor % TORE, ctx.time.now);
    // Tor: nah genug an der Mitte und auf Höhe des Bogens
    const dx = v.pos.x - g.x, dz = v.pos.z - g.z; if (abs(dx * sin(g.h) + dz * cos(g.h)) < 2.6 && abs(dx * cos(g.h) - dz * sin(g.h)) < 8) { m.tor++; m.stand = 0; audio?.play?.('chime', { vol: .55, rate: 1 + (m.tor % TORE) * .04 }); if (m.tor > RUNDEN * TORE) return void this._ziel2(); if (m.tor % TORE === 1 && m.tor > 1) { const r = (m.tor - 1) / TORE; ui.banner({ de: r === RUNDEN - 1 ? 'Letzte Runde' : `Runde ${r + 1}` }, '', { ms: 1400 }); this.sageText(T.runde[min(1, r - 1)]); } this._hud(true); }
    if ((m.hudT -= dt) <= 0) { m.hudT = .25; this._hud(false); if ((m.still -= .25) <= 0) { this.sage(!m.ziel && abs(w.prog - m.prog) < 12 ? 'knapp' : this._rang() === 1 ? 'vorn' : 'hinten'); m.still = 13; } } if (m.ziel && (m.warten += dt) > 30) return void this._ziel2();
    // verirrt, liegengeblieben oder keine Lust mehr
    const fern = hypot(v.pos.x - PLATZ.x, v.pos.z - PLATZ.z); m.stand = abs(v.speed) < 1.2 && !v.auto ? m.stand + dt : 0; m.verpasst = m.tor > 0 && vorbei > 9 && vorbei < bis * 3 ? (m.verpasst || 0) + dt : 0; const daneben = m.verpasst > .6, text = daneben ? 'Tor verpasst: zurück' : 'Zurück auf die Strecke', hilfe = (m.stand > 5 || abs(q.d) > 14 || daneben) && text; if (hilfe !== (m.hilfe || false)) { m.hilfe = hilfe; ui.prompt('max:auf', hilfe ? { de: text } : null, { key: 'skip', label: { de: text } }); } if (hilfe && input.pressed('skip')) { input.eat('skip'); m.hilfe = false; ui.prompt('max:auf', null); return void this._holen('strecke'); }
    if (fern > 190) { ui.toast({ de: 'Rennen abgebrochen. Am Bogen geht es jederzeit wieder los.' }, { icon: 'flagge', ms: 5000 }); this._rennenAus(); }
  }
  /** Rennen aus, der Abend geht weiter: Rocco parkt an der Einfahrt, am Bogen geht es wieder los */
  _rennenAus() {
    const { m, ctx } = this, { ui, audio } = ctx; if (m.musik) audio?.music?.(null); m.musik = false; ui.hud('max', null); ui.marker('max:tor', null); ui.prompt('max:auf', null); m.hilfe = false; m.g?.weg(); m.g = null; m.kurs?.stelle(-1, -1); m.phase = 'folgen'; m.polizei = 4; m.steht = 0; m.amPlatz = true; const w = this._zumPlatz(); m.F.auf(w, w.len); m.ps = w.len; m.allein = ctx.player.vehicle === m.v ? 0 : .01; this._ziel();
    if (hypot(ctx.player.pos.x - STARTPLATZ.x, ctx.player.pos.z - STARTPLATZ.z) < 45) m.pause = 4; }
  async _ziel2() {
    const { m, ctx } = this, { ui, save, audio, player } = ctx, da = m.tor > RUNDEN * TORE, r = m.ziel ? 2 : 1, alt = save.get('max', {}) ?? {}, geld = LOHN[alt.siege ? 1 : 0][r - 1]; this.pech = r === 2 ? (this.pech ?? 0) + 1 : 0; m.phase = 'ende'; m.t = 0; m.kurs.stelle(-1, -1); ui.marker('max:tor', null); ui.prompt('max:auf', null); m.hilfe = false; if (m.musik) audio?.music?.(null); m.musik = false;
    save.set('max', { mal: (alt.mal ?? 0) + 1, siege: (alt.siege ?? 0) + (r === 1 ? 1 : 0), ...(da || alt.best) && { best: min(alt.best ?? 1e9, da ? round(m.zeit * 10) / 10 : 1e9) } }); save.addMoney(geld, 'max'); audio?.play?.(r === 1 ? 'fanfare' : 'success', { vol: .8 });
    ui.subtitle(null, ''); ui.banner({ de: r === 1 ? 'Gewonnen' : 'Verloren' }, { de: `${da ? String(m.zeit.toFixed(1)).replace('.', ',') + ' Sekunden, ' : ''}${geld} € ${r === 1 ? 'Preisgeld' : 'Trostgeld'}` }, { big: true, ms: 3200 }); this.p?.face?.(r === 1 ? 'skeptisch' : 'froh', 5); for (const l of m.leute ?? []) l.p.play('cheer', { once: true }); await wait(2800); if (this.m !== m) return; player.lock('max'); let i = 1; try { while (ctx.paused && this.m === m) await wait(150); if (this.m === m) i = await ui.dialog({ name: WER, portrait: MAX, voice: false, text: { de: this._zieh(r === 1 ? 'gewonnen' : 'verloren') }, options: T.nochmal.map((de) => ({ de })) }); } finally { player.unlock('max'); } if (this.m !== m) return; if (i === 0) this._platz(true); else this._abschied();
  }
  /** Beide stehen an der Einfahrt nebeneinander, Rocco winkt und fährt davon. Der Sportwagen bleibt beim Spieler */
  async _abschied() {
    const { m, ctx } = this, { ui, player, cam } = ctx; if (!m || m.weg) return; m.phase = 'tschuess'; m.laedt = true; player.lock('max'); ui.prompt('max:auf', null); ui.hud('max', null); await ui.fade(true, 260); if (this.m !== m) { player.unlock('max'); ui.fade(false, 200); return; }
    const v = m.v, a = m.a, X = 561, Z = -1653.2, q = { x: 562.9, z: -1659.2 }, zu = atan2(q.x - X, q.z - Z); /* man sieht ihn vor sich wegfahren, die Fahrerseite zu sich */ if (player.vehicle === v) v.place(q.x, q.z, zu + .2); m.g?.weg(); m.g = null; const h = -PI / 2 - .15; a.kinematic = true; a.place(X, Z, h); if (cam && player.vehicle === v) { cam.yaw = zu + .6; /* er steht rechts neben der Sprechblase und fährt quer durchs Bild */ cam.pitch = .2; cam.snap?.(true); } const N = this._netz(), e = [ZUFAHRT ^ 1]; for (let i = 0; i < 7; i++) { const l = N.next(e.at(-1)); if (!l.length) break; e.push(l[0]); }
    const weg = new Weg(ctx, { vor: [[X, Z], [566.5, -1650], [572, -1643.5], [577, -1634], [587, -1637]], kanten: e, von: 5, vmax: 15 }); this._davon(weg, 3.4); this._ende('fertig'); player.unlock('max'); ui.fade(false, 300); const de = this._zieh('tschuess'); this.abfahrt?.p?.say?.({ de: 'Tschüss!' }, 3.2); ui.subtitle(WER, { de }, max(3200, de.length * 62), { voice: false, sofort: true });
  }
  /** Rocco fährt ohne den Spieler weiter und verschwindet außer Sicht. warte: so lange winkt er noch */
  _davon(weg, warte = 0) { const { m } = this; if (this.abfahrt) this._abfahrtEnde(); const { p } = this, f = m.F; if (!p) return; this.p = null; f.stoss = f.hupe = null; f.rand = 0; f.warn = false; f.auf(weg); m.a.lightMode = undefined; m.a.blink = 0; if (warte) { p.lookAt?.(this.ctx.player.object3d); p.play('wave', { hand: 'left' }); } this.abfahrt = { p, f, a: m.a, rad: this.rad, t: 0, warte }; this.rad = null; m.a = null; }
  /** nächste Straße ab hier, ein paar Kreuzungen weit */
  _irgendwohin() { const { a } = this.m, N = this._netz(), q = N.nearest(a.pos.x, a.pos.z, 40, a.heading); if (!q) return null; const e = [q.d]; for (let i = 0; i < 9; i++) { const l = N.next(e.at(-1)); if (!l.length) break; e.push(l[floor(Math.random() * l.length)]); } const L = N.lane(q.d, 0), s = N.project(L, a.pos.x, a.pos.z); return s.s < L.len - 3 ? new Weg(this.ctx, { kanten: e, von: s.s, vmax: 15 }) : e.length > 1 ? new Weg(this.ctx, { kanten: e.slice(1), vmax: 15 }) : null; }
  _abfahrt(dt) {
    const A = this.abfahrt, { a, f, p } = A, c = this.ctx.player.pos; A.t += dt; if (a.removed) return this._abfahrtEnde(); const los = A.t > A.warte; if (los && !A.los) { A.los = true; p.play('drive'); p.lookAt?.(null); f.hupen(.25); } if (A.warte) { A.lehnt = min(1, max(0, (A.lehnt ?? 0) + (los ? -dt : dt) * 2.6)); const k = A.lehnt * A.lehnt * (3 - 2 * A.lehnt), o = p.object3d; o.position.copy(this._sitz(a)); o.position.x -= .15 * k; o.position.y += .12 * k; o.rotation.z = .25 * k; } /* zum Winken aus dem Fenster gelehnt */ f.update(dt, { v: 1, halt: los ? f.weg.len : 0, max: los ? 40 : 0 }); this._lenken(p, a, A.rad, dt); const d = hypot(a.pos.x - c.x, a.pos.z - c.z);
    if (d > 260 || A.t > 6 && d > 90 && this.ctx.traffic?.verdeckt?.(a.pos.x, a.pos.y + 1, a.pos.z, 60) || f.s > f.weg.len - 2 && d > 60 || A.t > 150) this._abfahrtEnde();
  }
  _abfahrtEnde() { const A = this.abfahrt; if (!A) return; this.abfahrt = null; A.f.loslassen(); A.p.object3d.removeFromParent(); A.p.dispose?.(); A.rad?.removeFromParent(); if (!A.a.removed) { A.a.person = null; this.ctx.vehicles.remove(A.a); } }
  /** Hände und Lenkrad */
  _lenken(p, a, rad, dt) { if (!p || !a) return; const s = max(-1, min(1, a.controls?.steer ?? 0)); if (p.ctl) p.ctl.steer = (p.ctl.steer ?? 0) + (s - (p.ctl.steer ?? 0)) * min(1, dt * 9); if (rad) rad.rotation.z = -(p.ctl?.steer ?? s) * 2.1; p.update(dt); }
  /** Pausenmenü: Fahrt abbrechen */
  absetzen() { const { m } = this; if (!m || m.phase === 'tschuess') return; const laedt = m.laedt; this._ende('raus'); if (laedt) this.ctx.ui.fade(false, 200); }
  /** warum: fertig | raus | allein | fern | weg | fehler | anderes (dann sofort und ohne Aufhebens) */
  _ende(warum) {
    const { m, ctx } = this, { ui, map, audio, traffic, player, amg } = ctx; if (!m) return; const phase = m.phase, sitzt = m.sitzt; if (m.musik) audio?.music?.(null); m.weg = true; if (m.g) { m.g.weg(); m.g = null; }
    if (m.a && (player.vehicle === m.a || traffic?.riding?.car?.v === m.a)) this._aussteigen(true); else if (m.a && m.sitz0) m.a.seat = m.sitz0; this.m = null;
    // Rocco und sein Wagen: zurück an den Platz, davonfahren oder weg
    if (m.a && !m.a.removed) { const a = m.a, innen = amg?.innen(a.pos); a.person = null; a.showDriver = undefined; a.exitable = a.enterable = a.takeable = undefined; a.blink = a.lightMode = undefined; a.canSleep = undefined; if (innen || phase === 'ein') { m.F.loslassen(); a.kinematic = false; a.driver = null; a.sleep?.(); this.rad?.removeFromParent(); this.rad = null; if (sitzt && this.p && warum !== 'anderes' && warum !== 'fertig') { this._hin(...welt(...ECKE), ORT.rot + PI * .32); this.p.play('lean'); } else this._weg(); } else { let weg = null; this.m = m; if (warum !== 'anderes' && this.p && hypot(a.pos.x - player.pos.x, a.pos.z - player.pos.z) < 220) try { weg = this._irgendwohin(); } catch (e) { console.error('[max] weg', e); } if (weg) { a.enterable = a.takeable = false; a.person = this.p; a.showDriver = false; a.driver = 'npc'; this._davon(weg); } this.m = null; if (!weg) { m.F.loslassen(); this.rad?.removeFromParent(); this.rad = null; this._weg(); ctx.vehicles.remove(a); } } } else if (!this.abfahrt || this.p) this._weg();
    for (const f of (m.raeum ?? []).reverse()) { try { f?.(); } catch (e) { console.error('[max] räumen', e); } } if (traffic && !ctx.minigames?.active) traffic.spiel = 1; if (amg) { amg.geklaut = false; if (!amg.drin().length) amg.weg = -1; } // in der Garage steht beim nächsten Mal wieder einer
    if (ui.nurMarken === NUR) ui.nurMarken = null; for (const id of ['max:auto', 'max:ziel', 'max:tor']) ui.marker(id, null); ui.hud('max', null); ui.prompt('max:auf', null); if (this.tuer) this.tuer.x = this.tuer.z = 1e6;
    if (warum !== 'anderes') { ui.objective(null); map.clearRoute(); if (warum !== 'fertig') ui.subtitle(null, ''); } else { /* nur Eigenes abräumen, das Neue hat vielleicht schon seine Aufgabe gesetzt */ ui.marker('max', null); if (ui._ziel?.[1]?.title?.de === TITEL.de) ui.objective(null); if (map.ziele?.auftrag?.label === PLATZ.name) map.clearRoute(); } player.unlock('max'); if (traffic?.police?.active && m.polizei === 3) traffic.police.stop(); if (traffic?.police && m.polizei === 2) traffic.police.anruf = 0; this.markeAn = undefined; this.besuch = true; /* nicht gleich wieder ansprechen */ this.fort = ['raus', 'fertig', 'allein', 'fern', 'weg'].includes(warum) && phase !== 'ein' ? 'weg' : false;
    if (warum === 'raus') ui.subtitle(WER, { de: T.abbruch }, 3600, { voice: false, sofort: true }); else if (['weg', 'allein', 'fern'].includes(warum)) ui.toast({ de: T.geplatzt }, { ...ART, ms: 5000 });
  }
  update(dt) {
    if (this.abfahrt && dt) this._abfahrt(dt); if (!this.ctx.booted || !dt) return; const { m, ctx } = this; if (!m) return this._ruhe(dt); if (this._belegt()) return this._ende('anderes'); const { player } = ctx, { a } = m; if (a.removed) return this._ende('weg');
    if (a.health < 40) a.repair(); if (m.sp) { const w = m.phase === 'mitfahrt' ? 62 : 34; m.sp.r = m.phase === 'mitfahrt' ? 52 : 30; m.sp.x = a.pos.x - sin(a.heading) * w; m.sp.z = a.pos.z - cos(a.heading) * w; } if (!m.sitzt) this._einsteigen(dt); else this._lenken(this.p, a, this.rad, dt); if (m.kurs) this._zuschauen(dt); if (ctx.audio && m.phase !== 'ein') ctx.audio.redetBis = max(ctx.audio.redetBis, ctx.audio.now + 1); /* solange Rocco dabei ist, quatscht das Radio nicht dazwischen */
    if (m.phase === 'ein') { m.t += dt; this._spaeter(); if (m.jetzt) { m.jetzt = false; if (player.vehicle === a) { this._platzNehmen(); return; } } if (m.steigt > 0 && !player.entering && player.vehicle !== a) { m.steigt = 0; a.seat = m.sitz0; a.enterable = false; a.driver = 'npc'; } else if (m.steigt > 0) m.steigt -= dt; if (m.sitzt && (m.still -= dt) <= 0 && !m.steigt) { this.sage('steigDoch'); m.still = 16; } const d = hypot(player.pos.x - a.pos.x, player.pos.z - a.pos.z); if (d > 70 || m.t > 180) this._ende('allein'); return; }
    if (m.phase === 'tschuess') return; const P = ctx.traffic?.police; if (P && m.phase !== 'folgen') P.ruhe = max(P.ruhe, 3); if (m.phase === 'mitfahrt') { if (!m.laedt) this._mitfahrt(dt); return; }
    if (m.v && m.phase !== 'garage' && player.vehicle !== m.v && !m.laedt) { m.allein += dt; const d = hypot(player.pos.x - m.v.pos.x, player.pos.z - m.v.pos.z); if (!m.zeig && d > 6) { m.zeig = true; ctx.ui.marker('max:ziel', { x: m.v.pos.x, y: m.v.pos.y + 2.3, z: m.v.pos.z, label: { de: 'Dein Wagen' }, icon: 'auto', color: GOLD }); } if (m.v.removed || m.allein > 60 || d > 140) return this._ende('allein'); } else if (m.zeig) { m.zeig = false; ctx.ui.marker('max:ziel', null); } this._pflege(dt); if (this.m !== m) return;
    if (m.phase === 'garage') { if (!m.laedt) this._garage(dt); } else if (m.phase === 'folgen') { if (m.pause > 0) m.pause -= dt; if (!m.laedt && !(m.pause > 0)) this._folgen(dt); if (this.m === m && m.kurs && !m.laedt && hypot(player.pos.x - PLATZ.x, player.pos.z - PLATZ.z) > 380) { for (const f of m.raeum.splice(m.kursAb ?? 0).reverse()) f?.(); m.kurs = null; } } else if (m.phase === 'rennen' && !m.laedt) this._rennen(dt); else if (m.phase === 'start' && m.g) m.g.update(dt, false, this._ich()); else if (m.phase === 'ende' && m.g) { m.g.fertig = true; m.g.update(dt, true, this._ich()); }
  }
  _ich() { const { m, pr } = this, q = m.kurs.nah(m.v.pos.x, m.v.pos.z); pr.s = q.s; pr.d = q.d; pr.v = abs(m.v.speed); return pr; }
  _menue() {
    const M = this.ctx.menu, S = this; if (!M?.show || M.mitMax) return; M.mitMax = true; const alt = M.show; M.show = function (...a) { const r = alt.apply(this, a); try { const L = M.el?.querySelector?.('.em-liste'); if (M.screen === 'pause' && S.m && L && !L.querySelector('[data-a^="max:"]')) { const li = document.createElement('li'), titel = 'Tour abbrechen'; li.innerHTML = `<button class="em-th" data-f data-a="max:aus"><span class="nr"></span>${typ(titel, { h: titel })}<small>${t({ de: 'Rocco kommt klar' })}</small></button>`; (L.querySelector('[data-a="karte"]')?.closest('li') ?? L.lastElementChild)?.after(li); L.querySelector('[data-a*="fluege"]')?.closest('li')?.remove(); /* geht gerade nicht, und das Blatt ist voll */ [...L.children].forEach((e, i) => { const n = e.querySelector('.nr'); if (n) n.textContent = `${i + 1}.`; }); } } catch (e) { console.error('[max] menü', e); } return r; };
    M.root?.addEventListener('click', (e) => { if (e.target.closest?.('[data-a="max:aus"]') && !M.busy) { e.stopImmediatePropagation(); e.preventDefault(); M._ton?.('click', .6); M.resume(); setTimeout(() => S.absetzen(), 60); } }, true);
  }
}

export default { id: 'max', init(ctx) { this.S = ctx.max = new MaxSpiel(ctx); }, update(dt) { this.S.update(dt); } };
