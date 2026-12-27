// Kleiner Controller ohne Sticks (8BitDo Zero 2 und Verwandte): erkennen, rohe Knöpfe lesen, je nach Lage in ein gedachtes Standard-Gamepad übersetzen.
// Alles, was sonst input.gamepad liest, merkt davon nichts: Es bekommt 17 Knöpfe und 4 Achsen wie von einem großen. Reine Rechnung ohne DOM (außer lageVon), prüfbar in Node: .shots/pad/pruefe.mjs
// Namen: A rechts, B unten, X oben, Y links, L, R, Select, Start, dazu das Steuerkreuz hoch, runter, links, rechts.
// Roheingabe als Text: 'k3' Knopf 3 · 'a0-' Achse 0 nach links/oben · 'h9:4' Kreuz auf Achse 9, Stellung 0 (hoch) im Uhrzeigersinn bis 7
// Lage: { lage: 'fuss'|'pistole'|'rad'|'steuer'|'menue'|'spiel'|'fahrspiel', spiel?: Kennung, w?: was gerade geht (siehe lageVon) }
export const KREUZ = ['hoch', 'runter', 'links', 'rechts'], NAMEN = ['A', 'B', 'X', 'Y', 'L', 'R', 'Select', 'Start', ...KREUZ];
const PFEIL = { hoch: '↑', runter: '↓', links: '←', rechts: '→' }, TAT = { hoch: 'fwd', runter: 'back', links: 'left', rechts: 'right' }, KOMBI = { hoch: 12, runter: 13, links: 14, rechts: 11 };

// --- Erkennen -------------------------------------------------------------------------------------------------------------------
/** 'standard': nach Lage, B unten = 0 */
const STD = { A: ['k1'], B: ['k0'], X: ['k3'], Y: ['k2'], L: ['k4', 'k6'], R: ['k5', 'k7'], Select: ['k8'], Start: ['k9'], hoch: ['a1-', 'k12'], runter: ['a1+', 'k13'], links: ['a0-', 'k14'], rechts: ['a0+', 'k15'] };
/** 8BitDo ohne mapping (2dc8:3230 und 9018 an Mac und Windows) */
const ROH = { A: ['k1'], B: ['k0'], X: ['k4'], Y: ['k3'], L: ['k6'], R: ['k7'], Select: ['k10'], Start: ['k11'], hoch: ['a1-', 'h9:0'], rechts: ['a0+', 'h9:2'], runter: ['a1+', 'h9:4'], links: ['a0-', 'h9:6'] };
/** einfache Nachbauten mit höchstens zehn Knöpfen */
const ALT = { ...ROH, A: ['k1'], B: ['k2'], X: ['k0'], Y: ['k3'], L: ['k4'], R: ['k5'], Select: ['k8'], Start: ['k9'] };
export const kennung = (id = '') => { const m = /Vendor:\s*(\w{4})\s*Product:\s*(\w{4})/i.exec(id) ?? /^(\w{4})-(\w{4})-/.exec(id); return m ? `${m[1]}:${m[2]}`.toLowerCase() : ''; };
/** sicher ein 8BitDo Zero 2, der sich auch so nennt: hat nie Sticks, seine Knöpfe sind bekannt */
export const bekannt = (id) => /^2dc8:(3230|9018)$/.test(kennung(id)) || /8bitdo zero/i.test(id);
export const grund = (pad) => (pad.mapping ? pad.mapping === 'standard' : /STANDARD GAMEPAD/i.test(pad.id ?? '')) ? STD : !bekannt(pad.id) && pad.buttons && pad.buttons.length <= 10 ? ALT : ROH;
/** Zeigt dieses Bild, dass es ein großes Gamepad ist? Sticks liegen nie genau in der Mitte und kommen an Zwischenwerten vorbei, ein Steuerkreuz kennt nur -1, 0 und 1 (die Mitte kann bei 8 Bit .0039 heißen) */
export function gross(pad) {
  const z = (v) => Math.abs(v) > .0045 && Math.abs(v) < .97, std = pad.mapping === 'standard'; for (let i = 0; i < Math.min(pad.axes.length, std ? 4 : 6); i++) if (z(pad.axes[i])) return true;
  if (std && (Math.abs(pad.axes[2] ?? 0) > .5 || Math.abs(pad.axes[3] ?? 0) > .5 || pad.buttons[10]?.pressed || pad.buttons[11]?.pressed)) return true; return pad.buttons.some((b) => b.value > .02 && b.value < .97);
}

