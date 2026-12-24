// Minispiel "Hafenkran": Container vom schaukelnden Leichter nach Ladeplan auf den Kai stapeln. Drehen, Katze, Hub; die Last pendelt an vier Seilen (Rapier-Körper + eigene Seilkräfte).
//
// Worum geht es: fünf Kisten nach Plan stapeln, dann in 31 Sekunden den Gips-Luther obendrauf, bevor der Festumzug da ist.
// Entscheidung je Kiste: sichere Ladung einfach oder heikle anderthalbfach, und das früh (ruhig, wenig Serie) oder spät (Böen, viel Serie)?
// Entscheidung pro Sekunde: warten, bis es ausschwingt, oder das Pendeln mit Gegensteuern fangen (Zeit gegen Genauigkeit gegen Zerbrechliches).
// Spannung: Böen und Wellen werden stärker, die Fracht empfindlicher, der Stapel höher, zuletzt läuft die Uhr.
// Fehler: zu viel Schwung. Kiste landet im Fluss, der Flügel spielt Jazz, der Schwan ist beleidigt, Luther verliert die Nase.
// Gold: alles in der Mitte, Serie nicht abreißen lassen, nichts kaputt, Zeit übrig.
//
// Hafenmaß (Gruppe s.L): x entlang des Kais nach Osten, z zum Fluss, y = 0 Kaioberkante. phi = 0: Ausleger zum Fluss, phi > 0 nach links (Osten, Stapelfläche).
import { zuschauer } from '../lib/bootsrennen-modelle.js';
import { CL, CH, CD, LH, stoffe, festumzug, container, fluegel, lutherFracht, schwan, spreader, kran, kai, schiff, motorboot, rahmen, flachrahmen, Teilchen, Teile } from '../lib/hafenkran-modelle.js';
import { Pult, toene } from '../lib/hafenkran-pult.js';

const ORT = { x: -2266, z: 373, dreh: .16 }, KAI = { x0: -26, x1: 27, z0: -5.6, z1: 8 }, FELD = { x0: 12, x1: 20.6, z0: -4.8, z1: 6.4 }, MITTE = { x: 16, z: .8 };
const G = 16, H = 15, R0 = 8, R1 = 23.5, PHI0 = -1.15, PHI1 = 2.25, LMIN = 1.35, SP = .5, K = 1100, D = 34, DECK = .55, LEICHTER = { x: 7.4, z: 14.9 };
const STEIF = 2.4, ZETA = .14, STEIF0 = 5.5, ZETA0 = .3; // Pendel: Zusatzrückstellung (1/s²), Dämpfungsgrad; …0 = leerer Rahmen, der zappelt weniger
const TEILUNG = CD + .5, TOL = 1, SCHICHT = 95, FINALE = 31, HEIKEL = 1.5, SCHWUNG = 3.2;
const PLAENE = [
  { name: 'Pyramide', s: [[0, 0], [-1, 0], [1, 0], [-.5, 1], [.5, 1], [0, 2]] },
  { name: 'Treppe', s: [[1, 0], [0, 0], [-1, 0], [1, 1], [0, 1], [1, 2]] },
  { name: 'Stadttor', s: [[-.65, 0], [.65, 0], [-.65, 1], [.65, 1], [0, 2], [0, 3]] },
  { name: 'Kirchturm', s: [[0, 0], [-1, 0], [1, 0], [0, 1], [0, 2], [0, 3]] },
];
const WAREN = {
  socken: { farbe: '#b8402f', zeilen: ['LUTHERSOCKEN', '30.000 Paar · Hier steh ich weich'], funk: 'Dreißigtausend Paar Luthersocken. Schön langsam, die sind frisch gewaschen.' },
  papier: { farbe: '#2f6690', zeilen: ['95 ROLLEN PAPIER', 'einseitig bedrucken, bitte kurz fassen'], funk: 'Fünfundneunzig Rollen Papier. Da will wieder einer diskutieren.' },
  bier: { farbe: '#6b5a2e', zeilen: ['KUCKUCKSBIER', '95 Fässer · nicht rollen'], funk: 'Kuckucksbier für den Umzug. Wenn das umkippt, weint die halbe Stadt.' },
  tueren: { farbe: '#5a4a6b', zeilen: ['ERSATZTÜREN', 'Schlosskirche · falls wieder einer nagelt'], funk: 'Ersatztüren für die Schlosskirche. Man lernt ja dazu.' },
  fluegel: { heikel: 1, farbe: '#2f5d8c', art: 'fluegel', funk: 'Ein Konzertflügel. Zum Absetzen nur antippen. Ich höre jeden Fehler.' },
  schwan: { heikel: 1, farbe: '#4f7a4a', zeilen: ['ALTPAPIER', 'gebündelt · Schwäne fernhalten'], art: 'schwan', funk: 'Auf dem Altpapier sitzt Martin, der Schwan. Nicht schaukeln. Der ist nachtragend.' },
  naegel: { heikel: 1, farbe: '#d39a2a', zeilen: ['NÄGEL', '1.517 kg · für Türen aller Art'], funk: 'Nägel, anderthalb Tonnen. Und da hinten kommt einer mit Bugwelle.' },
  luther: { farbe: '#efe9dc', art: 'luther', funk: 'So. Jetzt atmet keiner mehr.' },
};
const ERSATZ = [['#8a5a86', ['ZWIEBELN', 'Ersatzladung · nicht weinen']], ['#6d7f3c', ['GURKEN', 'Ersatzladung · Spreewald, halb so wild']], ['#a85a3a', ['BRATWURST', 'Ersatzladung · Käthe weiß Bescheid']], ['#57717c', ['LEERGUT', 'Ersatzladung · klingt schlimmer, als es ist']]];
const SPRUCH = {
  perfekt: ['Zentimeterarbeit.', 'Da kommt nicht mal die Elbe durch.', 'Kran 1 hätte das nie geschafft.', 'Wie bestellt. Nur schöner.'], sauber: ['Sauber.', 'Kann man so lassen.', 'Der Plan nickt.'], passt: ['Passt. Aus der Ferne.', 'Steht. Mehr wollte ja keiner.'], schief: ['Künstlerische Freiheit.', 'Der Stapler schiebt das zurecht.'],
  daneben: ['Da hat sich der Plan erschreckt.', 'Da parkt sonst der Hafenmeister.', 'Das andere Links!'], wasser: ['Nächster Halt: Hamburg.', 'Elbe eins, Kran null.', 'Die Fische hatten nichts bestellt.'], umgeworfen: ['Das stand da schon richtig!', 'Abriss war nicht bestellt.'],
};
const wahl = (l) => l[Math.random() * l.length | 0], klemm = (v, a, b) => v < a ? a : v > b ? b : v, zu = (v, z, d) => v < z ? Math.min(z, v + d) : Math.max(z, v - d), weich = (t) => t * t * (3 - 2 * t);
const ZUG_VON = 84, ZUG_BIS = 27, bahn = (x) => -19.6 + 7.6 * weich(klemm((42 - x) / 14, 0, 1)); // Weg des Festumzugs im Hafenmaß: neben der Straße An der Elbe, hinter der Fahrkartenbude herum, dann zum Kai
let lauf = 0; // wie oft in dieser Sitzung gespielt: wechselt den Ladeplan

export default {
  id: 'hafenkran', cat: 'elbe', name: { de: 'Hafenkran' },
  desc: { de: 'Kran 1 liegt in der Elbe. Du fährst Kran 2. Stapel fünf Kisten nach Plan auf den Kai. Heikle zählen anderthalbfach: Der Flügel verstimmt, der Schwan ist nachtragend. Zuletzt kommt Luther obendrauf, bevor der Festumzug da ist.' },
  how: [{ keys: 'A / D', de: 'Kran drehen' }, { keys: 'W / S', de: 'Laufkatze vor und zurück' }, { keys: 'Leertaste / Shift', de: 'Haken hoch und runter, greift von selbst' }, { keys: 'F / Klick', de: 'Loslassen, am besten über der gelben Marke' }, { keys: 'C', de: 'Kabine oder Seitenblick' }],
  place: { x: -2262, z: 364, heading: Math.PI + ORT.dreh }, radius: 4,
  score: { unit: { de: 'Punkte' }, better: 'high', medals: [550, 1100, 1700] },
  hour: 16, weather: 'clear', load, start, update,
  stop(g) { const s = g.s; g.ctx.time.scale = 1; g.ctx.audio.music?.(null); g.ctx.ui.objective?.(null); g.ctx.player.setVisible?.(true); const c = g.ctx.camera; if (s.fov) { c.fov = s.fov; c.near = s.near; c.updateProjectionMatrix(); } if (s.linie) s.linie.paused = false; if (s.tempo != null) g.ctx.sky.speed = s.tempo; g.ctx.ui.prompt?.('hafenkran', null); s.teil?.weg(); s.zug?.weg(); s.st?.weg(); },
};

