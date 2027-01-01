// Startmenü, Pause, Ladebild und die ersten Hinweise. Alles in einem Bild: ein gedruckter Anschlag über der laufenden Stadt.
// ctx.menu: open (bool), screen, show(id, opt), pause(), resume(), start(), begin(fn), playGame(id), daily(), hints, kurs() (Schnellkurs zeigen), kursLaeuft, kursTaste (Aktion, die gerade auf seinem Schild steht)
// Das Ladebild baut sich beim Laden dieses Moduls. Damit man es sieht, muss main.js die Datei früh einbinden: import './ui/menu.js';
import './menu.css';
import { t } from '../core/i18n.js';
import { ACTIONS, PAD } from '../core/input.js';
import { edition } from '../core/edition.js';
import { HANDY, ohneVollbild } from '../core/handy.js';
import { anleitung, seiten } from './anleitung.js';
import { geld as euro } from './ui.js';
import { ersteFahrt } from './erste-fahrt.js';
import { neu } from './neu.js';
import { rueckmeldung } from './rueckmeldung.js';
import { hilfe, Zahnrad } from './hilfe.js';
import { BLATT as KLEINBLATT, PadKarte, blattFarben, padKappe, zeichnung } from './pad-karte.js';
import { schnellkurs } from './schnellkurs.js';

const Q = new URLSearchParams(location.search), TEST = Q.has('test');
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const hash = (s) => { let a = 2166136261; for (const c of s) a = Math.imul(a ^ c.charCodeAt(0), 16777619); return a >>> 0; };
const rng = (a) => () => { a = a + 0x6D2B79F5 | 0; let q = Math.imul(a ^ a >>> 15, 1 | a); q = q + Math.imul(q ^ q >>> 7, 61 | q) ^ q; return ((q ^ q >>> 14) >>> 0) / 4294967296; };

// ---------------------------------------------------------------- Schrift
// Eigene Plakatschrift (Holzlettern, schmal und fett), gezeichnet auf 100 Einheiten Höhe. Breite, Teile (je Teil ein Pfad, gerade/ungerade gefüllt).
const G = {
  A: [58, 'M19 0H39L58 100H38.5L36.2 82H21.8L19.5 100H0ZM24 66H34L29 28Z'], B: [54, 'M0 0H29Q52 0 52 22V30Q52 43 42 48Q54 53 54 68V76Q54 100 29 100H0ZM19 15H27Q33 15 33 22V34Q33 41 27 41H19ZM19 55H27Q35 55 35 63V77Q35 85 27 85H19Z'],
  C: [54, 'M54 41L35 35V23Q35 15 27 15Q19 15 19 24V76Q19 85 27 85Q35 85 35 77V65L54 59V74Q54 100 27 100Q0 100 0 74V26Q0 0 27 0Q54 0 54 26Z'], D: [54, 'M0 0H29Q54 0 54 25V75Q54 100 29 100H0ZM19 15H27Q35 15 35 23V77Q35 85 27 85H19Z'],
  E: [46, 'M0 0H46L43 16H19V41H40V56H19V84H43L46 100H0Z'], F: [45, 'M0 0H45L42 16H19V43H39V58H19V100H0Z'], G: [54, 'M54 40L35 34V23Q35 15 27 15Q19 15 19 24V76Q19 85 27 85Q35 85 35 77V61H28V47H54V100H43L41 92Q35 100 24 100Q0 100 0 74V26Q0 0 27 0Q54 0 54 26Z'],
  H: [54, 'M0 0H19V42H35V0H54V100H35V58H19V100H0Z'], I: [19, 'M0 0H19V100H0Z'], J: [40, 'M21 0H40V75Q40 100 17 100L0 99V83H12Q21 84 21 76Z'], K: [56, 'M0 0H19V38L34 0H54L36 45L56 100H36L24 63L19 74V100H0Z'],
  L: [44, 'M0 0H19V84H41L44 100H0Z'], M: [76, 'M0 0H26L38 56L50 0H76V100H58V38L45 100H31L18 38V100H0Z'], N: [55, 'M0 0H20L37 52V0H55V100H37L18 46V100H0Z'], O: [54, 'M27 0Q54 0 54 26V74Q54 100 27 100Q0 100 0 74V26Q0 0 27 0ZM27 15Q19 15 19 24V76Q19 85 27 85Q35 85 35 76V24Q35 15 27 15Z'],
  P: [54, 'M0 0H29Q54 0 54 24V37Q54 61 29 61H19V100H0ZM19 15H27Q35 15 35 23V38Q35 46 27 46H19Z'], Q: [54, 'M27 0Q54 0 54 26V74Q54 100 27 100Q0 100 0 74V26Q0 0 27 0ZM27 15Q19 15 19 24V76Q19 85 27 85Q35 85 35 76V24Q35 15 27 15Z', 'M29 78H45L59 110H42Z'],
  R: [54, 'M0 0H29Q54 0 54 23V34Q54 47 44 52Q53 56 53 68V100H34V68Q34 59 26 59H19V100H0ZM19 15H27Q35 15 35 22V37Q35 44 27 44H19Z'], S: [54, 'M53 36L34 31V23Q34 14 27 14Q19 14 19 23V26Q19 34 29 41L42 50Q54 59 54 73V76Q54 100 27 100Q0 100 0 75V63L19 68V77Q19 86 27 86Q35 86 35 77V74Q35 66 26 59L12 49Q0 40 0 27V25Q0 0 27 0Q53 0 53 25Z'],
  T: [52, 'M0 0H52L50 17H35.5V100H16.5V17H2Z'], U: [54, 'M0 0H19V77Q19 85 27 85Q35 85 35 77V0H54V75Q54 100 27 100Q0 100 0 75Z'], V: [56, 'M0 0H19.5L28 68L36.5 0H56L39 100H17Z'], W: [82, 'M0 0H19L26 62L33 0H49L56 62L63 0H82L68 100H47L41 48L35 100H14Z'],
  X: [56, 'M1 0H21L28 30L35 0H55L39 49L56 100H36L28 68L20 100H0L17 49Z'], Y: [56, 'M0 0H20L28 38L36 0H56L37.5 62V100H18.5V62Z'], Z: [50, 'M2 0H50V16L21 84H47L50 100H0V84L29 16H4Z'],
  0: [54, 'M27 0Q54 0 54 26V74Q54 100 27 100Q0 100 0 74V26Q0 0 27 0ZM27 15Q19 15 19 24V76Q19 85 27 85Q35 85 35 76V24Q35 15 27 15Z'], 1: [32, 'M12 0H31V100H12V23H0V11Q10 10 12 0Z'], 2: [52, 'M0 38V25Q0 0 26 0Q52 0 52 25V30Q52 42 44 53L22 84H49L52 100H0V84L29 44Q33 38 33 31V23Q33 15 26 15Q19 15 19 23V34Z'],
  3: [53, 'M0 34V24Q0 0 26 0Q52 0 52 23V31Q52 43 42 48Q53 53 53 67V76Q53 100 26 100Q0 100 0 76V65L19 68V77Q19 85 26 85Q34 85 34 77V65Q34 56 25 56H17V42H25Q33 42 33 34V23Q33 15 26 15Q19 15 19 23V31Z'], 4: [54, 'M24 0H45V62H54V78H45V100H27V78H0V63ZM27 62V28L16 62Z'],
  5: [53, 'M2 0H49L46 16H19V38Q24 34 31 34Q53 34 53 58V76Q53 100 26 100Q0 100 0 76V65L19 68V77Q19 85 26 85Q34 85 34 77V56Q34 48 27 48Q21 48 19 54H2Z'], 6: [54, 'M53 34L35 31V23Q35 15 27 15Q19 15 19 24V42Q24 38 31 38Q54 38 54 61V76Q54 100 27 100Q0 100 0 75V26Q0 0 27 0Q53 0 53 25ZM19 60V77Q19 85 27 85Q35 85 35 77V60Q35 52 27 52Q19 52 19 60Z'],
  7: [50, 'M0 0H50V16L28 100H8L30 17H3Z'], 8: [54, 'M27 0Q52 0 52 23V31Q52 43 43 48Q54 53 54 67V77Q54 100 27 100Q0 100 0 77V67Q0 53 11 48Q2 43 2 31V23Q2 0 27 0ZM27 15Q20 15 20 22V34Q20 41 27 41Q34 41 34 34V22Q34 15 27 15ZM27 55Q19 55 19 63V77Q19 85 27 85Q35 85 35 77V63Q35 55 27 55Z'],
  9: [54, 'M1 66L19 69V77Q19 85 27 85Q35 85 35 76V58Q30 62 23 62Q0 62 0 39V24Q0 0 27 0Q54 0 54 25V74Q54 100 27 100Q1 100 1 75ZM35 40V23Q35 15 27 15Q19 15 19 23V40Q19 48 27 48Q35 48 35 40Z'],
  '.': [20, 'M0 90L10 79L20 90L10 101Z'], ',': [20, 'M0 90L10 79L20 90L8 115L3 113L8 98Z'], ':': [20, 'M0 90L10 79L20 90L10 101ZM0 40L10 29L20 40L10 51Z'], '-': [26, 'M0 44H26V59H0Z'], '–': [40, 'M0 44H40V59H0Z'], '!': [20, 'M0 0H20L15 68H5ZM0 90L10 79L20 90L10 101Z'], '’': [14, 'M0 2H14L8 28H1Z'], '&': [54, 'M27 0Q54 0 54 26V74Q54 100 27 100Q0 100 0 74V26Q0 0 27 0Z'], ' ': [22],
};
const PUNKTE = 'M7 -14L16.5 -25L26 -14L16.5 -3ZM29 -14L38.5 -25L48 -14L38.5 -3Z', KERN = { LT: -11, LV: -10, LY: -11, AT: -7, TA: -7, AV: -8, VA: -8, FA: -7, PA: -8, AU: -1, TÄ: -6, RT: -2, LU: -2, KA: 0, 'T.': -8, 'L’': -10, AY: -8, YA: -8, WA: -5, AW: -5 };
/** Text in Plakatlettern als SVG. o: {cls, r: Farbe der verrutschten zweiten Platte ('' = keine), gap, h: Text für Vorleser} */
export function typ(s, o = {}) {
  let x = 0, a = '', p = ''; const gap = o.gap ?? 7;
  for (const c0 of String(s).toUpperCase()) { const u = { Ä: 'A', Ö: 'O', Ü: 'U' }[c0], c = u ?? c0, g = G[c] ?? G['-']; x += KERN[p + c] ?? 0; for (const d of g.slice(1)) a += `<path transform="translate(${x.toFixed(1)})" d="${d}"/>`; if (u) a += `<path transform="translate(${(x + (g[0] - 55) / 2).toFixed(1)})" d="${PUNKTE}"/>`; x += g[0] + (c === ' ' ? 0 : gap); p = c; }
  const w = Math.max(1, x - gap).toFixed(1);
  return `<svg class="em-typ ${o.cls ?? ''}" viewBox="0 0 ${w} 100" style="--w:${(w / 100).toFixed(3)}" role="img" aria-label="${esc(o.h ?? s)}">${o.r === '' ? '' : `<g class="em-r">${a}</g>`}<g class="em-k">${a}</g></svg>`;
}

// ---------------------------------------------------------------- Bilder (Holzschnitt, alles gezeichnet)
const wellen = (y, n, amp, len, x0, x1, off = 0) => { let d = ''; for (let i = 0; i < n; i++) { const Y = y + i * 7, o = (i * 37 + off) % len; d += `M${x0} ${Y}`; for (let x = x0 - o; x < x1; x += len) d += `Q${x + len / 4} ${Y - amp} ${x + len / 2} ${Y}T${x + len} ${Y}`; } return d; };
function haus(x, y, w, h, g, r, wi) { let f = ''; const n = Math.max(1, Math.floor(w / 9)), m = Math.floor((h - 5) / 10); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) f += `M${x + (i + .5) * w / n - 1.7} ${y - h + 5 + j * 10}h3.4v5h-3.4z`; return `<path d="M${x} ${y}V${y - h}L${x + w / 2} ${y - h - g}L${x + w} ${y - h}V${y}Z"/><path class="p" d="${f}"/>${wi ? `<path class="sn" d="M${x - 1} ${y - h}L${x + w / 2} ${y - h - g}L${x + w + 1} ${y - h}Q${x + w * .75} ${y - h + 3} ${x + w / 2} ${y - h}T${x - 1} ${y - h}Z"/>` : r > .5 ? `<path class="l" d="M${x + 2} ${y - h - 1}L${x + w / 2} ${y - h - g + 3}M${x + 5} ${y - h - .5}L${x + w / 2} ${y - h - g + 7}"/>` : ''}`; }
/** Winterfassung des Stadtbilds: Stern statt Sonne, Flocken, weiße Dächer, vorn Buden, Pyramide und Baum, der Schwan trägt Schal */
function winterbild() {
  const r = rng(24); let fl = '', st = ''; for (let i = 0; i < 74; i++) { const x = r() * 640, y = r() * 122; fl += `M${x.toFixed(0)} ${y.toFixed(0)}h.01`; }
  const zack = (n, a, b, w = 0) => { let d = ''; for (let i = 0; i < n * 2; i++) { const q = w + i / n * Math.PI, R = i % 2 ? b : a; d += `${i ? 'L' : 'M'}${(506 + Math.sin(q) * R).toFixed(1)} ${(50 - Math.cos(q) * R).toFixed(1)}`; } return d + 'Z'; }; st = `<path d="${zack(8, 46, 17)}"/><path d="${zack(8, 30, 12, Math.PI / 8)}"/><path class="p" stroke="none" d="${zack(8, 15, 6, Math.PI / 8)}"/>`;
  const bude = (x, w) => `<g transform="translate(${x} 132) scale(1.4)"><path class="ho" d="M-5 0V-30H${w + 5}V0Z"/><path d="M0 0V-17H${w}V0Z"/><path class="p" d="M3 -5V-14H${w - 3}V-5Z"/><path d="M${w / 2 - 4} -5v-5h3v5zM${w / 2 + 2} -5v-7h3v7z"/><path class="sn" d="M-4 -16L4 -28H${w - 4}L${w + 4} -16Q${w * .8} -12 ${w * .7} -16T${w * .4} -16T${w * .15} -16T-4 -16Z"/></g>`;
  const pyr = '<g transform="translate(262 132) scale(1.3)"><path class="ho" d="M-15 0V-34L-22 -38V-51H22V-38L15 -34V0Z"/><path d="M-13 0V-3H13V0ZM-11 -14H11V-17H-11ZM-8 -28H8V-31H-8ZM-10 -3V-14M10 -3V-14M-7 -17V-28M7 -17V-28M-4 -31L0 -44L4 -31Z" stroke="#14110f" stroke-width="1.6"/><path d="M-19 -43L0 -46L19 -43L0 -49ZM-6 -17a1.500 1.500 0 1 1 .1 0M6 -3h-3v-6h3zM-4 -3h-3v-6h3zM1 -3h-2v-7h2zM4 -17h-2v-6h2zM-1 -17h-2v-6h2z"/></g>', baum = '<g transform="translate(311 132) scale(1.35)"><path class="ho" d="M-19 0V-8L-3 -56H3L19 -8V0Z"/><path d="M-3 0V-6H3V0ZM-17 -5L-6 -20H-11L-3 -34H-7L0 -50L7 -34H3L11 -20H6L17 -5Z"/><path class="k2" d="M0 -58l1.800 4.200L6 -52l-4.200 1.800L0 -46l-1.800-4.200L-6 -52l4.200-1.800Z"/><path class="ku" d="M-8 -9h.01M3 -11h.01M10 -8h.01M-3 -22h.01M5 -24h.01M0 -36h.01"/></g>';
  return { himmel: `<g class="rot">${st}</g><path class="fl" d="${fl}"/>`, vorn: `<g class="k">${bude(136, 24)}${bude(182, 21)}${pyr}${baum}</g>`, schal: '<g class="rot sch"><path d="M8.500 9.500Q13 12.500 19 9L20.500 13Q14 17.500 7.500 14Z"/><path d="M9 14L13 14.500L9 27L4 25Z"/></g>' };
}
/** Die Stadt von der Elbe aus: Schlosskirche, Altstadt, Stadtkirche, Brücke, Schwan mit Zettel */
function stadtbild(winter = edition.winter) {
  const wi = winter ? winterbild() : null;
  const r = rng(96); let hs = '', st = ''; for (let x = 128; x < 470;) { const w = 15 + r() * 15, h = 15 + r() * 16; if (!(x > 330 && x < 384)) hs += haus(x, 128, w, h, 8 + r() * 9, r(), wi); x += w - 1; }
  for (let i = 0; i < 26; i++) { const y = 8 + i * 4.1, a = r() * 150, l = 60 + r() * 240; st += `M${a.toFixed(0)} ${y}H${(a + l).toFixed(0)}M${(a + l + 24 + r() * 40).toFixed(0)} ${y}H${Math.min(640, a + l + 90 + r() * 260).toFixed(0)}`; }
  let str = ''; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = i % 2 ? 62 : 74; str += `M${506 + c * 42} ${54 + s * 42}L${506 + c * q} ${54 + s * q}`; }
  const turm = (x) => `<path d="M${x} 128V58H${x + 22}V128ZM${x - 1.5} 58H${x + 23.5}V54H${x - 1.5}ZM${x + 3} 54V40H${x + 19}V54ZM${x + 1.5} 40H${x + 20.5}Q${x + 19} 33 ${x + 14} 31L${x + 12.5} 24H${x + 9.5}L${x + 8} 31Q${x + 3} 33 ${x + 1.5} 40ZM${x + 10.4} 25V12h1.2V25Z"/><path class="p" d="M${x + 8.5} 78v-6q2.5-5 5 0v6zM${x + 8.5} 100v-7q2.5-5 5 0v7zM${x + 6.5} 51v-7h3v7zM${x + 12.5} 51v-7h3v7z"/><path class="l" d="M${x + 2.5} 62V126M${x + 5} 62V126"/>`;
  return `<svg class="em-stadt ${wi ? 'wi' : ''}" viewBox="0 0 640 170" aria-hidden="true" preserveAspectRatio="xMidYMax slice">${wi ? wi.himmel : `<g class="rot"><circle cx="506" cy="54" r="34"/><path d="${str}" fill="none" stroke-width="4"/></g><path class="hi" d="${st}"/>`}
<g class="k"><path d="M0 128H640V132H0Z"/>${hs}
<path d="M42 128V60Q42 56 40 56V50H88V56Q86 56 86 60V128ZM43 50V44H85V50ZM45 44Q46 27 57 23L62 4L63.4 -8H64.6L66 4L71 23Q82 27 83 44ZM40 50V40L42 35L44 40V50ZM84 50V40L86 35L88 40V50Z"/><path class="p" d="M50 80v-12q3-6 6 0v12zM61 80v-12q3-6 6 0v12zM72 80v-12q3-6 6 0v12zM42 88h44v2h-44zM42 59h44v1.6h-44zM61 112v-14q3-6 6 0v14z"/><path class="l" d="M45 92V127M48 92V127M51 92V127M52 41Q54 30 60 27M56 41Q58 33 62 30M46 47H82"/>
<path d="M86 128V88L92 70H150L158 88V128Z"/><path class="p" d="M94 122v-22q3.5-7 7 0v22zM108 122v-22q3.5-7 7 0v22zM122 122v-22q3.5-7 7 0v22zM136 122v-22q3.5-7 7 0v22z"/><path class="l" d="M92 86L96 73M100 86L103 73M108 86L110 73M116 86L117 73M124 86V73M132 86L131 73M140 86L138 73M148 86L145 73"/><path d="M118 70L121 52L124 70Z"/>
${turm(330)}${turm(362)}<path d="M352 50H362V44H352Z"/><path d="M384 128V88L394 66H440L452 88V128Z"/><path class="p" d="M392 122v-20q3.5-7 7 0v20zM406 122v-20q3.5-7 7 0v20zM420 122v-20q3.5-7 7 0v20zM434 122v-20q3.5-7 7 0v20z"/><path class="l" d="M392 85L398 70M401 85L406 70M410 85L413 70M419 85L421 70M428 85L428 70M437 85L436 70"/>
<path d="M470 118H640V123H470ZM494 123H502V146H494ZM562 123H570V146H562Z"/><path d="M470 118L498 100L532 118M532 118L566 100L600 118L634 100" fill="none" stroke="#14110f" stroke-width="3"/><path d="M484 118V109M498 118V100M512 118V108M549 118V109M566 118V100M583 118V109M617 118V109" stroke="#14110f" stroke-width="1.8"/></g>
${wi ? '<g class="k"><path class="sn" d="M92 70H150L158 88H86ZM394 66H440L452 88H384ZM42 44L57 23L64 12L71 23L85 44Q64 38 42 44Z"/></g>' + wi.vorn : ''}<g class="gr"><path d="M0 132H640V170H0Z"/></g><path class="l2" d="${wellen(137, 5, 3.2, 34, 0, 640)}"/>
<g class="sw" transform="translate(212 124)"><path d="M2 26Q6 40 34 39Q62 38 66 20Q56 26 48 22Q34 14 24 24Q18 28 15 22Q12 14 17 8Q21 2 15 -2Q8 -5 5 1L-4 5L5 6Q10 6 8 12Q3 18 2 26Z"/><path class="zz" d="M-22 -2L-6 1L-8 15L-25 11Z"/><path class="zl" d="M-20 2L-9 4M-20.500 5L-10 7M-21 8L-13 9.600"/>${wi ? wi.schal : ''}</g></svg>`;
}
const ICON = { // Sparten der Arcade, 48 x 48
  stadt: 'M8 44V20L4 20V16H8V12H12V16H16V12H20V16H24V20H20V44H16V34Q14 30 12 34V44ZM22 44V28L32 16L42 28V44H36V35H29V44ZM28 27h3v4h-3zM34 27h3v4h-3z',
  elbe: 'M4 28H44L38 38H10ZM23 25V6L36 24H25.500V25ZM21 25V11L11 24ZM4 43Q8 39 12 43T20 43T28 43T36 43T44 43V46Q40 43 36 46T28 46T20 46T12 46T4 46Z',
  strasse: 'M5 33V25L10 23L15 14H31L38 23L44 25V33H40Q39 27 34 27T28 33H20Q19 27 14 27T8 33ZM17 17L14 23H22V17ZM25 17V23H34L29 17ZM14 29.500A4.500 4.500 0 1 1 13.900 29.500ZM34 29.500A4.500 4.500 0 1 1 33.900 29.500Z',
  luft: 'M24 4Q39 4 39 18Q39 26 29 34H19Q9 26 9 18Q9 4 24 4ZM17 9Q13 13 14 20L19 31H21Q17 18 20 7ZM28 7Q31 18 27 31H29L34 20Q35 13 31 9ZM20 36H28V44H20Z',
  sport: 'M24 5A19 19 0 1 1 23.900 5ZM24 14L16 20L19 29H29L32 20ZM23 8L18 9.500L23 12.500ZM8.500 25L13 21L10 16Q8 20 8.500 25ZM39.500 25L35 21L38 16Q40 20 39.500 25ZM15 38L17 32L12 31Q12.500 35.500 15 38ZM33 38L31 32L36 31Q35.500 35.500 33 38Z',
  geschick: 'M6 12L24 4L42 12V34L24 44L6 34ZM9 15V32L22.500 39.500V21ZM39 15L25.500 21V39.500L39 32ZM16 24A2.300 2.300 0 1 1 15.900 24ZM30 26A2.300 2.300 0 1 1 29.900 26ZM35 31A2.300 2.300 0 1 1 34.900 31ZM24 9L15 13L24 17L33 13Z',
};
const EDICON = { sommer: 'M24 10A9 9 0 1 1 23.900 10ZM22.500 0H25.500V7H22.500ZM8 3L13.500 8.500L11.500 10.500L6 5ZM40 3L42 5L36.500 10.500L34.500 8.500ZM4 17.500H11V20.500H4ZM37 17.500H44V20.500H37ZM8 34L13.500 28.500L15.500 30.500L10 36ZM32.500 30.500L34.500 28.500L40 34L38 36ZM2 42Q7.500 36 13 42T24 42T35 42T46 42V46.500Q40.500 52.500 35 46.500T24 46.500T13 46.500T2 46.500Z',
  weihnachten: 'M3 27L10 15H38L45 27Q41 31 38 27.500Q34.500 31 31 27.500Q27.500 31 24 27.500Q20.500 31 17 27.500Q13.500 31 10 27.500Q7 31 3 27ZM8 32H12V36H36V32H40V47H8ZM15 32H18V35H15ZM22 31H26V35H22ZM30 32H33V35H30ZM24 0L25.700 4.300L30 6L25.700 7.700L24 12L22.300 7.700L18 6L22.300 4.300Z' };
