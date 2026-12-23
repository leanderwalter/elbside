// Drei Wassertürme nach Fotos (Commons) und LoD2: Hauptbahnhof (Achteck, Klinker, verbretterter Kopf), Bahnbetriebswerk (Klinkerblock, 34 m, Dach begehbar),
// altes Sägewerk an der Dessauer Straße (Ruine mit Rundfeldern und Birken auf dem Dach).
import { Bau, ersetze, schrift, ton, versatz, zufall } from './lib-hundert.js';
const { PI, cos, sin, round } = Math, TAU = PI * 2;

/** Zahnfries: kleine Kragsteine an einer Wandlinie a -> b */
export function fries(b, k, a, c, y, n, col, w = .16, h = .3, d = .14) { const L = Math.hypot(c[0] - a[0], c[1] - a[1]), rot = Math.atan2(-(c[1] - a[1]), c[0] - a[0]), nx = -(c[1] - a[1]) / L, nz = (c[0] - a[0]) / L; for (let i = 0; i < n; i++) { const t = (i + .5) / n; b.box(k, a[0] + (c[0] - a[0]) * t + nx * d / 2, y, a[1] + (c[1] - a[1]) * t + nz * d / 2, w, h, d, col, { rot, unten: true }); } }

export const hauptbahnhof = { id: 'wasserturm_hbf', name: { de: 'Wasserturm am Hauptbahnhof' }, x: 1177.9, z: 29.05, radius: 7, build(ctx) {
  const b = new Bau(ctx, { x: 1177.9, z: 29.05, seed: 3 }), g = b.h(0, 0), a0 = 58.4 * PI / 180, KL = '#d9a850', KD = '#b98436', R = 3.78, W = '#5d4c42'; ersetze(ctx, [[1177.9, 29.05]]); b.atlas(512, 256);
  const ring = (r) => Array.from({ length: 8 }, (_, i) => [cos(a0 + i * TAU / 8) * r, sin(a0 + i * TAU / 8) * r]);
  b.vieleck(0, 0, R + .14, 8, a0, (i) => ({ k: 'putz', col: '#dcd9d0', y0: g - 2, top: g + 2.75, kappe: '#a9a69c', dick: .2, fenster: i === 1 ? [{ s: 1.5, y: g + .1, w: 1.05, h: 2.1, voll: '#6d4a33', tief: .22 }] : i % 2 ? [{ s: 1.5, y: g + 1.1, w: .55, h: .95, k: 'arch', tief: .25, m: [2, 2] }] : [] }));
  b.vieleck(0, 0, R, 8, a0, (i) => { const L = 2 * R * sin(PI / 8), m = L / 2; return { k: 'ziegel', col: KL, y0: g + 2.6, top: g + 11, kappe: null, fenster: [{ s: m, y: g + 3.5, w: 1.95, h: 6.5, k: 'arch', loggia: ton(KL, .86), lk: 'ziegel', kl: 'ziegel', leibung: KD, tief: .16 }] }; });
  const Ri = (R - .16) * cos(PI / 8); for (let i = 0; i < 8; i++) { const t = a0 + PI / 8 + i * TAU / 8, ry = PI / 2 - t, P = (u, d) => [cos(t) * (Ri + d) + sin(t) * u, sin(t) * (Ri + d) - cos(t) * u]; // Fenster in den Blendfeldern, Bogensteine, Kragsteine
    const f = (y, w, h) => { const [ax, az] = P(-w / 2, .06), [cx, cz] = P(w / 2, .06); b.wand({ a: [ax, az], b: [cx, cz], y0: y, top: y + h, kappe: null, k: 'ziegel', col: KD, fenster: [{ s: w / 2, y: y + .06, w: w - .14, h: h - .12, k: 'arch', tief: .05, m: [2, 3], rb: .05 }] }); };
    if (i % 2 === 0) f(g + 8.55, 1.15, 1.05); if (i % 4 === 1) f(g + 4.9, .62, 1.2);
    for (let q = -3; q <= 3; q++) { const w = q * .29, [x, z] = P(sin(w) * 1.13, .16); b.box('ziegel', x, g + 9.02 + cos(w) * 1.02 - .16, z, .2, .32, .1, KD, { rot: ry }); }
    const [ex, ez] = [cos(t - PI / 8) * R, sin(t - PI / 8) * R]; b.stab('ziegel', [ex, g + 2.7, ez], [ex, g + 10.9, ez], .17, ton(KL, .94), 5); fries(b, 'ziegel', ring(R)[(i + 1) % 8], ring(R)[i], g + 10.5, 7, KD, .2, .42, .2); }
  // verbretterter Behälterkopf
  const RK = 4.12, y1 = g + 11, y2 = g + 16; b.boden('holz', ring(RK), y1, '#3a2f28', null, true);
  b.vieleck(0, 0, RK, 8, a0, (i) => { const L = 2 * RK * sin(PI / 8); return { k: 'holz', col: W, y0: y1, top: y2, kappe: null, fenster: [{ s: L / 2, y: g + 13.7, w: 1.05, h: .95, tief: .12, m: [2, 1], rahmen: '#a89c86', leibung: '#4a3c33', kl: 'holz' }] }; });
  for (let i = 0; i < 8; i++) { const [p, q] = [ring(RK)[(i + 1) % 8], ring(RK)[i]], L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = 13, t = a0 + PI / 8 + i * TAU / 8, nx = cos(t), nz = sin(t); for (let j = 0; j <= n; j++) { const u = j / n, x = p[0] + (q[0] - p[0]) * u, z = p[1] + (q[1] - p[1]) * u; if (Math.abs(u - .5) < .2 && j) { for (const [ya, yb] of [[y1 - .18, g + 13.6], [g + 14.75, y2]]) b.box('holz', x + nx * .02, ya, z + nz * .02, .07, yb - ya, .05, ton(W, j % 3 ? .8 : 1.15), { rot: PI / 2 - t }); } else b.box('holz', x + nx * .02, y1 - (j % 2 ? .3 : .16), z + nz * .02, .07, y2 - y1 + (j % 2 ? .3 : .16), .05, ton(W, j % 3 ? .82 : 1.2), { rot: PI / 2 - t }); } b.stab('holz', [p[0] * .93, y2 - .15, p[1] * .93], [p[0] * 1.17, y2 - .02, p[1] * 1.17], .07, '#4a3c33', 4); }
  b.dreh('metall', 0, 0, [[4.86, y2 + .02], [4.86, y2 + .16], [.5, y2 + 1.05], [.5, y2 + 1.3], [0, y2 + 1.35]], 8, '#4c4a48', { a0, a1: a0 + TAU, hart: true, flach: true }); b.boden('holz', ring(4.84), y2 + .03, '#57483d', null, true);
  b.rohr('metall', [[...pf(a0, 4.3, y2 - .1)], [...pf(a0, 4.22, y1 - .1)], [...pf(a0, 3.98, y1 - .5)], [...pf(a0, 3.98, g + .3)]], .055, '#8d9296', 6); function pf(a, r, y) { return [cos(a) * r, y, sin(a) * r]; }
  { const t = a0 + PI / 8 + 2 * TAU / 8, r = (R - .16) * cos(PI / 8) + .03; b.schild(cos(t) * r, g + 5.3, sin(t) * r, PI / 2 - t, 1.7, 2.3, (c, w, h) => { c.fillStyle = '#c79746'; c.fillRect(0, 0, w, h); const X = w / 2, Y = h / 2; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; c.fillStyle = i % 2 ? '#1f8fa6' : '#f0c93a'; c.beginPath(); c.ellipse(X + cos(a) * w * .3, Y + sin(a) * h * .3, w * .1, h * .045, a, 0, TAU); c.fill(); } c.fillStyle = '#1b6f9c'; c.beginPath(); c.moveTo(X, Y - h * .26); c.lineTo(X + w * .2, Y); c.lineTo(X, Y + h * .26); c.lineTo(X - w * .2, Y); c.fill(); c.fillStyle = '#7fd0d8'; c.beginPath(); c.arc(X, Y, w * .09, 0, TAU); c.fill(); }, { px: 90 }); }
  { const t = a0 + PI / 8 + TAU / 8, d = R + .3; b.tu(cos(t) * (d + 1), sin(t) * (d + 1), g, 'An der Turmtür rütteln', () => ctx.ui?.toast?.({ de: 'Verschlossen. Das Wasser ist längst raus, die Tauben haben den Mietvertrag übernommen.' })); }
  b.kreis(0, 0, R + .1, g - 2, y2 + 1); return { object3d: b.fertig('wasserturm_hbf'), update: b.nacht() };
} };

