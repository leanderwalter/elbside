// Zwei kleine Dinge zum Anfassen: der wandernde Eintrag „Hinsetzen“ für alle Stühle des Hauses und die zehn verlorenen Taschenrechner.
import * as THREE from 'three';
import { raum } from './plan.js';
import { phase } from './leben-plan.js';
import * as T from './leben-texte.js';

const { hypot, sin, cos, min, max, random, PI } = Math, wahl = (a) => a[random() * a.length | 0];

/** Ein Eintrag wandert auf den nächsten freien Stuhl; im Sitzen lässt sich auf der anderen Taste eine Stunde absitzen */
export class Stuhl {
  constructor(ctx, b, S, darf) {
    this.ctx = ctx; this.b = b; this.S = S; this.p = null; this.auf = null; this.t = 0; const o = { x: 1e9, z: 1e9, y: 0, r: 1.15 };
    this.hin = { ...o, label: { de: T.SITZEN.hin }, enabled: () => darf() && !!this.p && !ctx.player.seat, action: () => this.setzen() }; this.ab = { ...o, key: 'talk', r: 1.2, label: { de: T.SITZEN.ab }, enabled: () => !!this.auf && !!ctx.player.seat && !ctx.zusammen?.raum?.gast, action: () => this.absitzen() }; this.weg = [ctx.interact.add(this.hin), ctx.interact.add(this.ab)];
  }
  update(dt, px, py, pz) {
    const { ctx, S } = this, P = ctx.player; if (this.auf) { if (P.seat) return; this.aufstehen(); } if ((this.t -= dt) > 0) return; this.t = .15; let n = null, w = 1.05; if (S.drinnen) for (const p of S.plaetze) { if (p.seat == null || p.frei === false || Math.abs(p.y - py) > .6) continue; const d = hypot(p.x - px, p.z - pz); if (d < w) { w = d; n = p; } } this.p = n; if (n) { this.hin.x = this.ab.x = n.X; this.hin.z = this.ab.z = n.Z; this.hin.y = this.ab.y = n.y; } else this.hin.x = 1e9;
  }
  setzen() { const { ctx } = this, p = this.p, P = ctx.player; if (!p || p.frei === false) return; this.von = [P.pos.x, P.pos.y, P.pos.z]; this.auf = p; p.frei = false; P.sit({ x: p.X, y: p.y + p.seat - .45, z: p.Z, heading: p.heading }); ctx.audio?.play?.('click', { pos: P.pos, vol: .3, rate: .6 }); }
  /** stand() schiebt nach vorn, dort ist der Tisch: auf die nächste freie Stelle neben oder hinter dem Stuhl */
  aufstehen() { const { ctx } = this, p = this.auf, P = ctx.player; this.auf = null; p.frei = true; if (P.mode !== 'foot' || P.vehicle || hypot(P.pos.x - p.X, P.pos.z - p.Z) > 1.2) return; const s = sin(p.heading), c = cos(p.heading), W = ctx.world, frei = (x, z) => !W.collideCircle(x, z, .28, p.y + .02, 1.7, .25).hit && Math.abs(W.ground(x, z, p.y + .4, .3).y - p.y) < .2; let ort = null; for (const [q, v] of [[-.55, 0], [.55, 0], [-.5, -.5], [.5, -.5], [0, -.65], [-.8, 0], [.8, 0], [0, -.9], [-.7, -.8], [.7, -.8], [0, .7]]) { const x = p.X + q * c - v * s, z = p.Z - q * s - v * c; if (frei(x, z)) { ort = [x, z]; break; } } ort ??= this.von && [this.von[0], this.von[2]]; if (ort) { P.pos.set(ort[0], p.y, ort[1]); P.topY = p.y; P.grounded = true; P.vel.set(0, 0, 0); } }
  async absitzen() { const { ctx } = this, { ui, sky } = ctx; if (this.laeuft || ctx.zusammen?.raum?.gast) return; this.laeuft = true; try { await ui.fade?.(true, 450); const u = phase(sky.hour ?? 12).art; sky.setHour?.(((sky.hour ?? 12) + 1) % 24); ctx.bus.emit('schule:abgesessen', {}); await new Promise((r) => setTimeout(r, 350)); await ui.fade?.(false, 550); ui.toast({ de: u === 'leer' || u === 'abend' ? T.SITZEN.nacht : wahl(T.SITZEN.fertig) }); } finally { this.laeuft = false; } }
}

