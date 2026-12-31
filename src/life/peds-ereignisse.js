// Kleine Straßenszenen: alle 2 bis 4 Minuten passiert in der Nähe etwas. Dauer 20 bis 60 s, freiwillig, kleine Belohnung, immer mit Marke und Klang angesagt.
// start(id?) -> bool, abbruch(), aktiv, naechstes (s). Arten: melonen hund dieb panne musiker hochzeit weg martin. Bus: ereignis:start {id}, ereignis:end {id, ok}. Zähler in save 'ereignisse'.
import * as THREE from 'three';
import { Ball } from '../core/ball.js';
import { along } from '../world/world.js';
import { HUNDE } from './peds-dinge.js';
import { ORTE, clamp, wrap, TAU, PI } from './peds-netz.js';
import { WALZERLAENGE, SCHLAG } from './peds-klang.js';
import { aus, APPLAUS } from './dialoge.js';
const T = { x: 0, z: 0, y: 0, h: 0 }, Q = new THREE.Quaternion(), X = new THREE.Vector3(), GOLD = '#ffb000', ROT = '#c8372d';
const weit = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), hin = (a, b) => Math.atan2(-(b.x - a.x), -(b.z - a.z));

import('./people-anim.js').then(({ ANIM, idle }) => {
  ANIM.greifen ??= { up: 1, dur: .42, f(R, t, c) { idle(R, t, c); const a = Math.sin(Math.PI * (c.k ?? 0)); R.add(1, -a * .35); R.add(2, -a * .3); for (const s of [1, -1]) { R.arm(s, .14, 1 - a * .42, -.24 - a * .22, .8, -.8, .4, .4); R.hand(s, .3 + a * .6); } } };
  ANIM.akkordeon ??= { up: 1, loop: 2.16, f(R, t, c) { idle(R, t, c); const a = Math.sin(t * 5.818) * .5 + .5; R.add(2, 0, 0, Math.sin(t * 2.909) * .05); R.add(4, -.12, Math.sin(t * 1.4) * .15, Math.sin(t * 2.909) * .08); for (const s of [1, -1]) { R.arm(s, .24 + a * .07, 1.1 + s * .02, -.27, 1, -.7, .3, .2); R.wrist(s, .1, 0, s * .3); R.hand(s, .55); } R.face(.7, .1, .3); } };
}).catch(() => {});

/** Grundlage: räumt am Ende alles weg, was sie hingestellt hat */
class Szene {
  constructor(E) { this.E = E; this.p = E.p; this.ctx = E.p.ctx; this.t = 0; this.leute = []; this.auf = []; this.marken = new Set(); this.aus = false; }
  mensch(o) { const p = this.p.akteur({ typ: 'akteur', ...o }); p.stummAuf = true; this.leute.push(p); return p; }
  /** Taste F in der Nähe von etwas; label darf eine Funktion sein */
  taste(ziel, r, label, tun, wann) { const weg = this.ctx.interact.add({ x: ziel.x ?? 0, z: ziel.z ?? 0, r, key: 'use', prio: 2, object3d: { position: ziel }, label, action: tun, enabled: () => !this.aus && (!wann || wann()) }); this.auf.push(weg); return weg; }
  marke(id, ort, label, icon = 'stern', farbe = GOLD) { if (this.aus) return; const k = 'ereignis:' + id; if (!ort) { if (this.marken.delete(k)) this.ctx.ui.marker(k, null); return; } this.marken.add(k); this.ctx.ui.marker(k, { x: ort.x, y: ort.y, z: ort.z, label, icon, color: farbe, edge: true, max: 130 }); }
  ton(n, o, vol = .7, rate = 1) { return this.ctx.audio?.play?.(n, { pos: { x: o.x, y: (o.y ?? 0) + 1, z: o.z }, vol, rate }); }
  fertig(ok, text, geld) { if (this.aus) return; this.aus = true; this.E.vorbei(this, ok, text, geld); }
  raeumen() { this.aus = true; for (const f of this.auf) f(); this.auf.length = 0; for (const k of this.marken) this.ctx.ui.marker?.(k, null); this.marken.clear(); for (const p of this.leute) if (p.aktiv) { p.stummAuf = false; this.p.los(p); } this.leute.length = 0; }
  greif() { this.ctx.player.person?.play?.('greifen', { once: true }); }
  get spieler() { return this.ctx.player.pos; }
  get tempo() { const v = this.ctx.player.vel; return v ? Math.hypot(v.x, v.z) : 0; }
  /** etwas, das läuft oder watschelt: q {x,y,z,h,v,f} auf Kurs h0 */
  lauf(q, h0, v, dt, drehen = 7) { const w = this.ctx.world; q.h = wrap(q.h + clamp(wrap(h0 - q.h), -1.6, 1.6) * Math.min(1, dt * drehen)); q.v += (v - q.v) * Math.min(1, dt * 6); if (q.v > .05) { const x = q.x - Math.sin(q.h) * q.v * dt, z = q.z - Math.cos(q.h) * q.v * dt, c = w.collideCircle(x, z, .28, q.y, .7, .35); q.wand = c.hit; q.x = c.x; q.z = c.z; } q.y += (w.ground(q.x, q.z, q.y, .6).y + this.p.belag(q.x, q.z) - q.y) * Math.min(1, dt * 14); q.f += q.v * dt; return q; }
  /** Fluchtrichtung: weg von a, nicht gegen Wände, möglichst auf Wegen */
  flucht(q, a) { const w = this.ctx.world, r = this.p.netz, weg = hin(a, q); let b = q.h, m = -1e9; for (let i = 0; i < 14; i++) { const h = weg + (i - 6.5) * .46, sx = -Math.sin(h), sz = -Math.cos(h); let g = Math.cos(h - weg) * 1.3 + Math.cos(h - q.h) * .7 + this.p.rnd() * .5; for (const d of [2, 5, 8]) { const x = q.x + sx * d, z = q.z + sz * d; if (w.collideCircle(x, z, .5, q.y, 1, .4).hit) g -= 3.2 / Math.sqrt(d); if (w.waterDepth(x, z) > .05) g -= 4; if (d === 8 && !w.roads.nearest(x, z, 5, (e) => r.dichte(e) > 0)) g -= .9; } if (g > m) { m = g; b = h; } } return b; }
}

