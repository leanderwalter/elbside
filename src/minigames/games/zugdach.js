// Über die Dächer: Auf dem fahrenden Güterzug von hinten bis zur Lok, das vergessene Pausenbrot in der Hand.
// Idee: Jede Sekunde die Frage „noch einen Belag mitnehmen oder lieber sicher ankommen?“. Wer ohne Fehler sammelt, bekommt für jede Scheibe mehr (Serie), aber ein hoher Turm kippt im Wind. Fehler kosten die oberste Scheibe und die Serie, nie das Spiel.
// Schluss: Auf den letzten drei Wagen packt der Lokführer eine Bockwurst aus. Wer vor dem ersten Bissen da ist, bekommt den Zuschlag.
// Aufbau: alles rechnet im Zug (P = Meter ab Zugende, u = seitlich, y über Schienenoberkante). Der Zug fährt auf ctx.world.rail.main[1] über die Elbbrücke zum Hauptbahnhof.
import * as THREE from 'three';
import { Bau, Gleis, Funken, Rufe, Wucht, stoffe, zuegeWeg, tastName, klemm, lerp, daempf, glatt } from '../lib/zugdach-bau.js';
import { wagen, boden, tafel } from '../lib/zugdach-wagen.js';
import { Stulle, BELAG, REIHE } from '../lib/zugdach-stulle.js';
import { regionalzug } from '../lib/draisine-bau.js';

const V = 19, HECK = 2680, ZEIT = 90, LUECKE = 1.5, TIEF = 4.72, KOPF = 1.68, KOPF_TIEF = .8;
const SERIE = [[16, 2], [8, 1.5]], TURM = [10, 14], WURST = 8.5, ANKUNFT = 300, JE_SEK = 25, STURZZEIT = 1; // Serie ab n Scheiben ohne Fehler: Faktor. Turm: ab 10 Scheiben windanfällig, mit 24 voll. Wurst: Sekunden bis zum ersten Bissen
// d(s, u, h) = Belag auf dem Wagen: s ab Wagenende, u seitlich, h über dem Dach
const d = (s, u = 0, h = .8, gold = false) => ({ s, u, h, gold });
const ZUG = [
  ['g', { farbe: '#7c4230', kreide: 0, ks: 8.6, dinge: [d(6), d(10.5, .7)] }],
  ['g', { farbe: '#5d6b5c', luefter: [5.5], nr: 7, dinge: [d(5.5, 0, 1.5), d(10.4, -.9)] }],
  ['c', { kisten: [[.4, 6.2, '#2f6fa3', 16], [8.2, 13.6, '#c2542c', 17]], dinge: [d(3.4, .6), d(7.2, 0, 1.35)] }],
  ['g', { farbe: '#8a5a34', luken: [7.4], kreide: 3, dinge: [d(7.4, -.6, 1.4), d(11, .9)] }],
  ['k', { farbe: '#6b7a52', dinge: [d(3, 1.33), d(6.6, 1.33), d(10, 1.33)] }],
  ['k', { farbe: '#4f6b7a', balken: [4.4, 8.8], dinge: [d(4.4, 0, .9), d(6.6, -1.33), d(8.8, 0, .9)] }],
  ['c', { kisten: [[.4, 13.6, '#d08a2a', 18]], dinge: [d(3.6, -.85), d(7, .85), d(10.4, -.85)] }],
  ['t', { text: 6, dom: [7], dinge: [d(4), d(7, 0, 1.55), d(11)] }],
  ['t', { text: 9, farbe: '#93b0bd', band: '#e8e3d4', dom: [4.5, 9.8], dinge: [d(7.1, .84, .8, true), d(12)] }],
  ['s', { dinge: [d(3, 0, 1.5), d(6.4, .6, 1.7), d(10, -.6, 1.7)] }],
  ['s', { schwarz: 6, dinge: [d(6.6, -.55, 2.9, true), d(10.4, .5, 1.6)] }],
  ['a', { dinge: [d(2.7, 0, .9), d(6.85, 0, .9), d(11, 0, 1.7), d(15.1, 0, .9)] }],
  ['a', { farben: ['#c86a4a', '#e9e0c8', '#7fa7bd', '#ded39c'], dinge: [d(4.7, 0, 1.6), d(8.9, 0, 1.6), d(13, 0, 1.6)] }],
  ['r', { dampf: [4.6, 14.2], koch: 9.4, dinge: [d(4.6, 0, 2.5), d(14.2, 0, 2.5, true)] }],
  ['h', { dinge: [d(3.6, .95), d(7, -.95), d(10.6, .95)] }],
  ['h', { st: 1.75, ph: 2.2, dinge: [d(5, -.9), d(9.4, .9)] }],
  ['w', { dinge: [d(5, .5), d(11, .3), d(17, .36), d(23, .2), d(29.5, .02, .8, true)] }],
  ['c', { kisten: [[.4, 5.6, '#4e8a5c', 16], [8.5, 13.6, '#a8382f', 19]], dinge: [d(7.1, 0, 1.45), d(11, .8)] }],
  ['c', { kisten: [[.4, 3.4, '#dcb23c', null], [5.5, 8.5, '#2f7f86', null], [10.6, 13.6, '#6b4c86', null]], dinge: [d(4.5, 0, 1.4), d(9.6, 0, 1.4)] }],
  ['t', { text: 6, farbe: '#d3c39a', dom: [7], dinge: [d(3.4), d(10.6)] }],
  ['g', { farbe: '#6e3a3f', luken: [4, 9.4], luefter: [6.7], kreide: 2, ks: 11.3, dinge: [d(4, .4, 1.4), d(9.4, -.4, 1.4)] }],
  ['g', { farbe: '#55606b', kreide: 14, ks: 4, dinge: [d(6.5, .9), d(8.5, -.9)] }],
  ['l', {}],
];
/** Hindernisse über dem Gleis: Laufzeit in s, bei der ein ordentlicher Läufer sie trifft (danach alle paar Sekunden weiter) */
const BALKEN = [[8.6, 'v'], [14.6, 'v'], [19.6, 'r'], [24.4, 'v'], [29.8, 'l'], [34.6, 'v'], [38.6, 'v'], [43, 'r'], [47, 'v'], [50.6, 'l'], [53.8, 'v'], [57.2, 'v'], [60.4, 'r'], [63.2, 'v'], [66.4, 'v'], [69.6, 'l'], [72.6, 'v'], [75.8, 'v'], [79, 'r'], [82, 'v'], [85, 'v'], [88, 'v']];
const STURZ = ['Der Rangierer hat dich aufgefangen. Er hat geseufzt.', 'Zwischen den Wagen zieht es. Jetzt weißt du’s.', 'Festgehalten! Das Brot auch. Fast.', 'Kurz unten gewesen. Nichts Besonderes da.', 'Puffer sind zum Puffern da. Nicht zum Wohnen.', 'Lücke gefunden. Sie war auch groß genug.', 'Einmal Erdgeschoss und zurück.', 'Der Schotter lässt grüßen.', 'Das war die Abkürzung. Nach unten.'];
const BONK = ['Bonk! Der Balken war zuerst da.', 'Bonk! Kopf einziehen gilt auch für dich.', 'Bonk! Das Signal zeigte eindeutig Halt.', 'Bonk! Die Bahn hat zurückgewunken.', 'Bonk! Das hat man bis Pratau gehört.', 'Bonk! Sterne, mitten am Tag.', 'Bonk! Ducken ist keine Schande.', 'Bonk! Der Balken beschwert sich auch.', 'Bonk! Größe ist nicht immer von Vorteil.'];
const FAZIT = [[0, 'Trocken Brot. Er kaut tapfer. „Is ooch wat.“'], [3, '„Ooch, Belag. Fast wie zu Hause.“'], [8, '„Na, dit is ’ne Stulle! Da fährt sich’s gleich leichter.“'], [15, 'Er sieht das Brot und nimmt die Mütze ab.'], [22, 'Er weint. Vor Glück. Und wegen der Zwiebel.']];

