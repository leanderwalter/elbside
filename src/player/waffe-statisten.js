// Alle Erwachsenen, um die sich sonst niemand kümmert: Bewohner, Leute aus Ereignissen und Aufträgen, Händler, Käthe, wer irgendwo sitzt oder steht. Mit gezogener Waffe melden sie sich in waffe.gaeste an.
// Getroffen fallen sie um (Person.umwerfen) und liegen fest. Ihr Besitzer merkt davon nichts und lenkt sie weiter, das Spiel braucht sie ja noch: Ist der Spieler weit weg und sieht nicht hin, oder beginnt ein Spiel oder eine Geschichte, stehen sie wieder auf und machen weiter.
// Nie dabei: Kinder, wer ein Kleinkind schiebt oder zieht, Mitspieler, wer fährt. Freie Passanten (life/peds.js) und Leute rund ums Auto (life/traffic-leute.js) fallen nach eigenen Regeln.
import { wrap } from '../life/peds-netz.js';
const { atan2, sin, cos, hypot, abs } = Math, WEIT = 75, FERN = 70, SITZT = /^(sit|row|paddle)/, NIE = /^(dead|fall|drive|bike|moped|scooter|chute|skydive|glide)$/;

export class Statisten {
  constructor(waffe) { this.w = waffe; this.ctx = waffe.ctx; this.da = new Map(); this.liegt = new Map(); this.t = 0; }
  frei() { const { minigames: m, story: s, missionen: i, coup } = this.ctx; return !m?.active && !s?.active && !i?.aktiv && !coup; }

  update(dt) {
    if (this.liegt.size && !this.frei()) for (const f of [...this.liegt.keys()]) this.auf(f);
    if ((this.t -= dt) > 0) return; this.t = .25; const G = this.w.gaeste, neu = this.w.an && this.frei() ? this._suche() : new Set();
    for (const [f, q] of this.da) if (!neu.has(f)) { G.delete(q); this.da.delete(f); } for (const f of neu) if (!this.da.has(f)) { const q = this._eintrag(f); this.da.set(f, q); G.add(q); }
    for (const [f, L] of this.liegt) { L.t += .25; const e = f.object3d.matrixWorld.elements, P = this.ctx.player.pos; if (f.gone || f.object3d.parent !== L.eltern || L.ped && !L.ped.aktiv || L.t > 12 && hypot(e[12] - P.x, e[14] - P.z) > FERN && this.ctx.peds?.sicht?.(e[12], e[13] + .5, e[14])) this.auf(f); }
  }
  _suche() {
    const { people, peds, traffic, player } = this.ctx, P = player.pos, neu = new Set(), ped = this.ped = new Map((peds?.list ?? []).map((p) => [p.figur, p])), eigen = new Set((traffic?.leute?.l ?? []).map((f) => f.p));
    for (const f of people?.all ?? []) {
      if (f.gone || f.fern || f.flach || f.look.held || f === player.person || eigen.has(f) || this.w._kind(f) || NIE.test(f.anim)) continue; const e = f.object3d.matrixWorld.elements; if (abs(e[12] - P.x) > WEIT || abs(e[14] - P.z) > WEIT || this.w._schule(e[12], e[14])) continue;
      const p = ped.get(f); if (p && (peds.treffbar(p) || p.offen || p.luft || p.dinge.kinderwagen || p.dinge.schlitten)) continue; let o = f.object3d; while (o?.visible) o = o.parent; if (!o) neu.add(f);
    }
    return neu;
  }
  _eintrag(f) {
    const e = f.object3d.matrixWorld.elements, pos = { get x() { return e[12]; }, get y() { return e[13]; }, get z() { return e[14]; } };
    return { statist: true, p: f, pos, groesse: f.height ?? 1.75, gast: { o3: f.object3d, wort: 'Erwischt', person: f, treffbar: () => !f.gone && !f.flach && this.frei() && !this.w._schule(e[12], e[14]), getroffen: (d) => this._faellt(f, d) } };
  }
  _faellt(f, d) {
    if (f.flach) return; const { ctx } = this, o = f.object3d, e = o.matrixWorld.elements, h = wrap(atan2(d.x, d.z) - atan2(e[8], e[10])), L = { t: 0, eltern: o.parent, ped: this.ped.get(f), p: o.position.clone(), r: o.rotation.y + (SITZT.test(f.anim) || abs(h) > 1.9 ? 0 : h) }, pos = { x: e[12], y: e[13] + 1.2, z: e[14] }; // Gesicht zum Schuss: fällt nach hinten
    f.umwerfen(this.w.geduckt.find((g) => g.f === f)?.c); this.liegt.set(f, L); ctx.audio?.play?.('peds-uff', { pos, vol: .7, rate: f.female ? 1.2 : .9 }); ctx.traffic?.police?.geschossen?.(1.1);
    ctx.blut?.lache(() => L.t > 1 && { x: e[12] + sin(atan2(e[8], e[10])) * .75, y: e[13], z: e[14] + cos(atan2(e[8], e[10])) * .75 }, () => this.liegt.get(f) === L);
  }
  auf(f) { this.liegt.delete(f); if (!f.gone) f.aufstehen(); }
  /** nach allen Besitzern: liegen bleiben, wo er hingefallen ist */
  late(dt) { for (const [f, L] of this.liegt) { const o = f.object3d; if (o.parent !== L.eltern) continue; o.position.copy(L.p); L.h ??= o.rotation.y; L.h += wrap(L.r - L.h) * Math.min(1, dt * 9); o.rotation.set(0, L.h, 0); } }
}
