// Aufträge in der freien Stadt: große Fahrten mit Mitfahrer, Uhr, Verfolgern und Zeugnis. Drehbücher liegen in ./missionen/m1.js, m2.js …, Vorgabe: docs/MISSION.md.
//
// ctx.missionen
//   liste                              [{ id, titel, unter, kurz, start: {x, z}, mal, beste: { schnitt, uhr, karten } | null }]
//   aktiv, s, uhr                      Kennung | null, Fortschritt auf der Linie in m, Sekunden seit 9:00:00 | null (ohne Uhr)
//   start(id, { halt })                -> Promise<Zeugnis | null>; halt: Kennung eines Zwischenhalts, dort beginnt es rollend
//   stop()                             bricht ab, räumt alles auf
//   probe(id, { halt, bis, sek = 90, raffer = 4, sprung })  -> { ok, bei, s, protokoll, fehler, zeugnis }   ein Fahrer fährt die ganze Strecke wirklich ab (raffer = Zeitraffer), Filme und Gespräche laufen gekürzt.
//                                      sprung: true springt statt zu fahren (schneller Durchlauf wie story.probe); bis: hält beim Beginn dieses Schritts an und lässt die Mission weiterlaufen
// Ereignisse: mission:start {id}, mission:halt {id, halt, s}, mission:ende {id, geschafft, zeugnis}
//
// DREHBUCH  export default { id, titel, unter, kurz, marke: {x, z}, start: {x, z, heading, hour, weather}, linie, weg: [[s, Name], …], breit: [[von, bis, m], …] (dort parkt niemand so nah an der Linie), rollen, schritte: [Kennungen in Reihenfolge], halte: [{ id, schritt, s, name, uhr, x?, z?, h? }], async run(s, W) { return Zeugnis; } }
//   s ist die Szene aus story-szene.js (npc, step, pending, tick, merke …). Gesprochen wird nur über W.anzeige.sag.
//   W.fahrt    s, seit, d (Abstand zur Linie), v, art 'zweirad'|'auto'|'fuss', von(s, bis) neu setzen, bei(s, fn) -> abmelden, bis(s) -> Promise
//   W.uhr      jetzt, frei (ohne Uhr), an(ja), bei(sek, fn) -> abmelden
//   W.wagen    v (das Fahrzeug der Mission), sitz(v) -> { art, zeile } | null, hol(q), auf() Fahrer und Käthe sitzen auf, rolle(q, { tempo, blende })
//   W.zaehler  rempler, stuerze: zählt von selbst;  W.stopp {x, z, r} | null: hier soll angehalten werden (Marke und Probefahrer)
//   W.weg      { bis: s | null }: so weit zeigen Minikarte und Wegpunkte (m.weg: [[s, Name], …]) die Strecke, null = der Spieler soll selbst entscheiden
//   W.fertig(z) speichert und zahlt aus, ergänzt geld, post, neu;  W.vonVorn(halt), W.ende() beenden diesen Anlauf
//   W.fahndung, W.kulisse, W.kino, W.anzeige   Griffe aus mission-*.js; fehlt ein Teil oder wirft er, springt die Notfassung unten ein
import { Szene, Stopp, schlaf, stelleWagen } from './story-szene.js';
import { figur } from './story-figuren.js';
import { obj, zahl } from './shop-stand.js';
import { t } from '../core/i18n.js';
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
  von(s, bis = this.linie.L) { this.s = this.ab = s; this.ende = bis; this.stand = this.fern = 0; }
  #tick(dt) {
    const p = this.#S.pos, von = max(this.ab - 2, this.s - 60), q = this.linie.suche(p.x, p.z, (von + this.s + 60) / 2, (this.s + 60 - von) / 2), alt = this.s; // nie vor den Beginn des Schritts: am Versteck liegen Hin- und Rückweg aufeinander
    this.seit = q.seit; this.d = q.d;
    if (q.d < 35) this.s = max(this.s, min(q.s, this.ende)); // weit neben der Linie: nur ein Wiedereinstieg weiter vorn zählt
    else if ((this.#suche -= dt) <= 0) { this.#suche = .5; const w = this.linie.suche(p.x, p.z, this.s + 450, 450); if (w.d < 14 && w.s > this.s) this.s = min(w.s, this.ende); }
    if (!this.#S.ctx.player.locked) { if (this.s > alt + .02) this.stand = 0; else this.stand += dt; this.fern = q.d > 80 ? this.fern + dt : 0; }
    if (this.#B.size) { const L = [...this.#B].filter((b) => this.s >= b.s).sort((a, b) => a.s - b.s); for (const b of L) if (this.#B.delete(b)) try { b.fn(); } catch (e) { if (!(e instanceof Stopp)) console.error('[mission] bei', b.s, e); } }
  }
  /** fn() einmal, sobald der Spieler s erreicht. Endet mit dem Schritt, in dem es angemeldet wurde, wenn er neu beginnt */
  bei(s, fn) { const b = { s, fn }; this.#B.add(b); return this.#S.merke(() => this.#B.delete(b)); }
  bis(s) { const S = this.#S, sys = S.sys; return S.pending((ok) => S.tick(() => { if (this.s >= s) ok(); }), sys.faehrt ? undefined : async (ok) => { if (S.springt) return; S.springt = true; try { await S.W.wagen.rolle({ ...this.linie.an(s) }, { blende: !S.auto, tempo: 8 }); this.s = max(this.s, s); ok(); } catch (e) { if (!(e instanceof Stopp)) throw e; } finally { S.springt = false; } }); }
}
class Uhr {
  #an = false; #B = new Set();
  constructor(s, frei) {
    this.jetzt = 0; this.frei = !!frei; const { player, ui } = s.ctx; s.tick((dt) => { if (this.#an && !player.locked && !ui.isOpen?.() && !s.W?.kino?.film) this.jetzt += dt; for (const b of [...this.#B]) if (this.#an && this.jetzt >= b.t) { this.#B.delete(b); if (!this.frei) b.fn(); } });
    this.bei = (t, fn) => { const b = { t, fn }; this.#B.add(b); return s.merke(() => this.#B.delete(b)); };
  }
  an(ja = true) { this.#an = !!ja; }
}

// ------------------------------------------------------------------ Fahrzeug und Mitfahrerin
const LAUFZEILE = { motorrad: 'Wo ist denn hier der Gepäckträger? Ach. Das bin ich.', rad: 'Fahrrad. Na gut. Ich tret im Geiste mit.', auto: 'Im Auto? Da sieht ja keiner meine Frisur.', trabant: 'Ein Trabi. Dann sind wir um zehn nach zehn da.', scooter: 'Da passt nur einer drauf. Und der bin nicht ich.', nein: 'Damit? Nee. Nimm die Schwalbe.' };
class Wagen {
  constructor(s, W) { this.s = s; this.W = W; this.v = null; }
  /** Wo sitzt Käthe? null = damit fährt sie nicht mit */
  sitz(v) {
    if (!v) return null; if (v.pillion || v.type === 'moped') return { art: 'sozius' }; if (v.type === 'escooter' || v.kind === 'bike' && v.dims.l < 1.3) return { art: null, zeile: LAUFZEILE.scooter };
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
    const k = this.s.figuren.get('kaethe'), a = this.sitz(v); if (!k || !a?.art) return; k.setVisible(true); const st = v.seat ?? { x: 0, y: .8, z: 0 };
    if (a.art === 'sozius') k.mitfahren(v); else if (a.art === 'vorn') k.mitfahren(v, { x: -(st.x || -.36), y: st.y, z: st.z }); else if (a.art === 'kiste') k.mitfahren(v, { x: 0, y: st.y - .25, z: -.55 }); else k.mitfahren(v);
  }
  /** Fahrer und Käthe sitzen, der Motor läuft */
  auf(v = this.v, motor = true) { const { player } = this.s.ctx; if (!v) return; if (player.vehicle !== v) { v.schonAn = motor; player.enter(v); v.schonAn = false; } this.kaethe(v); if (motor) v.starten?.(true); }
  /** rollend auf die Linie; blende: vorher und nachher kurz dunkel */
  async rolle(q, o = {}) {
    const { s } = this, { ctx } = s; if (o.blende) await s.fade(true, 250); if (ctx.player.vehicle && ctx.player.vehicle !== this.v && this.sitz(ctx.player.vehicle)?.art) this.nimm(ctx.player.vehicle); await ctx.world.loadAround?.(q.x, q.z, 500); s.check(); const v = this.hol(q); if (!v) { ctx.player.teleport(q.x, q.z, q.h); if (o.blende) await s.fade(false, 250); return; }
    this.auf(v); const n = o.tempo ?? 8; v.vel?.set?.(-sin(q.h) * n, 0, -cos(q.h) * n); if ('speed' in v) try { v.speed = n; } catch { /* nur lesbar */ } if (ctx.cam) { ctx.cam.yaw = q.h; ctx.cam.snap?.(true); } if (o.blende) await s.fade(false, 250);
  }
}

// ------------------------------------------------------------------ Notfassungen: damit läuft das Drehbuch auch ohne die Teile B bis E
const NOT = {
  anzeige(s, { rollen = {} } = {}) {
    const { ui, audio } = s.ctx, Q = []; let L = null, pu = '', still_ = false; const hud = new Map(), zeig = () => ui.hud('mission', hud.size ? [...hud].map(([label, value]) => ({ label, value })) : null), setz = (k, w) => { if (hud.get(k) === w) return; w == null ? hud.delete(k) : hud.set(k, w); zeig(); };
    const flach = (z) => [z, ...(z.kette ?? [])], beginne = (e) => { const z = e.l[e.i], d = { ...figur(z.wer), ...rollen[z.wer] }, text = t(z.text), ms = s.auto ? 60 : z.ms ?? klemm(1000 + text.length * 50, 1300, 6500); L = { e, z, t: ms / 1000 }; s.karten.zeile(z.wer, d, text, ms, false); if (!s.auto) audio.play('blabla', { silben: Math.round(text.length / 3.4), ton: d.ton, tempo: d.tempo, seed: d.seed, telefon: !!z.art && z.art !== 'da', frage: text.endsWith('?'), vol: .5 }); z.tun?.(s); };
    s.tick((dt) => { if (L) { if ((L.t -= dt) > 0 && !(s.W?.kino?.film && L.t < 900 && s.ctx.input.pressed('jump'))) return; const { e } = L; s.karten.leer(); L = null; if (++e.i < e.l.length) return beginne(e); e.ok(true); } for (let i = 0; i < Q.length; i++) { const q = Q[i]; if ((q.alt += dt) > [0, 1e9, 6, 2][q.rang]) { Q.splice(i--, 1); q.ok(false); } } Q.sort((a, b) => a.rang - b.rang); while (!L && Q.length && !(still_ && !s.W?.kino?.film)) { const q = Q.shift(); if (q.l[0].gilt && !q.l[0].gilt()) q.ok(false); else beginne(q); } });
    s.merke(() => ui.hud('mission', null));
    return { bereit: Promise.resolve(), titel: ({ titel, unter }) => { ui.banner(t(titel), t(unter), { big: true }); return Promise.resolve(); }, auftrag: (x) => ui.objective(x ?? null), uhr: (n) => setz('Uhr', n == null ? null : zeit(n)), puls: (f) => { const w = f ? `${Math.round(f.puls)}` : null; if (w !== pu) setz('Bolles Puls', pu = w); }, stueck: still, griff: still, karten: still, halt: (n) => ui.toast(`Halt: ${n}`),
      sag: (z) => s.pending((ok) => { if (z.sofort && L) { const e = L.e; L = null; e.ok(true); } Q.push({ l: flach(z), i: 0, rang: z.rang ?? 2, alt: 0, ok }); }), schweig: (an) => { still_ = !!an; }, get redet() { return L?.z.wer ?? null; },
      nochmal: ({ grund }) => s.frage(grund, ['Ab letztem Halt', 'Von vorn', 'Ohne Uhr fahren', 'In die Stadt'], 'kaethe').then((n) => ['halt', 'vorn', 'ohneUhr', 'stadt'][n]), zeugnis: (z) => s.frage(`Zeugnis: ${komma(z.schnitt)}, ${z.praedikat}. Ankunft ${z.frei ? 'ohne Uhr' : zeit(z.uhr)}. ${z.geld} €.`, ['In die Stadt', 'Noch einmal'], 'kaethe').then((n) => n ? 'nochmal' : 'stadt'), weg: still };
  },
  fahndung(s, { fahrt }) {
    const { bus } = s.ctx; const F = { bereit: Promise.resolve(), puls: 62, art: 'aus', ziel: null, sieht: false, abstand: 999, griffStand: null, stufe: 0, min: 62, max: 190, alt: 0 }; let rauf = 0;
    s.tick((dt) => { if (F.art === 'abhaengen') { const o = fahrt.s > 505 && fahrt.s < 830 ? -6 : 2; F.puls += (F.puls < F.min ? 12 : F.puls > F.max ? -12 : o) * dt; if (F.puls + o * dt > F.min && F.puls + o * dt < F.max === false) F.puls = klemm(F.puls, F.min - 12, F.max + 12); } else if (F.art === 'anlocken') { rauf += dt; F.puls = min(190, F.puls + (rauf > F.sek ? 3 : 2) * dt); } F.puls = klemm(F.puls, 62, 190); const n = F.puls < 80 ? 0 : F.puls < 100 ? 1 : F.puls < 120 ? 2 : F.puls < 140 ? 3 : F.puls < 160 ? 4 : 5; if (n !== F.stufe) { const vorher = F.stufe; F.stufe = n; bus.emit('mission:stufe', { stufe: n, vorher, puls: F.puls }); } });
    return Object.assign(F, { starte(art, o = {}) { F.art = art; rauf = 0; if (o.puls) F.puls = o.puls; F.ziel = art === 'anlocken' ? o.ziel ?? 150 : null; F.sek = o.sek ?? 35; F.min = o.min ?? 62; F.max = o.max ?? 190; }, grenzen(a, b) { F.min = a; F.max = b; }, setze(p) { F.puls = p; }, halt() { F.art = 'aus'; F.ziel = null; }, wagen: () => null, stelle: still, folge: still, fort: still, zufuss: still, sperre: still, oeffne: () => Promise.resolve(), weg: still,
      versteckt({ x, z, r = 8, sek = 6 }) { let n = 0; return s.pending((ok) => s.tick((dt) => { n = s.weit({ x, z }) < r && abs(s.player.vehicle?.speed ?? 0) < .6 ? n + dt : 0; if (n > sek) ok({ entdeckt: 0 }); }), (ok) => ok({ entdeckt: 0 })); },
      griff({ bis }) { let n = 0; return s.pending((ok) => s.tick((dt) => { n += dt; if (n > 3.5 || fahrt.s > bis) ok(n > 3.5 ? 'gepackt' : 'geworfen'); }), (ok) => ok('gepackt')); } });
  },
  kulisse(s, { linie, fahrt }) {
    const T = s.T, D = new Map(), P = { kaethe: [-376, -14.5, .3], du: [-374.6, -16.4, .5], bolle: [-318, -12, 1.6], fahrzeug: [-383, -21, 1.35], jona: [20, 9.5, 0], kalle: [783, -1003.5, 1.4], hausmeister: [951.5, -1080.5, PI], bank1: [970, -1065.6, PI], bank2: [971, -1065.8, PI], bank3: [972, -1066, PI], bank4: [973, -1066.2, PI], bank5: [974, -1066.4, PI], baum: [952, -1081, PI], zettel: [955, -1065, 0] };
    const karten = [[1, 1517, 285, .9], [2, 1521, 655, .9], [3, 1522, 1230, 1.2], [4, 1525, 1480, 1.2], [5, 1534, 2505, 0]].map(([nr, jahr, m, seit]) => ({ nr, jahr, s: m, ...linie.an(m, seit), y: 0, da: false }));
    s.tick(() => { for (const k of karten) if (!k.da && k.nr < 5 && abs(fahrt.s - k.s) < 4 && s.weit(k) < 1.9) { k.da = true; s.ctx.bus.emit('mission:karte', { nr: k.nr, jahr: k.jahr }); } });
    return { bereit: Promise.resolve(), akt: still, karten, kartenNeu(n) { for (const k of karten) k.da = n.includes(k.nr); }, rampe: { x: 790.4, z: -1006, h: -1.543, lang: 6, breit: 3.4, hoch: 1.3, s: 2498 }, martin: still, jubel: still, weg: still,
      ding(n) { let o = D.get(n); if (!o) { const [b, h, l] = { bratwurst: [.04, .04, .2], mettbroetchen: [.11, .07, .11], megafon: [.18, .18, .3], handtasche: [.3, .22, .12] }[n] ?? [.16, .003, .22]; o = new T.Mesh(new T.BoxGeometry(b, h, l), new T.MeshStandardMaterial({ color: { bratwurst: '#a4582c', mettbroetchen: '#d9a066', handtasche: '#4a2c22', megafon: '#efe9dc' }[n] ?? '#f1ead6' })); D.set(n, o); s.merke(() => { o.removeFromParent(); o.geometry.dispose(); o.material.dispose(); }); } return o; },
      punkt(n) { const [x, z, h] = P[n] ?? P.kaethe, q = s.frei(x, z, .45, 6); return { x: q.x, y: s.y(q.x, q.z), z: q.z, h }; } };
  },
  kino(s) {
    const { ctx } = s, C = { bereit: Promise.resolve(), film: null, blick: () => Promise.resolve(), aus() { ctx.cam.override(null); }, weg() { ctx.time.scale = 1; ctx.cam.override(null); },
      async zeige(name, { zeilen = [], sag }) { C.film = name; ctx.player.lock('mission-film'); s.karten.balken(true, 1, true); let aus = false; const off = s.tick(() => { if (ctx.input.pressed('pause')) { ctx.input.eat('pause'); aus = true; } }); try { for (const z of zeilen) { if (aus) { z.tun?.(s); continue; } await sag(z); } } finally { off(); C.film = null; if (!s.tot) { s.karten.balken(false); ctx.player.unlock('mission-film'); } } return aus ? 'uebersprungen' : 'fertig'; },
      zeitlupe(k, sek) { if (s.auto) return Promise.resolve(); let n = 0; return s.pending((ok) => { const a = s.tick(() => { n += ctx.time.real; ctx.time.scale = n > sek ? 1 : k; if (n > sek) ok(); }); return () => { a(); ctx.time.scale = 1; }; }, (ok) => ok()); } }; s.merke(() => C.weg()); return C;
  },
};
/** Griff eines Teils, abgesichert: Fehlt etwas oder wirft es, übernimmt die Notfassung */
function sicher(name, griff, bau) {
  let not = null; const N = () => not ??= bau(), F = new Map(), pech = (k, e) => console.error(`[mission] ${name}.${k}`, e);
  return new Proxy({}, {
    get(_, k) { if (typeof k === 'symbol' || k === 'then') return undefined; const v = k in griff ? griff[k] : N()[k]; if (typeof v !== 'function') return v; let f = F.get(k); if (!f) F.set(k, f = (...a) => { let r; try { r = (k in griff ? griff : N())[k](...a); } catch (e) { if (e instanceof Stopp) throw e; pech(k, e); return N()[k]?.(...a); } if (typeof r?.catch === 'function') return r.catch((e) => { if (e instanceof Stopp) throw e; pech(k, e); return N()[k]?.(...a); }); return r; }); return f; },
    set(_, k, w) { griff[k] = w; return true; }, has: (_, k) => k in griff,
  });
}

// ------------------------------------------------------------------ Probefahrer
const TEMPO = { schlossstr: 13, markt: 12, gasse: 9.5, passage: 11, kloster: 9.5, versteck: 7, zurueck: 7, buerger: 13, luther: 15, scholl: 15, stern: 12, linden: 9, schiller: 14, schule: 7 };
class Bot {
  constructor(sys, raffer) { this.sys = sys; this.raffer = max(1, raffer | 0); this.fest = 0; this.rueck = 0; this.mal = 0; this.P = null; this.lauf = true; this.stoesse = 0; this.vmax = 0; const { ctx } = sys; const rAF = () => { if (!this.lauf) return; requestAnimationFrame(rAF); const L = sys.lauf; if (!L || ctx.paused || ctx.player.locked || L.s.W?.kino?.film) return; for (let i = 1; i < this.raffer; i++) { const dt = min(.034, max(.016, ctx.time.dt || .016)); ctx.time.now += dt; for (const n of ['vehicles', 'player', 'traffic', 'peds', 'story', 'missionen']) try { ctx[n]?.update?.(dt, ctx); } catch (e) { console.error('[probe]', n, e); } } }; requestAnimationFrame(rAF); }
  weg() { this.lauf = false; if (this.v) this.v.auto = this.alt ?? false; this.v = null; }
  #linie(l) {
    const P = [], D = 1.5, T = Object.entries(l.teile); for (let m = 0; m <= l.L; m += D) { const q = l.an(m); P.push({ x: q.x, z: q.z, V: TEMPO[(T.find(([, a]) => m < a.bis) ?? T.at(-1))[0]] ?? 10 }); } const n = P.length;
    for (let k = 0; k < 3; k++) { let vx = P[0].x, vz = P[0].z; for (let i = 1; i < n - 1; i++) { const { x, z } = P[i]; P[i].x = (vx + 2 * x + P[i + 1].x) / 4; P[i].z = (vz + 2 * z + P[i + 1].z) / 4; vx = x; vz = z; } }
    P.forEach((b, i) => { const a = P[max(0, i - 3)], c = P[min(n - 1, i + 3)], w = abs(dreh(atan2(c.x - b.x, c.z - b.z) - atan2(b.x - a.x, b.z - a.z))), d = hypot(c.x - a.x, c.z - a.z) / 2 || 1; b.v = i < 3 || i > n - 4 ? b.V : max(2.4, min(b.V, sqrt(5.4 * max(1.4, d / max(w, 1e-3))))); }); for (let i = n - 2; i >= 0; i--) P[i].v = min(P[i].v, sqrt(P[i + 1].v ** 2 + 2 * 3.8 * D)); return P;
  }
  update(dt) {
    const { ctx, lauf: L } = this.sys, { player } = ctx, v = player.vehicle; if (!L || !v || !L.s.W) return; const { fahrt, wagen } = L.s.W; if (this.v !== v) { if (this.v) this.v.auto = this.alt ?? false; this.v = v; this.alt = v.auto; } v.auto = true; const c = v.controls, P = this.P ??= this.#linie(fahrt.linie), D = 1.5, x = v.pos.x, z = v.pos.z, V = max(.1, abs(v.speed ?? 0)); Object.assign(c, { boost: 0, pitch: 0, handbrake: 0, horn: false });
    if (player.locked || L.s.W.kino.film) { Object.assign(c, { throttle: 0, steer: 0, brake: 1 }); this.fest = 0; return; } this.vmax = max(this.vmax, V);
    if (this.rueck > 0) { this.rueck -= dt; c.throttle = v.core && !v.input ? -1 : -1; c.brake = 0; c.steer = this.seite; return; }
    const bi = min(P.length - 1, Math.round(fahrt.s / D)), grenze = min(P.length - 1, Math.round(fahrt.ende / D)), k = min(grenze, bi + Math.ceil(max(2.6, V * .45) / D)), h = L.s.W.stopp; let tx = P[k].x, tz = P[k].z, soll = min(P[bi].v, P[min(P.length - 1, bi + 2)].v);
    if (h) { const d = hypot(h.x - x, h.z - z); if (d < max(6, h.r)) { tx = h.x; tz = h.z; } soll = d < min(3, h.r * .5) ? 0 : min(soll, sqrt(2 * 2.4 * max(.2, d - 2))); } else if (fahrt.ende - fahrt.s < 1 && fahrt.ende < fahrt.linie.L - 5 && !h) soll = 2;
    const e = dreh(atan2(-(tx - x), -(tz - z)) - v.heading), zwei = v.kind === 'moto' || v.kind === 'bike'; c.steer = soll === 0 ? 0 : zwei ? klemm(-(e * 4.6 - (v.w?.y ?? 0) * .25) / (V / hypot(1.95, V * V / 9.15)), -1, 1) : klemm(-e * 2.4, -1, 1); if (abs(e) > .9) soll *= .4; const f = soll - V;
    c.throttle = f > 0 ? klemm(f * .6 + .25, 0, 1) : zwei && f < -.6 ? klemm(f * .35, -1, 0) : 0; c.brake = soll === 0 ? 1 : f < -.6 && !zwei ? klemm(-f * .3, 0, 1) : 0; if (soll === 0) c.throttle = 0;
    if (V < .6 && soll > 1.5 && !(v.sturzT > 0) && !v.liegt) { if ((this.fest += dt) > 2.6) { this.fest = 0; this.mal++; this.seite = Math.random() < .5 ? -1 : 1; this.sys.log(`  hängt bei s ${Math.round(fahrt.s)} (${x.toFixed(1)}, ${z.toFixed(1)})`); if (this.mal > 2) { this.mal = 0; const q = fahrt.linie.an(min(fahrt.ende, fahrt.s + 5)); wagen.rolle(q, { tempo: 5 }).catch(still); this.sys.log('  umgesetzt'); } else this.rueck = 1.2; } } else if (V > 3) this.fest = 0;
  }
}

export default {
  id: 'missionen', liste: [], aktiv: null, lauf: null, bot: null, sprung: false, bereit: false,
  async init(ctx) {
    this.ctx = ctx; const S = this, L = (await Promise.all(Object.entries(dateien).map(async ([p, f]) => { try { return (await f()).default; } catch (e) { console.error('[missionen]', p, e); return null; } }))).filter((m) => m?.id && m.run); this.alle = new Map(L.map((m) => [m.id, m]));
    this.liste = L.map((m) => ({ id: m.id, titel: m.titel, unter: m.unter, kurz: m.kurz, start: m.marke ?? m.start, get mal() { return zahl(S.stand[m.id]?.mal); }, get beste() { const b = obj(S.stand[m.id]?.beste); return Number.isFinite(b.schnitt) ? b : null; } }));
    ctx.bus.on('ready', () => { ctx.ui.phone?.register?.(this.app()); }); ctx.bus.on('play', () => { this.bereit = true; }); this.takt = 0; this.ring = null;
    addEventListener('unhandledrejection', (e) => { if (e.reason instanceof Stopp) e.preventDefault(); });
  },
  get stand() { return obj(this.ctx.save.get('missionen', null)); },
  get s() { return this.lauf?.s.W?.fahrt?.s ?? 0; },
  get uhr() { const u = this.lauf?.s.W?.uhr; return u && !u.frei ? u.jetzt : null; },
  log(x) { this.prot?.push(x); },
  /** wo darf man anfangen: weder Geschichte noch Minispiel noch Arbeit */
  frei() { const { ctx } = this; return this.bereit && !this.lauf && !this.beginnt && !ctx.story?.active && !ctx.minigames?.active; },

  // ---------------------------------------------------------------- Starten und beenden
  async start(id, o = {}) {
    id ??= this.liste[0]?.id; const m = this.alle.get(id), { ctx } = this; if (!m || this.beginnt) return null; this.beginnt = true;
    try {
      if (this.lauf) await this.stop(); if (ctx.story?.active) await ctx.story.stop?.(); if (ctx.minigames?.active) { ctx.minigames.quit?.(); for (let i = 0; i < 40 && ctx.minigames.active; i++) await schlaf(50); }
      ctx.jobs?.cancel?.(); ctx.schwalbe?.sozius?.weg?.(true); ctx.ui.phone?.close?.(); if (!ctx.playing) ctx.play();
    } finally { this.beginnt = false; }
    let halt = o.halt ?? null, r; const runde = { mal: 0, frei: false, gehoert: new Set() }; for (;;) { r = await this.spiele(m, halt, runde); if (!r.neu) return r.zeugnis; halt = r.neu === 'ganz' ? null : r.neu; runde.mal++; }
  },
  async stop() { const L = this.lauf; if (!L) return; L.s.brich(new Stopp('ende')); for (let i = 0; i < 80 && this.lauf === L; i++) await schlaf(25); },
  /** ein Anlauf vom Anfang oder von einem Halt bis zum Zeugnis -> { zeugnis, neu: Halt | 'ganz' | null } */
  async spiele(m, halt, runde) {
    const { ctx } = this, S = this, { player } = ctx, story = ctx.story ?? {}, alt = { ohnePolizei: story.ohnePolizei, vorrang: story.vorrang }, H = m.halte.find((h) => h.id === halt), n = H ? m.schritte.indexOf(H.schritt) : 0;
    const sys = { ctx, get faehrt() { return !!S.bot; }, get auto() { return S.sprung || !!S.bot && (player.locked || !!s.W?.kino?.film || ctx.ui.isOpen?.() || !!s.kurz); }, speichere: still, log: (x) => S.log(x + (s.W ? ` · s ${Math.round(s.W.fahrt.s)} · ${zeit(s.W.uhr.jetzt)}` : '')), get wege() { return story.wege; }, set wege(w) { story.wege = w; } };
    story.active = true; story.ohnePolizei = true; story.vorrang = true; story.marke?.(false); const s = new Szene(sys, { id: m.id, title: m.titel }, { schritte: m.schritte.slice(0, max(0, n)), data: {}, belohnung: [], zeit: 0 }); story.szene = s; this.lauf = { id: m.id, s, m }; this.aktiv = m.id; this.marke(); player.lock('mission'); ctx.bus.emit('mission:start', { id: m.id });
    let zeugnis = null, neu = null, fertig = false, W = null;
    try {
      const start = player.vehicle, dunkel = s.fade(true, 250), module = this.module ??= {}; await Promise.all([dunkel, ...Object.entries(teile).map(async ([p, f]) => { const k = /mission-(\w+)\.js/.exec(p)[1]; try { module[k] ??= await f(); } catch (e) { console.error('[mission] Teil', p, e); } })]); s.check();
      W = s.W = { ctx, s, m, runde, halt: H ?? null, abbruch: false, stopp: null, weg: { bis: null }, zaehler: { rempler: 0, stuerze: 0 } }; const { linie, rollen = {} } = m; W.fahrt = new Fahrt(s, linie); W.uhr = new Uhr(s, runde.frei); W.wagen = new Wagen(s, W); W.start = start && W.wagen.sitz(start) ? start : null;
      const teil = (name, o) => { let g = {}; try { g = module[name]?.[name]?.(s, o) ?? {}; } catch (e) { console.error(`[mission] ${name}`, e); g = {}; } const N = () => NOT[name](s, o); return sicher(name, Object.keys(g).length ? g : N(), N); };
      W.anzeige = teil('anzeige', { rollen }); W.fahndung = teil('fahndung', { linie, fahrt: W.fahrt }); W.kulisse = teil('kulisse', { linie, fahrt: W.fahrt }); W.kino = teil('kino', { linie, fahrt: W.fahrt });
      W.vonVorn = (h = 'ganz') => { neu = h; runde.frei = W.uhr.frei; s.brich(new Stopp('ende')); }; W.ende = () => s.brich(new Stopp('ende')); W.fertig = (z) => this.fertig(m, z); W.log = (x) => sys.log(x); this.zaehle(s, W); this.wache(s, W); this.leite(s, W); this.freieBahn(s, W);
      await Promise.race([Promise.all([W.anzeige.bereit, W.fahndung.bereit, W.kulisse.bereit, W.kino.bereit]), schlaf(6000)]).catch((e) => { if (e instanceof Stopp) throw e; console.error('[mission] bereit', e); }); s.check();
      zeugnis = await m.run(s, W); fertig = true; if (W.weiter) neu = W.weiter;
    } catch (e) { if (!(e instanceof Stopp)) { console.error(`[mission] ${m.id}`, e); this.log('FEHLER ' + e.message); ctx.ui.toast('Der Auftrag hat sich verfahren. An der Schlosskirche geht es von vorn los.'); } }
    try { s.dispose(); } catch (e) { console.error('[mission] aufräumen', e); }
    if (story.szene === s) { story.szene = null; story.active = false; story.ohnePolizei = alt.ohnePolizei; story.vorrang = alt.vorrang; } ctx.time.scale = 1; ctx.audio.music?.(null); for (const k of ['mission', 'mission-film', 'story']) player.unlock(k); ctx.ui.objective(null); ctx.ui.prompt('mission', null); player.setVisible?.(true);
    this.lauf = null; this.aktiv = null; if (!neu) story.marke?.(); this.marke(); ctx.bus.emit('mission:ende', { id: m.id, geschafft: fertig, zeugnis }); this.log(fertig ? 'Mission fertig' : 'Mission beendet'); return { zeugnis, neu };
  },
  /** Rempler und Frisur zählen (docs/MISSION.md, Abschnitt 12) */
  zaehle(s, W) {
    const { bus, player, time } = this.ctx, Z = W.zaehler; let zuletzt = -9, wand = -9; const ruhe = () => player.locked || W.kino.film, auf = [
      bus.on('ped:hit', (e) => { if (!e.player || ruhe()) return; Z.rempler++; W.ruf?.('person'); }),
      bus.on('vehicle:crash', ({ v, other, force }) => { const p = player.vehicle; if (!p || ruhe() || v !== p && other !== p) return; if (other) { if (force >= 2.4 && time.now - zuletzt > 1.5) { zuletzt = time.now; Z.rempler++; W.ruf?.('auto'); const q = other === p ? v : other; this.log(`  Rempler ${force.toFixed(1)} mit ${q.type}${q.driver ? ' (' + q.driver + ')' : ''} bei s ${Math.round(W.fahrt.s)}, ich ${(p.speed ?? 0).toFixed(1)} m/s, er ${(q.speed ?? 0).toFixed(1)}, Abstand ${hypot(q.pos.x - p.pos.x, q.pos.z - p.pos.z).toFixed(1)}`); } } else if (force >= 4.5 && time.now - wand > 1) { wand = time.now; Z.stuerze++; W.ruf?.('wand'); this.log(`  Wand ${force.toFixed(1)} bei s ${Math.round(W.fahrt.s)}`); } else if (force >= 2.5) W.ruf?.('wand'); }),
      bus.on('schwalbe:sturz', ({ v, art }) => { if (v !== player.vehicle && v !== W.wagen.v || ruhe()) return; wand = time.now; Z.stuerze++; W.ruf?.(art === 'wasser' ? 'wasser' : 'sturz'); this.log(`  Sturz (${art ?? ''}) bei s ${Math.round(W.fahrt.s)}`); }),
      bus.on('player:enter', ({ v }) => { if (ruhe() || s.tot) return; const a = W.wagen.sitz(v); if (!a?.art) { if (a?.zeile) W.anzeige.sag({ wer: 'kaethe', text: a.zeile, rang: 1 }).catch(still); return; } const war = W.wagen.v; W.wagen.nimm(v); W.wagen.kaethe(v); if (war !== v && a.zeile) W.anzeige.sag({ wer: 'kaethe', text: a.zeile, rang: 2 }).catch(still); }),
      bus.on('player:exit', () => { if (!ruhe() && !s.tot) W.ruf?.('fuss'); })]; for (const f of auf) if (typeof f === 'function') s.merke(f);
  },
  /** Strecke auf der Minikarte und nächster Wegpunkt im Bild: Die Mission fährt ihre eigene Linie, nicht den kürzesten Weg des Stadtplans */
  leite(s, W) {
    const { map, ui, world } = this.ctx, { linie } = W.m, D = 4, P = []; for (let m = 0; m <= linie.L; m += D) { const q = linie.an(m); P.push({ x: q.x, z: q.z }); } const war = Object.getOwnPropertyDescriptor(map, 'route'), R = { points: [], x: 0, z: 0, label: '', dist: 0, mode: 'car' }; let n = 0, marke = null, zeigt = false; map.clearRoute?.();
    Object.defineProperty(map, 'route', { configurable: true, enumerable: true, get: () => zeigt ? R : null }); s.merke(() => { if (war) Object.defineProperty(map, 'route', war); else delete map.route; ui.marker('mission:weg', null); });
    s.tick((dt) => { if ((n -= dt) > 0) return; n = .25; const { bis } = W.weg, F = W.fahrt, an = bis != null && !W.kino.film && F.s < bis - 6; zeigt = an; let w = null; if (an) { const p = s.pos; R.points = [{ x: p.x, z: p.z }, ...P.slice(Math.ceil((F.s + 3) / D), Math.floor(bis / D) + 1)]; R.dist = bis - F.s; w = (W.m.weg ?? []).find((q) => q[0] > F.s + 14 && q[0] <= bis) ?? null; } if (w !== marke) { marke = w; if (w) { const q = linie.an(w[0]); ui.marker('mission:weg', { x: q.x, y: world.height(q.x, q.z) + 2.6, z: q.z, label: w[1], color: GOLD, icon: 'moped' }); } else ui.marker('mission:weg', null); } });
  },
  /** Auf der Fahrlinie parkt heute niemand: vorhandene Autos am Straßenrand weichen (im Dunkeln, vor dem ersten Bild), neue stellen sich dort nicht hin. m.breit: [[von, bis, Abstand], …] */
  freieBahn(s, W) {
    const { vehicles } = this.ctx, P = vehicles?.parking, { linie, breit = [] } = W.m; if (!P?.clear) return; const imWeg = (x, z) => { const q = linie.suche(x, z); return q.d < (breit.find((b) => q.s > b[0] && q.s < b[1])?.[2] ?? 3.6); }, alt = P.clear;
    P.clear = function (x, z, ...o) { return !imWeg(x, z) && alt.call(this, x, z, ...o); }; s.merke(() => { delete P.clear; if (P.clear !== alt) P.clear = alt; });
    for (const v of [...vehicles.list]) if (v.parked && !v.driver && !v.mine && !v.owned && v !== vehicles.own && v !== W.start && imWeg(v.pos.x, v.pos.z)) { const o = v.slot; vehicles.remove(v); if (o) { o.v = null; P.slots?.delete(o.key); } }
  },
  /** Verfahren oder festgefahren: nach 45 s ohne Fortschritt oder 350 m neben der Strecke hilft eine Taste zurück auf die Linie */
  wache(s, W) {
    const { ui, input, player } = this.ctx; let an = false, taste = false; s.tick(() => { const F = W.fahrt, soll = !player.locked && !W.kino.film && W.wachsam !== false && (F.stand > 45 || F.d > 350 || F.stand > 8 && player.mode === 'swim'); if (soll !== an) { an = soll; ui.prompt('mission', soll ? '[N] Zurück auf die Strecke' : null, { label: 'Zurück auf die Strecke' }); } if (an && !taste && input.keysTyped?.includes('KeyN')) { taste = true; W.wagen.rolle(F.linie.an(F.s), { blende: true, tempo: 6 }).catch(still).finally(() => { taste = false; F.stand = 0; }); } });
  },
  /** Ergebnis speichern, Lohn auszahlen. Ergänzt das Zeugnis um geld, post, neu */
  fertig(m, z) {
    const { save } = this.ctx, st = this.stand, a = obj(st[m.id]), b = Number.isFinite(obj(a.beste).schnitt) ? a.beste : null, erst = !zahl(a.mal), besser = !b || z.schnitt < b.schnitt - 1e-6; z.id = m.id; z.neu = besser; z.geld = erst ? 96 : 15 + (besser ? 10 : 0); z.post = erst;
    const schneller = z.frei ? b?.uhr ?? null : min(b?.uhr ?? 1e9, Math.round(z.uhr)); save.set('missionen', { ...st, [m.id]: { mal: zahl(a.mal) + 1, beste: { schnitt: besser ? z.schnitt : b.schnitt, uhr: schneller === 1e9 ? null : schneller, karten: max(b?.karten ?? 0, z.karten.length) } } }); save.addMoney(z.geld, t(m.titel)); if (z.post) save.addMoney(-10, { de: 'Post von Bolle' }); return z;
  },

  // ---------------------------------------------------------------- Marke am Start und Telefon
  schild(l) { const b = l.beste; return b ? `${t(l.titel)} · Bestes Zeugnis ${komma(b.schnitt)}` : `Auftrag: ${t(l.titel)}`; },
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
    el.innerHTML = kopf + this.liste.map((l) => { const b = l.beste; return `<div class="zettel"><b>${esc(t(l.titel))}${l.mal ? ' · geschafft' : ''}</b><p>${esc(t(l.unter))}</p><p>${esc(t(l.kurz))}</p>${b ? `<p>Bestes Zeugnis ${komma(b.schnitt)}${b.uhr ? `, Ankunft ${zeit(b.uhr)}` : ''}, Lernkarten ${zahl(b.karten)} von 5. Gefahren: ${l.mal}-mal.</p>` : ''}${an ? '' : `<div class="knoepfe" style="margin-top:.6em"><button class="knopf klein rot" data-los="${esc(l.id)}">Jetzt fahren</button><button class="knopf klein" data-weg="${esc(l.id)}">Weg zeigen</button></div>`}</div>`; }).join('') + (this.ctx.story?.active && !an ? '<p>Erst die Geschichte. Käthe kann nicht an zwei Orten zugleich drängeln.</p>' : '');
    el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if ('aus' in b.dataset) { phone.close(); this.stop(); } else if (b.dataset.los) { if (this.ctx.story?.active) return ui.toast('Erst die Geschichte zu Ende oder im Menü verlassen.', { icon: 'story' }); phone.close(); setTimeout(() => this.start(b.dataset.los), 80); } else if (b.dataset.weg) { const l = this.liste.find((q) => q.id === b.dataset.weg); this.ctx.map?.setRoute?.(l.start.x, l.start.z, { label: l.titel }); ui.toast('Weg zur Schlosskirche eingezeichnet.', { icon: 'weg' }); phone.close(); } });
  } }; },

  update(dt, ctx) {
    const L = this.lauf; if (L) { if (L.zeit === L.s.zeit) L.s.update(dt); L.zeit = L.s.zeit; this.bot?.update(dt); } // sonst läuft die Szene schon über story.update
    if ((this.takt -= dt) <= 0) { this.takt = .4; this.marke(); }
    const p = ctx.player, v = p?.vehicle; let nah = null; if (v && !L && abs(v.speed ?? 0) < 4) for (const l of this.liste) if (hypot(v.pos.x - l.start.x, v.pos.z - l.start.z) < 6 && this.frei()) nah = l; // auch vom Sattel aus
    if (nah !== this.nah) { this.nah = nah; ctx.ui.prompt('mission:marke', nah ? `[${t(ctx.input.label('talk'))}] ${this.schild(nah)}` : null, { key: 'talk', label: nah && this.schild(nah) }); } if (nah && ctx.input.pressed('talk') && !p.locked && !ctx.ui.isOpen?.()) { ctx.input.eat('talk'); this.start(nah.id); }
  },

  // ---------------------------------------------------------------- Selbsttest
  async probe(id, o = {}) {
    id ??= this.liste[0]?.id; const fehler = [], alt = console.error; console.error = (...a) => { fehler.push(a.map((x) => x?.stack?.slice(0, 400) ?? String(x)).join(' ')); alt(...a); }; const prot = this.prot = [], t0 = performance.now(), sek = () => Math.round((performance.now() - t0) / 100) / 10; const vor = this.log; this.log = (x) => prot.push(`${sek()}s ${x}`); this.sprung = !!o.sprung; this.bot = o.sprung ? null : new Bot(this, o.raffer ?? 4); let halt = null, off = null, ende = null;
    try {
      const r = await Promise.race([this.start(id, { halt: o.halt }).then((z) => ({ z })), schlaf((o.sek ?? 90) * 1000).then(() => 'Zeit um'), new Promise((ok) => { if (o.bis) off = this.ctx.bus.on('story:step', (e) => { if (e.id === o.bis) { halt = e.id; ok('angehalten'); } }); })]);
      ende = { ok: !!r?.z || r === 'angehalten', grund: r?.z !== undefined ? undefined : r, bei: this.lauf?.s.schritt ?? null, s: Math.round(this.s), uhr: this.uhr == null ? null : zeit(this.uhr), vmax: this.bot && Math.round(this.bot.vmax * 3.6), zaehler: this.lauf?.s.W?.zaehler, zeugnis: r?.z ?? null, protokoll: prot, fehler: fehler.slice(0, 8) }; if (r === 'Zeit um') await this.stop();
    } finally { console.error = alt; off?.(); this.log = vor; this.bot?.weg(); this.bot = null; this.sprung = false; void halt; } return ende;
  },
};