export const betriebswerk = { id: 'wasserturm_bw', name: { de: 'Wasserturm am Bahnbetriebswerk' }, x: 2988.6, z: -1018.4, radius: 11, build(ctx) {
  const b = new Bau(ctx, { x: 2988.2, z: -1018.45, rot: -.1907, seed: 8 }), g = 12.9, K = '#7d5a4f', KD = '#5f4239', T = 46.2, t2 = 43.4; ersetze(ctx, [[2988.2, -1018.4], [2992.4, -1017.6], [2984.4, -1021]], true); b.atlas(512, 256);
  const schlitz = (L, von, bis, dy, x = [L / 2], o = {}) => { const f = []; for (let y = von; y < bis; y += dy) for (const s of x) f.push({ s, y, w: .42, h: 1.25, tief: .3, m: [1, 2], rb: .05, kl: 'ziegel', leibung: KD, ...o }); return f; };
  const wand = (o) => b.wand({ k: 'ziegel', col: K, y0: g - 2, kappe: null, ...o });
  // Mittelbau 5,8 x 13,9 bis 46,2; Ostteil bis 43,4; Treppenerker West bis 43,4
  wand({ a: [-2.9, 6.93], b: [2.9, 6.93], top: T, fenster: [...schlitz(5.8, g + 5, T - 8, 5.6), { s: 2.9, y: g, w: 1.5, h: 2.5, voll: '#4d5a58', tief: .35, kl: 'ziegel', leibung: KD, m: [2, 2] }] });
  wand({ a: [2.9, -6.93], b: [-2.9, -6.93], top: T, fenster: schlitz(5.8, g + 5, T - 4, 5.6, [1.7, 4.1]) });
  wand({ a: [-2.9, 6.93], b: [-2.9, 3.72], top: T, kappe: null }); // hinter dem Erker frei
  { const seg = [[-2.9, 3.72], [-2.9, 6.93]]; wand({ a: seg[0], b: seg[1], top: T, fenster: schlitz(3.2, g + 9, T - 4, 5.6) }); } wand({ a: [-2.9, -6.93], b: [-2.9, 3.72], y0: t2 - .2, top: T, fenster: [] }); wand({ a: [2.9, 6.93], b: [2.9, -6.93], y0: t2 - .2, top: T });
  wand({ a: [2.9, 6.93], b: [5.65, 6.93], top: t2, fenster: [...schlitz(2.75, g + 4, t2 - 9, 4.4, [.9, 1.85]), ...schlitz(2.75, t2 - 7.2, t2 - 4, 9, [.65, 1.37, 2.1], { h: 4.6, w: .34, m: [1, 4] })] });
  wand({ a: [5.65, 6.93], b: [5.65, -6.93], top: t2, fenster: [...schlitz(13.86, g + 4, t2 - 9, 4.4, [2.2, 6.9, 11.6]), ...schlitz(13.86, t2 - 7.2, t2 - 4, 9, [1.4, 2.4, 3.4, 6, 6.93, 7.9, 10.4, 11.4, 12.4], { h: 4.6, w: .34, m: [1, 4] })] });
  wand({ a: [5.65, -6.93], b: [2.9, -6.93], top: t2, fenster: schlitz(2.75, g + 4, t2 - 9, 4.4) });
  wand({ a: [-5.35, 3.72], b: [-2.9, 3.72], top: t2, fenster: schlitz(2.45, g + 3, t2 - 3, 3.1) }); wand({ a: [-2.9, -6.93], b: [-5.35, -6.93], top: t2, fenster: schlitz(2.45, g + 3, t2 - 3, 3.1) }); wand({ a: [-5.35, -6.93], b: [-5.35, 3.72], top: t2, fenster: schlitz(10.65, g + 3, t2 - 3, 6.2, [2.4, 8.2]) });
  for (const [x0, z0, x1, z1, y] of [[-2.9, -6.93, 2.9, 6.93, T], [2.9, -6.93, 5.65, 6.93, t2], [-5.35, -6.93, -2.9, 3.72, t2]]) { b.box('beton', (x0 + x1) / 2, y, (z0 + z1) / 2, x1 - x0 + .6, .24, z1 - z0 + .6, '#a8a39a', { unten: true }); b.box('dach', (x0 + x1) / 2, y + .235, (z0 + z1) / 2, x1 - x0 + .3, .03, z1 - z0 + .3, '#55565a'); }
  for (let y = g + 9; y < T - 3; y += 11.2) b.viereck(-2.93, -6.96, 2.93, 6.96, (i) => i % 2 ? null : { k: 'ziegel', col: KD, y0: y, top: y + .3, kappe: null });
  b.kasten(.0, 0, 5.8, 13.86, g - 2, T + .25, { walkable: true }); b.kasten(4.27, 0, 2.75, 13.86, g - 2, t2 + .25, { walkable: true }); b.kasten(-4.12, -1.6, 2.45, 10.65, g - 2, t2 + .25, { walkable: true });
  const yd = T + .26; b.gelaender([[-3.05, 7.05], [3.05, 7.05], [3.05, -7.05], [-3.05, -7.05], [-3.05, 7.05]], yd, { feld: 2, h: 1.1, col: '#8b9094' });
  b.box('ziegel', -1.7, yd, -4.8, 1.7, 2.3, 1.9, K); b.box('beton', -1.7, yd + 2.3, -4.8, 2, .12, 2.2, '#a8a39a'); b.box('holz', -.83, yd, -4.8, .05, 1.95, .9, '#4d5a58'); b.kasten(-1.7, -4.8, 1.7, 1.9, yd - .1, yd + 2.4);
  b.stab('metall', [1.9, yd, -5.6], [1.9, yd + 5.2, -5.6], .05, '#c9ccce', 5); for (let i = 0; i < 4; i++) b.stab('metall', [1.4, yd + 2.4 + i * .7, -5.6], [2.4, yd + 2.4 + i * .7, -5.6], .02, '#c9ccce', 3); b.kugel('lampe', 1.9, yd + 5.3, -5.6, .13, '#ff7a5a', 8);
  b.box('holz', 0, yd, 2.5, .5, .42, 1.6, '#8a6a48'); b.kasten(0, 2.5, .5, 1.6, yd, yd + .42, { walkable: true }); // Brotzeitbank
  b.schild(0, g + 3.55, 6.99, 0, 2.6, .7, (c, w, h) => { c.fillStyle = '#e8e4d8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2a2a2a'; c.lineWidth = 5; c.strokeRect(5, 5, w - 10, h - 10); schrift(c, 'WASSERTURM Bw', w / 2, h * .36, w * .86, h * .4, '#22262a'); schrift(c, '34 m. Ohne Aufzug. Selber schuld.', w / 2, h * .74, w * .86, h * .22, '#22262a'); }, { px: 100, dick: .06 });
  b.kugel('lampe', 0, g + 4.35, 7.2, .14, '#fff', 8); b.stab('metall', [0, g + 4.5, 6.9], [0, g + 4.5, 7.22], .03, '#33373a', 4);
  b.tu(0, 8.1, b.h(0, 8.1), 'Auf den Wasserturm steigen (34 m)', () => { b.setze(0, 5, PI, yd + .05); setTimeout(() => ctx.ui?.toast?.({ de: '34 Meter Treppe, im Zeitraffer. Gern geschehen.' }), 700); }); b.tu(-.3, -4.8, yd, 'Treppe nach unten', () => b.setze(0, 8.6, PI, b.h(0, 8.6)));
  return { object3d: b.fertig('wasserturm_bw'), update: b.nacht() };
} };

