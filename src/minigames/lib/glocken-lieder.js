// Noten für "glocken": drei Lieder als Text, daraus Spielspuren, Begleitung und Liedtext. Reines Rechnen, läuft auch in Node.
//   refrain: Textzeilen, bei denen der Platz mitsingt; finale: ab dieser Zeile "Volles Geläut", wenn es das letzte Lied ist.
//   Token  Silbe:ton+ton_dauer  Dauer in Vierteln (sonst 1), "~" = Silbe klingt weiter, Endung "*" = spielt von allein mit, "^" = eine Taube sitzt drauf, "/" = neue Textzeile.
// "Ein feste Burg": Martin Luther, 1529, vierstimmiger Satz in der gemeinfreien Fassung von Mutopia/cyberhymnal. "Taubenpolka" und "Hochzeitsgalopp": eigene Lieder.
const STUFE = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
export const midi = (s) => { const m = /^([a-g])([#b]?)(\d)$/.exec(s); if (!m) throw new Error('Ton? ' + s); return STUFE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] + 1) * 12; };
/** einfache Stimme: "c4 d4_.5 r_2" -> [{t, d, m}] */
const stimme = (s) => { let t = 0; const o = []; for (const w of s.trim().split(/\s+/)) { const [n, d = 1] = w.split('_'); if (n !== 'r') o.push({ t, d: +d, m: midi(n) }); t += +d; } o.len = t; return o; };

const BURG = {
  id: 'burg', name: 'Ein feste Burg', von: 'Martin Luther, 1529', bpm: 112, spuren: 4, vorlauf: 1.95, auftakt: 1, takt: 4, refrain: [2, 3, 7, 8], finale: 7,
  melodie: `
    Ein:c5 fe-:c5 ste:c5 Burg:g4 ~:a4* ist:b4 un-:c5 ~:b4* ser:a4 Gott,:g4 / ein:c5 gu-:b4 te:a4 Wehr:g4 und:a4 Waf-:f4 ~:e4* ~:d4 fen.:c4 /
    Er:c5 hilft:c5 uns:c5 frei:g4_.5 ~:a4_.5 aus:b4 al-:c5_.5 ~:b4_.5 ler:a4 Not,:g4 / die:c5 uns:b4^ jetzt:a4 hat:g4 be-:a4 trof-:f4_.5 ~:e4_.5 ~:d4 fen.:c4 /
    Der:c4 al-:g4 te:a4 bö-:g4 se:f#4 Feind,:g4_3 / mit:c4 Ernst:g4 er's:g4 jetzt:a4 ~:b4 meint,:c5_3 / groß:b4 Macht:c5 und:b4 viel:a4_2 List:g4_3 /
    sein:a4 grau-:a4 sam:g4 Rüs-:a4^ tung:f4 ist,:e4_3 / auf:c5 Erd:b4 ist:a4+c4 nicht:g4 seins-:a4+c4 glei-:f4_.5 ~:e4_.5 ~:d4 chen.:c4+e4_4`,
  stimmen: [
    `e4 c4 e4 d4 g4 e4 f#4 g4 e4 e4 c4 c4 c4 a3 b3 c4 e4 c4 e4 d4 e4 c4 d4_.5 c4_.5 b3 c4 e4 c4 c4 c4 a3 b3 c4 c4 e4 e4 d4 d4_.5 c4_.5 b3_3 c4 d4 e4 c4 d4 c4_3 e4 e4 e4 e4 d4_.5 c4_.5 b3_3 c4 f4 e4 e4 d4 b3_3 c4 e4 c4 e4 e4 a3 b3 c4_4`,
    `g3 g3 g3 b3 b3 a3 d4_.5 c4_.5 b3 a3 g3 f3 e3 e3 f3 g3 e3 g3 g3 g3 b3 g3 e3 f#3 g3 e3 g3 f3 e3 e3 f3 g3_.5 f3_.5 e3 e3 g3 c4 b3 a3 g3_3 e3 g3 g3 f3 f3 e3_3 b3 a3 g#3 a3 f#3 g3_3 c4 c4 b3 a3 a3 g#3_3 a3 g3 a3 c4 c4 f3 g3_.5 f3_.5 e3_4`,
    `c3 e3 c3 g3 d3 a3 d3 g3 a3 e3 f3 c3 a2 d3 g2 c3 c3 e3 c3 g3 e3 a2 d3 g2 a2 e3 f3 c3 a2 d3 g2 c3 c3 c3 a2 b2_.5 c3_.5 d3 g2_3 c3 b2 c3 f3 d3 a2_3 g#2 a2 b2 c3 d3 g2_3 f2 a2 c3 c#3 d3 e3_3 a2 e3 f3 c3 a2 d3 g2 c3_4`],
};
const TAUBE = {
  id: 'taube', name: 'Die Taubenpolka', von: 'Text und Musik: der Turm', bpm: 128, spuren: 5, vorlauf: 1.75, auftakt: 0, takt: 4, refrain: [4, 6, 7], finale: 6,
  melodie: `
    O-:d5 ben:b4_.5 ~:c5_.5 sitzt:d5 die:b4 Tau-:c5^ be:a4_.5 ~:b4_.5 Frie-:c5^ da:a4 / und:b4 hat:g4_.5 ~:a4_.5 nie:b4 ein:g4 Lied:a4 be-:b4_.5 ~:c#5_.5 stellt,:d5_2 /
    doch:d5 sie:b4_.5 ~:c5_.5 kommt:d5 zur:b4 Pol-:e5 ka:c5_.5 ~:d5_.5 wie-:e5 der,:c5 / weil:d5_.5 ~:c5_.5 der:b4_.5 ~:a4_.5 Ku-:b4 chen:d5 run-:c5_.5 ~:b4_.5 ter-:a4 fällt.:g4_2 /
    Ru-:g5 cke-:e5_.5 di-:e5_.5 guh,:g5+e5_2 ru-:g5 cke-:d5_.5 di-:d5_.5 guh,:g5+d5_2 / wer:c5_.5 ~:d5_.5 hier:c5_.5 ~:b4_.5 schläft,:a4 der:d5 hört:b4_.5 ~:c5_.5 nicht:b4_.5 ~:a4_.5 zu.:g4_2 /
    Ru-:g5 cke-:e5_.5 di-:e5_.5 guh,:g5+e5_2 ru-:g5 cke-:d5_.5 di-:d5_.5 guh,:d5_.5 ~:e5_.5 ~:d5_.5 ~:b4_.5 / Ku-:c5_.5^ ~:d5_.5 chen:c5_.5 ~:b4_.5 her,:a4_.5 ~:b4_.5 ~:c5_.5 ~:a4_.5 dann:g4+b4 ist:a4+c5 Ruh!:b4+g5_4`,
  akkorde: 'G D7 | G A7,D | G C | G,D7 D7,G | C G | D7 G | C G | D7 G,G',
};
const GALOPP = {
  id: 'galopp', name: 'Der Hochzeitsgalopp', von: 'für alle, die noch stehen', bpm: 144, spuren: 6, vorlauf: 1.55, auftakt: 0, takt: 4, refrain: [4, 5, 7, 8], finale: 6,
  melodie: `
    Kä-:f#5_.5 the:g5_.5 winkt,:a5 Bol-:f#5_.5 le:g5_.5 singt,:a5 und:b5_.5 der:a5_.5 gan-:g5_.5 ze:f#5_.5 Markt-:e5_.5 platz:f#5_.5 springt.:d5 /
    O-:e5_.5 ma:f#5_.5 lacht,:g5 O-:e5_.5 pa:f#5_.5 kracht:g5^ durch:a5_.5 die:g5_.5 Bank,:f#5_.5 doch:e5_.5 bloß:d5_.5 ganz:e5_.5 sacht.:c#5 /
    Ei-:f#5_.5 ner:g5_.5 friert,:a5 ei-:f#5_.5 ner:g5_.5 führt,:a5 ei-:b5_.5 ner:a5_.5 hat's:g5_.5 noch:a5_.5 nicht:b5_.5 ka-:c#6_.5 piert:d6+b5 /
    Links:c#6_.5 her-:b5_.5 um!:a5 Rechts:b5_.5 her-:a5_.5 um!:g5 Wer:f#5_.5 sich:a5_.5 dreht,:g5_.5 fällt:e5_.5 sel-:f#5_.5 ten:e5_.5 um.:d5 /
    Hoch:b5+g5_2 die:a5 Glo-:b5 cken,:a5+f#5_2 ~:g5_.5 ~:a5_.5 ~:g5_.5 ~:f#5_.5 hoch:g5+e5_2 das:f#5 ~:g5 Bein!:f#5+d5_2 ~:e5_.5 ~:f#5_.5 ~:g5_.5 ~:a5_.5 /
    Heu-:b5+g5_2 te:a5 darf:b5 es:d6+a5_2 ~:c#6_.5^ ~:b5_.5 ~:a5_.5 ~:g5_.5 lau-:g#5+e5_2 ter:a5 ~:b5 sein!:b5+f#5_2 ~:b5_.5 ~:c#6_.5 ~:d#6_.5 ~:b5_.5 /
    Kä-:g#5_.5 the:a5_.5 winkt,:b5+g#5 Bol-:g#5_.5 le:a5_.5 singt,:b5+g#5 und:c#6_.5 der:b5_.5 gan-:a5_.5 ze:g#5_.5 Markt-:f#5_.5 platz:g#5_.5 springt!:e5+b5 /
    Links:c#6_.5 her-:d#6_.5 um!:e6+c#6 Rechts:c#6_.5 her-:b5_.5 um!:a5+c#6 Wer:b5_.5 sich:c#6_.5 dreht,:b5_.5 fällt:a5_.5 sel-:g#5_.5 ten:a5_.5 um!:f#5+b5 /
    Hoch:e5+g#5 die:f#5+a5 Glo-:g#5+b5 cken,:a5+c#6 hoch:b5+d#6 das:b5+d#6 Bein!:g#5+b5+e6_4`,
  akkorde: 'D D,D/A7 | A7 A7 | D G | A7 A7,D | G D | A7 D | G D | E7 B7 | E E,B7/E | A B7 | E,A B7,E E',
};

/** Akkordzeile: Takte durch Leerzeichen, "X,Y" = halbe Takte, "Y/Z" = Viertel. -> [{t, d, name}] */
function akkorde(s, len) { const o = []; let t = 0; for (const w of s.split(/[\s|]+/).filter(Boolean)) { const h = w.split(','); for (const x of h) { const q = x.split('/'), d = 4 / h.length / q.length; for (const name of q) { o.push({ t, d, name }); t += d; } } } const l = o[o.length - 1]; if (t < len) l.d += len - t; return o; }
const DREI = { '': [0, 4, 7], 7: [0, 4, 7, 10], m: [0, 3, 7] };
function toene(name) { const m = /^([A-G]#?)(m|7)?$/.exec(name); const r = midi(m[1].toLowerCase() + '3') % 12; return { r, iv: DREI[m[2] ?? ''] }; }

/** Verteilt die Melodie auf n Seile: hoch = rechts, gleiche Töne = gleiches Seil, Richtung hör- und greifbar (kürzester Weg über alle Möglichkeiten). */
function spuren(noten, n) {
  const ms = noten.map((x) => x.m[0]), lo = Math.min(...noten.flatMap((x) => x.m)), hi = Math.max(...noten.flatMap((x) => x.m)), K = ms.length; let cost = Array(n).fill(0); const back = [];
  const ideal = (m) => (m - lo) / (hi - lo) * (n - 1);
  for (let i = 0; i < K; i++) {
    const c = Array(n).fill(1e9), b = Array(n).fill(0), gap = i ? noten[i].t - noten[i - 1].t : 9, soft = noten[i].t % 8 === 0 && gap >= 1 ? .35 : 1;
    for (let k = 0; k < n; k++) { const own = (k - ideal(ms[i])) ** 2 * .55;
      for (let j = 0; j < n; j++) { let q = 0; if (i) { const d = ms[i] - ms[i - 1], e = k - j; q = d === 0 ? (e ? 5 + Math.abs(e) : 0) : (Math.sign(d) === Math.sign(e) ? Math.abs(Math.abs(e) - Math.min(3, Math.max(1, Math.round(Math.abs(d) / 2.6)))) * .8 : e === 0 ? 3.2 : 6 + Math.abs(e)); if (d && gap < .75 && e === 0) q += 2; } const v = cost[j] + q * soft + own; if (v < c[k]) { c[k] = v; b[k] = j; } } }
    cost = c; back.push(b);
  }
  let k = cost.indexOf(Math.min(...cost)); const out = Array(K); for (let i = K - 1; i >= 0; i--) { out[i] = k; k = back[i][k]; }
  noten.forEach((x, i) => { const L = [out[i]]; for (const m of x.m.slice(1)) { const up = m > x.m[0]; let l = out[i] + (up ? 1 : -1) * Math.max(1, Math.min(n - 1, Math.round(Math.abs(m - x.m[0]) / 2.6))); const frei = [...Array(n).keys()].filter((q) => !L.includes(q)); const recht = frei.filter((q) => up ? q > out[i] : q < out[i]); l = (recht.length ? recht : frei).sort((a, b) => Math.abs(a - l) - Math.abs(b - l))[0]; L.push(l); } x.l = L; });
}

function baue(L) {
  const zeilen = [[]], roh = []; let t = 0, letzte = null;
  for (const w of L.melodie.trim().split(/\s+/)) {
    if (w === '/') { zeilen.push([]); continue; }
    const m = /^(.*?):([^_*^]+)(?:_([\d.]+))?([*^]*)$/.exec(w); if (!m) throw new Error(L.id + ': ' + w);
    const auto = m[4].includes('*'), n = { t, d: +(m[3] ?? 1), m: m[2].split('+').map(midi), auto, taube: m[4].includes('^') };
    if (auto) { n.t = letzte.t + letzte.d / 2; n.d = letzte.d / 2; letzte.d /= 2; letzte.folge = n; } else { roh.push(n); t += n.d; letzte = n; }
    if (m[1] !== '~') { n.silbe = { text: m[1].replace(/-$/, ''), bindet: m[1].endsWith('-'), von: n.t, zeile: zeilen.length - 1, i: zeilen.at(-1).length }; zeilen.at(-1).push(n.silbe); }
  }
  spuren(roh, L.spuren); const s = 60 / L.bpm, noten = [], len = t;
  roh.forEach((n, i) => n.m.forEach((m, k) => noten.push({ i, t: n.t * s, beat: n.t, d: (n.d >= 1.5 ? n.d - .5 : n.d) * s, hold: n.d >= 1.5, m, spur: n.l[k], akkord: n.m.length > 1, haupt: k === 0, silbe: k ? null : n.silbe ?? null, taube: n.taube && k === 0, folge: k || !n.folge ? null : { dt: (n.folge.t - n.t) * s, m: n.folge.m[0] } })));
  // Refrain und Finale, an den Textzeilen festgemacht
  const Z = zeilen.filter((z) => z.length), ab = (i) => Z[i] ? Z[i][0].von * s : len * s, refrain = L.refrain.map((i) => [ab(i) - .1, ab(i + 1) - .1]); for (const n of noten) n.refrain = refrain.some(([a, b]) => n.t >= a && n.t < b);
  // Taktstriche: hier zieht man Auguste
  const takte = []; for (let b = L.auftakt; b < len - 1.5; b += L.takt) takte.push(b * s);
  // Begleitung. Lagen: 0 immer, 1 ab ×2 (Bass, Klatschen), 2 ab ×3 (Akkordeon, Trommel), 3 ab ×4 (Gegenstimme, Becken)
  const b = [], add = (inst, T, d, m, v, lage) => b.push({ inst, t: T * s, d: d * s, m, v, lage }); let bass;
  if (L.stimmen) {
    const [alt, ten, bas] = L.stimmen.map(stimme); for (const v of [alt, ten, bas]) if (Math.abs(v.len - len) > .01) throw new Error(`${L.id}: Stimme ${v.len} statt ${len}`);
    for (const x of alt) add('orgel', x.t, x.d * .96, x.m, .5, 0); for (const x of ten) add('orgel', x.t, x.d * .96, x.m, .5, 0); for (const x of bas) { add('orgel', x.t, x.d * .96, x.m, .75, 0); add('tuba', x.t, Math.min(1, x.d) * .8, x.m, .8, 1); }
    for (let q = 17; q < len - 3; q++) { const p = (q - 1) % 4; if (p === 1 || p === 3) add('klatsch', q, 1, 60, p === 3 ? .7 : .5, 1); if (q >= 33) { if (p === 0) add('pauke', q, 1, 48, .8, 2); add('schelle', q + .5, .5, 60, .35, 2); if (p === 2) add('pauke', q, 1, 43, .5, 2); } }
    for (const x of alt) if (x.t >= 33) add('floete', x.t, x.d * .9, x.m + 12, .4, 3);
    bass = (T) => { let r = bas[0].m; for (const x of bas) if (x.t <= T + .01) r = x.m; return r; };
  } else {
    const A = akkorde(L.akkorde, len), schnell = L.bpm > 140;
    for (const a of A) { const { r, iv } = toene(a.name), wurzel = 36 + (r < 4 ? r + 12 : r), hoch = iv.map((x) => 55 + (r + x - 55 + 120) % 12);
      for (let q = 0; q < a.d && a.t + q < len - 2; q++) { const p = (a.t + q) % 4, T = a.t + q;
        if (p % 2 === 0) { add('tuba', T, .7, p === 2 && a.d > 2 ? wurzel + (wurzel > 45 ? -5 : 7) : wurzel, .95, 0); add('pauke', T, 1, 41, .5, 1); } else { for (const h of hoch) add('akko', T, .38, h, .42, 0); add('klatsch', T, 1, 60, .6, 1); add('trommel', T, 1, 60, .55, 2); }
        if (schnell) for (const h of hoch) add('akko', T + .5, .22, h, .26, 1); else if (p === 1 || p === 3) for (const h of hoch) add('akko', T + .5, .2, h, .22, 1);
        add('schelle', T + .5, .5, 60, .34, 2); if (schnell) add('trommel', T + .75, .2, 60, .22, 2); }
      for (let q = 0; q < a.d; q += .5) { const h = [...hoch].sort((x, y) => x - y), k = [0, 1, 2, 1][Math.round(q * 2) % 4]; if (a.t + q < len - 4) add('floete', a.t + q, .4, h[k % h.length] + 24, .26, 3); } }
    const e = A.at(-1), { r, iv } = toene(e.name); add('tuba', len - 4, 2.5, 36 + (r < 4 ? r + 12 : r), 1, 0); for (const x of iv) add('akko', len - 4, 3, 55 + (r + x - 55 + 120) % 12, .5, 0); add('becken', len - 4, 4, 60, .7, 1); add('pauke', len - 4, 1, 41, 1, 0);
    bass = (T) => { let k = A[0]; for (const x of A) if (x.t <= T + .01) k = x; const q = toene(k.name).r; return 48 + q; };
  }
  b.sort((x, y) => x.t - y.t);
  const auguste = takte.map((T) => { let m = bass(T / s); while (m > 53) m -= 12; while (m < 42) m += 12; return m; });
  return { id: L.id, name: L.name, von: L.von, bpm: L.bpm, s, spuren: L.spuren, vorlauf: L.vorlauf, takt: L.takt, auftakt: L.auftakt, len: len * s, beats: len, noten, takte, auguste, begleitung: b, zeilen: Z, refrain, finaleT: ab(L.finale) - .1 };
}
export const lieder = () => [BURG, TAUBE, GALOPP].map(baue);
