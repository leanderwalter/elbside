// Was ein Passant tut: dem Weg folgen, Straße queren, Schaufenster gucken, sitzen, knipsen, plaudern, zur Seite springen, umfallen, schimpfen, vor Schüssen wegrennen, getroffen liegen bleiben.
import { along } from '../world/world.js';
import { AUSWEICHEN, SCHIMPFEN, SCHAUFENSTER, FOTO, PLAUSCH, aus } from './dialoge.js';
import { wrap, clamp, TAU, PI } from './peds-netz.js';
const T = { x: 0, z: 0, y: 0, h: 0 };

export class Verhalten {
  constructor(peds) { this.p = peds; }

  // --- Weg ---
  /** Ped auf eine Kante setzen */
  aufKante(p, e, s, dir, off) { const { netz, rnd } = this.p; p.kante = e; p.dir = dir; p.off = off ?? netz.versatz(e, dir, rnd); p.via = null; p.naechste = null; p.platz = null; p.zustand = 'geh'; return netz.punkt(e, s, p.off, T); }
  /** nach einer Beschäftigung zurück auf den nächsten Weg */
  zurueck(p) { const n = this.p.ctx.world.roads.nearest(p.pos.x, p.pos.z, 60, (e) => this.p.netz.dichte(e) > 0); p.zustand = 'geh'; p.t = 0; p.stille(); p.blick(null); if (p.platz) { p.ziel = this.platzPunkt(p.platz); return; } if (!n) return; if (p.kante !== n.edge) { p.kante = n.edge; p.dir = this.p.rnd() < .5 ? 1 : -1; } p.off = this.p.netz.versatz(n.edge, p.dir, this.p.rnd); p.via = null; p.naechste = null; }
  platzPunkt(b) { const r = this.p.rnd; for (let i = 0; i < 6; i++) { const a = r() * TAU, k = Math.sqrt(r()), u = Math.cos(a) * b.a * k, v = Math.sin(a) * b.b * k, c = Math.cos(b.rot), s = Math.sin(b.rot), x = b.x + u * c + v * s, z = b.z - u * s + v * c, y = this.p.ctx.world.height(x, z), q = this.p.ctx.world.collideCircle(x, z, .5, y + .1, 1.6, .5); if (!q.hit && !this.p.kram(x, z, .35, y)) return { x, z }; } return { x: b.x, z: b.z }; }

