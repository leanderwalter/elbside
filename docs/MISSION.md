# Mission „Reife Leistung“: von der Schlosskirche zur Hundertwasserschule

Verbindliche Vorgabe für fünf Leute, die gleichzeitig bauen (A bis E, Abschnitt 11). Wer etwas anders braucht, ändert nicht die Schnittstelle, sondern schreibt es in seinen Schlussbericht. Bei Widerspruch gilt: Spielbarkeit vor Schönheit, Schlüsselzeilen vor Gags, fertig vor perfekt.

> **Stand nach dem Zusammenbau**: Die Mission läuft komplett, Notfassungen sind raus. Wo Text und Code abweichen, gilt der Code (`src/story/missionen/m1.js`): Der Auftakt ist gekürzt, in Schritt 4 steht ein Blitzer (s 1212, ab 38 km/h, Puls +16), Bolle kommt spätestens bei s 1440, im Versteck schaut die Kamera von vorn auf die beiden (`C.blick('lauer')`), Durchsage und Funk nennen das Fahrzeug, das wirklich fährt. Sie läuft in Sommer und Weihnachts-Edition. Wer aus einem Film losrollt, hat rund 140 m freie Straße. Solange sie läuft, schweigen fremde Meldungen und Marken; der Spielstand bleibt der von vor dem Start.
> **Nach der zweiten Prüfrunde** (Spannung, Neuling, Haltbarkeit): Bolle schießt aus Seitenstraßen (`F.schiesst`: vor dem Markt und in dem Augenblick, in dem er wieder da ist). Jeder Kniff bekommt eine Zeile von Käthe und einen Funkspruch von Kranz (`PROTOKOLL`), sie steht dafür am Straßenrand (`nische`). Vor dem Kreisel nur Fahrtwind, dann Satz, Musik, Auftrag und Marke zugleich. Nach der Rampe rennen alle vier zu Fuß hinterher (`rennen`, `C.blick('verfolgt')`), am Ziel geht der Hausmeister zuschließen. Ohne Käthe zählt kein Meter und kein Ziel („Hol Käthe ab.“). Wer überspringt, kommt an, bekommt aber Fleiß „befreit“, 5 € und keine Bestleistung.
> **Nach der dritten Runde** (Verfolger sichtbar): Ein Rückspiegel über dem Tacho, Blaulicht auf Wänden und Pflaster und Passanten, die nach hinten zeigen, halten Bolle im Bild (`src/story/mission-spiegel.js`, Abschnitt 6). „Lass Bolle herankommen.“ dauert nur noch wenige Sekunden. Fahrblicke beginnen nur, wenn die Kamera hinter dem Fahrer steht und vorn kein langsameres Fahrzeug im Weg ist.
> **Nach der Testfahrt** (Sommer und Weihnachten in Echtzeit mit Tasten gefahren): Im Versteck steht die Kamera gegenüber von Bolles Suchplatz, egal wie die Schwalbe parkt. Ein Sturz zählt nur einmal. „Ladenpassage“ bleibt als Marke stehen, bis man drin ist (Weg 526). Die Zeile zum Blitzer kommt sofort, die mit der Gabel nur, solange Bolle noch nicht da ist. Fahrblicke warten auch auf Gegenverkehr. Beim Wurf steht oben „Er wirft!“. Südlich von Kranz’ Wagen in der Jüdenstraße steht keine Bake mehr, dort klemmte man rückwärts fest. Mast und Kasten innen in der Kurve zur Geschwister-Scholl-Straße und die Laterne an der Ausfahrt zur Sternstraße sind während der Mission weg. Sobald Bolle „Ihr AUSWEIS!“ ruft, heißt der Auftrag „Weiter zur Sternstraße.“ Wer außen um die Rampe fährt und über den Sandhaufen hopst, gilt nicht als gesprungen. Nachstellen: `SHOT_LOCK=mission node tools/dran.mjs -- node .shots/mission/td.mjs --name x --ed sommer` (dazu `--halt wende` für die zweite Hälfte), dann `python3 .shots/mission/td-sicht.py x`.
> **Nach der Eckenrunde**: Eingang der Ladenpassage: goldene Pfeile auf dem Pflaster ab s 462, Leuchtschild „DURCHGANG“, Lichtteppich, eine Frau winkt neben der Tür, die Marke steht an der Tür. `einfaedeln()` in `m1.js` (nur Zweiräder, s 478 bis 520) bremst weich, dreht die Nase sanft zur Tür, verhindert Stürze und dreht frei, wer an der Wand hängt; Gegenlenken schaltet es fast ab. Der unsichtbare Pfosten in der Türöffnung und die Laterne daneben sind während der Mission weg. „Zurück auf die Strecke“ kommt nach 4 s, wenn man an einer Wand oder an einer Engstelle (`eng`) steht, sonst nach 14 s. Neue Zeilen: Socken (s 784, Kranz und Bolle) und Käthes Arm (Beginn Sternstraße). `platzImBild()` rückt die Fahrkamera von nahen Hauswänden weg. Nachstellen: `SHOT_LOCK=mission node tools/dran.mjs -- node .shots/mission/ek-fahrt.mjs --n 20 --saat 777` (20 schräge Anfahrten, echte Physik).
> **Nachfahren**: `await E.missionen.probe('schlosskirche-schule', { sek: 75, raffer: 9 })`, dazu `art: 'tapsig'`, `wagen: 'trabant'`, `halt: 'start' | 'kloster' | 'wende' | 'stern' | 'linden'`, `filme: true`.

- **Kennung**: `schlosskirche-schule` · **Titel**: „Reife Leistung“ · **Unterzeile**: „Käthe, 78, hat heute einen Termin.“
- **In einem Satz**: Käthe macht heute heimlich ihr Abitur, ihr rast quer durch Wittenberg vor Bolle davon, und kaum habt ihr ihn perfekt abgehängt, begreift ihr: Er wollte euch nur ihren **Ausweis** nachtragen. Ab jetzt müsst ihr so schnell wie möglich erwischt werden.
- **Dauer**: 6 bis 7 Minuten, davon rund 4½ gefahren. **Spielbar ab der ersten Minute** der freien Stadt, unabhängig von der Geschichte, beliebig oft.
- **Start**: goldene Marke am Schlossplatz (-379, -19.5), App „Aufträge“ im Telefon, `E.missionen.start('schlosskirche-schule')`.
- **Rückgrat**: *eine* Anzeige („Bolles Puls“) mit zwei Vorzeichen. Erst runter, dann rauf. Dieselben Fahrmanöver, umgekehrtes Ziel.

Übernommen aus den anderen Entwürfen: Kollegin Kranz, die auch auf der Flucht 50 fährt und blinkt; Versteck mit Suchspiel; Kolonne hinter der Schwalbe; Zeugnis statt Erfolgskarte. **Bewusst gestrichen**: Bachweg, Teichsprung, Treppe, Kreiseltrick, Wurstwurf, geheime Eskorte, freie Fahrt zur Elbe. Nicht wieder einbauen, bevor alles andere läuft.

Grenzen: Niemand wird verletzt, Leute hüpfen zur Seite. Kein Witz über Glauben, nur über den Zettel. Die Schule heißt nur „Hundertwasserschule“, die Passage nur „Ladenpassage“. Das Gedenkboot am Schwanenteich (273.8, -266.7) ist nie Kulisse und nie im Bild. Kein Name, Zeichen, Schriftzug, Klang oder Kartenlayout aus fremden Spielen.

## 1. Figuren

| id | Name | Rolle | Angaben für `s.npc` / Stimme |
|---|---|---|---|
| `kaethe` | Käthe, 78 | Mitfahrerin, redet die ganze Fahrt | vorhanden; guter Mantel, Handtasche |
| `du` | Du | Fahrer | vorhanden |
| `bolle` | Bolle | Verfolger, eigentlich Helfer | vorhanden |
| `jona` | Jona | steht am Grill, ruft an | vorhanden; am Telefon `art: 'telefon'` |
| `kranz` | Polizeimeisterin Kranz, 26 | drei Wochen im Dienst, alles nach Vorschrift | `{ name: 'Kranz', outfit: 'polizei', female: true, seed: 77, age: 26, height: 1.7, ton: 1.24, tempo: 1.2 }` |
| `kalle` | Kalle | Baustelle, redet fast nie | `{ name: 'Kalle', outfit: 'arbeiter', seed: 88, ton: .62, tempo: .7 }`, dasselbe Aussehen wie in `k1.js` |
| `hausmeister` | Hausmeister | öffnet die Schultür | `{ name: 'Hausmeister', outfit: 'arbeiter', seed: 58, age: 61, ton: .8, tempo: .85 }` |
| `uhr` | Bolles Uhr | sprechende Pulsuhr, Geschenk der Tochter | nur Stimme: `{ name: 'Bolles Uhr', ton: 1.6, tempo: 1.4 }`, Bild: Uhr mit Herzkurve |
| `durchsage` | Durchsage | Ladenpassage | nur Stimme: `{ name: 'Durchsage', ton: 1.35, tempo: .9 }`, Bild: Lautsprecher |
| `gast` | Stadtgast | Markt | `{ name: 'Stadtgast', outfit: 'tourist', seed: 140 }` |
| `martin` | Martin | frisst den Spickzettel, trägt ihn am Ende zurück | vorhanden (`s.swan`) |

## 2. Die Strecke (gerechnet)

Eine einzige Zahl `s` (Meter ab Start) ordnet alles: Zeilen, Kulisse, Verfolger, Zwischenhalte. Gesamtlänge **2.683 m**.

| Teil | s von | s bis | Was | engste Stelle |
|---|---|---|---|---|
| `schlossstr` | 0 | 296 | Schlossplatz, Schlossstraße, Kopfstein; Stadtbach 2,8 m links der Linie | 5,0 m |
| `markt` | 296 | 424 | Markt, vorbei an Käthes Eck (20, 9.5) | 3,0 m zwischen Ständen: freiräumen |
| `gasse` | 424 | 511 | Ostseite Rathaus bis Jüdenstraße | 5,0 m |
| `passage` | 511 | 673 | Ladenpassage, schnurgerade nach Norden | 3,4 m |
| `kloster` | 673 | 746 | Klosterstraße, Bürgermeisterstraße | 4,8 m |
| `versteck` | 746 | 830 | Mauerstraße, Bäume am Schwanenteich | 3,0 m: freiräumen |
| `zurueck` | 830 | 875 | denselben Weg zurück | 6 m |
| `buerger` | 875 | 1121 | Bürgermeisterstraße nach Norden | 5,8 m |
| `luther` | 1121 | 1428 | Lutherstraße nach Südosten | 6,8 m |
| `scholl` | 1428 | 1799 | Geschwister-Scholl-Straße, Kreisel (687, -415) | 7 m |
| `stern` | 1799 | 2351 | Sternstraße, 550 m geradeaus nach Norden | 7 m |
| `linden` | 2351 | 2397 | Kreisel Lindenfeld (653.5, -1003.5), rechts raus | 8,6 m |
| `schiller` | 2397 | 2663 | Schillerstraße nach Osten, Rampe bei s 2498 | 7,2 m |
| `schule` | 2663 | 2683 | Vorplatz der Schule | 7 m |

**Prüfstand.** Echte Schwalbenphysik mit Sozius in der vollen Welt (Häuser, Bäume, Hecken, Möbel, Wahrzeichen), in Node, **nicht im Browser und nicht von Hand gefahren**, ohne Verkehr und Passanten. Versteck bis Schule: 1.850 m in 154 s, höchstens 57 km/h, kein Hindernis. Start bis Versteck: 86 s. Dieses Stück fuhr der Probefahrer auf einer fast gleichen Linie bis ans Ziel. Danach streifte er bei (-331, -3) einen Poller vor der Jugendherberge; die Linie unten ist dort um 1,2 bis 1,5 m nach Norden gerückt (jetzt mindestens 2 m Abstand). Diese letzte Korrektur ist nur gerechnet, nicht neu gefahren. Nachfahren, sobald die Rechenschlange frei ist: `node tools/dran.mjs -- node .shots/mission/welt.mjs --probe ./r5-teil1.mjs`. Reine Fahrzeit also rund 240 s; die Uhr gibt 340 s bis 9:10. Rampe und beide Umfahrungen sind einzeln gefahren. Auf dem Markt streift die Linie Marktstände, D räumt dort frei. Für ein 1,9 m breites Auto sind nur zwei Hausecken knapp: (31, -72) am Südeingang der Passage und (63, -245) in der Klosterstraße, dort weiter ausholen.

