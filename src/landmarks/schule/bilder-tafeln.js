// Klapptafeln (Kreide) und Whiteboards der Bildtafel. Einträge: name: [Breite, Höhe, zeichne(g, w, h, r)]. Formeln und Jahreszahlen stimmen, der Rest ist Unterricht.
import { T, Z, L, P, K, R, pfeil, teil, grund, PI2, zufall } from './bilder-stift.js';

const W = '#e2e6dc', G = '#e3d7a2', O = '#dcb0ae', B = '#b3c6d2', GR = '#b9caac', k = { f: 'kreide' };
let staub = null;
/** Kreidestaub als Muster in Tafelfarbe: raut Striche auf */
const korn = (g) => { if (!staub) { const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'), r = zufall(5); for (let i = 0; i < 760; i++) { q.fillStyle = `rgba(31,62,52,${.3 + r() * .55})`; q.fillRect(r() * 64, r() * 64, 1 + r(), 1); } staub = c; } return g.createPattern(staub, 'repeat'); };
/** Tafel: grüner Grund mit Wischspuren, dann der Inhalt, dann Staub */
const tafel = (inhalt) => [320, 160, function* (g, w, h, r) { grund(g, w, h, '#1f3e34'); g.lineCap = 'round'; for (let i = 0; i < 11; i++) { g.strokeStyle = `rgba(214,224,214,${.03 + r() * .045})`; g.lineWidth = 14 + r() * 16; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.quadraticCurveTo(x + 60, y - 40 + r() * 60, x + 90 + r() * 80, y + (r() - .5) * 50); g.stroke(); } yield; const s = inhalt(g, w, h, r); if (s?.next) yield* s; g.fillStyle = korn(g); g.fillRect(0, 0, w, h); }, { fein: 1.05 }];
/** Whiteboard: weißer Grund mit schlecht gewischten Stellen, dann der Inhalt in Stiftfarben */
const wb = (inhalt) => [320, 160, function* (g, w, h, r) { grund(g, w, h, '#f3f4f3'); for (let i = 0; i < 9; i++) { g.strokeStyle = `rgba(${['70,84,110', '120,70,70', '90,100,104'][i % 3]},${.025 + r() * .03})`; g.lineWidth = 9 + r() * 14; g.lineCap = 'round'; const x = r() * w, y = r() * h; L(g, [x, y, x + 40 + r() * 60, y + (r() - .5) * 26], g.strokeStyle, g.lineWidth); } yield; const s = inhalt(g, w, h, r); if (s?.next) yield* s; }];
const ws = '#27406e', wa = '#9a3a38', we = '#3f6e50', wz = '#2a2d31';
/** Bruch: Zähler, Nenner, Mitte x, Strichhöhe y */
const bruch = (g, a, b, x, y, s, c) => { const m = Math.max(T(g, a, x, y - 4, s, c, { ...k, a: 'm' }), T(g, b, x, y + s * .95, s, c, { ...k, a: 'm' })); L(g, [x - m / 2 - 2, y, x + m / 2 + 2, y], c, 1.3); };
const katze = (g, c) => { P(g, 'M-12 0C-14 -14 -6 -22 0 -22C8 -22 14 -12 12 0Z', null, c, 1.5); P(g, 'M-7 -20L-10 -34L-3 -29L4 -29L10 -35L8 -20', null, c, 1.5); K(g, -3, -24, 1.1, c); K(g, 4, -24, 1.1, c); P(g, 'M12 -2C22 -4 20 -16 26 -18', null, c, 1.5); L(g, [-14, -22, -8, -21, 9, -21, 16, -23], c, .8); };

export const tafeln = {
  tafel_mathe: tafel(function* (g) {
    T(g, 'Quadratische Gleichungen', 10, 20, 15, G, k); T(g, 'x² + px + q = 0', 14, 44, 17, W, k);
    T(g, 'x₁,₂ = −', 14, 74, 16, W, k); bruch(g, 'p', '2', 86, 69, 13, W); T(g, '±', 98, 74, 16, W, k); L(g, [111, 72, 115, 84, 121, 54, 176, 54], W, 1.6); T(g, '(', 122, 75, 20, W, k); bruch(g, 'p', '2', 135, 69, 11, W); T(g, ')² − q', 142, 75, 15, W, { ...k, m: 34 }); yield;
    T(g, 'x² − 6x + 5 = 0', 14, 104, 14, B, k); T(g, 'x = 3 ± √(9 − 5) = 3 ± 2', 14, 122, 14, B, { ...k, m: 170 }); T(g, 'x₁ = 5    x₂ = 1', 14, 140, 14, GR, k); L(g, [12, 145, 116, 144], GR, 1.4);
    L(g, [200, 122, 308, 122], W, 1.3); L(g, [212, 26, 212, 148], W, 1.3); const q = []; for (let x = -.6; x <= 6.6; x += .2) q.push(212 + x * 15, 122 - (x - 1) * (x - 5) * 7); L(g, q, G, 1.8); for (const x of [1, 5]) { K(g, 212 + x * 15, 122, 2.6, O); T(g, String(x), 212 + x * 15 - 9, 136, 11, O, k); }
    teil(g, 257, 60, .95, 0, (g) => katze(g, W)); T(g, 'nicht prüfungs-', 257, 74, 9, O, { ...k, a: 'm' }); T(g, 'relevant', 257, 85, 9, O, { ...k, a: 'm' });
  }),
  tafel_deutsch: tafel((g) => {
    T(g, 'Das Komma', 10, 21, 16, G, k); T(g, 'Wir essen jetzt, Opa!', 14, 48, 17, W, k); L(g, [190, 42, 195, 49, 204, 35], GR, 2.4); T(g, 'Wir essen jetzt Opa!', 14, 72, 17, W, k); L(g, [190, 60, 202, 73, 196, 66, 202, 59, 189, 74], O, 2);
    T(g, 'Ein Strich. Ein Menschenleben.', 14, 92, 12, O, k); L(g, [10, 102, 206, 101], W, .8); T(g, 'das oder dass?', 14, 119, 13, G, k); T(g, '„dieses“ passt → das', 14, 134, 12, W, k); T(g, 'passt nicht → dass', 14, 149, 12, W, k);
    teil(g, 258, 78, 1, 0, (g) => { K(g, 0, -20, 18, null, W, 1.6); K(g, -7, -22, 5, null, W, 1.3); K(g, 7, -22, 5, null, W, 1.3); L(g, [-2, -22, 2, -22], W, 1.3); P(g, 'M-9 -12Q-4 -17 0 -13Q4 -17 9 -12M-4 -6Q0 -9 4 -6M-17 -26L-24 -29M-18 -20L-25 -20M-17 -14L-23 -11M17 -26L24 -29M18 -20L25 -20M17 -14L23 -11', null, W, 1.6); P(g, 'M-6 -2C-24 2 -24 24 -24 34M6 -2C24 2 24 24 24 34M-24 34H24', null, W, 1.6); });
    T(g, 'Opa (lebt)', 258, 128, 11, B, { ...k, a: 'm' }); T(g, 'HA: S. 42, alle. Ja, alle.', 312, 150, 11, GR, { ...k, a: 'r', m: 118 });
  }),
  tafel_geschichte: tafel((g) => {
    T(g, 'Reformation: alles hier passiert', 10, 20, 15, G, { ...k, m: 198 }); T(g, '1517', 262, 38, 34, O, { ...k, a: 'm' }); L(g, [226, 44, 298, 42], O, 2);
    L(g, [16, 92, 304, 92], W, 2); L(g, [297, 87, 304, 92, 297, 97], W, 2); const J = [[1483, 'Luther', 'geboren'], [1502, 'Universität', 'gegründet'], [1517, '95 Thesen', 'Tür: voll'], [1521, 'Worms:', '„Nö.“'], [1525, 'Hochzeit', 'mit Käthe'], [1534, 'ganze Bibel', 'auf Deutsch'], [1546, 'Luther', 'stirbt']], X = [28, 73, 117, 157, 197, 242, 287];
    J.forEach(([j, a, b], i) => { const o = i % 2, x = X[i], c = j === 1517 ? O : W; K(g, x, 92, 3, c); L(g, [x, 92, x, o ? 101 : 83], c, 1.2); T(g, String(j), x, o ? 113 : 79, 12, j === 1517 ? O : G, { ...k, a: 'm' }); T(g, a, x, o ? 124 : 56, 9, W, { ...k, a: 'm' }); T(g, b, x, o ? 134 : 66, 9, W, { ...k, a: 'm' }); });
    T(g, 'Merke: Thesen an die Kirchentür = Weltgeschichte. Kaugummi an die Schultür = Nachsitzen.', 12, 152, 10, B, { ...k, m: 296 });
  }),
  tafel_geografie: tafel((g) => {
    T(g, 'Die Elbe', 10, 21, 17, G, k); Z(g, ['Quelle: Riesengebirge', 'Mündung: Nordsee', 'Länge: rund 1 094 km', '…davon bei uns: genug'], 12, 42, 15, 11.5, W, { ...k, m: 116 });
    const p = [306, 132, 292, 142, 276, 134, 268, 118, 252, 112, 243, 96, 222, 94, 206, 90, 198, 76, 204, 58, 188, 44, 170, 38, 156, 26, 140, 16]; L(g, p, B, 3.4); L(g, [128, 6, 138, 16, 134, 28, 124, 34], W, 1.2); T(g, 'Nordsee', 84, 13, 10, B, { ...k });
    for (const [x, y, n, dx, dy, a, c] of [[276, 134, 'Dresden', -8, 14, 'r', W], [222, 94, 'WITTENBERG', 2, -8, 'l', O], [198, 76, 'Magdeburg', -8, 6, 'r', W], [170, 38, 'Hamburg', 8, 2, 'l', W]]) { K(g, x, y, 3.2, c); T(g, n, x + dx, y + dy, 11, c, { ...k, a }); } L(g, [282, 156, 292, 143, 300, 152, 306, 141, 314, 154], W, 1.3);
    T(g, 'Frage: Fließt sie nach Hamburg oder zurück?', 12, 124, 10.5, G, { ...k, m: 190 }); T(g, 'Antwort (Reihe 3): „Kommt drauf an, wer schiebt.“', 12, 140, 10.5, W, { ...k, m: 200 });
  }),
  tafel_englisch: tafel((g) => {
    T(g, 'If-clauses (Typ 2)', 10, 20, 15, G, k); T(g, 'If I had a swan,', 14, 44, 16, W, k); T(g, 'it would eat my homework.', 14, 63, 16, W, { ...k, m: 178 }); L(g, [38, 48, 56, 47], O, 1.8); L(g, [28, 67, 84, 66], O, 1.8); T(g, 'simple past', 134, 40, 10, O, k); T(g, 'would + Grundform', 116, 80, 10, O, k);
    T(g, 'he, she, it: das s muss mit!', 14, 104, 14, B, k); T(g, 'The dog sleep', 14, 123, 13, W, k); T(g, 's', 101, 124, 19, O, k); T(g, 'in Mathe.', 114, 123, 13, W, k); T(g, 'Fluss ≠ to flush. Bitte!', 14, 146, 12, GR, k);
    teil(g, 262, 88, 1.05, 0, (g) => { P(g, 'M-26 14C-30 -2 -10 -8 6 -4C20 0 30 8 32 0C30 18 14 24 -4 22C-16 22 -24 20 -26 14Z', null, W, 1.6); P(g, 'M-24 8C-34 -10 -10 -22 -18 -36C-20 -42 -30 -42 -32 -36L-42 -32L-32 -31', null, W, 1.6); K(g, -26, -37, 1.2, W); R(g, -58, -40, 17, 20, null, B, 1.2); L(g, [-55, -35, -45, -35], B, .8); L(g, [-55, -30, -46, -30], B, .8); L(g, [-55, -25, -48, -25], B, .8); }); T(g, 'exhibit A', 262, 128, 11, B, { ...k, a: 'm' });
  }),
  tafel_bio: tafel((g) => {
    T(g, 'Pflanzenzelle', 10, 20, 15, G, k); R(g, 86, 32, 146, 104, null, GR, 3.4, 12); R(g, 92, 38, 134, 92, null, W, 1.3, 9); P(g, 'M140 58C176 44 214 58 212 88C210 116 176 122 154 112C132 102 118 72 140 58Z', 'rgba(179,198,210,.16)', B, 1.6);
    K(g, 114, 66, 13, 'rgba(220,176,174,.2)', O, 1.8); K(g, 116, 68, 4, O); for (const [x, y, a] of [[108, 112, .4], [132, 121, -.2], [214, 50, .6]]) { K(g, x, y, 9, 'rgba(185,202,172,.28)', GR, 1.4, 5.5, a); L(g, [x - 5, y - 1, x + 5, y - 1, x + 4, y + 2, x - 4, y + 2], GR, .8); } K(g, 201, 121, 9, null, G, 1.4, 5, -.3); L(g, [194, 123, 197, 119, 200, 123, 203, 118, 207, 120], G, 1);
    const n = (t, x, y, x1, y1, c, a) => { T(g, t, x, y, 11, c, { ...k, a }); L(g, [a === 'r' ? x + 2 : x - 2, y - 4, x1, y1], c, .9); }; n('Zellwand', 242, 38, 231, 44, GR); n('Vakuole', 242, 68, 208, 76, B); n('(Pause)', 242, 80, 212, 82, B); n('Zellmembran', 242, 100, 226, 104, W); n('Mitochondrium', 242, 124, 210, 121, G); n('Zellkern', 74, 56, 102, 62, O, 'r'); n('(Chef)', 74, 68, 101, 68, O, 'r'); n('Chloroplast', 76, 106, 99, 111, GR, 'r');
    T(g, 'Mitochondrium = Kraftwerk der Zelle. Mehr bleibt nach dem Abi nicht hängen.', 10, 153, 10, W, { ...k, m: 300 });
  }),
  tafel_chemie: tafel((g) => {
    T(g, 'Knallgasprobe', 10, 20, 15, G, k); T(g, '2 H₂ + O₂ → 2 H₂O', 14, 46, 19, W, k); T(g, '+ BUMM', 194, 45, 14, O, k); T(g, 'NaOH + HCl → NaCl + H₂O', 14, 72, 14, B, { ...k, m: 190 }); T(g, '= Salzwasser. Trotzdem nicht trinken.', 14, 87, 10.5, W, k);
    T(g, 'Methan', 14, 106, 12, G, k); teil(g, 88, 117, 1, 0, (g) => { for (const [x, y] of [[0, -22], [24, 0], [0, 22], [-24, 0]]) { L(g, [x * .36, y * .36, x * .68, y * .68], W, 1.5); T(g, 'H', x, y + 5, 14, W, { ...k, a: 'm' }); } T(g, 'C', 0, 5, 15, O, { ...k, a: 'm' }); }); T(g, 'CH₄ (auch Kuh)', 128, 124, 11, GR, k);
    teil(g, 262, 146, 1.05, 0, (g) => { P(g, 'M-28 0L-8 -46V-66H8V-46L28 0Z', null, W, 1.8); L(g, [-12, -66, 12, -66], W, 2); P(g, 'M-21 -16L21 -16L27 -1H-27Z', 'rgba(220,176,174,.45)', O, 1.2); K(g, -6, -26, 3, null, O, 1); K(g, 4, -34, 4, null, O, 1); K(g, -1, -48, 2.5, null, O, 1); K(g, 3, -76, 5, null, O, 1); K(g, -6, -84, 3.4, null, O, 1); }); T(g, 'Wer fragt, ob es knallt, sitzt vorne.', 14, 156, 10, W, k);
  }),
  tafel_physik: tafel((g) => {
    T(g, 'Schiefe Ebene', 10, 20, 15, G, k); L(g, [20, 138, 176, 138, 176, 62, 20, 138], W, 1.8, 1); g.beginPath(); g.arc(20, 138, 34, -.46, 0); g.strokeStyle = G; g.lineWidth = 1.2; g.stroke(); T(g, 'α', 40, 134, 11, G, k);
    teil(g, 108, 95, 1, -.453, (g) => { R(g, -18, -26, 34, 26, 'rgba(179,198,210,.18)', B, 1.6); T(g, 'Klausur', -1, -9, 9, B, { ...k, a: 'm' }); }); pfeil(g, 102, 82, 102, 128, O, 2); T(g, 'F', 107, 126, 13, O, k); T(g, 'G', 115, 129, 9, O, k); pfeil(g, 102, 82, 80, 38, GR, 2); T(g, 'F', 64, 46, 13, GR, k); T(g, 'N', 72, 49, 9, GR, k); pfeil(g, 102, 82, 64, 100, G, 2); T(g, 'F', 50, 94, 13, G, k); T(g, 'H', 58, 97, 9, G, k);
    Z(g, ['F = m · a', 'F   = m · g · sin α', 'g = 9,81 m/s²'], 190, 42, 22, 14, W, { ...k, m: 122 }); T(g, 'H', 198, 67, 9, W, k); L(g, [186, 46, 260, 45], G, 1.4); Z(g, ['m (Klausur) = 80 g', 'm (gefühlt) = 5 t'], 190, 112, 16, 11.5, B, k); T(g, 'Reibung: die in Reihe 4', 190, 147, 10.5, O, k);
  }),
  tafel_musik: tafel((g) => {
    T(g, 'C-Dur-Tonleiter', 10, 20, 15, G, k); const y0 = 44, d = 9; for (let i = 0; i < 5; i++) L(g, [12, y0 + i * d, 308, y0 + i * d], W, 1.2);
    P(g, 'M30 89C20 89 21 80 27 81M30 89C38 88 36 78 33 60L30 42C28 30 38 26 38 36C38 48 18 54 18 68C18 82 40 82 40 70C40 60 27 61 28 70', null, W, 1.8); T(g, '4', 54, 61, 18, W, k); T(g, '4', 54, 79, 18, W, k);
    'C D E F G A H C'.split(' ').forEach((n, i) => { const x = 86 + i * 27, y = y0 + 5 * d - i * d / 2; if (!i) L(g, [x - 8, y, x + 8, y], W, 1.2); K(g, x, y, 5, G, null, 1, 3.7, -.35); L(g, i < 6 ? [x + 4.6, y - 1, x + 4.6, y - 26] : [x - 4.6, y + 1, x - 4.6, y + 26], G, 1.5); T(g, n, x, 112, 12, i % 7 ? W : O, { ...k, a: 'm' }); }); L(g, [303, y0, 303, y0 + 4 * d], W, 1.2); L(g, [307, y0, 307, y0 + 4 * d], W, 2.6);
    T(g, 'Linien: Es Geht Hurtig Durch Fleiß', 12, 131, 11.5, B, k); T(g, 'Triangel ist auch ein Instrument. Entschuldigung an alle Triangeln.', 12, 150, 10.5, O, { ...k, m: 296 });
  }),
  tafel_vertretung: tafel((g) => {
    T(g, '3. Stunde: Vertretung', 12, 22, 14, G, k); T(g, 'Bitte leise', 160, 62, 32, W, { ...k, a: 'm' }); T(g, 'beschäftigen!', 160, 96, 32, W, { ...k, a: 'm' }); L(g, [66, 104, 180, 101, 252, 104], O, 2);
    T(g, 'Haben wir. War langweilig.', 14, 130, 12, B, { ...k, r: -.03 }); T(g, 'Wer hat die Vertretung vertreten?', 14, 150, 11, GR, { ...k, r: -.02 }); teil(g, 256, 112, 1, .04, (g) => { for (const i of [14, 28]) { L(g, [i, 0, i, 42], W, 1.2); L(g, [0, i, 42, i], W, 1.2); } const x = (a, b) => { L(g, [a * 14 + 3, b * 14 + 3, a * 14 + 11, b * 14 + 11], O, 1.5); L(g, [a * 14 + 11, b * 14 + 3, a * 14 + 3, b * 14 + 11], O, 1.5); }, o = (a, b) => K(g, a * 14 + 7, b * 14 + 7, 4.4, null, B, 1.5); x(0, 0); x(1, 1); x(0, 2); o(2, 2); o(1, 0); o(0, 1); x(2, 0); L(g, [2, 40, 40, 2], G, 1.6); });
  }),
  tafel_abi: tafel((g) => {
    T(g, 'Abi-Countdown', 12, 22, 15, G, k); T(g, '142', 88, 86, 60, W, { ...k, a: 'm' }); T(g, 'Tage. Ohne Ferien: 97.', 14, 106, 12, W, k); T(g, '143', 160, 50, 15, W, k); T(g, '144', 160, 68, 15, W, k); L(g, [156, 48, 194, 42], O, 1.6); L(g, [156, 66, 194, 60], O, 1.6);
    T(g, 'Gelernt an:', 212, 32, 12, B, k); for (let i = 0; i < 3; i++) L(g, [216 + i * 7, 40, 214 + i * 7, 56], B, 1.8); T(g, 'Vorgenommen an:', 212, 74, 12, O, { ...k, m: 98 }); for (let j = 0; j < 12; j++) { const x = 212 + j % 6 * 16, y = 82 + (j / 6 | 0) * 18; for (let i = 0; i < 4; i++) L(g, [x + i * 3, y, x + i * 3 - 1, y + 13], O, 1.3); L(g, [x - 2, y + 11, x + 11, y + 2], O, 1.3); }
    T(g, 'Motto: „Abiläum, 12 Jahre Sitzen“', 14, 134, 12, GR, { ...k, m: 230 }); T(g, 'Motto 2: noch offen (wie alles)', 14, 151, 11, GR, k);
  }),
  tafel_galgen: tafel((g) => {
    T(g, 'Letzte Stunde vor den Ferien', 10, 20, 14, G, k); L(g, [26, 136, 86, 136], W, 2.4); L(g, [44, 136, 44, 38, 96, 38, 96, 50], W, 2.4); L(g, [44, 56, 62, 38], W, 1.8); K(g, 96, 60, 10, null, O, 1.8); L(g, [96, 70, 96, 98], O, 1.8); L(g, [96, 78, 82, 88], O, 1.8); L(g, [96, 78, 110, 88], O, 1.8); L(g, [96, 98, 86, 116], O, 1.8); L(g, [92, 57, 94, 59, 98, 59, 100, 57], O, 1); P(g, 'M92 65Q96 62 100 65', null, O, 1.1);
    [...'_A_MM_E_E_'].forEach((c, i) => { const x = 134 + i * 17.6; L(g, [x, 84, x + 12, 84], W, 2); if (c !== '_') T(g, c, x + 6, 81, 18, W, { ...k, a: 'm' }); }); T(g, 'falsch: N  S  O  K  L', 134, 108, 13, O, k); T(g, 'Tipp: zahlt Miete, hat Blätter', 134, 128, 12, B, { ...k, m: 174 }); T(g, 'Noch ein Bein frei!', 134, 146, 11.5, GR, k);
  }),
  whiteboard: wb((g) => {
    K(g, 158, 74, 50, null, ws, 1.8, 21); T(g, 'Projektwoche', 158, 73, 14, ws, { ...k, a: 'm' }); T(g, '(Ideen)', 158, 87, 10, ws, { ...k, a: 'm' }); for (const [x0, y0, x1, y1] of [[114, 62, 84, 38], [112, 86, 84, 106], [202, 62, 226, 40], [206, 82, 232, 94], [158, 96, 158, 116]]) L(g, [x0, y0, x1, y1], wz, 1.2);
    Z(g, ['Rutsche statt', 'Treppe'], 14, 26, 14, 12, wa, k); Z(g, ['Schulhund', '(3× abgelehnt)'], 12, 112, 14, 12, we, k); Z(g, ['WLAN auch', 'im Keller'], 230, 28, 14, 12, ws, k); Z(g, ['Bäume gießen,', 'nicht andere'], 236, 94, 14, 12, we, { ...k, m: 76 }); T(g, 'Schlafen als Schulfach', 158, 130, 12, wa, { ...k, a: 'm' }); T(g, 'nicht abwischen!!!', 312, 152, 10, wz, { ...k, a: 'r' }); T(g, '← von 2019', 206, 152, 9, wa, { ...k, a: 'r' });
  }),
  wb_vokabeln: wb((g) => {
    T(g, 'Vocabulary, Unit 4', 12, 22, 14, ws, k); L(g, [12, 27, 142, 26], ws, 1.2); [['chalk', 'Kreide'], ['detention', 'Nachsitzen'], ['excuse', 'Ausrede'], ['to postpone', 'verschieben'], ['bell', 'Gong'], ['homework', '(siehe excuse)']].forEach(([a, b], i) => { T(g, a, 14, 46 + i * 17, 12.5, wz, k); T(g, b, 104, 46 + i * 17, 12.5, i === 5 ? wa : we, k); }); L(g, [96, 34, 95, 136], wz, 1);
    R(g, 206, 34, 102, 62, null, ws, 1.4); T(g, 'Test: Freitag', 257, 56, 13, wa, { ...k, a: 'm' }); T(g, 'Nr. 1 bis 60', 257, 72, 11, ws, { ...k, a: 'm' }); T(g, '(wirklich)', 257, 87, 10, ws, { ...k, a: 'm' }); T(g, '„become“ heißt nicht bekommen!', 312, 122, 10.5, wa, { ...k, a: 'r', m: 112 }); T(g, 'HA: WB p. 31', 312, 146, 11, wz, { ...k, a: 'r' });
  }),
  wb_mathe: wb((g) => {
    T(g, 'Lineare Funktionen', 12, 22, 14, ws, k); T(g, 'y = m · x + n', 14, 48, 17, wz, k); T(g, 'm = Steigung, n = wo’s losgeht', 14, 66, 10.5, we, { ...k, m: 160 }); T(g, 'Bsp.: y = 0,5 x + 1', 14, 92, 13, wz, k); T(g, 'x = 4  →  y = 3', 14, 110, 13, wz, k); L(g, [12, 115, 108, 114], we, 1.4); T(g, 'S. 58 / 3 a bis f', 14, 146, 11, wa, k);
    for (let i = 0; i < 8; i++) { L(g, [196 + i * 15, 24, 196 + i * 15, 138], 'rgba(90,100,110,.22)', .7); L(g, [190, 33 + i * 14, 308, 33 + i * 14], 'rgba(90,100,110,.22)', .7); } pfeil(g, 190, 117, 312, 117, wz, 1.4); pfeil(g, 211, 140, 211, 20, wz, 1.4); L(g, [190, 113, 308, 58], wa, 1.8); K(g, 271, 75, 2.6, ws); L(g, [271, 75, 271, 117], ws, .8); L(g, [271, 75, 211, 75], ws, .8); T(g, 'P(4|3)', 276, 88, 10.5, ws, k); T(g, 'x', 304, 131, 11, wz, k); T(g, 'y', 199, 28, 11, wz, k);
  }),
};
