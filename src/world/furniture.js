// Stadtmöbel: Laternen, Bänke, Haltestellen, Marktstände, Cafés, Zäune, Bäche, Spielplätze, Kleinkram zum Umfahren.
// Aufbau: Planer (furniture-place) legt je 64-m-Zelle fest, was wo steht; hier werden die Vorlagen zu wenigen Netzen verschmolzen (nah je Zelle, fern je 128-m-Block), alles in Zeitscheiben.
// Schnittstelle (ctx.furniture):
//   sit                       Liste freier Sitzplätze in der Nähe [{x,y,z,heading,seat,kind}] (auch für Passanten)
//   nearestSeat(x,z,r)        nächster Sitzplatz oder null
//   clear(x,z,r) -> zurück()  Fläche freiräumen (Minispiele, Wahrzeichen, Szenen)
//   knock(x,z,r,vx,vz)        alles Lose im Umkreis umwerfen -> Anzahl
//   lamps(x,z,r)              Laternen im Umkreis [{x,y,z,t}]
//   ready(x,z,r)              true, wenn rund um die Stelle alles steht
import * as THREE from 'three';
import { atlas } from './furniture-atlas.js';
import { materials, merge, lod, U } from './furniture-kit.js';
import { TYPEN, vorlage } from './furniture-models.js';
import { Planer, ZELLE, zk, BACH_B } from './furniture-place.js';
import { Lichter, bachwasser, kopf } from './furniture-lights.js';
import { Umfaller } from './furniture-tumble.js';
const NAH = 96, WEIT = 440, BLOCK = ZELLE * 2, RAND = ZELLE * .72, SPRUECHE = ['Du sitzt. Andere nennen das Kultur.', 'Kurz mal nichts tun. Läuft.', 'Von hier sieht alles nach Feierabend aus.', 'Die Bank ist frei. Du jetzt auch.', 'Luther stand. Du sitzt. Beides geht.', 'Sitzen kostet nichts. Noch.'], WARTEN = ['Der Bus kommt. Sagt das Schild.', 'Laut Plan bist du schon da.', 'Du wartest. Der Bus auch.'];

