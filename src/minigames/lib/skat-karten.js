// Wolfgangs Seniorenblatt: 32 Karten und Rückseite als Holzschnitt auf Canvas gezeichnet, ein Bogen (Atlas) 2048 x 2048, dazu Bierdeckel.
export const KW = 256, KH = 400, SPALTEN = 8, BOGEN = 2048;
const TINTE = '#1d1713', ROT = '#a5261b', PAPIER = '#f3e8cf', OCKER = '#d09a35', BLAU = '#3f6272', GRUEN = '#5d7044', HAUT = '#eec9a0', DUNKELROT = '#7d2219';
/** Farbzeichen als SVG-Pfade im Einheitsquadrat, Mitte (0,0) */
export const ZEICHEN = [
  'M.05,.12C.12,.3,.14,.42,.2,.5L-.2,.5C-.14,.42,-.12,.3,-.05,.12C-.16,.34,-.5,.3,-.5,.05C-.5,-.17,-.28,-.24,-.14,-.12C-.3,-.24,-.24,-.5,0,-.5C.24,-.5,.3,-.24,.14,-.12C.28,-.24,.5,-.17,.5,.05C.5,.3,.16,.34,.05,.12Z',
  'M0,-.5C.12,-.27,.48,-.1,.48,.14C.48,.36,.2,.4,.055,.2C.08,.34,.13,.44,.19,.5L-.19,.5C-.13,.44,-.08,.34,-.055,.2C-.2,.4,-.48,.36,-.48,.14C-.48,-.1,-.12,-.27,0,-.5Z',
  'M0,.48C-.1,.26,-.5,.06,-.5,-.2C-.5,-.46,-.14,-.52,0,-.24C.14,-.52,.5,-.46,.5,-.2C.5,.06,.1,.26,0,.48Z',
  'M0,-.5C.09,-.26,.22,-.1,.39,0C.22,.1,.09,.26,0,.5C-.09,.26,-.22,.1,-.39,0C-.22,-.1,-.09,-.26,0,-.5Z',
];
export const FARBTON = [TINTE, TINTE, ROT, ROT];
export const svg = (s, px = 28, col) => s === 4 ? `<svg width="${px}" height="${px}" viewBox="-.55 -.55 1.1 1.1">${ZEICHEN.map((z, i) => `<path transform="translate(${i % 2 ? .26 : -.26} ${i > 1 ? .26 : -.26}) scale(.46)" d="${z}" fill="${col ?? FARBTON[i]}"/>`).join('')}</svg>` : `<svg width="${px}" height="${px}" viewBox="-.55 -.55 1.1 1.1"><path d="${ZEICHEN[s]}" fill="${col ?? FARBTON[s]}"/></svg>`;
const pfade = () => ZEICHEN.map((z) => new Path2D(z));

