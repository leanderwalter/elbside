// Gemeinsames Zeitkonto je Bild für alles, was unterwegs gebaut, eingehängt oder hochgeladen wird (Häuser, Straßen, Wahrzeichen, Pflanzen, Möbel, Autos, Gelände, Schilder).
// Zusammen höchstens MS Millisekunden und KB Kilobyte neue Puffer je Bild. Wollen mehrere im selben Bild, kommen sie nacheinander dran; wer leer ausgeht, ist im nächsten Bild vorn.
//   takt.darf(ctx, wer, ms, kb = 0) -> bool     ein unteilbares Stück (geschätzte Dauer): true = jetzt tun, danach mit nimm() die echte Zeit buchen
//   takt.zeit(ctx, wer, wunsch) -> ms           Arbeit in Scheiben: so lange darf in diesem Bild gearbeitet werden (0 = gar nicht), danach nimm()
//   takt.nimm(ctx, ms, kb = 0)                  verbrauchte Zeit buchen, auch von Arbeit, die nicht warten kann (dann ohne darf/zeit)
//   takt.gross(objekt) -> kB                    Größe aller Zahlenfelder darin
//   takt.frei(ctx) -> bool                      niemand fährt: Ladebild (keine Grenze) oder Menü (MENUE ms je Bild, damit Kameraflug und Knöpfe flüssig bleiben)
// Niemand verhungert: Wer sechs Bilder (darf: dreizehn) vergeblich gefragt hat, bekommt sein Stück auch bei vollem Konto. Das gilt nur, wer in jedem Bild fragt: Nach drei Bildern Pause ist der Platz in der Schlange weg.
// Dauern die Bilder lang (belegte Karte, langsamer Rechner), wächst das Konto mit: Sonst bliebe je Sekunde nur ein Bruchteil der Arbeitszeit, und Stadtplan, Schilder, Häuser kämen eine halbe Minute zu spät. lang = 1 (ab 30 Bildern je Sekunde; mit „Strom sparen“ ab 60, dort sind 30 gewollt und es ist Luft) bis LANG, nach dem kürzesten der letzten vier Bilder.
// Wer etwas braucht, bevor der Spieler dort ankommt (Kollisionskörper), fragt nicht, sondern bucht nur.
const MS = 4, KB = 2500, EILE = 9, MENUE = 6, LANG = 3, JUNG = 24; // JUNG: so viele Bilder nach dem Losfahren gibt es nur die Hälfte, da stellen sich Schwalbe, Anzeigen und Ton gerade auf. EILE: kurz nach einem Ortswechsel mehr je Bild, damit die Stadt schnell steht

export const takt = {
  f: -1, t: -1e9, ms: 0, kb: 0, grenze: MS, eil: 0, jung: 0, spielt: false, lang: 1, dauer: [16, 16, 16, 16], x: NaN, z: NaN, wart: new Map(),
  /** neues Bild? Dann Konto leeren (auch nach 40 ms ohne neue Bildnummer, etwa in Prüfskripten) */
  _bild(ctx) {
    const f = ctx.time?.frame ?? 0, t = performance.now(); if (f === this.f && t - this.t < 40) return; if (f > this.f && this.f >= 0) { this.dauer.shift(); this.dauer.push((t - this.t) / (f - this.f)); this.lang = Math.min(LANG, Math.max(1, Math.min(...this.dauer) / (ctx.time.soll === 30 ? 17 : 33))); } const p = ctx.camera?.position;
    if (p) { if (Math.abs(p.x - this.x) + Math.abs(p.z - this.z) > 60) this.eil = 90; this.x = p.x; this.z = p.z; } if (this.spielt !== !!ctx.playing) { this.spielt = !!ctx.playing; if (ctx.booted && ctx.playing) this.jung = JUNG; } if (this.jung > 0) this.jung--; else if (this.eil > 0) this.eil--;
    this.f = f; this.t = t; this.ms = this.kb = 0; this.grenze = !ctx.booted ? 1e6 : (this.jung ? MS / 2 : this.eil ? EILE : ctx.playing === false ? MENUE : MS) * this.lang;
    for (const [k, w] of this.wart) if (f - w.zu > 3 || w.zu > f) this.wart.delete(k);
  },
  frei(ctx) { return !ctx.booted || ctx.playing === false; },
  /** Zeit und Kilobyte, die Leute vor mir in der Schlange noch bekommen (nur wer schon in einem früheren Bild leer ausging) */
  _vor(wer, f) { let ms = 0, kb = 0, n = 0; for (const [k, w] of this.wart) { if (k === wer) break; if (w.seit < f) { ms += w.ms; kb += w.kb; n++; } } this._vkb = kb; this._vn = n; return ms; },
  _hinten(wer, ms, kb, f) { const w = this.wart.get(wer); if (w) { w.zu = f; w.ms = ms; w.kb = kb; } else this.wart.set(wer, { seit: f, zu: f, ms, kb }); },
  darf(ctx, wer, ms = 1, kb = 0) {
    this._bild(ctx); const f = this.f, v = this._vor(wer, f), leer = this.ms < 1 && this.kb < 500 && !this._vn; // ein großes Stück allein: Kleinkram (Bäume sortieren) darf schon gelaufen sein
    if (leer || this.ms + v + ms <= this.grenze && (!ctx.booted || this.kb + this._vkb + kb <= KB * this.lang) || f - (this.wart.get(wer)?.seit ?? f) > 12) { this.wart.delete(wer); return true; }
    this._hinten(wer, Math.min(ms, MS), Math.min(kb, KB), f); return false;
  },
  zeit(ctx, wer, wunsch) {
    this._bild(ctx); const f = this.f; let r = this.grenze - this.ms - this._vor(wer, f); if (f - (this.wart.get(wer)?.seit ?? f) > 5) r = Math.max(r, 1); if (r >= .3) { this.wart.delete(wer); return Math.min(wunsch * this.lang, r); }
    this._hinten(wer, Math.min(wunsch, 1.5), 0, f); return 0;
  },
  nimm(ctx, ms, kb = 0) { this._bild(ctx); this.ms += ms; this.kb += kb; },
  /** ist das Konto für neue Puffer in diesem Bild leer? */
  voll() { return this.kb >= KB * this.lang && this.grenze < 1e6; },
  /** Kilobyte aller Zahlenfelder in einem Objekt (Post vom Worker, Attribute einer Geometrie) */
  gross(o, tief = 3) { if (!o || typeof o !== 'object') return 0; if (ArrayBuffer.isView(o)) return o.byteLength / 1000; if (!tief || Array.isArray(o) && typeof o[0] !== 'object') return 0; let n = 0; for (const k in o) n += this.gross(o[k], tief - 1); return n; },
};
