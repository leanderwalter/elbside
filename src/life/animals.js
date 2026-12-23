// Tiere der Stadt. Wilde Tiere leben in Gruppen (animals-orte.js, animals-verhalten.js) und werden je Art in einem Aufruf gezeichnet; einzelne Tiere für Minispiele und Geschichte gibt make().
// Für andere Systeme (ctx.animals):
//   make(art, {scale, fell, seed, name, lage, carry, auto}) -> {object3d, play(anim, {once, speed}), update(dt), goto(x, y|null, z, {speed}) -> Promise, flyTo(punkte, {speed, land, loop}) -> Promise,
//        attack(ziel, {zwick}) -> Promise, carry(an|Object3D), setSpeed(v), lookAt(p|null), ruf(), stop(), dispose()}. object3d darf frei bewegt werden, die Beine folgen. auto: true = das System ruft update.
//        Arten: taube spatz storch kranich schwan ente entin kueken huhn katze hund schaeferhund schaf lamm pferd fohlen reh kitz kuh biber frosch fisch
//        Anims: idle walk run trot fly swim · picken grasen trinken putzen rufen sitzen liegen schlafen froh wachsam angriff drohen fluegeln schuetteln gruendeln scharren nagen sprung (englische Namen gehen auch)
//   martin  {object3d, goto, carry, flyTo, attack, place(x, y|null, z, heading), play, frei() (wieder eigenes Leben), verstecken(bool)}
//   scare(x, z, r, y?)  Lärm: alles in der Nähe flieht · feed(x, z)  Futter ausstreuen · nearest(x, z, r, art?) -> {id, x, z, name} | null · heart(p, n), splash(x, y, z, s), feathers(x, y, z, farbe, n)
//   hide(bool)  alle wilden Tiere ausblenden · cranes()  Kranichkeil · fishJump(x, z, y)
// Ereignisse: animal:pet {kind, name, n, total}, animal:feed {kind}, animal:zwick {martin, n}
import * as THREE from 'three';
import { TILE, tileOf } from '../core/geo.js';
import { art, ARTEN } from './animals-arten.js';
import { Herde, Flecken } from './animals-rig.js';
import { Effekte, stimmen } from './animals-fx.js';
import { Umwelt, drohe, auf, wahl, zuf } from './animals-verhalten.js';
import { ORTE, TYP, ZELLE, baue, lebensraum, daecher } from './animals-orte.js';
import { Kleine } from './animals-klein.js';
import { Figur, Martin } from './animals-martin.js';
import { passt } from './animals-winter.js';

const PLATZ = { gans: 40, rotkehlchen: 12, taube: 72, spatz: 48, ente: 24, entin: 40, schwan: 12, storch: 16, kranich: 16, huhn: 24, katze: 12, hund: 12, schaf: 40, pferd: 6, reh: 14, kuh: 26, biber: 6, frosch: 14, fisch: 6 }, STREICHEL = { katze: 1, hund: 1, schaf: 1, pferd: 1, kuh: 1, huhn: 1, reh: 1, biber: 1, frosch: 1, schwan: 1, storch: 1 }, FUTTER = { taube: 'Tauben', spatz: 'Spatzen', ente: 'Enten', entin: 'Enten' };
const SPRUCH = {
  katze: ['{n} lässt das zu. Das ist viel.', '{n} schnurrt. Du bist eingestellt.', '{n} hat genug. Nein, doch nicht.'], hund: ['{n} findet dich großartig. {n} findet alle großartig.', '{n} wedelt den halben Bürgersteig sauber.'], schaf: ['Weich. Riecht nach Deich.', 'Das Schaf nimmt es hin.'], pferd: ['{n} prüft deine Taschen. Nichts. Enttäuschend.', '{n} schnaubt dir ins Ohr. Das war nett gemeint.'], kuh: ['{n}: feuchte Nase, klare Meinung.', '{n} kaut weiter. Du hast ihre volle Aufmerksamkeit.'],
  huhn: ['Das Huhn ist überrascht. Du auch.'], reh: ['Es hat stillgehalten. Erzähl es keinem.'], biber: ['Ein Biber zum Anfassen. Baut trotzdem weiter.'], frosch: ['Kein Prinz. Nur Frosch.'], schwan: ['Streicheln? Mutig.'], storch: ['Er klappert. Das heißt: Abstand.'], martin: ['Martin streicheln. Das hat noch keiner zweimal gemacht.'],
};
const FUTTERSPRUCH = { taube: ['Die Stadtreinigung mag das nicht. Die Tauben schon.', 'Ab jetzt kennen sie dein Gesicht.'], spatz: ['Weg, bevor es unten war.'], ente: ['Haferflocken statt Brot. Die Enten danken es dir.', 'Die Enten reden jetzt gut über dich.'] };
const HIRT = ['Moin. Vierzehn Stück. Wenn du dreizehn zählst, zähl noch mal.', 'Harras macht die Arbeit. Ich mach das Gesicht dazu.', 'Schafe sind einfach. Menschen laufen auch hinterher, blöken nur mehr.', 'Der Deich hält, weil die Tiere ihn festtreten. Vier Hufe, ein Bauamt.', 'Hast du einen weißen Schwan gesehen? Der hat meine Zeitung.'];

