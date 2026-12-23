// Winterkleidung: zieht jeder Figur aus people-look.js Mantel, Schal, Mütze und Handschuhe an, solange die Winteredition läuft (oder make({ winter: true })).
// Alltagsleute werden ganz umgezogen, Berufe und Kostüme behalten ihr Gewand und bekommen nur Schal und Handschuhe. Wer drinnen oder im Wasser arbeitet, bleibt, wie er ist.
const WOLLE = ['#a8322c', '#c9572e', '#d9a23a', '#3f7a5a', '#2f6a78', '#355d92', '#6a4f86', '#b3627a', '#e6dfcf', '#8c8f94', '#4a4038', '#7b2f3c'];
const JACKE = ['#8e2f2b', '#2f4a72', '#3b4047', '#24303f', '#5d6a48', '#b98a3a', '#5a3f58', '#2f5a56', '#8a7a62', '#1f2226', '#a34f2e', '#74808c'], MANTEL = ['#3a3d45', '#6b5442', '#a98a62', '#4b2f35', '#2b3440', '#5b5f58', '#8c7f6e', '#6e2c30'], HOSE = ['#2c3546', '#3a4a63', '#33312f', '#26282c', '#4a4038', '#46505c'], STIEFEL = ['#4a3222', '#2b2a2c', '#6b4a33', '#1d1c1e', '#7a5a3e'];
const KOSTUEM = ['luther', 'melanchthon', 'cranach', 'katharina', 'magd', 'bauer', 'moench', 'stadtknecht', 'ritter'], DIENST = ['polizei', 'feuerwehr', 'arbeiter', 'warnweste', 'sanitaeter', 'schaffner', 'kapitaen', 'pilot', 'musiker'], BLEIBT = ['koch', 'baecker', 'kellner', 'taucher', 'braut', 'ruderer'];

