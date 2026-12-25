// Schutzgeld bei fünf erfundenen Buden: drohen oder handeln, danach täglich kassieren (höchstens zwei Tage sammeln sich an). Manche lachen, manche rufen Bolle, Frau Knolle wirft.
// Stand je Bude (save 'ganoven'.bude[id]): { st: 'neu'|'zahlt'|'stur', rate, kasse, bis (stur bis Tag), angst (gezwungen statt überredet) }
import { BUDEN, geld } from './ganoven-daten.js';
import { budeBau } from './ganoven-bau.js';
import { takt } from '../core/takt.js';
import { gestoert } from './waffenhandel.js';
const { hypot, sin, cos, round, random, atan2 } = Math, aus = (l) => l[random() * l.length | 0];
export class Schutz {
  constructor(sys) {
    this.s = sys; this.ctx = sys.ctx; const { ctx } = this; this.buden = BUDEN.map((b) => ({ b, x: b.x, z: b.z, g: null, k: null, p: null })); this.t = 0;
    for (const o of this.buden) ctx.interact.add(o.ding = { x: o.x, z: o.z, r: 2.2, prio: .05, key: 'talk', label: () => ({ de: this.stand(o.b).st === 'zahlt' && this.stand(o.b).kasse > 0 && this.s.st.frei ? `Bei ${o.b.wer} kassieren, ${geld(this.stand(o.b).kasse)}` : `Mit ${o.b.wer} reden` }), enabled: () => !!o.p?.aktiv && !gestoert(ctx) && !this.redet, action: () => this.rede(o) });
  }
  stand(b) { return (this.s.st.bude ??= {})[b.id] ??= { st: 'neu', rate: 0, kasse: 0 }; }
  /** neuer Tag: Kassen füllen sich */
  tag() { let n = 0; for (const b of BUDEN) { const s = this.stand(b); if (s.st === 'zahlt') { s.kasse = Math.min(s.rate * 2, s.kasse + s.rate); n += s.kasse; } else if (s.st === 'stur' && this.s.st.tag >= s.bis) s.st = 'neu'; } return n; }
  offen() { return this.buden.map((o) => ({ ...o, s: this.stand(o.b) })); }
  async rede(o) {
    const { ctx } = this, { ui, player, audio } = ctx, b = o.b, s = this.stand(b), p = o.p; if (this.redet || !p) return; this.redet = true; p.richte?.(player.pos.x, player.pos.z); player.heading = atan2(-(p.pos.x - player.pos.x), -(p.pos.z - player.pos.z)); const waffe = !!ctx.waffe?.an && ctx.waffe.art.id !== 'senf'; ctx.waffe?.weg?.(); player.lock('schutz');
    const frag = (text, options) => ui.dialog({ name: b.wer, text, options });
    try {
      if (!this.s.st.frei) { await frag({ de: aus(b.hallo) }); return; }
      if (s.st === 'zahlt') {
        if (s.kasse <= 0) { await frag({ de: 'Du warst doch schon da! Morgen wieder. Ich druck das Geld nicht.' }); return; }
        if (s.angst && random() < .14) { s.st = 'stur'; s.bis = this.s.st.tag + 1; s.kasse = 0; await frag({ de: 'Heute nicht. Heute steht da hinten jemand, der dich kennenlernen will.' }); this._polizei(8); return; }
        const n = s.kasse; s.kasse = 0; audio?.play?.('cash', { vol: .6 }); this.s.verdient(n, 'schutzgeld'); p.spiel?.('serve', { once: true }); p.sage?.(aus(['Hier. Und jetzt weg vom Tresen.', 'Abgezählt. Wie immer.', 'Quittung? War ein Scherz.']), 2.6); return;
      }
      if (s.st === 'stur') { await frag({ de: 'Nee, mein Lieber. Heute krieg ich dich nicht mehr satt. Versuch’s morgen.' }); return; }
      const k = await frag([{ de: aus(b.hallo) }], [{ de: waffe ? 'Schöne Bude. Wär schade drum. (Du hast noch was in der Hand.)' : 'Schöne Bude. Wär schade drum.' }, { de: 'Ich biete Versicherungen an. Gegen mich.' }, { de: 'Nur gucken' }]); if (k !== 0 && k !== 1) return;
      if (k === 0) { if (random() < b.angst + (waffe ? .25 : 0)) return this._ja(o, b.rate[1], b.droh, true); return await this._nein(o); }
      // Handeln: drei Forderungen, eine Gegenrede
      const [fair, hoch] = b.rate, L = [round(fair * .7), fair, hoch], w = await frag({ de: 'Aha. Und was kostet der Spaß am Tag?' }, L.map((n) => ({ de: `${geld(n)} am Tag` }))); if (w < 0) return; const klappt = [b.laune + .3, b.laune, b.laune - .4][w]; if (random() < klappt) return this._ja(o, L[w], b.handel, false);
      const g = round(fair * .55), q = await frag({ de: `${geld(L[w])}? Für das Geld bewach ich mich selber. ${geld(g)}, und du guckst dabei freundlich.` }, [{ de: `Na gut, ${geld(g)}` }, { de: 'Dann eben anders. (Drohen)' }]); if (q === 0) return this._ja(o, g, b.handel, false); if (q === 1) { if (random() < b.angst * .8) return this._ja(o, b.rate[1], b.droh, true); return await this._nein(o); }
    } finally { player.unlock('schutz'); this.redet = false; this.s.merke(); }
  }
  _ja(o, rate, satz, angst) { const s = this.stand(o.b); Object.assign(s, { st: 'zahlt', rate, kasse: 0, angst }); o.p?.sage?.(satz, 4); this.ctx.ui.subtitle?.(o.b.wer, { de: satz }, 4200); this.ctx.audio?.play?.('cash', { vol: .6 }); this.s.verdient(rate, 'schutzgeld'); this.ctx.ui.toast({ de: `${o.b.name} zahlt ab jetzt ${geld(rate)} am Tag. Abholen musst du selbst.` }, { icon: 'muenze' }); this.ctx.bus.emit('ganoven:bude', { id: o.b.id, rate }); }
  async _nein(o) {
    const { ctx } = this, b = o.b, s = this.stand(b), p = o.p; s.st = 'stur'; s.bis = this.s.st.tag + 1; await ctx.ui.dialog({ name: b.wer, text: { de: b.nein } }); ctx.player.unlock('schutz');
    if (b.tut === 'wirft') { p?.spiel?.('throw', { once: true }); ctx.audio?.play?.('whoosh', { vol: .6 }); this.wurf = .35; } else if (b.tut === 'petzt') { p?.spiel?.('phone'); this._polizei(12); } else p?.spiel?.('laugh', { once: true });
  }
  _polizei(sek) { if (this.ctx.traffic?.police?.gemeldet?.('klau', sek)) this.ctx.ui.toast({ de: 'Da hat jemand Bolle angerufen. Zeit für einen Spaziergang.' }, { icon: 'warnung' }); }

