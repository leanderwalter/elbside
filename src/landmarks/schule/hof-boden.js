// Boden rund um die Hundertwasserschule: feines Netz über world.fein (hof-boden-form.js), drei gemalte Stoffmasken (hof-plan.js), dazu Bordsteine, Schachtdeckel und Einläufe.
// Das Netz bekommt den Geländestoff in der Hof-Fassung (world/terrain-hof.js) und ersetzt die Felder des Geländes (terrain.hofAn). Bordsteine und Deckel wandern in die Netze des Hauses, kosten also keinen Aufruf.
import * as THREE from 'three';
import { UMRISS } from './grube.js';
import { ausserhalb } from '../../world/terrain-grube.js';
import { pip } from '../../world/world.js';
import { zufall } from '../lib-hundert.js';
import { RAHMEN as R, LAGE, FLAECHEN, STOFF, FLICKEN, MULDEN, HAUS, BORDE, DECKEL, FELDER, ROSETTE, BRUNNEN, rund, linie, welt } from './hof-plan.js';
const { PI, cos, sin, hypot, max, min, floor, round } = Math, X0 = -5120, Z0 = -4096;

/** Aufruf im Bau der Schule: yield* hofBoden(b) */
export function* hofBoden(b) {
  const { ctx } = b, { world, terrain, renderer } = ctx; if (!world.fein || !terrain?.hofAn) return;
  const u = yield* masken(renderer, ctx.quality === 'low' ? 7 : 10), g = yield* netze(world.fein, terrain.hk[1], UMRISS.flatMap(([x, z]) => b.w(x, z))); terrain.hofAn(g, u); yield;
  yield* borde(b); yield; yield* deckel(b);
}

/** Masken in Weltlage, S Bildpunkte je Meter: A = Asphalt, Pflaster, Splitt; B = Erde, Gitter, Ziegel; C = Ton der Flicken (128 = keiner), Pfützen, Mauerfuß */
function* masken(renderer, S) {
  const blatt = (grund) => { const c = document.createElement('canvas'); c.width = (R.x1 - R.x0) * S; c.height = (R.z1 - R.z0) * S; const g = c.getContext('2d', { alpha: false }); g.fillStyle = grund; g.fillRect(0, 0, c.width, c.height); g.setTransform(LAGE.cos * S, -LAGE.sin * S, LAGE.sin * S, LAGE.cos * S, (LAGE.x - R.x0) * S, (LAGE.z - R.z0) * S); return g; };
  const A = blatt('#000'), B = blatt('#000'), C = blatt('#800000'), farbe = ['#f00', '#0f0', '#00f'], weg = (g, p) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); }; yield;
  let n = 0; for (const f of FLAECHEN) { const k = f.s - 1; for (const [g, von] of [[A, 0], [B, 3]]) { g.fillStyle = farbe[k - von] ?? '#000'; weg(g, f.p); g.fill(); } if (++n % 6 === 0) yield; }
  const ton = (t) => `rgb(${round(128 + t * 105)},0,0)`; for (const [p, t] of FELDER) { C.fillStyle = ton(t); weg(C, rund(p)); C.fill(); } yield;
  for (const [x, z, w, d, r, t] of FLICKEN) { C.save(); C.translate(x, z); C.rotate(-r); C.fillStyle = ton(t); C.fillRect(-w / 2, -d / 2, w, d); C.strokeStyle = 'rgb(16,0,0)'; C.lineWidth = .1; C.strokeRect(-w / 2, -d / 2, w, d); C.restore(); } yield;
  C.globalCompositeOperation = 'lighter'; for (const [x, z, r] of MULDEN) { const v = C.createRadialGradient(x, z, 0, x, z, r * 1.15); v.addColorStop(0, '#00f000'); v.addColorStop(.45, '#00b000'); v.addColorStop(1, '#000'); C.fillStyle = v; C.fillRect(x - r * 1.2, z - r * 1.2, r * 2.4, r * 2.4); } yield;
  C.lineJoin = 'round'; weg(C, HAUS); for (let i = 0; i < 6; i++) { C.strokeStyle = 'rgb(0,0,38)'; C.lineWidth = .5 + i * .42; C.stroke(); } yield;
  const t = []; for (const g of [A, B, C]) { const q = new THREE.CanvasTexture(g.canvas); q.flipY = false; q.colorSpace = THREE.NoColorSpace; q.anisotropy = min(4, renderer.capabilities.getMaxAnisotropy()); q.name = 'hofmaske'; renderer.initTexture(q); t.push(q); yield; }
  return { uHofA: { value: t[0] }, uHofB: { value: t[1] }, uHofC: { value: t[2] }, uHofR: { value: new THREE.Vector4(R.x0, R.z0, R.x1 - R.x0, R.z1 - R.z0) }, uHofL: { value: new THREE.Vector4(LAGE.x, LAGE.z, LAGE.cos, LAGE.sin) }, uHofK: { value: new THREE.Vector4(ROSETTE.x, ROSETTE.z, BRUNNEN.x, BRUNNEN.z) } };
}

