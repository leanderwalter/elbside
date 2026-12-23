# Offene Punkte an den Nahtstellen

Gesammelt aus den Berichten der Baugruppen (Stand 23.12.2026, 06:00). Wer einen Punkt erledigt, trägt ihn mit einem Satz unter „Erledigt" ein. Wer neue Fehler in fremden Dateien findet, ergänzt sie hier.

## Fahrbahn und Gelände (wichtig, weil die Schwalbe überall durchkommen muss)
- **Freigabe der Leitung für die Schwalbe-Netzprüfung (23.12., 14:20):** Blockierende Körper in `src/landmarks/stickstoffwerk.js` (ZAUN, `zaun`: Heuweg, Waldstraße, drei Werkszufahrten; zuerst), `osten.js`, `hafen.js`, `cranachhof.js`, `stadt-details.js` und `src/world/furniture-place.js` dürfen mit kleinen, genauen Ersetzungen versetzt oder entfernt werden. Bild und Kollision gemeinsam ändern, Zufahrten mit offenem Tor, Bachgeländer nur an echten Übergängen öffnen. Stelle direkt vorher neu lesen, andere arbeiten in denselben Dateien.
- `src/life/trains-bahn.js` (`uebergaenge`) meldet einen falschen Bahnübergang bei (918, 299): Dort führt ein Fußweg unter der Bahnbrücke hindurch. Die Höhe wird nur am letzten Stützpunkt geprüft, nicht am Schnittpunkt. Nach der Berechnung von `x`, `z` einfügen: `if (Math.abs(a.y + (b.y - a.y) * t - height(x, z)) > 1.4) continue;`. Die 6 Übergänge von `roads.js` sind richtig und haben alle Schranken.
- `src/landmarks/lib-osten-arsenal.js`: Der Körper des Westflügels (Eckpunkte (−8,6, −225), (−2, −154,1), (5,7, −162,8), (1,3, −216,5)) und geschlossene Glastüren versperren den Westausgang der Ladenpassage (Kante 3772). Nötig: Körper teilen und eine etwa 3,4 m breite offene Tür. Von Nord nach Süd ist die Passage frei.
- `src/landmarks/piesteritz.js` zeichnet die Häuser 3716, 7317 und 7318 ohne Durchgang. Drei Fußwege (Klasse 9) enden dort an der Wand.
- Grashalme wachsen durch flache Brückendecks (Dresdner Ring bei (925, 383)) und auf der Fahrbahn in Unterführungen (Pratau): `src/world/terrain.js`, `_pflanze`, lässt Kanten mit `br` und `tu` aus. Nötig: `tu` nur auslassen, wenn die Kante `y` hat, und nach `w.ground` zusätzlich `if (g.kind === 'bridge' && g.y - w.height(x, z) < .7) continue;`.
- `src/world/roads*.js`: feine helle Linie quer über die Fahrbahn an Stoßstellen, z. B. vor dem Bahnübergang Zahnaer Straße (3572, −511) und an den Deckenden der B2 (−1132, 3178). Vermutlich ein Spalt zwischen zwei Straßenstücken, nur Optik. Bilder: `.shots/naht/r8-0.png`, `.shots/naht/r2-1.png`.
- Wendel-Mündung bei (2007, 344): Der Bach hat in `water.json` nur einen Wasserspiegel (y 2,01), die Elbe liegt 1,07 m tiefer. Die offene Kante ist jetzt durch eine Uferschwelle im Gelände verdeckt. Sauber wäre ein abgestufter Wasserspiegel in `water.json`.
- Fußgängerbrücken bei (735, 290): Höhensprünge von 1 bis 1,7 m in den Daten, Fußgänger können hängen bleiben.
- 2 Ampelmasten und 4 Fußgängerampeln stehen noch auf Straße oder Weg, ein Oberleitungsmast am Kartenrand steht in einem Haus.
- `IM_HAUS` in `roads-osm.js` muss neu erzeugt werden, wenn sich die Hausdaten ändern (Fahrbahn-Gruppe hat sie geändert).
- Nie getestet: echte Fahrt und echter Gang über Brücken und Schranken, liegender Schnee auf Straßen.
- Der Stadthafen-Arm (x −1300 bis −1850, z 270 bis 345) fehlt in `water.json` als Wasser.
- Zum Flugplatz führt keine Straße in `roads.json`. Die Geschichte markiert den Weg nur mit Fahnen und Fackeln.

