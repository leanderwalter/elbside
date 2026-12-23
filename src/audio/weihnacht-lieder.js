// Die Lieder der Winter-Edition als Noten. Nur Gemeinfreies, Ton für Ton gegen öffentliche Quellen geprüft:
//   himmel  Vom Himmel hoch, da komm ich her: Martin Luther, Text 1535, Melodie 1539 (Bach BWV 248/9; Mutopia; Wikipedia)
//   ros     Es ist ein Ros entsprungen: Speyer 1599, vierstimmig nach Michael Praetorius 1609 (Wikipedia)
//   selige  O du fröhliche: sizilianische Weise vor 1788, Text Johannes Daniel Falk 1816 (Wikipedia)
//   stille  Stille Nacht: Franz Xaver Gruber 1818, heutige Fassung (Wikipedia)
//   jahre   Alle Jahre wieder: Friedrich Silcher 1842, Text Wilhelm Hey 1837 (Wikipedia)
//   tanne   O Tannenbaum: Volksweise 18. Jh., Text August Zarnack und Ernst Anschütz bis 1824 (Wikipedia)
//   jingle  Jingle Bells: James Lord Pierpont 1857, Refrain in der seit 1898 belegten Form (Wikimedia, zwei weitere Abschriften)
// m = Melodie in Takten (Schreibweise wie in compose.js), a = eigene Akkorde dazu, key = Grundton als Tonklasse, beats = Schläge je Takt. Ein erster Takt mit Pausen vorn ist der Auftakt.
// satz = Alt, Tenor, Bass zum selben Takt, schon um up Halbtöne versetzt (Stimmführung ausgerechnet, keine Parallelen; ros nach Praetorius); v = Vokale der ersten Strophe, einer je Melodieton
import { chord, melody } from './compose.js';
const t = (s) => s.split('|').map((x) => x.trim());
export const LIED = {
  himmel: { key: 0, beats: 4, auf: 1,
    m: t('-/3 C5/1 | B4 A4 B4 G4 | A4 B4 C5 C5 | C5 G4 G4 E4/.5 F4/.5 | G4/1 F4 E4 E4 | A4 A4 G4/.5 A4/.5 B4/1 | C5/.5 B4/.5 A4/1 G4 C5 | B4 A4 G4 A4/.5 G4/.5 | F4/.5 E4/.5 D4/1 C4/2'),
    a: 'C | G:1 Am:1 G:1 C:1 | F:1 G:1 C:2 | Am:1 C:1 G/B:1 C:1 | C/G:1 G7:1 C:1 Am:1 | F:1 Dm:1 G:1 Em:1 | Am:1 D7:1 G:1 Am:1 | Em:1 F:1 C/E:1 F:1 | Dm:1 G7:1 C:2',
    v: 'oieoaoie iioueeoee eueeeiiioi aoiiuuaaei', up: 2, satz: [
      '-/3 A4/1 | A4/1 F#4 A4 F#4 | G4/1 E4 F#4 F#4 | F#4/1 F#4 E4 D4 | D4/1 C#4 D4 D4 | D4/1 G4 E4 F#4 | F#4/1 G#4 A4 F#4 | F#4/1 D4 D4 D4 | E4/1 C#4 A3/2',
      '-/3 F#4/1 | E4/1 D4 E4 D4 | D4/1 A3 A3 A3 | B3/1 A3 A3 A3 | F#3/1 A3 A3 B3 | B3/1 B3 C#4 A3 | B3/1 D4 C#4 B3 | A3/1 G3 A3 G3 | G3/1 G3 F#3/2',
      '-/3 D3/1 | A3/1 B3 A3 D3 | G2/1 A2 D3 D3 | B2/1 D3 C#3 D3 | A2/1 A2 D3 B2 | G3/1 E3 A3 F#3 | B2/1 E3 A2 B2 | F#3/1 G3 F#3 G3 | E3/1 A2 D3/2',
    ] },
  selige: { key: 0, beats: 4,
    m: t('G4/2 A4/2 | G4/1.5 F4/.5 E4/1 F4/1 | G4/2 A4/2 | G4/1.5 F4/.5 E4/1 F4/1 | G4/2 G4/2 | A4/2 B4/1 C5/1 | B4/2 A4/2 | G4/4 | D4/1.5 E4/.5 D4/1 E4/1 | F4/1.5 G4/.5 F4/2 | E4/1.5 F4/.5 E4/1 F4/1 | G4/1.5 A4/.5 G4/2 | C5/1 B4 A4 G4 | C5 A4 G4 F4 | E4/2 D4/2 | C4/4'),
    a: 'C:2 F:2 | C | C:2 F:2 | C | C:2 G/B:2 | Am:2 G:1 Am:1 | G/D:2 D7:2 | G | G | G7 | C | C | C:1 G:1 F:1 C/E:1 | F:2 C/E:1 F:1 | C/G:2 G7:2 | C',
    v: 'ouoiee oueiee aeieeaaa eeieooe iiieooe ooeeoeioiea', up: 2, satz: [
      'D4/2 D4 | D4/2 D4 | D4/2 D4 | D4/2 D4 | D4/2 E4 | D4/2 E4/1 D4 | E4/2 D4 | C#4/4 | C#4/2 C#4 | C#4/1.5 C#4/.5 C#4/2 | D4/2 D4 | F#4/2 F#4 | F#4/1 E4 G4 D4 | D4/1 D4 D4 D4 | D4/2 C#4 | A3/4',
      'F#3/2 G3 | F#3/2 A3 | F#3/2 G3 | F#3/2 A3 | F#3/2 E3 | F#3/2 A3/1 F#3 | A3/2 G#3 | A3/4 | A3/2 A3 | A3/1.5 G3/.5 A3/2 | A3/2 A3 | A3/2 A3 | A3/1 A3 D4 A3 | B3/1 G3 A3 B3 | A3/2 G3 | F#3/4',
      'D3/2 G2 | D3/2 D3 | D3/2 G2 | D3/2 D3 | D3/2 C#3 | B2/2 A2/1 B2 | E3/2 E3 | A2/4 | A2/2 A2 | A2/1.5 A2/.5 A2/2 | D3/2 D3 | D3/2 D3 | D3/1 A3 G3 F#3 | G3/1 G2 F#2 G2 | A2/2 A2 | D3/4',
    ] },
  stille: { key: 0, beats: 6,
    m: t('G4/1.5 A4/.5 G4/1 E4/3 | G4/1.5 A4/.5 G4/1 E4/3 | D5/2 D5/1 B4/3 | C5/2 C5/1 G4/3 | A4/2 A4/1 C5/1.5 B4/.5 A4/1 | G4/1.5 A4/.5 G4/1 E4/3 | A4/2 A4/1 C5/1.5 B4/.5 A4/1 | G4/1.5 A4/.5 G4/1 E4/3 | D5/2 D5/1 F5/1.5 D5/.5 B4/1 | C5/3 E5/3 | C5/1.5 G4/.5 E4/1 G4/1.5 F4/.5 D4/1 | C4/5 -/1'),
    a: 'C | C | G7 | C | F | C | F | C | G7 | C | C:3 G7:3 | C',
    v: 'iiea aiea aee aaa uaaeo aiea oeaei oiea aiiie uu aaiiie u', up: 0, satz: [
      'E4/2 E4/1 C4/3 | E4/2 E4/1 C4/3 | F4/2 F4/1 F4/3 | E4/2 E4/1 E4/3 | F4/2 F4/1 F4/2 F4/1 | E4/2 E4/1 E4/3 | F4/2 F4/1 F4/2 F4/1 | E4/2 E4/1 E4/3 | F4/2 F4/1 G4/1.5 F4/.5 F4/1 | E4/3 G4 | E4/1.5 E4/.5 C4/1 B3/1.5 B3/.5 B3/1 | G3/5',
      'G3/2 G3/1 G3/3 | G3/2 G3/1 G3/3 | B3/2 B3/1 D4/3 | C4/2 C4/1 C4/3 | C4/2 C4/1 A3/2 C4/1 | C4/2 C4/1 C4/3 | C4/2 C4/1 A3/2 C4/1 | C4/2 C4/1 C4/3 | B3/2 B3/1 B3/1.5 B3/.5 G3/1 | G3/3 G3 | G3/1.5 G3/.5 G3/1 F3/1.5 G3/.5 F3/1 | E3/5',
      'C3/2 C3/1 C3/3 | C3/2 C3/1 C3/3 | G3/2 G3/1 G3/3 | C3/2 C3/1 C3/3 | F3/2 F3/1 F3/2 F3/1 | C3/2 C3/1 C3/3 | F3/2 F3/1 F3/2 F3/1 | C3/2 C3/1 C3/3 | G3/2 G3/1 G3/1.5 G3/.5 G2/1 | C3/3 C3 | C3/1.5 C3/.5 C3/1 G2/1.5 G2/.5 G2/1 | C3/5',
    ] },
  ros: { key: 5, beats: 4, auf: 2,
    m: t('-/2 C5/2 | C5/1 C5 D5 C5 | C5/2 A4/2 | Bb4/2 A4/1 G4/2 | -/1 F4/2 E4/1 | F4/2 -/1 A4/1 | G4 E4 F4 D4 | C4/2 -/1 C5/1 | C5 C5 D5 C5 | C5/2 A4/2 | Bb4/2 A4/1 G4/2 | -/1 F4/2 E4/1 | F4/3 -/1'),
    a: 'F | F:2 Bb:1 F:1 | C:2 Dm:2 | Bb:2 F:1 C:1 | Bb:2 C:2 | F | Gm:1 Am:1 F:1 G:1 | C | C:1 F:1 Bb:1 F:1 | C:2 D:2 | Gm:2 Dm:1 Bb:1 | C | F',
    v: 'eiaoeue aaeuea uaaiaa ieiaeie oueaea', up: 0, satz: [
      '-/2 A4/2 | A4/1 F4 F4 F4 | E4/2 D4 | D4/2 C4/1 C4 | D4/1.5 A3/.5 C4/2 | C4/2 -/1 F4/1 | D4 C4 C4 B3 | C4/.5 D4/.5 E4/1 -/1 E4/1 | G4 F4 F4 F4 | E4/2 D4 | D4/2 F4/1 D4 | E4 F4 G4 C4 | C4/3',
      '-/2 C4/2 | C4/1 A3 Bb3 A3 | G3/2 F3 | F3/2 A3/1 C4 | Bb3/1 A3/2 G3/1 | A3/2 -/1 C4/1 | Bb3 A3 A3 G3 | G3/2 -/1 G3/1 | G3 A3 Bb3 A3 | G3/2 F#3 | G3/2 C4/1 Bb3 | A3/2 G3 | A3/3',
      '-/2 F3/2 | F3/1 F3 Bb3 F3 | C3/2 D3 | Bb2/2 F3/1 E3 | D3/2 C3 | F2/2 -/1 F3/1 | G3 A3 F3 G3 | C3/2 -/1 C3/1 | E3 F3 Bb2 F3 | C3/2 D3 | G2/2 A2/1 Bb2 | C3/2 C3 | F2/3',
    ] },
  jahre: { key: 0, beats: 4,
    m: t('G4/1.5 A4/.5 G4/1 F4/1 | E4/2 D4/2 | C4/1 D4/.5 E4/.5 F4/1 E4/1 | D4/3 -/1 | E4/1 G4 A4 G4 | C5/2 B4/1 A4/1 | G4/1 F4/.5 E4/.5 F4/1 G4/1 | E4/3 -/1'),
    a: 'C:3 F:1 | C:2 G:2 | Am:2 F:1 C:1 | G | C:2 F:1 C/E:1 | Am:2 G:1 F:1 | C/E:1 F:1 G7:2 | C',
    v: 'aeaeie oaaiui aieeiee oiieei', up: 0, satz: [
      'E4/2 E4/1 C4 | C4/2 B3 | A3/1.5 C4/.5 C4/1 C4 | B3/3 | C4/1 C4 C4 C4 | C4/2 D4/1 F4 | C4/1 C4 B3 B3 | C4/3',
      'G3/2 G3/1 A3 | G3/2 G3 | E3/1.5 A3/.5 A3/1 G3 | G3/3 | G3/1 E3 F3 G3 | E3/2 G3/1 C4 | G3/1 A3 G3 F3 | G3/3',
      'C3/2 C3/1 F3 | C3/2 G2 | A2/1.5 A2/.5 F2/1 C3 | G2/3 | C3/1 C3 F2 E2 | A2/2 G2/1 F2 | E2/1 F2 G2 G2 | C3/3',
    ] },
  tanne: { key: 7, beats: 3, auf: .5,
    m: t('-/2.5 D4/.5 | G4/.75 G4/.25 G4/1 A4/1 | B4/.75 B4/.25 B4/1.5 B4/.5 | A4/.5 B4/.5 C5/1 F#4/1 | A4/1 G4/1 -/.5 D4/.5 | G4/.75 G4/.25 G4/1 A4/1 | B4/.75 B4/.25 B4/1.5 B4/.5 | A4/.5 B4/.5 C5/1 F#4/1 | A4/1 G4/1 -/.5 D5/.5 | D5/.5 B4/.5 E5/1.5 D5/.5 | D5/.5 C5/.5 C5/1.5 C5/.5 | C5/.5 A4/.5 D5/1.5 C5/.5 | C5/.5 B4/.5 B4/1 -/.5 D4/.5 | G4/.75 G4/.25 G4/1 A4/1 | B4/.75 B4/.25 B4/1.5 B4/.5 | A4/.5 B4/.5 C5/1 F#4/1 | A4/1 G4/1.5 -/.5'),
    a: 'G | G:2 D/F#:1 | G:2 E7:1 | Am:2 D7:1 | D7:1 G:2 | G:2 D/F#:1 | G:2 E7:1 | Am:2 D7:1 | D7:1 G:2 | G7/B:1 C:2 | D7 | D7 | D7:1 G:2 | G:2 D/F#:1 | G:2 E7:1 | Am:2 D7:1 | D7:1 G:2' },
  jingle: { key: 0, beats: 4, refrain: 16,
    m: t('G4/1 E5 D5 C5 | G4/3 G4/.5 G4/.5 | G4/1 E5 D5 C5 | A4/4 | A4/1 F5 E5 D5 | B4/4 | G5/1 G5 F5 D5 | E5/4 | G4/1 E5 D5 C5 | G4/4 | G4/1 E5 D5 C5 | A4/3 A4/1 | A4/1 F5 E5 D5 | G5/1 G5 G5 G5 | A5/1 G5 F5 D5 | C5/2 G5/2 | E5/1 E5 E5/2 | E5/1 E5 E5/2 | E5/1 G5 C5/1.5 D5/.5 | E5/4 | F5/1 F5 F5/1.5 F5/.5 | F5/1 E5 E5 E5/.5 E5/.5 | E5/1 D5 D5 E5 | D5/2 G5/2 | E5/1 E5 E5/2 | E5/1 E5 E5/2 | E5/1 G5 C5/1.5 D5/.5 | E5/4 | F5/1 F5 F5/1.5 F5/.5 | F5/1 E5 E5 E5/.5 E5/.5 | G5/1 G5 F5 D5 | C5/4'),
    a: 'C | C | C | F | Dm | G | G7 | C | C | C | C | F | Dm | G | G7 | C | C | C | C | C | F | C | D7 | G | C | C | C | C | F | C | G7 | C' },
};

