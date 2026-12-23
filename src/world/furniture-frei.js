// Gemeinsame Regeln fürs Hinstellen, reine Rechnung ohne three.js: Abstand zu Fahrbahnen und Wegen, Haustüren, Häuser, Stämme, Garageneinfahrten, Haltestellen.
// Fragen hier: furniture-place.js (Möbel, Zäune), vegetation-ground.js (Hecken), vehicles/parking.js (Stellplätze), vehicles/bikes.js (Räder), tools/geo/baeume_frei.mjs (Bäume).
// Rechteck überall gleich: Mitte (x, z), Drehung h wie rotation.y, b Meter quer (lokale x-Achse), l Meter längs (lokale z-Achse).
import { along, pip } from './world.js';

/** Straßen unter der Erde (eigene Sohle) und nicht gezeichnete Wege zählen nicht. Durchfahrten auf Geländehöhe (tu ohne y) zählen sehr wohl */
export const unten = (e) => !!(e.tu && e.y || e.aus);
/** Abstand der Achse zum Rand plus Luft: bahn für Klasse 0 bis 6, weg für 7 bis 10; die Fußgängerzone (5) nur auf Wunsch */
export const rand = (bahn, weg, zone = 0) => (e) => e.c === 5 ? zone && e.w / 2 + zone : e.c <= 6 ? bahn && e.w / 2 + bahn : weg && e.w / 2 + weg;

// --- Haustüren (data/tueren.bin: Int16 x*5, z*5, nach x sortiert; schreibt tools/geo/tueren.mjs) ---
let da = null, T = new Int16Array(0);
/** Türliste einmal laden; fehlt sie, gibt es eben keine Türen */
export function ladeTueren() { return da ??= fetch(new URL('data/tueren.bin', document.baseURI)).then((r) => r.ok && !/html/.test(r.headers.get('content-type') ?? '') ? r.arrayBuffer() : null).then((b) => { if (b) T = new Int16Array(b); }).catch((e) => console.warn('[möbel] Türen', e.message)); }
/** Liegt eine Haustür (Punkt 0,6 m vor der Wand) näher als r am Rechteck? */
export function tuerNah(x, z, r = 1.2, h = 0, b = 0, l = 0) {
  const n = T.length >> 1, R = r + Math.hypot(b, l) / 2, x0 = (x - R) * 5, x1 = (x + R) * 5, C = Math.cos(h), S = Math.sin(h); let lo = 0, hi = n; while (lo < hi) { const m = lo + hi >> 1; if (T[m * 2] < x0) lo = m + 1; else hi = m; }
  for (; lo < n && T[lo * 2] <= x1; lo++) { const dx = T[lo * 2] / 5 - x, dz = T[lo * 2 + 1] / 5 - z; if (Math.abs(dz) > R) continue; if (Math.hypot(Math.max(0, Math.abs(C * dx - S * dz) - b / 2), Math.max(0, Math.abs(S * dx + C * dz) - l / 2)) < r) return true; } return false;
}

