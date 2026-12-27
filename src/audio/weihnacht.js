// Weihnachten im Ton (nur Winter-Edition, im Sommer ohne jede Wirkung). ctx.audio.advent, angelegt und getaktet von audio.js.
//   Platzkonzert: Drehorgel am Karussell, kleiner Chor auf der Bühne, Spieluhr an der Pyramide, Bläser oben auf der Stadtkirche. Es spielt immer nur einer, sonst wird es Krach. Zur vollen Stunde ist der Turm dran, zuerst mit „Vom Himmel hoch".
//   Begleitmusik: regie() ersetzt die Auswahl in audio.js (Tag, Nacht, Fahrt mit der Schwalbe); auf dem Markt schweigt sie, dort hört man den Platz.
//   Schnee: name() tauscht Schritte und Reifen gegen Schnee, umwelt() macht die Stadt leiser und dumpfer, offen und hall gehören dazu.
// Für andere: play('drehorgel' | 'adventschor' | 'spieluhr' | 'turmblasen', { loop: true, pos }) stellt eine Spielstelle hin (dann entfällt die eigene an diesem Ort), sie hält sich ans Programm. advent.dran('orgel') zieht eine Stelle vor.
//   Einzelne Geräusche: tassen, schneeball, schneedach, schellenband; Schleifen: feuerkorb, schlittenglocken, karussell, markt_winter. Winterlied auf Wunsch: music('advent_menu' | 'advent_tag' | …, siehe weihnacht-stuecke.js)
import './weihnacht-stuecke.js';
import { Musik } from './music.js';
import { ease } from './graph.js';
import { KIRCHEN } from './ambience.js';
import * as PLAN from '../world/weihnachtsmarkt-plan.js';
const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, R = Math.random, MITTE = { x: -8, z: 0 };
/** Spielstellen: Klangname, Ort, Höhe über Grund, ref/max in Metern, Stücke der Reihe nach */
const STELLEN = {
  orgel: { name: 'drehorgel', p: PLAN.KARUSSELL ?? { x: 7.6, z: 2.9 }, h: 2.4, vol: 1.7, ref: 9, max: 105, lieder: ['advent_orgel2', 'advent_orgel', 'advent_orgel3'] },
  chor: { name: 'adventschor', p: PLAN.BUEHNE ?? { x: 6.2, z: -15.4 }, h: 1.9, vol: 1.9, ref: 10, max: 95, lieder: ['advent_chor_himmel', 'advent_chor_ros', 'advent_chor_stille'] },
  spieluhr: { name: 'spieluhr', p: PLAN.PYRAMIDE ?? { x: 15.4, z: -7.2 }, h: 2.4, vol: 1.6, ref: 5, max: 42, nur: 24, lieder: ['advent_spieluhr', 'advent_spieluhr2'] },
  turm: { name: 'turmblasen', p: { x: KIRCHEN.stadt.x, z: KIRCHEN.stadt.z }, h: 44, vol: 1.6, ref: 62, max: 480, lieder: ['advent_turm', 'advent_turm2'] },
};
const FOLGE = ['orgel', 'chor', 'orgel', 'spieluhr'], LISTE = { tag: ['advent_tag', 'advent_ros'], nacht: ['advent_nacht', 'advent_ros'], elbe: ['river', 'advent_ros'], schwalbe: ['advent_schwalbe'] };
const TIEF = 'step_tiefschnee', FEST = 'step_schneestein', TAUSCH = { step_grass: TIEF, step_field: TIEF, step_forest: TIEF, step_sand: TIEF, step_gravel: TIEF, step_ballast: TIEF, step_mud: TIEF, step_snow: TIEF, step_stone: FEST, step_cobble: FEST, step_paving: FEST, step_asphalt: FEST, rollen: 'rollen_schnee', rollen_kopf: 'rollen_kopfschnee', rollen_kies: 'rollen_schnee', skid: 'rollen_schnee' };

