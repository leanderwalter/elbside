// Weihnachtsmarkt: was wo steht. Reine Zahlen und Texte, ohne three.js (läuft auch in Node).
// Welt: x Ost, z Süd. Front einer Hütte ist lokal -z, rot wie object3d.rotation.y. Die Namen und Leute sind erfunden.
// Frei bleiben: Straße im Süden und Westen, Ostseite des Rathauses, die Gasse quer durch den Markt (Fahrlinie der Mission m1, z = 4 bis 11), Startpunkt der Schwalbe (-2, 14) mit Blick nach Norden,
// Käthes Eck samt Schlange, Startplätze der Minispiele, Rathausportal. Nachrechnen: pruefe() unten.
const PI = Math.PI, S = -.187, sued = (x) => 13.2 + (x + 23) * .19;
export const LUTHER = [-5.86, -7.78], MELANCHTHON = [-29.1, -8.42], KAETHE = { x: 21, z: 1.5, rot: 0 };
export const BAUM = { x: -17.6, z: -7.6, h: 13.2 }, PYRAMIDE = { x: 15.4, z: -7.2 }, KARUSSELL = { x: 7.6, z: 2.9, r: 3.5 }, BUEHNE = { x: 6.2, z: -15.4, rot: PI }, KRIPPE = { x: -22.9, z: -15.6, rot: PI + .35 }, TOR = { x: -2, z: 20.4, rot: S };
/** Riesenrad vor der Stadtkirche: Einstieg vorn (lokal -z, zur Pyramide), Radebene lokal x-y, Achse lokal z. r Radius bis zur Aufhängung der Gondeln, nabe Höhe der Achse, n Gondeln, deck Höhe des Podests; b, t, m Grundfläche (Breite, Tiefe, Mitte z).
 *  Es steht zwischen Pyramide und Straße; die Häuser im Osten beginnen erst bei x = 32. Höchster Punkt rund 25 m, die Türme dahinter sind gut doppelt so hoch wie die Dächer. */
