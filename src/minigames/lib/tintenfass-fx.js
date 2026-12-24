// Gefühl für „tintenfass" und „dosen": Zielen (Maus, Stick, Tasten, Touch), hochspringende Texte, Tropfen, Rauch, Tintenflecke.
import * as THREE from 'three';
const V = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0), K = new THREE.Color(), NULL = new THREE.Matrix4().makeScale(0, 0, 0);
const klemm = (v, a, b) => v < a ? a : v > b ? b : v;

/** Fadenkreuz in Bildkoordinaten x,y -1..1. halten/los: Wurftaste (Maus links, X, Leertaste, RT, Finger). */
export class Ziel {
  constructor(g, o = {}) {
    this.g = g; this.x = 0; this.y = 0; this.vx = this.vy = 0; this.mx = g.input.mouse.x; this.my = g.input.mouse.y; this.finger = false; this.v = o.tempo ?? 1.5; this.rand = o.rand ?? .97; this.halten = this.gedrueckt = this.los = false;
    const c = g.ctx.canvas, setze = (e) => { this.x = e.clientX / innerWidth * 2 - 1; this.y = 1 - e.clientY / innerHeight * 2 + .12; };
    g.listen(window, 'pointerdown', (e) => { if (e.pointerType !== 'touch' || !g.running || e.target !== c && !e.target?.closest?.('.touch-look,[data-look]')) return; setze(e); this.finger = e.pointerId; });
    g.listen(window, 'pointermove', (e) => { if (this.finger === e.pointerId) setze(e); });
    for (const n of ['pointerup', 'pointercancel']) g.listen(window, n, (e) => { if (this.finger === e.pointerId) this.finger = false; });
    this.alt = c.style.cursor; c.style.cursor = 'none'; g.off.push(() => { c.style.cursor = this.alt; });
  }
  update(dt) {
    const i = this.g.input, m = i.mouse, p = i.gamepad?.axes, d = (v = 0) => Math.abs(v) < .15 ? 0 : v;
    if (i.locked) { this.x += i.look.x * .0019; this.y -= i.look.y * .0019 * innerWidth / innerHeight; } else if ((m.x !== this.mx || m.y !== this.my) && this.finger === false) { this.x = m.x / innerWidth * 2 - 1; this.y = 1 - m.y / innerHeight * 2; }
    this.mx = m.x; this.my = m.y;
    const ax = klemm(i.axis('x') + d(p?.[2]), -1, 1), ay = klemm(i.axis('y') - d(p?.[3]), -1, 1), k = 1 - Math.exp(-dt * (ax || ay ? 7 : 16)), lauf = this.lauf = ax || ay ? Math.min(1, (this.lauf ?? 0) + dt / .5) : 0, f = (i.down('sprint') ? .4 : 1) * (i.klein ? .22 + .78 * lauf : 1); // Shift/LB: fein zielen. Steuerkreuz: antippen rückt ein Stück, halten wird schneller
    this.vx += (ax * this.v * f - this.vx) * k; this.vy += (ay * this.v * 1.25 * f - this.vy) * k; this.x = klemm(this.x + this.vx * dt, -this.rand, this.rand); this.y = klemm(this.y + this.vy * dt, -this.rand, this.rand);
    const h = i.down('fire') || i.down('jump') || this.finger !== false; this.gedrueckt = h && !this.halten; this.los = !h && this.halten; this.halten = h;
  }
  strahl(cam, ray) { ray.setFromCamera(V.set(this.x, this.y, 0), cam); return ray; }
}