// --- Rohes lesen ---------------------------------------------------------------------------------------------------------------
/** Stellung 0..7 eines Kreuzes auf einer Achse, sonst null (losgelassen liegt der Wert über 1, vor der ersten Meldung auf 0) */
const stellung = (v) => { if (v == null || Math.abs(v) > 1.02) return null; const p = Math.round((v + 1) * 3.5); return Math.abs(v + 1 - p / 3.5) < .05 ? p : null; };
function aktiv(pad, r) {
  if (r[0] === 'k') { const b = pad.buttons[+r.slice(1)]; return !!b && (b.pressed || b.value > .5); } if (r[0] === 'a') { const v = pad.axes[+r.slice(1, -1)] ?? 0; return Math.abs(v) <= 1.02 && (r.at(-1) === '-' ? v < -.6 : v > .6); }
  const [i, p] = r.slice(1).split(':').map(Number), s = stellung(pad.axes[i]); return s != null && [0, 1, 7].includes((s - p + 8) % 8);
}
/** Menge der gedrückten Namen */
export function lese(pad, bel) { const s = new Set(); for (const n of NAMEN) if (bel[n]?.some((r) => aktiv(pad, r))) s.add(n); if (s.has('links') && s.has('rechts')) { s.delete('links'); s.delete('rechts'); } if (s.has('hoch') && s.has('runter')) { s.delete('hoch'); s.delete('runter'); } return s; }
/** alles, was gerade gedrückt ist, als Roheingaben (zum Anlernen). ruhe: Achsen im Ruhezustand */
export function rohliste(pad, ruhe = []) {
  const l = []; pad.buttons.forEach((b, i) => { if (b.pressed || b.value > .5) l.push('k' + i); });
  pad.axes.forEach((v, i) => { if (pad.mapping !== 'standard' && (i === 9 || Math.abs(ruhe[i] ?? 0) > 1.02)) { const s = stellung(v); if (s != null && s % 2 === 0) l.push(`h${i}:${s}`); } else if (Math.abs(v) > .6 && Math.abs(v) <= 1.02 && Math.abs(v - (ruhe[i] ?? 0)) > .5) l.push(`a${i}${v < 0 ? '-' : '+'}`); }); return l;
}