/** Vier Stücke im 1-m-Raster, jedes trägt hinten dieselbe Fläche in 4 m für die Ferne (userData: fein, grob = Zahl der Eckpunkte). grob8 = Höhengitter der nächsten Geländestufe, umriss = Haus */
function* netze(F, grob8, umriss) {
  const w = F.nx + 1, H = F.h, gruben = [{ pts: umriss }], aus = [], I = (x, z) => H[z * w + x];
  /** Höhe der nächsten Stufe (8 m), damit es beim Wechsel nicht springt */
  const ferne = (X, Z) => { const a = (X - X0) / 8, c = (Z - Z0) / 8, i = floor(a), j = floor(c), u = a - i, v = c - j, q = j * grob8.w + i, g = grob8.a; return (u + v < 1 ? g[q] + (g[q + 1] - g[q]) * u + (g[q + grob8.w] - g[q]) * v : g[q + grob8.w + 1] + (g[q + grob8.w] - g[q + grob8.w + 1]) * (1 - u) + (g[q + 1] - g[q + grob8.w + 1]) * (1 - v)) / 100; };
  /** Normale: über 2 m gemittelt, zum Rand hin über 8 m wie im Gelände, sonst zeichnet sich die Naht im Licht ab */
  const normale = (i, j) => { const s = min(i, j, F.nx - i, F.nz - j) < 4 ? 4 : 1, l = max(0, i - s), r = min(F.nx, i + s), o = max(0, j - s), n = min(F.nz, j + s), x = (I(l, j) - I(r, j)) / (r - l), z = (I(i, o) - I(i, n)) / (n - o), L = 1 / hypot(x, 1, z); return [x * L, L, z * L]; };
  const abstand = (x, z) => { let d = 1e9; const P = umriss; for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) { const ax = P[j], az = P[j + 1], ex = P[i] - ax, ez = P[i + 1] - az, t = max(0, min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez))); d = min(d, hypot(x - ax - ex * t, z - az - ez * t)); } return d; };
  let uhr = performance.now(); const zeit = () => performance.now() - uhr > 2.5;
  for (const [j0, j1] of [[0, 72], [72, F.nz]]) for (const [i0, i1] of [[0, 56], [56, F.nx]]) {
    const p = [], n = [], m = [], idx = [], m1 = i1 - i0 + 1, punkt = (v) => { p.push(v[0], v[2], v[1]); n.push(v[3], v[4], v[5]); m.push(v[6], 0); return p.length / 3 - 1; }, ecke = (i, j) => { const X = F.x0 + i, Z = F.z0 + j, y = I(i, j); return [X, Z, y, ...normale(i, j), ferne(X, Z) - y]; };
    for (let j = j0; j <= j1; j++) { for (let i = i0; i <= i1; i++) punkt(ecke(i, j)); if (zeit()) { yield; uhr = performance.now(); } }
    const felder = (s) => function* () { for (let j = j0; j < j1; j += s) for (let i = i0; i < i1; i += s) {
      if (zeit()) { yield; uhr = performance.now(); } const mx = F.x0 + i + s / 2, mz = F.z0 + j + s / 2, a = (j - j0) * m1 + i - i0, q = [a, a + s * m1, a + s, a + s * m1 + s];
      if (abstand(mx, mz) > s * .72) { if (!pip(umriss, mx, mz)) idx.push(q[0], q[1], q[2], q[2], q[1], q[3]); continue; }
      const e = [ecke(i, j), ecke(i, j + s), ecke(i + s, j), ecke(i + s, j + s)]; for (const t of [[e[0], e[1], e[2]], [e[2], e[1], e[3]]]) for (const st of ausserhalb(t, gruben)) { const k = st.map(punkt); for (let c = 1; c + 1 < k.length; c++) idx.push(k[0], k[c], k[c + 1]); }
    } };
    yield* felder(1)(); const fein = idx.length; yield* felder(4)();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n), 3)); g.setAttribute('aM', new THREE.BufferAttribute(new Float32Array(m), 2)); g.setIndex(idx); g.setDrawRange(0, fein); g.userData = { fein, grob: idx.length - fein }; g.computeBoundingSphere(); g.computeBoundingBox(); aus.push(g); yield;
  }
  return aus;
}

