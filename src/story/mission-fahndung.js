// Fahndung der Mission „Reife Leistung": Bolles Puls (62 bis 190, Stufen 0 bis 5), Verfolger, Sicht, Abhängen, Versteck, Staffellauf, Straßensperre. Vorgabe: docs/MISSION.md, Abschnitt 6 und 11 B.
//
// const F = fahndung(s, { linie, fahrt })      s = Szene, fahrt = { s, seit, v, art } (nur lesen)
//   F.puls, F.stufe, F.art, F.ziel, F.sieht, F.abstand, F.griffStand, F.entdeckt      Zustand, je Bild lesbar
//   F.starte('abhaengen' | 'anlocken' | 'staffel' | 'kolonne', o), F.grenzen(min, max), F.setze(puls), F.halt(), F.weg()
//   F.stelle(wer, {x, z, h, licht}), F.folge(wer, {s, abstand}), F.fort(wer), F.wagen(wer), F.zufuss(an), F.sperre({x, z, h})
//   await F.versteckt({x, z, r, sek, gilt}), await F.griff({ding, zurueck, bis}), await F.oeffne()
//   await F.schiesst(wer, { von, bis, hinten }) -> bool   kommt mit Blaulicht und quietschenden Reifen aus der nächsten Seitenstraße zwischen von und bis, knapp vor dem Spieler; erfüllt sich in dem Augenblick, in dem er im Bild steht. false = hier geht das nicht, er setzt sich dann hinten an
//   F.schlange()                                          zieht Rettungswagen und Kranz außer Sicht dicht hinter Bolle zusammen, für das Bild von vorn
// Ereignisse: mission:stufe {stufe, vorher, puls}, mission:sicht {sieht}, mission:stueck {art, punkte}, dazu mission:verraten {mal}, mission:daneben {d} und mission:licht im Versteck
//
// So fahren die Wagen: Sie sind geführte Fahrzeuge (v.kinematic). Die Vorderachse läuft auf einer Bahn, die Hinterachse wird nachgezogen. Die Bahn ist die Krumenspur des Spielers
// (ein Punkt je Meter, von Wänden abgerückt, geglättet). Kommt ein Wagen dort nicht durch (zu eng, Wiese, Wasser, Ladenpassage), wartet er und fährt außen herum über das Straßennetz.
// Neben dem Spieler (Staffellauf, Überholen) fahren sie in Metern der Missionslinie. Sie halten immer mindestens 7 m Abstand nach vorn, weichen stehenden Wagen aus und setzen außer Sicht neu ein (nur wenn das lange nicht geht, weit hinten).
import * as THREE from 'three';

const { sin, cos, abs, max, min, hypot, sqrt, atan2, round, floor, sign, PI, exp } = Math;
const klemm = (v, a, b) => v < a ? a : v > b ? b : v, wk = (a) => atan2(sin(a), cos(a)), still = () => {}, misch = (a, b, k) => a + (b - a) * k, glatt = (x) => (x = klemm(x, 0, 1)) * x * (3 - 2 * x);
const RUHE = 62, HOCH = 190, STUFEN = [80, 100, 120, 140, 160], LEINE = [40, 40, 40, 26, 16, 11], NAH = 7, N = 1024, BREMS = 5.5;
/** Fahrweise: vmax m/s, acc, kurve = Querbeschleunigung in Kurven, abst = Abstand in der Kolonne */
const ART = {
  bolle: { typ: 'polizei', vmax: 28, acc: 5, kurve: 5.8, abst: 11, sirene: .5 },
  kranz: { typ: 'polizei', vmax: 13.8, acc: 2.8, kurve: 4.2, abst: 24, sirene: 0 }, // nie über 50, blinkt immer
  rettung: { typ: 'krankenwagen', vmax: 21, acc: 3.6, kurve: 4.6, abst: 34, sirene: .3 },
};
/** In der Altstadt hängt Bolle wie am Gummiband: Er soll zu sehen und zu hören sein, nicht gewinnen */
const HETZ = { vmax: 36, acc: 9, kurve: 22 };
const SATZ = { hinterrad: 6, drift: 8, tempo: 3, wiese: 2 }, EINMAL = { hupe: 4, knapp: 6, rot: 12, sprung: 8, blitz: 16 }; // Pulspunkte je Sekunde, je Stück
const GRUEN = new Set(['grass', 'meadow', 'park', 'garden', 'forest', 'field', 'sand', 'water', 'pitch', 'ballast']);
const BANK = [[-318, -7.6], [-314, -7.4], [-310, -6.6], [-306, -5.8], [-326, -9]]; // freie Flecken an Bolles Bank, neben der Fahrlinie
const SUCHT = [67.5, -268], SCHAUT = [131.5, -267], STILLE = [2205, 2335], ROHRE = 2480, HAND = '#e2b08c', JACKE = '#26406b';
/** Kirchplatz und Jüdenstraße bleiben ohne Sirene */
const leise = (x, z) => hypot(x - 112, z + 20) < 60 || x > -40 && x < 200 && abs(z + 66 + (x - 20) * .06) < 22;

/** ein Verfolger: Fahrzeug, Bahn der Vorderachse, Lage beider Achsen */
class Wagen {
  constructor(F, wer, v) {
    this.F = F; this.wer = wer; this.v = v; this.A = ART[wer]; let zf = 0, zr = 0; for (const w of v.wheels ?? []) { zf = min(zf, w.z); zr = max(zr, w.z); } const l = v.dims?.l ?? 4.7; this.halb = (v.dims?.w ?? 1.8) / 2; this.lang = l;
    this.zf = zf ? -zf : l * .3; this.zr = zr || l * .3; this.wb = this.zf + this.zr; this.nase = l / 2 - this.zf; this.X = []; this.Z = []; this.L = []; this.licht = false; this.abst = this.A.abst; this.leeren(); this.setze(v.pos.x, v.pos.z, v.heading);
  }
  leeren() { this.X.length = this.Z.length = this.L.length = 0; this.i = 0; this.l = 0; this.kn = -1; this.zu = false; this.ziel = null; this.umT = 0; this.q = 0; this.qz = 0; this.klemmt = 0; this.ex = this.ez = 0; this.ls = null; this.umweg = null; this.kSeh = null; }
  get len() { return this.L.length ? this.L[this.L.length - 1] : 0; }
  dazu(x, z) { const n = this.X.length; if (n) { const d = hypot(x - this.X[n - 1], z - this.Z[n - 1]); if (d < .05) return; this.L.push(this.L[n - 1] + d); } else this.L.push(0); this.X.push(x); this.Z.push(z); }
  /** alte Bahn vorn abschneiden */
  kuerzen() { if (this.i < 260) return; const n = this.i - 20; this.X.splice(0, n); this.Z.splice(0, n); this.L.splice(0, n); this.i -= n; }
  /** Punkt der Bahn bei l Metern -> o {x, z, h} */
  punkt(l, o) {
    const { X, Z, L } = this, n = X.length; if (n < 2) { o.x = this.fx; o.z = this.fz; o.h = this.h; return o; } let i = min(this.i, n - 2); while (i > 0 && L[i] > l) i--; while (i < n - 2 && L[i + 1] < l) i++;
    const s = L[i + 1] - L[i] || 1, k = klemm((l - L[i]) / s, 0, 1); o.x = X[i] + (X[i + 1] - X[i]) * k; o.z = Z[i] + (Z[i + 1] - Z[i]) * k; o.h = atan2(-(X[i + 1] - X[i]), -(Z[i + 1] - Z[i])); o.i = i; return o;
  }
  /** hinstellen: Mitte, Blick */
  setze(x, z, h) { const s = sin(h), k = cos(h), F = this.F; this.fx = x - s * this.zf; this.fz = z - k * this.zf; this.rx = x + s * this.zr; this.rz = z + k * this.zr; this.h = h; this.u = 0; this.a = 0; this.nick = 0; this.yf = F.boden(this.fx, this.fz, F.hoehe(this.fx, this.fz)); this.yr = F.boden(this.rx, this.rz, F.hoehe(this.rx, this.rz)); this.spur = []; this.spurL = 0; return this; }
  /** Vorderachse nach (x, z), Hinterachse hinterher */
  ziehe(x, z) { const dx = this.rx - x, dz = this.rz - z, d = hypot(dx, dz) || 1; this.fx = x; this.fz = z; this.rx = x + dx / d * this.wb; this.rz = z + dz / d * this.wb; this.h = atan2(this.rx - x, this.rz - z); }
  get x() { return this.fx + sin(this.h) * this.zf; } get z() { return this.fz + cos(this.h) * this.zf; }
}

class Fahndung {
  constructor(s, { linie, fahrt }) {
    Object.assign(this, { s, ctx: s.ctx, linie, fahrt, puls: RUHE, stufe: 0, art: 'aus', ziel: null, sieht: false, abstand: 999, entdeckt: 0, bereit: Promise.resolve(), tot: false });
    this.W = new Map(); this.K = { x: new Float64Array(N), z: new Float64Array(N), y: new Float64Array(N), s: new Float64Array(N), ok: new Uint8Array(N), n: 0 }; this.o = {}; this.gmin = this.min = RUHE; this.gmax = this.max = HOCH; this.jagdT = this.muede = 0; this.vp = this.vx = this.vz = 0; this.trage = 0;
    this.V = new THREE.Vector3(); this.D = new THREE.Vector3(); this.E = new THREE.Euler(0, 0, 0, 'YXZ'); this.P1 = {}; this.P2 = {}; this.P3 = {}; this.sichtT = 0; this.blind = 0; this.gibtAuf = false; this.sperren = []; this.dichte0 = null; this.laeufe = new Map(); this.stil = { letzt: null, cd: {} }; this.wo = { x: 0, z: 0, h: 0 }; this.stand = { anteil: 0, spalt: 0, gut: false }; this.ton = new Map(); this.fluege = [];
    const { bus } = this.ctx, an = (e, f) => s.merke(bus.on(e, (d) => { if (!this.tot) try { f(d ?? {}); } catch (x) { console.error('[fahndung]', e, x); } }) ?? still), mein = (v) => v && v === this.ctx.player.vehicle;
    an('vehicle:horn', ({ v }) => mein(v) && this._hupe()); an('schwalbe:stil', ({ art, v }) => { if (mein(v) && (art === 'knapp' || art === 'sprung')) this.stueck(art); }); an('bike:trick', ({ art, v }) => mein(v) && v.type !== 'schwalbe' && v.type !== 'moped' && art === 'sprung' && this.stueck('sprung')); an('vehicle:land', ({ v, air }) => mein(v) && air > .4 && this.stueck('sprung'));
    an('mission:blitz', ({ zuSchnell }) => zuSchnell && this.stueck('blitz')); an('ped:dodge', ({ v }) => mein(v) && this.stueck('knapp')); an('ped:hit', ({ player }) => player && this._rempler()); an('vehicle:crash', ({ v, other, force }) => { if (other && force >= 2.4 && (mein(v) || mein(other))) this._rempler(); });
    an('schwalbe:sturz', ({ v }) => { if (mein(v)) this.sturz = 3; }); an('bike:sturz', ({ v }) => { if (mein(v)) this.sturz = 3; }); an('player:teleport', () => { this.neu = true; }); an('vehicle:knocked', ({ v }) => { for (const w of this.W.values()) if (w.v === v && !(w.stoss > 0)) w.stoss = 1.1; });
    an('mission:start', () => this.laeufe.clear()); an('mission:halt', ({ halt }) => { const n = (this.laeufe.get(halt) ?? 0) + 1; this.laeufe.set(halt, n); this.trage = min(.3, (n - 1) * .1); }); // jeder neue Anlauf desselben Halts: 10 % träger
    s.tick((dt) => this.tick(dt));
  }

