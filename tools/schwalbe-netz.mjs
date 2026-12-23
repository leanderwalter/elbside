// Kommt die Schwalbe wirklich überall durch? Prüft das ganze Straßennetz (Klassen 0 bis 9) mit allen festen Körpern des Spiels und fährt danach lange Zufallsrouten mit der echten Fahrphysik.
//
//   node tools/schwalbe-netz.mjs [--teil netz,fahrt,bild] [--routen 12] [--saat 7] [--um x,z,r] [--ohne wahrzeichen,moebel] [--frisch] [--zeilen 40]
//     netz   jede Kante alle 0,5 m (Höhe) und alle 2 m (Durchlass): Stufen, Löcher, Steilstellen, Wasser, Körper in der Fahrbahn, Brückenanschlüsse, Zusammenhang der Stadtteile
//     fahrt  Zufallsrouten mit src/vehicles/schwalbe.js, einfacher Wegfolger, Zeitraffer: Stürze, Hängenbleiben (< 1 m/s länger als 3 s), unter dem Gelände, neben der Brücke
//     bild   die zehn schlimmsten Stellen im laufenden Spiel nachfahren und fotografieren (Browser, Spur SHOT_LOCK=schwalbe)
//   Ergebnisse: .shots/schwalbe-netz/{netz,fahrt,rang}.json und bild-NN-*.png. Rückgabe 1, wenn es Stellen gibt, an denen man nicht durchkommt.
//
// Die Welt wird ohne Browser aus denselben Modulen gebaut wie im Spiel: world.js, roads-werk.js (Masten, Schilder, Geländer), physics.js (Auffahrten), landmarks/*, vegetation*, furniture-place.js.
// Jeder Körper weiß, aus welcher Datei er kommt (c.von). So steht zu jedem Fund gleich, wer zuständig ist.
import { registerHooks } from 'node:module';
import { readFileSync, existsSync, mkdirSync, writeFileSync, statSync, readdirSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { setPriority } from 'node:os';
import { fileURLToPath } from 'node:url';
try { setPriority(2); } catch { /* egal */ }
const o = {}; for (let i = 2; i < process.argv.length; i++) if (process.argv[i].startsWith('--')) { const k = process.argv[i].slice(2); o[k] = process.argv[i + 1]?.startsWith('--') || process.argv[i + 1] == null ? '1' : process.argv[++i]; }
const oben = new URL('../', import.meta.url), AUS = fileURLToPath(new URL('.shots/schwalbe-netz/', oben)), TEILE = (o.teil ?? 'netz,fahrt').split(','), OHNE = new Set((o.ohne ?? '').split(',')), t0 = Date.now();
mkdirSync(AUS, { recursive: true });
const R = (v, n = 2) => v == null || !Number.isFinite(v) ? null : +v.toFixed(n), kmh = (v) => v * 3.6, sag = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0).padStart(4)} s]`, ...a), atme = () => new Promise((r) => setImmediate(r)), klemm = (v, a, b) => v < a ? a : v > b ? b : v, dreh = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
const UM = o.um?.split(',').map(Number) ?? null, drin = (x, z) => !UM || Math.hypot(x - UM[0], z - UM[1]) < UM[2];
const { default: THREE_ } = { default: await import('three') }, THREE = THREE_;

// ---------------------------------------------------------------- Umgebung: so viel Browser, wie die Module zum Bauen brauchen
registerHooks({
  load(url, ctx, next) {
    if (/\.css$/.test(url)) return { format: 'module', source: 'export default ""', shortCircuit: true };
    const r = next(url, ctx); if (url.startsWith('file:') && url.includes('/src/') && r.source) { const s = String(r.source); if (s.includes('import.meta.glob')) return { ...r, source: s.replace(/import\.meta\.glob\((\[[^\]]*\]|'[^']*')\)/g, '({})') }; } return r;
  },
});
const leer = () => {}, STIFT0 = { measureText: (t) => ({ width: String(t).length * 8, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 }), getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(Math.max(1, w * h * 4 | 0)), width: w, height: h }), createImageData: (w, h) => ({ data: new Uint8ClampedArray(Math.max(1, (w.width ?? w) * (h ?? w.height) * 4 | 0)), width: w, height: h }), createLinearGradient: () => ({ addColorStop: leer }), createRadialGradient: () => ({ addColorStop: leer }), createConicGradient: () => ({ addColorStop: leer }), createPattern: () => ({ setTransform: leer }) };
const stift = (c) => new Proxy({ ...STIFT0, canvas: c }, { get: (z, k) => k in z ? z[k] : leer, set: (z, k, w) => { z[k] = w; return true; } });
class Leinwand { constructor(w = 300, h = 150) { this.width = w; this.height = h; this.style = {}; } getContext() { return this._g ??= stift(this); } toDataURL() { return ''; } transferToImageBitmap() { return this; } convertToBlob() { return Promise.resolve(new Blob([])); } addEventListener() {} removeEventListener() {} setAttribute() {} appendChild() {} append() {} remove() {} }
globalThis.OffscreenCanvas = Leinwand; globalThis.document = { baseURI: new URL('public/', oben).href, fonts: { ready: Promise.resolve(), load: async () => [] }, createElement: () => new Leinwand(), createElementNS: () => new Leinwand(), addEventListener: leer, head: { append: leer }, body: { append: leer } }; globalThis.window = globalThis; globalThis.Path2D ??= class { constructor() { return new Proxy(this, { get: (z, k) => z[k] ?? leer }); } }; globalThis.Image ??= Leinwand; globalThis.ImageData ??= class { constructor(d, w, h) { this.data = d; this.width = w; this.height = h; } }; globalThis.addEventListener ??= leer; globalThis.requestAnimationFrame ??= leer;
const fetch0 = globalThis.fetch; globalThis.fetch = async (u) => { const p = new URL(u, document.baseURI); if (p.protocol !== 'file:') return fetch0(u); if (!existsSync(p)) return { ok: false, status: 404, headers: new Map() }; const b = readFileSync(p); return { ok: true, status: 200, headers: new Map(), json: async () => JSON.parse(b), text: async () => String(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), blob: async () => new Blob([b]) }; };
globalThis.createImageBitmap ??= async () => new Leinwand(4, 4); const warn0 = console.warn, err0 = console.error; const STUMM = /\[(welt|wahrzeichen|strassen|pflanzen)\]|THREE\./; console.warn = (...a) => { if (!STUMM.test(String(a[0])) || o.laut) warn0(...a); };
/** 8-Bit-Graustufen-PNG ohne Zeilensprung */
function png(datei) {
  const b = readFileSync(datei), W = b.readUInt32BE(16), H = b.readUInt32BE(20), t = []; for (let i = 8; i < b.length;) { const n = b.readUInt32BE(i), a = b.toString('latin1', i + 4, i + 8); if (a === 'IDAT') t.push(b.subarray(i + 8, i + 8 + n)); i += n + 12; } const d = inflateSync(Buffer.concat(t)), out = new Uint8Array(W * H);
  for (let y = 0, p = 0; y < H; y++) { const f = d[p++], r = y * W, v = r - W; for (let x = 0; x < W; x++) { const a = x ? out[r + x - 1] : 0, c = y ? out[v + x] : 0, e = x && y ? out[v + x - 1] : 0; let q = 0; if (f === 1) q = a; else if (f === 2) q = c; else if (f === 3) q = a + c >> 1; else if (f === 4) { const g = a + c - e, pa = Math.abs(g - a), pb = Math.abs(g - c), pc = Math.abs(g - e); q = pa <= pb && pa <= pc ? a : pb <= pc ? c : e; } out[r + x] = d[p++] + q & 255; } } return out;
}
const { default: welt } = await import('../src/world/world.js'), { Bus } = await import('../src/core/bus.js'), geo = await import('../src/core/geo.js');
const griff = () => ({ stop: leer, setVolume: leer, setRate: leer, setRpm: leer, setLoad: leer, setPos: leer });
/** antwortet auf alles mit nichts (Oberfläche, Geschichte und andere Systeme, die das Bauen nur streift) */
const nix = () => new Proxy(function () {}, { get: (z, k) => k === 'then' ? undefined : k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : z[k] ?? (typeof k === 'string' ? leer : undefined), apply: () => undefined });
class Figur { constructor() { this.object3d = new THREE.Group(); this.ctl = {}; this.n = ''; } play(n) { this.n = n; } update() {} say() {} setSpeed() {} setVisible() {} lookAt() {} hold() {} dispose() {} }

const bus = new Bus(), renderer = { capabilities: { maxTextureSize: 8192, getMaxAnisotropy: () => 1, isWebGL2: true }, initTexture: leer, render: leer, getRenderTarget: () => null, setRenderTarget: leer, getContext: () => nix(), shadowMap: {}, info: { memory: {}, render: {} }, getClearColor: leer, getClearAlpha: () => 1, setClearColor: leer, clear: leer, getPixelRatio: () => 1, getSize: (v) => v.set(1280, 720), compile: leer };
const ctx = {
  THREE, world: welt, bus, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(60, 16 / 9, .1, 14000), renderer, canvas: new Leinwand(), uiRoot: nix(), t: (q) => q?.de ?? q, settings: {}, time: { now: 0, dt: 0, frame: 0, scale: 1 }, systems: [], quality: 1, query: new URLSearchParams(), paused: false, playing: true, booted: true,
  sky: { night: 0, hour: 14, weather: 'clear', wind: { x: 1, z: 0 }, sunDir: new THREE.Vector3(.3, .8, .4) }, input: { axis: () => 0, down: () => false, pressed: () => false, label: () => '', enabled: true }, audio: { play: griff, engine: griff, register: leer, music: leer }, ui: { toast: leer, marker: leer, isOpen: () => false, prompt: leer, subtitle: async () => {}, phone: null }, save: { get: (k, d) => d, set: leer, money: 50, addMoney: leer }, people: { make: () => new Figur() }, minigames: { active: null, list: [], register: leer }, interact: { add: () => leer }, cam: nix(), map: null,
};
ctx.player = { person: new Figur(), vehicle: null, mode: 'foot', pos: new THREE.Vector3(), animName: '', locked: false, exit() { const v = this.vehicle; this.vehicle = null; if (v) v.driver = null; }, launch: leer, ragdoll: leer, teleport: leer, lock: leer, unlock: leer };
ctx.vehicles = { list: [], types: {}, fx: null, register: leer, spawn: () => null, remove: leer };

// ---------------------------------------------------------------- Welt mit allen festen Körpern
let VON = 'src/world/world.js'; const ZAHL = {};
{ const add = welt.addCollider; welt.addCollider = function (c) { c.von ??= c.kind === 'building' ? 'public/data/buildings' : VON; ZAHL[c.von] = (ZAHL[c.von] ?? 0) + 1; return add.call(this, c); }; }
const mt = (p) => { try { return statSync(new URL(p, oben)).mtimeMs | 0; } catch { return 0; } };
/** rechnet einmal und merkt sich das Ergebnis, solange sich die Quellen nicht ändern */
async function merken(name, quellen, fn) { const f = AUS + `cache-${name}.json`, k = quellen.map(mt).join(); if (!o.frisch && existsSync(f)) { const d = JSON.parse(readFileSync(f)); if (d.k === k) return d.d; } const d = await fn(); writeFileSync(f, JSON.stringify({ k, d })); return d; }
const DATEN = ['public/data/roads.json', 'public/data/terrain.bin', 'public/data/buildings/index.json'];
const { X0, Z0, X1, Z1, TILE, NTX, NTZ } = geo;
const werk = {};

async function weltBauen() {
  welt._classes = async () => png(new URL('public/data/ground.png', oben)); await welt.init(ctx); sag('Gelände, Netz, Orte');
  const alle = []; for (let j = 0; j < NTZ; j++) for (let i = 0; i < NTX; i++) alle.push(welt.tileBuildings(i, j)); const haeuser = (await Promise.all(alle)).flat(); werk.haeuser = haeuser; sag(haeuser.length, 'Häuser');
  { const ix = JSON.parse(readFileSync(new URL('public/data/buildings/index.json', oben))); VON = 'public/data/buildings/index.json (Mauern, Dächer)'; // wie buildings.js
    for (const q of (ix.mauern ?? []).filter((q) => q.p && q.h > .3)) { let a = 1e9, b = -1e9; for (let i = 0; i < q.p.length; i += 2) { const y = welt.height(q.p[i], q.p[i + 1]); a = Math.min(a, y); b = Math.max(b, y); } welt.addCollider({ type: 'poly', pts: q.p, y0: a - 1, y1: b + q.h, kind: 'wall' }); }
    for (const q of (ix.daecher ?? []).filter((q) => q.p && !(q.p[0] > 1130 && q.p[0] < 1330 && q.p[1] > -260 && q.p[1] < -60))) welt.addCollider({ type: 'poly', pts: q.p, y0: q.h - .32, y1: q.h, walkable: true, kind: 'roof' }); }
  await strassen(); if (!OHNE.has('wahrzeichen')) await wahrzeichen(); if (!OHNE.has('baeume')) await pflanzen(); if (!OHNE.has('moebel')) await moebel();
  VON = 'src/vehicles/physics.js (bridgeRamps)'; const { bridgeRamps } = await import('../src/vehicles/physics.js'); werk.rampen = bridgeRamps(welt); VON = '?';
  try { VON = 'src/story/collectibles.js'; const { default: fund } = await import('../src/story/collectibles.js'); fund.ctx = ctx; const O = await import('../src/story/collectibles-orte.js'); fund.arten = { tafel: O.TAFELN.map(([id, x, z, h]) => ({ id, x, z, h, y: welt.height(x, z) })), schanze: O.SCHANZEN.map((q) => ({ ...q })), blick: O.BLICKE.map((q) => ({ ...q })), zwerg: O.ZWERGE.map((q) => ({ ...q })) }; fund.schilder(); } catch (e) { sag('Fundstücke fehlen:', e.message); }
  try { VON = 'src/story/schwalbe-orte.js'; const { Orte, ORTE } = await import('../src/story/schwalbe-orte.js'), s = new Orte({ ctx, st: { orte: {} } }); for (const q of ORTE) s._bau(q); } catch (e) { sag('Schwalbe-Orte fehlen:', e.message); } VON = '?';
  sag('Körper je Datei:', JSON.stringify(ZAHL));
}
async function strassen() {
  const { default: strassen } = await import('../src/world/roads.js'), { Netz } = await import('../src/world/roads-net.js'), { hub } = await import('../src/world/roads-schiene.js'), w = welt; ctx.roads = strassen; strassen.ctx = ctx; strassen.zellen = new Map(); strassen.crossings = []; const net = strassen.net = new Netz({ edges: w.roads.edges, nodes: w.roads.nodes, names: w.roads.names }); net.grund = (x, z) => w.height(x, z); net.hub = (i, s, y) => hub(net, i, s, y);
  const d = await merken('strassen', [...DATEN, 'public/data/rail.json', ...readdirSync(new URL('src/world/', oben)).filter((n) => /^roads-/.test(n)).map((n) => 'src/world/' + n)], async () => {
    const { Werk } = await import('../src/world/roads-werk.js'), { Bau, Flaeche, Tafel } = await import('../src/world/roads-bau.js'), k = new Werk({ roads: { names: w.roads.names, nodes: w.roads.nodes, edges: w.roads.edges }, rail: w.rail, hoehen: w.h, klassen: w.classes }), g = k.global(), kreise = []; sag('Werk steht');
    for (let T = 0; T < NTX * NTZ; T++) { if (!k.b.kach[T]) continue; k.de.kreise.length = k.g.kreise.length = 0; const S = new Bau(), H = new Flaeche(), Ta = new Tafel(), b = k.b, vor = {}; // wie Werk.kachel, nur ohne die Fahrbahnflächen
      const teil = (n, f) => { const a = k.de.kreise.length, c = k.g.kreise.length; f(); for (let i = a; i < k.de.kreise.length; i += 5) kreise.push([...k.de.kreise.slice(i, i + 5), n]); for (let i = c; i < k.g.kreise.length; i += 5) kreise.push([...k.g.kreise.slice(i, i + 5), 'roads-schiene.js']); void vor; };
      teil('roads-schiene.js', () => k.g.kachel(T, b, H, S, [], [])); teil('roads-schiene.js', () => k.g.bahnsteige(T, b, H, S, Ta, k.at, (p) => k.de.bahnsteig(S, Ta, p))); k.br.kleine(T, S); teil('roads-dekor.js (Ampel)', () => k.de.ampeln(T, S, null)); teil('roads-dekor.js (Schranke)', () => k.de.schrankenBau(T, S, Ta)); teil('roads-schild.js', () => k.sch.kachel(T, S, Ta)); if (T % 20 === 0) await atme(); }
    return { koerper: g.koerper, huebe: g.huebe, kreise: kreise.map((q) => q.map((v) => typeof v === 'number' ? R(v, 3) : v)), schranken: g.schranken.map((s) => ({ x: s.x, z: s.z, i: s.i, schranke: s.schranke })) };
  });
  net.huebe = d.huebe; VON = 'src/world/roads-bruecke.js'; for (const k of d.koerper) { if (k.a) { const [ax, az, ay] = k.a, [bx, bz, by] = k.b, dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1; w.addCollider({ type: 'poly', pts: k.pts, y0: Math.min(ay, by) - .5, y1: Math.max(ay, by), top: (x, z) => ay + (by - ay) * klemm(((x - ax) * dx + (z - az) * dz) / l2, 0, 1), walkable: true, kind: 'bridge' }); } else w.addCollider({ type: 'poly', pts: k.pts, y0: k.y0, y1: k.y1, kind: k.art }); }
  for (const [x, z, r, y0, y1, n] of d.kreise) w.addCollider({ type: 'circle', x, z, r, y0, y1, kind: 'pole', von: 'src/world/' + n }); werk.schranken = d.schranken; sag(`Straßenbau: ${d.koerper.length} Brückenteile, ${d.kreise.length} Masten, ${d.schranken.length} Übergänge`);
}
async function wahrzeichen() {
  const dir = new URL('src/landmarks/', oben), frei = []; ctx.landmarks = { byId: {}, list: [], night: { value: 0 }, beiSpiel: leer, verbirg: leer, whenBuilt: async () => null, buildNow: leer }; ctx.vegetation = { clear: (x, z, r) => (frei.push([x, z, r, 'b']), leer), plant: (l) => ((werk.pflanz ??= []).push(...l), leer), shake: leer, nearestTree: () => null }; ctx.furniture = { clear: (x, z, r) => (frei.push([x, z, r, 'm']), leer), nearestSeat: () => null, knock: leer }; werk.frei = frei; ctx.buildings = { setHidden: leer, door: () => null }; const F = [];
  for (const n of readdirSync(dir).filter((n) => n.endsWith('.js') && n !== 'index.js' && !n.startsWith('lib-'))) {
    const a = Date.now(); let m; try { m = (await import(new URL(n, dir))).default; } catch (e) { F.push(`${n}: ${e.message}`); continue; }
    for (const s of [m].flat()) if (s?.build) { VON = 'src/landmarks/' + n; const id = s.id ?? n; try { const r = await Promise.race([s.build(ctx), new Promise((_, no) => setTimeout(() => no(new Error('hängt')), 60e3))]); for (const c of r?.colliders ?? []) if (c && !c.cells) welt.addCollider(c); ctx.landmarks.byId[id] = { id, x: s.x, z: s.z, built: true, result: r }; } catch (e) { F.push(`${id}: ${e.message} ${(e.stack ?? '').split('\n')[1]?.trim().slice(0, 140)}`); } }
    if (Date.now() - a > 8000) sag('  ' + n, ((Date.now() - a) / 1000).toFixed(0) + ' s'); await atme();
  }
  VON = '?'; werk.fehlt = F; sag(`Wahrzeichen: ${Object.keys(ctx.landmarks.byId).length} gebaut`, F.length ? 'NICHT gebaut: ' + F.join(' | ') : '');
}
/** Raster 4 m: 1 = näher als hw + pad an einer Straße */
function maske(pad) { const N = 2560, M = 1920, m = new Uint8Array(N * M); for (const e of welt.roads.edges) { if (e.c > 9) continue; const r = e.w / 2 + pad; for (let k = 2; k < e.p.length; k += 2) { const x = e.p[k - 2], z = e.p[k - 1], X = e.p[k], Z = e.p[k + 1], n = Math.ceil(Math.hypot(X - x, Z - z) / 3) || 1; for (let i = 0; i <= n; i++) { const a = x + (X - x) * i / n, b = z + (Z - z) * i / n; for (let q = Math.floor((b - r - Z0) / 4); q <= Math.floor((b + r - Z0) / 4); q++) for (let p = Math.floor((a - r - X0) / 4); p <= Math.floor((a + r - X0) / 4); p++) if (p >= 0 && q >= 0 && p < N && q < M) m[q * N + p] = 1; } } } return (x, z) => m[Math.floor((z - Z0) / 4) * N + Math.floor((x - X0) / 4)] === 1; }
async function pflanzen() {
  const { default: V } = await import('../src/world/vegetation.js'), { MODELS } = await import('../src/world/vegetation-models.js'), G = await import('../src/world/vegetation-ground.js'), nah = maske(3), b = readFileSync(new URL('public/data/trees.bin', oben));
  const hoch = await merken('baeume', ['src/world/vegetation-models.js'], async () => { const { buildModel } = await import('../src/world/vegetation-models.js'); return MODELS.map((m, i) => buildModel(m, 1000 + i * 77).H); });
  V.ctx = ctx; V.models = MODELS.map((m, i) => ({ ...m, H: hoch[i] })); V.trees(new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))); const T = V.T; for (const [x, z, r, a] of werk.frei ?? []) if (a === 'b') V.each(x, z, r, (i) => { T.h[i] = 0; });
  for (const t of werk.pflanz ?? []) { const m = MODELS.find((k) => k.id === t.name); if (V.free.length) V.set(V.free.pop(), t.x, t.z, t.h ?? m?.h ?? 10, t.kind ?? m?.art ?? 0, welt, m ? t.name : undefined, t.y); }
  let n = 0; for (let i = 0; i < T.cap; i++) { if (T.h[i] <= 0 || !nah(T.x[i], T.z[i])) continue; const m = V.models[T.v[i]]; if (!m.col) continue; n++; welt.addCollider({ type: 'circle', x: T.x[i], z: T.z[i], r: Math.max(.12, Math.min(.65, m.col * T.sx[i])), y0: T.y[i] - 1, y1: T.y[i] + T.h[i] * .85, kind: 'tree', von: i < T.n ? 'public/data/trees.bin (vegetation.js)' : 'vegetation.plant', data: { tree: i } }); }
  let h = 0; const P = Object.create(G.GroundPlants.prototype); P.ctx = ctx; P.masks = (werk.frei ?? []).filter((q) => q[3] === 'b').map((q) => q.slice(0, 3)); P._plots(welt); for (const k of P.plots.keys()) { const i = Math.round(k / 65536), j = k - i * 65536; for (const r of P._hedge(i * 48, j * 48, 48).runs ?? []) { const L = Math.hypot(r.x1 - r.x0, r.z1 - r.z0); h++; welt.addCollider({ type: 'box', x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2, w: L + 1.5, d: .7, rot: L > .1 ? Math.atan2(-(r.z1 - r.z0), r.x1 - r.x0) : r.th, y0: r.y0, y1: r.y1, kind: 'hedge', von: 'src/world/vegetation-ground.js' }); } } // Zellen wie dort, Körper wie _boxes
  sag(`Pflanzen: ${n} Stämme an Straßen (von ${T.n}), ${h} Hecken`);
}
async function moebel() {
  const { Planer } = await import('../src/world/furniture-place.js'), { default: M } = await import('../src/world/furniture.js'), roh = await merken('moebel', [...DATEN, 'public/data/poi.json', 'src/world/furniture-place.js', 'src/world/furniture-models.js', 'src/world/furniture.js'], async () => {
    const P = new Planer(ctx); P.masken.push(...(werk.frei ?? []).filter((q) => q[3] === 'm').map(([x, z, r]) => ({ x, z, r }))); P.baufeld(werk.haeuser); const out = [], fang = { ctx: { ...ctx, world: { addCollider: (c) => { const { data, ...q } = c; out.push({ ...q, t: data?.t }); return c; } } }, tag: 1 }; let n = 0; const t = Date.now(); for (const k of P.kanten.keys()) { const i = Math.floor(k / 1024) - 512, j = k % 1024 - 512, it = P.plan(i, j); let r; while (!(r = it.next()).done); M._koerper.call(fang, r.value, { koerper: [] }); if (++n % 400 === 0) { await atme(); if (n % 2000 === 0) sag(`  Möbel: ${n} von ${P.kanten.size} Zellen`); } } void t; return out.map((c) => { for (const q in c) if (typeof c[q] === 'number') c[q] = R(c[q], 3); return c; });
  });
  for (const c of roh) welt.addCollider({ ...c, von: 'src/world/furniture-place.js' }); sag(`Stadtmöbel: ${roh.length} Körper`);
}

// ---------------------------------------------------------------- Netzprüfung
const NAME = ['Bundesstraße', 'Landesstraße', 'Kreisstraße', 'Wohnstraße', 'Spielstraße', 'Fußgängerzone', 'Zufahrt', 'Feldweg', 'Radweg', 'Fußweg', 'Treppe'], RAD = .36, SPUNG = .42;
const pip = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; };
const rand = (p, x, z) => { let b = 1e18; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const ex = p[i] - p[j], ez = p[i + 1] - p[j + 1], l = ex * ex + ez * ez || 1, t = klemm(((x - p[j]) * ex + (z - p[j + 1]) * ez) / l, 0, 1), dx = x - p[j] - ex * t, dz = z - p[j + 1] - ez * t, d = dx * dx + dz * dz; if (d < b) b = d; } return Math.sqrt(b); };
/** Boden wie Vehicle.groundY: Gelände + Straßenaufbau, darüber begehbare Körper bis y + step. schicht: Oberflächen darüber merken */
function schichten(x, z) { let g = welt.height(x, z); const h = ctx.roads.height(x, z); if (h > 0) g += h; const l = []; for (const c of welt._at(x, z)) { if (!c.walkable || x < c.bb[0] || x > c.bb[2] || z < c.bb[1] || z > c.bb[3]) continue; const t = c.top ? c.top(x, z) : c.y1; if (t == null || t <= g || t > g + 40) continue; if (c.type === 'circle' ? (x - c.x) ** 2 + (z - c.z) ** 2 < c.r * c.r : pip(c.pts, x, z)) l.push([t, c]); } return { g, l }; }
const auf = (S, y, step = SPUNG) => { let g = S.g, c = null; for (const [t, k] of S.l) if (t > g && t <= y + step) { g = t; c = k; } return { y: g, c }; };
const wer = (c) => c ? `${c.von}${c.kind ? ' [' + c.kind + ']' : ''}` : 'public/data/terrain.bin', was = (c) => !c ? '' : c.kind === 'building' ? `Haus ${c.data?.i ?? '?'} ${c.data?.s ?? c.data?.n ?? ''}`.trim() : c.kind === 'furniture' ? `Möbel ${c.t ?? c.data?.t ?? ''}`.trim() : c.kind ?? '';
/** steht der Körper einem Fahrzeug im Weg, dessen Boden bei y liegt? Bedingungen wie Vehicle._walls/_wall/_post */
function imWeg(c, x, z, y) { if (c.ghost || c.y0 > y + 1.16 || !c.top && c.y1 < y + .32) return false; if (c.top) { const t = c.top(x, z) ?? (c.type === 'circle' ? c.y1 : null); if (t == null || t < y + (c.kind === 'bridge' ? .8 : .35) || c.kind === 'bridge' && t - 1.1 > y + 1.16) return false; } if (c.type === 'circle') return (x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + RAD) ** 2; if (x < c.bb[0] - RAD || x > c.bb[2] + RAD || z < c.bb[1] - RAD || z > c.bb[3] + RAD) return false; return pip(c.pts, x, z) || rand(c.pts, x, z) < RAD; }

async function netzPruefen() {
  const W = welt.roads, funde = [], nodeY = new Map(), zu = new Set(), L = {}; let proben = 0, laenge = 0;
  const melde = (art, e, s, p, mass, mehr) => funde.push({ art, x: R(p.x, 1), z: R(p.z, 1), y: R(mehr.y, 2), mass: R(mass), kante: e.i, klasse: e.c, strasse: W.name(e) || NAME[e.c], s: R(s, 1), ...mehr });
  for (const e of W.edges) if (e.br && e.y) for (const [n, y] of [[e.a, e.y[0]], [e.b, e.y.at(-1)]]) nodeY.set(n, Math.max(nodeY.get(n) ?? -1e9, y));
  for (const e of W.edges) {
    if (e.c > 9 || e.aus || e.len < .4) continue; const m = W.at(e, e.len / 2); if (!drin(m.x, m.z)) continue; if (e.i % 100 === 0) { await atme(); if (e.i % 1000 === 0) sag(`  Kante ${e.i} von ${W.edges.length}, ${funde.length} Funde`); }
    const n = Math.max(2, Math.ceil(e.len / .5)), ds = e.len / n, P = [], S = []; for (let i = 0; i <= n; i++) { const p = W.at(e, i * ds); if (!geo.inWorld(p.x, p.z, 6)) { P.push(null); S.push(null); continue; } P.push(p); S.push(schichten(p.x, p.z)); } laenge += e.len; L[e.c] = (L[e.c] ?? 0) + e.len; proben += n;
    const lauf = (r) => { // Höhenverlauf eines Rades auf der Achse, r = 1 hin, -1 zurück
      const Y = new Float64Array(n + 1).fill(NaN), k0 = r > 0 ? 0 : n, kn = r > 0 ? e.a : e.b, hy = nodeY.get(kn); let y = null, ub = null; for (let q = 0, i = k0; q <= n; q++, i += r) { const s = S[i]; if (!s) { y = null; continue; } if (y == null) { const brk = e.br && e.y ? P[i].y : hy; y = auf(s, brk ?? s.g, brk != null ? .5 : .2).y; Y[i] = y; continue; } const a = auf(s, y), d = a.y - y; Y[i] = a.y;
        if (Math.abs(d) > .35) melde('stufe', e, i * ds, P[i], d, { y: a.y, wer: wer(a.c), was: d > 0 ? 'hinauf' : 'hinunter', richtung: r > 0 ? 'hin' : 'zurück' });
        // Oberfläche, auf die man müsste, aber nicht hinaufkommt: mehr als 42 cm höher, und dort geht der Weg auf der Karte weiter
        let hoch = null; if (e.br && e.y && P[i].y > a.y + SPUNG) hoch = P[i].y; if (hoch != null && !ub) { ub = { i, y: a.y, hoch }; } else if (hoch == null && ub) { ub.bis = i; melde('unter-der-bruecke', e, ub.i * ds, P[ub.i], ub.hoch - ub.y, { y: ub.y, wer: 'public/data/roads.json (y der Brücke) / physics.js bridgeRamps', was: `Weg läuft ${Math.abs(i - ub.i) * ds | 0} m unter dem Deck`, richtung: r > 0 ? 'hin' : 'zurück' }); ub = null; } y = a.y; }
      if (ub) melde('unter-der-bruecke', e, ub.i * ds, P[ub.i], ub.hoch - ub.y, { y: ub.y, wer: 'public/data/roads.json (y der Brücke) / physics.js bridgeRamps', was: 'Auffahrt fehlt: man fährt unter dem Deck', richtung: r > 0 ? 'hin' : 'zurück' });
      const ende = r > 0 ? n : 0, zy = nodeY.get(r > 0 ? e.b : e.a); if (zy != null && Number.isFinite(Y[ende]) && !(e.br && e.y) && Math.abs(Y[ende] - zy) > .35) melde('anschluss', e, ende * ds, P[ende], zy - Y[ende], { y: Y[ende], wer: 'public/data/roads.json / physics.js bridgeRamps', was: `Deck ${R(zy)} m, Weg kommt auf ${R(Y[ende])} m an`, richtung: r > 0 ? 'hin' : 'zurück' });
      return Y; };
    const A = lauf(1), B = lauf(-1), Y = A.map((v, i) => Math.max(v, B[i]));
    // Steil und Loch
    const w3 = Math.max(1, Math.round(3 / ds)), w4 = Math.max(1, Math.round(3 / ds)); let st = null; for (let i = 0; i + w3 <= n; i++) { const g = (Y[i + w3] - Y[i]) / (w3 * ds); if (Math.abs(g) > .35) { if (!st || Math.abs(g) > Math.abs(st.g)) st = { g, i: i + (w3 >> 1) }; } else if (st) { melde('steil', e, st.i * ds, P[st.i], Math.abs(st.g) * 100, { y: Y[st.i], wer: 'public/data/terrain.bin', was: 'Prozent' }); st = null; } } if (st) melde('steil', e, st.i * ds, P[st.i], Math.abs(st.g) * 100, { y: Y[st.i], wer: 'public/data/terrain.bin', was: 'Prozent' });
    let lo = null; for (let i = w4; i + w4 <= n; i++) { const t = Math.min(Y[i - w4], Y[i + w4]) - Y[i]; if (t > .5) { if (!lo || t > lo.t) lo = { t, i }; } else if (lo) { melde('loch', e, lo.i * ds, P[lo.i], lo.t, { y: Y[lo.i], wer: 'public/data/terrain.bin', was: 'tiefer als 3 m davor und dahinter' }); lo = null; } } if (lo) melde('loch', e, lo.i * ds, P[lo.i], lo.t, { y: Y[lo.i], wer: 'public/data/terrain.bin', was: '' });
    // Durchlass alle 2 m (dichter auf kurzen Kanten): Wasser und Körper
    const jede = Math.max(1, Math.round(2 / ds)), hw = e.w / 2, NU = Math.max(1, Math.floor((hw - .3) / .3)), WEITER = 8, NG = NU + WEITER, blick = new Map(); let naß = null, reichA = null, reichB = null, dicht = null, stau = null; const schluss = (q, art) => { if (!q) return; const c = q.c; melde(art, e, q.i * ds, P[q.i], (q.bis - q.i) * ds + 2, { y: Y[q.i], wer: wer(c), was: was(c), umfahrbar: art === 'dicht' ? false : undefined }); };
    for (let i = 0; i <= n; i += (i + jede > n && i < n) ? n - i : jede) {
      const p = P[i], y = Y[i]; if (!p || !Number.isFinite(y)) { reichA = reichB = null; continue; }
      const wl = welt.waterLevel(p.x, p.z), t = wl == null ? 0 : wl - y; if (t > .05) { if (!naß || t > naß.t) naß = { t, i, a: naß?.a ?? i, wl }; naß.b = i; } else if (naß) { melde('wasser', e, naß.i * ds, P[naß.i], naß.t, { y: Y[naß.i], wer: 'public/data/water.json / terrain.bin', was: `${R((naß.b - naß.a) * ds + 2, 0)} m lang${naß.t > .85 ? ', Schwalbe stürzt' : ''}` }); naß = null; }
      const near = []; for (const c of welt.near(p.x, p.z, hw + 3.2)) if (!c.ghost && c.y0 <= y + 1.2 && (c.top || c.y1 >= y + .32)) near.push(c); const cx = Math.cos(p.heading), cz = -Math.sin(p.heading), frei = new Uint8Array(NG * 2 + 1).fill(1), schuld = new Map(); if (near.length) for (let u = -NG; u <= NG; u++) { const x = p.x + cx * u * .3, z = p.z + cz * u * .3; for (const c of near) if (imWeg(c, x, z, y)) { frei[u + NG] = 0; if (Math.abs(u) <= NU) { const q = schuld.get(c) ?? { n: 0, mitte: 1e9 }; q.n++; q.mitte = Math.min(q.mitte, Math.abs(u) * .3); schuld.set(c, q); } } }
      for (const [c, q] of schuld) { const v = blick.get(c); if (!v || q.n > v.n) blick.set(c, { ...q, i, y }); }
      // erreichbare Querlagen: auf der Fahrbahn (A) und mit Ausweichen auf den Rand (B)
      const weiter = (vor, G) => { const nu = new Uint8Array(NG * 2 + 1); let da = 0; for (let u = -NG; u <= NG; u++) { if (!frei[u + NG] || Math.abs(u) > G) continue; if (!vor) { nu[u + NG] = 1; da++; continue; } for (let k = -4; k <= 4; k++) if (vor[u + NG + k]) { nu[u + NG] = 1; da++; break; } } return da ? nu : null; };
      const a1 = weiter(reichA, NU), b1 = weiter(reichB, NG); const erster = [...schuld].sort((q, w) => w[1].n - q[1].n)[0]?.[0] ?? near.find((c) => imWeg(c, p.x, p.z, y));
      if (!b1) { if (!dicht) dicht = { i, bis: i, c: erster }; else dicht.bis = i; } else if (dicht) { schluss(dicht, 'dicht'); zu.add(e.i); dicht = null; } if (!a1 && b1) { if (!stau) stau = { i, bis: i, c: erster }; else stau.bis = i; } else if (stau) { schluss(stau, 'versperrt'); stau = null; } reichA = a1; reichB = b1; if (i === n) break;
    }
    if (naß) melde('wasser', e, naß.i * ds, P[naß.i], naß.t, { y: Y[naß.i], wer: 'public/data/water.json / terrain.bin', was: `${R((naß.b - naß.a) * ds + 2, 0)} m lang${naß.t > .85 ? ', Schwalbe stürzt' : ''}` }); if (dicht) { schluss(dicht, 'dicht'); zu.add(e.i); } if (stau) schluss(stau, 'versperrt');
    for (const [c, q] of blick) { const ein = Math.min(e.w, q.n * .3 + .06); if (q.mitte < .35 && ein < e.w * .95 || ein > (e.c <= 6 ? .5 : .7)) { const p = P[q.i]; melde(q.mitte < .35 ? 'mitte' : 'ragt', e, q.i * ds, p, ein, { y: q.y, wer: wer(c), was: was(c), abstand: R(q.mitte), kx: R(c.x ?? (c.bb[0] + c.bb[2]) / 2, 1), kz: R(c.z ?? (c.bb[1] + c.bb[3]) / 2, 1) }); } }
  }
  sag(`${(laenge / 1000).toFixed(1)} km Weg geprüft, ${proben} Höhenproben, ${funde.length} Funde`);
  // Zusammenhang: Netz ohne die gesperrten Kanten
  const vater = Int32Array.from({ length: W.nodes.length / 2 }, (_, i) => i), f = (i) => { while (vater[i] !== i) i = vater[i] = vater[vater[i]]; return i; }, eben = funde.filter((q) => q.art === 'unter-der-bruecke' || q.art === 'anschluss' && Math.abs(q.mass) > SPUNG).map((q) => q.kante), gesperrt = new Set([...zu, ...eben]); for (const e of W.edges) if (e.c <= 9 && !gesperrt.has(e.i)) vater[f(e.a)] = f(e.b);
  const gross = new Map(); for (let i = 0; i < vater.length; i++) if (W.adj[i].some((l) => l.e.c <= 9)) gross.set(f(i), (gross.get(f(i)) ?? 0) + 1); const inseln = [...gross.entries()].sort((a, b) => b[1] - a[1]); const verbunden = [], ref = ORTE[0]; const knoten = (q) => { const r = W.nearest(q[1], q[2], 400, (e) => e.c <= 6 && !gesperrt.has(e.i)); return r ? r.edge.a : null; };
  for (const q of ORTE.slice(1)) { const a = knoten(ref), b = knoten(q), hin = W.path(ref[1], ref[2], q[1], q[2], 'car'), her = W.path(q[1], q[2], ref[1], ref[2], 'car'), km = (p) => p ? R(p.reduce((s, l) => s + l.e.len, 0) / 1000, 1) : null, sp = (p) => (p ?? []).filter((l) => gesperrt.has(l.e.i)).map((l) => l.e.i); verbunden.push({ von: ref[0], nach: q[0], verbunden: a != null && b != null && f(a) === f(b), hin: km(hin), her: km(her), gesperrtHin: sp(hin), gesperrtHer: sp(her) }); }
  const inselliste = inseln.slice(1).filter(([, n]) => n > 3).slice(0, 25).map(([w, n]) => { const i = [...Array(vater.length).keys()].find((k) => f(k) === w), q = W.node(i); return { knoten: n, x: R(q.x, 1), z: R(q.z, 1) }; });
  const aus = { stand: new Date().toISOString(), roads: new Date(mt('public/data/roads.json')).toISOString(), km: R(laenge / 1000, 1), kmJeKlasse: Object.fromEntries(Object.entries(L).map(([k, v]) => [NAME[k], R(v / 1000, 1)])), proben, wahrzeichenFehlen: werk.fehlt, gesperrt: [...zu], verbunden, inseln: { anzahl: inseln.length, haupt: inseln[0]?.[1], groessere: inselliste }, funde };
  writeFileSync(AUS + 'netz.json', JSON.stringify(aus, null, 1)); return aus;
}
const ORTE = [['Markt', -40, 20], ['Pratau', -42.9, 2639.4], ['Piesteritz', -3216, -166], ['Hauptbahnhof', 1240, -200], ['Trajuhnscher Bach', 1035, -987], ['Trajuhn', 2220, -3206], ['Elbbrücke', 740, 640], ['Stickstoffwerk', -3634, -1187]];

// ---------------------------------------------------------------- Wertung und Ausgabe
const KW = [3, 2.6, 2.4, 2, 1.8, 1.9, 1.1, .8, .9, .7], AW = { dicht: 60, 'unter-der-bruecke': 45, anschluss: 40, versperrt: 24, wasser: 14, stufe: 16, loch: 14, steil: 6, mitte: 9, ragt: 2 };
const wert = (q) => { let k = AW[q.art] ?? 1; const m = Math.abs(q.mass); if (q.art === 'stufe') k *= q.mass > 0 ? 1.3 : klemm(m, .35, 3); if (q.art === 'wasser') k *= m > .85 ? 3 : m > .3 ? 1 : .3; if (q.art === 'steil') k *= klemm(m / 45, .6, 2); if (q.art === 'ragt') k *= klemm(m / 1.2, .4, 2.5); if (q.art === 'loch') k *= klemm(m, .5, 2.5); return k * KW[q.klasse]; };
/** Funde, die dieselbe Stelle meinen, zusammenziehen (12 m) */
function haufen(l) { const s = l.map((q) => ({ ...q, wert: wert(q) })).sort((a, b) => b.wert - a.wert), out = []; for (const q of s) { const h = out.find((k) => Math.hypot(k.x - q.x, k.z - q.z) < 12 && Math.abs((k.y ?? 0) - (q.y ?? 0)) < 5); if (h) { h.dazu.push(q); h.wert += q.wert * .15; } else out.push({ ...q, dazu: [] }); } return out.sort((a, b) => b.wert - a.wert); }
function zeig(n) {
  const nach = {}; for (const q of n.funde) { const k = q.art + ' | ' + (q.wer.split(' [')[0]); nach[k] ??= [0, 0]; nach[k][0]++; if (q.klasse <= 5) nach[k][1]++; } console.log('\nFunde nach Art und Datei (alle / davon Straßen Klasse 0–5):'); for (const [k, v] of Object.entries(nach).sort((a, b) => b[1][0] - a[1][0])) console.log(`  ${String(v[0]).padStart(5)} / ${String(v[1]).padStart(4)}  ${k}`);
  console.log('\nVerbindungen ab Markt:'); for (const v of n.verbunden) console.log(`  ${v.nach.padEnd(20)} ${v.verbunden ? 'verbunden' : 'GETRENNT '}  hin ${v.hin} km, her ${v.her} km${v.gesperrtHin.length ? '  gesperrte Kanten hin: ' + v.gesperrtHin : ''}${v.gesperrtHer.length ? '  her: ' + v.gesperrtHer : ''}`); console.log(`  Inseln: ${n.inseln.anzahl}, Hauptnetz ${n.inseln.haupt} Knoten; größere: ${n.inseln.groessere.map((q) => `${q.knoten} Kn. bei (${q.x}, ${q.z})`).join('; ')}`);
  const h = haufen(n.funde); console.log(`\nRangliste (${h.length} Stellen):`); h.slice(0, +(o.zeilen ?? 40)).forEach((q, i) => console.log(`${String(i + 1).padStart(3)}. ${R(q.wert, 0).toString().padStart(4)}  ${q.art.padEnd(17)} (${q.x}, ${q.z}) y ${q.y}  Maß ${q.mass}  Kl. ${q.klasse} ${q.strasse}  #${q.kante}  ${q.was}  <- ${q.wer}${q.dazu.length ? `  +${q.dazu.length}` : ''}`)); return h;
}

// ---------------------------------------------------------------- los
if (TEILE.includes('netz') || TEILE.includes('fahrt') || TEILE.includes('welt')) await weltBauen();
let netz = null; if (TEILE.includes('netz')) { netz = await netzPruefen(); zeig(netz); }
if (TEILE.includes('zeig')) zeig(JSON.parse(readFileSync(AUS + 'netz.json')));
sag('fertig'); void err0; process.exit(0);