// --- Rechteck gegen Strecken ---
const punktStrecke = (px, pz, x0, z0, dx, dz) => { const t = Math.max(0, Math.min(1, ((px - x0) * dx + (pz - z0) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(px - x0 - dx * t, pz - z0 - dz * t); };
/** Abstand der Strecke (x0,z0)-(x1,z1) zum Rechteck |x| <= a, |z| <= c um den Ursprung; 0 = berührt */
function streckeBox(x0, z0, x1, z1, a, c) {
  const dx = x1 - x0, dz = z1 - z0; let t0 = 0, t1 = 1, ok = true;
  if (Math.abs(dx) < 1e-9) ok = Math.abs(x0) <= a; else { const u = (-a - x0) / dx, v = (a - x0) / dx; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); }
  if (ok) if (Math.abs(dz) < 1e-9) ok = Math.abs(z0) <= c; else { const u = (-c - z0) / dz, v = (c - z0) / dz; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); }
  if (ok && t0 <= t1) return 0; let m = Math.min(Math.hypot(Math.max(0, Math.abs(x0) - a), Math.max(0, Math.abs(z0) - c)), Math.hypot(Math.max(0, Math.abs(x1) - a), Math.max(0, Math.abs(z1) - c)));
  for (const p of [-a, a]) for (const q of [-c, c]) m = Math.min(m, punktStrecke(p, q, x0, z0, dx, dz)); return m;
}
/** Wie tief ragt das Rechteck in Straßen und Wege? soll(kante) = nötiger Abstand zur Achse (siehe rand), 0 = Kante zählt nicht. -> {tief, e} oder null */
export function ragt(w, x, z, h, b, l, soll) {
  const C = Math.cos(h), S = Math.sin(h), R = Math.hypot(b, l) / 2; let tief = 0, wer = null;
  w.roads.nearest(x, z, 14 + R, (e) => {
    const s = soll(e); if (!s || unten(e)) return false; const p = e.p, m = s + R; let ax = p[0] - x, az = p[1] - z;
    for (let k = 2; k < p.length; k += 2) { const bx = p[k] - x, bz = p[k + 1] - z; if (Math.min(ax, bx) < m && Math.max(ax, bx) > -m && Math.min(az, bz) < m && Math.max(az, bz) > -m) { const d = s - streckeBox(C * ax - S * az, S * ax + C * az, C * bx - S * bz, S * bx + C * bz, b / 2, l / 2); if (d > tief) { tief = d; wer = e; } } ax = bx; az = bz; } return false;
  });
  return wer && { tief, e: wer };
}
/** Schiebt einen Punkt aus allen Straßen und Wegen heraus, höchstens weit Meter. -> [x, z] oder null */
export function rausschieben(w, x, z, soll, weit = 3) {
  let X = x, Z = z; for (let i = 0; i < 7; i++) {
    let t = .01, q = null, s = 0; w.roads.nearest(X, Z, 14, (e) => { const m = soll(e); if (!m || unten(e)) return false; const a = along(e, X, Z); if (m - a.d > t) { t = m - a.d; q = a; s = m; } return false; }); if (!q) return Math.hypot(X - x, Z - z) <= weit ? [X, Z] : null;
    let dx = X - q.x, dz = Z - q.z; const d = Math.hypot(dx, dz); if (d < .03) { dx = Math.cos(q.heading); dz = -Math.sin(q.heading); } else { dx /= d; dz /= d; } X = q.x + dx * (s + .02); Z = q.z + dz * (s + .02);
  } return null;
}
/** Haus, dessen Wand näher als r am Rechteck steht (oder das es umschließt), sonst null */
export function hausNah(w, x, z, h, b, l, r) {
  const C = Math.cos(h), S = Math.sin(h), R = Math.hypot(b, l) / 2 + r; for (const c of w.near(x, z, R)) {
    if (c.kind !== 'building') continue; const p = c.pts; if (pip(p, x, z)) return c.data; let ax = p[p.length - 2] - x, az = p[p.length - 1] - z;
    for (let k = 0; k < p.length; k += 2) { const bx = p[k] - x, bz = p[k + 1] - z; if (Math.min(ax, bx) < R && Math.max(ax, bx) > -R && Math.min(az, bz) < R && Math.max(az, bz) > -R && streckeBox(C * ax - S * az, S * ax + C * az, C * bx - S * bz, S * bx + C * bz, b / 2, l / 2) < r) return c.data; ax = bx; az = bz; }
  } return null;
}
/** Steht ein Baumstamm näher als r am Rechteck? V = ctx.vegetation; Büsche zählen als Kreis von busch Metern (0 = gar nicht) */
export function stammNah(V, x, z, h, b, l, r = .1, busch = .4) {
  const t = V?.T; if (!t || !V.each) return false; const C = Math.cos(h), S = Math.sin(h); let nah = false;
  V.each(x, z, Math.hypot(b, l) / 2 + r + .65, (i) => { if (nah) return; const dx = t.x[i] - x, dz = t.z[i] - z, m = V.models[t.v[i]].col; if (m || busch) nah = Math.hypot(Math.max(0, Math.abs(C * dx - S * dz) - b / 2), Math.max(0, Math.abs(S * dx + C * dz) - l / 2)) < r + (m ? Math.max(.12, Math.min(.65, m * t.sx[i])) : busch); }); return nah;
}
/** Garagen hinter einer Grundstückskante: [[von, bis], …] in Metern entlang der Straße e. Dort bleibt die Kante so breit offen, wie die Garage ist, mindestens 3,2 m. side/off wie in _plots, s und L = Anfang und Länge des Stücks */
export function einfahrten(w, { e, side, off, s, L }) {
  const m = w.roads.at(e, s + L / 2), nx = Math.cos(m.heading) * side, nz = -Math.sin(m.heading) * side, out = [];
  for (const c of w.near(m.x + nx * (off + 7), m.z + nz * (off + 7), L / 2 + 10)) {
    if (c.kind !== 'building' || c.data.k !== 7) continue; const p = c.data.pts, n = p.length; let A = 0, gx = 0, gz = 0, d = 1e9; for (let i = 0, j = n - 2; i < n; j = i, i += 2) { A += p[j] * p[i + 1] - p[i] * p[j + 1]; gx += p[i] * 2 / n; gz += p[i + 1] * 2 / n; d = Math.min(d, (p[i] - m.x) * nx + (p[i + 1] - m.z) * nz); } A = Math.abs(A) / 2; if (A < 12 || A > 90 || d < off - .5 || d > e.w / 2 + 16.5) continue;
    const q = along(e, gx, gz), S = q.s, a = w.roads.at(e, S), X = a.x + Math.cos(a.heading) * side * off, Z = a.z - Math.sin(a.heading) * side * off, D = Math.hypot(gx - X, gz - Z) || 1; if (S < s - 2 || S > s + L + 2) continue;
    const v = w.raycast({ x: X, y: w.height(X, Z) + 1.3, z: Z }, { x: (gx - X) / D, y: 0, z: (gz - Z) / D }, D, { noTerrain: 1 }); if (v?.collider?.kind === 'building' && v.collider.data !== c.data) continue; let u0 = -1.6, u1 = 1.6; for (let i = 0; i < n; i += 2) { const u = -(p[i] - gx) * Math.sin(a.heading) - (p[i + 1] - gz) * Math.cos(a.heading); u0 = Math.min(u0, u + .2); u1 = Math.max(u1, u - .2); } out.push([S + u0, S + u1]); // ein anderes Haus davor: von hier kommt keiner in die Garage
  } return out;
}
let halte = null;
/** Bushaltestellen im Umkreis (Orte aus poi.json) */
export function halteNah(w, x, z, r) { const l = []; for (const p of halte ??= w.pois('bus_stop')) if (Math.abs(p.x - x) < r && Math.abs(p.z - z) < r) l.push(p); return l; }
export { streckeBox };
