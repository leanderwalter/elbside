// Turmspringen im Freibad Piesteritz: 1, 3, 5, 10 Meter, dann die Arschbombe. Fünf Leute mit Tafeln, keiner davon neutral.
// Die Entscheidung je Sekunde: noch eine halbe Drehung mitnehmen oder jetzt aufmachen? Der Drehimpuls bleibt nach dem Absprung gleich: gehockt dreht man schnell, lang langsam.
// Der grüne Umriss am Wasser zeigt, wie man eintaucht, wenn man jetzt loslässt.
// Maße: Beckenmaß aus lib/turmspringen-bau.js, x Sprungrichtung, y ab Beckenrand. Salto θ vorwärts positiv, Schraube φ.
import * as THREE from 'three';
import { L, W, WASSER, GROSS, TURM, SPIEGEL, turm, brett, rand, jurytisch, kram, regenschirm } from '../lib/turmspringen-bau.js';
import { Becken, Gischt } from '../lib/turmspringen-wasser.js';
import { Springer, geist, SP, HAND, FUSS } from '../lib/turmspringen-figur.js';
import { Partikel, Rufe, clamp, mix, ss, damp, wrap, frei } from '../lib/rasen-werkzeug.js';

const ORT = { x: -3504.05, z: -1567.5, rot: -.4944 }, CR = Math.cos(ORT.rot), SR = Math.sin(ORT.rot), G = 9.81, ZL = .42, { sin, cos, abs, hypot, max, min, PI, random, sign, round } = Math, GRAD = 180 / PI;
const welt = (u, v) => ({ x: ORT.x + u * CR + v * SR, z: ORT.z - u * SR + v * CR }), START = welt(-13.2, 12.4), wahl = (l) => l[random() * l.length | 0];
// Drehgeschwindigkeit bei Impuls 1: lang, Arme hoch, gehockt, gehechtet
const TRAEG = { lang: 1, arme: 1.32, hocke: .3, hecht: .48 };
const RUNDEN = [
  { t: 1, titel: '1-Meter-Brett', soll: 1, sollT: 'Kopfsprung', tipp: 'Einfach springen. Die Drehung kommt von allein.' }, { t: 3, titel: '3-Meter-Brett', soll: 3, sollT: '1½ Salto', tipp: 'W halten: hocken. Loslassen, wenn der Umriss grün wird.' },
  { t: 5, titel: '5-Meter-Plattform', soll: 3, schraube: 1, sollT: '1½ Salto mit Schraube', tipp: 'Gestreckt A oder D halten: Schraube.' }, { t: 10, titel: 'Der Zehner', soll: 5, sollT: '2½ Salto', tipp: 'Beim Absprung W halten: mehr Drehung.' }, { t: 10, titel: 'Finale: Arschbombe', bombe: true, tipp: 'Hocken (W), aufrecht landen, beim Aufprall Leertaste. Ziel: die Jury.' }];
const JURY = [
  { name: 'Oma Hilde', o: { seed: 71, outfit: 'oma' }, note: (d) => max(5.5, d.basis + 1.3), gut: ['Wie der Opa. Nur mit Hose.', 'Kind, das war schön. Hast du gegessen?'], schlecht: ['Er hat sich bemüht. 5 Punkte.', 'Zieh dir was über, du erkältest dich.'], nass: 'Ich hab doch frische Dauerwelle!' },
  { name: 'Herr Wuttke', o: { seed: 58, outfit: 'polizei', hat: false, color: '#f2f2ee', beard: 'schnauz' }, note: (d) => d.basis - .4 - d.platsch * 2.4 + (d.hs < 2 ? .8 : 0), gut: ['Vorschriftsmäßig eingetaucht.', 'Kaum Wasserverlust. Danke.'], schlecht: ['Das Wasser fehlt jetzt im Becken!', '34 Jahre Bademeister. Und dann das.'], nass: 'Das gibt eine Verwarnung! Eine nasse!' },
  { name: 'Bruder Anselm', o: { seed: 95, outfit: 'moench' }, note: (d) => d.basis + (d.ht ? -.25 * d.ht : .6) - (d.hs > 4 ? .5 : 0), gut: ['Demütig ins Wasser gegangen.', 'Eine Taufe mit Haltung.'], schlecht: ['Hochmut kommt vor dem Bauchklatscher.', 'Dafür gäbe es früher Ablass.'], nass: 'Getauft bin ich eigentlich schon.' },
  { name: 'Kevin-Luca, 9', o: { seed: 9, outfit: 'kind' }, note: (d) => 2.5 + d.hs * 1.05 + d.ht * .9 + d.platsch * 5 + (10 - d.basis < 1 ? 1 : 0), gut: ['NOCHMAL! NOCHMAL!', 'Krass. Kannst du auch vom Dach?'], schlecht: ['Zu wenig Saltos.', 'Langweilig. Mach mal Arschbombe!'], nass: 'JAAAA! NOCHMAL!' },
  { name: 'Prof. Haltung', o: { seed: 33, outfit: 'anzug', female: true, glasses: true, hair: 'dutt' }, note: (d) => d.basis * 1.04 - .5 - (1 - d.absprung) * 1.6, gut: ['Fußspitzen: akzeptabel.', 'Ich habe geblinzelt. Vor Rührung.'], schlecht: ['Ihre Zehen waren woanders.', 'Physikalisch interessant. Sonst nichts.'], nass: 'Mein Gutachten! Die Tinte!' },
];
const halbe = (n) => n % 2 ? (n > 1 ? (n - 1) / 2 : '') + '½' : String(n / 2), zahl = (v, n = 1) => v.toFixed(n).replace('.', ',');

