// Totalschaden: Nach dem zehnten richtig harten Aufprall fängt das Auto Feuer, sechs Sekunden später fliegt es in die Luft. Gezählt wird nur, wenn der Spieler selbst fährt, und nie im Rennen, in Missionen, Aufträgen oder Minispielen.
//   vehicles.feuer.zuende(v)   anzünden      v.kracher  harte Aufpralle bisher      v.brennt  Sekunden bis zum Knall      v.wrack  ausgebrannt, fährt nicht mehr
// Das eigene Auto steht nach einer Weile heil am Straßenrand, alle anderen Wracks verschwinden, wenn man weg ist. Rund um die Schule knallt nichts, da geht der Wagen einfach aus.
// Mitspieler sehen die Flammen (Schalter brennt im Zustandspaket) und den Knall (Nachricht knall). Ereignisse: auto:brennt {v}, auto:explodiert {v, x, y, z}
import * as THREE from 'three';
const HART = 9 /* m/s Tempoänderung, gut 30 km/h auf einen Schlag */, VOLL = 10, LUNTE = 6, RADIUS = 7, RUSS = '#141312', A = new THREE.Vector3(), rr = (a, b) => a + Math.random() * (b - a), eins = (l) => l[Math.random() * l.length | 0];
const VOR = { 5: ['Fünf Totalcrashs. Der TÜV hat gerade aufgelegt.', 'Halbzeit. Noch fünf solche Dinger, dann brennt die Kiste.'], 8: ['Es riecht nach Benzin. Zwei gehen vielleicht noch.', 'Da tropft was. Das ist kein Regen.'], 9: ['Einer noch, dann brennt er. Nur dass du Bescheid weißt.', 'Letzte Warnung: Noch so ein Ding und der geht hoch!'] };
const BUMM = ['Das zahlt keine Versicherung der Welt.', 'War eh kein TÜV mehr drauf.', 'Tja. Restwert: ein Aschenbecher.', 'Wittenberg hat schon Schlimmeres brennen sehen. Aber nicht viel.'], AUS = 'Direkt an der Schule knallt nichts. Er geht einfach aus. Kaputt ist er trotzdem.';

