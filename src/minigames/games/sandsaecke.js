// Sandsäcke am Deich: Gewitternacht bei Pratau. Säcke vom Laster fangen, versetzt auf die Krone legen, Menschenkette dirigieren, Lecks stopfen, Pumpen treten, beim Scheitel gegenstemmen.
// Idee je Sekunde: Wohin mit dem nächsten Sack (niedrigste Stelle vor der nächsten Welle oder Leck), und wie viele auf einmal (schwer = langsam und wackelig). Drei Baumstämme treiben mit: Kette hinrufen oder selbst stemmen, beides zugleich geht nicht. Fehler: Gier und Türmchen. Gold: alle Zwerge trocken.
import * as THREE from 'three';
import { t as txt } from '../../core/i18n.js';
import { edition } from '../../core/edition.js';
import { C, HALB, KRONE, FUSS, DREH, ORT, wx, wz, boden, stufe, stamm, stoffe, sackForm, SACK, SACKFARBEN, Saecke, deichNetz, nachbarWall, laster, zelt, zwerg, schaf, schwan, pumpe, schlauch, mast, strahler, kleinkram, box, eins } from '../lib/sandsaecke-bau.js';
import { Wasser, Spritzer } from '../lib/sandsaecke-wasser.js';
import { knoepfe } from '../../ui/touch-spiele.js';

const N = 24, MAXL = 5, B = 2 * HALB / N, LAGE = SACK.h, MAXH = 5, TOL = .28, SCHEITEL = 95, ENDE = 108.5, VOLL = 85;
const LKW = { u: -9.4, v: 17.1 }, ZONE = { u: -.9, v: 16.4, r: 4.3 }, ZELT = { u: 19, v: 18.2 }, PUMPEN = [[-12.4, 13.2], [6.2, 14.4]];
// Wellen: Zeit, Grundhöhe und Buckel (Lagen Sandsäcke), Breite. Buckel wandert, damit man hinschauen muss.
const WELLEN = [[17, .85, .95, 5], [32, 1.05, 1, 5], [47, 1.75, 1.1, 4.5], [62, 1.9, 1.1, 4.5], [77, 2.4, 1.1, 4.5], [SCHEITEL, 2.6, 1.3, 4], [SCHEITEL + 4.6, 2.6, 1.45, 4], [SCHEITEL + 9.2, 2.75, 1.5, 4.5]];
const STAMM = [[2, 8.5], [4, 8.5], [7, 6.6]]; // Baumstamm: mit welcher Welle, wie viele Sekunden vorher angesagt
const PEGEL = [[0, -.8], [17, -.5], [32, -.3], [47, -.08], [62, .12], [77, .3], [SCHEITEL, .42], [ENDE, .42]];
const MURREN = ['Weiterreichen, nicht wiegen!', 'Links, rechts, Sack. Wie Tanzschule.', 'Wer hat eigentlich den Sand bestellt?', 'Ich hab morgen Frühschicht.', 'Der nächste ist bestimmt leichter.', 'War der letzte aus Beton?', 'Nu aber zackig!', 'Mein Rücken lässt grüßen.'];
const klemm = (x, a, b) => x < a ? a : x > b ? b : x, hyp = Math.hypot, r2 = (a, b) => a + Math.random() * (b - a), v3 = new THREE.Vector3(), LICHT = new THREE.Color();
const spalteU = (i, k) => -HALB + (i + .5 + (k % 2 ? .25 : -.25)) * B, lageY = (k) => C + .02 + k * LAGE + .15;

/** Figur im Spielfeld: hält Ort in u/v, dreht sich weich, wählt die Bewegung */
class Figur {
  constructor(s, o, u, v, h = 0) { this.s = s; this.p = s.g.person(o); this.u = u; this.v = v; this.h = this.hz = h; this.y = null; this.tempo = 0; this.an = ''; this.einmal = 0; this.kipp = 0; this.stell(0); }
  stell(dt) { const y = this.y ?? boden(this.s.g.world, this.u, this.v), o = this.p.object3d; let d = this.hz - this.h; d = Math.atan2(Math.sin(d), Math.cos(d)); this.h += d * Math.min(1, dt * 11); o.position.set(wx(this.u, this.v), y, wz(this.u, this.v)); o.rotation.y = this.h + DREH; this.hoehe = y; }
  zu(u, v, tempo, dt) { const du = u - this.u, dv = v - this.v, d = hyp(du, dv); if (d < .06) { this.tempo = 0; return true; } const w = Math.min(d, tempo * dt); this.u += du / d * w; this.v += dv / d * w; if (d > .35) this.hz = Math.atan2(-du, -dv); this.tempo = d > .2 ? tempo : 0; return d - w < .12; }
  spiel(n, o) { if (this.an === n && !o?.once) return; if (o?.once) { this.p.play(n, o); this.einmal = o.sek ?? .7; this.an = ''; } else if (this.einmal <= 0) { this.an = n; this.p.play(n, o); } }
  sag(x, sek = 2.4) { this.p.say(x, sek); }
  bild(dt) { this.einmal -= dt; this.stell(dt); this.p.setSpeed(this.tempo); this.p.update(dt); }
}