export const RAD = { x: 22.9, z: -7.4, rot: PI / 2, r: 10.9, nabe: 13.45, n: 18, deck: .5, b: 9.2, t: 6, m: -.4 };
/** Farben: h Holz, d Dach, a Anstrich, bunt = farbige Lämpchen, form 0 Traufe vorn, 1 Giebel vorn, 2 Traufe mit Spitzgiebel */
const H = [['#b98552', '#6b4a36'], ['#8f5f3a', '#54463c'], ['#a5713f', '#7a3f30'], ['#7d543a', '#4d5a4c'], ['#c4935c', '#5d4537']];
/** ware bestimmt Auslage und Angebot. n: Name auf dem Schild, z: Zeile darunter, g/s: Grund und Schrift, a: Schriftart (0 Buch, 1 geschwungen, 2 Kreide, 3 schmal) */
export const HUETTEN = [
  // Südreihe West, Blick zur Gasse
  { x: -40.6, ware: 'santa', n: 'Sprechstunde beim Weihnachtsmann', z: 'Wünsche täglich 15 bis 18 Uhr · Ausreden nach Vereinbarung', g: '#8c1f22', s: '#fbe9c6', a: 0, h: 2, form: 1 },
  { x: -36.7, ware: 'socken', n: 'Socke sucht Socke', z: 'Wolle · Mützen · einzeln oder als Paar', g: '#24425e', s: '#f4ecd8', a: 2, h: 0, form: 0 },
  { x: -32.8, ware: 'kerzen', n: 'Kerzensache', z: 'Bienenwachs, gezogen und gegossen', g: '#e9d9b4', s: '#7a2f22', a: 1, h: 4, form: 2, k: '#a8762c' },
  { x: -28.9, ware: 'suppe', n: 'Suppkultur', z: 'Erbsensuppe · Gulasch · Löffel mit Pfand', g: '#2f4a3a', s: '#f2e2b0', a: 3, h: 1, form: 0 },
  { x: -25, ware: 'tassen', n: 'Nicht alle Tassen', z: 'Töpferei · ein paar im Schrank fehlen immer', g: '#54708a', s: '#fff6e2', a: 0, h: 3, form: 1 },
  { x: -21.1, ware: 'mandeln', n: 'Der Mandelsturm', z: 'gebrannte Mandeln, heiß aus dem Kessel', g: '#a3262c', s: '#ffe9bf', a: 1, h: 2, form: 2 },
  { x: -17.2, ware: 'raeucher', n: 'Zum Rauchmelder', z: 'Räuchermännchen · Nussknacker · Pustefix', g: '#3b2a20', s: '#f0c878', a: 0, h: 4, form: 0 },
  { x: -13.3, ware: 'gluehwein', n: 'Zur heißen Tasse', z: 'Glühwein · Kinderpunsch · heißer Apfel', g: '#6b1a2c', s: '#ffe2a6', a: 0, h: 1, form: 2 },
  // Mittelreihe, Rücken zum Baum
  { x: -29.2, reihe: 'm', ware: 'kakao', n: 'Kakao-Tisch', z: 'heiße Schokolade, leicht unordentlich', g: '#4a2c1e', s: '#f4d9b0', a: 2, h: 3, form: 0 },
  { x: -25.3, reihe: 'm', ware: 'honig', n: 'Summa summarum', z: 'Honig · Met · Fleiß', g: '#d9a036', s: '#3a2412', a: 0, h: 4, form: 1, k: '#5a3a1a' },
  { x: -21.4, reihe: 'm', ware: 'sterne', n: 'Sternstunde', z: 'Papiersterne mit Licht, von Hand gefaltet', g: '#1e2c52', s: '#ffe08a', a: 1, h: 1, form: 0 },
  { x: -17.5, reihe: 'm', ware: 'kreppel', n: 'Eine runde Sache', z: 'Kreppelchen, frisch und viel zu heiß', g: '#f0dcae', s: '#8c2f2a', a: 2, h: 0, form: 2, k: '#8c2f2a' },
  { x: -13.6, reihe: 'm', ware: 'wurst', n: 'Hier stehe ich und esse', z: 'Bratwurst vom Rost', g: '#2b2a28', s: '#f6d27a', a: 0, h: 2, form: 0 },
  // Südreihe Ost
  { x: 4.4, ware: 'puffer', n: 'Pufferzone', z: 'Kartoffelpuffer mit Apfelmus', g: '#c98a2e', s: '#2c1c12', a: 3, h: 1, form: 0 },
  { x: 8.3, ware: 'herzen', n: 'Herz über Kopf', z: 'Lebkuchen, beschriftet nach Laune', g: '#b8455a', s: '#fff1e4', a: 1, h: 4, form: 1 },
  { x: 12.2, ware: 'gluehwein', n: 'Glühwürmchen', z: 'Glühwein, Kinderpunsch, warme Hände', g: '#6e1f22', s: '#ffd98a', a: 1, h: 0, form: 2 },
  // vor dem Rathaus
  { x: -17, z0: -15.4, rot: PI, ware: 'stollen', n: 'Stollenbruch', z: 'Christstollen, auch der Kanten', g: '#e8dfcb', s: '#54372a', a: 0, h: 3, form: 0, k: '#8c2f2a' },
  { x: -13.1, z0: -15, rot: PI, ware: 'schafe', n: 'Schäfchen im Trockenen', z: 'Felle · Filz · ein echtes Schaf (nein)', g: '#52634a', s: '#f4ecd8', a: 2, h: 0, form: 1 },
  { x: 12.4, z0: -14.4, rot: PI, ware: 'spielzeug', n: 'Holzwurm & Söhne', z: 'Spielzeug, das ohne Akku kaputtgeht', g: '#b3392e', s: '#ffe9bf', a: 0, h: 4, form: 0 },
  { x: 16.3, z0: -14.4, rot: PI, ware: 'kugeln', n: 'Kugelrund', z: 'Christbaumschmuck aus Glas · bitte nicht mit dem Rucksack', g: '#234a42', s: '#f2dc9a', a: 1, h: 2, form: 2 },
  { x: 20.2, z0: -15.2, rot: PI, ware: 'kaese', n: 'Alles Käse', z: 'vom Hof, manchmal mit Meinung', g: '#e2b13c', s: '#3b2a16', a: 3, h: 1, form: 0, k: '#7a3a1e' },
  // Westrand
  { x: -43.6, z0: -13.2, rot: -PI / 2 - .04, ware: 'muetzen', n: 'Mütze Schlaf', z: 'Mützen · Schals · Wärmflaschen im Schafspelz', g: '#5b4a78', s: '#f4ecd8', a: 1, h: 0, form: 1 },
  { x: -43.7, z0: -9.3, rot: -PI / 2 - .04, ware: 'fisch', n: 'Schuppen 3', z: 'Räucherfisch und Backfisch', g: '#2c5a72', s: '#f6efdc', a: 3, h: 3, form: 0 },
  { x: -43.8, z0: -5.4, rot: -PI / 2 - .04, ware: 'fund', n: 'Fundbüro für linke Handschuhe', z: 'rechte bitte gegenüber abgeben · es gibt kein Gegenüber', g: '#d9cba8', s: '#3a4a63', a: 2, h: 1, form: 2, k: '#8c2f2a' },
  // standen am Ostrand, bis das Riesenrad kam: Insel im Westen und Nordreihe
  { x: -36, z0: -9.3, rot: PI / 2, ware: 'schwan', n: 'Schwan drüber', z: 'Postkarten · Martin für die Fensterbank', g: '#1f3f4a', s: '#ffffff', a: 1, h: 4, form: 0, k: '#f0a048' },
  { x: -27.6, z0: -15.6, rot: PI, ware: 'crepes', n: 'Crêpe de la Crêpe', z: 'dünn, heiß, aufgerollt', g: '#f1e2c4', s: '#a3322c', a: 1, h: 2, form: 2, k: '#a3322c' },
  // dazugekommen
  { x: 16.1, ware: 'langos', n: 'Langos, was geht', z: 'Knoblauch · Schmand · Käse · Abstand nach Gefühl', g: '#2f5a3a', s: '#fff1cf', a: 2, h: 3, form: 1, k: '#f6cf6a' },
  { x: -35.4, z0: -15.6, rot: PI, ware: 'feuerzange', n: 'Zuckerhut ab', z: 'Feuerzangenbowle · für Fahrer ohne Umdrehungen', g: '#7a1f16', s: '#ffd27a', a: 0, h: 1, form: 2, strasse: 1 },
  { x: -31.5, z0: -15.6, rot: PI, ware: 'handbrot', n: 'Hand drauf', z: 'Handbrot mit Käse und Schinken · passt in jede', g: '#ecdcb8', s: '#5a2f1c', a: 3, h: 4, form: 0, k: '#a3322c', strasse: 1 },
  { x: -43.9, z0: -1.5, rot: -PI / 2 - .04, ware: 'pilze', n: 'Champignon der Herzen', z: 'Pilzpfanne mit Knoblauch und Kräutern', g: '#5a4636', s: '#f6ead2', a: 1, h: 0, form: 0, k: '#cfe0a0', strasse: 1 },
  { x: -43.5, z0: -17.1, rot: -PI / 2 - .04, ware: 'handschuhe', n: 'Zehn Freunde', z: 'Handschuhe, paarweise · das Fundbüro ist neidisch', g: '#24506a', s: '#fbeecb', a: 0, h: 2, form: 2, strasse: 1 },
  { x: -33.1, reihe: 'm', ware: 'schmalz', n: 'Fett gedruckt', z: 'Schmalzgebäck, frisch aus dem Kessel', g: '#f3e6c4', s: '#1f1b18', a: 0, h: 1, form: 1, k: '#8c2f2a' },
  { x: -36, z0: -5.4, rot: PI / 2, ware: 'flammkuchen', n: 'Flammende Rede', z: 'Flammkuchen · dünn, heiß, sofort zu Ende', g: '#1f3a4a', s: '#ffb95e', a: 1, h: 4, form: 0, k: '#f6ead2' },
].map((o, i) => { const m = o.reihe === 'm', z = o.z0 ?? (m ? .4 + (o.x + 29.2) * .13 : sued(o.x)), rot = o.rot ?? (m ? PI - .13 : S), [holz, dach] = H[o.h]; return { ...o, nr: i, zeile: o.z, z, rot, holz, dach, bunt: i % 5 === 3 }; });

