// Turmsprung: mit dem Flügelanzug aus Käthes Tischtüchern vom Turm der Schlosskirche durch die Schlossstraße auf den Markt. Drei Sprünge, der letzte zählt doppelt.
// Idee: je Sekunde eine Wahl: tief durch die Wäsche (Punkte, Gefahr) oder hoch über den Bratwurst-Aufwind zu den Goldkränzen. Spannung: Kette, engere Leinen, Schirm so spät wie möglich.
// Fehler: Hauswand, Bettlaken, zu später Schirm. Witz: Kochwäsche, Bratwurst-Thermik, Jury. Gold: Kette halten, tief ziehen, Mitte treffen.
import { Teilchen, Streifen, Anzeige, anzug, schirm, bild, karo, stoff } from '../lib/turmsprung-teile.js';
import { anzugSchritt, schirmSchritt, gasse, cl, zu, mix } from '../lib/turmsprung-physik.js';
import { baue, TURM } from '../lib/turmsprung-kulisse.js';
const TAU = Math.PI * 2, wrap = (a) => a - TAU * Math.round(a / TAU), wahl = (l) => l[Math.random() * l.length | 0];
const MEDAILLEN = [15000, 26000, 33000], START = 3; // START: Meter auf dem Balken, ab denen der Anlauf beginnt. Davor steht die Turmwand, dort passt keine Kamera hin.
const H = 'hemd', O = 'hose', S = 'socke', U = 'schluepfer', K = 'kleid';

const turmKraenze = (gr = 1) => [{ x: -384.5, z: -8.7, h: 45.5, nei: -.8, gr }, { x: -367, z: -7, h: 32.5, nei: -.55, gr }, { x: -347, z: -5, h: 20.5, nei: -.5, gr }];
// q: -1 = Nordfassade, +1 = Südfassade; h = Höhe über dem Pflaster
export const PLAENE = [
  { name: 'Schonwaschgang', unter: 'Zum Warmwerden: bunte Wäsche mitnehmen, weiße Laken meiden', ziel: { x: 2, z: 7, r: 7 }, wind: { x: .3, z: .2 }, faktor: 1, kette: 3.8,
    kraenze: [...turmKraenze(1.12), { x: -322, h: 10.5 }, { x: -272, h: 6.2, q: .25 }, { x: -218, h: 13, q: -.25 }, { x: -170, h: 6.2, q: .2 }, { x: -116, h: 13, q: -.2 }, { x: -84, h: 6.5 }, { x: -46, h: 25, dreh: -1.6 }],
    leinen: [{ x: -304, h: 7, gut: [[0, [H, O, H]]] }, { x: -288, h: 6.8, gut: [[-.4, [S, S, H]]] }, { x: -254, h: 6.8, gut: [[-.2, [K, U]]], laken: [.8] }, { x: -201, h: 7.4, gut: [[.1, [O, H, O]]] }, { x: -186, h: 6.8, gut: [[.45, [U, U]]], laken: [-.75] }, { x: -154, h: 6.4, gut: [[-.1, [H, S, S]]] }, { x: -101, h: 7, gut: [[.3, [K, H]]], laken: [-.8] }, { x: -73, h: 7, gut: [[-.2, [U, H, U]]] }] },
  { name: 'Buntwäsche', unter: 'Mehr Laken. Über dem Bratwurst-Rauch hängen Goldkränze', ziel: { x: -25, z: -18.5, r: 5.5 }, wind: { x: -.8, z: -.5 }, faktor: 1, kette: 3.4,
    kraenze: [...turmKraenze(1), { x: -324, h: 9 }, { x: -270, h: 5.6, q: -.4 }, { x: -217, h: 14, q: -.3, gold: 1 }, { x: -198, h: 17.5, q: 0, gold: 1 }, { x: -177, h: 15, q: .3, gold: 1 }, { x: -146, h: 5.6, q: .4 }, { x: -115, h: 14.5, q: -.3, gold: 1 }, { x: -96, h: 17, q: 0, gold: 1 }, { x: -76, h: 6.2, q: .2 }, { x: -46, h: 27, dreh: -1.75, gold: 1 }],
    leinen: [{ x: -307, h: 6.6, gut: [[.5, [H, O]]], laken: [-.3] }, { x: -290, h: 6.6, gut: [[-.6, [S, U, S]]], laken: [.45] }, { x: -252, h: 6.4, gut: [[.45, [K, H]]], laken: [-.55] }, { x: -214, h: 6.6, gut: [[-.35, [O, O]]], laken: [.6] }, { x: -200, h: 6.4, gut: [[.4, [H, S, H]]], laken: [-.5] }, { x: -186, h: 6.4, gut: [[-.45, [U, K]]], laken: [.35] }, { x: -164, h: 6.4, gut: [[.2, [O, H]]], laken: [-.7, .95] }, { x: -112, h: 6.4, gut: [[.5, [S, S, S]]], laken: [-.4] }, { x: -97, h: 6.4, gut: [[-.5, [H, U]]], laken: [.4] }, { x: -82, h: 6.4, gut: [[.35, [K, K]]], laken: [-.5] }] },
  { name: 'Schleudergang', unter: 'Die Leinen fahren, die Tauben fliegen. <b>Zählt doppelt!</b>', ziel: { x: -17.5, z: -8, r: 5 }, wind: { x: 1.1, z: -.9 }, faktor: 2, kette: 3, tauben: true,
    kraenze: [...turmKraenze(.9), { x: -325, h: 8, q: -.2, gr: .92 }, { x: -272, h: 5, q: .4, gr: .92 }, { x: -218, h: 14.5, q: .1, gold: 1, gr: .92 }, { x: -200, h: 18, q: -.4, gold: 1, gr: .92 }, { x: -182, h: 18, q: .3, gold: 1, gr: .92 }, { x: -163, h: 14, q: -.2, gold: 1, gr: .92 }, { x: -117, h: 14.5, q: .1, gold: 1, gr: .92 }, { x: -99, h: 17.5, q: -.3, gold: 1, gr: .92 }, { x: -80, h: 13, q: .2, gold: 1, gr: .92 }, { x: -46, h: 28, dreh: -1.5, gold: 1, gr: .92 }],
    leinen: [{ x: -309, h: 6.4, fahr: 1.8, gut: [[0, [H, O]]], laken: [-.75] }, { x: -294, h: 6.4, fahr: 2, gut: [[-.3, [S, U]]], laken: [.6] }, { x: -281, h: 6.4, fahr: 1.6, gut: [[.3, [K, H]]], laken: [-.5] }, { x: -256, h: 6.2, fahr: 2, gut: [[-.2, [O, S, S]]], laken: [.7] }, { x: -245, h: 6.2, fahr: 1.4, gut: [[.4, [U, U]]], laken: [-.45] }, { x: -212, h: 6.4, fahr: 2.2, gut: [[-.1, [H, K]]], laken: [.7, -.9] }, { x: -198, h: 6.2, fahr: 2, gut: [[.3, [O, H]]], laken: [-.4] }, { x: -184, h: 6.2, fahr: 2.2, gut: [[-.3, [S, S, U]]], laken: [.5] }, { x: -170, h: 6.2, fahr: 1.6, gut: [[.3, [K, O]]], laken: [-.5] }, { x: -152, h: 5.8, fahr: 1.6, gut: [[-.2, [H, H]]], laken: [.7] }, { x: -113, h: 6.2, fahr: 2, gut: [[.3, [U, S]]], laken: [-.45] }, { x: -100, h: 6.2, fahr: 2.2, gut: [[-.35, [K, H]]], laken: [.45] }, { x: -87, h: 6.2, fahr: 1.6, gut: [[.2, [O, O]]], laken: [-.7] }, { x: -74, h: 6.2, fahr: 1.6, gut: [[-.3, [H, U, H]]], laken: [.6] }] },
];
const RUMS = ['Hausbesuch!', 'Falsche Adresse.', 'Klingeln hätte gereicht.', 'Die Wand war zuerst da.', 'Denkmalschutz!'], LAKEN = ['Bettlaken im Gesicht!', 'Weiß wie Schnee. Und sonst nichts.', 'Huhu! Ein Gespenst.'], GRILL = ['Bratwurst-Thermik!', 'Heiße Luft mit Senf!', 'Auftrieb vom Schwenkgrill!'];
const DENKMAL = [[-5.9, -7.8, 'Luther weicht nicht aus. Hat er noch nie.'], [-29.1, -8.4, 'Melanchthon schreibt das auf.']];
const rums = (x, z) => DENKMAL.find((d) => Math.hypot(x - d[0], z - d[1]) < 4.5)?.[2] ?? wahl(RUMS);
const kaethe = { gut: ['Meine gute Kochwäsche! … Schön haste geflogen.', 'Nu, das bügelst du aber selber!'], schlecht: ['Mensch, Kind. Die Leine hängt voll, und du bringst nischt mit.'] };