// --- Belegung je Lage -----------------------------------------------------------------------------------------------------------
// Wert: Nummer des Standardknopfs, Name einer Aktion oder Liste davon; Funktion (w) für das, was vom Angebot abhängt. Nummern siehe ACTIONS in input.js.
//   '#y' tippen/halten (Hupe, Tritt; halten: Pistole ziehen, zu Fuß auch wegstecken; mit Pistole im Sattel Schuss und Dauerfeuer) · Select + Y zieht und steckt weg, überall · '#kl' '#kr' Kamera drehen · '#ziel' solange gedrückt, bewegt das Kreuz den Blick · '#geh' solange gedrückt, bewegt es die Figur
//   kreuz: 'ziel' = Kreuz bewegt immer den Blick, 'knopf' = Kreuz sind die Knöpfe 12 bis 15 · beides: Kreuzrichtungen mit eigenem Knopf zählen auch als Richtung · nurX: hoch und runter tun nichts · tat: Richtungen zusätzlich als Aktionen (wie Tasten) · kombi: Select + Kreuz, 1 = wie KOMBI, sonst eigene Knöpfe je Richtung · fest: Aufschrift, wenn gerade nichts angeboten wird
const FUSS = {
  A: (w) => w?.redet ? 0 : w?.nutz ? 3 : w?.red ? 2 : 0, X: (w) => w?.auto ? 3 : w?.nutz ? w.red ? 2 : 3 : 15, B: 10, Y: '#y', L: '#kl', R: '#kr', Select: 8, Start: 9, tat: KREUZ, kombi: 1, fest: { 0: 'A', 2: 'A', 3: 'X', 15: 'X' },
};
const TAFEL = {
  fuss: FUSS, pistole: { ...FUSS, B: (w) => w?.rohr ? 'zoomNah' : 10 /* im Fernrohr rennt keiner */, L: [6, '#ziel'], R: 7 }, steuer: { A: 7, B: 6, R: 0, L: 10, X: 3, Y: '#y', runter: (w) => w?.rad ? 4 : null /* Vorderrad hoch, nur ohne Lenken */, Select: 8, Start: 9, nurX: (w) => !w?.hoch, tat: ['links', 'rechts'], kombi: 1, fest: { 2: 'Y', 1: 'Y' } },
  menue: { A: 0, B: 1, X: 2, Y: 3, L: 4, R: 5, Select: 8, Start: 9, tat: KREUZ /* die Geschichte fragt links, rechts, hoch auch ab, wenn die Figur feststeht */ },
  rad: { A: 'radOk', B: 'radWeg', L: 'radLinks', R: 'radRechts', hoch: 'radHoch', runter: 'radRunter', links: 'radLinks', rechts: 'radRechts', tat: [], fest: { 14: 'Select + ←', 8: 'Select', 9: 'Start' } }, // Waffenrad (player/waffen-rad.js)
  spiel: { A: 0, B: 10, X: 3, Y: 7, L: 4, R: 5, Select: 8, Start: 9, tat: KREUZ }, fahrspiel: { A: 7, B: 6, R: 0, L: 10, X: 3, Y: 1, Select: 11, Start: 9, tat: ['links', 'rechts'] },
};
/** Fahrspiele: Gas auf A, Bremse auf B */
const GAS = new Set(['ausfahrt', 'bootsrennen', 'luftrennen', 'simsontrial', 'strassenrennen', 'stunt', 'wichteltour']);
/** was je Spiel anders liegt als in 'spiel' und 'fahrspiel' */
const SPIEL = {
  karte: { L: 6, R: 7, kombi: { hoch: 12, runter: 13, links: 4, rechts: 5 } }, /* Stadtplan: L und R zoomen, Select + ←→ springt von Ort zu Ort, Select + ↑↓ geht in die Zeichenliste */ foto: { A: 'enter', B: 1, X: 'jump', Y: 10, L: '#ziel', R: null }, zug: { kreuz: 'ziel', kombi: 1 }, /* Sitzplatz am Fenster */ riesenrad: { A: 3, B: 11, kreuz: 'ziel', kombi: 1 }, /* Gondel: umsehen, A aussteigen, B Ich-Ansicht */
  angeln: { X: 2, Y: 11, B: 6 }, apfelernte: { X: 2, Y: 2 }, armbrust: { L: 6, R: 7 }, ballon: { Y: 2, L: 11, R: 1 }, biber: { L: '#kl', R: '#kr' }, boule: { X: 2 }, broetchen: { X: 2, Y: 2 },
  draisine: { L: 6, R: 7, B: 'back', X: 2 }, druckerei: { X: 2, Y: 4 }, feuerwehr: { A: [7, '#ziel'], Y: 2, R: [6, '#ziel'], L: '#ziel', Select: 11 } /* wer spritzt, steht und zielt */, glocken: { B: 1, X: 2, Y: 3, kreuz: 'knopf', tat: [] }, hafenkran: { Y: 11, B: 11 }, helikopter: { A: 3, L: 6, R: 7, Y: 4, X: 5, B: null },
  kaercher: { kreuz: 'ziel', L: '#geh', Y: 5, B: 4 }, laternen: { L: '#kl', R: '#kr' }, minigolf: { X: 2, Y: 11, L: 6, R: 11 }, paketbote: { A: 'fwd', B: 'back', X: 0, L: 10, R: 7, Select: 6 }, parkplatz: { A: [0, 10], B: 1, X: 2, Y: 3, Select: 11 }, rasen: { A: ['fwd', 'enter'], B: 'back', L: 10, R: 0 },
  sandsaecke: { X: 2 }, schwan: { A: 'fwd', B: 'back', X: null, L: 10, R: 0, Y: 0 }, seifenkiste: { B: 'back' }, skat: { X: 2, Y: 1 }, steine: { X: 2, Y: 0 }, tennis: { X: 2, Y: 3 }, tischtennis: { X: 2, Y: 3 }, wikingerschach: { L: '#kl', R: '#kr' }, zugdach: { X: 'back', Y: 'back' },
  bootsrennen: { X: 14 }, luftrennen: { L: 4, R: 5, X: 11, Y: 11 }, strassenrennen: { A: [7, 'enter'], L: [10, 2], runter: 4, beides: 1 }, stunt: { A: [7, 'enter'] }, wichteltour: { Y: 2, nurX: () => true }, ausfahrt: { nurX: () => true },
};
const fertig = new Map();
export function tafel(L) { if (!L?.spiel) return TAFEL[L?.lage] ?? TAFEL.menue; const k = L.lage + L.spiel; if (!fertig.has(k)) fertig.set(k, { ...TAFEL[L.lage], ...SPIEL[L.spiel] }); return fertig.get(k); }
/** Knopf für Select + Richtung n */
const kombi = (T, n) => (T.kombi === 1 ? KOMBI : T.kombi)?.[n];
/** Ziele eines Knopfs in dieser Lage als Liste */
const ziele = (T, n, w) => { let z = T[n]; if (typeof z === 'function') z = z(w); return z == null ? [] : [z].flat(); };
/** Y angetippt: treten, hupen oder reden, schießen */
const tipp = (L) => { const w = L.w; return L.lage !== 'steuer' ? [7] : w?.an ? [2] : w?.red ? [2] : w?.hoch ? [1, 2] : [1]; };

