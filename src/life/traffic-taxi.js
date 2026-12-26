// Taxi: heranwinken (E), Ziel wählen, losfahren, vorspulen, ankommen. Aussteigen geht jederzeit mit F.
import * as T from './traffic-texte.js';
const { aus } = T;
export const ZIELE = [
  { id: 'markt', name: 'Marktplatz', x: -29, z: 131 }, { id: 'schloss', name: 'Schlosskirche', x: -574, z: -11 }, { id: 'luther', name: 'Lutherhaus', x: 635, z: 194 }, { id: 'hbf', name: 'Hauptbahnhof', x: 1173, z: -178 },
  { id: 'piesteritz', name: 'Werkssiedlung Piesteritz', x: -3330, z: -330 }, { id: 'hafen', name: 'Hafen Kleinwittenberg', x: -2050, z: 200 }, { id: 'trajuhn', name: 'Trajuhner Bach', x: 1700, z: -1790 }, { id: 'pratau', name: 'Pratau, hinter der Elbbrücke', x: -135, z: 2575 },
];
export class Taxis {
  constructor(v) {
    this.v = v; this.ctx = v.ctx; this.c = null; this.fahrt = null; const I = this.ctx.interact; if (I?.add) { this.it = { x: 1e6, z: 1e6, r: 5, key: 'talk', prio: 1, label: () => ({ de: this.c?.u > .6 ? 'Taxi heranwinken' : 'Taxi: Wohin?' }), enabled: () => !!this.c && !this.v.riding, action: () => this.c.u > .6 ? this.winken(this.c) : this.fragen(this.c) }; I.add(this.it); }
    (this.ctx.phoneApps ??= []).push({ id: 'taxi', title: 'Taxi', icon: 'auto', order: 8, render: (e, { phone } = {}) => { const d = document.createElement('div'); d.style.cssText = 'padding:1.1em 1em;display:grid;gap:.8em;text-align:left'; d.innerHTML = '<b style="font-size:1.25em">Taxi Käfer</b><span>Der Wagen kommt zur nächsten Straße. Meistens zu der, an der du stehst.</span><button class="knopf rot">Taxi rufen</button>'; d.querySelector('button').onclick = () => { phone?.close?.(); this.rufen(); }; e.append(d); } });
  }
  update(dt) {
    const { player } = this.ctx, p = player?.pos; if (!p) return; if ((this.t = (this.t ?? 0) - dt) <= 0) { this.t = .15; let b = null, m = 26; if (player.mode === 'foot' && !this.v.riding) for (const c of this.v.cars) if (c.kind === 'taxi' && c.mode === 'rail' && !c.off && c !== this.sperr) { const d = Math.hypot(c.v.pos.x - p.x, c.v.pos.z - p.z); if (d < m && (d < 7 || c.u > .6 || c.stop)) { m = d; b = c; } } this.c = b; }
    if (this.it) { if (this.c && !this.v.riding) { this.it.x = this.c.v.pos.x; this.it.z = this.c.v.pos.z; this.it.r = this.c.u > .6 ? 26 : 5.5; } else this.it.x = 1e6; }
    for (const c of this.v.cars) if (c.kind === 'taxi' && c.warteT > 0) { const d = Math.hypot(c.v.pos.x - p.x, c.v.pos.z - p.z); if (c.kommt && !c.stop && (d < 11 || d < 24 && c.route == null)) { c.stop = true; c.kommt = false; this.v.ton(c, .4); this.v.rede(c, aus(T.TAXI_GRUSS), 3.4); this.ctx.ui.toast?.({ de: 'Dein Taxi ist da.' }); } if (!c.kommt) c.warteT -= dt; if (c.warteT <= 0 || c.kommt && (c.kommtT = (c.kommtT ?? 90) - dt) < 0) this.frei(c); }
    if (this.fahrt) this.fahren(dt);
  }
  frei(c) { c.stop = false; c.warn = false; c.warteT = 0; c.kommt = false; c.fest = false; this.ctx.ui.marker?.('taxi', null); }
  winken(c) { c.stop = true; c.warn = true; c.warteT = 25; this.ctx.audio.play('whistle', { vol: .5 }); this.ctx.player.person?.play?.('wave', { once: true }); this.ctx.player.anim?.('wave', { once: true }); this.v.rede(c, aus(T.TAXI_GRUSS), 3); }
  /** Taxi per Telefon: kommt aus der Nähe angefahren */
  async rufen() {
    const jagd = this.v.police.f.sperrt(true); if (jagd) { this.ctx.ui.toast?.({ de: jagd }, { icon: 'auto' }); return false; }
    const { player, ui } = this.ctx, p = player.pos, N = this.v.net, q = N.nearest(p.x, p.z, 220); if (!q) { ui.toast?.({ de: 'Hier fährt kein Taxi hin. Nicht mal für Geld.' }); return false; } let best = null, C = { x: p.x, z: p.z }; for (let i = 0; i < 14 && !best; i++) { const S = this.v.stelle(C, 260, 5, false, false); if (!S) continue; const r = N.route(S.d, q.d); if (r && r.length < 40) best = { S, r }; } if (!best) { ui.toast?.({ de: 'Taxi Käfer: Alle Wagen unterwegs. Gleich noch mal.' }); return false; }
    const c = this.v.bauen('taxi'); if (!c) return false; c.fest = true; c.route = { list: best.r, i: 0 }; this.v.stellen(c, best.S.d, best.S.k, best.S.s); c.warteT = 45; c.kommt = true; ui.toast?.({ de: 'Taxi Käfer ist unterwegs.' }); return true;
  }
  preis(c, z) { return Math.round((3.5 + Math.hypot(z.x - c.F.x, z.z - c.F.z) * 1.35 / 1000 * 1.9) * 10) / 10; }
  async fragen(c) {
    if (this.dran || c.off) return; const jagd = this.v.police.f.sperrt(true); if (jagd) { this.v.rede(c, jagd, 3.4); this.ctx.ui.toast?.({ de: jagd }, { icon: 'auto' }); return this.frei(c); } this.dran = true; c.stop = true; c.warn = true; c.warteT = 40; const { ui } = this.ctx; try { const L = ZIELE.filter((z) => Math.hypot(z.x - c.F.x, z.z - c.F.z) > 180), i = await ui.dialog?.({ name: 'Taxifahrer', text: aus(T.TAXI_GRUSS), options: [...L.map((z) => `${z.name} (${this.preis(c, z).toFixed(2).replace('.', ',')} €)`), 'Doch lieber laufen'] }); if (i >= 0 && i < L.length && !c.off && c.mode === 'rail') this.los(c, L[i]); else this.frei(c); } finally { this.dran = false; }
  }
  los(c, z) { const n = this.preis(c, z); c.fest = true; c.warn = false; c.kommt = false; c.warteT = 0; this.v.einsteigen(c, [.42, c.v.seat?.y ?? .5, .55], 'taxi'); c.stop = false; this.v.goto(c, z.x, z.z); this.fahrt = { c, z, n, t: 0, phase: 'los' }; this.ctx.bus.emit('taxi:start', { ziel: z.id }); this.ctx.ui.objective?.({ de: `Taxi nach: ${z.name}. [${this.ctx.t(this.ctx.input.label('use'))}] vorher aussteigen` }); }
  fahren(dt) {
    const F = this.fahrt, { c } = F, { input, ui } = this.ctx; F.t += dt; if (F.t > .8 && input.pressed('use') && !ui.isOpen?.() && F.phase !== 'sprung') { input.eat('use'); F.raus = true; c.stop = true; } if (F.raus && c.u < .4 && c.mode === 'rail' || F.raus && F.t > 30) { this.ende(F.phase === 'ziel' ? F.n : Math.min(F.n, 4)); return; }
    if (F.phase === 'los' && F.t > 1.8 && !F.wort) { F.wort = true; ui.subtitle?.('Taxifahrer', aus(T.TAXI_FAHRT), 3600); } if (F.phase === 'los' && F.t > 5.5 && !F.raus) { F.phase = 'sprung'; this.sprung(F); }
    if (F.phase === 'ziel') { F.zt = (F.zt ?? 0) + dt; const j = c.path.indexOf(c.hold?.L); if (F.zt > .5 && (j < c.i || j === c.i && c.s > c.hold.s + 2.5)) F.vorbei = c.stop = true; if (F.vorbei && c.u < .15 || c.hold && c.u < .15 && c.seg === c.hold.L && Math.abs(c.s - c.hold.s) < 2 || F.zt > 22) this.ende(F.n); }
  }
  async sprung(F) {
    const { ui, world, sky } = this.ctx, N = this.v.net, { c, z } = F; await ui.fade?.(true, 500); if (this.fahrt !== F || c.off) { ui.fade?.(false, 300); return; } const q = N.nearest(z.x, z.z, 260), L = N.lane(q.d, 0), s = Math.max(2, Math.min(L.len - 2, N.project(L, z.x, z.z).s)); let d = q.d, S = s - 48; // Anlauf auf dem Weg davor
    const vor = (e) => { for (const a of N.r.adj[N.from(e)]) { const k = a.e.i * 2 + (a.dir > 0 ? 1 : 0); if (N.ok[k] && N.next(k).includes(e)) return k; } return -1; }; const kette = [d]; for (let i = 0; i < 6 && S < 1; i++) { const e = vor(d); if (e < 0) { S = 1; break; } d = e; S += N.edge(d).len; kette.unshift(d); } S = Math.max(1, Math.min(S, N.lane(d, 0).len - .5));
    const weg = Math.hypot(z.x - c.F.x, z.z - c.F.z); await world.loadAround?.(z.x, z.z, 600); if (this.fahrt !== F || c.off) { ui.fade?.(false, 300); return; } const o = N.at(N.lane(d, 0), S, {}); for (const e of [...this.v.cars]) if (e !== c && !e.fest) this.v.remove(e); this.v.sim.lift(c); c.route = { list: kette, i: 0 }; if (c.mode === 'phys') c.v.kinematic = true; this.v.stellen(c, d, 0, S, 8); c.route = { list: kette, i: 0 }; this.v.sim.replan(c); this.v.voll = 1.2; void o; for (const P of c.path) if (P === L) c.hold = { L, s: Math.max(s, P === c.seg ? c.s + 6 : 0) }; if (!c.hold) c.hold = { L, s };
    sky?.setHour?.(((sky.hour ?? 12) + weg / 30000) % 24); this.ctx.cam && (this.ctx.cam.yaw = c.heading); await new Promise((r) => setTimeout(r, 450)); F.phase = 'ziel'; F.zt = 0; ui.fade?.(false, 600);
  }
  ende(n) { const F = this.fahrt, { save, ui, bus } = this.ctx; const hat = (save.money ?? 0) >= n; if (hat) save.addMoney(-n, { de: 'Taxi' }); else save.addMoney(-(save.money ?? 0), { de: 'Taxi' }); ui.subtitle?.('Taxifahrer', hat ? aus(T.TAXI_ENDE).replace('{n}', n.toFixed(2).replace('.', ',')) : aus(T.TAXI_PLEITE), 3400); const c = F.c; c.hold = null; c.stop = true; this.v.aussteigen(); bus.emit('taxi:end', { ziel: F.phase === 'ziel' ? F.z.id : null }); setTimeout(() => { c.stop = false; c.fest = false; c.route = null; }, 2600); }
  ausgestiegen(r) { if (r.art !== 'taxi') return; const F = this.fahrt; this.fahrt = null; this.ctx.ui.objective?.(null); if (F) { this.sperr = F.c; setTimeout(() => { if (this.sperr === F.c) this.sperr = null; F.c.fest = false; }, 6000); } }
  verloren(c) { if (this.c === c) this.c = null; if (this.fahrt?.c === c) this.fahrt = null; }
}
