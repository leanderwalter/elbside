// Martinsgans: sucht sich ihr Ziel beim Abschuss (Autos, treffbare Leute, Streifen, der Hubschrauber), fliegt um Ecken und platzt in Federn. Nie Kinder, Tiere, das eigene Auto oder irgendwas an der Schule.
// Findet sie nichts, dreht sie eine beleidigte Runde und nimmt dann das nächste lose Ding. Zielkreis: Gänsefüße rund um das erfasste Ziel. Knall und Federn: lib-wumms.js.
import * as THREE from 'three';
import { fertig } from '../waffe-bild.js';
import { wumms, HELL, RAUCH, SCHNEE } from './lib-wumms.js';
import { gans } from './gans-bau.js';
const { hypot, min, max, random, sin, cos, atan2, asin, abs, exp, PI } = Math, TAU = PI * 2, rr = (a, b) => a + random() * (b - a), aus = (l) => l[random() * l.length | 0], wk = (a) => atan2(sin(a), cos(a)), klemm = (v, a, b) => v < a ? a : v > b ? b : v;
const O = new THREE.Vector3(), D = new THREE.Vector3(), S = new THREE.Vector3(), R = new THREE.Vector3(), T = new THREE.Vector3(), M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), EINS = new THREE.Vector3(), NG = 3, GR = 1.9 /* etwas größer als echt, sonst sieht man sie nicht */, ZUR = new THREE.Matrix4().makeTranslation(0, -.03, .098) /* Halsansatz */, Q2 = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);
const NIX = ['Die Gans findet hier niemanden. Sie ist beleidigt.', 'Kein Ziel. Die Gans kreist und denkt sich ihren Teil.', 'Nichts zu holen. Die Gans nimmt das persönlich.'], BRATEN = ['Federn überall. Dazu passen Klöße.', 'Martinstag ist dieses Jahr früher.', 'Laut Verpackung: „kann Spuren von Gans enthalten“.'];
const kreisBild = () => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.translate(128, 128); for (const [f, w, d] of [['rgba(40,8,4,.85)', 17, 9], ['#ff4326', 9, 0]]) { g.strokeStyle = g.fillStyle = f; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; for (let i = 0; i < 4; i++) { g.save(); g.rotate(i * PI / 2); g.beginPath(); g.arc(0, 0, 92, .3, PI / 2 - .3); g.stroke(); g.translate(0, -92); g.beginPath(); /* Gänsefuß, zeigt nach innen */ g.moveTo(0, -20); g.lineTo(-19, 14); g.lineTo(-8, 8); g.lineTo(0, 22); g.lineTo(8, 8); g.lineTo(19, 14); g.closePath(); if (d) g.stroke(); g.fill(); g.restore(); } } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
export default class {
  constructor(ctx, waffe) { this.ctx = ctx; this.w = waffe; this.l = []; this.ziel = null; this.zt = 0; this.sagT = 0; this.kt = 0; this.hand = 0; const los = () => waffe.bild ? this._baue() : setTimeout(los, 250); los(); }
  _baue() {
    if (this.W) return; const { ctx } = this; this.W = wumms(ctx); const G = gans(), mat = this.w.bild.mat, w = this.wurzel = new THREE.Group(); w.name = 'gans'; this.netze = {}; for (const k in G) { const n = this.netze[k] = new THREE.InstancedMesh(fertig(G[k]), mat, NG); n.name = 'gans:' + k; n.frustumCulled = false; n.castShadow = k === 'rumpf'; /* ein Schatten reicht, jeder kostet einen Aufruf */ n.receiveShadow = true; n.raycast = () => {}; n.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < NG; i++) n.setMatrixAt(i, M.makeScale(0, 0, 0)); n.visible = false; w.add(n); }
    const k = this.kreis = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: kreisBild(), transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }), NG + 1); k.name = 'gans:zielkreis'; k.frustumCulled = false; k.renderOrder = 9; k.raycast = () => {}; k.visible = false; k.count = 0; w.add(k); ctx.scene.add(w); ctx.programme?.vorrat?.(w, true); ctx.audio?.preload?.(['gans_start', 'gans_laden', 'gans_schrei', 'gans_flug', 'rakete_knall']);
  }
  get aktiv() { return this.l.length > 0 || !!this.W?.aktiv || this.hand > 0 || !!this.kreis?.visible; }
  weg() { this.ziel = null; this.hand = 0; }
  _still() { for (const g of this.l) { g.ton?.stop?.(.1); g.ton = null; g.stumm = true; } } // Fotomodus
  leer() { while (this.l.length) this._ende(this.l.length - 1); this.ziel = null; this.hand = 0; if (this.W) { this.W.leer(); this.kreis.visible = false; this._malen(0); } }
  _ende(i) { const g = this.l[i]; g.ton?.stop?.(.06); this.l[i] = this.l[this.l.length - 1]; this.l.pop(); }

  // --- Ziel ---
  _gut(q) { const { ctx, w } = this; if (q.lose) return true; if (w._schule(q.pos.x, q.pos.z)) return false; if (q.groesse) return w._trifft(q); return !q.removed && !q.wrack && !(q.brennt > 0) && q !== ctx.vehicles.own && !q.owned && !q.mine && q !== ctx.schwalbe?.mine && q !== ctx.player.vehicle; }
  _mitte(q, o) { if (q.lose) return o.set(q.x, q.y, q.z); return o.set(q.pos.x, q.pos.y + (q.groesse ? q.groesse * .62 : (q.dims?.h ?? 1.5) * .55), q.pos.z); }
  /** das Nächste im Blick: wenig neben der Mitte schlägt nah dran; wer einem etwas will, geht vor */
  _suche(x, y, z, r, weit, kegel = .5) {
    const { ctx, w } = this, a0 = atan2(-r.x, -r.z), p0 = asin(klemm(r.y, -1, 1)); let m = 1e9, z_ = null; const nimm = (q, zu) => { const dx = q.pos.x - x, dy = q.pos.y + (q.groesse ?? q.dims.h) * .55 - y, dz = q.pos.z - z, n = hypot(dx, dz); if (n < 3 || n > weit) return; const a = hypot(wk(atan2(-dx, -dz) - a0), (atan2(dy, n) - p0) * .6); if (a > kegel) return; const k = a + n * .0042 + zu; if (k >= m || !this._gut(q)) return; D.set(dx, dy, dz); const l = D.length(); if (k + .3 >= m && z_ || w._schule(q.pos.x, q.pos.z)) return; O.set(x, y, z); const h = ctx.world.raycast(O, D.divideScalar(l), l - 1.5), frei = !h || h.kind === 'vehicle'; if (!frei && k + .3 >= m) return; m = k + (frei ? 0 : .3); z_ = q; };
    if (w._schule(x, z)) return null; const H = ctx.traffic?.police?.f?.heli?.v; if (H) nimm(H, -.2); for (const q of w._ziele()) nimm(q, w._droht(q) ? -.25 : 0); for (const v of ctx.vehicles?.list ?? []) { if (v === H || !v.dims || !v.pos || !['car', 'truck', 'moto'].includes(v.kind)) continue; nimm(v, ctx.traffic?.carOf?.(v)?.kind === 'polizei' ? ctx.traffic.police.active ? -.2 : -.03 : v.driver ? -.04 : .05); } return z_;
  }
  /** nichts Lebendiges, nichts mit Rädern: dann eben ein Blumenkübel */
  _lose(x, y, z) { let m = 1e9, b = null; for (const r of [12, 28, 45]) { this.ctx.furniture?.nahe?.(x, z, r, (a, c, R_, h, hoch) => { const d = hypot(a - x, c - z); if (d > 4 && d < m && !this.w._schule(a, c)) { m = d; b = { lose: true, x: a, y: h + hoch * .5, z: c }; } }); if (b) return b; } return null; }
  vor(dt) {
    this._baue(); const { ctx, w } = this; this.hand = .2; if (ctx.time.frame % 5 === 0) { const P = ctx.player, c = ctx.camera, p = P.vehicle?.pos ?? P.pos; c.getWorldDirection(S); const alt = this.ziel; this.ziel = this._suche(p.x, p.y + 1.5, p.z, S, w.art.weit * .75); if (this.ziel && this.ziel !== alt) this.zt = 0; } return true;
  }

  // --- Los ---
  schuss({ nach, richtung: r, A, p, v }) {
    this._baue(); const { ctx } = this; if (this.l.length >= NG) return; const y = p.y + (v ? 1.35 : 1.5); ctx.camera.getWorldDirection(S); const q = this.ziel && this._gut(this.ziel) ? this.ziel : this._suche(p.x, y, p.z, S, A.weit * .75, .6), x = p.x + r.x * .5, z = p.z + r.z * .5;
    this.l.push({ x, y, z, dx: r.x, dy: r.y + .22, dz: r.z, s: 15 + (v ? max(0, v.vel.x * r.x + v.vel.z * r.z) : 0), A, q, wo: { x: nach.x, y: nach.y, z: nach.z }, t: 0, ph: 0, roll: 0, phase: 'start', um: 0, ut: 0, ux: 0, uy: 0, uz: 0, kreis: 0, sinn: random() < .5 ? 1 : -1, ruf: .25, rauch: 0, nr: random() * 9, key: 0, ton: ctx.audio?.play?.('gans_flug', { pos: { x, y, z }, vol: 1, loop: true }) });
    const W = this.W; for (let i = 0; i < 9; i++) W.ballen({ x, y, z, vx: r.x * rr(2, 8) + rr(-1.4, 1.4), vy: rr(0, 1.6), vz: r.z * rr(2, 8) + rr(-1.4, 1.4), zug: 3.5, t: rr(.6, 1.1), r0: .14, r1: rr(.35, .65), heiss: .7, kalt: .15, f: HELL, weg: .25, schrumpft: true }); W.federn({ x: x + r.x * .4, y, z: z + r.z * .4 }, 9, .45);
  }
  /** ist der Weg in Richtung d frei? eigener Wagen zählt nicht, das Ziel auch nicht */
  _frei(g, d, l) { O.set(g.x, g.y, g.z); const h = this.ctx.world.raycast(O, d, l); return !h || h.kind === 'vehicle' && (h.collider?.data === g.q || h.collider?.data === this.ctx.player.vehicle) ? l : h.dist; }
  _lenke(g, dt) {
    const { ctx } = this; if (g.q && !this._gut(g.q)) { g.q = null; if (g.phase === 'jagd') g.phase = 'neu'; } if (g.phase === 'start' && g.t > .28) g.phase = g.q ? 'jagd' : 'neu';
    if (g.phase === 'neu') { S.set(g.dx, g.dy, g.dz); g.q = this._suche(g.x, g.y, g.z, S, 70, 1.6); g.phase = g.q ? 'jagd' : 'kreis'; g.kreis = 0; if (!g.q && this.sagT <= 0) { this.sagT = 9; ctx.ui.toast?.({ de: aus(NIX) }); } }
    if (g.phase === 'kreis') { g.kreis += dt; const a = atan2(-g.dx, -g.dz) + g.sinn * 1.1, b = ctx.world.height(g.x, g.z) + 5; S.set(-sin(a), klemm((b - g.y) * .2, -.5, .5), -cos(a)); if (g.kreis > 2.6) { g.q = this._suche(g.x, g.y, g.z, S, 60, PI) ?? this._lose(g.x, g.y, g.z) ?? { lose: true, ...g.wo }; g.phase = 'jagd'; this._ruf(g, 1.2); } }
    else if (g.phase === 'jagd') { this._mitte(g.q, T); const v = g.q.vel, n = hypot(T.x - g.x, T.y - g.y, T.z - g.z), k = min(.9, n / max(8, g.s)); if (v) { T.x += v.x * k; T.z += v.z * k; } else if (g.q.vx) { T.x += g.q.vx * k; T.z += (g.q.vz ?? 0) * k; } const d = hypot(T.x - g.x, T.z - g.z); if (d > 14) T.y += min(4.5, (d - 14) * .22); /* von oben */ S.set(T.x - g.x, T.y - g.y, T.z - g.z).normalize(); g.nah = n; }
    else S.set(g.dx, .3, g.dz).normalize();
    // Hindernis voraus: ausweichen, die gewählte Seite eine Weile halten
    if ((g.ut -= dt) <= 0) { g.ut = .1; g.um = max(0, g.um - .1); const l = min(13, g.phase === 'jagd' ? max(1, g.nah - 1.2) : 13); if (l > 1.5 && this._frei(g, D.copy(S), l) < l) { let b = null, m = -1e9; for (const [h, a] of [[0, .55], [.6, 0], [0, 1.1], [1.1, 0], [.5, .8], [0, 1.7], [1.45, 0]]) { for (const s of a ? [g.sinn, -g.sinn] : [1]) { const c = cos(a * s), n = sin(a * s), x = S.x * c - S.z * n, z = S.x * n + S.z * c, y = S.y + Math.tan(min(1.3, h)); R.set(x, y, z).normalize(); const f = this._frei(g, D.copy(R), 12), k = f * 1.2 - (a + h) * 3.2; if (k > m) { m = k; b = [R.x, R.y, R.z, s]; } } if (m > 12) break; } if (b) { [g.ux, g.uy, g.uz] = b; g.sinn = b[3] || g.sinn; g.um = .42; } } }
    if (g.um > 0 && !(g.phase === 'jagd' && g.nah < 3)) S.set(g.ux, g.uy, g.uz); const bo = ctx.world.boden(g.x, g.z, g.y), tief = g.phase === 'jagd' && g.nah < 9 ? .3 : 1.7; if (g.y < bo + tief) S.y = max(S.y, .35);
    // drehen mit begrenzter Kurve, legt sich hinein
    S.normalize(); const c = klemm(g.dx * S.x + g.dy * S.y + g.dz * S.z, -1, 1), w = Math.acos(c), dreh = (g.phase === 'jagd' ? 3.4 + min(5, g.t * .9) + (g.nah < 10 ? 3 : 0) : 3) * dt, k = w > 1e-3 ? min(1, dreh / w) : 1, quer = wk(atan2(-S.x, -S.z) - atan2(-g.dx, -g.dz)); g.dx += (S.x - g.dx) * k + (c < -.95 ? .06 * g.sinn : 0); g.dy += (S.y - g.dy) * k; g.dz += (S.z - g.dz) * k; const l = hypot(g.dx, g.dy, g.dz) || 1; g.dx /= l; g.dy /= l; g.dz /= l; g.roll += (klemm(quer * 1.5, -1.15, 1.15) - g.roll) * (1 - exp(-dt * 7)); g.s += (g.A.tempo * (g.phase === 'kreis' ? .5 : w > 1 ? .7 : 1.05) - g.s) * (1 - exp(-dt * 2.6));
  }
  _ruf(g, vol = 1) { this.ctx.audio?.play?.('gans_schrei', { pos: g, vol, rate: rr(.92, 1.12) }); g.schnabel = .3; g.ruf = g.phase === 'kreis' ? rr(.35, .6) : rr(.7, 1.3); }

  update(dt) {
    if (!(dt > 0) || !this.W) return; const { ctx, W, w } = this, eig = ctx.player.vehicle; this.sagT -= dt; this.zt += dt; this.hand -= dt; dt = min(dt, .1);
    for (let i = this.l.length - 1; i >= 0; i--) {
      const g = this.l[i]; g.t += dt; g.ph += dt * (g.phase === 'kreis' ? 15 : 21); g.key += dt * 9; this._lenke(g, dt); if (g.stumm) { g.stumm = false; g.ton = ctx.audio?.play?.('gans_flug', { pos: g, vol: 1, loop: true }); } if ((g.ruf -= dt) <= 0) this._ruf(g); g.schnabel = max(0, (g.schnabel ?? 0) - dt);
      const s = g.s * dt, x = g.x, y = g.y, z = g.z; let ende = g.t > 11, h = ctx.world.raycast(O.set(x, y, z), D.set(g.dx, g.dy, g.dz), s + .3); if (h && eig && h.collider?.data === eig) h = null; const bis = h ? max(0, h.dist - .25) : s; if (h && g.t > .06) ende = true; let H = false; const heli = ctx.traffic?.police?.f?.heli?.v;
      for (let u = min(.4, bis), n = 0; n < 20; u = min(bis, u + .4), n++) { g.x = x + g.dx * u; g.y = y + g.dy * u; g.z = z + g.dz * u; if (heli && hypot(heli.pos.x - g.x, heli.pos.y + 1.2 - g.y, heli.pos.z - g.z) < 3.4) { ende = H = true; break; } if (w.flug._beruehrt(g)) { ende = true; break; } if (g.q && g.phase === 'jagd') { this._mitte(g.q, T); if (hypot(T.x - g.x, T.y - g.y, T.z - g.z) < (g.q.lose ? .9 : 1.1)) { ende = true; break; } } if (u >= bis) break; }
      const W0 = ctx.world.waterLevel(g.x, g.z); if (W0 != null && g.y < W0 + .1 && ctx.world.height(g.x, g.z) < W0) ende = true;
      if ((g.rauch -= s) <= 0) { g.rauch = .8; W.ballen({ x: g.x - g.dx * .5, y: g.y - .1, z: g.z - g.dz * .5, vx: rr(-.3, .3), vy: rr(0, .5), vz: rr(-.3, .3), t: rr(.6, 1), r0: .07, r1: rr(.2, .34), heiss: .9, kalt: .12, f: random() < .5 ? HELL : RAUCH, weg: .2, schrumpft: true }); if (random() < .3) W.federn({ x: g.x, y: g.y, z: g.z }, 1, .15); } ctx.vehicles?.fx?.sparks?.(g.x - g.dx * .3, g.y - .15, g.z - g.dz * .3, 0, 0, 1, 1.5); g.ton?.setPos?.(g); if (!ende) continue;
      const p = { x: g.x - g.dx * .15, y: g.y + .1, z: g.z - g.dz * .15 }, r = g.A.radius, vx = g.dx * g.s, vz = g.dz * g.s; this._ruf(g, 1.3); this._ende(i); if (H) W.absturz(heli, vx, vz); const ok = W.sprengen(p, r, { wucht: .95, brennt: 2, kette: 5, bild: (q, R_) => { const d = W.bumm(q, R_ / 9, { pilz: false, qualm: [SCHNEE, HELL] }); W.federn(q, 130, 2.4, 2.1); for (let i = 0; i < 12; i++) { const a = rr(0, TAU), v = rr(6, 13); W.ballen({ x: q.x, y: q.y + .5, z: q.z, vx: cos(a) * v, vy: rr(4, 11), vz: sin(a) * v, zug: 2.2, g: 1.5, t: rr(1.4, 2.4), r0: .3, r1: rr(.8, 1.5), f: SCHNEE, weg: .3, schrumpft: true, warte: .05 }); } /* Daunen */ return d; } }); if (ok && this.sagT <= 0 && random() < .4) { this.sagT = 14; const { ui } = ctx; W.spaeter.push({ t: 1.6, f: () => ui.toast?.({ de: aus(BRATEN) }) }); }
    }
    this._malen(dt); this._kreise(); W.update(dt);
  }
  // --- Bild ---
  _malen() {
    const N = this.netze, an = this.l.length > 0; for (const k in N) N[k].visible = an; if (!an) return;
    for (let i = 0; i < NG; i++) { const g = this.l[i]; if (!g) { for (const k in N) N[k].setMatrixAt(i, M.makeScale(0, 0, 0)); continue; }
      const f = sin(g.ph), auf = .25 + f * .85, gr = GR * min(1, .45 + g.t * 2.6), hub = -f * .05; M.compose(O.set(g.x, g.y + hub, g.z), Q.setFromEuler(E.set(asin(klemm(g.dy, -1, 1)) * .8 + .06, atan2(-g.dx, -g.dz), g.roll + sin(g.ph * .5) * .05, 'YXZ')), EINS.setScalar(gr)); N.rumpf.setMatrixAt(i, M);
      for (const [k, s] of [['links', -1], ['rechts', 1]]) N[k].setMatrixAt(i, M2.makeRotationFromEuler(E.set(cos(g.ph) * .28, 0, s * auf, 'YXZ')).setPosition(s * .07, .045, -.03).premultiply(M));
      const reck = g.schnabel > 0 ? sin(g.schnabel * 40) * .16 : 0; M2.makeRotationFromEuler(E.set(reck - .32 + f * .05, klemm(g.roll * .4, -.5, .5), 0, 'YXZ')).setPosition(0, .03, -.098).multiply(ZUR).premultiply(M); N.kopf.setMatrixAt(i, M2);
      N.schluessel.setMatrixAt(i, M2.makeRotationY(g.key).setPosition(0, .078, .02).premultiply(M)); }
    for (const k in N) N[k].instanceMatrix.needsUpdate = true;
  }
  _kreise() {
    const K = this.kreis, c = this.ctx.camera, da = new Set(); let n = 0; const setz = (q, t) => { if (da.has(q)) return; da.add(q); this._mitte(q, T); const l = T.distanceTo(c.position), g = max(q.groesse ? 1.5 : q.lose ? 1.3 : (q.dims?.l ?? 4) * .62, l * .07) * (1 + 1.6 * exp(-t * 9)) * (1 + sin(t * 7) * .04); K.setMatrixAt(n++, M.compose(T, Q.copy(c.quaternion).multiply(Q2.setFromAxisAngle(Z, t * 1.1)), EINS.setScalar(g))); };
    if (this.hand > 0 && this.w.magazin > 0 && !this.w.laedt && this.ziel && this.w.an && this._gut(this.ziel)) setz(this.ziel, this.zt); for (const g of this.l) if (g.q && g.phase !== 'kreis' && n <= NG) setz(g.q, g.t + 1); K.count = n; K.visible = n > 0; if (n) K.instanceMatrix.needsUpdate = true;
  }
}