// ================================================================ Aufbau
async function load(g) {
  const { THREE, world, ctx } = g, s = g.s, st = s.st = stoffe(), L = s.L = new THREE.Group(), co = Math.cos(ORT.dreh), si = Math.sin(ORT.dreh), welt = (x, z) => [ORT.x + x * co + z * si, ORT.z - x * si + z * co];
  let y = 2.9; for (let x = KAI.x0; x <= KAI.x1; x += 5.3) for (let z = KAI.z0; z <= KAI.z1; z += 3.5) y = Math.max(y, world.height(...welt(x, z)) + .12);
  L.position.set(ORT.x, y, ORT.z); L.rotation.y = ORT.dreh; g.add(L); s.wasser = (world.waterLevel(...welt(LEICHTER.x, LEICHTER.z)) ?? .6) - y;
  const P = await g.rapier({ g: G }), R = s.R = P.R, w = s.w = P.w; s.schritt = w.step.bind(w); w.step = () => {}; // eigener Takt mit feinen Schritten
  Object.assign(s, { T: Math.random() * 50, sicht: 'kabine', phase: 'vor', teile: [], raus: [], reihe: [], dran: null, plan: PLAENE[g.opt?.plan ?? lauf++ % PLAENE.length], serie: 0, punkte: 0, wind: { x: 0, z: 0, boe: null, naechste: 9 }, welle: 0, sTot: 0, fertig: 0, funkT: 0, stats: [] });
  // Die MS Katharina bleibt solange am Steg liegen, der Tag vergeht schneller: Schichtende im Abendlicht
  const C = ctx.boats?.cruise; if (C && !C.aboard && !C.paused) try { const i = C.stops.findIndex((q) => q.x < -1500); if (i >= 0) { C.goto(i); C.paused = true; s.linie = C; } } catch (e) { console.warn('[hafenkran] Schiff', e.message); } if (ctx.sky.speed != null) { s.tempo = ctx.sky.speed; ctx.sky.speed = 0; }
  s.fov = ctx.camera.fov; s.near = ctx.camera.near; ctx.player.setVisible?.(false);

  for (let x = -21.6; x < 24; x += 8.8) try { const f = ctx.vegetation?.clear?.(...welt(x, 1.2), 8.2); if (typeof f === 'function') g.off.push(f); } catch { /* ohne Bewuchs */ } // Büsche wachsen sonst durch den Kai

  // Kulisse
  L.add(kai(st, KAI, FELD, s.wasser)); const kr = s.kr = kran(st, H, R1); L.add(kr.fest, kr.dreh); s.schiff = schiff(st, DECK); s.schiff.g.position.set(LEICHTER.x, s.wasser, LEICHTER.z); L.add(s.schiff.g);
  s.boot = motorboot(st); s.boot.visible = false; L.add(s.boot); altbestand(s, st);
  s.teil = new Teilchen(300); L.add(s.teil.mesh);
  s.sp = spreader(st); L.add(s.sp); s.seile = new THREE.InstancedMesh(new THREE.CylinderGeometry(.03, .03, 1, 6), st.seil, 4); s.seile.frustumCulled = false; s.seile.castShadow = true; L.add(s.seile);

  // Körper
  const fest = (x, y, z, a, b, c) => { const k = w.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(x, y, z)); w.createCollider(R.ColliderDesc.cuboid(a, b, c).setFriction(.9), k); };
  fest((KAI.x0 + KAI.x1) / 2, -3, (KAI.z0 + KAI.z1) / 2, (KAI.x1 - KAI.x0) / 2, 3, (KAI.z1 - KAI.z0) / 2); fest(0, -2.8, KAI.z0 - 20, 70, 2, 20); fest(KAI.x1 + 20, -3.3, 1, 20, 2, 7); fest(0, 7, 0, 1.6, 8, 1.6);
  const b = s.leib = w.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(LEICHTER.x, s.wasser, LEICHTER.z)), kol = (x, y, z, a, q, c) => w.createCollider(R.ColliderDesc.cuboid(a, q, c).setTranslation(x, y, z).setFriction(.9), b);
  kol(-2.6, DECK - .6, 0, 15.6, .6, 4.4); for (const z of [-4.75, 4.75]) kol(-.7, .5, z, 23, 1, .45); kol(-21.4, .7, 0, 2.6, .8, 4.6); kol(18, 2, 0, 4.9, 2.4, 4.9); kol(17.2, 4.8, 0, 1.9, 1.1, 2.4);
  const k = s.k = { phi: .42, r: 14, L: 6, sv: 0, tv: 0, hv: 0, ax: 0, az: 0, vax: 0, vaz: 0, last: null, auto: 0, ein: { dreh: 0, katze: 0, hub: 0 }, schlaff: false, winkel: 0, versatz: new THREE.Vector3(), wx: 0, wz: 0, wvx: 0, wvz: 0 };
  k.ax = Math.sin(k.phi) * k.r; k.az = Math.cos(k.phi) * k.r; k.leer = w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(k.ax, H - k.L - SP / 2, k.az).setAngularDamping(1.4).setCanSleep(false)); w.createCollider(R.ColliderDesc.cuboid(CL / 2 - .1, SP / 2, CD / 2 - .1).setDensity(.1).setFriction(.2), k.leer);

  // Ladeplan
  s.plaetze = s.plan.s.map(([z, l], i, a) => ({ i, k: z, l, x: MITTE.x, z: MITTE.z + z * TEILUNG, y: l * CH, spitze: i === a.length - 1, last: null, stuetzen: a.flatMap(([q, m], j) => m === l - 1 && Math.abs(q - z) < .9 ? [j] : []) }));
  // Ladung: Plätze auf dem Leichter mischen, Luther steht hinten
  s.liege = [-13, -6.3, .4, 7.1].flatMap((x) => [-2.1, 2.1].map((z) => ({ x: x + .2, z, last: null }))); const frei = s.liege.slice(); for (let i = frei.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [frei[i], frei[j]] = [frei[j], frei[i]]; }
  const misch = (l) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [l[i], l[j]] = [l[j], l[i]]; } return l; };
  s.reihe = ['socken', ...misch(['papier', 'bier', 'tueren']), ...misch(['fluegel', 'schwan', 'naegel'])].map((a, i) => ladung(g, a, frei[i], 11 + i * 7)); s.luther = ladung(g, 'luther', frei[7], 3); s.ersatz = 0;
  s.dran = s.reihe[0]; s.wahl = [s.dran]; // die erste Kiste ist vorgegeben, danach hat man die Wahl

  // Hilfen: Umrisse, Landemarke, Lot, Leitstrahl
  const mb = (f, o, tief = false) => st.neu(new THREE.MeshBasicMaterial({ color: f, transparent: true, opacity: o, depthTest: tief, depthWrite: false, toneMapped: false, fog: false })), hu = s.hu = { geister: [], landung: new THREE.Group(), pfeil: null };
  for (let i = 0; i < 3; i++) { const q = new THREE.Group(), m = mb('#ffd86b', .9), f = mb('#ffd86b', .1, true); q.add(new THREE.Mesh(rahmen(CL, CH, CD), m), new THREE.Mesh(new THREE.BoxGeometry(CL, CH, CD), f), new THREE.Mesh(rahmen(2.4, LH, 2.4), m), new THREE.Mesh(new THREE.BoxGeometry(2.4, LH, 2.4), f)); q.renderOrder = 6; q.userData = { m, f }; L.add(q); hu.geister.push(q); q.visible = false; for (const c of q.children) c.renderOrder = 6; }
  hu.lm = mb('#ffffff', .95); hu.lf = mb('#ffffff', .2); hu.kiste = new THREE.Mesh(flachrahmen(CL, CD), hu.lm); hu.pal = new THREE.Mesh(flachrahmen(2.4, 2.4), hu.lm); hu.fl = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), hu.lf); hu.schatten = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), st.neu(new THREE.MeshBasicMaterial({ color: '#0a0d10', transparent: true, opacity: .42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }))); hu.landung.add(hu.schatten, hu.fl, hu.kiste, hu.pal);
  hu.strahl = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, 1, 6), hu.lm); hu.lot = new THREE.Mesh(new THREE.RingGeometry(.42, .6, 28).rotateX(-Math.PI / 2), hu.lotm = mb('#ffffff', .9)); hu.punkt = new THREE.Mesh(new THREE.CircleGeometry(.16, 16).rotateX(-Math.PI / 2), hu.lotm); hu.lot.add(hu.punkt);
  hu.wahl = [['SICHER', '×1', '#ffd86b'], ['HEIKEL', '×1,5', '#ff9a4c']].map(([a, b, f]) => { const c = document.createElement('canvas'); c.width = 384; c.height = 136; const q = c.getContext('2d'); q.fillStyle = 'rgba(12,36,35,.88)'; q.beginPath(); q.roundRect(4, 4, 376, 104, 14); q.fill(); q.fillStyle = f; q.fillRect(4, 98, 376, 10); q.beginPath(); q.moveTo(168, 107); q.lineTo(216, 107); q.lineTo(192, 134); q.fill(); q.textBaseline = 'middle'; q.font = '800 62px "Avenir Next Condensed","Roboto Condensed","Arial Narrow",Arial,sans-serif'; q.textAlign = 'left'; q.fillStyle = '#f6f1e4'; q.fillText(a, 22, 54); q.textAlign = 'right'; q.fillStyle = f; q.fillText(b, 362, 54); const t = st.neu(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Sprite(st.neu(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, toneMapped: false, fog: false }))); m.renderOrder = 8; m.scale.set(3.9, 1.38, 1); m.visible = false; const r = new THREE.Mesh(rahmen(CL + .1, CH + .1, CD + .1, .09), mb(f, .8)); r.renderOrder = 7; r.visible = false; s.schiff.g.add(m, r); return { m, r, f }; });
  hu.pfeil = new THREE.Mesh(new THREE.ConeGeometry(.75, 1.5, 4).rotateX(Math.PI), mb('#ffd86b', .95)); hu.dranR = new THREE.Mesh(rahmen(CL + .1, CH + .1, CD + .1, .09), mb('#ffd86b', .95)); hu.dranL = new THREE.Mesh(rahmen(2.5, LH + .1, 2.5, .09), hu.dranR.material); for (const m of [hu.kiste, hu.pal, hu.fl, hu.strahl, hu.lot, hu.punkt, hu.pfeil, hu.dranR, hu.dranL]) m.renderOrder = 7; hu.schatten.renderOrder = 2; hu.fl.renderOrder = 6;
  L.add(hu.landung, hu.strahl, hu.lot, hu.pfeil); s.schiff.g.add(hu.dranR, hu.dranL); hilfenAus(s);
  hu.wellen = Array.from({ length: 3 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 40).rotateX(-Math.PI / 2), mb('#fff', 0, true)); m.visible = false; m.userData.t = 9; L.add(m); return m; });

  // Leute
  const wer = (o, x, z, h, anim, y = 0, wo = L) => { const p = g.person(o); wo.add(p.object3d); p.object3d.position.set(x, y, z); p.object3d.rotation.y = h; p.play(anim); p.grund = anim; return p; };
  s.horst = wer({ outfit: 'warnweste', seed: 66, height: 1.8 }, 9.4, -4.6, -2.2, 'point'); s.kaethe = wer({ outfit: 'katharina', seed: 33, female: true }, 24.4, 5.6, 1.2, 'idle'); s.gast = wer({ outfit: 'tourist', seed: 21 }, 25.2, -4.4, 1.9, 'idle'); s.kapitaen = wer({ outfit: 'kapitaen', seed: 55, female: true }, 14, 0, Math.PI / 2, 'lean', 1.42, s.schiff.g); s.kapitaen.object3d.position.set(13.9, 1.42, 3.9);
  s.fahrer = wer({ outfit: 'alltag', seed: 1 }, kr.sitz.x, kr.sitz.z, Math.PI, 'drive', kr.sitz.y, kr.dreh); s.leute = [s.horst, s.kaethe, s.gast, s.kapitaen, s.fahrer];

  s.zug = festumzug(st, zuschauer); L.add(s.zug.g); s.zugH = (x, z) => world.height(...welt(x, z)) - y;
  toene(ctx.audio); s.pult = new Pult(g); s.kamP = new THREE.Vector3(); s.kamL = new THREE.Vector3(); s.kamOP = new THREE.Vector3(); s.kamOL = new THREE.Vector3(); s.v = new THREE.Vector3(); s.v2 = new THREE.Vector3(); s.q = new THREE.Quaternion(); s.o = new THREE.Object3D();
  stellen(g, 0); bild(g, 0); L.updateMatrixWorld(true); g.camera((c, dt) => kamera(g, c, dt));
}

/** alte Container im Hintergrund, ein Zeichenaufruf je Stück */
function altbestand(s, st) { for (const [x, y, z, r, f, t, sd] of [[-18.5, 0, 1.2, .03, '#7a4a3a', ['VEB', 'steht hier seit 1987'], 41], [-18.2, 1, 1, -.02, '#5f7f86', ['FUNDSACHEN', 'Inhalt unbekannt'], 43], [-11.4, 0, -4.4, 0, '#8c8a55', ['STREUSALZ', 'reicht bis 2071'], 47]]) { const c = container(st, f, t, sd); c.position.set(x, CH / 2 + y * CH, z); c.rotation.y = r; s.L.add(c); } }