// --- Aufschriften --------------------------------------------------------------------------------------------------------------
const FOLGE = ['A', 'B', 'X', 'R', 'L', 'Y', 'Select', 'Start'];
/** Welcher Knopf löst gerade den Standardknopf i aus? null = keiner */
export function aufschrift(i, L) {
  const T = tafel(L), w = L.w; for (const n of FOLGE) { const z = ziele(T, n, w); if (z.includes(i) || z.includes('#y') && tipp(L).includes(i)) return n; }
  for (const n of KREUZ) { if (ziele(T, n, w).includes(i)) return 'Steuerkreuz ' + PFEIL[n]; if (kombi(T, n) === i) return 'Select + ' + PFEIL[n]; if (!T.kombi && (T.kreuz === 'knopf' || L.lage === 'menue') && 12 + KREUZ.indexOf(n) === i) return 'Steuerkreuz ' + PFEIL[n]; } return T.fest?.[i] ?? null;
}
/** Aufschrift für Aktionen, die keinen Standardknopf haben: Richtungen, Gas, Bremse, Pistole ziehen; null = nichts Eigenes */
export function tatAufschrift(a, L) {
  const T = tafel(L), w = L.w; for (const n of FOLGE) if (ziele(T, n, w).includes(a)) return n; if (a === 'waffe') return FOLGE.some((n) => T[n] === '#y') ? L.lage === 'steuer' && w?.an ? 'Select + Y' : 'Y halten' : null;
  if ((a === 'fwd' || a === 'back') && (L.lage === 'steuer' || L.lage === 'fahrspiel')) return aufschrift(a === 'fwd' ? 7 : 6, L); const n = KREUZ.find((k) => TAT[k] === a); return n ? 'Steuerkreuz ' + PFEIL[n] : null;
}

