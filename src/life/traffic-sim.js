// Fahrerlogik auf dem Spurnetz: Folgeabstand (IDM), Kurventempo, Vorfahrt mit Belegung, Ampeln, Schranken, Hindernisse umfahren, Stauauflösung.
// Bewegung: Die Vorderachse läuft auf der Spur, die Hinterachse wird nachgezogen (Schleppkurve). Das ist bei jeder Bildrate ruckfrei. Ohne three.js.
import { wrap, clamp } from './traffic-net.js';
/** Fahrverhalten je Art: l, w Rückfallmaße (m), a Anzug, T Zeitlücke, v Höchsttempo m/s, big = meidet enge Straßen */
export const KINDS = {
  kleinwagen: { l: 3.9, w: 1.7, a: 2.1, T: 1.15, v: 45 }, limousine: { l: 4.6, w: 1.82, a: 2.3, T: 1.15, v: 50 }, kombi: { l: 4.7, w: 1.82, a: 2.1, T: 1.2, v: 48 }, trabant: { l: 3.5, w: 1.5, a: 1.35, T: 1.4, v: 24 }, wartburg: { l: 4.2, w: 1.64, a: 1.45, T: 1.4, v: 26 },
  transporter: { l: 5.4, w: 2, a: 1.7, T: 1.35, v: 38 }, sportwagen: { l: 4.4, w: 1.85, a: 3, T: 1, v: 60 }, pickup: { l: 5.2, w: 1.95, a: 2, T: 1.25, v: 42 }, taxi: { l: 4.7, w: 1.82, a: 2.3, T: 1.1, v: 48 }, polizei: { l: 4.7, w: 1.82, a: 2.5, T: 1.2, v: 55 },
  krankenwagen: { l: 6, w: 2.1, a: 1.9, T: 1.3, v: 40 }, feuerwehr: { l: 8, w: 2.45, a: 1.2, T: 1.6, v: 28, big: 1 }, muellwagen: { l: 8.6, w: 2.5, a: 1, T: 1.7, v: 21, big: 1 }, lkw: { l: 9.5, w: 2.5, a: .95, T: 1.8, v: 23.5, big: 1 }, bus: { l: 12, w: 2.55, a: 1.15, T: 1.6, v: 22, big: 1 }, traktor: { l: 4.6, w: 2.2, a: 1, T: 1.6, v: 10.5, big: 1 }, kehrmaschine: { l: 4.6, w: 1.9, a: 1, T: 1.6, v: 6 },
};
const WAITY = { rot: 1, schranke: 1, halt: 1 };
let ids = 0;

export class Car {
  constructor(kind, o = {}) {
    const k = this.k = KINDS[kind] ?? KINDS.limousine, q = o.rnd ?? Math.random; this.id = ++ids; this.kind = kind; this.l = o.l ?? k.l; this.w = o.w ?? k.w; this.fo = o.fo ?? this.l * .2; this.ro = o.ro ?? this.l * .21; this.wb = this.l - this.fo - this.ro; this.big = !!k.big;
    this.T = k.T * (.85 + q() * .35); this.vk = .92 + q() * .16; this.acc = k.a * (.88 + q() * .24); this.path = []; this.i = 0; this.tail = 0; this.s = 0; this.u = 0; this.a = 0; this.lat = 0; this.latT = 0; this.latV = 0; this.plan = []; this.route = null; this.res = new Set(); this.nxt = null; this.wait = 0; this.why = null;
    this.F = { x: 0, y: 0, z: 0 }; this.R = { x: 0, y: 0, z: 0 }; this.heading = 0; this.pitch = 0; this.steer = 0; this.blink = 0; this.brake = false; this.mode = 'rail'; this.next = 0; this.seen = 0; this.panic = 0; this.honk = 0; this.hold = null; this.stop = false; this.gone = false; this.siren = false; this.blockT = 0; this.near = false; this.side = 0; this.limit = 0; this.lead = null; this.patience = 3.5 + q() * 3;
  }
  get seg() { return this.path[this.i]; }
}

export class Sim {
  /** env: { signal(node, d) -> 'g'|'y'|'r'|null, onHonk(car, warum), rnd } */
  constructor(net, env = {}) { this.net = net; this.env = env; this.cars = []; this.nodes = new Map(); this.obst = []; this.gast = null; this.now = 0; this.rnd = env.rnd ?? Math.random; this.stats = { resolve: 0, reroute: 0, ghost: 0 }; this._p = Array.from({ length: 64 }, () => ({ x: 0, z: 0, d: 0, lx: 0, lz: 0, L: null })); this._o = { x: 0, y: 0, z: 0 }; this._q = []; this._pp = []; this.own = 0; }
  node(i) { let n = this.nodes.get(i); if (!n) this.nodes.set(i, n = { i, inside: new Map(), app: new Set() }); return n; }

  // --- Einsetzen, Entfernen ---
  /** Auto auf Spur (d, k) bei s stellen */
  place(car, d, k, s, u = 0) {
    this.lift(car); const L = this.net.lane(d, k); car.path = [L]; car.i = car.tail = 0; car.s = clamp(s, 0, L.len); car.u = u; car.a = 0; car.lat = car.latT = car.latV = 0; car.plan.length = 0; car.wait = car.blockT = 0; car.why = null; car.gone = false; car.mode = 'rail'; car.hold = null; car.stop = false; car.side = car.quer = car.will = 0; if (car.route) { const i = car.route.list.indexOf(d); car.route.i = i < 0 ? 0 : i; }
    const h = this.net.angle(L, car.s); this.net.at(L, car.s, car.F); car.R.x = car.F.x + Math.sin(h) * car.wb; car.R.z = car.F.z + Math.cos(h) * car.wb; car.R.y = car.F.y; car.heading = h; L.occ.push(car); if (!this.cars.includes(car)) this.cars.push(car); this.extend(car); this.pose(car, 0); this.think(car, .1); car.a = Math.max(-1, car.a); return car;
  }
  /** aus allen Belegungen nehmen (bleibt in cars) */
  lift(car) { for (let j = car.tail; j <= car.i; j++) { const o = car.path[j]?.occ, q = o?.indexOf(car) ?? -1; if (q >= 0) o.splice(q, 1); } for (const T of car.res) this.node(T.node).inside.delete(car.id * 1e5 + T.node); car.res.clear(); if (car.nxt) this.node(car.nxt.T.node).app.delete(car); car.nxt = null; }
  remove(car) { this.lift(car); const i = this.cars.indexOf(car); if (i >= 0) this.cars.splice(i, 1); }
  /** Platz auf der Spur frei? */
  free(L, s, l) { for (const o of L.occ) { const j = o.path.indexOf(L, o.tail), f = this._pos(o, j); if (f + o.fo > s - l - 7 - o.u && f - o.wb - o.ro < s + 7 + l * .3) return false; } this.net.at(L, s, this._o); for (const o of this.cars) if (!o.off && (o.F.x - this._o.x) ** 2 + (o.F.z - this._o.z) ** 2 < ((l + o.l) / 2 + 5) ** 2) return false; for (const o of this.obst) { this.net.at(L, s - l * .3, this._o); if ((o.x - this._o.x) ** 2 + (o.z - this._o.z) ** 2 < (o.r + l) ** 2) return false; } return true; }
  /** Vorderachse von o im Maß des Abschnitts path[j] */
  _pos(o, j) { let s = o.s; for (let q = j; q < o.i; q++) s += o.path[q].len; return s; }

