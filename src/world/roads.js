// Straßen, Brücken, Ampeln, Schilder, Gleise. Geometrie baut ein Worker (roads-worker.js) kachelweise, hier wird nur geladen, gezeigt und Auskunft gegeben.
// Für andere (ctx.roads):
//   signal(knoten, kante) -> 'red' | 'yellow' | 'green' | null   Ampel für Verkehr, der über kante (Objekt oder Nummer) auf knoten zufährt; null = keine Ampel
//   signalInfo(knoten, kante) -> { state, rest } | null           rest = Sekunden bis zum Wechsel
//   crossings = [{ x, z, edges: [Kantennummern], gated, closed, setClosed(bool) }]   Bahnübergänge; closed sofort, Bäume brauchen einige Sekunden
//   height(x, z) -> Meter   sichtbare Oberfläche über dem Gelände (Fahrbahn .04, Gehweg bis .17, am Bahnübergang bis zur Schiene); kein Weg: 0
//   ready: Promise (erste Kacheln stehen), level(q) setzt die Sichtweite neu
import { fest, stueckeln } from '../gfx/sicht.js';
import * as THREE from 'three';
import { Netz, ebneStege } from './roads-net.js';
import { hub } from './roads-schiene.js';
import { EBENEN } from './roads-tex.js';
import { uni, belag, bau, tafel, lampen, draht } from './roads-mat.js';
import { X0, Z0, TILE, NTX, NTZ } from '../core/geo.js';
import { takt } from '../core/takt.js';
import { HANDY } from '../core/handy.js';
import { einmal, klein, netzEinmal } from '../core/sparen.js';

const RADIUS = [230, 380, 560], SCHWELLEN = 2400, stumm = () => {}, v3 = new THREE.Vector3(), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e3 = new THREE.Euler(), s3 = new THREE.Vector3();
const key = (i, j) => i * 73856093 ^ j * 19349663;

function netz(d, felder, mat, name) {
  const g = new THREE.BufferGeometry(); for (const [k, a, n, norm] of felder) g.setAttribute(k, new THREE.BufferAttribute(a, n, norm)); g.setIndex(new THREE.BufferAttribute(d.ix, 1)); if (d.c) g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...d.c), d.r);
  const m = new THREE.Mesh(g, mat); m.name = name; m.receiveShadow = true; m.raycast = stumm; if (d.o) m.position.fromArray(d.o); m.matrixAutoUpdate = false; m.updateMatrix(); stueckeln(m, d.st); netzEinmal(g); return m;
}
/** Handy: Der Worker fragt nur nach den Klassen 6, 7 und 11 (klasse() in roads-bau.js). Mit zwei Bit je Punkt statt acht sind es 5 MB statt 20 */
export const verdichtet = (k) => { const o = new Uint8Array(k.length >> 2), zu = new Uint8Array(256); zu[6] = 1; zu[7] = 2; zu[11] = 3; for (let i = 0, q = 0; i < o.length; i++, q += 4) o[i] = zu[k[q]] | zu[k[q + 1]] << 2 | zu[k[q + 2]] << 4 | zu[k[q + 3]] << 6; return o; };
const flach = (d, mat, name) => netz(d, [['position', d.p, 3], ['normal', d.no, 4, true], ['aUv', d.uv, 2], ['aA', d.a, 4], ['aB', d.b, 4]], mat, name);
const bauteil = (d, mat, name) => { const m = netz(d, [['position', d.p, 3], ['normal', d.no, 4, true], ['color', d.co, 4, true]], mat, name); m.castShadow = true; return fest(m); };

