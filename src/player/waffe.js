// Pistole der Spielfigur: ziehen, zielen, schießen, nachladen, treffen. Modell, Mündungsfeuer, Löcher und Fadenkreuz: waffe-bild.js. Umfallen und Weglaufen: life/peds.js, Polizisten: life/traffic-leute.js, Bolle: life/traffic-police.js.
// Für andere Systeme (ctx.waffe): an (in der Hand), zielt, magazin 0..12, laedt (0 = nein, sonst Fortschritt bis 1), darf() -> bool, zieh(), weg()
// Ereignisse: waffe:an {an}, waffe:schuss {x, y, z}, waffe:treffer {art: 'ped'|'polizist'|'auto'|'tier'|'moebel'|'welt', ped|v, x, y, z}
// Kinder, Eltern mit Kind und alle, die das Spiel braucht, werden nie getroffen: Die einen laufen weg, die anderen ducken sich kurz.
import * as THREE from 'three';
const { sin, cos, hypot, atan2, asin, abs, min, max, exp, random, sqrt, PI } = Math, wk = (a) => atan2(sin(a), cos(a)), klemm = (v, a, b) => v < a ? a : v > b ? b : v;
const MAGAZIN = 12, LADEN = 1.2, TAKT = .25, WEIT = 170, LAERM = 25, SCHULE = { x: 950, z: -1117, r: 130 };
const O = new THREE.Vector3(), D = new THREE.Vector3(), V = new THREE.Vector3(), W = new THREE.Vector3(), N = new THREE.Vector3(), MU = new THREE.Vector3(), ZI = new THREE.Vector3(), RI = new THREE.Vector3(0, 0, -1);
const HOLZ = /^(tree|baum|hecke|fence|zaun|bank|bench|tisch|moebel|wood|stand|tuer|kulisse|steg)$/, BLECH = /^(vehicle|boat|post|pole|mast|rail|gelaender|sign|metal|pfosten|furniture|car|truck|plane|heli|bike|moto)$/, VOGEL = /taube|spatz|ente|entin|gans|huhn|storch|kranich|schwan|rotkehl/;
const FEST = /^(sit|bike|moped|scooter|drive|row|paddle|ride|climb|swim|jump|fall|dive|skydive|chute|glide|dead|kneel|push|pull)$/, FAHRER = ['Der war frisch gewaschen!', 'Weg hier, weg hier, weg hier!', 'Jetzt zieht’s auch noch durch die Tür!', 'Das glaubt mir doch keine Versicherung!', 'Ich will nach Hause!'], aus = (l) => l[random() * l.length | 0];
/** Modell, Feuer, Löcher, Klänge. Fehlt es, schießt es sich unsichtbar */
const BILD = import.meta.glob('./waffe-bild.js')['./waffe-bild.js'];

/** Strahl O + D·t gegen eine stehende Säule (Fuß px,py,pz). -> t | null */
function saeule(px, py, pz, r, h) { const L = D.x * D.x + D.z * D.z; if (L < 1e-4) return null; const t = ((px - O.x) * D.x + (pz - O.z) * D.z) / L; if (t <= 0) return null; const q = hypot(O.x + D.x * t - px, O.z + D.z * t - pz); if (q > r) return null; const y = O.y + D.y * t; return y < py || y > py + h ? null : max(.05, t - sqrt((r * r - q * q) / L) * .8); }
/** gegen einen gedrehten Kasten im Fahrzeug: halbe Breite, unten, oben, halbe Länge, Mitte längs. -> t | null, setzt N */
function kasten(v, hw, y0, y1, hl, zm = 0) {
  const s = sin(v.heading), c = cos(v.heading), dx = O.x - v.pos.x, dz = O.z - v.pos.z, o = [dx * c - dz * s, O.y - v.pos.y, dx * s + dz * c - zm], d = [D.x * c - D.z * s, D.y, D.x * s + D.z * c], a = [-hw, y0, -hl], b = [hw, y1, hl]; let t0 = -1e9, t1 = 1e9, k = 0, g = 1;
  for (let i = 0; i < 3; i++) { if (abs(d[i]) < 1e-6) { if (o[i] < a[i] || o[i] > b[i]) return null; continue; } let u = (a[i] - o[i]) / d[i], w = (b[i] - o[i]) / d[i], e = -1; if (u > w) { [u, w] = [w, u]; e = 1; } if (u > t0) { t0 = u; k = i; g = e; } t1 = min(t1, w); } if (t0 > t1 || t0 <= .05) return null;
  if (k === 1) N.set(0, g, 0); else { const x = k === 0 ? g : 0, z = k === 2 ? g : 0; N.set(x * c + z * s, 0, -x * s + z * c); } return t0;
}

