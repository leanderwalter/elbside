// Werkssiedlung Piesteritz (1916-1919, Salvisberg, Schmitthenner, Haberland): ockerfarbene Reihenhäuser mit Fensterläden, Gauben, Spalieren und
// weißem Traufgesims auf den echten Grundrissen, dazu Piesteritzer Hof mit den beiden Torbögen, Arkaden am Schillerplatz, Torhäuser im Süden
// (Dessauer Straße) und im Norden (Gartenweg, Wappenseite zum Bahnhof), Brunnen, Hecken an den Mistwegen.
// Zwei Wahrzeichen (Süd und Nord), damit nur gezeichnet wird, was man sieht. Die Alltagshäuser darunter sind ausgeblendet, ihre Körper bleiben.
import { THREE, Bau, TAU, lichterMesh, schilder, schrift, fassade, verstecke, zufall } from './lib-piesteritz.js';

const OCKER = ['#c6965a', '#ca9b60', '#c19054', '#cda166'], DACH = ['#884c3b', '#8f5340', '#7e4636', '#8a5847', '#744b3d'], WEISS = '#f1eee4', ZIEGEL = '#97503c', WARM = '#ffc27a';
const BLAU = ['#7ba3b8', '#6b95ac', '#86abb9'], ROT = ['#a8443a', '#97392f'], WEISSTUER = ['#e9e8e0', '#5d7f6c'];
// Je Straße: Putz, Läden [Ausschnitt, Farbe, Rand], Gaube, Türen, Hecke im Vorgarten (Wahrscheinlichkeit)
const STIL = {
  'Karl-Liebknecht-Platz': { w: OCKER, l: ['herz', '#5f8f9b'], g: 'walm', t: BLAU, hecke: 0 },
  Schillerplatz: { w: OCKER, l: ['herz', '#5f8f9b'], g: 'walm', t: BLAU, hecke: .3 },
  'Am Tore': { w: OCKER, l: ['herz', '#4f7f74'], g: 'fleder', t: ROT, hecke: .5 },
  'Lange Zeile': { w: OCKER, l: ['herz', '#c9dbe0'], g: 'fleder', t: BLAU, hecke: .75 },
  'Krummer Weg': { w: OCKER, l: ['raute', '#4e8a6c'], g: 'wechsel', t: WEISSTUER, hecke: .4 },
  Gartenweg: { w: OCKER, l: ['raute', '#4e8a6c'], g: 'giebel', t: WEISSTUER, hecke: .25 },
  'Am Dreieck': { w: ['#e4dabd', '#e0d6ba'], l: ['kreuz', '#46795f', '#8d3a30'], g: 'zwerch', t: ['#35594a'], nische: true, hecke: 0 },
  'Stiller Winkel': { w: OCKER, l: ['raute', '#4e8a6c'], g: 'giebel', t: WEISSTUER, hecke: .5 },
  'Kurzer Hagen': { w: OCKER, l: ['herz', '#5f8f9b'], g: 'walm', t: BLAU, hecke: .4 },
  'Dessauer Straße': { w: OCKER, l: ['herz', '#c3d5d4'], g: '', t: ROT, hecke: .8 },
  'An der Stiege': { w: OCKER, l: ['herz', '#c3d5d4'], g: 'giebel', t: ROT, hecke: .5 },
  Pestalozzistraße: { w: OCKER, l: ['herz', '#c3d5d4'], g: '', t: ROT, hecke: .5 },
};
const SUED = new Set(['Karl-Liebknecht-Platz', 'Schillerplatz', 'Am Tore', 'Kurzer Hagen', 'Dessauer Straße', 'An der Stiege', 'Pestalozzistraße']);
const HOF = [6339, 6341], FLUEGEL = [5885, 6781, 6340], TORE = [6740, 4811], LAUBE = [4269, 7987], BAHNHOF = [5126, 5127, 6833, 6834], OHNE = { 3716: 'Am Tore', 6294: 'Krummer Weg', 6495: 'Am Tore' }, TORBOGEN = 6495; // Torbogen: Am Tore fährt unter diesem Haus durch
const strasse = (b) => (b.s ?? OHNE[b.i] ?? '').replace(/ \d.*$/, ''), nummer = (b) => parseInt(/ (\d+)/.exec(b.s ?? '')?.[1] ?? b.i, 10);
function gehoert(b, x, z) {
  const s = strasse(b), n = b.pts.length / 2; if (b.x || !STIL[s] || b.h - b.g < 3.9 || b.r - b.h < 1.2) return false; if (!(b.t >= 1 && b.t <= 3 && (b.f || n === 4))) return false;
  if (s === 'Dessauer Straße') return z < -135 && x > -3610 && x < -3195; if (s === 'Pestalozzistraße') return x < -3185 && z > -215 && z < -135; return true;
}

/** Wandebene a -> b (von außen links nach rechts) mit Helfern für Fenster, Läden, Kästen */
function wand(B, a, b, rnd) {
  const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, nx = -uz, nz = ux, rot = Math.atan2(-uz, ux), P = (u, y, d = 0) => [a[0] + ux * u + nx * d, y, a[1] + uz * u + nz * d];
  const W = { P, l, ux, uz, nx, nz, rot, bild(n, u, y, w, h, d, farbe, hell) { B.bild(n, P(u - w / 2, y, d), P(u + w / 2, y, d), P(u + w / 2, y + h, d), P(u - w / 2, y + h, d), farbe, hell); }, feld(u0, y0, u1, y1, d) { B.quad(P(u0, y0, d), P(u1, y0, d), P(u1, y1, d), P(u0, y1, d)); }, kasten(u, d, y, w, h, t, o) { const p = P(u, y, d); B.box(p[0], y, p[2], w, h, t, rot, o); },
    /** Fenster mit Läden. o: { f, laden: [Ausschnitt, Farbe, Rand], lw, hell } */
    fenster(u, y, w, h, o = {}) {
      const hell = o.hell ?? (rnd() < .45 ? .5 + rnd() * .5 : 0); W.bild(o.f ?? 'f2', u, y, w, h, .035, '#ffffff', hell); if (!o.laden || B.lod) return; const q = o.lw ?? Math.min(.44, w * .42);
      if (!hell && !o.auf && rnd() < .1) return W.bild('laden', u, y - .02, w, h + .04, .06, o.laden[1]);
      for (const s of [-1, 1]) { const m = u + s * (w / 2 + q / 2 + .03); if (o.laden[2]) { B.m('stahl', o.laden[2]); W.feld(m - q / 2, y - .04, m + q / 2, y + h + .04, .05); W.bild(o.laden[0], m, y + .02, q - .12, h - .04, .06, o.laden[1]); } else W.bild(o.laden[0], m, y - .03, q, h + .06, .055, o.laden[1]); }
    },
    tuer(u, y, farbe, o = {}) { const w = o.w ?? .95, h = o.h ?? 2.1; if (!B.lod) { B.m('putz', WEISS); W.feld(u - w / 2 - .13, y, u + w / 2 + .13, y + h + .14, .03); } W.bild(o.f ?? 'tuer1', u, y, w, h, .05, farbe, rnd() < .3 ? .7 : 0); },
    /** weißes Traufgesims mit Rinne */
    gesims(u0, u1, h, { o = .3, s = .93, hoch = .34, rinne = true } = {}) { B.m('putz', WEISS); const y = h - o * s - .02; B.quad(P(u0, y - hoch, 0), P(u1, y - hoch, 0), P(u1, y, o - .04), P(u0, y, o - .04)); if (rinne && !B.lod) { B.m('stahl', '#8b8f8d').beam(P(u0, y + .06, o + .05), P(u1, y + .06, o + .05), .12, .1); } },
    rohr(u, y0, h) { if (B.lod) return; B.m('stahl', '#9aa19f').beam(P(u, y0, .09), P(u, h - .45, .09), .09); },
  };
  return W;
}

// --- Gauben: h Traufhöhe, s Dachneigung, u Mitte, w Breite, t0 Rücksprung von der Wand ---
function gaube(B, W, art, h, s, u, w, t0, hoch, spitz, putz, dach, rnd, o = {}) {
  const { P } = W, a = u - w / 2, b = u + w / 2, yb = h + t0 * s, yT = yb + hoch, yA = yT + spitz, tT = (yT - h) / s, tA = (yA - h) / s, k = o.ueber ?? .16, giebel = art === 'giebel';
  B.m('putz', putz); if (giebel) B.poly([P(a, yb - .05, -t0), P(b, yb - .05, -t0), P(b, yT, -t0), P(u, yA, -t0), P(a, yT, -t0)]); else W.feld(a, yb - .05, b, yT, -t0);
  B.tri(P(b, yb, -t0), P(b, yT, -tT), P(b, yT, -t0)); B.tri(P(a, yb, -t0), P(a, yT, -t0), P(a, yT, -tT));
  B.m('dach', dach); const q = giebel ? k * spitz / (w / 2) : .05, L = P(a - k, yT - q, -t0 + k), R = P(b + k, yT - q, -t0 + k), tq = (yT - q - h) / s, Rb = P(b + k, yT - q, -tq), Lb = P(a - k, yT - q, -tq), y = yA + .05, A = P(u, y, giebel ? -t0 + k : Math.max(-tA + .02, -t0 - w * .46)), Ab = P(u, y, -tA - .06);
  B.quad(R, Rb, Ab, A); B.quad(Lb, L, A, Ab); if (!giebel) B.tri(L, R, A);
  if (!B.lod && o.saum !== false) { B.m('putz', WEISS); if (giebel) { const c = o.saum ?? .14, d = -t0 + k - .01; for (const [m, n] of [[a - k, u], [u, b + k]]) { const y0 = m === u ? y : yT - q, y1 = n === u ? y : yT - q; B.quad(P(m, y0 - c, d), P(n, y1 - c, d), P(n, y1 - .01, d), P(m, y0 - .01, d)); } } else B.quad(P(a, yT - .2, -t0 + .02), P(b, yT - .2, -t0 + .02), P(b + k, yT - .05, -t0 + k), P(a - k, yT - .05, -t0 + k)); }
  for (const f of o.fenster ?? []) { const [n, du, dy, fw, fh, laden] = f, hell = rnd() < .4 ? .8 : 0; if (B.lod && fw < .5) continue; W.bild(n, u + du, yb + dy, fw, fh, -t0 + .035, '#ffffff', hell); if (laden && !B.lod) for (const v of [-1, 1]) { const m = u + du + v * (fw / 2 + .17); if (laden[2]) { B.m('stahl', laden[2]); W.feld(m - .16, yb + dy - .03, m + .16, yb + dy + fh + .03, -t0 + .04); } W.bild(laden[0], m, yb + dy, laden[2] ? .24 : .32, fh, -t0 + .05, laden[1]); } }
}
/** Fledermausgaube: Welle im Dach mit Fensterband */
function fleder(B, W, h, s, u, w, t0, hoch, dach, rnd, putz) {
  if (B.lod) return; const { P } = W, n = 6, yb = h + t0 * s, f = (i) => yb + hoch * Math.cos(Math.PI * (i / n - .5)) ** 1.6; for (let i = 0; i < n; i++) { const u0 = u - w / 2 + w * i / n, u1 = u0 + w / n, y0 = f(i), y1 = f(i + 1); B.m('putz', putz); B.quad(P(u0, yb - .05, -t0), P(u1, yb - .05, -t0), P(u1, y1, -t0), P(u0, y0, -t0)); B.m('dach', dach); B.quad(P(u0, y0 + .04, -t0 + .2), P(u1, y1 + .04, -t0 + .2), P(u1, y1 + .04, -(y1 + .04 - h) / s - .03), P(u0, y0 + .04, -(y0 + .04 - h) / s - .03)); }
  W.bild('fleder', u, yb + .06, w * .5, hoch * .62, -t0 + .03, '#ffffff', rnd() < .4 ? .8 : 0);
}
/** Walmdach über Viereck a b c d (Wandfolge von außen links nach rechts); First parallel zu a-b, Einzug [links, rechts] */
function walmdach(B, a, b, c, d, h, r, [e0, e1], farbe, o = {}) {
  const k = o.ueber ?? .34, M = [(d[0] + a[0]) / 2, (d[1] + a[1]) / 2], N = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2], L = Math.hypot(N[0] - M[0], N[1] - M[1]), fx = (N[0] - M[0]) / L, fz = (N[1] - M[1]) / L, T = Math.hypot(d[0] - a[0], d[1] - a[1]) / 2, s = (r - h) / T, qx = -fz, qz = fx, E = (p, u, v) => [p[0] + fx * u + qx * v, h - k * s, p[1] + fz * u + qz * v];
  const l = e0 > .1 ? -k : 0, m = e1 > .1 ? k : 0, A = E(a, l, k), Q = E(b, m, k), C = E(c, m, -k), D = E(d, l, -k), F = [M[0] + fx * e0, r, M[1] + fz * e0], G = [N[0] - fx * e1, r, N[1] - fz * e1];
  B.m('dach', farbe); B.quad(A, Q, G, F); B.quad(C, D, F, G); if (e0 > .1) B.tri(D, A, F); if (e1 > .1) B.tri(Q, C, G); if (!B.lod) { B.m('dach', '#94594a'); B.beam(F, G, .26, .16, true); } return s;
}
function kamin(B, x, z, y0, y1, w, d, rot) { B.m('ziegel', ZIEGEL).box(x, y0, z, w, y1 - y0, d, rot); if (!B.lod && w > .8) { B.m('beton', '#a79f92').box(x, y1, z, w + .16, .14, d + .16, rot); } }

