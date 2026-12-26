// Übersetzt die Tasten der Spielanleitung (spec.how) für das Gerät, das gerade benutzt wird: Tastatur (auch umgelegt), Gamepad oder Finger.
// anleitung(ctx, spec) -> [{ k: Beschriftung, s: Text }]; geraet(ctx) -> Kennung, die sich ändert, sobald neu gezeichnet werden muss.
import { t } from '../core/i18n.js';
import { ACTIONS, PAD } from '../core/input.js';
import { aufschrift, tatAufschrift } from '../core/klein-pad.js';
import { SPIELE, knoepfe } from './touch-spiele.js';

/** Texte für den Finger: Linkshänder haben die Seiten getauscht (Einstellungen). Oben bleibt alles, wo es ist */
export const seiten = (s) => document.documentElement.classList.contains('em-links') ? s.replace(/(oben |neben )?\b(links|rechts)\b/gi, (m, o, w) => o ? m : { l: 'rechts', r: 'links', L: 'Rechts', R: 'Links' }[w[0]]) : s;

const TASTE = { Leertaste: 'jump', Shift: 'sprint', Enter: 'enter', F: 'use', E: 'talk', Q: 'yawL', X: 'fire', C: 'camera', H: 'horn', R: 'radio', T: 'job', Klick: 'fire', 'Maus links': 'fire', 'Linke Maustaste': 'fire', 'Maus rechts': 'aim', 'Rechte Maustaste': 'aim' };
const WEG = { W: 'o', A: 'l', S: 'u', D: 'r', '↑': 'o', '←': 'l', '↓': 'u', '→': 'r' }, GEHT = { W: 'fwd', A: 'left', S: 'back', D: 'right' }, PFEIL = { o: '↑', l: '←', u: '↓', r: '→' };
const stick = (R) => 'Stick' + (R.size > 2 ? '' : ' ' + ['l', 'r', 'o', 'u'].filter((x) => R.has(x)).map((x) => PFEIL[x]).join(''));
/** Knopf am Gamepad fürs Spiel. Steht der Spieler gerade noch neben dem Steuer, zählt trotzdem die Belegung zu Fuß, wenn es am Steuer keinen Knopf gibt */
const padName = (I, a, lage) => I.klein ? kleinName(I, a, lage) : I.knopf(a) == null && I.knopf(a, false) != null ? PAD[I.knopf(a, false)] : t(I.label(a));
// --- Kleiner Controller ohne Sticks (core/klein-pad.js): Seine Knöpfe heißen je Lage anders. Eine Spielanleitung meint die Lage im Spiel, auch wenn sie auf der Startkarte oder im Menü steht
const lageVon = (spec) => ({ lage: SPIELE[spec?.id]?.gas ? 'fahrspiel' : 'spiel', spiel: spec?.id }), NR = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, View: 8, Menu: 9, L3: 10, R3: 11 };
function kleinName(I, a, L = I.lage()) { const F = L.lage === 'fahrspiel', lang = I.bind[a]?.lang ? ' halten' : '', n = tatAufschrift(a, L); if (n) return n + lang; const i = I.knopf(a, F) ?? I.knopf(a, false), k = i == null ? null : aufschrift(i, L); return k ? k + lang : null; }
/** Feste Namen des großen Gamepads in einem fertigen Text (RT, LB, „rechter Stick“) gegen die Knöpfe des kleinen tauschen. alle: auch A, B, X, Y; sonst stehen dort schon Namen aus input.label */
export function kleinWorte(ctx, s, lage, alle = false) {
  const I = ctx.input; if (!s || !I.klein || ctx.touch?.on) return s; const N = (k) => I.padName(NR[k], lage) ?? '';
  if (/Stick(?!\p{Ll}{2})/u.test(s)) s = s.replace(/(?<![\p{L}-])(?:[Bb]eide )?Sticks(?!\p{L})/gu, 'Steuerkreuz, L und R').replace(/(?<![\p{L}-])(?:[Rr]echter Stick|Stick rechts)(?!\p{L})/gu, 'L und R').replace(/(?<!\p{L})([Dd])(er|en) (?:linken? )?Stick(?![\p{L}-])/gu, (_, d) => d + 'as Steuerkreuz').replace(/(?<![\p{L}-])(?:[Ll]inke[rn]? Stick|Stick links|Stick)(?!\p{L})/gu, 'Steuerkreuz');
  const v = s; s = s.replace(alle ? /(?<![\p{L}\d-])(LB|RB|LT|RT|View|Menu|L3|R3|[ABXY])(?![\p{L}\d-]|\s?\d)/gu : /(?<![\p{L}\d-])(LB|RB|LT|RT|View|Menu|L3|R3)(?![\p{L}\d-]|\s?\d)/gu, (m) => N(m)); return s === v ? s : s.replace(/(\s*[/,+·])(?=\s*(?:[/,+·]|$))/g, '').replace(/^\s*[/,+·]\s*/, '').trim().replace(/^(\S+)(?: [/,] \1)+$/, '$1');
}
export const geraet = (ctx) => ctx.touch?.on ? 'finger' : `${ctx.input.lastDevice}|${ctx.input.stand}`;

