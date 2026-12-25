// Die Stücke. Alles eigene Kompositionen; einzige Ausnahme: das Menüthema zitiert „Ein feste Burg" (Martin Luther, 1529, gemeinfrei) in entspannter Fassung.
import { chord as C } from './compose.js';
const c = (s) => s.split('|').map((b) => b.trim().split(/\s+/).map((q) => { const [n, l] = q.split(':'); return [C(n), l ? +l : null]; }));
/** Akkordfolge: 'Dmaj9:2 F#m7:2 | Bm9' -> Zugriff pr(takt, schlag) */
const prog = (s, beats = 4) => { const B = c(s); const f = (i, b = 0) => { const L = B[i % B.length]; let t = 0; for (const [ch, l] of L) { t += l ?? beats / L.length; if (b < t - 1e-6) return ch; } return L.at(-1)[0]; }; f.n = B.length; f.bar = (i) => { let t = 0; return B[i % B.length].map(([ch, l]) => { const d = l ?? beats / B[i % B.length].length, r = { ch, b: t, l: d }; t += d; return r; }); }; return f; };
const T = {};

// ---------- Menü: Ein feste Burg, Hände in den Taschen ----------
const M = { A: prog('D69:2 F#m7:2 | Bm7:2 Gmaj9:2 | A9:2 Bm7:2 | Em7:1 A7:1 D69:2'), A2: prog('Dadd9:2 F#m7:2 | Bm9:2 Gmaj9:2 | A9:2 Bm7:2 | Gmaj7:1 Gm6:1 D69:2'), B: prog('Gmaj9 | F#m7 | Em7 | A13 | Gmaj9 | F#m7:2 B7b9:2 | Em7 | A9sus:2 A7:2'), I: prog('Dmaj9 | Gmaj9 | Dmaj9 | A9sus') };
const BURG = ['D5/1 D5/1 A4/.5 B4/.5 C#5/1', 'D5/1 C#5/.5 B4/.5 A4/1 D5/1', 'C#5/1 B4/1 A4/1 B4/1', 'G4/.5 F#4/.5 E4/1 D4/2'], AUF = 'D5/1';
const MB = ['B4/1.5 D5/.5 F#5/1 E5/.5 D5/.5', 'C#5/2 A4/1 -/1', 'G4/1 B4/.5 D5/.5 E5/1.5 D5/.5', 'F#5/1 E5/1 C#5/1 -/1', 'B4/1.5 D5/.5 F#5/1 A5/1', 'A5/.5 F#5/.5 E5/1 D#5/1 C5/1', 'B4/1 E5/1 G5/1.5 F#5/.5', 'E5/2 -/2'];
T.menu = { id: 'menu', name: 'Feste Burg, lockere Schuhe', g: 1.12, bpm: 74, sw16: .2, hum: .009, bed: { name: 'knistern', g: .5 },
  mix: { tasten: { g: 0.69, p: -.12, r: .25 }, bass: { g: 0.47, p: 0, r: .02 }, laute: { g: 0.76, p: .16, r: .3 }, flöte: { g: 1.29, p: -.2, r: .4 }, fläche: { g: 0.91, p: 0, r: .4 }, glock: { g: .3, p: .4, r: .5 }, kickweich: { g: 0.5, r: 0 }, besen: { g: 0.83, p: .08, r: .1 }, wisch: { g: 0.88, p: -.2, r: .1 }, hat: { g: 1.06, p: .22 }, rim: { g: 2.5, p: -.3, r: .2 } },
  form: (l) => [...(l ? [] : [['intro', 4]]), ['A1', 4], ['A2', 4], ['B', 8], ['A3', 4], ['A4', 4], ['aus', 4]],
  bar(m) {
    const { sec, i } = m, P = sec === 'B' ? M.B : sec === 'A1' || sec === 'A3' ? M.A : sec === 'A2' || sec === 'A4' ? M.A2 : M.I, A = sec[0] === 'A', still = sec === 'intro' && i < 2;
    for (const { ch, b, l } of P.bar(i)) { m.chd('tasten', b, ch, l * .9, .5, { c: 62, strum: .012 }); if (l >= 2 && !still) m.chd('tasten', b + 1.5, ch, .45, .27, { c: 62 }); if (l === 4) m.chd('tasten', b + 2.5, ch, 1.2, .34, { c: 62 }); if (!still) { m.note('bass', b, m.bn(ch.bass, 28), l * .8, .75); if (l >= 2 && m.chance(.7)) m.note('bass', b + l - .5, m.bn((ch.root + 7) % 12, 28), .4, .42); if (l === 4) m.note('bass', b + 2.5, m.bn(ch.root, 28), 1, .55); } m.chd('fläche', b, ch, l, still ? .3 : .42, { c: 66, n: 3 }); }
    if (A) { const s = BURG[i]; if (sec === 'A1') m.mel('laute', s, .74); if (sec === 'A2') m.mel('flöte', s, .62); if (sec === 'A3') { m.mel('laute', s, .74); m.second('tasten', s, (b) => P(i, b), .3); } if (sec === 'A4') { m.mel('flöte', s, .55); m.mel('laute', s, .6, { up: -12 }); if (m.chance(.5)) m.note('glock', 3.5, P(i, 3).pcs[2] + 84, 1, .4); } }
    if (sec === 'B') m.mel(i < 4 ? 'flöte' : 'laute', MB[i], .62);
    if (m.last && m.nextSec?.[0] === 'A') m.mel(m.nextSec === 'A2' || m.nextSec === 'A4' ? 'flöte' : 'laute', AUF, .6, { at: 3 }); // Auftakt
    if (sec === 'aus' || sec === 'intro' && i > 1) m.arp('laute', P(i), '0 . 2 . 1 . 3 .', .5, { c: 67, v: .34 });
    if (sec !== 'intro' && sec !== 'A1' && !(sec === 'aus' && i > 1)) { m.pat('kickweich', m.pick(['x.....o...x.....', 'x......o..x...g.']), .8); m.pat('besen', '....x.......x..g', .62); m.pat('hat', 'o.x.o.x.o.x.o.xg', .5); } else if (sec !== 'intro' || i > 1) { m.pat('wisch', 'x.o.', .7); m.pat('rim', '....o...', .3); }
  } };

