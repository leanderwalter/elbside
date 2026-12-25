// Erpressung mit Beweisfoto. Ablauf: suchen (Zielperson in einem Umkreis), anpirschen und unbemerkt fotografieren, Summe wählen, Umschlag abholen. Je höher die Forderung, desto eher ist es eine Falle: Dann steht ein Zeitungsleser daneben. Wer wegbleibt, bis er geht, kommt trotzdem an sein Geld.
// st.foto = { ab: Spielzeit-Pause in s, n }. Phasen: null | 'suchen' | 'fordern' | 'umschlag'
import { PEINLICH, geld } from './ganoven-daten.js';
import { umschlagBau } from './ganoven-bau.js';
const { hypot, sin, cos, PI, random, max, min, abs, round } = Math, aus = (l) => l[random() * l.length | 0], M = 'ganoven:foto';
export class Foto {
  constructor(sys) { this.s = sys; this.ctx = sys.ctx; this.phase = null; this.pause = 0; this.alt = -1; this.knopf = false;
    sys.ctx.interact.add({ object3d: { get position() { return sys.ctx.player.pos; } }, r: 1, prio: 1.2, label: { de: 'Beweisfoto' }, enabled: () => this.knopf && this.phase === 'suchen' && !sys.ctx.cam?.photo, action: () => this._knips() }); } // prio > 1: Neben einem parkenden Auto soll F fotografieren, nicht einsteigen
  /** freie Stelle am Rand eines Fußwegs im Abstand a..b um (x, z) -> {x, z} | null */
  _stelle(px, pz, a, b, gegen) {
    const { world: W, peds } = this.ctx; for (let i = 0; i < 90; i++) {
      const w = random() * 2 * PI, r = a + random() * (b - a), q = W.roads.nearest(px + cos(w) * r, pz + sin(w) * r, 45, (e) => !e.br && !e.tu && (peds?.netz?.ok?.(e) ?? e.c >= 3)); if (!q) continue; const s = (random() < .5 ? 1 : -1) * (q.edge.w / 2 + (q.edge.c <= 6 ? 1.3 : .9)), x = q.x + cos(q.heading) * s, z = q.z - sin(q.heading) * s, y = W.height(x, z), d = hypot(x - px, z - pz);
      if (d < a * .8 || d > b * 1.25 || W.buildingAt(x, z) || W.waterDepth(x, z) > 0 || peds?.schule?.(x, z) || W.collideCircle(x, z, .8, y + .1)?.hit || abs(W.height(x + 2, z) - y) > .7 || gegen && hypot(x - gegen.x, z - gegen.z) < 90) continue; return { x, z, h: random() * 2 * PI };
    } return null;
  }
  start() {
    const { ctx } = this, P = ctx.player.pos; if (this.phase || this.pause > 0) return false; const o = this._stelle(P.x, P.z, 130, 300); if (!o) { ctx.ui.toast({ de: 'Hier ist gerade niemand peinlich. Versuch’s in der Stadt.' }, { icon: 'foto' }); return false; }
    let i; do i = random() * PEINLICH.length | 0; while (i === this.alt); this.alt = i; this.wer = PEINLICH[i]; this.o = o; this.phase = 'suchen'; this.verdacht = 0; this.drehT = 3; this.weit = true; const a = random() * 2 * PI; this.kreis = { x: o.x + cos(a) * 18, z: o.z + sin(a) * 18 };
    ctx.map?.setRoute?.(this.kreis.x, this.kreis.z, { label: { de: 'Hier irgendwo' } }); ctx.ui.toast({ de: `Gesucht: ${this.wer.name}, ${this.wer.was}. Ein Foto davon wäre was wert.` }, { icon: 'foto', ms: 7000 }); this._ziel(); return true;
  }
  _ziel() { const { ui } = this.ctx, T = { suchen: `Finde ${this.wer?.name} und mach heimlich ein Foto`, umschlag: this.falle && this.falle.p ? 'Hol den Umschlag. Oder warte, bis der Zeitungsleser geht' : 'Hol den Umschlag am Papierkorb' }[this.phase]; ui.objective(T ? { de: T } : null, T ? { title: { de: 'Krummes Ding' } } : undefined); this.meins = !!T; }
  /** nur Eigenes abräumen: Schicht, Mission oder Geschichte haben vielleicht schon ihre Aufgabe und ihren Weg gesetzt */
  _zielWeg() { const { ui, map } = this.ctx; if (this.meins && ui._ziel?.[1]?.title?.de === 'Krummes Ding') ui.objective(null); this.meins = false; if (['Hier irgendwo', 'Umschlag'].includes(map?.ziele?.auftrag?.label?.de)) map.clearRoute(); }
  /** geht zu Fuß davon und verschwindet erst außer Sicht */
  _geh(p) { if (!p?.aktiv) return; p.stille?.(); this.ctx.peds.los(p); }
  _marke(o) { this.ctx.ui.marker(M, o); }
  ende(pause = 150) { const { ctx } = this; this._geh(this.p); this.p = null; this._geh(this.falle?.p); if (this.g) { this.g.removeFromParent(); for (const m of this.g.children) m.geometry.dispose(); this.g = null; } this.weg?.(); this.weg = null; this.falle = null; this.phase = null; this.pause = pause; this._marke(null); ctx.ui.progress?.('verdacht', null); this.knopf = false; this._zielWeg(); }
  _sicht(p, P) { const W = this.ctx.world, y = p.pos.y + 1.55, dx = P.x - p.pos.x, dy = P.y + 1.4 - y, dz = P.z - p.pos.z, l = hypot(dx, dy, dz) || 1, r = W.raycast({ x: p.pos.x, y, z: p.pos.z }, { x: dx / l, y: dy / l, z: dz / l }, l - .3, { noTerrain: true }); return !r; }