/** eine Spielstelle in Hörweite: eigene kleine Musikmaschine, die in den verorteten Ausgang eines Griffs spielt */
class Stelle {
  constructor(W, art, ac, out) {
    const { A } = W; this.W = W; this.art = art; this.tor = ac.createGain(); this.tor.connect(out); this.hall = W.halle.pop() ?? ac.createConvolver(); this.hin = ac.createGain(); this.hin.gain.value = art === 'turm' || art === 'chor' ? .8 : .45; try { this.hall.buffer ??= A.g.plate.in.buffer; } catch { /* Hall noch nicht gerechnet: dann trocken */ }
    this.punkt = ac.createGain(); this.punkt.channelCount = 1; this.punkt.channelCountMode = 'explicit'; this.punkt.gain.value = 1.3; this.punkt.connect(this.tor); // direkt: ein Punkt im Raum, nur der Hall ist breit
    this.hin.connect(this.hall); this.hall.connect(this.tor); this.M = new Musik(ac, A.g, A.bank, this.punkt); this.M.send = this.hin; this.M.heat = .6; W.stellen.add(this);
  }
  get spielt() { return !!this.M.cur; }
  stop(s = .3) { this.W.stellen.delete(this); this.M.play(null, { fade: s }); setTimeout(() => { for (const o of this.M.old) o.kill(); this.M.old.length = 0; for (const n of [this.hin, this.hall, this.punkt, this.tor]) n.disconnect(); if (this.hall.buffer) this.W.halle.push(this.hall); }, s * 1000 + 250); }
}

export class Weihnacht {
  constructor(A) {
    this.A = A; const { ctx } = A; this.halle = []; /* gebrauchte Hallräume: ein neuer kostet 20 ms */ this.stellen = new Set(); this.griffe = new Map(); this.zaehler = {}; this.i = 0; this.t = 0; this.pause = 5; this.jetzt = null; this.stunde = true; this.fern = 1e4; this.fahrt = 0; this.gr = null; this.lied1 = {}; this.dach = 30;
    for (const [art, S] of Object.entries(STELLEN)) A.register(S.name, (ac, out) => { const q = new Stelle(this, art, ac, out); return { stop: (s) => q.stop(s) }; }, { ref: S.ref, max: S.max, send: 0, dur: 3600 });
    ctx.bus.on('edition', () => this.wechsel()); ctx.bus.on('sky:hour', () => { this.stunde = true; });
    ctx.bus.on('player:enter', () => { if (this.an && this.moped(ctx.player?.vehicle)) A.play('schellenband', { pos: ctx.player.pos, vol: .35 }); }); // im Winter hängt eine Schelle am Lenker
  }
  get an() { return !!this.A.ctx.edition?.winter; }
  /** der Markt hat auf: sagt der Markt selbst, sonst nach der Uhr */
  get markt() { const m = this.A.ctx.weihnachtsmarkt, h = this.A.ctx.sky?.hour ?? 15; return typeof m?.offen === 'boolean' ? m.offen : h > 10.6 && h < 21.6; }
  /** die Lichter brennen noch: nach Feierabend bleiben Spieluhr, Turm und Feuerkörbe */
  get abend() { const m = this.A.ctx.weihnachtsmarkt, h = this.A.ctx.sky?.hour ?? 15; return this.markt || (Number.isFinite(m?.lichtSoll) ? m.lichtSoll > .5 : h > 10.6 && h < 22); }
  /** der Turm bläst gerade: solange schlägt die Uhr nicht */
  get blaest() { return this.jetzt?.art === 'turm' && this.jetzt.spielt; }
  moped(v) { return /^(moped|schwalbe)/.test(v?.type ?? ''); }
  /** Ausgang der Umgebung bei offener Tür (Hz) und Hall der Häuser: Schnee schluckt beides */
  get offen() { return this.an ? 7800 : 19000; }
  get hall() { return this.an ? .5 : 1; }
  /** Winterfassung eines Klangs; drinnen bleibt der Boden trocken */
  name(n, p) { const z = this.an ? TAUSCH[n] : null; return !z || n[0] === 's' && p && this.A.ctx.innen?.at?.(p.x, (p.y ?? 0) + 1, p.z) ? n : z; }
  /** Winterfassung eines Stücks */
  lied(n) { return this.an && n === 'menu' ? 'advent_menu' : n; }