export const saegewerk = { id: 'wasserturm_saegewerk', name: { de: 'Wasserturm am alten Sägewerk' }, x: -1563.6, z: 189.6, radius: 7, build(ctx) {
  const b = new Bau(ctx, { x: -1563.6, z: 189.6, seed: 21 }), g = 7.4, K = '#6b4636', KD = '#4c3026', KH = '#a5764a', T = 25.2, r = zufall(5), X = 2.6, Z = 3; ersetze(ctx, [[-1563.6, 189.6]]);
  b.atlas(256, 256);
  const kante = (L, i) => { const p = [[0, T + .3 + r() * .5]]; for (let s = .3; s < L - .2; s += .3 + r() * .28) p.push([s, T - (i === 1 && s > 1.2 && s < 3.4 ? 1.1 : .1) - r() * .55 + (s < .7 || s > L - .8 ? .5 : 0)]); p.push([L, T + .2 + r() * .4]); return p; };
  const seite = (i, L) => { const m = L / 2; return { k: 'ziegel', col: K, y0: g - 2, top: kante(L, i), kappe: null, innen: null, fenster: [
    { s: m, y: g + .9, w: L - 1.7, h: 7.6, k: 'arch', loggia: ton(K, .82), lk: 'ziegel', kl: 'ziegel', leibung: KD, tief: .2 },
    ...[-1, 0, 1].map((q) => ({ s: m + q * (L - 1.5) / 3, y: g + 10.3, w: (L - 1.5) / 3 - .3, h: 2.5, k: 'arch', loggia: '#2a1d18', lk: 'ziegel', kl: 'ziegel', leibung: KD, tief: .3 })),
    { s: m, y: g + 13.6, w: L - 1.4, h: 3.2, k: 'arch', loggia: '#94764c', lk: 'ziegel', kl: 'ziegel', leibung: KD, tief: .22 }] }; };
  const W = b.viereck(-X, -Z, X, Z, seite); W.forEach((w, i) => { const L = w.L, m = L / 2, P = w.P, ry = [0, PI / 2, PI, -PI / 2][i];
    fries(b, 'ziegel', w.P(0, 0).filter((_, k) => k !== 1), w.P(L, 0).filter((_, k) => k !== 1), g + 9.35, 13, KD, .2, .4, .2); fries(b, 'ziegel', w.P(0, 0).filter((_, k) => k !== 1), w.P(L, 0).filter((_, k) => k !== 1), g + 13.0, 13, KD, .2, .3, .18);
    for (const [y, h, d] of [[g + 9.75, .2, .24], [g + 13.3, .16, .2], [g + .7, .16, .1]]) { const c = P(m, y, d / 2); b.box('ziegel', c[0], y, c[2], L + d * 2, h, d, KD, { rot: ry, unten: true }); }
    // großes Rundfeld: Ring aus hellen Steinen, innen Stern
    const cy = g + 15.2, R = .78; for (let q = 0; q < 26; q++) { const a = q / 26 * TAU; for (const [rr, bw, c] of [[R, .24, q % 2 ? K : KD], [R * .5, .2, q % 2 ? '#a65a38' : '#8e4930']]) { const p = P(m + cos(a) * rr, cy + sin(a) * rr, -.16), n = [w.N[0], 0, w.N[2]], t = .12, A = (da, dr) => P(m + cos(a + da) * (rr + dr), cy + sin(a + da) * (rr + dr), -.22 + t), da = TAU / 52 * .86; b.quad('ziegel', A(-da, -bw / 2), A(-da, bw / 2), A(da, bw / 2), A(da, -bw / 2), c); } }
    for (let q = 0; q < 8; q++) { const a = q / 8 * TAU, A = (x, y) => P(m + cos(a) * x - sin(a) * y, cy + sin(a) * x + cos(a) * y, -.12); b.quad('ziegel', A(.04, -.03), A(.3, -.1), A(.3, .1), A(.04, .03), q % 2 ? '#c4703f' : '#d9a777'); }
    for (const s of [.25, L - .25]) { const c = P(s, 0, .06); b.box('ziegel', c[0], g - 1, c[2], .5, 10.3, .14, ton(K, .92), { rot: ry }); b.box('ziegel', c[0], g + 13.4, c[2], .5, 4, .14, ton(K, .92), { rot: ry }); } });
  // offenes Dach: eingesunkener Boden, Schutt, Birken
  b.boden('kies', [[-X + .1, -Z + .1], [X - .1, -Z + .1], [X - .1, Z - .1], [-X + .1, Z - .1]], (x, z) => T - 1.5 + .3 * sin(x * 2 + z), '#7d6a58'); W.forEach((w) => { for (let i = 1; i < w.T.length; i++) { const [s0, h0] = w.T[i - 1], [s1, h1] = w.T[i]; b.quad('ziegel', w.P(s0, h0), w.P(s1, h1), w.P(s1, h1, -.35), w.P(s0, h0, -.35), KD); b.quad('ziegel', w.P(s1, T - 1.9, -.35), w.P(s0, T - 1.9, -.35), w.P(s0, h0, -.35), w.P(s1, h1, -.35), ton(K, .7)); } });
  for (const [x, z, h] of [[-1.2, 1.3, 4.6], [1.1, .3, 3.4], [-.5, -1.7, 3.9], [1.5, 2.1, 2.3]]) { b.baum(x, T - 1.6, z, h, h * .42, '#d6e2a0', 34); for (let i = 0; i < 4; i++) b.stab('holz', [x, T - 1.6 + h * (.05 + i * .1), z], [x + .005, T - 1.6 + h * (.09 + i * .1), z], .05 + h * .013, '#e9e6dc', 5); } for (let i = 0; i < 14; i++) b.busch((r() - .5) * 4.4, T - 1.6, (r() - .5) * 5, .7, .45, '#b9cf86', 5);
  b.box('metall', 2.72, g, .9, .06, 2.1, 1.1, '#5b4a3c'); b.box('ziegel', 2.7, g + 2.1, .9, .14, .22, 1.5, KD); b.schild(2.76, g + 1.4, .9, PI / 2, .72, .5, (c, w, h) => { c.fillStyle = '#f4c531'; c.fillRect(0, 0, w, h); schrift(c, 'BETRETEN VERBOTEN', w / 2, h * .28, w * .9, h * .24, '#1c1a18'); schrift(c, 'Eltern haften', w / 2, h * .55, w * .8, h * .18, '#1c1a18'); schrift(c, 'für ihre Birken.', w / 2, h * .78, w * .8, h * .18, '#1c1a18'); }, { px: 200 });
  for (let i = 0; i < 26; i++) { const a = r() * TAU, d = 3.6 + r() * 2.4, x = cos(a) * d, z = sin(a) * d; b.box('ziegel', x, b.h(x, z) - .04, z, .24, .1 + r() * .06, .12, i % 3 ? K : KD, { rot: r() * 3 }); }
  b.tu(3.6, .9, g, 'Durchs Schlüsselloch schauen', () => ctx.ui?.toast?.({ de: 'Drinnen: Dunkelheit, Taubenkram und eine Leiter mit genau drei Sprossen.' }));
  b.kasten(0, 0, 5.3, 6.1, g - 2, T); return { object3d: b.fertig('wasserturm_saegewerk'), update: b.nacht() };
} };