// --- Reihenhäuser ---
const merk = new WeakMap();
function untersuche(world, b) {
  if (merk.has(b)) return merk.get(b);
  const n = b.pts.length / 2, p = b.pts; let A = 0; for (let i = 0, j = n - 1; i < n; j = i++) A += p[j * 2] * p[i * 2 + 1] - p[i * 2] * p[j * 2 + 1]; const Q = []; for (let i = 0; i < n; i++) { const k = A > 0 ? n - 1 - i : i; Q.push([p[k * 2], p[k * 2 + 1]]); }
  const w = (b.a ?? 0) * Math.PI / 180, dx = Math.cos(w), dz = -Math.sin(w), E = Q.map((a, i) => { const c = Q[(i + 1) % n], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1e-6, ux = (c[0] - a[0]) / l, uz = (c[1] - a[1]) / l, e = { i, p: a, q: c, l, ux, uz, nx: -uz, nz: ux, mx: (a[0] + c[0]) / 2, mz: (a[1] + c[1]) / 2, traufe: Math.abs(ux * dx + uz * dz) > .72 }; let k = 0; for (const t of [.2, .5, .8]) { const o = world.buildingAt(a[0] + ux * l * t + e.nx * .45, a[1] + uz * l * t + e.nz * .45); if (o && o !== b && o.h > b.h - .75) k++; } e.nachbar = k === 3; e.teils = k > 0; return e; });
  const r = { Q, E }; merk.set(b, r); return r;
}
function haus(B, b, S, rnd) {
  const { world } = B, U = untersuche(world, b), { Q, E } = U, { h, r, g } = b, name = strasse(b), nr = nummer(b), putz = S.w[(Math.floor(nr / 6) + name.length) % S.w.length], dach = DACH[(Math.floor(nr / 3) * 7 + b.i % 3) % DACH.length];
  const wa = (b.a ?? 0) * Math.PI / 180, berg = (p) => -p[0] * Math.sin(wa) - p[1] * Math.cos(wa), bv = Q.map(berg), b0 = Math.min(...bv), b1 = Math.max(...bv), first = (p) => berg(p) > (b0 + b1) / 2, pult = b.t === 3, nied = h - g < 5;
  // Dach- und Wandflächen: aus den Vermessungsdaten oder als Satteldach
  let D, V; if (b.f) { const P3 = (q) => { const o = []; for (let i = 1; i < q.length; i += 3) o.push([q[i], q[i + 1], q[i + 2]]); return o; }; D = b.f.filter((q) => q[0] === 1).map(P3); V = b.f.filter((q) => q[0] === 0).map(P3); }
  else if (b.t === 3) { D = [Q.map((p, i) => [p[0], first(p) ? r : h, p[1]])]; V = Q.map((p, i) => { const o = Q[(i + 1) % Q.length]; return [[p[0], g, p[1]], [o[0], g, o[1]], [o[0], first(o) ? r : h, o[1]], [p[0], first(p) ? r : h, p[1]]]; }); }
  else { const w = (b.a ?? 0) * Math.PI / 180, c = Math.abs(E[0].ux * Math.cos(w) - E[0].uz * Math.sin(w)) >= Math.abs(E[1].ux * Math.cos(w) - E[1].uz * Math.sin(w)) ? 0 : 1, q = (i) => Q[(i + c) % 4], y = (p, v) => [p[0], v, p[1]], m = (p, o, t = .5) => [p[0] + (o[0] - p[0]) * t, p[1] + (o[1] - p[1]) * t]; let M1 = m(q(1), q(2)), M3 = m(q(3), q(0)); if (b.t === 2) { const T = Math.hypot(q(1)[0] - q(2)[0], q(1)[1] - q(2)[1]) / 2, L = Math.hypot(M1[0] - M3[0], M1[1] - M3[1]), e = Math.min(.45, T * .9 / L), a = m(M3, M1, e); M1 = m(M1, M3, e); M3 = a; }
    D = [[y(q(0), h), y(q(1), h), y(M1, r), y(M3, r)], [y(q(2), h), y(q(3), h), y(M3, r), y(M1, r)]]; if (b.t === 2) D.push([y(q(1), h), y(q(2), h), y(M1, r)], [y(q(3), h), y(q(0), h), y(M3, r)]);
    V = [0, 1, 2, 3].map((i) => { const a = q(i), o = q(i + 1), u = [y(a, g), y(o, g), y(o, h)]; if (i % 2 && b.t !== 2) u.push(y(i === 1 ? M1 : M3, r)); u.push(y(a, h)); return u; }); }
  const istHoch = (x, z) => { let m = 0; for (const q of D) { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][2] > z) !== (q[j][2] > z) && x < (q[j][0] - q[i][0]) * (z - q[i][2]) / (q[j][2] - q[i][2]) + q[i][0]) c = !c; if (!c) continue; let nx = 0, ny = 0, nz = 0; for (let i = 0, j = q.length - 1; i < q.length; j = i++) { nx += (q[j][1] - q[i][1]) * (q[j][2] + q[i][2]); ny += (q[j][2] - q[i][2]) * (q[j][0] + q[i][0]); nz += (q[j][0] - q[i][0]) * (q[j][1] + q[i][1]); } if (Math.abs(ny) > 1e-3) m = Math.max(m, q[0][1] - (nx * (x - q[0][0]) + nz * (z - q[0][2])) / ny); } return m; };
  // Straßenseite: Traufwand, die der eigenen Straße am nächsten liegt
  const weg = (e, f) => world.roads.nearest(e.mx + e.nx * .4, e.mz + e.nz * .4, 60, f), eigene = (q) => world.roads.name(q) === name; let { F = null, bw = null } = U, best = 1e9; if (!('F' in U)) for (const e of E) { if (e.nachbar || e.l < 1.5 || pult && e.traufe || !pult && !e.traufe && b.t !== 2) continue; const w = weg(e, eigene) ?? weg(e); if (w && name === 'Am Tore') w.rang = 9 + 9 * (e.nx * (e.mx + 3448.5) + e.nz * (e.mz + 326)) / Math.hypot(e.mx + 3448.5, e.mz + 326); if (w && (w.rang ?? w.dist) < best) { best = w.rang ?? w.dist; F = e; bw = w; } }
  U.F = F; U.bw = bw;
  const tief = F ? Math.max(...Q.map((p) => -((p[0] - F.p[0]) * F.nx + (p[1] - F.p[1]) * F.nz))) : 9, s = pult ? (r - h) / (b1 - b0) : (r - h) / (tief / 2), H = F ? E.find((e) => e !== F && (pult ? !e.traufe : e.traufe) && e.l > 2.4 && e.nx * F.nx + e.nz * F.nz < -.7) : null;
  // Dachüberstand
  const kragen = ([x, y, z]) => { let ox = 0, oz = 0, u = 0; for (const e of E) { const t = Math.max(0, Math.min(1, ((x - e.p[0]) * e.ux + (z - e.p[1]) * e.uz) / e.l)), d = Math.hypot(x - e.p[0] - e.ux * e.l * t, z - e.p[1] - e.uz * e.l * t); if (d > .3 || e.l < .4) continue; if (e.nachbar) { ox += e.nx * .08; oz += e.nz * .08; continue; } const tr = y < h + .5 && (e.traufe || b.t === 2 || b.f && !V.some((w) => w.some((q) => q[1] > h + 1.5 && Math.hypot(q[0] - e.mx, q[2] - e.mz) < e.l * .5))), k = tr ? .32 : .14; ox += e.nx * k; oz += e.nz * k; if (tr) u = .32 * s; } return [x + ox, y - Math.min(u, .4), z + oz]; };
  const torb = b.i === TORBOGEN; B.m('dach', dach); for (const q of D) { let ny = 0; for (let i = 0, j = q.length - 1; i < q.length; j = i++) ny += (q[j][2] - q[i][2]) * (q[j][0] + q[i][0]); const K = q.map(kragen); B.poly(ny < 0 ? K.reverse() : K); }
  // Wände (ohne Brandwände zum Nachbarn)
  const nische = S.nische && F && !b.f && F.l > 4 && !B.lod; B.m('putz', putz); if (!torb) for (const v of V) { let mx = 0, mz = 0, nx = 0, nz = 0; for (let i = 0, j = v.length - 1; i < v.length; j = i++) { mx += v[i][0] / v.length; mz += v[i][2] / v.length; nx += (v[j][1] - v[i][1]) * (v[j][2] + v[i][2]); nz += (v[j][0] - v[i][0]) * (v[j][1] + v[i][1]); } let e = null, m = 1e9; for (const q of E) { const t = Math.max(0, Math.min(1, (mx - q.p[0]) * q.ux + (mz - q.p[1]) * q.uz)), d = Math.abs((mx - q.p[0]) * q.nx + (mz - q.p[1]) * q.nz) + Math.max(0, Math.abs((mx - q.mx) * q.ux + (mz - q.mz) * q.uz) - q.l / 2) + t * 0; if (d < m) { m = d; e = q; } } if (!e || e.nachbar || e === F && nische) continue; const K = v.map((q) => [q[0], q[1] < g + .5 ? q[1] - 1.8 : q[1], q[2]]); B.poly(nx * e.nx + nz * e.nz < 0 ? K.reverse() : K); }
  if (torb) return torbogen(B, g, h, s, putz, rnd); if (!pult) for (const e of E) { if (!e.traufe || e.nachbar || e === F || e === H || e.l < .3) continue; const R = wand(B, e.p, e.q, rnd); R.gesims(0, e.l, h, { s }); if (!B.lod) { B.m('ziegel', '#8f5946'); R.feld(0, g - 1.8, e.l, g + .36, .02); } } if (!F) return; const W = wand(B, F.p, F.q, rnd), { P, l } = W, vm = P(l / 2, 0, .8), yG = world.height(vm[0], vm[2]), yF = Math.max(yG + .45, g + .3), L = S.l, sp = nr % 2 ? 1 : -1, X = (t) => sp > 0 ? l * t : l * (1 - t), yo = nied ? h + .35 : h - 1.75 - .35 * Math.max(0, Math.min(1.4, h - g - 6)), tuerfarbe = S.t[(nr >> 1) % S.t.length], klein = l < 4.95, schmal = l < 3.3, mitTuer = !schmal || b.i % 2 === 1;
  if (pult) return halbhaus();
  // Vorderseite
  const uT = schmal ? l / 2 : klein ? X(.2) : X(.16), p = schmal ? mitTuer ? [] : [[l / 2, Math.min(1.35, l - .5), 'f2']] : klein ? [[X(.66), 1.35, 'f2']] : l < 8 ? [[X(.39), .85, 'f1'], [X(.74), 1.75, 'f3']] : [[X(.36), 1.3, 'f2'], [X(.6), 1.3, 'f2'], [X(.85), 1.3, 'f2']], ob = schmal ? [[l / 2, Math.min(.95, l - .6)]] : klein ? [[X(.25), .95], [X(.75), .95]] : l < 8 ? [[X(.27), 1.25], [X(.75), 1.25]] : [[X(.15), 1.2], [X(.39), 1.2], [X(.62), 1.2], [X(.86), 1.2]];
  if (nische) { const br = Math.min(3, l * .5), um = X(.3); fassade(B, F.p, F.q, g - 1.8, h, [{ u: um, w: br, y: yF, h: 2.5, f: 'zu', farbe: '#cfc5a8', tiefe: 1.1 }], { farbe: putz, leibung: '#cbbf9f' }); W.bild('tuer1', um + sp * br * .2, yF, .95, 2.1, -1.06, tuerfarbe, 0); W.bild('f1', um - sp * br * .22, yF + .95, .75, 1.1, -1.06, '#ffffff', .8); B.m('ziegel', ZIEGEL); for (const q of [-1, 1]) W.kasten(um + q * (br / 2 - .1), -.2, yF - .5, .5, 3, .5, { oben: false }); W.kasten(um, .5, yG - .4, br + .5, yF - yG + .4, 1.1); W.kasten(um, .95, yG - .4, br + 1, (yF - yG) * .5 + .4, 1.1); B.licht(...P(um, yF + 2.25, -.3), WARM, .7); W.fenster(X(.74), yF + .9, .95, 1.2); W.fenster(X(.92), yF + .9, .8, 1.2); }
  else { if (mitTuer) W.tuer(uT, yF, tuerfarbe); for (const [u, w, f] of p) W.fenster(u, yF + .85, w, 1.25, { f });
    if (!B.lod) { const st = P(uT, 0, .55), s2 = P(uT, 0, 1.2); if (mitTuer) { B.m('ziegel', ZIEGEL); B.box(st[0], yG - .4, st[2], 1.35, yF - yG + .4, 1.1, W.rot); B.box(s2[0], yG - .4, s2[2], 1.35, (yF - yG) * .5 + .4, .4, W.rot); } if (S.g !== '' || rnd() < .6) B.strip('spalier', P(.12, yF + .1, .025), P(l - .12, yF + .1, .025), 2.15, '#cfc3a4'); if (rnd() < .5) { const u = X(.5) + (rnd() - .5) * .3, w = .55 + rnd() * .5; B.strip('ranke', P(u - w, yG, .09), P(u + w, yG, .09), 2 + rnd() * 1.4, ['#5c7a38', '#6d8541', '#4d6b35'][Math.floor(rnd() * 3)]); } if (rnd() < .22) B.licht(...P(uT, yF + 2.4, .2), WARM, .5); }
  }
  if (!B.lod && !nied && p.length && rnd() < .22) { const [u, w] = p[p.length - 1]; W.kasten(u, .16, yF + .62, w, .2, .22); B.m('laub', ['#a8504a', '#b57a3c', '#8d5a86'][nr % 3]); W.kasten(u, .16, yF + .8, w - .06, .2, .24); } // Blumenkasten
  if (!B.lod) { B.m('ziegel', '#8f5946'); W.feld(0, g - 1.8, l, Math.min(yG, yF) + .28, .02); } if (!nied) for (const [u, w] of ob) W.fenster(u, yo, w, 1.2, { laden: l > 1.75 ? L : null, lw: schmal ? .32 : undefined }); W.gesims(0, l, h, { s }); if (nr % 2) W.rohr(.08, yG - .1, h);
  // Gauben
  const fm = P(l / 2, 0, -tief * .46), voll = istHoch(fm[0], fm[2]) > h + (r - h) * .8, G = nied ? 'nied' : S.g === 'wechsel' ? (Math.floor(nr / 9) % 2 ? 'giebel' : 'fleder') : S.g; const satt = (u, t) => { const q = P(u, 0, -t); return istHoch(q[0], q[2]) > h + t * s - .25; };
  if (voll && l > 3.5 && G) {
    if (G === 'walm') { if (nr % 3 === 0 && satt(.3, 1.8) && satt(l - .3, 1.8)) gaube(B, W, 'walm', h, s, l / 2, Math.min(3.9, l * .84), 0, 1.75, 1.15, putz, dach, rnd, { fenster: [['gaube', -l * .19, .55, 1.0, .8, L], ['gaube', l * .19, .55, 1.0, .8, L]], ueber: .26 }); else gaube(B, W, 'walm', h, s, l / 2, 1.35, .85, .82, .6, putz, dach, rnd, { fenster: [['gaube', 0, .12, .95, .58]] }); }
    else if (G === 'nied') gaube(B, W, 'giebel', h, s, l / 2, Math.min(3.4, l * .62), 0, 1.15, 1.7, putz, dach, rnd, { fenster: [['klein', -.42, .85, .46, .6], ['klein', .42, .85, .46, .6]], ueber: .16, saum: .16 });
    else if (G === 'giebel') { if (nr % 2) gaube(B, W, 'giebel', h, s, X(.5), Math.min(2.5, l * .5), 0, .75, 1.75, putz, dach, rnd, { fenster: [['klein', -.36, .7, .36, .46], ['klein', .36, .7, .36, .46]], ueber: .14 }); }
    else if (G === 'fleder') { if (nr % 2) fleder(B, W, h, s, X(.55), Math.min(3.9, l * .84), .8, .95, dach, rnd, putz); }
    else if (G === 'zwerch' && nr % 2 === 0) gaube(B, W, 'giebel', h, s, l / 2, Math.min(4.6, l * .72), 0, 1.35, 1.75, putz, dach, rnd, { fenster: [['f2', -.95, .25, .85, .95, L], ['f2', .95, .25, .85, .95, L]], saum: .34, ueber: .28 });
  }
  if (nr % 2 && voll && !B.lod) { const c = P(sp > 0 ? .35 : l - .35, 0, -tief / 2 + .2); if (istHoch(c[0], c[2]) > r - .9) kamin(B, c[0], c[2], r - .9, r + 1.15, .55, .9, W.rot); }
  // Gartenseite
  if (H) { const R = wand(B, H.p, H.q, rnd), hm = R.P(R.l / 2, 0, .6), yH = Math.max(world.height(hm[0], hm[2]) + .2, g + .15), k = R.l; if (k > 3.2) { if (!nied) { R.fenster(k * .27, yo, 1.05, 1.15); R.fenster(k * .73, yo, 1.05, 1.15); } if (!H.teils || rnd() < .5) { R.fenster(k * .68, yH + .95, 1.2, 1.15); R.bild('tuer2', k * .24, yH, .9, 2.05, .04, tuerfarbe, 0); } } R.gesims(0, k, h, { s, rinne: !!(nr % 2) }); }
  // freie Giebel
  for (const e of E) { if (e.traufe || e.nachbar || e.l < 4 || b.t === 2 || B.lod) continue; const G2 = wand(B, e.p, e.q, rnd), hoch = V.some((v) => v.some((q) => q[1] > h + 2.4 && Math.hypot(q[0] - e.mx, q[2] - e.mz) < 1.2)), w = e.l; for (const t of w > 7.5 ? [.2, .5, .8] : [.3, .7]) if ((!e.teils || t !== .5) && !(nied && (t < .3 || t > .7))) G2.fenster(w * t, yo, 1, 1.2, { laden: L }); if (!e.teils) { G2.fenster(w * .28, yF + .85, 1.2, 1.25); G2.fenster(w * .72, yF + .85, 1.2, 1.25); if (rnd() < .7) B.strip('spalier', G2.P(.1, yF + .1, .025), G2.P(w - .1, yF + .1, .025), 2.15, '#cfc3a4'); } if (hoch && w > 6 && !nied) { G2.fenster(w * .5 - .85, h + .55, .9, 1.05, { laden: L, lw: .3 }); G2.fenster(w * .5 + .85, h + .55, .9, 1.05, { laden: L, lw: .3 }); G2.bild('klein', w * .5, r - 1.5, .4, .45, .03, '#ffffff', 0); } }
  waesche();
  // Hecke im Vorgarten, Durchgang vor der Tür
  const frei = bw.dist - bw.edge.w / 2; if (!B.lod && frei > 3.6 && rnd() < S.hecke && !(name === 'Schillerplatz' && F.mx < -3402)) { const d = Math.min(frei - 1.9, 4.6), hh = .75 + rnd() * .35; for (const [u0, u1] of [[0, uT - .75], [uT + .75, l]]) { if (u1 - u0 < .5) continue; const c = P((u0 + u1) / 2, 0, d); if (world.buildingAt(c[0], c[2]) || [u0, (u0 + u1) / 2, u1].some((u) => { const q = P(u, 0, d), r = world.roads.nearest(q[0], q[2], 8, (e) => e.c <= 6); return r && r.dist < r.edge.w / 2 + .5; })) continue; const y = world.height(c[0], c[2]); B.m('laub', ['#6a7d45', '#5e7440', '#728248'][nr % 3]).box(c[0], y - .3, c[2], u1 - u0 + .02, hh + .3, .6, W.rot); B.kKasten(c[0], c[2], u1 - u0, .6, W.rot, y - .5, y + hh, { kind: 'hecke' }); } }
  /** Hälfte eines Doppelhauses mit Giebel zur Straße: Tür am First, Fensterband darüber */
  function halbhaus() {
    const li = first(F.p), U2 = (t) => li ? t : l - t; W.tuer(U2(.72), yF, tuerfarbe); W.fenster(U2(l * .64), yF + .85, Math.min(1.75, l * .32), 1.25, { f: 'f3' }); for (const t of [1.05, l - 1.35]) W.fenster(U2(t), h - 1.7, 1, 1.2, { laden: L, lw: .36 }); W.fenster(U2(1), h + .85, .9, 1.1, { laden: L, lw: .32 });
    if (!B.lod) { B.m('ziegel', ZIEGEL); for (const [d, t, f] of [[.55, 1.1, 1], [1.2, .4, .5]]) { const q = P(U2(.7), 0, d); B.box(q[0], yG - .4, q[2], 1.4, (yF - yG) * f + .4, t, W.rot); } B.m('beton', '#a89f90'); W.feld(0, g - 1.8, l, Math.min(yG, yF) + .3, .02); B.strip('spalier', P(.12, yF + .1, .025), P(l - .12, yF + .1, .025), 2.15, '#cfc3a4'); if (rnd() < .6) { const u = U2(l * .42); B.strip('ranke', P(u - .6, yG, .09), P(u + .6, yG, .09), 2.2 + rnd() * 1.2, '#5c7a38'); } B.licht(...P(U2(.3), yF + 2.35, .15), WARM, .5); W.rohr(U2(l - .1), yG - .1, h); }
    if (H) { const R = wand(B, H.p, H.q, rnd), a = first(H.p), V2 = (t) => a ? t : R.l - t; for (const t of [1.2, R.l - 1.4]) { R.fenster(V2(t), h - 1.7, 1, 1.2, { laden: L, lw: .36 }); R.fenster(V2(t), yF + .85, 1.15, 1.25); } R.fenster(V2(1.1), h + .85, .9, 1.1); }
    for (const e of E) { if (!e.traufe || e.nachbar || first(e.p) || e.l < 3) continue; const R = wand(B, e.p, e.q, rnd); for (const t of R.l > 5.5 ? [.25, .72] : [.5]) { R.fenster(R.l * t, h - 1.8, 1, 1.2, { laden: L, lw: .36 }); if (!e.teils) R.fenster(R.l * t, yF + .85, 1.15, 1.25); } R.gesims(0, R.l, h, { s }); }
    if (first(F.p) && !B.lod) { const c = P(.35, 0, -(tief || 7) * .45); kamin(B, c[0], c[2], r - 1, r + 1.35, .6, 1, W.rot); }
  }
  /** Wäsche hinterm Haus */
  function waesche() {
    if (B.lod || !H || nr % 8 !== 2) return; const m = [H.mx + H.nx * 7.5, H.mz + H.nz * 7.5], q = [H.ux, H.uz], a = [m[0] - q[0] * 2.4, m[1] - q[1] * 2.4], c = [m[0] + q[0] * 2.4, m[1] + q[1] * 2.4]; for (const p of [a, m, c]) if (world.buildingAt(p[0], p[1])) return; const rw = world.roads.nearest(m[0], m[1], 12); if (rw && rw.dist < 5) return;
    const y = world.height(m[0], m[1]); B.m('stahl', '#8f9896'); for (const p of [a, c]) { B.beam([p[0], y - .3, p[1]], [p[0], y + 2, p[1]], .07); B.beam([p[0] - q[1] * .45, y + 1.95, p[1] + q[0] * .45], [p[0] + q[1] * .45, y + 1.95, p[1] - q[0] * .45], .05); } const F4 = ['#e9e6dd', '#b9c9d2', '#c98f7c', '#d9c48c', '#7f97a8']; for (const v of [-.4, .4]) { let t = .35 + rnd() * .4; while (t < 4.2) { const w = .45 + rnd() * .75, hh = .55 + rnd() * .75, p = (k, Y) => [a[0] + q[0] * k - q[1] * v, y + Y, a[1] + q[1] * k + q[0] * v]; if (t + w > 4.6) break; B.m('stahl', F4[Math.floor(rnd() * 5)]); B.quad(p(t, 1.95 - hh), p(t + w, 1.95 - hh), p(t + w, 1.95), p(t, 1.95)); B.quad(p(t + w, 1.95 - hh), p(t, 1.95 - hh), p(t, 1.95), p(t + w, 1.95)); t += w + .1 + rnd() * .2; } }
  }
}