  // --- Weg ---
  choose(car, d) {
    const N = this.net, r = car.route; if (r) { const n = r.list.length, i = r.list[r.i] === d ? r.i : r.list.indexOf(d); if (i >= 0) { r.i = r.loop ? (i + 1) % n : i + 1; const q = r.list[r.i]; if (q != null && N.next(d).includes(q)) return q; } if (!r.loop && i === n - 1) { car.route = r.dann ?? null; if (car.route) return this.choose(car, d); } }
    const l = N.next(d); if (!l.length) return -1; if (l.length === 1) return l[0]; const h = N.headEnd(d); let sum = 0; const w = this._w ??= []; w.length = 0;
    for (const q of l) { const e = N.edge(q), a = Math.abs(wrap(N.headStart(q) - h)); let c = [6, 5, 3, 1.3, .06][e.c] * (a < .45 ? 2.2 : a > 2 ? .12 : 1); if (e.w < 5) c *= car.big ? .01 : .35; if (car.big && e.c === 3) c *= .25; if (car.path.some((L) => L.d === q)) c *= .15; if (car.want) { const n = N.r.node(N.to(q)), f = N.r.node(N.from(q)), z = Math.hypot(n.x - car.want.x, n.z - car.want.z) - Math.hypot(f.x - car.want.x, f.z - car.want.z); if (z > 0) c *= .2; } w.push(c); sum += c; }
    let x = this.rnd() * sum; for (let i = 0; i < l.length; i++) if ((x -= w[i]) <= 0) return l[i]; return l[l.length - 1];
  }
  extend(car) {
    const N = this.net, need = 70 + car.u * 5; let have = -car.s; for (let j = car.i; j < car.path.length; j++) have += car.path[j].len;
    while (have < need && car.path.length < 40) {
      const A = car.path[car.path.length - 1]; if (A.turn) break; while (car.plan.length < 3) { const q = this.choose(car, car.plan.length ? car.plan[car.plan.length - 1] : A.d); if (q < 0) break; car.plan.push(q); }
      if (!car.plan.length) { car.end = true; break; } car.end = false; const d = car.plan.shift(), z = N.count(d) > N.count(A.d) && car.plan.length ? this.wunsch(car, d, car.plan)[0] : 0;
      const B = N.lane(d, N.folge(A.d, A.k, d, z)), T = N.turn(A, B); car.path.push(T, B); have += T.len + B.len;
    }
  }
  /** Auf welche Spuren der Kante d gehört der Wagen, wenn er danach die Kanten in weiter fährt? -> [von, bis]. Zählt Abbiegungen und Verengungen bis 170 m voraus, eine Haltestelle verlangt die rechte Spur. */
  wunsch(c, d, weiter, rest = this.net.edge(d).len) {
    const N = this.net, n = N.count(d), W = this._ws ??= [0, 0]; W[0] = 0; W[1] = n - 1; let a = d; for (let i = 0; i < weiter.length && rest < 170; i++) { if (c.hold && c.hold.L.d === a) { W[1] = 0; break; } const b = weiter[i], m = N.count(a), [u, o] = N.next(a).length > 1 ? N.spuren(a, b) : [0, Math.min(m, N.count(b)) - 1]; if (u > 0 || o < m - 1) { if (m === n) { W[0] = u; W[1] = o; } else if (u === 0) W[1] = Math.min(o, n - 1); else W[0] = Math.max(0, n - (o - u + 1)); break; } a = b; rest += N.edge(b).len; } return W;
  }
  /** Ist neben dem Wagen Platz, y Meter links (negativ: rechts) von seiner Spurmitte? null = frei, sonst wer im Weg ist. Wer von hinten schneller kommt, braucht mehr Abstand. L = Spur, die es werden soll (sonst zählt nur die Lage), rand = Abstand zu Losem. */
  luecke(c, y, L, rand = .4) {
    const N = this.net, S = c.path[c.i], a = N.angle(S, c.s), hx = -Math.sin(a), hz = -Math.cos(a), off = N.offset(S.d, S.k);
    for (const o of this.cars) { if (o === c || o.off) continue; const dx = o.F.x - c.F.x, dz = o.F.z - c.F.z; if (dx * dx + dz * dz > 6400 || Math.abs(o.F.y - c.F.y) > 3 || Math.cos(o.heading - a) < .5) continue;
      let k = -1, la = 0, l = dx * hz - dz * hx + c.lat; for (let z = o.i; z < o.path.length && z < o.i + 5; z++) if (o.path[z].d === S.d) { k = o.path[z].k; la = z === o.i ? o.lat : 0; l = off - N.offset(S.d, k) + la; break; } // Lage quer zur Straße: möglichst aus der Spur, damit Kurven nicht täuschen
      const f = dx * hx + dz * hz, b = (c.w + o.w) / 2 + .35, mitte = k < 0 ? l : l - la; if (Math.abs(l - y) > Math.min(b, Math.abs(l)) && (o.path[o.i] !== L && (k < 0 || Math.abs(mitte - y) > Math.min(b, Math.abs(mitte))))) continue; if (!L && k === S.k && f < 0 && o.u < 2) continue; // steht hinter uns in derselben Schlange
      if (f > 0 ? f - o.wb - o.ro - c.fo < 2.5 + c.u * .25 + Math.max(0, c.u - o.u) * 1.6 : -f - c.wb - c.ro - o.fo < 2.5 + o.u * .3 + Math.max(0, o.u - c.u) * 2.4) return o; }
    for (const o of this.obst) { if (o.ref instanceof Car && o.ref.mode === 'rail' || o.ref === c.v || o.ref === c) continue; const dx = o.x - c.F.x, dz = o.z - c.F.z; if (dx * dx + dz * dz > 2500 || Math.abs(o.y - c.F.y) > 3) continue; const f = dx * hx + dz * hz, l = dx * hz - dz * hx + c.lat, v = o.vx * hx + o.vz * hz; if (Math.abs(l - y) < c.w / 2 + o.r + rand && f < c.fo + o.r + 5 + c.u * .3 + Math.max(0, c.u - v) * 1.6 && f > -c.wb - c.ro - o.r - 2.5 - Math.max(0, v) * .3 - Math.max(0, v - c.u) * 2.4) return o; } return null;
  }
  /** Spurwechsel auf der Strecke: rechtzeitig vor dem Abbiegen, immer nur eine Spur weit und nur in eine Lücke. Gibt zurück, wer die Lücke versperrt. */
  spurwechsel(c) {
    const N = this.net, L = c.path[c.i]; c.will = 0; if (L.turn || c.tail !== c.i || c.quer || c.res.size || Math.abs(c.lat) > .3 || Math.abs(c.latT) > .3 || c.stop || c.siren || N.count(L.d) < 2) return null; const l = this._wl ??= []; l.length = 0; for (let j = c.i + 1; j < c.path.length; j++) if (!c.path[j].turn) l.push(c.path[j].d); const n = l.length; for (const d of c.plan) l.push(d);
    const rest = L.len - c.s, W = this.wunsch(c, L.d, l, rest), r = L.k < W[0] ? 1 : L.k > W[1] ? -1 : 0; if (!r || rest < Math.max(14, 8 + c.u * 2)) return null; c.will = r; const B = N.lane(L.d, L.k + r), y = N.offset(L.d, L.k) - N.offset(L.d, B.k), o = this.luecke(c, y, B); if (o) return o; const g = this.leader(c, 50); if (g && g.g < 2 + Math.max(0, c.u - g.o.u * .8) * Math.max(1.4, 8.5 / Math.max(c.u, 1))) return null; /* so dicht hinter dem Vordermann käme die Ecke an sein Heck */ if (c.u < .5 && c.why === 'hindernis') return null;
    const q = L.occ.indexOf(c); if (q >= 0) L.occ.splice(q, 1); B.occ.push(c); if (c.nxt) { this.node(c.nxt.T.node).app.delete(c); c.nxt = null; } c.path.length = c.i + 1; c.path[c.i] = B; c.plan.unshift(...l.slice(0, n)); c.s = Math.min(N.project(B, c.F.x, c.F.z).s, B.len); const a = N.angle(B, c.s); N.at(B, c.s, this._o); c.lat = -(c.F.x - this._o.x) * Math.cos(a) + (c.F.z - this._o.z) * Math.sin(a); c.latV = 0; c.quer = r; c.will = 0; this.extend(c); return null;
  }
  /** Reißverschluss: Laufen zwei Spuren an einem Knoten ohne Vorfahrt zusammen, fährt der vordere zuerst und der hintere lässt Platz. -> { g: Abstand, als führen beide schon hintereinander, o, X: Weg bis zur Engstelle } | null */
  reiss(c, look) {
    let D = -c.s; for (let j = c.i; j < c.path.length && D < look; D += c.path[j].len, j++) { const T = c.path[j]; if (!T.turn || !T.free || !T.b.von || T.b.von.length < 2) continue; const ziel = D + T.len, X = D - c.fo, muss = X < c.u * c.u / 7; let b = null, m = 1e9;
      for (const o of this.cars) { if (o === c || o.off || Math.abs(o.F.x - c.F.x) + Math.abs(o.F.z - c.F.z) > 130) continue; let r = -o.s, z = o.i; while (z < o.path.length && r < ziel + 25 && o.path[z] !== T.b) r += o.path[z++].len; if (z === o.i || o.path[z] !== T.b || o.path[z - 1] === T) continue; const Y = r - o.path[z - 1].len - o.fo, must = Y < o.u * o.u / 7; if (Y > 0 && (o.why === 'rot' || o.why === 'hindernis' && o.wait > 2)) continue; if (muss !== must ? muss : r > ziel || r === ziel && o.id > c.id) continue; const g = ziel - r - o.wb - o.ro - c.fo; if (g < m) { m = g; b = o; } }
      if (!b) return null; const R = this._rz ??= {}; R.g = m; R.o = b; R.X = X; return R; } return null;
  }
  /** Weg ab hier neu planen (z. B. weil es vorne nicht weitergeht) */
  replan(car) { let j = car.i; if (car.path[j].turn) j++; else if (car.res.has(car.path[j + 1])) j += 2; car.path.length = Math.min(car.path.length, j + 1); car.plan.length = 0; if (car.nxt && !car.path.includes(car.nxt.T)) { this.node(car.nxt.T.node).app.delete(car); car.nxt = null; } this.extend(car); }

