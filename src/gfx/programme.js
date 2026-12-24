// Grafikprogramme (Shader) ohne Stocken. Übersetzt wird nebenher im Treiber (KHR_parallel_shader_compile), nie mitten im Bild: ein Programm kostet kalt 20 bis 300 ms, so lange stünde sonst das Spiel.
// Was in der Spielszene zum ersten Mal gezeichnet werden soll und noch kein fertiges Programm hat, fehlt für die paar Bilder, bis es fertig ist (auch im Schatten). Eigene Szenen und Vollbild-Durchgänge warten wie immer.
//   ctx.programme.wartend         so viele sichtbare Dinge warten gerade auf ihr Programm
//   ctx.programme.fertig(ms)      Promise: nichts Sichtbares wartet mehr (höchstens ms); braucht laufende Bilder
//   ctx.programme.sichtbar()      beim Start: alles Sichtbare sofort anstoßen
//   ctx.programme.vorrat(wurzel)  alles darunter in Ruhe vorab übersetzen, auch was noch unsichtbar ist; vorrat(wurzel, true) sofort und vor allem anderen (gleich braucht man es)
//   ctx.programme.umkreis(orte, r) alles im Umkreis sofort, auch hinter der Kamera; Zahl dessen, was noch fehlt
//   ctx.programme.ding(o, wenn)   o (Object3D oder Liste von Netzen) gehört zusammen: Es erscheint erst, wenn alle Teile übersetzt sind, nie Fenster ohne Wand. wenn(da) meldet, dass es warten muss (false) und dass es steht (true)
//   ctx.programme.steht(o)        ist ein solches Ding fertig? Fragt an, was fehlt. halb(o): wurde es schon gebraucht und ist noch nicht fertig? (fragt nichts an)
// main.js ruft anfang() am Beginn jedes Bildes auf, vor() und nach() um das Zeichnen. ?ohneprogramme schaltet alles ab (Vergleich).
// Fertige Programme müssen einmal nach ihren Namen gefragt werden (_oeffnen). Die erste Frage wartet, bis die Grafikkarte alles Aufgelaufene abgearbeitet hat (gemessen 5 bis 65 ms), jede weitere gleich danach kostet
// fast nichts. Darum: am Beginn des Bildes, wenn am wenigsten aufgelaufen ist, und in einem Rutsch. In den ersten Sekunden nach dem Losfahren ruht der Vorrat ganz.
// Übersetzt ist noch nicht fertig: Den letzten Teil baut die Grafikkarte erst beim ersten Zeichnen, je Programm 5 bis 50 ms, solange steht ihr Faden (gemessen: 600 ms am Stück beim Losfahren). Darum zeichnet _probe jedes
// Programm einmal in einen Bildpunkt des echten Ziels, hinter dem Ladebild viele auf einmal, unterwegs höchstens PROBE je Bild. Auch Eiliges kommt nur so schnell ins Bild.
// Der Treiber arbeitet der Reihe nach ab. Ist sein Speicher leer (erster Start, neue Fassung) oder die Karte belegt, dauert ein Programm bis zu einer Sekunde, und wer hinter 80 Stück Vorrat steht, fehlt eine halbe Minute.
// Darum schickt der Vorrat nur ein FENSTER voll los: Es wächst, solange alles prompt zurückkommt, und schrumpft, sobald es hakt. Wird etwas aus dem Vorrat sichtbar, bevor es fertig ist, gilt es ab da als eilig.
import * as THREE from 'three';
import { PAESSE, BUEHNE } from './welt.js';
import { takt } from '../core/takt.js';

