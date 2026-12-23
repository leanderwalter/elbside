// Martin. Schwan, Papierdieb, Nebenrolle. Eigenes Modell mit beweglichem Hals, Flügeln und Watschelgang. s.swan({...}) setzt ihn, danach: fliege(), rufe(), papier(an), laufe(pfad).
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { schal } from '../life/animals-winter.js';
const hyp = Math.hypot, wk = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** Hals als Kette: Winkel je Glied (nach vorn positiv), von der Brust zum Kopf */
const HALS = { ruhig: [-.35, -.42, .05, .42, .62, .72, .45], stolz: [-.2, -.3, -.05, .3, .5, .7, .5], gehen: [-.1, -.34, .02, .4, .55, .6, .42], flug: [1.15, .22, .06, .02, 0, -.02, .06], zisch: [.95, .32, -.05, -.18, .1, .18, .1], fressen: [1.3, .7, .4, .15, .05, 0, -.1] };
export class Schwan {
  constructor(s) {
    this.s = s; const T = this.T = s.T, o = this.object3d = new T.Group(); o.name = 'figur:martin'; s.wurzel.add(o); this.leib = new T.Group(); o.add(this.leib);
    const weiss = new T.MeshStandardMaterial({ color: '#f6f2e9', roughness: .82 }), feder = new T.MeshStandardMaterial({ color: '#e9e4d8', roughness: .9, side: T.DoubleSide }), schwarz = new T.MeshStandardMaterial({ color: '#1c1a19', roughness: .6 }), orange = new T.MeshStandardMaterial({ color: '#d9702b', roughness: .5 }); this.stoffe = [weiss, feder, schwarz, orange];
    const kugel = (r, sx, sy, sz, x, y, z, rx = 0) => new T.SphereGeometry(r, 18, 13).scale(sx, sy, sz).rotateX(rx).translate(x, y, z), netz = (g, m, zu = this.leib) => { const x = new T.Mesh(g, m); x.castShadow = true; zu.add(x); return x; };
    // Rumpf: Brust vorn hoch, Bürzel hinten spitz. Blick nach -z.
    netz(mergeGeometries([kugel(.25, .92, .84, 1.5, 0, .5, 0, .1), kugel(.2, .95, 1, 1, 0, .53, -.24), kugel(.15, .8, .6, 1.5, 0, .6, .36, .5), new T.ConeGeometry(.12, .34, 10).scale(1, 1, .5).rotateX(1.95).translate(0, .66, .56)]), weiss);
    this.fl = [-1, 1].map((d) => { const g = new T.Group(); g.position.set(.16 * d, .62, -.12); this.leib.add(g); const zu = netz(mergeGeometries([kugel(.2, .42, .72, 1.75, .06 * d, -.02, .22, .16), kugel(.13, .36, .6, 2, .07 * d, .06, .42, .3)]), feder, g); const auf = new T.Group(); g.add(auf);
      const f = new T.Shape(); f.moveTo(0, -.12); f.quadraticCurveTo(.4, -.2, .78, -.08); f.quadraticCurveTo(1.02, 0, 1.12, .2); f.lineTo(1.0, .24); f.lineTo(.94, .32); f.lineTo(.84, .3); f.lineTo(.76, .38); f.lineTo(.62, .34); f.lineTo(.5, .42); f.lineTo(.3, .36); f.lineTo(0, .38); const gf = new T.ExtrudeGeometry(f, { depth: .025, bevelEnabled: false }).rotateX(Math.PI / 2); if (d < 0) gf.scale(-1, 1, 1); if (d < 0) { const ix = gf.index; if (ix) for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); } gf.computeVertexNormals(); } netz(gf, feder, auf); auf.visible = false; return { g, zu, auf, d }; });
    // Hals: ein durchgehender Schlauch über sieben Knochen, damit er sich ohne Nähte biegt
    let zu = null; this.hals = []; const N = 7, LG = .125; for (let i = 0; i < N; i++) { const g = new T.Bone(); if (i) g.position.y = LG; else g.position.set(0, .58, -.36); (zu ?? this.leib).add(g); this.hals.push(g); zu = g; }
    { const lang = LG * N + .06, h = new T.CylinderGeometry(1, 1, lang, 14, 30, true).translate(0, lang / 2 - .05, 0), P = h.attributes.position, idx = [], gew = []; for (let i = 0; i < P.count; i++) { const y = P.getY(i), r = .086 - .038 * Math.max(0, y) / (LG * N) + .035 * Math.exp(-Math.max(0, y + .05) / .05), u = Math.max(0, Math.min(N - 1, y / LG - .5)), b = Math.min(N - 2, Math.floor(u)); P.setX(i, P.getX(i) * r); P.setZ(i, P.getZ(i) * r); idx.push(b, b + 1, 0, 0); gew.push(1 - (u - b), u - b, 0, 0); }
      h.setAttribute('skinIndex', new T.Uint16BufferAttribute(idx, 4)); h.setAttribute('skinWeight', new T.Float32BufferAttribute(gew, 4)); const stoff = weiss.clone(), m = new T.SkinnedMesh(h, stoff); this.stoffe.push(stoff); m.castShadow = true; m.frustumCulled = false; m.position.set(0, .58, -.36); this.leib.add(m); o.updateMatrixWorld(true); m.bind(this.skelett = new T.Skeleton(this.hals), m.matrixWorld); }
    this.schal = schal(s.ctx?.bus); this.schal.position.y = .05; this.hals[2].add(this.schal); // Winteredition: roter Strickschal
    const k = this.kopf = new T.Group(); k.position.y = .13; zu.add(k); netz(kugel(.075, .85, .9, 1.25, 0, .02, -.03), weiss, k); netz(new T.ConeGeometry(.036, .19, 8).scale(1, 1, .7).rotateX(-Math.PI / 2 - .12).translate(0, -.004, -.2), orange, k); netz(mergeGeometries([kugel(.024, 1, 1, 1, 0, .034, -.118), kugel(.012, 1, 1, 1, .054, .038, -.075), kugel(.012, 1, 1, 1, -.054, .038, -.075), new T.ConeGeometry(.02, .05, 6).rotateX(-Math.PI / 2).translate(.034, .02, -.1), new T.ConeGeometry(.02, .05, 6).rotateX(-Math.PI / 2).translate(-.034, .02, -.1)]), schwarz, k);
    this.beine = [-1, 1].map((d) => { const b = new T.Group(); b.position.set(.1 * d, .36, .06); this.leib.add(b); netz(mergeGeometries([new T.CylinderGeometry(.018, .022, .32, 6).translate(0, -.17, 0).toNonIndexed(), new T.CylinderGeometry(.13, .03, .02, 3).rotateY(Math.PI).scale(.8, 1, 1.1).translate(0, -.345, -.07).toNonIndexed()]), schwarz, b); return b; });
    this.blatt = papier(T); this.blatt.position.set(0, -.02, -.25); k.add(this.blatt); this.blatt.visible = false; this.haltung = 'ruhig'; this.t = Math.random() * 9; this.heading = 0; this.mode = 'gehen'; this.pfad = null; this.schlag = 0; this.aus = false; this.w = [...HALS.ruhig];
  }
  get pos() { return this.object3d.position; } get x() { return this.pos.x; } get z() { return this.pos.z; }
  boden(x, z) { const w = this.s.ctx.world.waterLevel(x, z); return w != null && w > this.s.ctx.world.height(x, z) ? w - .3 : this.s.y(x, z); }
  setze(o) {
    if (o.x != null) { const w = this.s.ctx.world.waterLevel(o.x, o.z), nass = w != null && o.y == null; this.pos.set(o.x, o.y ?? this.boden(o.x, o.z), o.z); this.mode = o.mode ?? (nass ? 'schwimmen' : 'gehen'); this.oben = o.y != null; this.pfadEnde(); } if (o.heading != null) this.heading = o.heading; if (o.mode) this.mode = o.mode; if (o.paper != null) this.papier(o.paper); this.setVisible(o.sichtbar ?? true); if (o.scale) this.object3d.scale.setScalar(o.scale); this.object3d.rotation.y = this.heading; if (o.path) this.laufe(o.path, o); if (o.haltung) this.haltung = o.haltung; return this;
  }
  papier(an = true) { this.blatt.visible = !!an; return this; }
  /** trägt ein Ding im Schnabel (null: lässt es los und gibt es zurück) */
  trage(o) { const alt = this.last; this.last = o ?? null; alt?.removeFromParent(); if (o) { this.blatt.visible = false; o.position.set(0, -.1, -.27); o.rotation.set(0, 0, 0); this.kopf.add(o); } return o ? this : alt; }
  setVisible(v) { this.aus = !v; this.object3d.visible = v; return this; }
  /** Pfad ablaufen, schwimmen oder fliegen; .fertig ist ein Versprechen */
  laufe(pfad, o = {}) { this.pfadEnde(); const p = pfad.map((q) => Array.isArray(q) ? { x: q[0], y: q.length > 2 ? q[1] : undefined, z: q[q.length - 1] } : q); if (o.mode) this.mode = o.mode; this.fertig = new Promise((r) => { this.pfad = { p, i: 0, v: o.speed ?? { gehen: 1.1, schwimmen: 1, fliegen: 12 }[this.mode] ?? 1.1, loop: o.loop, r }; }); return this; }
  /** hebt ab und fliegt über die Punkte ({x,y,z}); am Ende verschwindet er, wenn weg:true */
  fliege(pfad, o = {}) { this.rufe(); return this.laufe(pfad, { ...o, mode: 'fliegen', speed: o.speed ?? 11, loop: o.loop }) && this.fertig.then(() => { if (o.weg) this.setVisible(false); else if (!o.loop) this.mode = o.danach ?? 'gehen'; }); }
  pfadEnde() { const p = this.pfad; this.pfad = null; p?.r(); }
  rufe(vol = .8) { this.#ton(vol); this.kurz = { h: 'zisch', n: .9 }; return this; }
  #ton(vol, zisch) { const a = this.s.ctx.audio, da = (n) => a.has?.(n); if (zisch) a.play(da('hiss') ? 'hiss' : 'quack', { pos: this.pos, vol }); else a.play(da('swan') ? 'swan' : 'quack', { pos: this.pos, vol, rate: da('swan') ? 1 : .55 }); }
  zeig(h, sek = 1.5) { this.kurz = { h, n: sek }; if (h === 'zisch') this.#ton(.7, true); return this; }
  dreh(p) { p = p.pos ?? p; this.zu = Math.atan2(-(p.x - this.x), -(p.z - this.z)); return this; }
  update(dt) {
    if (this.aus) return; this.t += dt; const o = this.object3d, P = this.pfad; let v = 0, steig = 0;
    if (P) { const z = P.p[P.i], dx = z.x - o.position.x, dz = z.z - o.position.z, d = hyp(dx, dz), y = z.y ?? (this.mode === 'fliegen' ? this.boden(z.x, z.z) + 6 : null), dy = y == null ? 0 : y - o.position.y, D = this.mode === 'fliegen' ? hyp(d, dy) : d; v = P.v; const l = Math.min(D, v * dt); if (D > .01) { o.position.x += dx / D * l; o.position.z += dz / D * l; if (y != null) { o.position.y += dy / D * l; steig = dy / D; } } if (d > .1) this.zu = Math.atan2(-dx, -dz); if (D < Math.max(.3, v * dt * 1.5) && ++P.i >= P.p.length) { if (P.loop) P.i = 0; else { this.pfadEnde(); v = 0; } } }
    if (this.mode !== 'fliegen' && !this.oben) { const b = this.boden(o.position.x, o.position.z); o.position.y += (b - o.position.y) * Math.min(1, dt * 9); }
    if (this.zu != null) { const a = wk(this.zu - this.heading); this.heading += a * Math.min(1, dt * (this.mode === 'fliegen' ? 3 : 6)); if (Math.abs(a) < .02 && !P) this.zu = null; this.bank = a; } o.rotation.y = this.heading;
    const flug = this.mode === 'fliegen', nass = this.mode === 'schwimmen', geh = !flug && !nass && v > .05, h = this.kurz ? this.kurz.h : flug ? 'flug' : geh ? 'gehen' : this.haltung; if (this.kurz && (this.kurz.n -= dt) <= 0) this.kurz = null; const k = 1 - Math.exp(-dt * 7);
    for (let i = 0; i < 7; i++) { this.w[i] += ((HALS[h] ?? HALS.ruhig)[i] - this.w[i]) * k; this.hals[i].rotation.x = -this.w[i] + Math.sin(this.t * 1.3 + i * .5) * .012; } let sum = 0; for (const a of this.w) sum += a; this.kopf.rotation.x = sum - (h === 'flug' ? .1 : .06) + Math.sin(this.t * .8) * .04; this.kopf.rotation.y = flug || geh ? 0 : Math.sin(this.t * .55) * .5 * Math.max(0, Math.sin(this.t * .21));
    const w = geh ? Math.min(3, v) : 0, ph = this.t * (5 + w * 3.2); this.leib.rotation.z = w ? Math.sin(ph) * .13 : flug ? -(this.bank ?? 0) * .6 : 0; this.leib.position.y = w ? Math.abs(Math.cos(ph)) * .03 : nass ? Math.sin(this.t * 1.7) * .012 : 0; this.leib.rotation.x = flug ? -steig * .5 : 0;
    this.beine.forEach((b, i) => { b.rotation.x = w ? Math.sin(ph + i * Math.PI) * .6 : flug ? -1.5 : 0; b.visible = !nass; });
    const sp = flug || h === 'zisch' && this.kurz ? 1 : 0; this.schlag += (sp - this.schlag) * Math.min(1, dt * 6); const s = Math.sin(this.t * (flug ? 7.5 : 14)); for (const f of this.fl) { f.zu.visible = this.schlag < .5; f.auf.visible = this.schlag >= .12; f.auf.scale.setScalar(Math.max(.05, this.schlag)); f.auf.rotation.z = f.d * (flug ? s * .62 + .12 : .75 + s * .28); }
    if (this.blatt.visible) this.blatt.rotation.z = Math.sin(this.t * (flug ? 13 : 2.2)) * (flug ? .3 : .06);
  }
  dispose() { this.pfadEnde(); this.schal.userData.ab(); this.object3d.traverse((o) => o.geometry?.dispose()); for (const m of this.stoffe) m.dispose(); this.skelett.dispose(); this.object3d.removeFromParent(); }
}
let tex;
/** gefaltetes, beschriebenes Papier */
export function papier(T, b = .2, h = .15) {
  if (!tex) { const c = document.createElement('canvas'); c.width = 128; c.height = 96; const g = c.getContext('2d'); g.fillStyle = '#f0e4c8'; g.fillRect(0, 0, 128, 96); g.fillStyle = '#2a221b'; for (let i = 0; i < 8; i++) g.fillRect(12, 12 + i * 9.5, i % 3 === 2 ? 58 : 104 - i % 2 * 12, i ? 3 : 6); g.fillStyle = '#b5392b'; g.beginPath(); g.arc(104, 80, 8, 0, 7); g.fill(); tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; }
  const g = new T.PlaneGeometry(b, h, 4, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) / b * 5) * b * .07); g.computeVertexNormals(); const m = new T.Mesh(g, new T.MeshStandardMaterial({ map: tex, side: T.DoubleSide, roughness: .95 })); m.castShadow = true; return m;
}
