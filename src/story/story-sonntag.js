// Nach der Geschichte: Sonntags hat Käthe zu. Sie steht vor ihrem Stand am Markt, und wer sie anspricht, fährt mit ihr „außen rum": die große Runde der Ausfahrt, Käthe hinten drauf.
//
// new Sonntag(story): steht() stellt sie samt Marke hin und gibt das Aufräumen zurück (für story.marke) · los() Begrüßung, Fahrt, Abschied · morgen(los) der Morgen nach der Schlusskarte · unterwegs (bool): fährt mit oder geht gerade zurück · update(dt)
// Es gibt immer nur die eine Figur: Sie steigt auf, steht nach der Fahrt wieder da und geht notfalls zu Fuß zurück. Spielstand 'story:sonntag' = Zahl der zu Ende gefahrenen Runden.
import { FIGUREN } from './story-figuren.js';
import { schlaf } from './story-szene.js';
const { hypot, atan2, sin, cos, min } = Math, WER = 'kaethe', GOLD = '#d9a441', TEXT = 'Sonntag: mit Käthe außen rum', TEMPO = 1.35, dreh = (a) => atan2(sin(a), cos(a));
const ERSTES = ['Da bist du ja. Ich hab heute zu. Steht dran.', 'Außen rum. Hab ich gesagt, mach ich.'], WIEDER = ['Schon wieder Sonntag. Ich beschwer mich nicht.'], DANACH = 'Nächsten Sonntag andersrum.';

export class Sonntag {
  constructor(story) { this.story = story; this.ctx = story.ctx; this.p = null; this.faehrt = false; this.geht = null; this.lauf = 0; this.weg = []; }
  /** ihr Platz am Stand, Blick auf den Markt */
  get ort() { const m = this.ctx.landmarks?.byId?.markt, q = (m?.spots ?? m?.result?.spots ?? m?.spec?.spots)?.kaetheSteht; return Number.isFinite(q?.x) ? { x: q.x, z: q.z, h: q.heading ?? Math.PI } : { x: 18.4, z: 3.4, h: Math.PI }; }
  get unterwegs() { return this.faehrt || !!this.geht; }
  /** sitzt gerade hinten drauf */
  get sitzt() { return this.faehrt && !!this.p && !!this.ctx.vehicles?.list?.some((v) => v.sozius === this.p); }

  steht() { this.aus(); this.p = this.ctx.people.make({ ...FIGUREN[WER] }); this.ctx.scene.add(this.p.object3d); this._hin(); return () => this.aus(); }
  aus() {
    this.lauf++; this.faehrt = false; this.geht = null; this._frei(); this.ctx.player?.unlock?.('sonntag'); const { p } = this; this.p = null; if (!p) return;
    this.ctx.vehicles?.list?.find((v) => v.sozius === p)?.pillion?.(null); p.dispose();
  }
  /** steht am Stand und ist ansprechbar */
  _hin() {
    this._frei(); this.geht = null; const { ctx, ort: q } = this, { world, ui, interact } = ctx, y = world.ground(q.x, q.z, world.height(q.x, q.z) + .4).y, o = this.p.object3d; o.position.set(q.x, y, q.z); o.rotation.set(0, q.h, 0); this.p.setSpeed(0); this.p.play('idle');
    this._koerper(true); ui.marker('story:next', { x: q.x, y: y + 2.3, z: q.z, label: { de: TEXT }, color: GOLD, icon: 'story' });
    this.weg = [() => ui.marker('story:next', null), interact.add({ x: q.x, z: q.z, r: 3.5, key: 'talk', prio: 2, label: { de: TEXT }, enabled: () => !this.faehrt && !this.story.active && !ctx.minigames?.active && !ctx.jobs?.active, action: () => this.los() })];
  }
  _frei() { for (const f of this.weg) f(); this.weg = []; this._koerper(false); }
  _koerper(an) { const w = this.ctx.world, o = this.p?.object3d.position; if (this.k) w.removeCollider(this.k); this.k = an && o ? w.addCollider({ type: 'circle', x: o.x, z: o.z, r: .3, y0: o.y - .2, y1: o.y + 1.6, kind: 'person' }) : null; }
  sage(text) { const ms = 1300 + text.length * 58; this.p?.speak(ms / 1000 * .85); return this.ctx.ui.subtitle(WER, text, ms); }