  // ================================================================ Betriebsarten
  starte(art, o = {}) {
    if (this.tot) return; const alt = this.art; this.art = art; this.o = o; this.dichte(art === 'staffel' || art === 'kolonne' ? .3 : .5); this.ziel = null; this.auf = 0; this.gibtAuf = this.still = false; this.jagdT = this.muede = 0; this.blind = 0; this.stil = { letzt: null, cd: {} }; if (this.such && art !== 'abhaengen') this.such.ok({ entdeckt: this.such.mal });
    if (o.puls != null) this.puls = klemm(o.puls, RUHE, HOCH);
    if (art === 'abhaengen') {
      this.min = o.min ?? 95; this.max = o.max ?? 139; this.gmin = min(this.puls, this.min); this.gmax = max(this.puls, this.max); if (o.puls == null && alt === 'aus') this.puls = 95; const w = this.W.get('bolle'); this.von = o.zuVon ?? 456; this.bis = o.zuBis ?? 700;
      if (this.fahrt.s < 60 && this.fahrt.s >= 0 && this._naheLinie()) this._bank(); else if (this.fahrt.s < this.von) { const b = w ?? this.hol('bolle'); if (b && b.art !== 'folgt') this.folge('bolle', { s: this.fahrt.s - 45 }); } else if (w && w.art === 'folgt' && !this._naheLinie(12)) this.stoppe(w);
    } else {
      this.gmin = this.min = RUHE; this.gmax = this.max = HOCH; this.sperreStrasse();
      if (art === 'anlocken') { this.ziel = o.ziel ?? 150; this.sek = o.sek ?? 35; if (o.puls == null) this.puls = 71; this.da = 0; for (const w of [...this.W.values()]) this.fort(w.wer); }
      if (art === 'staffel' || art === 'kolonne') { for (const w of this.W.values()) if (['steht', 'wartet', 'schaut'].includes(w.art)) this.folge(w.wer, {}); if (art === 'staffel') { this.seite = sign(o.seite ?? -1) || -1; const b = this.W.get('bolle'); if (!b || b.art === 'fort') this.folge('bolle', { s: this.fahrt.s - 35 }); } }
    }
    if (art !== 'staffel') { const b = this.W.get('bolle'); if (b?.art === 'neben') this._hinter(b); if (this.g) this._wurf(this.g); }
  }
  grenzen(a, b) { this.min = a; this.max = b; }
  setze(p) { this.puls = klemm(p, RUHE, HOCH); this.gmin = min(this.gmin, this.puls); this.gmax = max(this.gmax, this.puls); this._stufe(); }
  /** alles bleibt stehen; wer gerade abbiegt, verschwindet noch */
  halt() { this.art = 'aus'; this.ziel = null; for (const w of [...this.W.values()]) if (w.art !== 'fort' && w.art !== 'rueck') this.stoppe(w); this.laeufer = null; this._sicht(false); }
  stoppe(w) { if (w.art === 'parkt' || w.art === 'sperrt') return; if (w.art === 'neu' || w.art === 'kommt' || w.art === 'lauert') return this.wegWagen(w); w.schuss = null; w.art = 'steht'; w.vorfahrt = null; }

  // ================================================================ Wagen
  /** Wagen anlegen, wenn es ihn noch nicht gibt */
  hol(wer) {
    let w = this.W.get(wer); if (w && !w.v.removed && !w.v.disposed) return w; const A = ART[wer], q = this.pos, v = A && this.ctx.vehicles.spawn(A.typ, q.x, q.z + 400, 0, { temp: true, driver: 'npc', seed: wer.length }); if (!v) return null;
    v.kinematic = true; v.driver = 'npc'; v.enterable = false; v.takeable = false; v.canSleep = false; w = new Wagen(this, wer, v); w.art = 'neu'; this.W.set(wer, w); return w;
  }
  wegWagen(w) { this.W.delete(w.wer); this._ton(w, 0); const f = this.s.figuren?.get(w.wer); if (f?.sitz?.v === w.v) { f.mitfahren(null); f.setVisible(false); } w.v.person = null; this.ctx.vehicles.remove?.(w.v); }
  wagen(wer) { const w = this.W.get(wer); if (!w || w.art === 'neu' || w.art === 'kommt' || w.art === 'lauert') return null; return { v: w.v, x: w.x, z: w.z, h: w.h }; }
  stelle(wer, { x, z, h = 0, licht = false }) { const w = this.hol(wer); if (!w) return; w.leeren(); w.setze(x, z, h); w.art = 'parkt'; w.licht = licht; w.stoss = 0; w.v.kinematic = true; this.zeige(w, 0); }
  /** reiht sich hinter dem Spieler ein. s = Ort des Einsetzens (rückt weiter nach hinten, falls er im Bild wäre). Steht der Wagen schon dort, fährt er einfach los */
  folge(wer, { s: ort, abstand } = {}) {
    const w = this.hol(wer); if (!w) return; w.abst = max(NAH + 1, abstand ?? w.A.abst); w.licht = true; w.vorfahrt = null; w.stoss = 0; w.v.kinematic = true; if (this.art === 'aus') this.art = 'kolonne';
    if (['folgt', 'neben', 'hinter'].includes(w.art) && this.gap(w) < 90) return; if (w.art !== 'neu' && w.art !== 'kommt' && w.art !== 'fort') { const p = this.pos, nah = hypot(w.x - p.x, w.z - p.z); let am = ort == null; if (!am) { const q = this.linie.an(ort); am = hypot(w.x - q.x, w.z - q.z) < 32; } if (am && nah < 90) { w.art = 'wartet'; w.wt = 0; return; } }
    this.einsetzen(w, ort);
  }
  /** außer Sicht auf die Spur hinter dem Spieler setzen; hinten = Meter hinter ihm, wenn kein Ort angegeben ist */
  einsetzen(w, ort = null, hinten = 45) {
    const { K } = this, p = this.pos; if (this.neu || this.kx == null || hypot(p.x - this.kx, p.z - this.kz) > 16) this.spurNeu(); const letzt = K.n - 1, erst = max(this.spurA ?? 0, K.n - N + 8); let k = letzt - round(hinten); if (ort != null) { k = letzt; while (k > erst && K.s[k % N] > ort) k--; } for (const o of this.W.values()) if (o !== w && o.art === 'folgt' && w.wer !== 'bolle' && o.kn > 0) k = min(k, round(o.kn - o.len + o.l) - 13); k = klemm(k, erst, max(erst, letzt - 16)); let best = -1;
    for (let i = k, v = 0; i >= erst && v < 18; i -= 6, v++) { const j = i % N; if (!K.ok[j] || this._zone(i)) continue; const d = hypot(K.x[j] - p.x, K.z[j] - p.z); if (d < 15 || this._besetzt(w, K.x[j], K.z[j])) continue; if (!this.sichtbar(K.x[j], K.y[j] + 1, K.z[j])) { best = i; break; } const seit = this.ctx.time.now - (w.warteSeit ?? 1e9); if (seit > 3 && d > 125 || seit > 10 && d > 70) best = i; }
    if (best < 0) { w.warteSeit ??= this.ctx.time.now; w.art = w.art === 'neu' || w.art === 'kommt' ? 'kommt' : 'wartet'; w.wt = 0; w.plan = [ort, hinten]; return false; } // noch kein Platz außer Sicht: gleich noch einmal
    const a = best % N, b = min(best + 3, letzt) % N, h = atan2(-(K.x[b] - K.x[a]), -(K.z[b] - K.z[a])); w.leeren(); w.setze(K.x[a] + sin(h) * w.zf, K.z[a] + cos(h) * w.zf, h); w.dazu(w.fx, w.fz); w.kn = best + 1; w.art = 'folgt'; w.u = min(this.vp, w.wer === 'bolle' ? 22 : 15); w.neuT = 0; w.warteSeit = null; this.zeige(w, 0); return true;
  }
  _besetzt(w, x, z) { for (const v of this.ctx.vehicles.list) if (v !== w.v && v.pos && hypot(v.pos.x - x, v.pos.z - z) < 6.5) return true; return false; }
  /** biegt an der nächsten Straße ab und verschwindet, sobald ihn niemand mehr sieht */
  fort(wer) {
    const w = this.W.get(wer); if (!w || w.art === 'fort') return; const alt = w.art; w.vorfahrt = null; if (alt === 'neu' || alt === 'kommt' || !this.sichtbar(w.x, w.v.pos.y + 1, w.z)) return this.wegWagen(w); if (alt === 'rueck') { w.danach = 'fort'; return; }
    const p = this.abzweig(w); w.art = 'fort'; w.fortT = 0; const h = w.h, u = w.u; w.leeren(); w.h = h; w.u = u; w.dazu(w.fx, w.fz); if (p) for (let i = 0; i < p.length; i += 2) w.dazu(p[i], p[i + 1]);
  }
  /** nächste Abzweigung vor dem Wagen, rechts zuerst -> [x, z, …] */
  abzweig(w) {
    const R = this.ctx.world.roads, L = this.linie.suche(w.fx, w.fz, null), auf = L.d < 6 && abs(wk(this.linie.an(L.s).h - w.h)) < .7, ort = (m) => auf ? this.linie.an(L.s + m, L.seit) : { x: w.fx - sin(w.h) * m, z: w.fz - cos(w.h) * m, h: w.h }; let best = null; const war = new Set();
    for (let m = 10; m < 100; m += 4) { const q = ort(m), e = R.nearest(q.x, q.z, 9, (e) => e.c <= 6)?.edge; if (!e) continue; for (const n of [e.a, e.b]) { if (war.has(n)) continue; const k = R.node(n); if (hypot(k.x - q.x, k.z - q.z) > 7) continue; war.add(n); for (const l of R.adj[n]) { if (l.e.c > 6 || l.e.len < 14) continue; const g = this._kante(l, 12), a = wk(atan2(-(g[0] - k.x), -(g[1] - k.z)) - q.h); if (abs(a) < .6 || abs(a) > 2.4) continue; const wert = m + (a < 0 ? 0 : 45); if (!best || wert < best.wert) best = { wert, m, l, a }; } } }
    if (!best) return null; const p = []; for (let m = 2; m < best.m - 7; m += 2) { const q = ort(m); p.push(q.x, q.z); } let l = best.l, weit = 0; for (let n = 0; l && weit < 150 && n < 9; n++) { const e = l.e.p, m = e.length; for (let i = 0; i < m; i += 2) { const j = l.dir > 0 ? i : m - 2 - i; if (!n && i === 0) continue; p.push(e[j], e[j + 1]); } weit += l.e.len; const h = atan2(-(p[p.length - 2] - p[p.length - 4]), -(p[p.length - 1] - p[p.length - 3])); let b = null; for (const o of R.adj[l.to]) { if (o.e === l.e || o.e.c > 6) continue; const g = this._kante(o, 8), k = R.node(l.to), a = abs(wk(atan2(-(g[0] - k.x), -(g[1] - k.z)) - h)); if (a < 1 && (!b || a < b.a)) b = { a, o }; } l = b?.o; }
    w.blinkt = best.a < 0 ? 1 : -1; return this.rund(p);
  }
  /** erste Seitenstraße zwischen von und bis auf der Linie, aus der ein Wagen ungesehen kommen kann -> { s, p: [x, z, …] von innen bis auf die Linie, weg: Meter bis zur Mündung } */
  _gasse(w, von, bis, tief = 28) {
    const R = this.ctx.world.roads, L = this.linie, war = new Set(); for (let m = von; m < bis; m += 4) { const q = L.an(m), e = R.nearest(q.x, q.z, 9, (e) => e.c <= 6)?.edge; if (!e) continue;
      for (const n of [e.a, e.b]) { if (war.has(n)) continue; const k = R.node(n), S = L.suche(k.x, k.z, m, 24); if (S.d > 9 || S.s < von || S.s > bis) continue; war.add(n); const h0 = L.an(S.s + 12).h; /* Richtung hinter der Kreuzung */
        for (const l of R.adj[n]) {
          if (l.e.c > 6 || l.e.len < 7) continue; const g = this._kante(l, 9), a = wk(atan2(-(g[0] - k.x), -(g[1] - k.z)) - h0); if (abs(a) < .75 || abs(a) > 2.5) continue; { const x = this._kante(l, 12); if (L.suche(x[0], x[1], S.s, 30).d < 6) continue; } const K = [l]; let weit = l.e.len; // schräg oder quer zur Linie; kurze Stücke geradeaus verlängern
          while (weit < tief + 2 && K.length < 5) { const o = K.at(-1), z = this._kante(o, max(1, o.e.len - 6)), y = R.node(o.to), h = atan2(-(y.x - z[0]), -(y.z - z[1])); let b = null; for (const t of R.adj[o.to]) { if (t.e === o.e || t.e.c > 6) continue; const f = this._kante(t, 6), d = abs(wk(atan2(-(f[0] - y.x), -(f[1] - y.z)) - h)); if (d < .9 && (!b || d < b.d)) b = { d, t }; } if (!b) break; K.push(b.t); weit += b.t.e.len; }
          const t = min(tief, weit - 1); if (t < 14) continue; const p = [], seite = a < 0 ? 1 : -1; for (let j = t; j > 5; j -= 2) { let r = j, i = 0; while (i < K.length - 1 && r > K[i].e.len) r -= K[i++].e.len; const x = this._kante(K[i], r); p.push(x[0], x[1]); } for (const [d, q] of [[5, 3], [9, 2.6], [13, 2.4], [18, 2.4]]) { const x = L.an(S.s + d, seite * q); p.push(x.x, x.z); }
          const P = this.rund(p), y = this.hoehe(P[0], P[1]); if (!this._frei([P[0], P[1], ...P]) || this._besetzt(w, P[0], P[1]) || hypot(P[0] - this.pos.x, P[1] - this.pos.z) < 95 && this.sichtbar(P[0], y + 1.2, P[1])) continue; return { s: S.s, p: P, weg: t, seite };
        } } }
    return null;
  }
  schiesst(wer, { von = this.fahrt.s + max(35, this.vp * 3), bis = von + 125, hinten = 40 } = {}) {
    const w = this.hol(wer), hin = () => { if (!w || this.tot || this.W.get(wer) !== w) return; if (['neu', 'kommt', 'lauert'].includes(w.art)) this.einsetzen(w, null, hinten); }; if (!w || w.art !== 'neu' && w.art !== 'kommt' && this.sichtbar2(w)) return Promise.resolve(false); const g = this._gasse(w, von, bis); if (!g) { if (w.art !== 'folgt') this.folge(wer, { s: this.fahrt.s - hinten }); return Promise.resolve(false); }
    w.leeren(); w.setze(g.p[0], g.p[1], atan2(-(g.p[2] - g.p[0]), -(g.p[3] - g.p[1]))); w.dazu(w.fx, w.fz); { let i = 0; while (i < g.p.length - 4 && hypot(g.p[i] - g.p[0], g.p[i + 1] - g.p[1]) < w.zf + .5) i += 2; for (; i < g.p.length; i += 2) w.dazu(g.p[i], g.p[i + 1]); } w.art = 'lauert'; w.licht = true; w.stoss = 0; w.vorfahrt = null; w.abst = w.A.abst; w.schuss = { s: g.s, weg: g.weg - w.zf, t: 0, ton: false }; w.v.kinematic = true; if (this.art === 'aus') this.art = 'kolonne'; this.zeige(w, 0);
    return this.s.pending((ok) => { w.schuss.ok = ok; const t = this.s.tick(() => { if (w.art !== 'lauert' && w.art !== 'schiesst' || this.W.get(wer) !== w) ok(false); }); return () => { t(); hin(); }; }, (ok) => ok(false));
  }
  /** wartet hinter der Hausecke, bis der Spieler so nah ist, dass sie sich fast treffen, und kommt dann heraus */
  _lauert(w) { const S = w.schuss, p = this.spieler(), d = S.s - p.s; if (p.d > 40 || d < 8) { w.schuss = null; w.art = 'kommt'; S.ok?.(false); if (w.art === 'kommt') this.einsetzen(w, null, 26); return; } if (d < max(22, max(this.vp, min(11, this.vm)) * (S.weg / 11 + 1.8))) { w.art = 'schiesst'; w.u = 9; } }
  _schiesst(w, dt) {
    const S = w.schuss, p = this.spieler(); if (!S) { w.art = 'wartet'; w.wt = 0; return; } S.t += dt; if (!S.ton && w.l > S.weg - 7) { S.ton = true; this.ctx.audio.play('skid', { pos: w.v.pos, vol: .9 }); } if (S.ton && w.l < S.weg + 12) this.ctx.vehicles?.fx?.dust?.(w.rx, w.yr + .1, w.rz, -sin(w.h) * 2, -cos(w.h) * 2, .7);
    if (S.ok && w.l > S.weg - 3 && (this.sichtbar(w.x, w.v.pos.y + 1, w.z) || w.l > S.weg + 9)) { const f = S.ok; S.ok = null; f(true); }
    this.gib(w, this.hindernis(w, this.schutz(w, this.kurve(w, 15, 11), true), dt), dt, 2); this.rolle(w, dt); if (p.s > S.s + 12) { S.ok?.(true); w.schuss = null; w.art = 'wartet'; w.wt = 0; } else if (w.len - w.l < 1.2) { w.schuss = null; S.ok?.(true); this._linie(w); w.art = 'hinter'; }
  }
  /** Rettungswagen und Kranz außer Sicht dicht hinter Bolle holen, 15 und 28 m */
  schlange() { const L = []; for (const [wer, d] of [['rettung', 15], ['kranz', 28]]) { const w = this.hol(wer); if (!w || w.art === 'sperrt') continue; w.licht = true; w.vorfahrt = null; w.stoss = 0; w.abst = 13 + d; if (!L.length && w.art === 'folgt' && this.gap(w) < 18 + d || w.art !== 'neu' && w.art !== 'kommt' && this.sichtbar2(w)) continue; if (w.art !== 'neu') w.art = 'kommt'; L.push([w, d]); } for (const [w, d] of L) this.einsetzen(w, null, 10 + d); }
  /** Punkt m Meter hinter dem Anfang einer Kante des Knotens */
  _kante({ e, dir }, m) { const p = e.p, n = p.length; let x = p[dir > 0 ? 0 : n - 2], z = p[dir > 0 ? 1 : n - 1]; for (let i = 2; i < n; i += 2) { const j = dir > 0 ? i : n - 2 - i, d = hypot(p[j] - x, p[j + 1] - z); if (d >= m) return [x + (p[j] - x) * m / d, z + (p[j + 1] - z) * m / d]; m -= d; x = p[j]; z = p[j + 1]; } return [x, z]; }
  /** Ecken abrunden */
  rund(p) { for (let k = 0; k < 2; k++) { const o = [p[0], p[1]]; for (let i = 0; i < p.length - 2; i += 2) { const [a, b, c, d] = [p[i], p[i + 1], p[i + 2], p[i + 3]], l = hypot(c - a, d - b), t = l > 16 ? 4 / l : .25; o.push(a + (c - a) * t, b + (d - b) * t, c - (c - a) * t, d - (d - b) * t); } o.push(p[p.length - 2], p[p.length - 1]); p = o; } return p; }

