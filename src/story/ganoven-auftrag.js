// Gemeinsames der krummen Aufträge zu Fuß (ganoven-foto.js, ganoven-inkasso.js): Stelle am Weg suchen, Aufgabe und Marke setzen, Leute gehen lassen.
const { hypot, sin, cos, PI, random, abs } = Math, TITEL = 'Krummes Ding';
export class Auftrag {
  /** marke: Name der Marke, ziele: Beschriftungen der eigenen Wege auf der Karte */
  constructor(sys, marke, ziele) { this.s = sys; this.ctx = sys.ctx; this.marke = marke; this.ziele = ziele; this.phase = null; this.pause = 0; this.alt = -1; }
  /** einer aus der Liste, nicht zweimal hintereinander derselbe */
  _wer(liste) { let i; do i = random() * liste.length | 0; while (i === this.alt); this.alt = i; return liste[i]; }
  /** freie Stelle am Rand eines Fußwegs im Abstand a..b um (x, z) -> {x, z, h} | null */
  _stelle(px, pz, a, b, gegen) {
    const { world: W, peds } = this.ctx; for (let i = 0; i < 90; i++) {
      const w = random() * 2 * PI, r = a + random() * (b - a), q = W.roads.nearest(px + cos(w) * r, pz + sin(w) * r, 45, (e) => !e.br && !e.tu && (peds?.netz?.ok?.(e) ?? e.c >= 3)); if (!q) continue; const s = (random() < .5 ? 1 : -1) * (q.edge.w / 2 + (q.edge.c <= 6 ? 1.3 : .9)), x = q.x + cos(q.heading) * s, z = q.z - sin(q.heading) * s, y = W.height(x, z), d = hypot(x - px, z - pz);
      if (d < a * .8 || d > b * 1.25 || W.buildingAt(x, z) || W.waterDepth(x, z) > 0 || peds?.schule?.(x, z) || W.collideCircle(x, z, .8, y + .1)?.hit || abs(W.height(x + 2, z) - y) > .7 || gegen && hypot(x - gegen.x, z - gegen.z) < 90) continue; return { x, z, h: random() * 2 * PI };
    } return null;
  }
  _aufgabe(de) { this.ctx.ui.objective({ de }, { title: { de: TITEL } }); }
  /** nur Eigenes abräumen: Schicht, Mission oder Geschichte haben vielleicht schon ihre Aufgabe und ihren Weg gesetzt */
  _aufgabeWeg() { const { ui, map } = this.ctx; if (ui._ziel?.[1]?.title?.de === TITEL) ui.objective(null); if (this.ziele.includes(map?.ziele?.auftrag?.label?.de)) map.clearRoute(); }
  _marke(o) { this.ctx.ui.marker(this.marke, o && { color: '#7b4b94', ...o }); }
  /** geht zu Fuß davon und verschwindet erst außer Sicht */
  _geh(p) { if (p) this.ctx.peds.los(p); }
  _akteur({ name, outfit, female, age, anim }, seed, { x, z, h }) { const p = this.ctx.peds.akteur({ name, outfit, female, age, anim, seed, x, z, h }); p.stummAuf = true; return p; }
}
