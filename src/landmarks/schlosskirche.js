// Schlosskirche Wittenberg: Rundturm mit Haube, Schriftband und begehbarer Türmerstube, Langhaus mit Chor, Westgiebel, Dachreiter, Thesentür, Innenraum.
// Bau-Koordinaten: Ursprung Turmmitte, x (u) nach Osten längs des Firsts, z (v) nach Süden. Maße aus LoD2, Bauaufnahme (Grundriss 1:500) und Fotos.
import * as THREE from 'three';
import { mat } from '../gfx/materials.js';
import { Bau, arc, bogen, vorhang, kiel, kreis, flut } from './lib-schloss.js';
import { kirchenBilder, thesenTuer, dachMuster } from './lib-schloss-bilder.js';
import { innenraum, BODEN } from './lib-schloss-innen.js';
import { turmsteigen } from './lib-schloss-turm.js';

const TX = -407.89, TZ = -10.78, W = Math.atan2(10.57, 45.67), CO = Math.cos(W), SI = Math.sin(W), TAU = Math.PI * 2, RAD = Math.PI / 180;
/** Bau -> Welt */
export const welt = (u, v) => [TX + u * CO - v * SI, TZ + u * SI + v * CO];
/** Welt -> Bau */
export const lokal = (x, z) => [(x - TX) * CO + (z - TZ) * SI, -(x - TX) * SI + (z - TZ) * CO];
/** Blickrichtung (heading) für Bau-Richtung (du, dv) */
export const blick = (du, dv) => Math.atan2(-(du * CO - dv * SI), -(du * SI + dv * CO));

const PUTZ = '#e4dfd4', PUTZN = '#cfc5b1', DUNKEL = '#756c5e', DUNKEL2 = '#5f574b', SCHAFT = '#857d6f', MITTEL = '#9f917a', QUADER = '#d6cebf', KUPFER = '#9dbcab', KUPFER2 = '#76998a', KUPFERD = '#4b4a44', R0 = 7.15, UNTEN = 4.6;
const E0 = 1.38, E1 = 18.55, MITTE = (E0 + E1) / 2, FIRST = 38.4, TRAUFE = 27.25, CHOR = [[54.3, E1], [59.5, 13.6], [59.5, 6.33], [54.3, E0]];
export const TUERM = -42 * RAD, GALERIE = 57.9; // Turmtür (Winkel im Bau), Boden der Türmerstube

export default {
  id: 'schlosskirche', x: -383, z: 0, radius: 42,
  *build(ctx) {
    const M = new THREE.Matrix4().set(CO, 0, -SI, TX, 0, 1, 0, 0, SI, 0, CO, TZ, 0, 0, 0, 1), b = new Bau(M), B = yield* kirchenBilder(), root = new THREE.Group(); yield; root.name = 'schlosskirche'; const huelle = new THREE.Group(); huelle.name = 'aussen'; root.add(huelle);
    yield* turm(b, B); yield; yield* langhaus(b, B); yield; yield* westgiebel(b, B); yield; yield* dachreiter(b, B); yield; yield* portal(b, B); yield; yield* anbau(b, B); yield;

    const uF = { value: 0 }, uG = { value: 0 }, F = { u: uF, color: '#ff944c', y0: 8, y1: 78, top: .62, voll: .88 };
    const std = (o) => new THREE.MeshStandardMaterial(o), dt = dachMuster(); yield; dt.repeat.set(1 / 2.4, 1 / 2.4);
    const bild = flut(std({ map: B.tex, roughness: .85, vertexColors: true }), F), glas = std({ map: B.tex, emissiveMap: B.tex, emissive: '#ffb469', emissiveIntensity: 0, roughness: .35, metalness: .1, vertexColors: true });
    const tuer = flut(std({ map: (yield* thesenTuer()), roughness: .5, metalness: .45 }), { ...F, k: .8 }); yield;
    const oben = [], add = function* (k, m, o) { const q = yield* b.meshS(k, m, o); if (q) { huelle.add(q); if (/kupfer|dach|bild|glas|tuer/.test(k)) oben.push(q); } return q; }; // oben: von keiner Stelle im Raum zu sehen, auch nicht durch die offene Nordtür
    yield* add('putz', flut(['plaster', { color: '#ffffff', vertexColors: true }], { ...F, fleck: .5 }), { flood: .5, uv: false }); yield* add('stein', flut(['sandstone', { color: '#ffffff', vertexColors: true, joint: '#6f6350' }], F), { flood: .5, uv: false }); yield;
    yield* add('zier', flut(['sandstone', { color: '#ffffff', vertexColors: true, strength: .2, joint: '#51473a', scale: 1.4 }], F), { flood: .5, uv: false }); yield;
    yield* add('kupfer', flut(['copper', { color: '#ffffff', vertexColors: true }], { ...F, color: '#ffa336', k: .95 }), { flood: .35, uv: false }); yield; yield* add('dach', flut(std({ map: dt, roughness: .55, vertexColors: true }), { ...F, k: .35 }), { flood: .15 });
    yield* add('bild', bild, { flood: .5 }); yield* add('glas', glas); yield* add('tuer', tuer); yield* add('eisen', mat('black', { vertexColors: true, color: '#ffffff', roughness: .6 }), { uv: false });

    yield; const innen = yield* innenraum(Object.assign(b, { welt, lokal }), B, ctx); yield; root.add(innen.group);
    const colliders = [...koerper(ctx, b), ...innen.colliders]; yield; const steigen = yield* turmsteigen(ctx, { welt, blick, TUERM, GALERIE, M }); yield;
    root.add(steigen.group);

    // --- Benutzbares ---
    ctx.innen?.add({ pts: [[-.4, 2.3], [54, 2.3], [58.9, 6.5], [58.9, 13.4], [54, 17.6], [-.4, 17.6]].map(([u, v]) => welt(u, v)), y0: 6.4, y1: 26, hall: 1, hell: 1.12 }); // trocken, dumpf, Hall
    const I = (u, v, o) => { const [x, z] = welt(u, v); return ctx.interact?.add?.({ x, z, ...o }); }, V = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];
    I(...V(TUERM, 8.3), { r: 1.9, y: 7, label: { de: 'Turm besteigen (knapp 300 Stufen)' }, action: () => steigen.hoch() });
    I(0, 0, { r: 3.1, y: GALERIE, label: { de: 'Wieder runter' }, action: () => steigen.runter() });
    let n = 0; const TH = [['1', 'Das ganze Leben der Gläubigen soll Buße sein.'], ['27', 'Menschenlehre predigen die, die sagen: Sobald der Groschen im Kasten klingt, springt die Seele aus dem Fegefeuer.'], ['36', 'Jeder Christ, der ehrlich bereut, hat vollen Erlass, auch ohne Ablassbrief.'], ['43', 'Wer dem Armen gibt oder dem Bedürftigen leiht, tut besser, als wenn er Ablass kauft.'], ['86', 'Warum baut der Papst, reicher als der reichste Crassus, den Petersdom nicht lieber von seinem eigenen Geld?']];
    I(33.7, -.1, { r: 2.4, y: 7, label: { de: 'Thesen lesen' }, action: () => { const t = TH[n++ % TH.length]; ctx.ui.subtitle({ de: `These ${t[0]}` }, { de: `„${t[1]}“` }, 6500); } });
    I(36.4, 13.2, { r: 1.7, y: BODEN, label: { de: 'Grabplatte ansehen' }, action: () => ctx.ui.subtitle({ de: 'Martin Luther' }, { de: 'Hier liegt der Leib von D. Martin Luther, gestorben am 18. Februar 1546 in seiner Vaterstadt Eisleben. „63 Jahre, 2 Monate, 10 Tage“ steht auf der Platte. Nachgerechnet waren es 62 Jahre.' }, 7000) });
    I(36.4, 6.6, { r: 1.7, y: BODEN, label: { de: 'Grabplatte ansehen' }, action: () => ctx.ui.subtitle({ de: 'Philipp Melanchthon' }, { de: 'Er liegt genau gegenüber von Luther. Gestorben am 19. April 1560 in Wittenberg, 63 Jahre alt.' }, 6000) });

    const cam = ctx.camera; let uhrZeit = -1; // acht Zeiger in einem Netz
    const zeiger = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, .04).translate(0, .42, 0), new THREE.MeshStandardMaterial({ color: '#e8cf86', metalness: .6, roughness: .4 }), 8), ZA = [], zm = new THREE.Matrix4(), zr = new THREE.Matrix4();
    for (let i = 0; i < 4; i++) for (const [l, w] of [[.62, .1], [.95, .07]]) { const a = i * Math.PI / 2, [x, z] = welt(43.1 + Math.cos(a) * 1.63, 9.96 + Math.sin(a) * 1.63); ZA.push([new THREE.Matrix4().makeRotationY(-a - W + Math.PI / 2).setPosition(x, 41.75, z), new THREE.Matrix4().makeScale(w, l, 1)]); }
    zeiger.userData.maxDist = 260; zeiger.userData.far = false; zeiger.userData.noShadow = true; zeiger.frustumCulled = false; huelle.add(zeiger);
    // Tief im Kirchenraum sieht man von außen nichts: dann bleibt die Hülle weg (10 Aufrufe, 44.000 Dreiecke). Den Schatten von Schiff und Turm werfen ein paar unsichtbare Flächen mitten in den Mauern, und zwar
    // immer, wenn der Innenraum zu sehen ist: die Hülle selbst wirft nur mit ihren Rückseiten, deshalb schien die Sonne bisher durch Südwand und Dach auf Boden und Nordwand.
    const N0 = E0 + .3, N1 = E1 - .3, CH = [[54.2, N1], [59.2, 13.5], [59.2, 6.43], [54.2, N0]], GR = [[.3, N0], [.3, N1], ...CH], bug = [[.3, MITTE], [54.2, MITTE]], sb = new Bau(M); sb.to('schatten').prism(GR, UNTEN, TRAUFE, { top: false }).lathe([[6.9, UNTEN], [6.9, 62], [.3, 85.5]], 14, { flat: true });
    for (const [a, c] of [[[.3, N0], [54.2, N0]], [[54.2, N1], [.3, N1]]]) sb.quad([a[0], TRAUFE, a[1]], [c[0], TRAUFE, c[1]], [c[0], FIRST - .3, MITTE], [a[0], FIRST - .3, MITTE]); for (let i = 0; i < 3; i++) sb.tri([CH[i][0], TRAUFE, CH[i][1]], [CH[i + 1][0], TRAUFE, CH[i + 1][1]], [bug[1][0], FIRST - .3, MITTE]); sb.tri([.3, TRAUFE, N0], [.3, TRAUFE, N1], [.3, FIRST - .3, MITTE]);
    const wurf = yield* sb.meshS('schatten', new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }), { cast: true, uv: false }); wurf.userData.far = false; wurf.visible = false; root.add(wurf); let fern = false, imRaum = false; // erst ausblenden, wenn die Fern-Fassung aus der Hülle gebaut ist
    return {
      object3d: root, colliders, lodDist: 1000, maxDist: 14000,
      update(dt, c, d) {
        const s = ctx.sky, nacht = s?.night ?? 0; uF.value = nacht * F.voll; glas.emissiveIntensity = nacht * 3.6; uG.value = nacht;
        const h = s?.hour ?? 14; if (Math.abs(h - uhrZeit) > .008) { uhrZeit = h; for (let i = 0; i < 8; i++) zeiger.setMatrixAt(i, zm.copy(ZA[i][0]).multiply(zr.makeRotationZ(-(i % 2 ? h % 1 : h % 12 / 12) * TAU)).multiply(ZA[i][1])); zeiger.instanceMatrix.needsUpdate = true; }
        const [u, v] = lokal(cam.position.x, cam.position.z), y = cam.position.y, drin = u > -1 && u < 61 && v > E0 - .4 && v < 19 && y < 27; innen.group.visible = drin || y < 16 && Math.hypot(u - 9.8, v - 1) < 22 && v < 1.6; if (innen.group.visible) innen.update(dt, nacht, s, u, v); fern ||= !!ctx.landmarks?.list?.find((q) => q.object3d === root)?.far; const tief = fern && drin && v > 3.6 && y > 7.6 && Math.hypot(u - 9.8, v - 1) > 6; huelle.visible = !tief; wurf.visible = innen.group.visible; const raum = fern && drin; if (raum !== imRaum) { imRaum = raum; zeiger.count = raum ? 0 : 8; for (const q of oben) q.visible = !raum; for (const q of huelle.children) { const w = q.userData.wirft ??= q.castShadow; q.castShadow = w && !raum; } }
        steigen.update(dt);
      },
    };
  },
};