/** Zeichenwerkzeug: Messer (sich verjüngende Schnitte), Flächen mit leichtem Wackeln, Schraffuren */
export function werkzeug(g, seed = 7) {
  let a = seed >>> 0; const r = (x = 0, y = 1) => { a = a * 1664525 + 1013904223 >>> 0; return x + a / 4294967296 * (y - x); }, Z = pfade();
  const W = {
    r, g,
    /** sich verjüngender Schnitt durch Punkte [x,y,...] */
    schnitt(p, w = 3, col = TINTE, enden = .12) {
      const n = p.length / 2, q = []; for (let i = 0; i < n - 1; i++) for (let k = 0; k < 6; k++) { const t = k / 6, i0 = Math.max(0, i - 1), i2 = i + 1, i3 = Math.min(n - 1, i + 2), f = (o) => { const [A, B, C, D] = [p[i0 * 2 + o], p[i * 2 + o], p[i2 * 2 + o], p[i3 * 2 + o]]; return .5 * (2 * B + (C - A) * t + (2 * A - 5 * B + 4 * C - D) * t * t + (3 * B - A - 3 * C + D) * t * t * t); }; q.push([f(0), f(1)]); } q.push([p[n * 2 - 2], p[n * 2 - 1]]);
      const L = [], R = []; q.forEach((c, i) => { const u = q[Math.max(0, i - 1)], v = q[Math.min(q.length - 1, i + 1)], dx = v[0] - u[0], dy = v[1] - u[1], l = Math.hypot(dx, dy) || 1, t = i / (q.length - 1), b = w / 2 * (enden + (1 - enden) * Math.sin(Math.PI * Math.min(1, Math.max(0, t * .94 + .03))) ** .6) * r(.86, 1.14); L.push([c[0] - dy / l * b, c[1] + dx / l * b]); R.unshift([c[0] + dy / l * b, c[1] - dx / l * b]); });
      g.fillStyle = col; g.beginPath(); [...L, ...R].forEach((c, i) => i ? g.lineTo(c[0], c[1]) : g.moveTo(c[0], c[1])); g.fill(); return W;
    },
    /** weiche Fläche durch Punkte, mit Umriss */
    form(p, fill, line = 3, zu = true) { const n = p.length / 2, X = (i) => p[(i % n) * 2], Y = (i) => p[(i % n) * 2 + 1]; g.beginPath(); g.moveTo((X(0) + X(1)) / 2, (Y(0) + Y(1)) / 2); for (let i = 1; i <= n; i++) g.quadraticCurveTo(X(i), Y(i), (X(i) + X(i + 1)) / 2, (Y(i) + Y(i + 1)) / 2); if (zu) g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.lineWidth = line; g.strokeStyle = TINTE; g.lineJoin = 'round'; g.stroke(); } return W; },
    eck(p, fill, line = 3) { g.beginPath(); for (let i = 0; i < p.length; i += 2) i ? g.lineTo(p[i] + r(-.6, .6), p[i + 1] + r(-.6, .6)) : g.moveTo(p[0], p[1]); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.lineWidth = line; g.strokeStyle = TINTE; g.lineJoin = 'miter'; g.stroke(); } return W; },
    kreis(x, y, rx, ry, fill, line = 3) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.lineWidth = line; g.strokeStyle = TINTE; g.stroke(); } return W; },
    /** parallele Schnitte in der aktuellen Beschneidung */
    schraff(x0, y0, x1, y1, schritt, winkel, w = 1.6, col = TINTE, biegung = 0) { const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, R = Math.hypot(x1 - x0, y1 - y0) / 2, c = Math.cos(winkel), s = Math.sin(winkel); for (let d = -R; d <= R; d += schritt) { const o = r(-.5, .5), h = Math.sqrt(Math.max(0, R * R - d * d)) * r(.86, 1); W.schnitt([cx - s * (d + o) - c * h, cy + c * (d + o) - s * h, cx - s * (d + biegung), cy + c * (d + biegung), cx - s * (d - o) + c * h, cy + c * (d - o) + s * h], w, col); } return W; },
    drin(pfad, f) { g.save(); g.beginPath(); pfad(); g.clip(); f(); g.restore(); return W; },
    zeichen(s, x, y, gr, o = {}) {
      g.save(); g.translate(x, y); if (o.um) g.rotate(Math.PI); g.scale(gr, gr); g.fillStyle = o.col ?? FARBTON[s]; g.fill(Z[s]); g.restore();
      if (gr > 26 && !o.glatt) { g.save(); g.translate(x, y); if (o.um) g.rotate(Math.PI); g.save(); g.scale(gr, gr); g.clip(Z[s]); g.restore(); const n = Math.min(7, Math.round(gr / 11)); for (let i = 0; i < n; i++) { const t = i / n, yy = gr * (-.3 + t * .55), l = gr * (.05 + .1 * Math.sin(t * 3)); W.schnitt([gr * .43, yy - l * .3, gr * .3, yy + l * .2, gr * (.26 - l / gr * .4), yy + l * .7], Math.max(1.3, gr * .032), o.hell ?? PAPIER); } g.restore(); } return W;
    },
    text(s, x, y, px, col = TINTE, o = {}) { g.save(); g.translate(x, y); if (o.um) g.rotate(Math.PI); if (o.dreh) g.rotate(o.dreh); g.scale(o.eng ?? 1, 1); g.font = `${o.fett ?? 900} ${px}px ${o.font ?? 'Georgia, "Palatino Linotype", Palatino, "Times New Roman", serif'}`; g.textAlign = o.links ? 'left' : 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(s, 0, 0); g.restore(); return W; },
  };
  return W;
}

