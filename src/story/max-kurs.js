// Rennstrecke auf dem großen Parkplatz am Einkaufspark: geschlossene Linie, Tempo je Meter, acht Tore, Hütchen, Startbogen.
// Der Platz ist eben (14,2 m, etwa 10 cm Unterschied) und hat auf 60 mal 115 m weder Haus noch Baum. new Kurs(ctx) stellt alles auf, weg() räumt alles wieder ab.
// ort(s, d, o) -> o {x, z, h} (d nach rechts positiv)   nah(x, z, ab) -> {s, d} (ohne neues Objekt)   tor(i) -> {x, z, s, h}
import * as THREE from 'three';

export const PLATZ = { x: 531, z: -1673, r: 82, name: 'Parkplatz am Einkaufspark' }, HALB = 5, TORE = 8, RUNDEN = 3;
const P = [[556, -1652], [553, -1676], [549, -1700], [539, -1721], [522, -1727], [508, -1718], [508, -1702], [522, -1693], [530, -1681], [523, -1667], [509, -1658], [504, -1642], [510, -1626], [526, -1620], [545, -1621], [555, -1633]];
const { hypot, sqrt, atan2, sin, cos, min, max, abs, PI } = Math, mod = (a, n) => ((a % n) + n) % n, wrap = (a) => a - 2 * PI * Math.round(a / (2 * PI));

export class Linie {
  constructor() {
    const roh = [], n = P.length; for (let i = 0; i < n; i++) { const [a, b, c, d] = [P[(i + n - 1) % n], P[i], P[(i + 1) % n], P[(i + 2) % n]]; for (let k = 0; k < 40; k++) { const t = k / 40, t2 = t * t, t3 = t2 * t, f = (j) => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3); roh.push([f(0), f(1)]); } }
    const L = [0]; for (let i = 0; i < roh.length; i++) { const a = roh[i], b = roh[(i + 1) % roh.length]; L.push(L[i] + hypot(b[0] - a[0], b[1] - a[1])); } this.len = L[roh.length]; const N = this.n = Math.round(this.len), X = this.X = new Float32Array(N), Z = this.Z = new Float32Array(N), H = this.H = new Float32Array(N), V = this.V = new Float32Array(N); this.st = this.len / N;
    for (let i = 0, k = 0; i < N; i++) { const s = i * this.st; while (L[k + 1] < s) k++; const u = (s - L[k]) / (L[k + 1] - L[k]), a = roh[k], b = roh[(k + 1) % roh.length]; X[i] = a[0] + (b[0] - a[0]) * u; Z[i] = a[1] + (b[1] - a[1]) * u; }
    for (let i = 0; i < N; i++) { const a = (i + N - 1) % N, b = (i + 1) % N; H[i] = atan2(-(X[b] - X[a]), -(Z[b] - Z[a])); }
    for (let i = 0; i < N; i++) { const k = abs(wrap(H[(i + 4) % N] - H[(i + N - 4) % N])) / (8 * this.st); V[i] = min(19, sqrt(7.6 / max(k, .001))); } for (let r = 0; r < 2 * N; r++) { const i = N - 1 - r % N, b = (i + 1) % N; V[i] = min(V[i], sqrt(V[b] * V[b] + 2 * 5 * this.st)); } // vor der Kurve bremsen
    this.q = { s: 0, d: 0 };
  }
  ort(s, d, o) { const N = this.n, u = mod(s, this.len) / this.st, i = Math.floor(u) % N, j = (i + 1) % N, f = u - Math.floor(u), h = this.H[i] + wrap(this.H[j] - this.H[i]) * f; o.x = this.X[i] + (this.X[j] - this.X[i]) * f + cos(h) * d; o.z = this.Z[i] + (this.Z[j] - this.Z[i]) * f - sin(h) * d; o.h = h; return o; }
  tempo(s) { return this.V[Math.floor(mod(s, this.len) / this.st) % this.n]; }
  /** nächste Stelle der Linie. ab: Vermutung, dann wird nur 30 m davor und dahinter gesucht */
  nah(x, z, ab = -1) { const N = this.n, m = ab < 0 ? 0 : Math.floor(mod(ab, this.len) / this.st), w = ab < 0 ? N : 61; let b = 1e9, k = 0; for (let i = 0; i < w; i++) { const j = ab < 0 ? i : (m + i - 30 + N) % N, d = (this.X[j] - x) ** 2 + (this.Z[j] - z) ** 2; if (d < b) { b = d; k = j; } } const h = this.H[k], dx = x - this.X[k], dz = z - this.Z[k]; this.q.s = mod(k * this.st - dx * sin(h) - dz * cos(h), this.len); this.q.d = dx * cos(h) - dz * sin(h); return this.q; }
}