/** Tor in der Hufeisenreihe: die Straße Am Tore führt unter dem Haus hindurch */
function torbogen(B, g, h, s, putz, rnd) {
  const a = [-3472.8, -339.9], b = [-3471, -343.5], c = [-3477.6, -348], d = [-3480.4, -342.8], y0 = g - 1.8, oben = g + 4.15, bo = (l, w) => ({ u: l / 2, w, y: g - 1.5, h: 5.5, bogen: 1.45 }), W = wand(B, a, b, rnd), V = wand(B, c, d, rnd), o = { farbe: putz, innen: oben, kranz: ZIEGEL }, w0 = 3.35, w1 = 4.7, p = (w, q) => { const r = w.P(q, 0); return [r[0], r[2]]; };
  bogenwand(B, a, b, y0, h, [bo(W.l, w0)], o); bogenwand(B, c, d, y0, h, [bo(V.l, w1)], o); const I0 = p(W, (W.l - w0) / 2), I1 = p(W, (W.l + w0) / 2), O0 = p(V, (V.l - w1) / 2), O1 = p(V, (V.l + w1) / 2);
  for (const [m, n] of [[I0, O1], [O0, I1]]) { B.m('putz', '#d9b57e'); wand(B, m, n, rnd).feld(0, y0, Math.hypot(n[0] - m[0], n[1] - m[1]), oben, 0); if (!B.lod) { B.m('ziegel', ZIEGEL); wand(B, m, n, rnd).feld(0, y0, Math.hypot(n[0] - m[0], n[1] - m[1]), g + .9, .03); } } decke(B, O1, I0, I1, O0, oben, WEISS);
  W.fenster(W.l / 2, g + 4.55, .95, 1.05, { laden: STIL['Am Tore'].l, auf: true }); for (const t of [.3, .7]) V.fenster(V.l * t, g + 4.55, .95, 1.05, { laden: STIL['Am Tore'].l, auf: true }); for (const w of [W, V]) w.gesims(0, w.l, h, { s });
  const m = [(I0[0] + O0[0] + I1[0] + O1[0]) / 4, (I0[1] + O0[1] + I1[1] + O1[1]) / 4]; B.lampe(m[0], oben - .35, m[1], WARM, .9, 1.2, 10); B.k({ type: 'poly', pts: [a, b, c, d].flat(), y0: oben, y1: 17.5, kind: 'landmark' }); B.k({ type: 'poly', pts: [a, I0, O1, d].flat(), y0, y1: 17, kind: 'landmark' }); B.k({ type: 'poly', pts: [I1, b, c, O0].flat(), y0, y1: 17, kind: 'landmark' });
}