/** Texte, die im Bild hochspringen oder als Sprechblase an einem Punkt kleben */
export class Texte {
  constructor(g, n = 16) {
    const css = '<style>.tfx b{position:absolute;left:0;top:0;white-space:nowrap;font:800 24px/1.1 "Trebuchet MS",system-ui,sans-serif;color:#fff;text-shadow:0 2px 0 #0008,0 0 8px #0009;will-change:transform;opacity:0}.tfx i{position:absolute;left:0;top:0;max-width:230px;width:max-content;font:600 15px/1.25 system-ui,sans-serif;font-style:normal;color:#26211c;background:#fff8e8;border-radius:14px;padding:7px 12px;box-shadow:0 3px 10px #0005;opacity:0;will-change:transform}.tfx i:after{content:"";position:absolute;left:50%;bottom:-8px;margin-left:-8px;border:8px solid transparent;border-bottom:0;border-top-color:#fff8e8}</style>';
    this.g = g; this.el = g.html(css); this.el.className = 'tfx'; const mk = (t) => { const e = document.createElement(t); this.el.append(e); return { e, t: 1, d: 1, p: new THREE.Vector3(), an: null }; };
    this.b = Array.from({ length: n }, () => mk('b')); this.i = Array.from({ length: 4 }, () => mk('i')); this.nb = this.ni = 0;
  }
  zahl(text, p, o = {}) { const b = this.b[this.nb++ % this.b.length]; b.p.copy(p); b.titel = null; b.t = 0; b.d = o.d ?? 1.1; b.gr = o.gr ?? 1; b.hub = o.hub ?? 70; b.e.textContent = text; b.e.style.color = o.farbe ?? '#fff'; b.e.style.fontSize = `${Math.round(24 * b.gr)}px`; b.dx = (Math.random() - .5) * 30; b.neu = true; b.R = null; return b; }
  /** Sprechblase; an = () => Vector3 folgt einem Punkt */
  blase(text, an, d = 1.8) { const b = this.i[this.ni++ % this.i.length]; b.t = 0; b.d = d; b.an = typeof an === 'function' ? an : null; if (!b.an) b.p.copy(an); b.e.textContent = text; b.neu = true; b.R = null; return b; }
  weg() { for (const b of [...this.b, ...this.i]) { b.t = b.d; b.e.style.opacity = 0; } }
  /** freie Höhe für ein neues Schild suchen: weicht allem aus, was gerade zu lesen ist. R = [links, rechts, oben, unten] im Bild */
  platz(b, x, y, bw, bh) {
    const H = innerHeight, auf = [...this.b, ...this.i].filter((q) => q !== b && q.R && q.t < q.d * .95); let gut = 0;
    for (const k of [0, -1, 1, -2, 2, -3, 3]) { const o = k * (bh * .6 + 6), l = x - bw / 2, r = x + bw / 2, u = y + o - bh / 2, v = y + o + bh / 2; if (u < 88 || v > H - 8 || auf.some((q) => l < q.R[1] && r > q.R[0] && u < q.R[3] && v > q.R[2])) continue; gut = o; break; }
    b.R = [x - bw / 2, x + bw / 2, y + gut - bh / 2, y + gut + bh / 2]; return gut;
  }
  update(dt, cam) {
    const w = innerWidth, h = innerHeight;
    for (const b of this.b) { if (b.t >= b.d) { if (b.on) { b.e.style.opacity = 0; b.on = false; } continue; } b.on = true; b.t += dt; const k = b.t / b.d, s = k < .12 ? .4 + k / .12 * .85 : 1.25 - Math.min(1, (k - .12) / .12) * .25; V.copy(b.p).project(cam); if (b.neu) { b.neu = false; b.w = b.e.offsetWidth; b.h = b.e.offsetHeight; b.oy = 0; const x = klemm((V.x + 1) * w / 2, b.w / 2 + 12, w - b.w / 2 - 12), y = klemm((1 - V.y) * h / 2 - b.hub, 88 + b.h / 2, h - b.h / 2 - 8); b.oy = this.platz(b, x, y, b.w, b.h) + y - ((1 - V.y) * h / 2 - b.hub); } b.e.style.opacity = V.z > 1 ? 0 : k > .7 ? (1 - k) / .3 : 1; b.e.style.transform = `translate(${klemm((V.x + 1) * w / 2 + b.dx * k, b.w / 2 + 12, w - b.w / 2 - 12)}px,${(1 - V.y) * h / 2 + b.oy - (1 - (1 - k) ** 3) * b.hub}px) translate(-50%,-50%) scale(${s.toFixed(3)})`; }
    for (const b of this.i) { if (b.t >= b.d) { if (b.on) { b.e.style.opacity = 0; b.on = false; } continue; } b.on = true; b.t += dt; const q = b.an?.(); if (q) b.p.copy(q); const s = Math.min(1, b.t / .12); V.copy(b.p).project(cam); b.e.style.opacity = V.z > 1 ? 0 : Math.min(1, (b.d - b.t) / .2); if (b.neu) { b.w = b.e.offsetWidth; b.h = b.e.offsetHeight; b.oy = 0; } const x = klemm((V.x + 1) * w / 2, b.w / 2 + 12, w - b.w / 2 - 12); let y = Math.max(86 + b.h * 1.15, (1 - V.y) * h / 2); if (b.neu) { b.neu = false; b.oy = this.platz(b, x, y - b.h * .65, b.w, b.h); } y += b.oy; b.R = [x - b.w / 2, x + b.w / 2, y - b.h * 1.15, y]; b.e.style.transform = `translate(${x}px,${y}px) translate(-50%,-115%) scale(${s.toFixed(3)})`; }
  }
}