export default {
  id: 'zugdach', cat: 'geschick', name: { de: 'Über die Dächer' },
  desc: { de: 'Der Lokführer hat sein Pausenbrot vergessen. Er sitzt vorn, du stehst hinten. Dazwischen: 22 Wagen, Schafe und ein Rotorblatt. Sammle Belag und sei in 90 Sekunden bei ihm. Oberleitung ist heute abgeschaltet, nachmachen trotzdem streng verboten.' },
  how: [{ keys: 'W', de: 'Rennen. Ohne kommst du zu spät.' }, { keys: 'A / D', de: 'Lenken, gegen den Wind halten' }, { keys: 'Leertaste', de: 'Springen' }, { keys: 'S', de: 'Ducken, rutschen, festhalten' }],
  place: { x: 1211, z: -146, heading: 1.2 }, radius: 3,
  score: { unit: { de: 'Punkte' }, better: 'high', medals: [1200, 3100, 4300] }, hour: 17.2, weather: 'clear',

  async load(g) {
    const { ctx, s } = g, T = s.stoffe = stoffe(); s.tafel = tafel(); s.gold = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .25, metalness: .75, emissive: '#6b4300', emissiveIntensity: .55 });
    const main = ctx.world.rail?.main, roh = main?.[1]?.length > 3000 ? main[1] : gerade(ctx); s.gl = new Gleis(roh, 1900, 5600); s.heck = HECK; s.wucht = new Wucht(ctx); s.zuege = zuegeWeg(ctx, [0, 1]);
    // Zug
    s.W = []; let p = 0; for (const [art, o] of ZUG) { const w = wagen(art, o, T, s.tafel); w.s0 = p; w.i = s.W.length; p += w.len + LUECKE; w.pos = new THREE.Vector3(); g.add(w.o); s.W.push(w); } s.lang = p - LUECKE; s.lok = s.W.at(-1); s.lokS0 = s.lok.s0; s.riss = null;
    for (const w of s.W) { const h = w.o.children[0]; if (h?.geometry.boundingSphere) h.geometry.boundingSphere.radius += .5; }
    // Beläge
    s.dinge = []; s.belag = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, emissive: '#fff1d0', emissiveIntensity: .13 }); s.brot = new Stulle(T.matt, s.gold); const ringG = new THREE.TorusGeometry(.42, .018, 5, 26), schein = s.schein = new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: .75 }), scheinG = s.scheinG = new THREE.MeshBasicMaterial({ color: '#ffd23e' }); let k = 0; const aus = {};
    for (const w of s.W) for (const q of w.dinge) { const art = q.gold ? 'gold' : REIHE[(k++ * 3 + (k >> 3)) % REIHE.length]; boden(w, q.s, q.u, 4.4, .1, aus); const y = (aus.f && aus.y > 2.6 ? aus.y : 3.6) + q.h, o = new THREE.Group(), m = new THREE.Mesh(s.brot.geo[art], q.gold ? s.gold : s.belag), r = new THREE.Mesh(ringG, q.gold ? scheinG : schein); m.scale.setScalar(q.gold ? 2.7 : 2.3); m.rotation.x = 1.15; m.position.y = -.03; if (q.gold) r.scale.setScalar(1.25); o.add(m, r); o.position.set(q.u, y, w.len / 2 - q.s); w.o.add(o); s.dinge.push({ w, s: q.s, u: q.u, y, art, o, m, da: true, gold: q.gold }); }
    // Portale und Signalarme
    s.balken = BALKEN.map(([t, art]) => ({ s: HECK + V * t + t * 6.35 + 1, art, q: 1e9, im: [], frei: 0 })); for (const art of ['v', 'l', 'r']) { const l = s.balken.filter((b) => b.art === art), [a, b] = portal(art, T); for (const m of [a, b]) { const im = new THREE.InstancedMesh(m.geometry, m.material, l.length); im.castShadow = m.castShadow; im.receiveShadow = true; im.frustumCulled = false; l.forEach((x, i) => { x.i = i; x.im.push(im); }); g.add(im); } for (const x of l) tor(s, x, 0); }
    s.gegen = regionalzug(T, 6); s.gegen.o.visible = false; g.add(s.gegen.o); s.funken = new Funken(260); g.add(s.funken.m); s.rufe = new Rufe(g);
    s.dampf = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), T.rauch, 60); s.dampf.frustumCulled = false; s.puff = []; for (let i = 0; i < 60; i++) { s.puff.push({ t: 0 }); s.dampf.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); } s.dampf.instanceMatrix.needsUpdate = true; g.add(s.dampf); s.pi = 0;
    s.wind = new THREE.InstancedMesh(new THREE.BoxGeometry(1, .012, .012), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .5, depthWrite: false }), 34); s.wind.frustumCulled = false; g.add(s.wind); s.wl = Array.from({ length: 34 }, () => ({ u: g.rnd(-6, 6), v: g.rnd(.1, 3.4), s: g.rnd(-3, 15) }));
    // Figuren
    s.person = g.person({ seed: 1, outfit: 'alltag', ...(ctx.player.look ?? {}) }); s.fig = s.person.object3d; s.fig.rotation.order = 'YXZ'; s.brot.o.userData.hang = true; s.person.hold?.(s.brot.o, 'left'); if (!s.brot.o.parent) { s.brot.o.position.set(-.3, 1.42, -.3); s.fig.add(s.brot.o); s.fest = true; } 
    s.fahrer = g.person({ seed: 141, outfit: 'schaffner', age: 58 }); s.lok.o.add(s.fahrer.object3d); s.fahrer.object3d.position.set(0, 2.62, s.lok.luke.z); s.fahrer.object3d.rotation.y = Math.PI; const kw = s.W.find((w) => w.art === 'r'); s.koch = g.person({ seed: 77, outfit: 'koch', age: 45 }); kw.o.add(s.koch.object3d); s.koch.object3d.position.set(0, 2.75, kw.koch.z); s.koch.object3d.rotation.y = Math.PI; s.kochW = kw; { const b = new Bau(); b.kugel(.05, 0, .02, 0, ['#8f3f22', '#c8683c'], { sy: 3.4, seg: 10 }); s.wurst = new THREE.Group(); const p = new Bau(); p.rohr(.075, .06, .2, 0, -.14, 0, '#f4efe2', { seg: 9 }); for (let i = 0; i < 3; i++) p.rohr(.077, .077, .012, 0, -.1 + i * .06, 0, '#c8402f', { seg: 9 }); s.wurst.add(b.netz(T.matt), p.netz(T.matt)); }
    // Anzeige
    s.el = g.html(hudHtml(s.W, s.lang)); for (const k of ['punkt', 'lok', 'zahl', 'warn', 'wind', 'pfeil', 'satz', 'serie', 'wurst', 'papier', 'biss', 'rest']) s.el[k] = s.el.querySelector('.zd-' + k); s.el.lagen = s.el.querySelector('.zd-lagen');
    ctx.player.setVisible?.(false); neu(g); s.vor = 0; s.cam = { y: 6, u: 0, p: new THREE.Vector3(), l: new THREE.Vector3() }; const q = s.gl.at(HECK, new THREE.Vector3()); await ctx.world.loadAround?.(q.x, q.z, 700); s.laerm = [g.loop('train', { vol: .55 }), g.loop('fahrtwind', { vol: .3 })];
    g.camera((cam, dt) => kamera(g, cam, dt)); zug(g, 0); figur(g, 0);
  },

  start(g) { const { s, ctx } = g; neu(g); s.heck = HECK; s.laeuft = true; g.points = 0; g.timer(ZEIT, () => zuSpaet(g)); ctx.audio.music?.('race'); ctx.audio.play('trainhorn', { vol: .6 }); s.el.classList.add('an'); s.cam.schnitt = true; zug(g, 0); figur(g, 0); satz(g, 'Nach vorn! Der Lokführer hat Hunger.', 2.4); },

  update(g, dt) {
    const { s } = g; s.t += dt; s.wucht.update(); s.zuege.update(); s.heck += V * s.fahrt * dt; umwelt(g, dt); turm(g, dt); duell(g, dt); zug(g, dt);
    const n = Math.max(1, Math.ceil(dt / .0125)); eingabe(g); for (let i = 0; i < n; i++) schritt(g, dt / n); figur(g, dt); s.funken.update(dt); anzeige(g, dt);
  },

  stop(g) { const { s, ctx } = g; ctx.audio.music?.(null); s.wucht?.ende(); ctx.player.setVisible?.(true); s.person?.hold?.(null, 'left'); s.fahrer?.hold?.(null, 'right'); s.wurst?.traverse((o) => o.geometry?.dispose()); s.funken?.weg(); s.wind?.material.dispose(); s.schein?.dispose(); s.scheinG?.dispose(); s.gold?.dispose(); s.belag?.dispose(); s.tafel?.map?.dispose(); s.tafel?.dispose(); s.stoffe?.weg(); },
};

/** Ersatzgleis, falls rail.json fehlt */
function gerade(ctx) { const p = []; for (let i = 0; i < 1200; i++) { const x = 460 + i * .8, z = 3400 - i * 4; p.push(x, ctx.world.height(x, z) + .6, z); } return p; }

function neu(g) {
  const { s } = g; Object.assign(s, { t: 0, P: 1.6, u: 0, y: 3.7, vy: 0, vu: 0, v: 0, drift: 0, amBoden: true, luft: 0, puffer: 0, tief: false, rutsch: 0, duckT: 9, zust: "lauf", zt: 0, boden: null, wt: 0, fahrt: 1, stil: 0, frei: 0, w: s.W[0], kette: 0, boe: 0, boeT: 6, sog: 0, gz: null, gzN: 0, stuerze: 0, bonks: 0, ende: null, corr: new THREE.Vector3(), alt: new THREE.Vector3(), figPos: new THREE.Vector3(), kopf: new THREE.Vector3(), au: 0, av: 0, ruhe: 0, haltJ: false, schritt: 0, hinweis: new Set(), letzteAnim: '', bild: null, warnT: 0, serie: 0, kipp: 0, halt: 0, kippt: 0, duell: null, ohneW: 0, wurstT: 0, knarzt: false, los: g.rnd() * 9 | 0 }); s.fahrer?.hold?.(null, 'right'); s.el?.wurst.classList.remove('da', 'haps'); if (s.el?.serie) serieBild(s);
  while (s.brot.lagen.length) s.brot.runter(); for (const q of s.dinge) { q.da = true; q.o.visible = true; } s.lok.s0 = s.lokS0; s.riss = null; for (const b of s.balken) { b.q = 1e9; b.gewarnt = false; tor(s, b, 0); } for (const w of s.W) for (const h of w.huerden) h.weg = false; s.kochDa = true; if (s.gegen) s.gegen.o.visible = false; wertung(g); if (s.el?.lagen) lagenBild(s);
}

