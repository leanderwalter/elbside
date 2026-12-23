// Bausteine für „Turmsprung“ und „Zielspringen“: Teilchen, Windstreifen, Flügelanzug, Gleitschirm, Wäsche, Höhenmesser und Anzeigen. Alles hängt an g.root und verschwindet mit dem Spiel.
import { t } from '../../core/i18n.js';
const TAU = Math.PI * 2, cl = (v, a, b) => v < a ? a : v > b ? b : v;

/** Leinwand-Textur; mal(c, w, h) malt */
export function bild(g, w, h, mal, o = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; mal(c.getContext('2d'), w, h); const x = new g.THREE.CanvasTexture(c); x.colorSpace = g.THREE.SRGBColorSpace; x.anisotropy = 4;
  if (o.rep) { x.wrapS = x.wrapT = g.THREE.RepeatWrapping; x.repeat.set(...o.rep); } g.off.push(() => x.dispose()); return x;
}
/** Material, das am Ende weggeräumt wird */
export function stoff(g, o) { const m = new g.THREE.MeshStandardMaterial({ roughness: .9, ...o }); g.off.push(() => m.dispose()); return m; }
/** im Winter bleibt auf diesem Stoff kein Schnee liegen (siehe gfx/welt.js): für alles, was fliegt, flattert oder gefunden werden muss */
export const trocken = (m) => { m.defines = { ...m.defines, BEWEGT: '' }; return m; };
export function flach(g, o) { const m = new g.THREE.MeshBasicMaterial(o); g.off.push(() => m.dispose()); return m; }
/** kariertes Tischtuch */
export const karo = (a = '#c8362c', b = '#f6efe0', n = 8) => (c, w, h) => { c.fillStyle = b; c.fillRect(0, 0, w, h); const s = w / n; c.fillStyle = a; c.globalAlpha = .5; for (let i = 0; i < n; i += 2) { c.fillRect(i * s, 0, s, h); c.fillRect(0, i * s, w, s); } c.globalAlpha = .1; c.fillStyle = '#6b1a14'; for (let i = 0; i < w; i += 3) c.fillRect(i, 0, 1, h); c.globalAlpha = 1; };

/** Geometrien zusammenfassen (nur position/normal/uv, optional Farbe je Teil) */
export function zusammen(THREE, teile) {
  const P = [], N = [], U = [], C = [], c = new THREE.Color();
  for (let [q, farbe] of teile) { q = q.index ? q.toNonIndexed() : q; const p = q.attributes.position, n = q.attributes.normal, u = q.attributes.uv; c.set(farbe ?? '#fff'); for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); U.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0); C.push(c.r, c.g, c.b); } q.dispose(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g;
}
export const kasten = (THREE, w, h, d, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) => { const q = new THREE.BoxGeometry(w, h, d); if (rx) q.rotateX(rx); if (rz) q.rotateZ(rz); if (ry) q.rotateY(ry); return q.translate(x, y, z); };

