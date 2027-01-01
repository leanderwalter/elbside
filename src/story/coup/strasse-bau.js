// Bauten und Kleinteile der Szene „strasse“: der Weg auf der B 2, die unfertige Auffahrt (Schanze), Fässer und Reifen, rote Zielkreise.
//   b2Weg(ctx) → Weg mit .gleis(w) (Meter auf Gleis 1 neben Wegmeter w)      schanze(K, weg, w) → { fuss, kante, ort(u) , weg() }
//   Ladung(K): wirf(art, p, v) , update(dt, k) , liste        Kreise(K): neu(x, y, z, r, dauer) , update(dt)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Weg } from '../story-jagd.js';
const { sin, cos, atan2, hypot, min, max, abs, random, PI } = Math, rr = (a, b) => a + random() * (b - a), klemm = (v, a, b) => v < a ? a : v > b ? b : v;

/** Fahrbahn der B 2 Richtung Norden, Kanten aus data/roads.json in Fahrtrichtung */
const KANTEN = [44, 67, 22, 23, 24, 25, 58, 41, 62, 45, 18, 19, 32, 12, 35, 37, 46, 51, 49, 47, 17];
export function b2Weg(ctx) {
  const E = ctx.world.roads.edges, roh = []; let len = 0;
  for (const i of KANTEN) { const p = E[i].p, q = []; for (let k = 0; k < p.length; k += 2) q.push({ x: p[k], z: p[k + 1] }); const l = roh[roh.length - 1]; if (l && hypot(q[0].x - l.x, q[0].z - l.z) > hypot(q[q.length - 1].x - l.x, q[q.length - 1].z - l.z)) q.reverse(); for (const o of q) { const v = roh[roh.length - 1]; if (v && hypot(o.x - v.x, o.z - v.z) < .3) continue; if (v) len += hypot(o.x - v.x, o.z - v.z); roh.push(o); } }
  // alle 6 m ein Punkt, Knicke weich: sonst wackeln alle, die dem Weg folgen
  const g = new Weg(roh), n = Math.floor(g.len / 6), P = Array.from({ length: n + 1 }, (_, i) => g.at(i * 6)), w = new Weg(P.map((q, i) => { let x = 0, z = 0, m = 0; for (let k = -3; k <= 3; k++) { const o = P[klemm(i + k, 0, n)]; x += o.x; z += o.z; m++; } return i < 3 || i > n - 3 ? q : { x: x / m, z: z / m }; }));
  const T = ctx.trains.tracks[1].main, o = {}; let s = 0; const G = w.p.map((q, i) => { const r = T.project(q.x, q.z, i ? max(0, s - 30) : 300, i ? s + 60 : 1200, o); s = r?.s ?? o.s ?? s; return s; });
  w.gleis = (m) => { let i = 1; const l = w.l; m = klemm(m, 0, w.len); i = klemm(Math.floor(m / 6) - 2, 1, l.length - 1); while (i < l.length - 1 && l[i] < m) i++; const a = l[i - 1]; return G[i - 1] + (G[i] - G[i - 1]) * (m - a) / (l[i] - a || 1); };
  /** Punkt d Meter rechts vom Weg */
  w.neben = (m, d) => { const q = w.at(m); return { x: q.x + cos(q.heading) * d, z: q.z - sin(q.heading) * d, h: q.heading }; };
  return w;
}

const farbe = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(c); for (let i = 0; i < n; i++) { a[i * 3] = k.r; a[i * 3 + 1] = k.g; a[i * 3 + 2] = k.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const box = (b, h, t, x, y, z, c, ry = 0, rx = 0) => farbe(new THREE.BoxGeometry(b, h, t).rotateX(rx).rotateY(ry).translate(x, y, z), c);
const netz = (l, o = {}) => { const g = mergeGeometries(l.map((x) => x.index ? x.toNonIndexed() : x)); for (const x of l) x.dispose(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, ...o })); m.castShadow = m.receiveShadow = true; return m; };
function tafel(b, h, mal, { hell = false } = {}) { const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / b); mal(c.getContext('2d'), c.width, c.height); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(b, h), hell ? new THREE.MeshBasicMaterial({ map: t }) : new THREE.MeshStandardMaterial({ map: t, roughness: .6, emissive: '#fff', emissiveMap: t, emissiveIntensity: .22 })); return m; }
const los = (o) => { o.removeFromParent(); o.traverse((c) => { c.geometry?.dispose(); if (c.material) { c.material.map?.dispose(); c.material.dispose(); } }); };

