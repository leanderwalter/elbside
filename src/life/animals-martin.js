// Einzelne Tiere mit eigenem Netz (Geschichte, Minispiele) und Martin, der Schwan vom Schwanenteich.
import * as THREE from 'three';
import { Tier, einzel, animName } from './animals-rig.js';
import { Gruppe, Wild, gehe, fliege, schwimmFrei, steh, abheben, zwick, zuf, wahl } from './animals-verhalten.js';
import { wasserpunkte, TEICH } from './animals-orte.js';
import { schal, schalFolgt } from './animals-winter.js';
const { hypot, atan2, sin, cos, min, max, PI, random, exp, abs } = Math, wk = (a) => atan2(sin(a), cos(a));
const SORTE = { lamm: ['schaf', { scale: .58 }], schaeferhund: ['hund', { fell: ['#28231f', '#efe8da', 1, 2.7] }], kueken: ['entin', { scale: .42, fell: ['#f1cf5a', '#6b5230', 1, 16] }], kitz: ['reh', { scale: .65 }], fohlen: ['pferd', { scale: .6 }] };

/**
 * Tier für Minispiele und Geschichte. object3d (Füße im Ursprung, Blick -z) darf man frei setzen: Schritte und Tempo ergeben sich dann von selbst.
 * play(anim, {once, speed, dauer}), setSpeed(m/s), goto(x, y|null, z, {speed}) -> Promise, flyTo(punkte, {speed, land}) -> Promise, attack(ziel, {zwick, speed}) -> Promise,
 * carry(an | Object3D), lookAt(punkt|null), ruf(), stop(), update(dt), dispose(). lage: 'boden' | 'wasser' | 'luft'
 */
