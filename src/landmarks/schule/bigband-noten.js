// Zwei selbst geschriebene Stücke für die Schul-Big-Band im Tulpenturm, als reine Daten: „Linoleum in B“ (Blues, zwölf Takte) und „Streusalz“ (Winterstück, d-Moll, Form AABA). Kein three.js, kein Web Audio:
// Der Klangrechner (bigband-klang.js) macht daraus Ton, die Figuren (raum-bigband.js) lesen dieselben Noten ab. Darum passen Finger, Züge und Stöcke zum Klang.
//   STUECKE[id] = { name, bpm, takte, dauer, stimmen: { alt: [{ t, d, m, v, k }], … }, drums: [{ t, art, v }], stellen: [{ t, name }], akkorde }
//     t Beginn und d Länge in Sekunden, m MIDI (klingend), v Stärke 0..1, k Artikulation: '' | '.' kurz | "'" fällt ab | '^' von unten | '?' kiekst
//   zeit(S, schlag)     Schlag (ab 0) -> Sekunden, mit Swing · schlag(S, t) zurück, gleichmäßig gezählt
export const LEUTE = ['alt', 'tenor', 'bari', 'klar', 'tr1', 'tr2', 'po1', 'po2', 'tuba', 'bass', 'klavier', 'drums'];
const NAME = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, midi = (s) => { const m = /^([A-G])([#b]?)(-?\d)$/.exec(s); if (!m) throw new Error('Note ' + s); return 12 * (+m[3] + 1) + NAME[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };
const AKK = { 7: [0, 4, 7, 10], '6': [0, 4, 7, 9], m7: [0, 3, 7, 10], m6: [0, 3, 7, 9], o: [0, 3, 6, 9], h: [0, 3, 6, 10], 13: [0, 4, 9, 10], '7b9': [1, 4, 7, 10] };
/** 'Bb7' -> { w: Grundton 0..11, s: Töne 0..11 } */
const akkord = (n) => { const m = /^([A-G][#b]?)(.*)$/.exec(n), w = midi(m[1] + '4') % 12; return { n, w, s: AKK[m[2]].map((v) => (w + v) % 12) }; };
const TIEF = { po1: 63, po2: 61, bari: 52 }; // darüber spielt die Stimme eine Oktave tiefer
const SWING = .645; // so weit hinten liegt das zweite Achtel (0,5 = gerade)
const schwung = (b) => { const g = Math.floor(b), f = b - g; return g + (f < .5 ? f * 2 * SWING : SWING + (f - .5) * 2 * (1 - SWING)); };
export const zeit = (S, b) => schwung(b) * 60 / S.bpm;
export const schlag = (S, t) => t * S.bpm / 60;
const zufall = (a) => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/** Takte in Achteln: 'F4:1 _:2 G4:3!' ! = betont, dahinter Artikulation */
const lies = (zeilen) => { const o = []; zeilen.forEach((z, i) => { let e = 0; for (const w of z.trim().split(/\s+/)) { const m = /^(_|[A-G][#b]?\d):(\d)(!?)([.'^?]?)$/.exec(w); if (!m) throw new Error('Takt ' + i + ': ' + w); if (m[1] !== '_') o.push({ b: i * 4 + e / 2, l: +m[2] / 2, m: midi(m[1]), v: m[3] ? 1 : .78, k: m[4] }); e += +m[2]; } if (e !== 8) throw new Error('Takt ' + i + ' hat ' + e + ' Achtel: ' + z); }); return o; };

class Satz {
  constructor(name, bpm, takte, saat) { this.name = name; this.bpm = bpm; this.takte = takte; this.roh = Object.fromEntries(LEUTE.map((l) => [l, []])); this.akk = []; this.schlagzeug = []; this.stellen = []; this.r = zufall(saat); }
  /** Akkorde ab Takt n, je Takt 'X' oder 'X Y' */
  harmonie(n, L) { L.forEach((z, i) => { const p = z.split(' ').map(akkord); for (let b = 0; b < 4; b++) this.akk[(n + i) * 4 + b] = p[Math.min(p.length - 1, Math.floor(b * p.length / 4))]; }); }
  bei(b) { return this.akk[Math.max(0, Math.min(this.akk.length - 1, Math.floor(b + .26)))]; }
  /** Stimme schreiben: wer, ab Takt n, Zeilen, Versatz in Halbtönen */
  setze(wer, n, L, { hoch = 0, v = 1 } = {}) { for (const e of lies(L)) this.roh[wer].push({ ...e, b: e.b + n * 4, m: e.m + hoch, v: e.v * v }); }
  /** Satz: die Oberstimme bekommt darunter der Reihe nach Akkordtöne; {tief: true} = eine Oktave unter der Oberstimme */
  satz(wer, n, L, o = {}) {
    for (const e of lies(L)) { const A = this.bei(e.b + n * 4), alle = o.ein; let m = e.m; wer.forEach((w, i) => { if (i && !alle) { let q = m - (i === 1 ? 3 : 2); while (!A.s.includes((q % 12 + 12) % 12) && m - q < 6) q--; m = q; } const t = o.tief?.includes(w) ? e.m - 12 : alle ? e.m - (o.oktav?.[w] ?? 0) : m; this.roh[w].push({ ...e, b: e.b + n * 4, m: t - (t > (TIEF[w] ?? 99) ? 12 : 0), v: e.v * (o.v ?? 1) * (i ? .88 : 1) }); }); }
  }
  /** liegende Töne je Takt: Terz und Septime für zwei tiefe Stimmen */
  liegen(wer, n, takte, { v = .42, lage = 50 } = {}) { let alt = [lage, lage + 6]; for (let i = 0; i < takte; i++) for (const h of [0, 2]) { const A = this.bei((n + i) * 4 + h), B = this.bei((n + i) * 4 + 0); if (h && A === B) continue; const lang = !h && this.bei((n + i) * 4 + 2) !== A ? 2 : 4; const z = [A.s[1], A.s[3]].map((t, j) => { let m = alt[j]; while ((m % 12 + 12) % 12 !== t) m++; return m - alt[j] > 6 ? m - 12 : m; }); alt = z; wer.forEach((w, j) => this.roh[w].push({ b: (n + i) * 4 + h, l: h ? 2 : lang, m: z[j % 2] + (j > 1 ? 12 : 0), v, k: '' })); } }
  /** Laufender Bass: Grundton, Akkordtöne, Leitton zum nächsten Takt */
  laufen(n, takte, { v = .8 } = {}) {
    const r = this.r; let m = 36; for (let i = 0; i < takte; i++) for (let b = 0; b < 4; b++) { const B = (n + i) * 4 + b, A = this.bei(B), N = this.bei(B + 1), neu = b === 0 || A !== this.bei(B - 1), nahe = (t) => { let q = m - 6; while ((q % 12 + 12) % 12 !== t) q++; while (q < 29) q += 12; while (q > 46) q -= 12; return q; }; if (neu) m = nahe(A.w); else if (N !== A || b === 3) { const z = N !== A ? N.w : A.w; let q = nahe(z); q += r() < .5 || q < 31 ? 1 : -1; m = q; } else m = nahe(A.s[b === 1 ? (r() < .5 ? 1 : 2) : r() < .6 ? 2 : 3]); this.roh.bass.push({ b: B, l: .94, m, v: v * (b % 2 ? 1 : .9), k: '' }); if (b === 1 && r() < .1) this.roh.bass.push({ b: B + .5, l: .4, m, v: v * .5, k: '.' }); }
  }
  /** Klavier: dünne Griffe auf und neben den Schlägen */
  begleiten(n, takte, { v = .4, dicht = 1 } = {}) { const M = [[0, 1.5], [1.5, 3], [.5, 2], [1.5], [0, 2.5], [2.5, 3.5]], r = this.r; let alt = -1; for (let i = 0; i < takte; i++) { if (r() > dicht) continue; let k = r() * M.length | 0; if (k === alt) k = (k + 1) % M.length; alt = k; for (const b of M[k]) { const B = (n + i) * 4 + b, A = this.bei(B), w = 52; for (const [j, s] of [A.s[3], A.s[1], A.s[2], (A.w + 2) % 12].entries()) { if (A.n.endsWith('o') && j === 3) continue; let m = w + (j > 1 ? 7 : 0); while (m % 12 !== s) m++; this.roh.klavier.push({ b: B, l: r() < .4 ? .9 : .35, m, v: v * (.85 + r() * .3), k: '' }); } } } }
  t(b, art, v = .8) { this.schlagzeug.push({ b, art, v }); }
  /** Swing auf Becken und Hi-Hat, dazu kleine Einwürfe; ab und zu ein Wirbel am Ende */
  swing(n, takte, { v = 1, laut = false, wirbel = [], winter = false } = {}) { const r = this.r; for (let i = 0; i < takte; i++) for (let b = 0; b < 4; b++) { const B = (n + i) * 4 + b, W = wirbel.includes(i) && b > 1; if (!W) { this.t(B, 'ride', v * (b % 2 ? .82 : .66)); if (b % 2) this.t(B + .5, 'ride', v * .46); } if (b % 2) { this.t(B, 'hat', v * .6); if (winter) this.t(B, 'schellen', v * .5); } if (!(b % 2)) this.t(B, 'kick', v * (laut ? .5 : .3)); if (laut && b % 2) this.t(B, 'snare', v * .42); else if (r() < .16 && !W) this.t(B + .5, 'snare', v * (.16 + r() * .16)); if (W) { this.t(B, 'snare', v * .62); this.t(B + .5, b === 3 ? 'tom2' : 'snare', v * .7); if (b === 3) this.t(B, 'tom', v * .8); } } }
  /** Akzente von Blech oder Satz mitspielen */
  treffer(n, L, v = .8) { for (const e of lies(L)) if (e.v > .9) { this.t(n * 4 + e.b, 'kick', v); this.t(n * 4 + e.b, e.l > .9 ? 'crash' : 'snare', v * (e.l > .9 ? .5 : .7)); } }
  /** Einzählen: zwei halbe Schläge, dann vier Viertel */
  zaehlen() { for (const b of [0, 2, 4, 5, 6, 7]) this.t(b, 'schnips', b < 4 ? .7 : .9); }
  fertig() {
    const S = { name: this.name, bpm: this.bpm, takte: this.takte, stimmen: {}, drums: [], stellen: this.stellen.map((q) => ({ ...q, t: q.takt * 240 / this.bpm })), akkorde: this.akk }, r = this.r, eile = { alt: -.004, tenor: .012, bari: .016, klar: -.008, tr1: -.006, tr2: .018, po1: .012, po2: .026, tuba: .03, bass: -.003, klavier: .004 };
    for (const w of LEUTE) { if (w === 'drums') continue; const L = this.roh[w].sort((a, b) => a.b - b.b || a.m - b.m); S.stimmen[w] = L.map((e, i) => { const t0 = zeit(S, e.b), t1 = zeit(S, e.b + e.l), n = w === 'klavier' ? null : L[i + 1], voll = t1 - t0; let d = e.k === '.' ? Math.min(.13, voll * .7) : e.k === "'" ? voll * .95 : voll * (w === 'bass' ? .97 : n && n.b - (e.b + e.l) < .01 ? .97 : .88); return { t: Math.max(0, t0 + eile[w] + (r() - .5) * .016), d, m: e.m, v: Math.min(1, e.v * (.94 + r() * .12)), k: e.k }; }); }
    S.drums = this.schlagzeug.map((e) => ({ t: Math.max(0, zeit(S, e.b) + (r() - .5) * .007), art: e.art, v: Math.min(1, e.v * (.93 + r() * .14)) })).sort((a, b) => a.t - b.t); S.dauer = zeit(S, this.takte * 4) + 1.2; return S;
  }
}

// ---------------------------------------------------------------- Linoleum in B
function linoleum() {
  const S = new Satz('Linoleum in B', 144, 45, 11), H = ['Bb7', 'Eb7', 'Bb7', 'Bb7', 'Eb7', 'Eo', 'Bb7', 'G7', 'Cm7', 'F7', 'Bb7 G7', 'Cm7 F7'], REED = ['alt', 'tenor', 'bari'], BLECH = ['tr1', 'tr2', 'po1', 'po2'];
  S.zaehlen(); S.harmonie(0, ['Bb7', 'Bb7', 'Bb7', 'Bb7', 'Cm7', 'F7', ...H, ...H, ...H, 'Bb7', 'Eb7 F7', 'Bb7']);
  // Vorspiel (Takt 2 bis 5): Bass und Becken laufen los, das Blech räuspert sich
  S.stellen.push({ takt: 2, name: 'Vorspiel' }); S.laufen(2, 40); S.swing(2, 4, { v: .8, wirbel: [3] }); const V = ['_:8', '_:5 D5:1!. _:1 F5:1!.', '_:8', "_:3 C5:1!. _:1 Eb5:1! C5:1 A4:1"]; S.satz(BLECH, 2, V, { v: .8 }); S.setze('tuba', 2, ['Bb1:2 _:2 F2:2 _:2', 'Bb1:2 _:6', 'C2:2 _:2 G1:2 _:2', 'F2:2 _:2 F1:2 _:2'], { v: .85 });
  // A: Saxophone erzählen, das Blech widerspricht
  S.stellen.push({ takt: 6, name: 'A' }); const A = ['_:1 F4:1 G4:1 Bb4:2 G4:1 Bb4:1 Db5:1', 'C5:2 Bb4:1 G4:3 _:2', '_:1 F4:1 G4:1 Bb4:2 G4:1 F4:1 Db4:1', 'D4:2. _:6', '_:1 G4:1 Bb4:1 Db5:2^ Bb4:1 Db5:1 Eb5:1', 'Db5:2 Bb4:1 G4:3 _:2', '_:1 F4:1 G4:1 Bb4:2 G4:1 F4:1 Db4:1', 'D4:3 F4:1 Ab4:2 B4:2', 'C5:3! Bb4:1 G4:2 Eb4:2', 'F4:1 A4:1 C5:1 Eb5:3! D5:1 C5:1', 'Bb4:2. _:1 Ab4:1 G4:2. _:2', '_:8'];
  S.satz(REED, 6, A, { v: .92 }); S.setze('klar', 6, A, { hoch: 12, v: .5 }); S.swing(6, 12, { wirbel: [11] }); S.begleiten(6, 12, { v: .3, dicht: .7 });
  const A2 = ['_:8', '_:5 F5:1!. _:1 F5:1!.', 'D5:1!. _:7', "_:1 D5:1 F5:1 Ab5:2! F5:1 D5:2'", '_:8', '_:5 G5:1!. _:1 G5:1!.', 'F5:1!. _:7', "_:2 D5:1. _:1 F5:1!. _:1 F5:2'", 'Eb5:6 _:2', '_:3 Eb5:1!. _:2 Eb5:1 C5:1', 'D5:1. _:2 D5:1!. _:4', "_:1 C5:1. _:1 Eb5:1!. _:1 C5:1 A4:2'"]; S.satz(BLECH, 6, A2, { v: .8 }); S.treffer(6, A2, .55);
  // Solo: Tenorsaxophon, darunter liegen Posaunen
  S.stellen.push({ takt: 18, name: 'Solo' }); S.setze('tenor', 18, ['_:2 F4:1 Bb4:1 Db5:1 D5:2 Bb4:1', 'G4:1 Bb4:1 Db5:3^ _:3', '_:1 D5:1 Db5:1 Bb4:1 G4:1 F4:1 Ab4:1 F4:1', 'D4:2 F4:4^ _:2', '_:1 Eb5:3!^ Db5:1 Bb4:1 G4:1 Bb4:1', 'Db5:1 Bb4:1 G4:1 E4:3 _:2', 'F4:1 G4:1 Bb4:1 D5:1 F5:2!? D5:1 Bb4:1', 'Ab4:1 F4:1 D4:1 B3:3 _:2', '_:1 G4:1 C5:1 Eb5:1 G5:3!^ F5:1', 'Eb5:1 C5:1 A4:1 F4:1 Gb4:1 G4:1 A4:1 C5:1', 'Bb4:4^ _:1 F4:1 Ab4:1 G4:1', "F4:2' _:6"], { v: 1.12 });
  S.liegen(['po1', 'po2'], 18, 12, { v: .36 }); S.swing(18, 12, { v: .85, wirbel: [11] }); S.begleiten(18, 12, { v: .46 }); const AL = ['_:8', '_:5 F4:1. _:1 G4:1.', '_:8', '_:8', '_:8', '_:5 G4:1. _:1 G4:1.', '_:8', '_:5 F4:1. _:1 F4:1.', '_:8', '_:8', '_:3 F4:1. _:4', '_:1 Eb4:1. _:1 G4:1!. _:4']; S.satz(['tr1', 'tr2'], 18, AL, { v: .5 }); S.satz(['klar', 'alt'], 18, ['_:8', '_:8', '_:8', '_:4 Bb4:4', '_:8', '_:8', '_:8', '_:4 B4:4', '_:8', '_:8', '_:8', '_:4 C5:1 Eb5:1 A4:2'], { v: .5 });
  // C: alle zusammen
  S.stellen.push({ takt: 30, name: 'Alle' }); const C = ['F5:1!. _:2 F5:1!. _:1 G5:1 _:1 F5:1!', '_:1 Eb5:1!. _:6', 'F5:1!. _:2 F5:1!. _:1 Ab5:1 _:1 F5:1!', "_:1 D5:1!. _:2 F5:1 G5:1 Bb5:2!'", 'G5:1!. _:2 G5:1!. _:1 Bb5:1 _:1 G5:1!', '_:1 G5:1!. _:2 E5:1 G5:1 Bb5:2!', 'F5:3! D5:1 F5:2. Ab5:2', 'G5:3! F5:1 D5:2 B4:2', 'C5:1 Eb5:1 G5:4! _:2', 'A5:1!. _:2 G5:1 F5:1 Eb5:1 C5:2', 'D5:2. _:1 F5:1 D5:2. _:2', "_:1 Eb5:1!. _:1 G5:1!. _:1 Eb5:1 C5:2'"];
  S.satz(BLECH, 30, C, { v: .95 }); const R = ['_:1 F4:1 _:1 G4:1 _:4', '_:2 Bb4:1 Db5:1 C5:1 Bb4:1 G4:1 F4:1', '_:1 F4:1 _:1 G4:1 _:4', '_:2 Ab4:1 F4:1 D4:2 _:2', '_:1 G4:1 _:1 Bb4:1 _:4', '_:2 Db5:1 Bb4:1 G4:2 _:2', 'D5:3! Bb4:1 D5:2. F5:2', 'B4:3! G4:1 F4:2 D4:2', '_:1 G4:1 Bb4:1 C5:1 Eb5:1 C5:1 Bb4:1 G4:1', '_:1 A4:1 C5:1 Eb5:1 D5:1 C5:1 A4:2', 'Bb4:2. _:1 D5:1 B4:2. _:2', '_:1 G4:1. _:1 Bb4:1!. _:1 G4:1 A4:2']; S.satz(REED, 30, R, { v: .92 }); S.setze('klar', 30, R, { hoch: 12, v: .6 }); S.setze('tuba', 30, H.map((h) => { const a = h.split(' ')[0].replace(/7|o|m/g, ''), g = a + (['Bb', 'A', 'G'].includes(a) ? 1 : 2), f = { Bb: 'F2', Eb: 'Bb1', E: 'Bb1', G: 'D2', C: 'G1', F: 'C2' }[a]; return `${g}:3! _:1 ${f}:3 _:1`; }), { v: .8 });
  S.swing(30, 12, { v: 1, laut: true, wirbel: [1, 3, 5, 11] }); S.treffer(30, C, .8); S.begleiten(30, 12, { v: .4, dicht: .6 }); S.t(120, 'crash', .7);
  // Ausklang, die Tuba kommt zu spät
  const E1 = ['Bb4:1!. _:1 Db5:1 D5:1!. _:1 F5:1!. _:2', "Eb5:3! G5:1 A5:1!. _:1 C5:2'", 'D5:6! _:2']; S.satz(BLECH, 42, E1, { v: 1 }); S.satz(REED, 42, ['Bb4:1!. _:1 Db5:1 D5:1!. _:1 Bb4:1!. _:2', 'G4:3! Bb4:1 C5:1!. _:1 A4:2', 'F4:6! _:2'], { v: 1 }); S.setze('klar', 42, ['_:8', '_:4 F5:1 G5:1 A5:1 C6:1', 'D6:6! _:2'], { v: .7 }); S.setze('bass', 42, ['Bb1:2 F2:2 Bb1:2 D2:2', 'Eb2:2 G2:2 F2:2 F1:2', 'Bb1:7 _:1'], { v: .95 }); S.setze('tuba', 42, ['Bb1:2! _:6', 'Eb2:3! _:1 F2:2 _:2', '_:7 Bb1:1!'], { v: 1 }); S.begleiten(42, 1); S.setze('klavier', 42, ['_:8', '_:8', 'Bb3:6! _:2']); S.setze('klavier', 42, ['_:8', '_:8', 'D4:6 _:2']); S.setze('klavier', 42, ['_:8', '_:8', 'G4:6 _:2']);
  S.treffer(42, E1, .85); S.swing(42, 1, { laut: true }); S.t(176, 'crash', .9); S.t(176, 'kick', 1); return S.fertig();
}

// ---------------------------------------------------------------- Streusalz (Winterstück)
function streusalz() {
  const S = new Satz('Streusalz', 132, 41, 23), HA = ['Dm6', 'Gm7', 'A7', 'Dm6', 'Bb7', 'Eh A7', 'Dm6', 'A7'], HB = ['F6', 'F7', 'Bb6', 'Bbm6', 'F6', 'D7', 'G7', 'C7 A7'], REED = ['alt', 'tenor', 'bari'], BLECH = ['tr1', 'tr2', 'po1', 'po2'];
  S.zaehlen(); S.harmonie(0, ['Dm6', 'Dm6', 'Dm6', 'Gm7', 'Dm6', 'A7', ...HA, ...HA, ...HB, ...HA, 'Dm6', 'Eh A7', 'Dm6']);
  S.stellen.push({ takt: 2, name: 'Vorspiel' }); S.laufen(2, 36, { v: .78 }); S.swing(2, 4, { v: .7, winter: true, wirbel: [3] }); S.satz(['po1', 'po2'], 2, ['D4:3 F4:1 _:4', 'Bb3:3 D4:1 _:4', 'A3:3 D4:1 _:4', 'C#4:2 E4:2 G4:4'], { v: .7 }); S.setze('klar', 2, ['_:8', '_:6 A5:1 Bb5:1', 'A5:4 _:4', '_:8'], { v: .6 });
  const A = ['A4:3 D5:1 _:1 C#5:1 D5:2', 'Bb4:3 G4:1 _:2 A4:1 Bb4:1', 'C#5:2 Bb4:1 G4:1 _:1 E4:1 G4:2', 'F4:3 A4:3^ _:2', 'D5:3! F5:1 _:1 E5:1 D5:2', 'Bb4:2 G4:2 A4:1 C#5:1 E5:2', 'D5:2. _:1 A4:1 F4:1 A4:1 D4:2', '_:8'], ANT = ['_:8', '_:4 D5:1!. _:3', '_:8', '_:6 D5:1!. D5:1!.', '_:8', '_:8', '_:8', "_:1 E5:1!. _:1 G5:1!. _:1 E5:1 C#5:2'"], B = ['C5:2 A4:1 C5:3 _:2', 'Eb5:2^ C5:1 A4:3 _:2', 'D5:3 Bb4:1 F4:2 Bb4:2', 'Db5:3! Bb4:1 G4:2 Bb4:2', 'C5:3 A4:1 _:1 F4:1 A4:1 C5:1', 'D5:2 C5:1 A4:1 F#4:4', 'G4:1 B4:1 D5:1 F5:3! E5:1 D5:1', 'C5:2 Bb4:2 C#5:2 E5:2'];
  // A: Klarinette und Alt zu zweit; A: der ganze Saxophonsatz; B: Trompete allein mit Posaunen; A: alle
  S.stellen.push({ takt: 6, name: 'A' }); S.setze('klar', 6, A, { hoch: 12, v: .85 }); S.setze('alt', 6, A, { v: .6 }); S.liegen(['tenor', 'bari'], 6, 7, { v: .34, lage: 51 }); S.satz(BLECH, 6, ANT, { v: .55 }); S.swing(6, 8, { v: .75, winter: true, wirbel: [7] }); S.begleiten(6, 8, { v: .34 });
  S.stellen.push({ takt: 14, name: 'A2' }); S.satz(REED, 14, A, { v: .92 }); S.setze('klar', 14, ['_:4 F5:1 A5:1 D6:2', '_:8', '_:4 E5:1 G5:1 Bb5:2', '_:8', '_:4 D5:1 F5:1 Ab5:2', '_:8', '_:4 F5:1 A5:1 D6:2', '_:8'], { v: .5 }); S.satz(BLECH, 14, ANT, { v: .8 }); S.treffer(14, ANT, .6); S.setze('tuba', 14, ['D2:3 _:1 A1:3 _:1', 'G1:3 _:1 D2:3 _:1', 'A1:3 _:1 E2:3 _:1', 'D2:3 _:1 A1:3 _:1', 'Bb1:3 _:1 F2:3 _:1', 'E2:3 _:1 A1:3 _:1', 'D2:3 _:1 D2:2 _:2', 'A1:2 _:6'], { v: .7 }); S.swing(14, 8, { v: .9, winter: true, wirbel: [7] }); S.begleiten(14, 8, { v: .34, dicht: .7 });
  S.stellen.push({ takt: 22, name: 'B' }); S.setze('tr1', 22, B, { v: .95 }); S.liegen(['po1', 'po2'], 22, 8, { v: .4 }); S.satz(['klar', 'alt', 'tenor'], 22, ['_:6 C5:1 A4:1', '_:6 Eb5:1 C5:1', '_:8', '_:8', '_:6 A4:1 C5:1', '_:4 F#4:1 A4:1 C5:2', '_:8', "_:4 C#5:1 E5:1 G5:2!'"], { v: .55 }); S.swing(22, 8, { v: .8, winter: true, wirbel: [7] }); S.begleiten(22, 8, { v: .42 });
  S.stellen.push({ takt: 30, name: 'Alle' }); S.satz(['tr1', 'tr2', 'po1', 'po2'], 30, A.map((z, i) => i === 7 ? ANT[7] : z), { v: .9 }); S.satz(['klar', 'alt', 'tenor', 'bari'], 30, ['F5:3 _:5', 'D5:3 _:1 G4:1 Bb4:1 D5:2', 'E5:3 _:5', '_:4 F4:1 A4:1 C5:1 D5:1', 'F5:3! _:5', 'D5:2 Bb4:2 G4:2 C#5:2', 'F5:2. _:1 A4:1 _:4', '_:1 G4:1!. _:1 Bb4:1!. _:1 A4:1 E4:2'], { v: .85 }); S.setze('tuba', 30, ['D2:3! _:1 A1:3 _:1', 'G1:3 _:1 D2:3 _:1', 'A1:3! _:1 E2:3 _:1', 'D2:3 _:1 A1:3 _:1', 'Bb1:3! _:1 F2:3 _:1', 'E2:3 _:1 A1:3 _:1', 'D2:3 _:1 D2:2 _:2', 'A1:2 _:6'], { v: .85 }); S.swing(30, 8, { v: 1, laut: true, winter: true, wirbel: [3, 7] }); S.treffer(30, A, .7); S.begleiten(30, 8, { v: .38, dicht: .6 }); S.t(120, 'crash', .6);
  const E1 = ['D5:1!. _:2 F5:1!. _:1 E5:1 D5:2', "Bb4:2! G4:2 A4:1 C#5:1 E5:2'", 'D5:6! _:2']; S.satz(BLECH, 38, E1, { v: .95 }); S.satz(REED, 38, ['A4:1!. _:2 D5:1!. _:1 C#5:1 A4:2', 'G4:2! Bb4:2 E4:1 G4:1 C#5:2', 'A4:6! _:2'], { v: .9 }); S.setze('klar', 38, ['_:8', '_:4 E5:1 G5:1 Bb5:1 C#6:1', 'D6:6! _:2'], { v: .7 }); S.setze('bass', 38, ['D2:2 A1:2 D2:2 F2:2', 'E2:2 Bb1:2 A1:2 C#2:2', 'D2:7 _:1'], { v: .9 }); S.setze('tuba', 38, ['D2:2! _:6', 'E2:3! _:1 A1:2 _:2', '_:7 D2:1!'], { v: 1 }); for (const m of ['F3', 'B3', 'E4']) S.setze('klavier', 38, ['_:8', '_:8', m + ':6 _:2'], { v: .7 });
  S.treffer(38, E1, .8); S.swing(38, 1, { laut: true, winter: true }); S.t(160, 'crash', .8); S.t(160, 'kick', .9); S.t(160, 'schellen', .8); S.t(163.5, 'schellen', .6); return S.fertig();
}
const da = {}; /** erst beim ersten Zugriff gerechnet */
export const STUECKE = { get linoleum() { return da.a ??= linoleum(); }, get streusalz() { return da.b ??= streusalz(); } };
/** Zug der Posaune für einen Ton: 0 (ganz innen) … 6 */
export const zug = (m) => { let b = 9; for (const p of [34, 46, 53, 58, 62, 65, 68, 70, 72, 74]) if (p >= m && p - m < b) b = p - m; return Math.min(6, b); };