// --- Zug, Gegenzug, Wetter ---
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), OB = new THREE.Object3D(), AUS = {}, AUS2 = {};
function zug(g, dt) {
  const { s } = g, { gl } = s, t = s.t + s.vor;
  for (const w of s.W) { const m = s.heck + w.s0 + w.len / 2, k = w.len * .32; gl.at(m - k, A); gl.at(m + k, B); w.pos.addVectors(A, B).multiplyScalar(.5); w.o.position.copy(w.pos); w.o.position.y += Math.sin(t * 9 + w.i * 2.3) * .008; w.o.rotation.set(Math.atan2(B.y - A.y, k * 2), Math.atan2(A.x - B.x, A.z - B.z), gl.kruemmung(m) * 14 + Math.sin(t * 2.3 + w.i * 1.7) * .007, 'YXZ'); w.o.updateMatrixWorld(true); const nah = Math.abs(w.s0 + w.len / 2 - s.P) < 75; if (nah || w === s.lok) w.tick?.(dt, t); }
  for (const q of s.dinge) if (q.da) { const nah = Math.abs(q.w.s0 + q.s - s.P) < 70; q.o.visible = nah; if (nah) { q.o.rotation.y = t * 2.4 + q.s; q.o.position.y = q.y + Math.sin(t * 3 + q.s) * .06; } }
  if (dt) dampfUndRauch(g, dt);
}
/** Wolken schrumpfen vor der Kamera, damit die Figur immer zu sehen bleibt */
function dampfUndRauch(g, dt) {
  const { s } = g, K = g.ctx.camera.position; if ((s.rt = (s.rt ?? 0) - dt) < 0) { s.rt = .16; for (const q of [5, 14.2]) { C.set(.2, 4.2, s.lok.len / 2 - q); s.lok.o.localToWorld(C); puff(s, C, .16, 1.5, 1.3, .35); } }
  for (const w of s.W) if (w.dampf) for (const q of w.dampf) { const z = (s.t + q.s * .37) % 2.7; q.an = z > 1.45; q.bald = z > 1.05; if (Math.abs(w.s0 + q.s - s.P) < 60 && (q.pt = (q.pt ?? 0) - dt) < 0) { q.pt = q.an ? .05 : .12; if (q.bald) { C.set((Math.random() - .5) * .3, 3.9, w.len / 2 - q.s); w.o.localToWorld(C); puff(s, C, q.an ? .2 : .1, q.an ? 7.5 : 1.2, q.an ? .75 : .4, .97); } } if (q.an && !q.war && Math.abs(w.s0 + q.s - s.P) < 22) g.sound('spray', { vol: .35, pos: w.o.position }); q.war = q.an; }
  for (let i = 0; i < s.puff.length; i++) { const q = s.puff[i]; if (q.t <= 0) continue; q.t -= dt; const f = Math.exp(-dt * 1.6); q.vx *= f; q.vz *= f; q.vy *= Math.exp(-dt * 1.1); q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const k = 1 - q.t / q.T, nah = klemm((Math.hypot(q.x - K.x, q.y - K.y, q.z - K.z) - 3) / 7, 0, 1), r = q.t <= 0 ? 0 : q.r * (1 + k * 3.2) * Math.min(1, q.t / q.T * 2.5) * nah; OB.position.set(q.x, q.y, q.z); OB.rotation.set(0, i, 0); OB.scale.setScalar(r); OB.updateMatrix(); s.dampf.setMatrixAt(i, OB.matrix); } s.dampf.instanceMatrix.needsUpdate = true;
}
/** Wölkchen, wird vom Fahrtwind nach hinten gezogen (mit = Anteil der Zuggeschwindigkeit) */
function puff(s, p, r, auf, leben, mit) { const h = s.gl.heading(s.heck + s.P), q = s.puff[s.pi = (s.pi + 1) % s.puff.length], v = V * mit; Object.assign(q, { x: p.x, y: p.y, z: p.z, vx: -Math.sin(h) * v, vz: -Math.cos(h) * v, vy: auf, t: leben, T: leben, r }); }

function umwelt(g, dt) {
  const { s } = g, ws = s.heck + s.P;
  // Seitenwind: auf der Elbbrücke und am Rotorblatt, in Böen mit Ansage
  s.boeT -= dt; if (s.boeT < 0) { if (s.boeN) { s.boeN = 0; s.boeT = 2.2 + g.rnd() * 2.2; } else { const zone = ws > 3240 && ws < 3860, blatt = s.w.art === 'w'; if ((zone || blatt || s.P > 60 && g.rnd() < .35) && !s.ende) { s.boeN = (zone && !blatt ? 1 : g.rnd() < .5 ? -1 : 1) * (zone ? 1.5 : blatt ? .95 : 1.05); s.boeT = 1.9 + g.rnd() * 1.2; g.sound('whoosh', { vol: .5, rate: .6 }); hinweis(g, 'wind', 'Seitenwind! Gegenlenken oder ducken und festhalten.'); } else s.boeT = 1.4; } }
  s.boe = daempf(s.boe, s.boeN || 0, 2.6, dt); s.laerm?.[1]?.setVolume?.(.25 + Math.abs(s.boe) * .4);
  // Gegenzug
  if (!s.gz && s.gzN < 2 && s.P > [128, 316][s.gzN] && !s.ende) { s.gzN++; s.gz = { s: ws + 235, hupe: false }; s.gegen.o.visible = true; }
  if (s.gz) { const z = s.gz; z.s -= 27 * dt; const G = s.gegen; for (let i = 0; i < G.teile.length; i++) { const m = z.s + 10 + i * 26.6, o = G.teile[i]; s.gl.at(m, o.position, -4.15); o.rotation.set(0, s.gl.heading(m) + Math.PI, 0); } const q = z.s - ws, L = G.teile.length * 26.6; if (!z.hupe && q < 170) { z.hupe = true; g.sound('trainhorn', { vol: .8, rate: 1.15 }); hinweis(g, 'gegen', 'Gegenzug! Erst drückt er, dann zieht er.'); }
    s.sog = daempf(s.sog, q < 6 && q > -L + 4 ? q > -14 ? 2.1 : -1.35 : 0, 7, dt); if (q < 4 && !z.da) { z.da = true; s.wucht.wackel(.45); g.sound('whoosh', { vol: 1, rate: .7 }); g.sound('train', { vol: .9, rate: 1.4 }); } if (q < 0 && q > -L) s.wucht.wackel(.14); if (q < -L - 120) { s.gz = null; s.gegen.o.visible = false; s.sog = 0; } }
  // Kupplung vor der Lok
  if (!s.riss && s.W.length - 2 === s.w.i && s.P - s.w.s0 > 1.2) { s.riss = { t: 0 }; g.sound('clank', { vol: 1 }); g.sound('metal', { vol: .8, rate: .7 }); s.wucht.wackel(.5); s.rufe.ruf('Ratsch!', s.kopf, { farbe: '#ffd23e' }); satz(g, 'Die Kupplung reißt! Rennen, dann springen!', 3.4); C.set(0, 1, -s.w.len / 2 - .7); s.w.o.localToWorld(C); s.funken.los({ x: C.x, y: C.y, z: C.z, n: 40, farbe: ['#ffd86b', '#ff9a3d', '#fff'], streu: 5, auf: 1, g: 9, leben: .7, gross: .05 }); }
  if (s.riss) { s.riss.t += dt; s.lok.s0 = s.lokS0 + 2.05 * glatt(.4, 3.8, s.riss.t); }
  // Hindernisse
  for (const b of s.balken) { const q = b.s - ws, weg = s.ende && !s.ende.spaet && q > -1 ? 2 : q < 0 && q > -40 ? glatt(-.2, -2.6, q) : b.frei; if (Math.abs(weg - b.frei) > .004) tor(s, b, weg); b.eta = q / (V * s.fahrt + s.v + .01); if (!b.gewarnt && b.eta < 1.05 && q > 0 && !s.ende) { b.gewarnt = true; g.sound('count', { vol: .35, rate: b.art === 'v' ? 1 : 1.3 }); } }
}

/** Tor stellen. weg 0..1: Hinter der Figur weicht es nach oben oder zur Seite aus, sonst fährt der Balken durch die Kamera. 2 = ganz weg (Schlussbild) */
function tor(s, b, weg) { b.frei = weg; const k = Math.min(1, weg); s.gl.at(b.s, OB.position, b.art === 'r' ? k * 4 : b.art === 'l' ? -k * 4 : 0, b.art === 'v' ? k * 5.5 : 0); OB.rotation.set(0, s.gl.heading(b.s), 0); OB.scale.setScalar(weg > 1 ? 0 : 1); OB.updateMatrix(); for (const im of b.im) { im.setMatrixAt(b.i, OB.matrix); im.instanceMatrix.needsUpdate = true; } OB.scale.setScalar(1); }
/** Hoher Turm: Wind legt ihn schief. Gegenlenken oder ducken richtet ihn auf, sonst fliegen die obersten drei Scheiben */
function turm(g, dt) {
  const { s } = g, n = s.brot.lagen.length, w = s.boe + s.sog, hoch = klemm((n - TURM[0]) / TURM[1], 0, 1), gut = s.tief || Math.abs(s.ix) > .3 && Math.sign(s.ix) === -Math.sign(w);
  s.halt = daempf(s.halt, gut ? 1 : 0, 5, dt); const ziel = Math.abs(w) < .35 || s.ende || s.zust !== 'lauf' ? 0 : Math.sign(w) * hoch * lerp(1.5, .15, klemm(s.halt * 1.5, 0, 1)); s.kipp = daempf(s.kipp, ziel, Math.abs(ziel) > Math.abs(s.kipp) ? 1.15 : 3.4, dt); s.brot.neig = s.kipp * .62 * (1 + Math.sin(s.t * 11) * .06);
  const a = Math.abs(s.kipp); if (a > .5 && !s.knarzt) { s.knarzt = true; g.sound('squeak', { vol: .5, rate: .7 }); hinweis(g, 'turm', 'Der Turm kippt! Gegen den Wind lenken oder ducken.'); } else if (a < .3) s.knarzt = false;
  if (a > 1) { s.kippt++; s.kipp *= .2; s.halt = 1; g.sound('crash', { vol: .35, rate: 1.5 }); g.sound('whoosh', { vol: .7, rate: 1.3 }); s.wucht.wackel(.35); reisst(g); verlier(g, 3, 'Turm gekippt!', true); }
}
/** Schluss: Der Lokführer packt eine Bockwurst aus, sobald du auf den letzten drei Wagen bist */
function duell(g, dt) {
  const { s } = g, e = s.el; let d = s.duell; if (!d) { if (s.ende || s.zust !== 'lauf' || s.w.i < s.W.length - 3 || g.left == null) return; d = s.duell = { t: 0, T: Math.min(WURST, g.left), z: 99 }; s.fahrer.hold?.(s.wurst, 'right'); s.fahrer.play?.('wave'); s.fahrer.say?.('Dann eben Bockwurst!', 2.6); satz(g, 'Er packt eine Bockwurst aus! Sei vor dem ersten Bissen da!', 3); e.wurst.classList.add('da'); g.ctx.audio.music?.('tense'); g.sound('paper', { vol: .8 }); }
  if (d.aus || s.ende) return; d.t += dt; const rest = d.T - d.t, z = Math.ceil(rest); e.papier.style.width = klemm(rest / d.T, 0, 1) * 100 + '%'; if (z !== d.z) { d.z = z; e.rest.textContent = Math.max(0, z); if (z > 0) g.sound('count', { vol: .4, rate: z < 4 ? 1.35 : 1 }); }
  if (rest <= 0) { d.aus = true; e.wurst.classList.add('haps'); s.fahrer.play?.('eat'); g.sound('bite', { vol: 1 }); satz(g, 'Haps. Er kaut. Dein Brot nimmt er trotzdem.', 2.6); s.wurstT = 2.2; }
}
const faktor = (s) => SERIE.find(([n]) => s.serie >= n)?.[1] ?? 1;
/** Serie gerissen */
function reisst(g) { const { s } = g; if (faktor(s) > 1) g.sound('error', { vol: .4 }); s.serie = 0; serieBild(s); }
function serieBild(s) { const f = faktor(s), e = s.el.serie; e.textContent = f > 1 ? '×' + String(f).replace('.', ',') : s.serie > 2 ? 'Serie ' + s.serie : ''; e.className = 'zd-serie' + (f > 1.5 ? ' top' : f > 1 ? ' gut' : ''); }

