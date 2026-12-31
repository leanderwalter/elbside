# Mission 2: „Der goldene Schwan“ (Coup)

Ein Zugüberfall wie aus einem Gangsterspiel, nur mit einem goldenen Schwan. Eine Mission, sieben Szenen, sechs Fortbewegungsmittel, rund zehn Minuten. Jede Szene bringt ein neues Fahrzeug **und** eine neue Spielidee, jede endet mit einem Bild, das man erzählt.

Code: `src/story/missionen/m2.js` (Drehbuch-Kopf, Endkarte), `src/story/coup/coup.js` (Ablauf), `werk.js` (Werkzeugkasten **K**, Kopf lesen!), `ronny.js` (Gegner), `bild.js` + `bild.css` (Anzeige, Feuer), `schwan.js`, dazu je Szene eine Datei.

## Handlung
Vom Marktplatz ist über Nacht der goldene Schwan verschwunden, zwei Meter hoch, innen hohl. Gestohlen hat ihn **Krause**, „Gebrauchtwagenkönig von Pratau“, mit seinen Neffen, die alle **Ronny** heißen (Krause kann sich keine Namen merken). Der Schwan steht auf dem Güterzug nach Berlin. **Bolle** hält dich für den Dieb, denn du stehst am leeren Sockel. **Rocco** (Lederjacke, Pilotenbrille, spricht normales Hochdeutsch, trocken, nie „keneck“) hat einen Plan. Er nennt es jedenfalls so.
Laufende Witze: Alle heißen Ronny. Rocco nennt jede Katastrophe „Teil des Plans“. „Ist ja auch ein Schwan.“ (als er schwimmt). Bolle notiert alles falsch.

## Ton und Regeln
- Alles Deutsch, du, trocken-witzig, kurze Sätze, echte Umlaute, keine Gedankenstriche. Nur Untertitel (`K.sag`), keine Stimme. Im Fahren höchstens ~70 Zeichen je Satz, höchstens ein Satz alle 5 bis 6 Sekunden, nie eine Pflichtinfo nur im Dialog.
- Niemand stirbt sichtbar: Ronnys fliegen ins Gebüsch, in die Elbe, liegen und jammern. Kein Blut. Autos und Boote explodieren, die Insassen schimpfen danach („Mein Radio!“).
- Tasten nie fest in Texte schreiben: `K.taste('jump')` und so weiter. Alles muss mit Tastatur/Maus, Gamepad und Fingern gehen.
- 60 Bilder je Sekunde auf einem MacBook Air M1: keine neuen Lichter in die Szene (baut alle Materialien neu), Geometrien und Materialien einmal anlegen, höchstens ~8 Ronnys und ~5 Jaeger gleichzeitig, keine Schleifen über die ganze Welt je Bild, `world.raycast` sparsam.
- Fair: Wer ein bisschen spielen kann, schafft jede Szene im ersten oder zweiten Anlauf. Schaden wird mit jedem Anlauf kleiner (`K.milde`). Nie eine Sackgasse: Bei „zu weit weg“, „ins Wasser gefallen“ oder „ausgestiegen“ gibt es Hilfe oder `K.scheitern(...)`, nie endloses Warten.
- Jede Szene beginnt innerhalb von 3 Sekunden mit Bewegung. Filme (`K.film`) kurz (zusammen je Szene höchstens ~12 s) und überspringbar. Keine langen Leerlaufstrecken.
- Sommer **und** Weihnachten (`ctx.edition.winter`): Schnee, Weihnachtsmarkt auf dem Markt, Uhrzeit über `K.licht`.
- Marken nur mit `K.marke` / `s.marker` (Kennung `story:`…), Hinweise nur mit `K.hinweis`; alles andere ist im Coup stumm geschaltet.
- Kunststücke (`K.extra('kunst')` plus `K.anzeige.lob(text)`) gibt es für Mutiges: Sprung, knapp vorbei, Treffer im Flug. Über alle Szenen ~12 mögliche, Ziel sind 5.

