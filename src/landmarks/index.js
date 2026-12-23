// Lader für alle Wahrzeichen dieses Ordners (außer index.js und lib-*.js).
//
// Ein Wahrzeichen: export default { id, x, z, radius, build(ctx) -> { object3d, colliders?, update?(dt, ctx, abstand), far?, lod?, maxDist? } }  (build darf auch async sein)
//   object3d    in Weltkoordinaten. Schatten: wo castShadow/receiveShadow nicht gesetzt ist, setzt der Lader sie (nicht bei Glas und glow).
//   colliders   fertige Körper (von world.addCollider) oder nur die Beschreibungen, die trägt der Lader dann ein.
//   update      läuft nur, solange die Nahfassung zu sehen ist.
//   far         eigene Fern-Fassung (Object3D). Ohne Angabe baut der Lader selbst eine: alles auf ein ~1-m-Raster vereinfacht, ein Zeichenaufruf. lod: false = keine.
//   lodDist     ab hier Fern-Fassung (Standard 900 m, kleine früher), maxDist = ab hier unsichtbar (Standard je nach Höhe).
// Je Mesh in userData: maxDist (m; Kleinteile früher weglassen), far: false (nie in die Fern-Fassung), flood 0..1 (leuchtet nachts in der Fern-Fassung).
// Am Material in userData.flut { r, g, b, y0, y1, top }: Strahlerfarbe (mal Stärke) und Abfall mit der Höhe, ersetzt flood in der Fern-Fassung.
//
// ctx.landmarks: byId[id] -> Eintrag { id, spec, x, z, radius, built, failed, object3d, result }, list, buildNow(id), nearest(x,z), night (gemeinsame Uniform {value}), bericht() (Stand für Tests)
//   whenBuilt(id) -> Promise<Eintrag>, löst IMMER auf und wirft nie: gebaut (e.built), gescheitert (e.failed, e.fehler) oder nach 60 s noch nicht fertig (e.haengt). Unbekannte id: null, sobald alle Dateien da sind.
//   beiSpiel(nah(id), setz(weg)): setz(true), wenn ein Minispiel startet, für das nah() zutrifft; setz(false), sobald es ganz abgebaut ist, auch nach Abbruch, und noch bevor der Spieler wieder laufen darf.
//   verbirg(object3d, ja): Wahrzeichen samt Fern-Fassung ausblenden.
import * as THREE from 'three';
import { fest } from '../gfx/sicht.js';
import { takt } from '../core/takt.js';

const files = import.meta.glob(['./*.js', '!./index.js', '!./lib-*.js']);
const v = new THREE.Vector3(), w = new THREE.Vector3(), box = new THREE.Box3();
let farMat = null;
const ENG = 10000, AUS = 60000, IMPORT = 45000; // ms: ab hier bauen die anderen weiter / gibt whenBuilt auf / gilt eine Datei als nicht geladen (kommt sie doch noch, wird sie angemeldet)
const warte = (ms) => new Promise((r) => setTimeout(r, ms));