// ---------- Erkunden am Tag ----------
const D = { A: prog('G | D/F# | Em7 | Cadd9 | G/B | Am7 | Cadd9 | Dsus4:2 D:2'), B: prog('Em7 | Bm7 | Cmaj7 | G | Am7 | Em7 | Cmaj7 | Dsus4:2 D:2'), I: prog('G | Cadd9 | Em7 | Dsus4:2 D:2') };
const DA = ['D5/1 B4/.5 C5/.5 D5/1 G5/1', 'F#5/1.5 E5/.5 D5/2', 'E5/1 D5/.5 B4/.5 G4/1 B4/1', 'E5/2 D5/1 -/1', 'D5/1 B4/.5 C5/.5 D5/1 G5/1', 'A5/1 G5/.5 E5/.5 C5/2', 'E5/1 D5/.5 C5/.5 B4/1 G4/1', 'A4/2 -/2'], DE = ['E5/.5 D5/.5 C5/.5 B4/.5 C5/1 E5/1', 'D5/1 A4/1 B4/2'];
T.day = { id: 'day', name: 'Runde um den Markt', g: 1.06, bpm: 96, sw8: .1, hum: .008,
  mix: { laute: { g: 0.7, p: -.22, r: .22 }, gitarre: { g: 0.87, p: .26, r: .2 }, flöte: { g: 1.32, p: .12, r: .35 }, akkordeon: { g: 1.91, p: .2, r: .3 }, bass: { g: 0.72, r: .03 }, fläche: { g: 1.06, r: .4 }, glock: { g: 1.33, p: -.4, r: .5 }, shaker: { g: 1, p: .3 }, kickweich: { g: 0.86 }, rute: { g: 0.96, p: -.2, r: .1 } },
  form: (l, r) => [...(l ? [] : [['I', 4]]), ['A', 8], ['I', 4], [r() < .5 ? 'B' : 'S', 8], ['I2', 4], ['A2', 8], ['luft', 4]],
  bar(m) {
    const { sec, i } = m, P = sec[0] === 'A' ? D.A : sec === 'B' || sec === 'S' ? D.B : D.I, voll = sec === 'A2' || sec === 'S' || sec === 'I2';
    for (const { ch, b, l } of P.bar(i)) { m.note('bass', b, m.bn(ch.bass, 31), l * .55, .6); if (l === 4) m.note('bass', 2, m.bn((ch.root + 7) % 12, 31), 1.4, .46); m.chd('fläche', b, ch, l, .4, { c: 64, n: 3 }); if (sec !== 'luft') m.arp('laute', ch, l === 4 ? m.pick(['0 2 3 2 1 2 3 2', '0 2 1 3 2 3 1 2', '0 1 2 3 . 2 1 2']) : '0 2 3 1', .5, { b, c: 61, v: .42 }); if (voll) for (const q of l === 4 ? [1, 2.5, 3] : [1]) m.chd('gitarre', b + q, ch, .4, .32, { c: 66, n: 3, strum: .014 }); }
    if (sec === 'A') m.mel('flöte', DA[i], .58); if (sec === 'A2') { const s = i > 5 ? DE[i - 6] : DA[i]; m.mel('laute', s, .66); m.second('flöte', s, P(i), .34, 3); }
    if (sec === 'B') m.solo('akkordeon', P(i), { key: 7, lo: 66, hi: 83, dens: .75, v: .5 }); if (sec === 'S') m.solo('flöte', P(i), { key: 7, scale: 'penta', lo: 71, hi: 88, dens: .6, v: .5 });
    if (sec[0] === 'I' && i % 2) m.note('glock', m.pick([0, 1, 2.5]), P(i).pcs[m.pick([0, 1, 2])] + 84, 2, .4);
    if (sec === 'luft') { m.chd('gitarre', 0, P(i), 3.5, .4, { c: 62, strum: .05 }); if (i % 2) m.solo('laute', P(i), { key: 7, scale: 'penta', lo: 67, hi: 83, dens: .4, v: .5 }); return; }
    if (m.n > 3) { m.pat('shaker', 'xgogxgogxgogxgog', voll ? .5 : .34); if (voll || sec === 'B') { m.pat('kickweich', 'x.....g.x.......', .6); m.pat('rute', '....x.......x.g.', .5); } }
  } };

// ---------- Nacht ----------
const N = { A: prog('Am9 | Am9 | Fmaj7#11 | Fmaj7 | Cmaj9 | G6 | Dm9 | E7#9'), B: prog('Dm9 | G13 | Cmaj9 | Am9 | Bm7b5 | E7b9 | Am9 | Am9') };
T.night = { id: 'night', name: 'Laternen zählen', g: 1.03, bpm: 68, sw16: .24, hum: .012, bed: { name: 'knistern', g: .55 },
  mix: { tasten: { g: 0.8, p: -.1, r: .3 }, bass: { g: 0.54, r: .03 }, fläche: { g: 0.93, r: .5 }, flöte: { g: .5, p: .2, r: .55 }, laute: { g: 2.49, p: -.25, r: .4 }, chor: { g: 0.87, r: .5 }, kickweich: { g: 0.57 }, besen: { g: 1.03, p: .1, r: .15 }, hat: { g: 1.46, p: .25 }, glock: { g: 1.89, p: .35, r: .6 } },
  form: (l, r) => [['still', 4], ['A', 8], [r() < .6 ? 'B' : 'A', 8], ['still', 4], ['A', 8]],
  bar(m) {
    const { sec, i } = m, P = sec === 'B' ? N.B : N.A, ch = P(i), still = sec === 'still';
    m.chd('tasten', 0, ch, 2.2, .5, { c: 60, strum: .018 }); if (!still) m.chd('tasten', m.pick([2.25, 2.5, 1.75]), ch, 1.1, .32, { c: 60 }); m.chd('fläche', 0, ch, 4, .42, { c: 64, n: 3 });
    m.note('bass', 0, m.bn(ch.bass, 28), still ? 3 : 1.6, .7); if (!still) { m.note('bass', 2.5, m.bn((ch.root + 7) % 12, 28), .9, .48); if (m.chance(.4)) m.note('bass', 3.75, m.bn((P(i + 1).root + 1) % 12, 28), .2, .34); }
    if (still) { m.arp('laute', ch, '0 . . 2 . 3 . .', .5, { c: 65, v: .36, l: 2.5 }); if (i === 3) m.chd('chor', 0, ch, 4, .4, { c: 66, n: 3 }); return; }
    if (i % 4 < 3) m.solo(sec === 'B' ? 'flöte' : 'tasten', ch, { key: 9, scale: 'pentam', lo: 69, hi: 86, dens: .35, v: .46, rhy: ['1.5 .5 2', '.5 .5 3', '3 1', '.75 .25 1 2', '2 2'] }); if (m.chance(.15)) m.note('glock', 3, ch.pcs[1] + 84, 1, .35);
    m.pat('kickweich', m.pick(['x......o..x.....', 'x.....o...x..g..']), .74); m.pat('besen', '....x..g....x...', .55); m.pat('hat', 'o.o.x.o.o.ogx.o.', .42);
  } };

