// Der Helfer „s", mit dem Kapitel geschrieben werden. Beschreibung aller Aufrufe: Kopf von story.js.
import { lesezeit, lesezeitKnapp } from '../ui/lesezeit.js';
import { figur } from './story-figuren.js';
import { t } from '../core/i18n.js';
import { Karten } from './story-karten.js';
import { Schwan } from './story-schwan.js';
import { requisit } from './story-requisiten.js';
import { jagd, beschatten, tore, starter } from './story-jagd.js';
import { Wege } from './story-wege.js';

/** Beendet laufende Schritte von außen. art: 'ende' (Kapitel aus), 'neu' (Schritt noch mal), 'weiter' (Schritt überspringen) */
export class Stopp extends Error { constructor(art, text) { super('story:' + art); this.art = art; this.text = text; } }
const still = () => {}, hyp = Math.hypot, klemm = (v, a, b) => v < a ? a : v > b ? b : v, winkel = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const P = (p) => Array.isArray(p) ? { x: p[0], z: p[p.length - 1], y: p.length > 2 ? p[1] : undefined } : p;
const GOLD = '#d9a441', ERINNERUNG = ['Geh ruhig weiter spazieren. Die Geschichte wartet. Sie hat nur noch nichts gegessen.', 'Kleine Erinnerung: Da war noch was.', 'Schöne Gegend hier. Das Ziel liegt trotzdem woanders.', 'Niemand drängelt. Ich räuspere mich nur.'];

