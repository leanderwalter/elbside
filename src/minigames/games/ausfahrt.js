// Ausfahrt: acht Strecken mit der Schwalbe auf echten Straßen. Käthe erzählt über Funk, was vorbeizieht; Milchflaschen, Tore, Abschnittszeiten, Geist der eigenen Bestfahrt, Kolonne auf der großen Runde.
// Bausteine in ../lib: ausfahrt-daten (Strecken, Texte), -strecke (Weg rechnen), -tore (Schmuck), -geist, -funk, -konvoi, -anzeige (Band oben), -karten (Wahl, Ansichtskarte), -bot (Probefahrer).
//
// Starten: ctx.minigames.start('ausfahrt')                      mit Streckenwahl
//          ctx.minigames.start('ausfahrt', {strecke: 'elbe'})   gleich los: altstadt, wall, elbe, piesteritz, norden, nacht, gross
//          {story: true, strecke}                                ohne Karten, danach geht es dahin zurück, wo man war
//          {strecke, mit: Person}                                die Figur sitzt hinten (Käthe, story/story-sonntag.js); sie gehört dem Rufer und steht nach Abbruch und „Zurück" wieder da, wo sie war
// Adresse: ?game=ausfahrt&strecke=nacht[&bot]                   bot = fährt selbst
// Ergebnis: {score (1000 = Goldzeit), medal, strecke, zeit, milch, stil}; Spielstand 'ausfahrt': {[id]: {zeit, wertung, medaille, ab, geist, mal}}
import { STRECKEN, STUFEN, BONUS, PUNKTE, UNTERWEGS } from '../lib/ausfahrt-daten.js';
import { plane, planen } from '../lib/ausfahrt-strecke.js';
import { Schmuck, MILCH } from '../lib/ausfahrt-tore.js';
import { Schreiber, Geist, lies, lage } from '../lib/ausfahrt-geist.js';
import { Funk } from '../lib/ausfahrt-funk.js';
import { Konvoi } from '../lib/ausfahrt-konvoi.js';
import { Anzeige, zeit, abstand } from '../lib/ausfahrt-anzeige.js';
import { waehle, ansichtskarte } from '../lib/ausfahrt-karten.js';
import { Bot } from '../lib/ausfahrt-bot.js';

const { abs, min, max, hypot, atan2, sin, cos, round, random } = Math, klemm = (v, a, b) => max(a, min(b, v)), aus = (l) => l[random() * l.length | 0];
const ORT = { x: 14.5, z: 31, heading: -1.77 }, KAETHE = 'kaethe', plaene = new Map();
const MIT = 'Fünfzig Jahre hab ich die Leute hier losfahren sehen. Von hinten sieht der Markt kleiner aus. Unterwegs kommen noch welche dazu, ich hab rumtelefoniert.', NUR_FUNK = /^Hallo\?|ich warte|Kaffee geholt|^Schön da/;
/** Zuruf für unterwegs; sitzt Käthe hinten, fallen die Sätze weg, die nur am Telefon stimmen */
const satz = (A, l) => aus(A.mit ? l.filter((q) => !NUR_FUNK.test(q)) : l);
const ART = { knapp: 'Haaresbreite', schraeglage: 'Schräglage', sprung: 'Sprung', drift: 'Drift', hinterrad: 'Hinterrad', fluss: 'Freie Fahrt' };
/** Strecke rechnen, einmal je Sitzung */
const plan = (ctx, D) => { let S = plaene.get(D.id); if (!S) { S = plane(ctx.world, D); if (S) plaene.set(D.id, S); } return S; };
/** dasselbe auf Vorrat in Scheiben von ms Millisekunden je Bild: Am Block sind es 60 bis 130 ms je Strecke */
const planeLeise = async (ctx, D, ms) => { const l = planen(ctx.world, D); while (!plaene.has(D.id)) { const t = performance.now(); let q; do q = l.next(); while (!q.done && performance.now() - t < ms); if (q.done) { if (q.value && !plaene.has(D.id)) plaene.set(D.id, q.value); return; } await new Promise((r) => requestAnimationFrame(r)); } };

