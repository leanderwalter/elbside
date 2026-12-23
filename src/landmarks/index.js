// Lader für alle Wahrzeichen dieses Ordners (außer index.js und lib-*.js).
//
// Ein Wahrzeichen: export default { id, x, z, radius, build(ctx) -> { object3d, colliders?, update?(dt, ctx, abstand), far?, lod?, maxDist? } }  (build darf auch async sein)
//   object3d    in Weltkoordinaten. Schatten: wo castShadow/receiveShadow nicht gesetzt ist, setzt der Lader sie (nicht bei Glas und glow).
//   colliders   fertige Körper (von world.addCollider) oder nur die Beschreibungen, die trägt der Lader dann ein.
//   update      läuft nur, solange die Nahfassung zu sehen ist.
//   far         eigene Fern-Fassung (Object3D). Ohne Angabe baut der Lader selbst eine: alles auf ein ~1-m-Raster vereinfacht, ein Zeichenaufruf. lod: false = keine.
//   lodDist     ab hier Fern-Fassung (Standard 900 m, kleine früher), maxDist = ab hier unsichtbar (Standard je nach Höhe).
// Je Mesh in userData: maxDist (m; Kleinteile früher weglassen), far: false (nie in die Fern-Fassung), flood 0..1 (leuchtet nachts in der Fern-Fassung).
// Am Material in userData.flut { r, g, b, y0, y1, top }: Strahlerfarbe (mal Stärke) und Abfall mit der Höhe, ersetzt flood in der Fern-Fassung.
//
// ctx.landmarks: byId[id] -> Eintrag { id, spec, x, z, radius, built, object3d, result }, list, whenBuilt(id) -> Promise<Eintrag>, buildNow(id), nearest(x,z), night (gemeinsame Uniform {value}).
import * as THREE from 'three';

const files = import.meta.glob(['./*.js', '!./index.js', '!./lib-*.js']);
const v = new THREE.Vector3(), w = new THREE.Vector3(), box = new THREE.Box3();
let farMat = null;