export default {
  id: 'turmsprung', cat: 'luft', name: { de: 'Turmsprung' },
  desc: { de: 'Mit Käthes Tischtüchern vom Turm der Schlosskirche: durch die Wäscheleinen der Schlossstraße, über den Bratwurst-Aufwind und mit dem Schirm auf den Markt. Drei Sprünge, der letzte zählt doppelt. Und Martin hat eine Socke.' },
  how: [{ keys: 'W', de: 'Anlauf, im Flug: Sturz und Tempo' }, { keys: 'S', de: 'Hochziehen, am Schirm: bremsen' }, { keys: 'A D', de: 'Lenken' }, { keys: 'Leertaste', de: 'Abspringen, dann Schirm auf. Je später, desto mehr Punkte' }],
  place: { x: -396.5, z: -17.2, heading: 1.2 }, radius: 3, hour: 17.4, weather: 'clear', countdown: false,
  score: { unit: { de: 'Punkte' }, better: 'high', medals: MEDAILLEN, fmt: (v) => v.toLocaleString('de-DE') + ' Punkte' },

  async load(g) {
    const { ctx } = g, s = g.s; await g.world.loadAround(-200, 5, 460);
    const L = ctx.landmarks; if (L?.byId) await Promise.race([Promise.all(['schlosskirche', 'rathaus'].filter((i) => L.byId[i]).map((i) => L.whenBuilt(i))), new Promise((r) => setTimeout(r, 7000))]);
    s.K = baue(g); s.T = new Teilchen(g, 800); s.W = new Streifen(g, 80, 15);
    s.A = new Anzeige(g, { max: 60, striche: 12, zahl: 2, zonen: [[8, 13, '#e2503f'], [13, 21, '#f2b134'], [21, 60, '#9fb7a0']] }); s.A.a = 55; s.A.hoehe(55);
    const tex = bild(g, 256, 256, karo(), { rep: [2, 2] }), tex2 = bild(g, 256, 256, karo('#c8362c', '#f6efe0', 4), { rep: [3, 1] }); s.anzug = anzug(g, tex); s.schirm = schirm(g, { tex: tex2, spitze: true });
    s.fl = new g.THREE.Group(); s.fl.rotation.order = 'YXZ'; g.add(s.fl); s.ko = new g.THREE.Group(); s.fl.add(s.ko); s.ko.add(s.anzug); s.fl.add(s.schirm);
    s.fig = g.person({ seed: 1, ...(ctx.player.look ?? {}), hat: undefined }); s.ko.add(s.fig.object3d); s.lage = 0; s.lz = 0;
    s.schatten = new g.THREE.Mesh(new g.THREE.RingGeometry(.55, .8, 28).rotateX(-Math.PI / 2), new g.THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0, depthWrite: false })); g.off.push(() => s.schatten.material.dispose()); g.add(s.schatten);
    s.schwanz = []; s.farbM = {}; // Wäsche, die am Fuß mitflattert
    for (let i = 0; i < 14; i++) { const m = new g.THREE.Mesh(s.K.formen.socke, stoff(g, { side: g.THREE.DoubleSide, roughness: .95 })); m.visible = false; m.castShadow = true; g.add(m); s.schwanz.push({ m, x: 0, y: 0, z: 0 }); }
    for (const f of Object.values(s.K.formen)) f.userData.shared = false;
    // Leute: Käthe am letzten Grill, Koch am ersten, drei von der Jury
    const [g1, , g3] = s.K.grills, steh = (p, x, z, zu) => { p.object3d.position.set(x, g.world.ground(x, z, 30).y, z); p.object3d.rotation.y = Math.atan2(-(zu.x - x), -(zu.z - z)); };
    s.martin = null; if (!g.opt.story && ctx.animals?.make) { const tier = ctx.animals.make('schwan', { scale: 1.45, name: 'Martin' }); g.add(tier.object3d); tier.object3d.visible = false; g.off.push(() => { tier.dispose?.(); s.gold?.dispose(); }); const gold = new g.THREE.Mesh(s.K.formen.socke, s.gold = new g.THREE.MeshStandardMaterial({ color: '#ffc21f', emissive: '#ff9a00', emissiveIntensity: .45, roughness: .4, side: g.THREE.DoubleSide })); gold.scale.setScalar(.9); s.martin = { tier, o: tier.object3d, gold, z: 'aus', t: 0, x: 0, y: 0, v: 20, h: 0, puste: 0 }; }
    s.leute = []; const neu = (o, a) => { const p = g.person(o); p.play?.(a); s.leute.push(p); return p; };
    s.kaethe = neu({ outfit: 'oma', seed: 11, female: true, age: 78 }, 'idle'); steh(s.kaethe, g3.sx + g3.m.nx * -.2 - .4, g3.sz - 1.5, { x: g3.x - 20, z: g3.z - 4 }); s.koch = neu({ outfit: 'koch', seed: 71 }, 'idle'); steh(s.koch, g1.sx - .4, g1.sz - 1.5, { x: g1.x - 20, z: g1.z + 4 });
    s.jury = [neu({ outfit: 'opa', seed: 5, age: 70 }, 'sit'), neu({ outfit: 'braut', seed: 9, female: true }, 'sit'), neu({ outfit: 'kind', seed: 14, age: 9 }, 'sit')];
    { const b = g.world.nearestPoi?.(-35, -26, 'fountain', 14); s.brunnen = b ? { x: b.x, z: b.z, y: g.world.height(b.x, b.z) } : null; } s.auge = new g.THREE.Vector3(); s.blick = new g.THREE.Vector3(); s.v1 = new g.THREE.Vector3(); s.v2 = new g.THREE.Vector3(); s.roll = 0; s.fov = 60; s.nr = 0; s.ergebnisse = []; g.points = 0;
    s.wind = g.loop('wind', { vol: 0 }); s.nurEiner = !!g.opt.story; ctx.player.setVisible?.(false); s.modus = ctx.player.mode; ctx.player.mode = 'free';
    aufstellen(g, 0); g.camera((cam, dt) => kamera(g, cam, dt)); s.schnitt = true;
  },
  start(g) { g.ctx.audio.music?.('race'); g.hud('points', { de: 'Punkte' }, 0); ansage(g); },
  update(g, dt) {
    const s = g.s, { ctx } = g; s.zeit = (s.zeit ?? 0) + dt; s.pt += dt;
    if (s.lupe > 0) { s.lupe -= ctx.time.real; ctx.time.scale = s.lupe > 0 ? s.lupeK : 1; }
    const n = Math.max(1, Math.ceil(dt / .017)); for (let i = 0; i < n && g.running; i++) SCHRITT[s.phase]?.(g, dt / n);
    if (!g.running) return; zeigen(g, dt);
  },
  aufstellen: (g, i) => aufstellen(g, i),
  stop(g) { const { ctx, s } = g; ctx.time.scale = 1; ctx.audio.music?.(null); ctx.player.setVisible?.(true); if (ctx.player.mode === 'free') ctx.player.mode = 'foot'; s.wind?.stop?.(); ctx.camera.fov = ctx.settings?.fov ?? 60; ctx.camera.updateProjectionMatrix(); },
};

const phase = (g, p) => { g.s.phase = p; g.s.pt = 0; };
const lupe = (g, sek, k) => { g.s.lupe = sek; g.s.lupeK = k; };
const wackel = (g, k) => { g.s.beben = Math.min(1, (g.s.beben ?? 0) + k); g.ctx.cam.shake?.(k); };
/** Martin hat die goldene Socke und fliegt vor dir her. Alle paar Sekunden geht ihm die Puste aus: Wer dann stürzt und zielt, holt ihn ein. */
const martinY = (z) => 10.2 + 2.6 * Math.sin(z * .7 + 1), martinU = (z) => 3 * Math.sin(z * .9) + 1.1 * Math.sin(z * 2.3);
function martin(g, dt) {
  const s = g.s, f = s.f, M = s.martin; if (!M || M.z === 'aus') return; const o = M.o;
  if (M.z === 'wartet') { if (f.x < -326) return; Object.assign(M, { z: 'fliegt', t: 0, x: f.x + 46, puste: 3.4 }); o.visible = true; g.marker('martin', { object3d: o, y: 1.6, label: { de: 'Goldene Socke' }, color: '#d9a21b', icon: '⭐', max: 200 }); g.sound('honk', { vol: 1 }); s.A.gross({ de: 'Martin hat die goldene Socke!' }, { de: 'Wenn er japst: Nase runter und hinterher!' }, 2.6, '#ffd24a'); }
  M.t += dt; if (M.z === 'fliegt') {
    M.puste -= dt; if (M.puste < -2.1) M.puste = 3.2 + Math.random() * 1.2; const japst = M.puste < 0; if (japst && !M.japste) { g.sound('honk', { vol: .55, rate: .7 }); s.A.zahl('Martin japst!', s.v1.copy(o.position), '#ffe9b0', .9); } M.japste = japst;
    const luecke = M.x - f.x, v = Math.max(9, Math.min(japst ? 17 : 27, 20 + (21 - luecke) * .7)); M.v += (v - M.v) * zu(2.2, dt); M.x += M.v * dt;
    const m = gasse(M.x), u = martinU(M.t), px = o.position.x, pz = o.position.z; M.y = g.world.height(m.x, m.z) + martinY(M.t); o.position.set(m.x + m.nx * u, M.y, m.z + m.nz * u); if (M.t > dt * 1.5) { const h = Math.atan2(-(o.position.x - px), -(o.position.z - pz)); M.h += wrap(h - M.h) * zu(5, dt); } else M.h = m.h; o.rotation.y = M.h;
    if (Math.hypot(f.x - o.position.x, f.y - o.position.y - .3, f.z - o.position.z) < 2.5) { socke(g); return; }
    if (M.x > -92 || luecke < -9) { M.z = 'weg'; M.t = 0; g.marker('martin', null); g.sound('honk', { vol: .9, rate: 1.15 }); s.A.zahl('Martin behält die Socke. Er trägt sie jetzt.', { sx: .5, sy: .3 }, '#ffcf7a', .85); }
  } else { M.x += 13 * dt; o.position.x += 13 * dt; o.position.y += (5 + M.t * 4) * dt; if (M.t > 4.5) { M.z = 'aus'; o.visible = false; } }
}
function socke(g) { const s = g.s, f = s.f, M = s.martin; M.z = 'weg'; M.t = 0; M.hat = true; M.tier.carry?.(false); g.marker('martin', null); s.kette++; kette(g); punkte(g, 300, s.v1.set(f.x, f.y + 1.2, f.z), 'GOLDENE SOCKE!', { farbe: '#ffd24a', gr: 1.4 }); anhaengen(g, { art: 'socke', farbe: '#ffc21f' }); lupe(g, .7, .3); wackel(g, .3); s.stoss = .3; g.sound('honk', { vol: 1, rate: 1.3 }); g.sound('coin'); g.sound('cheer', { vol: .6 }); s.T.stoss(f.x, f.y, f.z, 60, { farben: ['#ffffff', '#f5f3ec', '#ffe08a'], v: 6, vx: f.vx * .5, vz: f.vz * .5, g: 1.4, luft: 2.2, gr: .2, dauer: 2 }); }
const faktor = (s) => Math.min(6, 1 + (s.kette >> 1));

