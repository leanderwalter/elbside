// Weihnachtsmarkt auf dem Marktplatz, nur in der Winter-Edition (ctx.edition.winter). 33 Hütten, Baum, Pyramide, Karussell, Riesenrad, Chorbühne, Krippe, Lichterketten, Stehtische, Feuerkörbe, Gäste.
// Echt daran: Markt vor dem Alten Rathaus, Holzhäuschen, Pyramide, Karussell, Bühne, 11 bis 19 Uhr. Alle Namen und Sprüche sind erfunden. Licht brennt bis 22 Uhr, der Baum die ganze Nacht.
// Dateien: -plan (was wo), -bau (Werkbank, Stoffe, Atlas), -huetten und -dinge (Formen), -leute (Menge), -dunst (Dampf, Feuer, Lichter), -klang (Chor zum Mitsingen; alles Übrige klingt aus audio/weihnacht.js), -spiel (was man tun kann), -rad und -rad-bau (Riesenrad), -boden (Höhe), -pfade (zertretener Schnee).
// Schnittstelle ctx.weihnachtsmarkt:
//   an, offen (Läden auf), licht (0..1), baumlicht (0..1, Lichter am großen Baum ohne den Stern), sichtbar
//   weiche([{x, z, r}]) -> zurück()   Hütten, Leute und Körper in den Kreisen verschwinden, bis zurück() kommt. furniture.frei() ruft das mit, Fahrten und Szenen brauchen also nichts Eigenes.
//   fehlt(name)                       ist das Stück gerade weggeräumt? ('huette3', 'baum', 'karussell', 'buehne', 'krippe', 'pyramide', 'rad', …)
//   stern(da)                         Stern auf der Baumspitze zeigen oder weglassen (Voreinstellung: da)
//   rad                               Riesenrad (weihnachtsmarkt-rad.js): fahrt, einsteigen(), aussteigen()
//   zeitlupe                          0..1, bremst die Uhr am offenen Markt (sky.js)
//   orte                              { baum, karussell, pyramide, buehne, krippe, tor, riesenrad, huetten: [{x, z, n, ware}] } für Missionen und Karte
// Ereignisse: weihnachtsmarkt:auf, weihnachtsmarkt:zu und die aus -spiel.
import * as THREE from 'three';
import { atlas, Bau, stoffe, UM, zeigen } from './weihnachtsmarkt-bau.js';
import { baue, PODEST, TIERE } from './weihnachtsmarkt-dinge.js';
import { BAUM, BUEHNE, HAUFEN, HUETTEN, KAETHE, KARUSSELL, KETTEN, KOERBE, KRIPPE, MASTEN, PFADE, PYRAMIDE, RAD, TANNEN, TISCHE, TOR, WEICHT } from './weihnachtsmarkt-plan.js';
import { ground } from './weihnachtsmarkt-boden.js';
import { Dunst, flecken, punkte } from './weihnachtsmarkt-dunst.js';
import { Leute } from './weihnachtsmarkt-leute.js';
import { klaenge } from './weihnachtsmarkt-klang.js';
import { Spiel } from './weihnachtsmarkt-spiel.js';
import { Riesenrad } from './weihnachtsmarkt-rad.js';
import { PODEST as RP } from './weihnachtsmarkt-rad-bau.js';
import { edition } from '../core/edition.js';
import { pfade } from './weihnachtsmarkt-pfade.js';
const { sin, cos, PI } = Math, MITTE = { x: -9, z: 0 }, klemm = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, glatt = (a, b, x) => { x = klemm((x - a) / (b - a)); return x * x * (3 - 2 * x); }, lokal = (o, x, z) => { const c = cos(o.rot ?? 0), s = sin(o.rot ?? 0); return { x: o.x + x * c + z * s, z: o.z - x * s + z * c }; };

