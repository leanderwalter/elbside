# Offene Punkte an den Nahtstellen

Gesammelt aus den Berichten der Baugruppen (Stand 23.12.2026, 06:00). Wer einen Punkt erledigt, trägt ihn mit einem Satz unter „Erledigt" ein. Wer neue Fehler in fremden Dateien findet, ergänzt sie hier.

## Fahrbahn und Gelände (wichtig, weil die Schwalbe überall durchkommen muss)
- 13 Hauskollisionen stehen quer auf befahrbaren Straßen, z. B. Scharrenstraße (9, -151) und Lilienthalstraße (582, -1026). Vermutlich Durchfahrten.
- B2 bei (-1119, 3152): Brückendaten springen um 3,5 bis 6,3 m.
- Unterführung Pratau bei (-407, 2453): Gelände gezackt, Autos stehen bis 1,7 m über dem Boden.
- Viele Brückenenden liegen 0,2 bis 2,3 m über dem Gelände. `rampen-modell.js` baut dort 44 graue Rampen ohne Markierung.
- `trains.js` findet 7 Bahnübergänge, `roads.js` 6. Einer hat wohl keine Schranken.
- Fußgängerbrücken bei (735, 290): Höhensprünge von 1 bis 1,7 m in den Daten, Fußgänger können hängen bleiben.
- 2 Ampelmasten und 4 Fußgängerampeln stehen noch auf Straße oder Weg, ein Oberleitungsmast am Kartenrand steht in einem Haus.
- `IM_HAUS` in `roads-osm.js` muss neu erzeugt werden, wenn sich die Hausdaten ändern (Fahrbahn-Gruppe hat sie geändert).
- Nie getestet: echte Fahrt und echter Gang über Brücken und Schranken, liegender Schnee auf Straßen.
- Der Stadthafen-Arm (x −1300 bis −1850, z 270 bis 345) fehlt in `water.json` als Wasser.
- Zum Flugplatz führt keine Straße in `roads.json`. Die Geschichte markiert den Weg nur mit Fahnen und Fackeln.
- Treppenstufe am Auslauf des Wendel-Sees (2256, 339): rund 1,1 m über der Elbe.

## Bild und Wetter
- Es regnet und schneit auch in Innenräumen (Schlosskirche, Druckerstube), solange deren Material nicht `dry: true` hat. Es gibt noch keine Innenraum-Abfrage für `himmel-wetter.js`.
- Auf „medium" waren die ersten Bilder nach dem Laden mehrfach stark überbelichtet.
- Ferne Hausblöcke werfen bei tiefer Sonne keinen Schatten, bis die Nahkacheln geladen sind.
- Ferne Wasserflächen unter weißen Wolken fast weiß.
- Schwarze Punkte in fernen Blumenwiesen, schwache Schattenstreifen auf weißen Flächen.
- Spielfigur wirkt auf der Wiese leicht über ihrem Schatten.
- `sky.js` wirft einen Fehler, wenn `scene.fog` null ist.
- Erstes Bild eines neuen Spiels: Die Kamera steht unter einem Sonnenschirm, der das halbe Bild verdeckt (Start in `player.js` bei (-40, 20), Blickrichtung 0).

## Leistung (auf ruhigem Rechner messen)
- Ziel 60 Bilder/s auf M1 bei „medium". Bisher nie auf ruhigem Rechner gemessen.
- Gelände rund ein Drittel, Wasser rund ein Viertel der Bildzeit in der Uferansicht. Stellschrauben: `GUETE` in `terrain.js`, `UFERSPIEGEL` in `water.js`.
- Abgestellte Mopeds nutzen bis 80 m das volle Modell (Schwelle in `bikes.js`).
- Pferde haben zwischen 80 und 430 m kein gröberes Modell.
- Zwei Luftbilder belegen rund 170 MB Grafikspeicher.

## Figuren, Tiere, Verkehr
- Spielfigur stand auf Gehwegen 4 bis 16 cm zu tief: `player.ground` rechnet jetzt `ctx.roads.height` mit (Fahrzeuge und Passanten taten es schon). `world.ground` selbst kennt den Straßenaufbau weiterhin nicht: wer Dinge auf Straßen stellt, muss `ctx.roads.height` dazurechnen.
- `story-schwan.js` baut einen eigenen Schwan. Übergabe an `animals.martin` in laufender Geschichte ungetestet.
- Autos halten an geschlossenen Schranken: gebaut, aber nie mit echten Zügen getestet. Ebenso Fußgänger und Tiere vor Autos.
- Busse und Lkw streifen in engen Straßen geparkte Reihen, am häufigsten in Pratau.
- Fußgänger laufen durch Geländer und Stühle.