/** Tastatur: nur ersetzen, was wirklich umgelegt ist */
function tastatur(s, input, roh) {
  if (roh) return s; const neu = (a) => input.bind[a]?.k?.[0] !== ACTIONS[a]?.k?.[0], L = (a) => t(input.label(a));
  s = s.replace(/W ?A ?S ?D/g, (m) => ['fwd', 'left', 'back', 'right'].some(neu) ? ['fwd', 'left', 'back', 'right'].map(L).join(' ') : m);
  const zusammen = /(^|\W)Q\s*(?:\/|und)?\s*E(\W|$)/.test(s); // Q und E nebeneinander sind Drehen, E allein ist Reden
  return s.replace(/(?<![\p{L}\d])(Leertaste|Shift|Enter|[A-Z])(?![\p{L}\d])/gu, (m) => { const a = GEHT[m] ?? (m === 'E' && zusammen ? 'yawR' : TASTE[m]); return a && neu(a) ? L(a) : m; });
}
/** Gamepad und Finger: Alternativen einzeln übersetzen, Doppeltes fällt weg, Richtungen werden zum Stick */
function andere(s, spec, ctx, finger) {
  const D = SPIELE[spec.id] ?? {}, K = finger ? knoepfe(spec) ?? [] : null, R = new Set(), aus = [], dreh = /(^|\W)Q\s*(?:\/|und)?\s*E(\W|$)/.test(s), rein = (x) => { if (x && !aus.includes(x)) aus.push(x); }; let platz = -1;
  const knopf = (a) => { if (!finger) return padName(ctx.input, a, lageVon(spec)); const b = K.find(([x]) => x === a || x === 'gas' && a === 'fwd' || x === 'rueck' && a === 'back'); return b ? b[1].replace(/-(?=\p{Ll})/gu, '') : null; };
  const teil = (x) => { // ein Wort oder eine Gruppe wie „W A S D"
    if (/^(W ?A ?S ?D|[WASD←→↑↓](?: [WASD←→↑↓])*)$/.test(x)) { const Z = [...x.replace(/ /g, '')]; let rest = ''; for (const z of Z) { const a = GEHT[z]; if (Z.length < 4 && a && (finger ? knopf(a) : D.gas && (z === 'W' || z === 'S'))) rein(finger ? knopf(a) : z === 'W' ? 'RT' : 'LT'); else { R.add(WEG[z]); rest = 1; } } if (rest && platz < 0) { platz = aus.length; aus.push(''); } return; }
    if (/^[A-Z](?: [A-Z])+$/.test(x)) return x.split(' ').forEach(teil); if (x === 'Maus') return rein(D.klick ? finger ? knopf('fire') : padName(ctx.input, 'fire', lageVon(spec)) : finger ? 'Finger' : ''); if (x === 'Stick') return finger ? 0 : rein('Stick');
    const a = x === 'E' && dreh ? 'yawR' : TASTE[x]; rein(a ? knopf(a) : x);
  };
  for (const x of s.split(/\s*(?:\/|·|,|\boder\b|\+)\s*/)) teil(x.trim()); if (platz >= 0) aus[platz] = stick(R); return [...new Set(aus.filter(Boolean))].filter((x, i, l) => !(x.startsWith('Stick ') && l.includes('Stick'))).join(s.includes('+') ? ' + ' : ' / ') || null;
}
/** Tastennamen mitten im Satz: „Zielen (Shift: ganz fein)" */
function satz(s, spec, ctx, g) {
  if (SPIELE[spec.id]?.roh) return s; if (g === 'tast') return tastatur(s, ctx.input); for (const [alt, neu] of SPIELE[spec.id]?.satz ?? []) s = s.replace(alt, neu[g]); const L = (a) => padName(ctx.input, a, lageVon(spec)), F = (a) => { const b = (knoepfe(spec) ?? []).find(([x]) => x === a); return b && `„${b[1].replace(/-(?=\p{Ll})/gu, '')}“`; };
  s = s.replace(/ \([^)]*(?:Pfeiltasten|Maus|[Aa]nklicken)[^)]*\)| Oder (?:mit der )?Maus [^.]*(?=\.|$)/g, '').replace(/^Anklicken: (\p{L})/u, (_, b) => b.toUpperCase()); return s.replace(/(?<!\p{L})Q und E(?!\p{L})/u, (m) => g === 'pad' ? `${L('yawL')} und ${L('yawR')}` : m).replace(/(?<!\p{L})A(?: und |, | \/ )D(?!\p{L})/u, 'Stick ←→').replace(/Leertaste|Shift/g, (m) => (g === 'pad' ? L : F)(TASTE[m]) ?? m);
}
// Hinweise der Fahrzeuge und Aufträge nennen Tasten im Satz („W Gas, S Bremse, Leertaste querstellen"). Übersetzt wird nur, was mindestens zwei Tasten nennt und wenn das Gerät oder die Belegung es verlangt.
const IMSATZ = { W: 'fwd', S: 'back', A: 'left', D: 'right', Leertaste: 'jump', Shift: 'sprint', Alt: 'walk', Q: 'yawL', E: 'talk', F: 'use', X: 'fire', H: 'horn', L: 'lights', C: 'camera', R: 'radio', B: 'schwalbe', T: 'job', M: 'map' };
const WO = /(?<![\p{L}\d-])(Leertaste|Shift|Alt|[A-FHLMQ-TWX])(?![\p{L}\d-]|\s?\d)/gu;
/** Einzelne Tasten, die auch ohne zweite im Satz sicher gemeint sind: „Steig auf (F).", „Shift: rennen.", „Laufen: WASD. Umsehen: Maus." */
const VORN = /(?<=^|[.!?:] )([B-FHLMQRSTWX])(?= \p{Ll})/gu; // ein Buchstabe am Satzanfang: „F zum Absteigen"
/** Kleiner Controller: A, B, X, L und R im Satz sind schon seine Knöpfe (aus input.label), wenn keine Taste danebensteht, die es nur auf der Tastatur gibt */
const schon = (ctx, s) => ctx.input.klein && !ctx.touch?.on && !/(?<![\p{L}\d-])(?:Leertaste|Shift|Alt|WASD|[CDEFHMQSTW])(?![\p{L}\d-]|\s?\d)/u.test(s);
export const einzeln = (ctx, s) => kleinWorte(ctx, einzelnRoh(ctx, s));
function einzelnRoh(ctx, s) {
  if (schon(ctx, s)) return s;
  if (!/[([][A-Z][)\]]|Shift|Leertaste|WASD/.test(s) && s.search(VORN) < 0 || !anders(ctx)) return s; const I = ctx.input, finger = !!ctx.touch?.on, pad = !finger && I.lastDevice === 'gamepad', L = (a) => t(I.label(a));
  if (finger || pad) s = s.replace(/(?<!\p{L})WASD(?!\p{L})/gu, pad ? 'linker Stick' : seiten('links wischen')).replace(/Umsehen: Maus(?!\p{L})/gu, pad ? 'Umsehen: rechter Stick' : seiten('Umsehen: rechts wischen')); else s = s.replace(/(?<!\p{L})WASD(?!\p{L})/gu, ['fwd', 'left', 'back', 'right'].map(L).join(' '));
  return s.replace(/([([])([A-Z])([)\]])/g, (m, a, k, z) => IMSATZ[k] ? a + L(IMSATZ[k]) + z : m).replace(VORN, (k) => L(IMSATZ[k])).replace(/(?<!\p{L})(Shift|Leertaste)(?!\p{L})/gu, (m) => L(IMSATZ[m]));
}
/** Satz mit Tastennamen fürs benutzte Gerät. kurz: am Bildschirm null (die Knöpfe sind dort beschriftet) */
export const tastenText = (ctx, s, kurz = false) => kleinWorte(ctx, tastenTextRoh(ctx, s, kurz));
function tastenTextRoh(ctx, s, kurz) {
  if (schon(ctx, s)) return s;
  const T = s.match(WO); if (!T || new Set(T).size < 2) return einzeln(ctx, s); const I = ctx.input, finger = !!ctx.touch?.on, pad = !finger && I.lastDevice === 'gamepad'; if (finger && kurz) return null;
  if (!finger && !pad && !Object.values(IMSATZ).some((a) => I.bind[a].k[0] !== ACTIONS[a].k[0])) return s; const L = (a) => t(I.label(a));
  if (finger || pad) s = s.replace(/(?<!\p{L})([Mm]it) A und D(?!\p{L})/gu, '$1 dem Stick').replace(/(?<!\p{L})A(?:\/| und | oder )D(?!\p{L})/gu, 'Stick ←→');
  return s.replace(/(?<!\p{L})Q(\/| und )E(?!\p{L})/gu, (_, z) => L('yawL') + z + L('yawR')).replace(WO, (m) => L(IMSATZ[m]));
}
/** ist etwas anderes als die Tastatur in Grundbelegung in Benutzung? */
export const anders = (ctx) => !!ctx.touch?.on || ctx.input.lastDevice === 'gamepad' || Object.values(IMSATZ).some((a) => ctx.input.bind[a].k[0] !== ACTIONS[a].k[0]);
/** Paare und Satzanfänge, die am Gamepad falsch wären („Jetzt A oder D!“: A ist dort ein Knopf) */
const PAAR = /(?<!\p{L})(?:A(?:\/| und | oder )D|Q(?:\/| und )E)(?!\p{L})|^[WS]: \p{Ll}/u;
const HALT = /(?<!\p{L})[WASDQEF](?: oder [WASDQEF])? (?:halten|drücken|beim|hoch|runter)|\([WASDQEF]\)/u;
/** Text aus der Anzeige eines Minispiels fürs benutzte Gerät. kappe: der Text steht allein auf einer Tastenkappe, 'links': Kappe A, gleich daneben D */
export const spielText = (ctx, spec, s, kappe = false) => kleinWorte(ctx, spielTextRoh(ctx, spec, s, kappe));
function spielTextRoh(ctx, spec, s, kappe) {
  const roh = s.trim(), I = ctx.input, D = SPIELE[spec.id] ?? {}, pad = I.lastDevice === 'gamepad' && !ctx.touch?.on; if (kappe ? !(roh in IMSATZ) : !/Leertaste|(?<!\p{L})Shift(?!\p{L})/u.test(s) && !HALT.test(s) && !(pad && PAAR.test(s))) return s;
  const wort = (m) => { const a = IMSATZ[m]; if (pad) return D.gas && (a === 'fwd' || a === 'back') ? a === 'fwd' ? 'RT' : 'LT' : D.hub && (a === 'jump' || a === 'sprint') ? a === 'jump' ? 'RT' : 'LT' : t(I.label(a)); if (!ctx.touch?.on) return t(I.label(a)); const b = (knoepfe(spec) ?? []).find(([x]) => x === a || x === 'gas' && a === 'fwd' || x === 'rueck' && a === 'back'), n = b?.[1].replace(/-(?=\p{Ll})/gu, ''); return n ? kappe ? n : `„${n}“` : a in GEHTNAME ? GEHTNAME[a] : m === 'Leertaste' ? 'Finger' : m; };
  if (pad && kappe === 'links') return 'Stick ←'; if (pad) s = s.replace(/(?<!\p{L})A(?:\/| und | oder )D(?!\p{L})/gu, 'Stick ←→').replace(/(?<!\p{L})Q(\/| und )E(?!\p{L})/gu, 'LB$1RB'); return s.replace(WO, (m) => pad && /^[ABX]$/.test(m) ? m : wort(m)); // A, B und X sind am Gamepad schon Knöpfe
}
const GEHTNAME = { fwd: 'Stick ↑', back: 'Stick ↓', left: 'Stick ←', right: 'Stick →' };
const ISTTASTE = /(?<![\p{L}\d])(Leertaste|Shift|Enter|Maus|Mausrad|Klick|Linke Maustaste|Rechte Maustaste|WASD|[A-Z]|[←→↑↓])(?![\p{L}\d])/u;
export function anleitung(ctx, spec) {
  const g = ctx.touch?.on ? 'finger' : ctx.input.lastDevice === 'gamepad' ? 'pad' : 'tast', D = SPIELE[spec.id] ?? {}, aus = [], klein = g === 'pad' && ctx.input.klein;
  for (const h of spec.how ?? []) { const k = t(h.keys), fest = D[g]?.[k]; if (klein && D.klein?.[k] !== undefined ? D.klein[k] === null : fest === null) continue; const n = (klein && D.klein?.[k] !== undefined ? D.klein[k] : g === 'pad' && fest ? kleinWorte(ctx, fest, lageVon(spec), true) : fest) ?? (!ISTTASTE.test(k) ? k : g === 'tast' ? tastatur(k, ctx.input, D.roh) : kleinWorte(ctx, andere(k, spec, ctx, g === 'finger'), lageVon(spec))); if (!n) continue; let s = kleinWorte(ctx, satz(t(h), spec, ctx, g), lageVon(spec)); if (s.startsWith(n + ': ')) s = s.slice(n.length + 2).replace(/^\p{Ll}/u, (b) => b.toUpperCase()); /* „Düse“ steht schon auf der Kappe */ aus.push({ k: n, s }); }
  if (klein) for (const [k, s] of D.kleinDazu ?? []) aus.push({ k, s }); return aus;
}