const MM = new THREE.Matrix4(), MQ = new THREE.Quaternion(), ME = new THREE.Euler(), MV = new THREE.Vector3(), M1 = new THREE.Vector3(1, 1, 1);
export class Kurs extends Linie {
  constructor(ctx) {
    super(); this.ctx = ctx; const g = this.g = new THREE.Group(), y = (x, z) => ctx.world.height(x, z) + .02; g.name = 'max:kurs'; this.muell = []; const o = {}, mesh = (geo, mat) => { this.muell.push(geo, mat); const m = new THREE.Mesh(geo, mat); g.add(m); return m; };
    this.tore = Array.from({ length: TORE }, (_, i) => { const s = mod(12 + i * this.len / TORE, this.len); this.ort(s, 0, o); return { x: o.x, z: o.z, h: o.h, s, y: y(o.x, o.z) }; });
    // Hütchen auf beiden Seiten: ein Zeichenaufruf, Farbe steckt in den Ecken
    const kegel = new THREE.LatheGeometry([[.01, .72], [.05, .72], [.09, .5], [.13, .34], [.19, .06], [.27, .05], [.27, 0]].map((p) => new THREE.Vector2(...p)).reverse(), 10), c = new Float32Array(kegel.attributes.position.count * 3), O = new THREE.Color('#f0571c'), W = new THREE.Color('#fbf6ea'); for (let i = 0; i < c.length / 3; i++) { const h = kegel.attributes.position.getY(i), q = h > .33 && h < .51 ? W : O; c.set([q.r, q.g, q.b], i * 3); } kegel.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const K = this.kegel = []; for (const d of [-HALB - .5, HALB + .5]) for (let s = 0, l = null; s < this.len; s += 1) { this.ort(s, d, o); if (l && hypot(o.x - l.x, o.z - l.z) < 5.2) continue; const q = this.nah(o.x, o.z); if (abs(q.d) < HALB + .2) continue; /* innen in der Kehre läge es auf der Bahn */ l = { x: o.x, z: o.z, y: y(o.x, o.z), w: 0, h: 0 }; K.push(l); }
    const km = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, emissive: '#3a1405', emissiveIntensity: .5 }); this.muell.push(kegel, km); const I = this.inst = new THREE.InstancedMesh(kegel, km, K.length); I.castShadow = true; I.frustumCulled = false; g.add(I); K.forEach((_, i) => this._kegel(i)); I.instanceMatrix.needsUpdate = true;
    // Pfeile auf dem Asphalt
    const V = new THREE.Shape([[0, 1.1], [1.3, -.2], [1.3, -1], [0, .3], [-1.3, -1], [-1.3, -.2]].map((q) => new THREE.Vector2(...q))), pf = new THREE.ShapeGeometry(V).rotateX(-PI / 2), pm = new THREE.MeshBasicMaterial({ color: '#f6c838', transparent: true, opacity: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), n = Math.floor(this.len / 13), Q = new THREE.InstancedMesh(pf, pm, n); this.muell.push(pf, pm); Q.frustumCulled = false; for (let i = 0; i < n; i++) { this.ort((i + .5) * this.len / n, 0, o); Q.setMatrixAt(i, MM.compose(MV.set(o.x, y(o.x, o.z) + .03, o.z), MQ.setFromEuler(ME.set(0, o.h, 0)), M1)); } g.add(Q); this.pfeile = Q;
    // Startbogen und Linie
    const t0 = this.tore[0], bogen = this.bogen = new THREE.Group(); bogen.position.set(t0.x, t0.y, t0.z); bogen.rotation.y = t0.h; g.add(bogen); const holz = new THREE.MeshStandardMaterial({ color: '#d9dcdf', roughness: .5, metalness: .4 }), post = new THREE.BoxGeometry(.28, 5.2, .28); this.muell.push(holz, post); for (const x of [-6.3, 6.3]) { const m = new THREE.Mesh(post, holz); m.position.set(x, 2.6, 0); m.castShadow = true; bogen.add(m); }
    const bild = (w, h, f) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; f(cv.getContext('2d')); const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; this.muell.push(tx); return tx; };
    const tuch = bild(1024, 112, (x) => { x.fillStyle = '#17130f'; x.fillRect(0, 0, 1024, 112); for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) { x.fillStyle = (i + k) % 2 ? '#fff' : '#17130f'; for (const X of [k * 28, 1024 - 56 + k * 28]) x.fillRect(X, i * 28, 28, 28); } x.fillStyle = '#f6c838'; x.font = '900 62px "Arial Narrow", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('GROSSER PREIS VOM PARKPLATZ', 512, 60, 860); });
    for (const r of [0, PI]) { const b = mesh(new THREE.PlaneGeometry(12.9, 1.41), new THREE.MeshBasicMaterial({ map: tuch })); b.position.set(0, 4.6, r ? -.16 : .16); b.rotation.y = r; bogen.add(b); }
    const karo = bild(256, 32, (x) => { for (let i = 0; i < 16; i++) for (let k = 0; k < 2; k++) { x.fillStyle = (i + k) % 2 ? '#fff' : '#111'; x.fillRect(i * 16, k * 16, 16, 16); } }), li = mesh(new THREE.PlaneGeometry(11, 1.4).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: karo, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 })); li.position.y = .04; bogen.add(li);
    // Tor, das gerade dran ist, das nächste blasser, und ein Pfeil über dem Wagen
    const tg = new THREE.TorusGeometry(5.6, .16, 8, 40, PI); this.muell.push(tg); this.ringe = [['#ffc32b', .95], ['#ffffff', .32]].map(([f, a]) => { const mt = new THREE.MeshBasicMaterial({ color: f, transparent: true, opacity: a, depthWrite: a > .5, fog: false }); this.muell.push(mt); const m = new THREE.Mesh(tg, mt); m.visible = false; g.add(m); return m; });
    const zg = new THREE.ExtrudeGeometry(V, { depth: .25, bevelEnabled: false }).rotateX(-PI / 2).scale(.5, .5, .5); this.zeiger = mesh(zg, new THREE.MeshBasicMaterial({ color: '#ffc32b', fog: false })); this.zeiger.visible = false; this.zeiger.rotation.order = 'YXZ'; this.zeiger.rotation.x = .75; /* Spitze hoch, damit er von hinten als Pfeil zu lesen ist */ g.traverse((m) => { if (m !== I) m.userData.noShadow = true; }); ctx.scene.add(g);
  }
  _kegel(i) { const k = this.kegel[i]; this.inst.setMatrixAt(i, MM.compose(MV.set(k.x, k.y + (k.w ? .2 : 0), k.z), MQ.setFromEuler(ME.set(k.w * 1.35, k.h, 0, 'YXZ')), M1)); }
  /** Hütchen vor der Stoßstange fallen um. -> Zahl */
  stoss(v) { let n = 0; const s = sin(v.heading), c = cos(v.heading), l = v.dims.l / 2 + .25, w = v.dims.w / 2 + .25; for (let i = 0; i < this.kegel.length; i++) { const k = this.kegel[i]; if (k.w) continue; const dx = k.x - v.pos.x, dz = k.z - v.pos.z; if (abs(dx) > 4 || abs(dz) > 4 || abs(dx * s + dz * c) > l || abs(dx * c - dz * s) > w) continue; k.w = 1; k.h = v.heading + (dx * c - dz * s) * .4; k.x -= s * 1.6; k.z -= c * 1.6; this._kegel(i); n++; } if (n) this.inst.instanceMatrix.needsUpdate = true; return n; }
  /** alle Hütchen wieder hinstellen (vor jedem Start) */
  ordnen() { let n = 0; this.kegel.forEach((k, i) => { k.ox ??= k.x; k.oz ??= k.z; if (k.w) { k.w = 0; k.h = 0; k.x = k.ox; k.z = k.oz; this._kegel(i); n++; } }); if (n) this.inst.instanceMatrix.needsUpdate = true; }
  /** i, j: Tore, die leuchten sollen, oder -1 */
  stelle(i, j) { [i, j].forEach((k, q) => { const m = this.ringe[q], t = this.tore[k]; m.visible = !!t; if (t) { m.position.set(t.x, t.y, t.z); m.rotation.y = t.h; } }); this.zeiger.visible = i >= 0; }
  zeige(v, i, zeit) { const t = this.tore[i], z = this.zeiger; if (!t) return; z.position.set(v.pos.x, v.pos.y + 2.5 + sin(zeit * 5) * .08, v.pos.z); z.rotation.y = atan2(v.pos.x - t.x, v.pos.z - t.z); this.ringe[0].scale.setScalar(1 + sin(zeit * 4) * .02); }
  weg() { this.g.removeFromParent(); this.inst.dispose(); this.pfeile.dispose(); for (const m of this.muell) m.dispose(); this.muell.length = 0; }
}