/** Umschalter auf dem Startblatt */
const EDITIONEN = [['sommer', 'Sommer'], ['weihnachten', 'Weihnachtsmarkt']];
const edWahl = () => `<div class="em-ed" role="radiogroup" aria-label="Edition"><em>Edition</em>${EDITIONEN.map(([k, n]) => `<button data-f data-a="edition:${k}" role="radio" aria-checked="${k === edition.id}" class="${k === edition.id ? 'an' : ''}"><svg viewBox="0 0 48 48" aria-hidden="true"><path fill-rule="evenodd" d="${EDICON[k]}"/></svg><span>${n}</span></button>`).join('')}</div>`;
const icon = (id, cls = '') => `<svg class="em-ico ${cls}" viewBox="0 0 48 48" aria-hidden="true"><path fill-rule="evenodd" d="${ICON[id] ?? ICON.geschick}"/></svg>`;
/** kleine Holzschnitte zu den Kapiteln, 120 x 64, unten bündig. w = ausgespart */
const KBILD = [
  '<path d="M20 60V26H40V18Q40 14 44 14H70Q74 14 74 18V26H94V60ZM45 19V26H69V19ZM0 60H120V63H0Z"/><path class="w" d="M30 26v34M84 26v34M50 40l9 5-7 6 10 9"/><path d="M98 60L112 52L116 58L104 63Z"/>',
  '<path d="M0 4H120V63H0ZM42 15L80 11L84 52L46 56Z" fill-rule="evenodd"/><path class="w" d="M0 18H40M0 34H42M0 49H44M84 18H120M84 34H120M85 49H120M20 4v14M12 18v16M28 34v15M100 4v14M108 18v16M96 34v15"/><path class="s" d="M50 23L74 20.500M51 30L68 28.500"/>',
  '<g transform="translate(4 40) rotate(-14)"><ellipse cx="12" cy="6" rx="12" ry="6.500"/><ellipse cx="30" cy="5" rx="5.500" ry="5"/></g><g transform="translate(36 14) rotate(-8)"><ellipse cx="12" cy="6" rx="12" ry="6.500"/><ellipse cx="30" cy="5" rx="5.500" ry="5"/></g><g transform="translate(72 36) rotate(-12)"><ellipse cx="12" cy="6" rx="12" ry="6.500"/><ellipse cx="30" cy="5" rx="5.500" ry="5"/></g><path d="M104 16Q112 28 104 32Q96 28 104 16Z"/>',
  '<path d="M8 40H112L98 56H24ZM40 40V27H72L80 40ZM88 40V12H90V40ZM90 13L106 19L90 25Z"/><path class="w" d="M46 32h8M59 32h9"/><path d="M0 60Q7.500 54 15 60T30 60T45 60T60 60T75 60T90 60T105 60T120 60V64H0Z"/>',
  '<path d="M42 2H78Q82 2 82 6V60Q82 64 78 64H42Q38 64 38 60V6Q38 2 42 2ZM43 9V54H77V9Z" fill-rule="evenodd"/><path d="M50 44V18H63Q71 18 71 26Q71 34 63 34H56V44ZM56 23V29H62Q65 29 65 26Q65 23 62 23Z" fill-rule="evenodd"/><path d="M92 20l16-8v5l-14 7zM92 34h18v5H92zM12 12l16 8v4l-16-7zM10 34h18v5H10z"/>',
  '<path d="M44 63V24H42V18H78V24H76V63ZM46 18Q46 8 56 6L60 0L64 6Q74 8 74 18Z"/><path class="w" d="M52 50v-10q3-5 6 0v10M62 50v-10q3-5 6 0v10M44 29h32"/><path d="M86 22Q94 14 100 20Q106 12 116 14Q108 18 104 24Q98 30 90 27ZM118 13l-1 9-9-1 1-8zM0 60H120V63H0Z"/>',
  '<path d="M20 26Q14 26 14 20Q14 12 24 13Q28 2 42 5Q52-2 62 6Q76 4 78 16Q86 17 85 23Q84 27 78 27H20Z"/><path d="M50 28H62L54 40H62L44 58L49 44H42Z"/><path d="M80 64Q78 54 90 54H104Q114 54 112 64ZM88 52Q86 43 96 43H104Q112 43 111 52ZM8 64Q6 54 18 54H30Q40 54 38 64Z"/><path class="w" d="M84 60h24M92 48h14M12 60h22"/>',
  '<circle cx="48" cy="40" r="18" fill="none" stroke-width="6" class="s"/><circle cx="72" cy="40" r="18" fill="none" stroke-width="6" class="s"/><path d="M42 20L48 10L54 20L48 26ZM8 6l4 6-6 2zM24 2l5 4-6 3zM104 8l6 3-5 5zM92 0l6 3-5 4zM112 30l5 5-7 1zM4 34l6-1-1 6zM60 4l4 5-7 1z"/>',
];
/** Wachssiegel statt Medaille: 0 leer, 1 Bronze, 2 Silber, 3 Gold */
let EIN = null; // Eingaben, sobald das Spiel da ist (Tastennamen)
let UI = null; // gleiche Siegel wie auf den Ergebniskarten, sobald das ui-System da ist
function siegel(m, cls = '') { if (m && UI?.medal) return UI.medal(m, `em-sieg s${m} ${cls}`).replace('aria-hidden="true"', `role="img" aria-label="${['', 'Bronze', 'Silber', 'Gold'][m]}"`); let d = ''; for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, r = 20.500 + Math.sin(a * 9) * 1.500 + Math.sin(a * 4 + 1) * 1.100; d += (i ? 'L' : 'M') + (24 + Math.cos(a) * r).toFixed(1) + ' ' + (24 + Math.sin(a) * r).toFixed(1); } return `<svg class="em-sieg s${m} ${cls}" viewBox="0 0 48 48" role="img" aria-label="${['kein Siegel', 'Bronze', 'Silber', 'Gold'][m]}"><path class="a" d="${d}Z"/><circle class="b" cx="24" cy="24" r="14"/><path class="c" d="M24 13L27 20.500L35 21L29 26L31 34L24 29.500L17 34L19 26L13 21L21 20.500Z"/></svg>`; }
const NAGEL = '<svg class="em-nagel" viewBox="0 0 40 40" aria-hidden="true"><ellipse cx="24" cy="27" rx="11" ry="8" fill="#0006"/><path d="M10 12L19 8L29 11L32 20L26 28L15 28L8 21Z" fill="#2b2622"/><path d="M10 12L19 8L29 11L21 16Z" fill="#6a6058"/><path d="M21 16L29 11L32 20L26 28Z" fill="#1a1613"/><path d="M10 12L21 16L15 28L8 21Z" fill="#453d36"/></svg>';
const ZIER = '<svg class="em-zier" viewBox="0 0 200 12" aria-hidden="true" preserveAspectRatio="none"><path d="M0 5H200V7H0Z"/></svg><i class="em-raute"></i>';
/** Risskante als clip-path */
const riss = (seed, tief = 2.4, n = 34) => { const r = rng(seed), p = ['0 0', '100% 0']; for (let i = 0; i <= n; i++) p.push(`${(100 - i / n * 100).toFixed(1)}% ${(100 - r() * tief - (i % 3 ? 0 : tief * .3)).toFixed(2)}%`); return `polygon(${p.join(',')})`; };
let done = false;
/** Papierfasern und abgenutzte Druckfarbe, einmal gerechnet, als CSS-Variablen */
function stoffe() {
  if (done) return; done = true; const r = rng(1517), mk = (n) => { const c = document.createElement('canvas'); c.width = c.height = n; return [c, c.getContext('2d')]; };
  const [w, g] = mk(384); g.fillStyle = '#fff'; g.fillRect(0, 0, 384, 384); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 1500; i++) { g.globalAlpha = .25 + r() * .75; g.beginPath(); g.arc(r() * 384, r() * 384, .25 + r() ** 5 * 2.1, 0, 7); g.fill(); } g.lineWidth = .5; for (let i = 0; i < 46; i++) { g.globalAlpha = .3 + r() * .4; const x = r() * 384, y = r() * 384; g.beginPath(); g.moveTo(x, y); g.lineTo(x + r() * 30 - 15, y + r() * 8 - 4); g.stroke(); }
  const [p, h] = mk(256); h.fillStyle = '#f3ead6'; h.fillRect(0, 0, 256, 256); for (let i = 0; i < 2600; i++) { h.fillStyle = r() > .5 ? '#fff8e6' : '#cdbb93'; h.globalAlpha = .05 + r() * .16; const x = r() * 256, y = r() * 256; h.fillRect(x, y, 1 + r() * 5, .6 + r()); h.fillRect(x - 256, y, 1 + r() * 5, 1); } h.globalAlpha = .3; h.strokeStyle = '#b79f6d'; h.lineWidth = .6; for (let i = 0; i < 34; i++) { const x = r() * 250, y = r() * 250; h.beginPath(); h.moveTo(x, y); h.quadraticCurveTo(x + r() * 12, y + r() * 12 - 6, x + r() * 16, y + r() * 14 - 7); h.stroke(); }
  const s = document.documentElement.style; s.setProperty('--em-worn', `url(${w.toDataURL()})`); s.setProperty('--em-paper', `url(${p.toDataURL()})`);
}

// ---------------------------------------------------------------- Texte
// Fakten: gekürzt aus docs/recherche/fakten.json, dort stehen die Quellen.
const FAKTEN = [
  'Die hölzerne Thesentür ist 1760 verbrannt. Die aus Bronze hängt seit 1858. Ob Luther überhaupt gehämmert hat, ist umstritten.', 'Der Turm der Schlosskirche ist 88 Meter hoch. Oben läuft ein Lied als Mosaik herum: „Ein feste Burg ist unser Gott“.',
  'Im Sommer 2010 standen auf dem Markt 800 Luther aus Kunststoff. In Rot, Grün, Blau und Schwarz.', 'Das Wittenberger Röhrwasser bringt seit dem 16. Jahrhundert Quellwasser in die Altstadt. Rund 20 Brunnen hängen noch dran.', '1524 brauten hier 172 Hausbesitzer ihr eigenes Bier. Es hieß „Guguck“.',
  'Für Februar 1524 war eine Sintflut angesagt. Der Bürgermeister stieg mit einem Viertel Bier auf den Dachboden. Es blieb trocken.', 'Lucas Cranach verdiente als Hofmaler 100 Gulden im Jahr. Ein Student kam mit zehn aus.', 'Auf den Türmen der Stadtkirche standen 1547 Kanonen. Danach wohnten dort oben Leute, bis 1945.',
  'Der Physiker Wilhelm Weber kam 1804 in der Schlossstraße zur Welt. Seine Einheit heißt Wb. Die Autos hier fahren mit WB.', 'Hamlet hat in Wittenberg studiert. Sagt jedenfalls Shakespeare.', 'In der Lutherstube hat sich Zar Peter der Große mit seinem Namen verewigt. Damals ging das noch.',
  'Katharina von Bora führte Haus, Hof, Vieh und Brauerei. In Briefen nannte Luther sie „Herr Käthe“.', 'In der Christnacht 1904 sägte jemand die Luthereiche an. Der Baum lebt, der Täter wurde nie gefunden.', 'Ab 1888 fuhr eine Pferdebahn zum Bahnhof. Der Wagen sprang schon vor der ersten Fahrt aus dem Gleis.',
  'Aus einem DDR-Plattenbau wurde die Hundertwasserschule. In den Fenstern wohnen „Baummieter“. Hundertwasser selbst hat den Umbau nie gesehen.', 'Die Werkssiedlung Piesteritz gilt als größte autofreie Wohnsiedlung Deutschlands. 363 Häuser.', 'Etwa 5000 Tonnen Gebäck kommen jedes Jahr aus Wittenberg. Krümel nicht mitgezählt.',
  'Im Stadtwappen schwimmt ein Lachs.', 'Im August 2002 stand der Elbpegel bei 7,06 Metern.', 'Das Klo unter Luthers Wohnhaus haben Archäologen ausgegraben. Es ist aus Stein.', '500 Bäume aus aller Welt bilden aus der Luft eine Lutherrose. Ein Flug lohnt sich.',
];
// Winter-Edition: kommen beim Laden und in der Pause vor den anderen. Quellen zum Lied: Klugsches Gesangbuch, Wittenberg 1535; Melodie: Schumann, Leipzig 1539.
const FAKTEN_W = ['„Vom Himmel hoch, da komm ich her“ ist von Luther. Gedruckt wurde es 1535 als „Kinderlied auf die Weihnacht Christi“.', 'Die Melodie, die zu „Vom Himmel hoch“ heute alle kennen, kam erst 1539 dazu. Wahrscheinlich ist sie auch von Luther.', '„Vom Himmel hoch“ hat 15 Strophen. Die meisten Familien schaffen drei, dann wird das Essen kalt.'];
const TIPPS_W = ['Glühwein oder Schwalbe, eins von beiden. Käthe passt auf.', 'Martin fliegt im Winter nicht in den Süden. Er hat den Weihnachtsmarkt gefunden.', 'Um fünf ist es dunkel. Das ist kein Fehler, das ist Dezember.', 'Die Straßen sind geräumt. Bremsen darf man trotzdem etwas früher.', 'Kapitel der Geschichte spielen im Juni. Solange eins läuft, ist Sommer.'];
/** setzt in einem Tipp den Namen der Taste ein; beim Laden gibt es noch keine Eingabe, dann gilt die Voreinstellung */
const mitTaste = (s, input) => s.replace(/\{(\w+)\}/g, (_, a) => input ? t(input.label(a)) : ACTIONS[a].k[0].replace('Key', ''));
const TIPPS = [
  'Der Schwan heißt Martin. Leg nichts aus Papier hin, was du noch brauchst.', 'Pferde haben keine Hupe. Reite trotzdem höflich.', 'Mit {schwalbe} pfeifst du nach der Schwalbe. Sie kommt zuverlässiger als der Bus.', 'Wer in die Elbe fällt, wird nass. Mehr passiert nicht.', 'Fahrzeuge kann man mit {use} ausleihen. Zurückgeben ist eine Frage des Charakters.', 'Fallschirm vergessen? Dann bitte nicht vom Turm springen.',
  'Käthe merkt, wenn du ohne Frühstück losgehst.', 'Polizeihauptmeister Bolle drückt ein Auge zu, solange er isst.', 'Kopfsteinpflaster und E-Scooter: Freunde werden die nicht.', 'Die Fähre kommt nicht. Nimm ein Boot.', 'Enten haben auf dem Wasser immer Vorfahrt.', 'Wer rennt, kommt schneller an. Hat uns ein Historiker bestätigt.',
];
const KAPITEL = [
  ['k1', 'Ankunft', 'Koffer kaputt, Großtante wartet. Die Schwalbe auch.'], ['k2', 'Der Fund', 'Hinter einer Wand im Cranach-Hof liegt ein Blatt, das es nicht geben dürfte.'], ['k3', 'Spur der Tinte', 'Das Blatt ist weg. Der Dieb hat Farbe an den Schuhen.'], ['k4', 'Auf der Elbe', 'Rike kennt den Fluss. Tetzlaff kennt nur seinen Koffer.'],
  ['k5', 'Ablass 2.0', 'Eine App vergibt Parksünden. Dagegen hilft nur ein Rennen.'], ['k6', 'Von oben', 'Vom Turm sieht man alles. Auch einen Schwan mit Papier im Schnabel.'], ['k7', 'Das Nest', 'Gewitter, Hochwasser, Sandsäcke. Und ein Tauschgeschäft.'], ['k8', 'Luthers Hochzeit', 'Die ganze Stadt feiert. Fehlt nur noch ein Satz.'],
];
const SPARTE = { stadt: 'Altstadt', elbe: 'Elbe', strasse: 'Straße', luft: 'Luft', sport: 'Sport', geschick: 'Geschick' };

