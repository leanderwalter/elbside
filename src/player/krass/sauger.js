// Kehrwoche: Abzug halten saugt alles im Kegel an und hält bis zu drei Dinge schwebend vor dem Trichter, loslassen spuckt sie dahin, wo man schaut. Was fliegen darf und wie: lib-schwerelos.js, Luftwirbel und Laub: lib-strom-bild.js.
// Kinder und alle, die das Spiel braucht, stehen im Wind und wundern sich. Rund um die Schule zieht der Sauger nichts und nichts fliegt hinein.
import * as THREE from 'three';
import { Schwerelos } from './lib-schwerelos.js';
import { Wirbel } from './lib-strom-bild.js';
import { ACHSE } from './sauger-bau.js';
const { sin, cos, hypot, min, max, exp, random, PI, sqrt, abs } = Math, V = THREE.Vector3, rr = (a, b) => a + random() * (b - a), klemm = (v, a, b) => v < a ? a : v > b ? b : v, aus = (l) => l[random() * l.length | 0];
const WEIT = 26, MAX = 3, KEGEL = .2, O = new V(), D3 = new V(), M = new V(), T = new V(), W = new V(), S = new V(), HOCH = new V(0, 1, 0), STAUB = [.66, .6, .5], LUFT = [.95, .97, 1], SCHNEE = [.94, .97, 1];
const FAHRER = ['Das ist nicht mein Parkplatz!', 'Ich hab doch gar nicht bestellt!', 'Mama? Ich flieg grade.', 'HALLO?! Der Tank ist voll!', 'Zahlt das die Kasko?', 'Ich seh die Schlosskirche von OBEN!', 'Und wer macht nachher die Beulen raus?'], BUS = ['Nächster Halt: oben.', 'Die Linie verkehrt heute abweichend.', 'Bitte festhalten. Alle. Sofort.'];

export default class Sauger {
  constructor(ctx, waffe) {
    this.ctx = ctx; this.w = waffe; this.S = new Schwerelos(ctx, waffe); this.bild = new Wirbel(ctx); this.l = []; this.flieg = []; this.nicht = new Map(); this.ziel = new V(0, 0, -1); this.ab = false; this.frisch = 0; this.k = this.dreh = this.sucht = this.alarmT = this.staubT = this.gastT = this.redeT = 0; this.ton = null; this.zeit = 0;
    ctx.audio?.preload?.(['sauger_lauf', 'sauger_schlurf', 'sauger_spuck', 'sauger_laden']); ctx.bus.on('photo:on', () => this._still()); ctx.bus.on('vehicle:crash', (e) => { if (this.flieg.length) this._kracht(e); });
  }
  get aktiv() { return this.ab || this.k > .004 || this.l.length > 0 || this.flieg.length > 0; }
  vor(dt, ab) { this.ab = ab; this.frisch = 2; return true; }
  weg() { this.ab = false; this.frisch = 0; this._still(); for (const D of this.l.splice(0)) this._faellt(D); }
  leer() { this.weg(); this.k = 0; this.flieg.length = 0; this.nicht.clear(); this.bild.leer(); }
  _still() { this.ton?.stop?.(.12); this.ton = null; }

  /** jeder „Schuss“ ist ein Zug am Beutel: hält man schon etwas, reicht die Füllung dreimal so lange */
  schuss() { const s = this.w.bild?.s; if (s) s.rueck = min(s.rueck, .12 + random() * .05); if (this.l.some((D) => D.fest) && random() < .67) this.w.magazin++; }

  update(dt) {
    if (!(dt > 0)) return; if (this.frisch-- <= 0) this.ab = false; this.zeit += dt; const an = this.ab, war = this.lief; this.lief = an; this.k += ((an ? 1 : 0) - this.k) * (1 - exp(-dt * (an ? 7 : 4.5))); if (!an && this.k < .004) this.k = 0;
    this._zielen(dt, an && !war); this._motor(dt, an); if (an) { this._suchen(dt); this._umwelt(dt); } this._ziehen(dt); if (war && !an) this._spucken(); if (this.flieg.length) this._fluege(dt); this.bild.update(dt, this.k, M, this.ziel, this.l);
  }