**Punkte, an denen etwas steht** (Mitte, freier Umkreis geprüft): Käthe an der Tür (-376, -14.5) · Du (-374.6, -16.4) · Schwalbe (-383, -21) · anderes Fahrzeug (-386, -24) · Bolles Bank (-318, -12) · Streifenwagen an der Bank (-322, -4) · Versteck, Mitte (152, -246), freier Umkreis 3 m · Bolle sucht (67.5, -268) · Kranz wartet (690, -430) · Rettungswagen wartet (690, -640) · Kreisel Lindenfeld, Mitte (653.5, -1003.5) · Kranz quer auf der Jüdenstraße (41, -69), Blick 0; Gegenseite für die Baken (14, -64) · Bolles Halt vor der Passage: Linie s 456 (26, -24) · Hinweisschild (661.5, -987) · Kranz sperrt (684, -1002) · Kalle (783, -1003.5) · Bagger (795, -1017) · Rampe, Mitte (790.4, -1006), Blickrichtung -1.543 · Bank vor der Schule (972, -1066) · Südeingang (953.8, -1081) · Hausmeister (951.5, -1080.5) · am Ende: Bolles Wagen (958, -1044), Rettungswagen (948, -1043), Kranz (968, -1041), Schüler (975, -1058) · Ziel (957, -1059), Radius 9 m.
Belegt und deshalb gemieden: (27, -54) Hauswand; (155, -243) und (150, -248) Hecke. Käthes Eck (20, 9.5) steht voller Marktstände: Jona über `s.frei(20, 9.5, .5)` oder nach dem Freiräumen setzen.

Diese Datei legt **A als Allererstes** an, wörtlich, als `src/story/missionen/strecke-m1.js`. Bis dahin liegt eine Kopie unter `.shots/mission/strecke-m1.js`.

```js
// Fahrlinie der Mission „Reife Leistung“: Schlosskirche bis Hundertwasserschule. Eine Zahl s (gefahrene Meter ab Start) gilt für alle Teile der Mission.
// Gerechnet und mit echter Schwalbenphysik abgefahren (Protokoll: .shots/mission/r3-route.txt), Punkte [x, z, x, z, …] in Weltmetern.
//
// LINIE.L                      Länge in m
// LINIE.teile.markt            { von, bis } in m: schlossstr markt gasse passage kloster versteck zurueck buerger luther scholl stern linden schiller schule
// LINIE.an(s, seit = 0)        { x, z, h }   Punkt der Linie, seit > 0 = rechts davon (m), h = Blickrichtung (0 = Norden, + = links herum)
// LINIE.suche(x, z, sAlt, f)   { s, seit, d }   Lage neben der Linie, sucht nur sAlt - f … sAlt + f (Vorgabe f = 60); ohne sAlt überall. seit > 0 = rechts, d = Abstand
const TEILE = {
  schlossstr: [-383.2, -21.2, -373.1, -18.4, -363.1, -15, -346.5, -8.9, -338, -6.2, -332.3, -4.7, -326.4, -3.6, -319, -2.4, -308.5, -0.8, -301.1, 0.2, -293.6, 1, -281.6, 1.4, -266.6, 1.2, -245.6, 0, -235.1, -0.3, -220.1, 0, -206.6, 0.7, -173.7, 2.9, -142.3, 5.7, -118.5, 8.2, -94.7, 11.4],
  markt: [-91.6, 11.6, -90, 11.6, -73.5, 14, -66, 14.9, -61.5, 15.3, -58.3, 15.1, -56.8, 14.7, -55.6, 14, -54.8, 12.9, -53.7, 10.3, -52.9, 9.1, -51, 7.1, -48.7, 5.6, -47.4, 5.1, -45.8, 4.8, -38, 4, -27.1, 5.5, -20, 6.1, -9.5, 7.4, -1.6, 7.5, 0, 7.7, 7.4, 10.2, 14.6, 11.7, 22.6, 13.9, 23.8, 13.7, 24.8, 12.9, 26.5, 10.4],
  gasse: [27.5, 7.5, 27.8, 4.5, 27.9, 0, 25.4, -32.5, 24.3, -41.4, 22.4, -50.1, 21.5, -56.4, 21.8, -59.5, 22.9, -62.4, 23.7, -63.6, 24.7, -64.6, 27.1, -66.1, 29.2, -67.8, 30.1, -69, 31.4, -71.6, 31.9, -73.1],
  passage: [32.1, -74.6, 31.1, -117, 29.8, -140, 29.5, -155.7, 26.6, -209.1, 25.5, -225.1, 25.8, -229.4, 26.6, -232.2, 27.2, -233.5, 28, -234.5],
  kloster: [29, -235.1, 31.8, -235.8, 37.5, -236.6, 49.2, -237.5, 54.9, -238.3, 57.7, -239.7, 60.3, -241.3, 61.5, -242.3, 62.5, -243.3, 63.2, -244.6, 63.6, -246, 66.2, -259.5, 67.1, -267, 67.4, -268.5, 67.9, -269.8, 68.7, -271.1, 71.8, -274.6, 74.2, -276.5],
  versteck: [75.6, -276.9, 113, -277, 116, -276.7, 117.4, -276.2, 118.9, -275.6, 124.5, -272.7, 127.1, -271, 138, -260.9, 144, -254.1],
  zurueck: [149, -249, 144, -254.1, 138, -260.9, 127.1, -271, 124.5, -272.7, 120.3, -274.9],
  buerger: [114.7, -277.3, 112.3, -278.4, 111.4, -279.4, 109, -283, 108, -284.2, 95.4, -297, 93.2, -299, 88.4, -302.9, 85.6, -306.2, 84.4, -310, 85.1, -316.6, 86.1, -319.4, 88.5, -324.9, 93.8, -335.7, 109.7, -366.3, 133.5, -413.1, 154.6, -452.9, 161.8, -466, 165.8, -472.4, 169.2, -477.3, 175.9, -485.3],
  luther: [177.3, -487.3, 177.9, -487.7, 178.7, -487.3, 179.6, -486.5, 190.8, -474.4, 204.3, -460.3, 228.6, -435.8, 248.5, -415.4, 277.7, -385.2, 319.1, -341.8, 338.1, -322.6, 356.7, -305.1, 378.8, -284.9, 388.6, -275.6, 391.9, -272.6],
  scholl: [394.4, -271, 397, -269.7, 398.3, -269.4, 399.3, -269.5, 400.1, -270.2, 401.6, -274.2, 411, -302.7, 415.5, -315.4, 418.2, -322.4, 420.6, -327.9, 422.8, -331.8, 424.6, -334.1, 426.8, -336, 430.8, -338, 436.4, -340.2, 446.3, -343.6, 460.6, -348.1, 609.7, -394, 651.4, -406.5, 661.6, -409.2, 668.9, -410.7, 674.8, -411.2, 683.8, -410.7, 685.2, -410.8, 688, -411.5, 689.1, -412.1, 689.9, -413.1, 690.6, -414.6, 691.1, -416.6, 691, -419.2, 690, -423.5],
  stern: [688, -430.1, 687.1, -437.1, 685.5, -468.5, 683.5, -515, 681.9, -546.4, 680.5, -580.9, 677, -648.3, 668.9, -823.6, 667.5, -850.6, 666.5, -865.6, 663, -910.4],
  linden: [656.9, -980.8, 656.7, -984, 656.8, -985.6, 657.5, -990, 659.4, -993.9, 661.2, -996.3, 663.3, -998.3, 664.5, -999.1, 665.8, -999.8, 667.2, -1000.2, 671.5, -1001.1, 674.5, -1001.3],
  schiller: [689.9, -1001.2, 711, -1003.5, 720, -1004.1, 739.5, -1004.8, 767.9, -1005.4, 809.9, -1006.6, 823.4, -1007.3, 829.4, -1007.8, 838.3, -1008.9, 853.1, -1011.7, 858.9, -1013.1, 873.3, -1017.2, 944.7, -1040.3, 947.5, -1041.3],
  schule: [949.9, -1042.9, 951, -1043.8, 954, -1047, 954.9, -1048.2, 956.5, -1051, 957.5, -1054, 957.6, -1055.5, 957, -1060],
};
export class Linie {
  constructor(teile) {
    this.x = []; this.z = []; this.l = []; this.teile = {}; let vor = null;
    for (const [n, p] of Object.entries(teile)) { const von = this.x.length; for (let i = 0; i < p.length; i += 2) { const k = this.x.length; this.x.push(p[i]); this.z.push(p[i + 1]); this.l.push(k ? this.l[k - 1] + Math.hypot(p[i] - this.x[k - 1], p[i + 1] - this.z[k - 1]) : 0); } this.teile[n] = { von: this.l[von], bis: 0 }; if (vor) this.teile[vor].bis = this.l[von]; vor = n; }
    this.L = this.l.at(-1); this.teile[vor].bis = this.L;
  }
  _stueck(s) { const l = this.l; let a = 0, b = l.length - 2; while (a < b) { const m = (a + b + 1) >> 1; if (l[m] <= s) a = m; else b = m - 1; } return a; }
  _punkt(s) { s = Math.max(0, Math.min(this.L, s)); const i = this._stueck(s), k = (s - this.l[i]) / (this.l[i + 1] - this.l[i] || 1); return [this.x[i] + (this.x[i + 1] - this.x[i]) * k, this.z[i] + (this.z[i + 1] - this.z[i]) * k]; }
  an(s, seit = 0) { const [x, z] = this._punkt(s), [ax, az] = this._punkt(s - 1.5), [bx, bz] = this._punkt(s + 1.5), h = Math.atan2(-(bx - ax), -(bz - az)); return { x: x + Math.cos(h) * seit, z: z - Math.sin(h) * seit, h }; }
  suche(x, z, sAlt = null, f = 60) {
    const i0 = sAlt == null ? 0 : this._stueck(Math.max(0, sAlt - f)), i1 = sAlt == null ? this.l.length - 2 : this._stueck(Math.min(this.L, sAlt + f)); let b = null;
    for (let i = i0; i <= i1; i++) { const ax = this.x[i], az = this.z[i], ux = this.x[i + 1] - ax, uz = this.z[i + 1] - az, q = ux * ux + uz * uz || 1, k = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / q)), px = x - ax - ux * k, pz = z - az - uz * k, d = Math.hypot(px, pz); if (!b || d < b.d - 1e-6) b = { s: this.l[i] + Math.sqrt(q) * k, d, seit: (px * -uz + pz * ux) >= 0 ? d : -d }; }
    return b;
  }
}
export const LINIE = new Linie(TEILE);
```

`s` des Spielers wächst nur: A sucht mit `LINIE.suche(x, z, s, 60)` und lässt den Wert nie unter den Beginn des laufenden Schritts fallen (Hin- und Rückweg am Versteck liegen aufeinander).

## 3. Ablauf

Uhrzeit im Spiel 9:04 (`hour: 9.07`), Wetter klar. Spannung von 0 bis 10.

