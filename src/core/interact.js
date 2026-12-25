// Dinge, die man benutzen kann. add({x,z,y?,r=2,label,key='use'|'talk',enabled?,action,prio?}) -> entfernen(). label darf eine Funktion sein.
// Steht ein freies Fahrzeug direkt neben der Figur, gehört F dem Aufsteigen. Das Angebot daneben (Spiel, Laden, Fahrplan) wandert dann auf E, solange dort nichts anderes liegt. Mit prio > 1 (Geschichte) behält ein Ding sein F.
// Enter steigt auch auf und ab, E tut zu Fuß dasselbe wie F, solange dort nichts anderes liegt: _umweg() macht daraus ein F, alle anderen lesen nur 'use'.
import { t } from './i18n.js';
const HOCH = 9; // ohne y gilt ein Ding als am Boden: von Türmen und Dächern aus bietet es sich nicht an
export default {
  id: 'interact',
  init(ctx) {
    this.ctx = ctx; this.items = new Set(); this.cur = {}; ctx.input.ctx = ctx; /* daraus liest der kleine Controller seine Lage */
    const voll = () => ctx.ui.toast?.({ de: 'Der Browser hat keinen Platz mehr für den Spielstand. Lösch ein paar Fotos im Telefon, sonst vergisst Wittenberg dich beim nächsten Mal.' }, { icon: 'warnung', ms: 9000 }); ctx.bus?.on?.('save:voll', voll);
    ctx.bus?.once?.('play', () => setTimeout(() => { const s = ctx.save?.taugt?.() ?? 'ok'; if (s === 'voll') voll(); else if (s === 'gesperrt') ctx.ui.toast?.({ de: 'Dieser Browser merkt sich nichts. Heute spielst du ohne Spielstand. Im privaten Fenster ist das normal.' }, { icon: 'warnung', ms: 9000 }); }, 2500)); // wer nichts speichern kann, soll es gleich wissen, nicht erst morgen
  },
  add(it) { it.r ??= 2; it.key ??= 'use'; this.items.add(it); return () => this.items.delete(it); },
  /** bestes Ding für eine Taste. Wirft eins, fällt nur dieses aus. */
  _best(key, p, oben) {
    let best = null, m = 1e9; const raum = this.ctx.nurRaum; /* in einem betretenen Haus zählt nur, was dort steht (it.raum), nicht der Spatz hinter der Wand */ for (const it of this.items) { if (it.key !== key || it.fehler > 300 || raum && it.raum !== raum) continue; try {
      const o = it.object3d?.position ?? it, dx = o.x - p.x, dz = o.z - p.z, r = it.r; if (!(dx * dx + dz * dz <= r * r)) continue; const d = Math.sqrt(dx * dx + dz * dz); if ( (it.y != null ? Math.abs(it.y - p.y) > 2.5 : oben && !it.object3d) || it.enabled && !it.enabled(this.ctx)) continue; const s = d - (it.prio ?? 0) * 10; if (s < m) { m = s; best = it; }
    } catch (e) { this._pech(it, e); } } return best;
  },
  _pech(it, e) { it.fehler = (it.fehler ?? 0) + 1; if (it.fehler === 1) console.error('[interact]', it.label, e); },
  _text(it) { try { return typeof it.label === 'function' ? it.label() : it.label; } catch (e) { this._pech(it, e); return null; } },
  /** steht die Figur direkt an einem freien Fahrzeug? */
  _fahrzeug(p) { const { player, vehicles } = this.ctx, v = player.near; return !!v && !v.driver && v.enterable !== false && (vehicles?.gap?.(v, p.x, p.z) ?? Math.hypot(v.pos.x - p.x, v.pos.z - p.z) - 1) < (v === this.ctx.schwalbe?.mine ? this.ctx.schwalbe.eben > this.ctx.time.now ? 7.5 /* gepfiffen oder gestürzt, wie in player.js */ : 2.6 /* sie rollt beim Absteigen noch ein Stück */ : v.kind === 'moto' || v.kind === 'bike' ? 1.6 : .9); },
  /** Enter und E als F. Nicht, solange Text, Film, Karte oder Spiel die Taste brauchen, und erst .35 s danach: Das Enter, das eine Karte schließt, soll nicht auch noch absteigen */
  _umweg() {
    const { input, player, ui, minigames, story, cam, playing } = this.ctx, n = performance.now(), html = document.documentElement.classList; if (!playing || player.locked || minigames?.active || ui._sub || ui.isOpen?.() || ui.imFilm?.() || cam?.photo || html.contains('st-redet') || html.contains('st-kino') || n - (this._zul ?? 0) > 300) this._laut = n; this._zul = n; if (n - this._laut < 350 || input.pressed('use')) return;
    let k = null; if (input.pressed('enter') && input.lastDevice !== 'gamepad' && !input.finger && !story?.active && player.angebot?.()) k = 'enter'; else if (input.pressed('talk') && player.mode === 'foot' && !this.cur.talk && (this.cur.use || player.angebot?.()) && !ui.aufforderungen?.().some((h) => h.key === 'talk')) k = 'talk'; if (k) { input.eat(k); input.druecke('use'); }
  },
  update() {
    const { player, input, ui, minigames, world } = this.ctx, p = player?.pos; if (!p) return; const darf = player.mode === 'foot' && !player.locked && !player.entering /* läuft gerade zum Auto: Ein zweites F startet kein Spiel am Weg */ && !minigames?.active && !ui.isOpen?.();
    let use = null, talk = null; if (darf) { const oben = !!world?.height && player.g?.kind !== 'bridge' && p.y - world.height(p.x, p.z) > HOCH; use = player.scan > .2 ? null /* eben abgestiegen: erst sehen, ob F wieder dem Fahrzeug gehört */ : this._best('use', p, oben); talk = this._best('talk', p, oben); if (use && ((use.prio ?? 0) <= 1 || input.klein && !talk /* dort liegen Angebot und Aufsteigen auf zwei Knöpfen */) && (use.prio < 0 && player.near /* Beiläufiges mit großem Umkreis, etwa Schneebälle, weicht jedem Auto */ || this._fahrzeug(p))) { talk ??= use; use = null; } }
    this.cur.use = use; this.cur.talk = talk; this._umweg();
    for (const key of ['use', 'talk']) {
      const best = this.cur[key], l = best && this._text(best), text = l && (typeof l === 'string' || l.de != null || l.en != null) ? l : null; if (!text && best) this.cur[key] = null;
      const s = text && `[${t(input.label(key))}] ${t(text)}`; ui.prompt('interact:' + key, s ? { de: s, en: s } : null, { key, label: text });
      if (text && input.pressed(key)) { input.eat(key); try { const r = best.action(this.ctx, best); if (typeof r?.catch === 'function') r.catch((e) => console.error('[interact]', e)); } catch (e) { console.error('[interact]', e); } }
    }
  },
};
