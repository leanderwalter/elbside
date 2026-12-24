// Dinge, die man benutzen kann. add({x,z,y?,r=2,label,key='use'|'talk',enabled?,action,prio?}) -> entfernen(). label darf eine Funktion sein.
// Steht ein freies Fahrzeug direkt neben der Figur, gehört F dem Aufsteigen. Das Angebot daneben (Spiel, Laden, Fahrplan) wandert dann auf E, solange dort nichts anderes liegt. Mit prio > 1 (Geschichte) behält ein Ding sein F.
import { t } from './i18n.js';
const HOCH = 9; // ohne y gilt ein Ding als am Boden: von Türmen und Dächern aus bietet es sich nicht an
export default {
  id: 'interact',
  init(ctx) {
    this.ctx = ctx; this.items = new Set(); this.cur = {};
    const voll = () => ctx.ui.toast?.({ de: 'Der Browser hat keinen Platz mehr für den Spielstand. Lösch ein paar Fotos im Telefon, sonst vergisst Wittenberg dich beim nächsten Mal.' }, { icon: 'warnung', ms: 9000 }); ctx.bus?.on?.('save:voll', voll);
    ctx.bus?.once?.('play', () => setTimeout(() => { const s = ctx.save?.taugt?.() ?? 'ok'; if (s === 'voll') voll(); else if (s === 'gesperrt') ctx.ui.toast?.({ de: 'Dieser Browser merkt sich nichts. Heute spielst du ohne Spielstand. Im privaten Fenster ist das normal.' }, { icon: 'warnung', ms: 9000 }); }, 2500)); // wer nichts speichern kann, soll es gleich wissen, nicht erst morgen
  },
  add(it) { it.r ??= 2; it.key ??= 'use'; this.items.add(it); return () => this.items.delete(it); },
  /** bestes Ding für eine Taste. Wirft eins, fällt nur dieses aus. */
  _best(key, p, oben) {
    let best = null, m = 1e9; for (const it of this.items) { if (it.key !== key || it.fehler > 300) continue; try {
      const o = it.object3d?.position ?? it, dx = o.x - p.x, dz = o.z - p.z, r = it.r; if (!(dx * dx + dz * dz <= r * r)) continue; const d = Math.sqrt(dx * dx + dz * dz); if ( (it.y != null ? Math.abs(it.y - p.y) > 2.5 : oben && !it.object3d) || it.enabled && !it.enabled(this.ctx)) continue; const s = d - (it.prio ?? 0) * 10; if (s < m) { m = s; best = it; }
    } catch (e) { this._pech(it, e); } } return best;
  },
  _pech(it, e) { it.fehler = (it.fehler ?? 0) + 1; if (it.fehler === 1) console.error('[interact]', it.label, e); },
  _text(it) { try { return typeof it.label === 'function' ? it.label() : it.label; } catch (e) { this._pech(it, e); return null; } },
  /** steht die Figur direkt an einem freien Fahrzeug? */
  _fahrzeug(p) { const { player, vehicles } = this.ctx, v = player.near; return !!v && !v.driver && v.enterable !== false && (vehicles?.gap?.(v, p.x, p.z) ?? Math.hypot(v.pos.x - p.x, v.pos.z - p.z) - 1) < (v.kind === 'moto' || v.kind === 'bike' ? 1.6 : .9); },
  update() {
    const { player, input, ui, minigames, world } = this.ctx, p = player?.pos; if (!p) return; const darf = player.mode === 'foot' && !player.locked && !minigames?.active && !ui.isOpen?.();
    let use = null, talk = null; if (darf) { const oben = !!world?.height && player.g?.kind !== 'bridge' && p.y - world.height(p.x, p.z) > HOCH; use = this._best('use', p, oben); talk = this._best('talk', p, oben); if (use && (use.prio ?? 0) <= 1 && this._fahrzeug(p)) { talk ??= use; use = null; } }
    this.cur.use = use; this.cur.talk = talk;
    for (const key of ['use', 'talk']) {
      const best = this.cur[key], l = best && this._text(best), text = l && (typeof l === 'string' || l.de != null || l.en != null) ? l : null; if (!text && best) this.cur[key] = null;
      const s = text && `[${t(input.label(key))}] ${t(text)}`; ui.prompt('interact:' + key, s ? { de: s, en: s } : null, { key, label: text });
      if (text && input.pressed(key)) { input.eat(key); try { const r = best.action(this.ctx, best); if (typeof r?.catch === 'function') r.catch((e) => console.error('[interact]', e)); } catch (e) { console.error('[interact]', e); } }
    }
  },
};