export default {
  id: 'landmarks',
  list: [], byId: {}, night: { value: 0 },

  init(ctx) {
    this.ctx = ctx; this.queue = []; this.wait = new Map(); this.lodQueue = []; this.busy = null;
    const only = ctx.query.get('landmark')?.split(','); // ?landmark=schlosskirche: nur dieses bauen (Test)
    const jobs = Object.entries(files).map(async ([path, load]) => {
      const file = path.slice(2, -3); if (only && !only.includes(file)) return;
      try { const m = (await load()).default; for (const s of [m].flat()) if (s?.build) this._add(s, file); }
      catch (e) { console.error(`[wahrzeichen] ${file} lädt nicht`, e); }
    });
    this.loaded = Promise.all(jobs);
  },
  _add(spec, file) {
    const e = { id: spec.id ?? file, spec, x: spec.x ?? 0, z: spec.z ?? 0, radius: spec.radius ?? 30, built: false, object3d: null, far: null, result: null, state: -1 };
    if (this.byId[e.id]) console.warn('[wahrzeichen] doppelte id', e.id);
    this.byId[e.id] = e; this.list.push(e); this.queue.push(e); return e;
  },
  /** Promise auf den gebauten Eintrag (zieht den Bau vor) */
  whenBuilt(id) { const e = this.byId[id]; if (e?.built) return Promise.resolve(e); if (e) e.prio = true; return new Promise((r) => { if (!this.wait.has(id)) this.wait.set(id, []); this.wait.get(id).push(r); }); },
  buildNow(id) { const e = this.byId[id]; if (e && !e.built && !e.started) this._build(e); return e; },
  nearest(x, z, max = 1e9) { let b = null, m = max; for (const e of this.list) { const d = Math.hypot(e.x - x, e.z - z) - e.radius; if (d < m) { m = d; b = e; } } return b; },

  _build(e) {
    e.started = true; const i = this.queue.indexOf(e); if (i >= 0) this.queue.splice(i, 1);
    const a = performance.now(), fail = (err) => { e.failed = true; console.error(`[wahrzeichen] ${e.id}`, err); };
    try { const r = e.spec.build(this.ctx); if (r?.then) { this.busy = e; r.then((q) => { try { this._done(e, q, a); } catch (err) { fail(err); } }, fail).finally(() => { this.busy = null; }); } else this._done(e, r, a); } catch (err) { fail(err); }
  },
  _done(e, r, a) {
    if (r?.isObject3D) r = { object3d: r }; if (!r?.object3d) throw new Error('build() liefert kein object3d');
    const o = r.object3d; e.result = r; e.object3d = o; o.name ||= e.id; let n = 0, calls = 0;
    o.traverse((m) => { if (!m.isMesh) return; const M = Array.isArray(m.material) ? m.material[0] : m.material, solid = !(M.transparent || M.emissiveIntensity > 0 && M.emissive?.getHex?.() > 0x808080); if (!m.castShadow && !m.receiveShadow && !m.userData.noShadow) { m.castShadow = solid; m.receiveShadow = solid; } const g = m.geometry; n += (g.index?.count ?? g.attributes.position?.count ?? 0) / 3 * (m.isInstancedMesh ? m.count : 1); calls += Array.isArray(m.material) ? g.groups.length : 1; if (m.userData.maxDist) (e.small ??= []).push(m); });
    for (const c of r.colliders ?? []) if (c && !c.cells) this.ctx.world.addCollider(c);
    this.ctx.scene.add(o); o.updateMatrixWorld(true); box.setFromObject(o); e.top = box.max.y; e.size = box.getSize(new THREE.Vector3());
    const big = Math.max(e.size.y, e.size.x * .5, e.size.z * .5);
    e.lodDist = r.lodDist ?? Math.min(900, Math.max(180, big * 22)); e.maxDist = r.maxDist ?? Math.max(900, big * 260);
    if (r.far) { e.far = r.far; e.far.visible = false; this.ctx.scene.add(e.far); } else if (r.lod !== false && n > 400) this.lodQueue.push(e);
    e.tris = Math.round(n); e.calls = calls; e.built = true; e.ms = Math.round(performance.now() - a); this._show(e);
    for (const f of this.wait.get(e.id) ?? []) f(e); this.wait.delete(e.id); this.ctx.bus.emit('landmark:built', { id: e.id });
  },

  /** Abstand Kamera-Wahrzeichen (m, ohne Radius) */
  _dist(e) { const c = this.ctx.camera.position; return Math.max(0, Math.hypot(e.x - c.x, e.z - c.z) - e.radius); },
  _show(e) {
    const d = e.d = this._dist(e), k = e.state === 0 ? 1.04 : 1, s = d > e.maxDist * (e.state === 2 ? 1 : 1.03) ? 2 : e.far && d > e.lodDist * k ? 1 : 0;
    if (s !== e.state) { e.state = s; e.object3d.visible = s === 0; if (e.far) e.far.visible = s === 1; }
    if (s === 0 && e.small) for (const m of e.small) m.visible = d < m.userData.maxDist;
  },

  frame() {
    const { ctx } = this, p = ctx.player?.pos, c = ctx.camera.position; this.night.value = ctx.sky?.night ?? 0;
    // Bauen: das Nächste zuerst. Vor dem Start und in unmittelbarer Nähe sofort, sonst in Ruhepausen.
    if (this.queue.length && !this.busy) {
      let b = null, m = 1e9; for (const e of this.queue) { const d = e.prio ? -1 : Math.min(p ? Math.hypot(e.x - p.x, e.z - p.z) : 1e9, Math.hypot(e.x - c.x, e.z - c.z)) - e.radius; if (d < m) { m = d; b = e; } }
      if (m < 120 || !ctx.booted || ctx.query.has('test')) this._build(b);
      else if (!this.idle) { this.idle = true; const go = () => { this.idle = false; if (!b.started && !this.busy) this._build(b); }; window.requestIdleCallback ? requestIdleCallback(go, { timeout: 900 }) : setTimeout(go, 60); }
    } else if (this.lodQueue.length && ctx.time.frame % 4 === 0) { const e = this.lodQueue.shift(); try { e.far = simplify(e.object3d, this.night); if (e.far) { e.far.visible = false; ctx.scene.add(e.far); e.state = -1; } } catch (err) { console.warn(`[wahrzeichen] Fern-Fassung ${e.id}`, err); } }
    if (ctx.time.frame % 6 === 0) for (const e of this.list) if (e.built) this._show(e);
  },
  update(dt, ctx) { for (const e of this.list) if (e.built && e.state === 0 && e.result.update) try { e.result.update(dt, ctx, e.d ?? 0); } catch (err) { if ((e.err = (e.err ?? 0) + 1) < 3) console.error(`[wahrzeichen] ${e.id}.update`, err); if (e.err > 100) e.result.update = null; } },
};

