// Kleinteile der Spielfigur: Staub, Tropfen, Wasserringe (ein Zeichenaufruf) und Schrittgeräusche je Belag (Synthese).
const N = 140;
export class Fx {
  constructor(ctx) {
    const { THREE } = ctx; this.ctx = ctx; this.n = 0; this.p = Array.from({ length: N }, () => ({ life: 0 })); this.i = 0; this.live = 0;
    const m = this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ transparent: true, opacity: .85 }), N); m.frustumCulled = false; m.visible = false; m.castShadow = m.receiveShadow = false; m.name = 'spieler:fx';
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.c = new THREE.Color(); for (let i = 0; i < N; i++) m.setColorAt(i, this.c.set('#fff')); this.M = new THREE.Matrix4(); ctx.scene.add(m);
    const g = new THREE.RingGeometry(.82, 1, 28).rotateX(-Math.PI / 2); this.rings = Array.from({ length: 5 }, () => { const r = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#e8f3f2', transparent: true, opacity: 0, depthWrite: false })); r.visible = false; r.t = 0; r.name = 'spieler:ring'; ctx.scene.add(r); return r; }); this.r = 0;
  }
  /** Wolke: n Teilchen, Farbe, Größe, Streuung, Auftrieb g (m/s², negativ = fällt) */
  burst(x, y, z, { n = 8, color = '#b9ad97', size = .07, speed = 1.4, up = 1.2, g = -2, life = .55, grow = 1.6, vx = 0, vz = 0 } = {}) {
    this.c.set(color); for (let k = 0; k < n; k++) { const p = this.p[this.i], a = Math.random() * 6.283, s = speed * (.4 + Math.random() * .8); Object.assign(p, { x: x + Math.cos(a) * .08, y, z: z + Math.sin(a) * .08, vx: vx + Math.cos(a) * s, vy: up * (.4 + Math.random()), vz: vz + Math.sin(a) * s, g, life: life * (.7 + Math.random() * .6), size: size * (.6 + Math.random() * .8), grow }); p.max = p.life; this.mesh.setColorAt(this.i, this.c); this.i = (this.i + 1) % N; }
    this.mesh.instanceColor.needsUpdate = true; this.mesh.visible = true; this.live = 1;
  }
  splash(x, y, z, f = 1) { this.burst(x, y, z, { n: Math.round(8 + 26 * f), color: '#dcebea', size: .05 + .05 * f, speed: 1.4 + 2.6 * f, up: 2 + 4.5 * f, g: -11, life: .7 + .35 * f, grow: .5 }); this.ring(x, y, z, 1.2 + 3 * f); }
  ring(x, y, z, r = 1.2) { const o = this.rings[this.r = (this.r + 1) % this.rings.length]; o.position.set(x, y + .04, z); o.t = 1; o.R = r; o.visible = true; }
  update(dt) {
    for (const o of this.rings) if (o.visible) { o.t -= dt / 1.1; if (o.t <= 0) { o.visible = false; continue; } const s = .25 + o.R * (1 - o.t * o.t); o.scale.set(s, 1, s); o.material.opacity = o.t * .55; }
    if (!this.live) return; let any = 0; const m = this.mesh, e = this.M.elements;
    for (let i = 0; i < N; i++) { const p = this.p[i]; let s = 0; if (p.life > 0) { p.life -= dt; if (p.life > 0) { any = 1; p.vy += p.g * dt; const d = Math.exp(-1.6 * dt); p.vx *= d; p.vz *= d; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const k = p.life / p.max; s = p.size * (1 + (1 - k) * p.grow) * Math.min(1, k * 2.2); } } this.M.makeScale(s, s, s); e[12] = p.x ?? 0; e[13] = p.y ?? 0; e[14] = p.z ?? 0; m.setMatrixAt(i, this.M); }
    m.instanceMatrix.needsUpdate = true; this.live = any; m.visible = !!any;
  }
}