export default {
  id: 'roads', crossings: [],
  /** Der Worker rechnet Kachelbilder, Ampeln und die ersten Kacheln schon, während Himmel und Gelände entstehen; seine Post bleibt liegen, bis init da ist */
  vorab(ctx) { return this.frueh ??= this._frueh(ctx); },
  async _frueh(ctx) {
    this.ctx = ctx; await ctx.nach?.('world'); const w = ctx.world, d = this.daten = { roads: { names: w.roads.names, nodes: w.roads.nodes, edges: w.roads.edges }, rail: w.rail, hoehen: w.h.slice(), klassen: w.classes ? HANDY ? verdichtet(w.classes) : w.classes.slice() : null, klein: HANDY };
    try { this.werker = new Worker(new URL('./roads-worker.js', import.meta.url), { type: 'module', name: 'strassen' }); this.post = []; this.werker.onmessage = ({ data }) => { if (this.post) this.post.push(data); else this._an(data); }; this.werker.onerror = (e) => console.error('[strassen] Worker', e.message); this.werker.postMessage({ art: 'start', d }, [d.hoehen.buffer, ...(d.klassen ? [d.klassen.buffer] : [])]); this.sende = (m) => this.werker.postMessage(m); }
    catch (e) { console.warn('[strassen] ohne Worker', e); this.werker = this.post = null; return; }
    this.kacheln = new Map(); this.offen = new Set(); this._start();
  },
  _start() { const { ctx } = this, q = ctx.query, x = +(q?.get('x') ?? ctx.player?.pos?.x ?? 0), z = +(q?.get('z') ?? ctx.player?.pos?.z ?? 0); this._waehle(new THREE.Vector3(x, ctx.world.height(x, z) + 10, z)); },
  async init(ctx) {
    this.ctx = ctx; await this.vorab(ctx); const w = ctx.world, { scene } = ctx; this.gruppe = new THREE.Group(); this.gruppe.name = 'strassen'; scene.add(this.gruppe); this.kacheln ??= new Map(); this.offen ??= new Set(); this.zellen = new Map(); this.schalt = new Map(); this.anlagen = [];
    this.net = new Netz(ebneStege({ edges: w.roads.edges, nodes: w.roads.nodes, names: w.roads.names }, { y: (x, z) => w.height(x, z) })); /* gleiche Kanten wie im Worker */ this.net.grund = (x, z) => w.height(x, z); this.net.hub = (i, s, y) => hub(this.net, i, s, y);
    this.mat = { flach: belag('flach'), hoch: belag('hoch'), fern: belag('fern'), bau: bau(), draht: draht(), lampen: lampen(), tafel: null };
    this.maske = new THREE.DataTexture(new Uint8Array(NTX * NTZ), NTX, NTZ, THREE.RedFormat); this.maske.needsUpdate = true; uni.uMaske.value = this.maske;
    this.auf = {}; const warte = (a) => new Promise((r) => { this.auf[a] = r; }); this._schwellen(); const netzDa = warte('global'), fertig = Promise.all([warte('texturen'), warte('bilder'), netzDa]), spaetestens = () => new Promise((r) => setTimeout(r, 9000));
    if (!this.werker) { const { Werk } = await import('./roads-werk.js'), k = new Werk(this.daten); this.sende = (m) => setTimeout(() => this._an({ art: m.art, nr: m.nr, d: m.art === 'fern' ? k.fern() : k.kachel(m.nr) })); for (const a of ['bilder', 'global', 'texturen']) setTimeout(() => this._an({ art: a, d: k[a]() })); }
    if (!this.werker) this._start(); this.fernDa = false; this.daten = null; const post = this.post; this.post = null; for (const m of post ?? []) this._an(m);
    this.ready = fertig.then(() => new Promise((r) => { this.erste = r; if (!this.offen.size) r(); })); await Promise.race([netzDa, spaetestens()]); // Brücken, Ampeln und Höhen braucht der weitere Aufbau. Kacheln und Bilder dürfen nebenher kommen, das erste Bild wartet darauf (startet, main.js)
    this.startet = true; this.ready.then(() => { this.startet = false; });
    if (HANDY) await Promise.race([this.ready, spaetestens()]); // eins nach dem anderen: Was der Worker zum Malen der Beläge braucht, ist wieder frei, bevor Häuser und Bäume kommen
    ctx.bus.on('settings', ({ k }) => { if (k === 'quality') this.letzte = null; });
  },
  level() { this.letzte = null; },

  // --- Post vom Worker ---
  _an({ art, d, nr, text }) {
    if (art === 'fehler') { console.error('[strassen]', text); if (nr != null) this.offen.delete(nr); if (this.erste && !this.offen.size) { this.erste(); this.erste = null; } return; }
    if (art === 'texturen') {
      const L = EBENEN.length, an = [2, 4, 8][this.ctx.quality], t = (a, srgb) => { const x = new THREE.DataArrayTexture(a, d.n, d.n, L); x.format = THREE.RGBAFormat; x.wrapS = x.wrapT = THREE.RepeatWrapping; x.minFilter = THREE.LinearMipmapLinearFilter; x.magFilter = THREE.LinearFilter; x.generateMipmaps = true; x.anisotropy = an; if (srgb) x.colorSpace = THREE.SRGBColorSpace; x.needsUpdate = true; return einmal(x); };
      uni.uFarbe.value = t(d.farbe, true); uni.uNor.value = t(d.nor, false); this.gruppe.visible = true;
    } else if (art === 'bilder') {
      const t = (b, sch) => { const x = new THREE.Texture(b); x.flipY = false; x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = sch; x.generateMipmaps = true; x.minFilter = THREE.LinearMipmapLinearFilter; x.needsUpdate = true; return x; }; uni.uBild.value = einmal(t(d.fahrbahn, 4)); this.mat.tafel = tafel(klein(t(d.atlas, 8)));
    } else if (art === 'global') this._global(d);
    else if (art === 'fern') { for (const q of d) { const m = flach(q, this.mat.fern, 'strassen-fern'); m.renderOrder = 1; this.gruppe.add(m); } }
    else if (art === 'kachel') { this.offen.delete(nr); if (d) (this.neu ??= []).push(d); else this.kacheln.set(nr, { T: nr, teile: [], koerper: [] }); if (!this.ctx.booted) this._einbauen(99); }
    this.auf[art]?.(); if (this.erste && !this.offen.size) { this.erste(); this.erste = null; }
  },
  _global(d) {
    this.net.huebe = d.huebe; this.zellen.clear(); this.anlagen = d.anlagen; for (const [k, a, g] of d.schalt) this.schalt.set(k, [this.anlagen[a], g]);
    const l = netz({ ix: d.lampen.ix }, [['position', d.lampen.p, 3], ['aS', d.lampen.s, 4], ['aZ', d.lampen.z, 1]], this.mat.lampen, 'ampellampen'); l.frustumCulled = false; l.receiveShadow = false; this.lampen = l; this.gruppe.add(l);
    for (const b of d.bruecken) { const m = bauteil(b, this.mat.bau, 'grosse-bruecke'); this.gruppe.add(m); (this.bruecken ??= []).push(m); }
    const w = this.ctx.world; for (const k of d.koerper) { if (k.a) { const [ax, az, ay] = k.a, [bx, bz, by] = k.b, dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1; w.addCollider({ type: 'poly', pts: k.pts, y0: Math.min(ay, by) - .5, y1: Math.max(ay, by), top: (x, z) => ay + (by - ay) * Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), walkable: true, kind: 'bridge' }); } else w.addCollider({ type: 'poly', pts: k.pts, y0: k.y0, y1: k.y1, kind: k.art }); }
    this._schranken(d.schranken);
  },

  // --- Kacheln ---
  _waehle(c) {
    const w = this.ctx.world, R = RADIUS[this.ctx.quality], hoch = Math.max(0, c.y - w.height(c.x, c.z) - 50), soll = []; const i0 = Math.max(0, Math.floor((c.x - R - X0) / TILE)), i1 = Math.min(NTX - 1, Math.floor((c.x + R - X0) / TILE)), j0 = Math.max(0, Math.floor((c.z - R - Z0) / TILE)), j1 = Math.min(NTZ - 1, Math.floor((c.z + R - Z0) / TILE)), dist = (T) => { const x = X0 + T % NTX * TILE, z = Z0 + (T / NTX | 0) * TILE; return Math.hypot(Math.max(x - c.x, 0, c.x - x - TILE), Math.max(z - c.z, 0, c.z - z - TILE), hoch); };
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const T = j * NTX + i, d = dist(T); if (d < R && !this.kacheln.has(T) && !this.offen.has(T)) soll.push([d, T]); } soll.sort((a, b) => a[0] - b[0]);
    for (const [, T] of soll) { if (this.offen.size >= (this.ctx.booted ? 2 : 9)) break; this.offen.add(T); this.sende({ art: 'kachel', nr: T }); }
    for (const [T, k] of this.kacheln) { const d = dist(T); if (d > R * 1.35 + 60) this._weg(T, k); else { const nah = d < 330; for (const m of k.klein ?? []) m.visible = nah; } } return soll.length;
  },
  _einbauen(n) {
    while (n-- > 0 && this.neu?.length) {
      const d = this.neu.shift(), k = { T: d.T, teile: [], klein: [], koerper: [], schwellen: d.schwellen }, da = (m, o) => { m.renderOrder = o; k.teile.push(m); this.gruppe.add(m); return m; };
      if (d.flach) da(flach(d.flach, this.mat.flach, 'strasse'), 2); if (d.hoch) da(flach(d.hoch, this.mat.hoch, 'gehweg'), 0); if (d.bau) da(bauteil(d.bau, this.mat.bau, 'strassenbau'), 0);
      if (d.tafel && this.mat.tafel) { const m = netz(d.tafel, [['position', d.tafel.p, 3], ['normal', d.tafel.no, 3, true], ['uv', d.tafel.uv, 2]], this.mat.tafel, 'schilder'); m.castShadow = true; k.klein.push(da(fest(m), 0)); }
      if (d.draht) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(d.draht, 3)); const m = new THREE.LineSegments(g, this.mat.draht); m.name = 'fahrdraht'; m.position.set(d.ox, 0, d.oz); m.matrixAutoUpdate = false; m.updateMatrix(); m.raycast = stumm; k.klein.push(da(m, 3)); }
      for (let i = 0; d.kreise && i < d.kreise.length; i += 5) k.koerper.push(this.ctx.world.addCollider({ type: 'circle', x: d.kreise[i], z: d.kreise[i + 1], r: d.kreise[i + 2], y0: d.kreise[i + 3], y1: d.kreise[i + 4], kind: 'pole' }));
      this.kacheln.set(d.T, k); this.maske.image.data[d.T] = 255; this.maske.needsUpdate = true; this.schwNeu = true;
    }
  },
  _weg(T, k) { for (const m of k.teile) { this.gruppe.remove(m); m.geometry.dispose(); } for (const c of k.koerper) this.ctx.world.removeCollider(c); this.kacheln.delete(T); this.maske.image.data[T] = 0; this.maske.needsUpdate = true; },
  _schwellen() { const g = new THREE.BoxGeometry(2.6, .2, .26).translate(0, -.1, 0), n = g.attributes.position.count, c = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { const o = g.attributes.position.getY(i) > -.05 ? 1 : .8; c[i * 4] = 168 * o; c[i * 4 + 1] = 162 * o; c[i * 4 + 2] = 150 * o; } g.setAttribute('color', new THREE.BufferAttribute(c, 4, true)); g.deleteAttribute('uv'); const m = this.schw = new THREE.InstancedMesh(g, this.mat.bau, SCHWELLEN); m.count = 0; m.name = 'schwellen'; m.receiveShadow = true; m.frustumCulled = false; m.raycast = stumm; this.gruppe.add(m); },
  _schwellenUm(c) { const R2 = 90 * 90, m = this.schw, a = m.instanceMatrix.array; let n = 0; const hoch = c.y - this.ctx.world.height(c.x, c.z) > 60; if (!hoch) for (const k of this.kacheln.values()) { const s = k.schwellen; if (!s) continue; const x = X0 + k.T % NTX * TILE, z = Z0 + (k.T / NTX | 0) * TILE; if (Math.max(x - c.x, c.x - x - TILE, z - c.z, c.z - z - TILE) > 90) continue; for (let i = 0; i < s.length && n < SCHWELLEN; i += 4) { const dx = s[i] - c.x, dz = s[i + 2] - c.z; if (dx * dx + dz * dz > R2) continue; const w = s[i + 3], co = Math.cos(w), si = Math.sin(w), o = n++ * 16; a[o] = co; a[o + 1] = 0; a[o + 2] = -si; a[o + 3] = 0; a[o + 4] = 0; a[o + 5] = 1; a[o + 6] = 0; a[o + 7] = 0; a[o + 8] = si; a[o + 9] = 0; a[o + 10] = co; a[o + 11] = 0; a[o + 12] = s[i]; a[o + 13] = s[i + 1]; a[o + 14] = s[i + 2]; a[o + 15] = 1; } } m.count = n; m.visible = n > 0; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, n * 16); m.instanceMatrix.needsUpdate = true; },

  // --- Bahnübergänge ---
  _schranken(l) {
    const nB = l.reduce((s, o) => s + o.baeume.length, 0), nL = l.reduce((s, o) => s + o.lampen.length, 0), P = [], C = [], I = []; for (let k = 0; k < 9; k++) { const x0 = k / 9, x1 = (k + 1) / 9, c = k & 1 ? [235, 232, 224, 30] : [190, 36, 30, 30]; for (const [a, b] of [[[0, 1], [1, 1]], [[1, 1], [1, -1]], [[1, -1], [-1 + 1, -1]], [[0, -1], [0, 1]]]) { const n = P.length / 3; P.push(x0, a[1] * .055, (a[0] - .5) * .07, x1, a[1] * .055, (a[0] - .5) * .07, x1, b[1] * .055, (b[0] - .5) * .07, x0, b[1] * .055, (b[0] - .5) * .07); for (let q = 0; q < 4; q++) C.push(...c); I.push(n, n + 2, n + 1, n, n + 3, n + 2, n, n + 1, n + 2, n, n + 2, n + 3); } }
    for (const [x0, x1, h, t, c] of [[-.17, 0, .035, .2, [92, 98, 102, 60]], [-.2, -.09, .15, .13, [62, 67, 70, 40]]]) for (const [f, u, r] of [[0, 1, 2], [0, 2, 1], [1, 0, 2]]) for (const g of [1, -1]) { const e = [(x1 - x0) / 2, h, t], m = [(x0 + x1) / 2, 0, 0], n = P.length / 3; for (const [a, b] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) { const q = [0, 0, 0]; q[f] = m[f] + e[f] * g; q[u] = m[u] + e[u] * a; q[r] = m[r] + e[r] * b; P.push(...q); C.push(...c); } I.push(n, n + 1, n + 2, n, n + 2, n + 3, n, n + 2, n + 1, n, n + 3, n + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Uint8BufferAttribute(C, 4, true)); g.setIndex(I); g.computeVertexNormals(); { const N0 = g.attributes.normal; for (let i = 0; i < N0.count; i++) { const y = P[i * 3 + 1]; N0.setXYZ(i, 0, y > 0 ? .8 : .1, P[i * 3 + 2] > 0 ? .6 : -.6); } }
    if (nB) { const b = this.baum = new THREE.InstancedMesh(g, this.mat.bau, nB); b.name = 'schrankenbaeume'; b.castShadow = true; b.frustumCulled = false; b.raycast = stumm; this.gruppe.add(b); } if (nL) { const z = this.rotlicht = new THREE.InstancedMesh(new THREE.CircleGeometry(.11, 12), new THREE.MeshBasicMaterial({ color: '#fff' }), nL); z.name = 'blinklicht'; z.frustumCulled = false; z.raycast = stumm; this.gruppe.add(z); }
    let b = 0, r = 0; const sys = this; this.crossings.length = 0; for (const o of l) { const c = { x: o.x, z: o.z, edges: o.i, gated: o.schranke, closed: false, auf: 1, warte: 0, baeume: o.baeume.map((q) => [b++, q]), lampen: o.lampen.map((q) => [r++, q]), koerper: [], setClosed(v) { v = !!v; if (v === this.closed) return; this.closed = v; this.warte = v ? 2.5 : 0; this.laeuft = true; if (!v) { for (const k of this.koerper) sys.ctx.world.removeCollider(k); this.koerper = []; } sys._licht(this); sys.ctx.bus.emit('crossing', { crossing: this, closed: v }); } }; this.crossings.push(c); this._baeume(c); for (const [i, q] of c.lampen) { m4.makeRotationY(Math.atan2(q[3], q[4])).setPosition(q[0], q[1], q[2]); this.rotlicht.setMatrixAt(i, m4); } this._licht(c); }
    if (this.rotlicht) this.rotlicht.instanceMatrix.needsUpdate = true;
  },
  _baeume(c) { for (const [i, [x, y, z, w, l]] of c.baeume) { e3.set(0, w, c.auf * 1.38, 'YXZ'); q4.setFromEuler(e3); m4.compose(v3.set(x, y + 1, z), q4, s3.set(l, 1, 1)); this.baum.setMatrixAt(i, m4); } if (this.baum) this.baum.instanceMatrix.needsUpdate = true; },
  _licht(c) { const f = this._f ??= new THREE.Color(); for (const [i, q] of c.lampen) { if (c.closed && (q[5] === 0 || c.warte > 0 && q[5] === 1)) { if (q[5] === 0) f.setRGB(c.warte > 1.2 ? .06 : 2.2, .06, .04); else f.setRGB(c.warte > 1.2 ? 2.1 : .06, c.warte > 1.2 ? 1.1 : .04, .05); } else f.setRGB(q[5] ? .05 : .06, q[5] ? .035 : .008, .006); this.rotlicht.setColorAt(i, f); } if (this.rotlicht?.instanceColor) this.rotlicht.instanceColor.needsUpdate = true; },

  // --- Auskunft ---
  signalInfo(n, kante) { const i = typeof kante === 'number' ? kante : kante?.i, s = this.schalt.get(n * 65536 + i); if (!s) return null; const [A, g] = s; if (g < 0) return { state: 'green', rest: 99 }; const u = (((this.ctx.time.now + A.versatz) % A.Z) + A.Z) % A.Z, [a, b] = A.gruppen[g]; return u >= a && u < b ? { state: 'green', rest: b - u } : u >= b && u < b + 3 ? { state: 'yellow', rest: b + 3 - u } : { state: 'red', rest: (a - u + A.Z) % A.Z }; },
  signal(n, kante) { return this.signalInfo(n, kante)?.state ?? null; },
  height(x, z) {
    const i = Math.floor(x / 16), j = Math.floor(z / 16), k = i * 65536 + j; let l = this.zellen.get(k); if (!l) { const G = this.ctx.world.roads.grid, s = new Set(); for (let a = Math.floor((x - 24) / 32); a <= Math.floor((x + 24) / 32); a++) for (let b = Math.floor((z - 24) / 32); b <= Math.floor((z + 24) / 32); b++) for (const e of G.get(key(a, b)) ?? []) s.add(e.i); l = [...s].filter((n) => { const e = this.net.edges[n]; for (let q = 2; q < e.p.length; q += 2) if (abstand(e.p, q, i * 16 + 8, j * 16 + 8) < e.w / 2 + 14.5 + 9) return true; return false; }); if (this.zellen.size > 4000) this.zellen.clear(); this.zellen.set(k, l); }
    return l.length ? this.net.hoehe(x, z, l) : 0;
  },

  frame(real, ctx) {
    uni.uZeit.value = ctx.time.now; uni.uNacht.value = ctx.sky?.night ?? 0; if (this.mat.tafel) this.mat.tafel.emissiveIntensity = .03 + .1 * uni.uNacht.value; const c = ctx.camera.position; if (!Number.isFinite(c.x)) return;
    if (this.neu?.length) { const kb = this.neu[0].kb ??= takt.gross(this.neu[0]); if (takt.darf(ctx, 'strassen', 1, kb)) { const t0 = performance.now(); this._einbauen(1); takt.nimm(ctx, performance.now() - t0, kb); } }
    if (!this.letzte || this.letzte.distanceToSquared(c) > 400 || ctx.time.frame % 45 === 0) { (this.letzte ??= new THREE.Vector3()).copy(c); const n = this._waehle(c); if (!this.fernDa && !n && !this.offen.size && this.anlagen.length) { this.fernDa = true; this.sende({ art: 'fern' }); } if (this.lampen) this.lampen.visible = c.y - ctx.world.height(c.x, c.z) < 250; for (const b of this.bruecken ?? []) b.visible = b.position.distanceTo(c) < 5200; }
    if (this.schwNeu || !this.schwO || this.schwO.distanceToSquared(c) > 144) { this.schwNeu = false; (this.schwO ??= new THREE.Vector3()).copy(c); this._schwellenUm(c); }
  },
  update(dt, ctx) {
    for (const c of this.crossings) { if (!c.laeuft) continue; const alt = c.warte; if (c.warte > 0) { c.warte -= dt; if (alt > 1.2 && c.warte <= 1.2 || c.warte <= 0) this._licht(c); continue; } const z = c.closed ? 0 : 1, d = z - c.auf; c.auf += Math.sign(d) * Math.min(Math.abs(d), dt / (c.closed ? 5 : 4)); this._baeume(c); if (c.auf === z) { c.laeuft = false; if (c.closed) for (const [, [x, y, zz, w, l]] of c.baeume) c.koerper.push(ctx.world.addCollider({ type: 'box', x: x + Math.cos(w) * l / 2, z: zz - Math.sin(w) * l / 2, w: l, d: .15, rot: w, y0: y + .3, y1: y + 1.1, kind: 'barrier' })); } }
  },
};
function abstand(p, k, x, z) { const ex = p[k] - p[k - 2], ez = p[k + 1] - p[k - 1], l = ex * ex + ez * ez || 1e-9, t = Math.max(0, Math.min(1, ((x - p[k - 2]) * ex + (z - p[k - 1]) * ez) / l)); return Math.hypot(x - p[k - 2] - ex * t, z - p[k - 1] - ez * t); }