export default {
  id: 'landmarks',
  list: [], byId: {}, night: { value: 0 }, ladefehler: {},

  init(ctx) {
    this.ctx = ctx; this.queue = []; this.lodQueue = []; this.busy = null; this.wachen = []; this.gesucht = []; this.versteckt = new Set(); this.offen = new Set();
    const only = ctx.query.get('landmark')?.split(','); // ?landmark=schlosskirche: nur dieses bauen (Test)
    const jobs = Object.entries(files).map(([path, load]) => {
      const file = path.slice(2, -3); if (only && !only.includes(file)) return null; this.offen.add(file);
      const job = this._hole(file, load).then((m) => { let n = 0; for (const s of [m?.default].flat()) if (s?.build) try { this._add(s, file); n++; } catch (e) { console.error(`[wahrzeichen] ${file}`, e); } if (!n) console.warn(`[wahrzeichen] ${file} enthält kein Wahrzeichen`); delete this.ladefehler[file]; })
        .catch((e) => { this.ladefehler[file] = String(e?.message ?? e); console.error(`[wahrzeichen] ${file} lädt nicht`, e); }).finally(() => this.offen.delete(file));
      return Promise.race([job, warte(IMPORT).then(() => { if (this.offen.has(file)) { this.ladefehler[file] = 'noch nicht da'; console.warn(`[wahrzeichen] ${file} ist nach ${IMPORT / 1000} s noch nicht geladen`); } })]);
    });
    this.loaded = Promise.all(jobs);
    const zurueck = () => this._zurueck(); ctx.bus?.on?.('minigame:start', (e) => { for (const w of this.wachen) this._weg(w, e?.id); }); ctx.bus?.on?.('player:teleport', zurueck);
  },
  /** Datei holen; bricht der Abruf ab (nicht bei Fehlern im Code), bis zu zwei neue Versuche. Ein gescheiterter Abruf bleibt beim Browser hängen, darum unter neuer Adresse. */
  async _hole(file, load) {
    for (let n = 1; ; n++) try { return await load(); } catch (e) {
      if (n > 2 || e instanceof SyntaxError || !/fetch|import|load/i.test(e?.message ?? '')) throw e; await warte(600 * n); console.warn(`[wahrzeichen] ${file}, Versuch ${n + 1}:`, e.message);
      const u = /https?:\S+/.exec(e.message)?.[0]; if (u) try { return await import(/* @vite-ignore */ u + (u.includes('?') ? '&' : '?') + 'neu=' + n); } catch { /* dann noch einmal auf dem gewohnten Weg */ }
    }
  },
  _add(spec, file) {
    const z = (q, s) => Number.isFinite(q) ? q : s, e = { id: spec.id ?? file, spec, file, x: z(spec.x, 0), z: z(spec.z, 0), radius: z(spec.radius, 30), built: false, object3d: null, far: null, result: null, state: -1, warten: [] };
    if (this.byId[e.id]) console.warn('[wahrzeichen] doppelte id', e.id);
    this.byId[e.id] = e; this.list.push(e); this.queue.push(e); for (const [id, da] of this.gesucht) if (id === e.id) da(); return e;
  },
  /** Promise auf den Eintrag (zieht den Bau vor). Löst immer auf, siehe oben */
  async whenBuilt(id) {
    if (!this.byId[id]) await Promise.race([this.loaded, new Promise((r) => this.gesucht.push([id, r]))]); const e = this.byId[id]; if (!e) { console.warn('[wahrzeichen] unbekannt:', id); return null; }
    if (e.built || e.failed || e.haengt) return e; e.prio = true; setTimeout(() => this.buildNow(id), 2500); // falls gerade keine Bilder laufen
    return new Promise((r) => { e.warten.push(r); });
  },
  buildNow(id) { const e = this.byId[id]; if (e && !e.started) this._build(e); return e; },
  nearest(x, z, max = 1e9) { let b = null, m = max; for (const e of this.list) { const d = Math.hypot(e.x - x, e.z - z) - e.radius; if (d < m) { m = d; b = e; } } return b; },
  /** Kurzfassung für Tests und Fehlersuche */
  bericht() { const n = (f) => this.list.filter(f).map((e) => e.id); return { angemeldet: this.list.length, gebaut: n((e) => e.built).length, offen: n((e) => !e.built && !e.failed), gescheitert: n((e) => e.failed), dateien: [...this.offen], ladefehler: { ...this.ladefehler }, baut: this.busy?.id ?? null }; },

  /** Beim Start: gibt es in unmittelbarer Nähe noch etwas zu bauen? */
  nahOffen() { const p = this.ctx.player?.pos, c = this.ctx.camera.position; return !!this.busy && this._dist(this.busy) < 120 || this.queue.some((e) => Math.min(p ? Math.hypot(e.x - p.x, e.z - p.z) : 1e9, Math.hypot(e.x - c.x, e.z - c.z)) - e.radius < 120); },

  _melde(e) { for (const f of e.warten.splice(0)) f(e); },
  _build(e) {
    e.started = true; const i = this.queue.indexOf(e); if (i >= 0) this.queue.splice(i, 1);
    const a = performance.now(), fail = (err) => { console.error(`[wahrzeichen] ${e.id}`, err); if (e.built) return; e.failed = true; e.fehler = err; if (e.object3d) this.ctx.scene.remove(e.object3d); this._melde(e); };
    try {
      const r = e.spec.build(this.ctx); if (!r?.then) return this._done(e, r, a);
      // Ein Bau, der wartet (Modell, Textur), hält die anderen höchstens ENG ms auf; wer nah oder gewünscht ist, baut ohnehin daneben
      this.busy = e; const frei = () => { if (this.busy === e) this.busy = null; };
      const t1 = setTimeout(() => { console.warn(`[wahrzeichen] ${e.id} baut seit ${ENG / 1000} s, die anderen machen weiter`); frei(); }, ENG), t2 = setTimeout(() => { e.haengt = true; console.warn(`[wahrzeichen] ${e.id} ist nach ${AUS / 1000} s nicht fertig`); this._melde(e); }, AUS);
      r.then((q) => this._done(e, q, a)).catch(fail).finally(() => { clearTimeout(t1); clearTimeout(t2); e.haengt = false; frei(); });
    } catch (err) { fail(err); }
  },
  _done(e, r, a) {
    if (r?.isObject3D) r = { object3d: r }; if (!r?.object3d) throw new Error('build() liefert kein object3d');
    const o = r.object3d; e.result = r; e.object3d = o; o.name ||= e.id; let n = 0, calls = 0;
    o.traverse((m) => { if (!m.isMesh) return; const M = Array.isArray(m.material) ? m.material[0] : m.material, solid = !(M.transparent || M.emissiveIntensity > 0 && M.emissive?.getHex?.() > 0x808080); if (!m.castShadow && !m.receiveShadow && !m.userData.noShadow) { m.castShadow = solid; m.receiveShadow = solid; } const g = m.geometry; n += (g.index?.count ?? g.attributes.position?.count ?? 0) / 3 * (m.isInstancedMesh ? m.count : 1); calls += Array.isArray(m.material) ? g.groups.length : 1; if (m.userData.maxDist) (e.small ??= []).push(m); });
    for (const c of r.colliders ?? []) if (c && !c.cells) this.ctx.world.addCollider(c);
    this.ctx.scene.add(o); o.updateMatrixWorld(true); fest(o); this.ctx.sicht?.neu(); if (r.update) { e.starr = []; o.traverse((m) => { if (m.isMesh && m.castShadow && !m.isSkinnedMesh) e.starr.push({ m, w: m.matrixWorld.clone(), n: m.instanceMatrix?.version }); }); } box.setFromObject(o); e.top = box.max.y; e.size = box.getSize(new THREE.Vector3());
    const big = Math.max(e.size.y, e.size.x * .5, e.size.z * .5);
    e.lodDist = r.lodDist ?? Math.min(900, Math.max(180, big * 22)); e.maxDist = r.maxDist ?? Math.max(900, big * 260);
    if (r.far) { e.far = r.far; e.far.visible = false; this.ctx.scene.add(e.far); } else if (r.lod !== false && n > 400) this.lodQueue.push(e);
    e.tris = Math.round(n); e.calls = calls; e.built = true; e.ms = Math.round(performance.now() - a); this._show(e);
    this._melde(e); this.ctx.bus.emit('landmark:built', { id: e.id });
  },

  // --- Minispiele, die ihre eigene Fassung desselben Ortes mitbringen ---
  beiSpiel(nah, setz) { const w = { nah, setz, weg: false }; this.wachen.push(w); const a = this.ctx.minigames?.active; if (a) this._weg(w, a.spec?.id); },
  _weg(w, id) { try { if (!w.weg && id != null && w.nah(id)) { w.weg = true; w.setz(true); } } catch (e) { console.error('[wahrzeichen] Kulisse', e); } },
  _zurueck() { if (!this.ctx.minigames?.active) for (const w of this.wachen) if (w.weg) { w.weg = false; try { w.setz(false); } catch (e) { console.error('[wahrzeichen] Kulisse', e); } } },
  verbirg(o, ja) { if (ja) this.versteckt.add(o); else this.versteckt.delete(o); o.visible = !ja; const e = this.list.find((q) => q.object3d === o); if (e?.built) this._show(e); },

  /** Abstand Kamera-Wahrzeichen (m, ohne Radius) */
  _dist(e) { const c = this.ctx.camera.position; return Math.max(0, Math.hypot(e.x - c.x, e.z - c.z) - e.radius); },
  /** state: 0 nah, 1 Fern-Fassung, 2 zu weit weg, 3 von einem Minispiel verdrängt */
  _show(e) {
    const d = e.d = this._dist(e), k = e.state === 0 ? 1.04 : 1, s = this.versteckt.has(e.object3d) ? 3 : d > e.maxDist * (e.state === 2 ? 1 : 1.03) ? 2 : e.far && d > e.lodDist * k ? 1 : 0;
    if (s !== e.state || s === 3) { e.state = s; e.object3d.visible = s === 0; if (e.far) e.far.visible = s === 1; }
    if (s === 0 && e.small) for (const m of e.small) m.visible = d < m.userData.maxDist;
  },
  /** Fern-Fassung in Scheiben bauen, höchstens ms lang; was gerade nur wegen der Entfernung oder eines Minispiels unsichtbar ist, gehört trotzdem hinein */
  _fern(ms) {
    const t0 = performance.now(); let j = this.fernJob;
    try {
      if (!j) { const e = this.lodQueue.shift(), o = e.object3d, v0 = o.visible; j = this.fernJob = { e, ms: 0, it: vereinfacht(o, this.night) }; o.visible = true; for (const m of e.small ?? []) m.visible = true; try { j.it.next(); } finally { o.visible = v0; e.state = -1; this._show(e); } } // der erste Schritt sammelt nur ein, was zu sehen ist
      let r; do r = j.it.next(); while (!r.done && performance.now() - t0 < ms); j.ms += performance.now() - t0; if (!r.done) return;
      const e = j.e; this.fernJob = null; if (e.far = r.value) { e.far.visible = false; this.ctx.scene.add(e.far); } e.state = -1; e.fernMs = Math.round(j.ms); this._show(e);
    } catch (err) { this.fernJob = null; console.warn(`[wahrzeichen] Fern-Fassung ${j?.e.id}`, err); }
  },

  frame() {
    const { ctx } = this, p = ctx.player?.pos, c = ctx.camera.position; this.night.value = ctx.sky?.night ?? 0; this._zurueck();
    // Bauen: Gewünschtes und das Nächste zuerst. Vor dem Start und in unmittelbarer Nähe sofort, sonst in Ruhepausen, weit Entferntes nicht während schneller Fahrt.
    let b = null, m = Infinity; for (const e of this.queue) { const d = e.prio ? -1e6 : Math.min(p ? Math.hypot(e.x - p.x, e.z - p.z) : 1e9, Math.hypot(e.x - c.x, e.z - c.z)) - e.radius; if (!b || d < m) { m = d; b = e; } }
    if (!ctx.booted && m >= 120) b = null; // hinter dem Ladebild nur, was gleich zu sehen ist; darauf wartet der Start (nahOffen)
    if (b && (!this.busy || m < 120)) {
      // Im Ladebild und im Menü ohne Pause hintereinander (höchstens 12 ms je Bild, mindestens eins): Beim Losfahren steht alles, und nichts ruckelt mehr
      if (m < 120 || takt.frei(ctx) || ctx.query.has('test')) { const t0 = performance.now(); this._build(b); while (!this.busy && this.queue.length && takt.frei(ctx) && performance.now() - t0 < 12) this._build(this.queue[0]); takt.nimm(ctx, performance.now() - t0); }
      else if (!this.idle && (m < 1500 || !(Math.abs(ctx.player?.vehicle?.speed ?? 0) > 3))) { this.idle = true; const go = () => { this.idle = false; if (!b.started && !this.busy) this._build(b); }; window.requestIdleCallback ? requestIdleCallback(go, { timeout: 900 }) : setTimeout(go, 60); }
    }
    if (this.lodQueue.length || this.fernJob) { const ms = takt.zeit(ctx, 'wahrzeichen', takt.frei(ctx) ? 10 : 2), t0 = performance.now(); if (ms) { this._fern(ms); takt.nimm(ctx, performance.now() - t0); } }
    if (ctx.time.frame % 6 === 0) for (const e of this.list) if (e.built) this._show(e);
    // was sich an einem Wahrzeichen dreht oder bewegt, wirft seinen Schatten wieder in jedem Bild (gfx/sicht.js)
    if (ctx.time.frame % 20 === 9) for (const e of this.list) if (e.starr?.length && e.state === 0 && e.d < 160) e.starr = e.starr.filter(({ m, w, n }) => { if (w.equals(m.matrixWorld) && n === m.instanceMatrix?.version) return true; m.layers.disable(5); return false; });
  },
  update(dt, ctx) { for (const e of this.list) if (e.built && e.state === 0 && e.result.update) try { e.result.update(dt, ctx, e.d ?? 0); } catch (err) { if ((e.err = (e.err ?? 0) + 1) < 3) console.error(`[wahrzeichen] ${e.id}.update`, err); if (e.err > 100) e.result.update = null; } },
};

