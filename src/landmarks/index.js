// Lader für alle Wahrzeichen dieses Ordners (außer index.js und lib-*.js).
//
// Ein Wahrzeichen: export default { id, x, z, radius, build(ctx) -> { object3d, colliders?, update?(dt, ctx, abstand), far?, lod?, maxDist? } }  
//   build       am besten ein Generator (*build(ctx), siehe lib-stueck.js): yield heißt „hier darf das Bild weiterlaufen", yield <Versprechen> wartet auf Daten. Stücke möglichst unter 3 ms.
//               Unterwegs baut der Lader nur im Rahmen des Zeitkontos (core/takt.js). Eine gewöhnliche oder async-Funktion geht auch, läuft aber in einem Stück und ruckelt dann.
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
const AUS = 60000, IMPORT = 45000; // ms: ab hier gibt whenBuilt auf, wenn ein Bau auf Daten wartet / gilt eine Datei als nicht geladen (kommt sie doch noch, wird sie angemeldet)
const LOS = { x: -2, z: 14 }, NAH = 150; // Startplatz auf dem Markt (ui/menu.js, ORTE); so weit darum herum (m) steht beim Öffnen des Ladebilds alles
const warte = (ms) => new Promise((r) => setTimeout(r, ms));

export default {
  id: 'landmarks',
  list: [], byId: {}, night: { value: 0 }, ladefehler: {},

  init(ctx) {
    this.ctx = ctx; this.queue = []; this.lodQueue = []; this.jobs = []; this.dran = null; this.wachen = []; this.gesucht = []; this.versteckt = new Set(); this.offen = new Set();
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
  /** sofort und in einem Zug bauen (wartet der Bau auf Daten, gleich danach) */
  buildNow(id) { const e = this.byId[id]; if (!e) return e; if (!e.started) this._build(e); const j = this.jobs.find((q) => q.e === e); if (j) { j.sofort = true; this._weiter(j, Infinity); } return e; },
  nearest(x, z, max = 1e9) { let b = null, m = max; for (const e of this.list) { const d = Math.hypot(e.x - x, e.z - z) - e.radius; if (d < m) { m = d; b = e; } } return b; },
  /** Kurzfassung für Tests und Fehlersuche */
  bericht() { const n = (f) => this.list.filter(f).map((e) => e.id); return { angemeldet: this.list.length, gebaut: n((e) => e.built).length, offen: n((e) => !e.built && !e.failed), gescheitert: n((e) => e.failed), dateien: [...this.offen], ladefehler: { ...this.ladefehler }, baut: this.dran?.e.id ?? this.jobs[0]?.e.id ?? null }; },

  /** Beim Start: gibt es in der Nähe noch etwas zu bauen? Solange Dateien unterwegs sind, weiß das niemand. Wie lange das Ladebild darauf wartet, entscheidet main.js */
  nahOffen() { return this.offen.size > 0 || [...this.queue, ...this.jobs.map((j) => j.e)].some((e) => this._nahe(e) < NAH); },
  /** Zahl, die sich ändert, solange es vorangeht (main.js) */
  get voran() { let n = this.list.length * 1e6 - this.queue.length * 1e4; for (const j of this.jobs) n += j.ms; return n; },
  /** Abstand (m, ohne Radius) zu Spieler oder Kamera; vor dem Losfahren zählt auch der Ort, an dem es gleich losgeht (Startplatz oder letzter Stand), damit dort beim ersten Gasgeben nichts mehr gebaut wird */
  _nahe(e) {
    const { ctx } = this, p = ctx.player?.pos, c = ctx.camera.position; let m = Math.hypot(e.x - c.x, e.z - c.z); if (p && p.x === p.x) m = Math.min(m, Math.hypot(e.x - p.x, e.z - p.z));
    if (takt.frei(ctx)) { const s = ctx.save?.get?.('stand'); for (const q of [LOS, s]) if (Number.isFinite(q?.x) && Number.isFinite(q.z)) m = Math.min(m, Math.hypot(e.x - q.x, e.z - q.z)); } return m - e.radius;
  },

  _melde(e) { for (const f of e.warten.splice(0)) f(e); },
  /** Bau beginnen; das erste Stück läuft beim nächsten _weiter() */
  _build(e) { e.started = true; const i = this.queue.indexOf(e); if (i >= 0) this.queue.splice(i, 1); const j = { e, ms: 0, it: this._ablauf(e), wartet: false }; this.jobs.push(j); return j; },
  *_ablauf(e) { let r = e.spec.build(this.ctx); r = typeof r?.next === 'function' ? yield* r : r?.then ? yield r : r; yield; yield* this._done(e, r); },
  /** an einem Bau weiterarbeiten: mindestens ein Stück, dann bis ms verbraucht sind, er auf Daten wartet oder fertig ist */
  _weiter(j, ms) {
    const t0 = performance.now(), ende = () => { this.jobs.splice(this.jobs.indexOf(j), 1); if (this.dran === j) this.dran = null; };
    try {
      while (!j.wartet) {
        const f = j.fehler, w = j.wert; j.fehler = j.wert = undefined; const r = f ? j.it.throw(f) : j.it.next(w); if (r.done) { ende(); break; }
        if (typeof r.value?.then === 'function') { // auf Daten warten hält die anderen nicht auf
          j.wartet = true; const e = j.e, uhr = setTimeout(() => { e.haengt = true; console.warn(`[wahrzeichen] ${e.id} wartet seit ${AUS / 1000} s auf Daten`); this._melde(e); }, AUS);
          Promise.resolve(r.value).then((q) => { j.wert = q; }, (q) => { j.fehler = q ?? new Error('Daten fehlen'); }).then(() => { clearTimeout(uhr); e.haengt = false; j.wartet = false; if (j.sofort) this._weiter(j, Infinity); });
        } else if (performance.now() - t0 >= ms) break;
      }
    } catch (err) { ende(); const e = j.e; console.error(`[wahrzeichen] ${e.id}`, err); if (!e.built) { e.failed = true; e.fehler = err; if (e.object3d) this.ctx.scene.remove(e.object3d); this._melde(e); } }
    j.ms += performance.now() - t0; j.e.ms = Math.round(j.ms);
  },
  /** Fertiges einhängen, auch das in Stücken */
  *_done(e, r) {
    if (r?.isObject3D) r = { object3d: r }; if (!r?.object3d) throw new Error('build() liefert kein object3d');
    const o = r.object3d; e.result = r; e.object3d = o; o.name ||= e.id; let n = 0, calls = 0;
    o.traverse((m) => { if (!m.isMesh) return; const M = Array.isArray(m.material) ? m.material[0] : m.material, solid = !(M.transparent || M.emissiveIntensity > 0 && M.emissive?.getHex?.() > 0x808080); if (!m.castShadow && !m.receiveShadow && !m.userData.noShadow) { m.castShadow = solid; m.receiveShadow = solid; } const g = m.geometry; n += (g.index?.count ?? g.attributes.position?.count ?? 0) / 3 * (m.isInstancedMesh ? m.count : 1); calls += Array.isArray(m.material) ? g.groups.length : 1; if (m.userData.maxDist) (e.small ??= []).push(m); }); yield;
    let k = 0; for (const c of r.colliders ?? []) if (c && !c.cells) { this.ctx.world.addCollider(c); if (++k % 40 === 0) yield; } yield;
    o.updateMatrixWorld(true); for (const q of [o, r.far]) if (q) { const N = []; q.traverse((m) => { if (m.isMesh) N.push(m.geometry); }); for (const g of N) { if (!g.boundingBox) { g.computeBoundingBox(); yield; } if (!g.boundingSphere) { g.computeBoundingSphere(); yield; } } }
    this.ctx.programme?.ding(o, (da) => { if (da) this.ctx.sicht?.neu(); if (e.built) this._show(e); }); this.ctx.scene.add(o); o.updateMatrixWorld(true); fest(o); this.ctx.sicht?.neu(); if (r.update) { e.starr = []; o.traverse((m) => { if (m.isMesh && m.castShadow && !m.isSkinnedMesh) e.starr.push({ m, w: m.matrixWorld.clone(), n: m.instanceMatrix?.version }); }); } box.setFromObject(o); e.top = box.max.y; e.size = box.getSize(new THREE.Vector3());
    const big = Math.max(e.size.y, e.size.x * .5, e.size.z * .5);
    e.lodDist = r.lodDist ?? Math.min(900, Math.max(180, big * 22)); e.maxDist = r.maxDist ?? Math.max(900, big * 260);
    if (r.far) { e.far = r.far; e.far.visible = false; this.ctx.programme?.ding(e.far); this.ctx.scene.add(e.far); } else if (r.lod !== false && n > 400) this.lodQueue.push(e);
    e.tris = Math.round(n); e.calls = calls; e.built = true; this._show(e);
    this._melde(e); yield; this.ctx.bus.emit('landmark:built', { id: e.id });
  },

  // --- Minispiele, die ihre eigene Fassung desselben Ortes mitbringen ---
  beiSpiel(nah, setz) { const w = { nah, setz, weg: false }; this.wachen.push(w); const a = this.ctx.minigames?.active; if (a) this._weg(w, a.spec?.id); },
  _weg(w, id) { try { if (!w.weg && id != null && w.nah(id)) { w.weg = true; w.setz(true); } } catch (e) { console.error('[wahrzeichen] Kulisse', e); } },
  _zurueck() { if (!this.ctx.minigames?.active) for (const w of this.wachen) if (w.weg) { w.weg = false; try { w.setz(false); } catch (e) { console.error('[wahrzeichen] Kulisse', e); } } },
  verbirg(o, ja) { if (ja) this.versteckt.add(o); else this.versteckt.delete(o); o.visible = !ja; const e = this.list.find((q) => q.object3d === o); if (e?.built) this._show(e); },

  /** Abstand Kamera-Wahrzeichen (m, ohne Radius) */
  _dist(e) { const c = this.ctx.camera.position; return Math.max(0, Math.hypot(e.x - c.x, e.z - c.z) - e.radius); },
  /** state: 0 nah, 1 Fern-Fassung, 2 zu weit weg, 3 von einem Minispiel verdrängt. Sind die Grafikprogramme der Nahfassung noch nicht alle fertig, steht solange die Fern-Fassung da (gibt es noch keine, zeichnet gfx/programme.js gar nichts davon). Umgekehrt bleibt die Nahfassung, bis die ferne fertig ist */
  _show(e) {
    const P = this.ctx.programme, d = e.d = this._dist(e), k = e.state === 0 ? 1.04 : 1, s = this.versteckt.has(e.object3d) ? 3 : d > e.maxDist * (e.state === 2 ? 1 : 1.03) ? 2 : e.far && (d > e.lodDist * k && (e.state !== 0 || P.steht(e.far)) || (e.state === 1 ? !P.steht(e.object3d) : P.halb(e.object3d))) ? 1 : 0;
    if (s !== e.state || s === 3) { e.state = s; e.object3d.visible = s === 0; if (e.far) e.far.visible = s === 1; }
    if (s === 0 && e.small) for (const m of e.small) m.visible = d < m.userData.maxDist;
  },
  /** Fern-Fassung in Scheiben bauen, höchstens ms lang; was gerade nur wegen der Entfernung oder eines Minispiels unsichtbar ist, gehört trotzdem hinein */
  _fern(ms) {
    const t0 = performance.now(); let j = this.fernJob;
    try {
      if (!j) { const e = this.lodQueue.shift(), o = e.object3d, v0 = o.visible; j = this.fernJob = { e, ms: 0, it: vereinfacht(o, this.night) }; o.visible = true; for (const m of e.small ?? []) m.visible = true; try { j.it.next(); } finally { o.visible = v0; e.state = -1; this._show(e); } } // der erste Schritt sammelt nur ein, was zu sehen ist
      if (j.wartet) return; let r; do { r = j.it.next(j.wert); j.wert = r.value === 'klein'; if (typeof r.value?.then === 'function' && !r.done) { j.wartet = true; r.value.then(() => { j.wartet = false; }); break; } } while (!r.done && performance.now() - t0 < ms); j.ms += performance.now() - t0; if (!r.done) return;
      const e = j.e; this.fernJob = null; if (e.far = r.value) { e.far.visible = false; this.ctx.programme?.ding(e.far); this.ctx.scene.add(e.far); } e.state = -1; e.fernMs = Math.round(j.ms); this._show(e);
    } catch (err) { this.fernJob = null; console.warn(`[wahrzeichen] Fern-Fassung ${j?.e.id}`, err); }
  },

  /** Bauen: Gewünschtes und das Nächste zuerst, einer nach dem anderen, unterwegs in Scheiben. Weit Entferntes fängt nicht während schneller Fahrt an. */
  _baue() {
    const { ctx } = this, fern = (e) => e.prio ? -1e6 : this._nahe(e), naechster = (L, f) => { let b = null, m = Infinity; for (const q of L) { const d = fern(f(q)); if (d < m) { m = d; b = q; } } return { b, m }; };
    const frei = takt.frei(ctx), test = ctx.query.has('test'), t0 = performance.now(); let zeit = 0;
    for (let k = 0; k < 50; k++) {
      const q = naechster(this.queue, (e) => e); let { b: j, m } = naechster(this.jobs.filter((g) => !g.wartet), (g) => g.e); if (this.dran && !this.dran.wartet && m >= 120) { j = this.dran; m = fern(j.e); } // Angefangenes erst fertig, außer etwas anderes ist nah
      if (q.b && (!j ? this.jobs.length < 4 : q.m < 120 && m >= 120)) { if (!ctx.booted && q.m >= NAH || !frei && !test && q.m >= 1500 && Math.abs(ctx.player?.vehicle?.speed ?? 0) > 3) { if (!j) break; } else { m = q.m; j = this._build(q.b); } } // hinter dem Ladebild nur, was gleich zu sehen ist; darauf wartet der Start (nahOffen)
      if (!j) break; this.dran = j;
      // hinter dem Ladebild lange Scheiben, im Menü kurze, unterwegs nach dem Zeitkonto; wer nach einem Ortswechsel mittendrin steht oder darauf wartet, bekommt es sofort ganz
      if (!k) zeit = !ctx.booted ? 60 : frei && !test ? takt.zeit(ctx, 'wahrzeichen-bau', 5) : test || j.e.prio || m < 0 && takt.eil > 0 ? Infinity : m < 120 && takt.eil > 0 ? 12 : takt.zeit(ctx, 'wahrzeichen-bau', m < 120 ? 6 : 2.5) || (m < 120 ? 1 : 0); if (!zeit) break; if (m < 0) zeit = Math.max(zeit, 6); // schon mittendrin: rasch fertig werden, aber ohne Ruck
      this._weiter(j, zeit - (performance.now() - t0)); if (zeit === Infinity || performance.now() - t0 >= zeit) break;
    }
    takt.nimm(ctx, performance.now() - t0);
  },

  frame() {
    const { ctx } = this; this.night.value = ctx.sky?.night ?? 0; this._zurueck();
    if (this.queue.length || this.jobs.length) this._baue();
    if (this.lodQueue.length || this.fernJob) { const ms = takt.zeit(ctx, 'wahrzeichen', !ctx.booted ? 10 : 2), t0 = performance.now(); if (ms) { this._fern(ms); takt.nimm(ctx, performance.now() - t0); } }
    if (ctx.time.frame % 6 === 0) for (const e of this.list) if (e.built) this._show(e);
    // was sich an einem Wahrzeichen dreht oder bewegt, wirft seinen Schatten wieder in jedem Bild (gfx/sicht.js)
    if (ctx.time.frame % 20 === 9) for (const e of this.list) if (e.starr?.length && e.state === 0 && e.d < 160) e.starr = e.starr.filter(({ m, w, n }) => { if (w.equals(m.matrixWorld) && n === m.instanceMatrix?.version) return true; m.layers.disable(5); return false; });
  },
  update(dt, ctx) { for (const e of this.list) if (e.built && e.state === 0 && e.result.update) try { e.result.update(dt, ctx, e.d ?? 0); } catch (err) { if ((e.err = (e.err ?? 0) + 1) < 3) console.error(`[wahrzeichen] ${e.id}.update`, err); if (e.err > 100) e.result.update = null; } },
};

// --- Fern-Fassung: Eckpunkte auf ein Raster ziehen, entartete und doppelte Dreiecke fallen weg, Farbe je Ecke aus Material und Textur ---
const maps = new WeakMap();
const linear = (tex, d) => { const c = new THREE.Color(), n = d.length / 4, r = new Float32Array(n * 3); for (let i = 0; i < n; i++) { c.setRGB(d[i * 4] / 255, d[i * 4 + 1] / 255, d[i * 4 + 2] / 255, tex.colorSpace || THREE.NoColorSpace); r[i * 3] = c.r; r[i * 3 + 1] = c.g; r[i * 3 + 2] = c.b; } return r; };
/** 64 x 64 verkleinerte Fassung einer Textur (linear), null wenn nicht lesbar */
function klein(tex) {
  if (maps.has(tex)) return maps.get(tex); let r = null; const img = tex.image, N = 64;
  if (img?.data?.length === img?.width * img?.height * 4) { const d = new Uint8Array(N * N * 4), { data, width: w, height: h } = img, q = 8; for (let i = 0; i < N * N; i++) for (let k = 0; k < 4; k++) { let t = 0; for (let j = 0; j < q; j++) t += data[(Math.floor(((i / N | 0) + (j * .618) % 1) * h / N) * w + Math.floor((i % N + (j + .5) / q) * w / N)) * 4 + k]; d[i * 4 + k] = t / q; } r = linear(tex, d); maps.set(tex, r); return r; } // Datentextur (Blattkarten der Baummieter): je Feld acht Proben
  try { if (img && (img.width || img.videoWidth)) { const k = new OffscreenCanvas(N, N), g = k.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, N, N); r = linear(tex, g.getImageData(0, 0, N, N).data); } } catch { /* fremde oder komprimierte Textur */ }
  maps.set(tex, r); return r;
}
/** dasselbe im Worker: Promise, danach kennt klein() die Antwort. Am Block wartete der Hauptfaden je Textur 10 bis 30 ms auf die Grafikkarte. null, wenn es keinen Worker gibt */
let leser = null, nr = 0; const post = new Map();
function kleinVorab(tex) {
  const img = tex.image; if (leser === 0 || !(img instanceof HTMLCanvasElement || img instanceof OffscreenCanvas) || !img.width) return null; const aus = () => { leser?.terminate?.(); leser = 0; for (const f of post.values()) f(null); post.clear(); };
  try { if (!leser) { leser = new Worker(new URL('./lib-klein-worker.js', import.meta.url), { type: 'module', name: 'klein' }); leser.onerror = aus; leser.onmessage = ({ data }) => { post.get(data.nr)?.(data.d); post.delete(data.nr); }; } } catch { leser = 0; return null; }
  return createImageBitmap(img).then((bild) => new Promise((ok) => { if (!leser) return ok(null); post.set(++nr, ok); leser.postMessage({ nr, bild }, [bild]); })).then((d) => { if (d && !maps.has(tex)) maps.set(tex, linear(tex, d)); }, () => {});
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
  for (const m of meshes) { for (const mt of [m.material].flat()) if (mt?.map && !maps.has(mt.map)) { const w = yield 'klein'; if (w) { const p = kleinVorab(mt.map); if (p) yield p; } klein(mt.map); yield; }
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