  geh(p, dt, sicht) {
    const { netz, rnd } = this.p, r = p.eile ? p.tempo * 1.35 : p.tempo; let x, z, v = r;
    if (p.fuehrer) return this.folgen(p, dt);
    if (p.platz) { const d = Math.hypot(p.ziel.x - p.pos.x, p.ziel.z - p.pos.z); if (d < .7) return this.angekommen(p); x = p.ziel.x; z = p.ziel.z; }
    else if (p.via) { x = p.via.x; z = p.via.z; if (Math.hypot(x - p.pos.x, z - p.pos.z) < .8) p.via = null; }
    else if (p.kante) {
      const e = p.kante, q = along(e, p.pos.x, p.pos.z), rest = p.dir > 0 ? e.len - q.s : q.s; p.s = q.s;
      if (rest < Math.min(e.len * .45, netz.auto(e) ? 1 : 1.3) + .4) { if (!this.weiter(p)) { p.dir *= -1; p.off = netz.versatz(e, p.dir, rnd); } return; }
      const nah = p.dinge.rad ? 4 : 2.2; for (p.weit = Math.max(nah, (p.weit ?? 0) - dt); ; p.weit += 2.5) { netz.punkt(e, q.s + p.dir * p.weit, p.off, T); if (Math.hypot(T.x - p.pos.x, T.z - p.pos.z) > .9) break; if (p.weit >= rest) { if (!this.weiter(p)) p.dir *= -1; return; } } // innen im Knick laufen die Zielpunkte ineinander: weiter vorausschauen, sonst tritt man dort auf der Stelle
      x = T.x; z = T.z; if (sicht < 2 && !p.partner) this.gelegenheit(p, dt);
    } else return this.zurueck(p);
    p.steuern(x, z, v, dt);
    // hängen geblieben? andere Spur, dann umdrehen
    if (p.alt && (p.pruef = (p.pruef ?? 0) + dt) > .45) { p.pruef = 0; const m = Math.hypot(p.pos.x - p.alt.x, p.pos.z - p.alt.z); p.alt.x = p.pos.x; p.alt.z = p.pos.z; if (m < .14) { p.steckt++; if (p.platz) p.ziel = this.platzPunkt(p.platz); else if (p.kante) { if (p.steckt % 3 === 2) { p.dir *= -1; p.via = null; } p.off = netz.spuren(p.kante).fest ? p.off * (.75 + rnd() * .2) : netz.versatz(p.kante, p.dir, rnd); p.via = p.via && p.steckt > 1 ? null : p.via; } if (p.steckt > 8) p.fort = true; } else p.steckt = 0; } p.alt ??= { x: p.pos.x, z: p.pos.z };
  }
  /** am Knoten: nächste Kante, vielleicht erst über die Straße */
  weiter(p) {
    const { netz, rnd } = this.p, e = p.kante, a = netz.weiter(e, p.dir, rnd, p.dinge.rad || p.dinge.kinderwagen || p.dinge.koffer ? 8 : 1); if (!a) return false;
    const n = p.dir > 0 ? e.b : e.a, f = a.e, s0 = Math.min(f.len * .5, Math.max(1.4, e.w / 2 + .8)), s = a.dir > 0 ? s0 : f.len - s0; netz.punkt(f, s, 0, T); const nah = (p.pos.x - T.x) * Math.cos(T.h) - (p.pos.z - T.z) * Math.sin(T.h); const off = netz.versatz(f, a.dir, rnd, netz.spuren(f).fest || Math.abs(nah) < f.w / 2 ? nah : null);
    netz.punkt(f, s, off, T); const q = f === e ? null : netz.quert(p.pos.x, p.pos.z, T.x, T.z, n); p.kante = f; p.dir = a.dir; p.off = off; p.via = { x: T.x, z: T.z };
    if (q && !p.fuehrer) { p.zustand = 'warte'; p.t = 0; p.quer = q; p.warten = .35 + rnd() * .5; } return true;
  }
  /** am Bordstein: erst gucken, dann gehen */
  warte(p, dt) {
    p.t += dt; const h = Math.atan2(-(p.via.x - p.pos.x), -(p.via.z - p.pos.z)); p.halten(dt, h); const k = p.kopfziel ??= new this.p.ctx.THREE.Vector3(), s = Math.sin(p.t * 2.4) > 0 ? 1 : -1, a = h + s * 1.15; k.set(p.pos.x - Math.sin(a) * 8, p.pos.y + 1.5, p.pos.z - Math.cos(a) * 8); p.blick(k);
    if (p.t > p.warten) { const frei = !this.p.autoKommt(p.quer.x, p.quer.z, p.quer.e.w, 2.6 + p.quer.e.w * .25, p.t > 7 ? .8 : 1); if (frei) { p.zustand = 'quer'; p.t = 0; p.blick(null); this.p.querend.add(p); if (p.t > 7) p.spiel('wave', { once: true }); } }
  }
  quer(p, dt) { p.t += dt; const d = p.steuern(p.via.x, p.via.z, Math.max(p.tempo * 1.3, 1.45), dt); if (d < .8 || p.t > 14) { p.via = null; p.zustand = 'geh'; p.t = 0; this.p.querend.delete(p); } }

  /** hinter jemandem her (Partner, Kind, Reisegruppe) */
  folgen(p, dt) {
    const f = p.fuehrer; if (!f.aktiv) { p.fuehrer = null; return this.zurueck(p); } const c = Math.cos(f.h), s = Math.sin(f.h), a = p.reihe ?? { q: .75, v: 0 }, x = f.pos.x + c * a.q + s * a.v, z = f.pos.z - s * a.q + c * a.v, d = Math.hypot(x - p.pos.x, z - p.pos.z), fs = Math.hypot(f.vx, f.vz);
    if (fs < .15 && d < .7) { p.halten(dt, f.zustand === 'steh' ? f.hz : null); if (f.zustand === 'steh' && f.beschaeftigung === 'plausch') return; } else p.steuern(x, z, clamp(d * 1.3, 0, Math.max(fs, .4) + 1.1), dt); if (d > 14 && f.zustand !== 'quer') p.steckt++; if (p.steckt > 200) { p.fuehrer = null; this.zurueck(p); }
  }

