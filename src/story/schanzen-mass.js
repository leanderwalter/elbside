// Maße und Körper der selbst gebauten Schanzen (story/schanzen.js). Reine Rechnung ohne three.js, damit Node die Fahrphysik darüber prüfen kann (.shots/schanze/physik.mjs).
// Eine Schanze: { x, z, h, g } = Mitte, Blickrichtung beim Anfahren (wie heading), Größe. s läuft vom Fuß (0) zur Kante (L), q quer dazu (rechts positiv).
const { sin, cos, min, max, floor, ceil } = Math;
/** L Länge, B Breite, H Höhe der Kante, e Krümmung: unten flach, oben steil, damit keine Stoßstange hängen bleibt */
export const GROESSEN = {
  klein: { n: 'Klein', L: 4.8, B: 2.8, H: .72, e: 1.45, w: 'Zwei Paletten und Zuversicht.' },
  mittel: { n: 'Mittel', L: 7.4, B: 3.4, H: 1.3, e: 1.5, w: 'Bretter vom Sperrmüll. Hält. Meistens.' },
  gross: { n: 'Groß', L: 11, B: 4.2, H: 2.4, e: 1.55, w: 'Dafür bräuchte man eigentlich eine Genehmigung.' },
  kicker: { n: 'Kicker', L: 5.8, B: 3.2, H: 1.5, e: 1.7, w: 'Erde, steil. Wirft dich hoch statt weit.' },
  lang: { n: 'Lange Rampe', L: 16, B: 4.2, H: 2.6, e: 1.4, w: 'Viel Anlauf, sanfter Abflug, weite Reise.' },
};
export const NAMEN = Object.keys(GROESSEN), MAX = 8;
/** Höhe über dem Fuß bei s Metern */
export const hoch = (G, s) => G.H * (max(0, min(G.L, s)) / G.L) ** G.e;
export const richtung = (h) => ({ fx: -sin(h), fz: -cos(h) });
/** Welt -> [s, q] */
export function lokal(o, x, z) { const G = GROESSEN[o.g], fx = -sin(o.h), fz = -cos(o.h), dx = x - o.x, dz = z - o.z; return [dx * fx + dz * fz + G.L / 2, dz * fx - dx * fz]; }
/** [s, q] -> Welt */
export function punkt(o, s, q) { const G = GROESSEN[o.g], fx = -sin(o.h), fz = -cos(o.h); s -= G.L / 2; return [o.x + fx * s - fz * q, o.z + fz * s + fx * q]; }
/** legt die Schanze auf den Boden: y am Fuß, kipp längs, quer zur Seite. hoehe(x, z) */
export function lege(o, hoehe) { const G = GROESSEN[o.g], y = (s, q) => hoehe(...punkt(o, s, q)), k = G.B / 2 - .2; o.y = y(0, 0); o.kipp = (y(G.L, 0) - o.y) / G.L; o.quer = (y(G.L * .3, k) - y(G.L * .3, -k)) / (2 * k); return o; }
/** Oberfläche bei [s, q] */
export const oben = (o, s, q) => o.y + o.kipp * s + o.quer * q + hoch(GROESSEN[o.g], s);
/** Körper für world.addCollider: die Fahrfläche trägt Räder und Füße, hält aber nichts auf (ghost). Rückwand und Wangen sind eigene Körper, deren Oberkante so tief liegt, dass der Bug eines Wagens darübergeht, dessen Mitte noch weiter unten auf der Schräge ist (physics.js, _touch: Wand ist, was .35 m über der Wagenmitte liegt) */
export function koerper(o) {
  const G = GROESSEN[o.g], { L, B } = G, b = B / 2, v = (s0, s1, q0, q1) => [...punkt(o, s0, q0), ...punkt(o, s0, q1), ...punkt(o, s1, q1), ...punkt(o, s1, q0)], tief = min(o.y, o.y + o.kipp * L) - Math.abs(o.quer) * b - 1, l = [];
  l.push({ type: 'poly', pts: v(0, L, -b, b), y0: tief, y1: o.y + max(0, o.kipp * L) + Math.abs(o.quer) * b + G.H, walkable: true, ghost: true, kind: 'rampe', top: (x, z) => { const [s, q] = lokal(o, x, z); return oben(o, s, q); }, data: { gebaut: o.g } });
  const wand = (s0, s1, q0, q1, wenig = 0) => { const m = min(max(wenig, hoch(G, s0 - 5.2) + .1), hoch(G, s0) - .06); if (m < .3) return; l.push({ type: 'poly', pts: v(s0, s1, q0, q1), y0: tief, y1: o.y + o.kipp * s0 + o.quer * (q0 + q1) / 2 + m, kind: 'rampe', data: { gebaut: o.g } }); };
  wand(L - .24, L - .05, -b, b, .38); const n = ceil((L - 2.4) / 1.5); for (let i = 0; i < n; i++) { const a = 2.4 + i * (L - 2.7) / n, c = 2.4 + (i + 1) * (L - 2.7) / n - .3 / n; for (const q of [-1, 1]) wand(a, min(c, L - .26), q > 0 ? b - .14 : -b, q > 0 ? b : -b + .14, a > L * .6 ? .38 : 0); }
  return l;
}
/** Kreise, um die Verkehr und Passanten herumgehen */
export function kreise(o) { const G = GROESSEN[o.g], r = G.B / 2, n = max(2, floor(G.L / r) - 1), l = []; for (let i = 0; i < n; i++) { const s = r * .8 + (G.L - r * 1.6) * i / (n - 1), [x, z] = punkt(o, s, 0); l.push({ x, z, y: o.y + o.kipp * s, r }); } return l; }
/** hält einen Wagen im Flug ungefähr in Flugrichtung: Rollt er langsam über die Kante, fiele sonst zuerst der Bug. Wer in der Luft lenkt oder bremst, will drehen und bekommt keine Hilfe */
export function halte(v, dt) {
  if (!v.w || !(v.wheels?.length > 2)) return; const { w, R, vel } = v, u = Math.hypot(vel.x, vel.z), ziel = max(-.3, min(.2, Math.atan2(vel.y, max(6, u)) * .55)), rate = w.x * R.x + w.y * R.y + w.z * R.z, d = max(-9 * dt, min(9 * dt, max(-1.6, min(1.6, (ziel - v.pitch) * 4)) - rate));
  w.x += R.x * d; w.y += R.y * d; w.z += R.z * d;
}
