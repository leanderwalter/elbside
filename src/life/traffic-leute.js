// Figuren rund ums Auto: Fahrer, die aussteigen und weggehen, Fahrgäste, Bolle zu Fuß. Einfache Wege, keine Wegsuche.
import { wrap } from './traffic-net.js';
export class Leute {
  constructor(ctx, verdeckt) { this.ctx = ctx; this.verdeckt = verdeckt; this.l = []; }
  /** { x, z, h, outfit, seed, text?, ziel?: {x,z}, v?, warten? (s bis zum Losgehen), weg? (s, danach verschwinden, sobald niemand hinsieht), an? (Ziel erreicht), weicht? (geht um Autos und Wände herum statt hindurch) } */
  add(o) {
    let p; try { p = this.ctx.people.make({ seed: o.seed ?? Math.random() * 9999 | 0, outfit: o.outfit ?? 'alltag', ...(o.wie ?? {}) }); } catch { return null; } if (!p) return null;
    const f = { v: 1.35, warten: 0, weg: 30, ...o, p, leute: true, polizist: o.outfit === 'polizei', pos: p.object3d.position, groesse: p.height ?? 1.75, t: 0, ht: o.h ?? 0, h: o.h ?? 0, y: o.y ?? this.ctx.world.ground(o.x, o.z, 1e9, 0).y, yt: 0, g: 0 }; f.y = f.yt = this.ctx.world.ground(o.x, o.z, (o.y ?? this.ctx.world.height(o.x, o.z)) + .6, .6).y; this.ctx.scene.add(p.object3d); this.l.push(f); if (o.text) p.say?.(o.text, 3.6); if (o.text) p.play?.('talk', { once: true }); this.stellen(f); return f;
  }
  stellen(f) { f.p.object3d.position.set(f.x, f.y, f.z); f.p.object3d.rotation.y = f.h; }
  gehe(f, ziel, an, v) { f.ziel = ziel; f.an = an; f.warten = 0; if (v) f.v = v; f.t0 = 0; }
  weg(f) { const i = this.l.indexOf(f); if (i >= 0) this.l.splice(i, 1); f.p.object3d.removeFromParent(); try { f.p.dispose?.(); } catch { /* egal */ } f.tot = true; }
  /** Erwachsene kann man treffen, auf dem Schulgelände niemanden */
  treffbar(f) { return f.p.age >= 16 && !/kind/.test(f.outfit ?? '') && !f.tot && !f.liegt && !this.ctx.peds?.schule?.(f.x, f.z); }
  /** getroffen (Schuss in Richtung fx, fz): kippt nach hinten um und bleibt liegen, bis der Spieler weit weg ist und nicht hinsieht */
  faellt(f, fx, fz) {
    if (!this.treffbar(f)) return false; const n = Math.hypot(fx, fz) || 1; Object.assign(f, { liegt: .001, ziel: null, an: null, fest: false, fx: fx / n * 1.5, fz: fz / n * 1.5, h0: Math.atan2(fx, fz) }); f.p.liegt = true; f.p.say?.(null); f.p.setSpeed?.(0); f.p.play?.('dead', { once: true, speed: 1.15 }); this.ctx.audio?.play?.('peds-uff', { pos: f.pos, vol: .7, rate: .9 }); return true;
  }
  liegen(f, dt) {
    if (f.schwebt) return f.schwebt(dt); /* fliegt gerade durch die Luft: player/krass/lib-schwerelos.js */ const w = this.ctx.world, c = this.ctx.player.pos; if (f.liegt < 2.6) { const k = Math.exp(-3.4 * dt), x = f.x + f.fx * dt, z = f.z + f.fz * dt; if (!w.collideCircle(x, z, .3, f.y + .1, 1, .4).hit) { f.x = x; f.z = z; } f.fx *= k; f.fz *= k; f.h += wrap(f.h0 - f.h) * Math.min(1, dt * 9); f.y = w.ground(f.x, f.z, f.y + .4, .45).y; if (f.liegt < .55 && f.liegt + dt >= .55) this.ctx.audio?.play?.('thud', { pos: f.pos, vol: .6 }); this.stellen(f); f.p.update?.(dt); }
    if ((f.liegt += dt) > 12 && Math.hypot(f.x - c.x, f.z - c.z) > 70 && this.verdeckt(f.x, f.y + .5, f.z, 60)) this.weg(f);
  }
  update(dt) {
    for (let i = this.l.length - 1; i >= 0; i--) { const f = this.l[i]; f.t += dt; if (f.liegt) { this.liegen(f, dt); continue; }
      if (f.ziel && f.t > f.warten) { const dx = f.ziel.x - f.x, dz = f.ziel.z - f.z, d = Math.hypot(dx, dz); if (d < (f.nah ?? .2) || (f.t0 = (f.t0 ?? 0) + dt) > 26) { f.ziel = null; f.p.setSpeed?.(0); const a = f.an; f.an = null; a?.(f); } else { let a = Math.atan2(-dx, -dz); if (f.weicht) { if ((f.ut = (f.ut ?? 0) - dt) < 0) { f.ut = .15; f.um = this.umweg(f, a, d); } a += f.um; } const s = f.um === null ? 0 : Math.min(d, f.v * dt); const nx = f.x - Math.sin(a) * s, nz = f.z - Math.cos(a) * s; if (!this.ctx.world.schwelle(f.x, f.z, nx, nz)) { f.x = nx; f.z = nz; } f.ht = a; f.p.setSpeed?.(s ? f.v : 0); } }
      f.h += wrap(f.ht - f.h) * Math.min(1, dt * 8); if ((f.g -= dt) < 0) { f.g = .12; f.yt = this.ctx.world.ground(f.x, f.z, f.y + .4, .45).y; } f.y += (f.yt - f.y) * Math.min(1, dt * 12); this.stellen(f); f.p.update?.(dt);
      if (!f.fest && f.t > f.weg && (this.verdeckt(f.x, f.y + 1, f.z, 25) || f.t > f.weg + 240)) this.weg(f); }
  }
  /** Wie weit muss er von der geraden Richtung a abbiegen, damit kein Auto und keine Wand im Weg ist? null = gerade kein Durchkommen. Bleibt auf der einmal gewählten Seite */
  umweg(f, a, d) {
    const V = this.ctx.vehicles, w = this.ctx.world, nah = (V?.list ?? []).filter((v) => v.dims && v.kind !== 'boat' && Math.abs(v.pos.x - f.x) < 9 && Math.abs(v.pos.z - f.z) < 9 && Math.abs(v.pos.y - f.y) < 2), jetzt = nah.map((v) => V.gap(v, f.x, f.z));
    const frei = (b) => { for (const r of [.4, .95]) { if (r > d + .4) break; const x = f.x - Math.sin(b) * r, z = f.z - Math.cos(b) * r; if (nah.some((v, i) => { const g = V.gap(v, x, z); return g < .32 && g <= jetzt[i]; }) || w.schwelle(f.x, f.z, x, z) || w.collideCircle(x, z, .2, f.y + .1, 1.5, .5).hit) return false; } return true; };
    if (frei(a)) { f.seite = 0; return 0; } for (const k of [.45, .9, 1.35, 1.8, 2.4]) for (const s of f.seite ? [f.seite] : [1, -1]) if (frei(a + k * s)) { f.seite = s; return k * s; } if (f.seite) f.seite *= -1; return null;
  }
  leeren() { for (const f of [...this.l]) this.weg(f); }
}
