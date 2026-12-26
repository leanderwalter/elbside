// Kleine Pflanzen: Wiesenblumen und hohe Halme nah an der Kamera, Schilf an den Ufern, Hecken vor den Gärten. Zellen entstehen nach und nach (Zeitbudget je Bild), je Art ein Zeichenaufruf.
import * as THREE from 'three';
import { Builder } from './vegetation-models.js';
import { LAYER, rng } from './vegetation-textures.js';
import { plantMaterial, depthMaterial } from './vegetation-material.js';
import { pip } from './world.js';
import { ladeTueren, tuerNah, hausNah, einfahrten, halteNah, streckeBox } from './furniture-frei.js';
import { takt } from '../core/takt.js';

const TAU = Math.PI * 2, H2 = (i, j) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
/** weiches Rauschen 0..1 */
const vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (H2(i, j) * (1 - u) + H2(i + 1, j) * u) * (1 - v) + (H2(i, j + 1) * (1 - u) + H2(i + 1, j + 1) * u) * v; };

/** Zellen einer Pflanzenart rund um die Kamera */
class Cells {
  constructor(size, radius, geo, mat, gen, root, name) { this.s = size; this.r = radius; this.gen = gen; this.map = new Map(); this.src = geo; const g = this.g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k of ['position', 'normal', 'uv', 'aOff', 'aDat']) g.setAttribute(k, geo.attributes[k]); this.grow(512); this.mesh = new THREE.Mesh(g, mat); this.mesh.name = name; this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.receiveShadow = true; root.add(this.mesh); this.sph = new THREE.Sphere(); this.changed = true; }
  grow(cap) { this.cap = cap; this.a = new Float32Array(cap * 8); this.ib = new THREE.InstancedInterleavedBuffer(this.a, 8, 1); this.ib.setUsage(THREE.DynamicDrawUsage); this.g.dispose(); this.g.setAttribute('iPos', new THREE.InterleavedBufferAttribute(this.ib, 4, 0)); this.g.setAttribute('iPar', new THREE.InterleavedBufferAttribute(this.ib, 4, 4)); this.g._maxInstanceCount = undefined; }
  drop(x, z, r) { for (const [k, c] of this.map) if (Math.hypot(c.x - x, c.z - z) < r + this.s * .75) { this.map.delete(k); this.cx = null; } }
  /** true, solange noch Zellen fehlen */
  update(eye, y0, until, frustum, turned) {
    const { s, r } = this, ci = Math.floor(eye.x / s), cj = Math.floor(eye.z / s), high = eye.y - y0 > r; if (high) { this.mesh.visible = false; return false; }
    if (ci !== this.cx || cj !== this.cz) { this.cx = ci; this.cz = cj; const n = Math.ceil(r / s) + 1, q = this.queue = []; for (const [k, c] of this.map) if (Math.abs(c.x - eye.x) > r + s * 2 || Math.abs(c.z - eye.z) > r + s * 2) { this.map.delete(k); this.changed = true; } for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const x = (ci + i + .5) * s, z = (cj + j + .5) * s, d = Math.hypot(Math.max(0, Math.abs(x - eye.x) - s / 2), Math.max(0, Math.abs(z - eye.z) - s / 2)); if (d < r && !this.map.has((ci + i) * 65536 + cj + j)) q.push([d, ci + i, cj + j, x, z]); } q.sort((a, b) => b[0] - a[0]); }
    while (this.queue.length && performance.now() < until) { const [, i, j, x, z] = this.queue.pop(); this.map.set(i * 65536 + j, { x, z, ...this.gen(i * s, j * s, s) }); this.changed = true; }
    if (this.changed || turned) { this.changed = false; let n = 0; const S = this.sph, list = []; for (const c of this.map.values()) { if (!c.a?.length) continue; S.center.set(c.x, c.y ?? y0, c.z); S.radius = s * .75 + 4; if (!frustum.intersectsSphere(S) && Math.hypot(c.x - eye.x, c.z - eye.z) > s * 1.2) continue; list.push(c.a); n += c.a.length / 8; } if (n > this.cap) this.grow(Math.ceil(n * 1.5)); let o = 0; for (const a of list) { this.a.set(a, o); o += a.length; } this.ib.clearUpdateRanges(); if (n) { this.ib.addUpdateRange(0, o); this.ib.needsUpdate = true; } this.g.instanceCount = this.n = n; } this.mesh.visible = this.n > 0; return this.queue.length > 0;
  }
}