  // ================================================================ Spur des Spielers
  get pos() { return this.ctx.player.vehicle?.pos ?? this.ctx.player.pos; }
  _naheLinie(d = 25) { return abs(this.fahrt.seit ?? 0) < d; }
  hoehe(x, z) { const w = this.ctx.world, h = w.height(x, z), r = this.ctx.roads?.height?.(x, z, h); return r > 0 && r < 1.2 ? h + r : h; }
  boden(x, z, y) { const g = this.hoehe(x, z), t = this.ctx.world.ground(x, z, y + .45, .5).y; return t > g && t < y + 1 ? t : g; }
  krume(x, z, y, s) {
    const { K } = this, w = this.ctx.world, j = K.n % N; let ok = 1; const c = w.collideCircle(x, z, .95, y + .1, 1.5, .4); if (c.hit) { if (hypot(c.x - x, c.z - z) > 1.3) ok = 0; else { const d = w.collideCircle(c.x, c.z, .82, y + .1, 1.5, .4); if (d.hit) ok = 0; else { x = c.x; z = c.z; } } }
    if (ok && w.waterDepth(x, z) > .35) ok = 0; if (ok) { const q = w.roads.nearest(x, z, 20, (e) => e.c <= 6); if ((!q || q.dist > q.edge.w / 2 + 2) && (GRUEN.has(w.surface(x, z)) || GRUEN.has(w.surface(x + 1.6, z)) + GRUEN.has(w.surface(x - 1.6, z)) + GRUEN.has(w.surface(x, z + 1.6)) + GRUEN.has(w.surface(x, z - 1.6)) > 1)) { ok = 0; if (q && q.dist < q.edge.w / 2 + 5) { const m = q.edge.w * .28 / q.dist, X = q.x + (x - q.x) * m, Z = q.z + (z - q.z) * m; if (!w.collideCircle(X, Z, .9, y + .1, 1.5, .4).hit) { x = X; z = Z; ok = 1; } } } } // abseits der Straßen nur auf Pflaster, nicht auf Parkwegen; wer nur knapp abkürzt (Kreisel, Grünstreifen), wird auf der Fahrbahn verfolgt
    K.x[j] = x; K.z[j] = z; K.y[j] = y; K.s[j] = s; K.ok[j] = ok; K.n++;
  }
  /** nach einem Sprung: neue Spur, auf der Linie rückwärts vorgefüllt */
  spurNeu() {
    const p = this.pos, q = this.linie.suche(p.x, p.z, this.fahrt.s, 90), auf = q && q.d < 9; this.neu = false; this.spurA = this.K.n; if (auf) for (let m = min(150, floor(q.s)); m >= 1; m--) { const a = this.linie.an(q.s - m, q.seit * max(0, 1 - m / 12)); this.krume(a.x, a.z, this.hoehe(a.x, a.z), q.s - m); }
    this.krume(p.x, p.z, p.y, this.fahrt.s); this.kx = p.x; this.kz = p.z;
  }
  _spur() {
    const p = this.pos; if (this.kx == null || this.neu) { this.spurNeu(); return true; } let d = hypot(p.x - this.kx, p.z - this.kz); if (d > 16) { this.spurNeu(); return true; }
    while (d >= 1) { const k = 1 / d; this.kx += (p.x - this.kx) * k; this.kz += (p.z - this.kz) * k; this.krume(this.kx, this.kz, p.y, this.fahrt.s); d -= 1; } return false;
  }
  /** hier darf in dieser Betriebsart kein Wagen fahren (Ladenpassage; vor den Rohren ist Schluss) */
  _zone(k) { const j = k % N, m = this.K.s[j]; if (this.art === 'abhaengen' || this.art === 'aus') { if (m > this.von && m < this.bis) { const q = this.linie.suche(this.K.x[j], this.K.z[j], m, 40); return !!q && q.d < 14; } return false; } return m > (this.o.bis ?? ROHRE); }

  // ================================================================ Bahn verlängern
  ziehen(w, dt) {
    const { K } = this, n = K.n - 2; w.umT -= dt; if (w.kn < max(this.spurA ?? 0, K.n - N + 6)) { // Faden verloren: im Bogen auf die Spur, sonst über das Straßennetz hin
      if (this._anschluss(w) || w.umT > 0) return; w.umT = 1.5; const k = K.n - 14, j = k % N; if (k < (this.spurA ?? 0) || !K.ok[j] || this._zone(k)) return; const r = this.strasse({ x: w.fx, z: w.fz }, { x: K.x[j], z: K.z[j] }); if (!r) return; const u = w.u; w.leeren(); w.u = u; w.dazu(w.fx, w.fz); for (let i = 2; i < r.length; i += 2) w.dazu(r[i], r[i + 1]); w.kn = k + 1; w.umweg = w.len; return; } w.zu = false;
    while (w.kn < n) { const k = w.kn, j = k % N; if (!K.ok[j] || this._zone(k)) { w.zu = true; break; } let x = 0, z = 0, c = 0; for (let i = max(this.spurA ?? 0, k - 2); i <= k + 2 && i < K.n; i++) { const q = i % N; if (!K.ok[q]) continue; const g = i === k ? 2 : 1; x += K.x[q] * g; z += K.z[q] * g; c += g; } w.dazu(x / c, z / c); w.kn++; }
    if (!w.zu || w.umT > 0 || this._zone(w.kn)) return; w.umT = 1.2; let k = w.kn, gut = 0; for (; k < n && gut < 5; k++) gut = K.ok[k % N] && !this._zone(k) ? gut + 1 : 0; if (gut < 5) { w.umT = .3; return; } k -= 3; const j = k % N, e = w.X.length - 1, a = { x: w.X[e] ?? w.fx, z: w.Z[e] ?? w.fz }, b = { x: K.x[j], z: K.z[j] }, luft = hypot(b.x - a.x, b.z - a.z); // Spieler ist wieder auf einer Straße: außen herum
    if (luft < 7) { const m = this._hermite(a.x, a.z, w.X.length > 1 ? atan2(-(w.X[e] - w.X[e - 1]), -(w.Z[e] - w.Z[e - 1])) : w.h, k); if (this._frei(m)) { for (let i = 2; i < m.length; i += 2) w.dazu(m[i], m[i + 1]); w.kn = k + 1; return; } }
    const r = this.strasse(a, b); if (!r || r.laenge > luft * 4 + 160) return; for (let i = 2; i < r.length; i += 2) w.dazu(r[i], r[i + 1]); w.kn = k + 1; w.umweg = w.len;
  }
  /** Weg über das Straßennetz als [x, z, …] mit laenge */
  strasse(a, b) { let r = null; try { r = this.s.route(a, b, 'car'); } catch { /* kein Weg */ } if (!r || r.length < 3) return null; let l = 0; const p = []; for (let i = 0; i < r.length; i++) { if (i) l += hypot(r[i].x - r[i - 1].x, r[i].z - r[i - 1].z); p.push(r[i].x, r[i].z); } const q = this.rund(p); q.laenge = l; return q; }
  _hermite(x, z, h, k) { const { K } = this, j = k % N, m = min(k + 3, K.n - 1) % N, h1 = atan2(-(K.x[m] - K.x[j]), -(K.z[m] - K.z[j])), X = K.x[j], Z = K.z[j], d = hypot(X - x, Z - z), t = min(d * .9, 16), p = [], n = max(3, round(d)); for (let i = 0; i <= n; i++) { const u = i / n, u2 = u * u, u3 = u2 * u, a = 2 * u3 - 3 * u2 + 1, b = u3 - 2 * u2 + u, c = -2 * u3 + 3 * u2, e = u3 - u2; p.push(a * x + b * -sin(h) * t + c * X + e * -sin(h1) * t, a * z + b * -cos(h) * t + c * Z + e * -cos(h1) * t); } return p; }
  _frei(p) { const w = this.ctx.world; for (let i = 2; i < p.length - 2; i += 4) { const y = this.hoehe(p[i], p[i + 1]); if (w.collideCircle(p[i], p[i + 1], .85, y + .1, 1.5, .4).hit) return false; } return true; }
  /** von der jetzigen Lage in einem Bogen auf die Spur. false = Spieler noch nicht weit genug weg */
  _anschluss(w) {
    const { K } = this, n = K.n - 1; let b = 1e9, k0 = -1; for (let k = max(this.spurA ?? 0, n - 220); k <= n; k++) { const j = k % N, d = hypot(K.x[j] - w.fx, K.z[j] - w.fz); if (d < b - .01) { b = d; k0 = k; } } if (k0 < 0 || b > 45) return false; let g = null, gk = 0;
    for (const m of [9, 13, 18, 24, 7]) { const k = k0 + max(m, round(b * 1.1)); if (k > n - 5) continue; if (!K.ok[k % N] || this._zone(k)) continue; const p = this._hermite(w.fx, w.fz, w.h, k); if (!g) { g = p; gk = k; } if (this._frei(p)) { g = p; gk = k; break; } } if (!g) return false;
    const u = w.u; w.leeren(); w.u = u; for (let i = 0; i < g.length; i += 2) w.dazu(g[i], g[i + 1]); w.kn = gk + 1; w.art = 'folgt'; return true;
  }