## Vertrag zwischen den Szenen
Jede Datei: `export default { async spiel(K, s) { … } }`. Sie läuft in `s.step`. `K.scheitern(wort, text)` startet genau diese Szene neu (`K.versuch` zählt hoch), „Überspringen“ beendet sie als geschafft. Deshalb gilt: **Jede Szene kann aus dem Stand anfangen** (K.da leer, Spieler irgendwo) und stellt bei `K.versuch > 0` alles selbst neu hin. Was in `K.da` liegt, wird nahtlos übernommen, sofern es passt (`K.versuch === 0`). Was die nächste Szene nicht braucht, räumt man am Ende weg.
Beim kalten Start: `await s.fade(true, 200)`, `await K.licht(…)`, `await s.ctx.world.loadAround?.(x, z, 600)`, aufbauen, `await s.fade(false, 300)`.

| Szene | übergibt in K.da | Spieler am Ende |
|---|---|---|
| auftakt | nichts (Schwarzblende an der B 2) | egal |
| strasse | `zug` (Güterzug, fährt), dahinter nichts mehr vom Motorrad | auf dem Dach des vorletzten Wagens |
| zug | `heli` (Hubschrauber `hubschrauber`, in der Luft, Spieler am Steuer), `schwan` am Haken | fliegt, ~25 m über Grund nördlich des Bahnhofs |
| luft | `schwan` fällt / ist im Wasser; Hubschrauber ist weg (Rocco fliegt ihn brennend davon) | im freien Fall, ≥ 220 m über der Elbe bei etwa (0, 1010) |
| sprung | `schwan` schwimmt bei etwa (300, 1010) | sitzt auf `jetski` (K.da.jetski) am Steg Elbwiesen (320, 979) |
| wasser | `schwan` am Seil, am Ende an Land | Hafen Kleinwittenberg, ~(−2092, 370) |
| flucht | `amg` mit dem Schwan auf dem Dach | Auto steht/rollt auf dem Markt |
| finale | nichts | zu Fuß auf dem Markt bei (−11, 12) |

Der Zug: `ctx.trains.spawn({ kind: 'gueter', line: 1, s, speed, cars: [...] })`, Kopf von `trains.js` und `trains-fahrt.js` lesen. Fester Aufbau (immer genau so, Konstante `ZUG` in `zug.js` exportiert): `['glok','tragA','tragB','silo','kessel','tragA','tragB','silo','tragA','kessel','tragB','tragA']`; der Schwan steht auf Wagen 1 (gleich hinter der Lok), man kommt auf Wagen 10 an und arbeitet sich nach vorn. `zug.vmax` darf man im Lauf ändern. Der Wagen ist fast 20 m lang, das Containerdach liegt 3,79 m hoch.

## Szenen

### auftakt: „Am Markt“ (≈ 35 s, davon 25 s Film)
Leerer Sockel (Platz suchen, wo weder Marktstände noch Weihnachtsmarkt stehen, sonst Marke in m2.js verlegen), Rocco steht daneben. Film mit 5 bis 6 schnellen Einstellungen: Sockel mit Staubrand, Rocco: „Der Schwan ist weg. Zwei Meter Gold. Hohl, aber trotzdem.“, Bolle kommt um die Ecke und zückt den Block („Sie. Sockel. Leer. Ich zähle eins und eins zusammen. Macht drei.“), Schnitt: Güterzug in der Abendsonne mit Schwan und Krause, Schnitt: Rocco erklärt den Plan in drei Bildern (Zug, Hubschrauber, „und dann improvisieren wir“). Kurze Spielzeit auf dem Markt: zwei Ronnys sind noch da und wollen Zeugen loswerden, erste Schießerei mit Deckung als Übung (Pistole ziehen und zielen erklärt sich hier), dann aufs Motorrad, das Rocco hingestellt hat → Schnitt zur B 2.

