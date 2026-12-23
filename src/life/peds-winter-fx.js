// Winterliche Kleinigkeiten in zwei Zeichenaufrufen: Dunst (Atem, dampfende Becher, Morgendampf über dem Wasser) und Abdrücke im Schnee (Schuhe, Pfoten, Vogelfüße, Reifen, Kufen).
//   dunst.neu(x, y, z, { vx, vy, vz, s, s2, leben, a })      spur.neu(x, y, z, richtung, art, { l, b, a, n })   art: 0 Schuh, 1 Reifen oder Kufe, 2 Pfote, 3 Vogel
import * as THREE from 'three';
import { U } from '../gfx/welt.js';

const licht = { value: new THREE.Color(1, 1, 1) }, zeit = { value: 0 };
/** Helligkeit des Himmels, etwas entfärbt; nachts bleibt der Schein der Lampen */
export function himmelslicht(t) { zeit.value = t; const c = licht.value.copy(U.horizonColor.value).lerp(U.skyColor.value, .1), q = (c.r + c.g + c.b) / 3, n = U.night.value, h = Math.max(.1 + .05 * n, 1.1 - .2 * n); c.setRGB((q + (c.r - q) * .5) * h, (q + (c.g - q) * .5) * h, (q + (c.b - q) * .5) * h); return c; }
const fogU = () => THREE.UniformsUtils.clone(THREE.UniformsLib.fog), teile = (u) => Object.assign(u, { welt: THREE.UniformsLib.fog.welt, weltI: THREE.UniformsLib.fog.weltI });

export class Dunst {
  constructor(szene, n = 170) {
    this.n = n; this.l = []; const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0; this.a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); this.b = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2).setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', this.a); g.setAttribute('iB', this.b);
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, uniforms: teile({ ...fogU(), licht }), vertexShader: /* glsl */`attribute vec4 iA; attribute vec2 iB; varying vec2 vQ; varying float vA;
      #include <fog_pars_vertex>
      void main() { float s = sin(iB.y), c = cos(iB.y); vQ = position.xy; vA = iB.x; vec4 mvPosition = modelViewMatrix * vec4(iA.xyz, 1.); mvPosition.xy += mat2(c, s, -s, c) * position.xy * iA.w * vec2(1., .82); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`, fragmentShader: /* glsl */`uniform vec3 licht; varying vec2 vQ; varying float vA;
      #include <common>
      #include <fog_pars_fragment>
      void main() { float r = dot(vQ, vQ); if (r > 1.) discard; float w = weltRausch(vQ * 2.1 + vA * 9.) * .7 + .55; gl_FragColor = vec4(licht, (1. - r) * (1. - r) * vA * w);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` });
    const m = this.mesh = new THREE.Mesh(g, this.mat); m.frustumCulled = false; m.renderOrder = 6; m.visible = false; m.name = 'winter:dunst'; m.raycast = () => {}; szene.add(m);
  }
  neu(x, y, z, o = {}) { if (this.l.length >= this.n) this.l.shift(); this.l.push({ x, y, z, vx: o.vx ?? 0, vy: o.vy ?? .1, vz: o.vz ?? 0, s: o.s ?? .05, s2: o.s2 ?? .3, leben: o.leben ?? 1.3, a: o.a ?? .4, t: 0, d: Math.random() * 6, w: (Math.random() - .5) * .8, k: o.zaeh ?? 1.4 }); }
  update(dt, wind) {
    const l = this.l; let n = 0; for (const p of l) { p.t += dt; if (p.t > p.leben) continue; const k = Math.exp(-p.k * dt), u = p.t / p.leben; p.vx = p.vx * k + (wind?.x ?? 0) * .22 * (1 - k); p.vz = p.vz * k + (wind?.z ?? 0) * .22 * (1 - k); p.vy = p.vy * k + .05 * (1 - k); p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.d += p.w * dt; l[n] = p; this.a.setXYZW(n, p.x, p.y, p.z, p.s + (p.s2 - p.s) * (1 - (1 - u) ** 2)); this.b.setXY(n, p.a * Math.min(1, p.t * 6 + .15) * (1 - u) ** 1.3, p.d); n++; }
    l.length = n; this.g.instanceCount = n; this.mesh.visible = n > 0; if (n) for (const a of [this.a, this.b]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
  }
  weg() { this.mesh.removeFromParent(); this.g.dispose(); this.mat.dispose(); }
}