/** Sprung Nr. i vorbereiten: Leinen, Ziel, Stände, Jury, Springer auf den Balken */
export function aufstellen(g, i) {
  const s = g.s, K = s.K, p = s.plan = PLAENE[i], B = K.balken, w = g.world; s.nr = i; K.auslegen(p);
  Object.assign(s, { kette: 0, ketteT: 0, maxF: 1, teile: 0, kraenze: 0, rumser: 0, sprung: 0, nah: 0, nahT: 0, trudel: 0, lauf: 0, laufV: 0, lagen: 0, hopp: 0, hoppV: 0, landung: null, blind: 0, spaet: 0, aufH: 0, beben: 0, mitte: false, grillT: [0, 0, 0], lage: 0, taubeT: 0, bonusM: 0 });
  const [x, z] = B.at(START); s.f = { x, y: B.y + .95, z, v: 0, gam: 0, psi: B.h, phi: 0, w: 0, vx: 0, vy: 0, vz: 0 }; s.c = null; s.anzug.visible = true; s.anzug.scale.set(.3, 1, .95); s.schirm.visible = false; s.schirm.userData.auf = 0; for (const t of s.schwanz) t.m.visible = false; s.nSchwanz = 0;
  // Ziel auf freiem Platz
  const Z = s.ziel = frei(g, p.ziel); K.ziel.position.set(Z.x, Z.y + .06, Z.z); const q = Z.r / 7; K.ziel.scale.set(q, 1, q); K.strahl.position.set(Z.x, Z.y, Z.z); K.strahl.scale.set(1, 46, 1); K.strahl.visible = true; g.marker('ziel', { x: Z.x, y: Z.y + 3, z: Z.z, label: { de: 'Ziel' }, color: '#ff7a4a', icon: '🎯' });
  K.staende.forEach((b, k) => { const a = k / 4 * TAU + .5 + i * .8, r = Z.r + 4.6 + (k % 2) * 2.2, X = Z.x + Math.cos(a) * r, Y = Z.z + Math.sin(a) * r, c = w.collideCircle(X, Y, 2, Z.y + .5, 2, 0), ok = !c.hit && Math.abs(w.height(X, Y) - Z.y) < 1.5; b.m.visible = ok; b.x = X; b.z = Y; b.r = 1.9; b.y = w.height(X, Y); b.da = ok; b.rot = Math.atan2(X - Z.x, Y - Z.z) + Math.PI; b.m.position.set(X, b.y, Y); b.m.rotation.y = b.rot; });
  // Jury: freie Seite suchen, Blick zum Ziel
  let ja = Math.PI * .5; for (let k = 0; k < 16; k++) { const a = Math.PI * (.55 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) / 8), X = Z.x + Math.cos(a) * (Z.r + 3.2), Y = Z.z + Math.sin(a) * (Z.r + 3.2); if (!w.collideCircle(X, Y, 2.6, Z.y + .5, 2, 0).hit && !K.staende.some((b) => b.da && Math.hypot(b.x - X, b.z - Y) < 4.4)) { ja = a; break; } }
  const jx = Z.x + Math.cos(ja) * (Z.r + 3.2), jz = Z.z + Math.sin(ja) * (Z.r + 3.2), jh = Math.atan2(jx - Z.x, jz - Z.z), jy = w.height(jx, jz); s.J = { x: jx, y: jy, z: jz, h: jh }; K.jury.position.set(jx, jy, jz); K.jury.rotation.y = jh;
  s.jury.forEach((f, k) => { const u = (k - 1) * 1.35, X = jx + Math.cos(jh) * u + Math.sin(jh) * .62, Y = jz - Math.sin(jh) * u + Math.cos(jh) * .62; f.object3d.position.set(X, jy, Y); f.object3d.rotation.y = jh; f.play?.('sit'); const T = K.tafeln[k]; T.m.visible = false; T.m.position.set(X - Math.sin(jh) * .5, jy + 2.02, Y - Math.cos(jh) * .5); T.m.rotation.y = jh + Math.PI; });
  if (s.martin) { const M = s.martin; M.o.visible = false; M.z = p.tauben ? 'wartet' : 'aus'; M.v = 20; if (p.tauben) { M.tier.play?.('fly'); M.tier.carry?.(M.gold); } g.marker('martin', null); }
  K.tauben.forEach((m) => { m.visible = !!p.tauben; }); s.tauben = p.tauben ? [{ x: -236, u: -9, t: -1 }, { x: -142, u: 9, t: -1 }].map((t) => ({ ...t })) : []; s.taubeI = 0;
  g.hud('sprung', { de: 'Sprung' }, s.nurEiner ? '1 von 1' : `${i + 1} von 3`); g.hud('waesche', { de: 'Wäsche' }, 0); s.fig.play?.('idle'); phase(g, 'blick'); s.schnitt = true; s.sprungP = 0;
}
function frei(g, z) { const w = g.world; let best = { ...z }; for (let r = 0; r < 16; r += 2) for (let k = 0; k < (r ? 12 : 1); k++) { const a = k / 12 * TAU, x = z.x + Math.cos(a) * r, y = z.z + Math.sin(a) * r, h = w.height(x, y); let ok = !w.collideCircle(x, y, 2.2, h + .4, 2.4, 0).hit; for (let q = 0; ok && q < 8; q++) ok = !w.collideCircle(x + Math.cos(q * TAU / 8) * (z.r - 1), y + Math.sin(q * TAU / 8) * (z.r - 1), .8, h + .4, 2.4, 0).hit; if (ok) { best = { ...z, x, z: y }; r = 99; break; } } best.y = w.height(best.x, best.z); return best; }
function ansage(g) { const { s } = g, p = s.plan; s.A.gross({ de: s.nurEiner ? 'Turmsprung' : p.name }, { de: s.nurEiner ? 'Einmal reicht. Der Schwan ist schon weg.' : p.unter }, 2.6, '#ffe9b0'); g.sound('churchbell', { vol: .5 }); }

/** Punkte mit Kombo; art 'kette' verlängert die Kette */
function punkte(g, n, pos, text, o = {}) { const s = g.s, k = (o.fest ? 1 : faktor(s)) * s.plan.faktor, v = Math.round(n * k / 10) * 10; s.sprungP += v; g.score(v); s.A.zahl(text ? `${text} +${v}` : '+' + v, pos, o.farbe ?? '#fff', o.gr ?? 1); return v; }
function kette(g) { const s = g.s, a = faktor(s); s.kette++; s.ketteT = s.plan.kette; const b = faktor(s); s.maxF = Math.max(s.maxF, b); if (b > a) g.sound('chime', { vol: .6, rate: .8 + b * .12 }); }
function kettenriss(g) { const s = g.s; if (s.kette > 3) { s.A.zahl('Kette gerissen', { sx: .5, sy: .82 }, '#ffb0a0', .9); g.sound('squeak', { vol: .4, rate: .7 }); } s.kette = 0; }