/** L: Aussehen, D: Körper, fit: Kleidung, r: Zufall, i: { female, kid, old, main } */
export function winterlich(L, D, fit, r, { female, kid, old, main }) {
  if (BLEIBT.includes(fit)) return; const P = (l) => l[r() * l.length | 0], ch = (p) => r() < p, weg = (...k) => { L.items = L.items.filter((i) => !k.includes(i.k)); }, schal = (c, e = {}) => { weg('schal', 'tuch'); L.items.push({ k: 'schal', c, dick: 1, ...e }); };
  L.blush = Math.max(L.blush, 1.05); L.nasenrot = ch(.45) ? .5 + r() * .5 : .25; if (L.glasses === 'sun') L.glasses = null; const w1 = P(WOLLE); let w2 = P(WOLLE); if (w2 === w1) w2 = '#ece6d8';
  // die Spielfigur: dieselbe Jacke, dazu Käthes Strickzeug
  if (fit === 'held') { schal('#a8322c', { c2: '#ece6d8' }); L.gloves = '#2a2b30'; L.feet = { k: 'boot', c: '#4a3222', h: .2, sole: '#d9d2c2' }; L.hat ??= { k: 'muetze', c: '#2f4a72', c2: '#ece6d8', pom: '#ece6d8' }; return; }
  if (KOSTUEM.includes(fit)) { L.gloves ??= P(['#4a3a2c', '#6b5a48', '#3a3430']); if (fit !== 'katharina') schal(P(['#6d5a48', '#8a7a62', '#5a4038', '#4f5a4c']), { kurz: ch(.5) }); return; }
  if (DIENST.includes(fit)) { L.gloves ??= '#1f2024'; if (fit === 'polizei' || fit === 'schaffner' || fit === 'kapitaen' || fit === 'musiker') schal(fit === 'schaffner' ? '#b3272d' : P(['#2a3550', '#8c8f94', '#7b2f3c']), { kurz: fit === 'polizei' }); if ((fit === 'arbeiter' || fit === 'warnweste') && (!L.hat || ch(.5))) L.hat = { k: 'muetze', c: P(WOLLE), c2: ch(.4) ? w2 : undefined }; return; }
  // Alltag: warm einpacken
  const rock = female && !kid && !old && ch(.24), c = main ?? P(JACKE); weg('kamera'); L.legs = rock ? { k: 'skirt', c: P(MANTEL), len: .56, flare: .06, tights: P(['#26262b', '#3a3034', '#4a3f44']) } : { k: 'pants', c: P(HOSE), fit: kid ? .009 : .004 }; L.feet = { k: 'boot', c: P(STIEFEL), h: kid ? .24 : .18 + r() * .14, trim: ch(.35) ? '#e6dfd0' : undefined, wide: kid ? 1.25 : 1.12 };
  if (kid) { const u = P(['#d8503e', '#3a77b5', '#e0a93a', '#4f9c6a', '#b85a94', '#6a55a8']); L.top = { k: 'zip', c: main ?? u, sleeve: 'long', fit: .032, hem: .82, hood: true, stepp: 1, zip: '#f1eee5', collar3: ch(.5) ? '#efe9dc' : undefined, fur: 1 }; if (ch(.5)) L.legs = { k: 'pants', c: ch(.5) ? u : P(HOSE), fit: .014 }; }
  else if (fit === 'sport') { L.top = { k: 'zip', c: main ?? P(['#d8503e', '#2f6a9c', '#3f8a5a', '#24303f']), sleeve: 'long', fit: .01, hem: .86, reflect: ch(.5) ? '#e9eef0' : undefined, rh: [1.2] }; L.legs = { k: 'pants', c: '#1f2228', fit: -.004 }; L.feet = { k: 'sneaker', c: P(['#e4572e', '#3fa7d6', '#c6e03a']) }; L.hat = { k: ch(.5) ? 'band' : 'muetze', c: w1 }; L.gloves = '#24262b'; return; }
  else if (fit === 'anzug' || (fit === 'oma' || fit === 'opa') && ch(.75) || ch(.36)) { // Wollmantel
    const m = main ?? P(MANTEL); L.top = { k: ch(.55) ? 'double' : 'jacket', c: m, sleeve: 'long', fit: .022, hem: .42 + r() * .16, flare: .045 + r() * .03, fold: .015, stiff: .5, lapel: 1, shirt: P(['#ece6d8', '#8c8f94', '#7b2f3c', '#2f4a72']), open: 1.24, button: P(['#2b2522', '#c9a45a', '#6b4a33']), pocket: 0, front2: undefined, collar3: old && ch(.45) ? P(['#6b5442', '#8c7f6e', '#3a2f28']) : undefined, fur: 1 };
  } else if (ch(.45)) L.top = { k: 'zip', c, sleeve: 'long', fit: .028, hem: .62 + r() * .06, flare: .02, fold: .008, stiff: .5, hood: true, collar3: ch(.75) ? P(['#cdbfa4', '#8a765c', '#e6dfd0']) : undefined, fur: 1, pocket: 1, zip: '#8f8f8c' }; // Parka
  else L.top = { k: 'zip', c, sleeve: 'long', fit: .036, hem: .84, stepp: 1, hood: ch(.5), zip: '#c9c9c4', collar3: ch(.3) ? '#d9cfb8' : undefined, fur: 1 }; // Daunenjacke
  // Kopf: Pudelmütze, Ohrenwärmer, Zipfelmütze, Hut
  const h = r(), muetze = { k: 'muetze', c: w1, c2: ch(.45) ? w2 : undefined, pom: ch(.65) ? (ch(.5) ? '#ece6d8' : w2) : undefined };
  if (kid) L.hat = h < .12 ? { k: 'zipfel' } : h < .5 ? { k: 'ohrenmuetze', c: w1, c2: w2, pom: w2 } : { ...muetze, pom: muetze.pom ?? '#ece6d8' };
  else if (old && female) L.hat = h < .4 ? { k: 'kopftuch', c: w1 } : h < .8 ? { k: 'barett', c: w1 } : muetze;
  else if (old) L.hat = h < .4 ? { k: 'schieber', c: P(MANTEL) } : h < .6 ? { k: 'hut', c: P(MANTEL) } : h < .75 ? { k: 'ohrenmuetze', c: '#5a4636', c2: '#8a765c' } : muetze;
  else L.hat = h < .09 ? { k: 'zipfel' } : h < .13 ? { k: 'geweih' } : h < .24 ? { k: 'muff', c: '#3a3d45', c2: w1 } : h < .3 ? { k: 'ohrenmuetze', c: w1, c2: w2 === '#ece6d8' ? '#7b2f3c' : w2, pom: w2 } : h < .8 ? muetze : null;
  if (ch(kid || old ? .92 : .8)) schal(w2, { c2: ch(.4) ? w1 : undefined, kurz: ch(.25) }); L.gloves = ch(.85) ? (ch(.5) ? w1 : P(['#2a2b30', '#5a4636', '#4a4038'])) : undefined; if (kid) { weg('ranzen'); if (ch(.7)) L.gloves = w2; }
}
