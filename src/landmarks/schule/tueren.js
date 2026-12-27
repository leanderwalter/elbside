// Türen der Hundertwasserschule. Sie schwingen von selbst auf, wenn die Figur davorsteht oder darauf zugeht (immer von ihr weg), und fallen hinter ihr leise zu.
//   const T = new Tueren(ctx, b, haus); T.rahmen() solange die Baukästen des Hauses offen sind; T.aussen() vor b.fertigS(); yield* T.fertig(g) danach; T.update(dt, x, y, z, h) je Bild (örtlich)
//   T.liste   [{ id, R?, x, z, y, n, b, h, offen 0..1, kol, aussen }]   kol = Körper, nur eingetragen, solange die Tür ganz zu ist
//   T.anstossen(X, y, Z, dauer)   für Figuren (Welt): macht die Türen an dieser Stelle auf
//   T.auf(R)  steht irgendeine Tür dieses Raums ein Stück offen? (raeume.js zeigt ihn dann)
// Innentüren: je Trakt und Etage ein InstancedMesh in der Türfarbe der Etage. Außentüren: Die Flügel sind Teil der Fassade (kein Zeichenaufruf mehr als früher), gedreht werden nur ihre Ecken.
import * as THREE from 'three';
import { versatz, ton, rgb } from '../lib-hundert.js';
import { ETAGE } from './plan.js';
import { stoff, InnenBau } from './stoffe.js';

const SCHWARZ = '#1b1a1a', WINKEL = 1.5, DAUER = .34, klemm = (v, a, b) => Math.max(a, Math.min(b, v)), weich = (t) => t * t * (3 - 2 * t), M4 = new THREE.Matrix4(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), HOCH = new THREE.Vector3(0, 1, 0);
const BLATT = { b: 1, h: 2.03, d: .044 };
const kasten = (p) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y] of p) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return [a, b, c, d]; };
/** Umriss links bzw. rechts von s abschneiden */
const halb = (p, s, vz) => { const o = [], in_ = (q) => (q[0] - s) * vz >= -1e-6; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], A = in_(a), B = in_(b); if (A) o.push(a); if (A !== B) { const t = (s - a[0]) / (b[0] - a[0]); o.push([s, a[1] + (b[1] - a[1]) * t]); } } return o; };
const spann = (p, v, ax) => { let lo = 1e9, hi = -1e9; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], u = a[ax] - v, w = b[ax] - v; if (u * w <= 0 && u !== w) { const k = a[1 - ax] + (b[1 - ax] - a[1 - ax]) * u / (u - w); lo = Math.min(lo, k); hi = Math.max(hi, k); } } return hi - lo > .02 ? [lo, hi] : null; };

/** Türblatt, Angel bei x = 0, einmal gebaut für alle: glatt in der Farbe der Etage, Edelstahldrücker auf Rosette, Schutzblech unten. farben(c) liefert die Eckenfarben für eine Türfarbe */
let blattNetz = null;
function blatt(ctx, b) {
  if (blattNetz) return blattNetz; const B = new InnenBau(ctx, b), { b: w, h, d } = BLATT, k = 'lack', T = '#ff00ff' /* Platzhalter: Türfarbe */, K = '#ee00ee' /* Kanten, etwas dunkler */, E = '#b4b9bc', D = d / 2; B.r = Math.random;
  for (const s of [1, -1]) {
    const f = (x0, y0, x1, y1, z, c) => s > 0 ? B.quad(k, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], c) : B.quad(k, [x1, y0, -z], [x0, y0, -z], [x0, y1, -z], [x1, y1, -z], c);
    f(0, .01, w, h, D, T); f(.02, .02, w - .02, .16, D + .002, '#8d9296'); f(w - .098, .95, w - .052, 1.15, D + .004, E); f(w - .083, .985, w - .067, 1.02, D + .006, '#2b2d30'); // Blatt, Schutzblech, Schild mit Schlüsselloch
    B.box(k, w - .075, 1.082, s * (D + .026), .02, .02, .052, E, { unten: true }); B.box(k, w - .133, 1.082, s * (D + .05), .136, .02, .018, E, { unten: true }); // Drücker
  }
  const e = (A, C, F, G) => B.quad(k, A, C, F, G, K); e([0, .01, -D], [0, .01, D], [0, h, D], [0, h, -D]); e([w, .01, D], [w, .01, -D], [w, h, -D], [w, h, D]); e([0, h, D], [w, h, D], [w, h, -D], [0, h, -D]);
  const t = B.t(k), g = new THREE.BufferGeometry(), c0 = new Float32Array(t.c), art = new Uint8Array(c0.length / 3).map((_, i) => c0[i * 3 + 1] > .001 ? 0 : c0[i * 3] > .95 ? 1 : 2); g.setAttribute('position', new THREE.Float32BufferAttribute(t.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(t.n, 3)); g.setIndex(t.i);
  g.farben = (c) => { const a = c0.slice(), F = rgb(c); art.forEach((v, i) => { if (v) for (let j = 0; j < 3; j++) a[i * 3 + j] = F[j] * (v > 1 ? .7 : 1); }); return new THREE.BufferAttribute(a, 3); }; return blattNetz = g;
}