export class Feuer {
  constructor(ctx, V) { this.ctx = ctx; this.V = V; this.l = new Set(); this.w = new Set(); ctx.bus.on('vehicle:crash', (e) => { this._zaehl(e.v, e.force); }); for (const e of ['minigame:start', 'story:start', 'mission:start']) ctx.bus.on(e, () => this.leer()); }
  /** im Rennen, in Geschichten, Aufträgen und Minispielen geht nichts kaputt, was man noch braucht */
  _ruhe() { const { ctx } = this; return !!(ctx.rennen?.lauf || ctx.rennen?.phase || ctx.minigames?.active || ctx.story?.active || ctx.missionen?.lauf || ctx.jobs?.active || ctx.coup); }
  _zaehl(v, kraft) {
    const { ctx } = this; if (!v || v !== ctx.player?.vehicle || v.driver !== 'player' || v.kind !== 'car' && v.kind !== 'truck' || v.brennt > 0 || v.wrack || !(kraft >= HART) || this._ruhe()) return;
    const t = ctx.time.now; if (t - (v._kracht ?? -9) < 1.2) return; v._kracht = t; const n = v.kracher = (v.kracher ?? 0) + 1; if (n >= VOLL) this.zuende(v); else if (VOR[n]) ctx.ui.toast({ de: eins(VOR[n]) });
  }
  zuende(v) {
    if (!v || v.brennt > 0 || v.wrack) return; const { ctx } = this; v.brennt = LUNTE; v.health = Math.min(v.health, 10); this.l.add(v); v._fs = ctx.audio?.play?.('knistern', { pos: v.pos, vol: 1, loop: true });
    if (ctx.player.vehicle === v) ctx.ui.banner({ de: 'Der brennt! Raus da!' }, { de: `${ctx.t(ctx.input.label('use'))} drücken und weg vom Auto` }, { ms: 3200, art: 'rot' }); ctx.bus.emit('auto:brennt', { v });
  }
  /** Flammen aus der Haube, je länger, desto höher */
  _flammen(v, dt, k) {
    const f = this.V.fx, d = v.dims, h = v.def.hood; if (!f || (v.camDist ?? v.dist ?? 0) > 220) return; for (let n = dt * (26 + 40 * k) + Math.random(); n >= 1; n--) { const p = v.local(rr(-.42, .42) * d.w, (h?.[0] ?? .8) + rr(-.1, .15), k > .3 && Math.random() < .6 ? rr(-.4, .46) * d.l : (h?.[1] ?? -d.l * .36) + rr(-.5, .5), A); f.puff({ x: p.x, y: p.y, z: p.z, vx: v.vel.x * .6 + rr(-.5, .5), vy: rr(1.6, 3.4) * (.7 + k * .6), vz: v.vel.z * .6 + rr(-.5, .5), life: rr(.4, .85), s0: rr(.8, 1.3) * (.7 + k * .6), s1: .15, color: Math.random() < .3 ? '#ffd98a' : '#ff7a1e', a: .9, add: true, glow: 3, drag: 1.5 }); }
    if (Math.random() < dt * (10 + 8 * k)) { const p = v.local(rr(-.3, .3), 1.3, h?.[1] ?? -d.l * .36, A); f.puff({ x: p.x, y: p.y, z: p.z, vx: v.vel.x * .3 + rr(-.4, .4), vy: rr(2, 3.4), vz: v.vel.z * .3 + rr(-.4, .4), life: rr(1.6, 2.8), s0: .5, s1: rr(2, 3.4), color: '#2b2826', a: .5, drag: 1 }); }
  }
  _knall(v) {
    const { ctx, V } = this, P = ctx.player, W = ctx.waffe, p = { x: v.pos.x, y: v.pos.y + .6, z: v.pos.z }, drin = P.vehicle === v; this._still(v); if (drin) P.exit(true, true); const schule = !!W?._schule?.(p.x, p.z);
    Object.assign(v, { brennt: 0, wrack: true, enterable: false, health: 0, siren: false, lightMode: 'off', _farbe: v.color, color: RUSS, _wrT: 0 }); Object.assign(v.controls, { throttle: 0, steer: 0, brake: 1, handbrake: 1, horn: false }); this.l.delete(v); this.w.add(v);
    if (schule || !W?.flug) { for (let i = 0; i < 8; i++) V.fx?.smoke?.(p.x, p.y + .5, p.z, 0, 0, 1, '#3a3634'); ctx.audio?.play?.('metal', { pos: p, vol: .6 }); ctx.ui.toast({ de: AUS }); }
    else { W.flug.knall(p, RADIUS, { auto: true }); ctx.audio?.play?.('glass', { pos: p, vol: .8 }); ctx.zusammen?.raum?.sende?.({ k: 'knall', x: +p.x.toFixed(1), y: +p.y.toFixed(1), z: +p.z.toFixed(1) }); if (Math.hypot(P.pos.x - p.x, P.pos.z - p.z) < 60) setTimeout(() => ctx.ui.toast({ de: eins(BUMM) }), 1400); }
    ctx.bus.emit('auto:explodiert', { v, ...p });
  }
  _still(v) { v._fs?.stop?.(); v._fs = null; }
  /** Etwas anderes fängt an: Feuer aus, der Wagen bleibt heil genug zum Wegfahren */
  leer() { for (const v of this.l) { v.brennt = 0; v.kracher = 0; v.repair(); this._still(v); } this.l.clear(); }
  /** Das eigene Auto kommt heil zurück, fremde Wracks räumt jemand weg, sobald keiner hinsieht */
  _raeum(v, dt) {
    const { V, ctx } = this, p = ctx.player.pos, d = Math.hypot(v.pos.x - p.x, v.pos.z - p.z); v._wrT += dt; if (v._wrT < 26 && Math.random() < dt * 5 * (1 - v._wrT / 30)) { const q = v.local(rr(-.4, .4), 1, rr(-1, 1), A); V.fx?.smoke?.(q.x, q.y, q.z, 0, 0, 1, '#3a3836'); if (v._wrT < 12) this._flammen(v, dt * 3, .1); }
    if (v === V.own ? v._wrT < 20 || d < 40 && v._wrT < 60 : v._wrT < 25 || d < 70 && v._wrT < 240) return; this.w.delete(v); if (v !== V.own) return V.remove(v);
    const { world: w } = ctx; let r = null; for (const R of [120, 400, 1200]) if ((r = V.parking.spotNear(p.x, p.z, R))) break; r ??= w.roads.nearest(p.x, p.z, 4000, (e) => e.c >= 2 && e.c <= 4 && !e.br && !e.tu); if (!r) { this.w.add(v); v._wrT = 10; return; }
    Object.assign(v, { wrack: false, enterable: undefined, color: v._farbe, lightMode: 'auto', kracher: 0 }); v.repair(); v.wake(); v.place(r.x, r.z, r.heading); V._remember(v); const n = w.roads.streetName(r.x, r.z); ctx.ui.toast({ de: `Dein Auto ist zurück aus der Werkstatt${n ? `: ${n}` : ''}. Frag nicht, was das gekostet hat.` });
  }
  update(dt) {
    if (!(dt > 0)) return; for (const v of this.l) { if (v.removed) { this._still(v); this.l.delete(v); continue; } if (v.sinking > .5 || v.water > .5) { v.brennt = 0; v.kracher = 5; this._still(v); this.l.delete(v); this.ctx.ui.toast({ de: 'Zisch. Gelöscht. Dafür säuft er jetzt ab.' }); continue; } this._flammen(v, dt, 1 - v.brennt / LUNTE); v._fs?.setPos?.(v.pos); if ((v.brennt -= dt) <= 0) this._knall(v); }
    for (const v of this.V.gaeste) if (v.brennt > 0 && !v.removed) this._flammen(v, dt, .5); for (const v of this.w) if (v.removed) this.w.delete(v); else this._raeum(v, dt);
  }
}
export default function register(ctx, V) { V.feuer = new Feuer(ctx, V); }
