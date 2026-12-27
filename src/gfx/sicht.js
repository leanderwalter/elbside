// Was hinter Häusern steht, wird nicht gezeichnet, und was sich nicht bewegt, wirft seinen Schatten aus einem Speicher.
// Dazu, ohne dass sich am Bild etwas ändert: Unter Unsichtbarem werden keine Matrizen gerechnet.
//
// 1. Verdeckung (Sicht): Rund um die Kamera wird aus den Hausgrundrissen ein Horizont berechnet, je Richtung die höchste Hauswand, gestaffelt nach Entfernung.
//    Ein Netz, dessen Oberkante überall unter diesem Horizont liegt, fällt im Hauptbild weg (nicht im Schatten). Das gilt von selbst für jedes Mesh mit frustumCulled = true.
//    Es zählt der Kasten geometry.boundingBox, ersatzweise die Kugel. Abschalten: mesh.userData.immer = true. Für eigene Listen: ctx.sicht.verdeckt(x0, y0, z0, x1, y1, z1).
//    Häuser mit Durchfahrt und Wahrzeichen verdecken nichts, es zählt nur die Traufhöhe. Fehler gehen also zur sicheren Seite.
// 2. Stücke: stueckeln(mesh, stuecke) lässt von einem großen festen Netz nur die Teile zeichnen, die im Blickfeld und nicht hinter Häusern liegen (ein Zeichenaufruf, gfx/stuecke.js ordnet die Dreiecke).
// 3. Schattenspeicher: fest(mesh) meldet ein Netz, das sich nie bewegt (Häuser, Wahrzeichen, Möbel). Solche Netze werden nur neu in die Schattenkarte gezeichnet, wenn die Karte
//    weiterrückt, die Sonne wandert oder ctx.sicht.neu() gerufen wird, sonst kommt ihre Tiefe aus der Kopie. Alles andere wird wie bisher in jedem Bild gezeichnet.
// 4. Von drinnen (haus): Steht die Kamera in einem Haus mit eigenem Innenausbau, sieht man die Stadt nur durch dessen Fenster und offene Türen. haus.tore(kamera) nennt die Öffnungen, die von dort aus zählen; was durch keine davon zu sehen wäre, fällt weg.
//    Alles, was den Kasten haus.kasten berührt (Fassade, Hof, Leute im Haus), bleibt immer. blind = keine einzige Öffnung im Blickfeld: dann ruhen auch Gelände, Wasser, Himmel und die Schatten.
import * as THREE from 'three';
import { I } from './welt.js';

const N = 2048, RINGE = [14, 28, 52, 90, 150], WEIT = 165, K = RINGE.length, PI = Math.PI, ZU = N / (2 * PI);
const COS = new Float32Array(N), SIN = new Float32Array(N); for (let k = 0; k < N; k++) { const a = (k + .5) / ZU - PI; COS[k] = Math.cos(a); SIN[k] = Math.sin(a); }
const BLIND = new Set(['gelaende', 'halme', 'wasser', 'horizont', 'pflanzen', 'himmel']);
export const FEST = 5; // Ebene der festen Schattenwerfer; sie bleiben zusätzlich auf Ebene 0 und sind damit für jede Kamera sichtbar
/** Netz als fest melden (samt Kindern) */
export function fest(o) { o.traverse((m) => { if (m.isMesh && !m.isSkinnedMesh) m.layers.enable(FEST); }); return o; }

let S = null; const kasten = new THREE.Box3(), kugel = new THREE.Sphere(), v = new THREE.Vector3();
THREE.Mesh.prototype.intersectsFrustum = function (f) { return f.intersectsObject(this) && !(S !== null && S.offen && S._weg(this)); };
THREE.Layers.prototype.test = function (l) { return (this.mask & l.mask) !== 0 && (l.ohne === undefined || (this.mask & l.ohne) === 0); };