function ladung(g, art, liege, seed) {
  const s = g.s, st = s.st, W = WAREN[art] ?? { farbe: ERSATZ[s.ersatz % 4][0], zeilen: ERSATZ[s.ersatz % 4][1], funk: 'Ersatz ist da. Frag nicht, woher.' }; if (!WAREN[art]) s.ersatz++;
  const t = { art: W.art ?? 'kiste', id: art, W, h: CH, hx: CL / 2, hz: CD / 2, zust: 'schiff', liege, heil: 1, body: null, t: 0, ruhe: 0, zorn: 0, stoesse: 0, flog: false };
  if (t.art === 'fluegel') t.o = fluegel(st); else if (t.art === 'luther') { const f = lutherFracht(st); t.o = f.g; t.nase = f.nase; t.kopf = f.kopf; t.h = LH; t.hx = t.hz = 1.2; } else t.o = container(st, W.farbe, W.zeilen, seed);
  if (t.art === 'schwan') { t.martin = schwan(st); t.martin.g.position.set(1.2, CH / 2, .1); t.martin.g.rotation.y = .4; t.martin.g.scale.setScalar(1.45); t.o.add(t.martin.g); }
  liege.last = t; t.rel = { x: liege.x, y: DECK + .1 + t.h / 2, z: liege.z }; t.o.position.set(t.rel.x, t.rel.y, t.rel.z); s.schiff.g.add(t.o);
  t.kol = s.w.createCollider(s.R.ColliderDesc.cuboid(t.hx, t.h / 2, t.hz).setTranslation(t.rel.x, t.rel.y, t.rel.z).setFriction(.6), s.leib); s.teile.push(t); return t;
}

function start(g) {
  const s = g.s; s.phase = 'schicht'; s.pult.zeigen(true); if (s.tempo != null) g.ctx.sky.speed = 2.8; g.score(0); g.hud('ladung', { de: 'Ladung' }, '0/6'); g.hud('serie', { de: 'Serie' }, '×1'); g.timer(SCHICHT, () => { s.zeitum = true; g.sound('horn', { vol: .5 }); if (s.k.last || s.raus.length) g.toast({ de: 'Feierabend! Die Kiste noch, dann kommt der Luther.' }); naechstes(g); });
  g.ctx.audio.music?.('race'); s.winde = g.loop('hk-winde', { vol: 0 }); s.winde?.setVolume?.(0); g.ctx.ui.objective?.({ de: `Ladeplan „${s.plan.name}“: gelb umrandete Kiste holen, auf gelben Umriss stellen` }); funk(g, 'Kran 2, hörst du mich? Kran 1 antwortet seit Dienstag nicht mehr. Der liegt in der Elbe.', 5200);
}
/** Beschriftung der beiden Achsen am benutzten Gerät */
function achsen(g) { const i = g.input, L = (a) => i.label(a); return g.ctx.touch?.on || i.lastDevice === 'gamepad' ? [' ←→', ' ↑↓'].map((r) => (i.klein ? i.stickName() : 'Stick') + r) : [`${L('left')} ${L('right')}`, `${L('fwd')} ${L('back')}`]; }
function funk(g, text, ms = 3600, wer = 'Jochen (Einweiser)') { g.ctx.ui.subtitle?.(wer, { de: text }, ms); g.s.funkT = g.time; }

// ================================================================ Ablauf
function update(g, dt) {
  const s = g.s; steuern(g, dt); wetter(g, dt); const n = klemm(Math.ceil(dt * 240), 1, 14); for (let i = 0; i < n; i++) physik(g, dt / n); s.T += dt; logik(g, dt); stellen(g, dt); bild(g, dt);
  const cam = g.ctx.camera; s.pult.bild(dt, cam);
}

function steuern(g, dt) {
  const s = g.s, i = g.input, k = s.k, e = k.ein, x = i.axis('x'), y = i.axis('y'), aus = s.phase === 'ende', seite = s.sicht === 'seite', gp = i.gamepad, ry = gp ? gp.axes[3] ?? 0 : 0;
  if (i.pressed('camera')) { i.eat('camera'); s.sicht = seite ? 'kabine' : 'seite'; if (!s.gesagt && !seite) { s.gesagt = true; const [q, h] = achsen(g); g.toast({ de: `Seitenblick: ${q} fährt die Katze, ${h} dreht den Kran.` }); } g.sound('click'); }
  s.rad = klemm((s.rad ?? 0) * Math.exp(-dt * 6) + (i.wheel ?? 0) * .5, -1, 1); let hub = (i.down('up') || i.down('yawR') ? 1 : 0) - (i.down('downw') && !i.down('camera') || i.down('yawL') ? 1 : 0) - (Math.abs(ry) > .2 ? ry : 0) - (Math.abs(s.rad) > .12 ? s.rad : 0);
  e.dreh = aus ? 0 : seite ? y : -x; e.katze = aus ? 0 : seite ? x : y; e.hub = aus ? .35 * (k.last ? 0 : 1) : klemm(hub, -1, 1); if (!k.last && k.schlaff && Math.hypot(k.ux - k.ax, k.uz - k.az) > 1.3) { k.auto = Math.max(k.auto, .3); e.hub = 0; } // Rahmen liegt noch auf, Kran ist schon weg: anheben
  if (k.auto > 0) { k.auto -= dt; if (e.hub === 0) e.hub = .8; else if (e.hub < 0) k.auto = 0; }
  if (!aus && (i.pressed('use') || i.pressed('fire') || i.pressed('enter'))) { if (k.last) loslassen(g); else { g.sound('click'); if (s.dran && g.time - (s.leerT ?? -9) > 4) { s.leerT = g.time; g.toast({ de: 'Da hängt noch nichts. Auf der gelb umrandeten Kiste absetzen, er greift von selbst.' }); } } }
}

/** Wind mit Böen, Dünung, Bugwelle */
function wetter(g, dt) {
  const s = g.s, w = s.wind, stufe = s.phase === 'finale' ? 5 : Math.min(5, s.fertig + s.verluste * .5 || 0), grund = .12 + stufe * .05; let zx = Math.sin(s.T * .5) * grund, zz = Math.cos(s.T * .37) * grund * .6;
  if (s.phase !== 'ende') w.naechste -= dt; if (w.naechste < 1.1 && !w.boe) { const r = (Math.random() < .75 ? 1 : -1), q = (Math.random() - .5) * 1.2, a = .75 + stufe * .27; w.boe = { x: Math.cos(q) * r * a, z: Math.sin(q) * a, t: -1.1, T: 1.9 + Math.random() * .8 }; g.sound('wind', { vol: .7, rate: 1.2 }); s.pult.wind(`BÖE AUS ${r > 0 ? 'WEST' : 'OST'}`); }
  if (w.boe) { const b = w.boe; b.t += dt; if (b.t > 0) { const f = Math.sin(Math.PI * klemm(b.t / b.T, 0, 1)); zx += b.x * f; zz += b.z * f; if (Math.random() < dt * 46) laub(s, b); } else if (Math.random() < dt * 14) laub(s, b); if (b.t > b.T * .75) s.pult.wind(null); if (b.t > b.T) { w.boe = null; w.naechste = 8.5 - stufe * .75 + Math.random() * 3.5; } }
  w.x += (zx - w.x) * Math.min(1, dt * 5); w.z += (zz - w.z) * Math.min(1, dt * 5);
  if (s.bootT != null) { s.bootT += dt; const x = 62 - s.bootT * 15, b = s.boot; b.visible = x > -95; b.position.set(x, s.wasser + .15 + Math.sin(s.bootT * 9) * .09, 31); b.rotation.z = -.09 + Math.sin(s.bootT * 7) * .03; if (b.visible && Math.random() < dt * 40) s.teil.los({ x: x + 3, y: s.wasser + .1, z: 31, n: 2, v: 1.6, auf: 2.6, vx: 5, s: .2, T: .7, farben: ['#eef5f4', '#cfe0df'] }); if (!b.visible) s.bootT = null; }
  s.welle = zu(s.welle, s.bootT != null && s.bootT > 2.6 && s.bootT < 9 ? 1 : 0, dt * .45);
}
function laub(s, b) { const k = s.k, a = Math.hypot(b.x, b.z) || 1; s.teil.los({ x: k.ax - b.x / a * 11, y: 3 + Math.random() * 9, z: k.az - b.z / a * 11 + (Math.random() - .5) * 12, n: 1, v: .6, auf: .6, vx: b.x / a * 13, vz: b.z / a * 13, g: .6, d: .05, s: .15, T: 1.7, w: 12, farben: ['#8d9a45', '#b98b3c', '#d3c27c', '#6e7f3a'] }); }

/** Lage des Leichters zur Zeit t */
function seegang(s, t, o) { const n = klemm(s.fertig ?? 0, 0, 5), a = .07 + n * .022 + s.welle * .24, r = .008 + n * .003 + s.welle * .03; o.y = s.wasser + a * (Math.sin(t * 1.15) * .65 + Math.sin(t * .71 + 1) * .5); o.x = LEICHTER.x + Math.sin(t * .31) * (.12 + n * .05); o.z = LEICHTER.z + Math.sin(t * .47 + 2) * (.08 + n * .035 + s.welle * .12); o.rx = r * Math.sin(t * .93 + .4); o.rz = r * .28 * Math.sin(t * .64); return o; }
const lage = {}, qa = { x: 0, y: 0, z: 0, w: 1 }, I = { x: 0, y: 0, z: 0 }, PT = { x: 0, y: 0, z: 0 };

