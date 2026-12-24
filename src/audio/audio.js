// Der ganze Ton des Spiels, vollständig gerechnet (keine Dateien). Startet erst nach einer Geste, schläft in fremden Tabs.
//   play(name, {pos, vol, rate, loop, delay, follow, surface, ref, max}) -> {stop(s), setVolume, setRate, setPos, playing}
//   engine(art) -> {setRpm(0..1), setLoad(0..1), setPos, setVolume, stop} ; voice(seed, text, {pos, vol}) -> {stop, duration, done, level()} ; music(name|null|'aus') ; heat(0..1) ; radio(next)
//   ambient(name|null, vol) ; register(name, fn | rezept) ; setVolume(kanal, v) ; duck(s, tiefe)
import { Bank } from './bank.js';
import { buildGraph, ease, lauf, musikPegel } from './graph.js';
import { FX, ALIAS, SURF } from './fx.js';
import { Engines } from './engines.js';
import { Musik } from './music.js';
import { TRACKS, MUSIKNAME } from './tracks.js';
import { Umwelt } from './ambience.js';
import { Radio, SENDER } from './radio.js';
import { stimme, plan } from './voice.js';
import { Weihnacht } from './weihnacht.js';
import { Kit, level } from './dsp.js';
const KANAL = { master: 'master', volume: 'master', gesamt: 'master', music: 'music', musik: 'music', effects: 'effects', sfx: 'effects', effekte: 'effects', ambience: 'ambience', ambient: 'ambience', umgebung: 'ambience', voices: 'voices', voice: 'voices', stimmen: 'voices' };
const VORRAT = ['click', 'hover', 'back', 'count', 'go', 'success', 'fail', 'fanfare', 'coin', 'pickup', 'collect', 'hit', 'thud', 'whoosh', 'jump', 'land', 'door', 'horn', 'splash', 'bounce', 'ball', 'pop', 'crash', 'notify', 'step_asphalt', 'step_cobble', 'step_paving', 'step_grass', 'step_stone', 'step_gravel', 'step_wood'];
const MG = { strasse: 'race', sport: 'race', elbe: 'river', luft: 'day', stadt: 'festival', geschick: 'festival' };
const num = (v, d) => Number.isFinite(v) ? v : d;

/** führt f aus und merkt sich alle Quellen, die dabei entstehen: eigene Klänge nennen ihre Dauer oft nicht, ihre Quellen melden das Ende aber selbst */
const belausche = (ac, f) => { const Q = [], M = ['createBufferSource', 'createOscillator', 'createConstantSource'].filter((m) => ac[m]), alt = M.map((m) => [m, Object.hasOwn(ac, m), ac[m]]); for (const [m, , u] of alt) ac[m] = () => { const s = u.call(ac); Q.push(s); return s; }; try { return [f(), Q]; } finally { for (const [m, eigen, u] of alt) if (eigen) ac[m] = u; else delete ac[m]; } };

