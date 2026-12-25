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