const SCHRITT = {
  /** Kamera zeigt den Weg */
  blick(g) { const s = g.s, i = g.input; s.A.tipp(null, null); if (s.pt > 2.9 || s.pt > .4 && (i.pressed('jump') || i.pressed('fwd') || i.pressed('use'))) { i.eat('jump'); phase(g, 'anlauf'); } },
  anlauf(g, dt) {
    const s = g.s, B = s.K.balken, i = g.input, f = s.f; if (s.phase !== 'anlauf') return; const los = i.axis('y') > .2 || s.lauf > 0 && s.laufV > 1 || s.pt > 9; s.laufV += ((los ? 7.6 : 0) - s.laufV) * zu(los ? 1.9 : 6, dt); s.lauf = Math.max(0, s.lauf + s.laufV * dt); const rest = B.lang - START - s.lauf;
    s.A.tipp(s.lauf < .4 ? 'W' : 'Leertaste', { de: s.lauf < .4 ? 'Anlauf nehmen' : 'Abspringen auf den roten Streifen!' }); [f.x, f.z] = B.at(START + s.lauf); f.v = s.laufV;
    if (s.laufV > .5) { const a = Math.floor(s.lauf / 1.15); if (a !== s.tritt) { s.tritt = a; g.sound('wood', { vol: .5, rate: .9 + Math.random() * .2 }); } }
    const druck = i.pressed('jump') || i.pressed('use'), spr = s.hopp > 0 || s.hoppV > 0; if (spr) { s.hoppV -= 14 * dt; s.hopp = Math.max(0, s.hopp + s.hoppV * dt); if (!s.hopp) s.hoppV = 0; }
    if (druck && s.lauf > .5) { i.eat('jump'); i.eat('use'); if (rest < 2.6) absprung(g, rest < 1.3 ? 2 : 1); else if (!spr) { s.hoppV = 3; g.sound('jump', { vol: .4 }); s.A.zahl('Zu früh!', { sx: .5, sy: .6 }, '#ffcf7a'); } }
    else if (rest < -.35) absprung(g, 0); f.y = B.y + .95 + s.hopp;
  },
  flug(g, dt) {
    const s = g.s, f = s.f, i = g.input, w = g.world, px = f.x, py = f.y, pz = f.z; let ex = i.axis('x'), ey = i.axis('y');
    const bo = w.ground(f.x, f.z, f.y, .2), h = f.y - bo.y; s.h = f.y - w.height(f.x, f.z); if (s.trudel > 0) { s.trudel -= dt; ex *= .25; ey *= .25; } if (s.blind > 0) s.blind -= dt;
    let auf = 0; s.K.grills.forEach((q, k) => { const d = Math.hypot(f.x - q.x, f.z - q.z), hh = f.y - q.y; s.grillT[k] -= dt; if (d < q.r + .8 && hh > 0 && hh < q.hm) { auf = Math.max(auf, q.w * (1 - hh / q.hm) * cl((q.r + .8 - d) / 1.2, 0, 1)); if (s.grillT[k] < 0 && hh < q.hm * .7) { s.grillT[k] = 3; f.v = Math.max(f.v, 18); f.w = Math.max(f.w, q.stoss); f.traeg = q.traeg; punkte(g, 50, s.v1.set(f.x, f.y + 1, f.z), k === 2 ? 'Käthes Grill!' : wahl(GRILL), { farbe: '#ffb347' }); s.ketteT = Math.max(s.ketteT, s.plan.kette); g.sound('sizzle', { vol: .9 }); g.sound('whoosh', { vol: .7, rate: 1.3 }); s.T.stoss(f.x, f.y - 1, f.z, 26, { farben: ['#ffb347', '#ff7a2a', '#ffe08a'], v: 4, vy: 8, g: -3, gr: .2, dauer: .8 }); if (k === 2) { lupe(g, .55, .4); s.kaethe.say?.({ de: 'Nich so nah an de Wurst!' }, 3); s.kaethe.play?.('wave', { once: true }); } else if (!k) s.koch.play?.('cheer', { once: true }); } } });
    f.gassenH = f.x > -338 && f.x < -52 && f.y < 45 ? gasse(f.x + 6).h : null; anzugSchritt(f, { x: ex, y: ey }, dt, h, auf);
    // Wände
    const c = w.collideCircle(f.x, f.z, .62, f.y - .35, .7, 0); if (c.hit) wand(g, c); else {
      const n = w.collideCircle(f.x, f.z, 2.7, f.y - .35, .7, 0), d = n.hit ? 2.7 - Math.hypot(n.x - f.x, n.z - f.z) : 9, tief = h < 2.3 && bo.kind === 'terrain' && f.v > 16; if ((d < 2.4 || tief) && f.v > 12 && s.trudel <= 0) { s.nah += 42 * dt * (d < 1.4 || h < 1.5 ? 1.7 : 1); s.nahT = .25; s.ketteT = Math.max(s.ketteT, 1.2); if ((s.funk = (s.funk ?? 0) + dt) > .06) { s.funk = 0; const sx = n.hit ? n.x - f.x : 0, sz = n.hit ? n.z - f.z : 0; s.T.eins(f.x - sx * .5, f.y - (n.hit ? 0 : .8), f.z - sz * .5, -f.vx * .1, 1, -f.vz * .1, { farbe: '#fff2b8', gr: .1, dauer: .4, g: 2 }); } if ((s.nahS = (s.nahS ?? 0) - dt) < 0) { s.nahS = .32; g.sound('whoosh', { vol: .35, rate: 1.5 + Math.random() * .4 }); } s.nahArt = n.hit && d < 2.4 ? 'Fassadenkratzer' : 'Pflasterschnüffler'; }
    }
    if (s.nahT > 0 && (s.nahT -= dt) <= 0) { if (s.nah >= 12) { punkte(g, s.nah, s.v1.set(f.x, f.y + .8, f.z), s.nahArt, { farbe: '#9fe3ff' }); } s.nah = 0; }
    // Kränze
    for (const k of s.K.kraenze) { if (k.weg) continue; const a = (px - k.x) * k.ax.x + (py - k.y) * k.ax.y + (pz - k.z) * k.ax.z, b = (f.x - k.x) * k.ax.x + (f.y - k.y) * k.ax.y + (f.z - k.z) * k.ax.z; if (a < 0 && b >= 0) { const t = a / (a - b), X = mix(px, f.x, t) - k.x, Y = mix(py, f.y, t) - k.y, Z = mix(pz, f.z, t) - k.z, r = Math.hypot(X, Y, Z); if (r < k.r + .45) kranz(g, k, r); else if (r < k.r + 2.4) { g.sound('whoosh', { vol: .3, rate: .7 }); s.A.zahl('Knapp daneben', s.v1.set(k.x, k.y, k.z), '#d9d9d9', .8); } } }
    // Leinen
    for (const L of s.K.leinen) if (!L.weg && px < L.m.x && f.x >= L.m.x) leine(g, L);
    if (s.tauben.length) taubenflug(g, dt); if (s.martin) martin(g, dt);
    if (s.ketteT > 0 && s.nahT <= 0 && (s.ketteT -= dt) <= 0 && s.kette) kettenriss(g);
    // Boden, Dach
    const b2 = w.ground(f.x, f.z, f.y, .2); if (f.y - b2.y < .42) { if (b2.kind !== 'terrain' && s.dachT !== s.zeit && f.v > 9) { f.y = b2.y + .45; f.w = Math.max(f.w, 5); f.gam = Math.max(f.gam, .12); f.v *= .9; s.dachT = s.zeit; if ((s.dachP ?? 0) < s.zeit) { s.dachP = s.zeit + .6; g.sound('stone', { vol: .7 }); wackel(g, .25); s.T.stoss(f.x, f.y - .4, f.z, 14, { farben: ['#a5533b', '#7d3a28', '#c97a55'], v: 5, vx: f.vx * .4, vz: f.vz * .4, vy: 3, g: 12, gr: .16 }); punkte(g, 60, s.v1.set(f.x, f.y + 1, f.z), 'Dachrutsche!', { farbe: '#ffcf7a' }); } } else { f.y = b2.y + .4; bauch(g); return; } }
    if (g.world.waterLevel(f.x, f.z) > f.y) return bauch(g);
    // Schirm
    const zx = s.ziel.x - f.x, zz = s.ziel.z - f.z, dz = Math.hypot(zx, zz), markt = dz < 62, G3 = s.K.grills[2], vorGrill = f.x < G3.x + 1 && f.x > G3.x - 62, reicht = dz < gleitweite(s, h) || markt && zx * f.vx + zz * f.vz < 0;
    if (vorGrill && h < 30) s.A.tipp(null, { de: 'Über Käthes Grill! Der hebt dich auf den Markt' }); else if (!markt) s.A.tipp(null, null); else if (!reicht) s.A.tipp(null, { de: h < 9 ? 'Zu weit für den Schirm. Flach weiterfliegen!' : 'Noch nicht. Näher ans Ziel!' }); else s.A.tipp('Leertaste', { de: h > 21 ? 'Schirm auf. Traust du dich noch tiefer?' : 'JETZT den Schirm!' });
    if (i.pressed('jump') || i.pressed('use')) { i.eat('jump'); i.eat('use'); if (s.pt > .7) oeffnen(g, h, markt, reicht); } else if (f.x > 75 || Math.abs(f.z) > 160) oeffnen(g, h, false);
  },
  /** auf dem Bauch übers Pflaster */
  bauch(g, dt) { const s = g.s, f = s.f; f.v *= Math.exp(-2.6 * dt); const x = f.x - Math.sin(f.psi) * f.v * dt, z = f.z - Math.cos(f.psi) * f.v * dt, c = g.world.collideCircle(x, z, .5, f.y, .8, .3); f.x = c.x; f.z = c.z; f.y = g.world.ground(f.x, f.z, f.y + .4, .3).y + .3; f.gam *= .8; f.vy = 0; if (f.v > 2 && Math.random() < .5) s.T.eins(f.x, f.y - .2, f.z, (Math.random() - .5) * 3, 2, (Math.random() - .5) * 3, { farbe: wahl(['#ffd98a', '#c9bda6', '#a89c86']), gr: .12, dauer: .5, g: 8 }); if (s.pt > 1.7) gelandet(g, 'bauch'); },
  schirm(g, dt) {
    const s = g.s, c = s.c, w = g.world, ein = { x: g.input.axis('x'), y: g.input.axis('y') }; if (g.input.down('jump') && s.pt > .8) ein.y = -1; c.auf = Math.min(1, c.auf + dt / .62); const oy = c.y; schirmSchritt(c, ein, dt, s.plan.wind); const q = c.auf < 1 ? (1 - c.auf) : 0; c.y -= (s.fallV - 4) * q * dt;
    if (s.hoppV > 0) { c.y += (s.hoppV + 4) * dt; s.hoppV -= 9 * dt; }
    const k = w.collideCircle(c.x, c.z, .5, c.y - .9, 1.6, .25); if (k.hit && Math.hypot(k.x - c.x, k.z - c.z) < 3) { const auf = c.vx * k.nx + c.vz * k.nz; c.x = k.x; c.z = k.z; if (auf < -3 && (s.klatsch ?? 0) < s.zeit) { s.klatsch = s.zeit + .8; g.sound('thud'); wackel(g, .35); s.A.zahl(rums(c.x, c.z), s.v1.set(c.x, c.y, c.z), '#ffb0a0'); c.v *= .3; } c.psi += wrap(Math.atan2(-k.nx, -k.nz) - c.psi) * zu(3, dt); }
    s.h = c.y - w.height(c.x, c.z); const bo = w.ground(c.x, c.z, oy - .9, .35), h = c.y - .95 - bo.y; s.hS = h; Object.assign(s.f, { x: c.x, y: c.y, z: c.z, psi: c.psi, vx: c.vx, vy: c.vy, vz: c.vz, phi: c.phi });
    { const br = h < 9 && h > .6; s.A.tipp(br ? 'S' : null, br ? { de: h < 3.6 ? 'Jetzt bremsen!' : 'Gleich bremsen …' } : null); }
    for (const b of s.K.staende) if (b.da && Math.hypot(c.x - b.x, c.z - b.z) < b.r && c.y - .95 < b.y + 2.95 && c.y - .95 > b.y + 1.7) { c.y = b.y + 3.95; s.hoppV = 7.5; c.sink = 0; g.sound('bounce', { rate: .7 }); g.sound('sail', { vol: .6 }); wackel(g, .2); if (!b.hat) { b.hat = s.nr + 1; } punkte(g, 100, s.v1.set(c.x, c.y, c.z), 'Markise!', { fest: 1, farbe: '#ffcf7a' }); s.T.stoss(c.x, b.y + 3, c.z, 16, { farben: ['#c8362c', '#fbf6ea'], v: 4, vy: 3 }); }
    const br = s.brunnen; if (br && Math.hypot(c.x - br.x, c.z - br.z) < 2.6 && c.y - .95 < br.y + 1.3) { s.f.y = br.y + 1.6; gelandet(g, 'wasser'); return; }
    const wl = w.waterLevel(c.x, c.z); if (h <= 0 || wl != null && c.y - .9 < wl) { s.f.y = bo.y + .95; gelandet(g, wl != null && wl > bo.y ? 'wasser' : bo.kind === 'terrain' ? 'boden' : (bo.y - w.height(c.x, c.z) > 2.5 ? 'dach' : 'boden')); }
  },
  jury(g) {
    const s = g.s, i = g.input; if (s.butter > 0 && s.pt > s.butter) { s.butter = 0; punkte(g, 300, { sx: .5, sy: .55 }, 'Butterweich', { fest: 1, farbe: '#b9f0a8' }); s.ergebnisse[s.ergebnisse.length - 1] = s.sprungP; }
    if (s.pt > .55 && s.zeigen < 3 && s.pt > .55 + s.zeigen * .42) { const T = s.K.tafeln[s.zeigen], v = s.noten[s.zeigen]; T.wert(v); T.m.visible = true; T.t = s.zeit; g.sound('card', { vol: .8 }); g.sound('ball', { vol: .4, rate: 1 + s.zeigen * .2 }); s.jury[s.zeigen].play?.(v >= 6 ? 'cheer' : 'sit', { once: true }); s.zeigen++; if (s.zeigen === 3) { const m = (s.noten[0] + s.noten[1] + s.noten[2]) / 3; g.sound(m >= 7 ? 'cheer' : m >= 4 ? 'applause' : 'laugh', { vol: .7 }); } }
    if (s.pt > 4.2 || s.pt > 1.6 && (i.pressed('jump') || i.pressed('use'))) { i.eat('jump'); weiter(g); }
  },
};

