// Verstreutes rund um den Spieler: Schneehaufen am Straßenrand (durchfahren erlaubt und erwünscht), Kränze an Laternen und Bussen, Autos mit Geweih und roter Nase.
// Alles Instanzen, höchstens vier Zeichenaufrufe. Die Haufen haben keine Kollision: Wer hineinfährt, macht sie platt, es stäubt, und kein Tempo geht verloren, das man vermisst.
// Ereignis: 'weihnacht:haufen' {n, v} (n = platt gefahrene Haufen insgesamt)
import * as THREE from 'three';
import { Werk, material, zufall } from './weihnachtsstadt-bau.js';
const { sin, cos, abs, min, max, hypot, PI, random } = Math, H2 = (a, b) => { let h = Math.imul(a + 11, 374761393) ^ Math.imul(b + 5, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const MAX = 150, WEIT = 88, M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), OBEN = new THREE.Vector3(0, 1, 0);

function haufenNetz() {
  const w = new Werk(), r = zufall(5), ringe = 5, n = 12, G = []; for (let i = 0; i <= ringe; i++) { const t = i / ringe, h = (1 - t ** 1.7) * .98; G.push(Array.from({ length: n }, (_, k) => { const a = k / n * PI * 2, q = t * (1 + (r() - .5) * .34 * t) * (1 + .12 * sin(a * 3 + 1)); return [cos(a) * q, max(-.12, h * (.86 + r() * .28) - (i === ringe ? .14 : 0)), sin(a) * q]; })); }
  const nor = (i, k) => { const a = G[min(ringe, i + 1)][k], b = G[max(0, i - 1)][k], c = G[i][(k + 1) % n], d = G[i][(k + n - 1) % n], u = [0, 1, 2].map((q) => c[q] - d[q]), v = [0, 1, 2].map((q) => a[q] - b[q]); return i ? [v[2] * u[1] - v[1] * u[2], v[0] * u[2] - v[2] * u[0], v[1] * u[0] - v[0] * u[1]].map((x) => -x) : [0, 1, 0]; };
  for (let i = 0; i <= ringe; i++) for (let k = 0; k < n; k++) { const [x, y, z] = i ? G[i][k] : [0, .98, 0], N = nor(i, k), t = i / ringe; w.farbe([.70 - t * .2, .755 - t * .21, .84 - t * .22], .88); if (N[1] < 0) N.forEach((v, q) => { N[q] = -v; }); w.v(x, y, z, ...N); }
  for (let i = 0; i < ringe; i++) for (let k = 0; k < n; k++) { const a = i * n + k, b = i * n + (k + 1) % n; w.I.push(a, b, a + n, b, b + n, a + n); } return w.fertig().netz.geometry;
}
const kranzNetz = () => { const w = new Werk(); w.kranz(0, 0, 0, .3, { n: 14, seg: 5, beeren: 5 }); return w.fertig().netz.geometry; };
/** Geweih und rote Nase für ein Auto der Größe 1: Ursprung Dachmitte vorn, die Nase hängt an eigenen Maßen und kommt deshalb als zweites Netz */
const geweihNetz = () => { const w = new Werk(); for (const s of [1, -1]) { w.farbe('#7a5230', .95); const X = s * .62; w.rohr([[X, -.06, 0], [X + s * .02, .22, .02], [X + s * .13, .42, .03], [X + s * .15, .62, 0]], (i) => .032 - i * .004, 5); w.rohr([[X + s * .02, .2, .02], [X - s * .1, .34, .02], [X - s * .11, .46, 0]], .021, 4); w.rohr([[X + s * .11, .38, .03], [X + s * .27, .46, .02], [X + s * .29, .58, 0]], .021, 4); w.farbe('#c4202a', .4).kugel(X, .02, -.05, .045, 0); } return w.fertig().netz.geometry; };
const nasenNetz = () => { const w = new Werk(); w.farbe('#d8231c', .5, 0, .5).kugel(0, 0, 0, .13, 2); return w.fertig().netz.geometry; };

export class Streu {
  constructor(ctx, gruppe) {
    this.ctx = ctx; this.g = gruppe; this.kanten = null; this.listen = new Map(); this.nah = []; this.lx = this.lz = 1e9; this.t = 0; this.lampen = new Map(); this.kt = 0; this.rentier = new WeakMap(); this.wagen = []; this.n = ctx.save.get('weihnacht.haufen', 0); this.zuletzt = 0;
    const inst = (g, n, schatten) => { const m = new THREE.InstancedMesh(g, material(), n); m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.castShadow = !!schatten; m.raycast = () => {}; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.visible = false; m.name = 'weihnachtsstreu'; gruppe.add(m); return m; };
    this.haufen = inst(haufenNetz(), MAX); this.kranz = inst(kranzNetz(), 72); this.geweih = inst(geweihNetz(), 8); this.nase = inst(nasenNetz(), 8);
  }
  _kanten() { const L = this.ctx.world.roads?.edges ?? []; return this.kanten = L.filter((e) => e.c <= 5 && !e.tu && !e.br && e.len > 9).map((e) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < e.p.length; i += 2) { x0 = min(x0, e.p[i]); x1 = max(x1, e.p[i]); z0 = min(z0, e.p[i + 1]); z1 = max(z1, e.p[i + 1]); } return { e, x0, x1, z0, z1 }; }); }
  /** Haufen einer Straße, einmal bestimmt */
  _liste(e) {
    const w = this.ctx.world, R = w.roads, out = [], stadt = e.c >= 3, schritt = e.c === 5 ? 8.5 : 7; for (const seite of [1, -1]) for (let s = 4 + H2(e.i, seite) * 5; s < e.len - 4; s += schritt * (.8 + H2(e.i, s * 3 | 0) * .5)) {
      const h = H2(e.i * 3 + seite, s * 10 | 0); if (h > (e.c === 5 ? .3 : stadt ? .5 : .4)) continue; const q = R.at(e, s), weg = e.sw & (seite > 0 ? 1 : 2), g = h * 7.7 % 1, b = .75 + g * 1.1, t = .42 + g * .26, o = e.c === 5 ? e.w / 2 - .5 : e.w / 2 + (weg ? .3 : .55), x = q.x + cos(q.heading) * seite * o, z = q.z - sin(q.heading) * seite * o;
      const a = R.nearest(x, z, 10, (k) => k !== e && k.c <= 6 && !k.tu); if (a && a.dist < a.edge.w / 2 + .9) continue; let voll = false; for (const c of w.near(x, z, .7)) if (!c.walkable || c.y1 > w.height(x, z) + .3) { if (c.type === 'circle' ? hypot(c.x - x, c.z - z) < c.r + .55 : true) { voll = true; break; } } if (voll || w.waterLevel(x, z) != null) continue;
      out.push({ x, z, y: w.height(x, z) + (e.c === 5 ? .02 : .05), rot: q.heading + (g - .5) * .3, b, t, h: .26 + g * .34, platt: 0, zeit: 0 });
    } return out;
  }
  _suche(p) {
    if (!this.kanten) this._kanten(); const nah = []; let neu = 0, offen = false; for (const k of this.kanten) { if (k.x0 > p.x + WEIT || k.x1 < p.x - WEIT || k.z0 > p.z + WEIT || k.z1 < p.z - WEIT) continue; let l = this.listen.get(k.e); if (!l) { if (neu++ > 4) { offen = true; continue; } this.listen.set(k.e, l = this._liste(k.e)); } for (const h of l) { const d = hypot(h.x - p.x, h.z - p.z); if (d < WEIT) { h.d = d; nah.push(h); } } }
    const spiele = (this.ctx.minigames?.list ?? []).map((g) => g.place).concat(this.ctx.geraeumt ?? []).filter((o) => o && hypot(o.x - p.x, o.z - p.z) < WEIT + 9); if (spiele.length) for (let i = nah.length - 1; i >= 0; i--) if (spiele.some((o) => hypot(o.x - nah[i].x, o.z - nah[i].z) < 7)) nah.splice(i, 1); // wo ein Spiel losgeht, ist geräumt, ebenso Einfahrten aus ctx.geraeumt [{x, z}]
    nah.sort((a, b) => a.d - b.d); nah.length = min(nah.length, MAX); this.nah = nah; this.lx = offen ? 1e9 : p.x; this.lz = p.z; this._lege();
  }
  _lege() { const m = this.haufen; this.nah.forEach((h, i) => { const k = min(1, max(0, (WEIT - h.d) / 14)), f = 1 - h.platt * .74; m.setMatrixAt(i, M.compose(P.set(h.x, h.y, h.z), Q.setFromAxisAngle(OBEN, h.rot), S.set(h.t * (1 + h.platt * .35), h.h * f * k, h.b * (1 + h.platt * .2)))); }); m.count = this.nah.length; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; }

  /** Laternen: Kranz an den Mast, Blick zur Straße */
  _kraenze(p) {
    const L = this.ctx.furniture?.lamps?.(p.x, p.z, 78) ?? [], m = this.kranz, R = this.ctx.world.roads; let n = 0, neu = 0; for (const l of L) { if (l.t === 'girlande' || n >= m.instanceMatrix.count) continue; const k = `${l.x.toFixed(1)}/${l.z.toFixed(1)}`; let q = this.lampen.get(k); if (!q) { if (neu++ > 10) continue; const e = R.nearest(l.x, l.z, 16, (a) => a.c <= 6), a = e ? Math.atan2(e.x - l.x, e.z - l.z) : 0, gr = l.t === 'mast' ? 1.5 : 1, d = l.t === 'mast' ? .13 : .1; this.lampen.set(k, q = new THREE.Matrix4().compose(new THREE.Vector3(l.x + sin(a) * d, l.y + (l.t === 'mast' ? 3.2 : 2.45), l.z + cos(a) * d), new THREE.Quaternion().setFromAxisAngle(OBEN, a), new THREE.Vector3(gr, gr, gr))); } m.setMatrixAt(n++, q); }
    if (this.lampen.size > 900) this.lampen.clear(); this.fest = n; this.kt = neu > 10 ? .2 : 1.1;
  }
  /** Busse mit Kranz am Bug, jedes sechste Auto mit Geweih */
  _wagen(p) { const l = this.wagen; l.length = 0; for (const v of this.ctx.vehicles?.list ?? []) { if (!v.object3d?.visible || !v.pos || v.driver === 'player' && v.kind !== 'bus' || abs(v.pos.x - p.x) > 95 || abs(v.pos.z - p.z) > 95) continue; if (v.kind === 'bus') l.push(v); else if (v.kind === 'car' && !['polizei', 'krankenwagen', 'feuerwehr', 'sportwagen', 'golfcart', 'seifenkiste'].includes(v.type)) { let r = this.rentier.get(v); if (r == null) this.rentier.set(v, r = random() < .17); if (r) l.push(v); } } }
  _fahrend() {
    let n = this.fest ?? 0, g = 0; for (const v of this.wagen) { if (v.removed || !v.object3d) continue; const o = v.object3d, d = v.dims; M2.compose(o.position, o.quaternion, S.set(1, 1, 1));
      if (v.kind === 'bus') { if (n >= this.kranz.instanceMatrix.count) continue; M.makeRotationY(PI).scale(S.set(1.55, 1.55, 1.55)).setPosition(0, 1.0, -d.l / 2 - .1); this.kranz.setMatrixAt(n++, M.premultiply(M2)); }
      else if (g < 8) { const k = d.w / 1.72; M.makeScale(k, k, k).setPosition(0, d.h - .02, -.12); this.geweih.setMatrixAt(g, M.premultiply(M2)); M.makeTranslation(0, d.h * .36, -d.l / 2 - .02); this.nase.setMatrixAt(g++, M.premultiply(M2)); } }
    const k = this.kranz; k.count = n; k.visible = n > 0; if (n !== this._n || this.wagen.length || this.neuK) k.instanceMatrix.needsUpdate = true; this._n = n; this.neuK = false; this.geweih.count = this.nase.count = g; this.geweih.visible = this.nase.visible = g > 0; if (g) this.geweih.instanceMatrix.needsUpdate = this.nase.instanceMatrix.needsUpdate = true;
  }
  _treffer(h, v, tempo) {
    const { ctx } = this, fx = ctx.vehicles?.fx, vx = v?.x ?? 0, vz = v?.z ?? 0, n = 9 + min(16, tempo * 1.3) | 0; h.platt = 1; h.zeit = ctx.time.now; h.wuchs = false; for (let i = 0; i < n; i++) { const a = random() * PI * 2, k = .35 + random() * .5; fx?.puff?.({ x: h.x + cos(a) * .4, y: h.y + .15 + random() * .25, z: h.z + sin(a) * .5, vx: vx * k * .7 + cos(a) * (.8 + tempo * .09), vy: 1.1 + random() * (1.4 + tempo * .17), vz: vz * k * .7 + sin(a) * (.8 + tempo * .09), color: i % 3 ? '#f2f6fd' : '#dfe7f3', s0: .1 + random() * .1, s1: .34 + random() * (.4 + tempo * .035), life: .45 + random() * .6, a: .42, g: 4, drag: 1.7 }); for (let q = 0; q < 3; q++) fx?.puff?.({ x: h.x + (random() - .5) * .5, y: h.y + .15 + random() * .2, z: h.z + (random() - .5) * .6, vx: vx * k + (random() - .5) * 4, vy: 1.6 + random() * 2.6, vz: vz * k + (random() - .5) * 4, color: '#ffffff', s0: .035 + random() * .06, s1: .04, life: .6 + random() * .6, a: .95, g: 9.8, drag: .4 }); }
    ctx.audio?.play?.('schnee:plumps', { pos: { x: h.x, y: h.y, z: h.z }, vol: min(.9, .35 + tempo * .05), rate: .9 + random() * .25 }); this._lege(); this.n++; ctx.bus.emit('weihnacht:haufen', { n: this.n, v }); const w = { 1: 'Schneehaufen erlegt. Der Winterdienst baut dir gern neue.', 10: 'Zehn Haufen platt. Du bist jetzt der Schneepflug, den die Stadt nicht bestellt hat.', 25: '25 Haufen. Irgendwo weint ein Mann mit Schaufel.', 60: '60 Schneehaufen. Der Winterdienst winkt dir. Nicht freundlich.', 150: '150 Haufen. Es gibt in Wittenberg offiziell nur noch flachen Schnee.' }[this.n]; if (w) ctx.ui?.toast?.({ de: w }, { ms: 4600 }); this.merk = true;
  }
  update(dt) {
    const { ctx } = this, pl = ctx.player, p = pl?.vehicle?.pos ?? pl?.pos; if (!p) return; if ((this.t -= dt) < 0) { this.t = .5; if (hypot(this.lx - p.x, this.lz - p.z) > 11) this._suche(p); this._wagen(p); if (this.merk) { this.merk = false; ctx.save.set('weihnacht.haufen', this.n); } for (const h of this.nah) if (h.platt && h.d > 45 && ctx.time.now - h.zeit > 60) h.platt = 0; }
    if ((this.kt -= dt) < 0) { this._kraenze(p); this.neuK = true; } this._fahrend();
    const v = pl.vehicle, vel = v?.vel ?? pl.vel, tempo = vel ? hypot(vel.x, vel.z) : 0; if (tempo < (v ? 2.2 : 3.2) || v && !['moto', 'bike', 'car', 'truck', 'bus', 'other'].includes(v.kind)) return; const br = v ? v.dims.w / 2 : .25, lg = v ? v.dims.l / 2 - .2 : 0, fx = v ? -sin(v.heading) : 0, fz = v ? -cos(v.heading) : 0;
    for (const h of this.nah) { if (h.platt || abs(h.x - p.x) > 5 || abs(h.z - p.z) > 5 || abs(h.y - p.y) > 1.2) continue; const dx = h.x - p.x, dz = h.z - p.z, l = max(-lg, min(lg, dx * fx + dz * fz)), qx = dx - fx * l, qz = dz - fz * l, c = cos(h.rot), s = sin(h.rot), u = (qx * c - qz * s) / (h.t + br), w = (qx * s + qz * c) / (h.b + br); if (u * u + w * w < 1) this._treffer(h, vel, tempo); }
  }
  dispose() { for (const m of [this.haufen, this.kranz, this.geweih, this.nase]) { m.removeFromParent(); m.geometry.dispose(); m.dispose(); } }
}