// --- Fern-Fassung: Eckpunkte auf ein Raster ziehen, entartete und doppelte Dreiecke fallen weg, Farbe je Ecke aus Material und Textur ---
const maps = new WeakMap();
/** 64 x 64 verkleinerte Fassung einer Textur (linear), null wenn nicht lesbar */
function klein(tex) {
  if (maps.has(tex)) return maps.get(tex); let r = null; const img = tex.image, N = 64;
  try { if (img && (img.width || img.videoWidth)) { const k = new OffscreenCanvas(N, N), g = k.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, N, N); const d = g.getImageData(0, 0, N, N).data, c = new THREE.Color(); r = new Float32Array(N * N * 3); for (let i = 0; i < N * N; i++) { c.setRGB(d[i * 4] / 255, d[i * 4 + 1] / 255, d[i * 4 + 2] / 255, tex.colorSpace || THREE.NoColorSpace); r[i * 3] = c.r; r[i * 3 + 1] = c.g; r[i * 3 + 2] = c.b; } } } catch { /* fremde oder komprimierte Textur */ }
  maps.set(tex, r); return r;
}
const fl = (q) => Math.min(63, Math.floor((q - Math.floor(q)) * 64));
/** Farbe der Textur in der Mitte des Dreiecks (gekachelte Karten: Mittel aus drei Stellen) */
function texFarbe(out, tex, UV, a, b, c) {
  const k = klein(tex); if (!k) return; if (!UV) { let r = 0, g = 0, e = 0; for (let i = 0; i < k.length; i += 3) { r += k[i]; g += k[i + 1]; e += k[i + 2]; } const n = k.length / 3; out.r *= r / n; out.g *= g / n; out.b *= e / n; return; }
  let r = 0, g = 0, e = 0; const A = [a, b, c]; for (let i = 0; i < 4; i++) { const w = i < 3 ? [.17, .17, .17].fill(.66, i, i + 1) : [1 / 3, 1 / 3, 1 / 3]; let u = 0, t = 0; for (let j = 0; j < 3; j++) { u += UV.getX(A[j]) * w[j]; t += UV.getY(A[j]) * w[j]; } u = u * tex.repeat.x + tex.offset.x; t = t * tex.repeat.y + tex.offset.y; const o = ((tex.flipY ? 63 - fl(t) : fl(t)) * 64 + fl(u)) * 3; r += k[o]; g += k[o + 1]; e += k[o + 2]; }
  out.r *= r / 4; out.g *= g / 4; out.b *= e / 4;
}
export function simplify(root, night, cell = 0) {
  root.updateMatrixWorld(true); if (!cell) { box.setFromObject(root).getSize(v); cell = Math.min(1.3, Math.max(.35, Math.max(v.x, v.y, v.z) / 90)); }
  const pos = [], col = [], glow = [], seen = new Set(), M = new THREE.Matrix4(), q = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], K = [0, 0, 0], c = new THREE.Color(), vc = new THREE.Color(), sums = new Map(), meshes = [];
  root.traverseVisible((m) => { if (m.isMesh && m.userData.far !== false && !(m.userData.maxDist < 400)) meshes.push(m); });
  if (!meshes.length) return null;
  for (const m of meshes) {
    const mats = [m.material].flat(), g = m.geometry, P = g.attributes.position, C = g.attributes.color, I = g.index, n = I ? I.count : P.count, fl = m.userData.flood ?? 0;
    const groups = Array.isArray(m.material) && g.groups.length ? g.groups : [{ start: 0, count: n, materialIndex: 0 }];
    for (let k = 0, N = m.isInstancedMesh ? m.count : 1; k < N; k++) {
      M.copy(m.matrixWorld); if (m.isInstancedMesh) { const L = new THREE.Matrix4(); m.getMatrixAt(k, L); M.multiply(L); }
      for (const G of groups) { const mt = mats[G.materialIndex] ?? mats[0]; if (!mt || mt.transparent && mt.opacity < .3) continue; c.copy(mt.color ?? vc.set(1, 1, 1)); const dbl = mt.side === THREE.DoubleSide, lit = Math.max(fl, 0), F = mt.userData?.flut;
        for (let i = G.start; i < Math.min(n, G.start + G.count); i += 3) {
          for (let j = 0; j < 3; j++) { const a = I ? I.getX(i + j) : i + j; q[j].fromBufferAttribute(P, a).applyMatrix4(M); const X = Math.round(q[j].x / cell), Y = Math.round(q[j].y / cell), Z = Math.round(q[j].z / cell), s = K[j] = X + ',' + Y + ',' + Z; let e = sums.get(s); if (!e) sums.set(s, e = [0, 0, 0, 0, sums.size]); e[0] += q[j].x; e[1] += q[j].y; e[2] += q[j].z; e[3]++; }
          if (K[0] === K[1] || K[1] === K[2] || K[0] === K[2]) continue;
          const id = K.map((s) => sums.get(s)[4]).sort((a, b) => a - b).join('_'), flip = seen.has(id); if (flip && !dbl) { if (seen.has(id + 'x')) continue; seen.add(id + 'x'); } else if (flip) continue; seen.add(id);
          const a = I ? I.getX(i) : i; vc.copy(c); if (mt.map) texFarbe(vc, mt.map, g.attributes.uv, a, I ? I.getX(i + 1) : i + 1, I ? I.getX(i + 2) : i + 2); if (C && mt.vertexColors) { vc.r *= C.getX(a); vc.g *= C.getY(a); vc.b *= C.getZ(a); }
          const up = F ? Math.max(0, w.copy(q[1]).sub(q[0]).cross(v.copy(q[2]).sub(q[0])).normalize().y) : 0;
          for (let j = 0; j < 3; j++) { pos.push(K[j]); col.push(vc.r, vc.g, vc.b); if (F) { const h = Math.min(1, Math.max(0, (q[j].y - F.y0) / (F.y1 - F.y0))), t = (1 + (F.top - 1) * h) * (1 - .7 * up); glow.push(F.r * t, F.g * t, F.b * t); } else glow.push(lit, lit * .82, lit * .55); }
        } }
    }
  }
  const out = new Float32Array(pos.length * 3); pos.forEach((s, i) => { const e = sums.get(s); out[i * 3] = e[0] / e[3]; out[i * 3 + 1] = e[1] / e[3]; out[i * 3 + 2] = e[2] / e[3]; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(out, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('glow', new THREE.Float32BufferAttribute(glow, 3)); g.computeVertexNormals(); g.computeBoundingSphere();
  if (!farMat) { farMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92 }); farMat.onBeforeCompile = (s) => { s.uniforms.uNight = night; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 glow; varying vec3 vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight; varying vec3 vGlow;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vGlow * uNight;'); }; }
  const mesh = new THREE.Mesh(g, farMat); mesh.name = root.name + ':fern'; mesh.matrixAutoUpdate = false; mesh.castShadow = false; mesh.receiveShadow = false; return mesh;
}
