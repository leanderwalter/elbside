// Manni nimmt fremde Autos: auf Rudis Hof fahren, anhalten, abgeben. Preis nach Typ und Zustand, zwei gesuchte Typen am Tag bringen mehr, nach drei Autos am Tag lässt er nach.
import { HOF, MANNI, PREIS, AUTO, SUCHT, STAFFEL, hof, geld } from './ganoven-daten.js';
const { hypot, round, max, min } = Math, aus = (l) => l[Math.random() * l.length | 0];
const PLATZ = hof(0, -10);
export class Hehler {
  constructor(sys) { this.s = sys; this.ctx = sys.ctx; this.v = null; }
  get st() { const s = this.s.st; if (s.auto?.tag !== s.tag) s.auto = { tag: s.tag, n: 0 }; return s.auto; }
  /** zwei Typen, die er heute sucht; hängen nur am Tag, damit sie nach dem Laden dieselben sind */
  sucht() { const t = this.s.st.tag, n = SUCHT.length, a = (t * 5 + 2) % n; return [SUCHT[a], SUCHT[(a + 1 + (t * 3) % (n - 1)) % n]]; }
  /** fremd = keiner aus der Garage, keiner vom Menü, keiner von Freunden */
  fremd(v) { const { vehicles, menu, schwalbe } = this.ctx; return !(v.owned || v.mine || v.garage || v.gast || v === vehicles?.own || v === menu?.leih || v === schwalbe?.mine); }
  preis(v) { const g = PREIS[v.type]; if (!g) return 0; const h = max(0, min(1, (v.health ?? 100) / 100)); return max(5, round(g * (.4 + .6 * h) * (this.sucht().includes(v.type) ? 1.5 : 1) * (STAFFEL[this.st.n] ?? .3) / 5) * 5); }
  async gib(v) {
    const { ctx } = this, { ui, player, vehicles, audio } = ctx, name = MANNI.name; if (this.redet) return; if (this.s.flucht.v === v) return this.s.flucht.abgeben(); const sag = (de) => { this.manni()?.sage?.(de, 3.4); ui.subtitle?.(name, { de }, 3400); };
    if (ctx.traffic?.police?.active) return sag('Mit Blaulicht im Schlepptau? Fahr weiter! Ich kenn dich nicht!'); if (MANNI.nein[v.type]) return sag(MANNI.nein[v.type]); if (!this.fremd(v)) return sag(MANNI.dein); if (!PREIS[v.type]) return sag('So was nehm ich nicht. Ich wüsste gar nicht, wo vorne ist.'); if ((v.health ?? 100) < 8) return sag(MANNI.platt);
    this.redet = true; player.lock('hehler'); try {
      const p = this.preis(v), will = this.sucht().includes(v.type), k = await ui.dialog({ name, text: [{ de: `${aus(MANNI.auto)}${will ? ` Genau so einen such ich heute!` : ''}${this.st.n >= 3 ? ' ' + MANNI.satt : ''}` }, { de: `${AUTO[v.type]}${(v.health ?? 100) < 70 ? ', mit Beulen' : ''}. ${geld(p)}, bar, und wir haben uns nie gesehen.` }], options: [{ de: `Abgemacht, ${geld(p)}` }, { de: 'Lieber behalten' }] });
      if (k !== 0 || v.removed || player.vehicle !== v) return; player.unlock('hehler'); player.exit(true, true); ui.prompt('hehler', null); vehicles.remove(v); this.v = null; this.st.n++; audio?.play?.('door', { vol: .7 }); this.s.verdient(p, 'hehler'); sag(aus(MANNI.weg)); ctx.bus.emit('ganoven:auto', { typ: v.type, preis: p });
    } finally { player.unlock('hehler'); this.redet = false; }
  }
  manni() { const p = this.ctx.waffenhandel?.manni; return p?.aktiv ? p : null; }
  /** was er sucht, zu Fuß erfragt */
  wunsch() { const [a, b] = this.sucht(); return `Heute such ich: ${AUTO[a]} und ${AUTO[b]}. Dafür zahl ich das Anderthalbfache. Reinfahren, anhalten, nicht reden.`; }
  takt(an) {
    const { ctx } = this, P = ctx.player, v = an && P?.vehicle; let t = null; if (v && ['car', 'truck', 'bus'].includes(v.kind) && Math.abs(v.speed ?? 0) < 1.6 && !this.redet && !ctx.ui.isOpen?.() && !ctx.traffic?.riding && !ctx.jobs?.active && ctx.waffenhandel?.modell && hypot(v.pos.x - PLATZ.x, v.pos.z - PLATZ.z) < 10.5) t = v;
    if (t !== this.v) { this.v = t; const label = { de: t && this.s.flucht.v === t ? 'Fluchtwagen abliefern' : 'Auto an Manni verkaufen' }; ctx.ui.prompt?.('hehler', t ? label : null, { key: 'talk', label }); }
  }
  update() { if (this.v && this.ctx.input.pressed('talk')) { this.ctx.input.eat('talk'); this.gib(this.v); } }
  ziel() { return { x: PLATZ.x, z: PLATZ.z, h: HOF.h }; }
}
