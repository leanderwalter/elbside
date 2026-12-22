// Zeichnet alle Züge aus wenigen Instanzen-Sätzen: nah mit Einrichtung, Glas, Drehgestellen und Rädern, fern vereinfacht. Dazu Lichtpunkte und Scheinwerferkegel.
import * as THREE from 'three';
import { Satz, material, uni } from './trains-bau.js';
import { modell, MODELLE, drehgestell, radsatz } from './trains-modelle.js';

const M = new THREE.Matrix4(), R = new THREE.Matrix4(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), K = new THREE.Sphere(), FR = new THREE.Frustum(), C = new THREE.Vector3(), W = [1, .93, .78], ROT = [1, .06, .03], NULL4 = [0, 0, 0, 0];
const MAXN = { ekopf: 8, emitte: 14, estrom: 6, dosto: 12, dsteuer: 6, rlok: 6, glok: 5, flaem: 12, tragA: 22, tragB: 22, kessel: 26, silo: 26 };

export class Bild {
  constructor(sys) {
    const { scene } = sys.ctx, mat = material(); this.sys = sys; this.ctx = sys.ctx; this.saetze = new Map(); this.alle = []; const neu = (g, m, n, o) => { const s = new Satz(scene, g, m, n, o); s.mesh.name = 'zug'; this.alle.push(s); return s; };
    for (const id of MODELLE) { const m = modell(id), n = MAXN[id]; this.saetze.set(id, { nah: neu(m.geoH, mat.lack, n, { schatten: true }), glas: m.geoG ? neu(m.geoG, mat.glas, n, { ordnung: 2 }) : null, fern: neu(m.geoL, mat.lack, n * 5, { schatten: false }) }); }
    this.dg = neu(drehgestell(), mat.lack, 72, { schatten: true }); this.rad = neu(radsatz(), mat.lack, 144, {});
    // Lichtpunkte: Bildschirmscheiben mit weichem Rand
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const n = this.maxL = 96; this.lp = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.lc = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('iP', this.lp); g.setAttribute('iC', this.lc);
    const licht = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, vertexShader: 'attribute vec4 iP; attribute vec4 iC; varying vec2 vU; varying vec4 vC; void main(){ vU = position.xy; vC = iC; vec4 p = viewMatrix * vec4(iP.xyz, 1.); float d = -p.z; p.xy += position.xy * iP.w * (1. + d * .009); p.z += .25; gl_Position = projectionMatrix * p; }', fragmentShader: 'varying vec2 vU; varying vec4 vC; void main(){ float r = length(vU); float a = pow(max(0., 1. - r), 2.6) + .9 * smoothstep(.16, .04, r); gl_FragColor = vec4(vC.rgb * a * vC.a, a * vC.a); #include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'.replace('; #include', ';\n#include') });
    this.licht = new THREE.Mesh(g, licht); this.licht.frustumCulled = false; this.licht.renderOrder = 5; this.licht.visible = false; scene.add(this.licht);
    // Scheinwerferlicht auf dem Gleis
    const k = new THREE.BufferGeometry(); k.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1.1, 0, -1, 1.1, 0, -1, 4.6, 0, -58, -4.6, 0, -58]), 3)); k.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2)); k.setIndex([0, 1, 2, 0, 2, 3]);
    this.kegelM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.); gl_Position.z -= .002 * gl_Position.w; }', fragmentShader: 'varying vec2 vU; uniform float k; void main(){ float x = abs(vU.x - .5) * 2.; float a = smoothstep(1., .1, x) * smoothstep(0., .06, vU.y) * pow(1. - vU.y, 1.6) * k; gl_FragColor = vec4(vec3(1., .93, .78) * a, a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
    this.kegel = new THREE.InstancedMesh(k, this.kegelM, 12); this.kegel.frustumCulled = false; this.kegel.renderOrder = 4; this.kegel.visible = false; scene.add(this.kegel);
  }
  punkt(x, y, z, r, c, a) { const i = this.nL; if (i >= this.maxL) return; this.lp.setXYZW(i, x, y, z, r); this.lc.setXYZW(i, c[0], c[1], c[2], a); this.nL++; }
  zeichne(dt) {
    const { camera, sky, quality } = this.ctx, nacht = sky?.night ?? 0, nahR = [58, 92, 135][quality] ?? 92, now = this.sys.zeit; uni.uNight.value = nacht; for (const s of this.alle) s.leer(); this.nL = 0; let nk = 0; C.setFromMatrixPosition(camera.matrixWorld); FR.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, R.copy(camera.matrixWorld).invert()));
    const hell = .22 + nacht * .95;
    for (const z of this.sys.list) {
      const q = z.cars[0].object3d.position, w = z.cars.at(-1).object3d.position; if (Math.min(Math.hypot(q.x - C.x, q.z - C.z), Math.hypot(w.x - C.x, w.z - C.z)) > 4200 + z.length) { for (const c of z.cars) c.nah = false; continue; }
      for (const c of z.cars) {
        const o = c.object3d, p = o.position, d = Math.hypot(p.x - C.x, p.y - C.y, p.z - C.z) - c.length * .35, m = c.m; c.nah = d < nahR + 40; c.dist = d; if (d > 5200) continue; K.center.copy(p); K.center.y += 2; K.radius = c.length / 2 + 3; const sicht = FR.intersectsSphere(K); if (!sicht && d > 45) continue; const s = this.saetze.get(c.typ);
        if (d < nahR) {
          s.nah.dazu(o.matrix, c.licht, c.extra); if (s.glas && sicht) s.glas.dazu(o.matrix, c.licht, c.extra);
          for (const f of c.dg) { E.set(0, f.h, 0); Q.setFromEuler(E); P.set(f.x, f.y, f.z); S.set(1, m.rad / .46 * .5 + .5, m.achs / 1.25); this.dg.dazu(M.compose(P, Q, S)); if (d < 75) for (const a of [-m.achs, m.achs]) { P.set(f.x + Math.sin(f.h) * a, f.y + m.rad, f.z + Math.cos(f.h) * a); S.set(1, m.rad / .46, m.rad / .46); M.compose(P, Q, S); this.rad.dazu(M.multiply(R.makeRotationX(-(z.s / m.rad) % (Math.PI * 2)))); } }
        } else s.fern.dazu(o.matrix, c.licht, c.extra);
        // Lampen
        if (m.lampen && c.licht[0]) for (const [x, y, l, k] of m.lampen) if (k === 1 === c.licht[0] > 0) { P.set(x, y, l).applyMatrix4(o.matrix); const v = (C.x - P.x) * -Math.sin(c.heading) + (C.z - P.z) * -Math.cos(c.heading); if (v < 0) continue; const f = Math.min(1, .25 + v / Math.max(1, d) * 1.1); this.punkt(P.x, P.y, P.z, k === 1 ? .42 : .26, k === 1 ? W : ROT, hell * f * (k === 1 ? 1 : .9)); }
        if (z.kind === 'gueter' && c === z.cars.at(-1) && d < 900) for (const x of [-1.05, 1.05]) { P.set(x, 1.55, c.length / 2 - .6).applyMatrix4(o.matrix); this.punkt(P.x, P.y, P.z, .22, ROT, hell * .9); }
        if (m.strom && z.v > 14 && d < 500 && (c.funke ?? 0) > now) { P.set(...m.strom).applyMatrix4(o.matrix); this.punkt(P.x, P.y, P.z, .9 + nacht * .8, [.55, .75, 1], .7 + nacht); }
      }
      const c = z.cars[0]; if (nacht > .05 && c.licht[0] > 0 && c.dist < 700 && nk < 12) { P.set(0, .06, -c.length / 2 + .5); this.kegel.setMatrixAt(nk++, M.copy(c.object3d.matrix).multiply(R.makeTranslation(P.x, P.y, P.z))); }
    }
    for (const s of this.alle) s.fertig(); this.licht.visible = this.nL > 0; this.licht.geometry.instanceCount = this.nL; if (this.nL) { this.lp.needsUpdate = this.lc.needsUpdate = true; } this.kegel.count = nk; this.kegel.visible = nk > 0; if (nk) { this.kegel.instanceMatrix.needsUpdate = true; this.kegelM.uniforms.k.value = nacht * .34; }
  }
}
