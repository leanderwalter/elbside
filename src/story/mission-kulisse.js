// Kulisse der Mission „Reife Leistung" (docs/MISSION.md, Teil D): alles, was auf der Strecke steht, hängt, flattert, winkt und umfällt, dazu Lernkarten, Rampe, Passagentüren und Martins Auftritte.
//
//   const K = kulisse(s, { linie, fahrt });  await K.bereit;
//   K.akt('start' | 'altstadt' | 'passage' | 'versteck' | 'verdacht' | 'staffel' | 'lindenfeld' | 'schule' | 'mauer' | 'aus')   beliebig oft, beliebige Reihenfolge. Der alte Abschnitt bleibt stehen, bis er außer Sicht ist.
//   K.karten [{ nr, jahr, s, x, y, z, da }]   da = schon gesammelt        K.kartenNeu([1, 3])        K.rampe { x, z, h, lang, breit, hoch, s }
//   K.ding(name)   'einladung' | 'ausweis' | 'mettbroetchen' | 'bratwurst' | 'spickzettel' | 'handtasche' | 'megafon' | 'umschlag': immer dasselbe Object3D, Griff im Ursprung, +y nach oben, -z vom Körper weg, Bildseite +z.
//                  Auf der Einladung liegt ein Daumen auf der Uhrzeit: ding('einladung').userData.daumen (Object3D, visible)
//   K.martin('klaut' | 'fliegt' | 'fenster' | 'laesstfallen' | 'weg')   -> Promise, fertig wenn der Auftritt vorbei ist (nicht nötig zu warten). Martin steht als s.martin bereit.
//   K.punkt(name)  { x, y, z, h }   'kaethe', 'du', 'bolle', 'fahrzeug' gelten je nach Akt: am Anfang vor der Thesentür, in 'schule' und 'mauer' vor der Schule. Dazu 'jona', 'grill', 'kalle', 'hausmeister', 'bank1'..'bank5', 'baum', 'zettel'.
//   K.jubel(0..1), K.weg()
// Ereignisse: mission:blitz { kmh, zuSchnell } (Blitzer im Akt 'verdacht', einmal je Aufstellen), mission:karte { nr, jahr }, mission:rampe { was: 'sprung' | 'vorbei', weite }, mission:tuer { auf, wo: 'sued' | 'nord' }
//
// Bauweise: Alle Bilder und Farben liegen in einer einzigen Zeichenfläche, deshalb reicht ein Stoff für fast alles (ein Zeichenaufruf je Gruppe). Gebaut wird einmal vorab in Häppchen, die Akte schalten nur sichtbar und hängen Körper ein.
// Was im Weg stehen könnte (Baken, Kübel, Aufsteller, Sockenständer), hat onHit und kippt um. Fest sind nur Rampe, Bank und Schilderpfosten, alle neben oder auf der geprüften Linie.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LINIE } from './missionen/strecke-m1.js';
import { Schwan } from './story-schwan.js';

const { sin, cos, abs, min, max, hypot, atan2, PI, random, sign, exp, floor } = Math, still = () => {}, klemm = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, glatt = (a, b, v) => { v = klemm((v - a) / (b - a)); return v * v * (3 - 2 * v); }, warte = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const F = '"Avenir Next Condensed","Arial Narrow","Roboto Condensed",Impact,sans-serif', H = '"Bradley Hand","Segoe Print","Chalkboard SE","Comic Sans MS",cursive', S = 'Georgia,"Times New Roman",serif';
const TINTE = '#14110f', PAPIER = '#f3ead6', SIEGEL = '#b5392b', MESSING = '#d9a441', GRUEN = '#1f5a58';

// ---------------------------------------------------------------- Orte (gemessen im Spiel, Weltmeter)
const RAMPE = { x: 790.4, z: -1006, h: -1.543, lang: 6, breit: 3.4, hoch: 1.3, s: 2498 }, hoch = (l) => RAMPE.hoch * (klemm(l, 0, 6) / 6) ** 1.3;
const SAND = { ab: .3, lang: 7.4, halb: 1.72 }, ROHR = [1.5, 2.8, 4.1, 5.4, 6.7]; // hinter der Rampe, m ab Kante: Sandbett mit halb versenkten Rohren quer
const ZIEL = { x: 957, z: -1059 }, BANK = { x: 972, z: -1066 }, FENSTER = { x: 962.86, y: 21.86, z: -1086.72, h: -.55 }, FALL = { x: 963, z: -1079.6 };
const BLITZER = 1212; // s auf der Lutherstraße
const TUER = [{ wo: 'sued', a: [29.06, -72.95], b: [34.68, -73.45], decke: 13.2 }, { wo: 'nord', a: [31.95, -231.98], b: [31.3, -237.56], decke: 13.2 }]; // Innenseite der Hausöffnungen
// Wände der Ladenpassage aus dem Hausmodell: [z, x] von Süd nach Nord
const WEST = [[-73, 29.1], [-80.2, 28.8], [-95.5, 28.5], [-137, 27.4], [-148.4, 27.2], [-163.6, 26.3], [-190.6, 24.6], [-207.1, 23.8], [-218.2, 23.1], [-228.7, 22.5]], OST = [[-73, 34.68], [-81, 34.4], [-95.7, 34.1], [-137, 32.6], [-148.3, 31.6], [-163.6, 30.9], [-163.9, 31.9], [-191.8, 30.1], [-207.3, 29.4], [-218.7, 28.7], [-229.4, 28.1]];
const wand = (W, z) => { for (let i = 1; i < W.length; i++) if (z >= W[i][0]) { const [a, x] = W[i - 1], [b, y] = W[i]; return x + (y - x) * (z - a) / (b - a); } return W.at(-1)[1]; };
const KARTEN = [{ nr: 1, jahr: 1517, s: 285, seit: .9 }, { nr: 2, jahr: 1521, s: 655, seit: .9 }, { nr: 3, jahr: 1522, s: 1230, seit: 1.2 }, { nr: 4, jahr: 1525, s: 1480, seit: 1.2 }, { nr: 5, jahr: 1534, s: 2505, seit: 0, luft: 2.6 }];
/** Schaufenster in der Passage: [Bild, Seite (-1 West, 1 Ost), z] */
const FENSTERBILD = [['schirme', -1, -91], ['brot', 1, -101], ['socken', -1, -112], ['schuhe', 1, -122], ['buecher', -1, -130], ['enten', 1, -141], ['blumen', -1, -174], ['brillen', 1, -178], ['huete', -1, -204], ['uhren', 1, -212]];
/** Statisten: 4 Touristen, 1 Stadtgast, 3 Leute, 4 Jugendliche. Nie mehr als diese zwölf. */
const LEUTE = [['tourist', 201, 0, 58], ['tourist', 202, 1, 55], ['tourist', 207, 1, 34], ['tourist', 212, 0, 36], ['tourist', 140, 0, 47], ['alltag', 331, 1, 41], ['alltag', 338, 0, 52], ['alltag', 345, 1, 29], ['alltag', 412, 1, 17, 1.66], ['alltag', 419, 0, 16, 1.7], ['alltag', 426, 1, 16, 1.62], ['alltag', 433, 0, 17, 1.74]];

// ---------------------------------------------------------------- Zeichenfläche: jedes Bild und jede Farbe einmal
class Bogen {
  constructor(renderer) { const c = this.c = document.createElement('canvas'); c.width = c.height = 2048; this.g = c.getContext('2d'); this.x = this.y = this.hoch = 0; this.felder = new Map(); this.farben = new Map(); this.t = new THREE.CanvasTexture(c); this.t.colorSpace = THREE.SRGBColorSpace; this.t.anisotropy = 4; this.renderer = renderer; this.g.fillStyle = '#888'; this.g.fillRect(0, 0, 2048, 2048); }
  /** neues Feld w × h; mal(g, w, h) zeichnet hinein */
  feld(name, w, h, mal) {
    if (this.x + w + 4 > 2048) { this.x = 0; this.y += this.hoch + 4; this.hoch = 0; } const { g } = this, x = this.x, y = this.y; this.x += w + 4; this.hoch = max(this.hoch, h); if (y + h > 2048) console.warn('[mission] Bogen voll:', name);
    g.save(); g.translate(x, y); g.beginPath(); g.rect(-1, -1, w + 2, h + 2); g.clip(); g.textBaseline = 'alphabetic'; g.textAlign = 'center'; mal(g, w, h); g.restore(); this.felder.set(name, [(x + .5) / 2048, 1 - (y + h - .5) / 2048, (x + w - .5) / 2048, 1 - (y + .5) / 2048]);
  }
  farbe(f) { let q = this.farben.get(f); if (!q) { const i = this.farben.size, x = 2048 - 16 * (1 + i % 16), y = 2048 - 16 * (1 + floor(i / 16)); this.g.fillStyle = f; this.g.fillRect(x, y, 16, 16); this.farben.set(f, q = [(x + 8) / 2048, 1 - (y + 8) / 2048]); } return q; }
  fertig() { this.t.needsUpdate = true; this.renderer?.initTexture?.(this.t); }
}
/** Text so groß wie möglich in Breite b, höchstens n px */
const passt = (g, text, x, y, b, n, stil = '900', art = F) => { do g.font = `${stil} ${n}px ${art}`; while (g.measureText(text).width > b && (n -= 2) > 12); g.fillText(text, x, y); };
const linie = (g, b, farbe, ...p) => { g.lineWidth = b; g.strokeStyle = farbe; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
const kreis = (g, x, y, r, f, ry = r) => { g.fillStyle = f; g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, 7); g.fill(); };
const eck = (g, x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x, y, w, h); };

