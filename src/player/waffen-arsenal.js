// Was man an Waffen besitzt: gekauft, geladen, im Vorrat, zuletzt in der Hand. Steht im Spielstand unter 'waffen'. Fehlt der Eintrag (alte Spielstände), hat man die Pistole und sonst nichts.
//   hat(id) · liste() -> Arten in fester Folge · gib(id) neu dazu · fuelle(id) -> passt noch eine Schachtel? · vorrat(id) · geladen(id) · lade(id, n) -> so viele waren noch da · setze(id, magazin)
import { ARTEN, FOLGE } from './waffen-arten.js';
const ganz = (v, bis) => typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(bis, Math.floor(v))) : 0, obj = (v) => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
export class Arsenal {
  constructor(ctx) { this.ctx = ctx; this.lies(); ctx.bus.on('save:reset', () => { this.lies(); ctx.bus.emit('waffen:neu', {}); }); }
  lies() {
    const s = obj(this.ctx.save.get('waffen', {})), h = Array.isArray(s.hat) ? s.hat : [], v = obj(s.vorrat), m = obj(s.magazin); this.da = {}; for (const id of FOLGE) if (id !== 'pistole' && h.includes(id)) this.da[id] = { vorrat: ganz(v[id], ARTEN[id].hoechstVorrat), magazin: ganz(m[id], ARTEN[id].magazin) };
    this.an = FOLGE.includes(s.an) && this.hat(s.an) ? s.an : 'pistole'; this.neu = false;
  }
  hat(id) { return id === 'pistole' || !!this.da?.[id]; }
  liste() { return FOLGE.filter((id) => this.hat(id)).map((id) => ARTEN[id]); }
  get mehrere() { for (const _ in this.da) return true; return false; }
  vorrat(id) { return id === 'pistole' ? Infinity : this.da[id]?.vorrat ?? 0; }
  geladen(id) { return id === 'pistole' ? ARTEN.pistole.magazin : this.da[id]?.magazin ?? 0; }
  gib(id) { const A = ARTEN[id]; if (!A || this.hat(id)) return false; this.da[id] = { vorrat: A.dabei, magazin: A.magazin }; this.an = id; this.merke(); this.ctx.bus.emit('waffen:neu', { id }); return true; }
  voll(id) { return this.vorrat(id) >= (ARTEN[id].hoechstVorrat ?? 0); }
  fuelle(id) { const d = this.da[id], A = ARTEN[id]; if (!d || this.voll(id)) return false; d.vorrat = Math.min(A.hoechstVorrat, d.vorrat + A.schachtel.n); this.merke(); return true; }
  lade(id, n) { if (id === 'pistole') return n; const d = this.da[id], k = Math.min(n, d?.vorrat ?? 0); if (k) { d.vorrat -= k; this.neu = true; } return k; }
  setze(id, n) { const d = this.da[id]; if (d && d.magazin !== n) { d.magazin = n; this.neu = true; } }
  waehle(id) { if (this.hat(id) && this.an !== id) { this.an = id; this.neu = true; } }
  /** schreibt nur, wenn sich etwas geändert hat; nicht nach jedem Schuss */
  merke() { this.neu = false; const v = {}, m = {}; for (const [id, d] of Object.entries(this.da)) { v[id] = d.vorrat; m[id] = d.magazin; } this.ctx.save.set('waffen', { hat: Object.keys(this.da), vorrat: v, magazin: m, an: this.an }); }
  ruhe() { if (this.neu) this.merke(); }
}