// --- Figur: Eingabe und Bewegung ---
function eingabe(g) {
  const { s } = g, I = g.input; s.ix = I.axis('x'); s.renn = I.down('fwd') || I.down('sprint') || I.axis('y') > .5; const ab = I.down('back') || I.axis('y') < -.5; if (I.pressed('jump')) s.puffer = .13; s.haltJ = I.down('jump');
  if (ab && !s.tief && s.zust === 'lauf') { s.duckT = 0; if (s.amBoden && s.v > 3.6) { s.rutsch = .5; g.sound('whoosh', { vol: .3, rate: 1.4 }); } } s.tief = ab && s.zust === 'lauf';
}
function schritt(g, dt) {
  const { s } = g; s.zt += dt; s.frei -= dt; s.puffer -= dt; s.duckT += dt; s.rutsch -= dt; const ws0 = s.heck + s.P; let w = s.w, sl = s.P - w.s0;
  if (s.zust === 'ende') { s.P = daempf(s.P, s.lok.s0 + s.lok.ziel + .15, 8, dt); s.u = daempf(s.u, 0, 8, dt); s.y = daempf(s.y, 3.74, 12, dt); s.v = s.vu = s.drift = s.vy = 0; s.amBoden = true; return; } // Übergabe: vor der Luke
  if (s.zust === 'sturz') { // erst an der Kante hängen, dann hochziehen, dann aufs Dach
    const k = s.zt / s.zd, a = glatt(0, .22, k), b = glatt(.58, 1, k); s.v = 0; s.vu = 0; s.P = lerp(lerp(s.vonP, s.hangP, a), s.zielP, b); s.u = lerp(lerp(s.vonU, s.hangU, a), s.zielU, b); s.y = lerp(lerp(s.vonY, s.zielY - 1.45, a), s.zielY, glatt(.3, .8, k)); s.w = s.hangW; if (k >= 1) { s.zust = s.ende ? 'spaet' : 'lauf'; s.zt = 0; s.y = s.zielY; s.amBoden = true; s.frei = 1.1; wagenSuche(s); } return balkenPruefen(g, dt, true); }
  if (s.zust === 'kante') { const k = s.zt / s.zd; s.P = lerp(s.vonP, s.zielP, glatt(.45, 1, k)); s.y = lerp(s.vonY, s.zielY, glatt(0, .8, k)); s.v = 2.4; if (k >= 1) { s.zust = s.ende ? 'spaet' : 'lauf'; s.zt = 0; s.vy = 0; s.amBoden = true; } wagenSuche(s); return balkenPruefen(g, dt, true); }
  const steif = s.zust === 'bonk' || s.zust === 'stolper', f0 = s.amBoden ? s.boden : null, k = f0?.k;
  // vorwärts
  let ziel = s.zust === 'ende' || s.zust === 'spaet' ? 0 : s.zust === 'bonk' ? 0 : s.zust === 'stolper' ? 1.4 : s.tief ? s.rutsch > 0 ? 7.2 : 2.3 : s.renn ? 7.6 : 5.5; if (k === 'korn') ziel *= .56; if (k === 'auto' && steil(w, sl, s.u) > .3) ziel *= .72; s.v = daempf(s.v, ziel, s.amBoden ? steif ? 12 : 7.5 : 2.6, dt);
  if (steif && s.zt > (s.zust === 'bonk' ? .95 : .6)) { s.zust = 'lauf'; s.zt = 0; }
  // seitlich
  const griff = s.tief ? .16 : 1, last = 1 + s.brot.lagen.length * .017; let schub = s.boe * last * griff + s.sog * last * griff - s.gl.kruemmung(ws0) * V * V * -2.1 * griff; if (f0?.schub) schub += f0.schub(s.u, sl); if (!s.amBoden) schub *= .55; if (s.zust !== 'lauf') schub *= .1;
  s.drift = daempf(s.drift, schub, 5, dt); const vz = s.zust === 'lauf' ? s.ix * (s.tief ? 1.9 : s.renn ? 3.1 : 3.6) : 0; s.vu = daempf(s.vu, vz, s.amBoden ? 13 : 6, dt); let nu = s.u + (s.vu + s.drift) * dt, nP = s.P + s.v * dt;
  // S hält an Kanten fest
  if (s.tief && s.amBoden) { const a = blick(s, s.P + .3 + s.v * .045, s.u, s.y); if (a < s.y - .75) { nP = s.P; if (s.v > 3) { g.sound('squeak', { vol: .4 }); wolke(g, 6, ['#cfc8b8', '#a9a294']); } s.v = 0; s.rutsch = 0; } if (blick(s, s.P, nu + Math.sign(nu - s.u) * .12, s.y) < s.y - .75) nu = s.u; }
  // Wand voraus oder seitlich?
  const st = s.amBoden ? .36 : s.vy > 1 ? .04 : .26; let q = wand(s, nP, s.u, s.y + st); if (q && nP > s.P) { if (q.y - s.y < 1.4) return kante(g, nP + .38, q.y, .34 + (q.y - s.y) * .25); nP = s.P; s.v = 0; } q = wand(s, nP, nu, s.y + st); if (q) { nu = s.u; if (Math.abs(s.ix) > .4 && q.y - s.y < .75 && s.amBoden && s.wt > .22) { s.u += Math.sign(s.ix) * .3; return kante(g, nP, q.y, .32); } s.wt = (s.wt ?? 0) + dt; } else s.wt = 0;
  s.P = nP; s.u = nu; wagenSuche(s); w = s.w; sl = s.P - w.s0;
  // Sprung, Schwerkraft, Landung
  const kann = s.amBoden || s.luft < .11 && s.vy <= 0; if (s.puffer > 0 && kann && s.zust === 'lauf') { s.puffer = 0; s.vy = k === 'korn' ? 5.4 : 6.05; s.v = Math.max(s.v, k === 'korn' ? 4.6 : s.renn ? 7 : 5.8); s.amBoden = false; s.luft = 1; s.boden = null; s.rutsch = 0; g.sound('jump', { vol: .6 }); s.kette = 0; if (k === 'korn') wolke(g, 10, ['#efc65a', '#d9a93f']); }
  boden(w, sl, s.u, s.y, s.amBoden ? .36 : s.vy > 0 ? -.02 : .32, AUS);
  if (s.amBoden) { if (AUS.f && AUS.y > s.y - .42) { const nh = AUS.y; if (nh < s.y - .1 && AUS.f.k !== 'auto') { s.y = Math.max(nh, s.y - 5 * dt); } else s.y = daempf(s.y, nh, 26, dt); s.boden = AUS.f; s.vy = 0; s.luft = 0; if (AUS.f.k === 'schaf' && !s.tief) huepf(g, 0); } else { s.amBoden = false; s.luft = 0; s.vy = Math.min(0, s.vy); s.boden = null; } }
  else {
    s.luft += dt; const auf = s.vy > 0; let gr = auf ? s.haltJ || s.hopst ? 16.5 : 34 : 21; if (s.tief && AUS.f) gr = 34; const wind = aufwind(s, w, sl); if (wind) { gr -= wind; s.vy = Math.min(s.vy, 4.4); if (!s.wf) { s.wf = true; g.sound('whoosh', { vol: .6, rate: .8 }); s.rufe.ruf('Lüfter!', s.kopf); } } else s.wf = false; s.vy = Math.max(-15, s.vy - gr * dt); s.y += s.vy * dt; if (s.vy < 0) s.hopst = false;
    if (AUS.f && s.vy <= 0 && s.y <= AUS.y + .02) { const vv = s.vy; s.y = AUS.y; s.boden = AUS.f; landen(g, AUS.f, vv, sl); }
    else if (s.vy < 0) { const r = blickWand(s, s.P + .5, s.u, s.y); if (r && r.y - s.y < 1.15 && r.y - s.y > .05 && s.y > 2.2) return kante(g, s.P + .8, r.y, .34 + (r.y - s.y) * .25); }
    if (s.y < 1.55) return sturz(g);
  }
  for (const q of w.dampf ?? []) if (q.an && Math.abs(sl - q.s) < .75 && Math.abs(s.u) < .75 && s.y < 4.6 && s.vy < 5) { s.vy = 8.6; s.hopst = true; s.amBoden = false; s.boden = null; s.luft = 1; g.sound('spray', { vol: .7, rate: 1.3 }); s.wucht.wackel(.2); s.rufe.ruf('Dampfaufzug!', s.kopf, { farbe: '#fff' }); s.stil += 15; }
  if (w.koch && s.kochDa && Math.abs(sl - w.koch.s) < 1.0 && s.y < 4.6) { s.kochDa = false; s.brot.drauf('senf', 80); s.stil += 0; s.rufe.ruf('Senf vom Koch! +80', s.kopf, { farbe: '#ffd23e' }); g.sound('pickup'); s.koch.say?.('Mit Senf, Mensch!', 2); wertung(g); }
  // Hürden
  if (s.frei <= 0 && s.zust === 'lauf') for (const h of w.huerden) if (!h.weg && Math.abs(sl - h.s) < h.d / 2 + .16 && s.u + .2 > h.u0 && s.u - .2 < h.u1 && s.y < h.y1 - .12) { h.weg = true; if (h.weich) { s.v *= .3; s.rufe.ruf('Ups, Verzeihung!', s.kopf); g.sound('thud', { vol: .4 }); s.zust = 'stolper'; s.zt = .2; } else { s.zust = 'stolper'; s.zt = 0; s.frei = .9; g.sound('metal', { vol: .7 }); reisst(g); verlier(g, 1, 'Autsch!'); s.wucht.wackel(.4); } }
  // Beläge
  for (const q of s.dinge) if (q.da && q.w === w && Math.abs(q.s - sl) < .72 && Math.abs(q.u - s.u) < .62 && q.y - s.y > -.55 && q.y - s.y < 2.25) nimm(g, q);
  balkenPruefen(g, dt, false);
  if (w === s.lok && s.zust === 'lauf' && sl > w.ziel && (s.amBoden || sl > w.ziel + .5)) lieferung(g);
}
function wagenSuche(s) { let i = s.w.i; while (i < s.W.length - 1 && s.P > (s.W[i].s0 + s.W[i].len + s.W[i + 1].s0) / 2) i++; while (i > 0 && s.P < (s.W[i - 1].s0 + s.W[i - 1].len + s.W[i].s0) / 2) i--; if (s.w !== s.W[i]) { s.w = s.W[i]; s.neuW = true; } }
const wagenBei = (s, P) => { let i = s.w.i; if (i < s.W.length - 1 && P > (s.W[i].s0 + s.W[i].len + s.W[i + 1].s0) / 2) i++; return s.W[i]; };
/** Bodenhöhe an anderer Stelle des Zugs (oder -1e9) */
function blick(s, P, u, y) { const w = wagenBei(s, P); return boden(w, P - w.s0, u, y, .4, AUS2).y; }
/** Fläche, die höher ist als eine Stufe: steht da eine Wand? */
function wand(s, P, u, bis) { const w = wagenBei(s, P), sl = P - w.s0; let r = null; for (const f of w.boden) { if (sl < f.a || sl > f.b || u < f.l || u > f.r || f.stufe) continue; const h = f.f ? f.f(sl, u) : f.y; if (h == null || h <= bis || r && r.y > h) continue; r = { y: h, f }; } return r; }
const blickWand = (s, P, u, y) => wand(s, P, u, y);
function steil(w, sl, u) { boden(w, sl + .15, u, 4.4, .1, AUS2); const a = AUS2.y; boden(w, sl - .1, u, 4.4, .1, AUS2); return a - AUS2.y; }
function aufwind(s, w, sl) { for (const [a, b] of w.aufwind ?? []) if (sl > a && sl < b && Math.abs(s.u) < 1 && s.y < 5.1) return 24; return 0; }
function kante(g, P, y, zd = .4) { const { s } = g; s.zust = 'kante'; s.zt = 0; s.zd = zd; s.vonP = s.P; s.zielP = P; s.vonY = s.y; s.zielY = y; s.vy = 0; s.amBoden = false; s.boden = null; s.rutsch = 0; g.sound('thud', { vol: .5 }); g.sound('step', { vol: .6 }); }

