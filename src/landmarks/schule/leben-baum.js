// Der Baum, der aus dem Zimmer hängt, als Notausgang: durch den offenen Flügel in die Nische, am Stamm hinaus auf den Sitzast, kurz Aussicht, dann am Seil hinunter auf den Boden. Gilt für alle sechs Baummieter.
import * as THREE from 'three';
import { fahrt } from '../lib-hundert.js';
import { BAUM, NISCHE, raum } from './plan.js';
import { FORM, rutsche } from './baum-form.js';
import * as T from './leben-texte.js';

const { hypot, min, max, random, PI } = Math, wahl = (a) => a[random() * a.length | 0];

export class Baumweg {
  constructor(ctx, b, S, darf) {
    this.ctx = ctx; this.b = b; this.S = S; this.F = fahrt(ctx); this.auf = null; this.wo = null; this.seil = null; this.V = new THREE.Vector3(); this.P = new THREE.Vector3(); this.ab = [];
    this.baeume = BAUM.map((B) => this.masse(B)); for (const m of this.baeume) { const [X, Z] = b.w(m.steh[0], m.steh[2]); this.ab.push(ctx.interact.add({ x: X, z: Z, y: m.y, r: 1.35, prio: .02, label: { de: T.BAUM.rauf }, enabled: () => darf() && !this.F.an && !this.auf && !ctx.player.seat && Math.abs(ctx.player.pos.y - m.y) < .6, action: () => this.hinauf(m) })); }
    const oben = { r: 1.2, enabled: () => !!this.auf?.sitzt && !this.F.an }, stelle = (o) => { Object.defineProperties(o, { x: { get: () => this.auf?.X ?? 1e9 }, z: { get: () => this.auf?.Z ?? 1e9 }, y: { get: () => this.auf?.Y ?? 0 } }); return o; };
    this.ab.push(ctx.interact.add(stelle({ ...oben, prio: .5, label: { de: T.BAUM.runter }, action: () => this.runter() })), ctx.interact.add(stelle({ ...oben, key: 'talk', prio: .5, label: { de: T.BAUM.rein }, action: () => this.hinein() })));
  }
  /** feste Wegpunkte eines Baums: Zimmer, offener Flügel, Nische, Ast */
  masse(B) {
    const R = raum(B.raum), n = B.n, m0 = B.b / 2 + .24, xl = max(R.x0, B.x - m0), xr = min(R.x1, B.x + m0), links = FORM[B.id].stamm[0][0] * n > 0, xo = links ? xl + (xr - xl) / 6 : xr - (xr - xl) / 6, P = rutsche(B), sitz = P[P.sitz], z = (o) => B.z - n * o, yb = B.y - .08, xi = min(B.x + B.b / 2 - .3, max(B.x - B.b / 2 + .3, xo));
    const steh = [xo, R.y, z(NISCHE + .62)], drin = [[xo, R.y, z(NISCHE + .5)], [xo, yb, z(NISCHE + .28)], [xo, yb + .02, z(NISCHE - .1)], [xi, yb + .04, z(.62)]], k = drin.length, ast = P.slice(3, P.sitz + 1).map((p) => [...p]); return { B, R, n, y: R.y, steh, weg: [...drin, ...ast], tor: k, sitz, P };
  }
  /** freie Landestelle vor der Fassade, so nah wie möglich am Ende der Kurve und so, dass man unterwegs an keinem Vordach hängen bleibt */
  landung(m) {
    const { b, ctx } = this, e = m.P.at(-1), L = []; for (let o = 0; o < 4.4; o += .35) for (const q of [0, .6, -.6, 1.3, -1.3, 2, -2]) { const x = e[0] + q, z = e[2] + m.n * o, [X, Z] = b.w(x, z), w = o + Math.abs(q) * .8, h = b.h(x, z), y = ctx.world.ground(X, Z, h + .5, .3).y; if (y - h > .3 || h - y > .3 || ctx.world.collideCircle(X, Z, .42, y + .05, 1.8, .25).hit || ctx.innen?.stock?.(X, y + 1, Z)) continue; let eben = true; for (const [dx, dz] of [[.5, 0], [-.5, 0], [0, .5], [0, -.5]]) if (Math.abs(ctx.world.ground(X + dx, Z + dz, y + .6, .3).y - y) > .35) eben = false; if (eben) L.push({ w, x, y, z }); } L.sort((p, q) => p.w - q.w);
    const klar = (l) => this.kurve(m, l).every((p, i, K) => i < 3 || i === K.length - 1 || !ctx.world.collideCircle(...b.w(p[0], p[2]), .36, p[1] + .35, 1.2, .1).hit); return L.find(klar) ?? L[0] ?? { x: e[0], y: b.h(e[0], e[2]), z: e[2] };
  }
  welt(p) { const [X, Z] = this.b.w(p[0], p[2]); return [X, p[1], Z]; }
  gesperrt() { const p = this.ctx.player; return p.mode !== 'foot' || p.vehicle || p.locked; }