export const RAMPE = { l: 19, b: 5.2, h: 4.7, exp: 1.45 };
/** Die Auffahrt, die nie fertig wurde: Beton auf Gerüst, hört mitten in der Luft auf. Fuß bei Wegmeter w, dreht schräg nach rechts zum Gleis. Davor Leitbaken, die nach rechts drängen, Bautafel und Blinkpfeile */
export function schanze(K, weg, w) {
  const { ctx } = K, g = new THREE.Group(), F = weg.neben(w, 2.6), h = F.h - .36, y0 = ctx.world.height(F.x, F.z) + .06, { l, b, h: H, exp } = RAMPE, fx = -sin(h), fz = -cos(h), hoehe = (u) => H * max(0, u) ** exp; g.name = 'schanze';
  const ort = (u, v = new THREE.Vector3()) => v.set(F.x + fx * l * u, y0 + (u < 0 ? 0 : hoehe(u)), F.z + fz * l * u);
  // im Maß der Rampe: vorn = −z
  const r = new THREE.Group(); r.position.set(F.x, y0, F.z); r.rotation.y = h; g.add(r); const n = 14, T = [], S = [];
  for (let i = 0; i < n; i++) {
    const a = i / n, c = (i + 1) / n, ya = hoehe(a), yc = hoehe(c), dz = l / n, st = atan2(yc - ya, dz), L = hypot(dz, yc - ya) + .04, z = -(a + c) / 2 * l, y = (ya + yc) / 2; T.push(box(b, .3, L, 0, y - .15, z, i % 7 === 6 ? '#8d8c88' : '#77777a', 0, st));
    for (const s of [-1, 1]) { T.push(box(.22, .34, L, s * (b / 2 + .06), y + .02, z, i % 2 ? '#e9e4d8' : '#e0632a', 0, st)); if (i > 2) { const t = y + 2.2; for (const zz of i % 3 ? [] : [0]) { T.push(box(.12, t, .12, s * (b / 2 - .3), y - .3 - t / 2, z + zz, '#a8adb0')); if (i > 5) T.push(box(b - .6, .09, .09, 0, y * .5 - .1, z, '#a8adb0')); } } }
    if (i > 1) S.push(box(.34, .02, L * .62, -.5, y + .012, z, '#ffd23c', .62, st), box(.34, .02, L * .62, .5, y + .012, z, '#ffd23c', -.62, st));
  }
  for (let i = 0; i < 9; i++) T.push(box(.04, .04, rr(.6, 1.3), -b / 2 + .4 + i * (b - .8) / 8, H - .14 + rr(-.05, .05), -l - .4, '#7a4a30', rr(-.2, .2), .3)); T.push(box(b + 3, .9, 6, 0, -.2, -l * .72, '#7b6448'), box(b + 1.6, .8, 5, 0, .45, -l * .8, '#866d4e'), box(b, .5, 3.5, .3, 1, -l * .84, '#7b6448', .1));
  r.add(netz(T)); const pf = netz(S, { emissive: '#ffb820', emissiveIntensity: .75 }); pf.castShadow = false; r.add(pf);
  // Leitbaken: drängen über 110 m nach rechts
  const B = []; for (let i = 0; i < 17; i++) { const u = i / 16, q = weg.neben(w - 118 + u * 120, -4.4 + 4.1 * min(1, u * 1.15)), y = K.boden(q.x, q.z), k = [box(.34, 1.05, .05, 0, .72, 0, '#e9e4d8'), box(.4, .1, .4, 0, .05, 0, '#26282a')]; for (let j = 0; j < 3; j++) k.push(box(.36, .17, .06, 0, .4 + j * .32, 0, '#e0532a', 0, 0)); for (const x of k) B.push(x.rotateY(q.h).translate(q.x, y, q.z)); } g.add(netz(B, { emissive: '#e0532a', emissiveIntensity: .1 }));
  // Bautafel rechts am Rand
  const q = weg.neben(w - 62, 7.2), y = K.boden(q.x, q.z), t = tafel(5.4, 3.3, (c, W, Hh) => { c.fillStyle = '#f4efe2'; c.fillRect(0, 0, W, Hh); c.fillStyle = '#1d4f7c'; c.fillRect(0, 0, W, 78); c.fillStyle = '#fff'; c.font = '900 46px sans-serif'; c.fillText('AUFFAHRT B 2 neu', 26, 55); c.fillStyle = '#1b1c1e'; c.font = '700 34px sans-serif'; c.fillText('Fertigstellung:', 26, 132); let x = 26; for (const [j, weg_] of [['2019', 1], ['2022', 1], ['2025', 1], ['bald', 0]]) { c.fillStyle = weg_ ? '#555' : '#c2321d'; c.font = '900 50px sans-serif'; c.fillText(j, x, 194); if (weg_) { c.strokeStyle = '#c2321d'; c.lineWidth = 7; c.beginPath(); c.moveTo(x - 6, 184); c.lineTo(x + 108, 168); c.stroke(); } x += 122; } c.fillStyle = '#1b1c1e'; c.font = '600 29px sans-serif'; c.fillText('Es fehlt nur noch das Ende.', 26, 262); }); t.position.set(q.x, y + 3.3, q.z); t.rotation.y = q.h + .25; g.add(t);
  const pf2 = []; for (const s of [-2.3, 2.3]) pf2.push(box(.12, 3.4, .12, s * cos(q.h + .25), 1.7, -s * sin(q.h + .25), '#8b8f92')); const m2 = netz(pf2); m2.position.set(q.x, y, q.z); g.add(m2);
  // Blinkpfeile
  const pfeile = [-150, -96, -30].map((d, i) => { const a = weg.neben(w + d, i < 2 ? -5.4 : -3.6), m = tafel(2.6, 1.7, (c, W, Hh) => { c.fillStyle = '#15171a'; c.fillRect(0, 0, W, Hh); c.fillStyle = '#ffb21e'; for (const [x, z] of [[70, 0], [140, 0], [210, 0], [280, 0], [350, 0], [420, 0], [360, -55], [360, 55], [300, -110], [300, 110]]) { c.beginPath(); c.arc(x + 10, Hh / 2 + z, 25, 0, 7); c.fill(); } }, { hell: true }); m.position.set(a.x, K.boden(a.x, a.z) + 2, a.z); m.rotation.y = a.h; g.add(m); return m; });
  K.wurzel.add(g); const frei = []; for (const [u, R] of [[-2.2, 12], [0, 13], [1, 14], [2, 14]]) { const p = ort(u); frei.push(ctx.vegetation?.clear?.(p.x, p.z, R)); }
  return { g, h, fx, fz, l, y0, ort, fuss: ort(0), kante: ort(1), w, steig: atan2(H * exp, l), blink(z) { const an = z % .9 < .55; for (const p of pfeile) p.material.color.setScalar(an ? 2.2 : .16); }, weg() { los(g); for (const f of frei) f?.(); } };
}