// ---------------------------------------------------------------- Kameraflüge und Startplätze
// Höhen absolut (Welt-y). at: Mitte für das Nachladen. Der Blick wird nach links gedreht, damit das Motiv rechts neben dem Anschlag steht.
const FLUG = [
  { n: 'Schlosskirche', s: '88 Meter Turm, eine berühmte Tür', h: 19.3, w: { h: 15.55 }, sek: 19, at: [-380, 0], pts: [[-250, 34, -150], [-300, 40, -140], [-360, 48, -145], [-420, 58, -140]], look: [[-384, 40, 6], [-390, 44, 4], [-396, 48, 4]] },
  { n: 'Markt', s: 'Rathaus, zwei Denkmäler, Käthes Eck', h: 19, w: { s: 'Buden, Pyramide und zwei Denkmäler mit Schneehaube', h: 16.55, wetter: 'snow' }, sek: 17, at: [-10, 0], pts: [[-50, 12.5, 15], [-49, 14, 12], [-46, 18, 8], [-40, 23, 2]], look: [[20, 20, -25], [22, 21, -25], [26, 23, -23]] },
  { n: 'Elbe', s: 'Vorn Wasser, hinten Brücke, dazwischen Enten', h: 19.4, w: { s: 'Vorn Wasser, hinten Brücke, dazwischen kalte Füße', h: 15.7 }, sek: 18, at: [420, 900], pts: [[110, 5, 1030], [170, 5.5, 1030], [240, 7.5, 1026], [310, 11, 1018]], look: [[532, 15, 1000], [532, 16, 1000], [534, 17, 996]] },
  { n: 'Hundertwasserschule', s: 'Die Bäume zahlen keine Miete', h: 18.6, w: { s: 'Schneefrei wäre schön', h: 15.3 }, sek: 16, at: [950, -1117], pts: [[1036, 38, -1046], [1016, 42, -1032], [975, 46, -1024], [930, 49, -1028]], look: [[948, 21, -1114], [948, 21, -1114], [944, 21, -1116]] },
  { n: 'Collegienstraße', s: 'Einmal quer durch die Weltgeschichte', h: 19.2, w: { h: 16.6, wetter: 'snow' }, sek: 16, at: [560, 180], pts: [[670, 15, 211.5], [654, 17, 207], [632, 20, 200.5], [602, 25, 193]], look: [[520, 15, 172], [480, 15, 160], [430, 16, 147]] },
  { n: 'Stickstoffwerk', s: 'Nachtschicht in Piesteritz', h: 22.3, w: { h: 17.4 }, sek: 18, at: [-4150, -960], pts: [[-3820, 62, -700], [-3850, 66, -760], [-3890, 72, -830], [-3920, 80, -900]], look: [[-4240, 48, -980], [-4250, 50, -980], [-4270, 52, -960]] },
];
// Zehn Startplätze (Lage aus docs/recherche/orte.json und den Systemen für Boote und Flugzeuge). v: Fahrzeug, v2: Ersatz; steg: Bootssteg; flug: Standplatz der Maschine; fest: nicht verrücken; y: Höhe.
const ORTE = [
  { id: 'markt', n: 'Marktplatz', s: 'Schwalbe', w: 'Kopfstein, Luther, Melanchthon und ein Imbiss. Von hier ist alles nah, und die Schwalbe läuft schon warm.', x: -2, z: 14, h: 0 },
  { id: 'hbf', n: 'Hauptbahnhof', s: 'E-Scooter', w: 'Der grüne Bahnhof hat 24 Sitzplätze. Der Scooter hat keinen.', x: 1254, z: -150, h: 1.3, v: 'escooter' },
  { id: 'turm', n: 'Turm der Schlosskirche', s: 'Zu Fuß, mit Aussicht', w: 'Oben in der Türmerstube. Runter geht es auf zwei Arten, eine davon braucht einen Fallschirm.', x: -403.4, z: -9.7, h: -1.8, y: 57.92, fest: true },
  { id: 'anleger', n: 'Steg an den Elbwiesen', s: 'Motorboot', w: 'Die Elbe hat hier Strömung und wenig Eile. Das Boot sieht das anders.', x: 320, z: 985, h: Math.PI, v: 'motorboot', steg: 'elbwiesen' },
  { id: 'bruecke', n: 'Elbbrücke', s: 'Motorrad', w: 'Einmal rüber und zurück. Rückenwind gibt es nur in eine Richtung.', x: 589.1, z: 659.9, h: 3.005, v: 'motorrad', v2: 'schwalbe', fest: true },
  { id: 'flugwiese', n: 'Flugplatz Elbwiese', s: 'Doppeldecker', w: 'Gras, Windsack, Propeller. Die Kühe sind informiert.', x: -518, z: 1852, h: -.067, v: 'doppeldecker', flug: true },
  { id: 'koppel', n: 'Pferdekoppel', s: 'Pferd', w: 'Vier Beine, kein Navi. Findet trotzdem immer zum Futter.', x: -484, z: 548, h: -.4, v: 'pferd' },
  { id: 'schule', n: 'Hundertwasserschule', s: 'Fahrrad', w: 'Goldene Kuppeln, schiefe Fenster, Bäume mit Mietvertrag.', x: 914, z: -1068, h: -.6, v: 'fahrrad' },
  { id: 'siedlung', n: 'Werkssiedlung Piesteritz', s: 'Trabant', w: 'Autofrei seit Generationen. Der Trabant steht deshalb draußen vor dem Tor.', x: -3452, z: -140, h: 0, v: 'trabant', strasse: true },
  { id: 'teich', n: 'Schwanenteich', s: 'Tretboot', w: 'Hier wohnt Martin. Er war zuerst da.', x: 194.6, z: -254.5, h: -.62, v: 'tretboot', steg: 'schwanenteich' },
];

/** andere Worte im Winter, sonst gilt der Text oben */
const ORTE_W = { markt: 'Buden, Lichterketten, gebrannte Mandeln. Die Schwalbe läuft schon warm. Du noch nicht.', anleger: 'Die Elbe hat hier Strömung und wenig Eile. Reinfallen ist im Dezember keine gute Idee.', flugwiese: 'Schnee, Windsack, Propeller. Die Kühe stehen im Stall und sind neidisch.', koppel: 'Vier Beine, eingebaute Sitzheizung. Findet trotzdem immer zum Futter.', teich: 'Hier wohnt Martin. Er friert nicht. Er plant.' };

// ---------------------------------------------------------------- Einstellungen
const pct = (v) => Math.round(v * 100) + ' %';
/** Textgröße: m = Menü, i = Anzeigen im Spiel (--schrift in ui.css) */
const SCHRIFT = { normal: { n: 'Normal', m: 1, i: 1 }, gross: { n: 'Groß', m: 1.18, i: 1.15 }, riesig: { n: 'Sehr groß', m: 1.36, i: 1.3 } };
const ruhig = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
const REGLER = {
  bild: [
    { k: 'quality', n: 'Grafik', art: 'wahl', opt: [['low', 'Niedrig'], ['medium', 'Mittel'], ['high', 'Hoch']], h: 'Mittel sieht gut aus und lässt den Rechner kühl. Niedrig schont ihn am meisten. Hoch zeigt mehr Einzelheiten und braucht spürbar mehr Strom. Ganz sauber erst nach einem Neustart.' },
    { k: 'renderScale', n: 'Schärfe', art: 'zahl', a: .5, b: 1.5, st: .1, d: 1, f: pct, h: 'Die Obergrenze. Kommt die Grafikkarte nicht mit, zeichnet das Spiel von selbst gröber.' },
    { k: 'strom', n: 'Strom sparen: 30 Bilder pro Sekunde', art: 'schalter', d: false, h: 'Der Rechner bleibt kühler, der Akku hält länger. Alles fährt genauso schnell, nur nicht ganz so geschmeidig.' },
    { k: 'fov', n: 'Sichtfeld', art: 'zahl', a: 45, b: 95, st: 5, d: 60, f: (v) => v + '°' },
    { k: 'schrift', n: 'Textgröße', art: 'wahl', opt: Object.keys(SCHRIFT).map((k) => [k, SCHRIFT[k].n]), d: 'normal', h: 'Für Menü, Karten und alles, was beim Spielen im Bild steht.' },
    { k: 'minimap', n: 'Minikarte', art: 'schalter', d: true }, { k: 'subtitles', n: 'Untertitel', art: 'schalter', d: true, h: 'Was die Leute sagen, steht nur hier. Besser an.' },
    { k: 'blut', n: 'Blut', art: 'schalter', d: true, h: 'Wer getroffen oder umgefahren wird, kleckert. Aus: Die Leute fallen nur um.' },
    { k: 'vollbild', n: 'Vollbild', art: 'schalter', eigen: true },
    { k: 'messwerte', n: 'Messwerte', art: 'schalter', d: false, h: 'Zeigt oben Bilder je Sekunde, Rechenzeit, Zeichenaufrufe und Texturen. Auch mit F3.' },
  ],
  tasten: [{ k: 'tastenhilfe', n: 'Tastenhilfe im Bild', art: 'schalter', d: true, h: 'Unten im Bild steht dann immer, welche Taste gerade was macht.' }],
  ton: [
    { k: 'volume', n: 'Gesamt', art: 'zahl', a: 0, b: 1, st: .05, d: .8, f: pct, kanal: 'master' }, { k: 'music', n: 'Musik', art: 'zahl', a: 0, b: 1, st: .05, d: .5, f: pct, kanal: 'music' },
    { k: 'effects', n: 'Geräusche', art: 'zahl', a: 0, b: 1, st: .05, d: 1, f: pct, kanal: 'effects' }, { k: 'sprechen', n: 'Stimmen', art: 'schalter', d: false, h: 'Gemurmel in vier Dialekten. Aus: Alles steht nur im Untertitel.' },
    { k: 'ambience', n: 'Umgebung', art: 'zahl', a: 0, b: 1, st: .05, d: 1, f: pct, kanal: 'ambience', h: 'Vögel, Wind, Elbe, Touristen.' },
  ],
  finger: [ // steht am Handy über dem, was sonst unter „Maus“ steht
    { k: 'fingerGroesse', n: 'Knopfgröße', art: 'wahl', opt: [['klein', 'Klein'], ['normal', 'Normal'], ['gross', 'Groß']], d: 'normal', h: 'Gilt für die runden Knöpfe und den Kreis zum Laufen.' },
    { k: 'linkshaender', n: 'Linkshänder: Seiten tauschen', art: 'schalter', d: false, h: 'Laufen und lenken rechts, die Knöpfe links.' },
  ],
  maus: [
    { k: 'sens', n: 'Tempo beim Umsehen', art: 'zahl', a: .2, b: 3, st: .1, d: 1, f: (v) => v.toFixed(1).replace('.', ',') + '×' }, { k: 'invertY', n: 'Oben ist unten', art: 'schalter', d: false, h: 'Kehrt hoch und runter um. Für Pilotinnen und Piloten.' },
    { k: 'zielhilfe', n: 'Zielhilfe', art: 'wahl', opt: [['stark', 'Stark'], ['leicht', 'Leicht'], ['aus', 'Aus']], d: 'stark', h: 'Stark: Der Blick gleitet aufs nächste Ziel und bleibt dran. Leicht: Er hilft nur ein bisschen. Aus: alles du.' }, { k: 'zielrast', n: 'Zielen einrasten', art: 'schalter', d: true, h: 'Kurz tippen, und du zielst, bis du noch mal tippst. Halten geht immer.' },
    { k: 'shake', n: 'Kamerawackeln', art: 'zahl', a: 0, b: 1, st: .1, get d() { return ruhig() ? .3 : 1; } /* wie camera.js: wer im Betriebssystem weniger Bewegung will, fängt niedrig an */, f: pct, h: 'Bei Kopfsteinpflaster und Rempeleien. Wem schlecht wird: auf null.' },
  ],
};
const TASTEN = [ // was man umlegen darf
  ['fwd', 'Vor, Gas'], ['back', 'Zurück, Bremse'], ['left', 'Links'], ['right', 'Rechts'], ['jump', 'Springen'], ['sprint', 'Rennen, klein machen'], ['walk', 'Langsam gehen'], ['use', 'Benutzen, ein- und aussteigen'], ['talk', 'Reden, mitnehmen'], ['schwalbe', 'Schwalbe rufen'], ['fire', 'Werfen, zuschlagen, schießen'], ['waffe', 'Waffe'], ['zielen', 'Zielen (oder Maus rechts)'], ['waffenwahl', 'Nächste Waffe, halten: Rad'], ['schanze', 'Schanze bauen'], ['handbrake', 'Drift, Handbremse'], ['horn', 'Hupe'], ['lights', 'Licht'], ['radio', 'Radio'], ['winken', 'Winken'], ['camera', 'Kamera'], ['up', 'Steigen'], ['downw', 'Sinken'], ['yawL', 'Nase links, Vorderrad'], ['yawR', 'Nase rechts'], ['map', 'Karte'], ['phone', 'Handy'], ['photo', 'Foto'], ['job', 'Stellenanzeigen'], ['skip', 'Abkürzen'],
];
/** Wo eine Aktion gilt: Z zu Fuß, R auf Rädern, B Boot, L Luft; was hier fehlt, gilt überall. Nur in derselben Lage stören sich zwei Aktionen auf einer Taste */
const GILT = { jump: 'ZBL', sprint: 'ZRBL', walk: 'Z', talk: 'ZR', fire: 'ZRL', aim: 'Z', zielen: 'Z', waffe: 'ZR', schanze: 'ZR', waffenwahl: 'ZR', handbrake: 'R', horn: 'RB', lights: 'RB', radio: 'RB', winken: 'Z', up: 'L', downw: 'L', yawL: 'RL', yawR: 'L' };
const FEST = { enter: 'Bestätigen, auf- und absteigen', cancel: 'Abbrechen', pause: 'Pause', aim: 'Zielen, genau hinsehen' };
const stoert = (a, b) => a !== b && [...(GILT[a] ?? 'ZRBL')].some((l) => (GILT[b] ?? 'ZRBL').includes(l)) && !(ACTIONS[a].k ?? []).some((c) => ACTIONS[b].k?.includes(c)); // ab Werk auf derselben Taste (Springen, Handbremse, Steigen): das ist Absicht
const heisst = (a) => `„${TASTEN.find(([x]) => x === a)?.[1] ?? FEST[a] ?? a}“`, reihe = (l) => l.length > 1 ? `${l.slice(0, -1).join(', ')} und ${l.at(-1)}` : l[0];
const taste = (c) => t(EIN.name(c)); // die Leertaste heißt je nach Sprache anders
const PADTRITT = [[[], 'Treten, mit Pistole schießen', 'b', 'RT'], [[], 'Pistole ziehen und zielen', 'b', 'LT']]; // mit Maus steht das neben dem Mausbild
/** Steuerung je Lage: [Aktionen, Text, Farbe a (rot) | b (Messing) | c (grün), Zusatz am Gamepad] */
const LAGE = {
  fuss: { n: 'Zu Fuß', z: [[['fwd', 'left', 'back', 'right'], 'Laufen', 'a', 'LS'], [['sprint'], 'Rennen', 'b'], [['jump'], 'Springen, klettern, im Fall Schirm auf', 'b'], ...PADTRITT, [['zielen'], 'Zielen. Kurz tippen: bleibt an', 'b'], [['waffe'], 'Pistole ziehen, wegstecken', 'b'], [['waffenwahl'], 'Andere Waffe, halten: Rad mit allen', 'b'], [['schanze'], 'Schanze bauen', 'b'], [['use'], 'Benutzen, einsteigen, Auto klauen', 'c'], [['talk'], 'Reden', 'c'], [['schwalbe'], 'Schwalbe rufen', 'c'], [['phone', 'map'], 'Handy, Karte', 'd'], [['job'], 'Stellenanzeigen', 'd'], [['photo'], 'Foto', 'd'], [['camera'], 'Kamera wechseln', 'd']], maus: ['Treten, schießen', 'Zielen, genau hinsehen', 'Umsehen'] },
  schwalbe: { n: 'Schwalbe', z: [[['fwd'], 'Gas', 'a', 'RT'], [['back'], 'Bremsen, dann rückwärts', 'a', 'LT'], [['left', 'right'], 'Lenken', 'a', 'LS'], [['handbrake'], 'Kurve: Drift, dann Schub', 'b'], [['sprint'], 'Klein machen: schneller', 'b'], [['yawL'], 'Vorderrad hoch', 'b'], [['talk'], 'Jemanden mitnehmen', 'c'], [['horn'], 'Hupe', 'c'], [['waffe'], 'Pistole ziehen, wegstecken', 'b'], [['use'], 'Absteigen, bremst von allein', 'c'], [['schwalbe'], 'Zu Fuß: herpfeifen', 'c'], [['lights', 'radio'], 'Licht, Radio', 'd'], [['camera'], 'Kamera: nah, weit, oben, vorn, innen', 'd']], maus: ['', '', 'Umsehen'] },
  auto: { n: 'Auto, Zweirad', z: [[['fwd'], 'Gas', 'a', 'RT'], [['back'], 'Bremsen, dann rückwärts', 'a', 'LT'], [['left', 'right'], 'Lenken', 'a', 'LS'], [['handbrake'], 'Drift, Handbremse', 'b'], [['horn'], 'Hupe', 'c'], [['use'], 'Aussteigen, bremst von allein', 'c'], [['lights'], 'Licht', 'd'], [['radio'], 'Radio', 'd'], [['camera'], 'Kamera: nah, weit, oben, vorn, innen', 'd']], maus: ['', '', 'Umsehen'] },
  boot: { n: 'Boot', z: [[['fwd'], 'Schub. Beim Rudern: ziehen', 'a', 'RT'], [['back'], 'Zurück. Bremsen gibt es nicht', 'a', 'LT'], [['left', 'right'], 'Ruder', 'a', 'LS'], [['sprint'], 'Mehr Kraft', 'b'], [['jump'], 'Haken schlagen, Jetski: hüpfen', 'b'], [['horn'], 'Schiffshorn', 'c'], [['use'], 'Von Bord, möglichst am Ufer', 'c'], [['camera'], 'Kamera: nah, weit, oben, vorn, innen', 'd']], maus: ['', '', 'Umsehen'] },
  flug: { n: 'Flugzeug', z: [[['fwd', 'back'], 'Mehr und weniger Gas', 'a', 'RT LT'], [['left', 'right'], 'Kurve fliegen', 'a', 'LS'], [['jump'], 'Hoch', 'b'], [['sprint'], 'Runter', 'b'], [['yawL', 'yawR'], 'Seitenruder, Doppeldecker: Rolle', 'c'], [['fire'], 'Rauch an, Hubschrauber: Haken', 'c'], [['use'], 'Aussteigen. Schirm nicht vergessen', 'c'], [['camera'], 'Kamera wechseln', 'd']], maus: ['', '', 'Umsehen'] },
};
const HINWEIS = [ // [id, Tasten, Text, Text für Touch, Text im Fahrzeug, dasselbe für Touch]; null = im Fahrzeug nicht zeigen
  ['lauf', '{fwd}{left}{back}{right}', 'Lauf los. Die Stadt ist über 700 Jahre alt, die hat Zeit.', 'Links wischen, dann läufst du.', 'Gas geben und lenken. Die Stadt ist über 700 Jahre alt, die hat Zeit.', 'Links lenken, rechts Gas geben.'], ['blick', 'Maus', 'Umsehen. Ein Klick fängt den Mauszeiger ein, Esc lässt ihn frei.', 'Rechts wischen, dann siehst du dich um.'],
  ['renn', '{jump}', 'Hüpfen und klettern. Über niedrige Mauern auch.' /* Rennen steht schon in der Tastenleiste */, 'Stick ganz raus: rennen. Rechts der Knopf: hüpfen.', null], ['nutz', '{use}', 'Alles, was Räder, Flügel oder einen Bug hat, kannst du damit ausleihen.', 'Steht was herum, erscheint ein Knopf zum Einsteigen.', 'Aussteigen. Und wieder ein, sooft du willst. Gilt für alles mit Rädern, Flügeln oder Bug.', 'Rechts ist der Knopf zum Aussteigen.'],
  ['karte', '{map}', 'Karte. Darauf steht, wo es was zu spielen gibt.', 'Oben links ist die Karte. Antippen, dann wird sie groß.'], ['handy', '{phone}', 'Dein Handy. Aufgaben, Arbeit, Fotos. Käthe ruft lieber laut.', 'Oben rechts ist dein Handy. Aufgaben, Arbeit, Fotos. Käthe ruft lieber laut.'],
];
const LINKS = { osm: 'https://www.openstreetmap.org/copyright', odbl: 'https://opendatacommons.org/licenses/odbl/1-0/', lverm: 'https://www.lvermgeo.sachsen-anhalt.de/', dl: 'https://www.govdata.de/dl-de/by-2-0', three: 'https://threejs.org/', rapier: 'https://rapier.rs/' };
const link = (k, s) => `<a href="${LINKS[k]}" target="_blank" rel="noopener" data-f>${s}</a>`;