/** 1 – Ein Rad macht sich selbständig, die Melonen hinterher */
class Melonen extends Szene {
  static id = 'melonen'; static titel = 'Melonen auf Abwegen'; static text = 'Dem Händler ist ein Rad abgegangen. Lauf in die Melonen hinein, dann hast du sie.'; static dauer = 34; static icon = 'ball';
  start(s) {
    const o = this.E.stelle(s, 15, 32, { lang: 34, klassen: [5, 4, 9, 8, 3], frei: 1.2 }); if (!o) return false; const { netz, rnd } = this.p, e = o.e, q = along(e, s.x, s.z); this.e = e; this.dir = q.s > o.s ? 1 : -1; if ((this.dir > 0 ? e.len - o.s : o.s) < 22) this.dir *= -1; this.h = o.h + (this.dir > 0 ? 0 : PI); this.wagen = { x: o.x, y: o.y, z: o.z }; const fx = -Math.sin(this.h), fz = -Math.cos(this.h);
    this.mann = this.mensch({ outfit: 'bauer', female: false, age: 54, hat: 'stroh', color: '#3f7d4d', seed: 611, x: o.x - fx * 1.7, z: o.z - fz * 1.7, h: this.h }); this.mann.sage('Halt! Haltet die Melonen!', 3); this.mann.spiel('wave');
    this.kugeln = []; for (let i = 0; i < 7; i++) { const rad = i === 0, b = new Ball(this.ctx.world, { x: o.x + fx * (.6 + i * .14) + (rnd() - .5) * .4, y: o.y + .75 + rnd() * .3, z: o.z + fz * (.6 + i * .14) + (rnd() - .5) * .4, r: rad ? .22 : .17, bounce: .38, roll: .05, vx: fx * (1.6 + rnd() * 1.6), vz: fz * (1.6 + rnd() * 1.6), vy: 1 + rnd() }); this.kugeln.push({ b, rad, q: new THREE.Quaternion(), w: rnd() * TAU, off: netz.spuren(e).fest ? o.off : (rnd() - .5) * Math.min(5, e.w * .7), v: rad ? 3.6 : 2 + rnd() * 1.3, da: 0 }); } this.n = 0; this.weg = 0; this.ton('crash', o, .25, 1.6); return true;
  }
  update(dt) {
    const D = this.p.dinge, s = this.spieler, w = this.ctx.world, W = this.wagen; D.frei('karren', W.x, W.y - .02, W.z, 0, this.h + PI, .2); D.frei('karrenrad', W.x + Math.cos(this.h) * .33, W.y + .2, W.z - Math.sin(this.h) * .33, 0, this.h, 0); let noch = 0;
    for (const k of this.kugeln) {
      if (k.weg) { k.weg += dt; if (k.weg < .32) { const u = k.weg / .32; D.rollend(k.rad ? 'karrenrad' : 'melone', k.b.x + (s.x - k.b.x) * u, k.b.y + Math.sin(u * PI) * .7 + u * .9, k.b.z + (s.z - k.b.z) * u, k.q, 1 - u * .75); } continue; } if (k.matsch) continue; noch++; const b = k.b, q = along(this.e, b.x, b.z), rest = this.dir > 0 ? this.e.len - q.s : q.s;
      if (rest > 2.5 && this.t < 24) { this.p.netz.punkt(this.e, q.s + this.dir * 3, k.off + Math.sin(this.t * 1.3 + k.w) * .7, T); const d = Math.hypot(T.x - b.x, T.z - b.z) || 1, a = 1 - Math.exp(-2.2 * dt); b.vx += ((T.x - b.x) / d * k.v - b.vx) * a; b.vz += ((T.z - b.z) / d * k.v - b.vz) * a; } else { b.vx *= Math.exp(-1.2 * dt); b.vz *= Math.exp(-1.2 * dt); }
      if (b.step(dt) && Math.abs(b.vy) > .7) this.ton('ball', b, .25, .8); const v = Math.hypot(b.vx, b.vz); if (k.rad) k.q.setFromEuler(new THREE.Euler(0, Math.atan2(-b.vx, -b.vz), Math.sin(this.t * 5) * .12, 'YXZ')); else if (v > .01) k.q.premultiply(Q.setFromAxisAngle(X.set(b.vz / v, 0, -b.vx / v), v * dt / b.r)); D.rollend(k.rad ? 'karrenrad' : 'melone', b.x, b.y, b.z, k.q);
      const d = Math.hypot(b.x - s.x, b.z - s.z); if (!this.aus && d < .85 && Math.abs(b.y - s.y) < 1.5 && !this.ctx.player.vehicle) { k.weg = .001; this.n++; this.ton('pop', b, .8, .8 + this.n * .09); this.p.wirbel('stern', b, 5, null, { h: .3 }); this.greif(); continue; }
      for (const a of this.p.autos) if (a.v > 1.5 && Math.hypot(a.x - b.x, a.z - b.z) < 1.9) { if (!k.rad) { k.matsch = 1; this.ton('splat', b, .8); this.p.wirbel('melonenstueck', b, 7, null, { h: .1, v: 2.4, boden: w.height(b.x, b.z) + .04, d: 2.6, s: .8 }); } else b.vy = 4; break; }
      if (v > 1) for (const p of this.p.near(b.x, b.z, .75)) if (!p.fremd && !p.luft && !p.sitz && p.zustand !== 'schimpf') this.p.verhalten.springen(p, Math.cos(this.h) * (k.w > PI ? 1 : -1), -Math.sin(this.h) * (k.w > PI ? 1 : -1), 1.3, { w: 1, fx: 0, fz: 0, spieler: false, v0: null });
    }
    if (this.aus) return; const L = this.kugeln.filter((k) => !k.weg && !k.matsch), z = L.reduce((a, k) => { const d = weit(k.b, s); return d < a.d ? { d, k } : a; }, { d: 1e9 }).k; this.marke('m', z && { x: z.b.x, y: z.b.y + .55, z: z.b.z }, `Melonen ${this.n}/7`, 'ball', '#3f7d4d'); if (!this.mann.auftrag && this.t > 1.5 && this.mann.zustand === 'fremd' && z && weit(this.mann.pos, z.b) > 5 && weit(this.mann.pos, W) < 12) this.mann.auftrag = { x: z.b.x, z: z.b.z, v: 2.2, nah: 3 };
    if (!noch || this.t > this.constructor.dauer) { this.mann.spiel(this.n > 3 ? 'cheer' : 'shrug', { once: true }); this.mann.sage(this.n > 5 ? 'Alle beisammen! Du gehörst ins Tor!' : this.n ? 'Der Rest wird Bowle.' : 'Das wird die längste Bowle der Welt.', 3.4); this.fertig(this.n > 2, `${this.n} von 7 gerettet, das Rad zählt mit.`, this.n); }
  }
  raeumen() { const W = this.wagen, h = this.h, L = (this.kugeln ?? []).filter((k) => !k.weg && !k.matsch); if (W && this.t > 1) this.E.reste.push({ ...W, bis: this.p.zeit + 30, zeichne: (D) => { D.frei('karren', W.x, W.y - .02, W.z, 0, h + PI, .2); D.frei('karrenrad', W.x + Math.cos(h) * .33, W.y + .2, W.z - Math.sin(h) * .33, 0, h, 0); for (const k of L) D.rollend(k.rad ? 'karrenrad' : 'melone', k.b.x, k.b.y, k.b.z, k.q); } }); super.raeumen(); }
}

