// Ausfahrt: rechnet aus handverlesenen Wegpunkten eine glatte Fahrlinie über das echte Straßennetz. Ohne Grafik, läuft auch in node.
//
// plane(world, def) -> Strecke     def.punkte: [[x, z], ...] an echten Orten, def.preis: {Klasse: Faktor} (Vorlieben), def.fuss: Fußwege erlaubt
// Strecke: L (m), n Stützpunkte alle DS m; x, y, z, h (Blickrichtung), k (Krümmung 1/m, + = links), b (freie halbe Breite), t (Richtzeit bis hier), v (Richttempo)
//   an(s, seit = 0, out) -> {x, y, z, h, k, b}   Punkt der Linie, seit > 0 = rechts davon
//   suche(x, z, sAlt, fenster) -> {s, seit, d}   Lage neben der Linie, sucht um sAlt herum (oder überall, wenn sAlt == null)
//   strassen: [{s, name}]                        Namen in Fahrtreihenfolge
export const DS = 2;
const hyp = Math.hypot, klemm = (v, a, b) => v < a ? a : v > b ? b : v;
const PREIS = [1.12, 1, 1, 1, 1, 1.05, 1.6, 1.8, 1.7, 5, 1e9];
/** Fahrleistung der Richtfahrt (Schwalbe, geübter Fahrer): Anzug m/s², Leistung je kg, Luftwiderstand, Spitze m/s, Querbeschleunigung, Bremse */
export const RICHT = { a0: 3, pm: 21, cd: .0021, vmax: 21.6, quer: 4.6, brems: 4.2, weg: 12.5 };

function kanten(e) { let s = 0; const S = [0]; for (let k = 2; k < e.p.length; k += 2) S.push(s += hyp(e.p[k] - e.p[k - 2], e.p[k + 1] - e.p[k - 1])); return S; }
/** nächster Punkt auf einer erlaubten Kante */
function rast(roads, x, z, ok) { let q = null; for (const r of [40, 120, 400]) { q = roads.nearest(x, z, r, ok); if (q) return q; } return q; }
/** Teilstück einer Kante zwischen zwei Längen, in Fahrtrichtung */
function stueck(e, s0, s1, out) {
  const S = kanten(e), vor = s1 >= s0, P = (s) => { let i = 1; while (i < S.length - 1 && S[i] < s) i++; const t = klemm((s - S[i - 1]) / ((S[i] - S[i - 1]) || 1), 0, 1), j = i * 2; return [e.p[j - 2] + (e.p[j] - e.p[j - 2]) * t, e.p[j - 1] + (e.p[j + 1] - e.p[j - 1]) * t]; };
  const L = [P(s0)]; if (vor) { for (let i = 0; i < S.length; i++) if (S[i] > s0 + .01 && S[i] < s1 - .01) L.push([e.p[i * 2], e.p[i * 2 + 1]]); } else for (let i = S.length - 1; i >= 0; i--) if (S[i] < s0 - .01 && S[i] > s1 + .01) L.push([e.p[i * 2], e.p[i * 2 + 1]]); L.push(P(s1));
  for (const [x, z] of L) { const a = out[out.length - 1]; if (a && hyp(a.x - x, a.z - z) < .05) continue; out.push({ x, z, e }); }
}
/** Stichwege kürzen: hin und zurück auf derselben Kante hebt sich auf, die Linie biegt gleich richtig ab */
function stutze(L) { for (let i = 1; i < L.length;) { const a = L[i - 1], b = L[i]; if (a.e !== b.e || Math.abs(a.s1 - b.s0) > .01) { i++; continue; } if (Math.abs(a.s0 - b.s1) < .01) { L.splice(i - 1, 2); i = Math.max(1, i - 1); } else { L.splice(i - 1, 2, { e: a.e, s0: a.s0, s1: b.s1, d: Math.sign(b.s1 - a.s0) }); i = Math.max(1, i - 1); } } }
class Haufen { constructor() { this.a = []; } push(v) { const a = this.a; a.push(v); let i = a.length - 1; while (i) { const p = i - 1 >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } } pop() { const a = this.a, r = a[0], l = a.pop(); if (a.length) { a[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= a.length) break; if (c + 1 < a.length && a[c + 1][0] < a[c][0]) c++; if (a[i][0] <= a[c][0]) break; [a[i], a[c]] = [a[c], a[i]]; i = c; } } return r; } }