function crossed(n, w, layer, wind) { const b = new Builder(), r = rng(5); for (let i = 0; i < n; i++) { const a = i / n * Math.PI + r() * .3, q = .12, ox = Math.cos(a * 2 + 1) * q, oz = Math.sin(a * 2 + 1) * q; b.card([ox, .5, oz], [Math.cos(a) * w / 2, 0, Math.sin(a) * w / 2], [-Math.sin(a) * .06, .5, Math.cos(a) * .06], layer, { wind, nrm: () => [0, 1, 0], ao: (p) => p[1] < .3 ? .5 : 1.04, flip: i % 2 === 1 }); } return b.geometry(); }
/** Heckenstück: 1,5 m lang, 1 hoch, 0,7 tief, Oberkante bucklig, dazu Blattkarten gegen die Kastenkante. -> {geo, box: Zahl der Kasten-Indizes} */
function hedgePiece() {
  const b = new Builder(), r = rng(9), L = 1.56, D = .72, prof = [[-D / 2, -.12], [-D / 2 - .02, .42], [-D / 2 + .05, .9], [0, 1], [D / 2 - .05, .9], [D / 2 + .02, .42], [D / 2, -.12]], N = 3, ring = [];
  for (let k = 0; k <= N; k++) { const x = (k / N - .5) * L, row = []; let u = 0; prof.forEach(([z, y], i) => { const e = k === 0 || k === N ? 0 : 1, j = e * (r() - .5) * .07, up = y > .8, nz = i === 3 ? 0 : Math.sign(z), l = Math.hypot(nz, up ? 1 : .25); if (i) u += Math.hypot(z - prof[i - 1][0], y - prof[i - 1][1]); row.push(b.v([x, y + (up ? j : 0), z + j], [0, (up ? 1 : .25) / l, nz / l], x / 1.1 + .5, u / 1.1, [0, 0, 0], [LAYER.hedge, 0, .04, y < 0 ? .4 : y < .5 ? .72 : 1])); }); ring.push(row); }
  for (let k = 0; k < N; k++) for (let i = 0; i < prof.length - 1; i++) { const [a, c, d, e] = [ring[k][i], ring[k + 1][i], ring[k][i + 1], ring[k + 1][i + 1]]; b.i.push(a, c, d, c, e, d); }
  // Stirnseiten: eigene Ecken, damit die Blätter nicht verzerren; der Fächer schließt unten
  for (const k of [0, N]) { const x = (k / N - .5) * L, nx = k ? 1 : -1, put = (z, y, ao) => b.v([x, y, z], [nx * .93, .23, z * .75], z / 1.1 + .3, y / 1.1, [0, 0, 0], [LAYER.hedge, 0, .04, ao]), o = put(0, .45, .82), m = prof.map(([z, y]) => put(z, y, y < 0 ? .4 : y < .5 ? .72 : 1)); for (let i = 0; i < m.length; i++) { const q = m[i], w = m[(i + 1) % m.length]; b.i.push(...(k ? [q, o, w] : [q, w, o])); } }
  const box = b.i.length;
  for (let i = 0; i < 11; i++) { const x = (i / 10 - .5) * L * .92, top = i % 3 !== 0, sd = i % 2 ? 1 : -1, c = top ? [x, .9 + r() * .1, sd * D * .22] : [x, .3 + r() * .45, sd * D * .5], w = .27 + r() * .1, a = r() * TAU; b.card(c, [Math.cos(a) * w, Math.sin(a) * w * .5, .1], [-Math.sin(a) * w * .5, Math.cos(a) * w * .8, sd * .12], LAYER.linden, { bb: .75, wind: .1, nrm: () => top ? [0, 1, sd * .3] : [0, .4, sd * .9], ao: () => top ? 1.02 : .82 }); }
  return { geo: b.geometry(), box };
}

