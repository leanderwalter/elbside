# Offene Punkte an den Nahtstellen

Gesammelt aus den Berichten der Baugruppen (Stand 23.12.2026, 06:00). Wer einen Punkt erledigt, trägt ihn mit einem Satz unter „Erledigt" ein. Wer neue Fehler in fremden Dateien findet, ergänzt sie hier.

## Fahrbahn und Gelände (wichtig, weil die Schwalbe überall durchkommen muss)
- `src/world/roads-dekor.js` (`schranken`): Am Übergang Zahnaer Straße steht ein Schrankenmast bei (3580,1 / −521,8) nur 1,0 m neben der Mitte von Gleis 2, jeder Zug fährt durch Mast und Baum. Dort kreuzen zwei Kanten (637, 642) je ein eigenes Gleis und bekommen eigene Mastpaare. Nötig: Bäume weglassen, deren Mast näher als 2,2 m an einem Gleis steht. Messung: `SCHMAL=2 node .shots/kern-bahn/baeume.mjs`.
- `src/landmarks/piesteritz.js` zeichnet die Häuser 3716, 7317 und 7318 ohne Durchgang. Drei Fußwege (Klasse 9) enden dort an der Wand.
- Grashalme wachsen durch flache Brückendecks (Dresdner Ring bei (925, 383)) und auf der Fahrbahn in Unterführungen (Pratau): `src/world/terrain.js`, `_pflanze`, lässt Kanten mit `br` und `tu` aus. Nötig: `tu` nur auslassen, wenn die Kante `y` hat, und nach `w.ground` zusätzlich `if (g.kind === 'bridge' && g.y - w.height(x, z) < .7) continue;`.
- Wendel-Mündung bei (2007, 344): Der Bach hat in `water.json` nur einen Wasserspiegel (y 2,01), die Elbe liegt 1,07 m tiefer. Die offene Kante ist jetzt durch eine Uferschwelle im Gelände verdeckt. Sauber wäre ein abgestufter Wasserspiegel in `water.json`.
- Ein Oberleitungsmast am Kartenrand steht in einem Haus.
- `src/ui/map-weg.js`: Zu 10 von 239 Zielen endet der Fußweg mehr als 150 m vor dem Ziel, weil dort kein Weg in den Daten liegt (`roads.route` liefert als letzten Punkt das Ziel). Die Karte sollte den letzten Abschnitt gestrichelt als „querfeldein“ zeigen.
- Nach `haus_frei.py`: 12 Hauswände ragen noch in Fahrbahnen, alle in Tordurchfahrten oder engen Gassen mit 3 m Mindestbreite (größte 1,1 m). 10 geschlossene Höfe mit mindestens zwei Häusern haben keine Stelle für eine Durchfahrt. Freie Straßenenden ohne Weg in der Nähe haben noch keinen Wendeplatz.
- `IM_HAUS` in `roads-osm.js` muss neu erzeugt werden, wenn sich die Hausdaten ändern (Fahrbahn-Gruppe hat sie geändert).
- Nie getestet: echte Fahrt und echter Gang über Brücken und Schranken, liegender Schnee auf Straßen.
- Der Stadthafen-Arm (x −1300 bis −1850, z 270 bis 345) fehlt in `water.json` als Wasser.
- Zum Flugplatz führt keine Straße in `roads.json`. Die Geschichte markiert den Weg nur mit Fahnen und Fackeln.

## Bild und Wetter
- Ferne Hausblöcke werfen bei tiefer Sonne keinen Schatten, bis die Nahkacheln geladen sind.
- `furniture-kit.js` legt Schnee mit eigenem `uSnow` auch auf Möbel unter Dach (Marktstände, Wartehäuschen). Abhilfe: im Shader mit `1. - weltInnen(P)` aus `gfx/welt.js` malnehmen.
- Autos, Züge und andere Weltgeräusche klingen in Räumen nicht dumpfer, nur Umgebung und Regen: `worldLP` in `audio/graph.js` ist für alle gemeinsam, `ctx.innen.an` (0..1) stünde bereit.
- Ohne Eintrag in `ctx.innen` sind noch: Rohrbrücken im Stickstoffwerk, kleine Pavillons bei (-14,5, -192,5) und (246, -205), Dachüberstände unter etwa 1 m. Die Exerzierhalle hat kein begehbares Foyer.
- Die Kamera duckt sich nur unter Sonnenschirmen aus `furniture` (Typ `schirm`). Schirme, die Wahrzeichen selbst bauen (`lib-hundert.js`, `lib-osten-arsenal.js`, `lutherhaus.js`, `lib-hundert-dienste.js`), und Ladenmarkisen (`buildings-build.js`) kennt sie nicht. Nötig: in `ctx.furniture` oder als Körper eintragen.
- `src/player/camera.js` und `sicht.js`: Zwischen den Marktbuden bei (−14,3, 3,0) springt die Kamera beim Fahren dicht heran oder in eine steile Draufsicht. Vorschlag: den Abstand nur weich verkürzen und Buden wie Sonnenschirme behandeln (`unterSchirm`).