/** kürzester erlaubter Weg von Kantenpunkt A nach B; kam = Richtung, in der A erreicht wurde (kein Wenden auf der Stelle) */
function weg(roads, A, B, ok, preis, kam) {
  const w = (l) => l.e.len * preis(l.e), frei = (e, d) => d > 0 || !(e.ow && e.c <= 4), g = new Map(), von = new Map(), zu = new Set(), H = new Haufen(); let best = Infinity, ende = null;
  if (A.edge === B.edge) { const d = Math.sign(B.s - A.s) || 1; if (frei(A.edge, d) && (!kam || d === kam)) return [{ e: A.edge, s0: A.s, s1: B.s, d }]; }
  const start = (k, len, d) => { if (!frei(A.edge, d)) return; const c = len * preis(A.edge) + (kam && d !== kam ? 260 : 0); if (c < (g.get(k) ?? Infinity)) { g.set(k, c); von.set(k, { d0: d }); H.push([c, k]); } };
  start(A.edge.b, A.edge.len - A.s, 1); start(A.edge.a, A.s, -1);
  while (H.a.length) {
    const [c, u] = H.pop(); if (zu.has(u)) continue; zu.add(u); if (c >= best) break;
    if (u === B.edge.a && frei(B.edge, 1)) { const q = c + B.s * preis(B.edge); if (q < best) { best = q; ende = { u, d: 1 }; } } if (u === B.edge.b && frei(B.edge, -1)) { const q = c + (B.edge.len - B.s) * preis(B.edge); if (q < best) { best = q; ende = { u, d: -1 }; } }
    const her = von.get(u)?.l?.e; for (const l of roads.adj[u]) { if (l.e === her || !ok(l.e) || !frei(l.e, l.dir) || zu.has(l.to)) continue; const q = c + w(l); if (q < (g.get(l.to) ?? Infinity)) { g.set(l.to, q); von.set(l.to, { l, u }); H.push([q, l.to]); } }
  }
  if (!ende) return null; const R = [{ e: B.edge, s0: ende.d > 0 ? 0 : B.edge.len, s1: B.s, d: ende.d }]; let u = ende.u; for (;;) { const f = von.get(u); if (!f.l) { R.push({ e: A.edge, s0: A.s, s1: f.d0 > 0 ? A.edge.len : 0, d: f.d0 }); break; } R.push({ e: f.l.e, s0: f.l.dir > 0 ? 0 : f.l.e.len, s1: f.l.dir > 0 ? f.l.e.len : 0, d: f.l.dir }); u = f.u; } return R.reverse();
}