/** 2 – Ein Hund ist ausgebüxt. Wer rennt, spielt mit ihm; wer langsam kommt, kriegt ihn */
class Hund extends Szene {
  static id = 'hund'; static titel = 'Bruno ist weg'; static text = 'Bleib in seiner Nähe stehen, dann kommt er zu dir. Wer rennt, spielt nur mit.'; static dauer = 60; static icon = 'herz';
  start(s) {
    const o = this.E.stelle(s, 9, 20, { frei: .8 }), h = this.E.stelle(s, 16, 34, { frei: .6 }); if (!o || !h || weit(o, h) < 12) return false; this.frau = this.mensch({ outfit: 'alltag', female: true, age: 44, color: '#4a8f98', seed: 733, x: o.x, z: o.z, h: hin(o, h) }); this.frau.spiel('wave'); this.frau.sage('Bruno! Bruuuno! Nicht rennen, sonst denkt er, ihr spielt!', 4.6);
    this.d = { x: h.x, y: h.y, z: h.z, h: h.h, v: 0, f: 0 }; this.o = { ...HUNDE[4], s: 1.1 }; this.phase = 'frei'; this.kurs = h.h; this.takt = 0; this.mued = 0; this.pos = new THREE.Vector3(h.x, h.y, h.z); this.taste(this.pos, 1.9, 'Bruno an die Leine nehmen', () => this.fangen(), () => this.phase === 'frei' && !(this.scheu > 0)); this.ton('bark', h, .8); return true;
  }
  fangen() { this.phase = 'leine'; this.greif(); this.ton('bark', this.d, .7, 1.2); this.p.wirbel('herz', this.d, 5, ['#ff5a6a', '#ff8fa0'], { h: .7, g: -.05 }); }
  update(dt) {
    if (this.aus) return; const d = this.d, s = this.spieler, a = weit(d, s), D = this.p.dinge, z = this.p.zeit; let sitz = false;
    if (this.phase === 'frei') {
      this.takt -= dt; if (this.scheu > 0) this.scheu -= dt; if (!(this.scheu > 0) && (a < 9 && this.tempo > 4.8 || a < 4 && this.tempo > 2.6)) { this.scheu = 1.3; this.mued++; this.takt = 0; if (this.p.rnd() < .6) this.ton('bark', d, .7, 1.1); }
      if (this.takt <= 0) { this.takt = this.scheu > 0 ? .3 : 1.1 + this.p.rnd() * 1.6; const f = this.frau.pos; this.kurs = this.scheu > 0 ? this.flucht(d, s) : weit(d, f) > 30 ? hin(d, f) : this.flucht(d, { x: d.x + Math.sin(d.h) + (this.p.rnd() - .5) * 3, z: d.z + Math.cos(d.h) + (this.p.rnd() - .5) * 3 }); }
      const neu = a < 11 && !(this.scheu > 0) && this.tempo < 2.6; this.lauf(d, neu ? hin(d, s) : this.kurs + Math.sin(z * 2.3) * .35, neu ? (a > 1.5 ? 1.7 : 0) : this.scheu > 0 ? 6 - Math.min(2.4, this.mued * .5) : 2.3, dt); sitz = neu && d.v < .3; if (sitz && !this.sass) { this.sass = 1; this.ton('squeak', d, .3, 1.6); }
      this.marke('h', { x: d.x, y: d.y + 1, z: d.z }, 'Bruno', 'herz'); this.marke('f');
    } else {
      const P = this.ctx.player, zx = s.x + Math.sin(P.heading) * 1.1 + Math.cos(P.heading) * .5, zz = s.z + Math.cos(P.heading) * 1.1 - Math.sin(P.heading) * .5, l = Math.hypot(zx - d.x, zz - d.z); this.lauf(d, l > .25 ? hin(d, { x: zx, z: zz }) : P.heading, l > .35 ? Math.min(8.5, l * 3.2) : 0, dt, 10); if (l > 9) { d.x = zx; d.z = zz; } sitz = d.v < .1; D.leine(s.x + Math.cos(P.heading) * .25, s.y + .95, s.z - Math.sin(P.heading) * .25, d.x - Math.sin(d.h) * .25, d.y + .52, d.z - Math.cos(d.h) * .25, .14);
      this.marke('h'); this.marke('f', { x: this.frau.pos.x, y: this.frau.pos.y + 2.1, z: this.frau.pos.z }, 'Bruno abgeben', 'herz'); if (weit(this.frau.pos, d) < 3) { this.frau.spiel('cheer', {}); this.frau.sage('Bruno! Du bist ein ganz böser … ach, du bist ein ganz Lieber!', 4); this.p.wirbel('herz', d, 12, ['#ff5a6a', '#ff8fa0', '#ffd0d6'], { h: .8, g: -.05 }); this.zuhause(); return this.fertig(true, 'Bruno ist wieder zu Hause.', 4); }
    }
    this.pos.set(d.x, d.y, d.z); if (this.frau.zustand === 'fremd') this.frau.richte(d.x, d.z); D.hund(d.x, d.y, d.z, d.h, d.f * 7, Math.min(1.3, d.v / 1.6), this.o, z, sitz);
    if (this.t > this.constructor.dauer && this.phase === 'frei' || this.t > 100) { this.frau.spiel('laugh', {}); this.frau.sage('Ach, da kommt er ja. Von allein. Wie immer.', 3.6); this.zuhause(); this.fertig(false, 'Bruno ist von allein zurückgekommen. Nachtragend ist er nicht.'); }
  }
  /** der Hund geht ab jetzt mit der Besitzerin mit */
  zuhause() { const f = this.frau; f.dinge.hund = { ...this.o, x: this.d.x, z: this.d.z, y: this.d.y, h: this.d.h, f: 0, v: 0, seite: 1, sitz: 0 }; }
}

/** 3 – Taschendieb: einholen, Tasche zurückbringen */
class Dieb extends Szene {
  static id = 'dieb'; static titel = 'Haltet den Dieb'; static text = 'Hol ihn ein (Shift zum Rennen) und bring die Handtasche zurück.'; static dauer = 50; static icon = 'warnung';
  start(s) {
    const o = this.E.stelle(s, 8, 16, { frei: .6 }); if (!o) return false; const h = hin(o, { x: 2 * o.x - s.x, z: 2 * o.z - s.z }); this.oma = this.mensch({ outfit: 'oma', female: true, age: 78, color: '#8a5a8f', seed: 905, x: o.x, z: o.z, h }); const q = this.ctx.world.collideCircle(o.x - Math.sin(h) * 2, o.z - Math.cos(h) * 2, .35, o.y, 1.6, .45);
    this.er = this.mensch({ outfit: 'student', female: false, age: 26, color: '#2b2d33', hat: 'muetze', seed: 906, x: q.x, z: q.z, h, y: o.y + .5 }); this.er.fest = false; this.er.dinge.handtasche = '#c0392b'; this.er.schimpfText = 'Is ja gut! Da is eh nur Wolle drin!'; this.phase = 'flucht'; this.puste = 5; this.kurs = 0; this.oma.spiel('point'); this.oma.sage('Meine Handtasche! Da ist mein Kreuzworträtsel drin!', 4); this.er.sage('Schönen Tag noch!', 2); this.ton('gasp', o, .7); return true;
  }
  update(dt) {
    if (this.aus) return; const e = this.er, s = this.spieler, D = this.p.dinge, d = e.aktiv ? weit(e.pos, s) : 1e9;
    if (this.phase === 'flucht') {
      if (e.zustand === 'fremd') { if ((this.puste -= dt) < -1.6) { this.puste = 4 + this.p.rnd() * 3; } const v = this.puste < 0 ? 2.9 : 5.5; if ((this.kurs -= dt) <= 0 || !e.auftrag) { this.kurs = .4; const h = this.flucht({ x: e.pos.x, y: e.pos.y, z: e.pos.z, h: e.h }, s); this.ziel = { x: e.pos.x - Math.sin(h) * 7, z: e.pos.z - Math.cos(h) * 7 }; } e.auftrag = { ...this.ziel, v }; if (this.puste < 0 && !this.keuch) { this.keuch = 1; e.sage(aus(['Moment … Seitenstechen …', 'Können wir … kurz … Pause?', 'Ich hätte … Sport … machen sollen.']), 2); } else if (this.puste > 0) this.keuch = 0; }
      this.marke('d', { x: e.pos.x, y: e.pos.y + 2.1, z: e.pos.z }, 'Dieb', 'warnung', ROT);
      if (d < 1.15 && Math.abs(e.pos.y - s.y) < 1.6 || e.zustand === 'liegt' || e.zustand === 'flug') { this.phase = 'tasche'; this.hier = { x: e.pos.x, y: e.pos.y, z: e.pos.z }; e.dinge.handtasche = null; e.auftrag = null; const P = this.ctx.player; if (e.zustand === 'fremd') this.p.verhalten.umfallen(e, { v: 4, fx: -Math.sin(P.heading), fz: -Math.cos(P.heading), v0: null, spieler: false }, 0, 0); this.ctx.cam?.shake?.(.15); this.ton('success', s, .35, 1.2); this.hat = false; }
      else if (this.t > this.constructor.dauer || d > 85) { e.dinge.handtasche = null; this.oma.sage('Soll er doch. Da war nur Strickzeug drin. Und ein Käsebrot von gestern.', 4.6); return this.fertig(false, 'Der Dieb ist über alle Hügel. Die Beute: ein Käsebrot.'); }
    } else if (this.phase === 'tasche') {
      const h = this.hier; D.frei('handtasche', h.x, h.y + .16 + Math.abs(Math.sin(this.t * 3)) * .12, h.z, 0, this.t * 2, 0, '#c0392b', 1.1); this.marke('d', { x: h.x, y: h.y + .8, z: h.z }, 'Handtasche', 'stern'); if (weit(h, s) < 1.1 || (this.warte = (this.warte ?? 0) + dt) > 1.2 && weit(h, s) < 2) { this.phase = 'zurueck'; this.ton('pickup', s, .8); this.greif(); this.marke('d'); }
    } else {
      const P = this.ctx.player, o = this.oma.pos; if (!P.vehicle) D.frei('handtasche', s.x - Math.cos(P.heading) * .34, s.y + .78, s.z + Math.sin(P.heading) * .34, 0, P.heading + PI / 2, 0, '#c0392b'); this.marke('o', { x: o.x, y: o.y + 2, z: o.z }, 'Tasche zurückgeben', 'herz'); if (weit(o, s) < 2.2) { this.oma.dinge.handtasche = '#c0392b'; this.oma.spiel('cheer', {}); this.oma.sage('Ach, du bist ein Engel! Hier, fünf Euro. Und ein Bonbon. Von 1987.', 4.4); this.p.wirbel('herz', o, 10, ['#ff5a6a', '#ff8fa0'], { h: 1.2, g: -.05 }); return this.fertig(true, 'Handtasche zurück. Kreuzworträtsel gerettet.', 5); }
    }
    if (this.oma.zustand === 'fremd') { const z = this.phase === 'zurueck' ? s : e.pos; this.oma.richte(z.x, z.z); } if (this.t > 110) this.fertig(false, 'Die Oma ist schon mal einkaufen gegangen.');
  }
}