function physik(g, h) {
  const s = g.s, k = s.k, e = k.ein, w = s.w, last = k.last, b = last?.body ?? k.leer;
  // Antriebe mit Rampe
  const sm = Math.min(.62, 9 / k.r), rampe = (v, z, a, br) => zu(v, z, (z === 0 || v * z < 0 ? br : a) * h);
  k.sv = rampe(k.sv, e.dreh * sm, .8, 1.1); k.tv = rampe(k.tv, e.katze * 6, 6, 8); let ho = last ? 5 : 6.6, ru = last ? 4.9 : 6.6; const luft = Math.max(0, k.luft ?? 9); if (e.hub < 0) ru = Math.min(ru, (last ? 1.9 : 2.2) + luft * 1.6); k.hv = rampe(k.hv, e.hub > 0 ? -e.hub * ho : -e.hub * ru, 10, 16); if (k.hv > 0 && k.hv > ru) k.hv = Math.max(ru, k.hv - 22 * h);
  k.phi += k.sv * h; if (k.phi < PHI0 || k.phi > PHI1) { k.phi = klemm(k.phi, PHI0, PHI1); k.sv = 0; } k.r += k.tv * h; if (k.r < R0 || k.r > R1) { k.r = klemm(k.r, R0, R1); k.tv = 0; } k.L += k.hv * h; const Lm = k.schlaff ? k.Lmax : 18.2; if (k.L > Lm) { k.L = Lm; k.hv = Math.min(0, k.hv); } if (k.L < LMIN) { k.L = LMIN; k.hv = Math.max(0, k.hv); }
  const ax = Math.sin(k.phi) * k.r, az = Math.cos(k.phi) * k.r; k.vax = (ax - k.ax) / h; k.vaz = (az - k.az) / h; k.ax = ax; k.az = az;
  // Leichter
  s.tP = (s.tP ?? s.T) + h; seegang(s, s.tP, lage); I.x = lage.x; I.y = lage.y; I.z = lage.z; s.leib.setNextKinematicTranslation(I); const cx = Math.cos(lage.rx / 2), sx = Math.sin(lage.rx / 2), cz = Math.cos(lage.rz / 2), sz = Math.sin(lage.rz / 2); qa.x = sx * cz; qa.y = -sx * sz; qa.z = cx * sz; qa.w = cx * cz; s.leib.setNextKinematicRotation(qa);
  // vier Seile: einseitige Federn von der Katze zur Last
  const t = b.translation(), q = b.rotation(), v = b.linvel(), o = b.angvel(), m = b.mass(), oben = last ? last.h / 2 + SP : SP / 2, dx = .75, dz = .08, l0 = Math.hypot(k.L, dx, dz), dl = k.hv * k.L / l0; let zug = 0, dm = 0;
  for (let i = 0; i < 4; i++) {
    const X = i & 1 ? 1.5 : -1.5, Zz = i & 2 ? .58 : -.58, ux = q.y * Zz - q.z * oben, uy = q.z * X - q.x * Zz, uz = q.x * oben - q.y * X, rx = X + 2 * (q.w * ux + q.y * uz - q.z * uy), ry = oben + 2 * (q.w * uy + q.z * ux - q.x * uz), rz = Zz + 2 * (q.w * uz + q.x * uy - q.y * ux);
    const ex = t.x + rx - ax - (i & 1 ? .75 : -.75), ey = t.y + ry - H, ez = t.z + rz - az - (i & 2 ? .5 : -.5), d = Math.hypot(ex, ey, ez), deh = d - l0; dm += d / 4; if (deh <= 0) continue;
    const nx = ex / d, ny = ey / d, nz = ez / d, vr = (v.x + o.y * rz - o.z * ry - k.vax) * nx + (v.y + o.z * rx - o.x * rz) * ny + (v.z + o.x * ry - o.y * rx - k.vaz) * nz - dl, f = Math.max(0, K / 4 * deh + D / 4 * vr) * m * h; if (!f) continue; zug += f / m / h; I.x = -nx * f; I.y = -ny * f; I.z = -nz * f; PT.x = t.x + rx; PT.y = t.y + ry; PT.z = t.z + rz; b.applyImpulseAtPoint(I, PT, true);
  }
  k.zug = zug; k.schlaff = dm < l0 - .03; k.Lmax = Math.sqrt(Math.max(1, dm * dm - dx * dx)) + .1; if (k.schlaff && k.hv > 0 && k.L > k.Lmax) { k.L = Math.max(k.Lmax, k.L - 6 * h); k.hv = 0; }
  // Wind; dazu Rückstellung und Dämpfung über die reine Physik hinaus: das Pendeln bleibt spürbar, aber fangbar (Schwingdauer ~3 s statt 6 s)
  const st = last ? STEIF : STEIF0, om = Math.sqrt(G / Math.max(2, k.L) + st), c = 2 * (last ? ZETA : ZETA0) * om, wf = last ? 1 : .35; I.x = m * h * (s.wind.x * wf - c * (v.x - k.vax) - st * (t.x - ax)); I.y = 0; I.z = m * h * (s.wind.z * wf - c * (v.z - k.vaz) - st * (t.z - az)); if (!k.schlaff) b.applyImpulse(I, true);
  // Aufrichten: der leere Rahmen kippt nicht um, wenn er an einer Kante aufsitzt; die Last dreht sich nur gerade
  { const j = q.w < 0 ? -2 : 2, kq = last ? 5 : 90, cq = last ? 1.6 : 15; const w1 = b.angvel(); I.x = w1.x; I.y = w1.y + (-kq * j * q.y - cq * w1.y) * h; I.z = w1.z; if (!last) { I.x += (-kq * j * q.x - cq * w1.x) * h; I.z += (-kq * j * q.z - cq * w1.z) * h; } b.setAngvel(I, true); }
  // Führungsklauen: ziehen den leeren Rahmen kurz vor dem Greifen zur Kiste
  if (!last && k.zieh) { I.x = m * h * klemm(k.zieh.x * 14, -8, 8); I.z = m * h * klemm(k.zieh.z * 14, -8, 8); b.applyImpulse(I, true); }
  if (last && t.y - last.h / 2 < s.wasser && t.z > KAI.z1) nass(g, last, b, h, t, v, m);
  for (const p of s.raus) if (p.zust === 'nass') { const T = p.body.translation(), Vv = p.body.linvel(), M = p.body.mass(), u = klemm((s.wasser + .35 - (T.y - p.h / 2)) / p.h, 0, 1), auf = p.t < 2.2 ? 1.55 : 1.55 - (p.t - 2.2) * .5; I.x = M * h * (-1.7 - Vv.x) * 1.2 * u; I.y = M * h * (G * auf * u - Vv.y * 2.6 * u); I.z = M * h * (.3 - Vv.z) * 1.2 * u; p.body.applyImpulse(I, true); const O = p.body.angvel(); I.x = -O.x * M * h * 6 * u; I.y = -O.y * M * h * 4 * u; I.z = -O.z * M * h * 6 * u; p.body.applyTorqueImpulse(I, true); }
  // Stöße messen: Geschwindigkeitssprung über den Rechenschritt
  const va = last ? b.linvel() : null; for (const p of s.raus) if (p.zust === 'frei') p.va = p.body.linvel(); w.timestep = h; s.schritt();
  if (last) { const n = b.linvel(); last.dv = (last.dv ?? 0) * (1 - 40 * h) + Math.hypot(n.x - va.x, n.y - va.y + G * h, n.z - va.z); } for (const p of s.raus) if (p.va) { const n = p.body.linvel(); p.dv = (p.dv ?? 0) * (1 - 40 * h) + Math.hypot(n.x - p.va.x, n.y - p.va.y + G * h, n.z - p.va.z); p.va = null; }
}
function nass(g, p, b, h, t, v, m) { const u = klemm((g.s.wasser - (t.y - p.h / 2)) / p.h, 0, 1); I.x = -v.x * m * h * 1.5 * u; I.y = m * h * (G * .8 * u - v.y * 2 * u); I.z = -v.z * m * h * 1.5 * u; b.applyImpulse(I, true); if (!p.gebadet) { p.gebadet = true; platsch(g, t.x, t.z, 1); if (p.art !== 'kiste') schaden(g, p, 3); } }

/** Höhe der Fläche unter einem Rechteck: Stapel, Kai, Leichter, Wasser */
function flaeche(s, x, z, hx, hz, ohne) {
  let y = s.wasser; const kx = klemm(x, KAI.x0, KAI.x1), kz = klemm(z, KAI.z0, KAI.z1); if (Math.abs(x - kx) < hx * .6 && Math.abs(z - kz) < hz * .6) y = 0; const ly = s.schiff.g.position.y; if (Math.abs(z - LEICHTER.z) < 5 + hz && x > LEICHTER.x - 24 && x < LEICHTER.x + 23) y = Math.max(y, ly + (Math.abs(z - LEICHTER.z) > 4.6 - hz ? 1.45 : DECK + .1), x + hx > LEICHTER.x + 13 ? ly + 4.4 : -9);
  for (const p of s.teile) if (p !== ohne && p.zust !== 'weg' && p.zust !== 'nass') { const c = p.zust === 'schiff' ? s.v.copy(p.o.position).applyMatrix4(s.schiff.g.matrix) : p.o.position; if (Math.abs(c.x - x) < hx + p.hx - .04 && Math.abs(c.z - z) < hz + p.hz - .04) y = Math.max(y, c.y + p.h / 2); }
  return y;
}
const offen = (s, p) => !p.last && p.stuetzen.every((i) => s.plaetze[i].last?.zust === 'fest');
const erlaubt = (s, p, t) => offen(s, p) && (t.art === 'luther' || !p.spitze);

