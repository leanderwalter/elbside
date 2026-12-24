// Plätze suchen für die Schwalbe: wo sie neben dir halten kann, wo Leute am Straßenrand stehen. Nur Rechnen mit ctx.world, kein Bild (läuft auch in Node).
//
// stellplatz(ctx, {x, y, z, blick, belegt?}) -> {x, y, z, h, art: 'neben' | 'unten' | 'draussen' | 'strasse', d, m} | null   ebene, freie, trockene Stelle, nicht auf Schienen; m = freie Bahn vor der Nase
// anlauf(ctx, platz, p) -> {x, y, z, m} | null        freie Gerade, auf der sie heranrollen kann
// randplatz(ctx, x, z, {max, seite}) -> {x, y, z, h, sx, sz, weg} | null   Platz am Straßenrand; h schaut zur Straße, (sx, sz) = Haltepunkt auf der Straße
// merkeHaeuser(liste), drin(x, z)                     Umrisse der Wahrzeichen (aus 'tile:buildings')
// gleise(world)                       Suchnetz der Gleise, entsteht beim ersten Fragen (einige ms) oder vorab
// gleisNah(world, x, z) -> Abstand zum nächsten Gleis in Metern (höchstens 32)
const { sin, cos, abs, max, min, hypot, atan2, PI } = Math, TAU = PI * 2;
const dreh = (a) => atan2(sin(a), cos(a));

// ---------------------------------------------------------------- Gleise
const GLEIS = new WeakMap(), zk = (i, j) => i * 73856093 ^ j * 19349663;
export function gleise(w) {
  let g = GLEIS.get(w); if (g) return g; g = new Map(); GLEIS.set(w, g);
  for (const l of w.rail?.lines ?? []) { const p = l.p; for (let k = 3; k + 2 < p.length; k += 3) { const s = [p[k - 3], p[k - 1], p[k], p[k + 2]]; for (let i = Math.floor(min(s[0], s[2]) / 32); i <= Math.floor(max(s[0], s[2]) / 32); i++) for (let j = Math.floor(min(s[1], s[3]) / 32); j <= Math.floor(max(s[1], s[3]) / 32); j++) { const q = zk(i, j); if (!g.has(q)) g.set(q, []); g.get(q).push(s); } } }
  return g;
}
export function gleisNah(w, x, z) {
  const g = gleise(w), a = Math.floor(x / 32), b = Math.floor(z / 32); let m = 32;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const s of g.get(zk(a + i, b + j)) ?? []) { const ex = s[2] - s[0], ez = s[3] - s[1], t = max(0, min(1, ((x - s[0]) * ex + (z - s[1]) * ez) / (ex * ex + ez * ez || 1))), d = hypot(x - s[0] - ex * t, z - s[1] - ez * t); if (d < m) m = d; }
  return m;
}

// ---------------------------------------------------------------- Prüfen
/** Passt sie hier hin? -> {y} oder null. yv = Höhe, von der aus gesucht wird, stufe = erlaubter Schritt nach oben */
export function passt(ctx, x, z, h, yv, stufe = .6) {
  const w = ctx.world, y = w.ground(x, z, yv, stufe).y, fx = -sin(h), fz = -cos(h);
  let lo = y, hi = y; for (const [a, b] of [[.62, 0], [-.62, 0], [0, .45], [0, -.45], [.95, .3], [-.95, -.3]]) { const q = w.ground(x + fx * a - fz * b, z + fz * a + fx * b, y, .45).y; lo = min(lo, q); hi = max(hi, q); }
  if (hi - lo > .3) return null; if (nass(w, x, z, y) || nass(w, x + fx * 1.2, z + fz * 1.2, y) || nass(w, x - fx * 1.2, z - fz * 1.2, y)) return null;
  for (const a of [0, .6, -.6]) if (w.collideCircle(x + fx * a, z + fz * a, .5, y, 1.3, .32).hit) return null;
  if (gleisNah(w, x, z) < 2.6) return null; return { y };
}
const nass = (w, x, z, y) => { const l = w.waterLevel(x, z); return l != null && y < l + .12; };
/** Weg frei von a nach b (Fußgängerbreite r)? */
export function frei(ctx, ax, ay, az, bx, bz, r = .3) {
  const w = ctx.world, L = hypot(bx - ax, bz - az), n = max(1, Math.ceil(L / .4)); let y = ay;
  for (let i = 1; i <= n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n, g = w.ground(x, z, y, .6).y; if (y - g > 1.2) return false; y = g; if (nass(w, x, z, y) || w.collideCircle(x, z, r, y, 1.4, .5).hit) return false; } return true;
}
/** Steht etwas auf Hüfthöhe dazwischen (Leitplanke, Geländer, Zaun; tief: auch die niedrige Leitplanke auf dem Mittelstreifen der Brücke)? Dünne Körper schlüpfen sonst zwischen den Messpunkten von frei() durch */
const VON = { x: 0, y: 0, z: 0 }, HIN = { x: 0, y: 0, z: 0 };
function zaun(w, ax, ay, az, bx, bz, tief = false) { const L = hypot(bx - ax, bz - az); if (L < .8) return false; HIN.x = (bx - ax) / L; HIN.z = (bz - az) / L; VON.x = ax; VON.z = az; for (const h of tief ? [.28, .6, .9] : [.6, .9]) { VON.y = ay + h; const t = w.raycast(VON, HIN, L, { noTerrain: true }); if (t && t.dist < L - (tief ? .1 : .5)) return true; } return false; }
/** so viele Meter kann man von hier in Richtung h losfahren, ohne anzuecken, abzustürzen oder nass zu werden (höchstens weit) */
export function auslauf(ctx, x, y, z, h, weit = 12) {
  const w = ctx.world, fx = -sin(h), fz = -cos(h); let m = 0; for (let s = .4; s <= weit; s += .4) { const X = x + fx * (s + .6), Z = z + fz * (s + .6), g = w.ground(X, Z, y, .4).y; if (abs(g - y) > .4 || nass(w, X, Z, g) || w.collideCircle(X, Z, .35, g, 1.3, .32).hit) break; y = g; m = s; } return m;
}
/** Nase dahin, wo man losfahren kann: nahe an h, mit möglichst freier Bahn; eine Vierteldrehung lohnt sich ab 2,5 m mehr, Kehrtwende ab 5 m. Auf der Straße nur vor oder zurück */
function richte(ctx, x, y, z, h, blick, auf, yv, stufe) {
  let b = null; for (const d of auf ? [0, PI] : [0, .78, -.78, 1.57, -1.57, PI]) { const H = h + d; if (d && !passt(ctx, x, z, H, yv, stufe)) continue; const m = auslauf(ctx, x, y, z, H), n = m - abs(dreh(H - blick)) * 1.6; if (!b || n > b.n + .01) b = { h: H, m, n }; if (!d && m >= 11.5) break; } return b;
}

