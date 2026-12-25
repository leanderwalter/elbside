# Leistung: weniger Last, gleiches Bild

Gemessen mit `node tools/messung.mjs <ordner> <orte>`: fertige Webfassung, MacBook Air M1, Fenster 1440 × 790 bei doppelter Pixeldichte, Güte Mittel, immer dieselben Kamerapunkte. Watt = Prozessor + Grafik + Speicher des ganzen Rechners (Leerlauf 0,1 W). Im Spiel zeigt F3 (Mac: fn + F3) die Messwerte.

## Die drei größten Bremsen vorher
1. **Oberflächen je Bildpunkt** (rund 5,7 von 6,6 W der Grafik): Laternen- und Scheinwerferlicht wird auch mittags für jeden Punkt gerechnet, Wolkenschatten auch im Schatten (`gfx/welt.js`, Lichter aus `world/furniture-lights.js` und `vehicles/vehicles.js`).
2. **Der Bildregler füllt die Grafikkarte absichtlich** (`gfx/post.js`, `ZIEL` 12,2 ms von 16,7): Was anderswo gespart wird, geht sofort in mehr Auflösung.
3. **Volle Zeichenlast ohne Grund**: Im Pausenmenü und hinter verdeckenden Blättern läuft alles mit 60 Bildern/s weiter (`main.js`, 8,8 W in der Pause).

## Werte je Schritt
| Schritt | Ort | Watt | davon Grafik | Bilder/s | Prozessor ms | Aufrufe | Dreiecke Mio. | Texturen | Szene |
|---|---|---|---|---|---|---|---|---|---|
| 0 vorher | Markt | 10,3 | 6,5 | 60 | 9,6 | 382 | 0,97 | 176 | 1238 × 679 |
| 0 vorher | Weihnachtsmarkt | 10,3 | 4,9 | 60 | 10,1 | 423 | 1,14 | 181 | 900 × 494 |
| 0 vorher | Park | 8,8 | 6,1 | 60 | 6,4 | 198 | 0,70 | 144 | 1322 × 726 |
| 0 vorher | Nacht | 10,1 | 7,1 | 60 | 7,7 | 267 | 0,62 | 160 | 1350 × 741 |
| 0 vorher | Fahrt | 8,9 | 5,8 | 60 | 7,9 | 241 | 0,63 | 181 | 1153 × 633 |
| 0 vorher | Pausenmenü | 8,8 | 6,4 | 60 | 6,8 | 379 | 0,97 | 174 | 1181 × 648 |
| 2 Pause, 60 Bilder/s, Leinwand 1,5-fach | Markt | 9,7 | 5,8 | 60 | 9,6 | 381 | 0,97 | 176 | 1238 × 679 |
| 2 | Pausenmenü | 1,2 | 0,4 | 5 | 2,8 | 385 | 0,97 | 159 | 1153 × 633 |

## Ergebnis im Dauerbetrieb
Je Ort 20 bis 28 s warmlaufen lassen, dann 10 bis 12 s gemessen, Güte Mittel, vorher = Stand `16ce692`. Alle Orte vorher wie nachher mit 60 Bildern/s. Klammern: Prozessor / Grafik.

| Ort | Watt vorher | Watt nachher | Ersparnis | Szene vorher | Szene nachher | Aufrufe |
|---|---|---|---|---|---|---|
| Markt | 8,3 (2,4 / 5,9) | 5,8 (2,3 / 3,5) | 30 % | 1153 × 633 | 1209 × 664 | 377 → 379 |
| Weihnachtsmarkt, abends | 9,1 (4,1 / 5,0) | 7,5 (4,0 / 3,5) | 18 % | 900 × 494 | 1013 × 556 | 424 → 430 |
| Park | 8,0 (1,5 / 6,5) | 4,1 (1,3 / 2,8) | 48 % | 1406 × 772 | 1209 × 664 | 186 → 190 |
| Nacht | 8,7 (1,9 / 6,7) | 5,0 (1,7 / 3,3) | 42 % | 1322 × 726 | 1209 × 664 | 268 → 277 |
| Fahrt, 60 km/h | 8,4 (2,7 / 5,8) | 6,1 (2,5 / 3,6) | 28 % | 1125 × 618 | 1209 × 664 | 235 → 245 |
| Pausenmenü | 8,8 | 0,9 | 90 % | | | |

Stufen am Markt nachher: Niedrig 4,2 W, Mittel 5,9 W (Standard), Hoch 9,9 W (schärfer als früher, dafür wärmer).

## Was die Schritte tun
- **3** Lichter ohne Beitrag überspringen, Innenraum-Abfrage im Nebel ohne Feldkopie (`gfx/welt.js`).
- **4** Bodentabelle als Textur statt uniform-Feld (`world/terrain.js`); auf Mittel füllt der Bildregler die Karte nicht mehr auf (`GENUG` in `gfx/post.js`).
- **5** Keine Matrizen unter Unsichtbarem, Dachliste nur bei Änderung (`gfx/sicht.js`).
- **6** Stufen Niedrig, Mittel, Hoch; Mittel ist Standard.
- **7** Teure Orte (`TEUER` in `gfx/post.js`) behalten ungefähr die frühere Auflösung.
- **8** Nach unabhängiger Durchsicht: Das Weglassen von Schattenwerfern aus Schritt 5 ist wieder draußen (im Rückspiegel und in der fernen Karte hätten Schatten gefehlt, gespart hat es nichts Messbares). Der Bildregler schwingt auf anderen Karten nicht, stimmt auch bei 90 und 144 Hz und kennt Browser ohne Grafikuhr (`BLIND`).

## Was es schon gab oder nichts bringt
- Schon vorher da: Instanzen für Wiederholtes, zusammengefasste Häuserblöcke mit Sichtprüfung, Fern-Fassungen, Nebel, ruhende Schattenkarte für Festes, keine neuen Objekte je Bild.
- **Meshopt / Draco**: Es gibt keine Modelldateien, alles entsteht im Code. Die Geländedaten (2,9 MB) liegen etwa 7 % über der rechnerischen Untergrenze.
- **KTX2**: Die Luftbilder sind WebP und werden beim Laden schon für die Grafikkarte gepackt; KTX2 wäre größer im Netz. Ladezeit bei 50 Mbit/s vorher 5,6 bis 5,8 s, nachher 5,6 bis 5,7 s.
