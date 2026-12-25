// Der rote Faden: Weg über das Straßennetz zum Ziel, folgt dem Spieler, zeichnet sich auf Karten und legt leise Pfeile auf die Straße.
const N = 28, hyp = Math.hypot;

export class Weg {
  constructor(ctx) { this.ctx = ctx; this.ziel = null; this.pts = null; this.len = 0; this.bis = 0; this.alt = 0; }
  /** Ziel setzen: {x, z, label, art: 'nutzer'|'auftrag'} oder null */
  setze(z) { this.ziel = z; this.pts = null; this.abseits = 0; this.neu = 0; if (z) this.#suche(); else this.#pfeile(false); }
  get art() { const p = this.ctx.player, v = p?.vehicle; return p?.mode !== 'vehicle' || !v ? 'foot' : ['car', 'truck', 'bus', 'moto'].includes(v.kind) ? 'car' : ['boat', 'plane', 'heli'].includes(v.kind) || p.mode === 'chute' ? 'luft' : 'foot'; }
  #suche() {
    const p = this.ctx.player?.pos, z = this.ziel; if (!p || !z) return; this.modus = this.art; this.alt = this.ctx.time.now; let w = null; const R = this.ctx.world?.roads, weit = hyp(p.x - z.x, p.z - z.z);
    const F = z.punkte; if (F && this.modus === 'car') { let k = 0, m = 60; F.forEach((q, i) => { const d = hyp(q.x - p.x, q.z - p.z); if (d < m) { m = d; k = i; } }); if (m < 60) w = [{ x: p.x, z: p.z }, ...F.slice(Math.min(k + 1, F.length - 1))]; } this.fest = !!w;
    if (!w && this.modus !== 'luft' && weit > 12) try { w = R?.route?.(p.x, p.z, z.x, z.z, this.modus) ?? (this.modus === 'car' ? R?.route?.(p.x, p.z, z.x, z.z, 'foot') : null); } catch (e) { console.warn('[karte] route', e); }
    this.gerade = !w; w = this.fest ? w : w ? kuerzen(w, p, z) : [{ x: p.x, z: p.z }, { x: z.x, z: z.z }];
    this.pts = w; const s = this.s = new Float32Array(w.length); for (let i = 1; i < w.length; i++) s[i] = s[i - 1] + hyp(w[i].x - w[i - 1].x, w[i].z - w[i - 1].z); this.len = s[w.length - 1]; this.bis = 0; this.i = 0; this.ab = null;
  }
  /** restliche Strecke in m */
  get rest() { return this.pts ? Math.max(0, this.len - this.bis) + (this.quer ?? 0) : 0; }
  /** Punkte ab Spielerposition [{x,z}] */
  restPunkte() { if (!this.pts) return null; const o = [{ x: this.ort.x, z: this.ort.z }]; for (let i = this.i + 1; i < this.pts.length; i++) o.push(this.pts[i]); return o; }
  bei(t, o = {}) { const { pts, s } = this; let a = 0, b = s.length - 1; while (b - a > 1) { const m = a + b >> 1; if (s[m] <= t) a = m; else b = m; } const l = s[b] - s[a] || 1, f = Math.max(0, Math.min(1, (t - s[a]) / l)); o.x = pts[a].x + (pts[b].x - pts[a].x) * f; o.z = pts[a].z + (pts[b].z - pts[a].z) * f; o.dx = (pts[b].x - pts[a].x) / l; o.dz = (pts[b].z - pts[a].z) / l; return o; }
  /** je Bild aus map.update. -> true, wenn am Ziel */
  update(dt) {
    const p = this.ctx.player?.pos; if (!this.ziel || !p) { this.#pfeile(false); return false; } if (!this.pts) this.#suche(); if (!this.pts) return false;
    // nächster Punkt auf dem Weg, vorwärts bevorzugt
    let m = 1e9, bi = this.i, bt = this.bis; const { pts, s } = this, bis = Math.min(pts.length - 1, this.i + 40); for (let i = Math.max(0, this.i - 2); i < bis; i++) { const ax = pts[i].x, az = pts[i].z, ex = pts[i + 1].x - ax, ez = pts[i + 1].z - az, l = ex * ex + ez * ez || 1e-6, f = Math.max(0, Math.min(1, ((p.x - ax) * ex + (p.z - az) * ez) / l)), d = hyp(p.x - ax - ex * f, p.z - az - ez * f), t = s[i] + Math.sqrt(l) * f, k = d + Math.max(0, this.bis - t) * .15 + Math.max(0, t - this.bis - 60) * .1; if (k < m) { m = k; bi = i; bt = t; this.quer = d; } }
    this.i = bi; this.bis = bt; this.ort = this.quer > 14 ? { x: p.x, z: p.z } : this.bei(bt, this.ort ?? {}); const z = this.ziel, rest = hyp(p.x - z.x, p.z - z.z), auto = this.modus === 'car';
    this.abseits = this.quer > (auto ? 28 : 38) || this.modus !== this.art ? this.abseits + dt : 0; if ((this.abseits > 1.2 || this.modus !== this.art && this.abseits > .2) && this.ctx.time.now - this.alt > 2.5) { this.abseits = 0; this.#suche(); return false; }
    this.#pfeile(!this.gerade && rest > 9 && !this.ctx.minigames?.active && this.ctx.settings?.wegpfeile !== false, dt); return rest < (z.r ?? (this.modus === 'foot' ? 7 : 16));
  }
  // --- Pfeile auf der Straße ---
  #bau() {
    const { THREE } = this.ctx, g = new THREE.InstancedBufferGeometry(), w = .62, t = .3, h = .46, v = [[-w, h], [0, 0], [w, h], [w, h + t], [0, t], [-w, h + t]], pos = []; for (const [a, b, c] of [[0, 1, 4], [0, 4, 5], [1, 2, 3], [1, 3, 4]]) for (const i of [a, c, b]) pos.push(v[i][0], 0, v[i][1] - .4);
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); this.wo = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); this.wie = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); g.setAttribute('wo', this.wo); g.setAttribute('wie', this.wie); g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, uniforms: { t: { value: 0 }, s: { value: 0 }, nah: { value: 3 }, fern: { value: 40 }, an: { value: 0 }, farbe: { value: new THREE.Color('#ffdf9a') } },
      vertexShader: 'attribute vec4 wo; attribute vec3 wie; uniform float t, s, nah, fern, an; varying float a; varying float h; void main(){ float c = cos(wie.x), q = sin(wie.x); vec3 p = position * wie.z; p.y += -p.z * wie.y; p = vec3(p.x * c + p.z * q, p.y, -p.x * q + p.z * c) + wo.xyz; float d = wo.w - s; a = smoothstep(nah * .35, nah, d) * (1. - smoothstep(fern * .55, fern, d)) * an; h = pow(.5 + .5 * sin(d * 6.2832 / (fern * .42) - t * 3.6), 5.); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }',
      fragmentShader: 'uniform vec3 farbe; varying float a; varying float h; void main(){ if (a < .01) discard; gl_FragColor = vec4(farbe * (.82 + h * .5), a * (.38 + h * .5)); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
    this.netz = new THREE.Mesh(g, m); this.netz.name = 'wegpfeile'; this.netz.frustumCulled = false; this.netz.renderOrder = 4; this.netz.visible = false; this.ctx.scene.add(this.netz);
  }
  #pfeile(an, dt = 0) {
    if (!this.netz) { if (!an) return; this.#bau(); } const u = this.netz.material.uniforms; u.an.value += ((an ? 1 : 0) - u.an.value) * Math.min(1, dt * 4 || 1); this.netz.visible = u.an.value > .02; if (!an || !this.pts) return;
    const auto = this.modus === 'car' || this.ctx.player.mode === 'vehicle', ab = auto ? 8 : 3.4, gr = auto ? 1.9 : .85; u.t.value += dt; u.s.value = this.bis; u.nah.value = auto ? 14 : 3.2; u.fern.value = auto ? 150 : 46; const k0 = Math.floor(this.bis / ab), key = k0 + '/' + ab + '/' + this.alt; if (key === this.ab) return; this.ab = key;
    let n = 0, y = this.ctx.player.pos.y; const o = {}, A = this.wo.array, B = this.wie.array, W = this.ctx.world; for (let i = 0; i < N; i++) { const t = (k0 + 1 + i) * ab; if (t > this.len - 2) break; this.bei(t, o); let x = o.x, z = o.z; if (auto && this.modus === 'car' && !this.fest) { const e = W.roads.nearest(x, z, 6); if (e && !e.edge.ow && e.edge.w > 4.5) { const q = Math.min(2, e.edge.w / 4); x -= o.dz * q; z += o.dx * q; } }
      const g = W.ground(x, z, y + 1.4), v = W.ground(x + o.dx * .7, z + o.dz * .7, g.y + .8).y, h = W.ground(x - o.dx * .7, z - o.dz * .7, g.y + .8).y; y = g.y; A[n * 4] = x; A[n * 4 + 1] = Math.max(g.y, (v + h) / 2) + .07; A[n * 4 + 2] = z; A[n * 4 + 3] = t; B[n * 3] = Math.atan2(-o.dx, -o.dz); B[n * 3 + 1] = Math.max(-.6, Math.min(.6, (v - h) / 1.4)); B[n * 3 + 2] = gr; n++; }
    this.netz.geometry.instanceCount = n; this.wo.needsUpdate = this.wie.needsUpdate = true;
  }
}
/** schneidet Umwege am Anfang und Ende ab: das Netz beginnt an einem Knoten, der hinter dir liegen kann */
function kuerzen(w, p, z) {
  const lot = (P, a, b) => { const ex = b.x - a.x, ez = b.z - a.z, l = ex * ex + ez * ez || 1e-6, f = Math.max(0, Math.min(1, ((P.x - a.x) * ex + (P.z - a.z) * ez) / l)), x = a.x + ex * f, q = a.z + ez * f; return { x, z: q, d: hyp(P.x - x, P.z - q) }; };
  const k = w.slice(1, -1); if (k.length < 2) return w; let l = 0, m = 1e9, bi = -1, bp = null; for (let i = 0; i < k.length - 1 && l < 400; i++) { const q = lot(p, k[i], k[i + 1]); if (q.d < m + 2) { m = Math.min(m, q.d); bi = i; bp = q; } l += hyp(k[i + 1].x - k[i].x, k[i + 1].z - k[i].z); }
  let r = [{ x: p.x, z: p.z }, { x: bp.x, z: bp.z }, ...k.slice(bi + 1)]; l = 0; m = 1e9; let ei = -1, ep = null; for (let i = r.length - 1; i > 0 && l < 400; i--) { const q = lot(z, r[i - 1], r[i]); if (q.d < m + 2) { m = Math.min(m, q.d); ei = i; ep = q; } l += hyp(r[i].x - r[i - 1].x, r[i].z - r[i - 1].z); }
  if (ep) r = [...r.slice(0, ei), { x: ep.x, z: ep.z }]; r.push({ x: z.x, z: z.z }); return r.filter((q, i) => !i || hyp(q.x - r[i - 1].x, q.z - r[i - 1].z) > .05);
}