  /** wohin der Trichter zeigt: Blick der Kamera, mit der Trägheit eines vollen Staubsaugers. Frisch angeworfen (neu) sofort, sonst zöge er zuerst dort, wohin man beim letzten Mal zielte */
  _zielen(dt, neu) {
    const { ctx } = this, P = ctx.player, p = P.vehicle?.pos ?? P.pos; ctx.camera.getWorldDirection(D3); O.copy(ctx.camera.position); T.copy(O).addScaledVector(D3, 30); W.set(p.x, p.y + 1.35, p.z); T.sub(W).normalize(); const schwer = this.l.reduce((s, D) => s + D.m, 0); this.ziel.lerp(T, neu ? 1 : 1 - exp(-dt * (13 - min(8, sqrt(schwer) * .12)))).normalize(); (this.brust ??= new V()).copy(W); if (this.w.bild) this.w.bild.muendung(M); else M.copy(W).addScaledVector(this.ziel, .8);
  }
  _motor(dt, an) {
    const { bild } = this.w, A = this.ctx.audio, last = min(1, this.l.reduce((s, D) => s + (D.fest ? D.m : 0), 0) / 2600); if (an && !this.ton && this.k > .02) this.ton = A?.play?.('sauger_lauf', { pos: this.ctx.player.pos, vol: .2, rate: .5, loop: true, follow: this.ctx.player.object3d }) ?? null;
    if (this.ton) { this.ton.setRate?.(.45 + this.k * .6 - last * .2 + sin(this.zeit * 31) * .008 * this.l.length); this.ton.setVolume?.(.15 + this.k * .85); this.ton.setPos?.(this.ctx.player.pos); if (!an && this.k < .05) this._still(); }
    if (bild?.A?.id !== 'sauger') return; this.dreh = (this.dreh + dt * (2 + this.k * 34)) % (PI * 2); const z = bild.schlitten; if (z) { const c = cos(this.dreh), s = sin(this.dreh); z.rotation.z = this.dreh; z.position.x = ACHSE * s; z.position.y = ACHSE * (1 - c); } const m = bild.magazin; if (m && !this.w.laedt) { const b = 1 + this.k * (.05 + .035 * sin(this.zeit * 23)) + this.l.length * .05; m.scale.set(b, b, 1); m.position.y = ACHSE * (1 - b); } if (an) { bild.seit = min(bild.seit, .3); this.ctx.cam?.shake?.(.03 + last * .09); }
  }