function absprung(g, gut) { const s = g.s, f = s.f, B = s.K.balken; f.v = [7, 9.5, 12][gut]; f.gam = [-.5, .12, .34][gut]; f.psi = B.h; f.y += .1; phase(g, 'flug'); s.fig.play?.('skydive', { fade: .35 }); s.A.tipp(null, null); g.sound(gut ? 'jump' : 'laugh'); g.sound('whoosh', { vol: .8 }); if (gut === 2) { punkte(g, 150, s.v1.set(f.x, f.y + 1, f.z), 'Perfekter Absprung!', { farbe: '#ffe08a', gr: 1.15 }); kette(g); lupe(g, .5, .35); s.T.stoss(f.x, f.y - .9, f.z, 24, { farben: ['#ffe08a', '#fff', '#e2503f'], v: 4 }); } else if (gut) punkte(g, 60, s.v1.set(f.x, f.y + 1, f.z), 'Absprung', { farbe: '#fff' }); else { s.trudel = .5; s.A.zahl('Gestolpert zählt auch', s.v1.set(f.x, f.y + 1, f.z), '#ffcf7a'); } s.anzug.scale.set(1, 1, 1); }
function wand(g, c) {
  const s = g.s, f = s.f, an = -(f.vx * c.nx + f.vz * c.nz) / Math.max(4, f.v); f.x = c.x; f.z = c.z; const vor = Math.atan2(-(f.vx - 2 * (f.vx * c.nx + f.vz * c.nz) * c.nx * .55), -(f.vz - 2 * (f.vx * c.nx + f.vz * c.nz) * c.nz * .55)); f.seit = Math.cos(f.psi) * c.nx * 5 - Math.sin(f.psi) * c.nz * 5; if (an <= .02) return;
  if (an < .5 || s.trudel > 0) { f.psi += wrap(vor - f.psi) * .85; f.v *= 1 - an * .5; if ((s.schramm ?? 0) < s.zeit) { s.schramm = s.zeit + .35; g.sound('stone', { vol: .6, rate: 1.3 }); wackel(g, .22); s.T.stoss(f.x - c.nx * .5, f.y, f.z - c.nz * .5, 12, { farben: ['#ffd98a', '#e9dcc0', '#b9aa8c'], v: 5, vx: f.vx * .3, vz: f.vz * .3, g: 9, gr: .12 }); s.kette = Math.max(0, s.kette - 2); s.A.zahl('Schramme!', s.v1.set(f.x, f.y + .6, f.z), '#ffcf7a', .9); } return; }
  s.rumser++; const st = f.x > -335 && f.x < -48 ? gasse(f.x + 8) : null; f.psi = st ? st.h + cl((st.nx * c.nx + st.nz * c.nz) * -.25, -.3, .3) : vor; f.x += c.nx * .7; f.z += c.nz * .7; f.v = 13; f.w = 5.5; f.gam = 0; s.trudel = .75; s.dreh = TAU * (Math.random() < .5 ? 1 : -1); kettenriss(g); wackel(g, .7); lupe(g, .22, .25); g.sound('thud'); g.sound('clank', { vol: .5 }); s.A.zahl(rums(f.x, f.z), s.v1.set(f.x, f.y + 1, f.z), '#ff9c8a', 1.15); s.T.stoss(f.x - c.nx, f.y, f.z - c.nz, 34, { farben: ['#e9dcc0', '#c9b796', '#ffffff', '#a5533b'], v: 7, g: 9, gr: .18 }); verlieren(g, 3);
  if (s.rumser >= 3) { s.A.zahl('Notfall-Tischtuch!', s.v1.set(f.x, f.y + 2, f.z), '#ffe08a'); oeffnen(g, 99, false); }
}
function kranz(g, k, r) { const s = g.s, f = s.f; k.weg = .001; s.kraenze++; kette(g); f.v = Math.min(40, f.v + 2.6); const m = r < k.r * .32; punkte(g, k.gold ? 170 : m ? 140 : 100, s.v1.set(k.x, k.y + 1, k.z), k.gold ? 'Goldkranz' : m ? 'Mitte!' : '', { farbe: k.gold ? '#ffd24a' : '#ffe9b0', gr: k.gold ? 1.2 : 1 }); g.sound('pickup', { rate: .85 + faktor(s) * .1 }); if (k.gold) g.sound('coin'); s.T.stoss(k.x, k.y, k.z, k.gold ? 44 : 30, { farben: k.gold ? ['#ffd24a', '#fff2b0', '#ff9a3d'] : ['#ff7f9c', '#ffd34d', '#ffffff', '#4d8242'], v: 6, vx: f.vx * .55, vy: f.vy * .5, vz: f.vz * .55, g: 5, gr: .17, dauer: 1.1 }); s.stoss = .25; }
function leine(g, L) {
  const s = g.s, f = s.f, u = (f.x - L.m.x) * L.m.nx + (f.z - L.m.z) * L.m.nz, y = f.y - L.yr(u); L.weg = true; let n = 0, sum = 0; for (const k of L.teile) { const d = Math.abs(u - (k.uj ?? k.u)); if (k.gut ? d < 1.5 && y > -2 && y < .95 : d < 1.45 && y > -2.05 && y < .3) { k.weg = true; if (k.gut) { n++; anhaengen(g, k); } else { s.lagen++; laken(g, k, L); } } }
  L.wackel = Math.abs(y) < 3 && u > L.a && u < L.b ? .5 : 0; if (n) { kette(g); s.teile += n; g.hud('waesche', { de: 'Wäsche' }, s.teile); sum = n * 60; punkte(g, sum, s.v1.set(f.x, f.y + .8, f.z), n > 2 ? 'Alles mitgenommen!' : ['', 'Stück', 'Zweiteiler'][n], { farbe: '#b9f0a8' }); g.sound('sail', { vol: .7, rate: 1.4 }); g.sound('pickup', { vol: .7, rate: 1.1 + n * .1 }); s.T.stoss(f.x, f.y, f.z, 10 + n * 5, { farben: ['#fff', '#b9f0a8', '#ffe08a'], v: 4, vx: f.vx * .6, vz: f.vz * .6, g: 3 }); s.stoss = .12; }
}
function laken(g, k, L) { const s = g.s, f = s.f; s.blind = 1.1; f.v *= .72; s.A.laken(); kettenriss(g); wackel(g, .35); g.sound('sail'); g.sound('thud', { vol: .5 }); s.A.zahl(wahl(LAKEN), { sx: .5, sy: .4 }, '#7b6a55', 1); }
function anhaengen(g, k) { const s = g.s, i = s.nSchwanz % s.schwanz.length, t = s.schwanz[i]; if (s.nSchwanz >= s.schwanz.length) return void s.nSchwanz++; s.nSchwanz++; t.m.geometry = s.K.formen[k.art]; t.m.material.color.set(k.farbe); t.m.visible = true; const v = i ? s.schwanz[i - 1] : s.f; t.x = v.x; t.y = v.y; t.z = v.z; }
function verlieren(g, n) { const s = g.s; for (let i = 0; i < n && s.nSchwanz > 0; i++) { s.nSchwanz = Math.min(s.nSchwanz, s.schwanz.length) - 1; const t = s.schwanz[s.nSchwanz]; t.m.visible = false; s.T.stoss(t.x, t.y, t.z, 6, { farben: ['#' + t.m.material.color.getHexString()], v: 3, gr: .25 }); } }
/** So weit trägt der Schirm aus der Höhe h (Gleitzahl 2,4), dazu der Rand des Ziels */
const gleitweite = (s, h) => 2.4 * Math.max(0, h - 1) + s.ziel.r * .7;
function oeffnen(g, h, markt, reicht = true) {
  const s = g.s, f = s.f; phase(g, 'schirm'); s.fallV = Math.max(4, -f.vy); s.c = { x: f.x, y: f.y + .3, z: f.z, v: Math.min(15, f.v * .75), psi: f.psi, phi: 0, br: 0, sink: 4, auf: .02 }; s.hoppV = 0; s.aufH = h; s.hS = f.y - g.world.height(f.x, f.z) - 1; s.schirm.visible = true; s.schirm.userData.auf = .02; s.fig.play?.('chute'); g.sound('whoosh', { rate: .7 }); g.sound('pop', { vol: .9, rate: .6 }); g.sound('sail'); wackel(g, .4); lupe(g, .3, .4); s.T.stoss(f.x, f.y + 2, f.z, 18, { farben: ['#c8362c', '#fbf6ea'], v: 6, vy: 3 });
  if (s.nah >= 12) punkte(g, s.nah, s.v1.set(f.x, f.y, f.z), s.nahArt); s.nah = s.nahT = 0;
  if (markt && h < 90) { const [n, t, c] = !reicht ? [h < 13 ? 200 : 0, 'Mutig. Nur leider zu früh.', '#ffcf7a'] : h < 8 ? [900, 'WAHNSINN!', '#ff7a5a'] : h < 13 ? [900, 'Wahnsinn tief!', '#ff9c5a'] : h < 21 ? [500, 'Schön spät!', '#ffd24a'] : h < 30 ? [200, 'Ordentlich', '#fff'] : [0, '', '']; s.spaet = n; if (n) { s.A.gross({ de: t }, { de: `Schirm in ${Math.round(h)} m: +${n * s.plan.faktor}` }, 1.3, c); punkte(g, n, { sx: .5, sy: .42 }, '', { fest: 1, farbe: c }); } else s.A.zahl(reicht ? 'Sicher ist sicher' : 'Das wird ein Spaziergang', { sx: .5, sy: .4 }, '#fff'); } else if (h < 90) s.A.gross({ de: 'Schirm offen' }, { de: 'Bis zum Markt ist es noch ein Stück …' }, 1.4);
}
function bauch(g) { const s = g.s, f = s.f; phase(g, 'bauch'); kettenriss(g); wackel(g, .5); g.sound('thud'); g.sound('slide', { vol: .6 }); s.A.gross({ de: 'Bauchlandung!' }, { de: 'Das Pflaster liegt hier schon länger.' }, 1.8, '#ffb0a0'); s.T.stoss(f.x, f.y, f.z, 24, { farben: ['#c9bda6', '#a89c86', '#e9dcc0'], v: 5, vx: f.vx * .3, vz: f.vz * .3, vy: 2, g: 9, gr: .2 }); f.gam = 0; }
/** Aufsetzen: Weite, Weichheit, Jury */
function gelandet(g, art) {
  const s = g.s, f = s.f, Z = s.ziel, d = Math.hypot(f.x - Z.x, f.z - Z.z), sink = s.c?.sink ?? 9, weich = art !== 'bauch' && sink < 2.1; let p = 0, t = '', un = ''; const m = d < 1 ? Math.round(d * 100) + ' cm' : d.toFixed(1).replace('.', ',') + ' m';
  if (art === 'bauch') { t = null; if (d < Z.r) { p = 300; } } else if (art === 'wasser') { t = 'Geduscht!'; un = 'Der Brunnen zählt nicht als Ziel.'; g.sound('splash'); s.T.stoss(f.x, f.y, f.z, 50, { farben: ['#bfe6f2', '#ffffff', '#8cc6da'], v: 6, vy: 5, g: 12 }); } else if (art === 'dach') { t = 'Auf dem Dach geparkt'; un = 'Bitte beim Eigentümer klingeln.'; p = 100; } else if (d < Z.r) { p = 500 + 2500 * (1 - d / Z.r) ** 1.25; if (d < 1) p += 500; t = d < 1 ? 'VOLLTREFFER!' : d < Z.r * .45 ? 'Stark!' : 'Im Ziel!'; un = m + ' neben der Mitte'; } else { p = Math.max(0, 260 - d * 6); t = d < 22 ? 'Daneben' : 'Zwischenlandung'; un = d < 60 ? m + ' bis zum Ziel' : 'Der Markt liegt noch ' + Math.round(d) + ' m weiter.'; }
  if (t) s.A.gross({ de: t }, { de: un }, 2.4, p > 1200 ? '#ffe08a' : '#fff'); const P = s.v1.set(f.x, f.y + 1.2, f.z); if (p) punkte(g, p, P, '', { fest: 1, farbe: '#ffe08a', gr: 1.3 }); if (weich && art === 'boden') { s.butter = .35; } else if (art !== 'bauch' && sink > 5.2) { wackel(g, .4); s.A.zahl('Kartoffelsack!', P, '#ffb0a0'); g.sound('thud'); }
  g.sound('land'); if (d < Z.r && art !== 'bauch') { g.sound('success', { vol: .7 }); s.T.stoss(f.x, f.y, f.z, d < 1 ? 80 : 40, { farben: ['#e2503f', '#f2b134', '#3f8fc4', '#5aa66a', '#fff'], v: 8, vy: 6, g: 7, gr: .2, dauer: 1.6 }); if (d < 1) lupe(g, .5, .4); }
  s.landung = { d, art, weich }; s.beste = Math.min(s.beste ?? 1e9, art === 'boden' ? d : 1e9); s.waescheAlle = (s.waescheAlle ?? 0) + s.teile; s.besteF = Math.max(s.besteF ?? 1, s.maxF); s.fig.play?.(art === 'bauch' ? 'dead' : p > 1200 ? 'cheer' : 'idle'); s.schirm.visible = false; s.schirmAb = true; s.h = 0; s.K.strahl.visible = false; g.marker('ziel', null);
  s.gerupft ||= !!s.martin?.hat; const all = s.K.leinen.reduce((a, L) => a + L.teile.filter((k) => k.gut).length, 0) || 1; s.noten = [cl(Math.round(3 + s.kraenze * .75 - s.rumser * 2 + (s.maxF - 1) * .7), 0, 10), cl(Math.round(s.teile / all * 12), 0, 10), art === 'bauch' ? 0 : cl(Math.round(d < Z.r ? 6 + 4.4 * (1 - d / Z.r) : 5 - d / 8), 0, 10)]; s.zeigen = 0; s.ergebnisse.push(s.sprungP); s.A.tipp(null, null); s.A.kombo(1, 0);
  phase(g, 'jury'); const nah = d < 30; s.kameraJury = nah; if (Math.hypot(f.x + 62, f.z - 14) < 90) s.kaethe.say?.({ de: wahl(s.teile > 6 ? kaethe.gut : kaethe.schlecht) }, 4);
}
function weiter(g) {
  const s = g.s, { ctx } = g; phase(g, 'warte'); if (s.nr >= 2 || s.nurEiner) { const p = g.points * (s.nurEiner ? 4 : 1), b = s.beste < 1e8 ? (s.beste < 1 ? Math.round(s.beste * 100) + ' cm' : s.beste.toFixed(1).replace('.', ',') + ' m') : null; g.finish(p, { text: { de: `Wäsche: ${s.waescheAlle} Teile · längste Kette ×${s.besteF}${b ? ` · beste Landung: ${b}` : ''}${s.gerupft ? ' · goldene Socke gerettet' : ''}. ${p >= MEDAILLEN[2] ? 'Käthe hängt dein Foto neben die Preistafel.' : p >= MEDAILLEN[0] ? 'Käthe sagt: Bügeln musst du selber.' : 'Käthe sagt: Erst mal eine Bratwurst.'}` } }); return; }
  Promise.resolve(ctx.ui.fade(true, 220)).then(() => { if (!g.running) return ctx.ui.fade(false, 100); aufstellen(g, s.nr + 1); ansage(g); return ctx.ui.fade(false, 300); });
}

