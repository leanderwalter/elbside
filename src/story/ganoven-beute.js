// Brieftasche her: Wer aus der Nähe auf einen Erwachsenen zielt, bekommt „Geld her!“ angeboten. Kleine Beträge, jeder nur einmal, manche rennen, manche schlagen zurück, und es meldet immer jemand.
// Kinder, Eltern mit Kind, Leute mit Rolle und alle rund um die Schule kommen gar nicht infrage: dafür sorgen peds.treffbar() und mitKind().
import { RAUB } from './ganoven-daten.js';
import { gestoert } from './waffenhandel.js';
import { ANIM } from '../life/people-anim.js';
const { hypot, random, round, max } = Math, aus = (l) => l[random() * l.length | 0];
/** Hände hoch */
ANIM.haende ??= { up: 1, loop: 3, f(R, t, c) { ANIM.idle.f(R, t, c); for (const s of [1, -1]) R.arm(s, .3, 1.66 + Math.sin(t * 9 + s) * .012, -.1, .8, -1, -.1, -1.1); } };
export class Beute {
  constructor(sys) { this.s = sys; this.ctx = sys.ctx; this.p = null; this.t = 0; this.schon = new Set(); this.knopf = false; sys.ctx.bus.on('waffe:schuss', () => this._los()); const ich = this, WEG = { x: 1e6, y: 0, z: 1e6 };
    sys.ctx.interact.add({ object3d: { get position() { return ich.p?.pos ?? WEG; } }, r: 6.6, prio: 1, key: 'talk', label: { de: 'Geld her!' }, enabled: () => this.knopf && !!this.p, action: () => this._nimm(this.p) }); } // über interact: Sonst schnappt sich der Begleiter daneben („Reden“) die Taste
  get st() { const s = this.s.st; if (s.raub?.tag !== s.tag) s.raub = { tag: s.tag, n: 0 }; return s.raub; }
  _gut(p) { const { ctx } = this, P = ctx.player; return !!p && ctx.peds.list.includes(p) && ctx.peds.treffbar(p) && !ctx.peds.mitKind(p) && !this.schon.has(p) && !p.dinge.rad && !p.luft && !['flieht', 'flug', 'liegt', 'sprung'].includes(p.zustand) && hypot(p.pos.x - P.pos.x, p.pos.z - P.pos.z) < 6.5 && Math.abs(p.pos.y - P.pos.y) < 1.8; }
  /** loslassen: Wer noch mit erhobenen Händen dasteht, rennt weg */
  _los() { this.knopf = false; const p = this.p; this.p = null; this.t = 0; if (!p?.halt) return; p.halt = p.stummAuf = false; /* auch wer umgefahren wurde oder verschwunden ist: Die Figur kommt aus dem Vorrat wieder */ if (p.aktiv && p.zustand === 'fremd' && !p.tot) { this.ctx.peds.verhalten.fliehen(p, this.ctx.player.pos.x, this.ctx.player.pos.z); } }
  update(dt, still) {
    const { ctx } = this, W = ctx.waffe; for (const q of this.schon) if (!q.aktiv) this.schon.delete(q); /* dieselbe Figur kommt später als jemand anderes zurück (peds.js, Vorrat) */ if (!W?.an || still || ctx.player.vehicle || W.art.id === 'senf') { if (this.p) this._los(); return; } const v = W.zielt || ctx.input.finger /* am Handy gibt es keinen Knopf zum Zielen */ || this.p ? W.visier : null, p = this.p;
    if (p) { if (p.tot || !p.aktiv) return this._los(); if (!this._gut(p) || p.halt && p.zustand !== 'fremd') return this._los(); if (v === p) this.weg = 0; else if ((this.weg = (this.weg ?? 0) + dt) > (p.halt ? 2.5 : .3)) return this._los(); this.t += dt;
      if (!p.halt && this.t > .35) { p.halt = p.stummAuf = true; ctx.peds.verhalten.freigeben(p); p.zustand = 'fremd'; p.auftrag = null; p.spiel('haende'); p.richte(ctx.player.pos.x, ctx.player.pos.z); if (random() < .6) p.sage(aus(['Ich ergebe mich! Wem eigentlich?', 'Nicht die Frisur!', 'Huch!', 'Ist das versteckte Kamera?']), 2); this.knopf = true; }
      if (p.halt) { p.leer = 0; p.richte(ctx.player.pos.x, ctx.player.pos.z); } return; }
    if (v && this._gut(v)) { this.p = v; this.t = this.weg = 0; }
  }
  _nimm(p) {
    const { ctx } = this, B = ctx.traffic?.police, P = ctx.player, n = this.st.n++; this.schon.add(p); this.knopf = false; this.p = null; p.halt = p.stummAuf = false; const r = random(), weg = () => ctx.peds.verhalten.fliehen(p, P.pos.x, P.pos.z), spaeter = (s, f) => this.s.nach(s, () => { if (p.aktiv && !p.tot) f(); });
    B?.report?.('klau', 1.1); if (!B?.active && random() < .3 + n * .08) spaeter(3, () => { if (!gestoert(ctx) && B?.gemeldet?.('klau', 9)) ctx.ui.toast({ de: 'Da telefoniert jemand. Und zeigt auf dich.' }, { icon: 'warnung' }); });
    if (r < .68) { const x = max(2, round((4 + random() * 14) * (n < 8 ? 1 : .35) * 2) / 2), t = n >= 8 ? RAUB.leer : aus(RAUB.gibt); p.sage(t, 2.8); p.spiel('serve', { once: true }); ctx.audio?.play?.('coin', { vol: .7 }); this.s.verdient(x, 'raub'); spaeter(1.3, weg); if (n === 8) ctx.ui.toast({ de: RAUB.leer }, { icon: 'muenze' }); ctx.bus.emit('ganoven:raub', { summe: x }); }
    else if (r < .84) { p.sage(aus(RAUB.rennt), 2.2); weg(); }
    else if (r < .94) { p.sage(aus(RAUB.wehrt), 2.6); p.zustand = 'fremd'; p.leer = 0; p.spiel('kick', { once: true }); spaeter(.35, () => { if (hypot(p.pos.x - P.pos.x, p.pos.z - P.pos.z) < 3.4) { ctx.audio?.play?.('hit', { vol: .8 }); P.ragdoll?.(1.1); } else p.sage('Und bleib da!', 1.6); }); spaeter(1.6, weg); }
    else { p.sage(aus(RAUB.witz), 3); p.spiel('shrug', { once: true }); spaeter(2.4, () => ctx.peds.verhalten.zurueck(p)); }
  }
}