/** Lichtmasten und Ketten dazwischen (Nummern) */
export const MASTEN = [[-42.6, 7.4], [-34.7, 9.4], [-26.9, 10.9], [-19.1, 12.4], [-10.2, 15.4], [-37.9, 1.2], [-35.2, -.9], [-23.35, 1.9], [-15.55, 2.9], [-10, 2.9], [2.2, 15.6], [13.9, 17.4], [16.4, 9.2], [2.6, -2.4], [12.4, -1.6], [17.4, -4], [10.2, -12.4], [-10.6, -16.6], [-38, -15.8], [-37.9, -2.9]];
export const KETTEN = [[0, 5], [5, 1], [1, 6], [6, 2], [2, 7], [7, 3], [3, 8], [8, 4], [4, 9], [10, 13], [10, 12], [11, 12], [12, 14], [13, 14], [14, 15], [15, 16], [13, 16], [18, 19], [19, 5]];
/** Stehtische, Feuerkörbe, Schneehaufen [x, z] */
export const TISCHE = [[5.6, 14.9], [8.4, 15.9], [11.4, 16], [9.9, 13.6], [-13.4, 11.9], [-16.4, 11.6], [-28.7, 9.3], [-23.4, 3.4], [-15.6, 4.3]], KOERBE = [[7, 13], [-15, 9.7], [-20.4, -12.2], [3.6, -9.8], [17.6, -10.6]];
/** kleine Tannen im Kübel [x, z, Höhe] */
export const TANNEN = [[-6.5, 19.7, 2.1], [2.5, 21.4, 2.1], [-9.9, -4.2, 1.9], [-1.9, -4.1, 1.9], [-9.9, -11.7, 1.7], [-1.9, -11.8, 1.7], [-32.8, -4.6, 1.9], [-25.3, -4.5, 1.9], [-25.4, -12.1, 1.7], [2.4, -13.4, 1.8], [-11.5, 12.7, 1.8], [3.4, 6.2, 1.6], [12.3, 6.4, 1.7], [17.6, -2, 1.6], [-41.6, -19.4, 2], [-41.6, 7.6, 1.8], [-20.4, -14.2, 1.7], [14.1, 21.9, 1.8]];
export const HAUFEN = [[-46.4, 1.2, .9], [-43.4, 10.6, .7], [-10.8, 17.6, .7], [1.6, 18.2, .9], [18.6, 19.6, .7], [-30.9, -1.6, .6], [-9, 1.6, .6], [-19.9, -17.4, .7], [23, -17, .8], [-45.2, -20.2, 1], [16.6, -.6, .6], [-14.8, -18.2, .7]];