  // ================================================================ Fahren
  /** Meter auf der Bahn bis zum Spieler, von der Stoßstange an */
  gap(w) { const n = w.X.length, p = this.pos; if (w.art !== 'folgt' || !n) return hypot(p.x - w.fx, p.z - w.fz) - w.nase; const { K } = this; return w.len - w.l + max(0, w.kn >= 0 && !w.zu ? K.n - 1 - w.kn : 0) + (w.kn < 0 ? 0 : w.zu ? hypot(p.x - w.X[n - 1], p.z - w.Z[n - 1]) : 1.2) - w.nase; }
  /** höchstes Tempo, mit dem er dem Spieler nicht zu nahe kommt, und Tempo in der nächsten Kurve */
  schutz(w, soll, frech = false) {
    const p = this.pos, dx = p.x - w.fx, dz = p.z - w.fz, r = hypot(dx, dz) || 1, vor = (-sin(w.h) * dx - cos(w.h) * dz) / r, weg = (this.vx * dx + this.vz * dz) / r, d = r - w.nase; if (vor > .3 && !frech) soll = min(soll, sqrt(max(0, weg) ** 2 + 2 * BREMS * max(0, d - NAH - .4 + min(0, weg) * 1.4))); if (d < 5.5 && vor > -.1) soll = min(soll, max(0, weg - 1)); if (d < 3.4 && vor > -.5) soll = 0;
    w.not = false; if (r < 24 && w.u > .3) for (const t of [.2, .45, .75, 1.1, 1.5]) { let x, z; if (w.X.length > 1 && w.kn !== -1) { const q = w.punkt(min(w.len, w.l + w.u * t), this.P2); x = q.x; z = q.z; } else { x = w.fx - sin(w.h) * w.u * t; z = w.fz - cos(w.h) * w.u * t; } if (hypot(p.x + this.vx * t - x, p.z + this.vz * t - z) < w.nase + 2.3) { w.not = true; return 0; } } // käme es gleich zur Berührung: Vollbremsung
    return soll;
  }
  kurve(w, soll, a) { let q = w.punkt(w.l, this.P1), x = q.x, z = q.z, h = null, l0 = 0; for (const m of [2.5, 5, 8, 12, 17, 23, 30, 38]) { if (w.l + m > w.len) break; q = w.punkt(w.l + m, this.P2); const n = atan2(-(q.x - x), -(q.z - z)); if (h != null) { const k = abs(wk(n - h)) / max(1.5, (m - l0) * .8); if (k > .008) soll = min(soll, max(2.4, sqrt(min(900, a / k) + 2 * 4.2 * max(0, l0 - 2)))); } h = n; x = q.x; z = q.z; l0 = m; } return soll; }
  /** Hindernis auf der Bahn: andere Fahrzeuge. Setzt w.qz (seitlich ausweichen), gibt erlaubtes Tempo zurück */
  hindernis(w, soll, dt) {
    if ((w.ht = (w.ht ?? 0) - dt) > 0) return min(soll, w.hv ?? 99); w.ht = .1; w.hv = 99; let qz = 0; const pv = this.ctx.player.vehicle, sicht = 12 + w.u * 1.5, bahn = w.art === 'folgt' || w.art === 'fort' || w.art === 'schiesst'; w.dicht = false; if (w.geist > 0) return soll;
    for (const v of this.ctx.vehicles.list) {
      if (v === w.v || v === pv || !v.pos || !v.dims || v.kind === 'boat' || abs(v.pos.y - w.v.pos.y) > 3) continue; const ex = v.pos.x - w.fx, ez = v.pos.z - w.fz, E = hypot(ex, ez); if (E > sicht + 6 || -sin(w.h) * ex - cos(w.h) * ez < -.5) continue; let dm = 1e9, lm = 0, hm = w.h, sm = 0;
      for (let m = 0; m <= sicht; m += 2) { let x, z, h; if (bahn) { if (w.l + m > w.len + 2) break; const q = w.punkt(w.l + m, this.P2); x = q.x; z = q.z; h = q.h; } else { x = w.fx - sin(w.h) * m; z = w.fz - cos(w.h) * m; h = w.h; } const ux = v.pos.x - x, uz = v.pos.z - z, d = hypot(ux, uz); if (d < dm) { dm = d; lm = m; hm = h; sm = ux * cos(h) - uz * sin(h); } }
      const t = abs(sin(v.heading - hm)), hb = misch(v.dims.w, v.dims.l, t) / 2, hl = misch(v.dims.l, v.dims.w, t) / 2, eng = w.halb + hb; if (abs(sm - w.q) > eng + .25 && abs(sm - qz) > eng + .25) continue; const frei = lm - hl - w.nase, vq = max(0, -(v.vel?.x ?? 0) * sin(hm) - (v.vel?.z ?? 0) * cos(hm)); if (lm < 1 && dm > eng + hl) continue;
      const einer = this._eigen(v), eigen = !!einer && !(w.wer === 'bolle' && einer.art === 'folgt' && einer.A.vmax < soll - 2) && !(w.klemmt > 2 && einer.u < .2); let bremse = sqrt(vq * vq + 2 * BREMS * max(0, frei - (eigen ? 3.4 : 1.8)));
      if (!eigen && bahn && vq < max(5, soll - 3)) { let gut = null; for (const q of [sm - eng - .6, sm + eng + .6].sort((a, b) => abs(a) - abs(b))) { if (abs(q) > 4.4) continue; let ok = true; for (const m of [lm - hl - 2, lm, lm + hl + 2]) { if (m < 0) continue; const o = w.punkt(w.l + m, this.P3), x = o.x + cos(o.h) * q, z = o.z - sin(o.h) * q; if (this.ctx.world.collideCircle(x, z, .9, this.hoehe(x, z) + .1, 1.5, .45).hit) { ok = false; break; } for (const b of this.ctx.vehicles.list) if (b !== v && b !== w.v && b.pos && hypot(b.pos.x - x, b.pos.z - z) < w.halb + b.dims?.w / 2 + 1) { ok = false; break; } if (!ok) break; } if (ok) { gut = q; break; } } if (gut != null) { qz = gut; if (abs(w.q - gut) < .7) bremse = 99; else bremse = max(bremse, min(4, frei)); } else w.dicht = v; } else if (!eigen && vq < .5) w.dicht = v;
      w.hv = min(w.hv, bremse);
    }
    w.qz = qz; return min(soll, w.hv);
  }
  _eigen(v) { for (const w of this.W.values()) if (w.v === v) return w; return null; }
  /** Tempo sanft auf soll bringen */
  gib(w, soll, dt, kraft = 1) { const a = klemm((soll - w.u) * (w.not ? 12 : 3.2), w.not ? -15 : -9.5, w.A.acc * kraft); w.not = false; w.a = a; w.u = max(0, w.u + a * dt); if (soll < .05 && w.u < .25) w.u = 0; }
  /** auf der Bahn der Spur nach */
  folgen(w, dt) {
    this.ziehen(w, dt); if (w.art !== 'folgt') return; const g = this.gap(w), B = w.wer === 'bolle', jagd = this.art === 'abhaengen', eng = jagd && B && this.fahrt.s < this.von && this.muede < 1 && !this.gibtAuf, A = eng ? HETZ : w.A; let want = w.abst; if (eng) want = 19 - this.stufe * 1.4 + klemm((9 - this.vm) * .8, 0, 4); else if (jagd && B) want = (LEINE[this.stufe] ?? 40) + klemm((9 - this.vm) * 2.5, 0, 14); /* wer langsam fährt, bekommt mehr Luft */ if (this.sturz > 0 || this.sturzNach > 0) want = max(want, 14);
    if (this.sieht || w.kSeh == null || !(w.kSeh >= (this.spurA ?? 0))) w.kSeh = this.K.n; // hier hat er dich zuletzt gesehen
    const muede = jagd && B && !eng ? this.muede : 0; want += muede * 22;
    let vmax = A.vmax * (1 - this.trage) * (1 - muede * .4); if (jagd && !eng) { if (this.blind > 9) vmax = min(vmax, 5); else if (this.blind > 3) vmax = min(vmax, 8.5); if (this.gibtAuf) vmax = 0; } if (w.umweg > w.l) vmax = min(vmax, 19);
    let soll = this.vp + (g - want) * (g < want ? .9 : .55); if (this.vp < .9 && g < want + 1.5 || this.sturz > 0) soll = 0; soll = klemm(soll, 0, vmax); soll = min(soll, sqrt(max(0, this.vp - .5) ** 2 + 2 * BREMS * max(0, g - NAH - .3))); soll = this.schutz(w, this.kurve(w, soll, jagd ? A.kurve * (1 - muede * .3) : A.kurve * 2.6)); if (w.zu || w.kn >= 0) soll = min(soll, sqrt(2 * BREMS * max(0, w.len - w.l - (w.zu ? .6 : 0))) + (w.zu ? 0 : this.vp * .6)); if (jagd && !eng && this.blind > 1.5) soll = min(soll, sqrt(2 * BREMS * max(0, w.len - max(0, w.kn - w.kSeh - 22) - w.l))); soll = this.hindernis(w, soll, dt); this.gib(w, soll, dt, (g > want + 25 ? 1.35 : 1) * A.acc / w.A.acc); this.rolle(w, dt);
    // Wer nicht mehr hinterherkommt: außer Sicht wieder heran, damit die Leine nie ganz reißt. Beim Abhängen nur, solange der Abschnitt eine hohe Untergrenze hat
    const weit = g > (w.wer === 'kranz' ? 150 : B && !jagd ? 48 : 95), fest = soll > 1.5 && w.u < .4 || w.dicht && w.u < .4, blind = !this.sichtbar2(w); w.klemmt = fest ? w.klemmt + dt : max(0, w.klemmt - dt * 2); if (w.geist > 0) w.geist -= dt; w.neuT = (w.neuT ?? 0) + dt;
    if (eng && blind && w.neuT > 1.2 && g > 40 || B && !jagd && blind && w.neuT > 2.5 && weit) { w.neuT = 0; this.einsetzen(w, null, eng ? 23 : 28); }
    else if (blind && w.neuT > 4 && !(jagd && this.gibtAuf)) { if (weit && (w.wer !== 'kranz' || !jagd) && (!jagd || this.min >= 80 && this.blind > 5) || w.klemmt > 4 || w.zu && !this._zone(w.kn) && g > 60 && (!jagd || this.min >= 80)) { if (!jagd || this.fahrt.s < this.von - 25 || this.fahrt.s > this.bis) this.einsetzen(w, null, jagd ? 60 : 45); else w.neuT = 0; } }
    else if (w.klemmt > 5 && w.dicht) { const c = this.ctx.traffic?.carOf?.(w.dicht); if (c && !this.sichtbar(w.dicht.pos.x, w.dicht.pos.y + 1, w.dicht.pos.z)) this.ctx.traffic.remove?.(c); else if (w.klemmt > 9) { w.geist = 2.4; w.klemmt = 0; } }
  }
  /** ein Bild auf der Bahn weiter */
  rolle(w, dt) { w.l = min(w.len, w.l + w.u * dt); const q = w.punkt(w.l, this.P1); w.i = q.i ?? w.i; w.q += klemm(w.qz - w.q, -1, 1) * min(1, dt * 3) * min(1, w.u / 4); const e = exp(-dt * 2.2), h = q.h; let x = q.x, z = q.z; w.ex *= e; w.ez *= e; if (abs(w.q) > .05) { const a = w.punkt(max(0, w.l - 3), this.P2), ax = a.x, az = a.z, b = w.punkt(min(w.len, w.l + 3), this.P2), g = atan2(-(b.x - ax), -(b.z - az)); x += cos(g) * w.q; z -= sin(g) * w.q; if (this.ctx.world.collideCircle(x, z, .85, w.yf + .1, 1.5, .45).hit) w.q *= max(0, 1 - dt * 5); } w.ziehe(x + w.ex, z + w.ez); w.lenk = wk(w.h - h);
    const c = this.ctx.world.collideCircle(w.rx, w.rz, .85, w.yr + .1, 1.5, .45); if (c.hit && hypot(c.x - w.rx, c.z - w.rz) < 1.2) { w.rx += (c.x - w.rx) * min(1, dt * 9); w.rz += (c.z - w.rz) * min(1, dt * 9); w.h = atan2(w.rx - w.fx, w.rz - w.fz); } if (w.len - w.l < .05) w.u = min(w.u, .3); w.kuerzen(); }
  /** in Metern der Linie: zielS, zielSeit. Zum Danebenfahren, Zurückfallen und Überholen */
  _linie(w) { const q = this.linie.suche(w.fx, w.fz, this.fahrt.s, 90), a = this.linie.an(q.s, q.seit); w.leeren(); w.ls = q.s; w.lq = q.seit; w.lv = 0; w.ex = w.fx - a.x; w.ez = w.fz - a.z; }
  quer(w, soll, seit, dt, kraft = 1.2) {
    this.gib(w, soll, dt, kraft); w.ls = min(this.linie.L - 1, w.ls + w.u * dt); w.lv += (klemm((seit - w.lq) * 1.6, -2.4, 2.4) - w.lv) * min(1, dt * 4); w.lq += klemm(w.lv, -.24 * w.u, .24 * w.u) * dt; const e = exp(-dt * 2), q = this.linie.an(w.ls, w.lq); w.ex *= e; w.ez *= e; const h = w.h; w.ziehe(q.x + w.ex, q.z + w.ez); w.lenk = wk(h - w.h) * 4;
  }
  /** Fahrbahn neben der Linie bei s: [linker Rand, rechter Rand] für die Wagenmitte */
  rand(w, m) { const a = this.linie.an(m), q = this.ctx.world.roads.nearest(a.x, a.z, 14, (e) => e.c <= 6), R = this._rd ??= [0, 0]; if (!q) { R[0] = R[1] = 0; return R; } const c = (q.x - a.x) * cos(a.h) - (q.z - a.z) * sin(a.h), b = max(0, q.edge.w / 2 - w.halb + .25); R[0] = c - b; R[1] = c + b; return R; }
  spieler() { const p = this.pos, q = this.linie.suche(p.x, p.z, this.fahrt.s, 60), v = this.ctx.player.vehicle, o = this._sp ??= {}; o.s = q.s; o.seit = q.seit; o.d = q.d; o.halb = v ? (v.dims?.w ?? .7) / 2 : .3; o.auto = o.halb > .55; if (this.sm == null || abs(q.seit - this.sm) > 4) this.sm = q.seit; return o; }
  gerade(m) { const a = this.linie.an(m).h; return abs(wk(this.linie.an(m + 28).h - a)) < .28 && abs(wk(this.linie.an(m + 14).h - a)) < .22; }
  /** Staffellauf: neben den Spieler, zwei Meter Luft; ohne Platz oder Gerade fällt er dahinter zurück */
  neben(w, dt) {
    const p = this.spieler(); w.lahm = w.dicht && w.u < this.vp - 2 || p.s - w.ls > 30 ? (w.lahm ?? 0) + dt : 0; if (p.d > 8 || !this.gerade(p.s) || w.lahm > .7) { w.lahm = 0; w.pause = 1.5; return this._hinter(w); } this.sm += (p.seit - this.sm) * min(1, dt * .7); this.ruhig = abs(p.seit - this.sm) < 1.5 ? (this.ruhig ?? 0) + dt : 0; const luft = w.halb + p.halb, rd = this.rand(w, w.ls), spalt = this.ruhig > .6 ? 2 : 3; let ziel = this.sm * .5 + p.seit * .5 + this.seite * (w.halb + spalt + (p.auto ? p.halb : 0)), platz = true;
    const g = klemm(ziel, rd[0], rd[1]); if (abs(g - p.seit) < luft + .75) platz = false; ziel = g; w.engT = platz ? 0 : (w.engT ?? 0) + dt;
    if (w.engT > .8 && p.s - w.ls > 5) { const o = klemm(p.seit - this.seite * (w.halb + spalt + (p.auto ? p.halb : 0)), rd[0], rd[1]); w.engT = 0; if (abs(o - p.seit) > luft + .9) { this.seite *= -1; if (this.g) this._arm(true, null); } } /* auf dieser Seite ist kein Platz: hinten herum auf die andere */
    const ds = p.s + w.zf - .8 - w.ls, seitlich = abs(w.lq - p.seit) - luft; let soll = this.vp + klemm(ds * 1.1, -7, 8); if (!platz) { soll = this.vp + klemm((p.s - NAH - w.nase - 1.5 - w.ls) * .9, -7, 5); if (p.s - w.ls > 6) ziel = p.seit; }
    if (seitlich < .55 && ds > -1) { const d = p.s - w.ls - w.nase; soll = min(soll, d > 0 ? sqrt(max(0, this.vp - 1) ** 2 + 2 * BREMS * max(0, d - NAH)) : max(0, this.vp - 3)); if (d < 4 && d > -w.lang) ziel = p.seit + this.seite * (luft + 1.6); } // noch nicht frei neben ihm: dahinter bleiben
    soll = klemm(soll, 0, min(w.A.vmax * (1 - this.trage), 27)); this.quer(w, this.hindernis(w, soll, dt), ziel, dt); if (w.dicht) w.u = min(w.u, max(0, this.vp - 3));
    const sp = this.stand; sp.spalt = max(0, abs(w.lq - p.seit) - w.halb - (p.auto ? p.halb : 0)); sp.daneben = abs(ds) < 2.4;
  }
  /** kommt auf Bolles Spur neben dem Spieler gerade niemand entgegen? */
  spurFrei(p) { const pv = this.ctx.player.vehicle, soll = p.seit + this.seite * 2.9; for (const v of this.ctx.vehicles.list) { if (v === pv || !v.pos || !v.dims || this._eigen(v) || hypot(v.pos.x - this.pos.x, v.pos.z - this.pos.z) > 80) continue; const q = this.linie.suche(v.pos.x, v.pos.z, p.s, 85); if (q.d < 9 && q.s > p.s - 9 && abs(q.seit - soll) < 1 + v.dims.w / 2) return false; } return true; }
  _hinter(w) { if (w.art === 'neben' || w.art === 'vor') { w.art = 'hinter'; w.vorfahrt = null; } }
  /** lässt sich zurückfallen und reiht sich wieder ein */
  hinter(w, dt) {
    const p = this.spieler(), d = p.s - w.ls - w.nase, luft = w.halb + p.halb; if (p.d > 9 || d > NAH + 3.5) { if (this._anschluss(w)) return; } let ziel = w.lq; const rd = this.rand(w, w.ls), q = w.lq - p.seit; if (rd[1] - rd[0] < 1.5) for (const k of [0, 1]) { let m = 0; for (const x of [1.3, 2.4, 3.5]) { if ([-2, 2, 6, 11].some((l) => { const a = this.linie.an(w.ls + l, k ? x : -x); return this.ctx.world.collideCircle(a.x, a.z, 1.05, this.hoehe(a.x, a.z) + .1, 1.5, .45).hit; })) break; m = x; } rd[k] = k ? m : -m; } /* Fußgängerzone und Markt: Platz ist, wo nichts steht */ if (d < 2) ziel = p.seit + (abs(q) > .8 ? sign(q) : rd[1] - p.seit > p.seit - rd[0] ? 1 : -1) * max(abs(q), luft + 1.2); else if (d > 5) ziel = p.seit; ziel = klemm(ziel, rd[0] - .4, rd[1] + .4);
    let soll = klemm(this.vp - (d < 6 ? 5.5 : 3), 0, 24); const voraus = w.ls + w.nase - w.lang - p.s - 1; w.vorT = voraus > -2 ? (w.vorT ?? 0) + dt : 0; if (voraus > -2 && abs(q) - luft < .9 && w.vorT < 7) soll = max(soll, this.vp + klemm((10 - voraus) * .8, -5.5, 6)); // fährt er noch vor ihm her: erst zur Seite, dann vorbeilassen, nie ausbremsen
    this.quer(w, this.hindernis(w, this.schutz2(w, p, soll), dt), ziel, dt);
  }
  schutz2(w, p, soll) { const d = p.s - w.ls - w.nase, frei = abs(w.lq - p.seit) - w.halb - p.halb; if (d > 0 && frei < .5) soll = min(soll, sqrt(max(0, this.vp - .5) ** 2 + 2 * BREMS * max(0, d - NAH + 1))); return soll; }
  /** überholt links und hält vor der Sperre */
  vor(w, dt) {
    const p = this.spieler(), Z = w.vorfahrt, d = w.ls - p.s, luft = w.halb + p.halb, rd = this.rand(w, w.ls); if (!Z) return this._hinter(w); if (d < 7 && (p.s > Z.s - 70 || p.d > 8 || !this.gerade(p.s) && d < 3)) return this._hinter(w); // zu spät: hinten bleiben
    let ziel = d > 14 ? glatt((w.ls - Z.s + 26) / 24) * Z.seit : klemm(p.seit - max(luft + 1.5, 2.9), rd[0] - .3, rd[1]), soll = min(24, d > 16 ? max(this.vp + 3, 13) : this.vp + 9); if (d < 6 && abs(w.lq - p.seit) - luft < .5) { if (d < -w.nase) soll = min(soll, this.schutz2(w, p, soll)); else ziel = p.seit - luft - 2; }
    const a = this.linie.an(w.ls).h, k = max(abs(wk(this.linie.an(w.ls + 8).h - a)) / 8, abs(wk(this.linie.an(w.ls + 18).h - this.linie.an(w.ls + 10).h)) / 8); if (k > .01) soll = min(soll, max(5, sqrt(8 / k))); soll = min(soll, sqrt(2 * 6 * max(0, Z.s - w.ls))); this.quer(w, this.hindernis(w, soll, dt), ziel, dt, 1.5); if (Z.s - w.ls < .4 && w.u < .4) { w.u = 0; w.art = 'steht'; w.kontrolle = true; }
  }