/** Hecken an den Mistwegen (schmale Fußwege zwischen den Gärten) */
function hecken(B, wege, rnd) {
  if (B.lod) return; const { world } = B; for (const e of wege) for (let i = 2; i < e.p.length; i += 2) { const ax = e.p[i - 2], az = e.p[i - 1], dx = e.p[i] - ax, dz = e.p[i + 1] - az, L = Math.hypot(dx, dz), n = Math.floor(L / 5); if (!n) continue; const ux = dx / L, uz = dz / L, st = L / n; for (let k = 0; k < n; k++) for (const s of [-1, 1]) { if (rnd() < .12) continue; const o = e.w / 2 + .75, x = ax + ux * st * (k + .5) - uz * o * s, z = az + uz * st * (k + .5) + ux * o * s; let ok = true; for (const t of [-.5, 0, .5]) for (const q of [-.7, .7]) if (world.buildingAt(x + ux * st * t - uz * q, z + uz * st * t + ux * q)) ok = false; for (const t of [-.5, 0, .5]) { const r = world.roads.nearest(x + ux * st * t, z + uz * st * t, 7, (q) => q !== e); if (r && r.dist < r.edge.w / 2 + .9) ok = false; } if (!ok) continue; const h = .95 + rnd() * .35, y = Math.min(world.height(x - ux * st / 2, z - uz * st / 2), world.height(x + ux * st / 2, z + uz * st / 2)), rot = Math.atan2(-uz, ux); B.m('laub', rnd() < .5 ? '#64783f' : '#5a6f3c').box(x, y - .3, z, st + .04, h + .3, .62, rot); B.kKasten(x, z, st, .62, rot, y - .5, y + h, { kind: 'hecke' }); } }
}

// --- Bauten mit Bögen: Mauer mit Durchgängen, innen und außen, Körper an den Pfeilern ---
function bogenwand(B, a, b, y0, y1, O, o = {}) {
  const t = o.dicke ?? .42, dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l, nx = -uz, nz = ux; const Q = O.map((q) => ({ f: 'offen', kranz: q.kranzFarbe ?? o.kranz ?? ZIEGEL, kranzStoff: o.kranzStoff ?? 'ziegel', kranzBreite: .3, tiefe: t, ...q }));
  fassade(B, a, b, y0, y1, Q, { farbe: o.farbe, leibung: o.leibung ?? WEISS }); if (!B.lod) fassade(B, [b[0] - nx * t, b[1] - nz * t], [a[0] - nx * t, a[1] - nz * t], y0, o.innen ?? y1, O.map((q) => ({ ...q, u: l - q.u, f: 'offen', tiefe: .01, kranz: undefined })), { farbe: o.innenfarbe ?? WEISS });
  const S = [...O].sort((m, n) => m.u - n.u); let u = 0; const pf = (p, q) => { if (q - p < .1) return; const m = (p + q) / 2; B.kKasten(a[0] + ux * m - nx * t / 2, a[1] + uz * m - nz * t / 2, q - p, t, Math.atan2(-uz, ux), y0, o.innen ?? y1); }; for (const q of S) { pf(u, q.u - q.w / 2); u = q.u + q.w / 2; } pf(u, l);
}
const decke = (B, a, b, c, d, y, farbe) => { B.m('putz', farbe); B.quad([d[0], y, d[1]], [c[0], y, c[1]], [b[0], y, b[1]], [a[0], y, a[1]]); }, boden = (B, a, b, c, d, y, stoff, farbe) => { B.m(stoff, farbe); B.quad([a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], [d[0], y, d[1]]); };
const auf = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const HERZ = ['herz', '#5f8f9b'], RAUTE = ['raute', '#4e8a6c'], HELL = ['herz', '#c3d5d4'];

