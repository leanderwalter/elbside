// Großer Preis vom Wall: zwei Runden um die Altstadt auf echten Straßen gegen fünf Wittenberger Originale. Drift lädt Schub, Windschatten und knappe Vorbeifahrten füllen die Leiste, am Start zählt die Drehzahl.
// Idee: jede Kurve fragt „sauber durch oder quer und schneller raus?“. Spannung: Feld bleibt dicht, letzte Runde mit Schwan und Tetzlaffs Ablass-Schub. Fehler: zu gierig gedriftet, Bande. Witz: Herbert, 81. Gold: Sieg mit Bestzeit.
// Teile: lib/strassenrennen-strecke.js (Kurs, Ideallinie), -rechnung.js (Fahrgefühl, Gegner), -kulisse.js (Aufbauten, Publikum), -anzeige.js (Bild).
// Ergebnis: finish(zeit, { platz, tetzlaff: besiegt?, text }). In der Geschichte (opt.story) fährt man Gerda, ohne Wahl und ohne Geist, und es zählt nur eins: vor Tetzlaff ankommen, sonst fail.
import * as THREE from 'three';
import { Strecke, wrap, BEWEGLICH } from '../lib/strassenrennen-strecke.js';
import { Rennen, WAGEN, GERDA, FAHRER, PLATZ } from '../lib/strassenrennen-rechnung.js';
import { Kulisse, TORE, schwan, farbig, kasten, rohr, fase, mergeGeometries } from '../lib/strassenrennen-kulisse.js';
import { Anzeige, zeit } from '../lib/strassenrennen-anzeige.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, weich = (t) => t * t * (3 - 2 * t), rnd = (a = 1, b = 0) => b + Math.random() * (a - b);
const RUNDEN = 2, SCHWAN = 2118, STUFE = ['#ffe07a', '#ffb02e', '#ff6a3c', '#6fd0ff'];
const SPRUCH = {
  tetzlaff: { vor: ['Für 19,95 lasse ich Sie wieder vorbei.', 'Vorfahrt ist eine Frage des Kontostands.', 'Winken Sie ruhig, ich winke nicht zurück.'], hinter: ['Das wird teuer. Für Sie.', 'Überholen kostet in meiner App extra.', 'Ich lege Einspruch ein!'], stoss: ['Wissen Sie, was dieser Lack kostet?', 'Das war Handarbeit! Aus Italien!'] },
  herbert: { vor: ['Der dritte Gang hilft, junger Mensch.', 'Ich hab noch einen Kuchen im Ofen.', 'Zwei Takte. Für dich reicht einer.'], hinter: ['Fahr ruhig. An der Kurve hab ich dich.', 'Zu meiner Zeit hat man noch gegrüßt.'], stoss: ['Die Beule war vorher schon.', 'Pappe hält das aus.'] },
  mandy: { vor: ['Heiß und fettig, weg da!', 'Ich hab noch vier Adressen!', 'Trinkgeld nehm ich im Vorbeifahren.'], hinter: ['Das gibt eine kalte Vier Jahreszeiten.', 'Hey! Ich bin bei der Arbeit!'], stoss: ['Die Salami! Pass auf die Salami auf!', 'Jetzt ist es eine Calzone.'] },
  ronny: { vor: ['Taxameter läuft!', 'Einmal Wall und zurück, ja?', 'Kurzstrecke, bitte sehr.'], hinter: ['Umweg kostet extra.', 'Na, wer hat’s denn da eilig?'], stoss: ['Das zahlt die Genossenschaft.', 'Quittung?'] },
  kevin: { vor: ['War das jetzt rechts vor links?', 'Ich bin im vierten Gang! Mama!'], hinter: ['Ich lasse Sie einfädeln!', 'Blinken nicht vergessen!'], stoss: ['Zählt das als Fehlerpunkt?', 'Das kam in der Theorie nicht dran!'], schreck: ['Da war ein Schild! Glaub ich.', 'Schulterblick! Schulterblick!'] },
};
const PLATZTEXT = [['Sieg!', 'Tetzlaff liest gerade sein eigenes Kleingedrucktes.'], ['Platz zwei', 'Nur einer war schneller, und der erzählt es jetzt allen.'], ['Platz drei', 'Podium! Herbert reicht dir ein Handtuch.'], ['Platz vier', 'Undankbar seit 1517.'], ['Platz fünf', 'Kevin fragt, ob er dir das Einparken zeigen soll.'], ['Platz sechs', 'Von sechs. Aber mit Haltung. Und Applaus vom Pommesstand.']];

export default {
  id: 'strassenrennen', cat: 'strasse', name: { de: 'Großer Preis vom Wall' },
  desc: { de: 'Zwei Runden um die Altstadt gegen Tetzlaff, eine Lieferfahrerin und einen Rentner, der um vier zum Kaffee muss. Die Straße ist gesperrt, das Tempolimit auch.' },
  how: [{ keys: 'W / S', de: 'Gas und Bremse' }, { keys: 'A / D', de: 'Lenken' }, { keys: 'Leertaste', de: 'In der Kurve halten: Drift. Loslassen: Schub' }, { keys: 'Shift', de: 'Schubleiste zünden. Füllt sich durch Windschatten, Drift und knappes Vorbeifahren' }, { keys: 'F', de: 'Zurück auf die Straße' }, { keys: 'C / Q / H', de: 'Kamera, Rückblick, Hupe' }],
  place: { x: -326.2, z: 196.2, heading: 2.81 }, radius: 3.2,
  score: { unit: 's', better: 'low', medals: [175, 145, 139], fmt: zeit },
  hour: 17.6, weather: 'clear', countdown: false,

  async load(g) {
    const { ctx } = g, s = g.s, W = g.world; ruhe(g, true);
    await W.loadAround(150, 20, 1050).catch?.(() => {});
    const hoehe = s.hoehe = strassenhoehe(ctx), S = s.S = new Strecke(W, { hindernis: hindernisse(ctx) }); raeumen(g, S);
    s.K = new Kulisse(g, S, hoehe); moebel(g, S); g.off.push(() => s.K.dispose()); s.A = new Anzeige(g, S);
    const merk = ctx.save.get('strassenrennen', {}); s.merk = merk; s.i = clamp(merk.wagen ?? 0, 0, WAGEN.length - 1); s.wette = 0; s.geistAn = !!merk.geist;
    s.phase = 'laden'; s.t = 0; s.cam = { p: new THREE.Vector3(), l: new THREE.Vector3(), yaw: 0, fov: 60, art: merk.kamera ?? 0, stoss: 0 }; s.bilder = []; s.farbe = new THREE.Color();
    // Feld: Gegner stehen schon da, dein Wagen kommt mit der Wahl
    s.R = new Rennen(S, { wagen: wagen(g), runden: RUNDEN, zufall: () => g.rnd(), leicht: g.opt.story ? Math.min(.1, (merk.pleiten ?? 0) * .034) : 0 }); // in der Geschichte wird Tetzlaff nach jeder Pleite etwas milder
    s.R._rang(); s.R.g.forEach((c, i) => { if (g.opt.story && c.f.id === 'herbert') c.karte = '#b98a63'; s.bilder[i] = new Wagenbild(g, c.f.typ, g.opt.story && c.f.id === 'herbert' ? '#7b5a42' : c.f.farbe, c, 3 + i * 5); if (c.f.id === 'kevin' && s.bilder[i].v) s.bilder[i].v.blink = 1; }); eigener(g);
    // Leute mit Aufgabe: Käthe schwenkt die Zielflagge, Bolle steht am Kreisel und isst
    const setz = (o, w, seite, ab, anim) => { const p = s.K.rand(w, seite, ab), f = g.person(o); f.object3d.position.set(p.x, g.y(p.x, p.z), p.z); f.object3d.rotation.y = p.h + (seite > 0 ? Math.PI / 2 : -Math.PI / 2) + (o.dreh ?? 0); f.play?.(anim); return { f, s: w }; };
    s.leute = [setz({ seed: 11, outfit: 'oma', female: true, age: 78, dreh: .5 }, 3.4, -1, .95, 'wave'), setz({ seed: 66, outfit: 'polizei', dreh: .3 }, 1256, 1, 1.5, 'wave')]; s.leute[0].f.hold?.(flagge(), 'right');
    s.martin = schwan(); g.add(s.martin); const o = s.hin = { s: SCHWAN, d: S.wert(S.r, SCHWAN) + 1.4, r: .55, x: 0, z: 0, v: 0, aktiv: false }; martinhin(s, o); s.R.hindernisse.push(o);
    s.geist = !g.opt.story && merk.geist && merk.dat ? new Geist(g, merk) : null; s.wind = fahrtwind(g); s.namen = namen(g, s.R); g.off.push(() => { for (const n of s.namen) { n.material.map.dispose(); n.material.dispose(); } }); feldstellen(g, 0); g.camera((c, dt) => kamera(g, c, dt)); // Kamera sofort führen, damit die Startkarte schon das Feld zeigt
  },

  start(g) {
    const { ctx } = g, s = g.s; ctx.audio.music?.('race'); s.T = { skid: g.loop('skid', { vol: 0 }), wind: g.loop('fahrtwind', { vol: 0 }), menge: g.loop('crowd', { vol: .18 }), schramm: g.loop('scrape', { vol: 0 }) };
    if (!s.bilder[5]?.v) s.motor = ctx.audio.engine?.('sport'); g.off.push(() => { s.motor?.stop?.(); ctx.audio.music?.(null); });
    const klick = (e) => { const q = e.target.closest('[data-w],[data-los],[data-wette],[data-geist]'); if (!q || s.phase !== 'wahl') return; if (q.dataset.w != null) waehle(g, +q.dataset.w); else if ('los' in q.dataset) los(g); else if ('wette' in q.dataset) wette(g); else geist(g); }; g.listen(s.A.el, 'click', klick);
    if (g.opt.story) { los(g, ctx.query.has('test')); return; }
    phase(g, 'wahl'); if (ctx.query.has('test') && !ctx.query.has('wahl')) los(g, true);
  },

  update(g, dt) {
    const { ctx, input: I } = g, s = g.s, A = s.A, R = s.R; s.t += dt; for (const l of s.leute) l.f.update?.(dt);
    if (s.phase === 'wahl') { const P = padrichtung(g), an = (a) => P === a || I.pressed(a); if (an('left')) waehle(g, (s.i + 2) % 3); if (an('right')) waehle(g, (s.i + 1) % 3); if (an('fwd') && !g.opt.story) wette(g); if (an('back')) geist(g); if (s.t > .4 && (I.pressed('enter') || I.pressed('jump') || I.pressed('use'))) los(g); feldstellen(g, dt); }
    else if (s.phase === 'vor') { const n = Math.floor(s.t / 1.55); if (n !== s.vn) { s.vn = n; if (n < 5) { const f = FAHRER[4 - n]; A.vor(f); g.sound('whoosh', { vol: .35 }); if (f.id === 'herbert') g.sound('horn_trabant', { vol: .3 }); } } if (n >= 5 || s.t > .3 && (I.pressed('enter') || I.pressed('jump') || I.pressed('use'))) { A.vor(null); phase(g, 'ampel'); } feldstellen(g, dt); }
    else if (s.phase === 'ampel') ampel(g, dt);
    else if (s.phase === 'rennen' || s.phase === 'ziel') rennen(g, dt);
    if ((s.schildT = (s.schildT ?? 0) - dt) < 0) { s.schildT = .4; schilderweg(g); } const p = R.p; s.K.update(dt, p.x, s.py ?? 6, p.z);
  },

  stop(g) { const s = g.s; if (s.verdeckt) for (const f of s.verdeckt.reverse()) try { f(); } catch (e) { console.error(e); } s.verdeckt = null; ruhe(g, false); },
};