// ---------- Elbe: Barkarole im 6/8 ----------
const R = { A: prog('Fmaj7 | C/E | Dm7 | Am7 | Bbmaj7 | F/A | Gm7 | C7sus:3 C7:3', 6), B: prog('Dm9 | Am7 | Bbmaj9 | F/A | Gm9 | Dm7 | Bbmaj7 | C7sus:3 C7:3', 6) };
const RA = ['C5/3 D5/1 C5/1 A4/1', 'G4/4 A4/1 Bb4/1', 'A4/3 F4/2 G4/1', 'E4/5 -/1', 'D5/3 F5/2 E5/1', 'C5/4 A4/1 C5/1', 'Bb4/3 A4/1 G4/1 F4/1', 'G4/6'], RE = ['Bb4/3 D5/1 C5/1 Bb4/1', 'G4/3 E4/3'];
T.river = { id: 'river', name: 'Treibgut', g: 1.33, bpm: 162, beats: 6, hum: .01,
  mix: { laute: { g: 1.08, p: -.25, r: .35 }, akkordeon: { g: 1.6, p: .15, r: .35 }, flöte: { g: 1.77, p: .28, r: .45 }, bass: { g: 0.68, r: .03 }, fläche: { g: 0.94, r: .5 }, glock: { g: 1.41, p: -.35, r: .6 }, shaker: { g: 1.91, p: .3 }, becken: { g: 1.06, r: .3 } },
  form: (l) => [...(l ? [] : [['ein', 4]]), ['A', 8], ['A2', 8], ['B', 8], ['ein', 4]],
  bar(m) {
    const { sec, i } = m, P = sec === 'B' ? R.B : R.A; for (const { ch, b, l } of P.bar(i)) { m.note('bass', b, m.bn(ch.bass, 28), l * .5, .62); if (l === 6) m.note('bass', 3, m.bn((ch.root + 7) % 12, 28), 2.4, .42); m.chd('fläche', b, ch, l, .42, { c: 65, n: 3 }); m.arp('laute', ch, l === 6 ? (i % 2 ? '3 2 1 0 1 2' : '0 1 2 3 2 1') : '0 1 2', 1, { b, c: 62, v: .44, l: 2 }); }
    const s = sec === 'A2' && i > 5 ? RE[i - 6] : RA[i]; if (sec === 'A') m.mel('akkordeon', s, .52); if (sec === 'A2') { m.mel('flöte', s, .5, { up: 12 }); m.mel('akkordeon', s, .36); } if (sec === 'B') m.solo(m.loop % 2 ? 'flöte' : 'akkordeon', P(i), { key: 5, lo: 67, hi: 84, dens: .7, v: .48 });
    if (sec !== 'ein') m.pat('shaker', 'xgoxgo', .4); if (i === 0 && sec !== 'ein') m.drum('becken', 0, .5); if (sec === 'ein' && i % 2) m.note('glock', 2, P(i).pcs[2] + 84, 3, .4);
  } };

// ---------- Rennen ----------
const Z = { A: prog('Dm | Bb | F | C | Dm | Bb | Gm | A7'), B: prog('Bb | C | Dm | Dm | Bb | C | F | A7'), R: prog('Dm | Dm | C | Bb') };
const ZA = ['D5/.75 E5/.75 F5/.5 A5/1 G5/1', 'F5/.75 E5/.75 D5/.5 F5/2', 'C5/.75 D5/.75 F5/.5 A5/1 C6/1', 'G5/.75 E5/.75 C5/.5 E5/2', 'A5/.75 G5/.75 F5/.5 D5/1 F5/1', 'Bb5/.75 A5/.75 G5/.5 F5/1 D5/1', 'G5/.75 A5/.75 Bb5/.5 G5/1 D5/1', 'A5/.75 G5/.75 E5/.5 C#5/2'], ZB = ['D5/1.5 F5/.5 Bb5/1 A5/.5 F5/.5', 'G5/1.5 E5/.5 C5/2', 'F5/.5 E5/.5 D5/1 A5/2', 'D5/.5 E5/.5 F5/.5 G5/.5 A5/2', 'Bb5/1.5 A5/.5 F5/1 D5/1', 'C6/1.5 Bb5/.5 G5/1 E5/1', 'A5/1 F5/.5 G5/.5 A5/1 C6/1', 'A5/.5 G5/.5 E5/.5 D5/.5 C#5/2'];
T.race = { id: 'race', name: 'Vollgas um den Wall', g: 0.88, bpm: 138, hum: .003,
  mix: { synthbass: { g: 0.77 }, laute: { g: 0.89, p: -.3, r: .12 }, schalmei: { g: 1.54, p: .1, r: .22 }, lead: { g: 1.45, p: -.1, r: .25 }, synth: { g: 1.89, p: .32, r: .2 }, streicher: { g: 0.69, r: .3 }, kick: { g: 0.59 }, clap: { g: 0.64, p: .05, r: .15 }, snare: { g: 1.14, r: .1 }, hat: { g: 2.04, p: .2 }, hatauf: { g: 1.13, p: .2 }, tom: { g: 0.56, p: -.2, r: .12 }, becken: { g: 0.61, r: .2 } },
  form: (l) => [...(l ? [] : [['R', 4]]), ['A', 8], ['R', 4], ['B', 8], ['luft', 4], ['A', 8]],
  bar(m) {
    const { sec, i } = m, P = sec === 'A' ? Z.A : sec === 'B' ? Z.B : Z.R, ch = P(i), luft = sec === 'luft', h = m.heat, r = m.bn(ch.bass, 28);
    for (let q = 0; q < 8; q++) m.note('synthbass', q / 2, r + (q % 4 === 3 ? 12 : 0), .36, luft ? .38 : q % 2 ? .78 : .62, { cut: .7 + h * .6 });
    const V = [ch.root, ch.pcs[2], ch.root + 12, ch.pcs[1] + 12].map((x) => x + 60 - (ch.root > 6 ? 12 : 0)); '0132013201320123'.split('').forEach((k, q) => { if (h > .3 || q % 2 === 0) m.note('laute', q / 4, V[+k], .3, (q % 4 === 0 ? .62 : .42) * (luft ? .8 : 1)); });
    m.chd('streicher', 0, ch, 4, luft ? .6 : .36, { c: 64, n: 3 }); if (sec === 'A') m.mel('schalmei', ZA[i], .62); if (sec === 'B') { m.mel('schalmei', ZB[i], .5); m.mel('lead', ZB[i], .55); } if (sec === 'R' || luft) m.arp('synth', ch, '0 2 1 2 3 2 1 2', .5, { c: 72, v: .42, l: .8 });
    if (i === 0 && !luft) m.drum('becken', 0, .8); if (luft) { m.pat('hat', 'x.x.x.x.x.x.x.x.', .4); if (i === 3) m.pat('tom', '..x.x.xx.x.xx.xx', .8); return; }
    m.pat('kick', 'x...x...x...x...', .9); if (sec !== 'R' || i > 1) m.pat('clap', '....x.......x...', .8); m.pat('hatauf', '..x...x...x...x.', .6); m.pat('hat', 'xgogxgogxgogxgog', .5 * h + .1); if (m.last) { m.pat('tom', '........x.xx.xxx', .8); m.pat('snare', '............xxxx', .5); }
  } };

