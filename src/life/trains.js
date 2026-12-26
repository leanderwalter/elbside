// Züge: Fahrplan, Signale, Bahnübergänge, Ansagen, Ton. Fahrweg: trains-bahn.js, Zug: trains-zug.js, Zeichnen: trains-bild.js, Mitfahren und Zusammenstöße: trains-fahrt.js.
// ctx.trains:
//   list: [Zug]        Zug { id, kind 'express'|'regio'|'triebwagen'|'gueter', line, s, v|speed, length, state 'fahrt'|'halt', cars: [Wagen], next, ziel, nr, dispose() }
//   Wagen              { object3d (Ursprung Wagenmitte auf Schienenoberkante, Blick -z), length, width, roofY (über object3d), roofWidth, velocity: Vector3, heading, typ, index,
//                        aufDach, innen (fertige Werte für player.platform), toWorld(v), toLocal(v) }
//   spawn({ kind, line, s, speed, cars, halte?, fest?, ziel? }) -> Zug. line = 0..3 oder 'halle'|'berlin'|'falkenberg'|'dessau'; s = Meter ab Kartenrand (Zugspitze); cars = Anzahl oder Liste von Wagentypen.
//                      Fährt stur mit speed (fest), mit halte: true wie ein Linienzug mit Halten und Türen.
//   nearest(x, z, r) -> {train, car, d}, carAt(x, y, z), board(train|car, 'innen'|'dach'), leave(), riding ({car, art}), crossings [{x, z, closed}], departures('Hbf') [{train|null, name, ziel, gleis, min}], tracks, waitFor('Hbf')
// Ereignisse: train:arrive {train, stop}, train:doors {train, open}, train:depart {train, stop}, train:board {train, car}, train:leave {train}, train:hit {train, v|player}, crossing {crossing, closed}
import * as THREE from 'three';
import { netz, uebergaenge } from './trains-bahn.js';
import { Zug, ARTEN, artVon } from './trains-zug.js';
import { modell, MODELLE } from './trains-modelle.js';
import { Bild } from './trains-bild.js';
import { Fahrt } from './trains-fahrt.js';
import { toene, TEXTE } from './trains-ton.js';

const HBF = [1230, -110], ZIEL = { regio: [['Halle (Saale)', 3], ['Berlin', 1]], triebwagen: [['Falkenberg (Elster)', 5], ['Dessau', 4]], express: [['München', 7], ['Hamburg', 6]], gueter: [['', 8], ['', 8]] }, LINIEN = { halle: 0, leipzig: 0, 'süd': 0, sued: 0, berlin: 1, nord: 1, falkenberg: 2, ost: 2, dessau: 3, west: 3 };
const TAKT = [[0, 'regio'], [2, 'gueter'], [1, 'express'], [3, 'triebwagen'], [1, 'regio'], [0, 'express'], [2, 'triebwagen'], [3, 'gueter']];
const pick = (l) => l[Math.random() * l.length | 0], V = new THREE.Vector3();