// Wahrzeichen haben keinen Hausumriss als Hindernis (b.x), innen sind sie hohl: Umrisse merken, damit sie nicht zwischen Kirchenbänken parkt
const WAHR = [];
export function merkeHaeuser(liste) { for (const b of liste ?? []) if (b.x && !WAHR.some((q) => q.b.i === b.i)) { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let i = 0; i < b.pts.length; i += 2) { x0 = min(x0, b.pts[i]); x1 = max(x1, b.pts[i]); z0 = min(z0, b.pts[i + 1]); z1 = max(z1, b.pts[i + 1]); } WAHR.push({ b, x0, z0, x1, z1 }); } }
const pip = (p, x, z) => { let a = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) a = !a; return a; };
const randAb = (p, x, z) => { let m = 1e9; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const ex = p[i] - p[j], ez = p[i + 1] - p[j + 1], t = max(0, min(1, ((x - p[j]) * ex + (z - p[j + 1]) * ez) / (ex * ex + ez * ez || 1))); m = min(m, hypot(p[j] + ex * t - x, p[j + 1] + ez * t - z)); } return m; };
/** steht (x, z) in einem Wahrzeichen (und nicht in dessen Innenhof)? r = Abstand zur Wand, der mitzählt: Modelle ragen über den Umriss */
export const drin = (x, z, r = 0) => WAHR.some((q) => x > q.x0 - r && x < q.x1 + r && z > q.z0 - r && z < q.z1 + r && (pip(q.b.pts, x, z) && !q.b.holes?.some((h) => pip(h, x, z)) || r > 0 && randAb(q.b.pts, x, z) < r));
// ---------------------------------------------------------------- Neben dem Spieler
const RINGE = [2.8, 3.4, 4.2, 5.4, 7, 9, 12, 16, 21, 28, 38, 50];
export function stellplatz(ctx, { x, y, z, blick = 0, belegt = null }) {
  const w = ctx.world, G = w.ground(x, z, y + .3, .6), boden = G.y, deck = G.kind === 'bridge' && y - boden < 3, oben = y - w.height(x, z) > 6 && !deck; // auf dem Turm, am Schirm: unten suchen. Wer auf der Brücke gerade hüpft oder hochgestoßen wurde, bleibt auf der Brücke
  const innen = !oben && drin(x, z), y0 = oben ? w.height(x, z) : boden, steg = (e) => !!e && e.c >= 7, bruecke = deck ? w.roads?.nearest(x, z, 9, (q) => q.br && q.y)?.edge : null; let best = null, bis = 1e9;
  for (const r of RINGE) {
    if (r > bis) break; const L = []; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + r, X = x + cos(a) * r, Z = z + sin(a) * r; L.push([r * .5 - cos(abs(dreh(atan2(-(X - x), -(Z - z)) - blick)) - .95) * 1.3 - 1.4, X, Z]); } L.sort((a, b) => a[0] - b[0]); // beste Richtung zuerst, das spart fast alle teuren Prüfungen
    for (const [grob, X, Z] of L) {
      if (best && grob >= best.s) break; // ab hier kann nichts mehr gewinnen
      if (w.buildingAt(X, Z) || drin(X, Z, 1.8)) continue; const yv = oben ? w.height(X, Z) + .5 : y0 + min(3, r * .16), yb = w.ground(X, Z, yv, oben ? .8 : .6).y; if (!oben && abs(yb - y0) > max(.7, r * .2) || nass(w, X, Z, yb) || w.collideCircle(X, Z, .5, yb, 1.3, .32).hit || belegt?.(X, Z)) continue;
      const e = w.roads?.nearest(X, Z, 9, (q) => q.c !== 10 && !(q.br && !q.y)), auf = !!e && e.dist < e.edge.w / 2 + .6, breit = auf && e.edge.c <= 3 ? max(0, e.edge.w / 2 - e.dist - 1.4) : 0; // nicht mitten auf die Hauptstraße
      const s = grob + 1.4 - (auf ? 1.4 : 0) + breit * .8 + (auf && e.edge.c <= 1 ? 2 : 0) + (bruecke && e && steg(e.edge) !== steg(bruecke) ? 5 : 0); if (best && s >= best.s) continue; // auf der Brücke dieselbe Seite der Leitplanke: Fahrbahn und Radweg sind getrennte Überbauten
      let h = auf ? e.heading : blick; if (abs(dreh(h - blick)) > PI / 2) h += PI; // am Weg ausrichten, Blick wie der Spieler
      const p = passt(ctx, X, Z, h, yv, oben ? .8 : .6); if (!p || r < 13 && !oben && !innen && (!frei(ctx, x, y0, z, X, Z) || zaun(w, x, y0, z, X, Z, deck))) continue;
      const N = richte(ctx, X, p.y, Z, h, blick, auf, yv, oben ? .8 : .6), note = s + max(0, 6 - N.m) * .45; if (best && note >= best.s) continue; // lieber zwei Meter weiter als mit der Nase an der Bank
      best = { x: X, y: p.y, z: Z, h: dreh(N.h), m: N.m, s: note, d: r, art: oben ? 'unten' : innen ? 'draussen' : 'neben', auf }; bis = min(bis, r * 1.5 + 1);
    }
  }
  if (best) return best;
  for (const R of [120, 300, 700]) { const e = w.roads?.nearest(x, z, R, (q) => q.c >= 3 && q.c <= 9 && !q.br); if (!e) continue; for (let d = 0; d <= 60; d += 4) for (const s of [1, -1]) { const q = w.roads.at(e.edge, max(0, min(e.edge.len, e.s + d * s))), o = max(0, e.edge.w / 2 - .7), X = q.x + cos(q.heading) * o, Z = q.z - sin(q.heading) * o, p = passt(ctx, X, Z, q.heading, w.height(X, Z) + .4, .6); if (p && !belegt?.(X, Z)) return { x: X, y: p.y, z: Z, h: q.heading, d: hypot(X - x, Z - z), art: 'strasse' }; } }
  return null;
}
/** freie Gerade hinter dem Platz: Startpunkt zum Heranrollen, höchstens max Meter entfernt; p = Spieler, dem sie nicht über die Füße fährt */
export function anlauf(ctx, q, p, lang = 8) {
  const w = ctx.world, fx = -sin(q.h), fz = -cos(q.h); let y = q.y, m = 0;
  for (let s = .8; s <= lang; s += .8) { const x = q.x - fx * s, z = q.z - fz * s, g = w.ground(x, z, y, .3).y; if (abs(g - y) > .09 || w.collideCircle(x, z, .5, g, 1.3, .25).hit || nass(w, x, z, g) || hypot(x - p.x, z - p.z) < 1.3 || gleisNah(w, x, z) < 2.2) break; y = g; m = s; }
  return m >= 3.2 ? { x: q.x - fx * m, y, z: q.z - fz * m, m } : null;
}

