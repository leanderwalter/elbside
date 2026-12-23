// Minispiel "Glocken": Glockenspiel im Turm der Schlosskirche. Drei Lieder am Stück, vier, fünf, sechs Seile.
// Worum geht es: Noten rutschen als Perlen an den Glockenseilen herunter; wer im richtigen Moment zieht, spielt die Melodie wirklich selbst. Die Uhr ist der AudioContext.
// Entscheidung: Wann wecke ich Auguste? Leertaste auf dem Taktstrich, dann zählt alles +2, aber sie will ab jetzt JEDEN Takt gezogen werden. Wer sie loslässt, verliert Laune und Serie.
// Spannung: Die Laune auf dem Platz steigt mit jedem Treffer: ×1 bis ×4, mehr Instrumente, mehr Tänzer; jedes Lied schneller und mit einem Seil mehr.
// Fehler: eine Silbe fehlt im Liedtext, die Perle kullert vom Tisch, der Küster hat eine Meinung. Witz: Auguste (bitte nicht wecken) und Frieda, die Taube.
// Gold: ab dem zweiten Takt Auguste durchziehen und kaum danebengreifen.
import * as THREE from 'three';
import { lieder } from '../lib/glocken-lieder.js';
import { Partie, neuerStand } from '../lib/glocken-regeln.js';
import { Klang } from '../lib/glocken-klang.js';
import { Stube, FARBEN, TASTEN, PAD, AUGE, BLICK } from '../lib/glocken-stube.js';
import { Platz } from '../lib/glocken-platz.js';

const ORT = { x: -398, z: -21, h: -1.75, hoch: 4.6 }, CODES = { KeyA: 0, KeyS: 1, KeyD: 2, KeyF: 3, KeyJ: 4, KeyK: 5, Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4, Digit6: 5 }, KNOPF = { 14: 0, 12: 1, 13: 1, 15: 2, 2: 3, 3: 4, 1: 5 }, ZIEHER = [0, 4, 5, 6, 7];
const STUNDEN = [18.4, 19.5, 20.5], URTEIL = ['Glockenrein!', 'Sauber', 'Na ja'], zahl = (n) => Math.round(n).toLocaleString('de-DE');
const KUESTER = {
  start: ['Nicht am Seil schaukeln. Hat schon mal einer.', 'Ich steh hier nur wegen der Versicherung.'],
  fehl: ['Das war jetzt modern.', 'Der Ton ist noch in der Post.', 'Unten hat’s keiner gemerkt. Doch. Alle.', 'Knapp daneben ist auch laut.', 'Das Seil war’s. Bestimmt.'],
  gut: ['Na bitte. Die Oma wackelt schon.', 'Das klingt ja wie auf der Platte.', 'Jetzt steht mir ein Haar hoch. Das letzte.', 'So schön hat das keiner bestellt.'],
  auguste: ['Auguste! Wer hat Auguste geweckt?!', 'Festhalten, die Dicke kommt!'], beleidigt: ['Jetzt ist sie beleidigt.', 'Auguste vergisst nichts.'], taube: ['Taube weg. Miete schuldet sie trotzdem.'], leer: ['Hallo? Läuten wir noch?'],
};
const CSS = `
.gl { font: 600 var(--ui, 16px)/1.2 var(--schrift-text, sans-serif); color: #f3ead6; user-select: none; -webkit-user-select: none; }
.gl-pop { position: absolute; left: 0; top: 0; font: 800 1.5em/1 var(--schrift-plakat, sans-serif); text-transform: uppercase; letter-spacing: .02em; white-space: nowrap; text-shadow: 0 .08em 0 #14110f, 0 0 .35em #14110f, 0 0 .1em #14110f; opacity: 0; will-change: transform, opacity; }
.gl-pop small { display: block; font-size: .62em; text-align: center; opacity: .95; margin-top: .1em; }
.gl-text { position: absolute; left: 50%; bottom: .55em; transform: translateX(-50%); padding: .22em 1em .28em; font: 600 1.45em/1.15 var(--schrift-buch, serif); background: rgb(12 22 22 / .74); border-radius: .3em; white-space: nowrap; text-align: center; transition: opacity .2s; }
.gl-text i { font-style: normal; color: #a49a86; transition: color .12s; } .gl-text i.da { color: #ffe3a0; } .gl-text i.weg { color: #c2543f; } .gl-text i.jetzt { color: #fff; }
.els-karte { visibility: hidden; } .gl.pause .gl-links, .gl.pause .gl-spruch, .gl.pause .gl-pop, .gl.pause .gl-aug { visibility: hidden; }
.gl-links { position: absolute; bottom: 1.4em; width: 7.6em; text-align: center; padding: .55em .5em .6em; background: rgb(12 22 22 / .7); border-radius: .5em; }
.gl-mal { font: 800 3.3em/.9 var(--schrift-plakat, sans-serif); color: #ffd27a; text-shadow: 0 .05em 0 #14110f; } .gl-mal b { font-size: .5em; color: #ffb02e; margin-left: .12em; vertical-align: .28em; }
.gl-laune { height: .5em; margin: .45em .35em .3em; border-radius: .3em; background: #0008; overflow: hidden; position: relative; } .gl-laune u { position: absolute; inset: 0; transform-origin: 0 0; background: linear-gradient(90deg, #c8433a, #ffb02e 55%, #8fd14a); } .gl-laune s { position: absolute; top: 0; bottom: 0; width: .12em; background: #0c1616; }
.gl-links span { font-size: .74em; letter-spacing: .08em; text-transform: uppercase; opacity: .85; font-family: var(--schrift-plakat, sans-serif); font-weight: 700; } .gl-serie { font: 800 2.3em/1 var(--schrift-plakat, sans-serif); }
.gl-stoss { animation: gl-stoss .3s; } @keyframes gl-stoss { 0% { transform: scale(1); } 30% { transform: scale(1.35); } 100% { transform: scale(1); } }
.gl-titel { position: absolute; left: 50%; top: 27%; transform: translate(-50%, -50%); text-align: center; opacity: 0; transition: opacity .35s; text-shadow: 0 .06em 0 #14110f, 0 0 .6em #14110fcc; } .gl-titel.an { opacity: 1; }
.gl-titel h3 { margin: .1em 0; font: 800 3.1em/1 var(--schrift-plakat, sans-serif); text-transform: uppercase; } .gl-titel p { margin: .25em 0; font: 600 1.15em/1.3 var(--schrift-buch, serif); } .gl-titel em { font-style: normal; color: #ffd27a; font: 800 1.05em/1 var(--schrift-plakat, sans-serif); letter-spacing: .12em; text-transform: uppercase; }
.gl-spruch { position: absolute; left: 0; top: 0; max-width: 15em; padding: .5em .8em .55em; background: #f8f0de; color: #14110f; font: 600 1.05em/1.25 var(--schrift-text, sans-serif); text-align: center; border-radius: .5em; opacity: 0; box-shadow: 0 .16em 0 #14110f99; } .gl-spruch::after { content: ''; position: absolute; left: calc(50% + var(--z, 0px)); top: 99%; margin-left: -.45em; border: .45em solid transparent; border-top: .6em solid #f8f0de; border-bottom: 0; }
.gl-zahl { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); font: 800 7em/1 var(--schrift-plakat, sans-serif); text-shadow: 0 .05em 0 #14110f, 0 0 .3em #14110f; opacity: 0; }
.gl-aug { position: absolute; transform: translate(-100%, -50%); padding: .42em .8em; border-radius: .3em; background: #ffc02e; color: #14110f; font: 800 1.05em/1.1 var(--schrift-plakat, sans-serif); text-transform: uppercase; opacity: 0; transition: opacity .15s; white-space: nowrap; box-shadow: 0 .14em 0 #8a5d10; } .gl-aug.an { opacity: 1; } .gl-aug.leise { background: rgb(12 22 22 / .7); color: #ffd27a; box-shadow: none; }
.gl-tipp { position: absolute; left: 0; right: 0; bottom: 0; top: 12%; pointer-events: auto; touch-action: none; cursor: default; }`;