function landen(g, f, vv, sl) {
  const { s } = g; if (f.k === 'schaf') return huepf(g, vv); s.amBoden = true; s.luft = 0; s.vy = 0; s.kette = 0; s.lande = s.t; if (s.zust !== 'lauf') return;
  if (f.k === 'auto') { f.auto.an = 2.2; g.sound('horn', { vol: .35, rate: 1.25 + g.rnd() * .3 }); g.sound('metal', { vol: .5 }); if (vv < -3) { s.stil += 10; s.rufe.ruf('+10', s.kopf, { farbe: '#ffe08a' }); } } else g.sound('land', { vol: klemm(-vv / 10, .2, .8) });
  if (f.k === 'korn') wolke(g, 14, ['#efc65a', '#d9a93f', '#c08a28']); else if (vv < -4) wolke(g, 6, ['#cfc8b8', '#a9a294']); if (vv < -7) s.wucht.wackel(.16);
}
/** Schaf als Trampolin */
function huepf(g, vv) {
  const { s } = g, w = s.w, sl = s.P - w.s0; let b = null, bd = 9; for (const a of w.tier ?? []) { const q = Math.hypot(a.s - sl, a.u - s.u); if (q < bd) { bd = q; b = a; } } const schwarz = b && w.tier.indexOf(b) === w.opt.schwarz;
  if (s.tief) { s.amBoden = true; s.vy = 0; s.luft = 0; if (b && s.zust === 'lauf') hinweis(g, 'schaf2', 'Auf Schafen liegt man weich.'); return; }
  const hoch = s.puffer > 0 || s.haltJ && vv < -1; s.puffer = 0; s.vy = schwarz ? 9 : hoch ? 7.5 : 4.7; s.hopst = true; s.amBoden = false; s.boden = null; s.luft = 1; if (b) b.v = -(schwarz ? 8 : 5.5); g.sound('baa', { vol: .7, rate: .85 + g.rnd() * .5 }); g.sound('bounce', { vol: .5 }); wolke(g, 5, ['#fffaf0', '#f3ead6']);
  if (vv < -1) { s.kette++; const n = Math.min(40, s.kette * 5); s.stil += n; s.rufe.ruf(schwarz ? 'Mäh! +' + n : ['Mäh', 'Määh', 'Mäh!', 'Bäh'][s.kette % 4] + ' +' + n, s.kopf, { farbe: schwarz ? '#ffd23e' : '#fff' }); hinweis(g, 'schaf', 'Beim Aufkommen springen: höher hüpfen.'); wertung(g); }
}
function balkenPruefen(g, dt, sicher) {
  const { s } = g, ws = s.heck + s.P; for (const b of s.balken) { const alt = b.q; b.q = b.s - ws; if (!(alt > 0 && b.q <= 0) || alt > 30 || s.ende) continue; g.sound('whoosh', { vol: .75, rate: 1.1 }); s.wucht.wackel(.12); if (sicher) continue;
    const kopf = s.y + (s.tief ? KOPF_TIEF : KOPF), voll = b.art === 'v', trifft = voll ? kopf > TIEF && s.y < 5.5 : (b.art === 'r' ? s.u > -.26 : s.u < .26) && s.y + (s.tief ? KOPF_TIEF : KOPF) > 3.86 && s.y < 4.7;
    if (trifft && s.frei <= 0) { s.zust = 'bonk'; s.zt = 0; s.frei = 1.6; s.bonks++; s.vy = Math.min(s.vy, 0); g.sound('hit', { vol: 1 }); g.sound('clank', { vol: .7 }); s.wucht.wackel(.75); s.wucht.zeitlupe(.32, .3); reisst(g); verlier(g, 2, 'BONK!', true); spruch(g, BONK, s.bonks); sterne(g); }
    else if (!trifft && (voll ? s.y + KOPF > TIEF && s.tief : Math.abs(s.u) < 1.3 && s.zust === 'lauf')) { const knapp = voll ? s.duckT < .42 : Math.abs(s.u) < .62, n = knapp ? 30 : 10; s.stil += n; s.rufe.ruf(knapp ? 'Haarscharf! +30' : '+10', s.kopf, { farbe: knapp ? '#ffd23e' : '#fff', gross: knapp }); wertung(g); } }
}
function sturz(g) {
  const { s } = g; let P = s.P + .2, w = wagenBei(s, P); const start = P; for (let i = 0; i < 240; i++, P += .15) { w = wagenBei2(s, P); const sl = P - w.s0, u = w.mitte ? w.mitte(sl) : 0; const a = boden(w, sl, u, 4.4, .1, AUS2); if (a.f && a.y > 3 && a.f.k !== 'tief' && !w.huerden.some((h) => Math.abs(h.s - sl) < .8)) break; }
  // Hängepunkt: vor der Stirnwand oder, bei einem Sturz zur Seite, neben der Dachkante
  const sl = P - w.s0, m = w.mitte ? w.mitte(sl) : 0, vorn = !(boden(w, sl - .45, m, 4.4, .1, AUS2).y > 3), r = Math.sign(s.u - m) || 1; let q = m; if (!vorn) while (Math.abs(q - m) < 2 && boden(w, sl, q + r * .06, 4.4, .1, AUS2).f) q += r * .06;
  Object.assign(s, { vonP: s.P, vonU: s.u, vonY: s.y, hangW: w, zielP: P + .3, zielU: m, hangP: vorn ? P - .42 : P, hangU: vorn ? klemm(s.u, m - .7, m + .7) : q + r * .42, seit: vorn ? 0 : r }); s.w = w; s.neuW = true; s.zielY = Math.max(3, boden(w, sl + .3, m, 4.4, .1, AUS2).y); s.zust = 'sturz'; s.zt = 0; s.zd = STURZZEIT; s.vy = 0; s.drift = 0; s.frei = 2; g.sound('whoosh', { vol: .6, rate: 1.6 }); g.sound('crash', { vol: .35 }); s.wucht.wackel(.5); if (s.ende) return; s.stuerze++; reisst(g); verlier(g, 1, 'Hoppla!'); spruch(g, STURZ, s.stuerze);
}
/** Spott der Reihe nach, ab dem dritten Fehler nur noch jedes zweite Mal */
const spruch = (g, l, n) => { if (n < 4 || n % 2) satz(g, l[(g.s.los + n) % l.length], 2.2); };
const wagenBei2 = (s, P) => { let i = s.w.i; while (i < s.W.length - 1 && P > s.W[i].s0 + s.W[i].len + .7) i++; return s.W[i]; };