  // --- Schleife ---
  step(dt) {
    this.now += dt; if ((this._pt = (this._pt ?? 0) - dt) <= 0) { this._pt = .1; if (this.own) this.obst.length = Math.max(0, this.obst.length - this.own); const n = this.obst.length; this.passers(); this.own = this.obst.length - n; }
    for (let q = 0; q < this.cars.length; q++) { const c = this.cars[q]; if (c.off) continue; if ((c.next -= dt) <= 0) { const h = c.near ? .1 : .25, el = h - c.next; c.next += h; if (c.next < 0) c.next = h * this.rnd(); this.think(c, Math.min(el, .5)); } if (c.mode === 'rail') { this.move(c, dt); this.pose(c, dt); } }
    if ((this._t = (this._t ?? 0) - dt) <= 0) { this._t = 1; this._resolve(); }
  }
  move(c, dt) {
    if (c.rev > 0) { if (c.u > .2) { c.u = Math.max(0, c.u - 5 * dt); } else { c.u = 0; const v = Math.min(1.3, .3 + c.rev) * dt; if (c.s - v < .1) c.rev = 0; else if (!this._back(c)) { const o = this._bo; if (o && o.mode === 'rail' && o.u < .3 && Math.cos(o.heading - c.heading) > .7 && (c.rw = (c.rw ?? 0) + dt) < 7) { if (o.rev === undefined) o.rev = 2.6; return; } /* die Schlange dahinter macht Platz */ c.rev = 0; } else { c.s -= v; c.rev -= v; c.back = 1.3; c.lat += clamp(c.latT - c.lat, -v * .3, v * .3); this._tail(c); return; } } if (c.rev <= 0) { c.rev = -4; c.blockT = c.rw = 0; } } else if (c.rev < 0) { c.rev += dt; if (c.rev >= 0) c.rev = undefined; } c.back = 0;
    c.u += c.a * dt; if (c.u < 0) c.u = 0; if (c.u < .12 && c.a < 0) c.u = 0; const v = c.u * dt; c.s += v; let L = c.path[c.i];
    while (c.s > L.len) { if (c.i + 1 >= c.path.length) { c.s = L.len; if (c.end) c.gone = true; else this.extend(c); if (c.i + 1 >= c.path.length) { c.u = 0; break; } } c.s -= L.len; L = c.path[++c.i]; L.occ.push(c); if (!L.turn) this.extend(c); else if (!L.free) this._reserve(c, L); }
    this._tail(c); // Querversatz: weich, nie schneller als ein Viertel des Weges (im Schritttempo mit vollem Einschlag etwas mehr)
    const e = c.latT + (c.big ? this._swing(c) : 0) - c.lat, q = v * (.26 + .16 * clamp((4.2 - c.u) / 1.4, 0, 1)), m = Math.max(.02, c.quer ? Math.min(q, 1.8 * dt) : c.slow === 3 ? q + v * .16 * clamp(2.8 - c.u, 0, 1) : q), want = clamp(e * 1.6 * dt, -m, m); c.latV += (want - c.latV) * Math.min(1, dt * 5); if (Math.abs(e) < .01 || v === 0) c.latV = 0; c.lat += clamp(c.latV, -m, m); if (c.quer && Math.abs(c.lat - c.latT) < .25) c.quer = 0;
  }
  /** hinter dem Wagen frei? Sonst steht der, der im Weg ist, in _bo. */
  _back(c) { const s = Math.sin(c.heading), z = Math.cos(c.heading), bx = c.R.x + s * (c.ro + 1.4), bz = c.R.z + z * (c.ro + 1.4); this._bo = null; for (const o of this.cars) if (o !== c && !o.off && Math.min((o.F.x - bx) ** 2 + (o.F.z - bz) ** 2, (o.R.x - bx) ** 2 + (o.R.z - bz) ** 2) < 4.5) { this._bo = o; return false; } for (const o of this.obst) if (o.ref !== c && (o.x - bx) ** 2 + (o.z - bz) ** 2 < (o.r + 1) ** 2) return false; return true; }
  /** Lange Wagen holen aus: Vorderachse nach außen, damit die Hinterachse nicht über die Ecke fährt */
  _swing(c) { const N = this.net, L = c.path[c.i], k = wrap(N.angle(L, c.s + 1.5) - N.angle(L, c.s - 1.5)) / 3, o = clamp(-k * c.wb * c.wb * .2, -.8, .8); return c.sw = (c.sw ?? 0) + (o - (c.sw ?? 0)) * .08; }
  _tail(c) { for (; c.tail < c.i;) { const r = this._pos(c, c.tail) - c.wb - c.ro, L = c.path[c.tail]; if (r <= L.len) break; const q = L.occ.indexOf(c); if (q >= 0) L.occ.splice(q, 1); if (L.turn && c.res.delete(L)) this.node(L.node).inside.delete(c.id * 1e5 + L.node); c.tail++; } if (c.tail > 5) { c.path.splice(0, c.tail - 1); c.i -= c.tail - 1; c.tail = 1; } }
  /** Lage aus Spur und Schleppkurve: F Vorderachse, R Hinterachse, heading, pitch */
  pose(c, dt) {
    const N = this.net, L = c.path[c.i], F = c.F, R = c.R; N.at(L, c.s, F); const h = N.angle(L, c.s); if (c.lat) { F.x -= Math.cos(h) * c.lat; F.z += Math.sin(h) * c.lat; }
    if (c.back) { let j = c.i, s = c.s - c.wb; while (s < 0 && j > 0) s += c.path[--j].len; if (s >= 0) { N.at(c.path[j], s, R); const g = N.angle(c.path[j], s); R.x -= Math.cos(g) * c.lat; R.z += Math.sin(g) * c.lat; } }
    let dx = F.x - R.x, dz = F.z - R.z, l = Math.hypot(dx, dz) || 1; R.x = F.x - dx / l * c.wb; R.z = F.z - dz / l * c.wb; const o = c.heading; c.heading = Math.atan2(-dx, -dz); if (dt) c.yawRate = wrap(c.heading - o) / dt;
    let j = c.i, s = c.s - c.wb; while (s < 0 && j > 0) s += c.path[--j].len; R.y = N.at(c.path[j], Math.max(0, s), this._o).y; c.pitch = Math.atan2(F.y - R.y, c.wb); c.steer = clamp(-wrap(h - c.heading) - (c.u > .5 && dt ? Math.atan(c.latV / (c.u * dt)) : 0), -.7, .7); // echter Radeinschlag, rechts positiv
  }
  /** Fahrzeug läuft gerade frei (Physik): Weglage aus der echten Lage bestimmen */
  sync(c, x, z, heading, u) {
    const h2 = c.l / 2 - c.fo, h3 = c.l / 2 - c.ro, fx = x - Math.sin(heading) * h2, fz = z - Math.cos(heading) * h2, N = this.net; let b = null, m = 1e9; for (let j = Math.max(0, c.i - 1); j < Math.min(c.path.length, c.i + 4); j++) { const q = N.project(c.path[j], fx, fz); if (q.dist < m - .05) { m = q.dist; b = [j, q.s]; } }
    c.i = b[0]; c.tail = c.i; c.s = b[1]; c.u = Math.max(0, u); c.heading = heading; c.F.x = fx; c.F.z = fz; c.R.x = x + Math.sin(heading) * h3; c.R.z = z + Math.cos(heading) * h3; const L = c.path[c.i], a = N.angle(L, c.s); N.at(L, c.s, this._o); c.lat = -(fx - this._o.x) * Math.cos(a) + (fz - this._o.z) * Math.sin(a); c.off2 = m; c.herr = wrap(heading - a); this.extend(c);
  }
  /** Physik -> Schiene, ohne Sprung (Querversatz läuft weich aus) */
  attach(c) { c.mode = 'rail'; c.latV = 0; c.tail = c.i; const L = c.path[c.i]; if (!L.occ.includes(c)) L.occ.push(c); if (L.turn) this._reserve(c, L); c.next = 0; }
  detach(c) { this.lift(c); c.tail = c.i; c.mode = 'phys'; }