| # | Schritt (`s.step`) | s | Ort | Was passiert | Ziel im Bild | Zeit | Spannung |
|---|---|---|---|---|---|---|---|
| 1 | `auftakt` | 0 | Thesentür | Kamerasturz am Turm, Käthe klopft an die Bronzetür, Einladung mit Daumen auf der Uhrzeit, Bolle hebt im Hintergrund etwas Kleines auf. Aufsteigen, Titel, Kickstart | „Steig auf.“ | 35 s | 2 → 5 |
| 2 | `flucht` | 0 bis 690 | Schlossstraße, Markt, Ladenpassage | Bolle folgt, das Megafon verschluckt Silben. Am Rathaus sperrt Kranz die Jüdenstraße, es bleibt nur die Passage. Dort kann kein Wagen folgen: Puls fällt | „Bring Käthe zur Hundertwasserschule.“ dann „Häng Bolle ab.“ | 75 bis 100 s | 6 → 8 → 4 |
| 3 | `versteck` | 690 bis 830 | Klosterstraße, Bäume am Schwanenteich | Motor aus, sechs Sekunden still. Bolle gibt auf. Käthe: „Dreh um.“ 1966. Martin frisst den Spickzettel, Jona ruft an, Tasche leer. **Wendepunkt** | „Unter die Bäume.“ „Still sein.“ | 10 s + 55 s Film | 7 → 1 → 9 |
| 4 | `verdaechtig` | 845 bis 1799 | Lutherstraße, Geschwister-Scholl-Straße | Puls muss von 71 auf 150. Weit und breit keine Polizei, Funk läuft mit. Ab 150 ist Bolle da | „Fahr verdächtig.“ | 65 bis 85 s | 5 → 8 |
| 5 | `staffel` | 1799 bis 2225 | Sternstraße | Bolle fährt daneben und reicht rüber: erst ein Mettbrötchen, dann der Ausweis gegen die Bratwurst. Rettungswagen und Kranz hängen sich an | „Bleib neben Bolle.“ | 35 s | 8 → 9 |
| 6 | `rechts` | 2225 bis 2683 | Kreisel Lindenfeld, Schillerstraße, Vorplatz | Stille. „Rechts, Kind.“ Kranz sperrt, Bolle kontrolliert seine eigene Kollegin, Lücke. Rampe, Zeitlupe, Schule | „Rechts oder links?“ dann „Zur Schule!“ | 35 s | 3 → 10 |
| 7 | `schule` | | Südeingang, Bank | Zehn nach **zehn**. Käthes Angst, deine Antwort, Zeitraffer, 13 Punkte, der Spickzettel. Zeugnis | „Geh zu Käthe.“ | 60 s | 6 → 2 |

### Einzelheiten je Schritt

**1 `auftakt`.** Käthe und Bolle stehen von Anfang an. Der Spieler wird mit Blende zu (-374.6, -16.4) gestellt, sein Fahrzeug an den Startpunkt (Schwalbe (-383, -21), Blick 1.35; anderes Fahrzeug (-386, -24)). Film `auftakt` (C), danach Aufsteigen: Wer die Schwalbe schon fährt, sitzt sofort. Käthe steigt hinten auf, Titel „REIFE LEISTUNG“ knallt genau beim Kickstart ins Bild, Steuerung frei. Kein Lehrtext, nur zwei Tastenhinweise am Rand (Gas, Ducken) für 6 s.

**2 `flucht`.** Bolle startet bei s 20 zu Fuß neben dir, ab s 60 sitzt er im Streifenwagen (von der Bank). Verkehr auf 0,5. Bolles Wagen bleibt bei s 456 stehen (Ostseite Rathaus, Platz geprüft) und ruft hinterher. Kranz steht quer auf der Jüdenstraße (41, -69), D schließt den Rest mit Baken. Passagentüren gleiten auf, sobald der Spieler näher als 22 m ist, dahinter wieder zu. Ab s 505 fällt der Puls mit 6 je Sekunde. **Anhalten**: Steht man unter 1 m/s für 2,5 s und Bolle ist näher als 14 m, kommt einmalig die Zeile „Ihr … aus … aus …“, dann wartet er. Kein Scheitern.

**3 `versteck`.** Ziel ist ein Ring um (152, -246), Radius 8 m. Drinnen anhalten, B spielt `versteckt()`: Bolle rollt von (67.5, -268) die Mauerstraße bis (124, -273) heran, schaut drei Sekunden, dreht ab. Gas, Hupe oder Fernlicht verraten dich: Er kommt fünf Meter näher und die Zeit beginnt neu, höchstens zweimal, danach gilt es als geschafft. Dann Film `wende` mit einer Antwort zur Wahl. Kamera nach Westen und Norden, nie nach Osten (Gedenkboot).

**4 `verdaechtig`.** Start rollend. Puls 71, Ziel 150. Punkte siehe Abschnitt 6. Nach 35 s steigt der Puls von allein um 3 je Sekunde; bei s 1560 springt er auf jeden Fall auf 150. Bei Puls 150, spätestens s 1440, meldet sich Bolle sofort über Funk und schießt aus der nächsten Seitenstraße (Fenster 2,4 bis 5 s Fahrt voraus) oder setzt sich 26 m hinter dich in den Spiegel. Danach Gespräch über den Ausweis bis zum Kreisel.

**5 `staffel`.** Sternstraße ist für den Verkehr gesperrt. Bolle fährt links neben dir (im Auto rechts), passt sich deinem Tempo an und kommt auf etwa 2 m heran, wenn du die Spur hältst. Griff 1 ab s 1830 (Mettbrötchen, spätestens s 1930), Griff 2 ab dem Ende der Zeilen (Ausweis gegen Bratwurst, spätestens s 2060). Klappt ein Griff nicht rechtzeitig, wird geworfen und gefangen: kostet nur Note. Bei s 2009 kommt der Rettungswagen aus der Wichernstraße und folgt Bolle; Kranz folgt seit dem Kreisel und biegt bei s 2110 blinkend rechts ab, damit sie vorn wieder auftauchen kann. Kamerablick `polonaise` von vorn oben auf die ganze Schlange, sobald alle hintereinander fahren: Bolle und Rettungswagen in der Bildmitte, frei von der Pulsanzeige.

**6 `rechts`.** Ab s 2215 Musik aus. Am Straßenrand ein echtes Hinweisschild: links „Ostsee 300 km“, rechts „Hundertwasserschule 300 m“. Käthe muss es selbst sagen. **Links ist erlaubt**: Wer nach Westen auf die Schillerstraße fährt, hört „Das ist links. Ich sag nichts. Ich war da schon mal.“ und nach 150 m „Diesmal dreh ich um.“, bekommt `links = true` (Sonderlob im Zeugnis) und das Ziel zeigt zurück. Rechts steht Kranz quer. Bolle überholt, hält neben ihr, sie setzt zurück, die Lücke ist spätestens offen, wenn du 14 m entfernt bist. Dann die Baustelle: Rampe in der Mitte, links und rechts je 2 m Platz zum Vorbeifahren. Ab der Kante Zeitlupe, Martin fliegt mit dem Spickzettel neben dir her, in der Luft hängt Karte 5. Die Verfolger halten vor den Rohren, alle steigen aus und rennen. Ziel: im Umkreis von 9 m um (957, -1059) langsamer als 1,5 m/s.

**7 `schule`.** Es klingelt. Film `ankunft`: Käthe rennt zur Tür, der Hausmeister öffnet, Bolle, Kranz und zwei Sanitäter kommen zu Fuß an. Danach ist der Spieler frei, geht zu Käthe (E), eine Antwort zur Wahl. Film `mauer`: Zeitraffer auf 11:00 Uhr, die ganze Verfolgung sitzt nebeneinander, Martin sitzt im Fensterbaum und hält den Zettel an die Scheibe. Käthe kommt heraus. Der Zettel fällt dir vor die Füße, Großaufnahme. Film `abfahrt`: ihr fahrt zu zweit die Schillerstraße hinunter, darüber das Zeugnis. Danach steht der Spieler mit seinem Fahrzeug an (957, -1059) in der freien Stadt, 11 Uhr, Meldung: „Käthe sitzt schon bei Bolle im Streifenwagen. Zur Elbe. Mit Blaulicht.“

## 4. Der vollständige Text

**Rang**: 1 = Schlüsselzeile, wird nie verworfen und nie unterbrochen · 2 = wartet höchstens 6 s auf eine Lücke · 3 = wartet höchstens 2 s, sonst fällt sie weg. **Kette** (┗) = Antworten, laufen direkt hintereinander; ihre Zeilen vom Rang 2 und 3 entfallen, sobald eine Zeile vom Rang 1 wartet. **Sofort** = schneidet die laufende Zeile ab. `s` = Auslöser. Mit der gemessenen Fahrzeit durchgerechnet (`.shots/mission/r3-takt.py`): Bei gemütlicher Fahrt passt alles, bei schneller fallen nur Zeilen vom Rang 2 und 3 weg. Zeilen im Fahren deshalb nie länger als hier. Nichts umformulieren, nichts dazuerfinden; nur echte Fehler beheben.

### Schritt 1, Film `auftakt`

| Einstellung | wer | Text |
|---|---|---|
| `tuer` | kaethe | Klopf, klopf. Hallo? Ich bin die Prüfung! |
| `tuer` | du | Käthe, die Tür ist aus Bronze. Die hört nichts. |
| `einladung` | kaethe | Da steht: Abiturprüfung, mündlich. Thema Reformation. Wo soll das denn sonst sein? |
| `einladung` | du | Da steht: Hundertwasserschule. Das ist der Plattenbau mit den Bäumen in den Fenstern. |
| `einladung` | kaethe | Plattenbau! Für Luther! |
| `gespraech` | du | Warum machst du mit achtundsiebzig Abitur? |
| `gespraech` | kaethe | Weil ich mit achtzehn keine Zeit hatte. |
| `gespraech` | du | Und wann geht’s los? Da ist dein Daumen drauf. |
| `gespraech` | kaethe | Zehn nach neun. Jetzt ist es vier nach. Nu guck nicht, tritt! |
| `bolle` | bolle | Frau Bornemann! Moment! Sie haben da was … |
| `bolle` | uhr | Ihr Puls ist 118. Bitte setzen Sie sich hin. |
| `start` | kaethe | Nicht umdrehen. Wenn der erst redet, ist Mittag. |

### Schritt 2 `flucht`

| s | Rang | wer | Text |
|---|---|---|---|
| 45 | 2 | bolle | Ich SITZE! Ich sitze doch jetzt im Auto! |
| 80 | 1 | bolle (Megafon) | Frau Bornemann! Krrk … weis! Krrk … weis! |
| ┗ | 1 | du | Was ruft er? |
| ┗ | 1 | kaethe | Er ruft, er weiß was. |
| ┗ | 1 | du | Und was weiß er? |
| ┗ | 1 | kaethe | Keine Ahnung. Das wär das erste Mal. |
| Bolle schießt aus der Seitenstraße, s 300 bis 350 | 1 | bolle (Megafon) | Ich kenn hier jede Gasse, Frau Bornemann! |
| 255 | 2 | kaethe | Da, meine Lernkarte! Die häng ich überall hin. Fahr mal dicht ran! |
| Karte 1 | 2 | kaethe | Fünfzehnhundertsiebzehn. Zettel an die Tür. An einem Sonnabend, da hat doch keiner Zeit zum Lesen. |
| 370 | 2 | kaethe | Guck dir das an. Jona wendet meine Wurst mit dem Lineal! |
| 400, wenn knapp an Leuten vorbei | 3 | gast | Gibt es diese Rundfahrt auch in langsam? |
| 430 | 1 | kranz (Megafon, tadellos) | Polizeimeisterin Kranz! Die Jüdenstraße ist gesperrt! Das ist ein Hinweis! |
| ┗ | 1 | du | Da vorn ist zu! Da ist nur noch die Ladenpassage! |
| ┗ | 1 | kaethe | Die hat zwei Türen. Eine rein, eine raus. Was willst du denn noch? |
| 540 | 1 | durchsage | Der Halter der Schwalbe wird gebeten, nicht im Gebäude zu fahren. Socken sind heute im Angebot. |
| ┗ | 2 | kaethe | Fahr mal langsamer. Drei Paar für fünf Euro! |
| ┗ | 2 | du | KÄTHE! |
| ┗ | 2 | kaethe | Ich guck ja nur. |
| Karte 2 | 2 | kaethe | Einundzwanzig, Worms. Er sollte sagen, es war nicht so gemeint. War es aber. |
| Anhalten, einmalig | 1 | bolle | Frau … Borne … mann. Ihr … aus … aus … |
| ┗ | 1 | kaethe | Was ist aus? Jetzt, fahr! Solange er atmet! |

