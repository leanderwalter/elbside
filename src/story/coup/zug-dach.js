// Das fahrende Dach für die Szene „zug“: Kisten als Deckung, Geländer aus Luft (man fällt nicht seitlich herunter), Hochziehen aus der Lücke, Signalbrücken zum Ducken, Leute am Bahnsteig.
//   D = new Dach(K, zug)    D.kiste(car, x, z, {b, h, t, art})    D.stelle(s) → Signalbrücke bei Gleismeter s    D.echt(s, o) → vorhandene Straßenbrücke    D.flug(o) → Promise (Spieler fliegt im Bogen auf einen Platz)
//   D.ort() → { car, L, s, v } des Spielers auf dem Zug oder null    D.los = true, sobald Herunterfallen zählt    D.weg()
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const { sin, cos, abs, min, max, hypot, sign, PI } = Math, klemm = (v, a, b) => v < a ? a : v > b ? b : v, V = new THREE.Vector3(), W = new THREE.Vector3(), O = {};
/** Unterkante der Signalbrücke über der Schiene: im Knien passt es auch auf dem Silowagen, im Stehen nirgends */
const UNTEN = 5.5;
/** hier stehen Straßenbrücken und Stahlfachwerk, da kommt keine Signalbrücke hin */
const BELEGT = [[3260, 3800], [3930, 4070], [4190, 4260], [4540, 5020], [5650, 5720], [6130, 6180], [6335, 6400]];
export const belegt = (s) => BELEGT.some(([a, b]) => s > a - 14 && s < b + 14);
const BREIT = { kessel: .4, silo: .95 };

function kistenBild() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#b98a52'; g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 6; i++) { g.fillStyle = ['#b5854d', '#c0915a', '#a97a45'][i % 3]; g.fillRect(0, i * 43, 512, 40); g.fillStyle = '#5d4023'; g.fillRect(0, i * 43 + 40, 512, 3); } for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(70,45,20,${.05 + (i * 37 % 10) / 90})`; g.fillRect(i * 131 % 512, i * 71 % 256, 60 + i * 17 % 120, 1.5); }
  g.fillStyle = '#8a6236'; for (const x of [0, 480]) g.fillRect(x, 0, 32, 256); g.fillStyle = '#3a2614'; for (const x of [16, 496]) for (const y of [20, 128, 236]) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
  g.fillStyle = '#6b1f1a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 92px "Arial Black", Arial, sans-serif'; g.fillText('KRAUSE', 256, 108); g.font = '700 34px Arial, sans-serif'; g.fillText('FAST WIE NEU', 256, 182); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const kasten = (L, b, h, t, x, y, z, f) => { const g = new THREE.BoxGeometry(b, h, t).translate(x, y, z), n = g.attributes.position.count, c = new THREE.Color(f), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); L.push(g); return g; };
/** Signalbrücke: zwei Masten, Träger mit Warnstreifen, drei Signale. Ursprung Gleismitte, Höhe Schiene */
function bruecke() {
  const L = [], G = '#7d858a'; for (const x of [-2.45, 2.45]) { for (const z of [-.28, .28]) kasten(L, .12, 6.6, .12, x, 3.3, z, G); for (let i = 0; i < 6; i++) kasten(L, .07, .07, .6, x, .7 + i, 0, G); kasten(L, .6, .5, 1, x, -.05, 0, '#9b968c'); }
  for (const z of [-.3, .3]) { kasten(L, 5.1, .1, .1, 0, UNTEN + .75, z, G); for (let i = 0; i < 12; i++) kasten(L, .425, .3, .06, -2.34 + i * .425, UNTEN + .15, z, i % 2 ? '#15171a' : '#ffc400'); for (let i = 0; i < 7; i++) kasten(L, .06, .5, .06, -2.3 + i * .765, UNTEN + .5, z, G); } kasten(L, 5.1, .05, .7, 0, UNTEN + .8, 0, '#5b6267');
  for (const x of [-1.2, 1.2]) { kasten(L, .5, .95, .2, x, UNTEN + 1.35, .3, '#16181b'); } const g = mergeGeometries(L); for (const q of L) q.dispose(); return g;
}