// --- Ablauf ---
function phase(g, p) { g.s.phase = p; g.s.t = 0; g.s.vn = -1; if (p === 'wahl') zeigeWahl(g); if (p === 'ampel') { const s = g.s; s.lampen = 0; s.rpm = .1; s.heiss = 0; s.gruen = 3.35 + g.rnd(0, .9); s.K.ampel(0); s.A.hud(true); } }
function zeigeWahl(g) { const s = g.s; s.A.wahl({ i: s.i, wette: s.wette, story: g.opt.story, rekord: g.runner.best(g.spec.id), geist: s.merk.geist ? s.geistAn : null }); }
/** Gamepad in der Wagenwahl: Steuerkreuz oder linker Stick, je Ausschlag einmal */
function padrichtung(g) { const s = g.s, G = g.input.gamepad; if (!G) return null; const b = (i) => G.buttons[i]?.pressed, x = G.axes[0] ?? 0, y = G.axes[1] ?? 0, r = b(14) || x < -.55 ? 'left' : b(15) || x > .55 ? 'right' : b(12) || y < -.55 ? 'fwd' : b(13) || y > .55 ? 'back' : null, neu = r !== s.padR ? r : null; s.padR = r; return neu; }
function waehle(g, i) { const s = g.s; if (i === s.i) return; s.i = i; g.sound('click'); g.sound('shift', { vol: .5 }); eigener(g); zeigeWahl(g); s.t = 0; }
function wette(g) { const s = g.s, geld = g.ctx.save.money ?? 0, L = [0, 5, 10, 25, 50, 100].filter((n) => n <= geld); s.wette = L[(L.indexOf(s.wette) + 1) % L.length] ?? 0; g.sound('coin', { vol: .5 }); zeigeWahl(g); }
function geist(g) { const s = g.s; if (!s.merk.geist) return; s.geistAn = !s.geistAn; g.sound('click'); zeigeWahl(g); }
function los(g, still = false) {
  const s = g.s; s.A.wahl(null); if (!still) g.sound('success', { vol: .5 }); s.merk = { ...s.merk, wagen: s.i }; g.ctx.save.set('strassenrennen', s.merk);
  if (s.bilder[5].v && g.ctx.player.vehicle !== s.bilder[5].v) { s.bilder[5].v.auto = true; g.ctx.player.enter(s.bilder[5].v); } else if (!s.bilder[5].v) g.ctx.player.setVisible?.(false), g.off.push(() => g.ctx.player.setVisible?.(true));
  if (still || s.merk.gesehen) phase(g, 'ampel'); else { s.merk.gesehen = true; g.ctx.save.set('strassenrennen', s.merk); phase(g, 'vor'); }
}
/** Womit man fährt: in der Geschichte immer Gerda */
const wagen = (g) => g.opt.story ? GERDA : WAGEN[g.s.i];
/** Wagen des Spielers bauen oder tauschen */
function eigener(g) { const s = g.s, w = wagen(g), p = s.R.p; s.bilder[5]?.weg(); p.w = w; p.m = w.m; s.bilder[5] = new Wagenbild(g, w.typ, w.farbe, p, 96); if (g.opt.story) { const n = startnummer(); s.bilder[5].o.add(n); g.off.push(n.userData.weg); } feldstellen(g, 0); }
function feldstellen(g, dt) { const s = g.s; for (const b of s.bilder) b?.setz(dt, s.hoehe); s.py = s.bilder[5] ? s.bilder[5].y : 6; for (const n of s.namen ?? []) n.visible = false; }

/** Fünf rote Lampen, dann grün. Gas hebt die Drehzahl, im grünen Feld startet man am besten. */
function ampel(g, dt) {
  const s = g.s, I = g.input, A = s.A, R = s.R, bot = s.bot?.(R, 'start', s), gas = bot ? bot.gas : Math.max(0, I.axis('throttle')); const z = s.rpm > .955 && gas ? -.05 : 0;
  s.rpm = clamp(s.rpm + (gas > .1 ? 1.25 * gas * (1.15 - s.rpm * .62) : -1.05) * dt + z, .1, 1); s.heiss = s.rpm > .88 ? s.heiss + dt : Math.max(0, s.heiss - dt * 2); R.p.gas = gas;
  A.start(true, s.rpm, s.heiss > .05 || s.rpm > .93 ? 'Zu viel! Gas kurz loslassen.' : s.rpm > .66 && s.rpm < .84 ? 'Genau so. Halten!' : `${g.ctx.touch?.on ? '„Gas“' : g.input.lastDevice === 'gamepad' ? 'RT' : taste(g, 'fwd')} antippen: Zeiger im grünen Feld halten`);
  const n = Math.min(5, Math.floor(Math.max(0, s.t - .35) / .55)); if (n > s.lampen) { s.lampen = n; s.K.ampel(n); g.sound('count', { rate: .9 + n * .02 }); s.cam.stoss = .12; }
  if (s.heiss > .3 && Math.random() < dt * 30) for (const q of s.bilder[5].reifen(R.p)) fx(g)?.smoke?.(q.x, q.y + .1, q.z, -Math.sin(R.p.h) * -3, -Math.cos(R.p.h) * -3, .9);
  if (s.motor) { s.motor.setRpm?.(s.rpm); s.motor.setLoad?.(gas); } for (const c of R.g) c.gas = c.wach ? .3 + .3 * Math.sin(s.t * 6 + c.i) : 0; s.bilder.forEach((b, i) => { b.drehzahl = i === 5 ? s.rpm : .25 + .25 * Math.abs(Math.sin(s.t * (2 + i * .3) + i)); }); feldstellen(g, dt); anzeigen(g, dt);
  if (s.t > s.gruen) { const r = s.rpm, art = r > .66 && r < .84 ? 'traum' : s.heiss > .35 ? 'verheizt' : r > .5 ? 'gut' : 'normal'; s.K.ampel(5, true); g.sound('go'); g.sound('cheer', { vol: .8 }); A.start(false); A.ruf('LOS!', 'g', 900); if (art === 'traum') { A.ruf('Traumstart!', 'gruen'); g.sound('sparkle'); g.sound('whoosh', { vol: .8 }); s.cam.stoss = .5; } else if (art === 'verheizt') A.ruf('Reifen verheizt!', 'rot'); R.start(art); s.rec = []; s.recT = 0; s.zt = 0; s.zeiten = []; s.torN = 0; phase(g, 'rennen'); setTimeout(() => g.running && s.K.ampel(0), 2600); s.funkT = 5; }
}

function eingabe(g) { const I = g.input, s = g.s; if (s.bot) return s.bot(s.R, 'fahren', s); const t = I.axis('throttle'); return { gas: Math.max(0, t), brems: Math.max(0, -t), lenk: I.axis('x'), drift: I.down('handbrake'), schub: I.down('sprint') || I.down('talk') }; }