  // --- Beschäftigungen ---
  /** im Vorbeigehen: Schaufenster, Bank, Denkmal, Bekannte */
  gelegenheit(p, dt) {
    if ((p.pause = (p.pause ?? 4) - dt) > 0) return; p.pause = 1; const { rnd, orte } = this.p; if (p.dinge.rad || p.beladen || p.art === 'sport' || p.eile) return; const { x, z } = p.pos;
    for (const o of orte.nah(x, z, 7)) { if (o.besetzt && o.besetzt.aktiv) continue; const w = o.k === 'bank' ? (p.alter > 60 ? .5 : .2) * (this.p.nass ? 0 : 1) : o.k === 'blick' ? (p.art === 'tourist' ? .6 : .08) : .26; if (rnd() < w) return this.hin(p, o); }
    if (rnd() < .035 && !p.dinge.hund) return this.beginne(p, rnd() < .6 ? 'handy' : 'gucken', 3 + rnd() * 6);
    if (rnd() < .75) for (const q of this.p.list) if (q !== p && !q.fuehrer && !q.gruppe && q.zustand === 'geh' && !q.dinge.rad && !q.beladen && q.art !== 'sport' && q.kante && !q.partner && !p.partner && Math.abs(q.pos.x - x) < 4 && Math.abs(q.pos.z - z) < 4 && Math.cos(q.h - p.h) < .2 && rnd() < .3) return this.plausch(p, q);
  }
  hin(p, o) { o.besetzt = p; p.ort = o; p.zustand = 'hin'; p.t = 0; }
  hingehen(p, dt) { const o = p.ort; p.t += dt; const d = p.steuern(o.sx, o.sz, p.tempo * .9, dt); if (d < .35 || p.t > 4 && d < .8) { if (o.k === 'bank') this.setzen(p, o); else this.beginne(p, o.k === 'blick' ? 'foto' : 'fenster', o.k === 'blick' ? 5 + this.p.rnd() * 7 : 4 + this.p.rnd() * 7, o); } else if (p.t > 10) { o.besetzt = null; this.zurueck(p); } }
  beginne(p, was, dauer, o) {
    p.zustand = 'steh'; p.beschaeftigung = was; p.t = 0; p.dauer = dauer; p.ort = o ?? null; if (o) p.hz = o.h ?? p.hz;
    if (was === 'fenster') { p.spiel(this.p.rnd() < .5 && !p.schirm ? 'think' : p.grundhaltung()); if (this.p.rnd() < .5) p.spaeter = [1.6, () => p.sage(aus(SCHAUFENSTER))]; }
    else if (was === 'foto') { p.spiel('photo'); p.blitzt = 1.4 + this.p.rnd() * 1.5; if (this.p.rnd() < .45) p.spaeter = [.8, () => p.sage(aus(FOTO))]; }
    else if (was === 'handy') p.spiel('phone', { call: this.p.rnd() < .3 }); else if (was === 'gucken') p.spiel(p.dinge.becher ? 'drink' : p.dinge.baum || p.dinge.schlitten ? p.grundhaltung() : this.p.rnd() < .4 ? 'scan' : 'hips');
  }
  setzen(p, o) { p.zustand = 'steh'; p.beschaeftigung = 'bank'; p.t = 0; p.dauer = 14 + this.p.rnd() * 30; p.ort = o; p.sitz = o; p.pos.x = o.bx; p.pos.z = o.bz; p.hz = p.h = o.h; p.vx = p.vz = 0; p.spiel('sit', { seat: .45 }); }
  angekommen(p) { const r = this.p.rnd(), b = p.platz; p.t = 0; if (b.abgang?.() || r < .22) { p.platz = null; return this.zurueck(p); } if (r < .6 && b.blick && (p.art === 'tourist' || r < .34)) { const [x, z] = b.blick[this.p.rnd() * b.blick.length | 0]; this.beginne(p, p.art === 'tourist' ? 'foto' : 'gucken', 4 + this.p.rnd() * 6, { h: Math.atan2(-(x - p.pos.x), -(z - p.pos.z)) }); } else if (r < .75) this.beginne(p, 'handy', 4 + this.p.rnd() * 6); p.ziel = this.platzPunkt(b); }
  steh(p, dt) {
    p.t += dt; if (p.sitz) { p.vx = p.vz = 0; } else { p.halten(dt); if (this.p.imBild(p)) { if ((p.stoert = (p.stoert ?? 0) + dt) > .7) { p.stoert = 0; p.t = p.dauer + 1; } } else p.stoert = 0; } /* genau zwischen Kamera und Figur bleibt keiner stehen */ if (p.spaeter && (p.spaeter[0] -= dt) <= 0) { const f = p.spaeter[1]; p.spaeter = null; if (this.p.nahAmSpieler(p, 16)) f(); }
    if (p.beschaeftigung === 'foto' && (p.blitzt -= dt) < 0) { p.blitzt = 2.2 + this.p.rnd() * 3; p.blitz = .12; if (this.p.nahAmSpieler(p, 18)) this.p.ton('shutter', p, .5, 1); }
    if (p.beschaeftigung === 'plausch') return this.plaudern(p, dt); if (p.t > p.dauer) { if (p.ort?.besetzt === p) p.ort.besetzt = null; if (p.sitz) { p.sitz = null; const o = p.ort; if (o) { p.pos.x = o.sx; p.pos.z = o.sz; } } p.ort = null; this.zurueck(p); p.pause = 9; }
  }
  /** zwei bleiben stehen und reden */
  plausch(p, q, dauer = 40) { const s = aus(PLAUSCH); for (const [a, b] of [[p, q], [q, p]]) { a.zustand = 'steh'; a.beschaeftigung = 'plausch'; a.t = 0; a.dauer = dauer; a.gegen = b; a.richte(b.pos.x, b.pos.z); a.spiel(a.schirm ? a.grundhaltung() : 'talk'); } p.text = { s, i: 0, w: .6 }; q.text = null; }
  plaudern(p, dt) {
    const q = p.gegen; if (!q?.aktiv || q.beschaeftigung !== 'plausch' || q.zustand !== 'steh') { p.gegen = null; p.beschaeftigung = 'gucken'; return this.zurueck(p); } const d = Math.hypot(q.pos.x - p.pos.x, q.pos.z - p.pos.z); p.richte(q.pos.x, q.pos.z); if (d > 1.35) p.steuern(q.pos.x, q.pos.z, .6, dt); else if (d < .75) { p.vx -= (q.pos.x - p.pos.x) * dt * 3; p.vz -= (q.pos.z - p.pos.z) * dt * 3; }
    const x = p.text; if (x && (x.w -= dt) <= 0) { if (x.i < x.s.length) { const a = x.i % 2 ? q : p, l = x.s[x.i++]; x.w = 1.5 + l.length * .055; if (this.p.nahAmSpieler(p, 15)) { a.sage(l, x.w + .3); a.spiel(a.schirm ? a.grundhaltung() : 'talk'); const b = a === p ? q : p; if (!b.schirm) b.spiel(this.p.rnd() < .5 ? 'arms' : 'hips'); } } else if (x.i === x.s.length) { x.i++; x.w = 5 + this.p.rnd() * 14; if (this.p.nahAmSpieler(p, 15) && !p.schirm) (this.p.rnd() < .5 ? p : q).spiel('laugh', { once: true }); } else { x.s = aus(PLAUSCH); x.i = 0; x.w = .5; } }
    if (p.t > p.dauer) { p.gegen = null; q.gegen = null; for (const a of [p, q]) { a.pause = 14; if (a.fuehrer) { a.zustand = 'geh'; a.stille(); } else this.zurueck(a); } }
  }