## Wahrzeichen und Spiele
- Fußgängerbrücke am Bunkerberg: 18 Kanten in `roads.json` (Klasse 9, `br:1`, x 712–790, z 262–339) haben falsche Höhen bis y 23,3. `lib-osten-bunker.js` räumt sie zur Laufzeit weg, sauber wäre es in `tools/geo/roads.py`.
- Hauptbahnhof: Bahnsteige 2/3 und 4 sowie Gleis 2 und 4 liegen etwa 0,8 m zu hoch (`rail.json`).
- Nie ausgelöst: Elefantenrutsche, 3-m-Brett, 400-m-Lauf, Hüpfmatte, Übungsturm der Feuerwehr, Unterführung und Kasse am Bahnhof, „Wieder runter" am Rathaus und an der Stadtkirche.
- Versteckt sich `minigolf_platz` während des Minigolfs? Ungeprüft.
- Im Innenraum der Schlosskirche sind es rund 73.600 Dreiecke und 19 Zeichenaufrufe (Ziel 60.000 und 15).
- Nicht gebaut: Stadthalle (579, −884) und Phönix-Theater (540, −675) stehen als einfache Häuser da.
- Druckerei: In zwei Läufen mit allen Wahrzeichen war `cranachhof` auch nach 90 s nicht angemeldet.
- Hafenkran-Spiel nutzt eine eigene Kulisse bei (-2352, 381) statt des echten Krans (`landmarks.byId.hafen.result.crane`).
- Tischtennis: Außerhalb des Spiels fehlt die feste Platte bei (404,9 / -89,9), sie gehört in `furniture.js`.
- Medaillen: neuer Maßstab in `docs/PRUEFUNG.md`. Bei vielen Spielen verfehlt der Anfänger-Bot Bronze (Druckerei, Angeln, Steinhüpfen, Tischtennis, Brötchen, Rudern).
- `home/index.html` nennt feste Zahlen (40.922 Gebäude, 684 km, „gut 30 MB"). Der Start der gebauten Fassung lädt jetzt rund 10 MB, mit den vollen Luftbildern rund 21 MB.

- Tacho der Schwalbe zeigt auf zwei Bildern dauerhaft die Skala bis 160 statt etwa 100 (`ui.js`, `mehr.max` springt nach oben und bleibt dort). Bilder: `.shots/zeigen-ausfahrt-tag.png`, `.shots/zeigen-ausfahrt-nacht.png`. Gehört zur Aufgabe „oberflaeche".
- Ladenschilder tragen echte Namen aus OpenStreetMap, darunter Ketten wie „New Yorker". Vor einer Veröffentlichung entscheiden: lassen oder durch erfundene Namen ersetzen.
- Ausfahrt: Die Große Runde dauert rund 6 Minuten (Ziel 5), der Konvoi hat keine Kollision.
- Ballon: Eine Runde dauert 140 bis 155 s, Gold hat noch kein Bot erreicht.

## Noch nie geprüft
- Kein Klang wurde gehört. Zuerst anhören: Menü, Tag, Nacht, `radio_elbe`.
- Gamepad am echten Gerät, Touch am echten Telefon, Safari, Firefox.
- Kein Mensch hat gespielt. Alle Medaillen beruhen auf Bots.

## Erledigt
- Beleuchtetes Glas (`mat('darkglass', {lit})`) zeigte Rauten: Vorgabewert der Muster in `materials.js` auf 0 gesetzt.
- Gleise lagen im Westen bis 0,7 m unter dem Gelände, zwei Erdbuckel über den Schienen: `tools/geo/gleise_frei.py`.
- Zacken an Röcken in Menschenmengen (`people-crowd.js`, Knochengewichte unter 0,01 fielen weg).
- Wiederholte Meldung im HUD warf einen Fehler (`ui.js`, `toast`).
- Wasserabfrage merkte sich Gewässer, bevor das Freibad gebaut war (`player/water.js`).
- `world.waterLevel` nutzt jetzt die schnelle, vorsortierte Abfrage.
- `moped` ist immer die Schwalbe, das andere Moped heißt jetzt `spatzl`.
- Negativer Zeitschritt im ersten Bild (`main.js`).
- 404 in jedem Lauf: Es fehlte ein Seitensymbol in `index.html`.
- `rideables.js` fehlte im laufenden Testserver, dadurch gab es keine Pferde und Draisinen.
- Wegmarken wie „Dein Auto" blieben in Minispielen sichtbar (`ui.js`); Wahrzeichen tauchten wieder auf, wenn sie mitten im Spiel fertig wurden (`lib-hundert.js`).
- Fertige Webseite: `npm run build` baut, packt und prüft (`tools/ausliefern.mjs`), läuft in einem Unterordner. Bis zum ersten Bild 9,7 statt 26,0 MB (`docs/VEROEFFENTLICHEN.md`).
- „Worker undefined" in `roads.js`: Worker und Datendateien bekommen automatisch einen zweiten Versuch (`Lader` in `index.html`), danach eine Meldung auf Deutsch.
- Ausgefallene Systeme, verlorene Grafikkarte, Tabwechsel, Fenstergröße und Pixeldichte fängt `main.js` ab. Ohne WebGL 2 kommt ein Hinweis statt einer leeren Seite.
- `reversedDepthBuffer` geprüft und nicht übernommen: Auf dem Mac („medium") an acht Stellen kein messbarer Vorteil beim Flimmern; an einer davon störten nachladende Häuser den Vergleich. Himmel, Wasser, Nachbearbeitung und Auswahl liefen damit nur mit Zusätzen (`updateProjectionMatrix` für nackte `THREE.Camera`, `project`/`unproject` umrechnen, Lichtkegel in `trains-bild.js` andersherum verschieben). Die Ursache des restlichen Flimmerns ist nicht gefunden, die Tiefengenauigkeit ist es nach dieser Messung wohl nicht.