/** Griff auf einen Klang. Schleifen außer Hörweite schlafen und wachen von selbst wieder auf. */
class Griff {
  constructor(A, name, d, o) { this.A = A; this.name = name; this.d = d; this.o = o; this.vol = num(o.vol, 1); this.rate = num(o.rate, 1); this.loop = !!o.loop; this.pos = o.pos && Number.isFinite(o.pos.x + o.pos.z + (o.pos.y ?? 0)) ? { x: o.pos.x, y: o.pos.y ?? 0, z: o.pos.z } : null; this.follow = o.follow?.position ?? o.follow ?? null; if (this.follow) { this.pos = { x: 0, y: 0, z: 0 }; this.#folge(); } this.ref = o.ref ?? d.ref ?? 6; this.max = o.max ?? d.max ?? 90; this.tot = false; this.n = null; this.dist = 0; }
  #folge() { const f = this.follow; this.pos.x = f.x; this.pos.y = f.y; this.pos.z = f.z; }
  get playing() { return !this.tot && !!this.n; }
  /** Pegel am Ohr aus Abstand */
  hör() { if (this.follow) this.#folge(); if (!this.pos) { this.dist = 0; return this.vol; } const { L } = this.A, d = this.dist = Math.hypot(this.pos.x - L.x, this.pos.y - L.y, this.pos.z - L.z), x = d / this.max; return !(x < 1) ? 0 : this.vol * this.ref / (this.ref + Math.max(0, d - this.ref)) * (1 - x * x); }
  stop(s = .06) { if (this.tot) return; this.tot = true; this.A.griffe.delete(this); this.#aus(Math.max(.012, s)); }
  setVolume(v) { this.vol = Math.max(0, num(v, 0)); if (this.n) ease(this.n.g.gain, this.hör(), this.A.ac, .03); return this; }
  setRate(r) { this.rate = Math.max(.05, num(r, 1)); this.n?.s?.playbackRate?.setTargetAtTime(this.rate * this.n.r0, this.A.ac.currentTime, .03); this.n?.c?.setRate?.(r); return this; }
  setPos(x, y, z) { if (x == null) return this; const p = this.pos ??= { x: 0, y: 0, z: 0 }; if (typeof x === 'object') { p.x = x.x; p.y = x.y ?? 0; p.z = x.z; } else { p.x = x; p.y = y ?? 0; p.z = z; } if (this.n && !this.n.pan) this.schlaf(); return this; }
  schlaf() { this.#aus(.08); }
  #aus(s) { const n = this.n; this.n = null; if (!n) return; const { ac } = this.A, t = ac.currentTime; try { n.g.gain.cancelScheduledValues(t); n.g.gain.setTargetAtTime(0, t, s / 3.2); n.s?.stop(t + s * 1.6); n.c?.stop?.(s); } catch { /* schon zu Ende */ } setTimeout(() => this.#ab(n), s * 1700 + 80); }
  #ab(n) { for (const k of [n.s, n.g, n.pan, n.lp, n.send]) k?.disconnect(); }
  /** Knoten aufbauen; b = Lagereintrag oder null (eigener Klang) */
  an(b, v) {
    const { A, o, d } = this, { ac, g } = A, n = { r0: 1 }, t = ac.currentTime, gain = n.g = ac.createGain(), kanal = o.ch ?? d.ch, ziel = o.radio ? g.radio : kanal === 'voices' ? g.rede : o.amb || kanal === 'ambience' ? g.amb : o.ui || !this.pos && !this.loop ? g.ch.effects : g.world; let raus = gain;
    if (this.pos) { const a = A.L.pan(this.pos, this.dist); n.pan = ac.createStereoPanner(); n.pan.pan.value = a.pan; raus.connect(n.pan); raus = n.pan; if (this.dist > 14 || this.loop || a.back) { n.lp = ac.createBiquadFilter(); n.lp.type = 'lowpass'; n.lp.Q.value = .3; n.lp.frequency.value = this.dumpf(a); raus.connect(n.lp); raus = n.lp; } }
    raus.connect(ziel); n.aus = raus; const send = o.send ?? (this.pos ? d.send ?? .12 : 0); if (send && !o.ui) { n.send = ac.createGain(); n.send.gain.value = send; raus.connect(n.send); n.send.connect(g.street.in); if (A.umwelt?.innen > .05) n.send.connect(g.church.in); }
    const delay = Math.max(0, num(o.delay, 0)) + (this.pos && d.far && this.dist > 60 ? this.dist / 343 : 0); if (b) { const s = n.s = ac.createBufferSource(); s.buffer = b.buf; n.r0 = this.loop ? 1 : 1 + (Math.random() - .5) * 2 * (d.var ?? 0); s.playbackRate.value = this.rate * n.r0; s.connect(gain); if (this.loop) { s.loop = true; gain.gain.setValueAtTime(0, t); gain.gain.setTargetAtTime(v, t, .04); s.start(t + delay, b.loop ? Math.random() * b.buf.duration : 0); } else { gain.gain.value = v; s.start(t + delay); if (b.loop) { const D = o.dur ?? (d.one || 2); gain.gain.setValueAtTime(0, t + delay); gain.gain.linearRampToValueAtTime(v, t + delay + Math.min(.12, D * .2)); gain.gain.setTargetAtTime(0, t + delay + D * .7, D * .12); s.stop(t + delay + D * 1.3); } } s.onended = () => { if (this.n === n) { this.n = null; this.tot = true; A.griffe.delete(this); } this.#ab(n); }; }
    else { gain.gain.value = v; const [c0, Q] = belausche(ac, () => d.fn(ac, gain, { ...o, t: t + delay, rate: this.rate, loop: this.loop })), c = c0 ?? {}, D = c.dur ?? o.dur ?? o.dauer ?? d.dur; n.c = c; if (!this.loop) { setTimeout(() => this.stop(.05), (num(D, 9) + delay + .3) * 1000); let offen = Q.length; if (D == null) for (const q of Q) q.addEventListener?.('ended', () => { if (!--offen) setTimeout(() => this.stop(.05), 400); }); } } // ohne Dauer: fertig, wenn alle Quellen verklungen sind (sonst sammeln sich etwa Freilaufklicks 9 s lang an)
    n.v = v; n.t = t; this.n = n; if (A.weltzu) this.halt(true);
  }
  /** Pause: eine gerechnete Stimme bleibt mitten im Wort stehen und redet danach weiter */
  halt(an, s) { const { n } = this, { ac } = this.A; if (!n?.s?.playbackRate || (this.o.ch ?? this.d.ch) !== 'voices' || this.o.radio || this.loop) return; const r = n.s.playbackRate, t = ac.currentTime; r.cancelScheduledValues(t); r.setValueAtTime(an ? 0 : this.rate * n.r0, an ? t + .15 : t); if (!an) n.t += s; }
  dumpf(a) { return Math.max(320, 19000 * Math.exp(-this.dist / Math.max(26, this.max * .3)) * (a.back ? .6 : 1)); }
  /** 10-mal je Sekunde */
  pflege() {
    const { A } = this, v = this.hör(); if (this.loop) { if (!this.n && v > .002) { if (A.live) A._start(this, v); return; } if (this.n && v < .001 && this.dist > this.max * 1.05) { this.schlaf(); return; } } if (!this.n?.pan) return;
    const a = A.L.pan(this.pos, this.dist), { ac } = A; if (Math.abs(v - this.n.v) > .003 * Math.max(.1, v)) { if (this.loop || !this.n.s?.buffer || ac.currentTime - this.n.t > .3 && !(FX[this.name]?.loop)) ease(this.n.g.gain, v, ac, .09); this.n.v = v; } ease(this.n.pan.pan, a.pan, ac, .07); if (this.n.lp) ease(this.n.lp.frequency, this.dumpf(a), ac, .1);
    if (this.loop && this.n.s) { const w = this.d0 == null ? 0 : (this.dist - this.d0) / .1; this.d0 = this.dist; this.vr = (this.vr ?? 0) * .6 + (Math.abs(w) < 110 ? w : 0) * .4; if (Math.abs(this.vr) > 2) ease(this.n.s.playbackRate, this.rate * this.n.r0 * 343 / (343 + this.vr), ac, .1); }
  }
}
const STUMM = { stop() {}, setVolume() { return this; }, setRate() { return this; }, setPos() { return this; }, playing: false };

export default {
  id: 'audio', live: false, ac: null, g: null, now: 0, redetBis: 0, names: Object.keys(FX), stations: SENDER.map((s) => s.name), tracks: Object.keys(TRACKS),
  init(ctx) {
    this.ctx = ctx; this.eigen = new Map(); this.griffe = new Set(); this.zuletzt = new Map(); this.bank = new Bank({ limit: [30e6, 48e6, 64e6][ctx.quality] ?? 48e6 }); this.motoren = new Engines(); this.vol = { master: 1, music: 1, effects: 1, ambience: 1, voices: 1 }; this.wunsch = undefined; this.mg = null; this.hitze = .7; this.t10 = 0; this.pause = { t: 0, bis: 0 }; this.duckBis = 0; this.stat = { gespielt: 0, unbekannt: new Set() };
    const s = ctx.settings ?? {}; this.vol.master = s.volume ?? .8; this.vol.music = s.music ?? .5; for (const [k, alt] of [['effects', 'sfx'], ['ambience', 'ambient'], ['voices', 'voice']]) this.vol[k] = s[k] ?? s[alt] ?? 1;
    // Ohr: zwischen Kamera und Figur, Blickrichtung der Kamera
    const L = this.L = { x: 0, y: 60, z: 120, rx: 1, rz: 0, fx: 0, fz: -1, pan(p, d) { if (!p) return NULL; const dx = p.x - L.x, dz = p.z - L.z, h = Math.hypot(dx, dz) || 1, r = (dx * L.rx + dz * L.rz) / h, f = (dx * L.fx + dz * L.fz) / h; PAN.pan = Math.max(-.9, Math.min(.9, r * .9 * Math.min(1, h / 3.5))); PAN.back = f < -.35 && d > 4; return PAN; } }, NULL = { pan: 0, back: false }, PAN = { pan: 0, back: false };
    const auf = () => { if (!this.live) this.resume(); else if (this.ac.state !== 'running' && !document.hidden) this.ac.resume().catch(() => {}); }; for (const e of ['pointerdown', 'mousedown', 'keydown', 'touchend', 'click']) addEventListener(e, auf, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => this._sicht()); addEventListener('pageshow', () => this._sicht());
    ctx.bus.on('settings', ({ k, v }) => { if (KANAL[k] && typeof v === 'number') this.setVolume(k, v); });
    ctx.bus.on('minigame:start', ({ id }) => { const c = ctx.minigames?.byId?.[id]?.cat; this.mg = MG[c] ?? 'day'; this.vorher = this.wunsch; this.wunsch = undefined; this.radioVor = this.funk?.an; this.funk?.aus(); }); ctx.bus.on('minigame:end', () => { this.mg = null; this.heat(.7); this.wunsch = this.vorher; this.vorher = undefined; this.mgEnde = performance.now(); if (this.radioVor && this._hatRadio()) this.funk.einschalten(); });
    ctx.bus.on('player:enter', () => { this.umwelt && (this.radioT = 1.1); }); ctx.bus.on('player:exit', () => { this.radioT = null; this.funk?.aus(); }); ctx.bus.on('play', () => { this.pause = { t: 0, bis: 0 }; });
    for (const n of VORRAT.slice(0, 12)) this.bank.load(`f:${n}:0`, 'fx', [n, 0]).catch(() => {}); // Vorrat rechnet schon vor der ersten Geste
    this.advent = new Weihnacht(this); this._anlegen(); setInterval(() => { if (this.live) { this.musik?.tick(); this.advent.noten(); } }, 120);
  },
  /** Tonausgabe hinter dem Ladebild anlegen, noch angehalten: Das kostet bis zu 190 ms, die sonst im ersten Tastendruck steckten. Ebenso die Hallräume, 10 bis 20 ms je Stück */
  _anlegen() {
    if (this.ac) return true; const AC = globalThis.AudioContext ?? globalThis.webkitAudioContext; if (!AC) return false;
    try { this.ac = new AC({ latencyHint: 'interactive' }); } catch (e) { console.warn('[klang] kein Ton:', e.message); return false; } const { ac } = this, g = this.g = buildGraph(ac); g.master.gain.value = 0;
    for (const [n, art] of [['street', 'strasse'], ['plate', 'platte'], ['church', 'kirche']]) this.bank.load('ir:' + art, 'ir', [art, ac.sampleRate]).then((e) => { g[n].in.buffer = e.buf; if (n === 'plate' && this.advent.an) for (let i = 0; i < 3; i++) { const h = ac.createConvolver(); h.buffer = e.buf; this.advent.halle.push(h); } }).catch((e) => console.warn('[klang] Hall', art, e.message)); return true;
  },
  /** Ton an. Passiert bei der ersten Geste von selbst. */
  resume() {
    if (this.live) { this.ac.resume?.().catch(() => {}); return this.ac; } if (!this._anlegen()) return null; const { ac, g } = this; this._pegel(.4); ac.resume?.().catch(() => {});
    this.musik = new Musik(ac, g, this.bank); this.musik.heat = this.hitze; this.musik.onend = (id) => { if (this.wunsch === id) this.wunsch = this.davor; this.pause = { t: 0, bis: id === 'victory' ? 0 : 30 }; }; this.motoren.attach(ac, g, this.bank, [4, 7, 9][this.ctx.quality] ?? 7); this.umwelt = new Umwelt(this); this.funk = new Radio(this); this.live = true;
    const rest = [...VORRAT, ...Object.keys(FX).filter((n) => !FX[n].loop && (this.advent.an || !FX[n].winter) && !/^(churchbell|cheer|boo|firework|thunder|gong|vogel)/.test(n))]; let i = 0; const nach = () => { if (i < rest.length) { if (this.bank.bytes < this.bank.limit * .55) this.bank.load(`f:${rest[i]}:0`, 'fx', [rest[i], 0]).catch(() => {}); i++; setTimeout(nach, 90); } }; setTimeout(nach, 1500); return ac;
  },
  _sicht() { const { ac } = this; if (!this.live) return; clearTimeout(this.zu); if (document.hidden) { ease(this.g.gate.gain, 0, ac, .03); this.zu = setTimeout(() => { if (document.hidden) ac.suspend().catch(() => {}); }, 200); } else { ac.resume().then(() => ease(this.g.gate.gain, 1, ac, .15)).catch(() => {}); ease(this.g.gate.gain, 1, ac, .15); } },
  _pegel(tc = .06) { if (!this.g) return; const { g, vol, ac } = this; ease(g.master.gain, lauf(vol.master) * .84, ac, tc); for (const k in g.ch) ease(g.ch[k].gain, k === 'music' ? musikPegel(vol.music) : lauf(vol[k]), ac, tc); },
  setVolume(k, v) { const n = KANAL[k]; if (!n) return; this.vol[n] = Math.max(0, Math.min(1, num(v, 1))); this._pegel(); },
  getVolume(k) { return this.vol[KANAL[k]] ?? 1; },

  /** Namen auflösen -> {name, d} */
  _such(name, o) { let n = String(name); const e = this.eigen.get(n); if (e) return { name: n, d: e }; n = n.trim(); if (!FX[n]) n = n.toLowerCase(); if (!FX[n]) n = n.replace(/[ -]/g, '_'); n = ALIAS[n] ?? n; if (n === 'step') n = this._schritt(o); else if (n.startsWith('step_') && !FX[n]) n = 'step_' + (SURF[n.slice(5)] ?? 'stone'); if (n === 'horn' && o.kind) n = { truck: 'horn_truck', bus: 'horn_truck', boat: 'horn_ship', moto: 'horn_moped', trabant: 'horn_trabant', moped: 'horn_moped' }[o.kind] ?? n; if (!FX[n]) { if (!this.stat.unbekannt.has(n)) { this.stat.unbekannt.add(n); } o.vol = .5 * num(o.vol, 1); n = 'click'; } n = this.advent?.name(n, o.pos) ?? n; return { name: n, d: FX[n] }; },
  _schritt(o) { let s = o.surface ?? o.kind; const p = o.pos ?? this.ctx.player?.pos, w = this.ctx.world; if (!s && p && w?.ground) { const g = w.ground(p.x, p.z, (p.y ?? 0) + .2); s = g.kind === 'terrain' ? w.surface(p.x, p.z) : g.kind; if (s === 'bridge' && g.collider?.data?.s === 1) s = 'cobble'; if (g.kind === 'terrain' && w.waterLevel?.(p.x, p.z) > (p.y ?? 0) + .03) s = 'water'; if (this.ctx.sky?.weather === 'snow' && (g.kind === 'terrain')) s = 'snow'; } return FX['step_' + s] ? 'step_' + s : 'step_' + (SURF[s] ?? 'stone'); },
  play(name, o = {}) {
    o = { ...o }; const { name: n, d } = this._such(name, o); if (!this.live && !o.loop) return STUMM; if (d.ch && !o.ch) o.ch = d.ch; const h = new Griff(this, n, d, o); if (o.loop) this.griffe.add(h); if (!this.live) return h; this.stat.gespielt++;
    const v = h.hör(); if (o.loop) { if (v > .002 || !h.pos) this._start(h, Math.max(v, 0)); return h; } if (v < .003) return STUMM;
    if (this.ac.state !== 'running' && !o.force) return STUMM; const t = this.ac.currentTime, l = this.zuletzt.get(n) ?? -9; if (t - l < .022 && !o.delay && !o.bell) return STUMM; this.zuletzt.set(n, t); // derselbe Klang im selben Bild zählt einmal
    this._start(h, v); return h;
  },
  _start(h, v) {
    const { d, name, o } = h; if (d.fn) { h.an(null, v); this.griffe.add(h); return; } if (h.lädt) return; let i = 0; if (!h.loop) { const V = d.v ?? 1; i = o.i ?? (Math.random() * V | 0); const alt = this.zuletzt.get('i:' + name); if (V > 1 && i === alt && o.i == null) i = (i + 1) % V; this.zuletzt.set('i:' + name, i); if (!this.bank.has(`f:${name}:${i}`) && this.bank.has(`f:${name}:0`) && i) { this.bank.get(`f:${name}:${i}`, 'fx', [name, i]); i = 0; } }
    const hold = h.loop && d.hold, key = (hold ? 'h:' : 'f:') + name + ':' + i, b = this.bank.get(key, hold ? 'hold' : 'fx', [name, i], true), los = (e, w) => { this._platz(h, w); h.an(e, w); this.griffe.add(h); }; if (b) { los(b, v); return; }
    h.lädt = true; const t = performance.now(); this.bank.load(key, hold ? 'hold' : 'fx', [name, i], true).then((e) => { h.lädt = false; if (h.tot || h.n) return; const w = h.hör(); if (h.loop ? w > .002 : performance.now() - t < 420) los(e, w); }).catch(() => { h.lädt = false; });
  },
  /** Stimmenbegrenzung: je Klang und insgesamt; leise und alte weichen */
  _platz(h, v) { let n = 0, same = 0, weak = null, old = null; for (const q of this.griffe) { if (!q.n) continue; if (q.d.fn && !q.loop && this.now - q.n.t > 2.5) continue; /* Dauer unbekannt, vermutlich verklungen */ n++; const s = q.n.v * (q.loop ? 1.6 : 1) * (q.o.ui ? 3 : 1); if (!weak || s < weak.s) weak = { q, s }; if (q.name === h.name && !q.loop) { same++; if (!old || q.n.t < old.n.t) old = q; } } if (same >= (h.d.poly ?? 4)) old.stop(.03); else if (n >= ([22, 34, 46][this.ctx.quality] ?? 34) && weak) { if (weak.q.loop) weak.q.schlaf(); else weak.q.stop(.03); } },
  /** eigener Klang: fn(ac, out, opt) -> {stop?, setRate?, dur?} (ohne dur endet er, wenn seine Quellen verklungen sind) oder Rezept {render(kit, i) -> Float32Array, v, db, ref, max, loop} */
  register(name, f, o = {}) { if (/^step[-_]/.test(name)) return; /* Schritte je Belag sind hier schon fertig */ if (typeof f === 'function') this.eigen.set(name, { ...o, fn: f }); else if (f?.render) { const d = { ...f }; this.eigen.set(name, { ...d, fn: (ac, out, q) => { const sr = d.sr ?? 32000, i = Math.random() * (d.v ?? 1) | 0; d.buf ??= []; if (!d.buf[i]) { const k = new Kit(sr, 7 + i), x = level(k.dc(d.render(k, i), d.loop), sr, d.db ?? -18); d.buf[i] = new AudioBuffer({ length: x.length, sampleRate: sr }); d.buf[i].copyToChannel(x, 0); } const s = ac.createBufferSource(); s.buffer = d.buf[i]; s.loop = !!q.loop; s.playbackRate.value = q.rate ?? 1; s.connect(out); s.start(q.t); return { dur: d.buf[i].duration / (q.rate ?? 1), stop: (z) => s.stop(ac.currentTime + z), setRate: (r) => { s.playbackRate.value = r; } }; } }); } },
  has(name) { return this.eigen.has(name) || !!FX[ALIAS[name] ?? name] || name === 'step'; },
  /** Klänge vorrechnen lassen, z. B. beim Laden eines Minispiels */
  preload(...n) { return Promise.all(n.flat().map((x) => { const { name, d } = this._such(x, {}); return d.fn ? null : this.bank.load(`f:${name}:0`, 'fx', [name, 0]).catch(() => null); })); },
  engine(art = 'car') { return this.motoren.make(art); },

  /** Brabbelstimme. seed: Zahl, Figurenname oder {seed, outfit, female, age}. Ab Werk bleibt sie stumm (Einstellung sprechen): Der Text steht nur im Untertitel, Dauer, Vorrang und Mundbewegung laufen gleich weiter */
  voice(seed, text, o = {}) {
    const T = typeof text === 'string' ? text : text?.de ?? '', v = stimme(seed, o), max = o.max ?? 5.5, dur = plan(T, v, max).dur, stumm = !this.ctx.settings?.sprechen, ab = performance.now() - this._stand(), h = new Griff(this, 'voice', { ref: 5, max: 45, send: .1, ch: 'voices' }, { ...o, ch: 'voices', loop: false }); h.duration = dur; h.level = () => { const n = h.n; if (!n && !stumm || h.tot || !h.syl || this.weltzu) return 0; const t = stumm ? (performance.now() - this._stand() - ab) / 1000 : this.ac.currentTime - n.t; for (const s of h.syl) if (t >= s.t && t < s.t + s.d) return Math.sin((t - s.t) / s.d * Math.PI) * s.g; return 0; }; h.syl = plan(T, v, max).syl; let fertig; h.done = new Promise((r) => { fertig = r; }); const bis = performance.now() + dur * 1000 + 120 - this._stand(), uhr = () => { const r = bis + this._stand() - performance.now(); if (r > 4) setTimeout(uhr, this.weltzu ? 150 : r); else fertig(); }; uhr(); const stop = h.stop.bind(h); h.stop = (s) => { stop(s); fertig(); if (this.spricht === h) { this.redetBis = this.now; this.duckBis = Math.min(this.duckBis, this.now + .2); } };
    if (!this.live || this.ac.state !== 'running' || !T.trim()) return h; const w = h.hör(); if (!h.pos || w > .15) { if (!o.radio) { if (!h.pos || o.dialog) this.spricht?.stop(.05); this.spricht = h; this.redetBis = this.now + dur; } if (!stumm) this.duck(dur + .5, o.radio ? .55 : .42); } if (stumm) return h;
    this.bank.load(`v:${v.k}:${T}`, 'voice', [T, v, max], true).then((e) => { if (h.tot) return; const x = h.hör(); if (x < .003) return; h.an(e, x * (o.radio ? 1.3 : 1.05)); this.griffe.add(h); }).catch(() => {}); return h;
  },
  /** wie viele Millisekunden das Spiel bisher in Pause stand */
  _stand() { return (this.standMs ?? 0) + (this.weltzu ? performance.now() - this.standAb : 0); },
  /** Pause an oder aus: Welt, Raumhall und alles Gesprochene schweigen, Stimmen reden danach weiter */
  _halt(zu) {
    const { ac, g } = this; if (!zu === !this.weltzu) return; if (zu) { this.standAb = performance.now(); this.haltAb = ac.currentTime; } else this.standMs = this._stand(); this.weltzu = zu; const s = zu ? 0 : ac.currentTime - this.haltAb;
    ease(g.rede.gain, zu ? 0 : 1, ac, .04); if (zu) for (const k of ['street', 'church']) ease(g[k].out.gain, 0, ac, .08); else { this.weltauf = true; this.umwelt.t = 1; if (this.redetBis > this.haltAb) this.redetBis += s; if (this.duckBis > this.haltAb) this.duckBis += s; } for (const q of this.griffe) q.halt(zu, s);
  },
  /** Musik für s Sekunden auf tiefe (0..1) absenken */
  duck(s = 1, tiefe = .4) { this.duckBis = Math.max(this.duckBis, this.now + s); this.duckTief = tiefe; },
  /** 'race', 'night' …; null = wieder automatisch nach Ort und Zeit; 'aus' = Stille */
  music(name, o = {}) { if (name === false || /^(aus|off|none|silence|stille)$/.test(name ?? '')) this.wunsch = 'aus'; else if (name == null) { if (performance.now() - (this.mgEnde ?? -9e9) < 3000) return this.wunsch; /* Aufräumen eines Minispiels: Musik davor gilt weiter */ this.wunsch = undefined; this.pause = { t: 0, bis: 0 }; } else { const n = MUSIKNAME[String(name).toLowerCase()] ?? name; if (!TRACKS[n]) { console.warn('[klang] Musik unbekannt:', name); return; } if (TRACKS[n].once) this.davor = this.wunsch === n ? this.davor : this.wunsch; this.wunsch = n; } if (o.heat != null) this.heat(o.heat); return this.wunsch; },
  /** Druck der Musik (Rennen, Spannung) 0..1 */
  heat(v) { this.hitze = Math.max(0, Math.min(1, num(v, .7))); if (this.musik) this.musik.heat = this.hitze; },
  ambient(name, v = .5) { if (!this.umwelt) return; if (name == null) { this.umwelt.extra = {}; return; } const n = ALIAS[name] ?? name; if (FX[n]?.loop) { if (v > 0) this.umwelt.extra[n] = v; else delete this.umwelt.extra[n]; } },
  /** läutet sofort: viertel 0..95 (Viertelstunde des Tages) */
  chime(q) { this.umwelt?.läute(q ?? Math.round((this.ctx.sky?.hour ?? 12) * 4)); },
  _hatRadio() { const v = this.ctx.player?.vehicle; return !!v && v.def?.radio !== false && ['car', 'truck', 'bus'].includes(v.kind) && !/seifenkiste|golfcart|traktor|kehrmaschine/.test(v.type ?? ''); },
  /** Autoradio: radio(true) nächster Sender (nach dem letzten: aus), radio(0..3) Sender, radio(false) aus, radio() nur nachsehen. -> {on, index, name} */
  radio(next) {
    const f = this.funk; if (!f) return { on: false, index: -1, name: null }; if (next !== undefined && performance.now() - (this.radioKlick ?? -999) > 160) { this.radioKlick = performance.now(); if (next === false || next === null || next === 'aus') f.aus(); else { const i = typeof next === 'number' ? next : f.an ? f.i + 1 : f.i; if (i >= f.zahl && typeof next !== 'number') { f.aus(); f.i = 0; } else f.einschalten(i); } this.ctx.save?.set?.('radio', f.an ? f.i : -1); const S = f.sender; this.ctx.ui?.toast?.(S ? `📻 ${S.name}` : 'Radio aus. Man hört den Motor. Das reicht auch.'); }
    return { on: f.an, index: f.an ? f.i : -1, name: f.sender?.name ?? null };
  },
  /** welches Stück gerade passt */
  _regie(dt) {
    const c = this.ctx, M = this.musik; if (this.funk.an) { M.play(null, { fade: .8 }); return; } if (this.wunsch) { M.play(this.wunsch === 'aus' ? null : this.advent.lied(this.wunsch)); return; } if (this.mg) { M.play(this.mg); return; } if (!c.playing) { M.play(this.advent.lied('menu')); return; }
    const p = this.pause; p.t += dt; const e = this.umwelt.e, h = c.sky?.hour ?? 14, w = c.sky?.weather, boot = c.player?.vehicle?.kind === 'boat', id = boot || e.fluss < 90 ? 'river' : h > 21 || h < 5.3 ? 'night' : w === 'rain' || w === 'storm' ? 'melancholy' : 'day'; if (this.advent.an) { this.advent.regie(dt, id); return; }
    if (M.id && M.id !== id && (!['day', 'night', 'river', 'melancholy'].includes(M.id) || p.t > 70)) { M.play(id, { fade: 3.5 }); this.pause = { t: 0, bis: 0 }; return; } if (M.id) { if (p.t > 215) { M.play(null, { fade: 7 }); this.pause = { t: 0, bis: 50 + Math.random() * 60 }; } } else if (p.t > p.bis) { M.play(id, { fade: 2 }); this.pause = { t: 0, bis: 0 }; } // nach gut drei Minuten hört man eine Weile nur die Stadt
  },
  frame(real) {
    if (!this.live) return; const c = this.ctx, { ac, g, L } = this, C = c.camera; this.now = ac.currentTime; if (ac.state !== 'running') return;
    const m = C.matrixWorld.elements, p = Number.isFinite(c.player?.pos?.x + c.player?.pos?.y + c.player?.pos?.z) ? c.player.pos : null, L0 = Number.isFinite(C.position.x + C.position.y + C.position.z + m[0] + m[8]); if (L0) { const dx = p ? p.x - C.position.x : 0, dy = p ? p.y + 1.5 - C.position.y : 0, dz = p ? p.z - C.position.z : 0, k = p && dx * dx + dy * dy + dz * dz < 400 ? .55 : 0; L.x = C.position.x + dx * k; L.y = C.position.y + dy * k; L.z = C.position.z + dz * k; let r = Math.hypot(m[0], m[2]) || 1; L.rx = m[0] / r; L.rz = m[2] / r; r = Math.hypot(m[8], m[10]) || 1; L.fx = -m[8] / r; L.fz = -m[10] / r; }
    const zu = !!c.paused; if (zu !== !!this.weltzu || c.playing !== this.spielt) { this._halt(zu); this.spielt = c.playing; ease(g.world.gain, zu ? 0 : c.playing ? 1 : .3, ac, .06); ease(g.amb.gain, zu ? .12 : c.playing ? 1 : .55, ac, .2); }
    ease(g.duck.gain, (this.now < this.duckBis ? this.duckTief ?? .4 : 1) * (zu ? .55 : 1), ac, this.now < this.duckBis ? .12 : .5); this.motoren.tick(real, L, zu);
    this.t10 += real; if (this.t10 > .1) { this.t10 = 0; for (const q of this.griffe) q.pflege(); this._regie(.1); } this.umwelt.tick(real); this.advent.tick(real); this.funk.tick(real);
    if (this.radioT != null && (this.radioT -= real) < 0) { this.radioT = null; const s = c.save?.get?.('radio', null); if (this._hatRadio() && !c.minigames?.active && !c.story?.active && s !== -1) this.funk.einschalten(s ?? (this.advent.an ? 4 : /trabant|wartburg/.test(c.player.vehicle.type) ? 2 : c.player.vehicle.type === 'sportwagen' ? 3 : 1)); }
    if (c.input?.pressed?.('radio') && c.player?.mode === 'vehicle' && this._hatRadio()) this.radio(true);
  },
  /** Zustand für Tests */
  stats() { return { live: this.live, state: this.ac?.state, played: this.stat.gespielt, unknown: [...this.stat.unbekannt], voices: [...this.griffe].filter((q) => q.n).map((q) => q.name), engines: [...this.motoren.list].map((q) => [q.art, +q.level.toFixed(3), !!q.slot]), worklet: this.motoren.worklet, music: this.musik?.id, bars: this.musik?.cur?.bars, radio: this.funk?.sender?.name ?? null, beds: this.umwelt ? [...this.umwelt.beds].map(([n, b]) => [n, +b.v.toFixed(3), !!b.g]) : [], env: this.umwelt?.e, advent: this.advent?.stand(), cache: +(this.bank.bytes / 1e6).toFixed(1), rendered: this.bank.done, errors: this.bank.errors, L: this.L && [this.L.x, this.L.y, this.L.z].map((v) => +v.toFixed(1)) }; },
};