/** 4 – Zweitakter springt nicht an: anschieben */
class Panne extends Szene {
  static id = 'panne'; static titel = 'Er springt nicht an'; static text = 'Stell dich hinter den Wagen und lauf gegen das Heck.'; static dauer = 60; static icon = 'auto';
  static geht(E) { return !!E.p.ctx.vehicles?.types?.trabant; }
  start(s) {
    const o = this.E.stelle(s, 10, 32, { lang: 46, klassen: [3, 4, 2, 6], frei: 2.4, strasse: true }); if (!o) return false; const { ctx } = this, { netz } = this.p, e = o.e, dir = o.s < e.len / 2 ? 1 : -1; this.e = e; this.dir = dir; this.s = clamp(o.s, 6, e.len - 6); this.off = dir * (e.ow ? .4 : Math.max(.2, e.w / 4)); netz.punkt(e, this.s, this.off, T); const h = T.h + (dir > 0 ? 0 : PI); for (const v of ctx.vehicles.list) if (Math.hypot(v.pos.x - T.x, v.pos.z - T.z) < 7) return false;
    const v = this.v = ctx.vehicles.spawn('trabant', T.x, T.z, h, { temp: true, color: '#7fb0c4' }); if (!v) return false; v.enterable = false; v.kinematic = true; v.canSleep = false; this.weg = 0; this.tempoA = 0; this.h = h; this.fahrer = this.mensch({ outfit: 'opa', female: false, age: 71, hat: 'schieber', seed: 1201, x: T.x - Math.cos(h) * 1.25 - Math.sin(h) * .4, z: T.z + Math.sin(h) * 1.25 - Math.cos(h) * .4, h }); this.fahrer.spiel('hips'); this.fahrer.sage('Kannste mal schieben? Der will. Der kann bloß nicht.', 4); this.ton('starter', T, .7, .9); this.stotter = 6; this.heck = new THREE.Vector3(); return true;
  }
  update(dt) {
    if (this.aus) return; const v = this.v, s = this.spieler, { netz } = this.p, P = this.ctx.player, fx = -Math.sin(this.h), fz = -Math.cos(this.h), L = v.dims.l / 2; if (v.removed) return this.fertig(false, 'Der Wagen ist weg. Das ging jetzt schnell.'); if (this.phase === 'laeuft') return this.abfahrt(dt);
    const dx = s.x - v.pos.x, dz = s.z - v.pos.z, l = dx * fx + dz * fz, q = Math.abs(dx * fz - dz * fx), dran = !P.vehicle && l < -L + .1 && l > -L - 1.05 && q < .95, ziel = this.ctx.input?.axis ? Math.hypot(this.ctx.input.axis('x'), this.ctx.input.axis('y')) > .4 : this.tempo > .4, richtung = Math.cos(wrap(P.heading - this.h)) > .6, druck = dran && ziel && richtung;
    this.tempoA += ((druck ? 1.75 : 0) - this.tempoA) * Math.min(1, dt * (druck ? .9 : .7)); if (this.tempoA > .02) { const r = this.dir > 0 ? this.e.len - this.s : this.s; if (r > 3) { this.s += this.dir * this.tempoA * dt; this.weg += this.tempoA * dt; } netz.punkt(this.e, this.s, this.off, T); v.pos.x = T.x; v.pos.z = T.z; this.h = T.h + (this.dir > 0 ? 0 : PI); v.heading = this.h; v.pos.y += (this.ctx.world.ground(T.x, T.z, v.pos.y, .6).y - v.pos.y) * Math.min(1, dt * 10); }
    if (druck !== this.war) { this.war = druck; if (!druck) P.person?.play?.('idle'); } if (druck && P.person?.anim !== 'push') P.person?.play?.('push'); if (druck) { this.knarz = (this.knarz ?? 0) - dt; if (this.knarz < 0) { this.knarz = .9; this.ton('squeak', v.pos, .3, .5); this.p.staub({ x: s.x, y: s.y, z: s.z }, 2, .6); } }
    if ((this.stotter -= dt) < 0) { this.stotter = 5 + this.p.rnd() * 3; this.ton('starter', v.pos, .5, .85 + this.weg * .01); v.roll = 0; } const f = this.fahrer; if (f.zustand === 'fremd') { const zx = v.pos.x - Math.cos(this.h) * 1.25 + fx * .4, zz = v.pos.z + Math.sin(this.h) * 1.25 + fz * .4; if (Math.hypot(zx - f.pos.x, zz - f.pos.z) > .4) f.auftrag = { x: zx, z: zz, v: 1.9, nah: .25 }; else f.hz = this.h; if (this.weg > 8 && !this.halb) { this.halb = 1; f.sage('Er räuspert sich schon! Weiter, weiter!', 3); } }
    const M = 20; this.marke('a', { x: v.pos.x - fx * (L + .3), y: v.pos.y + (dran ? 2.4 : 1.5), z: v.pos.z - fz * (L + .3) }, dran ? `Schieben ${Math.min(100, Math.round(this.weg / M * 100))} %` : 'Hier schieben', 'auto');
    if (this.weg >= M) { this.phase = 'laeuft'; this.tf = 0; P.person?.play?.('idle'); this.marke('a'); this.ton('starter', v.pos, .8, 1.25); this.motor = this.ctx.audio?.engine?.('trabant'); f.sage('Er läuft! Zwei Takte, ein Wunder!', 2.4); f.auftrag = null; f.spiel('cheer', {}); } else if (this.t > 75 && !druck || this.t > 120) { f.sage('Lass gut sein. Ich ruf den Neffen. Der hat Zeit.', 3.6); this.fertig(false, 'Der Wagen steht. Er steht gern.'); }
  }
  abfahrt(dt) {
    const v = this.v, f = this.fahrer; this.tf += dt; if (this.p.rnd() < dt * 14) { const a = Math.sin(this.h), c = Math.cos(this.h), L = v.dims.l / 2; this.p.teilchen.push({ k: 'staub', x: v.pos.x + a * L, y: v.pos.y + .3, z: v.pos.z + c * L, vx: a * 1.2, vy: .5, vz: c * 1.2, t: 0, d: 1.2, s: 1.1, g: 0, farbe: '#aab6cc' }); } this.motor?.setPos?.(v.pos); this.motor?.setRpm?.(.3 + Math.sin(this.tf * 9) * .08); this.motor?.setVolume?.(.5);
    if (this.tf > 2.2 && f.aktiv && !this.drin) { this.drin = 1; this.leute = []; this.p.entlassen(f); this.motor?.stop?.(); this.motor = null; const ziel = this.ctx.world.roads.route(v.pos.x, v.pos.z, v.pos.x - Math.sin(this.h) * 260, v.pos.z - Math.cos(this.h) * 260, 'car') ?? []; v.kinematic = false; v.vel?.set(0, 0, 0); v.driver = 'npc'; v.driveTo?.(ziel.length > 1 ? ziel.slice(1) : [{ x: v.pos.x - Math.sin(this.h) * 40, z: v.pos.z - Math.cos(this.h) * 40 }], { speed: 8 }); this.bleibt = v; this.v = v; this.ton('horn_trabant', v.pos, .7); this.fertig(true, 'Er läuft. Bis zur nächsten Ampel.', 4); }
  }
  raeumen() { this.motor?.stop?.(); if (this.war) this.ctx.player.person?.play?.('idle'); const v = this.v; if (v && !v.removed) { if (this.bleibt) this.E.spaeter.push({ v, bis: this.p.zeit + 45 }); else if (weit(v.pos, this.spieler) > 60) this.ctx.vehicles.remove(v); else { v.kinematic = false; this.E.spaeter.push({ v, bis: this.p.zeit + 20 }); } } super.raeumen(); }
}

