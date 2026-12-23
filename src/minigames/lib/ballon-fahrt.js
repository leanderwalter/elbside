// Ballonfahrt ohne Grafik: Windschichten, Hülle, Postsäcke, Vorschau. Reines Rechnen, damit man die Strecke auch ohne Browser durchspielen kann.
// Peilung in Grad im Uhrzeigersinn ab Norden, gibt die Richtung an, IN die der Wind schiebt. x Ost, z Süd.
const R = Math.PI / 180;
export const Y0 = 4, DECKE = 172;                       // Bezugshöhe (y) und Dienstgipfelhöhe über Y0
/** Vier Stockwerke Wind. Je höher, desto weiter dreht er im Uhrzeigersinn (so wie draußen auch). */
export const SCHICHTEN = [
  { a: 0, b: 54, dir: 106, v: 11.5, farbe: '#8ee07f', name: 'Erdgeschoss' },
  { a: 54, b: 94, dir: 192, v: 11.5, farbe: '#ffb454', name: 'Erster Stock' },
  { a: 94, b: 132, dir: 306, v: 12.5, farbe: '#7cc4ff', name: 'Zweiter Stock' },
  { a: 132, b: 172, dir: 402, v: 13, farbe: '#f08bd0', name: 'Dachboden' },
];
const SUED = 1.1, RAND = 15;                                         // halbe Breite der Übergänge: breit genug, dass man mit der Höhe wirklich lenken kann (rund 3 Grad je Meter)
export const glatt = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Wind an der Stelle: out.x, out.z in m/s; dazu out.dir (Grad), out.v */
export function wind(y, z, out = {}) {
  const h = y - Y0; let d = SCHICHTEN[0].dir, v = SCHICHTEN[0].v;
  for (let i = 1; i < SCHICHTEN.length; i++) { const s = SCHICHTEN[i], p = SCHICHTEN[i - 1], k = glatt(s.a - RAND, s.a + RAND, h); d += (s.dir - p.dir) * k; v += (s.v - p.v) * k; }
  v *= (.24 + .76 * glatt(0, 42, h)) * (1 + SUED * glatt(290, 470, z)); // am Boden bremst das Gras, über den Elbwiesen steht nichts im Weg
  out.x = Math.sin(d * R) * v; out.z = -Math.cos(d * R) * v; out.dir = d; out.v = v; return out;
}
export const schichtVon = (y) => { const h = y - Y0; for (let i = SCHICHTEN.length - 1; i > 0; i--) if (h >= SCHICHTEN[i].a) return i; return 0; };

// Wärme und Höhe hängen fest zusammen: zu jeder Wärme gehört eine Höhe, auf der der Ballon von selbst stehen bleibt (steif = Wärme je Meter).
// Brenner und Ventil verschieben also diese Schwebehöhe, der Ballon kommt gemütlich nach. So lässt er sich führen, ohne ständig gegenzusteuern.
export const G = { brenn: .066, kuehl: .0032, ventil: .075, hub: 60, luft: 1.1, gasBrand: 2, sack: .02, soll: .5, steif: .0035, spiel: .15 };
const w = {};
/** neue Hülle; y ist die Unterkante des Korbs */
export function huelle(o = {}) { return { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, heiss: .4, gas: 100, last: 8, brennt: false, ventil: false, ...o }; }
/** Gleichgewicht: Wärme, bei der der Ballon hier schwebt */
export function schweben(b) { const h = b.y - Y0; return G.soll - (8 - b.last) * G.sack + h * G.steif + Math.max(0, h - DECKE + 10) * .02; }
/** Höhe (y), auf der der Ballon mit der jetzigen Wärme stehen bleibt */
export const schwebehoehe = (b) => b.y + (b.heiss - schweben(b)) / G.steif;
/** ein Rechenschritt; brennt/ventil sind die Tasten */
export function schritt(b, dt, brennt, ventil) {
  b.brennt = brennt && b.gas > 0; b.ventil = ventil && !b.brennt;
  if (b.brennt) { b.heiss += G.brenn * dt; b.gas = Math.max(0, b.gas - G.gasBrand * dt); }
  b.heiss -= (b.gas > 0 ? 1 : 3) * G.kuehl * dt; if (b.ventil) b.heiss -= G.ventil * dt;
  const s = schweben(b); b.heiss = Math.max(s - G.spiel, Math.min(s + G.spiel, b.heiss));
  b.vy += ((b.heiss - s) * G.hub - b.vy * G.luft) * dt; b.y += b.vy * dt;
  wind(b.y, b.z, w); const k = 1 - Math.exp(-dt / 1.1); b.vx += (w.x - b.vx) * k; b.vz += (w.z - b.vz) * k; b.x += b.vx * dt; b.z += b.vz * dt; return b;
}
/** wohin treibt der Ballon, wenn man nichts tut: füllt out mit n Punkten [x,y,z] im Abstand dt */
export function vorschau(b, n, dt, boden, out) {
  const c = vorschau.c ??= huelle(); Object.assign(c, b); let k = 0;
  for (let i = 0; i < n; i++) { for (let j = 0; j < 4; j++) if (k !== 2) { schritt(c, dt / 4, false, false); if (c.y < boden(c.x, c.z)) { c.y = boden(c.x, c.z); k = 2; } } const p = out[i] ??= [0, 0, 0]; p[0] = c.x; p[1] = c.y; p[2] = c.z; } return out;
}