export class Strecke {
  constructor(o) { Object.assign(this, o); this._o = { x: 0, y: 0, z: 0, h: 0, k: 0, b: 0, s: 0 }; this._q = { s: 0, seit: 0, d: 0 }; }
  an(s, seit = 0, o = this._o) {
    const u = klemm(s / DS, 0, this.n - 1.001), i = u | 0, f = u - i, { x, y, z, h } = this; let dh = h[i + 1] - h[i]; dh -= Math.PI * 2 * Math.round(dh / Math.PI / 2); const a = h[i] + dh * f; const ueber = s < 0 ? s : s > this.L ? s - this.L : 0;
    o.h = a; o.x = x[i] + (x[i + 1] - x[i]) * f + Math.cos(a) * seit - Math.sin(a) * ueber; o.z = z[i] + (z[i + 1] - z[i]) * f - Math.sin(a) * seit - Math.cos(a) * ueber; o.y = y[i] + (y[i + 1] - y[i]) * f; o.k = this.k[i] + (this.k[i + 1] - this.k[i]) * f; o.b = this.b[i]; o.s = s; return o;
  }
  suche(px, pz, sAlt = null, fenster = 60) {
    const { x, z, n } = this; let i0 = 0, i1 = n - 2, best = 1e18, bi = 0, bt = 0; if (sAlt != null) { i0 = klemm(Math.floor((sAlt - fenster) / DS), 0, n - 2); i1 = klemm(Math.ceil((sAlt + fenster) / DS), 0, n - 2); }
    for (let i = i0; i <= i1; i++) { const ex = x[i + 1] - x[i], ez = z[i + 1] - z[i], t = klemm(((px - x[i]) * ex + (pz - z[i]) * ez) / (ex * ex + ez * ez || 1), 0, 1), dx = px - x[i] - ex * t, dz = pz - z[i] - ez * t, d = dx * dx + dz * dz; if (d < best) { best = d; bi = i; bt = t; } }
    const q = this._q, a = this.h[bi]; q.s = (bi + bt) * DS; q.d = Math.sqrt(best); q.seit = (px - x[bi]) * Math.cos(a) - (pz - z[bi]) * Math.sin(a); return q;
  }
  /** Richtzeit bis zur Länge s */
  zeit(s) { const u = klemm(s / DS, 0, this.n - 1.001), i = u | 0; return this.t[i] + (this.t[i + 1] - this.t[i]) * (u - i); }
  /** Länge, an der die Strecke dem Ort am nächsten kommt; mal = beim wievielten Vorbeikommen (ohne: das nächste von allen) */
  anker(o, mal = 0) {
    if (typeof o === 'number') return o < 0 ? this.L + o : o; const { x, z, n } = this, L = []; let best = 1e9, bi = 0; for (let i = 0; i < n; i++) { const d = hyp(x[i] - o[0], z[i] - o[1]); if (d < best) { best = d; bi = i; } } if (!mal) return bi * DS;
    for (let i = 0; i < n; i++) { const d = hyp(x[i] - o[0], z[i] - o[1]); if (d > best + 28) continue; const a = L[L.length - 1]; if (a && i - a.i1 < 60) { a.i1 = i; if (d < a.d) { a.d = d; a.i = i; } } else L.push({ i, i1: i, d }); } return L[Math.min(mal, L.length) - 1].i * DS;
  }
  strasse(s) { let r = ''; for (const q of this.strassen) if (q.s <= s) r = q.name; return r; }
}

/** Boden der Fahrbahn: unter Brücken das Gelände, auf Brücken das Deck, dazu der Straßenaufbau (ctx.roads.height, Zentimeter über dem Gelände) */
export function boden(world, x, z, deck) { if (deck != null) return deck; const h = world.height(x, z), g = world.ground?.(x, z, h, .7).y ?? h, r = world.ctx?.roads?.height?.(x, z); return Number.isFinite(r) && r > 0 && r < 1.2 ? Math.max(g, h + r) : g; }