  // --- Ansaugen ---
  _suchen(dt) {
    if ((this.sucht -= dt) > 0 || this.l.length >= MAX) return; this.sucht = .11; const { ctx, w } = this, B = this.brust, Z = this.ziel; for (const [q, t] of this.nicht) if (t < this.zeit) this.nicht.delete(q); let best = null, wert = 9; const da = new Set(this.l.map((D) => D.q));
    const pruef = (art, q, x, y, z, gross, plus = 0) => { if (da.has(q) || this.nicht.has(q)) return; const dx = x - B.x, dy = y - B.y, dz = z - B.z, d = hypot(dx, dy, dz); if (d > WEIT + gross || d < .3) return; const c = (dx * Z.x + dy * Z.y + dz * Z.z) / d, a = Math.acos(klemm(c, -1, 1)); if (c < .2 || a > KEGEL + (gross + .25) / d) return; const s = max(0, a - gross / d) * 1.3 + d * .022 + plus; if (s < wert && !w._schule(x, z)) { wert = s; best = { art, q, x, y, z, d, gross }; } };
    for (const q of w._ziele()) { if (q.pos == null || abs(q.pos.x - B.x) > WEIT || abs(q.pos.z - B.z) > WEIT || !w._trifft(q)) continue; if (q.gast) { this._gast(q); continue; } pruef('ped', q, q.pos.x, q.pos.y + 1, q.pos.z, .5); }
    for (const p of ctx.peds?.tote ?? []) if (p.liegen && !p.liegen.flug && p.liegen.t > 1.5 && abs(p.mx - B.x) < WEIT && abs(p.mz - B.z) < WEIT) pruef('ped', p, p.mx, p.pos.y + .3, p.mz, .5, .12);
    for (const v of ctx.vehicles?.list ?? []) { if (abs(v.pos.x - B.x) > 34 || abs(v.pos.z - B.z) > 34 || da.has(v) || !this.S.darfAuto(v)) continue; pruef('auto', v, v.pos.x, v.pos.y + v.dims.h * .5, v.pos.z, min(3.4, v.dims.l * .42), -.04); }
    const U = ctx.furniture?.umf; if (U) { const nah = (s) => pruef('ding', s, s.x, s.y + .4, s.z, .4, .2); for (const [t, r] of [[4, 2.4], [10, 3.6], [18, 5]]) U._nahe(B.x + Z.x * t, B.z + Z.z * t, r, nah); for (const b of U.los) if (!da.has(b)) pruef('lose', b, b.p.x, b.p.y, b.p.z, .4, .22); }
    if (best && this._frei(best)) this._greif(best); else if (best) this.nicht.set(best.q, this.zeit + .4);
  }
  /** keine Mauer dazwischen? Autos zählen nicht als Mauer */
  _frei({ x, y, z, d, gross }) { const B = this.brust; S.set(x - B.x, y - B.y, z - B.z).multiplyScalar(1 / d); const L = max(.1, d - gross - .4); let o = 0; for (let i = 0; i < 3; i++) { W.copy(B).addScaledVector(S, o); const h = this.ctx.world.raycast(W, S, L - o); if (!h) return true; if (h.kind !== 'vehicle') return false; o += h.dist + 3; if (o >= L) return true; } return true; }
  _gast(q) { if (this.gastT > 0) return; const B = this.brust, dx = q.pos.x - B.x, dz = q.pos.z - B.z, d = hypot(dx, dz) || 1; if (d > 9 || (dx * this.ziel.x + dz * this.ziel.z) / d < .93) return; this.gastT = .8; q.gast.getroffen?.({ x: -dx / d, y: .3, z: -dz / d }, { x: q.pos.x, y: q.pos.y + 1.1, z: q.pos.z }); }
  _greif({ art, q, x, z }) {
    const B = this.brust, n = hypot(x - B.x, z - B.z) || 1, D = this.S.nimm(art, q, (B.x - x) / n, (B.z - z) / n); if (!D) return void this.nicht.set(q, this.zeit + 1.5); const alt = this.flieg.findIndex((e) => e.q === D.q); if (alt >= 0) this.flieg.splice(alt, 1);
    D.nah = 1e9; D.zieht = 0; D.a = random() * PI * 2; D.wx = rr(-1, 1); D.wy = rr(.5, 1) * (random() < .5 ? -1 : 1); D.wz = rr(-1, 1); this.l.push(D); this.sucht = .24; const T0 = this.ctx.traffic;
    if (D.c && D.c.kind !== 'polizei') { if (random() < .7) T0.ton?.(D.c, .5); if (this.redeT <= 0) { this.redeT = 2.5; T0.rede?.(D.c, aus(D.c.kind === 'bus' ? BUS : FAHRER), 3); } D.c.panic = 9; } if (D.art === 'ped' && !D.lag) this.w.treffT = .2;
  }
  _ziehen(dt) {
    this.redeT -= dt; this.gastT -= dt; if (!this.l.length) return; const { ctx, S: L } = this, B = this.brust, Z = this.ziel; T.crossVectors(Z, HOCH).normalize(); // rechts
    for (let i = this.l.length - 1; i >= 0; i--) if (!this.l[i].da() || this.w._schule(this.l[i].p.x, this.l[i].p.z)) { const [D] = this.l.splice(i, 1); if (D.da()) { L.mess(D); L.setze(D, 0, 0, 0, dt); this._faellt(D); } }
    const n = this.l.length, gr = this.l.reduce((s, D) => max(s, D.r), 0); let seit = 0;
    for (let i = 0; i < n; i++) {
      const D = this.l[i]; L.mess(D); L.halte(D); D.t += dt; const lang = D.r > 4, r = min(D.r, 6), vorn = 2.5 + r + (i && gr > 2 && D.r < 2 ? -1 : 0), q = i === 0 ? 0 : (i === 1 ? 1 : -1) * (min(this.l[0].r, 3) * .8 + r * .75 + .35), a = this.zeit * 1.1 + D.a, h = .85 + D.h * .9 + (lang ? .9 : 0);
      S.copy(B).addScaledVector(Z, vorn).addScaledVector(T, q + sin(a) * .16); S.y += h + sin(a * 1.7) * .14 - Z.y * vorn * .12; const g = ctx.world.ground(S.x, S.z, max(S.y, B.y), .5).y; S.y = max(S.y, g + D.h + .55 + (lang ? 0 : min(1.3, D.r) * .5)); S.sub(D.p); const d = S.length(), tr = klemm(900 / max(40, D.m), .05, 4), zug = klemm(15 * tr ** .27, 6.5, 21) * (.35 + .65 * min(1, D.t * 2.2)), v = min(zug, d * (D.fest ? 6.5 : 4.2)); S.multiplyScalar(v / (d || 1)); const k = 1 - exp(-dt * klemm(8 * tr ** .45, 2.2, 13)); if (d > 4) S.y += min(2.2, d * .14);
      S.sub(D.v).multiplyScalar(k).add(D.v); if (D.art === 'auto' && D.p.y - D.h < B.y + .7) { const x = D.p.x - B.x, z = D.p.z - B.z, e = hypot(x, z) || 1, R = D.r + 1.3, w = (S.x * x + S.z * z) / e, soll = min(4, (R - e) * 5); if (e < R + .8 && w < soll) { const u = (soll - w) / e, s = (S.z * x - S.x * z < 0 ? -1 : 1) * min(3, soll - w) / e; S.x += x * u - z * s; S.z += z * u + x * s; } } /* im Bogen um den, der saugt, statt ihn umzufahren */
      L.setze(D, S.x, S.y, S.z, dt); if (D.fest) { D.vHalt = d; } const w = lang ? .5 : D.art === 'auto' ? 1.15 : 2.3; L.gerade(D, lang ? 1.6 : 0, W); L.taumel(D, W.x + D.wx * w * (lang ? .25 : 1), D.wy * w, W.z + D.wz * w * (lang ? .25 : 1), 1 - exp(-dt * (lang ? 1.4 : 2.4)));
      if (!D.fest && d < 1.3 + r * .35) { D.fest = true; ctx.audio?.play?.('sauger_schlurf', { pos: D.p, vol: min(1, .5 + D.m / 2600), rate: klemm(1.35 - D.m / 5200, .62, 1.3) }); ctx.cam?.shake?.(min(.45, .08 + D.m / 4200)); this._wolke(D, 5); } if (d < D.nah - .35) { D.nah = d; D.zieht = 0; } else if (!D.fest || d > 5 + r) { if ((D.zieht += dt) > (D.fest ? 1.4 : 2.6)) { this.nicht.set(D.q, this.zeit + 1.6); this.l.splice(i, 1); this._faellt(D); break; } }
    }
  }
  /** einfach fallen lassen */
  _faellt(D) { if (!D.da()) return; this.S.los(D); this._verfolge(D, 0); }