export class GroundPlants {
  constructor(ctx, root, veg) {
    this.ctx = ctx; this.veg = veg; this.masks = []; this.hot = new Map(); this.y0 = 0; this.last = -1; const w = ctx.world, q = ctx.quality;
    this._shore(w); this._plots(w); this.avoid = [...w.pois?.('pier') ?? [], ...w.pois?.('slipway') ?? []];
    const F = [[30, 42], [48, 64], [66, 84]][q], R = [[80, 110], [140, 185], [200, 260]][q];
    this.meadow = new Cells(16, F[1], crossed(3, 1.05, 0, 1), plantMaterial('small', { fade: F, schmal: .25 }), (x, z, s) => this._meadow(x, z, s), root, 'wiesenblumen');
    this.reed = new Cells(48, R[1], crossed(4, 1.35, LAYER.reed, .5), plantMaterial('small', { fade: R, frei: true }), (x, z, s) => this._reed(x, z, s), root, 'schilf');
    const h = hedgePiece(); this.hedge = new Cells(48, R[1], h.geo, plantMaterial('small', { fade: R, frei: true }), (x, z, s) => this._hedge(x, z, s), root, 'hecken');
    const hm = this.hedge, all = h.geo.index.count; hm.mesh.castShadow = q > 0; hm.mesh.customDepthMaterial = depthMaterial('small', { fade: R }); hm.mesh.onBeforeShadow = () => hm.g.setDrawRange(0, h.box); hm.mesh.onAfterShadow = () => hm.g.setDrawRange(0, all);
    this.list = [this.meadow, this.hedge, this.reed]; this.boxes = new Map(); this.pp = { x: 1e9, z: 1e9 };
    this._ortho();
    ctx.bus.on('tile:buildings', ({ tx, tz }) => { const x = -5120 + (tx + .5) * 512, z = -4096 + (tz + .5) * 512; for (const c of this.list) c.drop(x, z, 300); this.fern?.clear(); }); ctx.bus.on('world:grube', ({ g: { bb } }) => { for (const c of this.list) c.drop((bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2, Math.hypot(bb[2] - bb[0], bb[3] - bb[1]) / 2); this.fern?.clear(); this.pp.x = 1e9; }); ladeTueren().then(() => this.neu());
  }
  /** Luftbild in 8-m-Auflösung: auf trockenen Wiesen sind auch die Büschel strohig */
  async _ortho() { try { const r = await fetch(new URL('data/ortho.webp', document.baseURI)), b = await createImageBitmap(await r.blob(), { resizeWidth: 1280, resizeHeight: 960, resizeQuality: 'medium' }), c = new OffscreenCanvas(1280, 960), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0); b.close(); const d = g.getImageData(0, 0, 1280, 960).data, o = new Int8Array(1280 * 960); for (let i = 0; i < o.length; i++) o[i] = Math.max(-100, Math.min(100, (d[i * 4] / Math.max(1, d[i * 4 + 1]) - .97) * 520)); this.dry = o; for (const l of this.list) l.map.clear(), l.cx = null; } catch (e) { console.warn('[pflanzen] Luftbild', e.message); } }
  dryAt(x, z) { return this.dry ? this.dry[Math.min(959, Math.max(0, (z + 4096) / 8 | 0)) * 1280 + Math.min(1279, Math.max(0, (x + 5120) / 8 | 0))] / 100 : 0; }
  update(eye) {
    const w = this.ctx.world, f = this.ctx.time.frame; if (f % 15 === 0 || this.last < 0) this.y0 = w.height(eye.x, eye.z); const turned = this.stamp !== this.veg.stamp; this.stamp = this.veg.stamp; const first = this.last < 0; this.last = f;
    const t0 = performance.now(), ms = first ? 6 : takt.zeit(this.ctx, 'wiese', 1.4); let until = t0 + ms; for (const c of this.list) { c.update(eye, this.y0, until, this.veg.frustum, turned); if (ms) until = Math.max(until, performance.now() + .25); } takt.nimm(this.ctx, performance.now() - t0);
    if (f % 12 === 5) this._boxes();
  }
  /** alles neu pflanzen (Jahreszeit gewechselt) */
  neu() { this.fern?.clear(); for (const c of this.list) { c.map.clear(); c.cx = null; c.changed = true; } this.pp.x = 1e9; }
  mask(x, z, r) { this.masks.push([x, z, r]); this.fern?.clear(); for (const c of this.list) c.drop(x, z, r); this.pp.x = 1e9; }
  unmask(x, z, r) { const i = this.masks.findIndex((m) => m[0] === x && m[1] === z && m[2] === r); if (i >= 0) this.masks.splice(i, 1); this.fern?.clear(); for (const c of this.list) c.drop(x, z, r); this.pp.x = 1e9; }
  masked(x, z) { for (const m of this.masks) if ((x - m[0]) ** 2 + (z - m[1]) ** 2 < m[2] * m[2]) return true; return !!this.ctx.world.inGrube?.(x, z); /* im Untergeschoss wächst nichts */ }
  /** Straßenstücke rund um eine Zelle einmal einsammeln: [x0, z0, x1, z1, halbe Breite inkl. Gehweg, Kante] */
  roadsIn(x0, z0, s, pad = 8) { const l = [], h = s / 2; this.ctx.world.roads.nearest(x0 + h, z0 + h, s * .75 + pad + 8, (e) => { const p = e.p, w = e.w / 2 + (e.sw ? 2.2 : 0), m = w + pad; for (let k = 2; k < p.length; k += 2) if (Math.max(p[k - 2], p[k]) > x0 - m && Math.min(p[k - 2], p[k]) < x0 + s + m && Math.max(p[k - 1], p[k + 1]) > z0 - m && Math.min(p[k - 1], p[k + 1]) < z0 + s + m) l.push([p[k - 2], p[k - 1], p[k], p[k + 1], w, e]); return false; }); return l; }
  /** Ist (x,z) mindestens extra Meter vom Rand aller Straßen in der Liste entfernt? */
  free(list, x, z, extra, skip) { for (const [ax, az, bx, bz, w, e] of list) { if (e === skip) continue; const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), X = ax + dx * t - x, Z = az + dz * t - z, m = w + extra; if (X * X + Z * Z < m * m) return false; } return true; }

  _meadow(x0, z0, s) {
    const w = this.ctx.world, out = [], cls = (x, z) => w.classAt(x, z), road = this.roadsIn(x0, z0, s, 4), r = rng((x0 * 73856093 ^ z0 * 19349663) >>> 0);
    const N = Math.round(s * s * [.7, 1.25, 1.7][this.ctx.quality]);
    for (let i = 0; i < N; i++) {
      const x = x0 + r() * s, z = z0 + r() * s, e = r(), c = cls(x, z); if (c > 3 && c !== 10 && c !== 13) continue; let L = 0, hgt = .55, wd = .8;
      const patch = vn(x / 21, z / 21) * .62 + vn(x / 7 + 40, z / 7) * .38, kind = vn(x / 55 - 9, z / 55 + 4) + (r() - .5) * .35;
      if (c === 0) { if (patch > .55 && e < (patch - .55) * 5) L = kind < .46 ? LAYER.daisy : kind < .68 ? LAYER.poppy : LAYER.sage; else if (patch < .45 && e < (.45 - patch) * 3) { L = LAYER.grass; hgt = .5; wd = .62; } }
      else if (c === 13) { if (patch > .56 && e < (patch - .56) * 4) L = kind < .5 ? LAYER.sage : LAYER.daisy; else if (patch < .5 && e < (.5 - patch) * 4) { L = LAYER.grass; hgt = .78; wd = .8; } }
      else if (c === 10) { if (patch > .6 && e < (patch - .6) * 3.2) { L = LAYER.daisy; hgt = .34; wd = .6; } }
      else if (c === 3) { if (patch > .66 && e < .3) { L = kind < .5 ? LAYER.daisy : LAYER.poppy; hgt = .42; wd = .62; } }
      else if (c === 1) { const edge = cls(x + 5, z) !== 1 || cls(x - 5, z) !== 1 || cls(x, z + 5) !== 1 || cls(x, z - 5) !== 1 || !this.free(road, x, z, 3.5); if (edge && patch > .4 && e < .62) { L = r() < .75 ? LAYER.poppy : LAYER.grass; hgt = .6; } }
      else if (c === 2) { if (patch > .5 && e < (patch - .5) * 2.4) { L = LAYER.fern; hgt = .62; wd = .95; } else if (e > .93) { L = LAYER.grass; hgt = .45; wd = .6; } }
      if (L && this.veg.winter) { if (e > (L === LAYER.grass || L === LAYER.sage ? .3 : .08)) continue; if (L !== LAYER.sage) L = LAYER.grass; hgt *= .82; } // unter dem Schnee: nur Stroh und Verblühtes schaut heraus
      if (!L || !this.free(road, x, z, .7) || w.buildingAt(x, z) || w.waterDepth(x, z) > .02 || this.masked(x, z)) continue;
      const k = .75 + r() * .55; out.push(x, w.height(x, z) - .04, z, r() * TAU, wd * k, hgt * k, L + Math.max(-.48, Math.min(.48, (r() - .5) * .3 + this.dryAt(x, z) * .4)), r());
    }
    return { a: new Float32Array(out), y: w.height(x0 + s / 2, z0 + s / 2) };
  }

  /** Blumen und Grasbüschel in einem Quadrat [x, z, r², …], null = dort noch nicht gewachsen. Die kurzen Halme in terrain.js lassen ihnen den Platz, sonst stecken beide ineinander */
  bueschel(x0, z0, s) {
    const m = this.meadow, S = m.s, o = []; for (let i = Math.floor((x0 - .4) / S); i <= Math.floor((x0 + s + .4) / S); i++) for (let j = Math.floor((z0 - .4) / S); j <= Math.floor((z0 + s + .4) / S); j++) { const c = m.map.get(i * 65536 + j); if (!c) return null; const a = c.a; if (a) for (let k = 0; k < a.length; k += 8) if (a[k] > x0 - .4 && a[k] < x0 + s + .4 && a[k + 2] > z0 - .4 && a[k + 2] < z0 + s + .4) o.push(a[k], a[k + 2], (a[k + 4] * .42) ** 2); } if (this.kahl) for (const [x, z, r] of this.kahl) if (x > x0 - r && x < x0 + s + r && z > z0 - r && z < z0 + s + r) o.push(x, z, r * r); /* kahl = [[x, z, r]]: Pflaster eines Wahrzeichens, hier wächst kein Halm */ return o;
  }

  /** Uferlinien in 48-m-Zellen einsortieren, höchstens 12 m je Stück */
  _shore(w) {
    this.shore = new Map(); (w.water?.bodies ?? []).forEach((b) => { const p = b.o; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const L = Math.hypot(p[i] - p[j], p[i + 1] - p[j + 1]), n = Math.ceil(L / 12); if (L < .05) continue; for (let k = 0; k < n; k++) { const a = k / n, c = (k + 1) / n, x0 = p[j] + (p[i] - p[j]) * a, z0 = p[j + 1] + (p[i + 1] - p[j + 1]) * a, x1 = p[j] + (p[i] - p[j]) * c, z1 = p[j + 1] + (p[i + 1] - p[j + 1]) * c, q = Math.floor((x0 + x1) / 96) * 65536 + Math.floor((z0 + z1) / 96); if (!this.shore.has(q)) this.shore.set(q, []); this.shore.get(q).push([x0, z0, x1, z1, b]); } } });
  }
  _reed(x0, z0, s) {
    const w = this.ctx.world, out = [], r = rng((x0 * 83492791 ^ z0 * 19349663) >>> 0), segs = this.shore.get(Math.round(x0 / s) * 65536 + Math.round(z0 / s)); let y = 0; if (!segs) return { a: null }; const road = this.roadsIn(x0, z0, s, 6);
    for (const [ax, az, bx, bz, b] of segs) {
      const L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L, mx = (ax + bx) / 2, mz = (az + bz) / 2, small = b.k === 'stream', e = small ? .35 : .8; let nx = -dz, nz = dx; if (!pip(b.o, mx + nx * e, mz + nz * e)) { nx = -nx; nz = -nz; if (!pip(b.o, mx + nx * e, mz + nz * e)) continue; }
      if (!small && w.waterLevel(mx - nx * 2.5, mz - nz * 2.5) != null) continue; // Schnittkante zwischen zwei Teilflächen, kein Ufer
      const land = w.classAt(mx - nx * 2.6, mz - nz * 2.6); if (land === 4 || land === 6 || land === 7 || land === 11 || land === 12 || small && land !== 0 && land !== 1 && land !== 2 && land !== 13) continue; // Kaimauern und die Stadtbäche in der Altstadt bleiben frei
      const thr = b.k === 'river' ? .53 : small ? .56 : .44; y = b.y;
      for (let t = r() * .5; t < L; t += .34 + r() * .4) {
        const px = ax + dx * t, pz = az + dz * t, n = vn(px / 17, pz / 17) * .7 + vn(px / 5, pz / 5) * .3; if (n < thr || r() > (n - thr) * 9) continue; const o = small ? (r() - .6) * .8 : -.5 + Math.pow(r(), .8) * Math.min(2.6, .9 + (n - thr) * 12), x = px + nx * o, z = pz + nz * o, g = w.height(x, z); if (b.y - g > .95 || g - b.y > .8 || !this.free(road, x, z, 3) || this.masked(x, z) || this.avoid.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 260)) continue;
        out.push(x, Math.max(g, b.y - .4) - .06, z, r() * TAU, .8 + r() * .5, (small ? 1.15 : 1.75) + r() * .8 + (n - thr) * 1.6, (r() - .5) * .8, r());
      }
    }
    return { a: new Float32Array(out), y };
  }

  /** Grundstücke an Wohnstraßen: Stücke von 9 bis 18 m, je Seite; welche Hecke tragen, entscheidet ein fester Zufall */
  _plots(w) {
    this.plots = new Map(); for (const e of w.roads?.edges ?? []) { if (e.c < 1 || e.c > 4 || e.br || e.tu || e.len < 16) continue; for (const side of [-1, 1]) { const sw = e.sw === 3 || e.sw === (side > 0 ? 1 : 2), off = e.w / 2 + (sw ? 2.45 : 1.15) + .5; let s = 7 + H2(e.i, side) * 4; for (let k = 0; s < e.len - 9; k++) { const L = 9 + H2(e.i * 31 + k, side + 5) * 9, on = H2(e.i * 17 + k, side + 9) < .46, gap = 2.6 + H2(e.i + k, 77) * 2; if (on) { const m = w.roads.at(e, Math.min(e.len, s + L / 2)), x = m.x + Math.cos(m.heading) * off * side, z = m.z - Math.sin(m.heading) * off * side; if (w.classAt(x, z) === 3) { const q = Math.floor(x / 48) * 65536 + Math.floor(z / 48); if (!this.plots.has(q)) this.plots.set(q, []); this.plots.get(q).push({ e, side, off, s, L: Math.min(L - gap, e.len - 8 - s), h: .95 + H2(k, e.i) * 1.0, t: H2(k + 3, e.i) - .5 }); } } s += L; } } }
  }
  _hedge(x0, z0, s) {
    const w = this.ctx.world, out = [], runs = [], plots = this.plots.get(Math.round(x0 / s) * 65536 + Math.round(z0 / s)); if (!plots) return { a: null }; const y = w.height(x0 + s / 2, z0 + s / 2), road = this.roadsIn(x0 - 12, z0 - 12, s + 24, 4), halte = halteNah(w, x0 + s / 2, z0 + s / 2, s / 2 + 18);
    for (const p of plots) {
      const ein = einfahrten(w, p); let run = null; for (let d = .75; d < p.L; d += 1.5) {
        const m = w.roads.at(p.e, p.s + d), rx = Math.cos(m.heading) * p.side, rz = -Math.sin(m.heading) * p.side, x = m.x + rx * p.off, z = m.z + rz * p.off;
        const bad = w.classAt(x, z) !== 3 || ein.some(([a, b]) => p.s + d + .75 > a && p.s + d - .75 < b) || !this.free(road, x, z, .9, p.e) || this.masked(x, z) || w.waterLevel(x, z) != null || halte.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < 64) || this._versperrt(x, z, m.heading + Math.PI / 2, rx, rz, Math.min(p.s + d, p.e.len - p.s - d) < 26); if (bad) { run = null; continue; }
        const g = w.height(x, z), th = m.heading + Math.PI / 2; // lokale x-Achse entlang der Straße
        out.push(x, g - .05, z, th, 1, p.h, p.t * .9, H2(Math.round(x * 9), Math.round(z * 9))); if (run && run.n < 5) { run.x1 = x; run.z1 = z; run.n++; run.y1 = Math.max(run.y1, g + p.h); } else runs.push(run = { k: out.length / 8 - 1, x0: x, z0: z, x1: x, z1: z, n: 1, y0: g - 1, y1: g + p.h, th });
      }
    }
    return { a: new Float32Array(out), y, runs };
  }
  /** Stünde hier ein Heckenstück (1,5 × 0,7 m) in einem Haus, vor einer Haustür oder auf dem Gehweg? (rx, rz) zeigt von der Straße weg, ecke: nah an einer Kreuzung, wo der Gehweg um die Ecke schwingt. Wege und fremde Straßen prüft free() */
  _versperrt(x, z, th, rx, rz, ecke) {
    const w = this.ctx.world, R = this.ctx.roads; if (tuerNah(x, z, 1.2, th, 1.5, .7) || hausNah(w, x, z, th, 1.5, .7, .3)) return true;
    for (const u of ecke ? [-.75, .75] : [0]) if (R?.height?.(x - rx * .36 - rz * u, z - rz * .36 + rx * u) > 0) return true; return false;
  }
  /** Ragt eine Hecke in das Rechteck (Drehung h, b quer, l längs)? Gilt auch, wo noch keine gewachsen ist */
  heckeNah(x, z, h, b, l) {
    const S = this.hedge.s, R = Math.hypot(b, l) / 2 + 13, C = Math.cos(h), N = Math.sin(h), f = this.fern ??= new Map(); if (f.size > 60) f.clear();
    for (let i = Math.floor((x - R) / S); i <= Math.floor((x + R) / S); i++) for (let j = Math.floor((z - R) / S); j <= Math.floor((z + R) / S); j++) {
      const k = i * 65536 + j; let c = this.hedge.map.get(k) ?? f.get(k); if (!c) f.set(k, c = this._hedge(i * S, j * S, S)); for (const r of c.runs ?? []) { const L = Math.hypot(r.x1 - r.x0, r.z1 - r.z0), ux = L > .1 ? (r.x1 - r.x0) / L : Math.cos(r.th), uz = L > .1 ? (r.z1 - r.z0) / L : -Math.sin(r.th), ax = r.x0 - ux * .75 - x, az = r.z0 - uz * .75 - z, bx = r.x1 + ux * .75 - x, bz = r.z1 + uz * .75 - z; if (streckeBox(C * ax - N * az, N * ax + C * az, C * bx - N * bz, N * bx + C * bz, b / 2, l / 2) < .35) return true; }
    } return false;
  }
  /** Hecken nah am Spieler sind fest */
  _boxes() {
    const c = this.ctx, p = c.player?.vehicle?.pos ?? c.player?.pos; if (!p || Math.abs(p.x - this.pp.x) + Math.abs(p.z - this.pp.z) < 6 && this.hedge.map.size === this.nMap) return; this.pp.x = p.x; this.pp.z = p.z; this.nMap = this.hedge.map.size; const keep = new Set();
    for (const q of this.hedge.map.values()) { if (!q.runs?.length || Math.abs(q.x - p.x) > 90 || Math.abs(q.z - p.z) > 90) continue; for (const r of q.runs) { if (Math.hypot((r.x0 + r.x1) / 2 - p.x, (r.z0 + r.z1) / 2 - p.z) > 60) continue; keep.add(r); if (!this.boxes.has(r)) this.boxes.set(r, this._kaesten(r, q.a)); } }
    for (const [r, k] of this.boxes) if (!keep.has(r)) { for (const b of k) c.world.removeCollider(b); this.boxes.delete(r); }
  }
  /** Körper eines Heckenstücks, Lücken durch niedergefahrene Teile bleiben offen */
  _kaesten(r, a) {
    const o = []; for (let i = 0; i < r.n; i++) { if (r.platt?.has(i)) continue; let j = i; while (j + 1 < r.n && !r.platt?.has(j + 1)) j++; const A = (r.k + i) * 8, B = (r.k + j) * 8, x0 = a[A], z0 = a[A + 2], x1 = a[B], z1 = a[B + 2], L = Math.hypot(x1 - x0, z1 - z0); o.push(this.ctx.world.addCollider({ type: 'box', x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: L + 1.5, d: .7, rot: L > .1 ? Math.atan2(-(z1 - z0), x1 - x0) : a[A + 3], y0: r.y0, y1: r.y1, kind: 'hedge', bounce: .03, bruch: (v, hart, x, z) => this._durch(r, a, v, hart, x, z) })); i = j; }
    return o;
  }
  /** Fahrzeug v fährt mit hart m/s in die Hecke: Die Stücke vor ihm liegen platt (bis die Zelle weit weg neu wächst), es wird gebremst. Rückgabe: Resttempo in Stoßrichtung, null = hält stand */
  _durch(r, a, v, hart, x, z) {
    const { ctx, veg } = this, m = v.mass ?? 1200, zwei = m < 400; if (m < 90 || hart < (zwei ? 4.5 : 2.5)) return null; const V = v.vel, t = Math.hypot(V.x, V.z) || 1, W = (v.dims?.w ?? 1.8) / 2 + .75, L = [];
    for (let i = 0; i < r.n; i++) { if (r.platt?.has(i)) continue; const o = (r.k + i) * 8, d = Math.hypot(a[o] - x, a[o + 2] - z), quer = Math.abs((a[o] - v.pos.x) * -V.z + (a[o + 2] - v.pos.z) * V.x) / t; L.push([d + (quer > W ? 2 : 0), i]); } L.sort((p, q) => p[0] - q[0]); if (!L.length) return null;
    r.platt ??= new Set(); let n = 0; for (const [d, i] of L) { if (n && d > 1.9 || n > 3) break; r.platt.add(i); const o = (r.k + i) * 8, h = a[o + 5]; a[o + 5] = h * (.14 + Math.random() * .1); a[o + 4] *= 1.12; a[o + 3] += (Math.random() - .5) * .3; if (n++ < 2) veg.fx.leaves({ x: a[o], y: a[o + 1], z: a[o + 2], h: h * 1.6, crown: 1.1 }, .7, veg.winter ? [.6, .64, .74] : veg.tex.avg[LAYER.hedge], veg.winter); }
    for (const b of this.boxes.get(r) ?? []) ctx.world.removeCollider(b); this.boxes.set(r, this._kaesten(r, a)); this.hedge.changed = true;
    const p = { x, y: r.y1 - .4, z }; ctx.audio?.play?.('whoosh', { pos: p, vol: .8, rate: .75 }); ctx.audio?.play?.('wood', { pos: p, vol: .45, rate: 1.4 }); ctx.bus.emit('hedge:durch', { x, z, v }); return hart * (zwei ? .55 : Math.max(.6, .84 - 90 / m));
  }
}
