// Pflanzen: echte Baumstandorte in drei Stufen (Blattgeometrie nah, vereinfacht mittel, gebackene Fernbilder bis zum Horizont), dazu Wiesenblumen, Schilf und Hecken.
//   nearestTree(x, z, r) -> {i, x, y, z, h, r, kind, name, dist} | null     shake(x, z, stärke = 1) Blätter fallen, Vögel fliegen auf
//   jahreszeit(winter) tauscht Laub gegen kahle Zweige mit Schnee und zurück (hört selbst auf das Ereignis 'edition')
//   plant([{x, z, h, kind, name?, y?}]) -> entfernen()                      clear(x, z, r) -> wiederherstellen()   (für Wahrzeichen, Minispiele, Baustellen)
import * as THREE from 'three';
import { X0, Z0 } from '../core/geo.js';
import { buildTextures, malenLassen, rng } from './vegetation-textures.js';
import { MODELS, buildModel } from './vegetation-models.js';
import { U, plantMaterial, depthMaterial } from './vegetation-material.js';
import { bakeAtlas, FarForest } from './vegetation-impostor.js';
import { GroundPlants } from './vegetation-ground.js';
import { TreeFx } from './vegetation-fx.js';
import { Umsturz } from './vegetation-umsturz.js';
import { winterModell } from './vegetation-winter.js';
import { edition } from '../core/edition.js';
import { takt } from '../core/takt.js';
import { FEST } from '../gfx/sicht.js';

