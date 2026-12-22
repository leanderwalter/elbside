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
  constructor(net, env = {}) { this.net = net; this.env = env; this.cars = []; this.nodes = new Map(); this.obst = []; this.now = 0; this.rnd = env.rnd ?? Math.random; this.stats = { resolve: 0, reroute: 0, ghost: 0 }; this._p = Array.from({ length: 64 }, () => ({ x: 0, z: 0, d: 0, lx: 0, lz: 0, L: null })); this._o = { x: 0, y: 0, z: 0 }; }
  node(i) { let n = this.nodes.get(i); if (!n) this.nodes.set(i, n = { i, inside: new Map(), app: new Set() }); return n; }

  // --- Einsetzen, Entfernen ---
  /** Auto auf Spur (d, k) bei s stellen */
  place(car, d, k, s, u = 0) {
    this.lift(car); const L = this.net.lane(d, k); car.path = [L]; car.i = car.tail = 0; car.s = clamp(s, 0, L.len); car.u = u; car.a = 0; car.lat = car.latT = car.latV = 0; car.plan.length = 0; car.wait = car.blockT = 0; car.why = null; car.gone = false; car.mode = 'rail'; car.hold = null; car.stop = false; car.side = 0; if (car.route) { const i = car.route.list.indexOf(d); car.route.i = i < 0 ? 0 : i; }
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
    const N = this.net, r = car.route; if (r) { const n = r.list.length, i = r.list[r.i] === d ? r.i : r.list.indexOf(d); if (i >= 0) { r.i = r.loop ? (i + 1) % n : i + 1; const q = r.list[r.i]; if (q != null && N.next(d).includes(q)) return q; } if (!r.loop && i === n - 1) { car.route = null; } }
    const l = N.next(d); if (!l.length) return -1; if (l.length === 1) return l[0]; const h = N.headEnd(d); let sum = 0; const w = this._w ??= []; w.length = 0;
    for (const q of l) { const e = N.edge(q), a = Math.abs(wrap(N.headStart(q) - h)); let c = [6, 5, 3, 1.3, .06][e.c] * (a < .45 ? 2.2 : a > 2 ? .12 : 1); if (e.w < 5) c *= car.big ? .01 : .35; if (car.big && e.c === 3) c *= .25; if (car.path.some((L) => L.d === q)) c *= .15; if (car.want) { const n = N.r.node(N.to(q)), f = N.r.node(N.from(q)), z = Math.hypot(n.x - car.want.x, n.z - car.want.z) - Math.hypot(f.x - car.want.x, f.z - car.want.z); if (z > 0) c *= .2; } w.push(c); sum += c; }
    let x = this.rnd() * sum; for (let i = 0; i < l.length; i++) if ((x -= w[i]) <= 0) return l[i]; return l[l.length - 1];
  }
  extend(car) {
    const N = this.net, need = 70 + car.u * 5; let have = -car.s; for (let j = car.i; j < car.path.length; j++) have += car.path[j].len;
    while (have < need && car.path.length < 40) {
      const A = car.path[car.path.length - 1]; if (A.turn) break; while (car.plan.length < 2) { const q = this.choose(car, car.plan.length ? car.plan[car.plan.length - 1] : A.d); if (q < 0) break; car.plan.push(q); }
      if (!car.plan.length) { car.end = true; break; } car.end = false; const d = car.plan.shift(), n = N.count(d); let k = 0; if (n > 1) { const h = car.plan.length ? wrap(N.headStart(car.plan[0]) - N.headEnd(d)) : 0; k = h > .5 ? n - 1 : h < -.5 ? 0 : Math.min(A.k, n - 1); }
      const B = N.lane(d, k), T = N.turn(A, B); car.path.push(T, B); have += T.len + B.len;
    }
  }
  /** Weg ab hier neu planen (z. B. weil es vorne nicht weitergeht) */
  replan(car) { let j = car.i; if (car.path[j].turn) j++; else if (car.res.has(car.path[j + 1])) j += 2; car.path.length = Math.min(car.path.length, j + 1); car.plan.length = 0; if (car.nxt && !car.path.includes(car.nxt.T)) { this.node(car.nxt.T.node).app.delete(car); car.nxt = null; } this.extend(car); }

  // --- Schleife ---
  step(dt) {
    this.now += dt; for (let q = 0; q < this.cars.length; q++) { const c = this.cars[q]; if (c.off) continue; if ((c.next -= dt) <= 0) { const h = c.near ? .1 : .25, el = h - c.next; c.next += h; if (c.next < 0) c.next = h * this.rnd(); this.think(c, Math.min(el, .5)); } if (c.mode === 'rail') { this.move(c, dt); this.pose(c, dt); } }
    if ((this._t = (this._t ?? 0) - dt) <= 0) { this._t = 1; this._resolve(); }
  }
  move(c, dt) {
    c.u += c.a * dt; if (c.u < 0) c.u = 0; if (c.u < .12 && c.a < 0) c.u = 0; const v = c.u * dt; c.s += v; let L = c.path[c.i];
    while (c.s > L.len) { if (c.i + 1 >= c.path.length) { c.s = L.len; if (c.end) c.gone = true; else this.extend(c); if (c.i + 1 >= c.path.length) { c.u = 0; break; } } c.s -= L.len; L = c.path[++c.i]; L.occ.push(c); if (!L.turn) this.extend(c); }
    this._tail(c); // Querversatz: weich, nie schneller als ein Viertel des Weges
    const e = c.latT + (c.big ? this._swing(c) : 0) - c.lat, m = Math.max(.02, v * .26), want = clamp(e * 1.6 * dt, -m, m); c.latV += (want - c.latV) * Math.min(1, dt * 5); if (Math.abs(e) < .01 || v === 0) c.latV = 0; c.lat += clamp(c.latV, -m, m);
  }
  /** Lange Wagen holen aus: Vorderachse nach außen, damit die Hinterachse nicht über die Ecke fährt */
  _swing(c) { const N = this.net, L = c.path[c.i], k = wrap(N.angle(L, c.s + 1.5) - N.angle(L, c.s - 1.5)) / 3, o = clamp(-k * c.wb * c.wb * .2, -.8, .8); return c.sw = (c.sw ?? 0) + (o - (c.sw ?? 0)) * .08; }
  _tail(c) { for (; c.tail < c.i;) { const r = this._pos(c, c.tail) - c.wb - c.ro, L = c.path[c.tail]; if (r <= L.len) break; const q = L.occ.indexOf(c); if (q >= 0) L.occ.splice(q, 1); if (L.turn && c.res.delete(L)) this.node(L.node).inside.delete(c.id * 1e5 + L.node); c.tail++; } if (c.tail > 5) { c.path.splice(0, c.tail - 1); c.i -= c.tail - 1; c.tail = 1; } }
  /** Lage aus Spur und Schleppkurve: F Vorderachse, R Hinterachse, heading, pitch */
  pose(c, dt) {
    const N = this.net, L = c.path[c.i], F = c.F, R = c.R; N.at(L, c.s, F); const h = N.angle(L, c.s); if (c.lat) { F.x -= Math.cos(h) * c.lat; F.z += Math.sin(h) * c.lat; }
    let dx = F.x - R.x, dz = F.z - R.z, l = Math.hypot(dx, dz) || 1; R.x = F.x - dx / l * c.wb; R.z = F.z - dz / l * c.wb; const o = c.heading; c.heading = Math.atan2(-dx, -dz); if (dt) c.yawRate = wrap(c.heading - o) / dt;
    let j = c.i, s = c.s - c.wb; while (s < 0 && j > 0) s += c.path[--j].len; R.y = N.at(c.path[j], Math.max(0, s), this._o).y; c.pitch = Math.atan2(F.y - R.y, c.wb); c.steer = clamp(-wrap(h - c.heading) * 1.4 - (c.latV / Math.max(.05, c.u * (dt || 1))) * .3 * Math.sign(1), -.6, .6);
  }
  /** Fahrzeug läuft gerade frei (Physik): Weglage aus der echten Lage bestimmen */
  sync(c, x, z, heading, u) {
    const h2 = c.wb / 2, fx = x - Math.sin(heading) * h2, fz = z - Math.cos(heading) * h2, N = this.net; let b = null, m = 1e9; for (let j = Math.max(0, c.i - 1); j < Math.min(c.path.length, c.i + 4); j++) { const q = N.project(c.path[j], fx, fz); if (q.dist < m - .05) { m = q.dist; b = [j, q.s]; } }
    c.i = b[0]; c.tail = c.i; c.s = b[1]; c.u = Math.max(0, u); c.heading = heading; c.F.x = fx; c.F.z = fz; c.R.x = x + Math.sin(heading) * h2; c.R.z = z + Math.cos(heading) * h2; const L = c.path[c.i], a = N.angle(L, c.s); N.at(L, c.s, this._o); c.lat = -(fx - this._o.x) * Math.cos(a) + (fz - this._o.z) * Math.sin(a); c.off2 = m; c.herr = wrap(heading - a); this.extend(c);
  }
  /** Physik -> Schiene, ohne Sprung (Querversatz läuft weich aus) */
  attach(c) { c.mode = 'rail'; c.latV = 0; c.tail = c.i; const L = c.path[c.i]; if (!L.occ.includes(c)) L.occ.push(c); if (L.turn) this._reserve(c, L); c.next = 0; }
  detach(c) { this.lift(c); c.tail = c.i; c.mode = 'phys'; }

  // --- Entscheiden ---
  think(c, dt) {
    const N = this.net, L = c.path[c.i], u = c.u, amax = c.panic > 0 ? c.acc * 1.6 : c.siren ? c.acc * 1.4 : c.acc, k = c.panic > 0 ? 1.4 : c.siren ? 1.7 : c.vk, look = 14 + u * 2 + u * u / 4.2; let why = null, a, D, j; if (c.panic > 0) c.panic -= dt;
    // freie Fahrt mit Kurventempo voraus
    const top = Math.min(c.k.v, L.turn ? 99 : L.vmax * k); let v = Math.min(top, N.speedAt(L, c.s) * k); D = L.len - c.s; for (j = c.i + 1; j < c.path.length && D < look + 20; j++) { v = Math.min(v, Math.sqrt((c.path[j].v[0] * (c.path[j].turn ? Math.min(k, 1.12) : k)) ** 2 + 4.2 * Math.max(0, D))); D += c.path[j].len; }
    if (Math.abs(c.lat) > .5 || Math.abs(c.latT) > .5) v = Math.min(v, c.near ? 6.5 : 8); if (c.limit) v = Math.min(v, c.limit); a = v > u ? amax * Math.max(.1, 1 - (u / Math.max(v, .5)) ** 4) : clamp((v - u) / .5, -4.5, 0); if (v > u) a = Math.min(a, (v - u) / .4);
    // Vordermann
    const g = this.leader(c, look); c.lead = g ? g.o : null; if (g) { const q = this.idm(c, amax, Math.max(.05, g.g), g.o.u); if (q < a) { a = q; if (g.g < 6 && g.o.u < .5) why = 'stau'; } }
    // Haltepunkte: Kreuzung, Schranke, Haltestelle, Hindernis
    let stop = 1e9, sw = null; const bd = u * u / 5 + u * .6 + 3.5; D = -(c.s + c.fo); let first = null;
    for (j = c.i; j < c.path.length && D < look; D += c.path[j].len, j++) { const S = c.path[j];
      for (const q of S.gates) { const y = D + q.s; if (y < 3.2 || y > look) continue; if (q.g.closed && y - 5 > -1.5) { if (y - 5 < stop) { stop = y - 5; sw = 'schranke'; } } else if (g && g.g > y && g.g - y < c.l + 6 && g.o.u < 1 && y - 5 < stop) { stop = y - 5; sw = 'stau'; } }
      if (c.hold && c.hold.L === S && (j > c.i || c.hold.s > c.s - 1.5)) { const y = D + c.hold.s + c.fo; if (y < stop) { stop = y; sw = 'halt'; } }
      if (!S.turn || j === c.i || S.free) continue; if (!first) first = { S, D, j }; if (c.res.has(S)) continue; if (D - .5 > bd + 14) break; const q = this.canGo(c, S, j, D - .5, 0); if (q && q !== 'rot') { const z = this._room(c, S); if (z && D > z) { if (D - z - .5 < stop) { stop = D - z - .5; sw = q; } break; } } if (!q) { if (D - .5 <= bd) this._reserve(c, S); continue; } if (D - .5 < stop) { stop = D - .5; sw = q; } break; }
    this._approach(c, first); if (c.stop) { stop = Math.min(stop, u * u / 5); sw = 'halt'; }
    // Hindernisse neben und vor dem Wagen
    if (c.near) { const o = this.scan(c, Math.min(60, look), dt); if (o < stop) { stop = o; sw = 'hindernis'; } } else { c.latT = 0; c.blockT = 0; }
    if (stop < 1e8) { const y = Math.sqrt(2 * (c.big ? 1.7 : 2.1) * Math.max(0, stop - .15)), q = stop < .1 && u > .5 ? -7.5 : clamp((y - u) / .3, -7.5, amax); if (q < a) { a = q; if (stop < 8 || u < 1) why = sw; } if (stop <= .15 && u < .3) a = -1; }
    // Ruck begrenzen, außer in Not
    const up = 5 * dt + .05, dn = (a < -4 ? 60 : 9) * dt + .05; c.a = clamp(a, c.a - dn, Math.max(c.a, -.4) + up); if (u === 0 && a <= .05) c.a = Math.min(0, a);
    c.brake = c.a < -.5 || u < .15 && c.a <= 0; c.why = u < .4 ? why : null; c.wait = u < .25 && why ? c.wait + dt : u > 1 ? 0 : c.wait;
    let b = 0; if (first && first.S.blink && first.D < 34 + u) b = first.S.blink; if (L.turn && L.blink) b = L.blink; if (Math.abs(c.latT - c.lat) > .5) b = Math.sign(c.latT - c.lat); if (c.hold && sw === 'halt') b = -1; c.blink = c.warn ? 2 : b;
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
  _reserve(c, T) { if (c.res.has(T)) return; c.res.add(T); this.node(T.node).inside.set(c.id * 1e5 + T.node, { c, T }); }
  _approach(c, f) { const T = f && f.D < 95 ? f.S : null; if (c.nxt && c.nxt.T !== T) { this.node(c.nxt.T.node).app.delete(c); c.nxt = null; } if (T) { if (!c.nxt) { c.nxt = { T, D: 0, t: this.now }; this.node(T.node).app.add(c); } c.nxt.D = f.D; } }
  /** Darf c in die Kurve T einfahren? null = ja, sonst Grund */
  canGo(c, T, j, D, deep) {
    const n = this.node(T.node), sig = c.siren ? null : this.env.signal?.(T.node, T.a.d, T) ?? null; if (sig === 'r' || sig === 'y' && D > c.u * c.u / 6) return 'rot';
    // hinter der Kreuzung genug Platz?
    let y = 0; for (let q = j + 1; q < c.path.length && y < c.l + 2.5; y += c.path[q].len, q++) for (const o of c.path[q].occ) { if (o === c || o.u > 1.6 || o.a > .6) continue; let z = o.i; while (z > o.tail && o.path[z] !== c.path[q]) z--; if (y + this._pos(o, z) - o.wb - o.ro < c.l + 2.2) { if (c.ghost !== 'stau') return 'stau'; } }
    for (const o of n.inside.values()) if (o.c !== c && (this.net.conflict(T, o.T) || (c.big || o.c.big) && Math.abs(T.angle) > .5 && T.a.d === (o.T.b.d ^ 1) && o.T.a.d === (T.b.d ^ 1))) { if (c.ghost === 'innen' && o.c.u < .1) continue; return 'innen'; }
    if (c.big && Math.abs(T.angle) > .5 && c.wait < 9 && !T.b.edge.ow) for (const o of n.app) if (o !== c && o.nxt.T.a.d === (T.b.d ^ 1) && o.nxt.D < 6 && !o.res.has(o.nxt.T)) return 'platz'; // langer Wagen: Ecke muss frei sein
    if (n.app.size > 1 && !c.siren) { const X = Math.max(0, D) + T.len + c.l * .7, vm = Math.max(c.u, 7), am = Math.max(1, c.acc * .85), ta = (vm - c.u) / am, xa = (vm + c.u) / 2 * ta, t = X < xa ? (Math.sqrt(c.u * c.u + 2 * am * X) - c.u) / am : ta + (X - xa) / vm;
      for (const o of n.app) { if (o === c || o.res.has(o.nxt.T) || !this.net.conflict(T, o.nxt.T)) continue; if (o.siren) { if (o.nxt.D < 60) return 'warten'; continue; } if (!this.net.yields(T, o.nxt.T, sig)) continue; if (o.u < 1 && (o.why === 'rot' || o.why === 'stau' && o.nxt.D > 2 || o.why === 'schranke' || o.why === 'halt' || o.why === 'platz' || o.why === 'hindernis')) continue; if (sig && this.env.signal(T.node, o.nxt.T.a.d, o.nxt.T) === 'r') continue;
        const e = o.nxt.D / Math.max(o.u, 3); if (e < t + (T.b === o.nxt.T.b ? 1.6 : .9)) { if (c.go > this.now && o.u < 1) continue; return 'warten'; } } }
    // kurzes Zwischenstück: nur einfahren, wenn auch die nächste Kreuzung frei ist
    const B = c.path[j + 1], T2 = c.path[j + 2]; if (deep < 2 && T2 && !T2.free && B.len < c.l + 2 && c.wait < 14 && !c.res.has(T2)) { const q = this.canGo(c, T2, j + 2, D + T.len + B.len, deep + 1); if (q) return q; if (D < c.u * c.u / 5 + c.u * .6 + 3.5) this._reserve(c, T2); } return null;
  }
  /** Hindernisse (Personen, Spieler, Geparktes, Wracks) im Fahrschlauch. Setzt c.latT zum Ausweichen, gibt Abstand bis zum Haltepunkt zurück */
  scan(c, look, dt) {
    const O = this.obst; if (!O.length && !c.side) { c.latT = 0; c.blockT = 0; return 1e9; } const near = this._n ??= []; near.length = 0; const hx = -Math.sin(c.heading), hz = -Math.cos(c.heading), R = look + 8; for (const o of O) { if (o.ref === c || o.ref === c.v) continue; const dx = o.x - c.F.x, dz = o.z - c.F.z; if (dx * dx + dz * dz < R * R && dx * hx + dz * hz > -c.l - 4 && Math.abs(o.y - c.F.y) < 3) near.push(o); }
    if (!near.length) { c.latT = 0; c.side = 0; c.blockT = 0; return 1e9; }
    // Stützpunkte des Wegs von der Hinterachse bis zur Sichtweite
    const N = this.net, P = this._p, st = Math.max(1.2, (look + c.wb + c.ro) / 62); let n = 0, j = c.i, s = c.s - c.wb - c.ro; while (s < 0 && j > 0) s += c.path[--j].len; for (let d = -c.wb - c.ro - c.fo; d < look && n < 64; d += st, s += st) { while (s > c.path[j].len && j + 1 < c.path.length) s -= c.path[j++].len; const p = P[n++], a = N.angle(c.path[j], Math.max(0, s)); N.at(c.path[j], Math.max(0, s), this._o); p.x = this._o.x; p.z = this._o.z; p.lx = -Math.cos(a); p.lz = Math.sin(a); p.d = d; p.L = c.path[j]; }
    let block = 1e9, bl = null, lo = 0, hi = 0, need = false, passD = 1e9, passO = null; const hw = c.w / 2, S = c.seg, e = S.edge, off = S.turn ? 1.2 : N.offset(S.d, S.k), curb = Math.max(.05, e.w / 2 - off - hw + .3), left = S.turn ? 1.6 : e.ow ? e.w / 2 + off - hw : e.w / 2 + off - hw - .1, own = e.ow ? left : Math.max(.15, off - hw - .1), stat = this._st ??= []; stat.length = 0;
    for (const o of near) { let b = null, m = 1e9; for (let i = 0; i < n; i++) { const d = (P[i].x - o.x) ** 2 + (P[i].z - o.z) ** 2; if (d < m) { m = d; b = P[i]; } } const ol = (o.x - b.x) * b.lx + (o.z - b.z) * b.lz, d = b.d + (o.x - b.x) * -b.lz + (o.z - b.z) * b.lx; if (Math.abs(ol) > 7) continue; const vl = (o.vx ?? 0) * b.lx + (o.vz ?? 0) * b.lz, va = (o.vx ?? 0) * -b.lz + (o.vz ?? 0) * b.lx, soft = o.kind === 'ped' || o.kind === 'player' || o.kind === 'animal', mg = soft ? .55 : .25;
      if (o.still > (soft ? 6 : 1.2)) { if (d > -c.l - o.r) stat.push({ o, d, ol, r: o.r + mg * .8 }); continue; } if (d < -c.fo + .2) continue; const tt = clamp((d - o.r) / Math.max(c.u, 2.5), 0, soft ? 2.6 : 1.2), p = ol + vl * tt, cur = Math.abs(ol - c.lat) < hw + o.r + mg, will = Math.abs(p - c.lat) < hw + o.r + mg || (ol - c.lat) * (p - c.lat) < 0; if (!cur && !will) continue;
      if (va > .8 && !soft) { const q = d - o.r - 1.2; const w = this.idm(c, c.acc, Math.max(.05, q), va); if (w < 0) { const f = q + va * va / 4.4 - 1; if (f < block) { block = Math.max(.02, f); bl = o; } } continue; } const z = Math.max(0, d - o.r - (soft ? 1.3 : 1)) * (va < -1 ? .5 : 1); if (z < block) { block = z; bl = o; } }
    // Stehendes: links oder rechts vorbei?
    stat.sort((a, b) => a.d - b.d); let T = 0, side = c.side; for (const q of stat) { if (Math.abs(q.ol - T) >= hw + q.r) continue; if (q.d - q.o.r > Math.max(16, c.u * 2.6) + 8) continue; const L = q.ol + q.r + hw + .12, Rr = q.ol - q.r - hw - .12, okL = L <= left, okR = Rr >= -curb; need = true; if (q.d < passD) { passD = q.d; passO = q; } if (!okL && !okR) { const z = Math.max(0, q.d - q.o.r - 1); if (z < block) { block = z; bl = q.o; } continue; } if (!side) side = okR && (!okL || Math.abs(Rr) <= Math.abs(L)) ? -1 : 1; if (side > 0 ? !okL : !okR) side = -side; T = side > 0 ? Math.max(T, L) : Math.min(T, Rr); }
    if (need) { if (T > own && c.lat < own + .3) { // Gegenspur nötig: nur wenn sie frei ist
        const len = Math.max(6, passD) + c.l + 14; if (!this.oncoming(c, len)) { const z = Math.max(0, passD - passO.o.r - 2.2); if (z < block) { block = z; bl = passO.o; } T = c.lat; if (z < 1) side = 0; } }
      c.latT = T; c.side = side; if (Math.abs(T - c.lat) > .35 && passD > 0) { const z = Math.max(0, passD - passO.o.r - .8), free = Math.abs(passO.ol - c.lat) - hw - passO.r + .1; if (free < 0 && z < block) block = Math.max(z, c.u > .3 || z > 1.5 ? .8 : 0) + (z < 1.5 ? .5 : 0); } }
    else { c.latT = 0; c.side = 0; }
    if (bl && c.u < .5 && block < 5) { c.blockT += dt; c.blocker = bl; if (c.blockT > c.patience) this.honk(c, bl.kind); } else if (c.u > 1.5) { c.blockT = 0; } return block;
  }
  /** Gegenspur auf len Metern frei? */
  oncoming(c, len) {
    const t = len / Math.max(4.5, c.u), N = this.net; let D = -c.s; for (let j = c.i; j < c.path.length && D < len + 60; D += c.path[j].len, j++) { const L = c.path[j]; if (L.turn) { if (j > c.i && D < len - 8 && !L.free) return false; continue; } if (L.edge.ow) continue; const q = N.lanes.get((L.d ^ 1) * 8); if (!q) continue; for (const o of q.occ) { let z = o.i; while (z > o.tail && o.path[z] !== q) z--; const p = L.len - this._pos(o, z), d = D + p; if (d > -4 && d < len + o.u * t + 6) return false; } }
    for (const o of this.obst) { if (o.kind !== 'player' && o.kind !== 'car' || Math.hypot(o.vx, o.vz) < 1) continue; const dx = o.x - c.F.x, dz = o.z - c.F.z, f = -dx * Math.sin(c.heading) - dz * Math.cos(c.heading), l = -dx * Math.cos(c.heading) + dz * Math.sin(c.heading), vf = -o.vx * Math.sin(c.heading) - o.vz * Math.cos(c.heading); if (f > -4 && f < len - vf * t + 5 && l > .8 && l < 6 && vf < 1) return false; } return true;
  }
  /** Staus auflösen: Wer am längsten wartet, darf zuerst; sonst anderer Weg; zuletzt aus dem Bild nehmen */
  _resolve() {
    for (const c of this.cars) { if (c.off || c.mode !== 'rail') continue; if (c.wait < 3 || WAITY[c.why]) { c.ghost = null; if (WAITY[c.why]) c.wait = Math.min(c.wait, 5); continue; }
      if (c.why === 'warten' && c.wait > 3.5) { let l = true; for (const o of this.node(c.nxt?.T.node ?? -1).app) if (o !== c && o.why === 'warten' && (o.wait > c.wait || o.wait === c.wait && o.id < c.id) && this.net.conflict(c.nxt.T, o.nxt.T)) l = false; if (l || c.wait > 16) { c.go = this.now + 1.5; this.stats.resolve++; } }
      if ((c.why === 'stau' && c.lead?.why !== 'rot' && c.lead?.why !== 'schranke' || c.why === 'innen') && c.wait > 12 && Math.floor(c.wait) % 6 === 0 && !c.route && c.nxt) { this.replan(c); this.stats.reroute++; }
      if (c.wait > 25) { c.ghost = c.why === 'innen' ? 'innen' : c.why === 'stau' ? 'stau' : null; if (c.ghost) this.stats.ghost++; } }
  }
}
