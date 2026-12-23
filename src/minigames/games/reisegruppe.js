// "Folgen Sie dem Schirm!": Schlangenspiel mit Touristen in der echten Altstadt. Jedes Foto bringt eine Busladung, geschnitten wird von Radlern, Blaskapelle und dir selbst. Wer im Bus sitzt, ist sicher, zum Schluss zählt das Einsteigen doppelt.
import * as THREE from 'three';
import { Schar, Zeichen, Raster, figur, badge, bodenring, decal, tint, join, zu, durchblick, SKIN, HAIR } from '../lib/reisegruppe-figuren.js';
import { edition } from '../../core/edition.js';
import { baueBus, baueSchirm, baueEiswagen, baueRad, polaroid, probefotos, hindernisse, CSS } from '../lib/reisegruppe-bau.js';

const DAUER = 100, BOX = [-224, -162, 208, 134], MAX = 236, SCHRITT = .25, CAP = 2400, ABSTAND = 1.3, VORNE = 2.1, START = { x: -41, z: 5, h: -Math.PI / 2 }, BUS = { x: -43.4, z: -5.6, r: 6, tx: -48, tz: -8.5 }, FINALE = 22, RUF = 30; // BUS: Einstiegskreis und Tür; FINALE: ab so vielen Restsekunden zählt der Bus doppelt; RUF: Reichweite des Pfiffs
// Fotomotive: Kreismitte (x, z), Blickziel fürs Polaroid (tx, ty, tz)
const ORTE = [
  { id: 'rathaus', name: 'Altes Rathaus', x: -4, z: -15, tx: -2, ty: 9, tz: -35, text: '1524 war Sintflut angesagt. Der Bürgermeister ging mit Bier auf den Dachboden.' },
  { id: 'luther', name: 'Lutherdenkmal', x: -5.9, z: 4.4, tx: -5.9, ty: 4, tz: -7.8, text: 'Drei Kellen Mörtel kamen vom König persönlich. Den Rest machten die Maurer.' },
  { id: 'kirche', name: 'Stadtkirche', x: 53, z: -21, tx: 62, ty: 16, tz: -21, text: 'Oben im Turm wohnten bis 1945 Leute. Bitte keine Fragen zum Aufzug.' },
  { id: 'bugenhagen', name: 'Bugenhagenhaus', x: 114, z: -56, tx: 134, ty: 5, tz: -47, text: 'Ältestes evangelisches Pfarrhaus der Welt, sagt man. Klingeln verboten.' },
  { id: 'kapelle', name: 'Fronleichnamskapelle', x: 78, z: 7, tx: 97, ty: 5, tz: 12, text: 'Klein genug, dass sie ganz aufs Bild passt. Endlich.' },
  { id: 'weber', name: 'Geburtshaus Weber', x: -192, z: -1, tx: -200, ty: 6, tz: 13, text: 'Wilhelm Weber, Einheit Wb. Die Autos hier sagen es bis heute weiter.' },
  { id: 'brauhaus', name: 'Kuckucksbier, Markt 6', x: 20, z: 26, tx: 23, ty: 6, tz: 46, text: '1524 brauten 172 Hausbesitzer selbst. Heute: Bitte weitergehen.' },
  { id: 'kugel', name: 'Hochwasserkugel', x: -72, z: 112, tx: -62, ty: 5, tz: 92, text: '1432 kam die Elbe fast bis zum Markt. Bitte nicht nachmessen.' },
  { id: 'zeughaus', name: 'Zeughaus', x: -13, z: -156, tx: -40, ty: 7, tz: -160, text: 'Da ist Zeug drin. Mehr steht nicht auf dem Zettel.' },
  { id: 'wc', name: 'Öffentliches WC (50 Cent)', x: 152, z: 44, tx: 160, ty: 3, tz: 34, text: 'Meistbesuchtes Motiv der Tour. Jedes Mal.' },
  { id: 'automat', name: 'Parkautomat von 1998', x: -204, z: -38, tx: -212, ty: 2, tz: -46, text: 'Nimmt keine Karten, keine Scheine, kein Mitleid.' },
  { id: 'schlagloch', name: 'Historisches Schlagloch', x: 176, z: -88, tx: 190, ty: 1, tz: -92, text: 'Echt erhalten. Die Stadt pflegt es seit Jahren nicht.' },
];
const GRUPPEN = [
  { n: 'Kegelclub Gütersloh', c: ['#d8423a', '#c23630', '#e2574b'], hut: 'kappe', hc: '#f4efe6', eis: 1 },
  { n: 'Klasse 8b aus Halle', c: ['#3fb6c9', '#f2b632', '#e2618f', '#6fbf4a', '#7d6bd0'], hut: 'kappe', hc: '#30343a', p: .4, s: .88, bag: 1, eis: 2 },
  { n: 'Seniorenbund, beige', c: ['#dccbaa', '#cfbd98', '#e6d9bf', '#c7b48e'], hut: 'sonnenhut', hc: '#ece0c6', p: .8, eis: 1.4 },
  { n: 'Kirchenchor Uppsala', c: ['#2f6fb5', '#f3c93f'], hut: 'sonnenhut', hc: '#f3c93f', p: .35, eis: .8 },
  { n: 'Betriebsausflug Finanzamt', c: ['#8d949b', '#7b838b', '#a2a8ad'], hut: null, eis: 0 },
  { n: 'Regenponcho-Freunde Den Haag', c: ['#f08322', '#f5943a'], hut: 'kapuze', p: 1, eis: 1 },
  { n: 'Junggesellinnenabschied Zerbst', c: ['#ee6fae', '#f58fc0', '#ffffff'], hut: 'sonnenhut', hc: '#ffffff', p: .5, eis: 1.2 },
  { n: 'Angelverein Roßlau', c: ['#5c8a4e', '#6f9a5c', '#4d7742'], hut: 'sonnenhut', hc: '#7f8c4e', p: .8, eis: 1 },
  { n: 'Fotokurs der Volkshochschule', c: ['#7a55b0', '#8d6ac2'], hut: 'kappe', hc: '#7a55b0', p: .5, kam: 1, eis: .5 },
  { n: 'Shantychor Aken', c: ['#27405f', '#eef1f3'], hut: 'kappe', hc: '#eef1f3', p: .9, eis: 1 },
];
const ZIELFARBE = ['#ffd23f', '#57d4ff', '#9be84f'], EIS = [[15, 14], [100, 45], [-128, 2], [92, -66], [-120, -44]];
const WITZ = {
  rad: ['Klingeling! Gruppe geteilt.', 'Der Radweg war hier. Sagt der Radler.', 'Radfahrer 1, Reisegruppe 0.', '„Gibt’s hier Rücksicht?“ – „Nur mit Termin.“'],
  selbst: ['Die Gruppe hat sich selbst überholt.', 'Knoten! Wer hat den Knoten gemacht?', 'Vorne grüßt hinten. Hinten geht nach Hause.'],
  band: ['Der Rest tanzt jetzt der Kapelle hinterher.', 'Die Tuba war überzeugender als du.', 'Polonaise! Leider ohne dich.'],
  gluehwein: ['Glühweinpause. Unabgesprochen.', 'Zwei Becher mit Schuss, null Disziplin.', '„Nur kurz die Hände wärmen!“ Sie lügen.'],
  eis: ['Eispause. Unabgesprochen.', 'Zwei Kugeln Schoko, null Disziplin.', '„Nur ganz kurz!“ Sie lügen.'],
};
/** Glühweinbecher fürs Schild */
const becher = (c, f = '#fff') => { c.fillStyle = f; c.beginPath(); c.roundRect?.(20, 24, 20, 23, 4); c.fill(); c.strokeStyle = f; c.lineWidth = 4; c.beginPath(); c.arc(41, 34, 6, -1.5, 1.5); c.stroke(); c.lineWidth = 3; c.beginPath(); for (const x of [25, 32]) { c.moveTo(x, 20); c.quadraticCurveTo(x + 4, 16, x, 12); } c.stroke(); };
/** Ring in Striche zerlegen: gestrichelt heißt Falle, durchgezogen heißt Ziel */
const strich = (geo, an = 2, aus = 2) => { const I = geo.index.array, o = []; for (let i = 0; i < I.length; i += 6) if (i / 6 % (an + aus) < an) o.push(...I.subarray(i, i + 6)); geo.setIndex(o); return geo; };
const pick = (g, a) => a[Math.min(a.length - 1, g.rnd() * a.length | 0)], hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v;

const O1 = { x: 0, y: 0, z: 0, dx: 0, dz: 0 }, P2 = { x: 0, y: 0, z: 0, h: 0 }, P1 = new THREE.Vector3(), M1 = new THREE.Matrix4(), C1 = new THREE.Color();