export class Dach {
  constructor(K, zug) {
    this.K = K; this.zug = zug; this.ctx = K.ctx; this.k = []; this.br = []; this.auf = []; this.los = false; this.ab = 0; const { fahrt } = this.ctx.trains; fahrt.bruecke = () => {}; this.auf.push(() => { delete fahrt.bruecke; });
    this.holz = new THREE.MeshStandardMaterial({ map: kistenBild(), roughness: .9 }); this.bunt = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75 }); this.licht = new THREE.MeshBasicMaterial({ color: '#ff3b2a', toneMapped: false }); const g = bruecke(), l = mergeGeometries([-1.2, 1.2].map((x) => new THREE.SphereGeometry(.13, 10, 8).translate(x, UNTEN + 1.55, .42)));
    this.vorrat = [0, 1, 2].map(() => { const o = new THREE.Group(), m = new THREE.Mesh(g, this.bunt); m.castShadow = true; o.add(m, new THREE.Mesh(l, this.licht)); o.name = 'signalbruecke'; o.visible = false; K.wurzel.add(o); return o; }); this.auf.push(() => { for (const o of this.vorrat) o.removeFromParent(); g.dispose(); l.dispose(); });
    this.auf.push(K.s.tick((dt) => this.tick(dt))); K.s.merke(() => this.weg());
  }
  // --- Kisten
  kiste(car, x, z, { b = 1.15, h = 1.3, t = 1.05, art = 'kiste' } = {}) {
    let e = this.k.find((q) => q.car === car); if (!e) { const alt = car.aufDach.top; e = { car, l: [], alt }; this.k.push(e); car.aufDach.top = (X, Z) => { let y = alt(X, Z); if (y != null && y > 2) for (const q of e.l) if (abs(X - q.x) < q.b / 2 && abs(Z - q.z) < q.t / 2) y = max(y, car.roofY + q.h); return y; }; this.auf.push(() => { car.aufDach.top = alt; }); }
    e.l.push({ x, z, b, h, t }); if (art === 'reifen') { const L = []; for (let i = 0; i < Math.round(h / .22); i++) for (const s of [-1, 1]) { const g = new THREE.TorusGeometry(.25, .115, 8, 16).rotateX(PI / 2).translate(x + s * .37 + sin(i * 9) * .03, car.roofY + .11 + i * .22, z + cos(i * 7) * .03), n = g.attributes.position.count, a = new Float32Array(n * 3).fill(.022); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); L.push(g); } this.#dran(car, mergeGeometries(L), this.bunt); for (const g of L) g.dispose(); } else this.#dran(car, new THREE.BoxGeometry(b, h, t).translate(x, car.roofY + h / 2, z), this.holz);
  }
  #dran(car, g, mat) { const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; car.object3d.add(m); this.auf.push(() => { m.removeFromParent(); g.dispose(); }); }

  // --- Spieler auf dem Zug
  ort() { const a = this.ctx.trains.riding; if (!a || a.art !== 'dach') return null; const O = this.wo ??= {}; O.car = a.car; O.zug = a.zug; O.L = a.L; O.i = this.zug.cars.indexOf(a.car); O.s = a.zug.s - a.car.ab - a.L.z; O.v = a.zug.v; return O; }
  schieb(dx, dz) { const o = this.ort(), P = this.ctx.player; if (!o) return; const h = o.car.heading, s = sin(h), k = cos(h); P.pos.x += dx * k + dz * s; P.pos.z += -dx * s + dz * k; }
  /** hinteres Ende des Daches von Wagen car (Wagenmaß z) */
  heck(car) { for (let z = car.length / 2; z > 0; z -= .1) if ((car.aufDach.top(0, z) ?? 0) > 3) return z; return 0; }
  sperre(an) { const P = this.ctx.player; if (an) { P.lock('zug'); return; } P.unlock('zug'); P.animName = ''; P.loop = null; P.moveV = null; P.person.play('idle', { fade: .1 }); if (this.K.waffe && !P.locked) this.ctx.waffe.zieh(); }
  /** Spieler im Bogen auf Wagen car, Platz z: { car, z, x, dauer, hoch, anim } */
  flug({ car, z, x = 0, dauer = .6, hoch = .5, anim = 'jump', y }) {
    const { ctx, K } = this, P = ctx.player, a = car.toLocal(P.pos.clone()), b = new THREE.Vector3(x, y ?? car.aufDach.top(x, z) ?? car.roofY, z); this.fliegt = true; this.sperre(true); ctx.trains.fahrt.steigAus(true, true); P.anim(anim); P.heading = car.heading; let t = 0;
    return K.s.pending((ok) => K.s.tick((dt) => { t = min(1, t + dt / dauer); V.lerpVectors(a, b, t); V.y += sin(t * PI) * hoch; P.pos.copy(car.toWorld(V)); if (t >= 1) { ctx.trains.fahrt.steigEin(car, 'dach', b.clone()); this.fliegt = false; this.sperre(false); ctx.audio.play('land', { pos: P.pos, vol: .7 }); ctx.cam.shake?.(.2); ok(); } }));
  }

  // --- Signalbrücken
  setzeAn(o, s, y = 0) { const w = this.zug.weg; w.at(s, O); o.position.set(O.x, O.y + y, O.z); o.rotation.set(0, w.heading(s), 0); return o; }
  stelle(s, o = {}) { while (belegt(s)) s += 5; const o3 = this.vorrat.shift(); this.vorrat.push(o3); o3.visible = true; this.setzeAn(o3, s); o3.updateMatrixWorld(true); const b = { s, o3, tief: .5, ...o }; this.br = this.br.filter((q) => q.o3 !== o3); this.br.push(b); return b; }
  echt(s, o = {}) { const b = { s, tief: 5, ...o }; this.br.push(b); return b; }
  #bruecken(dt) {
    const { K, ctx } = this, P = ctx.player, o = this.ort(), { ui, input } = ctx; let frag = null;
    for (const b of this.br) {
      for (const r of K.leute) { if (r.tot || !r.o.auf || b.still) continue; const c = r.o.auf, d = b.s - (c.zug.s - c.ab - r.lokal.z), alt = b.r?.get(r); (b.r ??= new Map()).set(r, d); if (r.duckt) { const q = d < 13 && d > -b.tief * 2 - 1; if (q !== !!r.kniet) { r.kniet = q; r.person.play(q ? 'kneel' : r.anim); } } else if (alt > 0 && d <= 0 && r.lokal.y > 3 && !b.nurSprung) { r.o.faellt = 'fliegt'; r.o.traeger = () => ({ x: 0, z: 0 }); K.lauf.ronnys++; r.faelle(0, 0); this.klong(r.pos); this.bonk = (this.bonk ?? 0) + 1; } }
      if (!o || b.fertig || b.still || K.W.kino.film) continue; const d = b.s - b.tief - o.s, t = d / max(5, o.v); if (d < -b.tief * 2 - .9) { b.fertig = true; if (this.duckt === b) this.#hoch(); continue; } if (t > 3.6) continue;
      if (!b.gewarnt) { b.gewarnt = true; ctx.audio.play('zug-warnton', { vol: .8 }); if (this.duckt !== b) K.anzeige.lob('Kopf runter!'); } if (this.duckt) continue;
      if (t < 2.1 && o.L.y > 3) { frag = b; if (input.pressed('use') || b.will) { input.eat('use'); b.will = true; if (P.grounded && !P.locked) { this.duckt = b; this.sperre(true); P.anim('kneel'); K.sicher = K.s.zeit + 3; if (t < .4 && !b.knapp) { b.knapp = true; K.zeitlupe(.4, .5); K.anzeige.lob('Haarscharf'); K.extra('kunst'); } frag = null; } } }
      if (d < .1 && !b.bums && o.L.y > 3 && !P.locked && (!b.nurSprung || !P.grounded)) { b.bums = b.fertig = true; frag = null; this.klong(P.pos); K.treffer(34, null); ctx.cam.shake?.(.9); this.#umfallen(o); }
    }
    const n = frag ? 1 : 0; if (n !== this.frag) { this.frag = n; ui.prompt('story', n && !input.finger /* am Handy ein eigener Knopf, zug.js */ ? `[${K.taste('use')}] Ducken` : null, { key: 'use', label: 'Ducken' }); } this.br = this.br.filter((b) => b.s > this.zug.s - 420);
  }
  #hoch() { this.duckt = null; this.K.sicher = 0; if (!this.fliegt) this.sperre(false); this.ctx.audio.play('whoosh', { vol: .8, rate: .8 }); }
  klong(p) { const { audio } = this.ctx; audio.play('metal', { pos: p, vol: 1, rate: .7 }); audio.play('thud', { pos: p, vol: .9 }); this.ctx.vehicles.fx?.sparks(p.x, p.y + 1.7, p.z, 0, 0, 14, 5); }
  /** lang hinschlagen, kurz liegen, weiter */
  #umfallen(o) { const { K, ctx } = this, P = ctx.player, z = min(this.heck(o.car) - .3, o.L.z + 1.1), dz = z - o.L.z; if (this.liegt) return; this.liegt = true; this.sperre(true); P.anim('dead'); P.vel.set(0, 0, 0); let t = 0; const ab = K.s.tick((dt) => { const k = min(dt, .25 - t); if (k > 0) this.schieb(0, dz * k / .25); if ((t += dt) > 1.05) { ab(); this.liegt = false; if (!this.fliegt) this.sperre(false); } }); }
  /** Stoß nach hinten, ohne dass man vom Wagen fällt */
  stoss(m = 2) { const o = this.ort(); if (!o || this.fliegt || this.liegt || this.duckt) return; const z = min(this.heck(o.car) - .4, o.L.z + m); this.flug({ car: o.car, z, x: o.L.x * .6, dauer: .35, hoch: .35, anim: 'fall' }).catch(() => {}); }

  tick(dt) {
    const { ctx, K } = this, P = ctx.player, W0 = ctx.world; if (this.zug.disposed) return;
    // Kisten als Körper für Kugeln und Blicke
    for (const e of this.k) { for (const q of e.l) { if (q.c) { W0.removeCollider(q.c); q.c = null; } const o = e.car.object3d.position; if (e.car.zug.disposed || abs(o.x - P.pos.x) + abs(o.z - P.pos.z) > 75) continue; const h = e.car.heading, s = sin(h), k = cos(h), pt = (x, z) => [o.x + x * k + z * s, o.z - x * s + z * k], a = q.b / 2, b = q.t / 2; q.c = W0.addCollider({ type: 'poly', pts: [...pt(q.x - a, q.z - b), ...pt(q.x + a, q.z - b), ...pt(q.x + a, q.z + b), ...pt(q.x - a, q.z + b)], y0: o.y + e.car.roofY, y1: o.y + e.car.roofY + q.h, walkable: false, kind: 'kiste' }); } }
    this.#bruecken(dt); const o = this.ort(); if (K.W.kino.film || K.scheitert) return;
    if (!o) { if (this.los && !this.fliegt && this.war && !this.war.zug.disposed) { const c = this.war, L = c.toLocal(W.copy(P.pos)); if (abs(L.x) < 2.4 && abs(L.z) < c.length / 2 + 3 && L.y > .2) { this.#hochziehen(c, L.z); return; } } if (this.los && !this.fliegt && (this.ab += dt) > .12) { this.los = false; K.scheitern('Verpasst', K.reihum(['Der Zug fährt weiter. Du nicht.', 'Rocco sagt: Oben bleiben war eigentlich der ganze Plan.', 'Aussteigen während der Fahrt. Steht auf jedem Schild.'])); } return; } this.ab = 0; this.war = o.car; if (P.locked) return;
    const L = o.L, c = o.car, w = BREIT[c.typ] ?? 1; let dx = 0, dz = 0; if (L.y > 2.4) { if (abs(L.x) > w) dx = sign(L.x) * w - L.x; const e = this.k.find((q) => q.car === c); for (const q of e?.l ?? []) { if (L.y > c.roofY + q.h - .33) continue; const ex = q.b / 2 + .27, ez = q.t / 2 + .27, ox = L.x + dx - q.x, oz = L.z - q.z; if (abs(ox) >= ex || abs(oz) >= ez) continue; const px = ex - abs(ox), pz = ez - abs(oz), nx = q.x + (sign(ox) || 1) * ex; if (px < pz && abs(nx) <= w + .1) dx += (sign(ox) || 1) * px; else dz += (sign(oz) || 1) * pz; } if (dx || dz) this.schieb(dx, dz); }
    // Sprung zu kurz: Hände an die Kante, bevor man unten ankommt. Kostet einen Augenblick und etwas Leben, nie den Anlauf
    if (L.y < c.roofY - .65 && (P.grounded || P.vel.y < 0)) this.#hochziehen(c, L.z);
  }
  #hochziehen(c, lz) {
    const { K, ctx } = this, P = ctx.player, vorn = c.zug.cars[c.zug.cars.indexOf(c) - 1], z = lz > 0 ? c : vorn ?? c, q = z === c && lz <= 0 ? -this.heck(c) + .6 : this.heck(z) - .55; P.tumble = null; P.vel.set(0, 0, 0); ctx.audio.play('metal', { pos: P.pos, vol: .7 }); ctx.audio.play('gasp', { vol: .4 }); K.treffer(7, null); this.flug({ car: z, z: q, dauer: .7, hoch: .5, anim: 'climb' }).catch(() => {}); if (!this.kante) { this.kante = true; K.hinweis(`Früher abspringen: ${K.taste('jump')} kurz vor der Kante`); }
  }
  weg() { if (this.fort) return; this.fort = true; for (const e of this.k) for (const q of e.l) if (q.c) this.ctx.world.removeCollider(q.c); for (const f of this.auf) f?.(); this.holz.map.dispose(); this.holz.dispose(); this.bunt.dispose(); this.licht.dispose(); this.ctx.ui.prompt('story', null); if (this.duckt || this.liegt || this.fliegt) this.ctx.player.unlock('zug'); }
}

/** Leute am Bahnsteig, die winken, während man oben vorbeirennt. Nur, wenn der Zug noch davor ist */
export function winker(K, zug, s0 = 4690) {
  const { ctx } = K, L = [], look = [['tourist', 31], ['alltag', 44], ['oma', 58], ['student', 63], ['anzug', 77]]; if (zug.s > s0 - 60) return () => {};
  look.forEach(([outfit, seed], i) => { const p = ctx.people.make({ outfit, seed, age: outfit === 'oma' ? 74 : 30 + i * 3 }), s = s0 + i * 47 + (i % 2) * 9; zug.weg.at(s, O); const h = zug.weg.heading(s); let q = null; for (const e of [3.1, -3.1]) { const x = O.x + cos(h) * e, z = O.z - sin(h) * e, y = ctx.world.ground(x, z, O.y + 2, .5).y; if (!q || y > q.y) q = { x, y, z, e }; } p.object3d.position.set(q.x, q.y, q.z); p.object3d.rotation.y = Math.atan2(-(O.x - q.x), -(O.z - q.z)); K.wurzel.add(p.object3d); p.play(i % 2 ? 'cheer' : 'wave'); p.object3d.visible = false; L.push({ p, s }); });
  const ab = K.s.tick((dt) => { for (const q of L) { const d = q.s - zug.s, n = d < 120 && d > -260; q.p.object3d.visible = n; if (n) q.p.update(dt); } if (zug.s > L.at(-1).s + 280) weg(); }), weg = () => { ab(); for (const q of L.splice(0)) { q.p.object3d.removeFromParent(); q.p.dispose?.(); } }; K.s.merke(weg); return weg;
}