  // --- Schreck ---
  /** Autos: rechtzeitig zur Seite, im letzten Moment springen, sonst umfallen */
  gefahr(p, autos, dt) {
    if (p.zustand === 'sprung' && p.luft && this.p.umfahren.imSprung(p, autos)) return true;
    if (p.luft || p.zustand === 'liegt' || p.zustand === 'flug' || p.fest) return false; let weich = false;
    for (const v of autos) {
      const dx = p.pos.x - v.x, dz = p.pos.z - v.z; if (dx * dx + dz * dz > v.r2 || Math.abs(p.pos.y - v.y) > 2.4) continue; const f = dx * v.fx + dz * v.fz, q = dx * v.fz * -1 + dz * v.fx, b = v.w / 2 + p.r, l = v.l / 2 + p.r, s = Math.abs(q), sg = q >= 0 ? 1 : -1, qx = -v.fz * sg, qz = v.fx * sg; // q = seitlich, (qx,qz) = weg von der Fahrspur
      if (Math.abs(f) < l && s < b) { // umgefahren wird man nur von vorn. An Seite und Heck läuft man höchstens dagegen: ein Schritt zurück, stehen bleiben, schimpfen
        const schnell = v.v > 3.2; if (schnell && f > 0 && (s < b * .62 || f > l - Math.max(.6, v.v * dt * 1.5))) { if (!this.p.umfahren.trifft(p, v, qx, qz)) this.umfallen(p, v, qx, qz); return true; } const heck = f < 0 && l + f < b - s, nx = heck ? -v.fx : qx, nz = heck ? -v.fz : qz, o = (heck ? l + f : b - s) + .02; p.pos.x += nx * o; p.pos.z += nz * o; if (schnell) this.abprallen(p, nx, nz); else { p.vx += nx; p.vz += nz; if (v.v < 1) { const g = (f >= 0 ? 1 : -1) * 1.7; p.ax = (p.ax ?? 0) + v.fx * g; p.az = (p.az ?? 0) + v.fz * g; } /* steht im Weg: am näheren Ende herum */ if (p.sagt <= 0 && v.spieler) p.sage(aus(AUSWEICHEN)); } weich = true; continue; }
      if (v.v > 1.2 && s < b + .6 && Math.abs(f) < l + .5) { const e = -(p.vx * qx + p.vz * qz); if (e > .1) { p.ax = (p.ax ?? 0) + qx * (1.2 + e * 1.5); p.az = (p.az ?? 0) + qz * (1.2 + e * 1.5); weich = true; } } // fährt gerade vorbei: nicht hineinlaufen
      if (f < 0 || v.v < 1.2 || p.traeumt && v.spieler && v.v > 4) continue; const t = (f - l) / v.v; if (v.spieler && t < 1.2 && s < b + .8 && this.p.umfahren.pennt(p, v)) continue; if (s < b + (v.spieler ? .55 : .12) && t < .72) { this.springen(p, qx, qz, b + 1.15 - s, v); return true; } if (s < b + (v.spieler ? .8 : .35) && t < (v.v > 6.5 ? 1.15 : 2.6)) { p.ax = (p.ax ?? 0) + qx * 1.5; p.az = (p.az ?? 0) + qz * 1.5; weich = true; if (p.zustand === 'steh' && !p.sitz && p.beschaeftigung !== 'plausch' && t < 1.8) { p.t = p.dauer; } if (v.spieler && t < 1.6) p.blick(v.kopf); }
    } return weich;
  }
  springen(p, qx, qz, weit, v) { // Wand im Weg: zur anderen Seite
    const w = this.p.ctx.world, c = w.collideCircle(p.pos.x + qx * weit, p.pos.z + qz * weit, .3, p.pos.y, 1.6, .5); let k = 1; if (Math.hypot(c.x - p.pos.x - qx * weit, c.z - p.pos.z - qz * weit) > weit * .75) { k = -1; weit = v.w + 2.2 - weit; } this.freigeben(p);
    const T0 = .42; p.vy = 3; p.luft = true; p.vx = qx * k * clamp(weit / T0, 2.4, 6.5) + v.fx * .6; p.vz = qz * k * clamp(weit / T0, 2.4, 6.5) + v.fz * .6; p.hz = Math.atan2(v.fx, v.fz); p.zustand = 'sprung'; p.t = 0; p.spiel('jump', { once: true }); p.sage(aus(AUSWEICHEN), 1.8); p.stimmung = 'sauer'; this.p.ton('whoosh', p, .4, 1.2); this.p.staub(p.pos, 4); this.p.ctx.bus.emit('ped:dodge', { ped: p, v: v.v0 }); if (v.spieler) this.p.zaehler.sprung++;
  }
  sprung(p, dt) { p.t += dt; if (!p.luft && p.t > .2) { if (!p.gelandet) { p.gelandet = 1; p.spiel('land', { once: true }); this.p.staub(p.pos, 5); this.p.ton('land', p, .4); } p.halten(dt); if (p.t > .95) { p.gelandet = 0; p.zustand = 'schimpf'; p.t = 0; p.dauer = 1.6; p.spiel(this.p.rnd() < .5 ? 'point' : 'angry'); } } }
  umfallen(p, v, qx, qz) {
    this.freigeben(p); const k = clamp(v.v, 3, 22); p.vx = v.fx * k * .55 + qx * 1.6; p.vz = v.fz * k * .55 + qz * 1.6; p.vy = 2.6 + k * .16; p.luft = true; p.zustand = 'flug'; p.t = 0; p.dreh = (this.p.rnd() < .5 ? -1 : 1) * (2.5 + k * .3); p.spiel('fall'); p.stumm(); this.p.ton('thud', p, .8, 1.1); this.p.ton('peds-uff', p, .8, p.stimme); this.p.staub(p.pos, 8); this.p.ctx.bus.emit('ped:hit', { ped: p, v: v.v0, speed: v.v, player: v.spieler }); if (v.spieler) { this.p.zaehler.sturz++; this.p.ctx.cam?.shake?.(.25); } p.verlust = { schirm: p.schirm };
  }
  abprallen(p, nx, nz) { p.vx = nx * 1.5; p.vz = nz * 1.5; if (!['geh', 'warte', 'quer', 'hin', 'steh'].includes(p.zustand) || p.sitz) return; this.freigeben(p); p.zustand = 'schimpf'; p.t = 0; p.dauer = 1.8; p.hz = Math.atan2(nx, nz); p.spiel('angry'); if (this.p.nahAmSpieler(p, 25)) p.sage(aus(AUSWEICHEN), 1.8); }
  flug(p, dt) { p.t += dt; const u = Math.min(1, p.t * 1.6); p.tiltX = Math.sin(u * PI) * .9 * Math.sign(p.dreh); p.h = p.hz = wrap(p.h + p.dreh * dt * .6); if (!p.luft && p.t > .15) { p.zustand = 'liegt'; p.t = 0; p.tiltX = 0; p.spiel('dead', { once: true, speed: 2.4 }); this.p.staub(p.pos, 10); this.p.ton('thud', p, .7, .9); } }
  liegt(p, dt) { p.t += dt; const k = Math.exp(-5 * dt); p.vx *= k; p.vz *= k; if (p.t > .7) p.sterne = 1; if (p.t > 2.1 && !p.auf) { p.auf = 1; p.spiel('kneel', {}); p.sage('Uff …', 1); } if (p.t > 2.9) { p.auf = 0; p.sterne = 0; p.zustand = 'schimpf'; p.t = 0; p.dauer = 3.4; const s = this.p.spielerPunkt(); if (s && this.p.nahAmSpieler(p, 30)) p.richte(s.x, s.z); p.spiel('angry'); p.sage(p.schimpfText ?? aus(SCHIMPFEN), 3.4); p.stimmung = 'sauer'; } }
  schimpf(p, dt) { p.t += dt; p.halten(dt); const s = this.p.spielerPunkt(); if (s && this.p.nahAmSpieler(p, 25)) { p.richte(s.x, s.z); p.blick(this.p.spielerKopf); if (p.t > 1.5 && p.anim === 'angry') p.spiel('point'); } if (p.t > p.dauer) { p.blick(null); if (p.fremd || p.rueck) { p.rueck = null; p.zustand = 'fremd'; p.stille(); } else if (p.fuehrer) { p.zustand = 'geh'; p.stille(); } else this.zurueck(p); } }