### strasse: „Auf der B 2“ (Motorrad, ≈ 90 s)
Gleis 1 (`ctx.trains.tracks[1]`, Fahrtrichtung Norden) läuft von s ≈ 1000 bei (−852, 2851) bis s ≈ 3529 bei (605, 918) fast 2,5 km neben der B 2 her (quer −45 bis 42 m), danach kommt bei s ≈ 3560 die Elbbrücke. Spieler fährt `motorrad` („Kolk 750“) nach Norden neben dem Zug. Drei Wellen: (1) zwei Ronnys in Limousinen drängeln und schießen, (2) ein Pickup vor dir, von der Ladefläche fallen Fässer/Reifen (ausweichen, manche explodieren), (3) Gegenverkehr und Raketen vom Zug. Man schießt vom Motorrad (`K.waffe = true`) oder rempelt. Dann senkt sich an einem Flachwagen eine Rampe / oder ein Erdhaufen neben dem Gleis dient als Schanze: Mit Tempo drüber, Zeitlupe, Absprung auf das Zugdach. Der Zug passt sein Tempo dezent dem Spieler an (Gummiband über `zug.vmax`), damit man ihn nie verliert und nie überholt. Für die Schanze großzügige Hilfe (Anflug automatisch einlenken). Das Motorrad fliegt weiter und explodiert malerisch.

### zug: „Auf dem Güterzug“ (zu Fuß auf dem Dach, ≈ 130 s)
Von Wagen 10 bis Wagen 1: springen über Lücken, Deckung hinter Aufbauten, Ronnys auf den Dächern (`auf: car, lokal`), einer wirft sich mit einem Rohr/Regenschirm in den Nahkampf (Tritt), einer klemmt einen Wagen ab (die letzten Wagen bleiben zurück: laufen!). Dazu Hindernisse bei Tempo: Elbbrücke mit Fachwerk (ducken = Schleichen-Taste oder rechtzeitig hinlegen, sonst fällt man), Signalbrücke, am Bahnhof vorbei mit winkenden Leuten. Krause persönlich steht beim Schwan mit einer Raketenbatterie (Boss, Lebensbalken über `K.anzeige.balken('boss', …)`), geht schimpfend über Bord. Dann kommt Rocco mit dem Hubschrauber über den Zug, der Haken hängt herunter, man hängt den Schwan ein (`K.taste('use')`) und klettert/wird hochgezogen: Film, Spieler sitzt am Steuer (Rocco rückt nach hinten: „Ich kann nur starten. Landen ist Theorie.“). Die Strecke ab Brücke (s ≈ 3560) bis s ≈ 7500 reicht bei 17 m/s für 230 s; `endstation` (< 230 m vor Ende) darf nie erreicht werden. Wer herunterfällt, scheitert freundlich („Verpasst“).

### luft: „Über der Elbe“ (Hubschrauber mit Last, ≈ 90 s)
Start nördlich des Bahnhofs, Schwan pendelt am Haken (`vehicles/aircraft-haken.js`, `v.hook`). Route in Bögen durch die Stadt nach Süden: tief über die Dächer, zwischen den Türmen der Stadtkirche hindurch, an der Schlosskirche vorbei, über die Elbwiesen. Tore/Ringe als sanfte Führung. Ronnys schießen von Dächern und einem Lastwagen Silvesterraketen (`K.fx.rakete`, mit Warnton und Ausweichfenster); Treffer kosten den Hubschrauber (Balken „Libelle“), der Schwan darf nirgends anschlagen (Balken „Schwan“ oder einfach Kunststück „kein Kratzer“). Rocco sitzt hinten und kommentiert. Am Ende trifft über der Elbe planmäßig die letzte Rakete: Rauch, Alarm, trudeln, Rocco: „Das ist Teil des Plans.“ Haken löst, der Schwan fällt, der Spieler springt. Der Hubschrauber muss in der Szene vorher auf ≥ 220 m gestiegen sein (Ringe führen nach oben).

