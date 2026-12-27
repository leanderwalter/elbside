// Wege für die Leute in der Schule: Flure als Achsen mit Rechtsverkehr, Türen als Durchgänge, in Räumen ein Fließfeld um die Möbel herum. Alles im Haussystem.
import { Y, FLUR } from './plan.js';

/** Laufachse je Trakt: a = Richtung, q = Mitte quer dazu, von..bis entlang, g = Seite für Grüppchen (Hoffenster, im Mittelbau Osten), wand = diese Wand; gelaufen wird auf der anderen Hälfte */
export const ACHSE = { S: { a: 'x', q: 25.08, von: -20.2, bis: 21.9, g: -1, wand: 23.88 }, N: { a: 'x', q: -25.2, von: -20.2, bis: 21.9, g: 1, wand: -24.03 }, M: { a: 'z', q: .8, von: -13.5, bis: 13.3, g: 1, wand: 2.26 } };
export const flurId = (t, e) => 'F' + t + e, hatFlur = (t, e) => FLUR.some((f) => f.id === flurId(t, e) && f.x1 - f.x0 > 2.5 && e < 5);
export const punkt = (A, s, q) => A.a === 'x' ? [s, q] : [q, s], laengs = (A, x, z) => A.a === 'x' ? x : z, quer = (A, x, z) => A.a === 'x' ? z : x;
/** Punkte vor und hinter einer Tür */
export const vorTuer = (t, d = .85) => [t.x + t.n[0] * d, t.z + t.n[1] * d], hinterTuer = (t, d = .85) => [t.x - t.n[0] * d, t.z - t.n[1] * d];
/** Weg auf dem Flur von (x, z) nach (X, Z): auf die rechte Spur, geradeaus, wieder herüber */
export function flurweg(trakt, x, z, X, Z, streu = 0) {
  const A = ACHSE[trakt], a = laengs(A, x, z), b = laengs(A, X, Z), v = Math.sign(b - a) || 1, spur = A.q - A.g * ((v > 0 ? 0 : .42) + streu * .12); if (Math.abs(b - a) < 1.2) return [[X, Z]];
  const ein = Math.min(.8, Math.abs(b - a) * .4); return [punkt(A, a + v * ein, spur), punkt(A, b - v * ein, spur), [X, Z]];
}
export const wegLaenge = (x, z, P) => { let l = 0; for (const [X, Z] of P) { l += Math.hypot(X - x, Z - z); x = X; z = Z; } return l; };

