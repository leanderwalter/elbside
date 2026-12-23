// Brücken: Überbau, Kappen, Geländer, Pfeiler, Widerlager; dazu die beiden Elbbrücken von 2000 mit ihren Bögen.
// Maße Straße (B 2): 452 m, 24,5 m breit, Felder 34,2 / 45,6 / 57 / 79,8 / 148,2 / 87,4 m von Norden, ein Mittelbogen, 34 m Stich, Hänger alle 11,4 m.
// Maße Bahn: Strebenfachwerk 88,2 / 156,8 / 88,2 m, 10,1 m hoch, Ebenen 10,86 m auseinander, ein Mittelbogen 27 m über dem Fachwerk, schräge Hänger. (Wikipedia: Elbebrücke Wittenberg, Straße und Eisenbahn)
import { Bau } from './roads-bau.js';
const BETON = '#b9b3a8', KAPPE = '#aba698', PFEILER = '#aea89d', STAHL = '#a9b2b8', BAHN = '#9aa3a6', GEL = '#5f6e74', KARMIN = '#b8323f'; // Elbbrücken: Farben nach docs/recherche/aussenviertel.md 5.2

export class Bruecken {
  constructor(bau, gl) {
    this.b = bau; this.gl = gl; this.a = []; this.koerper = []; const net = bau.net;
    net.edges.forEach((e, i) => { if (!e.br || !e.y) return; const f = net.frame(i); this.a.push({ art: 'str', i, e, c: e.c, hw: e.w / 2, gr: e.w / 2 + (e.sw & 1 ? (e.c <= 2 ? 2 : 1.7) : 0), gl: e.w / 2 + (e.sw & 2 ? (e.c <= 2 ? 2 : 1.7) : 0), len: f.len, p: (s, u) => net.punkt(f, s, u) }); });
    gl.l.forEach((f, i) => { if (f.br) this.a.push({ art: 'bahn', i, hw: 2.05, gr: 2.05, gl: 2.05, c: 1, len: f.len, p: (s, u) => { const q = gl.at(f, s, u); return [q[0], q[2], q[1] - .55]; } }); });
    // Deckraster für die Nachbarsuche
    this.r = new Map(); this.a.forEach((a, k) => { for (let s = 0; s <= a.len; s += 3) { const p = a.p(s, 0), q = Math.floor(p[0] / 16) * 65536 + Math.floor(p[1] / 16); if (!this.r.has(q)) this.r.set(q, []); this.r.get(q).push([k, p[0], p[1], p[2], s]); } });
    for (const a of this.a) this._raender(a);
    for (const a of this.a) { a.gross = a.len > 90; const m = a.p(a.len / 2, 0); a.x = m[0]; a.z = m[1]; a.elbe = a.len > 400; }
    this.elbeS = this.a.filter((a) => a.elbe && a.art === 'str' && a.c === 0); this.elbeB = this.a.filter((a) => a.elbe && a.art === 'bahn');
  }
  /** seitlich weitere Überbauten? dann Lücke schließen statt Geländer */
  _raender(a) {
    const k = this.a.indexOf(a); a.rand = {}; for (const g of [1, -1]) { const h = g > 0 ? a.gr : a.gl, w = []; for (let q = 1; q <= 5; q++) { const s = a.len * q / 6, m = a.p(s, 0); let best = null; const t = a.p(s, g * (h + 4)), cx = Math.floor(t[0] / 16), cz = Math.floor(t[1] / 16); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of this.r.get((cx + i) * 65536 + cz + j) ?? []) { if (o[0] === k) continue; const b = this.a[o[0]]; if (b.art !== a.art || Math.abs(o[3] - m[2]) > 1.6) continue; const n = a.p(s, g), dx = n[0] - m[0], dz = n[1] - m[1], ex = o[1] - m[0], ez = o[2] - m[1], quer = ex * dx + ez * dz, laengs = Math.abs(ex * -dz + ez * dx); if (laengs > 2.2 || quer < h * .5) continue; const n2 = b.p(o[4], 1), par = ((n2[0] - o[1]) * dx + (n2[1] - o[2]) * dz); const hb = par > 0 ? b.gl : b.gr, luft = quer - h - hb; if (luft < 8.5 && (!best || luft < best.luft)) best = { luft, b, frei: par > 0 ? -1 : 1 }; } if (best) w.push(best); }
      a.rand[g] = w.length >= 3 ? { luft: Math.max(0, w.reduce((s, q) => s + q.luft, 0) / w.length), b: w[0].b } : null; }
  }
  /** Netzteile: grosse Brücken einzeln, kleine je Kachel */
  kleine(T, S) { for (const a of this.a) if (!a.gross && this.b.id(a.x, a.z) === T) this.bauen(a, S); }
  grosse() { const out = [], gr = []; for (const a of this.a) if (a.gross) { const g = gr.find((q) => q.some((o) => Math.hypot(o.x - a.x, o.z - a.z) < 60)); if (g) g.push(a); else gr.push([a]); } for (const g of gr) { const S = new Bau(8192); for (const a of g) this.bauen(a, S); if (g.some((a) => a.elbe && a.art === 'str' && a.c === 0)) this.bogenStrasse(S); if (g.some((a) => a.elbe && a.art === 'bahn')) this.bogenBahn(S); out.push(S.fertig(g[0].x, g[0].z)); } return out; }

  /** Feldgrenzen einer Brücke */
  felder(a) {
    const L = a.len; if (a.elbe && a.art === 'str') { const v = [34.2, 45.6, 57, 79.8, 148.2, 87.4], o = (L - 452.2) / 2, r = []; let s = o; for (const q of v.slice(0, 5)) { s += q; r.push(s); } const nord = a.p(0, 0)[1] < a.p(L, 0)[1]; return nord ? r : r.map((q) => L - q).reverse(); }
    if (a.elbe) { const nord = a.p(0, 0)[1] < a.p(L, 0)[1], o = L - 333.2 - 5, r = []; for (let k = 1; k <= 5; k++) r.push(o * k / 5); r.push(o + 88.2, o + 245); return nord ? r : r.map((q) => L - q).reverse(); }
    const w = a.art === 'bahn' ? (L > 60 ? 24 : 15) : a.c >= 7 ? 14 : L > 90 ? 33 : 20, n = Math.max(1, Math.round(L / w)); return Array.from({ length: n - 1 }, (_, k) => L * (k + 1) / n);
  }
  bauen(a, S) {
    const b = this.b, g = b.g, L = a.len, fahr = a.c <= 6, holz = a.art === 'str' && a.c >= 7 && a.c !== 8 && a.e.s === 3, F = this.felder(a), sp = F.length ? Math.max(...[...F, L].map((s, i) => s - (F[i - 1] ?? 0))) : L;
    const dick = a.elbe ? (a.art === 'str' ? 2.9 : 1.1) : a.art === 'bahn' ? Math.max(.7, Math.min(2.2, sp / 13)) : holz ? .4 : Math.max(.45, Math.min(2.3, sp / (fahr ? 19 : 26))), hoch = a.art === 'bahn' ? .4 : .17, ueb = fahr || a.art === 'bahn' ? 1 : .35;
    const re = a.rand[1], li = a.rand[-1], ur = a.gr + (re ? re.luft / 2 + .02 : ueb), ul = -(a.gl + (li ? li.luft / 2 + .02 : ueb)), n = Math.max(1, Math.ceil(L / 6)), P = (s, u, h) => { const q = a.p(s, u); return [q[0], q[2] + h, q[1]]; }, cb = holz ? '#7d6147' : BETON, steg = !fahr && a.art === 'str';
    for (let k = 0; k < n; k++) { const s = L * k / n, t = L * (k + 1) / n, V = (u0, h0, u1, h1) => S.viereck(P(s, u0, h0), P(t, u0, h0), P(t, u1, h1), P(s, u1, h1));
      // Querschnitt gegen den Uhrzeiger (Blick in Laufrichtung): oben, rechts, unten, links
      S.farbe(cb); V(ur, 0, ul, 0); const kr = re ? 0 : hoch, kl = li ? 0 : hoch;
      if (dick > 1.2) { const e = .28, m = Math.min(1.3, (ur - ul) * .16), x = re ? 0 : m, y = li ? 0 : m; V(ur, -e, ur, kr); if (x) V(ur - x, -e - .12, ur, -e); V(ur - x * 1.25, -dick, ur - x, -e - .12); V(ul + y * 1.25, -dick, ur - x * 1.25, -dick); V(ul + y, -e - .12, ul + y * 1.25, -dick); if (y) V(ul, -e, ul + y, -e - .12); V(ul, kl, ul, -e); }
      else { V(ur, -dick, ur, kr); V(ul, -dick, ur, -dick); V(ul, kl, ul, -dick); }
      S.farbe(holz ? '#8c6f52' : KAPPE); for (const [q, r, w, h] of [[re, a.gr, ur, kr], [li, -a.gl, ul, kl]]) if (!steg) { const G = Math.sign(w), o = q ? .1 : h; if (G > 0) { V(w, o, r, o); V(r, o, r, -.02); } else { V(r, o, w, o); V(r, -.02, r, o); } } }
    for (const [q, r, w, G] of [[re, a.gr, ur, 1], [li, -a.gl, ul, -1]]) {
      if (!q) this.gelaender(S, a, w - G * .16, hoch, holz); if (fahr && a.art === 'str' && a.c <= 1 && (q || r === G * a.hw)) this.planke(S, a, r + G * (q ? Math.min(.35, q.luft / 2) : .3), .1, G);
    }
    if (a.art === 'str') { const m = Math.max(1, Math.ceil(L / 12)); for (let k = 0; k < m; k++) { const s = L * k / m, t = L * (k + 1) / m, c = (u, v) => { const o = []; for (const [q, w] of [[s, u], [t, u], [t, v], [s, v]]) { const p = a.p(q, w); o.push(p[0], p[1]); } return o; }, A = a.p(s, 0), E = a.p(t, 0); this.koerper.push({ pts: c(ur, ul), a: A, b: E }); for (const [q, w, G] of [[re, ur, 1], [li, ul, -1]]) if (!q) this.koerper.push({ pts: c(w, w - G * .22), y0: Math.min(A[2], E[2]) - .4, y1: Math.max(A[2], E[2]) + 1.2, art: 'railing' }); } }
    // Pfeiler: Straßen und Gleisen darunter ausweichen
    for (let s0 of F) { if (a.elbe && a.art === 'bahn' && !this._erster(a)) break; const s = this._frei(a, s0); if (s == null) continue; const m = a.p(s, 0), q = a.p(s, 1), rx = q[0] - m[0], rz = q[1] - m[1], y1 = m[2] - dick, strom = a.elbe && (Math.abs(s0 - F[F.length - 1]) < 1 || Math.abs(s0 - F[F.length - 2]) < 1 || Math.abs(s0 - F[0]) < 1 && a.p(0, 0)[1] > a.p(L, 0)[1] || Math.abs(s0 - F[1]) < 1 && a.p(0, 0)[1] > a.p(L, 0)[1]);
      if (a.elbe && a.art === 'str' && a.c !== 0) continue; if (a.elbe && a.art === 'str' && !this._erster(a)) continue;
      const mitte = a.elbe ? this._mitte(a) : a.art === 'bahn' && re && !li ? (ur + a.gr) / 2 - 0 : (ur + ul) / 2; const x = m[0] + rx * mitte, z = m[1] + rz * mitte, br = a.elbe ? (a.art === 'str' ? 15.5 : 12) : (ur - ul) * (steg ? .5 : .72), boden = Math.min(g.y(x, z), g.y(x + rx * br * .4, z + rz * br * .4), g.y(x - rx * br * .4, z - rz * br * .4)) - 2; if (y1 - boden < 2.2) continue; S.farbe(holz ? '#6b523b' : PFEILER); { const hb = br / 2 * (strom ? .6 : 1), ht = strom ? 2.8 : Math.max(.5, sp * .02), o = []; for (const [i, j] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) o.push(x + rx * hb * i - rz * ht * j, z + rz * hb * i + rx * ht * j); this.koerper.push({ pts: o, y0: boden, y1, art: 'pier' }); }
      if (holz) { for (const u of [-.8, .8]) S.stab([m[0] + rx * u, boden, m[1] + rz * u], [m[0] + rx * u, y1 + .05, m[1] + rz * u], .16, .14, 6); continue; }
      if (strom) { this._wand(S, x, z, rx, rz, br * .56, 5.6, boden, boden + (y1 - boden) * .62, 0, 0); this._wand(S, x, z, rx, rz, br * .56, 5.6, boden + (y1 - boden) * .62, y1 - .02, br * .44, 1.6, true); continue; }
      const t = steg ? .5 : Math.max(.8, Math.min(1.7, sp * .042)); if (br > 9 && !a.elbe) { for (const u of [-.3, .3]) S.stab([x + rx * br * u, boden, z + rz * br * u], [x + rx * br * u, y1, z + rz * br * u], t * .62, t * .62, 10); this._wand(S, x, z, rx, rz, br, t * 1.3, y1 - 1, y1, 0, 0); } else if (a.elbe) { for (const u of [-6, 6]) if (a.art === 'str') S.stab([x + rx * u, boden, z + rz * u], [x + rx * u, y1, z + rz * u], 1.1, 1.1, 12); else { this._wand(S, x, z, rx, rz, 7, 1.8, boden, y1, 1, .2, true); break; } } else this._wand(S, x, z, rx, rz, br, t, boden, y1, 0, 0); }
    // Widerlager: Block bis dahin, wo das Gelände unter den Überbau fällt
    for (const ende of [0, 1]) { const s = (t) => ende ? L - t : t, an = a.p(s(0), 0); if (this._weiter(a, ende)) continue; let t = 0; while (t < Math.min(L * .4, 26) && g.y(...a.p(s(t), 0)) > a.p(s(t), 0)[2] - dick - .7) t += .5; if (g.y(an[0], an[1]) < an[2] - dick - 1.5) t = Math.max(t, .8); if (t > Math.min(L * .4, 26) - .1 && L < 12) t = Math.min(1, L * .2); t += .7; S.farbe(holz ? '#8a8376' : PFEILER); const u0 = ul + .12, u1 = ur - .12, tief = (q, u) => { const p = a.p(s(q), u); return [p[0], Math.min(g.y(p[0], p[1]), p[2] - dick) - 1.6, p[1]]; }, oben = (q, u) => { const p = a.p(s(q), u); return [p[0], p[2] - .06, p[1]]; }, W = (q0, v0, q1, v1) => ende ? S.viereck(tief(q1, v1), tief(q0, v0), oben(q0, v0), oben(q1, v1)) : S.viereck(tief(q0, v0), tief(q1, v1), oben(q1, v1), oben(q0, v0)); const m = Math.max(1, Math.ceil(t / 4)); for (let k = 0; k < m; k++) { const c = t * k / m, d = t * (k + 1) / m; W(c, u1, d, u1); W(d, u0, c, u0); } W(t, u1, t, u0); if (g.y(an[0], an[1]) < an[2] - .25) W(0, u0, 0, u1); }
  }
  _erster(a) { const l = a.art === 'str' ? this.elbeS : this.elbeB; return l[0] === a; }
  /** seitlicher Versatz von a zur gemeinsamen Brückenachse */
  _mitte(a) { const l = a.art === 'str' ? this.elbeS : this.elbeB; if (l.length < 2) return 0; const o = l.find((q) => q !== a), m = a.p(a.len / 2, 0), n = a.p(a.len / 2, 1); let best = 1e9, v = 0; for (let s = 0; s <= o.len; s += 1) { const p = o.p(s, 0), d = Math.hypot(p[0] - m[0], p[1] - m[1]); if (d < best) { best = d; v = (p[0] - m[0]) * (n[0] - m[0]) + (p[1] - m[1]) * (n[1] - m[1]); } } return v / 2; }
  /** schließt am Ende eine weitere Brückenkante an? */
  _weiter(a, ende) { const p = a.p(ende ? a.len : 0, 0); if (a.art === 'bahn') return this.a.some((o) => o !== a && o.art === 'bahn' && [0, o.len].some((s) => { const q = o.p(s, 0); return Math.hypot(q[0] - p[0], q[1] - p[1]) < .8; })); const n = ende ? a.e.b : a.e.a; return this.b.net.arms(n).some((r) => r.i !== a.i && r.e.br); }
  _frei(a, s0) { const belegt = (s) => { const p = a.p(s, 0); if (this.gl.nah(p[0], p[1], 3.6)?.f.br === 0) return true; const net = this.b.net; for (const i of this.b.kach[this.b.id(p[0], p[1])]?.e ?? []) { const e = net.edges[i]; if (e.br || e.c > 7) continue; const q = net.lage(net.frame(i), p[0], p[1]); if (q.d < e.w / 2 + 1.5) return true; } return false; }; for (const d of [0, 2, -2, 4, -4, 6, -6, 8, -8]) if (s0 + d > 3 && s0 + d < a.len - 3 && !belegt(s0 + d)) return s0 + d; return null; }
  /** Pfeilerscheibe mit runden Enden; oben um dw/dt breiter */
  _wand(S, x, z, rx, rz, w, t, y0, y1, dw, dt) { const n = 5, ring = (W, T) => { const r = T / 2, h = Math.max(0, W / 2 - r), o = []; for (const g of [1, -1]) for (let k = 0; k <= n; k++) { const a = -Math.PI / 2 + Math.PI * k / n; o.push([g * (h + Math.cos(a) * r), g * Math.sin(a) * r, g * Math.cos(a), g * Math.sin(a)]); } return o; }, A = ring(w, t), B = ring(w + dw, t + dt), lx = -rz, lz = rx, v = (q, y) => S.v(x + rx * q[0] + lx * q[1], y, z + rz * q[0] + lz * q[1], rx * q[2] + lx * q[3], 0, rz * q[2] + lz * q[3]); for (let k = 0; k < A.length; k++) { const j = (k + 1) % A.length, a = v(A[k], y0), b = v(A[j], y0), c = v(B[j], y1), d = v(B[k], y1); S.t(a, c, b); S.t(a, d, c); } const m = S.v(x, y1, z, 0, 1, 0), r = B.map((q) => S.v(x + rx * q[0] + lx * q[1], y1, z + rz * q[0] + lz * q[1], 0, 1, 0)); for (let k = 0; k < r.length; k++) S.t(m, r[(k + 1) % r.length], r[k]); }
  gelaender(S, a, u, h, holz) { const L = a.len, st = holz ? 2.2 : 2, n = Math.max(1, Math.round(L / st)), P = (s, y) => { const q = a.p(s, u); return [q[0], q[2] + h + y, q[1]]; }, H = 1.08; S.farbe(holz ? '#8a6a4a' : a.elbe ? KARMIN : GEL, holz ? 0 : .3); const d = holz ? .11 : .055; for (let k = 0; k <= n; k++) { const s = L * k / n; S.balken(P(s, -.1), P(s, H), d, d); } const m = Math.max(1, Math.ceil(L / 6)); for (let k = 0; k < m; k++) { const s = L * k / m, t = L * (k + 1) / m; S.balken(P(s, H), P(t, H), holz ? .13 : .09, holz ? .08 : .06, 'eu'); for (const y of holz ? [.5] : [.18, .48, .78]) S.balken(P(s, y), P(t, y), .035, holz ? .1 : .035, 'eu'); } }
  planke(S, a, u, h, G) { const L = a.len, P = (s, y, v = u) => { const q = a.p(s, v); return [q[0], q[2] + h + y, q[1]]; }; S.farbe('#b7bcbd', .62); const m = Math.max(1, Math.ceil(L / 6)); for (let k = 0; k < m; k++) S.balken(P(L * k / m, .6), P(L * (k + 1) / m, .6), .07, .3); S.farbe('#8f9698', .5); for (let s = 2; s < L; s += 4) S.balken(P(s, -.1, u + G * .1), P(s, .72, u + G * .1), .1, .06); }

  /** B 2: ein Bogen in der Mittelachse über dem 148,2-m-Feld */
  bogenStrasse(S) {
    const a = this.elbeS.find((q) => q.p(0, 0)[1] < q.p(q.len, 0)[1]) ?? this.elbeS[0]; if (!a) return; const m = this._mitte(a), F = this.felder(a), nord = a.p(0, 0)[1] < a.p(a.len, 0)[1], s0 = nord ? F[3] : F[0], s1 = nord ? F[4] : F[1], L = s1 - s0, N = 36, y = (t) => -1.2 + 35.2 * 4 * t * (1 - t), P = (t, h = 0, u = 0) => { const q = a.p(s0 + L * t, m + u); return [q[0], q[2] + y(t) + h, q[1]]; };
    S.farbe(STAHL, .3); this._bogen(S, N, P, (t) => 2.3 - .5 * Math.sin(Math.PI * t), (t) => 2.1 - .8 * Math.sin(Math.PI * t)); // zweizelliger Kasten
    const n = 13; for (let k = 1; k < n; k++) { const t = k / n, c = P(t, -.6), q = a.p(s0 + L * t, m), f = [q[0], q[2] + .1, q[1]]; if (c[1] - f[1] < 1.5) continue; S.farbe(KARMIN, .3).balken(f, c, .34, .12, 'e'); S.balken(f, c, .1, .34, 'e'); S.farbe(STAHL, .3).kasten(q[0], q[2] - .05, q[1], .9, .5, .9); }
    // Mittelstreifen: Kappe mit Betonschutz an den Bogenfüßen
    S.farbe(KAPPE); for (const t of [.004, .996]) { const q = a.p(s0 + L * t, m), r = a.p(s0 + L * t + 1, m); S.kasten(q[0], q[2] - .1, q[1], 3.2, 1.3, 5.2, Math.atan2(r[0] - q[0], r[1] - q[1])); }
  }
  /** Bogen als Kastenzug: Breite bw(t), Höhe bh(t) */
  _bogen(S, N, P, bw, bh) { let v = null; for (let k = 0; k <= N; k++) { const t = k / N, c = P(t), d0 = P(Math.max(0, t - .01)), d1 = P(Math.min(1, t + .01)), dx = d1[0] - d0[0], dy = d1[1] - d0[1], dz = d1[2] - d0[2], l = Math.hypot(dx, dy, dz), h = Math.hypot(dx, dz), rx = -dz / h, rz = dx / h, ux = -dx / l * dy / h, uy = h / l, uz = -dz / l * dy / h, w = bw(t) / 2, o = bh(t) / 2, q = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([i, j]) => [c[0] + rx * w * i + ux * o * j, c[1] + uy * o * j, c[2] + rz * w * i + uz * o * j]); if (v) for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; S.viereck(v[i], q[i], q[j], v[j]); } v = q; } }
  /** Bahn: zwei Fachwerkebenen, Gleise dazwischen, ein Mittelbogen auf den Obergurten */
  bogenBahn(S) {
    const a = this.elbeB[0]; if (!a) return; const m = this._mitte(a), nord = a.p(0, 0)[1] < a.p(a.len, 0)[1], s = (t) => nord ? a.len - 5 - 333.2 + t : 5 + 333.2 - t, W = 5.43, H = 10.1, n = 34, P = (t, u, h) => { const q = a.p(s(t), m + (nord ? u : -u)); return [q[0], q[2] - .4 + h, q[1]]; }, T = (k) => 333.2 * k / n;
    S.farbe(BAHN, .3); for (const u of [-W, W]) { for (let k = 0; k < n; k++) { S.balken(P(T(k), u, 0), P(T(k + 1), u, 0), .62, .9, 'e'); if (k > 0 && k < n - 1) S.balken(P(T(k), u, H), P(T(k + 1), u, H), .62, .7, 'e'); }
      for (let k = 0; k < n; k++) { const x = k & 1; S.balken(P(T(k), u, x ? H : 0), P(T(k + 1), u, x ? 0 : H), .46, .42, 'e'); } }
    for (let k = 1; k < n; k += 2) { S.balken(P(T(k), -W, H), P(T(k), W, H), .4, .5, 'e'); if (k + 2 < n) { S.balken(P(T(k), -W, H), P(T(k + 2), W, H), .18, .18, 'e'); S.balken(P(T(k), W, H), P(T(k + 2), -W, H), .18, .18, 'e'); } }
    for (let k = 0; k <= n; k++) S.balken(P(T(k), -W, -.35), P(T(k), W, -.35), .35, .7, 'e');
    // Fahrbahnblech zwischen den Ebenen
    for (let k = 0; k < n; k++) { S.viereck(P(T(k), W, -.05), P(T(k + 1), W, -.05), P(T(k + 1), -W, -.05), P(T(k), -W, -.05)); S.viereck(P(T(k), -W, -.3), P(T(k + 1), -W, -.3), P(T(k + 1), W, -.3), P(T(k), W, -.3)); }
    // Bogen: Füße spreizen auf die Obergurte
    const b0 = 88.2, B = 156.8, y = (t) => H + .3 + 27 * 4 * t * (1 - t), Q = (t, h = 0, u = 0) => P(b0 + B * t, u, y(t) + h), N = 36, t0 = .085; this._bogen(S, N, (t) => Q(t0 + (1 - 2 * t0) * t), () => 2, () => 1.1); for (const [e, f] of [[0, t0], [1, 1 - t0]]) for (const u of [-W, W]) this._bogen(S, 5, (t) => { const q = e + (f - e) * t; return Q(q, 0, u * (1 - t) ** 1.4 + Math.sign(u) * .5 * t); }, () => 1, () => 1);
    S.farbe(KARMIN, .3); for (let k = 1; k < 16; k++) { const t = k / 16; for (const u of [-W, W]) { const c = Q(t, -.4, Math.sign(u) * .5), f = P(b0 + B * t, u, H + .3); if (c[1] - f[1] > 3) S.balken(f, c, .26, .08, 'e'); } }
  }
}