  // --- Entscheiden ---
  think(c, dt) {
    const eng = c.mode === 'rail' ? this.spurwechsel(c) : null, N = this.net, L = c.path[c.i], u = c.u, amax = c.panic > 0 ? c.acc * 1.6 : c.siren ? c.acc * 1.4 : c.acc, k = c.panic > 0 ? 1.4 : c.siren ? 1.7 : c.vk, look = 14 + u * 2 + u * u / 4.2; let why = null, a, D, j; if (c.panic > 0) c.panic -= dt; if (c.path.length - c.i < 40) this.extend(c); // auf langen Straßen rechtzeitig weiterplanen
    // freie Fahrt mit Kurventempo voraus
    const top = Math.min(c.k.v, L.turn ? 99 : L.vmax * k); let v = Math.min(top, N.speedAt(L, c.s) * k); D = L.len - c.s; for (j = c.i + 1; j < c.path.length && D < look + 20; j++) { v = Math.min(v, Math.sqrt((c.path[j].v[0] * (c.path[j].turn ? Math.min(k, 1.12) : k)) ** 2 + 4.2 * Math.max(0, D))); D += c.path[j].len; }
    if (c.slow || Math.abs(c.lat) > .5 && !c.quer) v = Math.min(v, c.slow === 3 ? 1.9 : c.slow === 2 ? 4.4 : 6.8); if (eng && L.len - c.s < 60) v = Math.min(v, Math.max(5, (eng.u ?? u) - 2)); /* keine Lücke: etwas zurückfallen lassen */ if (c.limit) v = Math.min(v, c.limit); a = v > u ? amax * Math.max(.1, 1 - (u / Math.max(v, .5)) ** 4) : clamp((v - u) / .5, -4.5, 0); if (v > u) a = Math.min(a, (v - u) / .4);
    // Vordermann
    const g = this.leader(c, look); c.lead = g ? g.o : null; if (g) { const q = this.idm(c, amax, Math.max(.05, g.g), g.o.u); if (q < a) { a = q; if (g.g < 6 && g.o.u < .5) why = 'stau'; } }
    // Haltepunkte: Kreuzung, Schranke, Haltestelle, Hindernis
    let stop = 1e9, sw = null, drauf = -1e9; const z = this.reiss(c, look); if (z) { const q = Math.max(this.idm(c, amax, Math.max(.3, z.g), z.o.u), -1.4 - 6.6 * clamp(1 - (z.X - u * u / 9) / 14, 0, 1)); if (q < a) { a = q; if (u < .5) { why = 'stau'; c.lead = z.o; } } if (z.g < 1) { stop = Math.max(0, z.X); sw = 'stau'; c.lead = z.o; } } /* noch nebeneinander: sanft, je näher die Engstelle, desto entschiedener */ const bd = u * u / 5 + u * .6 + 3.5; D = -(c.s + c.fo); let first = null;
    for (j = c.i; j < c.path.length && D < look; D += c.path[j].len, j++) { const S = c.path[j];
      for (const q of S.gates) { const y = D + q.s, z = D + q.z; if (y < 3.2) { if (z > -c.l) drauf = z + 9; continue; } if (y > look || y < drauf) continue; if (q.g.closed) { if (y - 5 < stop) { stop = y - 5; sw = 'schranke'; } } else if (g && g.g > y - 5 && g.g - z < c.l + 4 && g.o.u < 1 && y - 5 < stop) { stop = y - 5; sw = 'stau'; } }
      if (c.hold && c.hold.L === S && (j > c.i || c.hold.s > c.s - 1.5)) { const y = D + c.hold.s + c.fo; if (y < stop) { stop = y; sw = 'halt'; } }
      if (!S.turn || j === c.i) continue; if (S.free) { if (this.rot(c, S, D - .5) && D > -.3) { this._zurueck(c, j); if (D - .5 < stop) { stop = D - .5; sw = 'rot'; } break; } continue; } if (!first) first = { S, D, j }; const eng = S.a.fehl, H = eng && j - 2 >= c.i && c.path[j - 2].free && D - .5 - eng > u * u / 4.6 - .6 ? D - .5 - eng : D - .5; /* sehr kurzes Stück vor der Kreuzung: schon davor halten, sonst steht die Front im Weg der Abbieger */ if (c.res.has(S)) { const nein = D > .6 && D - .5 > u * u / 9 ? this.rot(c, S, D - .5) ? 'rot' : this.gast && this.kreuzt(c, S, D - .5) ? 'warten' : null : null; if (nein) { this._zurueck(c, j); if (H < stop) { stop = H; sw = nein; } break; } continue; } /* zugesagt, aber noch nicht drin: Rot und Spieler können noch dazwischenkommen */ if (D - .5 > bd + 14) break; const q = this.canGo(c, S, j, D - .5, 0); if (q && q !== 'rot') { const z = this._room(c, S); if (z && D > z) { if (D - z - .5 < stop) { stop = D - z - .5; sw = q; } break; } } if (!q) { if (D - .5 <= bd) this._reserve(c, S); continue; } if (H < stop) { stop = H; sw = q; } break; }
    this._approach(c, first); if (c.stop) { stop = Math.min(stop, u * u / 5); sw = 'halt'; }
    // Hindernisse neben und vor dem Wagen
    if (c.near) { const o = this.scan(c, clamp(look, 42, 60), dt); if (o < stop) { stop = o; sw = 'hindernis'; } if (c.dyn < 0) a = Math.min(a, c.dyn); } else { c.latT = 0; c.blockT = 0; c.slow = 0; c.rev = undefined; }
    if (stop < 1e8) { const y = Math.sqrt(2 * (c.big ? 1.7 : 2.1) * Math.max(0, stop - .15)), q = stop < .1 && u > .5 ? -7.5 : clamp((y - u) / .3, -7.5, amax); if (q < a) { a = q; if (stop < 8 || u < 1) why = sw; } if (stop <= .15 && u < .3) a = -1; }
    // Ruck begrenzen, außer in Not
    const up = 5 * dt + .05, dn = (a < -4 ? 60 : 9) * dt + .05; c.a = clamp(a, c.a - dn, Math.max(c.a, -.4) + up); if (u === 0 && a <= .05) c.a = Math.min(0, a);
    c.brake = c.a < -.5 || u < .15 && c.a <= 0; c.why = u < .4 ? why : null; c.wait = u < .25 && why ? c.wait + dt : u > 1 ? 0 : c.wait;
    let b = 0; if (first && first.S.blink && first.D < 34 + u) b = first.S.blink; if (L.turn && L.blink) b = L.blink; if (c.will) b = c.will; if (Math.abs(c.latT - c.lat) > .5) b = Math.sign(c.latT - c.lat); if (c.hold && sw === 'halt') b = -1; c.blink = c.warn ? 2 : b;
    if (c.wait > 4 && g && why === 'stau' && g.o.why === 'hindernis' && g.o.wait > 5 && this.rnd() < .02) this.honk(c, 'stau');
  }
  honk(c, why) { if (this.now < c.honk) return; c.honk = this.now + 3 + this.rnd() * 6; this.env.onHonk?.(c, why); }
  idm(c, amax, g, v) { const u = c.u, b = 2.3, s = 1.7 + (c.big ? .5 : 0) + Math.max(0, u * c.T * (c.panic > 0 ? .6 : 1) + u * (u - v) / (2 * Math.sqrt(amax * b))); return clamp(amax * (1 - (s / g) ** 2), -8, amax); }
  leader(c, look) {
    let D = -(c.s + c.fo), b = null, m = look; for (let j = c.i; j < c.path.length && D < m; D += c.path[j].len, j++) { const L = c.path[j]; for (let q = 0; q < L.occ.length; q++) { const o = L.occ[q]; if (o === c) continue; let z = o.i; while (z > o.tail && o.path[z] !== L) z--; if (o.path[z] !== L) continue; const p = this._pos(o, z); if (j === c.i && (p < c.s || p === c.s && o.id > c.id)) continue; if (Math.abs(o.lat - c.lat) > (o.w + c.w) / 2 + .25 && Math.abs(o.latT - c.latT) > 1) continue; const y = D + p - o.wb - o.ro; if (y < m) { m = y; b = o; } } }
    if (!b) return null; const r = this._g ??= {}; r.g = m; r.o = b; return r;
  }
  /** Biegt gerade ein langer Wagen in unsere Straße ein? Dann weiter hinten halten. */
  _room(c, T) { for (const o of this.node(T.node).inside.values()) if (o.c !== c && o.c.big && o.T.b.d === (T.a.d ^ 1) && Math.abs(o.T.angle) > .5) return 6.5; return 0; }
  /** Zusage ab path[j] zurückgeben (noch nicht eingefahren) */
  _zurueck(c, j) { for (; j < c.path.length; j++) { const T = c.path[j]; if (T.turn && c.res.delete(T)) this.node(T.node).inside.delete(c.id * 1e5 + T.node); } }
  /** Steht am Ende von T.a eine Ampel, die c jetzt anhält? D = Weg bis zur Haltlinie. Gilt auch an Knoten ohne Querverkehr (Fußgängerampel, Haltlinie vor der eigentlichen Kreuzung). */
  rot(c, T, D) { if (c.siren || T.ohneAmpel) return false; const s = this.env.signal?.(T.node, T.a.d, T) ?? null; if (s === null) { T.ohneAmpel = true; return false; } return s === 'r' || s === 'y' && D > c.u * c.u / 6; }
  _reserve(c, T) { if (c.res.has(T)) return; c.res.add(T); this.node(T.node).inside.set(c.id * 1e5 + T.node, { c, T }); }
  _approach(c, f) { const T = f && f.D < 95 ? f.S : null; if (c.nxt && c.nxt.T !== T) { this.node(c.nxt.T.node).app.delete(c); c.nxt = null; } if (T) { if (!c.nxt) { c.nxt = { T, D: 0, t: this.now }; this.node(T.node).app.add(c); } c.nxt.D = f.D; } }
  /** Darf c in die Kurve T einfahren? null = ja, sonst Grund */
  canGo(c, T, j, D, deep) {
    const n = this.node(T.node), sig = c.siren ? null : this.env.signal?.(T.node, T.a.d, T) ?? null; if (sig === 'r' || sig === 'y' && D > c.u * c.u / 6) return 'rot'; if (this.gast && !c.siren && this.kreuzt(c, T, D, sig)) return 'warten';
    // hinter der Kreuzung genug Platz?
    let y = 0; for (let q = j + 1; q < c.path.length && y < c.l + 2.5; y += c.path[q].len, q++) for (const o of c.path[q].occ) { if (o === c || o.u > 1.6 || o.a > .6) continue; let z = o.i; while (z > o.tail && o.path[z] !== c.path[q]) z--; if (y + this._pos(o, z) - o.wb - o.ro < c.l + 2.2) { if (c.ghost !== 'stau') return 'stau'; } }
    for (const o of n.inside.values()) if (o.c !== c && (this.net.conflict(T, o.T) || (c.big || o.c.big) && Math.abs(T.angle) > .5 && T.a.d === (o.T.b.d ^ 1) && o.T.a.d === (T.b.d ^ 1))) { if (c.ghost === 'innen' && o.c.u < .1) continue; return 'innen'; }
    // Kommt uns gleich hinter der Ecke jemand auf unserer Seite entgegen (überholt Geparktes)? Dann draußen warten.
    if (c.wait < 14 && !T.b.edge.ow) { const G = this.net.lanes.get((T.b.d ^ 1) * 8); if (G) for (const o of G.occ) if (o.raus && o.lat > .3 && o !== c && this.net.project(T.b, o.raus.x, o.raus.z).s < c.l + 4) return 'platz'; }
    if (c.big && Math.abs(T.angle) > .5 && c.wait < 9 && !T.b.edge.ow) for (const o of n.app) if (o !== c && o.nxt.T.a.d === (T.b.d ^ 1) && o.nxt.D < 6 && !o.res.has(o.nxt.T)) return 'platz'; // langer Wagen: Ecke muss frei sein
    if (n.app.size > 1 && !c.siren) { const t = this.dauer(c, Math.max(0, D) + T.len + c.l * .7);
      for (const o of n.app) { if (o === c || o.res.has(o.nxt.T) || !this.net.conflict(T, o.nxt.T)) continue; if (o.siren) { if (o.nxt.D < 60) return 'warten'; continue; } if (!this.net.yields(T, o.nxt.T, sig)) continue; if (o.u < 1 && (o.why === 'rot' || o.why === 'stau' && o.nxt.D > 2 || o.why === 'schranke' || o.why === 'halt' || o.why === 'platz' || o.why === 'hindernis')) continue; if (sig && this.env.signal(T.node, o.nxt.T.a.d, o.nxt.T) === 'r') continue;
        const e = o.nxt.D / Math.max(o.u, 3); if (e < t + (T.b === o.nxt.T.b ? 1.6 : .9)) { if (c.go > this.now && o.u < 1) continue; return 'warten'; } } }
    // kurzes Zwischenstück: nur einfahren, wenn auch die nächste Kreuzung frei ist
    const B = c.path[j + 1], T2 = c.path[j + 2]; if (deep < 2 && T2 && !T2.free && B.len < c.l + 2 && c.wait < 14 && !c.res.has(T2)) { const q = this.canGo(c, T2, j + 2, D + T.len + B.len, deep + 1); if (q) return q; if (D < c.u * c.u / 5 + c.u * .6 + 3.5) this._reserve(c, T2); } return null;
  }
  /** Sekunden, die c aus der jetzigen Fahrt für X Meter braucht */
  dauer(c, X) { const vm = Math.max(c.u, 7), am = Math.max(1, c.acc * .85), ta = (vm - c.u) / am, xa = (vm + c.u) / 2 * ta; return X < xa ? (Math.sqrt(c.u * c.u + 2 * am * X) - c.u) / am : ta + (X - xa) / vm; }
  /** Kommt c in der Kurve T dem Spieler in die Quere? gast (setzt traffic.js alle 0,1 s) = { x, z, fx, fz, u, w, an: Map Knoten -> { D, L, rot } }.
   *  Erstens Vorfahrt: Der Spieler fährt nicht auf der Schiene, steht also in keiner Knotenliste; Schwalben müssen trotzdem genauso gelten wie Autos.
   *  Zweitens Notwehr: Wer nicht mehr anhalten kann, dem fährt niemand vor die Räder, auch wenn er bei Rot kommt. */
  kreuzt(c, T, D, sig = c.siren ? null : this.env.signal?.(T.node, T.a.d, T) ?? null) {
    const g = this.gast; if (g.u < 1) return false; const N = this.net, q = g.an.get(T.node), X = Math.max(0, D);
    if (q && q.d !== T.a.d && !q.rot && q.D > -2) { let t = -1; for (const B of q.B) { if (!N.conflict(T, B) || !N.yields(T, B, sig)) continue; if (t < 0) t = this.dauer(c, X + T.len + c.l * .7); if (Math.max(0, q.D) / Math.max(g.u, 4) < t + (T.b === B.b ? 2.4 : 1.5)) return true; } }
    const dx = g.x - c.F.x, dz = g.z - c.F.z; if (dx * dx + dz * dz > 3600) return false; const hx = -Math.sin(c.heading), hz = -Math.cos(c.heading), gl = g.fx * hx + g.fz * hz; if (gl > .8) { const l = dx * hz - dz * hx, f = dx * hx + dz * hz; if (f > c.fo + 3 || f < -c.l - 14 || Math.abs(T.angle) < .4 || l * T.angle < 0 || Math.abs(l) < c.w / 2) return false; } // gleiche Richtung: nur wer in der Kurve neben uns fährt
    const R = g.u * g.u / 8 + 2.5; for (let i = 0; i < T.n; i += 2) { const x = T.x[i] - g.x, z = T.z[i] - g.z, f = x * g.fx + z * g.fz; if (f < -1 || f > R || Math.abs(x * g.fz - z * g.fx) > c.w / 2 + g.w / 2 + .5) continue; if (Math.abs(this.dauer(c, X + i * T.ds) - f / g.u) < 1.5) return true; } return false;
  }
  /** Hindernisse (Personen, Spieler, Geparktes, Wracks, Entgegenkommende auf unserer Spur) im Fahrschlauch. Setzt c.latT zum Ausweichen, gibt Abstand bis zum Haltepunkt zurück */
  scan(c, look, dt) {
    const O = this.obst, near = this._n ??= []; near.length = 0; const hx = -Math.sin(c.heading), hz = -Math.cos(c.heading), R = look + 6, R2 = R * R; for (let i = 0; i < O.length; i++) { const o = O[i], dx = o.x - c.F.x, dz = o.z - c.F.z; if (dx * dx + dz * dz > R2 || dx * hx + dz * hz < -c.l - 3 || o.ref === c || o.ref === c.v || Math.abs(o.y - c.F.y) > 3) continue; near.push(o); }
    c.slow = 0; c.dyn = 0; c.raus = null; c.okD = Math.max(-9, (c.okD ?? -9) - c.u * dt); if (!near.length) { c.latT = 0; c.side = 0; c.blockT = 0; return 1e9; }
    // Stützpunkte des Wegs vom Heck bis zur Sichtweite
    const N = this.net, P = this._p, st = Math.max(1.4, (look + c.wb + c.ro + c.fo) / 62); let n = 0, j = c.i, s = c.s - c.wb - c.ro; while (s < 0 && j > 0) s += c.path[--j].len; for (let d = -c.l; d < look && n < 64; d += st, s += st) { while (s > c.path[j].len && j + 1 < c.path.length) s -= c.path[j++].len; const p = P[n++], a = N.angle(c.path[j], Math.max(0, s)); N.at(c.path[j], Math.max(0, s), this._o); p.x = this._o.x; p.z = this._o.z; p.lx = -Math.cos(a); p.lz = Math.sin(a); p.d = d; }
    const hw = c.w / 2, S = c.seg, e = S.edge, two = !e.ow, off = N.offset(S.d, S.k), /* in der Kurve gilt die Spur, auf die sie führt */ curb = Math.max(.05, e.w / 2 - off - hw + .38), left = S.turn ? 1.6 : e.w / 2 + off - hw - .05, tight = clamp((c.blockT - 6) / 8, 0, 1), stat = this._st ??= []; stat.length = 0; let block = 1e9, bl = null, Tmax = 9, Tmin = -9, dyn = 1e9;
    for (const o of near) {
      let b = 0, m = 1e9; for (let i = 0; i < n; i += 3) { const d = (P[i].x - o.x) ** 2 + (P[i].z - o.z) ** 2; if (d < m) { m = d; b = i; } } for (let i = Math.max(0, b - 2), z = Math.min(n - 1, b + 2); i <= z; i++) { const d = (P[i].x - o.x) ** 2 + (P[i].z - o.z) ** 2; if (d < m) { m = d; b = i; } }
      const p = P[b], fx = -p.lz, fz = p.lx, ol = (o.x - p.x) * p.lx + (o.z - p.z) * p.lz, al = (o.x - p.x) * fx + (o.z - p.z) * fz; if (Math.abs(ol) > 7 || Math.abs(al) > 3) continue; const d = p.d + al, vl = o.vx * p.lx + o.vz * p.lz, va = o.vx * fx + o.vz * fz, soft = o.kind === 'ped' || o.kind === 'player' || o.kind === 'animal', mg = soft ? .55 : .2 - tight * .3 + (o.weit ?? 0);
      // Moped neben uns: nicht hineinziehen. Holt es auf, während wir vorbeifahren, darf es vor.
      if (o.gast && d < 1.2 && d > -c.l - 1.2 && Math.abs(ol - c.lat) > hw * .8) { if (ol < c.lat) Tmin = Math.max(Tmin, ol + o.r + .7 + hw); else Tmax = Math.min(Tmax, Math.max(-curb, ol - o.r - .5 - hw)); if (o.still <= 1.2) { if (ol < c.lat && c.lat > .4 && va > 1 && d > -c.l * .7) dyn = Math.min(dyn, -1.8); continue; } }
      const fest = o.ref instanceof Car && o.ref.wait > 3 && o.ref.u < .2 && -Math.sin(o.ref.heading) * fx - Math.cos(o.ref.heading) * fz < -.5; // steht uns quer entgegen und kommt selbst nicht weiter: umfahren, wenn Platz ist
      if (o.still > (soft ? 6 : 1.2) || fest) { if (d > -c.l - o.r) { const q = this._q[stat.length] ??= {}; q.o = o; q.d = d; q.ol = ol; q.r = o.r + mg; if (o.weit) q.r = o.r + clamp(left - ol - o.r - hw - .05, Math.min(mg, .4), mg); /* so viel Abstand, wie die Straße hergibt */ stat.push(q); } continue; }
      if (!soft && va < -.4 && two) { if (d > -c.l * .6 && Math.abs(ol - Math.min(c.lat, 0)) < hw + o.r + .15 || ol > 0 && ol - o.r - hw - (o.gast ? .62 : .12) < 0) { let T = ol - o.r - hw - .1; if (o.gast) T = Math.max(T - .5, Math.min(T, -curb)); /* dem Moped Platz machen */ if (T >= -curb - tight * .4 && ol > .2) { Tmax = Math.min(Tmax, T); c.slow = 1; } else if (d > 0 && c.blockT < 14) { let z = Math.max(0, (d - o.r) * .45 - 1); const w = o.ref?.raus; if (w) { const g = (w.x - c.F.x) * hx + (w.z - c.F.z) * hz - c.fo - 1; z = g > 0 ? g : 0; if (g < 0 && g > -14 && c.u < .3 && c.blockT > .7 && c.rev === undefined) c.rev = Math.min(8, 1 - g); /* mitten in der Engstelle: ein Stück zurück */ } if (z < block) { block = z; bl = o; } } } continue; } // Entgegenkommender auf unserer Seite: nach rechts, sonst anhalten
      if (d < .1 - (soft ? .4 : 0)) continue; const tt = clamp((d - o.r) / Math.max(c.u, 2.5), 0, soft ? 2.6 : 1.2), q = ol + vl * tt, cur = Math.abs(ol - c.lat) < hw + o.r + mg, will = Math.abs(q - c.lat) < hw + o.r + mg || (ol - c.lat) * (q - c.lat) < 0; if (!cur && !will) continue;
      if (va > .8 && !soft) { const g = d - o.r - (o.gast ? 2.2 : 1), y = this.idm(c, c.acc, Math.max(.05, g), va); if (y < 0) { dyn = Math.min(dyn, y); if (g < 4) { bl = o; } } continue; } const z = Math.max(0, d - o.r - (soft ? 1.3 : o.gast ? this.gast?.still > this.gast?.geduld ? 7.4 : this.gast?.wartet ? 2.4 : 4.4 : 1)); if (z < block) { block = z; bl = o; }
    }
    // Stehendes: links oder rechts vorbei?
    stat.sort((a, b) => a.d - b.d); const reach = Math.max(15, c.u * 2.6) + 6; let T = 0, first = null, side = c.side, wall = null; const base = Math.min(0, Tmax);
    for (const q of stat) { if (Math.abs(q.ol - T) >= hw + q.r || q.d - q.o.r > reach) continue; const L = q.ol + q.r + hw + .05, Q = q.ol - q.r - hw - .05, okL = L <= left, okR = Q >= -curb; if (!okL && !okR) { wall = q; break; } first ??= q; if (!side) side = okR && (!okL || Math.abs(Q) <= Math.abs(L)) ? -1 : 1; if (side > 0 ? !okL : !okR) side = -side; T = side > 0 ? Math.max(T, L) : Math.min(T, Q); }
    if (wall) { const z = Math.max(0, wall.d - wall.o.r - 3.4); if (wall.d > 0 && z < block) { block = z; bl = wall.o; } }
    if (first) { let row = first.d + first.o.r; for (const q of stat) if (Math.abs(q.ol) < hw + q.r && q.d > first.d && q.d - q.o.r - row < c.l + 9) row = Math.min(45, Math.max(row, q.d + q.o.r)); const inside = first.d < first.o.r + .5, avail = e.w / 2 + .38 + off - T - hw, // Platz, der dem Gegenverkehr bliebe
        voll = !inside && !S.turn && Math.abs(T) > .9 && Math.abs(T - c.lat) > Math.abs(T) - .5 && N.count(S.d) > 1 ? this.luecke(c, T, null, .1) : null; // auf die Nachbarspur nur, wenn dort niemand kommt
      if (voll || T > Tmax + .02 && !inside && Tmax < 9 || two && !S.turn && T > .1 && !inside && row > c.okD + 1 && !(this.oncoming(c, Math.max(8, first.d + 4, row) + c.l + 8, avail, row, first.o.weit > .5 ? 4.6 : 6.8) && (c.okD = row, true)) && first.d - first.o.r > c.okD) { const z = Math.max(0, first.d - first.o.r - (first.o.weit > .5 ? 7.4 : 3.4)); /* genug Anlauf, um am Moped vorbeizuziehen */ if (z < block) { block = z; bl = first.o; } T = Math.min(c.okD > 1 ? c.lat : 0, Tmax); if (z < .5) side = 0; }
      else { const weit = first.o.weit > .5; if (Tmax < T && !inside) T = Math.max(Tmax, c.lat - .2); const need = Math.abs(T - c.lat) < .3 ? 0 : Math.abs(T - c.lat) / (c.u < 3 ? weit ? .48 : .38 : .24) + (weit ? 1 : 0), room = first.d - first.o.r - .3; if (!inside && need > .8 && room < need) { const z = Math.max(0, room - .4), zu = weit && room < 1 && Math.abs(first.ol - c.lat) < hw + first.o.r + .3; /* so käme die Ecke ans Moped: erst zurück */ if (z < block) { block = zu ? 0 : z < 1.2 && c.u < .4 ? .9 : z; bl = first.o; } if (room < 1.4 && c.u < .3) c.rev ??= weit ? 3.4 : 2.6; } if (weit) c.slow = room < 8 && Math.abs(T - c.lat) > .5 && !inside ? 3 : 2; } if (two && T > .1) { const q = P[Math.min(n - 1, Math.ceil((Math.max(row, c.okD) + 2 * c.l + 2) / st))]; c.raus = c.rp ??= { x: 0, z: 0 }; c.raus.x = q.x; c.raus.z = q.z; } if (two && T > .1 && !S.turn && c.blockT < 20) { const g = this.gegenueber(c, S, avail, Math.max(c.okD, row) + c.l); if (this._go && g - 1.5 < block) { block = Math.max(0, g - 1.5); bl = this._ob ??= { kind: 'car' }; bl.ref = this._go; if (g < 3 && c.lat > .4 && c.u < .3 && c.blockT > 3 && c.rev === undefined) c.rev = 8; /* neben der Reihe Auge in Auge: Wer draußen ist, setzt zurück */ } } c.latT = T; c.side = side; c.slow ||= 1; }
    else { c.latT = Math.min(0, base); c.side = 0; if (two && !S.turn && c.lat > .35 && c.blockT < 20) { const g = this.gegenueber(c, S, e.w / 2 + .38 + off - c.lat - hw, c.lat / .26 + 2.5); if (this._go && g - 1.5 < block) { block = Math.max(0, g - 1.5); bl = this._ob ??= { kind: 'car' }; bl.ref = this._go; } } } // beim Einordnen steht schon einer da
    if (c.lat > .4 && c.latT < c.lat - .3 && c.u < .3 && c.blockT > 4 && c.rev === undefined && block < 1.5) c.rev = 3; // halb auf der Gegenspur festgefahren: zurück und einordnen
    if (Tmin > c.latT) c.latT = Math.max(c.latT, Math.min(Tmin, Math.max(c.lat, .35), Math.max(left, c.lat)));
    if (dyn < 1e8 && dyn < 0) { c.dyn = dyn; } else c.dyn = 0;
    if (bl?.gast && this.gast?.wartet) c.blockT = 0; else if (bl && c.u < .5 && block < 5) { c.blockT += dt; c.blocker = bl; if (c.blockT > c.patience) this.honk(c, bl.kind); } else if (c.u > 1.2) c.blockT = Math.max(0, c.blockT - dt * 3); return block;
  }
  /** Gegenspur auf len Metern frei? Fahrzeuge, die in avail m Breite passen, stören nicht (beide rücken zusammen). vm = Tempo beim Vorbeifahren (davon hängt ab, wie lange die Gegenspur frei sein muss). row = Ende der Reihe: Wer davor steht und wartet, versperrt den Weg. */
  /** Weg bis zum nächsten Entgegenkommenden, an dem wir nicht vorbeikommen (höchstens weit); der Wagen steht danach in _go */
  gegenueber(c, S, avail, weit) { const N = this.net; this._go = null; for (let k = N.count(S.d ^ 1) - 1; k >= 0; k--) { const G = N.lanes.get((S.d ^ 1) * 8 + k); if (G) for (const o of G.occ) { if (this.passt(o, avail, S.edge, c)) continue; let z = o.i; while (z > o.tail && o.path[z] !== G) z--; const g = S.len - this._pos(o, z) - c.s - o.fo - c.fo; if (g > -1 && g < weit) { weit = g; this._go = o; } } } return weit; }
  /** Kommt o auf der Gegenspur (Kante e) an uns vorbei, wenn ihm avail Meter bleiben? Wer schon steht, rückt nicht mehr zur Seite. */
  passt(o, avail, e, c) { return o.w + .4 < avail && (o.u > .8 || c.blockT > 12 || avail - e.w / 2 + this.net.offset(e.i * 2, o.seg.k) - o.w / 2 - o.lat - .38 > .08); }
  oncoming(c, len, avail, row = 0, vm = 6.8) {
    const t = len / clamp(c.u, Math.min(vm, 4.5), vm), N = this.net; let D = -c.s; for (let j = c.i; j < c.path.length && D < len + 60; D += c.path[j].len, j++) { const L = c.path[j]; if (L.turn || L.edge.ow) continue; for (let k = N.count(L.d ^ 1) - 1; k >= 0; k--) { const q = N.lanes.get((L.d ^ 1) * 8 + k); if (!q) continue; for (const o of q.occ) { if (this.passt(o, avail, L.edge, c) && !(o.latT > .15)) continue; let z = o.i; while (z > o.tail && o.path[z] !== q) z--; const p = L.len - this._pos(o, z), d = D + p; if (d <= -4 || d >= len + o.u * t + 6) continue; if (o.why === 'hindernis' && o.wait > 1.2) { const eng = d < row + 3.5 && c.wait < 20; if (!eng && (this.now - (o.eng ?? -9) < .8 || o.wait < c.wait || o.wait === c.wait && o.id > c.id)) continue; if (eng) c.eng = this.now; } return false; }
      if (D + L.len < len + 20) for (const o of this.node(N.from(q.d)).inside.values()) if (o.T.b === q && o.c.path[o.c.i] === o.T && !(o.c.w + .4 < avail)) return false; } } // biegt gerade zu uns ein
    for (const o of this.obst) { if (o.kind !== 'player' && o.kind !== 'car' || o.ref instanceof Car && o.ref.mode === 'rail' || Math.hypot(o.vx, o.vz) < 1) continue; const dx = o.x - c.F.x, dz = o.z - c.F.z, f = -dx * Math.sin(c.heading) - dz * Math.cos(c.heading), l = -dx * Math.cos(c.heading) + dz * Math.sin(c.heading), vf = -o.vx * Math.sin(c.heading) - o.vz * Math.cos(c.heading); if (f > -4 && f < len - vf * t + 5 && l > .8 && l < 6 && vf < 1) return false; } return true;
  }
  /** Wagen, die neben ihrer Spur fahren oder auf einer schmalen Straße entgegenkommen, sind für den Gegenverkehr Hindernisse. Der Rufer leert obst vorher (nur eigene Einträge bleiben hinten). */
  passers() { const O = this.obst; let k = 0; for (const c of this.cars) { if (c.off || !c.near || c.mode !== 'rail' || c.lat < .22 && (c.seg.edge.w >= 4.1 || c.seg.edge.ow)) continue; const s = Math.sin(c.heading), z = Math.cos(c.heading), r = c.w / 2, h = (c.l - c.w) / 2, mx = (c.F.x + c.R.x) / 2, mz = (c.F.z + c.R.z) / 2; for (let i = -1; i <= 1; i++) { const q = this._pp[k++] ??= { kind: 'car', still: 0 }; q.x = mx - s * h * i; q.z = mz - z * h * i; q.y = c.F.y; q.r = r; q.vx = -s * c.u; q.vz = -z * c.u; q.ref = c; O.push(q); } } }
  /** Staus auflösen: Wer am längsten wartet, darf zuerst; sonst anderer Weg; zuletzt aus dem Bild nehmen */
  _resolve() {
    for (const c of this.cars) { if (c.off || c.mode !== 'rail') continue; if (c.wait < 3 || WAITY[c.why]) { c.ghost = null; if (WAITY[c.why]) c.wait = Math.min(c.wait, 5); continue; }
      if (c.why === 'warten' && c.wait > 3.5) { let l = true; for (const o of this.node(c.nxt?.T.node ?? -1).app) if (o !== c && o.why === 'warten' && (o.wait > c.wait || o.wait === c.wait && o.id < c.id) && this.net.conflict(c.nxt.T, o.nxt.T)) l = false; if (l || c.wait > 16) { c.go = this.now + 1.5; this.stats.resolve++; } }
      if ((c.why === 'stau' && c.lead?.why !== 'rot' && c.lead?.why !== 'schranke' || c.why === 'innen') && c.wait > 12 && Math.floor(c.wait) % 6 === 0 && !c.route && c.nxt) { this.replan(c); this.stats.reroute++; }
      if (c.wait > 25) { c.ghost = c.why === 'innen' ? 'innen' : c.why === 'stau' ? 'stau' : null; if (c.ghost) this.stats.ghost++; } }
  }
}