  hinauf(m) {
    const { ctx, b, F } = this, p = ctx.player; if (F.an || this.gesperrt()) return; const [x, z] = b.l(p.pos.x, p.pos.z), pts = [[x, p.pos.y, z], ...(hypot(x - m.steh[0], z - m.steh[2]) > .3 ? [m.steh] : []), ...m.weg]; this.auf = { m, sitzt: false, X: 0, Z: 0, Y: 0 }; ctx.audio?.play?.('leaves', { pos: p.pos, vol: .5, dauer: 1 });
    this.kamera('rauf', m); F.start({ pts: pts.map((q) => this.welt(q)), v0: 1.45, a: .12, vmax: 1.9, anim: 'climb', h: b.a(m.n > 0 ? PI : 0), ende: () => this.oben(m) }); if (!F.an) { this.auf = null; this.kamera(null); }
  }
  oben(m) { const { ctx, b } = this, p = ctx.player, [X, y, Z] = this.welt(m.sitz), h = b.a(m.n > 0 ? PI : 0); this.auf = { m, sitzt: true, X, Z, Y: y - .4 }; p.vel.set(0, 0, 0); p.heading = h; p.sit({ x: X, y: y - .4, z: Z, heading: h }); p.topY = p.pos.y = y - .4; this.kamera('ast', m); this.seilHin(m); ctx.ui.toast({ de: wahl(T.BAUM.oben) }); ctx.bus.emit('schule:baum', { id: m.B.id }); }
  runter() {
    const { ctx, b, F } = this, a = this.auf, p = ctx.player; if (!a || F.an) return; const m = a.m, L = a.land ?? this.landung(m); if (p.seat) p.seat = null; p.mode = 'foot'; const pts = this.kurve(m, L); p.pos.set(...this.welt(pts[0])); this.auf = { m, faehrt: true }; this.kamera('runter', m, L); ctx.audio?.play?.('whoosh', { pos: p.pos, vol: .7 }); const h = b.a(m.n > 0 ? PI : 0), W = pts.map((q) => this.welt(q)), k = Math.round(W.length * .62);
    const landen = () => { p.pos.set(...this.welt([L.x, L.y, L.z])); p.vel.set(0, 0, 0); p.topY = p.pos.y; p.grounded = true; p.airT = 0; p.object3d.rotation.x = 0; p.heading = h; p.anim('land', { once: true }); ctx.audio?.play?.('land', { pos: p.pos, vol: .7 }); ctx.audio?.play?.('leaves', { pos: p.pos, vol: .4, dauer: 1 }); ctx.ui.toast({ de: wahl(T.BAUM.unten) }); this.auf = null; this.kamera(null); this.seilZeit = 6; ctx.bus.emit('schule:gerutscht', { id: m.B.id }); };
    F.start({ pts: W.slice(0, k + 1), v0: .8, a: 5.5, vmax: 7.2, anim: 'sit', h, ende: (d, v) => { F.start({ pts: W.slice(k), v0: v, a: -Math.max(0, (v * v - 4) / (2 * this.laenge(W, k))), anim: 'sit', h, ende: landen }); if (!F.an) landen(); } }); if (!F.an) landen();
  }
  laenge(W, k) { let l = 0; for (let i = k + 1; i < W.length; i++) l += hypot(W[i][0] - W[i - 1][0], W[i][1] - W[i - 1][1], W[i][2] - W[i - 1][2]); return max(1, l); }
  /** rutsche() ab dem Sitzast, sanft zur Landestelle hin verbogen; die Figur sitzt, deshalb hängen die Füße tiefer als das Seil */
  kurve(m, L) { const Q = m.P.slice(m.P.sitz), e = Q.at(-1), y0 = Q[0][1] - .4; return Q.map((q, i) => { const t = i / (Q.length - 1), u = t * t * (3 - 2 * t); return [q[0] + (L.x - e[0]) * u, max(L.y, i === Q.length - 1 ? L.y : y0 + (q[1] - Q[0][1]) * (y0 - L.y) / max(.1, Q[0][1] - e[1])), q[2] + (L.z - e[2]) * u]; }); }
  hinein() { const { ctx, b, F } = this, a = this.auf, p = ctx.player; if (!a?.sitzt || F.an) return; const m = a.m; p.seat = null; p.mode = 'foot'; const pts = [...m.weg].reverse(); pts.push(m.steh); this.auf = { m, faehrt: true }; this.kamera('rein', m); F.start({ pts: pts.map((q) => this.welt(q)), v0: 1.6, a: .1, vmax: 2, anim: 'climb', h: b.a(m.n > 0 ? PI : 0), ende: () => { p.pos.set(...this.welt(m.steh)); p.vel.set(0, 0, 0); p.topY = p.pos.y; p.grounded = true; p.heading = b.a(m.n > 0 ? PI : 0); /* rückwärts hereingeklettert, so hat die Kamera das ganze Zimmer für sich */ this.auf = null; this.kamera(null); this.seilZeit = .1; } }); }