// ---------------------------------------------------------------- Ladebild
/** Baut #boot um: Logo wird eingefärbt, während geladen wird. Das <b> bleibt drin, main.js schreibt dort den Stand hinein. */
function ladebild() {
  const root = document.getElementById('boot'); if (!root || window.E || root.dataset.em) return; root.dataset.em = 1; stoffe();
  const mix = [], r = rng(Date.now() | 0), F = FAKTEN.map((s) => ['Wusstest du?', s]).sort(() => r() - .5), T = TIPPS.map((s) => ['Tipp', mitTaste(s)]).sort(() => r() - .5); while (F.length) { mix.push(F.pop(), F.pop()); if (T.length) mix.push(T.pop()); } if (edition.winter) { const a = FAKTEN_W.map((s) => ['Wusstest du?', s]), c = TIPPS_W.map((s) => ['Tipp', s]).sort(() => r() - .5); mix.unshift(a[r() * a.length | 0], c[0], c[1]); }
  const L = mix.filter(Boolean); root.className = 'em-boot'; root.innerHTML = `<div class="em-bo"><div class="em-bl"><div class="em-leer">${typ('Elbside', { r: '' })}</div><div class="em-voll"><div>${typ('Elbside')}</div></div><i class="em-walze"></i></div><div class="em-bu">${edition.winter ? 'Weihnachtsmarkt in Wittenberg' : 'Lutherstadt Wittenberg'}</div><div class="em-bs"></div><div class="em-bf"><em></em><p></p></div></div><b hidden>Elbside lädt …</b>`;
  const b = root.querySelector('b'), bl = root.querySelector('.em-bl'), bs = root.querySelector('.em-bs'), em = root.querySelector('em'), p = root.querySelector('p'); let i = 0, ziel = .02;
  const zeig = () => { const [a, s] = L[i++ % L.length]; em.textContent = a; p.textContent = s; p.parentNode.classList.remove('neu'); void p.offsetWidth; p.parentNode.classList.add('neu'); }; zeig(); const iv = setInterval(zeig, 5200);
  const stand = () => { const v = clamp(ziel, 0, 1), n = Math.max(1, Math.round(v * 95)); bl.style.setProperty('--v', `${(v * 100).toFixed(1)}%`); bs.textContent = edition.winter ? v >= 1 ? 'Alle 24 Türchen sind auf.' : `Türchen ${Math.max(1, Math.round(v * 24))} von 24 geht auf` : v >= 1 ? 'These 95 von 95. Fertig gedruckt.' : `These ${n} von 95 wird gesetzt`; };
  stand(); new MutationObserver(() => { const m = /(\d+)\s*%/.exec(b.textContent); if (m) { ziel = Math.max(ziel, +m[1] / 100); stand(); } }).observe(b, { childList: true, characterData: true, subtree: true });
  root.addEventListener('transitionend', (e) => { if (e.target === root) clearInterval(iv); }); setTimeout(() => clearInterval(iv), 180e3);
}
ladebild();

// ---------------------------------------------------------------- System
const kappe = (c, cls = '') => `<kbd class="em-k-${cls || 'n'}">${esc(taste(c))}</kbd>`;
const knopf = (a, s, o = {}) => `<button class="em-kn ${o.cls ?? ''}" data-f data-a="${a}" ${o.first ? 'data-first' : ''} ${o.aus ? 'disabled' : ''}>${s}</button>`;
const these = (nr, a, s, u = '', o = {}) => `<li><button class="em-th ${o.cls ?? ''}" data-f data-a="${a}" ${o.first ? 'data-first' : ''}><span class="nr">${nr}.</span>${typ(s, { h: s })}<small>${esc(u)}</small></button></li>`;
const WT = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];