## Bild und Wetter
- Ferne Hausblöcke werfen bei tiefer Sonne keinen Schatten, bis die Nahkacheln geladen sind.
- `furniture-kit.js` legt Schnee mit eigenem `uSnow` auch auf Möbel unter Dach (Marktstände, Wartehäuschen). Abhilfe: im Shader mit `1. - weltInnen(P)` aus `gfx/welt.js` malnehmen.
- Autos, Züge und andere Weltgeräusche klingen in Räumen nicht dumpfer, nur Umgebung und Regen: `worldLP` in `audio/graph.js` ist für alle gemeinsam, `ctx.innen.an` (0..1) stünde bereit.
- Ohne Eintrag in `ctx.innen` sind noch: Rohrbrücken im Stickstoffwerk, kleine Pavillons bei (-14,5, -192,5) und (246, -205), Dachüberstände unter etwa 1 m. Die Exerzierhalle hat kein begehbares Foyer.
- Erstes Bild eines neuen Spiels: Die Kamera steht unter einem Sonnenschirm, der das halbe Bild verdeckt (Start in `player.js` bei (-40, 20), Blickrichtung 0).

## Leistung (auf ruhigem Rechner messen)
- Ziel 60 Bilder/s auf M1 bei „medium". Bisher nie auf ruhigem Rechner gemessen.
- Gelände rund ein Drittel, Wasser rund ein Viertel der Bildzeit in der Uferansicht. Stellschrauben: `GUETE` in `terrain.js`, `UFERSPIEGEL` in `water.js`.
- Ruckler auf 1 km mit 80 km/h (reine Rechenzeit, Skript `.shots/naht-bild/fahrt.mjs`): `car-models.js` baut jedes Automodell erst beim ersten Zeichnen, 4 bis 6 Spitzen von 9 bis 30 ms. Alle Typen beim Laden bauen, wie es `bikes.js` jetzt macht.
- Ruckler: `ui.frame` rechnet rund eine Sekunde nach dem Start einmal 157 bis 229 ms und im Bild danach 82 ms.
- Ruckler: Einrichten von Wahrzeichen unterwegs (`landmarks/index.js`) 10 bis 36 ms, `collectibles.update` 11 ms, `shop.update` 8 ms, das erste Zeichnen neuer Kacheln und Programme bis 48 ms.
- Wahrzeichen sind der größte Posten bei den Zeichenaufrufen: Markt 105 im Bild und 69 im Schatten, Collegienstraße 112, Elbufer 95, aus dem Innenraum der Schlosskirche bis 285, obwohl die Mauern alles verdecken. Gleiche Materialien der groben Fassungen (`grob|…`) zusammenlegen, kleine Teile ohne Schatten.

## Figuren, Tiere, Verkehr
- **Hupe der Schwalbe bleibt nach dem Absteigen für immer an** (`src/vehicles/schwalbe.js`, gemessen: H halten, dabei absteigen, 3 s später spielt `horn_moped` weiter mit -22 dB(A), lauter als der Motor). Ursache: ohne Fahrer läuft nur noch `_stumm()`, und das hält `hupTon` nicht an. Abhilfe in `_stumm()`: `this.hupTon?.stop?.(.05); this.hupTon = null; this.hupT = 0;`
- Spielfigur stand auf Gehwegen 4 bis 16 cm zu tief: `player.ground` rechnet jetzt `ctx.roads.height` mit (Fahrzeuge und Passanten taten es schon). `world.ground` selbst kennt den Straßenaufbau weiterhin nicht: wer Dinge auf Straßen stellt, muss `ctx.roads.height` dazurechnen.
- `story-schwan.js` baut einen eigenen Schwan. Übergabe an `animals.martin` in laufender Geschichte ungetestet.
- Autos halten an geschlossenen Schranken: gebaut, aber nie mit echten Zügen getestet. Ebenso Fußgänger und Tiere vor Autos.
- Busse und Lkw streifen in engen Straßen geparkte Reihen, am häufigsten in Pratau.