/** Käthes Lernkarten: Karteikarte, Jahreszahl von Hand, kleines Bild */
const KARTENBILD = {
  1517: (g) => { eck(g, -34, -44, 68, 92, '#e2cf9f'); for (let i = 0; i < 6; i++) eck(g, -24, -26 + i * 12, i % 2 ? 40 : 48, 4, '#5a4a38'); kreis(g, 0, -44, 7, '#4a4f54'); linie(g, 9, '#8a5a2e', 26, -84, 6, -56); eck(g, -4, -74, 30, 16, '#54585c'); },
  1521: (g) => { linie(g, 15, '#3a2c20', 0, 48, 0, 4); for (let i = -1; i < 3; i++) linie(g, 11, '#c98f68', i * 12 - 5, 4, i * 12 - 5, -40 - (i & 1 ? 0 : 7)); kreis(g, 1, 6, 25, '#c98f68', 22); linie(g, 10, '#c98f68', 22, 8, 36, -8); eck(g, -22, 24, 44, 28, '#23211f'); },
  1522: (g) => { g.fillStyle = '#2d3a5a'; g.beginPath(); g.moveTo(-34, 46); g.lineTo(-26, 8); g.lineTo(14, 8); g.lineTo(22, 46); g.fill(); eck(g, -20, -2, 28, 12, '#22304c'); linie(g, 5, '#8a6a3c', -4, 6, 30, -58); g.fillStyle = '#efe7d6'; g.strokeStyle = '#8a7a60'; g.lineWidth = 2; g.beginPath(); g.moveTo(12, -20); g.quadraticCurveTo(24, -70, 46, -84); g.quadraticCurveTo(48, -42, 18, -22); g.fill(); g.stroke(); },
  1525: (g) => { for (const x of [-17, 17]) { g.lineWidth = 10; g.strokeStyle = MESSING; g.beginPath(); g.arc(x, 10, 27, 0, 7); g.stroke(); g.lineWidth = 2; g.strokeStyle = '#8a6420'; g.stroke(); } g.fillStyle = SIEGEL; g.beginPath(); g.moveTo(0, -34); g.bezierCurveTo(-32, -58, -14, -80, 0, -62); g.bezierCurveTo(14, -80, 32, -58, 0, -34); g.fill(); },
  1534: (g) => { eck(g, -40, -52, 80, 100, '#6d3a22'); eck(g, -34, -46, 66, 88, '#7f4629'); eck(g, 36, -48, 10, 94, '#efe3c4'); for (const y of [-34, 28]) eck(g, -40, y, 80, 7, MESSING); eck(g, -5, -20, 10, 40, MESSING); eck(g, -16, -9, 32, 9, MESSING); },
};
const maleKarte = (jahr) => (g, w, h) => { eck(g, 0, 0, w, h, '#fbf6e6'); for (let y = 66; y < h - 8; y += 22) eck(g, 12, y, w - 24, 1.6, '#a9c3cf'); eck(g, 12, 46, w - 24, 3, SIEGEL); g.save(); g.translate(62, 134); KARTENBILD[jahr](g); g.restore(); g.fillStyle = '#23405e'; passt(g, String(jahr), 208, 172, 186, 96, '700', H); g.fillStyle = TINTE; passt(g, 'Lernkarte', 74, 36, 120, 27, '600', H); g.lineWidth = 9; g.strokeStyle = MESSING; g.strokeRect(4.5, 4.5, w - 9, h - 9); };
/** Schaufenster: Rückwand, Boden, Ware in Reihen, Spruch */
function maleFenster(art) {
  const T = { schirme: ['#d9e4e0', 'FÜR ALLE FÄLLE'], brot: ['#f2dcb4', 'ESST MEHR KRUSTE'], socken: ['#f6d9c9', '3 PAAR 5 €'], schuhe: ['#dfe0ea', 'LINKS WIE RECHTS'], buecher: ['#e6dcc2', 'LANGE ABENDE'], enten: ['#cfe6ee', 'QUIETSCHT GARANTIERT'], blumen: ['#dbead0', 'FÜR ZU HAUSE'], brillen: ['#ecebe4', 'SEHEN SIE!'], huete: ['#e9d8e0', 'OBEN OHNE? NEIN'], uhren: ['#dfe6dc', 'ES IST SPÄTER'] }[art];
  const bunt = ['#b5392b', '#d9a441', '#1f5a58', '#3f6fa8', '#c8788a', '#6f9a5b'], ware = {
    schirme: (g, i) => { g.fillStyle = bunt[i % 6]; g.beginPath(); g.arc(0, 0, 38, PI, 0); g.quadraticCurveTo(26, -10, 13, 0); g.quadraticCurveTo(0, -10, -13, 0); g.quadraticCurveTo(-26, -10, -38, 0); g.fill(); linie(g, 4, '#3a3a3a', 0, 0, 0, 40, 9, 46, 15, 38); },
    brot: (g, i) => { if (i % 3 === 2) { g.save(); g.rotate(-.5); kreis(g, 0, 8, 46, '#c98d43', 13); for (const x of [-22, 0, 22]) linie(g, 3, '#f0d9ae', x - 5, 14, x + 5, 2); g.restore(); } else { kreis(g, 0, 10, 36, '#b9742f', 24); for (const x of [-16, 0, 16]) linie(g, 4, '#f0d9ae', x - 6, 16, x + 6, 0); } },
    socken: (g, i) => { const f = bunt[i % 6]; linie(g, 26, f, 0, -30, 0, 16, 18, 28); eck(g, -13, -44, 26, 12, PAPIER); eck(g, -13, -20, 26, 7, PAPIER); eck(g, -13, -4, 26, 7, PAPIER); },
    schuhe: (g, i) => { g.fillStyle = bunt[(i + 2) % 6]; g.beginPath(); g.moveTo(-36, -12); g.lineTo(-8, -12); g.quadraticCurveTo(6, 6, 36, 10); g.lineTo(38, 24); g.lineTo(-36, 24); g.fill(); eck(g, -37, 22, 76, 8, '#2a2624'); for (const x of [-4, 4]) linie(g, 3, PAPIER, x, -6 + x, x + 10, -11 + x); },
    buecher: (g, i) => { for (let k = 0; k < 6; k++) { const n = 46 + (i * 7 + k * 13) % 26; eck(g, -38 + k * 13, 40 - n, 11, n, bunt[(i + k) % 6]); eck(g, -38 + k * 13, 48 - n, 11, 4, PAPIER); } },
    enten: (g) => { kreis(g, 0, 16, 32, '#efc03c', 20); kreis(g, 16, -12, 17, '#efc03c'); g.fillStyle = '#d9702b'; g.beginPath(); g.moveTo(31, -14); g.lineTo(46, -8); g.lineTo(31, -4); g.fill(); kreis(g, 20, -16, 3, TINTE); },
    blumen: (g, i) => { for (const x of [-18, 0, 18]) { linie(g, 4, '#4f7d45', x * .4, 26, x, -14); for (let k = 0; k < 5; k++) kreis(g, x + cos(k * 1.257) * 9, -18 + sin(k * 1.257) * 9, 7, bunt[(i + abs(x)) % 6]); kreis(g, x, -18, 6, '#f6e7a8'); } g.fillStyle = '#b06a42'; g.beginPath(); g.moveTo(-20, 20); g.lineTo(20, 20); g.lineTo(14, 44); g.lineTo(-14, 44); g.fill(); },
    brillen: (g, i) => { g.lineWidth = 6; g.strokeStyle = ['#2a2624', '#8a3a2c', '#2f5d8c'][i % 3]; for (const x of [-22, 22]) { g.beginPath(); g.ellipse(x, 4, 17, 14, 0, 0, 7); g.stroke(); } linie(g, 5, g.strokeStyle, -6, 0, 6, 0); },
    huete: (g, i) => { const f = ['#6d4a2f', '#23303a', '#b5392b', '#7d7a4a'][i % 4]; kreis(g, 0, 20, 42, f, 9); g.fillStyle = f; g.beginPath(); g.moveTo(-24, 20); g.quadraticCurveTo(-24, -26, 0, -20); g.quadraticCurveTo(24, -26, 24, 20); g.fill(); eck(g, -24, 8, 48, 8, MESSING); },
    uhren: (g, i) => { kreis(g, 0, 4, 31, '#6d4a2f'); kreis(g, 0, 4, 26, PAPIER); for (let k = 0; k < 12; k++) kreis(g, sin(k * .524) * 21, 4 - cos(k * .524) * 21, 1.8, TINTE); const a = i * 1.3 + .6; linie(g, 4, TINTE, 0, 4, sin(a) * 12, 4 - cos(a) * 12); linie(g, 3, SIEGEL, 0, 4, sin(a * 5) * 19, 4 - cos(a * 5) * 19); } }[art];
  return (g, w, h) => {
    const v = g.createLinearGradient(0, 0, 0, h); v.addColorStop(0, '#fff6df'); v.addColorStop(.35, T[0]); v.addColorStop(1, '#a89a86'); g.fillStyle = v; g.fillRect(0, 0, w, h);
    for (const [x, r] of [[80, 90], [200, 100], [320, 90]]) { const q = g.createRadialGradient(x, 4, 4, x, 40, r); q.addColorStop(0, 'rgba(255,250,228,.95)'); q.addColorStop(1, 'rgba(255,250,228,0)'); g.fillStyle = q; g.fillRect(0, 0, w, 160); }
    for (const [y, n] of [[148, 4], [234, 4]]) { eck(g, 22, y, w - 44, 9, '#8a6741'); eck(g, 22, y + 9, w - 44, 5, 'rgba(60,40,20,.35)'); for (let i = 0; i < n; i++) { g.save(); g.translate(70 + i * 87, y - (art === 'schirme' || art === 'socken' ? 47 : 45)); g.scale(.92, .92); ware(g, i + (y > 200 ? 3 : 0)); g.restore(); } }
    eck(g, 0, h - 50, w, 50, GRUEN); g.fillStyle = PAPIER; passt(g, T[1], w / 2, h - 14, w - 40, 38);
  };
}
function maleAlles(B) {
  B.feld('einladung', 420, 594, (g, w, h) => { eck(g, 0, 0, w, h, '#fbf8ef'); g.fillStyle = TINTE; g.textAlign = 'left'; g.font = `600 21px ${S}`; g.fillText('Hundertwasserschule', 40, 52); g.font = `16px ${S}`; g.fillText('Schillerstraße, Lutherstadt Wittenberg', 40, 76); eck(g, 40, 92, w - 80, 2, '#8a8276'); g.font = `18px ${S}`; g.fillText('Frau Käthe Bornemann', 40, 134); g.font = `700 34px ${S}`; g.fillText('Einladung zur', 40, 208); g.fillText('Abiturprüfung', 40, 248); g.font = `22px ${S}`; ['mündlich', '', 'Thema: Reformation', '', 'Mitzubringen: Ausweis.', 'Nicht mitzubringen: Zettel.'].forEach((q, i) => g.fillText(q, 40, 296 + i * 29)); g.font = `700 27px ${S}`; g.fillText('Hundertwasserschule', 40, 494); g.fillText('Beginn:', 178, 552); g.fillText('10.10 Uhr', 278, 552); kreis(g, 76, 540, 26, '#b5392b55'); g.strokeStyle = SIEGEL; g.lineWidth = 3; g.beginPath(); g.arc(76, 540, 26, 0, 7); g.stroke(); });
  B.feld('zettel', 300, 420, (g, w, h) => { eck(g, 0, 0, w, h, '#fbf3d4'); for (let y = 60; y < h; y += 40) eck(g, 0, y, w, 1.6, '#9db9c8'); eck(g, 34, 0, 2, h, '#d58a80'); linie(g, 2, '#d9cba4', 0, h / 2, w, h / 2 + 3); g.fillStyle = '#23405e'; g.textAlign = 'left'; g.save(); g.rotate(-.025); passt(g, '1. Rechts', 46, 104, 240, 58, '700', H); passt(g, 'abbiegen.', 84, 160, 206, 54, '700', H); passt(g, '2. Reingehen.', 46, 242, 244, 54, '700', H); passt(g, 'Mehr ist es nicht.', 46, 340, 238, 40, '700', H); linie(g, 4, SIEGEL, 48, 354, 150, 350, 276, 356); g.restore(); kreis(g, 250, 388, 15, '#8a5a2e33'); });
  B.feld('wegweiser', 720, 560, (g, w, h) => {
    eck(g, 0, 0, w, h, '#f2efe4'); g.fillStyle = '#e8b52c'; g.beginPath(); g.roundRect(8, 8, w - 16, h - 16, 26); g.fill(); g.lineWidth = 8; g.strokeStyle = TINTE; g.beginPath(); g.roundRect(20, 20, w - 40, h - 40, 18); g.stroke(); linie(g, 6, TINTE, 24, 196, w - 24, 196);
    const pfeil = (x, y, r) => { g.save(); g.translate(x, y); g.scale(r, 1); linie(g, 28, TINTE, -54, 0, 34, 0); linie(g, 28, TINTE, 6, -44, 52, 0, 6, 44); g.restore(); }; g.fillStyle = TINTE; pfeil(108, 108, -1); g.textAlign = 'left'; passt(g, 'Ostsee', 196, 148, 250, 118); g.textAlign = 'right'; passt(g, '300 km', w - 40, 148, 222, 96, '700');
    g.textAlign = 'left'; passt(g, 'Hundertwasser-', 44, 326, 632, 128); passt(g, 'schule', 44, 474, 236, 118); passt(g, '300 m', 312, 474, 216, 96, '700'); pfeil(w - 104, 436, 1);
  });
  B.feld('ausweis', 344, 218, (g, w, h) => { const v = g.createLinearGradient(0, 0, w, h); v.addColorStop(0, '#cfe0d6'); v.addColorStop(1, '#e9d9b8'); g.fillStyle = v; g.fillRect(0, 0, w, h); for (let i = 0; i < 12; i++) { g.strokeStyle = '#1f5a5822'; g.lineWidth = 2; g.beginPath(); g.arc(260, 220, 30 + i * 18, 0, 7); g.stroke(); } g.fillStyle = GRUEN; g.textAlign = 'left'; g.font = `900 34px ${F}`; g.fillText('AUSWEIS', 18, 42); eck(g, 18, 58, 104, 132, '#f3ead6'); kreis(g, 70, 116, 27, '#e6b48f', 32); kreis(g, 70, 88, 31, '#c9c6c0', 20); kreis(g, 70, 66, 14, '#c9c6c0'); eck(g, 28, 158, 84, 32, '#7a4a5a'); linie(g, 3, TINTE, 58, 114, 64, 114); linie(g, 3, TINTE, 76, 114, 82, 114); linie(g, 3, '#8a3a2c', 58, 132, 70, 138, 83, 131); g.fillStyle = TINTE; g.font = `700 25px ${F}`; g.fillText('Käthe Bornemann', 138, 86); g.font = `500 20px ${F}`; ['Wittenberg, Markt', 'Größe: reicht', 'Augen: ja', 'gültig bis: noch'].forEach((q, i) => g.fillText(q, 138, 116 + i * 25)); });
  B.feld('dreissig', 150, 230, (g, w, h) => { eck(g, 0, 0, w, h, '#f2efe4'); kreis(g, w / 2, 72, 66, '#c22f22'); kreis(g, w / 2, 72, 49, '#f7f4ea'); g.fillStyle = TINTE; passt(g, '30', w / 2, 98, 80, 74); eck(g, 6, 148, w - 12, 76, PAPIER); g.fillStyle = SIEGEL; g.font = `400 34px ${H}`; g.fillText('Bitte', w / 2, 182); g.fillText('lächeln!', w / 2, 214); });
  B.feld('bake', 72, 280, (g, w, h) => { eck(g, 0, 0, w, h, '#f4f1e8'); g.fillStyle = '#c22f22'; for (let y = -70; y < h + 70; y += 80) { g.beginPath(); g.moveTo(0, y + 56); g.lineTo(w, y); g.lineTo(w, y + 40); g.lineTo(0, y + 96); g.fill(); } });
  for (const k of KARTEN) B.feld('karte' + k.jahr, 320, 224, maleKarte(k.jahr));
  for (const [a] of FENSTERBILD) B.feld('f:' + a, 400, 300, maleFenster(a));
  const laken = (zeilen, f) => (g, w, h) => { eck(g, 0, 0, w, h, '#f4f1e8'); for (let i = 0; i < 9; i++) eck(g, i * w / 9 + 20, 0, 14, h, 'rgba(120,110,95,.07)'); g.fillStyle = f; zeilen.forEach((q, i) => passt(g, q, w / 2, h * (zeilen.length > 1 ? .45 + i * .39 : .64), w - 60, zeilen.length > 1 ? 122 : 150, '900')); for (let i = 0; i < 5; i++) kreis(g, 60 + i * 145, h - 12, 5, f, 16); };
  B.feld('laken1', 700, 330, laken(['MAMA GLAUBT', 'AN DICH, JUSTUS'], '#b5392b')); B.feld('laken2', 700, 330, laken(['DURCHHALTEN,', '12b!'], '#1f5a58'));
  B.feld('aufsteller', 240, 340, (g, w, h) => { eck(g, 0, 0, w, h, '#23302c'); g.lineWidth = 8; g.strokeStyle = MESSING; g.strokeRect(10, 10, w - 20, h - 20); g.fillStyle = MESSING; passt(g, 'SOCKEN', w / 2, 82, 200, 72); g.save(); g.translate(76, 152); g.scale(1.05, 1.05); linie(g, 24, SIEGEL, 0, -30, 0, 16, 18, 28); eck(g, -13, -44, 26, 12, PAPIER); eck(g, -13, -16, 26, 7, PAPIER); g.translate(74, 0); linie(g, 24, '#3f6fa8', 0, -30, 0, 16, 18, 28); eck(g, -13, -44, 26, 12, PAPIER); eck(g, -13, -16, 26, 7, PAPIER); g.restore(); g.fillStyle = PAPIER; passt(g, '3 für 5 €', w / 2, 262, 200, 74); passt(g, 'Auch einzeln. Ungern.', w / 2, 306, 200, 28, '500'); });
  B.feld('baustelle', 260, 230, (g, w, h) => { eck(g, 0, 0, w, h, '#f2efe4'); g.fillStyle = '#c22f22'; g.beginPath(); g.moveTo(w / 2, 8); g.lineTo(w - 6, h - 12); g.lineTo(6, h - 12); g.fill(); g.fillStyle = '#f2efe4'; g.beginPath(); g.moveTo(w / 2, 52); g.lineTo(w - 48, h - 36); g.lineTo(48, h - 36); g.fill(); kreis(g, 122, 104, 10, TINTE); linie(g, 13, TINTE, 120, 122, 112, 150, 126, 178); linie(g, 11, TINTE, 114, 150, 100, 178); linie(g, 8, TINTE, 120, 126, 146, 146, 158, 172); g.fillStyle = TINTE; g.beginPath(); g.moveTo(146, 184); g.lineTo(166, 156); g.lineTo(188, 184); g.fill(); });
  B.feld('tor', 900, 90, (g, w, h) => { eck(g, 0, 0, w, h, '#22272a'); g.fillStyle = PAPIER; passt(g, 'LADENPASSAGE', w / 2, 68, 620, 66); }); B.feld('schieben', 300, 90, (g, w, h) => { eck(g, 0, 0, w, h, PAPIER); g.fillStyle = SIEGEL; passt(g, 'ZWEIRÄDER', w / 2, 42, 270, 38); passt(g, 'BITTE SCHIEBEN', w / 2, 78, 270, 36); });
}