/** Teilchen in einem Zeichenaufruf */
export class Teilchen {
  constructor(g, n = 700) {
    const { THREE } = g; this.n = n; this.i = 0; this.p = new Float32Array(n * 3); this.c = new Float32Array(n * 4); this.s = new Float32Array(n); this.v = new Float32Array(n * 3); this.d = new Float32Array(n * 5); this.f = new THREE.Color(); // d: Alter, Dauer, Schwere, Luft, Größe
    const q = this.q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); q.setAttribute('farbe', new THREE.BufferAttribute(this.c, 4)); q.setAttribute('gr', new THREE.BufferAttribute(this.s, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { px: { value: 700 } }, vertexShader: 'attribute vec4 farbe; attribute float gr; uniform float px; varying vec4 vF; void main(){ vF=farbe; vec4 p=modelViewMatrix*vec4(position,1.); gl_PointSize=gr<=0.?0.:clamp(gr*px/-p.z,1.,220.); gl_Position=projectionMatrix*p; if(gr<=0.) gl_Position=vec4(2.,2.,2.,1.); }', fragmentShader: 'varying vec4 vF; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=vF.a*(1.-smoothstep(.55,1.,d)); if(a<.01) discard; gl_FragColor=vec4(vF.rgb,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
    g.off.push(() => m.dispose()); this.m = m; this.o = new THREE.Points(q, m); this.o.frustumCulled = false; this.o.renderOrder = 5; g.add(this.o);
  }
  eins(x, y, z, vx, vy, vz, o = {}) { const i = this.i = (this.i + 1) % this.n, j = i * 3, k = i * 5; this.p[j] = x; this.p[j + 1] = y; this.p[j + 2] = z; this.v[j] = vx; this.v[j + 1] = vy; this.v[j + 2] = vz; this.f.set(o.farbe ?? '#fff'); this.c[i * 4] = this.f.r; this.c[i * 4 + 1] = this.f.g; this.c[i * 4 + 2] = this.f.b; this.c[i * 4 + 3] = o.a ?? 1; this.s[i] = o.gr ?? .14; this.d[k] = 0; this.d[k + 1] = o.dauer ?? .9; this.d[k + 2] = o.g ?? 6; this.d[k + 3] = o.luft ?? 1.5; this.d[k + 4] = o.gr ?? .14; this.wachs ??= new Float32Array(this.n); this.wachs[i] = o.wachs ?? 0; this.a0 ??= new Float32Array(this.n); this.a0[i] = o.a ?? 1; }
  /** Stoß aus n Teilchen */
  stoss(x, y, z, n, o = {}) { const F = o.farben ?? ['#fff'], v = o.v ?? 5; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, b = Math.acos(Math.random() * 2 - 1), r = v * (.35 + Math.random() * .65); this.eins(x, y, z, Math.sin(b) * Math.cos(a) * r + (o.vx ?? 0), Math.cos(b) * r + (o.vy ?? 0), Math.sin(b) * Math.sin(a) * r + (o.vz ?? 0), { ...o, farbe: F[i % F.length], gr: (o.gr ?? .14) * (.6 + Math.random() * .8), dauer: (o.dauer ?? .9) * (.6 + Math.random() * .6) }); } }
  schritt(dt) {
    const { p, v, d, s, c } = this; let an = false; for (let i = 0; i < this.n; i++) { if (s[i] <= 0) continue; const k = i * 5, j = i * 3; d[k] += dt; const q = d[k] / d[k + 1]; if (q >= 1) { s[i] = 0; an = true; continue; } an = true; const l = Math.exp(-d[k + 3] * dt); v[j] *= l; v[j + 1] = v[j + 1] * l - d[k + 2] * dt; v[j + 2] *= l; p[j] += v[j] * dt; p[j + 1] += v[j + 1] * dt; p[j + 2] += v[j + 2] * dt; s[i] = d[k + 4] * (1 + this.wachs[i] * q); c[i * 4 + 3] = this.a0[i] * Math.min(1, (1 - q) * 2, q * 12); }
    if (an) { this.q.attributes.position.needsUpdate = this.q.attributes.farbe.needsUpdate = this.q.attributes.gr.needsUpdate = true; } this.o.visible = an;
  }
}

