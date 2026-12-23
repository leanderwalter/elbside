// Fahrphysik des Monster-Trabis, ohne Grafik (läuft auch in node, damit Bots die Medaillen eichen können).
// Starrkörper mit vier Federbeinen und Stoßpunkten an der Karosserie. Welt: x = Fahrtrichtung (Ost), y hoch, z = rechts (Süd). Modell schaut nach -z.
export const BAHN = { x0: -392, lip: -160, z: 650, y: 4.1, L: 24, half: 3.7, strip: 8, end: 112, bus: { gap: 7, pitch: 3.2, w: 2.5, h: 3.0, l: 11 } };
export const VERSUCHE = [{ winkel: 18, busse: 12 }, { winkel: 26, busse: 17 }, { winkel: 34, busse: 22 }];
export const GUETE = [
  { id: 'butter', name: 'Butterweich!', max: .2, mal: 1.5 }, { id: 'sauber', name: 'Sauber gelandet', max: .44, mal: 1.25 }, { id: 'holprig', name: 'Holprig, aber heil', max: .8, mal: 1 },
  { id: 'schrott', name: 'Bruchlandung', max: 1.45, mal: .6 }, { id: 'dach', name: 'Aufs Dach', max: 9, mal: .4 },
];
/** Innenkante von Strohballen, Reifenstapeln und Geländer: Abstand zur Mitte bei x. Bau und Physik benutzen dieselbe Linie */
export const kante = (x) => { const u = (x - BAHN.lip + BAHN.L + 46) / 46; return u >= 1 ? BAHN.half + .15 : u > 0 ? 8.07 + (BAHN.half - 7.92) * u : Math.min(9.2, 8.07 - u * 3.4); };
/** Wünsche der Jury: je Versuch einer, erfüllt gibt er BONUS Punkte. ok(S) gilt schon in der Luft, bei `ende` erst nach dem Aufsetzen */
export const BONUS = { wunsch: 500, lack: 300 };
export const WUENSCHE = {
  salto: { wer: 'Käthe', will: 'will einen Salto sehen', kurz: 'Salto', ok: (S) => (S.flips ?? 0) > 0 }, rolle: { wer: 'Bolle', will: 'will eine Schraube sehen', kurz: 'Schraube', ok: (S) => (S.rollen ?? 0) > 0 },
  weit: { wer: 'Bolle', will: 'will {m} Meter', kurz: '{m} Meter', ende: 1, ok: (S) => S.weite >= S.wunschM && S.heil }, fluegel: { wer: 'Martin', will: 'will Flügel sehen', kurz: 'Türen auf', ok: (S) => S.tuerZeit > .55 },
  weich: { wer: 'Käthe', will: 'hält ein Tablett Kaffee: sauber landen', kurz: 'Sauber landen', ende: 1, ok: (S) => S.heil && S.guete < 2 },
};
/** drei verschiedene Wünsche für eine Runde; der erste ist immer leicht zu verstehen */
export function wunschzettel(rnd = Math.random) { const nimm = (l) => l.splice(Math.floor(rnd() * l.length) % l.length, 1)[0], a = ['salto', 'rolle', 'weit'], eins = nimm(a), b = [...a, 'fluegel', 'weich'], zwei = nimm(b); return [eins, zwei, nimm(b)]; }
const G = 10, MASS = 1100, I = [1450, 1500, 760], DT = 1 / 240, TAU = Math.PI * 2;
const WHEEL = [[-.86, -.02, -1.2], [.86, -.02, -1.2], [-.86, -.02, 1.18], [.86, -.02, 1.18]], WL = .56, WR = .62, KS = 40000;
const HULL = [[-.74, -.12, -1.78], [.74, -.12, -1.78], [-.74, -.12, 1.74], [.74, -.12, 1.74], [-.7, .62, -1.7], [.7, .62, -1.7], [-.7, .66, 1.72], [.7, .66, 1.72], [-.56, 1.2, -.42], [.56, 1.2, -.42], [-.56, 1.2, .92], [.56, 1.2, .92]];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