// ------------------------------------------------------------------------------------------------ Turm
function* turm(b, B) {
  const F = [[-42, 1.25, 18.9, 21.3], [-42, 1.25, 23.4, 25.8], [137, 1.7, 18.3, 20.9], [-133, 1.3, 23.7, 26.2], [-128, 1.2, 12.2, 14.4], [100, 1.2, 23, 25.4]].map(([a, w, y0, y1]) => ({ a: a * RAD, w, y0, y1 })), S = [[-42, .5, 13.4, 14.1], [-42, .5, 15.6, 16.3], [-72, .5, 10, 10.8], [165, .55, 7.9, 9.1], [159, .55, 7.9, 9.1], [-150, .5, 8.4, 9.4], [60, .5, 13, 13.8]].map(([a, w, y0, y1]) => ({ a: a * RAD, w, y0, y1 }));
  const TU = { a: TUERM, w: 1.7, y0: 6.6, y1: 9.75 };
  b.to('putz', PUTZ).cyl(7.3, UNTEN, 17.6, [...F, ...S, TU].filter((o) => o.y1 < 17.6), { d: .55 }).cyl(7.22, 17.6, 27, F.filter((o) => o.y0 > 17.6), { d: .55 }); yield;
  b.to('stein', DUNKEL).lathe([[7.3, 17.4], [7.5, 17.62], [7.46, 17.78], [7.22, 18.05]], 64).lathe([[7.22, 26.6], [7.52, 26.95], [7.52, 27.25], [R0, 27.75]], 64); yield;
  b.lathe([[7.42, 6.5], [7.42, 6.6], [7.3, 7.2]].reverse().map(([r, y]) => [r, y]).reverse(), 48); // Sockelkante
  // dunkler Schaft
  const D = [[180, 1.5, 41.5, 43.9], [134, 1.5, 46.4, 48.8], [134, 1.4, 28.6, 31], [-137, .7, 35.6, 38], [-62, 1.5, 46.2, 48.6], [-24, 1.5, 40.4, 42.8], [48, 1.4, 45.8, 48.2], [-100, .8, 33, 35]].map(([a, w, y0, y1]) => ({ a: a * RAD, w, y0, y1 }));
  b.col(SCHAFT).cyl(R0, 27.75, 52.6, D, { seg: 64, d: .5 }); yield;
  for (let k = 0; k < 8; k++) b.col(DUNKEL2).ring(R0 * .994, (22.5 + 45 * k) * RAD, () => b.box(-.44, 27.7, -.1, .44, 52.5, .13, 'uoh')); // Lisenen
  for (const o of [...F, ...D, ...S]) { b.ring(o.y0 > 27 ? R0 : 7.24, o.a, () => { const w = o.w, h = o.y1 - o.y0, z = -.05, k = w > 1 ? 2 : 1;
    if (h < 1.3) { b.to('glas', '#5a5f66').quad([-w / 2, o.y0, -.42], [w / 2, o.y0, -.42], [w / 2, o.y1, -.42], [-w / 2, o.y1, -.42], B.glas); return; }
    const A = vorhang(0, w - .24, o.y0 + .14, o.y1 - .62, .5, k), out = [[-w / 2 - .16, o.y0 - .12], [w / 2 + .16, o.y0 - .12], [w / 2 + .16, o.y1 + .02], [w / 4, o.y1 + .2], [0, o.y1 + .02], [-w / 4, o.y1 + .2], [-w / 2 - .16, o.y1 + .02]];
    b.to('stein', o.y0 > 27 ? MITTEL : DUNKEL).poly(out, z + .16, [A]).loft(out, out, z + .16, z - .1, { out: true }).loft(A, A, z + .16, -.3); if (k === 2) b.box(-.07, o.y0, -.3, .07, o.y1 - .5, .05, 'uoh');
    b.to('glas', '#8b949c').poly(A, -.3, [], { rect: [B.glas[0], B.glas[1], B.glas[2], B.glas[1] + (B.glas[3] - B.glas[1]) * .4] }); }); yield; }
  // rundes Treppentürmchen an der Ostseite über dem Kirchendach
  { const a = 14 * RAD, o = { x: 7.55 * Math.cos(a), z: 7.55 * Math.sin(a) }; b.to('stein', SCHAFT).lathe([[.95, 27], [.95, 36.6]], 14, o); b.to('zier', DUNKEL).lathe([[.95, 36.4], [1.12, 36.65], [1.12, 36.9], [1.05, 36.95], [.06, 40.4]], 14, o).lathe([[.95, 32.2], [1.05, 32.35], [.95, 32.6]], 14, o); b.finial(o.x, 40.2, o.z, .7); for (const y of [30.4, 34.2]) for (const w of [-.5, .9]) b.at(o.x, 0, o.z, 0, () => b.ring(.96, a + w, () => b.to('eisen', '#17181a').quad([-.13, y, .01], [.13, y, .01], [.13, y + .8, .01], [-.13, y + .8, .01]))); }
  // Turmtür
  b.ring(7.3, TUERM, () => { const A = bogen(0, 1.45, 6.6, 8.75, .8), o = bogen(0, 1.95, 6.4, 8.75, 1.15); b.to('putz', PUTZ).poly([[-1, 6.5], [1, 6.5], [1, 9.95], [-1, 9.95]], .02, [A]); b.to('stein', MITTEL).poly(o, .1, [A]).loft(o, o, .1, -.06, { out: true }).loft(A, A, .1, -.42); b.to('eisen', '#4b3422').poly(A, -.42); for (let i = -3; i <= 3; i++) b.col('#3a281a').box(i * .2 - .015, 6.6, -.42, i * .2 + .015, 9.3, -.4, 'uoh'); b.col('#1b1b1c').box(-.7, 7.2, -.42, .5, 7.28, -.38, 'uh').box(-.7, 8.4, -.42, .5, 8.48, -.38, 'uh').box(.45, 7.75, -.42, .6, 7.95, -.34, 'h'); b.to('stein', MITTEL).box(-1.1, 6.2, 0, 1.1, 7.02, .75, 'uh'); });
  // Schriftband: Lesen von links nach rechts = Winkel nimmt ab; „FESTE“ steht zum Marktplatz hin (Osten)
  const a0 = B.festeMitte * TAU, n = 96; b.to('bild', '#ffffff'); for (let i = 0; i < n; i++) { const s0 = i / n, s1 = (i + 1) / n, a = a0 - s0 * TAU, c = a0 - s1 * TAU, R = 7.2, Q = i < n / 2 ? B.band1 : B.band2, f = (s) => Q[0] + (Q[2] - Q[0]) * (s * 2 - (i < n / 2 ? 0 : 1)); b.quad([R * Math.cos(a), 53, R * Math.sin(a)], [R * Math.cos(c), 53, R * Math.sin(c)], [R * Math.cos(c), 54.55, R * Math.sin(c)], [R * Math.cos(a), 54.55, R * Math.sin(a)], [f(s0), Q[1], f(s1), Q[3]], [[Math.cos(a), 0, Math.sin(a)], [Math.cos(c), 0, Math.sin(c)], [Math.cos(c), 0, Math.sin(c)], [Math.cos(a), 0, Math.sin(a)]]); } yield;
  b.to('zier', DUNKEL).lathe([[R0, 52.3], [7.42, 52.6], [7.42, 52.85], [7.2, 53]], 64).lathe([[7.2, 54.55], [7.36, 54.62], [7.36, 54.85], [7.55, 54.95], [7.62, 55.2], [7.86, 55.3], [7.95, 55.55], [8.2, 55.65], [8.28, 55.9], [8.24, 55.98]], 64); yield;
  // Brüstung mit Fries, Schräge bis zu den Fenstern
  for (let i = 0; i < 48; i++) { const a = i / 48 * TAU, c = (i + 1) / 48 * TAU, k = i % 6, F = B.fries, u = (q) => F[0] + (F[2] - F[0]) * q / 6; b.to('bild', '#ffffff').quad([8.2 * Math.cos(c), 55.95, 8.2 * Math.sin(c)], [8.2 * Math.cos(a), 55.95, 8.2 * Math.sin(a)], [8.2 * Math.cos(a), 57.05, 8.2 * Math.sin(a)], [8.2 * Math.cos(c), 57.05, 8.2 * Math.sin(c)], [u(k), F[1], u(k + 1), F[3]]); }
  b.to('zier', DUNKEL).lathe([[8.2, 57.02], [8.34, 57.08], [8.34, 57.3], [8.05, 57.42], [8.0, 57.5]], 48); b.to('stein', SCHAFT).lathe([[8.0, 57.5], [7.0, 58.32]], 48);
  yield; yield* krone(b, B); yield; yield* haube(b, B);
}
const AP = 7.05, IN = 6.1, RI = AP / Math.cos(TAU / 16), SW = 2 * AP * Math.tan(TAU / 16), FW = 3.6, FS = 61.2, FH = 2.15, SOHLE = 58.4;
function* krone(b, B) {
  for (let k = 0; k < 8; k++) { const a = k * 45 * RAD, H = SW / 2;
    b.ring(AP, a, () => {
      const A = bogen(0, FW, SOHLE, FS, FH), R = [[-H, 57.2], [H, 57.2], [H, 64.3], [-H, 64.3]], I = [[-H, 57.7], [H, 57.7], [H, 64.6], [-H, 64.6]], zi = IN - AP;
      b.to('stein', DUNKEL).poly(R, 0, [A]); b.to('stein', '#a08f73').poly(I, zi, [A], { back: true }); b.to('stein', MITTEL).loft(A, A, 0, zi); // Mauer mit offenem Fenster
      const P = bogen(0, FW + .5, SOHLE, FS, FH + .3); b.to('zier', DUNKEL).bar(P.slice(1), .24, 0, .2); b.bar(bogen(0, FW - .16, SOHLE, FS, FH - .1).slice(1), .2, -.32, .02, { back: true });
      // Maßwerk: zwei Pfosten, drei Bahnen, darüber Kreise
      b.col(DUNKEL2); for (const x of [-FW / 6, FW / 6]) b.bar([[x, SOHLE], [x, FS + .25]], .17, -.34, -.1, { back: true }); for (const x of [-FW / 3, 0, FW / 3]) b.bar(arc(x, FW / 3, FS - .1, .75, 3), .12, -.32, -.12, { back: true });
      for (const [x, y, r] of [[-.72, FS + .95, .42], [.72, FS + .95, .42], [0, FS + 1.5, .38]]) b.bar(kreis(x, y, r, 8), .11, -.32, -.12, { closed: true, back: true });
      // Wimperg: Kielbogen mit Krabben und Kreuzblume vor der Haube
      const K = kiel(0, FW + 1.3, FS + .1, 5.2, 7); b.col(DUNKEL).bar(K, .3, .1, .42, { back: true }); K.forEach((p, i) => { if (i % 2 && Math.abs(p[0]) > .15) b.crab([p[0], p[1] + .1, .26], [Math.sign(p[0]), 0, 0], .42); }); b.bar([[0, FS + FH + .5], [0, FS + 5.1]], .16, .12, .36, { back: true }); b.bar(kreis(0, FS + 2.95, .42, 8), .12, .14, .34, { closed: true, back: true }); b.fiale(0, FS + 5.1, .26, .3, .3, 2.1, 3);
      // Dachrand der Krone
      b.box(-H, 64.1, -.9, H, 64.5, .16, 'h');
      // Innen: Bank unter dem Fenster
      b.to('stein', '#a08f73').box(-H + .3, 57.88, zi - .02, H - .3, 58.02, zi + .1, 'uh');
    }); yield;
    // Eckpfeiler mit Fiale und Wasserspeier
    b.ring(RI, a + 22.5 * RAD, () => { b.to('stein', DUNKEL).box(-.55, 55.7, -.95, .55, 62.2, .52, 'uh'); b.frustum(0, -.2, 62.2, 62.75, [.55, .72], [.42, .5]); b.to('zier', DUNKEL).box(-.42, 62.7, -.6, .42, 64.9, .3, 'uh'); b.fiale(0, 64.9, -.12, .72, .7, 3.1, 5); for (const s of [-1, 1]) b.fiale(s * .42, 62.4, .3, .3, .7, 1.5, 2);
      b.box(-.42, 54.7, -.4, .42, 55.7, .42, 'h'); b.frustum(0, .05, 53.9, 54.7, [.12, .1], [.42, .37]); b.col(KUPFERD).in(new THREE.Matrix4().makeRotationX(.1).setPosition(0, 55.6, .4), () => { b.quad([-.13, -.13, 1.5], [.13, -.13, 1.5], [.13, .15, 1.5], [-.13, .15, 1.5]); b.box(-.16, -.15, 0, .16, .15, 1.15, 'hu'); b.box(-.2, -.1, 1.1, .2, .26, 1.55, 'h'); b.box(-.09, -.15, 1.5, .09, .02, 1.85, 'h'); }); });
  yield; } yield;
  // Türmerstube: Boden, Decke, Treppenkopf in der Mitte mit Glocke darüber
  const E = Array.from({ length: 8 }, (_, i) => [IN / Math.cos(TAU / 16) * Math.cos((i + .5) * TAU / 8), IN / Math.cos(TAU / 16) * Math.sin((i + .5) * TAU / 8)]);
  b.to('stein', '#8f8370').prism(E, 57.5, GALERIE, { side: false }); b.to('eisen', '#5b4128').prism(E, 64.5, 64.6, { side: false, top: false, bottom: true }); for (let i = 0; i < 4; i++) b.at(0, 0, 0, i * Math.PI / 4, () => b.box(-6, 64.15, -.16, 6, 64.5, .16, 'o'));
  b.to('stein', '#b09e80').lathe([[1.55, GALERIE], [1.55, 60.4], [1.7, 60.5], [1.7, 60.75], [0, 61.5]], 16); b.ring(1.55, 0, () => { const A = bogen(0, .95, GALERIE, 59.6, .5); b.to('eisen', '#6b4a2a').poly(A, .05); b.to('zier', MITTEL).bar(A.slice(1), .16, 0, .12); });
  b.to('kupfer', '#6d5c34').dome([[1.05, 61.75], [.98, 61.9], [.78, 62.3], [.62, 62.9], [.55, 63.2], [.3, 63.4], [0, 63.42]], 18).dome([[1.05, 61.75], [.7, 62.3], [.5, 63], [0, 63.2]], 18, { flip: true });
}
function* haube(b, B) {
  const P = [[6.35, 64.2], [6.3, 65], [6.1, 66.2], [5.75, 67.5], [5.2, 68.9], [4.5, 70.2], [3.65, 71.4], [2.75, 72.4], [2.05, 73.1], [1.62, 73.6]];
  b.to('kupfer', KUPFER).dome(P, 32, { a0: TAU / 16 }); yield; // Rippen mit Krabben auf den Ecken, Kaffgesims
  for (let k = 0; k < 8; k++) { const a = (22.5 + 45 * k) * RAD, c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < P.length - 1; i++) { const [r0, y0] = P[i], [r1, y1] = P[i + 1], w = .13, e = .16; const q = (r, y, t, o) => [(r + o) * c - s * t, y + o * .4, (r + o) * s + c * t]; b.col(KUPFER2); b.quad(q(r0, y0, w, e), q(r0, y0, -w, e), q(r1, y1, -w, e), q(r1, y1, w, e)); b.quad(q(r0, y0, -w, e), q(r0, y0, -w, -.05), q(r1, y1, -w, -.05), q(r1, y1, -w, e)); b.quad(q(r0, y0, w, -.05), q(r0, y0, w, e), q(r1, y1, w, e), q(r1, y1, w, -.05)); if (i > 1) b.crab([(r0 + e) * c, y0 + .2, (r0 + e) * s], [c, 0, s], .34); }
    // kleine Dachgauben in den Achsen
    b.ring(4.55, k * 45 * RAD, () => { b.col(KUPFERD).box(-.36, 69.6, -.9, .36, 70.5, .28, 'uh'); b.col(KUPFER); const g = [[-.52, 70.4], [.52, 70.4], [0, 71.7]]; b.poly(g, .36); b.loft(g, g, .36, -1.4, { out: true }); b.fiale(0, 71.3, .2, .16, .15, .8, 2); b.to('eisen', '#0d0d0e').poly([[-.2, 69.75], [.2, 69.75], [.2, 70.3], [0, 70.6], [-.2, 70.3]], .3); b.to('kupfer'); }); if (k % 2 === 1) yield; } yield;
  // Laterne
  b.to('kupfer', KUPFER2); const o = { a0: TAU / 16, a1: TAU / 16 + TAU, flat: true }; b.lathe([[1.7, 73.4], [1.95, 73.6], [1.95, 73.8], [1.62, 74], [1.62, 75], [1.85, 75.15], [1.85, 75.35], [0, 75.4]], 8, o); for (let i = 0; i < 8; i++) b.ring(1.62 * Math.cos(TAU / 16), i * TAU / 8, () => { b.col(KUPFER).bar([[-.5, 74.1], [.5, 74.9]], .1, 0, .06).bar([[-.5, 74.9], [.5, 74.1]], .1, 0, .06); });
  b.col(KUPFERD).lathe([[.62, 75.3], [.62, 78.2]], 8, o); yield; for (let i = 0; i < 8; i++) { const a = (i + .5) * TAU / 8, c = Math.cos(a), s = Math.sin(a); b.col(i % 2 ? KUPFER : KUPFER2).fiale(1.42 * c, 75.35, 1.42 * s, .24, 1.9, 1.75, 3); b.ring(1.42 * Math.cos(TAU / 16), i * TAU / 8, () => { b.col(KUPFER).bar(kiel(0, 1.02, 77, 1.5, 3), .11, -.06, .06, { back: true }); }); if (i % 4 === 3) yield; } yield;
  b.col(KUPFER).lathe([[1.2, 77.5], [1.3, 77.7], [1.05, 78]], 8, o).helm(1.05, 78, .1, 91.7, 15, { s: .34 }); b.finial(0, 91.4, 0, .7);
  b.to('eisen', '#7d7350'); b.box(-.05, 91.9, -.05, .05, 94.8, .05).box(-.62, 93.65, -.05, .62, 93.75, .05).box(-.05, 93.65, -.62, .05, 93.75, .62).dome([[0, 92.65], [.24, 92.85], [.24, 93], [0, 93.2]], 8); yield; for (const [x, y, z] of [[.66, 93.7, 0], [-.66, 93.7, 0], [0, 93.7, .66], [0, 93.7, -.66], [0, 94.75, 0]]) b.dome([[0, y - .11], [.11, y], [0, y + .11]], 5, { x, z });
}