// ---------- Coup: Heist-Funk für „Der goldene Schwan“ (story/coup). 36 Takte, 77 s; danach die ruhige Fassung fürs Finale ----------
{
  const K = { A: prog('Em7 | Em7 | A9 | Em7 | C9 | B7#9 | Em7 | B7#9'), B: prog('Am7 | D9 | Gmaj7 | C9 | F#m7b5 | B7b9 | Em7 | B7#9'), R: prog('Em7 | Em7 | Em7 | A9'), E: prog('Gmaj7 | C9 | Gmaj7 | C9 | Am7 | D9 | Bm7:2 E7#9:2 | Am7:2 D9:2') };
  const KA = ['-/.5 B4/.25 D5/.25 E5/.75 D5/.25 B4/.5 G4/.25 A4/1.25', '-/.5 B4/.25 D5/.25 E5/.75 G5/.25 E5/2', '-/.5 C#5/.25 E5/.25 G5/.75 E5/.25 C#5/.5 B4/.25 A4/1.25', '-/1 B4/.25 Bb4/.25 A4/.25 G4/.25 E4/2', '-/.5 E5/.25 G5/.25 Bb5/.75 G5/.25 E5/.5 D5/.25 C5/1.25', '-/.5 D#5/.25 F#5/.25 A5/.75 F#5/.25 D5/.5 C5/.25 B4/1.25', '-/.5 B4/.25 D5/.25 E5/.75 G5/.25 A5/.25 Bb5/.25 A5/.25 G5/.25 E5/1', 'E5/.5 -/.5 E5/.5 -/.5 B4/.25 D5/.25 D#5/.25 B4/1.25'];
  const KB = ['C5/1.5 E5/.5 G5/1.5 E5/.5', 'F#5/1.5 E5/.5 C5/2', 'B4/1.5 D5/.5 F#5/1.5 D5/.5', 'E5/1 D5/.5 C5/.5 Bb4/2', 'A4/1.5 C5/.5 E5/1.5 C5/.5', 'D#5/1.5 C5/.5 A4/2', 'G4/.5 B4/.5 E5/1 D5/.5 B4/.5 G4/1', 'F#4/1 A4/1 D#5/2'], KF = ['D5/1.5 B4/.5 G4/2', 'E5/1 D5/.5 C5/.5 Bb4/2', 'B4/.5 D5/.5 G5/2 F#5/1', 'E5/3 -/1', 'C5/1.5 E5/.5 G5/2', 'F#5/1 E5/.5 D5/.5 C5/2', 'D5/1 F#5/1 G#5/2', 'G5/1 E5/1 D5/2'];
  /** Basslauf je Takt: [Schlag, Halbtöne über dem Grundton, Länge, Stärke] */
  const KG = [[0, 0, .4, .95], [.75, 0, .2, .6], [1.25, 3, .2, .6], [1.5, 5, .4, .75], [2.25, 6, .2, .5], [2.5, 7, .4, .8], [3.25, 10, .2, .6], [3.5, 12, .35, .8]], KD = [[0, 0, .4, .95], [.5, 12, .15, .55], [.75, 0, .2, .7], [1.5, 7, .4, .7], [2, 0, .3, .8], [2.75, 10, .2, .6], [3, 12, .3, .75], [3.5, 7, .2, .6], [3.75, 10, .2, .5]];
  T.coup = { id: 'coup', name: 'Alles nach Plan', g: 0.95, bpm: 112, sw16: .14, hum: .004,
    mix: { bass: { g: 1.0 }, synthbass: { g: .34 }, gitarre: { g: 1.1, p: .3, r: .08 }, laute: { g: .62, p: -.34, r: .12 }, blech: { g: .95, p: .08, r: .2 }, schalmei: { g: .5, p: -.12, r: .2 }, flöte: { g: 1.35, p: .2, r: .35 }, orgel: { g: .62, p: -.2, r: .22 }, streicher: { g: .5, r: .3 }, kick: { g: .6 }, snare: { g: .8, r: .1 }, rim: { g: 1.7, p: -.3, r: .15 }, hat: { g: 1.7, p: .2 }, hatauf: { g: .85, p: .2 }, shaker: { g: 1.5, p: -.3 }, tom: { g: .6, p: -.2, r: .12 }, becken: { g: .6, r: .2 } },
    form: () => [['R', 4], ['A', 8], ['B', 8], ['R2', 4], ['A2', 8], ['luft', 4]],
    bar(m) {
      const { sec, i } = m, P = sec[0] === 'A' ? K.A : sec === 'B' ? K.B : K.R, ch = P(i), luft = sec === 'luft', voll = sec === 'A2', h = m.heat, r = m.bn(ch.bass, 28), dur = !ch.iv.includes(3), stopp = sec[0] === 'A' && m.last;
      for (const [b, d, l, v] of i % 2 && sec !== 'B' ? KD : KG) { if (stopp && b >= 2) break; const k = d === 3 && dur ? 4 : d; m.note('bass', b, r + k, l, v * (luft ? .75 : .9)); if (voll || sec === 'R2') m.note('synthbass', b, r + k, l * .8, v * .7, { cut: .6 + h * .5 }); }
      if (!stopp) { m.arp('laute', ch, '0 . 2 1 . 3 . 2 0 . 2 . 3 1 . 2', .25, { c: 64, v: luft ? .5 : .4, l: .35 }); for (const b of [.5, 1.25, 1.75, 2.5, 3.25, 3.75]) if (h > .3 || b % 1 === .5) m.chd('gitarre', b, ch, .09, b % 1 === .5 ? .5 : .32, { c: 67, n: 3, strum: .006 }); } // abgedämpft: ganz kurze Töne
      if (sec[0] === 'A') { m.mel('blech', KA[i], .66, { leg: .8 }); if (voll) { m.second('blech', KA[i], ch, .42, 3); m.mel('schalmei', KA[i], .4, { leg: .8 }); if (i % 2 && !stopp) m.mel('flöte', '-/2.5 E6/.25 D6/.25 B5/.25 A5/.25 B5/.5', .5); } }
      if (sec === 'B') { m.mel('flöte', KB[i], .56, { up: 12 }); m.chd('orgel', 0, ch, 3.8, .4, { c: 62, n: 3 }); m.chd('streicher', 0, ch, 4, .34, { c: 67, n: 3 }); if (i % 2) for (const b of [2.5, 3.25]) m.chd('blech', b, ch, .2, .52, { c: 68, n: 3 }); }
      if (sec[0] === 'R' && i % 2) for (const b of i === 3 ? [2, 2.75, 3.5] : [2.5, 3.25]) m.chd('blech', b, ch, .2, .6, { c: 68, n: 3 });
      if (luft) { m.chd('streicher', 0, ch, 4, .3 + i * .1, { c: 64, n: 3 }); m.pat('rim', 'x..x..x...x.x...', .5); m.pat('shaker', 'xgogxgogxgogxgog', .5); if (i === 3) m.pat('tom', '....x.xx..xxx.xx', .8); return; }
      if (i === 0) m.drum('becken', 0, .75); if (stopp) { m.pat('kick', 'x...x...........', .9); m.pat('snare', '........x.xxx.xx', .7); return; }
      m.pat('kick', i % 2 ? 'x..x..x...x..x..' : 'x.....x...x.....', .9); m.pat('snare', m.last ? '....x..g.g..x.xx' : '....x..g.g..x..g', .75); m.pat('hat', 'xgogxgogxgogxgog', .3 + h * .25); m.pat('hatauf', '..............x.', .55); m.pat('shaker', 'o.xgo.xgo.xgo.xg', .35); if (sec[0] === 'R') m.pat('rim', 'x..x..x...x.x...', .45);
    } };
  T.coupende = { id: 'coupende', name: 'War ja nichts passiert', g: 1.05, bpm: 84, sw16: .2, hum: .008,
    mix: { tasten: { g: .7, p: -.12, r: .25 }, bass: { g: .6 }, gitarre: { g: .8, p: .3, r: .15 }, flöte: { g: 1.2, p: .15, r: .4 }, blech: { g: .7, p: -.1, r: .3 }, fläche: { g: .9, r: .4 }, kickweich: { g: .6 }, besen: { g: .85, p: .08, r: .1 }, hat: { g: 1.1, p: .22 } }, form: () => [['A', 8], ['A2', 8]],
    bar(m) { const { sec, i } = m; for (const { ch, b, l } of K.E.bar(i)) { m.chd('tasten', b, ch, l * .9, .5, { c: 62, strum: .012 }); m.note('bass', b, m.bn(ch.bass, 28), l * .6, .75); if (l === 4) m.note('bass', 2.5, m.bn((ch.root + 7) % 12, 28), 1.2, .55); m.chd('gitarre', b + 1.5, ch, .12, .4, { c: 66, n: 3 }); m.chd('fläche', b, ch, l, .4, { c: 66, n: 3 }); } m.mel(sec === 'A' ? 'flöte' : 'blech', KF[i], .55); if (sec === 'A2') m.second('flöte', KF[i], (b) => K.E(i, b), .35); m.pat('kickweich', 'x.....o...x.....', .8); m.pat('besen', '....x.......x..g', .62); m.pat('hat', 'o.x.o.x.o.x.o.xg', .5); } };
}