/** 5 – Straßenmusik: im Takt klatschen */
class Musiker extends Szene {
  static id = 'musiker'; static titel = 'Walzer am Straßenrand'; static text = 'Klatsch auf die Eins mit. Eins, zwei, drei, eins …'; static dauer = 38; static icon = 'note'; static trocken = true;
  start(s) {
    const o = this.E.stelle(s, 9, 24, { klassen: [5, 9, 8, 4], frei: 1.4, rand: true }); if (!o) return false; const h = o.h + (o.off > 0 ? PI / 2 : -PI / 2); this.o = o; this.h = h; this.er = this.mensch({ outfit: 'musiker', female: false, age: 58, hat: 'hut', seed: 1405, x: o.x, z: o.z, h, y: o.y + .4 }); this.er.fest = true; this.er.spiel('akkordeon', {}); this.er.sage('Ein Walzer für alle, die links und rechts unterscheiden!', 3.4); this.gaeste = []; this.n = 0; this.im = 0; this.pos = new THREE.Vector3(o.x, o.y, o.z); this.los(); this.ziel = 10;
    const fx = -Math.sin(h), fz = -Math.cos(h); let i = 0; for (const p of this.p.near(o.x, o.z, 30)) { if (this.gaeste.length >= 6) break; if (p.fremd || p.fuehrer || p.gruppe || p.partner || p.zustand !== 'geh' || p.dinge.rad || p.dinge.hund || p.eile || p.art === 'sport') continue; const a = (i++ - 2.5) * .42, r = 3.3 + i % 2 * .7, x = o.x + (fx * Math.cos(a) - fz * Math.sin(a)) * r, z = o.z + (fz * Math.cos(a) + fx * Math.sin(a)) * r; if (this.ctx.world.collideCircle(x, z, .4, o.y + .1, 1.5, .4).hit) continue; p.zustand = 'fremd'; p.auftrag = { x, z, v: 1.5, nah: .4, dann: (q) => { q.richte(o.x, o.z); q.da = 1; } }; p.da = 0; this.gaeste.push(p); }
    this.taste(this.pos, 8.5, () => `Klatschen (${this.n}/${this.ziel})`, () => this.klatsch()); return true;
  }
  los() { this.null = performance.now() + 50; this.musik?.stop?.(); this.musik = this.ton('peds-akkordeon', this.o, .9); this.runde = (this.runde ?? 0) + 1; }
  get takt() { return (performance.now() - this.null) / 1000 / (SCHLAG * 3); }
  klatsch() {
    const P = this.ctx.player, k = this.takt, f = (k - Math.round(k)) * SCHLAG * 3; P.person?.play?.('clap', { once: true, speed: 2 }); if (this.eins === Math.round(k)) return; this.eins = Math.round(k); this.ton('ball', this.spieler, .5, 2.6);
    if (Math.abs(f) < .2) { this.n++; this.im++; this.p.wirbel('note', this.spieler, 3, ['#ffb000', '#4a8f98', '#c8372d'], { h: 1.7, g: -.08 }); if (this.im === 4) this.er.sage('Der Mensch hat ja Ohren!', 2.2); } else { this.im = 0; this.er.sage(aus(f < 0 ? ['Zu früh! Das war noch die Drei.', 'Geduld! Der Takt läuft nicht weg.'] : ['Zu spät! Das ist schon die Zwei.', 'Fast! In einem anderen Lied.']), 1.8); }
  }
  update(dt) {
    const D = this.p.dinge, o = this.o, e = this.er, k = Math.floor(this.takt), u = this.takt - k, z = Math.sin(this.takt * TAU / 2) * .09, fx = -Math.sin(this.h), fz = -Math.cos(this.h); D.an(e.m, 'akkordeon', 0, 1.13, -.27, .1, 0, Math.sin(this.takt * PI) * .1, '#a02c2c', 1.05 + z * 2, 1, 1); D.frei('hut', o.x + fx * 1.1, o.y + .16, o.z + fz * 1.1, PI, 0, 0, '#3a322c'); if (k !== this.alt) { this.alt = k; this.p.wirbel('note', { x: o.x, y: o.y, z: o.z }, 2, ['#ffb000', '#ffffff', '#4a8f98'], { h: 1.6, g: -.07, d: 1.8 }); }
    if (this.aus) return; const puls = u < .18 || u > .86; this.marke('m', { x: o.x, y: o.y + 2.25 + (puls ? .16 : 0), z: o.z }, puls ? 'EINS!' : ['', 'zwei', 'drei'][Math.floor(u * 3)] || '…', 'note', puls ? GOLD : '#8f6d1c'); for (const p of this.gaeste) if (p.aktiv && p.zustand === 'fremd') { p.leer = 0; if (!p.da) continue; p.richte(o.x, o.z); if (p.anim !== 'clap' && !p.schirm && p.takt % 40 === 0) p.spiel(this.p.rnd() < .6 ? 'clap' : 'idle', {}); }
    if (this.takt * SCHLAG * 3 > WALZERLAENGE + .2) { if (this.runde < 2 && this.n < this.ziel) this.los(); else if (this.n < 3) return this.schluss(false); } if (this.n >= this.ziel) return this.schluss(true); if (weit(this.spieler, o) > 45 || this.t > this.constructor.dauer) this.schluss(this.n > 5);
  }
  schluss(ok) { if (this.aus) return; this.musik?.stop?.(); this.er.fest = false; this.er.spiel('bow', { once: true }); this.ton('applause', this.o, ok ? .7 : .3); for (const p of this.gaeste) if (p.aktiv && p.da) { p.spiel('clap', {}); } this.gaeste.find((p) => p.aktiv && p.da)?.sage(aus(APPLAUS), 2.6); this.er.sage(ok ? 'Halbe-halbe! Ohne dich hätt keiner gemerkt, dass es Musik war.' : 'Danke, danke. Morgen dann das andere Lied.', 3.6); this.fertig(ok, ok ? 'Taktgefühl bestätigt. Drei Euro aus dem Hut.' : 'Der Walzer ist aus. Der Hut ist noch offen.', 3); }
  raeumen() { this.musik?.stop?.(); for (const p of this.gaeste ?? []) if (p.aktiv && p.zustand === 'fremd' && !p.fremd) { p.auftrag = null; this.p.verhalten.beginne(p, 'gucken', 1.5 + this.p.rnd() * 3); } super.raeumen(); }
}