  // --- Modell und Leute ---
  _platz(o) { // steht schon etwas da (Laterne, Auto, Baum), rückt die Bude ein Stück
    const { world: W, vehicles: V, vegetation: G } = this.ctx, frei = (x, z) => { const y = W.height(x, z), s = sin(o.b.h), c = cos(o.b.h); for (const [u, v] of [[0, 0], [-1, 0], [1, 0], [0, -1.8]]) { const X = x + u * c + v * s, Z = z - u * s + v * c; if (W.collideCircle(X, Z, 1, y + .1)?.hit || W.waterDepth(X, Z) > 0) return false; } if (V?.nearest?.(x, z, 3.2, (v) => v.driver !== 'npc')) return false; let b = false; try { G?.each?.(x, z, 2, () => { b = true; }); } catch { /* egal */ } return !b; };
    for (let r = 0; r <= 9; r += 1.5) for (let i = 0; i < (r ? 10 : 1); i++) { const a = i / 10 * 6.283, x = o.b.x + cos(a) * r, z = o.b.z + sin(a) * r; const q = W.roads.nearest(x, z, 12, (e) => e.c <= 6); if ((!q || q.dist > q.edge.w / 2 + 1.4) && frei(x, z)) return [x, z]; } return [o.b.x, o.b.z];
  }
  _bau(o) { const { ctx } = this, w = ctx.world, b = o.b; [o.x, o.z] = this._platz(o); const y = w.ground(o.x, o.z, w.height(o.x, o.z) + .6).y, s = sin(b.h), c = cos(b.h); o.ding.x = o.x - s * 1.75; o.ding.z = o.z - c * 1.75; const g = o.g = budeBau(b, !!ctx.edition?.winter); g.position.set(o.x, y, o.z); g.rotation.y = b.h; ctx.scene.add(g); ctx.programme?.vorrat?.(g); const k = (v, W, D, h) => w.addCollider({ type: 'box', x: o.x + v * s, z: o.z + v * c, w: W, d: D, rot: b.h, y0: y - 1, y1: y + h, kind: 'stand' }); o.k = [k(-.65, 2.5, .4, 1), k(.72, 2.5, .1, 2.2)]; o.y = y; }
  _ab(o) { this._weg(o); if (!o.g) return; o.g.removeFromParent(); for (const m of o.g.children) { m.geometry.dispose(); if (m.material.map) m.material.dispose(); } o.g.karte.dispose(); for (const k of o.k) this.ctx.world.removeCollider(k); o.g = o.k = null; }
  _weg(o) { if (o.p) { if (o.p.aktiv) this.ctx.peds.entlassen(o.p); o.p = null; } }
  takt(P, still) {
    const { ctx } = this; for (const o of this.buden) { const d = hypot(o.x - P.x, o.z - P.z);
      if (d < 150 && !o.g) { if (takt.darf(ctx, 'buden', 4)) { const t0 = performance.now(); this._bau(o); takt.nimm(ctx, performance.now() - t0); } } else if (d > 380) this._ab(o); if (o.g) o.g.visible = d < 230;
      if (d < 55 && o.g && !still) { if (!o.p?.aktiv) { const b = o.b; o.p = ctx.peds?.akteur?.({ name: b.wer, outfit: b.outfit, female: b.female, age: b.age, seed: b.seed, x: o.x + sin(b.h) * .12, z: o.z + cos(b.h) * .12, h: b.h, anim: 'idle' }) ?? null; if (o.p) o.p.stummAuf = true; } } else if (o.p && (d > 75 || still)) this._weg(o); }
  }
  update(dt) { if (this.wurf > 0 && (this.wurf -= dt) <= 0) { const { ctx } = this, P = ctx.player; ctx.audio?.play?.('thud', { vol: .9 }); if (!P.vehicle) P.ragdoll?.(1.3); ctx.ui.toast({ de: 'Kartoffel. Volltreffer. Mit Quark.' }, { icon: 'warnung' }); } }
}