/** aufsitzen, Motor läuft schon */
function aufsitzen(ctx, v) { const P = ctx.player; v.auto = false; v.schonAn = true; P.pos.set(v.pos.x, v.pos.y, v.pos.z); P.object3d.position.copy(P.pos); P.enter(v); v.starten?.(true); setTimeout(() => { v.schonAn = false; }, 1500); }
/** wer mitgefahren ist, steht wieder da, wo er eingestiegen ist */
function absetzen({ mit: m }) { if (!m || m.p.gone) return; m.p.object3d.position.set(m.x, m.y, m.z); m.p.object3d.rotation.set(0, m.h, 0); }
/** Käthe sitzt hinten: Sie ruft nach vorn, ohne Knacken und Telefonklang. Die Kolonne bleibt am Funk. */
class Zuruf extends Funk {
  constructor(ctx, p) {
    super(ctx); const { audio, ui } = ctx, hinten = () => this.letzte?.wer === KAETHE;
    this.ctx = { audio: { play: (n, o) => hinten() ? null : audio.play(n, o), duck: (...a) => audio.duck?.(...a) }, ui: { subtitle: (wer, text, ms, o) => { if (!text || !hinten()) return ui.subtitle(wer, text, ms, o); p.speak?.(ms / 1000 * .8); return ui.subtitle(wer, text, ms); } } };
  }
}
/** alles zurück an den Ausgangspunkt U */
function heim(ctx, U, leih) {
  absetzen(U);
  const { player: P, vehicles, schwalbe, sky } = ctx; P.teleport(U.x, U.z, U.h, U.y); if (leih && !leih.removed) vehicles.remove(leih);
  if (U.schwalbe && schwalbe?.mine) { const q = U.schwalbe, v = schwalbe.hol(q.x, q.z, q.h, q.y); if (v) { v.auto = false; if (U.ritt) aufsitzen(ctx, v); } } sky.setHour(U.hour); sky.setWeather(U.weather);
}

