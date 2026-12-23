// Winterbilder für den Blattstapel (vegetation-malen.js): kahle Zweige mit Schnee statt Laub, verschneite Nadeln, Stroh statt Blumen. Gleiche Ebenen, gleiche Größe, ohne three.js (läuft im Worker).
// Jeder Maler bekommt (g, r, P): Zeichenfläche 256 x 256, Zufall, die Sommermaler. Unten im Bild ist der Ansatz des Zweigs.
const N = 256, TAU = Math.PI * 2, { sin, cos, abs, max, min, PI } = Math;
const hsl = (h, s, l, a = 1) => `hsla(${h.toFixed(1)},${s.toFixed(1)}%,${l.toFixed(1)}%,${a})`, mix = (a, b, t) => a + (b - a) * t;
const SCHNEE = (r, a = 1) => hsl(212 + r() * 14, 34, 91 + r() * 7, a);

/** Verästelung aus kurzen Strecken [x0, y0, x1, y1, Breite, Tiefe]; Richtung a: 0 = nach oben */
function ast(L, r, x, y, a, len, w, tief, o) {
  const n = max(3, Math.round(len / 9)), s = len / n; let b = a, seite = r() < .5 ? 1 : -1; const krumm = (r() - .5) * o.krumm;
  for (let i = 0; i < n; i++) {
    const t = i / n; b += krumm / n + (r() - .5) * o.knick - sin(b) * o.auf / n; const X = x + sin(b) * s, Y = y - cos(b) * s; L.push([x, y, X, Y, max(o.min, w * (1 - t * .6)), tief]); x = X; y = Y;
    if (tief < o.tief && t > o.frei && r() < o.dicht) { ast(L, r, x, y, b + seite * (o.winkel + (r() - .5) * .35), len * (.62 - t * .26) * (.8 + r() * .35), w * (.66 - t * .16), tief + 1, o); seite = -seite; }
  }
  return [x, y];
}
/** Zweige malen: erst alles Holz, dann der Schnee, der oben aufliegt */
function zweige(g, r, triebe, o) {
  o = { krumm: .5, knick: .16, auf: .25, frei: .18, dicht: .62, winkel: .62, tief: 3, min: 1.25, h: 30, s: 11, l: 25, schnee: .36, ...o }; const L = []; for (const [x, y, a, len, w] of triebe) ast(L, r, x, y, a, len, w, 0, o);
  g.lineCap = 'round'; for (const [x0, y0, x1, y1, w, t] of L) { g.strokeStyle = hsl(o.h + (r() - .5) * 8, o.s, o.l + t * 3.4 + (r() - .5) * 6); g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
  // Licht von oben links auf dem Holz
  for (const [x0, y0, x1, y1, w] of L) if (w > 3) { g.strokeStyle = hsl(o.h + 8, o.s, o.l + 17, .6); g.lineWidth = w * .3; g.beginPath(); g.moveTo(x0 - w * .25, y0); g.lineTo(x1 - w * .25, y1); g.stroke(); }
  for (const [x0, y0, x1, y1, w] of L) { const l = Math.hypot(x1 - x0, y1 - y0) || 1, flach = abs(x1 - x0) / l; if (r() > o.schnee * (.35 + flach * .9)) continue; const d = w * .5 + .35; g.strokeStyle = SCHNEE(r); g.lineWidth = max(1.3, w * .5) * (.75 + r() * .45); g.beginPath(); g.moveTo(x0, y0 - d); g.lineTo(x1, y1 - d); g.stroke(); }
  return L;
}
/** Hauben aus Schnee nur dort, wo schon etwas gemalt ist */
function hauben(g, r, n, { x = [10, N - 10], y = [6, N - 20], b = [9, 22], h = .42, a = .95 } = {}) { g.save(); g.globalCompositeOperation = 'source-atop'; for (let i = 0; i < n; i++) { const X = mix(...x, r()), Y = mix(...y, r()), R = mix(...b, r()); g.fillStyle = 'hsla(216,30%,70%,.5)'; g.beginPath(); g.ellipse(X, Y + R * h * .5, R, R * h, 0, 0, TAU); g.fill(); g.fillStyle = SCHNEE(r, a); g.beginPath(); g.ellipse(X, Y, R, R * h, (r() - .5) * .4, 0, TAU); g.fill(); g.beginPath(); g.ellipse(X + R * .45, Y + R * .12, R * .6, R * h * .75, 0, 0, TAU); g.fill(); } g.restore(); }
/** strohige Halme, die sich unter dem Schnee biegen */
function stroh(g, r, n, h, breit, { hue = 40, sat = 34, lo = 44, hi = 64, w = 4 } = {}) { for (let i = 0; i < n; i++) { const t = i / n, f = (r() - .5) * 2, x = N / 2 + f * breit * .4, H = h * (.35 + r() * .65) * (1 - abs(f) * .3), b = f * breit * (.6 + r() * .5) + (r() - .5) * 50, L = mix(lo, hi, t * .7 + r() * .3), q = g.createLinearGradient(0, N, 0, N - H); q.addColorStop(0, hsl(hue, sat, L * .7)); q.addColorStop(1, hsl(hue + 4, sat, L + 6)); g.strokeStyle = q; g.lineCap = 'round'; g.lineWidth = w * (.6 + r() * .6); g.beginPath(); g.moveTo(x, N + 2); g.quadraticCurveTo(x + b * .2, N - H * .8, x + b, N - H * (.75 + r() * .25)); g.stroke(); if (r() < .4) { g.strokeStyle = SCHNEE(r); g.lineWidth = w * .8; g.beginPath(); g.moveTo(x + b * .55, N - H * .84); g.quadraticCurveTo(x + b * .8, N - H * .93, x + b, N - H * .9); g.stroke(); } } }
const blatt = (g, x, y, l, a, c) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(l * .42, l * .25, l * .3, l * .8, 0, l); g.bezierCurveTo(-l * .3, l * .8, -l * .42, l * .25, 0, 0); g.fill(); g.restore(); };