export default {
  id: 'waffe', an: false, zielt: false, magazin: MAGAZIN, laedt: 0, bild: null,
  async init(ctx) {
    this.ctx = ctx; Object.assign(this, { takt: 0, anschlag: 0, blueh: 0, rueck: 0, treffT: 0, heb: 0, ruheT: 0, freiT: 0, hierT: 0, warnT: 0, zornT: 0, klick: false, vonLT: false, geht: false, seh: 0, geduckt: [], geister: [], kaputt: 0 });
    /** steht in player.fireHandler, solange die Pistole in der Hand ist: Tritt und Schneeball schweigen */ this.nichts = () => {};
    for (const e of ['minigame:start', 'story:start', 'pause']) ctx.bus.on(e, (v) => v !== false && this.weg()); // in der Pause läuft update() nicht
    try { const m = await BILD?.(); if (m?.WaffenBild) this.bild = new m.WaffenBild(ctx); } catch (e) { console.warn('[waffe] ohne Bild', e); }
  },
  darf() { return !this._grund(); },
  /** warum gerade nicht? null = darf · 'kurz' = gleich wieder · 'hier' = an diesem Ort nicht · 'nein' = steckt weg */
  _grund() {
    const { ctx } = this, P = ctx.player, v = P.vehicle; if (!ctx.playing || ctx.minigames?.active || ctx.cam?.fn || P.mode === 'free') return 'nein'; if (ctx.nurRaum || ctx.story?.active || ctx.missionen?.aktiv || this._schule(P.pos.x, P.pos.z)) return 'hier';
    if (v) { if (v.kind !== 'moto' || ctx.traffic?.riding) return 'hier'; if (v.liegt || v.sturzT > 0) return 'kurz'; } else if (P.mode !== 'foot') return 'nein'; if (P.locked || ctx.paused || ctx.menu?.open || ctx.ui?.isOpen?.()) return 'nein';
    return ctx.cam?.photo || P.climb || P.tumble || P.entering || P.seat ? 'kurz' : null;
  },
  /** alle, die man treffen kann: Passanten und Polizisten zu Fuß */
  _ziele() { const L = this.ctx.peds?.list ?? [], P = this.ctx.traffic?.leute?.l; if (!P?.length || !P.some((f) => f.outfit === 'polizei')) return L; return [...L, ...P.filter((f) => f.outfit === 'polizei' && !f.liegt)]; },
  _trifft(q) { return q.leute ? this.ctx.traffic.leute.treffbar(q) : this.ctx.peds.treffbar(q); },
  _schule(x, z) { return hypot(x - SCHULE.x, z - SCHULE.z) < SCHULE.r; },
  _nicht() { if (this.hierT > 0) return; this.hierT = 4; this.ctx.ui?.toast?.({ de: 'Hier nicht.' }); },
  _b(n, ...a) { if (!this.bild?.[n] || this.kaputt > 40) return; try { return this.bild[n](...a); } catch (e) { if (this.kaputt++ < 3) console.error('[waffe] Bild', n, e); } },

  zieh() {
    if (this.an || this._grund()) return false; const { player: P, cam, bus } = this.ctx; this.an = true; this.magazin = MAGAZIN; this.laedt = 0; this.takt = .3; this.ruheT = 0; this.vonLT = false; P.fireHandler = this.nichts; this.heb = cam?.mode !== 'first' && cam?.pitch > .1 ? .4 : 0;
    this._b('zeigen', true); bus.emit('waffe:an', { an: true }); return true;
  },
  weg() {
    if (!this.an) return; const { player: P, bus } = this.ctx; this.an = this.zielt = this.vonLT = false; this.laedt = this.anschlag = this.treffT = 0; if (P.fireHandler === this.nichts) P.fireHandler = null; /* der Schneeball meldet sich im nächsten Bild selbst zurück */ this._langsam(false);
    this._b('zeigen', false); this._b('fadenkreuz', { sichtbar: false, zielt: false, streuung: 0, treffer: false }); bus.emit('waffe:an', { an: false });
  },
  /** beim Zielen geht man Schritt */
  _langsam(an) { if (an === this.geht) return; this.geht = an; this.ctx.input.virtual('walk', an ? 1 : 0); },

  // --- Ablauf ---
  update(dt) {
    const { ctx } = this, { input: I, player: P, cam } = ctx, g = this._grund(), pad = I.lastDevice === 'gamepad', virt = abs(I.virt.get('fire') ?? 0) > .5; this.hierT -= dt; this.warnT -= dt; this.zornT -= dt; this._ducken(dt); this._hinweis(dt, g);
    if (this.an && (g === 'nein' || g === 'hier')) { this.weg(); if (g === 'hier' && this._schule(P.pos.x, P.pos.z)) this._nicht(); }
    if (I.pressed('waffe')) { I.eat('waffe'); if (this.an) this.weg(); else if (!g) this.zieh(); else if (g === 'hier') this._nicht(); } else if (!this.an && !g && pad && !P.vehicle && I.pressed('aim') && this.zieh()) this.vonLT = true;
    if (!this.an) return;
    // Der erste Klick ohne gefangene Maus fängt nur die Maus ein
    const taste = I.bind.fire.k?.some((k) => I.keys.has(k)); if (I.pressed('fire')) this.klick = !taste && !pad && !virt && !I.finger && !I.locked; if (!I.down('fire')) this.klick = false; const ab = I.down('fire') && !this.klick && !g; I.eat('fire');
    this.zielt = !g && I.down('aim') && (I.locked || pad || !!I.finger); this._langsam(this.zielt && !P.vehicle); if (I.klein && cam) this._haftet(dt); if (ab || this.zielt) this.ruheT = 0; else if ((this.ruheT += dt) > 5 && this.vonLT) return this.weg(); // mit LT gezogen: steckt von allein wieder weg
    this.takt -= dt; this.anschlag = max(0, this.anschlag - dt); this.treffT = max(0, this.treffT - dt); this.blueh *= exp(-5 * dt);
    if (this.laedt) { if ((this.laedt = min(1, this.laedt + dt / LADEN)) >= 1) { this.laedt = 0; this.magazin = MAGAZIN; } } else if (this.magazin <= 0 && this.takt < .08) this.laedt = .001;
    if (this.rueck > 0 && cam) { const q = this.rueck * (1 - exp(-7 * dt)); this.rueck -= q; cam.pitch += q; if (this.rueck < 2e-4) this.rueck = 0; } if (this.heb > 0 && cam) { this.heb -= dt; if (I.look?.y) this.heb = 0; else cam.pitch += (.05 - cam.pitch) * (1 - exp(-9 * dt)); }
    if (ab && this.takt <= 0 && !this.laedt && this.magazin > 0) this._schuss(); else if (this.zielt || this.anschlag > 0 || ctx.time.frame % 4 === 0) this._ziel(0);
    if (!P.vehicle && !g && (this.zielt || this.anschlag > 0)) P.heading = wk(P.heading + wk(atan2(-RI.x, -RI.z) - P.heading) * (1 - exp(-18 * dt)));
    this._b('fadenkreuz', { sichtbar: !g, zielt: this.zielt, streuung: this._streu(), treffer: this.treffT > 0 });
  },
  late(dt) { if (!this.bild || !(dt > 0)) return; const P = this.ctx.player; this._b('update', dt, { an: this.an && !P.climb && !P.tumble && !P.entering && !P.seat, zielt: this.zielt || this.anschlag > 0, laedt: this.laedt, richtung: RI, fahrt: !!P.vehicle }); },
  _streu() { const P = this.ctx.player, v = P.vehicle, sp = v ? 0 : hypot(P.vel.x, P.vel.z); return (this.zielt ? .0035 : v ? .014 : .013) + this.blueh * (this.zielt ? .5 : 1) + min(.014, sp * .002); },

  // --- Zielen ---
  /** Steuerkreuz statt Stick: Beim Anlegen zieht der Blick sanft auf den Nächsten vor einem (Leute zuerst, sonst Autos) und bleibt an ihm, bis man selbst zielt. Lässt man das Kreuz los, rastet er nur noch dicht daneben ein */
  _haftet(dt) {
    const { ctx } = this, { input: I, cam, camera: c, player: P } = ctx, G = I.gamepad?.axes ?? []; if (!this.zielt || P.vehicle) { this.haft = null; this.zielT = this.selbstT = 0; return; } this.zielT += dt; if (abs(G[2] ?? 0) + abs(G[3] ?? 0) > .1) { this.haft = null; this.zielT = 1; this.selbstT = .22; return; } if ((this.selbstT -= dt) > 0) return;
    const hin = (q) => { const y = q.groesse ? q.pos.y + q.groesse * .7 : q.pos.y + q.dims.h * .55, dx = q.pos.x - c.position.x, dz = q.pos.z - c.position.z, n = hypot(dx, dz); return { n, y, a: wk(atan2(-dx, -dz) - cam.yaw), p: atan2(c.position.y - y, n) - cam.pitch }; }, darf = (q) => q.groesse ? this._trifft(q) : !q.removed;
    if (this.haft) { const h = hin(this.haft); if (!darf(this.haft) || h.n > 48 || abs(h.a) > .7) { this.haft = null; this.zielT = 1; } }
    if (!this.haft && ctx.time.frame % 4 === 0 && !this._schule(P.pos.x, P.pos.z)) { const weit = this.zielT < .5 ? .6 : .09; let m = weit, A = null; for (const [L, zu] of [[this._ziele(), 0], [ctx.vehicles?.list, .22]]) for (const q of L ?? []) { if (!q.pos || !q.groesse && (!q.dims || q.kind !== 'car' && q.kind !== 'bus' && q.kind !== 'truck' || !q.driver || q.driver === 'player')) continue; const h = hin(q), k = abs(h.a) + h.n * .005 + zu * (weit > .2 ? 1 : 0); if (h.n < 3 || h.n > 42 || abs(h.a) > weit || k >= m || !darf(q)) continue; O.copy(c.position); W.set(q.pos.x, h.y, q.pos.z).sub(O); const l = W.length(); if (this._welt(W.normalize(), l - 1)) continue; m = k; A = q; } this.haft = A; }
    if (this.haft) { const h = hin(this.haft), k = 1 - exp(-(this.zielT < .6 ? 9 : 6) * dt); cam.yaw = wk(cam.yaw + h.a * k); cam.pitch += klemm(h.p, -.5, .5) * k; cam.quiet = 0; }
  },
  /** Was liegt in der Bildmitte? setzt O, D, ZI (Punkt), RI (Richtung ab Schulter). streu in rad. -> {art, t, stoff, …, nx, ny, nz} */
  _ziel(streu) {
    const { ctx } = this, { camera: c, player: P, world: w } = ctx, v = P.vehicle, p = v?.pos ?? P.pos, pad = ctx.input.lastDevice === 'gamepad' || !!ctx.input.finger; c.getWorldDirection(D); O.copy(c.position);
    O.addScaledVector(D, max(0, (p.x - O.x) * D.x + (p.z - O.z) * D.z + (v ? .9 : .35))); // erst ab der Figur, was hinter ihr steht, zählt nicht
    // Zielhilfe: klein mit der Maus, groß mit Stick und Finger, im Sattel zählt vor allem die Seite
    const yaw = atan2(D.x, D.z), neig = asin(klemm(D.y, -1, 1)), kegel = ctx.input.klein ? v ? .34 : this.zielt ? .1 : .3 : pad ? v ? .16 : .11 : v ? .07 : .016, hoch = v ? .35 : pad ? .5 : 1; let A = null, m = kegel;
    if (!this._schule(p.x, p.z)) for (const q of this._ziele()) { const dx = q.pos.x - O.x, dz = q.pos.z - O.z, n = hypot(dx, dz); if (n < .4 || n > (pad ? 45 : 70)) continue; const a = max(0, abs(wk(atan2(dx, dz) - yaw)) - .2 / n); if (a >= m) continue; const y = klemm(O.y + D.y * n, q.pos.y + .5, q.pos.y + q.groesse * .82), k = hypot(a, (atan2(y - O.y, n) - neig) * hoch); if (k < m && this._trifft(q)) { m = k; A = q; V.set(q.pos.x, v || pad ? q.pos.y + q.groesse * .68 : y, q.pos.z); } }
    if (A) { W.copy(V).sub(O); const l = W.length(), h = this._welt(W.normalize(), l); if (!h) D.copy(W); else A = null; }
    if (streu) { const a = random() * PI * 2, r = sqrt(random()) * streu * (A && pad ? .5 : 1); W.set(D.z, 0, -D.x).normalize(); V.crossVectors(W, D); D.addScaledVector(W, cos(a) * r).addScaledVector(V, sin(a) * r).normalize(); }
    const H = this._strahl(p); ZI.copy(O).addScaledVector(D, H.t); if (H.art === 'welt' && H.belag) ZI.y += H.belag;
    // Von der Schulter aus frei? Sonst trifft es, was davor steht (Hausecke neben der Figur)
    V.set(p.x, p.y + (v ? 1.35 : 1.42), p.z); RI.copy(ZI).sub(V); const l = RI.length() || 1; RI.divideScalar(l); if (l > 1.5) { O.copy(V); const e = this._welt(RI, l - .7); if (e) { Object.assign(H, { ped: null, v: null, w: null, martin: null, figur: null }, e); D.copy(RI); ZI.copy(O).addScaledVector(D, e.t); if (e.belag) ZI.y += e.belag; } } return H;
  },
  /** Welt ohne Fahrzeuge (die prüft _strahl genauer) entlang d ab O */
  _welt(d, max_) {
    const { world: w, roads, edition } = this.ctx, G = this.geister; let r = null; for (let i = 0; i < 9; i++) { r = w.raycast(O, d, max_); if (!r?.collider || r.kind !== 'vehicle') break; r.collider.ghost = true; G.push(r.collider); r = null; } while (G.length) G.pop().ghost = false; if (!r) return null;
    const H = { art: 'welt', t: r.dist, stoff: 'mauer', belag: 0, nx: -d.x, ny: 0, nz: -d.z }, c = r.collider;
    if (!c) { w.normal(r.x, r.z, N); H.nx = N.x; H.ny = N.y; H.nz = N.z; const b = roads?.height?.(r.x, r.z); H.belag = b > 0 && b < .5 ? b : 0; H.stoff = edition?.winter && !H.belag ? 'schnee' : 'boden'; const l = w.waterLevel(r.x, r.z); if (l != null && l > r.y + .05) { H.stoff = 'wasser'; H.belag = 0; H.t = max(.1, H.t - (l - r.y) / max(.02, -d.y)); } return H; }
    H.stoff = c.kind === 'schneemauer' ? 'schnee' : c.kind === 'furniture' && /bank|baum|tisch|stand|huette|kuebel/.test(c.data?.t ?? '') || HOLZ.test(c.kind ?? '') ? 'holz' : BLECH.test(c.kind ?? '') ? 'metall' : 'mauer'; if (r.top) { H.nx = H.nz = 0; H.ny = 1; return H; }
    let nx = 0, nz = 0; if (c.type === 'circle') { nx = r.x - c.x; nz = r.z - c.z; } else { const q = c.pts; let b = 1e9; for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) { const ex = q[i] - q[j], ez = q[i + 1] - q[j + 1], L = hypot(ex, ez) || 1, u = ((r.x - q[j]) * ex + (r.z - q[j + 1]) * ez) / L; if (u < -.05 || u > L + .05) continue; const e = abs((r.x - q[j]) * ez - (r.z - q[j + 1]) * ex) / L; if (e < b) { b = e; nx = ez / L; nz = -ex / L; } } }
    const L = hypot(nx, nz); if (L > 1e-4) { const s = nx * d.x + nz * d.z > 0 ? -1 : 1; H.nx = nx / L * s; H.nz = nz / L * s; } return H;
  },
  _strahl(p) {
    const { ctx } = this, eig = ctx.player.vehicle, schule = this._schule(p.x, p.z); let H = this._welt(D, WEIT) ?? { art: null, t: WEIT, stoff: null, belag: 0, nx: 0, ny: 1, nz: 0 };
    for (const v of ctx.vehicles?.list ?? []) { if (v === eig || !v.dims || !v.pos || v.removed) continue; const dx = v.pos.x - O.x, dz = v.pos.z - O.z, f = dx * D.x + dz * D.z, R = v.dims.l * .6; if (f < -R || f > H.t + R || abs(dx * D.z - dz * D.x) > R + .2) continue; const { l, w, h } = v.dims, rad = v.kind === 'moto' || v.kind === 'bike', kurz = v.kind === 'car'; // Karosserie unten, Kabine darüber
      for (const q of rad ? [[w * .22, .1, h * .85, l * .48]] : kurz ? [[w * .48, .18, h * .58, l * .49], [w * .4, h * .58, h * .97, l * .26, l * .04]] : [[w * .48, .2, h * .97, l * .49]]) { const t = kasten(v, ...q); if (t != null && t < H.t) H = { art: 'auto', v, t, stoff: 'metall', belag: 0, nx: N.x, ny: N.y, nz: N.z }; } }
    const wer = this._wer ??= new Map(); wer.clear(); for (const q of this._ziele()) wer.set(q.figur ?? q.p, q); const ich = ctx.player.person; let fig = null; // fig: wer nicht zu treffen ist, duckt sich, der Schuss geht vorbei
    for (const f of ctx.people?.all ?? []) { if (f === ich || !f.object3d.visible || f.gone || this._kind(f)) continue; const e = f.object3d.matrixWorld.elements, q = wer.get(f), x = q?.pos.x ?? e[12], y = q?.pos.y ?? e[13], z = q?.pos.z ?? e[14]; if (abs(x - p.x) + abs(z - p.z) > 200 || eig && hypot(x - p.x, z - p.z) < 1.3) continue; const t = saeule(x, y, z, .31, f.height ?? 1.75); if (t == null || t >= H.t) continue; const trifft = q && !schule && this._trifft(q); if (trifft) H = { art: 'ped', ped: q, t, stoff: 'stoff', belag: 0, nx: -D.x, ny: 0, nz: -D.z }; else if (!q || this._braucht(q)) fig = { f, t }; }
    const A = ctx.animals, M = A?.martin; if (M?.object3d.visible) { const o = M.object3d.position, t = saeule(o.x, o.y - .1, o.z, .5, 1.25); if (t != null && t < H.t) H = { art: 'tier', martin: M, t, stoff: null, belag: 0, nx: 0, ny: 1, nz: 0, name: 'martin' }; }
    if (A?.gruppen && !A.weg) for (const g of A.gruppen.values()) { if (!g || hypot(g.x - p.x, g.z - p.z) > (g.r ?? 30) + 90) continue; for (const w of g.l) { if (w.aus || !w.sicht) continue; const t = saeule(w.t.x, w.t.y - .05, w.t.zz, .16 + w.r * .5, .35 + w.r * .9); if (t != null && t < H.t) H = { art: 'tier', w, t, stoff: null, belag: 0, nx: 0, ny: 1, nz: 0, name: w.t.id }; } }
    const F = ctx.furniture; if (F?.nahe) { const E = min(H.t, 45); for (let s = .6; s < E; s += 1.4) { const x = O.x + D.x * s, z = O.z + D.z * s; F.nahe(x, z, .9, (a, b, R, h, hoch) => { const t = saeule(a, h, b, max(.16, R * .8), hoch); if (t != null && t < H.t - .05) H = { art: 'moebel', t, stoff: 'holz', belag: 0, nx: -D.x, ny: 0, nz: -D.z }; }); if (H.t < s) break; } } if (fig && fig.t < H.t) H.figur = fig.f; return H;
  },
  _kind(f) { return f.age < 16 || /kind/.test(f.outfit ?? ''); },
  _braucht(q) { return !!(q.fremd || q.extra || q.bewohner || q.beiTalk); },

  // --- Schuss ---
  _schuss() {
    const { ctx } = this, { player: P, cam, bus, peds } = ctx, v = P.vehicle, p = v?.pos ?? P.pos, H = this._ziel(this._streu()); this.magazin--; this.takt = TAKT; this.anschlag = 1.1; this.blueh = min(.03, this.blueh + .008);
    MU.set(p.x + RI.x * .6, p.y + (v ? 1.35 : 1.42), p.z + RI.z * .6); this._b('muendung', MU); this._b('schuss', MU, ZI);
    if (cam) { const k = (this.zielt ? .009 : .014) * (.8 + random() * .4); cam.pitch -= k; this.rueck += k * .8; cam.yaw += (random() - .5) * k * .5; cam.quiet = 0; cam.shake?.(.16); } bus.emit('waffe:schuss', { x: p.x, y: p.y, z: p.z }); this._treffer(H);
    peds?.alarm?.(p.x, p.z, LAERM); if (H.art && hypot(ZI.x - p.x, ZI.z - p.z) > 12) peds?.alarm?.(ZI.x, ZI.z, 11); this._alle(p); if (H.art) this._alle(ZI, 5);
    if (this.warnT <= 0) { this.warnT = .5; ctx.animals?.scare?.(p.x, p.z, 45, p.y); if (H.art) ctx.animals?.scare?.(ZI.x, ZI.z, 14, ZI.y); for (const c of ctx.traffic?.cars ?? []) if (!c.off && !c.fest && c.kind !== 'polizei' && c.kind !== 'bus' && hypot(c.F.x - p.x, c.F.z - p.z) < 32) c.panic = max(c.panic, 5); }
  },
  _treffer(H) {
    if (H.figur) this._duck(H.figur); if (!H.art) return; const { ctx } = this, pos = { x: ZI.x, y: ZI.y, z: ZI.z }, e = { art: H.art, ...pos }; N.set(H.nx, H.ny, H.nz); if (N.lengthSq() < .01) N.set(0, 1, 0); N.normalize();
    if (H.stoff === 'wasser') { ctx.player.fx?.splash?.(pos.x, pos.y, pos.z, .12); ctx.audio?.play?.('splash', { pos, vol: .25, rate: 1.5 }); return; }
    if (H.art === 'tier') { this._tier(H, pos); ctx.bus.emit('waffe:treffer', e); return; }
    if (H.art === 'ped') { const f = H.ped; e.ped = f; if (f.leute) e.art = 'polizist'; if (!(f.leute ? ctx.traffic.leute : ctx.peds).faellt(f, D.x, D.z)) return; this.treffT = .22; this._b('einschlag', ZI, N, 'stoff', f.o3 ?? f.p.object3d); }
    else if (H.art === 'auto') { e.v = H.v; this.treffT = .12; this._b('einschlag', ZI, N, 'metall', H.v.object3d); this._auto(H.v); }
    else { this._b('einschlag', ZI, N, H.stoff); ctx.furniture?.knock?.(pos.x, pos.z, H.art === 'moebel' ? .7 : .45, D.x * 2.6, D.z * 2.6); }
    ctx.bus.emit('waffe:treffer', e);
  },
  /** Fahrer erschrickt: haut ab oder steigt erst mal in die Eisen */
  _auto(v) { const T = this.ctx.traffic, c = T?.carOf?.(v); if (!c || c.off || c.kind === 'polizei') return; T.ton?.(c, .55); if (c.fest || c.kind === 'bus') return; if (random() < .4 && abs(v.speed ?? c.u) > 2 && v.takeable) T.anhalten?.(v, 1.3); c.panic = 9; T.rede?.(c, aus(FAHRER), 2.6); },
  _tier(H, pos) {
    const { animals: A, ui } = this.ctx; if (H.martin) { H.martin.ruf?.(); A.feathers?.(pos.x, pos.y, pos.z, '#f4f1ea', 5); if (this.zornT <= 0) { this.zornT = 20; ui?.toast?.({ de: 'Martin merkt sich das. Martin merkt sich alles.' }, { icon: 'schwan' }); H.martin.attack?.('player', { timeout: 9 }); } return; }
    if (VOGEL.test(H.name)) A.feathers?.(pos.x, pos.y, pos.z, /taube/.test(H.name) ? '#9aa2ab' : '#e9e4d8', 5); A.scare?.(pos.x, pos.z, 16, pos.y); // Federn lassen, mehr nicht
  },

  // --- Wer das Spiel braucht, geht kurz in Deckung und macht danach weiter wie vorher ---
  _alle(p, r = 11) { const wer = this._wer, ich = this.ctx.player.person; for (const f of this.ctx.people?.all ?? []) { if (f === ich || f.gone || !f.object3d.visible || this._kind(f)) continue; const q = wer?.get(f); if (q && !this._braucht(q)) continue; const e = f.object3d.matrixWorld.elements; if (hypot(e[12] - p.x, e[14] - p.z) < r && abs(e[13] - p.y) < 5) this._duck(f); } },
  _duck(f) { if (!f || f.gone || f.liegt) return; const g = this.geduckt.find((q) => q.f === f); if (g) { g.t = max(g.t, 1.8); return; } if (f.cur?.d.seat != null || f.base || abs(f.v) > .3 || f.cur && FEST.test(f.cur.name)) return void f.face?.('staunen', 2.5); /* sitzt, fährt oder läuft: nur große Augen */ const c = f.cur && !f.cur.once ? { n: f.cur.name, o: f.cur.o } : null; f.play('kneel'); f.face?.('staunen', 2.5); this.geduckt.push({ f, t: 2 + random() * .8, c }); },
  _ducken(dt) { const L = this.geduckt; for (let i = L.length - 1; i >= 0; i--) { const g = L[i]; if (!g.f.gone && (g.t -= dt) > 0) continue; L[i] = L[L.length - 1]; L.pop(); if (!g.f.gone && g.f.cur?.name === 'kneel') g.f.play(g.c?.n ?? 'idle', g.c?.o ?? {}); } },

  // --- einmal sagen, dass es sie gibt ---
  _hinweis(dt, g) {
    if (this.gesagt) return; const { menu, save, ui, input: I, t } = this.ctx; if (save?.get?.('waffe.hinweis', 0)) { this.gesagt = true; return; } if (this.an) { save?.set?.('waffe.hinweis', 1); this.gesagt = true; return; }
    if (g || menu?.open || menu?.kursLaeuft || menu?.erste || this.ctx.jobs?.active || I.finger && !I.finger.waffe) { this.freiT = 0; return; } if ((this.freiT += dt) < 14) return; const L = (a) => t(I.label(a)), pad = I.lastDevice === 'gamepad';
    ui?.toast?.({ de: I.klein ? `${L('waffe')}: Pistole ziehen und wegstecken. Dann ${I.padName(6, 'pistole')} halten zum Zielen, ${I.padName(7, 'pistole')} schießt.` : pad ? `${L('aim')} zieht die Pistole und zielt, ${L('fire')} schießt.` : I.finger ? `Rechts der Knopf ${L('waffe')} zieht deine Pistole. Dann kommt der Knopf „Schuss“.` : `${L('waffe')} zieht die Pistole und steckt sie weg. Schießen mit der linken Maustaste oder ${L('fire')}.` }, { ms: 8000 }); save?.set?.('waffe.hinweis', 1); this.gesagt = true;
  },
};