## Leistung (auf ruhigem Rechner messen)
- `src/gfx/sicht.js` und `src/world/sky.js`: Am Ostrand (1238, 55) → (1147, 38) kostet ein ruhiges Bild 339 Aufrufe und 1,25 Mio. Dreiecke, das Nachzeichnen des nahen Schattenspeichers nur 23 Aufrufe mehr. Die Spitze (495 Aufrufe, 1,76 Mio.) ist die ferne Schattenkarte, die alle 4 s in einem Bild entsteht. Verteilen ginge nur mit einer zweiten Karte, die über mehrere Bilder gefüllt und dann getauscht wird.
- `src/gfx/materials.js` (Zeile 75, grobe Flecken an Wänden): streckt Rauschen an Wahrzeichen zu senkrechten Laufspuren. An den gewöhnlichen Häusern lag das Holz-Aussehen am Putzrelief (behoben), Wahrzeichen im Streiflicht bitte gegenprüfen.
- `src/ui/map.js` (`#vorbereiten`): Wer gleich losfährt und dann zum ersten Mal steht, bekommt ein Bild mit 86 bis 107 ms. Ein Schritt aus `vorrat` rechnet 35 bis 42 ms am Stück, danach folgen im selben Bild noch einmal 39 bis 46 ms (fünf Läufe, `.shots/gesamt-wahrzeichen/lauf.mjs <name> start0`). Nötig: die Schritte `#mass`, `#sammle` und `#zeige` feiner teilen oder hinter dem Ladebild erledigen.
- `src/gfx/post.js` (`_regeln`, Zeile 81): Bremst der Prozessor unter 57,5 Bilder/s, bleibt der Bildmaßstab bei rund 0,63 hängen, obwohl die Grafikkarte nur 4 bis 5 ms braucht. Nötig: mit gemessener Grafikzeit auch dann vergrößern, wenn `g * (n / s) ** 2 < 10.8` (über 57,5 Bilder/s weiter 12,4), die Bildrate allein nur ohne Grafikzeit. Fertig erprobt in `.shots/gesamt-kern/post-neu.mjs` (`node .shots/gesamt-kern/regler-neu.mjs`): steigt auf 0,94 bis 1 und pendelt nicht.
- Müll je Bild in Fahrt (`node .shots/gesamt-kern/muell.mjs edition=sommer 45`, Schätzung aus Stichproben): 0,9 MB auf der Schwalbe, 1,8 MB auf dem Markt in den ersten 30 s. Größte Einzelposten im eigenen Code: `life/animals-rig.js` (`schritt`) 44 bis 276 KB, `gfx/sicht.js` (`_weg`) 13 bis 193 KB samt `Box3.applyMatrix4`, dazu in den ersten Sekunden der Bau von `landmarks/stickstoffwerk.js` (Zaun, `nah`) mit 264 KB. Die Müllabfuhr nahm im Startprofil rund 1 % der Rechenzeit.
- `src/gfx/programme.js` (`art`, `brief`): Varianten des gemeinsamen `MeshDepthMaterial` für Schatten fehlen im Steckbrief. Beim ersten Start der Feuerwehr entsteht dadurch noch ein Bild mit 240 bis 440 ms (`node .shots/gesamt-kern/sync.mjs feuerwehr`).
- Ziel 60 Bilder/s auf M1 bei „medium". Vor der Verdeckung ruhig gemessen (Akku, Stromsparen, 1280x720, Markt): 34 Bilder/s. Nach dem Umbau noch nicht auf ruhigem Rechner nachgemessen: `node .shots/naht-last/gpu.mjs markt2` und eine Ausfahrt mit `?skala`.
- Woraus die Grafikzeit am Markt besteht (Verhältnisse in einem Lauf, `.shots/naht-last/wechsel.mjs`): rund 70 % hängen an der Zahl der Bildpunkte, 54 % an der Beleuchtung (davon Schattenkarten lesen 23 %, Spiegelkarte 7 %), Kantenglättung 4 statt 2 Punkte 17 %. Größter offener Hebel: matte Flächen (Gelände, Beläge, Hauswände) mit einem billigeren Lichtmodell als `MeshStandardMaterial`; das Gelände wird unter den Straßen voll mitgerechnet, weil die Beläge durchscheinend darüber gemalt werden.
- Rechenzeit des Hauptfadens in Fahrt (ganzes Spiel, 80 km/h, 640×360, Fadenzeit): 16 bis 17 ms je Bild, davon 10 ms allein `E.render` (Szene durchgehen, Schatten, Zeichenaufrufe). Nachladen zusammen nur 1 ms. Für 60 Bilder/s muss also das Zeichnen billiger werden, nicht das Nachladen. Messskript: `.shots/fluessig-nachladen/ritt-browser.mjs`.
- Ruckler in Fahrt, die übrig sind: `peds.update` baut einzelne Figuren 5 bis 21 ms, `animals.update` bis 10 ms, Schilder und Werbetafeln (`shop.aufsteller`, `mastBild`) beim ersten Mal 4 bis 14 ms, das Lesen einer großen Häuserkachel (JSON) 3 bis 5 ms. Alles andere teilt sich das Zeitkonto `src/core/takt.js`.
- `closePath()` in einem großen gemeinsamen Pfad kostet in Chrome jedes Mal die ganze Pfadlänge (1000 Häuser: 200 ms). In `ui.js` ersetzt durch `lineTo` zum Anfang; `map-maler.js` (Worker, Zeilen 178, 179, 216) macht es noch so und braucht 145 bis 170 ms je Kachel.
- Innenräume von Wahrzeichen zeichnen die Stadt dahinter mit (Schlosskirche innen rund 200 Aufrufe): Wahrzeichen verdecken in `gfx/sicht.js` nichts, weil man durch offene Türen sieht. Mauern könnten sich dort einzeln anmelden.
- Startzeit: seit `vorab`, Workern und `gfx/programme.js` nur auf überlastetem Rechner gemessen. Ruhig nachmessen: `node .shots/fluessig-start/mess.mjs <name> --profil --schritte=ruhe,fahren,regen,nacht,spiel`, danach `zeitband.mjs` auf die Profildatei. Vergleich ohne Vorübersetzen: `?ohneprogramme`. Größte Posten im Hauptfaden danach: Bäume verteilen (`vegetation.trees`, `FarForest`), Zugmodelle, Fahrräder, Autos vorbauen, Wahrzeichen am Markt.

