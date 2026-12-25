// Weihnachten in der freien Stadt (nur Winter-Edition, lässt sich im laufenden Spiel ein- und ausschalten; danach ist nichts mehr da):
//   Der Stern   Martin klaut den Stern vom großen Baum. Drei Hinweise, eine Bescherung, am Ende gehen die Lichter an.   weihnachten.js
//   24 Türchen  Adventskalender an echten Hauswänden, dazu die Telefon-App „Advent“.                                    weihnachten-tuerchen.js
//   Wichteltour Käthes beladener Schlitten steht am Startplatz des Minispiels (minigames/games/wichteltour.js).
//   Schneebälle Werfen mit „fire“, zu Fuß und von der Schwalbe, und die Schneeballecke an der Stadtkirche.             weihnachten-schnee.js
// ctx.weihnachten: { an, tuerchen, schnee, stern: { stufe 0..5, neu() (von vorn, zum Ausprobieren) } }
// Ereignisse: weihnacht:stern {was: 'weg' | 'spur' | 'da' | 'fertig', n}, weihnacht:tuerchen, weihnacht:alle24, weihnacht:schneeball, weihnacht:schlacht
// Läuft ein Kapitel, eine Mission oder ein Minispiel, hält sich alles zurück und macht danach da weiter, wo es war.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { edition } from '../core/edition.js';
import { LAGE } from '../life/dialoge-winter.js';
import { fest } from '../gfx/sicht.js';
import { BAUM, HUETTEN } from '../world/weihnachtsmarkt-plan.js';
import { stimme } from '../audio/weihnacht-lieder.js';
import { Tuerchen } from './weihnachten-tuerchen.js';
import { Schnee } from './weihnachten-schnee.js';
const { sin, cos, hypot, atan2, min, max, PI } = Math, V = new THREE.Vector3(), W = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
const warte = (s) => new Promise((r) => setTimeout(r, s * 1000));
/** Wo Martin mit dem Stern sitzt. rat = Rätsel im Auftrag, wer/sagt = wer den Hinweis gibt, weiter = was er beim Abflug hört */
const SPUR = [
  { x: -366, z: -15, h: 1.2, nah: 13, name: 'Glitzer im Schnee', rat: 'Such Martin: Er mag berühmte Türen', wer: 'Käthe', sagt: 'Nach Westen ist er, die ganze Schlossstraße lang. Der Vogel hat was übrig für berühmte Türen. Da hing mal viel Papier dran.', weiter: ['Jona', 'Ich seh ihn! Er ist zurück über die Dächer und in den Hof, wo Cranach seine Werkstatt hatte. Hier riecht es nach Farbe. Und nach Schwan.'] },
  { x: -86, z: 70, h: .3, nah: 12, name: 'Glitzer im Hof', rat: 'Such Martin: im Hof, wo Cranach gemalt hat', weiter: ['Philine', 'Schwäne sind Gewohnheitstiere. Wenn es dunkel wird, will er nach Hause. Also ans Wasser.'] },
  { x: 194.5, z: -255.5, h: 2.6, nah: 7, name: 'Glitzer am Teich', rat: 'Such Martin: daheim am Wasser' },
];