  /** Staub vom Boden, Luftschlieren, Alarm */
  _umwelt(dt) {
    const { ctx, w } = this, p = ctx.player.vehicle?.pos ?? ctx.player.pos, R = w.bild?.teile, Z = this.ziel; if ((this.alarmT -= dt) <= 0) { this.alarmT = .55; ctx.peds?.alarm?.(p.x, p.z, w.art.laerm ?? 12); w._alle(p, 9); ctx.animals?.scare?.(p.x + Z.x * 8, p.z + Z.z * 8, 16, p.y); }
    if (!R || (this.staubT -= dt) > 0) return; this.staubT = .034; const t = 3 + random() ** .7 * 13, q = (random() - .5) * t * .42, x = p.x + Z.x * t - Z.z * q, z = p.z + Z.z * t + Z.x * q, g = ctx.world.ground(x, z, p.y + 1.5, .6).y, f = ctx.edition?.winter ? SCHNEE : STAUB; S.set(M.x - x, M.y - g - .1, M.z - z); const d = S.length(); if (g < M.y + 1 && d < 19) { const s = d / rr(.75, 1.05); S.multiplyScalar(s / d); R.neu({ x, y: g + .12, z, vx: S.x * .55, vy: S.y * .6 + .5, vz: S.z * .55, zug: -.9, t: .85, gr: rr(.22, .5), w: -.18, a: .4, f, vd: rr(-3, 3) }); }
    const u = random() * PI * 2, e = 5 + random() * 6, ra = e * rr(.1, .24); W.crossVectors(Z, HOCH).normalize(); T.crossVectors(W, Z); O.copy(M).addScaledVector(Z, e).addScaledVector(W, cos(u) * ra).addScaledVector(T, sin(u) * ra); S.copy(M).sub(O).normalize().multiplyScalar(26); R.neu({ x: O.x, y: O.y, z: O.z, vx: S.x, vy: S.y, vz: S.z, t: e / 27, gr: .022, zieh: .05, bild: 1, a: .55, f: LUFT }); R.netz.visible = true;
  }
  _wolke(D, n) { const R = this.w.bild?.teile; if (!R) return; for (let i = 0; i < n; i++) R.neu({ x: D.p.x + rr(-1, 1) * D.r * .6, y: D.p.y + rr(-.6, .4) * D.h, z: D.p.z + rr(-1, 1) * D.r * .6, vx: rr(-1, 1), vy: rr(-1.4, .4), vz: rr(-1, 1), g: 1, zug: 1.5, t: rr(.5, 1.1), gr: rr(.2, .5), w: .5, a: .35, f: STAUB, vd: rr(-1, 1) }); R.netz.visible = true; }