/** Trampelpfade im Schnee [x0, z0, x1, z1]: vor den Buden, vom Tor zum Rathaus, rund um Baum und Karussell (höchstens 18, malt weihnachtsmarkt-pfade.js) */
export const PFADE = [[-42, 6.6, -12, 12.2], [-31, 3.4, -11.5, 5.9], [-11.5, 5.9, 3, 9.6], [3, 9.6, 19, 9.4], [3.6, 14.6, 17, 17.6], [-2, 21.4, -1.6, 9.8], [-1.6, 9.8, 1.4, -4], [1.4, -4, 3.6, -11.2], [3.6, -11.2, 20.4, -11.4], [18.8, -11.4, 18.8, -2.4], [-19.6, -12.2, -9.6, -11.8], [-9.6, -11.8, -11.6, 0], [-11.6, 0, -11.5, 5.9], [-40.6, -14.8, -40.8, -2.6], [-40.8, -2.6, -39.4, 7], [-40.6, -12.8, -19.6, -12.2], [1.6, 1.4, 7.6, 8.8], [12.8, 7.6, 13.4, .2]];

/** Wo gerade gespielt wird, weicht der Markt: Minispiel -> Kreise [x, z, r] oder { kreise, ketten: 1 = ohne Lichterketten }. 'alles' = der ganze Markt samt Lichterketten */
export const WEICHT = { turmsprung: { kreise: [[2, 7, 7], [22.9, -7.4, 5], [-25, -18.5, 5.5], [-17.5, -8, 5]], ketten: 1 }, helikopter: { kreise: [[-17.5, 4, 10]], ketten: 1 }, ballon: { kreise: [[-12, 5, 9]], ketten: 1 }, hochzeit: 'alles', reisegruppe: [[-43.4, -5.6, 7], [-41, 5, 3], [-49.5, -11.5, 3]], kaercher: [[11, -9.5, 7]], broetchen: [[21, 5, 5]] };