/** Piesteritzer Hof: Gasthof mit Saal, hohes Walmdach, seitlich die Torbögen nach Am Tore */
function hof(B, rnd, L) {
  const a = [-3466.2, -303.7], b = [-3430.3, -302.5], c = [-3430.5, -318.8], d = [-3465.9, -319.9], y0 = 7.4, g = 9.15, h = 17.8, r = 27.35, putz = OCKER[1];
  // Südseite zum Platz: hohe Bogenfenster unten, Fenster mit Läden oben
  const W = wand(B, a, b, rnd), N = 9, ax = (i) => W.l * (i + .5) / N, U = []; for (let i = 0; i < N; i++) U.push(i === 4 ? { u: ax(i), w: 2.1, y: g + .45, h: 3.3, bogen: 1.05, f: 'zu', farbe: '#5a7f8c', tiefe: .5, kranz: WEISS, kranzStoff: 'putz', kranzBreite: .34 } : { u: ax(i), w: 1.75, y: g + 1.05, h: 2.7, bogen: .87, teil: [4, 4], rahmen: '#f3f1ea', tiefe: .22, kranz: WEISS, kranzStoff: 'putz', kranzBreite: .2 });
  fassade(B, a, b, y0, h, U, { farbe: putz, leibung: WEISS }); if (!B.lod) { B.m('ziegel', ZIEGEL); W.feld(0, y0, W.l, g + .75, .04); W.bild('tuer1', ax(4) - .5, g + .45, .95, 2.3, -.46, BLAU[1], .9); W.bild('tuer1', ax(4) + .5, g + .45, .95, 2.3, -.46, BLAU[1], .9); W.kasten(ax(4), .7, g - .5, 4.2, .8, 1.4); W.kasten(ax(4), 1.1, g - .5, 5, .65, 1.5); B.m('putz', WEISS); W.feld(0, 13.18, W.l, 13.34, .05); }
  for (let i = 0; i < N; i++) W.fenster(ax(i), 14.4, 1.35, 1.6, { laden: HERZ, f: 'f2' }); W.gesims(0, W.l, h, { o: .5, s: .9, hoch: .5 }); for (const u of [.12, W.l - .12]) W.rohr(u, g, h);
  L.push([...W.P(ax(4), 13.8, .09), 9.4, .62, W.rot + Math.PI, (q, w, H) => { q.fillStyle = '#ca9b60'; q.fillRect(0, 0, w, H); schrift(q, 'PIESTERITZER  HOF', w / 2, H * .54, H * .82, '#4a2f1d', { art: 'Georgia, serif' }); }, 512]);
  const R = wand(B, c, d, rnd), M = []; for (let i = 0; i < 8; i++) { if (i === 3 || i === 4) continue; M.push({ u: R.l * (i + .5) / 8, w: 1.5, y: g + 1.05, h: 2.4, bogen: .75, teil: [2, 4], rahmen: '#f3f1ea' }); } fassade(B, c, d, y0, h, M, { farbe: putz, leibung: WEISS }); for (let i = 0; i < 8; i++) if (i !== 3 && i !== 4) R.fenster(R.l * (i + .5) / 8, 14.4, 1.3, 1.6, { laden: HERZ }); R.gesims(0, R.l, h, { o: .5, s: .9, hoch: .5 });
  for (const [p, q] of [[b, c], [d, a]]) { const S = wand(B, p, q, rnd); B.m('putz', putz); S.feld(0, y0, S.l, h, 0); for (const u of [2.2, S.l - 2.2]) S.fenster(u, 16.2, 1.1, 1.1); S.gesims(0, S.l, h, { o: .5, s: .9, hoch: .5 }); }
  const s = walmdach(B, a, b, c, d, h, r, [8.6, 8.6], DACH[0], { ueber: .5 }); for (let i = 0; i < 6; i++) gaube(B, W, 'walm', h, s, W.l * (i + .5) / 6, 1.5, 1.5, .85, .65, putz, DACH[0], rnd, { fenster: [['gaube', 0, .12, 1.1, .62]] }); for (let i = 1; i < 5; i++) gaube(B, R, 'walm', h, s, R.l * (i + .5) / 6, 1.5, 1.5, .85, .65, putz, DACH[3], rnd, { fenster: [['gaube', 0, .12, 1.1, .62]] });
  for (const x of [-3457, -3440.6]) kamin(B, x, -312, 24, 29.6, 1.15, 2.1, 0);
  // Küchenbau nach Norden
  B.m('putz', OCKER[2]).prisma([-3452.5, -328.7, -3452.8, -319.5, -3445.7, -319.2, -3445.6, -328.5], y0, 17.3); B.m('stahl', '#6e6f6c').box(-3449.2, 17.3, -324, 7.4, .16, 9.5, .02); const K = wand(B, [-3445.6, -328.5], [-3452.5, -328.7], rnd); for (const u of [1.6, 5.2]) { K.fenster(u, 10.6, 1.3, 1.3); K.fenster(u, 14.3, 1.3, 1.3); } for (const [p, q] of [[[-3445.7, -319.4], [-3445.6, -328.5]], [[-3452.5, -328.7], [-3452.8, -319.6]]]) { const S = wand(B, p, q, rnd); for (const u of [2.6, 6.6]) { S.fenster(u, 10.6, 1.3, 1.3); S.fenster(u, 14.3, 1.3, 1.3); } }
  B.lampe(-3448.4, 12.9, -302.2, WARM, 1.1, 1.1, 16); for (const x of [-3463, -3434]) B.flut(x, 11, -298.6, .9, 15, WARM);

  // Flügel mit Torbögen. Bogen 3 m breit, 3,5 m hoch, darüber Fenster mit Läden
  const bogen = (u) => ({ u, w: 3, y: g - 1.6, h: 5.15, bogen: 1.5 });
  const fl = (q, p, bo, fen, ein) => { const w = wand(B, q, p, rnd); if (bo != null) bogenwand(B, q, p, y0, 15.7, [bogen(bo)], { farbe: putz, innen: 12.95 }); else { B.m('putz', putz); w.feld(0, y0, w.l, 15.7, 0); } for (const u of fen) w.fenster(u, 13.35, 1.05, 1.2, { laden: HERZ }); for (const u of ein ?? []) w.fenster(u, g + 1.4, 1.2, 1.3); w.gesims(0, w.l, 15.7, { s: 1.1 }); return w; };
  fl([-3472, -303.7], [-3466.2, -303.7], 3.9, [1.15, 3.9]); fl([-3466, -313.75], [-3483.4, -314.6], 2.1, [2.1, 5.4, 8.6, 11.8, 15], [5.6, 8.6, 11.8, 15]); fl([-3483.4, -314.6], [-3483.6, -304.3], null, [2.6, 7.6], [2.6, 7.6]); fl([-3483.6, -304.3], [-3481.1, -304.2], null, []);
  fl([-3430.3, -302.5], [-3425.3, -302.3], 2, [1.9]); fl([-3421.1, -312.1], [-3430.4, -312.1], 7.05, [7.05, 3.6, 1.2], [2.6]); fl([-3413.5, -301.8], [-3413.2, -311.8], null, [2.6, 7.4], [2.6, 7.4]); fl([-3416.2, -301.9], [-3413.5, -301.8], null, []);
  for (const [x0, x1, z0, z1] of [[-3469.75, -3466.25, -303.7, -313.8], [-3430.35, -3426.55, -302.5, -312.1]]) { // Durchfahrt innen
    B.m('putz', '#d9a45e'); B.quad([x0, y0, z0], [x0, y0, z1], [x0, 12.95, z1], [x0, 12.95, z0]); B.quad([x1, y0, z1], [x1, y0, z0], [x1, 12.95, z0], [x1, 12.95, z1]); decke(B, [x0, z0], [x1, z0], [x1, z1], [x0, z1], 12.95, WEISS); if (!B.lod) { B.m('ziegel', ZIEGEL); B.quad([x0 + .03, y0, z0], [x0 + .03, y0, z1], [x0 + .03, g + 1, z1], [x0 + .03, g + 1, z0]); B.quad([x1 - .03, y0, z1], [x1 - .03, y0, z0], [x1 - .03, g + 1, z0], [x1 - .03, g + 1, z1]); }
    const xm = (x0 + x1) / 2, zm = (z0 + z1) / 2; B.lampe(xm, 12.5, zm, WARM, .9, 1.2, 11); B.lampe(xm, 13.1, z0 + .35, WARM, .7, .5, 7); B.k({ type: 'box', x: xm, z: zm, w: x1 - x0, d: z0 - z1, rot: 0, y0: 12.95, y1: 18, kind: 'landmark' });
  }
  B.k({ type: 'poly', pts: [-3483.5, -314.5, -3469.8, -313.9, -3469.8, -303.8, -3483.6, -304.3], y0, y1: 18, kind: 'landmark' }); B.k({ type: 'poly', pts: [-3426.5, -312.1, -3413.2, -311.7, -3413.5, -301.8, -3426.5, -302.4], y0, y1: 18, kind: 'landmark' });
}
/** Dach der Torflügel aus den Vermessungsdaten */
function fluegeldach(B, l) { B.m('dach', DACH[1]); for (const b of l) for (const q of b.f ?? []) { if (q[0] !== 1) continue; const P = []; let ny = 0; for (let i = 1; i < q.length; i += 3) P.push([q[i], q[i + 1] - (q[i + 1] < 16.4 ? .3 : 0), q[i + 2] + (q[i + 1] < 16.4 ? (q[i + 2] > -308 ? .3 : -.3) : 0)]); for (let i = 0, j = P.length - 1; i < P.length; j = i++) ny += (P[j][2] - P[i][2]) * (P[j][0] + P[i][0]); B.poly(ny < 0 ? P.reverse() : P); } }