const menu = {
  id: 'menu', open: false, screen: null, stack: [], busy: false, modus: null, neu: false,
  init(ctx) {
    this.ctx = ctx; UI = ctx.ui; EIN = ctx.input; stoffe();
    this.root = document.createElement('div'); this.root.id = 'elb-menu'; this.root.hidden = true; this.root.innerHTML = '<div class="em-blende"></div><div class="em-ton"></div><div class="em-ort"><b></b><i></i></div><div class="em-buehne"></div><div class="em-modal" hidden></div><div class="em-deckel"></div>';
    this.ecke = document.createElement('div'); this.ecke.className = 'em-hin'; document.body.append(this.root, this.ecke); const q = (s) => this.root.querySelector(s); this.blende = q('.em-blende'); this.deckel = q('.em-deckel'); this.buehne = q('.em-buehne'); this.mod = q('.em-modal'); this.ort = q('.em-ort');
    this.anfang = { x: ctx.player?.pos?.x ?? 0, z: ctx.player?.pos?.z ?? 0, h: ctx.player?.heading ?? 0 };
    this.padkarte = new PadKarte(ctx, this); /* vor unseren Tasten: solange ihr Blatt offen ist, gehören sie ihr */ addEventListener('keydown', (e) => this._key(e), true); addEventListener('resize', () => this._mass()); this._mass();
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.merke(); if (!TEST && this._darfPause(true)) this.pause(); } }); addEventListener('pagehide', () => this.merke());
    this.root.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) this.tu(b.dataset.a, b, e); }); this.root.addEventListener('focusin', (e) => this._fokus(e.target));
    this.root.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || !e.movementX && !e.movementY) return; const f = e.target.closest?.('[data-f]'); if (f && f !== document.activeElement && !f.disabled && !/^(search|text)$/.test(document.activeElement?.type) && !this.fang) f.focus({ preventScroll: true }); });
    this.root.addEventListener('pointerdown', (e) => { ctx.audio?.resume?.(); const s = e.target.closest('.em-leiste'); if (s) this._ziehen(e, s); });
    this.root.addEventListener('input', (e) => { if (e.target.type === 'search') { this.filter.such = e.target.value; this._gitter(); } });
    ctx.bus.on('ready', () => { neu(ctx); rueckmeldung(ctx); }); ctx.bus.on('minigame:end', (r) => this._tagCheck(r)); const benutzt = () => { if (ctx.input.down('use')) this._hinweisDa('nutz'); }; ctx.bus.on('player:enter', benutzt); ctx.bus.on('player:exit', benutzt); ctx.bus.on('minigame:start', () => { this._hinweisDa('nutz'); this.tagStart = this.daily(); }); ctx.bus.on('play', () => { this.gespielt = true; });
    ctx.bus.on('save:reset', () => { this.kursAus = false; }); this._pfade(); this.rad = new Zahnrad(ctx, () => this.hilfe()); if (!Q.has('auto')) this.start(true);
  },

  // --- Ablauf ---
  /** Startmenü mit Kameraflügen */
  start(erst = false) { const { ctx } = this; if (!this.fliegt) { this.himmel = { hour: ctx.sky?.hour ?? 14, weather: ctx.sky?.weather ?? 'clear' }; } ctx.playing = false; ctx.paused = false; this.stack = []; this.show('start'); this._flug(erst); },
  /** zeigt ein Blatt: start, pause, geschichte, arcade, stadt, einstellungen, steuerung, mitwirkende */
  show(id, opt = {}) {
    const B = BLATT[id]; if (!B) return; const { ctx } = this; if (!opt.zurueck && this.open && this.screen && this.screen !== id) this.stack.push([this.screen, this._stelle()]);
    if (!this.open) { this.open = true; this.root.hidden = false; document.documentElement.classList.add('em-auf'); ctx.input.enabled = false; ctx.input.unlock(); ctx.player?.lock?.('menu'); ctx.bus.emit('menu:open', { id }); }
    this.buehne.classList.toggle('em-ruhig', this.screen === id); this.screen = id; this.root.dataset.s = id; if (ctx.input.lastDevice !== 'gamepad') this.root.dataset.pad = ''; this.mod.hidden = true; this.mod.innerHTML = ''; this.fang = null; this.buehne.innerHTML = B.html(this, opt); this.el = this.buehne.firstElementChild; B.da?.(this, opt); this._fuss(); ctx.audio?.resume?.();
    const f = opt.stelle && this.el.querySelector(`[data-a="${CSS.escape(opt.stelle)}"]`) || this.el.querySelector('[data-first]') || this.el.querySelector('[data-f]'); this.leise = true; f?.focus({ preventScroll: !opt.stelle }); this.leise = false; if (opt.stelle) f?.scrollIntoView({ block: 'center' });
  },
  /** Hilfe und Steuerungsblatt: kleiner Controller ohne Sticks? Sonst der, der dran ist, und ohne einen der kleine */
  _klein() { const { input: I } = this.ctx; return this.padArt ? this.padArt === 'klein' : I.gamepad ? !!I.gamepad.klein : true; },
  _stelle() { const a = document.activeElement; return this.root.contains(a) ? a.dataset.a : null; },
  zurueck() { if (!this.mod.hidden) return this._frageZu(false); const s = this.stack.pop(); this._ton('hover'); if (s) return this.show(s[0], { zurueck: true, stelle: s[1] }); if (this.screen === 'pause') this.resume(); else if (this.screen === 'einstellungen' && !this.fliegt) this.resume(); /* kam über das Zahnrad */ else if (this.screen !== 'start') this.show(this.fliegt ? 'start' : 'pause', { zurueck: true }); },
  /** Menü weg, Eingaben wieder frei */
  _zu() { const { ctx } = this; if (this.fliegt) { this.fliegt = false; this.lauf++; ctx.cam?.override?.(null); ctx.camera.fov = ctx.settings.fov ?? 60; ctx.camera.updateProjectionMatrix(); ctx.player?.setVisible?.(true); if (this.himmel) { ctx.sky?.setHour?.(this.himmel.hour); ctx.sky?.setWeather?.(this.himmel.weather); } ctx.audio?.music?.(null); } this.blende.classList.remove('an'); this.open = false; this.screen = null; this.stack = []; this.root.dataset.s = ''; this.buehne.innerHTML = ''; this.el = null; document.documentElement.classList.remove('em-auf'); ctx.input.enabled = true; ctx.input.frisch(); ctx.player?.unlock?.('menu'); document.activeElement?.blur?.(); ctx.canvas.focus({ preventScroll: true }); ctx.bus.emit('menu:close'); },
  /** Vorhang zu, Menü weg, fn ausführen (hinstellen, laden), Vorhang auf, spielen */
  async begin(fn, o = {}) {
    if (this.busy) return; this.busy = true; this.kursAus = false; this._ton('press'); const d = this.deckel; d.classList.add('an'); await wait(260); this._zu(); this.ctx.play(); let r;
    try { r = fn?.(); if (!o.offen) await r; } catch (e) { console.error('[menu]', e); } this.busy = false; await wait(o.offen ? 420 : 60); d.classList.remove('an'); setTimeout(() => { if (!this.open) this.root.hidden = true; }, 700); return r;
  },
  /** Spieler hinstellen und Umgebung laden, wartet höchstens 1,5 s */
  async stelle(x, z, h = 0, y) { const { player, world, cam } = this.ctx; if (player.vehicle) player.exit?.(true); player.teleport(x, z, h, y); if (cam && 'yaw' in cam) { cam.yaw = h; cam.pitch = .2; } await Promise.race([world.loadAround?.(x, z, 500), wait(1500)]); if (y != null) player.teleport(x, z, h, y); },
  pause() { if (!this._darfPause(true)) return; this.fangWieder = this.ctx.input.warFest(); this.merke(); this.ctx.pause(true); this._ton('door'); this.show('pause'); },
  /** Zahnrad: Welt anhalten und gleich zeigen, wie man fährt und läuft; die übrigen Einstellungen stehen daneben */
  hilfe() { if (!this.open) { if (this._zaehltVor() || !this._darfPause(true)) return; this.fangWieder = this.ctx.input.warFest(); this.merke(); this.ctx.pause(true); this._ton('door'); } this.blatt = { ...this.blatt, einstellungen: 'hilfe' }; this.show('einstellungen'); },
  // --- Schnellkurs: einmal beim nächsten Losfahren in der freien Stadt (Teststarts mit ?auto nur mit &kurs), später über „Kurz zeigen lassen“ ---
  get erste() { return this.fahrt1 ?? (this.kursLaeuft ? this.kl : null); }, /* worauf andere warten (story/weihnachten.js) */ get kursLaeuft() { return !!this.kl?.laeuft; }, get kursTaste() { return this.kl?.taste ?? null; },
  _ledig() { const { ctx: c } = this; return !c.minigames?.active && !c.story?.active && !c.missionen?.lauf && !c.jobs?.active && !c.rennen?.lauf && !c.max?.m && !c.fluege?.aktiv && !c.ui?.imFilm?.(); },
  kurs() { if (this.busy || !this.fliegt && !this._ledig()) return false; this.kl?.ende('weg'); this.ctx.save.set('schnellkurs', 0); this.kl = null; if (this.fliegt) { this.ortStart(0); return true; } if (this.open) this.resume(); this.kl = schnellkurs(this.ctx); return true; },
  _kurs(real) {
    if (this.kl) { if (!this.kl.frame(real)) { this.kl = null; this.kursAus = true; this._hinweisDa('lauf'); } return; } if (this.kursAus || this.busy || !this.ctx.playing || this.ctx.paused) return; if (this.ctx.save.get('schnellkurs') || TEST || Q.has('auto') && !Q.has('kurs') || this.modus !== 'frei' && !Q.has('auto') || !this._ledig()) { if (this.modus === 'frei' && this.ctx.save.get('schnellkurs')) this.kursAus = true; return; }
    this.kl = schnellkurs(this.ctx);
  },
  resume() { if (!this.open || this.fliegt) return; this._zu(); this.root.hidden = true; this.ctx.pause(false); this.ctx.input.update(); if (this.fangWieder && !this.ctx.touch?.on) this.ctx.input.lock(); },
  /** Filmszene: dort heißt Esc überspringen, nicht Pause */
  _kino() { return !!this.ctx.ui?.imFilm?.(); },
  /** Esc, während 3-2-1 läuft: Der Läufer kann da nicht anhalten. Gemerkt, beim Los geht die Pause sofort auf */
  _zaehltVor() { const m = this.ctx.minigames?.active; if (!m?.loaded || m.running || m.result || this.open || document.querySelector('.mg-card') || this.ctx.ui?.isOpen?.()) return false; if (!this.nachholen) { this.nachholen = true; this.ctx.ui?.toast?.('Pause kommt, sobald es losgeht.', { icon: 'uhr', ms: 1800 }); } return true; },
  _darfPause(auch) { if (!auch && this._kino()) return false; const { ctx } = this, m = ctx.minigames?.active; return !this.open && !this.busy && ctx.playing && !ctx.paused && !ctx.ui?.isOpen?.() && !ctx.map?.isOpen && !(m && !m.running) && !document.querySelector('.mg-card'); },
  /** merkt sich Ort, Fahrzeug, Uhrzeit und Wetter (für „Weiterspielen"). In der Luft und beim Schwimmen bleibt der letzte Stand am Boden stehen */
  merke() {
    const { player: p, save, sky, minigames, vehicles: V, world: W, story } = this.ctx, v = p?.vehicle; if (!this.gespielt || this.fliegt || this.ctx.schlossmuehle?.drin /* in der Kneipe gilt der Platz davor */ || minigames?.active || this.modus === 'arcade' || !p?.pos || !['foot', 'vehicle'].includes(p.mode)) return;
    const q = v?.pos ?? p.pos; if (v?.kind !== 'boat' && W.waterLevel?.(q.x, q.z) != null && q.y < W.height(q.x, q.z) + 1.5 || v && /plane|heli/.test(v.kind) && q.y > W.ground(q.x, q.z, q.y).y + 2.5) return;
    const t = !v && this.ctx.innen?.stock?.(q.x, q.y + 1, q.z) ? W.vorTuer?.(q.x, q.z) : null; /* im Schulhaus gilt der Platz vor der Tür: Beim Laden steht das Haus noch nicht */
    save.set('stand', { x: +(t ?? q).x.toFixed(1), z: +(t ?? q).z.toFixed(1), y: +(t ? W.height(t.x, t.z) : q.y).toFixed(1), h: +(t?.h ?? (v ?? p).heading ?? 0).toFixed(2), hour: sky?.hour, wetter: sky?.weather, v: v ? { typ: v.type, eigen: v === V?.own, farbe: v.color ?? v.farbe ?? null, garage: v.garage ?? null } : null, art: story?.active ? 'story' : 'frei' });
  },
  /** Minispiel starten; aus der Arcade kommt man danach dorthin zurück */
  async playGame(id, von = null) { const M = this.ctx.minigames; this.von = von; if (von) this.modus = 'arcade'; this.eigen = true; let r = await this.begin(() => M.start(id), { offen: true }); while (this.neu) { this.neu = false; r = await M.start(id); } this.eigen = false; if (this.von && !this.open) this._zurArcade(id); return r; },
  _zurArcade(id) { this.start(); this.show('arcade', { spiel: id }); },
  async weiter() {
    const { ctx } = this, st = ctx.save.get('stand'), S = this.geschichte();
    if (st?.art !== 'frei' && S.jetzt && S.kann) return this.kapitel(S.jetzt.id);
    this.modus = 'frei'; return this.begin(async () => { if (!st) return this._hin(ORTE[0]); if (st.hour != null) ctx.sky?.setHour?.(st.hour); if (st.wetter) ctx.sky?.setWeather?.(st.wetter); const y = st.y > ctx.world.height(st.x, st.z) + 1.5 ? st.y : undefined; await this.stelle(st.x, st.z, st.h, y); await this._fahrzeug(st, y); if (this._offen()) this._erste(); });
  },
  /** Käthes Einstieg (erste-fahrt.js) angefangen und nicht durch: Er geht nach dem Neuladen weiter */
  _offen() { const e = this.ctx.save.get('erstefahrt'); return !!e && typeof e === 'object'; }, _erste() { this.fahrt1?.ende(true); this.fahrt1 = ersteFahrt(this.ctx); },
  /** setzt den Spieler wieder in das Fahrzeug, in dem er saß. Die Schwalbe holt schwalbe.js selbst, Gekauftes bringt der Laden (mit Tuning und Garagennummer, sonst stünde es doppelt da); was noch da steht, wird genommen statt verdoppelt */
  async _fahrzeug({ x, z, h, v: g }, y) {
    const { vehicles: V, player: P, schwalbe } = this.ctx; if (!g || !V || schwalbe && /^(schwalbe|moped)$/.test(g.typ)) return; const shop = this.ctx.shop, e = g.garage != null ? shop?.eintrag?.(g.garage) : null; let v = null;
    if (g.garage != null && !e) return; /* inzwischen verkauft */ if (e && shop.luft?.(e)) { v = this.ctx.aircraft?.fleet?.[e.type]; if (!v || v.driver) return; v.garage = e.id; v.stufe = e.tuning; shop.steht?.set(e.id, v); } else if (e) v = shop.liefern(e, { x, z, plaetze: [{ x, z, h }] });
    if (e) { if (!v) return; if (Math.hypot(v.pos.x - x, v.pos.z - z) > .5 || y != null) { v.place?.(x, z, h, y); v.snap?.(); } } else v = g.eigen ? V.ownCar?.({ x, z, y, heading: h }) : V.nearest?.(x, z, 6, (q) => q.type === g.typ && !q.driver && q.garage == null);
    if (!v) { if (this.leih) V.remove(this.leih); v = this.leih = V.spawn?.(g.typ, x, z, h, { temp: true, y, ...g.farbe != null && { color: g.farbe } }) ?? null; } if (v) { P.enter(v); await wait(80); if (this.ctx.cam) this.ctx.cam.yaw = v.heading; }
  },
  kapitel(id) { const S = this.ctx.story ?? {}, c = this.geschichte().list.find((k) => k.id === id); if (!S.start || S.byId && !S.byId(id)) return this._zettel('Dieses Kapitel ist noch in der Druckerei.'); this.modus = 'story'; return this.begin(() => { S.start(id, { neu: !!c?.fertig }); }, { offen: true }); },
  ortStart(i) { this.modus = 'frei'; const { save } = this.ctx, erst = i === 0 && (this._offen() || !save.get('erstefahrt') && !save.get('stand') && !this.geschichte().begonnen); const z = zeiten()[this.zeit ?? 2], w = wetter()[this.wetter ?? 0]; return this.begin(async () => { this.ctx.sky?.setHour?.(z[1]); this.ctx.sky?.setWeather?.(w[1]); await this._hin(ORTE[i]); if (erst) this._erste(); }); },
  /** stellt den Spieler an einen der zehn Plätze, wenn möglich gleich im Fahrzeug */
  async _hin(o) {
    const { ctx } = this, { world: W, vehicles: V, player: P } = ctx; let { x, z, h, y } = o, vx, vz, vh; if (this.leih) { if (P.vehicle === this.leih) P.exit?.(true); V?.remove?.(this.leih); this.leih = null; }
    const st = o.steg && ctx.boats?.stege?.find((q) => q.id === o.steg), pl = o.flug && ctx.aircraft?.homes?.[o.v]; if (st) { x = st.end.x; z = st.end.z; h = st.heading; y = st.y; vx = x - Math.sin(h) * 7; vz = z - Math.cos(h) * 7; vh = h + Math.PI / 2; } if (pl) { x = pl.x; z = pl.z; h = pl.h; }
    if (o.strasse) { const r = W.roads?.nearest?.(x, z, 90, (e) => e.c <= 3 && !e.br); if (r) { h = r.heading; const s = r.edge.w / 4; x = r.x + Math.cos(h) * s; z = r.z - Math.sin(h) * s; } }
    if (W.loadAround) await Promise.race([W.loadAround(x, z, 400), wait(1200)]); if (!st && !pl && !o.fest && !o.strasse) [x, z] = this._frei(x, z, o.v ? 1.3 : .5); await this.stelle(x, z, h, y); if (!o.v || !V) return;
    let v = (st || pl) && V.nearest?.(x, z, 40, (q) => q.type === o.v && !q.driver && q.type); if (v && v.type !== o.v) v = null; if (!v) { v = V.spawn?.(o.v, vx ?? x, vz ?? z, vh ?? h, { temp: true }) ?? (o.v2 && V.spawn?.(o.v2, x, z, h, { temp: true })); this.leih = v ?? null; } if (v) { P.enter(v); await wait(80); }
  },
  /** nächster Fleck ohne Wand und Wasser */
  _frei(x, z, r) { const W = this.ctx.world; for (let i = 0; i < 90; i++) { const a = i * 2.4, d = Math.sqrt(i) * 1.6, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (W.waterLevel?.(X, Z) == null && !W.collideCircle?.(X, Z, r, W.height(X, Z), 1.8).hit) return [X, Z]; } return [x, z]; },
  async zumStart() { this.ctx.traffic?.police?.f?.insMenue(); const M = this.ctx.minigames, S = this.ctx.story; this.von = null; this.neu = false; this.deckel.classList.add('an'); await wait(260); if (M?.active) { this.ctx.pause(false); M.active.quit(); for (let i = 0; i < 60 && M.active; i++) await wait(50); await wait(120); } if (S?.active) { await S.stop?.(); this.ctx.edition?.zurueck?.(); } /* sonst zeigt das Blatt noch den geliehenen Sommer */ if (this.ctx.player?.vehicle) this.ctx.player.exit?.(true); this.start(); await wait(200); this.deckel.classList.remove('an'); },
  async nochmal() { const M = this.ctx.minigames, g = M?.active; if (!g) return; const { id } = g.spec, { opt } = g; if (this.eigen) this.neu = true; this.resume(); g.quit(); if (this.eigen) return; for (let i = 0; i < 80 && M.active; i++) await wait(50); await wait(280); M.start(id, opt); },

  // --- Flüge ---
  _flug(erst) { const { ctx } = this; this.fliegt = true; this.lauf = (this.lauf ?? 0) + 1; ctx.audio?.music?.('menu'); this._szene(erst ? edition.winter ? 1 : 0 : 1 + (Math.random() * (FLUG.length - 1) | 0), erst); },
  async _szene(i, erst) {
    const { ctx } = this, n = ++this.lauf, f0 = FLUG[i % FLUG.length], f = edition.winter ? { ...f0, ...f0.w } : f0, { THREE } = ctx; this.szene = i % FLUG.length; if (!erst) { this.blende.classList.add('an'); await wait(720); if (n !== this.lauf) return; } else this.blende.classList.add('an');
    ctx.player?.setVisible?.(false); ctx.player?.teleport?.(f.at[0], f.at[1], 0); ctx.sky?.setHour?.(f.h); ctx.sky?.setWeather?.(f.wetter ?? 'clear', 0);
    const V = (l) => new THREE.CatmullRomCurve3(l.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), P = V(f.pts), L = V(f.look), a = new THREE.Vector3(), b = new THREE.Vector3(); let u = 0;
    const eng = this.reduziert ??= matchMedia('(prefers-reduced-motion: reduce)').matches;
    ctx.cam?.override?.((cam) => { u += Math.max(0, ctx.time.real || 0) / f.sek * (eng ? .15 : 1); const k = Math.min(1, u); P.getPoint(k, a); L.getPoint(k, b); const T = ctx.time.now; cam.position.set(a.x, Math.max(a.y + Math.sin(T * .5) * .12, ctx.world.height(a.x, a.z) + 1.6), a.z); cam.lookAt(b); cam.rotateY(this.seite ?? 0); if (cam.fov !== 42) { cam.fov = 42; cam.updateProjectionMatrix(); } }, { blend: 0 });
    this.ende = f.sek * (eng ? 3 : 1) - .8; this.uhr = 0; await Promise.race([ctx.world.loadAround?.(f.at[0], f.at[1], 700), wait(1600)]); await wait(erst ? 60 : 500); for (let i = 0; i < 60 && (ctx.time.frame < 40 || !ctx.booted); i++) await wait(50); if (n !== this.lauf) return; // die ersten Bilder sind noch überbelichtet
    this.ort.querySelector('b').textContent = f.n; this.ort.querySelector('i').textContent = f.s; this.blende.classList.remove('an');
  },
  /** Edition wechseln, hinter der Blende und ohne Neuladen */
  async _edition(id) {
    if (id === edition.id || this.busy) return; this.busy = true; this._ton('press'); this.lauf++; this.blende.classList.add('an'); this.root.querySelectorAll('.em-ed button').forEach((b) => b.classList.toggle('an', b.dataset.a === 'edition:' + id)); await wait(680);
    edition.setze(id); this.zeit = this.wetter = undefined; this.himmel = edition.winter ? { hour: 16.5, weather: 'snow' } : { hour: 18.8, weather: 'clear' }; for (let i = 0; i < 40 && this.ctx.vegetation?.tauscht; i++) await wait(100); /* erst wenn die Bäume umgezogen sind, geht die Blende auf */ this.busy = false; if (!this.open || this.screen !== 'start') return;
    this.show('start', { zurueck: true, stelle: 'edition:' + id }); this._szene(edition.winter ? 1 : 0, true); if (id === 'weihnachten') this._ton('chime', .6);
  },
  /** Kamerapunkte über Dächer heben, falls die Welt dort höher ist als gedacht */
  _pfade() { for (const f of FLUG) for (const p of f.pts) p[1] = Math.max(p[1], this.ctx.world.height(p[0], p[2]) + 4); },

  // --- jedes Bild ---
  frame(real) {
    this.ctx.neu?.frame(real); this.ctx.rueckmeldung?.frame(real);
    const { ctx } = this, g = ctx.input.gamepad; this.rad?.frame();
    if (this.open) { if (this.fliegt && !this.busy) { this.uhr = (this.uhr ?? 0) + real; if (this.uhr > this.ende) { this.uhr = -1e9; this._szene(this.szene + 1); } } if (g) this._pad(g, real); else this.padAlt = null; }
    else { this.padAlt = null; if (ctx.playing && ctx.input.pressed('pause') && this._darfPause()) { ctx.input.eat('pause'); this.pause(); } else if (this.nachholen) { const m = ctx.minigames?.active; if (!m) this.nachholen = false; else if (m.running) { this.nachholen = false; if (this._darfPause()) this.pause(); } } else if (ctx.input.pressed('pause')) this._zaehltVor(); if (this.fahrt1 && !this.fahrt1.frame(real)) this.fahrt1 = null; this._kurs(real); this.sich = (this.sich ?? 0) + real; if (this.sich > 15) { this.sich = 0; if (ctx.playing && !ctx.paused) this.merke(); } this._hinweise(real); }
  },
  _pad(g, real) {
    const b = g.buttons.map((x) => x.pressed), o = this.padAlt ?? b, neu = (i) => b[i] && !o[i], ax = g.axes[0] ?? 0, ay = g.axes[1] ?? 0; this.padAlt = b; let x = b[15] || ax > .55 ? 1 : b[14] || ax < -.55 ? -1 : 0, y = b[13] || ay > .55 ? 1 : b[12] || ay < -.55 ? -1 : 0; if (y) x = 0;
    if (x || y) { const k = `${x}${y}`; this.padT = this.padR === k ? this.padT - real : 0; if (this.padT <= 0) { this.nav(x, y); this.padT = this.padR === k ? .11 : .38; } this.padR = k; } else this.padR = null;
    if (neu(0)) document.activeElement?.click?.(); if (neu(1)) this.zurueck(); if (neu(9) && this.screen === 'pause') this.resume(); if (neu(4)) this._reiter(-1); if (neu(5)) this._reiter(1); if (neu(3) && this.screen === 'arcade') this.wuerfel();
    if (this.root.dataset.pad !== '1' || this.padStand !== this.ctx.input.stand) { this.root.dataset.pad = '1'; this.padStand = this.ctx.input.stand; this._fuss(); }
  },

  // --- Tastatur ---
  _key(e) {
    const { ctx } = this, esc = e.code === 'Escape'; if (this.fang) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) this._gefangen(e.code); return; }
    if (!this.open) { if (e.repeat || !ctx.input.bind.pause.k.includes(e.code) || this._zaehltVor() || !this._darfPause()) return; e.preventDefault(); e.stopImmediatePropagation(); return this.pause(); }
    if (e.metaKey || e.ctrlKey || e.altKey && e.code !== 'AltLeft' || /^F\d+$/.test(e.code)) return; e.stopImmediatePropagation(); if (this.busy) return e.preventDefault(); ctx.audio?.resume?.(); if (this.root.dataset.pad) { this.root.dataset.pad = ''; this._fuss(); }
    const feld = e.target?.type === 'search' || e.target?.type === 'text', a = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] }[e.code];
    if (feld && !esc && !['ArrowUp', 'ArrowDown', 'Enter', 'Tab'].includes(e.code)) return; if (a) { e.preventDefault(); return this.nav(...a); }
    if (esc) { e.preventDefault(); if (!e.repeat) { if (feld && e.target.type === 'search' && e.target.value) { e.target.value = ''; this.filter.such = ''; this._gitter(); } else this.zurueck(); } return; } if (e.code === 'Tab') { e.preventDefault(); return this._reihe(e.shiftKey ? -1 : 1); }
    if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); if (e.repeat) return; if (feld) return e.target.dataset.enter ? this.tu(e.target.dataset.enter, e.target) : this.nav(0, 1); const f = document.activeElement; if (this.root.contains(f)) f.click(); else this.nav(0, 1); return; }
    if (e.code === 'PageDown' || e.code === 'PageUp') return this._reiter(e.code === 'PageDown' ? 1 : -1); if (this.screen === 'arcade') { if (e.key === '/') { e.preventDefault(); this.el.querySelector('input')?.focus(); } if (e.code === 'KeyR' && !e.repeat) this.wuerfel(); }
  },
  _alle() { const s = this.mod.hidden ? this.el : this.mod; return s ? [...s.querySelectorAll('[data-f]')].filter((e) => !e.disabled && e.offsetParent !== null) : []; },
  _reihe(d) { const l = this._alle(), i = l.indexOf(document.activeElement), n = l[(i + d + l.length) % l.length]; n?.focus({ preventScroll: true }); n?.scrollIntoView({ block: 'nearest' }); },
  _reiter(d) { const l = [...(this.el?.querySelectorAll('.em-reiter [data-a]') ?? [])], i = l.findIndex((e) => e.classList.contains('an')); if (l.length) l[(i + d + l.length) % l.length].click(); },
  /** in eine Richtung zum nächsten Element; Regler nehmen links/rechts selbst */
  nav(dx, dy) {
    const l = this._alle(), c = document.activeElement; if (!l.includes(c)) { (l.find((e) => e.hasAttribute('data-first')) ?? l[0])?.focus(); return; } if (dx && c.dataset.adj) return this.stell(c.dataset.adj, dx);
    const A = c.getBoundingClientRect(), ax = (A.left + A.right) / 2, ay = (A.top + A.bottom) / 2; let best = null, m = 1e9, um = null, mu = 1e9;
    for (const e of l) { if (e === c) continue; const B = e.getBoundingClientRect(), bx = (B.left + B.right) / 2, by = (B.top + B.bottom) / 2, v = dx ? (bx - ax) * dx : (by - ay) * dy, luecke = dx ? (dx > 0 ? B.left - A.right : A.left - B.right) : dy > 0 ? B.top - A.bottom : A.top - B.bottom, quer = dx ? Math.max(0, B.top - A.bottom + 2, A.top - B.bottom + 2) : Math.max(0, B.left - A.right + 2, A.left - B.right + 2), mitte = dx ? Math.abs(by - ay) : Math.abs(bx - ax);
      if (v > 3 && luecke > -Math.min(dx ? A.width : A.height, dx ? B.width : B.height) * .5) { const s = Math.max(0, luecke) + quer * 3 + mitte * .25; if (s < m) { m = s; best = e; } } else if (dy && v < 0) { const s = v + quer * 6 + mitte; if (s < mu) { mu = s; um = e; } } }
    if (dy && this._rolle(dy, c, best)) return; const n = best ?? (dy && querOk(c, um) ? um : null); if (n) { n.focus({ preventScroll: true }); n.scrollIntoView({ block: 'nearest' }); }
  },
  /** Blatt länger als das Bild (Handy mit Controller): Steuerkreuz und Pfeiltasten rollen es, bevor es weiterspringt. n = wohin es sonst ginge */
  _rolle(dy, c, n) {
    const F = this.mod.hidden ? this.el?.querySelector('.em-feld') : null, rest = F ? dy > 0 ? F.scrollHeight - F.clientHeight - F.scrollTop : F.scrollTop : 0; if (rest < 3) return false;
    const R = F.getBoundingClientRect(), S = R.height * .4, ueber = (e) => { const r = e.getBoundingClientRect(); return dy > 0 ? r.bottom - R.bottom : R.top - r.top; }; let w = S; // ueber: so weit steht es noch hinter dem Rand
    if (n && F.contains(n)) { const u = F.contains(c) ? ueber(c) : 0; if (u > 3) w = Math.min(S, u + 3); else if (ueber(n) <= R.height) return false; } else if (n && dy > 0 && n.getBoundingClientRect().bottom <= R.top + 3) return false; // noch über dem Blatt: Reiter, Wahl
    F.scrollTop += dy * w * F.clientHeight / R.height; return true;
  },
  _fokus(e) { if (!e?.matches?.('[data-f]') || e === this.zul) return; this.zul = e; if (!this.leise) this._ton('hover', .35); if (e.dataset.spiel) this._karteikarte(e.dataset.spiel); if (e.dataset.ort) this._ortZeigen(+e.dataset.ort); },
  _ton(n, vol = .7) { this.ctx.audio?.play?.(n, { vol }); },
  /** Größe: alles ist für 1280 x 720 gezeichnet und wird als Ganzes vergrößert */
  _mass() { const si = this.ctx.touch?.si, w = innerWidth - (si ? si.l + si.r : 0), h = innerHeight, z = clamp(Math.min(w / 1280, h / 720), Math.min(.82, Math.max(.62, w / (h > w ? 430 : 520))), 4) * /* hochkant am Handy: sonst sind die kleinen Zeilen keine 10 px hoch */ (SCHRIFT[this.ctx.settings.schrift] ?? SCHRIFT.normal).m, W = w / z, H = h / z, c = document.documentElement; c.style.setProperty('--em-z', z.toFixed(3)); c.style.setProperty('--schrift', (SCHRIFT[this.ctx.settings.schrift] ?? SCHRIFT.normal).i); for (const e of [this.root, this.ecke]) if (e) { e.classList.toggle('em-schmal', W < 900); e.classList.toggle('em-hoch', W < 620); e.classList.toggle('em-flach', H < 600); } this.seite = W > 900 ? Math.min(.3, .2 * w / h / 1.78) : 0; },

  // --- Aktionen aus data-a ---
  tu(a, el, ev) {
    const [n, x, y] = a.split(':'); if (this.busy) return; if (!['ort', 'spiel', 'stell'].includes(n)) this._ton('click', .6); const tipp = ev?.pointerType === 'touch';
    ({ zurueck: () => this.zurueck(), auf: () => this.show(x), hilfe: () => this.hilfe(), kurs: () => this.kurs(), weiter: () => this.weiter(), los: () => this.kapitel('k1'), kap: () => this.kapitel(x), edition: () => this._edition(x), schwalbe: () => this.ortStart(0), ort: () => tipp && !el.classList.contains('an') ? this._ortZeigen(+x) : this.ortStart(+x), ortlos: () => this.ortStart(this.ortNr ?? 0), flug: () => this.ctx.fluege?.menue(this, x, tipp && !!el.dataset.flug), zus: () => this.ctx.zusammen?.menue(this, x, y), spiel: () => tipp && this.gewaehlt !== x ? this._karteikarte(x) : this.playGame(x, 'arcade'), spiellos: () => this.playGame(x || this.gewaehlt, 'arcade'), karteZu: () => this.el.classList.remove('em-mitk'),
      filt: () => { this.filter.cat = x; this.el.querySelectorAll('.em-filt').forEach((b) => b.classList.toggle('an', b.dataset.a === a)); this._gitter(); }, wuerfel: () => this.wuerfel(), resume: () => this.resume(), karte: () => { this.resume(); this.ctx.input.unlock(); this.ctx.map?.open?.(); }, ergeben: () => { this.resume(); setTimeout(() => this.ctx.traffic?.police?.f?.ergeben(), 60); }, schanze: () => { this.resume(); setTimeout(() => this.ctx.schanzen?.an(), 60); }, neu: () => { this.resume(); this.ctx.input.unlock(); setTimeout(() => this.ctx.neu?.zeig(), 60); }, rueck: () => { this.fangWieder = false; /* sonst fängt der Browser die Maus erst, wenn der Zettel schon offen ist */ this.resume(); this.ctx.rueckmeldung?.zeig(); }, handy: () => { this.resume(); this.ctx.input.unlock(); setTimeout(() => this.ctx.ui.phone.open(), 30); }, nochmal: () => this.nochmal(), rennneu: () => { this.resume(); setTimeout(() => this.ctx.rennen?.neustart(), 60); }, rennaus: () => { this.resume(); setTimeout(() => this.ctx.rennen?.raus(), 60); }, abbruch: async () => { this.resume(); this.ctx.minigames?.active?.quit(); }, start: () => this.zumStart(), skip: () => { this.resume(); this.ctx.story.skip(); },
      reiter: () => { this.blatt = { ...this.blatt, [this.screen]: x }; const s = this.stack; this.stack = []; this.show(this.screen, { zurueck: true, stelle: a }); this.stack = s; }, geraet: () => { this.geraet = x; this.show(this.screen, { zurueck: true, stelle: a }); }, padart: () => { this.padArt = x; this.show(this.screen, { zurueck: true, stelle: a }); }, padneu: () => this.padkarte.einrichten(), padtausch: () => this.padkarte.tausche(), stell: () => this.stell(x, y === '' || y == null ? 0 : null, y), taste: () => { this.fang = x; el.classList.add('hoert'); el.querySelector('.em-tk').innerHTML = '<kbd class="em-k-a">Taste drücken …</kbd>'; }, tastenneu: () => { this.ctx.settings.set('keys', {}); this.ctx.input.belege({}); this.show('einstellungen', { zurueck: true, stelle: a }); this._zettel('Alle Tasten wieder wie frisch gedruckt.'); },
      hinweise: () => { this.ctx.save.set('hinweise', []); this.ctx.save.set('schwalbe.hilfe', 0); this.hw = null; this._zettel('Die Hinweise kommen beim nächsten Spielen wieder.'); }, loeschen: () => this.frage('Wirklich alles vergessen?', 'Kapitel, Medaillen, Geld und Rekorde sind dann weg. Deine Einstellungen bleiben.', 'Alles löschen', 'Lieber nicht').then((j) => { if (!j) return; this.gespielt = false; this.ctx.save.reset(); location.reload(); }), ja: () => this._frageZu(true), nein: () => this._frageZu(false) })[n]?.();
  },
  frage(titel, text, ja, nein) { const v = document.activeElement; this.mod.hidden = false; this.mod.innerHTML = `<div class="em-zettel" role="alertdialog" aria-label="${esc(titel)}"><h3>${esc(titel)}</h3><p>${esc(text)}</p><div class="em-reihe">${knopf('nein', esc(nein), { first: true })}${knopf('ja', esc(ja), { cls: 'rot' })}</div></div>`; this.mod.querySelector('[data-first]').focus(); return new Promise((r) => { this.antwort = (j) => { this.mod.hidden = true; this.mod.innerHTML = ''; v?.focus?.({ preventScroll: true }); r(j); }; }); },
  _frageZu(j) { this.antwort?.(j); this.antwort = null; },
  _zettel(s, ms = 3200) { let e = this.root.querySelector('.em-meld'); if (!e) { e = document.createElement('div'); e.className = 'em-meld'; e.setAttribute('role', 'status'); this.root.append(e); } e.textContent = s; e.classList.add('an'); clearTimeout(this.mt); this.mt = setTimeout(() => e.classList.remove('an'), ms); },
  _fuss() { const f = this.el?.querySelector('.em-fuss'); if (!f) return; const p = this.root.dataset.pad === '1', I = this.ctx.input, n = (i) => (I.klein ? I.padName?.(i, 'menue') : null) ?? PAD[i], k = (a, b) => `<kbd>${p ? b : a}</kbd>`; f.innerHTML = this.ctx.touch?.on ? '' : `<span>${k('↑↓←→', '✛')} wählen</span><span>${k('Enter', n(0))} los</span>${this.screen === 'start' ? '' : `<span>${k('Esc', n(1))} zurück</span>`}${this.screen === 'arcade' ? `<span>${k('R', n(3))} würfeln</span>${p ? '' : `<span><kbd>/</kbd> suchen</span>`}` : ''}${this.el.querySelector('.em-reiter') ? `<span>${k('Bild ↑↓', `${n(4)} ${n(5)}`)} Reiter</span>` : ''}`; },

  // --- Einstellungen ---
  wert(d) { return d.k === 'vollbild' ? !!document.fullscreenElement : this.ctx.settings[d.k] ?? d.d; },
  /** Regler k um dir Schritte, oder direkt auf wert */
  stell(k, dir, wert) {
    if (k === 'zeit' || k === 'wetter') { const l = k === 'zeit' ? zeiten() : wetter(), a = this[k] ?? (k === 'zeit' ? 2 : 0); this[k] = wert != null ? +wert : (a + (dir || 1) + l.length) % l.length; const z = this.el.querySelector(`[data-adj="${k}"]`); z.querySelectorAll('.em-wahl button').forEach((b, i) => b.classList.toggle('an', i === this[k])); return this._ton('hover', .5); }
    const d = Object.values(REGLER).flat().find((r) => r.k === k); if (!d) return; const a = this.wert(d); let v = a;
    if (d.art === 'zahl') v = clamp(Math.round((wert != null ? wert : a + (dir || 0) * d.st) / d.st) * d.st, d.a, d.b); else if (d.art === 'schalter') v = !a; else v = wert ?? d.opt[(d.opt.findIndex((o) => o[0] === a) + (dir || 1) + d.opt.length) % d.opt.length][0]; if (typeof v === 'number') v = +v.toFixed(3); if (v === a) return;
    if (k === 'vollbild') { const s = HANDY && ohneVollbild(); if (s) return this._zettel(s, 9000); if (HANDY) this.ctx.settings.set(k, v); (v ? document.documentElement.requestFullscreen?.() : document.exitFullscreen?.())?.catch?.(() => {}); setTimeout(() => this._zeile(d), 300); return; }
    this.ctx.settings.set(k, v); if (k === 'schrift') { this._mass(); dispatchEvent(new Event('resize')); } if (k === 'fingerGroesse' || k === 'linkshaender') this.ctx.touch?.layout?.(); if (d.kanal) this.ctx.audio?.setVolume?.(d.kanal, v); if (k === 'fov' && !this.fliegt) { this.ctx.camera.fov = v; this.ctx.camera.updateProjectionMatrix(); } this._zeile(d); this._ton(d.kanal ? 'chime' : 'hover', .5);
  },
  _zeile(d) { const z = this.el?.querySelector(`[data-adj="${d.k}"]`); if (z) z.querySelector('.em-st').innerHTML = stellHtml(d, this.wert(d)); },
  _ziehen(e, s) { const z = s.closest('[data-adj]'), d = Object.values(REGLER).flat().find((r) => r.k === z.dataset.adj), los = (ev) => { const l = z.querySelector('.em-leiste').getBoundingClientRect(); this.stell(d.k, null, d.a + clamp((ev.clientX - l.left) / l.width, 0, 1) * (d.b - d.a)); }, aus = () => { removeEventListener('pointermove', los); removeEventListener('pointerup', aus); removeEventListener('pointercancel', aus); }; e.preventDefault(); z.focus({ preventScroll: true }); los(e); addEventListener('pointermove', los); addEventListener('pointerup', aus); addEventListener('pointercancel', aus); },
  _gefangen(code) {
    const a = this.fang, { settings, input } = this.ctx, B = input.bind; this.fang = null; let m = null; const n = (c) => t(input.name(c));
    if (/^(F\d+|Meta.*)$/.test(code)) m = 'Diese Taste behält der Computer für sich.';
    else if (code !== 'Escape' && code !== B[a].k[0]) {
      const alt = B[a].k[0], wen = Object.keys(B).filter((x) => B[x].k?.includes(code) && stoert(x, a)), fest = wen.find((x) => FEST[x] || B[x].k[0] !== code); // fest: nicht umlegbar, oder die zweite Taste einer Aktion (Pfeile)
      const dritt = Object.keys(B).find((x) => x !== a && !wen.includes(x) && B[x].k?.includes(alt) && wen.some((w) => stoert(x, w)));
      if (fest) m = `${n(code)} gehört fest zu ${heisst(fest)}. Such dir eine andere.`; else if (dritt) m = `Tauschen geht nicht: Auf ${n(alt)} liegt auch ${heisst(dritt)}.`;
      else { const s = { ...settings.keys, [a]: code }; for (const w of wen) s[w] = alt; settings.set('keys', s); input.belege(s); this._ton('press'); if (wen.length) m = `Getauscht: ${reihe(wen.map(heisst))} ${wen.length > 1 ? 'liegen' : 'liegt'} jetzt auf ${n(alt)}.`; }
    }
    this.show('einstellungen', { zurueck: true, stelle: 'taste:' + a }); if (m) this._zettel(m);
  },

  // --- Geschichte, Tagesaufgabe, Zahlen ---
  /** Stand der acht Kapitel, egal wie weit das story-System ist: {list:[{id,n,s,fertig,offen}], jetzt, kann, anteil} */
  geschichte() {
    const { story: S = {}, save } = this.ctx, src = S.chapters ?? [], st = save.get('story', {}) ?? {}, fertig = new Set(Object.keys(st.fertig ?? {}));
    const list = KAPITEL.map(([id, n, s], i) => { const c = src.find((k) => k.id === id); return { id, nr: i + 1, n: t(c?.title) || n, s, fertig: c?.done ?? fertig.has(id) }; }); list.forEach((c, i) => { c.offen = c.fertig || i === 0 || list[i - 1].fertig || Q.has('alles'); });
    const jetzt = list.find((c) => c.id === st.lauf?.id) ?? list.find((c) => !c.fertig) ?? null; return { list, jetzt, begonnen: fertig.size > 0 || !!st.lauf, mitten: !!st.lauf, kann: src.length > 0, anteil: list.filter((c) => c.fertig).length };
  },
  medaille(s) { const M = this.ctx.minigames, b = M?.best?.(s.id); return b == null ? 0 : M.medal(s, b); },
  /** alle Spiele, die es in dieser Edition gibt. Ein Spiel mit eigenem enabled gehört zur Weihnachtszeit; sein hidden stimmt beim Laden noch nicht, deshalb zählt die Edition */
  spiele() { return (this.ctx.minigames?.list ?? []).filter((s) => s.name && (s.enabled ? edition.winter : !s.hidden)); },
  /** Aufgabe des Tages, für alle gleich, in beiden Editionen (aus dem Datum gerechnet, aus der festen Liste ohne Saisonspiele): {spiel, ziel, gold, text, fertig, serie, tag}. Das Ziel liegt zwischen Bronze und Silber */
  daily(d = new Date()) {
    const M = this.ctx.minigames, l = (M?.list ?? []).filter((s) => s.score?.medals?.length === 3 && s.name && !s.enabled).sort((a, b) => a.id < b.id ? -1 : 1); if (!l.length) return null; const p2 = (n) => String(n).padStart(2, '0'), T = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`, tag = T(d), r = rng(hash('elbside' + tag)), s = l[r() * l.length | 0], [a, b, gold] = s.score.medals, w = Math.abs(b - a), hoch = s.score.better !== 'low';
    const st = w >= 4000 ? 500 : w >= 400 ? 50 : w >= 80 ? 10 : w >= 16 ? 5 : w >= 3 || s.score.unit !== 's' ? 1 : .5; let z = Math.round((a + (b - a) * (.3 + r() * .5)) / st) * st; z = clamp(z, Math.min(a, b), Math.max(a, b)); const g = this.ctx.save.get('tages', {}), gestern = new Date(d); gestern.setDate(gestern.getDate() - 1);
    return { spiel: s, ziel: z, gold, tag, wt: WT[d.getDay()], datum: `${p2(d.getDate())}.${p2(d.getMonth() + 1)}.`, text: hoch ? `Schaff mindestens ${M.fmt(s, z)}` : `Bleib unter ${M.fmt(s, z)}`, fertig: g.tag === tag, serie: g.tag === tag || g.tag === T(gestern) ? g.serie ?? 0 : 0, ok: (v) => v != null && (hoch ? v >= z : v <= z) };
  },
  /** gewertet wird die Aufgabe, die beim Start des Spiels galt, auch wenn es darüber Mitternacht wird */
  _tagCheck({ id, score, failed }) { const t0 = this.tagStart ?? this.daily(); this.tagStart = null; if (!t0 || t0.fertig || t0.spiel.id !== id || failed || !t0.ok(score)) return; const { save, ui, minigames: M } = this.ctx, serie = t0.serie + 1, gold = M.medal(t0.spiel, score) === 3; save.set('tages', { tag: t0.tag, serie }); save.addMoney?.(gold ? 25 : 15, 'tagesaufgabe'); ui?.toast?.(`Tagesaufgabe geschafft. ${gold ? '25 Euro, mit Goldzuschlag' : '15 Euro'}${serie > 1 ? `, ${serie} Tage in Folge` : ''}.`); },

  // --- Arcade ---
  filter: { cat: 'alle', such: '' },
  _liste() { const f = this.filter, q = f.such.trim().toLowerCase(); return this.spiele().filter((s) => (f.cat === 'alle' || f.cat === s.cat || f.cat === 'offen' && !this.medaille(s)) && (!q || `${t(s.name)} ${t(s.desc)} ${SPARTE[s.cat] ?? ''}`.toLowerCase().includes(q))); },
  _gitter() {
    const box = this.el?.querySelector('.em-kasten'); if (!box) return; const l = this._liste(), M = this.ctx.minigames; let h = '';
    for (const c of [...Object.keys(SPARTE), null]) { const g = l.filter((s) => c ? s.cat === c : !SPARTE[s.cat]).sort((a, b) => t(a.name).localeCompare(t(b.name), 'de')); if (!g.length) continue; h += `<h3>${c ? icon(c) : ''}${SPARTE[c] ?? 'Sonstiges'}</h3><div class="em-fach">${g.map((s) => { const m = this.medaille(s), b = M.best(s.id), n = t(s.name); return `<button class="em-let m${m} ${b == null ? 'neu' : ''}" data-f data-a="spiel:${s.id}" data-spiel="${s.id}"><span class="em-block">${typ(n.replace(/^(Der|Die|Das|Ein|Eine) /, '')[0] ?? '?', { h: '' })}${icon(s.cat)}</span><b lang="de">${esc(n)}</b><small>${b == null ? 'noch ungedruckt' : M.fmt(s, b)}</small>${siegel(m)}</button>`; }).join('')}</div>`; }
    box.scrollTop = 0; box.innerHTML = h || `<p class="em-nix">Dazu steht nichts im Setzkasten.${this.filter.cat === 'offen' ? ' Du hast überall eine Medaille. Respekt.' : ' Versuch es mit „Schwan“.'}</p>`; if (l.length && !l.some((s) => s.id === this.gewaehlt)) this._karteikarte(box.querySelector('[data-spiel]').dataset.spiel, true); else if (this.gewaehlt) this._karteikarte(this.gewaehlt, true);
  },
  _karteikarte(id, still) {
    const s = this.ctx.minigames?.byId?.[id], box = this.el?.querySelector('.em-karte'); if (!s || !box) return; const M = this.ctx.minigames; this.gewaehlt = id; this.el.querySelectorAll('.em-let').forEach((e) => e.classList.toggle('an', e.dataset.spiel === id)); if (!still) this.el.classList.add('em-mitk'); if (box.dataset.id === id) return; box.dataset.id = id;
    const b = M.best(id), m = this.medaille(s), wo = s.place && this.ctx.world.roads?.streetName?.(s.place.x, s.place.z), dl = this.daily();
    box.innerHTML = `<button class="em-x" data-a="karteZu" aria-label="Zuklappen">×</button><div class="em-ki"><div class="em-kk">${icon(s.cat)}<span>${SPARTE[s.cat] ?? ''}${wo ? ` · ${esc(wo)}` : ''}</span></div><h3 lang="de">${esc(t(s.name))}</h3><p>${esc(t(s.desc))}</p>${s.how?.length ? `<ul class="em-how">${anleitung(this.ctx, s).slice(0, 5).map((h) => `<li><kbd>${esc(h.k)}</kbd><span>${esc(h.s)}</span></li>`).join('')}</ul>` : ''}</div>${s.score?.medals ? `<div class="em-ziele">${s.score.medals.map((v, i) => `<span class="${m > i ? 'da' : ''}">${siegel(i + 1)}<b>${M.fmt(s, v)}</b></span>`).join('')}</div>` : ''}<p class="em-rek">${b == null ? 'Noch nie gespielt.' : `Dein Rekord: <b>${M.fmt(s, b)}</b>`}${dl?.spiel === s ? `<br>Heute gefragt: <b>${esc(dl.text)}</b>` : ''}</p>${knopf('spiellos:' + id, 'Spielen', { cls: 'rot gross' })}`;
  },
  /** hüpft über die Lettern und bleibt auf einem Spiel stehen, am liebsten auf einem ohne Medaille */
  async wuerfel() { if (this.wuerfelt) return; const a = [...this.el.querySelectorAll('.em-let')]; if (!a.length) return; this.wuerfelt = true; const M = this.ctx.minigames, frisch = a.filter((e) => !this.medaille(M.byId[e.dataset.spiel])), l = frisch.length ? frisch : a, z = l[Math.random() * l.length | 0]; for (let i = 0; i < 9 && this.screen === 'arcade'; i++) { a.forEach((e) => e.classList.remove('huepf')); const e = i === 8 ? z : a[Math.random() * a.length | 0]; e.classList.add('huepf'); e.scrollIntoView({ block: 'nearest' }); this._ton('dice', .4); await wait(55 + i * 16); } this.wuerfelt = false; if (this.screen !== 'arcade') return; a.forEach((e) => e.classList.remove('huepf')); z.focus({ preventScroll: true }); z.scrollIntoView({ block: 'nearest' }); this._karteikarte(z.dataset.spiel); if (this.root.classList.contains('em-schmal')) return; this.el.querySelector('.em-karte .em-kn')?.focus({ preventScroll: true }); },

  // --- Freie Stadt ---
  _ortZeigen(i) { this.ortNr = i; const o = ORTE[i], e = this.el; if (!e?.querySelector('.em-plan')) return; e.querySelectorAll('[data-ort],[data-pin]').forEach((b) => b.classList.toggle('an', +(b.dataset.ort ?? b.dataset.pin) === i)); e.querySelector('.em-ziel').innerHTML = `<h3><small>${esc(o.s)}</small>${esc(o.n)}</h3><p>${esc(edition.winter && ORTE_W[o.id] || o.w)}</p>`; },

  // --- Hinweise beim ersten Spielen ---
  _hinweisDa(id) { if (this.hwAkt?.id === id) this.hwAkt.ok = true; else if (this.hw && !this.hw.includes(id)) this._hwMerke(id); },
  _hwMerke(id) { this.hw.push(id); this.ctx.save.set('hinweise', this.hw); },
  _hwHtml(i, touch, faehrt) {
    const [id, kt, zf, zt, ff, ft] = HINWEIS[i], { input } = this.ctx, pad = !touch && input.lastDevice === 'gamepad', k = pad ? { lauf: input.stickName?.() ?? 'Stick links', blick: input.klein ? `${input.padName?.(4) ?? 'L'} ${input.padName?.(5) ?? 'R'}` : 'Stick rechts' }[id] ?? kt : kt, s = touch ? seiten(faehrt && ft || zt) : pad && id === 'blick' ? 'Umsehen. Die Kirche steht links oder rechts, je nachdem.' : faehrt && ff || zf;
    return `<div class="em-hz"><span class="em-hk ${id === 'lauf' && !pad ? 'kreuz' : ''}">${touch ? '' : k.includes('{') ? [...k.matchAll(/\{(\w+)\}/g)].map((m) => `<kbd>${esc(t(input.label(m[1])))}</kbd>`).join('') : `<kbd>${k}</kbd>`}</span><p>${esc(s)}</p><em>Kannste.</em></div>`;
  },
  _hinweise(dt) {
    const { ctx } = this, { input, player } = ctx; this.hw ??= [...ctx.save.get('hinweise', [])]; if (Q.has('auto') && !Q.has('hinweise') || !ctx.playing || this.hw.length >= HINWEIS.length && !this.hwAkt) return; const E = this.ecke, A = this.hwAkt; if (this.kursLaeuft) { if (A) { E.classList.remove('an'); this.hwAkt = null; } this.hwT = 6; return; } /* der Kurs sagt das alles schon */
    const ruhig = !ctx.paused && !ctx.minigames?.active && !ctx.rennen?.lauf && !ctx.max?.m && !ctx.missionen?.lauf?.m.coup /* dort stehen eigene Tasten im Bild, und F hieße etwas anderes */ && !ctx.schanzen?.modus && !ctx.ui?.isOpen?.() && !ctx.map?.isOpen && !player?.locked && !ctx.ui?._weg?.size; E.classList.toggle('weg', !ruhig); E.classList.toggle('finger', !!ctx.touch?.on); if (!ruhig) return; const touch = !!ctx.touch?.on, faehrt = !!player.vehicle, erzaehlt = !!ctx.story?.active || !!ctx.missionen?.lauf, passt = (h) => (h[4] !== null || !faehrt) && (!erzaehlt || h[0] === 'lauf' || h[0] === 'blick') /* in Kapiteln und Aufträgen redet schon jemand: der Rest kommt in der freien Stadt */, art = `${touch}${faehrt}${input.lastDevice === 'gamepad'}${!!input.klein}`; if (A && !A.fertig && !passt(HINWEIS[A.i])) { E.classList.remove('an'); this.hwAkt = null; this.hwT = 1.5; return; }
    if (!A) { this.hwT = (this.hwT ?? 1.5) - dt; if (this.hwT > 0 || ctx.fluege?.aktiv /* im Rundflug hängt dort die Tastenkarte */ || ctx.ui?.e?.ut?.hidden === false) return; /* wenn jemand spricht, wartet der Zettel */ const i = HINWEIS.findIndex((h) => !this.hw.includes(h[0]) && passt(h)); if (i < 0) return; this.hwAkt = { id: HINWEIS[i][0], i, z: 0, t: 0, x: player.pos.x, y: player.pos.z, art }; E.innerHTML = this._hwHtml(i, touch, faehrt); void E.offsetWidth; E.classList.add('an'); this._ton('card', .4); return; }
    if (!A.fertig && A.art !== art) { A.art = art; E.innerHTML = this._hwHtml(A.i, touch, faehrt); }
    A.t += dt; const p = player.pos; if (A.id === 'lauf') A.ok ||= Math.hypot(p.x - A.x, p.z - A.y) > 5; else if (A.id === 'blick') { A.z += Math.abs(input.look?.x ?? 0) + Math.abs(input.look?.y ?? 0); A.ok ||= A.z > 160; } else if (A.id === 'renn') { if (touch && input.down('sprint') && (input.axis('x') || input.axis('y'))) A.z += dt; A.ok ||= A.z > 1 || input.pressed('jump'); } else if (A.id === 'karte') A.ok ||= input.pressed('map') || !!ctx.map?.isOpen; else if (A.id === 'handy') A.ok ||= input.pressed('phone');
    if (A.ok && !A.fertig) { A.fertig = true; A.t = 0; E.classList.add('ok'); this._ton('press', .5); if (!this.hw.includes(A.id)) this._hwMerke(A.id); } if (A.fertig ? A.t > 1.3 : A.t > (A.id === 'blick' ? 9 : 26)) { if (!A.fertig) this._hwMerke(A.id); E.classList.remove('an'); this.hwAkt = null; this.hwT = 3.5; setTimeout(() => E.classList.remove('ok'), 400); }
  },
};
const querOk = (a, b) => { if (!b) return false; const A = a.getBoundingClientRect(), B = b.getBoundingClientRect(); return Math.min(A.right, B.right) - Math.max(A.left, B.left) > 4; };
const ZEITEN = [['Morgen', 7.5], ['Mittag', 13], ['Abend', 18.8], ['Nacht', 23]], WETTER = [['Klar', 'clear'], ['Wolken', 'cloudy'], ['Regen', 'rain'], ['Nebel', 'fog']];
const ZEITEN_W = [['Morgen', 8.7], ['Mittag', 12.5], ['Abend', 16.5], ['Nacht', 20]], WETTER_W = [['Schnee', 'snow'], ['Klar', 'clear'], ['Wolken', 'cloudy'], ['Nebel', 'fog']], zeiten = () => edition.winter ? ZEITEN_W : ZEITEN, wetter = () => edition.winter ? WETTER_W : WETTER;

// ---------------------------------------------------------------- Blätter
function stellHtml(d, v) {
  if (d.art === 'zahl') return `<div class="em-leiste" role="slider" aria-valuemin="${d.a}" aria-valuemax="${d.b}" aria-valuenow="${v}" aria-label="${esc(d.n)}"><i style="width:${((v - d.a) / (d.b - d.a) * 100).toFixed(1)}%"></i></div><output>${d.f ? d.f(v) : v}</output>`;
  if (d.art === 'schalter') return `<span class="em-schalt ${v ? 'an' : ''}" role="switch" aria-checked="${!!v}" aria-label="${esc(d.n)}"><i></i></span><output>${v ? 'An' : 'Aus'}</output>`;
  return `<div class="em-wahl" role="radiogroup" aria-label="${esc(d.n)}">${d.opt.map(([k, n]) => `<button tabindex="-1" role="radio" aria-checked="${k === v}" class="${k === v ? 'an' : ''}" data-a="stell:${d.k}:${k}">${n}</button>`).join('')}</div>`;
}
const zeile = (m, d) => `<div class="em-zeile" data-f tabindex="0" data-adj="${d.k}" data-a="stell:${d.k}"><span class="em-zn">${d.n}${d.h ? `<small>${d.h}</small>` : ''}</span><span class="em-st">${stellHtml(d, m.wert(d))}</span></div>`;
const wahl = (k, n, l, a) => `<div class="em-zeile" data-f tabindex="0" data-adj="${k}" data-a="stell:${k}"><span class="em-zn">${n}</span><span class="em-st"><div class="em-wahl">${l.map(([s], i) => `<button tabindex="-1" class="${i === a ? 'an' : ''}" data-a="stell:${k}:${i}">${s}</button>`).join('')}</div></span></div>`;
const reiter = (l, an) => `<nav class="em-reiter">${l.map(([k, n]) => `<button data-f data-a="reiter:${k}" class="${k === an ? 'an' : ''}" ${k === an ? 'data-first' : ''}>${n}</button>`).join('')}</nav>`;
const bogen = (cls, titel, inhalt, rechts = '') => `<section class="em-bogen ${cls}" aria-label="${titel}"><header><button class="em-zur" data-f data-a="zurueck" aria-label="Zurück"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3L5 12L14 21L17 18L12 13.500H21V10.500H12L17 6Z"/></svg></button><h2>${typ(titel)}</h2><div class="em-kr">${rechts}</div></header><div class="em-inhalt">${inhalt}</div><footer class="em-fuss"></footer></section>`;

// Tastaturbild: [Code, Breite]
const REIHEN = [[['Escape', 1], null], [['Tab', 1.5], ...'QWERTYUIOP'.split('').map((c) => ['Key' + c, 1])], [['CapsLock', 1.8], ...'ASDFGHJKL'.split('').map((c) => ['Key' + c, 1])], [['ShiftLeft', 1.3], ['IntlBackslash', 1], ...'ZXCVBNM'.split('').map((c) => ['Key' + c, 1]), ['Enter', 1.6]], [['ControlLeft', 1.4], ['AltLeft', 1.3], ['Space', 5.9]]];
function tastatur(farbe) { let s = '', y = 0; for (const r of REIHEN) { let x = 0; for (const k of r) { if (!k) continue; const [c, w] = k, f = farbe.get(c), W = w * 40 - 4; s += `<g class="t ${f ?? ''}"><rect x="${x}" y="${y + 2.500}" width="${W}" height="36" rx="4" class="u"/><rect x="${x}" y="${y}" width="${W}" height="35" rx="4" class="o"/><text x="${x + W / 2}" y="${y + 23}">${esc(taste(c))}</text></g>`; x += w * 40; } y += r[1] ? 40 : 46; }
  for (const [c, x, Y] of [['ArrowUp', 392, 166], ['ArrowLeft', 352, 206], ['ArrowDown', 392, 206], ['ArrowRight', 432, 206]]) { const f = farbe.get(c); s += `<g class="t ${f ?? ''}"><rect x="${x}" y="${Y + 2.500}" width="36" height="36" rx="4" class="u"/><rect x="${x}" y="${Y}" width="36" height="35" rx="4" class="o"/><text x="${x + 18}" y="${Y + 23}">${taste(c)}</text></g>`; }
  return `<svg class="em-tasta" viewBox="-4 -4 478 252" aria-hidden="true">${s}</svg>`; }
const maus = (l) => `<div class="em-maus"><svg viewBox="0 0 80 120" aria-hidden="true"><rect x="8" y="4" width="64" height="110" rx="32" class="o"/><path class="${l[0] ? 'a' : 'o'}" d="M38 6V50H9V36Q9 8 38 6Z"/><path class="${l[1] ? 'b' : 'o'}" d="M42 6V50H71V36Q71 8 42 6Z"/><rect x="35" y="18" width="10" height="22" rx="5" class="k"/></svg><ul>${l[0] ? `<li class="a"><b>Links</b> ${l[0]}</li>` : ''}${l[1] ? `<li class="b"><b>Rechts</b> ${l[1]}</li>` : ''}<li><b>Bewegen</b> ${l[2]}</li></ul></div>`;
const PADXY = { 0: [330, 118], 1: [354, 96], 2: [306, 96], 3: [330, 74], 4: [118, 31], 5: [322, 31], 6: [118, 12], 7: [322, 12], 8: [194, 84], 9: [246, 84], 10: [110, 96], 11: [268, 144], 12: [172, 126], 13: [172, 162], 14: [154, 144], 15: [190, 144] };
function gamepad(farbe, ls) { let s = '<path class="korp" d="M84 48Q100 34 142 38L160 46H280L298 38Q340 34 356 48Q388 76 404 158Q412 212 384 214Q360 214 326 172Q314 160 296 172Q282 186 262 180Q244 176 236 172H204Q196 176 178 180Q158 186 144 172Q126 160 114 172Q80 214 56 214Q28 212 36 158Q52 76 84 48Z"/><circle class="o" cx="110" cy="96" r="24"/><circle class="k" cx="110" cy="96" r="16"/><circle class="o" cx="268" cy="144" r="24"/><circle class="k" cx="268" cy="144" r="16"/><path class="o" d="M163 116H181V135H200V153H181V172H163V153H144V135H163Z"/>'; if (ls) s += '<circle class="a" cx="110" cy="96" r="16"/><path class="w" d="M110 84L115 90H105ZM110 108L115 102H105ZM98 96L104 91V101ZM122 96L116 91V101Z"/>'; s += '<circle class="d" cx="268" cy="144" r="16"/>';
  for (const [i, [x, y]] of Object.entries(PADXY)) { const f = farbe.get(+i) ?? ''; if (i >= 12 || i == 10 || i == 11) { if (f) s += `<circle class="${f}" cx="${x}" cy="${y}" r="8"/>`; continue; } s += i >= 4 && i <= 7 ? `<rect class="kn ${f}" x="${x - 34}" y="${y - 8}" width="68" height="${i > 5 ? 16 : 15}" rx="7"/><text x="${x}" y="${y + 4.500}" class="${f}">${PAD[i]}</text>` : `<circle class="kn ${f}" cx="${x}" cy="${y}" r="${i > 7 ? 8 : 13}"/>${i > 7 ? '' : `<text x="${x}" y="${y + 4.500}" class="${f}">${PAD[i]}</text>`}`; }
  return `<svg class="em-pad" viewBox="24 -8 392 228" aria-hidden="true">${s}</svg>`; }

/** Stadtplan als Holzschnitt: Wasser, Straßen, Gleise aus den Kartendaten */
const PLAN = { x0: -3950, x1: 2050, z0: -1640, z1: 2560 };
function plan(c, w) {
  const W = c.width, H = c.height, g = c.getContext('2d'), k = W / (PLAN.x1 - PLAN.x0), X = (x) => (x - PLAN.x0) * k, Y = (z) => (z - PLAN.z0) * k, zug = (p, s = 2, a = 0, b = 1) => { g.moveTo(X(p[0 + a]), Y(p[0 + a + b])); for (let i = s; i < p.length; i += s) g.lineTo(X(p[i]), Y(p[i + b])); };
  g.fillStyle = '#f3ead6'; g.fillRect(0, 0, W, H); g.lineCap = g.lineJoin = 'round'; const wasser = new Path2D(); for (const b of w.water?.bodies ?? []) if (b.k !== 'stream') for (const o of [b.o, ...(b.h ?? [])]) { wasser.moveTo(X(o[0]), Y(o[1])); for (let i = 2; i < o.length; i += 2) wasser.lineTo(X(o[i]), Y(o[i + 1])); wasser.closePath(); }
  g.fillStyle = '#2f5f59'; g.fill(wasser, 'evenodd'); g.save(); g.clip(wasser, 'evenodd'); g.strokeStyle = '#f3ead6'; g.lineWidth = W / 1100; g.globalAlpha = .5; g.beginPath(); for (let y = 0; y < H; y += W / 170) for (let x = 0; x < W + 20; x += 20) { const Yy = y + Math.sin(x * .03 + y) * 2; x ? g.lineTo(x, Yy) : g.moveTo(x, Yy); } g.stroke(); g.restore(); g.strokeStyle = '#14110f'; g.lineWidth = W / 700; g.stroke(wasser);
  for (const [f, b, a] of [[(e) => e.c === 6 || e.c === 3 || e.c === 4 || e.c === 5, .5, .55], [(e) => e.c === 1 || e.c === 2, 1.3, .9], [(e) => e.c === 0, 2.6, 1]]) { g.beginPath(); for (const e of w.roads?.edges ?? []) if (f(e)) zug(e.p); g.globalAlpha = a; g.strokeStyle = '#14110f'; g.lineWidth = b * W / 900; g.stroke(); }
  g.globalAlpha = 1; g.beginPath(); for (const l of w.rail?.main?.length ? w.rail.main : (w.rail?.lines ?? []).map((q) => q.p)) zug(l, 3, 0, 2); g.strokeStyle = '#b5392b'; g.lineWidth = W / 340; g.stroke(); g.strokeStyle = '#f3ead6'; g.lineWidth = W / 620; g.setLineDash([W / 150, W / 150]); g.stroke(); g.setLineDash([]);
  g.save(); g.fillStyle = '#14110f'; g.font = `italic 700 ${W / 38}px "Iowan Old Style", Palatino, Georgia, serif`; for (const [s, x, z, a] of [['Elbe', -1500, 830, .1], ['Piesteritz', -3700, -560, 0], ['Altstadt', -330, 300, 0], ['Pratau', -420, 2240, 0]]) { g.save(); g.translate(X(x), Y(z)); g.rotate(a); g.lineWidth = W / 200; g.strokeStyle = '#f3ead6'; g.strokeText(s, 0, 0); g.fillText(s, 0, 0); g.restore(); } g.restore();
}

/** Stadtplan in ein Blatt zeichnen, einmal gemalt und dann gemerkt */
const planIn = (m, c) => { const b = clamp(Math.ceil(c.getBoundingClientRect().width * (devicePixelRatio || 1) / 40) * 40, 1240, 2480); /* so fein wie der Bildschirm */ if (c.width !== b) { c.width = b; c.height = Math.round(b * .7); } if (m.planBild?.width === b) c.getContext('2d').drawImage(m.planBild, 0, 0); else { plan(c, m.ctx.world); m.planBild = c.cloneNode(); m.planBild.getContext('2d').drawImage(c, 0, 0); } };

/** Zeile „Zusammen spielen“ (net/zusammen.js), im Start- und im Pausenmenü */
const zusEinladung = (m) => m.ctx.zusammen?.angebot && !m.ctx.zusammen.an, zusZeile = (m, n) => { const Z = m.ctx.zusammen; return Z ? these(n, 'auf:zusammen', 'Zusammen spielen', Z.leute.size ? `Mit ${[...Z.leute.values()].map((q) => q.name).join(' und ')}` : Z.an ? `Raum ${Z.code}` : 'Du und zwei Freunde') : ''; };
/** Rollt die Liste auf dem Zettel, zeigt ein Pfeil, dass noch etwas kommt */
const rollt = (w) => { const L = w.querySelector('.em-a > .em-liste'); if (!L) return; const a = L.parentNode, e = document.createElement('i'), schau = () => a.classList.toggle('mehr', L.scrollHeight - L.clientHeight - L.scrollTop > 8); e.className = 'em-mehr'; e.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8.500L12 15.500L19 8.500"/></svg>'; a.append(e); L.addEventListener('scroll', schau, { passive: true }); new ResizeObserver(schau).observe(L); new MutationObserver(schau).observe(L, { childList: true }); };
const BLATT = {
  start: {
    html(m) {
      const S = m.geschichte(), st = m.ctx.save.get('stand'), alt = st || S.begonnen, l = m.spiele(), sg = l.filter((s) => m.medaille(s)).length, d = m.daily(), fertig = S.anteil >= 8, zul = alt && st?.art !== 'frei' && S.jetzt ? S.jetzt : null; let n = 0;
      return `<div class="em-start em-mited"><div class="em-blatt em-a" style="clip-path:${riss(7)}"><div class="em-kz"><i></i>${edition.winter ? 'Winteraushang' : 'Aushang'}<i></i></div><h1>${typ('Elbside', { cls: 'logo' })}</h1><div class="em-sub">Lutherstadt Wittenberg</div>${stadtbild()}${edWahl()}<ol class="em-liste ${alt ? '' : 'neu'}">
${zusEinladung(m) ? these(++n, 'zus:mitspielen', m.ctx.zusammen.angebot.wieder ? 'Wieder verbinden' : 'Mitspielen', `Raum ${m.ctx.zusammen.angebot.code}`, { first: true, cls: 'gross' }) : ''}${alt ? these(++n, 'weiter', 'Weiterspielen', zul ? zul.n : m.ctx.world.roads?.streetName?.(st?.x, st?.z) || 'Freie Stadt', { first: true }) + (S.begonnen ? '' : these(++n, 'los', 'Geschichte beginnen', 'Kapitel 1', { cls: 'gross' })) /* statt der Zeile „Kapitel“: Mehr als das erste gäbe es dort noch nicht */ : these(++n, 'schwalbe', 'Losfahren', edition.winter ? 'Zum Weihnachtsmarkt' : 'Auf die Schwalbe', { first: true, cls: 'gross' }) + these(++n, 'los', 'Geschichte beginnen', 'Kapitel 1. Guter Anfang.', { cls: 'gross' })}${alt ? these(++n, 'schwalbe', 'Aufsatteln', edition.winter ? 'Weihnachtsmarkt, los' : 'Schwalbe, Markt, los') : ''}${alt && !S.begonnen ? '' : these(++n, 'auf:geschichte', 'Kapitel', S.anteil ? `${S.anteil} von 8` : 'Die 96. These')}${these(++n, 'auf:arcade', 'Arcade', l.length ? sg ? `${sg} von ${l.length} Medaillen` : `${l.length} Spiele` : '')}${these(++n, 'auf:stadt', 'Freie Stadt', `${ORTE.length} Startplätze`)}${m.ctx.fluege ? these(++n, 'auf:fluege', 'Rundflüge', 'Hubschrauber, Flugzeug') : ''}${zusZeile(m, ++n)}${these(++n, 'hilfe', 'So geht’s', 'Absteigen, Auto klauen')}${these(++n, 'auf:einstellungen', 'Einstellungen')}${these(++n, 'auf:mitwirkende', 'Mitwirkende')}</ol><div class="em-96" ${fertig ? 'data-voll' : ''}><b>96.</b> Man soll ${fertig ? 'auch mal feiern.' : ''}</div></div>${NAGEL}</div>
${d ? `<button class="em-tag" data-f data-a="spiellos:${d.spiel.id}"><em>${d.fertig ? 'Erledigt' : 'Tagesaufgabe'}, ${d.wt} ${d.datum}</em><b lang="de">${esc(t(d.spiel.name))}</b><span>${d.fertig ? `Morgen hängt hier was Neues.${d.serie > 1 ? ` ${d.serie} Tage in Folge.` : ''}` : esc(d.text) + '. Gibt 15 Euro, mit Gold 25.'}</span></button>` : ''}${m.ctx.touch?.on ? '<p class="em-handy">Geht am Handy, am besten quer. Am Computer sieht man mehr Stadt.</p>' : ''}<footer class="em-fuss"></footer>`;
    },
    da(m) { const w = document.createElement('div'); w.className = 'em-huelle'; w.append(...m.buehne.childNodes); m.buehne.append(w); m.el = w; rollt(w); const L = w.querySelector('.em-liste.neu'); if (L) new MutationObserver(() => { const a = L.querySelector('[data-a^="mission:"]')?.closest('li'), b = L.querySelector('[data-a=los]')?.closest('li'); if (!a || !b || b.nextElementSibling === a) return; b.after(a); [...L.children].forEach((li, i) => { li.querySelector('.nr').textContent = `${i + 1}.`; }); }).observe(L, { childList: true }); }, // die Auftragszeile (missionen.js) kommt nach den beiden großen
  },
  pause: {
    html(m) {
      const g = m.ctx.minigames?.active, r = edition.winter ? [...FAKTEN_W, ...TIPPS_W, ...TIPPS] : [...FAKTEN, ...TIPPS], p = mitTaste(r[Math.random() * r.length | 0], m.ctx.input), geld = m.ctx.save.money, S = m.geschichte(); let n = 0;
      return `<div class="em-start em-pause"><div class="em-blatt em-a" style="clip-path:${riss(11)}"><div class="em-kz"><i></i>${g ? esc(t(g.spec.name)) : m.ctx.story?.active ? esc(t(m.ctx.story.current?.title) || 'Kurz durchatmen') : 'Kurz durchatmen'}<i></i></div><h1>${typ('Pause', { cls: 'logo' })}</h1><ol class="em-liste">${these(++n, 'resume', 'Weiter', '', { first: true })}${g ? (g.opt?.story ? '' : these(++n, 'nochmal', 'Noch mal von vorn')) + these(++n, 'abbruch', 'Spiel aufgeben') : m.ctx.rennen?.lauf ? these(++n, 'rennneu', 'Rennen neu starten', m.ctx.rennen.raum ? 'Für alle' : '') + these(++n, 'rennaus', 'Rennen verlassen', 'Ganz raus') : (m.ctx.traffic?.police?.active ? these(++n, 'ergeben', 'Sich stellen', 'Bolle freut sich') : '') + these(++n, 'karte', 'Karte') + (m.ctx.schanzen?.imMenue ? these(++n, 'schanze', 'Schanze bauen', 'Und dann drüber') : '') + (m.ctx.neu && !m.ctx.story?.active && !m.ctx.fluege?.f ? these(++n, 'neu', 'Neu in der Stadt', 'Rennen, Rampen') : '') + (m.ctx.fluege?.f ? these(++n, 'flug:heim', 'Absetzen', 'Zurück zum Startplatz') + (m.ctx.fluege.f.phase === 'tor' ? these(++n, 'flug:aus', 'Tour beenden', 'Frei weiterfliegen') : '') : m.ctx.fluege?.frei() && !m.ctx.traffic?.police?.active /* geht dann eh nicht, und „Sich stellen“ braucht die Zeile */ ? these(++n, 'auf:fluege', 'Rundflüge', 'Hubschrauber, Flugzeug') : '') + (m.ctx.ui?.phone?.open && !m.ctx.fluege?.f /* sonst wird das Blatt quer am Handy zu voll */ ? these(++n, 'handy', 'Handy') : '') + (m.ctx.story?.active && m.ctx.story.skip ? these(++n, 'skip', 'Weiterblättern', 'Stelle überspringen') : '')}${zusZeile(m, ++n)}${these(++n, 'hilfe', 'So geht’s', 'Absteigen, Auto klauen')}${these(++n, 'auf:einstellungen', 'Einstellungen')}${these(++n, 'start', 'Zum Startmenü')}</ol><p class="em-spruch">${esc(p)}</p><button class="em-rueck" data-f data-a="rueck"><b>Idee oder Fehler?</b><span>Sag’s uns</span></button><div class="em-kasse"><span>${euro(geld)}</span><span>${S.anteil} von 8 Kapiteln</span></div></div>${NAGEL}</div><footer class="em-fuss"></footer>`;
    },
    da(m) { BLATT.start.da(m); },
  },
  geschichte: {
    html(m) {
      const S = m.geschichte(); return bogen('em-gesch', 'Kapitel', `<p class="em-vor">Die 96. These. Ein Sommer in Wittenberg, ein Blatt, das keiner kennt, und ein Schwan, der alles klaut, was aus Papier ist.${edition.winter ? ' Solange ein Kapitel läuft, ist deshalb Juni. Danach liegt wieder Schnee.' : ''}</p><div class="em-kaps">${S.list.map((c) => `<button class="em-kap ${c.fertig ? 'fertig' : ''} ${c === S.jetzt ? 'jetzt' : ''}" data-f data-a="kap:${c.id}" ${c.offen ? '' : 'aria-disabled="true" disabled'} ${c === S.jetzt || !S.jetzt && c.nr === 1 ? 'data-first' : ''} style="clip-path:${riss(20 + c.nr, 2.6, 18)}"><span class="z">${typ(c.nr, { h: 'Kapitel ' + c.nr })}</span><svg class="em-kb" viewBox="0 0 120 64" aria-hidden="true">${KBILD[c.nr - 1]}</svg><b>${esc(c.n)}</b><p>${c.offen ? esc(c.s) : 'Noch nicht gedruckt.'}</p>${c.fertig ? '<i class="em-stempel">Gelesen</i>' : c === S.jetzt && c.offen ? `<i class="em-hier">${S.begonnen ? 'Hier geht’s weiter' : 'Hier geht’s los'}</i>` : ''}</button>`).join('')}</div>`, `<span class="em-stand">${S.anteil} von 8 Kapiteln</span>`);
    },
  },
  arcade: {
    html(m) {
      const l = m.spiele(), n = [0, 0, 0, 0], d = m.daily(), f = m.filter; for (const s of l) n[m.medaille(s)]++; const z = (c) => c === 'alle' ? l.length : c === 'offen' ? n[0] : l.filter((s) => s.cat === c).length;
      return bogen('em-arcade', 'Arcade', `<aside><label class="em-such"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M10 2A8 8 0 0 1 16.500 15L22 20.500L20.500 22L15 16.500A8 8 0 1 1 10 2ZM10 4.500A5.500 5.500 0 1 0 10.100 4.500Z"/></svg><input type="search" data-f placeholder="Suchen" aria-label="Spiel suchen" autocomplete="off" spellcheck="false" value="${esc(f.such)}"></label><div class="em-filter">${[['alle', 'Alle'], ...Object.entries(SPARTE), ['offen', 'Ohne Medaille']].map(([k, s]) => `<button class="em-filt ${f.cat === k ? 'an' : ''}" data-f data-a="filt:${k}">${SPARTE[k] ? icon(k) : '<i></i>'}<span>${s}</span><small>${z(k)}</small></button>`).join('')}</div>${knopf('wuerfel', 'Würfeln', { cls: 'grau' })}${d ? `<button class="em-tag klein" data-f data-a="spiel:${d.spiel.id}" data-spiel="${d.spiel.id}"><em>${d.fertig ? 'Erledigt' : 'Tagesaufgabe'}</em><b lang="de">${esc(t(d.spiel.name))}</b><span>${d.fertig ? 'Morgen wieder.' : esc(d.text)}</span></button>` : ''}</aside><div class="em-kasten"></div><article class="em-karte"></article>`, `<span class="em-stand">${[3, 2, 1].map((i) => `${siegel(i)}${n[i]}`).join('')}</span>`);
    },
    da(m, o) { if (o.spiel) m.gewaehlt = o.spiel; m._gitter(); m.el.classList.remove('em-mitk'); const e = m.el.querySelector(`.em-let[data-spiel="${m.gewaehlt}"]`) ?? m.el.querySelector('.em-let'); if (e) { m.el.querySelectorAll('[data-first]').forEach((x) => x.removeAttribute('data-first')); e.setAttribute('data-first', ''); if (o.spiel || o.stelle) setTimeout(() => e.scrollIntoView({ block: 'center' }), 0); } },
  },
  stadt: {
    html(m) {
      const p = (o) => `left:${((o.x - PLAN.x0) / (PLAN.x1 - PLAN.x0) * 100).toFixed(2)}%;top:${((o.z - PLAN.z0) / (PLAN.z1 - PLAN.z0) * 100).toFixed(2)}%`;
      return bogen('em-stadtw', 'Freie Stadt', `<div class="em-plan"><div class="em-planr"><canvas width="1240" height="868"></canvas>${ORTE.map((o, i) => `<button class="em-pin" tabindex="-1" data-pin="${i}" data-a="ort:${i}" style="${p(o)}" aria-label="${esc(o.n)}"><span>${i + 1}</span></button>`).join('')}</div><div class="em-ziel"></div></div><div class="em-orte"><ol>${ORTE.map((o, i) => `<li><button data-f data-a="ort:${i}" data-ort="${i}" ${i === (m.ortNr ?? 0) ? 'data-first' : ''}><b>${i + 1}</b><span>${esc(o.n)}</span><small>${esc(o.s)}</small></button></li>`).join('')}</ol>${wahl('zeit', 'Tageszeit', zeiten(), m.zeit ?? 2)}${wahl('wetter', 'Wetter', wetter(), m.wetter ?? 0)}${knopf('ortlos', 'Hinstellen', { cls: 'rot gross' })}</div>`, '<span class="em-stand">Kein Auftrag, keine Eile</span>');
    },
    da(m) { planIn(m, m.el.querySelector('canvas')); m._ortZeigen(m.ortNr ?? 0); m.el.addEventListener('pointerover', (e) => { const b = e.target.closest('[data-pin]'); if (b) m._ortZeigen(+b.dataset.pin); }); },
  },
  zusammen: { html: (m) => m.ctx.zusammen.blatt.html(m, { bogen, knopf }), da: (m) => m.ctx.zusammen.blatt.da(m) }, // zusammen spielen (net/zusammen-blatt.js)
  fluege: { html: (m) => m.ctx.fluege.blatt.html(m, { bogen, knopf }), da: (m) => m.ctx.fluege.blatt.da(m, PLAN, (c) => planIn(m, c)) }, // Rundflüge (story/fluege-blatt.js)
  einstellungen: {
    html(m) {
      const r = m.blatt?.einstellungen ?? 'bild', b = m.ctx.input.bind; let h;
      if (r === 'tasten') h = `${zeile(m, REGLER.tasten[0])}<p class="em-vor">Zeile wählen, Enter drücken, dann die neue Taste. Ist sie schon vergeben, wird getauscht.</p><div class="em-tasten">${TASTEN.map(([a, n]) => `<button data-f data-a="taste:${a}"><span>${n}</span><span class="em-tk">${kappe(b[a]?.k?.[0])}</span></button>`).join('')}</div>${knopf('tastenneu', 'Wieder wie ab Werk', { cls: 'grau' })}`;
      else if (r === 'stand') { const l = m.spiele(), d = m.daily(), S = m.geschichte(); h = `<dl class="em-bilanz"><div><dt>Kapitel</dt><dd>${S.anteil} von 8</dd></div><div><dt>Medaillen</dt><dd>${l.filter((s) => m.medaille(s)).length} von ${l.length}</dd></div><div><dt>Geld</dt><dd>${euro(m.ctx.save.money)}</dd></div><div><dt>Tagesaufgaben in Folge</dt><dd>${d?.serie ?? 0}</dd></div></dl>${d?.serie > 1 && !d.fertig ? `<p class="em-vor">Heute noch eine, sonst reißt deine Serie von ${d.serie} Tagen.</p>` : ''}<p class="em-vor">Dein Stand liegt nur in diesem Browser. Kein Konto, keine Wolke, kein Newsletter.</p><div class="em-reihe">${knopf('hinweise', 'Hinweise noch mal zeigen', { cls: 'grau' })}${knopf('loeschen', 'Spielstand löschen', { cls: 'rot' })}</div>`; }
      else if (r === 'hilfe') h = hilfe(m.ctx, m.geraet ?? (m.ctx.touch?.on ? 'touch' : m.ctx.input.lastDevice === 'gamepad' ? 'pad' : 'tast'), { kappe, PAD, klein: m._klein() });
      else h = [...r === 'maus' && m.ctx.touch?.on ? REGLER.finger : [], ...REGLER[r]].filter((d) => !(d.k === 'zielrast' && m.ctx.touch?.on)).map((d) => zeile(m, d)).join('');
      return bogen('em-einst', 'Einstellungen', reiter([['hilfe', 'So geht’s'], ['bild', 'Bild'], ['ton', 'Ton'], ['maus', m.ctx.touch?.on ? 'Finger' : 'Maus'], ['tasten', 'Tasten'], ['stand', 'Spielstand']], r) + `<div class="em-feld">${h}</div>`, r === 'hilfe' ? (m.fliegt || m._ledig() ? knopf('kurs', 'Kurz zeigen lassen', { cls: 'gold' }) : '') + knopf('auf:steuerung', 'Alle Tasten', { cls: 'grau' }) : '');
    },
  },
  steuerung: {
    html(m) {
      const r = m.blatt?.steuerung ?? 'fuss', L = LAGE[r], b = m.ctx.input.bind, ger = m.geraet ?? (m.ctx.touch?.on ? 'touch' : m.ctx.input.lastDevice === 'gamepad' ? 'pad' : 'tast'), F = new Map(), pad = ger === 'pad', klein = pad && m._klein(); let ls = false;
      const leg = L.z.map(([as, s, f, extra]) => { let k; if (pad) { if (extra) { if (extra === 'LS') ls = true; else for (const [i, n] of PAD.entries()) if (extra.split(' ').includes(n)) F.set(i, f); k = extra.split(' ').map((x) => `<kbd class="em-k-${f}">${x === 'LS' ? 'Stick links' : x}</kbd>`).join(''); } else k = as.map((a) => { const p = m.ctx.input.knopf(a, r !== 'fuss'); if (p == null || F.get(p) === 'a') return ''; F.set(p, f); return `<kbd class="em-k-${f}">${PAD[p]}${b[a].lang ? ' halten' : ''}</kbd>`; }).join(''); if (!k) return ''; } else if (!as.length) return ''; else k = as.map((a) => { const c = b[a]?.k ?? []; for (const x of c.slice(0, a === 'sprint' ? 1 : 2)) if (!F.has(x)) F.set(x, f); return kappe(c[0], f); }).join(''); return `<li><span>${k}</span>${s}</li>`; }).join('');
      if (!pad && !F.has('Escape')) F.set('Escape', 'd'); if (pad) F.set(9, 'd'); const B = KLEINBLATT[r];
      const h = klein ? `<div class="em-gb">${zeichnung(blattFarben(r))}</div><ul class="em-leg hi-pad">${B.map(([K, f, s]) => `<li><span>${K.map((q) => padKappe(q, 'em-k-' + f)).join('')}</span>${s}</li>`).join('')}</ul>` : ger === 'touch' ? seiten(`<ul class="em-leg lang"><li><span><kbd>Links wischen</kbd></span>Laufen, lenken, rudern</li><li><span><kbd>Rechts wischen</kbd></span>Umsehen</li><li><span><kbd>Runde Knöpfe</kbd></span>Was gerade geht: springen, einsteigen, reden, hupen</li><li><span><kbd>Oben links</kbd></span>Karte: antippen, dann wird sie groß</li><li><span><kbd>Oben rechts</kbd></span>Pause, Handy, Kamera, im Auto auch Radio und Licht</li></ul><p class="em-vor">Mit Tastatur oder Gamepad geht alles etwas leichter.</p>`) : `<div class="em-gb">${pad ? gamepad(F, ls) : tastatur(F) + maus(L.maus)}</div><ul class="em-leg">${leg}<li><span>${pad ? '<kbd class="em-k-d">Menu</kbd>' : kappe('Escape', 'd')}</span>Pause</li>${pad ? '<li><span><kbd class="em-k-d">Stick rechts</kbd></span>Umsehen</li>' : ''}</ul>`;
      return bogen('em-steu', 'Steuerung', reiter(Object.entries(LAGE).map(([k, v]) => [k, v.n]), r) + `<div class="em-feld">${h}</div>`, `${pad ? `<div class="em-wahl">${[['klein', 'Ohne Sticks'], ['gross', 'Mit Sticks']].map(([k, n]) => `<button data-f data-a="padart:${k}" class="${(k === 'klein') === klein ? 'an' : ''}">${n}</button>`).join('')}</div>` : ''}<div class="em-wahl">${[['tast', 'Tastatur'], ['pad', 'Gamepad'], ...(m.ctx.touch?.on ? [['touch', 'Finger']] : [])].map(([k, n]) => `<button data-f data-a="geraet:${k}" class="${k === ger ? 'an' : ''}">${n}</button>`).join('')}</div>`);
    },
  },
  mitwirkende: {
    html() {
      return bogen('em-mit', 'Mitwirkende', `<div class="em-blatt em-imp"><section><h3>Karte und Gelände</h3><p>${link('osm', 'Karte © OpenStreetMap-Mitwirkende')} (${link('odbl', 'ODbL')})</p><p>${link('lverm', '© GeoBasis-DE / LVermGeo ST')}, ${link('dl', 'dl-de/by-2-0')}. Gelände, Gebäude und Luftbild, für das Spiel bearbeitet und vereinfacht.</p><h3>Technik</h3><p>${link('three', 'three.js')}, MIT-Lizenz</p><p>${link('rapier', 'Rapier')}, Apache-2.0-Lizenz</p><h3>Fakten</h3><p>Die historischen Angaben sind mit Quellen belegt. Die Witze nicht.</p></section><section><h3>Was das hier ist</h3><p>Ein Hobbyprojekt aus Wittenberg. Es soll Leuten zeigen, was man mit KI bauen kann.</p><p>Alle Personen sind erfunden.</p><p>Die Stadt ist nach echten Daten gebaut, aber nicht jede Tür sitzt richtig. Wer es genau wissen will, fährt hin. Lohnt sich.</p><h3>Druckvermerk</h3><p>Gesetzt aus selbst gezeichneten Lettern, gedruckt in Schwarz, Rot und Messing. Kein Baum wurde verletzt, auch kein Baummieter.</p></section></div>`);
    },
  },
};
export default menu;
export { FAKTEN, TIPPS, siegel, stadtbild };