  // ================================================================ je Bild
  tick(dt) {
    if (this.tot || !(dt > 0)) return; dt = min(dt, .1); try {
      const sprung = this._spur(), v = this.ctx.player.vehicle, u = v?.vel ?? this.ctx.player.vel; this.vx = u?.x ?? 0; this.vz = u?.z ?? 0; this.vp = sprung ? hypot(this.vx, this.vz) : misch(this.vp, hypot(this.vx, this.vz), min(1, dt * 7)); if (sprung) this._gesprungen(); this.vm = misch(this.vm ?? 12, this.vp, min(1, dt / 12));
      if (this.sturz > 0) { this.sturz -= dt; this.sturzNach = 5; } else if (this.sturzNach > 0) this.sturzNach -= dt; if (v?.liegt) this.sturz = max(this.sturz ?? 0, 1);
      for (const w of [...this.W.values()]) { if (w.v.removed || w.v.disposed) { this.W.delete(w.wer); this._ton(w, 0); continue; } try { this.fahre(w, dt); } catch (e) { if (!this._err) console.error('[fahndung]', w.wer, w.art, e); this._err = true; w.art = 'wartet'; w.wt = 0; } }
      this._laufen(dt); this._suchen(dt); this._sehen(dt); this._pulsen(dt); this._greifen(dt); this._fliegen(dt); this._raeumen(dt);
    } catch (e) { if (!this._err2) console.error('[fahndung] tick', e); this._err2 = true; }
  }
  /** Spieler wurde versetzt: wer folgte, setzt außer Sicht neu ein */
  _gesprungen() { this.sm = null; for (const w of this.W.values()) { if (w.art === 'lauert' || w.art === 'schiesst') { const f = w.schuss?.ok; w.schuss = null; w.art = 'wartet'; w.wt = 0; f?.(false); } if (['folgt', 'neben', 'hinter', 'vor', 'wartet'].includes(w.art) && !(w.art === 'wartet' && this.fahrt.s < 60)) { if (this.art === 'abhaengen' && this.fahrt.s > this.von) { if (w.wer === 'bolle') w.art = 'steht'; } else this.einsetzen(w); } } }
  fahre(w, dt) {
    const p = this.pos; if (w.stoss > 0) { // angefahren: kurz den Kräften überlassen, dann wieder führen
      w.stoss -= dt; Object.assign(w.v.controls, { throttle: 0, brake: 1, handbrake: 1, steer: 0 }); if (w.stoss > 0 && !w.v.kinematic) return; const { x, z } = w.v.pos, h = w.v.heading; w.v.kinematic = true; w.v.controls.handbrake = 0; const alt = w.art; w.leeren(); w.setze(x, z, h); if (['folgt', 'neben', 'hinter', 'vor', 'schiesst'].includes(alt)) { const f = w.schuss?.ok; w.schuss = null; w.art = 'wartet'; w.wt = 0; f?.(true); } }
    if (!w.v.kinematic) w.v.kinematic = true;
    switch (w.art) {
      case 'folgt': this.folgen(w, dt); break;
      case 'neben': this.neben(w, dt); break; case 'hinter': this.hinter(w, dt); break; case 'vor': this.vor(w, dt); break;
      case 'wartet': { this.gib(w, 0, dt); w.wt = (w.wt ?? 0) + dt; const d = hypot(p.x - w.fx, p.z - w.fz); if (w.X.length > 1) this.rolle(w, dt); if (this.laeufer || !this._faehrtLos(w)) break; if (d > 9 && this._anschluss(w)) break; if (w.wt > 4 && d > 40 && !this.sichtbar2(w)) this.einsetzen(w); break; }
      case 'kommt': if ((w.wt = (w.wt ?? 0) + dt) > .3) this.einsetzen(w, ...(w.plan ?? [])); if (w.art === 'kommt') return; break;
      case 'fort': { w.fortT += dt; if (!this.sichtbar2(w) && w.fortT > .4 || w.fortT > 14 && hypot(p.x - w.x, p.z - w.z) > 60) return this.wegWagen(w); let soll = this.kurve(w, min(w.A.vmax, 12), w.A.kurve); if (w.X.length < 3) soll = 0; soll = min(soll, sqrt(2 * 4 * max(0, w.len - w.l))); if (this.art === 'aus' && w.fortT > 6) return this.wegWagen(w); this.gib(w, this.hindernis(w, this.schutz(w, soll), dt), dt); if (w.X.length > 1) this.rolle(w, dt); break; }
      case 'lauert': this._lauert(w); if (w.art === 'kommt') return; break; case 'schiesst': this._schiesst(w, dt); break;
      case 'rollt': this._heran(w, dt); break;
      case 'rueck': this._rueckwaerts(w, dt); break;
      default: if (w.u > 0) { this.gib(w, 0, dt); if (w.X.length > 1) { w.qz = w.q; this.rolle(w, dt); } else if (w.ls != null && w.art === 'steht') this.quer(w, 0, w.lq, dt); else w.u = 0; } if (w.art === 'sperrt') this._sperrwache(w); if (w.kontrolle) this._nachKontrolle(w);
    }
    // Staffellauf: wer nah genug hinten dran ist, zieht nach vorn
    if (w.art === 'folgt' && w.wer === 'bolle' && w.u > 3) { if (w.vorfahrt && this.gap(w) < 40) { this._linie(w); w.art = 'vor'; } else if (this.art === 'staffel' && this.vp > 3 && this.gap(w) < 24) { const q = this.spieler(); if ((w.pause = (w.pause ?? 0) - dt) < 0 && (w.pause = .3) && q.d < 7 && this.gerade(q.s) && this.spurFrei(q) && this.linie.suche(w.fx, w.fz, this.fahrt.s, 90).d < 7) { this._linie(w); w.art = 'neben'; this.ruhig = 0; } } }
    this.zeige(w, dt);
  }
  /** geparkte Wagen fahren erst los, wenn der Spieler vorbei ist */
  _faehrtLos(w) { const { K } = this, n = K.n - 1; let b = 1e9, k0 = n; for (let k = max(this.spurA ?? 0, n - 200); k <= n; k++) { const d = hypot(K.x[k % N] - w.fx, K.z[k % N] - w.fz); if (d < b) { b = d; k0 = k; } } return n - k0 >= 11; }
  /** Lage auf das Fahrzeug übertragen, Licht, Sirene, Insasse */
  zeige(w, dt) {
    const v = w.v, k = dt ? min(1, dt * 14) : 1, yf = this.boden(w.fx, w.fz, w.yf), yr = this.boden(w.rx, w.rz, w.yr); w.yf += (yf - w.yf) * k; w.yr += (yr - w.yr) * k; w.nick += (klemm(-w.a * .0045, -.03, .02) * -1 - w.nick) * min(1, dt * 6); if (w.u < .2) w.a = 0;
    v.pos.set(w.x, w.yr + (w.yf - w.yr) * w.zr / w.wb, w.z); v.heading = w.h; v.pitch = atan2(w.yf - w.yr, w.wb) + w.nick; v.roll = klemm((w.lenk ?? 0) * w.u * .004, -.03, .03); v.object3d.position.copy(v.pos); v.object3d.quaternion.setFromEuler(this.E.set(v.pitch, v.heading, v.roll)); const c = v.controls; c.steer = klemm((w.lenk ?? 0) / ((v.P?.steer ?? .58) * .7), -1.5, 1.5); c.brake = 0; c.handbrake = 0; c.throttle = w.art === 'rueck' ? -1 : w.a > .3 ? .5 : 0; v.braking = w.a < -1.2 || w.u < .2 && w.art !== 'parkt'; if (!dt) v.kin?.(0);
    { const p = this.pos, dx = p.x - w.x, dz = p.z - w.z, a = abs(dx * cos(w.h) - dz * sin(w.h)) - w.halb, b = abs(dx * sin(w.h) + dz * cos(w.h)) - w.lang / 2, zu = w.u * (-sin(w.h) * dx - cos(w.h) * dz) / (hypot(dx, dz) || 1); v.solid = !(w.u > .4 && zu > .4 && hypot(max(0, a), max(0, b)) < 1.3); } // rollt er beim Bremsen doch noch auf dich zu, gibt es keinen Stoß: Verfolger rammen nie
    const faehrt = ['folgt', 'neben', 'hinter', 'vor', 'rollt', 'rueck', 'fort', 'wartet', 'schiesst', 'lauert'].includes(w.art), B = w.wer === 'bolle'; if (this.art === 'abhaengen' && B && (faehrt || w.art === 'steht')) v.blueOn = this.stufe >= 3 && !this.gibtAuf || w.art === 'rollt' || w.art === 'schiesst' || w.art === 'lauert'; else v.blueOn = w.licht && w.art !== 'fort' || w.art === 'sperrt';
    v.blink = w.wer === 'kranz' && w.art !== 'parkt' ? w.art === 'sperrt' || w.art === 'rueck' ? 2 : w.blinkt ?? ((w.lenk ?? 0) < -.05 ? -1 : 1) : w.art === 'fort' ? w.blinkt ?? 0 : 0;
    const f = this.s.figuren?.get(w.wer), drin = f?.sitz?.v === v; if (f && faehrt && !drin && !this.laeufer && w.art !== 'wartet') { f.mitfahren(v, { x: v.seat?.x ?? -.38, y: (v.seat?.y ?? .48) - .3, z: v.seat?.z ?? 0 }); f.person?.play?.('drive', { seat: .3 }); f.setVisible(true); v.person = f.person ?? true; } else if (!f || !drin || f.aus) v.person = null; v.showDriver = drin || faehrt && w.art !== 'wartet' && w.art !== 'kommt' && !(B && this.laeufer) || !f && w.art !== 'parkt';
    const m = this.fahrt.s, stumm = !v.blueOn || !w.A.sirene || (w.art === 'steht' || w.art === 'lauert') && w.u < .3 || w.art === 'rollt' || w.art === 'rueck' || this.art === 'aus' || m > STILLE[0] && m < STILLE[1] || leise(w.x, w.z); this._ton(w, stumm ? 0 : w.A.sirene * (this.art === 'staffel' ? .55 : 1));
  }
  _ton(w, laut) { let t = this.ton.get(w.wer); if (!laut) { if (t) { t.stop?.(); this.ton.delete(w.wer); } return; } if (!t) { t = this.ctx.audio.play('siren', { pos: w.v.pos, vol: laut, loop: true, rate: w.wer === 'rettung' ? .88 : 1 }) ?? {}; this.ton.set(w.wer, t); t._v = laut; } t.setPos?.(w.v.pos); if (abs((t._v ?? laut) - laut) > .02) { t._v = laut; t.setVolume?.(laut); } }

