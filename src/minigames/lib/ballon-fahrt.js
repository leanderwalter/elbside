// Ballonfahrt ohne Grafik: Windschichten, Hülle, Postsäcke, Vorschau. Reines Rechnen, damit man die Strecke auch ohne Browser durchspielen kann.
// Peilung in Grad im Uhrzeigersinn ab Norden, gibt die Richtung an, IN die der Wind schiebt. x Ost, z Süd.
const R = Math.PI / 180;
export const Y0 = 4, DECKE = 172;                       // Bezugshöhe (y) und Dienstgipfelhöhe über Y0
/** Vier Stockwerke Wind. Je höher, desto weiter dreht er im Uhrzeigersinn (so wie draußen auch). */
export const SCHICHTEN = [
  { a: 0, b: 54, dir: 151, v: 15.5, farbe: '#8ee07f', name: 'Erdgeschoss' },
  { a: 54, b: 94, dir: 241, v: 15.5, farbe: '#ffb454', name: 'Erster Stock' },
  { a: 94, b: 132, dir: 331, v: 18.5, farbe: '#7cc4ff', name: 'Zweiter Stock' },
  { a: 132, b: 172, dir: 421, v: 17.5, farbe: '#f08bd0', name: 'Dachboden' },
];
const RAND = 7;                                          // halbe Breite der Übergänge
export const glatt = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Wind an der Stelle: out.x, out.z in m/s; dazu out.dir (Grad), out.v */
export function wind(y, z, out = {}) {
  const h = y - Y0; let d = SCHICHTEN[0].dir, v = SCHICHTEN[0].v;
  for (let i = 1; i < SCHICHTEN.length; i++) { const s = SCHICHTEN[i], p = SCHICHTEN[i - 1], k = glatt(s.a - RAND, s.a + RAND, h); d += (s.dir - p.dir) * k; v += (s.v - p.v) * k; }
  v *= (.3 + .7 * glatt(-1, 26, h)) * (1 + .62 * glatt(290, 470, z)); // am Boden bremst das Gras, über den Elbwiesen steht nichts im Weg
  out.x = Math.sin(d * R) * v; out.z = -Math.cos(d * R) * v; out.dir = d; out.v = v; return out;
}
export const schichtVon = (y) => { const h = y - Y0; for (let i = SCHICHTEN.length - 1; i > 0; i--) if (h >= SCHICHTEN[i].a) return i; return 0; };

export const G = { brenn: .235, kuehl: .0125, ventil: .34, hub: 25, luft: .92, gasBrand: 3.7, sack: .028, soll: .5 };
const w = {};
/** neue Hülle; y ist die Unterkante des Korbs */
export function huelle(o = {}) { return { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, heiss: .4, gas: 100, last: 8, brennt: false, ventil: false, ...o }; }
/** Gleichgewicht: Wärme, bei der der Ballon schwebt */
export function schweben(b) { const h = b.y - Y0; return G.soll - (8 - b.last) * G.sack + h * .0006 + Math.max(0, h - DECKE + 10) * .02; }
/** ein Rechenschritt; brennt/ventil sind die Tasten */
export function schritt(b, dt, brennt, ventil) {
  b.brennt = brennt && b.gas > 0; b.ventil = ventil && !b.brennt;
  if (b.brennt) { b.heiss += G.brenn * dt; b.gas = Math.max(0, b.gas - G.gasBrand * dt); }
  b.heiss -= G.kuehl * dt; if (b.ventil) b.heiss -= G.ventil * dt;
  const s = schweben(b); b.heiss = Math.max(s - .3, Math.min(s + .33, b.heiss));
  b.vy += ((b.heiss - s) * G.hub - b.vy * G.luft) * dt; b.y += b.vy * dt;
  wind(b.y + 6, b.z, w); const k = 1 - Math.exp(-dt / 1.1); b.vx += (w.x - b.vx) * k; b.vz += (w.z - b.vz) * k; b.x += b.vx * dt; b.z += b.vz * dt; return b;
}
/** wohin treibt der Ballon, wenn man nichts tut: füllt out mit n Punkten [x,y,z] im Abstand dt */
export function vorschau(b, n, dt, boden, out) {
  const c = vorschau.c ??= huelle(); Object.assign(c, b); let k = 0;
  for (let i = 0; i < n; i++) { for (let j = 0; j < 4; j++) if (k !== 2) { schritt(c, dt / 4, false, false); if (c.y < boden(c.x, c.z)) { c.y = boden(c.x, c.z); k = 2; } } const p = out[i] ??= [0, 0, 0]; p[0] = c.x; p[1] = c.y; p[2] = c.z; } return out;
}

/** Postsack: fällt mit dem Schwung des Ballons, der Wind redet ein bisschen mit */
export function sack(b) { return { x: b.x, y: b.y - .4, z: b.z, vx: b.vx, vy: b.vy - 1, vz: b.vz, t: 0 }; }
export function sackSchritt(s, dt) { wind(s.y, s.z, w); const k = .1 * dt; s.vx += (w.x - s.vx) * k; s.vz += (w.z - s.vz) * k; s.vy -= (9.81 + s.vy * .3) * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.t += dt; return s; }
/** Aufschlagpunkt bei Abwurf jetzt; ebene(x,z) gibt die Höhe, auf der er landet */
export function aufschlag(b, ebene, out = {}) { const s = sack(b); let i = 0; for (; i < 400; i++) { sackSchritt(s, .05); if (s.y <= ebene(s.x, s.z)) break; } out.x = s.x; out.y = ebene(s.x, s.z); out.z = s.z; out.t = s.t; return out; }