/** Windstreifen: Striche, die in der Welt stehen und deshalb am Auge vorbeiziehen */
export class Streifen {
  constructor(g, n = 90, r = 16) {
    const { THREE } = g; this.g = g; this.n = n; this.r = r; this.P = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) this.P[i] = (Math.random() * 2 - 1) * r;
    const q = new THREE.BoxGeometry(1, 1, 1), m = flach(g, { color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, fog: false }); this.m = new THREE.InstancedMesh(q, m, n); this.m.frustumCulled = false; this.m.renderOrder = 4; g.add(this.m); this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.Z = new THREE.Vector3(0, 0, 1); this.a = new THREE.Vector3(); this.b = new THREE.Vector3(); this.c = new THREE.Vector3();
  }
  /** v: Geschwindigkeit (Vector3), stark 0..1 */
  schritt(cam, v, stark) {
    const L = v.length(); this.m.material.opacity += (stark * .5 - this.m.material.opacity) * .15; this.m.visible = this.m.material.opacity > .01; if (!this.m.visible) return;
    const { r, P } = this, k = 2 * r; this.b.copy(v).normalize(); this.Q.setFromUnitVectors(this.Z, this.b); const len = cl(L * .035, .25, 2.4), c = cam.position;
    for (let i = 0; i < this.n; i++) { const j = i * 3; let x = P[j] - c.x, y = P[j + 1] - c.y, z = P[j + 2] - c.z; x -= k * Math.round(x / k); y -= k * Math.round(y / k); z -= k * Math.round(z / k); P[j] = c.x + x; P[j + 1] = c.y + y; P[j + 2] = c.z + z; const d = Math.hypot(x, y, z), w = d < 2.2 ? 0 : .007 + d * .0011; this.a.set(P[j], P[j + 1], P[j + 2]); this.c.set(w, w, len); this.M.compose(this.a, this.Q, this.c); this.m.setMatrixAt(i, this.M); } this.m.instanceMatrix.needsUpdate = true;
  }
}

/** Flügelanzug in Bauchlage (Kopf nach -z, Rücken oben), Ursprung in der Körpermitte. flattern(zeit, stärke, neigung) */
export function anzug(g, tex) {
  const { THREE } = g, NX = 12, NZ = 12, q = new THREE.PlaneGeometry(1, 1, NX, NZ).rotateX(-Math.PI / 2), p = q.attributes.position, base = [];
  const breit = (w) => w < .14 ? .28 + w / .14 * .74 : w < .62 ? 1.02 - ((w - .14) / .48) ** 1.25 * .74 : .28 + ((w - .62) / .38) ** 1.1 * .2; // Kopf..Füße
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, w = p.getZ(i) + .5, b = breit(w), x = u * b, z = -.62 + w * 1.52; base.push(x, .17 - Math.abs(u) ** 2 * .16 - Math.max(0, w - .7) * .12, z, Math.abs(u), w); p.setXYZ(i, x, base[i * 5 + 1], z); }
  q.computeVertexNormals(); const m = new THREE.Mesh(q, trocken(stoff(g, { map: tex, side: THREE.DoubleSide }))); m.castShadow = true; m.frustumCulled = false;
  m.userData.flattern = (zeit, s, phi = 0) => { for (let i = 0; i < p.count; i++) { const k = i * 5, u = base[k + 3], w = base[k + 4]; p.setY(i, base[k + 1] + (Math.sin(zeit * 31 + base[k] * 5 + w * 9) * .035 + Math.sin(zeit * 17 - w * 14) * .03) * s * (u * .8 + w * .35) + s * u * .05 + phi * base[k] * .06); } p.needsUpdate = true; if (g.ctx.time.frame % 3 === 0) q.computeVertexNormals(); };
  return m;
}

