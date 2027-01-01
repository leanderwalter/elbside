// Schüsse auf dem Weihnachtsmarkt: Alle Erwachsenen (Instanzen in weihnachtsmarkt-leute.js) lassen sich mit der Pistole treffen und kippen um, die anderen rennen weg oder hocken sich hin. Außer Sicht füllt sich der Markt nach einer Weile wieder.
// Kinder trifft man nie; fällt ihr Erwachsener, rennen sie weg. Verkäufer und Chor bleiben an ihrem Platz und ducken sich nur. Weihnachtsmann, Chorleiterin und Käthe sind echte Figuren: player/waffe-statisten.js. Fahrzeugen weichen weiter alle aus (Leute.update). Läuft nur, solange die Pistole gezogen ist oder noch jemand liegt, rennt oder fehlt; lädt und taktet life/blut.js.
// Je Gast: tot (liegt), flucht { … } (rennt), duckt (s), fort (weg, bis er wiederkommt).
import { ground } from './weihnachtsmarkt-boden.js';
import { luft } from './weihnachtsmarkt-plaetze.js';
const { PI, sin, cos, hypot, atan2, abs, min, max, random } = Math, wrap = (a) => a - PI * 2 * Math.round(a / (PI * 2)), KIPP = .8, WEIT = 48, ANGST = 27, LIEGT = 70, WEG = 45;
const RUFE = ['Mein Glühwein!', 'Weg von den Buden!', 'Das ist kein Feuerwerk!', 'Runter! Kopf runter!', 'Nicht vor dem Kakao!', 'Heiligabend fällt aus!'];

export class Panik {
  constructor(ctx, leute) { this.ctx = ctx; this.L = leute; this.an = false; this.t = 0; this.zt = 0; this.laerm = -99; this.ziele = new Set(); this.ab = [ctx.bus.on('waffe:schuss', (e) => this.schuss(e.x, e.z)), ctx.bus.on('waffe:knall', (e) => this.schuss(e.x, e.z)), ...['minigame:start', 'story:start'].map((e) => ctx.bus.on(e, () => this.alles()))]; }
  /** wer zu treffen ist: Eintrag für waffe.gaeste, je Gast einmal gebaut */
  ziel(g) {
    if (g.ziel !== undefined) return g.ziel; if (g.kind) return g.ziel = null; const ich = this;
    return g.ziel = { pos: { x: 0, y: 0, z: 0 }, groesse: 1.74, rund: .32, gast: { o3: null, wort: 'Erwischt', treffbar: () => !g.tot && !g.fort && g.da !== false && ich.frei(), getroffen: (d, wo) => ich.treffer(g, d, wo) } };
  }
  /** alle auf dem Markt; menge(g) = die Instanzen, zu denen er gehört */
  alle() { return [...this.L.alle, ...this.L.fest]; }
  menge(g) { return this.bleibt(g) ? this.L.B : this.L.A; }
  bleibt(g) { return !!(g.laden || g.chor); }
  frei() { const { minigames: m, story: s, missionen: i } = this.ctx; return !m?.active && !s?.active && !i?.aktiv; }
  ort(g) { return { x: g.x + g.ox, y: g.y, z: g.z + g.oz }; }