/** Kleiner Starenkasten */
export function blitzer(K, weg, w) { const q = weg.neben(w, 5.6), m = netz([box(.5, 1.5, .5, 0, .75, 0, '#7d8285'), box(.62, .95, .62, 0, 1.95, 0, '#8d9396'), box(.4, .26, .06, 0, 2.12, .32, '#15171a'), box(.4, .2, .06, 0, 1.75, .32, '#b7352a')]); m.position.set(q.x, K.boden(q.x, q.z), q.z); m.rotation.y = q.h; K.wurzel.add(m); return { p: m.position, w, weg: () => los(m) }; }

/** Fässer (rot = knallt, blau = scheppert) und Reifen: eigene kleine Rechnung, rollen und hüpfen über die Straße */
export class Ladung {
  constructor(K) {
    this.K = K; this.liste = []; this.g = new THREE.Group(); K.wurzel.add(this.g); const fass = (a, b) => { const l = [farbe(new THREE.CylinderGeometry(.31, .31, .92, 14), a), farbe(new THREE.CylinderGeometry(.325, .325, .2, 14), b)]; for (const y of [-.44, -.2, .2, .44]) l.push(farbe(new THREE.CylinderGeometry(.335, .335, .045, 14), a)); return netz(l, { roughness: .5, metalness: .25, ...(a[1] === 'd' ? { emissive: '#ff2a10', emissiveIntensity: .35 } : {}) }); };
    const reifen = netz([farbe(new THREE.TorusGeometry(.32, .13, 8, 18).rotateY(PI / 2), '#1c1d1f')]); this.vor = { rot: fass('#d8301c', '#ffd23c'), blau: fass('#2f6ea8', '#dfe4e6'), reifen }; this.pool = { rot: [], blau: [], reifen: [] };
    for (const [k, n] of [['rot', 6], ['blau', 4], ['reifen', 4]]) for (let i = 0; i < n; i++) { const m = this.vor[k].clone(); m.visible = false; this.g.add(m); this.pool[k].push(m); }
  }
  /** halter: () => Punkt, solange es noch in der Hand oder auf der Ladefläche ist */
  neu(art, halter) { const m = this.pool[art].pop(); if (!m) return null; m.visible = true; const f = { art, m, p: new THREE.Vector3(), v: new THREE.Vector3(), halter, t: 0, a: rr(0, 6), da: true }; m.rotation.set(0, 0, art === 'reifen' ? 0 : PI / 2); if (art === 'rot') { f.gast = { gast: { tot: false, treffbar: () => f.da, getroffen: () => { this.K.lauf.treffer++; this.knall(f, true); return true; }, o3: m }, pos: { x: 0, y: 0, z: 0 }, groesse: 1.1, p: { faelltNie: f }, rund: .62 }; this.K.ctx.waffe?.gaeste?.add(f.gast); } this.liste.push(f); return f; }
  wirf(f, v) { f.halter = null; f.v.copy(v); f.t = 0; }
  knall(f, geschossen = false) { if (!f.da) return; const { K } = this; this.weg(f); K.fx.knall(f.p, .75); this.bei?.(f, geschossen); }
  weg(f) { if (!f.da) return; f.da = false; f.m.visible = false; this.pool[f.art].push(f.m); const i = this.liste.indexOf(f); if (i >= 0) this.liste.splice(i, 1); if (f.gast) this.K.ctx.waffe?.gaeste?.delete(f.gast); }
  update(dt, k, h) {
    const w = this.K.ctx.world; for (const f of [...this.liste]) {
      f.t += dt; const { p, v, m } = f; if (f.halter) { p.copy(f.halter()); m.position.copy(p); m.rotation.y = h; } else {
        v.y -= 9.8 * dt; p.addScaledVector(v, dt); const b = w.ground(p.x, p.z, p.y + 1, 1).y + (f.art === 'reifen' ? .45 : .33); if (p.y < b) { p.y = b; if (v.y < -1) { v.y *= f.art === 'reifen' ? -.72 : -.42; if (f.t < 3) this.K.ctx.audio?.play?.(f.art === 'reifen' ? 'bounce' : 'metal', { pos: p, vol: .5, rate: rr(.7, .9) }); } else v.y = 0; } const q = Math.exp(-(f.art === 'reifen' ? .12 : .22) * dt); v.x *= q; v.z *= q; const u = hypot(v.x, v.z); f.a -= u * dt / .32; m.position.copy(p); m.rotation.set(0, atan2(-v.x, -v.z), 0, 'YXZ'); if (f.art === 'reifen') m.rotation.x = f.a; else { m.rotation.z = PI / 2; m.rotation.order = 'YXZ'; m.rotation.x = f.a; } if (f.t > 9) { this.weg(f); continue; }
        if (f.art === 'rot' && random() < dt * 22) this.K.ctx.vehicles.fx?.puff({ x: p.x, y: p.y + .4, z: p.z, vy: 1.6, life: .35, s0: .32, s1: .08, color: '#ff8a2a', a: .8, add: true, glow: 3 });
        const dx = p.x - k.x, dz = p.z - k.z, l = dx * -sin(h) + dz * -cos(h), s = dx * cos(h) - dz * sin(h); if (abs(l) < 1.5 && abs(s) < .82 && p.y - k.y < 1.5) { this.stoss?.(f); if (f.art === 'rot') this.knall(f); else if (f.da) { v.x = k.vx * 1.05 + rr(-3, 3); v.z = k.vz * 1.05 + rr(-3, 3); v.y = 5; p.y += .4; f.t = 7; } continue; }
        if (!f.knapp && l < -1.5) { f.knapp = true; if (abs(s) < 1.7) this.vorbei?.(f); } }
      if (f.gast) { const q = f.gast.pos; q.x = p.x; q.y = p.y - .5; q.z = p.z; }
    }
  }
  dispose() { for (const f of [...this.liste]) this.weg(f); for (const k in this.vor) { this.vor[k].geometry.dispose(); this.vor[k].material.dispose(); } this.g.removeFromParent(); }
}