/** Gleitschirm (Matratze) mit Leinen, Ursprung bei den Schultern des Springers. o {tex | farben, spann, hoch}. auf(0..1) und steuern(brems, quer, zeit) */
export function schirm(g, o = {}) {
  const { THREE } = g, C = 9, S = 6, span = o.spann ?? 7.4, H = o.hoch ?? 5.4, pos = [], uv = [], col = [], ix = [], G = new THREE.Group(), c = new THREE.Color(), F = o.farben, base = [];
  const P = (u, w, low) => { const a = u * 1.02, R = span / 1.9, zell = Math.abs(((u + 1) / 2 * C) % 1 - .5) * 2, bauch = low ? 0 : .13 * (1 - zell ** 2.5), th = low ? 0 : (.12 + .36 * Math.sin(Math.PI * Math.min(1, w * 1.12 + .1))), r = R + th + bauch, tief = (o.tief ?? 2.75) * (1 - .3 * u * u); return [Math.sin(a) * r, H - R + Math.cos(a) * r - w * w * .3, (w - .36) * tief]; };
  const NU = C * 4;
  for (const low of [0, 1]) { const off = pos.length / 3; for (let i = 0; i <= NU; i++) for (let j = 0; j <= S; j++) { const u = i / NU * 2 - 1, w = j / S; pos.push(...P(u, w, low)); base.push(w, low); uv.push(i / NU * 2.6, w); if (F) c.set(F[Math.min(C - 1, Math.floor(i / NU * C)) % F.length]); else c.set('#fff'); if (low) c.multiplyScalar(.7); col.push(c.r, c.g, c.b); } for (let i = 0; i < NU; i++) for (let j = 0; j < S; j++) { const a = off + i * (S + 1) + j, b = a + S + 1; if (low) ix.push(a, a + 1, b, b, a + 1, b + 1); else ix.push(a, b, a + 1, b, b + 1, a + 1); } }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); q.setIndex(ix); q.computeVertexNormals();
  const m = new THREE.Mesh(q, stoff(g, { map: o.tex ?? null, vertexColors: true, side: THREE.DoubleSide, roughness: .8, emissive: '#ffffff', emissiveMap: o.tex ?? null, emissiveIntensity: .07 })); m.castShadow = true; m.frustumCulled = false; G.add(m);
  if (o.spitze) { const sp = []; for (let i = 0; i < 54; i++) { const a = P(i / 54 * 2 - 1, 1, 1), b = P((i + 1) / 54 * 2 - 1, 1, 1), k = P((i + .5) / 54 * 2 - 1, 1, 1); sp.push(...a, ...b, k[0], k[1] - .2, k[2] + .12); } const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); e.computeVertexNormals(); G.add(new THREE.Mesh(e, stoff(g, { color: '#fffaf0', side: THREE.DoubleSide }))); } // Häkelspitze
  const L = []; for (let i = 0; i <= C; i++) { const u = i / C * 2 - 1, s = u < 0 ? -1 : 1; for (const w of [.06, .45, .85]) L.push(...P(u, w, 1), s * .22, .1, w < .3 ? -.08 : w < .6 ? 0 : .1); } const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); const lm = new THREE.LineBasicMaterial({ color: '#3d382f', transparent: true, opacity: .5 }); g.off.push(() => lm.dispose()); G.add(new THREE.LineSegments(lg, lm));
  const p = q.attributes.position; G.visible = false;
  G.userData = { auf: 0, schritt(dt, zeit, brems = 0, quer = 0) { const d = this; if (!G.visible) return; const a = d.auf, e = a < 1 ? 1 - Math.pow(1 - a, 2.4) * Math.cos(a * 10) : 1; G.scale.set(Math.max(.04, e) * (1 + Math.sin(zeit * 6) * .004), .45 + .55 * Math.min(1, a * 1.6), .35 + .65 * a); for (let i = 0; i < p.count; i++) { const w = base[i * 2]; if (w > .6) { const x = pos[i * 3], z = Math.max(0, w - .6) / .4, b = cl(brems + quer * Math.sign(x) * .7, 0, 1.2); p.setY(i, pos[i * 3 + 1] - z * z * b * .75 + Math.sin(zeit * 13 + x * 2.2) * .018 * z); p.setZ(i, pos[i * 3 + 2] - z * z * b * .22); } } p.needsUpdate = true; } };
  return G;
}