// ---------- Spannung ----------
const G = prog('Cm | Cm | Abmaj7 | G7 | Cm | Fm6 | Db | G7b9');
T.tense = { id: 'tense', name: 'Fußspuren aus Tinte', g: 1.10, bpm: 104, hum: .004,
  mix: { staccato: { g: 0.63, p: -.2, r: .25 }, pizz: { g: 1.09, p: .25, r: .3 }, streicher: { g: 1.28, r: .45 }, bass: { g: 0.71, r: .05 }, pauke: { g: 0.6, p: -.1, r: .3 }, uhr: { g: 0.99, p: .35, r: .2 }, flöte: { g: 2.5, p: .3, r: .5 }, tom: { g: 1.32, p: .1, r: .2 }, chor: { g: 0.52, r: .5 } },
  form: () => [['leise', 8], ['A', 8], ['A', 8]],
  bar(m) {
    const { sec, i } = m, ch = G(i), r = m.bn(ch.bass, 36), A = sec === 'A', h = m.heat; m.pat('uhr', 'x.o.x.o.x.o.x.o.', .6); m.chd('streicher', 0, ch, 4, .36, { c: 58, n: 3 });
    const o = [0, 0, 3, 0, 2, 0, i % 2 ? 7 : -1, 0], third = (ch.pcs[1] - ch.root + 12) % 12; for (let q = 0; q < 8; q++) if (A || q % 4 === 0 || q === 6) m.note('staccato', q / 2, r + 12 + (o[q] === 3 ? third : o[q] === 2 ? (third === 3 ? 2 : 1) : o[q]), .3, q % 4 ? .5 : .74);
    m.note('bass', 0, r - (r > 40 ? 12 : 0), 1.2, .6); if (A) m.note('bass', 2.5, r - (r > 40 ? 12 : 0), .4, .44); if (i % 2 === 0) m.drum('pauke', 0, .55); if (A && i % 4 === 3) m.pat('pauke', '........x.x.xxxx', .4 + h * .3);
    if (i % 2) for (const [b, k] of [[1, 2], [1.5, 1], [2, 0], [3, 2]]) if (m.chance(.8)) m.note('pizz', b, m.voic(ch, 74, 3)[k], .3, .5); if (A && h > .45) m.pat('tom', 'x..x..x...x..x..', .42); if (i === 7) m.chd('chor', 0, ch, 4, .5, { c: 65, n: 4 }); if (!A && i % 4 === 2) m.mel('flöte', 'G5/2 Ab5/1 G5/1', .4);
  } };