/** Torhaus an der Dessauer Straße: Obergeschoss läuft über die Laube zur Fahrbahn durch. lane 'o' | 'w' = Seite der Lauben */
function torhaus(B, sw, se, ne, nw, g, lane, rnd) {
  const h = 15.3, r = 21.2, T = 4.3, y0 = g - 1.8, oben = 11.75, putz = OCKER[3], o = { farbe: putz, innen: oben, kranz: ZIEGEL }, l = Math.hypot(se[0] - sw[0], se[1] - sw[1]), q = Math.hypot(ne[0] - se[0], ne[1] - se[1]), bo = (u, w = 2.35) => ({ u, w, y: g - 1.3, h: 4.25, bogen: w / 2 }), ost = lane === 'o';
  const A = ost ? [auf(sw, se, 1 - T / l), se, ne, auf(nw, ne, 1 - T / l)] : [auf(se, sw, 1 - T / l), sw, nw, auf(ne, nw, 1 - T / l)]; // Laube: [Süd innen, Süd außen, Nord außen, Nord innen]
  bogenwand(B, sw, se, y0, h, [bo(ost ? l - T / 2 - .15 : T / 2 + .15, 2.7)], o); bogenwand(B, ne, nw, y0, h, [bo(ost ? T / 2 + .15 : l - T / 2 - .15, 2.7)], o); const drei = [1, 3, 5].map((i) => bo(q * i / 6)); if (ost) { bogenwand(B, se, ne, y0, h, drei, o); B.m('putz', putz); wand(B, nw, sw, rnd).feld(0, y0, q, h, 0); } else { bogenwand(B, nw, sw, y0, h, drei, o); B.m('putz', putz); wand(B, se, ne, rnd).feld(0, y0, q, h, 0); }
  // Rückwand der Laube, Boden, Decke
  const I = wand(B, ost ? A[0] : A[3], ost ? A[3] : A[0], rnd); B.m('putz', putz); I.feld(0, y0, I.l, oben, 0); if (!B.lod) { I.tuer(I.l * .3, g + .16, ROT[0], { hell: 1 }); I.fenster(I.l * .7, g + 1, 1.7, 1.3, { f: 'f3', hell: .9 }); B.strip('spalier', I.P(.2, g + .2, .02), I.P(I.l - .2, g + .2, .02), 2.15, '#cfc3a4'); } if (ost) { decke(B, A[0], A[1], A[2], A[3], oben, WEISS); boden(B, A[0], A[1], A[2], A[3], g + .14, 'ziegel', '#8f5544'); } else { decke(B, A[1], A[0], A[3], A[2], oben, WEISS); boden(B, A[1], A[0], A[3], A[2], g + .14, 'ziegel', '#8f5544'); }
  const m = [(A[0][0] + A[2][0]) / 2, (A[0][1] + A[2][1]) / 2]; for (const s of [-2.6, 2.6]) B.lampe(m[0], oben - .35, m[1] + s, WARM, .9, .9, 9); B.k({ type: 'poly', pts: A.flat(), y0: g - 1.5, y1: g + .14, walkable: true, kind: 'landmark' }); B.k({ type: 'poly', pts: A.flat(), y0: oben, y1: 17, kind: 'landmark' });
  // Fenster
  for (const [p, e, lg] of [[sw, se, 0], [se, ne, ost], [ne, nw, 0], [nw, sw, !ost]]) { const W = wand(B, p, e, rnd), n = Math.round(W.l / 3.1), sued = p === sw; for (let i = 0; i < n; i++) W.fenster(W.l * (i + .5) / n, 12.75, 1.15, 1.35, { laden: HELL }); W.gesims(0, W.l, h, { o: .4, s: 1.2, hoch: .42 }); if (lg || B.lod) continue; const frei = sued ? (ost ? [2.2, 5.6, 9] : [l - 2.2, l - 5.6, l - 9]) : p === ne ? (ost ? [l - 2.2, l - 5.6, l - 9] : [2.2, 5.6, 9]) : [q * .3, q * .7]; for (const u of frei) W.fenster(u, g + 1.25, 1.25, 1.35, { laden: HELL }); B.m('beton', '#a89f90'); W.feld(ost && sued || !ost && p === ne ? 0 : lg === 0 ? T : 0, y0, ost && sued || !ost && p === ne ? l - T : W.l, g + .6, .03); }
  walmdach(B, sw, se, ne, nw, h, r, [5.4, 5.4], DACH[1], { ueber: .42 }); for (const t of [.36, .64]) { const c = auf(auf(sw, nw, .5), auf(se, ne, .5), t); kamin(B, c[0], c[1], r - 1.2, r + 1.4, .7, 1.2, 0); }
}
/** Arkade mit Obergeschoss am Schillerplatz */
function laube(B, rnd) {
  const sw = [-3427.6, -227.1], se = [-3418.9, -226.9], ne = [-3418.7, -234.4], nw = [-3427.5, -234.6], g = 8.4, h = 14.6, y0 = 6.8, oben = 11.75, putz = OCKER[0], o = { farbe: putz, innen: oben, kranz: WEISS, kranzStoff: 'putz' }, bo = (u, w = 2.9) => ({ u, w, y: g - 1.3, h: 4.35, bogen: w / 2 });
  bogenwand(B, ne, nw, y0, h, [bo(2.3), bo(6.5)], o); bogenwand(B, se, ne, y0, h, [bo(4.85, 2.8)], o); bogenwand(B, nw, sw, y0, h, [bo(2.65, 2.8)], o); const i0 = [-3427.5, -229.2], i1 = [-3418.85, -229]; decke(B, i0, i1, ne, nw, oben, WEISS); boden(B, i0, i1, ne, nw, g + .13, 'pflaster', '#b9b2a4');
  const I = wand(B, i1, i0, rnd); B.m('putz', putz); I.feld(0, y0, I.l, oben, 0); if (!B.lod) { I.fenster(2.2, g + 1, 1.5, 1.4, { hell: .9 }); I.tuer(4.5, g + .14, BLAU[0]); I.fenster(6.7, g + 1, 1.5, 1.4, { hell: .9 }); B.m('holz', '#7a5a3c'); for (const s of [-2.6, 2.6]) { const p = I.P(4.35 + s, 0, .4); B.box(p[0], g + .5, p[2], 1.7, .07, .42, I.rot, { boden: true }); for (const q of [-.7, .7]) { const e = I.P(4.35 + s + q, 0, .4); B.box(e[0], g + .1, e[2], .08, .42, .4, I.rot, { oben: false }); } } }
  for (const [a, b, us] of [[ne, nw, [1.8, 4.4, 7]], [se, ne, [2.3, 5.4]], [nw, sw, [2.1, 5.2]]]) { const W = wand(B, a, b, rnd); for (const u of us) W.fenster(u, 12.55, 1.1, 1.2, { laden: HERZ }); W.gesims(0, W.l, h, { s: .85 }); }
  walmdach(B, nw, [-3427.7, -222.6], [-3418.8, -222.6], ne, h, 18.4, [4.3, 0], DACH[2]); for (const x of [-3425.2, -3421]) B.lampe(x, oben - .35, -231.8, WARM, .9, 1, 9);
  B.k({ type: 'poly', pts: [...i0, ...i1, ...ne, ...nw], y0: g - 1.5, y1: g + .13, walkable: true, kind: 'landmark' }); B.k({ type: 'poly', pts: [...sw, ...se, ...ne, ...nw], y0: oben, y1: 16, kind: 'landmark' });
}
/** Brunnen am Eingang zum Schillerplatz */
function brunnen(B) {
  const x = -3422.5, z = -244.5, y = B.world.height(x, z); B.m('beton', '#a7a8a6').box(x, y - .5, z, 5.6, .62, 4.4, .02); B.m('beton', '#bfc0bc').lathe(x, z, [[1.35, y + .1], [1.35, y + .27], [.01, y + .27]], 24); B.m('beton', '#d8cdb6').lathe(x, z, [[.4, y + .25], [.4, y + .48], [.27, y + .58], [.25, y + 1.3], [.42, y + 1.42], [.6, y + 1.56], [.62, y + 1.78], [.5, y + 1.78], [.44, y + 1.68], [.01, y + 1.68]], 8); if (B.lod) return;
  B.m('stahl', '#4f6b70').lathe(x, z, [[.47, y + 1.71], [.01, y + 1.71]], 8); B.m('beton', '#cfc3aa'); for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + TAU / 16, u = x + Math.cos(a) * .27, v = z - Math.sin(a) * .27; B.box(u, y + .6, v, .16, .46, .13, a); B.kugel(u + Math.cos(a) * .02, y + 1.14, v - Math.sin(a) * .02, .085, 6); } // vier Figuren
  B.k({ type: 'box', x, z, w: 5.6, d: 4.4, rot: .02, y0: y - .5, y1: y + .12, walkable: true, kind: 'landmark' }); B.k({ type: 'circle', x, z, r: 1.35, y0: y - .5, y1: y + .27, walkable: true, kind: 'landmark' }); B.k({ type: 'circle', x, z, r: .5, y0: y, y1: y + 1.8, kind: 'landmark' }); B.flut(x + 1.6, y + 2.6, z + 1.2, .8, 7, WARM);
  for (let i = 0; i < 6; i++) { const u = -3427.6, v = -250.6 + i * 2.5, w = B.world.height(u, v); B.m('beton', '#b3b1aa').lathe(u, v, [[.15, w - .3], [.15, w + .62], [.1, w + .72], [.01, w + .74]], 7); B.k({ type: 'circle', x: u, z: v, r: .17, y0: w - .3, y1: w + .74, kind: 'landmark' }); }
}
/** Kinderwagen mit Verdeck, blickt nach Norden */
function kinderwagen(B, x, z, r, farbe) {
  const y = B.world.height(x, z), s = Math.sin(r), k = Math.cos(r), P = (u, v, h) => [x + u * k + v * s, y + h, z - u * s + v * k]; B.m('stahl', farbe); const c = [[-.22, .4], [.22, .4], [.22, -.4], [-.22, -.4]], o = [[-.27, .5], [.27, .5], [.27, -.5], [-.27, -.5]]; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; B.quad(P(...c[i], .55), P(...c[j], .55), P(...o[j], .92), P(...o[i], .92)); } B.m('stahl', '#ece7d8'); B.quad(P(...o[0], .88), P(...o[1], .88), P(...o[2], .88), P(...o[3], .88)); B.m('stahl', farbe);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 6, b = a + Math.PI / 6, q = (t) => [-.5 * Math.cos(t), .92 + .46 * Math.sin(t)]; const [v0, h0] = q(a), [v1, h1] = q(b); B.quad(P(-.27, v0, h0), P(.27, v0, h0), P(.27, v1, h1), P(-.27, v1, h1)); B.quad(P(.27, v0, h0), P(-.27, v0, h0), P(-.27, v1, h1), P(.27, v1, h1)); for (const u of [-.27, .27]) { B.tri(P(u, 0, .92), P(u, v0, h0), P(u, v1, h1)); B.tri(P(u, 0, .92), P(u, v1, h1), P(u, v0, h0)); } }
  B.m('stahl', '#3a3d40'); for (const v of [-.36, .36]) { for (const u of [-.27, .27]) B.rohr(P(u - .02, v, .23), P(u + .02, v, .23), .23, 9, true); B.beam(P(-.27, v, .23), P(.27, v, .23), .03); } B.beam(P(-.2, -.36, .23), P(-.2, .36, .56), .03); B.beam(P(.2, -.36, .23), P(.2, .36, .56), .03); for (const u of [-.24, .24]) B.beam(P(u, .46, .8), P(u, .82, 1.08), .03); B.beam(P(-.26, .82, 1.08), P(.26, .82, 1.08), .045);
  B.k({ type: 'box', x, z, w: .6, d: 1.1, rot: r, y0: y - .2, y1: y + 1, kind: 'landmark' });
}
function tafeln(B, L) {
  if (B.lod) return; const pf = (x, z, b, h, y1, farbe) => { const y = B.world.height(x, z); B.m('stahl', farbe); for (const s of [-1, 1]) B.box(x + s * (b / 2 + .04), y - .4, z, .08, y1 + .4, .08); B.box(x, y + y1 - .02, z, b + .16, .07, .1); B.kKasten(x, z, b + .16, .12, 0, y - .4, y + y1); return y; };
  let x = -3457, z = -227.4, y = pf(x, z, 1.5, 1.25, 2.1, '#5b4a38'); L.push([x, y + 1.42, z + .055, 1.5, 1.2, Math.PI, (g, w, h) => { g.fillStyle = '#f3ead2'; g.fillRect(0, 0, w, h); g.fillStyle = '#c98636'; g.fillRect(0, 0, w, h * .2); schrift(g, 'WERKSSIEDLUNG PIESTERITZ', w / 2, h * .105, h * .085, '#fff8e6', { max: w * .94 }); const t = ['1916 bis 1919 gebaut,', '363 Häuser, rund 2000 Leute.', 'Autofrei. Hörst du was? Eben.', 'Entworfen von O. R. Salvisberg,', 'P. Schmitthenner und G. Haberland.']; t.forEach((s, i) => schrift(g, s, w * .06, h * (.31 + i * .095), h * .068, '#3c2c1c', { fett: '500', aus: 'left', max: w * .88 })); g.fillStyle = '#c98636'; for (let i = 0; i < 7; i++) { const X = w * (.07 + i * .125); g.fillRect(X, h * .86, w * .11, h * .1); g.fillStyle = '#a4503a'; g.beginPath(); g.moveTo(X - 3, h * .86); g.lineTo(X + w * .055, h * .785); g.lineTo(X + w * .113, h * .86); g.fill(); g.fillStyle = '#c98636'; } }, 512]);
  L.push([x, y + 1.42, z - .055, 1.5, 1.2, 0, (g, w, h) => { g.fillStyle = '#f3ead2'; g.fillRect(0, 0, w, h); schrift(g, 'Rückseite.', w / 2, h * .42, h * .12, '#3c2c1c'); schrift(g, 'Gründlich sind wir hier.', w / 2, h * .6, h * .07, '#6b5842', { fett: '500' }); }, 256]);
  for (const [dx, f, r] of [[-1.5, '#35516b', .1], [-2.6, '#7d3a35', -.08], [-3.7, '#4d6147', .04]]) kinderwagen(B, -3425.4 + dx, -238.2, r, f);
  x = -3425.4; z = -238.6; y = pf(x, z, .9, .7, 1.9, '#3f6170'); L.push([x, y + 1.5, z + .055, .9, .7, Math.PI, (g, w, h) => { g.fillStyle = '#2f6f9e'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(7, 7, w - 14, h - 14); schrift(g, 'Parken?', w / 2, h * .24, h * .17, '#fff'); schrift(g, 'Hier parkt nur', w / 2, h * .5, h * .12, '#fff'); schrift(g, 'der Kinderwagen.', w / 2, h * .68, h * .12, '#fff'); }, 256]);
}