const G = .32;
/** Fließfeld eines Raums zur Tür: von jedem Rasterpunkt der nächste Schritt. Generator, je Schritt etwa 60 Abfragen; geht nur, solange die Körper des Raums eingetragen sind */
export function* feld(ctx, b, R) {
  const t = R.tueren?.[0], x0 = R.x0 + .22, z0 = R.z0 + .22, nx = Math.max(1, Math.floor((R.x1 - R.x0 - .44) / G) + 1), nz = Math.max(1, Math.floor((R.z1 - R.z0 - .44) / G) + 1), frei = new Uint8Array(nx * nz), vor = new Int32Array(nx * nz).fill(-1), tief = new Float32Array(nx * nz).fill(1e9); if (!t) return null;
  for (let i = 0, k = 0; i < nx * nz; i++) { const [X, Z] = b.w(x0 + (i % nx) * G, z0 + (i / nx | 0) * G); frei[i] = ctx.world.collideCircle(X, Z, .17, R.y + .02, 1.5, .2).hit ? 0 : 1; if (++k > 55) { k = 0; yield; } }
  const [tx, tz] = hinterTuer(t, .7); let s = -1, w = 1e9; for (let i = 0; i < nx * nz; i++) if (frei[i]) { const d = Math.hypot(x0 + (i % nx) * G - tx, z0 + (i / nx | 0) * G - tz); if (d < w) { w = d; s = i; } } if (s < 0 || w > 1) return null;
  tief[s] = 0; const offen = [s]; let n = 0; while (offen.length) { let bi = 0; for (let i = 1; i < offen.length; i++) if (tief[offen[i]] < tief[offen[bi]]) bi = i; const c = offen[bi]; offen[bi] = offen.at(-1); offen.pop(); const cx = c % nx, cz = c / nx | 0; if (++n % 90 === 0) yield;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) { const X = cx + dx, Z = cz + dz, q = Z * nx + X; if (!dx && !dz || X < 0 || Z < 0 || X >= nx || Z >= nz || !frei[q] || dx && dz && (!frei[cz * nx + X] || !frei[Z * nx + cx])) continue; const d = tief[c] + Math.hypot(dx, dz); if (d < tief[q] - 1e-4) { if (tief[q] > 1e8) offen.push(q); tief[q] = d; vor[q] = c; } } }
  const F = { x0, z0, nx, nz, frei, vor, tief, t };
  /** Weg von einem Platz zur Tür (Rasterpunkte), null wenn es keinen gibt */
  F.weg = (x, z) => { let s = -1, w = 1.25; for (let i = 0; i < nx * nz; i++) if (tief[i] < 1e8) { const d = Math.hypot(x0 + (i % nx) * G - x, z0 + (i / nx | 0) * G - z); if (d < w) { w = d; s = i; } } if (s < 0) return null; const P = []; for (let i = s, k = 0; i >= 0 && k < 200; i = vor[i], k++) P.push([x0 + (i % nx) * G, z0 + (i / nx | 0) * G]); const Q = [P[0]]; for (let i = 1; i < P.length - 1; i++) { const a = P[i - 1], c = P[i], d = P[i + 1]; if (Math.abs((c[0] - a[0]) - (d[0] - c[0])) > .01 || Math.abs((c[1] - a[1]) - (d[1] - c[1])) > .01) Q.push(c); } if (P.length > 1) Q.push(P.at(-1)); return Q; };
  /** freie Stelle in der Nähe, von der aus man zur Tür kommt */
  F.frei = (x, z, r = 1.4) => { let s = null, w = r; for (let i = 0; i < nx * nz; i++) if (tief[i] < 1e8) { const X = x0 + (i % nx) * G, Z = z0 + (i / nx | 0) * G, d = Math.hypot(X - x, Z - z); if (d < w) { w = d; s = [X, Z]; } } return s; };
  return F;
}

/** Stellen für Grüppchen auf einem Flur: an der Wand, weg von Türen und Treppen, nichts im Weg. [{ s, orte: [[x, z, heading]…] }] */
export function gruppenorte(ctx, b, S, trakt, e) {
  const A = ACHSE[trakt], y = Y[e], P = [], T = S.tueren.liste.filter((t) => Math.abs(t.y - y) < 1.5 && Math.abs(quer(A, t.x, t.z) - A.q) < 2.2), mitte = A.wand - A.g * .72;
  for (let s = A.von + 1; s < A.bis - 1; s += .9) { const [cx, cz] = punkt(A, s, mitte); if (T.some((t) => Math.hypot(t.x - cx, t.z - cz) < 1.7)) continue; const orte = [];
    for (let i = 0; i < 4; i++) { const w = i * Math.PI / 2 + s * 1.7, x = cx + Math.cos(w) * .43, z = cz + Math.sin(w) * .43, [X, Z] = b.w(x, z); if (!ctx.world.collideCircle(X, Z, .2, y + .02, 1.6, .2).hit && Math.abs(ctx.world.ground(X, Z, y + .5, .3).y - y) < .05) orte.push([x, z, Math.atan2(x - cx, z - cz)]); } if (orte.length > 1) P.push({ s, orte }); }
  return P;
}
/** Türen, hinter denen Leute verschwinden dürfen */
export const zimmertueren = (S, trakt, e) => S.tueren.liste.filter((t) => t.R && !t.aussen && t.R.trakt === trakt && t.R.etage === e && !['wc', 'server', 'heizung', 'lager', 'archiv', 'direktor', 'sekretariat', 'hausmeister', 'kueche'].includes(t.R.typ));