function rennen(g, dt) {
  const { ctx, input: I } = g, s = g.s, R = s.R, S = s.S, p = R.p, A = s.A, K = s.K, F = fx(g); const e = eingabe(g); if (s.phase === 'rennen' && !s.bot) { if (I.pressed('use')) R.zurueck(); if (I.pressed('camera')) { s.cam.art = (s.cam.art + 1) % 3; s.merk = { ...s.merk, kamera: s.cam.art }; ctx.save.set('strassenrennen', s.merk); } if (I.pressed('horn')) hupe(g); }
  const vor = R.rang ? new Map(R.g.map((c) => [c, c.platz < p.platz])) : null; martin(g, dt); R.schritt(dt, e); for (const q of R.ev) ereignis(g, q); R.ev.length = 0; if (R.p.fertig == null && vor) for (const c of R.g) { const v = c.platz < p.platz; if (v !== vor.get(c)) ueberholt(g, c, v); }
  // Bilder der Wagen, Höhe, Räder, Funken, Rauch
  for (const b of s.bilder) b.setz(dt, s.hoehe); freieSicht(g); s.py = s.bilder[5].y; ctx.player.pos.set(p.x, s.py, p.z); K.hutstoss(R.alle, dt, (q, c) => { if (c.ich || Math.hypot(c.x - p.x, c.z - p.z) < 40) g.sound('pop', { pos: { x: q.x, y: q.y, z: q.z }, vol: .7, rate: .7 }); if (c.ich) { s.huete = (s.huete ?? 0) + 1; if (s.huete === 5) A.ruf('Fünf Hüte. Sauber geräumt.', 'k'); } });
  effekte(g, dt, F); toene(g, dt); schildernamen(g); anzeigen(g, dt);
  if (s.phase === 'rennen') { s.zt += dt; if (s.rec.length < 6000 && (s.recT -= dt) <= 0) { s.recT += .1; s.rec.push(Math.round(p.x * 10), Math.round(p.z * 10), Math.round(p.h * 100)); } if (s.geist) s.geist.setz(R.t, s.hoehe, s.geistAn, p); torpruefung(g); hinweis(g, e); if (R.t > 420) g.fail({ de: 'Die Feuerwehr baut schon die Absperrung ab. Morgen wieder.' }); }
  else { s.zielT += dt; if (s.geist) s.geist.setz(0, s.hoehe, false, p); if ((s.zielN = (s.zielN ?? 0) - dt) < 0) { s.zielN = .4; tafel(g); } if (s.zielT > (s.kurz ? 2.2 : 8) || s.zielT > 1.6 && (I.pressed('enter') || I.pressed('jump') || I.pressed('use'))) abschluss(g); }
}
/** Name der Taste; am Handy das Wort auf dem Knopf, am Gamepad zündet auch X den Schub */
function taste(g, a) { const pad = g.input.lastDevice === 'gamepad'; if (g.ctx.touch?.on) return { handbrake: '„Drift“', sprint: '„Schub“', fwd: '„Gas“' }[a]; const q = g.input.label(pad && a === 'sprint' ? 'talk' : a); return typeof q === 'string' ? q : q.de; }
function anzeigen(g, dt) { const s = g.s; s.A.update(g.ctx.time.real ?? dt, s.R, { taste: g.ctx.touch?.on ? '' : taste(g, 'sprint'), geist: s.geist && s.geistAn ? s.geist : null }); }
/** Wer dir im Nacken sitzt, stünde zwischen Kamera und Wagen: dort nicht zeichnen, der Pfeil unten verrät ihn */
function freieSicht(g) { const s = g.s, A = g.ctx.camera.position, p = s.R.p, x = p.x - A.x, z = p.z - A.z, l = x * x + z * z; for (let i = 0; i < 5; i++) { const c = s.R.g[i], o = s.bilder[i].o; let weg = false; if (l > 4) { const t = clamp(((c.x - A.x) * x + (c.z - A.z) * z) / l, -.25, 1); weg = t < .8 && Math.hypot(c.x - A.x - x * t, c.z - A.z - z * t) < (s.bilder[i].aus ? 2.05 : 1.8); } if (weg !== !!s.bilder[i].aus || weg) { s.bilder[i].aus = weg; o.visible = !weg; } } }
function hupe(g) { const s = g.s, p = s.R.p; g.sound(['zweitakter', 'gerda'].includes(wagen(g).id) ? 'horn_trabant' : 'horn', { vol: .9 }); if (s.bilder[5].v) s.bilder[5].v.controls.horn = false; for (const c of s.R.g) { const a = c.prog - p.prog; if (a > 2 && a < 22 && c.f.id === 'kevin') { c.laune = .84; c.launeT = 1.2; funk(g, c, 'schreck'); } else if (a > 2 && a < 18 && c.f.id === 'herbert' && !s.taub) { s.taub = true; sag(g, c, 'Was? Ich hab das Hörgerät aus.'); } } }

/** Zwischenzeiten an den Luftbögen und an der Ziellinie */
function torpruefung(g) {
  const s = g.s, p = s.R.p, n = TORE.length + 1, i = s.torN % n, r = Math.floor(s.torN / n), ziel = r * s.S.len + (i < TORE.length ? TORE[i].s : s.S.len); if (p.prog < ziel || p.fertig != null) return; const t = s.R.t, alt = s.merk.zeiten?.[s.torN]; s.zeiten.push(+t.toFixed(3)); s.torN++; s.A._tz = t; const d = alt != null ? t - alt : null; s.A.tor(i < TORE.length ? TORE[i].name : `Runde ${r + 1}`, d); g.sound('chime', { vol: .55, rate: d == null || d <= 0 ? 1.12 : .88 }); if (i < TORE.length) s.K.tordurch(i, d == null || d <= 0); s.R.plus(.06);
}
function hinweis(g, e) {
  const s = g.s, R = s.R, p = R.p; if (s.merk.fertigGelernt || s.bot) return; const l = s.lern ??= { d: 0, s: 0, n: 0 }; if (p.drift) l.d = 1; if (p.brennt) l.s = 1; const L = (a) => taste(g, a);
  if (R.t > (l.n ?? 0)) { if (!l.d && Math.abs(s.S.wert(s.S.kl, p.s + p.v * 1.3)) > .011 && R.t > 5) { s.A.ruf(`${L('handbrake')} halten: Drift`, 'k', 2200); l.n = R.t + 9; } else if (l.d && !l.s && p.schub > .5) { s.A.ruf(`${L('sprint')}: Schub zünden`, 'k', 2200); l.n = R.t + 9; } } if (l.d && l.s && R.t > 30) { s.merk = { ...s.merk, fertigGelernt: true }; g.ctx.save.set('strassenrennen', s.merk); }
}

