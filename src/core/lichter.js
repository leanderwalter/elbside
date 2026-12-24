// Lichterzahl der Spielszene. three.js backt die Zahl der Lichter in jedes Grafikprogramm: Ein einziges Licht mehr übersetzt alle beleuchteten Materialien neu, am Block, mitten im Bild (gemessen 20 bis 60 s Stillstand).
// Darum gleicht dieses Konto vor jedem Bild aus, wenn jemand (Minispiel, Geschichte) ein eigenes PointLight oder SpotLight in die Szene hängt:
//   1. Tausch: Für jedes fremde Licht pausiert eines vom Grundbestand (Straßenlaternen am Spieler, Scheinwerfer). Die Zahl bleibt gleich, nichts wird übersetzt. Ist das fremde weg, leuchtet das alte wieder.
//   2. Geht das nicht auf (Licht mit Schatten, mehr Lichter als da sind), gilt eine neue Lichtlage. gfx/programme.js übersetzt dafür nebenher statt am Block, und je Lage wird gemerkt, was fertig ist: zurück geht es ohne Warten.
// Wer ein Spiel baut, muss nichts tun. main.js ruft bild() vor jedem Bild auf, runner.js wartet hinter der Blende.
const ART = (l) => l.isPointLight ? 'p' : l.isSpotLight ? 's' : l.isDirectionalLight ? 'd' : l.isHemisphereLight ? 'h' : l.isRectAreaLight ? 'r' : '';

export class Lichter {
  constructor(ctx) { this.ctx = ctx; this.grund = null; this.fremd = []; this.leih = []; this.kennt = new WeakSet(); this.lage = this.erste = ''; this.kennen = new Map(); this.n = 0; /** Zeitpunkt der letzten Lage, die es vorher noch nie gab */ this.neuAb = -1e9; }
  /** nach dem Aufbau der Welt: Was jetzt da ist, ist der Grundbestand */
  fest() {
    const { scene, renderer: r, programme: P } = this.ctx, ich = this; this.grund = []; scene.traverse((o) => { if (o.isLight) this.grund.push(o); }); for (const o of scene.children) this.kennt.add(o); this.lage = this.erste = this._lage(); if (!P?.kann) return;
    const malen = r.renderBufferDirect, los = P._los.bind(P);
    r.renderBufferDirect = (kamera, szene, geo, m, o, gruppe) => { if (ich.lagen && (szene === scene || szene === null) && (m.glLage ?? ich.erste) !== ich.lage) ich._tausche(m); malen(kamera, szene, geo, m, o, gruppe); };
    P._los = (e) => { if (ich.lagen && !e.pass) ich._tausche(e.m); los(e); };
  }
  /** kommt etwas Neues mit Licht in die Szene (runner.js: g.add), gleich ausgleichen statt erst im nächsten Bild */
  dazu(o) { let n = 0; o?.traverse?.((q) => { if (q.isLight) n++; }); if (n) this.bild(true); }
  _an(l) { for (let o = l; o; o = o.parent) { if (!o.visible) return false; if (o === this.ctx.scene) return true; } return false; }
  _suche(o) { o.traverse((l) => { if (l.isLight && !this.grund.includes(l) && !this.fremd.includes(l)) this.fremd.push(l); }); }
  /** Kurzform der Lichterzahl, etwa „d2 dS2 h1 p3 s1“ (S = mit Schatten). weg: {p, s} so viele denkt sie sich fort */
  _lage(weg = null) { const z = {}; for (const l of [...this.grund, ...this.fremd]) if ((l.layers.mask || weg) && this._an(l)) { const a = ART(l); z[a] = (z[a] ?? 0) + 1; if (l.castShadow) z[a + 'S'] = (z[a + 'S'] ?? 0) + 1; } if (weg) for (const a in weg) z[a] -= weg[a]; return Object.keys(z).filter((k) => z[k] > 0).sort().map((k) => k + z[k]).join(' '); }
  /** vor jedem Bild */
  bild(sofort = false) {
    if (!this.grund) return; const { scene, minigames } = this.ctx, g = minigames?.active, K = this.kennt; for (const o of scene.children) if (!K.has(o)) { K.add(o); this._suche(o); }
    if (g && (sofort || !g.running || ++this.n % 20 === 0)) this._suche(g.root); if (!this.fremd.length && !this.leih.length && !this.lagen) return;
    if (this.fremd.length) this.fremd = this.fremd.filter((l) => { for (let o = l; o; o = o.parent) if (o === scene) return true; for (let o = l; o; o = o.parent) K.delete(o); return false; });
    const tausch = {}; for (const a of ['p', 's']) tausch[a] = Math.min(this.fremd.filter((l) => ART(l) === a && this._an(l)).length, this.grund.filter((l) => ART(l) === a && this._an(l)).length);
    const ziel = this._lage(tausch), lohnt = ziel === this.erste || this.kennen.has(ziel); // nur tauschen, wenn dadurch eine Lage herauskommt, die schon übersetzt ist
    for (const a of ['p', 's']) { const weg = this.leih.filter((e) => ART(e.l) === a), n = lohnt ? tausch[a] : 0; while (weg.length > n) this._zurueck(weg.pop()); for (let k = weg.length; k < n; k++) if (!this._leihe(a)) break; }
    const neu = this._lage(); if (neu !== this.lage) this._wechsel(neu);
  }
  _leihe(a) {
    const L = this.ctx.furniture?.licht; if (a === 'p' && L?.echt?.length && this._an(L.echt.at(-1))) { const l = L.echt.pop(), u = L.u?.uEcht?.value?.[L.echt.length]; if (u) u.z = 0; this.leih.push({ l, echt: L.echt }); l.layers.mask = 0; return true; } // Laterne am Spieler: ihr gemalter Lichtkreis am Boden bleibt
    const l = this.grund.find((q) => ART(q) === a && q.layers.mask && this._an(q)); if (!l) return false; this.leih.push({ l }); l.layers.mask = 0; return true;
  }
  _zurueck(e) { this.leih.splice(this.leih.indexOf(e), 1); e.l.layers.mask = 1; if (e.echt) { e.l.intensity = 0; e.l.userData = { an: null, k: 0 }; e.echt.push(e.l); } }
  _wechsel(neu) {
    const P = this.ctx.programme, alt = this.lage; this.lage = neu; this.lagen = true; if (!P?.kann) return; this.kennen.set(alt, P.kenne); if (!this.kennen.has(neu)) { this.kennen.set(neu, new Set()); this.neuAb = performance.now(); } P.kenne = this.kennen.get(neu); P.lagenNr++; // auch Zusammengehörendes (programme.ding) prüft sich neu
    for (const k of ['offen', 'neu', 'reihe']) P[k] = P[k].filter((e) => { if (e.pass) return true; e.m.glWart &= ~e.b; return false; }); // was für die alte Lage unterwegs war, fragt neu an, sobald es wieder gebraucht wird
  }
  /** Fertig-Zeichen eines Materials gehören zu einer Lage. Das gilt auch für unbeleuchtete und Schattenmaterialien: three.js führt die Lichterzahl bei jedem im Schlüssel und übersetzt neu, sobald sich sonst etwas ändert */
  _tausche(m) { const alt = m.glLage ?? this.erste; if (alt === this.lage) return; (m.glVon ??= {})[alt] = m.glDa; m.glDa = m.glVon[this.lage] ?? 0; m.glWart = 0; m.glLage = this.lage; }
  /** gab es gerade eine Lage zum ersten Mal? Dann braucht das Übersetzen länger */
  get frisch() { return performance.now() - this.neuAb < 30e3; }
}