  wechsel() { const { A } = this; this.jetzt = null; this.pause = 3; this.stunde = true; this.zaehler = {}; this.i = 0; this.fahrt = 0; this.gr = null; if (!this.an) this.raeume(); A.pause = { t: 99, bis: 0 }; if (A.funk?.an && A.funk.i >= A.funk.zahl) A.funk.einschalten(1); }
  raeume() { for (const g of this.griffe.values()) g.stop(.8); this.griffe.clear(); }
  /** Spielstellen, Feuerkörbe und Karussell hinstellen oder wegnehmen. auf = Buden offen, da = Lichter an */
  stelle(da, auf) {
    const { A } = this, { world } = A.ctx; if (!da) { if (this.griffe.size) this.raeume(); return; } const setz = (k, n, p, h, o) => { let g = this.griffe.get(k); if (!auf && o.zu) { g?.stop(1); this.griffe.delete(k); return; } for (const q of A.griffe) if (q !== g && q.loop && q.name === n && !this.meine(q) && (o.ueberall || Math.hypot(q.pos?.x - p.x, q.pos?.z - p.z) < 5)) { g?.stop(.3); this.griffe.delete(k); return; } if (!g || g.tot) this.griffe.set(k, A.play(n, { loop: true, amb: true, pos: { x: p.x, y: (world?.height?.(p.x, p.z) ?? 8) + h, z: p.z }, ...o })); };
    for (const [art, S] of Object.entries(STELLEN)) setz(art, S.name, S.p, S.h, { vol: S.vol, ueberall: true, zu: art === 'orgel' || art === 'chor' }); setz('dreh', 'karussell', STELLEN.orgel.p, .4, { vol: .2, zu: true }); setz('rad', 'karussell', PLAN.RAD, 1.2, { vol: .12, zu: true }); (PLAN.KOERBE ?? []).forEach(([x, z], i) => setz('korb' + i, 'feuerkorb', { x, z }, .7, { vol: .75 }));
  }
  meine(q) { for (const g of this.griffe.values()) if (g === q) return true; return false; }

