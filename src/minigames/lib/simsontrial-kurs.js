// Die Strecke des Elbwiesen-Trials als Daten: Linienzug, Kreise, Wippe, Hängebrücke, Fahnen (Startpunkte nach Sturz) und die Liste der Requisiten für die Grafik (simsontrial-bild.js).
const PI = Math.PI;
class Bauer {
  constructor() { this.x = -16; this.y = 0; this.p = [[-16, 0, 'gras']]; this.kreise = []; this.wippen = []; this.bruecken = []; this.wasser = []; this.fahnen = []; this.dinge = []; this.unter = []; }
  zu(dx, dy, belag = 'erde') { this.p.at(-1)[2] = belag; this.x += dx; this.y += dy; this.p.push([this.x, this.y, belag]); return this; }
  flach(l, belag = 'gras') { return this.zu(l, 0, belag); }
  /** weiche Welle hoch und runter */
  huegel(l, h, belag = 'erde') { const n = Math.max(8, Math.ceil(l / .3)), y = this.y; for (let i = 1; i <= n; i++) this.zu(l / n, y + h * (1 - Math.cos(i / n * 2 * PI)) / 2 - this.y, belag); return this; }
  /** weicher Übergang von flach zu flach */
  hang(l, dh, belag = 'erde') { const n = Math.max(6, Math.ceil(l / .3)), y = this.y; for (let i = 1; i <= n; i++) this.zu(l / n, y + dh * (1 - Math.cos(i / n * PI)) / 2 - this.y, belag); return this; }
  /** Rampe, unten weich, oben Kante */
  schanze(l, dh, belag = 'holz') { const n = Math.max(6, Math.ceil(l / .3)), y = this.y; for (let i = 1; i <= n; i++) { const t = i / n; this.zu(l / n, y + dh * t ** 1.55 - this.y, belag); } return this; }
  /** Kurve von Steigung s0 nach s1 (Kinderrutsche, Absprung, Landehang) */
  kurve(l, dh, s0, s1, belag = 'holz') { const n = Math.max(6, Math.ceil(l / .3)), y = this.y; for (let i = 1; i <= n; i++) { const t = i / n, q = t * t, k = q * t; this.zu(l / n, y + (k - 2 * q + t) * l * s0 + (3 * q - 2 * k) * dh + (k - q) * l * s1 - this.y, belag); } return this; }
  gerade(l, dh, belag = 'erde') { return this.zu(l, dh, belag); }
  kreis(x, y, r, art, belag) { this.kreise.push({ x, y, r, art, belag }); return this; }
  ding(art, x, o = {}) { this.dinge.push({ art, x, y: this.y, ...o }); return this; }
  /** unter Bauten (Holz, Stroh, Autos) liegt die Erde auf Höhe y */
  erde(x0, x1, y) { this.unter.push([x0, x1, y]); return this; }
  fahne(name, spruch) { this.fahnen.push({ x: this.x, name, spruch }); return this; }
}
export function baueKurs() {
  const b = new Bauer();
  b.flach(16).fahne('Start', 'Gas mit Gefühl. Nein, mit mehr Gefühl.'); b.ding('start', 1.2).flach(9);
  // 1 Einrollen
  b.huegel(5, .4).huegel(5, .55).flach(2.5).kreis(b.x, b.y + .02, .17, 'stamm', 'holz').flach(4.2).kreis(b.x, b.y + .05, .2, 'stamm', 'holz').flach(4).huegel(9, 1.35).flach(3);
  // 2 Reifen
  b.fahne('Reifen', 'Vorderrad leicht machen: A und Gas.').flach(3.5); for (let i = 0; i < 4; i++) { b.kreis(b.x, b.y - .1, .32, 'reifen', 'reifen').flach(1.75); } b.flach(2.2); for (let i = 0; i < 5; i++) { b.kreis(b.x, b.y - .06 + (i === 2 ? .12 : 0), .36, 'reifen', 'reifen').flach(.74); } b.flach(4.5).kreis(b.x, b.y + .06, .34, 'reifen', 'reifen').kreis(b.x + .67, b.y + .06, .34, 'reifen', 'reifen').flach(6);
  // 3 Treppe
  b.fahne('Amtstreppe', 'Barrierefrei ist was anderes.').flach(3.5); { const x = b.x, y = b.y; for (let i = 0; i < 6; i++) { b.zu(.03, .15, 'holz').zu(.03, .03, 'holz').zu(.56, 0, 'holz'); } b.ding('treppe', x, { y, n: 6, h: .18, t: .62 }); const px = b.x; b.zu(5.2, 0, 'holz'); b.ding('podest', px, { y, l: 5.2, h: 6 * .18 }); const qx = b.x; b.schanze(3.2, .55); b.ding('rampe', qx, { y, y0: 6 * .18, y1: 6 * .18 + .55, l: 3.2 }); b.erde(x - .02, b.x, y); b.zu(0, -.5, 'erde').zu(.9, -.08, 'erde').zu(5.2, -.55 - 6 * .18 + .58, 'erde'); } b.flach(7);
  // 4 Wippe
  b.fahne('Wippe', 'Drüber, warten, runter. In dieser Reihenfolge.').flach(6.5); { const x = b.x, h = .62, l = 2.7; b.wippen.push({ x, y: b.y + h, l, max: Math.asin((h + .03) / l) }); b.ding('wippe', x, { h, l }); } b.flach(3.4).fahne('Stammtisch', 'Fünf Stämme. Reserviert seit 1983.').flach(5.1); { const r = .24, y = b.y + .02; b.kreis(b.x, y, r, 'stamm', 'holz').kreis(b.x + .5, y, r, 'stamm', 'holz').kreis(b.x + 1.0, y, r, 'stamm', 'holz').kreis(b.x + .25, y + .33, r, 'stamm', 'holz').kreis(b.x + .75, y + .33, r, 'stamm', 'holz').ding('stapel', b.x + .5); } b.flach(5.9);
  // 5 Stammtisch steht oben hinter der Wippe; 6 Modder
  b.fahne('Modderloch', 'Schwung holen. Hose egal.').flach(4).hang(3.4, .85, 'erde').flach(1.4, 'erde').hang(2.6, -.8, 'erde'); { const x = b.x; b.flach(3.6, 'modder').kreis(b.x, b.y - .12, .3, 'stein', 'stein').flach(3.6, 'modder').huegel(2.4, .3, 'modder').flach(2.2, 'modder'); b.ding('modder', x, { l: b.x - x }); } b.hang(2.5, 1.1, 'erde').flach(1.2, 'erde').hang(4, -1.15, 'erde').flach(5);
  // 7 Trabis
  b.fahne('Trabi-Parade', 'Drei Trabis, ein Sprung. Die Besitzer wissen Bescheid. Einer.').flach(9); { const x = b.x, y = b.y; b.schanze(4.6, 1.5); b.ding('rampe', x, { y, y0: 0, y1: 1.5, l: 4.6 }); b.zu(0, -.5, 'holz').zu(.28, 0, 'gras'); for (let i = 0; i < 3; i++) { b.ding('trabi', b.x + .8, { y, nr: i }); b.zu(.06, .1, 'blech').zu(.1, .39, 'blech').zu(.08, .05, 'blech').zu(1.16, 0, 'blech').zu(.08, -.05, 'blech').zu(.1, -.39, 'blech').zu(.06, -.1, 'blech').zu(.12, 0, 'gras'); } const rx = b.x; b.zu(0, .45, 'holz').zu(5.4, -1.45, 'holz'); b.ding('rampe', rx, { y, y0: 1.45, y1: 0, l: 5.4 }); b.erde(x, b.x, y); } b.flach(9);
  // 8 Hängebrücke
  b.fahne('Hängebrücke', 'Wackelt nur, wenn man drauf ist.').flach(4).hang(3.4, .9, 'erde').flach(1.2, 'holz'); { const x0 = b.x, y = b.y; b.zu(.15, -2.1, 'erde').zu(9.7, 0, 'erde').zu(.15, 2.1, 'erde'); b.bruecken.push({ x0, x1: b.x, y0: y, y1: y, n: 14, hang: .4 }); b.wasser.push({ x0: x0 + .1, x1: b.x - .1, y: y - 1.0 }); b.ding('bruecke', x0, { l: b.x - x0, y, wasser: y - 1.0 }); } b.flach(1.2, 'holz').hang(3.6, -.9, 'erde').flach(6.5);
  // 9 Strohballen
  b.fahne('Strohballen', 'Bitte nicht rauchen. Du auch nicht, Schwalbe.').flach(4.5); { const x = b.x, y = b.y; for (const [h, l] of [[.38, 2.4], [.42, 2.4], [.44, 4.6], [.36, 2.6]]) { b.zu(.17, h * .62, 'stroh').zu(.2, h * .38, 'stroh').zu(l - .2, 0, 'stroh'); } b.ding('stroh', x, { y, stufen: [[.38, 2.57], [.42, 2.57], [.44, 4.77], [.36, 2.77]] }); b.zu(.12, -.12, 'stroh').zu(.04, -.5, 'stroh'); b.erde(x, b.x, y); b.zu(5.2, y - b.y, 'erde'); } b.flach(7.5);
  // 10 Waschbrett
  b.fahne('Waschbrett', 'Drei Wellen. Wer bremst, wird geschleudert.').flach(2.2); for (let i = 0; i < 3; i++) b.huegel(3.6, .55 + i * .08); b.flach(2.4);
  // 11 Elbschanze: Turm, steil hinunter, Absprung mit gut anderthalb Sekunden Luft, langer Landehang
  b.fahne('Elbschanze', 'Käthe legt die Zange weg. Mach was draus.').flach(3.4); { const y = b.y, h = 5; b.hang(8, h, 'erde'); const x = b.x; b.flach(1.2, 'holz').kurve(4.4, -2.09, 0, -0.95).gerade(1.4, -1.33, 'holz').kurve(2.3, -1.09, -0.95, 0).kurve(2.5, 1.13, 0, 0.9).gerade(1, 0.9, 'holz'); b.ding('schanze', x, { y, l: b.x - x, steil: .9 }); b.lippe = b.x; b.erde(x, b.x, y); b.zu(0, -.55, 'erde').kurve(4.5, -.1, .12, -.2, 'erde').kurve(9, y - b.y + .2, -.2, -.1, 'erde').kurve(2.2, y - b.y, -.1, 0, 'erde'); } b.flach(4.6); b.ziel = b.x; b.ding('ziel', b.x); b.flach(22);
  return { punkte: b.p, kreise: b.kreise, wippen: b.wippen, bruecken: b.bruecken, wasser: b.wasser, fahnen: b.fahnen, dinge: b.dinge, unter: b.unter, ziel: b.ziel, lippe: b.lippe };
}