export default {
  id: 'ausfahrt', cat: 'strasse', name: { de: 'Ausfahrt', en: 'Joyride' },
  desc: { de: 'Mit der Schwalbe durch Wittenberg, acht Strecken. Fahr den gemalten Schwalben nach, sammle Milchflaschen und lass dir von Käthe erzählen, woran du vorbeikommst.', en: 'Eight scenic rides through Wittenberg on your Schwalbe. Follow the painted swallows, collect milk bottles and let Käthe tell you what you pass.' },
  how: [{ keys: 'W A S D', de: 'Fahren', en: 'Ride' }, { keys: { de: 'Leertaste', en: 'Space' }, de: 'Heck herumwerfen', en: 'Kick the tail out' }, { keys: 'Shift', de: 'Klein machen', en: 'Tuck in' }, { keys: 'H', de: 'Hupen', en: 'Horn' }],
  score: { better: 'high', unit: 'Punkte', medals: PUNKTE, fmt: (v) => `${v} Punkte` }, radius: 3.2,
  /** Treffpunkt am Markt. Läuft das Spiel schon, gibt es keinen Ort: So holt das Spielgerüst niemanden erst zum Markt, der anderswo losfährt. */
  get place() { return globalThis.E?.minigames?.active?.spec === this ? null : ORT; },
  strecken: STRECKEN, plan,

  async load(g) {
    const { ctx } = g, { ui, player: P, world, sky, vehicles, schwalbe } = ctx, o = g.opt, A = g.s, test = ctx.query.has('test'); A.fremd = !!o.story || test; const save = ctx.save.get('ausfahrt', {});
    let id = o.strecke ?? (o.wahl ? null : ctx.query.get('strecke')); if (!STRECKEN.some((s) => s.id === id)) id = null;
    if (!id && !A.fremd) { const zuletzt = ctx.save.get('ausfahrt:zuletzt', 'altstadt'), erste = STRECKEN.find((s) => s.id === zuletzt) ?? STRECKEN[0]; await planeLeise(ctx, erste, 9); await ui.fade(false, 250); id = await waehle(ctx, { hole: (D) => plan(ctx, D), vorab: (D) => planeLeise(ctx, D, 4), zuletzt }); if (!id) { o.stay = true; o.story = true; g.result = { score: null, failed: true, quit: true }; throw 'quit'; } ctx.save.set('ausfahrt:zuletzt', id); await ui.fade(true, 250); }
    const D = A.D = STRECKEN.find((s) => s.id === (id ?? 'altstadt')), S = A.S = plan(ctx, D); if (!S) throw new Error('Strecke fehlt: ' + D.id); o.story = true; A.bewegt = true; const m = schwalbe?.mine;
    const U = A.U = o.ursprung ?? { ...g.back, hour: sky.hour, weather: sky.weather, ritt: !!m && P.vehicle === m, schwalbe: m && !m.removed ? { x: m.pos.x, z: m.pos.z, y: m.pos.y, h: m.heading } : null };
    // Start: erst die Welt, dann aufsitzen
    const q = { ...S.an(2.4) }; P.teleport(q.x, q.z, q.h, q.y + .02); await world.loadAround(q.x, q.z, 700); sky.setHour(D.stunde); sky.setWeather(D.wetter); if (A.fremd) { g.oldHour = U.hour; g.oldWeather = U.weather; }
    let v = null; if (schwalbe?.besitzt) v = schwalbe.hol(q.x, q.z, q.h, q.y + .02); else { v = A.leih = o.leih && !o.leih.removed ? o.leih : vehicles.spawn('schwalbe', q.x, q.z, q.h, { y: q.y + .02, color: 'billardgruen' }) ?? vehicles.spawn('moped', q.x, q.z, q.h, { y: q.y + .02 }); v?.place?.(q.x, q.z, q.h, q.y + .02); } if (!v) throw new Error('keine Schwalbe'); A.v = v; aufsitzen(ctx, v); if (o.mit && !o.mit.gone && v.pillion) { const p = o.mit, q = p.object3d; U.mit ??= { p, x: q.position.x, y: q.position.y, z: q.position.z, h: q.rotation.y }; q.visible = true; v.pillion(p); A.mit = p; } g.off.push(() => { if (!A.karte) v.auto = false; });
    // Strecke schmücken
    const ab = D.abschnitte.map(([n, ort], i) => [n, ort ? S.anker(ort, D.abschnitte[i][2] ?? 0) : S.L - 14]); A.schmuck = new Schmuck(g, S, { farbe: D.farbe, namen: [['Start', 9], ...ab] }); A.b = save[D.id] ?? null; const pfad = lies(A.b?.geist, S.kennung); if (pfad) { A.geist = new Geist(g, pfad, { y: S.y[1] }); A.geistZeit = this.zeiten(S, pfad); }
    A.funk = A.mit ? new Zuruf(ctx, A.mit) : new Funk(ctx); g.off.push(() => A.funk.ende()); if (D.konvoi) A.konvoi = new Konvoi(g, S, D.konvoi, A.funk); A.anz = new Anzeige(g, S, { farbe: D.farbe, marken: ab.map((x) => x[1]), milch: MILCH, geist: !!pfad });
    A.zeilen = D.funk.map(([ort, text, n, was = ort], nr) => { if (A.mit && !nr) text = MIT; const s = S.anker(ort, n ?? 0), i = klemm(round(s / 2), 0, S.n - 1), r = (was[0] - S.x[i]) * cos(S.h[i]) - (was[1] - S.z[i]) * sin(S.h[i]) > 0; return { s, text: text.replace(/\{L\}/g, r ? 'Rechts' : 'Links').replace(/\{l\}/g, r ? 'rechts' : 'links') }; }).sort((a, b) => a.s - b.s);
    Object.assign(A, { t: 0, s: 2.4, vor: 2.4, tor: 1, stil: 0, ab: false, abT: 0, abN: 0, wo: { s: 0, seit: 0, d: 0 }, schnitt: [], zeile: 0, steht: 0, fertig: false, halt: false, haltT: 0, foto: S.anker(D.foto.bei, D.foto.n ?? 0), schreib: new Schreiber(S.kennung), o: {}, name: D.abschnitte[0][0] });
    // Karte unten links zeigt den Rest der Strecke; das schaltet auch die Blinker
    const alt = Object.getOwnPropertyDescriptor(ctx.map ?? {}, 'route'), weg = { points: [], x: S.x[S.n - 1], z: S.z[S.n - 1], label: 'Ziel', dist: S.L, mode: 'ausfahrt' }; A.weg = weg; this.rest(A); if (ctx.map) try { Object.defineProperty(ctx.map, 'route', { get: () => weg, configurable: true }); g.off.push(() => { delete ctx.map.route; if (alt) Object.defineProperty(ctx.map, 'route', alt); }); } catch (e) { console.warn('[ausfahrt]', e); }
    // sonntags ist weniger los
    const { traffic, peds } = ctx, dicht = traffic?.density ?? 1, leute = peds?.faktor ?? 1; traffic?.setDensity?.(dicht * .4); peds?.setDensity?.(leute * (D.fuss ? .45 : .8)); g.off.push(() => { traffic?.setDensity?.(dicht); peds?.setDensity?.(leute); });
    g.off.push(parkverbot(ctx, S)); { const auf = peds?.sperre?.({ x: q.x - sin(q.h) * 2, z: q.z - cos(q.h) * 2, r: 16 }); A.raum = () => { A.raum = null; auf?.(); }; g.off.push(() => A.raum?.()); } // beim Anzählen läuft niemand durch die wartende Schwalbe
    g.on('schwalbe:stil', (e) => { if (e.v !== v || A.fertig || !g.running || e.art === 'knapp' && A.konvoi?.nah(v.pos)) return; A.stil += e.punkte; if (e.punkte >= 8) A.anz.melde(ART[e.art] ?? 'Stil', '+' + round(e.punkte), { art: 'stil', ms: 1500 }); });
    g.on('schwalbe:sturz', (e) => { if (e.v === v && !A.fertig && g.running) A.funk.sag(KAETHE, aus(UNTERWEGS.sturz), { vorn: true, bis: A.s + 120 }); });
    if (ctx.query.has('bot')) A.bot = new Bot(v, S); try { await ctx.renderer.compileAsync?.(g.root, ctx.camera, ctx.scene); } catch { /* dann eben beim ersten Bild */ }
    if (!test) this.anfahrt(g, v);
  },
  /** Kamera beim Anzählen: von vorn um die Schwalbe herum nach hinten */
  anfahrt(g, v) { let t = 0; const { world, THREE } = g, o = new THREE.Vector3(), d = new THREE.Vector3(); g.camera((c, dt) => { t += dt; const u = klemm(t / 2.9, 0, 1), k = u * u * (3 - 2 * u), a = v.heading + Math.PI * (.86 - .86 * k), r = 3.1 + 2.1 * k; o.set(v.pos.x, v.pos.y + .95 + .35 * k, v.pos.z); d.set(sin(a), .02 + .2 * k, cos(a)).normalize(); const h = world.raycast(o, d, r + .3, { skip: v.collider }); c.position.copy(o).addScaledVector(d, max(1.4, min(r, (h?.dist ?? 99) - .3))); o.y -= .12 - .25 * k; c.lookAt(o); if (c.fov !== 44 + 14 * k) { c.fov = 44 + 14 * k; c.updateProjectionMatrix(); } }); },
  /** wann die Geisterfahrt an jeder Stelle war */
  zeiten(S, P) { const T = new Float32Array(S.n).fill(-1), n = P.length >> 1; let s = 0, m = 0; for (let i = 0; i < n; i++) { const q = S.suche(P[i * 2], P[i * 2 + 1], s, 60); s = q.s; if (q.d > 20) continue; for (const e = min(S.n - 1, s / 2 | 0); m <= e; m++) T[m] = i * .4; } for (; m < S.n; m++) T[m] = n * .4; return T; },
  rest(A) { const { S, weg } = A, i = max(0, round(A.s / 2)), L = weg.points; L.length = 0; for (let k = i; k < min(S.n, i + 700); k += 4) L.push({ x: S.x[k], z: S.z[k] }); if (i + 700 >= S.n) L.push({ x: S.x[S.n - 1], z: S.z[S.n - 1] }); weg.dist = S.L - A.s; A.restS = A.s; },

  start(g) { const A = g.s; g.free(); g.camera(null); g.sound('chime', { vol: .4 }); if (A.konvoi) A.konvoi.hupen(); },

  update(g, dt) {
    const A = g.s, { S, v, D, anz, funk } = A, { ctx } = g, p = v.pos, u = abs(v.speed ?? 0); if (!v || v.removed) return g.quit();
    if (A.fertig) { A.nach -= dt; const c = v.controls; c.throttle = 0; c.brake = .8; c.steer *= Math.exp(-6.32 * dt); A.schmuck.update(dt, p, A.s, A.s); A.konvoi?.update(dt, S.L + 4, 0, false); if (A.nach <= 0) g.finish(A.erg.score, { strecke: D.id, zeit: A.erg.zeit, milch: A.erg.milch, stil: round(A.stil) }); return; }
    if (A.halt) A.haltG = (A.haltG ?? 0) + dt; else { A.t += dt; A.schreib.takt(dt, p.x, p.z); }
    if (A.raum && A.t > 4) A.raum();
    // Wo bin ich?
    const q = S.suche(p.x, p.z, A.ab ? A.s + 40 : A.s, A.ab ? 100 : 45), d = q.d, qs = q.s, seit = q.seit; A.wo.s = qs; A.wo.d = d; A.wo.seit = seit;
    if (!A.ab) { if (d < 17) { A.s = qs; A.abT = 0; } else if (d > 25 && (A.abT += dt) > 1.1) { A.ab = true; A.abN++; if (A.abN < 4 || A.abN % 3 === 0) funk.sag(KAETHE, satz(A, UNTERWEGS.ab), { vorn: true }); g.sound('notify', { vol: .4 }); } }
    else if (d < 8) { A.ab = false; A.abT = 0; A.s = qs; A.vor = qs; g.marker('zurueck', null); funk.sag(KAETHE, satz(A, UNTERWEGS.da), { bis: qs + 90 }); g.sound('chime', { vol: .35 }); }
    const s = A.s, vorS = A.vor; A.vor = s; if (A.bot) A.bot.update(dt, s, seit); if (A.ab) { const z = S.an(s + 6); g.marker('zurueck', { x: z.x, y: z.y + 1.4, z: z.z, label: 'Strecke', icon: 'moped', color: D.farbe }); ctx.ui.markers?.get?.('mg:zurueck')?.e?.classList.add('afh-m'); }
    // Tore, Flaschen
    A.schmuck.update(dt, p, s, A.ab ? null : vorS, A.melder ??= { kleinTor: (i) => g.sound('chime', { vol: .13, rate: .92 + (i % 5) * .06 }), flasche: (f, n) => { A.kette = A.t - (A.flT ?? -9) < 6 ? (A.kette ?? 0) + 1 : 0; A.flT = A.t; g.sound('clink', { vol: .55, rate: 1 + min(6, A.kette) * .07 }); if (n === MILCH) { funk.sag(KAETHE, UNTERWEGS.milch[0], { bis: A.s + 400 }); g.sound('sparkle', { vol: .5 }); } else if (n === MILCH / 2) funk.sag(KAETHE, UNTERWEGS.milch[1], { bis: A.s + 220 }); } });
    const T = A.schmuck.tore[A.tor]; if (T && s >= T.s && !A.ab) { const n = A.tor - 1, alt = A.b?.ab?.[n], x = alt != null ? A.t - alt : null; T.durch = true; A.schnitt.push(+A.t.toFixed(2)); A.tor++; if (T.art !== 'ziel') { anz.melde(T.name, x == null ? zeit(A.t) : abstand(x), { delta: x, ms: 3400 }); g.sound('bell', { vol: .4 }); A.name = D.abschnitte[A.tor - 1][0]; } else return this.ziel(g); }
    // Käthe
    const Z = A.zeilen; while (A.zeile < Z.length && s > Z[A.zeile].s - (u * 1.2 + 12)) { const z = Z[A.zeile++]; if (s < z.s + 150) funk.sag(KAETHE, z.text, { bis: z.s + 170 }); } funk.update(dt, s);
    A.steht = u < .6 && !A.halt ? A.steht + dt : 0; if (A.steht > 16 && A.s > 30 && !funk.an) { A.steht = -90; funk.sag(KAETHE, satz(A, UNTERWEGS.steht), { bis: s + 40 }); }
    // Schranke zu: Die Uhr wartet mit
    if ((A.haltT -= dt) < 0) { A.haltT = .25; let zu = false; if (u < 1.6) for (const c of ctx.trains?.crossings ?? []) if (c.closed && (c.x - p.x) ** 2 + (c.z - p.z) ** 2 < 45 * 45) { const f = (p.x - c.x) * sin(v.heading) + (p.z - c.z) * cos(v.heading); if (f > 0) zu = true; } if (zu && !A.halt && !A.haltG) anz.melde('Schranke zu. Die Uhr wartet mit.', '', { ms: 3600 }); A.halt = zu; if (abs(s - A.restS) > 24) this.rest(A); }
    // Foto, Geist, Kolonne
    if (A.foto && s > A.foto - 60 && !A.platz) A.platz = fotoplatz(ctx, S, A.foto, D.foto.ziel); if (A.platz && !A.bild && s >= A.platz.s && !A.ab && u > .5) { A.bild = knipse(ctx, v, A.platz, D.foto.ziel, A.geist) ?? 'leer'; if (A.bild !== 'leer') { g.sound('shutter', { vol: .6 }); anz.foto(A.bild); } }
    let sG = null, delta = null; if (A.geist) { A.geist.folge(dt, A.t, S, p); sG = A.geist.s; const i = klemm(s / 2, 0, S.n - 1.001), a = i | 0, b = A.geistZeit[a], c = A.geistZeit[a + 1]; if (s > 14) delta = A.t - (b + (c - b) * (i - a)); if (!A.gGesagt && A.t > 25 && abs(sG - s) < 14 && !funk.an) { A.gGesagt = true; funk.sag(KAETHE, UNTERWEGS.geist[0], { bis: s + 60 }); } }
    A.konvoi?.update(dt, s, A.ab ? 0 : u, A.ab, (k) => anz.melde(`${k.name} ${k.name.includes(' und ') ? 'fahren' : 'fährt'} mit`), A.wo.seit);
    // Anzeige: Wegweiser zeigt dahin, wo es gleich hingeht
    const z = S.an(A.ab ? s + 6 : s + 16 + u * 1.15), o = A.o; o.t = A.t; o.delta = delta; o.s = s; o.sGeist = sG; o.name = A.name; o.milch = A.schmuck.gesammelt; o.stil = A.stil; o.kurs = atan2(p.x - z.x, p.z - z.z) - v.heading; o.ab = A.ab ? d : null; anz.zeige(dt, o);
  },

  /** über die Ziellinie */
  ziel(g) {
    const A = g.s, { D, S, v } = A, { ctx } = g, t = A.t, milch = A.schmuck.gesammelt, bonus = milch * BONUS.flasche + min(BONUS.stilMax, A.stil * BONUS.stilJe), wertung = max(1, t - bonus), gold = S.zeitRicht * STUFEN.gold, score = round(gold / wertung * 1000), medaille = score >= PUNKTE[2] ? 3 : score >= PUNKTE[1] ? 2 : 1;
    const alt = A.b, neu = !alt || t < alt.zeit; A.fertig = true; A.nach = 2.6; v.auto = true; A.anz.fort(); A.erg = { score, zeit: t, milch, bonus, medaille, neu, alt: alt?.zeit ?? null }; let vor = 0, vorB = 0; A.erg.ab = A.schnitt.map((x, i) => { const r = x - vor, b = alt?.ab?.[i] != null ? alt.ab[i] - vorB : null; vor = x; vorB = alt?.ab?.[i] ?? 0; return [D.abschnitte[i][0], r, b == null ? null : r - b]; });
    const best = ctx.save.get('ausfahrt', {}), e = { ...(alt ?? {}), mal: (alt?.mal ?? 0) + 1, medaille: max(alt?.medaille ?? 0, medaille), wertung: max(alt?.wertung ?? 0, score) }; if (neu) { e.zeit = +t.toFixed(2); e.ab = A.schnitt; e.geist = A.schreib.fertig(); } if (e.zeit != null) ctx.save.set('ausfahrt', { ...best, [D.id]: e });
    A.funk.leer(); A.konvoi?.hupen(); g.sound('applause', { vol: .35 }); ctx.ui.banner(zeit(t), neu && alt ? 'Neue Bestzeit' : D.name, { big: false, ms: 2300 });
  },

  stop(g) {
    const A = g.s, { ctx } = g, o = g.opt; if (!A.bewegt) return; const fertig = !!A.erg && !g.result?.quit && !g.result?.failed; if (A.mit && A.v?.sozius === A.mit) A.v.pillion(null);
    if (A.fremd) { const { U, leih } = A; const v = A.v; if (!o.stay) absetzen(U); if (v) v.auto = false; if (leih && !leih.removed) { if (ctx.player.vehicle === leih) ctx.player.exit(true, true); if (!o.stay) ctx.vehicles.remove(leih); } else if (U.schwalbe && !o.stay && ctx.schwalbe?.mine) { if (ctx.player.vehicle) ctx.player.exit(true, true); ctx.schwalbe.hol(U.schwalbe.x, U.schwalbe.z, U.schwalbe.h, U.schwalbe.y); } return; }
    o.stay = true; if (!fertig) { heim(ctx, A.U, A.leih); return; } A.karte = true; const r = { ...A.erg, milchVon: MILCH, stil: A.stil, bild: A.bild === 'leer' ? null : A.bild, geld: [2, 5, 10, 20][g.result.medal ?? A.erg.medaille] }; this.nachher(ctx, A, r);
  },
  /** Ansichtskarte zeigen, sobald das Spielgerüst fertig ist, und tun, was darauf gewählt wird */
  async nachher(ctx, A, r) {
    while (ctx.minigames.active) await new Promise((f) => setTimeout(f, 25)); const { D, U, v, leih } = A, R = ctx.minigames, w = await ansichtskarte(ctx, D, r); v.auto = false; if (v.controls) v.controls.brake = 0;
    if (w === 'nochmal') return void R.start('ausfahrt', { strecke: D.id, ursprung: U, leih, mit: A.mit }); if (w === 'andere') return void R.start('ausfahrt', { wahl: true, ursprung: { ...U, mit: null }, leih });
    if (w === 'zurueck') { await ctx.ui.fade(true, 250); heim(ctx, U, leih); await ctx.world.loadAround(U.x, U.z, 600); await ctx.ui.fade(false, 250); }
  },
};