export class Tueren {
  constructor(ctx, b, haus) { this.ctx = ctx; this.b = b; this.haus = haus; this.liste = []; this.netze = new Map(); this.leise = 0; this.kolBau = new InnenBau(ctx, b); }
  _neu(o) { const t = { offen: 0, ziel: 0, vz: 1, bis: 0, laut: 0, ...o }; t.r = [t.n[1], -t.n[0]]; const q = Math.abs(t.n[0]) > .5; t.koerper = this.kolBau.kasten(t.x - t.n[0] * (t.tief ?? 0), t.z - t.n[1] * (t.tief ?? 0), q ? .1 : t.b + .06, q ? t.b + .06 : .1, t.y - .05, t.y + t.h, { kind: 'tuer' }); t.kol = this.ctx.world.addCollider(t.koerper); this.liste.push(t); return t; }

  /** Rahmen der Innentüren (gehören zu Trakt und Etage) */
  rahmen() {
    for (const O of this.haus.oeffnungen) {
      if (O.art !== 'tuer') continue; const T = O.tuer, R = T.R, k = R.trakt + R.etage, B = this.haus.B(k), s = this.haus.byId.get(R.id), q = Math.abs(T.n[0]) > .5, d = O.d + .04, w = .055, K = B.K; B.K = s.K; const f = (u, y, b, h) => { const x = q ? T.x : T.x + u, z = q ? T.z + u : T.z; B.box('lack', x, y, z, q ? d : b, h, q ? b : d, SCHWARZ, { unten: true }); };
      f(-T.b / 2 + w / 2 - .02, R.y, w + .04, T.h + .02); f(T.b / 2 - w / 2 + .02, R.y, w + .04, T.h + .02); f(0, R.y + T.h - w, T.b - w * 2, w + .02);
      const flur = this.haus.spaces.find((p) => p.art === 'flur' && p.etage === R.etage && T.x + T.n[0] * .5 > p.K.box[0] - .1 && T.x + T.n[0] * .5 < p.K.box[2] + .1 && T.z + T.n[1] * .5 > p.K.box[1] - .1 && T.z + T.n[1] * .5 < p.K.box[3] + .1) ?? s, l = [0, 0]; for (const [P, vz] of [[s, -1], [flur, 1]]) { B.K = P.K; const v = B.licht([T.x + T.n[0] * vz * .3, R.y + 1.2, T.z + T.n[1] * vz * .3], [T.n[0] * vz, 0, T.n[1] * vz]); l[0] += v[0] / 2; l[1] += v[1] / 2; } B.K = K;
      const doppel = T.art === 'doppel', t = this._neu({ id: R.id + (R.tueren.length > 1 ? ':' + R.tueren.findIndex((p) => p.x === T.x && p.z === T.z) : ''), R, etage: R.etage, k, x: T.x, z: T.z, y: R.y, n: T.n, b: T.b, h: T.h }), m = T.b / 2 - w, bl = doppel ? m : m * 2, farbe = R.E.tuer; // die Angel sitzt an der Seite, die näher an der Raumecke liegt
      const u = q ? T.z : T.x, [a, c] = q ? [R.z0, R.z1] : [R.x0, R.x1], vz = u - a < c - u ? -1 : 1, e = q ? [0, 1] : [1, 0]; t.fluegel = (doppel ? [-1, 1] : [vz]).map((i) => ({ hx: T.x + e[0] * i * m, hz: T.z + e[1] * i * m, u: [-i * e[0], -i * e[1]], b: bl, h: T.h - w - .015, y: R.y, farbe, licht: l }));
      if (!this.netze.has(k)) this.netze.set(k, []); for (const F of t.fluegel) { F.i = this.netze.get(k).length; this.netze.get(k).push(F); }
    }
  }