/** Abdrücke im Schnee, ringförmig überschrieben; nach zwei bis drei Minuten verweht */
export class Spuren {
  constructor(szene, n = 520) {
    this.n = n; this.i = 0; this.voll = 0; this.ab = 1e9; this.bis = -1; const g = this.g = new THREE.InstancedBufferGeometry(), at = (k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }; g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); g.setIndex([0, 2, 1, 0, 3, 2]); this.A = at('iA'); this.B = at('iB'); this.C = at('iC'); g.instanceCount = 0;
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8, uniforms: teile({ ...fogU(), licht, zeit }), vertexShader: /* glsl */`attribute vec4 iA, iB, iC; uniform float zeit; varying vec2 vQ; varying vec3 vP; varying float vA, vArt;
      #include <fog_pars_vertex>
      void main() { float s = sin(iA.w), c = cos(iA.w), alt = zeit - iC.x; vQ = position.xz; vArt = iB.z; vA = iB.w * (1. - smoothstep(95., 150., alt)) * step(0., alt); vec3 o = vec3(position.x * iB.x, 0., position.z * iB.y); o = vec3(o.x * c + o.z * s, 0., -o.x * s + o.z * c); o.y = -(o.x * iC.y + o.z * iC.z); vP = vec3(iB.xy, 0.); vec4 mvPosition = modelViewMatrix * vec4(iA.xyz + o, 1.); if (vA < .01) mvPosition = vec4(0., 0., 9., 1.); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`, fragmentShader: /* glsl */`uniform vec3 licht; varying vec2 vQ; varying vec3 vP; varying float vA, vArt;
      #include <common>
      #include <fog_pars_fragment>
      float ei(vec2 p, vec2 r) { return (length(p / r) - 1.) * min(r.x, r.y); }
      float form(vec2 q) { vec2 p = q * vP.xy; // Meter; -z ist vorn
        if (vArt < .5) return min(ei(p - vec2(.0, -.055), vec2(.05, .095)), ei(p - vec2(-.004, .092), vec2(.037, .045)));
        if (vArt < 1.5) return abs(p.x) - vP.x * .72 + .004 * sin(p.y * 130.);
        if (vArt < 2.5) { float d = ei(p - vec2(0., .012), vec2(.024, .02)); for (int i = 0; i < 4; i++) { float f = float(i) - 1.5; d = min(d, ei(p - vec2(f * .017, -.022 + abs(f) * .008), vec2(.0085, .012))); } return d; }
        float d = 1.; for (int i = -1; i <= 1; i++) { float w = float(i) * .55; vec2 r = vec2(p.x * cos(w) + p.y * sin(w), -p.x * sin(w) + p.y * cos(w)) - vec2(0., .02); r.y = max(abs(r.y + vP.y * .42) - vP.y * .42, 0.); d = min(d, length(r) - vP.y * .07); } return d; }
      void main() { float d = form(vQ), w = .012; float innen = smoothstep(w * .5, -w * .7, d), rand = smoothstep(w * 2.2, w * .4, d) * (1. - innen);
        float a = vA * max(innen * .66, rand * .24); if (a < .01) discard; vec3 tief = licht * vec3(.24, .32, .48), hell = licht * vec3(1.0, 1.03, 1.08); float schraeg = smoothstep(-.7, .7, vQ.x + vQ.y); gl_FragColor = vec4(mix(hell, tief * (.82 + .3 * schraeg), innen), a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` });
    const m = this.mesh = new THREE.Mesh(g, this.mat); m.frustumCulled = false; m.renderOrder = 1; m.visible = false; m.name = 'winter:spuren'; m.raycast = () => {}; szene.add(m);
  }
  neu(x, y, z, h, art, { l = .16, b = .07, a = 1, n } = {}) { const i = this.i; this.i = (i + 1) % this.n; this.voll = Math.min(this.n, this.voll + 1); this.A.setXYZW(i, x, y + .018, z, h); this.B.setXYZW(i, b, l, art, a); this.C.setXYZW(i, zeit.value, n ? n.x / n.y : 0, n ? n.z / n.y : 0, 0); this.neuer = true; this.bis = zeit.value + 150; }
  update() { this.mesh.visible = zeit.value < this.bis; if (!this.neuer) return; this.neuer = false; this.g.instanceCount = this.voll; this.A.needsUpdate = this.B.needsUpdate = this.C.needsUpdate = true; }
  weg() { this.mesh.removeFromParent(); this.g.dispose(); this.mat.dispose(); }
}