function logik(g, dt) {
  const s = g.s, k = s.k, last = k.last, b = last?.body ?? k.leer, t = b.translation(); k.ux = t.x; k.uz = t.z; k.winkel = Math.atan2(Math.hypot(t.x - k.ax, t.z - k.az), k.L + 1);
  const unten = last ? t.y - last.h / 2 : t.y - SP / 2, hx = last ? last.hx : CL / 2 - .1, hz = last ? last.hz : CD / 2 - .1; k.unten = unten; k.grund = flaeche(s, t.x, t.z, hx, hz, last); k.luft = unten - k.grund;
  if (s.zeitum && last && s.phase === 'schicht' && (s.ueber = (s.ueber ?? 0) + dt) > 10) { funk(g, 'Feierabend ist Feierabend. Ich mach den Haken auf.', 2600); return loslassen(g); }
  // Ziel und Abstand
  s.ziel = null; k.zieh = null; let d = 99; if (s.vorlauf > 0 && (s.vorlauf -= dt) <= 0) uhrAn(g);
  if (g.ctx.touch?.on && g.time > 8 && !s.zettel) { s.zettel = true; g.ctx.ui.objective?.(null); } // auf dem Telefon ist der Platz knapp
  if (!last && s.wahl.length > 1) { const w = (p) => { const c = s.v.copy(p.o.position).applyMatrix4(s.schiff.g.matrix); return Math.hypot(c.x - t.x, c.z - t.z); }; for (const p of s.wahl) if (p !== s.dran && p.zust === 'schiff' && (s.dran?.zust !== 'schiff' || w(p) < w(s.dran) - .8)) s.dran = p; } // gemeint ist die Kiste, über der der Haken gerade ist
  if (last) { let best = 1e9; for (const p of s.plaetze) if (erlaubt(s, p, last)) { const q = Math.hypot(t.x - p.x, t.z - p.z); if (q < best) { best = q; s.ziel = p; } } d = best; if (d > 3) s.fernT = g.time; }
  else if (s.dran?.zust === 'schiff' && k.auto <= 0) { const c = s.v.copy(s.dran.o.position).applyMatrix4(s.schiff.g.matrix), ox = c.x - t.x, oz = c.z - t.z, oben = c.y + s.dran.h / 2, sp = unten - oben; d = Math.hypot(ox, oz); s.dranP = { x: c.x, z: c.z, y: oben }; if (sp < 1.7 && sp > -.4 && Math.abs(ox) < 1.5 && Math.abs(oz) < 1.3) { k.zieh = { x: ox, z: oz }; if (sp < .16 && Math.abs(ox) < .85 && Math.abs(oz) < .7) greifen(g, s.dran); } }
  k.d = d;
  // Einparkhilfe
  if (last && s.ziel && d < 3 && s.phase !== 'ende') { s.piep = (s.piep ?? 0) - dt; if (s.piep <= 0) { const f = klemm(d / 3, 0, 1); s.piep = d < .2 ? .085 : .12 + f * .45; g.sound('hk-piep', { vol: .25, rate: d < .2 ? 1.6 : 1.25 - f * .4 }); } }
  if (last) stossen(g, last, dt);
  if (last?.martin && !last.flog) { last.zorn = klemm(last.zorn + (Math.max(0, k.winkel - .13) * 2.1 - .1) * dt, 0, 1); if (last.zorn > .55 && !last.warn) { last.warn = true; g.sound('hk-fauch', { vol: .8 }); s.pult.ruf('Fauch!', '', welt(s, t.x, t.y + 2.4, t.z), '#ffffff', .9); } if (last.zorn < .3) last.warn = false; if (last.zorn >= 1) abflug(g, last, true); }
  // Freigegebene Kisten: warten, bis Ruhe ist, dann werten
  for (const p of s.raus) {
    p.t += dt; if (p.zust === 'frei') { stossen(g, p, dt); const q = p.body.translation(), v = p.body.linvel(), o = p.body.angvel(); if (q.y < s.wasser - .2) { p.zust = 'nass'; p.t = 0; platsch(g, q.x, q.z, 1.6); verloren(g, p, 'wasser'); } else { p.ruhe = Math.hypot(v.x, v.y, v.z) < .22 && Math.hypot(o.x, o.y, o.z) < .22 ? p.ruhe + dt : 0; if (p.ruhe > .22 || p.t > 5) werten(g, p); } }
    else if (p.zust === 'nass') { if (p.t > 4.6) entfernen(g, p); else if (Math.random() < dt * 8) { const q = p.body.translation(); s.teil.los({ x: q.x, y: s.wasser, z: q.z, n: 2, v: .8, auf: 1.4, s: .16, T: .8, streu: 1.6, farben: ['#e9f3f2', '#b9d2d2'] }); } }
    else if (p.zust === 'raeumen' && p.t > 1.5) { const q = p.o.position; s.teil.los({ x: q.x, y: q.y, z: q.z, n: 34, v: 3, auf: 3, s: .5, T: .9, bx: 2.6, bz: 1, by: 1.4, g: 1, d: 2, wachs: 1.2, farben: ['#cfc7b4', '#b9b09b', '#e2dbc9'] }); g.sound('whoosh', { vol: .5 }); entfernen(g, p); }
  }
  s.raus = s.raus.filter((p) => p.zust !== 'fest' && p.zust !== 'weg');
  // Verriegeln: die Kiste rutscht auf die Zapfen; danach auf Umsturz achten
  for (const p of s.teile) if (p.zust === 'fest') { if (p.ruck != null) { p.ruck = Math.min(1, p.ruck + dt * 4.5); const f = weich(p.ruck), z = p.platz; I.x = p.von.x + (z.x - p.von.x) * f; I.y = p.von.y + (z.y + p.h / 2 + .004 - p.von.y) * f + Math.sin(f * Math.PI) * .05; I.z = p.von.z + (z.z - p.von.z) * f; p.body.setTranslation(I, true); s.q.set(p.vq.x, p.vq.y, p.vq.z, p.vq.w).slerp(s.eins ??= new g.THREE.Quaternion(), f); p.body.setRotation(s.q, true); if (p.ruck >= 1) { p.ruck = null; p.body.setBodyType(s.R.RigidBodyType.Dynamic, true); I.x = I.y = I.z = 0; p.body.setLinvel(I, true); p.body.setAngvel(I, true); p.body.collider(0).setDensity(.34); g.sound('hk-klack', { vol: .5 }); } } else { const q = p.body.translation(), z = p.platz; if (Math.hypot(q.x - z.x, q.z - z.z) > 1.1 || Math.abs(q.y - z.y - p.h / 2) > .8) umgeworfen(g, p); } }
  if (s.phase === 'finale' && g.left != null) s.pult.rand.style.opacity = g.left < 10 ? .35 + .35 * Math.sin(g.time * 7) : 0;
  if (s.phase === 'finale' && g.left != null && g.left < 10 && Math.floor(g.left) !== s.sek) { s.sek = Math.floor(g.left); g.sound('count', { vol: .5, rate: 1 + (10 - g.left) * .03 }); }
  if (s.phase === 'ende') { s.endeT += dt; if (s.endeArt === 'gut' && Math.random() < dt * 60 && s.endeT < 3) s.teil.los({ x: MITTE.x, y: 11 + Math.random() * 4, z: MITTE.z, n: 3, streu: 7, v: 1.5, auf: .5, g: 2.6, d: 1.2, s: .26, T: 3.2, w: 9, boden: .02, farben: ['#e2a621', '#c2402e', '#2f7f83', '#f4efe2', '#7fb069'] }); if (s.endeT > (s.endeArt === 'zeit' ? 2.4 : 3.8)) g.points > 0 ? g.finish(g.points, { text: { de: s.schluss } }) : g.fail({ de: s.schluss }); }
  g.hud('serie', { de: 'Serie' }, '×' + String(faktor(s)).replace('.', ',')); const n = s.dran; if (!n && !last && !s.raus.length && s.phase !== 'ende') naechstes(g);
}
const faktor = (s) => 1 + Math.min(4, Math.max(0, s.serie - 1)) * .25;
function welt(s, x, y, z) { return s.L.localToWorld(s.v2.set(x, y, z)); }

function greifen(g, p) {
  const s = g.s, k = s.k, w = s.w, R = s.R; s.w.removeCollider(p.kol, true); p.kol = null; p.liege.last = null; s.schiff.g.updateMatrixWorld(true); s.L.attach(p.o); const sp = k.leer.translation(), v = k.leer.linvel(), q = p.o.quaternion;
  p.body = w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(p.o.position.x, p.o.position.y, p.o.position.z).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }).setLinvel(v.x * .3, 0, v.z * .3).setAngularDamping(1.6).setCcdEnabled(true));
  if (p.art === 'luther') { w.createCollider(R.ColliderDesc.cuboid(1.2, .42, 1.2).setTranslation(0, -LH / 2 + .42, 0).setDensity(.55).setFriction(.95), p.body); w.createCollider(R.ColliderDesc.cylinder(1.5, .62).setTranslation(0, .4, 0).setDensity(.12).setFriction(.6), p.body); } else w.createCollider(R.ColliderDesc.cuboid(p.hx, p.h / 2, p.hz).setDensity(.1).setFriction(.85), p.body);
  k.versatz.set(sp.x - p.o.position.x, 0, sp.z - p.o.position.z); k.leer.setEnabled(false); k.last = p; p.zust = 'haken'; p.t = 0; p.dv = 0; k.L = Math.max(LMIN, H - (p.o.position.y + p.h / 2 + SP)); k.hv = 0; s.dran = null; s.wahl = []; s.tGriff = s.fernT = g.time;
  g.sound('hk-klack', { vol: .9 }); g.ctx.cam.shake?.(.12); const c = p.o.position; s.teil.los({ x: c.x, y: c.y + p.h / 2, z: c.z, n: 16, v: 4, auf: 3, s: .09, T: .45, bx: p.hx, bz: p.hz, farben: ['#ffd86b', '#fff3c4', '#ff9d3c'] }); if (p.W.funk) funk(g, p.W.funk, 4300); if (p.id === 'naegel') { s.bootT = 0; g.sound('horn', { vol: .4, rate: 1.4 }); }
}

function loslassen(g) {
  const s = g.s, k = s.k, p = k.last, t = p.body.translation(), q = p.body.rotation(), v = p.body.linvel(); I.x = t.x; I.y = t.y + p.h / 2 + SP / 2 + .02; I.z = t.z; k.leer.setEnabled(true); k.leer.setTranslation(I, true); k.leer.setRotation(q, true); k.leer.setLinvel(v, true); I.x = I.y = I.z = 0; k.leer.setAngvel(I, true);
  k.last = null; k.auto = .75; k.hv = Math.min(0, k.hv); k.luft = 0; p.zust = 'frei'; p.t = 0; p.ruhe = 0; p.fall = Math.max(0, k.unten - k.grund); p.schwung = g.time - (s.fernT ?? -9) < SCHWUNG; s.raus.push(p); g.sound('clank', { vol: .7 }); if (p.fall > 2.2) funk(g, 'Das nennt man bei uns werfen.', 2200); s.fall = p; naechstes(g);
}

/** Stoß an einer Fracht: Ton, Staub, Schaden */
function stossen(g, p, dt) {
  p.pause = Math.max(0, (p.pause ?? 0) - dt); const v = p.dv ?? 0; if (v < .55 || p.pause > 0 || p.t < .3 && p.zust === 'haken') return; const s = g.s, q = p.body.translation(), a = klemm(v / 6, .08, 1); p.pause = .22;
  g.sound(p.art === 'luther' ? 'stone' : 'metal', { vol: .25 + a * .75, rate: .8 + Math.random() * .2, pos: welt(s, q.x, q.y, q.z).clone() }); if (v > 1.2) { g.sound('thud', { vol: a }); s.teil.los({ x: q.x, y: q.y - p.h / 2 + .1, z: q.z, n: 8 + a * 26 | 0, v: 2 + a * 3, auf: 1 + a, s: .3, T: .7, bx: p.hx, bz: p.hz, g: 1, d: 2.4, wachs: 1.4, farben: ['#c9c1ae', '#b1a894', '#ddd6c5'] }); g.ctx.cam.shake?.(a * .4); s.wackel = Math.min(1, (s.wackel ?? 0) + a); }
  if (p.martin && !p.flog) p.zorn = Math.min(1, p.zorn + v * .06); if (v > 1.75) schaden(g, p, v);
}
function schaden(g, p, v) {
  const s = g.s, q = p.body.translation(), wo = welt(s, q.x, q.y + p.h * .3, q.z).clone(); if (s.phase === 'ende') return;
  if (p.art === 'fluegel') { p.heil = Math.max(0, p.heil - (v > 4.5 ? .7 : .34)); p.stoesse++; g.sound('hk-klavier', { vol: klemm(v / 5, .4, 1), rate: 1 - p.stoesse * .06 }); s.pult.ruf(['Plong!', 'Das war ein Fis.', 'Jetzt ist es Jazz.', 'Free Jazz!'][Math.min(3, p.stoesse - 1)], '', wo, '#ffb27a', .85); if (v > 4.5) s.teil.los({ x: q.x, y: q.y, z: q.z, n: 26, v: 4, auf: 6, s: .16, T: 1.4, g: 12, boden: .03, farben: ['#f3efe4', '#111', '#f3efe4', '#b98a35'] }); }
  if (p.art === 'luther' && p.heil === 1) { p.heil = .5; p.nase.visible = false; const n = welt(s, 0, 0, 0) && p.nase.getWorldPosition(s.v); s.L.worldToLocal(n); s.teil.los({ x: n.x, y: n.y, z: n.z, n: 9, v: 1.6, auf: 3, s: .13, T: 1.6, g: 12, boden: .04, farben: ['#f3eee3'] }); g.sound('stone', { vol: .8, rate: 1.7 }); s.pult.ruf('Knack!', 'Die Nase war vorher dran.', wo, '#ffb27a'); }
}
function abflug(g, p, wuetend) { const s = g.s; p.flog = true; const m = p.martin; p.o.updateMatrixWorld(true); s.L.attach(m.g); s.vogel = { m, t: 0, wuetend }; g.sound(wuetend ? 'hk-fauch' : 'quack', { vol: 1 }); if (wuetend) { p.heil = 0; s.pult.ruf('Martin ist weg', 'Er hat sich dein Gesicht gemerkt.', welt(s, m.g.position.x, m.g.position.y + 1, m.g.position.z), '#ffb27a'); } }