  // ================================================================ Sicht
  /** im Bild der Kamera und nicht verdeckt? */
  sichtbar(x, y, z) { const c = this.ctx.camera, p = c.position, dx = x - p.x, dy = y - p.y, dz = z - p.z, d = hypot(dx, dy, dz); if (d > 190) return false; if (d < 4) return true; c.getWorldDirection(this.D); if ((this.D.x * dx + this.D.y * dy + this.D.z * dz) / d < .52) return false; this.D.set(dx / d, dy / d, dz / d); const r = this.ctx.world.raycast(p, this.D, d - 2.5, { noTerrain: true }); return !r || r.kind === 'vehicle' || r.collider?.type === 'circle'; }
  /** dasselbe für einen Wagen, viermal je Sekunde gemerkt */
  sichtbar2(w) { const t = this.ctx.time.now; if (w.svT == null || t - w.svT > .25 || t < w.svT) { w.svT = t; w.sv = this.sichtbar(w.x, w.v.pos.y + 1, w.z); } return w.sv; }
  /** freier Blick von (x, y, z) zum Spieler; dünne Masten und Stämme zählen nicht */
  blick(x, y, z) {
    const p = this.pos, dx = p.x - x, dz = p.z - z, d = hypot(dx, dz); if (d > 120) return false; if (d < 5) return true; for (const q of [.9, -.9]) { const X = dx - dz / d * q, Z = dz + dx / d * q, Y = p.y + 1 - y, l = hypot(X, Y, Z), r = this.ctx.world.raycast(this.V.set(x, y, z), this.D.set(X / l, Y / l, Z / l), l - .8, { noTerrain: true }); if (!r || r.kind === 'vehicle' || r.kind === 'person' || r.collider?.type === 'circle' && r.collider.r < .75) return true; } return false;
  }
  _sicht(an) { if (an === this.sieht) return; this.sieht = an; this.ctx.bus.emit('mission:sicht', { sieht: an }); }
  _sehen(dt) {
    const p = this.pos; let d = 999; for (const w of this.W.values()) if (['folgt', 'neben', 'hinter', 'vor', 'rollt', 'wartet', 'schiesst'].includes(w.art) || w.art === 'steht' && this.art !== 'aus') d = min(d, max(0, hypot(p.x - w.fx, p.z - w.fz) - w.nase)); if (this.laeufer) d = min(d, hypot(p.x - this.laeufer.x, p.z - this.laeufer.z)); this.abstand = d; if (this.art === 'aus') return;
    if ((this.sichtT -= dt) <= 0) { this.sichtT = .25; let s = false; if (!this.such) { for (const w of this.W.values()) if (w.art !== 'parkt' && w.art !== 'lauert' && w.art !== 'fort' && w.art !== 'neu' && w.art !== 'kommt' && w.art !== 'rueck' && this.blick(w.x, w.v.pos.y + 1.4, w.z)) { s = true; break; } if (!s && this.laeufer) s = this.blick(this.laeufer.x, this.laeufer.y + 1.6, this.laeufer.z); } this._sicht(s); }
    this.blind = this.sieht ? 0 : this.blind + dt;
  }

