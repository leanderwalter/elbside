// Osten: zweite Schildertafel, Spiegelblech, Gitterrost, Stege, Laternen, Infotafeln. Baut auf lib-osten-stoff.js auf.
import { amStueck } from './lib-stueck.js';
import { Tafel, schrift, rund, lerp, clamp, zufall, TAU } from './lib-osten.js';
import { stoffeS, nachtLicht, mat, THREE } from './lib-osten-stoff.js';

let S = null;
export const F = () => S.feld2;
/** alle Materialien des Ostens; schild2 = eigene Tafel */
export const stoffeOst = () => amStueck(stoffeOstS());
export function* stoffeOstS() {
  if (S) return S; const v = { vertexColors: true, color: '#ffffff' };
  const g = document.createElement('canvas'); g.width = g.height = 128; const c = g.getContext('2d'); c.fillStyle = '#2f3335'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#8c9497'; for (let i = 0; i < 4; i++) c.fillRect(i * 32, 0, 6, 128); c.fillStyle = '#a3abae'; for (let i = 0; i < 4; i++) c.fillRect(0, i * 32, 128, 9);
  const t = new THREE.CanvasTexture(g); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  const N = { ...(yield* stoffeS()), spiegel: new THREE.MeshStandardMaterial({ color: '#dfe6e8', metalness: 1, roughness: .07, envMapIntensity: 1.15 }), rost: new THREE.MeshStandardMaterial({ map: t, metalness: .35, roughness: .6 }), schiefer: mat('slate', v), backstein: mat('brick', { ...v, joint: '#9c9486' }), stein: mat('sandstone', { ...v }), tuch: mat('fabric', { ...v, side: THREE.DoubleSide }), rinde: mat('darkwood', v) };
  N.spiegel.name = 'spiegel'; N.rost.name = 'rost'; const T = yield* tafel(); N.feld2 = T.f; N.schild2 = T.material({ alphaTest: .4 }); N.schild2.name = 'schild2'; return S ??= N;
}
export function nachtOst(n) { nachtLicht(n); if (S && S.m !== n) { S.m = n; S.schild2.emissiveIntensity = lerp(.1, 1.1, n); } }

