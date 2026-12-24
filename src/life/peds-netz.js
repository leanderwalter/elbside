// Fußwegenetz aus world.roads: wo man geht, wie dicht es dort ist, wohin es an Kreuzungen weitergeht, wo man eine Fahrbahn quert. Ohne three.js.
// Versatz (off) ist immer rechts von der Kantenrichtung a->b positiv.
export const PI = Math.PI, TAU = PI * 2;
export const wrap = (a) => { a = (a + PI) % TAU; return a < 0 ? a + PI : a - PI; };
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const key = (i, j) => i * 73856093 ^ j * 19349663;

/** Feste Orte (Weltmeter), aus OSM und den Grundrissen der Wahrzeichen */
export const ORTE = {
  markt: { x: 0, z: 4, r: 58, name: 'Markt', zu: 'zum Markt' }, schlosskirche: { x: -385, z: -10, r: 62, name: 'Schlosskirche', zu: 'zur Schlosskirche' }, thesentuer: { x: -375, z: -8, r: 5, name: 'Thesentür' }, lutherhaus: { x: 612, z: 236, r: 62, name: 'Lutherhaus', zu: 'zum Lutherhaus' },
  schwanenteich: { x: 191, z: -250, r: 95, name: 'Schwanenteich', zu: 'zum Schwanenteich' }, bahnhof: { x: 1210, z: -140, r: 150, name: 'Hauptbahnhof', zu: 'zum Hauptbahnhof' }, elbe: { x: 405, z: 925, r: 0, name: 'Elbufer' }, stadtkirche: { x: 60, z: -24, r: 40, name: 'Stadtkirche', zu: 'zur Stadtkirche' },
  cranachhof: { x: -79, z: 30, r: 26, name: 'Cranach-Hof', zu: 'zum Cranach-Hof' }, piesteritz: { x: -3380, z: -270, r: 330, name: 'Werkssiedlung Piesteritz' }, hafen: { x: -2050, z: 330, r: 240, name: 'Kleinwittenberg' }, kleingarten: { x: 314, z: 340, r: 80, name: 'Kleingärten', zu: 'zu den Kleingärten' }, hundertwasserschule: { x: 950, z: -1090, r: 80, name: 'Hundertwasserschule', zu: 'zur Hundertwasserschule' }, luthereiche: { x: 829, z: 258, r: 30, name: 'Luthereiche', zu: 'zur Luthereiche' },
};
/** Freie Plätze zum Schlendern: Mitte, Halbachsen, Drehung, erwünschte Leute bei vollem Betrieb */
export const PLAETZE = [
  { id: 'markt', x: -4, z: 0, a: 42, b: 17, rot: .12, n: 13, blick: [[-29, -8], [-6, -8], [-2, -30]] },
  { id: 'schlossplatz', x: -372, z: -12, a: 17, b: 4.5, rot: -.25, n: 7, blick: [[-375.3, -2], [-375.3, -2], [-401, 1]] },
  { id: 'schlosshof', x: -343, z: 32, a: 17, b: 13, rot: 0, n: 2, blick: [[-400, 40]] },
  { id: 'arsenalplatz', x: -36, z: -205, a: 20, b: 26, rot: 0, n: 4, blick: [[29, -160]] },
  { id: 'bahnhofsplatz', x: 1172, z: -92, a: 26, b: 10, rot: .4, n: 5, blick: [[1196, -118]] },
];
/** Leute je 100 m bei vollem Betrieb */
const DICHTE = { 0: .5, 1: .6, 2: .8, 3: .55, 4: .7, 5: 4, 6: .16, 7: .05, 8: .35, 9: .4, 10: .3 };
/** Vielfaches außerhalb der Altstadt: Wohnstraßen und ihre Wege, damit auch dort immer jemand unterwegs ist */
const WOHNEN = { 2: 2.6, 3: 3.2, 6: 2.6, 8: 2, 9: 2.4 };
export const altstadt = (x, z) => x > -430 && x < 720 && z > -300 && z < 270 && z < 150 + x * .2;
export const wallring = (x, z) => !altstadt(x, z) && x > -560 && x < 860 && z > -470 && z < 420;
/** Betrieb nach Uhrzeit 0..1 */
const WINTERTAG = [[0, .08], [6, .05], [8, .4], [10, .8], [12, 1], [19, 1], [20.5, .7], [22, .35], [24, .1]]; // der Weihnachtsmarkt hält die Leute bis in den Abend
export function betrieb(h, winter = false) { const T = winter ? WINTERTAG : [[0, .1], [5, .06], [7, .45], [9, .85], [11, 1], [17, 1], [19, .75], [21, .45], [23, .18], [24, .1]]; for (let i = 1; i < T.length; i++) if (h <= T[i][0]) { const [a, u] = T[i - 1], [b, v] = T[i]; return u + (v - u) * (h - a) / (b - a); } return .1; }
export const WETTER = { clear: 1, cloudy: .95, fog: .65, rain: .5, storm: .22, snow: .7 };