// --- Ereignisse ---
function ereignis(g, e) {
  const s = g.s, R = s.R, p = R.p, A = s.A, F = fx(g), y = (s.py ?? 6) + .5;
  if (e.t === 'stufe') { g.sound('chime', { vol: .35, rate: .9 + e.st * .22 }); s.blitz = .25; }
  else if (e.t === 'kick') { g.sound('whoosh', { vol: .55 + e.st * .15, rate: .9 + e.st * .1 }); A.ruf(['', 'Schub!', 'Super-Schub!', 'Wall-Rakete!'][e.st], e.st > 2 ? 'gruen' : 'k', 800); s.cam.stoss = Math.max(s.cam.stoss, .12 * e.st); }
  else if (e.t === 'drift' && e.an) g.sound('slip', { vol: .4 });
  else if (e.t === 'wand') { const k = clamp(e.k / 16, .1, 1); g.sound(e.k > 7 ? 'crash' : 'thud', { vol: .3 + .7 * k, pos: { x: e.x, y, z: e.z } }); s.cam.stoss = Math.max(s.cam.stoss, k); F?.sparks?.(e.x, y, e.z, 0, 0, 4 + e.k | 0, 3 + e.k * .3); const st = s.K.art[e.sg > 0 ? 1 : 0][p.i]; if (st === 1 && e.k > 4) for (let i = 0; i < 14; i++) F?.puff?.({ x: e.x + rnd(.6, -.6), y: y + rnd(.6), z: e.z + rnd(.6, -.6), vx: rnd(5, -5) + p.vx * .2, vy: rnd(5, 1), vz: rnd(5, -5) + p.vz * .2, life: rnd(1.5, .6), s0: .1, s1: .16, color: Math.random() < .5 ? '#e6c878' : '#c79d4c', a: 1, g: 6, drag: 1.4 }); if (e.k > 9) { A.ruf(st === 1 ? 'Stroh im Kühler!' : 'Rums!', 'rot', 900); zeitlupe(g, .22); } }
  else if (e.t === 'stoss') { const k = clamp(e.k / 12, .15, 1); g.sound(e.k > 6 ? 'crash' : 'metal', { vol: .3 + .6 * k, pos: { x: e.x, y, z: e.z } }); s.cam.stoss = Math.max(s.cam.stoss, k * .8); F?.sparks?.(e.x, y, e.z, 0, 0, 5 + e.k | 0, 4); if (e.k > 4) funk(g, e.c, 'stoss'); }
  else if (e.t === 'dreher') { A.ruf('Dreher! +Schub', 'gruen', 1200); if (R.t - (s.dreherT ?? -99) > 14) { s.dreherT = R.t; zeitlupe(g, .3); } g.sound('gasp', { vol: .8 }); s.dreher = (s.dreher ?? 0) + 1; }
  else if (e.t === 'nah') { s.nahN = (s.nahN ?? 0) + 1; A.ruf(e.art === 'wagen' ? ['Haarscharf!', 'Zentimeterarbeit!', 'Kaum Lack dazwischen!'][s.nahN % 3] : e.art === 'schwan' ? 'Martin verschont!' : 'Bandenkuss!', e.art === 'schwan' ? 'gruen' : 'k', 950); g.sound('whoosh', { vol: .6, rate: 1.25 }); g.sound('sparkle', { vol: .35 }); }
  else if (e.t === 'sog') { A.ruf('Windschatten', 'k', 800); }
  else if (e.t === 'gwand') { if (Math.hypot(e.c.x - p.x, e.c.z - p.z) < 50) { F?.sparks?.(e.c.x, y, e.c.z, 0, 0, 8, 4); g.sound('metal', { pos: { x: e.c.x, y, z: e.c.z }, vol: .5 }); } }
  else if (e.t === 'letzte') { A.ruf('Letzte Runde!', 'g', 1700); g.sound('bell'); g.sound('cheer', { vol: .9 }); s.K.jubel.value = 1; }
  else if (e.t === 'ablass') { A.ruf('Tetzlaff kauft sich frei!', 'rot', 1700); sag(g, e.c, 'Tempolimit? Hab ich schon abgegolten.'); g.sound('cash', { vol: .9 }); s.ablass = { c: e.c, t: 2.6 }; }
  else if (e.t === 'spruch') funk(g, e.c, e.art); else if (e.t === 'zurueck') { g.sound('pop'); s.cam.neu = true; }
  else if (e.t === 'hindernis') { A.ruf('Martin ist beleidigt!', 'rot', 1500); g.sound('honk', { vol: 1 }); g.sound('quack', { vol: 1, rate: .7 }); s.flug = { t: 0, v: [p.vx * .3 + rnd(3, -3), 7, p.vz * .3 + rnd(3, -3)] }; zeitlupe(g, .35); for (let i = 0; i < 18; i++) F?.puff?.({ x: e.o.x + rnd(.5, -.5), y: y + rnd(.6), z: e.o.z + rnd(.5, -.5), vx: rnd(4, -4) + p.vx * .3, vy: rnd(4, 1), vz: rnd(4, -4) + p.vz * .3, life: rnd(2.4, 1.2), s0: .12, s1: .22, color: '#ffffff', a: 1, g: 1.2, drag: 2.4 }); }
  else if (e.t === 'ziel' && e.c.ich) ankunft(g);
  else if (e.t === 'ziel' && e.c.f?.id === 'tetzlaff' && p.fertig == null) sag(g, e.c, 'Schicken Sie die Rechnung an sich selbst.');
}
function zeitlupe(g, sek) { const T = g.ctx.time, s = g.s; if (s.lupe) return; s.lupe = sek; T.scale = .35; clearTimeout(s.lupeT); s.lupeT = setTimeout(() => { T.scale = 1; s.lupe = 0; }, sek * 1000); if (!s.lupeOff) { s.lupeOff = true; g.off.push(() => { clearTimeout(s.lupeT); T.scale = 1; }); } }
function funk(g, c, art) { const L = SPRUCH[c.f.id]?.[art]; if (!L || g.s.R.t < (g.s.funkT ?? 0)) return; g.s.funkT = g.s.R.t + 5.5; const n = c.sn = (c.sn ?? (g.rnd() * 7 | 0)) + 1; g.s.A.funk(c.name, c.karte, L[n % L.length]); }
function sag(g, c, text) { g.s.funkT = g.s.R.t + 5; g.s.A.funk(c.name, c.karte, text, 3400); }
function ueberholt(g, c, vorn) { const s = g.s; if (s.R.t < 3 || Math.abs(c.prog - s.R.p.prog) > 30) return; if (!vorn) g.sound('success', { vol: .22, rate: 1.3 }); if (c.f.id === 'tetzlaff' || g.rnd() < .6) funk(g, c, vorn ? 'vor' : 'hinter'); }

function ankunft(g) {
  const s = g.s, R = s.R, p = R.p; s.phase = 'ziel'; s.zielT = 0; s.t = 0; s.kurz = g.ctx.query.has('test'); R._rang(); s.platz = p.platz; s.A.hud(false); g.sound('fanfare'); g.sound('applause', { vol: 1 }); g.sound('cheer', { vol: 1 }); s.K.jubel.value = 1; zeitlupe(g, .7); s.konfetti = 3;
  s.K.jubel.value = 1; const t = R.g.find((c) => c.f.id === 'tetzlaff'); s.geschlagen = t.fertig == null || t.fertig > p.fertig; /* er kann im selben Bild ankommen */ const b = g.runner.best(g.spec.id); s.bestzeit = b == null || p.fertig < b; if (!g.opt.story && (!s.merk.dat || p.fertig < (s.merk.t ?? Infinity))) { s.merk = { ...s.merk, geist: true, t: p.fertig, wagenGeist: s.i, zeiten: s.zeiten, dat: packen(s.rec) }; g.ctx.save.set('strassenrennen', s.merk); }
}
function tafel(g) { const s = g.s, R = s.R, L = R.alle.map((c) => ({ name: c.ich ? 'Du' : c.name, ich: c.ich, t: R.schaetz(c), ca: c.fertig == null })).sort((a, b) => a.t - b.t || (a.ich ? -1 : 1)); if (s.zielT > .9) s.A.zielkarte({ titel: PLATZTEXT[s.platz - 1][0], text: PLATZTEXT[s.platz - 1][1], liste: L }); }
function abschluss(g) {
  const s = g.s, p = s.R.p, ok = s.geschlagen; let text = PLATZTEXT[s.platz - 1].join('. ').replace('!.', '!'); if (s.wette && !g.opt.story) { g.ctx.save.addMoney(ok ? s.wette : -s.wette, 'wette'); text += ok ? ` Wette gewonnen: +${s.wette} €.` : ` Wette verloren: −${s.wette} €. Tetzlaff zählt laut mit.`; g.sound(ok ? 'cash' : 'fail'); }
  if (s.dreher > 1) text += ` ${s.dreher} Dreher verursacht. Die Werkstatt dankt.`; const info = { platz: s.platz, tetzlaff: ok, wagen: wagen(g).id, text: { de: text } }; if (g.opt.story) { s.merk = { ...s.merk, pleiten: ok ? 0 : (s.merk.pleiten ?? 0) + 1 }; g.ctx.save.set('strassenrennen', s.merk); } if (g.opt.story && !ok) g.fail({ de: 'Tetzlaff war vor dir im Ziel. Du bittest höflich um Revanche. Er lässt bitten.' }); else g.finish(+p.fertig.toFixed(2), info);
}

// --- Martin, der Schwan ---
function martinhin(s, o) { const q = s.S.punkt(o.s, o.d); o.x = q.x; o.z = q.z; s.martin.position.set(q.x, s.hoehe(q.x, q.z), q.z); s.martin.rotation.y = q.h + Math.PI / 2; }
function martin(g, dt) {
  const s = g.s, o = s.hin, p = s.R.p, M = s.martin; if (s.flug) { const f = s.flug; f.t += dt; f.v[1] += (3 - f.v[1]) * dt; M.position.x += f.v[0] * dt; M.position.y += f.v[1] * dt; M.position.z += f.v[2] * dt; M.rotation.z = Math.sin(f.t * 26) * .35; M.rotation.y += dt * 2; o.aktiv = false; if (f.t > 6) M.visible = false; return; }
  const da = s.S.len + SCHWAN - p.prog; if (!o.aktiv && !o.durch && da < 330 && da > 0) { o.aktiv = true; g.sound('honk', { pos: { x: o.x, y: 6, z: o.z }, vol: 1 }); } if (o.aktiv) { o.d -= dt * 1.55; martinhin(s, o); M.rotation.z = Math.sin(g.time * 9) * .07; M.position.y += Math.abs(Math.sin(g.time * 9)) * .03; if (o.d < -s.S.wert(s.S.l, SCHWAN) - 1.2) { o.aktiv = false; o.durch = true; } }
}

