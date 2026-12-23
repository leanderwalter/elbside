// Figuren rund ums Auto: Fahrer, die aussteigen und weggehen, Fahrgäste, Bolle zu Fuß. Einfache Wege, keine Wegsuche.
import { wrap } from './traffic-net.js';
export class Leute {
  constructor(ctx, verdeckt) { this.ctx = ctx; this.verdeckt = verdeckt; this.l = []; }
  /** { x, z, h, outfit, seed, text?, ziel?: {x,z}, v?, warten? (s bis zum Losgehen), weg? (s, danach verschwinden, sobald niemand hinsieht), an? (Ziel erreicht) } */
  add(o) {
    let p; try { p = this.ctx.people.make({ seed: o.seed ?? Math.random() * 9999 | 0, outfit: o.outfit ?? 'alltag', ...(o.wie ?? {}) }); } catch { return null; } if (!p) return null;
    const f = { v: 1.35, warten: 0, weg: 30, ...o, p, t: 0, ht: o.h ?? 0, h: o.h ?? 0, y: o.y ?? this.ctx.world.ground(o.x, o.z, 1e9, 0).y, yt: 0, g: 0 }; f.y = f.yt = this.ctx.world.ground(o.x, o.z, (o.y ?? this.ctx.world.height(o.x, o.z)) + .6, .6).y; this.ctx.scene.add(p.object3d); this.l.push(f); if (o.text) p.say?.(o.text, 3.6); if (o.text) p.play?.('talk', { once: true }); this.stellen(f); return f;
  }
  stellen(f) { f.p.object3d.position.set(f.x, f.y, f.z); f.p.object3d.rotation.y = f.h; }
  gehe(f, ziel, an, v) { f.ziel = ziel; f.an = an; f.warten = 0; if (v) f.v = v; f.t0 = 0; }
  weg(f) { const i = this.l.indexOf(f); if (i >= 0) this.l.splice(i, 1); f.p.object3d.removeFromParent(); try { f.p.dispose?.(); } catch { /* egal */ } f.tot = true; }
  update(dt) {
    for (let i = this.l.length - 1; i >= 0; i--) { const f = this.l[i]; f.t += dt;
      if (f.ziel && f.t > f.warten) { const dx = f.ziel.x - f.x, dz = f.ziel.z - f.z, d = Math.hypot(dx, dz); if (d < (f.nah ?? .2) || (f.t0 = (f.t0 ?? 0) + dt) > 26) { f.ziel = null; f.p.setSpeed?.(0); const a = f.an; f.an = null; a?.(f); } else { const s = Math.min(d, f.v * dt); f.x += dx / d * s; f.z += dz / d * s; f.ht = Math.atan2(-dx, -dz); f.p.setSpeed?.(f.v); } }
      f.h += wrap(f.ht - f.h) * Math.min(1, dt * 8); if ((f.g -= dt) < 0) { f.g = .12; f.yt = this.ctx.world.ground(f.x, f.z, f.y + .4, .45).y; } f.y += (f.yt - f.y) * Math.min(1, dt * 12); this.stellen(f); f.p.update?.(dt);
      if (!f.fest && f.t > f.weg && (this.verdeckt(f.x, f.y + 1, f.z, 25) || f.t > f.weg + 60)) this.weg(f); }
  }
  leeren() { for (const f of [...this.l]) this.weg(f); }
}
