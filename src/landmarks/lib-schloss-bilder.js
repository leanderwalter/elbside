// Gezeichnete Bilder der Schlosskirche: Mosaikschrift, Thesentür, Bogenfeld, Uhr, Fenster, Dachmuster, Grabplatten. Alles eigene Zeichnung.
import { Bogen, tex, rnd } from './lib-schloss.js';
import { THESEN } from './lib-schloss-thesen.js';

// Lombardische Großbuchstaben nach Art des Turmbands, Kästchen 100 hoch: [Breite, dicke Striche, dünne Striche]
const G = {
  I: [44, 'M22 8V92', 'M6 5Q22 12 38 5M6 95Q22 88 38 95'],
  E: [82, 'M62 13C38 2 15 20 15 50C15 80 38 98 64 86', 'M15 50H60M60 42V58M70 6V94'],
  N: [94, 'M20 10V90M22 24C40 2 68 8 68 38V74C68 88 74 94 86 88', 'M6 94Q20 86 34 94M6 6Q14 4 20 10'],
  F: [76, 'M24 8V92M26 13H58', 'M66 4V26M24 50H54M54 40V60M8 95Q24 87 40 95M8 6H30'],
  S: [80, 'M60 20C50 6 20 6 20 28C20 52 62 46 62 70C62 94 26 96 14 80', 'M66 6V28M10 72V94'],
  T: [84, 'M60 20C28 14 16 36 16 58C16 84 42 98 68 82', 'M8 10Q40 20 76 8M76 8V22M68 82V92'],
  B: [80, 'M22 8V92M24 10C60 2 64 44 26 47M26 47C74 42 74 98 22 91', 'M8 5H26M8 95H26'],
  U: [90, 'M20 12V56C20 96 66 96 66 58V12M66 50V84', 'M6 6Q18 4 24 12M52 6Q64 4 70 12M66 84Q74 94 84 88'],
  R: [84, 'M22 8V92M24 10C68 2 68 50 26 50M34 50L70 90', 'M8 5H26M8 95H36M66 92Q76 96 82 88'],
  G: [86, 'M66 18C40 2 15 20 15 52C15 84 40 98 64 88V58', 'M46 54H76M70 8V28'],
  O: [90, 'M45 10C12 10 12 90 45 90C78 90 78 10 45 10', 'M45 16C34 30 34 70 45 84'],
  W: [124, 'M22 14C8 50 14 90 40 90C60 90 60 62 58 14M58 62C60 84 72 90 84 90C110 90 114 48 100 14', 'M12 8Q24 6 28 16M48 8Q58 6 62 14M90 8Q100 6 104 16'],
  H: [84, 'M20 6V92M22 50C40 30 66 36 66 60C66 78 60 88 52 96', 'M6 94Q20 86 34 94M6 4H26'],
  D: [88, 'M26 10C60 8 76 34 70 62C64 92 24 98 17 66C13 42 44 34 68 50', 'M18 4Q22 12 30 10'],
  A: [90, 'M16 90C20 50 36 20 48 12L76 90', 'M26 60H66M22 10H64M22 4V16M6 94H26M66 94H86'],
};
const SPRUCH = 'EIN·FESTE·BURG·IST·UNSER·GOTT·EIN·GUTE·WEHR·UND·WAFFEN:';