const GEDULD = 20000, PROBE = 1, UNTERWEGS = 90 /* mehr als 128 Programme zugleich merkt sich Chrome nicht, danach hält jede Frage nach „fertig?“ das Bild an */, SCHUB = 10, RUHE = 9000, KARTEN = ['map', 'alphaMap', 'emissiveMap', 'normalMap', 'bumpMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'lightMap', 'envMap'];
/** Spielart, in der ein Material benutzt wird (je Bit ein eigenes Programm) */
const art = (o, g) => 1 << (o.isInstancedMesh ? o.instanceColor ? 2 : 1 : o.isSkinnedMesh ? 3 : o.isBatchedMesh ? 4 : 0) + (g.attributes.color?.itemSize === 4 ? 5 : 0) + (g.morphAttributes.position ? 10 : 0);
/** Steckbrief: zwei Materialien mit gleichem Steckbrief teilen sich ihr Programm (kopierte Farben, zweites Haus gleicher Machart) */
const brief = (m, g, b, tief) => `${m.type} ${b} ${tief} ${m.name} ${m.side} ${m.transparent} ${m.blending} ${m.alphaTest > 0} ${m.alphaToCoverage} ${m.vertexColors} ${m.flatShading} ${m.fog} ${m.toneMapped} ${m.premultipliedAlpha} ${m.dithering} ${m.sizeAttenuation} ${m.depthPacking} ${m.clearcoat > 0} ${m.transmission > 0} ${m.sheen > 0} ${!!g.attributes.normal} ${!!g.attributes.uv} ${KARTEN.map((k) => m[k] ? m[k].channel || 0 : '-').join('')} ${m.defines ? JSON.stringify(m.defines) : ''} ${m.customProgramCacheKey()} ${m.vertexShader ?? ''} ${m.fragmentShader ?? ''}`;

const PUNKT = new THREE.Vector4(0, 0, 1, 1), KUGEL = new THREE.Sphere(), FENSTER = 8, ENG = 6; // ENG: so viel Vorrat darf hinter dem Ladebild neben Eiligem unterwegs sein, und auch das nur, solange der Treiber zügig ist
const malbar = (o) => o.geometry?.attributes && (o.isMesh || o.isPoints || o.isLine || o.isSprite);
THREE.Object3D.prototype.glDing = undefined; // zu welchem zusammengehörenden Ding gehört das Netz? null = zu keinem, undefined = noch nicht nachgesehen
export class Programme {
  constructor(ctx) {
    const r = this.r = ctx.renderer, malen = r.renderBufferDirect, ich = this; this.ctx = ctx; this.neu = []; this.offen = []; this.lager = []; this.reihe = []; this.warte = null; this.stand = new THREE.Group(); this.stand.name = 'proben'; this.stand.matrixAutoUpdate = false; ctx.scene.add(this.stand); this.kenne = new Set(); this.hoerer = []; this.zahl = { eilig: 0, vorrat: 0, geteilt: 0 }; this.scharf = false; this.werfer = new Map(); this.halbe = new Set(); this.fenster = FENSTER; this.lagenNr = 0;
    this.kann = r.extensions.has('KHR_parallel_shader_compile') && !ctx.query.has('ohneprogramme'); this.ziel = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
    this.tiefe = { isScene: true, fog: null, environment: null, traverseVisible: (f) => ctx.scene.traverseVisible(f) }; // Schattenbilder kennen weder Nebel noch Umgebung
    this.los = -1e9; ctx.bus.on('play', () => { this.los = performance.now(); });
    if (this.kann) ctx.bus.on('landmark:built', ({ id }) => { const e = ctx.landmarks?.byId?.[id]; if (e?.object3d) this.vorrat(e.object3d); });
    if (this.kann) r.renderBufferDirect = (kamera, szene, geometrie, material, objekt, gruppe) => {
      if (ich.scharf && (szene === null || szene === ctx.scene)) { if (szene !== null) { const G = objekt.glDing === undefined ? ich._gehoert(objekt) : objekt.glDing; if (G !== null && !(G.da && G.lage === ich.lagenNr) && !ich._ganz(G)) return; } const b = art(objekt, geometrie), m = szene === null && material.type === 'MeshDepthMaterial' && material !== objekt.customDepthMaterial && !material.displacementMap ? ich._werfer(material, geometrie) : material; if (!(m.glDa & b) && !ich._bereit(m, objekt, geometrie, b, szene === null)) return; }
      malen(kamera, szene, geometrie, material, objekt, gruppe);
    };
  }
  get wartend() { if (!this.kann) return 0; let n = this.neu.length; for (const l of [this.offen, this.reihe]) for (const e of l) if (e.eilig) n++; return n; }
  fertig(ms = 4000) { if (!this.kann) return Promise.resolve(); return new Promise((r) => { const h = { r, ruhig: 0 }; this.hoerer.push(h); setTimeout(() => this._hoer(h), ms); }); }
  _hoer(h) { const i = this.hoerer.indexOf(h); if (i >= 0) { this.hoerer.splice(i, 1); h.r(); } }
  sichtbar() {
    if (!this.kann) return; this.ctx.scene.traverseVisible((o) => { const g = o.geometry; if (!malbar(o)) return; const b = art(o, g); for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m?.visible && !(m.glDa & b)) this._bereit(m, o, g, b, false); });
    this.nach();
  }
  vorrat(wurzel = this.ctx.scene, gleich = false) {
    if (!this.kann) return; const lose = !this._drin(wurzel); wurzel.traverse((o) => { const g = o.geometry; if (!malbar(o)) return; const b = art(o, g); for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m && gleich) { if (!(m.glDa & b)) this._bereit(m, o, g, b, false, true, lose); } else if (m && !((m.glDa | m.glWart) & b)) this.lager.push({ m, o, b, tief: false, lose }); });
    if (wurzel === this.ctx.scene) for (const m of PAESSE) if (!m.glDa) this.lager.push({ m, o: BUEHNE.mesh, b: 1, pass: true });
  }
  umkreis(orte, r) {
    if (!this.kann) return 0; let n = 0; this.ctx.scene.traverseVisible((o) => {
      const g = o.geometry; if (!malbar(o) || o.parent === this.stand || o.isInstancedMesh && !o.count) return; const s = o.boundingSphere ?? g.boundingSphere; if (o.frustumCulled && s) { KUGEL.copy(s).applyMatrix4(o.matrixWorld); const { center: c, radius: R } = KUGEL; if (!orte.some((p) => Math.hypot(c.x - p.x, c.z - p.z) - R < r)) return; }
      const b = art(o, g); for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m?.visible && !(m.glDa & b) && !this._bereit(m, o, g, b, false, true)) n++;
    }); return n;
  }

  // --- Was zusammengehört, erscheint zusammen ---
  /** alles = auch gerade unsichtbare Teile gehören dazu (Fahrzeug: nahe und ferne Fassung) */
  ding(o, wenn = null, alles = false) { if (!o || !this.kann) return; const G = { teile: [o].flat().filter(Boolean), wenn, alles, da: false, gefragt: false, lage: this.lagenNr, rest: [] }; for (const q of G.teile) q.glDing = G; }
  steht(o) { const G = this.kann ? o?.glDing : null; return !G || G.da && G.lage === this.lagenNr || this._ganz(G); }
  halb(o) { const G = this.kann ? o?.glDing : null; return !!G && G.gefragt && !G.da; }
  _gehoert(o) { let G = null; for (let q = o.parent; q && !G; q = q.parent) G = q.glDing ?? null; return o.glDing = G; }
  /** zum ersten Mal gebraucht: gleich alles anfragen, was sichtbar wäre. Danach zählt _halbe() mit, bis nichts mehr fehlt */
  _ganz(G) {
    if (G.gefragt && G.lage === this.lagenNr) return G.da; const { lichter } = this.ctx, lose = !this._drin(G.teile[0]); G.gefragt = true; G.da = false; G.lage = this.lagenNr; G.rest = [];
    const nimm = (o) => { if (!malbar(o)) return; const g = o.geometry, b = art(o, g); for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m?.visible) { if (lichter?.lagen) lichter._tausche(m); if (!(m.glDa & b) && !this._bereit(m, o, g, b, false, true, lose)) G.rest.push({ m, o, g, b, lose }); } }, geh = (o) => { nimm(o); for (const k of o.children) if (k.visible || G.alles) geh(k); };
    for (const o of G.teile) geh(o); if (!G.rest.length) { G.da = true; return true; } this.halbe.add(G); G.wenn?.(false); return false;
  }
  _halbe() {
    for (const G of this.halbe) {
      if (G.lage !== this.lagenNr) { this.halbe.delete(G); if (!this._ganz(G)) continue; } else { G.rest = G.rest.filter(({ m, o, g, b, lose }) => !(m.glDa & b) && !(m.glWart & b ? false : this._bereit(m, o, g, b, false, true, lose))); if (G.rest.length) continue; this.halbe.delete(G); G.da = true; } G.wenn?.(true);
    }
  }

  /** Schatten: three.js zeichnet alle einfachen Werfer mit einem einzigen MeshDepthMaterial und stellt je Werfer Seite, Bild und Alphatest um. Jede Spielart ist ein eigenes Programm, das Fertig-Zeichen steht darum
   *  an einem Stellvertreter je Spielart (und Lichtlage, siehe core/lichter.js), nicht am Material. Ohne Alphatest ändert das Bild am Schatten nichts: weg damit, halb so viele Spielarten */
  _werfer(m, g) {
    if (!(m.alphaTest > 0)) m.map = m.alphaMap = null; const L = this.ctx.lichter?.lage ?? '', k = m.side | (g.attributes.normal ? 4 : 0) | (m.alphaTest > 0 ? 8 : 0) | (m.map ? m.map.channel + 1 : 0) << 4 | (m.alphaMap ? m.alphaMap.channel + 1 : 0) << 7;
    let W = this.werfer.get(L); if (!W) this.werfer.set(L, W = new Map()); let q = W.get(k); if (q) return q;
    W.set(k, q = m.clone()); q.glLage = L || undefined; for (const n of ['map', 'alphaMap']) if (q[n]) { const c = q[n].channel; q[n] = new THREE.Texture(); q[n].channel = c; } return q; // leeres Bild: sonst hielte der Stellvertreter ein großes fest
  }
  /** probe: Es ist noch nicht zu sehen (Teil eines halben Dings, hinter der Kamera), erscheint also nicht von selbst und wird erst in einen Bildpunkt gezeichnet */
  _bereit(m, o, g, b, tief, probe = false, lose = false) {
    if (m.glWart & b) { const e = m.glLauf?.[b]; if (e) { e.eilig = true; e.probe ||= probe; } return false; } /* war nur Vorrat, jetzt braucht man es */ const s = brief(m, g, b, tief); if (this.kenne.has(s)) { m.glDa |= b; this.zahl.geteilt++; return true; }
    m.glWart |= b; const e = { m, o, b, tief, s, eilig: true, probe, lose }; (m.glLauf ??= {})[b] = e; this.neu.push(e); return false;
  }
  /** Beginn eines Bildes: fertige Programme in Betrieb nehmen */
  anfang() { if (this.kann) try { if (this.offen.length) this._ernte(); this._freigeben(); if (this.halbe.size) this._halbe(); } catch (e) { this._aus(e); } }
  vor() { this.scharf = this.kann; }
  /** steht noch Vorrat aus? Der Start wartet darauf eine Weile (main.js) */
  get rueckstand() { return this.kann ? this.lager.length + this.offen.length + this.neu.length + this.reihe.length + (this._gezeichnet() ? 0 : 1) : 0; }
  _aus(e) { console.warn('[programme] abgeschaltet', e); this.kann = false; for (const h of [...this.hoerer]) this._hoer(h); }
  nach() {
    this.scharf = false; if (this.kann) try { this._nach(); } catch (e) { this._aus(e); }
  }
  _ernte() {
    const { offen, ctx } = this; let bis = 0; const reif = offen.filter((e) => this._da(e)), t = performance.now(); let alt = 0; for (const e of offen) if (!e.eilig && !reif.includes(e)) alt = Math.max(alt, t - e.t);
    if (alt > 500 && t - (this.eng ?? 0) > 500) { this.eng = t; this.fenster = Math.max(2, this.fenster >> 1); } else if (alt < 250 && reif.some((e) => !e.eilig)) this.fenster = Math.min(UNTERWEGS, this.fenster * 2); if (!reif.length) return;
    if (ctx.booted && !reif.some((e) => e.eilig) && reif.length < Math.min(SCHUB, offen.length)) return; // Vorrat sammeln, bis sich die eine Wartezeit lohnt
    reif.sort((a, b) => !!b.eilig - !!a.eilig); for (const e of reif) { if (bis && performance.now() > bis) break; this._oeffnen(e); bis ||= performance.now() + (ctx.booted ? 3 : 1e9); offen.splice(offen.indexOf(e), 1); this.reihe.push(e); }
  }
  /** Übersetztes ins Bild lassen: Eiliges erscheint von selbst, für den Vorrat springt ein Stellvertreter ein */
  _freigeben() {
    const { ctx, reihe, stand } = this, jung = ctx.booted && ctx.playing && performance.now() - this.los < RUHE; stand.children.length = 0; let schatten = false; reihe.sort((a, b) => !!b.eilig - !!a.eilig);
    for (let n = !ctx.booted ? 40 : this.hoerer.length ? 12 : Math.round(PROBE * takt.lang); n > 0 && reihe.length && (!jung || reihe[0].eilig || reihe[0].tief); n--) { const e = reihe.shift(); e.m.glDa |= e.b; e.m.glWart &= ~e.b; if (e.m.glLauf) e.m.glLauf[e.b] = undefined; if (e.s) this.kenne.add(e.s); if (e.tief) schatten = true; else if ((!e.eilig || e.probe) && !e.pass) this._probe(e); }
    if (stand.children.length) this.warte = 'gleich'; if (schatten && ![...this.offen, ...reihe].some((e) => e.tief)) { ctx.sicht?.neu?.(); if (ctx.sky) ctx.sky.fernIn = 0; } // gespeicherte Schattenbilder (gfx/sicht.js, ferne Kaskade) mit den neuen Werfern nachholen
  }
  _drin(o) { while (o) { if (o === this.ctx.scene) return true; o = o.parent; } return false; }
  /** Stellvertreter für ein Bild: gleiche Geometrie, gleiches Material, aber der Rahmen lässt nur einen Bildpunkt durch */
  _probe({ o, m, lose }) {
    if (o.isBatchedMesh || !o.geometry?.attributes?.position || !lose && !this._drin(o) || !this.r.properties.get(m).programs?.size) return; /* inzwischen abgebaut: nichts neu hochladen */ const w = (value) => ({ value, writable: true }), r = this.r;
    this.stand.children.push(Object.create(o, { material: w(m), children: w([]), parent: w(this.stand), visible: w(true), frustumCulled: w(false), castShadow: w(false), layers: w(new THREE.Layers()), modelViewMatrix: w(new THREE.Matrix4()), normalMatrix: w(new THREE.Matrix3()), updateMatrixWorld: w(() => {}), updateWorldMatrix: w(() => {}), ...o.isInstancedMesh && { count: w(1) }, onBeforeRender: w(() => { r.state.scissor(PUNKT); r.state.setScissorTest(true); }), onAfterRender: w(() => { r.state.setScissorTest(false); }) }));
  }
  /** hat die Grafikkarte alle Proben hinter sich? */
  _gezeichnet() { const gl = this.r.getContext(), w = this.warte; if (!w) return true; if (w === 'gleich') return false; if (gl.getSyncParameter(w, gl.SYNC_STATUS) !== gl.SIGNALED) return false; gl.deleteSync(w); this.warte = null; return true; }
  _nach() {
    if (this.warte === 'gleich' && !this.ctx.booted) { const gl = this.r.getContext(); this.warte = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); } else if (this.warte === 'gleich') this.warte = null;
    const { offen, neu, lager, ctx } = this, bis = performance.now() + (ctx.booted ? 3 : 25);
    const eil = neu.length || offen.some((e) => e.eilig), platz = Math.min(ctx.booted ? SCHUB : UNTERWEGS, eil ? this.fenster < FENSTER ? 0 : ENG : this.fenster), vor = eil ? offen.reduce((n, e) => n + !e.eilig, 0) : offen.length; // so viel Vorrat darf unterwegs sein, so viel ist es
    if (neu.length) { const l = neu.splice(0); let i = 0; for (; i < l.length && (!i || performance.now() < bis) && offen.length < UNTERWEGS; i++) this._los(l[i]); if (i < l.length) neu.push(...l.slice(i)); }
    else if (!ctx.booted || lager.length && vor < platz && !eil && !(ctx.playing && performance.now() - this.los < RUHE) && takt.darf(ctx, 'programme', 4)) for (let n = 0, bis = performance.now() + (ctx.booted ? 1.5 : 25); lager.length && performance.now() < bis && offen.length < UNTERWEGS && vor + n < platz;) { const e = lager.shift(), { m, o, b } = e; if ((m.glDa | m.glWart) & b) continue; if (!e.pass) { e.s = brief(m, o.geometry, b, false); if (this.kenne.has(e.s)) { m.glDa |= b; continue; } } m.glWart |= b; (m.glLauf ??= {})[b] = e; n++; const t0 = performance.now(); this._los(e); if (ctx.booted) { takt.nimm(ctx, performance.now() - t0); break; } }
    if (this.hoerer.length) { const w = this.wartend; for (const h of [...this.hoerer]) if (w) h.ruhig = 0; else if (++h.ruhig > 2) this._hoer(h); }
  }
  /** Übersetzen anstoßen, ohne zu warten. Gleicher Programmschlüssel wie beim Zeichnen: Ziel ist kein Bildschirm, Licht aus der Spielszene */
  _los(e) {
    const { r, ctx } = this, alt = r.getRenderTarget(), ebene = r.getActiveCubeFace(), mip = r.getActiveMipmapLevel(), o = Object.create(e.o, { material: { value: e.m }, children: { value: [] } }); e.t = performance.now(); this.zahl[e.eilig ? 'eilig' : 'vorrat']++;
    try { if (ctx.quality > 0 || e.tief || e.pass) r.setRenderTarget(this.ziel); else r.setRenderTarget(null); r.compile({ traverse: (f) => f(o), traverseVisible() {} }, e.pass ? BUEHNE.kam : ctx.camera, e.pass ? BUEHNE.buehne : e.tief ? this.tiefe : ctx.scene); }
    catch (f) { console.warn('[programme]', e.m.name || e.m.type, f); }
    r.setRenderTarget(alt, ebene, mip); this.offen.push(e);
  }
  /** die ersten Fragen an ein fertiges Programm (Namen der Uniforms) hier stellen, wenige je Bild, nicht alle beim Zeichnen */
  _oeffnen(e) { for (const q of this.r.properties.get(e.m).programs?.values() ?? []) { q.getUniforms(); q.getAttributes(); } }
  _da(e) { const p = this.r.properties.get(e.m).programs; if (p && performance.now() - e.t < GEDULD) for (const q of p.values()) if (!q.isReady()) return false; return true; }
}