## Figuren, Tiere, Verkehr
- `src/life/people-bubble.js` (`Bubble.update`): Sprechblasen überdecken sich gegenseitig, und Namensschilder liegen auf Blasen (Bilder `.shots/gesamt-bild/k11-schirm-fahrt.png`, `c01-markt-regen.png`). Die Blasen sind Sprites in der Szene, nicht Teil von `src/ui`. Nötig: vor dem Zeichnen auf dem Bildschirm vergleichen, die fernere nach oben schieben oder verzögern, das Namensschild während der eigenen Blase ausblenden.
- Spielfigur stand auf Gehwegen 4 bis 16 cm zu tief: `player.ground` rechnet jetzt `ctx.roads.height` mit (Fahrzeuge und Passanten taten es schon). `world.ground` selbst kennt den Straßenaufbau weiterhin nicht: wer Dinge auf Straßen stellt, muss `ctx.roads.height` dazurechnen.
- `story-schwan.js` baut einen eigenen Schwan. Übergabe an `animals.martin` in laufender Geschichte ungetestet.
- Fußgänger vor Autos (in Node gemessen): Autos bei 50 km/h halten ab 25 m Abstand immer, ab 12 m meist, ein Lkw bei 12 m nicht mehr. Tiere vor Autos sind weiter ungetestet.
- `src/life/peds*.js`: Fußgänger lesen keine Ampel (`ctx.roads.signal` kommt nirgends vor) und gehen auch bei Rot, wenn gerade kein Auto kommt.
- Busse streifen auf 5 m breiten Straßen geparkte Wagen um bis zu 0,6 m, z. B. den Kombi bei (466, −25): Die Hinterachse schneidet beim Ausscheren nach (`traffic-sim.js`, `scan`; nachstellen mit `node .shots/kern-verkehr/busreihe.mjs 580 65 bus`).
- Autos überholen eine langsam fahrende Schwalbe (15 bis 40 km/h) nie, sie bleiben mit 7 bis 16 m Abstand dahinter. Fair, aber es staut sich hinter ihr (`traffic-sim.js`).
- `src/vehicles/vehicles.js` (`_sounds`): Quietschen, Hupe und Sirene werden nur für Wagen in `this.active` gepflegt. Wird ein Wagen mit laufender Schleife kinematisch (Szenen, Missionen), bleibt sie an der Stelle hängen. Der Verkehr beendet sie jetzt selbst (`stumm` in `traffic.js`), alle anderen müssen `vehicles._silence(v)` rufen; sauber wäre: über alle Fahrzeuge mit `_sq`, `_hn` oder `_sr` laufen.
- Schmale Straßen am Rand, z. B. (−2613, −2888) und (2470, −1574): Beim Ausweichen berühren sich Entgegenkommende selten bis 0,8 m tief (`traffic-sim.js`, `scan`; nachstellen mit `node .shots/gesamt-verkehr/geist.mjs 240 7 s o3`).
- Einbahndreieck Lutherstraße/Collegienstraße bei (810, 265), nur 3 m breit: Autos rollen dort mit einem Rad über den Grünstreifen.
- `src/life/traffic.js`, `hindernisse`: Fußgänger bekommen nur im Zustand `quer` ihre echte Geschwindigkeit, sonst 0. Wer auf einer Straße ohne Gehweg läuft (`geh`), gilt für Autos als stehend. Nötig: `vx`/`vz` auch bei `geh` übergeben.
- `src/core/input.js`, `lock()`: Zentral fehlt `if (this.finger) return`. `ui.js`, `map.js` und mehrere Spiele fangen die Maus auch bei Fingerbedienung, `camera.js` gibt sie zurzeit ein Bild später wieder frei.
- `src/life/traffic-sim.js`: Ein Auto bleibt etwa 20 s Nase an Nase mit der stehenden Schwalbe, z. B. bei (−475, 2712). Vorschlag: nach etwa 3 s 4 bis 6 m zurücksetzen und rechts vorbeifahren.
- `src/life/peds-schneemann.js:84`: Die Kinder am Schneemann bei (198, −226) erscheinen beim Heranfahren vor den Augen. Vorschlag: schon unter 110 m ohne Wartezeit anlegen, aber nur über 60 m Abstand oder außerhalb des Blicks; `pauseK` erst nach dem Abräumen.
- `src/ui/ui.js`: Zielmarken liegen beim Fahren auf Sprechblasen. Vorschlag: Marke ausblenden oder verschieben, solange an ihrer Stelle eine Blase steht.