// ------------------------------------------------------------------------------------------------ Langhaus und Chor
/** Fenster in einer Wand bei x: o = {w, sohle, m0, m1 (Blendfeld), ys (Kämpfer), h (Stich), n (Bahnen)}; gibt den Umriss des Lochs */
const loch = (x, o) => bogen(x, o.w + .5, o.sohle, o.ys, o.h + .25, 7);
function fenster(b, B, x, o, farbe = MITTEL) {
  const L = loch(x, o), I = bogen(x, o.w, o.sohle + .35, o.ys, o.h, 7), z = -.62, T = z + .05; b.to('stein', farbe);
  const A = bogen(x, o.w + 1.05, o.sohle - .28, o.ys, o.h + .55, 7); b.poly(A, .05, [L]); b.loft(A, A, .05, -.02, { out: true }); // Gewände
  b.to('zier', farbe).loft(L, I, .05, z); b.bar(bogen(x, o.w + .22, o.sohle + .2, o.ys, o.h + .12, 7).slice(1), .1, -.34, -.24);
  const G = B.glas, y0 = o.sohle + .35, top = o.ys + o.h, uv = (y) => G[1] + (G[3] - G[1]) * (y - y0) / (top - y0), b2 = o.w / 2, n = o.n ?? 3, step = o.w / n;
  if (o.m0) { // untere Lichter mit Vorhangbogen, Blendfeld mit Kielbogen, obere Lichter
    b.to('glas', '#a9a9a6').quad([x - b2, y0, z], [x + b2, y0, z], [x + b2, o.m0, z], [x - b2, o.m0, z], [G[0], uv(y0), G[2], uv(o.m0)]); b.poly([[x - b2, o.m1], [x + b2, o.m1], ...arc(x, o.w, o.ys, o.h, 7)], z, [], { rect: [G[0], uv(o.m1), G[2], G[3]] });
    b.to('stein', farbe); const V = vorhang(x, o.w, y0, o.m0 - 1.15, 1, 1), e = b2 + .22; b.poly([[x + b2, o.m0 - 1.15], [x + e, o.m0 - 1.15], [x + e, o.m1], [x - e, o.m1], [x - e, o.m0 - 1.15], ...V.slice(2).reverse()], z + .1);
    b.to('zier', farbe).bar(V.slice(2), .14, z, z + .24); b.box(x - b2, o.m1 - .16, z, x + b2, o.m1 + .1, z + .34, 'h'); b.bar([[x - b2 * .5, o.m1 - .1], [x - b2 * .2, o.m1 - .8], [x, o.m0 - .1]], .15, z + .1, z + .22).bar([[x + b2 * .5, o.m1 - .1], [x + b2 * .2, o.m1 - .8], [x, o.m0 - .1]], .15, z + .1, z + .22);
  } else b.to('glas', '#a9a9a6').poly(I, z, [], { rect: G });
  b.to('zier', farbe); for (let i = 1; i < n; i++) { const X = x - b2 + i * step; b.bar([[X, y0], [X, o.ys + .1]], .13, z, T + .2); }
  for (let i = 0; i < n; i++) b.bar(arc(x - b2 + (i + .5) * step, step, o.ys - .55, step * .72, 3), .1, z, T + .16);
  // Fischblasen und Kreis im Couronnement
  const H = o.h, q = o.w * .23; if (o.w > 1.8) { b.bar(kreis(x - q, o.ys + H * .3, q * .82, 8), .1, z, T + .16, { closed: true }).bar(kreis(x + q, o.ys + H * .3, q * .82, 8), .1, z, T + .16, { closed: true }).bar(kreis(x, o.ys + H * .66, q * .62, 8), .1, z, T + .16, { closed: true }); }
  b.bar(I.slice(1), .16, z, T + .18);
}
const FN = { w: 2.35, sohle: 9.95, m0: 14.2, m1: 15.7, ys: 21.7, h: 2.6 }, FS2 = { w: 1.55, sohle: 10.4, ys: 21.8, h: 1.7, n: 2 }, FC = { w: 3.05, sohle: 9.5, m0: 14.2, m1: 15.6, ys: 21.3, h: 3, n: 4 };
export const FENSTER = { N: [[50.9, FN], [42.75, FN], [33.7, { ...FN, sohle: 12.5, m0: 14.6 }], [24.5, FN], [15.4, FS2]], S: [[33, { ...FS2, sohle: 9.6, ys: 20.4 }], [42.5, { ...FN, sohle: 15.2, m0: 0 }], [51.1, FN]], C: FC };
function* langhaus(b, B) {
  const N0 = [54.3, E0], N1 = [6.6, E0]; // Nordwand, von außen links = Osten
  yield* b.wallS(N0, N1, function* (l) { const X = (u) => 54.3 - u, H = FENSTER.N.map(([u, o]) => loch(X(u), o)), T = bogen(X(33.7), 4.3, UNTEN + .05, 9.6, 2.3, 7), K = bogen(X(9.8), 1.75, 6.5, 9.35, .95, 5), Z = [[21.6, 11.2], [21.9, 14.8], [21.9, 19.8]].map(([u, y]) => [[X(u) - .22, y], [X(u) + .22, y], [X(u) + .22, y + .8], [X(u) - .22, y + .8]]);
    b.to('putz', PUTZN).poly([[0, UNTEN], [l, UNTEN], [l, 26.4], [0, 26.4]], 0, [...H, T, K, ...Z]); yield; for (const [u, o] of FENSTER.N) { fenster(b, B, X(u), o, MITTEL); yield; } yield; for (const z of Z) { b.to('stein', MITTEL).loft(z, z, 0, -.4); b.to('eisen', '#0d0f12').poly(z, -.4); }
    const k = bogen(X(9.8), 2.35, 6.3, 9.35, 1.3, 5); b.to('stein', MITTEL).poly(k, .08, [K]).loft(k, k, .08, 0, { out: true }).loft(K, K, .08, -1.95); }); yield; // kleine Nordtür (offen)
  yield* b.wallS([31.2, E1], CHOR[0], function* (l) { const X = (u) => u - 31.2; b.to('putz', PUTZN).poly([[0, UNTEN], [l, UNTEN], [l, 26.4], [0, 26.4]], 0, FENSTER.S.map(([u, o]) => loch(X(u), o))); FENSTER.S.forEach(([u, o]) => fenster(b, B, X(u), o)); }); yield; b.wall([1.1, E1], [31.2, E1], (l) => b.to('putz', PUTZN).quad([0, UNTEN, 0], [l, UNTEN, 0], [l, 26.4, 0], [0, 26.4, 0]));
  for (let i = 0; i < 3; i++) { b.wall(CHOR[i], CHOR[i + 1], (l) => { b.to('putz', PUTZN).poly([[0, UNTEN], [l, UNTEN], [l, 26.4], [0, 26.4]], 0, [loch(l / 2, FC)]); fenster(b, B, l / 2, FC); }); yield; }
  // Sockel mit Schräge an Chor und Süden, Traufgesims, Rinne
  const S = [[31.2, E1], ...CHOR, [51, E0]]; b.to('stein', '#b9ae9b').gesims(S, [[.32, UNTEN], [.32, 8.95], [.4, 9], [.4, 9.12], [0, 9.42]]); const T = [[1.1, E1], ...CHOR, [6.6, E0]]; b.to('zier', '#b7a68a').gesims(T, [[0, 25.95], [.1, 26.05], [.16, 26.3], [.3, 26.5], [.34, 26.75], [.52, 26.95], [.52, 27.12], [0, 27.2]]); yield; b.to('eisen', '#3a3531').gesims(T, [[.5, 27.05], [.7, 27.08], [.74, 27.28], [.5, 27.3]]);
  for (const [u, v, n] of [[54.6, .95, 0], [20.4 + 9.2, E0 - .1, 0], [47.9, E0 - .1, 0]]) b.box(u - .07, UNTEN, v - .07, u + .07, 27, v + .07); for (const u of [49, 36.4]) b.box(u - .07, 8, E1 + .02, u + .07, 27, E1 + .16);
  // Strebepfeiler Nord: Eckquader dunkel, dazwischen Putz
  for (const u of [47.45, 38.25, 29.1, 20]) { b.wall([u + 1, E0], [u - 1, E0], () => strebe(b, 1, true)); yield; } const EC = (p, d) => { const a = Math.hypot(...d); return [p, [d[0] / a, d[1] / a]]; };
  for (const [p, d, q] of [[...EC(CHOR[3], [.38, -.925]), true], [...EC(CHOR[2], [.93, -.37]), false], [...EC(CHOR[1], [.93, .37]), false], [...EC(CHOR[0], [.38, .925]), false]]) { const t = [d[1], -d[0]], o = [p[0] - d[0] * .55, p[1] - d[1] * .55]; b.wall([o[0] - t[0], o[1] - t[1]], [o[0] + t[0], o[1] + t[1]], () => strebe(b, 1, q, .55)); } yield;
  b.wall([46.3, E1], [48.3, E1], () => strebe(b, 1, false)); b.wall([36.9, E1], [38.9, E1], () => strebe(b, 1, false, 0, 14.4)); // Süd
  b.to('putz', PUTZN).box(34.8, 8, E1, 36.9, 18.75, 20.36, 'uh'); b.to('zier', MITTEL).quad([34.7, 18.7, 20.5], [36.95, 18.7, 20.5], [36.95, 20.5, E1], [34.7, 20.5, E1]).tri([34.7, 18.7, 20.5], [34.7, 20.5, E1], [34.7, 18.7, E1]); b.to('glas', '#667').quad([35.6, 15.6, 20.38], [36.1, 15.6, 20.38], [36.1, 16.7, 20.38], [35.6, 16.7, 20.38], B.glas);
  // verwitterte Grabplatten rings um den Chor
  const platte = (x, w, h, c) => { b.to('stein', c).box(x - w / 2, 7, .3, x + w / 2, 7.75 + h, .5, 'uh'); b.to('zier', DUNKEL2).bar([[x - w / 2 + .1, 7.9], [x + w / 2 - .1, 7.9], [x + w / 2 - .1, 7.62 + h], [x - w / 2 + .1, 7.62 + h]], .07, .5, .54, { closed: true }); b.bar([[x, 8.1], [x, 7.4 + h]], .12, .5, .53).bar([[x - w * .22, 7.05 + h], [x + w * .22, 7.05 + h]], .12, .5, .53); };
  for (let i = 0; i < 3; i++) b.wall(CHOR[i], CHOR[i + 1], (l) => { for (const [d, h, c] of [[-1.5, 2, '#7d715f'], [-.4, 1.75, '#6c6253'], [.75, 2.05, '#8a7d69'], [1.7, 1.6, '#6f6555']]) if (Math.abs(d) < l / 2 - 1.3) platte(l / 2 + d, .95, h, c); }); yield; b.wall([48.6, E1], [54, E1], () => { platte(1.5, 1, 2, '#7a6e5c'); platte(2.8, .95, 1.8, '#887b67'); }); b.wall([53, E0], [48.8, E0], () => { platte(1.2, 1, 1.9, '#6f6555'); platte(2.5, 1, 2.05, '#7d715f'); });
  yield* dach(b);
}
/** Strebepfeiler im Wandrahmen, x 0..2; q = dunkle Eckquader mit Putz; e = Ansatz hinter der Ecke; y0 = Fuß */
function strebe(b, s, q, e = 0, y0 = UNTEN) {
  const c = q ? DUNKEL : QUADER, c2 = q ? DUNKEL2 : MITTEL, S = [[UNTEN, 12.3, 2.12, -.12], [12.3, 19.6, 1.85, .04], [19.6, 23.7, 1.45, .06]]; // y0, y1, Tiefe, Einzug
  for (const [a, y1, t, r] of S) { const ya = Math.max(a, y0); if (ya >= y1) continue; const x0 = r, x1 = 2 - r, T = t + e;
    if (!q) { b.to('stein', a < 9 ? '#b9ae9b' : c).box(x0, ya, 0, x1, y1, T, 'uho'); if (a < 9 && y0 < 6) b.col(MITTEL).box(x0 - .03, 9.4, 0, x1 + .03, y1, T + .03, 'uho'); }
    else { b.to('stein', c).quad([x0, ya, T], [x1, ya, T], [x1, y1, T], [x0, y1, T]); const n = Math.round((y1 - ya) / .62), h = (y1 - ya) / n; for (let i = 0; i < n; i++) { const y = ya + i * h, k = i % 2 ? .95 : .52, z = T - k; for (const sd of [0, 1]) { const X = sd ? x1 : x0, Q = (za, zb, m, cc) => { b.to(m, cc); sd ? b.quad([X, y, zb], [X, y, za], [X, y + h, za], [X, y + h, zb]) : b.quad([X, y, za], [X, y, zb], [X, y + h, zb], [X, y + h, za]); }; Q(z, T, 'stein', i % 3 ? c : c2); if (z > 0) Q(0, z, 'putz', PUTZN); } } }
    const next = S[S.findIndex((w) => w[0] === a) + 1], tn = (next ? next[2] : 0) + e, dy = next ? .55 : 2.1; // Wasserschlag
    b.to('zier', c2).quad([x0 - .1, y1 - .12, T + .14], [x1 + .1, y1 - .12, T + .14], [x1 + .1, y1 + .1, T + .14], [x0 - .1, y1 + .1, T + .14]).quad([x0 - .1, y1 + .1, T + .14], [x1 + .1, y1 + .1, T + .14], [x1 + .1, y1 + dy, tn], [x0 - .1, y1 + dy, tn]).quad([x0 - .1, y1 - .12, 0], [x1 + .1, y1 - .12, 0], [x1 + .1, y1 - .12, T + .14], [x0 - .1, y1 - .12, T + .14]);
    for (const sd of [0, 1]) { const X = sd ? x1 + .1 : x0 - .1, p = [[X, y1 - .12, 0], [X, y1 - .12, T + .14], [X, y1 + .1, T + .14], [X, y1 + dy, tn], [X, y1 + dy, 0]]; const nn = [sd ? 1 : -1, 0, 0]; b.tri(p[0], p[1], p[2], null, [nn, nn, nn]).tri(p[0], p[2], p[3], null, [nn, nn, nn]).tri(p[0], p[3], p[4], null, [nn, nn, nn]); }
  }
}
const O = .62, ye = TRAUFE - .1, RA = [1.9, FIRST, MITTE], RE = [50.9, FIRST, MITTE];
const dachY = (v) => FIRST - Math.abs(v - MITTE) * (FIRST - ye) / ((E1 - E0) / 2 + O);
function* dach(b) {
  const Sx = 54.56, A = [1.9, ye, E1 + O], Bq = [Sx, ye, E1 + O], Cq = [60.12, ye, 13.87], Dq = [60.12, ye, 6.06], Eq = [Sx, ye, E0 - O], Fq = [1.9, ye, E0 - O];
  b.to('dach', '#c9bcbc').quad(A, Bq, RE, RA).tri(Bq, Cq, RE).tri(Cq, Dq, RE).tri(Dq, Eq, RE).quad(Eq, Fq, RA, RE);
  // First und Grate, Knauf
  b.to('eisen', '#3d211c').box(1.9, FIRST - .1, MITTE - .14, 50.9, FIRST + .12, MITTE + .14); for (const p of [Bq, Cq, Dq, Eq]) { const d = [p[0] - RE[0], p[1] - RE[1], p[2] - RE[2]], l = Math.hypot(d[0], d[2]), t = [-d[2] / l * .13, 0, d[0] / l * .13], u = .1; b.quad([p[0] + t[0], p[1] + u, p[2] + t[2]], [p[0] - t[0], p[1] + u, p[2] - t[2]], [RE[0] - t[0], RE[1] + u, RE[2] - t[2]], [RE[0] + t[0], RE[1] + u, RE[2] + t[2]]); b.quad([p[0] - t[0], p[1] + u, p[2] - t[2]], [p[0] + t[0], p[1] + u, p[2] + t[2]], [RE[0] + t[0], RE[1] + u, RE[2] + t[2]], [RE[0] - t[0], RE[1] + u, RE[2] - t[2]]); }
  b.to('kupfer', KUPFER).lathe([[.3, FIRST], [.12, FIRST + .5], [.12, FIRST + .9], [.34, FIRST + 1.15], [.3, FIRST + 1.4], [.42, FIRST + 1.6], [0, FIRST + 1.7]], 10, { x: 50.9, z: MITTE });
  const gaube = (u, v, ry) => b.at(u, dachY(v), v, ry, () => { b.to('eisen', '#22211f').quad([-.34, -.2, .32], [.34, -.2, .32], [.34, .75, .32], [-.34, .75, .32]); b.to('kupfer', KUPFER2).box(-.46, -.9, -1.1, -.34, .8, .34, 'u').box(.34, -.9, -1.1, .46, .8, .34, 'u').box(-.46, -.35, -1, .46, -.15, .38, 'u'); b.col(KUPFER).frustum(0, -.1, .75, 1.35, [.62, .72], .2).frustum(0, -.1, 1.35, 2.7, .2, .03); b.dome([[0, 2.6], [.14, 2.72], [.14, 2.82], [0, 2.92]], 6, { z: -.1 }); b.col(KUPFERD).quad([-.5, 1, -.5], [-.5, .75, -1.9], [.5, .75, -1.9], [.5, 1, -.5]); });
  for (const u of [15.4, 24.6, 33.9, 43.1, 51.2]) gaube(u, 3.8, Math.PI); for (const u of [15.4, 24.4, 33.6, 42.6]) gaube(u, 15.9, 0); yield; b.at(56.6, 0, MITTE, 0, () => 0); b.in(new THREE.Matrix4(), () => { const u = 56.9, y = FIRST - (u - 50.9) / (60.12 - 50.9) * (FIRST - ye); b.at(u, y, MITTE, Math.PI / 2, () => { b.to('eisen', '#22211f').quad([-.34, -.2, .32], [.34, -.2, .32], [.34, .75, .32], [-.34, .75, .32]); b.to('kupfer', KUPFER2).box(-.46, -.9, -1.1, -.34, .8, .34, 'u').box(.34, -.9, -1.1, .46, .8, .34, 'u'); b.col(KUPFER).frustum(0, -.1, .75, 1.35, [.62, .72], .2).frustum(0, -.1, 1.35, 2.7, .2, .03); }); });
}