/** Kleine Kugeln mit Schwerkraft (Tinte, Funken, Münzen, Splitter) in einem InstancedMesh; boden = y, auf dem sie verschwinden */
export class Tropfen {
  constructor(eltern, material, o = {}) { const g = o.geo ?? new THREE.IcosahedronGeometry(1, 1); this.n = o.n ?? 160; this.m = new THREE.InstancedMesh(g, material, this.n); this.m.frustumCulled = false; this.m.castShadow = false; eltern.add(this.m); this.p = Array.from({ length: this.n }, () => ({ t: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: 0, w: 0 })); this.i = 0; this.g = o.g ?? 9.8; this.boden = o.boden ?? 0; this.dreh = !!o.geo; this.null = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < this.n; i++) this.m.setMatrixAt(i, this.null); this.leer = true; this.m.visible = false; }
  spritz(p, n, o = {}) { const v = o.v ?? 3, N = o.n; for (let i = 0; i < n; i++) { const q = this.p[this.i++ % this.n]; q.p.copy(p); q.v.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize(); if (N && q.v.dot(N) < 0) q.v.reflect(N); q.v.multiplyScalar(v * (.35 + Math.random() * .9)); if (o.v0) q.v.add(o.v0); if (o.hoch) q.v.y += o.hoch * (.5 + Math.random() * .7); q.r = (o.r ?? .025) * (.5 + Math.random()); q.t = q.d = (o.d ?? .8) * (.6 + Math.random() * .7); q.w = Math.random() * 9; if (o.farbe) this.m.setColorAt((this.i - 1) % this.n, K.set(typeof o.farbe === 'function' ? o.farbe() : o.farbe)); } if (o.farbe && this.m.instanceColor) this.m.instanceColor.needsUpdate = true; this.leer = false; }
  update(dt) {
    if (this.leer) return; let an = false; this.m.visible = true;
    for (let i = 0; i < this.n; i++) { const q = this.p[i]; if (q.t <= 0) { this.m.setMatrixAt(i, this.null); continue; } an = true; q.t -= dt; q.v.y -= this.g * dt; q.p.addScaledVector(q.v, dt); if (q.p.y < this.boden) { if (this.dreh && q.v.y < -1) { q.p.y = this.boden; q.v.y *= -.4; q.v.x *= .6; q.v.z *= .6; } else q.t = Math.min(q.t, .05); }
      const v = q.v.length(), s = q.r * Math.min(1, q.t / q.d * 3); if (this.dreh) { q.w += dt * 9; Q.setFromAxisAngle(V.set(.6, .8, .2).normalize(), q.w); S.setScalar(s); } else { Q.setFromUnitVectors(Z, V.copy(q.v).normalize()); S.set(s, s, s * (1 + Math.min(3, v * .3))); } this.m.setMatrixAt(i, M.compose(q.p, Q, S)); }
    this.m.instanceMatrix.needsUpdate = true; if (!an) { this.leer = true; this.m.visible = false; }
  }
}

/** Weiche Rauchwölkchen (Sprites aus einem Vorrat) */
export class Rauch {
  constructor(eltern, tex, n = 26) { this.l = Array.from({ length: n }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; eltern.add(s); return { s, t: 1, d: 1, v: new THREE.Vector3(), r: 1 }; }); this.i = 0; }
  puff(p, o = {}) { for (let i = 0; i < (o.n ?? 6); i++) { const q = this.l[this.i++ % this.l.length]; q.s.position.copy(p).add(V.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(o.streu ?? .25)); q.v.set(Math.random() - .5, .4 + Math.random() * .6, (Math.random() - .5) * .4).multiplyScalar(o.v ?? .8); q.r = (o.r ?? .3) * (.7 + Math.random() * .6); q.t = 0; q.d = (o.d ?? .7) * (.7 + Math.random() * .6); q.a = o.a ?? .6; q.s.material.color.set(o.farbe ?? '#cfc6d8'); q.s.visible = true; } }
  update(dt) { for (const q of this.l) { if (!q.s.visible) continue; q.t += dt; const k = q.t / q.d; if (k >= 1) { q.s.visible = false; continue; } q.s.position.addScaledVector(q.v, dt); q.s.scale.setScalar(q.r * (.5 + k * 1.3)); q.s.material.opacity = q.a * (1 - k) * Math.min(1, k * 8); } }
  dispose() { for (const q of this.l) q.s.material.dispose(); }
}

