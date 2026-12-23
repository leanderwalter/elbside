// Ton für "glocken": alle Klänge einmal vorgerechnet, abgespielt auf die Abtastung genau nach der Uhr des AudioContext. Dazu die Lieduhr, auf die auch Bild und Tastendruck hören.
const TAU = Math.PI * 2, mtof = (m) => 440 * 2 ** ((m - 69) / 12), warte = (ms) => new Promise((r) => setTimeout(r, ms));
/** Sinus mit Abklingzeit t60 dazurechnen (schnelle Drehung statt Math.sin) */
function teilton(o, sr, f, amp, t60, ph = 0) { if (f > sr * .45) return; const w = TAU * f / sr, k = Math.exp(-6.91 / (t60 * sr)), c = Math.cos(w) * k, s = Math.sin(w) * k; let x = amp * Math.sin(ph), y = amp * Math.cos(ph); const n = Math.min(o.length, Math.ceil(t60 * 1.15 * sr)); for (let i = 0; i < n; i++) { o[i] += x; const q = x * c + y * s; y = y * c - x * s; x = q; } }
/** Dauerton aus Obertönen, nahtlos über 2 s (Frequenz auf halbe Hertz gerundet, Rest macht die Abspielrate) */
function dauerton(sr, f0, obert, neben = []) { const o = new Float32Array(sr * 2), f = Math.round(f0 * 2) / 2; for (const [d, g] of [[0, 1], ...neben]) obert.forEach((a, i) => { const F = (f + d) * (i + 1); if (a && F < sr * .42) { const w = TAU * F / sr, c = Math.cos(w), s = Math.sin(w), p = i * 1.7 + d; let x = a * g * Math.sin(p), y = a * g * Math.cos(p); for (let k = 0; k < o.length; k++) { o[k] += x; const q = x * c + y * s; y = y * c - x * s; x = q; } } }); return { o, f }; }
const norm = (o, z = .9) => { let m = 1e-6; for (const v of o) m = Math.max(m, Math.abs(v)); for (let i = 0; i < o.length; i++) o[i] *= z / m; return o; };
let saat = 7; const zuf = () => { saat = saat * 1664525 + 1013904223 >>> 0; return saat / 2147483648 - 1; };
/** gefiltertes Rauschen mit Hüllkurve e(t); f Mitte, q Güte, art 0 tief 1 band 2 hoch */
function rausch(o, sr, f, q, art, amp, e, ab = 0) { const g = Math.tan(Math.PI * Math.min(f, sr * .45) / sr), k = 1 / q, a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2; let i1 = 0, i2 = 0; for (let i = Math.round(ab * sr), n = 0; i < o.length; i++, n++) { const v0 = zuf(), v3 = v0 - i2, v1 = a1 * i1 + a2 * v3, v2 = i2 + a2 * i1 + a3 * v3; i1 = 2 * v1 - i1; i2 = 2 * v2 - i2; o[i] += (art === 0 ? v2 : art === 1 ? v1 * k : v0 - k * v1 - v2) * amp * e(n / sr); } }
const ab = (t60) => (t) => Math.exp(-6.91 * t / t60);
const GLOCKE = [[.5, .3, 1], [.5015, .12, .95], [1, .85, .8], [1.0022, .3, .75], [1.19, .26, .5], [1.5, .16, .36], [2, .95, .42], [2.004, .3, .4], [2.52, .2, .2], [2.67, .16, .18], [3.01, .36, .22], [4.17, .22, .13], [5.43, .13, .08], [6.8, .07, .05]];