/** Eine Figur in der Szene. Hüllt people.make() ein: play, say, lookAt, hold wie dort; dazu gehen, folgen, mitfahren. */
export class Figur {
  constructor(s, id, o) {
    const d = this.def = { ...figur(id), ...o, name: o.name ?? figur(id).name }; this.s = s; this.id = id; this.name = t(d.name); this.heading = 0; this.anim = o.anim ?? 'idle'; this.weg = null; this.folgt = null; this.sitz = null; this.aus = false;
    this.person = s.ctx.people.make({ seed: d.seed, outfit: d.outfit, color: d.color, height: d.height, hat: d.hat, female: d.female, age: d.age, ...(d.figur || d.fat != null || d.skin || d.hair != null || d.beard != null || d.glasses ? { figur: d.figur, fat: d.fat, skin: d.skin, hair: d.hair, hairColor: d.hairColor, beard: d.beard, glasses: d.glasses, aussehen: d.aussehen, winter: d.winter } : {}) }); this.object3d = this.person.object3d; this.object3d.name = 'figur:' + id; s.wurzel.add(this.object3d); this.krumen = [];
  }
  get pos() { return this.object3d.position; } get x() { return this.pos.x; } get z() { return this.pos.z; } get y() { return this.pos.y; }
  play(a, o) { if (!o?.once) this.anim = a; this.person.play(a, o); return this; }
  say(text, sek = 3) { this.person.say?.(t(text), sek); return this; }
  lookAt(v) { this.blick = v; this.person.lookAt?.(v); return this; }
  hold(o, hand) { this.person.hold?.(o, hand); return this; }
  setSpeed(v) { this.person.setSpeed?.(v); return this; }
  setVisible(v) { this.aus = !v; this.object3d.visible = v; this.#koerper(v); return this; }
  update(dt) { /* macht die Szene */ }
  dreh(zu) { const p = P(zu.pos ?? zu); this.ziel = Math.atan2(-(p.x - this.x), -(p.z - this.z)); return this; }
  stelle(o) {
    const s = this.s; this.#absteigen(); this.weg?.ok?.(); this.weg = null; this.sitz = null; let { x, z } = o;
    if (x == null) return this; if (!o.genau) ({ x, z } = s.frei(x, z, .45)); const y = o.y ?? s.y(x, z); this.object3d.position.set(x, y, z);
    const p = s.pos; this.heading = o.heading ?? Math.atan2(-(p.x - x), -(p.z - z)); this.ziel = null; this.fest = o.heading; this.object3d.rotation.y = this.heading; this.anim = o.anim ?? this.anim ?? 'idle'; this.person.setSpeed?.(0); this.person.play(this.anim); if (o.hold) this.hold(o.hold); if (o.sichtbar != null) this.setVisible(o.sichtbar); else this.#koerper(!this.aus); return this;
  }
  #koerper(an) { const w = this.s.ctx.world; if (this.col) { w.removeCollider(this.col); this.col = null; } if (an && !this.weg && !this.folgt && !this.sitz) this.col = w.addCollider({ type: 'circle', x: this.x, z: this.z, r: .3, y0: this.y - .2, y1: this.y + 1.8, kind: 'person' }); }
  /** läuft die Punkte ab; ok() am Ende */
  gehe(pts, speed, ok, o = {}) { this.#absteigen(); this.weg?.ok?.(); this.sitz = null; this.folgt = null; this.weg = { pts: pts.map(P), i: 0, v: speed, ok, o }; this.#koerper(false); this.lookAt(null); this.person.setSpeed?.(speed); }
  halt() { const w = this.weg; this.weg = null; this.person.setSpeed?.(0); this.person.play(this.anim); this.#koerper(!this.aus); w?.ok?.(); }
  folge(an, dist = 2.4) { this.#absteigen(); this.weg = null; this.sitz = null; this.folgt = an ? { dist } : null; this.krumen.length = 0; this.#koerper(!an && !this.aus); if (!an) { this.person.setSpeed?.(0); this.person.play(this.anim); } return this; }
  /** fährt bei v mit; versatz im Fahrzeug, Voreinstellung hinter dem Fahrersitz. Auf der Schwalbe sitzt sie als richtiger Sozius (v.pillion) */
  mitfahren(v, versatz) { this.#absteigen(); this.weg = null; this.folgt = null; this.sitz = v && { v, o: versatz, soz: !versatz && !!v.pillion }; if (this.sitz?.soz) { this.#koerper(false); this.person.setSpeed?.(0); v.pillion(this.person); return this; } this.#koerper(false); this.person.setSpeed?.(0); if (v) this.person.play('sit'); else { this.person.play(this.anim); } return this; }
  #absteigen() { const z = this.sitz; if (!z?.soz) return; this.sitz = null; if (z.v.sozius === this.person) z.v.pillion(null); this.s.wurzel.add(this.object3d); this.heading = this.object3d.rotation.y; }
  tick(dt) {
    const o = this.object3d, s = this.s; if (this.sitz) return this.#sitzen(dt);
    if (this.folgt) this.#folgen(dt);
    const w = this.weg; if (w) { const z = w.pts[w.i], dx = z.x - o.position.x, dz = z.z - o.position.z, d = hyp(dx, dz), v = w.warten ? 0 : w.v; if (w.warten !== w.war) { w.war = w.warten; this.person.setSpeed?.(v); if (!v) this.person.play('idle'); }
      if (v) { this.ziel = d > .05 ? Math.atan2(-dx, -dz) : this.ziel; const l = Math.min(d, v * dt); if (d > .001) { o.position.x += dx / d * l; o.position.z += dz / d * l; } if (d < Math.max(.25, v * dt * 1.2) && ++w.i >= w.pts.length) { if (w.o.heading != null) this.ziel = w.o.heading; if (w.o.anim) this.anim = w.o.anim; this.halt(); } }
      o.position.y += (s.ctx.world.ground(o.position.x, o.position.z, o.position.y + .2, .7).y - o.position.y) * Math.min(1, dt * 12); }
    else if (!this.fest && !this.folgt && this.def.wach !== false && !this.ruhig) { const p = s.pos, d = hyp(p.x - this.x, p.z - this.z); if (d < 6 && this.ziel == null && Math.abs(winkel(Math.atan2(-(p.x - this.x), -(p.z - this.z)) - this.heading)) > 1) this.dreh(p); }
    if (this.ziel != null) { const a = winkel(this.ziel - this.heading); this.heading += a * Math.min(1, dt * 7); if (Math.abs(a) < .03 && !w) this.ziel = null; } o.rotation.y = this.heading;
    const k = s.ctx.camera.position, fern = (k.x - o.position.x) ** 2 + (k.z - o.position.z) ** 2 > 260 ** 2; o.visible = !this.aus && !fern; if (o.visible) this.person.update?.(dt);
  }
  #folgen(dt) {
    const p = this.s.pos, o = this.object3d.position, K = this.krumen, l = K[K.length - 1], fz = this.s.ctx.player.mode === 'vehicle'; if (!l || hyp(p.x - l.x, p.z - l.z) > .9) K.push({ x: p.x, z: p.z }); const d = hyp(p.x - o.x, p.z - o.z);
    if (d > 45 && !fz) { const h = this.s.ctx.cam?.yaw ?? this.s.ctx.player.heading, f = this.s.frei(p.x + Math.sin(h) * 7, p.z + Math.cos(h) * 7, .45); o.set(f.x, this.s.y(f.x, f.z), f.z); K.length = 0; return; }
    let v = 0; while (K.length && hyp(K[0].x - o.x, K[0].z - o.z) < .6) K.shift(); if (K.length && d > this.folgt.dist) { const z = K[0], dx = z.x - o.x, dz = z.z - o.z, n = hyp(dx, dz) || 1; v = klemm((d - this.folgt.dist) * 1.6 + 1, 1.2, 8); o.x += dx / n * Math.min(n, v * dt); o.z += dz / n * Math.min(n, v * dt); this.ziel = Math.atan2(-dx, -dz); }
    o.y += (this.s.ctx.world.ground(o.x, o.z, o.y + .2, .7).y - o.y) * Math.min(1, dt * 12); const st = v < .1 ? 0 : v < 3 ? 1.6 : 5; if (st !== this.stufe) { this.stufe = st; this.person.setSpeed?.(st ? v : 0); }
  }
  #sitzen(dt) { const { v, o, soz } = this.sitz, b = this.object3d; if (soz) { if (v.removed || v.sozius !== this.person) { this.#absteigen(); this.sitz = null; this.person.play(this.anim); } return; } if (!v.object3d) return; (this.hv ??= new this.s.T.Vector3()).set(o?.x ?? v.seat?.x ?? 0, o?.y ?? (v.seat?.y ?? .8), o?.z ?? (v.seat?.z ?? 0) + .42); v.object3d.updateMatrixWorld(); b.position.copy(this.hv.applyMatrix4(v.object3d.matrixWorld)); v.object3d.getWorldQuaternion(b.quaternion); b.visible = !this.aus; this.person.update?.(dt); }
  bild() { return { x: +this.x.toFixed(2), z: +this.z.toFixed(2), y: +this.y.toFixed(2), heading: +this.heading.toFixed(3), anim: this.anim, genau: true, sichtbar: !this.aus, folgt: !!this.folgt, def: { name: this.def.name, outfit: this.def.outfit, seed: this.def.seed, female: this.def.female, color: this.def.color, hat: this.def.hat, age: this.def.age, height: this.def.height, wach: this.def.wach, ...(this.def.figur || this.def.fat != null || this.def.glasses ? { figur: this.def.figur, fat: this.def.fat, skin: this.def.skin, hair: this.def.hair, hairColor: this.def.hairColor, beard: this.def.beard, glasses: this.def.glasses, aussehen: this.def.aussehen, winter: this.def.winter } : {}) } }; }
  dispose() { this.#absteigen(); this.weg = null; if (this.col) this.s.ctx.world.removeCollider(this.col); this.col = null; this.person.dispose?.(); this.object3d.removeFromParent(); }
}

export class Szene {
  constructor(sys, kapitel, lauf) {
    const { ctx } = sys; Object.assign(this, { sys, ctx, kapitel, lauf, T: ctx.THREE, data: lauf.data ??= {}, stopp: null, tot: false, schritt: null, zeit: lauf.zeit ?? 0 });
    this.figuren = new Map(); this.fahrzeuge = new Map(); this.offen = new Set(); this.ticks = new Set(); this.auf = []; this.koerper = new Set(); this.belohnung = lauf.belohnung ??= []; this.balken = 0; this.v1 = new this.T.Vector3(); this.v2 = new this.T.Vector3();
    this.wurzel = new this.T.Group(); this.wurzel.name = 'story'; ctx.scene.add(this.wurzel); this.karten = new Karten(ctx, this);
  }
  // --- Grundlagen ---------------------------------------------------------------------------------------------
  get pos() { return this.ctx.player.vehicle?.pos ?? this.ctx.player.pos; } get player() { return this.ctx.player; } get auto() { return this.sys.auto; }
  weit(p) { p = P(p.pos ?? p); return hyp(this.pos.x - p.x, this.pos.z - p.z); }
  check() { if (this.stopp) throw this.stopp; }
  /** Bodenhöhe ohne Dächer */
  y(x, z) { const w = this.ctx.world; return w.ground(x, z, w.height(x, z) + 2.5, .3).y; }
  /** Punkt h Meter über dem Boden als [x,y,z] für cut() */
  p(x, h, z) { return [x, this.y(x, z) + h, z]; }
  rnd(a = 0, b = 1) { return a + Math.random() * (b - a); }
  wahl(l) { return l[Math.random() * l.length | 0]; }
  /** nächster freier Fleck (kein Haus, keine Mauer, kein Wasser) */
  frei(x, z, r = .45, max = 14) {
    const w = this.ctx.world, ok = (a, b) => { if (w.buildingAt(a, b) || (w.waterDepth(a, b) > .3)) return false; return !w.collideCircle(a, b, r, this.y(a, b)).hit; }; if (ok(x, z)) return { x, z };
    for (let d = .8; d < max; d += .8) for (let i = 0, n = Math.ceil(d * 5); i < n; i++) { const a = i / n * 6.283, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (ok(X, Z)) return { x: X, z: Z }; } return { x, z };
  }
  /** Versprechen, das bei Abbruch, Neustart und Überspringen sauber platzt. setup(ok) beginnt und gibt das Aufräumen zurück. hilf = Abkürzung (Überspringen, Selbsttest). */
  pending(setup, hilf) {
    if (this.stopp) { const p = Promise.reject(this.stopp); p.catch(still); return p; }
    const p = new Promise((res, rej) => { let zu = false, auf; const e = { alter: 0, hilf: null }, ende = (f) => { if (zu) return; zu = true; this.offen.delete(e); for (const a of [auf].flat()) try { a?.(); } catch (x) { console.error('[story]', x); } f(); };
      e.ok = (v) => ende(() => res(v)); e.nein = (err) => ende(() => rej(err)); e.hilf = hilf && (() => hilf(e.ok)); this.offen.add(e); auf = setup(e.ok, e); if (zu) for (const a of [auf].flat()) a?.(); });
    p.catch(still); return p;
  }
  brich(stopp) { this.stopp = stopp; for (const e of [...this.offen]) e.nein(stopp); }
  /** merkt sich etwas zum Aufräumen; gibt vorzeitiges Aufräumen zurück */
  merke(f) { this.auf.push(f); return () => { const i = this.auf.indexOf(f); if (i >= 0) { this.auf.splice(i, 1); f(); } }; }
  raeume(marke = 0) { while (this.auf.length > marke) try { this.auf.pop()(); } catch (e) { console.error('[story] aufräumen', e); } }
  /** läuft jedes Bild mit, bis zum Kapitelende oder bis zum Aufruf der Rückgabe */
  tick(f) { this.ticks.add(f); return this.merke(() => this.ticks.delete(f)); }
  update(dt) {
    if (this.#ruht()) return; this.zeit += dt; for (const f of [...this.ticks]) if (this.ticks.has(f)) try { f(dt); } catch (e) { console.error('[story] tick', e); this.ticks.delete(f); }
    for (const f of this.figuren.values()) f.tick(dt); this.martin?.update(dt);
    if (this.auto) for (const e of [...this.offen]) { e.alter += dt; if (e.hilf && e.alter > .35) { e.alter = -2; e.hilf(); } }
  }
  /** Spielt jemand unterwegs ein Minispiel, das nicht zur Geschichte gehört, hält sie den Atem an: keine Uhr, keine Verfolgung, kein Satz läuft weiter. Auftrag, Anzeige und Sprechzeile machen Platz und kommen danach wieder */
  #ruht() {
    const g = this.ctx.minigames?.active, an = !!g && g !== this.spiel; if (an === !!this.ruht) return an; const { ui, map } = this.ctx, H = document.documentElement.classList;
    if (an) { this.ruht = { ziel: !!ui.aufgabe, redet: H.contains('st-redet') }; ui.objective(null); ui.hud('story', null); ui.prompt('story', null); ui.prompt('story:skip', null); map.clearRoute?.(); this.karten.el.style.visibility = 'hidden'; H.remove('st-redet'); }
    else { const r = this.ruht; this.ruht = null; this.karten.el.style.visibility = ''; if (r.redet && this.spricht > 0) H.add('st-redet'); if (r.ziel) ui.objective(this.ziel ?? null); if (this.hudz?.size) ui.hud('story', [...this.hudz.values()]); }
    return an;
  }
  // --- Schritte ------------------------------------------------------------------------------------------------
  async step(id, fn, o = {}) {
    this.check(); if (this.lauf.schritte.includes(id)) return; const { ctx } = this; this.schritt = id; this.sys.log?.('Schritt ' + id); ctx.bus.emit('story:step', { id, chapter: this.kapitel.id });
    const bild = this.bild(); let neu = 0, kaputt = 0, hin = null; this.lauf.bild = bild; this.sys.speichere();
    for (;;) {
      const marke = this.auf.length;
      try { hin = await fn(this, { versuch: neu }); this.check(); break; } catch (e) {
        if (e instanceof Stopp && e.art === 'ende') throw e; this.stopp = null; this.#schrittEnde();
        if (e instanceof Stopp && e.art === 'weiter') { this.raeume(marke); break; }
        if (!(e instanceof Stopp)) { console.error(`[story] ${this.kapitel.id}/${id}`, e); if (++kaputt > 1) { this.raeume(marke); ctx.ui.toast('Hier fehlt eine Seite im Buch. Die Geschichte geht auf der nächsten weiter.'); break; } }
        neu++; if (e.text) ctx.ui.banner('Noch mal', t(e.text), { ms: 2600 }); ctx.audio.play('fail', { vol: .6 }); await schlaf(e.text && !this.auto ? 1500 : 100); await this.#blende(true, 350); this.raeume(marke); await this.stelle(bild); await this.#blende(false, 350); if (this.stopp) throw this.stopp;
        if (neu >= 3 && !this.auto && await this.#frage(this.kapitel.dritter ?? 'Dritter Anlauf. Käthe würde sagen: Dreimal ist Bremer Recht. Überspringen wäre auch erlaubt.', ['Noch einmal', 'Diesen Schritt überspringen'])) break;
      }
    }
    this.#schrittEnde(); this.lauf.schritte.push(id); this.lauf.zeit = this.zeit; this.lauf.bild = this.bild(); this.sys.speichere(); return hin;
  }
  #schrittEnde() { const { ui, map, cam, player } = this.ctx; ui.objective(null); map.clearRoute?.(); ui.hud('story', null); ui.prompt('story', null); ui.prompt('story:skip', null); cam.override(null); player.unlock?.('story'); this.karten.balken(false); if (!(this.spricht > 0)) this.karten.leer(); /* ein Satz, der noch läuft, darf über das Schrittende hinaus zu Ende gehen */ this.ctx.input.enabled = true; }
  /** Zwischenstand mitten im Schritt: beim Fortsetzen beginnt der Schritt von vorn, aber hier. Was schon erledigt ist, in s.data merken. */
  sichern() { if (this.tot || this.stopp) return; this.lauf.zeit = this.zeit; this.lauf.bild = this.bild(); this.sys.speichere(); }
  /** Momentaufnahme: wer steht wo. Damit klappt „Fortsetzen" mitten im Kapitel. */
  bild() { const { player, sky } = this.ctx, p = this.pos, r = (v) => +v.toFixed(2); return { player: { x: r(p.x), z: r(p.z), y: r(p.y), heading: r(player.heading ?? 0) }, hour: r(sky.hour ?? 12), weather: sky.weather, npcs: Object.fromEntries([...this.figuren].map(([k, f]) => [k, f.bild()])), autos: [...this.fahrzeuge].filter(([, f]) => f.v?.pos).map(([k, f]) => ({ k, type: f.type, x: r(f.v.pos.x), z: r(f.v.pos.z), heading: r(f.v.heading ?? 0), color: f.o.color, behalten: f.o.behalten, drin: player.vehicle === f.v })) }; }
  async stelle(b) {
    if (!b) return; const { player, sky, world } = this.ctx; if (player.mode === 'vehicle') player.exit?.(true); sky.setHour?.(b.hour); if (b.weather) sky.setWeather?.(b.weather); await world.loadAround?.(b.player.x, b.player.z, 700); player.teleport(b.player.x, b.player.z, b.player.heading, b.player.y);
    for (const [k, n] of Object.entries(b.npcs ?? {})) { const f = this.npc(k, { ...n.def, ...n }); if (n.folgt) f.folge(true); }
    for (const a of b.autos ?? []) { const v = this.#wagen(a.type, { x: a.x, z: a.z, heading: a.heading, color: a.color, behalten: a.behalten }, a.k); if (v && a.drin) player.enter?.(v); }
  }
  // --- Figuren -------------------------------------------------------------------------------------------------
  npc(id, o = {}) { this.check(); let f = this.figuren.get(id); if (!f) { f = new Figur(this, id, o); this.figuren.set(id, f); this.merke(() => { f.dispose(); this.figuren.delete(id); }); if (o.x == null) { const h = this.player.heading ?? 0; o = { ...o, x: this.pos.x - Math.sin(h) * 2.6, z: this.pos.z - Math.cos(h) * 2.6 }; } } f.stelle({ sichtbar: true, ...o }); /* wer weggeschickt war, ist wieder da */ return f; }
  weg(id) { const f = this.figuren.get(id); if (f) f.setVisible(false); return f; }
  /** geht zu Punkten. Ein einzelnes, weites Ziel wird über das Wegenetz geführt. */
  move(id, pts, o = {}) {
    const f = this.figuren.get(id) ?? this.npc(id); pts = [pts].flat().map(P); f.setVisible(true); if (pts.length === 1 && !o.direkt && hyp(pts[0].x - f.x, pts[0].z - f.z) > 14) pts = this.route(f, pts[0]);
    return this.pending((ok) => { f.gehe(pts, o.speed ?? 1.5, ok, o); return () => { if (f.weg?.ok === ok) { f.weg.ok = null; f.halt(); } }; }, (ok) => { const e = pts[pts.length - 1]; f.object3d.position.set(e.x, this.y(e.x, e.z), e.z); if (f.weg) f.weg.i = f.weg.pts.length - 1; ok(); });
  }
  /** Weg über das Straßennetz, ohne Kanten durch Häuser (story-wege.js) */
  route(a, b, mode = 'foot') { a = P(a.pos ?? a); b = P(b.pos ?? b); let r = null; try { r = (this.sys.wege ??= new Wege(this.ctx)).route(a, b, mode); } catch (e) { console.warn('[story] route', e); } return r?.length > 1 ? r : [{ x: a.x, z: a.z }, { x: b.x, z: b.z }]; }
  follow(id, an = true, dist) { const f = this.figuren.get(id) ?? this.npc(id); f.folge(an, dist); return f; }
  /** Figur geht voraus und wartet auf dich. zeilen: unterwegs gesprochen, gleichmäßig über den Weg verteilt */
  lead(id, ziel, o = {}) {
    const f = this.figuren.get(id) ?? this.npc(id); let pts = [ziel].flat().map(P); if (pts.length === 1) pts = this.route(f, pts[0]); const E = pts[pts.length - 1], L = [...(o.zeilen ?? [])], g = laenge(pts), jede = g / (L.length + 1); let strecke = 0, naechste = jede * .5, lx = f.x, lz = f.z, ruf = 0, da = false; this.objective(o.text ?? `Bleib bei ${f.name}.`);
    return this.pending((ok) => { f.gehe(pts, o.speed ?? 2.2, () => { da = true; });
      const a = this.tick((dt) => { const d = this.weit(f); strecke += hyp(f.x - lx, f.z - lz); lx = f.x; lz = f.z; ruf -= dt; if (f.weg) f.weg.warten = d > (o.abstand ?? 13); if (d > 20 && ruf <= 0) { ruf = 14; f.say(this.wahl(o.rufe ?? ['Kommst du?', 'Hier lang!', 'Ich warte. Auffällig.']), 2.5); } if (f.weg?.warten) f.dreh(this.pos); if (L.length && strecke > naechste && d < 16) { naechste += jede; const z = L.shift(); this.#zeile(z, id, false).catch(still); } if (da && d < 9) ok(); });
      return [a, this.#marke('ziel', () => f, f.name), this.wacht(() => f, o), () => { if (f.weg) { f.weg.ok = null; f.halt(); } }]; }, async (ok) => { await this.#sprung(E); f.object3d.position.set(E.x, this.y(E.x, E.z), E.z); da = true; ok(); });
  }
  // --- Sprechen ------------------------------------------------------------------------------------------------
  /** Untertitel ohne Kameraschnitt; der Spieler darf weiterlaufen. Ist der vorige Satz noch nicht zu Ende zu lesen gewesen, wartet dieser. frist: höchstens so viele Sekunden, danach entfällt er (für Zurufe, die nur jetzt passen) */
  say(id, text, o = {}) { const z = typeof text === 'string' || text?.de ? { wer: id, text, ...o } : text; if (this.redet > 0 || !this.#liest() && !this.reihe?.length) return this.#zeile(z, id, false); const p = this.#anstehen(z, id); p.catch(still); return p; }
  /** läuft ein Satz, den noch niemand zu Ende lesen konnte? */
  #liest() { const q = this.satz; return !!q && !this.auto && this.zeit - q.ab < q.brauch; }
  async #anstehen(z, id) { const R = this.reihe ??= [], ich = {}; R.push(ich); let dran = false; try { dran = await this.until(() => R[0] === ich && !this.#liest() && !(this.redet > 0), { timeout: z.frist ?? 9 }); } finally { R.splice(R.indexOf(ich), 1); } if (dran || z.frist == null && !(this.redet > 0)) return this.#zeile(z, id, false); }
  /** Ein Gespräch beginnt erst, wenn der letzte Zuruf zu lesen war; jede Weiter-Taste kürzt ab */
  #ausreden(sek = 4) { let n = 0; return this.pending((ok) => this.tick((dt) => { n += dt; const i = this.ctx.input; if (!this.#liest() || n > sek || n > .3 && ['enter', 'fire', 'jump', 'talk', 'use'].some((a) => i.pressed(a))) ok(); })); }
  /** Beginnt eine Szene, verschwinden die Sprechblasen der freien Stadt. fremde: nur Leute, die nicht zur Geschichte gehören */
  #blasenWeg(fremde) { const { people, traffic } = this.ctx, mein = fremde && new Set([...this.figuren.values()].map((f) => f.person)); for (const p of people?.all ?? []) if (p.bubble && !mein?.has(p)) p.say(''); for (const b of traffic?.blasen ?? []) b.b.t = 99; }
  #lies(z, id) { if (typeof z === 'string') { const m = /^([a-z]+): /.exec(z); return m && (this.figuren.has(m[1]) || figur(m[1]).voll) ? { wer: m[1], text: z.slice(m[0].length) } : { wer: id, text: z }; } if (Array.isArray(z)) return { wer: z[0], text: z[1], ...z[2] }; if (z.de) return { wer: id, text: z }; return { ...z, wer: z.wer ?? z.who ?? id }; }
  /** eine Zeile: Stimme, Geste, Untertitel; weiter nach Zeit oder Taste */
  #zeile(z, id, fest) {
    const l = this.#lies(z, id), text = t(l.text), f = this.figuren.get(l.wer), def = f?.def ?? figur(l.wer), ich = l.wer === 'du', wer = ich ? this.player.person : f?.person, ms = this.auto ? 60 : Math.max(l.ms ?? 0, this.player.vehicle ? lesezeitKnapp(text) : lesezeit(text)); const fern = !!f && !ich && this.weit(f) > 45; let alt = f?.anim;
    return this.pending((ok) => {
      let zeit = 0; const nr = this.zeilenNr = (this.zeilenNr ?? 0) + 1; this.spricht = (this.spricht ?? 0) + 1; this.satz = { nr, ab: this.zeit, brauch: Math.min(ms, 500 + text.length * 42) / 1000 }; this.karten.zeile(l.wer, def, text, ms, fest); const n = Math.round(text.length / 3.4); if (!this.auto && def.name && !l.stumm) this.ctx.audio.play('blabla', { pos: def.telefon || ich || fern ? undefined : f?.pos, silben: n, ton: def.ton, tempo: def.tempo, seed: def.seed, telefon: def.telefon || fern, frage: text.endsWith('?'), vol: .5 });
      if (l.anim) wer?.play?.(l.anim, { once: l.einmal !== false }); else if (fest && !f?.weg && !f?.sitz) wer?.play?.('talk'); if (l.tun) l.tun(this);
      const a = this.tick((dt) => { zeit += dt * 1000; const i = this.ctx.input; if (zeit > ms || zeit > 450 && !this.ctx.ui.isOpen?.() && (i.pressed('enter') || i.pressed('fire') && !this.ctx.waffe?.an /* wer schießt, blättert nicht */ || fest && (i.pressed('jump') || i.pressed('talk') || i.pressed('use')))) { i.eat('jump'); i.eat('talk'); i.eat('use'); i.eat('enter'); i.eat('fire'); ok(); } });
      return [a, () => { this.spricht--; if (this.satz?.nr === nr) this.satz = null; if (this.zeilenNr === nr) this.karten.leer(); /* eine überholte Zeile nimmt der neuen nicht das Bild weg */ if (fest && !f?.weg && !f?.sitz) wer?.play?.(ich ? 'idle' : alt ?? 'idle'); }];
    });
  }
  /** Gespräch mit Blickkontakt. zeilen: 'Text' (Figur spricht), 'du: Text', ['bolle','Text'], {wer,text,anim,tun}. options: ['…'] oder [{text, antwort}] -> Nummer der Wahl */
  async talk(id, zeilen, o = {}) {
    this.check(); const f = this.figuren.get(id) ?? (figur(id).telefon ? null : this.npc(id)), { player } = this.ctx; player.lock?.('story'); player.vel?.set?.(0, 0, 0); if (player.vehicle?.controls) Object.assign(player.vehicle.controls, { throttle: 0, brake: 1, steer: 0 }); const hatte = f?.fest; this.redet = (this.redet ?? 0) + 1; // Zwischenrufe warten so lange
    try {
      if (f) { if (f.weg) f.halt(); f.dreh(this.pos); if (player.mode === 'foot') { this.#dreheSpieler(f); } this.karten.balken(true, .5); this.#gespraech(id); } this.#blasenWeg(); if (this.#liest()) { if (f) this.#blick?.(this.#lies((Array.isArray(zeilen) ? zeilen : [zeilen])[0], id).wer, id); await this.#ausreden(); }
      let sprach = id; for (const z of Array.isArray(zeilen) ? zeilen : [zeilen]) { const l = this.#lies(z, id); sprach = l.wer; if (f) this.#blick?.(l.wer, id); await this.#zeile(l, id, true); } // über der Auswahl steht der letzte Satz, also auch der, der ihn gesagt hat
      if (!o.options?.length) return -1; const op = o.options.map((x) => typeof x === 'string' ? { text: x } : x.de ? { text: x } : x), n = await this.#frage(o.frage ?? null, op.map((x) => x.text), o.frage ? id : sprach); const a = op[n]?.antwort; if (a) for (const z of Array.isArray(a) ? a : [a]) { const l = this.#lies(z, id); this.#blick?.(l.wer, id); await this.#zeile(l, id, true); } return n;
    } finally { this.redet--; if (!o.halten && !this.tot) { this.#blick = null; this.ctx.cam.override(null); this.karten.balken(false); player.unlock?.('story'); f?.lookAt(null); player.person?.lookAt?.(null); if (f && hatte != null) f.ziel = hatte; } }
  }
  /** Auswahl ohne Figur im Bild: s.frage('Text', ['A','B']) -> Nummer */
  frage(text, options, id) { return this.#frage(text, options, id); }
  #frage(text, options, id) { return this.pending((ok) => { let zu = false; const f = this.figuren.get(id), d = f?.def ?? figur(id); this.ctx.input.unlock?.(); const { ui } = this.ctx, antwort = ui.dialog({ name: d.name || '', text: text ?? this.karten.letzte ?? '', options, portrait: this.karten.portrait(id, d) }), fenster = ui._gespraech; Promise.resolve(antwort).then((n) => { if (!zu) ok(n < 0 ? 0 : n ?? 0); }); return () => { zu = true; if (fenster && ui._gespraech === fenster) fenster.ende?.(-1); }; }, (ok) => ok(0)); } // Abbruch und Abkürzung schließen auch das Fenster
  #dreheSpieler(f) { const { player } = this.ctx, h = Math.atan2(-(f.x - player.pos.x), -(f.z - player.pos.z)); let n = 0; const d = hyp(f.x - player.pos.x, f.z - player.pos.z); if (d < 1.1) { const q = this.frei(f.x + (player.pos.x - f.x) / (d || 1) * 1.5, f.z + (player.pos.z - f.z) / (d || 1) * 1.5, .35, 3); player.teleport(q.x, q.z, h, player.pos.y); } const off = this.tick((dt) => { player.heading += winkel(h - player.heading) * Math.min(1, dt * 9); if (player.object3d) player.object3d.rotation.y = player.heading; if ((n += dt) > .7) off(); }); player.person?.setSpeed?.(0); }
  #blick = null;
  /** Kamera über die Schulter; schneidet beim Sprecherwechsel, weicht Wänden aus */
  #gespraech(id) {
    const { cam, world, camera } = this.ctx, C = new this.T.Vector3(), L = new this.T.Vector3(), z = new this.T.Vector3(), zl = new this.T.Vector3(), o = new this.T.Vector3(), r = new this.T.Vector3(); let frisch = true, wer = null, t0 = 0, seite = 1;
    const kopf = (w) => { const f = w === 'du' ? null : this.figuren.get(w) ?? this.figuren.get(id), p = f ? f.pos : this.pos; return { x: p.x, z: p.z, y: p.y + (f ? (f.def.height ?? 1.75) * .9 : 1.56) + (f?.sitz || !f && this.player.vehicle ? .35 : 0) }; };
    const setze = (w) => { const A = kopf(w); let B = w === 'du' ? kopf(this.partner ?? id) : kopf('du'); const weit = hyp(A.x - B.x, A.z - B.z); if (weit > 9) B = { x: A.x + (B.x - A.x) / weit * 2.4, y: A.y, z: A.z + (B.z - A.z) / weit * 2.4 }; // Gegenüber zu fern: nur den Sprecher zeigen
      const dx = A.x - B.x, dz = A.z - B.z, d = hyp(dx, dz) || 1, ux = dx / d, uz = dz / d; let best = null;
      for (const sd of [seite, -seite]) for (const [b, q, h] of [[.95, 1.15, .12], [1.15, .62, .16], [.2, .95, .1], [-.5, 1.5, .15]]) { const x = B.x - ux * b - uz * q * sd, y = Math.max(B.y, A.y - .3) + h, zz = B.z - uz * b + ux * q * sd; o.set(A.x, A.y, A.z); r.set(x - A.x, y - A.y, zz - A.z); const l = r.length(), t = world.raycast(o, r.divideScalar(l), l + .3), g = t ? t.dist : 99; if (!best || g > best.g + .4) best = { x, y, z: zz, g, l }; if (g > l) break; } // freie Schulter suchen
      if (best.g < best.l) { const k = Math.max(.35, (best.g - .3) / best.l); best.x = A.x + (best.x - A.x) * k; best.y = A.y + (best.y - A.y) * k; best.z = A.z + (best.z - A.z) * k; }
      z.set(best.x, Math.max(best.y, world.height(best.x, best.z) + .5), best.z); zl.set(A.x + ux * .1 - uz * .18 * seite, A.y - .22, A.z + uz * .1 + ux * .18 * seite); };
    this.partner = id; this.#blick = (w) => { if (w !== 'du' && this.figuren.has(w)) this.partner = w; const s = w === 'du' || this.figuren.has(w) ? w : wer ?? id; if (s === wer) return; const erst = wer == null; wer = s; setze(s); t0 = 0; if (!erst || C.distanceTo(z) > 12) { if (!erst) { C.copy(z); L.copy(zl); } }
      const A = kopf(s), B = s === 'du' ? kopf(this.partner) : kopf('du'); const f = this.figuren.get(this.partner); f?.lookAt(this.v1.set(this.pos.x, this.pos.y + 1.55, this.pos.z).clone()); this.player.person?.lookAt?.(new this.T.Vector3(A.x === B.x ? A.x : (s === 'du' ? B : A).x, (s === 'du' ? B : A).y, (s === 'du' ? B : A).z)); if (f && s !== 'du' && !f.fest) f.dreh(this.pos); };
    cam.override((c, dt) => { if (frisch) { C.copy(c.position); c.getWorldDirection(L); L.multiplyScalar(4).add(C); if (C.distanceTo(z) > 14 || this.auto) { C.copy(z); L.copy(zl); } frisch = false; } t0 += dt; const k = 1 - Math.exp(-dt * 6); C.lerp(z, k); L.lerp(zl, k); c.position.copy(C); c.position.x += Math.sin(t0 * .35) * .05; c.position.y += Math.sin(t0 * .27) * .02; c.lookAt(L); if (Math.abs(c.fov - 44) > .2) { c.fov += (44 - c.fov) * k; c.updateProjectionMatrix(); } });
    this.camFov ??= this.merke(() => { camera.fov = this.ctx.settings.fov; camera.updateProjectionMatrix(); this.camFov = null; });
  }
  // --- Aufgaben ------------------------------------------------------------------------------------------------
  /** Punkt vor dem Gesicht der Spielfigur (für alles, was dort landet), folgt der wirklichen Kopfhaltung */
  gesicht(vor = .17) { const q = this.player.person, v = this.v4 ??= new this.T.Vector3(), p = this.pos; if (!q?.bones || !q.in) return v.set(p.x, p.y + 1.55, p.z); q.in.updateWorldMatrix(true, false); return v.set(0, 1.6, -vor).applyMatrix4((this.m4 ??= new this.T.Matrix4()).fromArray(q.bones, 64)).applyMatrix4(q.in.matrixWorld); }
  objective(text) { this.check(); this.ziel = text; this.ctx.ui.objective(text ?? null); }
  toast(text, o) { this.ctx.ui.toast(text, o); } banner(a, b, o) { this.ctx.ui.banner(a, b, o); }
  hud(label, value) { this.hudz ??= new Map(); if (label == null) this.hudz.clear(); else if (value == null) this.hudz.delete(label); else this.hudz.set(label, { label, value }); this.ctx.ui.hud('story', this.hudz.size ? [...this.hudz.values()] : null); }
  sound(n, o) { return this.ctx.audio.play(n, o); } loop(n, o) { const h = this.ctx.audio.play(n, { ...o, loop: true }); return { ...h, stop: this.merke(() => h?.stop?.()), setPos: h?.setPos?.bind(h) ?? still, setVolume: h?.setVolume?.bind(h) ?? still }; }
  /** Musik für eine Szene, 'race' | 'tense' | …; Rückgabe (spätestens das Aufräumen) gibt die Regie zurück, sofern inzwischen niemand etwas anderes gewünscht hat */
  musik(name) { const { audio } = this.ctx, davor = audio.wunsch, mein = audio.music?.(name); return this.merke(() => { if (audio.wunsch === mein) audio.music?.(davor ?? null); }); }
  marker(id, m) { const k = 'story:' + id; this.ctx.ui.marker(k, m && { color: GOLD, icon: 'feder', y: this.y(m.x, m.z) + 2.3, ...m }); if (m) this.merke(() => this.ctx.ui.marker(k, null)); }
  /** Marke, die einem Punkt oder einer Figur folgt, dazu Route bei weiten Zielen */
  #marke(id, wo, label, o = {}) {
    const { ui, map } = this.ctx, k = 'story:' + id; let n = 0, rx = 1e9, rz = 0, weg = false; const setz = () => { let p = P(wo().pos ?? wo()); p = this.umweg?.(p) ?? p; /* Tor dazwischen? */ ui.marker(k, { x: p.x, y: (p.y ?? this.y(p.x, p.z)) + 2.3, z: p.z, label, color: o.color ?? GOLD, icon: o.icon ?? 'feder' }); if (o.route !== false) { const d = this.weit(p); if (d > 70 && hyp(p.x - rx, p.z - rz) > 25) { map.setRoute?.(p.x, p.z, { label }); rx = p.x; rz = p.z; weg = true; } else if (d < 25 && weg) { map.clearRoute?.(); weg = false; rx = 1e9; } } }; setz();
    const a = this.tick((dt) => { if ((n += dt) > .2) { n = 0; setz(); } }); return () => { a(); ui.marker(k, null); if (weg) map.clearRoute?.(); };
  }
  /** goldener Ring am Boden */
  #ring(x, z, r, y) { const T = this.T, g = new T.RingGeometry(r * .86, r, 48).rotateX(-Math.PI / 2), m = new T.Mesh(g, new T.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: .7, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 })); const s = Math.max(3, r); const h = [[s, 0], [-s, 0], [0, s], [0, -s], [0, 0]].map(([a, b]) => this.y(x + a * .7, z + b * .7)); m.position.set(x, (y ?? Math.min(Math.max(...h), h[4] + .5)) + .06, z); this.wurzel.add(m); let n = 0; const a = this.tick((dt) => { n += dt; const k = 1 + .05 * Math.sin(n * 3); m.scale.set(k, 1, k); m.material.opacity = .45 + .25 * Math.sin(n * 3); }); return () => { a(); m.removeFromParent(); g.dispose(); m.material.dispose(); }; }
  /** Wacht über Abschweifungen: erst freundlich erinnern, dann Abkürzung anbieten. Nie eine Sackgasse. */
  wacht(ziel, o = {}) {
    let best = 1e9, seit = 0, mal = 0, alt = null; const { ui, input } = this.ctx, spr = [o.erinnerung ?? ERINNERUNG].flat(), taste = () => ui.prompt('story:skip', '[N] Abkürzung nehmen', { key: 'skip', label: 'Abkürzung nehmen' });
    const a = this.tick((dt) => { if (this.ctx.minigames?.active || ui.isOpen?.() || this.player.locked) { return; } const z = ziel(); if (!z) return; const d = this.weit(z); if (z !== alt) { alt = z; best = Math.max(best, d); } /* nächstes Tor: von dort neu messen */ if (d < best - 3) { best = d; seit = 0; } seit += dt; if (seit > [45, 60, 90, 120][Math.min(3, mal)]) { seit = 0; best = d; mal++; ui.toast(spr[(mal - 1) % spr.length], { icon: 'story' }); this.ctx.audio.play('chime', { vol: .3 }); if (mal >= 2) taste(); } if (mal >= 2 && input.pressed('skip')) { mal = 0; ui.prompt('story:skip', null); const e = [...this.offen].reverse().find((x) => x.hilf); e?.hilf(); } });
    return () => { a(); ui.prompt('story:skip', null); };
  }
  async #sprung(p, d = 0) { if (this.player.locked && !this.auto) return; p = P(p.pos ?? p); if (!this.auto) await this.#blende(true, 250); const h = this.player.heading ?? 0; await this.ctx.world.loadAround?.(p.x, p.z, 400); const v = this.player.vehicle, q = this.frei(p.x + Math.sin(h) * d, p.z + Math.cos(h) * d, .4); if (v?.pos) stelleWagen(v, q.x, q.z, v.heading, (this.ctx.world.waterLevel(q.x, q.z) ?? this.y(q.x, q.z)) + .3); else this.player.teleport(q.x, q.z, h); if (!this.auto) await this.#blende(false, 250); }
  /** versetzt den Spieler mit Blende */
  async teleport(x, z, h = 0, o = {}) { this.check(); if (!o.hart) await this.fade(true); if (this.player.mode === 'vehicle') this.player.exit?.(true); await this.ctx.world.loadAround?.(x, z, 600); this.player.teleport(x, z, h, o.y); if (this.ctx.cam) this.ctx.cam.yaw = h; if (!o.hart) await this.fade(false); this.check(); }
  /** wartet, bis man die Figur anspricht (E), zu Fuß oder langsam im Fahrzeug */
  approach(id, text, o = {}) {
    const f = this.figuren.get(id) ?? this.npc(id), { interact, input, ui } = this.ctx; this.objective(text ?? `Sprich mit ${f.name}.`); if (o.ruf) f.say(o.ruf, 4); let pr = false;
    return this.pending((ok) => { const off = interact.add({ object3d: f.object3d, x: f.x, z: f.z, r: o.r ?? 2.8, key: 'talk', prio: 3, label: { de: o.label ?? `Mit ${f.name} reden` }, action: () => ok() });
      const a = this.tick(() => { const v = this.player.vehicle, nah = v && this.weit(f) < 7 && Math.abs(v.speed ?? 0) < 3; if (nah !== pr) { pr = nah; ui.prompt('story', nah ? `[${t(input.label('talk'))}] Mit ${f.name} reden` : null, { key: 'talk', label: `Mit ${f.name} reden` }); } if (nah && input.pressed('talk')) { input.eat('talk'); ok(); } });
      return [off, a, this.#marke('ziel', () => f, o.marke ?? f.name), this.wacht(() => f, o), () => ui.prompt('story', null)]; }, async (ok) => { await this.#sprung(f, 1.6); ok(); });
  }
  /** Ziel erreichen. {x,z,r,label,text,vehicle: true|Typ|Fahrzeug, y?, route: false (keine Pfeile), vorbei: () => bool (Zwischenziel, an dem man schon vorbei ist)} */
  goto(o) {
    o = Array.isArray(o) ? P(o) : o; const r = o.r ?? (o.vehicle ? 7 : 4); let lange = 0; this.objective(o.text ?? (o.label ? `Ziel: ${t(o.label)}` : 'Geh zur Markierung.')); const passt = () => { const v = this.player.vehicle; return !o.vehicle || v && (o.vehicle === true || o.vehicle === v || o.vehicle === v.type); };
    return this.pending((ok) => { let hin = 0; const a = this.tick((dt) => { const d = this.weit(o); if (d < r && passt() || o.vorbei?.()) return ok(); if (d < r && !passt() && (hin -= dt) <= 0) { hin = 9; this.ctx.ui.toast('Bitte mit Fahrzeug. Zu Fuß zählt hier nicht, das ist wie beim Autokino.'); } if (!o.fest && d < r + 16 && passt()) { if ((lange += dt) > 40) ok(); } }); return [a, o.ring === false ? null : this.#ring(o.x, o.z, r, o.y), this.#marke('ziel', () => o, o.label ?? 'Ziel', { route: o.route }), this.wacht(() => o, o)]; }, async (ok) => { await this.#sprung(o); ok(); });
  }
  /** etwas an einer Stelle benutzen (F). mal: wie oft, jedes Mal ruft bei(n) */
  use(o) {
    const { interact } = this.ctx; let n = 0; const y = o.y ?? this.y(o.x, o.z); this.objective(o.text ?? t(o.label)); const setz = (ok) => { n++; o.bei?.(n); if (n >= (o.mal ?? 1)) ok(); };
    return this.pending((ok) => [interact.add({ x: o.x, z: o.z, y, r: o.r ?? 2.4, prio: 4, key: o.key ?? 'use', label: () => t(o.label) + (o.mal > 1 ? ` (${n}/${o.mal})` : ''), action: () => setz(ok) }), o.marke === false ? null : this.#marke('ziel', () => ({ x: o.x, y: y, z: o.z }), t(o.marke ?? o.label)), this.wacht(() => o, o)], async (ok) => { await this.#sprung(o, .8); while (n < (o.mal ?? 1)) setz(ok); });
  }
  /** Dinge einsammeln. items: [{x,z,y?,label,mesh?,text?,wer?}], o: {reihenfolge, passt(item, n), falsch(item, n), bei(item, n), marken:false, still (kein neues Ziel), bis: () => bool (vorzeitig fertig), zaehler, stand(n) -> Anzeige} */
  collect(items, text, o = {}) {
    const T = this.T, L = items.map((i, k) => ({ ...P(i), ...i, k })), n = L.length, da = []; if (!o.still) this.objective(text ?? 'Sammle alles ein.'); const auf = [];
    const p = this.pending((ok) => {
      for (const it of L) { const f = it.genau || it.y != null ? it : this.frei(it.x, it.z, .3); it.x = f.x; it.z = f.z; const y = it.y ?? this.y(it.x, it.z); it.o = it.mesh ?? requisit(T, 'blatt'); it.eigen = !!it.o.parent; if (!it.eigen) { it.o.position.set(it.x, y + (it.hoch ?? .55), it.z); this.wurzel.add(it.o); } it.basis = it.o.position.y; it.y = y; it.schein = this.#ring(it.x, it.z, .5, y); if (n <= 8 && o.marken !== false) this.#markeEin('s' + it.k, it, it.label); auf.push(() => this.ctx.ui.marker('story:s' + it.k, null)); }
      const zaehl = () => this.hud(t(o.zaehler ?? 'Gefunden'), o.stand?.(da.length) ?? `${da.length}/${n}`); zaehl(); let zt = 0, sperre = 0, wartet = 0, rede = Promise.resolve(); /* jeder Satz kommt dran, auch wenn man rennt; warten schon andere, etwas zügiger */
      const nimm = (it) => { if (o.reihenfolge && it.k !== da.length || o.passt && !o.passt(it, da.length)) { if (sperre <= 0) { sperre = 2.2; o.falsch?.(it, da.length); this.ctx.audio.play('fail', { vol: .4 }); } return; } it.weg = true; da.push(it); it.schein(); this.ctx.ui.marker('story:s' + it.k, null); this.ctx.audio.play('pickup', { pos: it.o.position }); zaehl(); const o3 = it.o; let k = 0; const w = this.tick((dt) => { k += dt * 3.2; o3.position.y += dt * 2.2; o3.scale.setScalar(Math.max(.01, 1 - k)); o3.rotation.y += dt * 12; if (k >= 1) { o3.removeFromParent(); w(); } }); if (it.text) { wartet++; rede = rede.then(() => this.#zeile({ wer: it.wer ?? 'du', text: it.text, ms: this.auto || --wartet < 1 ? undefined : klemm(700 + t(it.text).length * 42, 1500, 6000) }, 'du', false)); rede.catch(still); } else if (it.label) this.ctx.ui.toast(it.label); o.bei?.(it, da.length); if (da.length === n) rede.then(() => setTimeout(ok, 350), still); };
      this.griff = nimm; this.sammel = { L, o, da }; const a = this.tick((dt) => { zt += dt; sperre -= dt; const p = this.pos, fz = !!this.player.vehicle; for (const it of L) if (!it.weg) { if (!it.eigen) { it.o.position.y = it.basis + Math.sin(zt * 2.4 + it.k) * .08; it.o.rotation.y = zt * 1.4 + it.k; } if (hyp(p.x - it.x, p.z - it.z) < (it.r ?? (fz ? 3.2 : 1.5)) && Math.abs(p.y - it.y) < 3.5) nimm(it); } if (o.bis?.()) ok(); });
      return [a, o.still ? null : this.wacht(() => L.filter((i) => !i.weg).sort((x, z) => this.weit(x) - this.weit(z))[0], o), () => { for (const it of L) if (!it.weg) { it.schein(); it.o.removeFromParent(); } for (const f of auf) f(); this.hud(t(o.zaehler ?? 'Gefunden'), null); this.sammel = null; }];
    }, o.still ? null : async () => { for (let k = 0; k < n * n && da.length < n; k++) { const it = L[k % n]; if (!it.weg) this.griff(it); } }).then(() => da); p.catch(still); return p;
  }
  #markeEin(id, p, label) { this.ctx.ui.marker('story:' + id, { x: p.x, y: (p.y ?? this.y(p.x, p.z)) + 1, z: p.z, label, color: GOLD, icon: 'collect' }); }
  /** Fahrzeug hinstellen und auf das Einsteigen warten (warten:false: nur hinstellen). Gibt das Fahrzeug zurück (null, wenn es keine gibt). */
  async vehicle(type, o = {}) {
    this.check(); const v = this.#wagen(type, o, o.key ?? type); if (!v) { this.sys.log?.('kein Fahrzeug ' + type); return null; } if (o.warten === false || this.player.vehicle === v) return v; const name = t(o.label ?? 'Fahrzeug'); this.objective(o.text ?? `Steig ein: ${name}`);
    await this.pending((ok) => [this.tick(() => { const w = this.player.vehicle; if (w === v || v.removed && w && w.type === v.type) ok(); }), this.#marke('ziel', () => v, name), this.wacht(() => v, o)], async (ok) => { if (!this.player.vehicle) { await this.#sprung(v, 1.5); this.player.enter?.(v); } ok(); }); if (v.removed && this.player.vehicle?.type === v.type) { const w = this.player.vehicle, e = this.fahrzeuge.get(o.key ?? type); if (e) e.v = w; return w; } return v;
  }
  #wagen(type, o, key) {
    const { vehicles, world } = this.ctx; let e = this.fahrzeuge.get(key); if (e && e.v && vehicles.list?.includes && !vehicles.list.includes(e.v)) { this.fahrzeuge.delete(key); e = null; }
    if (e) { if (o.x != null && this.player.vehicle !== e.v) stelleWagen(e.v, o.x, o.z, o.heading, o.y ?? this.y(o.x, o.z) + .3); return e.v; }
    let v = null; const p = o.x != null ? o : { x: this.pos.x + 3, z: this.pos.z }, w = world.waterLevel(p.x, p.z), q = w != null || o.genau ? p : this.frei(p.x, p.z, 1.2, 10); const da = o.behalten && this.sys.geblieben?.get(key); if (da && (da.type === type || type === 'moped' && da.type === 'schwalbe') && vehicles.list?.includes?.(da)) { v = da; v.temp = true; if (this.player.vehicle !== v) stelleWagen(v, q.x, q.z, o.heading ?? 0, o.y ?? this.y(q.x, q.z) + .3); } else try { v = vehicles.spawn(type, q.x, q.z, o.heading ?? 0, { temp: true, color: o.color, y: o.y, driver: o.driver }); } catch (x) { console.error('[story] Fahrzeug', type, x); }
    if (!v) return null; if (v.type === 'schwalbe' && !o.color) { const f = this.ctx.schwalbe?.farbe; if (f) v.setColor?.([f.lack, f.sitz]); } /* sie trägt von Anfang an die Farbe des Spielers, nicht erst nach der Übergabe */ this.fahrzeuge.set(key, { v, type, o }); this.merke(() => { this.fahrzeuge.delete(key); if (o.behalten && this.tot) { (this.sys.geblieben ??= new Map()).set(key, v); v.temp = false; return; } if (this.player.vehicle === v) { if (this.tot && !o.abgeben) return; this.player.exit?.(true); } vehicles.remove?.(v); }); return v;
  }
  /** Fahrzeug der Geschichte vorzeitig wegräumen */
  wegWagen(key) { const e = this.fahrzeuge.get(key); this.fahrzeuge.delete(key); if (e?.v) { if (this.player.vehicle === e.v) this.player.exit?.(true); this.ctx.vehicles.remove?.(e.v); } }
  /** Minispiel in der Geschichte. {medal: 0..3, text, wer, danach: {verloren, geschafft}} */
  async game(id, o = {}) {
    this.check(); const { minigames: M } = this.ctx, spec = M.byId?.[id], soll = o.medal ?? 0; if (!spec) { this.sys.log?.('Minispiel fehlt: ' + id); await this.say('du', 'Das machen wir ein andermal. Der Aufbau ist noch nicht da.'); return { score: null, medal: soll, fehlt: true }; }
    let v = 0; for (;;) {
      if (this.player.mode === 'vehicle') this.player.exit?.(true); this.objective(null); if (!this.auto && !this.ctx.query.has('test')) { const ja = await this.pending((ok) => { this.ctx.input.unlock?.(); return this.karten.spiel(spec, soll, v, ok, M); }); if (!ja && v) return { score: null, medal: 0, skipped: true }; }
      await this.until(() => !M.active, { timeout: 30 }); const her = this.#raeumBuehne(); try { const lauf = M.start(id, { story: true, stay: o.stay }); this.spiel = M.active; if (this.auto) this.#spieleSelbst(M, spec); let res = await this.pending((ok) => { let zu = false; Promise.resolve(lauf).then((r) => { if (!zu) ok(r); }); return () => { zu = true; if (M.active?.spec?.id === id) M.quit?.(); }; });
      this.check(); her(); res ??= { failed: true, medal: 0 }; const m = res.failed ? 0 : res.medal ?? 1; if (!res.failed && m >= soll) { if (o.geschafft) await this.say(o.wer ?? 'du', o.geschafft); return res; }
      v++; const n = await this.#frage(res.quit ? 'Kurz durchatmen?' : t(o.verloren ?? (res.failed ? 'Das war nichts. Kommt vor. Martin hat es auch gesehen.' : 'Schon gut. Aber noch nicht gut genug.')), ['Noch mal', v > 1 || res.quit ? 'Überspringen, ich habe ein Leben' : 'Lieber überspringen'], o.wer); if (n === 1) return { ...res, medal: 0, skipped: true }; } finally { her(); }
    }
  }
  /** Während eines Minispiels verschwinden Kulisse, Figuren und ihre Körper; Rückgabe stellt alles wieder hin */
  #raeumBuehne() { const { world, vehicles } = this.ctx, F = [...this.figuren.values()].filter((f) => !f.aus), K = [...this.koerper], m = this.martin && !this.martin.aus; for (const f of F) f.setVisible(false); for (const k of K) world.removeCollider(k); this.wurzel.visible = false; const A = [...this.fahrzeuge].filter(([, e]) => e.v?.object3d).map(([, e]) => [e.v, e.v.pos.clone(), e.v.heading]); for (const [v] of A) v.object3d.visible = false; let da = false; return () => { if (da) return; da = true; this.wurzel.visible = true; for (const f of F) if (this.figuren.has(f.id)) f.setVisible(true); for (const k of K) if (this.koerper.has(k)) world.addCollider(k); for (const [v] of A) if (vehicles.list?.includes?.(v) ?? true) v.object3d.visible = true; if (m) this.martin?.setVisible(true); }; }
  async #spieleSelbst(M, spec) { for (let i = 0; i < 2400 && !this.tot; i++) { await schlaf(50); const g = M.active; if (g?.running) { await schlaf(300); const m = spec.score?.medals; g.finish(m ? m[m.length - 1] : 1); return; } } }
  /** wartet auf fn() und beendet dann das andere Warten p (Ziel, Sammeln …). hilf: Abkürzung */
  async bisOder(fn, p, hilf) { const l = [...this.offen].filter((e) => !e.neben), mein = l[l.length - 1]; if (mein) { mein.neben = true; if (hilf) mein.hilf = null; } try { await this.pending((ok, e) => { e.neben = true; return this.tick(() => { if (fn()) ok(); }); }, async (ok) => { await hilf?.(); ok(); }); } finally { if (mein && this.offen.has(mein)) mein.ok(false); } return p; }
  /** Zurufe unterwegs, je einmal, höchstens bis zum Ende des Schritts: [{x,z,r?,wer,text,tun?}] -> beenden() */
  unterwegs(l) { const L = l.map((p) => ({ r: 22, ...p })), st = this.schritt; let frei = 0; const aus = this.tick((dt) => { if (this.schritt !== st) return aus(); if ((frei -= dt) > 0 || this.player.locked) return; for (const p of L) if (!p.da && this.weit(p) < p.r) { p.da = true; p.tun?.(this); if (p.text) { frei = 1.6 + t(p.text).length * .05; this.say(p.wer ?? 'navi', p.text).catch(still); } break; } }); return aus; }
  /** nächster Punkt auf einer Straße: {x,z,heading} */
  strasse(x, z, fuss) { const r = this.ctx.world.roads.nearest(x, z, 60, fuss ? undefined : (e) => e.c <= 6); return r ? { x: r.x, z: r.z, heading: r.heading } : { x, z, heading: 0 }; }
  /** Wand suchen: Strahl von (x,z) in Richtung (dx,dz) -> {x,z,nx,nz,heading (Blick zur Wand)} */
  wand(x, z, dx, dz, max = 30, h = 1.3) { const l = hyp(dx, dz) || 1, r = this.ctx.world.raycast(new this.T.Vector3(x, this.y(x, z) + h, z), new this.T.Vector3(dx / l, 0, dz / l), max, { noTerrain: true }); let nx = -dx / l, nz = -dz / l; const d = r?.dist ?? max * .5, X = x + dx / l * d, Z = z + dz / l * d; if (r?.collider?.pts) { const p = r.collider.pts; let b = 1e9; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const ex = p[i] - p[j], ez = p[i + 1] - p[j + 1], q = hyp(ex, ez) || 1, u = klemm(((X - p[j]) * ex + (Z - p[j + 1]) * ez) / q / q, 0, 1), e = hyp(X - p[j] - ex * u, Z - p[j + 1] - ez * u); if (e < b) { b = e; nx = -ez / q; nz = ex / q; } } if (nx * dx + nz * dz > 0) { nx = -nx; nz = -nz; } } return { x: X, z: Z, nx, nz, heading: Math.atan2(nx, nz), treffer: !!r }; }
  /** Schaustück groß über dem Bild: el = Element oder (canvasKontext, w, h) => zeichnen; zeilen wie talk. */
  async zeige(el, zeilen, o = {}) { this.check(); this.#blasenWeg(); this.player.lock?.('story'); const zu = this.karten.schau(el, o); try { for (const z of [zeilen].flat()) await this.#zeile(z, o.wer ?? 'du', true); } finally { zu(); if (!this.tot) this.player.unlock?.('story'); } }
  /** wartet auf eine Bedingung -> true, nach timeout s -> false */
  until(fn, o = {}) { let n = 0; if (o.text) this.objective(o.text); return this.pending((ok) => this.tick((dt) => { n += dt; let r = false; try { r = fn(); } catch (e) { console.error('[story] until', e); r = true; } if (r) ok(true); else if (o.timeout && n > o.timeout || this.auto && n > 6) ok(false); }), o.hilf && (async (ok) => { await o.hilf(); ok(true); })); }
  wait(sek) { let n = this.auto ? Math.min(sek, .05) : sek; return this.pending((ok) => this.tick((dt) => { if ((n -= dt) <= 0) ok(); })); }
  /** Frist mit Anzeige; ruft bei 0 auf (Voreinstellung: Schritt neu). Rückgabe hält sie an. */
  frist(sek, text, bei) { const bolle = this.#ohneBolle(); let n = sek; const off = this.tick((dt) => { if (this.player.locked) return; n -= dt; this.hud('Zeit', n > 0 ? Math.ceil(n) + ' s' : '0 s'); if (n <= 0) { aus(); (bei ?? (() => this.fail(text)))(); } }), aus = () => { off(); bolle(); this.hud('Zeit', null); }; return aus; }
  /** Solange eine Uhr läuft oder jemand verfolgt wird, hält Bolle niemanden an und kein Minispiel bietet sich an. Rückgabe hebt es auf */
  #ohneBolle() { const { story: S, traffic: V } = this.ctx; if (!S) return still; if (!(this.uhren > 0)) { this.uhren = 0; this.bolleAlt = S.ohnePolizei; this.vorrangAlt = S.vorrang; } this.uhren++; S.ohnePolizei = S.vorrang = true; if (V?.police?.phase !== 'gespraech') V?.police?.stop?.(); return this.merke(() => { if (--this.uhren === 0) { S.ohnePolizei = this.bolleAlt; S.vorrang = this.vorrangAlt; } }); }
  #gegenDieUhr(p) { const los = this.#ohneBolle(); p.then(los, los); return p; }
  /** Auf diesem Weg [{x,z}…] parkt niemand mehr in der Fahrspur, in schmalen Straßen auf keiner Seite, bis zum Aufräumen. jetzt: sofort alles (hinter einer Blende), sonst nach und nach */
  freieSpur(pts, jetzt = false) {
    const { world, vehicles, player } = this.ctx, Q = vehicles.parking, W = pts.map(P), K = new Set(), alt = []; if (!Q?.edges || !Q.slots || W.length < 2) return still;
    for (let i = 1; i < W.length; i++) { const a = W[i - 1], b = W[i], n = Math.max(1, Math.ceil(hyp(b.x - a.x, b.z - a.z) / 8)); for (let k = 0; k <= n; k++) world.roads.nearest(a.x + (b.x - a.x) * k / n, a.z + (b.z - a.z) * k / n, 6, (e) => { if (e.c <= 6) K.add(e); return false; }); }
    const quer = (o) => { let m = 1e9, r = 0; for (let i = 1; i < W.length; i++) { const a = W[i - 1], dx = W[i].x - a.x, dz = W[i].z - a.z, l = hyp(dx, dz) || 1, u = klemm(((o.x - a.x) * dx + (o.z - a.z) * dz) / l / l, 0, 1), ex = o.x - a.x - dx * u, ez = o.z - a.z - dz * u, d = hyp(ex, ez); if (d < m) { m = d; r = ez * dx - ex * dz < 0 ? -d : d; } } return r; }; // rechts vom Weg positiv
    const leere = (e) => { K.delete(e); const l = Q.edge(e), stoert = new Set(l.filter((o) => { const q = quer(o); return q > -.5 && q < 5 || e.w < 7.5 && Math.abs(q) < 5; })); if (!stoert.size) return; alt.push([e.i, l]); Q.edges.set(e.i, l.filter((o) => !stoert.has(o))); for (const o of stoert) { if (o.v && o.v !== player.vehicle && !o.v.driver) vehicles.remove?.(o.v); o.v = null; Q.slots.delete(o.key); } };
    if (jetzt) for (const e of [...K]) leere(e); let n = 0; const takt = this.tick((dt) => { if ((n -= dt) > 0) return; n = .25; for (const e of [...K]) if (Q.edges.has(e.i)) leere(e); }); return this.merke(() => { takt(); for (const [i, l] of alt) Q.edges.set(i, l); });
  }
  chase(o) { if (o.type && o.path) this.freieSpur(o.path); return this.#gegenDieUhr(jagd(this, o)); } shadow(o) { return beschatten(this, o); } gates(l, o) { if (!o?.zeit) return tore(this, l, o); this.freieSpur([this.pos, ...l]); return this.#gegenDieUhr(tore(this, l, o)); } kick(o) { return starter(this, o); }
  /** Schritt neu starten. Bricht alles Wartende im Schritt ab; in der eigenen Funktion mit `return s.fail(...)` benutzen. */
  fail(text) { const e = new Stopp('neu', text); this.brich(e); const p = Promise.reject(e); p.catch(still); return p; }
  // --- Bild und Umgebung ---------------------------------------------------------------------------------------
  /** Kamerafahrt mit Balken. [{pos, look, ms, name?, text?, fov?, hart?, bis?: {pos, look}, tun?}]; Taste = nächste Einstellung, Esc = ganze Szene überspringen */
  async cut(l) {
    this.check(); const { cam, player, input } = this.ctx, T = this.T, A = new T.Vector3(), B = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), C = new T.Vector3(), L = new T.Vector3(); let k = 0, dauer = 1, fov = 50, aus = false; player.lock?.('story'); this.karten.balken(true, 1, true); this.redet = (this.redet ?? 0) + 1; this.#blasenWeg(); let bl = 0;
    const glatt = (x) => x * x * (3 - 2 * x); cam.override((c, dt) => { k = Math.min(1, k + dt / dauer); const e = glatt(k); C.lerpVectors(A, B, e); L.lerpVectors(a, b, e); c.position.copy(C); const u = this.ctx.world.height(C.x, C.z) + .25; if (c.position.y < u) c.position.y = u; c.lookAt(L); if (c.fov !== fov) { c.fov = fov; c.updateProjectionMatrix(); } }); this.camFov ??= this.merke(() => { this.ctx.camera.fov = this.ctx.settings.fov; this.ctx.camera.updateProjectionMatrix(); this.camFov = null; });
    const raus = this.tick((dt) => { if ((bl += dt) > .3) { bl = 0; this.#blasenWeg(true); } if (input.pressed('pause') || input.pressed('cancel')) { input.eat('pause'); input.eat('cancel'); aus = true; } }); let erst = true;
    try { for (const s of l) { if (aus) { s.tun?.(this); continue; } const v = (x) => Array.isArray(x) ? x : [x.x, x.y ?? this.y(x.x, x.z) + 1.5, x.z], pos = v(s.pos), look = v(s.look.pos ?? s.look); if (erst || s.hart !== false) { A.set(...pos); a.set(...look); B.set(...v(s.bis?.pos ?? pos)); b.set(...v(s.bis?.look ?? look)); if (!s.bis) { B.lerp(b, .06); } } else { A.copy(C); a.copy(L); B.set(...pos); b.set(...look); } erst = false; k = 0; const text = s.text && t(s.text); dauer = Math.max(.1, Math.max(s.ms ?? 3000, text ? this.player.vehicle ? lesezeitKnapp(text) : lesezeit(text) : 0) / 1000); /* die Kamera fährt, solange der Satz steht */ fov = s.fov ?? 48; s.tun?.(this); const ms = this.auto ? 60 : s.ms ?? klemm(1100 + (text?.length ?? 0) * 56, 2200, 8000);
      if (text) await this.pending((ok) => { let zu = false; this.#zeile({ wer: s.name ?? s.wer ?? '', text, ms, anim: s.anim }, '', true).then(ok, still); const q = this.tick(() => { if (aus && !zu) { zu = true; ok(); } }); return q; }); else { let n = 0; await this.pending((ok) => this.tick((dt) => { n += dt * 1000; if (n > ms || aus || n > 300 && (input.pressed('jump') || input.pressed('enter') || input.pressed('fire'))) ok(); })); } } }
    finally { this.redet--; raus(); if (!this.tot) { this.karten.leer(); this.karten.balken(false); cam.override(null); player.unlock?.('story'); } }
  }
  #blende(an, ms = 400) { return Promise.race([Promise.resolve(this.ctx.ui.fade(an, this.auto ? 1 : ms)), schlaf(ms + 600)]); }
  async fade(an, ms) { this.check(); this.dunkel = an; await this.#blende(an, ms); this.check(); }
  /** Uhrzeit; mit ms als Zeitraffer */
  async hour(h, o = {}) { this.check(); const { sky } = this.ctx; if (!o.ms || this.auto) { sky.setHour?.(h); return; } const a = sky.hour; let d = ((h - a) % 24 + 24) % 24, n = 0; if (d > 18) d -= 24; /* schon kurz darüber: zurück statt einmal um den ganzen Tag */ await this.pending((ok) => this.tick((dt) => { n = Math.min(1, n + dt * 1000 / o.ms); sky.setHour?.((a + d * n * n * (3 - 2 * n) + 24) % 24); if (n >= 1) ok(); })); }
  weather(w) { this.check(); this.ctx.sky.setWeather?.(w); }
  /** fügt ein Objekt in die Szene ein: spawn(mesh, {x,z,y?,heading?,hoch?}) */
  spawn(o3, o) { this.check(); if (o) { o3.position.set(o.x, (o.y ?? this.y(o.x, o.z)) + (o.hoch ?? 0), o.z); if (o.heading != null) o3.rotation.y = o.heading; } if (!o3.parent) this.wurzel.add(o3); this.merke(() => { o3.removeFromParent(); o3.traverse?.((c) => { if (c.geometry && !c.geometry.userData?.shared) c.geometry.dispose(); }); }); return o3; }
  collider(c) { const k = this.ctx.world.addCollider(c); this.koerper.add(k); return this.merke(() => { this.koerper.delete(k); this.ctx.world.removeCollider(k); }); }
  /** Requisite: 'koffer','blatt','these','tuete','kaffee','plakat','letter','laterne','hammer','kegel','imbiss','tisch','stuhl','schirm','kiste','leiter' … */
  prop(art, o) { return requisit(this.T, art, o); }
  /** Martin. Zweiter Aufruf versetzt ihn. {x,z,y?,heading,path:[{x,z,y?}],speed,mode:'gehen'|'schwimmen'|'fliegen',paper:true,loop} -> {fertig: Promise, fliege(), rufe(), papier(b), setVisible(b)} */
  swan(o = {}) { this.check(); if (!this.martin) { const m = this.martin = new Schwan(this); this.merke(() => { m.dispose(); this.martin = null; }); } return this.martin.setze(o); }
  reward(o) {
    this.check(); const { save, ui, bus, audio, shop } = this.ctx; if (o.money) save.addMoney(o.money, 'story'); if (o.vehicle) { const g = save.get('fahrzeuge', []); if (!g.includes(o.vehicle)) save.set('fahrzeuge', [...g, o.vehicle]); try { shop?.unlock?.(o.vehicle); } catch (e) { console.error('[story] shop', e); } }
    const z = [o.text && t(o.text), o.money && `+ ${o.money} €`].filter(Boolean); const zeile = z.join(' · '); if (zeile && !this.belohnung.includes(zeile)) this.belohnung.push(zeile); bus.emit('story:reward', { ...o, chapter: this.kapitel.id }); ui.banner(o.titel ?? 'Bekommen', z.join(' · '), { ms: 3200 }); audio.play(o.vehicle ? 'fanfare' : 'coin');
  }
  /** Ende: alles weg, Kamera, Balken, Sperren zurück */
  dispose() { this.tot = true; this.brich(new Stopp('ende')); this.#blick = null; this.raeume(); this.ticks.clear(); this.stopp = null; try { this.#schrittEnde(); } finally { this.stopp = new Stopp('ende'); } if (this.dunkel) this.ctx.ui.fade(false, 300); this.karten.dispose(); this.wurzel.removeFromParent(); }
}
/** Fahrzeug versetzen, egal wie es gebaut ist */
export function stelleWagen(v, x, z, h, y) { if (v.place) v.place(x, z, h ?? v.heading, y); else if (v.teleport) v.teleport(x, z, h ?? v.heading, y); else { v.pos.set(x, y, z); if (h != null) v.heading = h; v.vel?.set?.(0, 0, 0); } }
export const schlaf = (ms) => new Promise((r) => setTimeout(r, ms));
export const laenge = (p) => { let l = 0; for (let i = 1; i < p.length; i++) l += hyp(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z); return l; };
