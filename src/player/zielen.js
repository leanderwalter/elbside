// Zielen: rastet der Knopf ein, wohin schwenkt der Blick, wie klebt er am Ziel, wie zäh wird die Maus daneben. waffe.js fragt nur noch nach, camera.js liest zaeh, die Klammern ums Ziel zeichnet waffen-anzeige.js.
// Ablauf wie in großen Spielen: Beim Anlegen gleitet der Blick auf das nächste Ziel und bleibt dran, auch wenn es läuft. Maus, Stick oder Finger verschieben den Punkt auf dem Ziel (versatz). Wer weiter zieht, löst sich und springt zum nächsten Ziel in dieser Richtung.
// Einstellung „Zielhilfe“ (settings.zielhilfe): 'stark' (Vorgabe) wie oben · 'leicht' mit der Maus nur zähe Maus und etwas Nachsicht beim Treffen, mit Stick und Finger halb so weit · 'aus' nichts davon
//   ziel        woran der Blick gerade klebt (Ped, Polizist, Gegner, Auto) oder null
//   zaeh        0..1, damit nimmt camera.js die Bewegung von Maus und Stick mal
//   dreht       kleiner Controller: links und rechts drehen den Blick, weil gerade kein Ziel da ist
import * as THREE from 'three';
const { sin, cos, hypot, atan2, abs, min, max, exp, sign, round, PI } = Math, wk = (a) => a - 2 * PI * round(a / (2 * PI)), klemm = (v, a, b) => v < a ? a : v > b ? b : v;
const TIPP = .3 /* s: kürzer gedrückt rastet ein */, SUCHT = .45 /* s nach dem Anlegen wird weit gesucht, danach nur noch, was fast im Kreuz steht */, WEIT = 62, NAH = 1.6, O = new THREE.Vector3(), R = new THREE.Vector3();

export class Zielen {
  constructor(ctx, W) { this.ctx = ctx; this.W = W; this.fest = this.ab = false; this.haltT = 0; this.leer(); }
  /** alles vergessen: weggesteckt, aufgestiegen */
  leer() { this.ziel = null; this.t = this.sperre = this.druckT = this.blind = 0; this.zaeh = 1; this.dreht = false; this.lief = false; this.va = this.vp = 0; /* Versatz auf dem Ziel, rad */ this.sa = this.sp = 0; /* Schwung */ this.nach = this.hand = false; this.wechselT = this.tippR = this.vor = this.dr = 0; this.ea = this.ep = 0; this.gY = null; }
  get stufe() { return { aus: 0, leicht: 1 }[this.ctx.settings.zielhilfe] ?? 2; }

  /** Will man zielen? Halten zielt, solange man hält; kurz tippen (Maus rechts oder Taste „zielen“) rastet ein, noch mal tippen oder losrennen löst. Mit dem Trackpad kann man rechts und links nicht zugleich drücken */
  will(dt, haelt, erlaubt) {
    const { ctx } = this, I = ctx.input, taste = !I.finger && I.lastDevice !== 'gamepad'; if (!erlaubt || ctx.player.vehicle && !haelt) { this.fest = this.loest = false; this.ab = haelt; this.haltT = TIPP; return false; }
    if (!taste || ctx.settings.zielrast === false) { this.fest = false; return haelt; }
    if (haelt && !this.ab) { this.haltT = 0; this.loest = this.fest; this.fest = false; } if (haelt) this.haltT += dt; else if (this.ab && !this.loest && this.haltT < TIPP) this.fest = true; if (this.fest && I.pressed('sprint')) this.fest = false;
    this.ab = haelt; return haelt || this.fest;
  }