export class StuntSim {
  /** nr: 0..2, rnd: () => 0..1 */
  constructor(nr, rnd = Math.random) {
    Object.assign(this, { nr, ...VERSUCHE[nr], t: 0, phase: 'lauf', p: [BAHN.x0, 0, BAHN.z], v: [0, 0, 0], w: [0, 0, 0], q: [0, -Math.SQRT1_2, 0, Math.SQRT1_2], tank: 100, hitze: 0, qualm: 0, boost: false, tuer: 0, tuerSoll: false, tuerZeit: 0, pop: null, flug: 0, dreh: 0, rolle: 0, hoehe: 0, komp: [0, 0, 0, 0], kontakt: [false, false, false, false], rad: [0, 0, 0, 0], lenk: 0, gas: 0, ev: [], landT: 0, still: 0, weite: 0, dose: 0, aufBus: false, rest: 0, druck: false, wandT: -9, wunsch: null, wunschM: [60, 65, 75][nr], wunschDa: false, alles: false, knapp: 0 });
    this.a = this.winkel * Math.PI / 180; this.R = BAHN.L / Math.sin(this.a); this.lipY = this.R * (1 - Math.cos(this.a)); this.row = [BAHN.lip + BAHN.bus.gap, BAHN.lip + BAHN.bus.gap + this.busse * BAHN.bus.pitch];
    this.p[1] = BAHN.y + .98; this.dinge = []; const lanes = [-5.4, -2.7, 0, 2.7, 5.4]; let last = 2; // Kanister und Maulwurfshügel, abwechselnd auf Spuren
    for (let i = 0; i < 6; i++) { let l = Math.floor(rnd() * 5); if (l === last) l = (l + 2) % 5; if (i === 5) l = Math.max(1, Math.min(3, l)); // der letzte steht schon zwischen den Reifen: nie am Rand
      const x = BAHN.x0 + 42 + i * 25; this.dinge.push({ x, z: BAHN.z + lanes[l], art: 'kanister', weg: false }); for (const m of [last, (l + 1 + Math.floor(rnd() * 3)) % 5]) if (m !== l) this.dinge.push({ x: x - 7 + rnd() * 5, z: BAHN.z + lanes[m] + rnd() - .5, art: 'huegel', weg: false }); last = l; }
  }
  emit(n, d) { this.ev.push({ n, ...d }); }
  rampe(x) { const u = x - (BAHN.lip - BAHN.L); return u <= 0 ? 0 : u >= BAHN.L ? null : this.R - Math.sqrt(this.R * this.R - u * u); }
  /** Bodenhöhe */
  H(x, z) {
    let y = BAHN.y; const dz = Math.abs(z - BAHN.z);
    if (x > BAHN.lip - BAHN.L && x < BAHN.lip && dz < BAHN.half + .3) y += this.rampe(x) ?? 0;
    else if (x > this.row[0] && x < this.row[1] && dz < BAHN.bus.l / 2) y += BAHN.bus.h;
    else if (x < BAHN.lip) for (const d of this.dinge) if (d.art === 'huegel' && Math.abs(d.x - x) < 1.4) { const r = ((d.x - x) ** 2 + (d.z - z) ** 2) / .7; if (r < 3) y += .26 * Math.exp(-r * 1.6); }
    return y;
  }
  /** lokaler Vektor -> Welt */
  rot(a, o = [0, 0, 0]) { const [x, y, z, w] = this.q, [i, j, k] = a, u = 2 * (y * k - z * j), v = 2 * (z * i - x * k), s = 2 * (x * j - y * i); o[0] = i + w * u + y * s - z * v; o[1] = j + w * v + z * u - x * s; o[2] = k + w * s + x * v - y * u; return o; }
  inv(a, o = [0, 0, 0]) { const q = this.q; this.q = [-q[0], -q[1], -q[2], q[3]]; this.rot(a, o); this.q = q; return o; }
  get up() { return this.rot([0, 1, 0]); } get fwd() { return this.rot([0, 0, -1]); }
  get speed() { return Math.hypot(...this.v); }
  /** Nickwinkel gegen die Waagerechte in Fahrtrichtung, auch über Kopf stetig (für die Anzeige) */
  get nick() { const f = this.fwd, u = this.up; return Math.atan2(f[1], u[1]); }
  /** Kraft F an Welt-Hebel r für dt */
  push(F, r, dt) { for (let i = 0; i < 3; i++) this.v[i] += F[i] / MASS * dt; const T = this.inv([r[1] * F[2] - r[2] * F[1], r[2] * F[0] - r[0] * F[2], r[0] * F[1] - r[1] * F[0]]); const L = this.inv(this.w); for (let i = 0; i < 3; i++) L[i] += T[i] / I[i] * dt; this.rot(L, this.w); }
  velAt(r) { const w = this.w, v = this.v; return [v[0] + w[1] * r[2] - w[2] * r[1], v[1] + w[2] * r[0] - w[0] * r[2], v[2] + w[0] * r[1] - w[1] * r[0]]; }
  /** Stoß in Richtung n an r: gewünschte Änderung dv */
  impulse(n, r, dv) { const c = this.inv([r[1] * n[2] - r[2] * n[1], r[2] * n[0] - r[0] * n[2], r[0] * n[1] - r[1] * n[0]]), k = 1 / MASS + c[0] * c[0] / I[0] + c[1] * c[1] / I[1] + c[2] * c[2] / I[2], j = dv / k; this.push([n[0] * j, n[1] * j, n[2] * j], r, 1); return j; }