## Wahrzeichen und Spiele
- Hauptbahnhof: Bahnsteige 2/3 und 4 sowie Gleis 2 und 4 liegen etwa 0,8 m zu hoch (`rail.json`).
- Hafenkran-Spiel nutzt eine eigene Kulisse bei (-2352, 381) statt des echten Krans (`landmarks.byId.hafen.result.crane`).
- Medaillen: neuer Maßstab in `docs/PRUEFUNG.md`. Bei vielen Spielen verfehlt der Anfänger-Bot Bronze (Druckerei, Angeln, Steinhüpfen, Tischtennis, Brötchen, Rudern).
- `src/minigames/lib/ausfahrt-karten.js:47`: Auf der Streckenwahl steht „Sieben Strecken“, es sind acht. Besser die Zahl aus `STRECKEN.length` nehmen.
- `src/minigames/lib/skat-worte.js:23`: Opa Herbert sagt beim Skat „Ich bin 79“, beim Boule und im Straßenrennen ist er 81. Er berlinert beim Boule stark und spricht beim Skat fast Hochdeutsch.
- `src/minigames/games/strassenrennen.js:153`: Abbruch, Neustart und Neuladen kosten den Einsatz jetzt (`einsatzWeg` in `runner.js`). Offen ist die Obergrenze, zum Beispiel eine 100-€-Wette pro Spieltag.

- Ladenschilder tragen echte Namen aus OpenStreetMap, darunter Ketten wie „New Yorker". Vor einer Veröffentlichung entscheiden: lassen oder durch erfundene Namen ersetzen.
- Ausfahrt: Die Große Runde dauert rund 6 Minuten (Ziel 5), der Konvoi hat keine Kollision.
- Ballon: Eine Runde dauert 140 bis 155 s, Gold hat noch kein Bot erreicht.
- `src/landmarks/hafen.js` (`portal`, Zeile 126): Der untere Treppenlauf am Hafenkran sperrt als voller Block bis zum Boden (`kRampe`, z 372,2 bis 376,2), und der gelbe Pfosten bei (−2098,65, 371,55) hat keinen Körper. Der Radweg führt seit 24.12. nördlich daran vorbei (z 370); sauber wäre `y0` der Treppe knapp unter den Stufen und ein Kasten für den Pfosten.
- `src/landmarks/hafen.js:30`: Die Rampe auf den Kai ist 3 m breit und hat kein Geländer, zwei Bäume stehen bei (−2031, 367) dicht daneben. Vorschlag: 4 m breit, `kRail` an beiden Seiten, Bäume weglassen.

## Bildrate (feste Anteile je Bild statt mit `dt`, bei 144 Hz 2,4-mal so schnell wie bei 60)
- Spürbar: `minigames/games/steine.js:104` (`e.v *= .8` in der Wurfgeste), `minigames/games/minigolf.js:139` (Kamera `* .11`), `minigames/runner.js:83` (feste Kamera mit `snap: false`, `.08`), `minigames/games/ausfahrt.js:90` (`c.steer *= .9`). Muster: `1 - Math.exp(-k * dt)`.
- Nur Optik oder Klang: `vehicles/vehicles.js:149` (Scheinwerfer `.3`/`.7`), `world/vegetation.js:83` (Wind `.02`), `minigames/games/ballon.js:213`, `minigames/games/paketbote.js:295`, `minigames/lib/glocken-klang.js:57`, `audio/ambience.js:31`.
- Laternen-Spiel lässt je Runde 3 bis 4 Geometrien und eine Textur liegen (101 → 105 → 108), Thesen 1 bis 2 (gemessen: dreimal hintereinander gestartet).
- `world.raycast` nimmt Seiten von Körpern mit `top(x, z)` bis `y1` als Wand, auch wenn die Oberfläche dort viel tiefer liegt (Pflaster in `lib-lutherhaus.js:220`: `y1` 30 bei Boden 7). Kamera und Aufsteigen umgehen das jetzt (`player/sicht.js`), alle anderen Rufer sehen dort Geisterwände. Sauber: in `chk` statt `c.y1` die Höhe `c.top` an der Trefferstelle nehmen.
- `lib-hundert-stadt.js:49`: Die Galerien im Beyerhof sind mit Decke 11,9 in `ctx.innen` eingetragen, die sichtbare Decke liegt bei 10,3 bis 11,2. Die Kamera schaut dort bei steilem Blick durch die Decke.

- `src/core/input.js`: Der Blick mit dem Gamepad kommt je Bild statt je Zeit an (bei 144 Bildern/s mehr als doppelt so schnell). `laternen` gleicht das selbst aus und muss beim Beheben mit angepasst werden.
- Dunkel: Im Stromausfall-Spiel `laternen` leuchten in der Weihnachts-Edition Lichterketten und einzelne Fenster weiter.