  /** Wohin müsste der Blick, damit q in der Mitte steht? { n Abstand, a, p Fehler in rad, h Höhe des Punkts } */
  _hin(q) { const K = this.ctx.camera.position, v = this.ctx.player.vel, cx = K.x + v.x * this.vor, cz = K.z + v.z * this.vor, cam = this.ctx.cam, h = q.groesse ? q.pos.y + q.groesse * .7 : q.pos.y + q.dims.h * .55, dx = q.pos.x - cx, dz = q.pos.z - cz, n = hypot(dx, dz) || .1; return { n, h, a: wk(atan2(-dx, -dz) - cam.yaw), p: atan2(K.y - h, n) - cam.pitch }; }
  _gilt(q) { return q.groesse ? (!q.gast || this.W.gaeste.has(q)) /* abgemeldet: zu weit weg oder fort */ && this.W._trifft(q) : !q.removed && !!q.driver; }
  /** frei von der Schulter UND von der Kamera aus: So rechnet auch der Schuss (waffe.js, _ziel) */
  _sieht(q, h) { const P = this.ctx.player.pos, c = this.ctx.camera.position; if (!this._frei(P.x, P.y + 1.42, P.z, q, h)) return false; const dx = q.pos.x - c.x, dz = q.pos.z - c.z, n = hypot(dx, dz) || .1; if (abs(wk(atan2(-dx, -dz) - this.ctx.cam.yaw)) > .5) return true; /* bis der Blick dort ist, steht die Kamera woanders */ const s = max(0, ((P.x - c.x) * dx + (P.z - c.z) * dz) / n + .35); return this._frei(c.x + dx / n * s, c.y + (h - c.y) * s / n, c.z + dz / n * s, q, h); }
  _frei(x, y, z, q, h) { O.set(x, y, z); R.set(q.pos.x, h, q.pos.z).sub(O); const l = R.length(); return l < 1.2 || !this.W.imWeg(O, R.divideScalar(l), l - .5); }
  /** bestes Ziel. weit(q, droht) -> halber Kegel in rad, 0 = gar nicht; seite: nur links (1) oder rechts (-1) davon */
  _such(weit, { seite = 0, ohne = null, autos = 0 } = {}) {
    const { ctx, W } = this, P = ctx.player.pos; if (W._schule(P.x, P.z)) return null; const L = [], polizei = !!ctx.traffic?.police?.active, reicht = min(WEIT, (W.art?.weit ?? WEIT) * 1.1); for (const [liste, zu] of [[W._ziele(), 0], [autos || polizei ? ctx.vehicles?.list : null, 1.2 /* Leute gehen vor */]]) for (const q of liste ?? []) {
      if (q === ohne || !q.pos || !q.groesse && (!q.dims || !/^(car|bus|truck)$/.test(q.kind) || !q.driver || q.driver === 'player')) continue; const dx = q.pos.x - P.x, dz = q.pos.z - P.z; if (dx * dx + dz * dz > reicht * reicht || dx * dx + dz * dz < NAH * NAH) continue;
      const droht = W._droht(q), w = weit(droht); if (!w || !q.groesse && !autos && !droht) continue; const h = this._hin(q); if (abs(h.a) > w || abs(h.p) > .7 || seite && sign(h.a) !== seite || n0(h, q)) continue; L.push({ q, h, k: abs(h.a) + abs(h.p) * .35 + h.n * .012 + zu - (!droht ? 0 : q.gast && (q.gast.aktiv === false || q.gast.o?.waffe === null) ? 2 : 4) /* wer schießt, geht vor */ });
    }
    L.sort((a, b) => a.k - b.k); let n = 0; for (const { q, h } of L) if (this._gilt(q)) { if (this._sieht(q, h.h)) return q; if (++n === 5) break; } return null; // nur die besten fünf kosten einen Strahl. Kinder und wer sonst nicht gilt, zählen nicht mit
  }
  _nimm(q) { this.ziel = q; this.blind = 0; this.peil = null; this.hand = this.t >= SUCHT; /* beim Umsehen gestreift */ const h = this._hin(q); this.va = this.vp = 0; if (this.t >= SUCHT) { this.va = klemm(-h.a, -.05, .05); this.vp = klemm(-h.p, -max(.05, .5 / h.n), max(.06, 1 / h.n)); } /* von Hand aufs Ziel geführt: kein Ruck, der Rest gleitet */ this._ab(h); }
  /** Fehler (Blick minus Soll) neu messen: danach rechnet die Feder nur noch mit ihm, darum hinkt der Blick einem laufenden Ziel nicht nach */
  _ab(h) { this.ea = wk(-(h.a + this.va)); this.ep = -(h.p + this.vp); }
  los(sperre = .3) { this.ziel = null; this.va = this.vp = 0; this.sperre = sperre; }