// --- Übersetzen ----------------------------------------------------------------------------------------------------------------
const TIPP = 380 /* ms: so lange Y halten zieht die Pistole, steckt sie weg */, KURZ = 220 /* kürzer gedrückt ist es ein Schuss, dazwischen gar nichts */, SCHUSS = 130, NACH = 320;
export class KleinPad {
  constructor() { this.an = new Map(); this.puls = []; this.key = ''; this.dreh = this.blick = 0; this.leise = false; }
  /** alles loslassen (getrennt, angelernt). warten: Was noch gedrückt ist, zählt erst nach dem Loslassen wieder */
  leer(warten) { this.an.clear(); this.puls.length = 0; this.leise = !!warten; }
  /** roh: Menge der Namen, L: Lage, t: ms, dt: s. -> { buttons, axes, tat: Set von Aktionen, still: Set von Knöpfen, deren Loslassen nicht als Antippen zählt } */
  bild(roh, L, t, dt) {
    const T = tafel(L), w = L.w, key = L.lage + (L.spiel ?? ''), tat = new Set(), still = new Set(), b = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })), axes = [0, 0, 0, 0], drueck = (z) => { for (const i of z) if (typeof i === 'number') { b[i].pressed = b[i].touched = true; b[i].value = 1; } else if (i[0] !== '#') tat.add(i); };
    if (this.leise) { if (roh.size) roh = new Set(); else this.leise = false; }
    // Andere Lage: Was dort etwas anderes hieße, schweigt bis zum Loslassen (Gas halten blättert keinen Text weiter). Richtungen laufen durch, nur nicht in ein Menü hinein
    if (key !== this.key) { const menue = L.lage === 'menue' || this.key.startsWith('menue'); this.key = key; this.puls.length = 0; for (const [n, k] of this.an) if (KREUZ.includes(n)) { if (L.lage === 'menue' || k.z) k.stumm = true; } else if (menue || k.y || String(ziele(T, n, w)) !== String(k.z)) { k.stumm = true; for (const i of k.z ?? []) still.add(i); /* Gas und Bremse, die man beim Losfahren schon hält, greifen gleich danach (Film zu Ende, Pause weg) */ if (L.lage === 'steuer' && (n === 'A' || n === 'B')) k.nach = t + NACH; } }
    for (const n of roh) if (!this.an.has(n)) { const k = { t }, S = this.an.get('Select'), dazu = !!T.kombi && !!S && (!S.stumm || !!S.kombi), nimm = () => { S.stumm = S.kombi = true; still.add(8); }; this.an.set(n, k); // Was ein Knopf bedeutet, steht beim Drücken fest
      if (KREUZ.includes(n)) { if (dazu) { k.z = [kombi(T, n)]; nimm(); } else if (T[n] != null) { const z = ziele(T, n, w); if (z.length) k.z = z; } continue; }
      k.z = ziele(T, n, w); if (k.z.includes('#y')) { if (dazu && (w?.an || w?.darf)) { k.z = ['waffe']; nimm(); continue; } k.tipp = tipp(L); k.y = w?.an ? L.lage === 'steuer' ? 'gleich' : 'weg' /* zu Fuß schießt R sofort, Y erst beim Loslassen: Wer hält, will wegstecken */ : w?.darf ? 'warte' : 'gleich'; } }
    for (const [n, k] of this.an) { if (!roh.has(n)) { if ((k.y === 'warte' || k.y === 'weg' && t - k.t < KURZ) && !k.stumm) this.puls.push({ z: k.tipp, bis: t + (k.y === 'weg' ? SCHUSS : 110) }); this.an.delete(n); continue; } if (k.stumm && k.nach && t >= k.nach && L.lage === 'steuer') { k.stumm = false; k.z = ziele(T, n, w); } if (k.stumm) continue; if (k.y === 'gleich') drueck(k.tipp); else if (k.y === 'waffe' || k.y && t - k.t >= TIPP) { k.y = 'waffe'; tat.add('waffe'); } else if (k.z && !(n === 'runter' && L.lage === 'steuer' && (roh.has('links') || roh.has('rechts')))) drueck(k.z); }
    this.puls = this.puls.filter((p) => { drueck(p.z); return t < p.bis; });
    if (L.lage === 'rad' && roh.has('Select')) tat.add('waffenwahl'); // das Waffenrad bleibt offen, solange Select gedrückt ist
    // Steuerkreuz
    const geht = (n) => { const k = this.an.get(n); return !!k && !k.stumm && (!k.z || !!T.beides); }, hat = (z) => { for (const k of this.an.values()) if (!k.stumm && k.z?.includes(z)) return true; return false; }, x = (geht('rechts') ? 1 : 0) - (geht('links') ? 1 : 0), y = (geht('runter') ? 1 : 0) - (geht('hoch') ? 1 : 0), zielt = T.kreuz === 'ziel' ? !hat('#geh') : hat('#ziel');
    this.blick = zielt && (x || y) ? Math.min(1, this.blick + dt / .8) : 0; const kd = (hat('#kr') ? 1 : 0) - (hat('#kl') ? 1 : 0); this.dreh = kd ? Math.min(1, this.dreh + dt / .4) : 0;
    if (zielt) { const v = (.24 + .6 * this.blick * this.blick) * (x && y ? .75 : 1); axes[2] = x * v; axes[3] = y * v * .75; } // tippen: fein, halten: schneller
    else if (T.kreuz === 'knopf') for (const n of KREUZ) { if (geht(n)) drueck([12 + KREUZ.indexOf(n)]); } else { axes[0] = x; axes[1] = T.nurX?.(w) ? 0 : y; for (const n of T.tat ?? []) if (geht(n)) tat.add(TAT[n]); }
    if (kd) axes[2] = kd * (.28 + .5 * this.dreh); return { buttons: b, axes, tat, still };
  }
}