export default {
  id: 'animals',
  init(ctx) {
    this.ctx = ctx; this.fx = new Effekte(ctx.scene); stimmen(ctx.audio); const U = this.U = new Umwelt(ctx, this.fx); U.daecher = daecher; for (const a of ARTEN) art(a); this.herden = {}; this.herde = (id) => this.herden[id] ??= new Herde(id, PLATZ[id] ?? 16, ctx.scene); this.flecken = new Flecken(110, ctx.scene); this.gruppen = new Map(); this.zellen = new Map(); this.figuren = new Set(); this.klein = new Kleine(U, this.herde); this.V = new THREE.Vector3(); this.K = new THREE.Sphere(); this.F = new THREE.Frustum(); this.M = new THREE.Matrix4(); this.takt = 0; this.eile = 2; this.laerm = []; this.pool = []; this.lp = new THREE.Vector3(1e9, 0, 0); this.da = new Set(); this.weg = false; this.nah = null; this.zaehl = 0;
    this.martin = new Martin(this); ctx.scene.add(this.martin.object3d); this.figuren.add(this.martin);
    ctx.bus.on('player:teleport', () => { this.eile = 2; this.lp.x = 1e9; }); for (const e of ['horn', 'vehicle:horn', 'traffic:horn']) ctx.bus.on(e, (d) => { const p = d?.pos ?? d?.v?.pos ?? d; if (p?.x != null) this.scare(p.x, p.z, 24, p.y); }); ctx.bus.on('vehicle:crash', ({ v, force = 1 } = {}) => v?.pos && this.scare(v.pos.x, v.pos.z, 16 + Math.min(20, force * 3), v.pos.y));
    this.ab = [ctx.interact.add({ get x() { return U.ziel?.x ?? 1e7; }, get z() { return U.ziel?.z ?? 1e7; }, get y() { return U.ziel?.y; }, r: 9, key: 'talk', prio: -.25, label: () => ({ de: U.ziel?.text ?? '' }), enabled: () => !!U.ziel, action: () => this._benutze() })];
  },

  // ---------------------------------------------------------------- für andere
  make(kind, o = {}) { const f = new Figur(this, kind, o); if (o.auto) this.figuren.add(f); return f; },
  scare(x, z, r = 20, y) { this.laerm.push({ x, z, r, y: y ?? this.ctx.world.height(x, z), t: .35 }); },
  feed(x, z) { let n = 0; for (const g of this.gruppen.values()) if (g && (g.art === 'schwarm' || g.art === 'wasser') && g.l.some((w) => Math.hypot(w.t.x - x, w.t.zz - z) < 15)) { g.futter = { x, z, t: 11 }; n++; for (const w of g.l) if (w.zust === 'ruhe') { w.u = Math.random() * .8; w.geht = false; } } return n; },
  nearest(x, z, r = 10, kind) { let b = null, m = r; for (const g of this.gruppen.values()) if (g) for (const w of g.l) { if (w.aus || kind && w.t.id !== kind) continue; const d = Math.hypot(w.t.x - x, w.t.zz - z); if (d < m) { m = d; b = w; } } return b && { id: b.t.id, x: b.t.x, y: b.t.y, z: b.t.zz, name: b.name, w: b }; },
  heart(p, n = 3) { this.fx.herz(p, n); }, splash(x, y, z, s = 1) { this.fx.platsch(x, y, z, s); }, feathers(x, y, z, f = '#f4f1ea', n = 6) { this.fx.federn(x, y, z, f, n); },
  hide(v = true) { this.weg = v; if (v) for (const h of Object.values(this.herden)) { h.start(); h.ende(); } if (v) { this.flecken.start(); this.flecken.ende(0); } }, cranes() { this.klein.kraniche(); }, fishJump(x, z, y) { this.klein.sprung(x, z, y ?? this.ctx.world.waterLevel(x, z) ?? 0); },
  get count() { return this.zaehl; },

  // ---------------------------------------------------------------- Ablauf
  update(dt) {
    const { ctx, U, fx } = this, T = ctx.time; this._umwelt(dt); if ((this.takt -= dt) < 0) { this.takt = this.eile > 0 ? .06 : .3; this._strom(); }
    if (this.eile > 0) this.eile -= dt; for (const f of this.figuren) f.update(dt); for (const h of Object.values(this.herden)) h.start(); this.flecken.start(); this.klein.update(dt); let n = 0;
    if (!this.weg) { const cam = ctx.camera; this.F.setFromProjectionMatrix(this.M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const c = cam.position, K = this.K;
      for (const g of this.gruppen.values()) { if (!g) continue; g.update(dt); for (const w of g.l) { const t = w.t, d = Math.hypot(t.x - c.x, t.y - c.y, t.zz - c.z), weit = 60 + w.r * 260; K.center.set(t.x, t.y + .5, t.zz); K.radius = 3 + w.r; const sicht = d < 14 || d < weit && this.F.intersectsSphere(K); w.sicht = sicht; w.akk += dt; const teil = sicht ? d < 55 ? 1 : 2 : d < 40 ? 2 : 4; if ((T.frame + w.i) % teil === 0) { g.denke(w, w.akk); if (sicht) t.schritt(w.akk); w.akk = 0; } if (sicht && !w.aus) { this.herde(t.id).dazu(t, d); n++; if (d < 45 && w.r < .5 && t.lage === 'boden') this.flecken.dazu(t); } } }
      this._menschen(dt); }
    this.zaehl = n; for (const h of Object.values(this.herden)) h.ende(); this.flecken.ende(U.nacht); fx.update(dt, U.nacht); if (T.frame % 6 === 0) this._suche();
  },
  _umwelt(dt) {
    const { ctx, U } = this, { player: P, sky } = ctx, s = U.s, p = P.vehicle?.pos ?? P.pos, d = this.lp.x > 1e8 ? 0 : p.distanceTo(this.lp) / dt; this.lp.copy(p); s.v += ((d > 90 ? 0 : d) - s.v) * (1 - Math.exp(-14 * dt)); s.x = p.x; s.y = p.y; s.z = p.z; s.fuss = !P.vehicle && P.mode !== 'free'; s.frei = !P.locked && !ctx.minigames?.active; s.sicht = P.object3d?.visible !== false; U.stunde = sky.hour ?? 12; U.nacht = sky.night ?? 0; U.wetter = sky.weather ?? 'clear'; U.nachtruhe = U.nacht > .6;
    const l = U.gefahren; l.length = 0; if (s.fuss && s.sicht) { const g = this.spieler ??= { art: 0 }; g.x = s.x; g.y = s.y; g.z = s.z; g.v = s.v; l.push(g); }
    let k = 0; const auto = (x, y, z, v) => { if (k >= 40 || Math.abs(x - s.x) > 150 || Math.abs(z - s.z) > 150) return; const g = this.pool[k] ??= { art: 1 }; k++; g.x = x; g.y = y; g.z = z; g.v = v; l.push(g); };
    for (const v of ctx.vehicles?.list ?? []) { /* auch der Verkehr steht in dieser Liste */ const q = Math.abs(v.speed ?? 0); if (q > 1 && v.pos) auto(v.pos.x, v.pos.y, v.pos.z, q); if (v.controls?.horn && !(v._tierhupe > ctx.time.now)) { v._tierhupe = ctx.time.now + .5; this.scare(v.pos.x, v.pos.z, 26, v.pos.y); } }
    if (P.vehicle && ctx.input.pressed('horn')) this.scare(s.x, s.z, 28, s.y); U.laerm = this.laerm.length > 0; for (let i = this.laerm.length - 1; i >= 0; i--) { const g = this.laerm[i]; g.art = 2; g.v = 9; if ((g.t -= dt) < 0) this.laerm.splice(i, 1); else l.push(g); }
  },
  /** Kachel geladen? Vorher keine Tiere, sonst stehen sie im Haus. */
  _bereit(x, z) { const [a, b] = tileOf(x, z), k = a + ',' + b; if (this.da.has(k)) return true; const w = this.ctx.world; w.tileBuildings?.(a, b).then(() => this.da.add(k)); return false; },
  _strom() {
    const { U } = this, s = U.s; if (s.v > 45) { this.eile = 0; } const Z = Math.floor(s.x / ZELLE), W = Math.floor(s.z / ZELLE); let neu = 0; const max = this.eile > 0 ? 4 : 1, t0 = performance.now();
    const pruef = (o) => { const T = TYP[o.typ], d = Math.hypot(o.x - s.x, o.z - s.z), da = this.gruppen.get(o.id); if (!passt(o)) { if (da !== undefined) this._raus(o.id, da); return; } /* Jahreszeit, siehe animals-winter.js */ if (da === undefined) { if (d < T.r && neu < max && s.v < 60 && (!T.wach || T.wach(U)) && this._bereit(o.x, o.z)) { if (o.typ !== 'stoerche' && this.eile <= 0 && d < 38 && !this._verdeckt(o)) return; neu++; const g = baue(U, o); this.gruppen.set(o.id, g ?? null); if (g?.o.karren) this._hirte(g); } } else if (d > T.r + 45 || da && T.wach && !T.wach(U) && d > 30 && !da.l.some((w) => w.sicht && !w.aus)) this._raus(o.id, da); };
    for (const o of ORTE) pruef(o); for (let i = Z - 2; i <= Z + 2; i++) for (let j = W - 2; j <= W + 2; j++) { const k = i + ',' + j; let c = this.zellen.get(k); if (!c) { if (this.eile <= 0 && performance.now() - t0 > 1) { this.takt = 0; continue; } /* der Rest kommt im nächsten Bild */ if (this.zellen.size > 400) this.zellen.clear(); this.zellen.set(k, c = lebensraum(U, i, j)); } for (const o of c) pruef(o); }
    for (const [id, g] of this.gruppen) { if (g) { if (g.l.some((w) => w.weg)) g.l = g.l.filter((w) => !w.weg); if (Math.hypot(g.x - s.x, g.z - s.z) > TYP[g.typ].r + 90) this._raus(id, g); } else if (this.gruppen.size > 300) this.gruppen.delete(id); }
  },
  /** nah am Spieler nur dort auftauchen, wo er nicht hinschaut */
  _verdeckt(o) { this.K.center.set(o.x, this.ctx.world.height(o.x, o.z) + 1, o.z); this.K.radius = 9; return !this.F.intersectsSphere(this.K); },
  _raus(id, g) { if (g) { g.dinge?.weg(); if (g.hirte) { g.hirte.p.dispose(); g.hirte.ab(); } } this.gruppen.delete(id); },
  _hirte(g) { const { ctx } = this, [kx, kz] = g.o.karren, c5 = Math.cos(.5), s5 = Math.sin(.5), x = kx + 1.29 * c5 + .5 * s5, z = kz - 1.29 * s5 + .5 * c5, p = ctx.people.make({ seed: 77, outfit: 'bauer', hat: 'schieber', beard: 'voll', age: 66 }); p.object3d.position.set(x, ctx.world.height(x, z), z); p.object3d.rotation.y = Math.atan2(-c5, s5); p.play('lean'); if (!p.object3d.parent) ctx.scene.add(p.object3d); let i = 0; const h = g.hirte = { p, x, z, ab: ctx.interact.add({ x, z, r: 2.4, key: 'talk', label: { de: 'Schäfer ansprechen' }, action: () => { p.play('talk', { once: true }); ctx.ui.subtitle('Schäfer Henning', HIRT[i++ % HIRT.length], 4200); h.t = 5; } }) }; },
  _menschen(dt) { const s = this.U.s; for (const g of this.gruppen.values()) { const h = g?.hirte; if (!h) continue; const d = Math.hypot(h.x - s.x, h.z - s.z); h.p.object3d.visible = d < 160; if (d < 60) { h.p.lookAt?.(h.t > 0 || d < 5 ? this.ctx.player.object3d : null); if (h.t > 0 && (h.t -= dt) <= 0) h.p.play('lean'); h.p.update(dt); } } },

  // ---------------------------------------------------------------- Streicheln und Füttern
  _suche() {
    const { U, ctx } = this, s = U.s; U.ziel = null; if (this.weg || !s.fuss || ctx.player.mode !== 'foot') return; let m = 9, f = 0, fw = null; const mit = (w, name) => { const t = w.t, d = Math.hypot(t.x - s.x, t.zz - s.z) - w.r * .55; if (d < 1.75 && d < m && Math.abs(t.y - s.y) < 2.4 && !w.aus && t.lage !== 'luft' && w.zust !== 'jagen' && w.zust !== 'flucht') { m = d; U.ziel = { x: t.x, y: s.y, z: t.zz, w, text: `${w.name ?? name ?? t.art.name} streicheln` }; } };
    for (const g of this.gruppen.values()) { if (!g) continue; if (Math.hypot(g.x - s.x, g.z - s.z) > g.r + 60) continue; for (const w of g.l) { if (STREICHEL[w.t.id]) mit(w); else if (FUTTER[w.t.id] && w.zust === 'ruhe' && !w.folgt) { const d = Math.hypot(w.t.x - s.x, w.t.zz - s.z); if (d < 7.5 && Math.abs(w.t.y - s.y) < 4.5) { f++; if (!fw || d < fw.d) fw = { d, w }; } } } } if (!this.martin.aus && !this.doppelt) mit(this.martin.w);
    if (!U.ziel && f > 1 && fw.w.g.futter == null) { const t = fw.w.t; U.ziel = { x: s.x, y: s.y, z: s.z, futter: fw.w, text: `${FUTTER[t.id]} füttern` }; }
    if (ctx.time.frame % 60 === 0) { const st = ctx.scene.children.find((o) => o.name === 'story'), sw = st?.children.find((o) => o.name === 'figur:martin'); this.doppelt = !!sw?.visible; }
  },
  _benutze() {
    const { U, ctx, fx } = this, z = U.ziel, s = U.s, P = ctx.player, anim = (n) => P.anim ? P.anim(n, { once: true }) : P.person?.play?.(n, { once: true }); if (!z) return;
    if (z.futter) { const w = z.futter, t = w.t, d = Math.hypot(t.x - s.x, t.zz - s.z) || 1, dx = (t.x - s.x) / d, dz = (t.zz - s.z) / d, k = Math.min(3.4, Math.max(1.6, d * .7)); P.heading = Math.atan2(-dx, -dz); anim('throw'); fx.krumen(s.x + dx * .4, s.y + 1.1, s.z + dz * .4, dx * k * 1.3, dz * k * 1.3); ctx.audio.play('whoosh', { pos: s, vol: .3, rate: 1.4 }); const x = s.x + dx * k, n = s.z + dz * k; w.g.art === 'wasser' && !U.wasser(x, n) ? this.feed(t.x - dx, t.zz - dz) : this.feed(x, n); const id = t.id === 'entin' ? 'ente' : t.id, a = ctx.save.get('tiere.gefuettert', 0) + 1; ctx.save.set('tiere.gefuettert', a); ctx.bus.emit('animal:feed', { kind: id, n: a }); if (a < 3 || Math.random() < .25) ctx.ui.toast({ de: wahl(FUTTERSPRUCH[id]) }); U.ziel = null; return; }
    const w = z.w, t = w.t, id = t.id; P.heading = Math.atan2(-(t.x - s.x), -(t.zz - s.z)); const st = { ...ctx.save.get('tiere.gestreichelt', {}) }, art_ = w.martin ? 'martin' : id; st[art_] = (st[art_] ?? 0) + 1; ctx.save.set('tiere.gestreichelt', st); const total = Object.values(st).reduce((a, b) => a + b, 0); if (st[art_] < 3 || Math.random() < .3) ctx.ui.toast({ de: wahl(SPRUCH[art_] ?? SPRUCH.schaf).replaceAll('{n}', w.name ?? t.art.name) }); ctx.bus.emit('animal:pet', { kind: art_, name: w.name, n: st[art_], total });
    if (id === 'schwan') { w.pause = 0; if (w.martin) this.martin.eigen = true; return drohe(U, w); } anim(t.y - s.y < .4 && w.r < 1 ? 'kneel' : 'wave'); w.zahm = 30; w.geht = false; w.streich = id === 'katze' ? 4 : 2.8; w.u = Math.max(w.u, w.streich + .4); w.n = (w.n ?? 0) + 1; t.spiel('froh', { dauer: w.streich, danach: id === 'katze' ? 'sitzen' : 'idle' }); fx.herz(t.kopfOrt(this.V, .15), 4); ctx.audio.play('pop', { pos: this.V, vol: .4, rate: 1.3 }); const a = t.art.toene; U.laut(a.froh ?? a.ruf, t.x, t.y, t.zz, .8, 1 / Math.sqrt(w.gross), 0);
    if (id === 'hund' && !w.hund && w.n === 2) { w.folge = 75; ctx.ui.toast({ de: `${w.name} kommt mit. Das war nicht abgesprochen.` }); } if (id === 'reh') { w.u = .1; setTimeout(() => this.scare(s.x, s.z, 9), 1400); } if (id === 'storch') { t.spiel('rufen', { neu: true, dauer: 2.5 }); }
  },
};
