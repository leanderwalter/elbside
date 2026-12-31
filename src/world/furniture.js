// Stadtmöbel: Laternen, Bänke, Haltestellen, Marktstände, Cafés, Zäune, Bäche, Spielplätze, Kleinkram zum Umfahren.
// Aufbau: Planer (furniture-place) legt je 64-m-Zelle fest, was wo steht; hier werden die Vorlagen zu wenigen Netzen verschmolzen (nah je Zelle, fern je 128-m-Block), alles in Zeitscheiben.
// Schnittstelle (ctx.furniture):
//   sit                       Liste freier Sitzplätze in der Nähe [{x,y,z,heading,seat,kind}] (auch für Passanten)
//   nearestSeat(x,z,r)        nächster Sitzplatz oder null
//   frei([{x,z,r}, …]) -> zurück()  Korridor freiräumen, etwa für eine Fahrt oder Szene: Kreise dicht an dicht entlang des Wegs. Was darin steht, ist sofort unsichtbar und ohne Kollision,
//                             danach werden die Zellen in Zeitscheiben neu geplant (jede nur einmal, egal wie viele Kreise). Bachrinnen bleiben. zurück() stellt alles wieder hin.
//   clear(x,z,r) -> zurück()  dasselbe für einen einzelnen Kreis (Minispiele, Wahrzeichen, Szenen)
//   nahe(x,z,r,fn)            fn(x, z, radius, y, höhe) für alles Lose ohne Kollision, das gerade steht: Stühle, Tische, Schirme, Kegel … (zum Ausweichen)
//   knock(x,z,r,vx,vz)        alles Lose im Umkreis umwerfen -> Anzahl
//   lamps(x,z,r)              Laternen im Umkreis [{x,y,z,t}]
//   steht(x,z,h,b,l)          ragt ein festes Möbel oder ein Zaun in das Rechteck (Drehung h, b quer, l längs)? Gilt schon, bevor es einen Körper hat (für Parkplätze)
//   ready(x,z,r)              true, wenn rund um die Stelle alles steht
import * as THREE from 'three';
import { fest } from '../gfx/sicht.js';
import { atlas } from './furniture-atlas.js';
import { materials, merge, lod, U } from './furniture-kit.js';
import { TYPEN, vorlage } from './furniture-models.js';
import { Planer, ZELLE, zk, BACH_B, PLATTE } from './furniture-place.js';
import { ladeTueren, streckeBox } from './furniture-frei.js';
import { pip } from './world.js';
import { Lichter, bachwasser, kopf } from './furniture-lights.js';
import { Umfaller } from './furniture-tumble.js';
import { takt } from '../core/takt.js';
import { klein } from '../core/sparen.js';
const NAH = 96, WEIT = 440, BLOCK = ZELLE * 2, RAND = ZELLE * .72, SPRUECHE = ['Du sitzt. Andere nennen das Kultur.', 'Kurz mal nichts tun. Läuft.', 'Von hier sieht alles nach Feierabend aus.', 'Die Bank ist frei. Du jetzt auch.', 'Luther stand. Du sitzt. Beides geht.', 'Sitzen kostet nichts. Noch.'], WARTEN = ['Der Bus kommt. Sagt das Schild.', 'Laut Plan bist du schon da.', 'Du wartest. Der Bus auch.'];