  // ---------------------------------------------------------------- Kamera
  /** Draußen führt der Baum die Kamera: seitlich vor der Fassade, damit man Figur, Krone und Weg zugleich sieht. Drinnen bleibt die gewohnte */
  kamera(art, m, L) {
    const { ctx, b } = this, cam = ctx.cam; this.kam = art; if (!art || art === 'ast') { if (this.kamAn) { this.kamAn = false; cam?.override?.(null, { blend: art === 'ast' ? .8 : .7 }); } if (art === 'ast') cam?.lookTo?.(b.a((m.n > 0 ? 0 : PI) + .75), .16); return; }
    if (art === 'rauf' || art === 'rein') { this.warteKam = { m, art }; return; } this.draussen(m, L, .5);
  }
  draussen(m, L, blend) {
    const { ctx, b } = this, seite = m.B.x > 14 || m.B.x > -6 && m.B.x < 3 ? -1 : 1; this.kamAn = true; const A = this.V.set(0, 0, 0), ziel = new THREE.Vector3(), los = { da: false };
    ctx.cam?.override?.((c, dt) => { const p = ctx.player.pos, [x, z] = b.l(p.x, p.z), yu = L ? L.y : m.B.y - 1, auf = max(yu + 1.3, p.y + (L ? 1.5 : 1.9)), [X, Z] = b.w(x + seite * 4.6, max(Math.abs(z), 31.4) * m.n + m.n * 5.4); A.set(X, auf, Z); const k = los.da ? 1 - Math.exp(-dt * 4.5) : 1; los.da = true; c.position.lerp(A, k); const g = ctx.world.ground(c.position.x, c.position.z, c.position.y + .5, .5).y; if (c.position.y < g + .5) c.position.y = g + .5; ziel.lerp(this.P.set(p.x, p.y + 1, p.z), k > .99 ? 1 : 1 - Math.exp(-dt * 9)); c.lookAt(ziel); }, { blend });
  }

  // ---------------------------------------------------------------- Seil
  seilHin(m) { this.seilWeg(); const L = this.auf.land = this.landung(m), s = m.sitz, K = this.kurve(m, L).map((p) => new THREE.Vector3(p[0] + .16, p[1] + .62, p[2])); K[0].set(s[0] + .16, s[1] + .3, s[2]); K.at(-1).set(L.x + .16, L.y + .02, L.z + m.n * .5); const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(K), 28, .02, 5); this.seil = new THREE.Mesh(g, this.stoff ??= new THREE.MeshStandardMaterial({ color: '#c9a86a', roughness: .95 })); this.seil.name = 'schule:seil'; const { b } = this; this.seil.position.set(b.x, 0, b.z); this.seil.rotation.y = b.rot; this.ctx.scene.add(this.seil); this.seilZeit = 1e9; }
  seilWeg() { if (!this.seil) return; this.seil.removeFromParent(); this.seil.geometry.dispose(); this.seil = null; }

  update(dt) {
    const { ctx, F } = this, p = ctx.player; if (this.warteKam && this.auf) { const { m, art } = this.warteKam, [, z] = this.b.l(p.pos.x, p.pos.z), o = (z - m.B.z) * m.n; if (art === 'rauf' && !this.kamAn && o > -.75) { this.draussen(m, null, 0); this.warteKam = null; } else if (art === 'rein') { if (!this.kamAn && o > -.75) this.draussen(m, null, .4); if (o < -.8) { this.kamAn = false; ctx.cam?.override?.(null, { blend: 0 }); ctx.cam?.lookTo?.(this.b.a(m.n > 0 ? PI : 0), .2); this.warteKam = null; } } }
    F.update(dt); const a = this.auf; if (a?.sitzt && !F.an) { if (p.mode !== 'foot' || p.vehicle || hypot(p.pos.x - a.X, p.pos.z - a.Z) > 1.6) { this.abbruch(); } else if (!p.seat) this.runter(); /* aufstehen heißt hier rutschen, nicht fallen */ } else if (a?.faehrt && !F.an && this.auf === a) this.abbruch(); else if (a && !a.sitzt && !a.faehrt && !F.an) this.abbruch();
    if (this.seil && (this.seilZeit -= dt) < 0) this.seilWeg();
  }
  abbruch() { this.auf = null; this.warteKam = null; this.kamera(null); this.seilZeit = 1; }
  get besetzt() { return !!this.auf; }
}
