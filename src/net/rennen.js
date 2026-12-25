// Wettrennen gegeneinander, bis zu drei Leute, jeder an seinem Gerät. ctx.rennen
//   raus() beendet alles und bringt einen dorthin zurück, wo man vorher war (Taste use halten, Pause, Tafel);
//   ruf(id) lädt alle im Raum ein (allein: Fahrt gegen die Uhr), mit() nimmt an, aus() bricht ab; lauf = gerade dabei (auch Aufstellung und Tafel); Startplätze in der Stadt (rennen-treff.js), rek (rennen-rekorde.js), strecken
// Ablauf: Wer eine Strecke wählt, steht sofort am Start. Die anderen bekommen eine Einladung mit Taste, wer annimmt, steht im gleichen Wagen daneben. Sind alle da, zählt es auf allen Geräten zugleich herunter.
// Nachrichten { k: 'rennen', w, n: Nummer }: 'ruf' {s, v: Nummer des laufenden Rennens, das neu gestartet wird, f: Fassung, e: Jahreszeit} (je Sekunde), 'da' {b: steht am Start} (je Sekunde), 'best' {b: {strecke: ms}} (eigene Bestzeiten), 'nein' {g}, 'los' {t: ms bis zum Start} (fünfmal), 's' {p: Meter, f: Zielzeit ms | 0} (viermal je Sekunde), 'aus'.
// Jeder misst seine eigene Zeit ab dem gemeinsamen Start. Wo jemand ist, sagen seine Meter auf der Strecke (Strecke.nah): Abkürzen zählt nicht, dann bleiben sie stehen.
import * as THREE from 'three';
import './rennen.css';
import { STRECKEN, NAMEN, FASSUNG, Strecke } from './rennen-strecken.js';
import { Schmuck } from './rennen-schmuck.js';
import { Rekorde, TEILE, MED, zeit } from './rennen-rekorde.js';
import { TREFF } from './rennen-treff.js';
import { Ringe, RING, KNAPP, STRAFE } from './rennen-luft.js';
import { Fahnen } from './rennen-fahne.js';
const { hypot, abs, max, min, floor, sin, cos, round } = Math, jetzt = () => performance.now(), warte = (ms) => new Promise((r) => setTimeout(r, ms)), FARBE = ['#c8372b', '#2a68c4', '#dfa21b'], PREIS = [100, 50, 25], NEBEN = 21, NACH = 60; // m neben der Strecke; s, die nach dem Ersten noch gefahren wird
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export default {
  ...TREFF, id: 'rennen', phase: null, strecken: STRECKEN, FARBE,
  get lauf() { return !!this.phase; },
  init(ctx) {
    this.ctx = ctx; this.andere = new Map(); this.ruft = null; this.nr = 0; this.fertigeStrecken = new Map(); this.geteilt = new Set(); this.rek = new Rekorde(ctx.save); ctx.bus.on('save:reset', () => this.rek.lies());
    ctx.bus.on('ready', () => this._orte()); ctx.bus.on('ready', () => ctx.ui.phone.register({ id: 'rennen', title: 'Rennen', icon: 'auto', order: 1.5, render: (el, { phone }) => this._app(el, phone) }));
    for (const n of ['minigame:start', 'story:start', 'edition', 'save:reset']) ctx.bus.on(n, () => { if (this.phase) this.aus(); });
  },
  get raum() { const Z = this.ctx.zusammen; return Z?.an && Z.leute?.size ? Z : null; },
  _sende(d, id) { this.ctx.zusammen?.raum?.sende?.({ k: 'rennen', n: this.nr, ...d }, id); },
  /** Einladung. f: Fassung der Strecken, e: Jahreszeit; beides muss gleich sein, sonst wäre es nicht dasselbe Rennen */
  _ruft(s) { this._sende({ w: 'ruf', s, v: this.vorher ?? 0, f: FASSUNG, e: this.ctx.zusammen.edition }); },
  frei() { const c = this.ctx; return c.playing && !c.minigames?.active && !c.story?.active && !c.missionen?.lauf && !c.missionen?.aktiv && !c.coup && !c.max?.m && !c.jobs?.active && !c.fluege?.f && !c.nurRaum && !c.traffic?.riding && !c.trains?.riding && !c.menu?.fliegt && !['fall', 'chute'].includes(c.player.mode); },

  // ---------------------------------------------------------------- Einladen, annehmen
  ruf(id) {
    if (!Object.hasOwn(STRECKEN, id)) return false; if (this.phase && this.phase !== 'tafel') return false; if (!this.frei()) { this.ctx.ui.toast({ de: 'Erst das andere zu Ende bringen.' }, { icon: 'auto' }); return false; }
    this._merkHeim(); this._weg(true); this.nr = 1 + Math.random() * 1e9 | 0; this.chef = true; this.von = null; this.ruft = null; this.vorher = 0; return this._auf(id);
  },
  /** Noch mal von vorn, für alle: Jeder darf das. Die Einladung nennt die Nummer des laufenden Rennens (v), dann ziehen die anderen ohne Nachfrage mit */
  neustart() { if (!['fahrt', 'zaehlt'].includes(this.phase)) return false; const alt = this.nr, id = this.id; this._weg(true); this.nr = 1 + Math.random() * 1e9 | 0; this.chef = true; this.von = null; this.ruft = null; this.vorher = alt; return this._auf(id); },
  /** Wo man vor dem Rennen war und womit; bei „Noch mal“ und „Andere Strecke“ gilt der erste Ort weiter */
  _merkHeim() { if (this.heim && (this.phase || jetzt() - this.heim.t < 60e3)) return; const P = this.ctx.player, v = P.vehicle, p = v?.pos ?? P.pos; this.heim = { x: p.x, z: p.z, h: v?.heading ?? P.heading ?? 0, v: v ?? null, t: jetzt() }; },
  /** Ganz raus: Rennen weg, zurück an den Ort von vorher, wenn es ihn noch gibt mit dem Fahrzeug von vorher. Die anderen fahren weiter */
  async raus(still) {
    if (!this.phase || this.gehtRaus) return; this.gehtRaus = true; const { ctx } = this, { ui, player: P, world: W } = ctx, o = this.heim;
    try {
      if (!still && this.nr && this.phase !== 'tafel') this._sende({ w: 'aus' }); this.laufNr++; if (this.tafel) this._tafelWeg(); P.lock('raus'); await ui.fade(true, 240); this._weg(true); this.heim = null;
      if (o) { P.teleport(o.x, o.z, o.h); await Promise.race([W.loadAround?.(o.x, o.z, 600), warte(7000)]); if (o.v && !o.v.removed && !o.v.wrack && !o.v.driver) { o.v.place(o.x, o.z, o.h); o.v.vel?.set?.(0, 0, 0); P.enter(o.v); } else P.teleport(o.x, o.z, o.h); ctx.cam?.snap?.(); }
      await warte(250); ui.toast({ de: 'Raus aus dem Rennen. Du bist wieder da, wo du vorher warst.' }, { icon: 'auto' });
    } catch (e) { console.error('[rennen] raus', e); this._weg(true); } finally { P.unlock('raus'); ui.fade(false, 260); this.gehtRaus = false; }
  },
  mit() { const R = this.ruft; if (!R || this.phase && this.phase !== 'tafel' || !this.frei()) return false; this._merkHeim(); this._weg(true); this.nr = R.n; this.chef = false; this.von = R.id; this.ruft = null; this.ctx.ui.prompt('rennen', null); return this._auf(R.s); },
  async _auf(id) {
    const { ctx } = this, { ui, player: P, vehicles: V, world: W, traffic: T } = ctx, lauf = this.laufNr = (this.laufNr ?? 0) + 1, da = () => lauf === this.laufNr && this.phase === 'auf'; this.phase = 'auf'; this.steht = false; this.zw = []; this.diff = null; this.fest = this.falsch = this.sinkt = 0; this.id = id; this.bereitS = jetzt(); this.start = null; this.fertig = 0; this.sendT = 0; this.ersterZiel = null; this.andere.clear();
    if (ctx.menu?.open) ctx.menu.resume(); ctx.map?.close?.(); ctx.waffe?.an && ctx.waffe.weg?.(); P.lock('rennen');
    try {
      await ui.fade(true, 240); if (!da()) return false; const S = this.S = this._strecke(id); const platz = this.raum ? ctx.zusammen.platz ?? 0 : 1, q = S.punkt(-9, (platz - 1) * (S.flug ? 11.5 : 2.7));
      if (P.vehicle) P.exit(true, true); P.teleport(q.x, q.z, q.h); await Promise.race([W.loadAround?.(q.x, q.z, 600), warte(7000)]); if (!da()) return false;
      this.dichte = T?.density ?? 1; T?.setDensity?.(0); this.leute?.(); this.leute = ctx.peds?.sperre?.({ x: q.x, z: q.z, r: 1e5 }) ?? null; /* Verkehr und Leute würfelt jedes Gerät selbst: im Rennen weg, damit alle dieselbe Strecke haben */ if (V.parking) V.parking.on = false; if (!S.flug) this._raeume(S); T?.frisch?.(); for (const c of [...T?.cars ?? []]) T.remove(c); if (T?.police) { T.police.stop?.(); T.police.anruf = 0; }
      for (const v of [...V.list]) if (v !== V.own && v !== ctx.schwalbe?.mine && hypot(v.pos.x - q.x, v.pos.z - q.z) < 14 && v.driver !== 'player') { if (v.slot) { v.slot.v = null; V.parking?.slots?.delete(v.slot.key); } V.remove(v); }
      for (const v of new Set([V.own, ctx.schwalbe?.mine])) if (v?.pos && !v.removed && hypot(v.pos.x - q.x, v.pos.z - q.z) < 40) { const w = S.punkt(-36 - (v === V.own ? 0 : 7), 5.2); v.place(w.x, w.z, w.h); v.vel?.set?.(0, 0, 0); } // das eigene Auto wartet am Rand hinter dem Start
      const v = this.v = V.spawn(S.D.wagen, q.x, q.z, q.h, { temp: true, color: FARBE[this.raum ? platz : 0] }); v.enterable = true; v.owned = true; P.enter(v); v.exitable = false; v.starten?.(true); if (S.flug) v.eject = false; this.schmuck = S.flug ? new Ringe(ctx, S) : new Schmuck(ctx, S); this.tor = this.fehl = 0; this.p = -9; this.tiefst = 0; this.neben = 0; this._zug(-9); ctx.map?.sperre?.({ de: 'Mitten im Rennen geht das nicht.' }); ctx.cam?.snap?.(); this._anzeige(); await warte(350); if (!da()) return false; await ui.fade(false, 260); this.steht = true; this.bereitS = jetzt(); return true;
    } catch (e) { console.error('[rennen]', e); ui.fade(false, 200); if (this.phase) this.aus(); ui.toast({ de: 'Das Rennen fällt aus. Die Strecke ist gerade nicht auffindbar.' }, { icon: 'warnung' }); return false; } finally { if (lauf === this.laufNr && !this.phase) ui.fade(false, 200); }
  },

  // ---------------------------------------------------------------- Post (zusammen.js); alles von draußen wird geprüft
  post(id, m, d) {
    const n = d.n; if (!Number.isInteger(n) || n < 1 || n > 2e9) return; const j = jetzt();
    if (d.w === 'best') { if (d.b && typeof d.b === 'object') for (const [k, t] of Object.entries(d.b).slice(0, 40)) this.rek.fremde(m.name, k, t); return; }
    if (d.w === 'ruf') { if (typeof d.s !== 'string' || !Object.hasOwn(STRECKEN, d.s)) return; const anders = d.f !== FASSUNG ? 'muss einmal neu laden' : d.e !== this.ctx.zusammen.edition ? 'hat eine andere Jahreszeit' : ''; if (anders) { if (this.anders !== n) { this.anders = n; this.ctx.ui.toast({ de: d.f !== FASSUNG ? `${m.name} will ein Rennen fahren, aber ihr habt verschiedene Fassungen. Ladet beide die Seite neu.` : `${m.name} will ein Rennen fahren. Stellt unter „Zusammen spielen“ erst die gleiche Jahreszeit ein.` }, { icon: 'auto' }); } this.ctx.zusammen.raum.sende({ k: 'rennen', w: 'nein', n, g: anders }, id); return; } if (d.v && n !== this.nr && (d.v === this.nr && ['fahrt', 'zaehlt', 'auf'].includes(this.phase) || this.chef && d.v === this.vorher && this.phase === 'auf' && n < this.nr /* beide zugleich gedrückt: die kleinere Nummer gilt */)) { this._weg(true); this.nr = n; this.chef = false; this.von = id; this.vorher = 0; this.ruft = null; this.ctx.ui.toast({ de: `${m.name} startet das Rennen neu.` }, { icon: 'auto' }); this._auf(d.s); return; } if (this.phase && this.phase !== 'tafel') { if (n !== this.nr) this.ctx.zusammen.raum.sende({ k: 'rennen', w: 'nein', n, g: 'rennt' }, id); return; } if (n === this.abgelehnt) return this.ctx.zusammen.raum.sende({ k: 'rennen', w: 'nein', n, g: 'nein' }, id); if (!this.frei()) this.ctx.zusammen.raum.sende({ k: 'rennen', w: 'nein', n, g: 'zu tun' }, id); if (this.ruft?.n !== n) { this.ctx.audio?.play?.('notify', { vol: .6 }); this.ruft = { n, id, s: d.s, seit: j }; } this.ruft.t = j; return; }
    if (d.w === 'aus' && this.ruft?.n === n && this.ruft.id === id) this.ruft = null; if (n !== this.nr || !this.phase) return;
    const q = this.andere.get(id) ?? { p: -9, f: 0, name: m.name, platz: m.platz }; q.name = m.name; q.platz = m.platz; q.t = j;
    if (d.w === 'da') { q.b = d.b === true; q.nein = null; this.andere.set(id, q); } else if (d.w === 'nein') { q.nein = d.g === 'nein' ? 'fährt nicht mit' : ['muss einmal neu laden', 'hat eine andere Jahreszeit'].includes(d.g) ? d.g : 'hat gerade zu tun'; this.andere.set(id, q); }
    else if (d.w === 'los' && id === this.von && Number.isFinite(d.t) && d.t > -3000 && d.t < 8000) { if (!this.andere.has(id)) this.andere.set(id, q); const t = j + d.t - (m.laufzeit ?? 30); if (this.phase === 'auf') this._los(t); else if (this.phase === 'zaehlt') this.start = min(this.start, t); /* die schnellste Nachricht ist die genaueste */ }
    else if (d.w === 's' && Number.isFinite(d.p) && Number.isFinite(d.f)) { q.nein = null; q.p = max(-50, min(this.S?.ganz + 50 || 0, d.p)); if (!q.f && d.f > 3000 && d.f < 36e5) { q.f = d.f; this.rek.fremde(m.name, this.id, d.f); this.ersterZiel ??= j; if (this.phase === 'fahrt') this.ctx.ui.toast({ de: `${q.name} ist im Ziel: ${zeit(q.f)}` }, { icon: 'ziel' }); this._tafelNeu(); } this.andere.set(id, q); }
    else if (d.w === 'aus') { this.andere.delete(id); if (id === this.von && this.phase === 'auf') { this.ctx.ui.toast({ de: `${m.name} hat das Rennen abgesagt.` }, { icon: 'auto' }); this.raus(true); } else if (this.phase !== 'tafel') this.ctx.ui.toast({ de: `${m.name} ist ausgestiegen.` }, { icon: 'auto' }); this._tafelNeu(); }
  },
  gegner() { return [...this.andere.values()].filter((q) => !q.nein); },
  _los(t) { this.start = t; this.phase = 'zaehlt'; this.zahl = 4; this.ctx.ui.prompt('rennen', null); },

  // ---------------------------------------------------------------- Je Bild
  /** Schwalben-Cup: jeder Fahrer trägt die DDR-Fahne als Umhang, bis das Rennen vorbei ist */
  _fahnen(dt) {
    const an = this.phase && this.v && this.S?.D.wagen === 'schwalbe'; if (!an && !this.fahnen?.L.size) return; const wer = new Map(); if (an) { wer.set('ich', this.ctx.player.person); for (const [id, q] of this.andere) { const p = !q.nein && this.raum?.leute.get(id)?.fig; if (p) wer.set(id, p); } }
    (this.fahnen ??= new Fahnen()).takt(wer, this.ctx.paused ? 0 : dt);
  },
  frame(real) {
    this._fahnen(real);
    const { ctx } = this, { ui, input: I, player: P } = ctx, j = jetzt(), R = this.ruft;
    if (R && (!this.raum || j - R.t > 4000 || !this.raum.leute.has(R.id))) this.ruft = null;
    if (this.ruft && (!this.phase || this.phase === 'tafel')) { const an = !this.gehtRaus && this.frei() && !ctx.paused && !this.tafel && !ui.isOpen?.(); ui.prompt('rennen', an ? { de: `Rennen gegen ${this.raum.leute.get(R.id).name}: ${STRECKEN[R.s].name}` } : null, { key: 'talk' }); if (an && I.pressed('talk')) { I.eat('talk'); this.mit(); } } else if (!this.phase && this.zeigte) ui.prompt('rennen', null); this.zeigte = !!this.ruft; this._teile(); if (this.gehtRaus) return; this._hier(real); if (!this.phase) return;
    if (ctx.traffic?.police) ctx.traffic.police.ruhe = max(ctx.traffic.police.ruhe, 3); for (const [id] of this.andere) if (!this.raum?.leute.has(id)) { this.andere.delete(id); this._tafelNeu(); }
    if ((this.sendT -= real) <= 0 && this.nr) { const w = this.phase; this.sendT = w === 'fahrt' || w === 'tafel' ? .25 : 1; if (this.raum) { if (w === 'auf') { if (this.chef) this._ruft(this.id); this._sende({ w: 'da', b: this.steht }); } else if (w === 'zaehlt' && this.chef) { this.sendT = .3; this._sende({ w: 'los', t: round(this.start - j) }); } else if (w === 'fahrt' || w === 'tafel') this._sende({ w: 's', p: round(this.p), f: round(this.fertig) }); } }
    if (this.phase !== 'tafel') { if (I.down('use')) { if ((this.rausT = (this.rausT ?? 0) + real) > .9) { this.rausT = 0; I.eat('use'); return void this.raus(); } } else this.rausT = 0; }
    if (this.phase === 'auf') return this._warten(j); if (this.phase === 'tafel') { if (!this.tafelZu && (this.tT = (this.tT ?? 0) - real) <= 0) { this.tT = .5; this._tafelNeu(); } return; }
    const v = this.v; if (!v || v.removed || P.vehicle !== v) { if (!v || v.removed) return this.aus(); if (ctx.paused) return; /* von der Schwalbe gefallen: das Rennen läuft weiter */ if (v.type !== 'schwalbe' || P.vehicle) return this.aus(); }
    if (this.phase === 'zaehlt') { const z = Math.ceil((this.start - j) / 1000); if (z < this.zahl && z > 0) { this.zahl = z; ui.banner({ de: String(z) }, '', { big: true, ms: 700 }); ctx.audio?.play?.('count'); } if (j < this.start) return this._bild(j); this.phase = 'fahrt'; this.sendT = 0; P.unlock('rennen'); ui.banner({ de: 'Los!' }, '', { big: true, ms: 800 }); ctx.audio?.play?.('go'); }
    this._fahrt(real, j);
  },
  _warten(j) {
    const { ui, input: I } = this.ctx, Z = this.raum, L = Z ? [...Z.leute.keys()].map((id) => this.andere.get(id) ?? null) : [], offen = L.filter((q) => !q || !q.nein && !q.b).length, dabei = L.filter((q) => q && !q.nein && q.b).length; if (!this.steht) return;
    if (this.chef) { if (!offen && (dabei || !Z || j - this.bereitS > 2500)) { if (j - this.bereitS > 700) this._los(j + 3900); return; } const kann = dabei > 0; ui.prompt('rennen', kann ? { de: 'Ohne die anderen starten' } : null, { key: 'talk' }); if (kann && I.pressed('talk')) { I.eat('talk'); this._los(j + 3900); return; } if (j - this.bereitS > 90000) { ui.toast({ de: 'Keiner kommt. Dann eben eine Übungsrunde.' }, { icon: 'auto' }); this._los(j + 3900); return; } }
    this._zeile(this.chef ? offen ? 'Warte auf die anderen …' : 'Gleich geht’s los' : 'Gleich geht’s los', `${STRECKEN[this.id].name} · ${dabei + 1} am Start`);
  },
  _fahrt(real, j) {
    const { ctx, S, v } = this, { ui, input: I } = ctx, q = S.nah(v.pos.x, v.pos.z, this.p, 60, S.flug ? 140 : 70), ab = q.ab < (S.flug ? 280 : NEBEN); if (ab) { this.p = q.s; this.neben = 0; } else this.neben += real; this.tiefst = max(this.tiefst, this.p);
    const dreh = ab && (-sin(v.heading) * -sin(S.punkt(this.p).h) + -cos(v.heading) * -cos(S.punkt(this.p).h)) < -.4 && hypot(v.vel.x, v.vel.z) > 3; this.falsch = dreh ? (this.falsch ?? 0) + real : 0; this.fest = hypot(v.vel.x, v.vel.z) < 1.2 && j - this.start > (S.flug ? 9000 : 4000) ? (this.fest ?? 0) + real : 0;
    if (S.flug) this._ringe(); this._zwischen(j); const hilfe = this.neben > 1.5 || this.fest > 2 || v.wrack || v.sinking; ui.prompt('rennen:zurueck', hilfe ? { de: 'Zurück auf die Strecke' } : null, { key: 'skip' }); if (I.down('skip')) { if ((this.haltT = (this.haltT ?? 0) + real) > 1.1) { this.haltT = -1e3; return void this.neustart(); } } else this.haltT = 0; if (I.pressed('skip') || v.wrack && (!S.flug || (this.brennt = (this.brennt ?? 0) + real) > 1.1) || v.sinking && (this.sinkt = (this.sinkt ?? 0) + real) > .8 || this.neben > 9) { I.eat('skip'); this._zurueck(); }
    if ((this.zT = (this.zT ?? 0) - real) <= 0) { this.zT = 1.5; this._zug(this.p); } this.schmuck?.takt(real, v.pos);
    if (this.p >= S.ganz) return this._ziel(j); if (this.ersterZiel && j - this.ersterZiel > NACH * 1000) { this.fertig = 0; this._ende(); return; } this._bild(j);
  },
  /** Luftrennen: Wer am nächsten Ring vorbei ist, war drin oder zahlt drei Sekunden */
  _ringe() {
    const { S, v, ctx } = this, T = S.tore; while (this.tor < T.length && this.p >= T[this.tor].s) { const q = T[this.tor], d = hypot(v.pos.x - q.x, v.pos.y + 1.5 - q.y, v.pos.z - q.z), vor = abs((v.pos.x - q.x) * -sin(q.h) + (v.pos.z - q.z) * -cos(q.h)), r = Math.sqrt(max(0, d * d - vor * vor)); if (r < RING + KNAPP) { this.schmuck?.funken(this.tor); ctx.audio?.play?.('chime', { vol: .6, rate: .85 + this.tor * .03 }); } else { this.fehl++; this.start -= STRAFE; ctx.audio?.play?.('error', { vol: .5 }); ctx.ui.banner({ de: 'Ring verpasst' }, { de: '+3 Sekunden' }, { ms: 1300 }); } this.tor++; }
    if (this.schmuck) this.schmuck.naechster = this.tor; ctx.ui._bannerBis = max(ctx.ui._bannerBis ?? 0, jetzt() + 1500); // Ortsnamen lägen mitten auf den Ringen
  },
  /** Neue Maschine in der Luft, ein Stück vor der Stelle, an der es schiefging; ganz am Anfang wieder auf die Bahn */
  _hoch() {
    const { S, ctx } = this, luft = this.p > 700, p = luft ? this.p - 260 : -9, q = S.punkt(p, luft ? 0 : ((this.raum ? ctx.zusammen.platz ?? 0 : 1) - 1) * 11.5), f = this.v.color; this.sinkt = this.neben = this.fest = this.brennt = 0; if (ctx.player.vehicle) ctx.player.exit(true, true); if (!this.v.removed) ctx.vehicles.remove(this.v); const v = this.v = ctx.vehicles.spawn(S.D.wagen, q.x, q.z, q.h, { temp: true, color: f }); v.eject = false; v.owned = true; ctx.player.enter(v); v.exitable = false; if (luft) v.place(q.x, q.z, q.h, S.hoehe(p)); this.p = p; ctx.cam?.snap?.(); ctx.bus.emit('player:teleport', { x: q.x, y: v.pos.y, z: q.z });
  },
  _zurueck() {
    const { S, ctx } = this; if (S.flug) return this._hoch(); let v = this.v; const p = max(-4, this.p - 12), q = S.punkt(p); this.sinkt = this.neben = this.fest = 0; if (v.wrack || v.sinking || ctx.player.vehicle !== v || v.liegt) { const f = v.color; if (ctx.player.vehicle) ctx.player.exit(true, true); ctx.vehicles.remove(v); v = this.v = ctx.vehicles.spawn(S.D.wagen, q.x, q.z, q.h, { temp: true, color: f }); v.owned = true; ctx.player.enter(v); v.exitable = false; v.starten?.(true); } else { v.place(q.x, q.z, q.h); v.vel.set(0, 0, 0); } this.p = p; ctx.cam?.snap?.(); ctx.bus.emit('player:teleport', { x: q.x, y: v.pos.y, z: q.z });
  },
  /** Faden auf der Minikarte: immer die nächsten 900 m */
  _zug(s) { const { S } = this, L = [], e = min(S.ganz, s + (S.flug ? 3000 : 900)); for (let q = max(s, 0) + 8; q <= e; q += S.flug ? 40 : 12) { const p = S.punkt(q); L.push({ x: p.x, z: p.z }); } if (L.length > 1) this.ctx.map?.setRoute?.(L.at(-1).x, L.at(-1).z, { label: { de: STRECKEN[this.id].name }, punkte: L }); },
  /** Reihenfolge jetzt: [{ name, platz, p, f, ich }] */
  rang() { const L = [{ name: 'Du', platz: this.raum ? this.ctx.zusammen.platz ?? 0 : 0, p: this.p, f: this.fertig, ich: true }, ...this.gegner()]; return L.sort((a, b) => a.f && b.f ? a.f - b.f : a.f ? -1 : b.f ? 1 : b.p - a.p); },

  // ---------------------------------------------------------------- Ziel und Tafel
  _ziel(j) {
    const { ctx, id } = this, { ui, save } = ctx; this.fertig = max(3001, j - this.start); this.ersterZiel ??= j; this.sendT = 0; const E = this.rek.eigene(id, this.fertig, this.zw); this.rekord = E.neu && !!E.alt; this.spitze = E.spitze; this.geteilt.clear();
    const L = this.rang(), r = L.findIndex((q) => q.ich), viele = L.length > 1; this.geld = viele ? PREIS[r] ?? 0 : 0; if (this.geld) save.addMoney?.(this.geld, 'rennen'); ui.banner({ de: viele ? r ? `Platz ${r + 1}` : 'Gewonnen!' : 'Im Ziel' }, { de: zeit(this.fertig) + (this.rekord ? ` · neue Bestzeit, ${zeit(E.alt - this.fertig)} schneller` : '') + (this.geld ? ` · ${this.geld} €` : '') }, { big: true, ms: 2400 }); ctx.audio?.play?.(r ? 'success' : 'win'); this._ende(1700);
  },
  _ende(nach = 0) {
    const { ctx } = this, { ui } = ctx, nr = this.laufNr; this.phase = 'tafel'; this.tafelZu = false; this._anzeigeWeg(); ui.prompt('rennen:zurueck', null); ctx.map?.clearRoute?.(); ctx.map?.sperre?.(null); this._verkehr(); if (this.v) this.v.exitable = undefined; setTimeout(() => { if (this.laufNr === nr && this.phase === 'tafel') { this.schmuck?.weg(); this.schmuck = null; this._tafel(); } }, nach);
  },
  _tafelHtml() {
    const L = this.rang(), offen = L.some((q) => !q.f) && jetzt() - (this.ersterZiel ?? 0) < NACH * 1000; return `<ol>${L.map((q, i) => `<li class="${q.ich ? 'ich' : ''}"><b>${i + 1}</b><i style="background:${FARBE[q.platz] ?? FARBE[0]}"></i><span>${esc(q.name)}</span><em>${q.f ? zeit(q.f) : offen ? 'fährt noch' : 'nicht im Ziel'}</em></li>`).join('')}</ol><p>${this.spitze ? 'Streckenrekord! ' : this.rekord ? 'Neue Bestzeit für dich. ' : ''}${this.geld ? `Preisgeld: ${this.geld} €.` : ''}</p>${this._bestenliste(this.id)}${this.ruft ? `<p class="rn-ruf"><b>${esc(this.raum?.leute.get(this.ruft.id)?.name)}</b> will noch mal: ${STRECKEN[this.ruft.s].name}</p>` : ''}`;
  },
  _tafel() {
    if (this.tafel) return; const { ui } = this.ctx, d = document.createElement('div'); d.className = 'rn-tafel papier'; d.innerHTML = `<h3 class="druck">${STRECKEN[this.id].name}</h3><div class="rn-in"></div><div class="rn-kn"><button class="knopf rot" data-r="noch">Noch mal</button><button class="knopf" data-r="andere">Andere Strecke</button><button class="knopf" data-r="raus">Rennen beenden</button><button class="knopf" data-r="zu">Hier weiter${this.S?.flug ? 'fliegen' : 'fahren'}</button></div>`; this.tafel = d; this._tafelNeu();
    const zu = ui.panel(d, { modal: true, eigen: true, onEsc: () => this._tafelWeg(true), fokus: d.querySelector('[data-r=noch]') }); this.tafelSchliess = zu; d.addEventListener('click', (e) => { const r = e.target.closest('[data-r]')?.dataset.r; if (!r) return; if (r === 'raus') return void this.raus(); if (r === 'zu') { this.heim = null; return this._tafelWeg(true); } if (r === 'andere') { this._tafelWeg(true); setTimeout(() => ui.phone.open('rennen'), 200); return; } const R = this.ruft, id = this.id; this._tafelWeg(); if (R) this.mit(); else this.ruf(id); });
  },
  _tafelNeu() { const e = this.tafel?.querySelector('.rn-in'); if (!e) return; const h = this._tafelHtml(); if (h !== this.tafelH) { this.tafelH = h; e.innerHTML = h; this.tafel.querySelector('[data-r=noch]').textContent = this.ruft ? 'Mitfahren' : 'Noch mal'; } },
  _tafelWeg(ende) { this.tafelZu = true; const z = this.tafelSchliess; this.tafel = this.tafelSchliess = null; this.tafelH = null; z?.(); if (ende) { this.phase = null; this.nr = 0; this.andere.clear(); this.v = null; } },
  _verkehr() { const T = this.ctx.traffic; if (this.dichte != null) T?.setDensity?.(this.dichte); if (this.dichte != null && this.ctx.vehicles.parking) this.ctx.vehicles.parking.on = true; this.dichte = null; this.leute?.(); this.leute = null; },
  /** Geparkte Autos von der Fahrbahn nehmen; die am eigenen Platz und die Schwalbe bleiben */
  _raeume(S) { const { vehicles: V, schwalbe } = this.ctx; for (const v of [...V.list]) { if (!v.pos || v === V.own || v === schwalbe?.mine || v.driver || !v.parked && !v.slot) continue; let m = 1e9; for (let i = 0; i < S.n && m > 9; i++) m = min(m, hypot(S.x[i] - v.pos.x, S.z[i] - v.pos.z)); if (m > 9) continue; if (v.slot) { const k = v.slot.key; v.slot.v = null; V.remove(v); V.parking?.slots?.delete(k); } else V.remove(v); } },

  // ---------------------------------------------------------------- Abbrechen, aufräumen
  aus(still) { if (!this.phase) return; if (!still && this.nr) this._sende({ w: 'aus' }); this._weg(); this.heim = null; },
  _weg(gleich) {
    const { ui, player: P, map } = this.ctx; this.laufNr = (this.laufNr ?? 0) + 1; if (this.tafel) this._tafelWeg(); if (this.phase) { this._anzeigeWeg(); map?.clearRoute?.(); map?.sperre?.(null); this._verkehr(); this.schmuck?.weg(); this.schmuck = null; P.unlock('rennen'); ui.prompt('rennen', null); ui.prompt('rennen:zurueck', null); if (!gleich) ui.fade(false, 200); }
    const v = this.v; this.v = null; if (v && !v.removed) { v.exitable = undefined; if (gleich) { if (P.vehicle === v) P.exit(true, true); this.ctx.vehicles.remove(v); } } this.phase = null; this.nr = 0; this.andere.clear();
  },

  // ---------------------------------------------------------------- Bild
  _anzeige() { this._anzeigeWeg(); const e = this.el = document.createElement('div'); e.className = 'rn-bild platte'; e.innerHTML = '<b class="druck"></b><span></span><div class="rn-liste"></div>'; (this.ctx.ui.root ?? this.ctx.uiRoot).append(e); this.elS = ''; document.documentElement.classList.add('rn-an'); const ui = this.ctx.ui; if (!ui.nurMarken) ui.nurMarken = this.nur = (id) => /^(freund:|rennen:tor)/.test(id); },
  _anzeigeWeg() { this.el?.remove(); this.el = null; document.documentElement.classList.remove('rn-an'); if (this.nur && this.ctx.ui.nurMarken === this.nur) this.ctx.ui.nurMarken = null; this.nur = null; },
  _zeile(a, b, liste = '') { const e = this.el, s = a + '|' + b + '|' + liste; if (!e || s === this.elS) return; this.elS = s; e.children[0].textContent = a; e.children[1].textContent = b; e.children[2].innerHTML = liste; },
  _bild(j) {
    const { S } = this, L = this.rang(), r = L.findIndex((q) => q.ich), t = max(0, j - this.start), rd = min(S.runden, floor(max(0, this.p) / S.len) + 1), meter = max(0, S.ganz - this.p); if (this.phase === 'zaehlt') return this._zeile('Gleich geht’s los', STRECKEN[this.id].name);
    this._zeile(this.falsch > 1 ? 'Falsche Richtung!' : L.length > 1 ? `${r + 1}. von ${L.length}` : zeit(t), `${L.length > 1 ? zeit(t) + ' · ' : ''}${S.runden > 1 ? `Runde ${rd} von ${S.runden}` : `${S.flug ? `Ring ${min(this.tor + 1, S.tore.length)} von ${S.tore.length} · ` : ''}noch ${meter > 950 ? (meter / 1000).toFixed(1).replace('.', ',') + ' km' : round(meter / 10) * 10 + ' m'}`}${this.diff && j < this.diff.bis ? ` · ${this.diff.v < 0 ? '−' : '+'}${(abs(this.diff.v) / 1000).toFixed(1).replace('.', ',')} s zur Bestzeit` : ''}`, L.length > 1 ? L.map((q) => `<i style="--f:${FARBE[q.platz] ?? FARBE[0]}">${esc(q.name)}<em>${q.f ? 'Ziel' : q.ich ? '' : `${q.p > this.p ? '+' : '−'}${abs(round(q.p - this.p))} m`}</em></i>`).join('') : '');
  },

  // ---------------------------------------------------------------- Handy-App und Knöpfe im Blatt „Zusammen spielen“
  _app(el, phone) {
    el.classList.add('rn-app'); const Z = this.raum, wer = Z ? [...Z.leute.values()].map((m) => m.name).join(' und ') : '', km = (id) => { try { return (this._strecke(id).ganz / 1000).toFixed(1).replace('.', ',') + ' km'; } catch { return ''; } };
    el.innerHTML = `<p>${Z ? `Gegen ${esc(wer)}. Strecke antippen, schon stehst du am Start. Wer annimmt, kommt dazu, dann geht’s los.` : 'Strecke antippen, schon stehst du am Start. Gegen Freunde: erst „Zusammen spielen“ öffnen.'}</p>${NAMEN.map((n) => { const D = STRECKEN[n], s = this.rek.spitze(n), b = this.rek.best(n), m = this.rek.medaille(n); return `<button class="zeile" data-s="${n}"><span><b>${D.name}</b><small>${D.art}, ${km(n)}. ${D.text}<br><b class="rn-rek">${s ? `Rekord ${zeit(s.t)}${s.n ? ` von ${esc(s.n)}` : ''}${b && s.n ? `, du ${zeit(b)}` : ''}${m ? `, ${MED[m]}` : ''}` : 'Noch kein Rekord'} · ab ${D.wo}</b></small></span><i></i></button>`; }).join('')}${Z ? '' : '<button class="knopf rot breit" data-s="freunde">Freunde einladen</button>'}`;
    const klick = (e) => { const s = e.target.closest('[data-s]')?.dataset.s; if (!s) return; phone.close(); setTimeout(() => { if (s === 'freunde') { this.ctx.menu?.pause?.(); setTimeout(() => this.ctx.menu?.show?.('zusammen'), 120); } else this.ruf(s); }, 200); }; el.addEventListener('click', klick); return () => el.removeEventListener('click', klick);
  },
  _strecke(id) { let S = this.fertigeStrecken.get(id); if (!S) this.fertigeStrecken.set(id, S = new Strecke(this.ctx.world, id)); return S; },
  /** eigene Bestzeiten einmal an jeden im Raum, nach jeder Fahrt wieder */
  _teile() { const Z = this.raum; if (!Z) { this.geteilt.clear(); return; } for (const [id, m] of Z.leute) if (m.da && !this.geteilt.has(id)) { this.geteilt.add(id); const b = this.rek.meine(); if (Object.keys(b).length) this.ctx.zusammen.raum.sende({ k: 'rennen', w: 'best', n: 1, b }, id); } },
  _zwischen(j) { const k = floor(TEILE * this.p / this.S.ganz); if (k <= this.zw.length || k >= TEILE) return; const t = j - this.start, alt = this.rek.zwischen(this.id)[k - 1]; while (this.zw.length < k) this.zw.push(t); if (alt) this.diff = { v: t - alt, bis: j + 3000 }; },
  _bestenliste(id) { const L = this.rek.liste(id).slice(0, 5), z = STRECKEN[id].ziel, m = this.rek.medaille(id, this.fertig); return L.length ? `<h4>Bestenliste</h4><ol class="rn-best">${L.map((e, i) => `<li class="${e.n ? '' : 'ich'}"><b>${i + 1}</b><span>${e.n ? esc(e.n) : 'Du'}</span><em>${zeit(e.t)}</em></li>`).join('')}</ol>${z ? `<p>${m ? `Medaille: ${MED[m]}. ` : ''}${m < 3 ? `Für ${MED[m + 1]}: ${zeit(z[2 - m] * 1000)}.` : 'Mehr geht nicht.'}</p>` : ''}` : ''; },
};
