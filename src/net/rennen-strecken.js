import { bahn } from './rennen-luft.js';
// Rennstrecken für das Wettrennen (rennen.js): Wegpunkte auf echten Straßen, daraus eine Mittellinie. Reine Rechnung, ohne Grafik.
// Strecke: n Punkte im Abstand ds, x/z/h je Punkt, len Meter je Runde, rund (Rundkurs?), ganz = Meter bis ins Ziel. s = Meter ab Start, bei Rundkursen über alle Runden weitergezählt.
const { hypot, atan2, sin, cos, round, max, min, PI, floor, ceil, exp } = Math, wrap = (a) => a - 2 * PI * round(a / (2 * PI));
/** weg: Wegpunkte [x, z]; runden: Rundkurs mit so vielen Runden, sonst von A nach B; wagen: Typ, den alle fahren; klasse: kleinste erlaubte Straße; wo: Name des Startplatzes; treff: [x, z, Richtung] = Startaufstellung, S.punkt(-9); ziel: Sekunden für Gold, Silber, Bronze. Luftrennen: flug, bahn = Startbahn, tore = Ringe, je [x, z, Höhe] */
export const STRECKEN = {
  kaethe: { name: 'Käthes Runde', art: 'Rundkurs', wo: 'südlich vom Markt', text: 'Einmal um den Block südlich vom Markt, vier Ecken, im Trabi. Kurz genug für zwischendurch.', wagen: 'trabant', runden: 1, klasse: 3, start: [-12.2, 134.7], treff: [-22.1, 132.7, -1.780], ziel: [72, 82, 90], weg: [[-60, 124.5], [244, 189.5], [137.1, 373.6], [-88, 298.6], [-72.2, 140.9]] },
  wall: { name: 'Wallring', art: 'Rundkurs', wo: 'Wallstraße am Schloss', text: 'Einmal um die ganze Altstadt. Enge Kurven, eine lange Gerade.', wagen: 'sportwagen', runden: 1, start: [-296, 214], treff: [-305.3, 211.5, -1.905], ziel: [158, 180, 220], weg: [[-560, -55], [-80, 300], [140, 375], [800, 330], [790, 262], [640, 120], [470, -20], [320, -90], [80, -290], [-85, -300], [-170, -450], [-270, -400], [-500, -205]] },
  elbe: { name: 'Elbsprint', art: 'Sprint', wo: 'B 2 in Pratau', text: 'Von Pratau über die Elbbrücke bis nach Piesteritz. Kaum Kurven, die Sportlimousine darf mal alles.', wagen: 'amg', klasse: 3, treff: [-63.1, 2187.0, -0.921], ziel: [110, 125, 155], weg: [[-77, 2197], [315, 1816], [594, 704], [-427, 226], [-804, 91], [-1482, 88], [-2300, 80]] },
  nord: { name: 'Nordschleife', art: 'Rundkurs', wo: 'Berliner Straße', text: 'Berliner Straße hoch, Spitzkehre, Sternstraße runter und eng durch die Altstadt zurück.', wagen: 'sportwagen', runden: 1, klasse: 3, start: [326, -902], treff: [320.8, -893.5, -0.508], ziel: [140, 158, 195], weg: [[620, -1350], [700, -900], [670, -413], [440, -343], [392, -243], [-88, -301], [-170, -454]] },
  tal: { name: 'Talfahrt', art: 'Sprint', wo: 'Berliner Chaussee im Norden', text: 'Aus dem Wald den Berg runter bis in die Altstadt. Der Wartburg wird schneller, als ihm lieb ist.', wagen: 'wartburg', klasse: 3, treff: [2252.3, -3862.3, 2.543], ziel: [185, 205, 245], weg: [[2200, -3800], [1636, -2958], [1168, -2229], [641, -1473], [657, -966], [670, -413], [320, -90]] },
  wein: { name: 'Weinbergrunde', art: 'Rundkurs', wo: 'Teucheler Weg', text: 'Mit dem Trabi über die Weinberge, erst runter, dann wieder rauf.', wagen: 'trabant', runden: 1, klasse: 4, start: [540, -1880], treff: [537.7, -1888.3, -2.912], ziel: [185, 205, 245], weg: [[440, -2303], [530, -1922], [600, -1540], [-108, -1570], [-545, -1403], [-489, -1526], [-245, -2099], [-90, -2261], [159, -2285]] },
  piest: { name: 'Piesteritzer Runde', art: 'Rundkurs', wo: 'Dessauer Straße in Piesteritz', text: 'Lange Geraden, scharfe Ecken, einmal um die Siedlung. Im Pick-up.', wagen: 'pickup', runden: 1, klasse: 3, start: [-2900, -105], treff: [-2907.3, -119.9, -1.604], ziel: [190, 212, 250], weg: [[-2361, -292], [-2545, -608], [-2554, -1162], [-2969, -1277], [-3425, -1326], [-3374, -674], [-3199, -306], [-3170, -128], [-2359, 1]] },
  schwalbe: { name: 'Schwalben-Cup', art: 'Rundkurs', wo: 'Wichernstraße im Lindenfeld', text: 'Zwei Runden mit der Schwalbe durchs Lindenfeld. Wer stürzt, steigt wieder auf.', wagen: 'schwalbe', runden: 2, klasse: 3, start: [600, -634], treff: [592.4, -634.5, -1.513], ziel: [265, 290, 340], weg: [[364, -621], [883, -649], [1001, -521], [1057, -501], [931, -300], [699, -141], [692, -301], [524, -536]] },
  trecker: { name: 'Treckerrunde', art: 'Rundkurs', wo: 'Dabruner Straße in Pratau', text: 'Zwei Runden durchs Dorf, Höchsttempo 42. Der Traktor ist kein Witz.', wagen: 'traktor', runden: 2, klasse: 3, start: [200, 2492], treff: [191.4, 2493.9, -1.396], ziel: [252, 270, 310], weg: [[126, 2508], [452, 2476], [518, 2560], [457, 2818], [309, 2723], [120, 2531]] },
  luenette: { name: 'Reformator-Runde', art: 'Rundkurs', wo: 'An der Lünette', text: 'Im Reformator 1517 direkt vor der Garage los, Breitscheidstraße runter, über den Teucheler Weg und die Berliner Straße zurück. Bremsen nicht vergessen.', wagen: 'reformator', runden: 1, klasse: 3, start: [18, -914], treff: [18.4, -923.6, -2.980], ziel: [165, 188, 230], weg: [[40, -867], [193, -718], [162, -680], [-170, -454], [-280, -766], [-443, -1080], [-545, -1403], [-108, -1570], [601, -1540], [580, -1703], [601, -1377], [196, -997], [9, -983]] },
  luft: { name: 'Düsenring', art: 'Luftrennen', wo: 'Düsenhof östlich der Stadt', text: 'Mit der F-17 von der Startbahn hoch und durch 14 Ringe: Elbe, Piesteritz, Altstadt und zurück. Ein verpasster Ring kostet 3 Sekunden.', wagen: 'f17', flug: true, treff: [3827.8, 1743.6, 1.082], ziel: [108, 125, 155], bahn: [[3861.2, 1731.9, 3.7], [3336.7, 1453.1, 3.7], [2983.5, 1265.3, 16]], tore: [[2277.2, 889.7, 75], [560, 1010, 72], [-330, 950, 48], [-1240, 430, 60], [-2060, 300, 60], [-3000, -250, 115], [-3150, -1350, 130], [-2150, -2000, 120], [-800, -950, 95], [-20, -120, 112], [930, -900, 85], [2200, -1050, 90], [3250, -100, 80], [3425, 1500, 38]] },
};
/** Was es im Spiel zu fahren gibt. Mit ?strecken=alle auch die, an denen noch gebaut wird */
const FERTIG = Object.keys(STRECKEN);
export const NAMEN = typeof location !== 'undefined' && new URLSearchParams(location.search).get('strecken') === 'alle' ? Object.keys(STRECKEN) : FERTIG;
const DS = 4;
/** Prüfzahl über alle Strecken: Nur wer dieselbe hat, fährt dieselben Wege (rennen.js) */
export const FASSUNG = [...'2' + JSON.stringify(STRECKEN)].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