export class Gehnetz {
  constructor(world) { this.w = world; this.r = world.roads; this.gew = new Float32Array(this.r.edges.length).fill(-1); this.seite = new Map(); this.lange = new Map(); }
  /** darf man hier gehen? */
  ok(e) { return e.c >= 3 ? !e.tu || e.c >= 5 : !!e.sw; }
  auto(e) { return e.c <= 3 || e.c === 6 && e.w > 5; }
  /** Leute je Meter bei vollem Betrieb */
  dichte(e) {
    let g = this.gew[e.i]; if (g >= 0) return g; if (!this.ok(e)) return this.gew[e.i] = 0;
    const x = (e.p[0] + e.p[e.p.length - 2]) / 2, z = (e.p[1] + e.p[e.p.length - 1]) / 2, n = this.r.name(e); g = DICHTE[e.c] ?? .2;
    if (altstadt(x, z)) { g *= e.c === 5 ? 1.6 : e.c === 9 ? 3.4 : e.c === 6 ? 1.4 : 2.6; if (/Collegien|Schlossstr|Schloßstr|^Markt/.test(n)) g = e.c === 5 ? 11 : 4; else if (/Coswiger|Jüden/.test(n)) g = 6.5; }
    else if (wallring(x, z)) { if (e.c >= 8) g = 1.8; } else g *= WOHNEN[e.c] ?? 1; if (Math.hypot(x - ORTE.bahnhof.x, z - ORTE.bahnhof.z) < 170) g *= 3.2; if (e.br && e.c >= 8) g *= .8; if (e.c === 3 && !e.sw) g *= .55; if (e.len < 5) g *= .3;
    return this.gew[e.i] = g / 100;
  }
  /** mögliche Seitenversätze: { fest: [off, …] } am Gehweg oder { min, max } auf Wegen */
  spuren(e) {
    let s = this.seite.get(e.i); if (s) return s;
    if (e.c >= 4 && e.c !== 6) { const m = Math.max(.15, Math.min(3.1, e.w / 2 - .7)); s = { min: -m, max: m }; }
    else { const o = e.sw ? e.w / 2 + .95 : Math.max(.6, e.w / 2 - .35), f = []; if (!e.sw || e.sw & 1) f.push(o); if (!e.sw || e.sw & 2) f.push(-o); s = { fest: f }; }
    this.seite.set(e.i, s); return s;
  }
  /** Versatz wählen; nah: gewünschter Wert (bleibt möglichst auf der Seite); dir 1|-1 = Laufrichtung, rechts gehen */
  versatz(e, dir, rnd, nah = null) {
    const s = this.spuren(e); if (s.fest) { if (nah != null) return s.fest.reduce((a, b) => Math.abs(b - nah) < Math.abs(a - nah) ? b : a); return s.fest[rnd() * s.fest.length | 0]; }
    if (nah != null) return clamp(nah + (rnd() - .5) * .8, s.min, s.max); const m = s.max, r = rnd(); return dir * m * (r < .7 ? .25 + rnd() * .75 : rnd() * 2 - 1); // meistens rechts halten
  }
  /** Punkt auf der Kante mit Versatz -> out {x, z, y, h} */
  punkt(e, s, off, out) { const p = this.r.at(e, clamp(s, 0, e.len)), c = Math.cos(p.heading), n = Math.sin(p.heading); out.x = p.x + c * off; out.z = p.z - n * off; out.y = p.y; out.h = p.heading; return out; }
  /** Kanten im Umkreis (mit Gewicht > 0) */
  kanten(x, z, r) {
    const S = new Set(); for (let i = Math.floor((x - r) / 32); i <= Math.floor((x + r) / 32); i++) for (let j = Math.floor((z - r) / 32); j <= Math.floor((z + r) / 32); j++) for (const e of this.r.grid.get(key(i, j)) ?? []) if (this.dichte(e) > 0) { const p = e.p, n = p.length, m = r + e.len / 2 + 2; if (Math.hypot((p[0] + p[n - 2]) / 2 - x, (p[1] + p[n - 1]) / 2 - z) < m + 30) S.add(e); } return [...S]; // Rasterschlüssel können sich doppeln, daher die Prüfung
  }
  /** Weiter am Knoten: { e, dir } oder null. Gern geradeaus, gern dahin, wo Leben ist, selten zurück */
  weiter(e, dir, rnd, art = 1) {
    const n = dir > 0 ? e.b : e.a, h = this.kopf(e, dir, 1), L = []; let sum = 0;
    for (const a of this.r.adj[n] ?? []) { if (!this.ok(a.e)) continue; const zur = a.e === e; if (zur && this.r.adj[n].length > 1) continue; const w = Math.abs(wrap(this.kopf(a.e, a.dir, 0) - h)); let g = (.15 + Math.min(12, this.dichte(a.e) * 100)) * (zur ? .02 : w < .5 ? 3 : w < 1.9 ? 1 : .25); if (art === 8 && a.e.c === 10) g = 0; if (a.e.len < 3 && this.r.adj[a.to].length < 2) g *= .05; if (g > 0) { L.push([a, g]); sum += g; } }
    let r = rnd() * sum; for (const [a, g] of L) if ((r -= g) <= 0) return { e: a.e, dir: a.dir }; return L.length ? { e: L[0][0].e, dir: L[0][0].dir } : null;
  }
  /** Blickrichtung am Anfang (ende=0) oder Ende (ende=1) der in dir gelaufenen Kante */
  kopf(e, dir, ende) { const p = e.p, n = p.length; let i, j; if (dir > 0) { i = ende ? n - 4 : 0; j = i + 2; } else { j = ende ? 0 : n - 4; i = j + 2; } return Math.atan2(-(p[j] - p[i]), -(p[j + 1] - p[i + 1])); }
  /** Quert der Schritt P->Q eine Fahrbahn? -> { e, x, z, s, h } der ersten gequerten Kante oder null. Prüft die Autokanten am Knoten n (und die eigene). */
  quert(px, pz, qx, qz, n) {
    let best = null, bt = 2; for (const a of this.r.adj[n] ?? []) { const f = a.e; if (!this.auto(f) || f.w < 4 || f.br && f.tu) continue; const p = f.p; let s = 0;
      for (let k = 2; k < p.length && (a.dir > 0 ? s < 30 : true); k += 2) { const ex = p[k] - p[k - 2], ez = p[k + 1] - p[k - 1], dx = qx - px, dz = qz - pz, q = dx * ez - dz * ex, l = Math.hypot(ex, ez); if (Math.abs(q) > 1e-6) { const t = ((p[k - 2] - px) * ez - (p[k - 1] - pz) * ex) / q, u = ((p[k - 2] - px) * dz - (p[k - 1] - pz) * dx) / q; if (t > 0 && t < 1 && u >= 0 && u <= 1 && t < bt) { bt = t; best = { e: f, t, x: px + dx * t, z: pz + dz * t, s: s + l * u, h: Math.atan2(-ex, -ez) }; } } s += l; } }
    return best;
  }
  /** Gegend für Sprüche und Typenwahl */
  zone(x, z) {
    const O = ORTE, in_ = (o, f = 1) => Math.hypot(x - o.x, z - o.z) < o.r * f;
    if (in_(O.schlosskirche)) return 'schlosskirche'; if (in_(O.markt)) return 'markt'; if (in_(O.lutherhaus)) return 'lutherhaus'; if (in_(O.schwanenteich)) return 'schwanenteich'; if (in_(O.bahnhof)) return 'bahnhof'; if (in_(O.piesteritz)) return 'piesteritz'; if (in_(O.hafen)) return 'hafen'; if (in_(O.kleingarten)) return 'garten';
    const n = this.r.nearest(x, z, 45), s = this.r.streetName(x, z); if (/Schlossstr|Schloßstr/.test(s)) return 'schlossstrasse'; if (/Collegien/.test(s)) return 'collegienstrasse';
    if (altstadt(x, z)) return 'altstadt'; if (wallring(x, z) && n && n.edge.c >= 5) return 'wall'; if (this.amFluss(x, z)) return 'elbe'; const g = this.w.nearestPoi?.(x, z, 'allotment', 110); if (g) return 'garten'; return n && n.edge.c <= 6 && n.edge.c !== 0 && (n.edge.sw || n.edge.c === 3) ? 'siedlung' : 'land';
  }
  amFluss(x, z) { const l = this.w.water?.river?.line; if (!l) return z > 420 + Math.abs(x) * .05 && z < 1000; for (let i = 0; i < l.length; i += 2) if (Math.abs(l[i] - x) < 260 && Math.abs(l[i + 1] - z) < 260) return true; return false; }
}