// ------------------------------------------------------------------------------------------------ Westgiebel mit Fialen und Treppentürmchen
function* westgiebel(b, B) {
  const L = E1 - E0, m = L / 2, y0 = 27.3;
  yield* b.wallS([1.1, E0], [1.1, E1], function* () {
    const s = 11 - E0, F = { w: 1.5, sohle: 15.2, ys: 23.5, h: 1.6, n: 2 }, T = vorhang(s, .9, 6.8, 8.5, .55), K = kreis(s, 11.6, .92, 14);
    b.to('putz', PUTZ).poly([[0, UNTEN], [L, UNTEN], [L, y0], [0, y0]], 0, [loch(s, F), T, K]); fenster(b, B, s, F, DUNKEL); yield; b.to('stein', DUNKEL).loft(T, T, .02, -.4).bar(T.slice(1), .22, 0, .08).loft(K, K, .02, -.45).bar(kreis(s, 11.6, 1.02, 14), .24, 0, .09, { closed: true }); b.to('eisen', '#2f2118').poly(T, -.4); b.to('bild', '#ffffff').poly(K, -.45, [], { rect: B.rosette });
    const G = [[0, y0], [L, y0], [L, y0 + .7], [m, y0 + .7 + m * 1.297], [0, y0 + .7]]; b.to('stein', DUNKEL).slab(G, -.85, .02); b.gesims([[0, 0], [L, 0]], [[0, y0 - .25], [.3, y0], [.3, y0 + .2], [0, y0 + .45]]); // Gesims in der Wandebene
    for (const x of [6.6, 9.4]) { const q = [[x, 31.4], [x + .7, 31.4], [x + .7, 32.5], [x, 32.5]]; b.to('zier', MITTEL).bar(q, .16, 0, .1, { closed: true }); b.to('eisen', '#14161a').poly(q, .04); }
    // Fialenpfeiler und durchbrochenes Maßwerk dazwischen
    const P = [L - .3, L - 3.05, L - 5.8, m, 5.75], D = (x) => y0 + .7 + (m - Math.abs(x - m)) * 1.297; P.forEach((x, i) => { b.to('stein', DUNKEL2).box(x - .3, y0 - .5, -.75, x + .3, D(x) + 3.2 - (i === 0 ? .2 : 0), .28, 'u'); b.to('zier', DUNKEL2).fiale(x, D(x) + 3, -.24, .62, .8, 3, 5); b.frustum(x, .1, y0 - 1.1, y0 - .5, [.05, .05], [.3, .2]); }); yield;
    for (let i = 0; i < 4; i++) { const a = P[i], c = P[i + 1], x = (a + c) / 2, w = Math.abs(a - c) - .6, lo = Math.min(D(a), D(c)), hi = Math.max(D(a), D(c)), ys = (lo + hi) / 2 + 1.75; b.to('zier', DUNKEL2); b.bar(arc(x, w, ys, w * .55, 5), .2, -.45, -.05, { back: true }); for (const k of [-1, 0, 1]) { const X = x + k * w / 4; b.bar([[X, D(X) - .1], [X, ys + (k ? .45 : .95)]], .12, -.35, -.12, { back: true }); } b.bar(kreis(x - w * .2, ys + .55, .26, 6), .09, -.35, -.12, { closed: true, back: true }).bar(kreis(x + w * .2, ys + .55, .26, 6), .09, -.35, -.12, { closed: true, back: true }); b.bar(kiel(x, w * .9, ys + w * .25, w * .75, 3), .14, -.42, -.08, { back: true }); b.fiale(x, ys + w * .95, -.25, .2, .2, .9, 2); yield; }
  }); yield;
  // achteckiges Treppentürmchen zwischen Turm und Giebel
  const o = { x: .1, z: 8.35, a0: TAU / 16, a1: TAU / 16 + TAU, flat: true }; b.to('putz', PUTZ).lathe([[1.75, UNTEN], [1.75, 30]], 8, o); b.to('stein', DUNKEL).lathe([[1.75, 29.8], [2.0, 30.1], [2.0, 30.35], [1.9, 30.4]], 8, o).lathe([[1.95, 30.35], [.12, 34.6]], 8, o); b.finial(.1, 34.4, 8.35, .8);
  b.at(.1, 0, 8.35, 0, () => { for (const a of [180, 135]) for (const y of [8.2, 12.6, 17.2, 21.8, 26.2]) b.ring(1.75 * Math.cos(TAU / 16), a * RAD, () => { b.to('eisen', '#17181a').quad([-.16, y, .01], [.16, y, .01], [.16, y + .8, .01], [-.16, y + .8, .01]); b.to('zier', MITTEL).bar([[-.2, y - .04], [.2, y - .04], [.2, y + .84], [-.2, y + .84]], .08, 0, .05, { closed: true }); }); });
}