/** 6 – Hochzeitsfoto: auslösen, wenn keiner blinzelt */
class Hochzeit extends Szene {
  static id = 'hochzeit'; static titel = 'Hochzeitsfoto'; static text = 'Stell dich an die Marke und drück ab, wenn über allen ein Herz schwebt.'; static dauer = 60; static icon = 'foto'; static trocken = true;
  start(s) {
    const o = this.E.stelle(s, 10, 28, { platz: true, frei: 2.2 }); if (!o) return false; const h = hin(o, s), c = Math.cos(h), n = Math.sin(h), fx = -n, fz = -c; this.o = o; this.leuteD = [['braut', true, 29, -.42, '#fff'], ['anzug', false, 31, .42, '#24262b'], ['anzug', true, 54, -1.5, '#b05a7a'], ['opa', false, 74, 1.5, '#6b6f58']].map(([outfit, female, age, q, color], i) => { const p = this.mensch({ outfit, female, age, color: i ? color : undefined, seed: 1500 + i * 7, x: o.x + c * q, z: o.z - n * q, h, y: o.y + .4 }); p.gut = this.p.rnd() < .5; p.um = .4 + this.p.rnd() * 1.4; return p; });
    this.pos = new THREE.Vector3(o.x + fx * 4.4, o.y, o.z + fz * 4.4); this.h = h; this.foto = this.mensch({ outfit: 'student', female: false, age: 33, color: '#d8a13a', seed: 1561, x: this.pos.x + c * 1.4, z: this.pos.z - n * 1.4, h: h + PI, y: o.y + .4 }); this.foto.dinge.kamera = 1; this.foto.sage('Kannst du abdrücken? Ich blinzel immer mit.', 3.6); this.foto.spiel('point'); this.versuch = 0; this.taste(this.pos, 2.4, () => `Auslösen (Versuch ${this.versuch + 1} von 3)`, () => this.klick()); this.ton('churchbell', o, .4, 1.2); return true;
  }
  klick() {
    const L = this.leuteD, gut = L.filter((p) => p.gut && p.zustand === 'fremd').length, P = this.ctx.player, alle = gut === L.length; this.versuch++; P.person?.play?.('photo', { once: true, speed: 1.6 }); this.ton('shutter', this.spieler, 1); this.blitz = .16; if (alle || this.versuch >= 3) { for (const p of L) { p.spiel(p === L[0] ? 'cheer' : 'clap', {}); p.figur.face?.('froh', 6); p.fertig = 1; } if (alle) { this.p.wirbel('herz', this.o, 26, ['#ff5a6a', '#ffd0d6', '#ffffff'], { h: 2, v: 2.2, g: .1, d: 2.2 }); this.ton('applause', this.o, .5); L[1].sage(this.versuch === 1 ? 'Ein Versuch! Du kommst auf jede Hochzeit!' : 'Das ist es! Das kommt über das Sofa!', 3.6); this.fertig(true, this.versuch === 1 ? 'Perfektes Bild beim ersten Versuch.' : 'Alle Augen offen. Fast ein Wunder.', this.versuch === 1 ? 5 : 3); } else { L[0].sage('Egal. Das nehmen wir. Da sieht man uns, wie wir sind.', 4); this.fertig(false, `${gut} von 4 haben die Augen offen. Gerahmt wird es trotzdem.`, 1); } } else this.foto.sage(aus(gut === 3 ? ['Einer hat geblinzelt! Opa!', 'Fast! Nur einer guckt nach einem Schwan.'] : ['Das ist ein Bild vom Niesen. Noch mal!', 'Künstlerisch. Noch mal, bitte.']), 2.6);
  }
  update(dt) {
    const D = this.p.dinge, o = this.pos; for (const p of this.leuteD) { if (!p.aktiv) continue; if (!p.fertig && p.zustand === 'fremd') { p.hz = this.h; if ((p.um -= dt) <= 0) { p.gut = !p.gut; p.um = p.gut ? 1.5 + this.p.rnd() * 1.7 : .5 + this.p.rnd() * .8; if (p.gut) { p.stille(); p.figur.face?.('froh', 4); p.blick(this.p.spielerKopf); } else { p.spiel(aus(['scan', 'laugh', 'no', 'shrug', 'think', 'phone']), {}); p.figur.face?.(aus(['muede', 'staunen', 'traurig']), 3); p.blick(null); } } const h = p.groesse + .34 + Math.sin(this.t * 5 + p.phase) * .03, a = this.h + PI; if (p.gut) D.frei('herz', p.pos.x, p.pos.y + h, p.pos.z, 0, a, 0, '#ff5a6a', 1.5); else D.frei('rufzeichen', p.pos.x, p.pos.y + h - .1, p.pos.z, 0, a, 0, '#8f9398', .8); } } const b = this.leuteD[0]; if (b.aktiv) D.an(b.m, 'strauss', 0, 1.06, -.3, .3, 0, 0); if (this.blitz > 0) { this.blitz -= dt; const s = this.spieler, P = this.ctx.player; D.frei('blitz', s.x - Math.sin(P.heading) * .5, s.y + 1.6, s.z - Math.cos(P.heading) * .5, 0, P.heading, 0, null, 2.6); }
    if (this.aus) return; this.marke('h', weit(this.spieler, o) > 2.4 ? { x: o.x, y: o.y + 1.4, z: o.z } : null, 'Kamera', 'foto'); if (this.t > this.constructor.dauer) { this.foto.sage('Ich mach’s selbst. Mit Stativ. Dem vertrau ich.', 3); this.fertig(false, 'Das Brautpaar hat jetzt ein Bild vom Stativ.'); }
  }
}

