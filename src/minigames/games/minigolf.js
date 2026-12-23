// Minigolf „Klein-Wittenberg“ auf der Schlosswiese, neun Bahnen, das Original steht im Hintergrund.
// Worum: mit möglichst wenigen Schlägen durch Wittenberg in Miniatur. Entscheidung: der riskanten Asslinie (Tür, Kahn, Presse, Glocke: genau jetzt) oder dem sicheren Umweg trauen.
// Spannung: Horst hat heute früh vorgelegt, sein Ergebnis steht auf jeder Bahn oben. Einmal je Dreierblock darf man ein Ass ansagen: klappt es, kostet die Bahn nichts, sonst einen Schlag extra. Die Sonne sinkt von Bahn zu Bahn.
// Fehler: zu fest, zu früh, zu gierig. Witz: Horst, der Platzwart, kommentiert alles. Gold: angesagte Asse, nicht nur Pars.
// Physik lib/minigolf-physik.js, Bahnen lib/minigolf-bahnen(2).js, Kulisse lib/minigolf-platz.js, Ball/Schläger/Anzeige lib/minigolf-fx.js.
import * as THREE from 'three';
import { DT, R, ruht, schlag, schritt } from '../lib/minigolf-physik.js';
import { ORT, platz } from '../lib/minigolf-platz.js';
import { Anzeige, Funken, Kugel, Schlaeger, Ziellinie } from '../lib/minigolf-fx.js';
const { sin, cos, min, max, abs, hypot, atan2, exp, PI, random } = Math, TAU = PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, weich = (t) => t * t * (3 - 2 * t), dreh = (a) => a - TAU * Math.round(a / TAU), wahl = (l) => l[random() * l.length | 0];
const MAX = 7, LADEN = 1.35, ZART = .08, MEDAILLEN = [40, 22, 13], MNAME = ['Bronze', 'Silber', 'Gold'], HORST_VON = 19, HORST_BIS = 24, ABEND = [16.2, 16.6, 17.1, 17.6, 18.1, 18.6, 19, 19.4, 19.8], summe = (a) => a.reduce((x, v) => x + v, 0), V = () => new THREE.Vector3(), v1 = V(), v2 = V(), v3 = V(), v4 = V(), BUNT = ['#d9473a', '#f2c23f', '#3f78a8', '#6fae52', '#f3efe2', '#8a5aa8'];
const HORST = {
  start: ['Ich hab heute früh vorgelegt. Meine Karte hängt am Kiosk. Schlag sie, wenn du kannst.', 'Meine Runde von heute früh steht oben. Und nein, es hat keiner zugeguckt.'],
  winter: ['Ich hab heute früh gefegt und gleich vorgelegt. Meine Runde steht oben. Schlag sie, wenn du kannst.'], regel: ['Sag ein Ass an. Klappt’s, kostet die Bahn nichts. Klappt’s nicht, kostet sie einen extra.'], ansage: ['Angesagt ist angesagt. Ich schreib mit.', 'Mutig. Oder frech. Mal sehen.', 'Ruhe auf dem Platz! Hier will jemand zaubern.'], zurueck: ['Kluge Entscheidung. Feige, aber klug.'],
  angesagt: ['Angesagt und versenkt! Die Bahn geht aufs Haus.', 'Das kommt an die Tür. Also an die richtige.'], daneben_angesagt: ['Große Klappe, kleiner Ball. Macht einen extra.', 'Ansagen kostet. Einen Schlag extra.'],
  letzter: ['Letzter Versuch. Nach sechs ist Schluss, Hausordnung.'], vorn: ['Du liegst vorn. Ich such mal die starke Brille.', 'Du führst. Das kann am Wind liegen.'], hinten: ['Ich lieg vorn. Keine Sorge, ich erzähl’s jedem.', 'Ich führe. Und ich hatte Pantoffeln an.'], gleich: ['Gleichstand. Das geht mir jetzt an die Ehre.'],
  gewonnen: ['Geschlagen! Von einem Gast! Ich schließ den Kiosk.'], verloren: ['Gewonnen! Der alte Mann kann’s noch.'], remis: ['Unentschieden. Ich nenn das Gastfreundschaft.'],
  ass: ['Ein Ass! Ich hol den guten Eierlikör.', 'Ass! Das schlag ich an die Tür.', 'Mit einem Schlag! Luther hat 95 gebraucht.'],
  gut: ['Unter Par. Das merk ich mir. Und den Namen auch.', 'Sauber. Fast schon verdächtig.'], par: ['Par. Ordentlich, preußisch, reicht.', 'Genau nach Plan. Wie langweilig.'], mies: ['Par war auch nur ein Vorschlag.', 'Der Ball hat jetzt auch Muskelkater.', 'Schläger nicht werfen. Der letzte steckt noch in der Schlosskirche.'], schluss: ['Sechs Schläge. Ich trag dir ’ne Sieben ein und wir reden nie darüber.'],
  tuer: ['Geschlossen. Thesen bitte in den Briefkasten.', 'Mittagspause. War ja klar.', 'Anklopfen hilft auch nicht.'], stempel: ['Gedruckt! Auflage: ein Ball.', 'Druckfrisch. Vorsicht, färbt ab.', 'Frühneuhochdeutsch platt.'], trabi: ['He! Auf den hab ich zwölf Jahre gewartet!', 'Keine Sorge, das ist Duroplast.', 'Und er springt trotzdem nicht an.'],
  schwan: ['Martin hat Vorfahrt. Immer.', 'Den Schwan bitte nicht anspielen.'], wasser: ['Platsch. Die Elbe gibt’s zurück, ich hab ’n Kescher.', 'Seepferdchen hat er nicht, dein Ball.', 'Nasser Ball rollt langsamer. Merk’s dir.'], teich: ['Martin bringt ihn zurück. Gegen Quittung.', 'Der Teich hat jetzt einen Ball mehr als Fische.'], aus: ['Das war Außenpolitik.', 'Der Rasen gehört nicht zur Bahn.', 'Den holst du selber.'],
  turm: ['Hoch kommt jeder. Halt, nein.', 'Und wieder runter. Wie die Touristen.'], glocke: ['Es läutet! Feierabend? Nein, dein Ball.'], rohr: ['Und weg. Wo er rauskommt? Betriebsgeheimnis.', 'Rohrpost. Zustellung heute.'], daneben: ['Der Ball wollte noch was sehen.', 'Der Rand wollte ihn nicht.'],
};