- WebGL-Warnungen „Program object expected" (12-mal, beim ersten Zeichnen der Thesentür) und `glGetProgramiv` (Steinhüpfen): vermutlich fragt `src/gfx/programme.js` (`_da`, `_oeffnen`) Programme ab, die es nicht mehr gibt. Nicht bewiesen.
- Handy: Die Fingerknöpfe aus `src/ui/touch-spiele.js` verdecken in der Druckerei die dritte Presse zum Teil.
- Reisegruppe: In der Weihnachts-Edition ist der Markt enger, der gute Bot kam nur auf 91 statt 136 Punkte. Medaillen sind im Sommer geeicht.

## Noch nie geprüft
- Kein Klang wurde gehört. Zuerst anhören: Menü, Tag, Nacht, `radio_elbe`.
- Gamepad am echten Gerät, Touch am echten Telefon, Safari, Firefox.
- Kein Mensch hat gespielt. Alle Medaillen beruhen auf Bots.
- `tools/schwalbe-test.mjs --echt`: Die Strecke Markt–Piesteritz (5 km) endet an der Zeitgrenze von 420 s, 251 m vor dem Ziel und ohne Sturz. Vorschlag: Grenze an die Länge koppeln, etwa 100 s je km.

## Geschichte und Nebenaufgaben
- `docs/recherche/alltag-humor.md:221` und `docs/recherche/fakten.json` (id `klo`) führen noch „Luther schrieb, er arbeite in cloaca“. Belegt ist die Tischrede „auf dieser Cloaca“ (Ort umstritten), so steht es jetzt in `story/fakten.js` und bei Dr. Voss (`schwalbe-leute.js`).
- Karte und Verkehr nutzen für Fußwege weiter `world.roads.route`. Die Geschichte umgeht Kanten, die durch feste Häuser führen (Arsenal 3770, 3772, 3774, Brückenrampe bei (-699, 85)), mit `ctx.story.wege.route(a, b, 'foot')`. Die Liste liefert `ctx.story.wege.sperren('foot')`; wer sie in `world.roads.route` übernimmt, behebt es für alle.
- Kehrdienst und Rettung: Der Testfahrer (`.shots/naht-nebenaufgaben/jobs.mjs`) schafft in vier Minuten keinen Auftrag. Beim Kehren steht er vor geparkten Autos, neben denen der Dreck liegt, die Rettungsfahrt ist mit 1,9 km zu lang für sein Tempo. Von Hand spielen.
- Gespräche nachts bei Gewitter (Kapitel 7, Schritt „pfiff“) sind sehr dunkel, Gesichter kaum zu sehen. Bild: `.shots/naht-geschichte/bilder/k7-pfiff-1.png`.
- „Horst“ heißen neben Opa Horst (Draisine) noch Leute in Steinhüpfen, Minigolf, Torwand, Parkplatz, Hafenkran und der Jäger in `schwalbe-ueberraschungen.js`. „Mandy“ heißen die Frau im Imbiss (`shop-orte.js`) und Liefer-Mandy im Straßenrennen.
- `docs/GESCHICHTE.md`, Kapitel 1: Die Beschreibung hinkt dem Spiel hinterher. Brötchen kommen jetzt gleich nach Käthes Begrüßung (vor Kellnern und Suppe), der Rückweg von der Suppe läuft gegen den zweiten Reisebus, im Sattel sitzt man nach knapp drei Minuten.
- Handy oder Telefon: In Meldungen der Oberfläche heißt das Gerät „Handy“ (Läden und Jobs sind umgestellt). „Telefon“ steht noch in `src/player/camera.js:153`, `src/core/interact.js:9`, `src/story/missionen.js:262` und `src/story/weihnachten-tuerchen.js:66`. Figuren dürfen weiter „Telefon“ sagen.
- Schicht und Aufträge: Während einer Schicht (`ctx.jobs.active`) zeigt `src/story/missionen.js` (`frei()`) weiter die goldene Feder und ruft „Neuer Auftrag“ dazwischen. Die Marke des nächsten Kapitels ist in der Schicht schon weg (`jobs.js`, `story.marke(false)`). Nötig: in `frei()` zusätzlich `!ctx.jobs?.active`, dann aber den Start aus dem Handy davon ausnehmen.
- Gas nach einem Fenster: Wer W hält und dabei Handy oder Stellenanzeigen öffnet und schließt, muss W neu drücken. `ui.js` (`_schlucken`) leert die Tasten, `core/input.js:29` überhört die Wiederholung der gehaltenen Taste.

