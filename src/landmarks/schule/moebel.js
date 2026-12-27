// Möbelbaukasten der Hundertwasserschule. Jede Funktion: name(b, x, y, z, rot = 0, o = {}) -> { plaetze, teile }.
//   b    Bau im Haussystem (oder eine Form, dann wird das Möbel Teil eines größeren). y = Boden (R.y), bei Dingen zum Hinstellen die Tischhöhe, bei hängenden die Decke.
//   rot  heading, in das die VORDERSEITE schaut (0 = Norden/−z, positiv = Westen). Stühle und Tische: Blickrichtung des Schülers. Wandmöbel (W): x, z = Punkt AUF der Wand, Rückseite dort, rot zeigt in den Raum. Alles andere: x, z = Mitte.
//   o    Angaben je Möbel (unten, mit Vorgabe); überall dazu: koll: false (ohne Kollider), seed (Spielart fest wählen, sonst nach Ort), beweglich: true (teile.* als eigene THREE.Group an b.extra, sonst fest eingebaut).
//   plaetze  [{ x, y, z, h, art, seat }] im System von b, h = heading; y ist der Boden, seat die Sitzhöhe. An H.platz weitergeben. Spieler: player.sit({ x, y: y + seat - .45, z, heading }) in Weltkoordinaten.
//   teile    { name: Group } mit userData.achse [x,y,z] (örtlich in der Gruppe). drehe(gruppe, winkel) stellt sie, 0 = wie gebaut. Zuklappen: Flügel + offen (.75) und teile.stuetze.visible = false, Klavier + 1.35; Skelett winkt mit etwa −2.
//   bild     Schlüssel für b.bild(…); ohne bild zeigt das Möbel einen einfachen Ersatz aus Flächen (Tafel leer, Periodensystem farbig, Pinnwand mit Zetteln).
// Gerechnet wird jede Fassung nur einmal (Form, moebel-form.js), danach kopiert: acht Tischreihen (16 Tische, 32 Stühle) kosten gemessen 10 bis 13 ms beim ersten Mal, danach etwa 4 ms. Nach jeder Reihe und jedem größeren Möbel yield.
// Farben: gedeckte Schulmöbelfarben aus moebel-form.js (F_, BUNT, GESTELL); Namen wie 'rot', 'gruen', 'blau' meinen diese Töne. Vorgabe: helle Platte, dunkelrotes Gestell, hellgraue Schale.
// Freiwillig: b.def('schatten', schattenStoff(), { noShadow: true }) schaltet weiche Flecken unter allen Möbeln ein (ein Aufruf je Raum, wirkt stark). b.ersatz = { papier: 'lack' } legt Stoffe zusammen.
//
// KLASSE (moebel-klasse.js)                                                                                         Dreiecke
//   schultisch       { w: 1.3 | .7, d, h: .74, farbe: 'rot'|'gruen'|'grau'|'schwarz'|'blau'|#, platte, kram }              106
//   schalenstuhl     { farbe, gestell: 'rot', h: .45, holz: false, art: 'sitz' }                                           100
//   stuhlAufTisch    { w, stuehle: 2, farbe } hochgestellt                                                                340
//   tischreihe       { n: 2 Tische, w, farbe | 'bunt', holz, kram, ranzen, jacken, hoch: false, zurueck: .5 } Plätze 'schueler'   ~700 je 2 Tische
//   stuhlreihe       { n: 8, abstand: .54, bogen: 0 } · stuhlstapel { n: 6 }                                              100 je Stuhl
//   lehrerpult       { w: 1.6, stuhl, kram, farbe: 'gruen' } Platz 'lehrer' sitzend und 'steh' daneben                    540
//   klapptafel W     { w: 2, h: 1.1, y: .85, fluegel: .5 (0 = plan), bild, bildL, bildR } ganze Breite 2·w                 230
//   whiteboard W     { w, h, y, bild } · leinwand W { w, h, hoch: 2.65, bild } · beamer { stange } y = Decke               ~200
//   pinnwand W       { w, h, y, zettel, bild } · wandkarte W { w, h, y, bild } gerolltes Lehrbild mit Holzleisten          ~100
//   regal W          { w: .95, h: 1.95, d: .34, faecher: 5, inhalt: 'buecher'|'ordner'|'keramik'|'kisten'|'gemischt'|'leer', farbe, k, dichte } 700 bis 1500
//   schrank W        { w: 1, h, d, farbe, tuer, schild } · spinde W { n: 5, reihen: 2, farben } · vitrine W { inhalt: 'pokale'|'keramik' }
//   garderobe W      { w: 1.8, haken: 7, voll: .75, bank } bis 2800 · papierkorb { art: 'papier'|'trio' } · waschbecken W { spiegel, schwamm, fliesen }
//   landkarte        { w, h, hoch, bild } am Ständer · globus { s: 1 } teile.kugel, y = Tischhöhe · uhr W { r, stunde } y = Mitte, teile.stunde/minute
//   tageslichtprojektor { wagen: true } = ohWagen · fernsehwagen { bild }
//   vorhang W        { w, h: 2.75, unten, offen: .55, seite: 0|-1|1, farbe } · jalousie W { w, h, zu: .7, farbe } y = Unterkante Öffnung · heizkoerper W { w, h, y }
//   feuerloescher W  { y, bild } · notausgang W { w, h, haengt: 0, pfeil: 1|-1|0, beidseitig, bild } y = Mitte
//   stehtisch { decke, vase } · bank { l, lehne } · sofa { sitze: 3, farbe } · sessel · teppich { w, d, art: 'spirale'|'rund'|'recht' } · zimmerpflanze { art: 'gummibaum'|'palme'|'bogenhanf'|'haenge'|'kaktus', h } · aquarium teile.fische
// FACH (moebel-fach.js)
//   labortisch       { w: 2.4, haehne: 2, becken, stuehle: 3, geraete: 'keine'|'chemie'|'bio'|'physik', lehrer } 700 bis 1900
//   abzug W · periodensystem W { bild } · skelett { hut } 3900, teile.arm · mikroskop · bunsenbrenner { an } · glaskolben { art: 'gruppe'|'erlenmeyer'|'rund'|'becher'|'zylinder'|'reagenz', farbe } · stativ { art: 'kolben'|'pendel' } · waage { art: 'digital'|'balken' }
//   computertisch    { n: 2, platz: .85, farbe, stuhl, bild } · monitor { bild } schaut nach vorn, y = Tischhöhe · serverschrank W
//   fluegel          teile.deckel, teile.stuetze, Spieler hinten · klavier W teile.deckel, Spieler davor · schlagzeug 2400 · gitarre { art: 'akustik'|'e'|'bass' } · verstaerker · notenstaender (Blatt schaut nach hinten)
//   teleskop         { h, steil } teile.rohr (Achse y), Platz am Okular hinten
// WERK (moebel-werk.js)
//   werkbank { w, schraubstoecke, werkzeug, wand } · toepferscheibe teile.scheibe · brennofen W { offen, an } · druckpresse teile.rad (Achse x) · staffelei { bild } · naehmaschine { tisch }
//   kicker 2050 · tischtennisplatte · turnmatten { art: 'stapel'|'boden'|'weich', n } · fahrrad { farbe, tief } 900 · fahrradstaender W { n, belegt } Räder reichen 1,7 m in den Raum
//   ausgabetheke { w, schalen } Gäste vorn, Küche hinten · herdblock { haube } · tablettwagen · mensatisch { l: 2.4, gedeck } mit zwei Bänken · kuechenzeile W · kuehlschrank W
//   schreibtisch { pc, lampe, stuhl } · buerostuhl teile.sitz · aktenschrank W { n, offen } · kopierer W · kaffeemaschine { art: 'filter'|'voll' } y = Tischhöhe · liege · erstehilfe W
// AULA (moebel-aula.js)
//   podest { w, d, h: .4, stufe: ['links','rechts','mitte'] } · rednerpult { bild } · keramiksaeule { h, r, art: 'rot'|'bunt' } · doppelstuetze { n: 2|3, h } · stoffwellen { l, b, n, tief } y = Aufhängung, verläuft quer zu rot
//   orgelwand W { w: 5, rohre: 36, masken: 8 } 5000 · mischpult { tisch } · traverse { l, n, farben } y = Decke · scheinwerfer { h } · maske(F, x, y, z, art, s) nur in Formen
export * from './moebel-klasse.js';
export * from './moebel-fach.js';
export * from './moebel-werk.js';
export * from './moebel-aula.js';
export { MOEBEL, setze, stueck, drehe, Form, schattenStoff } from './moebel-form.js';