/** Taubenschwarm quert die Straße, sobald man kommt */
function taubenflug(g, dt) { const s = g.s, f = s.f; for (const t of s.tauben) { if (t.t < 0 && f.x > t.x - 34 && f.x < t.x) { t.t = 0; g.sound('quack', { vol: .3, rate: 1.8 }); g.sound('whoosh', { vol: .4, rate: 1.6 }); } if (t.t >= 0) { t.t += dt; t.uj = t.u - Math.sign(t.u) * t.t * 6.5; const m = gasse(t.x), X = m.x + m.nx * t.uj, Z = m.z + m.nz * t.uj, Y = g.world.height(m.x, m.z) + 6 + t.t * 1.2; t.X = X; t.Y = Y; t.Z = Z; if (!t.hit && Math.hypot(f.x - X, f.z - Z) < 2 && Math.abs(f.y - Y) < 1.7) { t.hit = true; s.blind = .4; f.v *= .85; wackel(g, .3); g.sound('laugh', { vol: .3 }); s.kette = Math.max(0, s.kette - 3); s.A.zahl('Taube hat Vorflug!', s.v1.set(f.x, f.y + 1, f.z), '#ffb0a0'); s.T.stoss(f.x, f.y, f.z, 40, { farben: ['#e8ecf0', '#a9afb8', '#ffffff'], v: 5, vx: f.vx * .4, vz: f.vz * .4, g: 1, luft: 2.5, gr: .16, dauer: 1.8 }); } } } }