function werten(g, p) {
  const s = g.s, q = p.body.translation(), r = p.body.rotation(), auf = 1 - 2 * (r.x * r.x + r.z * r.z); let z = null, d = 1e9; for (const o of s.plaetze) if (erlaubt(s, o, p)) { const e = Math.hypot(q.x - o.x, q.z - o.z); if (e < d && Math.abs(q.y - p.h / 2 - o.y) < .5) { d = e; z = o; } }
  if (!z && auf > .97 && Math.abs(q.z - LEICHTER.z) < 3.3 && Math.abs(q.x - LEICHTER.x + 2.6) < 13 && q.y - p.h / 2 < s.schiff.g.position.y + DECK + .6) return zurueck(g, p);
  if (!z || d > TOL || auf < .97) { if (p.art === 'luther') return finaleDaneben(g, p, auf > .9); p.zust = 'raeumen'; p.t = 0; return verloren(g, p, 'daneben'); }
  p.zust = 'fest'; p.platz = z; z.last = p; p.von = { x: q.x, y: q.y, z: q.z }; p.vq = { x: r.x, y: r.y, z: r.z, w: r.w }; p.ruck = 0; p.body.setBodyType(s.R.RigidBodyType.KinematicPositionBased, true); s.fertig++; s.verluste ??= 0;
  const stufe = d < .22 ? 0 : d < .48 ? 1 : d < .75 ? 2 : 3; s.serie = stufe < 2 ? s.serie + 1 : 0; const f = faktor(s), hk = p.W.heikel ? HEIKEL : 1, schw = p.schwung && d < .5 ? 75 : 0, roh = 50 + 150 * (1 - Math.max(0, d - .06) / (TOL - .06)) ** 1.3 + z.l * 25, kunst = p.art === 'fluegel' ? Math.round(p.heil * 100) : p.art === 'schwan' ? p.flog ? 0 : 100 : p.art === 'luther' ? p.heil === 1 ? 250 : 80 : 0, pkt = Math.round((roh * (p.art === 'luther' ? 2 : 1) * f * hk + kunst) / 5) * 5 + schw;
  g.score(pkt); s.stats.push({ id: p.id, d: +d.toFixed(2), pkt, t: +g.time.toFixed(1), heil: p.heil }); s.sTot += Math.max(0, 1 - Math.max(0, d - .1) / 1.4); g.hud('ladung', { de: 'Ladung' }, `${s.plaetze.filter((o) => o.last).length}/6`);
  const wo = welt(s, z.x, z.y + p.h + .6, z.z).clone(), name = ['Perfekt!', 'Sauber!', 'Passt', 'Passt schon'][stufe], zusatz = kunst && p.art === 'fluegel' ? p.heil === 1 ? 'Flügel heil +100' : `leicht verstimmt +${kunst}` : p.art === 'schwan' && kunst ? 'Martin sitzt noch +100' : hk > 1 ? `heikel ×1,5${f > 1 ? ` · Serie ×${String(f).replace('.', ',')}` : ''}` : f > 1 ? `Serie ×${String(f).replace('.', ',')}` : `${Math.round(d * 100)} cm daneben`; s.pult.ruf(`${name} +${pkt}`, zusatz, wo, ['#ffe27a', '#b9f2a1', '#fff4d2', '#e7dcc4'][stufe], stufe ? 1 : 1.3); if (schw) { s.schwuenge = (s.schwuenge ?? 0) + 1; s.pult.ruf('Aus dem Schwung!', '+75', welt(s, z.x, z.y + p.h + 3.4, z.z), '#9fe0ff', 1.05); g.sound('whoosh', { vol: .6, rate: 1.3 }); }
  if (stufe < 2) { ring(s, z.x, z.y + .1, z.z, stufe ? '#b9f2a1' : '#ffe27a'); s.teil.los({ x: z.x, y: z.y + .2, z: z.z, n: stufe ? 14 : 34, v: 5, auf: 5, s: .13, T: .9, bx: p.hx, bz: p.hz, g: 11, farben: stufe ? ['#d9f7c8', '#fff'] : ['#ffd86b', '#fff3c4', '#ff9d3c'] }); } if (!stufe) { zeitlupe(g, .35, .28); g.sound('chime', { vol: .8, rate: 1 + s.serie * .08 }); } else g.sound(stufe < 3 ? 'success' : 'pop', { vol: .5 });
  if (p.art === 'fluegel' && p.heil === 1) g.sound('hk-akkord', { vol: .8 }); if (p.martin && !p.flog) setTimeout(() => g.running && p.zust === 'fest' && abflug(g, p, false), 900); const jubel = stufe < 2 ? 'cheer' : 'clap'; for (const l of [s.horst, s.gast, s.kaethe]) einmal(l, jubel);
  if (p.art === 'luther') { const r = Math.floor(g.left ?? 0); if (r > 0) { g.score(r * 10); s.restL = r; s.pult.ruf(`Vor dem Umzug +${r * 10}`, `${r} Sekunden übrig`, welt(s, z.x, z.y + p.h + 2.6, z.z), '#9fe0ff', .9); g.sound('coin', { vol: .8 }); } s.schluss = p.heil === 1 ? 'Hier steht er. Er kann nicht anders. Die Nase auch nicht.' : 'Hier steht er. Die Nase liegt in Kiste drei.'; return ende(g, 'gut'); }
  if (g.time - s.funkT > 3) funk(g, wahl(SPRUCH[['perfekt', 'sauber', 'passt', 'schief'][stufe]]), 2600); if (s.phase === 'schicht' && !s.dran && !s.k.last) naechstes(g);
}
/** auf dem Leichter abgesetzt: gilt als nicht abgeholt */
function zurueck(g, p) {
  const s = g.s; s.w.removeRigidBody(p.body); p.body = null; p.zust = 'schiff'; s.schiff.g.updateMatrixWorld(true); s.schiff.g.attach(p.o); const w = p.o.position, l = s.liege.filter((o) => !o.last).sort((a, b) => Math.hypot(a.x - w.x, a.z - w.z) - Math.hypot(b.x - w.x, b.z - w.z))[0] ?? { x: w.x, z: w.z }; p.rel = { x: l.x, y: DECK + .1 + p.h / 2, z: l.z }; w.set(p.rel.x, p.rel.y, p.rel.z); s.teil.los({ x: LEICHTER.x + l.x, y: s.wasser + w.y, z: LEICHTER.z + l.z, n: 20, v: 3, auf: 2, s: .4, T: .7, bx: 2.6, bz: 1, g: 1, d: 2, farben: ['#cfc7b4', '#e2dbc9'] }); p.o.rotation.set(0, 0, 0); p.kol = s.w.createCollider(s.R.ColliderDesc.cuboid(p.hx, p.h / 2, p.hz).setTranslation(p.rel.x, p.rel.y, p.rel.z).setFriction(.6), s.leib); p.liege = l; l.last = p; s.raus = s.raus.filter((o) => o !== p);
  g.toast({ de: 'Zurück auf dem Schiff. Die Kapitänin ist verwirrt.' }); if (p.art === 'luther') { s.dran = p; s.wahl = [p]; } else { s.reihe.unshift(p); if (!s.k.last && s.phase === 'schicht') { s.dran = null; naechstes(g); } }
}
function einmal(p, a) { p.play(a, { once: true }); p.zurueck = 1.8; }
function verloren(g, p, art) {
  const s = g.s; s.serie = 0; s.verluste = (s.verluste ?? 0) + 1; const q = p.body.translation(); if (p.martin && !p.flog) abflug(g, p, true); if (p.art === 'luther') return finaleDaneben(g, p, false); s.pult.ruf(art === 'wasser' ? 'Platsch!' : 'Daneben!', wahl(SPRUCH[art]), welt(s, q.x, Math.max(1, q.y + 2), q.z), '#ffb27a'); g.sound('fail', { vol: .4 }); einmal(s.horst, 'wave');
  if (s.phase === 'schicht') { const l = s.liege.filter((o) => !o.last); if (l.length) { const n = ladung(g, 'ersatz', wahl(l), 60 + s.ersatz); s.reihe.push(n); const c = n.o.position; s.teil.los({ x: LEICHTER.x + c.x, y: s.wasser + c.y, z: LEICHTER.z + c.z, n: 24, v: 3, auf: 3, s: .5, T: .8, bx: 2.6, bz: 1, by: 1.4, g: 1, d: 2, farben: ['#cfc7b4', '#e2dbc9'] }); } if (!s.dran && !s.k.last) naechstes(g); }
}
function umgeworfen(g, p) { const s = g.s; p.platz.last = null; p.platz = null; s.fertig = Math.max(0, s.fertig - 1); if (p.body.translation().y < s.wasser) { p.zust = 'nass'; } else p.zust = 'raeumen'; p.t = 0; s.raus.push(p); g.hud('ladung', { de: 'Ladung' }, `${s.plaetze.filter((o) => o.last).length}/6`); if (s.phase === 'ende') return; verloren(g, p, 'umgeworfen'); }
function entfernen(g, p) { const s = g.s; if (p.body) s.w.removeRigidBody(p.body); p.body = null; p.o.removeFromParent(); p.o.traverse((o) => o.geometry?.dispose()); p.zust = 'weg'; s.teile = s.teile.filter((o) => o !== p); }