  /** je Bild, nach den Eingaben. druck: Abzug gedrückt */
  update(dt, druck) {
    const { ctx, W } = this, { input: I, cam, player: P } = ctx, S = this.stufe, kl = !!I.klein, fg = !!I.finger, maus = !kl && !fg && I.lastDevice !== 'gamepad'; this.dreht = false; this.vor = P.vehicle ? 0 : dt; /* so weit rückt die Kamera in diesem Bild noch */ this.druckT = druck ? .75 : max(0, this.druckT - dt);
    const huefte = this.druckT > 0 && !W.zielt && (fg || S > 1), an = (W.zielt || huefte) && !P.vehicle && !((W.rohr || W.zielt && W.art?.zoom) && !kl); if (!an) { if (this.lief) { const r = this.dr; this.leer(); this.dr = r; } if (abs(this.dr) > .01) { cam.yaw = wk(cam.yaw + this.dr * dt); this.dr *= exp(-12 * dt); } /* der letzte Schwung läuft aus */ else this.dr = 0; this.zaeh = W.rohr ? this._naehe(S) : 1; if (druck) this.druckT = .75; return; }
    const gx = I.gamepad?.axes ?? [], ruehrt = maus || fg ? abs(I.look?.x ?? 0) + abs(I.look?.y ?? 0) : (tot(gx[2]) + tot(gx[3])) * 16; if (!this.lief) { this.lief = true; this.t = 0; this.sperre = 0; this.nY = cam.yaw; this.nP = cam.pitch; this.sa = this.sp = 0; this.zielte = W.zielt; } if (W.zielt && !this.zielte && !this.ziel) this.t = 0; /* erst aus der Hüfte, dann angelegt */ this.zielte = W.zielt;
    const da = wk(cam.yaw - this.nY), dp = cam.pitch - this.nP; this.t += dt; this.sperre -= dt; if (!S) { this.zaeh = 1; this.dreht = kl && this.t > .12; return; }

    if (this.ziel && !this._gilt(this.ziel)) { this.los(0); this.t = kl || fg ? 0 : .2; this.nach = true; } // umgefallen: Wer noch droht, kommt gleich dran
    if (this.ziel) {
      const q = this.ziel, h = this._hin(q), grenze = max(.085, .62 / h.n) * (maus ? 1 : .8); this.va += da; this.vp += dp; if (ruehrt < 1.2) { const r = maus ? .2 / h.n : 0; if (abs(this.va) > r) this.va = sign(this.va) * (r + (abs(this.va) - r) * exp(-3.5 * dt)); if (!maus) this.vp *= exp(-1.2 * dt); } /* mit der Maus bleibt der Punkt, wo man ihn hinlegt, nur neben dem Körper zieht es zurück */ this.vp = klemm(this.vp, -max(.05, .5 / h.n), max(.06, 1 / h.n));
      const r = kl ? -sign(tot(gx[2]) && gx[2]) : 0, tippt = !!r && (r !== this.tippR || this.wechselT <= dt); if (r && r !== this.tippR) this.wechselT = 0; this.tippR = r;
      const peil = atan2(P.pos.x - q.pos.x, P.pos.z - q.pos.z), flott = this.peil != null && dt > 0 && abs(wk(peil - this.peil)) > 2 * dt; this.peil = peil; // rad/s: Wer dicht vorbeirennt, reißt den Blick nicht mit
      if ((ctx.time.frame & 7) === 0) this.blind = this._sieht(q, h.h) ? 0 : this.blind + 8 * dt; if (h.n > WEIT + 6 || this.blind > .7 || flott || hypot(q.pos.x - P.pos.x, q.pos.z - P.pos.z) < 1.2) this.los(.3);
      else if (kl && !tippt && abs(this.va) > grenze) this.va = klemm(this.va, -grenze, grenze); else if ((this.wechselT -= dt) > 0) this.va = 0; else if (tippt || !kl && abs(this.va) > grenze) { const s = kl ? r : sign(this.va), n = maus && this.hand ? null : this._such(() => maus ? .5 : .75, { seite: s, ohne: q, autos: !maus }); this.wechselT = maus ? 0 : kl ? .4 : .32; if (n) { this.t = .1; this._nimm(n); ctx.audio?.play?.('hover', { vol: .4 }); } else this.los(.35); }
    } else if (this.sperre <= 0 && (ctx.time.frame % 3 === 0 || this.t <= dt * 1.5)) {
      const frisch = this.t < SUCHT, halb = S > 1 ? 1 : .5, nach = this.nach; const q = this._such((droht) => !frisch ? S > 1 && ruehrt < 40 ? maus ? .035 : .08 : 0 : droht ? S > 1 || !maus ? 4 : .5 : huefte ? maus ? .11 : (nach ? .6 : fg ? .4 : .22) * halb : nach && maus ? ctx.coup || ctx.traffic?.police?.active ? 0 : druck ? .12 : .035 : maus ? S > 1 ? .42 : 0 : (kl ? 1.5 : .6) * halb, { autos: !maus && !huefte && !nach }); if (q) this._nimm(q);
    }
    if (!this.nach || this.ziel || this.t > SUCHT) this.nach = false;

    if (this.ziel) { // weich hin und dran bleiben: gedämpfte Feder, kein Überschwingen, unabhängig von der Bildrate
      const h = this._hin(this.ziel), w = this.t >= SUCHT ? 21 : abs(this.ea) > .5 && !W._droht(this.ziel) ? 11 : 15, x = exp(-w * dt), feder = (e, v) => { const j = v + w * e; return [(e + j * dt) * x, (v - w * j * dt) * x]; }; [this.ea, this.sa] = feder(this.ea, this.sa); [this.ep, this.sp] = feder(this.ep, this.sp);
      cam.yaw = this.gY = wk(cam.yaw + h.a + this.va + this.ea); cam.pitch = this.gP = klemm(cam.pitch + h.p + this.vp + this.ep, -.75, 1.2); cam.quiet = 0; this.fehler = abs(this.ea); this.dr = dt > 0 ? klemm(wk(cam.yaw - this.nY) / dt, -1, 1) : 0; this.zaeh = .55 + .35 * min(1, abs(this.va) / max(.085, .62 / h.n)); /* zum Rand hin leichter: kein Knick beim Losreißen */ W.rueck = 0; /* den Rückstoß holt die Feder zurück */
    } else { this.sa *= exp(-12 * dt); this.sp *= exp(-12 * dt); this.dr = 0; this.fehler = 9; this.zaeh = this._naehe(S); }
    this.dreht = kl && !this.ziel && this.t > .12;
  }
  /** ganz am Ende von waffe.update(): was danach am Blick dreht, war der Spieler */
  merke() { this.nY = this.ctx.cam?.yaw ?? 0; this.nP = this.ctx.cam?.pitch ?? 0; if (this.ziel && this.gY != null) { this.ea += wk(this.nY - this.gY); this.ep += this.nP - this.gP; this.gY = null; } /* Rückstoß in diesem Bild */ }
  /** neben einem Ziel wird die Maus zäher, dann schießt man nicht drüber hinaus */
  _naehe(S) {
    if (!S) return 1; if (this.ctx.time.frame % 3) return this.zaeh; const r = this.W.rohr ? .02 : .055; let m = 9; const P = this.ctx.player.pos; for (const q of this.W._ziele()) { const dx = q.pos.x - P.x, dz = q.pos.z - P.z, d = hypot(dx, dz); if (d > 90 || d < NAH) continue; const h = this._hin(q), k = max(0, abs(h.a) - .3 / h.n); if (k < m && abs(h.p) < .2 + 1 / h.n && this._gilt(q)) m = k; } return 1 - .45 * klemm(1 - m / r, 0, 1);
  }
}
/** Stick mit Totzone wie in input.js */
const tot = (v) => abs(v ?? 0) < .14 ? 0 : abs(v);
/** steht hinter der Kamera oder darin */
const n0 = (h, q) => h.n < 1.2 && !q.dims;