  // ================================================================ Puls
  _stufe() { let n = this.stufe; while (n < 5 && this.puls >= STUFEN[n]) n++; while (n > 0 && this.puls < STUFEN[n - 1] - (n > 1 ? 2 : 0)) n--; if (n !== this.stufe) { const vorher = this.stufe; this.stufe = n; this.ctx.bus.emit('mission:stufe', { stufe: n, vorher, puls: round(this.puls) }); } }
  _pulsen(dt) {
    const A = this.art; if (A === 'aus' || this.still) return; if (this.such) { this._stufe(); return; }
    if (A === 'abhaengen') {
      const zu = this.fahrt.s > this.von && this.fahrt.s < this.bis, d = this.abstand; let r = 0; this.jagdT += dt * (this.vm < 9 ? 1.4 : 1); this.muede = klemm((this.jagdT - 50) / 70, 0, 1); /* nach einer Minute geht Bolle langsam die Puste aus, nach zwei gibt er auf, auch wenn er dich noch sieht: Geduld reicht */ const b = this.W.get('bolle'), fest = b?.art === 'folgt' && b.zu && b.u < 1.5 && d > 13; if (this.gibtAuf) r = this.sieht && d < 40 ? 0 : -4; else if (zu || fest) r = -6; /* da kommt er mit dem Wagen nicht durch */ else if (this.sieht) r = d < 40 ? 3 : d < 90 ? 1.5 : 0; else if (this.blind > 2) r = -4; if (this.muede >= 1) r = min(r, -3); this.puls += r * dt; this._stuecke(dt, false);
      this.gmin += klemm(this.min - this.gmin, -12 * dt, 12 * dt); this.gmax += klemm(this.max - this.gmax, -12 * dt, 12 * dt); this.puls = klemm(this.puls, this.gmin, this.gmax);
      if (!this.gibtAuf && this.puls < 80 && this.min < 80 && (this.blind > 3 || fest || this.muede >= 1)) { this.gibtAuf = true; this.pauseT = 0; } else if (this.gibtAuf && (this.pauseT = (this.pauseT ?? 0) + dt) > 10 && this.sieht && d < 30 && !fest) { this.wieder = (this.wieder ?? 0) + dt; if (this.wieder > 1.2) { this.gibtAuf = false; this.wieder = 0; this.jagdT = min(this.jagdT, 40); this.puls = max(this.puls, 100); } } else this.wieder = 0; // wer ihm vor die Nase fährt, weckt ihn wieder
    } else if (A === 'anlocken') { if (this.puls < this.ziel) { this.auf += dt; const vor = this.puls; if (this.auf > this.sek) this.puls += 3 * dt; this._stuecke(dt, true); this.puls = max(vor, this.puls); } else if ((this.da += dt) > 1.6 && !this.W.has('bolle')) this.folge('bolle', { s: this.fahrt.s - 60 }); } // meldet sich niemand, kommt er von selbst
    else { const soll = A === 'staffel' ? 178 : 172; if (this.puls < soll) this.puls += (A === 'staffel' ? .8 : .5) * dt; }
    this.puls = klemm(this.puls, RUHE, HOCH); this._stufe();
  }
  /** Gutschrift. Dasselbe Kunststück zweimal hintereinander zählt halb */
  stueck(art) {
    const S = this.stil, t = this.ctx.time.now, A = this.art; if (A !== 'anlocken' && A !== 'abhaengen' || this.such || this.ctx.player.locked || (S.cd[art] ?? -9) > t) return; S.cd[art] = t + (art === 'knapp' ? 1.6 : 1); if (A === 'abhaengen') { if (art === 'sprung' || art === 'hinterrad' || art === 'drift') { this.puls += 4; this.ctx.bus.emit('mission:stueck', { art, punkte: 4 }); } return; }
    if (this.puls >= this.ziel) return; const n = EINMAL[art] * (S.letzt === art && art !== 'hupe' ? .5 : 1); S.letzt = art; this.puls += n; this.ctx.bus.emit('mission:stueck', { art, punkte: round(n) });
  }
  _hupe() { const S = this.stil, t = this.ctx.time.now; if (this.such) return; if (S.hupT > t) return; S.hupen = (S.hupen ?? 0) + 1; if (S.hupen >= 3) { S.hupen = 0; S.hupT = t + 20; } this.stueck('hupe'); }
  _rempler() { const t = this.ctx.time.now; if (this.art !== 'abhaengen' || (this.remT ?? -9) > t) return; this.remT = t + 1.5; this.puls += 6; }
  /** laufende Kunststücke: Hinterrad, Drift, Tempo, Wiese, rote Ampel */
  _stuecke(dt, lockt) {
    const S = this.stil, v = this.ctx.player.vehicle; if (!v || this.ctx.player.locked || v.liegt) { S.lauf = null; return; } const sp = this.vp, h = v.heading, quer = abs(this.vx * cos(h) - this.vz * sin(h)), luft = (v.luft ?? 0) > .1 || v.s?.m === 2, jetzt = {}; jetzt.hinterrad = !!(v.hebT && (v.radM ?? 0) > .8) || v.type !== 'schwalbe' && v.s?.m === 1; jetzt.drift = !luft && sp > 4 && quer / max(sp, 1) > .24; jetzt.tempo = sp > 19.44;
    if ((S.wT = (S.wT ?? 0) - dt) <= 0) { S.wT = .3; const w = this.ctx.world, q = w.roads.nearest(v.pos.x, v.pos.z, 16, (e) => e.c <= 6); S.wiese = sp > 6 && !luft && (!q || q.dist > q.edge.w / 2 + .7) && (GRUEN.has(w.surface(v.pos.x, v.pos.z)) || !!q && q.dist < q.edge.w / 2 + 3.5); this._ampel(v, sp); } jetzt.wiese = S.wiese && sp > 6;
    const L = S.lauf ??= { hinterrad: null, drift: null, tempo: null, wiese: null }; for (const a in L) {
      if (jetzt[a]) { const o = L[a] ??= { n: 0, t: 0, k: S.letzt === a ? .5 : 1, aus: 0 }; o.aus = 0; o.t += dt; if (lockt) { const n = SATZ[a] * o.k * dt; this.puls += n; o.n += n; if (o.n >= SATZ[a] * o.k && o.t > .9) { this.ctx.bus.emit('mission:stueck', { art: a, punkte: max(1, round(o.n)) }); o.n = 0; o.t = 0; S.letzt = a; } } }
      else if (L[a] && (L[a].aus += dt) > .25) { const o = L[a]; if (lockt) { if (o.n >= 1) { this.ctx.bus.emit('mission:stueck', { art: a, punkte: round(o.n) }); S.letzt = a; } } else if (o.t > .5 && (a === 'hinterrad' || a === 'drift')) this.stueck(a); L[a] = null; } }
  }
  _ampel(v, sp) { const S = this.stil, R = this.ctx.roads, q = R?.signal && sp > 5 && this.ctx.world.roads.nearest(v.pos.x, v.pos.z, 12, (e) => e.c <= 6); if (!q) return; const vor = abs(wk(q.heading - v.heading)) < 1.2, n = vor ? q.edge.b : q.edge.a, r = vor ? q.edge.len - q.s : q.s; if (r < 7 && S.knoten !== n) { S.knoten = n; if (R.signal(n, q.edge.i) === 'red') this.stueck('rot'); } else if (r > 25) S.knoten = null; }

  // ================================================================ Bolle zu Fuß
  _bank() { const w = this.hol('bolle'); if (!w) return; const W = this.ctx.world; let b = BANK[0]; for (const q of BANK) { const h = -1.6, y = this.hoehe(q[0], q[1]); if ([-1.5, 0, 1.5].every((m) => !W.collideCircle(q[0] - sin(h) * m, q[1] - cos(h) * m, 1.05, y + .1, 1.5, .4).hit) && this.linie.suche(q[0], q[1], 65, 40).d > 2.3) { b = q; break; } } w.leeren(); w.setze(b[0], b[1], -1.6); w.art = 'wartet'; w.wt = 0; w.abst = ART.bolle.abst; w.licht = true; this.zeige(w, 0); }
  zufuss(an) {
    const f = this.s.figuren?.get('bolle') ?? (an ? this.s.npc?.('bolle', { x: -318, z: -12, genau: true }) : null); if (an) { if (!f) return; if (f.sitz) f.mitfahren(null); f.weg = null; f.setVisible(true); const w = this.W.get('bolle'); if (w) w.v.person = null; this.laeufer = { f, x: f.pos.x, z: f.pos.z, y: f.pos.y, v: 0, h: f.heading ?? 0, st: -1 }; return; }
    if (!this.laeufer) return; this.laeufer = null; if (f) { f.setSpeed(0); f.setVisible(false); } const w = this.W.get('bolle'); if (w) { this.ctx.audio.play('door', { pos: w.v.pos, vol: .5 }); }
  }
  /** rennt dem Spieler entgegen, dann neben ihm her, bis er am Wagen ist */
  _laufen(dt) {
    const L = this.laeufer; if (!L) return; const f = L.f, p = this.pos; if (f.person?.gone || this.s.figuren && !this.s.figuren.has('bolle')) { this.laeufer = null; return; } const w = this.W.get('bolle'); if (this.fahrt.s > 66 && w && hypot(p.x - L.x, p.z - L.z) > 7) return this.zufuss(false);
    const q = this.linie.suche(p.x, p.z, this.fahrt.s, 60), seit = this.linie.suche(L.x, L.z, q.s, 90).seit < 0 ? -2.7 : 2.7, a = this.linie.an(min(q.s + 3 + this.vp * .35, w ? 58 : 1e9), q.seit + seit), dx = a.x - L.x, dz = a.z - L.z, d = hypot(dx, dz), frei = hypot(p.x - L.x, p.z - L.z), v = klemm(d * 1.8, 0, 6.6) * (d < .5 ? 0 : 1); L.v += klemm(v - L.v, -14 * dt, 9 * dt);
    if (d > .05) { L.x += dx / d * min(d, L.v * dt); L.z += dz / d * min(d, L.v * dt); } if (frei < 1.5) { L.x += (L.x - p.x) / (frei || 1) * dt * 4; L.z += (L.z - p.z) / (frei || 1) * dt * 4; } const c = this.ctx.world.collideCircle(L.x, L.z, .32, L.y, 1.7, .5); L.x = c.x; L.z = c.z; L.y += (this.boden(L.x, L.z, L.y + .2) - L.y) * min(1, dt * 12); f.pos.set(L.x, L.y, L.z); f.ziel = L.v > .6 && d > .6 ? atan2(-dx, -dz) : atan2(-(p.x - L.x), -(p.z - L.z)); const st = L.v < .4 ? 0 : round(L.v); if (st !== L.st) { L.st = st; f.setSpeed(st ? L.v : 0); }
  }

  // ================================================================ Versteck
  versteckt({ x, z, r = 8, sek = 6, gilt }) { if (this.art === 'aus') this.starte('abhaengen', { puls: this.puls, min: RUHE, max: 159 }); this.entdeckt = 0; return this.s.pending((ok) => { const S = this.such = { x, z, r, sek, gilt, t: 0, ruhe: 0, sperre: 0, mal: 0, p0: null, blick: 0, knapp: 0, ok }; this._sicht(false); return () => { if (this.such === S) this.such = null; this.setze(71); this.gibtAuf = this.still = true; const w = this.W.get('bolle'); if (w && (w.art === 'rollt' || w.art === 'schaut')) this._zurueck(w); }; }, (ok) => ok(this.s.auto ? { entdeckt: 0 } : { entdeckt: 1, geblaettert: true })); }
  _suchen(dt) {
    const S = this.such; if (!S) return; const p = this.pos, v = this.ctx.player.vehicle, d = hypot(p.x - S.x, p.z - S.z), c = v?.controls ?? {}, I = this.ctx.input, sp = v ? abs(v.speed ?? 0) : hypot(this.vx, this.vz), da = !S.gilt || S.gilt(); S.sperre -= dt; let w = this.W.get('bolle');
    if (!S.da) { if (d < S.r + 14) S.nah = (S.nah ?? 0) + dt; if (S.nah > 0 && (!this.sichtbar(SUCHT[0], this.hoehe(...SUCHT) + 1, SUCHT[1]) || S.nah > 4)) { S.da = true; w = this._suchwagen(S); } } if (S.p0 == null) S.p0 = this.puls;
    if (da && I.pressed?.('lights') && d < S.r + 10) this.ctx.bus.emit('mission:licht', {}); /* Käthe hat „Licht aus“ gesagt: Der Schalter verrät niemanden */
    if (da && d > S.r && d < S.r + 14 && sp < .6) { S.knapp += dt; if (S.knapp > 2.6 && !S.gesagt) { S.gesagt = true; this.ctx.bus.emit('mission:daneben', { d }); } if (S.knapp > 9) S.r = d + 1; } else if (sp > 2) { S.gesagt = false; S.knapp = 0; } // wer knapp danebensteht, erfährt es, und wer dort bleibt, darf bleiben
    if (d > S.r || !da) { S.ruhe = 0; if (d > S.r + 30) S.t = 0; } else if (sp < .6) S.ruhe += dt; const laut = c.horn || (S.ruhe > .9 || S.t > .3) && (sp > 1.3 || v && (abs(c.throttle ?? 0) > .3 && c.brake !== 1));
    if (d <= S.r && laut && S.t > .3 && S.sperre <= 0 && S.mal < 2 && !this.ctx.player.locked) { S.mal++; this.entdeckt = S.mal; S.t = 0; S.ruhe = 0; S.blick = 0; S.sperre = 1.8; if (w && (w.art === 'rollt' || w.art === 'schaut')) { w.stopp = min(w.len - .5, (w.stopp ?? w.l) + 5); w.art = 'rollt'; } this.ctx.audio.play('gasp', { vol: .3 }); this.ctx.bus.emit('mission:verraten', { mal: S.mal }); }
    if (da && d <= S.r + 2 && (S.ruhe > .25 || S.mal >= 2)) S.t += dt; this.puls = max(RUHE, misch(max(71, S.p0), 71, klemm(S.t / (S.sek * .5), 0, 1))); if (S.mal && S.t < 1) this.puls = min(110, this.puls + 12 * (1 - S.t)); if (w?.art === 'schaut') S.blick += dt; if (S.t >= S.sek && (S.blick > 1.6 || !w || S.t > S.sek + 4)) S.ok({ entdeckt: S.mal });
  }
  /** Bolle rollt die Mauerstraße heran */
  _suchwagen() {
    const w = this.hol('bolle'); if (!w) return null; const L = this.linie, a = L.suche(...SUCHT, 735, 40), b = L.suche(...SCHAUT, 805, 40), A = L.an(a.s); w.leeren(); w.setze(A.x + sin(A.h) * w.zf, A.z + cos(A.h) * w.zf, A.h); for (let m = a.s; m <= b.s + 12; m += 1) { let x = 0, z = 0; for (const k of [-3, -1.5, 0, 1.5, 3]) { const q = L.an(m + k); x += q.x / 5; z += q.z / 5; } const c = this.ctx.world.collideCircle(x, z, 1, this.hoehe(x, z) + .1, 1.5, .4), k = c.hit && hypot(c.x - x, c.z - z) < 1.3; w.dazu(k ? c.x : x, k ? c.z : z); } w.stopp = b.s - a.s; w.art = 'rollt'; w.u = 8; w.licht = true; this.zeige(w, 0); return w;
  }
  _heran(w, dt) { const soll = min(this.kurve(w, 13.5, 6), sqrt(2 * 4.6 * max(0, w.stopp - w.l))); this.gib(w, this.schutz(w, soll), dt); this.rolle(w, dt); this._merke(w); if (w.stopp - w.l < .3 || w.u < .1 && w.l > 4) { w.u = 0; w.art = 'schaut'; } }
  /** Fahrspur für den Rückweg merken, alle 40 cm */
  _merke(w) { if (w.l - w.spurL > .4) { w.spurL = w.l; w.spur.push(w.fx, w.fz, w.rx, w.rz); } }
  _zurueck(w) { w.art = 'rueck'; w.u = 0; w.rw = null; w.danach = 'fort'; w.rl = 0; }
  /** rückwärts: entweder die gemerkte Spur zurück oder gerade nach hinten (Sperre) */
  _rueckwaerts(w, dt) {
    if (w.rw) { const R = w.rw, p = this.pos, hx = w.rx + sin(w.h) * 1.4, hz = w.rz + cos(w.h) * 1.4, frei = hypot(p.x - hx, p.z - hz) > 2.4 || (R.t = (R.t ?? 0) + dt) > 3, soll = frei ? min(6, sqrt(2 * 8 * max(0, R.m - R.l))) : 0; w.a = soll > w.u ? 1 : -1; w.u = max(0, w.u + klemm(soll - w.u, -12 * dt, 10 * dt)); const d = min(R.m - R.l, w.u * dt), x = sin(w.h) * d, z = cos(w.h) * d; R.l += d; w.fx += x; w.fz += z; w.rx += x; w.rz += z; w.lenk = 0; if (R.m - R.l < .06 || soll > 0 && R.l > R.m - .3 && w.u < .2) { w.u = 0; w.art = w.danach === 'fort' ? 'steht' : 'parkt'; w.rw = null; w.licht = true; R.ok?.(); } return; }
    const S = w.spur; w.u = min(4.6, w.u + 2.5 * dt); w.a = 1; w.rl += w.u * dt; while (w.rl > .4 && S.length >= 4) { w.rl -= .4; w.rz2 = S.pop(); w.rx2 = S.pop(); w.fz2 = S.pop(); w.fx2 = S.pop(); } if (w.fx2 != null) { const k = min(1, dt * 12); w.fx += (w.fx2 - w.fx) * k; w.fz += (w.fz2 - w.fz) * k; w.rx += (w.rx2 - w.rx) * k; w.rz += (w.rz2 - w.rz) * k; w.h = atan2(w.rx - w.fx, w.rz - w.fz); } w.lenk = 0; w.fortT = (w.fortT ?? 0) + dt; if (!this.sichtbar2(w) && w.fortT > .5 || this.art === 'anlocken') return this.wegWagen(w); if (S.length < 4) { w.u = 0; w.art = 'fort'; w.fortT = 0; w.leeren(); }
  }