/** 7 – Touristin sucht den Weg: in die richtige Richtung zeigen */
class Weg extends Szene {
  static id = 'weg'; static titel = 'Jemand fragt nach dem Weg'; static text = 'Schau in die richtige Richtung und zeig hin.'; static dauer = 50; static icon = 'weg';
  start(s) {
    const o = this.E.stelle(s, 11, 26, { frei: .5 }); if (!o) return false; const L = Object.entries(ORTE).filter(([k, q]) => !['thesentuer', 'elbe', 'piesteritz', 'hafen'].includes(k) && weit(q, s) > Math.max(70, q.r + 20) && weit(q, s) < 900); if (!L.length) return false; this.o = L[this.p.rnd() * L.length | 0][1]; const w = this.p.rnd() < .5;
    this.sie = this.mensch({ outfit: 'tourist', female: w, age: 48, seed: 1700 + (this.p.rnd() * 900 | 0), x: o.x, z: o.z, h: hin(o, s), y: o.y + .4 }); this.sie.sage('Entschuldigung! Hallo! Sie sehen aus, als wüssten Sie was!', 3.4); this.sie.spiel('wave'); this.pos = new THREE.Vector3(o.x, o.y, o.z); this.taste(this.pos, 4.5, () => `Dahin zeigen: ${this.o.zu}`, () => this.zeig(), () => this.fragt && !this.los); return true;
  }
  zeig() {
    const P = this.ctx.player, h = this.ctx.cam?.yaw ?? P.heading, s = this.spieler, f = Math.abs(wrap(h - hin(s, this.o))), d = weit(s, this.o), q = this.sie; this.los = 1; P.heading = h; P.person?.play?.('point', { once: true }); const gut = f < .48; q.blick(null); q.spiel(gut ? 'nod' : 'think', { once: true }); q.sage(gut ? aus(['Danke! Endlich jemand, der nicht „immer geradeaus“ sagt.', 'Danke! Auf dem Plan ist da nur ein Kaffeefleck.']) : aus(['Da lang? Da komm ich doch her. Na gut, ich vertrau Ihnen.', 'Sind Sie sicher? … Sie wirken sehr sicher.']), 3.8); const x = s.x - Math.sin(h) * 45, z = s.z - Math.cos(h) * 45, r = this.ctx.world.roads.route(q.pos.x, q.pos.z, x, z, 'foot') ?? [{ x, z }]; q.auftrag = { x: r[1]?.x ?? x, z: r[1]?.z ?? z, v: 1.5, nah: 1 }; this.fertig(gut, gut ? `Richtig, ${this.o.name}: ${this.p.weg(s, this.o)}.` : `Knapp daneben. ${this.o.name}: ${this.p.weg(s, this.o)}.`, 2);
  }
  update(dt) {
    if (this.aus) return; const q = this.sie, s = this.spieler, d = weit(q.pos, s); this.pos.set(q.pos.x, q.pos.y, q.pos.z); if (q.zustand === 'fremd' && !this.los) { if (d > 2.6) q.auftrag = { x: s.x, z: s.z, v: d > 7 ? 2 : 1.4, nah: 2.3 }; else { q.auftrag = null; q.richte(s.x, s.z); } q.blick(this.p.spielerKopf); if (d < 3.6 && !this.fragt) { this.fragt = 1; q.spiel('think', {}); q.sage(`Wo geht’s hier ${this.o.zu}? Zeigen reicht, ich kann mir keine Straßennamen merken.`, 5); this.ton('notify', q.pos, .3); } } this.marke('w', { x: q.pos.x, y: q.pos.y + 2.1, z: q.pos.z }, this.fragt ? `Wo ist: ${this.o.name}?` : 'Jemand sucht den Weg', 'weg');
    if (this.t > this.constructor.dauer || d > 60) { q.sage('Dann frag ich eben den Schwan.', 3); this.fertig(false, 'Da hat jemand jetzt einen anderen Plan. Oder gar keinen.'); }
  }
}

/** 8 – Martin hat eine Brötchentüte. Papier! */
class Martin extends Szene {
  static id = 'martin'; static titel = 'Martin hat eine Tüte'; static text = 'Der Schwan klaut Papier. Dreimal am Bürzel zupfen, dann lässt er los.'; static dauer = 45; static icon = 'schwan';
  start(s) {
    const o = this.E.stelle(s, 11, 24, { frei: .8 }); if (!o) return false; const h = hin(s, o); this.wer = this.mensch({ outfit: 'alltag', female: this.p.rnd() < .5, age: 36, seed: 1801, x: o.x, z: o.z, h: hin(o, s), y: o.y + .4 }); this.wer.spiel('point'); this.wer.sage('Der Schwan! Meine Brötchen! Und der Bon!', 3.6); this.m = { x: o.x - Math.sin(h + 1) * 1.6, y: o.y, z: o.z - Math.cos(h + 1) * 1.6, h: h + 1, v: 0, f: 0 }; this.zupf = 0; this.w = .4; this.kurs = h; this.takt = 0; this.sprint = .8; this.tuete = true; this.ton('hiss', o, .9); return true;
  }
  update(dt) {
    if (this.aus) return; const m = this.m, s = this.spieler, D = this.p.dinge, d = weit(m, s), z = this.p.zeit; this.takt -= dt; this.sprint = Math.max(0, this.sprint - dt); this.sperre = Math.max(0, (this.sperre ?? 0) - dt);
    if (this.ab) { this.ab += dt; m.y += (1.2 + this.ab * 1.8) * dt; m.x -= Math.sin(m.h) * (4 + this.ab * 3) * dt; m.z -= Math.cos(m.h) * (4 + this.ab * 3) * dt; D.schwan(m.x, m.y, m.z, m.h, 0, 1, .7, this.tuete, z); if (this.liegt) this.tuete2(); if (this.ab > (this.liegt && !this.hab ? 14 : 3.4)) this.fertig(!!this.hab, this.hab ? 'Tüte gerettet. Zwei Brötchen sind für dich.' : this.liegt ? 'Die Tüte bleibt liegen. Die Spatzen danken.' : 'Martin 1, Wittenberg 0.', 3); return; }
    if (this.takt <= 0) { this.takt = .28; this.kurs = this.flucht(m, s); } const v = this.sprint > 0 ? 7.6 : d < 14 ? 4.7 : 1.6; this.lauf(m, this.kurs + Math.sin(z * 3.1) * .3, v, dt); this.w += ((this.sprint > 0 ? 1 : .12) - this.w) * Math.min(1, dt * 7); D.schwan(m.x, m.y, m.z, m.h, m.f * 6.5, this.w, .25 + Math.sin(m.f * 6.5) * .3, this.tuete, z); this.marke('s', { x: m.x, y: m.y + 1.5, z: m.z }, this.zupf ? `Zupfen ${this.zupf}/3` : 'Martin', 'schwan');
    if (d < 1.15 && !this.sperre && !this.ctx.player.vehicle) { this.zupf++; this.sperre = .9; this.sprint = 1; this.takt = 0; this.ton('hiss', m, .9, 1.1); this.ton('flap', m, .7); this.p.wirbel('staub', m, 7, '#ffffff', { h: .6, v: 1.6, g: 0, d: .9 }); this.greif(); if (this.zupf >= 3) { this.tuete = false; this.liegt = { x: m.x, y: m.y, z: m.z }; this.abflug(); this.ton('success', s, .35, 1.3); } }
    if (this.wer.zustand === 'fremd') this.wer.richte(m.x, m.z); if (this.t > this.constructor.dauer || d > 75) { this.wer.sage('Lass ihn. Der sammelt. Frag nicht, was.', 3.4); this.abflug(); }
  }
  tuete2() { const l = this.liegt; if (this.hab) return; this.p.dinge.frei('papiertuete', l.x, l.y + .16 + Math.abs(Math.sin(this.t * 3)) * .1, l.z, 0, this.t * 2, 0, null, 1.2); this.marke('s', { x: l.x, y: l.y + .8, z: l.z }, 'Brötchentüte', 'stern'); if (weit(l, this.spieler) < 1.2) { this.hab = true; this.ton('pickup', this.spieler, .8); this.marke('s'); this.wer.spiel('cheer', {}); this.wer.sage('Behalt zwei! Der Bon war eh vom letzten Jahr.', 3.4); } }
  abflug() { this.ab = .001; this.marke('s'); this.ton('flap', this.m, .9); }
}

export const ARTEN = [Melonen, Hund, Dieb, Panne, Musiker, Hochzeit, Weg, Martin];