  // --- Ausspucken ---
  /** Punkt in der Bildmitte; Gehaltenes zählt nicht. Leute und Autos dicht daneben ziehen den Wurf ein wenig an */
  _wohin() {
    const { ctx, w } = this, kl = this.l.filter((D) => D.art === 'auto' && D.q.collider).map((D) => D.q.collider), alt = kl.map((c) => c.ghost), P = ctx.player.vehicle; ctx.camera.getWorldDirection(D3); O.copy(ctx.camera.position); if (P?.collider) { kl.push(P.collider); alt.push(P.collider.ghost); } for (const c of kl) c.ghost = true; const h = ctx.world.raycast(O, D3, 90); kl.forEach((c, i) => { c.ghost = alt[i]; }); let t = h ? h.dist : 90; const da = new Set(this.l.map((D) => D.q)); let best = null, wert = .085;
    const pruef = (x, y, z, g) => { const dx = x - O.x, dy = y - O.y, dz = z - O.z, d = hypot(dx, dy, dz); if (d < 5 || d > min(60, t + 4)) return; const a = Math.acos(klemm((dx * D3.x + dy * D3.y + dz * D3.z) / d, -1, 1)) - g / d; if (a < wert) { wert = a; best = [x, y, z]; } };
    for (const q of w._ziele()) if (q.pos && !da.has(q) && abs(q.pos.x - O.x) < 60 && abs(q.pos.z - O.z) < 60 && w._trifft(q)) pruef(q.pos.x, q.pos.y + .9, q.pos.z, .3); for (const v of ctx.vehicles?.list ?? []) if (!da.has(v) && v !== P && v.dims && abs(v.pos.x - O.x) < 60 && abs(v.pos.z - O.z) < 60) pruef(v.pos.x, v.pos.y + v.dims.h / 2, v.pos.z, v.dims.w * .5);
    if (best) return new V(...best); return O.clone().addScaledVector(D3, t);
  }
  _spucken() {
    const l = this.l.splice(0).filter((D) => D.da()); if (!l.length) return; const fest = l.filter((D) => D.fest || D.t > .5), { ctx, w } = this, p = ctx.player.vehicle?.pos ?? ctx.player.pos; if (!fest.length) { for (const D of l) this._faellt(D); return; } this.l = l; const Z = this._wohin(); this.l = [];
    let schwer = 0; for (const D of l) {
      this.S.mess(D); schwer = max(schwer, D.m); const bus = D.m > 4000, tempo = D.art === 'auto' ? bus ? 21 : klemm(27 - (D.m - 900) * .0016, 22, 30) : D.art === 'ped' ? 24 : 30, weit = bus ? 36 : D.art === 'auto' ? 40 : 42; S.copy(Z).sub(D.p); const d = S.length(); if (d > weit) S.multiplyScalar(weit / d); if (l.length > 1) { S.x += rr(-.5, .5); S.z += rr(-.5, .5); } T.copy(D.p).add(S); const e = min(d, weit); this.S.bogen(D, T, max(.16, e / tempo), W); this.S.los(D); this.S.setze(D, W.x, W.y, W.z, 0); const n = hypot(W.x, W.z) || 1, u = D.art === 'auto' ? bus ? .8 : 2.6 : 7; this.S.taumel(D, W.z / n * -u + rr(-1, 1), rr(-1, 1) * u * .5, W.x / n * u + rr(-1, 1), 1); if (D.eigen) D.heil = D.q.health; this._verfolge(D, 1); }
    const { bild } = w, R = bild?.teile, F = this.ziel; ctx.audio?.play?.('sauger_spuck', { pos: p, vol: min(1, .65 + schwer / 3000), rate: klemm(1.15 - schwer / 9000, .7, 1.15) }); ctx.cam?.shake?.(min(.9, .3 + schwer / 2600)); if (ctx.cam) { ctx.cam.pitch -= .035; w.rueck += .028; } if (bild) { bild.s.rueck = 1.25; bild.seit = 0; } this.bild.stoss(M, F);
    if (R) { W.crossVectors(F, HOCH).normalize(); T.crossVectors(W, F); for (let i = 0; i < 26; i++) { const a = random() * PI * 2, r = rr(.1, .42), v = rr(5, 15); R.neu({ x: M.x, y: M.y, z: M.z, vx: F.x * v + (W.x * cos(a) + T.x * sin(a)) * v * r, vy: F.y * v + (W.y * cos(a) + T.y * sin(a)) * v * r, vz: F.z * v + (W.z * cos(a) + T.z * sin(a)) * v * r, zug: 4.4, t: rr(.4, 1), gr: rr(.18, .4), w: 1.5, a: .5, f: i & 1 ? STAUB : LUFT, vd: rr(-3, 3) }); } for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2, r = .3, v = rr(24, 34); R.neu({ x: M.x, y: M.y, z: M.z, vx: (F.x + (W.x * cos(a) + T.x * sin(a)) * r) * v, vy: (F.y + (W.y * cos(a) + T.y * sin(a)) * r) * v, vz: (F.z + (W.z * cos(a) + T.z * sin(a)) * r) * v, t: rr(.14, .26), gr: .035, zieh: .055, bild: 1, a: .8, f: LUFT }); } R.netz.visible = true; }
    ctx.bus.emit('waffe:schuss', { x: p.x, y: p.y, z: p.z }); ctx.peds?.alarm?.(p.x, p.z, 26); w._alle(p, 16);
  }

  // --- Was fliegt, trifft ---
  _verfolge(D, wurf) { this.flieg.push(Object.assign(D, { t: 0, wurf, schon: new Set([D.q]), kracht: 0, gemeldet: false })); if (this.flieg.length > 8) this.flieg.shift(); }
  _fluege(dt) {
    const { ctx, w, S: L } = this;
    for (let i = this.flieg.length - 1; i >= 0; i--) {
      const D = this.flieg[i]; D.t += dt; if (!D.da()) { if (D.art === 'ped' && !D.gemeldet && !D.lag) this._gelandet(D); this.flieg.splice(i, 1); continue; } L.mess(D); if (D.art === 'auto') { if (D.eigen) { D.q.health = max(D.q.health, D.heil); D.q.brennt > 0 || (D.q.kracher = min(D.q.kracher ?? 0, 9)); } if (D.c) D.c.stun = max(D.c.stun ?? 0, 1); } if (D.wurf && D.art === 'auto' && D.t > .4 && (D.q.wheelsOnGround > 0 || D.p.y - ctx.world.ground(D.p.x, D.p.z, D.p.y - .2, 0).y < D.h + .3)) { const b = exp(-1.7 * dt); D.q.vel.x *= b; D.q.vel.z *= b; } /* aufgeschlagen: rutscht aus, statt durch die halbe Stadt zu rollen */ if (D.t > 5) { this.flieg.splice(i, 1); continue; }
      if (w._schule(D.p.x, D.p.z)) { const y = min(D.v.y, 0); L.setze(D, 0, y, 0, 0); continue; } const v = D.v.length(); if (D.art === 'ped' && !D.gemeldet && (D.F.auf > 0 || D.F.art > 0)) this._gelandet(D); if (v < 4.5 || !D.wurf && v < 7) continue;
      if (D.art === 'auto' && v > 9 && random() < dt * 40) { const R = w.bild?.teile; if (R) { R.neu({ x: D.p.x, y: D.p.y, z: D.p.z, vx: D.v.x * .2, vy: D.v.y * .2, vz: D.v.z * .2, t: .6, zug: 2, gr: .5, w: 1.2, a: .28, f: STAUB }); R.netz.visible = true; } }
      const R = D.art === 'auto' ? D.r + 1.2 : 1.4; for (const q of w._ziele()) { const x = q.pos.x - D.p.x, z = q.pos.z - D.p.z, y = q.pos.y + .9 - D.p.y; if (D.schon.has(q) || x * x + z * z > R * R || abs(y) > D.h + 1.3) continue; if (D.art === 'auto') { const s = sin(D.q.heading), c = cos(D.q.heading); if (abs(x * c - z * s) > D.q.dims.w / 2 + .55 || abs(x * s + z * c) > D.q.dims.l / 2 + .55) continue; } D.schon.add(q); if (!w._trifft(q)) continue; this._umgerannt(D, q, v); }
      if (D.art !== 'auto') for (const q of ctx.vehicles?.list ?? []) { if (D.schon.has(q) || !q.dims || q === ctx.player.vehicle || !(q.mass > 0)) continue; const x = D.p.x - q.pos.x, z = D.p.z - q.pos.z; if (x * x + z * z > (q.dims.l / 2 + .8) ** 2) continue; const s = sin(q.heading), c = cos(q.heading); if (abs(x * c - z * s) > q.dims.w / 2 + .45 || abs(x * s + z * c) > q.dims.l / 2 + .45 || D.p.y < q.pos.y - .5 || D.p.y > q.pos.y + q.dims.h + .5) continue; D.schon.add(q); if (!this.S.darfAuto(q)) continue; const k = min(1.6, D.m * v / q.mass * .8); w.flug.stoss(q, D.v.x / v * k, .35, D.v.z / v * k, D.p.x, D.p.y, D.p.z); L.setze(D, -D.v.x * .25, 2.4, -D.v.z * .25, 0); ctx.audio?.play?.('hit', { pos: D.p, vol: .9, rate: .7 }); ctx.vehicles.fx?.debris?.(D.p.x, D.p.y, D.p.z, 6, '#cfd6da', 3); this._auto(q, D.p, 8 + D.m * .2); if (D.art === 'ped') this._gelandet(D); break; }
    }
  }
  /** ein Mensch schlägt auf: erst jetzt zählt er als getroffen */
  _gelandet(D) { D.gemeldet = true; if (D.lag) return; const q = D.q, p = D.p; this.ctx.bus.emit('waffe:treffer', { art: q.polizist ? 'polizist' : 'ped', ped: q, x: p.x, y: p.y, z: p.z }); }
  _umgerannt(D, q, v) {
    const { ctx, w } = this, n = hypot(D.v.x, D.v.z) || 1, dx = D.v.x / n, dz = D.v.z / n; if (q.gast) return void q.gast.getroffen?.({ x: dx, y: .4, z: dz }, { x: q.pos.x, y: q.pos.y + 1.1, z: q.pos.z }); const E = this.S.nimm('ped', q, dx, dz); if (!E) return; const k = min(1, sqrt(D.m / 500)) * .75; this.S.setze(E, D.v.x * k + rr(-2, 2), 3.5 + v * .12, D.v.z * k + rr(-2, 2), 0); this.S.taumel(E, dz * 8, rr(-3, 3), -dx * 8, 1); E.gemeldet = true; w.treffT = .22; ctx.audio?.play?.('thud', { pos: q.pos, vol: 1, rate: .8 }); ctx.audio?.play?.('hit', { pos: q.pos, vol: .7, rate: .75 }); ctx.bus.emit('waffe:treffer', { art: q.polizist ? 'polizist' : 'ped', ped: q, x: q.pos.x, y: q.pos.y + 1, z: q.pos.z }); if (D.art !== 'auto') this.S.setze(D, D.v.x * .5, max(D.v.y, 1.5), D.v.z * .5, 0);
  }
  /** Blech knallt auf etwas: Scherben, Staub, Schaden. Das eigene Auto bekommt nur einen Schreck */
  _kracht({ v, other, force = 0, x, y, z }) {
    const D = this.flieg.find((e) => e.art === 'auto' && (e.q === v || e.q === other)); if (!D || !D.wurf || force < 3 || this.zeit < (D.kracht || 0)) return; D.kracht = this.zeit + .3; const p = { x: x ?? D.p.x, y: y ?? D.p.y, z: z ?? D.p.z }, { ctx } = this, fx = ctx.vehicles?.fx, a = D.q === v ? other : v, g = min(1.6, force / 9); ctx.audio?.play?.('crash', { pos: p, vol: min(1, .4 + g * .5), rate: klemm(1.1 - D.m / 9000, .6, 1.1) }); if (force > 6) ctx.audio?.play?.('glass', { pos: p, vol: .6 });
    fx?.debris?.(p.x, p.y, p.z, 6 + g * 12 | 0, '#cfd6da', 4 + g * 3); fx?.sparks?.(p.x, p.y, p.z, 10 + g * 14 | 0); const R = this.w.bild?.teile; if (R) { for (let i = 0; i < 9 * g + 4; i++) { const w = random() * PI * 2, s = rr(1.5, 6) * g; R.neu({ x: p.x, y: p.y, z: p.z, vx: cos(w) * s, vy: rr(.3, 2), vz: sin(w) * s, zug: 2.6, t: rr(.7, 1.5), gr: rr(.35, .8), w: 1.3, a: .42, f: STAUB, vd: rr(-1, 1) }); } R.neu({ x: p.x, y: p.y + .2, z: p.z, t: .08, gr: 1.6 * g + .6, bild: 2, glut: 1, f: [3.2, 2.6, 1.6], a: .9 }); R.netz.visible = true; }
    const d = hypot(p.x - ctx.camera.position.x, p.z - ctx.camera.position.z); ctx.cam?.shake?.(min(.8, g * .6) * max(.15, 1 - d / 60)); if (!this.w._schule(p.x, p.z)) ctx.furniture?.knock?.(p.x, p.z, 2 + D.r * .6, D.v.x * .4, D.v.z * .4); this._auto(D.q, p, 22 + force * 2.4); if (a && a !== ctx.player.vehicle && this.S.darfAuto(a)) this._auto(a, p, 16 + force * 2.4);
  }
  _auto(v, p, schaden) { if (!this.S.eigen(v) && (v.health = max(0, v.health - schaden)) <= 0 && !(v.brennt > 0) && !v.wrack && ['car', 'truck', 'bus'].includes(v.kind) && !this.ctx.vehicles.feuer?._ruhe?.()) this.ctx.vehicles.feuer?.zuende?.(v); if ((v._saugT ?? -9) > this.zeit - 1) return; v._saugT = this.zeit; this.w._auto(v); this.ctx.bus.emit('waffe:treffer', { art: 'auto', v, x: p.x, y: p.y, z: p.z }); }
}
