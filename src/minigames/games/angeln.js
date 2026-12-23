// Angeln an der Elbe: drei Minuten Morgennebel am Pratauer Ufer. Wasser lesen (Ringe, Schatten, Blasen), auswerfen, Pose deuten, anhauen, drillen.
// Entscheidung je Sekunde: noch kurbeln oder schon nachgeben? Beim Warten: zupfen (lockt) oder stillhalten? Am kleinen Fisch: retten oder dem Räuber lassen? Fehler: zu gierig (Schnur reißt), zu faul (Fisch weg), zu früh (Fisch beleidigt). Gold: der Kurfürst, ein Wels von über zwei Metern.
import * as THREE from 'three';
import { edition } from '../../core/edition.js';
import { FISCHE, MUELL, ORTE, WETTEN, sprecher, jahreszeit, gewicht, punkte, kgText, byId } from '../lib/angeln-fische.js';
import { fischMesh, biege, muellModell } from '../lib/angeln-modelle.js';
import { Szene } from '../lib/angeln-szene.js';
import { Anzeige } from '../lib/angeln-ui.js';
import { TAU, klemm, glatt, misch, folge, waehle, zufall } from '../lib/angeln-hilfen.js';

const X = -20, DAUER = 180, V = new THREE.Vector3(), W = new THREE.Vector3(), D3 = new THREE.Vector3(), SCHNUR = new THREE.Vector3();
const abst = (a, b) => Math.hypot(a.u - b.u, a.v - b.v), lang = (cm) => .34 + cm / 100 * 1.22, SEL = [0, 1, .85, .55, .24, .075, 0];