function* tafel() {
  const T = new Tafel(1536, 1280), Q = [], neu = (...a) => { Q.push(a); }, leer = (g, w, h, c) => { g.fillStyle = c; g.fillRect(0, 0, w, h); }, r = zufall(11);
  // Rotunde: Schrift ohne Grund, waagerecht gemalt, senkrecht angebracht
  neu('luther', 560, 92, (g, w, h) => schrift(g, 'LUTHER 1517', w / 2, h / 2 + 4, 88, '#f7f3ea', 'bold', w - 6), .8);
  neu('stadt', 820, 124, (g, w, h) => schrift(g, 'WITTENBERG', w / 2, h / 2 + 5, 128, '#17130f', '500', w - 6));
  neu('rundum', 700, 92, (g, w, h) => schrift(g, '360° PANORAMA', w / 2, h / 2 + 4, 86, '#17130f', '400', w - 6));
  neu('fahne', 150, 500, (g, w, h) => { leer(g, w, h, '#7d3f86'); g.save(); g.translate(w / 2, h * .36); g.rotate(-Math.PI / 2); schrift(g, 'KASSE', 0, 4, 82, '#fff', '900'); g.restore(); g.save(); g.translate(w / 2, h * .82); g.rotate(-Math.PI / 2); schrift(g, 'hier rein', 0, 2, 32, '#f2d9f3', '500'); g.restore(); }, .35);
  neu('kasse', 300, 76, (g, w, h) => { leer(g, w, h, '#7d3f86'); schrift(g, 'KASSE', w / 2, h / 2 + 3, 54, '#fff', '900'); }, 1);
  neu('zeiten', 180, 250, (g, w, h) => { leer(g, w, h, '#efe9dc'); schrift(g, 'Panorama', w / 2, 30, 32, '#7a2420'); schrift(g, 'täglich 10–17 Uhr', w / 2, 72, 19, '#222', '500'); schrift(g, 'letzter Einlass 16:30', w / 2, 98, 16, '#222', '500'); schrift(g, 'Erwachsene 14 €', w / 2, 130, 19, '#222', '500'); g.fillStyle = '#7a2420'; g.fillRect(20, 152, w - 40, 3); schrift(g, 'Bitte nicht auf', w / 2, 180, 17, '#444', '500'); schrift(g, 'Luther zeigen.', w / 2, 202, 17, '#444', '500'); schrift(g, 'Suchen!', w / 2, 226, 17, '#444', 'bold'); }, .5);
  // Arsenal: eigenes Zeichen, ein A mit drei Punkten
  neu('a', 230, 230, (g, w, h) => { g.lineJoin = 'round'; g.fillStyle = '#eef0ee'; g.beginPath(); g.moveTo(226, 6); g.quadraticCurveTo(128, 60, 96, 172); g.quadraticCurveTo(70, 214, 40, 214); g.quadraticCurveTo(84, 226, 116, 178); g.lineTo(170, 178); g.lineTo(166, 224); g.lineTo(222, 224); g.fill(); g.fillStyle = '#2f79c4'; g.beginPath(); g.moveTo(184, 62); g.quadraticCurveTo(140, 104, 128, 158); g.lineTo(172, 158); g.fill(); for (const [x, y, q, c] of [[72, 132, 27, '#3fa9dd'], [30, 176, 22, '#6cb33f']]) { g.fillStyle = '#eef0ee'; g.beginPath(); g.arc(x, y, q + 6, 0, TAU); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x, y, q, 0, TAU); g.fill(); } }, 1);
  neu('arsenal', 520, 84, (g, w, h) => { g.letterSpacing = '10px'; schrift(g, 'ARSENAL', w / 2, h / 2 + 4, 78, '#f3f3ee', '500', w - 8); g.letterSpacing = '0px'; }, 1);
  neu('laeden', 640, 56, (g, w, h) => { leer(g, w, h, '#16181a'); const L = [['Schuhkarton', '#e3483b'], ['Thesen & Tinte', '#f1ede2'], ['Kabelsalat', '#f0b62c'], ['Drogerie Rose', '#dd5c8c']]; L.forEach(([t, c], i) => schrift(g, t, w * (i + .5) / 4, h / 2 + 3, 23, c, 'bold', w / 4 - 12)); }, .9);
  neu('volant', 400, 40, (g, w, h) => { leer(g, w, h, '#1d5138'); schrift(g, 'THESENBRÄU', w / 2, h / 2 + 2, 30, '#f2ecd6', 'bold'); });
  neu('tafelkreide', 110, 160, (g, w, h) => { leer(g, w, h, '#23282a'); schrift(g, 'Heute:', w / 2, 22, 22, '#fff', '500'); schrift(g, 'Suppe.', w / 2, 58, 24, '#ffe28a', '500'); schrift(g, 'Morgen:', w / 2, 96, 22, '#fff', '500'); schrift(g, 'Rest Suppe.', w / 2, 130, 20, '#ffe28a', '500'); });
  neu('huepf', 128, 420, (g, w, h) => { g.strokeStyle = '#f0ede0'; g.lineWidth = 7; g.fillStyle = '#f0ede0'; const k = (x, y, n) => { g.strokeRect(x, y, 56, 52); schrift(g, n, x + 28, y + 29, 34, '#f0ede0'); }; k(36, 362, '1'); k(36, 310, '2'); k(8, 258, '3'); k(64, 258, '4'); k(36, 206, '5'); k(8, 154, '6'); k(64, 154, '7'); k(36, 102, '8'); g.beginPath(); g.arc(64, 98, 56, Math.PI, 0); g.stroke(); schrift(g, '95', 64, 72, 40, '#ffd84d'); });
  // Infotafeln
  const info = (n, titel, zeilen, c = '#30513f') => neu(n, 300, 210, (g, w, h) => { leer(g, w, h, '#f0ece0'); g.fillStyle = c; g.fillRect(0, 0, w, 46); schrift(g, titel, w / 2, 25, 27, '#fff', 'bold', w - 16); zeilen.forEach((z, i) => schrift(g, z, w / 2, 74 + i * 25, 17.5, '#26241f', '500', w - 18)); }, .12);
  info('iBunker', 'Bunkerberg', ['Unten: ein gesprengter Bunker.', 'Oben: du.', 'Zwei Stege kommen sich', 'entgegen und treffen sich nie.', 'Das ist kein Baufehler.', 'Das ist Kunst.']);
  info('iTeich', 'Schwanenteich', ['Bitte nicht füttern.', 'Auch kein Papier.', 'Vor allem kein Papier.', '', 'Der Schwan heißt Martin.', 'Er weiß das auch.'], '#2f5d78');
  info('iGarten', 'Luthergarten', ['500 Bäume, gestiftet von', 'Kirchen aus aller Welt.', 'Darüber das Himmelskreuz:', 'drei Kreuze aus Edelstahl,', 'nach oben immer größer.', 'Seit 2016.']);
  info('iBoot', 'Flüchtlingsschiff Nr. 653', ['Ein Boot aus Holz, zu klein', 'für das Meer.', 'Zum Gedenken an die Menschen,', 'die auf der Flucht über das', 'Mittelmeer gestorben sind.'], '#3a3a3a');
  info('iHalle', 'Exerzierhalle', ['Früher: im Gleichschritt.', 'Heute: Konzert, Messe, Ball.', 'Bitte trotzdem', 'pünktlich antreten.'], '#7a3a2c');
  neu('halle', 640, 84, (g, w, h) => { g.letterSpacing = '8px'; schrift(g, 'EXERZIERHALLE', w / 2, h / 2 + 4, 72, '#efe8d6', 'bold', w - 8); g.letterSpacing = '0px'; }, .9);
  // Namenstafeln im Luthergarten (Länder nur beispielhaft)
  ['Finnland', 'Tansania', 'Brasilien', 'Indien', 'Island', 'Namibia', 'Japan', 'Ungarn'].forEach((l, i) => neu('baum' + i, 120, 76, (g, w, h) => { leer(g, w, h, '#c9c4b6'); g.strokeStyle = '#57524a'; g.lineWidth = 3; g.strokeRect(3, 3, w - 6, h - 6); schrift(g, 'Baum aus', w / 2, 24, 16, '#3b372f', '500'); schrift(g, l, w / 2, 50, 21, '#3b372f', 'bold', w - 14); }));
  neu('plakat1', 150, 210, (g, w, h) => { leer(g, w, h, '#1f2b4a'); schrift(g, '1517', w / 2, 62, 58, '#e9c46a', '900'); schrift(g, 'Ein Mönch.', w / 2, 116, 20, '#fff', '500'); schrift(g, 'Ein Hammer.', w / 2, 142, 20, '#fff', '500'); schrift(g, 'Eine Tür.', w / 2, 168, 20, '#fff', '500'); }, .7);
  neu('plakat2', 150, 210, (g, w, h) => { leer(g, w, h, '#b9472f'); g.fillStyle = '#f3e3c2'; g.beginPath(); g.arc(75, 76, 42, 0, TAU); g.fill(); g.fillStyle = '#3a221a'; g.fillRect(33, 48, 84, 18); g.fillRect(48, 34, 54, 18); g.beginPath(); g.arc(60, 82, 4, 0, TAU); g.arc(90, 82, 4, 0, TAU); g.fill(); schrift(g, 'Er ist wieder', w / 2, 146, 20, '#fff'); schrift(g, 'an der Wand.', w / 2, 172, 20, '#fff'); }, .7);
  neu('karten', 256, 150, (g, w, h) => { leer(g, w, h, '#4a4238'); for (let j = 0; j < 4; j++) for (let i = 0; i < 9; i++) { g.fillStyle = `hsl(${r() * 60 + (r() < .4 ? 190 : 10)},${30 + r() * 40}%,${45 + r() * 30}%)`; g.fillRect(6 + i * 28, 6 + j * 36, 22, 30); g.fillStyle = '#ffffff50'; g.fillRect(8 + i * 28, 8 + j * 36, 18, 9); } }, .6);
  for (const a of Q.sort((a, b) => b[2] - a[2])) { T.neu(...a); yield; } yield; return T; // hohe Felder zuerst, so passt alles
}