### Schritt 3 `versteck` und Film `wende`

| Auslöser | Rang | wer | Text |
|---|---|---|---|
| s 690 | 1 | bolle (Funk) | Zentrale, ich hab sie verloren. Die sind einkaufen. |
| s 745 | 1 | kaethe | Da, unter die Bäume! Motor aus, Licht aus. Und nicht atmen, das hört der. |
| s 784 | 2 | kranz (Funk) | Chef, bei den Socken sind sie nicht. Ich hab jetzt aber welche. |
| ┗ | 2 | bolle (Funk) | Welche Größe? |
| verraten, beim zweiten Mal | 1 | kaethe | Leise! Du atmest nach Zweitakt! / Noch mal? Das hört der bis Dessau! |
| knapp neben dem Ring gehalten | 1 | kaethe | Noch ein Stück. Der sieht ja deinen Auspuff. |
| Licht im Versteck ausgemacht (L) | 1 | kaethe | Brav. |
| nach 2 s Stille, erst wenn die Anzeige 71 zeigt | 2 | uhr | Ihr Puls ist 71. Gut gemacht. |
| nach 6 s Stille | 1 | bolle (Funk) | Weg sind sie. Ich ess jetzt was. |

Film `wende`:

| Einstellung | wer | Text |
|---|---|---|
| `still` | kaethe | Dreh um. |
| `still` | du | Was? |
| `kaethe` | kaethe | Ich hab immer erzählt, 1966 ist Vatis Schwalbe nicht angesprungen. Am Prüfungstag. |
| `kaethe` | du | Und? |
| `kaethe` | kaethe | Die ist angesprungen. Erster Tritt. Ich bin bloß in die andere Richtung gefahren. |
| `kaethe` | du | Wohin denn? |
| `kaethe` | kaethe | Ostsee. Zwei Tage. Das Meer war da. Das Abitur nicht. |

Wahl, Frage „Was sagst du?“:

| Antwort | Käthe darauf |
|---|---|
| Zur Ostsee sind es dreihundert Kilometer. Zur Schule sind es zwei. | Rechnen kannst du. Dann muss ich das nicht auch noch. |
| Gut, wir drehen um. Aber Jona sagst du es selbst. Der grillt seit sechs. | … Fahr zur Schule. |
| Hast du Angst? | Ich hatte sechzig Jahre Vorsprung. Jetzt holt sie auf. |

| Einstellung | wer | Text |
|---|---|---|
| `zettel` | kaethe | Ist ja gut. Ich hab meinen Spickzettel. Da steht alles drauf, was ich wissen muss. |
| `martin` | kaethe | MARTIN! |
| `martin` | du | Jetzt weiß der Schwan mehr als du. |
| `telefon` | jona (Telefon) | Alles gut hier, die Wurst ist nur außen schwarz. Am Kühlschrank klebt: Ausweis nicht vergessen! Hast du den? |
| `tasche` | kaethe | Klar hab ich den. Brille. Bonbons. Zange. Bratwurst … |
| `tasche` | du | Du hast eine Bratwurst in der Handtasche? |
| `tasche` | kaethe | Für Bolle. Man weiß ja nie. |
| `tasche` | kaethe | Der ist weg. Ohne Ausweis keine Prüfung. |
| `groschen` | du | Moment. „… weis! … weis!“ AUSWEIS! Er hat deinen Ausweis! |
| `groschen` | kaethe | Dann muss der uns fangen! Fahr verdächtig! |

### Schritt 4 `verdaechtig`

| Auslöser | Rang | wer | Text |
|---|---|---|---|
| s 850 | 1 | kaethe | Dreißig Jahre steht der immer da, wo man ihn nicht braucht. |
| erste Hupe, spätestens s 930 | 1 | kranz (Funk) | Chef, hier hupt eine Schwalbe. Vorsätzlich. |
| ┗ | 1 | bolle (Funk) | Kollegin Kranz, ich habe eine Gabel in der Hand. Das ist eine Dienstpause. |
| ┗ | 1 | kaethe | Mach was Verbotenes! |
| rote Ampel | 2 | du | Ich bin gerade bei Rot gefahren! |
| ┗ | 2 | kaethe | Das macht hier jeder! Mach was Besonderes! |
| erstes Hinterrad | 3 | kaethe | So bin ich zur Ostsee. Die ersten hundert Meter. |
| erster Drift | 3 | kaethe | Schön quer! Das liest sich gut im Protokoll! |
| über 70 km/h | 3 | kaethe | Nu ruf doch einer die Polizei! |
| knapp vorbei | 3 | kaethe | Den hätt ich am Ohr ziehen können! |
| dritte Hupe | 3 | kaethe | Hör auf zu hupen. Das ist hier ein Gruß. |
| s 1090 | 1 | kaethe | Da vorn, ein Blitzer! Gib Gas! Und lächeln! |
| geblitzt / zu langsam | 1 / 2 | kaethe | Das wird mein Passbild! Fehlt nur noch der Ausweis. / Zu langsam! Nicht mal der Blitzer will uns haben! |
| ┗ nach jedem Kniff | wie die Zeile davor | kranz (Funk) | je Kniff ein Satz aus `PROTOKOLL`, zum Beispiel: Chef, das war Rot. Dunkelrot. Fast Bordeaux. |
| Karte 3 | 2 | kaethe | Zweiundzwanzig. Elf Wochen Wartburg, und er übersetzt das halbe Buch. Ich schaff im Urlaub kein Kreuzworträtsel. |
| Puls 120 | 1 | bolle (Funk) | Wie, verdächtig? … Wie sehr verdächtig? … Ich leg jetzt die Gabel weg. |
| Karte 4 | 2 | kaethe | Fünfundzwanzig. Er heiratet eine Käthe. Kluger Mann. |
| Puls 150, spätestens s 1440 | 1 | bolle (Funk) | Ich komme! … Moment. Erst anschnallen. … Jetzt komm ich! |
| ┗ sobald Bolle im Bild oder im Spiegel ist, höchstens 5 s später | 1 | kaethe | Da ist er! Dass ich mich mal so über Blaulicht freue! |
| danach: Bolle näher als 13 m, spätestens s 1610 | 1 | bolle | Ihr AUSWEIS! Das Megafon hat einen Wackelkontakt! |
| ┗ | 1 | du | Soll ich anhalten? |
| ┗ | 1 | kaethe | Bloß nicht! Der braucht zum Aussteigen zwei Minuten! |
| ┗ | 1 | kaethe | Arm raus, Bolle! Du warst doch mal Staffelläufer! |
| ┗ | 1 | bolle | Das war 1979! Und ich hab den Stab fallen lassen! |

### Schritt 5 `staffel`

| Auslöser | Rang | wer | Text |
|---|---|---|---|
| Beginn Sternstraße | 2 | kaethe | Näher! Mein Arm war früher länger. |
| ┗ | 2 | du | Arme schrumpfen nicht. |
| ┗ | 2 | kaethe | Dann ist die Straße breiter geworden. |
| Griff 1 da | 1 | kaethe | Das ist ein Mettbrötchen! |
| ┗ | 1 | bolle | Falsche Hand! |
| schneller als 65 km/h | 3 | bolle | Nicht so schnell! Der Wagen ist älter als die Kollegin! |
| Griff 2 gepackt | 1 | kaethe | Hab ihn! Und das ist für dich. Vorsicht, warm. |
| Griff 2 geworfen | 1 | bolle | Ich werf jetzt! Nicht gucken! |
| ┗ | 1 | kaethe | Hab ihn! Mit der Handtasche! Und da hast du deine Wurst! |
| ┗ nach beidem | 1 | uhr | Ihr Puls ist 181. Der Rettungsdienst wurde verständigt. |
| ┗ | 1 | bolle | Warum fährt der Krankenwagen denn hinter MIR her? |
| ┗ | 2 | kranz (Funk) | Chef, Sie fahren neben den Flüchtigen her! Das steht so nicht in der Vorschrift! Ich verfolge jetzt alle! |

### Schritt 6 `rechts`

| Auslöser | Rang | wer | Text |
|---|---|---|---|
| s 2215 | | | *alles schweigt, bis s 2225* |
| s 2225, nur Fahrtwind | 1 | kaethe | Links geht’s zur Ostsee. |
| ┗ | 1 | du | Und rechts? |
| ┗ nach 0,9 s Pause, spätestens s 2288 | 1 | kaethe | … Rechts, Kind. Fahr rechts. *Im selben Augenblick: Musik, Auftrag „Zur Schule!“, Marke.* |
| links gefahren | 1 | kaethe | Das ist links. Ich sag nichts. Ich war da schon mal. |
| 150 m weiter | 1 | kaethe | Diesmal dreh ich um. |
| s 2335 | 1 | kranz | Halt! Gesperrt! |
| ┗ | 1 | bolle | Allgemeine Verkehrskontrolle! Einmal zurücksetzen! |
| ┗ | 2 | kranz | Chef, das ist ein POLIZEIAUTO! |
| ┗ | 2 | bolle | Eben. Da guck ich doppelt hin. |
| s 2442, gilt nur bis s 2490 | 1 | kalle | Straße ist weg. Drüber. |
| ┗ | 1 | kaethe | GAS! |
| Karte 5, in der Luft, sofort | 1 | kaethe | Vierunddreißig, ganze Bibel fertig! Er hat zwölf Jahre gebraucht! ICH SECHZIG! |
| in der Luft ohne Karte, sofort | 1 | kaethe | Jetzt weiß ich, was der Schwan hat! |
| gelandet | 2 | kaethe | Nichts passiert! Die Frisur war vorher schon so. |
| vorbeigefahren statt gesprungen | 2 | kaethe | Außen rum. Sehr vernünftig. Sag das keinem. |
| s 2590 | 2 | kaethe | Wie seh ich aus? |
| ┗ | 2 | du | Wie frisch geföhnt. Von der Bundesstraße. |
| der Hausmeister geht zur Tür | 1 | kaethe | Der macht zu! HALT! Ich komm ja schon! |

### Schritt 7, Film `ankunft`

| Einstellung | wer | Text |
|---|---|---|
| `tuer` | kaethe | Ich bin die Prüfung! Zehn nach! Hier, mein Ausweis! |
| `tuer` | hausmeister | Die Prüfung? Um zehn nach zehn. Sie sind die Erste. |
| `alle` | du | Zehn nach ZEHN? |
| `alle` | bolle | Zehn … nach … zehn? |
| `kaethe` | kaethe | Was denn? Hättest du dich sonst beeilt? |
| `kaethe` | kaethe | Mit einer Stunde Zeit wär ich jetzt an der Ostsee. |
| `alle` | uhr | Herzlichen Glückwunsch! Sie haben Ihr Tagesziel erreicht. |

Danach zu Käthe gehen (E): „Und wenn ich gleich wieder rauskomme?“ Wahl:

| Antwort | Käthe darauf |
|---|---|
| Dann fahr ich dich. Egal, in welche Richtung. | Das ist gemein. Jetzt muss ich ja rein. |
| Dann gibt’s Bratwurst. Die hat jetzt Bolle. | Dann bleib ich drin. |
| Du kommst nicht gleich wieder raus. | Sagt wer? … Na, dann. |

Film `mauer` (Zeitraffer 9:10 bis 11:00):

| Einstellung | wer | Text |
|---|---|---|
| `reihe` | bolle | Die Wurst ist gut. Sagt ihr das nicht. |
| `reihe` | bolle | Vierunddreißig Dienstjahre, und heute werd ich verfolgt. Mensch, war das anstrengend! |
| `reihe` | kranz | Chef, ich habe alle verfolgt. Wem gebe ich jetzt den Zettel? |
| `heraus` | kaethe | Die wollten wissen, was so ein Zettel an einer Tür ausrichtet. |
| `heraus` | du | Und was hast du gesagt? |
| `heraus` | kaethe | Nischt. Solange ihn keiner hinbringt. |
| `heraus` | kaethe | Dreizehn Punkte. Zwei Abzug, ich hab der Prüferin den Kragen gerichtet. |
| `fenster` | bolle | Ich hab immer gesagt, der Schwan guckt, als hätte er Abitur. |
| `fenster` | kaethe | Hat er jetzt. Der hat mir die ganze Zeit den Spickzettel ans Fenster gehalten. |
| `fenster` | du | Hast du abgeschrieben? |
| `fenster` | kaethe | Guck drauf. |
| `zettel` | (Großaufnahme) | 1. Rechts abbiegen. 2. Reingehen. Mehr ist es nicht. |