// --- Lage aus dem Spiel ablesen ------------------------------------------------------------------------------------------------
const MENUE = { lage: 'menue' };
/** w: nutz (etwas auf F), red (etwas auf E), auto (Fahrzeug in Reichweite), redet (Geschichte spricht), an (Pistole in der Hand), rohr (Blick durchs Zielfernrohr), darf (Pistole erlaubt), hoch (Luftfahrzeug: hoch und runter zählen), ueber (unten steht eine Abkürzung), rad (Zweirad: Kreuz runter hebt das Vorderrad) */
export function lageVon(ctx) {
  const { player: p, ui, minigames, cam, waffe, interact } = ctx, g = minigames?.active, H = document.documentElement.classList; if (ctx.map?.isOpen) return { lage: 'menue', spiel: 'karte' }; if (!p || !ctx.playing || ctx.paused || ctx.menu?.open || ui?.isOpen?.()) return MENUE;
  if (waffe?.rad?.offen) return { lage: 'rad' }; if (g) return { lage: GAS.has(g.spec?.id) ? 'fahrspiel' : 'spiel', spiel: g.spec?.id }; if (cam?.photo) return { lage: 'spiel', spiel: 'foto' }; if (p.locked && p.locks?.size === 1) for (const z of ['fernrohr', 'zug', 'riesenrad']) if (p.locks.has(z)) return { lage: 'spiel', spiel: z }; /* Figur steht fest, aber man schaut sich um */ if (p.locked || ui?.imFilm?.() || H.contains('st-kino')) return MENUE;
  const da = ui?.aufforderungen?.() ?? [], v = p.mode === 'vehicle' ? p.vehicle : null, w = { an: !!waffe?.an, rohr: !!waffe?.rohr, get darf() { return !!waffe?.darf?.(); }, red: da.some((h) => h.key === 'talk'), ueber: !!ctx.menu?.kursLaeuft || da.some((h) => h.key === 'skip'), redet: H.contains('st-redet') }; if (v || p.mode === 'vehicle') { w.rad = v?.kind === 'moto' || v?.kind === 'bike'; w.hoch = v?.kind === 'plane' || v?.kind === 'heli' || v?.type === 'draisine'; return { lage: 'steuer', w }; }
  w.red ||= !!interact?.cur?.talk; w.nutz = !!interact?.cur?.use || da.some((h) => h.key === 'use' && h.id !== 'leiste' && h.id !== 'player:use'); w.auto = p.mode === 'chute' || p.mode === 'fall' || !!p.angebot?.(); return { lage: w.an ? 'pistole' : 'fuss', w };
}
/** ändert sich, sobald ein Knopf anders heißt: Dann zeichnen sich die Hinweise neu */
export const zeichen = (L) => L.lage + (L.spiel ?? '') + (L.w ? [ziele(tafel(L), 'A', L.w), ziele(tafel(L), 'X', L.w), ziele(tafel(L), 'B', L.w), tipp(L)].join('|') : '');