  treffer(g, d, wo) {
    if (g.tot) return false; const { ctx } = this, A = this.menge(g), l = hypot(d.x, d.z) || 1, h = atan2(d.x, d.z); this.heim(g); g.x += g.ox; g.z += g.oz; g.ox = g.oz = 0; g.tot = { t: 0, vx: d.x / l * 1.1, vz: d.z / l * 1.1, h: abs(wrap(h - g.h)) < 1.9 ? h : g.h }; const T = g.tot; g.flucht = null; g.duckt = 0; g.schreck = 0; g.anim = 'tot'; this.an = true;
    A.set(g.i, { x: g.x, y: g.y, z: g.z, heading: g.h, anim: 'kipp' }); const c = A.p[g.i]; if (c) { c.rate = 1 / KIPP; c.ph = -A.t / KIPP; } this.L.sNeu = true; for (const k of this.L.alle) if (k.kind && !k.flucht && !k.fort && (k.chef === g || !k.W && !g.W && hypot(k.x - g.x, k.z - g.z) < 1.5)) this.rennen(k, g.x - d.x, g.z - d.z);
    ctx.audio?.play?.('peds-uff', { pos: { x: g.x, y: g.y + 1.4, z: g.z }, vol: .7, rate: .9 + random() * .45 }); const B = ctx.blut, P = ctx.player.pos, nah = hypot(wo.x - P.x, wo.z - P.z) < 4; B?.spritz(wo.x, wo.y, wo.z, d.x, d.y, d.z, nah ? 1.8 : 1.1); B?.lache(() => T.t > 1.1 && { x: g.x + sin(g.h) * .75, y: g.y, z: g.z + cos(g.h) * .75 }, () => g.tot === T); ctx.traffic?.police?.geschossen?.(1.1); return true;
  }
  schuss(x, z) {
    const L = this.L; if (!L.A || !this.frei() || this.ctx.weihnachtsmarkt?.fern > 90) return; this.laerm = this.t; let ruf = this.t > (this.rufAb ?? 0) ? 1 : 0;
    for (const g of this.alle()) { if (g.tot || g.fort || g.da === false) continue; const d = hypot(g.x - x, g.z - z); if (d > ANGST) continue; this.an = true; if (g.flucht) { g.flucht.t = min(g.flucht.t, 3); continue; } const c = g.kind ? g.chef : null; if (this.bleibt(g) || !(c ? c.flucht || c.tot : random() < .64)) { this.ducken(g, 4 + random() * 4); continue; } this.rennen(g, x, z); if (ruf && !g.kind && d < 14 && d > 3) { ruf = 0; this.rufAb = this.t + 5; this.ctx.ui?.subtitle?.('Jemand vom Glühweinstand', RUFE[random() * RUFE.length | 0], 1900); } }
  }
  ducken(g, sek) { if (!(g.duckt > 0) && g.im !== false) this.menge(g).set(g.i, { anim: 'duck' }); g.duckt = max(g.duckt ?? 0, sek); }
  /** Platz und Haltung merken, bevor er sich bewegt */
  heim(g) { g.heim ??= { x: g.x, z: g.z, y: g.y, h: g.h, anim: g.W ? 'walk' : g.anim }; }
  rennen(g, x, z) { this.heim(g); if (g.duckt) g.duckt = 0; g.schreck = 0; g.x += g.ox; g.z += g.oz; g.ox = g.oz = 0; const v = (g.kind ? 3 : 3.4) + random() * 1.1; g.flucht = { t: 0, v, a: atan2(-(g.x - x), -(g.z - z)) + (random() - .5) * .9, k: random() * 3 | 0, seite: random() < .5 ? 1 : -1, halt: 9 + random() * 4 }; g.anim = 'run'; this.lauf(g, 'run'); }
  lauf(g, anim) { const A = this.L.A; g.anim = anim; if (g.im === false) return; A.set(g.i, { anim }); const c = A.p[g.i]; if (c && anim === 'run') { c.rate = g.flucht.v / 3.6 / A.map.run.dur; c.ph = random() - A.t * c.rate; } }