export class Ereignisse {
  constructor(peds) { this.p = peds; this.aktiv = null; this.naechstes = 75 + Math.random() * 60; this.letzte = []; this.spaeter = []; this.abgang = []; this.reste = []; const { bus } = peds.ctx; for (const e of ['minigame:start', 'story:start', 'save:reset']) bus.on(e, () => this.abbruch()); bus.on('player:teleport', () => { if (this.aktiv && weit(this.aktiv.ort ?? peds.ctx.player.pos, peds.ctx.player.pos) > 120) this.abbruch(); }); }
  get arten() { return ARTEN.map((a) => a.id); }
  /** freie Stelle auf einem Gehweg/Platz in der Nähe, möglichst vor dem Spieler: {e, s, off, x, y, z, h} */
  stelle(s, min, max, o = {}) {
    const { netz, rnd, ctx } = this.p, w = ctx.world, yaw = ctx.cam?.yaw ?? ctx.player.heading; let K = netz.kanten(s.x, s.z, max + 6).filter((e) => (!o.klassen || o.klassen.includes(e.c)) && (!o.lang || e.len >= o.lang) && (!o.strasse || netz.auto(e) && !e.br && !e.tu)); if (o.platz) { const b = K.filter((e) => e.c === 5 || e.c === 4 || e.w > 5 && e.c > 3); if (b.length) K = b; } if (!K.length) return null; if (o.klassen) K.sort((a, b) => o.klassen.indexOf(a.c) - o.klassen.indexOf(b.c)); const G = K.reduce((a, e) => a + Math.min(e.len, 60), 0);
    for (let i = 0; i < 70; i++) { let e = K[0]; let r = rnd() * G; for (const q of K) if ((r -= Math.min(q.len, 60)) <= 0) { e = q; break; } const S = 1 + rnd() * Math.max(0, e.len - 2), off = o.strasse ? 0 : o.rand && !netz.spuren(e).fest ? (rnd() < .5 ? 1 : -1) * netz.spuren(e).max : netz.versatz(e, 1, rnd); netz.punkt(e, S, off, T); const { x, z, h } = T, d = Math.hypot(x - s.x, z - s.z); if (d < min || d > max || this.p.gesperrt(x, z) || Math.hypot(x - 112, z + 6) < 28) continue; if (i < 40 && Math.cos(hin(s, T) - yaw) < .35) continue;
      const g = w.ground(x, z, (T.y ?? s.y) + .6, .6); if (g.kind === 'building' || Math.abs(g.y - s.y) > 4 || w.waterDepth(x, z) > .02 || w.collideCircle(x, z, o.frei ?? .5, g.y + .05, 1.6, .45).hit) continue; if (i < 45) { const l = Math.hypot(x - s.x, z - s.z), r = w.raycast({ x: s.x, y: s.y + 1.3, z: s.z }, { x: (x - s.x) / l, y: (g.y - s.y) / l, z: (z - s.z) / l }, l - .8); if (r) continue; } return { e, s: S, off, x, z, h, y: g.y }; } return null;
  }
  darf(A) { const c = this.p.ctx, h = c.sky?.hour ?? 14; if (A === Melonen && c.edition?.winter) return false; if (A.trocken && (this.p.nass || h < 8 || h > 21.5)) return false; if ((A === Panne || A === Weg || A === Melonen || A === Dieb) && (h < 6.5 || h > 22)) return false; return !A.geht || A.geht(this); }
  /** Ereignis starten (id oder zufällig) */
  start(id) {
    if (this.aktiv) return false; const s = this.p.ctx.player.pos, L = id ? ARTEN.filter((a) => a.id === id) : ARTEN.filter((a) => this.darf(a) && !this.letzte.includes(a.id)).sort(() => this.p.rnd() - .5);
    for (const A of L) { const e = new A(this); let ok = false; try { ok = e.start(s); } catch (f) { console.error('[ereignis]', A.id, f); } if (!ok) { e.raeumen(); continue; } this.aktiv = e; e.ort = { x: s.x, z: s.z }; this.letzte = [...this.letzte, A.id].slice(-4); const { ui, audio, bus } = this.p.ctx; audio?.play?.('notify', { vol: .6 }); audio?.play?.('chime', { vol: .4 }); ui.toast?.(`${A.titel}! ${A.text}`, { icon: A.icon, ms: 6500 }); bus.emit('ereignis:start', { id: A.id, titel: A.titel }); return true; } return false;
  }
  vorbei(e, ok, text, geld) {
    const { ui, audio, bus, save } = this.p.ctx, id = e.constructor.id; if (geld && ok || geld && ok === false && geld <= 1) { save.addMoney(geld, e.constructor.titel); audio?.play?.('coin', { vol: .7 }); } if (ok) { audio?.play?.('success', { vol: .6 }); const z = { ...save.get('ereignisse', {}) }; z[id] = (z[id] ?? 0) + 1; save.set('ereignisse', z); } ui.toast?.(text + (ok && geld ? ` +${geld} €` : ''), { icon: ok ? 'haken' : e.constructor.icon, ms: 4600 }); this.aktiv = null; for (const f of e.auf) f(); e.auf.length = 0; for (const k of e.marken) ui.marker?.(k, null); e.marken.clear(); this.abgang.push({ e, bis: this.p.zeit + 4.5 }); this.naechstes = 120 + this.p.rnd() * 120; bus.emit('ereignis:end', { id, ok: !!ok });
  }
  abbruch() { const e = this.aktiv; if (!e) return; this.aktiv = null; e.raeumen(); this.naechstes = 60 + this.p.rnd() * 60; this.p.ctx.bus.emit('ereignis:end', { id: e.constructor.id, ok: null }); }
  get ruhig() { const c = this.p.ctx, P = c.player; return !!(c.minigames?.active || c.story?.active || c.jobs?.active || c.ui?.isOpen?.() || c.cam?.photo || P.locked || P.mode !== 'foot' || P.vehicle || P.platform); }
  update(dt) {
    for (let i = this.spaeter.length - 1; i >= 0; i--) { const q = this.spaeter[i]; if (this.p.zeit > q.bis && (q.v.removed || weit(q.v.pos, this.p.spielerPunkt()) > 45)) { this.p.ctx.vehicles.remove(q.v); this.spaeter.splice(i, 1); } }
    for (let i = this.abgang.length - 1; i >= 0; i--) { const q = this.abgang[i]; if (this.p.zeit > q.bis) { this.abgang.splice(i, 1); q.e.raeumen(); } else { q.e.t += dt; q.e.update(dt); } } // Nachspiel: Verbeugung, Jubel, Abflug
    for (let i = this.reste.length - 1; i >= 0; i--) { const q = this.reste[i]; if (weit(q, this.p.spielerPunkt()) > 70 || this.p.zeit > q.bis && this.p.sicht(q.x, q.y + .5, q.z)) this.reste.splice(i, 1); else q.zeichne(this.p.dinge); }
    const e = this.aktiv; if (e) { if (e.leute.some((p) => (!p.aktiv || p.figur.flach) && !e.drin)) return this.abbruch(); if (this.p.ctx.minigames?.active) return this.abbruch(); e.t += dt; try { e.update(dt); } catch (f) { console.error('[ereignis]', e.constructor.id, f); this.abbruch(); } return; }
    if (this.p.ctx.playing === false || this.ruhig || this.p.offen) return; if ((this.naechstes -= dt) < 0) { if (this.p.netz.zone(this.p.ctx.player.pos.x, this.p.ctx.player.pos.z) === 'elbe' || !this.start()) this.naechstes = 12; }
  }
}