// ------------------------------------------------------------------------------------------------ Dachreiter mit Uhr
function* dachreiter(b, B) {
  yield* b.atS(43.1, 0, MITTE, 0, function* () {
    b.to('kupfer', '#6f9686').box(-1.72, 34.5, -1.72, 1.72, 39.7, 1.72, 'uo'); b.col('#4a3b36').box(-1.86, 39.6, -1.86, 1.86, 39.95, 1.86, '');
    for (let i = 0; i < 4; i++) { b.at(0, 0, 0, i * Math.PI / 2, () => { b.to('kupfer', '#54453f'); for (const x of [-.6, .6]) b.box(x - .05, 34.6, 1.7, x + .05, 39.6, 1.77, 'uh'); b.box(-1.75, 38.2, 1.7, 1.75, 38.35, 1.78, 'uh'); b.col(KUPFERD).quad([-1.45, 39.9, 1.45], [1.45, 39.9, 1.45], [1.45, 43.3, 1.45], [-1.45, 43.3, 1.45]);
      b.to('bild', '#ffffff').poly(kreis(0, 41.75, 1.22, 18), 1.52, [], { rect: B.uhr }); b.to('kupfer', KUPFER).bar(kreis(0, 41.75, 1.3, 14), .16, 1.44, 1.62, { closed: true }); b.bar(kiel(0, 2.95, 41.6, 3.9, 6), .2, 1.4, 1.68, { back: true }); for (const s of [-1, 1]) { b.crab([s * 1.1, 43.4, 1.55], [s, 0, 0], .34); b.crab([s * .6, 44.2, 1.55], [s, 0, 0], .32); } b.fiale(0, 45.3, 1.5, .24, .2, 1.1, 2); b.bar([[-1.4, 43.4], [1.4, 43.4]], .14, 1.3, 1.5, { back: true }); for (const x of [-1, -.5, .5, 1]) b.bar([[x, 43.4], [x, 44.4]], .09, 1.3, 1.45, { back: true }); b.bar([[-1.4, 44.4], [1.4, 44.4]], .12, 1.28, 1.5, { back: true }); }); yield; }
    for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { b.to('kupfer', '#5a4a44').box(i * 1.6 - .2, 39.9, j * 1.6 - .2, i * 1.6 + .2, 44.8, j * 1.6 + .2, 'u'); b.col(KUPFER).fiale(i * 1.6, 44.8, j * 1.6, .36, 1.5, 2.3, 4); b.ring(2.3, Math.atan2(j, i), () => b.col(KUPFER2).box(-.09, 43.6, 0, .09, 43.8, 1.15, 'h').box(-.13, 43.6, 1, .13, 43.95, 1.45, 'h')); b.bar([[0, 0], [0, 0.01]], .01, 0, .01); }
    const o = { a0: TAU / 16, a1: TAU / 16 + TAU, flat: true }; b.col(KUPFERD).lathe([[.62, 43.3], [.62, 49]], 8, o); yield; for (let i = 0; i < 8; i++) { const a = (i + .5) * TAU / 8; b.col(i % 2 ? '#5a4a44' : KUPFER2).fiale(1.2 * Math.cos(a), 43.4, 1.2 * Math.sin(a), .22, 5, 1.9, 4); b.ring(1.2 * Math.cos(TAU / 16), i * TAU / 8, () => { b.col(KUPFER).bar(kiel(0, .86, 47.4, 1.7, 3), .12, -.07, .07, { back: true }).bar(arc(0, .8, 45.6, .5, 2), .1, -.05, .05, { back: true }); }); if (i % 3 === 2) yield; } yield;
    b.col(KUPFER).lathe([[1.05, 48.4], [1.2, 48.7], [.98, 49]], 8, o).helm(.98, 49, .07, 60.4, 16, { s: .27 }); b.finial(0, 60.1, 0, .55); b.to('eisen', '#7d7350').box(-.035, 60.4, -.035, .035, 62.5, .035).box(.05, 61.7, -.02, .75, 62.15, .02).dome([[0, 61], [.2, 61.18], [0, 61.36]], 7);
  });
}