Film `abfahrt`:

| Einstellung | wer | Text |
|---|---|---|
| `sattel` | du | Und jetzt? |
| `sattel` | kaethe | Jetzt Ostsee. |
| `sattel` | du | Das sind dreihundert Kilometer! |
| `weg` | kaethe | Dann bis zur Elbe. Ist auch Wasser. |

### Überall, höchstens einmal je Anlauf (Rang 2)

| Auslöser | Text (Käthe) |
|---|---|
| Rempler Person | Entschuldigung! Wir haben Prüfung! |
| Rempler Auto | Der stand da schon. Hoffentlich. |
| Wand gestreift | Die Frisur! |
| Sturz | Ich lieg gut. Und du? |
| Wasser | Abitur, nicht Seepferdchen! |
| abgestiegen | Ich steig hier nicht ab. Ich hab Hüfte. |
| 8 s Stillstand | Schön hier. Weiter! |
| mehr als 80 m neben der Linie, 6 s lang | Eine schöne Straße. Leider die falsche. |
| Uhr 9:09:30 | Eine halbe Minute! |
| Uhr 9:10:00 (Schulglocke fern) | Zehn nach. Fahr einfach weiter. Mir sind schon ganz andere Türen wieder aufgegangen. |
| Uhr 9:12:15 | Du … vielleicht soll es nicht sein. |

## 5. Uhr, Zwischenhalte, Scheitern

**Uhr**: Sekunden seit 9:00:00. Start 260 (9:04:20), Prüfung 600 (9:10:00), Schluss 780 (9:13:00). Läuft nur, wenn der Spieler steuern darf; steht in Filmen, Gesprächen, Menü und Telefon; in der Zeitlupe läuft sie langsam. Nach 9:10 wird die Anzeige rot, sonst ändert sich nichts.

**Scheitern gibt es nur einmal**: 9:13:00. Nicht die Tür ist zu, sondern Käthe verlässt der Mut: „Dann eben nicht. Fahr mich nach Hause.“ Die letzte Minute zählt sichtbar herunter („Käthe zögert, noch 59 s“), der Bildschirm danach nennt den Grund („9:13 Uhr. Zu spät, Käthe hat der Mut verlassen.“). Stürze, Wasser, Absteigen, Gesehenwerden, falsche Straße, langsames Fahren lassen nie scheitern.

| Halt | Beginn von | s | Ort, Blick | Uhr beim Wiederholen höchstens |
|---|---|---|---|---|
| `start` | `flucht` | 0 | (-383.2, -21.2), -1.84 | 260 |
| `kloster` | `versteck` | 690 | (46.6, -237.3), -1.49 | 500 |
| `wende` | `verdaechtig` | 845 | (138.4, -260.4), 0.75 | 540 |
| `stern` | `staffel` | 1806 | (687.1, -437.3), 0.08 | 665 |
| `linden` | `rechts` | 2215 | (667.7, -845.8), 0.05 | 710 |

- Neuer Halt: kurze Einblendung „Halt: Klosterstraße“, nie ein Stopp.
- Wiederholen: höchstens 2,5 s bis zum Weiterfahren, man sitzt schon und **rollt mit 8 m/s** (`weiter()` aus `story-fahrten.js`), Käthe sitzt hinten, Karten bleiben gesammelt, gehörte Zeilen vom Rang 2 und 3 kommen nicht noch einmal.
- Wiederholungsbildschirm: „Ab letztem Halt“ (Vorgabe), „Von vorn“, „Ohne Uhr fahren“, „In die Stadt“. „Ohne Uhr fahren“ steht ab dem zweiten Mal an erster Stelle; im Zeugnis heißt Fleiß dann „befreit“.
- Ab dem dritten Anlauf desselben Halts bietet `s.step` von selbst das Überspringen an.
- Mehr als 350 m neben der Linie oder 14 s ohne Fortschritt: vorhandene Abkürzung `[N]` (`s.wacht`), setzt auf die Linie an der weitesten erreichten Stelle zurück. Nach einem Wandtreffer steht dort „Zurücksetzen“.
- **Überspringen** (Pausenmenü, `[N]`, `story.skip()`): `fahrt.bis` vergisst alles, was bis dorthin noch angemeldet war (`fahrt.leer(s)`), und setzt `fahrt.gesprungen`; der nächste Abschnitt stellt seine Verfolger dann selbst auf (`frisch`). Was über einen Schritt hinaus weiterläuft (Takte, Versprechen), muss `s.schritt` prüfen, sonst redet es in die Schule hinein.
- **Käthe fehlt** (anderes Fahrzeug genommen, abgestiegen und weggefahren): `W.alleine`, Auftrag „Hol Käthe ab.“, Marke bei ihr, kein Fortschritt, kein Ziel.
- **Abbruch**: Uhrzeit und Wetter stehen danach wieder wie vor dem Start.
- Fahrzeug weg, kaputt oder im Wasser: Taste B bringt die Schwalbe wie immer, Käthe sitzt nach dem Aufsteigen wieder hinten.
- Beim Neuladen der Seite beginnt die Mission von vorn (gespeichert werden nur Ergebnisse).

## 6. Fahndung: „Bolles Puls“

Ein Wert von 62 bis 190. Zeichen: eine **Armbanduhr mit Herzkurve**, darunter fünf Kerben. Keine Sterne, kein Schild.

| Stufe | Puls | Wort | Bolle | dazu |
|---|---|---|---|---|
| 0 | unter 80 | sitzt | hat aufgegeben, isst | |
| 1 | 80 bis 99 | läuft | zu Fuß, ruft | |
| 2 | 100 bis 119 | fährt | Wagen ohne Blaulicht, will 40 m Abstand | |
| 3 | 120 bis 139 | Blaulicht | Sirene, 26 m | |
| 4 | 140 bis 159 | schwitzt | 16 m | Kranz (fährt nie über 50 km/h, blinkt immer, ist also abhängbar) |
| 5 | ab 160 | braucht Hilfe | 11 m | Rettungswagen, Sperre |

**Betriebsart `abhaengen`** (Schritt 2, 3), je Sekunde: gesehen unter 40 m +3 · gesehen 40 bis 90 m +1,5 · länger als 2 s ungesehen −4 · Bolle kann nicht folgen (Passage) −6. Einmalig: Kunststück +4, Rempler +6. Grenzen gibt A je Abschnitt vor, damit der Bogen immer stimmt: Schlossstraße 95 bis 139, Markt und Gasse 110 bis 159, ab Passage 62 bis 159, im Versteck am Ende genau 71 (dort nach 3 s Suche erreicht).

**Betriebsart `anlocken`** (Schritt 4), Start 71, Ziel 150: Hinterrad +6 je Sekunde · Drift +8 je Sekunde · Hupen +4 (höchstens dreimal, danach 20 s Pause) · knapp vorbei +6 · rote Ampel +12 · über 70 km/h +3 je Sekunde · Sprung +8 · Gehweg oder Wiese mit Tempo +2 je Sekunde. Dasselbe Kunststück zweimal hintereinander zählt halb. Sinkt nie. Nach 35 s +3 je Sekunde von allein. Jede Gutschrift zeigt kurz Wort und Zahl.

**Sicht**: Strahl vom Wagen (1,4 m über Boden) zum Spieler, viermal je Sekunde, bis 120 m, Gelände zählt nicht als Deckung für den Strahl (`noTerrain`), Fahrzeuge verdecken nicht. **Abgehängt** ist Stufe 0.

**Schnellstart aus der Gasse** (`F.schiesst`): Der Wagen wartet außer Sicht in der nächsten Seitenstraße und fährt so los, dass er knapp vor dem Spieler quer ins Bild kommt, überholt wird und dann folgt. Gibt es keine passende Straße, kommt `false` zurück und er setzt sich hinten an.

**Sichtbar bleiben** (`src/story/mission-spiegel.js`, ohne Einfluss auf das Fahren): 1. **Rückspiegel** über dem Tacho mit echtem Bild nach hinten und Abstand in Metern, rot unter 13 m. Geht auf, sobald ein Verfolger näher als 62 m ist und nicht im Hauptbild steht; zu bei Fahrblick, Film und Sperre. 2. **Blaulicht** und Fernlicht als ein Fächer aus 41 Strahlen auf Pflaster und Hauswänden, mit eurem Schatten; auch von dem Wagen, der noch in der Seitenstraße lauert. Unter drei Blitzen je Sekunde. 3. **Passanten** vor euch drehen sich zu ihm um, jeder zweite zeigt mit dem Finger.

**Fairness**: Verfolger rammen nie, bleiben mindestens 7 m weg, halten bei einem Sturz 14 m Abstand und warten 3 s. Gummiband nach oben gedeckelt: Bolle höchstens 28 m/s. Höchstens drei Wagen gleichzeitig. Mit jedem Anlauf 10 % träger. Kirchplatz und Jüdenstraße bleiben ohne Sirene und Slapstick.

**Kopplung**: `story.ohnePolizei = true`, damit der gewöhnliche Bolle aus `traffic-police.js` nicht dazwischenfunkt. Musik folgt dem Puls: `audio.heat((puls - 62) / 118)`.

## 7. Freiwillige Ziele und Zeugnis

Fünf Lernkarten, immer knapp rechts neben der Linie, aufgesammelt durch Vorbeifahren (Abstand unter 1,9 m), kein Knopf. Marken nur auf der Minikarte.

| Karte | Jahr | s | seit | Punkt |
|---|---|---|---|---|
| 1 | 1517 | 285 | 0,9 | (-101.9, 11.3) |
| 2 | 1521 | 655 | 0,9 | (26.8, -219) |
| 3 | 1522 | 1230 | 1,2 | (252.8, -409.2) |
| 4 | 1525 | 1480 | 1,2 | (415.9, -313) |
| 5 | 1534 | 2505 | 0 | (797.6, -1006.2), 2,6 m über dem Boden, zählt nur in der Luft |

Weitere kleine Ziele: Versteck unentdeckt · beide Griffe gepackt statt geworfen · über die Rampe. Geheim: einmal links gefahren.

**Zeugnis** (Schlusskarte), vier Kopfnoten von 1 bis 5, es gibt keine 6:

| Fach | misst | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|---|
| Betragen | Rempler an Personen und Fahrzeugen | 0 bis 1 | 2 bis 3 | 4 bis 6 | 7 bis 9 | ab 10 |
| Fleiß | Ankunft (Uhr) | bis 9:08:20 | bis 9:08:50 | bis 9:09:25 | bis 9:10:00 | später |
| Ordnung | Käthes Frisur: Stürze und harte Wandtreffer | 0 | 1 | 2 | 3 bis 4 | ab 5 |
| Mitarbeit | Karten (5) + Versteck + Griffe + Rampe = 8 | 7 bis 8 | 5 bis 6 | 3 bis 4 | 2 | 0 bis 1 |

Gesamt = Schnitt der vier (bei „befreit“ der drei). Stempel „REIFE LEISTUNG“. Prädikat: bis 1,25 „mit Auszeichnung“ · bis 2,25 „gut“ · sonst „bestanden“.

Sätze unter den Noten (je Fach einer, nach Note 1 / 2 bis 3 / 4 bis 5):
- Betragen: „Alle stehen noch.“ / „Alle stehen wieder.“ / „Die Stadt hat uns gesehen. Aus der Nähe.“
- Fleiß: „Eine Stunde und zwei Minuten zu früh.“ / „Zu spät, aber eine Stunde zu früh.“ / „Fleiß ist auch, wenn man ankommt.“ (Zeiten passend einsetzen)
- Ordnung: „Der Dutt sitzt.“ / „Der Dutt saß.“ / „Welcher Dutt?“
- Mitarbeit: „Weiß jetzt mehr als der Schwan.“ / „Hat zugehört, zwischendurch.“ / „Hat gelenkt. Ist auch was.“
- Gesamteinschätzung (immer): „Das Kind fährt zügig und hört auf die Polizei, wenn es muss. Gezeichnet K. Bornemann, Mitfahrerin.“
- Sonderlob, nur wenn links gefahren: „Einmal falsch abgebogen. Trotzdem angekommen. Kenn ich.“