/** Abtrieb beim sauberen Sinken aus Höhe h (über den Elbwiesen): Versatz in x und z, einmal vorgerechnet in Schritten von 2 m */
let trieb = null; const abtrieb = (h) => { if (!trieb) { trieb = [[0, 0]]; for (let y = 1; y < 180; y += 2) { wind(Y0 + y, 700, w); const l = trieb[trieb.length - 1], t = 2 / -sinken(y); trieb.push([l[0] + w.x * t, l[1] + w.z * t]); } } return trieb[Math.max(0, Math.min(trieb.length - 1, Math.round(h / 2)))]; };
const fa = {}, fallen = (x, y, z, vx, vy, vz, oben) => { fa.x = x; fa.y = y; fa.z = z; fa.vx = vx; fa.vy = vy - 1; fa.vz = vz; fa.t = 0; for (let i = 0; i < 40 && fa.y > oben; i++) sackSchritt(fa, .25); return fa; };
/** Der Stern am Windturm: die Höhe, die von hier aus am besten zum Ziel trägt. Fliegt 34 Höhen grob voraus und nimmt die mit dem kleinsten Fehler.
 *  ziel { x, z, oben, vx? } Abwurf oder Landung (land = true); tuerme und strom machen Bögen um Hindernisse. alt: bisheriger Stern, damit er nicht zappelt. Gibt { y, d, t } (Fehler in m, Zeit bis dahin in s). */
export function stern(b, ziel, land, alt, tuerme = [], strom = null, out = {}) {
  const D = .6; let m = 1e9; for (let h = 28; h <= 160; h += 4) {
    let { x, y, z, vx, vy, vz } = b, best = 1e9, bt = 0, gef = 0; for (let t = 0; t < 40; t += D) {
      vy += (Math.max(-7.5, Math.min(7.5, (Y0 + h - y) * .4)) - vy) * .42; y += vy * D; wind(y, z, w); vx += (w.x - vx) * .42; vz += (w.z - vz) * .42; x += vx * D; z += vz * D; let px, pz;
      if (land) { const q = abtrieb(y - Y0); px = x + q[0] + vx * 2; pz = z + q[1] + vz * 2; } else { const f = Math.sqrt(Math.max(0, y - ziel.oben) * .204) * 1.1; px = x + vx * f - (ziel.vx ?? 0) * (t + f); pz = z + vz * f; }
      let d = Math.hypot(px - ziel.x, pz - ziel.z); if (!land && d < 70 && y > ziel.oben + 4) { const f = fallen(x, y, z, vx, vy, vz, ziel.oben); d = Math.hypot(f.x - (ziel.vx ?? 0) * (t + f.t) - ziel.x, f.z - ziel.z); } if (d < best && (land || y > ziel.oben + 4)) { best = d; bt = t; } if (d > best + (land ? 380 : 90)) break;
      if (t < 16) { for (const o of tuerme) if (y < o.y + 3 && Math.abs(x - o.x) < o.r + 13 && Math.abs(z - o.z) < o.r + 13) gef += 25; if (strom && y < strom.y && Math.abs(z - strom.z) < 34 && x > strom.x0 && x < strom.x1) gef += 20; } }
    const v = best + bt * .7 + gef + (alt == null ? 0 : Math.abs(Y0 + h - alt) * .12) + Math.abs(Y0 + h - b.y) * .05; if (v < m) { m = v; out.y = Y0 + h; out.d = best; out.t = bt; } } return out;
}
/** Weg auf Höhe ziel (y): füllt out mit n Punkten [x, y, z] im Abstand .6 s; dort hängt das Spiel die Postballons auf */
export function bahn(b, ziel, n, out = []) { let { x, y, z, vx, vy, vz } = b; for (let i = 0; i < n; i++) { vy += (Math.max(-7.5, Math.min(7.5, (ziel - y) * .4)) - vy) * .42; y += vy * .6; wind(y, z, w); vx += (w.x - vx) * .42; vz += (w.z - vz) * .42; x += vx * .6; z += vz * .6; const p = out[i] ??= [0, 0, 0]; p[0] = x; p[1] = y; p[2] = z; } return out; }
/** gewünschtes Sinktempo beim Landen, h Meter über Grund */
export const sinken = (h) => -Math.min(7.6, .7 + h * .2);
/** Wo setzt der Ballon auf, wenn man ab jetzt sauber sinkt? Füllt out mit x, y, z, t. */
export function landung(b, boden, out = {}) {
  const c = landung.c ??= huelle(); Object.assign(c, b); c.gas = Math.max(c.gas, 5); let t = 0, h = 0; for (; t < 45; t += .15) { h = c.y - boden(c.x, c.z); if (h <= .1) break; const v = sinken(h); schritt(c, .15, c.vy < v - .5, c.vy > v + .5); }
  out.x = c.x; out.z = c.z; out.y = boden(c.x, c.z); out.t = t; return out;
}

/** Postsack: fällt mit dem Schwung des Ballons, der Wind redet ein bisschen mit */
export function sack(b) { return { x: b.x, y: b.y - .4, z: b.z, vx: b.vx, vy: b.vy - 1, vz: b.vz, t: 0 }; }
export function sackSchritt(s, dt) { wind(s.y, s.z, w); const k = .1 * dt; s.vx += (w.x - s.vx) * k; s.vz += (w.z - s.vz) * k; s.vy -= (9.81 + s.vy * .3) * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.t += dt; return s; }
/** Aufschlagpunkt bei Abwurf jetzt; ebene(x,z) gibt die Höhe, auf der er landet */
export function aufschlag(b, ebene, out = {}) { const s = sack(b); let i = 0; for (; i < 400; i++) { sackSchritt(s, .05); if (s.y <= ebene(s.x, s.z)) break; } out.x = s.x; out.y = ebene(s.x, s.z); out.z = s.z; out.t = s.t; return out; }
