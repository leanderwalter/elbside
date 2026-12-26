// Innenräume und Dächer: dort regnet und schneit es nicht, der Boden bleibt trocken, es klingt dumpfer und die Belichtung passt sich an.
// ctx.innen (ab sky.init da, also in jedem Wahrzeichen: ctx.innen?.add(...)):
//   add(form) -> remove()     form: { x, z, w, d, rot } wie ein Kasten von world.addCollider | { x, z, r } | { pts: [[x, z], ...] } (auch flach [x, z, ...]), dazu y0, y1 (Boden bis Decke)
//                             offen: true = nur ein Dach (Durchgang, Vordach, Laube): trocken, aber weder dumpf noch dunkler, die Kante läuft weich aus
//                             hall 0..1 = Nachhall des Raums (Kirche 1, Stube 0), dumpf 0..1 (wie viel vom Draußen fehlt, sonst 1), hell = Belichtung bei Tag (sonst 1.25)
//                             etage: Nummer = Geschoss eines Hauses mit mehreren Ebenen übereinander (auch ohne Angabe erkannt, wenn die Form über einer world.grube liegt): Kamera, Auswegsuche und Karte richten sich danach. ort = Text statt des Straßennamens, z. B. 'Hundertwasserschule, 1. OG'
//   stock(x, y, z)            wie raum(), aber nur solche Geschosse, und in der Deckendicke dazwischen das nächste
//   at(x, y, z) -> bool       unter irgendeinem Dach oder in einem Raum?
//   raum(x, y, z)             der geschlossene Raum an der Stelle (die Form selbst) oder null
//   decke(x, z)               höchste eingetragene Decke über (x, z), sonst -1e9: unter ihr fällt nichts
//   an 0..1                   wie sehr die Kamera gerade in einem Raum ist (weich)
//   daecher(liste) -> remove() mehrere offene Dächer als Zeilen [x, z, w, d, rot, y0, y1]
// Durchfahrten der Häuser, Brücken, Wartehäuschen, Lauben, Marktstände (nur solange Markt ist) und begehbare Dachkörper der Wahrzeichen (y0 = Unterkante, mindestens 1,9 m über dem Boden) trägt das Modul selbst ein.
// Die Shader (gfx/welt.js: weltInnen) kennen die acht nächsten Kästen. Außenwände gehören nicht mit hinein: Grenze in die Mitte der Wand legen.
import { I } from './welt.js';

const ZELLE = 24, MAX = 8, key = (i, j) => i * 65536 + j, klemm = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;

/** Vieleck in höchstens n gedrehte Rechtecke zerlegen (Streifen quer zur längsten Kante) */
export function rechtecke(P, n = 6) {
  let L = 0, c = 1, s = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz); if (l > L) { L = l; c = dx / l; s = -dz / l; } });
  const Q = P.map(([x, z]) => [x * c - z * s, x * s + z * c]), us = [...new Set(Q.map((q) => +q[0].toFixed(2)))].sort((a, b) => a - b), aus = [];
  const schnitt = (u) => { const v = []; Q.forEach((a, i) => { const b = Q[(i + 1) % Q.length]; if ((a[0] <= u) !== (b[0] <= u)) v.push(a[1] + (b[1] - a[1]) * (u - a[0]) / (b[0] - a[0])); }); return v.sort((a, b) => a - b); };
  const teile = (a, b, tief) => { const v = schnitt((a + b) / 2), l = schnitt(a + (b - a) * .08), r = schnitt(b - (b - a) * .08), krumm = l.length !== v.length || r.length !== v.length || v.some((x, i) => Math.abs(l[i] - r[i]) > .7); if (krumm && tief && b - a > 1.5) { teile(a, (a + b) / 2, tief - 1); teile((a + b) / 2, b, tief - 1); return; } for (let i = 0; i + 1 < v.length; i += 2) aus.push([a, b, v[i], v[i + 1]]); };
  for (let i = 0; i + 1 < us.length; i++) if (us[i + 1] - us[i] > .15) teile(us[i], us[i + 1], 1);
  for (let i = 0; i < aus.length; i++) for (let j = aus.length - 1; j > i; j--) { const a = aus[i], b = aus[j]; if (Math.abs(a[1] - b[0]) < .2 && Math.abs(a[2] - b[2]) < .5 && Math.abs(a[3] - b[3]) < .5) { a[1] = b[1]; a[2] = (a[2] + b[2]) / 2; a[3] = (a[3] + b[3]) / 2; aus.splice(j, 1); j = aus.length; } }
  aus.sort((a, b) => (b[1] - b[0]) * (b[3] - b[2]) - (a[1] - a[0]) * (a[3] - a[2])); return aus.slice(0, n).map(([a, b, v0, v1]) => { const u = (a + b) / 2, v = (v0 + v1) / 2; return { x: u * c + v * s, z: -u * s + v * c, c, s, a: (b - a) / 2, b: (v1 - v0) / 2 }; });
}