**Belohnung**: beim ersten Mal 96 €, danach je 15 €, bei besserem Schnitt 10 € extra. Wer einen Abschnitt übersprungen hat (`geblaettert`): 5 €, keine Bestleistung, keine Post, Unterzeile „Mit Vorblättern“, Fleiß „befreit“. Dazu beim ersten Mal „Post von Bolle“: 10 € für das Fahren in einem Einkaufszentrum, mit Fettfleck, auf der Rückseite „Glückwunsch“. Bestwert (Schnitt, Uhr, Karten) steht an der Startmarke und in der Telefon-App.

## 8. Andere Fahrzeuge

Erlaubt ist, womit man bei der Marke ankommt; sonst steht die Schwalbe bereit. Die Strecke ist für alle dieselbe. Bolle folgt auch einem Auto nicht in die Passage: „Mit dem Dienstwagen fahr ich nicht einkaufen. Das muss ich alles aufschreiben.“ (ersetzt bei Autos die Zeile bei s 690).

| Fahrzeug | Käthe sitzt | Zeile beim Aufsteigen | Besonderheit |
|---|---|---|---|
| Schwalbe, Moped | Sozius (`pillion`) | | Vorgabe |
| Motorrad | dahinter (`mitfahren`) | Wo ist denn hier der Gepäckträger? Ach. Das bin ich. | |
| Fahrrad, Lastenrad | dahinter / in der Kiste | Fahrrad. Na gut. Ich tret im Geiste mit. | Uhr startet bei 200 |
| Auto bis 1,85 m Breite | Beifahrersitz | Im Auto? Da sieht ja keiner meine Frisur. | in der Passage: „Spiegel einklappen! Und Bauch einziehen!“; Bolle kommt rechts; statt Hinterrad zählt Drift |
| Trabant | Beifahrersitz | Ein Trabi. Dann sind wir um zehn nach zehn da. | leiser Vorgriff auf die Pointe |
| E-Scooter | | Da passt nur einer drauf. Und der bin nicht ich. | abgelehnt, Schwalbe |
| Lkw, Bus, Pferd, Boot, Flugzeug, Kehrmaschine | | Damit? Nee. Nimm die Schwalbe. | abgelehnt, Schwalbe |

Wechselt man unterwegs das Fahrzeug, setzt A Käthe beim nächsten Aufsteigen um. Zu Fuß kommt man voran, Käthe wartet und meckert.

## 9. Musik und Klang (nur vorhandene Namen)

| Stelle | Musik | Geräusche |
|---|---|---|
| Kamerasturz | `music('aus')` | `churchbell` 1×, `wind`, dann `knock` an der Tür |
| Titel | `music('race')`, `heat(.35)` | `press` auf das Titelwort, `schwalbe:kick` |
| Verfolgung | `race`, heat nach Puls | `siren` am Wagen, Megafon: `static` kurz vor jeder Silbe |
| Passagentür | | `whoosh`, `ding` vor der Durchsage |
| Versteck | `music('tense')`, `heat(.2)` | Motor aus, `clank` leise (Auspuff knackt), `duck` |
| Film `wende` | `music('melancholy')` | `hiss` (Martin), `paper`, `phone` |
| „AUSWEIS!“ | Schlag `drum`, dann `music('festival')` | |
| Bolle ist da | `music('race')`, `heat(.9)` | `siren`, `cheer` leise |
| Griff | | `whoosh`, `pop` (Mettbrötchen), `success` (Ausweis) |
| Lindenfeld ab s 2215 | `music('aus')` | nur Motor und `wind` |
| nach „Fahr rechts“ | `music('race')`, `heat(1)` | |
| Rampe | Zeitlupe dämpft alles | `whoosh`, `gasp`, Landung `thud` |
| Ankunft | `music('aus')` | `skid`, `schoolbell` |
| Mauer | `music('melancholy')` | `clock` im Zeitraffer |
| Zeugnis | `music('victory')` | `stamp` je Note, `coin` |

Unbekannte Namen sind harmlos (leiser Klick). `music(null)` am Ende gibt die gewohnte Musik zurück.

## 10. Gemeinsame Regeln für den Code

- Jeder Teil B bis E ist **eine Fabrik**: `export function name(s, o = {}) -> Griff`. Aufruf ohne Warten, schwere Dinge baut `await griff.bereit`. `s` ist die `Szene` aus `story-szene.js`.
- Aufräumen: Die Fabrik meldet sich selbst an (`s.merke(() => griff.weg())`), `weg()` darf mehrfach laufen, danach ist nichts mehr in Szene, Welt, DOM, Audio, `ctx.time.scale` (= 1), Kamera (`cam.override(null)`), Verkehr.
- A ruft alle Fabriken **vor dem ersten `s.step`** auf. Dadurch überleben sie Wiederholungen. Alles, was sich bei einer Wiederholung zurücksetzen muss, geht über die unten genannten Aufrufe (`akt`, `starte`, `halt`), sie sind beliebig oft und in beliebiger Reihenfolge erlaubt.
- Jedes Versprechen läuft über `s.pending(setup, hilf)` **mit** `hilf`, sonst hängen Überspringen und Selbsttest. Bricht die Mission ab, platzt es mit `Stopp`: nicht abfangen.
- B, C, D, E importieren einander **nicht** und rufen einander nicht auf. Alles läuft über A oder über Ereignisse auf `ctx.bus`.
- Fehlt ein Teil oder wirft er, spielt die Mission weiter (A hat für jeden eine leere Notfassung).
- Einheiten: Meter, Sekunden, Bogenmaß, m/s. `s` und `seit` wie in `LINIE`. Alle Texte Deutsch.
- Nichts je Bild neu anlegen. Zusammen höchstens 60 Zeichenaufrufe und 150 000 Dreiecke zusätzlich.
- Reihenfolge je Bild: erst A (Fortschritt `s`, Uhr), dann E, B, D, C, so wie die Fabriken in Abschnitt 12 aufgerufen werden (`s.tick` läuft in Anmeldereihenfolge). Jeder Aufruf einer Fabrik darf sich auf `W.fahrt` verlassen, nicht auf die anderen Griffe.

**Allein testen**, ohne auf die anderen zu warten (im Browserlauf per `--eval`):

```js
const { Szene } = await import('/src/story/story-szene.js'), { LINIE } = await import('/.shots/mission/strecke-m1.js');
const sys = { ctx: E, auto: false, speichere() {}, log() {} }, s = new Szene(sys, { id: 'test', title: { de: 'Test' } }, { schritte: [], data: {}, belohnung: [], zeit: 0 });
E.story.active = true; E.story.szene = s; E.story.ohnePolizei = true;      // story.update ruft s.update
const q = LINIE.an(1806), v = E.schwalbe.hol(q.x, q.z, q.h) ?? E.schwalbe.mine; E.player.enter(v);
// … eigene Fabrik aufrufen, danach: s.dispose(); E.story.szene = null; E.story.active = false;
```

## 11. Aufteilung und Schnittstellen

| Teil | Dateien (nur diese) |
|---|---|
| **A** Ablauf | `src/story/missionen.js`, `src/story/missionen/m1.js`, `src/story/missionen/strecke-m1.js`, dazu genau eine Zeile in `src/systems.js` |
| **B** Fahndung | `src/story/mission-fahndung.js` |
| **C** Kino | `src/story/mission-kino.js` |
| Spiegel und Blaulicht | `src/story/mission-spiegel.js` (Rahmen des Spiegels in `mission-anzeige.css`, `.ma-spiegel`) |
| **D** Kulisse | `src/story/mission-kulisse.js` |
| **E** Anzeige | `src/ui/mission-anzeige.js`, `src/ui/mission-anzeige.css` |

### A: `src/story/missionen.js` und `src/story/missionen/m1.js`

Zeile in `src/systems.js`, direkt nach `story`: `{ id: 'missionen', text: 'Ein Auftrag liegt bereit', last: .2, load: () => import('./story/missionen.js') },`

```js
// System ctx.missionen
missionen.liste                        // [{ id, titel, unter, kurz, start: {x, z}, mal, beste: { schnitt, uhr, karten } | null }]
missionen.aktiv                        // null | id
missionen.s                            // Fortschritt auf der Linie in m (0, wenn nichts läuft)
missionen.uhr                          // Sekunden seit 9:00:00 | null (ohne Uhr)
missionen.start(id, { halt } = {})     // -> Promise<Zeugnis | null>; halt: 'start' | 'kloster' | 'wende' | 'stern' | 'linden' beginnt dort (Test, „Ab letztem Halt“)
missionen.stop()                       // -> Promise; bricht ab, alles aufgeräumt, freie Stadt
missionen.probe(id, { halt, sek = 90 }) // -> Promise<{ ok, bei, protokoll, fehler }>; spielt sich selbst durch wie story.probe

// src/story/missionen/m<Nr>.js, geladen mit import.meta.glob('./missionen/m*.js')
export default { id, titel: { de }, unter: { de }, kurz: { de }, marke: { x, z }, start: { x, z, heading, hour, weather }, linie: LINIE, rollen: { kranz: {…}, … }, halte: [{ id, s, name, uhr }],
  async run(s, W) { return Zeugnis; } };
// W: { fahrt, uhr, fahndung, kino, kulisse, anzeige }   die vier letzten sind die Griffe von B, C, D, E
W.fahrt.s                              // Fortschritt in m, wächst nur
W.fahrt.seit                           // Abstand zur Linie in m, > 0 = rechts
W.fahrt.v                              // Fahrzeug des Spielers | null
W.fahrt.art                            // 'zweirad' | 'auto' | 'fuss'
W.fahrt.von(s)                         // Fortschritt für einen Schritt neu setzen
W.fahrt.bei(s, fn)                     // -> abmelden(); fn() einmal, sobald der Spieler s erreicht
W.fahrt.bis(s)                         // -> Promise, sobald der Spieler s erreicht (Überspringen setzt ihn dorthin)
W.fahrt.leer(s = alles)                // vergisst, was bis s noch angemeldet ist;  W.fahrt.gesprungen: der Abschnitt davor wurde übersprungen
W.unterwegs, W.alleine                 // es wird gefahren (setzt das Drehbuch) · der Spieler ist ohne Käthe unterwegs (setzt A): kein Fortschritt
W.runde                                // lebt über alle Anläufe: mal, frei, gehoert, begonnen, gefahren, geblaettert
W.uhr.jetzt                            // Sekunden seit 9:00:00, setzbar
W.uhr.an(ja)                           // laufen lassen, anhalten
// Zeugnis: { id, uhr, frei: bool, rempler, stuerze, karten: [Nr], versteck: bool, griffe: 0..2, rampe: bool, links: bool, noten: { betragen, fleiss, ordnung, mitarbeit }, schnitt, praedikat, geld, post, neu: bool }
```

Fremde Oberflächen fasst A nur zur Laufzeit an und stellt sie danach zurück: `menue()` (Startmenü „Reife Leistung“, Pausenmenü mit Überspringen, Halt und Abbrechen), `knoepfe()` (goldene Knöpfe am Telefon), `mitKaethe()` (Hol Käthe ab), dazu Schnellreise, Taxi und Sprechblasen, solange die Mission läuft.

Ereignisse von A auf `ctx.bus`: `mission:start { id }`, `mission:halt { id, halt, s }`, `mission:ende { id, geschafft, zeugnis }`. **Nicht** `story:start` oder `story:end` senden (die Schwalbe und die Erfolge hören darauf).