/** Torhaus am Gartenweg: geschweifter Giebel, Bogendurchgang, grün-weiße Läden (Front nach Südwesten) */
const GX = -3252.4, GZ = -580.15, GU = [.76, .65], GN = [-.65, .76], gp = (u, d) => [GX + GU[0] * u + GN[0] * d, GZ + GU[1] * u + GN[1] * d];
const SCHWUNG = [[0, 4.35], [.75, 3.75], [1.5, 3.1], [2.05, 2.45], [2.45, 1.65], [2.8, .9], [3.3, .3], [4.1, 0]], schwung = (u) => { const x = Math.abs(u); for (let i = 1; i < SCHWUNG.length; i++) if (x <= SCHWUNG[i][0]) { const [a, y] = SCHWUNG[i - 1], [b, q] = SCHWUNG[i]; return y + (q - y) * (x - a) / (b - a); } return 0; };
function torhausNord(B, rnd, L, l4) {
  // Grundriss in Fassadenmetern (u nach rechts, d nach vorn): Mitte flach, Seiten um 1 m vorgezogen, Enden abgeschrägt
  const RING = [[-7.8, 1], [-5, 0], [5, 0], [7.8, 1], [9.6, -3.45], [7.95, -4.15], [7.9, -8.05], [-7.95, -8.05], [-8.15, -4.1], [-9.75, -3.35]].map((q) => gp(...q)), g = 10.5, y0 = 8.8, h = 17, r = 21.5, putz = OCKER[1], s = 1.136, l = 10, m = 5, K = SCHWUNG.flatMap(([x]) => x ? [m - x, m + x] : [m]).sort((p, q) => p - q), oben = 13.5, [A, B1, C, D, E, F, G, H, I, J] = RING;
  const W = wand(B, B1, C, rnd), bg = { u: m, w: 2.5, y: y0, h: g - y0 + 2.85, bogen: 1.25, f: 'offen', kranz: WEISS, kranzStoff: 'putz', kranzBreite: .2, tiefe: .4 };
  fassade(B, B1, C, y0, (u) => h + schwung(u - m), [bg, { u: m, w: .8, y: h + 1.35, h: 1.05, bogen: .4, teil: [2, 2], rahmen: '#f3f1ea', kranz: WEISS, kranzStoff: 'putz', kranzBreite: .12 }], { farbe: putz, leibung: WEISS, knick: K });
  B.m('putz', WEISS); for (let i = 0; i + 1 < K.length; i++) { const u0 = K[i], u1 = K[i + 1], f0 = h + schwung(u0 - m), f1 = h + schwung(u1 - m); B.quad(W.P(u0, f0 - .42, .14), W.P(u1, f1 - .42, .14), W.P(u1, f1 + .03, .22), W.P(u0, f0 + .03, .22)); if (!B.lod) B.quad(W.P(u0, f0 - .42, 0), W.P(u1, f1 - .42, 0), W.P(u1, f1 - .42, .14), W.P(u0, f0 - .42, .14)); } W.gesims(0, m - 4.1, h, { s, o: .34, hoch: .4 }); W.gesims(m + 4.1, l, h, { s, o: .34, hoch: .4 });
  B.m('dach', DACH[1]); for (let i = 0; i + 1 < K.length; i++) { const u0 = K[i], u1 = K[i + 1], f0 = schwung(u0 - m) + .06, f1 = schwung(u1 - m) + .06; B.quad(W.P(u0, h + f0, .3), W.P(u1, h + f1, .3), W.P(u1, h + f1, -f1 / s - .05), W.P(u0, h + f0, -f0 / s - .05)); }
  // Hauptdach und Seitendächer aus den Vermessungsdaten, mit Überstand
  const kante = RING.map((a, i) => { const b = RING[(i + 1) % RING.length], L2 = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L2, uz = (b[1] - a[1]) / L2; return { a, l: L2, ux, uz, nx: -uz, nz: ux }; }); for (const b of l4) for (const q of b.f ?? []) { if (q[0] !== 1) continue; const P = []; let ny = 0; for (let i = 1; i < q.length; i += 3) { let [x, y, z] = [q[i], q[i + 1], q[i + 2]], ox = 0, oz = 0; if (y < h + .5) for (const e of kante) { const t = Math.max(0, Math.min(1, ((x - e.a[0]) * e.ux + (z - e.a[1]) * e.uz) / e.l)); if (Math.hypot(x - e.a[0] - e.ux * e.l * t, z - e.a[1] - e.uz * e.l * t) < .45) { ox += e.nx; oz += e.nz; } } const n = Math.hypot(ox, oz) || 1, w = Math.min(1.5, n) / n * .34; P.push([x + ox * w, y - (ox || oz ? .3 : 0), z + oz * w]); } for (let i = 0, k = P.length - 1; i < P.length; k = i++) ny += (P[k][2] - P[i][2]) * (P[k][0] + P[i][0]); B.m('dach', DACH[1]); B.poly(ny < 0 ? P.reverse() : P); }
  for (const u of [-2.9, 2.9]) { const p = gp(u, -4); kamin(B, p[0], p[1], r - 1, r + 1.3, .8, .8, W.rot); }
  const seite = [wand(B, A, B1, rnd), wand(B, C, D, rnd)]; B.m('putz', putz); for (const S of seite) S.feld(0, y0, S.l, h, 0); seite.forEach((S, i) => { const u = S.l / 2 + (i ? -.1 : .1); S.fenster(u, 14.35, 1.05, 1.05, { laden: RAUTE, lw: .4, auf: true }); S.fenster(u, g + 1.4, 1.75, 1.25, { f: 'f3', laden: RAUTE, lw: .46, auf: true }); S.gesims(0, S.l, h, { s, o: .34, hoch: .4 }); if (!B.lod) { B.m('putz', WEISS); S.feld(0, 13.85, S.l, 13.95, .05); B.m('beton', '#a89f90'); S.feld(0, y0, S.l, g + .4, .03); B.strip('spalier', S.P(.05, g + .35, .02), S.P(S.l - .05, g + .35, .02), 2.3, '#cfc3a4'); B.strip('ranke', S.P(i ? .1 : S.l - 1.1, g, .1), S.P(i ? 1.1 : S.l - .1, g, .1), 2.6, '#5c7a38'); } });
  for (const u of [1.25, 3.5]) for (const v of [-1, 1]) W.fenster(m + u * v, 14.35, 1.05, 1.05, { laden: RAUTE, lw: .4, auf: true }); for (const v of [-1, 1]) W.tuer(m + 3.1 * v, g + .4, '#4e8a6c', { f: 'tuer2' });
  if (!B.lod) { B.m('putz', WEISS); W.feld(0, 13.85, l, 13.95, .05); for (const v of [-1, 1]) { B.strip('spalier', W.P(m + (v < 0 ? -4.95 : 1.55), g + .35, .02), W.P(m + (v < 0 ? -1.55 : 4.95), g + .35, .02), 2.3, '#cfc3a4'); B.strip('ranke', W.P(m + 2 * v - .5, g, .1), W.P(m + 2 * v + .5, g, .1), 2.2 + rnd() * 1.2, '#5c7a38'); B.m('ziegel', ZIEGEL); W.kasten(m + 3.1 * v, .5, g - .4, 1.4, .75, 1); } B.m('beton', '#a89f90'); W.feld(0, y0, m - 1.25, g + .4, .03); W.feld(m + 1.25, y0, l, g + .4, .03); }
  // Rückseite, Enden
  const R = wand(B, G, H, rnd); fassade(B, G, H, y0, h, [{ ...bg, u: R.l / 2, kranz: ZIEGEL, kranzStoff: 'ziegel' }], { farbe: putz, leibung: WEISS }); for (const u of [1.9, 4.6, R.l - 4.6, R.l - 1.9]) { R.fenster(u, 14.35, 1.1, 1.15, { laden: RAUTE }); R.fenster(u, g + 1.4, 1.2, 1.25); } R.gesims(0, R.l, h, { s });
  for (const [p, q, n] of [[D, E, 2], [E, F, 0], [F, G, 1], [H, I, 1], [I, J, 0], [J, A, 2]]) { const S = wand(B, p, q, rnd); B.m('putz', putz); S.feld(0, y0, S.l, h, 0); for (let i = 0; i < n; i++) { const u = S.l * (i + .5) / n; S.fenster(u, 14.35, 1.05, 1.1, { laden: RAUTE, lw: .38 }); S.fenster(u, g + 1.4, 1.1, 1.25); } S.gesims(0, S.l, h, { s }); }
  // Durchgang mit offenen Glasflügeln
  const t = 1.4, p = [gp(-t, 0), gp(t, 0), gp(t, -8.05), gp(-t, -8.05)]; B.m('putz', '#ead9b4'); wand(B, p[0], p[3], rnd).feld(0, y0, 8.05, oben, 0); wand(B, p[2], p[1], rnd).feld(0, y0, 8.05, oben, 0); decke(B, p[0], p[1], p[2], p[3], oben, WEISS); if (!B.lod) { boden(B, p[0], p[1], p[2], p[3], g + .06, 'pflaster', '#b9b2a4'); for (const e of [-1, -7]) for (const v of [-1, 1]) { const q = gp(v * 1.22, e - .5), k = wand(B, q, gp(v * 1.22, e + .5), rnd); B.m('stahl', '#e9e7df'); for (const u of [0, 1]) k.kasten(u, 0, g, .07, 2.4, .07, { oben: false }); k.kasten(.5, 0, g + 2.4, 1.07, .08, .07); B.m('glas'); k.feld(0, g + .1, 1, g + 2.4, .01); const z = wand(B, gp(v * 1.22, e + .5), q, rnd); z.feld(0, g + .1, 1, g + 2.4, .01); } }
  const M = gp(0, -4); B.lampe(M[0], oben - .4, M[1], WARM, 1, 1.4, 12); const V = gp(0, 1.6); B.flut(V[0], 13.5, V[1], .9, 12, WARM); B.k({ type: 'poly', pts: p.flat(), y0: g - 1.6, y1: g + .06, walkable: true, kind: 'landmark' }); B.k({ type: 'poly', pts: p.flat(), y0: oben, y1: 19, kind: 'landmark' }); B.k({ type: 'poly', pts: [A, B1, gp(-t, 0), gp(-t, -8.05), H, I, J].flat(), y0, y1: 19, kind: 'landmark' }); B.k({ type: 'poly', pts: [gp(t, 0), C, D, E, F, G, gp(t, -8.05)].flat(), y0, y1: 19, kind: 'landmark' });
  L.push([...W.P(m, 13.6, .07), 3.4, .36, W.rot + Math.PI, (q, w, H2) => { q.fillStyle = '#ca9b60'; q.fillRect(0, 0, w, H2); schrift(q, 'WERKSSIEDLUNG  1916', w / 2, H2 * .54, H2 * .7, '#5a3a22', { art: 'Georgia, serif', max: w * .96 }); }, 256]);
}