// ------------------------------------------------------------------------------------------------ Thesentür
function* portal(b, B) {
  yield* b.wallS([36, E0], [31.4, E0], function* (l) { const x = l / 2, y = 7.02, D = bogen(x, 2.44, y, 10.62, 1.5, 7), S = (w, h, ys = 10.35) => bogen(x, w, UNTEN + .05, ys, h, 7);
    b.to('stein', '#c2b7a2'); const A = [S(4.3, 2.3, 9.6), S(3.75, 2.25, 10.1), S(3.7, 2.2, 10.1), S(3.15, 1.95, 10.4), S(3.1, 1.9, 10.4), bogen(x, 2.44, UNTEN + .05, 10.62, 1.5, 7)], Z = [.24, -.02, -.2, -.42, -.55, -.85]; for (let i = 0; i < 5; i++) b.loft(A[i], A[i + 1], Z[i], Z[i + 1]); b.to('zier', '#a99c86').bar(S(3.95, 2.28, 9.9).slice(1), .16, -.02, .2).bar(S(3.38, 2.05, 10.28).slice(1), .14, -.35, -.2).bar(S(2.75, 1.7, 10.5).slice(1), .13, -.72, -.55);
    const R = [[x - 2.3, UNTEN], [x + 2.3, UNTEN], [x + 2.3, 12.35], [x - 2.3, 12.35]]; b.to('stein', '#b8ac96').poly(R, .24, [S(4.3, 2.3, 9.6)]); b.loft(R, R, .24, 0, { out: true }); b.box(x - 2.45, UNTEN, 0, x - 2.05, 7.7, .4, 'uh').box(x + 2.05, UNTEN, 0, x + 2.45, 7.7, .4, 'uh'); for (const s of [-1, 1]) b.to('zier', '#a99c86').box(x + s * 2.18 - .08, 7.6, .2, x + s * 2.18 + .08, 12.3, .34, 'uh');
    b.to('bild', '#ffffff'); for (const s of [-1, 1]) { const X = x + s * 1.62; b.quad([X - .5, 11.45, .27], [X + .5, 11.45, .27], [X + .5, 12.15, .27], [X - .5, 12.15, .27], B.gold); } yield;
    // Türblatt, Sturz mit Inschrift, Bogenfeld
    b.to('tuer', '#ffffff').quad([x - 1.22, y, -.84], [x + 1.22, y, -.84], [x + 1.22, 10.14, -.84], [x - 1.22, 10.14, -.84], [0, 0, 1, 1]); b.to('bild').quad([x - 1.22, 10.14, -.78], [x + 1.22, 10.14, -.78], [x + 1.22, 10.42, -.78], [x - 1.22, 10.42, -.78], B.sturz); b.poly([[x - 1.22, 10.42], [x + 1.22, 10.42], ...arc(x, 2.44, 10.62, 1.5, 7)], -.82, [], { rect: B.feld }); b.to('eisen', '#1c1b19').box(x - .13, 10.05, -.78, x + .13, 10.42, -.7, 'h'); b.to('stein', '#b8ac96').box(x - 1.6, UNTEN, -.9, x + 1.6, y, .1, 'uh').box(x - 1.22, 10.12, -.84, x + 1.22, 10.16, -.76, 'h');
    // Sims mit zwei Kurfürsten
    b.to('zier', DUNKEL).box(x - 2.55, 12.35, -.1, x + 2.55, 12.62, .5, 'h'); for (const s of [-1, 1]) { const X = x + s * 1.98; b.frustum(X, .34, 12, 12.6, .2, .42, 'o'); b.box(X - .4, 12.6, -.02, X + .4, 13.75, .72, 'uh'); b.frustum(X, .36, 13.75, 13.95, .5, .5, ''); b.figur(X, 13.95, .36, 1.9, { arm: s > 0 ? .2 : 1.2 }); b.box(X + .3 * s - .03, 14.9, .5, X + .3 * s + .03, 16.6, .56, ''); b.box(X + .3 * s - .16, 15.2, .48, X + .3 * s + .16, 15.27, .58, ''); }
  }); yield;
  // Eisengitter vor der Tür, Torflügel stehen offen; Steinpoller
  b.to('eisen', '#34383b'); const gitter = (p, q) => b.wall(p, q, (l) => { const n = Math.max(2, Math.round(l / .17)); for (const y of [7.25, 8.02]) b.box(0, y, -.02, l, y + .045, .02, ''); for (let i = 0; i <= n; i++) { const x = i / n * l, h = i % 2 ? 8.32 : 7.75; b.box(x - .013, 6.85, -.013, x + .013, h, .013, 'uo'); if (i % 2) b.frustum(x, 0, h - .04, h + .13, .035, .004); else b.bar([[x - .09, 8.05], [x - .05, 8.2], [x + .05, 8.2], [x + .09, 8.05]], .02, -.01, .01, { back: true }); } });
  gitter([37.2, -.75], [35.15, -.75]); gitter([32.25, -.75], [30.2, -.75]); gitter([35.15, -.75], [35.35, -1.85]); yield; gitter([32.05, -1.85], [32.25, -.75]); for (const u of [35.15, 32.25]) b.box(u - .05, 6.8, -.8, u + .05, 8.5, -.7, 'u');
  for (const u of [40.6, 36.2, 31.2, 26.8, 23, 43.6]) b.to('stein', DUNKEL2).lathe([[.26, 6.6], [.2, 7.75], [.13, 7.92], [0, 7.98]], 8, { x: u, z: -2.5, flat: true });
}

