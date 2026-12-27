// Die Leute der Schul-Big-Band: Haltung, Hände am Instrument, Atem und Takt. Jede Figur liest dieselben Noten, aus denen der Ton gerechnet ist (bigband-noten.js), darum passen Finger, Züge und Stöcke zum Klang. Selbst kein Raummodul.
//   const s = new Spieler(ctx, { wer, art, aus: Angaben für people.make, seat, … }); s.p Figur, s.instr Netz des Instruments (hängt an der Figur)
//   s.tick(dt, B)   B = Lage der Band: { an spielt, t Sekunde im Stück, s Schlag, S Stück, art: 'spielt' | 'pause', rede 0..1 }
import * as THREE from 'three';
import { ANIM } from '../../life/people-anim.js';
import { B as K, PARENT } from '../../life/people-rig.js';
import { INSTRUMENTE, netze } from './bigband-instrumente.js';
import { zug } from './bigband-noten.js';

const { sin, cos, PI, max, min, abs, atan2, hypot, exp } = Math, TAU = PI * 2, sat = (v) => v < 0 ? 0 : v > 1 ? 1 : v, ss = (v) => { v = sat(v); return v * v * (3 - 2 * v); };
ANIM.bigband = { loop: 1, f: (R, t, c) => c.o.f(R, t, c) }; // eigene Bewegung im Baukasten der Figuren: play('bigband', { f })
const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e0 = new THREE.Euler(0, 0, 0, 'YXZ'), v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), eins = new THREE.Vector3(1, 1, 1);
const knochen = (R, i, q, p) => { q.set(R.mq[i * 4], R.mq[i * 4 + 1], R.mq[i * 4 + 2], R.mq[i * 4 + 3]); p?.set(R.mp[i * 3], R.mp[i * 3 + 1], R.mp[i * 3 + 2]); return q; };
/** Hand so führen, dass die Handfläche (nicht das Gelenk) am Punkt liegt; pol = Richtung des Ellbogens, x nach außen; dreh = Unterarm, w = Handgelenk */
function greif(R, s, P, pol, { dreh = 0, w = null, griff = .6, zeige = null } = {}) {
  const h = s > 0 ? K.haR : K.haL; v1.copy(P); for (let i = 0; i < 3; i++) { R.arm(s, v1.x * s, v1.y, v1.z, pol[0], pol[1], pol[2], dreh, -1); if (zeige) R.zeige(s, zeige[0], zeige[1], zeige[2] ?? 0); else if (w) R.wrist(s, w[0], w[1], w[2]); if (i === 2) break; R._fk(PARENT[h]); R._fk(h); knochen(R, h, q0, v2); v2.add(v0.set(-s * .024, -.074, -.012).applyQuaternion(q0)); v1.add(P).sub(v2); } R.hand(s, griff);
}
const punkt = (a, m, o) => o.set(a[0], a[1], a[2]).applyMatrix4(m), pR = new THREE.Vector3(), pL = new THREE.Vector3(), mund = new THREE.Vector3(), MM = new THREE.Matrix4();
const puls = (s) => { const f = s - Math.floor(s); return exp(-f * 3.4) * (1 - exp(-f * 60)); };

/** Trefferliste für Stöcke und Füße: letzter und nächster Schlag */
class Zeiger { constructor(L) { this.L = L; this.i = 0; } bei(t) { const L = this.L; if (this.i && L[this.i - 1].t > t) this.i = 0; while (this.i < L.length && L[this.i].t <= t) this.i++; this.a = L[this.i - 1] ?? null; this.n = L[this.i] ?? null; return this; } }

