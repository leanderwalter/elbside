// Spielregeln, Ballflug und Gegner fürs Tennis (games/tennis.js). Reine Logik ohne three.js, läuft auch in Node (Eichung mit einem Bot).
// Platzraum: x rechts, y über dem Sand, z längs; Spieler bei +z, Lorenz bei -z, Netz bei z = 0. Alle Flüge sind Wurfparabeln in Stücken { t, x, y, z, vx, vy, vz, g }: So lässt sich der Treffpunkt genau vorausrechnen.
// update(dt, { x, y, art }): x, y = Richtung -1..1 (y vorwärts), art = eben gedrückter Schlag 'top' | 'slice' | 'hart'. Ereignisse liegen danach in ev.
export const HL = 11.885, HW = 4.115, DW = 5.485, AL = 6.4, NH = .95, R = .035, SATZ = 2;
const { abs, min, max, hypot, sign, sqrt } = Math, klemm = (v, a, b) => v < a ? a : v > b ? b : v, G = 9.81;
/** Sprung: wie viel Tempo längs und nach oben bleibt; Fallbeschleunigung im Flug (Topspin drückt, Slice trägt) */
const ART = { top: { l: .74, h: .8, g: 13.5 }, slice: { l: .6, h: .5, g: 8.4 }, stopp: { l: .34, h: .5, g: 9.8 }, hart: { l: .8, h: .66, g: 11.5 }, lob: { l: .55, h: .74, g: 9.8 }, auf: { l: .76, h: .7, g: 12 } };
/** Stärke von Lorenz je Siegen: Lauftempo, Reaktion, Grundfehler, Flugzeit seiner Bälle, Lust auf die Ecken, Flugzeit Aufschlag */
export const STUFEN = [{ v: 4.3, re: .44, f: .1, T: 1.0, eck: .5, auf: .98 }, { v: 4.8, re: .37, f: .08, T: .92, eck: .65, auf: .88 }, { v: 5.3, re: .3, f: .062, T: .84, eck: .8, auf: .8 }, { v: 5.7, re: .24, f: .048, T: .78, eck: .92, auf: .73 }];
const ZAHL = ['0', '15', '30', '40'];
export const lage = (s, t) => { const b = s.t; for (const q of s.L) { if (t <= q.d || q === b) { t = min(t, q.d); return { x: q.x + q.vx * t, y: q.y + q.vy * t - .5 * q.g * t * t, z: q.z + q.vz * t }; } t -= q.d; } };

export class Kern {
  constructor({ rnd = Math.random, stufe = 0 } = {}) {
    Object.assign(this, { rnd, stufe, S: STUFEN[klemm(stufe, 0, 3)], ev: [], punkte: [0, 0], spiele: [0, 0], wert: 0, perfekt: 0, asse: 0, laengster: 0, rally: 0, sub: 'pause', pause: .1, zeit: 0, ende: false });
    this.me = { ich: true, s: 1, x: 1, z: HL + .3, vx: 0, vz: 0, sw: null }; this.er = { s: -1, x: -1, z: -HL - .3, vx: 0, vz: 0, sw: null }; this.auf = this.me; this.b = { on: false, x: 0, y: 1, z: HL, L: [], t: 0 }; this.zweiter = false;
  }
  n(s) { return (this.rnd() + this.rnd() + this.rnd() - 1.5) * s * 1.15; }
  get seite() { return (this.punkte[0] + this.punkte[1]) % 2 ? -1 : 1; } // +1: von rechts aufschlagen
  stand() { const [a, b] = this.punkte; return `${ZAHL[a]}:${ZAHL[b]}`; }