/** Bild je Frame: Figur, Schirm, Wäscheschwanz, Teilchen, Anzeigen */
function zeigen(g, dt) {
  const s = g.s, f = s.f, K = s.K, z = s.zeit, { ctx } = g, fl = s.fl, ph = s.phase, flug = ph === 'flug', am = ph === 'schirm'; K.bewegen(dt, z, ph === 'blick' || ph === 'anlauf' ? -345 : f.x); fl.position.set(f.x, f.y, f.z);
  const liegt = flug || ph === 'bauch' ? 1 : 0; s.lage += (liegt - s.lage) * zu(liegt ? 7 : 6, dt); let dreh = 0; if (s.trudel > 0 && s.dreh) { dreh = s.dreh * (1 - s.trudel / .75); } else s.dreh = 0;
  const neig = flug ? f.gam * .85 + .05 : ph === 'bauch' ? 0 : 0; fl.rotation.set(neig * s.lage + (am ? Math.sin(z * 1.4) * .03 + (s.c.br - .2) * .18 : 0), f.psi, -(f.phi ?? 0) * (am ? .4 + .3 * cl((s.hS ?? 20) / 14, 0, 1) : .95) + dreh, 'YXZ'); if (!flug && !am && ph !== 'bauch') fl.rotation.set(0, f.psi, 0);
  const k = s.lage, P = s.fig.object3d; P.rotation.set(0, 0, 0); P.position.set(0, -.95, 0); if (s.fig.ctl) { s.fig.ctl.steer = flug || am ? f.phi ?? 0 : 0; s.fig.ctl.flare = am ? s.c.br : 0; } s.anzug.rotation.set(Math.PI / 2 * (1 - k), 0, 0); s.anzug.position.set(0, mix(.05, .07, k), mix(.06, 0, k)); s.anzug.userData.flattern(z, cl(f.v / 24, .1, 1.4), f.phi ?? 0); const as = flug || ph === 'bauch' ? 1.12 : .3; s.anzug.scale.x += (as - s.anzug.scale.x) * zu(8, dt); s.anzug.visible = !(am && s.pt > .15 && s.anzug.scale.x < .5) ; if (am || ph === 'jury') s.anzug.visible = false;
  if (am) { s.schirm.userData.auf = s.c.auf; s.schirm.position.set(0, .35, 0); s.schirm.userData.schritt(dt, z, s.c.br, s.c.phi * .4); if (s.c.auf > .9) s.fig.play?.('chute'); }
  if (ph === 'anlauf') s.fig.setSpeed?.(s.laufV); else if (ph === 'blick') s.fig.setSpeed?.(0); s.fig.update?.(dt); for (const p of s.leute) p.update?.(dt); if (s.martin?.o.visible) { const M = s.martin; M.tier.update?.(dt); if (!flug) { if (M.z === 'fliegt') { M.z = 'weg'; M.t = 0; g.marker('martin', null); } martin(g, dt); } } if (flug || am) { s.kaethe.lookAt?.(fl.position); s.koch.lookAt?.(fl.position); }
  // Wäsche flattert hinterher
  { const sp = Math.hypot(f.vx, f.vy, f.vz) || 1; let x = f.x - Math.sin(-f.psi) * 0, y = f.y, q = f.z; if (flug) { x -= f.vx / sp * 1.0; y -= f.vy / sp * 1.0; q -= f.vz / sp * 1.0; } else if (am) { y -= 1; } for (let i = 0; i < s.schwanz.length; i++) { const t = s.schwanz[i]; if (!t.m.visible) break; const l = i ? .62 : .35; if (ph === 'jury' || ph === 'warte' || ph === 'bauch' && f.v < 4) { t.y += (g.world.height(t.x, t.z) + .06 - t.y) * zu(4, dt); t.m.position.set(t.x, t.y, t.z); t.m.rotation.set(-1.5, i * 1.3, 0); continue; } let dx = t.x - x, dy = t.y - y, dz = t.z - q; dx -= f.vx / sp * .05; dy -= am ? .12 : .01; dz -= f.vz / sp * .05; dx += Math.sin(z * 9 - i * .9) * .03 * Math.cos(f.psi); dy += Math.cos(z * 11 - i) * .02; const d = Math.hypot(dx, dy, dz) || 1; t.x = x + dx / d * l; t.y = y + dy / d * l; t.z = q + dz / d * l; t.m.position.set(x, y, q); s.v1.set(t.x, t.y, t.z); t.m.lookAt(s.v1); t.m.rotateX(-Math.PI / 2); t.m.rotateY(Math.sin(z * 7 + i * 1.7) * .5); t.m.scale.setScalar(.82); x = t.x; y = t.y; q = t.z; } }
  if (s.tauben.length) { const M = s.M ??= new g.THREE.Matrix4(), Q = s.Q ??= new g.THREE.Quaternion(), E = s.E ??= new g.THREE.Euler(), A = s.v1, B = s.v2.set(1, 1, 1); let n = 0; for (const t of s.tauben) { const an = t.t >= 0 && t.t < 5, m = gasse(t.x), h = Math.atan2(-m.nx * -Math.sign(t.u), -m.nz * -Math.sign(t.u)); for (let i = 0; i < 12; i++, n++) { if (!an) { M.makeScale(0, 0, 0); for (const q of K.tauben) q.setMatrixAt(n, M); continue; } A.set(t.X + Math.sin(i * 2.4) * 1.5 + Math.sin(z * 3 + i) * .2, t.Y + Math.cos(i * 3.7) * 1.1, t.Z + Math.cos(i * 2.4) * 1.6); const fl2 = Math.sin(z * 26 + i * 1.3) * .95; Q.setFromEuler(E.set(0, h, 0, 'YXZ')); M.compose(A, Q, B); K.tauben[0].setMatrixAt(n, M); Q.setFromEuler(E.set(0, h, fl2, 'YXZ')); M.compose(A, Q, B); K.tauben[1].setMatrixAt(n, M); Q.setFromEuler(E.set(0, h, -fl2, 'YXZ')); M.compose(A, Q, B); K.tauben[2].setMatrixAt(n, M); } } for (const q of K.tauben) q.instanceMatrix.needsUpdate = true; }
  // Ziel pulsiert, Bodenmarke unter dem Flieger, Landepunkt am Schirm
  K.strahl.material.uniforms.s.value = (.7 + Math.sin(z * 3) * .3) * (am ? cl(((s.hS ?? 20) - 2) / 12, 0, 1) : 1); for (const T of K.tafeln) if (T.m.visible) { const q = Math.min(1, (z - T.t) * 5); T.m.scale.setScalar(q < 1 ? .3 + q * .9 : 1 + .06 * Math.sin(z * 4 + T.m.position.x)); }
  { const m = s.schatten, an = flug && s.h < 26 || am; let x = f.x, q = f.z; if (am && s.c.auf > .8) { const t = Math.max(0, s.hS ?? 0) / Math.max(1.5, s.c.sink); x += s.c.vx * t; q += s.c.vz * t; } const y = g.world.ground(x, q, f.y, 0).y; m.visible = an; m.position.set(x, y + .12, q); const w = am ? 1.5 : 1 + s.h * .04; m.scale.set(w, 1, w); m.material.opacity += ((an ? am ? .95 : .5 : 0) - m.material.opacity) * zu(8, dt); m.material.color.set(am ? '#7dff9c' : '#fff3c4'); }
  if (s.schirmAb) { s.schirmAb = false; }
  // Grillrauch
  if ((s.rT = (s.rT ?? 0) + dt) > .09) { s.rT = 0; for (const q of K.grills) if (Math.abs(q.x - f.x) < 130) s.T.eins(q.sx + q.m.nx * .1 + (Math.random() - .5) * .5, q.y + 1.2, q.sz + (Math.random() - .5) * .5, (Math.random() - .5) * .8, 3.4 + Math.random() * 2, (Math.random() - .5) * .8, { farbe: '#e8ddcf', a: .22, gr: .6, wachs: 3, g: -.6, luft: .3, dauer: 2.6 }); }
  s.T.schritt(dt); s.T.m.uniforms.px.value = innerHeight / 2 / Math.tan((s.fov ?? 60) * Math.PI / 360) * (ctx.renderer?.getPixelRatio?.() ?? 1);
  const V = s.v2.set(f.vx ?? 0, f.vy ?? 0, f.vz ?? 0), tempo = V.length(); s.W.schritt(ctx.camera, tempo > 1 ? V : V.set(0, 0, 1), flug ? cl((tempo - 15) / 16, 0, 1) : 0); s.wind?.setVolume?.(flug ? cl((tempo - 5) / 30, 0, .9) : am ? .18 : .1); s.wind?.setRate?.(.8 + tempo / 50);
  s.A.schritt(dt); s.A.hoehe(ph === 'jury' ? 0 : Math.max(0, s.h ?? f.y - g.world.height(f.x, f.z))); s.A.kombo(ph === 'flug' ? faktor(s) : 1, s.ketteT / s.plan.kette); s.A.rand.style.opacity = flug && s.h < 13 && f.x > -45 ? .5 + Math.sin(z * 18) * .3 : 0;
  const p = ctx.player; if (p.pos) { p.pos.set(f.x, f.y - .9, f.z); p.vel?.set?.(0, 0, 0); p.heading = f.psi; } s.beben = (s.beben ?? 0) * Math.exp(-5 * dt); s.stoss = Math.max(0, (s.stoss ?? 0) - dt);
}