// ---------------------------------------------------------------- Satz: sammelt Formen und verschmilzt sie zu einem Netz
const _m = new THREE.Matrix4(), _n = new THREE.Matrix4(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), HOCH = new THREE.Vector3(0, 1, 0);
class Satz {
  constructor(B) { this.B = B; this.l = []; this.m = new THREE.Matrix4(); }
  /** Bezugspunkt für alles Folgende */
  bei(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) { this.m.makeRotationFromEuler(_e.set(rx, ry, rz)).setPosition(x, y, z); return this; }
  _(g, x, y, z, rx = 0, ry = 0, rz = 0) { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); g.applyMatrix4(_n.makeRotationFromEuler(_e.set(rx, ry, rz)).setPosition(x, y, z)).applyMatrix4(this.m); this.l.push(g); return g; }
  form(g, farbe, x = 0, y = 0, z = 0, rx, ry, rz) { g = this._(g, x, y, z, rx, ry, rz); const [u, v] = this.B.farbe(farbe), a = g.attributes.uv ?? new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2); for (let i = 0; i < a.count; i++) a.setXY(i, u, v); g.setAttribute('uv', a); return this; }
  k(w, h, d, farbe, x, y, z, rx, ry, rz) { return this.form(new THREE.BoxGeometry(w, h, d), farbe, x, y, z, rx, ry, rz); }
  z(o, u, h, farbe, x, y, z, rx, ry, rz, n = 12) { return this.form(new THREE.CylinderGeometry(o, u, h, n), farbe, x, y, z, rx, ry, rz); }
  kugel(r, farbe, x, y, z, sx = 1, sy = 1, sz = 1, n = 12) { return this.form(new THREE.SphereGeometry(r, n, max(6, n * .7 | 0)).scale(sx, sy, sz), farbe, x, y, z); }
  /** Bildtafel, Bildseite +z; hinten: zweite Tafel auf der Rückseite */
  bild(name, w, h, x = 0, y = 0, z = 0, ry = 0, rx = 0, hinten) { const [a, b, c, d] = this.B.felder.get(name), T = (g) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, a + (c - a) * u.getX(i), b + (d - b) * u.getY(i)); return g; }; this._(T(new THREE.PlaneGeometry(w, h)), x, y, z, rx, ry); if (hinten) this._(T(new THREE.PlaneGeometry(w, h).rotateY(PI)), x - sin(ry) * .004 * cos(rx), y, z - cos(ry) * .004, rx, ry); return this; }
  netz(stoff, schatten = true) { const m = new THREE.Mesh(mergeGeometries(this.l), stoff); for (const g of this.l) g.dispose(); this.l = []; m.castShadow = schatten; m.receiveShadow = schatten; return m; }
}

/** Etwas Umwerfbares: ein Netz mit Körper, das bei einem Treffer im Bogen wegkippt */
class Kippding {
  constructor(K, geo, x, z, h, r, hoehe, o = {}) { Object.assign(this, { K, x, z, h, r, hoehe, ton: 'wood', ...o }); this.y = K.s.y(x, z); const m = this.m = geo.isMesh ? geo : new THREE.Mesh(geo, K.stoff); m.castShadow = true; m.receiveShadow = true; this.t = -1; this.neu(); }
  neu() { this.t = -1; this.m.position.set(this.x, this.y, this.z); this.m.quaternion.setFromAxisAngle(HOCH, this.h); }
  an() { this.neu(); this.col ??= this.K.w.addCollider({ type: 'circle', x: this.x, z: this.z, r: this.r, y0: this.y - .3, y1: this.y + this.hoehe, kind: 'kulisse', onHit: (v, kraft, p) => this.treffer(v, kraft, p) }); }
  aus() { if (this.col) this.K.w.removeCollider(this.col); this.col = null; this.t = -1; }
  treffer(v, kraft) {
    if (this.t >= 0) return true; const s = v?.vel ? hypot(v.vel.x, v.vel.z) : kraft; this.dx = v?.vel && s > .1 ? v.vel.x / s : 0; this.dz = v?.vel && s > .1 ? v.vel.z / s : 1; const q = (this.x - (v?.pos?.x ?? this.x)) * -this.dz + (this.z - (v?.pos?.z ?? this.z)) * this.dx; this.dx += -this.dz * sign(q) * .5; this.dz += this.dx * sign(q) * .3; const l = hypot(this.dx, this.dz) || 1; this.dx /= l; this.dz /= l; // schräg zur Seite, nicht vor das Rad
    this.t = 0; this.weit = min(7, 1 + s * .42); this.sprung = min(1.1, .2 + s * .05); this.dauer = .55 + this.weit * .05; this.q0 = this.m.quaternion.clone(); this.drall = (random() - .5) * 2.4; const { audio } = this.K.ctx; audio.play(this.ton, { pos: this.m.position, vol: .7, rate: .9 + random() * .25 }); if (this.fx) this.fx(this); if (this.col) { this.K.w.removeCollider(this.col); this.col = null; } this.K.fallen.add(this); return true;
  }
  tick(dt) { this.t += dt; const k = min(1, this.t / this.dauer), e = 1 - (1 - k) ** 2, x = this.x + this.dx * this.weit * e, z = this.z + this.dz * this.weit * e; this.m.position.set(x, this.K.s.y(x, z) + sin(PI * k) * this.sprung + this.r * .7 * glatt(.5, 1, k), z); this.m.quaternion.setFromAxisAngle(_v.set(this.dz, 0, -this.dx), PI / 2 * glatt(0, .8, k)).multiply(_q.setFromAxisAngle(HOCH, this.drall * e)).multiply(this.q0); return k < 1; }
}

// ---------------------------------------------------------------- Kulisse
export function kulisse(s, o = {}) { const K = new Kulisse(s, o); s.merke(() => K.weg()); s.tick((dt) => K.tick(dt)); return K; }