  // --- Ball ---
  /** Flug von p nach (tx, tz) in T Sekunden; hebt den Bogen, bis das Netz frei ist, außer der Ball soll hängen bleiben */
  flug(p, tx, tz, T, art, netz) {
    const A = ART[art], s = sign(p.z); let g = A.g, vx, vz, vy, tn, yn; for (let i = 0; i < 26; i++) { vx = (tx - p.x) / T; vz = (tz - p.z) / T; vy = (R - p.y + .5 * g * T * T) / T; tn = -p.z / vz; yn = p.y + vy * tn - .5 * g * tn * tn; if (netz || yn > NH + .16) break; T *= 1.05; }
    const L = [], b = this.b; if (netz) { const y1 = .35 + this.rnd() * .45; vy = (y1 - p.y + .5 * g * tn * tn) / tn; L.push({ x: p.x, y: p.y, z: p.z, vx, vy, vz, g, d: tn - .012 }); const x = p.x + vx * tn; L.push({ x, y: y1, z: s * .12, vx: 0, vy: -.2, vz: s * .5, g: G, d: (sqrt(.04 + 2 * G * (y1 - R)) - .2) / G }); }
    else { L.push({ x: p.x, y: p.y, z: p.z, vx, vy, vz, g, d: T }); const v1 = abs(vy - g * T) * A.h, lx = vx * A.l, lz = vz * A.l, d2 = 2 * v1 / G; L.push({ x: tx, y: R, z: tz, vx: lx, vy: v1, vz: lz, g: G, d: d2 }); const v2 = v1 * .6; L.push({ x: tx + lx * d2, y: R, z: tz + lz * d2, vx: lx * .7, vy: v2, vz: lz * .7, g: G, d: 2 * v2 / G }); }
    Object.assign(b, { on: true, L, t: 0, i: 0, netz: !!netz, art, T, ab: this.zeit }); this.treff = null; return b;
  }
  /** Treffpunkt für Seite s ab jetzt: { t (Sekunden bis dahin), x, y, z, volley, hoch } */
  suche(f) {
    const b = this.b; if (!b.on || b.netz) return null; const [a, c] = b.L; let r = null;
    if (f.ich && f.z < 8.2 && b.i === 0) { const t = (f.z - .35 - a.z) / a.vz; if (t > 0 && t < a.d) { const q = lage(b, t); if (q.y < 2.75 && q.y > .15) r = { t: t - b.t, ...q, volley: true }; } }
    if (!r) { const top = c.vy / G, yT = R + c.vy * c.vy / (2 * G), w = yT > 1.15 ? top + sqrt(2 * (yT - 1.08) / G) : top * 1.06; let t = w; const rand = HL + 2.6, zt = abs(c.z + c.vz * t); if (zt > rand && abs(c.vz) > .1) t = max(.12, (rand - abs(c.z)) / abs(c.vz)); t = min(t, c.d * .93); const q = lage(b, a.d + t); r = { t: a.d + t - b.t, ...q }; }
    r.hoch = r.y > 1.62; return r;
  }