function papier(g, W, x, y, w, h, rad = 17) {
  g.fillStyle = PAPIER; g.beginPath(); g.roundRect(x, y, w, h, rad); g.fill(); g.save(); g.clip();
  for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${W.r() < .5 ? '120,86,40' : '255,250,235'},${W.r(.02, .07)})`; const l = W.r(3, 26); g.save(); g.translate(x + W.r(0, w), y + W.r(0, h)); g.rotate(W.r(0, 3)); g.fillRect(-l / 2, 0, l, W.r(.6, 1.6)); g.restore(); }
  const v = g.createRadialGradient(x + w / 2, y + h / 2, h * .3, x + w / 2, y + h / 2, h * .66); v.addColorStop(0, 'rgba(150,105,45,0)'); v.addColorStop(1, 'rgba(150,105,45,.2)'); g.fillStyle = v; g.fillRect(x, y, w, h); g.restore();
}
/** Druckfehler: feine Kerben und Tintenspritzer, damit es gestempelt wirkt */
function abdruck(W, w, h) { for (let i = 0; i < 46; i++) { const x = W.r(12, w - 12), y = W.r(12, h - 12), l = W.r(2, 9), b = W.r(-.5, .5); W.schnitt([x, y, x + l * .5, y + b, x + l, y + b * 2], W.r(.6, 1.5), `rgba(243,232,207,${W.r(.35, .8)})`); } }

// --- Figuren: oberer Halbkörper im Feld x 54..202, y 20..200, Mitte x = 128 -------------------------------------------------
const KLEID = [[GRUEN, OCKER], [BLAU, PAPIER], [ROT, OCKER], [OCKER, ROT]];
function gesicht(W, d, o = {}) { // d = Blickrichtung ±1
  const x = 128, y = 104; W.form([x - 25, y - 26, x + 25, y - 26, x + 27, y + 6, x + 15, y + 34, x - 15, y + 34, x - 27, y + 6], HAUT, 3);
  const e = x + d * 5; for (const k of [-1, 1]) { const ex = e + k * 11.5; W.schnitt([ex - 7, y - 11 + (o.boese ? k * d * 2 : 0), ex, y - 14, ex + 7, y - 11 - (o.boese ? k * d * 2 : 0)], 3.4); W.schnitt([ex - 6.5, y - 3, ex, y - 6.4, ex + 6.5, y - 3], 2.4); W.kreis(ex + d * 1.6, y - 2.6, 2.7, 3, TINTE, 0); W.schnitt([ex - 5, y + 2, ex, y + 3.4, ex + 5, y + 1.6], 1.2); }
  W.schnitt([e + d * 1, y - 5, e + d * 8.5, y + 9, e + d * 1.5, y + 11.5], 2.6); // Nase
  for (let i = 0; i < 6; i++) W.schnitt([x - d * (25 - i * .8), y - 10 + i * 6.4, x - d * (18 - i * .5), y - 8 + i * 6.2, x - d * (13 - i * .2), y - 5 + i * 6], 1.5); // Schattenseite
  if (!o.bart) W.schnitt([e - 8, y + 19, e + d, y + 21, e + 8, y + 18.5], 2.8, o.lippe ?? TINTE); if (!o.bart) W.schnitt([e - 4, y + 25.5, e, y + 26.5, e + 4, y + 25.5], 1.4);
}
function rumpf(W, s, stil) {
  const [A, B] = KLEID[s], g = W.g; W.form([46, 214, 60, 168, 92, 150, 128, 146, 164, 150, 196, 168, 210, 214, 128, 232], A, 3.4);
  W.drin(() => { g.moveTo(54, 204); g.lineTo(66, 168); g.lineTo(100, 150); g.lineTo(128, 146); g.lineTo(156, 150); g.lineTo(190, 168); g.lineTo(202, 204); }, () => {
    for (let i = 0; i < 9; i++) { W.schnitt([60 + i * 5, 206, 66 + i * 4.4, 184 - i, 78 + i * 3, 164 - i * 1.4], 2.2); W.schnitt([196 - i * 5, 206, 190 - i * 4.4, 184 - i, 178 - i * 3, 164 - i * 1.4], i < 5 ? 3 : 1.8); } });
  if (stil === 'bube') { W.eck([112, 150, 144, 150, 150, 204, 106, 204], B, 2.6); for (let i = 0; i < 4; i++) { W.kreis(128, 160 + i * 12, 3, 3, TINTE, 0); W.schnitt([109, 163 + i * 12, 128, 166 + i * 12, 147, 163 + i * 12], 1.5); } W.form([98, 150, 112, 140, 128, 152, 144, 140, 158, 150, 144, 160, 128, 156, 112, 160], PAPIER, 2.6); }
  if (stil === 'dame') { W.form([98, 152, 128, 138, 158, 152, 152, 188, 128, 200, 104, 188], HAUT, 2.6); W.form([92, 178, 110, 184, 128, 180, 146, 184, 164, 178, 166, 208, 90, 208], B, 2.8); for (let i = 0; i < 3; i++) { W.schnitt([116, 186 + i * 7, 128, 189 + i * 7, 140, 192 + i * 7], 2); W.schnitt([140, 186 + i * 7, 128, 189 + i * 7, 116, 192 + i * 7], 2); } for (let i = 0; i < 9; i++) { const t = i / 8 * Math.PI; W.kreis(128 - Math.cos(t) * 23, 152 + Math.sin(t) * 13, 3.1, 3.1, i % 2 ? OCKER : PAPIER, 1.6); } }
  if (stil === 'koenig') { W.form([74, 156, 100, 146, 128, 160, 156, 146, 182, 156, 176, 184, 150, 178, 128, 196, 106, 178, 80, 184], PAPIER, 3); for (const [x, y] of [[84, 168], [98, 160], [104, 172], [152, 172], [158, 160], [172, 168], [92, 176], [164, 176]]) W.schnitt([x, y - 5, x + .6, y, x, y + 6], 4); W.kreis(128, 192, 9, 9, OCKER, 2.6); W.kreis(128, 192, 3.4, 3.4, ROT, 1.4); }
}
function haar(W, d, col, lang) { for (const k of [-1, 1]) { const x = 128 + k * 27; W.form([x - k * 4, 74, x + k * 8, 84, x + k * 10, 108, x + k * (lang ? 12 : 7), lang ? 148 : 128, x - k * 6, lang ? 150 : 130, x - k * 3, 104], col, 2.8); for (let i = 0; i < 4; i++) W.schnitt([x - k * 1 + k * i * 2.4, 82 + i * 2, x + k * i * 3, 104, x - k * 3 + k * i * 3.4, (lang ? 144 : 124) - i], 1.5); } }
function bube(W, s) {
  const d = s % 2 ? 1 : -1, [A, B] = KLEID[s]; rumpf(W, s, 'bube'); haar(W, d, s === 0 ? '#3a2a1e' : s === 1 ? OCKER : s === 2 ? '#7a4a26' : '#c9a25c', false); gesicht(W, d);
  W.form([96, 80, 100, 56, 128, 46, 158, 54, 164, 78, 148, 84, 128, 79, 108, 84], B === PAPIER ? ROT : B, 3.2); for (let i = 0; i < 5; i++) W.schnitt([104 + i * 11, 79, 106 + i * 10.5, 66, 112 + i * 8, 54], 1.7); W.form([92, 82, 128, 72, 164, 82, 166, 90, 128, 82, 90, 90], A, 2.8);
  const f = 128 - d * 30; W.form([f, 74, f - d * 14, 50, f - d * 4, 24, f + d * 12, 32, f + d * 10, 56], s === 3 ? BLAU : PAPIER, 2.6); for (let i = 0; i < 6; i++) W.schnitt([f - d * 2 + d * i * .8, 66 - i * 6, f - d * (9 - i), 58 - i * 5.4], 1.4); W.schnitt([f + d * 2, 78, f - d * 3, 50, f + d * 4, 30], 2);
  const x = 128 + d * 53, y = 166; // Handwerkszeug
  if (s === 0) { W.form([x - 14, y - 34, x + 14, y - 34, x + 16, y + 20, x - 16, y + 20], OCKER, 3); W.form([x - 17, y - 38, x - 8, y - 48, x, y - 44, x + 9, y - 49, x + 18, y - 38, x + 8, y - 30, x - 8, y - 30], PAPIER, 2.8); W.form([x + d * 15, y - 24, x + d * 28, y - 20, x + d * 27, y + 6, x + d * 15, y + 10], null, 4); for (let i = 0; i < 3; i++) W.schnitt([x - 8 + i * 8, y - 26, x - 8 + i * 8, y - 8, x - 8 + i * 8, y + 12], 2.2); }
  if (s === 1) { W.form([x - 6, y + 30, x - 12, y - 20, x + 2, y - 74, x + 15, y - 24, x + 4, y + 26], PAPIER, 2.8); for (let i = 0; i < 9; i++) { W.schnitt([x, y - 56 + i * 7, x - 8, y - 46 + i * 7], 1.5); W.schnitt([x + 1, y - 56 + i * 7, x + 10, y - 47 + i * 7], 1.5); } W.schnitt([x + 1, y - 66, x, y, x - 1, y + 40], 3); }
  if (s === 2) { W.schnitt([x, y + 36, x + 3, y, x, y - 34], 4, GRUEN); W.form([x, y + 6, x + 16, y - 4, x + 22, y + 8, x + 8, y + 16], GRUEN, 2.2); W.kreis(x, y - 46, 17, 16, ROT, 3); W.schnitt([x - 9, y - 48, x, y - 56, x + 9, y - 47, x + 2, y - 38, x - 6, y - 44, x + 1, y - 49], 2.6, PAPIER); }
  if (s === 3) { W.eck([x - 4, y - 40, x + 4, y - 40, x + 5, y + 36, x - 5, y + 36], '#8a5a30', 2.6); W.eck([x - 21, y - 58, x + 17, y - 58, x + 17, y - 36, x - 21, y - 36], '#8b8f92', 3); for (let i = 0; i < 5; i++) W.schnitt([x - 17 + i * 7, y - 54, x - 16 + i * 7, y - 40], 1.8); }
  W.form([x - 11, y + 4, x + 10, y + 1, x + 13, y + 15, x + 2, y + 24, x - 12, y + 20], HAUT, 2.8); for (let i = 0; i < 3; i++) W.schnitt([x - 8, y + 8 + i * 4.6, x, y + 7 + i * 4.6, x + 9, y + 8 + i * 4.4], 1.5);
}
function dame(W, s) {
  const d = s % 2 ? -1 : 1, [A, B] = KLEID[s]; rumpf(W, s, 'dame'); haar(W, d, ['#4a2f1d', '#2b211b', '#b98434', '#8d4a22'][s], true); gesicht(W, d, { lippe: ROT });
  if (s % 2 === 0) { // breiter Federhut
    W.form([72, 82, 84, 58, 128, 48, 176, 56, 188, 78, 160, 74, 128, 72, 98, 78], s ? ROT : DUNKELROT, 3.4); for (let i = 0; i < 9; i++) W.schnitt([86 + i * 10.5, 74 - (i > 2 && i < 7 ? 3 : 0), 90 + i * 9.6, 66, 98 + i * 7.6, 57], 1.6);
    for (let k = 0; k < 3; k++) { const x = 128 + d * (k * 20 - 14), y = 50 - k * 3; W.form([x, y, x - d * 13, y - 14, x - d * 6, y - 28, x + d * 12, y - 24, x + d * 10, y - 6], [PAPIER, OCKER, PAPIER][k], 2.6); for (let i = 0; i < 4; i++) W.schnitt([x + d * (i * 3 - 3), y - 4 - i, x + d * (i * 2 - 5), y - 20 + i], 1.4); }
  } else { // Haube
    W.form([90, 92, 88, 58, 128, 40, 168, 58, 166, 92, 152, 76, 128, 68, 104, 76], PAPIER, 3.2); for (let i = 0; i < 7; i++) W.schnitt([98 + i * 10, 74 - Math.sin(i / 6 * 3.1) * 7, 101 + i * 9, 62 - Math.sin(i / 6 * 3.1) * 6, 108 + i * 6.6, 50], 1.6); W.schnitt([92, 86, 104, 68, 128, 61, 152, 68, 164, 86], 5, s === 1 ? BLAU : OCKER); for (let i = 0; i < 5; i++) W.kreis(104 + i * 12, 67 - Math.sin(i / 4 * 3.1) * 5, 2.6, 2.6, i % 2 ? ROT : PAPIER, 1.4);
  }
  const x = 128 + d * 50, y = 172; // Blume, Fächer, Kelch, Brief
  if (s === 0) { W.schnitt([x, y + 26, x - d * 3, y - 10, x + d * 2, y - 36], 3.4, GRUEN); for (let i = 0; i < 6; i++) { const t = i / 6 * 6.283; W.kreis(x + d * 2 + Math.cos(t) * 9, y - 42 + Math.sin(t) * 9, 6, 6, PAPIER, 2); } W.kreis(x + d * 2, y - 42, 5.6, 5.6, OCKER, 2); }
  if (s === 1) { for (let i = 0; i < 7; i++) { const t = -1.1 + i * .37, c = Math.sin(t), k = Math.cos(t); W.eck([x, y + 6, x + c * 44 - 7, y - k * 44, x + c * 44 + 7, y - k * 44], i % 2 ? BLAU : PAPIER, 2); } }
  if (s === 2) { W.form([x - 15, y - 44, x + 15, y - 44, x + 12, y - 16, x, y - 8, x - 12, y - 16], OCKER, 3); W.eck([x - 3, y - 12, x + 3, y - 12, x + 4, y + 26, x - 4, y + 26], OCKER, 2.4); W.kreis(x, y - 43, 14, 4.4, ROT, 2.4); for (let i = 0; i < 3; i++) W.schnitt([x + 3 + i * 3.4, y - 34, x + 3 + i * 2.8, y - 18], 1.7); }
  if (s === 3) { g3(W, x, y); }
  W.form([x - 10, y + 5, x + 9, y + 2, x + 12, y + 14, x + 1, y + 22, x - 11, y + 18], HAUT, 2.6); for (let i = 0; i < 3; i++) W.schnitt([x - 7, y + 8 + i * 4, x + 8, y + 7.6 + i * 4], 1.4);
}
function g3(W, x, y) { W.eck([x - 20, y - 40, x + 16, y - 46, x + 20, y - 10, x - 15, y - 4], PAPIER, 2.6); for (let i = 0; i < 4; i++) W.schnitt([x - 13 + i, y - 33 + i * 7, x + 11 + i, y - 37 + i * 7], 1.7); W.kreis(x + 11, y - 13, 5, 5, ROT, 2); }
function koenig(W, s) {
  const d = s % 2 ? 1 : -1, bart = ['#d8d0c0', '#2c211a', '#8a4a22', '#b9853a'][s]; rumpf(W, s, 'koenig'); haar(W, d, bart, false); gesicht(W, d, { bart: true, boese: s === 1 });
  const e = 128 + d * 4; W.form(s % 2 ? [102, 112, 116, 118, e, 119, 140, 118, 154, 112, 150, 146, 128, 166, 106, 146] : [103, 112, 116, 119, e, 120, 140, 119, 153, 112, 158, 148, 142, 158, 128, 172, 114, 158, 98, 148], bart, 3); for (let i = 0; i < 8; i++) W.schnitt([106 + i * 6.4, 121, 108 + i * 5.8, 138, 115 + i * 3.8, 154], 1.8); W.form([e - 20, 119, e - 8, 112, e, 116, e + 8, 112, e + 20, 119, e + 8, 122, e, 119, e - 8, 122], bart, 2.4); W.schnitt([e - 6, 126, e, 128, e + 6, 126], 3, DUNKELROT);
  if (s === 0 || s === 2) { W.eck([92, 78, 86, 40, 107, 58, 128, 30, 149, 58, 170, 40, 164, 78], OCKER, 3.4); W.eck([92, 72, 164, 72, 164, 84, 92, 84], ROT, 2.8); for (const [x, y] of [[86, 38], [128, 28], [170, 38]]) W.kreis(x, y, 5, 5, PAPIER, 2.4); for (let i = 0; i < 6; i++) W.schnitt([100 + i * 11, 68, 101 + i * 10.6, 58], 1.8); for (let i = 0; i < 4; i++) W.kreis(103 + i * 17, 78, 3, 3, PAPIER, 1.4); }
  else { W.form([84, 82, 88, 50, 128, 36, 168, 50, 172, 82, 128, 76], s === 1 ? '#2b2320' : DUNKELROT, 3.4); W.form([82, 84, 100, 72, 128, 70, 156, 72, 174, 84, 156, 88, 128, 82, 100, 88], PAPIER, 2.8); for (let i = 0; i < 7; i++) W.schnitt([92 + i * 12, 76 - (i > 1 && i < 5 ? 2 : 0), 93 + i * 11.8, 83 - (i > 1 && i < 5 ? 3 : 0)], 3); for (let i = 0; i < 6; i++) W.schnitt([100 + i * 11, 67, 104 + i * 9.6, 56, 110 + i * 7, 47], 1.7, s === 1 ? '#8d8272' : TINTE); W.kreis(128, 44, 7, 7, OCKER, 2.6); }
  const x = 128 + d * 54, y = 168; if (s % 2) { W.eck([x - 5, y - 78, x, y - 92, x + 5, y - 78, x + 5, y - 6, x - 5, y - 6], '#c8ccca', 2.8); W.schnitt([x, y - 82, x, y - 40, x, y - 8], 1.8); W.eck([x - 17, y - 8, x + 17, y - 8, x + 17, y, x - 17, y], OCKER, 2.6); W.kreis(x, y + 27, 6, 6, OCKER, 2.4); } else { W.eck([x - 3.4, y - 56, x + 3.4, y - 56, x + 4, y + 34, x - 4, y + 34], OCKER, 2.6); W.zeichen(s, x, y - 70, 34, { glatt: true }); }
  W.form([x - 11, y + 2, x + 10, y - 1, x + 13, y + 13, x + 2, y + 22, x - 12, y + 18], HAUT, 2.8); for (let i = 0; i < 3; i++) W.schnitt([x - 8, y + 6 + i * 4.6, x + 9, y + 6 + i * 4.4], 1.5);
}
/** weiß in die großen Asse geschnittene Bilder */
function assbild(W, s, g) {
  const P = PAPIER, y = 210;
  if (s === 0) { W.eck([112, y + 30, 112, y - 28, 144, y - 28, 144, y + 30], P, 0).eck([108, y - 28, 148, y - 28, 145, y - 35, 111, y - 35], P, 0).form([113, y - 36, 110, y - 50, 128, y - 66, 146, y - 50, 143, y - 36, 128, y - 34], P, 0).eck([126, y - 56, 130, y - 56, 128.6, y - 82, 127.4, y - 82], P, 0); for (let i = 0; i < 3; i++) W.eck([117 + i * 9, y - 6, 121 + i * 9, y - 6, 121 + i * 9, y + 12, 119 + i * 9, y + 15, 117 + i * 9, y + 12].map((v, k) => k % 2 ? v - 8 : v), TINTE, 0); W.schnitt([112, y - 18, 128, y - 17, 144, y - 18], 1.8); }
  if (s === 1) { for (const k of [-1, 1]) { const x = 128 + k * 20; W.eck([x - 9, y + 34, x - 9, y - 16, x + 9, y - 16, x + 9, y + 34], P, 0).eck([x - 8, y - 18, x + 8, y - 18, x + 4, y - 30, x - 4, y - 30], P, 0).eck([x - 3, y - 31, x + 3, y - 31, x, y - 46], P, 0); W.eck([x - 2.4, y - 8, x + 2.4, y - 8, x + 2.4, y + 4, x - 2.4, y + 4], TINTE, 0); W.eck([x - 2.4, y + 12, x + 2.4, y + 12, x + 2.4, y + 24, x - 2.4, y + 24], TINTE, 0); } W.schnitt([137, y - 12, 128, y - 8, 119, y - 12], 3, P); W.eck([119, y + 34, 119, y + 14, 128, y + 4, 137, y + 14, 137, y + 34], P, 0).eck([125, y + 34, 125, y + 23, 131, y + 23, 131, y + 34], TINTE, 0); }
  if (s === 2) for (const k of [-1, 1]) { const X = (v) => 128 + k * v; W.form([X(4), y + 26, X(40), y + 26, X(52), y + 4, X(36), y + 10, X(20), y + 6, X(8), y + 14], P, 0); W.schnitt([X(12), y + 14, X(26), y - 8, X(18), y - 30, X(6), y - 24], 8, P, .5); W.eck([X(8), y - 29, X(1), y - 20, X(9), y - 21], OCKER, 0); W.schnitt([X(18), y + 16, X(32), y + 18, X(44), y + 12], 2, ROT); W.kreis(X(10), y - 26, 1.6, 1.6, TINTE, 0); }
  if (s === 3) { W.form([128, y + 20, 104, y + 12, 98, y - 22, 118, y - 20, 128, y - 12, 138, y - 20, 158, y - 22, 152, y + 12], P, 0); W.schnitt([128, y - 12, 128, y + 4, 128, y + 20], 2.6, ROT); for (let i = 0; i < 4; i++) for (const k of [-1, 1]) W.schnitt([128 + k * 6, y - 8 + i * 6, 128 + k * 15, y - 12 + i * 6.6, 128 + k * 23, y - 13 + i * 6.4], 1.7); }
}
const AUGENBILD = { 0: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1], [0, -.5]], 1: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1], [0, -.5], [0, .5]], 2: [[-1, -1], [1, -1], [-1, -.333], [1, -.333], [-1, .333], [1, .333], [-1, 1], [1, 1], [0, 0]], 5: [[-1, -1], [1, -1], [-1, -.333], [1, -.333], [-1, .333], [1, .333], [-1, 1], [1, 1], [0, -.667], [0, .667]] };
const BU = ['7', '8', '9', 'D', 'K', '10', 'A', 'B'];
export function karte(g, c, seed = c * 77 + 5) { // zeichnet bei (0,0) in KW x KH
  const W = werkzeug(g, seed), s = c >> 3, r = c & 7, col = FARBTON[s]; papier(g, W, 0, 0, KW, KH);
  const index = (um) => { const x = um ? KW - 31 : 31, y = um ? KH - 42 : 42; W.text(BU[r], x, y, 76, col, { um, eng: r === 5 ? .58 : r < 3 ? .98 : .78 }); W.zeichen(s, x, um ? y - 58 : y + 58, 46, { um, glatt: true }); };
  if (r === 3 || r === 4 || r === 7) {
    g.save(); g.beginPath(); g.rect(58, 14, 140, 372); g.fillStyle = '#ecdcb8'; g.fill(); g.clip(); // Grund mit Strahlen
    for (const um of [0, 1]) { g.save(); if (um) { g.translate(KW, KH); g.rotate(Math.PI); } g.beginPath(); g.rect(50, 8, 156, 192); g.clip(); for (let i = 0; i < 15; i++) { const a = -2.9 + i * .19 + W.r(-.03, .03); W.schnitt([128 + Math.cos(a) * 60, 110 + Math.sin(a) * 66, 128 + Math.cos(a) * 95, 110 + Math.sin(a) * 100, 128 + Math.cos(a) * 125, 110 + Math.sin(a) * 135], 2.2, 'rgba(29,23,19,.55)'); } (r === 7 ? bube : r === 3 ? dame : koenig)(W, s); g.restore(); }
    W.schnitt([54, 203, 90, 199, 128, 200, 166, 201, 202, 197], 11, col, .8); for (let i = 0; i < 9; i++) W.kreis(68 + i * 15, 200, 3, 3, PAPIER, 0); g.restore();
    g.lineWidth = 3.4; g.strokeStyle = TINTE; g.strokeRect(58, 14, 140, 372); g.lineWidth = 1.2; g.strokeRect(53.5, 9.5, 149, 381); W.zeichen(s, 178, 40, 28, { glatt: true }); W.zeichen(s, KW - 178, KH - 40, 28, { glatt: true, um: true });
  } else if (r === 6) {
    for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283, q = i % 2 ? 128 : 112; W.schnitt([128 + Math.cos(a) * 92 * .98, 204 + Math.sin(a) * 104, 128 + Math.cos(a) * q * .9, 204 + Math.sin(a) * q * 1.12], 3, i % 2 ? col : 'rgba(29,23,19,.6)'); }
    g.save(); g.beginPath(); g.ellipse(128, 204, 84, 97, 0, 0, 7); g.fillStyle = PAPIER; g.fill(); g.restore(); W.zeichen(s, 128, 206, 172, { hell: PAPIER }); if (s !== 1 && s !== 0) assbild(W, s, g); else { g.save(); g.translate(0, s ? 22 : 16); g.beginPath(); g.ellipse(128, 206, s ? 40 : 30, 44, 0, 0, 7); g.restore(); assbild(W, s, g); }
    const band = ['SENIORENBLATT', 'STADTKIRCHE', 'SCHWANENTEICH', 'WITTENBERG'][s]; W.form([56, 334, 116, 345, 182, 334, 188, 344, 182, 361, 116, 371, 56, 361, 50, 346], OCKER, 2.8); W.text(band, 118, 353, 14.5, TINTE, { fett: 700 });
  } else { for (const [x, y] of AUGENBILD[r]) W.zeichen(s, 128 + x * 37, 200 + y * 136, 55, { um: y > .01 }); }
  index(false); index(true); abdruck(W, KW, KH);
}
export function rueckseite(g) {
  const W = werkzeug(g, 4242), F = '#74251c', H = '#ecdcb4'; g.fillStyle = PAPIER; g.beginPath(); g.roundRect(0, 0, KW, KH, 17); g.fill(); g.fillStyle = F; g.beginPath(); g.roundRect(11, 11, KW - 22, KH - 22, 9); g.fill();
  g.save(); g.clip(); for (let i = -9; i < 20; i++) { W.schnitt([i * 26 - 60, 0, i * 26 + 70, 200, i * 26 + 200, 400], 2.6, H); W.schnitt([i * 26 + 200, 0, i * 26 + 70, 200, i * 26 - 60, 400], 2.6, H); }
  for (let y = 0; y < 21; y++) for (let x = 0; x < 11; x++) W.zeichen((x + y * 3) & 3, 11 + x * 26 - (y & 1) * 13 + 0, 1 + y * 20, 9, { col: H, glatt: true }); g.restore();
  g.lineWidth = 3; g.strokeStyle = H; g.strokeRect(21, 21, KW - 42, KH - 42); W.kreis(128, 200, 76, 92, H, 0).kreis(128, 200, 70, 86, F, 0);
  for (const um of [0, 1]) { g.save(); if (um) { g.translate(KW, KH); g.rotate(Math.PI); } g.beginPath(); g.rect(50, 100, 156, 99); g.clip(); // Martin, oben und unten
    W.form([86, 196, 84, 172, 104, 166, 130, 174, 168, 158, 176, 176, 160, 198], H, 0); W.schnitt([98, 182, 84, 158, 98, 138, 112, 132, 118, 146], 13, H, .55); W.eck([116, 139, 134, 149, 117, 150], OCKER, 0); W.kreis(111, 139, 2, 2, F, 0); W.eck([128, 142, 148, 136, 154, 152, 134, 158], PAPIER, 1.4); for (let i = 0; i < 3; i++) W.schnitt([133 + i * .8, 146 + i * 3.4, 149 + i * .8, 141 + i * 3.4], 1.2); for (let i = 0; i < 4; i++) W.schnitt([118 + i * 6, 188 - i * 2, 138 + i * 6, 184 - i * 4, 158 + i * 3, 172 - i * 1.5], 2, F); g.restore(); }
  W.schnitt([60, 201, 100, 197, 128, 200, 156, 203, 196, 199], 5, H, .6); abdruck(W, KW, KH);
}
/** ganzer Bogen; Platz 32 = Rückseite, Platz 33 = weiße Kante */
export function bogen() {
  const c = document.createElement('canvas'); c.width = c.height = BOGEN; const g = c.getContext('2d'); g.fillStyle = PAPIER; g.fillRect(0, 0, BOGEN, BOGEN);
  for (let i = 0; i < 33; i++) { g.save(); g.translate((i % SPALTEN) * KW, (i / SPALTEN | 0) * KH); if (i < 32) karte(g, i); else rueckseite(g); g.restore(); } return c;
}
/** Bierdeckel mit Farbzeichen (0..4) auf rundem Grund */
export function deckel(s, px = 256) {
  const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d'), k = px / 256; g.scale(k, k); const W = werkzeug(g, 90 + s); W.kreis(128, 128, 127, 127, '#efe2c4', 0).kreis(128, 128, 118, 118, '#8d2f22', 0).kreis(128, 128, 97, 97, '#f4e9d0', 0);
  for (let i = 0; i < 48; i++) { const a = i / 48 * 6.283; W.schnitt([128 + Math.cos(a) * 101, 128 + Math.sin(a) * 101, 128 + Math.cos(a) * 114, 128 + Math.sin(a) * 114], 4, '#efe2c4', .6); }
  if (s < 4) W.zeichen(s, 128, 128, 124); else for (let i = 0; i < 4; i++) W.zeichen(i, 128 + (i % 2 ? 34 : -34), 128 + (i > 1 ? 34 : -34), 56); abdruck(W, 256, 256); return c;
}
/** handgeschriebener Anschreibedeckel. zeilen: [[du, er, 'K'?], ...] */
export function anschreiben(c, zeilen, siege) {
  const g = c.getContext('2d'), n = c.width, k = n / 256; g.save(); g.setTransform(k, 0, 0, k, 0, 0); const W = werkzeug(g, 31), S = '#35363c', F = '"Bradley Hand", "Segoe Print", "Comic Sans MS", cursive'; g.clearRect(0, 0, 256, 256); W.kreis(128, 128, 127, 127, '#efe3c8', 0).kreis(128, 128, 121, 121, null, 2);
  W.text('DU', 82, 42, 26, S, { font: F, fett: 700 }).text('WOLFGANG', 174, 43, 16.5, S, { font: F, fett: 700 }).schnitt([128, 30, 127, 120, 129, 222], 3, S, .5).schnitt([30, 60, 128, 57, 226, 61], 3, S, .5);
  zeilen.forEach(([a, b, x], i) => { const y = 84 + i * 36; W.text(String(a), 80, y, 32, a > b ? '#1e5a34' : S, { font: F, fett: 700 }).text(String(b), 174, y, 32, b > a ? '#8a2a1f' : S, { font: F, fett: 700 }); if (x) W.text('×2', 128, y, 17, '#8a2a1f', { font: F, fett: 700 }); });
  for (let q = 0; q < 2; q++) for (let i = 0; i < siege[q]; i++) W.schnitt([(q ? 160 : 68) + i * 13, 194, (q ? 163 : 71) + i * 13, 208, (q ? 158 : 66) + i * 13, 222], 4.4, S, .5); g.restore();
}