// --- Funken, Rauch, Spuren, Flammen ---
const fx = (g) => g.ctx.vehicles?.fx;
function effekte(g, dt, F) {
  const s = g.s, R = s.R, p = R.p, c = Math.cos(p.h), n = Math.sin(p.h); s.blitz = Math.max(0, (s.blitz ?? 0) - dt); if (!F?.puff) return;
  for (let k = 0; k < 6; k++) { const w = R.alle[k], b = s.bilder[k], v = Math.abs(w.v), nah = w.ich || Math.hypot(w.x - p.x, w.z - p.z) < 60; if (!nah) { b.spurweg(F); b.flamme(0); continue; } const quer = w.ich ? w.drift ? 1 : clamp(Math.abs(w.quer ?? 0) / 3 - .35, 0, 1) + (w.brems > .5 && v > 14 ? .4 : 0) + (w.fest > 0 ? 1 : 0) : w.dreh ? 1 : clamp(Math.abs(w.beta) * 4 - .75, 0, 1) + (w.brems && v > 25 ? .3 : 0) + (R.t < 1.3 && w.wach <= 0 ? .5 : 0), rad = b.reifen(w);
    rad.forEach((q, j) => { if (quer > .12 && v > 3 || w.ich && w.fest > 0) { F.skid?.(b.spur[j], q.x, q.y, q.z, clamp(quer, .25, 1), .19, false); if (Math.random() < dt * 34 * quer) F.smoke?.(q.x, q.y + .12, q.z, w.vx, w.vz, .45 + quer * .5, w.f?.id === 'herbert' ? '#c3cbd6' : undefined); } else F.skid?.(b.spur[j], 0, 0, 0, 0); });
    // eigener Drift: Funken in der Farbe der Ladestufe
    if (w.ich && w.drift) { const col = STUFE[w.stufe]; for (const q of rad) for (let i = 0; i < 2; i++) if (Math.random() < dt * (18 + w.stufe * 26)) F.puff({ x: q.x + rnd(.15, -.15), y: q.y + .06, z: q.z + rnd(.15, -.15), vx: w.vx * .55 + rnd(3, -3), vy: rnd(3.6, .8), vz: w.vz * .55 + rnd(3, -3), life: rnd(.42, .16), s0: .06 + w.stufe * .025, s1: .015, color: col, a: 1, g: 9, drag: .8, add: true, glow: 4 + w.stufe }); if (s.blitz > 0) for (const q of rad) F.puff({ x: q.x, y: q.y + .2, z: q.z, vx: w.vx * .9, vy: .5, vz: w.vz * .9, life: .16, s0: .5, s1: 1.3, color: col, a: .7, drag: .2, add: true, glow: 2 }); }
    // Schub: Flammen aus dem Auspuff
    const feuer = w.ich ? w.kick > 0 || w.brennt : w.schub > 0; b.flamme(feuer ? w.ich ? w.brennt ? 2 : 1 : 3 : 0, dt);
    if (feuer && Math.random() < dt * 46) { const sh = Math.sin(w.h), ch = Math.cos(w.h), l = b.dims.l / 2 + .5, sd = Math.random() < .5 ? -.5 : .5; F.puff({ x: w.x + sh * l + ch * sd, y: b.y + .33, z: w.z + ch * l - sh * sd, vx: w.vx * .6 + rnd(1.5, -1.5), vy: rnd(2, .2), vz: w.vz * .6 + rnd(1.5, -1.5), life: rnd(.4, .15), s0: .06, s1: .02, color: w.ich && w.brennt ? '#9fe0ff' : '#ffc04a', a: 1, g: 5, drag: .6, add: true, glow: 4 }); }
    if (w.ich && w.streif > 0 && v > 6) { const sg = Math.sign(w.d), x = w.x + Math.cos(w.h) * sg * .95, z = w.z - Math.sin(w.h) * sg * .95; if (Math.random() < dt * 55) F.sparks?.(x + rnd(1.4, -1.4) * n, b.y + rnd(.7, .3), z + rnd(1.4, -1.4) * c, 0, 0, 2, 4); }
    if (Math.abs(w.d) > s.S.bahn[w.i] + 1.1 && v > 12 && Math.random() < dt * v * .5) { const q = rad[w.d > 0 ? 1 : 0]; F.dust?.(q.x, q.y + .1, q.z, w.vx, w.vz, .7); } }
  if (s.ablass) { const a = s.ablass; a.t -= dt; if (a.t <= 0) s.ablass = null; else if (Math.random() < dt * 40) { const b = s.bilder[0]; F.puff({ x: a.c.x + rnd(.8, -.8), y: b.y + rnd(1.2, .5), z: a.c.z + rnd(.8, -.8), vx: a.c.vx * .4 + rnd(2, -2), vy: rnd(4, 2), vz: a.c.vz * .4 + rnd(2, -2), life: 1.2, s0: .13, s1: .13, color: '#ffcf4a', a: 1, g: 8, drag: .5, add: true, glow: 1.6 }); } }
  if (s.konfetti > 0) { s.konfetti -= dt; const q = s.S.punkt(s.konfetti > 2 ? 6 : p.s + 8, 0), y = s.hoehe(q.x, q.z); for (let i = 0; i < 7; i++) F.puff({ x: q.x + rnd(6, -6), y: y + rnd(7, 4), z: q.z + rnd(6, -6), vx: rnd(3, -3), vy: rnd(3), vz: rnd(3, -3), life: rnd(3, 1.6), s0: .11, s1: .13, color: ['#d8371f', '#f3c43a', '#2f7d5b', '#4fa3d8', '#f4f1e6'][Math.random() * 5 | 0], a: 1, g: 2.2, drag: 1.6 }); }
}
function toene(g, dt) {
  const s = g.s, R = s.R, p = R.p, T = s.T, v = Math.abs(p.v); T.skid?.setVolume?.(clamp((p.drift ? .5 : 0) + (p.brems > .5 && v > 12 ? .3 : 0) + (p.fest > 0 ? .5 : 0) + clamp(Math.abs(p.quer ?? 0) / 8 - .2, 0, .3), 0, .6)); T.skid?.setRate?.(.85 + v * .006); T.wind?.setVolume?.(clamp((v - 14) / 60, 0, .55) + (p.brennt ? .12 : 0)); T.wind?.setRate?.(.8 + v * .008); T.schramm?.setVolume?.(p.streif > 0 && v > 4 ? .5 : 0);
  let n = 1e9; for (const q of s.K.kurven) { let a = Math.abs(p.s - q.s); a = Math.min(a, s.S.len - a); n = Math.min(n, a); } n = Math.min(n, p.s, s.S.len - p.s); T.menge?.setVolume?.(clamp(1 - n / 110, .06, 1) * .6); if (n < 34 && !s.jubelT) { s.jubelT = 6; g.sound('cheer', { vol: .5, rate: rnd(1.1, .92) }); } s.jubelT = Math.max(0, (s.jubelT ?? 0) - dt); s.K.jubel.value = Math.max(0, s.K.jubel.value - dt * .25);
  if (s.motor) { const x = (v / 62 * 4.2) % 1; s.motor.setRpm?.(clamp(.32 + x * .55 + (p.drift ? .1 : 0), 0, 1)); s.motor.setLoad?.(p.gas); s.motor.setPos?.({ x: p.x, y: s.py, z: p.z }); }
  // vorbeirauschende Gegner
  for (const c of R.g) { const a = c.prog - p.prog; if (c.va != null && Math.sign(a) !== Math.sign(c.va) && Math.abs(a) < 4 && Math.abs(c.v - v) > 6) g.sound('whoosh', { pos: { x: c.x, y: s.py, z: c.z }, vol: .7 }); c.va = a; }
}

// --- Kamera ---
const C0 = new THREE.Vector3(), C1 = new THREE.Vector3();
function kamera(g, cam, dt) {
  const s = g.s, k = s.cam, p = s.R.p, S = s.S, y = s.py ?? 6; let fov = 60; if (dt > .2) dt = .2;
  if (s.phase === 'laden' || s.phase === 'wahl') { const a = s.phase === 'laden' ? 2.2 : 2.3 + s.t * .22 + Math.sin(s.t * .4) * .15, r = s.phase === 'laden' ? 9 : 5.9, h = p.h + a; k.p.set(p.x + Math.sin(h) * r, y + 1.55, p.z + Math.cos(h) * r); C1.set(p.x, y + .22, p.z); if (s.phase === 'laden') { C1.set(p.x - Math.sin(p.h) * 7, y + .8, p.z - Math.cos(p.h) * 7); k.p.y = y + 2.6; } cam.position.copy(k.p); cam.lookAt(C1); fov = 48; k.neu = true; }
  else if (s.phase === 'vor') { const n = Math.min(4, Math.floor(s.t / 1.55)), u = s.t / 1.55 - n, c = s.R.g[4 - n], b = s.bilder[4 - n], sg = c.d < 0 ? 1 : -1, a = c.h + Math.PI + sg * lerp(.75, .42, weich(clamp(u, 0, 1))), r = lerp(5.6, 4.7, u) * Math.max(1, b.dims.l / 4.1); cam.position.set(c.x + Math.sin(a) * r, b.y + .95 + u * .15, c.z + Math.cos(a) * r); cam.lookAt(c.x + Math.cos(c.h) * sg * -.9, b.y + .75, c.z - Math.sin(c.h) * sg * -.9); fov = 44; k.neu = true; }
  else {
    const v = Math.abs(p.v), I = g.input, rueck = s.phase === 'rennen' && !s.bot && I.down('yawL'); let ziel = p.h; if (p.drift) ziel = wrap(p.h - p.beta * .62); else if (v > 6 && p.v > 0) { const d = wrap(Math.atan2(-p.vx, -p.vz) - p.h); if (Math.abs(d) < .9) ziel = wrap(p.h + d * .5); }
    if (k.neu) { k.yaw = p.h; k.neu = false; k.y = y; } k.yaw = wrap(k.yaw + wrap(ziel - k.yaw) * (1 - Math.exp(-(p.drift ? 5.2 : 7.5) * dt))); k.y = lerp(k.y ?? y, y, 1 - Math.exp(-9 * dt)); const boost = p.kick > 0 || p.brennt ? 1 : 0; k.zug = lerp(k.zug ?? 0, boost, 1 - Math.exp(-(boost ? 6 : 2.6) * dt)); fov = 60 + 15 * Math.min(1, v / 60) ** 1.7 + k.zug * 9;
    const art = s.phase === 'ziel' ? 3 : k.art, [r, h, lo] = [[5.5, 2.05, 1.05], [7.8, 3.1, 1.1], [-.35, 1.28, 1.16], [0, 0, 0]][art], yaw = k.yaw + (rueck ? Math.PI : 0);
    if (art === 3) { const a = p.h + 2.5 + s.zielT * .3, rr = lerp(5.4, 7.4, clamp(s.zielT / 5, 0, 1)); cam.position.set(p.x + Math.sin(a) * rr, y + 1.5 + Math.min(1.4, s.zielT * .25), p.z + Math.cos(a) * rr); C1.set(p.x, y + .8, p.z); C1.x += Math.cos(a) * 2.3; C1.z -= Math.sin(a) * 2.3; /* Wagen links, rechts steht die Tafel */ cam.lookAt(C1); fov = 52; }
    else { const vx = v * .006, rr = r + (r > 0 ? k.zug * .55 + vx * 1.6 : 0); C0.set(p.x + Math.sin(yaw) * rr, k.y + h, p.z + Math.cos(yaw) * rr); C1.set(p.x - Math.sin(yaw) * 9, k.y + lo, p.z - Math.cos(yaw) * 9); const gr = g.world.height(C0.x, C0.z) + .5; if (C0.y < gr) C0.y = gr; cam.position.copy(C0); cam.lookAt(C1); const roll = clamp(p.w0 * v * .0012, -.045, .045) + (p.drift ? p.drift * .018 : 0); cam.rotateZ(k.roll = lerp(k.roll ?? 0, roll, 1 - Math.exp(-6 * dt))); }
    k.stoss = Math.max(0, k.stoss - dt * 2.4); const w = k.stoss * k.stoss * .22 + (v > 45 ? (v - 45) * .00042 : 0) + k.zug * .006, t = g.time * 47; cam.position.x += Math.sin(t) * w; cam.position.y += Math.sin(t * 1.31 + 1) * w; cam.position.z += Math.sin(t * .87 + 2) * w;
  }
  k.fov = Math.abs(k.fov - fov) > 25 ? fov : lerp(k.fov, fov, 1 - Math.exp(-7 * dt)); if (Math.abs(cam.fov - k.fov) > .02) { cam.fov = k.fov; cam.updateProjectionMatrix(); } if (!s.fovOff) { s.fovOff = true; g.off.push(() => { cam.fov = g.ctx.settings.fov ?? 60; cam.updateProjectionMatrix(); }); }
  windstriche(s, cam, dt);
}
/** Striche im Fahrtwind, hängen vor der Kamera */
function fahrtwind(g) { const n = 70, P = new Float32Array(n * 6), q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage)); const m = new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, fog: false }), o = new THREE.LineSegments(q, m); o.frustumCulled = false; o.renderOrder = 7; g.add(o); g.off.push(() => m.dispose()); return { o, m, P, n, L: Array.from({ length: n }, () => ({ a: rnd(6.283), r: rnd(6, 1.7), z: -rnd(60, 2) })) }; }
function windstriche(s, cam, dt) { const w = s.wind, p = s.R.p, v = Math.abs(p.v), st = s.phase === 'rennen' ? clamp((v - 40) / 40, 0, .3) + (p.brennt || p.kick > 0 ? .3 : 0) + p.sog * .3 : 0; w.k = lerp(w.k ?? 0, st, 1 - Math.exp(-6 * dt)); w.o.visible = w.k > .02; if (!w.o.visible) return; w.m.opacity = w.k * .75; w.m.color.set(p.sog > .4 ? '#bfe6ff' : '#ffffff'); w.L.forEach((l, i) => { l.z += v * 1.25 * dt; if (l.z > -1.5) { l.z = -rnd(70, 40); l.a = rnd(6.283); l.r = rnd(6, p.sog > .4 ? 1.4 : 2.1); } const x = Math.cos(l.a) * l.r, y = Math.sin(l.a) * l.r * .62, z = l.z, len = 1 + v * .045; w.P.set([x, y, z, x, y, z - len], i * 6); }); w.o.geometry.attributes.position.needsUpdate = true; w.o.position.copy(cam.position); w.o.quaternion.copy(cam.quaternion); }