const CELL = 64, NX = 160, NZ = 120, EXTRA = 1024, SPECIES = ['Laubbaum', 'Laubbaum', 'Nadelbaum', 'Pappel', 'Weide', 'Busch', 'Obstbaum'];
const LOD = [[42, 48, 160, 174], [80, 88, 320, 338], [100, 110, 370, 390]], BUDGET = [[90, 420], [190, 1000], [400, 2200]];
const NEAR_SHADOW = 155; // bis zu dieser halben Kantenlänge der Schattenkarte werfen die Blattmodelle Schatten, darüber die Fernbilder
const cellOf = (x, z) => Math.min(NZ - 1, Math.max(0, Math.floor((z - Z0) / CELL))) * NX + Math.min(NX - 1, Math.max(0, Math.floor((x - X0) / CELL)));
const hash = (x, z, k = 0) => { let h = Math.imul(Math.round(x * 10) + k * 7919, 374761393) ^ Math.imul(Math.round(z * 10), 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const url = (p) => new URL('data/' + p, document.baseURI).href;

/** wachsender Instanzpuffer eines Modells */
class Pool {
  constructor(geo, mat, cap) { this.src = geo; this.mat = mat; const g = this.g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k of ['position', 'normal', 'uv', 'aOff', 'aDat']) g.setAttribute(k, geo.attributes[k]); this.grow(cap); this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.visible = false; this.n = this.all = 0; }
  grow(cap) { const old = this.a; this.cap = cap; this.a = new Float32Array(cap * 9); if (old) this.a.set(old); this.ib = new THREE.InstancedInterleavedBuffer(this.a, 9, 1); this.ib.setUsage(THREE.DynamicDrawUsage); this.g.dispose(); this.g.setAttribute('iPos', new THREE.InterleavedBufferAttribute(this.ib, 4, 0)); this.g.setAttribute('iPar', new THREE.InterleavedBufferAttribute(this.ib, 4, 4)); this.g.setAttribute('iFade', new THREE.InterleavedBufferAttribute(this.ib, 1, 8)); this.g._maxInstanceCount = undefined; }
  push(T, i, fade) { if (this.all >= this.cap) this.grow(this.cap * 2); const a = this.a; let o = this.all++ * 9; a[o++] = T.x[i]; a[o++] = T.y[i]; a[o++] = T.z[i]; a[o++] = T.rot[i]; a[o++] = T.sx[i]; a[o++] = T.sy[i]; a[o++] = T.tint[i]; a[o++] = T.rnd[i]; a[o] = fade; }
  /** anderes Modell, gleiche Liste */
  tausche(geo) { this.src = geo; this.g.dispose(); this.g.index = geo.index; for (const k of ['position', 'normal', 'uv', 'aOff', 'aDat']) this.g.setAttribute(k, geo.attributes[k]); }
  flush() { this.ib.clearUpdateRanges(); if (this.all) { this.ib.addUpdateRange(0, this.all * 9); this.ib.needsUpdate = true; } this.g.instanceCount = this.n; this.mesh.visible = this.all > 0; }
}

export default {
  id: 'vegetation', count: 0,
  /** Baumliste holen und Blätter malen (Worker), gleich beim Laden der Seite */
  vorab(ctx) { return this.frueh ??= { bin: fetch(url('trees.bin')).then((r) => r.ok && !/html/.test(r.headers.get('content-type') ?? '') ? r.arrayBuffer() : null).catch(() => null), blatt: malenLassen(ctx.quality > 1 ? 2 : 1, undefined, this.winter = edition.winter) }; },
  /** Modelle einer Jahreszeit, einmal gebaut */
  async modelle(winter, breathe) {
    const K = this.kleider ??= []; if (K[+winter]) return K[+winter]; const l = []; for (const [i, m] of MODELS.entries()) { const b = (winter ? winterModell : buildModel)(m, 1000 + i * 77), d = b.near.attributes.aDat, c = new Map(); for (let k = 0; k < d.count; k++) { const e = d.getX(k); if (e > 3) c.set(e, (c.get(e) ?? 0) + 1); } b.leafLayer = [...c].sort((p, q) => q[1] - p[1])[0][0]; l.push(b); if (i % 4 === 3) await breathe(); } return K[+winter] = l;
  },
  /** Sommer- oder Winterkleid anziehen, im laufenden Spiel. Bilder und Modelle entstehen nebenher, getauscht wird in einem einzigen Bild. */
  async jahreszeit(winter) {
    this.will = winter; if (this.tauscht || winter === this.winter) return; this.tauscht = true; const { ctx, T } = this, breathe = () => new Promise((r) => setTimeout(r)), k = ctx.quality > 1 ? 2 : 1;
    try {
      const aniso = this.tex.anisotropy, neu = await buildTextures(breathe, aniso, k, malenLassen(k, breathe, winter)), M = await this.modelle(winter, breathe), alt = this.models, tex = this.tex, atlas = this.atlas; this.winter = winter; U.uWinter.value = +winter; U.uLeaf.value = this.tex = neu; this.models = this.far.models = M;
      const f = alt.map((m, i) => m.H / M[i].H); for (let i = 0; i < T.cap; i++) { const q = f[T.v[i]]; T.sy[i] *= q; T.sx[i] *= q; }
      this.atlas = await bakeAtlas(ctx.renderer, M, neu.avg, this.px); M.forEach((m, i) => { this.near[i].tausche(m.near); this.mid[i].tausche(m.mid); this.near[i].g.setDrawRange(...m.range); }); this.starr(); { const F = this.far; for (let i = 0; i < T.cap; i++) { const e = F.fields[F.fieldOf[i]]; if (e && F.slot[i] >= 0) F.put(e, i, F.slot[i]); } for (const e of F.fields) e.P.needsUpdate = e.Q.needsUpdate = true; }
      tex.dispose(); atlas.dispose(); this.ground.neu(); this.dirty = this.jump = this.colDirty = true;
    } finally { this.tauscht = false; } if (this.will !== this.winter) return this.jahreszeit(this.will);
  },
  /** Kahle Bäume wiegen sich kaum: Ihre Schatten kommen im Winter aus dem Speicher der festen Dinge (gfx/sicht.js). Bei tiefer Sonne sind das am Markt 75.000 Dreiecke je Bild weniger. */
  starr() { for (const a of this.near) this.winter ? a.mesh.layers.enable(FEST) : a.mesh.layers.disable(FEST); },
  async init(ctx) {
    this.ctx = ctx; const t0 = performance.now(), breathe = () => new Promise((r) => setTimeout(r)), frueh = this.vorab(ctx), bin = await frueh.bin; this.frueh = null;
    if (!bin) console.warn('[pflanzen] trees.bin fehlt'); const aniso = Math.min([1, 2, 4][ctx.quality], ctx.renderer.capabilities.getMaxAnisotropy());
    const tex = this.tex = await buildTextures(breathe, aniso, ctx.quality > 1 ? 2 : 1, frueh.blatt); U.uLeaf.value = tex;
    U.uWinter.value = +this.winter; const models = this.models = await this.modelle(this.winter, breathe);
    this.atlas = await bakeAtlas(ctx.renderer, models, tex.avg, this.px = [64, 96, 128][ctx.quality], breathe);
    this.trees(bin ? new Int16Array(bin) : new Int16Array(0)); await breathe();
    this.root = new THREE.Group(); this.root.name = 'pflanzen'; ctx.scene.add(this.root); const near = plantMaterial('near'), mid = plantMaterial('mid'), depth = depthMaterial('near'); this.near = []; this.mid = [];
    for (const [i, m] of models.entries()) {
      const a = new Pool(m.near, near, 64), b = new Pool(m.mid, mid, 128); a.g.setDrawRange(...m.range); a.mesh.castShadow = a.mesh.receiveShadow = b.mesh.receiveShadow = true; a.mesh.customDepthMaterial = depth; a.mesh.name = 'baum:' + m.id; b.mesh.name = 'baum2:' + m.id;
      // Schatten: einfachere Dreiecke, dafür auch Bäume hinter der Kamera
      a.mesh.onBeforeShadow = (r, o, c, sc) => { a.g.setDrawRange(...this.models[i].shadowRange); a.g.instanceCount = sc.right > NEAR_SHADOW ? 0 : a.all; }; a.mesh.onAfterShadow = () => { a.g.setDrawRange(...this.models[i].range); a.g.instanceCount = a.n; };
      this.root.add(a.mesh, b.mesh); this.near.push(a); this.mid.push(b);
    } this.starr();
    this.far = new FarForest(this.root, this.T, models, NEAR_SHADOW); await breathe();
    this.k = 1; this.lod = [...LOD[ctx.quality]]; this.cols = new Map(); this.frustum = new THREE.Frustum(); this.m4 = new THREE.Matrix4(); this.sph = new THREE.Sphere(); this.eye = new THREE.Vector3(1e9, 0, 0); this.dir = new THREE.Vector3(); this.d2 = new THREE.Vector3(); this.wide = new THREE.PerspectiveCamera(); this.last = { x: 1e9, z: 1e9 }; this.shakes = [0, 0, 0]; this.fled = new Map();
    this.ground = new GroundPlants(ctx, this.root, this); this.fx = new TreeFx(ctx, this.root); this.um = new Umsturz(this); ctx.bus.on('edition', () => this.jahreszeit(edition.winter)); if (edition.winter !== this.winter) this.jahreszeit(edition.winter);
    ctx.bus.on('settings', ({ k }) => { if (k === 'quality') { this.k = 1; this.dirty = true; } }); ctx.bus.on('vehicle:crash', (e) => { const p = e?.v?.pos; if (p && this.nearestTree(p.x, p.z, 4)) this.shake(p.x, p.z, Math.min(1.5, .5 + (e.force ?? 5) * .05)); });
    this.dirty = true; this.initMs = Math.round(performance.now() - t0);
  },

  /** Verkehrswege als grobe Karte (4 m), damit Füllbäume keinen Weg zustellen */
  ways() {
    const w = this.ctx.world, NX4 = 2560, NZ4 = 1920, m = new Uint8Array(NX4 * NZ4), line = (p, s, r) => { for (let k = s; k < p.length; k += s) { const x = p[k - s], z = p[k - 1], X = p[k], Z = p[k + s - 1], L = Math.hypot(X - x, Z - z), n = Math.ceil(L / 3); for (let i = 0; i <= n; i++) { const a = x + (X - x) * i / n, b = z + (Z - z) * i / n; for (let q = Math.floor((b - r - Z0) / 4); q <= Math.floor((b + r - Z0) / 4); q++) for (let o = Math.floor((a - r - X0) / 4); o <= Math.floor((a + r - X0) / 4); o++) if (o >= 0 && q >= 0 && o < NX4 && q < NZ4) m[q * NX4 + o] = 1; } } };
    for (const e of w.roads?.edges ?? []) line(e.p, 2, e.w / 2 + 1); for (const l of w.rail?.lines ?? []) line(l.p, 3, 5); return (x, z) => m[Math.floor((z - Z0) / 4) * NX4 + Math.floor((x - X0) / 4)] === 1;
  },
  /** Die Daten sind im Wald ausgedünnt (etwa ein Baum je 210 m²). Hier bekommt jeder Waldbaum, wo Platz ist, einen Nachbarn gleicher Art. Art + 8 in der Liste heißt: ohne Nachbarn, der stünde in Wasser oder Haus (setzt tools/geo/baeume_frei.mjs, das mit quelle mitliest, wer wessen Nachbar ist) */
  fill(raw) {
    const w = this.ctx.world, n = raw.length >> 2; if (!n || !w.classes || !this.ctx.quality) return raw; const way = this.ways(), S = 5, NG = Math.ceil(10240 / S), grid = new Map(), key = (x, z) => Math.floor((z - Z0) / S) * NG + Math.floor((x - X0) / S), put = (x, z) => { const k = key(x, z), l = grid.get(k); if (l) l.push(x, z); else grid.set(k, [x, z]); }, isF = (i) => (raw[i * 4 + 3] & 7) !== 5 && w.classAt(raw[i * 4] / 5, raw[i * 4 + 1] / 5) === 2, F = []; for (let i = 0; i < n; i++) if (isF(i)) { F.push(i); put(raw[i * 4] / 5, raw[i * 4 + 1] / 5); }
    const tight = (x, z) => { const k = key(x, z); for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const l = grid.get(k + j * NG + i); if (l) for (let q = 0; q < l.length; q += 2) if ((l[q] - x) ** 2 + (l[q + 1] - z) ** 2 < 19) return true; } return false; }, out = [];
    for (const i of F) { if (raw[i * 4 + 3] & 8) continue; const X = raw[i * 4] / 5, Z = raw[i * 4 + 1] / 5, a = hash(X, Z, 11) * 6.283; for (let t = 0; t < 3; t++) { const d = 5 + hash(X, Z, 12 + t) * 2, x = X + Math.cos(a + t * 2.1) * d, z = Z + Math.sin(a + t * 2.1) * d; if (Math.abs(x) > 5100 || z < -4080 || z > 3570 || w.classAt(x, z) !== 2 || way(x, z) || tight(x, z)) continue; put(x, z); out.push(Math.round(x * 5), Math.round(z * 5), Math.round(raw[i * 4 + 2] * (.7 + hash(X, Z, 20) * .32)), raw[i * 4 + 3]); this.quelle?.push(i); break; } }
    const r = new Int16Array(raw.length + out.length); r.set(raw); r.set(out, raw.length); this.filled = out.length / 4; return r;
  },
  /** Rohdaten -> Felder je Baum, nach 64-m-Zellen sortiert */
  trees(raw) {
    raw = this.fill(raw);
    const n = raw.length >> 2, cap = n + EXTRA, w = this.ctx.world, T = this.T = { n, cap, x: new Float32Array(cap), y: new Float32Array(cap), z: new Float32Array(cap), h: new Float32Array(cap), v: new Uint8Array(cap), kind: new Uint8Array(cap), rot: new Float32Array(cap), sx: new Float32Array(cap), sy: new Float32Array(cap), tint: new Float32Array(cap), rnd: new Float32Array(cap), f: new Float32Array(cap), seen: new Uint32Array(cap) };
    const start = this.start = new Uint32Array(NX * NZ + 1), c = new Uint16Array(n); for (let i = 0; i < n; i++) { c[i] = cellOf(raw[i * 4] / 5, raw[i * 4 + 1] / 5); start[c[i] + 1]++; } for (let i = 0; i < NX * NZ; i++) start[i + 1] += start[i];
    const at = start.slice(); for (let i = 0; i < n; i++) this.set(at[c[i]]++, raw[i * 4] / 5, raw[i * 4 + 1] / 5, raw[i * 4 + 2] / 10, raw[i * 4 + 3] & 7, w); this.extra = new Map(); this.free = Array.from({ length: EXTRA }, (_, i) => cap - 1 - i); this.count = n;
  },
  set(i, x, z, h, kind, w, name, y) {
    const T = this.T, r = hash(x, z), cls = w.classAt?.(x, z) ?? 0, forest = cls === 2 || cls === 13; T.x[i] = x; T.z[i] = z; T.y[i] = (y ?? w.height(x, z)) - .06; T.h[i] = h = Math.max(1, h); T.kind[i] = kind; T.rnd[i] = hash(x, z, 1); T.rot[i] = r * Math.PI * 2;
    // Modell: passende Art, deren natürliche Höhe nahe liegt, mit etwas Zufall
    let best = 0, bs = -1e9; MODELS.forEach((m, k) => { if (name ? m.id !== name : m.art !== kind) return; const s = -Math.abs(Math.log(h / m.h)) * 3 + hash(x, z, 5 + k) * 1.25 + Math.log(forest ? m.wald : m.w) * .8; if (s > bs) { bs = s; best = k; } });
    const s = h / this.models[best].H, wd = (forest ? .84 : 1.02) + (hash(x, z, 2) - .5) * .26; T.v[i] = best; T.sy[i] = s; T.sx[i] = Math.min(s * wd * (s > 1.4 ? .9 : 1), 2.4);
    // Farbe: großflächig wechselnd plus eigener Ton
    T.tint[i] = Math.max(-1, Math.min(1, Math.sin(x * .011 + Math.sin(z * .007) * 2) * Math.cos(z * .013 + 1) * .3 + (hash(x, z, 3) - .5) * .95));
  },

  frame(real, ctx) {
    const cam = ctx.camera, sky = ctx.sky, q = ctx.quality, t0 = performance.now(); U.uTime.value = ctx.time.now % 7200; const wx = sky?.wind?.x ?? .8, wz = sky?.wind?.z ?? .35, wl = Math.hypot(wx, wz) || 1, str = Math.min(2.6, sky?.wind ? .35 + wl * .16 : .7), W = U.uWind.value; W.x += (wx / wl - W.x) * .02; W.y += (wz / wl - W.y) * .02; W.z += (str - W.z) * .02;
    cam.getWorldDirection(this.d2); const e = cam.position, moved = this.eye.distanceToSquared(e), turned = this.d2.dot(this.dir); U.uEye.value.copy(e);
    this.fernwechsel(e, real);
    const S = ctx.sicht, tor = S?.tor ? S.haus.stand : 0; /* drinnen zählen nur Bäume, die ein Fenster zeigt: dort öfter nachsehen */ if (this.dirty || moved > (tor ? .12 : 4) || tor !== this.torStand || turned < .9988 || ctx.time.frame % 90 === 0) { this.eye.copy(e); this.dir.copy(this.d2); this.torStand = tor; this.lists(cam, q, real); }
    if (ctx.time.frame % 20 === 0) this.far.update(e);
    if (ctx.time.frame % 10 === 0) this.colliders(); takt.nimm(ctx, performance.now() - t0); this.ground.update(e, q); this.fx.update(real); this.um.update(ctx.time.dt);
  },

  /** Freier Blick: Pflanzen zwischen Kamera und Figur (oder Fahrzeug) blenden im Shader weich aus. Nicht im Fotomodus, bei fremder Kameraführung und in der Ich-Ansicht, dort weicht nur, was direkt an der Linse klebt */
  late() {
    const { cam, player: p, camera: c, playing } = this.ctx, U4 = U.uFrei.value, R = U.uFreiR.value; if (!p?.pos || !c) return; const v = p.vehicle, h = v ? Math.min(2.2, v.dims?.h ?? 1.5) * .55 : p.seat || p.tumble ? .6 : .95, q = v?.pos ?? p.pos, d = Math.hypot(q.x - c.position.x, q.y + h - c.position.y, q.z - c.position.z);
    const an = playing !== false && !cam?.photo && !cam?.fn && cam?.mode !== 'first' && !p.camHidden && d > 1 && d < 34 ? 1 : 0, k = 1 - Math.exp(-7 * Math.min(.05, this.ctx.time.real || 0)), r = v ? Math.min(3.4, Math.max(v.dims?.w ?? 1.8, v.dims?.h ?? 1.5) * .72 + .55) : 1.15, n = cam?.photo || cam?.fn ? .05 : v ? 2.2 : 1.5;
    U4.x = q.x; U4.y = q.y + h; U4.z = q.z; U4.w += (an - U4.w) * k; R.x += (r - R.x) * k; R.y += (n - R.y) * k;
  },

  /** Wechsel zum Fernbild über die Zeit (0,4 s) statt über die Entfernung: im Stand ist jeder Baum ganz da, kein stehendes Rastermuster. Nach Sprüngen (Teleport, Schnitt) sofort */
  fernwechsel(e, real) {
    const A = U.uAuge0.value, B = U.uAuge1.value, L = U.uLod.value, w = L.z + (L.w - L.z) * .3; if ((B.x - e.x) ** 2 + (B.y - e.y) ** 2 + (B.z - e.z) ** 2 > 900) { B.set(e.x, e.y, e.z, w); A.copy(B); U.uAugeM.value = 0; return; }
    const m = U.uAugeM.value + real / .4; if (m < 1) { U.uAugeM.value = m; return; } A.copy(B); B.set(e.x, e.y, e.z, w); U.uAugeM.value = 0;
  },

  /** Bereich der nahen Schattenkarte im Lichtraum; gibt die größte Entfernung zurück, in der noch ein Baum Schatten hineinwirft */
  shadowArea(cam) {
    const l = this.ctx.sky?.sun, c = l?.shadow?.camera, A = this.sa ??= { x: 0, y: 0, z: 0, e: 0, a: new THREE.Vector3(), b: new THREE.Vector3(), L: new THREE.Vector3() }; A.e = c ? c.right : 0; if (!A.e || A.e > NEAR_SHADOW) { A.e = 0; return 0; }
    A.x = l.target.position.x; A.y = l.target.position.y; A.z = l.target.position.z; A.L.subVectors(l.position, l.target.position).normalize(); A.a.set(0, 1, 0).cross(A.L).normalize(); A.b.crossVectors(A.L, A.a); return Math.hypot(A.x - cam.position.x, A.z - cam.position.z) + A.e * 1.5 / Math.max(.45, A.L.y) + 20;
  },
  casts(i) { const A = this.sa; if (!A.e) return false; const T = this.T, h = T.h[i] * .5, dx = T.x[i] - A.x, dy = T.y[i] + h - A.y, dz = T.z[i] - A.z; return Math.abs(dx * A.a.x + dz * A.a.z) < A.e + h + 7 && Math.abs(dx * A.b.x + dy * A.b.y + dz * A.b.z) < A.e + h + 7; },

  /** nahe und mittlere Instanzlisten neu füllen */
  lists(cam, q, real) {
    const T = this.T, L = LOD[q], B = BUDGET[q], k = this.fixK ?? this.k, lod = U.uLod.value.set(L[0] * k, L[1] * k, L[2] * k, L[3] * k), sr = this.shadowArea(cam);
    const e = cam.position, rM = Math.max(U.uAuge0.value.w, U.uAuge1.value.w) + 8, f = this.frustum, s = this.sph, w = this.wide; w.copy(cam, false); w.fov = Math.min(150, cam.fov + 14); w.aspect = cam.aspect * 1.12; w.near = .1; w.far = rM + 60; w.updateProjectionMatrix(); this.m4.multiplyMatrices(w.projectionMatrix, cam.matrixWorldInverse.copy(cam.matrixWorld).invert()); f.setFromProjectionMatrix(this.m4);
    for (const p of this.near) p.n = p.all = 0; for (const p of this.mid) p.n = p.all = 0; const back = this.back ??= []; back.length = 0; let nN = 0, nM = 0, busy = false; const S = this.ctx.sicht, tor = !!S?.tor && S.weit(e, .5), st = this.stamp = (this.stamp ?? 0) + 1, dF = Math.min(.25, real / .45);
    const one = (i, vis) => { const h = T.h[i]; if (h <= 0) return; const dx = T.x[i] - e.x, dy = T.y[i] - e.y, dz = T.z[i] - e.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d > rM && (vis = false, d > sr)) return; if (vis) { s.center.set(T.x[i], T.y[i] + h * .5, T.z[i]); s.radius = this.um?.hat(i) ? h * 1.3 + 2 : h * .62 + 2; vis = f.intersectsSphere(s) && (!tor || S.durch(e, T.x[i], T.y[i] + h * .5, T.z[i], s.radius + .5)); }
      if (!vis) { if (this.casts(i)) back.push(i); return; }
      // Stufenwechsel läuft über die Zeit (0,45 s), so steht nie ein Baum halb durchsichtig da; neu ins Bild kommende springen sofort
      let g = T.f[i]; const on = d < (g > .5 ? lod.y : lod.x) ? 1 : 0; if (T.seen[i] !== st - 1 || this.jump) g = on; else if (g !== on) { g = on ? Math.min(1, g + dF) : Math.max(0, g - dF); busy = true; } T.f[i] = g; T.seen[i] = st;
      if (g > 0) { this.near[T.v[i]].push(T, i, g); nN++; } else if (this.casts(i)) back.push(i); if (g < 1) { this.mid[T.v[i]].push(T, i, 1 - g); nM++; } };
    const rR = Math.max(rM, sr), cx0 = Math.floor((e.x - rR - X0) / CELL), cx1 = Math.floor((e.x + rR - X0) / CELL), cz0 = Math.floor((e.z - rR - Z0) / CELL), cz1 = Math.floor((e.z + rR - Z0) / CELL);
    for (let j = Math.max(0, cz0); j <= Math.min(NZ - 1, cz1); j++) for (let i = Math.max(0, cx0); i <= Math.min(NX - 1, cx1); i++) {
      const c = j * NX + i, a = this.start[c], b = this.start[c + 1], ex = this.extra.get(c); if (a === b && !ex) continue; const mx = X0 + (i + .5) * CELL, mz = Z0 + (j + .5) * CELL, dx = Math.max(0, Math.abs(mx - e.x) - CELL / 2), dz = Math.max(0, Math.abs(mz - e.z) - CELL / 2), d = Math.hypot(dx, dz); if (d > rR) continue;
      s.center.set(mx, (a < b ? T.y[a] : e.y) + 10, mz); s.radius = 62; const vis = f.intersectsSphere(s); if (!vis && d > sr) continue; for (let t = a; t < b; t++) one(t, vis); if (ex) for (const t of ex) one(t, vis);
    }
    for (const p of this.near) p.n = p.all; for (const i of back) this.near[T.v[i]].push(T, i, 1); for (const p of this.near) p.flush(); for (const p of this.mid) { p.n = p.all; p.flush(); }
    // im dichten Wald rücken die Stufen sanft heran
    const want = Math.max(.55, Math.min(1, Math.min(Math.sqrt(B[0] / Math.max(1, nN)), Math.sqrt(B[1] / Math.max(1, nM))) * k)), step = Math.max(-.012, Math.min(.006, want - k)); this.dirty = Math.abs(step) > .002 && Math.abs(want - k) > .03; if (this.dirty) this.k = k + step; this.dirty ||= busy; this.jump = false; this.stats = { near: nN, mid: nM, k: +k.toFixed(2) };
  },

  /** Bäume in der Nähe: fn(i, d²) */
  each(x, z, r, fn) { const T = this.T; for (let j = Math.floor((z - r - Z0) / CELL); j <= Math.floor((z + r - Z0) / CELL); j++) for (let i = Math.floor((x - r - X0) / CELL); i <= Math.floor((x + r - X0) / CELL); i++) { if (i < 0 || j < 0 || i >= NX || j >= NZ) continue; const c = j * NX + i, t = (k) => { if (T.h[k] <= 0) return; const d = (T.x[k] - x) ** 2 + (T.z[k] - z) ** 2; if (d <= r * r) fn(k, d); }; for (let k = this.start[c]; k < this.start[c + 1]; k++) t(k); this.extra.get(c)?.forEach(t); } },
  info(i, dist = 0) { const T = this.T, m = this.models[T.v[i]]; return { i, x: T.x[i], y: T.y[i], z: T.z[i], h: T.h[i], r: m.col * T.sx[i], crown: m.R * T.sx[i], kind: T.kind[i], name: m.id, art: SPECIES[T.kind[i]], dist }; },
  nearestTree(x, z, r = 10) { let b = -1, m = 1e18; this.each(x, z, r, (i, d) => { if (d < m) { m = d; b = i; } }); return b < 0 ? null : this.info(b, Math.sqrt(m)); },

  /** Stämme nur nah am Spieler als Kollision */
  colliders() {
    const c = this.ctx, p = c.player?.vehicle?.pos ?? c.player?.pos; if (!p || Math.abs(p.x - this.last.x) + Math.abs(p.z - this.last.z) < 5 && !this.colDirty) return; this.last.x = p.x; this.last.z = p.z; this.colDirty = false; const T = this.T, keep = new Set();
    this.each(p.x, p.z, 60, (i) => { const m = this.models[T.v[i]]; if (!m.col || this.um.hat(i)) return; keep.add(i); if (!this.cols.has(i)) this.cols.set(i, c.world.addCollider({ type: 'circle', x: T.x[i], z: T.z[i], r: Math.max(.12, Math.min(.65, m.col * T.sx[i])), y0: T.y[i] - 1, y1: T.y[i] + T.h[i] * .85, kind: 'tree', bounce: .05, bruch: (v, hart, x, z) => this.um.bruch(i, v, hart, x, z), data: { tree: i } })); });
    for (const [i, k] of this.cols) if (!keep.has(i)) { c.world.removeCollider(k); this.cols.delete(i); }
  },

  /** mittlere Farbe von Laub oder Schnee */
  laub(i) { return this.winter ? [.6, .64, .74] : this.tex.avg[this.models[this.T.v[i]].leafLayer]; },

  /** Baum an (x,z) rütteln: Krone wackelt, Blätter rieseln, beim ersten Mal fliegen Vögel auf */
  shake(x, z, strength = 1) {
    const t = this.nearestTree(x, z, 6); if (!t) return null; const now = U.uTime.value, s = U.uShake.value; let o = 0; for (let i = 1; i < 3; i++) if (s[i].z < s[o].z) o = i; for (let i = 0; i < 3; i++) if (Math.hypot(s[i].x - t.x, s[i].y - t.z) < .3 && now - s[i].z < 3) o = i; s[o].set(t.x, t.z, now, Math.min(1.6, strength));
    this.fx.leaves(t, strength, this.laub(t.i), this.winter || t.kind === 2); const real = performance.now(); if (t.h > 5 && strength > .4 && real - (this.fled.get(t.i) ?? -1e9) > 45e3) { this.fled.set(t.i, real); this.fx.birds(t); this.ctx.audio?.play?.('birds', { pos: { x: t.x, y: t.y + t.h * .7, z: t.z }, vol: .7 }); }
    this.ctx.audio?.play?.('whoosh', { pos: { x: t.x, y: t.y + 3, z: t.z }, vol: .35, rate: .7 }); this.ctx.bus.emit('tree:shake', t); return t;
  },

  /** Zusätzliche Bäume. name = Modell (linde, ahorn, eiche, birke, esche, buche, fichte, kiefer, kiefer2, saeulenpappel, schwarzpappel, trauerweide, kopfweide, silberweide, holunder, hasel, apfel, kirsche) */
  plant(list) {
    const ids = []; for (const t of list) { if (!this.free.length) break; const i = this.free.pop(), m = t.name && MODELS.find((k) => k.id === t.name); this.set(i, t.x, t.z, t.h ?? m?.h ?? 10, t.kind ?? m?.art ?? 0, this.ctx.world, m ? t.name : undefined, t.y); const c = cellOf(t.x, t.z); if (!this.extra.has(c)) this.extra.set(c, []); this.extra.get(c).push(i); ids.push(i); } this.dynFar(); this.dirty = this.colDirty = true;
    return () => { for (const i of ids) { const l = this.extra.get(cellOf(this.T.x[i], this.T.z[i])); l?.splice(l.indexOf(i), 1); this.T.h[i] = 0; this.free.push(i); } ids.length = 0; this.dynFar(); this.dirty = this.colDirty = true; };
  },
  dynFar() { const F = this.far, l = [...this.extra.values()].flat(), o = this.dyn; if (o) { this.root.remove(o.mesh); o.g.dispose(); F.fields.splice(F.fields.indexOf(o), 1); this.dyn = null; } if (l.length) { this.dyn = F.field(l); this.dyn.dyn = true; } F.fields.forEach((f, i) => { f.id = i; }); if (this.dyn) for (const i of l) F.fieldOf[i] = this.dyn.id; },
  /** Bäume im Kreis verschwinden lassen */
  clear(x, z, r) { const T = this.T, off = []; this.each(x, z, r, (i) => off.push([i, T.h[i]])); for (const [i] of off) { T.h[i] = 0; this.far.refresh(i); } this.ground.mask(x, z, r); this.dirty = this.colDirty = true; return () => { for (const [i, h] of off) { T.h[i] = h; this.far.refresh(i); } this.ground.unmask(x, z, r); this.dirty = this.colDirty = true; }; },
};