## Erledigt
- Lichter in Minispielen (`src/core/lichter.js`): Hängt ein Spiel ein Licht in die Szene, leiht es sich dafür eine Laterne, die Zahl der Lichter bleibt gleich und nichts wird am Block neu übersetzt. Spiele dürfen Lichter also einfach mit `g.add` anlegen. Längste Aufgabe beim ersten Start: Sandsäcke 54 → 0,3 s, Feuerwehr 46 → 0,44 s, Tintenfass 21,7 → 0,18 s.
- `ctx.spaeter` (`main.js`, `nachholen`): läuft im Menü mit 8 ms je Bild vor, in der Fahrt nur nach `takt.darf`. Die ersten Sekunden nach „Los“ sind damit frei von Aufgaben über 80 ms (Sommer).
- Verkehr auf mehreren Spuren: Reißverschluss, wo zwei Spuren zusammenlaufen, Spurwechsel rechtzeitig auf der Strecke, immer eine Spur weit und nur in eine Lücke, kein Kreuzen der Nachbarspur mehr am Knoten (`traffic-net.js` `spuren`, `folge`; `traffic-sim.js` `spurwechsel`, `reiss`, `luecke`). Ineinander steckende Wagen im Browser: (611, 557) 10 → 0, (305, 1812) 5 → 0 in je 4 min. Steht die Schwalbe vor einer Ampel im Weg, fährt der Verkehr bei Grün vorbei. Bolle hat nur noch eine Sirene, sie verstummt beim Anhalten. Messung: `.shots/gesamt-verkehr/geist.mjs`, `weg.mjs`, `sirene.mjs`.
- Gamepad am Steuer: `input.faehrt` fragt jetzt `ctx.cam.photo` statt `ctx.photo` (`ui/ui.js`), Beschriftungen wie `label('fire')` nennen im Fahrzeug den richtigen Knopf.
- Helle Streifen quer über die Fahrbahn an Brückenenden (`roads-net.js` `steig`, `roads-bau.js` `rampe`): Fahrbahn und Gehweg laufen auf den letzten 7 m bündig zum Deck hinauf, Stufe an 365 Messpunkten im Mittel 8,6 → 0,1 cm. Kurze Straßenstücke unter 9 m gehen im Nachbarstück auf (`richten`), Kreuzungsecken am Markt sind sauber.
- Felder und Kartenrand (`terrain.js` `FRUCHT`, `terrain-horizont.js`): Schläge mit sechs Früchten und Baumreihen am Horizont statt brauner Leere.
- Hauswände in der vollen Fahrbahnbreite (Klassen 0 bis 6): 125 → 12, tiefer als 0,5 m 41 → 2 (`tools/geo/haus_frei.py`). 14 Blockhöfe haben Tordurchfahrten, 44 Sackgassen sind verbunden, 44 offene Dächer liegen mindestens 2,6 m hoch.
- Hausstufen, Vordächer und Dachstützen enden vor der Fahrbahn (353 → 18 Stellen, `Streets.luft` in `buildings-build.js`). Ampelmasten stehen 0,4 m neben jeder Fahrbahn. Brückenpfeiler aus zwei Säulen haben zwei Stoßkörper statt einer Wand.
- Der Bach liegt unter Fahrbahnen unter flachen Platten, an Fußwegen ist das Geländer offen (`bachQuert` in `furniture-place.js`). Zubehör von Wahrzeichen hält mit `abseits` aus `landmarks/lib-fahrbahn.js` Abstand zur Fahrbahn.
- Züge über einer Unterführung werfen niemanden mehr um (`player.js`), derselbe Wagen lässt sich nicht zweimal verkaufen (`shop.js`), Regler „Kamerawackeln" im Menü.
- Schwalbe-Netz (`tools/schwalbe-netz.mjs`, `tools/geo/wege_frei.py`): 684 km Wege mit allen Körpern geprüft. Straßen, Feld- und Radwege (Klassen 0 bis 8) sind nirgends mehr gesperrt. Schiefe Fahrbahnen eingeebnet (194 Stellen, auch Straße der DSF in Pratau), Radweg unter der Dessauer Straße bei (-811, 87) wieder offen, Hafenweg führt über die Rampe auf den Kai, vier Torfahrten geöffnet, Stege am Bunkerberg mit richtigen Höhen und zwei getrennten Ebenen.
- Falscher Bahnübergang bei (918, 299): `uebergaenge` prüft die Höhe jetzt am Schnittpunkt, es bleiben genau die 6 echten Übergänge. Autos halten dort mit echten Zügen vor Baum und Gleis (gemessen nach der Reparatur in `traffic-net.js`: 0 Treffer durch Güterzüge am Brauereiweg, vorher stand das Auto auf dem Gleis).
- Züge: halten vor Leuten und Fahrzeugen auf dem Gleis, wenn der Bremsweg reicht; bremsen und hupen nicht mehr für Fußgänger in Unterführungen; Schranken bleiben offen, solange der Zug davor am Bahnsteig steht; wer vom Güterzug fällt, wird nicht mehr am Kartenrand nach Pratau versetzt (`trains-fahrt.js`, `trains-zug.js`, `trains.js`).
- Wahrzeichen mit eigener Kulisse im Minispiel (`minigolf_platz`, Freibad) verschwinden samt Kollision beim Start und stehen nach regulärem Ende und nach Abbruch wieder da, bevor man laufen darf. 40 Spiele abgebrochen, vier regulär beendet: nichts blieb weg.
- Geschichte: Alle Kapitel sind mit echten Eingaben durchgespielt, die Schritte einzeln mit falschen Tasten begonnen, mittendrin verlassen und fortgesetzt, die zehn verlierbaren Schritte verloren und danach geschafft (Bot in `.shots/naht-geschichte/bot`, Ergebnis je Kapitel in `tabelle-k*.json`).
- Spielstand: Beschädigte oder halbe Einträge von `story` und `schwalbe` halten das Spiel nicht mehr an (`passend` in `shop-stand.js`, `get stand()` in `story.js`).
- Gras unter den Schwalbe-Schanzen: `schwalbe-orte.js` räumt Pflanzen und Möbel am flachen Ende und stellt sie beim Abbau zurück.
- Martins Hals ist ein durchgehender Schlauch über sieben Knochen statt sieben Stücken mit sichtbaren Nähten (`story-schwan.js`).
- Schwalbe fahren (23.12., 16:00): kein Ruckeln mehr bei 50 bis 144 Bildern/s (`bikes.js`, Zwischenbild), Stoßkörper in voller Länge (`this.rad` war mit dem Hinterrad-Merker überschrieben, die Nase steckte bis 64 cm in Wänden und Autos), prallt ab statt zu schieben, schwenkt aus Ecken und Sackgassen von selbst heraus, Kamera bleibt vor der Wand und blickt an engen Stellen steiler. Proben `bildrate` und `hindernis` in `tools/schwalbe-test.mjs`.
- Entfernte Zweiräder, Pferd und Draisine lassen keinen unsichtbaren Körper mehr stehen (`vehicles.js`, `remove`).
- Werkszaun des Stickstoffwerks: Er lag an mehreren Stellen auf der Fahrbahn des Heuwegs und sperrte die Werksstraßen. Er läuft jetzt östlich des Heuwegs, und wo eine Fahrstraße (Klasse 0 bis 6) hindurchführt, steht ein Schiebetor offen (`stickstoffwerk.js`, `zaun`). Vorher 66 Treffer in der Fahrbahn, jetzt 0.
- Ladenpassage am Arsenalplatz: Der Westausgang ist offen (Durchfahrt 5,6 m breit, 3,6 m hoch, `lib-osten-arsenal.js`), die Terrasse davor ist nach Norden gerückt. Von (−14, −190) bis (30, −194) frei.
- Weitere feste Körper in Fahrbahnen: Vordach des Krankenhauses überspannt jetzt die Vorfahrt, Terrasse dort abgeschrägt; zwei Masten und ein Radständer am Bahnhof, Brunnen und Brüstung der Luthereiche, eine Hecke in Piesteritz versetzt oder weggelassen. Messung: `.shots/naht-stadt-luecken/klein.mjs`.
- Stadthalle (579, −884) und Phönix-Theater (540, −675) sind gebaut (`lib-hundert-kultur.js`), mit Umriss und Höhen aus den Landesdaten. Fassade und Giebelbild der Halle sowie Wandbild und Plakate des Theaters sind frei erfunden.
- Aktionen aller Wahrzeichen (Rutschen, Bretter, 400-m-Lauf, Hüpfmatte, Zwerge, Übungsturm, Unterführung, Schalter, „Wieder runter", Infotexte) wurden mit echter Taste im Browser ausgelöst. Repariert: Kassen mit Antworten, Schlüsselloch am Sägewerksturm, obere Treppe in der Rotunde, Sitzstufen am Bunkerberg.
- `whenBuilt(id)` löst immer auf (gebaut, gescheitert, hängt oder `null`). Eine langsame Datei oder ein wartender Bau hält die anderen nicht mehr auf, abgebrochene Abrufe werden wiederholt. In vier Läufen mit allen 44 Wahrzeichen fehlte keines.
- Alle 38 Automodelle (nah und fern) entstehen beim Laden (`vorbauen` in `car-models.js`), beim ersten Zeichnen bleiben 0,3 statt 766 ms Rechenzeit.
- Eigenes Auto im Wasser wird immer geborgen (`_bergen` in `vehicles.js`), auch ohne Straße in der Nähe; vorher schlief das Wrack ein und blieb für immer unten.
- Geparkte Autos stehen nicht mehr an Böschungen und lassen in engen Straßen mindestens 3,17 m frei (`parking.js`).
- Flugzeuge fangen sich mit gehaltener Shift-Taste vor dem Boden selbst ab (`aircraft.js`), vorher endete fast jeder solche Anflug im Absturz.
- Hupe der Schwalbe blieb nach dem Absteigen für immer an: `_stumm()` in `src/vehicles/schwalbe.js` hält sie jetzt an, im Spiel nachgemessen.
- Tacho: Die Skala richtet sich nach der Bauart (Schwalbe bis 100, ab Tuningstufe 2 bis 120). Sie wächst nur, wenn das Tempo über eine Sekunde darüber liegt (Schwalbe höchstens 140), und geht nach 5 s wieder zurück. Der Zeiger steht nach jedem Aufsteigen sofort richtig (`ui.js`, `Tacho`).
- Marken für Ziele hinter dir liegen nicht mehr auf Heck, Kennzeichen oder Füßen, sondern links und rechts unten am Rand (`ui.js`, `_randmarken`).
- Kapitel 1, Enthüllung: Die Schwalbe trägt von Anfang an die Farbe des Spielers (`story-szene.js`, gilt für alle Kapitel), die Spielfigur steht hinter ihr statt vor der Kamera, die Kamerahöhe hängt nicht mehr an Fahrzeugen, Käthes Zettel klemmt am Lenker und hat eine blanke Rückseite.
- Durchsagen und Passanten blenden aus, solange die Geschichte spricht oder eine Filmszene läuft (`story-karten.js`, Klasse `st-redet`).
- Taste B: Die Schwalbe steht auf deiner Seite von Leitplanke und Zaun und mit der Nase dahin, wo frei ist. 900 Stichproben: 2 Stellen mit weniger als 5 m freier Bahn (vorher 6 bis 17 %), auf der Elbbrücke 0 von 300 auf der falschen Seite.
- Alle sieben Ausfahrten mit dem Probefahrer im Zeitraffer gefahren: 0 Stürze, 191 bis 365 s, Wertung 1087 bis 1186.
- `home/index.html`: gerundete Zahlen (40.900 Gebäude, 680 km, Start rund 10 MB).
- Geschichte geht vor: `minigames.vorrang()` in `runner.js`. Startplätze schweigen, solange ein Kapitel läuft und dessen Marke näher als 40 m ist oder es gerade keine gibt. `ctx.story.vorrang = true/false` übersteuert das.
- Gamepad: doppelte Knöpfe sind in `core/input.js` geregelt (`pf` = Knopf am Steuer, `kurz`/`lang` = tippen oder halten). RT ist zu Fuß Werfen, am Steuer Gas; View getippt ist die Karte, gehalten das Handy; Menu ist Pause. `menu.js` verändert keine fremden Objekte mehr.
- Hinweise nennen immer das benutzte Gerät: `input.label(aktion)` kennt Tastatur (auch umgelegt), Gamepad (auch Richtungen) und die Knöpfe am Bildschirm. Sätze mit zwei oder mehr Tastennamen („W Gas, S Bremse") übersetzen `ui.toast` und `ui.objective` selbst (`tastenText` in `ui/anleitung.js`), in Minispielen übersetzt `g.html()` „Leertaste“, „Shift“ und Tastenkappen (`spielText`).
- Fingerbedienung aller 45 Spiele in `ui/touch-spiele.js`, ein Feld `touch` im Spiel hat Vorrang. Zu Fuß gibt es am Bildschirm einen Knopf „Pfeifen" für die Schwalbe.
- Lutherdenkmal: Karte, Notiz, Tafel und Fotospiel meinen jetzt den echten Ort (−5,9, −7,8).
- Handy „Aufgaben": Unter jedem Kapitel steht jetzt dessen eigene Vorschau. `teaser` eines Kapitels ist immer die Vorschau aufs nächste.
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
- Schlosskirche innen: 73.600 → 29.600 Dreiecke und 19 → 9 bis 10 Zeichenaufrufe im Kirchenraum, an der Tür 62.800 und 13 bis 14 (dort sind Hülle und Innenraum zugleich zu sehen).
- Was Häuser verdecken, wird nicht mehr gezeichnet (`gfx/sicht.js`), Häuser, Straßen und Gelände einer Kachel nur noch in ihren sichtbaren Stücken, feste Schatten kommen aus einem Speicher. Altstadt auf „medium", Aufrufe und Dreiecke: Markt 484 / 1,85 Mio. → 266 / 0,70 Mio., Collegienstraße 398 / 1,52 → 267 / 0,64, Schlossstraße 355 / 1,37 → 241 / 0,59, Jüdenstraße 433 / 1,63 → 211 / 0,51, Fahrt durch die Altstadt im Mittel 234 / 0,52 (vorher rund 420 / 1,5). An 18 Stellen Punkt für Punkt dasselbe Bild.
- Bildmaßstab regelt sich bei „auto" und „mittel" nach der Rechenzeit der Grafikkarte (`gfx/post.js`): erst Kantenglättung halb, dann kleineres Bild, und wieder hoch, wenn Luft ist. Bremst der Prozessor, bleibt das Bild groß. Probe bei Rechnerlast 530 auf der Collegienstraße: im Stand nach 9 s 59 bis 61 Bilder/s bei Maßstab 0,63 bis 0,75, in der Fahrt 43 bis 55, dort bremst der Prozessor (Grafikkarte nur 8 bis 10 ms). Die Einstellung „Schärfe" ging bei jedem Neustart verloren, das ist behoben.
- Vögel: Dachkanten werden erst beim ersten Landen gesucht statt im Bild des Abflugs (Spitze 8,5 ms auf der Teststrecke).
- Verlassene Fahrzeuge: Flieger in der Luft rechnen ohne Pilot weiter, bis sie unten sind (`weiter` in `aircraft.js`), Autos, Mopeds und Boote stehen außerhalb von 240 m sofort richtig ab (`_abstellen` in `vehicles.js`), statt mitten in der Bewegung einzufrieren.
- Schiffe und fremde Motorboote sind zu hören (`eigeneHupe` statt `motor` in `boats.js`). Das Martinshorn verklingt nach dem Aussteigen in 2 s, das Blaulicht läuft 2 Minuten weiter.
- Rauch, Staub und Gischt der Fahrzeuge bekommen das Licht von `sky.js` (Himmel, Sonne oder Mond, Schatten der Häuser) statt nur Tag oder Nacht (`#licht` in `effects.js`).
- Erstes Bild eines neuen Spiels und Fahrten durch Straßencafés: Die Kamera taucht unter Sonnenschirmen durch (`unterSchirm` in `player/sicht.js`), in der Collegienstraße verdeckt der Stoff höchstens 36 statt 80 % des Bildes und nie mehr die Figur.
