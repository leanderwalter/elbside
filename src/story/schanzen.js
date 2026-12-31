// Schanzen selbst bauen und darüber springen. Zu Fuß oder kurz aus dem Fahrzeug: Baumodus mit durchsichtiger Vorschau, drehen, Größe wählen, ein Druck baut.
// Maße, Fahrfläche und Körper: schanzen-mass.js (ohne three, dort auch die Hilfe im Flug). Aussehen: schanzen-modell.js. App im Handy: schanzen-app.js. Die zehn festen Schanzen zum Sammeln gehören zu collectibles.js.
//
// ctx.schanzen = { an(), aus(), schalte(), modus (bool), liste (eigene), fremd: Map(id -> Map), weg(o), alleWeg(), grund() (warum gerade nicht, Text oder null), imMenue, knoepfe (touch.js), leiste (tastenleiste.js), knopf (zeigt touch.js den Knopf?),
//   obst (Kreise auf Straßen, traffic.js), steine (alle Kreise, peds.js), flug (laufender Sprung), vonAndern(id, m, d) (zusammen.js), best: {größe: Meter} }
// Ereignisse: schanzen:gebaut {o}, schanzen:sprung {o, v, weite, hoehe, luft, drehungen, landung: 'sauber'|'wackelig'|'kaputt'|'nass', rekord}
// Steht als System vor interact und player, damit im Baumodus kein anderer dieselben Tasten sieht. Spielstand: 'schanzen' { l: [[x, z, h, größe, bestweite]], best, n }
import * as THREE from 'three';
import { GROESSEN, NAMEN, MAX, lokal, punkt, lege, oben, koerper, kreise, halte } from './schanzen-mass.js';
import { Vorschau, mesh, geo, bauGeo, stelle } from './schanzen-modell.js';
import { X0, X1, Z0, Z1 } from '../core/geo.js';
import { app } from './schanzen-app.js';
import './schanzen.css';
const { abs, sin, cos, hypot, min, max, floor, round, ceil, PI, sqrt } = Math, TAU = 2 * PI, SCHULE = { x: 950, z: -1117, r: 130 } /* wie player/waffe.js */, NAH = 240, NICHT = new Set(['boat', 'plane', 'heli']), G9 = 9.81;
const runde = (v, n) => round(v * 10 ** n) / 10 ** n, komma = (v, n = 1) => v.toFixed(n).replace('.', ','), aus = (l) => l[Math.random() * l.length | 0], wrap = (a) => a - TAU * round(a / TAU), Q = new THREE.Quaternion(), U = new THREE.Vector3();
const DAS = { building: 'Da steht ein Haus.', tree: 'Da steht ein Baum. Der war zuerst da.', rail: 'Auf Gleise baut man nichts.', platform: 'Der Bahnsteig bleibt frei.', bridge: 'Auf Brücken nicht. Die Statik weint schon.', vehicle: 'Da steht ein Fahrzeug.', wall: 'Da ist eine Mauer im Weg.', fence: 'Da ist ein Zaun im Weg.', rampe: 'Da steht schon eine Schanze.', tonne: 'Da steht schon eine Schanze.' };
const SPRUCH = {
  sauber: ['Sauber. Als hättest du das geübt.', 'Vier Räder unten. Oder zwei. Jedenfalls richtig herum.', 'Der TÜV hätte geklatscht. Heimlich.', 'Landung wie im Lehrbuch. Das Lehrbuch ist verboten.'],
  weit: ['Die Flugsicherung hat angerufen.', 'Das war kein Sprung, das war eine Reise.', 'Unterwegs hättest du Post mitnehmen können.'],
  wackelig: ['Gelandet. Über das Wie reden wir nicht.', 'Die Stoßdämpfer sehen das anders.', 'Kurz gewackelt, sofort verdrängt.'],
  kaputt: ['Das zählt leider nicht als Einparken.', 'Fliegen konnte er. Landen lernt er noch.', 'Blech ist auch nur ein Vorschlag.'],
  nass: ['Weit geflogen, tief gesunken.', 'Die Elbe sagt danke. Der Motor nicht.'],
};

