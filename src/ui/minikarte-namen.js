// Orientierung auf der Minikarte: Straßennamen entlang der Straßen, bekannte Gebäude als Holzschnitt mit Namen, die nächsten außerhalb als Zeichen am Rand. Benutzt von ui.js (Minikarte, Ortstafel).
//   waehle(p, R, zahl) sucht aus, was gezeigt wird (alle .4 s genügt); male(g, …) zeichnet jedes Bild; nah(p) -> {name, d, x, z} nächstes bekanntes Gebäude
import { ORTE } from './map-orte.js';
import { bild } from './map-zeichen.js';
const hyp = Math.hypot, PI = Math.PI, kurz = (s) => s.replace(/(\p{L}{3})straße$/u, '$1str.').replace(/ Straße$/, ' Str.').replace(/^Lutherstadt /, ''), tafel = (o) => o.kurz ?? o.name;

export class Namen {
  constructor(ctx) { this.ctx = ctx; this.strassen = []; this.orte = []; this.rand = []; this.alt = new Map(); this.breite = new Map(); }
  /** alle 18 m ein möglicher Platz für einen Namen: x, z, Richtung, Nummer des Namens, Rang (1 Hauptstraße … 9 Weg) */
  proben() {
    const R = this.ctx.world?.roads; if (!R?.edges) return null; const L = []; for (const e of R.edges) if (e.n >= 0 && !e.tu && e.c > 0 && e.len > 12) for (let s = Math.min(9, e.len / 2); s < e.len; s += 18) { const q = R.at(e, s); L.push(q.x, q.z, q.heading, e.n, e.c); }
    return this.P = Float32Array.from(L);
  }
  waehle(p, R, zahl) {
    const P = this.P ?? this.proben(), W = this.ctx.world; if (!P) return; const best = new Map(), hier = W.roads.nearest(p.x, p.z, 30, (e) => e.n >= 0)?.edge.n ?? -1;
    for (let i = 0; i < P.length; i += 5) { const dx = P[i] - p.x, dz = P[i + 1] - p.z; if (dx > R || dx < -R || dz > R || dz < -R) continue; const d = hyp(dx, dz) / R; if (d > .8 || d < .2) continue; const n = P[i + 3], a = this.alt.get(n); let w = Math.abs(d - .48) + (P[i + 4] > 6 ? .12 : 0); if (a && hyp(P[i] - a.x, P[i + 1] - a.z) < 1) w -= .3; /* einmal gewählte Stelle bleibt */ const b = best.get(n); if (!b || w < b.w) best.set(n, { n, w, x: P[i], z: P[i + 1], h: P[i + 2], c: P[i + 4], text: kurz(W.roads.names[n]) }); }
    this.strassen = [...best.values()].sort((a, b) => (b.n === hier) - (a.n === hier) || (this.alt.has(b.n) ? .15 : 0) - (this.alt.has(a.n) ? .15 : 0) + a.w - b.w + (a.c - b.c) * .02).slice(0, zahl * 2); this.zahl = zahl;
    const O = ORTE.map((o) => ({ o, d: hyp(o.x - p.x, o.z - p.z) })).sort((a, b) => a.d - b.d); this.orte = O.filter((q) => q.d < R * .92).sort((a, b) => a.o.rang - b.o.rang || a.d - b.d).slice(0, 6).map((q) => q.o); this.rand = O.filter((q) => q.d >= R * .92 && q.d < 1600 && q.o.rang <= 2).slice(0, 2).map((q) => q.o);
  }
  /** auf(x, z) -> Punkt auf dem Blatt, n Blattbreite, rot Kartendrehung, e Gerätepixel je Punkt, gross: Schriftgröße */
  male(g, { auf, n, rot, e, gross }) {
    const M = n / 2, frei = [[M, M, 13 * e]], passt = (x, y, r) => frei.every((q) => hyp(q[0] - x, q[1] - y) > q[2] + r), innen = (x, y) => hyp(x - M, y - M), gr = Math.round(gross * 2.15 * e); g.save(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const text = (s, x, y, dreh, px, farbe) => { g.save(); g.translate(x, y); if (dreh) g.rotate(dreh); g.font = `800 ${px}px "Avenir Next", "Segoe UI", system-ui, sans-serif`; g.lineWidth = px * .34; g.strokeStyle = '#fbf4e2'; g.strokeText(s, 0, 0); g.fillStyle = farbe; g.fillText(s, 0, 0); g.restore(); }, weit = (s, px) => { const k = s + px; let b = this.breite.get(k); if (b == null) { g.font = `800 ${px}px "Avenir Next", "Segoe UI", system-ui, sans-serif`; b = g.measureText(s).width; if (this.breite.size > 300) this.breite.clear(); this.breite.set(k, b); } return b; };
    // Gebäude: Zeichen, darunter der Name, solange Platz ist
    for (const o of this.orte) { const [x, y] = auf(o.x, o.z), l = innen(x, y); if (l > M - gr * .55 || !passt(x, y, gr * .3)) continue; const i = bild({ art: 'wahr', bild: o.bild }, gr); if (i) g.drawImage(i, x - gr / 2, y - gr / 2); frei.push([x, y, gr * .52]); const s = tafel(o), px = gross * .96 * e, b = weit(s, px), Y = y + gr * .5 + px * .55; if (hyp(Math.abs(x - M) + b / 2, Y - M) < M - 3 * e && passt(x, Y, px * .4) && passt(x - b * .35, Y, px * .4) && passt(x + b * .35, Y, px * .4)) { text(s, x, Y, 0, px, '#8f2a1f'); for (const k of [-.36, 0, .36]) frei.push([x + b * k, Y, px * .75]); } }
    for (const o of this.rand) { let [x, y] = auf(o.x, o.z); const l = innen(x, y) || 1, r = M - gr * .42; x = M + (x - M) / l * r; y = M + (y - M) / l * r; if (!passt(x, y, gr * .35)) continue; const i = bild({ art: 'wahr', bild: o.bild }, Math.round(gr * .8)); if (i) g.drawImage(i, x - gr * .4, y - gr * .4); frei.push([x, y, gr * .45]); }
    // Straßen: Schrift folgt der Straße und steht nie auf dem Kopf
    let z = 0; this.neu ??= new Map(); this.neu.clear(); for (const s of this.strassen) { if (z >= this.zahl) break; const [x, y] = auf(s.x, s.z), px = gross * e, b = weit(s.text, px); let a = -(s.h - rot) + PI / 2; a -= PI * Math.round(a / PI); const c = Math.cos(a) * b / 2, q = Math.sin(a) * b / 2; if (hyp(x + c - M, y + q - M) > M - 4 * e || hyp(x - c - M, y - q - M) > M - 4 * e) continue; let ok = true; for (const k of [-1, -.5, 0, .5, 1]) if (!passt(x + c * k, y + q * k, px * .5)) { ok = false; break; } if (!ok) continue; text(s.text, x, y, a, px, '#14110f'); for (const k of [-1, -.5, 0, .5, 1]) frei.push([x + c * k, y + q * k, px * .8]); this.neu.set(s.n, s); z++; }
    [this.alt, this.neu] = [this.neu, this.alt]; g.restore();
  }
  nah(p) { let b = null, m = 1e9; for (const o of ORTE) { const d = hyp(o.x - p.x, o.z - p.z), w = d * (1 + o.rang * .12); if (w < m) { m = w; b = { o, d }; } } return b && { name: tafel(b.o), d: b.d, r: b.o.r, x: b.o.x, z: b.o.z }; }
}