/** Blick über die Schulter beim Anlauf: so weit hinten wie möglich, aber immer vor Turmwand und Geländer (Halbmesser 8,3 m) */
function schulter(s) { const f = s.f, B = s.K.balken, sn = Math.sin(f.psi), cs = Math.cos(f.psi), d = Math.min(3.9, START + s.lauf + B.r0 - 8.65), n = 1 - (d - 1.7) / 2.2, q = 1.5 - n * .35, x = f.x + sn * d + cs * q, z = f.z + cs * d - sn * q; return { x, z, y: f.y + 1.45 + n * .15 + s.hopp * -.3, bx: f.x - sn * 22, by: f.y - 4.6 - n * 1.6, bz: f.z - cs * 22 }; }
/** Kamera je Phase, weich verbunden */
function kamera(g, cam, dt) {
  const s = g.s, f = s.f; if (!f) return; dt = Math.min(.05, dt || .016); const a = s.v1, b = s.v2, ph = s.phase, sn = Math.sin(f.psi), cs = Math.cos(f.psi); let k = 7, fov = 62, roll = 0;
  if (ph === 'blick') { const B = s.K.balken, t = cl(s.pt / 2.9, 0, 1), e = t * t * (3 - 2 * t); const A = schulter(s); a.set(mix(TURM.x + 34, A.x, e), mix(B.y + 13, A.y, e), mix(TURM.z + 24, A.z, e)); b.set(mix(-300, A.bx, e), mix(B.y - 32, A.by, e), mix(-2, A.bz, e)); if (t < .5) { const q = t * 2; b.x = mix(TURM.x + 8, b.x, q * q); b.y = mix(B.y - 1, b.y, q * q); b.z = mix(TURM.z, b.z, q * q); } k = 99; fov = 60; }
  else if (ph === 'anlauf') { const A = schulter(s); a.set(A.x, A.y, A.z); b.set(A.bx, A.by, A.bz); k = 9; fov = 66 + s.laufV; }
  else if (ph === 'flug' || ph === 'bauch') { const g1 = f.gam * .8 + Math.atan2(f.w ?? 0, f.v + 6) * .5, c = Math.cos(g1), d = 4.4 + f.v * .035 - (s.stoss ?? 0) * 2; a.set(f.x + sn * c * d, f.y - Math.sin(g1) * d + 2.25, f.z + cs * c * d); b.set(f.x - sn * c * 14, f.y + Math.sin(g1) * 14 - .9, f.z - cs * c * 14); k = 13; fov = 62 + cl(f.v - 12, 0, 26) * .95 + (s.stoss ?? 0) * 20; roll = -(f.phi ?? 0) * .24; const bo = g.world.ground(a.x, a.z, f.y + 1, 0).y; if (a.y < bo + .7) a.y = bo + .7; }
  else if (ph === 'schirm') { const h = cl((s.hS ?? 20) / 25, 0, 1); a.set(f.x + sn * (6.5 + h * 4), f.y + 1.6 + h * 3.6, f.z + cs * (6.5 + h * 4)); b.set(f.x - sn * 6, f.y - .6 - h * 5, f.z - cs * 6); k = 4.5; fov = 68; }
  else { const J = s.J, dx = J.x - f.x, dz = J.z - f.z, d = Math.hypot(dx, dz) || 1; if (s.kameraJury) { const r = 4.4; a.set(f.x - dx / d * r + dz / d * 1.7, f.y + 1.35, f.z - dz / d * r - dx / d * 1.7); b.set(mix(f.x, J.x, .62), f.y + .35, mix(f.z, J.z, .62)); } else { const w = s.zeit * .3; a.set(f.x + Math.sin(w) * 5, f.y + 2, f.z + Math.cos(w) * 5); b.set(f.x, f.y, f.z); } k = 3; fov = 55; }
  if (ph !== 'blick' && ph !== 'warte') { const w = g.world.collideCircle(a.x, a.z, .3, a.y - .2, .4, 0); if (w.hit && Math.hypot(w.x - a.x, w.z - a.z) < 5) { a.x = w.x; a.z = w.z; } }
  if (s.schnitt || k > 50) { s.auge.copy(a); s.blick.copy(b); s.schnitt = false; } else { const e = zu(k, dt); s.auge.lerp(a, e); s.blick.lerp(b, zu(k * 1.25, dt)); }
  cam.position.copy(s.auge); const q = (s.beben ?? 0); if (q > .01) { const t = performance.now() * .05; cam.position.x += Math.sin(t * 1.7) * q * .3; cam.position.y += Math.sin(t * 2.3) * q * .3; } s.roll += (roll - s.roll) * zu(6, dt); cam.up.set(0, 1, 0); cam.lookAt(s.blick); cam.rotateZ(s.roll); s.fov += (fov - s.fov) * zu(5, dt); if (Math.abs(cam.fov - s.fov) > .05) { cam.fov = s.fov; cam.updateProjectionMatrix(); }
}