// ---------- Stadtfest: Tanz im 6/8 ----------
const F = { A: prog('D | D | C | C:3 Am:3 | D | G | Am | D', 6), B: prog('G | D | C | Am | G | D | C:3 Am:3 | D', 6) };
const FA = ['D5/2 E5/1 F#5/2 G5/1', 'A5/3 F#5/2 D5/1', 'G5/2 F#5/1 E5/2 D5/1', 'E5/3 C5/2 E5/1', 'D5/2 E5/1 F#5/2 G5/1', 'B5/2 A5/1 G5/2 F#5/1', 'E5/2 F#5/1 G5/1 F#5/1 E5/1', 'D5/3 D5/3'], FB = ['B5/2 B5/1 B5/2 A5/1', 'A5/2 F#5/1 D5/3', 'G5/2 G5/1 G5/2 F#5/1', 'E5/3 A4/3', 'B5/2 B5/1 B5/1 A5/1 G5/1', 'A5/2 F#5/1 A5/2 F#5/1', 'E5/1 F#5/1 G5/1 E5/2 C5/1', 'D5/3 D5/3'];
T.festival = { id: 'festival', name: 'Hochzeit auf dem Markt', g: 1.07, bpm: 348, beats: 6, hum: .006,
  mix: { schalmei: { g: 1.85, p: .16, r: .25 }, geige: { g: 1.64, p: -.2, r: .28 }, akkordeon: { g: 1.03, p: -.1, r: .2 }, laute: { g: 0.56, p: .3, r: .15 }, bass: { g: 0.6, r: .04 }, davul: { g: 0.59, p: 0, r: .12 }, schellen: { g: 1.04, p: -.3, r: .12 }, rute: { g: 0.96, p: .22, r: .1 }, clap: { g: 0.53, p: .1, r: .3 }, flöte: { g: .5, p: .3, r: .3 }, tom: { g: 0.52, r: .1 } },
  form: (l, r) => [...(l ? [] : [['trommel', 4]]), ['A', 8], ['A2', 8], ['B', 8], ['B2', 8], ['A3', 8], [r() < .6 ? 'trommel' : 'B', r() < .6 ? 4 : 8]],
  bar(m) {
    const { sec, i } = m, tr = sec === 'trommel', P = sec[0] === 'B' ? F.B : F.A, voll = /[23]/.test(sec);
    m.pat('davul', i % 2 ? 'x..x.o' : 'x..o.o', .8); m.pat('rute', 'o.xo.x', .5); if (voll || tr) m.pat('schellen', 'xogxog', .6); if (voll || tr && i > 1) m.pat('clap', '...x..', .7); if (m.last) m.pat('tom', '...xxx', .7); if (tr) { m.note('bass', 0, 38, 2.4, .6); m.note('bass', 3, 38, 2.4, .5); if (i > 1) m.chd('akkordeon', 0, C('D5'), 5.6, .4, { c: 57, n: 2 }); return; }
    for (const { ch, b, l } of P.bar(i)) { m.note('bass', b, m.bn(ch.bass, 31), 1.8, .68); if (l === 6) m.note('bass', 3, m.bn((ch.root + 7) % 12, 31), 1.8, .56); for (let q = b; q < b + l; q += 3) { m.chd('laute', q, ch, 1.6, .5, { c: 60, strum: .008 }); m.chd('laute', q + 2, ch, .8, .36, { c: 60, strum: .006 }); if (voll) m.chd('akkordeon', q + 2, ch, .7, .4, { c: 64, n: 3 }); } }
    const s = (sec[0] === 'B' ? FB : FA)[i]; if (sec === 'A' || sec === 'B') m.mel('geige', s, .55); else if (sec === 'A2') m.mel('schalmei', s, .55); else { m.mel('schalmei', s, .5); m.second('geige', s, P(i), .4, 3); } if (sec === 'A3') m.mel('flöte', s, .36, { up: 12 });
  } };

// ---------- Sieg (einmal) ----------
const V = prog('D | G:1 A:1 D:2 | G | A | D | Bm:2 G:2 | Em7:2 A7:2 | D | D');
const VM = ['A4/.5 A4/.25 A4/.25 D5/1 F#5/1 A5/1', 'G5/.75 F#5/.25 E5/1 F#5/2', 'D5/.5 D5/.25 D5/.25 G5/1 B5/1 A5/1', 'A5/.75 G5/.25 F#5/.5 E5/.5 E5/2', 'F#5/1 F#5/.5 G5/.5 A5/1 D6/1', 'B5/1 A5/.5 G5/.5 F#5/1 G5/1', 'E5/.5 F#5/.5 G5/.5 B5/.5 A5/1 C#5/1', 'D5/4', '-/4'];
T.victory = { id: 'victory', name: 'Gold!', g: 1.04, bpm: 124, once: true, hum: .004,
  mix: { blech: { g: 1.46, p: .1, r: .3 }, geige: { g: 1.69, p: -.25, r: .3 }, tuba: { g: 0.8, r: .1 }, laute: { g: 0.64, p: -.3, r: .15 }, streicher: { g: 0.65, r: .35 }, pauke: { g: 0.6, r: .2 }, snare: { g: 1.06, p: .1, r: .15 }, becken: { g: 0.8, r: .25 }, glock: { g: 0.81, p: .3, r: .4 }, kick: { g: 0.68 } },
  form: () => [['A', 9]],
  bar(m) { const { i } = m, P = V; if (i === 8) return; for (const { ch, b, l } of P.bar(i)) { m.note('tuba', b, m.bn(ch.bass, 33), l * .7, .6); m.chd('streicher', b, ch, l, .5, { c: 62, n: 3 }); if (i < 7) m.chd('laute', b, ch, l, .45, { c: 62, strum: .02 }); } m.mel('blech', VM[i], .66); if (i > 3) m.second('blech', VM[i], (b) => P(i, b), .42, 3); if (i > 3) m.mel('geige', VM[i], .5, { up: i === 4 ? 0 : 0 }); if (i === 0 || i === 4 || i === 7) { m.drum('becken', 0, .8); m.drum('pauke', 0, .8); } if (i < 7) { m.pat('snare', 'x..xx.x.x..xx.xx', .4); m.pat('kick', 'x.......x.......', .6); } else m.arp('glock', C('D'), '0 1 2 3 4 5', .25, { c: 76, v: .5, l: 5 }); } };