/** Wäscheformen als flache, leicht gewellte Netze; Aufhängung bei y = 0, hängt nach unten. -> {hemd, hose, socke, schluepfer, kleid, laken, handtuch} */
export const WAESCHE = ['hemd', 'hose', 'socke', 'schluepfer', 'kleid', 'laken'];
export function waesche(THREE) {
  const F = {
    hemd: [[-.2, 0], [-.62, -.16], [-.52, -.42], [-.31, -.32], [-.31, -.92], [.31, -.92], [.31, -.32], [.52, -.42], [.62, -.16], [.2, 0], [.09, -.09], [-.09, -.09]],
    hose: [[-.3, 0], [-.37, -1.12], [-.08, -1.12], [0, -.42], [.08, -1.12], [.37, -1.12], [.3, 0]],
    socke: [[-.13, 0], [-.13, -.42], [-.2, -.54], [-.12, -.66], [.24, -.64], [.31, -.54], [.13, -.42], [.13, 0]],
    schluepfer: [[-.56, 0], [-.6, -.3], [-.34, -.42], [-.12, -.62], [.12, -.62], [.34, -.42], [.6, -.3], [.56, 0]],
    kleid: [[-.16, 0], [-.3, -.06], [-.24, -.42], [-.52, -1.2], [.52, -1.2], [.24, -.42], [.3, -.06], [.16, 0], [0, -.13]],
    laken: [[-1, 0], [-1.02, -1.75], [1.02, -1.75], [1, 0]],
  }, out = {};
  for (const [k, pts] of Object.entries(F)) {
    const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))); let q = new THREE.ShapeGeometry(s); q = feiner(THREE, feiner(THREE, k === 'laken' ? feiner(THREE, q) : q)); const p = q.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, Math.sin(x * 7 + y * 3) * .045 * (-y + .15) + Math.sin(y * 6) * .03); } q.computeVertexNormals(); out[k] = q;
  } return out;
}
function feiner(THREE, q) { q = q.index ? q.toNonIndexed() : q; const p = q.attributes.position, o = [], v = (i) => [p.getX(i), p.getY(i), p.getZ(i)], m = (a, b) => a.map((x, i) => (x + b[i]) / 2); for (let i = 0; i < p.count; i += 3) { const a = v(i), b = v(i + 1), c = v(i + 2), d = m(a, b), e = m(b, c), f = m(c, a); for (const t of [[a, d, f], [d, b, e], [f, e, c], [d, e, f]]) for (const w of t) o.push(...w); } const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.Float32BufferAttribute(o, 3)); r.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(o.length / 3 * 2).fill(0), 2)); r.computeVertexNormals(); return r; }

/** Zielscheibe aus Ringen am Boden, folgt dem Gelände. r = Außenradius */
export function zielscheibe(g, r, farben) {
  const { THREE } = g, tex = bild(g, 512, 512, (c) => { const n = farben.length; for (let i = 0; i < n; i++) { c.fillStyle = farben[i]; c.beginPath(); c.arc(256, 256, 254 * (1 - i / n), 0, TAU); c.fill(); } c.globalAlpha = .12; c.strokeStyle = '#000'; c.lineWidth = 3; for (let i = 0; i < 12; i++) { c.beginPath(); c.moveTo(256, 256); c.lineTo(256 + Math.cos(i / 12 * TAU) * 254, 256 + Math.sin(i / 12 * TAU) * 254); c.stroke(); } c.globalAlpha = 1; });
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 48).rotateX(-Math.PI / 2), trocken(stoff(g, { map: tex, transparent: true, roughness: .95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, alphaTest: .4 }))); m.receiveShadow = true; g.add(m); return m;
}