  // --- Schüsse (peds.js: alarm, faellt) ---
  /** weg von (x,z), so schnell die Beine tragen */
  fliehen(p, x, z) {
    const r = this.p.rnd, neu = p.zustand !== 'flieht'; if (neu) { const o = p.sitz && p.ort; this.freigeben(p); if (o) { p.pos.x = o.sx; p.pos.z = o.sz; } p.rueck = null; p.blick(null); p.stille(); p.figur.face?.('staunen', 5); p.hast = (p.dinge.rad ? 6.5 : p.typ === 'kind' ? 4 : p.alter > 65 ? 3 : 4.6) * (.9 + r() * .25); p.seite = r() < .5 ? 1 : -1; p.bieg = (r() - .5) * .7; p.zustand = 'flieht'; }
    if (neu || p.t > 1) { p.flucht = Math.atan2(p.pos.x - x, p.pos.z - z); p.t = 0; p.dauer = 6 + r() * 5; } p.von = { x, z };
  }
  flieht(p, dt) {
    p.t += dt; const w = this.p.ctx.world, a0 = p.flucht + p.bieg; if (p.gestossen || w.waterDepth(p.pos.x + Math.sin(a0) * 2, p.pos.z + Math.cos(a0) * 2) > .15) p.bieg += p.seite * dt * 5; else p.bieg *= Math.exp(-.25 * dt); if (Math.abs(p.bieg) > 2.8) { p.seite *= -1; p.bieg *= -.5; } // an der Wand entlang, nicht dagegen
    const a = p.flucht + p.bieg; p.steuern(p.pos.x + Math.sin(a) * 6, p.pos.z + Math.cos(a) * 6, p.hast * (p.t > p.dauer - 1.5 ? .6 : 1), dt); if (p.t > p.dauer || Math.hypot(p.pos.x - p.von.x, p.pos.z - p.von.z) > 75) { if (p.fuehrer?.aktiv && !p.fuehrer.tot) { p.zustand = 'geh'; p.t = 0; p.steckt = 0; } else { p.fuehrer = null; this.zurueck(p); } }
  }
  /** Treffer: auf der Fahrbahn taumelt er noch bis an den Rand, sonst sackt er gleich zusammen */
  getroffen(p, fx, fz) {
    const L = p.liegen, { world: w } = this.p.ctx, n = Math.hypot(fx, fz) || 1; L.fx = fx / n; L.fz = fz / n; L.hx = -L.fz; L.hz = L.fx; p.zustand = 'liegt'; p.schirm = false; const h = Math.atan2(L.fx, L.fz); if (Math.abs(wrap(h - p.h)) < 1.9) p.hz = h; else p.hz = p.h; // Gesicht zum Schuss: fällt nach hinten
    const q = w.roads.nearest(p.pos.x, p.pos.z, 9, (e) => e.c <= 4 && !e.tu), rand = q ? q.edge.w / 2 + 1.1 : 0; if (q && q.dist < rand - .3) { const d = q.dist > .3 ? q.dist : 1, nx = q.dist > .3 ? (p.pos.x - q.x) / d : Math.cos(q.heading), nz = q.dist > .3 ? (p.pos.z - q.z) / d : -Math.sin(q.heading); L.nx = nx; L.nz = nz; L.lauf = Math.min(1.5, (rand - q.dist) / 3.4); p.hz = Math.atan2(-nx, -nz); p.spiel('stumble', { once: true }); } else this.sacken(p);
    this.p.ton('peds-uff', p, .7, p.stimme);
  }
  sacken(p) {
    const L = p.liegen, w = this.p.ctx.world; L.faellt = .001; p.vx = L.fx * 1.3; p.vz = L.fz * 1.3; p.spiel('dead', { once: true, speed: 1.15 }); let h = p.hz; for (const a of [0, .6, -.6, 1.2, -1.2, 1.9, -1.9, PI]) { const b = p.hz + a, x = p.pos.x + Math.sin(b) * 1.35, z = p.pos.z + Math.cos(b) * 1.35; if (!w.collideCircle(x, z, .25, p.pos.y, 1, .3).hit) { h = b; break; } } p.hz = h; this.ablegen(p); // wo Platz zum Liegen ist
  }
  /** was er bei sich hatte, liegt daneben */
  ablegen(p) {
    const L = p.liegen, w = this.p.ctx.world, D = p.dinge, s = Math.sin(p.hz), c = Math.cos(p.hz), ab = (art, q, v, hoch, rx, ry, rz, farbe = null, g = 1) => { const x = p.pos.x + c * q + s * v, z = p.pos.z - s * q + c * v, y = w.ground(x, z, p.pos.y + .3, .5).y + this.p.belag(x, z); L.da.push([art, x, y + hoch, z, rx, p.hz + ry, rz, farbe, g]); };
    if (D.tuete) ab('tuete', -.95, .3, .46, 0, .4, 0, D.tuete); if (D.koffer) ab('koffer', -.8, .9, 0, 0, .7, 0, D.koffer); if (D.handtasche) ab('handtasche', .85, .5, .1, 0, 1.1, 0, D.handtasche); if (D.kamera) ab('kamera', .8, .2, .05, 0, .5, 0); if (D.paket) ab('paket', .2, -.75, .15, 0, .5, 0); if (D.geschenk) { ab('geschenk', .3, -.7, .13, 0, .4, 0, D.geschenk[0]); ab('geschenk', -.4, -.6, .09, 0, 1.2, 0, D.geschenk[1], .68); } if (D.baum) ab('tanne', 1.15, .3, .2, PI / 2, .2, 0, null, D.baum); if (D.rad) ab('rad', 1.25, .4, .09, 0, .15, PI / 2, D.rad);
  }
  liegenBleiben(p, dt) {
    const L = p.liegen, w = this.p.ctx.world; if (L.lauf > 0) { L.lauf -= dt; p.vx = L.nx * 3.4; p.vz = L.nz * 3.4; if (L.lauf <= 0 || p.gestossen && L.t > .3) { L.lauf = 0; this.sacken(p); } } else { const k = Math.exp(-3.4 * dt); p.vx *= k; p.vz *= k; if ((L.faellt += dt) > .45 && !L.auf) { L.auf = true; this.p.staub(p.pos, 6); this.p.ton('thud', p, .6, .95); } }
    p.schritt(dt, true); const s = Math.sin(p.h), c = Math.cos(p.h); p.mx = p.pos.x + s * (L.faellt ? .75 : 0); p.mz = p.pos.z + c * (L.faellt ? .75 : 0); if (L.faellt > .3) { const kopf = w.ground(p.pos.x + s * 1.4, p.pos.z + c * 1.4, p.pos.y + .5, .3).y + this.p.belag(p.pos.x + s * 1.4, p.pos.z + c * 1.4), t = -Math.atan(clamp((kopf - p.pos.y) / 1.4, -.6, .6)); p.tiltX += (t - p.tiltX) * (1 - Math.exp(-7 * dt)); } // liegt mit dem Hang
    p.o3.position.set(p.pos.x, p.pos.y, p.pos.z); p.o3.rotation.set(p.tiltX, p.h, 0, 'YXZ'); p.figur.setSpeed?.(L.lauf > 0 ? 3 : 0); p.figur.update?.(dt); if (L.faellt > 2.4) { L.ruht = true; p.vx = p.vz = p.v = 0; }
  }
  /** angefangene Beschäftigung sauber beenden */
  freigeben(p) { if (p.zustand === 'fremd') p.rueck = 'fremd'; if (p.ort?.besetzt === p) p.ort.besetzt = null; p.ort = null; p.sitz = null; p.spaeter = null; this.p.querend.delete(p); p.sterne = 0; p.auf = 0; p.gelandet = 0; if (p.gegen) { const q = p.gegen; p.gegen = null; if (q.zustand === 'steh') { q.dauer = 0; } } }