/** Fundorte über alle Etagen: Raum und Wunschhöhe ('tisch' = irgendwo oben drauf, 'boden' = in eine Ecke) */
export const ORTE = [['M0W2', 'tisch'], ['M0O1', 'boden'], ['N1D', 'tisch'], ['M1W2', 'boden'], ['S2B', 'tisch'], ['M2W1', 'tisch'], ['M3O1', 'tisch'], ['S3F', 'tisch'], ['S4A', 'tisch'], ['S5A', 'boden']], ZAHL = ORTE.length;
export class Rechner {
  constructor(ctx, b, S, darf) {
    this.ctx = ctx; this.b = b; this.S = S; this.t = 0; this.zeit = 0; this.lage = new Map(); this.nah = null; this.m = null; const st = ctx.save.get('schule', {}); this.da = { ...(st?.rechner ?? {}) };
    this.it = { x: 1e9, z: 1e9, y: 0, r: 1.25, prio: .3, label: { de: T.RECHNER.tu }, enabled: () => darf() && this.nah != null && !ctx.player.seat, action: () => this.nimm(this.nah) }; this.weg = ctx.interact.add(this.it);
  }
  get zahl() { return ORTE.filter(([id]) => this.da[id]).length; }
  bau() { // ein Netz für alle: Gehäuse, Anzeige, Tasten in Eckenfarben
    const P = [], C = [], I = [], c = new THREE.Color(), box = (x, y, z, w, h, d, f, hell = 1) => { c.set(f).multiplyScalar(hell); const X = w / 2, Z = d / 2; for (const [n, q] of [[[0, 1, 0], [[-X, h, Z], [X, h, Z], [X, h, -Z], [-X, h, -Z]]], [[0, 0, 1], [[-X, 0, Z], [X, 0, Z], [X, h, Z], [-X, h, Z]]], [[0, 0, -1], [[X, 0, -Z], [-X, 0, -Z], [-X, h, -Z], [X, h, -Z]]], [[1, 0, 0], [[X, 0, Z], [X, 0, -Z], [X, h, -Z], [X, h, Z]]], [[-1, 0, 0], [[-X, 0, -Z], [-X, 0, Z], [-X, h, Z], [-X, h, -Z]]]]) { const i = P.length / 3, l = .75 + n[1] * .25; for (const p of q) { P.push(p[0] + x, p[1] + y, p[2] + z); C.push(c.r * l, c.g * l, c.b * l); } I.push(i, i + 1, i + 2, i, i + 2, i + 3); } };
    box(0, 0, 0, .1, .018, .185, '#2b3d5c'); box(0, .018, -.062, .08, .003, .034, '#b9d6a4', 1.25); for (let r = 0; r < 5; r++) for (let k = 0; k < 4; k++) box(-.03 + k * .02, .018, -.028 + r * .023, .014, .005, .015, k === 3 ? '#e08a2e' : r === 0 ? '#8b94a0' : '#eceae2');
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); const m = this.m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, emissive: '#fff2cc', emissiveIntensity: .05 }), ZAHL); m.name = 'schule:rechner'; m.count = 0; m.frustumCulled = false; m.userData.noShadow = true; this.ctx.scene.add(m);
    const k = document.createElement('canvas'); k.width = k.height = 64; const x = k.getContext('2d'), v = x.createRadialGradient(32, 32, 0, 32, 32, 30); v.addColorStop(0, 'rgba(255,248,214,1)'); v.addColorStop(.18, 'rgba(255,236,170,.6)'); v.addColorStop(1, 'rgba(255,226,140,0)'); x.fillStyle = v; x.fillRect(0, 0, 64, 64); x.strokeStyle = 'rgba(255,252,235,.9)'; x.lineWidth = 2; for (const a of [0, PI / 2]) { x.beginPath(); x.moveTo(32 - 29 * cos(a), 32 - 29 * sin(a)); x.lineTo(32 + 29 * cos(a), 32 + 29 * sin(a)); x.stroke(); }
    const s = this.glanz = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(k), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.visible = false; s.userData.noShadow = true; this.ctx.scene.add(s); this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.H = new THREE.Vector3(0, 1, 0); this.V = new THREE.Vector3(); this.G = new THREE.Vector3(1.35, 1.35, 1.35);
  }
  /** Stelle in einem Raum suchen, sobald seine Körper eingetragen sind: eben, frei, und man kommt bis auf Armlänge heran */
  such(i, [id, art]) {
    const R = raum(id), { b, ctx } = this, W = ctx.world, L = []; let a = 977 + i * 57; const r = () => (a = a * 16807 % 2147483647) / 2147483647, mx = (R.x0 + R.x1) / 2, mz = (R.z0 + R.z1) / 2;
    for (let k = 0; k < 160; k++) { const x = R.x0 + .5 + r() * (R.x1 - R.x0 - 1), z = R.z0 + .5 + r() * (R.z1 - R.z0 - 1), [X, Z] = b.w(x, z), y = W.ground(X, Z, R.y + 1.05, .1).y, h = y - R.y; if (h < -.05 || h > 1.12 || W.collideCircle(X, Z, .1, y + .03, .35, .02).hit) continue; let eben = true; for (const [dx, dz] of [[.11, 0], [-.11, 0], [0, .11], [0, -.11]]) if (Math.abs(W.ground(X + dx, Z + dz, R.y + 1.05, .1).y - y) > .02) eben = false; if (!eben) continue;
      let hin = false; for (let q = 0; q < 8 && !hin; q++) { const w = q / 8 * PI * 2, X2 = X + cos(w) * .75, Z2 = Z + sin(w) * .75; if (!W.collideCircle(X2, Z2, .3, R.y + .02, 1.7, .25).hit) hin = true; } if (!hin) continue; const tisch = h > .55, tuer = R.tueren[0]; if (tuer && hypot(tuer.x - x, tuer.z - z) < 1.7) continue; L.push({ x, z, X, Z, y, w: (art === 'tisch') === tisch ? 0 : 5, ecke: -hypot(x - mx, z - mz) }); if (L.length > 26) break; }
    if (!L.length) return null; L.sort((p, q) => p.w - q.w || p.ecke - q.ecke); const o = L[min(L.length - 1, i % 3)]; o.h = r() * PI * 2; return o;
  }
  update(dt, px, py, pz, an) {
    this.zeit += dt; if (this.glanz) { const n = this.zeig; this.glanz.visible = !!n && an; if (n && an) { const p = max(0, sin(this.zeit * 2.1)) ** 6; this.glanz.position.set(n.X, n.y + .06, n.Z); this.glanz.scale.setScalar(.12 + p * .3); this.glanz.material.opacity = .25 + p * .6; this.glanz.material.rotation = this.zeit * .35; } } if ((this.t -= dt) > 0) return; this.t = .25; const { S } = this; if (!an || !S.drinnen) { if (this.m) this.m.count = 0; this.nah = null; this.zeig = null; return; }
    let n = 0, best = null, w = 1.2, zeig = null, wz = 9; ORTE.forEach((O, i) => { const [id] = O; if (this.da[id]) return; const z = S.zelle(id); const drin = S.raum === z?.R; if (!z || !z.an && !drin) return; let o = this.lage.get(id); if (!o || o.stand !== z.stand) { o = this.such(i, O); if (!o) return; o.stand = z.stand; this.lage.set(id, o); } if (!z.sicht && !drin) return; if (!this.m) this.bau(); this.m.setMatrixAt(n++, this.M.compose(this.V.set(o.X, o.y + .002, o.Z), this.Q.setFromAxisAngle(this.H, o.h), this.G)); const d = hypot(o.x - px, o.z - pz); if (Math.abs(o.y - py - .4) < 1.2) { if (d < w) { w = d; best = id; } if (d < wz) { wz = d; zeig = o; } } });
    if (this.m) { this.m.count = n; this.m.instanceMatrix.needsUpdate = true; } this.nah = best; this.zeig = zeig; if (best) { const o = this.lage.get(best); this.it.x = o.X; this.it.z = o.Z; this.it.y = raum(best).y; } else this.it.x = 1e9;
  }
  nimm(id) { if (!id || this.da[id]) return; const { ctx } = this; this.da[id] = 1; ctx.save.set('schule', { ...(ctx.save.get('schule', {}) ?? {}), rechner: this.da }); const n = this.zahl, p = ctx.player; p.anim('work', { once: true }); ctx.audio?.play?.('collect', { pos: p.pos, vol: .8 }); this.nah = null; this.t = 0; ctx.ui.toast({ de: `Taschenrechner ${n} von ${ZAHL}. ${T.RECHNER.fund[(n - 1) % T.RECHNER.fund.length]}` }, { icon: 'stern' }); ctx.bus.emit('schule:rechner', { n, von: ZAHL }); if (n >= ZAHL) setTimeout(() => ctx.ui.subtitle({ de: 'Hausmeister' }, { de: T.HAUSMEISTER.fertig }, 6500, { voice: false }), 3200); }
}