  // ================================================================ Straßensperre
  sperre({ x, z, h = 0, bolle = true }) {
    const w = this.hol('kranz'); if (!w) return; w.leeren(); w.setze(x, z, h); w.art = 'sperrt'; w.licht = true; w.stoss = 0; this.tor = { x, z, h, auf: false }; this.zeige(w, 0); if (!bolle) return; const b = this.W.get('bolle'), q = this.linie.suche(x, z, this.fahrt.s + 150, 230), p = this.spieler(); if (!b || !['folgt', 'neben', 'hinter'].includes(b.art) || !q || q.d > 9 || q.s - p.s < 60) return; const hinten = sign(sin(h) * cos(this.linie.an(q.s).h) - cos(h) * sin(this.linie.an(q.s).h)) || 1; // auf der Seite halten, nach der Kranz zurücksetzt: vorn bleibt frei
    b.vorfahrt = { s: q.s - 7.6, seit: q.seit + hinten * 2.4 }; if (b.art === 'neben' || b.art === 'hinter') b.art = 'vor';
  }
  _sperrwache(w) { const p = this.pos, T = this.tor; if (T && !T.auf && hypot(p.x - T.x, p.z - T.z) < klemm(this.vp * 1.75, 11, 25)) this._auf(w); }
  _auf(w, ok) { const T = this.tor; if (T) { if (T.auf) { if (w.rw && ok) w.rw.ok = ok; else ok?.(); return; } T.auf = true; } let m = 3; const W = this.ctx.world; for (; m < 4.6; m += .4) { const x = w.rx + sin(w.h) * (m + 1.9), z = w.rz + cos(w.h) * (m + 1.9); if (W.collideCircle(x, z, .9, w.yr + .1, 1.5, .45).hit) break; } w.art = 'rueck'; w.danach = 'parkt'; w.u = 0; w.rw = { l: 0, m: max(3, m - .4), ok }; }
  oeffne() { const w = this.W.get('kranz'); if (!w || !this.tor) return Promise.resolve(); return this.s.pending((ok) => { this._auf(w, ok); }, (ok) => ok()); }
  /** nach der Kontrolle fahren beide wieder hinterher */
  _nachKontrolle(w) { const p = this.pos, T = this.tor, a = T && this.linie.suche(T.x, T.z, this.fahrt.s, 200).s; if (this.art !== 'kolonne' && this.art !== 'staffel' || !T || !(this.fahrt.s > a + 12) || hypot(p.x - w.x, p.z - w.z) < 14) return; w.kontrolle = false; w.art = 'wartet'; w.wt = 0; const k = this.W.get('kranz'); if (k?.art === 'parkt') { k.art = 'wartet'; k.wt = 0; k.abst = 26; } }

  // ================================================================ Staffellauf: der Griff
  get griffStand() { if (!this.g) return null; const S = this.stand; return S; }
  griff({ ding = null, zurueck = null, bis = 1e9 } = {}) { if (this.art !== 'staffel') this.starte('staffel', { seite: this.seite }); return this.s.pending((ok) => { const g = this.g = { ding, zurueck, bis, t: 0, da: 0, phase: 'reicht', ok }; Object.assign(this.stand, { anteil: 0, spalt: 9, gut: false, daneben: false, wirft: false }); this._arm(true, ding); return () => { if (this.g === g) this.g = null; for (const f of this.fluege) if (f.g === g) f.o.removeFromParent(); this.fluege = this.fluege.filter((f) => f.g !== g); ding?.removeFromParent(); zurueck?.removeFromParent(); this._arm(false); }; }, (ok) => ok(this.s.auto ? 'gepackt' : 'geblaettert')); }
  _greifen(dt) {
    const g = this.g, w = this.W.get('bolle'), S = this.stand; if (this.arm) { this.armK = klemm((this.armK ?? 0) + (this.armAn ? dt * 3 : -dt * 3), 0, 1); const t = this.ctx.time.now; this.arm.visible = this.armK > .02; this.arm.scale.set(1, 1, max(.02, glatt(this.armK))); this.arm.rotation.x = sin(t * 5) * .05 * this.armK; if (!this.arm.visible && !g) this.arm.removeFromParent(); }
    if (!g || g.phase !== 'reicht') return; g.t += dt; const km = this.vp * 3.6, neben = w?.art === 'neben' && S.daneben; S.gut = !!neben && S.spalt >= 1 && S.spalt <= 2.4 && km >= 28 && km <= 62; S.anteil = klemm(S.anteil + (S.gut ? dt / 2 : -dt * .22), 0, 1); if (!neben) S.spalt = 9; if (S.anteil >= 1) { g.phase = 'gibt'; S.gut = true; this._tausch(g, .32, .15, 'gepackt'); } else if (this.fahrt.s >= g.bis) this._wurf(g);
  }
  _wurf(g) { if (g.phase !== 'reicht') return; g.phase = 'wirft'; this.stand.gut = false; this.stand.wirft = true; this.ctx.audio.play('whoosh', { vol: .6 }); this._tausch(g, .85, 1.5, 'geworfen'); }
  _tausch(g, dauer, hoch, wie) { const w = this.W.get('bolle'), hin = (o, nach, dann) => { if (!o || !w) return dann(); const von = new THREE.Vector3(); if (nach === 'kaethe') { (this.hand ?? w.v.object3d).updateWorldMatrix(true, false); (this.hand ?? w.v.object3d).getWorldPosition(von); } else this._kaethe(von); this.s.wurzel.add(o); o.position.copy(von); this.fluege.push({ o, von, nach, t: 0, dauer, hoch, dann, g }); }; hin(g.ding, 'kaethe', () => { this.ctx.audio.play('pop', { vol: .35 }); hin(g.zurueck, 'bolle', () => g.ok(wie)); }); }
  _kaethe(o) { const f = this.s.figuren?.get('kaethe'); if (f && !f.aus) { f.object3d.getWorldPosition(o); o.y += f.sitz && !f.sitz.soz ? .8 : 1; } else o.set(this.pos.x, this.pos.y + 1.1, this.pos.z); return o; }
  _fliegen(dt) { for (const f of [...this.fluege]) { f.t += dt / f.dauer; const k = min(1, f.t), z = this.V; if (f.nach === 'kaethe') this._kaethe(z); else { const w = this.W.get('bolle'), h = this.hand ?? w?.v.object3d; h ? h.getWorldPosition(z) : this._kaethe(z); } f.o.position.lerpVectors(f.von, z, k); f.o.position.y += sin(k * PI) * f.hoch; f.o.rotation.y += dt * (f.hoch > 1 ? 11 : 2); if (k >= 1) { this.fluege.splice(this.fluege.indexOf(f), 1); f.o.removeFromParent(); f.dann(); } } }
  /** Bolles Arm aus dem Fenster, zeigt vom Wagen weg (Gruppe: -z = nach außen) */
  _arm(an, ding) {
    this.armAn = an; if (!an) return; const w = this.W.get('bolle'); if (!w) return; if (!this.arm) { const a = this.arm = new THREE.Group(), stoff = this.stoff = new THREE.MeshStandardMaterial({ color: JACKE, roughness: .9 }), haut = this.haut = new THREE.MeshStandardMaterial({ color: HAND, roughness: .7 }), teil = (g, m, z) => { const o = new THREE.Mesh(g, m); o.position.z = z; o.castShadow = true; a.add(o); return o; }; a.name = 'bolles-arm'; teil(new THREE.CylinderGeometry(.052, .066, .5, 10).rotateX(PI / 2), stoff, -.24); teil(new THREE.CylinderGeometry(.038, .042, .14, 8).rotateX(PI / 2), haut, -.55); teil(new THREE.SphereGeometry(.062, 10, 8).scale(1, .72, 1.25), haut, -.66); this.hand = new THREE.Group(); this.hand.position.set(0, .05, -.72); a.add(this.hand); }
    const seite = -(this.seite ?? -1); this.arm.position.set(seite * (w.halb - .16), 1.02, -.5); this.arm.rotation.set(0, seite > 0 ? -PI / 2 : PI / 2, 0); if (this.arm.parent !== w.v.object3d) w.v.object3d.add(this.arm); if (ding) { ding.position.set(0, 0, 0); ding.rotation.set(0, 0, 0); this.hand.add(ding); }
  }

  // ================================================================ Verkehr
  dichte(f) { const T = this.ctx.traffic; if (!T?.setDensity) return; this.dichte0 ??= T.density ?? 1; T.setDensity(min(f, this.dichte0)); }
  /** Sternstraße und Schillerstraße frei halten */
  sperreStrasse() { const T = this.ctx.traffic, L = this.linie; if (this.sperren.length || !T?.sperre || !L.teile?.stern) return; for (let m = L.teile.stern.von; m <= (L.teile.schule?.von ?? L.L); m += 45) { const q = L.an(m); this.sperren.push(T.sperre({ x: q.x, z: q.z, r: 34 })); } }
  /** wer trotzdem noch auf den gesperrten Straßen unterwegs ist, verschwindet, solange es keiner sieht */
  _raeumen(dt) {
    if (!this.sperren.length || (this.rT = (this.rT ?? 0) - dt) > 0) return; this.rT = .4; const T = this.ctx.traffic, p = this.pos, L = this.linie, ab = max(L.teile.stern.von - 5, this.fahrt.s - 25), m = max(ab + 180, this.fahrt.s + 180); if (this.fahrt.s < ab - 260) return;
    for (const c of [...T.cars ?? []]) { const o = c.v?.pos; if (!o || c.fest || this._eigen(c.v)) continue; const d = hypot(o.x - p.x, o.z - p.z); if (d < 25 || d > 480) continue; const q = L.suche(o.x, o.z, m, 230); if (q.d < 9 && q.s > ab && (d > 140 || !this.sichtbar(o.x, o.y + 1, o.z))) T.remove(c); }
  }
  weg() {
    if (this.tot) return; this.tot = true; this.art = 'aus'; for (const w of [...this.W.values()]) this.wegWagen(w); for (const t of this.ton.values()) t.stop?.(); this.ton.clear(); for (const f of this.sperren) f?.(); this.sperren.length = 0; if (this.dichte0 != null) this.ctx.traffic?.setDensity?.(this.dichte0); this.dichte0 = null; for (const f of this.fluege) f.o.removeFromParent(); this.fluege.length = 0;
    if (this.arm) { this.arm.traverse((o) => o.geometry?.dispose()); this.stoff.dispose(); this.haut.dispose(); this.arm.removeFromParent(); this.arm = null; } this.laeufer = this.such = this.g = null;
  }
}

/** Fabrik nach docs/MISSION.md, Abschnitt 11 B. Räumt sich mit der Szene selbst auf */
export function fahndung(s, o) { const F = new Fahndung(s, o); s.merke(() => F.weg()); return F; }