/** Rote Kreise auf der Fahrbahn: hier schlägt gleich etwas ein */
export class Kreise {
  constructor(K, n = 4) { this.K = K; this.l = Array.from({ length: n }, () => { const g = new THREE.Group(), M = () => new THREE.MeshBasicMaterial({ color: '#ff2a14', transparent: true, opacity: .8, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), a = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 40).rotateX(-PI / 2), M()), b = new THREE.Mesh(new THREE.CircleGeometry(1, 32).rotateX(-PI / 2), M()); g.add(a, b); g.visible = false; g.renderOrder = 5; K.wurzel.add(g); return { g, a, b, t: 0, d: 0 }; }); }
  neu(x, y, z, r, d) { const k = this.l.find((q) => !q.g.visible); if (!k) return null; k.g.position.set(x, y, z); k.g.scale.setScalar(r); k.t = 0; k.d = d; k.g.visible = true; return k; }
  update(dt) { for (const k of this.l) if (k.g.visible) { k.t += dt; const u = k.t / k.d; k.b.scale.setScalar(max(.02, min(1, u))); k.b.material.opacity = .22 + .2 * u; k.a.material.opacity = .55 + .45 * sin(k.t * (12 + u * 22)); if (u >= 1.05) k.g.visible = false; } }
  dispose() { for (const k of this.l) los(k.g); }
}