// --- Fern-Fassung: Eckpunkte auf ein Raster ziehen, entartete und doppelte Dreiecke fallen weg, Farbe je Ecke aus Material und Textur ---
const maps = new WeakMap();
/** 64 x 64 verkleinerte Fassung einer Textur (linear), null wenn nicht lesbar */
function klein(tex) {
  if (maps.has(tex)) return maps.get(tex); let r = null; const img = tex.image, N = 64;
  try { if (img && (img.width || img.videoWidth)) { const k = new OffscreenCanvas(N, N), g = k.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, N, N); const d = g.getImageData(0, 0, N, N).data, c = new THREE.Color(); r = new Float32Array(N * N * 3); for (let i = 0; i < N * N; i++) { c.setRGB(d[i * 4] / 255, d[i * 4 + 1] / 255, d[i * 4 + 2] / 255, tex.colorSpace || THREE.NoColorSpace); r[i * 3] = c.r; r[i * 3 + 1] = c.g; r[i * 3 + 2] = c.b; } } } catch { /* fremde oder komprimierte Textur */ }
  maps.set(tex, r); return r;
}
const fl = (q) => Math.min(63, Math.floor((q - Math.floor(q)) * 64));
/** Farbe der Textur in der Mitte des Dreiecks (gekachelte Karten: Mittel aus drei Stellen) */
function texFarbe(out, tex, UV, a, b, c) {
  const k = klein(tex); if (!k) return; if (!UV) { let r = 0, g = 0, e = 0; for (let i = 0; i < k.length; i += 3) { r += k[i]; g += k[i + 1]; e += k[i + 2]; } const n = k.length / 3; out.r *= r / n; out.g *= g / n; out.b *= e / n; return; }
  let r = 0, g = 0, e = 0; const A = [a, b, c]; for (let i = 0; i < 4; i++) { const w = i < 3 ? [.17, .17, .17].fill(.66, i, i + 1) : [1 / 3, 1 / 3, 1 / 3]; let u = 0, t = 0; for (let j = 0; j < 3; j++) { u += UV.getX(A[j]) * w[j]; t += UV.getY(A[j]) * w[j]; } u = u * tex.repeat.x + tex.offset.x; t = t * tex.repeat.y + tex.offset.y; const o = ((tex.flipY ? 63 - fl(t) : fl(t)) * 64 + fl(u)) * 3; r += k[o]; g += k[o + 1]; e += k[o + 2]; }
  out.r *= r / 4; out.g *= g / 4; out.b *= e / 4;
}
export function simplify(root, night, cell = 0) { const it = vereinfacht(root, night, cell); let r; do r = it.next(); while (!r.done); return r.value; }
const DR = 208000, DH = DR / 2; // drei Rasterzahlen (je ±104 000) oder drei Eckennummern passen als eine genaue Zahl zusammen (208 000³ < 2^53)
/** dasselbe in Scheiben von je rund einer halben Millisekunde. Schritt 1 sammelt nur die sichtbaren Netze ein */
export function* vereinfacht(root, night, cell = 0) {
  root.updateMatrixWorld(true); if (!cell) { box.setFromObject(root).getSize(v); cell = Math.min(1.3, Math.max(.35, Math.max(v.x, v.y, v.z) / 90)); }
  const pos = [], col = [], glow = [], seen = new Set(), seen2 = new Set(), M = new THREE.Matrix4(), q = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], K = [0, 0, 0], c = new THREE.Color(), vc = new THREE.Color(), nr = new Map(), sums = [], meshes = []; let takte = 0;
  root.traverseVisible((m) => { if (m.isMesh && m.userData.far !== false && !(m.userData.maxDist < 400)) meshes.push(m); });
  if (!meshes.length) return null; yield;
  for (const m of meshes) { for (const mt of [m.material].flat()) if (mt?.map && !maps.has(mt.map)) { klein(mt.map); yield; }
    const mats = [m.material].flat(), g = m.geometry, P = g.attributes.position, C = g.attributes.color, I = g.index, n = I ? I.count : P.count, fl = m.userData.flood ?? 0;
    const groups = Array.isArray(m.material) && g.groups.length ? g.groups : [{ start: 0, count: n, materialIndex: 0 }];
    for (let k = 0, N = m.isInstancedMesh ? m.count : 1; k < N; k++) {
      M.copy(m.matrixWorld); if (m.isInstancedMesh) { const L = new THREE.Matrix4(); m.getMatrixAt(k, L); M.multiply(L); }
      for (const G of groups) { const mt = mats[G.materialIndex] ?? mats[0]; if (!mt || mt.transparent && mt.opacity < .3) continue; c.copy(mt.color ?? vc.set(1, 1, 1)); const dbl = mt.side === THREE.DoubleSide, lit = Math.max(fl, 0), F = mt.userData?.flut;
        for (let i = G.start; i < Math.min(n, G.start + G.count); i += 3) { if (++takte % 400 === 0) yield;
          for (let j = 0; j < 3; j++) { const a = I ? I.getX(i + j) : i + j; q[j].fromBufferAttribute(P, a).applyMatrix4(M); const s = ((Math.round(q[j].x / cell) + DH) * DR + Math.round(q[j].y / cell) + DH) * DR + Math.round(q[j].z / cell) + DH; let k = nr.get(s); if (k === undefined) { nr.set(s, k = nr.size); sums.push(0, 0, 0, 0); } K[j] = k; k *= 4; sums[k] += q[j].x; sums[k + 1] += q[j].y; sums[k + 2] += q[j].z; sums[k + 3]++; }
          const [k0, k1, k2] = K; if (k0 === k1 || k1 === k2 || k0 === k2) continue;
          const lo = Math.min(k0, k1, k2), hi = Math.max(k0, k1, k2), id = (lo * DR + k0 + k1 + k2 - lo - hi) * DR + hi, flip = seen.has(id); if (flip && !dbl) { if (seen2.has(id)) continue; seen2.add(id); } else if (flip) continue; seen.add(id);
          const a = I ? I.getX(i) : i; vc.copy(c); if (mt.map) texFarbe(vc, mt.map, g.attributes.uv, a, I ? I.getX(i + 1) : i + 1, I ? I.getX(i + 2) : i + 2); if (C && mt.vertexColors) { vc.r *= C.getX(a); vc.g *= C.getY(a); vc.b *= C.getZ(a); }
          const up = F ? Math.max(0, w.copy(q[1]).sub(q[0]).cross(v.copy(q[2]).sub(q[0])).normalize().y) : 0;
          for (let j = 0; j < 3; j++) { pos.push(K[j]); col.push(vc.r, vc.g, vc.b); if (F) { const h = Math.min(1, Math.max(0, (q[j].y - F.y0) / (F.y1 - F.y0))), t = (1 + (F.top - 1) * h) * (1 - .7 * up); glow.push(F.r * t, F.g * t, F.b * t); } else glow.push(lit, lit * .82, lit * .55); }
        } }
    }
  }
  yield; const N3 = pos.length, out = new Float32Array(N3 * 3), nor = new Float32Array(N3 * 3), F = new Float32Array(N3 * 3), L = new Float32Array(N3 * 3);
  for (let i = 0; i < N3; i += 3) { // je Dreieck: gemittelte Ecken und die Flächennormale
    for (let j = 0; j < 3; j++) { const e = pos[i + j] * 4, n = sums[e + 3], o = (i + j) * 3; out[o] = sums[e] / n; out[o + 1] = sums[e + 1] / n; out[o + 2] = sums[e + 2] / n; for (let k = 0; k < 3; k++) { F[o + k] = col[o + k]; L[o + k] = glow[o + k]; } }
    const o = i * 3, ax = out[o + 6] - out[o + 3], ay = out[o + 7] - out[o + 4], az = out[o + 8] - out[o + 5], bx = out[o] - out[o + 3], by = out[o + 1] - out[o + 4], bz = out[o + 2] - out[o + 5]; let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= l; ny /= l; nz /= l;
    for (let j = 0; j < 9; j += 3) { nor[o + j] = nx; nor[o + j + 1] = ny; nor[o + j + 2] = nz; } if (i % 9000 === 0) yield;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(out, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(F, 3)); g.setAttribute('glow', new THREE.BufferAttribute(L, 3)); yield; g.computeBoundingSphere();
  if (!farMat) { farMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92 }); farMat.onBeforeCompile = (s) => { s.uniforms.uNight = night; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 glow; varying vec3 vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight; varying vec3 vGlow;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vGlow * uNight;'); }; }
  const mesh = new THREE.Mesh(g, farMat); mesh.name = root.name + ':fern'; mesh.matrixAutoUpdate = false; mesh.castShadow = false; mesh.receiveShadow = false; return mesh;
}