export class Figur {
  constructor(sys, kind, o = {}) {
    const [id, vor] = SORTE[kind] ?? [kind, {}]; o = { ...vor, ...o }; this.sys = sys; this.U = sys.U; this.kind = kind; const t = this.t = new Tier(id, { scale: o.scale, farbe: o.farbe ?? (o.seed != null ? o.seed : undefined), fell: o.fell }), h = this.h = einzel(t), g = this.object3d = new THREE.Group(); g.name = 'tier:' + kind; g.add(h.mesh); this.halter = new THREE.Group(); this.halter.matrixAutoUpdate = false; h.mesh.add(this.halter); this.g = new Gruppe(this.U, 'wasser', 0, 0, {}); this.g.wy = 0; this.w = new Wild(this.g, id, 0, 0, { tier: t, y: 0, scale: o.scale, name: o.name }); this.w.r = t.art.mass.r * (o.scale ?? 1); t.heading = 0; this.name = o.name ?? t.art.name; this.lz = new THREE.Vector3(1e9, 0, 0); this.lh = 0; this.auftrag = null; this.fest = null; this.tv = 0; this.v3 = new THREE.Vector3(); if (o.lage) t.lage = o.lage; if (o.carry) this.carry(o.carry); if (o.name === 'Martin') { const m = this.schal = schal(this.U.ctx.bus); m.matrixAutoUpdate = false; h.mesh.add(m); } // im Winter trägt er Rot
  }
  get lage() { return this.t.lage; } set lage(v) { this.t.lage = v; }
  get art() { return this.t.art; }
  play(n, o = {}) { const t = this.t, m = t.art.mass; if (n === 'fly' || n === 'fliegen') { t.lage = 'luft'; t.steig = o.climb ?? 1.5; this.fest = o.v ?? m.flug ?? 8; n = 'idle'; } else if (n === 'swim' || n === 'schwimmen') { t.lage = 'wasser'; this.fest = o.v ?? .5; } else if (n === 'walk' || n === 'gehen') { t.lage = 'boden'; this.fest = m.gang * t.s; } else if (n === 'run' || n === 'laufen') { t.lage = 'boden'; this.fest = m.lauf * t.s; } else if (n === 'trot' || n === 'traben') { this.fest = (m.trab ?? m.lauf) * t.s; } else if (n === 'idle' || n === 'stehen') { this.fest = null; if (t.lage === 'luft') t.lage = 'boden'; } t.spiel(animName(n === 'swim' || n === 'schwimmen' ? 'idle' : n), { neu: true, once: o.once, dauer: o.dauer ?? o.duration, speed: o.speed }); return this; }
  setSpeed(v) { this.fest = v; return this; }
  lookAt(p) { this.t.blick = p ? { x: p.x ?? p.position?.x, y: p.y ?? p.position?.y, z: p.z ?? p.position?.z } : null; return this; }
  ruf(vol = .8) { const p = this.object3d.position, a = this.t.art.toene; this.t.spiel('rufen', { once: true, dauer: this.t.id === 'storch' ? 2.5 : 1.1, danach: this.traegt ? 'tragen' : 'idle', neu: true }); this.U.laut(a.ruf, p.x, p.y, p.z, vol, 1 / Math.sqrt(this.w.gross), 0, 140); return this; }
  /** Papier (true) oder eigenes Object3D im Schnabel/Maul */
  carry(an = true) { this.halter.clear(); this.traegt = !!an; if (an) this.halter.add(an === true ? (this.blatt ??= papier()) : an); if (this.t.anim === 'idle' && an) this.t.spiel('tragen'); if (!an && this.t.anim === 'tragen') this.t.spiel('idle'); return this; }
  stop() { const a = this.auftrag; this.auftrag = null; a?.r(false); return this; }
  #neu(a) { this.stop(); return new Promise((r) => { this.auftrag = { ...a, r }; }); }
  goto(x, y, z, o = {}) { if (z == null) { z = y; y = null; } return this.#neu({ k: 'geh', x, y, z, v: o.speed, nah: o.r ?? .35 }); }
  flyTo(p, o = {}) { const l = (Array.isArray(p) ? p : [p]).map((q) => Array.isArray(q) ? { x: q[0], y: q.length > 2 ? q[1] : null, z: q.at(-1) } : q); if (this.t.lage !== 'luft') { this.#holen(); abheben(this.w, null, .8); } return this.#neu({ k: 'flug', l, i: 0, v: o.speed, land: o.land ?? true, loop: o.loop }); }
  attack(ziel = 'player', o = {}) { const P = this.U.ctx.player; if (ziel === P || ziel === P.object3d || ziel === P.pos) ziel = 'player'; return this.#neu({ k: 'angriff', ziel, zwick: o.zwick ?? o.pinch ?? true, v: o.speed, t: o.timeout ?? 14 }); }
  #holen() { const p = this.object3d.position, t = this.t; t.x = p.x; t.y = p.y; t.zz = p.z; t.heading = this.object3d.rotation.y; }
  #setzen() { const p = this.object3d.position, t = this.t; p.set(t.x, t.y, t.zz); this.object3d.rotation.y = t.heading; this.lz.copy(p); this.lh = t.heading; }
  /** Wasser an der Stelle: Spiegel oder null (vier Mal je Sekunde gefragt) */
  #wasser(dt) { if ((this.wt = (this.wt ?? 0) - dt) < 0) { this.wt = .25; const t = this.t, y = this.U.wasser(t.x, t.zz) ? this.U.world.waterLevel(t.x, t.zz) : null; this.wy = y != null && this.U.world.height(t.x, t.zz) < y - t.art.mass.tief * t.s * .8 ? y : null; if (this.wy != null) this.g.wy = y; } return this.wy; }
  bewege(dt) {
    const a = this.auftrag, t = this.t, w = this.w; if (!a) return; const nass = this.#wasser(dt) != null && t.art.mass.tief; if (t.lage !== 'luft') { if (nass && t.lage !== 'wasser') { t.lage = 'wasser'; this.U.fx.platsch(t.x, this.wy, t.zz, .8); } else if (!nass && t.lage === 'wasser') { t.lage = 'boden'; w.yz = t.y; } }
    const fertig = () => { this.auftrag = null; t.v = 0; a.r(true); };
    if (a.k === 'geh') { const v = a.v ?? (nass ? .9 : t.art.mass.gang * 1.3); if (t.lage === 'luft' || a.y != null && a.y > this.U.world.height(a.x, a.z) + 2.5 && t.art.typ === 'vogel') { if (t.lage !== 'luft') abheben(w, null, .8); if (fliege(w, dt, a.x, a.y ?? this.U.boden(a.x, a.z, 1e3), a.z, a.v ?? t.art.mass.flug, true)) { t.lage = 'boden'; fertig(); } } else if (t.lage === 'wasser' ? schwimmFrei(w, dt, a.x, a.z, v) : gehe(w, dt, a.x, a.z, v, { nass: true, nah: a.nah, dreh: 6 })) fertig(); }
    else if (a.k === 'flug') { const q = a.l[a.i], letzt = a.i === a.l.length - 1 && !a.loop, y = q.y ?? (letzt && a.land ? this.U.boden(q.x, q.z, 1e3) : this.U.world.height(q.x, q.z) + 12); let an = fliege(w, dt, q.x, y, q.z, a.v ?? t.art.mass.flug, letzt && a.land); if (!letzt && hypot(q.x - t.x, q.z - t.zz, y - t.y) < 3.5) an = true; if (an) { if (letzt) { if (a.land) { this.wt = -1; const wy = this.#wasser(1); t.lage = wy != null && t.art.mass.tief ? 'wasser' : 'boden'; if (wy != null) { t.y = wy - t.art.mass.tief * t.s; this.U.fx.platsch(t.x, wy, t.zz, 1.4); } } fertig(); } else a.i = (a.i + 1) % a.l.length; } }
    else { const z = a.ziel === 'player' ? this.U.s : a.ziel.object3d?.position ?? a.ziel.position ?? a.ziel.pos ?? a.ziel, d = hypot(z.x - t.x, z.z - t.zz); if (t.anim !== 'angriff') t.spiel('angriff'); if (random() < dt * 1.6) this.U.laut('tier_fauchen', t.x, t.y, t.zz, .8, .9, .6); const v = a.v ?? 4.4; if (t.lage === 'luft') { fliege(w, dt, z.x, (z.y ?? 0) + .4, z.z, t.art.mass.flug, false); } else if (t.lage === 'wasser') schwimmFrei(w, dt, z.x, z.z, v * .7); else gehe(w, dt, z.x, z.z, v, { nass: true, dreh: 7, nah: .4 }); if (d < 1.25 && abs((z.y ?? t.y) - t.y) < 2) { if (a.ziel === 'player' && a.zwick) zwick(this.U, w); t.spiel('fluegeln', { dauer: 1.6 }); if (t.lage === 'luft') t.lage = 'boden'; fertig(); } else if ((a.t -= dt) < 0) { this.auftrag = null; t.spiel('idle'); a.r(false); } }
  }
  update(dt) {
    if (!dt) return; const p = this.object3d.position, t = this.t; if (this.auftrag) { if (p.distanceToSquared(this.lz) > 1e-6 && this.lz.x < 1e8) this.#holen(); this.lz.x > 1e8 && this.#holen(); this.bewege(dt); this.#setzen(); }
    else if (this.hirn && !this.beruehrt()) { this.hirn(dt); this.#setzen(); }
    else { const d = this.lz.x > 1e8 ? 0 : hypot(p.x - this.lz.x, p.z - this.lz.z) / dt; this.tv += ((d > 60 ? 0 : d) - this.tv) * (1 - exp(-10 * dt)); if (t.lage === 'luft' && this.lz.x < 1e8) { const s = (p.y - this.lz.y) / dt; t.steig += ((abs(s) > 30 ? 0 : s) - t.steig) * (1 - exp(-5 * dt)); t.kurve += (wk(this.object3d.rotation.y - this.lh) / dt - t.kurve) * (1 - exp(-4 * dt)); } this.#holen(); t.v = max(this.fest ?? 0, this.tv < .02 ? 0 : this.tv); this.lz.copy(p); this.lh = t.heading; }
    if (this.traegt && t.anim === 'idle') t.spiel('tragen'); t.schritt(dt); this.h.aktuell(); const m = this.h.mesh.rotation; m.x = t.pitch; m.z = t.roll; if (this.traegt) this.#maul(); if (this.schal) schalFolgt(this.schal, t.out);
  }
  /** true, wenn jemand object3d von außen bewegt hat (dann ruht das eigene Hirn) */
  beruehrt() { const p = this.object3d.position; return this.lz.x < 1e8 && (hypot(p.x - this.lz.x, p.y - this.lz.y, p.z - this.lz.z) > .02 || abs(wk(this.object3d.rotation.y - this.lh)) > .02); }
  #maul() { const O = this.t.out, s = this.t.art.spitze ?? [0, -.2], y = s[0], z = s[1] + (this.t.art.typ === 'vogel' ? .03 : .04), o = 36, m = this.halter.matrix, e = m.elements; e[0] = O[o]; e[4] = O[o + 1]; e[8] = O[o + 2]; e[1] = O[o + 4]; e[5] = O[o + 5]; e[9] = O[o + 6]; e[2] = O[o + 8]; e[6] = O[o + 9]; e[10] = O[o + 10]; e[12] = O[o + 1] * y + O[o + 2] * z + O[o + 3]; e[13] = O[o + 5] * y + O[o + 6] * z + O[o + 7]; e[14] = O[o + 9] * y + O[o + 10] * z + O[o + 11]; e[3] = e[7] = e[11] = 0; e[15] = 1; this.halter.matrixWorldNeedsUpdate = true; const b = this.blatt; if (b?.parent) { const f = this.t.lage === 'luft' ? 1 : min(1, .15 + this.t.v * .3); b.rotation.set(-.35 + sin(this.t.uhr * 13) * .25 * f, sin(this.t.uhr * 9) * .2 * f, sin(this.t.uhr * 2.1) * .06); } }
  dispose() { this.stop(); this.schal?.userData.ab(); this.sys.figuren.delete(this); this.halter.clear(); this.h.weg(); this.object3d.removeFromParent(); }
}
let pTex;
function papier() { if (!pTex) { const c = document.createElement('canvas'); c.width = 160; c.height = 112; const g = c.getContext('2d'); g.fillStyle = '#efe3c6'; g.fillRect(0, 0, 160, 112); g.fillStyle = '#2b221a'; g.font = 'bold 17px Georgia,serif'; g.fillText('96. Man soll …', 12, 24); for (let i = 0; i < 6; i++) g.fillRect(12, 36 + i * 11, i === 5 ? 62 : 134 - i * 17 % 26, 3); g.fillStyle = '#a8352a'; g.beginPath(); g.arc(134, 94, 9, 0, 7); g.fill(); pTex = new THREE.CanvasTexture(c); pTex.colorSpace = THREE.SRGBColorSpace; } const g = new THREE.PlaneGeometry(.34, .24, 6, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, sin(p.getX(i) * 14) * .018 + (p.getY(i) + .1) ** 2 * .3); g.translate(0, -.1, 0).rotateY(PI); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: pTex, roughness: .95 })); m.castShadow = true; m.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#e9dcbd', side: THREE.BackSide, roughness: .95 }))); return m; }

/** Martin. Wohnt am Schwanenteich, hat fast immer ein Blatt im Schnabel, mag niemanden. Befehle der Geschichte (goto, flyTo, attack, place) legen sein eigenes Hirn still, frei() gibt es zurück. */
export class Martin extends Figur {
  constructor(sys) {
    super(sys, 'schwan', { scale: 1.2, name: 'Martin' }); this.object3d.name = 'tier:martin'; this.w.martin = true; this.w.gross = 1.35; this.eigen = true; this.aus = false; const U = this.U, s = wasserpunkte(U, TEICH.x, TEICH.z, 48, 26, 3.5); this.g.pts = s?.pts ?? [[TEICH.x, TEICH.z]]; this.g.wy = s?.y ?? U.world.height(TEICH.x, TEICH.z); this.nass = !!s; this.g.grimm = true; this.carry(true); this.zuhause(); this.naechster = zuf(150, 260); this.hirn = (dt) => this.g.denke(this.w, dt);
  }
  zuhause() { const t = this.t, p = wahl(this.g.pts); this.stop(); t.x = p[0]; t.zz = p[1]; t.lage = this.nass ? 'wasser' : 'boden'; t.y = this.g.wy - (this.nass ? t.art.mass.tief * t.s : 0); t.heading = random() * 6; t.pitch = 0; t.spiel('tragen'); Object.assign(this.w, { zust: 'ruhe', geht: false, u: 2, sx: null }); this.object3d.position.set(t.x, t.y, t.zz); this.object3d.rotation.y = t.heading; this.lz.copy(this.object3d.position); this.lh = t.heading; this.eigen = true; this.fest = null; }
  /** Geschichte übernimmt */
  #mein() { this.eigen = false; this.leer = 0; }
  goto(...a) { this.#mein(); return super.goto(...a); }
  flyTo(...a) { this.#mein(); return super.flyTo(...a); }
  attack(...a) { this.#mein(); return super.attack(...a); }
  play(...a) { this.#mein(); return super.play(...a); }
  /** hinstellen: y weglassen = Boden oder Wasser */
  place(x, y, z, heading = 0) { if (z == null) { z = y; y = null; } this.#mein(); this.stop(); const t = this.t, W = this.U.wasser(x, z) ? this.U.world.waterLevel(x, z) : null, tief = t.art.mass.tief * t.s; t.lage = y == null && W != null ? 'wasser' : 'boden'; this.object3d.position.set(x, y ?? (W != null ? W - tief : this.U.boden(x, z, 1e3)), z); this.object3d.rotation.y = heading; const o = this.object3d.position; t.x = o.x; t.y = this.w.yz = o.y; t.zz = o.z; t.heading = heading; t.v = t.steig = 0; this.w.vx = this.w.vy = this.w.vz = 0; this.wt = -1; this.lz.copy(this.object3d.position); this.lh = heading; t.pitch = 0; this.tv = 0; t.spiel(this.traegt ? 'tragen' : 'idle'); return this; }
  /** gibt Martin sein eigenes Leben zurück */
  frei() { this.zuhause(); return this; }
  verstecken(v = true) { this.aus = v; return this; }
  update(dt) {
    const U = this.U, s = U.s, o = this.object3d.position, d = hypot(o.x - s.x, o.z - s.z); if (this.eigen && !this.auftrag && this.beruehrt()) this.#mein();
    this.object3d.visible = !this.aus && !this.sys.doppelt && d < 420; if (this.aus || this.sys.doppelt) return;
    if (!this.eigen && !this.auftrag && !U.ctx.story?.active) { this.leer += dt; if (this.leer > 25 && d > 70) this.zuhause(); } if (d > 420) { if (this.auftrag) super.update(dt); this.#gastspiel(dt, d); return; }
    const h = this.hirn; if (!this.eigen) this.hirn = null; super.update(dt); this.hirn = h; this.#gastspiel(dt, d); if (this.eigen && d < 30 && random() < dt * .05 && this.w.zust === 'ruhe') this.ruf(.4);
  }
  /** Martin kommt hin und wieder vorbei. Mit Papier. Er grüßt nicht. */
  #gastspiel(dt, d) { const U = this.U, s = U.s; if (!this.eigen || this.auftrag || d < 230 || U.ctx.story?.active || U.ctx.minigames?.active || !s.fuss) return; if ((this.naechster -= dt) > 0) return; this.naechster = zuf(240, 420); const a = random() * 6.28, y = U.world.height(s.x, s.z) + 17, P = (r, q = 0) => ({ x: s.x + sin(a) * r + cos(a) * q, y: y + abs(r) * .05, z: s.z + cos(a) * r - sin(a) * q }); this.t.lage = 'luft'; const p = P(170, 30); this.object3d.position.set(p.x, p.y, p.z); this.t.y = p.y; this.lz.copy(this.object3d.position); super.flyTo([P(20, 6), P(-30, -4), P(-190, 20)], { land: false, speed: 13 }).then((ok) => ok && this.zuhause()); setTimeout(() => this.auftrag && U.laut('tier_fauchen', s.x, y, s.z, .6, .8), 9000); }
}