  /** ein: {gas 0..1, brems 0..1, lenk -1..1 (rechts +), nick -1..1 (Nase hoch +), boost, sprung (Flanke), sprungHalt} */
  step(dt, ein) { this.rest = Math.min(.1, this.rest + dt); if (ein.sprung) this.druck = true; while (this.rest >= DT) { this.rest -= DT; const first = this.druck; this.druck = false; this.sub(DT, ein, first); } } // der Druck wartet, bis ihn ein Teilschritt gesehen hat (Zeitlupe, 120 Hz)
  sub(h, e, first) {
    const { p, v, w } = this; this.t += h; if (this.phase === 'ende') return; const flug = this.phase === 'flug', lauf = this.phase === 'lauf' || this.phase === 'rampe', land = this.phase === 'landung';
    v[1] -= G * h; const f = this.fwd, up = this.up, right = this.rot([1, 0, 0]), sp = this.speed;
    // Zündung: Tank und Hitze
    const will = e.boost && this.tank > 0 && this.qualm <= 0 && !land; if (will && !this.boost) this.emit('boost'); this.boost = will;
    if (will) { this.tank = Math.max(0, this.tank - 33 * h); if (!flug) this.hitze += 46 * h; if (this.hitze >= 100) { this.qualm = 1.3; this.hitze = 100; this.boost = false; this.emit('heiss'); } } else this.hitze = Math.max(0, this.hitze - (this.qualm > 0 ? 60 : 34) * h); this.qualm = Math.max(0, this.qualm - h);
    // Räder
    let n = 0; const st = lauf ? e.lenk : land ? e.lenk * .6 : 0; this.lenk += clamp(st - this.lenk, -h * 9, h * 9); this.gas = lauf ? e.gas : 0;
    const vf = v[0] * f[0] + v[1] * f[1] + v[2] * f[2];
    for (let i = 0; i < 4; i++) {
      const a = this.rot(WHEEL[i]), R = WL + WR, ex = p[0] + a[0] - up[0] * R, ey = p[1] + a[1] - up[1] * R, ez = p[2] + a[2] - up[2] * R; let c = up[1] > .25 ? (this.H(ex, ez) - ey) / up[1] : 0; if (c > 1.6) c = 0; c = clamp(c, 0, WL + .1);
      const before = this.komp[i]; this.komp[i] = c; this.kontakt[i] = c > 0; this.rad[i] += (this.gas && i > 1 && !c ? 46 : vf / WR) * h; if (c <= 0) continue; n++;
      const g = .3, H0 = this.H(ex - g, ez), H1 = this.H(ex + g, ez), nx = clamp((H0 - H1) / 2 / g, -1.2, 1.2), nl = Math.hypot(nx, 1), N = [nx / nl, 1 / nl, 0], r = [a[0] - up[0] * (R - c), a[1] - up[1] * (R - c), a[2] - up[2] * (R - c)], V = this.velAt(r), vn = V[0] * N[0] + V[1] * N[1];
      const F = Math.max(0, KS * c + (c > WL ? 160000 * (c - WL) : 0) - vn * (vn < 0 ? 7200 : 3200)), s = i < 2 ? -this.lenk * .16 / (1 + sp * .035) : 0, cs = Math.cos(s), sn = Math.sin(s), d = [f[0] * cs - right[0] * sn, f[1] * cs - right[1] * sn, f[2] * cs - right[2] * sn], l = [right[0] * cs + f[0] * sn, right[1] * cs + f[1] * sn, right[2] * cs + f[2] * sn];
      const vl = V[0] * l[0] + V[1] * l[1] + V[2] * l[2], vd = V[0] * d[0] + V[1] * d[1] + V[2] * d[2], mu = F * (land ? .75 : 1.25); let fl = clamp(-vl * 5200, -mu, mu), fd = 0;
      if (lauf) { fd = MASS / 4 * (e.gas * Math.max(0, 5.3 - vf * .142) * (this.qualm > 0 ? .15 : 1) - Math.sign(vd) * e.brems * 11 * Math.min(1, Math.abs(vd)) + (this.boost ? 5.2 : 0)); if (Math.abs(p[2] - BAHN.z) > BAHN.strip) fd -= MASS / 4 * 3.2 * Math.sign(vd); } else if (land) fd = -Math.sign(vd) * Math.min(mu, MASS / 4 * (5.4 + e.brems * 4) * Math.min(1, Math.abs(vd)));
      this.push([N[0] * F + d[0] * fd, N[1] * F + d[1] * fd, N[2] * F + d[2] * fd], r, h); const q = land ? .35 : .1; this.push([l[0] * fl, l[1] * fl, l[2] * fl], [r[0], r[1] * q, r[2]], h); // Seitenkraft tief ansetzen, sonst kippt der hohe Wagen
      if (c > WL && before <= WL && vn < -3) this.emit('durchschlag', { force: -vn });
    }
    if (lauf) { const W = this.inv(w); W[2] += clamp(-right[1] * 60 - W[2] * 11, -60, 60) * h; W[1] += (clamp(-this.lenk * 1.05 * Math.min(1, sp / 7) + (Math.abs(e.lenk) < .1 ? clamp(f[2] * 3, -.8, .8) : 0), -1.2, 1.2) - W[1]) * 7 * h; const mx = this.phase === 'rampe' ? .12 : .34; if (Math.abs(f[2]) > mx && f[2] * -W[1] > 0) W[1] = 0; this.rot(W, w); } // Geradeauslauf
    // Karosserie gegen Boden und Bus
    let body = false;
    for (let it = lauf ? 2 : 0; it < 2; it++) for (const k of HULL) { const r = this.rot(k), x = p[0] + r[0], y = p[1] + r[1], z = p[2] + r[2], H = this.H(x, z), d = H - y; if (d <= 0) continue;
      if (d > 1.1) { if (x > this.row[0] - .1 && x < this.row[0] + 2.4) { const V = this.velAt(r); if (V[0] > 0) { this.impulse([-1, 0, 0], r, V[0] * 1.25); if (V[0] > 2) this.emit('knall', { force: V[0], x, y, z }); } p[0] -= Math.min(.1, x - this.row[0]); body = true; } continue; }
      const V = this.velAt(r), vn = V[1]; body = true; p[1] += d * (it ? .3 : .15); if (vn < 0) { const j = this.impulse([0, 1, 0], r, -vn * (vn < -4 ? 1.22 : 1)); if (vn < -2.5) this.emit('knall', { force: -vn, x, y: H, z }); const L = Math.hypot(V[0], V[2]) || 1, mj = Math.min(j * .42, L * MASS * .3); this.push([-V[0] / L * mj, 0, -V[2] / L * mj], r, 1); if (L > 6) this.schleif = this.t; } }
    // Luft: Drehen, Zündung, Flügeltüren
    if (flug) {
      this.flug += h; const W = this.inv(w), offen = this.tuer > .4, dir = Math.atan2(v[1], Math.hypot(v[0], v[2])); let tp = 0, tr = 0, rate = 9;
      if (!offen && Math.abs(e.nick) > .15) tp = e.nick * 5.5; else { const er = dir * .58 - this.nick; if (up[1] > .35 && Math.abs(er) < .95) tp = clamp(er * 2.4, -1.5, 1.5); rate = 12; }
      W[0] += clamp(tp - W[0], -rate * h, rate * h);
      if (!offen && Math.abs(e.lenk) > .15) { tr = -e.lenk * 6; rate = 11; } else { rate = 13; const ro = Math.atan2(right[1], up[1]); if (up[1] > .35) tr = clamp(-ro * 3, -1.8, 1.8); }
      W[2] += clamp(tr - W[2], -rate * h, rate * h); const gier = -(f[2] * v[0] - f[0] * v[2]) / (sp + 1); W[1] += clamp(clamp(up[1] > .3 ? -gier * 2 : 0, -1, 1) - W[1], -6 * h, 6 * h); this.rot(W, w);
      this.dreh += W[0] * h; this.rolle -= W[2] * h; for (const [k, a] of [['flips', this.dreh], ['rollen', this.rolle]]) { const c = Math.floor((Math.abs(a) + .7) / TAU); if (c > (this[k] ?? 0)) { this[k] = c; this.emit('trick', { art: k, zahl: c, sinn: Math.sign(a) }); } }
      if (this.boost) for (let i = 0; i < 3; i++) v[i] += f[i] * 6 * h; this.hoehe = Math.max(this.hoehe, p[1] - BAHN.y - 1);
      if (!this.vorbei && p[0] > this.row[1] - .4) { this.vorbei = true; const l = p[1] - 1.2 - BAHN.y - BAHN.bus.h; if (l > -.35 && l < 1.1) { this.knapp = Math.max(.02, l); this.emit('knapp', { luft: this.knapp }); } } this.pruefe();
      if (first) { if (this.flug < .13 && !this.pop) this.absprung(p[0] - BAHN.lip); else if (this.flug > .13 && !this.tuerSoll) { this.tuerSoll = true; this.emit('tuer', { auf: true }); } } if (this.tuerSoll && !e.sprungHalt) { this.tuerSoll = false; this.emit('tuer', { auf: false }); }
      if (offen) { this.tuerZeit += h; if (v[1] < 0 && up[1] > .4) v[1] += 4.6 * h; }
    } else this.tuerSoll = false; this.tuer = clamp(this.tuer + (this.tuerSoll ? h : -h) / .28, 0, 1);
    const drag = Math.exp(-(flug ? .00025 : .0007) * sp * h); for (let i = 0; i < 3; i++) v[i] *= drag; // Luft
    if (!flug) { const d = Math.exp(-h * (n ? 1.6 : .25)); for (let i = 0; i < 3; i++) w[i] *= d; }
    // Führung: Ballen, Reifentrichter, Geländer. Einmal anecken kostet einmal ein paar Prozent, danach rutscht der Wagen daran entlang
    if (lauf) { const s = BAHN.lip - BAHN.L, o = p[2] - BAHN.z, t = Math.sign(o), m = kante(p[0]) - 1.08 - Math.abs(f[2]) * 1.5; if (o * t > m) { p[2] = BAHN.z + t * m; const vz = v[2] * t; if (vz > .5 && this.t - this.wandT > .4) { this.wandT = this.t; const weg = clamp(.02 + vz * .014, .03, .1); v[0] *= 1 - weg; v[2] = -t * clamp(vz * .5, .8, 2.6); this.emit('streif', { side: t, weg }); } else if (vz > 0) v[2] = 0; if (f[2] * t > 0) { const W = this.inv(w); W[1] = clamp(f[2] * 12, -2.6, 2.6); this.rot(W, w); } }
      for (const d of this.dinge) if (!d.weg && Math.abs(d.x - p[0]) < 1.9 && Math.abs(d.z - p[2]) < (d.art === 'kanister' ? 1.7 : 1.15)) { d.weg = true; if (d.art === 'kanister') { this.dose++; this.tank = Math.min(100, this.tank + 22); this.hitze = Math.max(0, this.hitze - 18); } else { v[0] *= .955; this.hits = (this.hits ?? 0) + 1; } this.emit(d.art, { x: d.x, z: d.z }); }
      if (p[0] > s && this.phase === 'lauf') { this.phase = 'rampe'; this.emit('rampe'); } if (this.phase === 'rampe' && first && !this.pop) this.absprung(p[0] - BAHN.lip);
      if (p[0] > BAHN.lip && n < 3) { this.phase = 'flug'; const W = this.inv(w); W[0] *= .22; W[1] *= .2; W[2] *= .2; this.rot(W, w); this.v0 = sp; this.w0 = Math.atan2(v[1], v[0]); this.emit('abflug', { v: sp }); }
    }
    for (let i = 0; i < 3; i++) p[i] += v[i] * h; const [x, y, z, q3] = this.q, [a, b, c] = w; this.q[0] += .5 * h * (a * q3 + b * z - c * y); this.q[1] += .5 * h * (b * q3 + c * x - a * z); this.q[2] += .5 * h * (c * q3 + a * y - b * x); this.q[3] += .5 * h * (-a * x - b * y - c * z); const L = Math.hypot(...this.q); for (let i = 0; i < 4; i++) this.q[i] /= L;
    if (flug && (n || body) && this.flug > .25) this.aufsetzen(up, f, n);
    if (land) { this.landT += h; if (p[0] > BAHN.end - 2 && v[0] > 0) { if (v[0] > 2) this.emit('heu', { force: v[0] }); v[0] *= -.12; v[1] *= .5; } this.still = this.speed < 1.3 ? this.still + h : 0; if (this.still > .35 || this.landT > 5.5) this.phase = 'ende'; }
  }
  /** Absprung: d = Abstand zur Kante (negativ = davor) */
  absprung(d) { const q = clamp(1 - (Math.abs(d) - 1.3) / 8, 0, 1); this.pop = q; if (q > 0) this.v[1] += 0.5 + 1.8 * q; this.emit('absprung', { q }); }
  aufsetzen(up, f, n) {
    this.phase = 'landung'; const { v, p } = this, a = Math.acos(clamp(up[1], -1, 1)), L = Math.hypot(v[0], v[2]) || 1, FL = Math.hypot(f[0], f[2]) || 1, quer = Math.acos(clamp((f[0] * v[0] + f[2] * v[2]) / L / FL, -1, 1)), spin = Math.hypot(...this.w); this.fehler = a + (a < 1.2 ? quer * .5 : 0) + Math.max(0, spin - 2) * .07 + (this.tuer > .5 ? .3 : 0); this.offen = this.tuer > .5; this.landV = v[1];
    this.aufBus = p[0] < this.row[1] + .5 && p[1] > BAHN.y + 2.2; this.weite = Math.max(0, p[0] - BAHN.lip); let g = GUETE.findIndex((q) => this.fehler <= q.max); if (this.aufBus) g = Math.max(3, g); this.guete = g; this.heil = g < 3; this.pruefe(true); if (g >= 3) { this.w[2] += (this.rolle >= 0 ? -1 : 1) * 1.4; }
    else { const W = this.inv(this.w); W[0] *= .25; W[2] *= .2; this.rot(W, this.w); if (v[1] < -7) v[1] = -7 + (v[1] + 7) * .35; }
    this.emit('landung', { guete: g, bus: this.aufBus, weite: this.weite, force: -v[1] });
  }
  /** Wunsch der Jury erfüllt? */
  pruefe(ende) { const q = WUENSCHE[this.wunsch]; if (!q || this.wunschDa || q.ende && !ende || !q.ok(this)) return; this.wunschDa = true; this.emit('wunsch', { id: this.wunsch }); }
  /** Was gerade auf dem Spiel steht: Weite bis hier plus Tricks, noch ohne Landung */
  topf(alt) { const w = this.weite, k = this.kennung; this.weite = Math.max(0, this.p[0] - BAHN.lip); const q = this.wertung(alt); this.weite = w; this.kennung = k; return q.weite + q.stil; }
  /** Punkte: {weite, stil, mal, summe, zeilen} */
  wertung(alt = []) {
    const F = this.flips ?? 0, R = this.rollen ?? 0, z = [], d = Math.round(this.weite * 10); let s = 0; const add = (t, n) => { n = Math.round(n / 10) * 10; if (n > 0) { z.push([t, n]); s += n; } };
    const N = ['', 'Einfacher', 'Doppelter', 'Dreifacher', 'Vierfacher', 'Fünffacher']; if (F) add(`${N[Math.min(5, F)]} ${this.dreh > 0 ? 'Rückwärtssalto' : 'Vorwärtssalto'}`, [0, 400, 1000, 1800, 2800, 4000][Math.min(5, F)] * (this.dreh > 0 ? 1 : 1.1)); if (R) add(`${N[Math.min(5, R)]} Schraube`.replace('acher', 'ache'), [0, 300, 700, 1250, 2000, 2800][Math.min(5, R)]); if (F && R) add('Kombination', (F + R) * 120);
    this.kennung = F || R ? `${F ? this.dreh > 0 ? 'r' : 'v' : ''}${F}|${R}` : ''; this.kopie = !!this.kennung && alt.includes(this.kennung); if (this.kopie) { s = Math.round(s * .6 / 10) * 10; z.push(['Trick kennt die Jury schon', '× 0,6']); }
    if (this.tuerZeit > .3) add('Flügeltüren', this.tuerZeit * 170); if (this.pop > .88) add('Perfekter Absprung', 150); if (Math.abs(this.weite - 95) < .75 && !this.aufBus) add('Punktlandung auf der 95', 950);
    if (this.wunschDa) add('Wunsch der Jury', BONUS.wunsch); if (this.knapp && this.heil) add('Lack gestreift', BONUS.lack);
    const mal = GUETE[this.guete ?? 4].mal * (this.alles ? this.heil ? 2 : 0 : 1); return { weite: d, stil: s, mal, summe: Math.round((d + s) * mal / 10) * 10, zeilen: z };
  }
}