// Was unter einem unsichtbaren Knoten hängt (Boote im Hafen, Leute im Auto, ferne Wahrzeichen), braucht keine Matrizen. Der Knoten selbst bekommt seine; wird er sichtbar, holen die Kinder es im selben Bild nach.
// Gilt nur für den Durchlauf der Spielszene vor dem Zeichnen, jeder andere Aufruf rechnet wie gewohnt alles.
let spart = false; const alleMatrizen = THREE.Object3D.prototype.updateMatrixWorld;
function matrizen(force) {
  if (!spart) return alleMatrizen.call(this, force); if (this.matrixAutoUpdate) this.updateMatrix();
  if (this.matrixWorldNeedsUpdate || force) { if (this.matrixWorldAutoUpdate) { if (this.parent === null) this.matrixWorld.copy(this.matrix); else this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix); } this.matrixWorldNeedsUpdate = false; force = true; }
  if (!this.visible) { this.nachzuholen = true; return; } if (this.nachzuholen) { this.nachzuholen = false; force = true; } const c = this.children; for (let i = 0, l = c.length; i < l; i++) c[i].updateMatrixWorld(force);
}
THREE.Object3D.prototype.updateMatrixWorld = matrizen;

export class Sicht {
  constructor(ctx) {
    this.ctx = ctx; ctx.sicht = S = this; this.an = !ctx.query.has('ohnesicht'); this.offen = false; this.h = Array.from({ length: K }, () => new Float32Array(N).fill(-1e3)); this.e = new THREE.Vector3(1e9, 0, 0); this.q = { x: 1e9, z: 1e9, n: 0 };
    this.kanten = new Float32Array(4096); this.nK = 0; this.stat = { weg: 0, ms: 0 }; this.bildNr = 0; this.lo = 0; this.hi = N - 1; this.alles = true; this.fx = this.fz = 0; this.haus = null; this.tor = null; this.blind = false; this.torU = [N, 0].map(() => new Float32Array(N)); this.torW = [N, 0].map(() => new Float32Array(N)); this.E = new Float32Array(24); this.sparen(ctx); for (const n of ['tile:buildings', 'player:teleport', 'minigame:start', 'minigame:end']) ctx.bus.on(n, () => { this.q.x = 1e9; });
  }
  sparen({ scene, renderer }) {
    scene.updateMatrixWorld = function (force) { spart = true; try { matrizen.call(this, force); } finally { spart = false; } };
    // Die Liste der Dächer ändert sich selten, three.js schickt sie aber bei jedem Programmwechsel neu. Je Programm merken, welche Fassung es hat
    const gl = renderer.getContext(), alt = gl.uniform4fv; gl.uniform4fv = function (ort, w, ...m) { if (w === I && ort !== null) { const d = ort.dach ??= [NaN, 0, 0, 0]; if (d[0] === I[0] && d[1] === I[1] && d[2] === I[2] && d[3] === I[3]) return; d[0] = I[0]; d[1] = I[1]; d[2] = I[2]; d[3] = I[3]; } alt.call(gl, ort, w, ...m); };
  }
  /** vor dem Zeichnen: Horizont für den Standort der Kamera */
  bild(c) {
    this.bildNr++; this.stat.weg = 0; this.tor = null; this.blind = false; if (!this.an || !this.ctx.world?.near) { this.bereit = false; return; } const p = c.position, t = performance.now();
    const m = c.matrixWorld.elements, fx = -m[8], fy = -m[9], fz = -m[10]; if (Math.abs(p.x - this.q.x) + Math.abs(p.z - this.q.z) > 12 || this.bildNr - this.q.n > 90) { this._sammeln(p); this.e.x = 1e9; }
    if (Math.abs(p.x - this.e.x) + Math.abs(p.z - this.e.z) > .25 || Math.abs(p.y - this.e.y) > .12 || fx * this.fx + fz * this.fz < .85 * Math.hypot(fx, fz)) this._horizont(p, fx, fz);
    ebenen(PM.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse), this.E);
    // Blickfeld in Fächern: nur dort muss etwas verdeckt sein
    const fl = Math.hypot(fx, fz), ty = 1 / c.projectionMatrix.elements[5], tx = 1 / c.projectionMatrix.elements[0], q = fl - Math.abs(fy) * ty; this.alles = q < .15 || Math.abs(m[1]) > .3;
    if (!this.alles) { const a = Math.atan2(fz, fx), w = Math.atan(tx * 1.06 / q) + .03; this.lo = (a - w + PI) * ZU; this.hi = (a + w + PI) * ZU; } this.bereit = this.nK > 0; this._tor(p); this.stat.ms += (performance.now() - t - this.stat.ms) * .05;
  }
  /** Hauswände im Umkreis: x0, z0, x1, z1, Traufhöhe; die Außenseite liegt links */
  _sammeln(p) {
    const { world, buildings } = this.ctx, weg = buildings?.hidden; let n = 0; this.q.x = p.x; this.q.z = p.z; this.q.n = this.bildNr;
    for (const c of world.near(p.x, p.z, WEIT + 12)) { const b = c.data; if (c.kind !== 'building' || c.ghost || !b || b.u || !(b.h - b.g > 2.6) || weg?.has(b.i)) continue; const P = c.pts, l = P.length; let A = 0; for (let i = 0, j = l - 2; i < l; j = i, i += 2) A += P[j] * P[i + 1] - P[i] * P[j + 1];
      if (n + l / 2 * 5 > this.kanten.length) { const a = new Float32Array(this.kanten.length * 2 + l * 3); a.set(this.kanten); this.kanten = a; } const k = this.kanten; for (let i = 0, j = l - 2; i < l; j = i, i += 2) { const a = A > 0 ? j : i, d = A > 0 ? i : j; k[n++] = P[a]; k[n++] = P[a + 1]; k[n++] = P[d]; k[n++] = P[d + 1]; k[n++] = b.h; } }
    this.nK = n;
  }
  /** nur die Hälfte vor der Kamera (Blick fx, fz); dahinter gilt nichts als verdeckt */
  _horizont(p, fx, fz) {
    const { h, kanten: E, nK } = this, X = p.x, Z = p.z, Y = p.y, L = Math.hypot(fx, fz) || 1; this.fx = fx / L; this.fz = fz / L; this.e.copy(p); for (const a of h) a.fill(-1e3);
    for (let i = 0; i < nK; i += 5) {
      const ax = E[i] - X, az = E[i + 1] - Z, bx = E[i + 2] - X, bz = E[i + 3] - Z; if (ax * fx + az * fz < 0 && bx * fx + bz * fz < 0) continue; const c = ax * bz - az * bx; if (c > -.02) continue; // Rückseite oder genau von der Seite
      const ex = bx - ax, ez = bz - az, l = ex * ex + ez * ez, H = E[i + 4] - Y, t = -(ax * ex + az * ez) / (l || 1), u = t < 0 ? 0 : t > 1 ? 1 : t, d2 = (ax + ex * u) ** 2 + (az + ez * u) ** 2; if (d2 > WEIT * WEIT || d2 < .5) continue; // dicht vor der Linse schneidet die nahe Ebene die Wand auf
      let k0 = (Math.atan2(bz, bx) + PI) * ZU, k1 = (Math.atan2(az, ax) + PI) * ZU; if (k1 < k0) k1 += N; const a = Math.ceil(k0 - .5), b = Math.floor(k1 - .5);
      for (let k = a; k <= b; k++) { const j = k >= N ? k - N : k, s = c / (COS[j] * ez - SIN[j] * ex); if (!(s > 0)) continue; let r = 0; while (r < K && s >= RINGE[r]) r++; if (r === K) continue; const w = H / s, q = h[r]; if (w > q[j]) q[j] = w; }
    }
    for (let r = 1; r < K; r++) { const a = h[r - 1], b = h[r]; for (let k = 0; k < N; k++) if (a[k] > b[k]) b[k] = a[k]; }
  }
  /** Kamera im Haus? Dann je Richtung den Höhenbereich merken, in dem eine Öffnung liegt */
  _tor(p) {
    const T = this.haus?.tore(p); if (!T || !this._oeffnen(T, p, .06, this.torU)) return; this.tor = this.haus.kasten; const [u, o] = this.torU, M = N - 1; let a = 0, b = M; if (!this.alles) { a = Math.floor(this.lo) - 2; b = Math.ceil(this.hi) + 2; } for (let k = a; k <= b; k++) if (o[k & M] > u[k & M]) return; this.blind = true;
  }
  /** Öffnungen [x0, z0, x1, z1, y0, y1] (Welt) von p aus, ringsum um d vergrößert, in u (Unterkante) und o (Oberkante) als Steigung je Richtung. false = p steht zu dicht davor, dann gilt alles als offen */
  _oeffnen(T, p, d, [u, o]) {
    u.fill(1e6); o.fill(-1e6); const X = p.x, Z = p.z, Y = p.y;
    for (const t of T) {
      let ax = t[0] - X, az = t[1] - Z, bx = t[2] - X, bz = t[3] - Z, ex = bx - ax, ez = bz - az; const l = Math.hypot(ex, ez) || 1, w = -(ax * ex + az * ez) / (l * l), q = w < 0 ? 0 : w > 1 ? 1 : w, nah = Math.hypot(ax + ex * q, az + ez * q), h0 = t[4] - Y - d, h1 = t[5] - Y + d; if (nah < .55 + d) { if (h0 < .6 && h1 > -.6) return false; continue; }
      ex *= d / l; ez *= d / l; ax -= ex; az -= ez; bx += ex; bz += ez; let c = ax * bz - az * bx; if (c > 0) { const x = ax, z = az; ax = bx; az = bz; bx = x; bz = z; c = -c; } ex = bx - ax; ez = bz - az; // wie in _horizont: b liegt im Winkel vor a
      let k0 = (Math.atan2(bz, bx) + PI) * ZU, k1 = (Math.atan2(az, ax) + PI) * ZU; if (k1 < k0) k1 += N;
      for (let k = Math.floor(k0) - 1, e = Math.ceil(k1) + 1; k <= e; k++) { const j = k & N - 1, g = COS[j] * ez - SIN[j] * ex; let s = c / g; if (!(s > 0) || s > 90) s = 90; const s0 = Math.max(nah - d, s * .985 - d, .3), s1 = s * 1.015 + d, lo = (h0 < 0 ? h0 / s0 : h0 / s1) - .01, hi = (h1 > 0 ? h1 / s0 : h1 / s1) + .01; if (lo < u[j]) u[j] = lo; if (hi > o[j]) o[j] = hi; }
    }
    return true;
  }
  /** für Listen, die nicht in jedem Bild neu entstehen (Bäume): wie _tor, aber die Kamera darf sich danach noch d bewegen. true = durch(…) fragen */
  weit(p, d) { const T = this.an && this.haus?.tore(p); return !!T && this._oeffnen(T, p, d, this.torW); }
  /** Kugel von p aus durch eine der Öffnungen aus weit() zu sehen? */
  durch(p, x, y, z, r) { const [u, o] = this.torW, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d < r + 1) return true; const w = Math.asin(r / d) * ZU + 1, m = (Math.atan2(dz, dx) + PI) * ZU, h0 = y - r - p.y, h1 = y + r - p.y, lo = h0 < 0 ? h0 / (d - r) : h0 / (d + r), hi = h1 > 0 ? h1 / (d - r) : h1 / (d + r); for (let k = Math.floor(m - w), e = Math.ceil(m + w); k <= e; k++) { const j = k & N - 1; if (hi > u[j] && lo < o[j]) return true; } return false; }
  /** liegt der Kasten draußen und hinter der Wand, in der kein Fenster ihn zeigt? */
  _hinterWand(x0, y0, z0, x1, y1, z1) {
    const t = this.tor; if (x1 > t[0] && x0 < t[2] && z1 > t[1] && z0 < t[3]) return false; if (this.blind) return true;
    const e = this.ctx.camera.position, ax = x0 - e.x, bx = x1 - e.x, az = z0 - e.z, bz = z1 - e.z, dx = ax > 0 ? ax : bx < 0 ? -bx : 0, dz = az > 0 ? az : bz < 0 ? -bz : 0, d = Math.sqrt(dx * dx + dz * dz), D = Math.sqrt(Math.max(ax * ax, bx * bx) + Math.max(az * az, bz * bz)), h0 = y0 - e.y, h1 = y1 - e.y, l = h0 < 0 ? h0 / d : h0 / D, h = h1 > 0 ? h1 / d : h1 / D;
    const mx = (ax + bx) / 2, mz = (az + bz) / 2, m = Math.atan2(mz, mx); let lo = 0, hi = 0; for (let i = 0; i < 4; i++) { const x = i & 1 ? bx : ax, z = i & 2 ? bz : az, w = Math.atan2(mx * z - mz * x, mx * x + mz * z); if (w < lo) lo = w; else if (w > hi) hi = w; }
    let a = Math.floor((m + lo + PI) * ZU) - 1, b = Math.ceil((m + hi + PI) * ZU) + 1; if (!this.alles) { let L = this.lo, R = this.hi; while (L > b) { L -= N; R -= N; } while (R < a) { L += N; R += N; } if (L > b) return false; if (L > a) a = Math.floor(L); if (R < b) b = Math.ceil(R); }
    const [u, o] = this.torU, M = N - 1; for (let k = a; k <= b; k++) if (h > u[k & M] && l < o[k & M]) return false; return true;
  }
  /** was ohne Prüfung gezeichnet wird (Gelände, Wasser, Himmel, nahe Bäume), für ein Bild ohne Fenster ausblenden; gibt zurück, was wieder an muss */
  ruhe(szene) { const l = []; if (!this.blind) return l; for (const o of szene.children) if (o.visible && BLIND.has(o.name)) { o.visible = false; l.push(o); } for (const o of this.haus.fassade) if (o.visible) { o.visible = false; l.push(o); } return l; }

  /** Kasten in Weltkoordinaten ganz hinter Hauswänden? */
  verdeckt(x0, y0, z0, x1, y1, z1) {
    if (this.tor !== null && this._hinterWand(x0, y0, z0, x1, y1, z1)) return true; if (!this.bereit) return false; const e = this.e, ax = x0 - e.x, bx = x1 - e.x, az = z0 - e.z, bz = z1 - e.z, dx = ax > 0 ? ax : bx < 0 ? -bx : 0, dz = az > 0 ? az : bz < 0 ? -bz : 0, d = Math.sqrt(dx * dx + dz * dz) - .3; if (d < RINGE[0]) return false;
    let r = K - 1; while (RINGE[r] > d) r--; const H = y1 - e.y, t = (H > 0 ? H / d : H / Math.sqrt(Math.max(ax * ax, bx * bx) + Math.max(az * az, bz * bz))) + .012, h = this.h[r];
    // Winkelbereich der vier Ecken um die Mitte
    const mx = (ax + bx) / 2, mz = (az + bz) / 2, m = Math.atan2(mz, mx); let lo = 0, hi = 0; for (let i = 0; i < 4; i++) { const x = i & 1 ? bx : ax, z = i & 2 ? bz : az, w = Math.atan2(mx * z - mz * x, mx * x + mz * z); if (w < lo) lo = w; else if (w > hi) hi = w; }
    let a = Math.floor((m + lo + PI) * ZU) - 1, b = Math.ceil((m + hi + PI) * ZU) + 1; if (!this.alles) { let L = this.lo, R = this.hi; while (L > b) { L -= N; R -= N; } while (R < a) { L += N; R += N; } if (L > b) return false; if (L > a) a = Math.floor(L); if (R < b) b = Math.ceil(R); }
    const M = N - 1, c = (a + b) >> 1; if (h[c & M] < t) return false; for (let k = a; k <= b; k++) if (h[k & M] < t) return false; return true;
  }
  _weg(o) {
    if (!this.bereit && this.tor === null || o.userData.immer === true) return false; const g = o.geometry; let b = null;
    if (o.boundingSphere === undefined && !g.isInstancedBufferGeometry) { b = g.boundingBox; if (b === null) b = this._messen(g); } else if (g.isInstancedBufferGeometry) b = g.boundingBox;
    if (b) kasten.copy(b).applyMatrix4(o.matrixWorld); else { const s = o.boundingSphere ?? g.boundingSphere; if (!s) return false; kugel.copy(s).applyMatrix4(o.matrixWorld); v.setScalar(kugel.radius); kasten.min.copy(kugel.center).sub(v); kasten.max.copy(kugel.center).add(v); }
    const p = kasten.min, q = kasten.max; if (this.verdeckt(p.x, p.y, p.z, q.x, q.y, q.z)) { this.stat.weg++; return true; } return false;
  }
  /** Kasten einer Geometrie, bevor ihre Punkte auf der Grafikkarte verschwinden; passt er nicht zur Kugel, gilt die Kugel */
  _messen(g) {
    if (g.userData.ohneKasten) return null; const P = g.attributes.position; if (!P || !P.array?.length || P.count * P.itemSize > P.array.length || g.morphAttributes.position) { g.userData.ohneKasten = true; return null; }
    const k = new THREE.Box3().setFromBufferAttribute(P), s = g.boundingSphere; if (s && (k.isEmpty() || s.radius > k.getSize(v).length() * .5 * 1.5 + .05)) { g.userData.ohneKasten = true; return null; } g.boundingBox = k; return k;
  }
}