export default {
  id: 'schanzen', liste: [], fremd: new Map(), modus: false, obst: [], steine: [], flug: null, best: {}, n: 0, wahl: 'mittel', dreh: 0, baut: null, wartet: [], ruht: false, knopf: false, gebaut: 0,
  init(ctx) {
    this.ctx = ctx; this.gruppe = new THREE.Group(); this.gruppe.name = 'schanzen'; ctx.scene.add(this.gruppe); this.nah = []; this.tick = 0; this.netzT = 0; this.lade();
    this.KN = [['use', 'Bauen'], ['jump', 'Größe'], ['yawL', 'Links-rum'], ['yawR', 'Rechts-rum'], ['cancel', 'Fertig']];
    ctx.bus.on('ready', () => { ctx.ui?.phone?.register?.(app(this)); for (const o of this.liste) this._karte(o); this.vor = new Vorschau(ctx.scene); ctx.programme?.vorrat?.(this.vor.g); ctx.programme?.vorrat?.(mesh('klein')); }); // sonst fehlte die Vorschau beim ersten Mal, bis ihr Programm übersetzt ist
    ctx.bus.on('save:reset', () => { this.aus(); for (const o of [...this.liste]) this._raus(o); this.liste = []; this.best = {}; this.n = 0; });
    addEventListener('keydown', (e) => { if (!this.modus || ctx.paused || ctx.menu?.open || ctx.ui?.isOpen?.() || !(ctx.input.bind.pause.k.includes(e.code) || ctx.input.bind.cancel.k.includes(e.code))) return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) { ctx.audio?.play?.('click', { vol: .4 }); this.aus(); } }, true); // vor dem Menü angemeldet: Das machte sonst schon beim Tastendruck Pause
    for (const e of ['minigame:start', 'story:start', 'pause', 'player:teleport']) ctx.bus.on(e, (v) => { if (v === false) return; this._lupeAus(); if (e !== 'pause') { this.aus(); this.flug = null; } });
  },
  lade() {
    const s = this.ctx.save.get('schanzen', {}), z = (v, a, b) => typeof v === 'number' && v >= a && v <= b; this.liste = []; this.best = {}; this.n = z(s.n, 0, 1e6) ? s.n | 0 : 0; for (const g of NAMEN) if (z(s.best?.[g], 0, 2000)) this.best[g] = s.best[g];
    for (const q of Array.isArray(s.l) ? s.l.slice(0, MAX) : []) { const o = this._lies(q); if (o) { o.b = z(q[4], 0, 2000) ? q[4] : 0; o.id = ++this.nr; this.liste.push(o); } } if (NAMEN.includes(s.wahl)) this.wahl = s.wahl;
  },
  nr: 0,
  /** [x, z, h, größe] streng geprüft -> Schanze oder null. Auch für das, was von Mitspielern kommt */
  _lies(q) { if (!Array.isArray(q) || q.length < 4 || q.length > 5) return null; const [x, z, h, g] = q; if (![x, z, h].every((v) => typeof v === 'number' && Number.isFinite(v)) || x < X0 + 20 || x > X1 - 20 || z < Z0 + 20 || z > Z1 - 20 || abs(h) > 7 || typeof g !== 'string' || !NAMEN.includes(g)) return null; return { x: runde(x, 2), z: runde(z, 2), h: runde(wrap(h), 3), g, b: 0 }; },
  merke() { this.ctx.save.set('schanzen', { l: this.liste.map((o) => [o.x, o.z, o.h, o.g, o.b]), best: this.best, n: this.n, wahl: this.wahl }); },

  // ---------------------------------------------------------------- Darf man gerade?
  /** laufen Spiel, Geschichte oder Auftrag, sind alle Schanzen weg */
  _ruhe() { const c = this.ctx; return !!(c.rennen?.lauf || c.minigames?.active || c.story?.active || c.missionen?.aktiv || c.missionen?.lauf || c.max?.m); },
  /** warum der Baumodus gerade nicht geht, sonst null */
  grund() {
    const c = this.ctx, P = c.player, v = P?.vehicle; if (!c.playing || !P?.pos) return 'Erst mal losspielen.'; if (this._ruhe()) return 'Jetzt nicht. Erst das hier zu Ende bringen.'; if (c.cam?.fn || c.cam?.photo || P.mode === 'free' || c.nurRaum || P.locked || c.traffic?.riding || c.trains?.riding) return 'Hier geht das gerade nicht.';
    if (v) { if (NICHT.has(v.kind) || !v.vel || v.liegt || v.sturzT > 0) return 'Aus dem hier heraus baut man keine Schanze.'; if (hypot(v.vel.x, v.vel.z) > 4) return 'Erst anhalten, dann bauen.'; } else if (P.mode !== 'foot' || P.climb || P.tumble || P.entering || P.seat) return 'Dafür musst du mit beiden Füßen am Boden stehen.';
    return null;
  },
  /** steht der Punkt im Pausenmenü? Dort gilt grund() nicht, das Menü hält ja gerade alles an */
  get imMenue() { const c = this.ctx, v = c.player?.vehicle; return !this._ruhe() && !c.nurRaum && !c.traffic?.riding && !c.trains?.riding && !(v && NICHT.has(v.kind)); },
  schalte() { this.modus ? this.aus() : this.an(); },
  an() {
    if (this.modus) return true; const g = this.grund(), { ui, audio } = this.ctx; if (g) { ui?.toast?.({ de: g }, { icon: 'hammer' }); return false; } this.ctx.waffe?.weg?.(); this.modus = true; this.dreh = 0; this.pt = 0; this.warum = '…'; document.documentElement.classList.add('sz-bau'); audio?.play?.('paper', { vol: .4 }); this._feld(); return true;
  },
  aus() { if (!this.modus) return; this.modus = false; this.vor?.weg(); document.documentElement.classList.remove('sz-bau'); this.sig = null; if (this.el) this.el.hidden = true; },
  get knoepfe() { return this.modus ? this.KN : null; },
  get leiste() { return this.modus ? LEER : null; },

  // ---------------------------------------------------------------- Ablauf
  update(dt) {
    const { ctx } = this, { player: P, input: I } = ctx; if (!P?.pos) return; if ((this.tick -= dt) <= 0) { this.tick = .4; this._takt(); }
    if (this.baut) this._bauen(dt); if (this.wartet.length) this._setzen(dt); this._springen(dt); if (this.netzT > 0) this.netzT -= dt; this._netz();
    if (this.modus) { const g = this.grund(); if (g || ctx.ui?.isOpen?.() || ctx.menu?.open) { this.aus(); return; } this._modus(dt, I); }
    else if (I.pressed('schanze') && !ctx.ui?.isOpen?.() && !ctx.menu?.open && !P.locked && !this._ruhe() && P.mode !== 'free') { I.eat('schanze'); I.eat('yawL'); I.eat('downw'); this.an(); }
  },
  frame(real) { if (this.lupe) this._lupe(real); },
  late() { if (this.modus) { this._stelle(); this.vor.zeig(this.p, this.warum === null); } },
  /** alle .4 s: Ruhe, Nähe, wer ist noch im Raum */
  _takt() {
    const { ctx } = this, P = ctx.player.pos, r = this._ruhe(), Z = ctx.zusammen; if (r !== this.ruht) { this.ruht = r; for (const o of this._alle()) r ? this._loese(o) : this._nimm(o); if (r) this.flug = null; this._kreise(); }
    if (this.fremd.size) for (const id of [...this.fremd.keys()]) if (!Z?.an || !Z.leute?.has(id)) { for (const o of this.fremd.get(id).values()) this._raus(o); this.fremd.delete(id); }
    this.nah.length = 0; let kn = false; if (!r) for (const o of this._alle()) { o.d = hypot(o.x - P.x, o.z - P.z); if (o.d < NAH && !o.wach) this._nimm(o); if (o.m) o.m.visible = o.d < NAH + 40; if (o.d < 90 && o.fest) this.nah.push(o); if (o.d < 70 && !o.von) kn = true; } this.knopf = kn && !ctx.player.vehicle && !this.grund();
  },
  *_alle() { yield* this.liste; for (const m of this.fremd.values()) yield* m.values(); },

  // ---------------------------------------------------------------- Baumodus
  _stelle() {
    const { player: P, cam, world: w } = this.ctx, v = P.vehicle, G = GROESSEN[this.wahl], b = v ? v.heading : cam?.yaw ?? P.heading, d = G.L / 2 + (v ? v.dims.l / 2 + 7 : 1.8), a = v ? v.pos : P.pos, o = this.p ??= {}; o.g = this.wahl; o.h = runde(wrap(b + this.dreh), 3); o.x = runde(a.x - sin(b) * d, 2); o.z = runde(a.z - cos(b) * d, 2); lege(o, (x, z) => w.height(x, z)); return o;
  },
  _modus(dt, I) {
    const kl = I.klein, v = this.ctx.player.vehicle, nimm = (...l) => { let r = false; for (const a of l) { if (I.pressed(a)) r = true; I.eat(a); } return r; }, pad = I.lastDevice === 'gamepad';
    const l = I.down('yawL'), r = I.down('yawR'); if (l !== r) this.dreh = wrap(this.dreh + (l ? 1 : -1) * dt * 1.5); if (I.wheel) { this.dreh = wrap(this.dreh - Math.sign(I.wheel) * PI / 24); I.wheel = 0; } I.now.delete('aim'); I.now.delete('zielen'); if (v) for (const a of ['yawL', 'yawR']) I.now.delete(a);
    const raus = nimm('cancel') || kl && nimm('fire', 'horn', 'waffe', ...v ? [] : ['sprint']) /* Y, auch gehalten; zu Fuß auch B wie überall. Im Fahrzeug bremst B */ || !pad && nimm('schanze'), gr = nimm('jump') || kl && nimm('talk'), bau = nimm('use') || kl && nimm('schwalbe') || !v && !kl && nimm('fire') || !pad && nimm('enter'); nimm('pause', 'handbrake', 'enter', 'talk', 'up', 'downw', 'schwalbe', 'waffe', 'waffenwahl', 'winken', 'schanze', ...pad ? ['horn'] : []);
    if (raus) { this.ctx.audio?.play?.('click', { vol: .4 }); this.aus(); return; } if (gr) { this.wahl = NAMEN[(NAMEN.indexOf(this.wahl) + 1) % NAMEN.length]; this.pt = 0; this.ctx.audio?.play?.('wood', { vol: .35, rate: 1.2 }); }
    this._stelle(); if ((this.pt -= dt) <= 0 || bau) { this.pt = .12; this.warum = this.baut ? 'Eins nach dem anderen.' : this.pruefe(this.p); } this._feld(); if (bau) this.baue();
  },
  /** Karte unten im Bild: Größe, Urteil, Tasten */
  _feld() {
    const { ctx } = this, I = ctx.input, G = GROESSEN[this.wahl], gut = this.warum === null, kl = I.klein, v = ctx.player.vehicle, T = I.finger ? [] : kl ? [[[v ? 'use' : 'schwalbe'], 'Bauen'], [['jump'], 'Größe'], ...v ? [] : [[['L', 'R'], 'Drehen']] /* drehen den Blick, die Schanze folgt */, [v ? ['horn'] : ['fire', 'sprint'], 'Fertig']] : [[['use'], 'Bauen'], [['jump'], 'Größe'], [['yawL', 'yawR'], 'Drehen'], [[I.lastDevice === 'gamepad' ? 'cancel' : 'schanze'], 'Fertig']];
    const s = [this.wahl, this.warum, this.liste.length, I.lastDevice, !!I.finger, kl, !!v, I.stand].join('|'); if (s === this.sig && this.el && !this.el.hidden) return; this.sig = s; if (!this.el) { this.el = document.createElement('div'); this.el.className = 'sz-feld platte'; (ctx.ui?.root ?? ctx.uiRoot).append(this.el); }
    this.el.hidden = false; this.el.classList.toggle('gut', gut); this.el.innerHTML = `<div class="sz-kopf"><b class="druck">${G.n}</b><span class="sz-punkte">${NAMEN.map((n) => `<i class="${n === this.wahl ? 'an' : ''}"></i>`).join('')}</span><small>${this.liste.length} von ${MAX}</small></div><div class="sz-urteil">${gut ? G.w : this.warum}</div>${T.length ? `<div class="sz-tasten">${T.map(([k, t]) => `<span>${k.map((a) => ctx.ui.taste(ctx.t(a.length > 1 ? I.label(a) : a))).join('')}${t}</span>`).join('')}</div>` : ''}`;
  },
  /** null = hier passt sie hin, sonst der Grund in einem Satz */
  pruefe(o) {
    const { world: w, vehicles, peds, animals, zusammen, player, minigames } = this.ctx, G = GROESSEN[o.g], R = G.L / 2 + 3.5, b = G.B / 2 + .35; if (this.liste.length >= MAX) return `Mehr als ${MAX} sind nicht drin. Bau erst eine ab.`; if (player.pos.y - w.height(player.pos.x, player.pos.z) > 1.6) return 'Hier oben nicht. Unten ist genug Platz.';
    const f = this._ort(o); if (f) return f; const drin = (x, z, r = 0) => { const [s, q] = lokal(o, x, z); return s > -1.2 - r && s < G.L + 2.5 + r && abs(q) < b + r; };
    if (abs(o.kipp) > .17 || abs(o.quer) > .11) return 'Zu schräg hier. Such dir was Ebenes.'; for (let i = 0; i <= 6; i++) for (const q of [-1, 0, 1]) { const s = G.L * i / 6, [x, z] = punkt(o, s, q * (G.B / 2 - .1)), d = w.height(x, z) - (o.y + o.kipp * s + o.quer * q * G.B / 2); if (d > .2 || d < -.45) return 'Zu buckelig hier. Such dir was Ebenes.'; }
    for (const p of this._alle()) if (hypot(p.x - o.x, p.z - o.z) < R + GROESSEN[p.g].L / 2 + 1) { const H = GROESSEN[p.g]; for (let i = 0; i <= 8; i++) for (const q of [-1, 0, 1]) { if (drin(...punkt(p, H.L * i / 8, q * H.B / 2))) return DAS.rampe; const [s, k] = lokal(p, ...punkt(o, G.L * i / 8, q * G.B / 2)); if (s > -.5 && s < H.L + .5 && abs(k) < H.B / 2 + .3) return DAS.rampe; } }
    let wo = false; for (const c of w.near(o.x, o.z, R)) { if (c.kind === 'rampe' && c.ghost && !c.data?.gebaut) { for (let i = 0; i < c.pts.length; i += 2) if (drin(c.pts[i], c.pts[i + 1], .5)) return DAS.rampe; } if (!c.ghost || c.kind === 'bridge' || c.kind === 'platform') wo = true; }
    if (wo) { const n = ceil((G.L + 3.7) / .9), m = ceil(b * 2 / .9); for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const s = -1.2 + (G.L + 3.7) * i / n, q = -b + 2 * b * j / m, [x, z] = punkt(o, s, q), y = w.height(x, z), k = w.ground(x, z, y + 1.4, .6).kind; if (k === 'bridge' || k === 'platform') return DAS[k]; const h = w.collideCircle(x, z, .5, y, 2.4, .22); if (h.hit) return DAS[h.collider?.kind] ?? 'Da steht was im Weg.'; } }
    for (const L of [vehicles?.list ?? [], vehicles?.gaeste ?? []]) for (const v of L) if (v.pos && abs(v.pos.x - o.x) < R + 8 && abs(v.pos.z - o.z) < R + 8 && v.pos.y - o.y < 5) { const s = sin(v.heading), c = cos(v.heading), l = (v.dims?.l ?? 4) / 2, r = (v.dims?.w ?? 1.8) / 2; for (const k of [-1, -.5, 0, .5, 1]) if (drin(v.pos.x - s * l * k, v.pos.z - c * l * k, r)) return DAS.vehicle; }
    for (const q of peds?.list ?? []) if (q.pos && drin(q.pos.x, q.pos.z, .5)) return 'Da steht jemand. Frag erst.'; for (const q of animals?.list ?? []) { const a = q.pos ?? q.object3d?.position; if (a && a.y - o.y < 2 && drin(a.x, a.z, .3)) return 'Da sitzt ein Tier. Das zieht nicht um.'; }
    if (zusammen?.leute) for (const m of zusammen.leute.values()) if (m.pos && drin(m.pos.x, m.pos.z, .6)) return 'Da steht jemand. Frag erst.'; if (drin(player.pos.x, player.pos.z, .2)) return 'Da stehst du selbst.';
    for (const s of minigames?.list ?? []) if (s.place && abs(s.place.x - o.x) < R + 4 && drin(s.place.x, s.place.z, 2.5)) return 'Hier wird schon was anderes gespielt.'; return null;
  },
  /** was am Ort selbst liegt: Rand, Schule, Wasser, Gleise. Gilt auch für Schanzen der Mitspieler */
  _ort(o) {
    const { world: w } = this.ctx, G = GROESSEN[o.g]; if (o.x < X0 + 40 || o.x > X1 - 40 || o.z < Z0 + 40 || o.z > Z1 - 40) return 'Hier hört die Welt gleich auf.'; if (hypot(o.x - SCHULE.x, o.z - SCHULE.z) < SCHULE.r) return 'Am Schulhof nicht.'; this.schulen ??= (w.pois?.('school') ?? []).filter((p) => p.t === 'school' || p.t === 'kindergarten'); for (const p of this.schulen) if (abs(p.x - o.x) < 45 && hypot(p.x - o.x, p.z - o.z) < 45) return 'So nah an Kindern nicht.';
    for (let i = 0; i <= 5; i++) for (const q of [-1, 1]) { const [x, z] = punkt(o, -1 + (G.L + 3) * i / 5, q * G.B / 2), l = w.waterLevel(x, z); if (l != null && l > w.height(x, z) - .1) return 'Das ist Wasser. Schanzen schwimmen schlecht.'; if (this._gleis(x, z)) return DAS.rail; } return null;
  },
  /** liegt ein Gleis näher als 3,2 m? Raster aus den Gleispunkten, einmal beim ersten Fragen */
  _gleis(x, z) {
    if (!this.gl) { this.gl = new Map(); for (const l of this.ctx.world.rail?.lines ?? []) { const p = l.p; for (let i = 3; i < p.length; i += 3) { const d = hypot(p[i] - p[i - 3], p[i + 2] - p[i - 1]), n = max(1, ceil(d / 2)); for (let k = 0; k < n; k++) { const a = p[i - 3] + (p[i] - p[i - 3]) * k / n, b = p[i - 1] + (p[i + 2] - p[i - 1]) * k / n, c = floor(a / 8) * 1e5 + floor(b / 8); let L = this.gl.get(c); if (!L) this.gl.set(c, L = []); L.push(a, b); } } } }
    const a = floor(x / 8), b = floor(z / 8); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const L = this.gl.get((a + i) * 1e5 + b + j); if (L) for (let k = 0; k < L.length; k += 2) if ((L[k] - x) ** 2 + (L[k + 1] - z) ** 2 < 10.2) return true; } return false;
  },
  /** baut an der Stelle der Vorschau */
  baue() {
    const { audio, vehicles } = this.ctx; if (this.warum !== null) { audio?.play?.('error', { vol: .35 }); this.el?.animate?.([{ transform: 'translateX(-50%)' }, { transform: 'translateX(-51.5%)' }, { transform: 'translateX(-48.5%)' }, { transform: 'translateX(-50%)' }], 200); return null; }
    const p = this.p, o = { x: p.x, z: p.z, h: p.h, g: p.g, b: 0, id: ++this.nr, wach: true, y: p.y, kipp: p.kipp, quer: p.quer }; this.liste.push(o); this.n++; this._zeichne(o); const g = bauGeo(o.g); g.setDrawRange(0, 0); o.m.geometry = g; this.baut = { o, t: 0, T: .9 + GROESSEN[o.g].L * .03, ton: 0 }; this._raeume(o); const [x, z] = punkt(o, .5, 0); vehicles?.fx?.dust?.(x, o.y + .1, z, 0, 0, 1.2); this.pt = 0; this.warum = 'Eins nach dem anderen.'; this._karte(o); this.merke(); this.netzT = 0; this.ctx.bus.emit('schanzen:gebaut', { o }); return o;
  },
  _bauen(dt) {
    const B = this.baut, { o } = B, { audio, vehicles } = this.ctx, G = GROESSEN[o.g]; if (!o.m) { this.baut = null; return; } B.t += dt; const k = min(1, B.t / B.T), g = bauGeo(o.g), n = g.attributes.position.count; g.setDrawRange(0, floor(n * k / 3) * 3);
    if ((B.ton -= dt) <= 0 && k < 1) { B.ton = .13 + Math.random() * .06; const [x, z] = punkt(o, G.L * k, (Math.random() - .5) * G.B), y = oben(o, G.L * k, 0); audio?.play?.(aus(['hammer', 'wood', 'hammer', 'clank']), { pos: { x, y, z }, vol: .55, rate: .9 + Math.random() * .3 }); vehicles?.fx?.debris?.(x, y, z, 2, '#b98f5c', 1.6); }
    if (k >= 1) { o.m.geometry = geo(o.g); this.baut = null; const [x, z] = punkt(o, G.L - .3, 0); for (const q of [-1, 0, 1]) vehicles?.fx?.dust?.(x + cos(o.h) * q, o.y + .15, z - sin(o.h) * q, 0, 0, 1.1); audio?.play?.('thud', { pos: { x: o.x, y: o.y, z: o.z }, vol: .7 }); if (this.n === 1) this.ctx.ui?.toast?.({ de: 'Steht. Jetzt Anlauf holen, von unten drüber, nicht bremsen.' }, { icon: 'hammer', ms: 5200 }); this.wartet.push(o); }
  },

  // ---------------------------------------------------------------- In die Welt stellen und wieder heraus
  /** in der Nähe: zeichnen, Gras weg, Körper anmelden */
  _nimm(o) { if (o.wach || this.ruht || !(o.d < NAH || hypot(o.x - this.ctx.player.pos.x, o.z - this.ctx.player.pos.z) < NAH)) return; o.wach = true; lege(o, (x, z) => this.ctx.world.height(x, z)); if (o.von && this._ort(o)) return; /* bleibt unsichtbar */ this._zeichne(o); this._raeume(o); this.wartet.push(o); },
  _zeichne(o) { if (o.m) return; o.m = stelle(mesh(o.g), o); this.gruppe.add(o.m); },
  _raeume(o) { const v = this.ctx.vegetation; if (!v?.clear || o.frei) return; const G = GROESSEN[o.g], r = G.B / 2 + .1, n = max(2, ceil(G.L / (r * 1.3))); o.frei = []; for (let i = 0; i < n; i++) { const f = v.clear(...punkt(o, r * .7 + (G.L - r * 1.4) * i / (n - 1), 0), r); if (typeof f === 'function') o.frei.push(f); } },
  /** Körper erst anmelden, wenn niemand mehr darin steht */
  _setzen(dt) {
    if ((this.wt = (this.wt ?? 0) - dt) > 0) return; this.wt = .15; const { world: w, player: P, vehicles } = this.ctx; for (const o of [...this.wartet]) { const G = GROESSEN[o.g], drin = (p, r) => { const [s, q] = lokal(o, p.x, p.z); return s > .3 - r && s < G.L + r && abs(q) < G.B / 2 + r && abs(p.y - o.y) < 4; }; if (drin(P.pos, .4)) continue; let zu = false; for (const v of vehicles?.list ?? []) if (v.pos && abs(v.pos.x - o.x) < 30 && drin(v.pos, v.dims.w / 2)) { zu = true; break; } if (zu) continue;
      this.wartet.splice(this.wartet.indexOf(o), 1); o.fest = true; o.k = koerper(o); for (const c of o.k) w.addCollider(c); const s = w.roads?.nearest?.bind(w.roads), an = (a) => { const [x, z] = punkt(o, a, 0), q = s?.(x, z, 14, (e) => e.c <= 4); return !!q && q.dist < q.edge.w / 2 + 1.6 + G.B / 2; }; o.kr = kreise(o); o.strasse = an(0) || an(G.L / 2) || an(G.L); this._kreise(); this.tick = 0;
      if (!o.von) { const [x, z] = punkt(o, G.L + .4, 0); o.ab = this.ctx.interact?.add?.({ x, z, r: G.B / 2 + 1.9, key: 'talk', prio: -1, label: { de: 'Schanze abbauen' }, enabled: () => !this.modus && !this.ruht, action: () => this.weg(o) }); } }
  },
  _kreise() { this.obst.length = this.steine.length = 0; for (const o of this._alle()) if (o.fest) { this.steine.push(...o.kr); if (o.strasse) this.obst.push(...o.kr); } },
  /** Körper und Bild weg, der Eintrag bleibt */
  _loese(o) { const { world: w, vehicles } = this.ctx; for (const c of o.k ?? []) w.removeCollider(c); if (o.k) for (const v of vehicles?.list ?? []) if (v.asleep && hypot(v.pos.x - o.x, v.pos.z - o.z) < 14) v.wake?.(); o.k = null; o.ab?.(); o.ab = null; o.m?.removeFromParent(); o.m = null; for (const f of o.frei ?? []) f(); o.frei = null; o.wach = o.fest = false; const i = this.wartet.indexOf(o); if (i >= 0) this.wartet.splice(i, 1); if (this.baut?.o === o) this.baut = null; },
  _raus(o) { this._loese(o); o.karte?.(); o.karte = null; if (this.flug?.o === o) this.flug = null; this._kreise(); this.tick = 0; },
  weg(o, still = false) { const i = this.liste.indexOf(o); if (i < 0) return false; this.liste.splice(i, 1); this._raus(o); if (!still) { const { audio, vehicles, ui } = this.ctx, p = { x: o.x, y: this.ctx.world.height(o.x, o.z), z: o.z }; audio?.play?.('wood', { pos: p, vol: .7, rate: .8 }); audio?.play?.('clank', { pos: p, vol: .4, delay: .12 }); for (let i = 0; i < 4; i++) { const [x, z] = punkt(o, GROESSEN[o.g].L * (i + .5) / 4, 0); vehicles?.fx?.dust?.(x, p.y + .2, z); vehicles?.fx?.debris?.(x, p.y + .4, z, 3, '#b98f5c', 2.4); } ui?.toast?.({ de: aus(['Abgebaut. Als wäre nie was gewesen.', 'Weg. Die Bretter kommen wieder in den Keller.', 'Abgebaut. Der Rasen erholt sich.']) }, { icon: 'hammer' }); } this.merke(); this.netzT = 0; return true; },
  alleWeg() { const n = this.liste.length; for (const o of [...this.liste]) this.weg(o, true); if (n) { this.ctx.audio?.play?.('wood', { vol: .6, rate: .8 }); this.ctx.ui?.toast?.({ de: n === 1 ? 'Eine Schanze abgebaut.' : `${n} Schanzen abgebaut. Ordentlicher Mensch.` }, { icon: 'hammer' }); } return n; },
  _karte(o) { const [x, z] = punkt(o, -9, 0); o.karte ??= this.ctx.map?.add?.({ id: 'bau:' + o.id, art: 'fund', was: 'Selbst gebaut', x: o.x, z: o.z, name: { de: `Schanze: ${GROESSEN[o.g].n}` }, text: { de: o.b ? `Selbst gebaut. Bestweite ${komma(o.b)} m.` : 'Selbst gebaut. Noch nicht gesprungen.' }, icon: 'flagge', reise: true, platz: { x, z, h: o.h }, da: () => this.liste.includes(o), knoepfe: [{ text: 'Abbauen', fn: () => this.weg(o) }] }); },

  // ---------------------------------------------------------------- Springen
  _springen(dt) {
    const { player: P, traffic } = this.ctx, v = P.vehicle, S = this.flug; if (!v || !v.vel || P.mode !== 'vehicle' || traffic?.riding || NICHT.has(v.kind) || S && S.v !== v) { this.flug = null; return; }
    if (!S) { for (const o of this.nah) { if (!o.fest || abs(v.pos.x - o.x) > 14 || abs(v.pos.z - o.z) > 14) continue; const G = GROESSEN[o.g], [s, q] = lokal(o, v.pos.x, v.pos.z), am = v.wheelsOnGround > 0; if (abs(q) < G.B / 2 + .5 && s > G.L * .35 && s < G.L + 1 && am && v.pos.y > oben(o, s, q) - .5) o.auf = .35; else if (o.auf > 0) o.auf -= dt; if (!(o.auf > 0) || am && s < G.L || s < G.L * .4 || s > G.L + 4 || -v.vel.x * sin(o.h) - v.vel.z * cos(o.h) < 2) continue;
        const [x, z] = punkt(o, G.L, 0); o.auf = 0; this.flug = { o, v, x, z, t: 0, luft: 0, hoch: 0, dreh: [0, 0, 0], q: new THREE.Quaternion().copy(v.object3d.quaternion), heil: v.health ?? 100, tempo: hypot(v.vel.x, v.vel.z), ende: null }; return; } return; }
    const { o } = S, G = GROESSEN[o.g], [s, q] = lokal(o, v.pos.x, v.pos.z), am = v.wheelsOnGround > 0; S.t += dt; if (S.t > 16) { this.flug = null; return; } U.set(0, 1, 0).applyQuaternion(v.object3d.quaternion);
    if (S.ende == null) {
      if (!am) S.luft += dt; S.hoch = max(S.hoch, v.pos.y - this.ctx.world.height(v.pos.x, v.pos.z)); Q.copy(S.q).invert().multiply(v.object3d.quaternion); S.q.copy(v.object3d.quaternion); if (Q.w < 0) Q.set(-Q.x, -Q.y, -Q.z, -Q.w); S.dreh[0] += 2 * Q.x; S.dreh[1] += 2 * Q.y; S.dreh[2] += 2 * Q.z;
      const c = v.controls ?? {}; if (!am && abs(c.steer ?? 0) < .3 && (c.throttle ?? 0) > -.3 && !(c.brake > .3)) halte(v, dt); if (!am && !S.gross && S.luft > .08) this._gross(S, v);
      const nass = (v.water ?? 0) > .4, drueben = s > G.L + .4 || abs(q) > G.B / 2 + 1; if (nass) S.nass = true; if (nass || drueben && S.luft > .12 && (am || v.liegt || v.sturzT > 0 || v.bodyContacts > 0 && S.t > .3) || !drueben && am && S.t > .6) { S.ende = 0; S.weite = hypot(v.pos.x - S.x, v.pos.z - S.z); S.schief = U.y < .8; } return;
    }
    S.ende += dt; if (v.liegt || v.sturzT > 0 || U.y < .45) S.lag = true; if (v.wheelsOnGround === 0 && !S.lag) S.huepf = (S.huepf ?? 0) + dt; if (S.ende < .8) return; this.flug = null; this._gelandet(S);
  },
  _gelandet(S) {
    const { ui, audio, save, bus } = this.ctx, { o, v } = S, weite = runde(S.weite, 1), hoehe = max(0, runde(S.hoch, 1)), luft = runde(S.luft, 2); if (weite < 2 || luft < .2) return; const ab = S.heil - (v.health ?? 100), landung = S.nass || (v.water ?? 0) > .4 ? 'nass' : S.lag || ab > 14 ? 'kaputt' : S.schief || ab > 5 || S.huepf > .35 ? 'wackelig' : 'sauber';
    const T = S.dreh.map((a) => abs(a) / TAU), n = (a) => floor(a + .15), dr = [[n(T[0]), S.dreh[0] > 0 ? 'Salto rückwärts' : 'Salto'], [n(T[2]), 'Rolle'], [floor((T[1] + .06) * 2) / 2, 'Schraube']].filter((d) => d[0] > 0).map(([k, t]) => k === 1 ? t : `${komma(k, k % 1 ? 1 : 0)} × ${t}`), gilt = landung === 'sauber' || landung === 'wackelig', alt = o.b ?? 0, rekord = gilt && weite > alt; let geld = 0;
    if (rekord) { o.b = weite; const g = this.best[o.g] ?? 0; if (weite >= g + .5) { this.best[o.g] = weite; geld = min(4, 1 + floor(weite / 15)); save.addMoney(geld, 'schanzen'); } this.merke(); if (!o.von) { o.karte?.(); o.karte = null; this._karte(o); } }
    const spruch = aus(landung === 'sauber' && weite > 38 ? SPRUCH.weit : SPRUCH[landung]), NAME = { sauber: 'sauber', wackelig: 'wackelig', kaputt: 'kaputt', nass: 'im Wasser' };
    if (!this.tf) { this.tf = document.createElement('div'); this.tf.className = 'sz-tafel papier'; (ui.root ?? this.ctx.uiRoot).append(this.tf); } const e = this.tf; e.hidden = false; e.className = 'sz-tafel papier ' + landung; e.innerHTML = `<div class="kapital">${rekord && alt ? 'Neue Bestweite' : rekord ? 'Erster Sprung' : gilt ? 'Sprung' : 'Zählt nicht'}</div><div class="sz-weite druck">${komma(weite)}<small> m</small></div><dl><dt>Höhe</dt><dd>${komma(hoehe)} m</dd><dt>In der Luft</dt><dd>${komma(luft)} s</dd>${dr.length ? `<dt>Drehung</dt><dd>${dr.join(', ')}</dd>` : ''}<dt>Landung</dt><dd class="wie">${NAME[landung]}</dd><dt>Bestweite</dt><dd>${o.b ? komma(rekord && alt ? alt : o.b) + ' m' + (rekord && alt ? ' bisher' : '') : '–'}</dd></dl><p>${spruch}${geld ? ` <b>+${geld} €</b>` : ''}</p>`; void e.offsetWidth; e.classList.add('rein'); clearTimeout(this.tfT); this.tfT = setTimeout(() => { e.classList.remove('rein'); this.tfT = setTimeout(() => { e.hidden = true; }, 350); }, 4600);
    audio?.play?.(rekord ? 'success' : gilt ? 'pop' : 'fail', { vol: .5 }); if (gilt && weite > 12) this.ctx.peds?.staunen?.(v.pos.x, v.pos.z, 30); bus.emit('schanzen:sprung', { o, v, weite, hoehe, luft, drehungen: S.dreh.map((a) => a / TAU), landung, rekord, tempo: S.tempo });
  },
  /** großer Sprung? Dann einen Moment Zeitlupe: abschaltbar, nie mit Mitspielern */
  _gross(S, v) { S.gross = true; const { ctx } = this, h = v.pos.y - ctx.world.height(v.pos.x + v.vel.x, v.pos.z + v.vel.z), T = (v.vel.y + sqrt(max(0, v.vel.y ** 2 + 2 * G9 * max(0, h)))) / G9; if (T > 1.15 && ctx.settings.schanzenLupe !== false && !ctx.zusammen?.an && ctx.time.scale === 1) this.lupe = { t: 0, w: 1 }; },
  _lupe(real) {
    const L = this.lupe, { time, paused } = this.ctx; if (time.scale !== L.w) { this.lupe = null; return; } if (paused || this.ctx.zusammen?.an) { this._lupeAus(); return; } L.t += min(.1, real); if ((!this.flug || this.flug.ende != null) && L.t < 1.25) L.t = 1.25; const k = L.t < .18 ? L.t / .18 : L.t < 1.25 ? 1 : max(0, 1 - (L.t - 1.25) / .3); if (L.t > 1.55) { this._lupeAus(); return; } time.scale = L.w = 1 - .62 * k * k * (3 - 2 * k);
  },
  _lupeAus() { const L = this.lupe; if (!L) return; this.lupe = null; if (this.ctx.time.scale === L.w) this.ctx.time.scale = 1; },

  // ---------------------------------------------------------------- Zusammen spielen
  /** alle 4 s und nach jeder Änderung sagen, was bei mir steht. Wer später dazukommt, hört es beim nächsten Mal */
  _netz() { const Z = this.ctx.zusammen, R = Z?.an ? Z.raum : null; if (!R || !Z.leute?.size) { this.netzN = 0; return; } if (Z.leute.size !== this.netzN) { this.netzN = Z.leute.size; this.netzT = min(this.netzT, .8); } if (this.netzT > 0) return; this.netzT = 4; if (!this.liste.length && !this.gesagt) return; this.gesagt = this.liste.length > 0 ? 3 : max(0, this.gesagt - 1); try { R.sende({ k: 'schanzen', l: this.liste.map((o) => [o.x, o.z, o.h, o.g]) }); } catch (e) { console.warn('[schanzen]', e); } },
  vonAndern(id, m, d) {
    const j = performance.now(); if (j < (m.schanzeAb ?? 0) || !Array.isArray(d?.l) || d.l.length > MAX) return; m.schanzeAb = j + 250; const alt = this.fremd.get(id) ?? new Map(), neu = new Map(); for (const q of d.l) { const o = this._lies(q); if (!o || q.length !== 4) continue; const k = `${o.x}|${o.z}|${o.h}|${o.g}`; if (neu.has(k)) continue; const a = alt.get(k); if (a) neu.set(k, a); else { o.von = id; o.id = ++this.nr; neu.set(k, o); } }
    let anders = false; for (const [k, o] of alt) if (!neu.has(k)) { this._raus(o); anders = true; } this.fremd.set(id, neu); if (neu.size > alt.size && !(m.schanzeSag > j)) { m.schanzeSag = j + 20000; this.ctx.ui?.toast?.({ de: `${m.name} hat eine Schanze gebaut.` }, { icon: 'hammer' }); } if (anders || neu.size !== alt.size) this.tick = 0;
  },
};
const LEER = [];