export default {
  id: 'furniture', sit: [], stats: {},
  vorab() { ladeTueren(); }, // holt die Türen schon beim Laden der Seite
  async init(ctx) {
    this.ctx = ctx; const g = this.root = new THREE.Group(); g.name = 'stadtmoebel'; ctx.scene.add(g); await ladeTueren();
    this.tex = klein(atlas(ctx.renderer)); this.mat = materials(this.tex); this.p = new Planer(ctx); this.zellen = new Map(); this.bloecke = new Map(); this.kacheln = new Set(); this.wart = new Set(); this.lampen = []; this.job = null; this.eye = new THREE.Vector3(); this.pp = { x: 1e9, z: 1e9 }; this.tag = U.uDay.value = ctx.edition?.winter ? 0 : 1;
    this.licht = new Lichter(ctx, g); this.wasser = bachwasser(U.uTime, BACH_B); this.umf = new Umfaller(this);
    // Betonplatte auf dem Pausenhof: solange dort Tischtennis gespielt wird, steht da die Platte des Spiels
    ctx.bus.on('minigame:start', (d) => { if (d?.id === 'tischtennis') this.platteWeg ??= this.clear(...PLATTE, 1.6); });
    ctx.bus.on('edition', () => this._neuPlanen([{ x: 0, z: 0, r: 1e6 }], false)); // Winter: Sonnenschirme eingemottet, Grün statt Blumen
    ctx.bus.on('tile:buildings', ({ tx, tz, list }) => this._kachel(tx, tz, list)); ctx.bus.on('landmark:built', ({ id }) => this._wahrzeichen(ctx.landmarks?.byId?.[id]));
    this.sitzItem = { x: 0, z: 1e9, r: 1.5, label: { de: 'Hinsetzen' }, enabled: () => !!this.sitzNah && !ctx.player?.seat, action: () => this._setzen() }; this.ruheItem = { x: 0, z: 1e9, r: 1.6, key: 'talk', label: { de: 'Eine Stunde dösen' }, enabled: () => !!ctx.player?.seat && !!this.sitzt, action: () => this._doesen() };
    ctx.bus.once?.('ready', () => { ctx.interact?.add(this.sitzItem); ctx.interact?.add(this.ruheItem); });
    this._stadtlichter = this._alleLampen();
    // Startgebiet sofort fertig bauen, damit beim ersten Bild alles steht
    const q = ctx.query, x = q?.has('x') ? +q.get('x') : -20, z = q?.has('z') ? +q.get('z') : 5; await this._vorab(x, z, 150);
  },
  async _vorab(x, z, r) {
    const T = []; for (let a = Math.floor((x - r - 80 + 5120) / 512); a <= Math.floor((x + r + 80 + 5120) / 512); a++) for (let b = Math.floor((z - r - 80 + 4096) / 512); b <= Math.floor((z + r + 80 + 4096) / 512); b++) T.push(this._lade(a, b)); await Promise.all(T);
    let t = performance.now(); this.eye.set(x, this.ctx.world.height(x, z) + 2, z); this.dran = null; for (let k = 0; k < 4000; k++) { if (!this.job && !this._waehle(r)) break; this._weiter(30); if (performance.now() - t > 120) { await new Promise((f) => setTimeout(f)); t = performance.now(); } }
  },
  _lade(tx, tz) { const id = tz * 20 + tx; if (tx < 0 || tz < 0 || tx > 19 || tz > 14 || this.kacheln.has(id)) return Promise.resolve(); return this.ctx.world.tileBuildings(tx, tz).then((l) => this._kachel(tx, tz, l)); },
  _kachel(tx, tz, list) { const id = tz * 20 + tx; if (this.kacheln.has(id)) return; this.kacheln.add(id); this.p.baufeld(list ?? []); },
  /** Kacheln unter der Zelle schon da? */
  _haeuserDa(i, j) { const x = i * ZELLE, z = j * ZELLE; let ok = true; for (const X of [x - 16, x + ZELLE + 16]) for (const Z of [z - 16, z + ZELLE + 16]) { const tx = Math.floor((X + 5120) / 512), tz = Math.floor((Z + 4096) / 512), id = tz * 20 + tx; if (tx < 0 || tz < 0 || tx > 19 || tz > 14 || this.kacheln.has(id)) continue; ok = false; if (!this.wart.has(id)) { this.wart.add(id); this._lade(tx, tz); } } return ok; },

  // --- Arbeitsliste ---
  /** nächste Arbeit nach Entfernung: planen, nah bauen, fern bauen */
  _waehle(max = WEIT) {
    const { x, z, y } = this.eye, F = U.uFar.value, n = Math.ceil(max / ZELLE), ci = Math.floor(x / ZELLE), cj = Math.floor(z / ZELLE), hoch = Math.max(0, y - this.ctx.world.height(x, z)); let best = null, m = 1e9;
    const biete = (d, art, a, b, k) => { if (d < m) { m = d; best = { art, a, b, k, d }; } };
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
      const I = ci + i, J = cj + j, d = Math.hypot((I + .5) * ZELLE - x, (J + .5) * ZELLE - z), X = I * ZELLE, Z = J * ZELLE; if (d > max + 20 || d >= m + (this.zellen.get(zk(I, J))?.neu ? 1e4 : 0) || X < -5120 || Z < -4096 || X >= 5120 || Z >= 3584) continue; const k = zk(I, J), c = this.zellen.get(k);
      if (!c) { if (this._haeuserDa(I, J)) biete(d, 'plan', I, J, k); } else if (c.neu && d < 200) biete(d * .2 - 40, 'neu', I, J, k); else if (!c.nah && d < NAH / F + RAND && hoch < 130) biete(d + 5, 'nah', I, J, k);
    }
    const mb = Math.ceil(max / BLOCK), bi = Math.floor(x / BLOCK), bj = Math.floor(z / BLOCK); for (let i = -mb; i <= mb; i++) for (let j = -mb; j <= mb; j++) { const I = bi + i, J = bj + j, k = zk(I, J), b = this.bloecke.get(k); if (b?.fertig) continue; const d = Math.hypot((I + .5) * BLOCK - x, (J + .5) * BLOCK - z); if (d > max + 40 || d + 30 >= m) continue; let da = 0, soll = 0; for (const [p, q] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const X = (I * 2 + p) * ZELLE, Z = (J * 2 + q) * ZELLE; if (X < -5120 || Z < -4096 || X >= 5120 || Z >= 3584) continue; soll++; if (this.zellen.has(zk(I * 2 + p, J * 2 + q))) da++; } if (da === soll && soll) biete(d + 30, 'fern', I, J, k); }
    if (!best) return false; this.job = { ...best, it: best.art === 'plan' ? this.p.plan(best.a, best.b) : best.art === 'nah' ? this._nahBau(this.zellen.get(best.k)) : best.art === 'neu' ? this._ersatz(this.zellen.get(best.k), best.k) : this._fernBau(best.a, best.b, best.k) }; return true;
  },
  _weiter(ms) { const t = performance.now(); do { if (!this.job && !this._waehle()) return false; const r = this.job.it.next(); if (r.done) { const j = this.job; this.job = null; if (j.art === 'plan') { if (j.nochmal) this.p.vergiss(r.value); else { this.zellen.set(j.k, r.value); this._geplant(r.value); } } else if (j.nochmal && j.art === 'fern') { const b = this.bloecke.get(j.k); if (b) b.fertig = false; } } } while (performance.now() - t < ms && (ms > 9 || !takt.voll())); return true; },
  _geplant(Z) { for (const L of Z.lampen) { const d = Math.hypot(L.x - this.eye.x, L.z - this.eye.z); L.k = d < 300 ? this.licht.kreis(L, (x, z) => this.p.boden(x, z)) : -1; } this.nahLampen = null; },
  _stuecke(liste, seite, teil) {
    const out = []; for (const s of liste) { const v = vorlage(s.t, s.art), P = v[seite]; const t = P?.[teil]; if (!t) continue; const T = v.typ, weit = T.weit ?? 0, q = { tpl: t, x: s.x, y: s.y, z: s.z, rot: s.rot, s: s.s, tint: s.tint, nei: s.nei, sx: s.sx, code: seite === 'nah' ? s.weg ? -1 : lod(0, NAH, !!v.fern) : lod(NAH, weit) }; if (seite === 'nah' && teil === 'fest') q.ref = s.ref = { off: 0, N: 0 }; else if (T.bruch) { q.ref = s.refF = { off: 0, N: 0 }; if (s.weg || s.krumm) q.code = -1; } out.push(q); } return out;
  },
  *_nahBau(Z) {
    const org = new THREE.Vector3(Z.x, this.ctx.world.height(Z.x, Z.z), Z.z), N = { netze: [], koerper: [] }, markt = Z.stuecke.filter((s) => TYPEN[s.t].markt), rest = markt.length ? Z.stuecke.filter((s) => !TYPEN[s.t].markt) : Z.stuecke;
    for (const [l, teil, mat, schatten] of [[rest, 'fest', this.mat.fest, this.mat.tiefe], [rest, 'cut', this.mat.cut, null], [markt, 'fest', this.mat.markt, this.mat.marktTiefe]]) { const g = l.length ? yield* merge(this._stuecke(l, 'nah', teil), org) : null; if (!g) continue; const m = this._netz(g, mat, org, schatten); N.netze.push(m); if (l === markt) { N.markt = m; m.visible = this.tag > 0; } else if (teil === 'fest') { N.haupt = m; Z.haupt = m; } yield; }
    if (Z.wasser.length) { N.netze.push(this._bachnetz(Z, org)); yield; } for (const s of Z.stuecke) if (TYPEN[s.t].stoss && !s.weg) this.umf.rein(s, Z); this._koerper(Z, N); Z.nah = N; this.sit = null; this.stats.nah = (this.stats.nah ?? 0) + 1;
  },
  *_fernBau(I, J, k) {
    const org = new THREE.Vector3((I + .5) * BLOCK, 0, (J + .5) * BLOCK), B = { x: org.x, z: org.z, netze: [], fertig: true }, all = []; org.y = this.ctx.world.height(org.x, org.z); for (const [p, q] of [[0, 0], [1, 0], [0, 1], [1, 1]]) all.push(...(this.zellen.get(zk(I * 2 + p, J * 2 + q))?.stuecke ?? []));
    const markt = all.filter((s) => TYPEN[s.t].markt), rest = markt.length ? all.filter((s) => !TYPEN[s.t].markt) : all; for (const [l, mat] of [[rest, this.mat.fest], [markt, this.mat.markt]]) { const st = this._stuecke(l, 'fern', 'fest'), g = st.length ? yield* merge(st, org) : null; if (!g) continue; const m = this._netz(g, mat, org, null); if (l === markt) B.markt = m; else for (const s of l) if (TYPEN[s.t].bruch) s.fernNetz = m; B.netze.push(m); }
    this.bloecke.get(k)?.netze.forEach((m) => this._weg(m)); this.bloecke.set(k, B);
  },
  _netz(g, mat, org, tiefe) { const m = new THREE.Mesh(g, mat); m.position.copy(org); m.updateMatrix(); m.matrixAutoUpdate = false; m.castShadow = !!tiefe && this.ctx.quality > 0; m.receiveShadow = true; if (tiefe) { m.customDepthMaterial = tiefe; fest(m); } if (mat === this.mat.cut) m.renderOrder = 2; this.root.add(m); takt.nimm(this.ctx, 0, takt.gross(g.attributes) + g.index.array.byteLength / 1000); return m; },
  _bachnetz(Z, org) { // Band in Straßenhöhe, an den Stößen auf Gehrung
    const p = [], f = [], r = [], ix = [], n = [], H = BACH_B / 2 + .02; for (const { a, b, s, va, nb } of Z.wasser) { const k = p.length / 3, dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, ri = (P, Q) => { const x = Q[0] - P[0], z = Q[1] - P[1], q = Math.hypot(x, z) || 1; return [x / q, z / q]; }, A = ri(va, [b[0], b[2]]), B = ri([a[0], a[2]], nb); for (const [q, t, S] of [[a, A, s], [b, B, s + l]]) for (const g of [-1, 1]) { p.push(q[0] - t[1] * H * g - org.x, q[1] + .05 - org.y, q[2] + t[0] * H * g - org.z); f.push(S, H * g); r.push(t[0], t[1]); n.push(0, 1, 0); } ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aFl', new THREE.Float32BufferAttribute(f, 2)); g.setAttribute('aRi', new THREE.Float32BufferAttribute(r, 2)); g.setIndex(ix); g.computeBoundingSphere(); return this._netz(g, this.wasser, org, null);
  },
  _koerper(Z, N) {
    const w = this.ctx.world; for (const s of Z.stuecke) { const f = TYPEN[s.t].fest; if (!f || s.s < .5) continue; const k = s.s, ox = 0, oz = (f.z ?? 0) * k; const c = f.r ? { type: 'circle', x: s.x, z: s.z, r: f.r * k } : { type: 'box', x: s.x + Math.sin(s.rot) * oz, z: s.z + Math.cos(s.rot) * oz, w: f.w * k, d: f.d * k, rot: s.rot }; Object.assign(c, { y0: s.y - .4, y1: s.y + f.h * k, kind: 'furniture', walkable: f.h < 1.6 && !f.r, data: s }); if (TYPEN[s.t].bruch) { s.Z = Z; s.koerper = c; c.bruch = (v, hart, x, z) => this.umf.bruch(s, v, hart, x, z); } if (TYPEN[s.t].markt) { c.markt = 1; if (this.tag < .5) c.ghost = true; } N.koerper.push(w.addCollider(c)); }
    for (const s of Z.stuecke) if (s.t === 'wartehaus') { const C = Math.cos(s.rot), S = Math.sin(s.rot); for (const [u, v, W, D] of [[0, .68, 4.2, .1], [-2.05, .07, .1, 1.2], [2.05, .07, .14, 1.2]]) N.koerper.push(w.addCollider({ type: 'box', x: s.x + C * u + S * v, z: s.z - S * u + C * v, w: W, d: D, rot: s.rot, y0: s.y - .4, y1: s.y + 2.4, kind: 'furniture' })); }
    for (const q of Z.koerper) { const l = Math.hypot(q.b[0] - q.a[0], q.b[2] - q.a[2]); N.koerper.push(w.addCollider({ type: 'box', x: (q.a[0] + q.b[0]) / 2, z: (q.a[2] + q.b[2]) / 2, w: l, d: q.d ?? .14, rot: Math.atan2(-(q.b[2] - q.a[2]), q.b[0] - q.a[0]), y0: q.y0, y1: q.y1, kind: q.d ? 'bach' : 'fence' })); }
  },
  _weg(m) { m.removeFromParent(); m.geometry.dispose(); },
  _nahWeg(Z) { if (!Z.nah) return; for (const m of Z.nah.netze) this._weg(m); for (const c of Z.nah.koerper) this.ctx.world.removeCollider(c); this.umf.raus(Z); for (const s of Z.stuecke) s.ref = null; Z.nah = Z.haupt = null; this.sit = null; },
  _aufraeumen() {
    const { x, z } = this.eye, F = U.uFar.value; for (const [k, Z] of this.zellen) { const d = Math.hypot(Z.x - x, Z.z - z); if (Z.nah && d > NAH / F + RAND + 34) this._nahWeg(Z); else if (Z.nah) for (const m of Z.nah.netze) if (m.customDepthMaterial) m.castShadow = d < 84 && this.ctx.quality > 0; if (d > WEIT + 150) { for (const L of Z.lampen) this.licht.weg(L.k); this.p.vergiss(Z); this.zellen.delete(k); this.nahLampen = null; } else for (const L of Z.lampen) { const e = Math.hypot(L.x - x, L.z - z); if (L.k < 0 && !L.aus && e < 260) L.k = this.licht.kreis(L, (a, b) => this.p.boden(a, b)); else if (L.k >= 0 && e > 310) { this.licht.weg(L.k); L.k = -1; } } }
    for (const [k, B] of this.bloecke) if (Math.hypot(B.x - x, B.z - z) > WEIT + 130) { B.netze.forEach((m) => this._weg(m)); this.bloecke.delete(k); }
  },
  /** alle Laternen der Stadt für die Lichtpunkte, nach und nach */
  *_alleLampen() { for (const t of Object.keys(TYPEN)) for (let a = 0; a < (TYPEN[t].arten ?? 1); a++) { vorlage(t, a); yield; } const out = [], w = this.ctx.world, v = {}; let n = 0; for (const p of w.pois('lamp')) { const o = this.p.lampenort(p); if (!o) continue; const [X, Y] = o, L = { ...this.p.lampe(p), x: X, y: w.height(X, Y), z: Y }; kopf(L, v); out.push({ x: v.x, y: v.y, z: v.z, art: TYPEN[L.t].licht.art, gr: L.t === 'mast' ? 2.6 : L.t === 'pilz' ? 2.4 : 2.2 }); if (++n % 4 === 0) yield; } this.licht.punkte(out); },

  frame(real, ctx) {
    const c = ctx.camera, t0 = performance.now(); this.eye.copy(c.position); U.uEye.value.copy(c.position); U.uTime.value += ctx.paused ? 0 : real; const night = ctx.sky?.night ?? 0; U.uNight.value = THREE.MathUtils.smoothstep(night, .15, .5); U.uFar.value = [1.35, 1, .82][ctx.quality]; U.uSnow.value += ((ctx.edition?.winter ? 0 : ctx.sky?.weather === 'snow' ? .8 : 0) - U.uSnow.value) * Math.min(1, real * .15);
    const p = ctx.player?.vehicle?.pos ?? ctx.player?.pos ?? c.position; this._markttag(real, night);
    if (this._stadtlichter && takt.zeit(ctx, 'lichter', 1)) { while (performance.now() - t0 < 1) if (this._stadtlichter.next().done) { this._stadtlichter = null; break; } }
    const d = this.dran; if (this.job || !d || Math.hypot(d.x - this.eye.x, d.z - this.eye.z) > 14 || this.neu) { this.neu = false; const nah = this.job?.d ?? 0, ms = takt.zeit(ctx, 'moebel', nah < 130 ? 3 : 1.8), t1 = performance.now(); if (ms && !this._weiter(ms)) this.dran = { x: this.eye.x, z: this.eye.z }; else this.dran = null; takt.nimm(ctx, performance.now() - t1); }
    if (ctx.time.frame % 40 === 7) { this._aufraeumen(); if (this.wart.size) { for (const id of this.wart) if (this.kacheln.has(id)) { this.wart.delete(id); this.neu = true; } } }
    if (!this.nahLampen || ctx.time.frame % 30 === 3) { this.nahLampen = []; for (const Z of this.zellen.values()) if (Math.abs(Z.x - p.x) < 90 && Math.abs(Z.z - p.z) < 90) for (const L of Z.lampen) if (!L.aus) this.nahLampen.push(L); }
    this.licht.frame(real, this.eye, p, this.nahLampen, night);
  },
  update(dt, ctx) { this.umf.update(dt, ctx); if (this.platteWeg && !ctx.minigames?.active) { this.platteWeg(); this.platteWeg = null; } if (ctx.time.frame % 10 === 0) this._sitze(ctx); if (this.sitzt && !ctx.player?.seat) { this.sitzt = null; } },
  /** Markt: 7 bis 18 Uhr aufgebaut, sonst klappt Stand für Stand zusammen */
  _markttag(real, night) { const h = this.ctx.sky?.hour ?? 12, soll = !this.ctx.edition?.winter && h >= 7 && h < 18.5 ? 1 : 0; /* im Winter steht hier der Weihnachtsmarkt */ if (this.tag === soll) return; const alt = this.tag, fern = Math.hypot(this.eye.x + 8, this.eye.z) > 160; this.tag = fern ? soll : THREE.MathUtils.clamp(this.tag + Math.sign(soll - this.tag) * real / 7, 0, 1); U.uDay.value = this.tag; for (const Z of this.zellen.values()) if (Z.nah?.markt) { Z.nah.markt.visible = this.tag > 0; if (alt >= .5 !== this.tag >= .5) for (const c of Z.nah.koerper) if (c.markt) c.ghost = this.tag < .5; } for (const B of this.bloecke.values()) if (B.markt) B.markt.visible = this.tag > 0; },
  _sitzliste() { if (this.sit) return this.sit; const l = this.sit = []; for (const Z of this.zellen.values()) if (Z.nah) for (const s of Z.sitze) l.push({ x: s.x, y: s.y, z: s.z, heading: s.r, seat: .47, kind: s.wz ? 'halt' : 'bank', name: s.halt }); return l; },
  nearestSeat(x, z, r = 20) { let b = null, m = r; for (const s of this._sitzliste()) { const d = Math.hypot(s.x - x, s.z - z); if (d < m && !s.besetzt) { m = d; b = s; } } return b; },
  _sitze(ctx) { const p = ctx.player?.pos; if (!p) return; this._sitzliste(); const s = ctx.player.seat && this.sitzt ? this.sitzt : ctx.player.mode === 'foot' ? this.nearestSeat(p.x, p.z, 2.2) : null; this.sitzNah = s; if (s) { this.sitzItem.x = this.ruheItem.x = s.x; this.sitzItem.z = this.ruheItem.z = s.z; } else { this.sitzItem.z = this.ruheItem.z = 1e9; } },
  _setzen() { const s = this.sitzNah, { player, ui, input } = this.ctx; if (!s) return; this.sitzt = s; const p = player.pos, c = Math.cos(s.heading), q = Math.sin(s.heading), u = Math.max(-.55, Math.min(.55, (p.x - s.x) * c - (p.z - s.z) * q)), x = s.x + c * u - q * .42, z = s.z - q * u - c * .42; if (player.sit) player.sit({ x, y: s.y, z, heading: s.heading }); else { player.teleport?.(x, z, s.heading, s.y); player.person?.play?.('sit'); }
    this.ctx.audio?.play('wood', { pos: { x, y: s.y, z }, vol: .25 }); const l = s.kind === 'halt' ? WARTEN : SPRUECHE; ui?.toast({ de: l[Math.random() * l.length | 0] }); this.ctx.bus.emit('furniture:sit', { x, z, kind: s.kind }); },
  async _doesen() { const { ui, sky, bus } = this.ctx; if (this.doest) return; this.doest = true; await ui?.fade?.(true, 500); sky?.setHour?.(((sky.hour ?? 12) + 1) % 24); bus.emit('furniture:rest'); await new Promise((r) => setTimeout(r, 350)); await ui?.fade?.(false, 600); ui?.toast({ de: 'Eine Stunde weg. Hat keiner gemerkt.' }); this.doest = false; },
  clear(x, z, r) { return this.frei([{ x, z, r }]); },
  frei(liste, ohneMarkt = false) {
    const L = liste.map(({ x, z, r }) => ({ x, z, r })); if (!L.length) return () => {}; const hin = ohneMarkt ? null : this.ctx.weihnachtsmarkt?.weiche?.(L); /* Winter: auch die Hütten machen Platz */ this.p.masken.push(...L); this._neuPlanen(L, true); let da = true;
    return () => { if (!da) return; da = false; hin?.(); this.p.masken = this.p.masken.filter((m) => !L.includes(m)); this._neuPlanen(L, false); };
  },
  nahe(x, z, r, fn) { this.umf._nahe(x, z, r, (s) => { const T = TYPEN[s.t].stoss; fn(s.x, s.z, T.r * s.s, s.y, T.h * s.s); }); },
  steht(x, z, h, b, l) {
    const C = Math.cos(h), S = Math.sin(h), R = Math.hypot(b, l) / 2 + 2.3, i1 = Math.floor((x + R) / ZELLE), j1 = Math.floor((z + R) / ZELLE), ab = (ax, az, bx, bz, r) => streckeBox(C * ax - S * az, S * ax + C * az, C * bx - S * bz, S * bx + C * bz, b / 2, l / 2) < r;
    for (let i = Math.floor((x - R) / ZELLE); i <= i1; i++) for (let j = Math.floor((z - R) / ZELLE); j <= j1; j++) { const Z = this.zellen.get(zk(i, j)); if (!Z) continue;
      for (const s of Z.stuecke) { const dx = s.x - x, dz = s.z - z; if (Math.abs(dx) > R || Math.abs(dz) > R) continue; const T = TYPEN[s.t], f = s.t === 'wartehaus' ? { w: 4.2, d: 1.5 } : T.fest ?? T.stoss; if (!f) continue; const r = (f.r ?? f.d / 2) * s.s, u = f.r ? 0 : Math.max(0, f.w / 2 * s.s - r), c = Math.cos(s.rot) * u, q = Math.sin(s.rot) * u; if (ab(dx - c, dz + q, dx + c, dz - q, r)) return true; }
      for (const q of Z.koerper) if (ab(q.a[0] - x, q.a[2] - z, q.b[0] - x, q.b[2] - z, (q.d ?? .14) / 2)) return true;
    } return false;
  },
  /** Ein Wahrzeichen ist fertig: Zellen, deren Möbel jetzt in seinen Mauern stecken, neu planen (beim ersten Planen war es noch nicht da) */
  _wahrzeichen(e) {
    if (!e) return; const w = this.ctx.world, R = e.radius + 10, L = [], fremd = new Set(['furniture', 'fence', 'hedge', 'tree', 'bach', 'building', 'platform', 'bridge']);
    for (const Z of this.zellen.values()) if (Math.hypot(Z.x - e.x, Z.z - e.z) < R + 46) for (const s of Z.stuecke) { const T = TYPEN[s.t]; if (!T.fest && !T.stoss && s.t !== 'wartehaus' && s.t !== 'eimerPfahl' || Math.hypot(s.x - e.x, s.z - e.z) > R) continue; let drin = false; for (const c of w.near(s.x, s.z, .1)) if (!fremd.has(c.kind) && !c.ghost && c.y0 < s.y + 1.5 && c.y1 > s.y + .3 && (c.type === 'circle' ? Math.hypot(c.x - s.x, c.z - s.z) < c.r : pip(c.pts, s.x, s.z))) { drin = true; break; } if (drin) { L.push({ x: s.x, z: s.z, r: 0 }); break; } }
    if (L.length) this._neuPlanen(L, false);
  },
  /** Betroffene Zellen zum Neuplanen vormerken. Nahe Zellen bleiben stehen, bis der Ersatz fertig ist; weg = true blendet das Getroffene sofort aus. */
  _neuPlanen(L, weg) {
    const trifft = (x, z, h) => L.some((m) => Math.abs(x - m.x) <= m.r + h && Math.abs(z - m.z) <= m.r + h), j = this.job, H = ZELLE / 2 + 8; if (j && (j.art === 'fern' ? trifft((j.a + .5) * BLOCK, (j.b + .5) * BLOCK, BLOCK / 2 + 8) : trifft((j.a + .5) * ZELLE, (j.b + .5) * ZELLE, H))) j.nochmal = true;
    for (const [k, Z] of [...this.zellen]) {
      if (!trifft(Z.x, Z.z, H)) continue; const b = this.bloecke.get(zk(Math.floor(Z.i / 2), Math.floor(Z.j / 2))); if (b) b.fertig = false;
      if (Z.nah || j?.k === k) { Z.neu = true; if (weg && Z.nah) this._ausblenden(Z, L); } else { for (const l of Z.lampen) this.licht.weg(l.k); this.p.vergiss(Z); this.zellen.delete(k); }
    }
    this.neu = true; this.dran = null; this.nahLampen = null;
  },
  _ausblenden(Z, L) {
    const in_ = (x, z, r) => L.some((m) => (x - m.x) ** 2 + (z - m.z) ** 2 < (m.r + r) ** 2), raus = new Set();
    for (const s of Z.stuecke) { const T = TYPEN[s.t]; if (!T.fest && !T.stoss || s.weg || !in_(s.x, s.z, .2)) continue; if (s.krumm) this.umf.fort(s); raus.add(s); s.weg = true; const m = T.markt ? Z.nah.markt : Z.haupt, a = m?.geometry.attributes.aLod; if (!a || !s.ref?.N) continue; const { off, N } = s.ref; for (let k = off; k < off + N; k++) a.array[k * 4 + 3] = -1; a.addUpdateRange(off * 4, N * 4); a.needsUpdate = true; }
    Z.sitze = Z.sitze.filter((s) => !in_(s.x, s.z, .2)); this.sit = null;
    Z.nah.koerper = Z.nah.koerper.filter((c) => { if (c.data ? !raus.has(c.data) : c.kind !== 'fence' || !in_(c.x, c.z, c.w / 2)) return true; this.ctx.world.removeCollider(c); return false; });
  },
  /** Ersatz für eine nahe Zelle bauen und in einem Zug tauschen. Beim Planen zählen die eigenen alten Hindernisse nicht. */
  *_ersatz(Z, k) {
    Z.neu = false; this.p.vergiss(Z); const it = this.p.plan(Z.i, Z.j), K = Z.nah?.koerper ?? []; let r; for (;;) { const alt = K.map((c) => c.ghost); for (const c of K) c.ghost = true; r = it.next(); K.forEach((c, i) => { c.ghost = alt[i]; }); if (r.done) break; yield; }
    const N = r.value; yield* this._nahBau(N); if (this.zellen.get(k) !== Z) { this._nahWeg(N); this.p.vergiss(N); return; } N.neu = Z.neu; this._nahWeg(Z); for (const l of Z.lampen) this.licht.weg(l.k); this.zellen.set(k, N); this._geplant(N);
  },
  knock(x, z, r = 2, vx = 0, vz = 0) { return this.umf.stoss(x, z, r, vx, vz); },
  lamps(x, z, r = 40) { const l = []; for (const Z of this.zellen.values()) for (const L of Z.lampen) if (!L.fremd && !L.aus && !L.schief && Math.hypot(L.x - x, L.z - z) < r) l.push({ x: L.x, y: L.y, z: L.z, t: L.t }); return l; },
  ready(x, z, r = 100) { for (let i = Math.floor((x - r) / ZELLE); i <= Math.floor((x + r) / ZELLE); i++) for (let j = Math.floor((z - r) / ZELLE); j <= Math.floor((z + r) / ZELLE); j++) if (!this.zellen.has(zk(i, j))) return false; return true; },
};