// --- Beläge, Wertung, Ende ---
function nimm(g, q) { const { s } = g; q.da = false; q.o.visible = false; const f0 = faktor(s); s.serie++; const f = faktor(s), wert = (q.gold ? 200 : 50) * f; s.brot.drauf(q.art, wert); const n = s.brot.lagen.length, b = BELAG[q.art]; g.sound(q.gold ? 'coin' : 'pickup', { rate: 1 + Math.min(.9, s.serie * .05), vol: .8 }); if (f > f0) { g.sound('levelup', { vol: .6 }); s.rufe.ruf(f > 1.5 ? 'Alles doppelt!' : 'Serie! Alles ×1,5', s.kopf, { farbe: '#ffd23e', gross: true }); hinweis(g, 'serie', 'Ohne Fehler sammeln: Jede Scheibe zählt mehr.'); } else s.rufe.ruf(q.gold ? `GOLDENE GURKE +${wert}` : `${b.name} +${wert}`, s.kopf, { farbe: b.f, gross: q.gold }); serieBild(s); q.o.getWorldPosition(C); const h = s.gl.heading(s.heck + s.P); s.funken.los({ x: C.x, y: C.y, z: C.z, n: q.gold ? 26 : 10, farbe: [b.f, '#fff'], v: [-Math.sin(h) * (V + s.v), 1.5, -Math.cos(h) * (V + s.v)], streu: 2.2, g: 6, zieh: .5, leben: .55, gross: .032 }); if (q.gold) s.wucht.zeitlupe(.22, .5); wertung(g); lagenBild(s); if (n === 1) hinweis(g, 'belag', 'Jede Scheibe bringt Punkte. Und fängt Wind.'); }
/** oberste n Scheiben fliegen davon */
function verlier(g, n, ruf, gross) { const { s } = g; let weg = 0; for (let i = 0; i < n; i++) { const l = s.brot.runter(); if (!l) break; weg += l.wert; l.m.position.copy(l.welt); g.add(l.m); const h = s.gl.heading(s.heck + s.P), k = .55 + Math.random() * .3; (s.flug ??= []).push({ m: l.m, vx: -Math.sin(h) * V * k + (Math.random() - .5) * 5, vz: -Math.cos(h) * V * k + (Math.random() - .5) * 5, vy: 4 + Math.random() * 3, t: 2.2, w: 6 + Math.random() * 8 }); } s.rufe.ruf(weg ? `${ruf} −${weg}` : ruf, s.kopf, { farbe: '#ff9a7a', gross }); wertung(g); lagenBild(s); }
function wertung(g) { const { s } = g; g.points = Math.round(s.stil + s.brot.wert); if (s.laeuft) g.hud('points', { de: 'Punkte' }, g.points); }
function lagenBild(s) { const l = s.brot.lagen; s.el.lagen.innerHTML = l.map((x) => `<i style="background:${BELAG[x.art].f}"></i>`).join(''); s.el.zahl.textContent = l.length; s.el.lagen.classList.remove('hupf'); void s.el.lagen.offsetWidth; s.el.lagen.classList.add('hupf'); }
function lieferung(g) {
  const { s, ctx } = g, rest = Math.max(0, g.left ?? 0), n = s.brot.lagen.length, brot = s.brot.wert, vorWurst = !!s.duell && !s.duell.aus; g.left = null; s.el.wurst.classList.remove('da'); s.fahrer.hold?.(null, 'right'); s.zust = 'ende'; s.zt = 0; s.ende = { t: 0, punkte: Math.round(s.stil + brot + ANKUNFT + (vorWurst ? ANKUNFT : 0) + rest * JE_SEK), text: FAZIT.filter(([k]) => n >= k).at(-1)[1] + (vorWurst ? ' Die Bockwurst packt er wieder ein.' : ' Zur Bockwurst, die er schon angebissen hat.'), rest, n, vorWurst }; s.v = 0; s.tief = false; s.kochDa = false; s.rufe.leer(); ctx.audio.music?.(null); g.sound('success'); s.wucht.zeitlupe(.5, .4); s.person.hold?.(null, 'left'); s.fahrer.hold?.(s.brot.o, 'left'); if (s.fest || !s.brot.o.parent) { s.fahrer.object3d.add(s.brot.o); s.brot.o.position.set(-.3, 1.42, -.3); } s.person.play?.('cheer'); s.letzteAnim = 'cheer'; s.fahrer.play?.('eat'); g.sound('bite', { vol: .8 }); for (const b of s.balken) b.gewarnt = true;
  g.hud('points', { de: 'Punkte' }, s.ende.punkte); ctx.ui.banner?.({ de: 'Mahlzeit!' }, { de: `${n} ${n === 1 ? 'Scheibe' : 'Scheiben'} Belag, ${rest.toFixed(1).replace('.', ',')} s übrig${vorWurst ? ', schneller als die Wurst' : ''}` }, { ms: 2600 }); s.lok.o.localToWorld(C.set(0, 5, s.lok.luke.z)); for (let i = 0; i < 3; i++) s.funken.los({ x: C.x, y: C.y, z: C.z, n: 24, farbe: ['#8ecb48', '#ffd45a', '#e2584a', '#fff'], v: [-Math.sin(s.gl.heading(s.heck + s.P)) * V, 3, -Math.cos(s.gl.heading(s.heck + s.P)) * V], streu: 3.4, g: 5, zieh: .15, leben: 1.6, gross: .07, flach: .4 });
}
function zuSpaet(g) {
  const { s, ctx } = g; if (s.ende) return; const p = Math.round(s.stil + s.brot.wert); if (s.zust !== 'sturz' && s.zust !== 'kante') { s.zust = 'spaet'; s.zt = 0; } /* wer gerade hängt, klettert erst hoch */ s.el.wurst.classList.remove('da'); s.kipp = 0;
  s.ende = { t: 0, punkte: p, text: p < g.spec.score.medals[0] ? `Zu spät. Auf dem Brot liegen ${p} Punkte, aber der Lokführer steht schon am Kiosk und hat eine Bockwurst in der Hand.` : 'Hauptbahnhof. Der Lokführer steht schon am Kiosk und hat eine Bockwurst in der Hand. Das Brot nimmt er für morgen.', spaet: true }; ctx.audio.music?.(null); g.sound('fail', { vol: .5 }); ctx.ui.banner?.({ de: 'Hauptbahnhof!' }, { de: 'Zu spät, der Hunger war schneller' }, { ms: 2600 });
}
const hinweis = (g, k, t) => { const { s } = g; if (s.hinweis.has(k) || s.ende) return; s.hinweis.add(k); satz(g, t, 2.8); };
function satz(g, t, sek) { const e = g.s.el.satz; e.textContent = t; e.classList.add('da'); g.s.satzT = sek; }
function wolke(g, n, farbe) { const { s } = g, h = s.gl.heading(s.heck + s.P), p = s.figPos; s.funken.los({ x: p.x, y: p.y + .05, z: p.z, n, farbe, v: [-Math.sin(h) * V * .85, 1, -Math.cos(h) * V * .85], streu: 1.8, g: 8, zieh: 1.2, leben: .55, gross: .055, raum: .2 }); }
function sterne(g) { const { s } = g, h = s.gl.heading(s.heck + s.P), p = s.figPos; s.funken.los({ x: p.x, y: p.y + 1.5, z: p.z, n: 18, farbe: ['#ffd23e', '#fff', '#ff9a3d'], v: [-Math.sin(h) * V, 1.5, -Math.cos(h) * V], streu: 2.2, g: 3, zieh: .2, leben: .9, gross: .035 }); }

