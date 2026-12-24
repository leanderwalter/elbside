// Grafikprogramme (Shader) ohne Stocken. Übersetzt wird nebenher im Treiber (KHR_parallel_shader_compile), nie mitten im Bild: ein Programm kostet kalt 20 bis 300 ms, so lange stünde sonst das Spiel.
// Was in der Spielszene zum ersten Mal gezeichnet werden soll und noch kein fertiges Programm hat, fehlt für die paar Bilder, bis es fertig ist (auch im Schatten). Eigene Szenen und Vollbild-Durchgänge warten wie immer.
//   ctx.programme.wartend         so viele sichtbare Dinge warten gerade auf ihr Programm
//   ctx.programme.fertig(ms)      Promise: nichts Sichtbares wartet mehr (höchstens ms); braucht laufende Bilder
//   ctx.programme.sichtbar()      beim Start: alles Sichtbare sofort anstoßen
//   ctx.programme.vorrat(wurzel)  alles darunter in Ruhe vorab übersetzen, auch was noch unsichtbar ist
// main.js ruft vor() und nach() um jedes Bild auf. ?ohneprogramme schaltet alles ab (Vergleich).
import * as THREE from 'three';
import { PAESSE, BUEHNE } from './welt.js';

const GEDULD = 20000, KARTEN = ['map', 'alphaMap', 'emissiveMap', 'normalMap', 'bumpMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'lightMap', 'envMap'];
/** Spielart, in der ein Material benutzt wird (je Bit ein eigenes Programm) */
const art = (o, g) => 1 << (o.isInstancedMesh ? o.instanceColor ? 2 : 1 : o.isSkinnedMesh ? 3 : o.isBatchedMesh ? 4 : 0) + (g.attributes.color?.itemSize === 4 ? 5 : 0) + (g.morphAttributes.position ? 10 : 0);
/** Steckbrief: zwei Materialien mit gleichem Steckbrief teilen sich ihr Programm (kopierte Farben, zweites Haus gleicher Machart) */
const brief = (m, g, b, tief) => `${m.type} ${b} ${tief} ${m.name} ${m.side} ${m.transparent} ${m.blending} ${m.alphaTest > 0} ${m.alphaToCoverage} ${m.vertexColors} ${m.flatShading} ${m.fog} ${m.toneMapped} ${m.premultipliedAlpha} ${m.dithering} ${m.sizeAttenuation} ${m.depthPacking} ${m.clearcoat > 0} ${m.transmission > 0} ${m.sheen > 0} ${!!g.attributes.normal} ${!!g.attributes.uv} ${KARTEN.map((k) => m[k] ? m[k].channel || 0 : '-').join('')} ${m.defines ? JSON.stringify(m.defines) : ''} ${m.customProgramCacheKey()} ${m.vertexShader ?? ''} ${m.fragmentShader ?? ''}`;

export class Programme {
  constructor(ctx) {
    const r = this.r = ctx.renderer, malen = r.renderBufferDirect, ich = this; this.ctx = ctx; this.neu = []; this.offen = []; this.lager = []; this.kenne = new Set(); this.hoerer = []; this.zahl = { eilig: 0, vorrat: 0, geteilt: 0 }; this.scharf = false; this.werfer = new Map();
    this.kann = r.extensions.has('KHR_parallel_shader_compile') && !ctx.query.has('ohneprogramme'); this.ziel = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
    this.tiefe = { isScene: true, fog: null, environment: null, traverseVisible: (f) => ctx.scene.traverseVisible(f) }; // Schattenbilder kennen weder Nebel noch Umgebung
    if (this.kann) ctx.bus.on('landmark:built', ({ id }) => { const e = ctx.landmarks?.byId?.[id]; if (e?.object3d) this.vorrat(e.object3d); });
    if (this.kann) r.renderBufferDirect = (kamera, szene, geometrie, material, objekt, gruppe) => {
      if (ich.scharf && (szene === null || szene === ctx.scene)) { const b = art(objekt, geometrie), m = szene === null && material.type === 'MeshDepthMaterial' && material !== objekt.customDepthMaterial && !material.displacementMap ? ich._werfer(material, geometrie) : material; if (!(m.glDa & b) && !ich._bereit(m, objekt, geometrie, b, szene === null)) return; }
      malen(kamera, szene, geometrie, material, objekt, gruppe);
    };
  }
  get wartend() { if (!this.kann) return 0; let n = this.neu.length; for (const e of this.offen) if (e.eilig) n++; return n; }
  fertig(ms = 4000) { if (!this.kann) return Promise.resolve(); return new Promise((r) => { const h = { r, ruhig: 0 }; this.hoerer.push(h); setTimeout(() => this._hoer(h), ms); }); }
  _hoer(h) { const i = this.hoerer.indexOf(h); if (i >= 0) { this.hoerer.splice(i, 1); h.r(); } }
  sichtbar() {
    if (!this.kann) return; this.ctx.scene.traverseVisible((o) => { const g = o.geometry; if (!g?.attributes || !(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return; const b = art(o, g); for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m?.visible && !(m.glDa & b)) this._bereit(m, o, g, b, false); });
    this.nach();
  }
  vorrat(wurzel = this.ctx.scene) {
    if (!this.kann) return; wurzel.traverse((o) => { const g = o.geometry; if (!g?.attributes || !(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return; const b = art(o, g); for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m && !((m.glDa | m.glWart) & b)) this.lager.push({ m, o, b, tief: false }); });
    if (wurzel === this.ctx.scene) for (const m of PAESSE) if (!m.glDa) this.lager.push({ m, o: BUEHNE.mesh, b: 1, pass: true });
  }

  /** Schatten: three.js zeichnet alle einfachen Werfer mit einem einzigen MeshDepthMaterial und stellt je Werfer Seite, Bild und Alphatest um. Jede Spielart ist ein eigenes Programm, das Fertig-Zeichen steht darum
   *  an einem Stellvertreter je Spielart (und Lichtlage, siehe core/lichter.js), nicht am Material. Ohne Alphatest ändert das Bild am Schatten nichts: weg damit, halb so viele Spielarten */
  _werfer(m, g) {
    if (!(m.alphaTest > 0)) m.map = m.alphaMap = null; const L = this.ctx.lichter?.lage ?? '', k = m.side | (g.attributes.normal ? 4 : 0) | (m.alphaTest > 0 ? 8 : 0) | (m.map ? m.map.channel + 1 : 0) << 4 | (m.alphaMap ? m.alphaMap.channel + 1 : 0) << 7;
    let W = this.werfer.get(L); if (!W) this.werfer.set(L, W = new Map()); let q = W.get(k); if (q) return q;
    W.set(k, q = m.clone()); q.glLage = L || undefined; for (const n of ['map', 'alphaMap']) if (q[n]) { const c = q[n].channel; q[n] = new THREE.Texture(); q[n].channel = c; } return q; // leeres Bild: sonst hielte der Stellvertreter ein großes fest
  }
  _bereit(m, o, g, b, tief) {
    if (m.glWart & b) return false; const s = brief(m, g, b, tief); if (this.kenne.has(s)) { m.glDa |= b; this.zahl.geteilt++; return true; }
    m.glWart |= b; this.neu.push({ m, o, b, tief, s, eilig: true }); return false;
  }
  vor() { this.scharf = this.kann; }
  nach() {
    this.scharf = false; if (this.kann) try { this._nach(); } catch (e) { console.warn('[programme] abgeschaltet', e); this.kann = false; for (const h of [...this.hoerer]) this._hoer(h); }
  }
  _nach() {
    const { offen, neu, lager, ctx } = this; let schatten = false, n = 0; const bis = performance.now() + (ctx.booted ? 3 : 1e9);
    for (let i = offen.length - 1; i >= 0; i--) { const e = offen[i]; if (!this._da(e)) continue; if (n && performance.now() > bis) break; n++; this._oeffnen(e); offen.splice(i, 1); e.m.glDa |= e.b; e.m.glWart &= ~e.b; if (e.s) this.kenne.add(e.s); if (e.tief) schatten = true; }
    if (schatten && !offen.some((e) => e.tief)) { ctx.sicht?.neu?.(); if (ctx.sky) ctx.sky.fernIn = 0; } // gespeicherte Schattenbilder (gfx/sicht.js, ferne Kaskade) mit den neuen Werfern nachholen
    if (neu.length) { const l = neu.splice(0); let i = 0; for (; i < l.length && (!i || performance.now() < bis); i++) this._los(l[i]); if (i < l.length) neu.push(...l.slice(i)); }
    else if (ctx.booted && offen.length < 2) for (const bis = performance.now() + 1.5; lager.length && performance.now() < bis;) { const e = lager.shift(), { m, o, b } = e; if ((m.glDa | m.glWart) & b) continue; if (!e.pass) { e.s = brief(m, o.geometry, b, false); if (this.kenne.has(e.s)) { m.glDa |= b; continue; } } m.glWart |= b; this._los(e); break; }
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