// --- Wagen ---
/** Bild eines Wagens: aus dem Fuhrpark, sonst ein eigener einfacher Körper */
class Wagenbild {
  constructor(g, typ, farbe, c, seed) {
    this.g = g; this.c = c; this.y = 6; this.dims = { l: 4.2, w: 1.8, h: 1.45 }; this.spur = [{}, {}]; this.sp = 0; const v = this.v = g.ctx.vehicles?.types?.[typ] ? g.vehicle(typ, c.x, c.z, c.h, { driver: 'npc', color: farbe, seed }) : null;
    if (v?.object3d) { this.dims = { ...this.dims, ...v.dims }; v.kinematic = true; v.enterable = v.exitable = false; v.solid = false; v.canSleep = false; const kin = v.kin; if (typeof kin === 'function') { v.kin = () => {}; this.kin = kin.bind(v); } this.o = v.object3d; }
    else { this.v = null; this.o = notwagen(g, farbe, typ); g.add(this.o); }
  }
  /** Auspuffflammen als Körper am Wagen, damit sie auch bei wenig Bildern je Sekunde am Rohr bleiben. art: 0 aus, 1 Drift, 2 Schub, 3 Gegner */
  flamme(art, dt) {
    let f = this.fl; if (!art) { if (f) { f.visible = false; this.fk = 0; } return; }
    const { geo, mat } = flammen(this.g); if (!f) { f = this.fl = new THREE.Mesh(geo, mat[0]); f.renderOrder = 6; f.frustumCulled = false; this.g.add(f); }
    const c = this.c, w = rnd(1.12, .88); this.fk = Math.min(1, (this.fk ?? 0) + dt * 9); f.visible = true; f.material = mat[art - 1]; f.position.set(c.x, this.y + .32, c.z); f.rotation.set(this.sp, c.h, 0, 'YXZ'); f.translateZ(this.dims.l / 2 - .02); f.scale.set(1, w * (art === 2 ? 1.25 : 1), (art === 2 ? 1.5 : .95) * rnd(1.15, .75) * (.3 + .7 * this.fk));
  }
  weg() { const { g, v } = this; this.fl?.removeFromParent(); if (v) g.ctx.vehicles.remove(v); else { this.o.removeFromParent(); this.o.traverse((q) => q.geometry?.dispose()); } }
  setz(dt, hoehe) {
    const c = this.c, s = Math.sin(c.h), k = Math.cos(c.h), a = 1.35, yv = hoehe(c.x - s * a, c.z - k * a), yh = hoehe(c.x + s * a, c.z + k * a), hop = c.ich && c.hop > 0 ? Math.sin(Math.min(1, c.hop) * Math.PI) * .13 : 0, Y = (yv + yh) / 2; this.ys = this.ys == null || dt === 0 || Math.abs(this.ys - Y) > 1 ? Y : lerp(this.ys, Y, 1 - Math.exp(-22 * dt)); this.y = this.ys + hop; this.sp += (Math.atan2(yv - yh, 2 * a) - this.sp) * (dt ? 1 - Math.exp(-14 * dt) : 1); const pitch = this.sp + (c.nick ?? (c.brems ? -.012 : 0)), roll = -(c.wank ?? 0), v = this.v;
    if (v) { v.pos.set(c.x, this.y, c.z); v.heading = c.h; v.pitch = pitch; v.roll = -roll; const q = v.controls; q.steer = c.ich ? c.drift ? c.drift * .8 : c.st : clamp(-(c.beta ?? 0) * 2.5, -1, 1); q.throttle = c.gas ?? 0; q.brake = c.brems ?? 0; q.handbrake = 0; q.horn = false; v.braking = (c.brems ?? 0) > .3; if (this.kin) this.kin(dt); else { v.object3d.position.copy(v.pos); v.object3d.rotation.set(pitch, c.h, -roll, 'YXZ'); } v.vel?.set?.(c.vx, 0, c.vz); v.speed = c.v; for (const w of v.wheels ?? []) w.spin = ((w.spin ?? 0) + c.v / (w.r || .3) * dt) % 6.28319;
      const g = Math.abs(c.v) / 62 * 4.3; v.rpm = this.drehzahl ?? clamp(.3 + (g % 1) * .5 + (c.drift ? .14 : 0) + Math.floor(g) * .03, .12, 1); v.load = c.gas ?? 0; if (c.v > 1) this.drehzahl = null; }
    else { this.o.position.set(c.x, this.y, c.z); this.o.rotation.set(pitch, c.h, -roll, 'YXZ'); for (const r of this.o.userData.rad) { r.rotation.x -= c.v / .31 * dt; if (r.userData.vorn) r.parent.rotation.y = c.ich ? -c.st * .4 : 0; } this.o.userData.brems.emissiveIntensity = c.brems > .3 ? 3 : .3; }
  }
  /** Standpunkte der Hinterräder */
  reifen(c) { const s = Math.sin(c.h), k = Math.cos(c.h), l = this.dims.l * .31, w = this.dims.w * .42; return [-1, 1].map((q) => ({ x: c.x + s * l + k * w * q, y: this.y + .02, z: c.z + k * l - s * w * q })); }
  spurweg(F) { for (const q of this.spur) F.skid?.(q, 0, 0, 0, 0); }
}
/** Gemeinsame Form und Farben der Flammen: heller Kern, farbiger Mantel, nach hinten ins Nichts */
function flammen(g) {
  if (g.s.flammen) return g.s.flammen; const T = [], kegel = (r, l, c) => { const q = new THREE.LatheGeometry([[.4, 0], [.9, .12], [1, .26], [.72, .5], [.36, .78], [0, 1]].map(([a, b]) => new THREE.Vector2(a * r, b * l)), 9).rotateX(Math.PI / 2), P = q.attributes.position, C = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const k = Math.max(0, 1 - P.getZ(i) / l) ** 1.3; C[i * 3] = c[0] * k; C[i * 3 + 1] = c[1] * k; C[i * 3 + 2] = c[2] * k; } q.setAttribute('color', new THREE.BufferAttribute(C, 3)); return q; };
  for (const x of [-.5, .5]) T.push(kegel(.13, 1, [.8, .8, .8]).translate(x, 0, 0), kegel(.065, .6, [1.4, 1.9, 2.2]).translate(x, 0, 0));
  const geo = mergeGeometries(T), mat = [[2.6, .95, .22], [.5, 1.5, 3], [2.4, 1.6, .4]].map((c) => { const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); m.color.setRGB(...c); return m; });
  g.off.push(() => { geo.dispose(); for (const m of mat) m.dispose(); }); return g.s.flammen = { geo, mat };
}
function notwagen(g, farbe, typ) {
  const o = new THREE.Group(), sport = typ === 'sportwagen', h = sport ? .95 : 1.2, lack = new THREE.MeshStandardMaterial({ color: farbe, roughness: .3, metalness: .15 }), dunkel = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 }), rot = new THREE.MeshStandardMaterial({ color: '#8c1410', emissive: '#ff2a10', emissiveIntensity: .3 }), glas = new THREE.MeshStandardMaterial({ color: '#1d2a31', roughness: .12 }); g.off.push(() => { lack.dispose(); dunkel.dispose(); rot.dispose(); glas.dispose(); });
  const M = (q, m) => { const x = new THREE.Mesh(q, m); x.castShadow = true; o.add(x); return x; }, s = new THREE.Shape(); s.moveTo(-2.05, .28); s.lineTo(2.0, .28); s.lineTo(2.08, .55); s.lineTo(1.95, h * .68); s.lineTo(.85, h * .74); s.lineTo(-1.95, h * .78); s.lineTo(-2.08, .5); s.closePath(); M(new THREE.ExtrudeGeometry(s, { depth: 1.56, bevelEnabled: true, bevelSize: .06, bevelThickness: .1, bevelSegments: 2 }).translate(0, 0, -.78).rotateY(Math.PI / 2), lack);
  const d = new THREE.Shape(); d.moveTo(-1.75, h * .74); d.lineTo(.95, h * .74); d.lineTo(.3, h + .2); d.lineTo(-1.25, h + .22); d.closePath(); M(new THREE.ExtrudeGeometry(d, { depth: 1.3, bevelEnabled: true, bevelSize: .03, bevelThickness: .08, bevelSegments: 1 }).translate(0, 0, -.65).rotateY(Math.PI / 2), glas); M(fase(1.3, .06, 1.35, .02).translate(0, h + .25, .47), lack);
  M(mergeGeometries([kasten(1.7, .12, .1, '#26282b', 0, .36, -2.08), kasten(1.7, .12, .1, '#26282b', 0, .36, 2.08), kasten(.34, .14, .06, '#fff6da', -.6, .62, -2.07), kasten(.34, .14, .06, '#fff6da', .6, .62, -2.07), ...(typ === 'taxi' ? [kasten(.5, .16, .2, '#f3c62c', 0, h + .36, .4)] : typ === 'kombi' ? [kasten(.8, .24, .12, '#2d6aa8', 0, h + .4, .4)] : [])]), dunkel); const b = [-.62, .62].map((x) => { const q = M(new THREE.BoxGeometry(.3, .13, .05), rot); q.position.set(x, .64, 2.09); return q; }); void b; o.userData = { rad: [], brems: rot };
  for (const [x, z] of [[-.76, -1.3], [.76, -1.3], [-.76, 1.25], [.76, 1.25]]) { const n = new THREE.Group(); n.position.set(x, .31, z); o.add(n); const r = new THREE.Mesh(mergeGeometries([farbig(new THREE.CylinderGeometry(.31, .31, .2, 18).rotateZ(Math.PI / 2), '#1b1c1e'), farbig(new THREE.CylinderGeometry(.18, .18, .215, 5).rotateZ(Math.PI / 2), '#c9ced2')]), dunkel); r.castShadow = true; r.userData.vorn = z < 0; n.add(r); o.userData.rad.push(r); } return o;
}
/** Geist der eigenen Bestzeit */
class Geist {
  constructor(g, m) {
    this.d = entpacken(m.dat); const w = WAGEN[m.wagenGeist ?? 0], mo = g.ctx.vehicles?.model?.(w.typ, { color: '#8fd3ff' }); this.o = mo ?? notwagen(g, '#8fd3ff', w.typ); this.m = new THREE.MeshBasicMaterial({ color: '#8fdcff', transparent: true, opacity: .26, depthWrite: false, blending: THREE.AdditiveBlending }); const weg = new Set(); this.o.traverse((q) => { if (q.isMesh) { q.material = this.m; q.castShadow = q.receiveShadow = false; if (mo) { q.geometry.userData ??= {}; weg.add(q); } } }); this.o.visible = false; g.add(this.o); this.x = this.z = 0;
    g.off.push(() => { this.m.dispose(); if (mo) this.o.removeFromParent(); }); // Geometrie gehört teils dem Fuhrpark: vor dem Aufräumen herausnehmen
  }
  setz(t, hoehe, an, p) { const D = this.d, u = t / .1, i = Math.floor(u), f = u - i; if (!an || t <= 0 || (i + 1) * 3 + 2 >= D.length) { this.o.visible = false; return; } const a = i * 3, b = a + 3, x = this.x = lerp(D[a], D[b], f) / 10, z = this.z = lerp(D[a + 1], D[b + 1], f) / 10, h = D[a + 2] / 100 + wrap((D[b + 2] - D[a + 2]) / 100) * f, nah = Math.hypot(x - p.x, z - p.z); this.o.visible = nah > 1.5; this.m.opacity = .3 * clamp((nah - 1.5) / 6, 0, 1); this.o.position.set(x, hoehe(x, z), z); this.o.rotation.y = h; }
}
function packen(L) { const o = []; for (let i = 0; i < L.length; i++) o.push(i < 3 ? L[i] : L[i] - L[i - 3]); return o; }
function entpacken(L) { const o = new Float32Array(L.length); for (let i = 0; i < L.length; i++) o[i] = i < 3 ? L[i] : L[i] + o[i - 3]; return o; }

