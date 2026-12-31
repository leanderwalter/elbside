// Häuser: ~40 000 Gebäude, kachelweise im Worker gebaut. Nah (512-m-Kachel): Wände, Dächer mit Überstand, Balkone; dazu Kleinteile (256 m, bis ~300 m) und Schilder.
// Fern (1024-m-Block): nur Wände und Dächer. Ein Block ist entweder ganz nah oder ganz fern, damit nichts doppelt steht.
import { X0, Z0, TILE, NTX, NTZ } from '../core/geo.js';
import { takt } from '../core/takt.js';
import { U, materials, mesh } from './buildings-shader.js';
import { signJob } from './buildings-signs.js';
import { fest, stueckeln } from '../gfx/sicht.js';
import { HANDY } from '../core/handy.js';

const BL = TILE * 2, NBX = Math.ceil(NTX / 2), NBZ = Math.ceil(NTZ / 2), NEAR = [430, 620, 900], DET = [200, 290, 420], SIGN = [120, 170, 230], FAR = [3600, 6000, 9000];
const bd = (x, z, x0, z0, s) => Math.hypot(Math.max(x0 - x, 0, x - x0 - s), Math.max(z0 - z, 0, z - z0 - s));

export default {
  id: 'buildings',
  /** near/far: geladene Kacheln/Blöcke, queue: offene Aufträge, tris/verts: geladene Geometrie, ms: mittlere Bauzeit im Worker */
  stats: { near: 0, far: 0, queue: 0, tris: 0, verts: 0, houses: 0, ms: 0, jobs: 0 },
  /** Der Worker baut die ersten Kacheln schon, während Himmel und Gelände entstehen */
  vorab(ctx) { return this.frueh ??= this._frueh(ctx); },
  async _frueh(ctx) {
    this.ctx = ctx; this.blocks = []; for (let j = 0; j < NBZ; j++) for (let i = 0; i < NBX; i++) this.blocks.push({ i, j, x: X0 + i * BL, z: Z0 + j * BL, far: null, near: [], want: false, wf: false, d: 0 });
    this.tiles = new Map(); this.inbox = []; this.jobs = []; this.busy = new Map(); this.hidden = new Set(); this.doors = new Map(); this.need = new Map(); this.c = new ctx.THREE.Vector3(); this.wet = this.snow = 0;
    this.worker = new Worker(new URL('./worker-buildings.js', import.meta.url), { type: 'module' });
    this.worker.onmessage = ({ data: m }) => this._msg(m); this.worker.onerror = (e) => console.error('[häuser] Worker', e.message ?? e);
    const base = new URL('data/', document.baseURI).href, [ix] = await Promise.all([fetch(base + 'buildings/index.json').then((r) => r.ok ? r.json() : null).catch(() => null), ctx.nach?.('world')]);
    // freistehende Mauern und offene Dächer (Tankstellen, Unterstände); die am Hauptbahnhof baut das Wahrzeichen
    const walls = (ix?.mauern ?? []).filter((q) => q.p && q.h > .3), canopies = (ix?.daecher ?? []).filter((q) => q.p && !(q.p[0] > 1130 && q.p[0] < 1330 && q.p[1] > -260 && q.p[1] < -60));
    this.worker.postMessage({ t: 'init', base, poi: ctx.world.poi ?? [], walls, canopies }); const q = ctx.query; this._plan(+(q?.get('x') ?? 0), +(q?.get('z') ?? 0)); this._ask(); return { walls, canopies };
  },
  async init(ctx) {
    const { walls, canopies } = await this.vorab(ctx), { THREE } = ctx, w = ctx.world; this.group = new THREE.Group(); this.group.name = 'buildings'; ctx.scene.add(this.group); this.mats = materials();
    for (const q of walls) { let a = 1e9, b = -1e9; for (let i = 0; i < q.p.length; i += 2) { const y = w.height(q.p[i], q.p[i + 1]); a = Math.min(a, y); b = Math.max(b, y); } w.addCollider({ type: 'poly', pts: q.p, y0: a - 1, y1: b + q.h, kind: 'wall' }); }
    for (const q of canopies) w.addCollider({ type: 'poly', pts: q.p, y0: q.h - .32, y1: q.h, walkable: true, kind: 'roof' });
    ctx.bus.on('player:teleport', () => { this.next = 0; });
    const q = ctx.query, x = +(q?.get('x') ?? 0), z = +(q?.get('z') ?? 0);
    // Die Häuser rund um den Start kommen nebenher aus dem Worker, während der Rest aufbaut. Das Ladebild wartet darauf (startet, main.js)
    (async () => { while (!ctx.booted) { await new Promise((r) => setTimeout(r, 15)); this._take(4); this._ask(); if (this._nahDa()) break; } this._show(x, 20, z); })().catch((e) => console.error('[häuser]', e));
  },
  _nahDa() { return this.blocks.every((b) => !b.want || b.d >= 10 || this._ready(b)); },
  /** fehlen rund um die Kamera noch Häuser oder Ladenschilder? */
  get startet() { return !!this.mats && !this.ctx.booted && (!this._nahDa() || (this.sq ?? []).some(([t]) => bd(this.px, this.pz, X0 + t.tx * TILE, Z0 + t.tz * TILE, TILE) < 150)); },
  /** Haus aus- oder einblenden (Nummer i aus den Gebäudedaten), z. B. wenn ein Wahrzeichen es ersetzt */
  setHidden(i, v = true) { if (v === this.hidden.has(i)) return; if (v) this.hidden.add(i); else this.hidden.delete(i); (this.hq ??= []).push([i, v]); },
  /** Haustür eines geladenen nahen Hauses: {x, y, z, heading (Blick nach außen)} | null */
  door(i) { return this.doors.get(i) ?? null; },

  _H(tx, tz, n) { // Höhenausschnitt für den Worker (cm, 4-m-Raster, 8 m Rand)
    const w = this.ctx.world, W = 2561, HH = 1921, m = n * TILE / 4 + 5, i0 = tx * TILE / 4 - 2, j0 = tz * TILE / 4 - 2, d = new Int16Array(m * m); for (let j = 0; j < m; j++) { const r = Math.min(HH - 1, Math.max(0, j + j0)) * W; if (i0 >= 0 && i0 + m <= W) d.set(w.h.subarray(r + i0, r + i0 + m), j * m); else for (let i = 0; i < m; i++) d[j * m + i] = w.h[r + Math.min(W - 1, Math.max(0, i + i0))]; }
    return { d, n: m, m, x0: X0 + i0 * 4, z0: Z0 + j0 * 4 };
  },
  _key: (t, a, b) => t + a + '_' + b,
  _tilesOf(b) { const r = []; for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) if (b.i * 2 + i < NTX && b.j * 2 + j < NTZ) r.push([b.i * 2 + i, b.j * 2 + j]); return r; },
  /** Grafikprogramme der nahen Fassung fertig? Bis dahin bleibt die ferne stehen */
  _stehen(b) { const P = this.ctx.programme; return !P || this._tilesOf(b).every(([x, z]) => P.steht(this.tiles.get(this._key('n', x, z))?.teile?.[0])); },
  _ready(b) { return this._tilesOf(b).every(([x, z]) => this.tiles.has(this._key('n', x, z))); },

  /** Bedarf und Reihenfolge festlegen */
  _plan(x, z) {
    const q = this.ctx.quality, R = NEAR[q], F = FAR[q]; this.jobs = [];
    for (const b of this.blocks) { b.d = bd(x, z, b.x, b.z, BL); b.want = b.d < R + (b.want ? 130 : 0); b.wf = b.d < F;
      if (b.want) for (const [tx, tz] of this._tilesOf(b)) { const k = this._key('n', tx, tz), t = this.tiles.get(k), p = bd(x, z, X0 + tx * TILE, Z0 + tz * TILE, TILE), det = p < DET[q] + 130; if (!t || t.dirty || det && !t.full) this.jobs.push({ t: 'near', tx, tz, k, p: t && !t.dirty ? p * .6 : p, det }); }
      if (b.wf && (!b.far || b.far.dirty)) this.jobs.push({ t: 'far', tx: b.i * 2, tz: b.j * 2, k: this._key('f', b.i, b.j), p: b.d + (b.want ? 700 : 350) });
      if (b.d > R + 520) for (const [tx, tz] of this._tilesOf(b)) this._drop(this._key('n', tx, tz)); }
    this.jobs.sort((a, b) => a.p - b.p); this.px = x; this.pz = z;
  },
  _ask() { while (this.busy.size < (this.ctx.booted || HANDY ? 2 : 6) && this.jobs.length) { const j = this.jobs.shift(); if (this.busy.has(j.k)) continue; const H = this._H(j.tx, j.tz, j.t === 'far' ? 2 : 1); this.busy.set(j.k, 1); this.worker.postMessage({ t: j.t, tx: j.tx, tz: j.tz, det: j.det, H }, [H.d.buffer]); } this.stats.queue = this.jobs.length + this.busy.size; },
  _msg(m) {
    if (m.t === 'near' || m.t === 'far') this.inbox.push(m); else if (m.t === 'err') console.warn('[häuser] Haus', m.i, m.m); else if (m.t === 'fail') { console.warn('[häuser]', m.m); this.busy.delete(m.kind === 'near' ? this._key('n', m.tx, m.tz) : this._key('f', m.tx / 2, m.tz / 2)); }
    else if (m.t === 'dirty') { for (const [tx, tz] of m.tiles) { const k = this._key('n', tx, tz), t = this.tiles.get(k), b = this.blocks[(tz >> 1) * NBX + (tx >> 1)]; this.need.set(k, m.hv).set(this._key('f', b.i, b.j), m.hv); if (t) t.dirty = true; if (b.far) b.far.dirty = true; } this.next = 0; }
  },
  /** fertige Kacheln übernehmen, höchstens n je Bild */
  _take(n) {
    while (n-- > 0 && this.inbox.length) { const m = this.inbox.shift(), s = this.stats, near = m.t === 'near'; s.jobs++; s.ms += (m.ms - s.ms) / s.jobs;
      if (near) { const k = this._key('n', m.tx, m.tz); this.busy.delete(k); this._drop(k); const t = { tx: m.tx, tz: m.tz, base: m.base && this._mesh(m.base, this.mats.near), det: (m.det ?? []).filter(Boolean).map((g) => this._mesh(g, this.mats.detail)), sign: null, full: m.full, dirty: m.hv < (this.need.get(k) ?? 0), count: m.count, doors: m.doors }; this.ctx.programme?.ding(t.teile = [t.base, ...t.det].filter(Boolean), () => { this.vis = true; }); for (let i = 0; i < m.doors.length; i += 5) this.doors.set(m.doors[i], { x: m.doors[i + 1], y: m.doors[i + 2], z: m.doors[i + 3], heading: m.doors[i + 4] }); this.tiles.set(k, t);
        if (m.signs.length) (this.sq ??= []).push([t, signJob(m.signs, this.ctx.world.poi, (o) => { if (t.gone) { this._free(o); return; } t.sign = o; o.visible = false; this.group.add(o); })]); }
      else { const b = this.blocks[m.tz / 2 * NBX + m.tx / 2]; this.busy.delete(this._key('f', b.i, b.j)); if (b.far?.mesh) this._free(b.far.mesh); b.far = { mesh: m.base && this._mesh(m.base, this.mats.far), count: m.count, dirty: m.hv < (this.need.get(this._key('f', b.i, b.j)) ?? 0) }; } }
  },
  _mesh(g, mat) { const m = mesh(g, mat); m.receiveShadow = true; m.castShadow = mat !== this.mats.far; fest(m); stueckeln(m, g.st); m.visible = false; this.group.add(m); this.stats.tris += m.tris; this.stats.verts += m.verts; return m; },
  _free(m) { m.removeFromParent(); m.geometry.dispose(); if (m.material.map) { m.material.map.dispose(); m.material.dispose(); } if (m.tris) { this.stats.tris -= m.tris; this.stats.verts -= m.verts; } },
  _drop(k) { const t = this.tiles.get(k); if (!t) return; this.tiles.delete(k); t.gone = true; for (let i = 0; i < t.doors.length; i += 5) this.doors.delete(t.doors[i]); if (t.base) this._free(t.base); for (const d of t.det) this._free(d); if (t.sign) this._free(t.sign); },

  /** Sichtbarkeit nach Entfernung */
  _show(x, y, z) {
    const q = this.ctx.quality, up = Math.max(0, y - 40), D = DET[q]; let nn = 0, nf = 0, h = 0; U.uFade.value.set(D * .84, D);
    for (const b of this.blocks) { const nr = b.want && (this._ready(b) && (!b.far || this._stehen(b)) || !b.far) && up < 900; if (b.far) { nf++; h += b.far.count; if (b.far.mesh) b.far.mesh.visible = b.wf && !nr; }
      for (const [tx, tz] of this._tilesOf(b)) { const t = this.tiles.get(this._key('n', tx, tz)); if (!t) continue; nn++; if (t.base) t.base.visible = nr;
        for (const d of t.det) { const s = d.geometry.boundingSphere, r = 1 / 100, X = d.position.x + s.center.x * r, Z = d.position.z + s.center.z * r, e = Math.hypot(Math.max(0, Math.abs(X - x) - 128), Math.max(0, Math.abs(Z - z) - 128), up); d.visible = nr && e < D; d.castShadow = e < 90; }
        if (t.sign) { const s = t.sign.geometry.boundingSphere; t.sign.visible = nr && Math.hypot(t.sign.position.x + s.center.x - x, t.sign.position.z + s.center.z - z, up) - s.radius < SIGN[q]; } } }
    this.stats.near = nn; this.stats.far = nf; this.stats.houses = h;
  },
  frame(real) {
    const { ctx } = this, c = this.c.setFromMatrixPosition(ctx.camera.matrixWorld), now = performance.now();
    if (this.hq) { this.worker.postMessage({ t: 'hide', list: this.hq }); this.hq = null; }
    if (!(now < this.next)) { this.next = now + 250; this._plan(c.x, c.z); this.vis = true; }
    const post = this.inbox[0], kb = post ? post.kb ??= takt.gross(post) : 0; if (!ctx.booted) { const t0 = performance.now(); while (performance.now() - t0 < 12) { if (this.inbox.length) this._take(1); else if (this.sq?.length) { if (this.sq[0][0].gone || this.sq[0][1]()) this.sq.shift(); } else break; this.vis = true; } } // hinter dem Ladebild zügig
    else if (post ? takt.darf(ctx, 'haeuser', 1, kb) : this.sq?.length && takt.darf(ctx, 'haeuser', 1.5)) { const t0 = performance.now(); if (post) { this._take(1); this.vis = true; } else if (this.sq[0][0].gone || this.sq[0][1]()) { this.sq.shift(); this.vis = true; } takt.nimm(ctx, performance.now() - t0, kb); }
    this._ask(); if (this.vis) { this.vis = false; this._show(c.x, c.y - ctx.world.height(c.x, c.z), c.z); }
    this._light(real);
  },
  /** Licht und Wetter in den Shader */
  _light(dt) {
    const { sky, scene } = this.ctx, h = sky.hour ?? 14, n = sky.night ?? 0, step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }; U.uNight.value = n;
    const eve = h > 12 ? 1 - step(21.3, 24.2, h) : step(5, 6.6, h) * .75 + (1 - step(0, 1.5, h)) * .04; U.uLit.value = .05 + .42 * eve; U.uShop.value = h > 12 ? 1 - step(21.8, 22.6, h) * .85 : .15 + .85 * step(6, 7.5, h);
    const f = scene.fog?.color, su = sky.uniforms; if (su?.skyColor) { U.uHor.value.copy(su.horizonColor.value); U.uZen.value.copy(su.skyColor.value); } else if (f) { U.uHor.value.copy(f); const l = Math.max(f.r, f.g, f.b, .02); U.uZen.value.setRGB(f.r * .48, f.g * .62, Math.min(f.b * .92, l)); } U.uAmb.value = 1;
    const w = sky.weather, k = Math.min(1, dt * .4); this.wet += ((w === 'rain' || w === 'storm' ? 1 : 0) - this.wet) * k; this.snow += ((w === 'snow' ? 1 : 0) - this.snow) * k * .5; U.uWet.value = this.wet; U.uSnow.value = this.snow; // nur ohne gfx/welt.js wirksam
    for (const t of this.tiles.values()) if (t.sign) t.sign.material.emissiveIntensity = n * .55 * U.uShop.value;
  },
};
