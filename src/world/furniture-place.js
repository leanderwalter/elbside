// Wo steht was? Plant je 64-m-Zelle alle Stadtmöbel aus Orten (poi.json), Straßennetz und Häusern. Alles aus festem Zufall, also immer gleich. plan() ist ein Generator (gibt Zeit ab).
import { pip } from './world.js';
import { hash } from './furniture-kit.js';
import { TYPEN } from './furniture-models.js';
import { unten, rand, ragt, rausschieben, tuerNah, hausNah, stammNah, einfahrten } from './furniture-frei.js';
export const ZELLE = 64;
export const zk = (i, j) => (i + 512) * 1024 + j + 512;
/** Abstand vom Rand: Laternen, Möbel neben Wegen, Zaunfelder. In OHNE_HAUS [x, z, r] hat das Wahrzeichen eigene Wartehallen */
const LAMPE = rand(.25, .25), DAZU = rand(0, .1), NEBEN = rand(.35, .43, .35), ZAUN = rand(.3, .4, .1), OHNE_HAUS = [[1254, -243, 42]]; // Busbahnhof (landmarks/lib-osten-zelt.js)
/** Plätze fürs Wartehaus: [Meter entlang, Meter hinter dem Bord], das nächste zuerst */
const HAUSPLATZ = [0, 2.4, -2.4, 5, -5].flatMap((u) => [2, 2.6, 3.4, 4.2, 5, 5.8, 6.6].map((o) => [u, o])).sort((a, b) => Math.abs(a[0]) * .6 + Math.abs(a[1] - 2.6) - Math.abs(b[0]) * .6 - Math.abs(b[1] - 2.6));
/** Standfläche [quer, längs] einer Vorlage */
const flaeche = (t) => { if (FLAECHE[t]) return FLAECHE[t]; const q = TYPEN[t]?.fest ?? TYPEN[t]?.stoss; return q ? q.r ? [q.r * 2, q.r * 2] : [q.w, q.d] : null; }, FLAECHE = { eimerPfahl: [.4, .4], buegel: [2.8, 1.8], tor: [5.2, 1.3], schranke: [1.5, .5], wartehaus: [4.3, 1.55] };
const PI = Math.PI, B = 8, bk = (x, z) => (Math.floor(x / B) + 2048) * 4096 + Math.floor(z / B) + 2048;
// gleiche Rechnung wie die Hecken in vegetation-ground.js: Grundstücke ohne Hecke bekommen hier einen Zaun
const H2 = (i, j) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export const altstadt = (x, z) => x > -440 && x < 700 && z > -250 && z < 250 + Math.max(0, x - 400) * .1 && !(x > 300 && z < -110) && !(x < -330 && z > 90);
const RAD = [[200, 72, 52], [58, 112, 138], [60, 66, 70], [98, 136, 92], [214, 170, 74], [226, 224, 214]], TONNE = [[62, 66, 68], [62, 66, 68], [52, 96, 148], [226, 186, 52], [112, 80, 52]], SCHIRM = [[176, 74, 58], [92, 124, 86], [196, 152, 72], [74, 104, 128], [150, 84, 100]], STUHL = [[176, 128, 84], [120, 140, 118], [196, 92, 70], [104, 128, 146], [214, 206, 186]], BLUMEN = [[255, 255, 255], [255, 236, 226], [244, 240, 255]], ERIKA = [[84, 122, 88], [132, 78, 104], [70, 106, 80]] /* im Winter: Tannengrün und Heide statt Blumen */;
const LITFASS = [[29, 28], [-66, -58], [156, 44], [338, 122], [-342, -14], [86, -84], [-140, -196], [1172, -88], [612, 178], [-3448, -262], [-2310, 6], [672, 92], [560, -850], [58, -486], [920, -1060]];
/** feste Tischtennisplatte auf dem Pausenhof, genau dort, wo das Minispiel seine eigene hinstellt (ORT in minigames/games/tischtennis.js) */
export const PLATTE = [406.8, -91.4];
const BUECHER = [[145, 33], [-120, -58], [-3400, -240], [900, -1040]], BAUSTELLEN = [[438, 372, 1], [190, -150, 1], [-560, -330, 0], [820, -640, 1], [-3180, -300, 1]];
/** lichte Breite der Bachrinnen (m) */
export const BACH_B = 1.0;

