// Dinge, die man benutzen kann. add({x,z,y?,r=2,label,key='use'|'talk',enabled?,action,prio?}) -> entfernen(). label darf eine Funktion sein.
import { t } from './i18n.js';
export default {
  id: 'interact',
  init(ctx) { this.ctx = ctx; this.items = new Set(); this.cur = {}; },
  add(it) { it.r ??= 2; it.key ??= 'use'; this.items.add(it); return () => this.items.delete(it); },
  update() {
    const { player, input, ui, minigames } = this.ctx, p = player?.pos; if (!p) return;
    for (const key of ['use', 'talk']) {
      let best = null, m = 1e9;
      if (player.mode === 'foot' && !player.locked && !minigames?.active && !ui.isOpen?.()) for (const it of this.items) { if (it.key !== key) continue; const o = it.object3d?.position ?? it, d = Math.hypot(o.x - p.x, o.z - p.z); if (d > it.r || it.y != null && Math.abs(it.y - p.y) > 2.5 || it.enabled && !it.enabled(this.ctx)) continue; const s = d - (it.prio ?? 0) * 10; if (s < m) { m = s; best = it; } }
      this.cur[key] = best; const l = best && (typeof best.label === 'function' ? best.label() : best.label);
      ui.prompt('interact:' + key, best ? { de: `[${t(input.label(key))}] ${t(l)}`, en: `[${t(input.label(key))}] ${t(l)}` } : null, { key, label: l });
      if (best && input.pressed(key)) { input.eat(key); best.action(this.ctx, best); }
    }
  },
};