// ---------------------------------------------------------------- Am Straßenrand
const STEH = (e) => e.c >= 1 && e.c <= 9 && !e.br;
export function randplatz(ctx, x, z, { max: R = 45, filter = STEH, seite = 0 } = {}) {
  const w = ctx.world, e = w.roads.nearest(x, z, R, filter); if (!e) return null;
  for (let d = 0; d <= 28; d += 3.5) for (const v of d ? [1, -1] : [1]) {
    const s = e.s + d * v; if (s < 0 || s > e.edge.len) continue; const q = w.roads.at(e.edge, s), rx = cos(q.heading), rz = -sin(q.heading), sg = seite || (((x - q.x) * rx + (z - q.z) * rz) >= 0 ? 1 : -1);
    for (const g of [sg, -sg]) for (const o of e.edge.w > 4.5 ? [.55, 1, -.6] : [.7, 1.2, .1]) { const a = e.edge.w / 2 + o, X = q.x + rx * a * g, Z = q.z + rz * a * g, y = w.ground(X, Z, w.height(X, Z) + .3, .5).y; if (w.buildingAt(X, Z) || w.collideCircle(X, Z, .34, y, 1.7, .3).hit || nass(w, X, Z, y) || gleisNah(w, X, Z) < 2.8) continue;
      const i = max(.6, e.edge.w / 2 - 1.1); return { x: X, y, z: Z, h: atan2(rx * g, rz * g), sx: q.x + rx * i * g, sz: q.z + rz * i * g, weg: e.edge, heading: q.heading, seite: g }; }
  } return null;
}
