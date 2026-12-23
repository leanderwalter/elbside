// Rasenmähen im Arthur-Lambert-Stadion. In 110 Sekunden ist Anpfiff, und das Grünflächenamt hat mitten auf dem Platz ein Blumenbild bestellt.
// Die Entscheidung je Sekunde: wie eng fahre ich an der letzten Bahn? Zu eng = Überlappung, die Kombo fällt. Zu weit = Haarbüschel. Wenden geht nur im Drift schnell genug.
// Koordinaten: (u, v) auf dem Platz, u längs, v quer; Gruppe `platz` dreht sie in die Welt. Kurs h wie im Bauplan: vorwärts = (-sin h, -cos h).
import * as THREE from 'three';
import { Feld, CELL, FW, FH } from '../lib/rasen-feld.js';
import { MOTIVE } from '../lib/rasen-motive.js';
import { maeher, maulwurf, regner, kanister, baelle, tor, liege, harke, bande } from '../lib/rasen-bau.js';
import { edition } from '../../core/edition.js';
import { Partikel, Rufe, clamp, mix, ss, damp, wrap, frei } from '../lib/rasen-werkzeug.js';

const ORT = { x: 124, z: 227.65, rot: -.2181 }, CR = Math.cos(ORT.rot), SR = Math.sin(ORT.rot), ZEIT = 110, HB = 1.5, { sin, cos, abs, hypot, max, min, PI, random, sign } = Math;
const welt = (u, v) => ({ x: ORT.x + u * CR + v * SR, z: ORT.z - u * SR + v * CR }), START = { u: -FW / 2 - 3.4, v: -FH / 2 + 1.55, h: -PI / 2 }, WS = welt(START.u, START.v);
const RING = 2, REGNER = [[-19, -15.5], [-20, 14.5], [19.5, 14.5], [-1, -17], [2, 17]], WART = { u: 19.5, v: -11.5 }, TORU = FW / 2 + 3.5, RANDU = FW / 2 + 6, RANDV = FH / 2 + 6;
const SPRUCH = {
  maul: ['Ey! Wohngebiet!', 'Hier gilt Tempo 30!', 'Ich zahle Grundsteuer!', 'Rücksichtslos!', 'Das melde ich dem Umweltamt!'], blume: ['Der gehört zum Bild!', 'Ratsbeschluss!', 'Das war Kunst!', 'Nicht die Blümchen!'],
  wart: ['Wer hat dir den Schlüssel gegeben?!', 'Runter von MEINEM Rasen!', 'Den hab ich gekämmt!', 'Bleib stehen, du Rasenrowdy!'], tor: ['TOOOR!', 'Unhaltbar!', 'Drin ist drin!'],
};
const wahl = (l) => l[random() * l.length | 0], ABZUG = 8; // Punkte je m² geköpfter Blumen