/** Was kommt als Nächstes an den Haken? */
function naechstes(g) {
  const s = g.s; if (s.phase !== 'schicht' || s.k.last || s.dran && !s.zeitum) return; const wartet = s.raus.some((p) => p.zust === 'frei'), luecken = s.plaetze.filter((p) => !p.last && !p.spitze).length;
  if (s.zeitum || !luecken) { if (wartet) { s.dran = null; return; } return finale(g); } if (wartet && luecken <= 1) return; s.reihe = s.reihe.filter((p) => p.zust === 'schiff'); s.dran = null; const a = s.reihe.find((p) => !p.W.heikel), b = s.reihe.find((p) => p.W.heikel); s.wahl = !s.tGriff ? s.reihe.slice(0, 1) : a && b ? [a, b] : s.reihe.slice(0, 1); s.dran = s.wahl[0] ?? null; if (s.wahl.length > 1 && !s.erklaert) { s.erklaert = true; setTimeout(() => g.running && s.phase === 'schicht' && funk(g, 'Du hast die Wahl: sicher und einfach, oder heikel und anderthalbfach.', 4200), 1600); }
  if (!s.dran && !wartet) { const l = s.liege.filter((o) => !o.last); if (l.length) { s.reihe.push(s.dran = ladung(g, 'ersatz', wahl(l), 60 + s.ersatz)); s.wahl = [s.dran]; } }
}
function finale(g) {
  const s = g.s, rest = Math.max(0, g.left ?? 0), extra = Math.round(rest * 5); s.phase = 'finale'; s.dran = s.luther; s.wahl = [s.luther]; g.left = null; s.vorlauf = 1.6; g.hud('time', { de: 'Zeit' }, FINALE); s.zug.g.visible = true; s.laerm = g.loop('crowd', { vol: 0 }); s.laerm?.setVolume?.(0); if (extra > 0) { g.score(extra); s.stats.push({ rest: +rest.toFixed(1), extra }); s.pult.ruf(`Vor Feierabend +${extra}`, `${Math.round(rest)} Sekunden übrig`, welt(s, MITTE.x, 9, MITTE.z), '#9fe0ff'); g.sound('coin', { vol: .8 }); }
  s.pult.titel('Letzte Ladung: Luther', 'Ganz oben drauf. Hinten kommt schon der Festumzug!'); g.ctx.audio.music?.('tense'); funk(g, 'Luther, Gips, ein Stück. Jede Sekunde vor dem Umzug zählt!', 3600); if (!g.ctx.touch?.on) g.ctx.ui.objective?.({ de: 'Gips-Luther ganz oben auf den Stapel. Sanft, die Nase ist nur geklebt.' }); s.wind.naechste = klemm(s.wind.naechste, 3.5, 6);
}
/** erst wenn die Ansage gelesen ist, läuft die Uhr */
function uhrAn(g) {
  const s = g.s; if (s.phase !== 'finale') return; g.timer(FINALE, () => { if (s.phase !== 'finale') return; if (s.raus.length || s.k.last && s.k.luft < 1.2 && s.k.d < 1.5) { s.nachspiel = true; s.gnade = 4; return; } vorbei(g); }); g.tick((dt) => { if (s.nachspiel && s.phase === 'finale' && (s.gnade -= dt) < 0 && !s.raus.length) vorbei(g); });
}
function vorbei(g) { const s = g.s; s.schluss = s.k.last ? 'Der Festumzug ist weg. Luther hängt noch, aber die Aussicht ist gut.' : 'Der Festumzug ist ohne Luther los. Er bleibt noch eine Woche auf dem Schiff.'; s.pult.ruf('Zu spät!', 'Der Umzug ist los.', welt(s, MITTE.x, 8, MITTE.z), '#ffb27a'); ende(g, 'zeit'); }
function finaleDaneben(g, p, steht) {
  const s = g.s; if (s.phase === 'ende') return; const q = p.body.translation(), nass = p.zust === 'nass'; s.luthP = q; let e = 0; if (steht) { e = 100; g.score(e); s.schluss = 'Er steht. Nur eben woanders. Passt ja irgendwie zu ihm.'; } else s.schluss = nass ? 'Luther treibt Richtung Hamburg. Hier schwamm er.' : 'Hier stand er. Kurz.'; s.pult.ruf(steht ? `Steht! +${e}` : nass ? 'Platsch!' : '„Hier stand ich.“', steht ? 'Nur nicht auf dem Plan.' : '', welt(s, q.x, Math.max(2, q.y + 3), q.z), '#ffb27a', 1.1); if (p.zust === 'frei') p.zust = 'liegt'; ende(g, 'daneben');
}
function ende(g, art) {
  const s = g.s; if (s.phase === 'ende') return; s.phase = 'ende'; s.endeArt = art; s.endeT = 0; s.dran = null; s.wahl = []; s.laerm?.setVolume?.(art === 'gut' ? .8 : .3); g.left = null; s.pult.zeigen(true); s.pult.wind(null); s.pult.zustand(null); s.pult.rand.style.opacity = 0; const fertig = s.plaetze.filter((p) => p.last).length, soll = Math.round(s.sTot / 6 * 100 + (fertig === 6 ? 4 : 0)); s.schluss += ` Planerfüllung: ${soll} %.`; g.ctx.ui.objective?.(null);
  if (art === 'gut') { zeitlupe(g, .3, .7); g.sound('cheer'); g.sound('horn', { vol: .7 }); g.sound('applause', { vol: .7 }); for (const l of [s.horst, s.gast, s.kaethe, s.kapitaen]) l.play('cheer'); g.ctx.audio.music?.('festival'); } else { g.ctx.audio.music?.(null); g.sound('laugh', { vol: .5 }); } if (s.k.last && art === 'zeit') s.k.ein.hub = 0;
}
function zeitlupe(g, tempo, sek) { const s = g.s; s.lupe = performance.now() + sek * 1000; g.ctx.time.scale = tempo; }
function ring(s, x, y, z, f) { const m = s.hu.wellen.find((o) => o.userData.t > 1) ?? s.hu.wellen[0]; m.userData.t = 0; m.visible = true; m.material.color.set(f); m.position.set(x, y, z); }
function platsch(g, x, z, a) { const s = g.s; g.sound('splash', { vol: Math.min(1, .6 * a) }); s.teil.los({ x, y: s.wasser, z, n: 46 * a | 0, v: 4.5 * a, auf: 8 * a, s: .3, T: 1.3, streu: 2.4, g: 13, farben: ['#e9f4f3', '#bcd6d6', '#8fb3b4', '#fff'] }); ring(s, x, s.wasser + .05, z, '#e9f4f3'); g.ctx.cam.shake?.(.25 * a); }

// ================================================================ Bild
/** alles, was auch vor dem Start läuft: Leichter, Leute, Schwan, Fahne */
function stellen(g, dt) {
  const s = g.s, b = s.schiff.g, t = s.phase === 'vor' ? s.T : s.tP ?? s.T; seegang(s, t, lage); b.position.set(lage.x, lage.y, lage.z); b.rotation.set(lage.rx, 0, lage.rz); b.updateMatrix();
  const p = s.schiff.fahne.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 3.4 - s.T * 7) * .13 * p.getX(i)); p.needsUpdate = true; s.schiff.fahne.rotation.y = -.25 + Math.sin(s.T * .6) * .3;
  for (const l of s.leute) { if (l.zurueck > 0 && (l.zurueck -= dt) <= 0) l.play(s.phase === 'ende' && s.endeArt === 'gut' ? 'cheer' : l.grund); l.update(dt); }
  for (const l of s.teile) if (l.martin && !l.flog) l.martin.regt(dt, l.zorn, false);
  if (s.vogel) { const v = s.vogel, m = v.m.g; v.t += dt; v.m.regt(dt, 0, true); const f = v.wuetend ? 1 : .8; m.position.x += (3 + v.t * 3) * dt * f; m.position.y += (2.2 + Math.sin(v.t * 13) * 1.4 + v.t * .6) * dt; m.position.z += (2.5 + v.t * 2) * dt; m.rotation.set(.12, zu(m.rotation.y, -2.2, dt * 4), Math.sin(v.t * 3) * .12); if (v.t > 7) { m.removeFromParent(); m.traverse((o) => o.geometry?.dispose()); s.vogel = null; } }
}

const ACHSE = { x: 0, y: 1, z: 0 };
function bild(g, dt) {
  const s = g.s, k = s.k, kr = s.kr, last = k.last, o = s.o; kr.dreh.rotation.y = k.phi; kr.katze.position.z = k.r;
  for (const p of s.teile) if (p.body) { p.o.position.copy(p.body.translation()); p.o.quaternion.copy(p.body.rotation()); }
  // Greifrahmen und Seile
  k.versatz.multiplyScalar(Math.exp(-dt * 16)); if (last) { s.sp.quaternion.copy(last.o.quaternion); s.sp.position.set(0, last.h / 2 + SP / 2, 0).applyQuaternion(s.sp.quaternion).add(last.o.position).add(k.versatz); } else { s.sp.position.copy(k.leer.translation()); s.sp.quaternion.copy(k.leer.rotation()); }
  for (let i = 0; i < 4; i++) { const a = s.v.set(k.ax + (i & 1 ? .75 : -.75), H, k.az + (i & 2 ? .5 : -.5)), b = s.v2.set(i & 1 ? 1.25 : -1.25, .22, i & 2 ? .5 : -.5).applyQuaternion(s.sp.quaternion).add(s.sp.position); o.position.addVectors(a, b).multiplyScalar(.5); b.sub(a); const l = b.length(); o.quaternion.setFromUnitVectors(ACHSE_V(g), b.divideScalar(l)); o.scale.set(1, l, 1); o.updateMatrix(); s.seile.setMatrixAt(i, o.matrix); } s.seile.instanceMatrix.needsUpdate = true;
  // Hebel, Wackel-Luther, Windsack
  const e = k.ein; kr.hebel[1].rotation.z = zu(kr.hebel[1].rotation.z, -e.dreh * .38, dt * 5); kr.hebel[1].rotation.x = zu(kr.hebel[1].rotation.x, e.katze * .38, dt * 5); kr.hebel[0].rotation.x = zu(kr.hebel[0].rotation.x, -e.hub * .42, dt * 6);
  { const n = 3, h = dt / n, ax = -(k.vaz * Math.cos(k.phi) - k.vax * Math.sin(k.phi)) * 0, a1 = k.sv * 9, a2 = k.hv * .9 + (s.wackel ?? 0) * 30; for (let i = 0; i < n; i++) { k.wvx += (-150 * k.wx - 3.2 * k.wvx + (a2 - (k.pa2 ?? 0)) * 6 + ax) * h; k.wvz += (-150 * k.wz - 3.2 * k.wvz + (a1 - (k.pa1 ?? 0)) * 22) * h; k.wx += k.wvx * h; k.wz += k.wvz * h; } k.pa1 = (k.pa1 ?? 0) + (a1 - (k.pa1 ?? 0)) * Math.min(1, dt * 8); k.pa2 = (k.pa2 ?? 0) + (a2 - (k.pa2 ?? 0)) * Math.min(1, dt * 8); s.wackel = Math.max(0, (s.wackel ?? 0) - dt * 3); kr.wackel.kopf.rotation.set(klemm(k.wx, -.5, .5), 0, klemm(k.wz, -.5, .5)); }
  { const w = s.wind, a = Math.hypot(w.x, w.z), f = klemm(a / 1.4, 0, 1); kr.windsack.rotation.y = Math.atan2(-w.z, w.x) - k.phi; for (const [i, q] of kr.glieder.entries()) q.rotation.z = (i ? -.12 : -.9) * (1 - f) + Math.sin(s.T * 9 - i) * .05 * f; }
  s.teil.update(dt); for (const m of s.hu.wellen) if (m.visible) { const t = m.userData.t += dt * 1.5; m.scale.setScalar(1 + weich(Math.min(1, t)) * 7); m.material.opacity = Math.max(0, .8 * (1 - t)); if (t >= 1) m.visible = false; }
  if (s.zug.g.visible) { const f = g.left != null ? 1 - g.left / FINALE : s.phase === 'finale' && s.vorlauf > 0 ? 0 : s.zugF ?? 1; s.zugF = s.phase === 'ende' && s.endeArt !== 'gut' ? f + dt * .035 : f; s.zug.setz(ZUG_VON + (ZUG_BIS - ZUG_VON) * s.zugF, bahn, s.zugH, s.T, s.phase === 'ende' && s.endeArt === 'gut'); if (s.phase === 'finale') s.laerm?.setVolume?.(.08 + .5 * f * f); }
  if (s.phase === 'vor') return; if (s.lupe && performance.now() > s.lupe) { s.lupe = 0; g.ctx.time.scale = 1; }
  hilfen(g); anzeigen(g);
  const lauf = Math.min(1, Math.abs(k.sv) * 1.4 + Math.abs(k.tv) * .12 + Math.abs(k.hv) * .17); s.winde?.setVolume?.(lauf * .32); s.winde?.setRate?.(.7 + Math.abs(k.hv) * .1 + Math.abs(k.tv) * .06 + Math.abs(k.sv) * .5);
  // Horst weist ein, aber nicht unter der Last
  const h = s.horst; if (!(h.zurueck > 0)) { const nah = Math.hypot(k.ux - 9.4, k.uz + 4.6) < 4.4; const a = nah ? 'wave' : last && s.ziel && k.d < .5 ? 'clap' : last ? 'point' : 'idle'; if (h.grund !== a) h.play(h.grund = a); } h.lookAt?.(welt(s, k.ux, k.unten + 1, k.uz)); s.gast.lookAt?.(welt(s, k.ux, k.unten + 1, k.uz)); s.kaethe.lookAt?.(welt(s, k.ux, k.unten + 1, k.uz));
}
let achse; const ACHSE_V = (g) => achse ??= new g.THREE.Vector3(ACHSE.x, ACHSE.y, ACHSE.z);

