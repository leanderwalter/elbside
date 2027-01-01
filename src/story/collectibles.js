// Fundstücke auf der ganzen Karte: 95 Thesen-Zettel, 40 Tafeln, 12 Gartenzwerge, 10 Schanzen, 8 Münzfernrohre. Fortschritt im Telefon-Album.
//
// ctx.collectibles = {
//   list: [{id, art: 'these'|'tafel'|'zwerg'|'schanze'|'blick', group, name, text, icon, x, z, found}],  found: Set<id>,
//   anzahl(art?) -> {n, von},  naechste(art) -> nächstes noch nicht gefundenes,  finde(id) (Test: gilt sofort als gefunden),
//   lupe(sek) (zeigt die drei nächsten Zettel), tafelkarte() (Weg zur nächsten ungelesenen Tafel), pfeife() (nächster Zwerg pfeift zurück), weiten: {schanzeId: Meter} }
// Ereignisse: collect {id, art, n, von, ernst?};  schanze:weite {id, name, weite, rekord}
import * as THREE from 'three';
import THESEN from './collectibles-thesen.js';
import FAKTEN from './fakten.js';
import { THESEN_ORTE, TAFELN, ZWERGE, SCHANZEN, BLICKE } from './collectibles-orte.js';
import { ding, stoff, pflockGeo, blattGeo, blattBild, scheinMat, tafelGeo, tafelFlaeche, tafelBild, zwergBau, rampenBau, rampe, RL, RB, RH, mastGeo, mastFlaeche, mastBild, fernrohrFuss, kopfBau } from './collectibles-bau.js';
import { Fernrohr } from './collectibles-fernrohr.js';
import { album } from './collectibles-album.js';
import { obj, liste, zahl, zahlen } from './shop-stand.js';
import { FUND } from './jobs-lohn.js';
import { takt } from '../core/takt.js';
import { einmal } from '../core/sparen.js';
import './jobs-shop.css';
const { abs, min, max, hypot, sin, cos, atan2, PI, round, random, floor } = Math, wrap = (a) => a - 2 * PI * round(a / (2 * PI));
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), NAH = 280, VIELE = 28, WEIT = { schanze: 420, blick: 220, zwerg: 130 }, VORLAUF = 130; // WEIT: ab hier zu sehen (m), gebaut wird VORLAUF Meter früher
export const GRUPPEN = { these: 'Thesen', tafel: 'Tafeln', zwerg: 'Zwerge', schanze: 'Schanzen', blick: 'Fernrohre' };

