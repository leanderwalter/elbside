// Gruß vom Flugplatz: Die Signalpistole schießt eine rote Rauchpatrone im Bogen, der Rauch markiert die Stelle, der Funk meldet sich, vier Sekunden später legen zwei F-17 quer davor einen Teppich aus acht Bomben.
// Eine Bestellung zur Zeit. Rund um die Schule, im Haus und im Wasser kommt niemand, dann gibt es die Patrone zurück.
import * as THREE from 'three';
import { Staffel, patrone, BOMBEN } from './lib-staffel.js';
import { wumms, RUSS, RAUCH, STAUB } from './lib-wumms.js';
const { sin, cos, hypot, atan2, min, max, abs, exp, random, sqrt, PI } = Math, V = THREE.Vector3, rr = (a, b) => a + random() * (b - a), aus = (l) => l[random() * l.length | 0], wk = (a) => atan2(sin(a), cos(a)), glatt = (a, b, v) => { v = min(1, max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
const O = new V(), D = new V(), G = 9.8, AN = 4 /* s bis zum ersten Einschlag */, TEMPO = 165, FALL = 1.15, ABSTAND = 7, SCHULE = [950, -1117, 175], FUNK = 'Storch 1, am Funk';
const ZUSAGE = ['Storch 1 hat Rot. Zwei Maschinen, acht Pakete, vier Sekunden. Bitte zu Hause sein.', 'Bestellung ist eingegangen. Wir klingeln nicht, wir pfeifen.', 'Roter Rauch gesehen. Unterschrift ist nicht nötig.', 'Storch 1 im Anflug. Mindestbestellwert ist erreicht.', 'Wir sehen den Rauch. Wer da steht, steht da nicht mehr lange.', 'Verstanden. Wir liefern bis vor die Haustür. Die Haustür danach eher nicht.'];
const FERTIG = ['Zugestellt. Beim Nachbarn auch.', 'Pakete sind unten. Bewertung bitte mit fünf Sternen.', 'Lieferung abgelegt. Wo genau, sieht man ja.', 'Storch 1 dreht heim. Trinkgeld einfach in den Krater legen.', 'Das war’s. Verpackung bitte selbst entsorgen.', 'Zurück zum Düsenhof. Um drei gibt es Kuchen.'];
const HAUS = ['In Gebäude liefern wir nicht. Stell dich raus.', 'Wir passen nicht durch die Tür. Komm raus und versuch es noch mal.'], NASS = ['Nasser Rauch. Den sieht hier oben keiner.', 'Die Elbe hat keine Hausnummer. Such was Trockenes.'], WARTE = ['Eine Bestellung nach der anderen.', 'Storch 1 ist noch unterwegs. Geduld.'], ROT = ['#e0301c', '#c21f12', '#f0523a', '#a81a10'], BALLEN = [[.72, .035, .018], [.86, .075, .03], [.55, .02, .012]];

export default class Luftschlag {
  constructor(ctx, waffe) {
    this.ctx = ctx; this.w = waffe; this.W = wumms(ctx); this.k = null; this.b = null; this.rauchT = 0; this.dampf = null; this.sagT = 0; this.toene = []; const m = waffe.bild?.mat ?? new THREE.MeshStandardMaterial({ vertexColors: true }); this.st = new Staffel(ctx, m); const n = this.netz = new THREE.Mesh(patrone(), m); n.name = 'luftschlag:patrone'; n.castShadow = true; n.raycast = () => {}; n.visible = false; n.scale.setScalar(1.5); ctx.scene.add(n);
    ctx.audio?.preload?.(['signal', 'signal_laden', 'signal_rauch', 'ueberflug', 'bombenpfiff', 'funk_an']); ctx.bus.on('pause', (v) => { if (v !== false) this._stumm(); });
  }
  get aktiv() { return !!(this.k || this.b || this.dampf || this.W.aktiv); }
  vor(dt, ab) { this.sagT -= dt; if (!this.st.da) this.st.bau(2); if (!this.k && !this.b) return true; if (ab && this.sagT <= 0) { this.sagT = 3; this.ctx.ui?.toast?.({ de: aus(WARTE) }); } return false; }
  weg() {}
  leer() { this.k = this.b = this.dampf = null; this.netz.visible = false; this.st.weg(); this.W.leer(); this._stumm(); }
  _stumm() { for (const t of this.toene) t?.stop?.(.15); this.toene.length = 0; }
  _ton(n, o) { const t = this.ctx.audio?.play?.(n, o); if (t) { this.toene.push(t); if (this.toene.length > 14) this.toene.shift(); } return t; }
  _funk(text) { this._ton('funk_an', { vol: .6 }); this.ctx.ui?.subtitle?.(FUNK, { de: text }, 3200, { sofort: true, voice: false }); }

  schuss({ von, nach, p, A }) { this.k = { x: von.x, y: von.y, z: von.z, v: this.w.flug._bogen(von, nach, A.tempo), t: 0, px: p.x, pz: p.z, r: A.radius }; this.netz.visible = true; const fx = this.ctx.vehicles?.fx; for (let i = 0; i < 8; i++) fx?.puff?.({ x: von.x, y: von.y, z: von.z, vx: this.k.v.x * rr(.03, .14) + rr(-.5, .5), vy: rr(0, 1), vz: this.k.v.z * rr(.03, .14) + rr(-.5, .5), life: rr(.4, .9), s0: .12, s1: rr(.6, 1.1), color: aus(ROT), a: .5, drag: 2.4 }); }

  update(dt) { if (!(dt > 0)) return; if (this.k) this._patrone(dt); if (this.b) this._bestellung(dt); if (this.dampf) this._dampf(dt); this.W.update(dt); }

  // --- die Patrone ---
  _patrone(dt) {
    const k = this.k, { ctx } = this, { world: w } = ctx, fx = ctx.vehicles?.fx, x = k.x, y = k.y, z = k.z; k.t += dt; k.v.y -= G * dt; const dx = k.v.x * dt, dy = k.v.y * dt, dz = k.v.z * dt, l = hypot(dx, dy, dz) || 1e-4, eig = ctx.player.vehicle; let h = w.raycast(O.set(x, y, z), D.set(dx / l, dy / l, dz / l), l + .05); if (h && eig && h.collider?.data === eig) h = null; let ende = !!h || k.t > 9; const bis = h ? h.dist : l;
    for (let s = min(.5, bis); ; s = min(bis, s + .5)) { k.x = x + dx * s / l; k.y = y + dy * s / l; k.z = z + dz * s / l; if (k.t > .1 && this.w.flug._beruehrt(k)) { ende = true; break; } if (s >= bis) break; }
    const nass = w.waterLevel(k.x, k.z); if (nass != null && k.y < nass && w.height(k.x, k.z) < nass) { fx?.splash?.(k.x, nass, k.z, 1.5); ctx.audio?.play?.('splash', { pos: { x: k.x, y: nass, z: k.z }, vol: .7 }); return this._nein(aus(NASS)); }
    this.netz.position.set(k.x, k.y, k.z); this.netz.rotation.set(atan2(k.v.y, hypot(k.v.x, k.v.z)), atan2(-k.v.x, -k.v.z), k.t * 9, 'YXZ');
    k.ab = (k.ab ?? 0) + dt; while (k.ab > .02) { k.ab -= .02; const q = random(); this.W.ballen({ x: k.x - dx * q, y: k.y - dy * q, z: k.z - dz * q, vx: rr(-.4, .4), vy: rr(.1, .7), vz: rr(-.4, .4), t: rr(1, 1.7), r0: .12, r1: rr(.3, .5), f: aus(BALLEN), weg: .3, schrumpft: true }); } this._glut(k.x, k.y, k.z, .55);
    if (ende) { const g = h && h.kind === 'terrain' ? k.y : w.ground(k.x, k.z, k.y + .3, .3).y; this._landet(k.x, max(g, w.height(k.x, k.z)), k.z); }
  }
  _glut(x, y, z, g) { const R = this.w.bild?.teile; if (!R) return; R.neu({ x, y, z, t: .05, gr: g * rr(.8, 1.15), bild: 2, glut: 1, f: [7, 1.3, .5], a: .9 }); R.netz.visible = true; }
  /** kommt nicht: Patrone zurück ins Rohr */
  _nein(text) { this.k = null; this.netz.visible = false; const W = this.w, S = W.arsenal; if (W.art.id === 'luftschlag' && W.an) { if (W.magazin > 0) { if (S.da.luftschlag) S.da.luftschlag.vorrat++; } /* schon nachgeladen */ else { W.magazin = 1; W.laedt = 0; } } else S.setze('luftschlag', 1); this._funk(text); }
  _landet(x, y, z) {
    const { ctx } = this, fx = ctx.vehicles?.fx, P = ctx.player.pos; if (hypot(x - SCHULE[0], z - SCHULE[1]) < SCHULE[2]) { for (let i = 0; i < 6; i++) fx?.smoke?.(x, y + .2, z, 0, 0, .7); return this._nein('Da nicht. Da lernen welche.'); }
    if (ctx.nurRaum || ctx.innen?.raum?.(x, y + .6, z) || ctx.innen?.raum?.(P.x, P.y + 1, P.z)) { for (let i = 0; i < 6; i++) fx?.smoke?.(x, y + .2, z, 0, 0, .7); return this._nein(aus(HAUS)); }
    const k = this.k; this.k = null; this.netz.position.set(x, y + .05, z); this.netz.rotation.set(.12, random() * 6, 1.2, 'YXZ'); this._ton('signal_rauch', { pos: { x, y, z }, vol: .8 });
    const { h, hoch } = this._bahn(x, y, z, atan2(-(x - k.px), -(z - k.pz)), hypot(x - k.px, z - k.pz)), fxr = -sin(h), fzr = -cos(h), sx = cos(h), sz = -sin(h);
    const B = []; for (let i = 0; i < BOMBEN; i++) { const r = i & 1, n = i >> 1, s = (n - 1.5) * ABSTAND + (r ? 1.75 : -1.75), q = r ? 4.5 : -4.5, bx = x + fxr * s + sx * q, bz = z + fzr * s + sz * q; B.push({ x: bx, z: bz, y: this._oben(bx, bz, hoch - 2), s, q, t: AN + n * .21 + r * .1, da: 0, roll: rr(-.3, .3) }); }
    this.b = { x, y, z, h, fxr, fzr, sx, sz, hoch, t: 0, B, r: k.r, rauch: 0, kopf: 0, pfiff: 0, drueber: 0 }; this._funk(aus(ZUSAGE)); this._kopf();
  }
  /** Aus welcher Richtung? Die Straße entlang, schräg von hinten über die Schulter oder quer davor: dort, wo am wenigsten Dächer im Weg stehen und man sie noch im Bild hat. Nah am Spieler nur quer. -> { h, hoch } */
  _bahn(x, y, z, blick, weit) {
    const R = this.ctx.world.roads?.nearest?.(x, z, 14), K = [[.6, 0], [-.6, 0], [1, 0], [-1, 0], [PI / 2, 3], [-PI / 2, 3]]; if (R) for (const q of [R.heading, R.heading + PI]) { const a = wk(q - blick); if (abs(a) < 1.75) K.push([a, -9]); } let best = null;
    for (const [a, b] of K) { const h = blick + a, dx = -sin(h), dz = -cos(h); let m = 0, sum = 0, n = 0; for (let s = -120; s <= 160; s += 20) for (const q of [-9, 9]) { const o = this._oben(x + dx * s + dz * -q, z + dz * s + dx * q, y + 90) - y; m = max(m, o); sum += o; n++; if (abs(s) < 21 && o > 4) sum += 40; } const p = m * .6 + sum / n + b + (weit < 34 ? max(0, 1.25 - abs(a)) * 40 : 0) + random() * 4; if (!best || p < best.p) best = { p, h }; }
    const h = best.h, dx = -sin(h), dz = -cos(h); let hoch = y + 27; for (let s = -240; s <= 240; s += 15) for (const q of [-10, 10]) hoch = max(hoch, this._oben(x + dx * s - dz * q, z + dz * s + dx * q, y + 140) + (abs(s) < 180 ? 13 : 8)); return { h, hoch: min(hoch, y + 105) };
  }
  _oben(x, z, von) { const w = this.ctx.world, r = w.raycast(O.set(x, von, z), D.set(0, -1, 0), von + 60), n = w.waterLevel(x, z), y = r ? von - r.dist : w.height(x, z); return n != null && n > y ? n : y; }
  _kopf() { const b = this.b, P = this.ctx.player.vehicle?.pos ?? this.ctx.player.pos, dx = P.x - b.x, dz = P.z - b.z, s = abs(dx * b.fxr + dz * b.fzr), q = abs(dx * b.sx + dz * b.sz); if (s > 26 || q > 17) return false; this.ctx.ui?.banner?.({ de: 'Kopf runter!' }, { de: 'Du stehst mitten in der Lieferung' }, { ms: 1700 }); this._ton('alarm_kopf', { vol: .7 }); return true; }

  // --- Anflug, Abwurf, Teppich ---
  _bestellung(dt) {
    const b = this.b, { ctx } = this, fx = ctx.vehicles?.fx, t0 = b.t, t = b.t += dt, C = ctx.camera.position; if (!this.st.da) this.st.bau(t > 1.6 ? Infinity : 6);
    if (t < AN + .3) { b.rauch += dt * 13; while (b.rauch > 1) { b.rauch--; const w = ctx.sky?.wind, v = rr(5.5, 8.5); this.W.ballen({ x: b.x + rr(-.12, .12), y: b.y + .25, z: b.z + rr(-.12, .12), vx: (w?.x ?? 0) * .3 + rr(-.6, .6), vy: v, vz: (w?.z ?? 0) * .3 + rr(-.6, .6), zug: .42, t: rr(2.8, 3.8), r0: .28, r1: rr(1.5, 2.5), f: aus(BALLEN), weg: .55, auf: .1 }); if (random() < .5) fx?.puff?.({ x: b.x, y: b.y + .3, z: b.z, vx: rr(-2, 2), vy: rr(.3, 1.4), vz: rr(-2, 2), life: rr(1.6, 2.8), s0: .5, s1: rr(3, 5), color: aus(ROT), a: .4, drag: 1.1 }); } this._glut(b.x, b.y + .22, b.z, .8); if (random() < dt * 20) fx?.sparks?.(b.x, b.y + .2, b.z, 0, 0, 2, 2.2); }
    if (t0 < 1.7 && t >= 1.7 && this._kopf()) b.kopf = 1; if (t0 < AN - 2.75 && t >= AN - 2.75) this._ton('ueberflug', { pos: { x: b.x, y: b.y + 25, z: b.z }, vol: 1 }); if (!b.pfiff && t > AN - FALL) { b.pfiff = 1; this._ton('bombenpfiff', { pos: { x: b.x, y: b.y + 8, z: b.z }, vol: .9 }); }
    // Bahnmeter: s = 0 über dem Rauch. Abwurf 80 m davor, das erste Paket schlägt ein, wenn sie schon vorbei sind
    let weg = true; for (let i = 0; i < 2; i++) {
      const s = (t - AN + FALL - .42) * TEMPO - 70 - i * 13, q = i ? 9 : -9; if (s > 900) continue; if (s < -640) { weg = false; continue; } weg = false; const k = max(0, s - 60), y = b.hoch - 2.2 + i * 3 + 26 * glatt(-80, -420, s) + k * k * .00042 + min(k, 200) * .02, nick = s > 60 ? min(.5, k * .00095 + .02) : -.055 * glatt(-60, -140, s) * glatt(-430, -300, s), kur = max(0, s - 90), roll = -(i ? 1 : -1) * glatt(90, 230, s) * 1.15, aus_ = q + (i ? 1 : -1) * kur * kur * .0007; b['j' + i] ??= { x: 0, y: 0, z: 0 }; const j = b['j' + i];
      j.x = b.x + b.fxr * s + b.sx * aus_; j.z = b.z + b.fzr * s + b.sz * aus_; j.y = y; this.st.fliegt(i, j.x, j.y - 2, j.z, b.h - (i ? 1 : -1) * min(.5, kur * .0014), nick, roll, t); if (fx && hypot(j.x - C.x, j.z - C.z) < 420) { b.str = (b.str ?? 0) + dt; for (const e of [-5.1, 5.1]) fx.puff({ x: j.x + b.sx * e * cos(roll) + b.fxr * -3, y: j.y + sin(roll) * -e * .9, z: j.z + b.sz * e * cos(roll) + b.fzr * -3, life: .55, s0: .22, s1: .5, color: '#ffffff', a: .5, drag: 3 }); }
      if (!(b.drueber & 1 << i) && s > -30) { b.drueber |= 1 << i; const d = hypot(ctx.player.pos.x - b.x, ctx.player.pos.z - b.z); if (d < 130) ctx.cam?.shake?.(.55 * (1 - d / 130) + .12); for (let n = 0; n < 8; n++) fx?.dust?.(b.x + b.fxr * rr(-18, 18) + b.sx * rr(-9, 9), b.y + .3, b.z + b.fzr * rr(-18, 18) + b.sz * rr(-9, 9), b.fxr * 14, b.fzr * 14, 1.1); }
    } if (weg) this.st.jetsWeg();
    let offen = false; b.B.forEach((o, i) => { if (o.da === 2) return; offen = true; const u = (t - o.t + FALL) / FALL; if (u < 0) return; if (u >= 1) { o.da = 2; this.st.bombeWeg(i); this._bumm(o, b, i); return; } o.da = 1; const v = 1 - (1 - u) ** 1.8, y0 = b.hoch - 3, s0 = -70 + o.s, s = s0 + (o.s - s0) * v, q = o.q * 2 + (o.q - o.q * 2) * v, y = y0 + (o.y + .6 - y0) * u * u, dv = 1.8 * (1 - u) ** .8 * 70, df = 2 * u * (y0 - o.y); this.st.bombe(i, b.x + b.fxr * s + b.sx * q, y, b.z + b.fzr * s + b.sz * q, b.h, -atan2(df, dv + 4), o.roll + u * 2); });
    if (!offen && !b.leer) { b.leer = t; this.netz.visible = false; this.dampf = { b, t: 0, n: 0 }; } if (b.leer && !b.gesagt && t > b.leer + 1.5) { b.gesagt = true; this._funk(aus(FERTIG)); } if (!offen && weg && b.gesagt) { this.st.weg(); this.b = null; }
  }
  _bumm(o, b, i) {
    const { ctx, W } = this, w = ctx.world, fx = ctx.vehicles?.fx, n = w.waterLevel(o.x, o.z), r = 7 + (i * 5 % 3) + (b.r > 9 ? 1 : 0), nass = n != null && n >= o.y - .3 && w.height(o.x, o.z) < n - .3;
    W.sprengen({ x: o.x, y: o.y + .15, z: o.z }, r, { brennt: 1, kette: 4, wucht: 1.1, bild: (p, R) => W.bumm(p, R / 9 * 1.12, { pilz: i === 2 || i === 5, klang: i & 1 ? null : 'rakete_knall' }) }); if (nass) return;
    for (let k = 0; k < 9; k++) { const a = random() * 6.28, v = rr(2, 6); fx?.puff?.({ x: o.x + cos(a), y: o.y + .4, z: o.z + sin(a), vx: cos(a) * v, vy: rr(9, 21), vz: sin(a) * v, life: rr(.9, 1.8), s0: .4, s1: rr(.9, 1.7), color: k % 2 ? '#6b5a45' : '#4a4038', a: .9, g: 12, drag: .4 }); } // Erdfontäne
  }
  /** danach steht eine Wand aus Staub und Ruß über der Stelle und zieht mit dem Wind ab */
  _dampf(dt) {
    const d = this.dampf, b = d.b, w = this.ctx.sky?.wind; d.t += dt; d.n += dt * 11 * (1 - d.t / 3.2); while (d.n > 1) { d.n--; const s = rr(-16, 16), q = rr(-6, 6), x = b.x + b.fxr * s + b.sx * q, z = b.z + b.fzr * s + b.sz * q; if (this.W.b.n < 330) this.W.ballen({ x, y: this.W.hoehe(x, z, b.y) + .4, z, vx: (w?.x ?? 0) * .35 + rr(-.6, .6), vy: rr(1.4, 3.2), vz: (w?.z ?? 0) * .35 + rr(-.6, .6), zug: .35, t: rr(3.6, 5.4), r0: .5, r1: rr(1.7, 3), heiss: random() < .3 ? .7 : 0, kalt: .8, f: random() < .35 ? STAUB : random() < .5 ? RUSS : RAUCH, weg: .5, auf: .5 }); } if (d.t > 3) this.dampf = null;
  }
}