  /** alle 120 ms: Noten nachlegen */
  noten() { for (const q of this.stellen) q.M.tick(); }
  /** je Bild; arbeitet viermal je Sekunde */
  tick(real) {
    this.t += real; if (this.t < .25) return; const d = this.t; this.t = 0; if (!this.an) return; const { A } = this, { ctx } = A, P = ctx.player?.pos ?? A.L, v = ctx.player?.vehicle, sp = Math.abs(v?.speed ?? 0); this.fern = Math.hypot(P.x - MITTE.x, P.z - MITTE.z);
    if (this.moped(v)) { this.fahrt = sp > 5 ? Math.min(12, this.fahrt + d * 3) : Math.max(0, this.fahrt - d * (sp < 1 ? 1 : .3)); this.tempo = (this.tempo ?? .4) + (cl(.15 + sp / 20) - (this.tempo ?? .4)) * .3; } else this.fahrt = Math.max(0, this.fahrt - d * 5);
    if (A.musik) A.musik.heat = A.musik.id === 'advent_schwalbe' ? this.tempo ?? .5 : A.hitze;
    this.stelle(ctx.playing && this.abend && this.fern < 700, this.markt);
    // leiser, wenn jemand spricht, wenn die Begleitmusik läuft oder die Musik ganz aus ist
    const m = A.musik?.id ? .25 : 1, z = Math.min(1, A.vol.music * 2.5) * (A.now < A.duckBis ? .4 : 1) * m; for (const q of this.stellen) ease(q.tor.gain, z, A.ac, .4);
    if (this.jetzt && (!this.jetzt.spielt || !this.stellen.has(this.jetzt))) { this.jetzt = null; this.pause = Math.max(this.pause, 5 + R() * 9); } if (ctx.weihnachtsmarkt?.karussell?.fahrt || ctx.weihnachtsmarkt?.rad?.fahrt && !this.blaest) this.dran('orgel'); /* wer Karussell oder Riesenrad fährt, bekommt die Orgel */ if (this.jetzt || (this.pause -= d) > 0 || A.mg) return; this.naechster();
  }
  /** diese Stelle spielt als Nächste, sofort: 'orgel' | 'chor' | 'spieluhr' | 'turm' */
  dran(art) { if (this.jetzt?.art === art) return; const q = this.finde(art); if (!q) return; this.jetzt?.M.play(null, { fade: .8 }); this.los(q); }
  finde(art) { for (const q of this.stellen) if (q.art === art) return q; return null; }
  los(q) { const L = STELLEN[q.art].lieder, n = this.zaehler[q.art] ?? 0; this.zaehler[q.art] = n + 1; this.jetzt = q; q.M.play(L[n % L.length], { fade: .2 }); }
  naechster() {
    const { A } = this;
    if (this.stunde) { const q = this.finde('turm'); if (q) { if (A.umwelt.schlag.length) return; /* erst ausschlagen lassen */ this.stunde = false; this.los(q); return; } }
    for (let k = 0; k < FOLGE.length; k++) { const art = FOLGE[this.i++ % FOLGE.length], q = this.finde(art), S = STELLEN[art]; if (!q || S.nur && Math.hypot(A.L.x - S.p.x, A.L.z - S.p.z) > S.nur) continue; this.los(q); return; } this.pause = 2;
  }
  /** Platz oder Turm sind so nah, dass Begleitmusik stören würde */
  get still() { const rast = this.fahrt > 4; if (this.fern < (rast ? 0 : this.markt ? 66 : 27) && this.abend) return true; return !rast && this.blaest && this.fern < 210; }
  /** Begleitmusik im Winter. id: was der Sommer jetzt spielen würde */
  regie(dt, id) {
    const { A } = this, M = A.musik, p = A.pause, gr = this.still ? 'still' : this.fahrt > 4 ? 'schwalbe' : id === 'night' ? 'nacht' : id === 'river' ? 'elbe' : 'tag', alt = this.gr; this.gr = gr;
    if (gr === 'still') { if (M.id) M.play(null, { fade: 4 }); A.pause = { t: 0, bis: 5 }; return; }
    const L = LISTE[gr], los = (f) => { const n = this.lied1[gr] = (this.lied1[gr] ?? -1) + 1; M.play(L[n % L.length], { fade: f }); A.pause = { t: 0, bis: 0 }; };
    if (M.id && !L.includes(M.id)) { if (gr === 'schwalbe' || M.id === 'advent_schwalbe' || p.t > 70 || !/^(advent_(tag|ros|nacht)|river)$/.test(M.id)) los(gr === 'schwalbe' ? 1.2 : 3); return; }
    if (M.id) { if (p.t > (gr === 'schwalbe' ? 300 : 215)) { M.play(null, { fade: 7 }); A.pause = { t: 0, bis: 35 + R() * 50 }; } } else if (p.t > p.bis || gr === 'schwalbe' && alt !== 'schwalbe' && p.t > 12) los(2);
  }
  /** Betten der Stadt im Winter; U = Umwelt, S = Sollpegel, q = { nah, aussen, h } */
  umwelt(U, S, { nah, aussen, h, d }) {
    if (!this.an) return; const auf = this.markt ? 1 : 0; S.markt_winter = auf * Math.exp(-((this.fern / 46) ** 2)) * .42 * nah * aussen; S.crowd *= auf ? .45 : .25; S.heuschrecken = S.crickets = 0; S.leaves *= .3; S.verkehr *= .55; S.stille = 0; S.schneestille = .5 * aussen;
    if (h > 16.4 || h < 7.7) U.warte.vogel = Math.max(U.warte.vogel, 2); // Vögel richten sich nach der Wintersonne
    if ((this.dach -= d) < 0) { this.dach = 45 + R() * 90; if (U.e.haus > .3 && U.innen < .3) { const a = R() * 6.283, r = 14 + R() * 22, { L } = this.A; this.A.play('schneedach', { pos: { x: L.x + Math.cos(a) * r, y: L.y + 3, z: L.z + Math.sin(a) * r }, vol: .6, amb: true }); } }
  }
  /** für Tests */
  stand() { return { an: this.an, markt: this.markt, fern: +this.fern.toFixed(0), stellen: [...this.stellen].map((q) => q.art), jetzt: this.jetzt && [this.jetzt.art, this.jetzt.M.id, this.jetzt.M.cur?.bars], griffe: this.griffe.size, gruppe: this.gr, fahrt: +this.fahrt.toFixed(1), tempo: this.tempo && +this.tempo.toFixed(2), pause: +this.pause.toFixed(1) }; }
}