export default {
  id: 'weihnachtsmarkt', an: false, offen: false, licht: 0, baumlicht: 1, sichtbar: true, kreise: new Set(), orte: { baum: BAUM, karussell: KARUSSELL, pyramide: PYRAMIDE, buehne: BUEHNE, krippe: KRIPPE, tor: TOR, riesenrad: RAD, huetten: HUETTEN },
  async init(ctx) {
    this.ctx = ctx; ctx.bus.on('edition', () => this.schalte(edition.winter)); ctx.bus.on('minigame:start', ({ id }) => this._spiel(id)); if (edition.winter) await this.schalte(true);
  },
  /** an oder aus. Mehrere Wechsel hintereinander: der letzte gilt */
  async schalte(an) { this.will = an; if (this.baut) return this.baut; this.baut = (async () => { while (this.will !== this.an) if (this.will) await this._auf(); else this._ab(); })(); try { await this.baut; } finally { this.baut = null; } },

  async _auf() {
    const { ctx } = this, H = (x, z) => ground(ctx, x, z), t0 = performance.now(); let t = t0; const luft = async (ms = ctx.booted && ctx.playing ? 7 : 40) => { if (performance.now() - t > ms) { await new Promise((r) => setTimeout(r)); t = performance.now(); } };
    klaenge(ctx.audio); const { tex, F } = atlas(HUETTEN.map((h) => ({ n: h.nr, name: h.n, zeile: h.zeile, grund: h.g, schrift: h.s, klein: h.k, art: h.a })).concat({ n: 'chor', name: 'Vom Himmel hoch', zeile: 'Adventssingen · jeden Tag, bei jedem Wetter', grund: '#1e2c52', schrift: '#ffe08a', klein: '#f4ecd8', art: 1 }, { n: 'kaethe', name: 'Käthes Punsch', zeile: 'selbst angesetzt · wer fährt, kriegt den ohne', grund: '#6b1a2c', schrift: '#ffe2a6', art: 2 })); await luft(0); const S = this.stoff = stoffe(); this.tex = tex; tex.anisotropy = Math.min(8, ctx.renderer.capabilities.getMaxAnisotropy()); S.fest.map = S.cut.map = tex; ctx.renderer.initTexture?.(tex);
    const b = new Bau(F, 11); b.THREE = THREE; for (const _ of baue(b, H)) { void _; await luft(); if (!this.will) return tex.dispose(); } const it = b.netze(S, ctx.quality > 0); let r; for (;;) { r = it.next(); if (r.done) break; await luft(); } const { netze, ort } = r.value; this.ort = ort; this.stuecke = b.stuecke; await luft(0);
    const W = this.wurzel = new THREE.Group(); W.name = 'weihnachtsmarkt'; for (const m of netze) W.add(m); this.fein = netze.filter((m) => m.userData.art === 'fein'); this.netze = netze; this._auslagen(); this._koerper(H);
    this.birnen = b.birnen; this.flecken = b.kreise; this.dunst = new Dunst(b.dampf, ctx.quality); W.add(this.dunst.netz); this.karussell = this._karussell(H); UM.uDreh.value[0].set(KARUSSELL.x, KARUSSELL.z, 0, 0); UM.uDreh.value[1].set(PYRAMIDE.x, PYRAMIDE.z, 0, 0); this.dreh = 0;
    pfade(PFADE, [-48, -20, 24, 25]); // zertretener Schnee vor den Buden
    ctx.programme?.ding(W); ctx.scene.add(W); this.an = true; this._zustand(true); await luft(0); this.leute = new Leute(ctx, W, UM); this.spiel = new Spiel(this); await luft(0); this.rad = new Riesenrad(this, F); ctx.programme?.ding(this.rad.G); this.weg = [this._platz()]; this._weiche(); this.leute.stand(this.offen, this.licht > .5);
    ctx.bus.emit('weihnachtsmarkt:auf'); this.dauer = Math.round(performance.now() - t0);
  },
  _ab() {
    const { ctx } = this; this.an = false; pfade(null); this.rad?.dispose(); this.spiel?.dispose(); this.leute?.dispose(); this.dunst?.dispose(); for (const f of this.weg ?? []) f?.(); for (const c of this.koerper) ctx.world.removeCollider(c); for (const m of this.netze) m.geometry.dispose(); for (const m of [this.pkt, this.pktBaum, this.pktRing, this.fleck]) m?.geometry.dispose(); this.wurzel.removeFromParent(); this.tex.dispose(); this.stoff.fest.map = this.stoff.cut.map = null;
    Object.assign(this, { rad: null, spiel: null, leute: null, dunst: null, weg: null, koerper: [], netze: [], fein: [], waren: [], stuecke: [], ort: null, pkt: null, pktBaum: null, pktRing: null, fleck: null, wurzel: null, tex: null, birnen: null, flecken: null, offen: false, licht: 0 }); ctx.sicht?.neu?.(); ctx.bus.emit('weihnachtsmarkt:zu');
  },
  /** Was niemand sieht, wird nicht gezeichnet: Waren einer Hütte nur, wenn die Kamera vor ihr steht und nah genug ist, der Schmuck an der Rückwand nur von hinten. Spart am Markt rund 50.000 Dreiecke. */
  _auslagen() {
    this.waren = []; for (const m of this.fein) {
      const I = m.geometry.index, voll = I.array.slice(), k = m.name.split(':')[1], P = m.geometry.attributes.position.array, T = []; for (const s of this.stuecke) for (const [q, a, e] of s.teile) if (q === k) T.push({ s, a, e, i0: -1, i1: 0, h: /^huette(\d+)$/.exec(s.n)?.[1] });
      if (!T.length) continue; T.sort((x, y) => x.a - y.a); const st = []; let t = 0; for (let i = 0; i < voll.length;) { const v = voll[i]; while (t < T.length - 1 && v >= T[t].e) t++; let e = i + 3; while (e < voll.length && voll[e] >= T[t].a && voll[e] < T[t].e) e += 3; st.push({ ...T[t], i0: i, i1: e }); i = e; }
      const L = []; for (const q of st) { const h = q.h != null ? HUETTEN.find((o) => o.nr === +q.h) : null; if (!h) { L.push({ x: q.s.x, z: q.s.z, r: q.s.r, art: 0, ix: voll.subarray(q.i0, q.i1) }); continue; } const s = sin(h.rot), c = cos(h.rot), vorn = [], hint = []; for (let i = q.i0; i < q.i1; i += 3) { const v = voll[i] * 3, z = (P[v] - h.x) * s + (P[v + 2] - h.z) * c; (z > 1.22 ? hint : vorn).push(voll[i], voll[i + 1], voll[i + 2]); } for (const [art, l] of [[1, vorn], [2, hint]]) if (l.length) L.push({ x: h.x, z: h.z, r: 2.4, art, s, c, ix: new voll.constructor(l) }); }
      this.waren.push({ m, I, L, alt: '' });
    } this.warenIn = 0;
  },
  _zeigeAuslagen(real, c) {
    if ((this.warenIn -= real) > 0) return; this.warenIn = .18; const weit = [20, 32, 60][this.ctx.quality], e = c.matrixWorld.elements, l = Math.hypot(e[8], e[10]), steil = Math.abs(e[9]) > .75 || l < .3, fx = -e[8] / (l || 1), fz = -e[10] / (l || 1), k = cos(Math.min(PI, Math.atan(Math.tan(c.fov * PI / 360) * c.aspect) + .4)), X = c.position.x, Z = c.position.z;
    for (const w of this.waren) if (w.m.visible) { let neu = ''; for (const q of w.L) { const dx = q.x - X, dz = q.z - Z, d = Math.hypot(dx, dz), v = -(dx * (q.s ?? 0) + dz * (q.c ?? 0)); /* Kamera im Maß der Hütte: v < 0 vor der Theke */ q.an = d < weit + (q.an ? 2 : 0) && (steil || d < 6 || dx * fx + dz * fz > d * k - q.r) && (q.art === 0 || (q.art === 1 ? v < 1.5 : v > 1)); neu += q.an ? 1 : 0; } if (neu === w.alt) continue; w.alt = neu; let n = 0; for (const q of w.L) if (q.an) { w.I.array.set(q.ix, n); n += q.ix.length; } w.m.geometry.setDrawRange(0, n); w.I.clearUpdateRanges(); if (n) { w.I.addUpdateRange(0, n); w.I.needsUpdate = true; } }
  },
  /** Bänke, Kübel und Papierkörbe der Stadt weichen den Hütten */
  _platz() { const L = [...HUETTEN.map((h) => ({ x: h.x, z: h.z, r: 2.1 })), { ...BAUM, r: 3 }, { ...PYRAMIDE, r: 2.7 }, { ...KARUSSELL, r: 4.6 }, { ...BUEHNE, r: 3.7 }, { ...KRIPPE, r: 3 }, ...[[-2.6, .6, 2.8], [2.6, .6, 2.8], [0, -2, 2.8], [3.6, -2.6, 1.6], [-5, -2.6, 1.6]].map(([u, v, r]) => ({ ...lokal(RAD, u, v), r })), ...TISCHE.map(([x, z]) => ({ x, z, r: 1 })), ...KOERBE.map(([x, z]) => ({ x, z, r: .9 })), ...[-3.4, 3.4].map((u) => ({ ...lokal(TOR, u, 0), r: .7 }))]; return this.ctx.furniture?.frei?.(L, true) ?? null; },

  // --- Kollision ---
  _koerper(H) {
    const w = this.ctx.world, K = this.koerper = [], add = (n, c) => { c.kind ??= 'weihnachtsmarkt'; const q = w.addCollider(c); q.markt = n; q.gehbar = !!c.walkable; K.push(q); }, kasten = (n, o, x, z, b, d, y0, y1, e = {}) => { const p = lokal(o, x, z), y = H(o.x, o.z); add(n, { type: 'box', ...p, w: b, d, rot: o.rot ?? 0, y0: y + y0, y1: y + y1, ...e }); }, rund = (n, x, z, r, y1, e = {}) => { const y = H(x, z); add(n, { type: 'circle', x, z, r, y0: y - .5, y1: y + y1, ...e }); };
    for (const h of HUETTEN) kasten('huette' + h.nr, h, 0, -.16, 3.2, 2.62, -.5, 3, { offen: [1.55, 2.7] /* über dem Tresen schießt man hinein: player/waffe.js */ }); rund('baum', BAUM.x, BAUM.z, 2.35, 2.2); rund('baum', BAUM.x, BAUM.z, .4, 12); rund('pyramide', PYRAMIDE.x, PYRAMIDE.z, 2.2, 6.8); rund('karussell', KARUSSELL.x, KARUSSELL.z, KARUSSELL.r + .3, 5);
    kasten('buehne', BUEHNE, 0, 0, 6.2, 3.4, -.5, PODEST, { walkable: true }); kasten('buehne', BUEHNE, 0, .8, 5.8, 1.6, 0, 3.2, { offen: [PODEST, 3.1] }); kasten('buehne', BUEHNE, 2.4, -1.95, .8, .5, -.5, .3, { walkable: true }); for (const s of [-1, 1]) kasten('buehne', BUEHNE, s * 3, -1.58, .16, .16, 0, 3.3); kasten('krippe', KRIPPE, 0, .1, 3.7, 2.3, -.5, 2.6); for (const [x, z] of [[1.72, -1.5], [-1.75, -1.55], [-2.35, -.95]]) { const p = lokal(KRIPPE, x, z); rund('krippe', p.x, p.z, .3, 1.5); }
    { // Riesenrad: Podest, zwei Stufen, Rampe, Geländer, Kassenhäuschen; das Gestell ist innen dicht, darüber fängt das Rad Fahrzeuge aus der Luft ab
      const { x: X, vorn, hinten, treppe, rampe, gang, zaun, ende, kasse } = RP, D = RAD.deck, mz = (vorn + gang) / 2, tz = gang - vorn, y = H(RAD.x, RAD.z), g = { kind: 'gelaender' }, k = (x, z, b, d, y0, y1, e) => kasten('rad', RAD, x, z, b, d, y0, y1, e); k(0, (vorn + hinten) / 2, X * 2, hinten - vorn, -.5, D, { walkable: true }); for (let i = 0; i < 2; i++) k(-X - .75 + i * .5, mz, .5, tz, -.5, D / 3 * (i + 1), { walkable: true }); k((X + rampe) / 2, mz, rampe - X, tz, -.5, D, { walkable: true, top: (x, z) => { const u = (x - RAD.x) * cos(RAD.rot) - (z - RAD.z) * sin(RAD.rot); return y + D * klemm((rampe - u) / (rampe - X)); } });
      k((treppe + rampe) / 2, vorn, rampe - treppe, .08, -.5, D + 1, g); for (const [a, e] of [[-zaun, -X], [X, zaun]]) k((a + e) / 2, gang + .06, e - a, .08, -.5, D + 1, g); for (const s of [-1, 1]) k(s * X, (gang + hinten) / 2, .08, hinten - gang, -.5, D + 1, g); k(0, (hinten + ende) / 2, zaun * 2, ende - hinten, -.5, 1.75, g); for (const s of [-1, 1]) k(s * (zaun + X) / 2, (gang + hinten) / 2 + .05, zaun - X, hinten - gang, -.5, 1.4, g); k(...kasse, 1.1, 1.1, -.5, 2.7);
      for (let i = 0; i < 6; i++) { const h = 4 + i * 3.4, m = h + 1.7 - RAD.nabe, b = Math.sqrt(Math.max(4, (RAD.r + .9) ** 2 - m * m)); k(0, 0, b * 2, 2.2, h, h + 3.4); } }
    for (const s of [-1, 1]) kasten('tor', TOR, s * 3.4, 0, .5, .5, -.5, 4.4); TISCHE.forEach(([x, z], i) => rund('tisch' + i, x, z, .4, 1.1)); KOERBE.forEach(([x, z], i) => rund('korb' + i, x, z, .42, .9)); TANNEN.forEach(([x, z], i) => rund('tanne' + i, x, z, .36, 1.6)); MASTEN.forEach(([x, z], i) => rund('mast' + i, x, z, .2, 6.4)); HAUFEN.forEach(([x, z, r], i) => rund('schnee' + i, x, z, r * .62, r * .42, { walkable: true, y1: H(x, z) + r * .42 }));
  },

  // --- Platz machen für Spiele, Fahrten und Szenen ---
  weiche(liste) { const e = { liste: (Array.isArray(liste) ? liste : [liste]).filter((k) => Math.hypot(k.x - MITTE.x, k.z - MITTE.z) < 60 + (k.r ?? 1)) }; if (!e.liste.length) return () => {}; this.kreise.add(e); this._weiche(); return () => { if (this.kreise.delete(e)) this._weiche(); }; },
  _spiel(id) { const w = WEICHT[id]; if (!w || !this.an) return; this.spielWeg?.(); if (w === 'alles') { this.sichtbar = false; this._weiche(); this.spielWeg = () => { this.sichtbar = true; this._weiche(); }; } else { this.ohneKetten = !!w.ketten; this.spielWeg = this.weiche((w.kreise ?? w).map(([x, z, r]) => ({ x, z, r }))); const f = this.spielWeg; this.spielWeg = () => { this.ohneKetten = false; f(); }; } },
  _trifft(x, z, r) { for (const e of this.kreise) for (const k of e.liste) if ((x - k.x) ** 2 + (z - k.z) ** 2 < (k.r + r) ** 2) return true; return false; },
  _weiche() {
    if (!this.an) return; const weg = new Set(); let neu = false; for (const s of this.stuecke) { const k = /^kette(\d+)$/.exec(s.n), kr = !this.sichtbar || (k ? this.ohneKetten || KETTEN[+k[1]].some((m) => weg.has('mast' + m) || this._trifft(...MASTEN[m], .2)) : s.n === 'kaethe' ? this._eckWeg() : s.n === 'baumstern' && (this.sternWeg || weg.has('baum')) || this._trifft(s.x, s.z, s.n === 'tor' ? 3.4 : s.r)); if (kr) weg.add(s.n); if (!!s.weg !== kr) { zeigen(s, this.ort, !kr); neu = true; } }
    this.fort = weg; for (const c of this.koerper) { const g = weg.has(c.markt); c.ghost = g; if (c.gehbar) c.walkable = !g; } this.wurzel.visible = this.sichtbar; this.leute?.weiche((x, z, r, p) => !this.sichtbar || p.nr != null && weg.has('huette' + p.nr) || p.chor && weg.has('buehne') || p.nr == null && !p.chor && this._trifft(x, z, r)); this._lichter(); if (neu) this.ctx.sicht?.neu?.();
  },
  stern(da = true) { if (!!this.sternWeg === !da) return; this.sternWeg = !da; this._weiche(); },
  _eckWeg() { return this.ctx.minigames?.active?.spec?.id === 'broetchen'; },
  fehlt(n) { return !this.an || !this.sichtbar || !!this.fort?.has(n); },
  /** Lichtpunkte und Lichtflecken mit den Stoffen der Laternen (erst da, wenn die Stadtmöbel sie haben). Weggeräumtes leuchtet nicht. */
  _lichter() {
    let ohne; const L = this.ctx.furniture?.licht, weg = [...(this.fort ?? [])].map((n) => this.stuecke.find((s) => s.n === n)).filter((s) => s && s.r > .1), frei = (x, z) => !weg.some((s) => (x - s.x) ** 2 + (z - s.z) ** 2 < (s.r + 1) ** 2); ohne = this.fort?.size ? this.birnen.filter((q) => frei(q[0], q[2]) && !(this.ohneKetten && q[1] > ground(this.ctx, q[0], q[2]) + 5 && Math.hypot(q[0] - BAUM.x, q[2] - BAUM.z) > 4)) : this.birnen; if (!this.birnen || !L) return; if (this.sternWeg) { const top = ground(this.ctx, BAUM.x, BAUM.z) + BAUM.h; ohne = ohne.filter((q) => q[1] < top || Math.hypot(q[0] - BAUM.x, q[2] - BAUM.z) > 1); }
    if (L.halo) { for (const m of [this.pkt, this.pktBaum, this.pktRing]) if (m) { m.removeFromParent(); m.geometry.dispose(); } const st = L.halo.material, baum = (q) => Math.hypot(q[0] - BAUM.x, q[2] - BAUM.z) < 4.2; this.pkt = punkte(ohne.filter((q) => !baum(q) && !q[5]), st); this.pktBaum = punkte(ohne.filter((q) => baum(q)), st); this.pktRing = punkte(ohne.filter((q) => q[5] === 1), st); this.ringOrt = this.pktRing.geometry.attributes.position.array.slice(); this.wurzel.add(this.pkt, this.pktBaum, this.pktRing); this.haloDa = L.halo; }
    if (L.kreise) { this.fleck?.removeFromParent(); this.fleck?.geometry.dispose(); this.fleck = flecken(this.flecken.filter((k) => frei(k[0], k[1])), L.kreise.material, (x, z) => ground(this.ctx, x, z)); this.wurzel.add(this.fleck); }
  },

  // --- Karussell ---
  _karussell(H) { const y = H(KARUSSELL.x, KARUSSELL.z), K = { w: 0, v: 0, zeit: 0, halt: false, fahrt: false, besetzt: -1, da: true, sitz: (i) => { const T = TIERE[i], a = T.a + K.w; return { x: KARUSSELL.x + T.r * cos(a), y: y + T.y + sin(K.zeit + T.ph) * T.hub + (T.art === 's' ? .52 : .68), z: KARUSSELL.z - T.r * sin(a), h: a }; } }; return K; },

  _zustand(sofort) { const h = this.ctx.sky?.hour ?? 14, offen = h >= 11 && h < 19, licht = h >= 10.6 && h < 22 ? 1 : 0; if (offen !== this.offen || sofort) { this.offen = offen; this.leute?.stand(offen, licht > .5); if (!sofort && this.nah < 60) this.ctx.audio?.play?.('wood', { pos: { x: -9, y: 9, z: 10 }, vol: .3 }); } this.lichtSoll = licht; if (sofort) { this.licht = licht; UM.uZu.value = offen ? 0 : 1; } if (licht > .5 !== this.lichtAlt) { this.lichtAlt = licht > .5; this.leute?.stand(offen, licht > .5); } },
  /** So langsam geht die Uhr (sky.js, nur 16 bis 20 Uhr): Wer am offenen Markt steht, dem wird nicht vor der Nase zugemacht, und wer noch gar nichts mitgemacht hat, bekommt zum Schluss Aufschub */
  get zeitlupe() { return this.an && this.offen && this.nah < 48 ? (this.ctx.sky.hour > 18.3 && !this.spiel?.erlebt ? .12 : .4) : 1; },
  update(dt, ctx) {
    if (!this.an) return; const c = ctx.camera.position, p = ctx.player?.vehicle?.pos ?? ctx.player?.pos ?? c; this.nah = Math.hypot(p.x - MITTE.x, p.z - MITTE.z); this.fern = Math.hypot(c.x - MITTE.x, c.z - MITTE.z); this._zustand(false); if (this.spielWeg && !ctx.minigames?.active) { this.spielWeg(); this.spielWeg = null; }
    UM.uZu.value = klemm(UM.uZu.value + (this.offen ? -dt : dt) / 3.5); this.licht = klemm(this.licht + (this.lichtSoll > this.licht ? dt : -dt) / 1.6); const K = this.karussell, soll = K.halt || !this.offen && !K.fahrt ? 0 : K.fahrt ? .92 : .5; /* wer um sieben noch reitet, reitet zu Ende */ K.v += klemm(soll - K.v, -dt * .55, dt * .4); if (this.fern < 240) { K.w = (K.w + K.v * dt) % (PI * 2); K.zeit = (K.zeit + K.v * dt * 3.4) % (PI * 200); this.dreh = (this.dreh + dt * .3 * this.licht) % (PI * 2); }
    const D = UM.uDreh.value; D[0].z = K.w; D[0].w = K.zeit; D[1].z = this.dreh; const v = ctx.player?.vehicle, tempo = Math.hypot(v?.vel?.x ?? 0, v?.vel?.z ?? 0); if (this.leute?.A) { const da = this.fern < 150; for (const q of [this.leute.A, this.leute.B]) q.object3d.visible = da; this.leute.S.visible = da; if (da) this.leute.update(dt, ctx.player ? { pos: p, vel: v?.vel ?? ctx.player.vel } : null, tempo, UM.uDunkel.value, this.licht, K); else this.leute.R.object3d.visible = this.leute.rDa = false; } this.spiel?.update(dt, this.nah); this.rad?.update(dt);
  },
  frame(real, ctx) {
    if (!this.an) return; const n = ctx.sky?.night ?? 0, dunkel = glatt(.1, .55, n), L = ctx.furniture?.licht; if (L?.halo && this.haloDa !== L.halo) this._lichter(); UM.uDunkel.value = dunkel; UM.uAn.value = this.licht; UM.uBaum.value = this.baumlicht; UM.uZeit.value = (UM.uZeit.value + (ctx.paused ? 0 : real)) % 1000; const u = this.dunst.u, w = ctx.sky?.wind; u.uZeit.value = UM.uZeit.value; u.uDunkel.value = dunkel; u.uHell.value = 1 - n * .72; u.uAn.value = this.offen ? 1 : Math.max(0, u.uAn.value - real * .5); u.uFeuer.value += ((this.licht > .5 ? 1 : 0) - u.uFeuer.value) * Math.min(1, real); if (w) u.uWind.value.set(klemm(w.x * .3, -1, 1), klemm(w.z * .3, -1, 1));
    const nacht = n > .02, an = nacht && this.licht > .04; if (this.pkt) { this.pkt.visible = this.pktRing.visible = an; this.pktBaum.visible = nacht && this.baumlicht > .5; if (an && this.fern < 200) { const A = this.pktRing.geometry.attributes.position, o = this.ringOrt, w = this.karussell.w, c = cos(w), q = sin(w); for (let i = 0; i < o.length; i += 3) { const x = o[i] - KARUSSELL.x, z = o[i + 2] - KARUSSELL.z; A.array[i] = KARUSSELL.x + x * c + z * q; A.array[i + 2] = KARUSSELL.z - x * q + z * c; } A.needsUpdate = true; } } /* der Stoff kennt keine Drehung des Netzes */ if (this.fleck) this.fleck.visible = an; for (const m of this.fein) { const k = m.geometry.boundingSphere, d = Math.hypot(k.center.x - ctx.camera.position.x, k.center.z - ctx.camera.position.z); m.visible = d < k.radius + [26, 38, 90][ctx.quality]; } this._zeigeAuslagen(real, ctx.camera); const dreh = this.ort.bewegt; if (dreh) dreh.castShadow = ctx.quality > 0 && Math.hypot(ctx.camera.position.x - 11.5, ctx.camera.position.z + 2) < 32; this.dunst.netz.visible = this.fern < 110; this.wurzel.visible = this.sichtbar && this.fern < 900; this.rad?.frame();
    // die wenigen echten Lichter der Laternen wandern mit dem Spieler: hier dürfen sie sich auch vor die Hütten stellen
    if (an && this.nah < 62 && ctx.furniture?.nahLampen && this.lampenIn !== ctx.furniture.nahLampen) { this.lampenIn = ctx.furniture.nahLampen; this.lampen ??= HUETTEN.map((h) => { const q = lokal(h, 0, -3.4); return { t: 'laterne', nr: h.nr, x: q.x, z: q.z, y: ground(ctx, q.x, q.z) - .7, rot: 0, s: 1, k: -1, kraft: .36, art: 1 }; }).concat({ t: 'laterne', nr: -1, x: KAETHE.x, z: KAETHE.z + 2.9, y: ground(ctx, KAETHE.x, KAETHE.z + 2.9) - .6, rot: 0, s: 1, k: -1, kraft: .5, art: 1 }); /* schwach und gut zwei Meter vor dem Schild: Es soll die Leute wärmen, nicht die Bretter bleichen */ this.lampenIn.push(...this.lampen.filter((l) => !this.fehlt('huette' + l.nr))); }
  },
};