// ------------------------------------------------------------------------------------------------ Sakristeianbau (Süd)
function* anbau(b, B) {
  const v = 22.8, y1 = 12.45, hoch = 14.95; b.to('stein', '#837462');
  b.wall([34.9, v], [38.95, v], (l) => { const T = vorhang(1.85, 1.15, 7.7, 10, .75); b.to('stein', '#837462').poly([[0, 5.5], [l, 5.5], [l, y1], [0, y1]], 0, [T]).loft(T, T, 0, -.4); b.to('zier', MITTEL).bar(T.slice(1), .22, 0, .1).bar(kiel(1.85, 1.5, 10.1, 1.35, 4), .13, .02, .14); b.to('eisen', '#2f2219').poly(T, -.4); }); yield;
  b.wall([38.95, v], [46.6, v], (l) => { const F = [2.35, 3.85, 5.35].map((x) => vorhang(x, 1.02, 9.05, 10.9, .7)); b.to('stein', '#837462').poly([[0, 5.5], [l, 5.5], [l, y1], [0, y1]], 0, F); for (const f of F) { b.loft(f, f, 0, -.38); b.to('zier', MITTEL).bar(f.slice(1), .16, 0, .08); b.to('glas', '#97a0a8').poly(f, -.38, [], { rect: [B.glas[0], B.glas[1], B.glas[2], B.glas[1] + .1] }); b.to('stein', '#837462'); } b.to('zier', MITTEL).box(1.6, 8.8, 0, 6.1, 9.02, .16, 'uh'); });
  b.wall([34.9, E1], [34.9, v], (l) => b.poly([[0, 5.5], [l, 5.5], [l, y1], [0, hoch]], 0)); b.wall([46.6, v], [46.6, E1], (l) => b.to('stein', '#837462').poly([[0, 5.5], [l, 5.5], [l, hoch + .4], [0, y1]], 0));
  b.to('zier', MITTEL).gesims([[34.9, E1], [34.9, v], [46.6, v], [46.6, E1]], [[.2, 5.5], [.2, 8.3], [0, 8.55]]).gesims([[34.9, E1], [34.9, v], [46.6, v], [46.6, E1]], [[0, 12.15], [.22, 12.4], [.22, 12.55], [0, 12.55]]);
  b.to('dach', '#cfcfcf').quad([34.6, 12.45, v + .35], [46.8, 12.45, v + .35], [46.8, hoch, E1], [34.6, hoch, E1]);
  for (const [x, z] of [[38.95, v + .25], [46.5, v + .25], [34.95, v + .1]]) { b.to('stein', '#6f6252').box(x - .42, 5.6, z - .5, x + .42, 11.3, z + .5, 'u'); b.frustum(x, z, 11.3, 12.2, [.42, .5], [.32, .32]); b.box(x - .32, 12.2, z - .32, x + .32, 13.3, z + .32, 'u'); b.to('zier', '#6f6252').fiale(x, 13.3, z, .55, .7, 1.8, 3); }
}