// ---------------------------------------------------------------- Parkverbot
/** Stellplätze, auf denen ein Auto mitten in der Linie stünde, bleiben während der Fahrt leer. Gibt das Aufheben zurück. */
function parkverbot(ctx, S) {
  const P = ctx.vehicles?.parking, { roads: R } = ctx.world, weg = [], E = new Set(); if (!P?.edge || !P.lot) return () => {}; for (const e of S.kante) if (!E.has(e)) { E.add(e); for (const n of [e.a, e.b]) for (const q of R.adj?.[n] ?? []) E.add(q.e); }
  const pruefe = (L) => { for (let i = L.length - 1; i >= 0; i--) { const s = L[i]; if (S.suche(s.x, s.z).d > 1.95) continue; L.splice(i, 1); weg.push([L, s]); const v = P.slots?.get(s.key)?.v; if (v && !v.driver && v !== ctx.player.vehicle) { ctx.vehicles.remove(v); P.slots.delete(s.key); } } };
  for (const e of E) pruefe(P.edge(e)); for (const p of ctx.world.pois?.('parking') ?? []) if (S.suche(p.x, p.z).d < 90) pruefe(P.lot(p)); return () => { for (const [L, s] of weg) L.push(s); };
}

// ---------------------------------------------------------------- Ansichtskarte knipsen
/** sucht um die Fotostelle den Platz, von dem man Fahrer und Wahrzeichen zugleich sieht: {s, w (Winkel neben der Achse), r} */
function fotoplatz(ctx, S, s0, Z) {
  const { world, THREE } = ctx, zy = world.height(Z[0], Z[2]) + Z[1], o = new THREE.Vector3(), d = new THREE.Vector3(); let best = { s: s0, w: .4, r: 4.6, note: -9 };
  for (let s = max(12, s0 - 26); s <= min(S.L - 20, s0 + 26); s += 4) { const p = S.an(s), px = p.x, py = p.y, pz = p.z, a = atan2(px - Z[0], pz - Z[2]);
    for (const w of [-.62, -.4, -.22, .22, .4, .62]) { const r = 4.6, cx = px + sin(a + w) * r, cz = pz + cos(a + w) * r, cy = max(py + 1.45, world.height(cx, cz) + 1.1); o.set(px, py + 1.2, pz); d.set(cx - px, cy - py - 1.2, cz - pz); const l = d.length(), h = world.raycast(o, d.divideScalar(l), l + .5); if (h) continue; o.set(cx, cy, cz); d.set(Z[0] - cx, zy - cy, Z[2] - cz); const L = d.length(), k = world.raycast(o, d.divideScalar(L), L), frei = k ? k.dist / L : 1, note = min(1, frei + .12) * 2 - abs(s - s0) * .012 - abs(abs(w) - .4) * .5; if (note > best.note) best = { s, w, r, note, frei }; } }
  return best;
}
function knipse(ctx, v, F, Z, geist) {
  try {
    const { world, camera: c } = ctx, p = v.pos, zy = world.height(Z[0], Z[2]) + Z[1], a = atan2(p.x - Z[0], p.z - Z[2]) + F.w, x = p.x + sin(a) * F.r, z = p.z + cos(a) * F.r, y = max(p.y + 1.45, world.height(x, z) + 1.1), alt = { p: c.position.clone(), q: c.quaternion.clone(), f: c.fov }, dR = hypot(p.x - x, p.z - z), dZ = hypot(Z[0] - x, Z[2] - z), unten = atan2(p.y - .15 - y, dR), oben = atan2(zy - y, dZ), gR = atan2(x - p.x, z - p.z), gZ = atan2(x - Z[0], z - Z[2]); let dg = gR - gZ; dg -= Math.PI * 2 * round(dg / Math.PI / 2);
    const q = 900 / 640, fov = klemm(max((oben - unten) / .74, 2 * Math.atan(Math.tan(min(.7, (abs(dg) + .4) / 2)) / q)), .64, 1.26), halb = Math.atan(Math.tan(fov / 2) * q), gier = gR - Math.sign(dg) * klemm(halb - .29, 0, abs(dg) * .62), nick = unten + fov * .29; c.position.set(x, y, z); c.rotation.set(nick, gier, 0, 'YXZ'); c.fov = fov * 57.296; c.updateProjectionMatrix(); c.updateMatrixWorld(true); if (geist?.v) geist.v.object3d.visible = false;
    // Wer gerade durchs Bild läuft, tritt kurz beiseite
    const weg = [], imBild = (o, q, r) => { if (!o?.visible) return; const k = klemm(((q.x - x) * (p.x - x) + (q.z - z) * (p.z - z)) / (dR * dR), 0, 1); if (hypot(q.x - x - (p.x - x) * k, q.z - z - (p.z - z) * k) < r) { o.visible = false; weg.push(o); } }; for (const m of ctx.peds?.list ?? []) imBild(m.o3, m.pos, 1.9); for (const w of ctx.vehicles?.list ?? []) if (w !== v) imBild(w.object3d, w.pos, w.type === 'schwalbe' ? 1.5 : 3);
    const dunst = ctx.vehicles?.fx?.po; if (dunst?.visible) { dunst.visible = false; weg.push(dunst); } // Auspuffwölkchen sähen von so nah wie Seifenblasen aus
    ctx.render ? ctx.render(0) : ctx.renderer.render(ctx.scene, c); const k = ctx.renderer.domElement, B = document.createElement('canvas'); B.width = 900; B.height = 640; const m = max(900 / k.width, 640 / k.height); B.getContext('2d').drawImage(k, (900 - k.width * m) / 2, (640 - k.height * m) / 2, k.width * m, k.height * m); for (const o of weg) o.visible = true;
    c.position.copy(alt.p); c.quaternion.copy(alt.q); c.rotation.order = 'XYZ'; c.quaternion.copy(alt.q); c.fov = alt.f; c.updateProjectionMatrix(); c.updateMatrixWorld(true); return B.toDataURL('image/jpeg', .84);
  } catch (e) { console.warn('[ausfahrt] Foto', e); return null; }
}
export { lage };