export default {
  id: 'reisegruppe', cat: 'stadt', name: { de: 'Folgen Sie dem Schirm!' }, desc: { de: 'Der Bus steht im Halteverbot, du hast 100 Sekunden Altstadt. Jedes Foto bringt neue Leute. Wer einsteigt, ist sicher. Wer in den letzten 20 Sekunden einsteigt, zählt doppelt.' },
  get how() { return [{ keys: 'WASD', de: 'Richtung vorgeben, gelaufen wird von allein' }, { keys: 'Leertaste', de: 'Pfeifen: Radler halten an, Verlorene kommen zurück' }, { keys: 'Shift', de: 'Rennen, solange die Puste reicht' }, { keys: 'Kreise', de: 'Drinbleiben, bis es klickt. Nicht durch die eigene Gruppe laufen!' }, edition.winter ? { keys: 'Glühwein', de: 'Großer Bogen! Wer ihn riecht, ist weg' } : { keys: 'Eiswagen', de: 'Großer Bogen! Wer Eis sieht, ist weg' }, { keys: 'Bus', de: 'Hinlaufen, und alle steigen ein. Früh sicher, spät doppelt' }]; },
  place: { x: START.x, z: START.z, heading: START.h }, radius: 3, hour: 11, weather: 'clear',
  score: { unit: { de: 'Punkte' }, label: { de: 'Gruppe' }, better: 'high', medals: [20, 100, 120] },

  async load(g) {
    const { ctx, world } = g, s = g.s; ctx.player.setVisible?.(false); s.fov = ctx.camera.fov; s.winter = !!edition.winter; if (!ctx.query.has('test')) g.seed = (g.seed ^ Date.now()) >>> 0; // jede Tour anders, nur im Test gleich
    // Haltestelle freiräumen, Bus hinstellen, dann erst die Wege rechnen
    const weg = ctx.furniture?.frei?.([{ x: BUS.x, z: BUS.z, r: BUS.r - .4 }, { x: -49.5, z: -11.5, r: 2.8 }]); if (typeof weg === 'function') g.off.push(weg);
    const bus = baueBus(); bus.position.set(-49.5, world.height(-49.5, -9), -9); bus.rotation.y = .03; g.add(bus); s.bus = bus; g.collider({ type: 'box', x: -49.5, z: -9, w: 2.7, d: 12.2, rot: .03, y1: bus.position.y + 3.4 });
    const fertig = await hindernisse(ctx, BOX), wagen = EIS.map(([x, z]) => world.collideCircle(x, z, 1.4, world.height(x, z))); s.R = new Raster(world, ...BOX, 2, .75); fertig(); for (let j = 0; j < s.R.h; j++) for (let i = 0; i < s.R.w; i++) { const k = j * s.R.w + i, p = s.R.pos(k); for (const { x, z } of wagen) { const d = hyp(p.x - x, p.z - z); if (d < 2) s.R.free[k] = 0; else if (d < 8.4) s.R.clear[k] = Math.min(s.R.clear[k], 0); } } // Wege machen einen Bogen um das Eis
    s.orte = ORTE.map((o) => { const k = s.R.snap(o.x, o.z), p = k < 0 ? o : s.R.pos(k), f = s.R.field(p.x, p.z); return { ...o, x: p.x, z: p.z, f, y: world.height(p.x, p.z) }; }).filter((o) => s.R.dist(o.f, START.x, START.z) < 900);
    // Wege für Radler: jedes Straßenende mit jedem
    const enden = [[-216, -2], [-216, -40], [-76, -152], [70, -140], [200, -88], [200, 80], [200, 46], [-68, 126]].map(([x, z]) => ({ x, z, f: s.R.field(x, z, 3) })); s.wege = [];
    for (const a of enden) for (const b of enden) if (a !== b) { const w = s.R.way(b.f, a.x, a.z, 1); if (w.length > 120) s.wege.push(w); }
    s.loop = []; const eck = [[-30, 21], [95, 41], [148, 42], [122, -10], [100, -68], [30, -66], [-56, -50], [-54, 6]]; for (let i = 0; i < eck.length; i++) { const [x, z] = eck[i], [a, b] = eck[(i + 1) % eck.length]; s.loop.push(...s.R.way(s.R.field(a, b, 3), x, z, 1).slice(0, -1)); }
    for (const p of [...s.loop, ...s.wege.flat()]) p.y = world.height(p.x, p.z);
    s.schar = new Schar(MAX, { use: ['sonnenhut', 'kappe', 'kapuze', 'bag', s.winter ? 'krug' : 'eis', 'kamera'], xray: true }); g.add(s.schar.group); s.trupp = new Schar(14, { use: ['kappe', 'tuba', 'trompete', 'trommel'], xray: true }); g.add(s.trupp.group);
    s.zeichen = new Zeichen(90, { frage: (c) => badge(c, '#e8a317', '#fff', '?'), note: (c) => badge(c, '#8a4fd0', '#fff', '♪'), eis: (c) => { if (s.winter) { badge(c, '#b3262e', '#fff', ''); return becher(c); } badge(c, '#ff8fb5', '#fff', ''); c.fillStyle = '#e8b06a'; c.beginPath(); c.moveTo(22, 32); c.lineTo(42, 32); c.lineTo(32, 54); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(32, 25, 11, 0, 7); c.fill(); }, stop: (c) => badge(c, '#d6322b', '#fff', '!'), eisweg: (c) => { badge(c, '#fff', '#fff', ''); if (s.winter) becher(c, '#b3262e'); else { c.fillStyle = '#d99a55'; c.beginPath(); c.moveTo(23, 33); c.lineTo(41, 33); c.lineTo(32, 53); c.fill(); c.fillStyle = '#ff8fb5'; c.beginPath(); c.arc(32, 25, 10.5, 0, 7); c.fill(); } c.strokeStyle = '#d6322b'; c.lineWidth = 7; c.beginPath(); c.arc(32, 32, 27, 0, 7); c.moveTo(13, 13); c.lineTo(51, 51); c.stroke(); } }); g.add(s.zeichen.group);
    s.guide = { ...START, y: g.y(START.x, START.z), v: 0, stun: 0, p: g.person({ seed: 1, outfit: 'alltag' }) }; s.schirm = baueSchirm(); g.add(s.schirm); s.schirmX = new THREE.Mesh(s.schirm.geometry, durchblick(.92, { vertexColors: true })); s.schirmX.renderOrder = 52; s.schirm.add(s.schirmX);
    // Bolle mit Block hinterm Bus, Einstiegskreis, Eiswagen, Absperrungen
    s.bolle = g.person({ seed: 66, outfit: 'polizei' }); s.bolle.object3d.position.set(-49.3, world.height(-49.3, -1.6), -1.6); s.bolle.object3d.rotation.y = .1;
    { const y = (x, z) => world.height(x, z), ring = new THREE.Mesh(bodenring(y, BUS.x, BUS.z, BUS.r - .35, BUS.r, 60, .13), decal(s.busFarbe = s.winter ? '#e2492f' : '#f3ead6', .8)), voll = new THREE.Mesh(bodenring(y, BUS.x, BUS.z, BUS.r - 1.8, BUS.r, 60, .15), decal('#ffd23f', .9)); voll.geometry.setDrawRange(0, 0); ring.renderOrder = voll.renderOrder = 4; ring.visible = voll.visible = false; g.add(ring); g.add(voll); s.halt = { ring, voll, p: 0, f: s.R.field(BUS.x, BUS.z) }; } s.bolle.play('idle');
    s.eis = wagen.map(({ x, z }) => { const p = { x, z }, y = world.height(p.x, p.z), m = baueEiswagen(s.winter); m.position.set(p.x, y, p.z); g.add(m); g.collider({ type: 'circle', x: p.x, z: p.z, r: 1.1, y1: y + 2 }); const r = new THREE.Mesh(strich(bodenring((a, b) => world.height(a, b), p.x, p.z, 6.6, 7, 64)), s.eisMat ??= decal('#ff5f7e', .8)); g.add(r); return { ...p, y, m, warte: 0, sag: 0 }; });
    s.rad = new THREE.InstancedMesh(baueRad(), s.schar.mat, 4); s.rad.frustumCulled = false; s.rad.castShadow = true; s.rad.instanceMatrix.array.fill(0); g.add(s.rad);
    const zaun = [], brett = (x, z, q) => { const y = world.height(x, z); zaun.push(tint(new THREE.BoxGeometry(q ? .08 : 1.9, .26, q ? 1.9 : .08), '#d8352c', [x, y + .95, z]), tint(new THREE.BoxGeometry(q ? .09 : .5, .26, q ? .5 : .09), '#ffffff', [x, y + .95, z]), tint(new THREE.BoxGeometry(q ? .5 : .08, .9, q ? .08 : .5), '#ffffff', [x, y + .45, z])); };
    for (let x = BOX[0] + 3; x < BOX[2]; x += 2) for (const z of [BOX[1] + 1, BOX[3] - 1]) if (s.R.free[s.R.cell(x, z < 0 ? z + 2 : z - 2)]) brett(x, z, 0); for (let z = BOX[1] + 3; z < BOX[3]; z += 2) for (const x of [BOX[0] + 1, BOX[2] - 1]) if (s.R.free[s.R.cell(x < 0 ? x + 2 : x - 2, z)]) brett(x, z, 1);
    if (zaun.length) { const m = new THREE.Mesh(join(zaun), s.schar.mat); m.castShadow = true; g.add(m); }
    // Pfeile am Boden: Wegweiser und Radlerwarnung
    const pf = new THREE.BufferGeometry(); pf.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.55, .5, 0, .1, .5, 0, .5, 0, 0, -.15, -.5, 0, .5, -.5, 0, .1], 3)); pf.setIndex([0, 3, 1, 1, 3, 2, 0, 5, 3, 5, 4, 3]); s.pfeilMat = decal('#ffffff', .85); s.pfeil = new THREE.InstancedMesh(pf, s.pfeilMat, 170); s.pfeil.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(510), 3); s.pfeil.frustumCulled = false; s.pfeil.renderOrder = 3; s.pfeil.count = 0; g.add(s.pfeil);
    s.welle = new THREE.Mesh(new THREE.RingGeometry(.94, 1, 72).rotateX(-Math.PI / 2), decal('#fff7cf', .9)); s.welle.visible = false; g.add(s.welle);
    s.ui = g.html(`<style>${CSS}</style><div class="rg-pfeile"></div><div class="rg-pop"></div><div class="rg-oben"></div><div class="rg-fotos"></div><div class="rg-blitz"></div><div class="rg-balken"><div class="rg-b" data-k="puste"><i></i><span>Puste <kbd></kbd></span></div><div class="rg-b" data-k="pfiff"><i></i><span>Pfiff <kbd></kbd></span></div></div>`); s.el = Object.fromEntries(['pfeile', 'pop', 'fotos', 'blitz', 'oben'].map((k) => [k, s.ui.querySelector('.rg-' + k)])); s.balken = Object.fromEntries([...s.ui.querySelectorAll('.rg-b')].map((b) => [b.dataset.k, b])); s.tags = [];
    toene(ctx); this.reset(g); this.kamera(g); this.zeichne(g, 0);
    const nah = s.ziele.filter(Boolean).map((z) => z.o); await probefotos(g, s, probefotos.lief ? nah : [...nah, ...s.orte.filter((o) => !nah.includes(o))]); probefotos.lief = true;
  },

  reset(g) {
    const s = g.s, G = s.guide; Object.assign(s, { t: 0, D: 0, k: 0, tr: new Float32Array(CAP * 3), leute: [], kette: [], ziele: [], fotos: 0, serie: 0, letztes: -99, puste: 1, leer: false, pfiff: 1, schutz: 0, wr: 0, radler: [], radT: 9, band: null, schnitte: 0, art: { rad: 0, selbst: 0, band: 0 }, verloren: 0, langsam: 0, ende: null, frei: Array.from({ length: MAX }, (_, i) => MAX - 1 - i), zoom: 0, hopp: 0, max: 0, dran: 1, cam: null, hup: false, sek: 0, knot: 0, dritte: false, punkte: 0, drin: 0, imBus: 0, letzterAufruf: false, busAuf: false, obenBis: 0, knapp: 0, wackel: 0 }); Object.assign(s.halt, { p: 0 }); s.halt.ring.visible = s.halt.voll.visible = false; Object.assign(G, { x: START.x, z: START.z, y: g.y(START.x, START.z), v: 0, stun: 0 });
    for (let i = 0; i < MAX; i++) s.schar.hide(i); for (let i = 0; i < 14; i++) s.trupp.hide(i);
    this.ziel(g, 0, 45, 130); this.ziel(g, 1, 90, 230);
    // losgelaufen wird schon entlang der ersten Pfeilspur, nicht gegen die Marktbuden
    const w = s.ziele[0] ? s.R.way(s.ziele[0].o.f, G.x, G.z, 2, 40) : [], q = w[Math.min(5, w.length - 1)]; G.h = q && hyp(q.x - G.x, q.z - G.z) > 1 ? Math.atan2(-(q.x - G.x), -(q.z - G.z)) : START.h;
    const n = 200; for (let k = 0; k <= n; k++) { const d = (n - k) * SCHRITT; this.spur(s, k, START.x + Math.sin(G.h) * Math.min(d, 6), G.y, START.z + Math.cos(G.h) * Math.min(d, 6) + (d > 6 ? d - 6 : 0) * .6); } s.k = n; s.D = n * SCHRITT;
    const gr = GRUPPEN[0]; for (let i = 0; i < 6; i++) { const l = this.neu(g, gr, G.x, G.z); if (!l) break; l.st = 'in'; s.kette.push(l); l.lag = VORNE + (i >> 1) * ABSTAND; l.sd = i & 1 ? 1 : -1; } g.points = s.kette.length;
  },
  spur(s, k, x, y, z) { const i = k % CAP * 3; s.tr[i] = x; s.tr[i + 1] = y; s.tr[i + 2] = z; },
  /** Punkt auf der Spur bei Strecke d */
  auf(s, d, o) { const f = clamp(d / SCHRITT, s.k - CAP + 3, s.k - .001), k = Math.max(0, Math.floor(f)), t = f - k, a = k % CAP * 3, b = Math.min(k + 1, s.k) % CAP * 3, T = s.tr; o.x = T[a] + (T[b] - T[a]) * t; o.y = T[a + 1] + (T[b + 1] - T[a + 1]) * t; o.z = T[a + 2] + (T[b + 2] - T[a + 2]) * t; o.dx = T[b] - T[a]; o.dz = T[b + 2] - T[a + 2]; return o; },
  neu(g, gr, x, z) {
    const s = g.s, i = s.frei.pop(); if (i == null) return null; const alt = gr.n.startsWith('Senioren'), hut = s.winter && gr.hut === 'sonnenhut' ? 'kappe' : gr.hut, f = figur({ s: (gr.s ?? 1) * (.94 + g.rnd() * .12), hat: gr.hut && g.rnd() < (gr.p ?? .7) ? hut : null, bag: g.rnd() < (gr.bag ?? .4), item: g.rnd() < (gr.kam ?? .22) ? 'kamera' : null }), shirt = pick(g, gr.c), shorts = g.rnd() < .5 && !s.winter, skin = pick(g, SKIN);
    s.schar.color(i, { shirt, pants: pick(g, ['#44546a', '#6d6a5c', '#8a7a5e', '#333a44', '#9aa3a8']), shin: shorts ? skin : undefined, sleeve: g.rnd() < .5 || s.winter ? shirt : skin, skin, hair: alt ? '#d9d5cc' : pick(g, HAIR), hatc: gr.hut === 'kapuze' ? shirt : gr.hc ?? '#eee', bag: pick(g, ['#556270', '#b5533c', '#3d6b52', '#c79a3b']) });
    const l = { i, f, gr, st: 'wait', x, z, y: g.world.height(x, z), h: g.rnd() * 6, lag: 0, sd: 0, T: 0, cool: 0, satt: false, hop: 0, item: f.item, tx: x, tz: z, wo: null, v: 0 }; s.leute.push(l); return l;
  },
  weg(s, l) { s.schar.hide(l.i); s.frei.push(l.i); l.st = 'weg'; const k = s.leute.indexOf(l); if (k >= 0) s.leute.splice(k, 1); },

  /** neue Wartegruppe an einem Motiv; Laufweg vom Führer zwischen a und b Metern */
  ziel(g, slot, a, b) {
    const s = g.s, G = s.guide, frei = s.orte.filter((o) => !s.ziele.some((z) => z?.o === o) && o !== s.letzterOrt).map((o) => ({ o, d: s.R.dist(o.f, G.x, G.z) })).filter((q) => q.d < 500); if (!frei.length) return;
    let q = frei.filter((q) => q.d >= a && q.d <= b); if (!q.length) q = frei.sort((u, v) => Math.abs(u.d - (a + b) / 2) - Math.abs(v.d - (a + b) / 2)).slice(0, 2); const { o, d } = pick(g, q), gr = GRUPPEN[1 + s.dran++ % (GRUPPEN.length - 1)], n = Math.min(clamp(Math.round(4 + d / 24 + s.fotos * .25), 5, 16), Math.max(1, s.frei.length - 8)), leute = [];
    for (let i = 0; i < n; i++) { const r = .75 * Math.sqrt(i + .4), w = i * 2.4, c = g.world.collideCircle(o.x + Math.cos(w) * r, o.z + Math.sin(w) * r, .4, o.y); const l = this.neu(g, gr, c.x, c.z); if (l) { leute.push(l); l.ziel = o; } }
    const m = decal(ZIELFARBE[slot], .95), y = (x, z) => g.world.height(x, z), ring = new THREE.Mesh(bodenring(y, o.x, o.z, 6.6, 7.1, 60, .14), decal(ZIELFARBE[slot], .5)), voll = new THREE.Mesh(bodenring(y, o.x, o.z, 5.2, 7.1, 60, .16), m); voll.geometry.setDrawRange(0, 0); ring.renderOrder = voll.renderOrder = 4; g.add(ring); g.add(voll);
    s.ziele[slot] = { o, gr, n: leute.length, leute, ring, voll, p: 0, slot, neu: 1 }; g.marker('z' + slot, { x: o.x, y: o.y + 3, z: o.z, label: { de: o.name }, color: ZIELFARBE[slot], edge: false });
  },
  ab(g, z) { for (const m of [z.ring, z.voll]) { m.geometry.dispose(); m.material.dispose(); m.removeFromParent(); } g.marker('z' + z.slot, null); g.s.ziele[z.slot] = null; },

  start(g) { const { ctx, s } = g; g.free(false); ctx.audio.music('festival'); g.timer(DAUER, () => this.abfahrt(g)); g.score(0); g.hud('bus', { de: 'Im Bus' }, 0); g.hud('fotos', { de: 'Fotos' }, 0); g.sound('whistle', { vol: .7 }); },

  update(g, dt) {
    const { s, input } = g, G = s.guide; s.t += dt; if (s.langsam > 0 && (s.langsam -= dt / g.ctx.time.scale) <= 0) g.ctx.time.scale = 1;
    if (s.ende) return this.finale(g, dt); if (g.left == null) return;
    // --- Führer ---
    const ax = input.axis('x'), ay = input.axis('y'), eile = clamp(s.t / DAUER, 0, 1); if (hyp(ax, ay) > .3) G.h = zu(G.h, Math.atan2(-ax, ay), 5.2 * dt);
    const will = input.down('sprint') && !s.leer && s.puste > 0; s.puste = clamp(s.puste + (will ? -dt / 2.8 : dt / 7.5), 0, 1); if (s.puste <= 0) { s.leer = true; g.sound('fail', { vol: .25 }); } if (s.leer && s.puste > .4) s.leer = false;
    G.stun = Math.max(0, G.stun - dt); const v = G.stun ? 0 : (6.7 + 1.7 * eile) * (will ? 1.5 : 1); G.v += (v - G.v) * Math.min(1, dt * 10); s.rennt = will; const x0 = G.x, z0 = G.z, n = Math.max(1, Math.ceil(G.v * dt / .2));
    for (let i = 0; i < n; i++) { const a = G.x, b = G.z, l = G.v * dt / n; let c = g.world.collideCircle(clamp(a - Math.sin(G.h) * l, BOX[0] + 2, BOX[2] - 2), clamp(b - Math.cos(G.h) * l, BOX[1] + 2, BOX[3] - 2), .55, G.y, 1.8); if (c.hit && hyp(c.x - a, c.z - b) < l * .6) c = this.kante(g, a, b, l) ?? c; if (!Number.isFinite(c.x) || hyp(c.x - a, c.z - b) > 1.5) continue; G.x = c.x; G.z = c.z; G.y = g.world.ground(c.x, c.z, G.y, .6).y; s.D += hyp(c.x - a, c.z - b); while (s.D >= (s.k + 1) * SCHRITT) this.spur(s, ++s.k, G.x, G.y, G.z); }
    G.echt = hyp(G.x - x0, G.z - z0) / dt; if (s.schrittT = (s.schrittT ?? 0) - G.echt * dt, s.schrittT < 0) { s.schrittT = 1.5; g.sound('step', { vol: .25 }); }
    // --- Pfiff ---
    s.pfiff = Math.min(1, s.pfiff + dt / 7.5); s.schutz = Math.max(0, s.schutz - dt); if (input.pressed('jump')) { if (s.pfiff >= 1) { s.pfiff = 0; s.schutz = 4; s.wr = .5; s.hopp = 1; g.sound('whistle', { vol: .9 }); G.p.play('wave', { once: true }); this.pop(g, 'Bitte zusammenbleiben!', G.x, G.y + 3.4, G.z, 'ruf'); } else g.sound('click', { vol: .4 }); }
    if (s.wr) { s.wr += dt * 46; if (s.wr > RUF) s.wr = 0; }
    this.gruppe(g, dt); this.ziele(g, dt); this.radler(g, dt); this.kapelle(g, dt); this.eisstand(g, dt); this.haltestelle(g, dt);
    // Knoten in der eigenen Gruppe
    if (!(s.knot > s.t)) for (let i = 0; i < s.kette.length; i++) { const l = s.kette[i]; if (l.st === 'in' && l.lag > 6.5 && (l.x - G.x) ** 2 + (l.z - G.z) ** 2 < .72) { s.knot = s.t + 1.2; this.schnitt(g, i & ~1, 'selbst'); break; } }
    if (g.left < FINALE && !s.letzterAufruf) { s.letzterAufruf = true; if (!s.busAuf) this.auf_(g); s.halt.ring.material.color.set('#ffd23f'); g.sound('horn', { vol: .9 }); g.ctx.audio.music('race'); this.oben(g, 'Letzter Aufruf!', 'Wer jetzt noch in den Bus kommt, zählt doppelt.', 3.4); }
    if (s.t > 38 && !s.ziele[2] && !s.dritte) { s.dritte = true; this.ziel(g, 2, 60, 200); }
    if (g.left < 10 && !s.hup) { s.hup = true; g.sound('horn', { pos: s.bus.position, vol: 1 }); s.bolle.play('point'); } if (g.left < 10 && Math.ceil(g.left) !== s.sek) { s.sek = Math.ceil(g.left); g.sound('count', { vol: .6, rate: 1 + (10 - g.left) * .04 }); }
    if (s.kette.length !== g.points) { g.points = s.kette.length; g.hud('points', this.score.label, g.points); } s.max = Math.max(s.max, g.points);
    this.zeichne(g, dt);
  },

  /** Hängengeblieben: liegt in Laufrichtung eine Pfeilspur, hilft sie um die Ecke, über den Steg oder durch die Lücke */
  kante(g, a, b, l) {
    const s = g.s, G = s.guide, fx = -Math.sin(G.h), fz = -Math.cos(G.h); let best = null, m = .1; for (const f of [...s.ziele.map((z) => z?.o.f), s.busAuf ? s.halt.f : null]) { if (!f) continue; const w = s.R.way(f, a, b, 1, 9, s.R.von(g.world, f, a, b)), p = w.find((q) => hyp(q.x - a, q.z - b) > .6), e = w[Math.min(5, w.length - 1)]; if (!p) continue; const q = ((e.x - a) * fx + (e.z - b) * fz) / (hyp(e.x - a, e.z - b) || 1), d = hyp(p.x - a, p.z - b); if (q > m) { m = q; best = { x: (p.x - a) / d, z: (p.z - b) / d }; } } // ob die Spur passt, zeigt ihr Verlauf ein paar Meter weiter, nicht der erste Schritt ums Hindernis
    if (!best) return null; const c = g.world.collideCircle(a + best.x * l, b + best.z * l, .55, G.y, 1.8); return hyp(c.x - a, c.z - b) > l * .5 ? c : null;
  },

  /** alle Leute bewegen */
  gruppe(g, dt) {
    const s = g.s, G = s.guide, o = O1; let r = 0;
    for (let i = 0; i < s.kette.length; i++) {
      const l = s.kette[i], lag = VORNE + (i >> 1) * ABSTAND, sd = i & 1 ? 1 : -1; l.cool = Math.max(0, l.cool - dt);
      if (l.st === 'join') { this.auf(s, s.D - lag, o); const q = hyp(o.dx, o.dz) || 1, X = o.x - o.dz / q * sd * .46, Z = o.z + o.dx / q * sd * .46, dx = X - l.x, dz = Z - l.z, d = hyp(dx, dz), m = (G.v * 1.25 + 4 + d * .5) * dt; if (d < Math.max(.7, m)) { l.st = 'in'; l.lag = lag; l.sd = sd; } else { l.x += dx / d * m; l.z += dz / d * m; l.y += (o.y - l.y) * Math.min(1, dt * 6); l.h = zu(l.h, Math.atan2(-dx, -dz), 12 * dt); l.v = m / dt; } }
      if (l.st === 'in') { l.lag += clamp(lag - l.lag, -5 * dt, 5 * dt); l.sd += clamp(sd - l.sd, -3 * dt, 3 * dt); this.auf(s, s.D - l.lag, o); const q = hyp(o.dx, o.dz) || 1, X = o.x - o.dz / q * l.sd * .46, Z = o.z + o.dx / q * l.sd * .46; l.v = hyp(X - l.x, Z - l.z) / dt; l.x = X; l.z = Z; l.y = o.y; if (q > .01) l.h = zu(l.h, Math.atan2(-o.dx, -o.dz), 10 * dt); }
    }
    for (let i = s.leute.length - 1; i >= 0; i--) {
      const l = s.leute[i]; if (l.st === 'in' || l.st === 'join') continue; l.cool -= dt; l.v = 0;
      if (l.st === 'wait') { l.h = zu(l.h, Math.atan2(-(G.x - l.x), -(G.z - l.z)), 4 * dt); continue; }
      if (l.st === 'bus') { const dx = BUS.tx - l.x, dz = BUS.tz - l.z, d = hyp(dx, dz), m = 9.5 * dt; if (d < 1.1 + m) { s.drin += l.wert; s.imBus--; s.wackel = .3; g.hud('bus', { de: 'Im Bus' }, s.drin); g.sound('coin', { vol: .28, rate: .8 + Math.min(1.1, (s.tuer = (s.tuer ?? 0) + 1) * .025) }); this.weg(s, l); continue; } l.x += dx / d * m; l.z += dz / d * m; l.y = g.world.height(l.x, l.z); l.h = zu(l.h, Math.atan2(-dx, -dz), 9 * dt); l.v = 9.5; continue; }
      l.T -= dt; const d2 = (l.x - G.x) ** 2 + (l.z - G.z) ** 2, ruf = s.wr && d2 < s.wr * s.wr;
      if (l.st !== 'heim' && l.cool <= 0 && (d2 < 11 || ruf)) { l.st = 'join'; l.wo = null; s.kette.push(l); r++; l.hop = .3; continue; }
      let tx = l.tx, tz = l.tz, v = 1.3;
      if (l.st === 'lost') { if (hyp(tx - l.x, tz - l.z) < .5 || l.T > 90) { const w = g.rnd() * 6.28, q = 1 + g.rnd() * 2; l.tx = l.x + Math.cos(w) * q; l.tz = l.z + Math.sin(w) * q; } if (l.T < 0) { l.st = 'heim'; l.T = 5; s.verloren++; const e = s.eis.reduce((a, b) => hyp(a.x - l.x, a.z - l.z) < hyp(b.x - l.x, b.z - l.z) ? a : b); l.tx = e.x; l.tz = e.z; } }
      if (l.st === 'eis') { v = 3.4; if (hyp(tx - l.x, tz - l.z) < .6) { v = 0; l.h = zu(l.h, Math.atan2(-(l.wo.x - l.x), -(l.wo.z - l.z)), 6 * dt); if (l.T < 0) { l.st = 'lost'; l.satt = true; l.item = s.winter ? 'krug' : 'eis'; l.T = 15; l.wo = null; g.sound('bite', { pos: P1.set(l.x, l.y, l.z), vol: .4 }); } } }
      if (l.st === 'band') { const b = s.band; if (!b || l.T < 0) { l.st = 'lost'; l.T = 12; } else { const p = b.auf(b.s - 11 - (l.platz >> 1) * 1.3); tx = p.x + (l.platz & 1 ? .6 : -.6) * Math.cos(p.h); tz = p.z - (l.platz & 1 ? .6 : -.6) * Math.sin(p.h); v = 5.5; } }
      if (l.st === 'heim') { v = 2.6; if (l.T < 0) { this.weg(s, l); continue; } }
      const dx = tx - l.x, dz = tz - l.z, d = hyp(dx, dz), m = Math.min(d, v * dt); if (d > .15 && v) { const c = g.world.collideCircle(l.x + dx / d * m, l.z + dz / d * m, .3, l.y); if (c.hit && l.st === 'lost') { l.tx = l.x; l.tz = l.z; } l.x = c.x; l.z = c.z; l.h = zu(l.h, Math.atan2(-dx, -dz), 7 * dt); l.y = g.world.height(l.x, l.z); l.v = m / dt; }
    }
    if (r) { this.pop(g, '+' + r, G.x, G.y + 3, G.z, 'plus'); g.sound('pickup', { rate: 1 + Math.min(.6, r * .04) }); }
  },

  ziele(g, dt) {
    const s = g.s, G = s.guide;
    for (const z of s.ziele) { if (!z) continue; const d = hyp(G.x - z.o.x, G.z - z.o.z), drin = d < 7; z.neu = Math.max(0, z.neu - dt); if (drin && !z.drin) { g.sound('hover', { vol: .8 }); for (const l of z.leute) l.hop = .25 + g.rnd() * .2; } z.drin = drin; z.p = clamp(z.p + (drin ? dt / 1.15 : -dt * .5), 0, 1); z.voll.geometry.setDrawRange(0, Math.round(z.p * 60) * 6); z.ring.material.opacity = .4 + .25 * Math.sin(s.t * 5); if (z.p >= 1) this.foto(g, z); }
  },
  foto(g, z) {
    const s = g.s, G = s.guide, extra = s.t - s.letztes < 13 ? Math.min(4, ++s.serie) : (s.serie = 0); s.letztes = s.t; s.fotos++; z.leute.sort((a, b) => hyp(a.x - G.x, a.z - G.z) - hyp(b.x - G.x, b.z - G.z));
    g.sound('rg-klick', { vol: 1 }); g.sound('cheer', { vol: .55 }); s.el.blitz.classList.remove('an'); void s.el.blitz.offsetWidth; s.el.blitz.classList.add('an'); polaroid(g, s, z.o); s.schar.group.visible = true;
    for (const l of z.leute) { l.st = 'join'; l.hop = .35; s.kette.push(l); } for (let i = 0; i < extra; i++) { const l = this.neu(g, GRUPPEN[g.rnd() * GRUPPEN.length | 0], z.o.x + (g.rnd() - .5) * 8, z.o.z + (g.rnd() - .5) * 8); if (l) { l.st = 'join'; s.kette.push(l); } }
    this.pop(g, '+' + z.n, G.x, G.y + 4, G.z, 'gross', ZIELFARBE[z.slot]); this.pop(g, z.gr.n, G.x, G.y + 2.2, G.z, 'ruf'); if (extra) this.pop(g, `Serie ×${s.serie}: +${extra} Mitläufer`, G.x, G.y + 6.5, G.z, 'plus'); g.hud('fotos', { de: 'Fotos' }, s.fotos); g.ctx.cam.shake?.(.12); this.zeitlupe(g, .5, .18);
    if (!s.busAuf) this.auf_(g); const [slot] = [z.slot]; s.letzterOrt = z.o; this.ab(g, z); const nah = !s.ziele.some((q) => q && s.R.dist(q.o.f, G.x, G.z) < 120); this.ziel(g, slot, nah ? 50 : 100, nah ? 125 : 240);
  },
  oben(g, titel, unter, sek = 3) { const s = g.s, e = s.el.oben; e.innerHTML = `<b>${titel}</b><span>${unter}</span>`; e.classList.remove('an'); void e.offsetWidth; e.classList.add('an'); s.obenBis = s.t + sek; },
  /** Der Bus macht nach dem ersten Foto auf */
  auf_(g) { const s = g.s, H = s.halt; s.busAuf = true; H.ring.visible = H.voll.visible = true; H.ring.material.color.set(s.busFarbe); g.marker('bus', { x: BUS.x, y: g.world.height(BUS.x, BUS.z) + 3, z: BUS.z, label: { de: 'Bus' }, color: '#d9a441', edge: true }); if (!s.letzterAufruf && g.left > FINALE) this.oben(g, 'Der Bus hat offen', 'Wer einsteigt, ist sicher. Wer wartet, kriegt zum Schluss das Doppelte.', 4); },
  /** Einstieg: durch den Kreis laufen genügt. Vorher einfach, in den letzten Sekunden doppelt */
  haltestelle(g, dt) {
    const s = g.s, G = s.guide, H = s.halt; s.wackel = Math.max(0, s.wackel - dt); s.bus.rotation.z = Math.sin(s.t * 31) * .012 * Math.min(1, s.wackel * 5); if (!s.busAuf) return; const d = hyp(G.x - BUS.x, G.z - BUS.z), n = s.kette.length, drin = d < BUS.r + .5 && n > 0; H.p = clamp(H.p + (drin ? dt / .6 : -dt * 1.5), 0, 1); H.voll.geometry.setDrawRange(0, Math.round(H.p * 60) * 6); H.ring.material.opacity = s.letzterAufruf ? .6 + .35 * Math.sin(s.t * 9) : .6; if (H.p < 1 || !n) return;
    const f = s.letzterAufruf ? 2 : 1; for (const l of s.kette) { l.st = 'bus'; l.wert = f; l.wo = null; l.hop = .2 + g.rnd() * .3; } s.kette.length = 0; s.imBus += n; s.punkte += n * f; s.tuer = 0; s.serie = 0; s.letztes = -99; H.p = 0; g.sound('door', { vol: .8 }); g.sound(n > 14 || f > 1 ? 'cheer' : 'success', { vol: .7 }); if (n > 24) g.sound('applause', { vol: .6 }); g.ctx.cam.shake?.(.12); this.zeitlupe(g, .5, .18);
    this.pop(g, f > 1 ? `${n} × 2 = +${n * 2}` : `${n} sicher an Bord`, G.x, G.y + 4, G.z, 'gross', f > 1 ? '#ffd23f' : '#f3ead6'); if (n > 24) g.toast({ de: pick(g, ['Voll. Einer sitzt jetzt auf der Kühlbox.', 'Der Fahrer zählt durch und fängt noch mal an.', 'Im Gang stehen ist verboten. Alle stehen im Gang.']) });
  },
  zeitlupe(g, f, t) { g.ctx.time.scale = f; g.s.langsam = t; },

  /** Gruppe ab Reihe trennen */
  schnitt(g, i, art) {
    const s = g.s; if (s.t < 34) i = Math.max(i, Math.ceil(s.kette.length / 2) + 1 & ~1); const ab = s.kette.splice(i); // im ersten Drittel geht höchstens die hintere Hälfte verloren
    if (!ab.length) return; s.schnitte++; s.art[art]++; let platz = s.leute.filter((l) => l.st === 'band').length; const m = ab[0];
    for (const l of ab) { l.st = art === 'band' ? 'band' : 'lost'; l.platz = platz++; l.T = (art === 'band' ? 13 : 9) + g.rnd() * 4; l.cool = art === 'selbst' ? 1.3 : .7; l.hop = .2 + g.rnd() * .3; const w = g.rnd() * 6.28, q = art === 'rad' && l === m ? 2 : .6 + g.rnd() * 1.6; l.tx = l.x + Math.cos(w) * q; l.tz = l.z + Math.sin(w) * q; }
    this.pop(g, '−' + ab.length, m.x, m.y + 3, m.z, 'minus'); g.toast({ de: pick(g, WITZ[art]) }); g.ctx.cam.shake?.(.35); g.sound(art === 'band' ? 'rg-tusch' : 'crash', { vol: .55 }); g.sound(art === 'band' ? 'laugh' : 'crowd', { vol: .5 }); this.zeitlupe(g, .3, .3); if (s.kette.length !== g.points) { g.points = s.kette.length; g.hud('points', this.score.label, g.points); }
  },

  radler(g, dt) {
    const s = g.s, G = s.guide; s.radT -= dt; const soll = s.t < 30 ? 1 : s.t < 62 ? 2 : 3;
    if (s.radT < 0 && s.radler.length < soll) { s.radT = 5.5 - 2 * s.t / DAUER + g.rnd() * 2; let b = null; const fx = G.x - Math.sin(G.h) * 14, fz = G.z - Math.cos(G.h) * 14;
      for (let k = 0; k < 14; k++) { const w = pick(g, s.wege); let q = 1e9, a = 0; for (let i = 0; i < w.length; i += 3) { const d = (w[i].x - fx) ** 2 + (w[i].z - fz) ** 2; if (d < q) { q = d; a = i; } } if (q < 200 && a > 62 && !(b && b.q <= q)) b = { w, a, q }; }
      if (b) { const n = [0, 1, 2, 3].find((n) => !s.radler.some((r) => r.n === n)); s.radler.push({ w: b.w, s: b.a - 62, v: 7.4 + g.rnd() * 1.6 + s.t / 60, n, f: figur({ aL: 1.15, aR: 1.15, lean: .32 }), halt: 0, hit: false, ring: 0, h: 0, x: 0, y: 0, z: 0 }); s.trupp.color(9 + n, { shirt: pick(g, ['#e8482f', '#2a9d6f', '#f2c230', '#3d7bd9']), pants: '#23282d', skin: SKIN[n], sleeve: SKIN[n], hair: '#3a2c22', hatc: pick(g, ['#ffffff', '#e8482f', '#1e88c7']) }); } }
    for (let k = s.radler.length - 1; k >= 0; k--) {
      const r = s.radler[k]; if (r.halt > 0) { r.halt -= dt; r.v0 = 0; } else r.v0 = Math.min(r.v, (r.v0 ?? r.v) + 9 * dt); r.s += r.v0 * dt; const i = r.s | 0; if (i >= r.w.length - 2) { s.trupp.hide(9 + r.n); s.radler.splice(k, 1); continue; }
      const a = r.w[i], b = r.w[i + 1], t = r.s - i; r.x = a.x + (b.x - a.x) * t; r.z = a.z + (b.z - a.z) * t; r.y = a.y + (b.y - a.y) * t; const c = r.w[Math.min(i + 3, r.w.length - 1)]; r.h = zu(r.h || Math.atan2(-(c.x - a.x), -(c.z - a.z)), Math.atan2(-(c.x - a.x), -(c.z - a.z)), 4 * dt); const d = hyp(r.x - G.x, r.z - G.z);
      r.ring -= dt; if (d < 34 && r.ring < 0 && !r.hit) { r.ring = r.halt > 0 ? .5 : 1.3; g.sound('rg-klingel', { vol: .8, pos: P1.set(r.x, r.y + 1, r.z) }); } if (s.wr && !r.halt0 && d < s.wr) { r.halt = 3.4; r.halt0 = true; this.pop(g, 'Na gut …', r.x, r.y + 2.6, r.z, 'ruf'); g.sound('squeak', { vol: .5 }); }
      if (!r.hit && r.v0 > 2) for (let j = 0; j < s.kette.length; j++) { const l = s.kette[j]; if (l.st === 'in' && (l.x - r.x) ** 2 + (l.z - r.z) ** 2 < .8) { r.hit = true; this.schnitt(g, j & ~1, 'rad'); break; } }
      // ohne Pfiff dicht vorbeigekommen: das macht Eindruck
      if (!r.hit && !r.halt0 && !r.g && !r.knapp && s.kette.length) { let m = d; for (const l of s.kette) if (l.st === 'in') m = Math.min(m, hyp(l.x - r.x, l.z - r.z)); if (m < 2.3 && r.v0 > 2) r.nah = true; else if (r.nah && m > 4.5) { r.knapp = true; s.knapp++; for (let i = 0; i < 2; i++) { const l = this.neu(g, GRUPPEN[g.rnd() * GRUPPEN.length | 0], r.x + (g.rnd() - .5) * 3, r.z + (g.rnd() - .5) * 3); if (l) { l.st = 'join'; s.kette.push(l); } } this.pop(g, 'Knapp! +2 Bewunderer', G.x, G.y + 5, G.z, 'knapp'); g.sound('whoosh', { vol: .6 }); g.sound('pickup', { rate: 1.3 }); } }
      if (r.hit) for (const l of s.leute) if (l.hop <= 0 && (l.x - r.x) ** 2 + (l.z - r.z) ** 2 < 3) l.hop = .3; if (d < .95 && !r.g && r.v0 > 2) { r.g = true; G.stun = .8; g.sound('hit'); g.ctx.cam.shake?.(.4); this.pop(g, 'Tschuldigung!', r.x, r.y + 2.6, r.z, 'ruf'); }
    }
  },

  kapelle(g, dt) {
    const s = g.s, G = s.guide, w = s.loop, L = w.length; if (!s.band && s.t > 24) {
      let best = 0, m = 1e9; for (let i = 0; i < L; i += 4) { const d = hyp(w[i].x - G.x, w[i].z - G.z), j = w[(i + 25) % L], e = hyp(j.x - G.x, j.z - G.z), q = Math.abs(d - 62) + (e > d ? 40 : 0); if (q < m) { m = q; best = i; } }
      s.band = { s: best + L * 4, hit: 0, auf: (d) => { const i = Math.floor(d), a = w[(i % L + L) % L], b = w[((i + 1) % L + L) % L], c = w[((i + 3) % L + L) % L], t = d - i; P2.x = a.x + (b.x - a.x) * t; P2.z = a.z + (b.z - a.z) * t; P2.y = a.y; P2.h = Math.atan2(-(c.x - a.x), -(c.z - a.z)); return P2; }, f: [], snd: g.loop('rg-band', { vol: 0 }) };
      for (let i = 0; i < 9; i++) { const f = figur({ item: i === 0 ? null : ['trommel', 'tuba', 'trompete', 'trompete', 'tuba', 'trompete', 'trompete', 'trommel'][i - 1], hat: 'kappe', aR: i ? 1.5 : 2.6, aL: i ? 1.2 : 1.4 }); if (f.item === 'trommel') f.aR = f.aL = .9; s.band.f.push(f); s.trupp.color(i, { shirt: '#1f5a4a', pants: '#20242b', sleeve: '#1f5a4a', skin: SKIN[i % 6], hair: HAIR[i % 7], hatc: i ? '#1f5a4a' : '#f4f4f0', item: f.item === 'trommel' ? '#b8372e' : '#e0b040' }); }
      g.toast({ de: 'Achtung, Platzkonzert: Die Blaskapelle marschiert.' });
    }
    const b = s.band; if (!b) return; b.s += 2.5 * dt; b.hit -= dt; b.x = b.auf(b.s).x; b.z = P2.z; b.y = P2.y; const d = hyp(b.x - G.x, b.z - G.z); b.snd?.setVolume?.(clamp(1.1 - d / 70, 0, 1) * .7);
    b.f.forEach((f, i) => { const p = b.auf(b.s - (i ? 1 + (i - 1 >> 1) * 1.6 : -.6)), sd = i ? (i & 1 ? .75 : -.75) : 0; f.x = p.x + sd * Math.cos(p.h); f.z = p.z - sd * Math.sin(p.h); f.y = p.y; f.h = p.h; f.phase = b.s * 2.3 + (i & 1) * .3; f.gait = .38; f.roll = Math.sin(b.s * 2.3) * .07; if (!i) f.aR = 2.2 + Math.sin(b.s * 4.6) * .5; });
    if (b.hit < 0) { const hit = (x, z, r) => b.f.some((f) => (f.x - x) ** 2 + (f.z - z) ** 2 < r); for (let j = 0; j < s.kette.length; j++) { const l = s.kette[j]; if (l.st === 'in' && hit(l.x, l.z, .75)) { b.hit = 4; this.schnitt(g, j & ~1, 'band'); break; } } if (!G.stun && hit(G.x, G.z, .8)) { G.stun = .7; b.hit = Math.max(b.hit, 1); g.sound('rg-tusch', { vol: .8 }); g.ctx.cam.shake?.(.3); this.pop(g, 'Tröööt!', G.x, G.y + 3, G.z, 'ruf'); } }
  },

  eisstand(g, dt) {
    const s = g.s; for (const e of s.eis) { e.sag -= dt; let n = 0; for (const l of s.leute) if (l.wo === e) n++; e.warte = n; if (s.t < 10 || s.schutz > 0 || n >= 6) continue; let weg = 0;
      for (let i = s.kette.length - 1; i >= 0; i--) { const l = s.kette[i]; if (l.st !== 'in' || l.satt || (l.x - e.x) ** 2 + (l.z - e.z) ** 2 > 49 || g.rnd() > .15 * l.gr.eis * dt) continue; s.kette.splice(i, 1); l.st = 'eis'; l.wo = e; l.T = 4.5; l.cool = 1.5; const w = 2.2 + n * .9; l.tx = e.x + Math.cos(e.x + n * .5) * w * .8 + .4; l.tz = e.z + Math.sin(e.x + n * .5) * w * .8 + 1; n++; weg++; }
      if (weg) { this.pop(g, (weg > 1 ? weg + '× ' : '') + (s.winter ? 'Glühwein!' : 'Eis!'), e.x, e.y + 3.6, e.z, 'eis'); g.sound('rg-eis', { vol: .7, pos: P1.set(e.x, e.y + 1, e.z) }); if (e.sag < 0) { e.sag = 14; g.toast({ de: pick(g, s.winter ? WITZ.gluehwein : WITZ.eis) }); } } }
  },

  abfahrt(g) { const s = g.s; s.el.pop.replaceChildren?.(); s.obenBis = 0; s.el.oben.classList.remove('an'); for (const z of s.ziele) if (z) this.ab(g, z); s.halt.ring.visible = s.halt.voll.visible = false; g.marker('bus', null); g.ctx.audio.music(null); g.sound('horn', { vol: 1 }); g.sound('rg-tusch', { vol: .7 }); s.guide.p.play('cheer'); s.langsam = 0; g.ctx.time.scale = 1; let r = 0; for (const l of s.leute) if ((l.st === 'lost' || l.st === 'band' || l.st === 'eis') && hyp(l.x - s.guide.x, l.z - s.guide.z) < 32) { l.st = 'join'; l.wo = null; s.kette.push(l); r++; } s.ende = { t: 0, n: 0, ziel: s.kette.length }; g.ctx.ui.banner({ de: 'Abfahrt!' }, { de: s.kette.length ? 'Der Rest fährt im Gepäckraum. Bitte durchzählen.' : 'Alle an Bord. Das glaubt uns keiner.' }, { ms: 1800 }); if (r) { this.pop(g, `+${r} plötzlich wieder da`, s.guide.x, s.guide.y + 4, s.guide.z, 'plus'); g.toast({ de: 'Wenn der Bus hupt, können plötzlich alle rennen.' }); } },
  /** durchzählen: einer nach dem anderen hüpft. Ist keiner mehr draußen, fährt der Bus vor der Kamera ab */
  finale(g, dt) {
    const s = g.s, e = s.ende, lang = e.ziel ? clamp(e.ziel * .045, .6, 2.6) : 1.6; e.t += dt; s.guide.v = 0; this.gruppe(g, dt); const n = Math.min(e.ziel, Math.floor(e.ziel * clamp((e.t - .5) / lang, 0, 1))); while (e.n < n) { const l = s.kette[e.n++]; l.hop = .45; if (e.n % (e.ziel > 40 ? 3 : 1) === 0) g.sound('coin', { vol: .3, rate: .8 + e.n / Math.max(20, e.ziel) * .9 }); }
    if (e.t > .7) { e.v = Math.min(5, (e.v ?? 0) + dt * 2.4); s.bus.position.x -= Math.sin(s.bus.rotation.y) * e.v * dt; s.bus.position.z -= Math.cos(s.bus.rotation.y) * e.v * dt; s.bus.position.y = g.world.height(s.bus.position.x, s.bus.position.z); }
    g.hud('points', this.score.label, e.n); g.hud('bus', { de: 'Im Bus' }, s.punkte); for (const l of s.kette) if (l.st === 'in') l.v = 0; this.zeichne(g, dt); if (e.t < 1.5 + lang) return; const b = s.punkte + e.ziel; if (!s.fotos) return g.fail({ de: 'Null Fotos. Das war keine Führung, das war ein Spaziergang.' }); if (b >= 60) g.sound('applause', { vol: .7 });
    g.finish(b, { text: { de: b < 8 ? 'Der Bus fährt fast leer. Der Fahrer freut sich über die Ruhe.' : `${s.punkte} Punkte im Bus${e.ziel ? `, ${e.ziel} auf den letzten Drücker` : ''}. ${s.fotos} ${s.fotos === 1 ? 'Foto' : 'Fotos'}, ${s.schnitte ? s.schnitte + '-mal zerteilt' : 'nie zerteilt'}. Bolle hat den Strafzettel schon geschrieben.` } });
  },

  /** alles in die Szene schreiben */
  zeichne(g, dt) {
    const s = g.s, G = s.guide, cam = g.ctx.camera, Z = s.zeichen, fx = s.cam?.x ?? G.x, fz = s.cam?.z ?? G.z; Z.begin(); const G3 = G.p.object3d; G3.position.set(G.x, G.y, G.z); G3.rotation.y = G.h; G.p.setSpeed(s.ende ? 0 : G.echt ?? 0); G.p.update(dt); s.bolle.update(dt); if (!s.ende) g.ctx.player.pos?.set(G.x, G.y, G.z);
    s.hopp = Math.max(0, s.hopp - dt * 1.6); const u = s.schirm; u.position.set(G.x + Math.cos(G.h) * .28, G.y + (s.hopp > 0 ? Math.sin(s.hopp * Math.PI) * .7 : 0) + Math.abs(Math.sin(s.D * 2)) * .06, G.z - Math.sin(G.h) * .28); u.rotation.set(0, G.h + s.D * .1 + s.hopp * 9, Math.sin(s.D * 1.7) * .08);
    for (const l of s.leute) {
      const f = l.f, dx = l.x - fx, dz = l.z - fz; l.hop = Math.max(0, l.hop - dt); if (dx * dx + dz * dz > 6400) { if (!l.aus) { l.aus = true; s.schar.hide(l.i); } continue; } l.aus = false;
      f.x = l.x; f.y = l.y; f.z = l.z; f.h = l.h; const v = Math.min(l.v, 11); f.gait += (clamp(v / 6, 0, 1) - f.gait) * Math.min(1, dt * 9); f.phase += dt * (v > .1 ? 3 + v * 1.55 : 0); f.lean = f.gait * .16; f.hop = l.hop > 0 ? Math.sin(Math.min(1, l.hop * 3) * Math.PI) * .45 : 0; f.item = l.item;
      const wink = l.st === 'wait' && (l.i * 7 % 3 === 0 || l.hop > 0) || l.hop > 0; let a = 0, b = 0, o = .09; if (wink) { a = 2.7 + Math.sin(s.t * 11 + l.i) * .3; o = .3; } if (l.st === 'in' && s.schutz > 3 && l.i % 2) a = 2.8; if (l.st === 'band') { a = b = 1.45; f.roll = Math.sin(s.t * 5 + l.platz) * .12; } else f.roll = 0; if (l.item === 'eis' || l.item === 'krug') b = 1.9; else if (l.item === 'kamera') b = l.st === 'wait' ? 1.7 : 1.05; if (l.st === 'eis') b = Math.max(b, 1.2);
      f.aL += (a - f.aL) * Math.min(1, dt * 10); f.aR += (b - f.aR) * Math.min(1, dt * 10); f.oL = o; f.nod = l.st === 'lost' ? Math.sin(s.t * 2 + l.i) * .15 : 0; s.schar.set(l.i, f);
      if (l.st === 'lost' && l.T > 0) { if (l.T > 4 || Math.sin(l.T * 14) > 0) Z.put('frage', l.x, l.y + 2.5, l.z, .95, cam); } else if (l.st === 'band') { if (l.platz % 2 === 0) Z.put('note', l.x, l.y + 2.5 + Math.sin(s.t * 6 + l.i) * .15, l.z, .9, cam); } else if (l.st === 'eis') Z.put('eis', l.x, l.y + 2.5, l.z, .95, cam);
    }
    if (!s.ende) for (const e of s.eis) if (hyp(e.x - fx, e.z - fz) < 60) Z.put('eisweg', e.x, e.y + 4.4, e.z, 1.9, cam);
    if (s.band) s.band.f.forEach((f, i) => { if (hyp(f.x - fx, f.z - fz) < 85) s.trupp.set(i, f); else s.trupp.hide(i); }); s.rad.instanceMatrix.array.fill(0);
    for (const r of s.radler) { const f = r.f, rollt = r.v0 > .5; Object.assign(f, { x: r.x, z: r.z, y: r.y + .22, h: r.h, sit: .55, gait: rollt ? .42 : .05 }); f.phase = r.s * .9; s.trupp.set(9 + r.n, f); f.hat = 'kappe'; M1.makeRotationY(r.h).setPosition(r.x, r.y, r.z); s.rad.setMatrixAt(r.n, M1); if (r.halt > 0) Z.put('stop', r.x, r.y + 2.7, r.z, 1, cam); } s.rad.instanceMatrix.needsUpdate = true;
    // Bodenpfeile
    let n = 0; const A = s.pfeil, put = (x, z, h, k, c) => { if (n >= 170) return; M1.makeRotationY(h).scale(P1.set(k, 1, k)).setPosition(x, g.world.height(x, z) + .17, z); A.setMatrixAt(n, M1); C1.set(c).toArray(A.instanceColor.array, n * 3); n++; }; s.wegT = (s.wegT ?? 0) - dt;
    if (!s.ende) { if (s.wegT <= 0) { s.wegT = .3; for (const z of s.ziele) if (z) z.weg = s.R.way(z.o.f, G.x, G.z, 2.6, 60, s.R.von(g.world, z.o.f, G.x, G.z)); s.busWeg = s.letzterAufruf && s.kette.length ? s.R.way(s.halt.f, G.x, G.z, 2.6, 60, s.R.von(g.world, s.halt.f, G.x, G.z)) : null; } for (const z of s.ziele) if (z?.weg) for (let i = 2, l = z.weg; i < l.length - 1 && i < 30; i++) { const p = l[i], q = l[i + 1]; if (hyp(p.x - z.o.x, p.z - z.o.z) < 7.6 || hyp(p.x - G.x, p.z - G.z) < 3) continue; const w = (Math.sin(i * .9 - s.t * 7) + 1) / 2; put(p.x + (z.slot - .5) * .5, p.z, Math.atan2(-(q.x - p.x), -(q.z - p.z)), (.62 + w * .4) * Math.max(.3, 1 - i / 34), ZIELFARBE[z.slot]); }
      if (s.busWeg) for (let i = 1, l = s.busWeg; i < l.length - 1 && i < 34; i++) { const p = l[i], q = l[i + 1]; if (hyp(p.x - BUS.x, p.z - BUS.z) < BUS.r || hyp(p.x - G.x, p.z - G.z) < 2.6) continue; put(p.x, p.z, Math.atan2(-(q.x - p.x), -(q.z - p.z)), 1.25 + .4 * Math.sin(i * .8 - s.t * 12), i & 1 ? '#ffd23f' : s.winter ? '#e2492f' : '#ffffff'); }
      for (const r of s.radler) if (!r.hit || r.v0 < 1) for (let i = 2; i < 34; i += 2) { const p = r.w[Math.floor(r.s / 2) * 2 + i], q = r.w[Math.floor(r.s / 2) * 2 + i + 1]; if (!q) break; put(p.x, p.z, Math.atan2(-(q.x - p.x), -(q.z - p.z)), .75 + .35 * Math.sin(s.t * 12 - i * .5), '#ff3b2e'); } }
    A.count = n; A.instanceMatrix.needsUpdate = A.instanceColor.needsUpdate = true; if (s.wr) { s.welle.visible = true; s.welle.position.set(G.x, G.y + .5, G.z); s.welle.scale.setScalar(s.wr); s.welle.material.opacity = 1 - s.wr / (RUF + 3); } else s.welle.visible = false;
    s.schar.commit(); s.trupp.commit(); Z.commit(); for (const e of s.eis) e.m.userData.eis.rotation.y += dt * 1.2; this.anzeige(g);
  },

  kamera(g) {
    const s = g.s, G = s.guide; s.cam = { x: G.x, y: G.y, z: G.z, H: 34, sh: 0 };
    g.camera((c, dt) => {
      const C = s.cam, k = 1 - Math.exp(-dt * 3.2); let tx = G.x - Math.sin(G.h) * 5, tz = G.z - Math.cos(G.h) * 5, H = 39 + Math.min(20, s.kette.length * .22) + (s.rennt ? 3 : 0); if (s.ende && !s.kette.length) { tx = s.bus.position.x + 3; tz = s.bus.position.z + 2; H = 27; } if (s.ende && s.kette.length) { let a = 1e9, b = -1e9, p = 1e9, q = -1e9; for (const l of s.kette) { a = Math.min(a, l.x); b = Math.max(b, l.x); p = Math.min(p, l.z); q = Math.max(q, l.z); } tx = (a + b) / 2; tz = (p + q) / 2; H = clamp(Math.max((b - a) * .95, (q - p) * 1.6) + 24, 34, 120); }
      C.x += (tx - C.x) * k; C.z += (tz - C.z) * k; C.y += (G.y - C.y) * k; C.H += (H - C.H) * (1 - Math.exp(-dt * 1.5)); if (c.fov !== 42) { c.fov = 42; c.updateProjectionMatrix(); } c.position.set(C.x, C.y + C.H, C.z + C.H * .27); c.lookAt(C.x, C.y, C.z);
    });
  },
  /** Randpfeile und Balken */
  anzeige(g) {
    const s = g.s, cam = g.ctx.camera, W = s.ui.clientWidth || innerWidth, H = s.ui.clientHeight || innerHeight; let n = 0; const { ctx, input } = g, finger = !!ctx.touch?.on, dev = finger + input.lastDevice + input.stand + W; if (dev !== s.dev) { s.dev = dev; s.em = parseFloat(getComputedStyle(s.el.pfeile).fontSize) || 16; for (const [k, a] of [['puste', 'sprint'], ['pfiff', 'jump']]) { const e = s.balken[k].querySelector('kbd'); e.style.display = finger ? 'none' : ''; e.textContent = ctx.t(input.label(a)); } } const em = s.em, oben = Math.min(H * .3, (s.obenBis ? 11.4 : 7.9) * em), unten = H - (finger ? 7.4 : 6.9) * em; if (s.obenBis && s.t > s.obenBis) { s.obenBis = 0; s.el.oben.classList.remove('an'); }
    const voll = [], tag = (x, y, z, html, col, cls = '') => { const e = s.tags[n] ??= s.el.pfeile.appendChild(document.createElement('div')); n++; P1.set(x, y, z).project(cam); let X = (P1.x + 1) / 2 * W, Y = (1 - P1.y) / 2 * H, aus = X < 4.4 * em || X > W - 4.4 * em || Y < oben || Y > unten, w = 0; if (aus) { const dx = X - W / 2, dy = Y - H / 2, k = Math.min((W / 2 - 4.9 * em) / Math.abs(dx || 1), ((dy < 0 ? H / 2 - oben : unten - H / 2) - .3 * em) / Math.abs(dy || 1)); X = W / 2 + dx * k; Y = H / 2 + dy * k; w = Math.atan2(dy, dx); if (X < 14.7 * em && Y > H - 15.6 * em) Y = H - 15.6 * em; if (finger && X > W - 14 * em && Y > H - 15 * em) Y = H - 15 * em; for (let i = 0; i < 4 && voll.some((q) => Math.abs(q[0] - X) < 4.2 * em && Math.abs(q[1] - Y) < 2.1 * em); i++) Y += Y > H / 2 ? -2.2 * em : 2.2 * em; } voll.push([X, Y]); const key = html + cls + aus; if (e.key !== key) { e.key = key; e.className = 'rg-tag ' + cls + (aus ? ' aus' : ''); e.innerHTML = html + '<b class="rg-zeiger"></b>'; } e.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px) translate(-50%,-50%)`; e.style.setProperty('--c', col); e.style.setProperty('--w', w + 'rad'); e.style.display = ''; };
    if (!s.ende) { if (s.busAuf) tag(BUS.x, s.bus.position.y + 4, BUS.z, `<em>${s.letzterAufruf ? 'Bus ×2' : 'Bus'}</em><span>${s.letzterAufruf ? 'Einsteigen!' : 'Einsteigen'}</span>`, s.letzterAufruf ? '#ffd23f' : '#f3ead6', s.letzterAufruf ? 'bus los' : 'bus'); for (const z of s.ziele) if (z) tag(z.o.x, z.o.y + 5, z.o.z, `<em>+${z.n}</em><span>${z.o.name}</span>`, ZIELFARBE[z.slot]); for (const r of s.radler) if (!r.hit && !(r.halt > 0) && hyp(r.x - s.guide.x, r.z - s.guide.z) < 75) tag(r.x, r.y + 3, r.z, '<em>Radler!</em>', '#ff5144', 'rad'); }
    for (; n < s.tags.length; n++) s.tags[n].style.display = 'none'; const p = s.balken.puste, q = s.balken.pfiff; p.style.setProperty('--v', s.puste.toFixed(3)); p.classList.toggle('leer', s.leer); q.style.setProperty('--v', s.pfiff.toFixed(3)); q.classList.toggle('voll', s.pfiff >= 1);
  },
  pop(g, text, x, y, z, cls, col) { const s = g.s, e = document.createElement('div'); P1.set(x, y, z).project(g.ctx.camera); if (Math.abs(P1.x) > 1.05 || Math.abs(P1.y) > 1.05) return; e.className = 'rg-p ' + cls; e.textContent = text; e.style.left = (P1.x + 1) * 50 + '%'; e.style.top = (1 - P1.y) * 50 + '%'; if (col) e.style.color = col; s.el.pop.append(e); e.addEventListener('animationend', () => e.remove()); if (s.el.pop.childElementCount > 14) s.el.pop.firstChild.remove(); },

  stop(g) { const { ctx, s } = g; ctx.time.scale = 1; ctx.audio.music(null); ctx.player.setVisible?.(true); if (s.fov) { ctx.camera.fov = s.fov; ctx.camera.updateProjectionMatrix(); } for (const k of ['schar', 'trupp', 'zeichen']) s[k]?.dispose(); for (const z of s.ziele ?? []) if (z) { z.ring.material.dispose(); z.voll.material.dispose(); } s.pfeilMat?.dispose(); s.schirmX?.material.dispose(); s.halt?.ring.material.dispose(); s.halt?.voll.material.dispose(); s.welle?.material.dispose(); s.eisMat?.dispose(); s.rt?.dispose(); s.bus?.traverse((o) => o.material?.map?.dispose()); },
};

/** eigene Klänge; der Ton-Dienst ruft (ac, out, opt) */
function toene({ audio }) {
  if (toene.fertig === audio) return; toene.fertig = audio; const ton = (ac, out, f, t, d, art = 'triangle', v = .2, zu = 0) => { const o = ac.createOscillator(), h = ac.createGain(); o.type = art; o.frequency.setValueAtTime(f, t); if (zu) o.frequency.exponentialRampToValueAtTime(zu, t + d); h.gain.setValueAtTime(0, t); h.gain.linearRampToValueAtTime(v, t + .012); h.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(h).connect(out); o.start(t); o.stop(t + d + .03); return o; };
  audio.register('rg-klick', (ac, out) => { const t = ac.currentTime; for (const [d, f] of [[0, 2600], [.07, 1500]]) { const n = ac.createBufferSource(), b = ac.createBuffer(1, ac.sampleRate * .03, ac.sampleRate), a = b.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / a.length) ** 3; n.buffer = b; const q = ac.createBiquadFilter(); q.type = 'bandpass'; q.frequency.value = f; const h = ac.createGain(); h.gain.value = .9; n.connect(q).connect(h).connect(out); n.start(t + d); } ton(ac, out, 1320, t + .1, .25, 'sine', .12); ton(ac, out, 1760, t + .17, .3, 'sine', .12); });
  audio.register('rg-klingel', (ac, out) => { const t = ac.currentTime; for (let i = 0; i < 5; i++) { ton(ac, out, 2350, t + i * .055, .22, 'sine', .14); ton(ac, out, 3520, t + i * .055, .16, 'sine', .07); } });
  audio.register('rg-eis', (ac, out) => { const t = ac.currentTime; [784, 988, 1175, 1568].forEach((f, i) => ton(ac, out, f, t + i * .09, .3, 'sine', .16)); });
  audio.register('rg-tusch', (ac, out) => { const t = ac.currentTime; [[196, 0], [247, .02], [294, .04], [392, .16]].forEach(([f, d]) => ton(ac, out, f, t + d, .5, 'sawtooth', .09)); ton(ac, out, 98, t, .45, 'triangle', .3); });
  // Marsch in Schleife: Tuba, Nachschlag, Melodie
  audio.register('rg-band', (ac, out) => {
    const f = (n) => 440 * 2 ** ((n - 69) / 12), bass = [46, 41, 46, 41, 51, 46, 41, 46], mel = [70, 0, 74, 77, 0, 77, 75, 74, 72, 0, 75, 79, 0, 79, 77, 75, 74, 0, 77, 82, 0, 82, 79, 77, 75, 74, 72, 77, 70, 0, 70, 0], q = .25; let next = ac.currentTime + .05, i = 0; const lp = ac.createBiquadFilter(); lp.frequency.value = 1900; lp.connect(out);
    const id = setInterval(() => { if (ac.state !== 'running') { next = ac.currentTime + .05; return; } while (next < ac.currentTime + .4) { const k = i % 32, b = bass[k >> 2]; if (k % 2 === 0) { if (k % 4 === 0) ton(ac, lp, f(b), next, .26, 'triangle', .34); else { for (const d of [12, 16, 19]) ton(ac, lp, f(b + d), next, .12, 'sawtooth', .035); } } if (mel[k]) ton(ac, lp, f(mel[k]), next, .22, 'sawtooth', .085); if (k % 4 === 0) ton(ac, lp, 95, next, .12, 'sine', .3, 45); next += q; i++; } }, 90);
    return { stop() { clearInterval(id); lp.disconnect(); } };
  });
}