// ------------------------------------------------------------------------------------------------ Kollision
function koerper(ctx, b) {
  const A = [], P = (pts, y0, y1, o = {}) => { A.push({ type: 'poly', pts: pts.flatMap(([u, v]) => welt(u, v)), y0, y1, kind: 'landmark', ...o }); }, K = (u0, v0, u1, v1, y0, y1, o) => P([[u0, v0], [u1, v0], [u1, v1], [u0, v1]], y0, y1, o), Z = (u, v, r, y0, y1, o = {}) => { const [x, z] = welt(u, v); A.push({ type: 'circle', x, z, r, y0, y1, kind: 'landmark', ...o }); };
  Z(0, 0, 7.3, 2, 55, {}); // Turm
  Z(0, 0, 8.3, 55, SOHLE, { walkable: true, top: (x, z) => { const [u, v] = lokal(x, z); let m = 0; for (let k = 0; k < 4; k++) { const a = k * Math.PI / 4; m = Math.max(m, Math.abs(u * Math.cos(a) + v * Math.sin(a))); } return m < IN - .05 ? GALERIE : m < AP + .1 ? SOHLE : Math.max(57.4, SOHLE - (m - AP) * .85); } });
  const Q = (a, m, w, d, y0, y1, k = 'landmark') => { const [x, z] = welt(Math.cos(a) * m, Math.sin(a) * m); A.push({ type: 'box', x, z, w, d, rot: Math.PI / 2 - (a + W), y0, y1, kind: k }); };
  for (let k = 0; k < 8; k++) { const a = k * 45 * RAD, h = (SW - FW) / 4 + .05; for (const s of [-1, 1]) { const o = SW / 2 - h, r = (AP + IN) / 2, [x, z] = welt(Math.cos(a) * r - Math.sin(a) * o * s, Math.sin(a) * r + Math.cos(a) * o * s); A.push({ type: 'box', x, z, w: h * 2, d: .95, rot: Math.PI / 2 - (a + W), y0: 57, y1: 64.5, kind: 'landmark' }); } Q(a + 22.5 * RAD, RI + .05, 1.1, 1.3, 55, 65); Q(a, 8.22, 6, .16, 56, 58.55, 'rail'); for (const s of [-1, 1]) Z(Math.cos(a) * (AP - .2) - Math.sin(a) * s * FW / 6, Math.sin(a) * (AP - .2) + Math.cos(a) * s * FW / 6, .09, 57, 63); }
  Z(0, 0, 1.6, 57, 61.4); P(kreisP(6.3), 64.3, 74, { walkable: true, top: (x, z) => { const [u, v] = lokal(x, z), r = Math.hypot(u, v); return r > 6.4 ? null : 64.3 + 9.4 * Math.sqrt(Math.max(0, 1 - (r / 6.5) ** 2)); } });
  Z(.1, 8.35, 1.8, 2, 31);
  // Wände (innen 2 m dick), Tür in der Nordwand offen
  K(10.62, E0, 54.6, 3.3, 2, 27); K(6.6, E0, 8.98, 3.3, 2, 27); K(8.9, E0, 10.7, 3.3, 10.2, 27); K(1.1, 16.6, 54.6, E1, 2, 27); K(1.1, 6, 4.4, E1, 2, 27);
  const I = [[53.4, 16.6], [57.7, 12.9], [57.7, 7.05], [53.4, 3.3]]; for (let i = 0; i < 3; i++) P([CHOR[i], CHOR[i + 1], I[i + 1], I[i]], 2, 27);
  for (const u of [47.45, 38.25, 29.1, 20]) K(u - 1.05, E0 - 2.05, u + 1.05, E0, 2, 24); K(46.2, E1, 48.4, E1 + 2, 2, 24); K(34.9, E1, 46.6, 22.9, 2, 12.5, { walkable: true, top: (x, z) => 12.5 + Math.max(0, 22.9 - lokal(x, z)[1]) * .57 }); for (const u of [34.95, 38.95, 46.5]) K(u - .42, 22.4, u + .42, 23.55, 2, 14);
  for (const [p, d] of [[CHOR[3], [.38, -.925]], [CHOR[2], [.93, -.37]], [CHOR[1], [.93, .37]], [CHOR[0], [.38, .925]]]) { const t = [-d[1], d[0]]; P([[p[0] + t[0], p[1] + t[1]], [p[0] - t[0], p[1] - t[1]], [p[0] - t[0] + d[0] * 1.95, p[1] - t[1] + d[1] * 1.95], [p[0] + t[0] + d[0] * 1.95, p[1] + t[1] + d[1] * 1.95]], 2, 24); }
  P([[1.9, E0 - .6], [54.6, E0 - .6], [60.1, 6.06], [60.1, 13.87], [54.6, E1 + .6], [1.9, E1 + .6]], 26, FIRST, { walkable: true, kind: 'roof', top: (x, z) => { const [u, v] = lokal(x, z); return Math.min(dachY(v), u > 50.9 ? FIRST - (u - 50.9) / 9.22 * (FIRST - ye) : FIRST); } });
  // Gitter, Thesentürnische zu, Poller, Vorstufe am Turm
  K(35.1, -.82, 37.2, -.68, 5, 8.3, { kind: 'rail' }); K(30.2, -.82, 32.3, -.68, 5, 8.3, { kind: 'rail' }); for (const u of [40.6, 36.2, 31.2, 26.8, 23, 43.6]) Z(u, -2.5, .24, 5, 7.9);
  Q(TUERM, 7.65, 2.2, .8, 5, 7.02); A[A.length - 1].walkable = true; return A;
}
const kreisP = (r) => Array.from({ length: 16 }, (_, i) => [Math.cos(i / 16 * TAU) * r, Math.sin(i / 16 * TAU) * r]);