export default {
  id: 'furniture', sit: [], stats: {},
  async init(ctx) {
    this.ctx = ctx; const g = this.root = new THREE.Group(); g.name = 'stadtmoebel'; ctx.scene.add(g);
    this.tex = atlas(ctx.renderer); this.mat = materials(this.tex); this.p = new Planer(ctx); this.zellen = new Map(); this.bloecke = new Map(); this.kacheln = new Set(); this.wart = new Set(); this.lampen = []; this.job = null; this.eye = new THREE.Vector3(); this.pp = { x: 1e9, z: 1e9 }; this.tag = 1;
    this.licht = new Lichter(ctx, g); this.wasser = bachwasser(U.uTime); this.umf = new Umfaller(this); this.frei = new Set();
    ctx.bus.on('tile:buildings', ({ tx, tz, list }) => this._kachel(tx, tz, list));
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
      const I = ci + i, J = cj + j, d = Math.hypot((I + .5) * ZELLE - x, (J + .5) * ZELLE - z), X = I * ZELLE, Z = J * ZELLE; if (d > max + 20 || d >= m || X < -5120 || Z < -4096 || X >= 5120 || Z >= 3584) continue; const k = zk(I, J), c = this.zellen.get(k);
      if (!c) { if (this._haeuserDa(I, J)) biete(d, 'plan', I, J, k); } else if (!c.nah && d < NAH / F + RAND && hoch < 130) biete(d + 5, 'nah', I, J, k);
    }
    const mb = Math.ceil(max / BLOCK), bi = Math.floor(x / BLOCK), bj = Math.floor(z / BLOCK); for (let i = -mb; i <= mb; i++) for (let j = -mb; j <= mb; j++) { const I = bi + i, J = bj + j, k = zk(I, J), b = this.bloecke.get(k); if (b?.fertig) continue; const d = Math.hypot((I + .5) * BLOCK - x, (J + .5) * BLOCK - z); if (d > max + 40 || d + 30 >= m) continue; let da = 0, soll = 0; for (const [p, q] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const X = (I * 2 + p) * ZELLE, Z = (J * 2 + q) * ZELLE; if (X < -5120 || Z < -4096 || X >= 5120 || Z >= 3584) continue; soll++; if (this.zellen.has(zk(I * 2 + p, J * 2 + q))) da++; } if (da === soll && soll) biete(d + 30, 'fern', I, J, k); }
    if (!best) return false; this.job = { ...best, it: best.art === 'plan' ? this.p.plan(best.a, best.b) : best.art === 'nah' ? this._nahBau(this.zellen.get(best.k)) : this._fernBau(best.a, best.b, best.k) }; return true;
  },
  _weiter(ms) { const t = performance.now(); do { if (!this.job && !this._waehle()) return false; const r = this.job.it.next(); if (r.done) { const j = this.job; this.job = null; if (j.art === 'plan') { this.zellen.set(j.k, r.value); this._geplant(r.value); } } } while (performance.now() - t < ms); return true; },
  _geplant(Z) { for (const L of Z.lampen) { const d = Math.hypot(L.x - this.eye.x, L.z - this.eye.z); L.k = d < 300 ? this.licht.kreis(L, (x, z) => this.p.boden(x, z)) : -1; } this.nahLampen = null; },
  _stuecke(liste, seite, teil) {
    const out = []; for (const s of liste) { const v = vorlage(s.t, s.art), P = v[seite]; const t = P?.[teil]; if (!t) continue; const T = v.typ, weit = T.weit ?? 0, q = { tpl: t, x: s.x, y: s.y, z: s.z, rot: s.rot, s: s.s, tint: s.tint, nei: s.nei, sx: s.sx, code: seite === 'nah' ? s.weg ? -1 : lod(0, NAH, !!v.fern) : lod(NAH, weit) }; if (seite === 'nah' && teil === 'fest' && T.stoss) q.ref = s.ref = { off: 0, N: 0 }; out.push(q); } return out;
  },
  *_nahBau(Z) {
    const org = new THREE.Vector3(Z.x, this.ctx.world.height(Z.x, Z.z), Z.z), N = { netze: [], koerper: [] }, markt = Z.stuecke.filter((s) => TYPEN[s.t].markt), rest = markt.length ? Z.stuecke.filter((s) => !TYPEN[s.t].markt) : Z.stuecke;
    for (const [l, teil, mat, schatten] of [[rest, 'fest', this.mat.fest, this.mat.tiefe], [rest, 'cut', this.mat.cut, null], [markt, 'fest', this.mat.markt, this.mat.marktTiefe]]) { const g = l.length ? yield* merge(this._stuecke(l, 'nah', teil), org) : null; if (!g) continue; const m = this._netz(g, mat, org, schatten); N.netze.push(m); if (l === markt) { N.markt = m; m.visible = this.tag > 0; } else if (teil === 'fest') { N.haupt = m; Z.haupt = m; } yield; }
    if (Z.wasser.length) N.netze.push(this._bachnetz(Z, org)); for (const s of Z.stuecke) if (TYPEN[s.t].stoss && !s.weg) this.umf.rein(s, Z); this._koerper(Z, N); Z.nah = N; this.sit = null; this.stats.nah = (this.stats.nah ?? 0) + 1;
  },
  *_fernBau(I, J, k) {
    const org = new THREE.Vector3((I + .5) * BLOCK, 0, (J + .5) * BLOCK), B = { x: org.x, z: org.z, netze: [], fertig: true }, all = []; org.y = this.ctx.world.height(org.x, org.z); for (const [p, q] of [[0, 0], [1, 0], [0, 1], [1, 1]]) all.push(...(this.zellen.get(zk(I * 2 + p, J * 2 + q))?.stuecke ?? []));
    const markt = all.filter((s) => TYPEN[s.t].markt), rest = markt.length ? all.filter((s) => !TYPEN[s.t].markt) : all; for (const [l, mat] of [[rest, this.mat.fest], [markt, this.mat.markt]]) { const st = this._stuecke(l, 'fern', 'fest'), g = st.length ? yield* merge(st, org) : null; if (!g) continue; const m = this._netz(g, mat, org, null); if (l === markt) B.markt = m; B.netze.push(m); }
    this.bloecke.get(k)?.netze.forEach((m) => this._weg(m)); this.bloecke.set(k, B);
  },
  _netz(g, mat, org, tiefe) { const m = new THREE.Mesh(g, mat); m.position.copy(org); m.updateMatrix(); m.matrixAutoUpdate = false; m.castShadow = !!tiefe && this.ctx.quality > 0; m.receiveShadow = true; if (tiefe) m.customDepthMaterial = tiefe; if (mat === this.mat.cut) m.renderOrder = 2; this.root.add(m); return m; },
  _bachnetz(Z, org) { // Wasserband, bei Lücken abgesetzt
    const p = [], f = [], ix = [], n = []; for (const [ax, ay, az, bx, by, bz] of Z.wasser) { const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1, nx = -dz / l * BACH_B / 2, nz = dx / l * BACH_B / 2, k = p.length / 3, ost = dx > 0 ? 1 : -1, s0 = (ax * .97 + az * .25), s1 = (bx * .97 + bz * .25); for (const [x, y, z, s] of [[ax, ay, az, s0], [bx, by, bz, s1]]) for (const g of [-1, 1]) { p.push(x + nx * g - org.x, y + .045 - org.y, z + nz * g - org.z); f.push(s, (g * ost + 1) / 2); n.push(0, 1, 0); } ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aFl', new THREE.Float32BufferAttribute(f, 2)); g.setIndex(ix); g.computeBoundingSphere(); return this._netz(g, this.wasser, org, null);
  },
  _koerper(Z, N) {
    const w = this.ctx.world; for (const s of Z.stuecke) { const f = TYPEN[s.t].fest; if (!f || s.s < .5) continue; const k = s.s, ox = 0, oz = (f.z ?? 0) * k; const c = f.r ? { type: 'circle', x: s.x, z: s.z, r: f.r * k } : { type: 'box', x: s.x + Math.sin(s.rot) * oz, z: s.z + Math.cos(s.rot) * oz, w: f.w * k, d: f.d * k, rot: s.rot }; Object.assign(c, { y0: s.y - .4, y1: s.y + f.h * k, kind: 'furniture', walkable: f.h < 1.6 && !f.r, data: s }); if (TYPEN[s.t].markt) { c.markt = 1; if (this.tag < .5) c.ghost = true; } N.koerper.push(w.addCollider(c)); }
    for (const s of Z.stuecke) if (s.t === 'wartehaus') { const C = Math.cos(s.rot), S = Math.sin(s.rot); for (const [u, v, W, D] of [[0, .68, 4.2, .1], [-2.05, .07, .1, 1.2], [2.05, .07, .14, 1.2]]) N.koerper.push(w.addCollider({ type: 'box', x: s.x + C * u + S * v, z: s.z - S * u + C * v, w: W, d: D, rot: s.rot, y0: s.y - .4, y1: s.y + 2.4, kind: 'furniture' })); }
    for (const q of Z.koerper) { const l = Math.hypot(q.b[0] - q.a[0], q.b[2] - q.a[2]); N.koerper.push(w.addCollider({ type: 'box', x: (q.a[0] + q.b[0]) / 2, z: (q.a[2] + q.b[2]) / 2, w: l, d: .14, rot: Math.atan2(-(q.b[2] - q.a[2]), q.b[0] - q.a[0]), y0: q.y0, y1: q.y1, kind: 'fence' })); }
  },
  _weg(m) { m.removeFromParent(); m.geometry.dispose(); },
  _nahWeg(Z) { if (!Z.nah) return; for (const m of Z.nah.netze) this._weg(m); for (const c of Z.nah.koerper) this.ctx.world.removeCollider(c); this.umf.raus(Z); for (const s of Z.stuecke) s.ref = null; Z.nah = Z.haupt = null; this.sit = null; },
  _aufraeumen() {
    const { x, z } = this.eye, F = U.uFar.value; for (const [k, Z] of this.zellen) { const d = Math.hypot(Z.x - x, Z.z - z); if (Z.nah && d > NAH / F + RAND + 34) this._nahWeg(Z); else if (Z.nah) for (const m of Z.nah.netze) if (m.customDepthMaterial) m.castShadow = d < 84 && this.ctx.quality > 0; if (d > WEIT + 150) { for (const L of Z.lampen) this.licht.weg(L.k); this.p.vergiss(Z); this.zellen.delete(k); this.nahLampen = null; } else for (const L of Z.lampen) { const e = Math.hypot(L.x - x, L.z - z); if (L.k < 0 && e < 260) L.k = this.licht.kreis(L, (a, b) => this.p.boden(a, b)); else if (L.k >= 0 && e > 310) { this.licht.weg(L.k); L.k = -1; } } }
    for (const [k, B] of this.bloecke) if (Math.hypot(B.x - x, B.z - z) > WEIT + 130) { B.netze.forEach((m) => this._weg(m)); this.bloecke.delete(k); }
  },
  /** alle Laternen der Stadt für die Lichtpunkte, nach und nach */
  *_alleLampen() { for (const t of Object.keys(TYPEN)) for (let a = 0; a < (TYPEN[t].arten ?? 1); a++) { vorlage(t, a); yield; } const out = [], w = this.ctx.world, v = {}; let n = 0; for (const p of w.pois('lamp')) { const L = { ...this.p.lampe(p), x: p.x, y: w.height(p.x, p.z), z: p.z }; kopf(L, v); out.push({ x: v.x, y: v.y, z: v.z, art: TYPEN[L.t].licht.art, gr: L.t === 'mast' ? 2.6 : L.t === 'pilz' ? 2.4 : 2.2 }); if (++n % 12 === 0) yield; } this.licht.punkte(out); },

  frame(real, ctx) {
    const c = ctx.camera, t0 = performance.now(); this.eye.copy(c.position); U.uEye.value.copy(c.position); U.uTime.value += ctx.paused ? 0 : real; const night = ctx.sky?.night ?? 0; U.uNight.value = THREE.MathUtils.smoothstep(night, .15, .5); U.uFar.value = [1.35, 1, .82][ctx.quality]; U.uSnow.value += ((ctx.sky?.weather === 'snow' ? .8 : 0) - U.uSnow.value) * Math.min(1, real * .15);
    const p = ctx.player?.vehicle?.pos ?? ctx.player?.pos ?? c.position; this._markttag(real, night);
    if (this._stadtlichter) { while (performance.now() - t0 < 1) if (this._stadtlichter.next().done) { this._stadtlichter = null; break; } }
    const d = this.dran; if (this.job || !d || Math.hypot(d.x - this.eye.x, d.z - this.eye.z) > 14 || this.neu) { this.neu = false; const nah = this.job?.d ?? 0; if (!this._weiter(nah < 130 ? 4.5 : 2.2)) this.dran = { x: this.eye.x, z: this.eye.z }; else this.dran = null; }
    if (ctx.time.frame % 40 === 7) { this._aufraeumen(); if (this.wart.size) { for (const id of this.wart) if (this.kacheln.has(id)) { this.wart.delete(id); this.neu = true; } } }
    if (!this.nahLampen || ctx.time.frame % 30 === 3) { this.nahLampen = []; for (const Z of this.zellen.values()) if (Math.abs(Z.x - p.x) < 90 && Math.abs(Z.z - p.z) < 90) this.nahLampen.push(...Z.lampen); }
    this.licht.frame(real, this.eye, p, this.nahLampen, night);
  },
  update(dt, ctx) { this.umf.update(dt, ctx); if (ctx.time.frame % 10 === 0) this._sitze(ctx); if (this.sitzt && !ctx.player?.seat) { this.sitzt = null; } this._baeche(dt, ctx); },
  /** Markt: 7 bis 18 Uhr aufgebaut, sonst klappt Stand für Stand zusammen */
  _markttag(real, night) { const h = this.ctx.sky?.hour ?? 12, soll = h >= 7 && h < 18.5 ? 1 : 0; if (this.tag === soll) return; const alt = this.tag, fern = Math.hypot(this.eye.x + 8, this.eye.z) > 160; this.tag = fern ? soll : THREE.MathUtils.clamp(this.tag + Math.sign(soll - this.tag) * real / 7, 0, 1); U.uDay.value = this.tag; for (const Z of this.zellen.values()) if (Z.nah?.markt) { Z.nah.markt.visible = this.tag > 0; if (alt >= .5 !== this.tag >= .5) for (const c of Z.nah.koerper) if (c.markt) c.ghost = this.tag < .5; } for (const B of this.bloecke.values()) if (B.markt) B.markt.visible = this.tag > 0; },
  _sitzliste() { if (this.sit) return this.sit; const l = this.sit = []; for (const Z of this.zellen.values()) if (Z.nah) for (const s of Z.sitze) l.push({ x: s.x, y: s.y, z: s.z, heading: s.r, seat: .47, kind: s.wz ? 'halt' : 'bank', name: s.halt }); return l; },
  nearestSeat(x, z, r = 20) { let b = null, m = r; for (const s of this._sitzliste()) { const d = Math.hypot(s.x - x, s.z - z); if (d < m && !s.besetzt) { m = d; b = s; } } return b; },
  _sitze(ctx) { const p = ctx.player?.pos; if (!p) return; this._sitzliste(); const s = ctx.player.seat && this.sitzt ? this.sitzt : ctx.player.mode === 'foot' ? this.nearestSeat(p.x, p.z, 2.2) : null; this.sitzNah = s; if (s) { this.sitzItem.x = this.ruheItem.x = s.x; this.sitzItem.z = this.ruheItem.z = s.z; } else { this.sitzItem.z = this.ruheItem.z = 1e9; } },
  _setzen() { const s = this.sitzNah, { player, ui, input } = this.ctx; if (!s) return; this.sitzt = s; const p = player.pos, c = Math.cos(s.heading), q = Math.sin(s.heading), u = Math.max(-.55, Math.min(.55, (p.x - s.x) * c - (p.z - s.z) * q)), x = s.x + c * u - q * .42, z = s.z - q * u - c * .42; if (player.sit) player.sit({ x, y: s.y, z, heading: s.heading }); else { player.teleport?.(x, z, s.heading, s.y); player.person?.play?.('sit'); }
    this.ctx.audio?.play('wood', { pos: { x, y: s.y, z }, vol: .25 }); const l = s.kind === 'halt' ? WARTEN : SPRUECHE; ui?.toast({ de: l[Math.random() * l.length | 0] }); this.ctx.bus.emit('furniture:sit', { x, z, kind: s.kind }); },
  async _doesen() { const { ui, sky, bus } = this.ctx; if (this.doest) return; this.doest = true; await ui?.fade?.(true, 500); sky?.setHour?.(((sky.hour ?? 12) + 1) % 24); bus.emit('furniture:rest'); await new Promise((r) => setTimeout(r, 350)); await ui?.fade?.(false, 600); ui?.toast({ de: 'Eine Stunde weg. Hat keiner gemerkt.' }); this.doest = false; },
  /** Tritt in den Bach: es platscht */
  _baeche(dt, ctx) { const p = ctx.player?.pos; if (!p || ctx.player.mode !== 'foot' || (this.pl = (this.pl ?? 0) - dt) > 0) return; const Z = this.zellen.get(zk(Math.floor(p.x / ZELLE), Math.floor(p.z / ZELLE))); if (!Z?.wasser.length) return; const v = ctx.player.vel; if (!v || Math.hypot(v.x, v.z) < 1) return; for (const [ax, ay, az, bx, by, bz] of Z.wasser) { const ex = bx - ax, ez = bz - az, l = ex * ex + ez * ez || 1, t = ((p.x - ax) * ex + (p.z - az) * ez) / l; if (t < 0 || t > 1 || Math.hypot(p.x - ax - ex * t, p.z - az - ez * t) > BACH_B * .5 || p.y > ay + .5) continue; this.pl = .7; ctx.audio?.play('splash', { pos: p, vol: .3, rate: 1.5 }); ctx.bus.emit('furniture:bach', { x: p.x, z: p.z }); break; } },

  clear(x, z, r) { const m = { x, z, r }; this.p.masken.push(m); this._neuPlanen(x, z, r); return () => { const i = this.p.masken.indexOf(m); if (i >= 0) { this.p.masken.splice(i, 1); this._neuPlanen(x, z, r); } }; },
  /** Betroffene Zellen filtern: Stücke in der Maske verschwinden sofort, beim Aufheben wird neu geplant */
  _neuPlanen(x, z, r) { for (const [k, Z] of [...this.zellen]) { if (Math.abs(Z.x - x) > r + ZELLE || Math.abs(Z.z - z) > r + ZELLE) continue; const nah = !!Z.nah; this._nahWeg(Z); for (const L of Z.lampen) this.licht.weg(L.k); this.p.vergiss(Z); this.zellen.delete(k); const b = this.bloecke.get(zk(Math.floor(Z.i / 2), Math.floor(Z.j / 2))); if (b) b.fertig = false; if (nah) { const it = this.p.plan(Z.i, Z.j); let q; if (this.job?.art === 'plan') this.job = null; while (!(q = it.next()).done); this.zellen.set(k, q.value); this._geplant(q.value); const n = this._nahBau(q.value); while (!n.next().done); } } if (this.job && this.job.art !== 'plan') this.job = null; this.neu = true; this.dran = null; this.nahLampen = null; },
  knock(x, z, r = 2, vx = 0, vz = 0) { return this.umf.stoss(x, z, r, vx, vz); },
  lamps(x, z, r = 40) { const l = []; for (const Z of this.zellen.values()) for (const L of Z.lampen) if (Math.hypot(L.x - x, L.z - z) < r) l.push({ x: L.x, y: L.y, z: L.z, t: L.t }); return l; },
  ready(x, z, r = 100) { for (let i = Math.floor((x - r) / ZELLE); i <= Math.floor((x + r) / ZELLE); i++) for (let j = Math.floor((z - r) / ZELLE); j <= Math.floor((z + r) / ZELLE); j++) if (!this.zellen.has(zk(i, j))) return false; return true; },
};
