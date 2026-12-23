// Werkzeug für alle Jobs. Ein Job ist eine async-Funktion lauf(s), die mit diesen Helfern in einer Endlosschleife Aufträge stellt. Bricht die Schicht ab, platzen alle Wartenden mit Schluss.
//
// s = Schicht: { v (Dienstfahrzeug), runde, lohn, trink, kombo 1..3, fehler 0..3, ruhe 0..1 (Fahrstil seit s.neu()), rummsN }
//   await s.dienstwagen(typen, {wo:{x,z,h}, farbe, text})   Fahrzeug holen (sitzt man schon in einem passenden, gilt das)
//   await s.hin({x,z,y?,r,label,text,zeit?,halt=true,fuss?,icon,bei?(dt),abbruch?(sek über die Zeit)}) -> {zeit, rest, spaet}
//   await s.halte(sek, text)   stehen bleiben;  await s.warte(sek);  await s.bis(fn, sek?) -> bool
//   s.sag(name, text, ms)   s.neu() (Fahrstil und Rempler auf null)   s.gut({lohn, trink, text}) Auftrag fertig   s.patzer(text)   s.zeile(id, {label,value,bar,warn}|null) HUD
//   s.figur({outfit, x, z, h, …}) -> Leute-Figur;  await s.rein(f, platz)  steigt ein und sitzt sichtbar;  s.raus(f, {x,z})   s.weg(f)
//   s.bord(x, z, min, max, {fuss}) -> {x, z, h, s: {x,z,heading} (Straße), name, weg (m)} | null   s.strecke(a, b) -> m
//   s.ding(obj) (räumt sich selbst weg), s.merke(fn)
import { Leute } from '../life/traffic-leute.js';
const { hypot, abs, min, max, random, PI, cos, sin, round, floor, atan2 } = Math, wrap = (a) => a - 2 * PI * Math.round(a / (2 * PI));
export class Schluss extends Error { constructor(art) { super('Schicht vorbei: ' + art); this.art = art; } }
export const uhr = (s) => { s = max(0, Math.ceil(s)); return `${floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const SITZ = { taxi: [.38, .48, .86], bus: [.72, 1.02, .4], krankenwagen: [.36, .84, -1.1], golfcart: [.27, .72, .28], motorboot: [.42, .53, .46], limousine: [.38, .48, .86], pickup: [.42, .78, -.42] };

export class Schicht {
  constructor(sys, job) {
    this.sys = sys; this.ctx = sys.ctx; this.job = job; this.runde = 0; this.lohn = 0; this.trink = 0; this.kombo = 1; this.beste = 1; this.fehler = 0; this.zeit = 0; this.offen = new Set(); this.aufr = []; this.zeilen = new Map(); this.ruhe = 1; this.rummsN = 0; this.rummsT = 0; this.v = null; this.hx = 0; this.hz = 0; this.leute = new Leute(this.ctx, (x, y, z) => { const p = this.ctx.player.pos; return hypot(p.x - x, p.z - z) > 60; });
    const b = this.ctx.bus, an = (e, f) => this.aufr.push(b.on(e, f)); an('vehicle:crash', (e) => { if (e?.v === this.v && this.ctx.player.vehicle === this.v && e.force > 2.4) this.rumms(e.force); }); an('story:start', () => this.ende('story')); an('minigame:start', () => { this.pausiert = true; }); an('minigame:end', () => { this.pausiert = false; });
  }
  // --- Ablauf ---
  prom(fn) { return new Promise((ok, nein) => { if (this.schluss) return nein(this.schluss); const e = { ok: (x) => { this.offen.delete(e); ok(x); }, nein: (x) => { this.offen.delete(e); nein(x); }, tick: null }; this.offen.add(e); fn(e); }); }
  async los() { try { await this.job.lauf(this); } catch (e) { if (!(e instanceof Schluss)) { console.error('[job] ' + this.job.id, e); this.ctx.ui.toast({ de: 'Der Chef hat den Faden verloren. Schicht beendet, Lohn bleibt.' }); this.schluss ??= new Schluss('fehler'); } } finally { this.raeume(); this.sys.vorbei(this); } }
  ende(art = 'feierabend') { if (this.schluss) return; this.schluss = new Schluss(art); for (const e of [...this.offen]) e.nein(this.schluss); }
  raeume() { const { ui, map } = this.ctx; for (const f of this.aufr.splice(0)) try { f(); } catch (e) { console.warn('[job]', e); } this.leute.leeren(); ui.hud?.('job', null); ui.objective?.(null); ui.marker?.('job', null); ui.stat?.('job', null); map?.clearRoute?.(); if (this.v && !this.v.removed) { this.v.jobT = 90; this.v.siren = false; } }
  merke(fn) { this.aufr.push(fn); return fn; } ding(o) { this.ctx.scene.add(o); this.merke(() => o.removeFromParent()); return o; }
  update(dt) {
    if (this.pausiert || this.schluss) return; this.zeit += dt; this.rummsT -= dt; const v = this.v; if (v && this.ctx.player.vehicle === v && dt > 0) { const ax = (v.vel.x - this.hx) / dt, az = (v.vel.z - this.hz) / dt; this.ruck = (this.ruck ?? 0) + (min(30, hypot(ax, az)) - (this.ruck ?? 0)) * min(1, dt * 5); const u = this.ruck - (this.empfindlich ?? 5.2); if (u > 0) this.ruhe = max(0, this.ruhe - u * dt * .05); else this.ruhe = min(1, this.ruhe + dt * .004); this.hx = v.vel.x; this.hz = v.vel.z; }
    this.leute.update(dt); for (const e of [...this.offen]) e.tick?.(dt); if (v?.removed || v?._sunk) { if (!this.untergang) { this.untergang = true; this.ctx.ui.toast({ de: 'Der Dienstwagen ist weg. Das wird ein kurzes Gespräch mit dem Chef.' }); this.ende('weg'); } } if ((this.ht = (this.ht ?? 0) - dt) <= 0) { this.ht = .2; this.hud(); }
  }
  hud() { const g = this.ctx.ui.geld ?? ((n) => n.toFixed(2) + ' €'), Z = [{ label: { de: 'Lohn' }, value: g(this.lohn + this.trink) }, { label: { de: 'Kombo' }, value: `×${this.kombo.toFixed(2).replace(/0$/, '').replace(/\.0?$/, '').replace('.', ',')}`, bar: (this.kombo - 1) / 2 }]; if (this.fehler) Z.push({ label: { de: 'Patzer' }, value: `${this.fehler} von 3`, warn: this.fehler > 1 }); for (const z of this.zeilen.values()) Z.push(z); this.ctx.ui.hud?.('job', Z); }
  zeile(id, z) { if (z) this.zeilen.set(id, z); else this.zeilen.delete(id); }
  warte(sek) { return this.prom((e) => { e.tick = (dt) => { if ((sek -= dt) <= 0) e.ok(); }; }); }
  bis(fn, sek = 1e9) { return this.prom((e) => { e.tick = (dt) => { if (fn(dt)) e.ok(true); else if ((sek -= dt) <= 0) e.ok(false); }; }); }
  sag(name, text, ms) { return this.ctx.ui.subtitle?.(name, { de: text }, ms ?? 1500 + text.length * 48); }

  // --- Lohn, Kombo, Patzer ---
  neu() { this.ruhe = 1; this.rummsN = 0; }
  rumms(f) { if (this.rummsT > 0) return; this.rummsT = 1.1; this.rummsN++; this.ruhe = max(0, this.ruhe - min(.35, f * .035)); if (this.kombo > 1) { if (this.ctx.shop?.schutz?.()) return; this.kombo = 1; this.ctx.ui.toast({ de: 'Rempler. Die Kombo ist wieder bei eins.' }, { icon: 'warnung' }); this.ctx.audio?.play?.('fail', { vol: .25 }); } this.beiRumms?.(f); }
  gut({ lohn = 0, trink = 0, text, titel }) {
    const { save, ui, audio, shop, bus } = this.ctx, L = round(lohn * this.kombo * (shop?.lohnfaktor?.() ?? 1) * 10) / 10, T = round(trink * (shop?.trinkgeldfaktor?.() ?? 1) * 10) / 10, k = round(this.kombo * 100) / 100; this.runde++; this.lohn += L; this.trink += T; save.addMoney(L + T, 'job:' + this.job.id); audio?.play?.('cash', { vol: .5 }); if (this.rummsN === 0) this.kombo = min(3, round((this.kombo + (this.job.schritt ?? .25)) * 100) / 100); this.beste = max(this.beste, this.kombo); bus.emit('job:kombo', { mal: this.kombo }); const g = ui.geld ?? ((n) => n + ' €'); ui.toast({ de: `${titel ?? 'Erledigt'}: ${g(L)}${k > 1 ? ` (Kombo ×${String(k).replace('.', ',')})` : ''}${T ? `, Trinkgeld ${g(T)}` : ''}.${text ? ' ' + text : ''}` }, { icon: 'muenze', ms: 5200 }); this.neu(); bus.emit('job:auftrag', { id: this.job.id, runde: this.runde, lohn: L + T });
  }
  patzer(text) { this.fehler++; this.kombo = 1; this.ctx.audio?.play?.('fail', { vol: .4 }); this.ctx.ui.toast({ de: `${text} Patzer ${this.fehler} von 3.` }, { icon: 'warnung', ms: 5200 }); this.neu(); if (this.fehler >= 3) { this.ende('patzer'); throw this.schluss; } }
  /** 0 am Anfang, nähert sich 1: Schwierigkeit */
  get schwer() { return 1 - 1 / (1 + this.runde * .16); }

  // --- Wege ---
  strecke(a, b, mode = 'car') { const p = this.ctx.world.roads.route(a.x, a.z, b.x, b.z, mode); if (!p) return null; let l = 0; for (let i = 1; i < p.length; i++) l += hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z); return l; }
  /** Platz am Straßenrand in einem Entfernungsband, mit dem Auto erreichbar */
  bord(x, z, von, bis, { fuss = false, klasse = [2, 6], breit = 3.4 } = {}) {
    const { world } = this.ctx, R = world.roads; for (let n = 0; n < 44; n++) {
      const a = random() * 2 * PI, d = von + random() * (bis - von), q = R.nearest(x + cos(a) * d, z + sin(a) * d, 90, (e) => e.c >= klasse[0] && e.c <= klasse[1] && !e.br && !e.tu && e.len > 26 && e.w >= breit); if (!q || q.s < 6 || q.edge.len - q.s < 6) continue; const D = hypot(q.x - x, q.z - z); if (D < von * .7 || D > bis * 1.25 || abs(q.x) > 4950 || q.z < -3950 || q.z > 3450) continue;
      for (const k of random() < .75 ? [1, -1] : [-1, 1]) { const o = q.edge.w / 2 + 1, X = q.x + cos(q.heading) * o * k, Z = q.z - sin(q.heading) * o * k; if (world.waterLevel(X, Z) != null || world.buildingAt(X, Z) || world.collideCircle(X, Z, .42, world.height(X, Z), 1.7, .3).hit) continue; const weg = this.strecke({ x, z }, { x: q.x, z: q.z }); if (weg == null || weg > bis * 2.6) continue; void fuss; return { x: X, z: Z, h: atan2(-(q.x - X), -(q.z - Z)), s: { x: q.x, z: q.z, heading: q.heading, edge: q.edge }, name: R.name(q.edge) || 'einer Seitenstraße', weg }; }
    } return null;
  }
  hin({ x, z, y, r = 8, label, text, zeit, halt = true, fuss = false, icon = 'ziel', bei, abbruch = 45, weg = true, farbe = '#d9a441', objekt }) {
    const { ui, map, player, world, audio } = this.ctx, h = y ?? world.height(x, z); ui.objective?.({ text: { de: text }, title: { de: this.job.titel } }); ui.marker?.('job', { x, y: h + 2.6, z, label: { de: label }, color: farbe, icon, edge: true, max: 1e5, ...(objekt ? { object3d: objekt } : null) }); if (weg) map?.setRoute?.(x, z, { label: { de: label }, eigen: true }); let t = 0, warn = false;
    return this.prom((e) => { const fertig = (o) => { this.zeile('zeit', null); ui.marker?.('job', null); if (weg) map?.clearRoute?.(); e.ok(o); }; e.tick = (dt) => {
      t += dt; const rest = zeit != null ? zeit - t : null; if (rest != null) { this.zeile('zeit', { label: { de: rest >= 0 ? 'Zeit' : 'Zu spät' }, value: uhr(abs(rest)), bar: max(0, rest / zeit), warn: rest < 10 }); if (rest < 10 && !warn) { warn = true; audio?.play?.('tick', { vol: .4 }); } if (rest < -abbruch) return fertig({ zeit: t, rest, spaet: true, weg: true }); } bei?.(dt, rest);
      const p = player.vehicle ? player.vehicle.pos : player.pos, d = hypot(p.x - x, p.z - z); if (d > r || (fuss ? player.vehicle : this.v && player.vehicle !== this.v) || abs(p.y - h) > 5) return; if (halt && !fuss && abs(player.vehicle?.speed ?? 0) > (this.v?.kind === 'boat' ? 1.8 : .9)) return; fertig({ zeit: t, rest: rest ?? 1e9, spaet: rest != null && rest < 0 }); }; });
  }
  async halte(sek, text) { const { ui } = this.ctx; let t = 0; await this.bis((dt) => { const s = abs(this.ctx.player.vehicle?.speed ?? 0); t = s < 1.1 ? t + dt : max(0, t - dt * 2); ui.stat?.('job', { label: { de: text }, value: t / sek, icon: 'uhr', color: '#d9a441' }); return t >= sek; }); ui.stat?.('job', null); }

  // --- Dienstwagen und Leute ---
  async dienstwagen(typen, { wo, farbe, text } = {}) {
    typen = [typen].flat(); const { player, vehicles, ui } = this.ctx, passt = (v) => v && typen.includes(v.type) && !this.ctx.traffic?.riding; if (passt(player.vehicle)) { this.v = player.vehicle; this.v.temp = false; } else {
      const p = player.pos, D = vehicles.types?.[typen[0]]?.dims ?? { l: 4.5, w: 1.8 }, gross = D.l > 5.2, leer = (q) => !vehicles.nearest(q.x, q.z, D.l / 2 + 1.6); let o = wo && hypot(wo.x - p.x, wo.z - p.z) < 260 ? { x: wo.x, z: wo.z, heading: wo.h } : null; if (o && !leer(o)) o = null; if (!o && !gross) o = vehicles.parking?.spotNear?.(p.x, p.z, 160); o ??= this.randplatz(p.x, p.z, D, leer) ?? { x: p.x + 4, z: p.z, heading: 0 };
      this.v = vehicles.spawn(typen[0], o.x, o.z, o.heading ?? 0, { temp: false, color: farbe }); if (!this.v) throw new Error('kein Fahrzeug ' + typen[0]);
    } this.v.owned = true; return this.steigEin(this.v, text ?? 'Hol den Dienstwagen.');
  }
  /** freier Platz am rechten Fahrbahnrand in der Nähe, lang genug für das Fahrzeug */
  randplatz(x, z, D, leer) { const { world } = this.ctx; for (let n = 0; n < 40; n++) { const a = random() * 2 * PI, d = 14 + n * 4, q = world.roads.nearest(x + cos(a) * d, z + sin(a) * d, 60, (e) => e.c >= 2 && e.c <= 6 && !e.br && !e.tu && e.w > (D.l > 5.2 ? 5 : 3.4) && e.len > D.l + 10); if (!q || q.s < D.l / 2 + 4 || q.edge.len - q.s < D.l / 2 + 4) continue; const o = q.edge.w / 2 - D.w / 2 - .3, X = q.x + cos(q.heading) * o, Z = q.z - sin(q.heading) * o, h = q.heading, frei = (l) => !world.collideCircle(X - sin(h) * l, Z - cos(h) * l, D.w / 2, world.height(X, Z), 2, .4).hit; if (leer({ x: X, z: Z }) && frei(0) && frei(D.l / 2 - .6) && frei(-D.l / 2 + .6)) return { x: X, z: Z, heading: h }; } return null; }
  /** Marker auf ein stehendes Fahrzeug, bis man drinsitzt */
  async steigEin(v, text) { const { player, ui, map } = this.ctx; v.jobT = null; v.temp = false; this.v = v; if (player.vehicle !== v) { ui.objective?.({ text: { de: text }, title: { de: this.job.titel } }); ui.marker?.('job', { x: v.pos.x, y: v.pos.y + v.dims.h + .9, z: v.pos.z, label: { de: 'Einsteigen' }, color: '#d9a441', icon: v.kind === 'boat' ? 'boot' : 'auto', edge: true, max: 1e5 }); map?.setRoute?.(v.pos.x, v.pos.z, { label: { de: 'Dienstfahrzeug' }, eigen: true }); await this.bis(() => player.vehicle === v); ui.marker?.('job', null); map?.clearRoute?.(); } this.hx = v.vel.x; this.hz = v.vel.z; return v; }
  /** Dialog mit Antworten; bricht sauber ab, wenn die Schicht endet */
  async frage(o) { const p = Promise.resolve(this.ctx.ui.dialog({ name: { de: o.name }, text: { de: o.text }, options: o.options })); let i = null, da = false; p.then((x) => { i = x; da = true; }, () => { da = true; }); this.dialogT = true; try { await this.bis(() => da); } finally { this.dialogT = false; } if (this.schluss) throw this.schluss; return i ?? -1; }
  figur(o) { return this.leute.add({ fest: true, weg: 1e9, ...o }); }
  weg(f) { if (f && !f.tot) { f.sitzt = false; this.leute.weg(f); } }
  /** läuft zum Wagen und setzt sich hinein. platz: [x, y, z] im Fahrzeug, sonst Beifahrer oder Rückbank */
  async rein(f, platz, tempo = 1.7) {
    const v = this.v; if (!f || f.tot) return; const P = platz ?? SITZ[v.type] ?? [-(v.seat?.x ?? -.35), v.seat?.y ?? .5, v.seat?.z ?? 0], q = this.neben(v, P[0], P[2]); let da = false; if (v.kind === 'boat') await this.warte(.6); else { f.nah = .5; this.leute.gehe(f, q, () => { da = true; }, tempo); await this.bis(() => da || f.tot, 7); } this.ctx.audio?.play?.('door', { pos: v.pos, vol: .5 }); const i = this.leute.l.indexOf(f); if (i >= 0) this.leute.l.splice(i, 1); const o = f.p.object3d; o.removeFromParent(); v.object3d.add(o); o.position.set(P[0], P[1] - .36, P[2]); o.rotation.set(0, P[3] ?? 0, 0); f.p.setSpeed?.(0); f.p.play?.('sit', { seat: .36 }); f.sitzt = true; const z = (this.sitzer ??= new Set()); z.add(f); f.lauf = this.merke(() => { if (f.sitzt) { o.removeFromParent(); f.p.dispose?.(); f.tot = true; } }); if (!this.sitzTick) { this.sitzTick = true; this.offen.add({ tick: (dt) => { for (const g of this.sitzer) if (g.sitzt) g.p.update?.(dt); }, nein() {}, ok() {} }); }
  }
  neben(v, x, z) { const s = Math.sign(x || 1) * (v.dims.w / 2 + .45), h = v.heading; return { x: v.pos.x + cos(h) * s + sin(h) * z, z: v.pos.z - sin(h) * s + cos(h) * z }; }
  raus(f, ziel, text) { const v = this.v; if (!f?.sitzt) return; f.sitzt = false; this.sitzer?.delete(f); const o = f.p.object3d, q = this.neben(v, o.position.x, o.position.z); o.removeFromParent(); this.ctx.scene.add(o); Object.assign(f, { x: q.x, z: q.z, y: v.pos.y, yt: v.pos.y, h: v.heading, ht: v.heading, g: 0, t: 0, fest: false, weg: 9 }); f.p.play?.('idle'); this.leute.l.push(f); this.leute.stellen(f); this.ctx.audio?.play?.('door', { pos: v.pos, vol: .5 }); if (text) f.p.say?.(text, 3.4); const a = ziel ? atan2(ziel.x - q.x, ziel.z - q.z) : v.heading + PI / 2; this.leute.gehe(f, ziel ? { x: ziel.x + sin(a) * 3, z: ziel.z + cos(a) * 3 } : { x: q.x - sin(a) * 8, z: q.z - cos(a) * 8 }, null, 1.5); }
}
void wrap;