/** Namensschilder über den Gegnern */
function namen(g, R) { return R.g.map((c) => { const k = document.createElement('canvas'); k.width = 384; k.height = 80; const x = k.getContext('2d'); x.font = '800 44px "Avenir Next Condensed","Arial Narrow",Arial'; const w = Math.min(330, x.measureText(c.name).width) + 44, a = (384 - w) / 2; x.fillStyle = 'rgba(12,38,37,.86)'; x.beginPath(); x.roundRect(a, 6, w, 58, 8); x.fill(); x.fillStyle = c.karte; x.fillRect(a, 6, 10, 58); x.beginPath(); x.moveTo(180, 63); x.lineTo(204, 63); x.lineTo(192, 78); x.fillStyle = 'rgba(12,38,37,.86)'; x.fill(); x.fillStyle = '#f7efdc'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(c.name, 197, 37, 320); const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false })); s.center.set(.5, 0); s.renderOrder = 8; s.visible = false; g.add(s); return s; }); }
function schildernamen(g) { const s = g.s, p = s.R.p, C = g.ctx.camera.position; s.R.g.forEach((c, i) => { const n = s.namen[i], d = Math.hypot(c.x - C.x, c.z - C.z), a = c.prog - p.prog; n.visible = s.phase === 'rennen' && d < 95 && a > -2; if (!n.visible) return; n.position.set(c.x, s.bilder[i].y + s.bilder[i].dims.h + .32, c.z); const k = clamp(d * .06, .85, 2.8); n.scale.set(k * 2.4, k * .5, 1); n.material.opacity = clamp((95 - d) / 25, 0, 1) * clamp((d - 4) / 5, .35, 1); }); }
/** Jonas Startnummer 96 für beide Türen des Trabants (Kind des Wagens); userData.weg() räumt sie ab. Kapitel 5 klebt sie nach dem Rennen auch an die stehende Gerda. */
export function startnummer() { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#f7f1de'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#17191d'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '800 82px "Avenir Next Condensed","Arial Narrow",Arial'; x.fillText('96', 64, 69); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const q = new THREE.CircleGeometry(.19, 28), m = new THREE.MeshStandardMaterial({ map: t, roughness: .85 }), o = new THREE.Group(); for (const e of [1, -1]) { const p = new THREE.Mesh(q, m); p.position.set(.772 * e, .54, -.12); p.rotation.y = e * Math.PI / 2; o.add(p); } o.userData.weg = () => { o.removeFromParent(); q.dispose(); m.dispose(); t.dispose(); }; return o; }
function flagge() { const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d'); for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { x.fillStyle = (i + j) % 2 ? '#15161a' : '#f7f4ea'; x.fillRect(i * 16, j * 16, 16, 16); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const o = new THREE.Group(), s = new THREE.Mesh(new THREE.CylinderGeometry(.013, .013, 1, 6).translate(0, .35, 0), new THREE.MeshStandardMaterial({ color: '#8a6a3c' })), f = new THREE.Mesh(new THREE.PlaneGeometry(.62, .46).translate(.32, .6, 0), new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: .9 })); o.add(s, f); return o; }

// --- Welt vorbereiten: Verkehr weg, geparkte Autos weg, Bäume und Laternen aus der Bahn ---
function strassenhoehe(ctx) { const W = ctx.world; return (x, z) => { const g = W.height(x, z), r = ctx.roads; if (typeof r?.height !== 'function') return g + .02; const h = r.height(x, z, g); return Number.isFinite(h) ? g + clamp(h, 0, 1.2) : g; }; }
function hindernisse(ctx) { return (x, z, r) => { const L = []; for (const c of ctx.world.near(x, z, r)) { if (c.ghost || c.walkable || BEWEGLICH.has(c.kind) || c.y1 < ctx.world.height(x, z) + .4) continue; if (c.type === 'circle') L.push({ x: c.x, z: c.z, r: c.r }); else if (c.bb && c.bb[2] - c.bb[0] < 3 && c.bb[3] - c.bb[1] < 3) L.push({ x: (c.bb[0] + c.bb[2]) / 2, z: (c.bb[1] + c.bb[3]) / 2, r: Math.max(c.bb[2] - c.bb[0], c.bb[3] - c.bb[1]) / 2 }); } return L; }; }
function ruhe(g, an) {
  const { traffic, peds, vehicles, ui } = g.ctx, s = g.s; if (an) { s.dichte = { t: traffic?.density, p: peds?.density, park: vehicles?.parking?.on }; traffic?.setDensity?.(0); peds?.setDensity?.(0); if (vehicles?.parking) vehicles.parking.on = false; s.weg = []; for (const q of ['.els-karte', '.els-tacho', '.els-ort', '.els-marken', '.els-ziel', '.els-prompts']) for (const e of g.ctx.uiRoot.querySelectorAll(q)) { s.weg.push([e, e.style.visibility]); e.style.visibility = 'hidden'; } }
  else { traffic?.setDensity?.(s.dichte?.t ?? 1); peds?.setDensity?.(s.dichte?.p ?? 1); if (vehicles?.parking) vehicles.parking.on = s.dichte?.park ?? true; for (const [e, v] of s.weg ?? []) e.style.visibility = v; s.weg = []; } void ui;
}
function raeumen(g, S) {
  const { ctx } = g, s = g.s, V = ctx.vegetation, off = s.verdeckt = [];
  const auf = s.auf = (x, z, u = 1.7) => { const q = S.lage(x, z); return q.dist < 14 && q.d > -S.l[q.i] - u && q.d < S.r[q.i] + u; };
  // Bäume, Hecken und Wiesenblumen aus der Bahn, Kreise dicht genug, dass auch der Rand frei bleibt
  if (typeof V?.clear === 'function') for (let i = 0; i < S.n; i += 4) { const b = V.clear(S.x[i], S.z[i], Math.max(S.l[i], S.r[i]) + 1.7); if (typeof b === 'function') off.push(b); }
  off.push(() => schilderZurueck(g)); schilderweg(g);
  for (const v of [...(ctx.vehicles?.list ?? [])]) { if (!v.pos || v === ctx.player?.vehicle || !auf(v.pos.x, v.pos.z)) continue; if (v.parked && v.slot) { const P = ctx.vehicles.parking, k = v.slot.key; v.slot.v = null; ctx.vehicles.remove(v); P?.slots?.delete(k); } else if (v.object3d?.visible) { v.object3d.visible = false; off.push(() => { v.object3d.visible = true; }); } }
}
/** Stadtmöbel vom Kurs nehmen, erst nach dem Publikum. Laternen kennen keine Sperrflächen, weichen aber Körpern: ein unsichtbarer Klotz je Laterne. */
function moebel(g, S) {
  const s = g.s, W = g.world, U = g.ctx.furniture, off = s.verdeckt; if (typeof U?.clear !== 'function') return;
  const klotz = []; for (const p of W.pois?.('lamp') ?? []) { if (!s.auf(p.x, p.z, .8)) continue; const y = W.height(p.x, p.z); klotz.push(W.addCollider({ type: 'circle', x: p.x + .3, z: p.z, r: 2.3, y0: y - 1, y1: y + 6, kind: 'rennen' })); } s.laternen = klotz.length;
  // jeder clear-Aufruf plant die nahen Zellen neu: Sperrkreise gesammelt eintragen und nur alle 48 m neu planen lassen
  const M = Array.isArray(U.p?.masken) ? U.p.masken : null, K = []; if (M) { for (let i = 0; i < S.n; i += 4) K.push({ x: S.x[i], z: S.z[i], r: Math.max(S.l[i], S.r[i]) + 3 }); M.push(...K); }
  const zu = []; for (let i = 0; i < S.n; i += M ? 24 : 8) { const b = U.clear(S.x[i], S.z[i], M ? .1 : 10.5); if (typeof b === 'function') zu.push(b); }
  off.push(() => { for (const k of klotz) W.removeCollider(k); for (const k of K) { const i = M.indexOf(k); if (i >= 0) M.splice(i, 1); } for (const f of zu) f(); });
}
/** Verkehrsschilder und Ampelmasten in der Bahn: stecken als Ecken in den Straßenkacheln, die erst beim Fahren nachladen. Sie werden versenkt und am Ende zurückgeholt.
 *  Ampelmasten sind Körper der Welt, Schilder nicht: deren Pfosten werden an den Ecken selbst erkannt (über dem Boden, in der Bahn, unter 4,2 m). */
function schilderweg(g) {
  const s = g.s, R = g.ctx.roads, S = s.S; if (!R?.kacheln || !s.auf) return; s.kachel ??= new Map(); const neu = [...R.kacheln].filter(([T, k]) => s.kachel.get(T)?.k !== k); if (!neu.length) return;
  if (!s.grob) { s.grob = new Set(); for (let i = 0; i < S.n; i++) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) s.grob.add((Math.floor(S.x[i] / 12) + a) * 1e4 + Math.floor(S.z[i] / 12) + b); }
  // Bodenhöhe, wenn der Punkt in der Bahn liegt, sonst null. Je Viertelmeter nur einmal gerechnet
  const merk = new Map(), nah = (x, z) => s.grob.has(Math.floor(x / 12) * 1e4 + Math.floor(z / 12)), boden = (x, z) => { if (!nah(x, z)) return null; const k = Math.round(x * 4) * 1e6 + Math.round(z * 4); let v = merk.get(k); if (v === undefined) merk.set(k, v = s.auf(x, z, .9) ? g.world.height(x, z) : null); return v; };
  for (const [T, k] of neu) {
    const W = [], bau = (k.teile ?? []).filter((m) => m.name === 'strassenbau'), tafeln = (k.teile ?? []).filter((m) => m.name === 'schilder'); s.kachel.set(T, { k, W });
    // weg(x, y, z) liefert die neue Höhe oder null; n = Ecken je Einheit, die nur zusammen verschwinden dürfen
    const senke = (m, weg, n = 1, L = W) => { const a = m?.geometry?.attributes?.position, o = m?.position; if (!a) return; const A = a.array, alt = []; for (let i = 0; i < A.length; i += 3 * n) { let y = null; for (let q = i; q < i + 3 * n && y == null; q += 3) y = weg(A[q] + o.x, A[q + 1] + o.y, A[q + 2] + o.z); if (y != null) for (let q = i + 1; q < i + 3 * n; q += 3) { alt.push(q, A[q]); A[q] = y - o.y; } } if (alt.length) { a.needsUpdate = true; L.push([m, alt]); } };
    // Große Ampeln mit Ausleger stehen meist genau an der Bande: die bleiben samt Arm stehen. Kleine Masten und alles mitten in der Bahn verschwindet
    const mast = [], fest = []; for (const c of k.koerper ?? []) if (c.type === 'circle') { const q = S.lage(c.x, c.z), innen = s.auf(c.x, c.z, .7); (innen && (c.r < .1 || Math.abs(q.d) < 4.8) ? mast : fest).push({ x: c.x, z: c.z, r: c.r, b: g.world.height(c.x, c.z) }); }
    const amFesten = (x, z) => { for (const p of fest) if ((x - p.x) ** 2 + (z - p.z) ** 2 < .6) return true; return false; };
    const amMast = (x, y, z) => { for (const p of mast) { const d = (x - p.x) ** 2 + (z - p.z) ** 2, h = y - p.b; if (d < 1.2 && h > .28 || p.r > .1 && d < 121 && h > 4.2 && h < 6.8 && boden(x, z) != null) return p.b - 1; } return null; };
    if (mast.length) { for (const m of [...bau, ...tafeln]) senke(m, amMast); senke(R.lampen, amMast, 1, s.lampenweg ??= []); } // die Lampen gehören keiner Kachel
    const P = []; for (const m of bau) { const A = m.geometry?.attributes?.position?.array, o = m.position; if (A) for (let i = 0; i < A.length; i += 3) { const x = A[i] + o.x, z = A[i + 2] + o.z, b = boden(x, z); if (b == null || amFesten(x, z)) continue; const h = A[i + 1] + o.y - b; if (h > .28 && h < 4.2 && !P.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < .1)) P.push({ x, z, b }); } }
    const amPfosten = (x, y, z) => { if (P.length && nah(x, z) && !amFesten(x, z)) for (const p of P) { const d = (x - p.x) ** 2 + (z - p.z) ** 2, h = y - p.b; if (d < .2 && h > .28 && h < 4.5 || d < 3 && h > 2.5 && h < 4.5) return p.b - 1; } return null; };
    for (const m of bau) senke(m, amPfosten); if (P.length) senke(R.lampen, amPfosten, 1, s.lampenweg ??= []); for (const m of tafeln) senke(m, (x, y, z) => { const b = boden(x, z); return b != null && y > b + .28 && y < b + 4.5 && !amFesten(x, z) ? b - 1 : amPfosten(x, y, z); }, 4);
    s.schilder = (s.schilder ?? 0) + mast.length + P.length;
  }
}
function schilderZurueck(g) { const s = g.s; for (const W of [...[...s.kachel?.values() ?? []].map((q) => q.W), s.lampenweg ?? []]) for (const [m, alt] of W) { const a = m.geometry?.attributes?.position; if (!a?.array) continue; for (let i = 0; i < alt.length; i += 2) a.array[alt[i]] = alt[i + 1]; a.needsUpdate = true; } s.kachel = s.lampenweg = null; }
void PLATZ;
