// Wichteltour: Probefahrer in drei Stärken. Lenkt mit dem Bot der Ausfahrt (echtes Gas, echte Lenkung) und wirft nach dem Stern. Eicht die Medaillen, zum Zuschauen: ?wichtel=gut|mittel|neu in der Adresse.
import { Bot } from './ausfahrt-bot.js';
/** mut = Tempo, streu = Fehler beim Drücken in s (Standardabweichung), traeg = drückt im Mittel so viel zu spät, schaut = Anteil der Ziele, die er überhaupt bemerkt */
export const STUFEN = { neu: { mut: .55, streu: .15, traeg: .07, schaut: .62, jagt: false }, mittel: { mut: .72, streu: .085, traeg: .025, schaut: .85, jagt: true }, gut: { mut: .9, streu: .045, traeg: 0, schaut: .97, jagt: true } };
export class Wichtel {
  constructor(v, S, r, stufe, zufall = Math.random) { this.lenker = new Bot(v, S, { mut: stufe.mut }); Object.assign(this, { v, S, r, o: stufe, zufall, plan: new Map() }); }
  glocke() { let u = 0; for (let i = 0; i < 6; i++) u += this.zufall(); return (u - 3) / .707; }
  /** -> true, wenn in diesem Bild geworfen wird */
  update(dt, s, seit) {
    this.lenker.update(dt, s, seit); const { r, o } = this, z = r.stern.ziel, v = Math.max(1, this.v.speed); if (this.o.jagt && r.martin.zust === 'flieht') this.lenker.mut = Math.min(1, o.mut * 1.2); else this.lenker.mut = o.mut;
    if (!z) return false; let p = this.plan.get(z); if (!p) this.plan.set(z, p = { t: this.glocke() * o.streu + o.traeg, will: this.zufall() < o.schaut }); if (!p.will || p.n > 1) return false; if (r.stern.e / v > -p.t) return false; p.n = (p.n ?? 0) + 1; p.t = -9; return r.bereit <= 0;
  }
}
