// Aufträge in der freien Stadt: große Fahrten mit Mitfahrer, Uhr, Verfolgern und Zeugnis. Drehbücher liegen in ./missionen/m1.js, m2.js …, Vorgabe: docs/MISSION.md.
//
// ctx.missionen
//   liste                              [{ id, titel, unter, kurz, start: {x, z}, mal, beste: { schnitt, uhr, karten } | null }]
//   aktiv, s, uhr                      Kennung | null, Fortschritt auf der Linie in m, Sekunden seit 9:00:00 | null (ohne Uhr)
//   start(id, { halt })                -> Promise<Zeugnis | null>; halt: Kennung eines Zwischenhalts, dort beginnt es rollend
//   stop()                             bricht ab, räumt alles auf
//   probe(id, { halt, bis, sek = 90, raffer = 4, sprung, filme, art, wagen })  -> { ok, bei, s, protokoll, fehler, zeugnis }   ein Fahrer fährt die ganze Strecke wirklich ab (raffer = Zeitraffer), Filme und Gespräche laufen gekürzt. Das Protokoll nennt jede gesprochene Zeile.
//                                      art: 'sauber' (Vorgabe) | 'tapsig' (schwankt, rast, bremst grundlos, steigt ab); wagen: Fahrzeugtyp, mit dem er ankommt
//                                      filme: true zeigt die Filme in voller Länge; sprung: true springt statt zu fahren (schneller Durchlauf wie story.probe); bis: hält beim Beginn dieses Schritts an und lässt die Mission weiterlaufen
// Ereignisse: mission:start {id}, mission:halt {id, halt, s}, mission:ende {id, geschafft, zeugnis}
//
// DREHBUCH  export default { id, titel, unter, kurz, marke: {x, z}, start: {x, z, heading, hour, weather}, linie, weg: [[s, Name], …], breit: [[von, bis, m], …] (dort parkt niemand so nah an der Linie), weit: [[von, bis, m rechts], …] (hier holt der Probefahrer mit dem Auto aus), rollen, schritte: [Kennungen in Reihenfolge], halte: [{ id, schritt, s, name, uhr, x?, z?, h? }], async run(s, W) { return Zeugnis; } }
//   s ist die Szene aus story-szene.js (npc, step, pending, tick, merke …). Gesprochen wird nur über W.anzeige.sag.
//   W.fahrt    s, seit, d (Abstand zur Linie), v, art 'zweirad'|'auto'|'fuss', von(s, bis) neu setzen, leer(s) Angemeldetes vergessen, gesprungen (gerade übersprungen), bei(s, fn) -> abmelden, bis(s) -> Promise
//   W.uhr      jetzt, frei (ohne Uhr), an(ja), bei(sek, fn) -> abmelden
//   W.wagen    v (das Fahrzeug der Mission), sitz(v) -> { art, zeile } | null, hol(q), auf() Fahrer und Käthe sitzen auf, rolle(q, { tempo, blende })
//   W.unterwegs (setzt das Drehbuch)   hier wird gefahren: Ohne Käthe geht dann nichts vorwärts;  W.alleine  der Spieler ist ohne sie losgezogen
//   W.runde    lebt über alle Anläufe: mal, frei, gehoert, begonnen und gefahren (Fahrabschnitte), geblaettert (etwas übersprungen: Das steht im Zeugnis)
//   W.zaehler  rempler, stuerze: zählt von selbst;  W.stopp {x, z, r} | null: hier soll angehalten werden (Marke und Probefahrer)
//   W.weg      { bis: s | null }: so weit zeigen Minikarte und Wegpunkte (m.weg: [[s, Name], …]) die Strecke, null = der Spieler soll selbst entscheiden
//   W.fertig(z) speichert und zahlt aus, ergänzt geld, post, neu;  W.vonVorn(halt), W.ende() beenden diesen Anlauf
//   W.fahndung, W.kulisse, W.kino, W.anzeige   Griffe aus mission-*.js
import { Szene, Stopp, schlaf, stelleWagen } from './story-szene.js';
import { obj, zahl } from './shop-stand.js';
import { PRAEMIE } from './jobs-lohn.js';
import { spieleCoup } from './coup/coup.js';
import { Gemeinsam } from './coup/gemeinsam.js';
import { t } from '../core/i18n.js';
import { typ } from '../ui/menu.js';
const dateien = import.meta.glob('./missionen/m*.js'), teile = import.meta.glob(['./mission-*.js', '../ui/mission-anzeige.js']);
const GOLD = '#d9a441', { sin, cos, abs, min, max, hypot, atan2, sqrt, PI } = Math, still = () => {}, klemm = (v, a, b) => v < a ? a : v > b ? b : v, dreh = (a) => atan2(sin(a), cos(a)), komma = (n) => String(Math.round(n * 100) / 100).replace('.', ',');
const zeit = (n) => `${9 + Math.floor(n / 3600)}:${String(Math.floor(n / 60) % 60).padStart(2, '0')}:${String(Math.floor(n % 60)).padStart(2, '0')}`;
const esc = (x) => String(x ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// ------------------------------------------------------------------ Fahrt, Uhr
class Fahrt {
  #S; #B = new Set(); #suche = 0;
  constructor(s, linie) { this.#S = s; this.linie = linie; this.s = this.seit = this.d = 0; this.ab = 0; this.ende = linie.L; this.stand = 0; this.fern = 0; s.tick((dt) => this.#tick(dt)); }
  get v() { return this.#S.ctx.player.vehicle ?? null; }
  get art() { const v = this.v; return !v ? 'fuss' : v.kind === 'bike' || v.kind === 'moto' ? 'zweirad' : 'auto'; }
  /** Fortschritt für einen Schritt neu setzen; über bis hinaus zählt er vorerst nicht */
  von(s, bis = this.linie.L) { this.s = this.ab = s; this.ende = bis; this.stand = this.fern = 0; this.gesprungen = false; }
  /** vergisst alles, was bis s noch angemeldet ist: Nach dem Überspringen gehört es zu einem Abschnitt, den niemand gefahren ist */
  leer(s = Infinity) { for (const b of [...this.#B]) if (b.s <= s) this.#B.delete(b); }
  #tick(dt) {
    const p = this.#S.pos, von = max(this.ab - 2, this.s - 60), q = this.linie.suche(p.x, p.z, (von + this.s + 60) / 2, (this.s + 60 - von) / 2), alt = this.s; // nie vor den Beginn des Schritts: am Versteck liegen Hin- und Rückweg aufeinander
    this.seit = q.seit; this.d = q.d;
    if (this.#S.W?.alleine) { this.fern = 0; return; } // ohne Käthe zählt kein Meter
    if (q.d < 35) this.s = max(this.s, min(q.s, this.ende)); // weit neben der Linie: nur ein Wiedereinstieg weiter vorn zählt
    else if ((this.#suche -= dt) <= 0) { this.#suche = .5; const w = this.linie.suche(p.x, p.z, this.s + 450, 450); if (w.d < 14 && w.s > this.s) this.s = min(w.s, this.ende); }
    if (!this.#S.ctx.player.locked) { if (this.s > alt + .02) this.stand = 0; else this.stand += dt; this.fern = q.d > 80 ? this.fern + dt : 0; }
    if (this.#B.size) { const L = [...this.#B].filter((b) => this.s >= b.s).sort((a, b) => a.s - b.s); for (const b of L) if (this.#B.delete(b)) try { b.fn(); } catch (e) { if (!(e instanceof Stopp)) console.error('[mission] bei', b.s, e); } }
  }
  /** fn() einmal, sobald der Spieler s erreicht. Endet mit dem Schritt, in dem es angemeldet wurde, wenn er neu beginnt */
  bei(s, fn) { const b = { s, fn }; this.#B.add(b); return this.#S.merke(() => this.#B.delete(b)); }
  bis(s) { const S = this.#S, sys = S.sys; return S.pending((ok) => S.tick(() => { if (this.s >= s) ok(); }), sys.faehrt ? undefined : async (ok) => { if (S.springt) return; S.springt = true; this.leer(s); if (!S.auto) S.W.runde.geblaettert = true; try { await S.W.wagen.rolle({ ...this.linie.an(s) }, { blende: !S.auto, tempo: 8 }); this.s = max(this.s, s); this.gesprungen = true; ok(); } catch (e) { if (!(e instanceof Stopp)) throw e; } finally { S.springt = false; } }); }
}
class Uhr {
  #an = false; #B = new Set();
  constructor(s, frei) {
    this.jetzt = 0; this.frei = !!frei; const { player, ui } = s.ctx; s.tick((dt) => { if (this.#an && !player.locked && !ui.isOpen?.() && !s.W?.kino?.film) this.jetzt += dt; for (const b of [...this.#B]) if (this.#an && this.jetzt >= b.t) { this.#B.delete(b); if (!this.frei && this.jetzt - b.t < 3) b.fn(); } }); // wer später einsteigt, hört die alten Durchsagen nicht mehr
    this.bei = (t, fn) => { const b = { t, fn }; this.#B.add(b); return s.merke(() => this.#B.delete(b)); };
  }
  an(ja = true) { this.#an = !!ja; }
}

// ------------------------------------------------------------------ Fahrzeug und Mitfahrerin
const LAUFZEILE = { motorrad: 'Wo ist denn hier der Gepäckträger? Ach. Das bin ich.', rad: 'Fahrrad. Na gut. Ich tret im Geiste mit.', auto: 'Im Auto? Da sieht ja keiner meine Frisur.', trabant: 'Ein Trabi. Dann sind wir um zehn nach zehn da.', scooter: 'Da passt nur einer drauf. Und der bin nicht ich.', nein: 'Damit? Nee. Nimm die Schwalbe.', fremd: 'Taxi? Ich zahl doch nicht für was, wo man anschnallen muss.' };
const SITZ = .44; // so hoch liegt die Sitzfläche der Figur über ihrem Ursprung
class Wagen {
  constructor(s, W) { this.s = s; this.W = W; this.v = null; }
  /** Wo sitzt Käthe? null = damit fährt sie nicht mit */
  sitz(v) {
    if (!v) return null; if (v.driver === 'npc') return { art: null, zeile: LAUFZEILE.fremd }; if (v.pillion || v.type === 'moped') return { art: 'sozius' }; if (v.type === 'escooter' || v.kind === 'bike' && v.dims.l < 1.3) return { art: null, zeile: LAUFZEILE.scooter };
    if (v.kind === 'moto') return { art: 'hinten', zeile: LAUFZEILE.motorrad }; if (v.type === 'lastenrad') return { art: 'kiste', zeile: LAUFZEILE.rad, rad: true }; if (v.kind === 'bike') return { art: 'hinten', zeile: LAUFZEILE.rad, rad: true };
    if (v.kind === 'car' && v.dims.w <= 1.86 && v.seat) return { art: 'vorn', zeile: /trabant/.test(v.type) ? LAUFZEILE.trabant : LAUFZEILE.auto }; return { art: null, zeile: LAUFZEILE.nein };
  }
  /** die Schwalbe des Spielers (oder irgendein Moped) an diesen Ort */
  schwalbe(q) { const { ctx } = this.s, y = q.y ?? this.s.y(q.x, q.z) + .3; return ctx.schwalbe?.hol?.(q.x, q.z, q.h ?? 0, y) ?? ctx.vehicles.spawn('moped', q.x, q.z, q.h ?? 0, { temp: true, y }); }
  /** v gehört jetzt zur Mission: Szene merkt es sich für Wiederholungen */
  nimm(v) {
    if (!v) return null; const { s } = this; this.v = v; const K = 'mission'; if (s.fahrzeuge.get(K)?.v === v) return v; const da = s.fahrzeuge.has(K); s.fahrzeuge.set(K, { v, type: v.type, o: { behalten: true } }); v.wach = true; if (!da) s.merke(() => s.fahrzeuge.delete(K)); return v;
  }
  /** Fahrzeug an den Ort stellen; ohne taugliches steht die Schwalbe da */
  hol(q) { let v = this.v; if (!v || v.removed || !this.sitz(v)?.art) return this.nimm(this.schwalbe(q)); this.nimm(v); stelleWagen(v, q.x, q.z, q.h, q.y ?? this.s.y(q.x, q.z) + .3); v.repair?.(); v.liegt = 0; return v; }
  kaethe(v = this.v) {
    const k = this.s.figuren.get('kaethe'), a = this.sitz(v); if (!k || !a?.art) return; k.setVisible(true); if (k.sitz?.v === v) return; /* sonst rutscht sie noch einmal von der Seite herein */ const st = v.seat ?? { x: 0, y: .8, z: 0 };
    if (a.art === 'sozius') k.mitfahren(v); else if (a.art === 'vorn') k.mitfahren(v, { x: -(st.x || -.36), y: st.y - SITZ, z: st.z }); else if (a.art === 'kiste') k.mitfahren(v, { x: 0, y: .12, z: -.32 }); else k.mitfahren(v, { x: 0, y: st.y > .3 ? st.y - SITZ : v.kind === 'bike' ? .36 : .42, z: st.z + (v.kind === 'bike' ? .32 : .4) }); // bei Zweirädern zählt seat.y vom Boden aus
  }
  /** Fahrer und Käthe sitzen, der Motor läuft */
  auf(v = this.v, motor = true) { const { player } = this.s.ctx; if (!v) return; if (player.vehicle !== v) { v.schonAn = motor; player.enter(v); v.schonAn = false; } this.kaethe(v); if (motor) v.starten?.(true); }
  /** rollend auf die Linie; blende: vorher und nachher kurz dunkel */
  async rolle(q, o = {}) {
    const { s } = this, { ctx } = s; if (o.blende) await s.fade(true, 250); if (ctx.player.vehicle && ctx.player.vehicle !== this.v && this.sitz(ctx.player.vehicle)?.art) this.nimm(ctx.player.vehicle); await ctx.world.loadAround?.(q.x, q.z, 500); s.check(); const v = this.hol(q); if (!v) { ctx.player.teleport(q.x, q.z, q.h); if (o.blende) await s.fade(false, 250); return; }
    this.auf(v); const n = o.tempo ?? 8; v.vel?.set?.(-sin(q.h) * n, 0, -cos(q.h) * n); if ('speed' in v) try { v.speed = n; } catch { /* nur lesbar */ } if (ctx.cam) { ctx.cam.yaw = q.h; ctx.cam.snap?.(true); } if (o.blende) await s.fade(false, 250);
  }
}

// ------------------------------------------------------------------ Probefahrer
const TEMPO = { schlossstr: 13, markt: 12, gasse: 9.5, passage: 11, kloster: 9.5, versteck: 7, zurueck: 7, buerger: 13, luther: 15, scholl: 15, stern: 12, linden: 9, schiller: 14, schule: 7 };
class Bot {
  constructor(sys, raffer) { this.sys = sys; this.raffer = max(1, raffer | 0); this.fest = 0; this.rueck = 0; this.mal = 0; this.P = null; this.lauf = true; this.stoesse = 0; this.vmax = 0; const { ctx } = sys; this.uhr = 0; this.laune = null; const rAF = () => { if (!this.lauf) return; requestAnimationFrame(rAF); const L = sys.lauf; if (!L || ctx.paused || ctx.player.locked || L.s.W?.kino?.film) return; for (let i = 1; i < this.raffer; i++) { const dt = min(.034, max(.016, ctx.time.dt || .016)); ctx.time.now += dt; for (const n of ['vehicles', 'player', 'traffic', 'peds', 'story', 'missionen']) try { ctx[n]?.update?.(dt, ctx); } catch (e) { console.error('[probe]', n, e); } } }; requestAnimationFrame(rAF); }
  weg() { this.lauf = false; if (this.v) this.v.auto = this.alt ?? false; this.v = null; }
  #linie(l, breit, weit = []) {
    const P = [], D = 1.5, T = Object.entries(l.teile); for (let m = 0; m <= l.L; m += D) { const q = l.an(m, breit ? weit.find((a) => m > a[0] && m < a[1])?.[2] ?? 0 : 0); P.push({ x: q.x, z: q.z, V: TEMPO[(T.find(([, a]) => m < a.bis) ?? T.at(-1))[0]] ?? 10 }); } const n = P.length;
    for (let k = 0; k < 3; k++) { let vx = P[0].x, vz = P[0].z; for (let i = 1; i < n - 1; i++) { const { x, z } = P[i]; P[i].x = (vx + 2 * x + P[i + 1].x) / 4; P[i].z = (vz + 2 * z + P[i + 1].z) / 4; vx = x; vz = z; } }
    P.forEach((b, i) => { const a = P[max(0, i - 3)], c = P[min(n - 1, i + 3)], w = abs(dreh(atan2(c.x - b.x, c.z - b.z) - atan2(b.x - a.x, b.z - a.z))), d = hypot(c.x - a.x, c.z - a.z) / 2 || 1; b.v = i < 3 || i > n - 4 ? b.V : max(2.4, min(b.V, sqrt(5.4 * max(1.4, d / max(w, 1e-3))))); }); for (let i = n - 2; i >= 0; i--) P[i].v = min(P[i].v, sqrt(P[i + 1].v ** 2 + 2 * 3.8 * D)); return P;
  }
  update(dt) {
    const { ctx, lauf: L } = this.sys, { player } = ctx, v = player.vehicle; if (!L || !v || !L.s.W) return; const { fahrt, wagen } = L.s.W; if (this.v !== v) { if (this.v) this.v.auto = this.alt ?? false; this.v = v; this.alt = v.auto; } v.auto = true; const c = v.controls, P = this.P ??= this.#linie(fahrt.linie, fahrt.art === 'auto', L.m.weit), D = 1.5, x = v.pos.x, z = v.pos.z, V = max(.1, abs(v.speed ?? 0)); Object.assign(c, { boost: 0, pitch: 0, handbrake: 0, horn: false });
    if (player.locked || L.s.W.kino.film) { Object.assign(c, { throttle: 0, steer: 0, brake: 1 }); this.fest = 0; return; } this.vmax = max(this.vmax, V);
    if (this.rueck > 0) { this.rueck -= dt; c.throttle = v.core && !v.input ? -1 : -1; c.brake = 0; c.steer = this.seite; return; }
    const bi = min(P.length - 1, Math.round(fahrt.s / D)), grenze = min(P.length - 1, Math.round(fahrt.ende / D)), k = min(grenze, bi + Math.ceil(max(2.6, V * .45) / D)), h = L.s.W.stopp; let tx = P[k].x, tz = P[k].z, soll = min(P[bi].v, P[min(P.length - 1, bi + 2)].v);
    if (h) { const d = hypot(h.x - x, h.z - z); if (d < max(6, h.r)) { tx = h.x; tz = h.z; } soll = d < min(3, h.r * .5) ? 0 : min(soll, sqrt(2 * 2.4 * max(.2, d - 2))); } else if (fahrt.ende - fahrt.s < 1 && fahrt.ende < fahrt.linie.L - 5 && !h) soll = 2;
    if (this.tapsig) { const r = this.launig(dt, v, fahrt); if (!r) return; const q = fahrt.linie.an(min(fahrt.ende, fahrt.s + max(4, V * .5)), r.seit); if (!h || hypot(h.x - x, h.z - z) > 14) { tx = q.x; tz = q.z; soll = min(soll * r.eile, soll + 5); } }
    else if (soll > 0) { // hinter anderen bremsen; steht einer im Weg, nach kurzem Warten außen herum
      const fx = -sin(v.heading), fz = -cos(v.heading); if (this.um > 0) this.um -= dt; let vor = null, war = soll; for (const o of ctx.vehicles.list) { if (o === v || !o.pos) continue; const dx = o.pos.x - x, dz = o.pos.z - z, a = dx * fx + dz * fz, q = dz * fx - dx * fz; if (a < 1 || a > 6 + V * 1.3 || abs(q) > (this.um > 0 ? 1.1 : 1.7)) continue; const w = max(0, (o.vel ? o.vel.x * fx + o.vel.z * fz : 0) + (a - 7) * .7); if (w < soll) { soll = w; vor = q; } }
      if (soll < 1 && war > 1.5 && V < 1) { if ((this.warte = (this.warte ?? 0) + dt) > 1.6) { this.warte = 0; this.um = 3.5; this.seite = vor > 0 ? 1 : -1; this.seit = vor > 0 ? -2.6 : 2.6; } } else this.warte = 0; if (this.um > 0) { const q = fahrt.linie.an(min(fahrt.ende, fahrt.s + 6), this.seit); tx = q.x; tz = q.z; soll = min(war, max(soll, 2.6)); }
    }
    const e = dreh(atan2(-(tx - x), -(tz - z)) - v.heading), zwei = v.kind === 'moto' || v.kind === 'bike'; c.steer = soll === 0 ? 0 : zwei ? klemm(-(e * 4.6 - (v.w?.y ?? 0) * .25) / (V / hypot(1.95, V * V / 9.15)), -1, 1) : klemm(-e * 2.4, -1, 1); if (abs(e) > .9) soll *= .4; const f = soll - V;
    c.throttle = f > 0 ? klemm(f * .6 + .25, 0, 1) : zwei && f < -.6 ? klemm(f * .35, -1, 0) : 0; c.brake = soll === 0 ? 1 : f < -.6 && !zwei ? klemm(-f * .3, 0, 1) : 0; if (soll === 0) c.throttle = 0;
    if (V < .6 && soll > 1.5 && !(v.sturzT > 0) && !v.liegt) { if ((this.fest += dt) > 2.6) { this.fest = 0; this.mal++; this.seite = Math.random() < .5 ? -1 : 1; this.sys.log(`  hängt bei s ${Math.round(fahrt.s)} (${x.toFixed(1)}, ${z.toFixed(1)})`); if (this.mal > 2) { this.mal = 0; const q = fahrt.linie.an(min(fahrt.ende, fahrt.s + 5)); wagen.rolle(q, { tempo: 5 }).catch(still); this.sys.log('  umgesetzt'); } else this.rueck = 1.2; } } else if (V > 3) this.fest = 0;
  }
}

/** Launen des tapsigen Fahrers: schwankt über die Straße, rast, steht grundlos herum, hupt, steigt einmal ab */
Bot.prototype.launig = function (dt, v, fahrt) {
  const u = this.uhr += dt, c = v.controls, { player } = this.sys.ctx; let L = this.laune; if (!L || u > L.bis) { const k = this.lauf_ = (this.lauf_ ?? -1) + 1, a = ['rast', 'schwankt', 'steht', 'rast', 'hupt', 'schwankt', 'steigtab'][k % 7]; L = this.laune = { a, bis: u + (a === 'steht' ? 3.4 : a === 'steigtab' ? 2.5 : 7) }; this.sys.log('  Laune: ' + a); }
  if (L.a === 'steht') { Object.assign(c, { throttle: 0, brake: 1, steer: 0 }); this.fest = 0; return null; } if (L.a === 'hupt') c.horn = sin(u * 6) > .6;
  if (L.a === 'steigtab') { if (abs(v.speed) > 1) { Object.assign(c, { throttle: 0, brake: 1, steer: 0 }); return null; } if (!L.ab) { L.ab = true; player.exit?.(true); setTimeout(() => { if (this.lauf && !player.vehicle && !v.removed) player.enter(v); }, 1200); } return null; }
  const w = L.a === 'schwankt' ? 1.9 : .9; return { seit: sin(u * 1.1) * w + sin(u * 2.7) * w * .35, eile: L.a === 'rast' ? 1.45 : 1 };
};

export default {
  id: 'missionen', liste: [], aktiv: null, lauf: null, bot: null, sprung: false, bereit: false,
  async init(ctx) {
    this.ctx = ctx; this.gemeinsam = new Gemeinsam(this); const S = this, L = (await Promise.all(Object.entries(dateien).map(async ([p, f]) => { try { return (await f()).default; } catch (e) { console.error('[missionen]', p, e); return null; } }))).filter((m) => m?.id && (m.run || m.coup)); this.alle = new Map(L.map((m) => [m.id, m]));
    this.liste = L.map((m) => ({ id: m.id, m, titel: m.titel, unter: m.unter, kurz: m.kurz, start: m.marke ?? m.start, get mal() { return zahl(S.stand[m.id]?.mal); }, /** Zwischenhalt der letzten Fahrt { id, name } | null */ get halt() { const h = m.coup && obj(S.stand[m.id]).halt, z = h && m.szenen.find((q) => q.id === h); return z && z !== m.szenen[0] ? z : null; }, get beste() { const b = obj(S.stand[m.id]?.beste); return Number.isFinite(b.schnitt) || Number.isFinite(b.punkte) ? b : null; } }));
    ctx.bus.on('ready', () => { ctx.ui.phone?.register?.(this.app()); this.menue(); }); ctx.bus.on('play', () => { this.bereit = true; }); this.takt = 0; this.ring = null;
    addEventListener('unhandledrejection', (e) => { if (e.reason instanceof Stopp) e.preventDefault(); });
  },
  get stand() { return obj(this.ctx.save.get('missionen', null)); },
  get s() { return this.lauf?.s.W?.fahrt?.s ?? 0; },
  get uhr() { const u = this.lauf?.s.W?.uhr; return u && !u.frei ? u.jetzt : null; },
  log(x) { this.prot?.push(x); },
  /** wo darf man anfangen: weder Geschichte noch Minispiel noch Rennen */
  frei() { const { ctx } = this; return this.bereit && !this.lauf && !this.beginnt && !ctx.story?.active && !ctx.minigames?.active && !ctx.rennen?.lauf; },

  // ---------------------------------------------------------------- Starten und beenden
  async start(id, o = {}) {
    id ??= this.liste[0]?.id; const m = this.alle.get(id), { ctx } = this; if (!m || this.beginnt) return null; this.beginnt = true;
    try {
      if (this.lauf) await this.stop(); if (ctx.rennen?.lauf) await ctx.rennen.raus(true); if (ctx.story?.active) await ctx.story.stop?.(); if (ctx.minigames?.active) { ctx.minigames.quit?.(); for (let i = 0; i < 40 && ctx.minigames.active; i++) await schlaf(50); }
      if (ctx.traffic?.riding) ctx.traffic.aussteigen?.(); if (ctx.trains?.riding) ctx.trains.leave?.(); // aus Taxi, Bus und Zug erst aussteigen: Das ist nicht unser Fahrzeug
      ctx.jobs?.cancel?.(); ctx.schwalbe?.sozius?.weg?.(true); ctx.ui.phone?.close?.(); if (!ctx.playing) ctx.play();
    } finally { this.beginnt = false; }
    let halt = o.halt ?? await this.weiterAb(m), r; if (halt === 'nein') return null; const { sky } = ctx, himmel = [sky?.hour, sky?.weather], frisch = () => ({ mal: 0, frei: false, gehoert: new Set(), begonnen: new Set(), gefahren: new Set(), geblaettert: false }); let runde = frisch();
    for (;;) { r = await (m.coup ? spieleCoup(this, m, halt, runde) : this.spiele(m, halt, runde)); if (!r.neu) { if (!r.zeugnis) { if (himmel[0] != null) sky.setHour?.(himmel[0]); if (himmel[1]) sky.setWeather?.(himmel[1]); } return r.zeugnis; } /* abgebrochen: wieder so spät und so nass wie vorher */ halt = r.neu === 'ganz' ? null : r.neu; if (!halt) runde = frisch(); runde.mal++; }
  },
  /** Coup beim letzten Mal abgebrochen: von dort weiter oder von vorn? -> Kennung | null (von vorn) | 'nein' */
  async weiterAb(m) { const z = this.liste.find((l) => l.m === m)?.halt; if (!z || this.sprung) return null; const n = await this.ctx.ui.dialog({ name: 'Rocco', voice: false, text: `Wir waren schon weiter. „${t(z.name)}“, weißt du noch? Da machen wir weiter, oder?`, options: ['Von dort weiter', 'Von vorn', 'Später'] }); return n === 0 ? z.id : n === 1 ? null : 'nein'; },
  merkeHalt(m, halt) { const st = this.stand; if (!this.sprung) this.ctx.save.set('missionen', { ...st, [m.id]: { ...obj(st[m.id]), halt } }); const o = obj(this.ctx.save.get('stand')); if (!this.sprung && o.x != null) this.ctx.save.set('stand', { ...o, coup: m.id }); /* zuletzt hier gewesen: steht im Startmenü ganz oben, bis man wieder frei herumfährt (menu.merke) */ },
  async stop() { const L = this.lauf; if (!L) return; L.s.brich(new Stopp('ende')); for (let i = 0; i < 80 && this.lauf === L; i++) await schlaf(25); },
  /** ein Anlauf vom Anfang oder von einem Halt bis zum Zeugnis -> { zeugnis, neu: Halt | 'ganz' | null } */
  async spiele(m, halt, runde) {
    const { ctx } = this, S = this, { player, menu } = ctx, story = ctx.story ?? {}, alt = { ohnePolizei: story.ohnePolizei, vorrang: story.vorrang, gespielt: menu?.gespielt }, H = m.halte.find((h) => h.id === halt), n = H ? m.schritte.indexOf(H.schritt) : 0;
    const sys = { ctx, get faehrt() { return !!S.bot; }, get auto() { const film = !!s.W?.kino?.film, B = S.bot; return S.sprung || !!B && (B.filme && film ? !!ctx.ui._gespraech || !!document.querySelector('.ma-zeugnis') && s.zeit > (s.fertigT ??= s.zeit + 6) : player.locked || film || !!ctx.ui.isOpen?.() || !!s.kurz); }, speichere: still, log: (x) => S.log(x + (s.W ? ` · s ${Math.round(s.W.fahrt.s)} · ${zeit(s.W.uhr.jetzt)}` : '')), get wege() { return story.wege; }, set wege(w) { story.wege = w; } };
    if (menu && !halt && !runde.mal) menu.merke?.(); if (menu) menu.gespielt = false; // Spielstand bleibt der von vor dem Start: Wer mittendrin neu lädt, steht in der freien Stadt und nicht in der Geschichte
    story.active = true; story.ohnePolizei = true; story.vorrang = true; story.marke?.(false); const s = new Szene(sys, { id: m.id, title: m.titel }, { schritte: m.schritte.slice(0, max(0, n)), data: {}, belohnung: [], zeit: 0 }); story.szene = s; this.lauf = { id: m.id, s, m }; this.aktiv = m.id; this.marke(); player.lock('mission'); ctx.bus.emit('mission:start', { id: m.id });
    let zeugnis = null, neu = null, fertig = false, W = null;
    try {
      const start = player.vehicle, dunkel = s.fade(true, 250), module = this.module ??= {}; await Promise.all([dunkel, ...Object.entries(teile).map(async ([p, f]) => { const k = /mission-(\w+)\.js/.exec(p)[1]; module[k] ??= await f(); })]); s.check();
      W = s.W = { ctx, s, m, runde, halt: H ?? null, abbruch: false, stopp: null, weg: { bis: null }, zaehler: { rempler: 0, stuerze: 0 } }; const { linie, rollen = {} } = m; W.fahrt = new Fahrt(s, linie); W.uhr = new Uhr(s, runde.frei); W.wagen = new Wagen(s, W); W.start = start && start.driver !== 'npc' && W.wagen.sitz(start) ? start : null;
      const o = { linie, fahrt: W.fahrt }; W.anzeige = module.anzeige.anzeige(s, { rollen }); W.fahndung = module.fahndung.fahndung(s, o); W.kulisse = module.kulisse.kulisse(s, o); W.kino = module.kino.kino(s, o); W.spiegel = module.spiegel?.spiegel(s, { W });
      W.vonVorn = (h = 'ganz') => { neu = h; runde.frei = W.uhr.frei; s.brich(new Stopp('ende')); }; W.ende = () => s.brich(new Stopp('ende')); W.fertig = (z) => this.fertig(m, z, runde); W.log = (x) => sys.log(x); this.zaehle(s, W); this.wache(s, W); this.leite(s, W); this.freieBahn(s, W); this.freiesBild(s, W); this.verfolger(s, W); this.mitKaethe(s, W); this.knoepfe(s, W);
      await Promise.race([Promise.all([W.anzeige.bereit, W.fahndung.bereit, W.kulisse.bereit, W.kino.bereit]), schlaf(6000)]).catch((e) => { if (e instanceof Stopp) throw e; console.error('[mission] bereit', e); }); s.check();
      zeugnis = await m.run(s, W); fertig = true; if (W.weiter) neu = W.weiter;
    } catch (e) { if (!(e instanceof Stopp)) { console.error(`[mission] ${m.id}`, e); this.log('FEHLER ' + e.message); ctx.ui.toast('Der Auftrag hat sich verfahren. An der Schlosskirche geht es von vorn los.'); } }
    try { s.dispose(); } catch (e) { console.error('[mission] aufräumen', e); }
    if (story.szene === s) { story.szene = null; story.active = false; story.ohnePolizei = alt.ohnePolizei; story.vorrang = alt.vorrang; } ctx.time.scale = 1; ctx.audio.music?.(null); for (const k of ['mission', 'mission-film', 'story']) player.unlock(k); ctx.ui.objective(null); ctx.ui.prompt('mission', null); player.setVisible?.(true);
    if (menu) menu.gespielt = alt.gespielt; this.lauf = null; this.aktiv = null; if (!neu) story.marke?.(); this.marke(); ctx.bus.emit('mission:ende', { id: m.id, geschafft: fertig, zeugnis }); this.log(fertig ? 'Mission fertig' : 'Mission beendet'); return { zeugnis, neu };
  },
  /** Rempler und Frisur zählen (docs/MISSION.md, Abschnitt 12) */
  zaehle(s, W) {
    const { bus, player, time } = this.ctx, Z = W.zaehler; let zuletzt = -9, wand = -9; const ruhe = () => player.locked || W.kino.film, auf = [
      bus.on('ped:hit', (e) => { if (!e.player || ruhe()) return; Z.rempler++; W.ruf?.('person'); }),
      bus.on('vehicle:crash', ({ v, other, force }) => { const p = player.vehicle; if (!p || ruhe() || v !== p && other !== p) return; if (other) { if (force >= 2.4 && time.now - zuletzt > 1.5) { zuletzt = time.now; Z.rempler++; W.ruf?.('auto'); const q = other === p ? v : other; this.log(`  Rempler ${force.toFixed(1)} mit ${q.type}${q.driver ? ' (' + q.driver + ')' : ''} bei s ${Math.round(W.fahrt.s)}, ich ${(p.speed ?? 0).toFixed(1)} m/s, er ${(q.speed ?? 0).toFixed(1)}, Abstand ${hypot(q.pos.x - p.pos.x, q.pos.z - p.pos.z).toFixed(1)}`); } } else if (force >= 4.5 && time.now - wand > 1) { wand = time.now; Z.stuerze++; W.wand = time.now; W.ruf?.('wand'); this.log(`  Wand ${force.toFixed(1)} bei s ${Math.round(W.fahrt.s)}`); } else if (force >= 1.5) { W.wand = time.now; if (force >= 2.5) W.ruf?.('wand'); } }),
      bus.on('schwalbe:sturz', ({ v, art }) => { if (v !== player.vehicle && v !== W.wagen.v || ruhe()) return; if (time.now - wand > .5) Z.stuerze++; /* der Aufprall davor zählt schon */ wand = time.now; W.ruf?.(art === 'wasser' ? 'wasser' : 'sturz'); this.log(`  Sturz (${art ?? ''}) bei s ${Math.round(W.fahrt.s)}`); }),
      bus.on('player:enter', ({ v }) => { if (ruhe() || s.tot || W.alleine || W.wagen.fern(v)) return; const a = W.wagen.sitz(v); if (!a?.art) { if (a?.zeile) W.anzeige.sag({ wer: 'kaethe', text: a.zeile, rang: 1 }).catch(still); return; } const war = W.wagen.v; W.wagen.nimm(v); W.wagen.kaethe(v); if (war !== v && a.zeile) W.anzeige.sag({ wer: 'kaethe', text: a.zeile, rang: 2 }).catch(still); }),
      bus.on('player:exit', () => { if (!ruhe() && !s.tot) W.ruf?.('fuss'); })]; for (const f of auf) if (typeof f === 'function') s.merke(f);
  },
  /** Strecke auf der Minikarte und nächster Wegpunkt im Bild: Die Mission fährt ihre eigene Linie, nicht den kürzesten Weg des Stadtplans */
  leite(s, W) {
    const { map, ui, world } = this.ctx, { linie } = W.m, D = 4, P = []; for (let m = 0; m <= linie.L; m += D) { const q = linie.an(m); P.push({ x: q.x, z: q.z }); } const war = Object.getOwnPropertyDescriptor(map, 'route'), R = { points: [], x: 0, z: 0, label: '', dist: 0, mode: 'car' }; let n = 0, marke = null, zeigt = false; map.clearRoute?.();
    Object.defineProperty(map, 'route', { configurable: true, enumerable: true, get: () => zeigt ? R : null }); s.merke(() => { if (war) Object.defineProperty(map, 'route', war); else delete map.route; ui.marker('mission:weg', null); });
    const { vehicles } = this.ctx; let i = 0; // abgestellte Räder rücken von der Fahrlinie, solange sie noch weit weg sind (je Runde ein paar)
    s.tick(() => { const L = vehicles.list; for (let k = 0; k < 4 && L.length; k++) { const v = L[i = (i + 1) % L.length]; if (v.kind !== 'bike' && v.kind !== 'moto' || v.driver || v.mine || v.path || v === W.wagen.v || s.weit(v) < 34 || s.weit(v) > 260) continue; const q = linie.suche(v.pos.x, v.pos.z, W.fahrt.s + 130, 190); if (q.d < 2.2 && q.s > W.fahrt.s) for (const m of [3, 2.7, -3, -2.7]) { const a = linie.an(q.s, q.seit < 0 ? -m : m); if (world.collideCircle(a.x, a.z, .5, v.pos.y + .1, 1.2, .4).hit) continue; stelleWagen(v, a.x, a.z, a.h, v.pos.y + .05); break; } } });
    s.tick((dt) => { if ((n -= dt) > 0) return; n = .25; const { bis } = W.weg, F = W.fahrt, an = bis != null && !W.kino.film && F.s < bis - 6; zeigt = an; let w = null; if (an) { const p = s.pos; R.points = [{ x: p.x, z: p.z }, ...P.slice(Math.ceil((F.s + 3) / D), Math.floor(bis / D) + 1)]; R.dist = bis - F.s; w = (W.m.weg ?? []).find((q) => q[0] > F.s + 14 && q[0] <= bis) ?? null; } if (w !== marke) { marke = w; if (w) { const q = linie.an(w[2] ?? w[0]); ui.marker('mission:weg', { x: q.x, y: world.height(q.x, q.z) + 2.6, z: q.z, label: w[1], color: GOLD, icon: 'moped' }); } else ui.marker('mission:weg', null); } });
  },
  /** Auf der Fahrlinie parkt heute niemand: vorhandene Autos am Straßenrand weichen (im Dunkeln, vor dem ersten Bild), neue stellen sich dort nicht hin. m.breit: [[von, bis, Abstand], …] */
  freieBahn(s, W) {
    const { vehicles } = this.ctx, P = vehicles?.parking, { linie, breit = [] } = W.m; if (!P?.clear) return; const imWeg = (x, z) => { const q = linie.suche(x, z); return q.d < (breit.find((b) => q.s > b[0] && q.s < b[1])?.[2] ?? 3.6); }, alt = P.clear;
    P.clear = function (x, z, ...o) { return !imWeg(x, z) && alt.call(this, x, z, ...o); }; s.merke(() => { delete P.clear; if (P.clear !== alt) P.clear = alt; });
    for (const v of [...vehicles.list]) if (v.parked && !v.driver && !v.mine && !v.owned && v !== vehicles.own && v !== W.start && imWeg(v.pos.x, v.pos.z)) { const o = v.slot; vehicles.remove(v); if (o) { o.v = null; P.slots?.delete(o.key); } }
  },
  /** Solange die Mission läuft, gehört ihr das Bild: Entdeckungen, Haltestellen, Fahrtipps und fremde Marken schweigen, die Marken stehen danach wieder da */
  freiesBild(s, W) {
    const { ui, map, traffic, player, people } = this.ctx, { marker, toast } = ui, rest = new Map(), mein = (id) => /^(mission|story):/.test(id), nur = ({ x, y, z, label, color, icon, edge, max, minor, object3d, pos }) => ({ x, y, z, label, color, icon, edge, max, minor, object3d, pos });
    for (const [id, m] of [...ui.markers]) if (!mein(id)) { rest.set(id, nur(m)); marker.call(ui, id, null); }
    ui.marker = function (id, m) { if (mein(id)) return marker.call(ui, id, m); if (!m) { rest.delete(id); return; } const n = rest.get(id) ?? {}; Object.assign(n, m); rest.set(id, n); return n; };
    for (const d of document.querySelectorAll(".els-toast")) d.remove(); ui.toast = function (x, o) { if (o?.mission || /Controller|Gamepad|speicher|Fehler/i.test(t(x) ?? '')) return toast.call(ui, x, o); };
    s.tick(() => { if (!W.kino.film) return; for (const q of this.ctx.peds?.list ?? []) if (q.sagt > 0) q.stumm?.(); for (const p of people?.all ?? []) if (p.bubble) p.say(''); }); // im Film reden nur die Darsteller, und die über den Balken unten
    const stumm = new Set(), ruhig = (p) => { if (!p?.say || stumm.has(p)) return; stumm.add(p); const eigen = Object.hasOwn(p, 'say') ? p.say : null, rede = p.say; p.say = function (x, ...o) { if (!x) return rede.call(this, x, ...o); }; s.merke(() => { if (eigen) p.say = eigen; else delete p.say; }); }; s.tick(() => { ruhig(player.person); ruhig(s.figuren.get('kaethe')?.person); }); // was die beiden nach einem Sturz sonst als Blase von sich geben, steht hier unten in der Sprechzeile
    const zu = map?.gesperrt ?? null, rufen = traffic?.callTaxi; map?.sperre?.(W.coup ? 'Mitten im Coup verschwinden? Rocco wäre beleidigt.' : 'Käthe zahlt kein Taxi. Du hast doch die Schwalbe.'); if (rufen) traffic.callTaxi = async () => { W.anzeige.sag({ wer: 'kaethe', text: W.coup ? 'Ein Taxi? Zum Fluchtauto? Nee.' : LAUFZEILE.fremd, rang: 1 }).catch(still); return false; }; s.merke(() => { map?.sperre?.(zu); if (rufen) traffic.callTaxi = rufen; });
    s.merke(() => { ui.marker = marker; ui.toast = toast; for (const [id, m] of rest) ui.marker(id, m); });
  },
  /** Wer hinterherfährt, blinkt auf der Minikarte: blau und rot, solange das Blaulicht läuft */
  verfolger(s, W) {
    const { ui } = this.ctx, L = [['bolle', 'Bolle', 'auto'], ['kranz', 'Kranz', 'auto'], ['rettung', 'Rettungswagen', 'herz']]; let n = 0, k = 0; const weg = () => { for (const [w] of L) ui.marker('mission:' + w, null); }; s.merke(weg);
    s.tick(() => { if ((n -= this.ctx.time.real || .016) > 0) return; n = .1; k++; if (W.kino.film) return weg(); for (const [w, label, icon] of L) { const q = W.fahndung.wagen(w); ui.marker('mission:' + w, q && q.v.object3d?.visible !== false ? { x: q.x, z: q.z, label, icon, color: q.v.siren || W.fahndung.stufe > 2 ? (k >> 2) % 2 ? '#2f62b5' : '#b5392b' : '#2f62b5', max: .01 } : null); } });
  },
  /** Ohne Käthe geht es nicht: Wer mehr als 8 m von ihr weg ist, holt sie erst ab. Kein Fortschritt, kein Versteck, kein Ziel */
  mitKaethe(s, W) {
    const { ui, player } = this.ctx; let t = 0, seit = 0, nein = null; const wo = () => { const k = s.figuren.get('kaethe'); return !k || k.aus ? null : k.sitz?.v?.pos ?? k.pos; }, mit = () => { const k = s.figuren.get('kaethe'); return !!k?.sitz && k.sitz.v === player.vehicle; };
    W.wagen.fern = (v) => { const p = wo(); return !!W.unterwegs && !!p && hypot(v.pos.x - p.x, v.pos.z - p.z) > 8; };
    const zeig = (an) => { if (W.alleine === an) return; W.alleine = an; t = seit = 0; if (!an) { ui.marker('mission:kaethe', null); W.anzeige.zwischen(null); return; } this.log('  Käthe fehlt'); W.anzeige.zwischen('Hol Käthe ab.', { neben: 'Ohne sie gibt es keine Prüfung.' }); }; s.merke(() => ui.marker('mission:kaethe', null)); W.alleine = false;
    s.tick((dt) => {
      const p = wo(); if (!W.unterwegs || !p || W.kino.film || player.locked) { if (!W.unterwegs) zeig(false); return; } if (mit()) return zeig(false); const v = player.vehicle, d = s.weit(p);
      if (v && d < 5.5 && abs(v.speed ?? 0) < 2.5) { const a = W.wagen.sitz(v); if (a?.art) { W.wagen.nimm(v); W.wagen.kaethe(v); if (W.alleine) W.anzeige.sag({ wer: 'kaethe', text: 'Na endlich. Ich hätte ja ein Taxi genommen. Aber doch nicht von meinem Geld.', rang: 2 }).catch(still); return zeig(false); } if (nein !== v) { nein = v; W.anzeige.sag({ wer: 'kaethe', text: a?.zeile ?? LAUFZEILE.nein, rang: 1 }).catch(still); } }
      if (d > 8) zeig(true); else if (!v && d < 5) return zeig(false); if (!W.alleine) return;
      if ((seit += dt) > .3 && t <= 0) { t = .5; ui.marker('mission:kaethe', { x: p.x, y: p.y + 2.5, z: p.z, label: 'Käthe', color: GOLD, icon: 'feder' }); } t -= dt; if (seit > 1.6 && seit - dt <= 1.6) W.anzeige.sag({ wer: 'kaethe', text: 'Hallo? Ich bin die Prüfung! Ich steh hier!', rang: 1, sofort: true, gilt: () => W.alleine }).catch(still);
    });
  },
  /** Knöpfe auf dem Bildschirm: im Film „Weiter“ und „Überspringen“, bei Fragen keine (die Antworten sind selbst welche), und die Kniffe heißen so wie im Auftrag */
  knoepfe(s, W) {
    const T = this.ctx.touch, { player } = this.ctx; if (typeof T?._wahl !== 'function') return; const alt = T._wahl, k = document.documentElement.classList;
    T._wahl = function () { if (k.contains('ma-wahl')) return { l: [], bild: 'blick', stick: false, film: true }; if (W.kino.film || player.locked && !W.K?.knoepfeFest /* kurz gesperrt mitten im Kampf: Knöpfe bleiben stehen */) return { l: [['jump', 'Weiter'], ...W.kino.film ? [['cancel', 'Über-springen', 'links']] : []], bild: 'blick', stick: false, film: true }; const w = alt.call(this); return W.coup || player.vehicle?.kind !== 'moto' || !w?.l ? w : { ...w, l: w.l.map((b) => b[0] === 'jump' ? ['jump', 'Quer-stellen'] : b[0] === 'yawL' ? ['yawL', 'Hinter-rad'] : b) }; }; s.merke(() => { T._wahl = alt; });
  },
  /** Startmenü: eine Zeile, die gleich losfährt. Pause im Auftrag: ab dem letzten Halt, Stelle überspringen, abbrechen */
  menue() {
    const M = this.ctx.menu, S = this; if (!M?.show || M.mitAuftrag) return; M.mitAuftrag = true; const alt = M.show, zeile = (a, titel, klein) => { const li = document.createElement('li'); li.innerHTML = `<button class="em-th" data-f data-a="${a}"><span class="nr"></span>${typ(titel, { h: titel })}<small>${esc(klein)}</small></button>`; return li; };
    const tut = { ...Object.fromEntries(S.liste.map((l) => ['mission:los:' + l.id, () => { M.modus = 'frei'; M.begin(() => S.start(l.id, l.halt ? { halt: l.halt.id } : {}), { offen: true }); }])), 'mission:halt': () => { M.resume(); S.lauf?.s.fail().catch(still); }, 'mission:aus': () => { M.resume(); S.stop(); } };
    const dazu = () => {
      const L = M.el?.querySelector?.('.em-liste'), b = (a) => L?.querySelector(`[data-a="${a}"]`)?.closest('li'); if (!L || L.querySelector('[data-a^="mission:"]')) return; const vorher = L.children.length; L.style.zoom = '';
      if (M.screen === 'start' && S.liste.length && !S.lauf) {
        (b('schwalbe') ?? b('weiter'))?.after(...S.liste.map((l) => zeile('mission:los:' + l.id, t(l.titel), l.halt ? `weiter: ${t(l.halt.name)}` : l.m.coup ? l.beste ? l.m.schild(l.beste) : l.m.menue : l.mal ? `Bestes Zeugnis ${l.beste ? komma(l.beste.schnitt) : 'offen'}` : 'Vom Schloss zur Schule')));
        for (const l of S.liste) if (l.halt) { const k = b('mission:los:' + l.id)?.querySelector('button'), q = k?.querySelector('small'); if (q && S.ctx.touch?.on) { k.style.flexWrap = 'wrap'; k.style.alignContent = 'center'; q.style.cssText = 'flex:0 0 100%;max-width:none;margin:0;padding:1px 0 0 36px;line-height:1'; } else q?.style.setProperty('max-width', '200px'); } // sonst wäre der Name der Szene abgeschnitten
        const war = obj(S.ctx.save.get('stand')).coup, v = S.liste.some((l) => l.id === war && l.halt) && b('mission:los:' + war); if (v && b('weiter')) { b('weiter').before(v); if (document.activeElement?.dataset?.a === 'weiter') { M.leise = true; v.firstElementChild.focus({ preventScroll: true }); M.leise = false; } }
      }
      if (M.screen === 'pause' && S.lauf) { b('handy')?.remove(); const k = b('skip'); if (k) { const d = document.createElement('div'); d.innerHTML = typ('Überspringen', { h: 'Diese Stelle überspringen' }); k.querySelector('svg').replaceWith(d.firstElementChild); k.querySelector('small').textContent = 'Nur diese Stelle'; } const f = S.lauf.s.W?.unterwegs; (k ?? b('karte'))?.after(...[f && zeile('mission:halt', 'Ab letztem Halt', ''), zeile('mission:aus', 'Abbrechen', 'Auftrag beenden')].filter(Boolean)); }
      if (L.children.length > vorher && getComputedStyle(L).display !== 'grid' /* quer am Handy stehen die Zeilen zu zweit und passen (menu.css) */) { const lg = parseFloat(getComputedStyle(L).rowGap) || 0, n = [...L.children].reduce((a, li) => a + li.offsetHeight + lg, 24), h = L.clientHeight; if (h && n > h) L.style.zoom = max(.62, h / n); } // das Blatt ist schon voll beschrieben: Die Zeilen rücken zusammen
      if (L.children.length !== vorher) [...L.children].forEach((li, i) => { const n = li.querySelector('.nr'); if (n) n.textContent = `${i + 1}.`; });
    };
    M.show = function (...a) { const r = alt.apply(this, a); try { dazu(); } catch (e) { console.error('[mission] menü', e); } return r; }; M.root?.addEventListener('click', (e) => { const a = e.target.closest?.('[data-a]')?.dataset.a; if (tut[a] && !M.busy) { e.stopImmediatePropagation(); e.preventDefault(); M._ton?.('click', .6); tut[a](); } }, true); if (M.open) dazu();
  },
  /** Verfahren oder festgefahren: nach 14 s ohne Fortschritt (4 s, wenn man an einer Wand oder an einer Engstelle steht, m.eng: [[von, bis], …]) oder 350 m neben der Strecke hilft eine Taste zurück auf die Linie. Wer gerade an einer Wand klebt, liest schon vorher, wie man zurücksetzt */
  wache(s, W) {
    const { ui, input, player, time } = this.ctx; let an = false, taste = false, klebt = false; s.tick(() => { const F = W.fahrt, wartet = W.stopp && s.weit(W.stopp) < W.stopp.r + 14, frei = !player.locked && !W.kino.film && W.wachsam !== false, eng = !wartet && abs(player.vehicle?.speed ?? 0) < 1.5 && (W.m.eng?.some(([a, b]) => F.s > a && F.s < b) || time.now - (W.wand ?? -99) < 12), soll = frei && (F.stand > (wartet ? 40 : an || eng ? 4 : 14) || F.d > 350 || F.stand > 8 && player.mode === 'swim'), fest = frei && !wartet && !!player.vehicle && F.stand > 2 && time.now - (W.wand ?? -99) < 12 && abs(player.vehicle.speed ?? 0) < 1.5; if (fest !== klebt) { klebt = fest; ui.prompt('mission:rueck', fest ? '[back] Zurücksetzen' : null, { key: 'back', label: 'Zurücksetzen' }); } if (soll !== an) { an = soll; ui.prompt('mission', soll ? '[N] Zurück auf die Strecke' : null, { key: 'skip', label: 'Zurück auf die Strecke' }); } if (an && !taste && input.pressed('skip')) { taste = true; W.wagen.rolle(F.linie.an(F.s), { blende: true, tempo: 6 }).catch(still).finally(() => { taste = false; F.stand = 0; }); } });
  },
  /** Ergebnis speichern, Lohn auszahlen. Ergänzt das Zeugnis um geld (mit Prämie je Eins), einsen, post, neu */
  fertig(m, z, runde = {}) {
    if (z.geblaettert ??= !!runde.geblaettert) { z.id = m.id; z.neu = z.post = false; z.geld = 5; this.ctx.save.addMoney(5, t(m.titel)); return z; } // vorgeblättert: kein Bestwert, der volle Lohn wartet auf die erste richtige Fahrt
    const { save } = this.ctx, st = this.stand, a = obj(st[m.id]), b = Number.isFinite(obj(a.beste).schnitt) ? a.beste : null, erst = !zahl(a.mal), besser = !b || z.schnitt < b.schnitt - 1e-6; z.id = m.id; z.neu = besser; z.einsen = Object.values(z.noten).filter((n) => n === 1).length; z.geld = (erst ? 96 : 15 + (besser ? 10 : 0)) + z.einsen * PRAEMIE.eins; z.post = erst;
    const schneller = z.frei ? b?.uhr ?? null : min(b?.uhr ?? 1e9, Math.round(z.uhr)); save.set('missionen', { ...st, [m.id]: { mal: zahl(a.mal) + 1, beste: { schnitt: besser ? z.schnitt : b.schnitt, uhr: schneller === 1e9 ? null : schneller, karten: max(b?.karten ?? 0, z.karten.length) } } }); save.addMoney(z.geld, t(m.titel)); if (z.post) save.addMoney(-10, { de: 'Post von Bolle' }); return z;
  },

  // ---------------------------------------------------------------- Marke am Start und Telefon
  /** sagt einmal je Sitzung, dass ein Auftrag wartet, sobald der Spieler ein paar Sekunden frei in der Stadt steht. Wer ihn schon gefahren hat, hört nichts mehr */
  ruf() {
    if (this.gerufen) return; const { ctx } = this, l = this.liste.find((q) => !q.mal); if (!l || /[?&]test\b/.test(globalThis.location?.search ?? '')) { this.gerufen = true; return; } if (!this.frei() || ctx.max?.m || ctx.jobs?.active || ctx.schanzen?.modus || ctx.fluege?.aktiv || ctx.paused || ctx.player?.locked || ctx.ui.isOpen?.() || ctx.ui.imFilm?.()) { this.seit = null; return; }
    this.seit ??= ctx.time.now; if (ctx.time.now - this.seit < 5) return; this.gerufen = true; const p = ctx.player.vehicle?.pos ?? ctx.player.pos, d = hypot(p.x - l.start.x, p.z - l.start.z); ctx.ui.toast(l.m.ruf ? l.m.ruf(d < 950 ? `${max(10, Math.round(d / 10) * 10)} m` : `${komma(Math.round(d / 100) / 10)} km`) + ` Oder gleich im Telefon (${t(ctx.input.label('phone'))}) unter „Aufträge“.` : `Neuer Auftrag: „${t(l.titel)}“. Käthe wartet an der Schlosskirche, ${d < 950 ? `${max(10, Math.round(d / 10) * 10)} m` : `${komma(Math.round(d / 100) / 10)} km`} von hier: die goldene Feder. Oder gleich im Telefon (${t(ctx.input.label('phone'))}) unter „Aufträge“.`, { icon: 'feder', ms: 9000 });
  },
  schild(l) { const b = l.beste; return b && l.m.coup ? `${t(l.titel)} · ${l.m.schild(b)}` : b ? `${t(l.titel)} · Bestes Zeugnis ${komma(b.schnitt)}` : `Auftrag: ${t(l.titel)}`; },
  marke() {
    const { ctx } = this, an = this.frei(), p = ctx.player?.vehicle?.pos ?? ctx.player?.pos; for (const l of this.liste) {
      const k = 'mission:' + l.id, text = this.schild(l); if (an !== l.an || text !== l.text) { l.an = an; l.text = text; ctx.ui.marker(k, an ? { x: l.start.x, y: ctx.world.height(l.start.x, l.start.z) + 2.4, z: l.start.z, label: text, color: GOLD, icon: 'feder' } : null); if (!l.ab) l.ab = ctx.interact.add({ x: l.start.x, z: l.start.z, r: 4.5, key: 'talk', prio: 3, label: () => ({ de: this.schild(l) }), enabled: () => this.frei(), action: () => { this.start(l.id); } }); }
      const nah = an && p && hypot(p.x - l.start.x, p.z - l.start.z) < 260; if (nah && !l.ring) l.ring = this.schein(l.start.x, l.start.z); if (l.ring) l.ring.visible = nah;
    }
  },
  /** goldener Schein am Boden, von Weitem zu sehen */
  schein(x, z) {
    const { THREE: T, scene, world } = this.ctx, g = new T.Group(), m = (o) => new T.MeshBasicMaterial({ color: GOLD, transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false, ...o }), r = new T.Mesh(new T.RingGeometry(2.1, 2.5, 48).rotateX(-PI / 2), m({ opacity: .75, polygonOffset: true, polygonOffsetFactor: -4 })), z_ = new T.CylinderGeometry(2.3, 2.3, 3.2, 40, 1, true), c = new Float32Array(z_.attributes.position.count * 4); for (let i = 0; i < c.length / 4; i++) c.set([1, 1, 1, z_.attributes.position.getY(i) > 0 ? 0 : .34], i * 4); z_.setAttribute('color', new T.BufferAttribute(c, 4)); const w = new T.Mesh(z_, m({ vertexColors: true })); w.position.y = 1.6; r.position.y = .07;
    let h = -1e9; for (const [a, b] of [[0, 0], [2.3, 0], [-2.3, 0], [0, 2.3], [0, -2.3]]) h = max(h, world.ground(x + a, z + b, world.height(x + a, z + b) + 2, .3).y); g.add(r, w); g.position.set(x, h, z); g.name = 'mission-schein'; scene.add(g); return g;
  },
  app() { return { id: 'auftraege', title: { de: 'Aufträge' }, icon: 'feder', order: 2.4, badge: () => this.liste.filter((l) => !l.mal).length || '', render: (el, { ui, phone }) => {
    const an = this.lauf, kopf = an ? `<div class="zettel jetzt"><b>${esc(t(an.m.titel))} läuft</b><div class="knoepfe" style="margin-top:.6em"><button class="knopf klein" data-aus>Auftrag abbrechen</button></div></div>` : '';
    el.innerHTML = kopf + this.liste.map((l) => { const b = l.beste; return `<div class="zettel"><b>${esc(t(l.titel))}${l.mal ? ' · geschafft' : ''}</b><p>${esc(t(l.unter))}</p><p>${esc(t(l.kurz))}</p>${b && l.m.coup ? `<p>${esc(l.m.bestes(b))}</p>` : b ? `<p>Bestes Zeugnis ${komma(b.schnitt)}${b.uhr ? `, Ankunft ${zeit(b.uhr)}` : ''}, Lernkarten ${zahl(b.karten)} von 5. Gefahren: ${l.mal}-mal.</p>` : ''}${an ? '' : `<div class="knoepfe" style="margin-top:.6em"><button class="knopf klein rot" data-los="${esc(l.id)}">Jetzt fahren</button><button class="knopf klein" data-weg="${esc(l.id)}">Weg zeigen</button></div>`}</div>`; }).join('') + (this.ctx.story?.active && !an ? '<p>Erst die Geschichte. Käthe kann nicht an zwei Orten zugleich drängeln.</p>' : '');
    el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if ('aus' in b.dataset) { phone.close(); this.stop(); } else if (b.dataset.los) { if (this.ctx.story?.active) return ui.toast('Erst die Geschichte zu Ende oder im Menü verlassen.', { icon: 'story' }); phone.close(); setTimeout(() => this.start(b.dataset.los), 80); } else if (b.dataset.weg) { const l = this.liste.find((q) => q.id === b.dataset.weg); this.ctx.map?.setRoute?.(l.start.x, l.start.z, { label: l.titel }); ui.toast(l.m.coup ? 'Weg zum Markt eingezeichnet.' : 'Weg zur Schlosskirche eingezeichnet.', { icon: 'weg' }); phone.close(); } });
  } }; },

  update(dt, ctx) {
    const L = this.lauf; if (L) { if (L.zeit === L.s.zeit) L.s.update(dt); L.zeit = L.s.zeit; this.bot?.update(dt); } // sonst läuft die Szene schon über story.update
    this.gemeinsam.taste(); this.gemeinsam.bild(); if ((this.takt -= dt) <= 0) { this.takt = .4; this.marke(); this.ruf(); }
    const p = ctx.player, v = p?.vehicle; let nah = null; if (v && !L && abs(v.speed ?? 0) < 4) for (const l of this.liste) if (hypot(v.pos.x - l.start.x, v.pos.z - l.start.z) < 6 && this.frei()) nah = l; // auch vom Sattel aus
    if (nah !== this.nah) { this.nah = nah; ctx.ui.prompt('mission:marke', nah ? `[${t(ctx.input.label('talk'))}] ${this.schild(nah)}` : null, { key: 'talk', label: nah && this.schild(nah) }); } if (nah && ctx.input.pressed('talk') && !p.locked && !ctx.ui.isOpen?.()) { ctx.input.eat('talk'); this.start(nah.id); }
  },

  // ---------------------------------------------------------------- Selbsttest
  async probe(id, o = {}) {
    id ??= this.liste[0]?.id; const fehler = [], alt = console.error; console.error = (...a) => { fehler.push(a.map((x) => x?.stack?.slice(0, 400) ?? String(x)).join(' ')); alt(...a); }; const prot = this.prot = [], t0 = performance.now(), sek = () => Math.round((performance.now() - t0) / 100) / 10; const vor = this.log; this.log = (x) => prot.push(`${sek()}s ${x}`); this.sprung = !!o.sprung; this.bot = o.sprung ? null : new Bot(this, o.raffer ?? 4); if (this.bot) { this.bot.filme = !!o.filme; this.bot.tapsig = o.art === 'tapsig'; } if (o.wagen) { const { vehicles, player } = this.ctx, v = vehicles.spawn(o.wagen, -386, -24, 1.35, {}); if (player.vehicle) player.exit?.(true); player.enter(v); await schlaf(400); } let halt = null, off = null, ende = null;
    try {
      const r = await Promise.race([this.start(id, { halt: o.halt }).then((z) => ({ z })), schlaf((o.sek ?? 90) * 1000).then(() => 'Zeit um'), new Promise((ok) => { if (o.bis) off = this.ctx.bus.on('story:step', (e) => { if (e.id === o.bis) { halt = e.id; ok('angehalten'); } }); })]);
      ende = { ok: !!r?.z || r === 'angehalten', grund: r?.z !== undefined ? undefined : r, bei: this.lauf?.s.schritt ?? null, s: Math.round(this.s), uhr: this.uhr == null ? null : zeit(this.uhr), vmax: this.bot && Math.round(this.bot.vmax * 3.6), zaehler: this.lauf?.s.W?.zaehler, zeugnis: r?.z ?? null, protokoll: prot, fehler: fehler.slice(0, 8) }; if (r === 'Zeit um') await this.stop();
    } finally { console.error = alt; off?.(); this.log = vor; this.bot?.weg(); this.bot = null; this.sprung = false; void halt; } return ende;
  },
};