export default {
  id: 'turmspringen', cat: 'sport', name: { de: 'Turmspringen' }, desc: { de: 'Vier Sprünge für die Haltung, eine Arschbombe für die Gerechtigkeit. Die Jury sitzt erstaunlich nah am Wasser.' },
  how: [{ keys: 'Leertaste', de: 'Anlaufen. Noch mal an der grünen Kante: abspringen' }, { keys: 'W / S', de: 'In der Luft hocken / hechten: dreht schnell' }, { keys: 'A / D', de: 'Schraube, nur gestreckt' }, { keys: 'Loslassen', de: 'Wenn der Umriss am Wasser grün ist' }],
  place: { ...START, heading: -PI / 2 + ORT.rot }, radius: 3.4, score: { unit: { de: 'Punkte' }, better: 'high', medals: [150, 250, 320], label: { de: 'Punkte' } }, hour: 15.5, weather: 'clear', countdown: false,

  async load(g) {
    const s = g.s, { ctx } = g, w = ctx.world; let y0 = -99; for (let i = 0; i <= 8; i++) for (let j = 0; j <= 14; j++) { const a = welt(-L / 2 + i * L / 8, -W / 2 + j * W / 14), b = welt(GROSS.x - GROSS.L / 2 + i * GROSS.L / 8, GROSS.z - GROSS.W / 2 + j * GROSS.W / 14); y0 = max(y0, w.height(a.x, a.z), w.height(b.x, b.z)); } y0 = min(y0 + .32, w.height(ORT.x, ORT.z) + 1.4);
    const R = s.R = new THREE.Group(); R.position.set(ORT.x, y0, ORT.z); R.rotation.y = ORT.rot; g.add(R); s.y0 = y0; s.eigen = []; const eig = (o) => { s.eigen.push(o); R.add(o); return o; }; s.V = (x, y, z) => { const p = welt(x, z); return { x: p.x, y: y0 + y, z: p.z }; };
    eig(turm()); s.brett = { 1: eig(brett(TURM[1])), 3: eig(brett(TURM[3])) }; const ra = rand(); ra.children[0].userData.geteilt = true; eig(ra); eig(kram());
    s.wasser = new Becken({ L, W, turm: SPIEGEL, rot: ORT.rot }); s.wasser.group.position.y = WASSER; R.add(s.wasser.group); s.gross = new Becken({ L: GROSS.L, W: GROSS.W, tiefe: 2, still: true, rot: ORT.rot }); s.gross.group.position.set(GROSS.x, WASSER, GROSS.z); R.add(s.gross.group);
    const J = jurytisch(JURY.map((j) => j.name)); eig(J.group); s.tafeln = J.tafeln; s.jury = JURY.map((j, i) => { const p = g.person({ ...j.o, lod: false }); R.add(p.object3d); p.object3d.position.set(11.05, j.o.outfit === 'kind' ? .14 : 0, (i - 2) * 1.36); p.object3d.rotation.y = PI / 2; p.play('sit', { seat: .455 }); return { ...j, p, nass: 0, x: 11.05, z: (i - 2) * 1.36 }; }); s.schirm = eig(regenschirm()); s.schirm.position.set(10.9, .55, s.jury[0].z - .1); s.schirm.visible = false;
    s.d = new Springer(g, ctx.player.look ?? { seed: 1 }); R.add(s.d.dreh); ctx.player.setVisible?.(false); s.geist = eig(geist()); s.geist.visible = false;
    const c = s.menge = ctx.people.crowd?.(30, { variants: 6 }); if (c) { R.add(c.object3d); for (let i = 0; i < 30; i++) { const reihe = i % 3, x = -7 + (i / 3 | 0) * 1.75 + reihe * .5 + random() * .4; c.set(i, { x, y: 0, z: -10.2 - reihe * 1.9 - random() * .5, heading: PI + (random() - .5) * .5, anim: 'publikum', seed: i * 7 + 3 }); } g.off.push(() => c.dispose()); }
    s.tropfen = new Partikel(900, new THREE.SphereGeometry(1, 7, 5), new THREE.MeshStandardMaterial({ color: '#e4f3f8', roughness: .08, transparent: true, opacity: .82 }), (x, z) => abs(x) < L / 2 && abs(z) < W / 2 ? WASSER - .25 : .02); s.blasen = new Partikel(260, new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial({ color: '#dff6ff', roughness: .1, transparent: true, opacity: .55, emissive: '#5fa9c4', emissiveIntensity: .35 }), -99); s.gischt = new Gischt(110); R.add(s.tropfen.m, s.blasen.m, s.gischt.m); s.rufe = new Rufe(g);
    s.wind = g.loop('wind', { vol: 0 }); s.blub = g.loop('bubble', { vol: 0 }); this.anzeige(g); Object.assign(s, { nr: -1, summe: 0, liste: [], zeit: 1, cam: { p: new THREE.Vector3(), l: new THREE.Vector3(), f: 50, hart: true }, stimm: .2 }); this.naechster(g); this.kamera(g);
  },
  start(g) { g.ctx.audio.music?.('festival'); g.sound('crowd', { vol: .5 }); g.s.frei = true; },

  anzeige(g) {
    const s = g.s, d = g.html(`<div data-o style="position:absolute;left:50%;top:1.6em;transform:translateX(-50%);text-align:center;transition:opacity .3s" class="papier"><div style="padding:.55em 1.3em .6em"><div class="druck" data-t style="font-size:1.55em"></div><div data-u style="font-size:.95em;margin-top:.15em"></div></div></div>
      <div data-f style="position:absolute;left:50%;bottom:1.8em;transform:translateX(-50%);text-align:center;opacity:0"><div class="platte" style="padding:.6em 1.2em"><div class="druck" data-n style="font-size:1.45em"></div><div style="display:flex;gap:1em;justify-content:center;margin-top:.25em"><span class="kapital" data-s></span><span class="kapital" data-w></span></div></div></div>
      <div data-h style="position:absolute;left:50%;bottom:2.2em;transform:translateX(-50%);opacity:0;transition:opacity .25s" class="platte"><div style="padding:.55em 1.1em;font-weight:600" data-ht></div></div>
      <svg data-r viewBox="-60 -60 120 120" style="position:absolute;left:0;top:0;width:9em;height:9em;margin:-4.5em 0 0 -4.5em;opacity:0;overflow:visible"><circle r="22" fill="none" stroke="#5dff9a" stroke-width="4"/><circle data-rr r="50" fill="none" stroke="#fff6dc" stroke-width="5"/></svg>
      <div data-k class="papier" style="position:absolute;left:2em;bottom:1.8em;width:21em;opacity:0;transition:opacity .3s"><div style="padding:.8em 1em"><div class="kapital">Serienbild</div><canvas width="560" height="330" style="width:100%;display:block;margin:.2em 0 .4em"></canvas><div class="druck" data-kn style="font-size:1.05em"></div><div data-kz style="font-size:.88em;margin-top:.3em"></div><div data-kp class="druck ziffern" style="font-size:2.1em;margin-top:.15em;text-align:right"></div></div></div>
      <div data-w0 style="position:absolute;inset:0;opacity:0;background:linear-gradient(#0a5a7a22,#063a5588);transition:opacity .08s"></div><div data-e></div>`), q = (x) => d.querySelector(x);
    s.el = { o: q('[data-o]'), t: q('[data-t]'), u: q('[data-u]'), f: q('[data-f]'), n: q('[data-n]'), s: q('[data-s]'), w: q('[data-w]'), h: q('[data-h]'), ht: q('[data-ht]'), r: q('[data-r]'), rr: q('[data-rr]'), k: q('[data-k]'), c: q('canvas'), kn: q('[data-kn]'), kz: q('[data-kz]'), kp: q('[data-kp]'), unter: q('[data-w0]'), e: q('[data-e]') };
  },
  hinweis(s, t) { s.el.h.style.opacity = t ? 1 : 0; if (t) s.el.ht.textContent = t; },
  hud(g) { const s = g.s; g.hud('nr', { de: 'Sprung' }, `${min(s.nr + 1, 5)} / 5`); g.hud('p', { de: 'Punkte' }, zahl(s.summe)); },

  naechster(g) {
    const s = g.s; s.nr++; if (s.nr >= RUNDEN.length) return this.schluss(g); const r = s.r = RUNDEN[s.nr], t = s.t = TURM[r.t]; Object.assign(s, { phase: 'stand', pt: 0, x: t.von + .5, y: t.h + WASSER + SP, z: t.z, vx: 0, vy: 0, th: 0, ph: 0, vph: 0, imp: 0, q: 0, hT: 0, pT: 0, gT: 0, serie: [], klapp: null, d0: null, einmal: null, gedrueckt: false, zuck: 0, brettA: 0 });
    s.zeit = 1; s.d.haltung({}, 1, 99); s.d.stehen('idle'); s.d.setze(s.x, s.y, s.z); s.wasser.taucher(NULL, NULL, 0); s.cam.hart = true; s.el.t.textContent = r.titel; s.el.u.textContent = r.bombe ? 'Je nasser die Jury, desto besser die Note' : `Vorgabe: ${r.sollT} (+5)`; s.el.o.style.opacity = 1; s.el.k.style.opacity = 0; s.el.f.style.opacity = 0; for (const f of s.tafeln) f.hoch(0); for (const j of s.jury) { j.hoch = 0; j.p.lookAt?.(s.d.p.object3d); } this.hinweis(s, `Leertaste: Anlauf · ${r.tipp}`); this.hud(g); if (r.bombe) { s.schirm.visible = true; s.schirmK = 0; s.jury[0].p.say?.('Schirm auf. Ich kenn den.', 2.6); g.ctx.audio.music?.('tense'); }
  },
  // --- Ablauf ----------------------------------------------------------------------------------------------------------------------------
  update(g, dt) {
    const s = g.s, I = g.input; s.zeit = damp(s.zeit, s.phase === 'flug' ? ZL : s.phase === 'tauch' && s.pt < .22 ? .3 : 1, s.phase === 'flug' ? 14 : 8, dt); const d = dt * s.zeit; s.pt += s.phase === 'flug' || s.phase === 'tauch' || s.phase === 'feder' ? d : dt;
    if (s.phase === 'stand') { if (s.pt > .4 && I.pressed('jump')) { s.phase = 'lauf'; s.pt = 0; s.v = 0; this.hinweis(s, null); s.el.o.style.opacity = 0; g.sound('whistle', { vol: .4 }); } }
    else if (s.phase === 'lauf') this.anlauf(g, d); else if (s.phase === 'feder') this.feder(g, d); else if (s.phase === 'flug') this.flug(g, d, dt); else if (s.phase === 'tauch') this.tauchen(g, d); else if (s.phase === 'jury') this.jury(g, dt); else if (s.phase === 'ende') this.ende(g, dt);
    s.d.update(d); for (const j of s.jury) { j.p.update(dt); if (j.nass > .15 && random() < j.nass * .5) s.tropfen.eins(j.x + (random() - .5) * .4, .9 + random() * .7, j.z + (random() - .5) * .45, 0, -.2, 0, '#dff2fa', .016, .5, 9.8, 0); }
    s.menge?.excite?.(s.stimm = damp(s.stimm, s.phase === 'flug' ? .5 : .2, .6, dt)); s.tropfen.update(d); s.blasen.update(d); s.gischt.update(d, g.ctx.renderer.getPixelRatio()); s.rufe.update(dt); this.blick = null; this.anzeigen(g, dt);
  },
  /** Wasser und Kamera laufen je Bild, nicht je Spielschritt */
  anlauf(g, dt) {
    const s = g.s, t = s.t, vm = s.r.bombe ? 4.6 : t.brett ? 3 : 3.5; s.v = min(vm, s.v + 6.5 * dt); s.x += s.v * dt; s.d.laufen(s.v); s.d.setze(s.x, s.y, s.z); const d = t.x - s.x; if ((s.schritt = (s.schritt ?? 0) + s.v * dt) > .8) { s.schritt = 0; g.sound(t.brett ? 'wood' : 'step', { vol: .5, rate: 1.1 }); }
    if (g.input.pressed('jump') && s.pt > .12) { const a = d - .22; s.q = clamp(1 - (a > 0 ? a / 1.35 : -a / .5)); this.absprung(g); } else if (d < -.12) { s.q = 0; s.ups = true; this.absprung(g); }
  },
  absprung(g) { const s = g.s, q = s.q; s.phase = 'feder'; s.pt = 0; s.d.springen(); const w = s.ups ? 'Ups!' : q > .93 ? 'Perfekter Absprung!' : q > .7 ? 'Guter Absprung' : q > .4 ? 'Etwas früh' : 'Viel zu früh!'; s.rufe.ruf(w, s.V(s.x, s.y + 1.4, s.z), { farbe: q > .93 ? '#7dffb0' : q > .7 ? '#e9ffb0' : '#ffb59a', gross: q > .93 ? 1.3 : 1 }); g.sound(s.t.brett ? 'bounce' : 'thud', { vol: .8, rate: .8 + q * .3 }); if (q > .93) g.sound('chime', { vol: .5 }); },
  feder(g, dt) {
    const s = g.s, T = s.ups ? .02 : s.t.brett ? .26 : .17, k = s.pt / T, t = s.t; if (t.brett) s.brettA = sin(min(1, k) * PI) * .11 * (.5 + s.q); s.d.haltung({ knie: sin(min(1, k) * PI * .9), hoch: k > .5 ? .7 : 0 }, dt, 30); s.x += s.v * .35 * dt; s.d.setze(s.x, s.y - (t.brett ? s.brettA * 2.4 : 0), s.z);
    if (k >= 1) { const q = s.q, y = g.input.axis('y'); s.phase = 'flug'; s.pt = 0; s.vx = s.r.bombe ? 2.4 + 2.2 * q : t.brett ? 1.45 + .5 * q : 1.8 + .8 * q; s.vy = s.ups ? .6 : t.brett ? 3.9 + 2.4 * q : 2.6 + 1.7 * q; s.imp = s.r.bombe ? 1.15 : (y > .3 ? 3.3 : y < -.3 ? -3.1 : 2.3) * (.86 + .24 * q); if (s.ups) { s.imp = 1.5; s.zuck = 1; } s.rueck = s.imp < 0; g.sound('jump'); g.sound('whoosh', { vol: .5 }); s.menge?.excite?.(.6); s.tz = this.bisWasser(s); s.tges = s.tz; if (s.nr < 2 || s.r.bombe) s.lehre = true; }
  },
  /** Trägheit der Haltung */
  traeg(h, p, a) { return mix(mix(mix(TRAEG.lang, TRAEG.arme, a), TRAEG.hecht, p), TRAEG.hocke, h); },
  reich(th, h, a) { const c = cos(th); return mix(c < 0 ? mix(.86, HAND, a) * -c : FUSS * c, .46, h) + .2 * abs(sin(th)) * (1 - h * .6); },
  bisWasser(s) { const h = s.y - WASSER - 1.02; return h <= 0 ? 0 : (s.vy + Math.sqrt(s.vy * s.vy + 2 * G * h)) / G; },
  /** Vorschau: Lage beim Eintauchen, wenn ab jetzt gestreckt (Bombe: gehockt) wird */
  vorschau(s) {
    let { x, y, vy, th } = s, h = s.d.k.hocke, p = s.d.k.hecht, a = s.d.k.hoch, t = 0; const Z = s.r.bombe ? 1 : 0; for (let i = 0; i < 220; i++) { const d = .012, f = 1 - Math.exp(-11 * d); h += (Z - h) * f; p -= p * f; a += ((!Z && cos(th) < -.2 && y < WASSER + 2.6 ? 1 : 0) - a) * f; th += s.imp / this.traeg(h, p, a) * d; vy -= G * d; y += vy * d; x += s.vx * d; t += d; if (vy < 0 && y - this.reich(th, h, a) <= WASSER) break; } return { x, y, th, t };
  },
  /** Fehler in Grad: Kunstsprung zur Senkrechten (kopf- oder fußwärts), Bombe zur Sitzhaltung mit leichter Rücklage */
  fehler(s, th) { return s.r.bombe ? abs(wrap(th + .38)) * GRAD : abs(wrap(th * 2)) / 2 * GRAD; },
  flug(g, d, dt) {
    const s = g.s, I = g.input, k = s.d.k, bereit = s.pt > .1 && s.zuck < .3, kopf = cos(s.th) < -.25, nahe = s.y < WASSER + 2.7 && s.vy < 0, y = bereit ? I.axis('y') : 0, hocke = y > .3 ? 1 : 0, hecht = y < -.3 ? 1 : 0, lang = I.down('jump') && !s.r.bombe && s.pt > .15; let dreh = bereit ? I.axis('x') : 0; s.zuck = max(0, s.zuck - d * 1.6);
    s.d.haltung({ hocke, hecht: hocke ? 0 : hecht, hoch: hocke || hecht ? 0 : lang || (nahe && kopf) || s.pt < .16 ? 1 : 0, weit: !hocke && !hecht && !lang && !nahe && !s.r.bombe && abs(dreh) < .2 ? .0 : 0, zappel: s.zuck }, d, 11);
    if (hocke !== s.hv || hecht !== s.pv) { s.hv = hocke; s.pv = hecht; g.sound('whoosh', { vol: .35, rate: hocke || hecht ? 1.5 : .9 }); } s.hT += k.hocke * d; s.pT += k.hecht * d; s.gT += d;
    const om = s.imp / this.traeg(k.hocke, k.hecht, k.hoch); s.th += om * d; s.vy -= G * d; s.x += s.vx * d; s.y += s.vy * d; const lg = clamp(1 - k.hocke * 1.6 - k.hecht * 1.6), rast = round(s.ph / PI) * PI; const zv = abs(dreh) > .2 && !s.r.bombe ? dreh * -9.5 * lg : clamp((rast - s.ph) * 8, -8, 8); s.vph = damp(s.vph, zv, 13, d); s.ph += s.vph * d; s.d.setze(s.x, s.y, s.z, s.th, s.ph); s.brettA = damp(s.brettA, sin(s.pt * 40) * .06 * Math.exp(-s.pt * 4), 30, d);
    if (s.r.bombe && I.pressed('jump')) s.klapp = s.pt; if ((s.sT = (s.sT ?? 0) - d) < 0) { s.sT = .085; s.serie.push([s.x, s.y, s.th, k.hocke, k.hecht, s.ph, k.hoch]); }
    const v = this.vor = this.vorschau(s), e = this.fehler(s, v.th), Q = s.geist; s.tz = v.t; Q.visible = s.pt > .12; Q.position.set(v.x, max(v.y, WASSER + (s.r.bombe ? .5 : .95)), s.z); Q.quaternion.setFromAxisAngle(ZA, -v.th); Q.scale.set(1, s.r.bombe ? .62 : 1, s.r.bombe ? 1.35 : 1); Q.material.color.set(e < 9 ? '#4dff8f' : e < 20 ? '#c9ff5a' : e < 40 ? '#ffb23e' : '#ff4a3a'); Q.material.opacity = .45 + (e < 9 ? .2 * sin(g.time * 22) : 0); if (e < 9 && !s.gruen) { s.gruen = true; if (hocke || hecht || s.r.bombe) g.sound('count', { vol: .4, rate: 1.7 }); } if (e > 14) s.gruen = false;
    s.wind?.setVolume?.(clamp(hypot(s.vx, s.vy) / 14) * .6); s.wind?.setRate?.(.8 + hypot(s.vx, s.vy) / 20); if (s.vy < 0 && s.y - this.reich(s.th, k.hocke, k.hoch) <= WASSER) this.eintauchen(g); void dt;
  },

  eintauchen(g) {
    const s = g.s, k = s.d.k, e = this.fehler(s, s.th), v = hypot(s.vx, s.vy), kopf = cos(s.th) < 0; s.phase = 'tauch'; s.pt = 0; s.geist.visible = false; s.wind?.setVolume?.(0); s.serie.push([s.x, s.y, s.th, k.hocke, k.hecht, s.ph, k.hoch]); s.tt = s.gT; s.bild = false;
    const hs = round(abs(s.th) / PI), ht = round(abs(s.ph) / PI), P = s.r.bombe ? 0 : clamp(Math.pow(e / 72, 1.25) * .85 + k.hocke * .55 + k.hecht * .4 + (kopf ? 0 : .1) + .03); s.wucht = clamp(v / 14.6);
    if (!s.r.bombe) { const art = s.pT > s.hT && s.pT > s.gT * .12 ? 'hecht' : s.hT > s.gT * .12 ? 'hock' : 'lang'; let nm = hs === 0 ? 'Fußsprung' : hs === 1 && !ht && !s.rueck ? 'Kopfsprung' : `${halbe(hs)} Salto${s.rueck ? ' rückwärts' : ''}`; if (hs > 1 || art !== 'lang') nm += art === 'hecht' ? ' gehechtet' : art === 'hock' ? ' gehockt' : ''; if (ht) nm += ` + ${halbe(ht)} Schraube`;
      const D = { e, kopf, hs, ht, art, name: nm, absprung: s.q, platsch: P * (.45 + .55 * s.wucht) }; D.sg = .9 + .24 * hs + .16 * ht + (art === 'hecht' ? .2 : 0) + (s.rueck ? .15 : 0) + s.r.t * .03; D.basis = 10 - clamp(e - 4, 0, 90) * .15 - (1 - s.q) * 1.5 - (k.hocke + k.hecht) * 2.4 - (kopf || hs === 0 ? 0 : .5) - (hs === 0 ? 1.5 : 0) - abs(wrap(s.ph * 2)) / 2 * 1.2; D.soll = hs === s.r.soll && ht >= (s.r.schraube ?? 0); s.erg = D; this.platsch(g, P, false); const bauch = e > 48;
      s.rufe.ruf(bauch ? wahl(['BAUCHKLATSCHER!', 'Autsch.', 'Das hat man in Coswig gehört.']) : e < 5 && P < .12 ? 'Kein Spritzer!' : e < 10 ? 'Sauber!' : e < 22 ? 'Geht durch' : 'Schief', s.V(s.x, 1.7, s.z), { farbe: bauch ? '#ff9d86' : e < 10 ? '#8dffb9' : '#fff0b8', gross: bauch || e < 5 ? 1.5 : 1.15, dauer: 1.3 }); s.stimm = bauch ? .9 : e < 10 ? 1 : .4; if (bauch) { g.sound('thud', { vol: 1 }); g.sound('laugh', { vol: .7 }); g.ctx.cam.shake(.7); } else if (e < 10) g.sound('cheer', { vol: .7 }); }
    else { s.hE = k.hocke; s.eE = e; this.platsch(g, .55 * s.wucht, true); }
  },
  /** Spritzer: p 0..1 Stärke. Tropfenkranz, Säule nach dem Zusammenfallen, Gischt, Wellen */
  platsch(g, p, bombe) {
    const s = g.s, x = s.x + .1, z = s.z, a = p * (.5 + .5 * s.wucht), R = random; s.wasser.stoss(x, z, .4 + a * .7, -1.5 - a * 11, .35 + a * 1.4); g.sound('splash', { vol: .25 + a * .9, rate: 1.5 - a * .8 }); if (a > .3) g.ctx.cam.shake(a * .8);
    const n = 14 + a * 240 | 0; for (let i = 0; i < n; i++) { const w = R() * 6.283, r = .15 + R() * .35 * (1 + a), v = (.6 + 3.6 * a) * (.4 + R()), h = (1.4 + 8.2 * a) * (.35 + R() * .75); s.tropfen.eins(x + cos(w) * r, WASSER + .05, z + sin(w) * r, cos(w) * v + s.vx * .25 * a, h, sin(w) * v, '#e9f6fb', .02 + R() * .035 * (1 + a), 1.6, G, .12, .05); }
    const m = 3 + a * 34 | 0; for (let i = 0; i < m; i++) { const w = R() * 6.283; s.gischt.eins(x + cos(w) * .4, WASSER + .2, z + sin(w) * .4, cos(w) * (1 + 3 * a) * R(), (1 + 7 * a) * (.4 + R()), sin(w) * (1 + 3 * a) * R(), .5 + 1.6 * a, .7 + a * .7, .16 + .4 * a); } void bombe; s.saeule = { t: .3, a, x, z };
  },
  tauchen(g, d) {
    const s = g.s, b = s.r.bombe; if (!s.taucht) { s.taucht = true; s.ty = s.y; s.vyT = s.vy; }
    if (b && !s.burst && s.pt > .11) { s.burst = true; if (g.input.pressed('jump')) s.klapp = s.gT + s.pt; const da = s.klapp == null ? 9 : abs(s.klapp - s.tt), kl = clamp(1.12 - da / .15), hal = clamp(s.hE * 1.15 - .05), wi = clamp(1.15 - s.eE / 62); s.kl = kl; s.kraft = clamp(s.wucht * (.25 + .75 * hal) * (.35 + .65 * wi) * (.5 + .5 * kl)); this.bombe(g); }
    if (b && !s.burst && g.input.pressed('jump')) s.klapp = s.gT + s.pt;
    const q = s.saeule; if (q && (q.t -= d) < 0) { s.saeule = null; if (q.a > .16) { s.wasser.stoss(q.x, q.z, .45, 6 + q.a * 10, .8); const h = 2.5 + q.a * 9; for (let i = 0; i < 20 + q.a * 90; i++) { const r = random(); s.tropfen.eins(q.x + (random() - .5) * .3, WASSER, q.z + (random() - .5) * .3, (random() - .5) * 1.1, h * (.4 + .6 * r), (random() - .5) * 1.1, '#f2fbff', .03 + random() * .06, 1.8, G, .05, .05); } g.sound('splash', { vol: .3 * q.a + .1, rate: 1.3 }); } }
    const f = Math.exp(-(b ? 4.6 : 2.5 + abs(sin(s.th)) * 3) * d); s.vx *= f; s.vyT = s.vyT * f + (s.pt > .5 ? 2.6 : .4) * d; s.x = clamp(s.x + s.vx * d, -L / 2 + 1, L / 2 - 1); s.y = max(WASSER - 3.6, s.y + s.vyT * d); if (!b) { const zu = round(s.th / PI) * PI; s.th = damp(s.th, zu + (s.pt > .35 ? sign(s.imp) * .9 : 0), 2.4, d); } s.d.haltung(b ? { hocke: s.pt < .5 ? 1 : 0, zappel: s.pt > .5 ? .4 : 0 } : { hoch: cos(s.th) < 0 || s.pt < .4 ? 1 : 0, zappel: s.erg.e > 48 ? .8 : 0 }, d, 6); s.d.setze(s.x, s.y, s.z, s.th, s.ph);
    for (let i = 0; i < 3; i++) if (s.pt < 1.1 && s.y < WASSER) s.blasen.eins(s.x + (random() - .5) * .5, min(WASSER - .1, s.y + (random() - .3) * .9), s.z + (random() - .5) * .5, s.vx * .3 + (random() - .5) * .6, s.vyT * .3 + .3, (random() - .5) * .6, '#eafaff', .012 + random() * random() * .06, 1.3, -1.8, 1.6);
    const a = [sin(s.th), cos(s.th)], w = s.wasser; w.taucher({ x: s.x - a[0] * .75, y: s.y - WASSER - a[1] * .75, z: s.z }, { x: s.x + a[0] * .75, y: s.y - WASSER + a[1] * .75, z: s.z }, .24); s.blub?.setVolume?.(s.unterK ? .5 : 0);
    if (s.pt > (b ? 2.3 : 1.55)) { s.taucht = s.burst = false; s.blub?.setVolume?.(0); s.phase = 'jury'; s.pt = 0; s.ups = false; s.cam.hart = true; s.wasser.taucher(NULL, NULL, 0); b ? this.wertungBombe(g) : this.wertung(g); }
  },
  bombe(g) {
    const s = g.s, K = s.kraft, R = random; s.saeule = null; s.hoehe = 1.5 + K * K * 6 + K * 7.5; s.wasser.stoss(s.x, s.z, 1.15, 10 + K * 22, 1.5); g.sound('splash', { vol: 1, rate: .55 + (1 - K) * .5 }); g.sound('thud', { vol: K, rate: .6 }); g.ctx.cam.shake(.35 + K * .9); if (s.kl > .75) { s.rufe.ruf('KLAPP!', s.V(s.x, 2.4, s.z), { farbe: '#8dffb9', gross: 1.7 }); g.sound('zap', { vol: .3 }); }
    const v0 = Math.sqrt(2 * G * s.hoehe); for (let i = 0; i < 90 + K * 330; i++) { const w = R() * 6.283, i0 = R(), v = v0 * (.35 + .65 * i0), q = (1 - i0) * (2 + 3.4 * K); s.tropfen.eins(s.x + cos(w) * .4, WASSER + .1, s.z + sin(w) * .4, cos(w) * q + .6, v, sin(w) * q, '#eef9fd', .03 + R() * .06, 2.6, G, .03, .045); } for (let i = 0; i < 20 + K * 60; i++) { const w = R() * 6.283, v = v0 * (.3 + .7 * R()); s.gischt.eins(s.x + cos(w) * .5, WASSER + .2, s.z + sin(w) * .5, cos(w) * 2.4 * R(), v * .8, sin(w) * 2.4 * R(), 1 + 1.6 * K, 1.3 + R() * .7, .2 + .3 * K); }
    s.jury.forEach((j, i) => { const e = hypot(j.x - s.x, j.z - s.z); let n = (K * 14.2 - e * .78) / 5.4; if (i === 0) n = K > .9 ? n * .8 : n * .4; j.soll = clamp(n + (R() - .5) * .04); const T = .85 + R() * .15; j.da = s.pt + T; for (let k = 0; k < j.soll * 46; k++) { const q = T * (.85 + R() * .3), y = .8 + R() * 1.1; s.tropfen.eins(s.x + .4, WASSER + .3, s.z, (j.x - .3 - s.x - .4 + (R() - .5) * .8) / q, (y - WASSER - .3 + .5 * G * q * q) / q, (j.z - s.z + (R() - .5)) / q, '#e6f5fb', .025 + R() * .05, q + .15, G, 0, .04); } });
  },

  kommentar(s, D) { const l = s.jury.map((j) => ({ j, v: j.wert })).sort((a, b) => a.v - b.v), w = random() < .5 ? l[0] : l[4]; w.j.p.say?.(wahl(w.v >= 7 ? w.j.gut : w.j.schlecht), 3); w.j.p.face?.(w.v >= 7 ? 'froh' : 'wuetend', 3); void D; },
  wertung(g) {
    const s = g.s, D = s.erg; for (const j of s.jury) { j.wert = clamp(round(j.note(D) * 2) / 2, 0, 10); } const l = s.jury.map((j) => j.wert).sort((a, b) => a - b); D.noten = l; D.punkte = round((l[1] + l[2] + l[3]) * D.sg * 10) / 10 + (D.soll ? 5 : 0); s.jury.forEach((j, i) => s.tafeln[i].zeig(zahl(j.wert), j.wert >= 8 ? '#1f7a43' : j.wert >= 5 ? '#14110f' : '#b5392b'));
    s.el.kn.textContent = D.name; s.el.kz.textContent = `Eintauchen ${round(D.e)}° schief · Schwierigkeit ${zahl(D.sg)}${D.soll ? ' · Vorgabe +5' : ''}`; s.el.kp.textContent = ''; this.serienbild(s); s.el.k.style.opacity = 1; s.gez = 0; for (const j of s.jury) j.p.lookAt?.(null);
  },
  wertungBombe(g) {
    const s = g.s, m = s.jury.reduce((a, j) => a + j.soll, 0) / 5, alle = s.jury.every((j) => j.soll > .5); s.jury.forEach((j, i) => { j.nass = j.soll; s.tafeln[i].zeig(`${round(j.soll * 100)}%`, j.soll > .6 ? '#1b6fb0' : j.soll > .25 ? '#14110f' : '#b5392b'); }); const p = round((m * 85 + s.hoehe * 2 + (alle ? 20 : 0)) * 10) / 10; s.erg = { name: 'Arschbombe', punkte: p, bombe: true, m };
    s.el.kn.textContent = alle ? 'Vollbad für die Jury! +20' : m > .5 ? 'Arschbombe, amtlich' : m > .15 ? 'Leichter Sprühregen' : 'Jury bleibt trocken'; s.el.kz.textContent = `Fontäne ${zahl(s.hoehe)} m · Jury im Schnitt ${round(m * 100)} % nass`; s.el.kp.textContent = ''; this.serienbild(s); s.el.k.style.opacity = 1; s.gez = 0;
  },
  jury(g, dt) {
    const s = g.s, D = s.erg, n = Math.floor((s.pt - .55) / .3) + 1; s.jury.forEach((j, i) => { const z = s.pt > .55 + i * .3 ? 1 : 0; j.hoch = damp(j.hoch ?? 0, z, 12, dt); s.tafeln[i].hoch(j.hoch + (z ? sin(clamp((s.pt - .55 - i * .3) / .35) * PI) * .12 : 0)); });
    if (n > s.gez && s.gez < 5) { const j = s.jury[s.gez]; g.sound('card', { vol: .8, rate: .9 + s.gez * .07 }); g.sound('click', { vol: .4 }); if (D.bombe && j.soll > .3) { j.p.say?.(j.nass, 2.2); j.p.face?.(j.name.startsWith('Kevin') ? 'froh' : 'wuetend', 4); } s.gez++; if (s.gez === 5) { s.summe = round((s.summe + D.punkte) * 10) / 10; s.liste.push(D); s.el.kp.textContent = '+' + zahl(D.punkte); this.hud(g); g.sound(D.punkte > 45 ? 'success' : 'coin'); if (D.punkte > 45) g.sound('applause', { vol: .7 }); s.stimm = clamp(D.punkte / 70); D.bombe ? s.jury.forEach((j) => { if (j.soll > .3 && !j.gesagt) { j.gesagt = true; } }) : this.kommentar(s, D); if (D.bombe) { const w = [...s.jury].sort((a, b) => b.soll - a.soll)[0]; if (w.soll > .25) w.p.say?.(JURY.find((q) => q.name === w.name).nass, 3); } } }
    const weiter = g.input.pressed('jump') && s.pt > 2.2; if (s.pt > (D.bombe ? 6 : 5.2) || weiter) this.naechster(g);
  },

  /** Serienbild: der ganze Sprung als Druckgrafik */
  serienbild(s) {
    const c = s.el.c, x = c.getContext('2d'), S = s.serie, w = c.width, h = c.height; x.clearRect(0, 0, w, h); const y1 = max(...S.map((q) => q[1])) + 1.2, y0 = WASSER - 1.1, k = min(h / (y1 - y0), 52), xs = S.map((q) => q[0]), mx = (min(...xs) + max(...xs)) / 2, X = (v) => w / 2 + (v - mx) * k * min(2.6, (w - 120) / max(1, max(...xs) - min(...xs)) / k), Y = (v) => h - (v - y0) * k; x.fillStyle = '#2f8fb0'; x.globalAlpha = .28; x.fillRect(0, Y(WASSER), w, h); x.globalAlpha = 1; x.strokeStyle = '#2f8fb0'; x.lineWidth = 3; x.beginPath(); for (let i = 0; i <= w; i += 8) x.lineTo(i, Y(WASSER) + sin(i * .09) * 2.5); x.stroke(); x.fillStyle = '#4c4238'; x.fillRect(0, Y(s.t.h + WASSER), max(4, X(s.t.x)), 6);
    const m = max(1, Math.ceil(S.length / 13)); x.lineCap = 'round'; x.lineJoin = 'round'; for (let i = 0; i < S.length; i++) { const letzt = i === S.length - 1; if (i % m && !letzt) continue; const [a, b, th, ho, he, , ar] = S[i], z = k * .92; x.save(); x.translate(X(a), Y(b)); x.rotate(th); x.globalAlpha = letzt ? 1 : .3 + .5 * i / S.length; x.strokeStyle = x.fillStyle = letzt ? '#b5392b' : '#14110f'; x.lineWidth = z * .17; const hv = max(ho, he), sy = -.1 * z; x.beginPath(); const kx = mix(0, .34, hv) * z, ky = mix(.42, ho > he ? -.02 : -.2, hv) * z, fx = mix(0, ho > he ? .1 : .62, hv) * z, fy = mix(.86, ho > he ? .3 : -.5, hv) * z; x.moveTo(mix(0, .16, hv) * z, mix(-.5, -.36, hv) * z); x.lineTo(0, sy + .12 * z); x.lineTo(kx, ky); x.lineTo(fx, fy); x.stroke(); x.lineWidth = z * .1; x.beginPath(); x.moveTo(mix(0, .16, hv) * z, mix(-.46, -.32, hv) * z); x.lineTo(mix(ar > .5 ? 0 : .1, .36, hv) * z, mix(ar > .5 ? -1.1 : .02, .06, hv) * z); x.stroke(); x.beginPath(); x.arc(mix(0, .24, hv) * z, mix(-.68, -.5, hv) * z, z * .125, 0, 7); x.fill(); x.restore(); } x.globalAlpha = 1;
  },
  anzeigen(g, dt) {
    const s = g.s, E = s.el, fl = s.phase === 'flug'; E.f.style.opacity = fl && s.pt > .15 && !s.r.bombe ? 1 : 0; if (fl && !s.r.bombe) { const hs = round(abs(s.th) / PI), ht = round(abs(s.ph) / PI); E.n.textContent = `${hs ? halbe(hs) + ' Salto' : 'Gestreckt'}${ht ? ` + ${halbe(ht)} Schraube` : ''}`; const e = this.fehler(s, this.vor.th), ha = s.d.k.hocke > .4 || s.d.k.hecht > .4; E.s.textContent = ha ? (e < 9 ? 'JETZT LOSLASSEN' : 'dreht …') : e < 9 ? 'So halten!' : 'Hocken dreht weiter'; E.s.style.color = e < 9 ? '#7dffb0' : e < 25 ? '#ffe28a' : '#ffb59a'; E.w.textContent = `Eintauchen ${round(e)}°`; }
    // Ring: Absprungkante, bei der Bombe der Aufprall
    let r = 0, p = null; if (s.phase === 'lauf') { r = clamp((s.t.x - .22 - s.x) / 3.2, 0, 1); p = s.V(s.t.x - .25, s.t.h + WASSER + .1, s.z); } else if (fl && s.r.bombe && this.vor) { r = clamp(this.vor.t / .9); p = s.V(s.x, s.y, s.z); }
    if (p) { P3.set(p.x, p.y, p.z).project(g.ctx.camera); E.r.style.opacity = P3.z < 1 ? 1 : 0; E.r.style.transform = `translate(${(P3.x * .5 + .5) * innerWidth}px,${(-P3.y * .5 + .5) * innerHeight}px)`; E.rr.setAttribute('r', 22 + r * 62); E.rr.setAttribute('stroke', r < .08 ? '#5dff9a' : '#fff6dc'); if (s.r.bombe && fl && this.vor.t < .14) this.hinweis(s, 'JETZT: Leertaste!'); } else E.r.style.opacity = 0; if (s.phase === 'tauch' && s.r.bombe && s.pt > .15) this.hinweis(s, null); if (fl && s.r.bombe && this.vor?.t >= .14) this.hinweis(s, this.fehler(s, this.vor.th) < 14 ? (s.d.k.hocke > .5 ? 'So bleiben! Gleich Leertaste' : 'JETZT hocken (W) und halten') : s.d.k.hocke > .5 ? 'Warte auf Grün …' : 'Noch warten …');
    for (const k of [1, 3]) { const b = s.brett[k].userData.brett; b.rotation.z = s.r && s.r.t === k ? -s.brettA : 0; } if (s.schirm.visible) { s.schirmK = damp(s.schirmK, 1, 5, dt); s.schirm.scale.set(.62 * s.schirmK, .62, .62 * s.schirmK); }
  },

  // --- Kamera -----------------------------------------------------------------------------------------------------------------------------
  kamera(g) {
    const s = g.s, C = s.cam, p = new THREE.Vector3(), l = new THREE.Vector3(), a = new THREE.Vector3(); let vorige = '';
    g.camera((c, dt) => {
      if (!s.R) return; const t = s.t ?? TURM[1], y = s.y - (t.h > 4 ? .2 : 0), ph = s.phase; let f = 48, k = 6; const unter = ph === 'tauch' && s.pt > .13 && s.pt < (s.r.bombe ? .1 : 1.2); if (unter !== s.unterK) { s.unterK = unter; C.hart = true; s.el.unter.style.opacity = unter ? 1 : 0; }
      if (ph === 'stand') { const w = s.pt * .12; p.set(t.x - 5.6 - (t.h > 4 ? .8 : 0) + w * .5, t.h + 2.35, t.z + (t.h > 4 ? 3.9 : 3.4)); l.set(t.x + 2.6, t.h + .35 - t.h * .16, t.z - .7); f = 56; k = 4; if (s.r.bombe) { p.set(t.x - 3.4 - w, t.h + 2.4, t.z + 2.4); l.set(6.2, 0, .6); f = 58; } }
      else if (ph === 'lauf' || ph === 'feder') { p.set(t.x - 1.6, t.h + 1.75, t.z + 5.6); l.set(t.x - .4 - max(0, t.x - s.x) * .35, t.h + .75, t.z); f = 50; k = 7; }
      else if (ph === 'flug') { const o = s.y + 1.35, u = WASSER - .7, h = max(3.4, o - u), d = max(5.8, h * .5 / Math.tan(24 * PI / 180)) + .3; p.set(mix(s.x, 0, .25) + .6, mix(u, o, .52) + .25, s.z + d); l.set(mix(s.x, this.vor?.x ?? s.x, .45) + .35, mix(u, o, .5), s.z); f = 48; k = 9; }
      else if (unter) { p.set(s.x + 2.5, WASSER - 1.75, s.z + 3.7 - s.pt * .5); l.set(s.x, clamp(s.y, WASSER - 2.6, WASSER - .5), s.z); f = 62; k = 7; }
      else if (ph === 'tauch') { if (s.r.bombe) { p.set(-2.2, 2.4, 10.8); l.set(4.4, 2.2 + (s.hoehe ?? 3) * .16, -.6); f = 58; } else { p.set(s.x - .6, 1.2, s.z + 6.4); l.set(s.x + .3, .35, s.z); } k = 3.2; }
      else if (ph === 'jury') { const w = ss(0, 5, s.pt); p.set(4.3 + w * .5, 1.55, mix(1.5, -.5, w)); l.set(10.6, 1.12, .55); f = 47; k = 5; }
      else { const w = s.pt * .06; p.set(-4 + sin(w) * 3, 7.5, 21); l.set(1.5, 2.6, -2); f = 50; k = 1.4; }
      if (ph !== vorige && ((ph === 'stand') || ph === 'jury')) C.hart = true; vorige = ph; const q = C.hart ? 1 : 1 - Math.exp(-k * max(dt, 0)); if (C.hart || dt) { C.p.lerp(p, q); C.l.lerp(l, q); C.f += (f - C.f) * q; C.hart = false; } const o = s.V(C.p.x, C.p.y, C.p.z), z = s.V(C.l.x, C.l.y, C.l.z); c.position.set(o.x, o.y, o.z); c.up.set(0, 1, 0); c.lookAt(a.set(z.x, z.y, z.z)); if (abs(c.fov - C.f) > .03) { c.fov = C.f; c.updateProjectionMatrix(); } c.updateMatrixWorld(); s.wasser.update(min(dt, .05), c); s.gross.update(dt, c);
    });
  },
  schluss(g) {
    const s = g.s, u = s.summe; s.phase = 'ende'; s.pt = 0; s.el.k.style.opacity = 0; s.el.o.style.opacity = 0; this.hinweis(s, null); g.ctx.audio.music?.('festival'); g.sound('applause'); s.stimm = 1; const sp = u >= 320 ? 'Piesteritz hat einen neuen Bademeister der Herzen.' : u >= 250 ? 'Das Wasser hat dich respektiert. Meistens.' : u >= 150 ? 'Solide. Der Bauch auch.' : 'Dabei sein ist alles. Nass sein auch.';
    s.el.e.innerHTML = `<div class="papier" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:27em;padding:1.2em 1.5em"><div class="druck" style="font-size:1.8em;margin-bottom:.4em">Endstand</div>${s.liste.map((d, i) => `<div style="display:flex;gap:.7em;margin:.28em 0"><span class="kapital" style="width:5.4em;padding-top:.25em">${RUNDEN[i].bombe ? 'Finale' : RUNDEN[i].t + ' m'}</span><span style="flex:1">${d.name}</span><b class="ziffern">${zahl(d.punkte)}</b></div>`).join('')}<div class="druck ziffern" style="font-size:2.2em;text-align:right;margin-top:.35em;border-top:.08em solid currentColor;padding-top:.25em">${zahl(u)}</div><p style="margin:.4em 0 0;font-style:italic">${sp}</p></div>`;
  },
  ende(g) { const s = g.s; if (s.pt > 6 || s.pt > 1 && g.input.pressed('jump')) g.finish(s.summe); },
  stop(g) { const s = g.s; g.ctx.audio.music?.(null); g.ctx.player.setVisible?.(true); if (!s.R) return; s.R = null; s.wasser?.weg(); s.gross?.weg(); s.tropfen?.weg(); s.blasen?.weg(); s.gischt?.weg(); for (const o of s.eigen) frei(o); g.s = {}; },
};
const NULL = { x: 0, y: -9, z: 0 }, ZA = new THREE.Vector3(0, 0, 1), P3 = new THREE.Vector3();
