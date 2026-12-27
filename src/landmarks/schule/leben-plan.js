// Stundenplan der Schule, gerechnet nur aus der Uhr des Spiels (ctx.sky.hour). Kein three.js, nichts, was sich etwas merkt.
import { festtag } from '../../core/edition.js';

/** Unterrichtsblöcke. Eine Spielstunde dauert zweieinhalb Minuten, eine Pause also knapp eine */
export const BLOCK = [[8, 9.5], [9.85, 11.35], [11.85, 12.75], [13, 14]];
/** Was gerade ist: { art: 'leer'|'unterricht'|'pause'|'mittag'|'ag'|'abend', nr, bis } */
export function phase(h) {
  if (h < 8 || h >= 22) return { art: 'leer', nr: -1, bis: 8 }; if (h >= 17) return { art: 'abend', nr: 9, bis: 22 }; if (h >= 14) return { art: 'ag', nr: 8, bis: 17 };
  for (let i = 0; i < BLOCK.length; i++) { if (h < BLOCK[i][0]) return { art: i === 2 ? 'mittag' : 'pause', nr: i, bis: BLOCK[i][0] }; if (h < BLOCK[i][1]) return { art: 'unterricht', nr: i, bis: BLOCK[i][1] }; } return { art: 'ag', nr: 8, bis: 17 };
}
/** Ferien ab Heiligabend, aber nur in der Winteredition */
export const ferien = (ctx) => !!ctx.edition?.winter && ['heiligabend', 'fest', 'danach'].includes(festtag());

/** Räume, in denen nachmittags noch etwas los ist */
export const AG = { S0D: 'Schach', N0E: 'Band', S0B: 'Kunst', S0A: 'Keramik', N0C: 'Schülerzeitung', M1W2: 'Theater', M0O3: 'Turnen', S3A: 'Informatik', M3O4: 'Chor', N4D: 'Astronomie', N1D: 'Lesen', S0F: 'Club', S1C: 'Hausaufgaben' };
const FACH = new Set(['kunst', 'keramik', 'druck', 'medien', 'textil', 'band', 'zeitung', 'werken', 'sport', 'informatik', 'bio', 'physik', 'chemie', 'musik', 'astro', 'schach', 'loggia', 'turmzimmer', 'tulpe', 'hundertwasser']), STILL = new Set(['bibliothek', 'ruhe', 'club', 'mensa', 'baumkammer', 'pflanzen', 'galerie']);
const wuerfel = (id, n) => { let a = 7 + n * 131; for (const c of id) a = a * 31 + c.charCodeAt(0) | 0; a = Math.imul(a ^ a >>> 15, 0x2c1b3c6d); return ((a ^ a >>> 12) >>> 0) / 4294967296; };
/** Anteil besetzter Plätze in einem Raum: 0 = niemand da */
export function quote(R, f) {
  const w = wuerfel(R.id, f.nr);
  if (f.art === 'unterricht') return R.typ === 'klasse' ? w < .12 ? 0 : .72 + w * .2 : FACH.has(R.typ) ? w < .3 ? 0 : .7 : R.typ === 'mensa' ? .06 : STILL.has(R.typ) ? .2 : 0;
  if (f.art === 'mittag') return R.typ === 'mensa' ? .85 : R.typ === 'klasse' ? .16 : STILL.has(R.typ) ? .4 : 0;
  if (f.art === 'pause') return R.typ === 'klasse' ? .22 : R.typ === 'mensa' ? .3 : STILL.has(R.typ) ? .35 : FACH.has(R.typ) ? .1 : 0;
  if (f.art === 'ag') return AG[R.id] ? .5 : 0; return 0;
}
/** steht eine Lehrkraft drin? */
export const lehrkraft = (R, f) => (f.art === 'unterricht' || f.art === 'ag') && quote(R, f) > .3 && (R.typ === 'klasse' || FACH.has(R.typ) || R.typ === 'aula');
/** Klassenstufe aus dem Namen, sonst gemischt */
export const stufe = (R) => { const m = /(\d+)/.exec(R?.name ?? ''); return m && R.typ === 'klasse' ? +m[1] : 0; };
/** Leute auf dem Flur je Trakt */
export const FLURLEUTE = { unterricht: 1, pause: 10, mittag: 8, ag: 3, abend: 0, leer: 0 };