Pflichten von A: Vor dem Start `story.stop()`, laufendes Minispiel beenden, `jobs.cancel()`, vorhandenen Sozius wegschicken (`ctx.schwalbe?.sozius?.weg?.(true)`). Während der Mission `story.active = true`, `story.szene = s`, `story.ohnePolizei = true`, `story.vorrang = true` (keine Minispiele), `story.marke(false)`; damit funktionieren Pause, Weiterblättern, Schwalbenruf, ruhige Passanten ohne fremde Änderungen. `s.update` ruft dann `story.update` auf, A nur, wenn `ctx.story?.szene !== s`. Am Ende alles auf den alten Wert, `story.marke()`. Startet jemand ein Kapitel, bricht `story.stop()` die Mission sauber ab. Marke und App nur, wenn weder Geschichte noch Minispiel läuft. Speicherschlüssel `missionen`. Zeilen spricht A nur über `anzeige.sag`, nie über `s.say`.

### B: `src/story/mission-fahndung.js`

```js
export function fahndung(s, { linie, fahrt }) -> F      // fahrt = W.fahrt (nur lesen: s, seit, v, art)
F.bereit                               // Promise
F.puls                                 // 62..190
F.stufe                                // 0..5
F.art                                  // 'aus' | 'abhaengen' | 'anlocken' | 'staffel' | 'kolonne'
F.ziel                                 // null | Zielpuls (nur 'anlocken')
F.sieht                                // bool, ein Verfolger sieht den Spieler
F.abstand                              // m zum nächsten Verfolger, 999 ohne
F.starte(art, o)                       // wechselt die Betriebsart, auch aus jeder anderen heraus
   // 'abhaengen' { puls = 95, min = 95, max = 139, zuVon: 456, zuBis: 700 }   zwischen zuVon und zuBis kann kein Wagen folgen
   // 'anlocken'  { puls = 71, ziel = 150, sek = 35 }
   // 'staffel'   { seite = -1 }      Bolle neben dem Spieler, -1 links, 1 rechts
   // 'kolonne'   {}                  alle vorhandenen Wagen hinter dem Spieler, ohne Druck
F.grenzen(min, max)                    // Puls in 'abhaengen' einklemmen, weich (höchstens 12 je Sekunde)
F.setze(puls)                          // sofort
F.halt()                               // Art 'aus', alle Wagen bleiben stehen, Sirenen aus
F.wagen(wer)                           // null | { v, x, z, h }   wer: 'bolle' | 'kranz' | 'rettung'; v = Fahrzeug
F.stelle(wer, { x, z, h, licht })      // Wagen hinstellen (parkt), legt ihn bei Bedarf an; licht = Blaulicht
F.folge(wer, { s, abstand })           // Wagen reiht sich hinter dem Spieler ein, s = Ort des Einsetzens (außer Sicht)
F.fort(wer)                            // Wagen biegt ab und verschwindet außer Sicht
F.zufuss(an)                           // Bolle rennt zu Fuß neben dem Spieler (nur Schritt 2 am Anfang)
F.versteckt({ x, z, r = 8, sek = 6, gilt }) // -> Promise<{ entdeckt: 0..2 }>   Suchspiel, wartet auf Stillstand im Kreis (m1 nimmt r 12)
F.schiesst(wer, { von, bis, hinten })  // -> Promise<bool>   aus der nächsten Seitenstraße knapp vor den Spieler, erfüllt, sobald er im Bild steht
F.schlange()                           // zieht Rettungswagen und Kranz außer Sicht dicht hinter Bolle zusammen
F.griff({ ding, zurueck, bis })        // -> Promise<'gepackt' | 'geworfen'>   ding, zurueck: Object3D | null; bis: s, ab dem geworfen wird
F.griffStand                           // { anteil: 0..1, spalt: m, gut: bool } | null, solange ein Griff läuft
F.sperre({ x, z, h })                  // Kranz stellt sich quer
F.oeffne()                             // -> Promise, Kranz setzt 3 m zurück, Durchfahrt mindestens 2,2 m frei
F.weg()
```

Griff: Fenster 1,0 bis 2,4 m zwischen Fahrer und Wagenseite, 30 bis 60 km/h, 2 s am Stück (sonst fällt der Balken langsam zurück). Bolle rückt selbst auf 2 m heran, wenn der Spieler die Spur auf ±1,5 m hält. Kein Knopf nötig. Arm am Fenster baut B.

Ereignisse von B: `mission:verraten { mal }`, `mission:daneben { d }`, `mission:licht` (alle nur im Versteck), `mission:stufe { stufe, vorher, puls }`, `mission:sicht { sieht }`, `mission:stueck { art, punkte }` mit `art`: `hinterrad | drift | hupe | knapp | rot | tempo | sprung | wiese`.

Bauweise: Verfolger sind eigene Fahrzeuge (`vehicles.spawn('polizei' | 'krankenwagen', …, { temp: true, driver: 'npc' })`, `v.kinematic = true`) auf der **Krumenspur des Spielers** (ein Punkt je Meter), am Boden gehalten, Hinterachse nachgezogen. So fahren sie nur, wo der Spieler fuhr. Außer Sicht dürfen sie auf der Linie neu einsetzen. `s.chase` und die Klasse `Bolle` nicht verwenden, `traffic*.js` nicht ändern. Verkehr über `traffic.setDensity` und `traffic.sperre`: Dichte 0,5 in Schritt 2 bis 4, 0,3 ab Schritt 5, Sternstraße und Schillerstraße gesperrt; alten Wert merken.

### C: `src/story/mission-kino.js`

```js
export function kino(s, { linie, fahrt }) -> C
C.bereit                               // Promise
C.film                                 // null | Name des laufenden Films
C.zeige(name, { zeilen = [], sag, wer = {}, ding = {} }) // -> Promise<'fertig' | 'uebersprungen'>
   // name: 'auftakt' | 'wende1' | 'wende2' | 'ankunft' | 'mauer' | 'abfahrt'
   // zeilen: [{ bei, wer, text, art? }] in Reihenfolge, bei = Name der Einstellung; C zeigt eine Einstellung mindestens, bis ihre Zeilen durch sind
   // sag(zeile) -> Promise: spricht die Zeile (ist anzeige.sag);  wer: { kaethe: Figur, bolle: Figur, … };  ding: { einladung: Object3D, … }
C.senk(k)                              // schiebt das Bild um k der Bildhöhe nach oben, Platz für die Antworten; 0 = normal
C.platz(sek)                           // bool, ist gerade Zeit und gerade Strecke für einen Blick?
C.blick(name, { ziel, sek, beginn } = {}) // -> Promise<bool>   kurzer Fahrblick, der Spieler lenkt weiter; false = ausgelassen, beginn() beim ersten Bild
   // name: 'zurueck' (Verfolger im Rücken) | 'passage' (tief und eng) | 'seite' (Staffel) | 'polonaise' (von vorn auf die Schlange) | 'sprung' | 'kuppeln' (Schule taucht auf) | 'lauer' (im Versteck, von vorn) | 'verfolgt' (alle rennen hinterher)
C.zeitlupe(faktor, sek, { fov } = {})  // -> Promise   sek in echter Zeit, weiche Rampen von .15 s, danach genau 1
C.aus()                                // sofort zurück zur Spielkamera
C.weg()
```

- Filme: Balken über `s.karten.balken`, Spieler gesperrt (`player.lock('mission')`), Leertaste, E oder Tippen = nächste Zeile, Esc = ganzer Film. Übersprungen heißt: Endzustand genau wie nach dem Zuschauen (Figuren, Uhrzeit), höchstens 0,4 s Blende. `wende1` geht bis zur Wahl, `wende2` danach.
- Fahrblicke höchstens 2 s, nie in Kurven (Krümmung der Linie prüfen), nie häufiger als alle 12 s, Übergang .4 s hin und .6 s zurück, Beginn nur mit der Kamera hinter dem Fahrer (sonst führe der Bogen in engen Gassen durch sein Gesicht) und ohne stehendes oder langsameres Fahrzeug voraus, Rückkehr genau hinter das Fahrzeug (`cam.yaw = v.heading`, `cam.snap(true)`). In der Fahrersicht (`cam.mode === 'first'`) entfallen sie bis auf `sprung`.
- „Kamera wackelt“: `ctx.settings.wackeln === false` oder `prefers-reduced-motion` heißt kein Wackeln, keine Fahrblicke, Zeitlupe nur mit .6 statt .35. Den Schalter im Menü gibt es noch nicht; Vorgabe ist an.
- In der Passage bleibt die Kamera unter 3,6 m (Decke gut 4 m).
- Einstellungen, x / Höhe über Boden / z. **auftakt**: `turm` von (-384, 62, -52) auf die Turmspitze (-407.9, 58, -10.9), fällt in 5,5 s auf (-370, 2.2, -21) mit Blick auf Käthe (-376, 1.2, -14.5) · `tuer` (-373.2, 1.5, -17) auf Käthe, dahinter die Tür · `einladung` Großaufnahme, Daumen auf der Uhrzeit, im Hintergrund unscharf Bolle, der etwas aufhebt · `gespraech` über deine Schulter · `bolle` (-372, 1.1, -19) auf Bolle, winkend · `start` tief neben dem Vorderrad (-386.5, .6, -18), Schwalbe rollt aus dem Bild. **wende1/2**: `still`, `kaethe`, `zettel`, `martin`, `telefon`, `tasche`, `groschen` rund um (152, -246), Blick nach Westen und Norden. **ankunft**: `tuer` (958, 1.6, -1074) auf den Südeingang (953.8, 1.5, -1084), `alle` vom Eingang zurück auf den Vorplatz, `kaethe` nah. **mauer**: `reihe` (972, 1.3, -1059) auf die Bank (972, .9, -1066), Schatten wandern (Uhr 9,17 → 11,0 in 4 s), `heraus`, `fenster` auf einen Baummieter der Südseite mit Martin, `zettel` Großaufnahme. **abfahrt**: `sattel` nah, `weg` von (944, 3, -1046) nach Westen, ihr fahrt vom Betrachter weg, Kamera steigt auf 25 m.
  Das sind Vorschläge; C prüft freie Sicht mit `world.raycast` und mit Standbildern und darf Kamerapunkte ändern, nicht die Namen.

### Spiegel: `src/story/mission-spiegel.js`

```js
W.spiegel = spiegel(s, { W })   // räumt sich mit der Szene weg und gibt ctx.render zurück
W.spiegel.stat                  // { ms: Kosten eines Spiegelbilds, je: umgelegt auf jedes Bild des Spiels, n: Zeichenaufrufe, an, seite: Pixel, bilder }
```

- Kosten: Zielwert 1 ms je Bild des Spiels, Grenze 1,5 ms. Der Takt richtet sich nach der gemessenen Zeit (jedes 3. bis 12. Bild), 96 bis 208 Pixel, Sicht 95 m, keine neuen Schatten, kein Rauch vor der Linse.
- Messen mit Grafikkarte: `.shots/mission/kosten.js` rechnet je 24 Bilder mit und ohne Spiegel hintereinander (`W.spiegel.vorher` ist das Bild ohne ihn).

### D: `src/story/mission-kulisse.js`

```js
export function kulisse(s, { linie, fahrt }) -> K
K.bereit                               // Promise, alles gebaut (vor dem Auftakt, höchstens 1,5 s)
K.akt(name)                            // richtet einen Abschnitt her und räumt fremde weg
   // name: 'start' | 'altstadt' | 'passage' | 'versteck' | 'verdacht' | 'staffel' | 'lindenfeld' | 'schule' | 'mauer' | 'aus'
K.karten                               // [{ nr: 1..5, jahr, s, x, y, z, da: bool }]
K.kartenNeu(nummern)                   // setzt, welche Karten schon gesammelt sind
K.rampe                                // { x: 790.4, z: -1006, h: -1.543, lang: 6, breit: 3.4, hoch: 1.3, s: 2498 }
K.ding(name)                           // -> Object3D (immer dasselbe), für Figur.hold oder eigene Zwecke
   // 'einladung' | 'ausweis' | 'mettbroetchen' | 'bratwurst' | 'spickzettel' | 'handtasche' | 'megafon'
K.martin(was)                          // 'klaut' (frisst Käthes Zettel, fliegt weg) | 'fliegt' (neben dem Spieler über die Rampe) | 'fenster' (sitzt im Baum) | 'laesstfallen'
K.punkt(name)                          // -> { x, y, z, h }   'kaethe' | 'du' | 'bolle' | 'fahrzeug' | 'jona' | 'kalle' | 'hausmeister' | 'bank1'..'bank5' | 'baum' | 'zettel'
K.jubel(stark = 1)                     // Leute an der Strecke klatschen, 0..1
K.weg()
```