export default {
  id: 'glocken', cat: 'geschick', name: { de: 'Das Glockenspiel' },
  desc: { de: 'Lieder für den ganzen Schlossplatz, gespielt an echten Seilen. Und in der Ecke hängt Auguste. Bitte nicht wecken. Oder doch.' },
  how: [{ keys: 'A S D F, später J K', de: 'Seil ziehen, wenn die Perle im Ring ist. Lange Noten halten' }, { keys: 'Leertaste', de: 'Auf dem Taktstrich: Auguste wecken. Dann zählt alles mehr, aber sie will jeden Takt gezogen werden' }, globalThis.matchMedia?.('(pointer: coarse)').matches ? { keys: 'Finger', de: 'Seil antippen und halten. Auguste: Glocke oder Bildrand antippen' } : { keys: 'Gamepad', de: '← ↑ → X Y B, Auguste mit A oder einer Schultertaste' }],
  place: { x: -384, z: -28.5, heading: 2.21 }, radius: 3,
  score: { label: { de: 'Punkte' }, better: 'high', medals: [90000, 150000, 195000], fmt: (v) => zahl(v) + ' Punkte' },
  hour: STUNDEN[0], weather: 'clear', countdown: false,

  async load(g) {
    const s = g.s = { lieder: lieder(), stand: neuerStand(), li: 0, phase: 'laden', partie: null, gehalten: new Map(), stimm: [], padAlt: [], warteT: 0, bild: 0, tip: { auguste: 0 }, rolle: [] }, { ctx } = g; s.letztes = g.opt.story ? 0 : 2; // in der Geschichte reicht ein Lied, mit dem großen Schluss
    ctx.player.setVisible?.(false); ctx.audio.music('aus');
    const boden = g.y(ORT.x, ORT.z), si = Math.sin(ORT.h), co = Math.cos(ORT.h); s.stelle = (x, z) => [ORT.x + x * co + z * si, ORT.z - x * si + z * co]; s.fuss = boden; s.auge = new THREE.Vector3(ORT.x, boden + 6, ORT.z);
    s.klang = await Klang.hole(g); g.off.push(() => s.klang.ende()); await s.klang.lade();
    s.stube = new Stube(g); s.stube.root.position.set(ORT.x, boden + ORT.hoch, ORT.z); s.stube.root.rotation.y = ORT.h; g.add(s.stube.root); s.stube.seile(s.lieder[0].spuren); s.stube.root.updateMatrixWorld(true);
    s.platz = new Platz(g, s.stelle, ORT.hoch); { const [x, z] = s.stelle(0, -12); for (const f of [ctx.peds?.sperre?.({ x, z, r: 27 }), ctx.traffic?.sperre?.({ x, z, r: 32, sofort: true })]) if (typeof f === 'function') g.off.push(f); } // Platz frei für die Tanzenden
    try { s.kuester = g.person({ outfit: 'opa', seed: 1517, color: '#3d4a52' }); const [kx, kz] = s.stelle(-3.5, -.45); s.kuester.object3d.position.set(kx, boden + ORT.hoch, kz); s.kuester.object3d.rotation.y = ORT.h - .9; s.kuester.play?.('idle'); } catch (e) { console.warn('[glocken] Küster', e); }
    // Kamera: in der Stube, zwischen den Liedern unten auf dem Platz
    s.kam = { art: 'stube', pos: new THREE.Vector3(), look: new THREE.Vector3(), t: 0 }; g.camera((c, dt) => this.kamera(g, c, dt)); g.off.push(() => { ctx.camera.fov = s.fovAlt ?? 60; ctx.camera.updateProjectionMatrix(); }); s.fovAlt = ctx.camera.fov;
    this.ui(g); this.eingabe(g); s.vorschau = new Partie(s.lieder[0], neuerStand());
    // Für Prüfungen in der Konsole: E.minigames.active.s
    s.zieh = (spur, t) => this.zieh(g, spur, t ?? s.klang.lied()); s.lass = (spur, t) => this.lass(g, spur, t ?? s.klang.lied()); s.zug = (t) => this.zug(g, t ?? s.klang.lied()); s.starteLied = (i) => this.lied(g, i); s.stelleUhr = (T) => { const P = s.partie; for (const n of [...P.noten]) if (n.t < T && n.urteil === null) { P.weiter(n.t); P.zieh(n.spur, n.t); } P.weiter(T); P.ereignisse = []; s.klang.hand = T; };
  },
  start(g) { g.hud('points', { de: 'Punkte' }, '0'); this.lied(g, 0); this.sagt(g, 'start', 1); },

  // --- Ablauf ---
  lied(g, i) {
    const s = g.s, L = s.L = s.lieder[i]; s.li = i; s.phase = 'lied'; s.partie = new Partie(L, s.stand); s.zeile = -1; s.tAlt = -9; s.tremolo = -1; s.taktAlt = -99; s.klick = -5; s.el.d.classList.remove('pause'); s.platz.schau = false; s.letzt = performance.now(); s.gehalten.clear(); s.kam.art = 'stube'; s.kam.t = 0; s.stube.root.visible = true; s.stube.augusteAus();
    if (s.stube.n !== L.spuren) s.stube.seile(L.spuren, this.tasten(g)); s.geraet = null; if (g.ctx.sky && i) g.ctx.sky.setHour(STUNDEN[i]);
    const vor = L.s * 4 + (i ? 1.1 : 2.6); s.klang.starte(L, vor); g.hud('lied', { de: 'Lied' }, `${i + 1} von ${s.letztes + 1}`);
    s.el.titel.innerHTML = `<em>${i ? 'Eine Glocke mehr: Taste ' + this.tasten(g)[L.spuren - 1] : s.letztes ? 'Lied 1 von 3' : 'Für den ganzen Schlossplatz'}</em><h3>${L.name}</h3><p>${L.von}</p>`; s.el.titel.classList.add('an'); s.titelBis = -L.s * 4 + (i ? .3 : .1); this.anzeige(g, true);
  },
  /** zwischen den Liedern: hinunter auf den Platz */
  umgriff(g) {
    const s = g.s, r = s.partie.schluss(), letztes = s.li === s.letztes; s.phase = letztes ? 'ende' : 'umgriff'; s.warteT = letztes ? 4.4 : 3; s.klang.endeLied(); for (const v of s.stimm) v?.daempfe?.(.5); s.stimm.length = 0; s.stube.stim = 0; s.kam.art = 'platz'; s.kam.t = 0; s.stube.root.visible = false; if (s.kuester) s.kuester.object3d.visible = false; s.el.text.style.opacity = 0; s.el.aug.className = 'gl-aug'; s.el.d.classList.add('pause'); s.platz.schau = true;
    const st = s.stand.stimmung; s.platz.juble(letztes ? 6 : 2.6); g.sound(st > .4 ? 'applause' : 'crowd', { vol: .7 }); if (st > .55) g.sound('cheer', { vol: .7 }); s.platz.konfetti(0, 5, -13, letztes ? 150 : 50, 5);
    const lob = st > .8 ? 'Der Platz tobt' : st > .5 ? 'Applaus, sogar vom Ordnungsamt' : st > .2 ? 'Höflicher Beifall' : 'Einer klatscht. Es war eine Mücke.'; s.el.titel.innerHTML = `<em>${s.L.name}</em><h3>${lob}</h3><p>${r.praemie ? `${r.zuege} Züge Auguste bis zum Schluss: +${zahl(r.praemie)}` : s.stand.zuege ? 'Auguste schläft wieder.' : 'Auguste hat durchgeschlafen. Leertaste auf dem Taktstrich weckt sie.'}</p>`; s.el.titel.classList.add('an'); this.anzeige(g, true);
    if (letztes) for (let i = 0; i < 26; i++) s.klang.glocke([64, 68, 71, 76, 80, 83][i * 5 % 6], { liedT: s.klang.lied() + .35 + i * .13, vol: .55 - i * .012, pan: (i % 5 - 2) * .2 });
  },
  schluss(g) { const s = g.s.stand, n = s.urteil[0] + s.urteil[1] + s.urteil[2]; g.finish(s.punkte, { text: { de: `${Math.round(n / (n + s.fehl || 1) * 100)} % der Töne getroffen, ${s.urteil[0]} davon glockenrein. Längste Serie: ${s.max}. ${s.zuege ? `Auguste kam ${s.zuege}-mal.` : 'Auguste schläft. Schade eigentlich.'}` } }); },

  update(g, dt) {
    const s = g.s, jetzt = performance.now(), { klang, stube, platz } = s; this.geraet(g); if (klang.hand != null) klang.hand += dt;
    if (s.phase === 'umgriff' || s.phase === 'ende') { s.warteT -= dt; platz.frame(dt, Math.max(.35, s.stand.stimmung), g.time * 2, 120, s.auge, g.ctx.sky.night ?? 0); if (s.warteT < 0) { if (s.phase === 'ende') this.schluss(g); else { if (s.kuester) s.kuester.object3d.visible = true; this.lied(g, s.li + 1); } } return; }
    if (jetzt - s.letzt > 600 && klang.pauseT == null && klang.hand == null) { klang.halt(s.tAlt); klang.weiter(.6); } s.letzt = jetzt; // Bild hing (Fenster im Hintergrund, Ruckler): Lied ein Stück zurück statt Noten verlieren
    const t = s.tAlt = klang.lied(jetzt), P = s.partie, L = s.L, takt = (t / L.s - L.auftakt) / 4, schlag = t / L.s; klang.plane(); this.gamepad(g, t); P.weiter(t); this.ereignisse(g);
    // Vorzähler
    const vz = Math.floor(schlag + 4.0001); if (vz > s.klick && vz >= 0 && vz < 4 && t < 0) { s.klick = vz; this.zaehle(g, vz + 1); } else if (s.klick < -1 && t > -L.s * 4 - .2) { s.klick = -1; for (let i = 0; i < 4; i++) klang.schlag('zapfen', klang.t0 - (4 - i) * L.s, i ? .5 : .8); }
    if (t > s.titelBis) s.el.titel.classList.remove('an');
    // Wirbel auf gehaltenen Glocken
    const vt = Math.floor(schlag * 4); if (vt !== s.tremolo) { s.tremolo = vt; P.haelt.forEach((n, i) => { if (n && vt / 4 * L.s > n.t + .1) { klang.glocke(n.m, { liedT: (vt + 1) / 4 * L.s, vol: .34 + .1 * (vt % 2), pan: this.pan(g, i) }); stube.glueh[i] = Math.max(stube.glueh[i], .7); stube.ampl[i] = .02; stube.spritz(stube.S[i], FARBEN[i], 2, 1.2); } }); }
    // schwerer Schlag: Tauben, Kamera
    const tk = Math.floor(takt); if (tk !== s.taktAlt) { s.taktAlt = tk; if (t > 0 && s.stand.stimmung > .4) stube.scheuche(P.auguste.an ? .4 : .12 + .2 * (s.stand.mal - 2)); }
    const st = s.stand.stimmung, mal = s.stand.mal, finale = s.li === s.letztes && t > L.len - 11; klang.setzeLagen([1, mal > 1 ? 1 : 0, mal > 2 ? 1 : 0, mal > 3 ? 1 : P.auguste.an ? .5 : 0]); stube.stim = st; stube.frame(dt, takt); const hin = this.hinweis(g, P, t); stube.zeichne(P, t, P.auguste.an, hin); platz.frame(dt, finale ? Math.max(st, .5) : st, schlag, L.bpm, s.auge, g.ctx.sky.night ?? 0);
    if (finale) { s.funkT = (s.funkT ?? 0) - dt; if (s.funkT < 0) { s.funkT = L.s * 2; platz.konfetti(g.rnd(-6, 6), 2, -12, 14, 5.5); } }
    s.kuester?.update?.(dt); this.anzeige(g); if (s.stand.reihe >= 36) return g.fail({ de: '36 Noten ohne einen Ton. Der Küster hat auf Band umgestellt.' }); if (s.stand.reihe === 14) { s.stand.reihe++; this.sagt(g, 'leer', 1); }
    if (t > L.len + .5) this.umgriff(g);
  },
  /** wann der goldene Strich beworben wird: Lied 1 ab dem Stollen-Ende, sonst ab Takt 2, solange Auguste schläft */
  hinweis(g, P, t) { const a = P.auguste; if (a.an || g.s.stand.mal < 2 && g.s.li === 0 && t < g.s.L.s * 16) return null; const k = P.takte.findIndex((b) => b.t > t - .1), von = Math.max(k, a.sperre, 1); return k < 0 || von > P.takte.length - 3 ? null : { von, bis: von + 1 }; },

  // --- Eingabe: jede Quelle liefert Seil und Zeitpunkt ---
  eingabe(g) {
    const s = g.s, zeit = (e) => { const n = performance.now(), t = e.timeStamp; return s.klang.lied(t > n - 250 && t <= n ? t : n); }, an = () => g.running && !g.ctx.paused && s.phase === 'lied';
    g.listen(window, 'keydown', (e) => { if (e.repeat || !an() || e.metaKey || e.ctrlKey) return; if (e.code === 'Space') { e.preventDefault(); return this.zug(g, zeit(e)); } const k = CODES[e.code]; if (k != null) { s.touch = false; s.gehalten.set(e.code, k); this.zieh(g, k, zeit(e)); } });
    g.listen(window, 'keyup', (e) => { const k = s.gehalten.get(e.code); if (k != null) { s.gehalten.delete(e.code); this.lass(g, k, zeit(e)); } });
    const los = () => { for (const [q, k] of s.gehalten) { s.gehalten.delete(q); this.lass(g, k, s.klang.lied()); } }; g.listen(window, 'blur', los);
    g.on('pause', (v) => { if (s.phase !== 'lied') return; if (v) { los(); s.klang.halt(); } else { s.letzt = performance.now(); s.klang.weiter(1.5); } });
    const T = s.el.tipp, ziel = (e) => { const r = T.parentElement.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; if (y > r.height * .9 || (x > r.width * .7 && y < r.height * .45)) return 'zug'; /* unten, am Rand oder die Glocke selbst */ let b = 0, m = 1e9; for (let i = 0; i < s.stube.n; i++) { const d = Math.abs(this.schirm(g, s.stube.S[i])[0] - x); if (d < m) { m = d; b = i; } } return m > r.width * .14 ? 'zug' : b; };
    g.listen(T, 'pointerdown', (e) => { if (!an()) return; e.preventDefault(); if (e.pointerType === 'touch') s.touch = true; const k = ziel(e); if (k === 'zug') return this.zug(g, zeit(e)); try { T.setPointerCapture(e.pointerId); } catch { /* Finger schon weg */ } s.gehalten.set('p' + e.pointerId, k); this.zieh(g, k, zeit(e)); });
    for (const ev of ['pointerup', 'pointercancel']) g.listen(T, ev, (e) => { const k = s.gehalten.get('p' + e.pointerId); if (k != null) { s.gehalten.delete('p' + e.pointerId); this.lass(g, k, zeit(e)); } });
  },
  gamepad(g, t) { const s = g.s, p = g.input.gamepad; if (!p) return; const neu = p.buttons.map((b) => b.pressed || b.value > .5); neu.forEach((v, i) => { const war = s.padAlt[i]; if (v === !!war) return; const k = KNOPF[i]; if (v && ZIEHER.includes(i)) this.zug(g, t); else if (k != null) { if (v) this.zieh(g, k, t); else this.lass(g, k, t); } }); s.padAlt = neu; },
  tasten(g) { return g.input.lastDevice === 'gamepad' ? PAD : TASTEN; },
  geraet(g) { const s = g.s, d = s.touch ? 'finger' : g.input.lastDevice; if (d !== s.geraet) { s.geraet = d; s.stube.beschrifte(this.tasten(g)); s.el.aug.dataset.k = d === 'gamepad' ? 'A' : s.touch ? 'Glocke antippen' : 'Leertaste'; } },
  pan(g, i) { return (i - (g.s.stube.n - 1) / 2) * .16; },
  zieh(g, k, t) { const s = g.s; if (s.phase !== 'lied' || k >= s.L.spuren) return; s.stube.druck(k, true); s.klang.schlag('klack', null, .16); s.partie.zieh(k, t); this.ereignisse(g); },
  lass(g, k, t) { const s = g.s; if (k >= s.stube.n || s.phase !== 'lied') return; for (const v of s.gehalten.values()) if (v === k) return; s.stube.druck(k, false); s.partie.lass(k, t); this.ereignisse(g); },
  zug(g, t) { const s = g.s; if (s.phase !== 'lied') return; s.partie.zug(t); this.ereignisse(g); },

  // --- Was die Regeln melden, wird Bild und Ton ---
  ereignisse(g) {
    const s = g.s, { klang, stube, platz, partie: P } = s, L = P.ereignisse; if (!L.length) return; P.ereignisse = [];
    for (const e of L) switch (e.typ) {
      case 'treffer': { const n = e.note, pan = this.pan(g, n.spur); s.stimm[n.spur] = klang.glocke(n.m, { liedT: n.t, vol: [1, .92, .8][e.q] * (n.haupt ? 1 : .7), pan }); if (n.folge) klang.glocke(n.folge.m, { liedT: n.t + n.folge.dt, vol: .62, pan }); stube.treffer(n.spur, e.q, n.akkord ? 1.3 : 1); if (n.akkord) { stube.wackel = Math.max(stube.wackel, .16); if (s.stand.stimmung > .5) stube.scheuche(.15); }
        this.pop(g, stube.S[n.spur], URTEIL[e.q], e.q === 0 ? '#ffe08a' : e.q === 1 ? '#e8f0e0' : '#c9b9a0', n.taube ? 'Taube! +' + zahl(e.punkte) : e.q === 2 ? (e.dt < 0 ? 'zu früh' : 'zu spät') : '', 'u' + n.spur); if (n.silbe) this.silbe(g, n.silbe, 'da'); if (n.taube) { stube.weisse(stube.S[n.spur]); g.sound('coo', { vol: .5 }); if (s.stand.tauben === 1) this.sagt(g, 'taube', 1); } break; }
      case 'fehl': stube.fehl(e.note); klang.schlag('stumpf', null, .34); if (e.note.silbe) this.silbe(g, e.note.silbe, 'weg'); this.pop(g, stube.S[e.note.spur], e.note.taube ? 'Frieda ist beleidigt' : 'verpasst', '#e2705a', '', 'u' + e.note.spur); platz.zucke(); if (e.war > 14) { this.sagt(g, 'fehl', 1); g.sound('laugh', { vol: .3 }); } else this.sagt(g, 'fehl', .12); break;
      case 'klimper': klang.schlag('stumpf', null, .3); this.pop(g, stube.S[e.spur], 'Klonk', '#e2705a', 'nicht klimpern', 'u' + e.spur); break;
      case 'haltEnde': if (!e.voll) s.stimm[e.note.spur]?.daempfe?.(.08); else { stube.treffer(e.note.spur, 1, .6); this.pop(g, stube.S[e.note.spur], 'gehalten', '#ffe08a', '', 'u' + e.note.spur); } break;
      case 'zug': { klang.glocke(s.L.auguste[e.k], { liedT: s.L.takte[e.k], vol: 1, auguste: true, pan: .25 }); stube.augusteSchwung(e.n); stube.scheuche(e.n === 1 ? .9 : .3); this.popXY(g, .765, .5, e.n === 1 ? 'Auguste ist wach!' : `Auguste ${e.n}`, '#ffc02e', e.n === 1 ? 'alles zählt +2 · jeden Takt ziehen' : '', 'aug'); if (e.n === 1) { this.sagt(g, 'auguste', 1); platz.juble(1); this.stoss(s.el.mal); } break; }
      case 'augusteAus': klang.schlag('knarz', null, .8); stube.augusteAus(); stube.wackel = .5; this.popXY(g, .765, .5, 'Auguste ist raus', '#e2705a', 'Sie schmollt vier Takte', 'aug'); this.sagt(g, 'beleidigt', 1); break;
      case 'schmollt': klang.schlag('knarz', null, .5); this.popXY(g, .765, .5, 'Auguste schmollt', '#c9b9a0', `noch ${e.noch} ${e.noch === 1 ? 'Takt' : 'Takte'}`, 'aug'); break;
      case 'knarz': klang.schlag('knarz', null, .4); if (!P.auguste.an && !s.stand.zuege) this.popXY(g, .765, .5, 'Knarz', '#c9b9a0', 'Leertaste genau auf dem Taktstrich', 'aug'); break;
      case 'stufe': this.stoss(s.el.mal); if (e.hoch) { this.popXY(g, .235, .55, '×' + e.mal, '#ffe08a', ['', '', 'Der Bass steigt ein', 'Das Akkordeon auch', 'Volles Haus!'][e.mal], 'mal'); platz.juble(1.2); g.sound('cheer', { vol: .22 + .1 * e.mal }); if (e.mal === 4) platz.konfetti(0, 3, -12, 60, 6); if (e.mal > 2) this.sagt(g, 'gut', .6); stube.scheuche(.5); } break;
      case 'serie': this.popXY(g, .765, .62, e.n + ' am Stück', '#8fd14a', '+' + zahl(e.punkte), 'serie'); g.sound('chime', { vol: .35 }); break;
    }
  },
  sagt(g, art, p) { const s = g.s; if (g.rnd() > p || g.time < (s.ruhe ?? 0) || !s.kuester) return; s.ruhe = g.time + (art === 'fehl' || art === 'gut' ? 7 : 3.5); const l = KUESTER[art]; this.spruch(g, l[Math.floor(g.rnd(0, l.length))]); s.kuester.speak?.(1.6); s.kuester.play?.(art === 'gut' || art === 'taube' ? 'clap' : art === 'auguste' ? 'point' : 'talk'); clearTimeout(s.kuT); s.kuT = setTimeout(() => s.kuester.play?.('idle'), 2400); },

  /** eigene Sprechblase: er steht so weit am Rand, dass die übliche aus dem Bild ragt */
  spruch(g, text) { const el = g.s.el.spruch, [x, y] = this.schirm(g, V2.set(-3.5, 1.98, -.45)); el.textContent = text; const b = el.offsetWidth / 2, m = Math.max(x, b + 14); el.style.setProperty('--z', x - m + 'px'); el.getAnimations().forEach((a) => a.cancel()); const T = (k) => `translate(${m}px, ${y}px) translate(-50%, -100%) scale(${k})`; el.animate([{ opacity: 0, transform: T(.7) }, { opacity: 1, transform: T(1.05), offset: .05 }, { opacity: 1, transform: T(1), offset: .1 }, { opacity: 1, transform: T(1), offset: .92 }, { opacity: 0, transform: T(.96) }], { duration: 2900, easing: 'ease-out' }); },
  // --- Anzeige ---
  ui(g) {
    const s = g.s, d = g.html(`<style>${CSS}</style><div class="gl-tipp"></div><div class="gl-links" style="left:1.6em"><span>Laune unten</span><div class="gl-mal">×1</div><div class="gl-laune"><u style="transform:scaleX(0)"></u><s style="left:25%"></s><s style="left:50%"></s><s style="left:75%"></s></div></div><div class="gl-links" style="right:1.6em"><span>am Stück</span><div class="gl-serie">0</div></div><div class="gl-text" style="opacity:0"></div><div class="gl-aug"></div><div class="gl-titel"></div><div class="gl-zahl"></div><div class="gl-spruch"></div>${'<div class="gl-pop"></div>'.repeat(14)}`); d.classList.add('gl', 'pause'); const q = (c) => d.querySelector(c); s.el = { d, tipp: q('.gl-tipp'), mal: q('.gl-mal'), laune: q('.gl-laune u'), serie: q('.gl-serie'), text: q('.gl-text'), aug: q('.gl-aug'), titel: q('.gl-titel'), zahl: q('.gl-zahl'), spruch: q('.gl-spruch'), pops: [...d.querySelectorAll('.gl-pop')], pi: 0, je: {} }; s.alt = {};
  },
  schirm(g, ortLokal) { const c = g.ctx.camera, v = V1.copy(ortLokal); g.s.stube.root.localToWorld(v).project(c); return [(v.x * .5 + .5) * innerWidth, (.5 - v.y * .5) * innerHeight]; },
  pop(g, p, text, farbe, klein, platz) { if (!g.s.stube.root.visible) return; const [x, y] = this.schirm(g, V2.copy(p)); this.popAn(g, x, y - innerHeight * .075, text, farbe, klein, platz, .62); },
  popXY(g, x, y, text, farbe, klein, platz) { this.popAn(g, x * innerWidth, y * innerHeight, text, farbe, klein, platz, 1.35); },
  popAn(g, x, y, text, farbe, klein, platz, dauer) { const e = g.s.el, el = e.je[platz] ??= e.pops[e.pi++ % e.pops.length], gross = dauer > 1 ? 1.3 : .72; el.innerHTML = text + (klein ? `<small>${klein}</small>` : ''); el.style.color = farbe; el.getAnimations().forEach((a) => a.cancel()); const T = (dy, sc) => `translate(${x}px, ${y + dy}px) translate(-50%, -50%) scale(${sc * gross})`; el.animate([{ transform: T(6, .6), opacity: 0 }, { transform: T(0, 1.14), opacity: 1, offset: .12 }, { transform: T(-4, 1), opacity: 1, offset: .55 }, { transform: T(-26, .94), opacity: 0 }], { duration: dauer * 1000, easing: 'ease-out' }); },
  stoss(el) { el.classList.remove('gl-stoss'); void el.offsetWidth; el.classList.add('gl-stoss'); },
  zaehle(g, n) { const el = g.s.el.zahl; el.textContent = n; el.getAnimations().forEach((a) => a.cancel()); el.animate([{ opacity: 0, transform: 'translate(-50%,-50%) scale(1.5)' }, { opacity: .95, transform: 'translate(-50%,-50%) scale(1)', offset: .25 }, { opacity: 0, transform: 'translate(-50%,-50%) scale(.9)' }], { duration: g.s.L.s * 950, easing: 'ease-out' }); },
  silbe(g, si, art) { si.stand = art; const s = g.s; if (si.el && si.zeile === s.zeile) { si.el.className = art; if (art === 'weg') si.el.textContent = '…'; } },
  zeige(g, k) { const s = g.s, Z = s.L.zeilen[k]; s.zeile = k; const T = s.el.text; T.textContent = ''; T.style.opacity = Z ? 1 : 0; Z?.forEach((si, i) => { const e = document.createElement('i'); e.textContent = si.stand === 'weg' ? '…' : si.text; e.className = si.stand ?? ''; si.el = e; T.append(e); if (!si.bindet && i < Z.length - 1) T.append(' '); }); },
  anzeige(g, sofort) {
    const s = g.s, e = s.el, st = s.stand, a = s.alt, P = s.partie; if (a.p !== st.punkte && (sofort || (s.bild = (s.bild + 1) % 4) === 0)) { a.p = st.punkte; g.points = st.punkte; g.hud('points', { de: 'Punkte' }, zahl(st.punkte)); }
    const m = `×${st.mal}${P.auguste.an ? '<b>+2</b>' : ''}`; if (m !== a.m) { a.m = m; e.mal.innerHTML = m; } if (st.kombo !== a.k) { a.k = st.kombo; e.serie.textContent = st.kombo; } const l = Math.round(st.stimmung * 100); if (l !== a.l) { a.l = l; e.laune.style.transform = `scaleX(${l / 100})`; }
    if (s.phase !== 'lied') return; const t = s.klang.lied(), Z = s.L.zeilen; let k = Math.max(0, s.zeile); if (s.zeile < 0) { if (t > -s.L.s * 3) this.zeige(g, 0); } else if (Z[k + 1] && t > Z[k + 1][0].von * s.L.s - Math.min(.42, s.L.s * .8)) this.zeige(g, k + 1);
    // Schild am goldenen Strich
    const h = this.hinweis(g, P, t), b = P.auguste.an ? P.takte.find((x) => !x.zug && x.t > t - .17) : h && P.takte[h.von], vor = s.L.vorlauf; if (b && b.t - t < vor * .8 && t > 0) { const u = Math.max(0, (b.t - t) / vor), p = s.stube.ort(0, u, V2), [x, y] = this.schirm(g, p); e.aug.style.left = x - innerHeight * (.075 - .03 * u) + 'px'; e.aug.style.top = y + 'px'; const x1 = P.auguste.an && P.auguste.zuege > 2 ? e.aug.dataset.k : `${e.aug.dataset.k}: ${P.auguste.an ? 'ziehen!' : 'Auguste wecken?'}`; if (x1 !== a.x1) { a.x1 = x1; e.aug.textContent = x1; } e.aug.className = P.auguste.an ? 'gl-aug an' : 'gl-aug an leise'; } else e.aug.className = 'gl-aug';
  },
  kamera(g, c, dt) {
    const s = g.s, k = s.kam, st = s.stube.root, w = s.stube.wackel; k.t += dt || .016; const T = performance.now() / 1000; let fov = 58;
    if (k.art === 'stube') { const f = s.li === s.letztes && s.partie && s.klang.t0 != null ? THREE.MathUtils.smoothstep(s.klang.lied(), s.L.len - 13, s.L.len - 2) : 0, t0 = Math.max(0, 1 - k.t / 1.1) ** 3, puls = s.L && s.phase === 'lied' ? Math.exp(-(((s.klang.lied() / s.L.s) % 1 + 1) % 1) * 5) * s.stand.stimmung : 0;
      k.pos.copy(AUGE).add(V1.set(Math.sin(T * .5) * .03 + Math.sin(T * 41) * w * .05, Math.sin(T * .7) * .015 + Math.sin(T * 53) * w * .045 + t0 * .5 - puls * .006, t0 * .8 - f * .12)); k.look.copy(BLICK).add(V1.set(Math.sin(T * .4) * .04, Math.sin(T * 37) * w * .03 + t0 * 1.2, 0)); st.localToWorld(k.pos); st.localToWorld(k.look); fov = 58 - f * 3; }
    else { const u = k.t / 4, [px, pz] = s.stelle(-1.8 + u * 2.6, -2.6 - u * 1.8), [lx, lz] = s.stelle(.4 - u * .6, -15); k.pos.set(px, s.fuss + 2.5 + u * .5, pz); k.look.set(lx, s.fuss + 1.5, lz); fov = 58; } // vom Fuß des Turms in die Gesichter
    c.position.copy(k.pos); c.lookAt(k.look); const breit = c.aspect < 1.25 ? 2 * Math.atan(Math.tan(.6) / c.aspect) * 57.3 : 0; fov = Math.max(fov, breit); if (Math.abs(c.fov - fov) > .01) { c.fov = fov; c.updateProjectionMatrix(); } s.auge = k.art === 'stube' ? k.pos : (V3.set(ORT.x, s.fuss + 6, ORT.z));
  },
  stop(g) { const s = g.s; clearTimeout(s.kuT); s.stube?.dispose(); s.platz?.dispose(); g.ctx.player.setVisible?.(true); g.ctx.audio.music(null); },
};
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3();