  // --- Ablauf ---
  neu() { // nächster Ballwechsel: aufstellen
    const s = this.seite, A = this.auf, Z = A === this.me ? this.er : this.me; this.b.on = false; this.b.hand = A; this.rally = 0; this.treff = null; this.arm = null; this.wurf = -1; this.sub = 'aufschlag'; this.t0 = this.zeit; A.ziel = { x: A.s * s * 1.1, z: A.s * (HL + .3) }; Z.ziel = { x: Z.s * s * 2.5, z: Z.s * (HL + .7) }; this.me.sw = this.er.sw = null; this.warte = 1.15 + this.rnd() * .5; this.ev.push({ n: 'bereit', ich: A === this.me, zweiter: this.zweiter });
  }
  schlage(f, p, art, o) { // o: tx, tz, T, netz, q
    const vh = (p.x - f.x) * f.s >= -.05; f.sw = { art: o.bild ?? (art === 'slice' || art === 'stopp' ? 'slice' : o.hoch || art === 'auf' ? 'smash' : 'top'), vh: vh || o.hoch, x: p.x, y: p.y, z: p.z, t: 0 }; this.flug(p, o.tx, o.tz, o.T, art, o.netz); this.b.von = f; this.b.q = o.q; if (art !== 'auf') this.rally++; this.laengster = max(this.laengster, this.rally); this.ev.push({ n: 'schlag', f, art, q: o.q, hoch: o.hoch, volley: o.volley, x: p.x, y: p.y, z: p.z }); const g = f === this.me ? this.er : this.me; g.plan = null; g.re = this.S.re * (.8 + this.rnd() * .5); this.arm = null;
  }
  update(dt, e = {}) {
    if (this.ende) return; this.zeit += dt; for (const f of [this.me, this.er]) if (f.sw && (f.sw.t += dt) > .55) f.sw = null;
    if (this.sub === 'pause') { this.gehe(this.me, dt, 0, 0, 0); this.gehe(this.er, dt, 0, 0, 0); this.rolle(dt); if ((this.pause -= dt) <= 0) { if (this.fertig) { this.ende = true; this.ev.push({ n: 'ende', sieg: this.spiele[0] > this.spiele[1] }); } else this.neu(); } return; }
    if (this.sub === 'aufschlag') return this.aufschlag(dt, e); this.spiel(dt, e);
  }
  gehe(f, dt, x, z, v) { const l = hypot(x, z), k = 1 - Math.exp(-dt * 11), X = l > 1e-3 ? x / l * v : 0, Z = l > 1e-3 ? z / l * v : 0; f.vx += (X - f.vx) * k; f.vz += (Z - f.vz) * k; f.x = klemm(f.x + f.vx * dt, -7, 7); f.z += f.vz * dt; f.z = f.s * klemm(f.z * f.s, 1.1, 15.4); }
  zu(f, dt, q, v) { const dx = q.x - f.x, dz = q.z - f.z, l = hypot(dx, dz); this.gehe(f, dt, dx, dz, l < .04 ? 0 : min(v, l * 7)); return l; }
  aufschlag(dt, e) {
    const A = this.auf, ich = A === this.me, s = this.seite, da = this.zu(A, dt, A.ziel, 5) < .25; this.zu(ich ? this.er : this.me, dt, (ich ? this.er : this.me).ziel, 4.5); const p = { x: A.x + A.s * .28, z: A.z - A.s * .35 }, b = this.b;
    if (this.wurf < 0) { b.x = A.x + A.s * .3; b.y = 1.05; b.z = A.z - A.s * .3; if (!da) return; if (ich ? !!e.art : (this.warte -= dt) < 0) { this.wurf = 0; this.ev.push({ n: 'wurf', ich }); } return; }
    this.wurf += dt; const w = this.wurf, W = .74; b.x = p.x; b.z = p.z; b.y = 1.4 + 4.95 * w - .5 * G * w * w; const rest = W - w; this.treff = { t: rest, x: p.x, y: 2.55, z: p.z, auf: true };
    if (!ich) { if (rest <= 0) { const f = this.rnd() < (this.zweiter ? .02 : .1), tx = -A.s * s * (.5 + this.rnd() * 3), T = this.S.auf * (this.zweiter ? 1.2 : 1); this.schlage(A, { x: p.x, y: 2.55, z: p.z }, 'auf', { tx: f && this.rnd() < .5 ? tx : tx, tz: f ? -A.s * (AL + .5) : -A.s * (4.6 + this.rnd() * 1.4), T, q: 2 }); this.sub = 'spiel'; this.vomAuf = true; } return; }
    if (e.art) { const d = abs(rest), q = d < .06 ? 3 : d < .13 ? 2 : d < .22 ? 1 : 0, r = klemm(e.x ?? 0, -1, 1), tx = klemm(-s * 2.05 + r * 1.75 + this.n([.9, .45, .25, .12][q]), -4.4, 4.4), hart = e.art === 'hart'; const schief = q === 0 || hart && q < 2; this.schlage(A, { x: p.x, y: max(1.6, min(2.6, b.y)), z: p.z }, 'auf', { tx, tz: schief && this.rnd() < .5 ? -AL - .6 : -5.5 + this.n([1, .6, .35, .2][q]), T: [.95, .86, .74, .62][q] * (hart ? .84 : e.art === 'slice' ? 1.18 : 1), netz: schief && this.rnd() < .5, q }); this.sub = 'spiel'; this.vomAuf = true; if (q === 3) this.perfekt++; return; }
    if (b.y < 1.15) { this.wurf = -1; this.treff = null; this.ev.push({ n: 'gefangen' }); }
  }
  /** Ball weiterbewegen; meldet Aufsprünge */
  rolle(dt) {
    const b = this.b; if (!b.on) return; b.t += dt; let t = b.t; for (let i = 0; i < b.L.length; i++) { if (t <= b.L[i].d) { if (b.i < i) { b.i = i; const q = b.L[i]; this.ev.push({ n: b.netz && i === 1 ? 'netz' : 'sprung', x: q.x, z: q.z, v: hypot(q.vx, q.vz), nr: i }); } break; } t -= b.L[i].d; if (i === b.L.length - 1) { b.i = 9; b.on = !b.netz && false; } }
    const q = lage(b, b.t); if (q) Object.assign(b, q);
  }
  drin(q, f) { const l = -f.s * q.z; if (this.vomAuf) { const s = this.seite; return l > 0 && l <= AL + .05 && q.x * -f.s * s >= -.05 && abs(q.x) <= HW + .05; } return l > 0 && l <= HL + .05 && abs(q.x) <= HW + .05; }
  spiel(dt, e) {
    const { me, er, b } = this, v = b.von, alt = b.i; this.rolle(dt);
    if (b.netz) { if (b.i >= 1) return this.fehler('netz'); } else if (alt === 0 && b.i >= 1) { const q = b.L[1]; if (!this.drin(q, v)) return this.fehler('aus'); this.vomAuf2 = this.vomAuf; this.vomAuf = false; } else if (b.i >= 2) { const ass = this.rally === 0; return this.punkt(v, ass ? 'ass' : 'gewinn'); }
    // Lorenz
    if (v === me) { er.re -= dt; if (er.re < 0) { const k = this.suche(er); er.plan = k; if (k) { const d = this.zu(er, dt, { x: k.x + .85 * (k.x > er.x ? -1 : 1) * 1, z: k.z - .3 }, this.S.v); void d; if (k.t <= 0 || k.t < dt) this.lorenz(k); } } else this.gehe(er, dt, 0, 0, 0); }
    else this.zu(er, dt, { x: -b.x * .12, z: -HL - .9 }, this.S.v * .72);
    // Spieler
    const r = hypot(e.x ?? 0, e.y ?? 0) > .25, V = 6.6; if (v === er) {
      const k = this.treff = this.suche(me); if (!k) { this.gehe(me, dt, 0, 0, 0); return; } const seite = k.x >= me.x ? -1 : 1, q = { x: k.x + seite * .8, z: k.volley ? me.z : k.z + .3 }, nah = hypot(q.x - me.x, q.z - me.z);
      if (this.arm || r && k.t < .3 && nah < 1.1) this.zu(me, dt, q, V); else if (r) { const dir = { x: e.x, z: -e.y }, l = hypot(dir.x, dir.z), hin = nah > .15 && (dir.x * (q.x - me.x) + dir.z * (q.z - me.z)) > 0; hin ? this.zu(me, dt, q, V) : this.gehe(me, dt, dir.x / l, dir.z / l, V); } else this.zu(me, dt, q, V * .3); // wer nichts drückt, trabt mit; wer in die richtige Richtung drückt, sprintet genau hin
      if (e.art && !this.arm) { if (k.t < .62) this.arm = { art: e.art, d: k.t }; else this.ev.push({ n: 'frueh' }); }
      if (this.arm && k.t <= dt * .5) this.ich(k, e); else if (!this.arm && k.t < -.16) { this.arm = null; }
    } else { const ruhe = { x: -.12 * b.x, z: me.z < 8 ? 3.4 : HL + .7 }; if (r) { const l = hypot(e.x, e.y); this.gehe(me, dt, e.x / l, -e.y / l, V); } else this.zu(me, dt, ruhe, V * .5); if (e.art) this.ev.push({ n: 'nochnicht' }); }
  }
  ich(k, e) {
    const { me } = this, a = this.arm, weg = abs(hypot(k.x - me.x, (k.z - me.z) * .7)); if (weg > 2.05) { this.arm = null; me.sw = { art: 'top', vh: k.x > me.x, x: me.x + klemm(k.x - me.x, -1.2, 1.2), y: k.y, z: me.z - .4, t: 0, luft: true }; this.ev.push({ n: 'luft' }); this.treff = null; this.arm = { tot: true, art: 'top', d: 9 }; return; } if (a.tot) return;
    const d = abs(a.d - .1); let q = d < .07 ? 3 : d < .17 ? 2 : d < .34 ? 1 : 0; const streck = weg > 1.35; if (streck) q = min(q, 1); const x = klemm(e.x ?? 0, -1, 1), y = klemm(e.y ?? 0, -1, 1), hart = a.art === 'hart', schmetter = hart && k.hoch; let art = a.art === 'slice' ? y < -.4 ? 'stopp' : 'slice' : hart ? 'hart' : 'top';
    let tx = x * 3.35 + this.n([2.4, 1.3, .7, .35][q]) * (x ? .8 : 1), tz = -(9.5 + this.n([2.6, 1.7, 1, .55][q])), T = [1.34, 1.1, .94, .8][q], netz = false; if (art === 'slice') { T *= 1.22; tz = -(8.6 + this.n([2, 1.3, .8, .4][q])); } else if (art === 'stopp') { T = 1.05; tz = -(2.3 + this.n([2, 1, .6, .3][q])); netz = q < 2 && this.rnd() < .4; } else if (schmetter) { T = q > 1 ? .5 : .62; tz = -(7.5 + this.n(1.4)); } else if (hart) { T *= .72; netz = this.rnd() < [.65, .4, .16, .05][q]; if (!netz && this.rnd() < [.5, .3, .12, .03][q]) tz = -HL - .5 - this.rnd(); } if (k.volley && !hart) T *= .72; const pf = this.rnd(); if (!netz && pf < [.26, .1, .035, .01][q]) netz = true; else if (pf < [.46, .19, .065, .02][q]) tz = -HL - .3 - this.rnd();
    if (q === 3) this.perfekt++; this.schlage(me, k, art, { tx: klemm(tx, -5.2, 5.2), tz, T, netz, q, hoch: k.hoch && hart, volley: k.volley }); this.b.streck = streck;
  }
  lorenz(k) {
    const { er, me, b, S } = this, weg = hypot(k.x - er.x, (k.z - er.z) * .7); if (weg > 1.75) { er.plan = null; er.re = 9; er.sw = { art: 'top', vh: k.x < er.x, x: er.x + klemm(k.x - er.x, -1.2, 1.2), y: k.y, z: er.z + .4, t: 0, luft: true }; return; }
    const not = klemm((weg - .95) / .8, 0, 1), druck = (b.q === 3 ? .035 : 0) + (b.art === 'hart' ? .07 : 0) + (b.art === 'stopp' ? .05 : 0) + max(0, this.rally - 4) * .022, fehl = this.rnd() < S.f + druck + not * .24, vorn = me.z < 7.5; let art = this.rnd() < .22 ? 'slice' : 'top', tx = this.rnd() < S.eck ? (me.x > 0 ? -1 : 1) * (1.6 + this.rnd() * 1.9) : this.n(2.6), tz = 8.3 + this.rnd() * 2.5, T = S.T * (.94 + this.rnd() * .16) * (1 + not * .22); if (art === 'slice') T *= 1.15; if (vorn && this.rnd() < .6) { art = 'lob'; T = 1.9; tz = 9.6; } else if (vorn) tx = (me.x > 0 ? -1 : 1) * 3.6; else if (k.hoch && !not) { art = 'hart'; T = .74; } let netz = false; if (fehl) { if (this.rnd() < .5) netz = true; else if (this.rnd() < .5) tz = HL + .3 + this.rnd() * .9; else tx = sign(tx || 1) * (HW + .3 + this.rnd() * .7); }
    this.schlage(er, k, art, { tx, tz, T, netz, q: 2, hoch: k.hoch && art === 'hart' });
  }
  fehler(was) { // Netz oder Aus: beim ersten Aufschlag gibt es den zweiten
    const v = this.b.von; if (this.vomAuf && !this.zweiter) { this.zweiter = true; this.vomAuf = false; this.sub = 'pause'; this.pause = 1; this.treff = null; this.ev.push({ n: 'fehler', ich: v === this.me, was }); return; } const dop = this.vomAuf; this.punkt(v === this.me ? this.er : this.me, dop ? 'doppel' : was);
  }
  punkt(w, was) {
    const i = w === this.me ? 0 : 1, P = this.punkte; this.zweiter = false; this.vomAuf = false; this.sub = 'pause'; this.treff = this.arm = null; this.pause = 2.1; if (!i) { this.wert += 100 + (was === 'ass' ? 50 : was === 'gewinn' ? 30 : 0) + min(60, max(0, this.rally - 4) * 6); if (was === 'ass') this.asse++; } P[i]++; const e = { n: 'punkt', ich: !i, was, rally: this.rally }; if (P[i] > 3) { this.spiele[i]++; this.punkte = [0, 0]; this.auf = this.auf === this.me ? this.er : this.me; e.spiel = true; this.pause = 2.9; if (this.spiele[i] >= SATZ) { this.fertig = true; e.satz = true; if (!i) this.wert += 500 + (this.spiele[1] ? 0 : 300) + this.stufe * 150; this.wert += this.perfekt * 10; this.pause = 3.2; } } else { e.einstand = P[0] === 3 && P[1] === 3; e.ball = max(...P) === 3 && !e.einstand && P[0] !== P[1] ? P[0] === 3 ? 'du' : 'er' : null; e.matchball = (P[0] === 3 && this.spiele[0] === SATZ - 1 || P[1] === 3 && this.spiele[1] === SATZ - 1) && !(P[0] === 3 && P[1] === 3 && false); } this.ev.push(e);
  }
}