### sprung: „Am Fallschirm“ (freier Fall und Schirm, ≈ 60 s)
Freier Fall dem fallenden Schwan hinterher durch explodierende Raketen (im Fall steuern, `src/player/chute.js`), zwei Ronnys am Gleitschirm stören, Lichtringe geben Kunststück-Punkte. Schirm auf (`K.taste('jump')`, sonst automatisch auf 60 m), der Schwan klatscht vor einem in die Elbe, geht unter, taucht auf: „Ist ja auch ein Schwan.“ Dann zum Steg Elbwiesen (320, 979) steuern: großer Zielkreis auf Steg/Wiese/Wasser, der Jetski liegt bereit. Wer daneben landet, schwimmt hin (Jetski kommt ihm entgegen, nie eine Sackgasse). Film: Schwan wird angebunden, Spieler auf dem Jetski.

### wasser: „Auf der Elbe“ (Jetski mit Schwan im Schlepp, ≈ 110 s)
Von (320, 979) stromab nach Westen (`flussweg` in `story-jagd.js`), ~2,6 km bis zum Hafen. Der Schwan hängt am Seil (`K.fx.seil`, eigene kleine Schlepp-Rechnung: zieht nach außen in Kurven, springt über Wellen, kann als Abrissbirne Boote rammen!). Ronnys in Motorbooten (`K.jaeger({ wasser: true, type: 'motorboot' })`) schießen und wollen den Schwan mit einem Haken klauen (Balken „Seil“). Schanzen (Rampe auf einem Ponton), Güterschiff als bewegtes Hindernis, treibende Sprengfässer, unter der Brücke Raketenhagel. `K.waffe = 'alles'`. Finale: Krause im größten Boot („Ich bin auch schwimmen gelernt!“), man erledigt ihn mit dem Schwan am Seil. Ziel: Hafen, Rocco wartet mit Kran und Sportlimousine (Er ist nass. „Gelandet. Im weitesten Sinne.“)

### flucht: „Quer durch die Stadt“ (Sportlimousine, ≈ 110 s)
Der Schwan ist auf dem Dach festgezurrt (sichtbar, wackelt in Kurven). Rocco auf dem Beifahrersitz. Bolle hat Verstärkung: drei bis fünf Sterne, `K.jaeger({ type: 'polizei' })` mit Blaulicht, Straßensperren mit Lücke, Nagelband, Ausweichen über Hof/Treppe/Park, Lieferwagen als Rampe, Schlussstück durch Schlossstraße/Coswiger Straße auf den Markt. Vom Hafen (~(−2092, 370)) über Dessauer Straße zum Markt, ~2,5 km. Auf Polizisten wird nicht geschossen (`K.waffe = false`), abschütteln heißt: Sterne sinken, wenn man Verfolger in Sperren, Marktstände, Heuballen lockt. „Verhaftet“, wenn man lange eingekeilt steht. Uhr mit sanftem Druck: Um 22 Uhr zählt der Bürgermeister den Schwan.

### finale: „Zurück am Markt“ (Film ≈ 25 s)
Vollbremsung vor dem Sockel, der Schwan rutscht vom Dach und landet genau auf dem Sockel, falsch herum. Bolle rennt herbei: „Leer war er. Voll ist er. Dann ist ja nichts passiert.“ Krause klatschnass mit allen Ronnys im Hintergrund abgeführt („Welcher Ronny?“ „Ja.“). Der echte Schwan Martin watschelt heran, sieht den goldenen und verliebt sich / beansprucht den Sockel (`s.swan`). Rocco will seinen Anteil, bekommt eine Bratwurst. Feuerwerk über dem Rathaus (`K.fx.bunt`), Kamera steigt auf. Danach kommt die Endkarte von selbst.

## Prüfen
`.shots/coup/lib.mjs` (Kopf lesen): `const T = await start({ name })`, `T.szene('zug')` startet den Coup ab dieser Szene, echte Tasten mit `T.halte/T.los/T.taste`, `T.st()`, `T.bild('1')`. Dev-Server läuft auf 5180. Browser höchstens zwei gleichzeitig: jeder Aufruf mit eigenem `SHOT_LOCK` wie im Auftrag angegeben. Skripte so schreiben, dass sie in etwa einer Minute fertig sind. `node tools/pruefe-code.mjs` muss 0 Fehler melden.