  /** Begrüßung, dann die große Runde; wartet, bis Fahrt, Ansichtskarte und „Noch mal" vorbei sind */
  async los() {
    const { ctx, p } = this, { minigames: M, player: P, save, ui } = ctx; if (!p || this.faehrt || this.geht || this.story.active || M?.active || ctx.jobs?.active) return false;
    const lauf = ++this.lauf, da = () => lauf === this.lauf, mal = save.get('story:sonntag', 0); this.faehrt = true; ui.marker('story:next', null);
    P.lock?.('sonntag'); p.play('talk'); try { for (const z of mal ? WIEDER : ERSTES) { await this.sage(z); if (!da()) return false; } } finally { if (da()) P.unlock?.('sonntag'); }
    this._frei(); const r = await M.start('ausfahrt', { strecke: 'gross', mit: p }); if (!da()) return false; let ruhe = 0, andere = false;
    while (ruhe < 8 && !andere) { await schlaf(100); if (!da()) return false; const a = M.active; andere = !!a && a.opt?.mit !== p; ruhe = a || ui.isOpen?.() || P.locked ? 0 : ruhe + 1; }
    if (r && !r.failed) { save.set('story:sonntag', mal + 1); if (!andere) { await this.sage(DANACH); if (!da()) return false; } }
    this.faehrt = false; const q = this.ort, o = p.object3d; if (!andere && hypot(o.position.x - q.x, o.position.z - q.z) > 1.5) { this.geht = { t: 0, um: 0, allein: 0 }; p.lookAt(null); } else this._hin(); return true;
  }

  /** Sonntag früh am Markt, vor ihrem Stand; los = gleich losfahren */
  async morgen(los) {
    const { ctx, ort: q } = this, { ui, player: P, sky, world } = ctx, h = .25; P.lock?.('sonntag');
    try { await ui.fade(true, 500); if (P.vehicle) P.exit?.(true, true); P.teleport(q.x + .8, q.z + 3.1, h); if (ctx.cam) ctx.cam.yaw = h; sky.setHour?.(9.5); sky.setWeather?.('clear'); await world.loadAround?.(q.x, q.z, 700); this.story.marke(); P.lock?.('sonntag'); await ui.fade(false, 600); } finally { P.unlock?.('sonntag'); }
    if (los) this.los();
  }

  update(dt) {
    const { ctx, p } = this; if (!p || this.sitzt) return; const o = p.object3d, P = ctx.player, pos = P?.vehicle?.pos ?? P?.pos, a = ctx.minigames?.active; if (!pos) return; // hinten drauf bewegt sie das Fahrzeug
    const d = hypot(pos.x - o.position.x, pos.z - o.position.z), fremd = !!a && a.opt?.mit !== p; o.visible = d < 260 && !fremd; if (this.weg.length && fremd === !!this.k) this._koerper(!fremd); // in anderen Spielen ist sie nicht da
    if (this.geht) this._geht(dt, d); else p.lookAt(d < 9 && !a ? P.person ?? P : null); if (o.visible && this.p) p.update(dt);
  }
  /** zu Fuß zurück zum Stand. Sieht niemand hin, geht es schneller */
  _geht(dt, d) {
    const G = this.geht, o = this.p.object3d, q = this.ort, W = this.ctx.world, dx = q.x - o.position.x, dz = q.z - o.position.z, l = hypot(dx, dz); G.t += dt; G.allein = d < 70 && this._imBild(o.position) ? 0 : G.allein + dt; if (l < .5 || G.allein > 3 || G.t > 60) return this._hin();
    const h = atan2(-dx, -dz) + G.um, x = o.position.x - sin(h) * TEMPO * dt, z = o.position.z - cos(h) * TEMPO * dt, c = W.collideCircle(x, z, .3, o.position.y, 1.6, .4); G.um = c.hit && hypot(c.x - x, c.z - z) > .01 ? min(1.9, G.um + dt * 2.5) : G.um * (1 - min(1, dt * .7));
    o.position.set(c.x, W.ground(c.x, c.z, o.position.y + .3, .5).y, c.z); o.rotation.y += dreh(h - o.rotation.y) * min(1, dt * 6); this.p.setSpeed(TEMPO);
  }
  _imBild(v) { const k = (this._k ??= v.clone()).copy(v); k.y += 1; k.project(this.ctx.camera); return k.z < 1 && Math.abs(k.x) < 1.05 && Math.abs(k.y) < 1.1; }
}