export class Spieler {
  constructor(ctx, o) {
    this.o = o; this.wer = o.wer; this.art = o.art; this.I = INSTRUMENTE[o.art] ?? null; this.a = 0; this.z = 0; this.zu = Math.random() * 9; this.x = 0; this.S = null; this.B = { an: false, t: 0, s: 0 };
    const p = this.p = ctx.people.make({ winter: false, hat: false, fern: true, schatten: false, ...o.aus }); this.seat = o.seat ? o.seat / p.scale : 0; p.object3d.traverse((m) => { m.castShadow = false; m.userData.noShadow = true; });
    if (this.I) { this.instr = netze(o.art); this.instr.matrixAutoUpdate = false; p.in.add(this.instr); if (this.I.zug) { this.schieb = netze('zug'); this.instr.add(this.schieb); } } if (o.art === 'bass') { this.instr = netze('bass'); this.instr.position.set(.06, .02, -.29); this.instr.rotation.set(.15, 0, .115, 'YXZ'); p.in.add(this.instr); this.instr.updateMatrix(); }
    if (o.art === 'drums') for (const s of ['right', 'left']) p.hold(netze('stock'), s); if (o.art === 'leitung') p.hold(netze('taktstock'), 'right');
    const f = o.art === 'drums' ? 'trommeln' : o.art === 'klavier' ? 'tasten' : o.art === 'bass' ? 'zupfen' : o.art === 'leitung' ? 'leiten' : 'blasen'; p.play('bigband', { f: (R, t, c) => this[f](R, t, c), fade: .01 });
  }
  noten(S) { if (this.S === S) return; this.S = S; this.i = 0; const L = this.wer === 'drums' ? S.drums : S.stimmen[this.wer]; this.L = L; if (this.wer === 'drums') { const nur = (...a) => new Zeiger(L.filter((e) => a.includes(e.art))); this.G = { r: nur('ride', 'crash', 'tom2'), l: nur('snare', 'tom'), kick: nur('kick'), hat: nur('hat') }; } if (this.wer === 'klavier') { this.akk = []; for (const e of L) { const a = this.akk.at(-1); if (a && e.t - a.t < .05) { a.m.push(e.m); a.d = max(a.d, e.d); } else this.akk.push({ t: e.t, d: e.d, v: e.v, m: [e.m] }); } this.kz = new Zeiger(this.akk); } if (this.wer === 'bass') this.kz = new Zeiger(L); }
  tick(dt, B) {
    this.B = B; this.dt = dt; this.zu += dt; if (B.S) this.noten(B.S); let an = false, vor = 9, n = null; if (B.an && this.I && this.L) { const L = this.L, t = B.t; if (this.i && (L[this.i - 1].t > t)) this.i = 0; while (this.i < L.length && L[this.i].t + L[this.i].d < t) this.i++; n = L[this.i]; if (n) { an = n.t <= t; vor = n.t - t; } }
    this.n = n; this.bläst = an; this.vor = vor; this.hoch = !B.an ? 0 : an || vor < 1 ? 1 : vor > 2.6 ? 0 : this.hoch ?? 0; this.a += (this.hoch - this.a) * (1 - exp(-dt * (this.hoch ? 7 : 3.5))); this.kraft = (this.kraft ?? 0) + ((an ? n.v : 0) - (this.kraft ?? 0)) * (1 - exp(-dt * 16));
    if (this.schieb) { const ziel = n && (an || vor < .1) ? zug(n.m) : this.zl ?? 0; this.zl = ziel; this.z += (ziel - this.z) * (1 - exp(-dt * 24)); this.schieb.position.z = -this.z * .046; }
    this.p.update(dt);
  }
  /** Rumpf und Beine: sitzend oder stehend, wippt auf zwei und vier */
  rumpf(R, { vor = 0, breit = .13, fern = -.33, knie = .16, blick = -.02 } = {}) {
    const { B } = this, s = B.an ? B.s : 0, w = B.an ? 1 : 0, sd = this.p.sd, nick = w * puls(s) * (Math.floor(s) % 2 ? 1 : .55), wieg = w * sin(s * PI * .5 + sd * 5) * (.018 + sd * .014), atem = sin(this.zu * 1.3 + sd * 9) * .008; this.nick = nick;
    if (this.seat) { R.hips(wieg * .3, this.seat + .105 - .92, 0, -.02 + vor); for (const k of [1, -1]) R.foot(k, breit, 0, fern + (k > 0 ? .02 : -.03), k > 0 ? w * (1 - sat(abs((s % 1) - .0) * 5)) * -.0 + w * .2 * sat(sin(s * TAU) * 1.6) : 0, .12, knie); } else { R.hips(wieg * 1.1, -.014 - nick * .012, 0, vor * .3, 0, wieg * .35); for (const k of [1, -1]) R.foot(k, .1, 0, k > 0 ? .02 : -.02, k > 0 ? w * .16 * sat(sin(s * TAU) * 1.6) : 0, .16); }
    R.rot(K.spine, .03 + vor + atem, wieg * .5, -wieg * .6); R.rot(K.chest, .02 + nick * .025 - this.kraft * .02, wieg, -wieg * .5); R.rot(K.neck, .04, 0, 0); R.rot(K.head, blick + nick * .055, 0, 0);
  }
  /** Mundpunkt im Figurenraum, Kopfdrehung in q1 */
  mundort(R) { R._chain(); const hs = R.b.hs; knochen(R, K.head, q1, mund); return mund.add(v0.set(0, .0435 * hs, -.121 * hs).applyQuaternion(q1)); }