export default {
  id: 'rasen', cat: 'sport', name: { de: 'Mäh, Luther, mäh' }, get desc() { return { de: `Gleich ist Anpfiff, und der Rasen steht kniehoch.${edition.winter ? ' Im Dezember. Das war die neue Rasenheizung.' : ''} Mäh alles ab, nur nicht das Blumenbild: Das hat der Stadtrat beschlossen.` }; },
  how: [{ keys: 'W A S D', de: 'Fahren und lenken' }, { keys: 'Leertaste', de: 'Drift: am Bahnende halten und herumreißen' }, { keys: 'Shift', de: 'Mähwerk anheben (über Blumen fahren)' }, { keys: 'Bahn an Bahn', de: 'Frischer Schnitt hält die Kombo' }],
  place: { ...WS, heading: START.h + ORT.rot }, radius: 3.4, score: { unit: { de: 'Punkte' }, better: 'high', medals: [3700, 10500, 13000] }, hour: 15, weather: 'clear', countdown: true,

  async load(g) {
    const s = g.s, { ctx } = g, w = ctx.world, G = s.G = new THREE.Group(); G.position.set(ORT.x, 0, ORT.z); G.rotation.y = ORT.rot; g.add(G); s.eigen = [];
    s.y = (u, v) => { const p = welt(u, v); return w.height(p.x, p.z) + .06; }; s.V = (u, y, v) => { const p = welt(u, v); return { x: p.x, y, z: p.z }; };
    for (const u of [-28, -14, 0, 14, 28]) for (const v of [-15, 0, 15]) { const p = welt(u, v), f = ctx.vegetation?.clear?.(p.x, p.z, 10.5); if (f) g.off.push(f); } // Wildwuchs vom Platz
    const letzte = ctx.save.get('rasen.motiv', -1), nr = ctx.query.has('motiv') ? +ctx.query.get('motiv') : (letzte + 1) % MOTIVE.length; ctx.save.set('rasen.motiv', nr); s.motiv = MOTIVE[nr];
    s.feld = new Feld({ rot: ORT.rot, hoehe: s.y, motiv: s.motiv, quality: ctx.quality, zufall: () => g.rnd() }); G.add(s.feld.group);
    const eig = (o) => { s.eigen.push(o); G.add(o); return o; };
    // Im Winter taut die Rasenheizung den Platz bis hinter die Bande: Schnitt und Blumenbild müssen zu sehen sein
    if (edition.winter) { const y = s.y(0, 0), auf = ctx.innen?.add?.({ x: ORT.x, z: ORT.z, w: 2 * RANDU + 4.4, d: 2 * RANDV + 4.4, rot: ORT.rot, y0: y - 3, y1: y + 9, offen: true }); if (typeof auf === 'function') g.off.push(auf); }
    // Mäher und Fahrer
    s.m = maeher(); eig(s.m.group); s.fahrer = g.person({ ...(ctx.player.look ?? { seed: 1, outfit: 'alltag' }), lod: false }); s.m.group.add(s.fahrer.object3d); s.fahrer.object3d.position.set(0, .6, s.m.sitz.z); s.fahrer.play('drive', { seat: s.m.sitz.y - .6, wheelY: 1.26 - .6, wheelZ: -.6, wheelR: .17 }); ctx.player.setVisible?.(false);
    // Tore, Bande
    s.tore = [-1, 1].map((k) => { const t = tor(5.4, 2.1); t.position.set(k * TORU, s.y(k * TORU, 0), 0); t.rotation.y = k * PI / 2; return eig(t); });
    const B = []; for (let i = -5; i <= 5; i++) { B.push({ x: i * 5.9, z: -RANDV - 1.4, rot: 0 }); if (abs(i) < 5) B.push({ x: i * 5.9 + 2, z: RANDV + 1.4, rot: PI }); } for (const k of [-1, 1]) for (let i = -1; i <= 1; i++) B.push({ x: k * (RANDU + 1.4), z: i * 6.4, rot: -k * PI / 2 }); eig(bande(B.map((b) => ({ ...b, y: s.y(b.x, b.z) - .06 }))));
    // Regner, Kanister, Bälle, Maulwürfe, Liegestuhl
    s.regner = REGNER.map(([u, v], i) => { const o = eig(regner()); o.position.set(u, s.y(u, v) - .8, v); return { u, v, o, y: s.y(u, v), a: i * 1.3, an: 0, auf: 0, bruch: 0 }; });
    s.kan = eig(kanister()); s.kan.visible = false; s.bk = baelle(); s.baelle = [];
    for (let i = 0, n = 0; i < 400 && n < 7; i++) { const u = g.rnd(-FW / 2 + 3, FW / 2 - 3), v = g.rnd(-FH / 2 + 2.5, FH / 2 - 2.5); if (s.feld.abstand(u, v) < 1.5 || hypot(u - WART.u, v - WART.v) < 4 || s.baelle.some((b) => hypot(b.u - u, b.v - v) < 7) || REGNER.some((r) => hypot(r[0] - u, r[1] - v) < 1.5)) continue; const m = s.bk.mach(n); G.add(m); m.position.set(u, s.y(u, v) + .2, v); m.rotation.set(random() * 6, random() * 6, 0); s.baelle.push({ u, v, y: s.y(u, v) + .2, vu: 0, vv: 0, vy: 0, m, neu: true }); n++; }
    s.maul = Array.from({ length: 5 }, () => { const o = maulwurf(); eig(o.group); o.group.visible = false; return { ...o, an: false }; });
    const wy = s.y(WART.u, WART.v); s.liege = eig(liege()); s.liege.position.set(WART.u, wy, WART.v); s.liege.rotation.y = 2.4;
    s.wart = g.person({ seed: 517, outfit: 'arbeiter', age: 'alt', hat: 'schieber', beard: 'schnauz', fat: .8 }); G.add(s.wart.object3d); s.harke = harke(); s.eigen.push(s.harke); this.schlafen(s);
    // Zaungäste
    const P = (o, u, v, h, a) => { const p = g.person(o); G.add(p.object3d); p.object3d.position.set(u, s.y(u, v) - .06, v); p.object3d.rotation.y = h; if (a) p.play(a); return p; };
    s.schiri = P({ seed: 90, outfit: 'sport', color: '#1a1a1c', hat: false }, -4, FH / 2 + 3.4, 0, 'arms'); s.amt = P({ seed: 41, outfit: 'anzug', female: true, glasses: true, color: '#3f7d58' }, -9, -FH / 2 - 3.4, PI, 'hips');
    s.spieler = [P({ seed: 7, outfit: 'sport', color: '#2f8f4e' }, 6, FH / 2 + 3.6, .3, 'balance'), P({ seed: 19, outfit: 'sport', color: '#2f8f4e' }, 8.6, FH / 2 + 3.2, -.2, 'dance')]; s.gaeste = [s.schiri, s.amt, ...s.spieler];
    // Teilchen, Zahlen, Anzeige
    s.gras = new Partikel(620, new THREE.TetrahedronGeometry(1).scale(.42, 1.35, .3), new THREE.MeshLambertMaterial(), (x, z) => s.bodenY ?? -99); s.wasser = new Partikel(520, new THREE.SphereGeometry(1, 6, 4), new THREE.MeshStandardMaterial({ color: '#dff2fa', roughness: .1, transparent: true, opacity: .75 })); G.add(s.gras.m, s.wasser.m); s.rufe = new Rufe(g); s.bodenY = s.y(0, 0);
    this.anzeige(g); Object.assign(s, { u: START.u, v: START.v, h: START.h, vu: 0, vv: 0, w: 0, lk: 0, hy: 0, vy: 0, heb: 0, tank: 1, mult: 1, kt: 0, km: 0, frisch: 0, p: 0, drift: 0, boost: 0, nassT: 0, stoss: 0, laerm: 0, wachT: 0, phase: 'start', rollA: 0, maulT: 7, welle: 0, funde: 0, tore_: 0, aus: 0, kante: 0, blumT: 0, nick: 0, hist: [] });
    s.motor = ctx.audio.engine?.('tractor'); s.motor?.setVolume?.(.55); ctx.audio.register?.('rasen_schnitt', schnittTon); s.schnitt = g.loop('rasen_schnitt', { vol: 0 });
    this.stelle(s); this.karte(g); this.kamera(g, true);
  },

  start(g) {
    const s = g.s; s.phase = 'spiel'; g.timer(ZEIT, () => this.schluss(g)); g.ctx.audio.music?.('race'); g.sound('whistle'); this.hud(g);
    g.ctx.ui.banner({ de: `${s.motiv.id === 'l' ? 'Das L' : s.motiv.id === 'schloss' ? 'Kirche' : 'Schwan'} stehen lassen!` }, { de: `Alles andere muss ab. Anpfiff in ${ZEIT} Sekunden` }, { ms: 2400 }); s.amt.say(`Der ${s.motiv.id === 'l' ? 'Buchstabe' : s.motiv.id === 'schloss' ? 'Turm' : 'Schwan'} bleibt stehen! Ratsbeschluss!`, 3.5);
  },

  anzeige(g) {
    const s = g.s, k = s.motiv, fing = !!g.ctx.touch?.on; const d = g.html(`<style>.els-karte,.els-ort{display:none!important}@keyframes ra-puls{to{transform:scale(1.13)}}</style><div style="position:absolute;${fing ? 'left:1em;top:1em;width:11em' : 'right:1.4em;bottom:1.4em;width:16.6em'};padding:.55em .6em .5em;color:var(--tinte,#14110f)" class="papier"><div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:.3em"><b class="druck" style="font-size:1.05em">Vorlage: ${k.name}</b><span data-f class="ziffern" style="font-weight:700;font-size:.9em"></span></div><canvas width="360" height="256" style="width:100%;display:block;border-radius:.15em"></canvas></div>
      <div style="position:absolute;left:50%;bottom:1.5em;transform:translateX(-50%);display:flex;gap:1.1em;align-items:center" ><div class="platte" style="padding:.5em .8em;display:flex;align-items:center;gap:.6em"><span class="kapital">Tank</span><div style="width:8em;height:.62em;background:#0006;border-radius:.3em;overflow:hidden"><i data-t style="display:block;height:100%;width:100%;transform-origin:left;background:#8fc46b"></i></div></div>
      <div style="position:relative;width:5em;height:5em"><svg viewBox="0 0 100 100" style="position:absolute;inset:0;transform:rotate(-90deg)"><circle cx="50" cy="50" r="42" fill="#0f2f2ee0" stroke="#0006" stroke-width="10"/><circle data-r cx="50" cy="50" r="42" fill="none" stroke="#f4c531" stroke-width="10" stroke-dasharray="264" stroke-dashoffset="264" stroke-linecap="round"/></svg><b data-m class="druck" style="position:absolute;inset:0;display:grid;place-items:center;font-size:2em;color:#fff6dc"></b></div>
      <div class="platte" data-d style="padding:.5em .8em;min-width:9.4em;text-align:center"><span class="kapital" data-w></span></div></div><div data-n style="position:absolute;inset:0;opacity:0;background:radial-gradient(circle at 20% 30%,#dff4ff55 0 1.2%,transparent 1.6%),radial-gradient(circle at 70% 22%,#dff4ff66 0 1.6%,transparent 2.1%),radial-gradient(circle at 42% 64%,#dff4ff44 0 1%,transparent 1.5%),radial-gradient(circle at 84% 66%,#dff4ff55 0 1.4%,transparent 1.9%),radial-gradient(circle at 12% 78%,#dff4ff55 0 1.8%,transparent 2.3%),radial-gradient(circle at 58% 40%,#dff4ff33 0 .8%,transparent 1.2%);backdrop-filter:blur(.6px)"></div><div data-e></div>`);
    const q = (x) => d.querySelector(x); s.el = { karte: q('canvas'), f: q('[data-f]'), t: q('[data-t]'), r: q('[data-r]'), m: q('[data-m]'), w: q('[data-w]'), d: q('[data-d]'), n: q('[data-n]'), e: q('[data-e]'), box: d }; s.kx = s.el.karte.getContext('2d'); s.kb = s.kx.createImageData(360, 256); s.kT = 0; s.farbe = new THREE.Color(k.fern).toArray().map((c) => Math.pow(c, 1 / 2.2) * 255);
  },
  karte(g) {
    const { s } = g, a = s.feld.a, m = s.feld.maske, d = s.kb.data, F = s.farbe; for (let i = 0, o = 0; i < m.length; i++, o += 4) { const st = a[o] > 110; if (m[i]) { d[o] = st ? F[0] : 60; d[o + 1] = st ? F[1] : 38; d[o + 2] = st ? F[2] : 26; } else if (st) { const q = (i * 7919 >> 5 & 7) * 2; d[o] = 52 + q; d[o + 1] = 86 + q; d[o + 2] = 40; } else { const l = 1 + (a[o + 1] - 128) * .0016; d[o] = 150 * l; d[o + 1] = 190 * l; d[o + 2] = 104 * l; } d[o + 3] = 255; }
    const x = s.kx, P = (u, v) => [(u / FW + .5) * 360, (v / FH + .5) * 256]; x.putImageData(s.kb, 0, 0); for (const w of s.maul) if (w.an) { const [X, Y] = P(w.u, w.v); x.fillStyle = '#4a2f1c'; x.beginPath(); x.arc(X, Y, 6, 0, 7); x.fill(); x.fillStyle = '#f4c531'; x.beginPath(); x.arc(X, Y - 1, 3.4, 0, 7); x.fill(); }
    for (const r of s.regner) if (r.an > 0) { const [X, Y] = P(r.u, r.v); x.strokeStyle = '#7fd0f0'; x.lineWidth = 2; x.beginPath(); x.arc(X, Y, 8 + g.time * 24 % 22, 0, 7); x.stroke(); } if (s.wart) { const [X, Y] = P(s.wart.object3d.position.x, s.wart.object3d.position.z); x.fillStyle = s.wartArt === 'jagt' ? '#e23b2e' : '#2b5fa8'; x.beginPath(); x.arc(X, Y, 5, 0, 7); x.fill(); }
    if (s.kan.visible) { const [X, Y] = P(clamp(s.kan.position.x, -FW / 2 + 1, FW / 2 - 1), clamp(s.kan.position.z, -FH / 2 + 1, FH / 2 - 1)); x.fillStyle = g.time % .5 < .3 ? '#ff2a1a' : '#fff'; x.fillRect(X - 6, Y - 6, 12, 12); }
    const [X, Y] = P(s.u, s.v); x.save(); x.translate(X, Y); x.rotate(-s.h); x.fillStyle = '#14110f'; x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, -13); x.lineTo(9, 9); x.lineTo(0, 4); x.lineTo(-9, 9); x.closePath(); x.fill(); x.stroke(); x.restore();
  },
  hud(g) {
    const s = g.s, e = s.el; g.hud('p', { de: 'Punkte' }, Math.round(s.p)); e.t.style.transform = `scaleX(${s.tank})`; e.t.style.background = s.tank < .2 ? (g.time % .4 < .2 ? '#ff4a33' : '#7a1a10') : s.tank < .4 ? '#f4c531' : '#8fc46b'; e.m.textContent = '×' + s.mult * (s.spurt ? 2 : 1); if (s.spurt && !s.spurtAn) { s.spurtAn = true; e.m.parentElement.style.animation = 'ra-puls .5s infinite alternate'; } e.m.style.color = ['#fff6dc', '#fff6dc', '#ffe28a', '#ffd34d', '#ffb52e', '#ff9226', '#ff7a2e', '#ff5a3a'][s.mult - 1]; e.r.style.strokeDashoffset = 264 * (1 - clamp(s.kt / 2.6)); e.n.style.opacity = clamp(s.nassT);
    const F = s.feld, bl = s.heb < .5 && [2.2, 4, 6.2].some((d) => { const u = s.u - sin(s.h) * d, v = s.v - cos(s.h) * d; return F.blume(u, v) && F.steht(u, v); }); if (bl !== s.warnB) { s.warnB = bl; e.d.style.background = bl ? '#b5392b' : ''; if (bl) g.sound('click', { vol: .4, rate: 1.4 }); }
    e.w.textContent = bl ? 'Blumen! Shift' : s.heb > .5 ? 'Mähwerk oben' : s.tank <= 0 ? 'Tank leer!' : s.drift > .1 ? 'Drift!' : s.boost > 0 ? 'Schwung!' : s.spurt ? 'Endspurt ×2' : 'Mähwerk unten';
  },
  punkte(g, n, text, p, o) { const s = g.s; s.p = max(0, s.p + n); if (text) s.rufe.ruf(text, p ?? s.V(s.u, s.hy + s.y(s.u, s.v) + 2.6, s.v), o); },

  // --- Spiel -------------------------------------------------------------------------------------------------------------------------------
  update(g, dt) {
    const s = g.s; if (s.phase === 'spiel') { this.fahren(g, dt); this.maulwuerfe(g, dt); this.sprenger(g, dt); this.platzwart(g, dt); this.ballspiel(g, dt); this.tanken(g, dt); this.ansagen(g, dt); if (s.feld.gemaeht > s.feld.soll * .985) { const r = g.left; s.fruh = Math.round(r); g.left = null; g.hud('time', null); this.schluss(g); } }
    else if (s.phase === 'ende') this.ende(g, dt);
    for (const p of s.gaeste) p.update(dt); s.wart.update(dt); s.fahrer.update(dt); s.gras.update(dt); s.wasser.update(dt); s.rufe.update(dt); this.kamera(g); if ((s.kT -= dt) < 0) { s.kT = .12; this.karte(g); s.feld.trocknen(5); } if (s.phase === 'spiel') this.hud(g);
  },

  fahren(g, dt) {
    const s = g.s, I = g.input, F = s.feld; let gas = I.axis('y'), len = I.axis('x'), hb = I.down('jump'), heb = I.down('sprint'); if (s.aus > 0) { s.aus -= dt; gas = 0; } const luft = s.hy > .02;
    s.heb = damp(s.heb, heb ? 1 : 0, 14, dt); if (heb !== s.hebt) { s.hebt = heb; g.sound('clank', { vol: .35, rate: heb ? 1.2 : .9 }); }
    const f = [-sin(s.h), -cos(s.h)], r = [cos(s.h), -sin(s.h)]; let vf = s.vu * f[0] + s.vv * f[1], vl = s.vu * r[0] + s.vv * r[1];
    const nass = max(F.naesse(s.u, s.v), clamp(s.nassT)), hoch = F.steht(s.u + f[0] * 1.5, s.v + f[1] * 1.5) && s.heb < .5, vmax = s.tank <= 0 ? 4.4 : (heb ? 11 : 8.6 + (s.mult - 1) * .34 - (hoch ? .4 : 0)) + (s.boost > 0 ? 3 : 0); s.boost -= dt; s.nassT = max(0, s.nassT - dt * .5);
    if (gas > 0) vf += (vmax - vf) * (vf > vmax ? 1.6 : 1.5) * dt * gas; else if (gas < 0) vf += (vf > .3 ? -14 : (-3.4 - vf) * 2) * dt * -gas; else vf *= Math.exp(-.9 * dt); if (hb && !luft) vf *= Math.exp(-(abs(len) > .2 ? .55 : 1.5) * dt);
    const griff = luft ? 0 : (hb ? 2.1 : 9.5) * (1 - .62 * nass); vl *= Math.exp(-griff * dt);
    s.lk = damp(s.lk, len, 11, dt); s.wand = max(0, (s.wand ?? 0) - dt); const tempo = max(clamp(abs(vf) / 2.6), s.wand > 0 && gas > 0 ? .9 : 0) * (vf < 0 ? -1 : 1), wz = -s.lk * (hb ? 3.7 : 2.15 - .035 * abs(vf)) * tempo; s.w = damp(s.w, wz, luft ? 1 : hb ? 7 : 10, dt);
    if (!hb && abs(len) < .05 && !luft && vf > 3) { const z = Math.round((s.h - PI / 2) / PI) * PI + PI / 2, d = wrap(z - s.h); if (abs(d) < .16) s.w += d * 3.2; } // leise Hilfe: gerade Bahnen
    s.h = wrap(s.h + s.w * dt); const F2 = [-sin(s.h), -cos(s.h)], R2 = [cos(s.h), -sin(s.h)], vor = hypot(s.vu, s.vv);
    // Geschwindigkeit bleibt im Drift stehen, die Nase dreht sich weg
    let gu = f[0] * vf + r[0] * vl, gv = f[1] * vf + r[1] * vl; vf = gu * F2[0] + gv * F2[1]; vl = gu * R2[0] + gv * R2[1]; if (!hb && !luft && abs(vl) > .5) vf += abs(vl) * griff * dt * .55 * sign(vf || 1); s.vu = F2[0] * vf + R2[0] * vl; s.vv = F2[1] * vf + R2[1] * vl; s.vf = vf; s.vl = vl; void vor;
    const drift = hb && abs(vl) > 1.6 && !luft; if (drift) { s.drift += dt; s.driftW = (s.driftW ?? 0) + abs(s.w) * dt; } else if (s.drift > 0) { if (s.driftW > 1.9 && vf > 1) { s.boost = .75; vf += 2; const n = Math.round(60 * s.driftW / PI) * s.mult; this.punkte(g, n, `Driftwende +${n}`, null, { farbe: '#9fe0ff' }); g.sound('whoosh', { vol: .6 }); } s.drift = 0; s.driftW = 0; }
    s.u += s.vu * dt; s.v += s.vv * dt; if (luft || s.vy) { s.vy -= 13 * dt; s.hy += s.vy * dt; if (s.hy <= 0) { s.hy = 0; s.nick = -.12; g.sound('thud', { vol: .7 }); g.ctx.cam.shake(.35); s.gras.spray({ n: 26, x: s.u, y: s.bodenY + .1, z: s.v, rx: 2, streu: 2.4, vy: 1.5, color: ['#5b3f27', '#4c6b2c'], size: .07, life: .8 }); s.vy = 0; } }
    // Bande
    for (const [k, R] of [['u', RANDU], ['v', RANDV]]) if (abs(s[k]) > R) { s[k] = sign(s[k]) * R; const q = k === 'u' ? 'vu' : 'vv', a = abs(s[q]); s[q] *= a > 3 ? -.35 : 0; if (a > 3) { g.sound('metal', { vol: .5 }); g.ctx.cam.shake(.3); s.stoss = .15; } this.anWand(g, k, sign(s[k]), gas, len, dt); }
    for (const k of [-1, 1]) { const du = s.u * k - (TORU - 1.2), im = abs(s.v) < 3.6; if (du > 0 && s.u * k < TORU + 2.2 && im) { if (abs(s.v) > 3.1) { const q = sign(s.v); s.v = q * 3.6; if (s.vv * q < 0) { if (abs(s.vv) > 3) { g.sound('metal', { vol: .5 }); g.ctx.cam.shake(.2); } s.vv *= -.3; } s.u -= k * 3 * dt; } // am Pfosten vorbei zum Feld hin rutschen
      else { s.u = k * (TORU - 1.2); if (s.vu * k > 0) { if (abs(s.vu) > 3) { g.sound('net', { vol: .8 }); g.ctx.cam.shake(.2); } s.vu *= -.3; } } } }
    // Schneiden: die Strecke des Mähwerks in kurzen Stücken
    const du = s.u + F2[0] * 1.5, dv = s.v + F2[1] * 1.5, weg = s.du == null ? 0 : hypot(du - s.du, dv - s.dv); s.ein = damp(s.ein ?? 0, 0, 10, dt); let neu = 0;
    if (s.du != null && s.heb < .45 && !luft && weg > .001 && s.aus <= 0) {
      const n = Math.ceil(weg / .4), q = { neu: 0, blumen: 0 }, vs = vf < -.2 ? -1 : 1; for (let i = 1; i <= n; i++) F.maehen(mix(s.du, du, i / n), mix(s.dv, dv, i / n), F2[0] * vs, F2[1] * vs, HB, .42, q); neu = q.neu * CELL * CELL; s.p += neu * s.mult * (s.spurt ? 2 : 1);
      if (q.blumen) { const b = q.blumen * CELL * CELL; s.blumT += b; s.gekoepft = true; s.gras.spray({ n: min(14, q.blumen), x: du, y: s.bodenY + .35, z: dv, rx: 2.2, vy: 2.6, streu: 1.8, color: s.motiv.blume, size: .06, life: 1.5, g: 3, drag: 1.4 });
        if (s.blumT > 1.1 && g.time > (s.blumZ ?? 0)) { const ab = min(Math.round(s.blumT * ABZUG), Math.round(s.p)); s.blumZ = g.time + .5; s.p -= ab; s.rufe.ruf(ab ? `−${ab}` : 'Rübe ab!', s.V(du, s.bodenY + 1.6, dv), { farbe: '#ff8a7a' }); s.blumT = 0; s.mult = max(1, s.mult - 1); s.km = 0; if (g.time > (s.lehrT ?? 0) && (s.lehrN = (s.lehrN ?? 0) + 1) <= 3) { s.lehrT = g.time + 9; s.rufe.ruf('Shift halten: Mähwerk hoch!', { sx: .5, sy: .4 }, { dauer: 2, gross: 1.1 }); } g.sound('fail', { vol: .25, rate: 1.5 }); if (g.time - (s.amtT ?? -9) > 4) { s.amtT = g.time; const satz = wahl(SPRUCH.blume); s.amt.say(satz, 2); s.amt.face?.('wuetend', 3); s.rufe.ruf(satz, { sx: .5, sy: .3 }, { farbe: '#ffb3a5', dauer: 1.6 }); } } }
      if (neu > .01) { const k = min(9, 2 + neu * 14 | 0); for (let i = 0; i < k; i++) { const a = (random() - .5) * 2.6, sd = random() < .5 ? -1 : 1; s.gras.eins(du + R2[0] * a, s.bodenY + .15, dv + R2[1] * a, s.vu * .35 + R2[0] * sd * (1.5 + random() * 2) + (random() - .5), 1.6 + random() * 2.2, s.vv * .35 + R2[1] * sd * (1.5 + random() * 2) + (random() - .5), ['#6f9a35', '#8fb84c', '#557d2a', '#a9c765'][random() * 4 | 0], .035 + random() * .045, .7 + random() * .5, 7, 1.5); } }
    } s.du = du; s.dv = dv;
    { const uB = F.abstand(s.u, s.v) < -.3; if (uB) { if (s.heb > .45) s.hoch = (s.hoch ?? 0) + weg; s.ausB = .5; } else if (s.ausB > 0 && (s.ausB -= dt) <= 0) { if (s.hoch > 5 && !s.gekoepft && (s.drueber = (s.drueber ?? 0) + 1) <= 8) { const n = Math.round(s.hoch * 2) * s.mult; this.punkte(g, n, `Nichts geköpft! +${n}`, null, { farbe: '#c9f29b' }); g.sound('pickup', { vol: .4, rate: 1.2 }); } s.hoch = 0; s.gekoepft = false; } }
    if (weg > .001 && !luft) s.frisch = damp(s.frisch, s.heb < .45 ? clamp(neu / (HB * 2 * weg)) : 0, 7, dt);
    // Kombo
    if (s.frisch > .5) { s.kt = 2.6; s.km += neu; const ziel = 26 + s.mult * 7; if (s.km > ziel && s.mult < 8) { s.km = 0; s.mult++; s.rufe.ruf(`Kombo ×${s.mult}`, s.V(s.u, s.bodenY + 2.9, s.v), { farbe: '#ffd34d', gross: 1 + s.mult * .06 }); g.sound('chime', { vol: .5, rate: .8 + s.mult * .09 }); } } else if (s.kt > 0) { s.kt -= dt * (drift ? .3 : s.heb > .45 && F.abstand(du, dv) < .8 ? .1 : 1); /* mit gehobenem Mähwerk über die Blumen: Kombo hält */ if (s.kt <= 0 && s.mult > 1) { s.mult--; s.km = 0; if (s.mult > 1) s.kt = .9; g.sound('pop', { vol: .4, rate: .7 }); } }
    if (drift) { for (let i = 0; i < 3; i++) s.gras.eins(s.u - F2[0] * .8 + R2[0] * (random() - .5) * 1.6, s.bodenY + .1, s.v - F2[1] * .8 + R2[1] * (random() - .5) * 1.6, -s.vu * .1 + (random() - .5) * 2 + r[0] * sign(vl) * 2, 1 + random() * 2, -s.vv * .1 + (random() - .5) * 2 + r[1] * sign(vl) * 2, nass > .3 ? '#5d6a4a' : ['#6b4b2e', '#4c6b2c'][random() * 2 | 0], .05 + random() * .05, .6, 9, .8); }
    s.tank = max(0, s.tank - dt * (.0085 + .012 * abs(gas))); s.stoss = max(0, s.stoss - dt); s.wank = damp(s.wank ?? 0, clamp(-s.w * vf * .012 + vl * .02, -.16, .16), 8, dt); s.nick = damp(s.nick, clamp(-(vf - (s.vfa ?? vf)) / max(dt, .001) * .004, -.08, .08), 7, dt); s.vfa = vf; s.rollA -= vf * dt;
    s.motor?.setRpm?.(clamp(.22 + abs(vf) / 13 + (drift ? .22 : 0) + (heb ? .12 : 0))); s.motor?.setLoad?.(clamp(.25 + abs(gas) * .5 + s.frisch * .3)); if (s.tank <= 0) s.motor?.setRpm?.(.12 + .12 * (sin(g.time * 23) > .3)); s.schnitt?.setVolume?.(s.heb < .45 && s.aus <= 0 ? .1 + .5 * s.frisch * clamp(abs(vf) / 6) : .03); s.schnitt?.setRate?.(.8 + clamp(abs(vf) / 12) * .5);
    this.stelle(s, len, dt);
  },
  /** An der Bande: wer weiter Gas gibt, wird sanft herumgedreht, bis die Nase wieder ins Feld zeigt (Lenken bestimmt die Seite) */
  anWand(g, k, vz, gas, len, dt) {
    const s = g.s, N = k === 'u' ? -PI / 2 * vz : vz > 0 ? PI : 0, d = wrap(s.h - N); if (gas <= 0 || abs(d) > PI / 2 + .3) return; s.wand = .25; // N: Kurs genau in die Bande
    const t = N + PI / 2, zu = k === 'u' ? -cos(t) * -s.v : -sin(t) * -s.u; if (abs(len) > .2) s.wendS = -sign(len); else if (!s.wendT || s.wendT < g.time) s.wendS = abs(d) > .25 ? sign(d) : sign(zu) || 1; s.wendT = g.time + .4; s.h = wrap(s.h + s.wendS * 2.4 * dt);
  },
  stelle(s, len = 0, dt = 0) {
    const m = s.m, o = m.group, zit = .006 * (s.phase === 'spiel' ? 1 : .5); o.position.set(s.u, s.y(s.u, s.v) + s.hy + (random() - .5) * zit + (s.stoss > 0 ? sin(s.stoss * 60) * .06 : 0), s.v); o.rotation.set((s.nick ?? 0) + s.vy * .03, s.h, s.wank ?? 0, 'YXZ'); m.deck.position.y = s.heb * .34 + (random() - .5) * .012; m.deck.rotation.x = s.heb * .16;
    for (const [r, q] of m.raeder) r.rotation.x = s.rollA / q; for (const h of m.hinten) h.rotation.y = s.lk * .55; m.lenk.rotation.z = -s.lk * 1.1; m.blink.material.emissiveIntensity = .5 + 2.2 * max(0, sin((s.uhr = (s.uhr ?? 0) + dt) * 9)); if (s.fahrer.ctl) s.fahrer.ctl.steer = s.lk;
  },
  /** liegt (u,v) unter Mähwerk oder Rumpf? */
  unter(s, u, v, r) { const x = u - s.u, z = v - s.v, f = -sin(s.h) * x - cos(s.h) * z, q = cos(s.h) * x - sin(s.h) * z; return { f, q, t: (f > .9 && f < 2.05 + r && abs(q) < HB + r * .7) || (f > -1.5 - r && f <= .9 && abs(q) < .75 + r) }; },
  bremse(g, k, wieviel) { const s = g.s; s.vu *= k; s.vv *= k; s.stoss = .3; g.ctx.cam.shake(.5); if (wieviel) { s.mult = max(1, Math.ceil(s.mult / 2)); s.km = 0; } },

  maulwuerfe(g, dt) {
    const s = g.s, F = s.feld; s.maulT -= dt;
    if (s.maulT < 0) { const m = s.maul.find((x) => !x.an); s.maulT = mix(8, 3.2, clamp(g.time / ZEIT)); if (m) for (let i = 0; i < 30; i++) { const a = s.h + (random() - .5) * 2.4, d = 8 + random() * 12, u = s.u - sin(a) * d, v = s.v - cos(a) * d; if (abs(u) > FW / 2 - 1 || abs(v) > FH / 2 - 1 || F.abstand(u, v) < 1.2 || !F.steht(u, v) && i < 22 || hypot(u - WART.u, v - WART.v) < 4.5 || s.maul.some((x) => x.an && hypot(x.u - u, x.v - v) < 6) || REGNER.some((r) => hypot(r[0] - u, r[1] - v) < 2)) continue; Object.assign(m, { an: true, u, v, t: 0, nah: 9, art: 'kommt', ab: 9 + random() * 5 }); m.group.visible = true; m.group.position.set(u, s.y(u, v), v); m.group.scale.setScalar(1.25); m.huegel.scale.y = .01; m.tier.position.y = -1; m.tier.visible = true; m.tier.rotation.set(0, 0, 0); g.sound('stone', { pos: s.V(u, 5, v), vol: .5, rate: .7 }); break; } }
    for (const m of s.maul) { if (!m.an) continue; m.t += dt; const q = this.unter(s, m.u, m.v, .55);
      if (m.art === 'kommt') { m.huegel.scale.y = ss(0, .9, m.t) * (1 + .12 * sin(m.t * 40)); m.group.rotation.z = sin(m.t * 37) * .04; if (random() < .4) s.gras.eins(m.u + (random() - .5), s.bodenY + .3, m.v + (random() - .5), (random() - .5) * 2, 2 + random() * 1.5, (random() - .5) * 2, '#5b3f27', .06, .6); if (m.t > 1) { m.art = 'da'; m.t = 0; m.group.rotation.z = 0; g.sound('pop', { pos: s.V(m.u, 5, m.v), vol: .7 }); } }
      else if (m.art === 'da') { m.tier.position.y = mix(-1, .1, ss(0, .22, m.t)) + .1 * max(0, sin(min(1, m.t / .4) * PI)); m.tier.rotation.y = m.t < .6 ? 0 : Math.atan2(m.u - s.u, m.v - s.v) - m.group.rotation.y; m.tier.scale.y = 1 + .04 * sin(m.t * 6); if (m.t > m.ab) { m.art = 'geht'; m.t = 0; } }
      else { m.tier.position.y = mix(m.tief ?? .1, -1.1, ss(0, .35, m.t)); m.huegel.scale.y = 1 - ss(.8, 2.2, m.t); if (m.t > 2.3) { m.an = false; m.group.visible = false; } }
      if (m.art !== 'geht') { if (q.f > -2.5 && q.f < 3) m.nah = min(m.nah, abs(q.q)); if (q.t && s.hy < .35) { m.art = 'geht'; m.t = -.25; m.tief = m.tier.position.y; g.sound('thud', { vol: .9 }); g.sound('squeak', { vol: .5, rate: 1.4 }); this.bremse(g, .3, true); s.hy = .03; s.vy = 2.6; s.gras.spray({ n: 40, x: m.u, y: s.bodenY + .4, z: m.v, rx: 1, streu: 3, vy: 3.5, color: ['#5b3f27', '#6d4d31', '#46301e'], size: .09, life: 1 }); s.rufe.ruf(wahl(SPRUCH.maul), s.V(m.u, s.bodenY + 1.8, m.v), { farbe: '#ffcf9f', dauer: 1.8 }); }
        else if (m.art === 'da' && q.f < -2.4 && m.nah < 3.1 && hypot(s.vu, s.vv) > 5) { const n = 40 * s.mult; m.nah = 9; this.punkte(g, n, `Knapp! +${n}`, s.V(m.u, s.bodenY + 1.6, m.v), { farbe: '#c9f29b' }); g.sound('whoosh', { vol: .4, rate: 1.4 }); m.art = 'geht'; m.t = -.8; m.tief = .1; } } }
  },

  sprenger(g, dt) {
    const s = g.s, F = s.feld, W = [[24, 2], [54, 3], [84, 5]]; if (s.welle < 3 && g.time > W[s.welle][0]) { const l = [...s.regner].filter((r) => !r.bruch).sort(() => random() - .5).slice(0, W[s.welle][1]); s.welle++; for (const r of l) r.an = 13; g.sound('spray', { vol: .5 }); g.ctx.ui.toast({ de: [edition.winter ? 'Die Beregnung ist da. Im Dezember. Keiner fragt mehr.' : 'Die Beregnung ist da. Sie weiß nichts vom Spiel.', 'Beregnung, zweiter Teil. Der Zeitschalter ist von 1994.', 'Alle Regner an. Niemand findet den Schalter.'][s.welle - 1] }); }
    let nah = 0; for (const r of s.regner) { r.auf = damp(r.auf, r.an > 0 || r.bruch > 0 ? 1 : 0, 5, dt); r.o.position.y = r.y - .85 * (1 - r.auf); r.o.rotation.y = -r.a;
      if (r.bruch > 0) { r.bruch -= dt; for (let i = 0; i < 7; i++) s.wasser.eins(r.u + (random() - .5) * .2, r.y + .3, r.v + (random() - .5) * .2, (random() - .5) * 2.4, 8 + random() * 4, (random() - .5) * 2.4, '#dff2fa', .06 + random() * .05, 1.5, 11, .2, .05); F.nass(r.u, r.v, 3.2, 5); if (r.bruch <= 0) r.an = -1; continue; }
      if (r.an <= 0) continue; r.an -= dt; r.a += dt * 1.5; if (r.auf < .7) continue;
      for (const k of [0, PI]) { const a = r.a + k, c = cos(a), d = sin(a); for (let i = 0; i < 2; i++) { const v = 6.5 + random() * 3.2; s.wasser.eins(r.u + c * .2, r.y + .75, r.v + d * .2, c * v, 4.6 + random(), d * v, '#dff2fa', .035 + random() * .035, 1.1, 9.8, .12, .07); } const q = 1 + random() * 7; F.nass(r.u + c * q, r.v + d * q, 1.1, 60 * dt * 10);
        const du = s.u - r.u, dv = s.v - r.v, e = hypot(du, dv); if (e < 8.6 && abs(wrap(Math.atan2(dv, du) - a)) < .22) { if (s.nassT < .4) { g.sound('splash', { vol: .4, rate: 1.3 }); if (!s.dusche) { s.dusche = true; this.punkte(g, 50, 'Gratis-Wäsche +50', null, { farbe: '#a5e2ff' }); } } s.nassT = 1.3; } nah = max(nah, 1 - e / 14); }
      const q = this.unter(s, r.u, r.v, .2); if (q.t && s.hy < .3 && r.auf > .6) { r.bruch = 7; r.an = 0; s.vy = 6.2; s.hy = .03; s.nassT = 1.6; g.sound('splash', { vol: 1 }); g.sound('clank', { vol: .8 }); g.ctx.cam.shake(.6); this.punkte(g, 150, 'Rohrbruch! +150', s.V(r.u, s.bodenY + 2.5, r.v), { farbe: '#8fd8ff', gross: 1.3, dauer: 1.6 }); } }
    s.zisch ??= g.loop('spray', { vol: 0 }); s.zisch?.setVolume?.(clamp(nah) * .35);
  },

  schlafen(s) { const o = s.wart.object3d; s.wart.hold?.(null); s.wart.setSpeed(0); s.wart.play('sleep'); o.position.set(WART.u, s.y(WART.u, WART.v) + .18, WART.v); o.rotation.set(-.36, 2.4, 0, 'YXZ'); s.wartArt = 'schlaeft'; s.wachT = 0; s.laerm = 0; },
  platzwart(g, dt) {
    const s = g.s, o = s.wart.object3d, d = hypot(s.u - o.position.x, s.v - o.position.z), v = hypot(s.vu, s.vv);
    const gehe = (u, w, tempo) => { const h = Math.atan2(o.position.x - u, o.position.z - w); o.rotation.y += wrap(h - o.rotation.y) * min(1, dt * 6); s.wart.setSpeed(tempo); o.position.x -= sin(o.rotation.y) * tempo * dt; o.position.z -= cos(o.rotation.y) * tempo * dt; o.position.y = s.y(o.position.x, o.position.z) - .06; };
    const k = this.unter(s, WART.u, WART.v, .85); s.ruhe = max(0, (s.ruhe ?? 0) - dt);
    if (k.t && s.hy < .5) { // Liegestuhl: einmal krachen, danach dreht sich der Mäher daran vorbei, statt hängen zu bleiben
      const a = Math.atan2(s.u - WART.u, s.v - WART.v), zu = -(s.vu * sin(a) + s.vv * cos(a)); if (zu > 2.5 && !(s.liegeT > 0)) { if (!s.ruhe) s.laerm = 2; this.bremse(g, 1, true); g.sound('wood', { vol: .9 }); s.vu = sin(a) * max(3, zu * .5); s.vv = cos(a) * max(3, zu * .5); s.liegeT = .6; } else if (zu > 0) { s.vu += sin(a) * zu; s.vv += cos(a) * zu; }
      s.u += sin(a) * 2.4 * dt; s.v += cos(a) * 2.4 * dt; const len = g.input.axis('x'), e = wrap(s.h - Math.atan2(s.u - WART.u, s.v - WART.v)); if (g.input.axis('y') > 0 && abs(e) < 1.8) { s.wand = .25; if (abs(len) > .2) s.liegeS = -sign(len); else if (!(s.liegeS && s.liegeZ > g.time)) s.liegeS = sign(e) || 1; s.liegeZ = g.time + .5; s.h = wrap(s.h + s.liegeS * 2.4 * dt); } }
    s.liegeT = (s.liegeT ?? 0) - dt;
    if (s.wartArt === 'schlaeft') {
      s.laerm = d < 6.5 && !s.ruhe ? s.laerm + (1 - d / 6.5) * (.12 + v / 9) * dt * 1.05 : max(min(s.laerm, 0), s.laerm - dt * .1);
      if ((s.zT = (s.zT ?? 0) - dt) < 0) { s.zT = 1.5; s.rufe.ruf(s.laerm > .6 ? 'Hrmpf?' : s.laerm > .3 ? 'Zz…z?' : 'Zzz', s.V(WART.u, s.bodenY + 1.5, WART.v), { farbe: s.laerm > .6 ? '#ff9d7a' : '#cfe3ff', gross: .8 + max(0, s.laerm) * .5, dauer: 1.4 }); if (d < 16) g.sound('saw', { pos: s.V(WART.u, s.bodenY, WART.v), vol: .16, rate: .45 }); }
      if (!s.frisur && s.laerm < 1) { let n = 0, m = 0; for (let a = 0; a < 24; a++) for (const r of [1.6, 2.3, 3]) { n++; if (!s.feld.steht(WART.u + cos(a * .2618) * r, WART.v + sin(a * .2618) * r)) m++; } if (m / n > .86) { s.frisur = true; this.punkte(g, 600, 'Umfrisiert, ohne ihn zu wecken! +600', s.V(WART.u, s.bodenY + 2.2, WART.v), { farbe: '#ffe28a', gross: 1.15, dauer: 2.2 }); g.sound('coin'); } }
      if (s.laerm >= 1) { s.wartArt = 'jagt'; s.wachT = 11; o.position.set(WART.u + .75, s.y(WART.u, WART.v) - .06, WART.v + .8); o.rotation.set(0, Math.atan2(o.position.x - s.u, o.position.z - s.v), 0, 'YXZ'); s.wart.play('idle'); s.wart.hold?.(s.harke); s.wart.face?.('wuetend', 12); s.wart.say(wahl(SPRUCH.wart), 3); g.sound('whistle', { vol: .6, rate: .8 }); s.rufe.ruf('Der Platzwart ist wach!', { sx: .5, sy: .32 }, { farbe: '#ff8a6a', dauer: 1.8, gross: 1.2 }); }
    } else if (s.wartArt === 'jagt') {
      s.wachT -= dt; if (s.wachT > 10.2) return; gehe(s.u, s.v, d > 1.9 ? 5.9 : 0);
      if (d < 2.3 && s.hy < .3) { s.aus = 2.2; s.mult = 1; s.km = 0; s.vu *= .1; s.vv *= .1; s.wart.say('Schlüssel her! … Ach, du bist das. Weitermachen.', 3); s.rufe.ruf('Schlüssel weg!', { sx: .5, sy: .35 }, { farbe: '#ff8a6a', dauer: 1.6 }); g.sound('clank'); s.wartArt = 'heim'; s.wachT = 2; s.ruhe = 16; s.wart.setSpeed(0); }
      else if (s.wachT <= 0) { s.wartArt = 'heim'; s.wachT = 1.2; s.ruhe = 12; s.wart.setSpeed(0); s.wart.say('Ich krieg dich. Nach dem Nickerchen.', 2.4); }
    } else { s.wachT -= dt; if (s.wachT > 0) return; gehe(WART.u, WART.v, 2.6); if (hypot(o.position.x - WART.u, o.position.z - WART.v) < 1) { this.schlafen(s); s.laerm = -.5; } }
  },

  ballspiel(g, dt) {
    const s = g.s; for (const b of s.baelle) {
      if (b.weg) continue; const q = this.unter(s, b.u, b.v, .22), v = hypot(s.vu, s.vv);
      if (q.t && b.y < s.bodenY + 1 && s.hy < .4 && !(b.sperr > 0)) { b.sperr = .35; let a = Math.atan2(s.vv, s.vu) + q.q * .12; const k = v < .5 ? 3 : 1; for (const e of [-1, 1]) { const z = Math.atan2(-b.v, e * (TORU + .5) - b.u), d = wrap(z - a); if (abs(d) < .62) a += d * .72; } const p = max(3, v * 1.55) * k; b.vu = cos(a) * p; b.vv = sin(a) * p; b.vy = 2.6 + v * .28; g.sound('ball', { vol: .9 }); b.kick = true;
        if (b.neu) { b.neu = false; s.funde++; this.punkte(g, 150, `Fundball ${s.funde}/${s.baelle.length} +150`, s.V(b.u, s.bodenY + 1.4, b.v), { farbe: '#fff2a8' }); g.sound('pickup', { vol: .6 }); } }
      b.sperr = (b.sperr ?? 0) - dt; const am = b.y <= s.bodenY + .22, steht = s.feld.steht(b.u, b.v); if (!am || b.vy > 0) b.vy -= 9.8 * dt; const f = Math.exp(-(am ? (steht ? 2.6 : .75) : .1) * dt); b.vu *= f; b.vv *= f; if (hypot(b.vu, b.vv) < .08 && am) { b.vu = b.vv = 0; if (b.vy <= 0) { b.vy = 0; continue; } }
      const ou = b.u; b.u += b.vu * dt; b.v += b.vv * dt; b.y += b.vy * dt; const y = s.y(b.u, b.v) + .2; if (b.y < y) { b.y = y; if (b.vy < -1.2) g.sound('bounce', { vol: .25 }); b.vy = b.vy < -1.2 ? -b.vy * .5 : 0; }
      for (const k of [-1, 1]) if (ou * k < TORU && b.u * k >= TORU && abs(b.v) < 2.75 && b.y < s.bodenY + 2.2) { b.weg = true; s.tore_++; this.punkte(g, 500, `${wahl(SPRUCH.tor)} +500`, s.V(k * TORU, s.bodenY + 2.6, b.v), { farbe: '#fff', gross: 1.45, dauer: 1.8 }); g.sound('net'); g.sound('crowd', { vol: .8 }); g.sound('cheer', { vol: .7 }); g.ctx.cam.shake(.25); for (const p of s.spieler) p.play('cheer', { once: true }); b.vu = 0; b.vv = 0; b.u = k * (TORU + .8); b.y = s.bodenY + .15; s.gras.spray({ n: 40, x: k * TORU, y: s.bodenY + 2, z: b.v, rx: 3, streu: 3, vy: 3, color: ['#fff', '#f4c531', '#2f8f4e', '#b5392b'], size: .06, life: 1.6, g: 4, drag: 1.2 }); s.zeit = .12; }
      if (abs(b.u) > RANDU + 1.1) { b.u = sign(b.u) * (RANDU + 1.1); b.vu *= -.6; } if (abs(b.v) > RANDV + 1.1) { b.v = sign(b.v) * (RANDV + 1.1); b.vv *= -.6; } b.m.position.set(b.u, b.y, b.v); const e = hypot(b.vu, b.vv); if (e > .01) { QA.setFromAxisAngle(AX.set(b.vv / e, 0, -b.vu / e), e * dt / .2); b.m.quaternion.premultiply(QA); } }
  },

  tanken(g, dt) {
    const s = g.s, k = s.kan; if (!k.visible && s.tank < .48) { const l = [[-FW / 2 - 2.6, -8], [-FW / 2 - 2.6, 9], [FW / 2 + 2.4, -6], [FW / 2 + 2.4, 10], [-8, FH / 2 + 2.2], [9, -FH / 2 - 2.2]].filter(([u, v]) => hypot(u - s.u, v - s.v) > 7).sort((a, b) => hypot(a[0] - s.u, a[1] - s.v) - hypot(b[0] - s.u, b[1] - s.v)), p = l[random() * 2 | 0]; k.position.set(p[0], s.y(...p), p[1]); k.scale.setScalar(1.5); k.visible = true; g.marker('tank', { ...s.V(p[0], s.bodenY + 1.6, p[1]), label: { de: 'Sprit' }, color: '#ff5a3a' }); g.sound('count', { vol: .5 }); }
    if (k.visible) { k.rotation.y += dt * 2; k.position.y = s.y(k.position.x, k.position.z) + .15 + .12 * sin(g.time * 4); if (this.unter(s, k.position.x, k.position.z, .7).t) { k.visible = false; g.marker('tank', null); s.tank = min(1, s.tank + .62); g.sound('pour', { vol: .8 }); g.sound('pickup'); s.boost = 1; this.punkte(g, 100, 'Vollgetankt +100', null, { farbe: '#c9f29b' }); } }
    if (s.tank <= 0 && !s.leer) { s.leer = true; g.ctx.ui.toast({ de: 'Tank leer. Der Mäher läuft jetzt auf gutem Willen.' }); g.sound('fail', { vol: .4 }); } if (s.tank < .24 && !s.warnT) { s.warnT = true; s.rufe.ruf('Sprit! Roter Kanister am Rand', { sx: .5, sy: .36 }, { farbe: '#ff9d7a', gross: 1.15, dauer: 2 }); g.sound('count', { vol: .6, rate: .7 }); } if (s.tank > .3) s.leer = s.warnT = false;
  },

  ansagen(g) {
    const s = g.s, z = g.left; if (z == null) return; const n = Math.ceil(z); if (n === s.letzteS) return; s.letzteS = n; if (n === 50) { s.schiri.say('Halbzeit! Also für dich.', 2.5); s.schiri.play('point', { once: true }); } if (n === 20) { s.spurt = true; s.rufe.ruf('Endspurt! Jeder Halm zählt doppelt', { sx: .5, sy: .28 }, { gross: 1.5, dauer: 2.4, farbe: '#ffd34d' }); s.schiri.say('Noch zwanzig Sekunden! Jetzt oder Feldhockey!', 3); g.ctx.audio.music?.('tense'); s.schiri.play('wave'); for (const p of s.spieler) p.play('hips'); g.sound('crowd', { vol: .4 }); }
    if (n <= 10 && n > 0) { g.sound('count', { vol: .7, rate: 1 + (10 - n) * .05 }); s.rufe.ruf(String(n), { sx: .5, sy: .27 }, { gross: 2.2, dauer: .9, farbe: n < 4 ? '#ff7a5a' : '#fff6dc' }); }
  },

  // --- Kamera, Abpfiff --------------------------------------------------------------------------------------------------------------------
  kamera(g, hart) {
    const s = g.s, S = s.cam ??= { h: s.h, u: s.u, v: s.v, f: 62 }; if (!hart && s.kamAn) return; s.kamAn = true; const p = new THREE.Vector3(), l = new THREE.Vector3(), up = new THREE.Vector3();
    g.camera((c, dt) => {
      if (s.phase !== 'ende') { const v = hypot(s.vu, s.vv); S.h += wrap(s.h - S.h) * (1 - Math.exp(-(s.drift > 0 ? 3.2 : 5.2) * dt)); S.u = damp(S.u, s.u, 16, dt); S.v = damp(S.v, s.v, 16, dt); S.r = damp(S.r ?? 6.4, 6.3 + v * .09 + (s.boost > 0 ? .7 : 0), 4, dt); const y = s.bodenY, a = S.u + sin(S.h) * S.r, b = S.v + cos(S.h) * S.r, q = s.V(a, y + 4.1 + s.hy * .4, b), k = s.V(S.u - sin(S.h) * 4.6, y + .5 + s.hy * .5, S.v - cos(S.h) * 4.6); p.set(q.x, q.y, q.z); l.set(k.x, k.y, k.z); c.position.copy(p); c.up.set(0, 1, 0); c.lookAt(l); S.f = damp(S.f, 58 + v * .7 + (s.boost > 0 ? 6 : 0), 5, dt); S.p0 = null; }
      else { const t = s.et, k = ss(0, 2.4, t), y = s.bodenY; if (!S.p0) { S.p0 = c.position.clone(); S.q0 = c.quaternion.clone(); S.f0 = c.fov; S.q1 = new THREE.Quaternion(); S.m = new THREE.Matrix4(); } const dr = t * .35, e = s.V(sin(dr * .3) * 2.4 + 13, y + 45 + dr, 14), z = s.V(13, y, 1.5); /* Feld links, rechts liegt die Abnahme */ p.set(e.x, e.y, e.z); l.set(z.x, z.y, z.z); up.set(0, 1, 0); S.m.lookAt(p, l, up); S.q1.setFromRotationMatrix(S.m); c.position.lerpVectors(S.p0, p, k); c.position.y += sin(k * PI) * 4; c.quaternion.slerpQuaternions(S.q0, S.q1, ss(0, .85, k)); S.f = mix(S.f0, 52, k); }
      if (abs(c.fov - S.f) > .05) { c.fov = S.f; c.updateProjectionMatrix(); }
      c.updateMatrixWorld(); s.feld?.update(dt, c, .8); // nach der Kamera: Halme genau für diesen Blick
    });
  },
  schluss(g) {
    const s = g.s, W = s.feld.wertung(); s.phase = 'ende'; s.et = 0; s.W = W; g.hud('time', null); g.sound('whistle'); g.sound('cheer', { vol: .8 }); g.ctx.audio.music?.('festival'); s.motor?.setRpm?.(.1); s.motor?.setLoad?.(.1); s.schnitt?.setVolume?.(0); s.zisch?.setVolume?.(0); s.el.box.querySelectorAll(':scope > div').forEach((d, i) => { if (d !== s.el.e) d.style.display = 'none'; }); g.marker('tank', null);
    for (const r of s.regner) r.an = r.bruch = 0; const ze = s.fruh ? s.fruh * 60 : 0; s.zeilen = [['Gemäht', `${Math.round(W.flaeche * 100)} %`, Math.round(1500 * W.flaeche ** 2)], [`${s.motiv.name} erkannt`, `${Math.round(W.bild * 100)} %`, Math.round(3500 * (s.motiv.schwer ?? 1) * W.bild ** 2)], ['Stadionstreifen', `${Math.round(W.streifen * 100)} %`, Math.round(1500 * W.streifen)]]; if (ze) s.zeilen.push(['Vor dem Anpfiff fertig', `${s.fruh} s`, ze]); this.probe(g);
    s.basis = Math.round(s.p); s.summe = s.basis + s.zeilen.reduce((a, z) => a + z[2], 0); g.hud('p', { de: 'Punkte' }, s.basis);
    s.el.e.innerHTML = `<div class="papier" style="position:absolute;right:2.2em;top:50%;transform:translateY(-50%);width:19em;padding:1.1em 1.2em;opacity:0;transition:opacity .4s"><div class="druck" style="font-size:1.7em;margin-bottom:.45em">Abnahme</div>${[['Schnitt und Kombo', '', s.basis], ...s.zeilen].map((z) => `<div data-z style="display:flex;gap:.6em;align-items:baseline;opacity:0;transition:opacity .25s;margin:.3em 0"><span style="flex:1">${z[0]}</span><span style="color:var(--tinte-2,#4c4238)">${z[1]}</span><b class="ziffern" style="min-width:3.6em;text-align:right">+${z[2]}</b></div>`).join('')}<div data-s class="druck ziffern" style="font-size:2em;text-align:right;margin-top:.4em;border-top:.09em solid currentColor;padding-top:.3em">${s.basis}</div><p data-k style="margin:.5em 0 0;font-style:italic;opacity:0;transition:opacity .4s">${this.urteil(s, W)}</p></div>`; s.pan = s.el.e.firstElementChild; s.zl = [...s.pan.querySelectorAll('[data-z]')]; s.sel = s.pan.querySelector('[data-s]'); s.anz = 0; s.stand = 0;
  },
  /** Ballprobe des Schiedsrichters: ein Ball rollt einmal außen herum und bleibt liegen, wo noch Gras steht */
  probe(g) {
    const s = g.s, a = FW / 2 - RING, b = FH / 2 - RING, E = [[-a, -b], [a, -b], [a, b], [-a, b], [-a, -b]]; let weit = 0, zu = 0; s.bahn = E; s.umfang = 4 * (a + b); while (weit < s.umfang) { const [u, v] = this.aufBahn(s, weit); zu = s.feld.steht(u, v) ? zu + .2 : 0; if (zu > .7) break; weit += .2; } s.weit = min(s.umfang, weit);
    const m = s.probe = s.bk.mach(1); m.scale.setScalar(4); s.G.add(m); m.position.set(-a, s.y(-a, -b) + .8, -b); m.visible = false; s.zeilen.push(['Ballprobe', `${Math.round(s.weit)} m`, Math.round(s.weit * 4 + (s.weit >= s.umfang ? 300 : 0))]); s.pt = 0;
  },
  aufBahn(s, d) { for (let i = 0; i < 4; i++) { const [a, b] = s.bahn[i], [c, e] = s.bahn[i + 1], l = hypot(c - a, e - b); if (d <= l || i === 3) { const t = min(1, d / l); return [mix(a, c, t), mix(b, e, t), (c - a) / l, (e - b) / l]; } d -= l; } },
  rollen(g, dt) {
    const s = g.s, m = s.probe, t = s.et - 1.3; if (t < 0 || s.lag) return; if (!m.visible) { m.visible = true; g.sound('ball', { vol: 1 }); g.sound('whistle', { vol: .4, rate: 1.3 }); } s.pt = min(s.weit, s.pt + 44 * dt); const [u, v, du, dv] = this.aufBahn(s, s.pt); m.position.set(u, s.y(u, v) + .8 + abs(sin(s.pt * .35)) * .5, v); QA.setFromAxisAngle(AX.set(dv, 0, -du), 44 * dt / .8); m.quaternion.premultiply(QA);
    for (let i = 0; i < 2; i++) s.gras.eins(u + (random() - .5) * .8, s.bodenY + .4, v + (random() - .5) * .8, -du * 4 + (random() - .5) * 3, 2 + random() * 2, -dv * 4 + (random() - .5) * 3, '#d9f0a8', .16, .7, 6, 1.2);
    if (s.pt >= s.weit) { s.lag = true; const rum = s.weit >= s.umfang; s.rufe.ruf(rum ? 'EINMAL RUM! +300' : s.weit < 8 ? 'Weg. Suchtrupp!' : 'Da steckt er.', s.V(u, s.bodenY + 3, v), { gross: 1.5, dauer: 2.2, farbe: rum ? '#ffd34d' : '#ffcf9f' }); g.sound(rum ? 'cheer' : 'thud', { vol: .9 }); if (!rum) s.gras.spray({ n: 40, x: u, y: s.bodenY + .5, z: v, rx: 1.5, streu: 4, vy: 4, color: ['#6f9a35', '#8fb84c', '#a9c765'], size: .2, life: 1.1 }); else g.ctx.cam.shake(.3); }
  },
  urteil(s, W) { if (W.innen < .75) return `Amt für Grünflächen: „Vorlage: ${s.motiv.name}. Ergebnis: Salat.“`; if (W.bild > .86 && W.flaeche > .93) return 'Amt für Grünflächen: „Man könnte weinen. Wir tun es auch.“'; if (W.flaeche < .5) return 'Schiedsrichter: „Dann eben Feldhockey im Unterholz.“'; if (W.streifen > .7) return 'Platzwart: „Ordentliche Streifen. Alles von mir gelernt. Im Schlaf.“'; if (W.bild > .7) return `Amt für Grünflächen: „Erkennbar ${s.motiv.id === 'schloss' ? 'eine Kirche' : s.motiv.id === 'l' ? 'ein Buchstabe' : 'ein Vogel'}. Genehmigt.“`; return 'Schiedsrichter: „Es rollt ein Ball. Mehr wollte keiner.“'; },
  ende(g, dt) {
    const s = g.s; s.et += dt; s.vu *= Math.exp(-3 * dt); s.vv *= Math.exp(-3 * dt); s.u += s.vu * dt; s.v += s.vv * dt; s.hy = max(0, s.hy - dt * 2); s.lk = damp(s.lk, 0, 6, dt); this.stelle(s, 0, dt); this.rollen(g, dt); const n = s.zl.length; // die letzte Zeile (Ballprobe) wartet, bis der Ball liegt
    if (s.et > 1.5) s.pan.style.opacity = 1; const k = Math.floor((s.et - 1.9) / .6) + 1; if (k > s.anz && s.anz < n && (s.anz < n - 1 || s.lag)) { s.voll = s.et; s.zl[s.anz].style.opacity = 1; s.stand = s.anz === 0 ? s.basis : s.stand + s.zeilen[s.anz - 1][2]; s.anz++; g.sound(s.anz === n ? 'coin' : 'click', { rate: .9 + s.anz * .1 }); s.sel.textContent = s.stand; g.hud('p', { de: 'Punkte' }, s.stand); if (s.anz === n) { s.pan.querySelector('[data-k]').style.opacity = 1; s.gras.spray({ n: 220, x: -3, y: s.bodenY + 12, z: 2, rx: 34, rz: 22, ry: 6, streu: 3, vy: 2, color: ['#fff', '#f4c531', '#2f8f4e', '#b5392b', '#7fd0f0'], size: .24, life: 3.4, g: 2.2, drag: .8 }); g.sound('applause', { vol: .8 }); } }
    const w = g.input.pressed('enter') || g.input.pressed('jump'); if (s.anz === n && s.et > s.voll + 3.6 || w && s.et > 1) { s.p = s.summe; g.finish(s.summe); }
  },
  stop(g) { const s = g.s; g.ctx.audio.music?.(null); s.motor?.stop?.(); g.ctx.player.setVisible?.(true); if (!s.feld) return; g.ctx.camera.up.set(0, 1, 0); s.feld.weg(); s.gras?.weg(); s.wasser?.weg(); s.bk?.weg(); for (const o of s.eigen) frei(o); g.s = {}; },
};
const QA = new THREE.Quaternion(), AX = new THREE.Vector3();

/** Surrende Messer und fallendes Gras: gefiltertes Rauschen, im Takt der Messer an- und abschwellend */
function schnittTon(ac, out) {
  const n = ac.sampleRate, b = ac.createBuffer(1, n * 2, n), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const q = ac.createBufferSource(); q.buffer = b; q.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2100; f.Q.value = .7; const a = ac.createGain(); a.gain.value = .55; const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 41; const m = ac.createGain(); m.gain.value = .3; o.connect(m).connect(a.gain); q.connect(f).connect(a).connect(out);
  const t = ac.createOscillator(); t.type = 'triangle'; t.frequency.value = 164; const h = ac.createGain(); h.gain.value = .07; t.connect(h).connect(out); q.start(); o.start(); t.start(); return { stop() { for (const x of [q, o, t]) try { x.stop(); } catch { /* schon aus */ } } };
}