export default {
  id: 'sandsaecke', cat: 'elbe', name: { de: 'Sandsäcke am Deich' },
  get desc() { return { de: `${edition.winter ? 'Wintergewitter' : 'Gewitter'} über Pratau, und die Elbe will zum Deichfest. Mauer hochziehen, Lecks stopfen, durchhalten bis zum Scheitel. Hinter dir: ein ${edition.winter ? 'Glühweinzelt' : 'Bierzelt'}, fünf Schafe, sieben Zwerge.` }; },
  how: [{ keys: 'WASD', de: 'Laufen. Am Laster Säcke fangen' }, { keys: 'Leertaste', de: 'Sack legen (grün = fest), Leck stopfen' }, { keys: 'Halten', de: 'Leertaste: gegen die Welle stemmen. Genau zum Aufprall wirkt’s doppelt' }, { keys: 'E', de: 'Menschenkette zu dir rufen' }, { keys: 'Maus / X', de: 'Sack werfen: schnell, aber schlampig' }],
  place: { x: Math.round(wx(-2, 13) * 10) / 10, z: Math.round(wz(-2, 13) * 10) / 10, heading: DREH }, radius: 3,
  score: { unit: { de: 'Punkte' }, better: 'high', medals: [700, 1750, 2250] }, hour: 20.1, weather: 'storm',

  async load(g) {
    const s = g.s, { ctx, world } = g, w = this, q = (x, y, z, geo, stoff, schatten = true) => { const m = new THREE.Mesh(geo, stoff); m.position.set(x, y, z); m.castShadow = schatten; m.receiveShadow = true; s.gruppe.add(m); return m; }; s.g = g; s.fov = ctx.camera.fov;
    s.gruppe = g.add(new THREE.Group()); s.gruppe.position.set(ORT.x, 0, ORT.z); s.gruppe.rotation.y = DREH; s.gruppe.updateMatrixWorld(true);
    const m = s.stoff = stoffe(), y = s.boden = (u, v) => boden(world, u, v), zu = (n) => { let a = n; return () => { a = a * 16807 % 2147483647; return a / 2147483647; }; };
    s.form = sackForm(); s.saecke = new Saecke(460, s.form, m.sack); s.gruppe.add(s.saecke.mesh);
    q(0, 0, 0, deichNetz(world), m.deich, false); q(0, 0, 0, nachbarWall(world, s.saecke, zu(77)), m.bunt);
    q(LKW.u, y(LKW.u, LKW.v), LKW.v, laster(), m.bunt); s.lkwY = y(LKW.u, LKW.v);
    const z = zelt(), zy = y(ZELT.u, ZELT.v), Z = [ZELT.u, zy, ZELT.v]; q(...Z, z.dach, m.zelt); q(...Z, z.mob, m.bunt); s.lampen = q(...Z, z.lampen, m.licht, false); const ba = q(ZELT.u - .2, zy + 2.02, ZELT.v - 3.32, z.banner, m.plane); ba.rotation.y = Math.PI; const bb = q(ZELT.u - 4.62, zy + 2.0, ZELT.v, z.banner.clone().scale(.8, .8, 1), m.plane); bb.rotation.y = -Math.PI / 2; const bc = q(ZELT.u, zy + 2.0, ZELT.v + 3.36, z.banner.clone(), m.plane); bc.rotation.y = 0;
    q(0, 0, 0, kleinkram(y), m.bunt);
    const si = q(16.4, y(16.4, 3.4) + 1.55, 3.4, new THREE.BoxGeometry(1.7, 1.06, .05), m.schild); si.rotation.y = -.25; q(16.4, 0, 3.36, eins([box(.07, 2.2, .07, '#9aa1a6', -.6, y(16.4, 3.4) + .9, -.03), box(.07, 2.2, .07, '#9aa1a6', .6, y(16.4, 3.4) + .9, -.03)]), m.bunt).rotation.y = -.25;
    q(-16.2, y(-16.2, 3.2) + .8, 3.2, new THREE.BoxGeometry(.95, 1.9, .3), m.marken).rotation.y = .3;
    q(14.6, y(14.6, 12.8), 12.8, mast(), m.bunt).rotation.y = .5; q(14.6, y(14.6, 12.8), 12.8, strahler(), m.licht, false).rotation.y = .5;
    const sp = s.spot = new THREE.SpotLight('#ffe6c0', 1500, 90, 1.12, 1, 1.55); sp.position.set(10, C + 13, 21); sp.target.position.set(-1.5, C - 1.6, 5); s.gruppe.add(sp, sp.target);
    // Pumpen
    s.pumpen = PUMPEN.map(([u, v], i) => { const o = q(u, y(u, v), v, pumpe(), m.bunt); q(0, 0, 0, schlauch(world, u, v), m.glanz); return { u, v, y: y(u, v), o, an: true, tritte: 0, rest: i ? 34 : 46, ton: null, puff: 0 }; });
    // Zwerge auf Sockeln: der Reihe nach wird es ihnen zu nass
    const zp = []; for (let i = 0; i < 7; i++) zp.push([8.5 + i * .82, 17.9 - (i % 2) * .85]); s.nullY = Math.min(...zp.map(([u, v]) => y(u, v)), y(ZELT.u - 3, ZELT.v)) - .02;
    const so = []; s.zwerge = zp.map(([u, v], i) => { const grenze = [9, 16, 23, 30, 38, 46, 54][i], gy = Math.max(y(u, v), s.nullY + grenze / 100 - .1), h = gy - y(u, v); if (h > .02) so.push(box(.62, h + .1, .62, i === 6 ? '#b9b2a2' : '#a4765a', u, y(u, v) + h / 2 - .05, v)); const o = q(u, gy, v, zwerg(i), m.glanz); o.rotation.y = Math.PI + (i - 3) * .12; return { o, u, v, y: gy, grenze, st: 'trocken', t: 0 }; }); if (so.length) q(0, 0, 0, eins(so), m.bunt);
    // Schafe
    const sg = schaf(); s.schafe = [[-18.9, 16.4], [-17.2, 17.2], [-18.4, 18.4], [-19.6, 17.4], [-17.3, 19]].map(([u, v], i) => { const o = q(u, y(u, v), v, sg, m.bunt); return { o, u, v, hu: u, hv: v, h: i * 1.7, st: 'koppel', t: r2(0, 3), grenze: 30 + i * 6, phase: i }; });
    s.schwan = q(-30, C, -7, schwan(), m.glanz); s.schwan.rotation.y = -Math.PI / 2; s.treib = [0, 1, 2].map((i) => { const o = q(0, C, 0, i === 1 ? eins([box(1.1, .5, .9, '#a4765a', 0, .1, 0), box(1.2, .08, 1, '#c99a62', 0, .38, 0)]) : eins([box(3.4, .3, .32, '#5c4836', 0, 0, 0), box(.9, .14, .14, '#5c4836', .7, .2, .2, .3, .7, .4)]), m.bunt); return { o, u: -24 + i * 21, d: 9 + i * 6, dreh: i * 2 }; });
    s.stammM = q(0, C, 0, stamm(), m.bunt); s.stammM.visible = false;
    s.wasser = new Wasser(s.gruppe, world, N, ctx); s.spritz = new Spritzer(s.gruppe);
    this.anzeigen(g); this.leute(g); this.neu(g);
    // Bild läuft auch während Karte und Countdown
    g.camera((cam, dt) => w.bild(g, cam, dt)); ctx.player.setVisible?.(false); s.dauer = [g.loop('river', { vol: .5 }), g.loop('wind', { vol: .35 })];
    s.pumpen.forEach((p) => { p.ton = g.loop('dieselleer', { vol: .4, pos: { x: wx(p.u, p.v), y: p.y + .6, z: wz(p.u, p.v) } }); });
  },

  /** Durchsichtige Hilfen im Bild: Geistersack, fehlende Höhe, Landekreise, Zielpfeil, dazu HTML */
  anzeigen(g) {
    const s = g.s, add = (geo, o) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, fog: false, ...o })); m.frustumCulled = false; s.gruppe.add(m); s.klar.push(m.material); return m; }; s.klar = [];
    s.geist = add(s.form, { color: '#7dffa0', opacity: .5 }); s.geist.renderOrder = 6; s.geist.visible = false;
    const p = new Float32Array(N * 18), c = new Float32Array(N * 24), b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(p, 3)); b.setAttribute('color', new THREE.BufferAttribute(c, 4)); s.fehl = add(b, { vertexColors: true, side: THREE.DoubleSide }); s.fehl.renderOrder = 4;
    s.ringe = [0, 1, 2].map(() => { const m = add(new THREE.RingGeometry(.42, .6, 28).rotateX(-Math.PI / 2), { color: edition.winter ? '#f08a00' : '#fff2b0', opacity: .9 }); m.visible = false; return m; });
    s.fuss = add(new THREE.RingGeometry(.44, .54, 32).rotateX(-Math.PI / 2), { color: edition.winter ? '#0f3a38' : '#ffffff', opacity: edition.winter ? .8 : .55, depthTest: false }); s.fuss.renderOrder = 8; s.pfeil = add(new THREE.ConeGeometry(.3, .62, 4).rotateX(Math.PI), { color: edition.winter ? '#f08a00' : '#ffd23e', opacity: .95 }); s.pfeil.renderOrder = 7;
    s.html = g.html(`<style>.sd{font:600 14px/1.3 var(--schrift-text,"Helvetica Neue",Arial,sans-serif);color:#f6efdd}.sd canvas{position:absolute;left:50%;bottom:12px;transform:translateX(-50%);width:min(700px,56vw)}.sd .welr{position:absolute;left:0;right:0;top:92px;text-align:center}.sd .wel{display:inline-block;font:800 24px/1 var(--schrift-plakat,"Arial Narrow",Arial,sans-serif);letter-spacing:.02em;padding:7px 15px 6px;border-radius:4px;background:rgba(12,34,34,.82);white-space:nowrap;opacity:0;transition:opacity .2s,background .15s;font-variant-numeric:tabular-nums}.sd .wel.nah{background:#b5392b;animation:sd-puls .28s infinite alternate}.sd .wel.holz{background:#8a5a22}@keyframes sd-puls{to{transform:scale(1.07)}}.sd.finger canvas{bottom:6px;width:52vw}.sd.finger .hin{bottom:92px;font-size:13px}.sd.finger .welr{top:58px}@media (orientation:portrait){.sd.finger .welr{top:calc(var(--et-oben,132px) + 8px)}}.sd.finger .wel{font-size:18px;padding:5px 11px 4px}.sd .hin{position:absolute;left:50%;bottom:142px;transform:translateX(-50%);background:rgba(12,34,34,.86);padding:7px 14px;border-radius:5px;white-space:nowrap;opacity:0;transition:opacity .2s;box-shadow:0 2px 10px #0006}.sd .hin b{background:#f3ead6;color:#14110f;border-radius:4px;padding:1px 7px;margin-right:7px;font-weight:800}.sd .zahl{position:absolute;left:0;top:0;font:800 20px/1 var(--schrift-plakat,"Arial Narrow",Arial,sans-serif);text-shadow:0 1px 0 #000a,0 0 6px #000a;will-change:transform;white-space:nowrap}.sd .rand{position:absolute;inset:0;opacity:0;box-shadow:inset 0 0 180px 40px #b5392b}.sd .blitz{position:absolute;inset:0;background:#dfe9ff;opacity:0}</style><div class="sd"><div class="rand"></div><div class="blitz"></div><canvas width="1360" height="230"></canvas><div class="welr"><div class="wel"></div></div><div class="hin"></div></div>`);
    const e = s.html.querySelector('.sd'); s.lw = e.querySelector('canvas').getContext('2d'); s.wel = e.querySelector('.wel'); s.sd = e; s.hin = e.querySelector('.hin'); s.rand = e.querySelector('.rand'); s.blitz = e.querySelector('.blitz'); s.zahlen = Array.from({ length: 12 }, () => { const d = document.createElement('div'); d.className = 'zahl'; d.style.opacity = 0; e.append(d); return { d, t: 9 }; });
  },

  leute(g) {
    const s = g.s, st = !!g.opt.story, by = s.lkwY + 1.15;
    s.held = new Figur(s, { seed: 1, outfit: 'regen', winter: false }, -1, 13.4); s.werfer = new Figur(s, { seed: 402, outfit: 'arbeiter', hat: true }, LKW.u + 3.4, LKW.v - .1, -Math.PI / 2); s.werfer.y = by; s.reicher = new Figur(s, { seed: 77, outfit: 'feuerwehr' }, LKW.u - .5, LKW.v - .3, 0); s.reicher.y = by;
    const wer = st ? [['alltag', 22, 'Ich red nicht, ich reiche! Also, ich red auch.'], ['anzug', 33, 'Bei 7,06 stand sie 2002. Weiter!'], ['anzug', 44, 'Das ist ein Maßanzug!'], ['polizei', 66, 'Nach dem Sack gibt es Bockwurst. Dienstlich.'], ['feuerwehr', 71], ['warnweste', 72], ['student', 73]]
      : [['warnweste', 71], ['student', 72], ['luther', 73, 'Hier stehe ich. Nächster Sack, bitte.'], ['oma', 74, 'Ich hab Kohlen geschleppt, Kindchen.'], ['feuerwehr', 75], ['musiker', 76, 'Tuba ist schwerer.'], ['warnweste', 78]];
    s.kette = { f: wer.map(([outfit, seed, spruch], i) => Object.assign(new Figur(s, { outfit, seed, ...(outfit === 'anzug' && seed === 33 ? { female: true } : {}) }, -8 + i, 14 - i * 1.6), { spruch })), hat: wer.map(() => -1), ziel: 0, ende: 0, takt: 0, schlag: 0, warten: 0, laut: 6, gelegt: 0 };
    s.band = [new Figur(s, { outfit: 'musiker', seed: 91 }, ZELT.u + 2.5, ZELT.v + 1.5, Math.PI * .1), new Figur(s, { outfit: 'musiker', seed: 92, female: true }, ZELT.u + 3.6, ZELT.v + 1.5, 0), new Figur(s, { outfit: 'kellner', seed: 93 }, ZELT.u - 2, ZELT.v + 2.6, 0)]; for (const b of s.band.slice(0, 2)) b.y = s.boden(b.u, b.v) + .34; s.band[0].spiel('trumpet'); s.band[1].spiel('guitar');
    s.kaethe = new Figur(s, { outfit: 'oma', seed: 11 }, 4.6, 27, 0); s.alle = [s.held, s.werfer, s.reicher, ...s.kette.f, ...s.band, s.kaethe];
  },

  /** Spielstand auf Anfang */
  neu(g) {
    const s = g.s; Object.assign(s, { t: 0, H: new Int8Array(N), saule: Array.from({ length: N }, () => []), unter: new Float32Array(N), stemm: new Float32Array(N), pegel: -.8, innen: 0, welle: 0, lecks: [], leckIn: 25, fluege: [], liegt: [], last: [], vel: { u: 0, v: 0 }, wob: 0, schwung: { x: 0, z: 0, a: 0, b: 0 }, sturz: 0, reihe: 0, puffer: null, wurfIn: .2, kaffee: 0, kaffeeAn: 0, stemmt: 0, wackel: 0, punkte: 0, aus: 0, spruch: 5, hinweis: '', beben: 0, stat: { gelegt: 0, sauber: 0, gestopft: 0, dicht: 0, gefangen: 0, dachzwerge: 0 }, erst: {}, bandAn: true, verstaerkung: false, kam: null, buckel: [], stamm: null, stammNr: 0, perfekt: 0, welS: null }); s.stat.perfekt = s.stat.fast = s.stat.stamm = 0; if (s.stammM) s.stammM.visible = false;
    let l = -99; for (let i = 0; i < WELLEN.length; i++) { let u; do u = r2(-10, 10); while (Math.abs(u - l) < 5.5); l = u; s.buckel.push(u); }
    const luecke = klemm(Math.round((s.buckel[0] + HALB) / B), 5, N - 6); for (let i = 0; i < N; i++) if (Math.abs(i - luecke) > 3 && (i * 7 + 3) % 5) this.auflegen(s, i, true, 0);
    for (let i = 0; i < 4; i++) { const u = -2.4 + i * 1.05, v = 14.6 + (i % 2) * .7, k = s.saecke.neu(SACKFARBEN[i]); s.saecke.setz(k, u, s.boden(u, v) + .15, v, 0, i * .9, 0); s.liegt.push({ i: k, u, v }); }
    s.kette.ziel = s.buckel[0] > 0 ? -5 : 5; s.kette.ende = s.kette.ziel; this.kettePlatz(s); s.kette.f.forEach((f) => { f.u = f.zu0; f.v = f.zv0; });
  },
  start(g) { const s = g.s; g.ctx.audio.music('tense'); g.hud('innen', { de: 'Hinterland' }, `0 / ${VOLL} cm`); this.pkt(g, 0); s.werfer.sag('Achtung, Sack!', 2); g.ctx.ui.banner?.({ de: 'Der Deich muss halten' }, { de: 'Säcke fangen, hoch zur Krone, Lücken schließen' }, { ms: 2600 }); },

  // ---------------------------------------------------------------- Hilfen
  pkt(g, n, u, y, v, text, farbe) { const s = g.s; s.punkte += n; g.points = s.punkte; g.hud('points', { de: 'Punkte' }, s.punkte); if (u != null) this.zahl(s, text ?? '+' + n, u, y, v, farbe); },
  zahl(s, text, u, y, v, farbe = '#fff3c9', gross = 1) { for (let k = 0; k < 4; k++) { const o = s.zahlen.find((q) => q.t < 1.2 && Math.abs(q.u - u) < 3.4 && Math.abs(q.v - v) < 4 && Math.abs(q.y + q.t * .7 - y) < .75); if (!o) break; y = o.y + o.t * .7 + .8; } const z = s.zahlen.reduce((a, b) => b.t > a.t ? b : a); z.t = 0; z.u = u; z.y = y; z.v = v; z.g = gross; z.d.textContent = text; z.d.style.color = farbe; },
  ton(g, n, u, v, o = {}) { return g.sound(n, { ...o, pos: { x: wx(u, v), y: C, z: wz(u, v) } }); },
  /** Höhe der kommenden Welle über der Krone in Lagen */
  bedarf(s, i, w = s.welle) { const q = WELLEN[Math.min(w, WELLEN.length - 1)], x = (-HALB + (i + .5) * B - s.buckel[Math.min(w, WELLEN.length - 1)]) / q[3]; return q[1] + q[2] * Math.exp(-x * x); },
  auflegen(s, i, sauber, du = 0, idx = -1) {
    const k = s.H[i]; if (k >= MAXH) return false; if (idx < 0) idx = s.saecke.neu(SACKFARBEN[Math.random() * 6 | 0]); const j = (a) => (Math.random() - .5) * a, x = spalteU(i, k) + klemm(du, -.5, .5) * .8, q = { i: idx, sauber, u: x, y: lageY(k) + (sauber ? 0 : .02), v: j(sauber ? .06 : .2), rx: j(.05), ry: j(sauber ? .09 : .55), rz: sauber ? j(.05) : (du > 0 ? -1 : 1) * r2(.06, .2) };
    s.saecke.setz(idx, q.u, q.y, q.v, q.rx, q.ry, q.rz); if (!sauber) s.saecke.farbe(idx, '#b99668'); s.saule[i].push(q); s.H[i]++; s.fehlNeu = true; return q;
  },
  abraeumen(g, i) { const s = g.s, q = s.saule[i].pop(); if (!q) return; s.H[i]--; s.fehlNeu = true; const v = r2(5, 9), u = klemm(q.u + r2(-1, 1), -HALB, HALB); this.flug(s, q.i, [q.u, q.y, q.v], [u, s.boden(u, v) + .15, v], .9, .8, () => { s.saecke.farbe(q.i, '#c8ad80'); s.liegt.push({ i: q.i, u, v }); }); },
  flug(s, i, a, b, T, hoch, fertig, o = {}) { const f = { i, a, b, T, hoch, fertig, t: 0, r: r2(-1, 1), ...o }; s.fluege.push(f); return f; },
  hin(s, taste, text) { const h = text ? (taste ? `<b>${txt(taste)}</b>` : '') + text : ''; if (h === s.hinweis) return; s.hinweis = h; if (h) s.hin.innerHTML = h; s.hin.style.opacity = h ? 1 : 0; },
  /** Blitze etwas dämpfen, damit das Spielfeld lesbar bleibt */
  dimmen(g) { const k = g.ctx.sky; if (k.blitz > .62) k.blitz = .62; },
  blitzen(g, u = r2(-60, 60), d = r2(160, 420)) { const s = g.s, { ctx } = g; if (g.time - (s.letzterBlitz ?? -9) < 2.2) return; s.letzterBlitz = g.time; if (ctx.sky.flash) { ctx.sky.flash(wx(u, -d), wz(u, -d)); this.dimmen(g); } else { g.sound('thunder', { vol: .9 }); s.blitzHell = 1; } },

  // ---------------------------------------------------------------- Ablauf
  update(g, dt) { this.dimmen(g);
    const s = g.s; s.t += dt; s.fehlIn = (s.fehlIn ?? 0) - dt; if (s.aus) return this.ausklang(g, dt);
    this.spieler(g, dt); { const P = g.ctx.player?.pos; if (P) { P.x = wx(s.held.u, s.held.v); P.z = wz(s.held.u, s.held.v); } } this.laster(g, dt); this.fliegen(g, dt); this.ketteLauf(g, dt); this.wellen(g, dt); this.lecks(g, dt); this.hinterland(g, dt); this.schafe(g, dt); this.kaetheLauf(g, dt); this.hinweise(g);
    const rest = SCHEITEL - s.t; g.hud('time', { de: rest > 0 ? 'Scheitel in' : 'Scheitel' }, rest > 0 ? rest.toFixed(rest < 10 ? 1 : 0) + ' s' : 'jetzt!'); g.hud('innen', { de: 'Hinterland' }, `${Math.round(s.innen)} / ${VOLL} cm`);
    if (s.innen >= VOLL) { s.fehlschlag = true; return g.fail({ de: `Das ${edition.winter ? 'Glühweinzelt' : 'Bierzelt'} schwimmt Richtung Dessau. Verletzt ist niemand, nass sind alle. Noch mal, der Deich kennt dich jetzt.` }); }
    if (s.t >= ENDE) { s.aus = .001; this.abrechnung(g); }
  },

  spieler(g, dt) {
    const s = g.s, h = s.held, e = g.input, n = s.last.length; s.sturz -= dt; s.kaffee -= dt; s.perfekt -= dt; s.beben = Math.max(0, s.beben - dt * 1.6);
    let x = e.axis('x'), y = e.axis('y'); const l = hyp(x, y); if (l > 1) { x /= l; y /= l; } const front = s.wasser.u.uFront.value, imAnmarsch = s.wasser.u.uWucht.value > .3 && front < 9, oben = h.v < 2.6, spalte = klemm(Math.floor((h.u + HALB) / B), 0, N - 1);
    // Gegenstemmen: Leertaste halten, wenn die Welle da ist
    s.halt = e.down('jump') ? (s.halt ?? 0) + dt : 0; const stemmt = imAnmarsch && oben && s.sturz <= 0 && s.halt > (n ? .28 : 0); s.stemm.fill(0); if (stemmt) { const br = s.perfekt > 0 ? 4 : 2; for (let i = spalte - br; i <= spalte + br; i++) if (i >= 0 && i < N) s.stemm[i] = 1; h.v += (.62 - h.v) * Math.min(1, dt * 12); h.hz = 0; if (!s.stemmt) this.ton(g, 'thud', h.u, h.v, { vol: .5 }); } s.stemmt = stemmt;
    const lauf = e.down('sprint') && l > .3, hang = h.v > KRONE - .3 && h.v < FUSS, rutscht = hang && !n && y < -.3, tempo = [7.4, 7, 6.6, 6.1, 5.5, 4.9][n] * (lauf ? 1.32 : 1) * (hang ? .88 : 1) * (s.kaffee > 0 ? 1.28 : 1) * (rutscht ? 1.55 : 1) * (oben && n ? 3.4 / [7.4, 7, 6.6, 6.1, 5.5, 4.9][n] : 1), vx = s.sturz > 0 || stemmt ? 0 : x * tempo, vz = s.sturz > 0 || stemmt ? 0 : -y * tempo, k = Math.min(1, dt * (hang ? 8 : 12)), au = (vx - s.vel.u) * k, av = (vz - s.vel.v) * k; s.vel.u += au; s.vel.v += av;
    if (s.sturz > 0 && s.rutsch) { h.v = Math.min(FUSS - .5, h.v + s.rutsch * dt); s.rutsch *= Math.exp(-dt * 1.7); }
    h.u += s.vel.u * dt; h.v += s.vel.v * dt; h.u = klemm(h.u, -HALB - .6, HALB + .6); h.v = klemm(h.v, .62, 21.5);
    for (const [bu, bv, w, d] of [[LKW.u, LKW.v, 4.7, 1.65], [ZELT.u, ZELT.v, 4.9, 3.4], [-18.2, 17.6, 2.7, 2.8], [10.9, 19.6, 3.2, .3], [14.6, 12.8, .9, .9]]) { const du = h.u - bu, dv = h.v - bv, a = w - Math.abs(du), b = d - Math.abs(dv); if (a > 0 && b > 0) if (a < b) h.u += Math.sign(du) * a; else h.v += Math.sign(dv) * b; }
    for (const p of s.pumpen) { const d = hyp(h.u - p.u, h.v - p.v) || .01; if (d < 1.05) { h.u += (h.u - p.u) / d * (1.05 - d); h.v += (h.v - p.v) / d * (1.05 - d); } }
    const v = hyp(s.vel.u, s.vel.v); h.tempo = v < .3 ? 0 : v; if (v > .5 && s.sturz <= 0) h.hz = Math.atan2(-s.vel.u, -s.vel.v); if (v > 3 && (s.tritt = (s.tritt ?? 0) + v * dt) > 2.1) { s.tritt = 0; s.spritz.stoss(4, h.u, h.hoehe + .06, h.v, 1.1, .1, s.innen > 6 && h.v > 13 ? '#a99f86' : '#5d4b34', { dauer: .45, al: .7 }); this.ton(g, 'step', h.u, h.v, { vol: .3 }); }
    // Stapel schwankt mit; zu viel Schwung mit vollen Armen endet im Schlamm
    const w = s.schwung; w.a += (-au * 2.1 - w.x * 70 - w.a * 5) * dt - au * .1; w.b += (-av * 2.1 - w.z * 70 - w.b * 5) * dt - av * .1; w.x = klemm(w.x + w.a * dt * 2.4, -.28, .28); w.z = klemm(w.z + w.b * dt * 2.4, -.28, .28);
    if (n > 1) s.wob += (lauf && v > 3 ? .2 * (n - 1) : -.55) * dt + (hyp(au, av) > .55 && lauf ? .035 * (n - 1) : 0); else s.wob = 0; s.wob = Math.max(0, s.wob); if (s.wob > 1 && s.sturz <= 0) this.stuerzen(g, 'Hoppla!', 2.5);
    if (s.sturz <= 0) { h.spiel(stemmt ? 'push' : n ? 'carry' : rutscht ? 'balance' : 'idle'); if (rutscht && Math.random() < dt * 40) s.spritz.neu(h.u + r2(-.2, .2), h.hoehe + .05, h.v - .2, r2(-1, 1), r2(.8, 2), r2(-1, .5), .11, .5, '#5d4b34', .8); if (rutscht && !s.rutschTon) this.ton(g, 'slip', h.u, h.v, { vol: .35 }); s.rutschTon = rutscht; }
    s.last.forEach((i, j) => { const q = (j + 1) * (j + 1) * .42, wa = s.wob > .45 ? Math.sin(s.t * 17) * (s.wob - .45) * .05 * j : 0; s.saecke.setz(i, h.u - Math.sin(h.h) * .46 + w.x * q * .5 + wa, h.hoehe + (stemmt ? .5 : 1.0) + .16 + j * .272, h.v - Math.cos(h.h) * .46 + w.z * q * .5, w.z * q * .6, h.h, -w.x * q * .6 - wa); });
    // Aufheben: liegende Säcke im Vorbeigehen
    if (s.sturz <= 0 && n < MAXL) for (let i = 0; i < s.liegt.length; i++) { const q = s.liegt[i]; if (hyp(q.u - h.u, q.v - h.v) < .85) { s.liegt.splice(i, 1); this.nehmen(g, q.i); break; } }
    // etwas zu früh gedrückt: der Sack wartet, bis man über der Fuge ist
    if (s.puffer) { const q = this.platz(s, h.u); s.puffer.t -= dt; if (s.sturz > 0 || !n || !oben) s.puffer = null; else if (s.puffer.t < 0 || !q || q.i !== s.puffer.i || Math.abs(q.d) < TOL * .8) { s.puffer = null; return this.legen(g); } }
    if (s.sturz > 0) return; const drueck = e.pressed('jump') || e.pressed('use'), ruf = e.pressed('talk');
    // Schaf wegschieben, Zwerg retten
    for (const a of s.schafe) if (a.st === 'krone' && hyp(a.u - h.u, a.v - h.v) < 1.25) { a.st = 'heim'; this.ton(g, 'baa', a.u, a.v); this.pkt(g, 20, a.u, C + 1.6, a.v, 'Schaf überredet +20'); }
    for (const z of s.zwerge) if (z.st === 'treibt' && hyp(z.u - h.u, z.v - h.v) < 1.3) { z.st = 'fliegt'; z.t = 0; z.a = [z.u, z.y, z.v]; const k2 = s.stat.dachzwerge++; z.b = [LKW.u - 4 + (k2 % 4) * .62, s.lkwY + 3.03, LKW.v - .75 + (k2 / 4 | 0) * .8]; this.ton(g, 'collect', h.u, h.v); this.pkt(g, 30, h.u, h.hoehe + 2.2, h.v, 'Zwerg aufs Dach +30'); }
    if (ruf) this.rufen(g);
    if (e.pressed('fire') && n) return this.werfen(g);
    if (!drueck) return;
    const p = s.pumpen.find((q) => !q.an && hyp(q.u - h.u, q.v - h.v) < 2.2); if (p) return this.treten(g, p);
    const L = s.lecks.filter((q) => q.st === 'offen').sort((a, b) => hyp(a.u - h.u, a.v - h.v) - hyp(b.u - h.u, b.v - h.v))[0], dl = L ? hyp(L.u - h.u, L.v - h.v) : 99;
    if (n && dl < 2.5 && !oben) return this.stopfen(g, L, s.last.pop());
    if (n && oben) { const q = this.platz(s, h.u); if (q && !s.puffer && Math.abs(q.d) >= TOL && q.d * s.vel.u < 0 && Math.abs(s.vel.u) > 1.5) { s.puffer = { i: q.i, t: .15 }; return; } s.puffer = null; return this.legen(g); }
    if (n && dl < 3.4) return this.stopfen(g, L, s.last.pop());
    if (n) return this.werfen(g); g.sound('click', { vol: .4 }); if (oben && !imAnmarsch || dl < 3) this.zahl(s, 'Erst Säcke holen!', h.u, h.hoehe + 2.1, h.v, '#ffd9b0');
  },
  nehmen(g, i, gefangen) { const s = g.s, h = s.held; s.last.push(i); s.wob = Math.max(0, s.wob - .1); this.ton(g, gefangen ? 'pickup' : 'thud', h.u, h.v, { vol: gefangen ? .8 : .5, rate: .9 + s.last.length * .09 }); if (gefangen) { s.stat.gefangen++; this.pkt(g, 3, h.u, h.hoehe + 2.3, h.v, s.last.length === MAXL ? 'Voll! Ab nach oben' : 'Gefangen +3', '#cfeaff'); s.spritz.stoss(5, h.u, h.hoehe + 1.4, h.v, .8, .07, '#d8c49a', { dauer: .4 }); } },
  /** nächster freier Platz unter dem Spieler */
  platz(s, u) { let b = -1, m = 9; const c = Math.floor((u + HALB) / B); for (let i = c - 1; i <= c + 1; i++) if (i >= 0 && i < N && s.H[i] < MAXH) { const d = Math.abs(u - spalteU(i, s.H[i])); if (d < m) { m = d; b = i; } } return b < 0 ? null : { i: b, d: u - spalteU(b, s.H[b]) }; },
  schafAuf(s, i) { const u = -HALB + (i + .5) * B; return s.schafe.find((a) => a.st === 'krone' && Math.abs(a.u - u) < .95); },
  legen(g) {
    const s = g.s, h = s.held, q = this.platz(s, h.u); if (!q) return this.zahl(s, 'Hoch genug!', h.u, C + 2.2, .5, '#ffd9b0'); if (this.schafAuf(s, q.i)) { this.ton(g, 'baa', h.u, 1); return this.zahl(s, 'Das ist ein Schaf, kein Sack.', h.u, C + 2.2, .5, '#ffd9b0'); }
    const idx = s.last.pop(), gut = Math.abs(q.d) < TOL, a = this.auflegen(s, q.i, gut, q.d, idx), ziel = [a.u, a.y, a.v, a.rx, a.ry, a.rz]; s.stat.gelegt++;
    a.neu = this.flug(s, idx, [h.u, h.hoehe + 1.2, h.v - .3], [a.u, a.y, a.v], .16, .25, () => { s.saecke.setz(idx, ...ziel); this.ton(g, 'thud', a.u, 0, { vol: gut ? .9 : .6, rate: gut ? 1.05 : .8 }); s.spritz.stoss(gut ? 9 : 5, a.u, a.y - .05, .35, 1.1, .1, gut ? '#e8d9b4' : '#6f5a3e', { dauer: .45, breit: .8 }); }, { fest: ziel });
    if (gut) { s.reihe++; s.stat.sauber++; const p = 8 + Math.min(s.reihe, 8) * 2; g.sound('tick', { rate: Math.min(2, .9 + s.reihe * .09), vol: .7 }); if (s.reihe % 5 === 0) g.sound('chime', { rate: 1 + s.reihe * .02, vol: .6 }); this.pkt(g, p, a.u, a.y + .7, 0, s.reihe > 1 ? `Im Verband ×${s.reihe}  +${p}` : `Sitzt! +${p}`, s.reihe >= 5 ? '#ffd23e' : '#a9ffb9'); }
    else { s.reihe = 0; this.pkt(g, 3, a.u, a.y + .7, 0, 'Wackelsack +3', '#ffc48a'); }
  },
  werfen(g) {
    const s = g.s, h = s.held, L = s.lecks.filter((q) => q.st === 'offen' && hyp(q.u - h.u, q.v - h.v) < 11).sort((a, b) => hyp(a.u - h.u, a.v - h.v) - hyp(b.u - h.u, b.v - h.v))[0], idx = s.last.pop(); h.spiel('throw', { once: true, sek: .6 }); this.ton(g, 'whoosh', h.u, h.v, { vol: .7 });
    if (L) { h.hz = Math.atan2(-(L.u - h.u), -(L.v - h.v)); return this.flug(s, idx, [h.u, h.hoehe + 1.5, h.v], [L.u, L.y + .2, L.v], .35 + hyp(L.u - h.u, L.v - h.v) * .05, 1.4, () => this.stopfen(g, L, idx, true)); }
    if (h.v < 12.5) { let b = -1, m = -9; const c = Math.floor((h.u + HALB) / B); for (let i = c - 3; i <= c + 3; i++) if (i >= 0 && i < N && s.H[i] < MAXH && !this.schafAuf(s, i)) { const x = this.bedarf(s, i) - s.H[i] - Math.abs(i - c) * .12; if (x > m) { m = x; b = i; } } if (b >= 0) { const u = spalteU(b, s.H[b]); h.hz = Math.atan2(-(u - h.u), h.v); return this.flug(s, idx, [h.u, h.hoehe + 1.5, h.v], [u, lageY(s.H[b]), 0], .4 + h.v * .05, 1.3, () => { if (!this.auflegen(s, b, false, r2(-.4, .4), idx)) return s.liegt.push({ i: idx, u, v: 1.5 }); s.stat.gelegt++; s.reihe = 0; this.ton(g, 'thud', u, 0, { rate: .8 }); s.spritz.stoss(6, u, C + .5, .3, 1.3, .1, '#6f5a3e'); this.pkt(g, 3, u, C + 1.5, 0, 'Wackelsack +3', '#ffc48a'); }); } }
    const u = klemm(h.u - Math.sin(h.h) * 4.5, -HALB, HALB), v = klemm(h.v - Math.cos(h.h) * 4.5, 1.4, 20); this.flug(s, idx, [h.u, h.hoehe + 1.5, h.v], [u, s.boden(u, v) + .15, v], .6, 1, () => { s.liegt.push({ i: idx, u, v }); this.ton(g, 'thud', u, v); });
  },
  stuerzen(g, text, rutsch = 0) {
    const s = g.s, h = s.held; s.sturz = 1.15; s.wob = 0; s.reihe = 0; s.rutsch = rutsch; s.vel.u = s.vel.v = 0; h.spiel('stumble', { once: true, sek: 1.1 }); this.ton(g, 'slip', h.u, h.v); this.ton(g, 'splat', h.u, h.v, { vol: .8 }); s.spritz.stoss(16, h.u, h.hoehe + .2, h.v, 2.4, .16, '#6a5539', { dauer: .8 }); this.zahl(s, text, h.u, h.hoehe + 2, h.v, '#ffb38a', 1.3); s.wackel = Math.max(s.wackel, .3);
    for (const i of s.last.splice(0)) { const u = klemm(h.u + r2(-1.6, 1.6), -HALB, HALB), v = klemm(h.v + r2(-1, 1.6) + rutsch * .5, 1.3, 20), b = s.boden(u, v) + .15; this.flug(s, i, [h.u, h.hoehe + 1.2, h.v], [u, b, v], .5, .7, () => s.liegt.push({ i, u, v })); }
  },
  rufen(g) { const s = g.s, k = s.kette, u = klemm(s.held.u, -HALB + 1.5, HALB - 1.5); s.held.spiel('wave', { once: true, sek: .7 }); g.sound('whistle', { vol: .7 }); s.erst.ruf = true; if (Math.abs(u - k.ziel) < 1.6) return s.kette.f.at(-1).sag('Sind doch schon da!', 1.6); k.ziel = u; k.ende = u; k.lang = 0; this.zahl(s, 'Kette hierher!', s.held.u, s.held.hoehe + 2.2, s.held.v, '#ffd23e', 1.2); k.f[3].sag('Kette, marsch!', 1.6); },
  treten(g, p) { const s = g.s, h = s.held; h.hz = Math.atan2(-(p.u - h.u), -(p.v - h.v)); h.spiel('kick', { once: true, sek: .5 }); this.ton(g, 'clank', p.u, p.v); p.ruck = 1; s.wackel = Math.max(s.wackel, .15); s.spritz.stoss(9, p.u - .45, p.y + 1.35, p.v - .2, .5, .3, '#3a3a3c', { hoch: 1.3, schwer: -.6, dauer: 1.2, al: .6 }); if (++p.tritte < 2) { this.ton(g, 'starter', p.u, p.v); return this.zahl(s, 'Hust … noch mal!', p.u, p.y + 1.9, p.v, '#ffd9b0'); } p.an = true; p.rest = r2(24, 34); p.ton?.setVolume?.(.4); this.pkt(g, 25, p.u, p.y + 2, p.v, 'Läuft! +25', '#a9ffb9'); },

  laster(g, dt) {
    const s = g.s, h = s.held, w = s.werfer, da = hyp(h.u - ZONE.u, h.v - ZONE.v) < 7.4; w.tempo = 0; s.reicher.tempo = 0; const unter = s.fluege.filter((f) => f.fang).length; s.wurfIn -= dt * (s.kaffee > 0 ? 1.3 : 1);
    if (da && s.wurfIn < 0 && s.last.length + unter < MAXL && s.liegt.filter((q) => q.v > 12).length < 7) {
      s.wurfIn = .36; const a = Math.random() * 6.28, r = r2(.5, 1.75), u = klemm(h.u + s.vel.u * .35 + Math.cos(a) * r, ZONE.u - 3, ZONE.u + ZONE.r), v = klemm(h.v + s.vel.v * .35 + Math.sin(a) * r, 13.4, 19), i = s.saecke.neu(SACKFARBEN[Math.random() * 6 | 0]); if (i < 0) return;
      w.spiel('throw', { once: true, sek: .45 }); this.ton(g, 'whoosh', w.u, w.v, { vol: .35, rate: 1.1 }); const ring = s.ringe.find((q) => !q.visible); if (ring) ring.visible = true;
      this.flug(s, i, [w.u + .3, s.lkwY + 2.4, w.v], [u, s.boden(u, v) + .15, v], .78, 1.6, () => { s.liegt.push({ i, u, v }); this.ton(g, 'thud', u, v, { vol: .7 }); s.spritz.stoss(7, u, s.boden(u, v) + .1, v, 1.4, .12, '#6a5539', { dauer: .5 }); }, { fang: true, ring });
    }
  },
  fliegen(g, dt) {
    const s = g.s, h = s.held; for (let k = 0; k < s.fluege.length; k++) {
      const f = s.fluege[k]; f.t += dt; const t = Math.min(1, f.t / f.T), u = f.a[0] + (f.b[0] - f.a[0]) * t, v = f.a[2] + (f.b[2] - f.a[2]) * t, y = f.a[1] + (f.b[1] - f.a[1]) * t + 4 * f.hoch * t * (1 - t);
      if (f.ring) { f.ring.position.set(f.b[0], f.b[1] - .08, f.b[2]); f.ring.scale.setScalar(2.1 - 1.2 * t); }
      if (f.fang && t > .5 && s.sturz <= 0 && s.last.length < MAXL && y < h.hoehe + 2.3 && hyp(u - h.u, v - h.v) < .95) { s.fluege.splice(k--, 1); if (f.ring) f.ring.visible = false; this.nehmen(g, f.i, true); continue; }
      if (t >= 1) { s.fluege.splice(k--, 1); if (f.ring) f.ring.visible = false; if (!f.fest) s.saecke.setz(f.i, u, y, v, 0, f.r * 2 + 2, 0); f.fertig?.(); continue; }
      s.saecke.setz(f.i, u, y, v, f.fest ? f.fest[3] : (1 - t) * t * f.r * 9, f.fest ? f.fest[4] : f.r * 2 + t * 2, f.fest ? f.fest[5] : (1 - t) * t * f.r * 5);
    }
  },

  // ---------------------------------------------------------------- Menschenkette
  kettePlatz(s) { const k = s.kette, n = k.f.length, a = [LKW.u - .4, 14.7], b = [k.ende, .95]; k.f.forEach((f, i) => { const t = i / (n - 1), bogen = Math.sin(t * Math.PI) * .9; f.zu0 = a[0] + (b[0] - a[0]) * t; f.zv0 = a[1] + (b[1] - a[1]) * t + bogen; }); },
  ketteLauf(g, dt) {
    const s = g.s, k = s.kette, n = k.f.length, tau = s.kaffee > 0 ? .5 : .84; let fertig = true;
    // wohin legt der Letzte? niedrigste Stelle rund um den Rufort
    const c = klemm(Math.floor((k.ziel + HALB) / B), 0, N - 1); let b = -1, m = -9; for (let i = Math.max(0, c - 5); i <= Math.min(N - 1, c + 5); i++) { if (s.H[i] >= MAXH || this.schafAuf(s, i)) continue; const x = Math.min(1.2, this.bedarf(s, i) - .15 - s.H[i]) - Math.abs(i - c) * .03 - Math.abs(spalteU(i, s.H[i]) - k.ende) * .035 - (s.held.v < 3.6 && Math.abs(spalteU(i, s.H[i]) - s.held.u) < 2.5 ? 1.2 : 0); if (x > m) { m = x; b = i; } }
    const bed = b < 0 ? 0 : this.bedarf(s, b) - s.H[b]; k.dicht = bed <= .15; if (b >= 0) k.ende += klemm(spalteU(b, s.H[b]) - k.ende, -dt * 3.4, dt * 3.4); this.kettePlatz(s);
    const wellig = s.wasser.u.uWucht.value > .5 && s.wasser.u.uFront.value < 5; for (let i = 0; i < n; i++) { const f = k.f[i], d = hyp(f.zu0 - f.u, f.zv0 - f.v); if (d > .1) f.zu(f.zu0, f.zv0, d > 1.2 ? 5.6 : 3.4, dt); else f.tempo = 0; if (d > 1) fertig = false; const hat = k.hat[i] >= 0; if (d < .5) { const p = hat ? k.f[i + 1] : k.f[i - 1]; f.hz = p ? Math.atan2(-(p.u - f.u), -(p.v - f.v)) : hat ? 0 : Math.atan2(-(LKW.u - f.u), -(LKW.v - f.v)); } f.spiel(hat ? 'carry' : 'idle'); }
    k.bereit = fertig; k.takt += dt; k.wartet = 0;
    for (let i = 0; i < n; i++) if (k.hat[i] >= 0 && !k.flug?.has(k.hat[i])) { const f = k.f[i]; s.saecke.setz(k.hat[i], f.u - Math.sin(f.h) * .44, f.hoehe + 1.12, f.v - Math.cos(f.h) * .44, 0, f.h, 0); }
    if (!fertig || k.takt < tau || wellig) return; k.takt = 0; k.schlag++; k.flug ??= new Set(); const gib = (i, a, e, fn) => { k.flug.add(i); this.flug(s, i, a, e, .3, .22, () => { k.flug.delete(i); fn?.(); }); }, hand = (f) => [f.u - Math.sin(f.h) * .44, f.hoehe + 1.12, f.v - Math.cos(f.h) * .44];
    const L = k.hat[n - 1]; if (L >= 0 && b >= 0 && Math.abs(spalteU(b, s.H[b]) - k.ende) < .4) { const f = k.f[n - 1], A = hand(f); k.hat[n - 1] = -1; const a = this.auflegen(s, b, Math.random() < .88, r2(-.2, .2), L), z = [a.u, a.y, a.v, a.rx, a.ry, a.rz]; gib(L, A, [a.u, a.y, a.v], () => { s.saecke.setz(L, ...z); this.ton(g, 'thud', a.u, 0, { vol: .45 }); s.spritz.stoss(4, a.u, a.y, .35, .8, .08, '#d8c49a', { dauer: .35 }); }); k.gelegt++; this.pkt(g, 2); }
    for (let i = n - 2; i >= 0; i--) if (k.hat[i] >= 0 && k.hat[i + 1] < 0) { const x = k.hat[i]; k.hat[i + 1] = x; k.hat[i] = -1; gib(x, hand(k.f[i]), hand(k.f[i + 1])); }
    if (k.hat[0] < 0 && k.schlag % 2 === 0) { const x = s.saecke.neu(SACKFARBEN[Math.random() * 6 | 0]); if (x >= 0) { k.hat[0] = x; gib(x, [s.reicher.u, s.reicher.hoehe + 1.1, s.reicher.v - .5], hand(k.f[0])); s.reicher.spiel('throw', { once: true, sek: .5 }); } }
    if ((k.laut -= tau) < 0) { k.laut = r2(7, 11); const f = k.dicht ? k.f[n - 1] : k.f[Math.random() * n | 0]; f.sag(k.dicht ? 'Hier ist dicht. Ruf uns woanders hin!' : f.spruch && Math.random() < .6 ? f.spruch : MURREN[Math.random() * MURREN.length | 0], 2.6); }
  },

  // ---------------------------------------------------------------- Wellen
  wellen(g, dt) {
    const s = g.s, u = s.wasser.u; let i = 0; while (i < PEGEL.length - 2 && s.t > PEGEL[i + 1][0]) i++; const [a, A] = PEGEL[i], [b, E] = PEGEL[i + 1]; s.pegel = A + (E - A) * klemm((s.t - a) / (b - a), 0, 1); u.uUnruhe.value = 1 + s.t / 70;
    const w = WELLEN[s.welle]; s.unter.fill(0); this.stammLauf(g, dt); s.bricht = Math.max(0, (s.bricht ?? 0) - dt);
    if (w) {
      const r = w[0] - s.t, vor = s.welle > 5 ? 3.1 : 5.6, fin = s.welle >= 5;
      if (r < vor + .05 && !s.rollt) { s.rollt = true; s.schau = [.5, .7, .8, .95, 1.05, 1.7, 1.8, 2.1][s.welle]; u.uZiel.value.set(C + w[1] * LAGE, w[2] * LAGE, s.buckel[s.welle], w[3]); u.uZiel2.value.set(0, 0, 5, 0);
        if (s.welle < 5) g.sound('horn', { vol: .35, rate: .7 }); if (fin || s.welle % 2) this.blitzen(g, s.buckel[s.welle] + r2(-20, 20)); g.ctx.audio.play('wind', { vol: .7 }); }
      if (s.rollt && !s.traf) { const p = 1 - r / vor; u.uFront.value = Math.max(0, r / vor * (vor * 11)); u.uWucht.value = stufe(0, .25, p); u.uSchau.value = s.schau; u.uSaum.value = stufe(0, 14, u.uFront.value); s.wackel = Math.max(s.wackel, p * p * (fin ? .22 : .12)); if (r <= 0) this.aufprall(g, w, fin); }
      else if (s.traf) { s.nach -= dt; const f = klemm(s.nach / 1.7, 0, 1); u.uWucht.value = f; u.uFront.value = 0; if (s.nach < 0) { s.traf = s.rollt = false; u.uWucht.value = 0; this.welleVorbei(g, fin); s.welle++; } }
      if (s.traf) for (let c = 0; c < N; c++) { const e = Math.max((this.bedarf(s, c) * u.uWucht.value) - s.H[c] - s.stemm[c] - (s.hilf?.[c] ?? 0) - .15, 0); if (e > 0) s.unter[c] = Math.min(1.6, e + .25); }
      if (s.t > SCHEITEL - 13 && !s.erst.scheitel) { s.erst.scheitel = true; g.ctx.ui.banner?.({ de: 'Der Scheitel kommt' }, { de: 'Drei Wellen noch. Alle an die Mauer!' }, { ms: 2400 }); g.sound('siren', { vol: .4 }); g.ctx.audio.music('race'); this.blitzen(g); }
    }
    // steht der Pegel höher als die Mauer, läuft es dauernd
    for (let c = 0; c < N; c++) { const e = s.pegel / LAGE - s.H[c] - .1; if (e > 0) s.unter[c] = Math.max(s.unter[c], Math.min(1.2, .22 + e * .6)); }
    if (s.nass > 0 && (s.nass -= dt) <= 0) for (const f of s.kette.f) f.nass = false;
  },
  aufprall(g, w, fin) {
    const s = g.s, h = s.held; s.traf = true; s.nach = 1.9; s.wackel = fin ? 1 : .6; s.bricht = 1; g.sound('crash', { vol: fin ? .8 : .5, rate: .6 }); g.sound('splash', { vol: 1, rate: .6 }); g.sound('thunder', { vol: fin ? .8 : .3 }); let ueber = 0, weg = 0; s.hilf = new Float32Array(N); if (s.stamm?.w === s.welle && s.stamm.st === 'kommt') this.stammTrifft(g);
    if (s.stemmt && s.halt < (s.last.length ? .85 : .6)) { s.perfekt = 2; s.stat.perfekt++; const c = klemm(Math.floor((h.u + HALB) / B), 0, N - 1); for (let i = c - 4; i <= c + 4; i++) if (i >= 0 && i < N) s.stemm[i] = 1; }
    if (fin) { const c = Math.floor((s.kette.ende + HALB) / B); for (let i = c - 3; i <= c + 3; i++) if (i >= 0 && i < N) s.hilf[i] = .9; } // beim Scheitel stemmt sich auch die Kette dagegen
    for (let i = 0; i < N; i++) { const p = this.bedarf(s, i), top = s.saule[i].at(-1), u = -HALB + (i + .5) * B, halt = s.stemm[i] + s.hilf[i]; let e = p - s.H[i] - halt - .15; if (top && !top.sauber && p > s.H[i] - .8 && !halt && Math.random() < .55) { this.abraeumen(g, i); weg++; e++; } if (e > 0) ueber++;
      const n = e > 0 ? 9 : 5; for (let k = 0; k < n; k++) s.spritz.neu(u + r2(-.6, .6), C + Math.max(p, s.H[i]) * LAGE + .1, r2(-.4, .1), r2(-1, 1), r2(2.4, 5.4) * (fin ? 1.3 : 1), r2(.2, e > 0 ? 4.6 : 2.4), r2(.12, .32), r2(.6, 1.2), Math.random() < .5 ? '#e4e0d2' : '#b7ad92', .75); }
    s.ueber = ueber; const c = klemm(Math.floor((h.u + HALB) / B), 0, N - 1), tief = this.bedarf(s, c) - s.H[c] - s.stemm[c] - s.hilf[c] - .15;
    if (h.v < 2.8 && tief > .15) { this.stuerzen(g, 'Platsch!', 7.5); g.sound('splash', { vol: 1 }); } else if (s.stemmt) { let r = 0; for (let i = 0; i < N; i++) if (s.stemm[i] && this.bedarf(s, i) - s.H[i] - .15 > 0) r++; const P = s.perfekt > 0; if (P) { this.pkt(g, 20 + 18 * r, h.u, C + 2.3, h.v, `Auf den Punkt! +${20 + 18 * r}`, '#ffd23e'); g.sound('chime', { vol: .7 }); s.spritz.stoss(22, h.u, C + 1.1, 0, 3, .2, '#f4f0e2', { dauer: .8, breit: 5 }); if (!s.lupe) { g.ctx.time.scale = .4; s.lupe = .3; } } else if (r) this.pkt(g, 12 * r, h.u, C + 2.3, h.v, `Gestemmt! +${12 * r}`, '#ffd23e'); }
    if (weg) this.zahl(s, weg === 1 ? 'Ein Wackelsack ist weg!' : `${weg} Wackelsäcke weg!`, h.u, C + 3, 0, '#ffb38a', 1.2); if (fin) { g.ctx.time.scale = .35; s.lupe = .5; this.blitzen(g, s.buckel[s.welle], 90); }
    for (const f of s.kette.f.slice(-2)) f.spiel('push');
  },
  welleVorbei(g) { const s = g.s, q = 1 - s.ueber / N, n = Math.round(q * q * 70 / 5) * 5; if (!s.ueber) { s.stat.dicht++; this.pkt(g, 120, s.held.u, C + 3.2, 0, 'Alles dicht! +120', '#ffd23e'); g.sound('cheer', { vol: .7 }); for (const f of s.kette.f) f.spiel('cheer', { once: true, sek: 1 }); } else if (s.ueber < 4) { s.stat.fast++; this.pkt(g, 80, s.held.u, C + 3.2, 0, s.ueber === 1 ? 'Nur eine Lücke! +80' : `Nur ${s.ueber} Lücken! +80`, '#ffd23e'); g.sound('success', { vol: .6 }); } else if (n) this.pkt(g, n, s.held.u, C + 3, 0, `${Math.round(q * 100)} % gehalten +${n}`); if (s.ueber > 8 && !s.erst.viel) { s.erst.viel = true; s.kette.f[4].sag('Da vorn ist es zu niedrig! Ruf uns hin!', 3); } },

  // ---------------------------------------------------------------- Baumstamm: treibt mit der Welle an, schlägt ein Loch, wenn dort keiner stemmt
  stammLauf(g, dt) {
    const s = g.s, S = STAMM[s.stammNr], M = s.stammM; if (S && !s.stamm && s.t > WELLEN[S[0]][0] - S[1]) {
      s.stammNr++; let u, n = 0; do u = r2(-10.5, 10.5); while (n++ < 40 && Math.abs(u - s.buckel[S[0]]) < 7.5); s.stamm = { u, w: S[0], um: WELLEN[S[0]][0], st: 'kommt', d: 50, t: 0, rot: r2(-.25, .25) }; M.visible = true; M.scale.setScalar(S[0] > 5 ? 1.35 : 1); g.marker('stamm', { x: wx(u, 0), y: C + 2.6, z: wz(u, 0), label: { de: 'Baumstamm' }, color: '#8a5a22' }); g.sound('horn', { vol: .5, rate: 1.1 }); this.ton(g, 'stone', u, -8, { vol: .7, rate: .6 }); s.kette.f[4].sag(S[0] > 5 ? 'Da kommt eine halbe Eiche!' : s.stammNr > 1 ? 'Noch ein Baum!' : 'Baum! Da kommt ein Baum!', 3);
    }
    const T = s.stamm; if (!T) return; T.t += dt; const r = T.um - s.t; if (T.st === 'kommt') T.d = Math.max(.7, .7 + r * 5.2); else { T.d += dt * (T.st === 'ab' ? 5.5 : 2.2); T.u += dt * 1.4; T.rot += dt * (T.st === 'ab' ? 1.6 : .4); if (T.d > 24) { s.stamm = null; M.visible = false; return; } }
    M.position.set(T.u, s.wasser.hoehe(T.u, T.d) + .12, -T.d); M.rotation.set(Math.sin(T.t * 1.7) * .25 + (T.st === 'ab' ? T.t : 0), T.rot, Math.sin(T.t * 1.3) * .09); if (T.st === 'kommt' && Math.random() < dt * 30) s.spritz.neu(T.u + r2(-2, 2), M.position.y + .2, -T.d - .4, r2(-.5, .5), r2(1, 2.4), r2(-.5, .8), r2(.1, .24), .6, '#e4e0d2', .7);
  },
  stammTrifft(g) {
    const s = g.s, T = s.stamm, c = klemm(Math.floor((T.u + HALB) / B), 1, N - 2), ich = s.stemmt && Math.abs(s.held.u - T.u) < 3.2, kette = Math.abs(s.kette.ende - T.u) < 4.2; g.marker('stamm', null); this.ton(g, 'crash', T.u, 0, { vol: .9, rate: .8 }); this.ton(g, 'thud', T.u, 0, { vol: 1, rate: .5 }); s.wackel = 1; s.spritz.stoss(26, T.u, C + .9, -.2, 3.4, .22, '#e4e0d2', { dauer: 1, breit: 3.5 });
    if (ich || kette) { T.st = 'ab'; s.stat.stamm++; const p = ich ? 80 : 60; this.pkt(g, p, T.u, C + 2.9, 0, ich ? `Baum abgewehrt! +${p}` : `Die Kette hält den Baum! +${p}`, '#a9ffb9'); g.sound('success', { vol: .7 }); for (let i = c - 1; i <= c + 1; i++) s.hilf[i] = 1; if (!ich) for (const f of s.kette.f.slice(-3)) f.spiel('push'); return; }
    T.st = 'weg'; for (const i of [c, c - 1, c + 1, c, c]) this.abraeumen(g, i); s.spritz.stoss(20, T.u, C + .6, .4, 2.6, .16, '#c8ad80', { dauer: .8, breit: 2 }); this.zahl(s, 'Loch in der Mauer!', T.u, C + 2.9, 0, '#ff8a6a', 1.4); 
  },

  // ---------------------------------------------------------------- Lecks, Hinterland, Pumpen
  lecks(g, dt) {
    const s = g.s; s.leckIn -= dt; if (s.leckIn < 0 && s.t < SCHEITEL - 1.5) { s.leckIn = Math.max(7, 13.5 - s.t * .065) * r2(.85, 1.2); const frei = [0, 1, 2, 3].filter((k) => !s.lecks.some((q) => q.k === k)); if (frei.length > 1) { let u, v, n = 0; do { u = r2(-12, 12); v = r2(6.6, 10); } while (n++ < 20 && (s.lecks.some((q) => Math.abs(q.u - u) < 5) || Math.abs(u - s.held.u) < 3)); const L = { k: frei[0], u, v, y: s.boden(u, v), st: 'offen', g: .25, alt: 0, voll: 0, idx: [] }; s.lecks.push(L); s.wasser.leck(L.k, u, v - .2); this.ton(g, 'spray', u, v, { vol: .9 }); this.ton(g, 'plop', u, v, { vol: 1, rate: .6 }); this.zahl(s, 'Leck!', u, L.y + 1.8, v, '#ff8a6a', 1.5); g.marker('leck' + L.k, { x: wx(u, v), y: L.y + 1, z: wz(u, v), label: { de: 'Leck' }, color: '#d8452e' }); if (!s.erst.leck) { s.erst.leck = true; s.kette.f[1].sag('Da drückt es durch!', 2.4); } } }
    s.leckFluss = 0; for (let j = 0; j < s.lecks.length; j++) {
      const L = s.lecks[j]; L.alt += dt; if (L.st === 'offen') {
        L.g = Math.min(1, L.g + dt / 17); s.leckFluss += .18 + .62 * L.g; if (Math.random() < dt * (45 + 40 * L.g)) s.spritz.neu(L.u + r2(-.12, .12), L.y + .12, L.v - .1, r2(-.7, .7), r2(1.6, 3) * (.6 + L.g * .7), r2(1.2, 2.7) * (.6 + L.g * .6), r2(.1, .24), r2(.5, .9), Math.random() < .6 ? '#cfc7ae' : '#8f8060', .8);
        if (L.g >= 1 && (L.rutsch = (L.rutsch ?? 0) + dt) > 7) { L.rutsch = 0; const c = klemm(Math.floor((L.u + HALB) / B), 0, N - 1); if (s.H[c]) { this.abraeumen(g, c); this.zahl(s, 'Die Mauer sackt!', L.u, C + 1.6, 0, '#ff8a6a', 1.2); this.ton(g, 'stone', L.u, 0); } }
      } else if (L.alt > 6) { s.lecks.splice(j--, 1); }
      s.wasser.u.uFl.value[N + L.k] += ((L.st === 'offen' ? .45 + .5 * L.g : 0) - s.wasser.u.uFl.value[N + L.k]) * Math.min(1, dt * 3);
    }
  },
  stopfen(g, L, idx, geworfen) {
    const s = g.s, n = L.idx.length; if (L.st !== 'offen') { const u = L.u + r2(-1, 1), v = L.v + 1; s.saecke.setz(idx, u, s.boden(u, v) + .15, v); return s.liegt.push({ i: idx, u, v }); }
    L.idx.push(idx); const u = L.u + [-.32, .36, 0, .1][n % 4], v = L.v + [.1, .16, 0, .3][n % 4], y = L.y + .12 + (n > 1 ? .26 : 0), ry = [.2, -.3, 1.45, .4][n % 4]; if (geworfen) s.saecke.setz(idx, u, y, v, .32, ry, 0); else this.flug(s, idx, [s.held.u, s.held.hoehe + 1.2, s.held.v], [u, y, v], .16, .2, () => s.saecke.setz(idx, u, y, v, .32, ry, 0), { fest: [0, 0, 0, .32, ry, 0] });
    this.ton(g, 'splat', L.u, L.v, { vol: .8 }); this.ton(g, 'thud', L.u, L.v); s.spritz.stoss(14, L.u, L.y + .25, L.v, 2.2, .16, '#b7ad92', { dauer: .6 }); L.brauch ??= L.g > .62 ? 3 : 2; L.g = Math.max(.2, L.g - .28); const brauch = L.brauch;
    if (L.idx.length < brauch) return this.pkt(g, 5, L.u, L.y + 1.5, L.v, `Noch ${brauch - L.idx.length}!`, '#ffd9b0'); L.st = 'zu'; L.alt = 0; s.stat.gestopft++; g.marker('leck' + L.k, null); const p = L.brauch < 3 ? 80 : 60; this.pkt(g, p, L.u, L.y + 1.7, L.v, `Dicht! +${p}`, '#a9ffb9'); g.sound('success', { vol: .5 }); s.held.spiel('cheer', { once: true, sek: .5 });
  },
  hinterland(g, dt) {
    const s = g.s, fl = s.wasser.u.uFl.value, tp = s.wasser.u.uTop.value; let zu = 0; for (let i = 0; i < N; i++) { zu += s.unter[i]; fl[i] += (Math.min(1, s.unter[i]) - fl[i]) * Math.min(1, dt * (s.unter[i] > fl[i] ? 9 : 2.2)); tp[i] = C + s.H[i] * LAGE; }
    s.zufluss = (zu * .125 + s.leckFluss) * (1 - .55 * stufe(56, 80, s.innen)); /* je voller die Senke, desto breiter läuft es aus */ let ab = s.verstaerkung ? .5 : 0; if (s.innen > 50 && !s.verstaerkung) this.verstaerkung(g); for (const p of s.pumpen) {
      p.ruck = Math.max(0, (p.ruck ?? 0) - dt * 3); if (p.an) { ab += .42; p.rest -= dt; p.o.position.y = p.y + Math.abs(Math.sin(s.t * 31)) * .012; if ((p.puff -= dt) < 0) { p.puff = .12; const hust = p.rest < 3.5; s.spritz.neu(p.u - .45, p.y + 1.35, p.v - .2, r2(-.2, .2), 1.5, r2(-.3, .1), .16, 1.1, hust ? '#2b2b2d' : '#8d9092', hust ? .7 : .3, -.5); s.spritz.neu(p.u + .75 + r2(-.1, .1), C + .95, -1.35, r2(-.4, .4), .2, r2(-3.4, -2.2), .2, .5, '#d8d4c4', .8); } if (p.rest < 0) { p.an = false; p.tritte = 0; p.ton?.setVolume?.(0); this.ton(g, 'clank', p.u, p.v); this.zahl(s, 'Pumpe streikt!', p.u, p.y + 2, p.v, '#ff8a6a', 1.3); } } else if (Math.random() < dt * 4) s.spritz.neu(p.u - .3, p.y + 1, p.v, r2(-.2, .2), .9, 0, .2, 1.3, '#55585c', .5, -.3);
      g.marker('pumpe' + p.u, p.an ? null : { x: wx(p.u, p.v), y: p.y + 1.2, z: wz(p.u, p.v), label: { de: 'Pumpe treten' }, color: '#d9a441' }); p.o.rotation.z = Math.sin(s.t * 40) * .06 * p.ruck; }
    s.innen = Math.max(0, s.innen + (s.zufluss - ab * (s.innen > 0 ? 1 : 0)) * dt); s.zufluss -= ab;
    const wy = s.nullY + s.innen / 100; for (const z of s.zwerge) {
      if (z.st === 'trocken' && s.innen > z.grenze) { z.st = 'treibt'; z.t = 0; z.dr = r2(-.4, .4); this.ton(g, 'bubble', z.u, z.v); this.ton(g, 'plop', z.u, z.v); this.zahl(s, 'Zwerg über Bord!', z.u, z.y + 1.6, z.v, '#ff8a6a', 1.2); if (!s.erst.zwerg) { s.erst.zwerg = true; g.toast({ de: 'Treibende Zwerge kannst du einsammeln: einfach reinlaufen.' }); } }
      else if (z.st === 'treibt') { z.t += dt; const k = stufe(0, .8, z.t); z.u = klemm(z.u + Math.sin(z.t * .3 + z.dr * 9) * .35 * dt - .12 * dt, -3, 13.6); z.v = klemm(z.v - .16 * dt, 14.9, 19); z.y += (Math.max(wy - .02, s.boden(z.u, z.v)) + .1 + Math.sin(z.t * 2.3) * .035 - z.y) * Math.min(1, dt * 5); z.o.position.set(z.u, z.y, z.v); z.o.rotation.set(-1.35 * k, Math.PI + z.dr + z.t * .3, Math.sin(z.t * 1.9) * .1, 'YXZ'); }
      else if (z.st === 'fliegt') { z.t += dt * 1.25; const t = Math.min(1, z.t), a = z.a, b = z.b; z.o.position.set(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + 9 * t * (1 - t), a[2] + (b[2] - a[2]) * t); z.o.rotation.set(-t * 6.283, Math.PI, 0); if (t >= 1) { z.st = 'dach'; z.o.rotation.set(0, Math.PI + r2(-.3, .3), 0); this.ton(g, 'thud', b[0], b[2], { vol: .5 }); } } }
    const an = s.innen < 60; if (an !== s.bandAn) { s.bandAn = an; s.lampen.visible = an; s.band.slice(0, 2).forEach((b, i) => { b.an = ''; b.spiel(an ? ['trumpet', 'guitar'][i] : 'sad'); }); if (!an) { s.band[2].sag(edition.winter ? 'Der Glühwein wird verdünnt!' : 'Das Bier wird verdünnt!', 3); g.sound('zap', { vol: .5 }); } }
    s.rand.style.opacity = klemm((s.innen - 50) / 30, 0, 1) * (.55 + .3 * Math.sin(s.t * 6));
  },

  /** Rettungsring, einmal je Spiel: die Feuerwehr dichtet die Lecks und bringt eine große Pumpe */
  verstaerkung(g) { const s = g.s; s.verstaerkung = true; g.sound('siren', { vol: .6 }); g.ctx.ui.banner?.({ de: 'Verstärkung!' }, { de: 'Die Feuerwehr dichtet die Lecks und pumpt mit' }, { ms: 2400 }); for (const L of s.lecks) if (L.st === 'offen') { L.st = 'zu'; L.alt = 0; g.marker('leck' + L.k, null); for (let n = L.idx.length; n < 3; n++) { const i = s.saecke.neu(SACKFARBEN[n]); L.idx.push(i); s.saecke.setz(i, L.u + [-.32, .36, 0][n], L.y + .12 + (n > 1 ? .26 : 0), L.v + [.1, .16, 0][n], .32, [.2, -.3, 1.45][n], 0); } } for (const p of s.pumpen) if (!p.an) { p.an = true; p.rest = 26; p.ton?.setVolume?.(.4); } s.leckIn = Math.max(s.leckIn, 9); },

  schafe(g, dt) {
    const s = g.s; s.schafIn = (s.schafIn ?? 27) - dt; if (s.schafIn < 0 && s.t < SCHEITEL - 6) { s.schafIn = r2(13, 19); const a = s.schafe.find((q) => q.st === 'koppel'); if (a) { a.st = 'lauf'; a.zu = klemm(s.buckel[s.welle] + r2(-3, 3), -11, 11); this.ton(g, 'baa', a.u, a.v); if (!s.erst.schaf) { s.erst.schaf = true; s.kette.f[5].sag('Schaf auf dem Deich! Schieb es runter!', 3); } } }
    for (const a of s.schafe) {
      a.t += dt; let z = null, tempo = 4.6; if (s.innen > a.grenze && a.st !== 'nass') { if (a.st !== 'krone') { a.st = 'nass'; this.ton(g, 'baa', a.u, a.v, { rate: 1.2 }); this.zahl(s, 'Schaf hat nasse Füße', a.u, a.o.position.y + 1.6, a.v, '#ffb38a'); } }
      if (a.st === 'lauf') { z = [a.zu, 1.05]; if (hyp(a.u - z[0], a.v - z[1]) < .3) { a.st = 'krone'; a.t = 0; a.h = Math.PI * (.9 + a.phase * .3); } } else if (a.st === 'krone') { if (a.t > 13) a.st = 'heim'; } else if (a.st === 'heim') { z = [a.hu, a.hv]; tempo = 6; if (hyp(a.u - z[0], a.v - z[1]) < .3) a.st = 'koppel'; } else if (a.st === 'nass') { z = [-17.6 + a.phase * .9, 8.6 - (a.phase % 2) * 1.2]; tempo = 3.4; }
      let hop = 0, d = 0; if (z && (d = hyp(z[0] - a.u, z[1] - a.v)) > .2) { const du = z[0] - a.u, dv = z[1] - a.v; a.u += du / d * tempo * dt; a.v += dv / d * tempo * dt; a.h = Math.atan2(-du, -dv); hop = Math.abs(Math.sin(a.t * 11)) * .22; }
      const y = s.boden(a.u, a.v), kau = z && d > .2 ? 0 : Math.max(0, Math.sin(a.t * .5 + a.phase * 2)) * .1; a.o.position.set(a.u, y + hop, a.v); let q = a.h - a.o.rotation.y; q = Math.atan2(Math.sin(q), Math.cos(q)); a.o.rotation.y += q * Math.min(1, dt * 9); a.o.rotation.x = hop * .5 - kau;
    }
  },
  kaetheLauf(g, dt) {
    const s = g.s, k = s.kaethe, h = s.held; if (!s.kaffeeDa && (s.t > 41 && s.kaffeeAn === 0 || s.t > 80 && s.kaffeeAn === 1)) { s.kaffeeDa = true; s.kaffeeAn++; s.kaffeeT = 0; }
    if (s.kaffeeDa) { s.kaffeeT += dt; if (k.zu(4.9, 17.2, 2.6, dt)) { k.hz = Math.PI * .15; if (!s.rief) { s.rief = true; k.sag('Kaffee! Von 1986, aber stark!', 4); g.marker('kaffee', { x: wx(k.u, k.v), y: k.hoehe + 2, z: wz(k.u, k.v), label: { de: 'Käthes Kaffee' }, color: '#8a5a34' }); } } if (hyp(h.u - k.u, h.v - k.v) < 1.7) { s.kaffee = 13; s.kaffeeDa = s.rief = false; g.marker('kaffee', null); g.sound('gulp', { vol: .9 }); g.sound('levelup', { vol: .6 }); this.pkt(g, 20, h.u, h.hoehe + 2.4, h.v, 'Koffein! Alle schneller', '#ffd23e'); k.spiel('cheer', { once: true, sek: 1 }); } else if (s.kaffeeT > 22) { s.kaffeeDa = s.rief = false; g.marker('kaffee', null); } }
    else k.zu(4.6, 27, 2.6, dt); if (s.kaffee > 0 && Math.random() < dt * 14) s.spritz.neu(h.u + r2(-.3, .3), h.hoehe + r2(.2, 1.6), h.v, 0, .8, 0, .1, .6, '#ffd23e', .8, 0);
  },

  /** Beschriftung einer Taste; am Handy heißt sie wie der Knopf im Bild */
  taste(g, a) { if (g.ctx.touch?.on) { const k = knoepfe(g.spec)?.find(([x]) => x === a); if (k) return k[1]; } return g.input.label(a); },
  hinweise(g) {
    const s = g.s, h = s.held, n = s.last.length, e = g.input, L = s.lecks.find((q) => q.st === 'offen'), p = s.pumpen.find((q) => !q.an && hyp(q.u - h.u, q.v - h.v) < 2.2), da = s.wasser.u.uWucht.value > .3 && s.wasser.u.uFront.value < 26 && !s.traf; let ziel = null;
    const T = s.stamm?.st === 'kommt' && s.stamm.um - s.t > 1.2 && s.stammNr < 3 ? s.stamm : null; if (p) this.hin(s, this.taste(g, 'jump'), 'Pumpe treten'); else if (da && h.v < 4) this.hin(s, this.taste(g, 'jump'), s.stat.perfekt ? 'halten: gegenstemmen!' : 'gegenstemmen! Am besten genau zum Aufprall'); else if (T && Math.abs(s.kette.ende - T.u) > 4.2) this.hin(s, Math.abs(h.u - T.u) < 3.5 ? this.taste(g, 'talk') : '', Math.abs(h.u - T.u) < 3.5 ? 'Kette hierher rufen, die hält den Baum' : 'Baumstamm! Hin da, Kette rufen oder selbst stemmen'); else if (n && L && h.v < 2.6 && s.stat.gestopft < 1 && s.stat.gelegt > 1) this.hin(s, this.taste(g, 'fire'), 'Leck! Sack hinwerfen'); else if (n && L && hyp(L.u - h.u, L.v - h.v) < 2.5) this.hin(s, this.taste(g, 'jump'), 'Leck stopfen'); else if (n && h.v < 2.6 && s.stat.gelegt < 8) this.hin(s, this.taste(g, 'jump'), 'Sack legen, wenn er grün ist'); else if (!n && s.stat.gefangen < 3 && s.t < 14) this.hin(s, '', 'Lauf in die Kreise und fang die Säcke'); else if (n >= 3 && s.stat.gelegt < 4) this.hin(s, '', 'Hoch zur Krone, wo es rot leuchtet'); else if (s.t > 19 && !s.erst.ruf && s.t < 45) this.hin(s, this.taste(g, 'talk'), 'Kette an deine Stelle rufen'); else if (n && L && s.stat.gestopft < 1) this.hin(s, this.taste(g, 'fire'), 'Sack aufs Leck werfen'); else this.hin(s);
    if (!n) ziel = hyp(h.u - ZONE.u, h.v - ZONE.v) > 5 ? [ZONE.u, s.boden(ZONE.u, ZONE.v) + 2.6, ZONE.v] : null; else if (L) ziel = [L.u, L.y + 1.9, L.v]; else { let b = -1, m = .15; for (let i = 0; i < N; i++) { const x = this.bedarf(s, i) - s.H[i] - Math.abs(-HALB + (i + .5) * B - h.u) * .04; if (x > m) { m = x; b = i; } } if (b >= 0) ziel = [-HALB + (b + .5) * B, C + this.bedarf(s, b) * LAGE + 1.2, 0]; }
    s.zielP = ziel; const gb = h.v < 2.7 && n && s.sturz <= 0 && !s.stemmt ? this.platz(s, h.u) : null; s.geist.visible = !!gb; if (gb) { const k = s.H[gb.i], gut = Math.abs(gb.d) < TOL; s.geist.position.set(spalteU(gb.i, k), lageY(k), 0); s.geist.material.color.set(gut ? '#6bff95' : '#ffb35c'); s.geist.material.opacity = gut ? .72 : .34; s.geist.scale.setScalar(gut ? 1.04 : .98); }
  },

  abrechnung(g) {
    const s = g.s, tr = s.zwerge.filter((z) => z.st === 'trocken').length, da = s.zwerge.filter((z) => z.st === 'dach' || z.st === 'fliegt').length, sf = s.schafe.filter((a) => a.st !== 'nass').length, zelt = s.innen < 60, p = tr * 40 + da * 15 + sf * 30 + (zelt ? 150 : 0); s.punkte += p; g.points = s.punkte; g.hud('points', { de: 'Punkte' }, s.punkte); g.hud('time', null, null);
    s.bilanz = `${tr + da} von 7 Zwergen, ${sf} von 5 Schafen trocken. ${edition.winter ? 'Der Glühwein' : 'Das Bier'} ${zelt ? 'auch' : 'leider nicht'}.`; g.ctx.ui.banner?.({ de: 'Der Deich hält!' }, { de: s.bilanz }, { ms: 4200 }); g.ctx.audio.music(null); g.sound('fanfare', { vol: .8 }); g.sound('applause', { vol: .7 }); g.sound('churchbell', { vol: .3 }); g.ctx.sky.setWeather('cloudy', 5); this.hin(s); s.geist.visible = s.pfeil.visible = false; s.last.splice(0).forEach((i) => s.saecke.weg(i)); for (const f of s.fluege.splice(0)) { if (f.ring) f.ring.visible = false; f.fertig?.(); }
    for (const f of [...s.kette.f, s.held, s.werfer, s.reicher, ...s.band, s.kaethe]) { f.tempo = 0; f.hz = f === s.werfer || f === s.reicher ? f.hz : Math.PI; f.einmal = 0; f.spiel('cheer'); } s.kette.f[2].sag(g.opt.story ? 'Mein Anzug ist hin. War es wert.' : 'Er hält. Amen und Feierabend.', 4); s.kette.hat.forEach((i, k) => { if (i >= 0) s.saecke.weg(i); s.kette.hat[k] = -1; });
  },
  ausklang(g, dt) { const s = g.s; s.aus += dt; s.pegel -= dt * .09; s.unter.fill(0); s.leckFluss = 0; const fl = s.wasser.u.uFl.value; for (let i = 0; i < fl.length; i++) fl[i] *= Math.exp(-dt * 1.4); s.wasser.u.uWucht.value *= Math.exp(-dt * 1.5); s.wasser.u.uUnruhe.value += (1 - s.wasser.u.uUnruhe.value) * dt; s.innen = Math.max(0, s.innen - dt * 1.5); s.held.tempo = 0; if (s.aus > 4.4) g.finish(s.punkte, { text: { de: s.bilanz } }); },

  // ---------------------------------------------------------------- Bild
  bild(g, cam, dt) {
    const s = g.s, h = s.held, real = g.ctx.time.real ?? .016; if (!s.saecke) return; s.uhr = (s.uhr ?? 0) + dt;
    if (s.lupe > 0 && (s.lupe -= real) <= 0 || !g.running && s.lupe) { g.ctx.time.scale = 1; s.lupe = 0; }
    // Kamera: von der Landseite über die Krone aufs Wasser; vor dem Start eine langsame Fahrt
    const vor = !g.running && !s.aus && !s.fehlschlag && s.t === 0, k = s.kam ??= { u: -4, v: 0, vor: 1 }; k.vor += ((vor ? 1 : 0) - k.vor) * Math.min(1, real * (vor ? 9 : 3.4)); k.u += (h.u - k.u) * Math.min(1, real * 4.2); k.v += (h.v - k.v) * Math.min(1, real * 3.4); const a = s.uhr * .12, e = k.vor, aus = s.aus ? stufe(0, 4, s.aus) : 0, mix = (x, y) => x + (y - x) * e; s.wackel = Math.max(0, s.wackel - real * 1.5); const q = s.wackel * s.wackel * .55, z = s.uhr * 47;
    const cu = mix(k.u * .8, 6 * Math.sin(a)), cv = mix(16.6 + k.v * .7 + aus * 5, 25), cy = mix(C + 8.1 - k.v * .1 + aus * 3, C + 5.5); v3.set(cu + Math.sin(z) * q, cy + Math.sin(z * 1.31) * q, cv).applyMatrix4(s.gruppe.matrixWorld); cam.position.copy(v3); v3.set(mix(k.u * .88, 3 * Math.sin(a)) + Math.sin(z * .83) * q, C + mix(-.2 - k.v * .19, -.6), mix(k.v * .6 - .6, 2)).applyMatrix4(s.gruppe.matrixWorld); cam.lookAt(v3); if (cam.fov !== 50) { cam.fov = 50; cam.updateProjectionMatrix(); }
    for (const f of s.alle) f.bild(dt); const w = s.wasser; w.update(dt, C + s.pegel, s.nullY + s.innen / 100 - (s.innen <= 0 ? .4 : 0)); s.saecke.mesh.instanceMatrix.needsUpdate = true;
    const S = s.schwan, su = ((s.uhr * .55 + 26) % 56) - 28, wy = w.hoehe(su, 6.5); S.position.set(su, wy - .03, -6.5); S.rotation.z = Math.sin(s.uhr * 1.3) * .07; for (const o of s.treib) { o.u += dt * (.9 + o.d * .02); if (o.u > 34) o.u = -34; o.o.position.set(o.u, w.hoehe(o.u, o.d) - .02, -o.d); o.o.rotation.set(Math.sin(s.uhr * 1.1 + o.d) * .08, o.dreh + s.uhr * .05, Math.sin(s.uhr * .9 + o.d) * .1); }
    if (Math.random() < dt * 22) { const u = r2(-HALB, HALB); s.spritz.neu(u, w.hoehe(u, .2) + .05, -.25, r2(-.4, .4), r2(.6, 1.9), r2(-.2, .5), r2(.06, .16), .5, '#d9d6c8', .6); }
    const hemi = g.ctx.sky.hemi; if (hemi) LICHT.copy(hemi.color).multiplyScalar(.42 * hemi.intensity); else LICHT.setScalar(.8); LICHT.r += .17; LICHT.g += .18; LICHT.b += .19; s.spritz.update(dt, LICHT, g.ctx.renderer.domElement.height / 2 / Math.tan(cam.fov * Math.PI / 360));
    s.fuss.position.set(h.u, h.hoehe + .06, h.v); s.fuss.visible = g.running && !s.aus; s.pfeil.visible = g.running && !!s.zielP && !s.aus; if (s.pfeil.visible) { const p = s.zielP; s.pfeil.position.set(p[0], p[1] + Math.abs(Math.sin(s.uhr * 4)) * .35, p[2]); s.pfeil.rotation.y = s.uhr * 2.4; }
    this.fehlstellen(s); s.blitzHell = Math.max(0, (s.blitzHell ?? 0) - real * 3); s.blitz.style.opacity = s.blitzHell * .4; const W = innerWidth, Hh = innerHeight; for (const n of s.zahlen) { if (n.t > 1.5) { if (n.d.style.opacity !== '0') n.d.style.opacity = 0; continue; } n.t += real; const oben = performance.now() < (g.ctx.ui._bannerBis ?? 0) ? Hh * .4 : 132; v3.set(n.u, n.y + n.t * .7, n.v).applyMatrix4(s.gruppe.matrixWorld).project(cam); const g2 = n.g * (n.t < .14 ? .6 + n.t * 4.3 : 1.2 - Math.min(.2, (n.t - .14) * 1.2)); n.d.style.transform = `translate(${klemm((v3.x * .5 + .5) * W, 110, W - 110)}px,${klemm((.5 - v3.y * .5) * Hh, oben, Hh - 205)}px) translate(-50%,-50%) scale(${g2})`; n.d.style.opacity = n.t > 1.05 ? Math.max(0, 1 - (n.t - 1.05) * 2.3) : 1; }
    if ((s.maltIn = (s.maltIn ?? 0) - real) < 0) { s.maltIn = .07; this.profil(g); }
  },
  /** rote Flächen über der Mauer: so viel fehlt bis zur nächsten Welle */
  fehlstellen(s) {
    const p = s.fehl.geometry.attributes.position, c = s.fehl.geometry.attributes.color, an = s.aus ? 0 : s.welle < WELLEN.length ? 1 : 0, nah = s.rollt && !s.traf, puls = nah ? .5 + .3 * Math.sin(s.uhr * 14) : .34 + .08 * Math.sin(s.uhr * 3); for (let i = 0; i < N; i++) {
      const b = this.bedarf(s, i), H = s.H[i] + (s.stemm[i] || 0), f = an && b - H > .15, u0 = -HALB + i * B + .03, u1 = u0 + B - .06, y0 = C + .04 + s.H[i] * LAGE, y1 = f ? C + .04 + b * LAGE : y0, k = i * 6; [[u0, y0], [u1, y0], [u1, y1], [u0, y0], [u1, y1], [u0, y1]].forEach(([u, y], j) => { p.setXYZ(k + j, u, y, .02); const o = j === 2 || j > 3; c.setXYZW(k + j, 1, o ? .42 : .2, o ? .22 : .1, f ? puls * (o ? 1.35 : .55) : 0); }); }
    p.needsUpdate = c.needsUpdate = true;
  },
  /** Leiste unten: Deich im Schnitt, kommende Welle, Lecks, Kette, Pegel im Hinterland */
  profil(g) {
    const s = g.s, c = s.lw, W = 1360, H = 230, F = !!g.ctx.touch?.on; if (F !== s.fingerS) { s.fingerS = F; s.sd.classList.toggle('finger', F); } this.ansage(g); c.clearRect(0, 0, W, H); if (!g.running && !s.aus) return; c.fillStyle = 'rgba(12,34,34,.84)'; c.beginPath(); c.roundRect(0, 0, W, H, 14); c.fill();
    const x0 = 22, bw = 39.5, y0 = 172, lh = 23, X = (u) => x0 + (u + HALB) / B * bw, PY = (l) => y0 - l * lh, w = s.wasser.u.uWucht.value, vorn = s.rollt; c.fillStyle = '#6b5a3c'; c.fillRect(x0 - 8, y0, bw * N + 16, 26); c.fillStyle = '#4f6a35'; c.fillRect(x0 - 8, y0, bw * N + 16, 6);
    if (s.pegel > 0) { c.fillStyle = 'rgba(96,142,158,.55)'; c.fillRect(x0 - 8, PY(s.pegel / LAGE), bw * N + 16, s.pegel / LAGE * lh); }
    for (let i = 0; i < N; i++) { const x = x0 + i * bw, b = this.bedarf(s, i), f = b - s.H[i] - s.stemm[i]; if (f > .15 && s.welle < WELLEN.length) { c.fillStyle = `rgba(226,70,48,${vorn ? .6 + .3 * Math.sin(s.uhr * 14) : .5})`; c.fillRect(x + 1, PY(b), bw - 2, (b - s.H[i]) * lh); } for (let k = 0; k < s.H[i]; k++) { const q = s.saule[i][k]; c.fillStyle = q?.sauber === false ? '#c98a4b' : k % 2 ? '#d9c496' : '#e8d6ae'; c.beginPath(); c.roundRect(x + 1.5, PY(k + 1) + 1.5, bw - 3, lh - 3, 6); c.fill(); } if (s.stemm[i]) { c.fillStyle = '#ffd23e'; c.fillRect(x + 2, PY(s.H[i] + 1) + 2, bw - 4, 4); } }
    if (s.welle < WELLEN.length) { c.strokeStyle = '#bfeaff'; c.lineWidth = 4; c.setLineDash([12, 8]); c.lineDashOffset = -s.uhr * 26; c.beginPath(); for (let i = 0; i < N; i++) c.lineTo(x0 + (i + .5) * bw, PY(this.bedarf(s, i))); c.stroke(); c.setLineDash([]); }
    for (const L of s.lecks) if (L.st === 'offen') { c.fillStyle = Math.sin(s.uhr * 9) > -.3 ? '#ff6a4a' : '#ffb09a'; const x = X(L.u); c.beginPath(); c.moveTo(x, y0 + 8); c.quadraticCurveTo(x + 15, y0 + 30, x, y0 + 36); c.quadraticCurveTo(x - 15, y0 + 30, x, y0 + 8); c.fill(); } for (const a of s.schafe) if (a.st === 'krone') { c.fillStyle = '#fff'; c.beginPath(); c.ellipse(X(a.u), PY(s.H[klemm(Math.floor((a.u + HALB) / B), 0, N - 1)]) - 12, 14, 10, 0, 0, 7); c.fill(); c.fillStyle = '#2b2420'; c.beginPath(); c.ellipse(X(a.u) + 13, PY(s.H[klemm(Math.floor((a.u + HALB) / B), 0, N - 1)]) - 15, 6, 6, 0, 0, 7); c.fill(); }
    c.fillStyle = '#ffd23e'; const kx = X(s.kette.ziel); c.fillRect(kx - 1.5, 14, 3, 30); c.beginPath(); c.moveTo(kx, 14); c.lineTo(kx + 26, 22); c.lineTo(kx, 30); c.fill(); c.fillStyle = '#fff'; const hx = X(s.held.u); c.beginPath(); c.moveTo(hx, y0 + 30); c.lineTo(hx + 13, y0 + 50); c.lineTo(hx - 13, y0 + 50); c.fill();
    const T = s.stamm; if (T?.st === 'kommt') { const r = Math.max(0, T.um - s.t), i = klemm(Math.floor((T.u + HALB) / B), 0, N - 1), x = X(T.u), y = PY(s.H[i]) - 16 - r * 9; c.save(); c.translate(x, Math.max(16, y)); c.rotate(T.rot + Math.sin(s.uhr * 5) * .08); c.fillStyle = '#8a5a22'; c.strokeStyle = '#ffd9a0'; c.lineWidth = 3; c.beginPath(); c.roundRect(-52, -11, 104, 22, 10); c.fill(); c.stroke(); c.restore(); }
    // Hinterland als Glas mit Marken
    const gx = 1016, gw = 84, gy = 26, gh = 178, L = (cm) => gy + gh * (1 - Math.min(1, cm / VOLL)); c.fillStyle = 'rgba(243,234,214,.12)'; c.fillRect(gx, gy, gw, gh); c.fillStyle = s.innen > 45 ? '#d8663f' : '#7fb3c4'; c.fillRect(gx, L(s.innen), gw, gy + gh - L(s.innen)); c.strokeStyle = '#f3ead6'; c.lineWidth = 3; c.strokeRect(gx, gy, gw, gh); c.textAlign = 'left'; c.font = `600 ${F ? 36 : 29}px "Avenir Next Condensed","Avenir Next","Arial Narrow",Arial,sans-serif`; const tr = s.zwerge.filter((z) => z.st !== 'treibt').length, sf = s.schafe.filter((a) => a.st !== 'nass').length;
    for (const [cm, t, ok] of [[60, s.bandAn ? 'Zelt trocken' : 'Zelt nass', s.bandAn], [38, `Schafe ${sf} / 5`, sf === 5], [16, `Zwerge ${tr} / 7`, tr === 7]]) { c.strokeStyle = 'rgba(243,234,214,.6)'; c.lineWidth = 2; c.beginPath(); c.moveTo(gx + gw - 18, L(cm)); c.lineTo(gx + gw + 12, L(cm)); c.stroke(); c.fillStyle = ok ? '#f3ead6' : '#ffb09a'; c.fillText(t, gx + gw + 20, L(cm) + 10); }
    if ((s.zufluss ?? 0) > .15) { c.fillStyle = '#ffb09a'; c.beginPath(); c.moveTo(gx + 42, 34); c.lineTo(gx + 56, 56); c.lineTo(gx + 28, 56); c.fill(); }
  },

  /** Ansage oben: welche Welle, wie lange noch, oder ein Baum */
  ansage(g) {
    const s = g.s, w = WELLEN[s.welle], r = w ? w[0] - s.t : 9, T = s.stamm?.st === 'kommt' && s.stamm.w === s.welle; const text = !g.running || s.aus || !w ? '' : s.traf ? 'Festhalten!' : `${T ? 'Baumstamm mit ' : ''}${s.welle > 4 ? 'Scheitelwelle ' + (s.welle - 4) + ' von 3' : 'Welle ' + (s.welle + 1)} in ${Math.max(0, r).toFixed(0)} s`, art = 'wel' + (r < 3 && r > 0 || s.traf ? ' nah' : T ? ' holz' : ''); if (text !== s.welS) { s.welS = text; if (text) s.wel.textContent = text; s.wel.style.opacity = text ? 1 : 0; } if (art !== s.welA) { s.welA = art; s.wel.className = art; }
  },

  stop(g) {
    const s = g.s, { ctx } = g; ctx.audio.music(null); ctx.time.scale = 1; ctx.player.setVisible?.(true); g.camera(null); if (s.fov) { ctx.camera.fov = s.fov; ctx.camera.updateProjectionMatrix(); }
    s.wasser?.weg(); s.spritz?.weg(); s.stoff?.weg(); s.saecke?.mesh.dispose(); s.klar?.forEach((m) => m.dispose()); s.spot?.dispose?.(); s.saecke = null;
  },
};