/** kürzester Weg über das Straßennetz durch alle Wegpunkte, ohne Rücksicht auf Einbahnstraßen */
function linie(R, D) {
  const ok = (e) => e.c <= (D.klasse ?? 6) && (!e.tu || e.len < 30 /* Unterführung */), knoten = ([x, z]) => { let b = -1, m = 1e9; for (let i = 0; i < R.adj.length; i++) { if (!R.adj[i].some((q) => ok(q.e))) continue; const n = R.node(i), d = hypot(n.x - x, n.z - z); if (d < m) { m = d; b = i; } } return m < 120 ? b : -1; };
  const N = D.weg.map(knoten), out = []; if (N.includes(-1)) return null;
  for (let i = 0; i < N.length - (D.runden ? 0 : 1); i++) {
    const A = N[i], B = N[(i + 1) % N.length], g = new Map([[A, 0]]), von = new Map(), offen = [[0, A]]; let da = A === B;
    while (offen.length && !da) { let k = 0; for (let j = 1; j < offen.length; j++) if (offen[j][0] < offen[k][0]) k = j; const [c, u] = offen.splice(k, 1)[0]; if (u === B) { da = true; break; } if (c > g.get(u) || c > 9000) continue; for (const l of R.adj[u]) { if (!ok(l.e)) continue; const n = c + l.e.len * (l.e.c >= 6 ? 2 : 1); if (n < (g.get(l.to) ?? 1e9)) { g.set(l.to, n); von.set(l.to, { l, u }); offen.push([n, l.to]); } } }
    if (!da) return null; const seg = []; for (let k = B; k !== A;) { const { l, u } = von.get(k); seg.unshift(l); k = u; }
    for (const { e, dir } of seg) for (let k = 0; k < e.p.length; k += 2) { const j = dir > 0 ? k : e.p.length - 2 - k, x = e.p[j], z = e.p[j + 1], q = out.at(-1); if (!q || hypot(q[0] - x, q[1] - z) > .3) out.push([x, z]); }
  }
  return out;
}
/** gleichmäßig im Abstand von etwa DS abtasten */
function takt(p, rund) {
  const L = [0], P = rund ? [...p, p[0]] : p; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const len = L.at(-1), m = round(len / DS), n = rund ? m : m + 1, o = [];
  for (let k = 0, i = 0; k < n; k++) { const s = min(len, k * len / m); while (i < P.length - 2 && L[i + 1] <= s) i++; const t = (s - L[i]) / (L[i + 1] - L[i] || 1); o.push([P[i][0] + (P[i + 1][0] - P[i][0]) * t, P[i][1] + (P[i + 1][1] - P[i][1]) * t]); } return { o, len };
}
function weich(p, rund, sigma) { const r = ceil(sigma * 3), n = p.length, w = Array.from({ length: r * 2 + 1 }, (_, i) => exp(-((i - r) ** 2) / 2 / sigma / sigma)); return p.map((_, i) => { let x = 0, z = 0, g = 0; for (let j = -r; j <= r; j++) { const k = rund ? (i + j + n * 9) % n : max(0, min(n - 1, i + j)), v = w[j + r]; x += p[k][0] * v; z += p[k][1] * v; g += v; } return [x / g, z / g]; }); }

