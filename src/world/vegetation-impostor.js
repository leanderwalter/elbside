// Fernbilder: jedes Modell wird beim Start aus 4 Richtungen und 4 Höhenwinkeln in einen Atlas gebacken (Farbe + Normale), dazu ein Netz je 1024-m-Feld.
import * as THREE from 'three';
import { bakeMaterial, impostorMaterial, impostorDepth, U } from './vegetation-material.js';
import { X0, Z0 } from '../core/geo.js';

const EL = [0, .35, .8, 1.35], FIELD = 1024;

/** Backt alle Modelle. Spalten: Ansicht * 4 + Höhenwinkel, Zeilen: Modelle */
export async function bakeAtlas(renderer, models, avg, px, yieldFn) {
  const cols = 16, rows = models.length, rt = new THREE.WebGLRenderTarget(cols * px, rows * px, { count: 2, depthBuffer: true, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 200), mat = bakeMaterial(), mesh = new THREE.Mesh(models[0].mid, mat); mesh.frustumCulled = false; scene.add(mesh); scene.matrixWorldAutoUpdate = true;
  // Hintergrund: mittlere Blattfarbe mit Deckung 0, damit verkleinerte Ränder nicht ausbleichen
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { c: { value: new THREE.Vector3() } }, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'layout(location=0) out vec4 a; layout(location=1) out vec4 b; uniform vec3 c; void main(){ a = vec4(c, 0.); b = vec4(.5, .62, .97, 1.); }' })); bg.frustumCulled = false; bg.renderOrder = -1; scene.add(bg);
  const old = renderer.getRenderTarget(), ac = renderer.autoClear, sa = renderer.shadowMap.autoUpdate; let t0 = performance.now(); renderer.autoClear = false; renderer.shadowMap.autoUpdate = false; rt.scissorTest = true;
  const tone = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping;
  for (let r = 0; r < rows; r++) {
    const m = models[r]; mesh.geometry = m.mid; // Übergang mittel -> fern: gleiche Ballen, gleicher Umriss
    const a = avg[m.leafLayer]; bg.material.uniforms.c.value.set(...a.map((v) => v * .8));
    for (let k = 0; k < 16; k++) {
      const az = (k >> 2) * Math.PI / 2 + .3, el = EL[k & 3], hw = m.R * 1.04, hh = (m.H * .5 * Math.cos(el) + m.R * Math.sin(el)) * 1.04, d = 80;
      cam.left = -hw; cam.right = hw; cam.top = hh; cam.bottom = -hh; cam.updateProjectionMatrix(); cam.position.set(Math.sin(az) * Math.cos(el) * d, m.H / 2 + Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d); cam.up.set(0, 1, 0); cam.lookAt(0, m.H / 2, 0); cam.updateMatrixWorld();
      rt.viewport.set(k * px, r * px, px, px); rt.scissor.copy(rt.viewport); renderer.setRenderTarget(rt); renderer.clear(true, true, false); renderer.render(scene, cam);
    }
    if (performance.now() - t0 > 14) { renderer.setRenderTarget(old); renderer.autoClear = ac; await yieldFn?.(); renderer.autoClear = false; t0 = performance.now(); }
  }
  // Mip-Stufen erst am Ende erzeugen
  rt.scissorTest = false; rt.viewport.set(0, 0, cols * px, rows * px); renderer.setRenderTarget(null); const gl = renderer.getContext(); for (const t of rt.textures) { t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; const w = renderer.properties.get(t).__webglTexture; gl.bindTexture(gl.TEXTURE_2D, w); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.bindTexture(gl.TEXTURE_2D, null); } renderer.resetState();
  renderer.setRenderTarget(old); renderer.autoClear = ac; renderer.shadowMap.autoUpdate = sa; renderer.toneMapping = tone; mat.dispose(); bg.geometry.dispose(); bg.material.dispose();
  U.uImpC.value = rt.textures[0]; U.uImpN.value = rt.textures[1]; U.uImpG.value.set(cols, rows, px, 0); return rt;
}

/** Alle fernen Bäume: ein Netz je Feld, nach Rang gemischt, damit weit weg einfach weniger gezeichnet werden */
export class FarForest {
  constructor(scene, T, models, nearShadow) {
    this.T = T; this.models = models; this.mat = impostorMaterial(); this.depth = impostorDepth(); this.nearShadow = nearShadow; this.fields = []; this.slot = new Int32Array(T.cap).fill(-1); this.fieldOf = new Int16Array(T.cap).fill(-1); this.scene = scene;
    this.quad = new THREE.PlaneGeometry(1, 1); this.quad.attributes.uv.needsUpdate = true;
    const nx = 10, by = new Map(); for (let i = 0; i < T.n; i++) { const k = Math.floor((T.z[i] - Z0) / FIELD) * nx + Math.floor((T.x[i] - X0) / FIELD); if (!by.has(k)) by.set(k, []); by.get(k).push(i); }
    for (const list of by.values()) this.field(list);
  }
  field(list, cap = list.length) {
    const { T } = this; list.sort((a, b) => T.rnd[a] - T.rnd[b]); const g = new THREE.InstancedBufferGeometry(); g.index = this.quad.index; g.setAttribute('position', this.quad.attributes.position); g.setAttribute('normal', this.quad.attributes.normal); g.setAttribute('uv', this.quad.attributes.uv);
    const P = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), Q = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); g.setAttribute('iPos', P); g.setAttribute('iPar', Q); const f = { g, P, Q, n: list.length, id: this.fields.length };
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, y0 = 1e9, y1 = -1e9; list.forEach((i, k) => { this.slot[i] = k; this.fieldOf[i] = f.id; this.put(f, i, k); x0 = Math.min(x0, T.x[i]); x1 = Math.max(x1, T.x[i]); z0 = Math.min(z0, T.z[i]); z1 = Math.max(z1, T.z[i]); y0 = Math.min(y0, T.y[i]); y1 = Math.max(y1, T.y[i] + T.h[i]); });
    g.instanceCount = list.length; f.box = new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1)); g.boundingSphere = f.box.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 12; g.boundingBox = f.box.clone().expandByScalar(12);
    f.mesh = new THREE.Mesh(g, this.mat); f.mesh.matrixAutoUpdate = false; f.mesh.name = 'fernwald'; f.mesh.renderOrder = 2; f.mesh.castShadow = true; f.mesh.customDepthMaterial = this.depth; f.mesh.onBeforeShadow = (r, o, c, sc) => { f.keep = g.instanceCount; g.instanceCount = sc.right > this.nearShadow ? f.n : 0; }; f.mesh.onAfterShadow = () => { g.instanceCount = f.keep; }; this.scene.add(f.mesh); this.fields.push(f); return f;
  }
  put(f, i, k) { const { T } = this, m = this.models[T.v[i]], on = T.h[i] > 0; f.P.setXYZW(k, T.x[i], T.y[i], T.z[i], on ? m.H * T.sy[i] : 0); f.Q.setXYZW(k, on ? m.R * T.sx[i] : 0, T.v[i] * 4 + (T.rnd[i] * 977 | 0) % 4, T.tint[i], T.rnd[i]); }
  refresh(i) { const f = this.fields[this.fieldOf[i]]; if (!f) return; this.put(f, i, this.slot[i]); f.P.needsUpdate = f.Q.needsUpdate = true; }
  update(eye) { for (const f of this.fields) { if (f.dyn) continue; const d = f.box.distanceToPoint(eye), keep = Math.min(1, Math.max(.42, 1 - (d - 1500) / 5200)); f.g.instanceCount = Math.min(f.n, Math.ceil(f.n * Math.min(1, keep + .03))); } }
}