/** Tintenflecke, die kleben bleiben, samt Laufnasen */
export class Flecken {
  constructor(eltern, texs, nasenTex, o = {}) {
    this.je = o.je ?? 40; const g = new THREE.PlaneGeometry(1, 1), mk = (map, n) => { const mat = new THREE.MeshStandardMaterial({ map, color: o.farbe ?? '#12153a', roughness: .58, envMapIntensity: .3, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, alphaTest: .05 }), m = new THREE.InstancedMesh(g, mat, n); for (let i = 0; i < n; i++) m.setMatrixAt(i, NULL); m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.renderOrder = 2; eltern.add(m); return m; };
    this.geo = g; this.m = texs.map((t) => mk(t, this.je)); this.n = this.m.map(() => 0); this.v = 0; this.nasen = mk(nasenTex, 60); this.nl = []; this.ni = 0; this.zahl = 0; this.wachsen = [];
  }
  /** p Punkt, N Normale, r Radius; nase: läuft herunter bis y */
  setze(p, N, r, o = {}) {
    const k = this.v++ % this.m.length, i = this.n[k]++ % this.je, m = this.m[k]; m.count = Math.max(m.count, i + 1); const q = { m, i, p: p.clone().addScaledVector(N, .006 + (this.v % 7) * .0006), q: new THREE.Quaternion().setFromUnitVectors(Z, N).multiply(new THREE.Quaternion().setFromAxisAngle(Z, Math.random() * 7)), r: r * 2, t: 0 };
    this.wachsen = this.wachsen.filter((w) => w.m !== m || w.i !== i); this.wachsen.push(q); if (!o.klein) this.zahl++;
    if (Math.abs(N.y) < .3 && r > .16) for (let a = 0, c = 1 + (Math.random() * 3 | 0); a < c; a++) { const L = Math.min(p.y - (o.bis ?? 0) - .04, r * (.8 + Math.random() * 2.2)); if (L < .1) continue; const j = this.ni++ % 60, s = (Math.random() - .5) * r * 1.1, t = V.crossVectors(Y, N).normalize(); this.nasen.count = Math.max(this.nasen.count, j + 1); this.nl = this.nl.filter((x) => x.j !== j); this.nl.push({ j, x: p.x + t.x * s + N.x * .006, y: p.y - r * .15, z: p.z + t.z * s + N.z * .006, w: .025 + Math.random() * .03, L, t: 0, v: .5 + Math.random() * .7, q: new THREE.Quaternion().setFromUnitVectors(Z, N) }); }
  }
  update(dt) {
    if (this.wachsen.length) { for (const w of this.wachsen) { w.t = Math.min(1, w.t + dt * 9); const s = w.r * (.35 + .65 * Math.sin(w.t * 1.9) / Math.sin(1.9)); w.m.setMatrixAt(w.i, M.compose(w.p, w.q, S.set(s, s, 1))); w.m.instanceMatrix.needsUpdate = true; } this.wachsen = this.wachsen.filter((w) => w.t < 1); }
    if (this.nl.length) { for (const a of this.nl) { a.t = Math.min(1, a.t + dt * a.v); const l = a.L * (1 - (1 - a.t) ** 2) + .02; this.nasen.setMatrixAt(a.j, M.compose(V.set(a.x, a.y - l / 2, a.z), a.q, S.set(a.w, l, 1))); } this.nasen.instanceMatrix.needsUpdate = true; this.nl = this.nl.filter((a) => a.t < 1); }
  }
  dispose() { for (const m of [...this.m, this.nasen]) { m.material.dispose(); m.dispose(); } }
}