// --- Netze in Stücken ---
const AB = new Int32Array(4096), ZAHL = new Int32Array(4096), EB = new Float32Array(24), PM = new THREE.Matrix4(); let plan = -1, gemalt = false, zieh = null;
/** Ebenen eines Blickfelds aus Projektion mal Sicht: außerhalb, wenn a x + b y + c z + d < 0 */
function ebenen(m, E) { const e = m.elements; for (let i = 0; i < 6; i++) { const z = i >> 1, v = i & 1 ? -1 : 1; for (let j = 0; j < 4; j++) E[i * 4 + j] = e[j * 4 + 3] + v * e[j * 4 + z]; } }
function haken(R) { // ein einzelner Aufruf wird zu vielen Teilstücken, ohne dass das Material davon weiß
  if (zieh) return; const gl = R.getContext(), alt = gl.drawElements.bind(gl), X = gl.getExtension('WEBGL_multi_draw'); zieh = X ?? true; /* Firefox kennt die Erweiterung nicht: trotzdem nur einmal umhüllen, sonst verschachtelt sich der Ersatz je Bild */ gl.drawElements = (art, n, typ, ab) => { if (plan < 0) return alt(art, n, typ, ab); gemalt = true; if (X) { if (plan) X.multiDrawElementsWEBGL(art, ZAHL, 0, typ, AB, 0, plan); } else for (let i = 0; i < plan; i++) alt(art, ZAHL[i], typ, AB[i]); };
}
function planen(d, E, bild) {
  const { n, ab, zahl, k } = d; let m = 0, ende = -1, summe = 0;
  for (let i = 0; i < n; i++) { const o = i * 6, x0 = k[o], y0 = k[o + 1], z0 = k[o + 2], x1 = k[o + 3], y1 = k[o + 4], z1 = k[o + 5]; let da = true; for (let e = 0; e < 24 && da; e += 4) { const a = E[e], b = E[e + 1], c = E[e + 2]; da = a * (a > 0 ? x1 : x0) + b * (b > 0 ? y1 : y0) + c * (c > 0 ? z1 : z0) + E[e + 3] >= 0; }
    if (!da || bild && S.verdeckt(x0, y0, z0, x1, y1, z1)) continue; summe += zahl[i]; if (ende === i) ZAHL[m - 1] += zahl[i]; else { AB[m] = ab[i]; ZAHL[m++] = zahl[i]; } ende = i + 1; }
  plan = m; d.summe = summe;
}
function vor(R, sz, cam) { if (S?.offen && S.an) { haken(R); planen(this.stuecke, S.E, true); } }
function vorS(R, o, cam, sc) { if (S?.an) { haken(R); ebenen(PM.multiplyMatrices(sc.projectionMatrix, sc.matrixWorldInverse), EB); planen(this.stuecke, EB, false); } }
function nach(R) { if (gemalt) { const i = R.info.render, d = this.stuecke; i.triangles -= (d.ganz - d.summe) / 3; if (!plan) i.calls--; gemalt = false; } plan = -1; }
/** st: Ergebnis von ordnen() in den Einheiten der Punkte; das Netz steht schon an seinem Platz und bewegt sich nie */
export function stueckeln(m, st) {
  if (!st || st.length < 16) return m; const n = st.length / 8, I = m.geometry.index, B = I.array.BYTES_PER_ELEMENT, d = m.stuecke = { n, ab: new Int32Array(n), zahl: new Int32Array(n), k: new Float32Array(n * 6), ganz: I.count, summe: 0 }; m.updateMatrixWorld(true); if (n > 4096) return m;
  for (let i = 0; i < n; i++) { const o = i * 8; d.ab[i] = st[o] * B; d.zahl[i] = st[o + 1]; kasten.min.fromArray(st, o + 2); kasten.max.fromArray(st, o + 5); kasten.applyMatrix4(m.matrixWorld); kasten.min.toArray(d.k, i * 6); kasten.max.toArray(d.k, i * 6 + 3); }
  m.onBeforeRender = vor; m.onAfterRender = m.onAfterShadow = nach; m.onBeforeShadow = vorS; return m;
}