  // ---------------------------------------------------------------- Bläser
  blasen(R) {
    const { I, a, B } = this, k = ss(a), o = this.o, laut = this.kraft ?? 0, tief = this.art === 'tenor' || this.art === 'bari' || this.art === 'tuba'; this.rumpf(R, { vor: this.seat ? .02 : 0, breit: this.art === 'tuba' || this.art === 'alt' ? .17 : .14, blick: tief ? -.0 : -.03 }); if (k < .99 && !B.an) R.add(K.head, 0, sin(this.zu * .31 + this.p.sd * 20) * .35 * (1 - k)); R.P.f[9] = 1 - k; // beim Blasen bleibt der Kopf am Mundstück
    this.mundort(R); const sp = I.spiel, ru = I.ruhe, heb = this.art === 'trompete' || this.art === 'posaune' ? laut * .07 + (o.heb ?? 0) : 0; q0.setFromEuler(e0.set(sp[0] + heb, sp[1], sp[2])); q0.premultiply(q1); q2.setFromEuler(e0.set(...ru)); q2.slerp(q0, k); v2.set(I.ab[0], I.ab[1], I.ab[2]).multiplyScalar(1 - k).add(mund); MM.compose(v2, q2, eins); this.instr.matrix.copy(MM); this.instr.matrixWorldNeedsUpdate = true;
    punkt(I.r, MM, pR); if (this.schieb) { punkt([I.r[0], I.r[1], I.r[2] - this.z * .046], MM, pR); } punkt(I.l, MM, pL); const m = this.n?.m ?? 60, fi = this.bläst ? (m * 7 % 5) / 5 : .4, fj = this.bläst ? (m * 3 % 4) / 4 : .5;
    greif(R, 1, pR, I.rp, { griff: this.art === 'posaune' ? .55 : .42 + fi * .16, ...(o.hr ?? HAND[this.art]?.r) }); greif(R, -1, pL, I.lp, { griff: this.art === 'trompete' || this.art === 'posaune' ? .72 : .42 + fj * .16, ...(o.hl ?? HAND[this.art]?.l) }); R.face(-.25 * k, .05 * k, .25 * laut + (m > 74 ? .5 : 0) * laut, 0, k * .12 + (laut > .8 ? .25 : 0)); if (!B.an) R.P.f[0] = .35;
  }
  // ---------------------------------------------------------------- Rhythmus
  trommeln(R) {
    const { B, G } = this, t = B.t; this.rumpf(R, { vor: .05, breit: .17, fern: -.38, knie: .3 }); const F = this.o.ziele; let kick = 0, hat = 0; const H = { 1: [.24, .8, -.4], [-1]: [-.24, .74, -.4] };
    for (const s of [1, -1]) { const g = B.an && G ? G[s > 0 ? 'r' : 'l'].bei(t) : null, a = g?.a, n = g?.n, A = F[a?.art] ?? F[s > 0 ? 'ride' : 'snare'], N = F[n?.art] ?? A, da = a ? t - a.t : 9, dn = n ? n.t - t : 9, k = n && a ? ss((t - a.t) / max(.05, n.t - a.t)) : 1, w = min(1, min(da, dn) / .13), ho = B.an ? (n && dn < .5 || da < .12 ? .02 + .16 * ss(w) * (.4 + .6 * (n?.v ?? .5)) : .16) : .1; v0.set(A[0] + (N[0] - A[0]) * k, A[1] + (N[1] - A[1]) * k + ho, A[2] + (N[2] - A[2]) * k); if (!B.an) v0.set(s * .2, this.seat + .16, -.5); const T = v0.clone(); /* Hand liegt auf der Linie zur Schulter, ein Stock davor */ v1.set(s * .2, B.an ? this.seat + .42 : this.seat + .3, -.06).sub(T); const l = v1.length(); v1.multiplyScalar(.31 / l); const P = pR.copy(T).add(v1); if (B.an) P.y += .03; greif(R, s, P, [1, -.9, .5], { griff: .8, zeige: [atan2(-(T.x - P.x), -(T.z - P.z)), Math.asin(sat((T.y - P.y) / .32 * .5 + .5) * 2 - 1)] }); }
    if (B.an && G) { const g = G.kick.bei(t), h = G.hat.bei(t); kick = max(g.n && g.n.t - t < .12 ? 1 - (g.n.t - t) / .12 * 0 - .2 : 0, 0); hat = h.n && h.n.t - t < .16 ? 1 : 0; } R.foot(1, .1, .03, -.42, .12 + kick * .22, .1, .3); R.foot(-1, .42, .03, -.42, .1 + hat * .24, .25, .4); R.P.f[9] = .6; R.face(.5, B.an ? .1 : 0, .2);
  }
  tasten(R) {
    const { B } = this; this.rumpf(R, { vor: .06, breit: .12, fern: -.34, blick: -.12 }); const g = B.an && this.kz ? this.kz.bei(B.t) : null, a = g?.a, n = g?.n, dn = n ? n.t - B.t : 9, da = a ? B.t - a.t : 9, ab = a && da < a.d + .05 ? 1 : 0, vor = sat(1 - dn / .1), A = (n && dn < .35 ? n : a)?.m ?? [53, 58, 62, 65], y = this.o.tast ?? .76; // wie weit die Hand über der Taste steht
    for (const s of [1, -1]) { const m = s > 0 ? (A[2] ?? A[0] + 7) + ((A[3] ?? A[0] + 9) - (A[2] ?? 0)) * .2 : A[0] - 9, x = s * .015 + (m - 60) * .0137, X = this['kx' + s] = (this['kx' + s] ?? x) + (x - (this['kx' + s] ?? x)) * (1 - exp(-this.dt * 14)); pR.set(X, y / 1 + (B.an ? .035 * (1 - max(ab, vor)) : .0) + .022, -.45); if (!B.an) pR.set(s * .13, this.seat + .1, -.22); greif(R, s, pR, [1, -.5, .6], { griff: B.an ? .3 + .1 * max(ab, vor) : .3, w: B.an ? [-.12, 0, .1] : null, dreh: B.an ? .9 : .7 }); } R.face(.3, 0, .1); R.P.f[9] = .7;
  }
  zupfen(R) {
    const { B } = this; this.rumpf(R, { blick: 0 }); R.add(K.chest, .05, -.08); const g = B.an && this.kz ? this.kz.bei(B.t) : null, n = g?.n, a = g?.a, m = (n && n.t - B.t < .09 ? n : a)?.m ?? 34, leer = [28, 33, 38, 43].filter((q) => q <= m).at(-1) ?? 28, bund = m - leer, y = 1.575 * 2 ** (-bund / 12) * .62 + .6, Y = this.ky = (this.ky ?? y) + (y - (this.ky ?? y)) * (1 - exp(-this.dt * 20)), da = a ? B.t - a.t : 9, zupf = da < .16 ? sin(da / .16 * PI) : 0; this.instr.updateMatrix(); const M = this.instr.matrix, sa = (leer - 35.5) / 15 * .03;
    punkt([-.004, min(1.56, Y), -.225], M, pL); greif(R, -1, pL, [1, -.4, .4], { griff: .5, dreh: -.2, w: [.1, 0, .25] }); punkt([sa + .012 + zupf * .035, .93, -.262 - zupf * .012], M, pR); if (!B.an) punkt([.17, 1.03, -.21], M, pR); greif(R, 1, pR, [1, .15, .35], { griff: .3 + zupf * .25, dreh: .5, w: [.1, 0, .35] }); R.face(.15, 0, 0, 0, .3); if (B.an) R.add(K.head, .05, .12, .05); R.P.f[9] = .4;
  }
  // ---------------------------------------------------------------- Leitung
  leiten(R) {
    const { B } = this, s = B.s, zählt = B.an && s < 8, w = B.an ? 1 : 0; this.rumpf(R, {}); R.add(K.chest, 0, sin(this.zu * .35) * .12); const b = s % 4, i = Math.floor(b), f = b - i, P = [[.2, 1.02], [.06, 1.1], [.4, 1.12], [.24, 1.42]], A = P[(i + 3) % 4], N = P[i]; // vier Schläge: runter, innen, außen, hoch; der Punkt liegt auf dem Schlag
    { const D = P[i], E = P[(i + 1) % 4], k = ss(f), x = D[0] + (E[0] - D[0]) * k, y = D[1] + (E[1] - D[1]) * k + sin(f * PI) * .1 * (i === 3 ? .1 : 1), laut = B.laut ?? .5; pR.set(x * (.8 + laut * .4), y + (laut - .5) * .08, -.42); if (!B.an) { const q = this.zu; pR.set(.24 + sin(q * 1.7) * .06 * B.rede, 1.0 + B.rede * (.12 + sin(q * 2.6) * .07), -.3 - .08 * B.rede); if (!B.rede) pR.set(.22, .9, -.1); } greif(R, 1, pR, [1, -.8, .3], { griff: .75, zeige: B.an || B.rede ? [.25, .28 + sin(f * PI) * .2, 0] : [.1, -.9, 0] }); }
    { const q = this.zu, sn = zählt ? puls(s < 4 ? s / 2 : s) : 0; if (zählt) { pL.set(-.26, 1.22 - sn * .07, -.36); greif(R, -1, pL, [1, -.9, .2], { griff: .35 + sn * .5, dreh: -.4 }); } else if (B.an) { const k = B.stelle === 'Solo' || B.stelle === 'B' ? 0 : 1, l = B.laut ?? .5; pL.set(-.28 - .04 * sin(s * PI / 2), 1.08 + .16 * l * k + .05 * sin(s * PI / 4), -.36 - .06 * l); greif(R, -1, pL, [1, -.8, .3], { griff: .15, dreh: k ? -.6 : .8, w: [.3, 0, 0] }); } else { pL.set(-.22 - .05 * B.rede * sin(q * 2.1), .95 + .16 * B.rede * (1 + sin(q * 1.4) * .4), -.12 - .22 * B.rede); greif(R, -1, pL, [1, -.7, .5], { griff: .2, dreh: -.4 * B.rede }); } }
    R.face(.45 + .2 * w, zählt ? .4 * puls(s) : 0, .35);
  }
  hinlegen(gruppe) { if (!this.instr) return; gruppe.add(this.instr); }
  weg() { this.p.dispose(); }
}
/** Hände je Instrument: Unterarm drehen und Gelenk beugen */
const HAND = { alt: { r: { dreh: -.3, w: [.15, 0, .2] }, l: { dreh: -.3, w: [.2, 0, .2] } }, tenor: { r: { dreh: -.3, w: [.1, 0, .2] }, l: { dreh: -.3, w: [.2, 0, .2] } }, bari: { r: { dreh: -.3, w: [.1, 0, .2] }, l: { dreh: -.3, w: [.2, 0, .2] } }, klar: { r: { dreh: -.2, w: [.1, 0, .2] }, l: { dreh: -.2, w: [.1, 0, .2] } }, trompete: { r: { dreh: .5, w: [.1, 0, .3] }, l: { dreh: -.2, w: [.1, 0, .2] } }, posaune: { r: { dreh: -.2, w: [0, 0, .2] }, l: { dreh: -.2, w: [0, 0, .2] } }, tuba: { r: { dreh: .6, w: [.1, 0, .2] }, l: { dreh: -.3, w: [0, 0, .5] } } };