/** Akkordfolgen lesen: -> akk(takt, schlag) und akk.takt(i) -> [{ch, b, l}]; up versetzt um Halbtöne */
export function akkorde(k, up = 0) {
  const L = LIED[k], B = L.a.split('|').map((b) => { let t0 = 0; const q = b.trim().split(/\s+/); return q.map((x) => { const [n, l] = x.split(':'), d = l ? +l : L.beats / q.length, r = { ch: versetzt(n, up), b: t0, l: d }; t0 += d; return r; }); });
  const f = (i, b = 0) => { const q = B[(i % B.length + B.length) % B.length]; return (q.find((x) => b < x.b + x.l - 1e-6) ?? q.at(-1)).ch; }; f.takt = (i) => B[(i % B.length + B.length) % B.length]; f.n = B.length; return f;
}
const CH = new Map();
/** Akkord nach Name, um up Halbtöne versetzt */
export function versetzt(n, up = 0) { const id = n + up; let c = CH.get(id); if (!c) { const o = chord(n), z = (p) => ((p + up) % 12 + 12) % 12; CH.set(id, c = up ? { name: id, root: z(o.root), bass: z(o.bass), iv: o.iv, pcs: o.pcs.map(z) } : o); } return c; }
const ST = new Map();
/** Stimme 0 (Melodie) bis 3 (Bass) als flache Liste [{t, m, l, v}] mit Schlägen ab Liedanfang, in der Lage des Satzes */
export function stimme(k, n = 0) {
  const id = k + n; let o = ST.get(id); if (o) return o; const L = LIED[k], up = n ? 0 : L.up ?? 0; o = []; (n ? L.satz[n - 1].split('|') : L.m).forEach((s, i) => { for (const e of melody(s)) o.push({ t: i * L.beats + e.b, m: e.m + up, l: e.l }); });
  if (L.v) { const v = L.v.replace(/ /g, ''), S = n ? stimme(k) : o; if (!n) o.forEach((e, i) => { e.v = v[i] ?? 'a'; }); else for (const e of o) e.v = (S.findLast((q) => q.t <= e.t + 1e-6) ?? S[0]).v; } ST.set(id, o); return o;
}