/** Bordsteine: Granit in Stücken von gut einem Meter, folgen den Wellen, keiner liegt ganz gerade */
function* borde(b) {
  const r = zufall(77), farbe = ['#a9a49b', '#9c978f', '#b3ada2', '#8f8b85', '#a89c8e'];
  for (const [p, zu] of BORDE) {
    const q = zu ? rund(p) : linie(p).flat(), P = []; for (let i = 0; i < q.length; i += 2) P.push([q[i], q[i + 1]]); if (zu) P.push(P[0]);
    // in gleiche Stücke teilen
    const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const n = max(3, round(L.at(-1) / 1.02)), K = []; let k = 1;
    for (let i = 0; i <= n; i++) { const s = L.at(-1) * i / n; while (k < L.length - 1 && L[k] < s) k++; const t = (s - L[k - 1]) / (L[k] - L[k - 1] || 1), A = P[k - 1], B = P[k]; K.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]); }
    const E = K.map((c, i) => { const v = K[i ? i - 1 : zu ? n - 1 : 0], w = K[i < n ? i + 1 : zu ? 1 : n], l = hypot(w[0] - v[0], w[1] - v[1]) || 1, nx = -(w[1] - v[1]) / l * .075, nz = (w[0] - v[0]) / l * .075, a = [c[0] + nx, c[1] + nz], d = [c[0] - nx, c[1] - nz], ya = b.h(...a), yd = b.h(...d); return { a, d, u: min(ya, yd) - .12, o: max(ya, yd) + .055 }; }); if (zu) E[n] = E[0];
    for (let i = 0; i < n; i++) { const A = E[i], B = E[i + 1], h = .012 * r(), c = farbe[r() * 5 | 0], O = (q, y) => [q[0], y, q[1]], yA = A.o + h, yB = B.o + h * r(), f = .012, z = (q, w, t) => [q[0] + (w[0] - q[0]) * t, q[1] + (w[1] - q[1]) * t], a0 = z(A.a, B.a, f), a1 = z(B.a, A.a, f), d0 = z(A.d, B.d, f), d1 = z(B.d, A.d, f);
      b.quad('stein', O(d0, yA), O(a0, yA), O(a1, yB), O(d1, yB), c); b.quad('stein', O(a0, A.u), O(a1, B.u), O(a1, yB), O(a0, yA), c); b.quad('stein', O(d1, B.u), O(d0, A.u), O(d0, yA), O(d1, yB), c); }
    yield;
  }
}
/** Schachtdeckel (Gusseisen im Betonring) und Einläufe mit Schlitzen, liegen auf dem Belag */
function* deckel(b) {
  for (const [x, z, art, rot] of DECKEL) {
    const c = cos(rot), s = sin(rot), P = (u, v, h) => { const X = x + u * c + v * s, Z = z - u * s + v * c; return [X, b.h(X, Z) + h, Z]; };
    if (!art) { const n = 14, ring = (r0, r1, h, k, f) => { for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, e = (i + 1) / n * 2 * PI; b.quad(k, P(cos(a) * r0, sin(a) * r0, h), P(cos(e) * r0, sin(e) * r0, h), P(cos(e) * r1, sin(e) * r1, h), P(cos(a) * r1, sin(a) * r1, h), f(i)); } };
      ring(.42, .31, .014, 'stein', () => '#8f8a82'); ring(.31, .2, .016, 'metall', (i) => (i % 2 ? '#3d3a37' : '#4a4642')); ring(.2, 0, .017, 'metall', (i) => (i % 4 < 2 ? '#45413d' : '#35322f')); }
    else { b.quad('stein', P(-.32, .32, .012), P(.32, .32, .012), P(.32, -.32, .012), P(-.32, -.32, .012), '#8b867e'); for (let i = 0; i < 9; i++) { const v = -.25 + i * .0556; b.quad('metall', P(-.25, v + .055, .018), P(.25, v + .055, .018), P(.25, v, .018), P(-.25, v, .018), i % 2 ? '#0e0d0d' : '#4d4944'); } }
  } yield;
}