// --- Darstellung ---
function anim(s, n, o) { if (s.letzteAnim === n && !o?.once) return; s.letzteAnim = n; if (n === 'lauf') { s.person.play?.('serve'); s.mv = null; } else s.person.play?.(n, o); }
function figur(g, dt) {
  const { s } = g, w = s.w, sl = s.P - w.s0, f = s.fig, p = s.figPos; A.set(s.u, s.y, w.len / 2 - sl); w.o.localToWorld(A); if (s.neuW) { s.neuW = false; B.set(s.u, s.y, s.altW ? s.altW.len / 2 - (s.P - s.altW.s0) : A.z); if (s.altW && Math.abs(s.P - s.altP) < 1.2) { s.altW.o.localToWorld(B); s.corr.add(B.sub(A)); if (s.corr.length() > .6) s.corr.set(0, 0, 0); } } s.altW = w; s.altP = s.P; s.corr.multiplyScalar(Math.exp(-dt * 9)); p.copy(A).add(s.corr); f.position.copy(p); s.kopf.set(p.x, p.y + 2.15, p.z);
  const h = w.o.rotation.y, vq = s.vu; f.rotation.y = h - klemm(vq * .11, -.4, .4) + (s.zust === 'ende' ? 0 : 0); s.nz = daempf(s.nz ?? 0, klemm(-(s.boe + s.sog) * .09 - vq * .035, -.3, .3), 7, dt); f.rotation.z = s.nz + w.o.rotation.z; let rx = 0, sy = 1; const rut = s.tief && s.amBoden && (s.rutsch > 0 || s.v > 3.4);
  if (s.zust === 'bonk') { anim(s, 'dead'); rx = 0; } else if (s.zust === 'stolper') anim(s, 'stumble'); else if (s.zust === 'sturz' || s.zust === 'kante') { anim(s, 'climb'); if (s.zust === 'sturz' && s.seit) f.rotation.y = h + s.seit * Math.PI / 2 * (1 - glatt(.55, 1, s.zt / s.zd)); } else if (s.zust === 'ende') anim(s, 'cheer'); else if (s.zust === 'spaet') anim(s, 'sad'); else if (rut) { anim(s, 'sit'); rx = .5; } else if (s.tief && s.amBoden) anim(s, 'kneel'); else if (!s.amBoden && s.luft > .09) anim(s, s.vy < -7 ? 'fall' : 'jump'); else anim(s, 'lauf');
  if (rut) f.position.y -= .28; f.rotation.x = s.nx = daempf(s.nx ?? 0, rx, 14, dt); if (s.letzteAnim === 'lauf') { const v = Math.round((s.v + (s.renn ? .4 : 0)) * 3) / 3; if (s.mv !== v) { s.mv = v; s.person.setSpeed?.(v); } if (s.amBoden && dt && (s.schritt -= dt * s.v) < 0 && s.v > 1) { s.schritt = 1.25; g.sound('step', { vol: .28, rate: .9 + Math.random() * .25 }); if (s.boden?.k === 'korn') wolke(g, 4, ['#efc65a', '#d9a93f']); } }
  if (dt) { const ax = (s.vu + s.drift - s.av) / dt; s.av = s.vu + s.drift; s.brot.update(Math.min(dt, .033), klemm(ax, -40, 40) - s.boe * 7 - s.sog * 5 + Math.sin(s.t * 7) * s.v * .12, klemm((s.v - (s.avv ?? s.v)) / dt, -30, 30) + (s.amBoden ? 0 : s.vy * .5)); s.avv = s.v; } s.person.update?.(dt);
  // Ansprechpartner
  const L = s.lok, dk = s.P - s.kochW.s0 - s.kochW.koch.s; s.fahrer.update?.(dt); s.koch.object3d.position.y = daempf(s.koch.object3d.position.y, dk > -11 && dk < 3 ? 2.75 : 1.4, 6, dt); s.koch.update?.(dt); if (dk > -10 && !s.kochW.gruss && s.laeuft) { s.kochW.gruss = true; s.koch.play?.('wave'); } if (!s.laeuft) s.kochW.gruss = false; if (s.w === L && !s.ende && !s.winkt) { s.winkt = true; if (!s.duell?.aus) s.fahrer.play?.('wave'); s.fahrer.say?.('Meine Stulle!', 2.5); } if (!s.laeuft) s.winkt = false;
  for (const q of s.flug ?? []) { q.t -= dt; q.vy -= 9 * dt; const m = Math.exp(-dt * .7); q.vx *= m; q.vz *= m; q.m.position.x += q.vx * dt; q.m.position.y += q.vy * dt; q.m.position.z += q.vz * dt; q.m.rotation.x += q.w * dt; q.m.rotation.z += q.w * .6 * dt; if (q.t <= 0) q.m.removeFromParent(); } if (s.flug) s.flug = s.flug.filter((q) => q.t > 0);
  if (s.ende) { s.ende.t += dt; if (!s.ende.spaet) { s.fahrt = lerp(1, .55, glatt(.5, 4, s.ende.t)); } if (s.ende.t > (s.ende.spaet ? 2.4 : 3.3)) { if (s.ende.spaet && s.ende.punkte < g.spec.score.medals[0]) g.fail(s.ende.text); else g.finish(s.ende.punkte, { text: s.ende.text }); } }
  { const F = s.fahrer.object3d, k = s.ende && !s.ende.spaet ? glatt(.5, 1.3, s.ende.t) : 0; F.position.y = 2.72 + k * .34; F.rotation.y = Math.PI + k * 2.35; } // mit der Stulle klettert er heraus und dreht sich zur Kamera
  windBild(s, dt); const P = g.ctx.player; P.pos.set(p.x, p.y, p.z); P.heading = h; P.object3d?.position.copy(P.pos);
}
function windBild(s, dt) { const m = s.wind, k = Math.min(1, Math.abs(s.boe) + Math.abs(s.sog) * .7), r = Math.sign(s.boe + s.sog) || 1; m.visible = k > .12; if (!m.visible) return; m.material.opacity = k * .5; const ws = s.heck + s.P, h = s.gl.heading(ws); for (let i = 0; i < s.wl.length; i++) { const q = s.wl[i]; q.u += r * dt * (11 + i % 5 * 2) * (.5 + k); q.s -= dt * 9; if (q.u * r > 7) { q.u = -7 * r; } if (q.s < -4) q.s += 19; s.gl.at(ws + q.s, OB.position, q.u, 3.4 + q.v); OB.rotation.set(0, h + .5 * r, 0); OB.scale.set(.9 + i % 4 * .5, 1, 1); OB.updateMatrix(); m.setMatrixAt(i, OB.matrix); } m.instanceMatrix.needsUpdate = true; }

function kamera(g, cam, dt) {
  const { s } = g, c = s.cam; if (!s.laeuft) { if (g.running) return; s.vor += dt; s.heck = HECK - 420 + s.vor % 22 * V; zug(g, dt); figur(g, dt); const a = s.vor * .16, ws = s.heck + s.P; s.gl.at(ws + 5.2 + Math.sin(a) * 1.2, cam.position, 2.6 - Math.cos(a) * .5, 5.9); s.gl.at(ws - .6, c.l, -.35, 4.75); cam.lookAt(c.l); fov(cam, 58); return; }
  const ws = s.heck + s.P;
  if (s.ende && !s.ende.spaet) { const k = glatt(0, 1.2, s.ende.t), L = s.lok, wl = s.heck + L.s0 + 17.3, a = lerp(-.5, .55, glatt(0, 3.4, s.ende.t)); s.gl.at(wl + 4.3 - a * .7, B, 2.3 + a * .7, 5.35); s.gl.at(wl + .1, C, -.15, 4.6); cam.position.lerp(B, k < 1 ? Math.min(1, dt * 7 + k * k) : 1); c.l.lerp(C, k < 1 ? Math.min(1, dt * 7 + k * k) : 1); cam.lookAt(c.l); fov(cam, lerp(cam.fov, 44, Math.min(1, dt * 4))); s.wucht.kamera(cam, s.t); return; }
  const duck = s.tief ? 1 : 0; c.d = daempf(c.d ?? 0, duck, 9, dt); c.y = c.schnitt ? s.y : daempf(c.y, Math.max(s.y, 2.6), s.y < c.y ? 6 : 4.2, dt); c.u = c.schnitt ? s.u : daempf(c.u, s.u, 6, dt); const zurueck = 5.3 + (s.v - 5.5) * .16 - c.d * .7; c.schnitt = false;
  s.gl.at(ws - zurueck, cam.position, c.u * .62, c.y + 2.62 - c.d * .85); s.gl.at(ws + 7.5, c.l, c.u * .5, c.y + .55 - c.d * .15); cam.lookAt(c.l); cam.rotation.z += klemm(-(s.boe + s.sog) * .012 - s.gl.kruemmung(ws) * 26, -.06, .06) + Math.sin(s.t * 2.3) * .003; fov(cam, daempf(cam.fov, 62 + klemm(s.v - 5.5, 0, 2.6) * 2.6 + (s.riss && s.w !== s.lok ? 3 : 0), 5, dt)); s.wucht.kamera(cam, s.t);
}
function fov(cam, f) { if (Math.abs(cam.fov - f) > .02) { cam.fov = f; cam.updateProjectionMatrix(); } }