// --- Schritte ---
const noise = new WeakMap();
function buf(ac) { if (!noise.has(ac)) { const b = ac.createBuffer(1, ac.sampleRate * .4 | 0, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; noise.set(ac, b); } return noise.get(ac); }
function hiss(ac, out, t, { type = 'bandpass', f = 1000, q = 1, len = .08, v = .5, att = .004 }) { const s = ac.createBufferSource(), F = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = buf(ac); F.type = type; F.frequency.value = f * (.9 + Math.random() * .2); F.Q.value = q; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + att); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(F).connect(g).connect(out); s.start(t, Math.random() * .2, len + .05); return s; }
function knock(ac, out, t, f, len, v, type = 'sine') { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f * 1.4, t); o.frequency.exponentialRampToValueAtTime(f, t + len * .5); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + .02); }
const STEPS = {
  stone: (a, o, t) => { hiss(a, o, t, { f: 2100, q: .8, len: .045, v: .35 }); knock(a, o, t, 105, .06, .35); hiss(a, o, t + .035, { f: 3200, q: 1.2, len: .03, v: .12 }); },
  grass: (a, o, t) => { hiss(a, o, t, { type: 'lowpass', f: 850, len: .11, v: .42, att: .015 }); hiss(a, o, t + .02, { f: 4200, q: .6, len: .09, v: .1, att: .02 }); },
  gravel: (a, o, t) => { for (let i = 0; i < 4; i++) hiss(a, o, t + i * .016 + Math.random() * .012, { f: 2600 + Math.random() * 2200, q: 2.5, len: .035, v: .34 - i * .05 }); knock(a, o, t, 90, .05, .22); },
  sand: (a, o, t) => { hiss(a, o, t, { f: 1700, q: .5, len: .13, v: .24, att: .03 }); },
  wood: (a, o, t) => { knock(a, o, t, 170, .1, .5); knock(a, o, t, 330, .06, .2, 'triangle'); hiss(a, o, t, { f: 1300, q: 1, len: .03, v: .2 }); },
  metal: (a, o, t) => { knock(a, o, t, 420, .16, .2, 'triangle'); knock(a, o, t, 1130, .12, .08); hiss(a, o, t, { f: 2800, q: 2, len: .04, v: .22 }); },
  water: (a, o, t) => { hiss(a, o, t, { f: 900, q: .7, len: .16, v: .4, att: .02 }); hiss(a, o, t + .05, { f: 2400, q: .9, len: .12, v: .16, att: .02 }); },
  tile: (a, o, t) => { hiss(a, o, t, { f: 2700, q: 1.8, len: .04, v: .3 }); knock(a, o, t, 260, .05, .28, 'triangle'); },
};
export function steps(audio) { for (const [k, f] of Object.entries(STEPS)) audio?.register?.('step-' + k, (ac, out) => { f(ac, out, ac.currentTime + .001); return {}; }); }
const SOFT = { grass: 'grass', field: 'grass', forest: 'grass', garden: 'grass', meadow: 'grass', park: 'grass', pitch: 'grass', gravel: 'gravel', ballast: 'gravel', sand: 'sand' };
/** Klangart eines Bodens aus world.ground() */
export function stepKind(world, x, z, g) { if (g.platform) return 'metal'; if (g.kind === 'terrain') return SOFT[world.surface(x, z)] ?? 'stone'; const k = `${g.kind} ${g.collider?.surface ?? ''}`; return /wood|holz|steg|pier|planke|stage/.test(k) ? 'wood' : /metal|stahl|gitter/.test(k) ? 'metal' : k.startsWith('building') && g.collider.data?.t !== 0 ? 'tile' : /grass|wiese/.test(k) ? 'grass' : 'stone'; }
export const DUST = { grass: '#8f9a68', gravel: '#b5ab98', sand: '#dccb9e', stone: '#b9b3a6', wood: '#a98f6d', metal: '#9da3a6', tile: '#a8705a', water: '#dcebea' };