export class Strecke {
  constructor(world, id) {
    const D = this.D = STRECKEN[id]; this.id = id; if (D.flug) return this._flug(D); const rund = this.rund = !!D.runden, roh = linie(world.roads, D); if (!roh) throw new Error('Strecke ' + id + ': kein Weg'); let { o } = takt(roh, rund); o = weich(o, rund, 1.4); const q = takt(o, rund); let p = q.o;
    if (rund && D.start) { let b = 0, m = 1e9; p.forEach(([x, z], i) => { const d = hypot(x - D.start[0], z - D.start[1]); if (d < m) { m = d; b = i; } }); p = [...p.slice(b), ...p.slice(0, b)]; }
    const n = this.n = p.length; this.len = q.len; this.ds = rund ? q.len / n : q.len / (n - 1); this.x = Float32Array.from(p, (a) => a[0]); this.z = Float32Array.from(p, (a) => a[1]);
    this.h = Float32Array.from(p, (_, i) => { const a = rund ? p[(i + n - 1) % n] : p[max(0, i - 1)], b = rund ? p[(i + 1) % n] : p[min(n - 1, i + 1)]; return atan2(-(b[0] - a[0]), -(b[1] - a[1])); }); this.runden = D.runden ?? 1; this.auslauf = rund ? 0 : 60; this.anlauf = rund ? 0 : 24; this.ganz = rund ? q.len * D.runden : q.len - this.auslauf - this.anlauf;
  }
  _flug(D) {
    const { o, len } = bahn([...D.bahn, ...D.tore, (([x, z, y], [a, b]) => { const l = hypot(x - a, z - b); return [x + (x - a) / l * 60, z + (z - b) / l * 60, y]; })(D.tore.at(-1), D.tore.at(-2))], DS), n = this.n = o.length; this.rund = false; this.flug = true; this.len = len; this.ds = len / (n - 1); this.x = Float32Array.from(o, (a) => a[0]); this.z = Float32Array.from(o, (a) => a[1]); this.y = Float32Array.from(o, (a) => a[2]);
    this.h = Float32Array.from(o, (_, i) => { const a = o[max(0, i - 1)], b = o[min(n - 1, i + 1)]; return atan2(-(b[0] - a[0]), -(b[1] - a[1])); }); this.runden = 1; this.auslauf = 60; this.anlauf = 24; this.ganz = len - 84; let k = 0; this.tore = D.tore.map(([x, z, y]) => { let b = k, m = 1e9; for (let i = k; i < n; i++) { const d = hypot(this.x[i] - x, this.z[i] - z); if (d < m) { m = d; b = i; } } k = b; return { x, z, y, h: this.h[b], s: b * this.ds - this.anlauf }; }); this.tore.at(-1).s = this.ganz;
  }
  /** Höhe der Flugbahn */
  hoehe(s) { const u = max(0, min(this.n - 1.001, (s + this.anlauf) / this.ds)), i = floor(u); return this.y[i] + (this.y[i + 1] - this.y[i]) * (u - i); }
  /** Weltpunkt bei s Metern, d Meter nach rechts */
  punkt(s, d = 0) { const { n, ds } = this, u = (s + this.anlauf) / ds, f = floor(u), t = u - f, i = this.rund ? ((f % n) + n) % n : max(0, min(n - 2, f)), j = this.rund ? (i + 1) % n : i + 1, h = this.h[i] + wrap(this.h[j] - this.h[i]) * t; return { x: this.x[i] + (this.x[j] - this.x[i]) * t + cos(h) * d, z: this.z[i] + (this.z[j] - this.z[i]) * t - sin(h) * d, h }; }
  /** nächste Stelle zu (x, z), gesucht nur zwischen s − zurück und s + vor: Abkürzen bringt nichts. -> { s, ab } */
  nah(x, z, s, zurueck = 60, vor = 70) { let b = s, m = 1e9; for (let q = s - zurueck; q <= s + vor; q += this.ds) { const p = this.punkt(q), d = hypot(p.x - x, p.z - z); if (d < m) { m = d; b = q; } } const p = this.punkt(b); return { s: b + -sin(p.h) * (x - p.x) + -cos(p.h) * (z - p.z), ab: m }; }
  /** Kurven: [{ s, wie (rad, + = links) }] für die Pfeiltafeln */
  kurven() { const L = [], N = this.rund ? this.n : this.n - 1; for (let i = 0; i < N; i += 2) { const s = i * this.ds - this.anlauf, w = wrap(this.punkt(s + 16).h - this.punkt(s - 16).h); if (Math.abs(w) < .55) continue; const a = L.at(-1); if (a && s - a.e < 14 && Math.sign(a.wie) === Math.sign(w)) { a.e = s; if (Math.abs(w) > Math.abs(a.wie)) { a.wie = w; a.s = s; } } else L.push({ s, e: s, wie: w }); } return L; }
}
