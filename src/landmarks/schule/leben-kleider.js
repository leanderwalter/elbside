// Kleidung der Leute in der Schule: Schwarz, Grau, Marine, Weiß, Creme, Oliv, Jeansblau, selten Bordeaux oder Senf. Nur Daten, gilt nur im Haus; die Leute in der Stadt ziehen sich weiter in life/people-look.js an.
//   FARBEN   Farbtafel der Schar (je 16 Felder, jeder Schüler würfelt eins je Zeile)
//   schueler(k, winter)   Fassung k (0..3 Unterstufe, 4..7 größere) als Angaben für people.crowd({ look })
//   lehrkraft(s)          Angaben für people.make; ROLLE: die übrigen Erwachsenen
export const FARBEN = {
  top: ['#202225', '#2a2c30', '#5a5d60', '#84878a', '#282d38', '#353c49', '#dedbd2', '#cbc4b4', '#54574a', '#56606c', '#4d2d31', '#7d6d49', '#3c443f', '#e4e2dc', '#6d6f72', '#35373b'],
  legs: ['#3b424e', '#2c3038', '#545c68', '#232427', '#45474b', '#857c6c', '#484b41', '#424a57', '#1f2022', '#3b424e', '#2c3038', '#626a75', '#2e3033', '#4a5360', '#2a2e36', '#545c68'],
  hair: ['#3a271b', '#5b3d28', '#7d5735', '#86735a', '#a69a84', '#1d1714', '#5e3524', '#46301f', '#2e2019', '#3a271b', '#5b3d28', '#2a1d17', '#6d4c31', '#6a4a30', '#7f6e58', '#3a271b'],
};
const SACK = ['#22252a', '#474b51', '#2a303c'], WEISS = '#dcd9d0', SCHUH = { weiss: '#dedbd3', schwarz: '#26272a', grau: '#7b7e80', marine: '#30363f' };
const oben = (k, o = {}) => ({ k, c: '#595d62', sleeve: 'long', fit: .01, hem: .86, hood: k === 'hoodie', stripe2: undefined, logo: undefined, pocket: undefined, collar3: undefined, zip: '#85888b', ...o });
const hose = { k: 'pants', c: '#3b424e', patch: undefined, belt: undefined }, kurz = { k: 'shorts', c: '#3b424e', len: .5, sock: WEISS, sockH: .12, patch: undefined }, sack = (i) => [{ k: 'rucksack', c: SACK[i] }], schuh = (c, k = 'sneaker') => ({ k, c: SCHUH[c] });
const FASSUNG = [
  { hair: 'zopf', top: oben('hoodie'), feet: schuh('weiss'), items: sack(2) },
  { hair: 'strubbel', top: oben('tee', { sleeve: 'short', fit: .006 }), feet: schuh('grau'), items: [], sommer: kurz },
  { hair: 'lang', top: oben('zip', { fit: .012 }), feet: schuh('schwarz'), items: [] },
  { hair: 'kurz', top: oben('pulli', { waist: 1 }), feet: schuh('marine'), items: sack(0) },
  { hair: 'wellig', top: oben('jacket', { shirt: WEISS, fit: .013 }), feet: schuh('weiss'), items: [{ k: 'tasche', c: '#2b2a2c', s: 1 }] },
  { hair: 'scheitel', top: oben('hoodie', { fit: .012, hem: .87 }), feet: schuh('weiss'), items: sack(1) },
  { hair: 'dutt', top: oben('pulli', { waist: 1 }), feet: schuh('schwarz'), items: [], glasses: 'round' },
  { hair: 'locken', top: oben('tee', { sleeve: 'short', fit: .006 }), feet: schuh('schwarz'), items: sack(0) },
];
export const KLEID = ['kind', 'kind', 'kind', 'kind', 'alltag', 'alltag', 'alltag', 'alltag'];
export function schueler(k, winter) {
  const f = FASSUNG[k % 8]; return { winter: false, age: k < 4 ? 10 + k % 3 : 16 + k % 3, female: k % 2 === 0, hat: false, beard: false, hair: f.hair, glasses: f.glasses ?? false, aussehen: { top: f.top, legs: !winter && f.sommer || hose, feet: f.feet, items: f.items, hair: { tie: '#2b2d31' } } };
}
const HEMD = ['#353d4b', '#54574a', '#4a4d52', '#cbc4b4', '#4d2d31', '#7f8892', '#dedbd2', '#2f3238'], BEIN = ['#2e3034', '#3b424e', '#2c3038', '#6f675a'];
const nuechtern = { top: { shirt: WEISS, stripe2: undefined, logo: undefined, tie: undefined, trim: undefined, collar3: undefined }, items: [], feet: { c: '#2c2624' }, hair: { tie: '#2b2d31' } };
const zu = (o) => ({ bag: false, winter: false, ...o, aussehen: { ...nuechtern, ...o.aussehen } });
export const lehrkraft = (s) => zu({ seed: 4000 + s, outfit: s % 3 ? 'alltag' : 'anzug', color: s % 3 ? HEMD[s % 8] : ['#2e3440', '#3d3f47', '#4a4640'][s % 7 % 3], legColor: BEIN[s % 4], age: 32 + s % 29, female: s % 2 === 0, glasses: s % 3 !== 1, hat: false });
export const ROLLE = {
  hausmeister: () => zu({ seed: 6103, outfit: 'arbeiter', color: '#3b424e', age: 58, female: false, hat: { k: 'cap', c: '#2a2f38' }, beard: 'schnauz', fat: .35, aussehen: { top: { c: '#7b8084' }, items: [{ k: 'latz', c: '#3b424e' }, { k: 'guertel' }], gloves: undefined } }),
  sekretariat: () => zu({ seed: 6220, outfit: 'alltag', color: '#4d2d31', legColor: '#2e3034', age: 54, female: true, hair: 'dutt', glasses: true, hat: false }),
  putz: () => zu({ seed: 6311, outfit: 'arbeiter', color: '#4c5f66', age: 47, female: true, hair: 'zopf', hat: false, aussehen: { top: { c: '#8f9698' }, items: [{ k: 'latz', c: '#4c5f66' }] } }),
  aufsicht: () => zu({ seed: 6417, outfit: 'alltag', color: '#54574a', legColor: '#3b424e', age: 44, female: false, beard: 'voll', glasses: true, hat: false }),
  regie: () => zu({ seed: 6502, outfit: 'alltag', color: '#2a2d33', legColor: '#3b424e', age: 39, female: true, hair: 'locken', glasses: true, hat: false }),
};