/** Grundfläche des Riesenrads als Kreise: Gestell, Podest mit Treppe und Rampe, Kassenhäuschen */
const radfuss = () => [[-3.4, .9, 1.7], [-1.1, .9, 1.7], [1.1, .9, 1.7], [3.4, .9, 1.7], [-1.6, -1.9, 1.5], [0, -1.9, 1.5], [1.6, -1.9, 1.5], [3.7, -2.7, .75], [-5.2, -2.6, .75]].map(([u, v, r]) => ({ n: 'Riesenrad', x: RAD.x + u * Math.cos(RAD.rot) + v * Math.sin(RAD.rot), z: RAD.z - u * Math.sin(RAD.rot) + v * Math.cos(RAD.rot), r }));
/** Prüfung in Node: Abstand aller festen Dinge zu den freizuhaltenden Linien und Punkten. -> Liste der Verstöße */
export function pruefe(linie, punkte) {
  const D = [...HUETTEN.map((h) => ({ n: h.n, x: h.x, z: h.z, r: 1.75 })), { n: 'Baum', ...BAUM, r: 2.6 }, { n: 'Pyramide', ...PYRAMIDE, r: 2.3 }, { n: 'Karussell', ...KARUSSELL }, { n: 'Bühne', ...BUEHNE, r: 3.4 }, { n: 'Krippe', ...KRIPPE, r: 2.4 }, ...radfuss(), ...MASTEN.map(([x, z], i) => ({ n: 'Mast ' + i, x, z, r: .2 })), ...TISCHE.map(([x, z], i) => ({ n: 'Tisch ' + i, x, z, r: .5 })), ...KOERBE.map(([x, z], i) => ({ n: 'Korb ' + i, x, z, r: .45 })), ...HAUFEN.map(([x, z, r], i) => ({ n: 'Schnee ' + i, x, z, r })), ...TANNEN.map(([x, z], i) => ({ n: 'Tanne ' + i, x, z, r: .5 })), { n: 'Luther', x: LUTHER[0], z: LUTHER[1], r: 3.4, fest: 1 }, { n: 'Melanchthon', x: MELANCHTHON[0], z: MELANCHTHON[1], r: 3.5, fest: 1 }, { n: 'Käthe', ...KAETHE, r: 2.1, fest: 1 }], aus = [];
  for (const d of D) { for (const p of punkte) { const w = Math.hypot(d.x - p.x, d.z - p.z) - d.r - p.r; if (w < 0) aus.push(`${d.n} an ${p.n}: ${w.toFixed(2)}`); } for (let i = 0; i + 3 < linie.length; i += 2) { const ax = linie[i], az = linie[i + 1], ex = linie[i + 2] - ax, ez = linie[i + 3] - az, t = Math.max(0, Math.min(1, ((d.x - ax) * ex + (d.z - az) * ez) / (ex * ex + ez * ez))), w = Math.hypot(d.x - ax - ex * t, d.z - az - ez * t) - d.r; if (w < 1.5 && !d.fest) { aus.push(`${d.n} an der Linie: ${w.toFixed(2)}`); break; } } }
  for (let i = 0; i < D.length; i++) for (let j = 0; j < i; j++) { const a = D[i], b = D[j], w = Math.hypot(a.x - b.x, a.z - b.z) - a.r * .92 - b.r * .92; if (w < (a.r > 1.7 && b.r > 1.7 ? .25 : .1) && !(a.fest && b.fest) && !(a.n === b.n)) aus.push(`${a.n} an ${b.n}: ${w.toFixed(2)}`); } return aus;
}