// ---------- Melancholie ----------
const L = prog('Dm9 | Bbmaj7 | Fmaj7 | C/E | Gm7 | Dm/F | Bb6 | A7sus:2 A7:2');
const LA = ['A4/2 D5/1 E5/1', 'F5/2.5 E5/.5 D5/1', 'C5/2 A4/2', 'G4/3 -/1', 'Bb4/2 D5/1 G5/1', 'F5/2 E5/1 D5/1', 'D5/1 C5/1 Bb4/1 A4/1', 'A4/2 C#5/2'];
T.melancholy = { id: 'melancholy', name: 'Regen auf dem Schwanenteich', g: 1.16, bpm: 63, hum: .012,
  mix: { tasten: { g: 0.97, p: -.08, r: .4 }, streicher: { g: 1, r: .55 }, flöte: { g: 1.71, p: .15, r: .6 }, geige: { g: .44, p: -.15, r: .55 }, bass: { g: 0.85, r: .05 }, fläche: { g: 0.96, r: .5 }, glock: { g: 2.18, p: .35, r: .6 } },
  form: (l) => [...(l ? [] : [['ein', 4]]), ['A', 8], ['Z', 8], ['A2', 8], ['ein', 4]],
  bar(m) { const { sec, i } = m; for (const { ch, b, l } of L.bar(i)) { m.arp('tasten', ch, l === 4 ? '0 1 2 3 2 1 2 1' : '0 1 2 3', .5, { b, c: 61, v: .42, l: 2.4 }); m.note('bass', b, m.bn(ch.bass, 29), l * .9, .55); m.chd(sec === 'ein' ? 'fläche' : 'streicher', b, ch, l, .42, { c: 62, n: 3 }); } if (sec === 'A') m.mel('flöte', LA[i], .5); if (sec === 'A2') { m.mel('geige', LA[i], .5); m.second('flöte', LA[i], (b) => L(i, b), .3, 3); } if (sec === 'Z') m.solo('tasten', (b) => L(i, b), { key: 5, scale: 'penta', lo: 69, hi: 86, dens: .5, v: .44 }); if (i % 4 === 3) m.note('glock', 2, L(i, 2).pcs[0] + 84, 2, .3); } };

// ---------- Autoradio ----------
const H = { A: prog('Am | Am | F | G | Am | Am | F | E7'), B: prog('F | G | Am | Am | F | G | E7 | E7') }, HA = ['A4/.5 C5/.5 E5/1 D5/.5 C5/.5 B4/1', 'A4/.5 C5/.5 E5/1 A5/1 G5/1', 'F5/.5 E5/.5 C5/1 A4/1 C5/1', 'B4/.5 C5/.5 D5/1 B4/1 G4/1', 'A4/.5 C5/.5 E5/1 D5/.5 C5/.5 B4/1', 'C5/.5 D5/.5 E5/1 G5/1 E5/1', 'F5/.5 E5/.5 D5/.5 C5/.5 A4/2', 'B4/1 G#4/1 E4/2'];
T.radio_hammer = { id: 'radio_hammer', name: 'Laute, aber laut', g: 0.78, bpm: 142, hum: .003,
  mix: { sub: { g: 0.59 }, laute: { g: 0.91, p: -.12, r: .2 }, schalmei: { g: 2.28, p: .15, r: .25 }, chor: { g: 0.9, r: .4 }, kick: { g: 0.59 }, clap: { g: 0.51, r: .15 }, hat: { g: 0.95, p: .15 }, davul: { g: 0.57, r: .2 } }, form: (l) => [...(l ? [] : [['ein', 4]]), ['A', 8], ['A2', 8], ['B', 8]],
  bar(m) { const { sec, i } = m, P = sec === 'B' ? H.B : H.A, ch = P(i), r = m.bn(ch.bass, 28); if (sec !== 'B') m.mel('laute', HA[i % 8], .7); else m.arp('laute', ch, '0 2 1 3 2 1 2 0', .5, { c: 66, v: .55 }); if (sec === 'A2' || sec === 'B') { if (sec === 'A2') m.mel('schalmei', HA[i], .5, { up: 12 }); else m.solo('schalmei', ch, { key: 9, scale: 'harm', lo: 69, hi: 84, dens: .8, v: .5 }); m.chd('chor', 0, ch, 4, .5, { c: 62, n: 3 }); } if (sec === 'ein') return; m.note('sub', 0, r, 1.4, .85); m.note('sub', 1.75, r, .7, .7); if (i % 2) m.note('sub', 3.25, r + 7, .6, .6); m.pat('kick', i % 2 ? 'x......x.....x..' : 'x......x..x.....', .9); m.pat('clap', '........x.......', .9); m.pat('hat', m.pick(['x.x.x.x.x.x.x.x.', 'x.x.x.xxx.x.xxxx', 'x.xxx.x.x.x.x.xx']), .55); if (m.chance(.35)) for (let q = 0; q < 6; q++) m.drum('hat', 3 + q / 6, .3 + q * .05); if (i % 4 === 3) m.pat('davul', '............x.xx', .7); } };
const E = { A: prog('Dm9 | G13 | Cmaj9 | A7b9 | Dm9 | G13 | Cmaj9 | Cmaj9'), B: prog('Fmaj9 | Em7 | Dm9 | Cmaj9 | Fmaj9 | Em7:2 A7b9:2 | Dm9 | G13') };
T.radio_elbe = { id: 'radio_elbe', name: 'Weich wie Auenschlamm', g: 1.11, bpm: 112, sw16: .12, hum: .008,
  mix: { tasten: { g: 0.69, p: -.15, r: .25 }, bass: { g: 0.49, r: .02 }, flöte: { g: 2.04, p: .15, r: .4 }, gitarre: { g: 0.75, p: .3, r: .2 }, streicher: { g: 1.28, r: .4 }, kickweich: { g: 0.8 }, rim: { g: 0.69, p: -.15, r: .2 }, shaker: { g: 1.26, p: .25 }, }, form: () => [['A', 8], ['A', 8], ['B', 8], ['A', 8]],
  bar(m) { const { sec, i } = m, P = sec === 'B' ? E.B : E.A; for (const { ch, b, l } of P.bar(i)) { for (const [q, d, v] of l === 4 ? [[0, .9, .5], [1.5, .4, .36], [2.5, 1.2, .44]] : [[0, .9, .5], [1.5, .4, .36]]) m.chd('tasten', b + q, ch, d, v, { c: 62 }); m.note('bass', b, m.bn(ch.root, 28), 1.3, .74); m.note('bass', b + 1.5, m.bn((ch.root + 7) % 12, 28), .45, .5); if (l === 4) { m.note('bass', 2, m.bn((ch.root + 7) % 12, 28), 1.3, .64); m.note('bass', 3.5, m.bn(ch.root, 28), .45, .46); } m.chd('streicher', b, ch, l, .34, { c: 66, n: 3 }); if (sec === 'B') m.chd('gitarre', b + 1, ch, .5, .4, { c: 67, n: 3, strum: .012 }); } m.solo('flöte', (b) => P(i, b), { key: 0, lo: 70, hi: 88, dens: .6, v: .52 }); m.pat('kickweich', 'x..x....x..x....', .62); m.pat('rim', i % 2 ? '..x..x..x...x...' : 'x..x..x...x..x..', .5); m.pat('shaker', 'xgogxgogxgogxgog', .5); } };