export const innen = {
  alle: new Set(), zellen: new Map(), an: 0, n: 0, neu: true, da: null,

  add(o) {
    const f = { y0: -100, y1: 100, ...o, teile: [] }; if (!(f.y1 > f.y0)) { console.warn('[innen] y1 muss über y0 liegen', o); return () => {}; }
    if (o.pts) { const p = Array.isArray(o.pts[0]) ? o.pts : o.pts.reduce((l, v, i) => (i & 1 ? l.at(-1).push(v) : l.push([v]), l), []); f.teile = rechtecke(p); } else if (o.r) f.teile = [{ x: o.x, z: o.z, c: 1, s: 0, a: o.r, b: 0 }];
    else f.teile = [{ x: o.x, z: o.z, c: Math.cos(o.rot ?? 0), s: Math.sin(o.rot ?? 0), a: o.w / 2, b: o.d / 2 }];
    for (const t of f.teile) { t.f = f; const e = t.b ? [Math.abs(t.a * t.c) + Math.abs(t.b * t.s), Math.abs(t.a * t.s) + Math.abs(t.b * t.c)] : [t.a, t.a]; t.k = []; for (let i = Math.floor((t.x - e[0]) / ZELLE); i <= Math.floor((t.x + e[0]) / ZELLE); i++) for (let j = Math.floor((t.z - e[1]) / ZELLE); j <= Math.floor((t.z + e[1]) / ZELLE); j++) { const k = key(i, j); if (!this.zellen.has(k)) this.zellen.set(k, []); this.zellen.get(k).push(t); t.k.push(k); } }
    this.alle.add(f); this.neu = true;
    return () => { if (!this.alle.delete(f)) return; for (const t of f.teile) for (const k of t.k) { const l = this.zellen.get(k), i = l.indexOf(t); if (i >= 0) l.splice(i, 1); } this.neu = true; };
  },
  daecher(l) { const r = l.map(([x, z, w, d, rot, y0, y1]) => this.add({ x, z, w, d, rot, y0, y1, offen: true })); return () => r.forEach((f) => f()); },
  _bei(x, z) { return this.zellen.get(key(Math.floor(x / ZELLE), Math.floor(z / ZELLE))) ?? []; },
  at(x, y, z) { for (const t of this._bei(x, z)) if (y > t.f.y0 && y < t.f.y1 && abstand(t, x, z) < 0) return true; return false; },
  raum(x, y, z) { for (const t of this._bei(x, z)) if (!t.f.offen && y > t.f.y0 && y < t.f.y1 && abstand(t, x, z) < 0) return t.f; return null; },
  stock(x, y, z) { let b = null; for (const t of this._bei(x, z)) { const f = t.f; if (f.offen || y < f.y0 - .35 || y > f.y1 + .35 || !this._geschoss(t) || abstand(t, x, z) >= 0) continue; if (y > f.y0 && y < f.y1) return f; b ??= f; } return b; },
  _geschoss(t) { const f = t.f; if (f.etage != null) return true; const W = this.ctx?.world, n = W?.gruben?.length ?? 0; if (f.gn !== n) { f.gn = n; f.gs = !!n && !!W.inGrube(t.x, t.z); } return f.gs; },
  decke(x, z) { let h = -1e9; for (const t of this._bei(x, z)) if (t.f.y1 > h && abstand(t, x, z) < 0) h = t.f.y1; return h; },

  /** Durchfahrten, Brücken, Wartehäuschen: selbst eintragen, sobald sie geladen sind */
  verbinde(ctx) {
    this.ctx = ctx; this.kacheln = new Set(); this.moebel = new Set(); this.staende = []; this.bruecken = false;
    const kachel = (list) => { if (!list || this.kacheln.has(list)) return; this.kacheln.add(list); for (const b of list) if (b.u && !b.x) for (const r of b.u.r) this.add({ pts: r, y0: Math.min(b.g - 2, b.u.y - 5), y1: b.u.y + .25, offen: true, art: 'durchfahrt' }); };
    ctx.bus.on('tile:buildings', ({ list }) => kachel(list)); for (const p of ctx.world?.tiles?.values?.() ?? []) p.then(kachel, () => {}); // die ersten Kacheln lädt die Welt vor dem Himmel
    ctx.bus.on('landmark:built', ({ id }) => { try { this._dachkoerper(ctx.landmarks?.byId?.[id]?.result?.colliders); } catch (e) { console.warn('[innen]', id, e); } });
  },
  /** Dachkörper eines fertigen Wahrzeichens: worunter man stehen kann, ist ein Dach. Räume muss das Wahrzeichen vorher selbst eintragen. */
  _dachkoerper(L) {
    const w = this.ctx.world; let n = 0; for (const c of L ?? []) { if (!c?.walkable || !c.bb || !(c.y0 > 0)) continue; const [a, b, d, e] = c.bb, x = (a + d) / 2, z = (b + e) / 2; if ((d - a) * (e - b) < 4) continue; const h = w.ground(x, z, c.y0 - .3, 0).y; if (c.y0 < h + 1.9 || c.y0 > h + 16 || this.at(x, h + 1, z)) continue;
      this.add({ ...(c.type === 'circle' ? { x: c.x, z: c.z, r: c.r } : { pts: c.pts }), y0: h - 1.5, y1: c.y0 + .12, offen: true, art: 'dachkoerper' }); n++; }
    return n;
  },
  _bruecken(edges) {
    this.bruecken = true; for (const e of edges) if (e.br && e.y) { const p = e.p, n = p.length / 2; let i = 0; while (i < n - 1) { let j = i + 1; const w = Math.atan2(p[i * 2 + 3] - p[i * 2 + 1], p[i * 2 + 2] - p[i * 2]); // fast gerade Stücke zusammenfassen
      while (j < n - 1 && Math.abs(Math.sin(Math.atan2(p[j * 2 + 3] - p[j * 2 + 1], p[j * 2 + 2] - p[j * 2]) - w)) < .02 && Math.hypot(p[j * 2] - p[i * 2], p[j * 2 + 1] - p[i * 2 + 1]) < 45) j++;
      const x0 = p[i * 2], z0 = p[i * 2 + 1], x1 = p[j * 2], z1 = p[j * 2 + 1], y = Math.min(...e.y.slice(i, j + 1)), h = this.ctx.world; if (y > Math.min(h.height(x0, z0), h.height((x0 + x1) / 2, (z0 + z1) / 2), h.height(x1, z1)) + 2.2) this.add({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: Math.hypot(x1 - x0, z1 - z0) + .4, d: e.w + 1.6, rot: Math.atan2(-(z1 - z0), x1 - x0), y0: -50, y1: y - .55, offen: true, art: 'bruecke' }); i = j; } }
  },
  _moebel(F) {
    for (const [k, z] of F) { if (this.moebel.has(k) || !z?.stuecke) continue; this.moebel.add(k); for (const s of z.stuecke) { const m = s.t === 'wartehaus' ? [4.2, 1.5, 2.38] : s.t === 'laube' ? [3.7, 3.1, 2.1] : s.t === 'marktstand' ? [3, 2.4, 2.1] : null; if (!m) continue; const o = { x: s.x, z: s.z, w: m[0] + .5, d: m[1] + .5, rot: s.rot ?? 0, y0: s.y - .5, y1: s.y + m[2], offen: true, klein: true, art: s.t }; if (s.t === 'marktstand') this.staende.push({ o, weg: null }); else this.add(o); } }
    const auf = (this.ctx.furniture?.tag ?? 1) >= .5; for (const s of this.staende) if (auf !== !!s.weg) { if (auf) s.weg = this.add(s.o); else { s.weg(); s.weg = null; } } // abends ist der Markt abgebaut
  },

  /** je Bild, nach der Kamera: Raum der Kamera, Übergang, Liste für die Shader */
  update(real) {
    const { ctx } = this, k = ctx.camera.position, frame = ctx.time.frame; if (!this.bruecken && ctx.world?.roads?.edges) this._bruecken(ctx.world.roads.edges); if (frame % 30 === 5 && ctx.furniture?.zellen instanceof Map) this._moebel(ctx.furniture.zellen);
    const r = this.da = this.raum(k.x, k.y, k.z), a = this.alt ??= { x: 1e9, y: 0, z: 0 }, weg = Math.hypot(k.x - a.x, k.y - a.y, k.z - a.z), ziel = r ? 1 : 0; if (r) this.zuletzt = r;
    if (weg > 25 || frame < 4) this.an = ziel; else this.an += klemm(ziel - this.an, -real / .7, real / 1.3); this.an = klemm(this.an); I[1] = this.an;
    if (weg < 25 && weg > 0) { a.x = k.x; a.y = k.y; a.z = k.z; } else if (weg >= 25) { a.x = k.x; a.y = k.y; a.z = k.z; this.neu = true; }
    if (this.neu || frame % 8 === 3) this._liste(k);
  },
  _liste(k) {
    this.neu = false; const M = new Set(), R = 110; for (let i = Math.floor((k.x - R) / ZELLE); i <= Math.floor((k.x + R) / ZELLE); i++) for (let j = Math.floor((k.z - R) / ZELLE); j <= Math.floor((k.z + R) / ZELLE); j++) for (const t of this.zellen.get(key(i, j)) ?? []) if (!M.has(t)) { const d = Math.max(0, abstand(t, k.x, k.z)); t.rang = d * (t.f.offen ? 1 : d > 8 ? 2.2 : 1) - Math.min(12, t.a * .3) + (t.f.klein ? 7 : 0); if (d < (t.f.klein ? 45 : R)) M.add(t); } // Räume sieht man von draußen kaum, kleine Dächer sind weniger wichtig
    let G = null; for (const t of M) { t.u = t.f.y0; t.o = t.f.y1; if (t.f.offen || !this._geschoss(t)) continue; const k = [t.x, t.z, t.a, t.b, t.c].map((v) => Math.round(v * 4)).join(), g = (G ??= new Map()).get(k); if (!g) G.set(k, t); else if (t.u < g.o + .6 && t.o > g.u - .6) { g.u = Math.min(g.u, t.u); g.o = Math.max(g.o, t.o); M.delete(t); } } // Geschosse mit gleichem Grundriss sind für die Shader ein Kasten, sonst wären die acht Plätze sofort voll
    const L = [...M].sort((p, q) => p.rang - q.rang); const grenze = Math.min(L[MAX]?.rang ?? 1e9, 50); let n = 0; // offene Dächer am Ende der Liste verblassen (Länge der Achse = Stärke), statt zu springen
    for (let i = 0; i < Math.min(MAX, L.length); i++) { const t = L[i], o = t.f.offen, e = o ? .3 : 0, g = o && (t.f.klein || L[MAX]) ? klemm((grenze - t.rang) / 3) : 1; if (g < .02) continue; I.set([t.x, t.z, t.c * g, t.s * g, (t.a - e) * (o ? -1 : 1), t.b ? Math.max(.05, t.b - e) : 0, t.u, t.o], 4 + n++ * 8); } this.n = I[0] = n; I[3] = (I[3] + 1) % 4096; // Fassung der Liste, siehe sparen() in gfx/sicht.js
  },
};
/** Abstand zum Rand, innen negativ */
function abstand(t, x, z) { const dx = x - t.x, dz = z - t.z; return t.b ? Math.max(Math.abs(dx * t.c - dz * t.s) - t.a, Math.abs(dx * t.s + dz * t.c) - t.b) : Math.hypot(dx, dz) - t.a; }