export class Planer {
  constructor(ctx) {
    this.ctx = ctx; this.w = ctx.world; this.belegt = new Map(); this.masken = []; this.xp = new Map(); this.orte = new Map(); this.kanten = new Map(); this.plots = new Map(); this.baeche = [];
    const put = (m, x, z, v) => { const k = zk(Math.floor(x / ZELLE), Math.floor(z / ZELLE)); m.has(k) ? m.get(k).push(v) : m.set(k, [v]); }, w = this.w;
    for (const p of w.pois()) { if (p.k === 'allotment') { this.gaerten ??= []; this.gaerten.push(p); continue; } put(this.orte, p.x, p.z, p); }
    for (const [x, z] of LITFASS) put(this.orte, x, z, { k: '_litfass', x, z }); for (const [x, z] of BUECHER) put(this.orte, x, z, { k: '_buecher', x, z }); for (const [x, z, gross] of BAUSTELLEN) put(this.orte, x, z, { k: '_bau', x, z, gross }); put(this.orte, ...PLATTE, { k: '_platten', x: PLATTE[0], z: PLATTE[1] });
    for (const e of w.roads.edges) {
      if (e.br || e.tu) continue; const p = e.p; let last = 0; for (let k = 2; k < p.length; k += 2) { const dx = p[k] - p[k - 2], dz = p[k + 1] - p[k - 1], n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 20)); for (let q = 0; q <= n; q++) { const c = zk(Math.floor((p[k - 2] + dx * q / n) / ZELLE), Math.floor((p[k - 1] + dz * q / n) / ZELLE)); if (c === last) continue; last = c; const l = this.kanten.get(c); if (!l) this.kanten.set(c, [e]); else if (!l.includes(e)) l.push(e); } }
    }
    this.put = put; this.geteilt = new Set(); for (const r of w.water?.rinnen ?? []) this._bach(r, put);
  }
  /** Grundstücke einer Straße, erst wenn man in die Nähe kommt */
  _teile(e) {
    if (this.geteilt.has(e)) return; this.geteilt.add(e); const w = this.w; if (e.c < 1 || e.c > 4 || e.len < 16) return;
    for (const side of [-1, 1]) { const sw = e.sw === 3 || e.sw === (side > 0 ? 1 : 2), off = e.w / 2 + (sw ? 2.45 : 1.15) + .5; let s = 7 + H2(e.i, side) * 4; for (let k = 0; s < e.len - 9; k++) { const L = 9 + H2(e.i * 31 + k, side + 5) * 9, on = H2(e.i * 17 + k, side + 9) < .46, gap = 2.6 + H2(e.i + k, 77) * 2, m = w.roads.at(e, Math.min(e.len, s + L / 2)); this.put(this.plots, m.x + Math.cos(m.heading) * off * side, m.z - Math.sin(m.heading) * off * side, { e, side, off, s, L: Math.min(L - gap, e.len - 8 - s), gap, k, hecke: on }); s += L; } }
  }
  /** Rischebach und Trajuhnscher Bach (water.json: rinnen): Stücke von 2 m, alle 14 m eine Granitplatte als Steg */
  _bach(r, put) {
    const p = r.p, P = []; let rest = 0; for (let k = 0; k + 5 < p.length; k += 3) { const dx = p[k + 3] - p[k], dz = p[k + 5] - p[k + 2], l = Math.hypot(dx, dz); let s = rest; for (; s < l; s += 2) P.push([p[k] + dx * s / l, p[k + 2] + dz * s / l]); rest = s - l; } P.push([p[p.length - 3], p[p.length - 1]]); if (P[0][0] < P[P.length - 1][0]) P.reverse(); // fließt nach Westen
    this.bachOrte ??= new Map(); for (let i = 0; i < P.length - 1; i++) put(this.bachOrte, (P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2, { a: P[i], b: P[i + 1], v: P[i - 1], n: P[i + 2], i, ende: i === 0 || i === P.length - 2, s: i * 2 });
  }
  /** Straßenkante, die hier quert (nicht e, keine Fortsetzung von e) */
  quert(x, z, e, r, h) { let t = 0; this.w.roads.nearest(x, z, 9, (q) => { if (t === 2 || e && (q === e || q.n === e.n && q.n >= 0)) return false; const f = q.c <= 6, d = abst(q.p, x, z); if (d > (f ? q.w / 2 + r : .9)) return false; if (h != null) { const p = q.p, m = p.length, a = Math.atan2(p[0] - p[m - 2], p[1] - p[m - 1]); if (Math.abs(Math.sin(a - h)) < .5) return false; } t = Math.max(t, f ? 2 : 1); return false; }); return t; }
  /** Was quert den Bach am Stück um (x, z) mit Richtung h? 2 Fahrbahn (Klassen 0 bis 6), 1 Fußweg, 0 nichts. Volle Wegbreite samt halber Stücklänge, Richtung am nächsten Punkt des Wegs */
  bachQuert(x, z, h) { let t = 0; this.w.roads.nearest(x, z, 12, (q) => { if (t === 2 || q.c > 9) return false; const p = q.p; let d = 1e9, a = 0; for (let k = 2; k < p.length; k += 2) { const ex = p[k] - p[k - 2], ez = p[k + 1] - p[k - 1], u = Math.max(0, Math.min(1, ((x - p[k - 2]) * ex + (z - p[k - 1]) * ez) / (ex * ex + ez * ez || 1))), e = Math.hypot(x - p[k - 2] - ex * u, z - p[k - 1] - ez * u); if (e < d) { d = e; a = Math.atan2(ex, ez); } } if (d < q.w / 2 + 1.3 && Math.abs(Math.sin(a - h)) > .5) t = Math.max(t, q.c <= 6 ? 2 : 1); return false; }); return t; }
  boden(x, z) { const h = this.w.height(x, z), r = this.ctx.roads?.height?.(x, z); return r > 0 && r < .5 ? h + r : this.w.ground(x, z, h + .2, .4).y; }
  baufeld(list) { for (const b of list) if (b.x) { const r = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < b.pts.length; i += 2) { r[0] = Math.min(r[0], b.pts[i]); r[1] = Math.min(r[1], b.pts[i + 1]); r[2] = Math.max(r[2], b.pts[i]); r[3] = Math.max(r[3], b.pts[i + 1]); } for (let i = Math.floor((r[0] - 4) / ZELLE); i <= Math.floor((r[2] + 4) / ZELLE); i++) for (let j = Math.floor((r[1] - 4) / ZELLE); j <= Math.floor((r[3] + 4) / ZELLE); j++) { const k = zk(i, j); this.xp.has(k) ? this.xp.get(k).push(b.pts) : this.xp.set(k, [b.pts]); } } }
  /** Nächster Punkt der Bachachse: [Abstand, x, z] oder null */
  bachAbst(x, z, m = 1.6) { if (!this.bachOrte) return null; let b = null; const I = Math.floor(x / ZELLE), J = Math.floor(z / ZELLE); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const { a: [ax, az], b: [cx, cz] } of this.bachOrte.get(zk(I + i, J + j)) ?? []) { const ex = cx - ax, ez = cz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))), px = ax + ex * t, pz = az + ez * t, d = Math.hypot(x - px, z - pz); if (d < m) { m = d; b = [d, px, pz]; } } return b; }
  /** Laterne neben den Bach rücken, falls sie laut Karte mittendrin steht */
  ausBach(x, z) { const q = this.bachAbst(x, z, 1.2); if (!q) return [x, z]; const [d, px, pz] = q; if (d > .05) return [px + (x - px) / d * 1.2, pz + (z - pz) / d * 1.2]; const w = this.bachAbst(x + .6, z, 2), h = w && w[0] < .3 ? [0, 1] : [1, 0]; return [px + h[0] * 1.2, pz + h[1] * 1.2]; }
  _xnah(x, z, r) { for (const p of this.xp.get(zk(Math.floor(x / ZELLE), Math.floor(z / ZELLE))) ?? []) { if (pip(p, x, z)) return true; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const ex = p[i] - p[j], ez = p[i + 1] - p[j + 1], l = ex * ex + ez * ez || 1, t = Math.max(0, Math.min(1, ((x - p[j]) * ex + (z - p[j + 1]) * ez) / l)); if (Math.hypot(x - p[j] - ex * t, z - p[j + 1] - ez * t) < r) return true; } } return false; }
  /** Ist hier Platz für etwas mit Radius r? o.gasse: freie Mitte in Fußgängerzonen (m), o.weg: darf dicht neben Wegen stehen (nie darauf), o.dicht: Nachbarmöbel egal, o.fl + o.rot: genaue Standfläche für die Wege, o.tisch: Café-Möbel, in engen Zonen nur an einer Seite */
  frei(x, z, r, o = {}) {
    const w = this.w; for (const m of this.masken) if ((m.x - x) ** 2 + (m.z - z) ** 2 < (m.r + r) ** 2) return false;
    if (!o.dicht) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const b of this.belegt.get(bk(x + i * B, z + j * B)) ?? []) if ((b[0] - x) ** 2 + (b[1] - z) ** 2 < (b[2] + r) ** 2) return false;
    let bad = false; w.roads.nearest(x, z, 14, (e) => { if (bad || unten(e)) return false; const q = abst(e.p, x, z); if (e.c <= 4 || e.c === 6 ? q < e.w / 2 + r + (o.rand ?? .15) : e.c === 5 ? q < (o.gasse ?? 2.4) + r && !(o.tisch && e.w <= 6.2 && q + e.w / 2 - r >= 2.6 && this.tischseite(e, x, z)) : q < e.w / 2 + (o.weg ? Math.min(r * .4, .3) : r * (o.tisch || o.ganz ? 1.15 : r < 1.2 ? .85 : r > 5 ? .95 : .7))) bad = true; return false; }); if (bad) return false;
    if (o.weg && o.fl && ragt(w, x, z, o.rot ?? 0, ...o.fl, DAZU)) return false; if (tuerNah(x, z, o.tisch ? 1.9 : Math.min(1.5, r * .7 + .75)) || o.fl && tuerNah(x, z, .75, o.rot ?? 0, ...o.fl) || r > .4 && (o.fl ? stammNah(this.ctx.vegetation, x, z, o.rot ?? 0, ...o.fl) : stammNah(this.ctx.vegetation, x, z, 0, 0, 0, r * .8))) return false;
    const c = w.classAt(x, z); if (c === 8 || c === 12 || w.waterLevel(x, z) != null) return false;
    if (this.bachAbst(x, z, r + .75)) return false; if (this._xnah(x, z, r + (o.haus ?? .1))) return false; const y = w.height(x, z); if (w.collideCircle(x, z, r + (o.haus ?? .1), y + .25, 1.8, .2).hit) return false;
    if (r > .5 && !o.schief) { const d = r * .8; if (Math.max(Math.abs(w.height(x + d, z) - w.height(x - d, z)), Math.abs(w.height(x, z + d) - w.height(x, z - d))) > d * .55) return false; }
    return true;
  }
  /** enge Fußgängerzone oder Passage: Tische stehen nur an der einen, je Straße festen Seite */
  tischseite(e, x, z) { const p = e.p; let m = 1e9, s = 0; for (let k = 2; k < p.length; k += 2) { const ex = p[k] - p[k - 2], ez = p[k + 1] - p[k - 1], t = Math.max(0, Math.min(1, ((x - p[k - 2]) * ex + (z - p[k - 1]) * ez) / (ex * ex + ez * ez || 1))), dx = x - p[k - 2] - ex * t, dz = z - p[k - 1] - ez * t, d = dx * dx + dz * dz; if (d < m) { m = d; s = ex * dz - ez * dx; } } return s > 0 === H2(e.i, 3) < .5; }
  /** Darf zwischen a und b ([x, y, z]) ein Zaunfeld stehen? Nicht über Wege und Gehwege, nicht vor Haustüren, nicht durch Häuser und Stämme */
  feldFrei(a, b) {
    const w = this.w, dx = b[0] - a[0], dz = b[2] - a[2], x = (a[0] + b[0]) / 2, z = (a[2] + b[2]) / 2, l = Math.hypot(dx, dz), h = Math.atan2(-dz, dx); if (tuerNah(x, z, 1.2, h, l, .1) || ragt(w, x, z, h, l, .1, ZAUN)) return false;
    for (const t of [0, .5, 1]) { const X = a[0] + dx * t, Z = a[2] + dz * t; if (this.ctx.roads?.height?.(X, Z) > 0 || this._xnah(X, Z, .2) || w.waterLevel(X, Z) != null) return false; } return !hausNah(w, x, z, h, l, .1, .15) && !stammNah(this.ctx.vegetation, x, z, h, l, .1, .1, 0);
  }
  /** Wo eine Laterne aus poi.json wirklich steht: neben Bach, Fahrbahn und Weg, 1,2 m von jeder Haustür weg. [x, z] oder null (kein Platz). Einmal gerechnet, gilt auch für die Lichtpunkte der fernen Stadt */
  lampenort(p) {
    const M = this.lampen ??= new Map(); let o = M.get(p); if (o !== undefined) return o; const q = this.ausBach(p.x, p.z); if (this.lampeGut(...q)) o = q; else o = this.lampenring(...(rausschieben(this.w, ...q, LAMPE, 3.4) ?? q), 3.6); M.set(p, o); return o;
  }
  lampeGut(x, z) { return !tuerNah(x, z, 1.2) && !ragt(this.w, x, z, 0, .02, .02, LAMPE) && !this.bachAbst(x, z, 1.1); }
  /** nächste gute Stelle für eine Laterne in Ringen um (x, z); extra(x, z) prüft weiteres */
  lampenring(x, z, max, extra) { for (let d = 0; d <= max; d += .6) for (let k = 0, n = d ? 10 : 1; k < n; k++) { const X = x + Math.cos(k / n * PI * 2) * d, Z = z + Math.sin(k / n * PI * 2) * d; if (this.lampeGut(X, Z) && !extra?.(X, Z)) return [X, Z]; } return null; }
  /** liegt (x,z) in einer freigehaltenen Fläche (furniture.frei)? */
  gesperrt(x, z, r) { for (const m of this.masken) if ((m.x - x) ** 2 + (m.z - z) ** 2 < (m.r + r) ** 2) return true; return false; }
  merke(x, z, r, zelle) { const k = bk(x, z), q = [x, z, r]; this.belegt.has(k) ? this.belegt.get(k).push(q) : this.belegt.set(k, [q]); zelle.belegt.push([k, q]); }
  vergiss(zelle) { for (const [k, q] of zelle.belegt) { const l = this.belegt.get(k), i = l?.indexOf(q) ?? -1; if (i >= 0) l.splice(i, 1); } zelle.belegt.length = 0; }
  /** freie Stelle nahe (x,z) in Ringen */
  such(x, z, r, max = 14, o) { for (let d = 0; d <= max; d += 1.6) for (let a = 0, n = d ? Math.ceil(d * 3) : 1; a < n; a++) { const X = x + Math.cos(a / n * PI * 2) * d, Z = z + Math.sin(a / n * PI * 2) * d; if (this.frei(X, Z, r, o)) return { x: X, z: Z }; } return null; }
  /** wie such, gibt zwischendurch Zeit ab (große Flächen) */
  *suchLang(x, z, r, max, o) { let c = 0; for (let d = 0; d <= max; d += 3) for (let a = 0, n = d ? Math.ceil(d * 1.6) : 1; a < n; a++) { const X = x + Math.cos(a / n * PI * 2) * d, Z = z + Math.sin(a / n * PI * 2) * d; if (this.frei(X, Z, r, o)) return { x: X, z: Z }; if (++c % 6 === 0) yield; } return null; }

  /** Plant die Zelle (i,j). Ergebnis: {stuecke, lampen, sitze, wasser, belegt} */
  *plan(i, j) {
    const Z = { i, j, x: (i + .5) * ZELLE, z: (j + .5) * ZELLE, stuecke: [], lampen: [], sitze: [], wasser: [], koerper: [], belegt: [] }, k = zk(i, j), w = this.w, R = w.roads;
    const setz = (t, x, z, rot, o = {}) => { const y = o.y ?? this.boden(x, z); const s = { t, art: o.art ?? 0, x, y, z, rot, s: o.s ?? 1, tint: o.tint, nei: o.nei, sx: o.sx, h0: o.h0 }; if (o.bach || !this.gesperrt(x, z, .2)) Z.stuecke.push(s); if (o.r) this.merke(x, z, o.r, Z); return s; };
    const wenn = (t, x, z, rot, r, o = {}) => this.frei(x, z, r, o.weg ? { ...o, rot, fl: flaeche(t) } : o) ? setz(t, x, z, rot, { r, ...o }) : null, H = (x, z, q = 0) => hash(Math.round(x * 3) + q * 17, Math.round(z * 3) - q * 5);
    const orte = this.orte.get(k) ?? []; this.wenn = wenn; this.setz = setz; this.H = H;
    for (const b of this.bachOrte?.get(k) ?? []) this._bachstueck(b, Z, setz); yield;
    // Reihenfolge = Vorrang: Laternen und Haltestellen zuerst, Zierrat zuletzt
    for (const p of orte) if (p.k === 'lamp') { const L = this.lampe(p); let q = this.lampenort(p); if (!q) continue; const zu = (x, z) => this._xnah(x, z, .25) || w.collideCircle(x, z, .22, w.height(x, z) + .3, 2, .2).hit; if (zu(...q) && !(q = this.lampenring(...q, 1.8, zu))) continue; const [x, z] = q, s = setz(L.t, x, z, L.rot, { s: L.s, r: .3 }); if (!this.gesperrt(x, z, .2)) Z.lampen.push({ x, y: s.y, z, rot: L.rot, s: L.s, t: L.t }); } yield;
    for (const p of orte) if (p.k === 'bus_stop') { this._halt(p, Z); yield; }
    for (const p of orte) { const f = this['_' + p.k]; if (f && p.k !== 'halt' && p.k !== 'bach' && p.k !== 'bus_stop' && p.k !== 'lamp') { const r = f.call(this, p, Z); if (r?.next) yield* r; yield; } } for (const p of orte) if (p.k[0] === '_') { const r = this[p.k + 'platz'](p, Z); if (r?.next) yield* r; yield; }
    if (Math.abs(Z.x + 8) < 96 && Math.abs(Z.z) < 96) { yield* this._markt(Z); }
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const e of this.kanten.get(zk(i + a, j + b)) ?? []) this._teile(e); yield;
    for (const p of this.plots.get(k) ?? []) { this._zaun(p, Z); yield; }
    for (const e of this.kanten.get(k) ?? []) { yield* this._strasse(e, Z); }
    if (this.gaerten?.some((g) => Math.abs(g.x - Z.x) < 190 && Math.abs(g.z - Z.z) < 190)) yield* this._gaerten(Z);
    if (this.masken.length) Z.sitze = Z.sitze.filter((s) => !this.gesperrt(s.x, s.z, .2)); return Z;
  }
  /** Art, Drehung und Größe einer Laterne aus poi.json (auch für die Lichtpunkte der ganzen Stadt) */
  lampe(p) { const e = this.w.roads.nearest(p.x, p.z, 26, (q) => !q.tu)?.edge, rot = p.r ?? 0; if (altstadt(p.x, p.z) && (!e || e.c >= 3 || e.s)) return { t: 'laterne', rot, s: 1 }; if (!e || e.c >= 7) return { t: 'pilz', rot, s: 1 }; if (e.c <= 2) return { t: 'mast', rot, s: 1.3 }; if (H2(e.n + 7, 3) < .3 && e.c >= 3) return { t: 'pilz', rot, s: 1.12 }; return { t: 'mast', rot, s: .92 + (e.i % 3) * .05 }; }

  _bachstueck({ a, b, v, n, i, ende, s }, Z, setz) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .2) return; const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, rot = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), ya = this.boden(...a), yb = this.boden(...b), Q = (p, q) => p && q ? this.bachQuert((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, Math.atan2(q[0] - p[0], q[1] - p[1])) : 0, q = Q(a, b), platte = q || i % 7 === 3, o = { bach: 1, y: (ya + yb) / 2, nei: (yb - ya) / L, sx: L / 2 };
    if (q === 2) { setz('bachplatte', x, z, rot, { ...o, art: 1 }); this.merke(x, z, 1.05, Z); return; } // unter der Fahrbahn verrohrt: flache Platten ohne Pfosten
    setz('bachrinne', x, z, rot, o); this.merke(x, z, 1.05, Z); Z.wasser.push({ a: [a[0], ya, a[1]], b: [b[0], yb, b[1]], s, va: v ?? a, nb: n ?? b });
    if (platte) { setz('bachplatte', x, z, rot, { ...o, art: q ? [4, 2, 3, 0][(Q(v, a) ? 0 : 1) + (Q(b, n) ? 0 : 2)] : 0 }); if (H2(i * 7, 91) < .16) setz('ente', x + .3, z - .1, i, { y: o.y + .16, bach: 1 }); return; } setz('gelaender', x, z, rot, { ...o, art: ende ? 0 : H2(i, 17) < .3 ? 1 : 0 }); const k = Z.koerper.at(-1), A = [a[0], ya, a[1]], E = [b[0], yb, b[1]]; if (k?.bach === i - 1) { k.b = E; k.bach = i; k.y1 = Math.max(k.y1, yb + .95); } else Z.koerper.push({ a: A, b: E, y0: ya - .5, y1: Math.max(ya, yb) + .95, d: 1.46, bach: i });
  }
  _bench(p, Z) { // aus der Karte, dort oft mitten im Weg eingetragen: an den Rand rücken
    const alt = altstadt(p.x, p.z), rot = p.r ?? 0, neben = rausschieben(this.w, p.x, p.z, NEBEN, 2.6), quer = rausschieben(this.w, p.x, p.z, rand(.35, 1.05, .35), 2.6), o = [neben, quer, [p.x, p.z]].find((q) => q && !this._xnah(...q, .5) && this.frei(...q, .55, { weg: 1, rot, fl: [1.8, .65], gasse: 2.2, haus: 0, rand: -.2 })); if (!o) return; const [x, z] = o;
    this.setz(alt ? 'bankAlt' : 'bank', x, z, rot, { r: .9 }); Z.sitze.push({ x, y: this.boden(x, z), z, r: rot }); if (this.H(p.x, p.z) < .55) { const c = Math.cos(rot), s = Math.sin(rot); this.wenn(alt ? 'eimer' : 'eimerPfahl', x + c * 1.5, z - s * 1.5, rot, .3, { weg: 1, gasse: 2.2 }); } }
  _bin(p) { for (const q of [rausschieben(this.w, p.x, p.z, rand(.45, .4, .3), 2.6), [p.x, p.z]]) if (q && this.wenn(altstadt(p.x, p.z) ? 'eimer' : 'eimerPfahl', ...q, p.r ?? 0, .28, { weg: 1, gasse: 2.2 })) return; }
  _postbox(p) { const q = this.such(p.x, p.z, .4, 3, { gasse: 2, weg: 1 }); if (q) this.setz('postkasten', q.x, q.z, p.r ?? 0, { r: .5 }); }
  _hydrant(p) { if (p.t === 'underground' || p.t === 'pipe') return; this.wenn('hydrant', ...(rausschieben(this.w, p.x, p.z, rand(.5, .3), 2) ?? [p.x, p.z]), p.r ?? 0, .3, { weg: 1 }); }
  _info(p) { if (!['board', 'map', undefined].includes(p.t)) return; const q = this.such(p.x, p.z, .7, 3); if (q) this.setz('infotafel', q.x, q.z, p.r ?? 0, { r: .8 }); }
  _halt(p, Z) { // am Fahrbahnrand: Mast vorn, Wartehaus hinten
    const e = this.w.roads.nearest(p.x, p.z, 22, (q) => q.c <= 4 || q.c === 6); if (!e) return; let dx = p.x - e.x, dz = p.z - e.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d; const rot = Math.atan2(dx, dz), hw = e.edge.w / 2, tx = -dz, tz = dx, at = (u, o) => [e.x + dx * o + tx * u, e.z + dz * o + tz * u];
    // Mast am Bord; läuft dort gleich ein Rad- oder Fußweg entlang, rückt er dahinter
    mast: for (const o of [.55, .3, 1.3, 1.8, 2.3, 2.8, 3.3, 3.8, 4.4]) for (const [u, dicht] of [[2.9], [-2.9], [4.2], [2.9, 1], [-2.9, 1]]) if (this.wenn('hmast', ...at(u, hw + o), rot, .2, { weg: 1, rand: o < .5 ? -.1 : 0, dicht })) break mast;
    if (altstadt(p.x, p.z) || OHNE_HAUS.some((q) => Math.hypot(q[0] - p.x, q[1] - p.z) < q[2])) return; const V = this.ctx.vegetation, [fb, fl] = flaeche('wartehaus');
    for (const [u, o] of HAUSPLATZ) { // auf festem Boden zwischen Bord und Weg, sonst hinter dem Weg
      const [a, b] = at(u, o + hw), [ma, mb] = at(u, o + hw + .07); if (ragt(this.w, ma, mb, rot, fb, fl, rand(.1, .15)) || tuerNah(ma, mb, 1.2, rot, fb, fl) || stammNah(V, ma, mb, rot, fb, fl) || ![-1.5, 0, 1.5].every((k) => this.frei(...at(u + k, o + hw), .85, { weg: 1 }))) continue;
      this.setz('wartehaus', a, b, rot, { r: 2.3 }); Z.sitze.push({ x: a - dx * .02 - tx * .3, y: this.boden(a, b), z: b - dz * .02 - tz * .3, r: rot, halt: p.n, wz: 1 }); this.wenn('eimerPfahl', ...at(u - 2.9, o + hw), rot, .25, { weg: 1 }) ?? this.wenn('eimerPfahl', ...at(u + 2.9, o + hw), rot, .25, { weg: 1 }); return;
    }
    const [a, b] = at(-.4, hw + 2.0); if (this.wenn('bank', a, b, rot, .8, { weg: 1 })) Z.sitze.push({ x: a, y: this.boden(a, b), z: b, r: rot });
  }
  _parking(p) { if (!p.s || p.s[0] < 24) return; const f = [-Math.sin(p.r), -Math.cos(p.r)], q = this.such(p.x + f[0] * p.s[0] * .5, p.z + f[1] * p.s[0] * .5, .5, 12); if (q) this.setz('parkautomat', q.x, q.z, p.r + PI, { r: .6 }); }
  /** vor der Tür: d Meter nach vorn, u Meter nach rechts (vom Haus aus gesehen links) */
  _vor(p, u, d) { const s = Math.sin(p.r ?? 0), c = Math.cos(p.r ?? 0); return [p.x - s * d + c * u, p.z - c * d - s * u]; }
  _raeder(x, z, rot, n, o) { const s = this.wenn('buegel', x, z, rot, 1.05, o); if (!s) return; const c = Math.cos(rot), q = Math.sin(rot); for (let k = 0; k < 4; k++) for (const g of [-1, 1]) if (this.H(x + k * 3, z + g) < n) { const u = (k - 1.5) * .85 + g * .13, v = this.H(x + k, z + g * 2, 3); this.setz(v < .25 ? 'korbrad' : 'fahrrad', x + c * u, z - q * u, rot + (g > 0 ? 0 : PI) + (v - .5) * .12, { tint: RAD[v * 97 % 6 | 0] }); } }
  _shop(p) { const h = this.H(p.x, p.z); if (p.t === 'supermarket' || p.t === 'department_store') { this._raeder(...this._vor(p, 5.5, 1.9), p.r, .55); this.wenn('eimer', ...this._vor(p, -2.6, .8), p.r, .3, { haus: .02 }); return; } if (h < .34) { for (const u of [-1.25, 1.25]) this.wenn('blumen', ...this._vor(p, u, .78), 0, .5, { haus: 0, gasse: 1.9, s: .85, tint: (this.ctx.edition?.winter ? ERIKA : BLUMEN)[h * 30 % 3 | 0] }); } else if (h < .62) this.wenn('aufsteller', ...this._vor(p, 1.5, 1.35), (p.r ?? 0) + (h - .5), .34, { gasse: 1.9 }); }
  _pharmacy(p) { this._shop(p); } _hotel(p) { for (const u of [-1.4, 1.4]) this.wenn('kuebel', ...this._vor(p, u, .85), p.r ?? 0, .55, { haus: 0, gasse: 1.9, s: .85 }); }
  *_school(p) { const q = yield* this.suchLang(p.x, p.z, 1.6, 36); if (q) this._raeder(q.x, q.z, p.r ?? 0, .7); }
  _bakery(p, Z) { this._terrasse(p, Z, 2); } _pub(p, Z) { this._terrasse(p, Z, 6); } _food(p, Z) { this._terrasse(p, Z, p.t === 'fast_food' ? 3 : 7); }
  _terrasse(p, Z, max) {
    const c = this.w.classAt(p.x - Math.sin(p.r ?? 0) * 2, p.z - Math.cos(p.r ?? 0) * 2), e = this.w.roads.nearest(p.x, p.z, 12, (q) => q.c <= 6); if (!(c === 6 || c === 11) && !(e && (e.edge.c === 4 || e.edge.c === 5)) && !altstadt(p.x, p.z)) max = Math.min(max, 2);
    const h = this.H(p.x, p.z), farbe = SCHIRM[h * 5 | 0], stuhl = STUHL[h * 41 % 5 | 0]; let n = 0; this.wenn('aufsteller', ...this._vor(p, h < .5 ? 1.35 : -1.35, 1.5), (p.r ?? 0) + (h - .5) * .8, .34, { gasse: 1.8 });
    for (const d of [1.75, 4.15]) for (const u of [-2.9, 2.9, -5.3, 5.3, -7.7, 7.7]) {
      if (n >= max) return; const [x, z] = this._vor(p, u, d); if (this.w.buildingAt(...this._vor(p, u, -.5)) == null && d < 3) continue; if (!this.frei(x, z, .95, { gasse: 1.9, haus: 0, tisch: 1 })) continue; n++; this.setz('tisch', x, z, h * 6, { r: 1.0 }); if ((max > 3 || h < .4) && !this.ctx.edition?.winter) this.setz('schirm', x, z, h * 5 + n, { tint: farbe });
      const m = 2 + (this.H(x, z) * 3 | 0), a0 = this.H(x, z, 2) * 6; for (let q = 0; q < m; q++) { const a = a0 + q / m * PI * 2 + (this.H(x + q, z) - .5) * .5, R = .62 + this.H(x, z + q) * .14, X = x + Math.sin(a) * R, Zz = z + Math.cos(a) * R; this.setz('stuhl', X, Zz, a + (this.H(x + q, z, 4) - .5) * .5, { tint: stuhl }); }
    }
  }
  _playground(p, Z) {
    const S = p.s ?? [16, 14], r = p.r ?? 0, kl = Math.min(1, Math.max(.45, Math.min(S[0], S[1]) / 17)), c = Math.cos(r), s = Math.sin(r), at = (u, v) => [p.x + c * u - s * v, p.z - s * u - c * v];
    for (const [t, u, v, a, rr] of [['spielturm', 0, 0, .3, 2.6], ['schaukel', -7.2, 1.5, PI / 2, 2.5], ['sandkasten', 6.2, 3.8, .1, 2.2], ['wippe', 4.8, -4.2, .8, 1.5], ['federschwan', 1.4, 5.6, 2.4, .8], ['federschwan', -1.4, 6.0, 3.6, .8], ['kuppel', -5.6, -6.4, 0, 2.0]]) { const [x, z] = at(u * kl, v * kl); const q = this.such(x, z, rr * .85, 5, { ganz: 1 }); if (q) this.setz(t, q.x, q.z, r + a, { r: rr }); }
    for (const [u, v, a] of [[10.5, -1, -PI / 2], [-1, -9.6, 0], [3, 9.6, PI]]) { const [x, z] = at(u * Math.max(.7, kl), v * Math.max(.7, kl)); if (this.wenn('bank', x, z, r + a + PI, .9)) Z.sitze.push({ x, y: this.boden(x, z), z, r: r + a + PI }); }
  }
  _pitch(p) { if (Math.hypot(p.x + 3357, p.z + 1557) < 9 || Math.hypot(p.x + 2932, p.z + 2806) < 9) return; /* Volkspark, Reinsdorf: landmarks/sportplaetze.js */ if (!p.s || p.s[0] < 15 || p.t && !/soccer|multi|^$/.test(p.t)) return; const L = p.s[0] / 2 - Math.min(3, p.s[0] * .06), s = p.s[0] > 85 ? 1.42 : p.s[0] > 38 ? 1 : .62, f = [-Math.sin(p.r), -Math.cos(p.r)]; for (const g of [1, -1]) { const x = p.x + f[0] * L * g, z = p.z + f[1] * L * g; if (this.frei(x, z, 1.4, { weg: 1, dicht: 1, rot: p.r, fl: [5.2 * s, 1.3 * s] })) this.setz('tor', x, z, g > 0 ? p.r + PI : p.r, { r: 2, s }); } }
  _pitch_basketball(p) { const S = p.s ?? [15, 14], f = [-Math.sin(p.r ?? 0), -Math.cos(p.r ?? 0)]; for (const g of [1, -1]) this.wenn('korb', p.x + f[0] * (S[0] / 2 - 1) * g, p.z + f[1] * (S[0] / 2 - 1) * g, g > 0 ? p.r + PI : p.r, .8, { weg: 1 }); }
  _pitch_tennis(p) { if (Math.abs(p.x + 3017) < 40 && Math.abs(p.z + 1205) < 60) return; /* Tennis-Club: landmarks/tennisplatz.js */ const S = p.s ?? [36, 18], n = Math.max(1, Math.min(3, Math.floor(S[1] / 16.5))), c = Math.cos(p.r), s = Math.sin(p.r); for (let k = 0; k < n; k++) { const u = (k - (n - 1) / 2) * 17; if (S[0] > 20) this.setz('tennisnetz', p.x + c * u, p.z - s * u, p.r, { r: 3, s: Math.min(1, S[1] / n / 13.5) }); } }
  _table_tennis(p) { for (const u of [0, 5.4]) { const [x, z] = [p.x + Math.cos(p.r ?? 0) * u, p.z - Math.sin(p.r ?? 0) * u]; this.wenn('tischtennis', x, z, p.r ?? 0, 1.5, { weg: 1 }); } }
  _litfassplatz(p) { const q = this.such(p.x, p.z, 1.15, 18, { gasse: 3.2 }); if (q) this.setz('litfass', q.x, q.z, this.H(p.x, p.z) * 6, { r: 1.3, art: Math.abs(Math.round(p.x)) % 2 }); }
  _plattenplatz(p) { this.setz('tischtennis', p.x, p.z, -.556 + PI / 2, { r: 1.7 }); }
  _buecherplatz(p) { const q = this.such(p.x, p.z, .95, 16, { gasse: 3.2 }); if (q) this.setz('buecherzelle', q.x, q.z, this.H(p.x, p.z) * 6, { r: 1.1 }); }
  *_bauplatz(p) { // kleine Baustelle: Bagger, Sand, Rohre, stilles Örtchen, Bauzaun ringsum
    let R = 8.5, q = yield* this.suchLang(p.x, p.z, R, 40, { schief: 1 }); if (!q) { R = 6; q = yield* this.suchLang(p.x, p.z, R, 40, { schief: 1 }); } if (!q) return; const a = this.H(p.x, p.z) * 3, at = (u, v) => [q.x + Math.cos(a) * u * R / 8.5 + Math.sin(a) * v * R / 8.5, q.z - Math.sin(a) * u * R / 8.5 + Math.cos(a) * v * R / 8.5], D = { r: .4 };
    this.setz('minibagger', ...at(-1.2, .5), a + .7, D); this.setz('sandhaufen', ...at(3.4, 2.4), a, D); this.setz('rohre', ...at(-4.6, -2.8), a + 1.2, D); if (R > 7) this.setz('dixi', ...at(4.6, -3.6), a + 2.4, D); this.setz('bauschild', ...at(0, -5.4), a, D);
    for (const [u, v] of [[-3.4, 3.8], [-1.8, 4.5], [.2, 4.6], [2, -1.2], [-3.9, 1.6]]) this.setz('kegel', ...at(u, v), u, { r: .2 }); const n = 13, r = 7; for (let k = 0; k < n; k++) { if (k === 4) continue; const w = k / n * PI * 2; this.setz('bauzaun', ...at(Math.sin(w) * r, Math.cos(w) * r), a + w, {}); } this.setz('schranke', ...at(Math.sin(4 / n * PI * 2) * r, Math.cos(4 / n * PI * 2) * r), a + 4 / n * PI * 2, {}); this.merke(q.x, q.z, R + .5, { belegt: [] });
  }
  *_markt(Z) { // Reihen parallel zur Südseite, einander zugewandt; Denkmäler und Rathausfront bleiben frei
    const a = -.187, c = Math.cos(a), s = Math.sin(a); let n = 0; for (const [v, rot] of [[-8.6, a], [-14.4, a + PI], [-20.6, a], [-26.4, a + PI]]) for (let k = 0; k < 14; k++) { const u = -46 + k * 4.6 + (v < -18 ? 2 : 0), x = 0 + c * u + s * v * 1, z = 27.2 - s * u + c * v; n++; if (Math.floor(x / ZELLE) !== Z.i || Math.floor(z / ZELLE) !== Z.j || H2(n, 5) < .4) continue; if (this.w.pois().some((p) => (p.k === 'monument' || p.k === 'fountain') && Math.hypot(p.x - x, p.z - z) < 5.4)) continue; if (this.frei(x, z, 1.75, { gasse: 4.6, weg: 1, haus: .6 })) this.setz('marktstand', x, z, rot + (H2(n, 9) - .5) * .06, { r: 1.9, art: H2(n, 2) * 4 | 0 }); yield; }
  }
  _zaun({ e, side, off, s, L, gap, k, hecke }, Z) {
    const R = this.w.roads, h = H2(e.i * 13 + k, side + 40), w = this.w, m0 = R.at(e, s + L / 2), nx = Math.cos(m0.heading) * side, nz = -Math.sin(m0.heading) * side, haus = w.raycast({ x: m0.x + nx * off, y: w.height(m0.x + nx * off, m0.z + nz * off) + 1.4, z: m0.z + nz * off }, { x: nx, y: 0, z: nz }, 26, { noTerrain: 1 }), cl = w.classAt(m0.x + nx * (off + 1), m0.z + nz * (off + 1));
    if (cl === 3 && haus?.collider?.kind === 'building' && haus.dist > 1.6) { // Einfahrt: Tonnen am Gartentor
      if (h < .5) { const q = R.at(e, s + L + gap * .25), X = q.x + Math.cos(q.heading) * side * (off + .5), Y = q.z - Math.sin(q.heading) * side * (off + .5), rot = q.heading + (side > 0 ? PI / 2 : -PI / 2), n = 1 + (h * 40 % 3 | 0); for (let i = 0; i < n; i++) { const u = i * .68, x = X - Math.sin(q.heading) * u, z = Y - Math.cos(q.heading) * u; this.wenn('muelltonne', x, z, rot + (this.H(x, z) - .5) * .3, .3, { tint: TONNE[(h * 91 + i * 2 | 0) % 5] }); } }
      if (h > .95) { const q = R.at(e, s + L * .5), x = q.x + nx * (off + 2.4), z = q.z + nz * (off + 2.4); this.wenn('zwerg', x, z, m0.heading + (side > 0 ? PI / 2 : -PI / 2), .25, { tint: [[74, 112, 150], [120, 146, 84], [196, 150, 60]][h * 100 % 3 | 0] }); }
    }
    if (hecke || cl !== 3 || L < 3.6 || H2(e.i + k * 3, side + 21) < .2 || !(haus?.dist > 2.2)) return; const stil = ['zaunLatte', 'zaunMatte', 'zaunMauer', 'zaunJaeger', 'zaunLatte'][H2(Math.round(haus.x), Math.round(haus.z)) * 5 | 0], hell = H2(Math.round(haus.z), 3), T = stil === 'zaunMatte' ? hell < .5 ? [70, 78, 82] : [74, 104, 82] : stil === 'zaunMauer' ? [[226, 216, 196], [206, 196, 180], [178, 112, 88]][hell * 3 | 0] : hell < .3 ? [238, 234, 222] : hell < .75 ? [168, 122, 80] : [122, 96, 74];
    const n = Math.max(1, Math.round(L / 2.4)), P = []; for (let i = 0; i <= n; i++) { const q = R.at(e, s + L * i / n), x = q.x + Math.cos(q.heading) * side * off, z = q.z - Math.sin(q.heading) * side * off; P.push([x, w.height(x, z), z]); }
    const tor = n > 3 ? (h * 10 % n) | 0 : -1, ein = einfahrten(w, { e, side, off, s, L }); let lauf = null; for (let i = 0; i < n; i++) { const a = P[i], b = P[i + 1], x = (a[0] + b[0]) / 2, z = (a[2] + b[2]) / 2, l = Math.hypot(b[0] - a[0], b[2] - a[2]); if (i === tor || l < .5 || ein.some(([u, v]) => s + L * (i + 1) / n > u && s + L * i / n < v) || !this.feldFrei(a, b) || !this.frei(x, z, .5, { schief: 1, haus: .2, rand: .25 }) || !this.frei(b[0], b[2], .2, { schief: 1, dicht: 1 }) || this.quert(x, z, e, 1.4) === 2) { lauf = null; continue; }
      this.setz(stil, x, z, Math.atan2(-(b[2] - a[2]), b[0] - a[0]), { y: (a[1] + b[1]) / 2, nei: (b[1] - a[1]) / l, sx: l / 2.4, tint: T }); if (lauf) { lauf.b = b; lauf.y1 = Math.max(lauf.y1, b[1] + 1.2); } else Z.koerper.push(lauf = { linie: 1, a, b, y0: Math.min(a[1], b[1]) - .5, y1: Math.max(a[1], b[1]) + 1.1 }); }
  }
  *_strasse(e, Z) {
    const w = this.w, R = w.roads, inZ = (x, z) => Math.floor(x / ZELLE) === Z.i && Math.floor(z / ZELLE) === Z.j, name = R.name(e);
    if (e.c === 5) { // Fußgängerzone: Bänke, Kübel, Räder am Rand
      for (let s = 5 + H2(e.i, 1) * 5, k = 0; s < e.len - 3; s += 7.5, k++) { const q = R.at(e, s), side = (Math.floor(s / 7.5) + e.i) % 2 ? 1 : -1, nx = Math.cos(q.heading) * side, nz = -Math.sin(q.heading) * side, h = H2(e.i * 7 + k, 11), o = 3.25 + H2(k, e.i) * .3, x = q.x + nx * o, z = q.z + nz * o; if (!inZ(x, z)) continue; const rot = q.heading + (side > 0 ? PI / 2 : -PI / 2), F = { gasse: 2.2 };
        if (h < .26) { if (this.wenn('bankAlt', x, z, rot, .85, F)) { Z.sitze.push({ x, y: this.boden(x, z), z, r: rot }); this.wenn('eimer', x + Math.sin(q.heading) * 1.5, z + Math.cos(q.heading) * 1.5, rot, .3, F); } } else if (h < .5) this.wenn('blumen', x, z, h * 9, .55, { ...F, tint: (this.ctx.edition?.winter ? ERIKA : BLUMEN)[k % 3] }); else if (h < .66) this.wenn('kuebel', x, z, rot, .6, F); else if (h < .76) this._raeder(x, z, rot, .6, { ...F, gasse: 1.9 }); yield; }
      for (const [s, node] of [[1.6, e.a], [e.len - 1.6, e.b]]) { if (e.len < 6 || !R.adj[node].some((a) => a.e.c <= 4)) continue; const q = R.at(e, s), t = s < 3 ? 1 : -1, qq = R.at(e, s + t * 2.4); for (const u of [-3.9, -2.5, 2.5, 3.9]) { const x = qq.x + Math.cos(q.heading) * u, z = qq.z - Math.sin(q.heading) * u; if (inZ(x, z)) this.wenn('poller', x, z, 0, .14, { gasse: 2 }); } }
      if (/^Collegienstraße/.test(name)) for (let s = 6 + e.len % 13 / 2; s < e.len - 1; s += 13) { const q = R.at(e, s); if (inZ(q.x, q.z)) this._girlande(q, Z); yield; }
      return;
    }
    if (e.c >= 2 && e.c <= 4 && e.len > 30) for (let s = 14 + H2(e.i, 2) * 40; s < e.len - 10; s += 90) { const side = H2(e.i, s | 0) < .5 ? 1 : -1, q = R.at(e, s), o = e.w / 2 + ((e.sw & (side > 0 ? 1 : 2)) ? 1.75 : .75), nx = Math.cos(q.heading) * side, nz = -Math.sin(q.heading) * side, x = q.x + nx * o, z = q.z + nz * o; if (!inZ(x, z)) continue; const h = H2(e.i, 77 + (s | 0)), rot = q.heading + (side > 0 ? PI / 2 : -PI / 2), cl = w.classAt(x + nx * 2, z + nz * 2); if (cl !== 3 && cl !== 6 && cl !== 10 && cl !== 11) continue; if (h < .5) this.wenn('verteiler', x, z, rot, .5, { weg: 1, rand: .1, art: h < .14 ? 1 : 0, haus: 0 }); else if (h < .56 && e.c <= 3) { for (let i = 0; i < 3; i++) this.wenn('kegel', x - Math.sin(q.heading) * (i * 1.3 - 1.3), z - Math.cos(q.heading) * (i * 1.3 - 1.3), h, .18, { weg: 1, rand: .05 }); if (w.classAt(x + nx * .9, z + nz * .9) !== 3) this.wenn('schranke', x + nx * .9, z + nz * .9, rot, .7, { weg: 1 }); } yield; }
  }
  _girlande(q, Z) { // Lichterkette von Fassade zu Fassade
    const w = this.w, nx = Math.cos(q.heading), nz = -Math.sin(q.heading), y = this.boden(q.x, q.z), hit = [-1, 1].map((g) => w.raycast({ x: q.x, y: y + 4.4, z: q.z }, { x: nx * g, y: 0, z: nz * g }, 13, { noTerrain: 1 })); if (hit.some((h) => h?.collider?.kind !== 'building')) return; const [a, b] = hit, H = Math.min(6.2, a.collider.data.h - y - .5, b.collider.data.h - y - .5); if (H < 4.2) return; const L = Math.hypot(b.x - a.x, b.z - a.z); this.setz('girlande', (a.x + b.x) / 2, (a.z + b.z) / 2, Math.atan2(-(b.z - a.z), b.x - a.x), { y: y + H, sx: L / 14, h0: y }); Z.lampen.push({ x: q.x, y, z: q.z, t: 'girlande', rot: 0, s: 1, a, b, H, L });
  }
  *_gaerten(Z) { // Lauben stehen schon als kleine Häuser im Kataster: Zäune, Beete, Tonnen und Zwerge dazu, ein paar eigene Lauben in Lücken
    const w = this.w, list = this.nahe(Z.x, Z.z, 60), g = this.gaerten.filter((p) => Math.abs(p.x - Z.x) < 190 && Math.abs(p.z - Z.z) < 190), im = (x, z) => g.some((p) => Math.hypot(p.x - x, p.z - z) < 130), S = []; for (const b of list) { if (b.x || b.k !== 7) continue; const p = b.pts; let x = 0, z = 0, A = 0, bl = 0, th = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { x += p[i]; z += p[i + 1]; A += p[j] * p[i + 1] - p[i] * p[j + 1]; const l = Math.hypot(p[i] - p[j], p[i + 1] - p[j + 1]); if (l > bl) { bl = l; th = Math.atan2(-(p[i + 1] - p[j + 1]), p[i] - p[j]); } } x /= p.length / 2; z /= p.length / 2; if (Math.abs(A) / 2 < 7 || Math.abs(A) / 2 > 62 || !im(x, z)) continue; S.push({ x, z, th, i: b.i }); }
    for (const q of S) { if (Math.floor(q.x / ZELLE) !== Z.i || Math.floor(q.z / ZELLE) !== Z.j) continue; const c = Math.cos(q.th), s = Math.sin(q.th), at = (u, v) => [q.x + c * u + s * v, q.z - s * u + c * v], h = H2(q.i, 5), mein = (x, z) => { const d = Math.hypot(q.x - x, q.z - z); return !S.some((o) => o !== q && Math.hypot(o.x - x, o.z - z) < d - .6); };
      for (const [t, u, v, r, a] of [['beet', -4.6, 4.8, 1.25, 0], ['beet', -4.6, 6.9, 1.25, 0], ['beet', 4.2, -5.4, 1.25, PI / 2], ['tonneRegen', 3.3, 2.7, .4, 0], ['zwerg', -1.6, 4.3, .25, PI], ['zwerg', 1.4, 5.1, .25, 2.6], ['bank', 2.6, 4.6, .9, PI], ['federschwan', 5.6, 5.8, .9, 1]]) { const [x, z] = at(u, v); if ((t === 'zwerg' ? H2(q.i, u * 10 | 0) < .5 : t === 'federschwan' ? h < .12 : H2(q.i, v * 10 | 0) < .72) && mein(x, z) && this.wenn(t, x, z, q.th + a, r, { tint: [[74, 112, 150], [120, 146, 84], [196, 150, 60]][q.i % 3] }) && t === 'bank') Z.sitze.push({ x, y: this.boden(x, z), z, r: q.th + PI }); }
      const T = [[168, 122, 80], [238, 234, 222], [122, 96, 74]][q.i % 3], stil = h < .5 ? 'zaunLatte' : h < .8 ? 'zaunJaeger' : 'zaunMatte', U = 8.4, V = 9.6; for (const [ax, az, bx, bz] of [[-U, V, U, V], [-U, -V, U, -V], [-U, -V, -U, V], [U, -V, U, V]]) { const n = Math.round(Math.hypot(bx - ax, bz - az) / 2.4), l = Math.hypot(bx - ax, bz - az) / n; for (let i = 0; i < n; i++) { if (i === (q.i % n) && az === V) continue; const A = at(ax + (bx - ax) * i / n, az + (bz - az) * i / n), Bb = at(ax + (bx - ax) * (i + 1) / n, az + (bz - az) * (i + 1) / n), x = (A[0] + Bb[0]) / 2, z = (A[1] + Bb[1]) / 2; if (!mein(x, z) || !this.frei(x, z, .7, { schief: 1 }) || !this.feldFrei([A[0], 0, A[1]], [Bb[0], 0, Bb[1]])) continue; const ya = w.height(...A), yb = w.height(...Bb); this.setz(stil, x, z, Math.atan2(-(Bb[1] - A[1]), Bb[0] - A[0]), { y: (ya + yb) / 2, nei: (yb - ya) / l, sx: l / 2.4, tint: T, r: .9 }); Z.koerper.push({ linie: 1, a: [A[0], ya, A[1]], b: [Bb[0], yb, Bb[1]], y0: ya - .5, y1: ya + 1.05 }); } } yield; }
    for (let k = 0; k < 5; k++) { const x = Z.x + (H2(Z.i * 9 + k, Z.j) - .5) * 60, z = Z.z + (H2(Z.i, Z.j * 9 + k) - .5) * 60; if (!im(x, z) || w.classAt(x, z) !== 3 || S.some((o) => Math.hypot(o.x - x, o.z - z) < 13) || S.every((o) => Math.hypot(o.x - x, o.z - z) > 45)) continue; if (this.frei(x, z, 3.4)) { const th = S[0]?.th ?? 0; this.setz('laube', x, z, th + (k % 4) * PI / 2, { r: 4, art: H2(k, Z.i + Z.j * 7) * 4 | 0 }); } yield; }
  }
  nahe(x, z, r) { const s = []; for (const c of this.w.near(x, z, r)) if (c.kind === 'building') s.push(c.data); return s.sort((a, b) => a.i - b.i); }
}
function abst(p, x, z) { let m = 1e9; for (let k = 2; k < p.length; k += 2) { const ex = p[k] - p[k - 2], ez = p[k + 1] - p[k - 1], l = ex * ex + ez * ez || 1, t = Math.max(0, Math.min(1, ((x - p[k - 2]) * ex + (z - p[k - 1]) * ez) / l)), d = Math.hypot(x - p[k - 2] - ex * t, z - p[k - 1] - ez * t); if (d < m) m = d; } return m; }