async function bauen(ctx, id, ox, oz, sued) {
  const { world } = ctx, meine = [...(sued ? [...HOF, ...FLUEGEL, ...TORE, ...LAUBE] : BAHNHOF)], x0 = -3640, x1 = -3170, z0 = -645, z1 = -130; await world.loadAround(-3405, -390, 330);
  const l = await verstecke(ctx, x0, z0, x1, z1, (b, x, z) => meine.includes(b.i) || !HOF.concat(FLUEGEL, TORE, LAUBE, BAHNHOF).includes(b.i) && gehoert(b, x, z) && SUED.has(strasse(b)) === sued), reihe = l.filter((b) => !meine.includes(b.i)), L = [];
  const wege = world.roads.edges.filter((e) => { if (e.c !== 9 || e.br) return false; const n = e.p.length, x = (e.p[0] + e.p[n - 2]) / 2, z = (e.p[1] + e.p[n - 1]) / 2; return x > -3540 && x < -3330 && z > -470 && z < -215 && !(z > -346 && x > -3474) && (z > -352 && x < -3425 ? sued : !sued); });
  const luft = () => new Promise((f) => setTimeout(f, 0)); // in Häppchen bauen, damit das Bild nicht stockt
  const baue = async (lod) => { const B = new Bau(ctx, ox, oz, lod); let t = performance.now(); for (const b of reihe) { haus(B, b, STIL[strasse(b)], zufall(b.i)); if (performance.now() - t > 9) { await luft(); t = performance.now(); } } await luft(); const r = zufall(77), T = lod ? [] : L; if (sued) { hof(B, r, T); fluegeldach(B, l.filter((b) => FLUEGEL.includes(b.i))); torhaus(B, [-3475.5, -168.4], [-3458.3, -168.1], [-3458, -177.9], [-3475.2, -178.4], 8.5, 'o', r); torhaus(B, [-3448, -167.6], [-3430.8, -167], [-3430.6, -176.7], [-3447.7, -177.3], 8.2, 'w', r); laube(B, r); brunnen(B); tafeln(B, T); } else torhausNord(B, r, T, l.filter((b) => BAHNHOF.includes(b.i))); hecken(B, wege, zufall(5)); return B; };
  const N = await baue(0), F = await baue(1), g = N.fertig(id), f = F.fertig(id + ':fern', { lampen: N.lampen }), li = lichterMesh(N.lichter, ox, oz), S = schilder(L, ox, oz, { leucht: .5 }); if (li) g.add(li); if (S) { S.position.set(ox, 0, oz); const G = new THREE.Group(); G.add(g, S); g.updateMatrixWorld(true); G.name = id; return { ...rest(N), g: G, f, haeuser: reihe.length }; }
  function rest(B) { for (const b of l) if ([...FLUEGEL, ...BAHNHOF, TORBOGEN].includes(b.i) && b.collider) { world.removeCollider(b.collider); b.collider = null; } for (const c of B.koerper) world.addCollider(c); return { nah: B }; }
  return { ...rest(N), g, f, haeuser: reihe.length };
}

export const SPOTS = {
  platz: { x: -3450, z: -268, heading: 0 }, brunnen: { x: -3422.5, z: -241.4, heading: 0 }, laube: { x: -3423, z: -231.6, heading: 0 }, torWest: { x: -3468, z: -300.5, heading: 0 }, torOst: { x: -3428.4, z: -299.5, heading: 0 }, hof: { x: -3448.4, z: -298.6, heading: 0 }, amTore: { x: -3449, z: -334, heading: Math.PI },
  suedtor: { x: -3453, z: -160, heading: 0 }, laubeWest: { x: -3460.4, z: -173, heading: -Math.PI / 2 }, laubeOst: { x: -3445.8, z: -172.3, heading: Math.PI / 2 }, tafel: { x: -3457, z: -225.4, heading: 0 }, nordtor: { x: gp(0, 9)[0], z: gp(0, 9)[1], heading: -.71 }, nordtorDurchgang: { x: gp(0, -4)[0], z: gp(0, -4)[1], heading: -.71 }, dreieck: { x: -3346, z: -467, heading: 1.2 },
};

export default [{
  id: 'piesteritz', name: { de: 'Werkssiedlung Piesteritz' }, x: -3400, z: -245, radius: 185,
  async build(ctx) {
    ctx.innen?.daecher([[-3423, -231.75, 9, 5.5, 0, 7.6, 11.7], [-3468, -308.75, 4, 10.5, 0, 8.4, 12.9], [-3445.75, -172.5, 4.5, 10, 0, 7.6, 11.7], [-3460.25, -173, 4.5, 10, 0, 7.8, 11.7], [-3428.5, -307.25, 4, 9.5, 0, 8.4, 12.9], [-3475.45, -343.6, 5, 8.3, 1.108, 8.6, 13.5], [-3425.87, -313.78, 4.1, 10.2, 1.326, 8.5, 13.6], [-3249.75, -583.25, 8.4, 3.2, .855, 9.8, 13.4]]); // Torbögen und Laube
    const { nah, g, f, haeuser } = await bauen(ctx, 'piesteritz', -3400, -245, true), y = (x, z) => ctx.world.height(x, z);
    ctx.interact?.add?.({ x: -3457, y: y(-3457, -226) + .1, z: -226.4, r: 1.9, key: 'use', label: { de: 'Tafel lesen' }, action: () => ctx.ui?.banner?.({ de: 'Luxus von 1919' }, { de: '363 Häuser für die Leute aus dem Stickstoffwerk, jedes mit Garten, Stall und Bad. Oma Herta sagt: „Mein Opa kam 1917 wegen dem Badezimmer her. Und blieb wegen der Oma.“' }) });
    ctx.interact?.add?.({ x: -3422.5, y: y(-3422.5, -243) + .1, z: -243.2, r: 1.8, key: 'use', label: { de: 'Hände waschen' }, action: () => { ctx.audio?.play?.('splash', { vol: .4 }); ctx.ui?.toast?.({ de: 'Eiskalt. Aber du riechst nicht mehr nach Werk.' }); } });
    return { object3d: g, far: f, lodDist: 170, maxDist: 9000, haeuser, lichter: nah.lichter.length / 8, spots: SPOTS };
  },
}, {
  id: 'piesteritz_nord', name: { de: 'Werkssiedlung Piesteritz, Nordtor' }, x: -3420, z: -410, radius: 225,
  async build(ctx) { const { nah, g, f, haeuser } = await bauen(ctx, 'piesteritz_nord', -3420, -410, false); return { object3d: g, far: f, lodDist: 150, maxDist: 9000, haeuser, lichter: nah.lichter.length / 8, spots: SPOTS }; },
}];