  /** jedes Bild, solange der Markt steht und die Kamera nah ist */
  update(dt) {
    const { ctx, L } = this; this.t += dt; const W = ctx.waffe; if (!L.A) return;
    if (W?.an && this.frei()) { if ((this.zt -= dt) < 0) { this.zt = .25; this.anmelden(W); } for (const z of this.ziele) { const g = z.g; z.pos.x = g.x + g.ox; z.pos.y = g.y; z.pos.z = g.z + g.oz; z.groesse = g.duckt ? 1.15 : 1.74; } } else if (this.ziele.size) this.abmelden(W);
    if (!this.an) return; let n = 0; const f = ctx.time.frame, P = ctx.player.vehicle?.pos ?? ctx.player.pos, C = ctx.camera.position, pruef = f % 12 === 0;
    for (const g of this.alle()) { const A = this.menge(g);
      if (g.tot) { n++; const T = g.tot; T.t += dt; if (T.t < 1.4) { const k = Math.exp(-3.4 * dt), nx = g.x + T.vx * dt, nz = g.z + T.vz * dt; if (luft(nx, nz) > .25) { g.x = nx; g.z = nz; } T.vx *= k; T.vz *= k; g.h += wrap(T.h - g.h) * min(1, dt * 9); if (g.im !== false && g.da !== false) A.set(g.i, { x: g.x, y: g.y, z: g.z, heading: g.h }); }
        if (!T.auf && T.t > .6) { T.auf = 1; ctx.audio?.play?.('thud', { pos: { x: g.x, y: g.y, z: g.z }, vol: .55, rate: .95 }); } if (!T.liegt && T.t > KIPP * .93) { T.liegt = 1; if (g.im !== false && g.da !== false) { A.set(g.i, { anim: 'tot' }); const c = A.p[g.i]; if (c) c.t0 = -9; } }
        if (pruef && T.t > LIEGT && this.t - this.laerm > 25 && this.weg(g.x, g.y, g.z) && this.weg(g.heim.x, g.heim.y, g.heim.z)) this.zurueck(g); continue; }
      if (g.duckt > 0) { n++; if ((g.duckt -= dt) <= 0) { g.duckt = 0; if (g.im !== false && g.da !== false) { A.set(g.i, { anim: g.anim }); if (g.W) L._schritt(g); else if (g.chor) L._takt(g.i); } } continue; }
      if (g.fort) { n++; if ((g.fort += dt) > WEG && pruef && this.t - this.laerm > 25 && this.weg(g.heim.x, g.heim.y, g.heim.z) && hypot(g.heim.x - P.x, g.heim.z - P.z) > 9 && !(g.chef && (g.chef.tot || g.chef.fort || g.chef.flucht))) this.zurueck(g); continue; }
      const F = g.flucht; if (!F) continue; n++; F.t += dt; const rennt = F.t < F.halt;
      if (rennt) { if ((f + F.k) % 3 === 0) this.lenken(g, F); g.x -= sin(F.a) * F.v * dt; g.z -= cos(F.a) * F.v * dt; g.h += wrap(F.a - g.h) * min(1, dt * 8); g.y += (ground(ctx, g.x, g.z) - g.y) * min(1, dt * 8); L.sNeu = true; if (g.im !== false && g.da !== false) A.set(g.i, { x: g.x + g.ox, y: g.y, z: g.z + g.oz, heading: g.h }); } else if (g.anim === 'run') this.lauf(g, random() < .5 ? 'idle' : 'arms'); // außer Atem, guckt sich um
      if (pruef && F.t > 2.5 && (hypot(g.x - C.x, g.z - C.z) > 55 || hypot(g.x - g.heim.x, g.z - g.heim.z) > 9 && this.weg(g.x, g.y, g.z))) { g.flucht = null; g.fort = .01; g.da = false; A.hide(g.i); L.sNeu = true; }
    }
    if (!n) { this.an = false; }
  }
  /** an Buden und Hauswänden entlang statt hindurch */
  lenken(g, F) {
    const v = .9, nx = g.x - sin(F.a) * v, nz = g.z - cos(F.a) * v, l = luft(nx, nz); if (l < .5) { const e = .08, gx = luft(nx + e, nz) - luft(nx - e, nz), gz = luft(nx, nz + e) - luft(nx, nz - e), m = hypot(gx, gz) || 1, r = atan2(-gx / m, -gz / m), q = wrap(r - F.a); F.a += (abs(q) > 2.8 ? F.seite * 1.2 : Math.sign(q) * min(1.2, abs(q))) * .6; const k = luft(g.x, g.z); if (k < .3) { g.x += gx / m * min(.2, .32 - k); g.z += gz / m * min(.2, .32 - k); } }
    const c = this.ctx.world.collideCircle(g.x, g.z, .3, g.y + .1, 1.5, .4); if (c.hit) { const w = hypot(c.x - g.x, c.z - g.z); if (w < 1.5) { g.x = c.x; g.z = c.z; } if (c.nx || c.nz) { const r = atan2(-c.nx, -c.nz), q = wrap(r - F.a); if (abs(q) > 1.4) F.a += (abs(q) > 2.8 ? F.seite : Math.sign(q)) * .5; } }
  }
  weg(x, y, z) { return !!this.ctx.peds?.sicht?.(x, y + .8, z); }
  zurueck(g) { const L = this.L, H = g.heim; g.tot = g.flucht = null; g.fort = g.duckt = g.schreck = 0; if (H) { Object.assign(g, H); g.heim = null; } g.ox = g.oz = 0; if (g.W) { g.halt = 0; if (g.chef) g.s = g.chef.s; L._ort(g); g.y = ground(this.ctx, g.x, g.z); g.h = g.hs; } this.menge(g).hide(g.i); g.da = false; L.stand(L.offen, L.licht); }
  alles() { for (const g of this.alle()) if (g.tot || g.flucht || g.fort || g.duckt) this.zurueck(g); this.an = false; this.abmelden(this.ctx.waffe); }

  anmelden(W) { const P = this.ctx.player.pos, Z = this.ziele, da = new Set(); if (this.ctx.weihnachtsmarkt?.fern < 90) for (const g of this.alle()) { if (g.tot || g.fort || g.da === false || g.im === false || hypot(g.x - P.x, g.z - P.z) > WEIT) continue; const z = this.ziel(g); if (z) { z.g = g; da.add(z); } } for (const z of Z) if (!da.has(z)) { Z.delete(z); W.gaeste?.delete(z); } for (const z of da) { Z.add(z); W.gaeste?.add(z); } }
  abmelden(W) { for (const z of this.ziele) W?.gaeste?.delete(z); this.ziele.clear(); }
  dispose() { for (const f of this.ab) f?.(); this.abmelden(this.ctx.waffe); this.an = false; }
}