function anzeige(g, dt) {
  const { s } = g, e = s.el; const ges = s.lokS0 + s.lok.ziel; e.punkt.style.left = klemm(s.P / s.lang * 100, 0, 100) + '%'; e.lok.textContent = s.w === s.lok ? 'Lok!' : `${Math.max(0, Math.round(ges - s.P))} m`;
  if ((s.satzT = (s.satzT ?? 0) - dt) < 0) e.satz.classList.remove('da');
  let b = null; if (!s.ende) for (const q of s.balken) if (q.eta > 0 && q.eta < 1.35 && (!b || q.eta < b.eta)) b = q; const an = b && (b.art === 'v' ? s.y + KOPF > TIEF - .3 : true); if (e.bz !== (an ? b.art : '')) { e.bz = an ? b.art : ''; e.warn.className = 'zd-warn' + (an ? ' da ' + b.art : ''); e.warn.innerHTML = an ? { v: '<b>▼</b><span>Ducken</span>', r: '<b>◀</b><span>Nach links</span>', l: '<b>▶</b><span>Nach rechts</span>' }[b.art] : ''; } if (an) e.warn.style.setProperty('--k', klemm(1 - b.eta / 1.35, 0, 1));
  const wi = s.boe + s.sog; e.wind.classList.toggle('da', Math.abs(wi) > .35 || Math.abs(s.kipp) > .5); e.wind.classList.toggle('not', Math.abs(s.kipp) > .5); e.pfeil.textContent = wi > 0 ? (Math.abs(wi) > 1.2 ? '▶▶▶' : '▶▶') : Math.abs(wi) > 1.2 ? '◀◀◀' : '◀◀';
  if (g.left != null && g.left < 10 && !s.eng) { s.eng = true; if (!s.duell) { g.ctx.audio.music?.('tense'); satz(g, 'Gleich Hauptbahnhof! Renn!', 2.5); } } if (g.left == null || g.left > 11) s.eng = false; e.classList.toggle('eng', !s.ende && (g.left != null && g.left < 10 || !!s.duell && !s.duell.aus));
  if (s.wurstT > 0 && (s.wurstT -= dt) <= 0) e.wurst.classList.remove('da'); if (!s.renn && s.zust === 'lauf') { if ((s.ohneW += dt) > 7) hinweis(g, 'renn', `Renn! Sonst fährt dir die Zeit davon. „${tastName(g, 'fwd', 'Rennen', 'sprint')}“ gedrückt halten.`); } else if (s.renn) s.ohneW = 0;
}
function hudHtml(W, lang) {
  const F = { g: '#8a5a3c', c: '#3f7fae', k: '#e3b548', t: '#b9c2c6', s: '#f5efdf', a: '#8fb8d0', r: '#a03a36', h: '#a37b4e', w: '#ffffff', l: '#c8402f' };
  return `<style>.zd{opacity:0;transition:opacity .3s}.an .zd{opacity:1}.zd-zug{position:absolute;left:56%;bottom:calc(var(--ui,16px)*1.5);width:min(50%,56em);transform:translateX(-50%);height:calc(var(--ui,16px)*1.1);filter:drop-shadow(0 2px 3px #0009)}.zd-zug i{position:absolute;bottom:0;height:62%;border-radius:2px 2px 1px 1px;box-shadow:inset 0 -3px 0 #0004}.zd-zug i.l{height:86%;border-radius:4px 6px 1px 1px}.zd-punkt{position:absolute;bottom:78%;width:0;transition:left .1s linear}.zd-punkt:before{content:"";position:absolute;left:-.42em;bottom:0;width:.84em;height:.84em;background:#ffd23e;border:2px solid #14110f;border-radius:50% 50% 50% 0;transform:rotate(-45deg)}.zd-lok{position:absolute;right:0;bottom:115%;font:800 calc(var(--ui,16px)*1.05)/1 var(--schrift-plakat,sans-serif);color:#f3ead6;text-shadow:0 1px 3px #000c}
.zd-brot{position:absolute;right:calc(var(--ui,16px)*1.6);bottom:calc(var(--ui,16px)*1.5);width:calc(var(--ui,16px)*4.6);text-align:center;filter:drop-shadow(0 2px 4px #0009)}.zd-brot:before,.zd-brot:after{content:"";display:block;height:calc(var(--ui,16px)*.85);background:linear-gradient(#e2b170,#b87d3e);border-radius:.3em}.zd-brot:before{border-radius:1.2em 1.2em .3em .3em}.zd-lagen{display:flex;flex-direction:column-reverse}.zd-lagen i{display:block;height:calc(var(--ui,16px)*.34);margin:1px -.2em 0;border-radius:.3em;box-shadow:inset 0 -2px 0 #0003}.zd-lagen i:nth-child(3n){margin:1px .1em 0 -.1em}.zd-lagen.hupf{animation:zdh .25s}@keyframes zdh{40%{transform:translateY(-.5em) scale(1.08)}}.zd-zahl{position:absolute;right:112%;bottom:0;font:800 calc(var(--ui,16px)*2.5)/1 var(--schrift-plakat,sans-serif);color:#f3ead6;text-shadow:0 2px 4px #000b}
.zd-serie{position:absolute;right:112%;bottom:calc(var(--ui,16px)*2.7);font:800 calc(var(--ui,16px)*1)/1 var(--schrift-plakat,sans-serif);color:#f3ead6;text-shadow:0 2px 4px #000b;white-space:nowrap}.zd-serie.gut{font-size:calc(var(--ui,16px)*1.7);color:#ffd23e}.zd-serie.top{font-size:calc(var(--ui,16px)*2);color:#ff9a3d}
.zd-wurst{position:absolute;right:calc(var(--ui,16px)*1.6);top:calc(var(--ui,16px)*5.4);width:calc(var(--ui,16px)*12);padding:.55em .7em .7em;background:rgb(12 38 37/.88);border:2px solid #c9a25a;border-radius:.3em;font:800 calc(var(--ui,16px)*.95)/1.1 var(--schrift-plakat,sans-serif);color:#f3ead6;opacity:0;translate:2em 0;transition:opacity .25s,translate .25s}.zd-wurst.da{opacity:1;translate:0}.zd-wurst b{position:absolute;right:.5em;top:.32em;font-size:1.7em;line-height:1;color:#ffd23e}.zd-roh{position:relative;height:1.5em;margin-top:.7em;border-radius:.75em;background:linear-gradient(#dd7a4a,#a8472a 70%,#8a3520);box-shadow:inset 0 .22em .1em -.1em #fff6}.zd-papier{position:absolute;left:-.15em;top:-.15em;bottom:-.15em;width:100%;border-radius:.3em;background:repeating-linear-gradient(100deg,#f6f1e4 0 .7em,#e8dfca .7em .8em,#c8402f .8em .95em,#e8dfca .95em 1.05em);box-shadow:.12em 0 .2em #0007}.zd-biss{position:absolute;right:-.3em;top:-.1em;width:1.9em;height:1.7em;border-radius:50%;background:rgb(12 38 37);opacity:0}.haps .zd-biss{opacity:1}.haps b{opacity:0}
.em-finger .zd-zug{left:48.5%;width:43%}.em-finger .zd-brot{bottom:auto;top:calc(62px*var(--et-z,1));right:calc(var(--ui,16px)*1.2);width:calc(var(--ui,16px)*3.4)}.em-finger .zd-zahl{bottom:auto;top:0;font-size:calc(var(--ui,16px)*2)}.em-finger .zd-serie{bottom:auto;top:calc(var(--ui,16px)*2.2)}.em-finger .zd-lagen i{height:calc(var(--ui,16px)*.19)}.em-finger .zd-wurst{right:calc(var(--ui,16px)*10.6);top:calc(66px*var(--et-z,1));width:calc(var(--ui,16px)*10)}
.zd-warn{position:absolute;left:50%;top:15%;transform:translateX(-50%);text-align:center;font:800 calc(var(--ui,16px)*1.35)/1 var(--schrift-plakat,sans-serif);text-transform:uppercase;color:#14110f;background:#ffd23e;padding:.3em .75em .34em;opacity:0;border:3px solid #14110f;box-shadow:0 .2em .6em #0007}.zd-warn.da{opacity:1;scale:calc(.8 + var(--k)*.45)}.zd-warn b{display:block;font-size:1.3em;line-height:.9}.zd-warn.r{left:33%}.zd-warn.l{left:67%}
.zd-wind{position:absolute;left:50%;top:27%;transform:translateX(-50%);font:800 calc(var(--ui,16px)*1.25)/1 var(--schrift-plakat,sans-serif);color:#fff;text-shadow:0 2px 5px #000b;opacity:0;transition:opacity .2s;letter-spacing:.04em}.zd-wind.da{opacity:1}.zd-wind.not{color:#ff7a55;scale:1.35}
.zd-satz{position:absolute;left:50%;bottom:calc(var(--ui,16px)*4.6);transform:translateX(-50%);font:600 calc(var(--ui,16px)*1.2)/1.25 var(--schrift-text,sans-serif);color:#fff;background:rgb(12 38 37/.82);padding:.4em .9em;border-radius:.2em;opacity:0;transition:opacity .25s;white-space:nowrap}.zd-satz.da{opacity:1}
.zd-eng{position:absolute;inset:0;box-shadow:inset 0 0 calc(var(--ui,16px)*7) #b5392b;opacity:0}.eng .zd-eng{animation:zde 1s infinite}@keyframes zde{0%{opacity:.55}100%{opacity:.1}}</style>
<div class="zd"><div class="zd-eng"></div><div class="zd-zug">${W.map((w) => `<i class="${w.art}" style="left:${w.s0 / lang * 100}%;width:${w.len / lang * 100}%;background:${F[w.art]}"></i>`).join('')}<div class="zd-punkt"></div><div class="zd-lok"></div></div><div class="zd-brot"><div class="zd-lagen"></div><div class="zd-zahl">0</div><div class="zd-serie"></div></div><div class="zd-wurst">Bockwurst<b class="zd-rest"></b><div class="zd-roh"><div class="zd-biss"></div><div class="zd-papier"></div></div></div><div class="zd-warn"></div><div class="zd-wind">Wind <span class="zd-pfeil"></span></div><div class="zd-satz"></div></div>`;
}

// --- Modelle am Gleis ---
/** Portal (v) über beide Gleise oder einseitiger Signalarm (l, r). -> [matt, licht] */
function portal(art, T) {
  const b = new Bau(), l = new Bau(), GELB = '#f0b81e', SCHW = '#1d1e20';
  if (art === 'v') { for (const u of [-6.7, 2.85]) { b.box(.22, 6.1, .22, u, -.6, -.22, '#8f969a'); b.box(.22, 6.1, .22, u, -.6, .22, '#8f969a'); for (let i = 0; i < 7; i++) b.stab([u, .1 + i * .75, i % 2 ? -.2 : .2], [u, .85 + i * .75, i % 2 ? .2 : -.2], .035, '#7d8488'); b.box(.7, .5, 1, u, -.7, 0, '#a9a69d'); } b.box(9.6, .1, .5, -1.92, 5.42, 0, '#8f969a'); for (let i = 0; i < 12; i++) for (const z of [-.22, .22]) b.stab([-6.6 + i * .79, i % 2 ? 5.42 : 4.95, z], [-5.81 + i * .79, i % 2 ? 4.95 : 5.42, z], .03, '#7d8488'); for (let i = 0; i < 24; i++) b.box(.4, .24, .56, -6.52 + i * .4, 4.72, 0, i % 2 ? SCHW : GELB);
    for (const [u, f] of [[-.9, '#ff4a33'], [.95, '#5dff7e'], [-4.9, '#ff4a33']]) { b.box(.5, .95, .16, u, 5.5, .2, SCHW); l.rohr(.1, .1, .03, u, f === '#5dff7e' ? 5.82 : 6.18, .29, f, { achse: 'z', seg: 14 }); } }
  else { const m = art === 'r' ? 1 : -1, u = m > 0 ? 2.45 : -2.05; b.rohr(.12, .1, 6, u, -.5, 0, '#8f969a', { seg: 10 }); b.box(.6, .5, .6, u, -.6, 0, '#a9a69d'); const L = Math.abs(u) - .06; for (let i = 0; i < 6; i++) b.box(L / 6 + .004, .72, .14, m * (.06 + (i + .5) * L / 6), 4.0, 0, i % 2 ? '#f4efe2' : '#c8372a'); b.stab([u, 5.4, 0], [m * .3, 4.74, 0], .035, '#7d8488'); b.box(.86, .86, .06, m * .62, 4.8, .06, '#1f5fa8'); const P = -m; b.box(.42, .14, .03, m * .62 - P * .06, 5.16, .1, '#fff'); for (let i = 0; i < 5; i++) b.box(.06, .46 - i * .1, .03, m * .62 + P * (.12 + i * .055), 5.0 + i * .05, .1, '#fff'); l.rohr(.09, .09, .05, m * .2, 4.62, .1, '#ffb13d', { achse: 'z', seg: 12 }); }
  const x = b.netz(T.matt), y = l.leer ? new Bau().box(.01, .01, .01, 0, 0, 0, '#000').netz(T.licht, false) : l.netz(T.licht, false); y.castShadow = false; return [x, y];
}