/** achtzackiger Weihnachtsstern, leuchtet von selbst */
function sternNetz(r = .62) {
  const L = []; for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2, l = i % 2 ? r * .62 : r, p = [cos(a) * l, sin(a) * l], q = (s) => [cos(a + s * PI / 8) * r * .3, sin(a + s * PI / 8) * r * .3]; for (const z of [.11 * r / .62, -.11 * r / .62]) { const [a1, b1] = [q(-1), q(1)]; L.push(...(z > 0 ? [0, 0, z * 1.6, ...a1, 0, ...p, 0, 0, 0, z * 1.6, ...p, 0, ...b1, 0] : [0, 0, z * 1.6, ...p, 0, ...a1, 0, 0, 0, z * 1.6, ...b1, 0, ...p, 0])); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#f0bd4c', emissive: '#ffb43c', emissiveIntensity: .85, roughness: .35, metalness: .3 })); m.castShadow = true; return m;
}

/** Käthes Schlitten am Startplatz der Wichteltour: Man sieht, was dort zu tun ist */
class Lockschlitten {
  constructor(ctx) { this.ctx = ctx; this.bau().catch((e) => console.warn('[weihnachten] Schlitten', e)); }
  async bau() {
    const [B, { ORT }] = await Promise.all([import('../minigames/lib/wichteltour-bau.js'), import('../minigames/lib/wichteltour-daten.js')]); if (this.tot) return; const { ctx } = this, h = ORT.heading, x = ORT.x + sin(h) * 2.9, z = ORT.z + cos(h) * 2.9, y = ctx.world.ground(x, z, ctx.world.height(x, z) + .5, .5).y, d = B.schlitten(), g = this.g = new THREE.Group(), L = [], C = new THREE.Color(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(); let q = 7; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, [pa, sch, band] = B.paketGeos();
    const S = B.stapel(28, rnd); S.forEach((p, i) => { const oben = !S.some((o) => o.y > p.y + .1 && Math.abs(o.x - p.x) < .2 && Math.abs(o.z - p.z) < .16); for (const [k, f] of [[pa, B.PAPIER[i % B.PAPIER.length]], [oben ? sch : band, '#efc65e']]) { const n = k.clone(), a = n.attributes.color; C.set(f); for (let j = 0; j < a.count; j++) a.setXYZ(j, C.r, C.g, C.b); n.applyMatrix4(M.compose(V.set(p.x, p.y, p.z), Q.setFromAxisAngle(Y, p.r), W.set(p.w, p.h, p.d))); L.push(n); } }); const alles = mergeGeometries([d.matt, ...L]); for (const n of [...L, pa, sch, band, d.matt]) n.dispose();
    this.licht = new THREE.MeshBasicMaterial({ vertexColors: true }); this.licht.color.setScalar(1.5); const a = new THREE.Mesh(alles, B.MATT()), b = new THREE.Mesh(d.licht, this.licht); a.castShadow = a.receiveShadow = true; fest(a); g.add(a, b); g.position.set(x, y, z); g.rotation.y = h; ctx.scene.add(g); this.k = ctx.world.addCollider({ type: 'box', x, z, w: 1.1, d: 2.4, rot: h, y0: y - .5, y1: y + 1.2, kind: 'schlitten' });
  }
  update() { if (!this.g) return; const p = this.ctx.player?.vehicle?.pos ?? this.ctx.player?.pos, spiel = !!this.ctx.minigames?.active; this.g.visible = !spiel && !!p && hypot(p.x - this.g.position.x, p.z - this.g.position.z) < 90; this.k.ghost = spiel; }
  weg() { this.tot = true; if (!this.g) return; this.g.traverse((o) => o.geometry?.dispose()); this.licht.dispose(); this.g.removeFromParent(); this.ctx.world.removeCollider(this.k); }
}

/** runder Lichtpunkt mit Hof, sonst wären die Funken Quadrate */
let FUNKE = null; const funke = () => { if (FUNKE) return FUNKE; const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(.22, 'rgba(255,255,255,.85)'); g.addColorStop(.5, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return FUNKE = new THREE.CanvasTexture(c); };

class Stern {
  constructor(sys) { this.sys = sys; this.ctx = sys.ctx; const st = this.ctx.save.get('weihnacht.stern', { stufe: 0 })?.stufe; this.stufe = LAGE.stern = Number.isInteger(st) && st >= 0 && st <= 5 ? st : 0; this.netz = sternNetz(); this.traeger = null; this.takt = 0; this.beschaeftigt = false; this.zeit = 0; this.seit = 0; this.glitzer = []; this.ab = []; this.g = new THREE.Group(); this.g.name = 'weihnachtsstern'; this.ctx.scene.add(this.g); if (this.stufe > 0 && this.stufe < 5) this.ctx.weihnachtsmarkt?.stern?.(false); this._funkeln(); }
  get martin() { return this.ctx.animals?.martin; }
  get boden() { return this.ctx.world.height(BAUM.x, BAUM.z); }
  /** Zeile für die App „Advent“; weiter() holt den Auftrag zurück */
  get notiz() { return this.stufe === 0 ? 'Am großen Baum auf dem Markt sitzt ein Stern. Noch.' : this.stufe <= 3 ? SPUR[this.stufe - 1].rat + '. Er hat den Stern vom großen Baum.' : this.stufe === 4 ? 'Du hast den Stern. Der große Baum wartet.' : 'Der Stern sitzt wieder oben. Martin putzt jetzt woanders.'; }
  weiter() { this.seit = 0; this.takt = 0; this.anzeige = null; }
  _setze(n) { this.stufe = LAGE.stern = n; this.seit = 0; this.ctx.save.set('weihnacht.stern', { stufe: n }); this.anzeige = null; }
  /** von vorn (Tests, Neugier) */
  neu() { this._ruhe(); this.martin?.carry?.(true); this.netz.removeFromParent(); this.ctx.weihnachtsmarkt?.stern?.(true); this._setze(0); this.gewartet = 9; }
  weg() { this.tot = true; this._ruhe(); this.f?.geometry.dispose(); this.f?.material.dispose(); this.netz.removeFromParent(); this.netz.geometry.dispose(); this.netz.material.dispose(); this.g.removeFromParent(); for (const f of this.ab) f(); if (this.netzBei === 'martin') this.martin?.carry?.(true); this.martin?.frei?.(); this.ctx.weihnachtsmarkt?.stern?.(true); }
  /** Marken und Auftrag weg, solange etwas anderes läuft */
  _ruhe() { const { ui } = this.ctx; ui.marker?.('weihnacht:stern', null); if (this.auftrag) { this.auftrag = false; ui.objective?.(null); } this.anzeige = null; }
  _auftrag(text) { if (this.anzeige === text) return; this.anzeige = text; this.auftrag = true; this.ctx.ui.objective?.({ de: text }, { title: { de: 'Der Stern' } }); }
  _sag(wer, text, ms) { return this.ctx.ui.subtitle(wer, { de: text }, ms ?? 1500 + text.length * 48); }
  _ton(n, p, o = {}) { this.ctx.audio?.play?.(n, { ...(p ? { pos: { x: p.x, y: p.y, z: p.z } } : {}), ...o }); }
  _funkeln() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(36 * 3), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(36 * 3), 3)); this.f = new THREE.Points(g, new THREE.PointsMaterial({ map: funke(), size: .17, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); this.f.frustumCulled = false; this.f.visible = false; this.g.add(this.f); }
  /** Stern im Schnabel, in der Hand, auf dem Gepäckträger oder nirgends */
  _haengt(an) {
    if (this.netzBei === an) return; const alt = this.netzBei, P = this.ctx.player, s = this.netz; if (alt === 'hand') P.person?.hold?.(null, 'left'); if (alt === 'martin') this.martin?.carry?.(false); s.removeFromParent(); s.position.set(0, 0, 0); s.rotation.set(0, 0, 0); s.scale.setScalar(1); this.netzBei = an;
    if (an === 'martin') { s.scale.setScalar(.42); s.position.set(0, -.16, 0); s.rotation.y = PI / 2; this.martin?.carry?.(s); } else if (an === 'hand') { s.scale.setScalar(.46); s.position.set(0, -.2, -.04); P.person?.hold?.(s, 'left'); } else if (an === 'moped') { const v = P.vehicle; s.scale.setScalar(.62); const t = v.traeger ?? { x: 0, y: v.dims.h * .7, z: v.dims.l * .3 }; s.position.set(t.x, t.y + .42, t.z + .1); v.object3d.add(s); this.vz = v; } else if (an === 'frei') this.g.add(s);
  }

  update(dt) {
    if (this.stufe >= 5 && !this.beschaeftigt) { this._glitzer(dt, null); return; } const { ctx } = this, P = ctx.player, p = P.vehicle?.pos ?? P.pos, m = this.martin; if (!m || !ctx.weihnachtsmarkt || this.beschaeftigt) { this._glitzer(dt, this.netzBei ? this.netz : null); return; } this.zeit += dt; this.seit += dt;
    const ruhig = ctx.playing && !ctx.story?.active && !ctx.minigames?.active && !ctx.jobs?.active && !ctx.fluege?.aktiv && !P.locked; if (!ruhig) { if (!this.still) { this.still = true; this._ruhe(); } return; } this.still = false; if ((this.takt -= dt) > 0) { this._glitzer(dt, this.netzBei ? this.netz : null); return; } this.takt = .25;
    if (this.stufe === 0) { const d = hypot(p.x - BAUM.x, p.z - BAUM.z); this.gewartet = d < 30 && !ctx.ui.isOpen?.() && !ctx.menu?.erste ? /* erst zeigt Käthe den Markt, dann kommt Martin */ (this.gewartet ?? 0) + .25 : 0; if (this.gewartet > 4 && Math.hypot(P.vehicle?.vel?.x ?? 0, P.vehicle?.vel?.z ?? 0) < 2 && !ctx.cam?.fn && !ctx.cam?.photo) this._raub(); }
    else if (this.stufe <= 3) { const s = SPUR[this.stufe - 1], o = m.object3d.position, y = ctx.world.height(s.x, s.z), d = hypot(p.x - s.x, p.z - s.z); this._haengt('martin'); if (hypot(o.x - s.x, o.z - s.z) > 2.5 && !m.auftrag) m.place(s.x, y, s.z, s.h); m.lookAt?.(d < 30 ? { x: p.x, y: p.y + 1.5, z: p.z } : null); if (this.seit > 240 && d > 80) { this._ruhe(); return; } /* wer gerade etwas anderes vorhat, wird nicht genervt; im Telefon geht es weiter */ this._auftrag(s.rat); // die Marke hilft erst, wenn man eine Weile sucht oder schon nah dran ist
      if (this.seit > 45 || d < 60) ctx.ui.marker('weihnacht:stern', { x: s.x, y: y + 1.6, z: s.z, label: { de: s.name }, icon: 'stern', color: '#d9a441' }); if (d < s.nah && Math.abs(p.y - y) < 4) this.stufe < 3 ? this._auf(s) : this._bescherung(s); }
    else if (this.stufe === 4) { this._haengt(P.vehicle ? 'moped' : 'hand'); if (P.vehicle && this.vz !== P.vehicle) { this.netzBei = null; this._haengt('moped'); } this._auftrag('Bring den Stern zurück zum großen Baum'); ctx.ui.marker('weihnacht:stern', { x: BAUM.x, y: this.boden + 4, z: BAUM.z, label: { de: 'Der große Baum' }, icon: 'stern', color: '#d9a441' }); if (!this.halt) this.ab.push(this.halt = ctx.interact.add({ x: BAUM.x, z: BAUM.z, r: 6.5, prio: 2, label: { de: 'Stern aufsetzen' }, enabled: () => this.stufe === 4 && !this.beschaeftigt, action: () => this._finale() })); }
    this._glitzer(dt, this.netzBei ? this.netz : null);
  }
  /** kleine Lichtpunkte um den Stern */
  _glitzer(dt, o) {
    const G = this.glitzer; if (o && dt) { o.getWorldPosition(V); if (Math.random() < dt * 16 && G.length < 36) G.push({ x: V.x + (Math.random() - .5) * .5, y: V.y + (Math.random() - .5) * .5, z: V.z + (Math.random() - .5) * .5, t: 1.3 }); } if (!G.length && !this.f.visible) return; const a = this.f.geometry.attributes.position, c = this.f.geometry.attributes.color; for (let i = G.length - 1; i >= 0; i--) { const q = G[i]; q.t -= dt; q.y -= dt * (q.v ?? .35); if (q.t <= 0) G.splice(i, 1); } for (let i = 0; i < 36; i++) { const q = G[i], k = q ? min(1, q.t) * (.55 + .45 * sin(q.t * 23 + i)) : 0; a.setXYZ(i, q?.x ?? 0, q?.y ?? -99, q?.z ?? 0); c.setXYZ(i, k, k * .8, k * .38); } a.needsUpdate = c.needsUpdate = true; this.f.visible = G.length > 0;
  }

  // --- Szenen. beschaeftigt = nichts anderes dazwischen; tot = die Edition wurde gewechselt ---
  async _szene(f) { if (this.beschaeftigt) return; this.beschaeftigt = true; try { await f(); } catch (e) { if (!this.tot) console.error('[weihnachten] Stern', e); } finally { this.beschaeftigt = false; this.takt = 0; if (!this.tot && this.stufe < 5) this.martin?.stop?.(); } }
  /** Martin holt den Stern von der Spitze */
  _raub() { return this._szene(async () => {
    const { ctx, martin: m } = this, y = this.boden + BAUM.h, p = ctx.player.vehicle?.pos ?? ctx.player.pos, a = atan2(BAUM.x - p.x, BAUM.z - p.z), z = { x: BAUM.x, y: y + .3, z: BAUM.z }; m.carry(false); m.place(BAUM.x + sin(a) * 46 + cos(a) * 12, y + 16, BAUM.z + cos(a) * 46 - sin(a) * 12, a); this._ton('quack', m.object3d.position, { vol: 1, rate: .65 }); ctx.ui.marker('weihnacht:stern', { x: z.x, y: z.y + 1.4, z: z.z, label: { de: 'Der Stern' }, icon: 'stern', color: '#d9a441' });
    // ein kurzer Blick nach oben, sonst verpasst man es
    const P = ctx.player, K = this._kamera(p, this.boden), los = () => { ctx.cam.override(null); ctx.ui.kino?.(false); P.unlock('weihnacht'); if (P.vehicle) P.vehicle.controls.brake = 0; }; P.lock('weihnacht'); if (P.vehicle) P.vehicle.controls.brake = 1; ctx.ui.kino?.(true); ctx.cam.override((c) => { c.position.set(K.x, K.y, K.z); c.lookAt(BAUM.x, y - 3.4, BAUM.z); if (c.fov !== 60) { c.fov = 60; c.updateProjectionMatrix(); } }, { blend: .5 });
    try { await Promise.race([m.flyTo([{ x: z.x, y: z.y + .5, z: z.z }], { speed: 13, land: false }), warte(6)]); if (!this.tot) await this._klau(m, z, y); } finally { los(); } if (this.tot) return; const flug = this.flug; await this._sag('Käthe', 'Der Stern! Martin! Du dumme Gans!', 2300); await this._sag('Bolle', 'Schwan, Käthe. Das ist ein Schwan. Fürs Protokoll.', 2700); await this._sag('Käthe', SPUR[0].sagt); await Promise.race([flug, warte(4)]);
  }); }
  /** der Griff nach dem Stern und der Abflug nach Westen */
  async _klau(m, z, y) {
    const { ctx } = this; ctx.weihnachtsmarkt?.stern?.(false); this._haengt('martin'); this._ton('sparkle', z, { vol: .8 }); this._ton('crack', z, { vol: .5, rate: 1.4 }); ctx.animals?.feathers?.(z.x, z.y, z.z, '#f4f1ea', 10); this._setze(1); ctx.bus.emit('weihnacht:stern', { was: 'weg', n: 1 });
    this.flug = m.flyTo([{ x: BAUM.x - 60, y: y + 7, z: BAUM.z + 14 }, { x: -230, y: y + 14, z: 0 }], { speed: 14, land: false }); await warte(1.5);
  }
  /** Martin fliegt weiter, sobald man ihm nahe kommt */
  _auf(s) { return this._szene(async () => {
    const { ctx, martin: m } = this, n = this.stufe, o = m.object3d.position, y = o.y, z = SPUR[n]; ctx.ui.marker('weihnacht:stern', null); m.ruf?.(1); ctx.animals?.feathers?.(o.x, o.y + .6, o.z, '#f4f1ea', 8); this._setze(n + 1); const l = hypot(z.x - o.x, z.z - o.z) || 1, u = (k, h) => ({ x: o.x + (z.x - o.x) * k, y: y + h, z: o.z + (z.z - o.z) * k }), f = m.flyTo([u(min(.5, 14 / l), 7), u(min(.8, 60 / l), 24), u(min(1, 120 / l), 30)], { speed: 13, land: false });
    ctx.bus.emit('weihnacht:stern', { was: 'spur', n }); this._ton('success', null, { vol: .35 }); await warte(.9); await this._sag(...s.weiter); await Promise.race([f, warte(6)]);
  }); }
  /** Am Teich: Martin gibt den Stern nicht für Papier her, aber für Luthers Lied */
  _bescherung() { return this._szene(async () => {
    const { ctx, martin: m } = this, P = ctx.player, bild = 'martin'; ctx.ui.marker('weihnacht:stern', null); if (P.vehicle) P.vehicle.controls.brake = 1; P.lock('weihnacht'); let text = 'Martin steht am Ufer, den Stern im Schnabel. Er schaut dich an. Er schaut immer so.'; const opt = ['Zeitung anbieten', 'Streng gucken', '„Vom Himmel hoch“ singen'];
    const K = this._teich(m.object3d.position, P.vehicle?.pos ?? P.pos); let t = 0; ctx.cam.override((c, dt) => { t += dt; const k = min(1, t / 16); c.position.set(K.x + K.sx * k, K.y, K.z + K.sz * k); c.lookAt(K.zx, K.zy, K.zz); if (c.fov !== 44) { c.fov = 44; c.updateProjectionMatrix(); } }, { blend: .7 });
    try { for (;;) { const i = await ctx.ui.dialog({ name: 'Martin', text: { de: text }, options: opt.map((x) => ({ de: x })), portrait: bild }); if (this.tot) return; const w = opt[i] ?? opt[opt.length - 1]; if (w.startsWith('Zeitung')) { text = 'Er nimmt die Zeitung. Er prüft den Lokalteil. Den Stern behält er auch.'; opt.splice(i, 1); m.ruf?.(.6); } else if (w.startsWith('Streng')) { text = 'Er guckt strenger. Das hat noch nie jemand gewonnen.'; opt.splice(i, 1); this._ton('quack', m.object3d.position, { vol: .7, rate: .6 }); } else break; }
      const L = stimme('himmel', 0).slice(0, 16), t0 = L[0].t; P.anim?.('talk'); L.forEach((e) => setTimeout(() => !this.tot && this._ton('bell', null, { vol: .36, rate: 2 ** ((e.m - 65) / 12) }), 300 + (e.t - t0) * 500)); m.play?.('wachsam'); await this._sag('Du', 'Vom Himmel hoch, da komm ich her, ich bring euch gute neue Mär …', 5600); if (this.tot) return; await warte(2.2); P.anim?.('idle');
      this._haengt('hand'); m.carry?.(false); this._ton('sparkle', m.object3d.position, { vol: .8 }); ctx.animals?.heart?.({ x: m.object3d.position.x, y: m.object3d.position.y + 1, z: m.object3d.position.z }, 4); await this._sag('Philine', 'Er mag Luther. Der Schwan ist ja auch sein Zeichen. Jan Hus soll gesagt haben: Nach der Gans kommt ein Schwan, und den werdet ihr nicht braten.', 6800); this._setze(4); ctx.bus.emit('weihnacht:stern', { was: 'da', n: 4 });
    } finally { ctx.cam.override(null); P.unlock('weihnacht'); if (P.vehicle) P.vehicle.controls.brake = 0; }
  }); }
  /** Kamera am Teich: tief und nah, Martin und der Stern groß im Bild, du dahinter; am liebsten vom Wasser aus */
  _teich(m, p) {
    const w = this.ctx.world, h = atan2(p.x - m.x, p.z - m.z); let best = null, n = -1e9;
    for (let i = 0; i < 24; i++) for (const r of [2.7, 3.3]) { const a = i / 24 * PI * 2, x = m.x + sin(a) * r, z = m.z + cos(a) * r, wa = w.waterLevel(x, z), g = w.height(x, z), y = Math.max(g + .6, (wa ?? -99) + .6, m.y + .72), d = Math.abs(atan2(sin(a - h), cos(a - h))); if (y - m.y > 1.5 || w.collideCircle(x, z, .4, y - .6, 1.2, 0).hit) continue; V.set(m.x - x, m.y + .8 - y, m.z - z); const l = V.length(), q = w.raycast(new THREE.Vector3(x, y, z), V.divideScalar(l), l); const v = (wa != null && wa > g ? .4 : 0) - Math.abs(d - 1.75) * 1.4 - (q && q.dist < l - .8 ? 6 : 0); if (v > n) { n = v; best = { x, y, z, a }; } }
    best ??= { x: m.x + sin(h + 1.75) * 3, y: m.y + .9, z: m.z + cos(h + 1.75) * 3, a: h + 1.75 }; const l = min(2.4, hypot(p.x - m.x, p.z - m.z) * .3); return { ...best, sx: cos(best.a) * .5, sz: -sin(best.a) * .5, zx: m.x + sin(h) * l * .5, zy: m.y + .95, zz: m.z + cos(h) * l * .5 };
  }
  /** freier Blick auf den ganzen Baum, möglichst mit dir im Bild */
  _kamera(p, y) {
    const w = this.ctx.world, seite = atan2(p.x - BAUM.x, p.z - BAUM.z), frei = (C, x, h, z, rest) => { V.set(x - C.x, h - C.y, z - C.z); const l = V.length(); V.divideScalar(l); const q = w.raycast(C, V, l); return !q || q.dist > l - rest; }; let best = { x: BAUM.x + sin(seite) * 11, y: y + 2.2, z: BAUM.z + cos(seite) * 11 }, m = -1e9;
    for (const r of [12, 10.5, 13.5, 9]) for (let i = 0; i < 32; i++) { const a = i / 32 * PI * 2, C = new THREE.Vector3(BAUM.x + sin(a) * r, y + 2.3, BAUM.z + cos(a) * r); if (w.collideCircle(C.x, C.z, .7, y + .9, 2, 0).hit || HUETTEN.some((h) => hypot(h.x - C.x, h.z - C.z) < 3.7)) continue; /* kein Dachüberstand im Bild */ const d = Math.abs(atan2(sin(a - seite), cos(a - seite))), n = (frei(C, BAUM.x, y + 9, BAUM.z, 2) ? 4 : 0) + (frei(C, BAUM.x, y + 3.4, BAUM.z, 3.2) ? 3 : 0) + (frei(C, p.x, y + 1.4, p.z, .7) ? 1.5 : 0) - d * .6 - Math.abs(r - 11.5) * .1 - (hypot(C.x - p.x, C.z - p.z) < 2.5 ? 2 : 0); if (n > m) { m = n; best = C; } } return best;
  }
  /** Martin setzt den Stern selbst auf, dann zählt der Markt herunter und alle Lichter gehen an */
  _finale() { return this._szene(async () => {
    const { ctx, martin: m } = this, P = ctx.player, H = ctx.weihnachtsmarkt, y = this.boden, oben = { x: BAUM.x, y: y + BAUM.h + .42, z: BAUM.z }; this._ruhe(); P.lock('weihnacht'); let dunkel = 0; const p = P.pos, a = atan2(p.x - BAUM.x, p.z - BAUM.z); P.heading = atan2(-(BAUM.x - p.x), -(BAUM.z - p.z));
    // Kamera: hinter der Figur, Blick den Baum hinauf; später ein Stück zurück
    let t = 0; const K = this._kamera(p, y); ctx.cam.override((c, dt) => { t += dt; const k = min(1, t / 3), e = k * k * (3 - 2 * k); W.set(K.x, K.y, K.z).lerp(V.set(BAUM.x, y + 4, BAUM.z), .1 * min(1, t / 30)); if (t < .05) c.position.copy(W); c.position.lerp(W, 1 - Math.exp(-3 * dt)); c.lookAt(BAUM.x, y + 3.2 + e * 3.4, BAUM.z); if (c.fov !== 68) { c.fov = 68; c.updateProjectionMatrix(); } }, { blend: .6 }); this.tick = () => { if (!H) return; if (dunkel) H.licht = 0; H.baumlicht = dunkel ? 0 : 1; }; // dann leuchtet nur noch der Stern
    try {
      await this._sag('Du', 'Dreizehn Meter. Und keine Leiter.', 2400); if (this.tot) return; const o = { x: p.x + sin(a) * 1.5 + cos(a) * 1.7, z: p.z + cos(a) * 1.5 - sin(a) * 1.7 }; m.carry(false); m.place(o.x + sin(a) * 26, y + 13, o.z + cos(a) * 26, a); this._ton('quack', m.object3d.position, { vol: .9, rate: .7 }); await Promise.race([m.flyTo([{ x: o.x, y: null, z: o.z }], { speed: 11, land: true }), warte(5)]); if (this.tot) return;
      await this._sag('Käthe', 'Na sieh mal einer an.', 1700); this._haengt('martin'); this._ton('pop', m.object3d.position, { vol: .6 }); await warte(.5); await Promise.race([m.flyTo([{ x: BAUM.x + sin(a) * 5, y: y + 8, z: BAUM.z + cos(a) * 5 }, { x: oben.x + sin(a) * .5, y: oben.y + .3, z: oben.z + cos(a) * .5 }], { speed: 7, land: false }), warte(7)]); if (this.tot) return;
      this._haengt(null); H?.stern?.(true); this._ton('chime', oben, { vol: .9 }); for (let i = 0; i < 30; i++) this.glitzer.push({ x: oben.x + (Math.random() - .5) * 2, y: oben.y + (Math.random() - .5) * 1.6, z: oben.z + (Math.random() - .5) * 2, t: 1 + Math.random() * 1.4, v: 1 }); m.flyTo([{ x: oben.x - sin(a) * 18 + 16, y: oben.y + 6, z: oben.z - cos(a) * 18 }, { x: 120, y: y + 30, z: -160 }], { speed: 12, land: false }).then?.(() => !this.tot && m.frei());
      await this._sag('Bolle', 'Er wollte ihn nur putzen. So schreib ich das auf.', 2600); dunkel = 1; this._ton('click', null, { vol: .8 }); await warte(1.3); for (const [i, n] of ['Drei!', 'Zwei!', 'Eins!'].entries()) { if (this.tot) return; ctx.ui.banner({ de: n }, '', { big: true, ms: 760 }); this._ton('count', null, { vol: .8, rate: 1 + i * .08 }); await warte(.95); }
      dunkel = 0; if (H) H.licht = .25; this._ton('go', null, { vol: .7 }); this._ton('cheer', oben, { vol: .9 }); this._ton('churchbell', null, { vol: .45 }); ctx.audio?.music?.('advent_chor_himmel'); setTimeout(() => !this.tot && ctx.audio?.play?.('applause', { vol: .5 }), 900); P.anim?.('cheer', { once: true }); for (let i = 0; i < 6 && !this.tot; i++) { for (let k = 0; k < 6; k++) this.glitzer.push({ x: BAUM.x + (Math.random() - .5) * 5, y: y + 3 + Math.random() * 10, z: BAUM.z + (Math.random() - .5) * 5, t: 1 + Math.random(), v: .8 }); this.glitzer.splice(0, max(0, this.glitzer.length - 36)); await warte(.55); }
      ctx.ui.banner({ de: 'Es ist wieder Licht am Baum' }, { de: 'Der Stern hängt, der Chor singt. 25 Euro vom Marktmeister, und Käthe gibt einen Punsch aus.' }, { ms: 5200 }); ctx.save.addMoney(25, 'weihnachtsstern'); this._setze(5); ctx.bus.emit('weihnacht:stern', { was: 'fertig', n: 5 }); await warte(2.6);
    } finally { this.tick = null; if (H) H.baumlicht = 1; if (this.stufe !== 5) { this._haengt(null); H?.stern?.(this.stufe > 4 || this.tot); } ctx.cam.override(null); P.unlock('weihnacht'); P.anim?.('idle'); setTimeout(() => !this.tot && ctx.audio?.music?.(null), 14e3); }
  }); }
}

export default {
  id: 'weihnachten', an: false,
  init(ctx) { this.ctx = ctx; ctx.bus.on('edition', () => this.schalte(edition.winter)); ctx.bus.on('save:reset', () => { if (this.an) { this.schalte(false); this.schalte(true); } }); const los = () => this.schalte(edition.winter); if (ctx.booted) los(); else ctx.bus.on('ready', los); },
  schalte(an) {
    if (an === this.an) return; this.an = an; const { ctx } = this;
    if (an) { for (const [n, f] of [['tuerchen', () => new Tuerchen(ctx)], ['schnee', () => new Schnee(ctx)], ['stern', () => new Stern(this)], ['schlitten', () => new Lockschlitten(ctx)]]) try { this[n] = f(); } catch (e) { console.error('[weihnachten]', n, e); this[n] = null; } this.app = this.tuerchen && ctx.ui?.phone?.register?.(this.tuerchen.app()); }
    else { this.app?.(); this.app = null; for (const n of ['schlitten', 'stern', 'schnee', 'tuerchen']) { try { this[n]?.weg(); } catch (e) { console.error('[weihnachten]', n, e); } this[n] = null; } }
  },
  update(dt) { if (!this.an) return; this._teil('tuerchen', dt); this._teil('schnee', dt); this._teil('stern', dt); this._teil('schlitten', dt); this.stern?.tick?.(); },
  frame() { if (this.an) this.schnee?.frame(); },
  _teil(n, dt) { try { this[n]?.update(dt); } catch (e) { const k = this.pech = (this.pech ?? 0) + 1; if (k < 4) console.error('[weihnachten]', n, e); } },
};
void Y;