export class Klang {
  constructor(ac, out, eigen = false) { this.ac = ac; this.out = out; this.eigen = eigen; this.t0 = null; this.versatz = null; this.lage = [1, 0, 0, 0]; this.zeiger = 0; this.stimmen = []; }
  /** holt AudioContext und Ausgang aus dem Tonsystem des Spiels; ohne Tonsystem ein eigener */
  static async hole(g) {
    let da = null; const A = g.ctx.audio;
    try { A.resume?.(); A.register?.('glocken-strom', (ac, out) => { da = { ac, out }; return { stop() {} }; }); const h = A.play('glocken-strom', { loop: true, vol: 1 }); g.off.push(() => h?.stop?.()); for (let i = 0; i < 12 && !da; i++) await warte(25); } catch (e) { console.warn('[glocken] Tonsystem', e); }
    if (da?.ac?.createGain && da.out?.context === da.ac) return new Klang(da.ac, da.out);
    const ac = new AudioContext({ latencyHint: 'interactive' }), v = ac.createGain(); v.gain.value = g.ctx.settings?.volume ?? .8; v.connect(ac.destination); return new Klang(ac, v, true);
  }
  async lade(pause = () => warte(0)) {
    const { ac } = this, sr = ac.sampleRate, P = this.puffer = {}, buf = (o) => { const b = ac.createBuffer(1, o.length, sr); b.copyToChannel(o, 0); return b; };
    P.glocke = []; for (let m = 61; m <= 88; m += 3) { const f = mtof(m), o = new Float32Array(sr * 3.4 | 0), T = 4.6 * 2 ** (-(m - 60) / 22); for (const [r, a, t] of GLOCKE) teilton(o, sr, f * r, a * (r < .6 ? 1 : 1), T * t, r * 2); rausch(o, sr, 3200, .8, 1, .5, ab(.025)); const n = sr * .3; for (let i = 0; i < n; i++) o[o.length - 1 - i] *= i / n; P.glocke.push({ m, b: buf(norm(o)) }); if (m % 9 === 1) await pause(); }
    { const o = new Float32Array(sr * 6), f = mtof(48); for (const [r, a, t] of GLOCKE) teilton(o, sr, f * r, a * (r < .6 ? 2 : r > 3 ? .55 : 1), 8 * t, r); teilton(o, sr, f * .5, .5, 8, 1); rausch(o, sr, 900, .7, 1, .7, ab(.05)); const n = sr * .8; for (let i = 0; i < n; i++) o[o.length - 1 - i] *= i / n; P.auguste = buf(norm(o)); }
    await pause();
    const dauer = (name, basen, ob, neben) => { P[name] = basen.map((m) => { const { o, f } = dauerton(sr, mtof(m), ob, neben); return { f, m, b: buf(norm(o, .8)) }; }); };
    dauer('orgel', [43, 55, 67], [1, .5, .22, .3, .06, .1, .02, .07]); dauer('tuba', [36, 45], [1, .85, .6, .42, .26, .14, .07, .03]); await pause();
    dauer('akko', [55, 64, 73], [1, .7, .75, .4, .45, .3, .28, .14, .14, .08, .06, .04], [[1.5, .8], [-1, .5]]); dauer('floete', [76, 88], [1, .18, .1, .02]); await pause();
    dauer('chor', [57, 64, 71], [.9, .75, 1, .55, .16, .09, .12, .1, .04], [[2.5, .85], [-2, .75], [4.5, .45]]); await pause(); // viele Kehlen, ein offenes A
    const schlag = (name, sek, f) => { const o = new Float32Array(sr * sek | 0); f(o); P[name] = buf(norm(o)); }, fall = (o, f0, f1, tau, t60, a = 1) => { let p = 0; for (let i = 0; i < o.length; i++) { const t = i / sr; p += TAU * (f1 + (f0 - f1) * Math.exp(-t / tau)) / sr; o[i] += a * Math.sin(p) * Math.exp(-6.91 * t / t60) * Math.min(1, t * 900); } };
    schlag('klatsch', .3, (o) => { for (const t of [0, .011, .021, .034]) rausch(o, sr, 1250, 1.1, 1, 1, ab(t > .03 ? .17 : .03), t); });
    schlag('schelle', .35, (o) => { rausch(o, sr, 7200, .8, 2, .8, ab(.16)); for (const f of [5230, 6710, 8120, 9340]) teilton(o, sr, f, .22, .22, f); });
    schlag('trommel', .28, (o) => { fall(o, 260, 180, .02, .14, .8); rausch(o, sr, 2600, .6, 2, .75, ab(.17)); });
    schlag('pauke', .7, (o) => { fall(o, 130, 62, .035, .5); rausch(o, sr, 900, .7, 0, .5, ab(.04)); });
    schlag('becken', 2.4, (o) => { rausch(o, sr, 5200, .7, 2, .8, ab(1.7)); for (let i = 0; i < 9; i++) teilton(o, sr, 3100 + i * 733, .1, 1.2, i); });
    schlag('klack', .09, (o) => { teilton(o, sr, 890, .9, .05); teilton(o, sr, 2150, .5, .03); rausch(o, sr, 3000, .8, 1, .7, ab(.015)); });
    schlag('stumpf', .16, (o) => { teilton(o, sr, 233, 1, .12); teilton(o, sr, 415, .6, .08); rausch(o, sr, 700, .8, 1, .6, ab(.04)); });
    schlag('knarz', .5, (o) => { let p = 0; for (let i = 0; i < o.length; i++) { const t = i / sr; p += (34 + 26 * Math.sin(t * 7)) / sr; if (p > 1) { p -= 1; for (let k = 0; k < 260 && i + k < o.length; k++) o[i + k] += Math.sin(k * .16) * Math.exp(-k / 60) * Math.sin(Math.PI * t / .5); } } });
    schlag('zapfen', .12, (o) => { teilton(o, sr, 1318, 1, .09); teilton(o, sr, 2637, .35, .05); });
    const n = sr * 1.5 | 0, hall = ac.createBuffer(2, n, sr); for (let c = 0; c < 2; c++) { const h = hall.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const t = i / sr; lp += (zuf() - lp) * (.6 - t * .3); h[i] = lp * Math.exp(-t * 4.2) * (t < .012 ? t / .012 : 1); } }
    this.haupt = ac.createGain(); this.haupt.gain.value = .85; const komp = this.komp = ac.createDynamicsCompressor(); komp.threshold.value = -14; komp.ratio.value = 4; komp.attack.value = .004; komp.release.value = .18; this.haupt.connect(komp); komp.connect(this.out);
    this.hall = ac.createConvolver(); this.hall.buffer = hall; this.hallG = ac.createGain(); this.hallG.gain.value = .32; this.hall.connect(this.hallG); this.hallG.connect(this.haupt);
    this.gl = ac.createGain(); this.gl.gain.value = .62; this.gl.connect(this.haupt); this.gl.connect(this.hall); this.#strom();
  }
  /** Begleitung hängt an einem eigenen Strang, damit eine Pause sie sofort abschneiden kann */
  #strom() { const { ac } = this, alt = this.strom; if (alt) { alt.gain.setTargetAtTime(0, ac.currentTime, .02); setTimeout(() => alt.disconnect(), 400); } const s = this.strom = ac.createGain(); s.gain.value = 1; s.connect(this.haupt); const h = ac.createGain(); h.gain.value = .35; s.connect(h); h.connect(this.hall); this.lagen = this.lage.map((v) => { const g = ac.createGain(); g.gain.value = v; g.connect(s); return g; }); }
  /** welche Lagen der Begleitung klingen (0..1 je Lage) */
  setzeLagen(v, tau = .25) { v.forEach((x, i) => { if (Math.abs(x - this.lage[i]) > .004) { this.lage[i] = x; this.lagen[i].gain.setTargetAtTime(x, this.ac.currentTime, tau); } }); }

  // --- Uhr: ref() ist die Zeit des AudioContext, die man gerade HÖRT (Ausgabeverzögerung eingerechnet). Steht der Ton, läuft die Rechneruhr weiter. ---
  #ref(perf, hart = false) {
    const { ac } = this, laeuft = ac.state === 'running'; let v;
    if (laeuft) { const ts = ac.getOutputTimestamp?.(), hw = ts && ts.contextTime > 0 && ts.performanceTime > 0 ? ts.contextTime - ts.performanceTime / 1000 : null, sw = ac.currentTime - performance.now() / 1000 - (ac.outputLatency || ac.baseLatency || .01); v = hw != null && Math.abs(hw - sw) < .35 ? hw : sw; } else v = 0;
    if (laeuft !== this.lief) { const alt = this.versatz; this.versatz = v; if (this.t0 != null && alt != null) this.t0 += v - alt; this.lief = laeuft; } // Uhrwechsel ohne Sprung im Lied
    else if (hart) this.versatz = v; else if (Math.abs(v - this.versatz) > .06) { if ((this.sprung = (this.sprung ?? 0) + 1) > 4) { this.versatz = v; this.sprung = 0; } } else { this.sprung = 0; this.versatz += (v - this.versatz) * .04; }
    return perf / 1000 + this.versatz;
  }
  hand = null; // Prüfstand: feste Liedzeit statt Uhr
  /** Liedzeit, die um perf (performance.now, auch e.timeStamp) zu hören war */
  lied(perf = performance.now()) { if (this.hand != null) return this.hand; if (this.pauseT != null) return this.pauseT; return this.t0 == null ? -9 : this.#ref(perf) - this.t0; }
  /** Lied so starten, dass in `vor` Sekunden Liedzeit 0 ist */
  starte(lied, vor) { this.L = lied; this.hand = null; this.zeiger = 0; this.pauseT = null; this.t0 = this.#ref(performance.now(), true) + vor; }
  /** anhalten: Begleitung weg, Zeit merken (T: zuletzt sicher gehörte Liedzeit) */
  halt(T) { if (this.t0 == null || this.pauseT != null) return; this.pauseT = T ?? this.lied(); this.#strom(); while (this.zeiger > 0 && this.L.begleitung[this.zeiger - 1].t > this.pauseT) this.zeiger--; }
  /** weiter, `rueck` Sekunden vorher einsetzen */
  weiter(rueck = 1.2) { if (this.pauseT == null) return; const T = this.pauseT - rueck; this.pauseT = null; this.t0 = this.#ref(performance.now(), true) - T; for (let i = 0; i < 3; i++) this.schlag('zapfen', this.t0 + T + (i + .15) * rueck / 3, .5); }
  /** Begleitung bis kurz voraus einreihen; jedes Bild aufrufen */
  plane() { if (!this.L || this.pauseT != null || this.t0 == null || !this.lief) return; const ac = this.ac, bis = ac.currentTime + .22 - this.t0, B = this.L.begleitung; while (this.zeiger < B.length && B[this.zeiger].t < bis) { const e = B[this.zeiger++], T = this.t0 + e.t; if (T < ac.currentTime - .12) continue; this.#ton(e, Math.max(T, ac.currentTime)); } }
  /** der Platz singt den getroffenen Ton mit, eine Oktave tiefer */
  chor(m, liedT, d, vol = 1) { const { ac } = this; if (!this.puffer?.chor || ac.state !== 'running' || this.t0 == null) return; m -= 12; let p = this.puffer.chor[0]; for (const x of this.puffer.chor) if (Math.abs(x.m - m) < Math.abs(p.m - m)) p = x; const s = this.#quelle(p.b, mtof(m) / p.f, true), g = ac.createGain(), T = Math.max(ac.currentTime + .005, this.t0 + liedT), E = T + Math.max(.16, d * .92); g.gain.value = 0; g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(vol * .3, T + .07); g.gain.setValueAtTime(vol * .3, E); g.gain.linearRampToValueAtTime(0, E + .2); s.connect(g); g.connect(this.haupt); g.connect(this.hall); s.start(T, (zuf() + 1) * .4); s.stop(E + .25); }
  endeLied() { this.L = null; }

  #quelle(b, rate, loop) { const s = this.ac.createBufferSource(); s.buffer = b; s.playbackRate.value = rate; s.loop = !!loop; return s; }
  #ton(e, T) {
    const ziel = this.lagen[e.lage], G = { orgel: .16, tuba: .3, akko: .34, floete: .2, klatsch: .46, schelle: .5, trommel: .42, pauke: .42, becken: .32 }[e.inst] ?? .3;
    if (this.puffer[e.inst] && !Array.isArray(this.puffer[e.inst])) return this.schlag(e.inst, T, e.v * G / .5, ziel, .97 + Math.abs(zuf()) * .06);
    const l = this.puffer[e.inst]; let p = l[0]; for (const x of l) if (Math.abs(x.m - e.m) < Math.abs(p.m - e.m)) p = x; const s = this.#quelle(p.b, mtof(e.m) / p.f, true), g = this.ac.createGain(), a = { orgel: .045, tuba: .018, akko: .012, floete: .03 }[e.inst], r = { orgel: .16, tuba: .07, akko: .05, floete: .08 }[e.inst], v = e.v * G; s.loopStart = 0; s.loopEnd = p.b.duration;
    g.gain.value = 0; g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(v, T + a); const E = T + Math.max(a + .01, e.d); if (e.inst === 'tuba' || e.inst === 'akko') g.gain.linearRampToValueAtTime(v * .62, E); else g.gain.setValueAtTime(v, E); g.gain.linearRampToValueAtTime(0, E + r); s.connect(g); g.connect(ziel); s.start(T, (zuf() + 1) * .4); s.stop(E + r + .02);
  }
  /** einzelner Schlag; t in Zeit des AudioContext (null = sofort) */
  schlag(name, t = null, vol = .5, ziel = this.haupt, rate = 1) { const b = this.puffer?.[name]; if (!b || this.ac.state !== 'running') return; const s = this.#quelle(b, rate), g = this.ac.createGain(); g.gain.value = vol * .5; s.connect(g); g.connect(ziel); s.start(Math.max(this.ac.currentTime, t ?? 0)); }
  /** Glocke anschlagen. liedT: Notenzeit; wer zu früh zieht, bekommt den Ton trotzdem genau auf den Schlag (höchstens 60 ms warten). -> Stimme zum Dämpfen */
  glocke(m, { liedT = null, vol = 1, pan = 0, auguste = false } = {}) {
    const { ac } = this; if (!this.puffer || ac.state !== 'running') return null; const jetzt = ac.currentTime + .001; let T = liedT == null || this.t0 == null ? jetzt : Math.max(jetzt, Math.min(jetzt + .06, this.t0 + liedT)); if (liedT != null && this.t0 != null && this.t0 + liedT > jetzt + .2) T = this.t0 + liedT; // weit voraus geplante Töne (Nachläufer, Wirbel)
    let s; if (auguste) s = this.#quelle(this.puffer.auguste, 2 ** ((m - 48) / 12)); else { let p = this.puffer.glocke[0]; for (const x of this.puffer.glocke) if (Math.abs(x.m - m) < Math.abs(p.m - m)) p = x; s = this.#quelle(p.b, 2 ** ((m - p.m) / 12)); }
    const g = ac.createGain(), P = ac.createStereoPanner(); g.gain.value = vol * (auguste ? .5 : .64 * 2 ** (-(m - 60) / 40)); P.pan.value = pan; s.connect(g); g.connect(P); P.connect(this.gl); s.start(T); return { daempfe: (tau = .06) => g.gain.setTargetAtTime(0, Math.max(T, ac.currentTime), tau) };
  }
  ende() { const { ac } = this; if (this.haupt) { this.haupt.gain.setTargetAtTime(0, ac.currentTime, .15); setTimeout(() => { this.komp.disconnect(); this.haupt.disconnect(); if (this.eigen) ac.close().catch(() => {}); }, 900); } else if (this.eigen) ac.close().catch(() => {}); this.L = null; this.t0 = null; }
}