  /** Außentüren in den Baukasten der Fassade zeichnen (geschlossen genau wie früher) und merken, welche Ecken zu welchem Flügel gehören */
  aussen() {
    const b = this.b; for (const { D, f, W } of this.haus.aussentueren) {
      const p = f.p, [x0, y0, x1, y1] = kasten(p), tief = f.tief ?? .24, holz = !D.haupt && D.art === 'dach', rc = f.rahmen ?? '#2b2624', mitte = (x0 + x1) / 2, yt = Math.min(...p.filter((q) => q[1] > y0 + .5).map((q) => q[1])), fest = yt > y0 + 2.02 && y1 - yt > .12, tor = fest ? halbY(p, yt) : p, zwei = D.b > 1.4;
      const t = this._neu({ id: D.id, aussen: true, D, etage: D.etage, x: W.P(mitte, 0)[0], z: W.P(mitte, 0)[2], y: D.ziel ?? D.y, n: [W.n[0], W.n[1]], b: x1 - x0, h: Math.min(y1 - y0, 2.6), tief }); t.fluegel = [];
      { const q = (s, o) => W.P(s, y0 + .008, o); b.quad('platten', q(x0, .02), q(x1, .02), q(x1, -tief - .12), q(x0, -tief - .12), D.haupt ? '#8a5444' : '#6f6a63'); } // Schwelle
      if (fest) this._feld(b, W, f, halbY(p, yt, 1), p, tief, rc, null, D);
      for (const vz of zwei ? [-1, 1] : [-1]) { const q = zwei ? halb(tor, mitte, vz) : tor, vor = new Map([...b.T].map(([k, e]) => [k, e.p.length / 3])); this._feld(b, W, f, q, p, tief, rc, holz ? f.vk ?? 'holz' : 'scheibe', D, vz); const s = vz < 0 ? x0 : x1, H = W.P(s, 0, -tief), F = { hx: H[0], hz: H[2], u: [-vz * W.r[0], -vz * W.r[1]], teile: [] }; for (const [k, e] of b.T) { const a = vor.get(k) ?? 0, n = e.p.length / 3 - a; if (n) F.teile.push({ k, a, n }); } t.fluegel.push(F); }
    }
  }
  /** ein Feld (Flügel oder Oberlicht): außen Glas oder Holz mit Rahmen und Sprossen, innen Rahmen in der Farbe der Etage. ganz = Umriss der ganzen Öffnung (Lage der Sprossen) */
  _feld(b, W, f, q, ganz, d, rc, k, D, vz) {
    const N = W.N, I = N.map((v) => -v), P = (s, y, o) => W.P(s, y, o - d), [gx0, gy0, gx1, gy1] = kasten(versatz(ganz, -.075)), grund = kasten(q), innen = D.haupt ? '#2f5142' : D.art === 'dach' ? '#7a5636' : '#2b2624', ki = D.art === 'dach' ? 'holz' : 'lack';
    if (k === 'scheibe' || !k) b.poly('scheibe', q, null, (s, y) => P(s, y, .02), N); else { b.poly(k, q, null, (s, y) => P(s, y, .02), N, f.voll ?? '#6b4a2e'); b.poly(k, q, null, (s, y) => P(s, y, -.03), I, innen); }
    const r = versatz(q, -.075), n = q.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n; b.quad('metall', P(...q[i], .07), P(...q[j], .07), P(...r[j], .07), P(...r[i], .07), rc); b.quad(ki, P(...q[j], -.035), P(...q[i], -.035), P(...r[i], -.035), P(...r[j], -.035), k ? innen : SCHWARZ); b.quad('metall', P(...q[j], .07), P(...q[i], .07), P(...q[i], -.035), P(...q[j], -.035), rc); b.quad('metall', P(...r[i], .07), P(...r[j], .07), P(...r[j], -.035), P(...r[i], -.035), rc); }
    const w = gx1 - gx0, h = gy1 - gy0, [nx, ny] = f.m ?? [Math.max(1, Math.round(w / .62)), h > 1.1 ? 2 : 1], e = .03, l = (a, c, y0, y1) => { b.quad('metall', P(a, y0, .065), P(c, y0, .065), P(c, y1, .065), P(a, y1, .065), rc); b.quad(ki, P(c, y0, -.034), P(a, y0, -.034), P(a, y1, -.034), P(c, y1, -.034), k ? innen : SCHWARZ); };
    for (let i = 1; i < nx; i++) { const v = gx0 + w * i / nx, g = v > grund[0] + .1 && v < grund[2] - .1 && spann(r, v, 0); if (g) l(v - e, v + e, ...g); } for (let i = 1; i < ny; i++) { const v = gy0 + h * (ny === 2 ? .66 : i / ny), g = v > grund[1] + .1 && v < grund[3] - .1 && spann(r, v, 1); if (g) l(g[0], g[1], v - e, v + e); }
    if (vz && k) { const s = vz < 0 ? grund[2] - .1 : grund[0] + .1, y = gy0 + 1; for (const o of [.12, -.085]) { const a = P(s, y - .16, o), c = P(s, y + .22, o); b.stab('metall', a, c, .017, '#b9bdc0', 6); for (const m of [y - .13, y + .19]) b.stab('metall', P(s, m, o), P(s, m, o > 0 ? .06 : -.03), .011, '#b9bdc0', 4); } } // Stoßgriff
  }

  /** g = fertige Gruppe der Schule (ihre Netze tragen die Außenflügel) */
  *fertig(g) {
    const G = blatt(this.ctx, this.b), m = stoff('lack'); for (const [k, L] of this.netze) {
      const q = new THREE.BufferGeometry(); for (const a of ['position', 'normal']) q.setAttribute(a, G.getAttribute(a)); q.setAttribute('color', G.farben(L[0].farbe)); q.setIndex(G.index); // je Trakt und Etage haben alle Türen dieselbe Farbe
      const l = new Float32Array(L.length * 4), n = new THREE.InstancedMesh(q, m, L.length); L.forEach((F, i) => { l.set([F.licht[0] * 1.05, F.licht[1] * 1.05, 0, 0], i * 4); F.netz = n; this._stelle(F, 0, [0, 0]); }); q.setAttribute('aL', new THREE.InstancedBufferAttribute(l, 4));
      n.name = 'schule-tueren-' + k; n.renderOrder = -20; n.castShadow = n.receiveShadow = false; Object.assign(n.userData, { noShadow: true, far: false }); n.instanceMatrix.setUsage(THREE.DynamicDrawUsage); q.computeBoundingSphere(); n.computeBoundingSphere(); n.boundingSphere.radius += 1.2; this.haus.gruppen.get(k)?.add(n); yield;
    }
    for (const t of this.liste) if (t.aussen) for (const F of t.fluegel) for (const s of F.teile) { s.netz = g.children.find((q) => q.isMesh && q.name.endsWith(':' + s.k) && !q.name.startsWith('schule')); if (!s.netz) continue; const p = s.netz.geometry.attributes.position.array, n = s.netz.geometry.attributes.normal.array; s.p0 = p.slice(s.a * 3, (s.a + s.n) * 3); s.n0 = n.slice(s.a * 3, (s.a + s.n) * 3); } yield;
  }

  /** Flügel stellen: w Winkel, m Richtung, in die er schwingt */
  _stelle(F, w, m) {
    if (F.teile) { const f = (x, z) => Math.atan2(-z, x), a = w ? f(Math.cos(w) * F.u[0] + Math.sin(w) * m[0], Math.cos(w) * F.u[1] + Math.sin(w) * m[1]) - f(...F.u) : 0, c = Math.cos(a), s = Math.sin(a); for (const t of F.teile) { if (!t.p0) continue; const P = t.netz.geometry.attributes.position, N = t.netz.geometry.attributes.normal, p = P.array, n = N.array; for (let i = 0, j = t.a * 3; i < t.p0.length; i += 3, j += 3) { const x = t.p0[i] - F.hx, z = t.p0[i + 2] - F.hz, u = t.n0[i], v = t.n0[i + 2]; p[j] = F.hx + x * c + z * s; p[j + 2] = F.hz - x * s + z * c; n[j] = u * c + v * s; n[j + 2] = -u * s + v * c; } for (const A of [P, N]) { if (A.updateRanges.length > 40) A.clearUpdateRanges(); A.addUpdateRange(t.a * 3, t.n * 3); A.needsUpdate = true; } } return; }
    const dx = Math.cos(w) * F.u[0] + Math.sin(w) * m[0], dz = Math.cos(w) * F.u[1] + Math.sin(w) * m[1]; F.netz.setMatrixAt(F.i, M4.compose(V.set(F.hx, F.y, F.hz), Q.setFromAxisAngle(HOCH, Math.atan2(-dz, dx)), S.set(F.b / BLATT.b, F.h / BLATT.h, 1))); F.netz.instanceMatrix.needsUpdate = true;
  }

  auf(R) { return this.liste.some((t) => t.R === R && t.offen > .01); }
  /** Figuren (keine Spieler): Tür an dieser Stelle der Welt für ein paar Sekunden öffnen */
  anstossen(X, y, Z, dauer = 1.6) { const [x, z] = this.b.l(X, Z), jetzt = this.zeit ?? 0; for (const t of this.liste) if (Math.abs(t.y - y) < 1.2 && this._weite(t, x, z) < 1.1) { if (!t.offen) t.vz = this._seite(t, x, z); t.bis = Math.max(t.bis, jetzt + dauer); } }
  _seite(t, x, z) { return (x - t.x) * t.n[0] + (z - t.z) * t.n[1] > 0 ? -1 : 1; }
  _weite(t, x, z) { const dx = x - t.x, dz = z - t.z; return Math.hypot(Math.max(0, Math.abs(dx * t.r[0] + dz * t.r[1]) - t.b / 2 + .2), dx * t.n[0] + dz * t.n[1]); }

  /** x, y, z, h: Figur örtlich, tempo m/s; da: sie ist zu Fuß unterwegs */
  update(dt, x, y, z, h, tempo = 0, da = true) {
    this.zeit = (this.zeit ?? 0) + dt; this.leise -= dt; const fx = -Math.sin(h), fz = -Math.cos(h), W = this.ctx.world;
    for (const t of this.liste) {
      const dy = y - t.y, dx = x - t.x, dz = z - t.z, grob = Math.abs(dy) < 1.3 && dx * dx + dz * dz < 22; if (!grob && !t.offen && t.bis < this.zeit && t.kol) continue; const w = grob ? this._weite(t, x, z) : 9;
      // Wer nur im Flur vorbeigeht, reißt nicht jede Tür auf: Ab .85 m zählt, ob man darauf zusteuert. Je schneller, desto früher: ganz offen, bevor man da ist
      const zu = da && grob && (w < .85 || w < 1.7 + Math.min(1.9, tempo * .26) && -(dx * fx + dz * fz) > (w < 1.5 ? .5 : .72) * Math.hypot(dx, dz)); if (zu) t.bis = Math.max(t.bis, this.zeit + .12); else if (w < 2.1 && t.offen > 0 && da) t.bis = Math.max(t.bis, this.zeit + .05);
      const auf = t.bis > this.zeit; if (auf && !t.offen) { t.vz = zu ? this._seite(t, x, z) : t.vz; if (t.kol) { W.removeCollider(t.kol); t.kol = null; } this._laut(t, true); }
      const o = klemm(t.offen + (auf ? 1 : -.75) * dt / DAUER, 0, 1); if (o !== t.offen) { t.offen = o; const m = [t.n[0] * t.vz, t.n[1] * t.vz], a = weich(o) * WINKEL; for (const F of t.fluegel) this._stelle(F, a, m); if (!o) this._laut(t, false); }
      if (!t.offen && !t.kol && w > .55) t.kol = W.addCollider(t.koerper); // erst wieder fest, wenn niemand darinsteht
    }
  }
  _laut(t, auf) { if (this.leise > 0) return; this.leise = .3; const [x, z] = this.b.w(t.x, t.z), pos = { x, y: t.y + 1, z }; this.ctx.audio?.play?.('door', { pos, vol: auf ? .13 : .2, rate: auf ? 1.5 : 1.15 }); if (auf && Math.random() < .22) this.ctx.audio?.play?.('creak', { pos, vol: .07, rate: 1.5 + Math.random() * .4 }); }
}
/** Umriss unter (oder über) y */
function halbY(p, y, oben) { const t = (q) => q.map(([a, b]) => [b, a]); return t(halb(t(p), y, oben ? 1 : -1)); }