  /** alle .1 s Spielzeit */
  takt(dt, still) {
    this.pause = max(0, this.pause - dt); if (!this.phase || this.phase === 'fordern') return; const { ctx } = this, P = ctx.player, q = P.vehicle?.pos ?? P.pos;
    if (still) { this.ende(20); ctx.ui.toast({ de: 'Das Foto muss warten. Du hast gerade Wichtigeres vor.' }, { icon: 'foto' }); return; }
    if (this.phase === 'suchen') return this._suchen(dt, P, q); this._umschlag(dt, P, q);
  }
  _suchen(dt, P, q) {
    const { ctx } = this, o = this.o, d = hypot(o.x - q.x, o.z - q.z); if (d > 700) { this.ende(20); return void ctx.ui.toast({ de: 'Zu weit weg. Da ist jetzt niemand mehr peinlich.' }, { icon: 'foto' }); }
    if (d < 95 && !this.p) { const w = this.wer, p = this.p = ctx.peds.akteur({ name: w.name, outfit: w.outfit, female: w.female, age: w.age, seed: 5200 + this.alt, x: o.x, z: o.z, h: o.h, anim: w.anim }); p.stummAuf = true; } const p = this.p; if (!p) { this._fern(true); return; } if (!p.aktiv) return this.ende(60);
    const n = hypot(p.pos.x - q.x, p.pos.z - q.z); this._fern(n > 48);
    if ((this.drehT -= dt) <= 0 && this.wer.anim !== 'sleep') { this.drehT = 3.5 + random() * 4; p.hz = random() * 2 * PI; } // guckt sich um
    // Verdacht: Blickfeld, Nähe, Rennen, Waffe, Motor
    const dx = (q.x - p.pos.x) / (n || 1), dz = (q.z - p.pos.z) / (n || 1), vorn = -sin(p.h) * dx - cos(p.h) * dz, sieht = n < 24 && this._sicht(p, q), v = hypot(P.vel?.x ?? 0, P.vel?.z ?? 0), schlaeft = this.wer.anim === 'sleep'; let r = -.16; if (sieht && !schlaeft) r = (1 - n / 24) * (vorn > .3 ? 1.1 : vorn > -.2 ? .4 : .1) * (P.vehicle ? 2 : ctx.waffe?.an ? 4 : v > 3.2 ? 2.2 : v > .4 ? 1 : .55); if (n < 7 && v > 3) r = max(r, .7);
    this.verdacht = max(0, min(1, this.verdacht + r * dt)); ctx.ui.progress?.('verdacht', this.verdacht > .02 ? { label: { de: this.wer.name.split(' ').at(-1) + ' ahnt was' }, value: this.verdacht, icon: 'warnung' } : null);
    if (this.verdacht >= 1) { this.p = null; p.sage(this.wer.satz, 3.5); ctx.ui.subtitle?.(this.wer.name, { de: this.wer.satz }, 3200); p.stille?.(); ctx.peds.los(p); ctx.peds.verhalten.fliehen(p, q.x, q.z); ctx.audio?.play?.('fail', { vol: .4 }); this.ende(60); ctx.ui.toast({ de: 'Aufgeflogen. Nächstes Mal schleichen, nicht joggen.' }, { icon: 'foto' }); return; }
    const c = ctx.camera, e = this._v ??= new ctx.THREE.Vector3(); e.set(p.pos.x, p.pos.y + 1.2, p.pos.z).project(c); this.knopf = !P.vehicle && n > 2.5 && n < 17 && e.z < 1 && abs(e.x) < .62 && abs(e.y) < .8 && this._sicht(p, q); this.nah = n; this.gesicht = vorn > .25;
  }
  _fern(an) { if (an === this.weit && this.gemalt) return; this.weit = an; this.gemalt = true; const k = this.kreis; this._marke(an ? { x: k.x, y: this.ctx.world.height(k.x, k.z) + 3, z: k.z, label: { de: 'Hier irgendwo' }, icon: 'foto', color: '#7b4b94' } : null); if (!an) this.ctx.ui.toast({ de: `${this.wer.name} ist hier irgendwo. Langsam gehen, von hinten kommen.` }, { icon: 'foto' }); }
  /** Fototaste (jedes Bild); F läuft über interact */
  update() { const I = this.ctx.input; if (this.knopf && this.phase === 'suchen' && !this.ctx.ui.isOpen?.() && !this.ctx.cam?.photo && I.pressed('photo')) { I.eat('photo'); this._knips(); } }
  async _knips() {
    const { ctx } = this, { ui, player } = ctx, p = this.p, w = this.wer; this.phase = 'fordern'; this.knopf = false; ui.progress?.('verdacht', null); ui.foto(); const gut = this.nah < 8 && this.gesicht; this._marke(null); this._zielWeg();
    try {
      player.lock('ganovenfoto'); const L = gut ? [45, 75, 110] : [35, 55, 80], k = await ui.dialog({ name: 'Manni', text: [{ de: gut ? `Haha! ${w.name}, gestochen scharf, mit Gesicht! Das rahm ich mir ein.` : `Bisschen verwackelt, aber das ist eindeutig ${w.name}.` }, { de: 'Was soll ich in den Brief schreiben? Wer viel will, kriegt gern mal Besuch.' }], options: [...L.map((n, i) => ({ de: `${geld(n)} (${['bescheiden', 'normal', 'frech'][i]})` })), { de: 'Lass gut sein. Lösch’s.' }] }); player.unlock('ganovenfoto');
      if (k < 0 || k > 2) { this.ende(60); return void ui.toast({ de: 'Gelöscht. Käthe wäre stolz auf dich. Ein bisschen.' }, { icon: 'herz' }); } if (this.phase !== 'fordern') return; const P = player.pos, o = this._stelle(P.x, P.z, 200, 380, this.o) ?? this._stelle(P.x, P.z, 90, 500); this._geh(p); this.p = null; if (!o) return this.ende(20);
      this.summe = L[k]; this.u = o; this.phase = 'umschlag'; this.falle = random() < [.12, .3, .55][k] ? { p: null, t: 0, geht: 24 + random() * 12 } : null; const W = ctx.world, y = W.ground(o.x, o.z, W.height(o.x, o.z) + .5).y; this.g = umschlagBau(); this.g.position.set(o.x, y, o.z); this.g.rotation.y = o.h; ctx.scene.add(this.g); this._marke({ x: o.x, y: y + 1.5, z: o.z, label: { de: 'Umschlag' }, icon: 'brief', color: '#7b4b94' }); ctx.map?.setRoute?.(o.x, o.z, { label: { de: 'Umschlag' } }); this._ziel();
      this.weg = ctx.interact.add({ x: o.x, z: o.z, r: 2, prio: .4, label: { de: 'Umschlag nehmen' }, enabled: () => this.phase === 'umschlag', action: () => this._nimm() });
    } finally { player.unlock('ganovenfoto'); }
  }
  _umschlag(dt, P, q) {
    const { ctx } = this, F = this.falle, o = this.u, d = hypot(o.x - q.x, o.z - q.z); if (d > 1500) return this.ende(20); if (!F || F.weg) return;
    if (!F.p && d < 85) { const a = o.h + 1.2; F.p = ctx.peds.akteur({ name: 'Mann mit Zeitung', outfit: 'regen', female: false, age: 44, seed: 5301, x: o.x + sin(a) * 4.5, z: o.z + cos(a) * 4.5, h: a, anim: 'read' }); F.p.stummAuf = true; this._ziel(); }
    if (F.p && d < 45 && !F.sagt) { F.sagt = true; ctx.ui.toast({ de: 'Da steht einer und liest Zeitung. Die Zeitung ist von letzter Woche. Und verkehrt herum.' }, { icon: 'warnung', ms: 7000 }); }
    if (F.sagt && d > 14) { F.t += dt; if (F.t > F.geht) { F.weg = true; const p = F.p; F.p = null; p.sage('Kommt ja doch keiner. Mittag.', 2.6); ctx.peds.los(p); this._ziel(); ctx.ui.toast({ de: 'Der Zeitungsleser macht Mittag. Jetzt.' }, { icon: 'haken' }); } }
  }
  _nimm() {
    const { ctx } = this, F = this.falle, n = this.summe, da = F && !F.weg; ctx.audio?.play?.('paper', { vol: .8 }); ctx.player.person?.play?.('bow', { once: true });
    if (da) { const p = F.p; F.p = null; if (p?.aktiv) { p.richte(ctx.player.pos.x, ctx.player.pos.z); p.spiel('point'); p.sage('Zugriff! Äh. Halt! Moment, meine Zeitung!', 3.5); setTimeout(() => { if (p.aktiv) ctx.peds.los(p); }, 5000); } this.ende(200); ctx.traffic?.police?.gemeldet?.('klau', 4); ctx.ui.toast({ de: 'Falle! Im Umschlag: ein Rezept für Kartoffelsalat. Und 3 Euro Porto.' }, { icon: 'warnung', ms: 6000 }); this.s.verdient(3, 'erpressung'); }
    else { this.ende(200); ctx.audio?.play?.('cash', { vol: .6 }); this.s.verdient(n, 'erpressung'); ctx.ui.toast({ de: `${geld(n)}, in kleinen Scheinen, nicht nummeriert. Einer riecht nach Bockwurst.` }, { icon: 'muenze' }); this.s.st.fotos = (this.s.st.fotos ?? 0) + 1; this.s.merke(); } ctx.bus.emit('ganoven:foto', { summe: da ? 3 : n, falle: !!da });
  }
}