export default {
  id: 'trains', list: [], tracks: [], crossings: [], stations: [], zeit: 0, dichte: 1,
  async init(ctx) {
    this.ctx = ctx; this.wurzel = new THREE.Group(); this.wurzel.name = 'zuege'; ctx.scene.add(this.wurzel); const { world, bus } = ctx; this.tracks = netz(world.rail ?? {}, (x, z) => world.height(x, z)); toene(ctx.audio);
    for (const T of this.tracks) T.uH = T.main.project(...HBF).s; this.crossings = uebergaenge(this.tracks, world.roads, (x, z) => world.height(x, z)); for (const T of this.tracks) T.ue = this.crossings.flatMap((c) => c.on.filter((o) => o.line === T.i).map((o) => ({ c, u: o.u }))).sort((a, b) => a.u - b.u);
    for (const id of MODELLE) { modell(id); await 0; } this.bild = new Bild(this); this.fahrt = new Fahrt(this); this.sp = this.tracks.map(() => ({ s: 0, d: 1e9, side: 0 })); this.kl = {}; this.rollt = [];
    this.stations = Object.values(Object.fromEntries(this.tracks.flatMap((T) => T.stops.map((S) => [S.kurz, { kurz: S.kurz, name: S.name, x: S.platform.x, z: S.platform.z }]))));
    for (const T of this.tracks) for (const S of T.stops) { S.gleis = this.gleis(S, T); const p = S.platform; ctx.interact?.add({ x: p.x, z: p.z, y: p.y, r: 7, key: 'talk', prio: -.5, label: { de: `Fahrplan (Gleis ${S.gleis})` }, enabled: () => !this.fahrt.an, action: () => this.fahrplan(S, T) }); }
    if (this.tracks.length) { this.plan = []; this.takt = Math.random() * TAKT.length | 0; this.tH = 40 + Math.random() * 25; const alt = this.still = true; for (let i = 0; i < 1100; i++) this.schritt(.4); this.still = !alt; for (const z of this.list) z.lage(0); }
    bus.on('player:teleport', () => { this.spT = 0; const S = this.meinHalt; if (S && !this.nahBei(S, 160)) { this.meinHalt = null; if (this.meinText && this.ctx.ui._sub === this.meinText) { this.redet = 0; this.meinText.ende?.(); } } }); // weg vom Bahnsteig: Der Lautsprecher bleibt dort bus.on('player:hit', (e) => this.fahrt.getroffen(e));
  },
  /** Gleisnummer eines Halts. An einem Mittelbahnsteig („5;6“) bekommt das Gleis, das näher an der Nummer davor liegt, die kleinere. */
  gleis(S, T) { const n = String(S.platform.ref || T.i + 1).split(';'); if (n.length < 2) return n[0]; const v = T.plats.find((P) => P.kurz === S.kurz && P.ref.split(';').includes(String(n[0] - 1))), l = this.tracks.filter((K) => K.stops.some((s) => s.platform === S.platform)); if (v) l.sort((a, b) => a.main.project(v.x, v.z).d - b.main.project(v.x, v.z).d); return n[Math.min(n.length - 1, l.indexOf(T))]; },
  ziel(line, kind) { const z = ZIEL[kind][line % 2]; return { name: z[0], nr: z[1] }; },

  // --- Fahrplan ---
  /** Fahrzeit vom Kartenrand bis zum Hauptbahnhof (einmal je Art und Strecke durchgerechnet) */
  dauer(line, kind) { const k = line + kind; this.dauern ??= {}; if (this.dauern[k]) return this.dauern[k]; const l = this.list; this.list = []; const z = new Zug(this, { kind, line, s: 0, seed: 5 }), H = this.tracks[line].uH; let t = 0; while (z.u < H && t < 1200) { z.fahre(.2); t += .2; } for (const c of z.cars) c.object3d.removeFromParent(); this.list = l; return this.dauern[k] = t; },
  plane() { const jetzt = this.zeit; while (this.plan.length < 9) { let [line, kind] = TAKT[this.takt++ % TAKT.length]; line %= this.tracks.length; this.plan.push({ line, kind, tH: this.tH, t: this.tH - this.dauer(line, kind) }); this.tH += (62 + Math.random() * 42) / this.dichte; } this.plan.sort((a, b) => a.t - b.t); while (this.plan[0]?.t <= jetzt) { const p = this.plan[0]; if (this.list.some((z) => z.line === p.line && z.uEnde < 90)) { p.t += 6; p.tH += 6; this.plan.sort((a, b) => a.t - b.t); if (this.plan[0] === p || this.plan[0].t > jetzt) break; continue; } this.plan.shift(); if (p.t < jetzt - 60) continue; const z = new Zug(this, { kind: p.kind, line: p.line, s: 0 }); z.tH = p.tH; this.list.push(z); } },
  spawn(o = {}) {
    let line = typeof o.line === 'string' && isNaN(o.line) ? LINIEN[o.line.toLowerCase()] ?? 0 : (o.line ?? 0) | 0; if (!this.tracks[line]) line = 0; if (!this.tracks.length) return null; const kind = artVon(o.kind), s = o.s ?? 300, halte = !!o.halte, z = new Zug(this, { ...o, kind, line, s, halte, fest: !halte, temp: true, v: o.v ?? o.speed });
    for (const a of [...this.list]) if (a.line === line && !a.temp && a !== this.fahrt.an?.zug && a.uEnde < z.u + 1500 && a.u > z.uEnde - 500) this.entferne(a); // Strecke frei machen
    this.list.push(z); z.lage(0); return z;
  },
  entferne(z) { if (z.disposed) return; z.disposed = true; this.fahrt.weg(z); const i = this.list.indexOf(z); if (i >= 0) this.list.splice(i, 1); for (const c of z.cars) { this.fahrt.koerperWeg(c); c.object3d.removeFromParent(); } },
  setDensity(d) { this.dichte = Math.max(.3, d); },

  // --- Signale ---
  /** freie Strecke vor der Zugspitze in m */
  signal(z) { let g = 1e9; const u = z.u, ich = z.imNebengleis(); for (const o of this.list) { if (o === z || o.line !== z.line) continue; const e = o.uEnde; if (e < u - 4 && o.u <= u) continue; if (o.u < u) continue; const L = o.imNebengleis(); if (L && !z.stopping) continue; if (ich && !o.stopping && e < ich.u1) continue; g = Math.min(g, e - u - 45); } return g; },
  /** Ausfahrt vom Nebengleis: Strecke hinter und vor der Weiche frei? */
  ausfahrtFrei(z) { const L = z.imNebengleis(); for (const o of this.list) { if (o === z || o.line !== z.line) continue; if (L ? !o.stopping && o.uEnde < L.u1 + 60 && o.u > L.u1 - 260 - o.v * 26 : o.uEnde > z.u - 5 && o.uEnde < z.u + 160) return false; } return true; },
  haltezeit(z, S) { return this.still ? 26 : this.nahBei(S, 160) ? 30 : 22; },
  /** Zug wartet, wenn die Figur auf ihn zuläuft (höchstens 15 s) oder gerade in der Tür steht */
  aufhalten(z, S) { const p = this.ctx.player; if (!p?.pos || z.t > z.dwell + 1e3 || z.gewartet > 5) return false; const c = z.naechster(p.pos.x, p.pos.z); if (this.fahrt.inTuer(z)) return true; if (this.fahrt.an?.zug === z || p.mode !== 'foot' || c.d > 60 || !S) return false; const o = c.car.object3d.position, dx = o.x - p.pos.x, dz = o.z - p.pos.z, v = p.vel ? (p.vel.x * dx + p.vel.z * dz) / (Math.hypot(dx, dz) || 1) : 0; if (v < 1.5) return false; z.gewartet = (z.gewartet ?? 0) + 1; if (z.gewartet === 1) this.ansage(pick(TEXTE.warten), S, {}); return true; },
  nahBei(S, r) { const p = this.ctx.player?.pos; return p && p.y - S.platform.y < 40 /* nicht oben im Flugzeug */ && Math.hypot(p.x - S.platform.x, p.z - S.platform.z) < r; },

  // --- Ereignisse eines Zugs ---
  ereignis(was, z, S) {
    if (this.still) return; const { bus, audio } = this.ctx, p = this.ctx.player?.pos, n = p ? z.naechster(p.x, p.z) : null, o = n?.car?.object3d.position, nah = n && n.d < 90;
    if (was === 'halt') { bus.emit('train:arrive', { train: z, stop: S?.kurz ?? null }); z.gewartet = 0; } else if (was === 'auf') { if (nah) audio.play('zug-tuer', { pos: o, vol: .7 }); bus.emit('train:doors', { train: z, open: true }); if (S) this.fahrt.wechsel(z, S); }
    else if (was === 'warn') { if (nah) audio.play('zug-warnton', { pos: o, vol: .6 }); if (S && this.nahBei(S, 90) && Math.random() < .6) this.ansage(pick(TEXTE.ab), S, {}, false); } else if (was === 'zu') { if (nah) audio.play('zug-tuer', { pos: o, vol: .7, rate: .9 }); bus.emit('train:doors', { train: z, open: false }); }
    else if (was === 'ab') { bus.emit('train:depart', { train: z, stop: S?.kurz ?? null }); if (this.fahrt.an?.zug === z) this.fahrt.naechsterHalt(z); }
  },
  /** Untertitel, der niemandem ins Wort fällt; stimme = false: ohne Brabbelstimme (die Lautsprecher haben eine eigene) */
  untertitel(wer, text, ms, stimme = true) { const { ui } = this.ctx; if (ui.isOpen?.() || ui._sub && ui._sub !== this.meinText) return; ui.subtitle?.(wer, text, ms, stimme ? {} : { voice: false }); this.meinText = ui._sub ?? null; },
  /** Lautsprecher am Bahnsteig: Gong, Untertitel, Gemurmel nur mit der Einstellung sprechen */
  ansage(text, S, v, gong = true) {
    const { audio, t } = this.ctx, s = t(text, { g: S?.gleis ?? '', ...v }); if (this.redet > this.zeit) return false; const d = Math.min(9, 1.2 + s.length * .052); this.redet = this.zeit + d + (gong ? 2.6 : .4); const P = S && { x: S.platform.x, y: S.platform.y + 4, z: S.platform.z }, los = () => { if (S && !this.nahBei(S, 160)) { this.redet = 0; return; } /* inzwischen woanders */ this.meinHalt = S ?? null; if (this.ctx.settings?.sprechen) audio.play('zug-ansage', { pos: P ?? undefined, vol: .5, dauer: d, tief: S?.gleis === '4' }); this.untertitel({ de: S ? 'Lautsprecher' : 'Ansage' }, s, d * 1000 + 900, false); };
    if (gong) { audio.play(S ? 'zug-gong' : 'chime', { pos: P ?? undefined, vol: S ? .6 : .35 }); this.spaeter = [this.zeit + (S ? 2.4 : .9), los]; } else los(); return true;
  },
  fahrplan(S, T) { const l = this.departures(S.kurz).filter((d) => d.line === T.i).slice(0, 3), f = l[0]; const text = l.length ? l.map((d) => `${d.name} nach ${d.ziel}: ${d.min < 1 ? 'jetzt' : 'in ' + d.min + ' min'}`).join('\n') : 'Heute kommt hier nichts mehr. Statistisch gesehen.'; this.ctx.ui.dialog?.({ name: { de: `${S.name}, Gleis ${S.gleis}` }, text: { de: text }, options: f && f.min >= 1 ? [{ de: 'Auf den nächsten Zug warten' }, { de: 'Danke, ich hab Zeit' }] : [{ de: 'Alles klar' }] })?.then?.((i) => { if (f && f.min >= 1 && i === 0) this.waitFor(S.kurz, T.i); }); },
  /** nächste haltende Züge an einem Bahnhof ('Hbf', 'Altstadt', 'Pratau', …) */
  departures(kurz) {
    const r = []; for (const z of this.list) { const h = z.stops.find((h) => h.S.kurz === kurz); if (!h) continue; let t = z.state === 'halt' && z.stops[0] === h ? 0 : (h.s - z.s) / z.vmax + z.vmax; for (const q of z.stops) { if (q === h) break; t += 45; } if (z.stops[0] !== h || z.state !== 'halt') r.push({ train: z, line: z.line, name: z.nr, ziel: z.ziel.name, gleis: h.S.gleis, sek: Math.max(5, t) }); else r.push({ train: z, line: z.line, name: z.nr, ziel: z.ziel.name, gleis: h.S.gleis, sek: 0 }); }
    for (const p of this.plan ?? []) { if (!ARTEN[p.kind].halte) continue; const T = this.tracks[p.line], S = T.stops.find((s) => s.kurz === kurz); if (!S) continue; r.push({ train: null, line: p.line, name: ARTEN[p.kind].name.de, ziel: this.ziel(p.line, p.kind).name, gleis: S.gleis, sek: Math.max(20, p.t - this.zeit + S.s0 / ARTEN[p.kind].v + 40) }); }
    for (const d of r) d.min = Math.round(d.sek / 60); return r.sort((a, b) => a.sek - b.sek);
  },
  /** überspringt die Wartezeit, bis der nächste haltende Zug kurz vor dem Bahnsteig ist */
  async waitFor(kurz, line) {
    const { ui, sky } = this.ctx; await ui.fade?.(true, 400); this.still = true; let t = 0; for (; t < 900; t += .1) { this.schritt(.1); if (this.list.some((z) => z.stops[0]?.S.kurz === kurz && (line == null || z.line === line) && z.state !== 'halt' && z.stops[0].s - z.s < 520)) break; } this.still = false; if (sky?.setHour) sky.setHour((sky.hour + Math.min(t, 600) / 3600 * 4) % 24); await ui.fade?.(false, 400); return t;
  },

  // --- Ablauf ---
  /** ein Rechenschritt ohne Grafik und Ton */
  schritt(dt) { this.zeit += dt; this.plane(); for (const z of this.list) z.fahre(dt); for (let i = this.list.length - 1; i >= 0; i--) { const z = this.list[i]; if (z.s - z.length > z.weg.len + 5 || z.temp && !z.fest && !z.stops.length && z.s > z.weg.len) this.entferne(z); } },
  update(dt) {
    if (!this.tracks.length) return; const { ctx } = this; this.fahrt.vor(dt); this.schritt(dt); for (const z of this.list) z.lage(dt); this.fahrt.nach(dt); this.schranken(dt); this.hoeren(dt);
    if (this.spaeter && this.zeit >= this.spaeter[0]) { const f = this.spaeter[1]; this.spaeter = null; f(); } if (ctx.input) this.fahrt.tasten(dt);
  },
  frame(real) { this.fahrt.schau(real); },
  late(dt) { if (this.bild) this.bild.zeichne(dt); },

  // --- Bahnübergänge ---
  /** Sekunden, bis die Zugspitze einen Übergang d Meter voraus (Stelle w der Strecke) erreicht. Hält der Zug vorher noch, bleibt offen; am Bahnsteig zählen Restzeit, Türen und Anfahrt. */
  ankunft(z, d, w) { if (z.state === 'halt') return Math.max(0, z.dwell - z.t) + (z.warnung ? 1.8 : 4) + Math.sqrt(2 * d / z.K.a); const h = z.stops[0]; return h && !z.notbremse && z.T.toMain(h.s) < w - 1 ? 1e9 : d / Math.max(z.v, 11.5); },
  schranken(dt) {
    if ((this.ueT = (this.ueT ?? 0) - dt) > 0) return; this.ueT = .2; const { roads, traffic, bus, player, audio } = this.ctx, p = player?.pos; for (const c of this.crossings) { c.alt = c.closed; c.closed = false; c.dist = 1e9; }
    for (const z of this.list) { const u = z.u, e = z.uEnde; for (const { c, u: w } of this.tracks[z.line].ue) { const d = w - u; if (e > w + 6 || d > 0 && this.ankunft(z, d, w) > (c.alt ? 19 : 13)) continue; c.closed = true; c.dist = Math.min(c.dist, Math.max(0, d)); if (d > 40 && d < z.v * 8 + 60 && !z.gehupt.has(c)) { z.gehupt.add(c); if (p && Math.hypot(p.x - c.x, p.z - c.z) < 900) this.hupe(z, .8); } } }
    for (const q of this.plan ?? []) { const v = ARTEN[q.kind].v, e = Math.max(0, q.t - this.zeit) * v; for (const { c, u } of this.tracks[q.line].ue) if (u + e < Math.max(150, v * 13)) { c.closed = true; c.dist = Math.min(c.dist, u + e); } } // Züge, die gleich am Kartenrand auftauchen
    if (!this.fremd || this.fremdT !== (roads?.crossings?.length ?? 0) + (traffic?.net?.crossings?.length ?? 0)) { this.fremdT = (roads?.crossings?.length ?? 0) + (traffic?.net?.crossings?.length ?? 0); this.fremd = [...new Set([...(Array.isArray(roads?.crossings) ? roads.crossings : []), ...(traffic?.net?.crossings ?? traffic?.crossings ?? [])])].map((f) => { const x = f.x ?? f.pos?.x, z = f.z ?? f.pos?.z, c = this.crossings.map((c) => [Math.hypot(c.x - x, c.z - z), c]).sort((a, b) => a[0] - b[0])[0]; return c && c[0] < 40 ? [f, c[1]] : null; }).filter(Boolean); for (const [f, c] of this.fremd) { f.closed = !!f.closed; if (typeof f.setClosed === 'function') c.meldet = true; } }
    for (const [f, c] of this.fremd) { f.dist = c.dist; if (f.closed === c.closed) continue; if (typeof f.setClosed === 'function') f.setClosed(c.closed); else if (typeof f.close === 'function') (c.closed ? f.close : f.open)?.call(f); f.closed = c.closed; }
    for (const c of this.crossings) { if (c.closed !== c.alt && !c.meldet) bus.emit('crossing', { crossing: c, closed: c.closed }); if (c.closed && c.cls <= 8 && p && Math.hypot(p.x - c.x, p.z - c.z) < 160 && this.zeit > (c.ton ?? 0)) { c.ton = this.zeit + .62; audio.play('zug-laeuten', { pos: { x: c.x + 5, y: c.y + 2.5, z: c.z }, vol: .5 }); } }
  },
  hupe(z, vol = 1) { if (this.zeit < z.hupt) return; z.hupt = this.zeit + 2.4; const o = z.cars[0].object3d.position; this.ctx.audio.play('trainhorn', { pos: o, vol, rate: z.kind === 'triebwagen' ? 1.18 : z.kind === 'gueter' ? .86 : 1 }); },

  // --- Hören und Ansagen ---
  hoeren(dt) {
    const { player, audio } = this.ctx, p = player?.vehicle?.pos ?? player?.pos; if (!p) return; this.spT = (this.spT ?? 0) - dt; for (const [i, T] of this.tracks.entries()) { const q = this.sp[i], weit = this.spT <= 0 || q.d > 400; if (weit && this.spT > 0) continue; T.main.project(p.x, p.z, weit ? 0 : q.s - 120, weit ? T.main.len : q.s + 120, q); } if (this.spT <= 0) this.spT = 1.5;
    // die zwei nächsten rollenden Züge klingen
    const l = this.nahe ??= []; l.length = 0; for (const z of this.list) { const n = z.naechster(p.x, p.z); z.nahD = n.d; z.nahC = n.car; if (n.d < 420) l.push(z); } l.sort((a, b) => a.nahD - b.nahD); l.length = Math.min(2, l.length);
    for (const r of this.rollt) if (!l.includes(r.z) || r.z.disposed) { r.h?.stop?.(); r.aus = true; } this.rollt = this.rollt.filter((r) => !r.aus);
    for (const z of l) { let r = this.rollt.find((r) => r.z === z); if (!r) { const regler = {}; r = { z, regler, h: audio.play('zug-rollen', { pos: z.nahC.object3d.position, vol: 0, loop: true, regler }) }; this.rollt.push(r); } const innen = this.fahrt.an?.zug === z && this.fahrt.an.art === 'innen'; r.h?.setPos?.(innen ? p : z.nahC.object3d.position); r.h?.setVolume?.(Math.min(1, .1 + z.v / 38) * (z.v < .3 ? .18 : 1) * (innen ? .42 : 1)); r.regler.set?.(z.v, z.kind, Math.max(0, z.a / z.K.a)); }
    // Schienenstoß: alle 30 m, klingt je Drehgestell in der Nähe
    const c0 = l[0]; if (c0 && c0.v > 2.5 && c0.nahD < 55) { const c = c0.nahC, stoss = 30, a = Math.floor((c0.s - c.ab + c.m.drehz) / stoss), b = Math.floor((c0.s - c.ab - c.m.drehz) / stoss), k = this.kl; if (k.c === c) { if (a !== k.a) this.stoss(c, c.dg[0], c0); if (b !== k.b) this.stoss(c, c.dg[1], c0); } k.c = c; k.a = a; k.b = b; }
    for (const z of this.list) if (z.v > 14 && z.nahD < 400) for (const c of z.cars) if (c.m.strom && Math.random() < dt * .35) { c.funke = this.zeit + .05 + Math.random() * .08; if (z.nahD < 70) audio.play('zug-funke', { pos: c.object3d.position, vol: .25 }); }
    for (const z of l) if (z.stops[0] && z.a < -.3 && z.v < 7 && z.v > 5 && z.nahD < 130 && !z.quietscht) { z.quietscht = true; audio.play('zug-bremse', { pos: z.nahC.object3d.position, vol: .5 }); } else if (z.v > 12) z.quietscht = false;
    // Ansagen am Bahnsteig
    if ((this.anT = (this.anT ?? 0) - dt) > 0) return; this.anT = .5; const i = this.fahrt.an?.art === 'innen'; if (i || this.ctx.minigames?.active) return;
    for (const T of this.tracks) for (const S of T.stops) { if (!this.nahBei(S, 100)) continue; const m = T.toMain((S.s0 + S.s1) / 2); for (const z of this.list) { if (z.line !== T.i || z.temp && z.fest && z.kind !== 'express' || z.gesagt[S.kurz]) continue; const d = m - z.u; if (d < 0) continue; const haelt = z.stops[0]?.S === S, tt = haelt ? 26 : 15; if (d > z.v * tt + 60 || z.v < 2) continue; if (this.ansage(pick(haelt ? TEXTE.einfahrt : TEXTE.durchfahrt), haelt ? S : { ...S, gleis: S.loop ? { 0: '2', 1: '3' }[T.i] ?? S.gleis : S.gleis }, { n: z.nr, z: z.ziel.name })) { z.gesagt[S.kurz] = true; this.lautT = this.zeit; } return; } if (this.zeit > (this.lautT ?? -60) + 75 && Math.random() < .02) { const d = this.departures(S.kurz).find((d) => d.sek > 90); if (d && this.ansage(pick(TEXTE.spaet), S, { n: d.name, z: d.ziel })) this.lautT = this.zeit; } }
  },
  stoss(c, dg, z) { this.ctx.audio.play('zug-klack', { pos: dg.x ? dg : c.object3d.position, vol: Math.min(.8, .2 + z.v / 60) * (this.fahrt.an?.art === 'innen' ? .5 : 1), takt: 2 * c.m.achs / Math.max(3, z.v), rate: .95 + Math.random() * .1 }); },

  // --- Abfragen ---
  nearest(x, z, r = 1e9) { let b = null; for (const t of this.list) { const n = t.naechster(x, z); if (n.d < r) { r = n.d; b = { train: t, car: n.car, d: n.d }; } } return b; },
  /** Wagen, in oder auf dem der Punkt liegt: {car, x, y, z} in Wagenmaßen */
  carAt(x, y, z, rand = 0) { for (const t of this.list) for (const c of t.cars) { const p = c.object3d.position; if (Math.abs(p.x - x) > 16 || Math.abs(p.z - z) > 16) continue; c.toLocal(V.set(x, y, z)); if (Math.abs(V.x) < c.width / 2 + rand && Math.abs(V.z) < c.length / 2 + rand && V.y > -1 && V.y < c.roofY + 3) return { car: c, x: V.x, y: V.y, z: V.z }; } return null; },
  board(w, art = 'innen') { return this.fahrt.steigEin(w.cars ? w.cars.find((c) => art === 'dach' || c.innen) ?? w.cars[0] : w, art); }, leave() { this.fahrt.steigAus(true); }, get riding() { return this.fahrt?.an ?? null; },
};