export default {
  id: 'minigolf', cat: 'geschick', name: { de: 'Minigolf Klein-Wittenberg' }, desc: { de: 'Neun Bahnen, eine ganze Stadt im Kniehochformat. Die Tür geht auf und zu, der Kahn fährt, der Trabi steht. Das Original guckt von nebenan zu.' },
  how: [{ keys: 'Maus / A D', de: 'Zielen (Shift: ganz fein)' }, { keys: 'Leertaste / Maus links', de: 'Halten lädt, loslassen schlägt' }, { keys: 'W S', de: 'Kamera höher, tiefer' }, { keys: 'C', de: 'Von oben gucken, beim Laden: abbrechen' }, { keys: 'E', de: 'Ass ansagen, einmal je drei Bahnen: klappt es, kostet die Bahn nichts, sonst einen Schlag extra' }],
  touch: [['jump', 'Schlag'], ['camera', 'Von oben'], ['sprint', 'Fein zielen'], ['talk', 'Ass an-sagen']],
  place: ORT, radius: 3, score: { unit: { de: 'Schläge' }, better: 'low', medals: MEDAILLEN }, hour: 16.2, weather: 'clear', countdown: false,

  async load(g) {
    const s = g.s, { ctx } = g; s.platz = await platz(g, random); s.bahnen = s.platz.bahnen; s.zeit = 1; s.erg = []; s.ansagen = []; s.block = [0, 0, 0]; s.asse = 0; s.vorgelegt = vorgelegt(s.bahnen); s.nr = -1; s.T = 0; s.acc = 0; s.hc = .57; s.seit = SEIT; s.ton = new Map(); s.sagt = 0; s.frames = [];
    s.kugel = new Kugel(); s.linie = new Ziellinie(); s.schl = new Schlaeger(); s.funken = new Funken(); g.add(s.schl.g); g.add(s.funken.m); s.ui = new Anzeige(g, s.bahnen); s.cp = V(); s.cl = V(); s.ballW = V(); s.fov = 58;
    // Haltung am Schläger; fehlt der Baukasten der Figuren, steht die Figur einfach daneben
    try { const [{ ANIM, idle }, { B }] = await Promise.all([import('../../life/people-anim.js'), import('../../life/people-rig.js')]); ANIM.minigolf = { loop: 4, f(R, t, c) { idle(R, t, c); const a = c.o.a?.() ?? 0, x = -sin(a) * .5; R.hips(0, -.05, .06, -.2, a * .1); R.foot(1, .19, 0, .02, 0, .12); R.foot(-1, .19, 0, .02, 0, .12); R.rot(B.spine, -.2, a * .12); R.rot(B.chest, -.16, a * .22); R.rot(B.head, -.2, -a * .2); R.arm(1, x + .01, .88, -.37, .7, -.7, .5, .2, -1); R.arm(-1, -x + .01, .97, -.36, .7, -.7, .5, .2, -1); R.hand(1, 1); R.hand(-1, 1); R.face(.1, 0, -.1, .3); } }; s.anim = () => { delete ANIM.minigolf; }; } catch { s.anim = null; }
    s.spieler = { p: g.person({ seed: 1, outfit: 'alltag', ...ctx.player.look }), x: 0, z: 0, y: 0, h: 0, steht: false }; s.a0 = 0; s.leute = [];
    const o = (n, op) => { const p = g.person(op); s.leute.push({ p, n }); p.play?.('idle'); return p; }; s.horst = o('horst', { seed: 71, outfit: 'opa', hat: 'schieber' }); s.kind = o('kind', { seed: 12, outfit: 'kind', female: true }); s.gast = o('gast', { seed: 33, outfit: 'tourist', hat: 'stroh' });
    ctx.player.setVisible?.(false);
    g.listen(ctx.canvas, 'mousedown', () => { if (g.running) ctx.input.lock(); }); const halt = () => { if (s.phase === 'kraft') { s.phase = 'zielen'; s.p = null; s.t = 0; } }; g.on('pause', halt); g.listen(window, 'blur', halt); /* Pause beim Laden: der Schlag zählt nicht */ this.bahn(g, 0); s.phase = 'warten'; g.camera((c, dt) => this.kamera(g, c, dt)); this.kamStart(g);
  },
  start(g) { const s = g.s, { sky } = g.ctx; if (sky && 'speed' in sky) { s.tempoAlt = sky.speed; sky.speed = .1; } /* die Uhr stellt bahn() weiter */ g.ctx.audio.music('festival'); g.ctx.input.lock(); s.phase = 'flug'; s.t = 0; this.ansage(g); this.horst(g, g.ctx.edition?.winter ? 'winter' : 'start', 1); },
  stop(g) { const s = g.s, { ctx } = g; ctx.audio.music(null); if (s.tempoAlt != null) ctx.sky.speed = s.tempoAlt; ctx.input.unlock(); ctx.ui.subtitle('', ''); for (const q of ['golf', 'ansage', 'oben']) ctx.ui.prompt('mg:' + q, null); ctx.ui.kino?.(false); ctx.player.setVisible?.(true); s.anim?.(); for (const k of ['kugel', 'linie', 'schl', 'funken']) s[k]?.weg_(); s.platz?.dispose(); },

  // ---------------------------------------------------------------- Ablauf
  bahn(g, i) {
    const s = g.s, b = s.bahnen[i]; s.nr = i; s.b = b; s.n = 0; s.phase = 'flug'; s.t = 0; b.B.T = s.T; b.g.add(s.kugel.g, s.linie.g); s.linie.aus(); s.ball = b.B.neu(0, 0); s.kugel.leeren(); s.ruhe = { x: 0, z: 0 }; s.a = this.schief(.1, .12); s.kam = 0; s.kd = [0, 0, 1]; s.kw = [0, 0, 1]; s.alt = null; s.spieler.neu = true; s.gesagt = new Set(); s.wette = false; s.obenMal = false; s.zart = 0; s.kugel.gold = false; if (i && s.phase) { const { sky } = g.ctx; sky?.setHour?.(sky.tagstunde?.(ABEND[i]) ?? ABEND[i]); } // der Schnitt zur nächsten Bahn verdeckt den Sprung der Sonne
    // Zuschauer an den Bahnrand
    const F = b.F, setz = (p, x, z, z2) => { b.welt(x, b.B.boden + .05, z, v1); p.object3d.position.copy(v1); b.welt(0, 0, z2, v2); p.object3d.rotation.y = atan2(v1.x - v2.x, v1.z - v2.z); p.lookAt?.(s.ballW); }; const L = b.B.loch, zl = i === 8 ? L.z + 1.6 : -2.2; setz(s.kind, F[2] - .35, zl, zl - .8); setz(s.gast, F[2] - .4, zl - .9, zl - 1.8); setz(s.horst, F[0] + .36, L.z - .45, L.z); for (const q of [s.kind, s.gast, s.horst]) q.play?.('idle'); this.hud(g);
  },
  /** Horst stellt dich nur grob in Richtung: genau zielen muss man selbst */
  schief: (ab, dazu) => (random() < .5 ? -1 : 1) * (ab + dazu * random()),
  ansage(g) {
    const s = g.s, b = s.b, r = summe(s.erg), d = r - summe(s.vorgelegt.slice(0, 8)); let u = b.tipp;
    if (s.nr === 8) { const i = [2, 1, 0].find((q) => MEDAILLEN[q] - r >= 1), m = i == null ? '' : `Mit ${MEDAILLEN[i] - r >= MAX ? 'jedem Ergebnis' : MEDAILLEN[i] - r === 1 ? 'einem Ass' : `höchstens ${MEDAILLEN[i] - r} Schlägen`} holst du ${MNAME[i]}. `; u = `Letzte Bahn. ${m}${d === 0 ? 'Du und Horst: gleichauf.' : d < 0 ? `Horst liegt ${-d} hinter dir.` : `Horst liegt ${d} vor dir.`}`; g.ctx.audio.music('tense'); }
    g.ctx.ui.banner({ de: `${s.nr + 1}. ${b.name}` }, { de: u }, { ms: 2700 }); g.sound('whoosh', { vol: .3 }); if (s.nr === 1) this.horst(g, 'regel', 1);
  },
  hud(g) { const s = g.s, n = s.erg.length; g.hud('bahn', { de: 'Bahn' }, `${s.nr + 1} / 9`); g.hud('par', { de: 'Par' }, String(s.b.par)); g.hud('horst', { de: 'Horst' }, String(s.vorgelegt[s.nr])); g.hud('schlag', { de: 'Schlag' }, s.wette && !s.n ? 'Ass!' : String(min(MAX - 1, s.n + (s.phase === 'flug' || s.phase === 'zielen' || s.phase === 'kraft' || !s.n ? 1 : 0)))); g.hud('sum', { de: 'Du : Horst' }, `${summe(s.erg)} : ${summe(s.vorgelegt.slice(0, n))}`); },
  /** Bahn abrechnen: n Schläge, dazu die Ansage */
  buchen(g, n) { const s = g.s; if (n === 1) s.asse++; s.ansagen.push(s.wette ? n === 1 ? 'gut' : 'nix' : undefined); s.erg.push(s.wette ? n === 1 ? 0 : n + 1 : n); },
  /** Ass ansagen und, solange der Schläger ruht, wieder zurücknehmen */
  wetten(g) { const s = g.s; s.wette = !s.wette; s.kugel.gold = s.wette; s.sagt = 0; s.gesagt.delete('ansage'); if (s.wette) { g.sound('gong', { vol: .5 }); g.sound('card', { vol: .6 }); g.ctx.ui.banner({ de: 'Ass angesagt!' }, { de: 'Jetzt muss er mit einem Schlag rein' }, { ms: 1500 }); g.ctx.audio.music('tense'); this.horst(g, 'ansage', 1); s.kind.play?.('point', { once: true }); s.gast.play?.('photo'); s.b.welt(s.ball.x, s.ball.y, s.ball.z, v1); s.funken.stoss(v1.x, v1.y, v1.z, 26, ['#ffd35c', '#ffb01f', '#fff4cf'], { v: .9, hoch: 1.6, s: .016 }); } else { g.sound('ui', { vol: .4 }); if (s.nr < 8) g.ctx.audio.music('festival'); s.gast.play?.('idle'); this.horst(g, 'zurueck', 1); } this.hud(g); },
  /** Horst spricht, aber nicht dauernd */
  horst(g, was, immer) { const s = g.s; if (!immer && (s.sagt > 0 || s.gesagt.has(was))) return; s.gesagt?.add(was); s.sagt = 5.5; let l = HORST[was].filter((q) => q !== s.letzt?.[was]); if (!l.length) l = HORST[was]; const satz = wahl(l); (s.letzt ??= {})[was] = satz; g.ctx.ui.subtitle('Horst, Platzwart', { de: satz }); s.horst.play?.('talk'); s.redet = 2.2; },
  ton(g, n, o = {}, takt = .07) { const s = g.s, t = performance.now() / 1000; if (t - (s.ton.get(n) ?? -9) < takt) return; s.ton.set(n, t); g.sound(n, { pos: s.ballW.clone(), ...o }); },

  update(g, dt) {
    const s = g.s, { input: I, ctx } = g, b = s.ball; s.t += dt; s.sagt -= dt; if (s.redet > 0 && (s.redet -= dt) <= 0) s.horst.play?.('idle');
    const maus = I.mouse.x, frei = !I.locked && !ctx.touch?.on && !(I.mouse.buttons & 1) && s.mx != null ? clamp(maus - s.mx, -80, 80) : 0; s.mx = maus; /* am Bildschirm steckt der Weg des Fingers schon in look, und ein neu aufgesetzter Finger springt */ const weiter = s.t > .25 && (I.pressed('jump') || I.pressed('fire') || I.pressed('enter'));
    s.oben = mix(s.oben ?? 0, (s.phase === 'zielen' || s.phase === 'rollt') && I.down('camera') ? 1 : 0, 1 - exp(-9 * dt));
    if (s.phase === 'flug' || s.phase === 'warten') { this.takt(g, dt); if (s.phase === 'flug' && (s.t > 2.7 || weiter)) { if (weiter) ctx.ui.banner({ de: '' }, '', { big: true, ms: 1 }); s.phase = 'zielen'; s.t = 0; s.frisch = .4; this.hud(g); } }
    else if (s.phase === 'zielen' || s.phase === 'kraft') {
      this.takt(g, dt); s.frisch -= dt; s.zart -= dt; if (s.oben > .5) s.obenMal = true; const x = I.axis('x'), fein = I.down('sprint') ? .22 : 1; s.hold = x ? (s.hold ?? 0) + dt : 0; s.a -= x * min(1.5, .3 + s.hold * 1.3) * fein * dt + (I.look.x + frei) * .0021 * (ctx.settings.sens ?? 1) * fein * (s.phase === 'kraft' ? .45 : 1); s.hc = clamp(s.hc + I.axis('y') * dt * .8 + I.look.y * .0016 * (ctx.settings.invertY ? -1 : 1), .05, 1);
      const los = I.down('jump') || I.down('fire') || I.down('enter'), bereit = ruht(b) || b.boden && hypot(b.vx, b.vz) < .04;
      if (b.ende) this.verloren(g, b.ende);
      else if (s.phase === 'zielen') { if (I.pressed('talk') && this.darf(s)) this.wetten(g); if (bereit && s.t > .12 && s.frisch <= 0 && (I.pressed('jump') || I.pressed('fire') || I.pressed('enter'))) { s.phase = 'kraft'; s.k = 0; this.ton(g, 'click', { vol: .4 }); } }
      else { s.k += dt; const u = (s.k / LADEN) % 2, p = u < 1 ? u : 2 - u; if (floor10(p) !== floor10(s.p ?? 0)) this.ton(g, 'hover', { vol: .25, rate: .7 + p }, .02); s.p = p; if (I.pressed('camera') || I.pressed('aim') || !bereit) { s.phase = 'zielen'; s.p = null; s.t = 0; } else if (!los) { if (p < ZART) { s.phase = 'zielen'; s.p = null; s.t = 0; s.zart = 1.4; g.sound('ui', { vol: .3, rate: .7 }); } else { s.phase = 'schwung'; s.t = 0; s.pk = p; s.a0b = -.12 - .62 * p; } } }
      s.linie.zeige(s.b.B, b, s.a, s.phase === 'kraft' ? s.p : null, s.T, s.phase === 'kraft' ? 2.7 : 2.1, s.wette && !s.n); s.sw = s.phase === 'kraft' ? -.12 - .62 * s.p : mix(s.sw ?? 0, -.045, 1 - exp(-10 * dt)); s.ui.kraft(s.oben < .35, s.phase === 'kraft' ? s.p : null, s.alt, s.zart > 0 ? 'Zu zart' : 'Kraft');
    } else if (s.phase === 'schwung') { this.takt(g, dt); const u = min(1, s.t / .1); s.sw = mix(s.a0b, .02, u * u); if (u >= 1) this.schlagen(g); }
    else if (s.phase === 'rollt') {
      s.sw = s.t < .22 ? mix(.02, .55, weich(s.t / .22)) : mix(s.sw, 0, 1 - exp(-5 * dt)); this.takt(g, dt); const L = s.b.B.loch, d = hypot(b.x - L.x, b.z - L.z), v = hypot(b.vx, b.vz), hin = (L.x - b.x) * b.vx + (L.z - b.z) * b.vz > 0; const lupe = d < .55 && v < 2.5 && hin && !b.rohr && abs(b.y - L.y) < .3; s.spult = !lupe && s.t > .5 && (I.down('jump') || I.down('fire') || I.down('enter')); s.dl = d; s.zeit = mix(s.zeit, lupe ? .38 : s.spult ? 2.4 : 1, 1 - exp(-14 * dt)); if (d < .16 && !b.imLoch) s.rand = true;
      if (b.ende === 'loch') this.drin(g); else if (b.ende) this.verloren(g, b.ende); else if (ruht(b)) { if (s.rand) this.horst(g, 'daneben'); this.liegt(g); }
    } else if (s.phase === 'verloren') { this.takt(g, dt); if (s.t > 1.15) { s.ball = Object.assign(s.b.B.neu(s.ruhe.x, s.ruhe.z)); s.kugel.leeren(); this.liegt(g, true); } }
    else if (s.phase === 'drin') { s.zeit = mix(s.zeit, 1, 1 - exp(-4 * dt)); this.takt(g, dt); if (s.t > .5 && weiter) this.karte(g); else if (s.t > (s.n === 1 ? 1.6 : 1.3)) s.n === 1 && s.frames.length > 20 ? this.wieder(g) : this.karte(g); }
    else if (s.phase === 'wieder') this.film(g, dt, weiter);
    else if (s.phase === 'karte') { this.takt(g, dt); if (s.t > 2.5 || weiter) { s.ui.karte(false); if (s.nr < 8) { this.bahn(g, s.nr + 1); this.ansage(g); } else this.finale(g); } }
    else if (s.phase === 'finale') { this.takt(g, dt); if (s.t > (s.bum ?? 0)) { s.bum = s.t + .32; const l = s.b.F; s.b.welt(mix(l[0], l[2], random()), .8 + random() * 1.7, mix(-5.5, .5, random()), v1); s.funken.stoss(v1.x, v1.y, v1.z, 42, BUNT, { v: 2.8, hoch: 3, g: 3, t: 1.7, s: .085, konfetti: 1 }); g.sound('pop', { vol: .5, rate: .7 + random() * .6 }); } if (s.t > 4.2) g.finish(summe(s.erg), { text: { de: this.bilanz(s) } }); }
    if (s.phase !== 'zielen' && s.phase !== 'kraft') { s.linie.aus(); s.ui.kraft(false); }
    const z0 = s.phase === 'zielen' && s.n === 0, klick = s.phase === 'wieder' || s.phase === 'karte' || s.phase === 'flug' && s.nr > 0 || s.phase === 'drin' && s.t > .5;
    ctx.ui.prompt('mg:golf', z0 && !s.nr ? { de: 'Erst zielen, dann halten und loslassen' } : klick ? { de: 'Weiter' } : s.phase === 'rollt' && s.t > 3.2 && !(s.dl < 1) ? { de: 'Halten: vorspulen' } : null, { key: 'jump' });
    ctx.ui.prompt('mg:ansage', s.phase === 'zielen' && this.darf(s) ? { de: s.wette ? 'Ansage zurücknehmen' : 'Ass ansagen (0 Schläge oder +1)' } : null, { key: 'talk' });
    ctx.ui.prompt('mg:oben', z0 && !s.obenMal && (s.nr === 2 || s.nr === 7) ? { de: 'Halten: von oben gucken' } : null, { key: 'camera' });
    this.bilder(g, dt);
  },
  /** Ansagen geht ab Bahn 2, vor dem ersten Schlag, einmal je drei Bahnen */
  darf: (s) => s.nr > 0 && s.n === 0 && !s.block[s.nr / 3 | 0],
  bilanz(s) {
    const du = summe(s.erg), er = summe(s.vorgelegt), n = s.ansagen.filter((q) => q === 'gut').length, asse = s.asse ? `${s.asse} ${s.asse === 1 ? 'Ass' : 'Asse'}${n ? `, davon ${n} angesagt` : ''}. ` : 'Kein Ass dabei. ';
    return asse + (du < er ? `Du ${du}, Horst ${er}. Er behauptet, er hat dich gewinnen lassen.` : du > er ? `Du ${du}, Horst ${er}. Er summt schon den ganzen Abend.` : `Beide ${du}. Horst nennt das Gastfreundschaft.`);
  },
  /** Bahnzeit und Physik */
  takt(g, dt) {
    const s = g.s, B = s.b.B, b = s.ball, melde = (a, f, o) => this.treffer(g, a, f, o); s.acc = min(.12, s.acc + dt * s.zeit); while (s.acc >= DT) { s.acc -= DT; s.T += DT; if (!b.ende || b.imLoch || b.ende === 'aus') schritt(B, b, s.T, melde); if (s.phase === 'rollt' && (s.fi = (s.fi ?? 0) + 1) % 10 === 0 && s.frames.length < 2400) s.frames.push([b.x, b.y, b.z, s.T, b.platt ? 1 : 0]); } B.T = s.T; B.stelle(s.T);
  },
  schlagen(g) { const s = g.s, b = s.ball; s.phase = 'rollt'; s.t = 0; s.n++; s.spult = false; if (s.wette && s.n === 1) s.block[s.nr / 3 | 0] = 1; s.alt = s.pk; s.p = null; s.rand = false; s.frames = [[b.x, b.y, b.z, s.T, 0]]; s.fi = 0; s.kam = s.a; schlag(b, s.a, s.pk); s.zeit = 1; this.ton(g, 'ball', { vol: .35 + .6 * s.pk, rate: .9 + .3 * s.pk }); if (s.pk > .75) g.ctx.cam.shake(.12); s.b.welt(b.x, b.y - R, b.z, v1); s.funken.stoss(v1.x, v1.y, v1.z, 5 + s.pk * 10, ['#cfe3b0', '#8fb866'], { v: .7 + s.pk, hoch: .9, s: .014 }); this.hud(g); },
  liegt(g, zurueck) { const s = g.s, b = s.ball, L = s.b.B.loch; if (s.n >= MAX - 1) { s.n = MAX; this.horst(g, 'schluss', 1); g.sound('fail', { vol: .5 }); this.buchen(g, MAX); this.karte(g); return; } if (s.wette && s.n === 1) { s.kugel.gold = false; if (s.nr < 8) g.ctx.audio.music('festival'); g.sound('fail', { vol: .35 }); this.horst(g, 'daneben_angesagt', 1); s.gast.play?.('shrug', { once: true }); } else if (s.n === MAX - 2) this.horst(g, 'letzter', 1); if (!zurueck) s.ruhe = { x: b.x, z: b.z }; if (!zurueck) s.a = dreh(atan2(-(L.x - b.x), -(L.z - b.z)) + this.schief(.05, .07)); s.phase = 'zielen'; s.t = 0; s.zeit = 1; this.hud(g); },
  verloren(g, wie) {
    const s = g.s, b = s.ball; s.phase = 'verloren'; s.t = 0; s.zeit = 1; s.b.welt(b.x, b.y, b.z, v1); if (wie === 'wasser') { s.funken.stoss(v1.x, v1.y, v1.z, 34, ['#e6f4f5', '#a9d3d8', '#7fb6bf'], { v: .9, hoch: 2.6, s: .026 }); this.ton(g, 'splash', { vol: .9 }); g.ctx.ui.banner({ de: 'Platsch!' }, { de: 'Zurück auf die alte Stelle' }, { ms: 1300 }); this.horst(g, s.nr === 6 ? 'teich' : 'wasser'); if (s.nr === 6) g.sound('quack'); } else { g.ctx.ui.banner({ de: 'Aus!' }, { de: 'Zurück auf die alte Stelle' }, { ms: 1300 }); this.horst(g, 'aus'); this.ton(g, 'thud'); } s.kind.play?.('laugh', { once: true }); b.weg = wie === 'wasser';
  },
  drin(g) {
    const s = g.s, n = s.n, L = s.b.B.loch; s.phase = 'drin'; s.t = 0; this.buchen(g, n); const d = s.erg.at(-1) - s.b.par /* samt Ansage */, los = s.wette && n === 1; if (s.wette && s.nr < 8) g.ctx.audio.music('festival'); s.b.welt(L.x, L.y + .05, L.z, v1); s.funken.stoss(v1.x, v1.y, v1.z, n === 1 ? 120 : 26 + max(0, -d) * 25, BUNT, { v: n === 1 ? 1.9 : 1.1, hoch: n === 1 ? 4.4 : 2.9, g: 5, t: n === 1 ? 2 : 1.2, s: .042, konfetti: 1 }); this.ton(g, 'coin', { vol: .8 }); const { ui } = g.ctx;
    if (n === 1) { ui.banner({ de: los ? 'Angesagt!' : 'Ass!' }, { de: los ? 'Und versenkt. Diese Bahn kostet nichts.' : 'Mit einem einzigen Schlag' }, { big: true, ms: 1500 }); g.sound('fanfare'); g.sound('cheer'); if (los) g.sound('applause'); this.horst(g, los ? 'angesagt' : 'ass', 1); g.ctx.cam.shake(.25); } else { ui.banner({ de: d <= -1 ? 'Unter Par!' : d === 0 ? 'Par' : d === 1 ? 'Eins drüber' : 'Drin ist drin' }, { de: `${n} Schläge${s.wette ? ' und einer für die Ansage' : ''}` }, { ms: 1400 }); g.sound(d <= 0 ? 'success' : 'pickup'); if (d <= 0) g.sound('applause', { vol: .6 }); this.horst(g, d < 0 ? 'gut' : d === 0 ? 'par' : 'mies', d < 0); }
    const jub = d <= 0 ? 'cheer' : 'shrug'; s.spieler.p.play?.(n === 1 ? 'dance' : jub, { once: n !== 1 }); s.spieler.steht = false; s.spieler.jubel = 3; s.kind.play?.(d <= 0 ? 'cheer' : 'clap', { once: true }); s.gast.play?.(d <= 0 ? 'clap' : 'nod', { once: true }); s.horst.play?.(n === 1 ? 'cheer' : 'nod', { once: true }); if (s.nr === 8) g.sound('churchbell'); this.hud(g);
  },
  karte(g) {
    const s = g.s, n = s.erg.length, du = summe(s.erg), d = du - summe(s.vorgelegt.slice(0, n)), rest = 9 - n, i = [2, 1, 0].find((q) => MEDAILLEN[q] - du >= rest); s.phase = 'karte'; s.t = 0; s.ui.wiederholung(false); s.filmT = null;
    s.ui.karte(true, { erg: s.erg, horst: s.vorgelegt, ansagen: s.ansagen, text: d === 0 ? 'gleichauf mit Horst' : d < 0 ? `${-d} vor Horst` : `${d} hinter Horst`, fuss: i == null ? '' : rest ? `Für ${MNAME[i]}: höchstens ${MEDAILLEN[i] - du} Schläge auf ${rest === 1 ? 'der letzten Bahn' : `${rest} Bahnen`}` : `${MNAME[i]}!` });
    g.sound('card', { vol: .6 }); g.sound('press', { vol: .35 }); if (n === 3 || n === 6) this.horst(g, d < 0 ? 'vorn' : d > 0 ? 'hinten' : 'gleich', 1); this.hud(g);
  },
  finale(g) { const s = g.s; s.phase = 'finale'; s.t = 0; s.bum = 0; for (let i = 0; i < 3; i++) setTimeout(() => g.running && g.sound('churchbell', { vol: .7 }), i * 900); g.sound('cheer'); const d = summe(s.erg) - summe(s.vorgelegt); for (const q of [s.kind, s.gast]) q.play?.('clap'); this.horst(g, d < 0 ? 'gewonnen' : d > 0 ? 'verloren' : 'remis', 1); s.horst.play?.(d > 0 ? 'dance' : d < 0 ? 'shrug' : 'clap'); s.spieler.p.play?.(d > 0 ? 'clap' : 'dance'); s.spieler.jubel = 9;
    // Siegerbild: du und Horst vor den Türmen, Blick zur Kamera
    const b = s.b, y = b.Y + this.stand(b.B, 0, -1.3, .3), q = s.spieler; b.welt(-2.4, 0, 4.6, v2); b.welt(-.3, 0, -1.3, v1); s.redet = 0; Object.assign(q, { x: v1.x, z: v1.z, tx: v1.x, tz: v1.z, y, ty: y, h: atan2(v1.x - v2.x, v1.z - v2.z), frei: true, steht: false, neu: false }); const stell = (f, x, z, h) => { b.welt(x, 0, z, v1); f.object3d.position.set(v1.x, h, v1.z); f.object3d.rotation.y = atan2(v1.x - v2.x, v1.z - v2.z); }; stell(s.horst, .5, -1.7, y); stell(s.kind, b.F[0] + .3, -1.5, b.Y + b.B.boden + .05); stell(s.gast, b.F[0] + .25, -2.4, b.Y + b.B.boden + .05); },
  // --- Wiederholung eines Asses in höchstens vier Sekunden: Abschlag, Schnitt, die letzten gut zwei Meter, Zeitlupe am Loch
  wieder(g) {
    const s = g.s, F = s.frames, n = F.length - 1, L = s.b.B.loch; s.phase = 'wieder'; s.t = 0; s.ft = 0; s.kugel.leeren(); s.ui.wiederholung(true, s.b.name); g.sound('whoosh', { vol: .4 }); s.einst = null; s.fn = n; s.klack = false; s.nachhall = 0;
    for (let i = 0; i < n; i++) if (hypot(F[i][0] - L.x, F[i][2] - L.z) < .75 && F.slice(i).every((f) => hypot(f[0] - L.x, f[2] - L.z) < .8)) { s.fn = i; break; }
    let j = s.fn, w = 0; while (j > 0 && w < 1.7) { w += hypot(F[j][0] - F[j - 1][0], F[j][2] - F[j - 1][2]); j--; } s.ab = min(44, s.fn); s.an = max(j, s.ab); s.v1 = clamp((s.fn - s.an) / 66, .8, 2.4); s.v2 = clamp((n - s.fn) / 78, .3, 1.4);
  },
  film(g, dt, weiter) {
    const s = g.s, F = s.frames, n = F.length - 1; s.ft += dt * 60 * (s.ft < s.ab ? .95 : s.ft < s.fn ? s.v1 : s.v2); if (s.ft >= s.ab && s.ft < s.an) { s.ft = s.an; s.kugel.leeren(); }
    const i = clamp(s.ft | 0, 0, n - 1), t = clamp(s.ft - i, 0, 1), a = F[i], b = F[i + 1], q = s.fb ??= {}; Object.assign(q, { x: mix(a[0], b[0], t), y: mix(a[1], b[1], t), z: mix(a[2], b[2], t), vx: (b[0] - a[0]) * 60, vy: (b[1] - a[1]) * 60, vz: (b[2] - a[2]) * 60, platt: !!a[4], imLoch: a[1] < s.b.B.loch.y, rohr: null }); s.filmT = mix(a[3], b[3], t); s.b.B.stelle(s.filmT);
    if (s.ft >= n - 1) { if (!s.klack) { s.klack = true; g.sound('coin', { vol: .5 }); } s.nachhall += dt; } if (s.nachhall > .45 || weiter && s.t > .3) { s.filmT = null; s.b.B.stelle(s.T); this.karte(g); }
  },

  // ---------------------------------------------------------------- Treffer: Ton, Funken, Sprüche
  treffer(g, art, f, o) {
    const s = g.s, b = s.ball, vol = clamp(f / 3.2, .06, 1), st = (n, farben, op) => { s.b.welt(b.x, b.y, b.z, v1); s.funken.stoss(v1.x, v1.y, v1.z, n, farben, op); };
    if (art === 'bande' || art === 'gummi') { this.ton(g, art === 'gummi' ? 'bounce' : 'wood', { vol: vol * .75, rate: 1.1 + random() * .25 }); if (f > 1.6) st(4 + f * 2, ['#efe6cf', '#cbbd9c'], { v: .8, hoch: 1.1, s: .014 }); }
    else if (art === 'tuer') { this.ton(g, 'door', { vol: vol * .8 }); this.ton(g, 'metal', { vol: vol * .4 }); if (f > .8 && s.nr === 0) this.horst(g, 'tuer'); }
    else if (art === 'boden') { this.ton(g, 'bounce', { vol: vol * .5, rate: 1.2 }); if (f > 1.4) st(6, ['#a9cf86', '#d8e9b9'], { v: .6, hoch: .9, s: .015 }); } else if (art === 'gras') this.ton(g, 'thud', { vol: vol * .6 });
    else if (art === 'kuppel' || art === 'glocke') { this.ton(g, art === 'glocke' && s.nr === 8 ? 'churchbell' : 'bell', { vol: .3 + vol * .5, rate: o?.r ? 1.5 - o.r * 2.4 + random() * .15 : 1 }); if (o && 'zack' in o) o.zack = 1; st(12, ['#ffe08a', '#fff4cf', '#e3b045'], { v: 1.3, hoch: 1.5, s: .018 }); g.ctx.cam.shake(.08); if (s.nr === 8) this.horst(g, 'glocke'); }
    else if (art === 'schwan') { this.ton(g, 'quack', { vol: .9 }, .6); st(16, ['#fff', '#f2f2ec'], { v: 1, hoch: 1.8, g: 1.6, t: 1.4, s: .03, konfetti: 1 }); this.horst(g, 'schwan'); }
    else if (art === 'trabi') { this.ton(g, 'thud', { vol: vol * .7 }); if (f > .7) { this.ton(g, 'horn', { vol: .6, rate: 1.35 }, .8); this.horst(g, 'trabi'); } } else if (art === 'metall') this.ton(g, 'metal', { vol: vol * .5, rate: 1.2 }); else if (art === 'holz' || art === 'pfosten') this.ton(g, 'wood', { vol: vol * .7, rate: .9 }); else if (art === 'schilf') { this.ton(g, 'step', { vol: .6 }); st(9, ['#7fae52', '#a9c46b'], { v: .8, hoch: 1.4, s: .022 }); }
    else if (art === 'becher') this.ton(g, 'clank', { vol: .2 + vol * .4, rate: 1.5 }); else if (art === 'stempel') { this.ton(g, 'press', { vol: 1 }); this.ton(g, 'hammer', { vol: .6, rate: .7 }); st(26, ['#17181a', '#3a3a40', '#f3ecd8'], { v: 1.8, hoch: 1.2, s: .024 }); g.ctx.cam.shake(.45); this.horst(g, 'stempel'); g.ctx.ui.banner({ de: 'Gedruckt!' }, '', { ms: 900 }); } else if (art === 'plopp') this.ton(g, 'pop', { vol: .8 });
    else if (art === 'rohr') { this.ton(g, 'whoosh', { vol: .7, rate: .8 }); s.rohrT = 0; if (s.nr === 7) this.horst(g, 'rohr'); } else if (art === 'rohraus') { this.ton(g, 'pop', { vol: .7, rate: .8 }); st(8, ['#f3efe2', '#d8d2c4'], { v: .7, hoch: .8, s: .018 }); }
  },

  // ---------------------------------------------------------------- Bilder: Ball, bewegte Teile, Figuren
  bilder(g, dt) {
    const s = g.s, b = s.phase === 'wieder' ? s.fb ?? s.ball : s.ball, T = s.filmT ?? s.T, akt = s.b; for (const q of s.bahnen) { if (q !== akt) q.B.stelle(s.T); for (const f of q.k.bild) f(q === akt ? T : s.T, dt); const nah = q === akt && (hypot(b.x - q.B.loch.x, b.z - q.B.loch.z) < 1.15 || s.phase === 'drin' || s.phase === 'wieder' && s.ft >= s.ab) && s.phase !== 'flug'; q.fh = mix(q.fh, nah ? 1 : 0, s.phase === 'wieder' ? 1 : 1 - exp(-7 * dt)); q.fahne.position.y = q.B.loch.y - .17 + q.fh * .5; q.fahne.scale.setScalar(max(.01, 1 - q.fh)); q.fahne.visible = q.fh < .94; q.fahne.rotation.y = .5 * sin(s.T * 1.3 + q.i) + q.i; }
    s.platz.S.zeit.value = s.T; s.kugel.setze(b, akt.B, dt); s.kugel.mesh.visible = !b.weg; if (b.weg) s.kugel.schatten.visible = false; akt.welt(b.x, b.y, b.z, s.ballW); s.funken.lauf(dt);
    // Turmaufstieg: zurückgerollt
    if (s.phase === 'rollt' && s.nr === 1) { if (b.y > .45 && !b.rohr) s.oben1 = true; if (s.oben1 && b.y < .2) { s.oben1 = false; if (b.z > -3.4 && !b.rohr) this.horst(g, 'turm'); } }
    // Spieler: läuft zum Ball, stellt sich links daneben, schlägt nach vorn
    const p = s.spieler, o = p.p.object3d, bei = s.phase === 'zielen' || s.phase === 'kraft' || s.phase === 'schwung' || s.phase === 'flug' || s.phase === 'warten' || s.phase === 'rollt' && s.t < .9, h = akt.ry + s.a, rx = -cos(h), rz = sin(h);
    if (s.phase === 'zielen' || s.phase === 'kraft' || s.phase === 'flug' || s.phase === 'warten') { p.tx = s.ballW.x + rx * .6; p.tz = s.ballW.z + rz * .6; const lx = b.x - cos(s.a) * .6, lz = b.z + sin(s.a) * .6; p.ty = akt.Y + max(akt.B.boden + .05, this.stand(akt.B, lx, lz, b.y + .25)); p.frei = !akt.k.hoch.some((q) => weg(q, lx, lz) < .16 && (q.h > 1 || weg(q, lx, lz) < .02)); p.th = h - PI / 2; p.jubel = 0; }
    if (p.neu) { p.neu = false; p.x = p.tx; p.z = p.tz; p.y = p.ty; p.h = p.th; p.steht = false; } p.jubel = max(0, (p.jubel ?? 0) - dt); const dx = p.tx - p.x, dz = p.tz - p.z, d = hypot(dx, dz);
    if (bei && s.phase !== 'rollt' && d > .5 && !p.steht || d > .9 && bei && s.phase !== 'rollt') { if (d > 3.4) { p.x = p.tx - dx / d * 3; p.z = p.tz - dz / d * 3; } const v = min(5.2, 1.2 + d * 3), k = min(1, v * dt / d); p.x += dx * k; p.z += dz * k; p.h += dreh(atan2(-dx, -dz) - p.h) * (1 - exp(-12 * dt)); if (p.steht !== false || p.lauf !== 1) { p.p.play?.('idle'); p.lauf = 1; } p.steht = false; p.p.setSpeed?.(v); p.p.lookAt?.(null); }
    else if (bei) { if (s.phase !== 'rollt') { const k = 1 - exp(-16 * dt); p.x += dx * k; p.z += dz * k; p.h += dreh(p.th - p.h) * k; } if (!p.steht) { p.steht = true; p.lauf = 0; p.p.setSpeed?.(0); p.p.play?.('minigolf', { a: () => s.sw ?? 0, fade: .18 }); p.p.lookAt?.(null); } }
    else if (p.steht && !p.jubel) { p.steht = false; p.lauf = 0; p.p.play?.('hips'); p.p.lookAt?.(s.ballW); }
    p.y += (p.ty - p.y) * (1 - exp(-10 * dt)); o.position.set(p.x, p.y, p.z); o.rotation.y = p.h; const nahK = (v, r) => s.phase !== 'finale' && hypot(v.x - s.cp.x, v.z - s.cp.z) < r; o.visible = p.frei !== false && s.phase !== 'wieder' && !nahK(o.position, .95); p.p.update(dt); for (const q of s.leute) { q.p.object3d.visible = !nahK(q.p.object3d.position, 2.1); q.p.update(dt); } // niemand steht vor der Linse
    // Schläger: Drehpunkt Brust, gleicher Winkel wie die Arme
    const an = bei && p.steht; s.schl.g.visible = an && o.visible && (s.phase !== 'rollt' || s.t < .8); if (s.schl.g.visible) { const w = s.sw ?? 0, fx = -sin(h), fz = -cos(h), bx = s.phase === 'rollt' ? s.schlagX : s.ballW.x, bz = s.phase === 'rollt' ? s.schlagZ : s.ballW.z, by = s.phase === 'rollt' ? s.schlagY : s.ballW.y; if (s.phase !== 'rollt') { s.schlagX = bx; s.schlagZ = bz; s.schlagY = by; } const r = 1.3; v1.set(bx + fx * (sin(w) * r - R - .035), by - .02 + (1 - cos(w)) * r, bz + fz * (sin(w) * r - R - .035)); v2.set(p.x - rx * .365 + fx * sin(w) * .5, p.y + .93 + (1 - cos(w)) * .3, p.z - rz * .365 + fz * sin(w) * .5); s.schl.setze(v2, v1, h); }
  },
  stand(B, x, z, y) { const f = B.trag(x, y, z); return f && f.art !== 'papier' ? B.th : B.boden; },

  // ---------------------------------------------------------------- Kamera
  kamStart(g) { const s = g.s, b = s.b; this.ziel(g, 0, s.cp, s.cl); b.welt(3.6, 3.4, b.blick[2] - 2.6, s.cp); b.welt(...b.blick, s.cl); s.fp = s.cp.clone(); },
  /** Blick hinter dem Ball, ein Stück rechts versetzt, damit die Figur links am Rand steht und die Bahn frei bleibt. Steht ein Haus im Weg, sucht sich die Kamera den billigsten freien Platz: höher, näher heran oder seitlich herum */
  ziel(g, dreher, P, L) {
    const s = g.s, b = s.b, q = s.ball, H = b.k.hoch, rollt = s.phase === 'rollt', f = [-sin(dreher), -cos(dreher)];
    const pos = (e, dl, r) => { const a = dreher + dl, x = -sin(a), z = -cos(a), d = mix(1.75, 3.1, e) * r, h = mix(.5, 3.7, e ** 1.35); return [q.x - x * d - z * s.seit, max(q.y + h, b.B.boden + .4), q.z - z * d + x * s.seit]; };
    const frei = (c) => !H.some((o) => { const oben = b.B.boden + o.h; if (weg(o, c[0], c[2]) < .12 && c[1] < oben + .2) return true; if (!o.u && weg(o, q.x, q.z) <= 0) return false; for (let i = 1; i <= 26; i++) { const u = i / 26, y = q.y + (c[1] - q.y) * u; if (y < oben + .03 && y > b.B.boden + (o.u ?? -1) - .04 && weg(o, q.x + (c[0] - q.x) * u, q.z + (c[2] - q.z) * u) < min(.05, u * .5)) return true; } return false; });
    let w = [0, 0, 1], best = 9; if (H.length && !frei(pos(s.hc, 0, 1))) for (const dl of [0, .35, -.35, .7, -.7, 1.05, -1.05, 1.4, -1.4, 1.8, -1.8]) for (const de of [0, .2, .45, .75]) for (const r of [1, .78, .62, .4]) { const k = abs(dl) * (rollt ? 1.5 : 1.1) + max(0, abs(dl) - .6) + (dl < 0 ? .25 : 0) + de * .9 + (1 - r) * 1.5 + .45 * abs(dl - s.kd[0]) + .3 * abs(de - s.kd[1]) + .3 * abs(r - s.kd[2]); if (k < best && frei(pos(s.hc + de, dl, r))) { best = k; w = [dl, de, r]; } }
    s.kd = w; const zieh = 1 - exp(-7 * (s.kdt ?? .016)), quer = s.seit - .14; for (let i = 0; i < 3; i++) s.kw[i] += (w[i] - s.kw[i]) * zieh; b.welt(...pos(s.hc + s.kw[1], s.kw[0], s.kw[2]), P); const v = (1.15 - .5 * min(1, s.kw[1] + max(0, s.hc - .4))) * (1 - .55 * min(1, abs(s.kw[0]))); b.welt(q.x + f[0] * v - f[1] * quer, q.y + .1, q.z + f[1] * v + f[0] * quer, L);
  },
  kamera(g, c, dt) {
    const s = g.s, b = s.b; if (!b) return; const q = s.ball, L = b.B.loch, P = v3, Z = v4; let k = 9, fov = 58; s.kdt = dt; s.seit = mix(s.seit, s.phase === 'rollt' ? .34 : SEIT, 1 - exp(-4 * dt));
    if (s.phase === 'warten') { const a = .5 + g.ctx.time.now * .1; b.welt(5.2 * sin(a), 2.6, -4.6 + 6.4 * cos(a), P); b.welt(...b.blick, Z); k = 60; }
    else if (s.phase === 'flug') { this.ziel(g, s.a, v1, v2); const t = weich(clamp((s.t - .95) / 1.6, 0, 1)), a = -.55 + s.t * .22; b.welt(4.4 * cos(a), mix(2.9, 2.3, min(1, s.t)), b.blick[2] + .3 + 4.4 * sin(a), P); P.lerp(v1, t); b.welt(...b.blick, Z); Z.lerp(v2, t); k = 60; if (s.t < dt * 1.5) k = 1e3; }
    else if (s.phase === 'zielen' || s.phase === 'kraft' || s.phase === 'schwung') { this.ziel(g, s.a, P, Z); s.kam = s.a; k = s.phase === 'zielen' ? 4.5 + 11.5 * weich(clamp(s.t / 1.1, 0, 1)) : 16; if (s.phase === 'kraft') fov = 58 - 5 * (s.p ?? 0); }
    else if (s.phase === 'wieder') { this.filmkamera(g, P, Z); k = s.schnitt ? 1e3 : 10; fov = 46; }
    else if (s.phase === 'karte' || s.phase === 'drin') { const a = s.kam + .5 + s.t * .22, r = s.phase === 'drin' ? 1.9 : 2.5; b.welt(L.x + sin(a) * r, L.y + 1.15, L.z + cos(a) * r, P); b.welt(L.x, L.y + .25, L.z, Z); k = 4; fov = 50; }
    else if (s.phase === 'finale') { const u = weich(min(1, s.t / 3.2)), w = 1 - u; b.welt(w * w * 1.9 + 2 * w * u * 5.6 - u * u * 2.4, mix(1.5, 2.7, u), w * w * -8.4 - 2 * w * u * 2.2 + u * u * 4.6, P); /* Bogen rechts an den Türmen vorbei */ b.welt(mix(0, .4, u), mix(1, 1.8, u), mix(-10, -9, u), Z); k = 3.2; }
    else { const zx = L.x - q.x, zz = L.z - q.z, d = hypot(zx, zz); if (d > 1.1 && s.phase === 'rollt' && s.t > .35) s.kam += clamp(dreh(atan2(-zx, -zz) - s.kam) * 1.1, -.75, .75) * dt; this.ziel(g, s.kam, P, Z); k = 5.5; const nah = clamp(1 - (d - .4) / 1.4, 0, 1); if (s.phase === 'rollt' && abs(q.y - L.y) < .4) { b.welt(L.x, L.y + .05, L.z, v1); Z.lerp(v1, nah * .7); fov = 58 - 14 * nah; } }
    if (s.oben > .01) { const F = b.F, cz = (F[1] + F[3]) / 2; b.welt(0, 10.4, cz + 3.4, v1); b.welt(0, 0, cz + .3, v2); P.lerp(v1, weich(s.oben)); Z.lerp(v2, weich(s.oben)); k = 12; }
    P.y = max(P.y, g.world.height(P.x, P.z) + .4); const m = 1 - exp(-k * dt); s.cp.lerp(P, m); s.cl.lerp(Z, m); s.cp.y = max(s.cp.y, b.Y + this.dach(b, s.cp)); c.position.copy(s.cp); c.lookAt(s.cl); s.fov = mix(s.fov, fov, 1 - exp(-6 * dt)); if (abs(c.fov - s.fov) > .02) { c.fov = s.fov; c.updateProjectionMatrix(); }
  },
  /** Mindesthöhe der Kamera über Häusern und Türmen der Bahn: weicher Bogen darüber statt mitten hindurch */
  dach(b, p) { const dx = p.x - b.X, dz = p.z - b.Z, x = dx * b.c - dz * b.s, z = dx * b.s + dz * b.c; let y = -9; for (const o of b.k.hoch) { const d = weg(o, x, z) - .15; if (d < 1.5) y = max(y, mix(b.B.boden + o.h + .35, b.B.boden + .3, weich(clamp(d / 1.5, 0, 1)))); } return y; },
  /** drei Einstellungen: tief hinterher, von der Seite, am Loch */
  filmkamera(g, P, Z) { const s = g.s, b = s.b, q = s.fb ?? s.ball, L = b.B.loch, e = s.ft < s.ab ? 0 : s.ft < s.fn ? 1 : 2; s.schnitt = e !== s.einst; s.einst = e; if (s.schnitt) { s.fx = q.x; s.fz = q.z; } if (e === 0) { b.welt(q.x + .34, q.y + .42, q.z + 1.45, P); b.welt(q.x, q.y + .1, q.z - 1.2, Z); } else if (e === 1) { b.welt(min(b.F[2] - .4, 2.6), max(1.7, q.y + .5), mix(s.fz, L.z, .55) + 1, P); b.welt(q.x, q.y, q.z, Z); } else { b.welt(L.x + .62, L.y + .42, L.z - .85, P); b.welt(q.x * .5 + L.x * .5, L.y + .05, q.z * .5 + L.z * .5, Z); } },
};
const floor10 = (v) => Math.floor(v * 10), SEIT = .74;
/** Horsts Runde von heute früh: je Bahn 1 bis 4 Schläge, zusammen ungefähr Silber */
const vorgelegt = (B) => { for (;;) { const l = B.map((b) => { const z = random(); return max(1, b.par + (z < .12 ? -2 : z < .52 ? -1 : z < .9 ? 0 : 1)); }), n = summe(l); if (n >= HORST_VON && n <= HORST_BIS) return l; } };
/** Abstand von (x,z) zum Umriss eines Hauses: Rechteck {hx,hz} oder Kreis {r}; 0 oder kleiner = darin */
const weg = (o, x, z) => o.r ? hypot(x - o.x, z - o.z) - o.r : hypot(max(0, abs(x - o.x) - o.hx), max(0, abs(z - o.z) - o.hz));