export default {
  id: 'collectibles', list: [], found: new Set(), weiten: {}, byId: {}, offen: 0,

  init(ctx) {
    this.ctx = ctx; const f = Object.fromEntries(FAKTEN.map((q) => [q.id, q])), L = this.list = [];
    THESEN.forEach((text, i) => { const o = THESEN_ORTE[i]; if (o) L.push({ id: 'these-' + (i + 1), art: 'these', nr: i + 1, x: o[0], z: o[1], wo: o[2], name: { de: `These ${i + 1}` }, text: { de: text }, icon: 'brief' }); });
    for (const [id, x, z, h] of TAFELN) { const q = f[id]; if (q) L.push({ id: 'tafel-' + id, art: 'tafel', x, z, h, wo: q.ort, ernst: q.ton === 'ernst', fakt: q, name: { de: q.titel }, text: { de: q.text }, icon: 'info' }); }
    ZWERGE.forEach((o) => L.push({ ...o, art: 'zwerg', name: { de: o.name }, text: { de: `„${o.text}“` }, icon: 'person' })); SCHANZEN.forEach((o) => L.push({ ...o, art: 'schanze', name: { de: o.name }, text: { de: o.text }, icon: 'flagge' })); BLICKE.forEach((o) => L.push({ ...o, art: 'blick', name: { de: o.name }, text: { de: o.text }, icon: 'stern' }));
    for (const o of L) { o.group = GRUPPEN[o.art]; this.byId[o.id] = o; Object.defineProperty(o, 'found', { get: () => this.found.has(o.id), enumerable: true }); }
    this.arten = Object.groupBy ? Object.groupBy(L, (o) => o.art) : L.reduce((m, o) => ((m[o.art] ??= []).push(o), m), {}); this.lade(); ctx.bus.on('save:reset', () => { this.lade(); this.frisch(); });
    this.grp = new THREE.Group(); this.grp.name = 'fundstuecke'; ctx.scene.add(this.grp); this.bau(); this.rohr = new Fernrohr(ctx, this); this.uhr = 0; this.takt = 0; this.nahe = []; this.flug = null; this.zettel = []; this.geruht = 0;
    for (const o of this.arten.tafel) { o.y = ctx.world.ground(o.x, o.z, ctx.world.height(o.x, o.z) + .5).y; o.weg = ctx.interact.add({ x: o.x - sin(o.h) * .5, z: o.z - cos(o.h) * .5, r: 2.3, key: 'talk', prio: -.05, label: { de: 'Tafel lesen' }, enabled: () => { const p = ctx.player.pos; return !ctx.innen?.raum?.(p.x, p.y + 1, p.z); } /* nicht durch die Wand */, action: () => this.lies(o) }); }
    for (const o of this.arten.zwerg) ctx.interact.add({ x: o.x, z: o.z, r: 2.4, key: 'talk', prio: .1, label: { de: 'Zwerg begrüßen' }, action: () => this.gruss(o) });
    for (const o of this.arten.blick) ctx.interact.add({ x: o.x + sin(o.h) * .6, z: o.z + cos(o.h) * .6, r: 1.9, label: { de: 'Durchs Fernrohr schauen' }, action: () => this.rohr.auf(o) });
    this.schilder(); ctx.bus.on('ready', () => { ctx.ui.phone?.register?.(album(this)); this.raeumen(); this.auszahlen(); });
  },
  lade() { const s = obj(this.ctx.save.get('funde', {})); this.found = new Set(liste(s.ids).filter((i) => Object.hasOwn(this.byId, i))); this.offen = max(0, zahl(s.offen)); this.weiten = zahlen(s.weiten, (i) => Object.hasOwn(this.byId, i)); },
  merke() { this.ctx.save.set('funde', { ids: [...this.found], weiten: this.weiten, ...(this.offen ? { offen: this.offen } : null) }); },
  anzahl(art) { const l = art ? this.arten[art] ?? [] : this.list; let n = 0; for (const o of l) if (this.found.has(o.id)) n++; return { n, von: l.length }; },
  ort() { const p = this.ctx.player; return p?.vehicle?.pos ?? p?.pos ?? _p.set(0, 0, 0); },
  naechste(art = 'these', k = 1) { const p = this.ort(), l = (this.arten[art] ?? []).filter((o) => !this.found.has(o.id)).map((o) => ({ o, d: hypot(o.x - p.x, o.z - p.z) })).sort((a, b) => a.d - b.d); return k === 1 ? l[0]?.o ?? null : l.slice(0, k).map((q) => q.o); },

  // --- Dinge in der Welt ---
  bau() {
    const inst = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.grp.add(m); return m; };
    this.pflock = inst(pflockGeo(), stoff(), VIELE); this.pflock.castShadow = true; this.blatt = inst(blattGeo(), new THREE.MeshStandardMaterial({ map: blattBild(), side: THREE.DoubleSide, roughness: .9 }), VIELE); this.blatt.castShadow = true; this.schein = inst(new THREE.PlaneGeometry(1, 1), scheinMat(), VIELE); this.schein.renderOrder = 5;
    this.tafeln = inst(tafelGeo(), stoff(), 14); this.tafeln.castShadow = this.tafeln.receiveShadow = true; const F = tafelFlaeche(); this.flaechen = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(F, new THREE.MeshStandardMaterial({ roughness: .8 })); m.visible = false; m.receiveShadow = true; m.o = null; this.grp.add(m); return m; }); this.bilder = new Map();
    this.fliegt = new THREE.Mesh(this.blatt.geometry, this.blatt.material); this.fliegt.visible = false; this.grp.add(this.fliegt); this.gross = new Map(); this.werk = new Map();
  },
  /** Halme, Büsche und Bänke weg von den Schanzen: zwei Kreise decken Rampe und das flache Ende ab, daneben wächst die Wiese weiter */
  raeumen() { for (const o of this.arten.schanze) for (const k of [-2.5, 2.4]) for (const q of [this.ctx.vegetation, this.ctx.furniture]) q?.clear?.(o.x + o.fx * k, o.z + o.fz * k, 3.4); },
  /** Körper für Tafeln und Schanzen stehen immer, die Modelle nur in der Nähe */
  schilder() {
    const w = this.ctx.world; for (const o of this.arten.tafel) { const c = cos(o.h), s = sin(o.h); w.addCollider({ type: 'box', x: o.x, z: o.z, w: 1.2, d: .12, rot: o.h, y0: o.y - 1, y1: o.y + 2.1, kind: 'tafel' }); void c; void s; }
    for (const o of this.arten.schanze) { const fx = -sin(o.h), fz = -cos(o.h); Object.assign(o, { fx, fz }); const ya = w.height(o.x - fx * RL / 2, o.z - fz * RL / 2), yb = w.height(o.x + fx * RL / 2, o.z + fz * RL / 2); o.y = ya; o.kipp = (yb - ya) / RL; const k = (s, q) => [o.x + fx * s - fz * q, o.z + fz * s + fx * q], pts = [...k(-RL / 2, -RB / 2), ...k(-RL / 2, RB / 2), ...k(RL / 2, RB / 2), ...k(RL / 2, -RB / 2)];
      w.addCollider({ type: 'poly', pts, y0: min(ya, yb) - 1, y1: max(ya, yb) + RH, walkable: true, ghost: true, kind: 'rampe', top: (x, z) => { const s = (x - o.x) * fx + (z - o.z) * fz + RL / 2; return ya + o.kipp * s + rampe(s); }, data: { schanze: o.id } });
      // die Fahrbahn trägt nur (ghost), sonst schiebt sie steile Wagen zur Seite; Kante und Flanken halten als niedrige Bretter auf
      for (const [a, b, q0, q1, hoch] of [[RL - .25, RL - .05, -1, 1, .6], [3.9, 5.6, -1, -.93, .45], [3.9, 5.6, .93, 1, .45], [5.6, RL - .3, -1, -.93, .6], [5.6, RL - .3, .93, 1, .6]]) { const s0 = a - RL / 2, s1 = b - RL / 2, A = q0 * RB / 2, Z = q1 * RB / 2; w.addCollider({ type: 'poly', pts: [...k(s0, A), ...k(s0, Z), ...k(s1, Z), ...k(s1, A)], y0: min(ya, yb) - 1, y1: ya + o.kipp * a + hoch, kind: 'rampe', data: { schanze: o.id } }); }
      for (const q of [-1, 1]) for (const a of [0, .75]) { const [x, z] = k(-RL / 2 + 7.6 - a, q * (RB / 2 + .66)); w.addCollider({ type: 'circle', x, z, r: .28, y0: ya - 1, y1: ya + .85, kind: 'tonne' }); } }
    for (const o of this.arten.blick) { o.y = w.ground(o.x, o.z, w.height(o.x, o.z) + .5).y; w.addCollider({ type: 'circle', x: o.x, z: o.z, r: .24, y0: o.y - 1, y1: o.y + 1.4, kind: 'fernrohr' }); }
    for (const o of this.arten.zwerg) { o.y = w.ground(o.x, o.z, w.height(o.x, o.z) + .5).y; o.blickt = o.h ?? 0; w.addCollider({ type: 'circle', x: o.x, z: o.z, r: .17, y0: o.y - 1, y1: o.y + .6, kind: 'zwerg' }); }
  },
  /** Zwerg, Fernrohr oder Schanze. Am Stück kostet so ein Modell 5 bis 20 ms, darum hält der Bau nach jedem kleinen Teil an */
  *modell(o) {
    const g = new THREE.Group();
    if (o.art === 'zwerg') g.add(ding(yield* zwergBau(o.muetze, o.jacke, o.ding))); else if (o.art === 'blick') { g.add(ding(this.fussG ??= fernrohrFuss())); yield; g.kopf = ding(this.kopfG ??= yield* kopfBau()); g.kopf.position.y = 1.18; g.add(g.kopf); }
    else { const r = ding(this.rampeG ??= yield* rampenBau()); yield; const m = ding(this.mastG ??= mastGeo()); this.mastF ??= mastFlaeche(); yield; const bild = mastBild(o.name.de, this.weiten[o.id]); yield; const t = new THREE.Mesh(this.mastF, new THREE.MeshStandardMaterial({ map: bild, roughness: .7 })); r.position.y = o.kipp * RL / 2; r.rotation.x = atan2(o.kipp, 1); const q = RB / 2 + 2.1, x = o.x - o.fz * -q, z = o.z + o.fx * -q; void x; void z; const mast = new THREE.Group(); mast.add(m, t); mast.position.set(-q, this.ctx.world.height(o.x + o.fz * q, o.z - o.fx * q) - o.y, RL / 2 - 1); g.add(r, mast); g.tafel = t; }
    g.position.set(o.x, o.y, o.z); g.rotation.y = o.h ?? 0; g.visible = o.d < WEIT[o.art]; this.grp.add(g); this.gross.set(o.id, g);
  },
  /** baut am nächsten bestellten Modell weiter, höchstens 1,5 ms je Bild und nur, was das gemeinsame Konto hergibt */
  bauen() {
    if (!this.werk.size) return; const ms = takt.zeit(this.ctx, 'fundstuecke', 1.5); if (!ms) return; const t0 = performance.now(); let b = null; for (const w of this.werk.values()) if (!b || w.o.d < b.o.d) b = w;
    do if (b.gen.next().done) { this.werk.delete(b.o.id); break; } while (performance.now() - t0 < ms); takt.nimm(this.ctx, performance.now() - t0);
  },
  frisch() { this.takt = 0; for (const [id, g] of this.gross) if (g.tafel) this.malen(this.byId[id]); },
  malen(o) { const t = this.gross.get(o.id)?.tafel; if (t) { t.material.map?.dispose(); t.material.map = mastBild(o.name.de, this.weiten[o.id]); t.material.needsUpdate = true; } },
  auswahl(P) {
    const N = this.nahe; N.length = 0; for (const o of this.arten.these) if (!this.found.has(o.id)) { o.d = hypot(o.x - P.x, o.z - P.z); if (o.d < NAH) N.push(o); } N.sort((a, b) => a.d - b.d); if (N.length > VIELE) N.length = VIELE;
    N.forEach((o, i) => { o.y ??= this.ctx.world.ground(o.x, o.z, this.ctx.world.height(o.x, o.z) + .5).y; const h = o.dreh ??= (o.nr * 2.399) % 6.283, kipp = ((o.nr * 7) % 5 - 2) * .018; _q.setFromEuler(_e.set(kipp, h, kipp * .8, 'YXZ')); _m.compose(_p.set(o.x, o.y, o.z), _q, _s); this.pflock.setMatrixAt(i, _m); this.blatt.setMatrixAt(i, _m); _m.makeScale(2.3, 2.3, 2.3).setPosition(o.x, o.y + 1.02, o.z); this.schein.setMatrixAt(i, _m); });
    for (const m of [this.pflock, this.blatt, this.schein]) { m.count = N.length; m.visible = N.length > 0; m.instanceMatrix.needsUpdate = true; }
    const T = this.arten.tafel; let n = 0; for (const o of T) o.d = hypot(o.x - P.x, o.z - P.z); const nah = T.filter((o) => o.d < 180).sort((a, b) => a.d - b.d).slice(0, 14); for (const o of nah) { _q.setFromEuler(_e.set(0, o.h, 0)); _m.compose(_p.set(o.x, o.y, o.z), _q, _s); this.tafeln.setMatrixAt(n++, _m); } this.tafeln.count = n; this.tafeln.visible = n > 0; this.tafeln.instanceMatrix.needsUpdate = true;
    const soll = nah.filter((o) => o.d < 70).slice(0, 5); for (const m of this.flaechen) if (m.o && !soll.includes(m.o)) { m.o = null; m.visible = false; } for (const o of soll) if (!this.flaechen.some((m) => m.o === o)) { const m = this.flaechen.find((q) => !q.o); if (!m) break; let t = this.bilder.get(o.id); if (!t) { if (!takt.darf(this.ctx, 'schilder', 4)) { this.takt = .04; break; } const t0 = performance.now(); t = einmal(tafelBild(o.fakt)); takt.nimm(this.ctx, performance.now() - t0); this.bilder.set(o.id, t); if (this.bilder.size > 9) { const [k, alt] = this.bilder.entries().next().value; if (!this.flaechen.some((q) => q.material.map === alt)) { alt.dispose(); this.bilder.delete(k); } } } const leer = !m.material.map; m.material.map = t; if (leer) m.material.needsUpdate = true; m.o = o; m.position.set(o.x, o.y, o.z); m.rotation.y = o.h; m.visible = true; }
    for (const art of ['zwerg', 'schanze', 'blick']) for (const o of this.arten[art]) { o.d = hypot(o.x - P.x, o.z - P.z); const g = this.gross.get(o.id); if (g) g.visible = o.d < WEIT[art]; else if (o.d < WEIT[art] + VORLAUF) { if (!this.werk.has(o.id)) this.werk.set(o.id, { o, gen: this.modell(o) }); } else this.werk.delete(o.id); }
  },

  update(dt, ctx) {
    this.uhr += dt; const pl = ctx.player, P = this.ort(), v = pl?.vehicle; if (!pl?.pos) return; if ((this.takt -= dt) <= 0) { this.takt = .4; this.auswahl(P); } this.bauen();
    // Zettel: einsammeln und leises Klingeln
    const spielt = ctx.minigames?.active; let nah = null, m = 1e9; for (const o of this.nahe) { const d = hypot(o.x - P.x, o.z - P.z); if (d < m) { m = d; nah = o; } }
    if (nah && !spielt) { if (m < (v ? max(1.7, v.dims.w / 2 + 1.1) : 1.45) && abs(P.y - nah.y) < 3) this.nimm(nah); else if (m < 38 && abs(P.y - nah.y) < 14) { this.klang = (this.klang ?? .4) - dt; this.lang = this.letzter === nah ? this.lang + dt : 0; this.letzter = nah; if (this.klang <= 0) { const k = 1 - m / 38; this.klang = (3.1 - 2.2 * k) * (this.lang > 25 ? 2.4 : 1); ctx.audio?.play?.('chime', { pos: { x: nah.x, y: nah.y + 1, z: nah.z }, vol: .14 + .34 * k, rate: 1.12 + k * .34 }); } } }
    for (const o of this.arten.zwerg) if (o.d < 60) this.drehen(o, dt, P); this.sprung(dt, v, P); this.rohr.update(dt); if (this.lupeT > 0) this.lupeLauf(dt);
  },
  frame(real, ctx) {
    this.schein.material.uniforms.zeit.value += real; this.schein.material.uniforms.nacht.value = ctx.sky?.night ?? 0; this.rohr.frame(real); const f = this.flug;
    if (f) { f.t += real / .62; const k = min(1, f.t), c = ctx.camera.position, e = k * k; this.fliegt.position.set(f.x + (c.x - f.x) * e * .8, f.y + sin(k * PI) * .9 + (c.y - .4 - f.y - 1) * e * .8, f.z + (c.z - f.z) * e * .8); this.fliegt.rotation.set(-k * .5, f.h + k * 7, k * .3); this.fliegt.scale.setScalar(1 - k * .55); if (k >= 1) { this.flug = null; this.fliegt.visible = false; } }
    if (this.slip && (this.slip.t -= real) < 0) this.slipWeg(); if (!this.slip && this.zettel.length && !ctx.ui.isOpen?.()) this.slipZeigen(this.zettel.shift());
  },

  // --- Finden ---
  finde(id) { const o = this.byId[id]; if (o) this.melde(o); return !!o; },
  melde(o) {
    if (this.found.has(o.id)) return false; this.found.add(o.id); const { n, von } = this.anzahl(o.art), { bus, save, ui, audio } = this.ctx, geld = (o.art === 'these' ? FUND.stufe[n] : n === von ? FUND.ganz[o.art] : 0) || 0; if (o.ernst) this.offen += geld; this.merke(); bus.emit('collect', { id: o.id, art: o.art, n, von, ernst: !!o.ernst });
    // Finderlohn je Stück; für das Lesen einer ernsten Tafel gibt es kein Geld, und danach ist es erst einmal still
    if (!o.ernst) { if (FUND[o.art]) save.addMoney(FUND[o.art], o.art); if (geld) save.addMoney(geld, 'fund'); } // die Zugabe sofort: wer gleich danach schließt, soll sie haben
    if (geld) setTimeout(() => { if (o.ernst && !this.auszahlen()) return; ui.toast({ de: `${n === von ? 'Alle' : n} ${o.group}. Philine legt ${geld} Euro dazu.` }, { icon: 'muenze', ms: 6000 }); audio?.play?.('coin', { vol: .6 }); }, o.ernst ? 40000 : 1500); return true;
  },
  /** Zugabe nach einer ernsten Tafel: steht im Spielstand und kommt erst nach der stillen Zeit, spätestens beim nächsten Start */
  auszahlen() { const n = this.offen; if (!n) return false; this.offen = 0; this.merke(); this.ctx.save.addMoney(n, 'fund'); return true; },
  nimm(o) {
    const i = this.nahe.indexOf(o); if (i >= 0) this.nahe.splice(i, 1); this.takt = 0; this.flug = { t: 0, x: o.x, y: o.y, z: o.z, h: o.dreh ?? 0 }; this.fliegt.visible = true; this.ctx.audio?.play?.('paper', { vol: .7 }); this.ctx.audio?.play?.('success', { vol: .32 }); if (this.melde(o)) this.zettel.push(o);
  },
  slipZeigen(o) { const { n, von } = this.anzahl('these'), d = document.createElement('div'); d.className = 'jsh-zettel papier'; d.innerHTML = `<div class="nr druck">${o.nr}</div><p></p><small>${n} von ${von} <i></i></small>`; d.querySelector('p').textContent = this.ctx.t(o.text); d.querySelector('i').textContent = o.wo; (this.ctx.ui.root ?? document.body).append(d); this.slip = { d, t: this.zettel.length ? 3.4 : 3.2 + this.ctx.t(o.text).length * .05 }; },
  slipWeg() { const d = this.slip.d; this.slip = null; d.classList.add('weg'); setTimeout(() => d.remove(), 420); },
  lies(o) {
    const { ui, audio, ctx } = { ...this.ctx, ctx: this.ctx }; if (this.liest) return; const f = o.fakt, d = document.createElement('div'); d.className = 'jsh-tafel papier' + (o.ernst ? ' ernst' : ''); d.innerHTML = `<span class="kapital"></span><h2 class="druck"></h2>${o.ernst ? '<hr>' : ui.ornament?.('leiste') ?? ''}<p></p><footer><small></small><button class="knopf ${o.ernst ? 'leise' : ''}">Weiter</button></footer>`;
    d.querySelector('.kapital').textContent = f.ort; d.querySelector('h2').textContent = f.titel; d.querySelector('p').textContent = f.text; d.querySelector('small').textContent = `Quelle: ${f.quelle}`; if (!o.ernst) audio?.play?.('page', { vol: .5 }); this.liest = true;
    const zu = ui.panel(d, { modal: true, eigen: true, onEsc: () => ende(), fokus: d.querySelector('button') }), ende = () => { if (!this.liest) return; this.liest = false; zu(); if (this.melde(o) && !o.ernst) { const { n, von } = this.anzahl('tafel'); ctx.ui.toast({ de: `Tafel ${n} von ${von} gelesen. ${FUND.tafel} Euro von der Stadt, fürs Interesse.` }, { icon: 'info' }); } }; d.querySelector('button').onclick = ende;
  },
  gruss(o) { const neu = this.melde(o), { ui, audio, player } = this.ctx; player?.anim?.('wave', { once: true }); audio?.play?.(neu ? 'success' : 'chime', { vol: .4 }); ui.subtitle?.(o.name, { de: neu ? o.text.de.slice(1, -1) : o.zweit }, 5200); if (neu) { const { n, von } = this.anzahl('zwerg'); setTimeout(() => ui.toast({ de: `Zwerg ${n} von ${von}. Er tut so, als wäre nichts. In deiner Tasche sind ${FUND.zwerg} Euro mehr.` }, { icon: 'person' }), 1200); } },
  /** Zwerge drehen sich zu dir, aber nur wenn du wegsiehst */
  drehen(o, dt, P) { const g = this.gross.get(o.id); if (!g?.visible) return; const c = this.ctx.camera; _p.set(o.x, o.y + .4, o.z).project(c); const sicht = _p.z < 1 && abs(_p.x) < 1.15 && abs(_p.y) < 1.2; if (!sicht && o.d < 40) { o.blickt = atan2(-(P.x - o.x), -(P.z - o.z)); g.rotation.y = o.blickt; } if (o.pfeif > 0) { o.pfeif -= dt; g.rotation.z = sin(o.pfeif * 14) * .07 * min(1, o.pfeif); } },

  // --- Schanzen: Absprung an der Kante, Landung, gemessen wird der gerade Weg ---
  sprung(dt, v, P) {
    const S = this.flugS; if (!v || v.kind === 'boat' || v.kind === 'plane' || v.kind === 'heli' || this.ctx.minigames?.active) { this.flugS = null; return; }
    if (!S) { for (const o of this.arten.schanze) if (o.d < 60) { const dx = P.x - o.x, dz = P.z - o.z, s = dx * o.fx + dz * o.fz, q = abs(-dx * o.fz + dz * o.fx); if (q < RB / 2 + .3 && s > RL * .12 && s < RL / 2 + .8 && P.y > o.y + o.kipp * RL + .45 && v.vel.x * o.fx + v.vel.z * o.fz > 3) { this.flugS = { o, t: 0, luft: 0, x: o.x + o.fx * RL / 2, z: o.z + o.fz * RL / 2, tempo: hypot(v.vel.x, v.vel.z) }; return; } } return; }
    S.t += dt; const am = (v.wheelsOnGround ?? 0) > 0, s = (P.x - S.o.x) * S.o.fx + (P.z - S.o.z) * S.o.fz; if (!am) S.luft += dt; if (am && s > RL / 2 + .5 && S.luft > .22) { this.flugS = null; this.gelandet(S.o, hypot(P.x - S.x, P.z - S.z), S); } else if (S.t > 9 || s < -RL) this.flugS = null;
  },
  gelandet(o, weite, S) {
    weite = round(weite * 10) / 10; if (weite < 3) return; const alt = this.weiten[o.id] ?? 0, rekord = weite > alt, { ui, audio, bus, save } = this.ctx, z = weite.toFixed(1).replace('.', ','); if (rekord) { this.weiten[o.id] = weite; this.merke(); this.malen(o); }
    const spruch = weite > 45 ? 'Die Flugsicherung hat angerufen.' : weite > 30 ? 'Das war kein Sprung, das war eine Durchsage.' : weite > 18 ? 'Sauber. Die Stoßdämpfer sehen das anders.' : 'Klein, aber gelandet.'; ui.banner?.({ de: `${z} m` }, { de: rekord && alt ? `Neue Bestweite. Vorher ${alt.toFixed(1).replace('.', ',')} m.` : spruch }, { ms: 2600 }); audio?.play?.(rekord ? 'success' : 'thud', { vol: .5 });
    const geld = rekord ? round(max(1, (weite - alt) * FUND.weite)) : 0; if (geld) save.addMoney(geld, 'schanze'); bus.emit('schanze:weite', { id: o.id, name: o.name, weite, rekord, tempo: S.tempo }); this.melde(o);
  },

  // --- Hilfen aus dem Laden ---
  lupe(sek = 90) { this.lupeT = sek; this.lupeZ = 0; this.lupeLauf(0); return true; },
  lupeLauf(dt) { this.lupeT -= dt; if ((this.lupeZ -= dt) > 0 && this.lupeT > 0) return; this.lupeZ = 1.5; const l = this.lupeT > 0 ? this.naechste('these', 3) : []; for (let i = 0; i < 3; i++) { const o = l[i]; this.ctx.ui.marker?.('lupe' + i, o ? { x: o.x, y: this.ctx.world.height(o.x, o.z) + 1.8, z: o.z, label: { de: 'Zettel' }, color: '#d9a441', icon: 'brief', edge: true } : null); } },
  weg(o, geld = 0) { if (!o) return false; if (geld) { if (this.ctx.save.money < geld) { this.ctx.ui.toast({ de: 'Dafür reicht das Kleingeld nicht.' }, { icon: 'muenze' }); return false; } this.ctx.save.addMoney(-geld, 'hinweis'); } const s = o.art === 'these' ? 14 : 0, a = random() * 6.283; this.ctx.map?.setRoute?.(o.x + cos(a) * s * random(), o.z + sin(a) * s * random(), { label: { de: o.art === 'these' ? `Zettel, Nähe ${o.wo}` : this.ctx.t(o.name) }, eigen: true }); return true; },
  tafelkarte() { return this.weg(this.naechste('tafel')); },
  pfeife() { const o = this.naechste('zwerg'); this.ctx.audio?.play?.('whistle', { vol: .5 }); if (!o) { this.ctx.ui.toast({ de: 'Kein Zwerg antwortet mehr. Du kennst sie alle.' }, { icon: 'person' }); return true; } const d = hypot(o.x - this.ort().x, o.z - this.ort().z); setTimeout(() => { o.pfeif = 3; this.ctx.audio?.play?.('whistle', d < 200 ? { pos: { x: o.x, y: o.y + .5, z: o.z }, vol: .9, rate: 1.6 } : { vol: .12, rate: 1.6 }); this.ctx.ui.marker?.('pfeife', { x: o.x, y: o.y + 1.1, z: o.z, label: { de: 'Pfiff' }, color: '#b5392b', icon: 'person', edge: true }); setTimeout(() => this.ctx.ui.marker?.('pfeife', null), 40000); }, 900); return true; },
};
void floor; void wrap;