  // --- im Gespräch mit dem Spieler ---
  reden(p, dt) { p.t += dt; p.halten(dt); if (p.sitz) p.vx = p.vz = 0; const s = this.p.spielerPunkt(); if (s) { if (!p.sitz) p.richte(s.x, s.z); p.blick(this.p.spielerKopf); const d = Math.hypot(s.x - p.pos.x, s.z - p.pos.z); if (!p.offen && (p.t > p.dauer || d > 6)) { p.blick(null); if (p.danach) { p.zustand = p.danach; p.danach = null; p.stille(); } else if (p.sitz) { p.zustand = 'steh'; p.spiel('sit', { seat: .45 }); } else if (p.fuehrer) { p.zustand = 'geh'; p.stille(); } else this.zurueck(p); } } }

  // --- fremdgesteuert (Bewohner, Ereignisse, Gruppen) ---
  /** auftrag: { x, z, v, nah?, dann? } */
  fremd(p, dt) { const a = p.auftrag; if (!a) { p.halten(dt); if (!p.fremd && !p.gruppe && (p.leer = (p.leer ?? 0) + dt) > 4) { p.leer = 0; this.zurueck(p); } return; } p.leer = 0; let { x, z } = a;
    if (p.seit > 0) { p.seit -= dt; const dx = x - p.pos.x, dz = z - p.pos.z, l = Math.hypot(dx, dz) || 1; x = p.pos.x + (dx * .35 - dz * p.links) / l * 3; z = p.pos.z + (dz * .35 + dx * p.links) / l * 3; } // hängt fest: ein Stück seitlich, dann weiter
    if ((p.hak = (p.hak ?? 0) + dt) > .7) { p.hak = 0; const m = Math.hypot(p.pos.x - (p.hx ?? 1e9), p.pos.z - (p.hz0 ?? 1e9)); p.hx = p.pos.x; p.hz0 = p.pos.z; if (m < .16 && !(p.seit > 0)) { p.links = p.links === 1 ? -1 : 1; p.seit = .9 + this.p.rnd() * .7; } }
    const d = p.steuern(x, z, a.v ?? p.tempo, dt); if (d < (a.nah ?? .5) && !(p.seit > 0)) { p.auftrag = null; a.dann?.(p); } }

  lauf(p, dt, sicht) { switch (p.zustand) { case 'geh': return this.geh(p, dt, sicht); case 'warte': return this.warte(p, dt); case 'quer': return this.quer(p, dt); case 'hin': return this.hingehen(p, dt); case 'steh': return this.steh(p, dt); case 'reden': return this.reden(p, dt); case 'sprung': return this.sprung(p, dt); case 'flug': return this.flug(p, dt); case 'liegt': return this.liegt(p, dt); case 'schimpf': return this.schimpf(p, dt); case 'flieht': return this.flieht(p, dt); case 'fremd': return this.fremd(p, dt); } }
}