export const WINTER = {
  // Linde, Ahorn, Buche, Hasel: feines graubraunes Reisig
  linden(g, r) { zweige(g, r, [[N / 2, N, 0, 226, 8], [N / 2, N - 26, -.62, 176, 6], [N / 2, N - 34, .64, 176, 6]], { h: 32, s: 10, l: 23 }); },
  // Eiche: knorrig, ein Rest trockenes Laub bleibt bis zum Frühling hängen
  lobed(g, r) { const L = zweige(g, r, [[N / 2, N, -.1, 205, 10], [N / 2, N - 22, .72, 178, 7.5], [N / 2, N - 40, -.78, 172, 7.5]], { h: 26, s: 14, l: 24, knick: .42, winkel: .8, dicht: .58, auf: .1 }); for (let i = 0; i < 74; i++) { const q = L[L.length * (.3 + r() * .7) | 0]; blatt(g, q[2], q[3], 9 + r() * 5, (r() - .5) * 1.1, hsl(24 + r() * 10, 38 + r() * 12, 27 + r() * 13)); if (r() < .3) { g.fillStyle = SCHNEE(r); g.beginPath(); g.ellipse(q[2], q[3] + 1, 4, 1.8, 0, 0, TAU); g.fill(); } } },
  // Birke, Esche, Pappel: dünne, rötliche Ruten, steil
  small(g, r) { zweige(g, r, [[N / 2, N, .05, 238, 6.4], [N / 2, N - 18, -.42, 206, 4.8], [N / 2, N - 24, .46, 206, 4.8]], { h: 20, s: 13, l: 26, winkel: .44, tief: 3, dicht: .62, auf: .5, min: 1.2 }); },
  // Weide: goldgelbe Ruten, hängen von oben (Ansatz oben im Bild)
  willow(g, r) { for (let i = 0; i < 46; i++) { const x = 10 + r() * (N - 20), l = N * (.45 + Math.pow(r(), .6) * .54), k = (r() - .5) * 34, L = 40 + r() * 16; g.lineCap = 'round'; g.strokeStyle = hsl(40 + r() * 8, 44, L); g.lineWidth = 1.9 + r() * 1.1; g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + k, l * .5, x + k * .5, l); g.stroke(); if (r() < .5) { g.strokeStyle = SCHNEE(r, .9); g.lineWidth = 1.6; const a = r() * .5; g.setLineDash([12 + r() * 24, 18 + r() * 30]); g.beginPath(); g.moveTo(x + 1.2, l * a); g.quadraticCurveTo(x + k + 1.2, l * .55, x + k * .5 + 1.2, l); g.stroke(); g.setLineDash([]); } } },
  needle(g, r, P) { P.needle(g, r); hauben(g, r, 30, { x: [34, 222], y: [26, 190], b: [12, 27], h: .4 }); },
  spruce(g, r, P) { P.spruce(g, r); hauben(g, r, 44, { x: [22, N - 22], y: [6, 205], b: [13, 31], h: .3 }); },
  // vergessene Winteräpfel mit Mützen
  fruit(g, r) { const L = zweige(g, r, [[N / 2, N, .08, 196, 8.5], [N / 2, N - 20, -.75, 170, 6.5], [N / 2, N - 30, .8, 168, 6.5]], { h: 24, s: 14, l: 27, knick: .36, winkel: .86, dicht: .55, auf: -.1 }); for (let i = 0; i < 5; i++) { const q = L[L.length * (.35 + r() * .65) | 0], x = q[2], y = q[3] + 13, R = 8 + r() * 2; g.strokeStyle = 'hsl(26,20%,24%)'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(q[2], q[3]); g.lineTo(x, y - R); g.stroke(); g.fillStyle = hsl(5 + r() * 10, 62, 40); g.beginPath(); g.arc(x, y, R, 0, TAU); g.fill(); g.fillStyle = hsl(18, 66, 54, .6); g.beginPath(); g.arc(x - R * .3, y + 1, R * .45, 0, TAU); g.fill(); g.fillStyle = SCHNEE(r); g.beginPath(); g.ellipse(x, y - R * .72, R * .86, R * .46, 0, 0, TAU); g.fill(); } },
  cherry(g, r) { zweige(g, r, [[N / 2, N, -.05, 212, 7.4], [N / 2, N - 20, -.66, 182, 5.6], [N / 2, N - 30, .62, 182, 5.6]], { h: 8, s: 18, l: 25, knick: .24, winkel: .7, auf: .3 }); },
  // Holunder: viele steife Triebe vom Boden, schwarze Dolden vom Herbst
  elder(g, r) { const T = []; for (let i = 0; i < 7; i++) T.push([N / 2 + (i - 3) * 11, N, (i - 3) * .27 + (r() - .5) * .2, 176 + r() * 56, 4.8]); const L = zweige(g, r, T, { h: 30, s: 12, l: 33, winkel: .5, tief: 2, dicht: .5, auf: .4 }); for (let i = 0; i < 9; i++) { const q = L[L.length * (.4 + r() * .6) | 0]; for (let k = 0; k < 9; k++) { g.fillStyle = hsl(330, 20, 13 + r() * 9); g.beginPath(); g.arc(q[2] + (r() - .5) * 15, q[3] + 5 + r() * 9, 1.9, 0, TAU); g.fill(); } g.fillStyle = SCHNEE(r); g.beginPath(); g.ellipse(q[2], q[3] + 2, 8, 2.8, 0, 0, TAU); g.fill(); } },
  // Hecke und dunkler Kern der Nadelbäume: Eibengrün, da und dort Schnee zwischen den Blättern
  hedge(g, r) { g.fillStyle = 'hsl(130,16%,11%)'; g.fillRect(0, 0, N, N); for (let i = 0; i < 1500; i++) { const t = i / 1500, x = r() * N, y = r() * N, a = r() * TAU, l = 8 + r() * 6; for (const X of [x, x < 20 ? x + N : x > N - 20 ? x - N : null]) for (const Y of [y, y < 20 ? y + N : y > N - 20 ? y - N : null]) if (X != null && Y != null) blatt(g, X, Y, l, a, hsl(118 + r() * 22, 17 + r() * 8, mix(13, 27, t * .7 + r() * .3))); } g.globalAlpha = .9; for (let i = 0; i < 46; i++) { const x = 8 + r() * (N - 16), y = 8 + r() * (N - 16), b = 4 + r() * 8; g.fillStyle = SCHNEE(r); g.beginPath(); g.ellipse(x, y, min(b, x, N - x), b * .36, (r() - .5) * .3, 0, TAU); g.fill(); } g.globalAlpha = 1; },
  // Schilf: strohgelb, die Fahnen tragen Schnee
  reed(g, r) { for (let i = 0; i < 27; i++) { const t = i / 27, x = 12 + r() * (N - 24), H = N * (.5 + r() * .42), b = (r() - .3) * 34, L = mix(42, 62, t), y = N - H; g.strokeStyle = hsl(41, 38, L); g.lineWidth = 2.9; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, N + 2); g.quadraticCurveTo(x + b * .2, (N + y) / 2, x + b, y); g.stroke(); for (let k = 0; k < 3; k++) { const q = .2 + k * .22 + r() * .08, X = x + b * q * q, Y = N - H * q, m = r() < .5 ? -1 : 1, l = 32 + r() * 34; g.fillStyle = hsl(43, 34, L + r() * 7); g.beginPath(); g.moveTo(X, Y + 4); g.quadraticCurveTo(X + m * l * .4, Y - l * .35, X + m * l * .8, Y + l * .12); g.quadraticCurveTo(X + m * l * .35, Y - l * .2, X, Y - 3); g.fill(); } if (t > .25 && r() < .8) { for (let k = 0; k < 26; k++) { const q = r(); g.strokeStyle = hsl(30 + r() * 10, 22, 38 + r() * 18, .95); g.lineWidth = 2.4; g.beginPath(); g.moveTo(x + b, y + q * 26); g.lineTo(x + b + (r() - .1) * 15 * sin(q * 3) + 6, y - 4 + q * 34); g.stroke(); } g.fillStyle = SCHNEE(r); g.beginPath(); g.ellipse(x + b + 4, y - 1, 7, 3.4, .5, 0, TAU); g.fill(); g.beginPath(); g.ellipse(x + b + 7, y + 10, 5, 2.6, .7, 0, TAU); g.fill(); } } },
  grass(g, r) { stroh(g, r, 34, 236, 54, { w: 3.2, sat: 24, lo: 46, hi: 62 }); },
  poppy(g, r) { stroh(g, r, 26, 150, 100, { hue: 30, sat: 24, lo: 34, hi: 50 }); }, daisy(g, r) { stroh(g, r, 30, 130, 110); },
  // Verblühtes: braune Köpfe mit Schneehauben
  sage(g, r) { stroh(g, r, 16, 150, 52); for (let i = 0; i < 9; i++) { const x = 26 + i * 25 + (r() - .5) * 14, y = 30 + r() * 80, x0 = N / 2 + (x - N / 2) * .5; g.strokeStyle = hsl(28, 24, 34); g.lineWidth = 2.6; g.beginPath(); g.moveTo(x0, N + 2); g.quadraticCurveTo(x0 + (x - x0) * .2, (N + y) / 2, x, y); g.stroke(); g.fillStyle = hsl(24, 28, 27 + r() * 8); g.beginPath(); g.ellipse(x, y + 3, 9, 6, 0, 0, TAU); g.fill(); g.fillStyle = SCHNEE(r); g.beginPath(); g.ellipse(x, y - 3, 9.6, 5, 0, 0, TAU); g.fill(); } },
  fern(g, r) { stroh(g, r, 34, 120, 120, { hue: 26, sat: 34, lo: 28, hi: 42 }); },
};