/** am Block, wenn es gleich gebraucht wird; planen() gibt dasselbe in kleinen Teilen (je unter 3 ms), damit ein Bild dazwischen passt */
export function plane(world, def) { const l = planen(world, def); let q; while (!(q = l.next()).done); return q.value; }
export function* planen(world, def) {
  const roads = world.roads, klassen = def.preis ?? {}, ok = (e) => e.c !== 10 && !(e.tu && e.c >= 8) && (e.c !== 9 || !!def.fuss && e.len > 0) && !(def.ohne?.includes(e.i)), preis = (e) => (klassen[e.c] ?? PREIS[e.c]) * (e.s === 3 && e.c > 7 ? 1.05 : 1);
  const roh = [], stuecke = []; let kam = 0, alt = null, luecke = 0;
  for (const p of def.punkte) {
    const q = rast(roads, p[0], p[1], (e) => ok(e) && (!p[2]?.c || p[2].c.includes(e.c))); if (!q) { luecke++; continue; }
    if (alt) { const w = weg(roads, alt, q, ok, preis, kam); if (!w) { luecke++; console.warn('[ausfahrt] kein Weg', def.id, p); continue; } for (const t of w) stuecke.push(t); kam = w[w.length - 1].d; } alt = q; yield;
  }
  stutze(stuecke); for (const t of stuecke) stueck(t.e, t.s0, t.s1, roh);
  if (roh.length < 2) return null;
  // Spur: auf Straßen mit Gegenverkehr rechts der Mitte
  const spur = (e) => e.c >= 8 || e.ow || e.w < 4.4 ? 0 : Math.min(1.75, e.w * (e.c >= 4 && e.c < 8 ? .12 : .2)), frei = (e) => Math.max(.35, e.w / 2 - .7);
  // gleichmäßig abtasten
  const X = [], Z = [], E = [], O = [], B = []; let rest = 0; for (let i = 1; i < roh.length; i++) { const a = roh[i - 1], b = roh[i], l = hyp(b.x - a.x, b.z - a.z); if (l < 1e-4) continue; let s = rest; for (; s < l; s += DS) { const t = s / l; X.push(a.x + (b.x - a.x) * t); Z.push(a.z + (b.z - a.z) * t); E.push(b.e); O.push(spur(b.e)); B.push(frei(b.e)); } rest = s - l; } const l = roh[roh.length - 1]; X.push(l.x); Z.push(l.z); E.push(l.e); O.push(spur(l.e)); B.push(frei(l.e));
  let n = X.length; const mittelX = Float64Array.from(X), mittelZ = Float64Array.from(Z);
  // Versatz weich ein- und ausblenden, dann entlang der geglätteten Normalen anwenden
  const weich = (A, k, r = 1) => { for (let it = 0; it < k; it++) { let v = A[0]; for (let i = 1; i < n - 1; i++) { const m = (v + A[i] * (r * 2) + A[i + 1]) / (2 + r * 2); v = A[i]; A[i] = m; } } }; weich(O, 40);
  // Einmündungen sind gepflastert: vor engen Ecken darf die Linie weiter ausholen und innen schneiden
  { const eck = new Float32Array(n); for (let i = 5; i < n - 5; i++) { const ax = X[i] - X[i - 5], az = Z[i] - Z[i - 5], bx = X[i + 5] - X[i], bz = Z[i + 5] - Z[i], w = Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz)); eck[i] = klemm((w - .6) / .9, 0, 1); } const roh = B.slice(); for (let i = 0; i < n; i++) { let m = 0, b = roh[i]; for (let j = Math.max(0, i - 5); j <= Math.min(n - 1, i + 5); j++) { m = Math.max(m, eck[j]); if (Math.abs(i - j) < 4) b = Math.max(b, roh[j]); } if (m > 0) B[i] = roh[i] + (b - roh[i]) * m + 1.5 * m; } } weich(B, 5);
  // schmale Stellen (Stege, Zaunlücken): dort bleibt die Linie auf der Wegmitte
  const schmal = new Uint8Array(n); for (const q of def.eng ?? []) for (let i = 0; i < n; i++) if (hyp(mittelX[i] - q[0], mittelZ[i] - q[1]) < q[2]) { schmal[i] = 1; B[i] = .15; }
  for (const q of def.weit ?? []) for (let i = 0; i < n; i++) B[i] = Math.max(B[i], q[3] * klemm(1.6 - 1.6 * hyp(mittelX[i] - q[0], mittelZ[i] - q[1]) / q[2], 0, 1));
  const gx = Float64Array.from(X), gz = Float64Array.from(Z); weich(gx, 14); weich(gz, 14);
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = gx[b] - gx[a], dz = gz[b] - gz[a], q = hyp(dx, dz) || 1; X[i] = mittelX[i] - dz / q * O[i]; Z[i] = mittelZ[i] + dx / q * O[i]; }
  // Linie glätten; sie darf die Fahrbahn nicht verlassen (Abstand zur Mitte)
  const zx = Float64Array.from(X), zz = Float64Array.from(Z); for (let it = 0; it < 90; it++) { yield; for (let i = 1; i < n - 1; i++) { let x = X[i] + ((X[i - 1] + X[i + 1]) / 2 - X[i]) * .55 + (zx[i] - X[i]) * .012, z = Z[i] + ((Z[i - 1] + Z[i + 1]) / 2 - Z[i]) * .55 + (zz[i] - Z[i]) * .012; const [ax, az] = naechst(mittelX, mittelZ, i, x, z, n), dx = x - ax, dz = z - az, d = hyp(dx, dz), m = schmal[i] ? .3 : Math.max(.9, B[i] + .15); if (d > m) { x = ax + dx / d * m; z = az + dz / d * m; } for (const q of def.meide ?? []) { const ex = x - q[0], ez = z - q[1], e = hyp(ex, ez), a = q[2] ?? 1.7; if (e < a) { x = q[0] + ex / (e || 1) * a; z = q[1] + ez / (e || 1) * a; } } X[i] = x; Z[i] = z; } } yield;
  // neu abtasten (gleicher Abstand)
  const x2 = [X[0]], z2 = [Z[0]], e2 = [E[0]], b2 = [B[0]]; let offen = DS; for (let i = 1; i < n; i++) { let ax = X[i - 1], az = Z[i - 1], q = hyp(X[i] - ax, Z[i] - az); while (q >= offen) { const t = offen / q; ax += (X[i] - ax) * t; az += (Z[i] - az) * t; x2.push(ax); z2.push(az); e2.push(E[i]); b2.push(B[i]); q = hyp(X[i] - ax, Z[i] - az); offen = DS; } offen -= q; }
  n = x2.length; const f = () => new Float32Array(n), S = { id: def.id, def, n, L: (n - 1) * DS, x: Float32Array.from(x2), z: Float32Array.from(z2), y: f(), h: f(), k: f(), b: Float32Array.from(b2), v: f(), t: f(), kante: e2, luecke, wege: stuecke };
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); S.h[i] = Math.atan2(-(S.x[b] - S.x[a]), -(S.z[b] - S.z[a])); }
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2); let d = S.h[b] - S.h[a]; d -= Math.PI * 2 * Math.round(d / Math.PI / 2); S.k[i] = d / ((b - a) * DS || 1); }
  yield; for (let i = 0; i < n; i++) { if (i % 400 === 399) yield; const e = e2[i]; let deck = null; if (e.br && e.y) { const q = roads.at(e, laenge(e, S.x[i], S.z[i])); deck = q.y; } S.y[i] = boden(world, S.x[i], S.z[i], deck); }
  yield; richt(S); S.strassen = []; let name = null; for (let i = 0; i < n; i++) { const q = roads.name(e2[i]); if (q && q !== name) { name = q; S.strassen.push({ s: i * DS, name }); } }
  let sum = 5381; for (let i = 0; i < n; i += 25) sum = (sum * 33 ^ Math.round(S.x[i]) * 7 ^ Math.round(S.z[i])) >>> 0; S.kennung = sum.toString(36); return new Strecke(S);
}
function naechst(mx, mz, i, x, z, n) { let b = 1e9, bx = mx[i], bz = mz[i]; for (let j = Math.max(1, i - 5); j <= Math.min(n - 1, i + 5); j++) { const ex = mx[j] - mx[j - 1], ez = mz[j] - mz[j - 1], t = klemm(((x - mx[j - 1]) * ex + (z - mz[j - 1]) * ez) / (ex * ex + ez * ez || 1), 0, 1), X = mx[j - 1] + ex * t, Z = mz[j - 1] + ez * t, d = (x - X) ** 2 + (z - Z) ** 2; if (d < b) { b = d; bx = X; bz = Z; } } return [bx, bz]; }
function laenge(e, x, z) { let b = 1e9, r = 0, s = 0; for (let k = 2; k < e.p.length; k += 2) { const ex = e.p[k] - e.p[k - 2], ez = e.p[k + 1] - e.p[k - 1], l = hyp(ex, ez) || 1e-6, t = klemm(((x - e.p[k - 2]) * ex + (z - e.p[k - 1]) * ez) / l / l, 0, 1), d = hyp(x - e.p[k - 2] - ex * t, z - e.p[k - 1] - ez * t); if (d < b) { b = d; r = s + l * t; } s += l; } return r; }
/** Richttempo und Richtzeit: Kurven, Bremsweg, Anzug, Steigung */
export function richt(S, F = RICHT) {
  const { n, k, v, t, y } = S, kk = new Float32Array(n); for (let i = 0; i < n; i++) { let m = 0; for (let j = Math.max(0, i - 1); j <= Math.min(n - 1, i + 1); j++) m = Math.max(m, Math.abs(k[j])); kk[i] = m; } const glatt = (i) => [.97, .86, .93, .78][S.kante?.[i]?.s ?? 0];
  for (let i = 0; i < n; i++) v[i] = Math.min(S.kante?.[i]?.c === 9 ? F.weg : F.vmax, Math.sqrt(F.quer * glatt(i) / Math.max(1e-4, kk[i]))); for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * F.brems * DS)); v[0] = 0;
  t[0] = 0; for (let i = 1; i < n; i++) { const u = v[i - 1], st = (y[i] - y[i - 1]) / DS, a = Math.min(F.a0, F.pm / Math.max(1, u)) - F.cd * u * u - .1 - 9.81 * klemm(st, -.15, .15) * .85; v[i] = Math.min(v[i], Math.sqrt(Math.max(1, u * u + 2 * a * DS))); t[i] = t[i - 1] + DS / Math.max(.6, (u + v[i]) / 2); } S.zeitRicht = t[n - 1]; return S;
}