/** Anzeigen über dem Bild: Höhenmesser (Rundinstrument), Kombo, hochspringende Zahlen, große Rufe, Bettlaken vor den Augen */
export class Anzeige {
  /** o {max: Vollausschlag m, zonen: [[von, bis, farbe], ...], einheit} */
  constructor(g, o) {
    this.g = g; this.o = o; const arc = (a, b, r) => { const p = (v) => { const w = (v / o.max * 300 - 150) * Math.PI / 180; return [60 + Math.sin(w) * r, 60 - Math.cos(w) * r]; }, [x, y] = p(a), [X, Y] = p(b); return `M${x} ${y}A${r} ${r} 0 ${(b - a) / o.max * 300 > 180 ? 1 : 0} 1 ${X} ${Y}`; };
    const st = o.striche ?? 10; let tick = ''; for (let i = 0; i <= st; i++) { const w = (i / st * 300 - 150) * Math.PI / 180, s = Math.sin(w), c = -Math.cos(w); tick += `<line x1="${60 + s * 44}" y1="${60 + c * 44}" x2="${60 + s * 50}" y2="${60 + c * 50}" stroke="#3b342a" stroke-width="2"/>` + (i % (o.zahl ?? 2) === 0 ? `<text x="${60 + s * 34}" y="${63.5 + c * 34}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#3b342a">${o.text ? o.text(i / st * o.max) : Math.round(i / st * o.max)}</text>` : ''); }
    const d = this.el = g.html(`<style>
      .fl-uhr{position:absolute;right:22px;bottom:26px;width:138px;height:138px;filter:drop-shadow(0 4px 10px #0006)}
      .fl-ko{position:absolute;left:50%;bottom:7%;transform:translateX(-50%);text-align:center;font:800 40px/1 var(--schrift-plakat,system-ui);color:#ffe08a;text-shadow:0 2px 0 #5a2b10,0 3px 14px #000a;opacity:0;transition:opacity .2s}
      .fl-ko i{display:block;height:6px;width:130px;margin:7px auto 0;border-radius:4px;background:#0007;overflow:hidden}.fl-ko i b{display:block;height:100%;background:linear-gradient(90deg,#ffb347,#ffe08a)}
      .fl-ko.hopp span{animation:flh .28s}@keyframes flh{0%{transform:scale(1.7)}100%{transform:scale(1)}}.fl-ko span{display:inline-block}
      .fl-z{position:absolute;left:0;top:0;font:800 25px/1 var(--schrift-plakat,system-ui);white-space:nowrap;text-shadow:0 2px 0 #0008,0 0 12px #0008;opacity:0;will-change:transform,opacity}
      .fl-gr{position:absolute;left:50%;top:24%;transform:translate(-50%,-50%);text-align:center;font:800 46px/1.08 var(--schrift-plakat,system-ui);color:#fff;text-shadow:0 3px 0 #0007,0 4px 22px #000b;opacity:0;width:90%}.fl-gr small{display:block;font-size:21px;font-weight:600;margin-top:8px;opacity:.95}
      .fl-gr.an{animation:flg var(--d,1.6s) both}@keyframes flg{0%{opacity:0;transform:translate(-50%,-50%) scale(1.8)}9%{opacity:1;transform:translate(-50%,-50%) scale(.96)}14%{transform:translate(-50%,-50%) scale(1)}80%{opacity:1}100%{opacity:0;transform:translate(-50%,-62%)}}
      .fl-la{position:absolute;inset:-12%;opacity:0;background:radial-gradient(ellipse at 50% 55%,#f4efe4 0 22%,#e6dfd0 40%,#f7f3ea 58%,#ddd5c4 78%,#f2ecdf);transform:translateY(-105%) rotate(3deg)}.fl-la.an{animation:fll 1.25s cubic-bezier(.3,.1,.5,1) both}@keyframes fll{0%{opacity:.98;transform:translate(0,-60%) rotate(4deg) scale(1.1)}12%{opacity:.96;transform:translate(0,0) rotate(-1deg)}48%{opacity:.93;transform:translate(2%,3%) rotate(2deg)}100%{opacity:.6;transform:translate(26%,-118%) rotate(24deg) scale(.7)}}
      .fl-ti{position:absolute;left:50%;bottom:19%;transform:translateX(-50%);font:600 19px/1.3 var(--schrift-text,system-ui);background:#201a14c9;padding:8px 16px;border-radius:10px;opacity:0;transition:opacity .2s;white-space:nowrap}.fl-ti kbd{font:700 16px var(--schrift-text,system-ui);background:#fff;color:#222;border-radius:5px;padding:2px 8px;margin-right:6px}
      .fl-rand{position:absolute;inset:0;opacity:0;box-shadow:inset 0 0 150px 40px #d8541e}</style>
      <div class="fl-rand"></div><div class="fl-la"></div>
      <svg class="fl-uhr" viewBox="0 0 120 120"><circle cx="60" cy="60" r="58" fill="#2a251e"/><circle cx="60" cy="60" r="54" fill="#f3ead7"/>${(o.zonen ?? []).map(([a, b, f]) => `<path d="${arc(a, b, 47)}" stroke="${f}" stroke-width="7" fill="none" opacity=".85"/>`).join('')}${tick}<text class="h" x="60" y="80.5" text-anchor="middle" font-size="13.5" font-weight="800" fill="#3b342a"></text><g class="n"><path d="M57.4 66L60 16L62.6 66Z" fill="#c8362c"/></g><circle cx="60" cy="60" r="5" fill="#2a251e"/></svg>
      <div class="fl-ko"><span></span><i><b></b></i></div><div class="fl-gr"></div><div class="fl-ti"></div>`);
    const q = (s) => d.querySelector(s); this.nadel = q('.n'); this.h = q('.h'); this.ko = q('.fl-ko'); this.koS = q('.fl-ko span'); this.koB = q('.fl-ko b'); this.gr = q('.fl-gr'); this.la = q('.fl-la'); this.ti = q('.fl-ti'); this.rand = q('.fl-rand'); this.uhr = q('.fl-uhr'); this.z = []; this.zi = 0; this.v = new g.THREE.Vector3(); this.a = 0;
    for (let i = 0; i < 12; i++) { const e = document.createElement('div'); e.className = 'fl-z'; d.append(e); this.z.push({ e, t: 9, x: 0, y: 0 }); }
  }
  hoehe(h) { this.a += (cl(h, 0, this.o.max) - this.a) * .35; this.nadel?.setAttribute('transform', `rotate(${(this.a / this.o.max * 300 - 150).toFixed(1)} 60 60)`); const s = Math.max(0, Math.round(h)) + ' m'; if (s !== this.hs) this.h.textContent = this.hs = s; }
  kombo(n, rest) { if (n !== this.kn) { this.koS.textContent = 'x' + n; this.ko.classList.remove('hopp'); if (n > (this.kn ?? 1)) { void this.ko.offsetWidth; this.ko.classList.add('hopp'); } this.kn = n; } this.ko.style.opacity = n > 1 ? 1 : 0; this.koB.style.width = cl(rest * 100, 0, 100) + '%'; }
  /** Zahl springt an der Weltstelle p hoch (oder {sx, sy} 0..1 im Bild) */
  zahl(text, p, farbe = '#fff', gr = 1) { const z = this.z[this.zi = (this.zi + 1) % this.z.length], W = innerWidth, H = innerHeight; if (p?.sx != null) { z.x = p.sx * W; z.y = p.sy * H; } else { this.v.copy(p).project(this.g.ctx.camera); z.x = cl((this.v.x * .5 + .5) * W, 60, W - 160); z.y = cl((-this.v.y * .5 + .5) * H, 70, H - 120); if (this.v.z > 1) { z.x = W / 2; z.y = H * .45; } } z.x += (this.zi % 3 - 1) * 34; z.y -= this.zi % 2 * 18; z.t = 0; z.gr = gr; z.e.textContent = t(text); z.e.style.color = farbe; }
  gross(text, unter = '', sek = 1.6, farbe = '#fff') { this.gr.innerHTML = t(text) + (unter ? `<small>${t(unter)}</small>` : ''); this.gr.style.color = farbe; this.gr.style.setProperty('--d', sek + 's'); this.gr.classList.remove('an'); void this.gr.offsetWidth; this.gr.classList.add('an'); }
  tipp(taste, text) { const s = text ? (taste ? `<kbd>${t(taste)}</kbd>` : '') + t(text) : ''; if (s !== this.ts) { this.ts = s; if (s) this.ti.innerHTML = s; this.ti.style.opacity = s ? 1 : 0; } }
  laken() { this.la.classList.remove('an'); void this.la.offsetWidth; this.la.classList.add('an'); }
  schritt(dt) { for (const z of this.z) { if (z.t > 1.05) { if (z.an) { z.e.style.opacity = 0; z.an = false; } continue; } z.an = true; z.t += dt; const k = z.t / 1.05, s = (k < .12 ? .6 + k / .12 * .7 : 1.3 - Math.min(.3, (k - .12) * 2)) * z.gr; z.e.style.opacity = k > .6 ? (1 - k) / .4 : 1; z.e.style.transform = `translate(${z.x}px,${z.y - 80 * k}px) translate(-50%,-50%) scale(${s})`; } }
}