Ereignisse von D: `mission:karte { nr, jahr }` (einmal je Karte, D prüft den Abstand selbst), `mission:rampe { was: 'sprung' | 'vorbei', weite }`, `mission:tuer { auf: bool }`.

Die sprechenden Hauptfiguren (Käthe, Bolle, Jona, Kranz, Kalle, Hausmeister) stellt **A** mit `s.npc` an `K.punkt(…)`. Statisten baut D (`people.make({ fern: true })`, höchstens 12 gleichzeitig, reagieren mit Kopfdrehen, Klatschen, Beiseitespringen).

| Akt | baut und räumt |
|---|---|
| `start` | Reisegruppe (4) am Schlossplatz, drei Tauben |
| `altstadt` | freie Bahn: `furniture.frei` alle 2 m entlang s 296 bis 511 mit r 2,4 (Marktstände daneben bleiben), Karte 1, Jona-Grill mit Rauch bei Käthes Eck, 5 Statisten am Markt, zwei Baken bei (14, -64) (umfahrbar über `onHit`) |
| `passage` | leuchtende Schaufenster, 6 Kübel nur dort, wo mindestens 1,4 m neben der Linie bleiben, 3 Aufsteller „Socken 3 für 5 €“, Schiebetüren an beiden Enden (öffnen ab 22 m, kein Kollisionskörper), 4 Statisten, Karte 2 |
| `versteck` | freie Bahn s 746 bis 830 mit r 2,4, Ring gibt A vor, zwei Enten, Laub |
| `verdacht` | Karten 3 und 4, sonst nichts |
| `staffel` | freier Fahrbahnrand, ein Dutzend Winkende ab s 1950 |
| `lindenfeld` | Hinweisschild bei (661.5, -987) (links „Ostsee 300 km“, rechts „Hundertwasserschule 300 m“), Baken neben Kranz, Baustelle: Rampe, 8 m Betonrohre dahinter in der Mitte (Breite 3 m, vor s 2509 zu Ende), Sandhaufen, Bagger, Absperrband, Karte 5 |
| `schule` | Wimpelkette, 8 Schüler, goldener Haltering bei (957, -1059), Bank mit 5 Plätzen bei (972, -1066) |
| `mauer` | Baum im Südfenster für Martin (vorhandenen Baummieter nutzen), Brotpapier, Kaffeebecher |

Rampe: Körper wie in `schwalbe-orte.js` (`type: 'poly'`, `walkable`, `top(x, z)`), Höhe `1.3 * t^1.3` über 6 m. Gemessen: 22 km/h 3,6 m weit, 36 km/h 6,7 m, 50 km/h 11,5 m, 65 km/h 17,3 m. Die Rohre haben deshalb **keinen** Kollisionskörper, wer zu kurz springt, rumpelt durch Sand.
Bäume nur mit `vegetation.clear`, Möbel nur mit `furniture.frei` (vorhandene Rückgabe aufrufen). Wahrzeichen bleiben unberührt.

### E: `src/ui/mission-anzeige.js` und `src/ui/mission-anzeige.css`

```js
export function anzeige(s, { rollen = {} }) -> M        // rollen: Name, Aussehen, Stimme je id (Abschnitt 1), ergänzt FIGUREN
M.bereit                               // Promise
M.titel({ titel, unter, ms = 2600 })   // -> Promise   Titelwort knallt ins laufende Bild, kein Vollbild, hält das Spiel nicht an
M.auftrag(text | null, { neben } = {}) // Zielzeile, gleich bleibender Text blinkt nicht neu
M.zwischen(text | null, { neben } = {}) // drängt sich vor den Auftrag („Hol Käthe ab.“), null = der alte steht wieder da
M.leer()                               // bricht alles Gesprochene ab und vergisst, was wartet
M.wahl(texte, { frage, wer })          // -> Promise<Nr>   Antworten als flacher Streifen, das Gesicht bleibt frei
M.uhr(sek | null, { ziel = 600, ende = 780 } = {}) // Anzeige „9:04:20“ und „Prüfung 9:10“; null = weg. Aufruf je Bild erlaubt
M.puls(f | null)                       // f: { puls, stufe, art, ziel } (F von B passt direkt). Aufruf je Bild erlaubt
M.stueck(wort, punkte)                 // Gutschrift neben der Pulsuhr
M.griff(g | null, { text } = {})       // Balken für den Staffellauf, g: { anteil, spalt, gut }
M.karten(liste)                        // [{ nr, jahr, da }], fünf kleine Felder
M.halt(name)                           // „Halt: Klosterstraße“, 2 s
M.sag(zeile)                           // -> Promise<bool>   true = gesprochen, false = verworfen
   // zeile: { wer, text, rang = 2, art = 'da', ms, pos, tun, gilt, sofort, kette }   art: 'da' | 'megafon' | 'funk' | 'telefon' | 'durchsage' | 'uhr'
   // rang 1 wartet beliebig, 2 höchstens 6 s, 3 höchstens 2 s; kette: [zeile, …] folgt lückenlos, ihre Zeilen vom Rang 2 und 3 entfallen, wenn eine vom Rang 1 wartet
   // gilt: () => bool, vor dem Beginn gefragt, false = verwerfen (samt Kette); sofort: true schneidet die laufende Zeile ab; tun: () => {} beim Beginn
M.schweig(an)                          // true: nichts Neues beginnen, Wartendes vom Rang 2 und 3 verwerfen
M.redet                                // null | id
M.nochmal({ grund, halt, mal, ohneUhr }) // -> Promise<'halt' | 'vorn' | 'ohneUhr' | 'stadt'>
M.zeugnis(z)                           // -> Promise<'nochmal' | 'stadt'>   z = Zeugnis von A
M.weg()
```

- Sprechzeile: Kopf im Holzschnitt über `s.karten.portrait(id, def)`, Name, Text; Stimme `audio.play('blabla', { silben, ton, tempo, seed, telefon, frage, vol: .5 })` wie in `Szene.#zeile`. Dauer `1000 + 50 × Zeichen` ms, mindestens 1300, höchstens 6500. Pause zwischen Zeilen .25 s. Leertaste blättert beim Fahren **nicht** weiter (das ist die Bremse), in Filmen ja. Megafon: Text wackelt, „Krrk“ matt. Untertitel ausgeschaltet (`settings.subtitles === false`): nur Kopf und Ton, Schlüsselzeilen trotzdem mit Text.
- Lage: Auftrag oben links, Uhr und Puls oben rechts, Sprechzeile unten Mitte über dem Tacho, nie über Minikarte, Tacho oder Berührungsknöpfen. `ui.hide/show`, `ui.imFilm()` achten.
- Aussehen: Farben und Schriften nur aus `ui.css` (`--gruen, --papier, --tinte, --siegel, --messing, --schrift-plakat, --schrift-text, --ui`), Holzschnitt, Klassen mit `ma-`. Zeugnis: kariertes Papier, Stempel fällt schräg darauf, Noten stempeln nacheinander (überspringbar), Fettfleck auf Bolles Post.
- 360 px bis 4K, hoch und quer, Tastatur, Gamepad, Finger; Fokus sichtbar; Fenster über `ui.panel(node, { modal: true })`; Texte escapen; `prefers-reduced-motion` achten. CSS mit `import './mission-anzeige.css'`.

## 12. Wer ruft wen (Verdrahtung in `m1.js`)

```js
const M = anzeige(s, { rollen }), F = fahndung(s, { linie, fahrt }), K = kulisse(s, { linie, fahrt }), C = kino(s, { linie, fahrt });
s.tick(() => { M.uhr(uhr.jetzt); M.puls(F.art === 'aus' ? null : F); M.griff(F.griffStand); ctx.audio.heat((F.puls - 62) / 118); });
bus.on('mission:karte', ({ nr }) => { gesammelt.add(nr); M.karten(K.karten); M.sag(KARTE[nr]); });
bus.on('mission:stueck', ({ art, punkte }) => M.stueck(WORT[art], punkte));
fahrt.bei(80, () => M.sag(MEGAFON_1));                                   // Zeilen aus Abschnitt 4
await s.step('flucht', async () => { K.akt('altstadt'); F.starte('abhaengen', {}); fahrt.bei(296, () => F.grenzen(110, 159)); fahrt.bei(480, () => K.akt('passage')); fahrt.bei(505, () => F.grenzen(62, 159)); await fahrt.bis(690); });
```

Abmeldungen von `bus.on` gehören in `s.merke`. `K.akt('passage')` lässt die Kulisse der Altstadt stehen, bis sie außer Sicht ist.

Zählung für das Zeugnis (A): Rempler = `ped:hit` mit `player`, `vehicle:crash` des Spielers gegen Fahrzeuge ab Kraft 2,4 (höchstens einer je 1,5 s) · Frisur = `schwalbe:sturz` (sonst Aufprall ab 9) und `vehicle:crash` ohne `other` ab Kraft 4,5 · Rampe = `mission:rampe` mit `was: 'sprung'` · übersprungen = `runde.geblaettert` oder ein begonnener, nicht gefahrener Abschnitt.

## 13. Fertig heißt

1. `node tools/pruefe-code.mjs` ohne Fehler; eigene Datei ohne Konsolenfehler in einem Lauf mit `SHOT_LOCK=mission node tools/shot.mjs`.
2. `await E.missionen.probe('schlosskirche-schule')` gibt `ok: true`, danach: keine Reste in `ctx.scene` (Gruppe `story` weg), `ctx.time.scale === 1`, `story.active === false`, Verkehrsdichte wie vorher, Marke wieder da.
3. Jeder Halt einzeln startbar: `start(id, { halt })`.
4. Zweimal hintereinander spielbar, Abbruch mitten in jedem Schritt und in jedem Film sauber. In jedem Abschnitt einmal überspringen und danach bis zum Zeugnis kommen (`node .shots/mission/pr.mjs springe --datei .shots/mission/sz5.mjs` und `… ende …`, mit `SHOT_LOCK=mission` über `dran.mjs`).
5. Verfolger sichtbar: `node .shots/mission/ne.mjs --name a --halt start --takt 1500 --sek 150 --rede nein` (mit `SHOT_LOCK=mission` über `dran.mjs`), in „im Bild“ zählt `zusammen` (Hauptbild oder Spiegel) von `n` Bildern. Gemessen im Schritt `flucht`: 78 bis 93 % bis zum Markt, 70 % einschließlich Passage, wo Bolle nicht folgen kann (vorher 35 %).
6. Standbilder: Auftakt, Passage, Wendepunkt, Staffellauf, Rampe, Zeugnis (1280×720 und 390×844).
7. Einmal wirklich gefahren: mit Tastatur von Hand über die ganze Strecke, Uhr zwischen 9:08 und 9:10 bei normaler Fahrt. Sonst Uhr und Noten in `m1.js` nachstellen.

## 14. Noch zu belegen

Lernkarten: 1517 steht in `docs/recherche/schlosskirche-schloss.md` (Versand der Thesen am 31.10.1517), die Hochzeit am 13.6.1525 in `alltag-humor.md`, das Septembertestament 1522 in `altstadt-ost.md`. Dass der 31.10.1517 nach damaligem Kalender ein Sonnabend war, ist nachgerechnet. **Ohne Quelle im Projekt, nur Allgemeinwissen**: Worms 1521, „elf Wochen“, vollständige Bibel 1534. A trägt sie bei Gelegenheit in `docs/recherche` nach; bis dahin gelten sie als ungeprüft. „Ostsee 300 km“ ist gerundet und nicht nachgemessen. Die Spielzeiten (6 bis 7 Minuten) und die Pulswerte sind geschätzt, gemessen ist nur die Fahrzeit des Probefahrers.