/** senkrechte Schrift (liest sich von unten nach oben), Mitte (x, y), Länge l, Höhe h, Ebene z */
export function hochkant(b, f, x, y, z, l, h) { const [u0, v0, u1, v1] = f; return b.quad([x - h / 2, y - l / 2, z], [x + h / 2, y - l / 2, z], [x + h / 2, y + l / 2, z], [x - h / 2, y + l / 2, z], null, [[u0, v1], [u0, v0], [u1, v0], [u1, v1]]); }

/** Infotafel auf zwei Pfosten, Blick nach +z */
export function infotafel(b, f, x, y, z, ry, w = 1.2) { b.in(x, y, z, ry, () => { const h = w * .7; b.use('lack', '#4d5558').box(-w / 2 - .05, -.4, -.03, -w / 2, 1 + h, .03, 'y').box(w / 2, -.4, -.03, w / 2 + .05, 1 + h, .03, 'y').box(-w / 2, .95, -.02, w / 2, 1 + h, .015); b.use('schild2').bild(f, 0, .97, .02, w - .02, h); }); return b; }

/** Material a in b aufgehen lassen (spart einen Aufruf) */
export function verschmelze(bau, a, b) { const A = bau.teile.get(a); if (!A) return; bau.use(b); const B = bau.t; for (const k of ['p', 'n', 'c', 'u']) for (const v of A[k]) B[k].push(v); bau.teile.delete(a); }