const K = { A: prog('C | C | G7 | G7 | G7 | G7 | C | C | C | C7 | F | F | C | G7 | C:1 G7:1 | C', 2), B: prog('F | F | C | C | G7 | G7 | C | C7 | F | F | C | A7 | Dm | G7 | C:1 G7:1 | C', 2) };
const KA = ['E5/.5 G5/.5 E5/.5 C5/.5', 'E5/1 C5/1', 'D5/.5 F5/.5 D5/.5 B4/.5', 'D5/1 B4/1', 'G4/.5 B4/.5 D5/.5 F5/.5', 'A5/.5 G5/.5 F5/.5 D5/.5', 'E5/.5 G5/.5 C5/1', 'E5/2', 'E5/.5 G5/.5 E5/.5 C5/.5', 'E5/1 Bb4/1', 'A4/.5 C5/.5 F5/.5 A5/.5', 'A5/1 F5/1', 'G5/.5 E5/.5 C5/.5 E5/.5', 'D5/.5 F5/.5 B4/1', 'C5/.5 E5/.5 D5/.5 B4/.5', 'C5/1 -/1'], KB = ['A5/1.5 G5/.5', 'F5/1 A5/1', 'G5/1.5 F5/.5', 'E5/2', 'F5/1.5 E5/.5', 'D5/1 F5/1', 'E5/1 G5/1', 'G5/.5 F5/.5 E5/.5 Bb4/.5', 'A5/1.5 G5/.5', 'F5/1 A5/1', 'G5/.5 A5/.5 G5/.5 E5/.5', 'C#5/2', 'D5/.5 E5/.5 F5/.5 A5/.5', 'G5/1 B4/1', 'C5/.5 E5/.5 D5/.5 B4/.5', 'C5/1 -/1'];
T.radio_trabi = { id: 'radio_trabi', name: 'Mit dir im dritten Gang', g: 1.31, bpm: 122, beats: 2, hum: .006,
  mix: { akkordeon: { g: 1.64, p: .1, r: .15 }, tuba: { g: 0.77, r: .05 }, gitarre: { g: 0.48, p: -.25, r: .1 }, blech: { g: 1.44, p: .28, r: .2 }, snare: { g: 0.79, p: .08, r: .08 }, kick: { g: 0.6 }, hat: { g: 2.01, p: .2 }, flöte: { g: 1.14, p: -.2, r: .2 } }, form: () => [['A', 16], ['A2', 16], ['B', 16], ['A2', 16]],
  bar(m) { const { sec, i } = m, P = sec === 'B' ? K.B : K.A; for (const { ch, b, l } of P.bar(i)) { m.note('tuba', b, m.bn(i % 2 && l === 2 ? (ch.root + 7) % 12 : ch.bass, 31), .55, .7); if (l === 2) m.note('tuba', 1, m.bn((ch.root + 7) % 12, 26), .5, .56); for (let q = b; q < b + l; q++) m.chd('gitarre', q + .5, ch, .22, .55, { c: 64, n: 3, strum: .005 }); } const s = (sec === 'B' ? KB : KA)[i]; m.mel('akkordeon', s, .6, { leg: .82 }); if (sec !== 'A') m.second(sec === 'B' ? 'blech' : 'akkordeon', s, (b) => P(i, b), .42, 3); if (sec === 'A2' && i % 4 === 3) m.arp('flöte', P(i), '0 1 2 3', .25, { b: 1, c: 79, v: .5, l: .8 }); m.pat('kick', 'x...x...', .6); m.pat('snare', i % 8 === 7 ? '..x.x.xx' : '..x...x.', .5); m.pat('hat', 'x.x.x.x.', .4); } };
const W = prog('Am | Am | F | G'), Wa = '0 3 1 2 0 2 3 1 2 0 3 2 1 3 2 1';
T.radio_schwan = { id: 'radio_schwan', name: 'Quak on Beat', g: 1.03, bpm: 128, hum: .001,
  mix: { kick: { g: 0.49 }, synthbass: { g: 0.76 }, synth: { g: 1.29, p: .15, r: .3 }, lead: { g: 1.43, p: -.1, r: .3 }, fläche: { g: 0.53, r: .4 }, clap: { g: 0.73, r: .15 }, hatauf: { g: 0.85, p: .1 }, hat: { g: 2.5, p: -.15 }, quak: { g: 0.71, p: .1, r: .25 }, becken: { g: 0.61, r: .2 } }, form: () => [['ein', 8], ['A', 16], ['luft', 8], ['A2', 16]],
  bar(m) { const { sec, i } = m, ch = W(i), r = m.bn(ch.bass, 28), luft = sec === 'luft'; if (!luft) { m.pat('kick', 'x...x...x...x...', 1); for (const q of [.5, 1.5, 2.5, 3.5]) m.note('synthbass', q, r, .3, .8, { cut: .9 }); if (sec[0] === 'A') for (const q of [.75, 1.75, 2.75, 3.75]) m.note('synthbass', q, r + 12, .16, .5); m.pat('hatauf', '..x...x...x...x.', .7); } m.pat('hat', 'xgogxgogxgogxgog', .4); if (sec !== 'ein') m.arp('synth', ch, Wa, .25, { c: 69, v: .5, l: .9 }); m.chd('fläche', 0, ch, 4, luft ? .7 : .4, { c: 64, n: 3 }); if (sec[0] === 'A') m.pat('clap', '....x.......x...', .7); if (sec === 'A2' || luft && i > 3) m.mel('lead', ['E5/1.5 D5/.5 C5/1 A4/1', 'C5/1.5 D5/.5 E5/2', 'F5/1.5 E5/.5 C5/1 A4/1', 'B4/1 D5/1 G5/2'][i % 4], .55); if (i % 4 === 3 && sec !== 'ein') m.pat('quak', m.pick(['x..x..x.x.......', '......x.x.x.x...', 'x...x...x.x.x...']), .8); if (i === 0) m.drum('becken', 0, .8); if (luft && m.last) for (let q = 0; q < 16; q++) m.drum('clap', q / 4, .2 + q * .04); } };
export const TRACKS = T;
export const MUSIKNAME = { menü: 'menu', titel: 'menu', theme: 'menu', tag: 'day', explore: 'day', erkunden: 'day', town: 'day', stadt: 'day', nacht: 'night', fluss: 'river', elbe: 'river', boat: 'river', rennen: 'race', chase: 'race', verfolgung: 'race', action: 'race', spannung: 'tense', suspense: 'tense', sneak: 'tense', schleichen: 'tense', fest: 'festival', party: 'festival', markt: 'festival', finale: 'race', heist: 'coup', sieg: 'victory', win: 'victory', traurig: 'melancholy', sad: 'melancholy', melancholie: 'melancholy', rain: 'melancholy', credits: 'menu', abspann: 'menu' };