export function* kirchenBilder() {
  const B = new Bogen(2048), R = rnd(95), r = {};
  // --- Schriftband, zwei Hälften zu je 2048 Pixeln (zusammen einmal um den Turm) ---
  const H = 136, W = 4096, breite = [...SPRUCH].map((c) => c === '·' || c === ':' ? 40 : G[c][0] + 6), sum = breite.reduce((a, b) => a + b, 0), sc = .78, luft = (W - sum * sc) / breite.length;
  let x = 0; const lage = breite.map((b, i) => { const p = x; x += b * sc + luft; if (i === 6) r.festeMitte = (p + b * sc / 2) / W; return p; });
  const band = (off) => function* (g, w, h) {
    g.fillStyle = '#54555b'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { const q = R(); g.fillStyle = `rgba(${q > .5 ? '150,150,158' : '10,10,14'},${.1 + R() * .16})`; g.fillRect(R() * w | 0, R() * h | 0, 3, 3); if (i % 500 === 499) yield; }
    g.fillStyle = '#d9d2bf'; g.fillRect(0, 0, w, 7); g.fillRect(0, h - 7, w, 7); g.fillStyle = '#8f3a2c'; g.fillRect(0, 10, w, 3); g.fillRect(0, h - 13, w, 3); g.strokeStyle = g.fillStyle = '#efe8d6'; g.lineCap = 'butt'; g.lineJoin = 'round';
    lage.forEach((p, i) => { const c = SPRUCH[i], q = p + luft / 2 - off; if (q > w || q + 140 < 0) return; g.save(); g.translate(q, 22); g.scale(sc, (h - 44) / 100);
      if (c === '·' || c === ':') { for (const y of c === ':' ? [28, 72] : [50]) { g.beginPath(); g.moveTo(17, y - 13); g.lineTo(28, y); g.lineTo(17, y + 13); g.lineTo(6, y); g.fill(); } } else { g.lineWidth = 17; g.stroke(new Path2D(G[c][1])); g.lineWidth = 6; g.stroke(new Path2D(G[c][2])); } g.restore(); });
  };
  r.band1 = yield* B.addS(2048, H, band(0)); yield; r.band2 = yield* B.addS(2048, H, band(2048)); yield;
  // --- Maßwerkfries der Brüstung ---
  r.fries = B.add(768, 128, (g, w, h) => { g.fillStyle = '#6d6251'; g.fillRect(0, 0, w, h); const n = 6, s = w / n; for (let i = 0; i < n; i++) { const X = (i + .5) * s, Y = h / 2; g.fillStyle = '#1d1a17'; for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + k * Math.PI / 2; g.beginPath(); g.arc(X + Math.cos(a) * 23, Y + Math.sin(a) * 23, 19, 0, 7); g.fill(); } g.strokeStyle = '#8d8069'; g.lineWidth = 5; g.beginPath(); g.moveTo(X - 46, Y); g.lineTo(X, Y - 46); g.lineTo(X + 46, Y); g.lineTo(X, Y + 46); g.closePath(); g.stroke(); g.fillStyle = '#7d705b'; g.beginPath(); g.arc(X, Y, 9, 0, 7); g.fill(); g.fillStyle = '#1d1a17'; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.beginPath(); g.moveTo(X + a * 58, Y + b * 20); g.lineTo(X + a * 58, Y + b * 50); g.lineTo(X + a * 30, Y + b * 50); g.fill(); } } g.fillStyle = '#8d8069'; g.fillRect(0, 0, w, 8); g.fillRect(0, h - 8, w, 8); });
  // --- Uhr der Dachreiterseiten ---
  r.uhr = B.add(256, 256, (g, w) => { g.translate(w / 2, w / 2); g.fillStyle = '#4d6f62'; g.fillRect(-w / 2, -w / 2, w, w); g.fillStyle = '#2f4a45'; g.beginPath(); g.arc(0, 0, 122, 0, 7); g.fill(); g.strokeStyle = '#cdbf94'; g.lineWidth = 5; for (const q of [120, 80]) { g.beginPath(); g.arc(0, 0, q, 0, 7); g.stroke(); } g.fillStyle = '#e8dcb4'; g.font = 'bold 28px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, i) => { g.save(); g.rotate(i / 12 * Math.PI * 2); g.translate(0, -99); g.scale(.72, 1); g.fillText(t, 0, 0); g.restore(); }); for (let i = 0; i < 60; i++) { g.save(); g.rotate(i / 60 * Math.PI * 2); g.fillRect(-1.5, -80, 3, i % 5 ? 5 : 10); g.restore(); } }); yield;
  // --- Bogenfeld über der Thesentür: Goldmosaik, Kreuz, Luther und Melanchthon, dahinter die Stadt ---
  r.feld = B.add(512, 320, (g, w, h) => {
    g.fillStyle = '#d9a72e'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { g.fillStyle = `hsla(${40 + R() * 8},80%,${42 + R() * 28}%,.55)`; g.fillRect(R() * w, R() * h, 6, 4); }
    g.fillStyle = '#6d8f73'; g.fillRect(0, h * .56, w, h); g.fillStyle = '#7aa5b5'; g.fillRect(0, h * .64, w, h * .09); g.fillStyle = '#5f8a52'; g.fillRect(0, h * .78, w, h); g.fillStyle = '#8a5a4a'; for (let i = 0; i < 26; i++) { const X = i * 20 + R() * 8, k = 8 + R() * 16; g.fillRect(X, h * .56 - k, 12, k + 4); } g.fillRect(96, h * .4, 9, 60); g.fillRect(112, h * .4, 9, 60); g.fillRect(206, h * .42, 9, 60);
    g.fillStyle = '#5b3b28'; g.fillRect(w / 2 - 8, h * .1, 16, h * .76); g.fillRect(w / 2 - 92, h * .2, 184, 13); g.fillStyle = '#eee2c4'; g.fillRect(w / 2 - 17, h * .11, 34, 11);
    g.fillStyle = '#d8a682'; g.strokeStyle = '#d8a682'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(w / 2 - 82, h * .2); g.lineTo(w / 2 - 16, h * .29); g.lineTo(w / 2 + 16, h * .29); g.lineTo(w / 2 + 82, h * .2); g.stroke(); g.beginPath(); g.ellipse(w / 2, h * .4, 15, 40, 0, 0, 7); g.fill(); g.fillRect(w / 2 - 9, h * .5, 18, h * .32); g.fillStyle = '#efe8dc'; g.fillRect(w / 2 - 17, h * .5, 34, 26); g.fillStyle = '#6a452e'; g.beginPath(); g.arc(w / 2, h * .235, 12, 0, 7); g.fill(); g.fillStyle = '#d8a682'; g.beginPath(); g.arc(w / 2, h * .245, 8, 0, 7); g.fill();
    for (const s of [-1, 1]) { const X = w / 2 + s * 92; g.fillStyle = s < 0 ? '#26262b' : '#2c2522'; g.beginPath(); g.moveTo(X, h * .5); g.quadraticCurveTo(X + s * 34, h * .62, X + s * 62, h * .92); g.lineTo(X - s * 26, h * .92); g.quadraticCurveTo(X - s * 26, h * .6, X, h * .5); g.fill(); g.fillStyle = '#d3a27e'; g.beginPath(); g.arc(X - s * 2, h * .46, 13, 0, 7); g.fill(); g.fillStyle = s < 0 ? '#2b1f18' : '#7a5b3e'; g.beginPath(); g.arc(X, h * .435, 13, 3.1, 6.3); g.fill(); g.fillStyle = s < 0 ? '#f0ead8' : '#b5302a'; g.fillRect(X - s * 40 - 10, h * .62, 22, s < 0 ? 16 : 26); }
    g.strokeStyle = '#8f3a30'; g.lineWidth = 9; g.strokeRect(0, 0, w, h);
  }); yield;
  const schrift = (Z, bg, fg, font, lh, y0) => (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(90,70,40,${R() * .09})`; g.fillRect(R() * w, R() * h, 7, 3); } g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; Z.forEach((z, i) => g.fillText(z, w / 2, y0 + i * lh, w - 10)); };
  r.sturz = B.add(1024, 108, schrift(['FRIDERICVS·GVILELMVS·IV·REX·PORTAM·IN·QVA·MARTINVS·LVTHERVS·A·DOM·MDXVII', 'A·OCTOBR·D·XXXI·INDVLGENTIIS·ROMANIS·IMPVGNANDIS·THESES·AFFIXIT·LXXXXV', 'REFORMATIONIS·SACRORVM·PRAENVNTIAS·INCENDIO·VASTATAM·REFECIT·SIGNIS·EXORNAVIT', 'VALVAS·EX·AERE·FIERI·ATQVE·ILLAS·THESES·INSCRIBI·IVSSIT·A·DOM·MDCCCLVII'], '#d9d2c0', '#5a5348', '600 21px Georgia,serif', 25, 17)); yield;
  r.gold = B.add(256, 120, (g, w, h) => { g.fillStyle = '#cda43c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 700; i++) { g.fillStyle = `hsla(43,70%,${40 + R() * 25}%,.5)`; g.fillRect(R() * w, R() * h, 7, 4); } g.fillStyle = '#5b3f16'; for (let i = 0; i < 6; i++) { const y = 14 + i * 18; for (let X = 12; X < w - 16; X += 11) if (R() > .16) { g.fillRect(X, y, 2.4, 10); if (R() > .4) g.fillRect(X, y + (R() > .5 ? 0 : 8), 7, 2.2); } } }); yield;
  r.luther = B.add(512, 300, schrift(['MARTINI·LVTHERI·S·THEOLO', 'GIÆ·D·CORPVS·H·L·S·E·QVI', 'ANNO·CHRISTI·MDXLVI·XII', 'CAL·MARTII·EISLEBII·IN·PA', 'TRIA·S·M·O·C·V·ANN·LXIII', 'M·II·D·X'], '#4d3f2a', '#c9a35a', '600 34px Georgia,serif', 45, 38)); yield;
  r.melanchthon = B.add(512, 300, schrift(['PHILIPPI·MELANCHTHONIS', 'S·V·CORPVS·H·L·S·E·QVI', 'ANNO·CHRISTI·MDLX·XIII', 'CAL·MAII·IN·HAC·VRBE·M·O', 'C·V·ANN·LXIII', 'M·II·D·II'], '#4d3f2a', '#c9a35a', '600 34px Georgia,serif', 45, 38)); yield;
  // --- Fenster: bleiverglast (außen dunkel) und innen leuchtend bunt ---
  const blei = (dunkel, seed) => (g, w, h) => { const q = rnd(seed); g.fillStyle = dunkel ? '#1f262d' : '#cfd6c8'; g.fillRect(0, 0, w, h); const n = Math.round(h / 21); for (let i = 0; i < w / 10; i++) for (let j = 0; j < n * 2; j++) { const v = q(); g.fillStyle = dunkel ? `hsla(${200 + v * 30},${4 + v * 7}%,${11 + q() * 17}%,.95)` : `hsla(${40 + v * 70},${25 + v * 25}%,${66 + q() * 20}%,1)`; g.fillRect(i * 10, j * 10.5, 10, 10.5); } g.strokeStyle = dunkel ? '#0c0e11' : '#4b4a44'; g.lineWidth = 1.6; for (let j = 0; j < h / 42; j++) for (let i = 0; i < 3; i++) { const X = (i + .5) * w / 3, Y = (j + .5) * 42; g.beginPath(); g.arc(X, Y, 15, 0, 7); g.stroke(); g.beginPath(); g.moveTo(X, Y - 21); g.lineTo(X, Y - 15); g.moveTo(X, Y + 15); g.lineTo(X, Y + 21); g.stroke(); } for (let j = 0; j <= h / 42; j++) { g.beginPath(); g.moveTo(0, j * 42); g.lineTo(w, j * 42); g.stroke(); } };
  r.glas = B.add(128, 640, blei(true, 3)); yield; r.hell = B.add(128, 640, blei(false, 5)); yield;
  const bunt = (seed, thema) => function* (g, w, h) { const q = rnd(seed); g.fillStyle = '#20180f'; g.fillRect(0, 0, w, h); const F = thema; for (let i = 0; i < 1500; i++) { const X = q() * w, Y = q() * h, s = 9 + q() * 13, c = F[q() * F.length | 0]; g.fillStyle = `hsl(${c[0] + q() * 14 - 7},${c[1]}%,${c[2] + q() * 14 - 5}%)`; g.beginPath(); g.moveTo(X, Y - s); g.lineTo(X + s * .8, Y + q() * 4); g.lineTo(X, Y + s); g.lineTo(X - s * .8, Y - q() * 4); g.fill(); if (i % 500 === 499) yield; }
    for (let k = 0; k < 3; k++) { const X = w * (.5 + (k - 1) * .33), Y = h * .47, s = w * .13; g.fillStyle = ['#b3202c', '#e8e2d2', '#1f4fb0'][(k + seed) % 3]; g.beginPath(); g.moveTo(X - s * .7, Y - s * 2.4); g.lineTo(X + s * .7, Y - s * 2.4); g.lineTo(X + s, Y + s * 2.8); g.lineTo(X - s, Y + s * 2.8); g.fill(); g.fillStyle = '#e8c23c'; g.beginPath(); g.arc(X, Y - s * 3.2, s * .85, 0, 7); g.fill(); g.fillStyle = '#e8b48c'; g.beginPath(); g.arc(X, Y - s * 3.1, s * .5, 0, 7); g.fill(); }
    g.strokeStyle = '#120d08'; g.lineWidth = 2.2; for (let i = 0; i < 60; i++) { const X = q() * w, Y = q() * h; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + (q() - .5) * 90, Y + (q() - .5) * 90); g.stroke(); } g.lineWidth = 5; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(k * w / 3, 0); g.lineTo(k * w / 3, h); g.stroke(); } for (let j = 0; j < 13; j++) { g.beginPath(); g.moveTo(0, j * h / 12); g.lineTo(w, j * h / 12); g.stroke(); } };
  const T = [[218, 85, 42], [355, 82, 42], [46, 90, 56], [205, 75, 62], [285, 50, 44], [135, 45, 36], [40, 40, 82]];
  r.bunt1 = yield* B.addS(256, 640, bunt(11, T)); yield; r.bunt2 = yield* B.addS(256, 640, bunt(12, [[355, 82, 42], [46, 90, 56], [218, 85, 42], [20, 80, 50], [40, 40, 82]])); yield; r.bunt3 = yield* B.addS(256, 640, bunt(13, [[218, 85, 42], [190, 70, 45], [46, 90, 56], [285, 50, 44], [40, 40, 82]])); yield;
  r.rosette = B.add(192, 192, (g, w) => { g.fillStyle = '#171b20'; g.fillRect(0, 0, w, w); g.translate(w / 2, w / 2); for (let k = 0; k < 6; k++) { g.rotate(Math.PI / 3); g.fillStyle = `hsl(${205 + k * 8},25%,24%)`; g.beginPath(); g.arc(0, -52, 30, 0, 7); g.fill(); g.strokeStyle = '#6b6050'; g.lineWidth = 9; g.stroke(); } });
  // rankenbemalter Gewölbestreifen
  r.ranke = B.add(96, 640, (g, w, h) => { g.fillStyle = '#3a5663'; g.fillRect(0, 0, w, h); g.fillStyle = '#b8482f'; g.fillRect(0, 0, 9, h); g.fillRect(w - 9, 0, 9, h); g.fillStyle = '#e2c98a'; g.fillRect(11, 0, 3, h); g.fillRect(w - 14, 0, 3, h); g.strokeStyle = '#d8d2b0'; g.lineWidth = 5; g.beginPath(); for (let y = 0; y <= h; y += 6) g.lineTo(w / 2 + Math.sin(y / 32) * 18, y); g.stroke(); for (let y = 16; y < h; y += 50) for (const s of [-1, 1]) { g.fillStyle = s > 0 ? '#c9a44c' : '#9db08a'; g.beginPath(); g.ellipse(w / 2 + s * 17, y + (s > 0 ? 25 : 0), 9, 14, s * .6, 0, 7); g.fill(); } });
  r.weiss = B.add(16, 16, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 16, 16); });
  r.tex = B.texture(); return r;
}

/** Bronzene Thesentür, 1536 × 2048: sechs Bahnen mit allen 95 Thesen (lateinisch), gedrehte Säulchen, Musikanten, unten Kassetten */
export function* thesenTuer() {
  const c = document.createElement('canvas'), W = c.width = 1536, H = c.height = 2048, g = c.getContext('2d'), R = rnd(1517);
  g.fillStyle = '#2f3230'; g.fillRect(0, 0, W, H); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${R() > .6 ? '70,96,84' : '14,14,13'},${R() * .16})`; g.fillRect(R() * W, R() * H, 2 + R() * 22, 2 + R() * 60); if (i % 346 === 345) yield; } yield;
  const X0 = 26, B = (W - 2 * X0) / 6, Y0 = 215, Y1 = 1690, lh = 18.6, font = '600 16.5px "Palatino Linotype",Palatino,Georgia,serif'; g.font = font; g.textBaseline = 'alphabetic';
  // Text umbrechen und auf sechs Bahnen verteilen
  const bw = B - 62, Z = []; for (const [i, t] of THESEN.entries()) { let z = `${i + 1}. `; for (const w of t.split(' ')) { if (g.measureText(z + w).width > bw) { Z.push([z, 0]); z = ''; } z += w + ' '; } Z.push([z, 1]); yield; } yield; const je = Math.ceil(Z.length / 6), fit = Math.min(1, (Y1 - Y0 - 40) / (je * lh)), L = lh * fit;
  for (let k = 0; k < 6; k++) { const x = X0 + k * B; // Bahn mit Kielbogen
    g.save(); g.beginPath(); g.moveTo(x + 18, Y1); g.lineTo(x + 18, Y0 - 5); g.quadraticCurveTo(x + 30, Y0 - 78, x + B / 2, Y0 - 128); g.quadraticCurveTo(x + B - 30, Y0 - 78, x + B - 18, Y0 - 5); g.lineTo(x + B - 18, Y1); g.closePath(); g.fillStyle = 'rgba(8,10,10,.45)'; g.fill(); g.strokeStyle = '#6f6a58'; g.lineWidth = 7; g.stroke(); g.strokeStyle = '#171816'; g.lineWidth = 2; g.stroke(); g.restore();
    for (let i = 0; i < je; i++) { const z = Z[k * je + i]; if (!z) break; const y = Y0 + 26 + i * L; g.fillStyle = '#0a0b0b'; g.fillText(z[0], x + 32, y + 2); g.fillStyle = '#8f957f'; g.fillText(z[0], x + 31, y); } yield; } yield;
  for (let k = 0; k <= 6; k++) for (const s of k === 3 ? [-9, 9] : [k === 0 ? 8 : k === 6 ? -8 : 0]) { const x = X0 + k * B + s; const q = g.createLinearGradient(x - 9, 0, x + 9, 0); q.addColorStop(0, '#15130f'); q.addColorStop(.45, '#8a7452'); q.addColorStop(1, '#1b1813'); g.fillStyle = q; g.fillRect(x - 9, 235, 18, 1490); g.strokeStyle = 'rgba(10,8,6,.75)'; g.lineWidth = 5; for (let y = 260; y < 1650; y += 20) { g.beginPath(); g.moveTo(x - 9, y + 9); g.lineTo(x + 9, y - 6); g.stroke(); } g.fillStyle = '#6b5a40'; g.fillRect(x - 16, 222, 32, 26); g.fillRect(x - 14, 1650, 28, 14); g.fillRect(x - 15, 1712, 30, 26);
    // musizierende Engel auf den Kapitellen
    g.fillStyle = '#7d6f56'; g.beginPath(); g.moveTo(x - 17, 222); g.lineTo(x - 11, 128); g.lineTo(x + 11, 128); g.lineTo(x + 17, 222); g.fill(); g.beginPath(); g.arc(x, 112, 14, 0, 7); g.fill(); g.strokeStyle = '#a3936f'; g.lineWidth = 6; g.beginPath(); g.moveTo(x - 16, 150); g.lineTo(x + (k % 2 ? 26 : 12), 142 + k % 3 * 12); g.stroke(); } yield;
  g.fillStyle = '#5c513d'; for (let k = 0; k < 12; k++) { const x = X0 + (k + .5) * B / 2; g.beginPath(); g.arc(x, 52, 22, 0, 7); g.fill(); g.beginPath(); g.arc(x - 24, 74, 11, 0, 7); g.arc(x + 24, 74, 11, 0, 7); g.fill(); } g.strokeStyle = '#7c6f55'; g.lineWidth = 12; g.strokeRect(6, 6, W - 12, H - 12); g.lineWidth = 8; g.beginPath(); g.moveTo(W / 2, 0); g.lineTo(W / 2, H); g.stroke(); g.fillStyle = '#6a5d46'; g.fillRect(12, 1738, W - 24, 20); g.fillStyle = '#121211'; g.fillRect(W / 2 - 3, 0, 6, H);
  for (let k = 0; k < 6; k++) { const x = X0 + k * B + 22; g.fillStyle = '#1c211f'; g.fillRect(x, 1790, B - 44, 210); g.strokeStyle = '#6f654e'; g.lineWidth = 9; g.strokeRect(x, 1790, B - 44, 210); g.strokeStyle = '#0d0d0c'; g.lineWidth = 3; g.strokeRect(x + 12, 1802, B - 68, 186); }
  g.fillStyle = '#17150f'; g.beginPath(); g.arc(W / 2 + 34, 1180, 11, 0, 7); g.fill(); return tex(c);
}

/** glasierte Dachziegel: Rautennetz blauviolett auf Rotbraun, weiße Punkte. Eine Kachel = 2,4 × 2,4 m */
export function dachMuster() {
  const c = document.createElement('canvas'), S = c.width = c.height = 512, g = c.getContext('2d'), R = rnd(77), nx = 14, ny = 16, tw = S / nx, th = S / ny;
  g.fillStyle = '#2a1512'; g.fillRect(0, 0, S, S);
  for (let j = ny; j >= -1; j--) for (let i = -1; i <= nx; i++) { const o = (j + 32) % 2 ? .5 : 0, X = (i + o) * tw, Y = j * th, u = ((i + o + nx * 2) % (nx / 2)) - nx / 4, v = ((j + ny * 2) % (ny / 2)) - ny / 4, m = Math.abs(u) / (nx / 4) + Math.abs(v) / (ny / 4);
    let col = ['#4d2320', '#552823', '#451e1d', '#4b2422'][R() * 4 | 0]; if (m > .74 && m < 1.12) col = ['#4b3b42', '#53434a', '#41343b'][R() * 3 | 0]; else if (m > 1.12 && m < 1.45) col = ['#7d3527', '#863b2a'][R() * 2 | 0]; if (m < .13) col = '#b9ad98'; else if (m < .42) col = ['#23231f', '#2b2a26'][R() * 2 | 0];
    g.fillStyle = 'rgba(12,5,5,.8)'; g.beginPath(); g.roundRect(X, Y - 3, tw, th * 1.5 + 4, [0, 0, tw / 2, tw / 2]); g.fill(); g.fillStyle = col; g.beginPath(); g.roundRect(X + 1, Y - 4, tw - 2, th * 1.45, [0, 0, tw / 2, tw / 2]); g.fill(); g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(X + 4, Y + th * .5, 4, th * .5); }
  return tex(c, true);
}