## Wahrzeichen und Spiele
- Fußgängerbrücke am Bunkerberg: 18 Kanten in `roads.json` (Klasse 9, `br:1`, x 712–790, z 262–339) haben falsche Höhen bis y 23,3. `lib-osten-bunker.js` räumt sie zur Laufzeit weg, sauber wäre es in `tools/geo/roads.py`.
- Hauptbahnhof: Bahnsteige 2/3 und 4 sowie Gleis 2 und 4 liegen etwa 0,8 m zu hoch (`rail.json`).
- Nie ausgelöst: Elefantenrutsche, 3-m-Brett, 400-m-Lauf, Hüpfmatte, Übungsturm der Feuerwehr, Unterführung und Kasse am Bahnhof, „Wieder runter" am Rathaus und an der Stadtkirche.
- Versteckt sich `minigolf_platz` während des Minigolfs? Ungeprüft.
- Im Innenraum der Schlosskirche sind es rund 73.600 Dreiecke und 19 Zeichenaufrufe (Ziel 60.000 und 15).
- Nicht gebaut: Stadthalle (579, −884) und Phönix-Theater (540, −675) stehen als einfache Häuser da.
- Druckerei: In zwei Läufen mit allen Wahrzeichen war `cranachhof` auch nach 90 s nicht angemeldet.
- Hafenkran-Spiel nutzt eine eigene Kulisse bei (-2352, 381) statt des echten Krans (`landmarks.byId.hafen.result.crane`).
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
- Regen, Schnee, Nässe und liegender Schnee enden an Räumen und Dächern: `ctx.innen` (`src/gfx/innen.js`) kennt Kirchen, Bahnhof, Panorama, Druckerstube, Durchfahrten, Brücken und Marktstände. Drinnen klingt Umgebung und Regen dumpfer, die Belichtung passt sich an.
- Überbelichtete erste Bilder: Der negative Zeitschritt im ersten Bild machte aus dem Blitzwert ein Vielfaches, und die Himmelskarte wurde damit gebaut. `sky.js` lässt den Blitz nur noch von 1 auf 0 fallen, und die Himmelskarte enthält nie einen Blitz.
- Ferne Wasserflächen: Alle 30 Teile der Himmelskarte stammen jetzt aus demselben Augenblick (Nähte im Mittel 1 % oder weniger). Elbe um 14 Uhr gemessen: fernes Wasser 165, Himmel am Horizont 209 bis 218 von 255.
- `sky.js` verträgt `scene.fog = null`.
- Fahrbahnen der Klassen 0 bis 6 (354 km) sind in den Daten überall frei. `tools/geo/fahrbahn_pruefen.py` fand vorher 362 Stellen, jetzt 0. Reparatur: `tools/geo/fahrbahn_frei.py`, muss nach jedem Lauf von roads.py, terrain.py oder buildings.py wieder laufen (Reihenfolge in `docs/DATEN.md`).
- Häuser quer auf der Straße: echte Durchfahrten haben jetzt eine Öffnung mit Wänden, Decke und Bogen (Feld `u`), z. B. Lilienthalstraße, Fleischerstraße, Elbstraße, Am Tore und die Ladenpassage am Arsenalplatz. Falsche Lagen wurden durch Versetzen der Achse (höchstens 1,6 m) oder Kürzen von Stichwegen behoben.
- Brückenenden liegen bündig auf dem Gelände: 0 statt 44 graue Rampen. `bridgeRamps` und `rampen-modell.js` bleiben als Sicherheitsnetz und bauen derzeit nichts. Auch B2 bei (-1119, 3152): Dort lagen nur die Deckenden bis 2,25 m zu hoch, die Sprünge kamen vom tiefen Gelände unter der Brücke.
- Unterführung Pratau (-407, 2453): Gelände und Böschungen geglättet.
- Gelände ragt nirgends mehr durch Brückendecks (vorher 34 Stellen, bis 0,42 m), außer am Bunkerberg (Stege ersetzt `lib-osten-bunker.js`).
- Schienen an Bahnübergängen liegen höchstens 0,15 m neben der Fahrbahn (vorher 79 Stellen bis 0,45 m).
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
- Fertige Webseite: `npm run build` baut, packt und prüft (`tools/ausliefern.mjs`), läuft in einem Unterordner. Bis zum ersten Bild rund 10 statt 26 MB (`docs/VEROEFFENTLICHEN.md`).
- „Worker undefined" in `roads.js`: Worker und Datendateien bekommen automatisch einen zweiten Versuch (`Lader` in `index.html`), danach eine Meldung auf Deutsch.
- Ausgefallene Systeme, verlorene Grafikkarte, Tabwechsel, Fenstergröße und Pixeldichte fängt `main.js` ab. Ohne WebGL 2 kommt ein Hinweis statt einer leeren Seite.
- `reversedDepthBuffer` geprüft und nicht übernommen: Auf dem Mac („medium") an acht Stellen kein messbarer Vorteil beim Flimmern; an einer davon störten nachladende Häuser den Vergleich. Himmel, Wasser, Nachbearbeitung und Auswahl liefen damit nur mit Zusätzen (`updateProjectionMatrix` für nackte `THREE.Camera`, `project`/`unproject` umrechnen, Lichtkegel in `trains-bild.js` andersherum verschieben). Die Ursache des restlichen Flimmerns ist nicht gefunden, die Tiefengenauigkeit ist es nach dieser Messung wohl nicht.
- Schwarze Punkte in fernen Blumenwiesen: waren flach gedrückte Blütenkarten im Moment des Wachsens; sie wachsen jetzt in Breite und Höhe zusammen (`vegetation-material.js`). Schattenstreifen auf weißen Flächen ließen sich mit weißen Testkörpern nicht nachstellen (10 m Abstand um 8, 11, 14, 17, 19 Uhr, 140 m um 9, 14, 18 Uhr, auch bei achtfachem Kontrast nichts). Wer sie wieder sieht: Ort und Uhrzeit notieren.
- Spielfigur über dem Schatten: Die Sohle liegt auf 5 mm genau auf, der Schatten beginnt wegen seines Sicherheitsabstands erst rund 9 cm daneben. Ein weicher Kontaktfleck unter den Füßen schließt die Lücke (`peds.js`, `spielerErden`).
- Kurze Halme (`terrain.js`) lassen den Büscheln und Blumen aus `vegetation-ground.js` den Platz.
- Abgestellte Zweiräder nutzen ab 42 m das grobe Modell (Schwalbe 11.081 → 1.010 Dreiecke), Pferde und alle Tiere ab 14 bis 45 m je nach Größe (Pferd 2.756 → 628), Schatten immer grob.
- Luftbilder: werden beim Laden auf der Grafikkarte in BC1 gepackt, 172 → 21,5 MB auf „low" und „medium" (`terrain-bild.js`), ohne BC1 (Telefone) halbe Größe.
- Fußgänger weichen Stühlen, Tischen, Zäunen und Geländern aus: Collegienstraße 13,1 → 0 Personensekunden in Möbeln (`peds.js`, `voraus` und `kram`).
- Tischtennis: feste Betonplatte steht auf dem Pausenhof bei (406,8 / -91,4), genau dort, wo das Spiel seine Platte aufbaut, und verschwindet, solange gespielt wird (`furniture.js`).
- `ctx.furniture.frei([{x, z, r}, …])` hält einen Korridor frei, siehe `docs/ARCHITEKTUR.md`.