function hilfenAus(s) { const h = s.hu; h.landung.visible = h.strahl.visible = h.lot.visible = h.pfeil.visible = h.dranR.visible = h.dranL.visible = false; for (const w of h.wahl) w.m.visible = w.r.visible = false; for (const q of h.geister) q.visible = false; }
const FARBE = (d) => d < .22 ? '#6dff9a' : d < .48 ? '#c9f58a' : d < 1 ? '#ffd86b' : '#ffffff';
function hilfen(g) {
  const s = g.s, h = s.hu, k = s.k, last = k.last; if (s.phase === 'ende') return hilfenAus(s); const f = s.farbe = FARBE(k.d), puls = .5 + .5 * Math.sin(g.time * 5), luther = last?.art === 'luther', hx = last ? last.hx : CL / 2, hz = last ? last.hz : CD / 2, y = k.grund + .05;
  h.landung.visible = k.luft > .12; h.landung.position.set(k.ux, y, k.uz); h.kiste.visible = !luther; h.pal.visible = luther; h.schatten.scale.set(hx * 2, 1, hz * 2); h.fl.scale.set(hx * 2, 1, hz * 2); h.lm.color.set(f); h.lf.color.set(f); h.lm.opacity = last ? .95 : .7; h.lf.opacity = last ? .16 + (k.d < .48 ? .16 : 0) : .08; h.schatten.material.opacity = .2 + .3 * klemm(1 - k.luft / 14, 0, 1);
  h.strahl.visible = k.luft > .3; h.strahl.position.set(k.ux, (k.unten + y) / 2, k.uz); h.strahl.scale.y = Math.max(.01, k.unten - y); h.lot.visible = true; h.lot.position.set(k.ax, flaeche(s, k.ax, k.az, .3, .3, last) + .08, k.az); h.lotm.color.set(f); h.lotm.opacity = .85;
  let i = 0; if (last) for (const p of s.plaetze) { if (i > 2 || !erlaubt(s, p, last)) continue; const q = h.geister[i++], hell = p === s.ziel; q.visible = true; q.position.set(p.x, p.y + last.h / 2 + .02, p.z); q.children[0].visible = q.children[1].visible = !luther; q.children[2].visible = q.children[3].visible = luther; q.userData.m.color.set(hell ? f === '#ffffff' ? '#ffd86b' : f : '#ffd86b'); q.userData.m.opacity = hell ? .7 + puls * .3 : .3; q.userData.f.color.copy(q.userData.m.color); q.userData.f.opacity = hell ? .1 + puls * .08 : .03; } for (; i < 3; i++) h.geister[i].visible = false;
  const n = !last && s.dran?.zust === 'schiff' ? s.dran : null; h.pfeil.visible = !!n; h.dranR.visible = !!n && n.art !== 'luther'; h.dranL.visible = !!n && n.art === 'luther'; if (n) { h.dranR.position.copy(n.o.position); h.dranL.position.copy(n.o.position); h.dranR.material.opacity = .65 + puls * .35; h.dranR.material.color.set(k.d < .75 ? '#6dff9a' : '#ffd86b'); const c = s.v.copy(n.o.position).applyMatrix4(s.schiff.g.matrix), nah = Math.hypot(k.ux - c.x, k.uz - c.z) < 2; h.pfeil.visible = !nah && s.wahl.length < 2; h.pfeil.position.set(c.x, c.y + n.h / 2 + 2.3 + puls * .7, c.z); h.pfeil.rotation.y = g.time * 2; }
  // zwei zur Wahl: Schild und Rahmen je Kiste
  const zwei = !!n && s.wahl.length > 1; h.wahl.forEach((w, i) => { const p = zwei && s.wahl.find((q) => q.zust === 'schiff' && !!q.W.heikel === !!i) || null; w.m.visible = !!p && !(p === n && k.d < 1.6); w.r.visible = !!p && p !== n; if (p) { w.m.position.set(p.o.position.x, p.o.position.y + p.h / 2 + 1.25 + puls * .18, p.o.position.z); w.r.position.copy(p.o.position); w.m.material.opacity = p === n ? 1 : .8; if (p === n && k.d >= .75) h.dranR.material.color.set(w.f); } });
}

function anzeigen(g) {
  const s = g.s, k = s.k, last = k.last, P = s.pult, seite = s.sicht === 'seite', c = Math.cos(k.phi), n = Math.sin(k.phi), ende = s.phase === 'ende'; P.takt++; P.mon.style.display = ende ? 'none' : ''; if (ende) { if (s.tipp) { s.tipp = null; g.ctx.ui.prompt?.('hafenkran', null); } return; }
  const vor = (x, z) => { const f = x * n + z * c - k.r, r = -x * c + z * n; return seite ? [f, -r] : [r, f]; };
  const ziele = last ? s.plaetze.filter((p) => erlaubt(s, p, last)).map((p) => ({ x: p.x, z: p.z, w: last.hx * 2, d: last.hz * 2, hell: p === s.ziel })) : s.dran?.zust === 'schiff' && s.dranP ? s.wahl.filter((p) => p.zust === 'schiff').map((p) => { const c = s.v.copy(p.o.position).applyMatrix4(s.schiff.g.matrix), z = s.wahl.length > 1; return { x: c.x, z: c.z, w: p.hx * 2, d: p.hz * 2, hell: p === s.dran, farbe: z ? p.W.heikel ? '#ff9a4c' : '#ffd86b' : undefined, text: z ? p.W.heikel ? '×1,5' : '×1' : '' }; }) : [];
  if (P.takt % 2 === 0) P.monitor({ name: s.plan.name, plan: s.plaetze.map((p) => ({ z: p.k * .98, l: p.l, voll: !!p.last, frei: last ? erlaubt(s, p, last) : false, luther: p.spitze, farbe: p.last?.W.farbe })), vor, last: last ? { x: k.ux, z: k.uz, w: last.hx * 2, d: last.hz * 2 } : null, haken: { x: k.ux, z: k.uz }, lot: { x: k.ax, z: k.az }, ziele, hoehe: k.unten, grund: k.grund, hmin: s.wasser, hmax: 12, zielH: last ? s.ziel?.y : s.dranP && s.dran ? s.dranP.y : null, farbe: s.farbe ?? '#fff', wind: s.wind });
  const an = last && k.d < 1 && (k.luft < .35 || k.schlaff), tipp = an ? ['Loslassen', 'use'] : !last && s.fertig < 1 && g.time < 14 && k.d > 1.2 ? [`Kran über die gelbe Kiste: ${achsen(g)[seite ? 1 : 0]} drehen, ${achsen(g)[seite ? 0 : 1]} vor und zurück (die Katze)`] : !last && s.fertig < 1 && g.time < 40 && k.d <= 1.2 ? ['Haken runter, er greift von selbst', 'downw'] : last && s.fertig < 1 && k.luft < 2.4 && k.d > 4 ? ['Anheben', 'up'] : last && s.fertig < 1 && k.d < .5 ? ['Absetzen', 'downw'] : null, tn = tipp?.[0] ?? null;
  if (tn !== s.tipp) { s.tipp = tn; g.ctx.ui.prompt?.('hafenkran', tn && { de: tn }, tipp?.[1] ? { key: tipp[1] } : {}); } P.fuss(`${g.input.label('camera')}  ${seite ? 'Kabine' : 'Seitenblick'}`);
  if (last?.art === 'fluegel') P.zustand(last.heil === 1 ? 'Konzertflügel: gestimmt' : last.heil > .5 ? 'Konzertflügel: verstimmt' : last.heil > 0 ? 'Konzertflügel: Jazz' : 'Konzertflügel: Brennholz', last.heil, last.heil > .6 ? '#8fd18a' : '#ff9a5c'); else if (last?.martin && !last.flog) P.zustand(last.zorn < .3 ? 'Martin: gnädig' : last.zorn < .6 ? 'Martin: verstimmt' : 'Martin: gleich weg!', 1 - last.zorn, last.zorn < .5 ? '#8fd18a' : '#ff7a4c'); else if (last?.art === 'luther') P.zustand(last.heil === 1 ? 'Gips-Luther: Nase dran' : 'Gips-Luther: ohne Nase', last.heil, last.heil === 1 ? '#8fd18a' : '#ff9a5c'); else P.zustand(null);
}

/** Kabine, Seitenblick, Vorspann, Schluss */
function kamera(g, c, dt) {
  const s = g.s, k = s.k, kr = s.kr; if (!g.running && s.phase === 'vor') { s.T += dt; stellen(g, dt); bild(g, dt); }
  const p = s.v, l = s.v2, co = Math.cos(k.phi), si = Math.sin(k.phi), dreh = (v) => v.set(v.x * co + v.z * si, v.y, -v.x * si + v.z * co); let fov = 58, drin = false;
  if (s.phase === 'vor') { const a = s.T * .06 - .5; p.set(6 + Math.sin(a) * 40, 13 + Math.sin(s.T * .2) * 1.5, 12 + Math.cos(a) * 36); l.set(4, 6, 6); fov = 46; }
  else if (s.phase === 'ende') { const f = weich(klemm(s.endeT / 1.2, 0, 1)), a = 3.9 + s.endeT * .16, z = s.plaetze[5], q = s.endeArt === 'zeit' ? { x: k.ux, y: k.unten + 1, z: k.uz } : s.luther.body ? s.luther.o.position : { x: MITTE.x, y: z.y, z: MITTE.z }, r = 15 - f * 4; p.set(q.x + Math.sin(a) * r, Math.max(2, q.y + 2.6), q.z + Math.cos(a) * r); l.set(q.x, q.y + .3, q.z); fov = 50; }
  else if (s.sicht === 'seite') { p.set(-21, Math.max(5.5, k.unten * .45 + 6), k.r - 2); dreh(p); l.set(0, Math.max(3.2, k.unten * .55 + 2), k.r); dreh(l); fov = 50; }
  else { p.copy(kr.auge); dreh(p); l.set(-.5, klemm(k.unten * .5 + k.grund * .3 + 1.4, -1, 9), k.r); dreh(l); fov = 60; drin = true; }
  s.fahrer.object3d.visible = !drin || s.kamOP.lengthSq() > 9; s.L.localToWorld(p); s.L.localToWorld(l);
  // Schnitt zwischen Blicken: der Versatz zum neuen Standpunkt klingt ab
  const blick = s.phase === 'vor' || s.phase === 'ende' ? s.phase : s.sicht; if (blick !== s.blick) { if (s.blick) { s.kamOP.copy(s.kamP).sub(p); s.kamOL.copy(s.kamL).sub(l); } else s.kamF = fov; s.blick = blick; }
  const f = Math.exp(-dt * (blick === 'ende' ? 2.6 : 6.5)); s.kamOP.multiplyScalar(f); s.kamOL.multiplyScalar(f); s.kamP.copy(p).add(s.kamOP); s.kamL.copy(l).add(s.kamOL); s.kamF += (fov - s.kamF) * Math.min(1, dt * 6);
  if (s.phase !== 'vor' && !drin) s.kamP.y = Math.max(s.kamP.y, s.L.position.y + s.wasser + 1.2);
  c.position.copy(s.kamP); const w = s.wackel ?? 0; if (w > .02) { c.position.x += (Math.random() - .5) * w * .16; c.position.y += (Math.random() - .5) * w * .16; } c.up.set(0, 1, 0); c.lookAt(s.kamL); if (Math.abs(c.fov - s.kamF) > .05) { c.fov = s.kamF; c.updateProjectionMatrix(); }
}