/** Bauhelfer für Wände als Körper: Streifen von a nach b, halbe Dicke d */
export const streifen = (ax, az, bx, bz, d = .06) => { const l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l * d, nz = (bx - ax) / l * d; return [ax + nx, az + nz, bx + nx, bz + nz, bx - nx, bz - nz, ax - nx, az - nz]; };

/** Spiegelsteg entlang [[x,z],...], y = Zahl oder [y je Punkt]. gel: [links, rechts] Brüstung, enden: [Anfang, Ende] geschlossen, stuetzen: [Anteil 0..1, ...] */
export function steg(b, K, H, pts, y, { w = 2.1, gel = [1, 1], enden = [0, 0], stuetzen = [], dick = .2, hoch = 1.08 } = {}) {
  const n = pts.length, Y = Array.isArray(y) ? y : pts.map(() => y), N = pts.map((p, i) => { const q = []; if (i) q.push([p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]]); if (i < n - 1) q.push([pts[i + 1][0] - p[0], pts[i + 1][1] - p[1]]); let x = 0, z = 0; for (const [a, c] of q) { const l = Math.hypot(a, c); x += -c / l; z += a / l; } const l = Math.hypot(x, z); x /= l; z /= l; const [a, c] = q[0], m = Math.hypot(a, c), k = Math.max(.5, (x * -c + z * a) / m); return [x / k, z / k]; });
  const P = (i, u, h = 0) => [pts[i][0] + N[i][0] * u, Y[i] + h, pts[i][1] + N[i][1] * u], h2 = w / 2; let s = 0; // N zeigt nach rechts der Laufrichtung
  for (let i = 1; i < n; i++) {
    const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]), a = i - 1, U = [[-h2 * 4, s * 4], [h2 * 4, s * 4], [h2 * 4, (s + l) * 4], [-h2 * 4, (s + l) * 4]]; s += l;
    b.use('rost').quad(P(a, h2), P(i, h2), P(i, -h2), P(a, -h2), null, [U[1], U[2], U[3], U[0]]); b.use('lack', '#4c5356').quad(P(a, -h2, -dick), P(i, -h2, -dick), P(i, h2, -dick), P(a, h2, -dick)); for (const g of [1, -1]) { const A = P(a, g * h2, -dick), B = P(i, g * h2, -dick), C = P(i, g * h2), D = P(a, g * h2); g > 0 ? b.quad(A, B, C, D) : b.quad(B, A, D, C); }
    K.push({ type: 'poly', pts: [P(a, h2), P(a, -h2), P(i, -h2), P(i, h2)].flatMap((p) => [p[0], p[2]]), y0: Math.min(Y[a], Y[i]) - .25, y1: Math.max(Y[a], Y[i]), ...(Y[a] !== Y[i] ? { top: (() => { const A = pts[a], B = pts[i], dx = B[0] - A[0], dz = B[1] - A[1], q = dx * dx + dz * dz, y0 = Y[a], y1 = Y[i]; return (x, z) => lerp(y0, y1, clamp(((x - A[0]) * dx + (z - A[1]) * dz) / q)); })() } : {}), walkable: true, kind: 'steg', surface: 'metall' });
    [1, -1].forEach((g, k) => { if (!gel[k]) return; const o = g * (h2 + .02), q = g * (h2 + .09), W = (u, h, j) => P(j, u, h), S4 = (A, B, C, D) => (g > 0 ? b.quad(A, B, C, D) : b.quad(B, A, D, C)); b.use('spiegel'); S4(W(q, -.42, a), W(q, -.42, i), W(q, hoch, i), W(q, hoch, a)); b.use('lack', '#c6cbcb'); S4(W(o, 0, i), W(o, 0, a), W(o, hoch, a), W(o, hoch, i)); b.use('lack', '#e2e5e3'); S4(W(q, hoch, a), W(q, hoch, i), W(o, hoch, i), W(o, hoch, a)); b.use('lack', '#4c5356'); S4(W(o, -.42, a), W(o, -.42, i), W(q, -.42, i), W(q, -.42, a));
      b.use('lampe'); S4(W(o - g * .012, .05, i), W(o - g * .012, .05, a), W(o - g * .012, .1, a), W(o - g * .012, .1, i)); const A = P(a, g * (h2 + .05)), B = P(i, g * (h2 + .05)); K.push({ type: 'poly', pts: streifen(A[0], A[2], B[0], B[2], .07), y0: Math.min(Y[a], Y[i]) - .4, y1: Math.max(Y[a], Y[i]) + hoch, kind: 'wall' }); });
  }
  [0, n - 1].forEach((i, k) => { if (!enden[k]) return; const g = k ? 1 : -1, q = pts[k ? n - 2 : 1], l = Math.hypot(pts[i][0] - q[0], pts[i][1] - q[1]), dx = (pts[i][0] - q[0]) / l, dz = (pts[i][1] - q[1]) / l, A = P(i, g * (h2 + .09)), B = P(i, -g * (h2 + .09)), O = (p, t, h) => [p[0] + dx * t, Y[i] + h, p[2] + dz * t]; // von außen gesehen links A
    b.use('spiegel').quad(O(B, .09, -.42), O(A, .09, -.42), O(A, .09, hoch), O(B, .09, hoch)).quad(O(A, .09, -.42), O(B, .09, -.42), O(B, .09, hoch), O(A, .09, hoch)); b.use('lack', '#c6cbcb').quad(O(A, .02, 0), O(B, .02, 0), O(B, .02, hoch), O(A, .02, hoch)).quad(O(B, .02, 0), O(A, .02, 0), O(A, .02, hoch), O(B, .02, hoch)); b.use('lack', '#e2e5e3').quad(O(A, .02, hoch), O(B, .02, hoch), O(B, .09, hoch), O(A, .09, hoch)).quad(O(B, .02, hoch), O(A, .02, hoch), O(A, .09, hoch), O(B, .09, hoch)); K.push({ type: 'poly', pts: streifen(A[0], A[2], B[0], B[2], .1), y0: Y[i] - .4, y1: Y[i] + hoch, kind: 'wall' }); });
  for (const t of stuetzen) { let r = t * s; for (let i = 1; i < n; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (r > l && i < n - 1) { r -= l; continue; } const k = clamp(r / l), x = lerp(pts[i - 1][0], pts[i][0], k), z = lerp(pts[i - 1][1], pts[i][1], k), yy = lerp(Y[i - 1], Y[i], k) - dick, g = H(x, z); if (yy - g < .5) break; const ux = -(pts[i][1] - pts[i - 1][1]) / l, uz = (pts[i][0] - pts[i - 1][0]) / l; b.use('lack', '#9aa2a5'); for (const e of [-1, 1]) b.stab([x + ux * e * .12, g - .8, z + uz * e * .12], [x + ux * e * h2 * .72, yy, z + uz * e * h2 * .72], .085, .06, 8, false); b.box(x - .02, yy - .02, z - .02, x + .02, yy, z + .02); K.push({ type: 'circle', x, z, r: .3, y0: g - 1, y1: yy, kind: 'post' }); break; } }
  return b;
}