class Kulisse {
  constructor(s, { linie, fahrt } = {}) {
    Object.assign(this, { s, ctx: s.ctx, w: s.ctx.world, linie: linie ?? LINIE, fahrt }); const g = this.g = new THREE.Group(); g.name = 'mission:kulisse'; s.wurzel.add(g); this.tot = false; this.jetzt = 'aus'; this.fallen = new Set(); this.teile = new Map(); this.leute = []; this.alt = { x: 0, z: 0 }; this.uhr = 0; this.jubelT = 0; this.jubelK = 0; this.dinge = new Map(); this.raeumen = []; this.ablauf = []; this.zeit = 0; this.rampe = { ...RAMPE };
    const B = this.B = new Bogen(this.ctx.renderer), t = B.t; this.stoff = new THREE.MeshStandardMaterial({ map: t, roughness: .84, side: THREE.DoubleSide }); this.trocken = this.stoff.clone(); this.trocken.defines = { ...this.trocken.defines, BEWEGT: '' }; /* Handrequisiten: im Winter bleibt kein Schnee darauf liegen, siehe gfx/welt.js */ this.leucht = new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide }); this.leucht.color.setScalar(1.9); this.hell = new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide }); this.hell.color.setScalar(.95); this.glas = new THREE.MeshStandardMaterial({ color: '#a9c4c6', roughness: .08, metalness: .1, transparent: true, opacity: .3, side: THREE.DoubleSide, depthWrite: false }); this.gold = new THREE.MeshBasicMaterial({ color: '#ffcf5c', transparent: true, opacity: .5, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    maleAlles(B); this.karten = KARTEN.map((k) => { const q = this.linie.an(k.s, k.seit); return { nr: k.nr, jahr: k.jahr, s: k.s, x: q.x, y: 0, z: q.z, h: q.h, luft: k.luft ?? 0, da: false }; });
    // Hand-Requisiten sofort, denn die braucht der Auftakt; der Rest in Häppchen
    this._dinge(); this.bereit = this._baue().catch((e) => { if (!this.tot) console.error('[mission] Kulisse', e); });
  }
  satz() { return new Satz(this.B); }
  y(x, z) { return this.s.y(x, z); }
  get pos() { return this.s.pos; }
  /** Ist hier Platz für eine Figur (Häuser, Mauern, Möbel, Bäume, Hecken)? Sucht sonst in der Nähe. Ohne buildingAt: das meldet auch die Durchfahrt der Passage. */
  platz(x, z, r = .45, weit = 3) { const V = this.ctx.vegetation, ok = (a, b) => this.w.waterDepth(a, b) < .1 && !this.w.collideCircle(a, b, r, this.y(a, b)).hit && !(V?.nearestTree?.(a, b, r + .55)); if (ok(x, z)) return { x, z }; for (let d = .6; d < weit; d += .6) for (let i = 0; i < 8; i++) { const a = i * PI / 4, X = x + cos(a) * d, Z = z + sin(a) * d; if (ok(X, Z)) return { x: X, z: Z }; } return { x, z, eng: true }; }

  // ---------------------------------------------------------------- Bauen
  /** Abschnitt anmelden: { g, x, z, r (Umkreis), cols: [() => Körper], kipp: [], leute: [[Nr, x, z, h, Bewegung]], an(), aus(), tick(dt) } */
  _teil(name, o) { const g = o.g = new THREE.Group(); g.name = 'mission:' + name; g.visible = false; this.g.add(g); o.kipp ??= []; o.cols ??= []; o.leute ??= []; o.name = name; o.steht = false; this.teile.set(name, o); return o; }
  async _baue() {
    const T0 = performance.now(), pause = async () => { await warte(); if (this.tot) throw new Error('abgebrochen'); }; for (const k of this.karten) k.y = this.y(k.x, k.z) + (k.luft || 1.12);
    await pause(); this._freiraum(); for (const n of ['_karten', '_start', '_altstadt', '_passage', '_versteck', '_verdacht', '_staffel', '_baustelle', '_schule', '_mauer']) { await pause(); this[n](); }
    for (let i = 0; i < LEUTE.length; i++) { await pause(); const [outfit, seed, f, age, height] = LEUTE[i], p = this.ctx.people.make({ outfit, seed, female: !!f, age, height, fern: true, ...(i > 7 ? { bag: 'ranzen' } : {}) }); p.object3d.visible = false; this.g.add(p.object3d); this.leute.push({ p, o: p.object3d, teil: null, x: 0, z: 0, h: 0, weich: -1, still: 'idle', jetzt: '', i }); }
    this._martin(); this.B.fertig(); this.dauer = performance.now() - T0;
    // Alle Stoffe einmal winzig ins Bild, damit später nichts beim ersten Anblick stockt
    const w = this.warm = new THREE.Group(), q = new THREE.PlaneGeometry(.02, .02), p = this.ctx.player.pos; for (const m of [this.stoff, this.trocken, this.leucht, this.glas, this.gold]) { const n = new THREE.Mesh(q, m); n.frustumCulled = false; n.position.set(p.x, p.y - 2, p.z); w.add(n); } this.g.add(w); this.warmT = 1.5; const n = this.jetzt; this.fertig = true; if (n !== 'aus') { this.jetzt = 'aus'; this.akt(n); }
  }
  /** Stadtmöbel auf der ganzen Strecke in einem Zug weg, solange der Spieler noch vor der Kirche steht */
  _freiraum() {
    const L = [], kreise = (von, bis, r, seit = 0, je = 2) => { for (let q = von; q <= bis; q += je) { const { x, z } = this.linie.an(q, seit); L.push({ x, z, r }); } }; kreise(296, 511, 2.4); kreise(511, 673, 3.3, -.3); kreise(673, 746, 1.7); kreise(746, 832, 2.4); kreise(1444, 1472, 3, 1.2); /* Mast und Kasten innen in der Kurve, da hingen zwei von fünf Testfahrten */ kreise(1800, 2226, 3.4, -1.5, 3); kreise(2372, 2412, 3.4, -1); kreise(2478, 2524, 4.4, .4, 3); kreise(2656, 2683, 2.4);
    L.push({ x: 14, z: -64, r: 3.4 }, { x: 41, z: -69, r: 4.2 }, { ...ZIEL, r: 4 }, { ...BANK, r: 3 }, { x: 23.9, z: 5, r: 1.5 }, { x: 693.9, z: -424.4, r: 1 } /* Laterne an der Kreiselausfahrt Sternstraße */); const auf = this.ctx.furniture?.frei?.(L); if (auf) this.raeumen.push(auf);
  }
  _karten() {
    const T = this._teil('karten', { x: 0, z: 0, r: 1e9 }); this.kn = this.karten.map((k) => { const S = this.satz(); S.bild('karte' + k.jahr, .74, .52, 0, 0, .007).bild('karte' + k.jahr, .74, .52, 0, 0, -.007, PI).k(.75, .53, .008, '#e9dcb8', 0, 0, 0); S.k(.045, .13, .05, '#b98f5c', -.16, .27, .006, 0, 0, .1).k(.045, .13, .05, '#b98f5c', .16, .27, .006, 0, 0, -.08); const m = S.netz(this.hell), r = new THREE.Mesh(new THREE.RingGeometry(.4, .56, 28).rotateX(-PI / 2), this.gold), g = new THREE.Group(); g.add(m, r); m.scale.setScalar(k.luft ? 1.5 : 1.3); r.visible = !k.luft; g.position.set(k.x, k.y, k.z); r.position.y = .03 - (k.luft || 1.12); g.rotation.y = k.h; g.visible = false; T.g.add(g); return { k, g, m, r, t: k.nr * 1.7, weg: -1 }; });
  }
  _bake() { return this._bakeG ??= (() => { const S = this.satz(); S.k(.42, .09, .5, '#2a2624', 0, .045, 0).k(.05, .3, .05, '#8d9294', 0, .2, 0); S.k(.25, 1, .02, '#e4e0d6', 0, .78, 0).bild('bake', .25, .98, 0, .78, .012, 0, 0).bild('bake', .25, .98, 0, .78, -.012, PI).k(.13, .11, .09, '#d98a2b', 0, 1.33, 0); const m = S.netz(this.stoff); this.weggeo = (this.weggeo ?? []).concat(m.geometry); return m.geometry; })(); }
  bake(x, z, h) { return new Kippding(this, this._bake(), x, z, h, .24, 1.35, { ton: 'metal' }); }
  _start() {
    // Reisegruppe nördlich der Linie, außerhalb der Kamera des Auftakts; drei Tauben daneben
    const T = this._teil('start', { x: -372, z: -20, r: 26, leute: [[0, -360.6, -24.6, 2.5, 'photo'], [1, -359.4, -25.6, 2.2, 'talk'], [2, -361.9, -26, 2, 'point'], [3, -358.2, -24.2, 2.6, 'idle']] }); this.tauben = [];
    for (const [x, z, h] of [[-365.2, -23.2, 1.2], [-364.3, -24, -2], [-366, -24.4, 2.8]]) { const S = this.satz(); S.kugel(.1, '#7d868f', 0, .15, 0, .82, .8, 1.45, 10).kugel(.055, '#4a5a66', 0, .27, -.12, 1, 1, 1, 8).k(.018, .018, .05, '#d9a441', 0, .265, -.185).k(.1, .015, .12, '#5a636c', 0, .16, .17, .2).k(.012, .1, .012, '#c0563f', .03, .05, 0).k(.012, .1, .012, '#c0563f', -.03, .05, 0); const m = S.netz(this.stoff), f = this.satz().k(.44, .012, .13, '#8b949c', 0, .2, -.01).netz(this.stoff); f.visible = false; m.add(f); T.g.add(m); this.tauben.push({ m, f, x, z, h, y: this.y(x, z), t: -1, p: random() * 5 }); }
    T.an = () => { for (const t of this.tauben) { t.t = -1; t.m.position.set(t.x, t.y, t.z); t.m.rotation.set(0, t.h, 0); t.m.visible = true; t.f.visible = false; } };
    T.tick = (dt) => { const p = this.pos, v = this.s.player.vehicle; for (const t of this.tauben) if (t.t < 0) { t.p += dt; const k = sin(t.p * 2.1); t.m.rotation.x = k > .55 ? (k - .55) * 1.1 : 0; if (hypot(p.x - t.x, p.z - t.z) < (v && abs(v.speed) > 2 ? 12 : 3.2)) { t.t = -t.p % .2 + .2; t.f.visible = true; this.ctx.audio.play('whoosh', { pos: t.m.position, vol: .25, rate: 1.6 }); } } else if (t.m.visible) { t.t += dt; const o = t.m.position; o.x += (-cos(t.h) * .6 - .7) * dt * 4; o.z += (sin(t.h) * .5 - .5) * dt * 4; o.y += (2 + t.t * 1.4) * dt; t.m.rotation.x = -.4; t.f.scale.x = .55 + abs(sin(t.t * 26)) * .75; t.f.rotation.z = sin(t.t * 26) * .5; if (t.t > 4) t.m.visible = false; } };
  }
  _altstadt() {
    const y = this.y(24.35, 5), S = this.satz().bei(24.35, y, 5); // Käthes Außengrill: halbe Tonne, Rost, sechs Würste, eine davon schwarz
    S.z(.3, .3, .82, '#23272a', 0, .74, 0, 0, PI / 2, PI / 2, 16).k(.86, .03, .62, '#8d9294', 0, .81, 0); for (const [a, b] of [[-.32, -.22], [.32, -.22], [-.32, .22], [.32, .22]]) S.k(.05, .62, .05, '#3a3f42', a, .31, b); for (let i = 0; i < 6; i++) S.form(new THREE.CapsuleGeometry(.03, .2, 4, 8).rotateX(PI / 2), i === 3 ? '#1c1512' : ['#9a5230', '#a85f36', '#8c4a26'][i % 3], -.3 + i * .12, .855, .02); S.k(.7, .04, .34, '#b88549', 0, .72, .56).z(.05, .05, .15, '#d9a441', -.2, .81, .56).z(.05, .05, .15, '#b5392b', -.06, .81, .56).k(.3, .03, .05, '#e8dcae', .16, .755, .56);
    const n = (q, seit) => this.linie.an(q, seit), leute = [[6, 322, 5, 'talk'], [8, 336, -4.6, 'phone'], [5, 366, 2.3, 'idle'], [4, 398, 2.05, 'photo'], [9, 419, -3.4, 'wave']].map(([i, q, seit, a]) => { const c = n(q, seit); return [i, c.x, c.z, c.h + (seit > 0 ? PI / 2 : -PI / 2), a]; });
    const T = this._teil('altstadt', { x: -10, z: -15, r: 95, leute, cols: [() => ({ type: 'box', x: 24.35, z: 5, w: .86, d: .8, rot: 0, y0: y - .3, y1: y + .85, kind: 'kulisse' })], kipp: [this.bake(14.3, -61.8, 1.2), this.bake(13.7, -66.2, 1), this.bake(41.4, -65.6, -1.25)] /* südlich von Kranz’ Wagen steht keine: Dort klemmte man rückwärts fest */ }); T.g.add(S.netz(this.stoff)); let q = 0;
    T.tick = (dt) => { if ((q -= dt) > 0) return; const p = this.pos, d = hypot(p.x - 24.35, p.z - 5); q = d < 45 ? .11 : d < 110 ? .25 : 1; if (d < 110) this.ctx.vehicles?.fx?.puff?.({ x: 24.35 + (random() - .5) * .5, y: y + .95, z: 5 + (random() - .5) * .3, vx: .25 + random() * .2, vy: .9 + random() * .5, vz: (random() - .5) * .3, life: 2.4, s0: .18, s1: 1.3, color: random() < .25 ? '#6b6660' : '#cfcac2', a: .26, drag: .5 }); };
  }
  _passage() {
    const T = this._teil('passage', { x: 29, z: -154, r: 95 }), L = this.satz(), S = this.satz(), y = (x, z) => this.y(x, z);
    for (const [art, seite, z] of FENSTERBILD) { const W = seite < 0 ? WEST : OST, x = wand(W, z), a = atan2(wand(W, z - 1.4) - wand(W, z + 1.4), 2.8), ry = seite < 0 ? PI / 2 + a : -PI / 2 + a, h = y(x - seite * .8, z); S.bei(x - seite * .06, h, z, ry).k(2.72, 2.1, .1, '#22272a', 0, 1.62, 0).k(2.72, .5, .12, '#3a4145', 0, .3, 0); L.bei(x - seite * .06, h, z, ry).bild('f:' + art, 2.56, 1.92, 0, 1.62, .056); }
    const mitte = (z) => (wand(WEST, z) + wand(OST, z)) / 2; for (const d of [-1.15, 1.15]) for (let z = -76; z > -228; z -= 6.4) { const x0 = mitte(z) + d, x1 = mitte(z - 5) + d; L.bei().form(new THREE.BoxGeometry(.12, .05, 5), '#fff3d6', (x0 + x1) / 2, 13.15, z - 2.5, 0, atan2(x1 - x0, -5) + PI, 0); } // Lichtbänder unter der Decke
    // Kübel, Aufsteller und Sockenständer stehen an der Wand, überall mehr als 1,4 m neben der Linie, und kippen um, wenn man es darauf anlegt
    const kuebel = this.satz(); kuebel.z(.36, .27, .5, '#8f5a3c', 0, .25, 0, 0, 0, 0, 14).z(.39, .39, .07, '#a56a47', 0, .49, 0, 0, 0, 0, 14); for (let i = 0; i < 11; i++) { const a = i * 2.4, r = .08 + (i % 4) * .06; kuebel.kugel(.13, ['#5f8a4a', '#4f7a40', '#6f9a55'][i % 3], cos(a) * r, .62 + (i % 3) * .1, sin(a) * r, 1, .9, 1, 7); if (i % 2) kuebel.kugel(.055, ['#d9a441', '#c8788a', '#b5392b', '#f3ead6'][i % 4], cos(a) * (r + .06), .76 + (i % 3) * .08, sin(a) * (r + .06), 1, 1, 1, 6); }
    const auf = this.satz(); auf.k(.7, 1.04, .03, '#8a5a2e', 0, .53, .13, -.2).k(.7, 1.04, .03, '#8a5a2e', 0, .53, -.13, .2).bild('aufsteller', .62, .94, 0, .54, .15, 0, -.2).bild('aufsteller', .62, .94, 0, .54, -.15, PI, -.2);
    const st = this.satz(); st.z(.3, .34, .05, '#3a3f42', 0, .025, 0).z(.025, .025, 1.55, '#8d9294', 0, .8, 0); for (let e = 0; e < 3; e++) { st.form(new THREE.TorusGeometry(.27, .012, 5, 18).rotateX(PI / 2), '#8d9294', 0, .74 + e * .38, 0); for (let i = 0; i < 7; i++) { const a = i * .9 + e, f = ['#b5392b', '#3f6fa8', '#d9a441', '#1f5a58', '#c8788a'][(i + e) % 5]; st.k(.09, .22, .035, f, cos(a) * .28, .62 + e * .38, sin(a) * .28, 0, -a).k(.09, .06, .12, f, cos(a) * .31, .52 + e * .38, sin(a) * .31, 0, -a + PI / 2); } }
    const gK = kuebel.netz(this.stoff).geometry, gA = auf.netz(this.stoff).geometry, gS = st.netz(this.stoff).geometry; this.weggeo = [...(this.weggeo ?? []), gK, gA, gS]; const w = (z, d) => d < 0 ? wand(WEST, z) - d : wand(OST, z) - d; // d < 0: von der Westwand, d > 0: von der Ostwand
    const socken = (k) => { const fx = this.ctx.vehicles?.fx, o = k.m.position; for (let i = 0; i < 14; i++) fx?.puff?.({ x: o.x, y: o.y + 1, z: o.z, vx: (random() - .5) * 6 + k.dx * 4, vy: 2 + random() * 3.4, vz: (random() - .5) * 6 + k.dz * 4, life: 1.5, s0: .12, s1: .1, color: ['#b5392b', '#3f6fa8', '#d9a441', '#1f5a58', '#c8788a'][i % 5], a: 1, g: 9, drag: .7 }); };
    T.kipp = [...[-97, -118.5, -144, -167, -185, -216].map((z) => new Kippding(this, gK, w(z, -.5), z, z, .36, .8, { ton: 'stone' })), ...[[-107, .5], [-125, -.55], [-187, .5]].map(([z, d]) => new Kippding(this, gA, w(z, d), z, .12 * sign(d), .32, 1, {})), new Kippding(this, gS, w(-115.6, -.62), -115.6, .4, .32, 1.6, { ton: 'metal', fx: socken })];
    T.leute = [[7, w(-109.5, -.7), -109.5, -PI / 2, 'point'], [10, w(-136, .7), -136, PI / 2, 'phone'], [0, w(-178, -.75), -178, -PI / 2, 'photo'], [11, w(-209, -.7), -209, -PI / 2, 'idle']];
    // Schiebetüren: zwei Glasflügel je Ende, die ganz in der Wand verschwinden; kein Körper
    this.tueren = TUER.map((d) => {
      const [ax, az] = d.a, [bx, bz] = d.b, b = hypot(bx - ax, bz - az), ry = atan2(-(bz - az), bx - ax), x = (ax + bx) / 2, z = (az + bz) / 2, h = y(x, z), oben = d.decke - h, tuer = min(2.9, oben - .7), g = new THREE.Group(); g.position.set(x, h, z); g.rotation.y = ry; T.g.add(g);
      S.bei(x, h, z, ry).k(b, .34, .2, '#22272a', 0, tuer + .17, 0).bild('tor', 3.2, .32, 0, tuer + .17, .102).bild('tor', 3.2, .32, 0, tuer + .17, -.102, PI).k(b, .1, .14, '#22272a', 0, oben - .05, 0); for (const q of [-1, 1]) S.k(.1, oben, .16, '#22272a', q * (b / 2 - .05), oben / 2, 0); const gl = new THREE.Mesh(new THREE.PlaneGeometry(b, oben - tuer - .4), this.glas); gl.position.y = (oben + tuer + .3) / 2; g.add(gl);
      const f = b / 2, fl = [-1, 1].map((q) => { const n = this.satz(); for (const v of [-1, 1]) n.k(.07, tuer, .06, '#30373a', v * (f / 2 - .035), tuer / 2, 0); n.k(f, .09, .06, '#30373a', 0, .045, 0).k(f, .07, .06, '#30373a', 0, tuer - .035, 0).k(f - .1, .05, .05, '#8d9294', 0, 1.05, 0).bild('schieben', .9, .27, 0, 1.5, .034).bild('schieben', .9, .27, 0, 1.5, -.034, PI); const m = n.netz(this.stoff), s = new THREE.Mesh(new THREE.PlaneGeometry(f - .1, tuer - .12), this.glas); s.position.y = tuer / 2; m.add(s); g.add(m); return { m, q }; });
      return { ...d, x, z, f, fl, auf: 0, will: false };
    });
    T.g.add(S.netz(this.stoff), L.netz(this.leucht, false)); T.an = () => { for (const d of this.tueren) { d.will = false; d.auf = 0; } };
    T.tick = (dt) => { const p = this.pos; for (const d of this.tueren) { const n = hypot(p.x - d.x, p.z - d.z), will = n < 22 || d.will && n < 25; if (will !== d.will) { d.will = will; this.ctx.audio.play('whoosh', { pos: { x: d.x, y: p.y + 1.5, z: d.z }, vol: .4, rate: will ? .8 : .7 }); this.ctx.bus.emit('mission:tuer', { auf: will, wo: d.wo }); } d.auf += klemm((will ? 1 : 0) - d.auf, -dt * 1.1, dt * 2.4); const e = glatt(0, 1, d.auf); for (const { m, q } of d.fl) m.position.x = q * (d.f / 2 + e * (d.f - .03)); } };
  }
  _versteck() {
    const T = this._teil('versteck', { x: 135, z: -262, r: 60 }), S = this.satz(), f = ['#8a7a2e', '#a8602c', '#c0913a', '#7a5a2c', '#6f7d34']; let q = 7; const r = () => (q = q * 16807 % 2147483647) / 2147483647; // Laub unter den Bäumen, nur am Rand der Fahrbahn dicht
    for (let i = 0; i < 130; i++) { const c = this.linie.an(792 + r() * 40, (r() < .5 ? -1 : 1) * (1.2 + r() ** .7 * 4.2)); S.form(new THREE.CircleGeometry(.07 + r() * .08, 5).scale(1, .62, 1), f[i % 5], c.x, this.y(c.x, c.z) + .015 + r() * .02, c.z, -PI / 2 + (r() - .5) * .5, r() * 6); } T.g.add(S.netz(this.stoff, false)); this.enten = [];
    for (const [x, z, h, k] of [[147.4, -254.6, -2, '#2f6b48'], [146.4, -255.7, -1.4, '#8a6a45']]) { const n = this.satz(), p = this.platz(x, z, .3, 4), leib = k === '#2f6b48' ? '#a39d92' : '#94744c'; n.kugel(.13, leib, 0, .2, 0, .9, .8, 1.5, 10).kugel(.1, '#6b4a34', 0, .22, -.13, .95, .9, 1, 8).z(.03, .045, .14, k, 0, .32, -.16, -.2).kugel(.062, k, 0, .4, -.19, 1, .95, 1.1, 8).k(.05, .018, .08, '#d9a33a', 0, .385, -.275).k(.09, .04, .12, '#e8e2d2', 0, .25, .2, .35).k(.02, .12, .02, '#d9702b', .05, .06, 0).k(.02, .12, .02, '#d9702b', -.05, .06, 0); const m = n.netz(this.stoff); m.position.set(p.x, this.y(p.x, p.z), p.z); m.rotation.y = h; T.g.add(m); this.enten.push({ m, y: m.position.y, t: random() * 6, h }); }
    let ruf = 3; T.an = () => { ruf = 3; }; T.tick = (dt) => { const p = this.pos, v = this.s.player.vehicle, nah = hypot(p.x - 152, p.z + 246) < 26; for (const e of this.enten) { e.t += dt; const a = atan2(-(p.x - e.m.position.x), -(p.z - e.m.position.z)); if (nah) e.h += atan2(sin(a - e.h), cos(a - e.h)) * min(1, dt * 2); e.m.rotation.y = e.h; e.m.rotation.x = max(0, sin(e.t * 1.3) - .7) * 1.6; e.m.position.y = e.y; } if (nah && (!v || abs(v.speed) < .6) && (ruf -= dt) < 0) { ruf = 5 + random() * 5; this.ctx.audio.play('duck', { pos: this.enten[0].m.position, vol: .35 }); } };
  }
  /** Blitzer mit handgeschriebener Bitte: Wer zu schnell ist, wird fotografiert. Genau das will Käthe hier */
  _verdacht() {
    const q = this.linie.an(BLITZER, 3.1), o = this.platz(q.x, q.z, .4, 1.6), h = q.h, y = this.y(o.x, o.z), T = this._teil('verdacht', { x: o.x, z: o.z, r: 12 }), S = this.satz(), l = this.linie.an(BLITZER - 11, 3.2), sch = this.platz(l.x, l.z, .2, 1.4), sy = this.y(sch.x, sch.z);
    S.bei(o.x, y, o.z, h).k(.56, .1, .5, '#4d5254', 0, .05, 0).k(.46, 1.5, .4, '#8b9094', 0, .85, 0).k(.5, .06, .44, '#5d6266', 0, 1.63, 0); for (const v of [.85, 1.25]) S.k(.34, .26, .03, '#14181a', 0, v, .205).kugel(.085, '#5f86a8', 0, v, .215, 1, 1, .5); S.k(.34, .1, .03, '#c22f22', 0, 1.5, .205);
    S.bei(sch.x, sy, sch.z, h).z(.035, .035, 2.7, '#8d9294', 0, 1.35, -.04, 0, 0, 0, 8).bild('dreissig', .62, .95, 0, 2.2, 0, 0, 0, true); T.g.add(S.netz(this.stoff));
    const b = this.blitz = new THREE.Mesh(new THREE.SphereGeometry(.5, 14, 10), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); b.position.set(o.x + sin(h) * .4, y + 1.25, o.z + cos(h) * .4); b.visible = false; T.g.add(b); this.blitzOrt = { x: o.x, z: o.z };
    T.cols = [() => ({ type: 'circle', x: o.x, z: o.z, r: .32, y0: y - 1, y1: y + 1.7, kind: 'kulisse' })]; let t = 9; T.an = () => { t = 9; b.visible = false; this.geblitzt = false; };
    T.tick = (dt) => {
      if (t < .6) { t += dt; const k = max(0, 1 - t / .5); b.visible = k > 0; b.scale.setScalar(1 + (1 - k) * 7); b.material.opacity = k; this.ctx.ui.vignette?.('mission-blitz', k > 0 ? { color: '#ffffff', strength: k * .8 } : null); }
      const v = this.s.player.vehicle, m = this.fahrt?.s ?? 0; if (this.geblitzt || !v || m < BLITZER - 11 || m > BLITZER + 6) return; const kmh = abs(v.speed ?? 0) * 3.6; if (kmh < 38 && m < BLITZER - 1) return; this.geblitzt = true; const zuSchnell = kmh >= 38; if (zuSchnell) { t = 0; this.ctx.audio.play('shutter', { pos: b.position, vol: 1 }); } this.ctx.bus.emit('mission:blitz', { kmh: Math.round(kmh), zuSchnell });
    };
  }
  _staffel() { // Winkende am Fahrbahnrand: rechts auf dem Grün zwischen Bordstein und Bäumen, links jenseits der Gegenspur
    const leute = [[5, 1950, 3.6], [8, 1957.5, 3.5], [6, 1968, 3.6], [0, 1976, -6.4], [9, 1986, 3.6], [7, 1990, 3.7], [1, 2004, -6.4], [10, 2012, 3.6], [2, 2025, 3.6], [4, 2046, 3.6], [11, 2066, 3.5], [3, 2084, 3.6]].map(([i, q, seit], n) => { const c = this.linie.an(q, seit); return [i, c.x, c.z, c.h + (seit > 0 ? 1.9 : -1.9), ['wave', 'clap', 'cheer', 'wave'][n % 4], true]; }); this._teil('staffel', { x: 676, z: -650, r: 90, leute });
    const T = this._teil('schilder', { x: 662, z: -940, r: 90 }), S = this.satz(), schild = (x, z, h, b, hh, unten, masten) => { const y = this.y(x, z), q = b * .5; S.bei(x, y, z, h).k(b + .06, hh + .06, .04, '#8d9294', 0, unten + hh / 2, -.03).bild('wegweiser', b, hh, 0, unten + hh / 2, 0); const c = []; for (const m of masten) { S.z(.045, .045, unten + hh, '#8d9294', m * q, (unten + hh) / 2, -.08, 0, 0, 0, 8); const a = x + cos(h) * m * q, e = z - sin(h) * m * q; c.push(() => ({ type: 'circle', x: a, z: e, r: .06, y0: y - 1, y1: y + unten + hh, kind: 'pfosten' })); } return c; };
    const v = this.linie.an(2283, 3.75); T.cols = [...schild(v.x, v.z, v.h, 2.1, 1.633, 1.5, [0]), ...schild(662.1, -984.6, .16, 3.5, 2.722, 1.3, [-.7, .7])]; T.g.add(S.netz(this.stoff)); // erst klein am Rand der Sternstraße, dann groß vor dem Kreisel
  }
  _baustelle() {
    const { x, z, h, breit: B, hoch: HH } = RAMPE, fx = -sin(h), fz = -cos(h), rx = cos(h), rz = -sin(h), y = max(this.y(x, z), this.y(x - fx * 3, z - fz * 3)) + .01, y2 = this.y(x + fx * 7, z + fz * 7), S = this.satz().bei(x, y, z, h), welt = (l, q) => [x + fx * l + rx * q, z + fz * l + rz * q];
    this.rampe.y = y; const holz = ['#c9a14c', '#c0953f', '#d0ab58', '#b98d3a', '#c79c48']; // Schaltafeln quer, darunter Holme und Böcke, Seiten rot-weiß
    for (let i = 0; i < 12; i++) { const a = i / 2, b = a + .5, w = atan2(hoch(b) - hoch(a), .5), l = hypot(.5, hoch(b) - hoch(a)); S.k(B + (i % 3 - 1) * .03, .05, l - .014, holz[i * 7 % 5], 0, hoch((a + b) / 2) - .026, 3 - (a + b) / 2, w); if (i > 1) for (const q of [-1, 1]) { S.k(.03, .2, .5, i % 2 ? '#c22f22' : '#f4f1e8', q * (B / 2 - .02), hoch((a + b) / 2) - .15, 3 - (a + b) / 2, w); } }
    for (const q of [-1.45, 0, 1.45]) for (const a of [2.2, 3.6, 5, 5.85]) { const t = hoch(a) - .1; if (t > .1) S.k(.12, t, .12, '#6f5233', q, t / 2, 3 - a); } for (const a of [3.6, 5.85]) S.k(B - .2, .1, .06, '#7d5c3a', 0, hoch(a) * .45, 3 - a); for (let i = 0; i < 8; i++) S.k(B / 8, .09, .03, i % 2 ? '#f4f1e8' : '#c22f22', -B / 2 + B / 16 + i * B / 8, HH - .06, -3.01);
    for (const q of [-1, 1]) for (let i = 0; i < 4; i++) S.form(new THREE.CapsuleGeometry(.13, .3, 3, 8).rotateX(PI / 2).scale(1, .62, 1), i % 2 ? '#cbbd97' : '#bfae84', q * (B / 2 + .2), .09 + (i === 3 ? .15 : 0), 2.5 - (i === 3 ? .55 : i * .52)); // Sandsäcke am flachen Ende
    // Sandbett mit fünf halb versenkten Rohren quer. Die Höhe ist zugleich der befahrbare Körper: Wer zu kurz springt, rumpelt hindurch.
    const huelle = (l, q) => glatt(0, .9, l - SAND.ab) * glatt(0, 1.1, SAND.ab + SAND.lang - l) * glatt(0, .55, SAND.halb - abs(q)), beule = (l) => { let b = 0; for (const r of ROHR) { const d = (l - SAND.ab - r) / .3; b = max(b, exp(-d * d)); } return b; }, sand = (l, q) => huelle(l, q) * (.17 + .025 * sin(l * 5 + q * 3)), top = (l, q) => huelle(l, q) * (.17 + (abs(q) < 1.5 ? .15 * beule(l) : 0));
    const bett = new THREE.PlaneGeometry(SAND.halb * 2, SAND.lang, 12, 30).rotateX(-PI / 2), P = bett.attributes.position; for (let i = 0; i < P.count; i++) { const l = SAND.ab + SAND.lang / 2 - P.getZ(i), q = P.getX(i); P.setY(i, sand(l, q) - .015 + (y2 - y) * glatt(2, 7, l)); } bett.computeVertexNormals(); S.form(bett, '#d3b98a', 0, 0, -3 - SAND.ab - SAND.lang / 2);
    for (const r of ROHR) { const l = SAND.ab + r, yy = .32 - .42 + (y2 - y) * glatt(2, 7, l); S.form(new THREE.CylinderGeometry(.42, .42, 3, 18, 1, true).rotateZ(PI / 2), '#a7a49c', 0, yy, -3 - l).form(new THREE.CylinderGeometry(.47, .47, .22, 18).rotateZ(PI / 2), '#b3b0a8', 1.4, yy, -3 - l).form(new THREE.CircleGeometry(.36, 16).rotateY(-PI / 2), '#2a2a2a', -1.505, yy, -3 - l); }
    // Am Rand: Rohrstapel, Sandhaufen, Bagger, Absperrband
    const [sx, sz] = welt(9.5, 6.4), sy = this.y(sx, sz); S.bei(sx, sy, sz, h); for (const [a, b] of [[-.62, .5], [.62, .5], [0, 1.46]]) S.form(new THREE.CylinderGeometry(.5, .5, 3.2, 18, 1, true).rotateX(PI / 2), '#a7a49c', a * 1.02, b, 0).form(new THREE.CylinderGeometry(.42, .42, 3.21, 18, 1, true).rotateX(PI / 2), '#5a5852', a * 1.02, b, 0).form(new THREE.TorusGeometry(.5, .06, 6, 18), '#b3b0a8', a * 1.02, b, 1.55); S.k(2.8, .12, .16, '#7d5c3a', 0, .06, -1.1).k(2.8, .12, .16, '#7d5c3a', 0, .06, 1.1);
    const [hx, hz] = welt(1, -7.4), hy = this.y(hx, hz); S.bei(hx, hy, hz, h); for (const [a, b, r, k] of [[0, 0, 1.7, .62], [1.3, -.5, 1.1, .55], [-1.2, .5, 1.15, .6]]) S.form(new THREE.ConeGeometry(r, r * k * 1.5, 14, 3), '#cdb27f', a, r * k * .7, b); S.k(.05, 1.3, .05, '#8a5a2e', .5, 1.15, .3, .3, 0, .35).k(.26, .34, .03, '#54585c', .27, .56, .1, .3, 0, .35);
    this._bagger(S, 795, -1017, h - .5); const band = (l0, q0, l1, q1) => { const [a, b] = welt(l0, q0), [c, d] = welt(l1, q1), n = max(2, Math.round(hypot(c - a, d - b) / .5)), ry = atan2(-(d - b), c - a), Y = this.y((a + c) / 2, (b + d) / 2); S.bei(); for (const [X, Z] of [[a, b], [c, d]]) S.z(.025, .025, 1.05, '#c22f22', X, this.y(X, Z) + .5, Z, 0, 0, 0, 6); for (let i = 0; i < n; i++) { const t = (i + .5) / n, lo = 4 * t * (1 - t) * .09; S.k(hypot(c - a, d - b) / n, .075, .006, i % 2 ? '#f4f1e8' : '#c22f22', a + (c - a) * t, Y + .98 - lo, b + (d - b) * t, 0, ry); } };
    band(-9, -5.3, 1, -5.2); band(1, -5.2, 12, -5.2); band(5, 4.9, 14, 4.8); const [bx, bz] = welt(-24, 3.4), by = this.y(bx, bz); S.bei(bx, by, bz, h).z(.04, .04, 2.3, '#8d9294', 0, 1.15, -.05, 0, 0, 0, 8).bild('baustelle', .92, .82, 0, 1.95, 0).k(.94, .84, .02, '#8d9294', 0, 1.95, -.015);
    const leute = [[1, ...welt(-1, 5.7)], [2, ...welt(.4, 6.1)], [5, ...welt(12, -6.6)]].map(([i, a, b], n) => [i, a, b, n < 2 ? h + PI / 2 : h - PI / 2, ['photo', 'talk', 'arms'][n]]), eckP = (l, q) => welt(l, q), box = (l, q, w, d, H) => () => { const [a, b] = welt(l, q); return { type: 'box', x: a, z: b, w, d, rot: h, y0: y - 1, y1: y + H, kind: 'kulisse' }; }, poly = (l0, l1, b, o) => () => ({ type: 'poly', pts: [...eckP(l0, -b), ...eckP(l0, b), ...eckP(l1, b), ...eckP(l1, -b)], walkable: true, ...o });
    const lq = (X, Z) => [(X - x) * fx + (Z - z) * fz, (X - x) * rx + (Z - z) * rz], T = this._teil('baustelle', { x: 795, z: -1006, r: 45, leute, cols: [poly(-3, 3, B / 2, { y0: y - 1, y1: y + HH, kind: 'rampe', top: (X, Z) => y + hoch(lq(X, Z)[0] + 3) }), poly(3 + SAND.ab, 3 + SAND.ab + SAND.lang, SAND.halb, { y0: y - 1, y1: y + .5, kind: 'sand', top: (X, Z) => { const [l, q] = lq(X, Z); return y + top(l - 3, q) + (y2 - y) * glatt(2, 7, l - 3); } }), box(9.5, 6.4, 2.3, 3.4, 1.9), box(1, -7.4, 3.4, 2, .9), () => ({ type: 'box', x: 795, z: -1017, w: 2.3, d: 3.2, rot: h - .5, y0: y - 1, y1: y + 2.6, kind: 'kulisse' })], kipp: [this.bake(...welt(-3.2, -2), h), this.bake(...welt(-3.2, 2), h), this.bake(...welt(4.6, -2), h), this.bake(...welt(4.6, 2), h), this.bake(684.2, -1005.6, h), this.bake(683.8, -998.6, h)] });
    const g = this.ctx.vegetation; T.an = () => { this.flug = null; this.vorbei = false; T.frei ??= [-1.5, 2, 5.5, 9].map((l) => g?.clear?.(...welt(l, 0), 1.9)); }; T.aus = () => { for (const f of T.frei ?? []) f?.(); T.frei = null; }; T.g.add(S.netz(this.stoff)); this.lq = lq;
  }
  _bagger(S, x, z, h) {
    const G = '#e0a52b', D = '#2a2c2e', y = this.y(x, z); S.bei(x, y, z, h); for (const q of [-.85, .85]) { S.k(.42, .5, 2.5, D, q, .3, 0); for (const l of [-1.25, 1.25]) S.z(.25, .25, .42, D, q, .3, l, 0, 0, PI / 2, 12); for (const l of [-.8, 0, .8]) S.z(.15, .15, .45, '#6b6f72', q, .26, l, 0, 0, PI / 2, 10); }
    S.z(.55, .6, .22, '#3a3d40', 0, .66, 0).k(1.75, .7, 1.9, G, 0, 1.12, .28).k(1.6, .22, .5, '#c58d20', 0, 1.02, 1.3).k(.95, 1.25, 1.15, G, -.38, 2.0, -.2).k(.98, .72, .98, '#39474c', -.38, 2.14, -.22).k(1.02, .09, 1.25, D, -.38, 2.66, -.2).z(.05, .05, .5, D, .55, 1.7, .8, 0, 0, 0, 8);
    S.k(.26, .3, 2.1, G, .42, 2.05, -1.35, .62).k(.24, .28, 1.35, G, .42, 2.72, -2.7, -.28).k(.22, .26, 1.7, G, .42, 1.95, -3.62, -1.18).k(.09, .09, 1.3, '#b9bcbe', .42, 1.7, -1.35, .75).k(.8, .5, .55, D, .42, 1.0, -3.98, .35); for (let i = 0; i < 4; i++) S.k(.08, .16, .08, '#8d9294', .12 + i * .2, .7, -4.18, .4);
  }
  _schule() {
    const T = this._teil('schule', { x: 957, z: -1062, r: 40, leute: [[8, 946.4, -1066.4, -2.2, 'talk'], [9, 945.2, -1067, -1.6, 'idle'], [10, 946, -1068.2, -2.6, 'phone'], [11, 949.4, -1060.4, -2.3, 'wave'], [5, 966.6, -1068.4, .8, 'read'], [6, 965.4, -1054.4, 2.2, 'clap'], [7, 966.6, -1055.2, 2, 'talk'], [4, 975, -1058, 1.4, 'wave']] }), S = this.satz(), y = (x, z) => this.y(x, z);
    const seil = (a, b, durch, n, bei) => { let v = null; for (let i = 0; i <= n; i++) { const t = i / n, p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * t * (1 - t) * durch, a[2] + (b[2] - a[2]) * t]; if (v) { const l = hypot(p[0] - v[0], p[1] - v[1], p[2] - v[2]); S.k(.018, .018, l, '#6b6257', (p[0] + v[0]) / 2, (p[1] + v[1]) / 2, (p[2] + v[2]) / 2, -Math.asin((p[1] - v[1]) / l), atan2(p[0] - v[0], p[2] - v[2])); bei?.((p[0] + v[0]) / 2, (p[1] + v[1]) / 2, (p[2] + v[2]) / 2, atan2(-(p[2] - v[2]), p[0] - v[0]), i); } v = p; } };
    const bunt = ['#b5392b', '#d9a441', '#1f5a58', '#f3ead6', '#3f6fa8'], wimpel = (x, yy, z, ry, i) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.15, 0, 0, 0, -.4, .02, .15, 0, 0], 3)); g.computeVertexNormals(); S.form(g, bunt[i % 5], x, yy, z, (i % 3 - 1) * .16, ry); }; S.bei();
    // Bäume auf dem Vorplatz als Pfosten: Wimpel quer über die Einfahrt, zwei bemalte Bettlaken, wie sie zur Prüfungszeit an Schulen hängen
    const A = [951.2, y(951.2, -1056.6) + 4.5, -1056.6], B = [960.2, y(960.2, -1057) + 4.3, -1057], C = [969.4, y(969.4, -1060.6) + 4.4, -1060.6], D = [944, y(944, -1052.8) + 4.4, -1052.8]; seil(A, B, .55, 20, wimpel); seil(B, C, .5, 20, wimpel); seil(D, A, .35, 12);
    const laken = (n, a, b, t, w, hh, tief) => { const x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t, ry = atan2(-(b[2] - a[2]), b[0] - a[0]); S.bild(n, w, hh, x, a[1] + (b[1] - a[1]) * t - tief - hh / 2, z, ry, 0, true); }; laken('laken1', D, A, .5, 3.6, 1.7, .36); laken('laken2', B, C, .5, 3, 1.42, .53);
    // lange Bank für fünf
    const by = y(BANK.x, BANK.z); S.bei(BANK.x, by, BANK.z, 0); for (const q of [-.17, 0, .17]) S.k(3.7, .045, .14, '#a9773f', 0, .44, q); for (const q of [0, .17]) S.k(3.7, .13, .035, '#b88549', 0, .68 + q, -.31 - q * .15, -.12); for (const q of [-1.6, 0, 1.6]) S.k(.07, .44, .46, '#3a4145', q, .22, 0).k(.07, .58, .05, '#3a4145', q, .67, -.3, -.12);
    T.g.add(S.netz(this.stoff)); T.cols = [() => ({ type: 'box', x: BANK.x, z: BANK.z - .08, w: 3.7, d: .56, rot: 0, y0: by - .5, y1: by + .46, kind: 'bank' })];
    const zy = y(ZIEL.x, ZIEL.z), R = this.ring = new THREE.Group(), r1 = new THREE.Mesh(new THREE.RingGeometry(2.35, 2.75, 56).rotateX(-PI / 2), this.gold), r2 = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.55, 1.3, 48, 1, true), this.gold.clone()); r2.material.opacity = .08; this.gold2 = r2.material; r1.position.y = .09; r2.position.y = .7; R.add(r1, r2); R.position.set(ZIEL.x, zy, ZIEL.z); T.g.add(R); let t = 0, da = false, frei = null;
    T.an = () => { da = false; R.visible = true; frei ??= this.ctx.vegetation?.clear?.(BANK.x + .8, BANK.z - .4, 1.1); }; T.aus = () => { frei?.(); frei = null; }; // ein Baum steht genau auf der Bank: für die Dauer der Schlussszene weg
    T.tick = (dt) => { t += dt; const p = this.pos, v = this.s.player.vehicle, k = 1 + sin(t * 3) * .05; r1.scale.set(k, 1, k); r2.scale.y = .8 + sin(t * 3) * .2; if (!da && hypot(p.x - ZIEL.x, p.z - ZIEL.z) < 9 && (!v || abs(v.speed) < 1.5)) da = true; if (da || this.jetzt === 'mauer') R.visible = false; };
  }
  _mauer() { // Brotpapier, fünf Becher, ein Fettfleck Gemütlichkeit
    const T = this._teil('mauer', { x: 972, z: -1066, r: 25 }), y = this.y(BANK.x, BANK.z), S = this.satz().bei(BANK.x, y, BANK.z), becher = (x, h, z, um) => S.z(.04, .032, .11, PAPIER, x, h + .055, z, um ? PI / 2 : 0, um ? .7 : 0, 0, 10).z(.042, .042, .012, '#5a3a24', x, h + .11, z, um ? PI / 2 : 0, um ? .7 : 0, 0, 10).z(.041, .037, .045, SIEGEL, x, h + .055, z, um ? PI / 2 : 0, um ? .7 : 0, 0, 10);
    const pap = (x, h, z, r) => { const g = new THREE.PlaneGeometry(.34, .28, 5, 4).rotateX(-PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, abs(sin(p.getX(i) * 17 + r)) * .03 + abs(cos(p.getZ(i) * 14)) * .025); g.computeVertexNormals(); S.form(g, '#ded2b6', x, h, z, 0, r); }; pap(-.98, .465, .05, .4); pap(-.4, .02, .62, 1.3); becher(-.99, .465, -.12); becher(.33, .465, .12); becher(.99, .465, .02); becher(.75, .02, .55, true); becher(-1.62, .465, .05); T.g.add(S.netz(this.stoff));
  }

  // ---------------------------------------------------------------- Dinge für die Hand
  _dinge() {
    const T = (n, S, hang) => { const m = S.netz(this.trocken); m.name = 'mission:' + n; if (hang) m.userData.hang = true; this.dinge.set(n, m); return m; }, s = () => this.satz();
    const e = T('einladung', s().bild('einladung', .25, .354, -.085, .13, 0, 0, 0).k(.25, .354, .001, '#f1ecdd', -.085, .13, -.002)), d = new Satz(this.B).form(new THREE.CapsuleGeometry(.0145, .046, 4, 10).rotateZ(1.25), '#e6b48f', -.0215, -.0165, .011).form(new THREE.SphereGeometry(.009, 8, 6).scale(1.15, .85, .5), '#f3d3bb', -.043, -.0095, .0235).netz(this.trocken); e.add(d); e.userData.daumen = d; // Daumen liegt genau auf „10.10 Uhr“
    T('ausweis', s().bild('ausweis', .15, .095, 0, .045, .0015, 0, 0).bild('ausweis', .15, .095, 0, .045, -.0015, PI).k(.152, .097, .002, '#dfe6dc', 0, .045, 0));
    T('spickzettel', s().bild('zettel', .15, .21, 0, .1, .001, 0, 0).bild('zettel', .15, .21, 0, .1, -.001, PI));
    T('umschlag', s().k(.22, .11, .004, PAPIER, 0, .05, 0).k(.03, .03, .006, SIEGEL, .08, .08, .002));
    T('mettbroetchen', s().form(new THREE.SphereGeometry(.075, 16, 8, 0, 7, PI / 2, PI / 2).scale(1.25, .85, 1), '#c98d43', 0, .035, -.03).z(.09, .092, .012, '#ecd7a8', 0, .038, -.03, 0, 0, 0, 18).form(new THREE.CylinderGeometry(.082, .09, .026, 16), '#c9584f', 0, .055, -.03).form(new THREE.TorusGeometry(.03, .006, 5, 14).rotateX(PI / 2), '#f4eef0', .015, .071, -.025).form(new THREE.TorusGeometry(.022, .005, 5, 12).rotateX(PI / 2 + .2), '#f4eef0', -.035, .072, -.045).kugel(.008, '#5f8a4a', -.01, .073, .01).kugel(.007, '#5f8a4a', .04, .072, -.06));
    T('bratwurst', s().form(new THREE.CapsuleGeometry(.026, .19, 4, 10).rotateZ(PI / 2), '#8c4a26', 0, .062, -.02).form(new THREE.CapsuleGeometry(.04, .1, 4, 10).rotateZ(PI / 2).scale(1, .8, 1.15), '#d9a55c', 0, .03, -.02).k(.12, .012, .014, '#e0b83a', 0, .09, -.02, 0, .1).k(.13, .06, .09, PAPIER, 0, .0, -.02));
    T('handtasche', s().k(.31, .21, .12, '#7a2f36', 0, -.27, 0).k(.32, .1, .13, '#8b3a41', 0, -.19, 0).k(.05, .035, .012, MESSING, 0, -.235, .068).k(.05, .035, .012, MESSING, 0, -.235, -.068).form(new THREE.TorusGeometry(.095, .009, 6, 16, PI), '#5c2329', 0, -.14, .035).form(new THREE.TorusGeometry(.095, .009, 6, 16, PI), '#5c2329', 0, -.14, -.035), true);
    T('megafon', s().k(.03, .11, .035, '#2a2624', 0, -.02, 0).form(new THREE.CylinderGeometry(.035, .12, .26, 16, 1, true).rotateX(PI / 2), '#f1efe8', 0, .075, -.12).form(new THREE.TorusGeometry(.12, .009, 6, 18), SIEGEL, 0, .075, -.25).z(.045, .045, .09, SIEGEL, 0, .075, .05, PI / 2).k(.025, .02, .09, '#d98a2b', 0, .125, 0));
  }
  ding(name) { const m = this.dinge.get(name); if (!m) console.warn('[mission] Requisite fehlt:', name); return m ?? null; }

  // ---------------------------------------------------------------- Akte
  akt(name) {
    if (this.tot) return; const vor = this.jetzt; this.jetzt = name; if (!this.fertig) return;
    const T = { start: ['start'], altstadt: ['altstadt'], passage: ['passage'], versteck: ['versteck'], verdacht: ['verdacht'], staffel: ['staffel', 'schilder'], lindenfeld: ['schilder', 'baustelle'], schule: ['schule'], mauer: ['schule', 'mauer'], aus: [] }[name]; if (!T) { console.warn('[mission] Akt unbekannt:', name); return; }
    this.soll = new Set(name === 'aus' ? [] : ['karten', ...T]); if (name === 'altstadt' || name === 'passage') this.soll.add('altstadt').add('passage'); if (name === 'lindenfeld') this.vorbei = false; if (name !== vor || name === 'altstadt') this.jubelT = 0;
    for (const t of this.teile.values()) if (!this.soll.has(t.name) && t.steht && (name === 'aus' || !this._sichtbar(t))) this._ab(t);
    for (const n of this.soll) { const t = this.teile.get(n); if (t.steht) for (const k of t.kipp) if (k.t >= 0 && !this._nah(k, 30)) { this.fallen.delete(k); k.an(); } this._auf(t); } // Wiederholung: Umgefallenes steht wieder, sobald man nicht daneben ist
    if (name === 'altstadt' && hypot(this.pos.x + 380, this.pos.z + 22) < 60) this._auf(this.teile.get('start')); // „Von vorn“ beginnt ohne Auftakt, die Reisegruppe steht trotzdem da
    if (name === 'mauer') for (const q of this.leute) if (q.teil?.name === 'schule') this._frei(q); this._zeigKarten();
  }
  _sichtbar(t) { const p = this.pos, c = this.ctx.camera.position, d = min(hypot(p.x - t.x, p.z - t.z), hypot(c.x - t.x, c.z - t.z)); return d < t.r + 60; }
  _auf(t) {
    if (!t.steht) { t.steht = true; t.g.visible = true; t.koerper = t.cols.map((f) => this.w.addCollider(f())); for (const k of t.kipp) { if (!k.m.parent) t.g.add(k.m); k.an(); } t.an?.(); t.besetzt = new Set(); }
    for (const L of t.leute) this._besetze(t, L);
  }
  _besetze(t, [i, x, z, h, a, winkt]) { // Eine Figur zieht erst um, wenn ihr alter Platz außer Sicht ist
    const q = this.leute[i]; if (!q || t.besetzt.has(i) || this.jetzt === 'mauer') return; if (q.teil && q.teil !== t && this._nah(q, 70)) return; t.besetzt.add(i); const p = this.platz(x, z, .35, 3); if (p.eng) { q.teil = null; q.o.visible = false; return; } Object.assign(q, { teil: t, x: p.x, z: p.z, h, h0: h, y: this.y(p.x, p.z), weich: -1, still: a, winkt, guckt: false, jetzt: '' }); q.o.position.set(q.x, q.y, q.z); q.o.rotation.y = h; q.o.visible = true; q.p.lookAt(null); this._spiel(q, winkt ? 'idle' : a);
  }
  _nah(q, d) { const p = this.pos; return hypot(p.x - q.x, p.z - q.z) < d; }
  _spiel(q, a) { if (q.jetzt === a) return; q.jetzt = a; q.p.play(a); }
  _frei(q) { q.teil?.besetzt?.delete(q.i); q.teil = null; q.o.visible = false; }
  _ab(t) { t.steht = false; t.g.visible = false; for (const c of t.koerper ?? []) this.w.removeCollider(c); t.koerper = null; for (const k of t.kipp) { this.fallen.delete(k); k.aus(); } t.aus?.(); for (const q of this.leute) if (q.teil === t) this._frei(q); t.besetzt = null; }
  kartenNeu(nummern = []) { const n = new Set(nummern); for (const k of this.karten) k.da = n.has(k.nr); if (this.kn) { for (const q of this.kn) q.weg = -1; this._zeigKarten(); } }
  _zeigKarten() { for (const q of this.kn ?? []) q.g.visible = !q.k.da || q.weg >= 0; }
  punkt(name) {
    const ende = this.jetzt === 'schule' || this.jetzt === 'mauer', m = /^bank([1-5])$/.exec(name), P = { kaethe: ende ? [953.9, -1077.4, PI] : [-376, -14.5, 0], du: ende ? [957.5, -1068, .3] : [-374.6, -16.4, 2.51], bolle: ende ? [957.6, -1070.4, .1] : [-316.6, -10.4, 1.43], fahrzeug: ende ? [957, -1059, .2] : [-383, -21, 1.35], jona: [23.45, 5, -PI / 2], grill: [24.35, 5, 0], kalle: [783, -1003.2, 1.75], hausmeister: [951.9, -1080.2, PI - .2], zettel: [FALL.x, FALL.z, 0] };
    let q = m ? [BANK.x + (m[1] - 3) * .68, BANK.z + .02, PI] : P[name]; if (name === 'baum') return { x: FENSTER.x, y: FENSTER.y, z: FENSTER.z, h: FENSTER.h }; if (!q) { console.warn('[mission] Punkt fehlt:', name); q = [this.pos.x, this.pos.z, 0]; } return { x: q[0], y: this.y(q[0], q[1]), z: q[1], h: q[2] };
  }
  jubel(stark = 1) { this.jubelK = klemm(stark); this.jubelT = 1.2 + stark * 3.4; }

  // ---------------------------------------------------------------- Martin
  _martin() { if (this.s.martin) { this.M = this.s.martin; return; } this.M = this.s.martin = new Schwan(this.s); this.eigen = true; this.M.setVisible(false); }
  _plan(liste) { this.ablauf = liste.map(([t, f]) => ({ t: this.zeit + t, f })); }
  /** Wo Martin landet, wenn er den Zettel klaut: neben Käthe, wo Platz ist. seit > 0 = rechts vom Fahrzeug */
  klauOrt() { const k = this.s.figuren.get('kaethe'), q = k && !k.aus ? k.pos : this.pos, h = this.s.player.vehicle?.heading ?? this.s.player.heading ?? 0; for (const [l, r] of [[.1, 1.35], [.1, -1.35], [-1.3, .8], [1.4, 1]]) { const x = q.x - sin(h) * l + cos(h) * r, z = q.z - cos(h) * l - sin(h) * r; if (!this.w.collideCircle(x, z, .3, this.y(x, z)).hit) return { x, z, seit: r }; } return { x: q.x + 1.3, z: q.z, seit: 1 }; }
  /** Auftritt; Rückgabe erfüllt sich, wenn er vorbei ist. Überspringen setzt den Endzustand */
  martin(was) {
    const M = this.M, zettel = this.ding('spickzettel'); if (!M || this.tot) return Promise.resolve(); this.ablauf = []; this.begleit = null; this.faellt = null; const nimm = () => { for (const f of this.s.figuren.values()) for (const h of ['right', 'left']) if (f.person?.held?.[h] === zettel) f.hold(null, h); if (M.last !== zettel) M.trage(zettel); };
    if (was === 'weg') { M.pfadEnde(); M.setVisible(false); return Promise.resolve(); }
    if (was === 'klaut') return this.s.pending((ok) => {
      const k = this.s.figuren.get('kaethe'), q = k && !k.aus ? k.pos : this.pos, w = this.klauOrt(), y = this.y(w.x, w.z);
      M.trage(null); M.papier(false); M.setze({ x: w.x - 8, y: y + 4.2, z: w.z - 6, mode: 'fliegen', heading: atan2(-8, -6) }); M.fliege([{ x: w.x, y: y + .35, z: w.z }], { speed: 11, danach: 'gehen' }).then(() => { if (!this.tot) M.oben = false; }).catch(still);
      this._plan([[1, () => { M.pfadEnde(); M.mode = 'gehen'; M.oben = false; M.pos.set(w.x, y, w.z); M.dreh(q); M.zeig('zisch', .55); }], [1.35, () => { nimm(); this.ctx.audio.play('paper', { pos: M.pos, vol: .7 }); }], [1.6, () => { M.haltung = 'fressen'; this.ctx.audio.play('bite', { pos: M.pos, vol: .5 }); }], [2.25, () => { M.haltung = 'stolz'; this.ctx.audio.play('bite', { pos: M.pos, vol: .4, rate: 1.2 }); }], [3.3, () => { M.haltung = 'ruhig'; M.fliege([{ x: w.x - 7, y: y + 3, z: w.z - 5 }, { x: w.x - 24, y: y + 11, z: w.z - 20 }, { x: w.x - 60, y: y + 26, z: w.z - 60 }], { speed: 10, weg: true }).catch(still); }], [4.9, ok]]); return () => { this.ablauf = []; };
    }, (ok) => { nimm(); M.pfadEnde(); M.haltung = 'ruhig'; M.setVisible(false); ok(); });
    if (was === 'fliegt') return this.s.pending((ok) => { const p = this.pos, v = this.s.player.vehicle, h = v?.heading ?? 0; nimm(); M.setze({ x: p.x - cos(h) * 4.6 + sin(h) * 3, y: p.y + 1.6, z: p.z + sin(h) * 4.6 + cos(h) * 3, mode: 'fliegen', heading: h }); M.oben = true; M.rufe(.6); this.begleit = { t: 0, ok }; return () => { this.begleit = null; }; }, (ok) => { M.setVisible(false); ok(); });
    const sitz = () => { nimm(); M.setze({ x: FENSTER.x, y: FENSTER.y, z: FENSTER.z, heading: FENSTER.h, mode: 'gehen', haltung: 'stolz' }); M.oben = true; };
    if (was === 'fenster') { sitz(); return Promise.resolve(); }
    if (was === 'laesstfallen') return this.s.pending((ok) => { if (hypot(M.pos.x - FENSTER.x, M.pos.z - FENSTER.z) > 2 || M.aus) sitz(); M.zeig('zisch', .6); zettel.updateWorldMatrix(true, false); _v.setFromMatrixPosition(zettel.matrixWorld); M.last = null; this.g.attach(zettel); zettel.scale.setScalar(1.5); this.faellt = { t: 0, a: _v.clone(), ok }; return () => { this.faellt = null; }; }, (ok) => { M.last = null; this._liegt(); ok(); });
    console.warn('[mission] Martin kann nicht:', was); return Promise.resolve();
  }
  _liegt() { const z = this.ding('spickzettel'), p = this.punkt('zettel'); this.g.add(z); z.scale.setScalar(1.5); z.position.set(p.x, p.y + .025, p.z); z.rotation.set(-PI / 2 + .03, 0, .12, 'YXZ'); }

  // ---------------------------------------------------------------- Je Bild
  tick(dt) {
    if (this.tot || !this.fertig) return; this.zeit += dt; const p = this.pos, v = this.s.player.vehicle; if (this.warmT > 0 && (this.warmT -= dt) <= 0) { this.warm.children[0].geometry.dispose(); this.warm.removeFromParent(); }
    if ((this.uhr -= dt) < 0 && this.soll) { this.uhr = .4; for (const t of this.teile.values()) if (t.steht) { if (!this.soll.has(t.name) && !this._sichtbar(t)) this._ab(t); else if (this.soll.has(t.name)) { t.g.visible = t.r > 1e6 || this._sichtbar(t) || hypot(p.x - t.x, p.z - t.z) < t.r + 220; for (const L of t.leute) if (!t.besetzt.has(L[0])) this._besetze(t, L); } } }
    for (const t of this.teile.values()) if (t.steht && t.tick && this._sichtbar(t)) t.tick(dt); for (const k of this.fallen) if (!k.tick(dt)) this.fallen.delete(k);
    this._sammeln(p, v, dt); this._menschen(p, v, dt); this._springt(p, v, dt); this._schwan(p, v, dt); if (this.jubelT > 0) this.jubelT -= dt; this.alt.x = p.x; this.alt.z = p.z;
  }
  _sammeln(p, v, dt) {
    if (this.jetzt === 'aus') return; const ax = this.alt.x, az = this.alt.z, ux = p.x - ax, uz = p.z - az, q = ux * ux + uz * uz, sprung = q > 100; // auch zwischen zwei Bildern nichts verpassen, aber nicht beim Versetzen
    for (const n of this.kn) {
      const { k, g, m } = n; if (!g.visible) continue; n.t += dt; if (n.weg >= 0) { n.weg += dt; const e = min(1, n.weg / .55); m.position.y = e * 1.5; m.rotation.y = e * 9; m.scale.setScalar((k.luft ? 1.5 : 1.3) * (1 + e * .5) * (1 - e * e)); n.r.scale.setScalar(1 + e * 2.4); if (e >= 1) { n.weg = -1; g.visible = false; m.position.y = 0; m.rotation.y = 0; m.scale.setScalar(k.luft ? 1.5 : 1.3); n.r.scale.setScalar(1); } continue; }
      const dx = p.x - k.x, dz = p.z - k.z; if (dx * dx + dz * dz > 14400) continue; m.position.y = sin(n.t * 2) * .05; m.rotation.y = sin(n.t * 1.3) * .32; m.rotation.z = sin(n.t * 1.7) * .05;
      const t = q > .0001 && !sprung ? klemm(((k.x - ax) * ux + (k.z - az) * uz) / q) : 1, d = sprung ? hypot(dx, dz) : hypot(k.x - ax - ux * t, k.z - az - uz * t); if (d > 1.9 || this.s.player.locked && !v) continue; const boden = this.w.ground(p.x, p.z, p.y + .5, .3).y; if (k.luft ? !(p.y - boden > .45 && abs(p.y + .9 - k.y) < 2.1) : abs(p.y + 1 - k.y) > 2.4) continue;
      k.da = true; n.weg = 0; this.ctx.audio.play('paper', { vol: .6 }); const fx = this.ctx.vehicles?.fx; for (let i = 0; i < 10; i++) fx?.puff?.({ x: k.x, y: k.y, z: k.z, vx: (random() - .5) * 4 + (v?.vel?.x ?? 0) * .4, vy: 1 + random() * 2.5, vz: (random() - .5) * 4 + (v?.vel?.z ?? 0) * .4, life: .7, s0: .07, s1: .02, color: i % 2 ? '#ffd77a' : '#fff4d2', a: 1, g: 4, add: true, glow: 2 }); this.ctx.bus.emit('mission:karte', { nr: k.nr, jahr: k.jahr });
    }
  }
  _menschen(p, v, dt) {
    const sp = v?.vel ? hypot(v.vel.x, v.vel.z) : 0, fx = sp > .5 ? v.vel.x / sp : 0, fz = sp > .5 ? v.vel.z / sp : 0;
    for (const q of this.leute) {
      const t = q.teil; if (!t || !q.o.visible) continue; const dx = q.x - p.x, dz = q.z - p.z, d = hypot(dx, dz); if (d > 160) continue;
      if (q.weich >= 0) { q.weich += dt; const e = min(1, q.weich / .42); q.o.position.set(q.x + q.wx * glatt(0, 1, e), q.y + sin(PI * e) * .42, q.z + q.wz * glatt(0, 1, e)); if (e >= 1) { q.x += q.wx; q.z += q.wz; q.y = this.y(q.x, q.z); q.o.position.set(q.x, q.y, q.z); q.weich = -1; q.jetzt = ''; q.ruhe = 1.2; } }
      else if (sp > 2.2 && d < 26) { const f = dx * fx + dz * fz, s = dx * -fz + dz * fx, w = (v.dims?.w ?? .7) / 2 + .75; if (f > -.6 && f < 2.5 + sp * .62 && abs(s) < w) this._huepf(q, -fz * (s < 0 ? -1 : 1), fx * (s < 0 ? -1 : 1), w + .95 - abs(s)); }
      if (q.ruhe > 0) q.ruhe -= dt; const guckt = d < 30; if (guckt !== q.guckt) { q.guckt = guckt; q.p.lookAt(guckt ? { get x() { return p.x; }, get y() { return p.y + 1.2; }, get z() { return p.z; } } : null); }
      if (q.winkt || q.guckt && d < 14 && sp > 4) { const a = atan2(-(p.x - q.x), -(p.z - q.z)), da = atan2(sin(a - q.h), cos(a - q.h)); if (d < 60) q.h += da * min(1, dt * 3); } q.o.rotation.y = q.h;
      if (q.weich < 0 && !(q.ruhe > 0)) this._spiel(q, this.jubelT > 0 && this.jubelK > .1 && d < 90 ? this.jubelK > .6 && q.i % 2 ? 'cheer' : 'clap' : q.winkt ? d < 75 ? q.still : 'idle' : q.still); q.p.update(dt);
    }
  }
  _huepf(q, nx, nz, weit) { // zur Seite; steht da eine Wand, dann zur anderen
    const frei = (k) => !this.w.collideCircle(q.x + nx * k, q.z + nz * k, .3, q.y, 1.6, .5).hit; let k = weit; if (!frei(k)) k = frei(-k - 1.7) ? -k - 1.7 : frei(k * .5) ? k * .5 : 0; q.wx = nx * k; q.wz = nz * k; q.weich = 0; q.jetzt = 'jump'; q.p.play('jump', { once: true }); q.p.face?.('staunen', 2.5); this.ctx.audio.play(random() < .5 ? 'gasp' : 'whoosh', { pos: q.o.position, vol: .35 }); this.ctx.vehicles?.fx?.dust?.(q.x, q.y + .1, q.z, 0, 0, .5);
  }
  _springt(p, v, dt) {
    if (!this.lq || !v || !this.teile.get('baustelle').steht) { this.flug = null; return; } const [l, q] = this.lq(p.x, p.z), y = this.rampe.y, vor = (v.vel?.x ?? 0) * -sin(RAMPE.h) + (v.vel?.z ?? 0) * -cos(RAMPE.h), R = this.flug, luft = p.y - this.w.ground(p.x, p.z, p.y + .4, .3).y;
    if (!R && !this.vorbei && abs(q) < RAMPE.breit / 2 + .2 && l > 1.6 && l < 4.6 && p.y > y + .5 && vor > 2) { this.flug = { t: 0, luft: 0 }; return; }
    if (R) { R.t += dt; if (luft > .22) { R.luft += dt; R.x = p.x; R.z = p.z; } else if (l > 3.1 && (R.luft > .16 || R.t > .6)) { const [a] = this.lq(p.x, p.z), weite = max(0, a - 3); this.flug = null; this.vorbei = true; this.ctx.bus.emit('mission:rampe', { was: 'sprung', weite: +weite.toFixed(1) }); if (weite < SAND.lang + 1 && abs(q) < SAND.halb) this.staubT = .5; } else if (R.t > 5 || l < 0) this.flug = null; }
    else if (!this.vorbei && l > 4 && l < 18 && abs(q) < 9 && vor > 1) { this.vorbei = true; this.ctx.bus.emit('mission:rampe', { was: 'vorbei', weite: 0 }); } else if (this.vorbei && l < -12 && l > -60) this.vorbei = false;
    if (l > 3.4 && l < 3 + SAND.ab + SAND.lang && abs(q) < SAND.halb && luft < .1 && abs(v.speed) > 2 && random() < dt * 26) this.ctx.vehicles?.fx?.dust?.(p.x, p.y + .1, p.z, v.vel?.x ?? 0, v.vel?.z ?? 0, .9, '#cdb27f');
  }
  _schwan(p, v, dt) {
    const M = this.M; while (this.ablauf.length && this.ablauf[0].t <= this.zeit) { const a = this.ablauf.shift(); try { a.f(); } catch (e) { console.error('[mission] Martin', e); } }
    const B = this.begleit; if (B) { B.t += dt; const h = v?.heading ?? 0, k = glatt(0, .5, B.t), aus = B.t > 2.6 ? (B.t - 2.6) ** 2 * 7 : 0, x = p.x - cos(h) * (4.6 - 2.5 * k) - sin(h) * (-1.6 + 2.6 * k + aus * 1.3), z = p.z + sin(h) * (4.6 - 2.5 * k) - cos(h) * (-1.6 + 2.6 * k + aus * 1.3), y = p.y + 1.15 + sin(B.t * 5) * .1 + aus; M.pos.set(x, y, z); M.heading = h - .12; M.mode = 'fliegen'; if (B.t > 4.6) { this.begleit = null; M.setVisible(false); B.ok(); } }
    const Z = this.faellt; if (Z) { Z.t += dt; const z = this.ding('spickzettel'), e = min(1, Z.t / 3.1), b = this.punkt('zettel'), s = (1 - e) * .9; z.position.set(Z.a.x + (b.x - Z.a.x) * glatt(0, 1, e) + sin(Z.t * 4.2) * s, Z.a.y + (b.y + .025 - Z.a.y) * (e * .75 + e * e * .25), Z.a.z + (b.z - Z.a.z) * glatt(0, 1, e) + cos(Z.t * 3.1) * s * .5); z.rotation.set(-PI / 2 + cos(Z.t * 4.2) * .85 * (1 - e * e), Z.t * 1.4 * (1 - e), .12 + sin(Z.t * 4.2) * .5 * (1 - e), 'YXZ'); if (e >= 1) { this.faellt = null; this._liegt(); Z.ok(); } }
  }

  // ---------------------------------------------------------------- Ende
  weg() {
    if (this.tot) return; this.tot = true; for (const t of this.teile.values()) if (t.steht) this._ab(t); for (const f of this.raeumen) try { f(); } catch (e) { console.error('[mission] räumen', e); } this.raeumen = []; for (const q of this.leute) q.p.dispose(); this.leute = []; this.ablauf = []; this.begleit = this.faellt = null; if (this.eigen) { this.M?.dispose(); if (this.s.martin === this.M) this.s.martin = null; } this.M = null;
    for (const m of this.dinge.values()) { m.removeFromParent(); m.traverse((x) => x.geometry?.dispose()); } this.g.traverse((x) => { if (x.isMesh) x.geometry?.dispose(); }); for (const g of this.weggeo ?? []) g.dispose(); this.g.removeFromParent(); this.ctx.ui.vignette?.('mission-blitz', null); this.blitz?.material.dispose(); for (const m of [this.stoff, this.trocken, this.leucht, this.hell, this.glas, this.gold, this.gold2]) m?.dispose(); this.B.t.dispose(); this.B.c.width = this.B.c.height = 0; this.jetzt = 'aus';
  }
}