export default {
  id: 'angeln', cat: 'elbe', name: { de: 'Angeln an der Elbe' },
  get desc() { return { de: `${edition.winter ? 'Frost' : 'Halb sieben'}, Nebel, Erwin. Lies das Wasser, warte auf die Pose und zieh nicht wie ein Traktor. Irgendwo da unten wohnt der Kurfürst.` }; },
  how: [{ keys: 'Leertaste / Klick', de: 'halten und loslassen: auswerfen. Pose weg: anhauen. Am Fisch: kurbeln' }, { keys: 'W S', de: 'Tiefe wählen. Am Fisch gibt S Schnur' }, { keys: 'A D / Maus', de: 'zielen, beim Warten zupfen (lockt sie an). Am Fisch: Rute gegen den Zug' }, { keys: 'C', de: 'Fangbuch' }],
  place: { x: X, z: 1091, heading: 0 }, radius: 3.2, hour: 6.6, weather: 'clear', countdown: false,
  score: { unit: { de: 'Punkte' }, better: 'high', medals: [300, 900, 1500] },

  async load(g) {
    const { ctx } = g; let z = 1085; for (let q = 1062; q < 1095; q += .25) if (g.world.waterLevel(X, q) == null || g.world.waterDepth(X, q) < .15) { z = q; break; } // Uferlinie
    const y = g.world.waterLevel(X, z - 6) ?? .94, A = { x: X, z: z - 5.2 }, sz = g.sz = new Szene(g, A, y), ui = g.ui = new Anzeige(g), s = g.s;
    const q = +(ctx.query?.get('monat') ?? 0); const heute = new Date().getMonth() + 1; s.monat = q >= 1 && q <= 12 ? q : edition.winter ? 12 : heute === 12 || heute < 3 ? 7 : heute; s.jz = jahreszeit(s.monat); // Sommerausgabe im Dezember: dann beißt es wie im Juli
    Object.assign(s, { phase: 'zielen', t: 0, tiefe: 1, ziel: 0, kraft: 0, hin: 1, pose: { u: 0, v: 3, y: 0, kipp: 0, stoss: 0, drall: 0 }, fische: [], serie: 0, faenge: [], koeder: false, album: { ...ctx.save.get('angeln.album', {}) }, neu: !ctx.save.get('angeln.runden', 0), angehauen: 0, reda: 0, ruhe: 0, rp: .6, ry: 0, dreh: 0, x: 0, maus: -1e4, mausZeit: -9, kf: 0, kam: { p: new THREE.Vector3(), l: new THREE.Vector3(), f: 50, schnitt: true }, wank: 0, meshes: [], punkte: 0, guckt: 0 });
    s.orte = { schilf: { ...sz.schilfOrt, r: 3.4 }, korb: { ...sz.korbOrt, r: 2.6 }, kante: { ...sz.kanteOrt, r: 5.2 }, kolk: { ...sz.kolkOrt, r: 4.6 }, ringe: { u: -5, v: 13.5, r: 3.4, wechsel: 26 } };
    for (const [o, n] of [['schilf', 3], ['korb', 2], ['kante', 3], ['kolk', 2], ['ringe', 3]]) for (let i = 0; i < n; i++) s.fische.push(this.fisch(g, o));
    // Zielring und Wurfspur
    const M = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide }); g.ziel = new THREE.Group(); g.zielM = M('#ffe08a', .95); const r1 = new THREE.Mesh(new THREE.RingGeometry(.62, .74, 40).rotateX(-Math.PI / 2), g.zielM), r2 = new THREE.Mesh(new THREE.CircleGeometry(.12, 20).rotateX(-Math.PI / 2), g.zielM); r1.renderOrder = r2.renderOrder = 9; g.ziel.add(r1, r2); g.ziel.position.y = .09; sz.gr.add(g.ziel);
    g.spur = new THREE.InstancedMesh(new THREE.CircleGeometry(.085, 12).rotateX(-Math.PI / 2), g.spurM = M('#fff3cf', .6), 28); g.spur.frustumCulled = false; g.spur.renderOrder = 9; sz.gr.add(g.spur);
    // Leute: du an der Stegkante, Erwin auf dem Klappstuhl
    const P = ctx.player; P.teleport(A.x, A.z, 0, y + sz.stegY); this.anim(g, 'fish'); const e = g.erwin = g.person({ seed: 1941, outfit: 'opa', age: 81, hat: 'schieber' }); e.object3d.position.set(A.x + sz.sitz.u, y + sz.sitz.y, A.z - sz.sitz.v); e.object3d.rotation.y = -.35; e.play?.('sit', { seat: .46, pose: 0 });
    s.sprich = sprecher(); g.kam = (c, dt) => this.kamera(g, c, dt); g.camera(g.kam); this.schatten(g, 0); sz.update(.016);
  },
  start(g) {
    const { ctx } = g, s = g.s; g.score(0); g.timer(DAUER, () => { s.um = true; }); g.hud('faenge', { de: 'Fänge' }, '0'); g.loop('river', { vol: .16 }); g.loop('birds', { vol: .32 }); ctx.audio.music?.('river'); this.phase(g, 'zielen'); this.sag(g, s.jz ? 'start' : 'winter', 1); s.bald = 4.6;
  },
  stop(g) { const { ctx } = g; g.ui?.weg(); g.sz?.weg(g.s.meshes); if (g.s.lupe > 0) ctx.time.scale = 1; ctx.audio.music?.(null); if (g.s.redeText && ctx.ui._sub?.text === g.s.redeText) ctx.ui.subtitle('', ''); const p = ctx.player.person; if (g.warAnim) { if (p?.ctl) p.ctl.pull = p.ctl.reel = 0; p?.play?.('idle'); } ctx.player.object3d && (ctx.player.object3d.rotation.y = 0); const fov = ctx.settings?.fov ?? 60; if (g.sz && ctx.camera.fov !== fov) { ctx.camera.fov = fov; ctx.camera.updateProjectionMatrix(); } if (g.s.angehauen) ctx.save.set('angeln.runden', ctx.save.get('angeln.runden', 0) + 1); },

  // --- Kleinkram ---
  anim(g, a, o) { const p = g.ctx.player.person; g.warAnim = true; try { p?.play?.(a, o); } catch { /* Figur kann das nicht */ } },
  phase(g, p) { const s = g.s; s.phase = p; s.t = 0; s.neuePhase = true; },
  /** Erwin sagt etwas; ohne eilig höchstens alle paar Sekunden */
  sag(g, art, eilig, satz) { const s = g.s; if (!eilig && s.reda > 0) return; const x = satz ?? s.sprich(art); if (!x) return; s.reda = 6.5; s.redeText = x; const ms = 2200 + x.length * 42; g.ctx.ui.subtitle({ de: 'Erwin' }, { de: x }, ms); g.erwin?.speak?.(ms / 1600); s.guckt = ms / 1000 + .8; },
  /** Erwin wettet dagegen: gibt der Runde ein Ziel, das nicht jedes Mal dasselbe ist */
  wette(g) { const s = g.s; let i = g.ctx.save.get('angeln.wette', 0); for (let k = 0; k < WETTEN.length; k++, i++) { const x = WETTEN[i % WETTEN.length].stand(s); if (Array.isArray(x) ? x[0] < x[1] - 1 : !x) break; } s.wette = WETTEN[i % WETTEN.length]; g.ctx.save.set('angeln.wette', (i + 1) % WETTEN.length); this.sag(g, 0, 1, s.wette.satz); this.wettStand(g); },
  wettStand(g) { const s = g.s, W = s.wette, x = W?.stand(s); if (!W || s.wetteAus) return false; const ja = Array.isArray(x) ? x[0] >= x[1] : x; g.hud('wette', { de: 'Wette' }, ja ? 'gewonnen' : Array.isArray(x) ? `${x[0]}/${x[1]} ${W.kurz}` : W.kurz); if (ja) s.wetteAus = true; return ja; },
  brumm(g, a, ms = 120) { try { g.input.gamepad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: a, weakMagnitude: a * .7 }); } catch { /* ohne Rüttler */ } },
  ortBei(g, u, v) { let b = 'frei', m = 1; for (const [k, o] of Object.entries(g.s.orte)) { const d = Math.hypot((u - o.u) / (k === 'kante' ? 2 : 1), v - o.v) / o.r; if (d < m && !(k === 'ringe' && o.leer)) { m = d; b = k; } } return b; },
  /** neuer Fisch an einer Stelle; Art nach Ort, Jahreszeit, Seltenheit */
  fisch(g, ort, vorgabe) {
    const s = g.s, fort = 1 - (g.left ?? DAUER) / DAUER, f = vorgabe ?? waehle(FISCHE, (f) => (f.ort[ort] ?? 0) * (.12 + .88 * f.saison[s.jz]) * SEL[f.sel] * (1 + fort * .22 * (f.sel - 1))) ?? FISCHE[0], cm = Math.round(misch(f.cm[0], f.cm[1], Math.random() ** (f.sel === 6 ? 1 : 1.75 - fort * .5))), kg = gewicht(f, cm);
    const tiefe = ort === 'ringe' ? 0 : f.sel === 6 ? 2 : [0, 1, 2].indexOf(waehle([0, 1, 2], (i) => f.tiefe[i] * [.75, 1, 1][i])), o = s.orte[ort] ?? s.pose;
    return { f, cm, kg, ort, tiefe, w: Math.random() * TAU, rad: zufall(.35, .8) * (o.r ?? 2) * (f.sel === 6 ? .5 : 1), tempo: zufall(.16, .34) * (Math.random() < .5 ? -1 : 1), u: o.u, v: o.v, h: 0, phase: Math.random() * 9, zust: 'kreist', alpha: 0, len: lang(cm), art: f.form.wels ? 1 : f.form.aal ? 2 : 0, zeig: Math.random() * 1.5 };
  },
  ersetze(g, a, warte = zufall(2.5, 5.5)) { const s = g.s, i = s.fische.indexOf(a); if (i >= 0) s.fische.splice(i, 1); if (a.ort && a.ort !== 'frei' && a.f.sel !== 6 && !(a.ort === 'kolk' && s.kf === 1)) s.nach = [...(s.nach ?? []), { ort: a.ort, t: warte * (s.beiss ? .5 : 1) }]; },

  // --- Hauptschleife ---
  update(g, dt) {
    const s = g.s, { input } = g; s.reda -= dt; s.bald -= dt; if (s.bald < 0 && s.bald > -1) { s.bald = -9; if (s.neu) this.sag(g, 'lesen', 1); else this.wette(g); }
    this.eingabe(g, dt); const n = Math.max(1, Math.ceil(dt / .0168)), h = dt / n; if (s.phase !== 'buch') for (let i = 0; i < n; i++) { s.t += h; this[s.phase](g, h); s.klick = s.ab = false; s.zupf = 0; }
    if (['karte', 'buch', 'ende'].includes(s.phase) && g.left != null) g.left += dt; // Uhr steht, solange man liest
    if (s.phase !== 'buch' && s.phase !== 'ende') this.lage(g, dt); this.leben(g, dt); this.schatten(g, dt); this.koerper(g, dt); g.sz.update(dt); g.ui.update(dt); this.hinweis(g); this.erwin(g, dt);
    if (input.pressed('camera')) { input.eat('camera'); if (s.phase === 'buch') this.buchZu(g); else if (s.phase === 'zielen') { this.phase(g, 'buch'); g.ui.buch(s.album, s.monat); g.sound('paper'); } } else if (s.phase === 'buch' && s.t !== 0 && input.pressed('jump')) this.buchZu(g); if (s.phase === 'buch') s.t += dt;
  },
  /** Erwin schaut beim Reden zu dir, sonst aufs Wasser oder zum Fisch */
  erwin(g, dt) { const s = g.s, e = g.erwin, k = (s.guckt -= dt) > 0 || s.phase === 'karte' ? 1 : s.phase === 'drill' ? 2 : 0; if (k === 2) g.sz.welt(s.D.u, s.D.v, .2, this.blick ??= new THREE.Vector3()); if (k !== s.blickArt) { s.blickArt = k; if (k === 1) (this.blick ??= new THREE.Vector3()).copy(g.ctx.player.pos).setY(g.ctx.player.pos.y + 1.55); e.lookAt?.(k ? this.blick : null); } e.update?.(dt); },
  buchZu(g) { g.ui.buch(null); g.sound('paper'); this.phase(g, 'zielen'); },
  eingabe(g, dt) {
    const s = g.s, i = g.input, kn = i.down('jump') || i.down('fire'); s.klick = kn && !s.kn; s.ab = !kn && s.kn; s.kn = kn; s.gib = i.down('back') || i.down('aim'); s.hoch = i.pressed('fwd'); s.runter = i.pressed('back'); const ax = i.axis('x'); s.zupf = Math.abs(ax) > .4 && Math.abs(s.ax ?? 0) <= .4 ? Math.sign(ax) : 0; s.ax = ax;
    const mx = i.mouse?.x ?? 0; if (Math.abs(mx - s.maus) > 2) { if (s.maus > -9e3) s.mausZeit = g.time; s.maus = mx; } if (ax) s.mausZeit = -9; s.mausAn = g.time - s.mausZeit < 6 && typeof innerWidth !== 'undefined' && i.lastDevice !== 'gamepad'; s.mausX = s.mausAn ? klemm((mx / innerWidth - .5) * 2.3, -1, 1) : 0;
    if ((s.hoch || s.runter) && ['zielen', 'laden', 'warten'].includes(s.phase) && !(s.phase === 'warten' && s.biss)) { const n = klemm(s.tiefe + (s.runter ? 1 : -1), 0, 2); if (n !== s.tiefe) { s.tiefe = n; g.sound('tick', { vol: .5, rate: 1.25 - n * .2 }); if (s.phase === 'warten') this.tiefer(g); } }
    if (i.wheel && ['zielen', 'laden', 'warten'].includes(s.phase)) { const n = klemm(s.tiefe + Math.sign(i.wheel), 0, 2); if (n !== s.tiefe) { s.tiefe = n; g.sound('tick', { vol: .5, rate: 1.25 - n * .2 }); if (s.phase === 'warten') this.tiefer(g); } }
  },
  /** Köder wandert in eine andere Tiefe: das sieht jemand */
  tiefer(g) { const s = g.s; s.pose.stoss = .1; g.sz.ring(s.pose.u, s.pose.v, .5, .5, .8); s.reiz = Math.min(2.2, (s.reiz ?? 0) + .9); s.falsch = 0; s.tippT = null; },
  /** Ein Zupfer an der Pose: lockt an, verscheucht aber den, der schon knabbert */
  zupfen(g, dir) {
    const s = g.s, P = s.pose, a = s.gast; P.zv = dir * 1.9; P.stoss = -.17; P.drall = dir * .5; s.reiz = Math.min(2.2, (s.reiz ?? 0) + .75); g.sz.ring(P.u, P.v, .75, .75, 1); g.sz.tropfen(P.u, P.v, 5, 1.1, .05, .03); g.sound('drip', { vol: .5, rate: 1.1 + s.reiz * .16 }); this.brumm(g, .12, 40);
    if (a?.zust === 'zupft' && Math.random() < .3) { this.verscheuche(g, a); this.ruf(g, 'Weggezupft! Stillhalten, wenn einer knabbert', 'rot', 1.7); g.sz.platsch(P.u, P.v, .2); s.ruhe = .5; s.warte = Math.max(0, s.warte - 1); }
  },
  /** Zeitplan: Beißzeit, Kurfürst, Schluss */
  lage(g, dt) {
    const s = g.s, L = g.left; if (L != null) {
      if (!s.beiss && L < 60) { s.beiss = true; g.ctx.ui.banner({ de: 'Beißzeit!' }, { de: 'Die letzte Minute gehört den Hungrigen' }, { ms: 1800 }); g.sound('handbell', { vol: .5 }); this.sag(g, 'beisszeit', 1); }
      if (!s.kf && L < 96 && ['zielen', 'laden', 'warten'].includes(s.phase)) this.kurfuerst(g);
      if (L < 10 && Math.ceil(L) !== s.sek) { s.sek = Math.ceil(L); if (s.sek === 10) g.ctx.audio.music?.('tense'); g.sound('tick', { vol: .7, rate: 1 + (10 - L) * .04 }); }
    }
    if (s.um && s.phase !== 'ende' && s.phase !== 'karte') { if (s.phase === 'drill' && (s.nachspiel = (s.nachspiel ?? 0) + dt) < 45) { if (!s.nachGesagt) { s.nachGesagt = true; this.sag(g, 'nachspiel', 1); g.hud('time', { de: 'Zeit' }, 'Nachspiel'); } } else this.schluss(g); }
  },
  kurfuerst(g) { const s = g.s; s.kf = 1; for (const a of s.fische.filter((a) => a.ort === 'kolk' && a.zust === 'kreist')) this.ersetze(g, a); s.nach = (s.nach ?? []).filter((n) => n.ort !== 'kolk'); const k = this.fisch(g, 'kolk', byId.kurfuerst); s.fische.push(k); s.kfFisch = k; g.ctx.ui.banner({ de: 'Der Kurfürst' }, { de: 'Ein sehr großer Schatten zieht in den Kolk' }, { ms: 2600 }); g.sound('gong', { vol: .5, rate: .7 }); g.sz.platsch(k.u, k.v, 1.1); g.sz.aufscheuchen(); this.sag(g, 'kurfuerst', 1); },

  // --- Fische im Fluss ---
  leben(g, dt) {
    const s = g.s, sz = g.sz, R = s.orte.ringe; R.wechsel -= dt; if (R.wechsel < 0 && !(s.phase === 'warten' && this.ortBei(g, s.pose.u, s.pose.v) === 'ringe')) { R.wechsel = zufall(20, 30); let n, i = 0; do { n = { u: zufall(-13, 8), v: zufall(12, 29) }; } while (i++ < 20 && (abst(n, R) < 7 || Object.entries(s.orte).some(([k, o]) => k !== 'ringe' && abst(n, o) < 5.5))); R.u = n.u; R.v = n.v; for (const a of s.fische) if (a.ort === 'ringe') a.alpha = 0; }
    for (const n of s.nach ?? []) n.t -= dt; for (const n of (s.nach ?? []).filter((n) => n.t <= 0)) s.fische.push(this.fisch(g, n.ort)); s.nach = (s.nach ?? []).filter((n) => n.t > 0);
    if (s.beiss && s.phase !== 'ende' && (s.koch = (s.koch ?? 0) - dt) < 0) { s.koch = zufall(.5, 1.5); const a = s.fische[Math.random() * s.fische.length | 0]; if (a?.zust === 'kreist' && a.f.sel < 6) { sz.platsch(a.u, a.v, zufall(.25, .5)); g.sound('splash', { pos: sz.welt(a.u, a.v), vol: .22, rate: zufall(1.1, 1.5) }); } }
    for (const a of [...s.fische]) {
      const o = s.orte[a.ort] ?? { u: a.u, v: a.v }, au = a.u, av = a.v; a.phase += dt * (a.zust === 'kreist' ? 2.6 : 7); a.alpha = folge(a.alpha, a.zust === 'weg' ? 0 : a.zust !== 'kreist' ? .66 : [.74, .8, a.f.sel === 6 ? .72 : .26][a.tiefe], a.zust === 'weg' ? 1.6 : 1.2, dt);
      if (a.zust === 'kreist') { a.w += a.tempo * dt * (a.f.sel === 6 ? .8 : 1); const k = a.rad * (1 + .22 * Math.sin(a.w * 2.3 + a.phase * .02)), U = o.u + Math.cos(a.w) * k * (a.ort === 'kante' ? 1.8 : 1), Z = o.v + Math.sin(a.w) * k * .75; a.u = a.alpha < .02 ? U : folge(a.u, U, 1.6, dt); a.v = a.alpha < .02 ? Z : folge(a.v, Z, 1.6, dt);
        if ((a.zeig -= dt) < 0) { if (a.tiefe === 0) { sz.ring(a.u, a.v, .5 + a.len * .55, .75, 1.7); a.zeig = zufall(.9, 2.1); if (Math.random() < .12) { sz.tropfen(a.u, a.v, 7, 1.6); g.sound('drip', { pos: sz.welt(a.u, a.v), vol: .5 }); } } else if (a.tiefe === 2) { a.blasen = (a.blasen ?? 0) - 1; const q = zufall(-.25, .25), w = zufall(-.25, .25); sz.ring(a.u + q, a.v + w, a.f.sel === 6 ? .34 : .2, 1, .75); sz.tropfen(a.u + q, a.v + w, 1, .35, .02, a.f.sel === 6 ? .1 : .06); if (a.blasen < 0) a.blasen = 5 + Math.random() * 6 | 0; a.zeig = a.blasen === 0 ? zufall(.7, 1.6) : zufall(.08, .2); } else { a.blitz = 1; a.zeig = zufall(1.3, 3.4); } } a.blitz = Math.max(0, (a.blitz ?? 0) - dt * 2.6); }
      else if (a.zust === 'kommt' || a.zust === 'zupft') { const d = Math.max(.001, abst(a, s.pose)), nah = a.zust === 'zupft' ? .12 : .3, w = Math.min(d, (1.5 + a.len * .6) * dt); if (d > nah) { a.u += (s.pose.u - a.u) / d * w; a.v += (s.pose.v - a.v) / d * w; } a.alpha = Math.max(a.alpha, Math.min(.66, a.alpha + dt * 1.4)); if (a.zust === 'kommt' && (a.kiel = (a.kiel ?? 0) - dt) < 0) { a.kiel = .24; sz.ring(a.u, a.v, .3 + a.len * .28, .5, .8); } }
      else if (a.zust === 'weg') { a.u += Math.sin(a.flucht) * dt * 4.2; a.v += Math.cos(a.flucht) * dt * 4.2; if (a.alpha < .03) this.ersetze(g, a); }
      const du = a.u - au, dv = a.v - av; if (Math.hypot(du, dv) > .0004) { const z = Math.atan2(-du, dv), q = ((z - a.h + Math.PI * 3) % TAU) - Math.PI; a.h += q * Math.min(1, dt * 5); }
    }
  },
  verscheuche(g, a) { if (!a) return; if (a.f.sel === 6) { a.zust = 'kreist'; a.scheu = 4; } else { a.zust = 'weg'; a.flucht = Math.atan2(a.u - g.s.pose.u, a.v - g.s.pose.v || .1) + zufall(-.5, .5); } if (g.s.gast === a) g.s.gast = null; },
  schatten(g) { const s = g.s, l = [], D = s.D; for (const a of s.fische) if (a.alpha > .015 && a !== D?.a) l.push(a); if (s.phase === 'drill' && D && !D.muell && D.y < .15) l.push({ u: D.u, v: D.v, h: D.h, len: D.len, alpha: .66 * (1 - glatt(.25, .0, D.E) * .4), phase: D.phase, art: D.a.art, wild: D.wucht }); g.sz.schatten(l); },

  // --- Zielen und Werfen ---
  zielen(g, dt) {
    const s = g.s; s.gast = s.biss = null; s.ziel = klemm(s.mausAn ? folge(s.ziel, s.mausX * (s.mausX < 0 ? 1.28 : 1), 9, dt) : s.ziel + s.ax * 1.15 * dt, -1.28, 1.0); if (s.klick && s.t > .12) { this.phase(g, 'laden'); s.kraft = 0; s.hin = 1; g.sound('creak', { vol: .25, rate: 1.7 }); }
  },
  weite: (k) => 4.6 + 29 * k,
  laden(g, dt) {
    const s = g.s; s.kraft += s.hin * dt / 1.25; if (s.kraft > 1) { s.kraft = 1; s.hin = -1; } if (s.kraft < 0) { s.kraft = 0; s.hin = 1; } s.ziel = klemm(s.mausAn ? folge(s.ziel, s.mausX * (s.mausX < 0 ? 1.28 : 1), 9, dt) : s.ziel + s.ax * .8 * dt, -1.28, 1.0);
    if (s.ab || !s.kn && s.t > .05) { const w = this.weite(s.kraft); s.flug = { u: Math.sin(s.ziel) * w, v: Math.cos(s.ziel) * w, von: g.sz.spitze.clone(), dauer: .5 + w * .026, hoch: 1.6 + w * .13 }; this.phase(g, 'flug'); this.anim(g, 'cast', { once: true }); g.sound('whoosh', { vol: .7, rate: 1.15 - s.kraft * .3 }); s.surr = 0; }
  },
  flug(g, dt) {
    const s = g.s, f = s.flug, k = Math.min(1, s.t / f.dauer), P = s.pose; g.sz.welt(f.u, f.v, .05, V); V.lerpVectors(f.von, V, k); V.y += Math.sin(k * Math.PI) * f.hoch; P.welt = (P.welt ?? new THREE.Vector3()).copy(V); P.kipp = k * 9; if ((s.surr -= dt) < 0) { s.surr = .05; g.sound('tick', { vol: .16, rate: 2.2 - k }); }
    if (k < 1) return; this.anim(g, 'fish'); Object.assign(P, { u: f.u, v: f.v, y: -.12, kipp: 0, stoss: .3, welt: null, drall: 0 }); s.gast = s.biss = null; s.ruhe = .4; s.warte = s.leer = s.reiz = s.falsch = 0; s.tippT = null; this.phase(g, 'warten');
    if (g.sz.tief(f.u, f.v) < .25 || f.u < -8.4 && f.v < s.orte.schilf.v - 2.8) { g.sound('leaves', { vol: .6 }); this.ruf(g, 'Hängt im Grünzeug', 'rot'); this.phase(g, 'einholen'); return; }
    g.sz.platsch(f.u, f.v, .3); g.sound('plop', { pos: g.sz.welt(f.u, f.v), vol: .9 });
    for (const a of s.fische) if (a.zust === 'kreist' && a.tiefe < 2 && a.alpha > .3 && abst(a, P) < .42 + a.len * .18 && a.f.sel < 6 && !s.neu) { this.verscheuche(g, a); this.sag(g, 'kopf', 1); g.sz.platsch(a.u, a.v, .4); break; }
  },
  ruf(g, x, art, sek) { g.ui.rufe(x, sek, art); },

  // --- Warten auf die Pose ---
  warten(g, dt) {
    const s = g.s, P = s.pose, sz = g.sz, ort = this.ortBei(g, P.u, P.v), O = ORTE[ort], o = s.orte[ort]; s.ort = ort; s.warte += dt; s.ruhe -= dt; let strom = O.strom;
    if (ort === 'kolk') { P.u += (-(P.v - o.v) * .16 - (P.u - o.u) * .05) * dt; P.v += ((P.u - o.u) * .12 - (P.v - o.v) * .05) * dt; strom = .03; } if (s.zupf && !s.biss) this.zupfen(g, s.zupf); s.reiz = Math.max(0, (s.reiz ?? 0) - dt * .4); P.zv = folge(P.zv ?? 0, 0, 5, dt); P.u += (P.zv - strom) * dt; const zieh = Math.abs(s.ax) > .3 && !s.biss ? s.ax : 0; P.u += zieh * .7 * dt; if (zieh) { P.v -= .1 * dt; if ((s.kiel = (s.kiel ?? 0) - dt) < 0) { s.kiel = .28; sz.ring(P.u, P.v, .55, .4, 1); } }
    P.stoss = folge(P.stoss, 0, 7, dt); let zy = 0, zk = zieh * -.35 + strom * .5;
    // jemand kommt
    if (!s.gast && !s.biss && s.ruhe < 0) {
      const eil = (1 + s.warte / 6) * (s.beiss ? 1.5 : 1) * (1 + s.reiz * .85), geduld = klemm((s.warte - 4.5) * .06, 0, .35); let da = 0, passend = 0, anders = null, nd = 9;
      for (const a of s.fische) { if (a.zust !== 'kreist' || a.alpha < .12) continue; if (a.scheu > 0) { a.scheu -= dt; continue; } const d = abst(a, P), R = a.f.sel === 6 ? 5.6 : 4.4; if (d > R) continue; da++; const ab = a.tiefe - s.tiefe; if (!ab) passend++; else if (d < nd) { nd = d; anders = a; } const passt = [.62, .075 + geduld, .004 + geduld * .5][Math.abs(ab)], gier = a.f.sel === 6 ? s.koeder ? 1.6 : .34 : a.f.raub ? s.koeder ? 2.2 : .75 : s.koeder ? .16 : 1; if (Math.random() < passt * gier * eil * (1 - d / R * .45) * dt) { a.zust = 'kommt'; s.gast = a; a.plan = 1 + Math.random() * (a.f.biss === 'zittert' ? 4 : 3) | 0; a.uhr = zufall(.25, .6); if (s.neu && s.angehauen < 2) this.ruf(g, 'Da kommt einer …', '', 1.4); break; } }
      // falsche Tiefe: der Fisch schaut nur zu, das sagt ihm keiner, aber dir
      if (!s.gast && anders && !passend) { if ((s.falsch = (s.falsch ?? 0) + dt) > 1.7 && s.tippT == null) { s.tippT = anders.tiefe; this.ruf(g, anders.tiefe > s.tiefe ? 'Da guckt einer von unten. Tiefer!' : 'Da guckt einer von oben. Höher!', 'gold', 2); g.sound('bubble', { vol: .4 }); } } else s.falsch = 0;
      if (!s.gast && s.koeder && s.warte > 2.2 && Math.random() < .42 * dt) { const a = this.fisch(g, 'frei', waehle(FISCHE.filter((f) => f.raub && f.sel < 6), (f) => f.saison[s.jz] * (f.sel > 3 ? .3 : 1))); a.tiefe = s.tiefe; a.u = P.u + zufall(-2.5, 2.5); a.v = P.v + 3.2; a.zust = 'kommt'; a.plan = 1 + Math.random() * 2 | 0; a.uhr = .4; s.fische.push(a); s.gast = a; } // Köderfisch riecht man weit
      if (!s.gast) { const m = ort === 'korb' ? s.tiefe ? .1 : .02 : s.tiefe === 2 ? .024 : .006; if (s.warte > 2 && Math.random() < m * dt * (s.muellZahl > 2 ? .4 : 1)) this.bissStart(g, { muell: this.fund(g) }, 'sackt', 2.7); else if (!da && s.warte > (s.neu ? 1.2 : 2.2)) { if (!s.leer && s.warte > 2.6) { s.leer = 1; this.sag(g, 'leer'); } if (s.warte > (s.neu ? 1.6 : 3.2) && Math.random() < (.55 + s.reiz * .5) * dt) { const f = waehle(FISCHE.filter((f) => f.sel === 1), (f) => .1 + f.tiefe[s.tiefe]), a = this.fisch(g, 'frei', f); a.tiefe = s.tiefe; a.u = P.u + zufall(-2, 2); a.v = P.v + 2.5; a.ort = 'frei'; a.zust = 'kommt'; a.plan = 1; a.uhr = .4; s.fische.push(a); s.gast = a; } } }
      if (s.warte > 7 && s.warte - dt <= 7 && Math.random() < .75) this.sag(g, 'warten');
    }
    const a = s.gast; if (a && !s.biss) {
      if (a.zust === 'kommt' && abst(a, P) < .5) { a.zust = 'zupft'; if (s.neu && s.angehauen < 2) { this.sag(g, 'zupfer'); this.ruf(g, 'Er zupft nur … warte noch', '', 1.6); } }
      if (a.zust === 'zupft' && (a.uhr -= dt) < 0) { if (a.plan-- > 0) { const st = zufall(.1, .22) * (a.f.sel > 3 ? 1.25 : 1); P.stoss += st; P.drall = zufall(-.3, .3); sz.ring(P.u, P.v, .3 + st * 1.6, .8, .9); g.sound('drip', { vol: .45 + st, rate: zufall(.9, 1.2) }); this.brumm(g, .15, 50); a.uhr = a.plan ? zufall(.28, .95) : zufall(.4, 1.25); } else this.bissStart(g, { a }, a.f.biss, { zieht: .95, hebt: 1.55, wandert: 1.2, zittert: .85 }[a.f.biss] * (s.neu && s.angehauen < 3 ? 1.6 : 1)); }
    }
    const b = s.biss; if (b) { b.t += dt; const e = glatt(0, .16, b.t); if (b.art === 'zieht') zy = -.72 * e; if (b.art === 'sackt') { zy = -.6 * glatt(0, 1.1, b.t); zk = .15; } if (b.art === 'hebt') { zy = .2 * e; zk = 1.42 * glatt(.05, .5, b.t) * b.dir; } if (b.art === 'wandert') { P.u += b.dir * 1.5 * dt * e; P.v += .35 * dt; zy = -.2 * e - .25 * glatt(.35, .8, b.t); zk = -b.dir * .75 * e; if ((b.uhr = (b.uhr ?? 0) - dt) < 0) { b.uhr = .1; sz.ring(P.u, P.v, .5, .7, .8); } } if (b.art === 'zittert') { zy = -.3 * e + Math.sin(b.t * 46) * .055; zk = Math.sin(b.t * 39) * .3; if ((b.uhr = (b.uhr ?? 0) - dt) < 0) { b.uhr = .12; sz.ring(P.u, P.v, .4, .7, .6); } }
      if (b.t > b.fenster) { this.sag(g, b.muell ? 'warten' : 'spaet', !b.muell); this.ruf(g, b.muell ? 'Abgerutscht' : 'Zu spät!', 'rot'); g.sound('bubble', { vol: .6 }); if (b.a) this.verscheuche(g, b.a); s.serieWeg = 0; s.biss = null; this.phase(g, 'einholen'); return; } }
    P.y = folge(P.y, zy - P.stoss + Math.sin(g.time * 1.9) * .012, 16, dt); P.kipp = folge(P.kipp, zk + P.drall * Math.abs(P.stoss) * 4, 12, dt);
    if (s.klick && s.t > .15) { if (b) this.anhieb(g, b); else if (a?.zust === 'zupft') { this.verscheuche(g, a); this.sag(g, 'frueh', 1); this.ruf(g, 'Zu früh!', 'rot'); g.sound('splash', { vol: .35, rate: 1.4 }); P.stoss = -.25; P.v -= .5; sz.platsch(P.u, P.v, .25); s.ruhe = .9; s.warte = Math.max(0, s.warte - 2); } else { if (a) { a.zust = 'kreist'; s.gast = null; } this.phase(g, 'einholen'); } return; }
    if (P.u < -21 || P.u > 19 || P.u < -9 && P.v < s.orte.schilf.v - 2.9 || sz.tief(P.u, P.v) < .2) this.phase(g, 'einholen');
  },
  fund(g) { const s = g.s, a = s.album; s.muellZahl = (s.muellZahl ?? 0) + 1; return waehle(MUELL, (m) => s.faenge.some((f) => f.f === m) ? .03 : a[m.id] ? 1 : 1.8); },
  bissStart(g, b, art, fenster) { const s = g.s; s.biss = { ...b, art, fenster, t: 0, dir: Math.random() < .5 ? -1 : 1 }; g.sz.ring(s.pose.u, s.pose.v, 1, .95, 1.1); g.sound(art === 'sackt' ? 'bubble' : 'gulp', { vol: .75 }); g.sound('plop', { vol: .5, rate: .8 }); this.brumm(g, .5, 160); if (s.neu && s.angehauen < 3) this.ruf(g, 'JETZT!', 'gold', .9); },
  anhieb(g, b) {
    const s = g.s, P = s.pose, gut = b.t < .34 && !b.muell; s.angehauen++; const M = b.muell, a = b.a, kg = M ? M.kg : a.kg, F = klemm(.28 + .158 * Math.log(1 + kg), .28, 1), d = Math.hypot(P.u, P.v), w = Math.atan2(P.u, P.v);
    s.D = { a, f: M ?? a.f, muell: !!M, kg, cm: a?.cm, F, Z: (2.3 + 5.3 * Math.log(1 + kg)) * (a?.f.zaeh ?? 1), E: gut ? .85 : 1, T: .45, d, w, u: P.u, v: P.v, h: 0, y: 0, vy: 0, phase: 0, wucht: 0, riss: 0, locker: 0, ruck: 0, vor: 0, zust: M ? 'last' : 'flucht', dir: Math.random() < .5 ? -1 : 1, zt: M ? 99 : zufall(.8, 1.4), t: 0, x: 0, soll: 0, len: a ? lang(a.cm) : .5, wL: Math.min(-1.32, w - .14), wR: Math.max(.94, w + .16), steg: false, name: M ? 'Etwas … Schweres?' : a.f.sel === 6 ? 'Der Kurfürst' : F < .37 ? 'Etwas Kleines' : F < .5 ? 'Ein Fisch' : F < .64 ? 'Ordentlicher Fisch' : F < .78 ? 'Großer Fisch' : 'Riesending' };
    if (a) { a.zust = 'haken'; s.D.koeder = s.koeder; if (a.f.raub) s.koeder = false; else if (s.koeder) s.koeder = false; const m = s.D.mesh = fischMesh(a.f.form, a.cm / 100 * (a.cm < 40 ? 1.35 : 1), a.cm); m.visible = false; g.add(m); s.meshes.push(m); } s.gast = s.biss = null; if (M && s.koeder && Math.random() < .4) s.koeder = false;
    this.phase(g, 'drill'); g.sz.platsch(P.u, P.v, .45 + F * .5); g.sound('splash', { pos: g.sz.welt(P.u, P.v), vol: .5 + F * .4 }); g.sound('whoosh', { vol: .5, rate: 1.5 }); g.ctx.cam.shake?.(.15 + F * .25); this.brumm(g, .8, 200); s.wank = .5; s.dreh0 = 0;
    if (gut) { this.ruf(g, 'Perfekter Anhieb', 'gold'); g.sound('chime', { vol: .45 }); if (Math.random() < .5) this.sag(g, 'perfekt'); } if (a?.f.sel === 6) { this.sag(g, 'kfhaken', 1); g.ctx.audio.music?.('tense'); }
  },
  einholen(g, dt) { const s = g.s, P = s.pose, d = Math.hypot(P.u, P.v), n = Math.max(1.2, d - (6 + d * 2.4) * dt); s.gast = s.biss = null; P.u *= n / d; P.v *= n / d; P.y = folge(P.y, .02, 8, dt); P.kipp = .6; s.dreh += dt * 26; if ((s.surr -= dt) < 0) { s.surr = .055; g.sound('tick', { vol: .22, rate: 1.7 }); g.sz.ring(P.u, P.v, .6, .5, .8); } if (n <= 1.21 && s.t > .25) this.phase(g, 'zielen'); },

  // --- Drill: Schnur straff, aber nicht zu straff ---
  drill(g, dt) {
    const s = g.s, D = s.D, sz = g.sz, f = D.f; D.t += dt; D.zt -= dt; const kurbel = s.kn && s.t > .12 && !s.gib, gib = s.gib; D.x = folge(D.x, s.ax || (s.mausAn ? Math.abs(s.mausX) > .16 ? klemm(s.mausX * 1.5, -1, 1) : 0 : 0), 11, dt); s.dreh += kurbel ? dt * 17 : 0; D.kurbel = kurbel; D.gib = gib;
    if (D.t > 80) D.E = 0; const muede = D.E <= 0; if (this.raeuber(g, D, dt, kurbel, gib)) return;
    // Was der Fisch vorhat
    if (!D.muell && D.zt <= 0) {
      if (D.zust === 'sprung') { D.zust = 'ruhe'; D.zt = zufall(.8, 1.3); }
      else if (D.zust === 'ruhe' && !muede) { const sp = f.springt && D.d < 26 && D.d > 4 && Math.random() < .3 * f.springt && D.E > .15; if (sp) { D.zust = 'anlauf'; D.zt = .55; this.ruf(g, 'Er springt! Schnur geben!', 'gold', 1.2); g.sound('bubble', { vol: .7 }); } else if (f.grund && Math.random() < .38 && D.d > 6) { D.zust = 'steht'; D.zt = 7; D.halt = 0; this.ruf(g, 'Er steht am Grund. Schnur straff halten!', '', 1.8); if (f.sel === 6) this.sag(g, 'kfzug'); } else this.flucht(g, D); }
      else if (D.zust === 'anlauf') { D.zust = 'sprung'; D.zt = 1.0; D.vy = 4.1 + Math.min(1, D.len) * .5; D.y = .16; D.brav = gib || !kurbel && D.T < .42; sz.platsch(D.u, D.v, .8); g.sound('splash', { pos: sz.welt(D.u, D.v), vol: .9, rate: 1.1 }); g.ctx.time.scale = .5; s.lupe = .55; }
      else { D.zust = 'ruhe'; D.zt = zufall(.9, 1.7) + (1 - D.E) * .7; }
    }
    if (s.lupe > 0 && (s.lupe -= dt) <= 0) g.ctx.time.scale = 1;
    if (D.vor > 0 && (D.vor -= dt) <= 0) { D.ruck = 1; sz.platsch(D.u, D.v, .2 + D.F * .5); g.sound('splash', { pos: sz.welt(D.u, D.v), vol: .25 + D.F * .5, rate: 1.3 - D.F * .4 }); g.ctx.cam.shake?.(D.F * .18); this.brumm(g, D.F * .7, 180); } // erst zuckt er, dann zieht er
    let w = { flucht: D.vor > 0 ? .3 : 1, ruhe: .22, steht: .52, last: .4, anlauf: .5, sprung: .3 }[D.zust]; if (muede) w = .06; D.wucht = folge(D.wucht, w, D.zust === 'flucht' ? 6 : 4, dt); const u = D.wucht, zug = D.muell ? .34 + D.F * .3 : D.F * (.2 + .8 * u) * (.42 + .58 * D.E);
    D.soll = D.zust === 'flucht' && !muede ? -D.dir : 0; const gegen = D.soll ? klemm(D.x * D.soll, -1, 1) : 0;
    let Z = .13 + zug * .6 + (kurbel ? .26 + Math.min(.27, .42 * zug) : 0) + (gegen > 0 ? .1 * gegen * u : .12 * gegen * u) - (gib ? .46 : 0) + D.ruck * .3 * D.F; D.ruck = Math.max(0, D.ruck - dt * 1.9); if (D.zust === 'sprung') Z = gib ? .16 : .3 + (kurbel ? .5 : .12); if (D.d < 4 && muede) Z = Math.min(Z, .6);
    D.T = Math.max(0, folge(D.T, Z, 5.2, dt) + (u > .5 ? Math.sin(g.time * 31) * .006 * u : 0));
    // Schnur: zu straff scheuert sie durch, zu locker rutscht der Haken
    D.riss = klemm(D.riss + (D.T > .92 ? Math.min(1.3, (D.T - .885) * 6.4) * dt : -.13 * dt), 0, 1.01); const hL = D.w <= D.wL + .005, hR = D.w >= D.wR - .005; if ((hL || hR) && !muede && !D.muell) { D.riss += .34 * dt; if (!D.hin) { D.hin = true; this.ruf(g, hL ? 'Er will ins Schilf! Rute nach rechts!' : 'Er will ins Gerümpel! Rute nach links!', 'rot', 1.5); this.sag(g, 'hindernis'); } if ((s.surr -= dt) < 0) { s.surr = .16; g.sound('leaves', { vol: .4 }); } } else D.hin = false;
    if (D.T > .84 && (D.knarz = (D.knarz ?? 0) - dt) < 0) { D.knarz = .42; g.sound('creak', { vol: .4 + (D.T - .84), rate: 1.3 + D.T * .5 }); this.brumm(g, .4, 120); }
    D.locker = D.T < .115 && !muede && D.zust !== 'sprung' ? D.locker + dt : Math.max(0, D.locker - dt * 2); if (D.locker > .35 && D.locker - dt <= .35) this.ruf(g, 'Zu locker! Kurbeln!', 'rot', .9);
    if (D.riss >= 1) return this.verloren(g, 'riss'); if (D.locker > 1.15 && !D.muell) return this.verloren(g, 'schlupf');
    // Kraft
    if (!D.muell) { D.E = Math.max(0, D.E - dt / D.Z * (.16 + .98 * klemm((D.T - .22) / .55)) * (gegen > .3 ? 1.5 : gegen < -.3 ? .4 : 1)); if (muede && !D.platt) { D.platt = true; this.ruf(g, 'Er ist müde. Ran mit ihm!', 'gold', 1.5); } }
    if (D.zust === 'steht') { D.halt += D.T > .5 && D.T < .93 ? dt : -dt * .5; if (D.halt > 1.5) this.flucht(g, D); }
    // Entfernung und Richtung
    let vd = 0; if (kurbel) vd -= (muede ? 4.6 : D.muell ? 3.1 : 3.1 * (1 - Math.min(.97, zug * 1.12))) * (D.zust === 'steht' ? .08 : 1); if (D.zust === 'flucht' && !muede) vd += (D.dir ? .5 : 1.9) * zug * (.5 + u) + (D.T > .8 ? 1.6 * (D.T - .8) * 4 : 0); if (gib) vd += .5 + 2.4 * zug; if (D.zust === 'sprung') vd *= .3; D.d = Math.min(46, D.d + vd * dt); D.gibt = vd > .6;
    if (!D.muell) { const seit = D.zust === 'flucht' ? D.dir * u * (1.3 + 2.3 * D.F) * (1 - .8 * Math.max(0, gegen)) : 0; D.w = klemm(D.w + (seit / Math.max(4, D.d) - (D.zust === 'ruhe' || muede ? D.w * .22 : 0) + D.x * .05 * (1 - u)) * dt, D.wL, D.wR); } else D.w = folge(D.w, 0, .3, dt);
    if (D.d < 2.7) { if (!D.muell && D.E > .12 && !D.steg && D.F > .45) { D.steg = true; D.E = Math.max(D.E, .3); D.zust = 'flucht'; D.ruck = 1; D.dir = 0; D.zt = 1.3 + D.F; D.d = 2.9; this.ruf(g, 'Er hat den Steg gesehen!', 'rot', 1.5); this.sag(g, 'steg'); sz.platsch(D.u, D.v, .9); g.sound('splash', { vol: .9 }); g.ctx.cam.shake?.(.35); } else if (D.muell || D.E < .3 || D.steg && D.E < .6 || D.F < .45) return this.gelandet(g); else D.d = 2.7; }
    // Bild und Ton am Fisch
    const pu = D.u, pv = D.v; D.u = Math.sin(D.w) * D.d; D.v = Math.cos(D.w) * D.d; const du = (D.u - pu) / dt, dv = (D.v - pv) / dt, tempo = Math.hypot(du, dv); D.phase += dt * (3 + u * 11); const zh = muede || D.zust === 'ruhe' ? Math.atan2(D.u, -D.v) + Math.sin(D.t * 2) * .35 : D.zust === 'flucht' && D.dir ? Math.atan2(-Math.cos(D.w) * D.dir, -Math.sin(D.w) * D.dir * .7 + .3) : Math.atan2(-D.u, D.v) + Math.sin(D.t * 5) * .4, q = ((zh - D.h + Math.PI * 3) % TAU) - Math.PI; D.h += q * Math.min(1, dt * 6);
    if ((D.spur = (D.spur ?? 0) - dt) < 0) { D.spur = u > .6 ? .1 : .3; sz.ring(D.u + zufall(-.15, .15), D.v + zufall(-.15, .15), .5 + D.len * .5 * (.4 + u), .35 + u * .5, 1); if (u > .7 && Math.random() < .5 + D.F * .4) sz.tropfen(D.u, D.v, 3 + D.F * 7 | 0, 1 + D.F * 1.8, .04, .03 + D.F * .025); }
    if (D.zust === 'sprung') { D.y += D.vy * dt; D.vy -= 9.4 * dt; if (D.y < 0 && D.vy < 0) { D.y = 0; D.vy = 0; D.zt = 0; sz.platsch(D.u, D.v, 1.1); g.sound('splash', { pos: sz.welt(D.u, D.v), vol: 1, rate: .85 }); g.ctx.cam.shake?.(.3); g.ctx.time.scale = 1; s.lupe = 0; if (D.T > .5 || kurbel) { if (Math.random() < .6) return this.verloren(g, 'sprungweg'); } else { D.E = Math.max(0, D.E - .2); g.ui.pop('Sauber!', sz.welt(D.u, D.v, .8), '#c9f0a0', .8); this.sag(g, 'sprung'); } } } else D.y = 0;
    if ((s.surr -= dt) < 0 && !hL && !hR) { if (D.gibt) { s.surr = .035; g.sound('tick', { vol: .3, rate: 2.3 + u * .4 }); } else if (kurbel) { s.surr = .085; g.sound('tick', { vol: .3, rate: 1.35 + D.T * .3 }); } }
  },
  // --- Räuber: ein Großer jagt den kleinen Fisch am Haken. Weiterkurbeln rettet ihn, loslassen tauscht klein gegen groß ---
  raeuber(g, D, dt, kurbel, gib) {
    const s = g.s, sz = g.sz; let r = D.r; if (!r) {
      if (D.muell || D.raub || D.geprueft || D.f.raub || D.F > .47 || D.d < 7 || D.t < .7 || !s.faenge.length) return false; D.geprueft = true; const L = g.left ?? 0, kf = s.kf === 1 && L < 70 && s.kfFisch?.zust === 'kreist' && Math.random() < .5; if (!kf && Math.random() > (s.raubZahl ? .2 : s.faenge.length > 2 ? .75 : .4)) return false; s.raubZahl = (s.raubZahl ?? 0) + 1;
      const a = kf ? s.kfFisch : this.fisch(g, 'frei', waehle(FISCHE.filter((f) => f.raub && f.sel < 6), (f) => f.saison[s.jz] * (f.sel > 3 ? .3 : 1))), w = D.w + (D.w > 0 ? -.34 : .34), d = Math.min(38, D.d + 6.5); if (!kf) { a.u = Math.sin(w) * d; a.v = Math.cos(w) * d; s.fische.push(a); } a.zust = 'jagt'; a.alpha = .3; r = D.r = { a, dran: 0, frei: 0, t: 0 };
      this.ruf(g, kf ? 'Der Kurfürst! Kurbeln rettet, loslassen lockt' : 'Räuber! Kurbeln rettet, loslassen lockt', 'gold', 2.6); g.sound('gulp', { vol: .8, rate: .6 }); g.sound('splash', { pos: sz.welt(a.u, a.v), vol: .7, rate: .8 }); sz.platsch(a.u, a.v, .8); this.brumm(g, .5, 220); this.sag(g, 'raub', 1);
    }
    const a = r.a, d = Math.max(.001, abst(a, D)), w = Math.min(Math.max(0, d - .55), (3.7 + a.len * .5) * dt); r.t += dt; a.u += (D.u - a.u) / d * w; a.v += (D.v - a.v) / d * w; { const q = ((Math.atan2(a.u - D.u, D.v - a.v) - a.h + Math.PI * 3) % TAU) - Math.PI; a.h += q * Math.min(1, dt * 7); } if ((r.w = (r.w ?? 0) - dt) < 0) { r.w = .13; sz.ring(a.u, a.v, .6 + a.len * .5, .8, .9); }
    if (d < 1.1) { if (!r.dran) { sz.platsch(a.u, a.v, .7); g.sound('splash', { pos: sz.welt(a.u, a.v), vol: .6 }); g.ctx.cam.shake?.(.15); } r.dran += dt; r.frei = kurbel ? Math.max(0, r.frei - dt * .5) : r.frei + dt * (gib ? 1.7 : 1); if (r.frei > .5) return this.zugeschnappt(g, D, r); }
    if (r.dran > 3.4 || r.t > 9) { this.raeuberWeg(g, D); this.ruf(g, 'Der Räuber dreht ab', '', 1.2); } return false;
  },
  raeuberWeg(g, D) { const a = D?.r?.a; if (!a) return; D.raub = true; D.r = null; if (a.f.sel === 6) { a.zust = 'kreist'; a.scheu = 3; } else { a.zust = 'weg'; a.flucht = Math.atan2(a.u, a.v); } },
  zugeschnappt(g, D, r) {
    const s = g.s, sz = g.sz, a = r.a, klein = D.f, d = D.d; if (D.mesh) { D.mesh.removeFromParent(); D.mesh.geometry.dispose(); s.meshes.pop(); } this.ersetze(g, D.a); D.r = null; Object.assign(s.pose, { u: D.u, v: D.v }); this.anhieb(g, { a, t: 9 }); const N = s.D; N.raub = true; N.beute = klein; N.T = .62; N.dir = 0; N.zust = 'flucht'; N.vor = .15; N.zt = 1.7; N.d = Math.max(5, d);
    s.t = 1; sz.platsch(N.u, N.v, 1.4); this.ruf(g, a.f.sel === 6 ? 'Zack! Der Kurfürst hängt!' : `Zack! Jetzt hängt ein ${a.f.name}`, 'gold', 2.2); g.sound('crash', { vol: .35, rate: .7 }); g.sound('chime', { vol: .5, rate: .8 }); g.ctx.cam.shake?.(.5); this.brumm(g, 1, 300); g.ctx.time.scale = .4; s.lupe = .4; if (a.f.sel < 6) this.sag(g, 'raubzack', 1); return true;
  },
  flucht(g, D) { const m = Math.random(); D.dir = m < .22 && D.d < 24 ? 0 : Math.random() < .5 + D.w * -.28 ? 1 : -1; if (D.w < D.wL + .2) D.dir = 1; if (D.w > D.wR - .2) D.dir = -1; D.zust = 'flucht'; D.vor = .18 + D.F * .14; D.zt = zufall(1.1, 2.1) * (.75 + D.E * .4) + D.vor; g.sz.ring(D.u, D.v, .7 + D.len * .5, .9, .9); g.sound('bubble', { vol: .3 + D.F * .4, rate: 1.3 - D.F * .4 }); if (!D.dir) this.ruf(g, 'Er zieht ab! Nicht kurbeln!', '', 1.1); },
  verloren(g, art) {
    const s = g.s, D = s.D, sz = g.sz; this.raeuberWeg(g, D); g.ctx.time.scale = 1; s.lupe = 0; g.sound(art === 'riss' ? 'snip' : 'boing', { vol: .8 }); if (art === 'riss') g.sound('whoosh', { vol: .5, rate: 1.8 }); sz.platsch(D.u, D.v, .9); this.ruf(g, { riss: 'Schnur gerissen!', schlupf: 'Vom Haken gerutscht!', sprungweg: 'Abgeschüttelt!' }[art], 'rot', 1.7); this.sag(g, D.f.sel === 6 ? 'kfweg' : art, 1); g.ctx.cam.shake?.(.5); this.brumm(g, 1, 250);
    if (D.mesh) { D.mesh.removeFromParent(); D.mesh.geometry.dispose(); s.meshes.pop(); } if (D.a) { if (D.f.sel === 6) { s.kf = 2; s.fische = s.fische.filter((a) => a !== D.a); g.ctx.audio.music?.('river'); s.nach = [...(s.nach ?? []), { ort: 'kolk', t: 3 }, { ort: 'kolk', t: 5 }]; } else { Object.assign(D.a, { u: D.u, v: D.v, zust: 'weg', alpha: .6, flucht: Math.atan2(D.u, D.v) }); } }
    if (s.serie > 1) g.hud('serie', null, null); s.serie = 0; this.wettStand(g); Object.assign(s.pose, { u: D.u * .8, v: D.v * .8, y: .1, kipp: 1, welt: null }); s.D = null; this.phase(g, 'einholen');
  },
  gelandet(g) {
    const s = g.s, D = s.D, f = D.f, sz = g.sz, knapp = !!D.r?.dran; this.raeuberWeg(g, D); g.ctx.time.scale = 1; s.lupe = 0; sz.platsch(D.u, D.v, .5 + D.F * .8); g.sound('splash', { vol: .7 }); s.serie++; const mal = f.sel === 6 ? 1 : 1 + Math.min(5, s.serie - 1) * .1, alt = s.album[f.id], kg = D.muell ? 0 : Math.round(D.kg * 100) / 100, roh = D.muell ? f.p : punkte(f, D.kg), p = Math.round(roh * mal) + (D.beute && f.sel < 6 ? 40 : 0) + (knapp ? 15 : 0);
    const K = s.K = { f, cm: D.cm, kg: D.kg, p, mal, neu: !alt, rekord: alt && !D.muell && D.cm > alt.cm, mehr: f.sel === 6 ? `${D.cm} Zentimeter Elbgeschichte.` : D.beute ? `Hat eben noch ${D.beute.name} gefrühstückt: +40` : knapp ? 'Dem Räuber vor der Nase weggezogen: +15' : '', koeder: !D.muell && D.kg < .75 && f.sel <= 2 && !s.koeder && f.id !== 'aal', zurueck: '' }; if (!D.muell) K.zurueck = f.sel === 6 ? 'Geht zurück. Ein Kurfürst dankt nicht ab.' : f.schutz ? 'Geschützt. Ein Foto, ein Diener, zurück in die Elbe.' : f.laich.includes(s.monat) ? 'Laichzeit. Der hat gerade Wichtigeres vor, also zurück.' : '';
    s.album[f.id] = { n: (alt?.n ?? 0) + 1, cm: Math.max(alt?.cm ?? 0, D.cm ?? 0), kg: Math.max(alt?.kg ?? 0, kg) }; g.ctx.save.set('angeln.album', { ...s.album }); s.faenge.push({ f, cm: D.cm, kg: D.kg, p }); g.hud('faenge', { de: 'Fänge' }, String(s.faenge.length)); if (s.serie > 1) g.hud('serie', { de: 'Serie' }, '×' + (1 + Math.min(5, s.serie) * .1).toFixed(1).replace('.', ','));
    const gewonnen = this.wettStand(g); if (gewonnen) { K.bonus = 100; K.p += 100; K.mehr = (K.mehr ? K.mehr + '<br>' : '') + 'Wette gegen Erwin gewonnen: +100'; } if (D.a) s.fische = s.fische.filter((a) => a !== D.a); if (D.a) { if (f.sel === 6) { s.kf = 3; s.nach = [...(s.nach ?? []), { ort: 'kolk', t: 3 }]; } else this.ersetze(g, D.a); }
    let m = D.mesh; if (D.muell) { m = muellModell(f.id); g.add(m); s.meshes.push(m); } K.mesh = m; K.gross = !D.muell && D.cm > 118; m.visible = true; s.D = null; s.kam.schnitt = true; this.phase(g, 'karte'); g.ui.still(); g.ui.karte(K); s.punkteOffen = K.p;
    this.anim(g, K.gross ? 'cheer' : 'carry', K.gross ? {} : { w: klemm((D.cm ?? 40) / 260, .1, .3), h: 1.08 }); const e = g.erwin; if (f.sel >= 4) { e.play?.('clap'); } const fro = f.sel === 6 ? 'staunen' : 'froh'; e.face?.(D.muell || f.sel < 4 ? 'froh' : 'staunen', 4); g.ctx.player.person?.face?.(D.muell ? 'staunen' : fro, 5); g.sound(f.sel >= 4 ? 'fanfare' : D.muell ? 'clank' : 'success', { vol: f.sel >= 4 ? .9 : .6 }); g.sound('drip', { vol: .6 }); if (f.sel === 6) { g.sound('applause', { vol: .7 }); g.sound('cheer', { vol: .5 }); }
    if (gewonnen && f.sel < 6) this.sag(g, 'wette', 1); else this.sag(g, f.sel === 6 ? 'kffang' : D.muell ? 'muell' : D.kg < .12 ? 'klein' : D.kg > 6 || f.sel > 3 ? 'gross' : 'gut', f.sel === 6 || Math.random() < .7);
  },
  karte(g, dt) {
    const s = g.s, K = s.K; if (g.input.pressed('talk') && K.koeder && !K.genommen && s.t > .25) { K.genommen = true; s.koeder = true; this.sag(g, 'koeder', 1); g.sound('pop', { vol: .6 }); return this.karteZu(g); } if ((s.klick && s.t > (K.f.sel === 6 ? 1.2 : .45)) || s.t > 9) this.karteZu(g);
  },
  karteZu(g) { const s = g.s, K = s.K; g.ui.karte(null); if (!K.genommen) { g.score(s.punkteOffen); s.punkte = g.points; g.sound('coin', { vol: .7 }); } else if (K.bonus) g.score(K.bonus); if (K.mesh) K.mesh.visible = false; s.kam.schnitt = true; if (K.f.sel === 6) g.ctx.audio.music?.('river'); if (g.erwin.play && K.f.sel >= 4) g.erwin.play('sit', { seat: .46, pose: 0 }); this.anim(g, 'fish'); this.phase(g, 'zielen'); g.sz.platsch(1.2, 2.2, K.gross ? 1.2 : .35); if (!K.genommen) g.ui.pop('+' + K.p, g.sz.welt(.2, 1.6, 2.1), '#ffe2a0', 1.1); s.K = null; if (s.um) this.schluss(g); else if (!s.wette && s.faenge.length > 1 && (g.left ?? 0) > 60) this.wette(g); },

  // --- Feierabend: der Fang liegt auf dem Steg ---
  schluss(g) {
    const s = g.s; g.ui.karte(null); g.ui.drillen({}, false); g.ctx.time.scale = 1; this.phase(g, 'ende'); s.kam.schnitt = true; g.hud('time', null, null); this.sag(g, 'ende', 1); g.sound('bell', { vol: .5 }); g.ctx.audio.music?.(null); this.anim(g, 'idle'); g.sz.schnur.visible = false; g.sz.pose.visible = false; if (s.D?.mesh) s.D.mesh.visible = false; s.D = null;
    const vc = [.02, -.02], y = g.sz.stegY; s.faenge.slice(-14).forEach((c, i) => { const m = s.meshes[s.meshes.length - Math.min(14, s.faenge.length) + i]; if (!m) return; m.visible = true; if (c.f.form) { const l = m.scale.x, h = c.f.form.h * l; if (l > 1.5) { g.sz.welt(-.4, .72, y + .04 + h * .3, m.position); m.rotation.set(0, Math.PI / 2, 0); } else { const k = vc[0] >= vc[1] ? 0 : 1, hb = Math.max(.07, h * .5); vc[k] -= hb; g.sz.welt(-.42 + k * .86 + Math.min(.12, l * .1), vc[k], y + .012 + c.f.form.w * l * .5, m.position); vc[k] -= hb + .05; m.rotation.set(-Math.PI / 2, 0, Math.PI / 2 + zufall(-.12, .12), 'ZYX'); } biege(m.geometry, i, .02, 0); } else { g.sz.welt(-1.1 - (i % 2) * .1 + (i % 3) * .1, .55 - (i % 3) * .1 - (i % 4) * .5, y + .24, m.position); m.rotation.set(0, i, 0); } });
    g.ctx.player.object3d.position.x += 1.55; g.ctx.player.object3d.position.z += .7;
  },
  ende(g) { const s = g.s; if ((s.klick && s.t > .8) || s.t > 5.5) { const F = s.faenge.filter((f) => f.f.form), M = s.faenge.length - F.length, b = F.slice().sort((a, b) => b.kg - a.kg)[0], da = FISCHE.filter((f) => s.album[f.id]).length; g.finish(g.points ?? 0, { text: { de: F.length || M ? `${F.length} ${F.length === 1 ? 'Fisch' : 'Fische'}${M ? `, ${M}× Elbmüll` : ''}.${b ? ` Schwerster: ${b.f.name}, ${kgText(b.kg)}.` : ''} Fangbuch: ${da} von ${FISCHE.length} Arten.` : 'Kein Fisch. Aber die Luft war gut.' } }); } },

  // --- Figur, Rute, Schnur, Pose, Fisch in der Hand ---
  koerper(g, dt) {
    const s = g.s, sz = g.sz, P = g.ctx.player, ph = s.phase, D = s.D, A = sz.A; let zp = .55, zy = 0, zug = .06, dh = .5, ende = null;
    if (ph === 'zielen' || ph === 'buch') { zp = .62; zy = s.ziel; } if (ph === 'laden') { zp = .8 + s.kraft * 1.0; zy = s.ziel + s.kraft * .5; } if (ph === 'flug') { zp = misch(.1, .5, glatt(.15, .6, s.t)); zy = s.ziel; dh = .7; } if (ph === 'warten' || ph === 'einholen') { zp = s.biss ? .38 : .44; zy = Math.atan2(s.pose.u, s.pose.v); if (ph === 'einholen') zug = .25; }
    if (ph === 'drill') { zy = klemm(D.w * .85 + D.x * .95, -1.6, 1.6); zp = .82 - (D.gib ? .5 : 0) + (D.kurbel ? Math.sin(g.time * 5) * .1 : 0) + D.T * .12; zug = klemm(D.T * 1.18 + .04, 0, 1.25); dh = Math.max(0, .3 - D.T); }
    s.rp = folge(s.rp, zp, ph === 'flug' ? 22 : ph === 'laden' ? 14 : 9, dt); s.ry = folge(s.ry, zy, 8, dt); s.zug = folge(s.zug ?? 0, zug, 10, dt); const blick = ph === 'karte' || ph === 'ende' ? ph === 'ende' ? .5 : 0 : -s.ry * .7, B = P.object3d; if (B && ph !== 'ende') { B.rotation.y = P.heading = blick; }
    const hand = V.set(.12, 1.06, .3), c = Math.cos(-blick), si = Math.sin(-blick), hu = hand.x * c + hand.z * si, hv = -hand.x * si + hand.z * c; sz.welt(hu, hv, sz.stegY + hand.y + s.rp * .12, W); D3.set(Math.sin(s.ry) * Math.cos(s.rp), Math.sin(s.rp), -Math.cos(s.ry) * Math.cos(s.rp)); const pr = P.person; if (pr?.ctl) { pr.ctl.pull = ph === 'drill' ? klemm(D.T) : 0; pr.ctl.reel = ph === 'drill' && D.kurbel || ph === 'einholen' ? 1 : 0; }
    const zeig = ph !== 'karte' && ph !== 'ende'; sz.rute.visible = sz.rolle.visible = zeig; sz.schnur.visible = zeig; sz.pose.visible = zeig && ph !== 'drill'; if (zeig) {
      if (ph === 'flug') ende = SCHNUR.copy(s.pose.welt ?? sz.spitze); else if (ph === 'warten' || ph === 'einholen') ende = sz.welt(s.pose.u, s.pose.v, s.pose.y + .2, SCHNUR); else if (ph === 'drill') ende = sz.welt(D.u, D.v, D.y > 0 ? D.y + .1 : .02, SCHNUR); sz.ruteStellen(W, D3, ende, s.zug, s.dreh);
      if (!ende) { const L = ph === 'laden' ? .4 : 1.15; ende = SCHNUR.copy(sz.spitze); ende.y -= L; ende.x += Math.sin(g.time * 1.7) * .05; ende.z += Math.sin(g.time * 1.3) * .04; dh = 0; } sz.schnurStellen(ende, dh, ph === 'drill' ? glatt(.8, 1, D.T) : 0);
      const p = sz.pose; if (ph === 'warten' || ph === 'einholen') { p.position.set(s.pose.u, s.pose.y, -s.pose.v); p.rotation.set(-s.pose.kipp * .3, 0, -s.pose.kipp); } else if (ph !== 'drill') { p.position.copy(ende); sz.gr.worldToLocal(p.position); p.position.y -= .4; p.rotation.set(ph === 'flug' ? s.pose.kipp : 0, 0, 0); } }
    if (ph === 'drill' && D.mesh) { const m = D.mesh, hoch = D.y > 0, da = hoch || D.E < .4 || D.wucht > .8 && D.F > .5 || D.d < 7, form = D.f.form; m.visible = da; if (da) { sz.welt(D.u, D.v, hoch ? D.y : -form.h * m.scale.x * (D.E < .2 ? .22 : .34) + Math.sin(D.t * 9) * .02, m.position); m.rotation.set(hoch ? klemm(D.vy * .22, -1, 1) : .06, D.h, hoch ? Math.sin(D.t * 14) * .5 : D.E <= 0 ? .55 : Math.sin(D.t * 8) * .18, 'YXZ'); biege(m.geometry, D.phase * (hoch ? 1.8 : 1), .05 + D.wucht * .09); } }
    if (ph === 'karte' && s.K?.mesh) { const K = s.K, m = K.mesh, z = glatt(0, .25, s.t), zapp = Math.max(0, Math.sin(s.t * 2.3)) ** 6; if (K.gross) { sz.welt(-.35, .62, sz.stegY + .02 + K.f.form.h * m.scale.x * .42, m.position); m.rotation.set(0, Math.PI / 2 + .1, 0); biege(m.geometry, s.t * (4 + zapp * 9), .035 + zapp * .08, .12); if (zapp > .6 && Math.random() < .3) sz.tropfen(-1, .7, 3, 1.2, sz.stegY + .2); } else if (K.f.form) { sz.welt(0, .43, sz.stegY + 1.13 + .05 * (1 - z) + zapp * .03, m.position); m.rotation.set(0, Math.PI / 2 + .12, .06 + zapp * .1); biege(m.geometry, s.t * (5 + zapp * 14), .03 + zapp * .07, .1); } else { sz.welt(0, .43, sz.stegY + 1.2, m.position); m.rotation.set(0, Math.PI + .35 + Math.sin(s.t * 1.4) * .45, 0); } if (Math.random() < dt * 9 * Math.max(0, 1.6 - s.t)) sz.tropfen(zufall(-.3, .3), .43, 1, .1, sz.stegY + 1.0, .014); }
  },
  hinweis(g) {
    const s = g.s, u = g.ui, ph = s.phase; u.tiefe(s.tiefe, ['zielen', 'laden', 'flug', 'warten'].includes(ph), ph === 'warten' ? s.tippT : null); u.drillen(s.D ?? {}, ph === 'drill' && !!s.D);
    const h = { zielen: [[['left', 'right'], 'zielen'], ['jump', 'halten: Schwung holen'], ['camera', 'Fangbuch']], laden: [['jump', 'loslassen: Wurf!']], flug: [], warten: s.gast?.zust === 'zupft' || s.biss ? [['jump', s.biss ? 'anhauen!' : 'erst, wenn die Pose weg ist']] : [[['left', 'right'], 'zupfen: lockt an'], ['jump', 'einholen']], drill: s.D?.r ? [['jump', 'weiterkurbeln: Fisch retten'], ['jump', 'loslassen: fressen lassen']] : [['jump', 'halten: kurbeln'], ['back', 'Schnur geben'], [['left', 'right'], 'Rute gegen den Zug']] }[ph] ?? []; u.hinweise(h);
    // Zielhilfe auf dem Wasser
    const ziel = ph === 'laden' || ph === 'zielen', G = g.ziel; g.spur.visible = ziel; G.visible = ph === 'laden'; if (ziel) { const M = this.m4 ??= new THREE.Matrix4(); let n = 0; const bis = ph === 'laden' ? this.weite(s.kraft) - 1 : 34; for (let d = 4; d < bis && n < 28; d += 1.15) { M.makeScale(1 + d * .03, 1, 1 + d * .03).setPosition(Math.sin(s.ziel) * d, .085, -Math.cos(s.ziel) * d); g.spur.setMatrixAt(n++, M); } g.spur.count = n; g.spur.instanceMatrix.needsUpdate = true; const w = this.weite(s.kraft), U = Math.sin(s.ziel) * w, Z = Math.cos(s.ziel) * w, o = this.ortBei(g, U, Z); G.position.set(U, .09, -Z); const k = 1 + w * .02 + Math.sin(g.time * 9) * .05; G.scale.set(k, 1, k); g.zielM.color.set(o === 'frei' ? '#fff3cf' : '#ffc83a'); }
    u.orte(ziel || ph === 'flug' ? s.orte : null, g.sz, ph === 'laden' ? this.ortBei(g, G.position.x, -G.position.z) : '', s.kf === 1); u.koeder(s.koeder && !['karte', 'ende', 'buch'].includes(ph));
  },

  // --- Kamera ---
  kamera(g, c, dt) {
    const s = g.s, sz = g.sz, K = s.kam, ph = s.phase, D = s.D, y0 = sz.stegY, p = V, l = W; let f = 50, tempo = 4.2;
    if (ph === 'karte') { const gr = s.K?.gross; if (gr) { sz.welt(1.1, 3.6, y0 + 1.75, p); sz.welt(.45, 0, y0 + .7, l); f = 50; } else { sz.welt(.5, 2.85 - Math.min(.35, s.t * .06), y0 + 1.62, p); sz.welt(.28, 0, y0 + 1.16, l); f = 45; } tempo = 7; }
    else if (ph === 'ende') { sz.welt(-.6 + s.t * .05, 3.1, y0 + 2.5 + s.t * .03, p); sz.welt(.2, -.9, y0 + .15, l); f = 48; tempo = 6; }
    else if (ph === 'warten' || ph === 'einholen' || ph === 'flug' && s.t > .22) { const P = s.pose, q = ph === 'flug' ? s.flug : P, d = Math.max(3, Math.hypot(q.u, q.v)), n = ph === 'einholen' ? klemm(d - 9, -2.4, 30) : Math.max(.5, d - (s.biss ? 4.9 : 5.7)), a = Math.atan2(q.u, q.v), h = ph === 'einholen' ? 2.6 : 2.7 - (s.biss ? .5 : 0); sz.welt(Math.sin(a) * n + .55 * Math.cos(a), Math.cos(a) * n - .55 * Math.sin(a), Math.max(h, n < 1.4 ? y0 + 1.9 : 0), p); sz.welt(Math.sin(a) * (d + 1.2), Math.cos(a) * (d + 1.2), .12, l); if (ph === 'flug') { l.y += Math.sin(Math.min(1, s.t / s.flug.dauer) * Math.PI) * s.flug.hoch * .35; } f = 46 - (s.biss ? 3 : 0); tempo = ph === 'flug' ? 2.6 : 3.4; }
    else if (ph === 'drill') { const a = D.w * .72, r = 3.3; sz.welt(.85 * Math.cos(a) - Math.sin(a) * r, -Math.cos(a) * r - .85 * Math.sin(a), y0 + 2.3, p); const q = misch(.45, .8, klemm(1 - D.d / 26)); sz.welt(D.u * q, D.v * q + 1.2, .9 + D.y * .4 + (1 - q) * .6, l); f = 50 - klemm(D.d / 40) * 9; tempo = 5; const w = Math.max(0, D.T - .86) * .22 + s.wank * .04; p.x += (Math.random() - .5) * w; p.y += (Math.random() - .5) * w; s.wank = folge(s.wank, 0, 4, dt); }
    else { const a = s.ziel * .62, r = 3.7; sz.welt(.8 * Math.cos(a) - Math.sin(a) * r, -Math.cos(a) * r - .8 * Math.sin(a), y0 + 2.42, p); sz.welt(p.x - sz.A.x + Math.sin(a) * 22, sz.A.z - p.z + Math.cos(a) * 22, .3, l); f = ph === 'laden' ? 47 : 50; }
    if (K.schnitt) { K.p.copy(p); K.l.copy(l); K.f = f; K.schnitt = false; } const k = 1 - Math.exp(-tempo * Math.max(dt, .0001)); K.p.lerp(p, k); K.l.lerp(l, k * 1.0); K.f = misch(K.f, f, k); c.position.copy(K.p); c.up.set(0, 1, 0); c.lookAt(K.l); if (Math.abs(c.fov - K.f) > .02) { c.fov = K.f; c.updateProjectionMatrix(); }
  },
};