/** Nahe Schattenkarte aus zwei Teilen: Festes aus dem Speicher, Bewegtes in jedem Bild darüber */
export class Schattenspeicher {
  constructor(ctx, sky) { this.ctx = ctx; this.sky = sky; this.karte = null; this.noetig = true; this.aus = ctx.query.has('ohnespeicher'); this.stat = { fest: 0, bilder: 0 }; const R = ctx.renderer, m = R.shadowMap, alt = this.alt = m.render; m.render = (l, s, c) => { const o = S?.offen; if (S) S.offen = false; try { this._zeichne(l, s, c, alt, R, m); } finally { if (S) S.offen = o; } }; }
  /** Karte verwerfen (neue Größe) */
  neu() { this.karte?.depthTexture?.dispose(); this.karte?.dispose(); this.karte = null; this.noetig = true; }
  _zeichne(lichter, szene, kamera, alt, R, m) {
    const l = this.sky.sun, s = l?.shadow; if (this.aus || !s || !s.needsUpdate || !lichter.includes(l)) return alt.call(m, lichter, szene, kamera); const E = s.camera.layers, G = s.mapSize.x; this.stat.bilder++; if (this.karte && this.karte.width !== G) this.neu();
    if (this.noetig || !this.karte) { const k = s.map, f = this.sky.fern.shadow, fn = f.needsUpdate; f.needsUpdate = false; s.map = this.karte; E.mask = 1 << FEST; E.ohne = undefined; try { alt.call(m, lichter, szene, kamera); } finally { this.karte = s.map; s.map = k; f.needsUpdate = fn; } this.noetig = false; this.stat.fest++; }
    s.needsUpdate = true; E.mask = -1; E.ohne = 1 << FEST; const leeren = R.clear, ich = this; R.clear = function (...a) { if (s.map && R.getRenderTarget() === s.map && ich.karte) ich._kopiere(R, s.map, G); else leeren.apply(R, a); };
    try { alt.call(m, lichter, szene, kamera); } finally { R.clear = leeren; E.ohne = undefined; E.mask = 1; }
  }
  _kopiere(R, ziel, n) {
    const gl = R.getContext(), a = R.properties.get(this.karte).__webglFramebuffer, b = R.properties.get(ziel).__webglFramebuffer; R.state.buffers.depth.setMask(true);
    R.state.bindFramebuffer(gl.READ_FRAMEBUFFER, a); R.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, b); gl.blitFramebuffer(0, 0, n, n, 0, 0, n, n, gl.DEPTH_BUFFER_BIT, gl.NEAREST); R.state.bindFramebuffer(gl.READ_FRAMEBUFFER, null); R.state.bindFramebuffer(gl.FRAMEBUFFER, b);
  }
}