/** historische Laterne: Gusseisen, sechseckiger Glaskopf */
export function laterne(b, K, x, y, z, h = 4.4) {
  b.use('lack', '#26292a').dreh(x, z, [[.24, y - .3], [.24, y + .12], [.17, y + .2], [.2, y + .5], [.12, y + .75], [.085, y + .95], [.07, y + h * .7], [.055, y + h * .8], [.11, y + h * .81], [.05, y + h * .84], [.06, y + h * .88]], 9);
  const k = 6, Q = (r, w, yy) => [x + Math.cos(w) * r, y + yy, z + Math.sin(w) * r], y0 = h * .88, y1 = h * .88 + .52; for (let i = 0; i < k; i++) { const a = i / k * TAU, c = (i + 1) / k * TAU; b.use('lack', '#26292a').stab(Q(.14, a, y0), Q(.27, a, y1), .013, .013, 4, false).quad(Q(.29, c, y1), Q(.29, a, y1), Q(.09, a, y1 + .2), Q(.09, c, y1 + .2)).quad(Q(.29, a, y1), Q(.29, c, y1), Q(.09, c, y1 + .2), Q(.09, a, y1 + .2)); }
  b.dreh(x, z, [[.09, y + y1 + .2], [.05, y + y1 + .3], [.02, y + y1 + .44], [0, y + y1 + .46]], 6).dreh(x, z, [[.05, y + y0 - .02], [.16, y + y0], [0, y + y0 + .01]], 6); b.use('lampe').dreh(x, z, [[.03, y + y0 + .06], [.1, y + y0 + .16], [.12, y + y0 + .32], [.05, y + y0 + .44], [0, y + y0 + .46]], 7); K?.push({ type: 'circle', x, z, r: .22, y0: y - .5, y1: y + h, kind: 'post' }); return b;
}
export { lerp, clamp, zufall, TAU, rund };
