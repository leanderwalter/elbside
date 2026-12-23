# Die Schwalbe: wichtigstes Merkmal des Spiels

Man steigt auf, tritt den Kickstarter, und dann fährt man mit der Schwalbe durch ganz Wittenberg: Kopfsteinpflaster, Collegienstraße, Wallanlagen, über die Elbbrücke nach Pratau, durch Piesteritz, nachts am leuchtenden Stickstoffwerk vorbei. Das allein muss schon so viel Freude machen, dass man die Aufträge vergisst.

## Aussehen
DDR-Kleinroller der Sechziger, sofort erkennbar: großes geschwungenes Beinschild mit Trittbrettern, breiter Kotflügel vorn in Wagenfarbe, runder Scheinwerfer in der Lenkerverkleidung, Blinker an den Lenkerenden, Tunnelverkleidung, Doppelsitzbank, runde Heckverkleidung, 16-Zoll-Räder, Auspuff rechts, verchromter Gepäckträger, Hauptständer, rundes Rücklicht, kleines Versicherungskennzeichen, zwei Spiegel. Name im Spiel: „Schwalbe". Kein Herstellerlogo. Farben: Olivgrün, Billardgrün, Tundragrau, Himmelblau, Saharabraun, Safrangelb, Bordeaux, Mattschwarz.

## Fahrgefühl
- Sofort beherrschbar, trotzdem lebendig: Schräglage, Federung vorn und hinten, Nicken beim Bremsen, leichtes Wackeln im Stand, Rappeln auf Kopfstein (Bild, Ton, Gamepad), Rutschen auf Kies und bei Regen.
- 0 auf 50 in etwa 5 s, Spitze 80 km/h, bergab mehr. Mit Tuning in der Garage bis 110. Wendig: Wendekreis unter 5 m, passt durch jede Gasse.
- Vier Gänge schalten selbst mit hörbarem Zugeinbruch. Kickstart als kurze Animation (0,6 s, abbrechbar). Zweitakt-Ringdingding, blaue Wölkchen.
- Leertaste: Hinterradbremse mit Drift. Shift: „Vollgas ducken" (Fahrer legt sich flach, etwas schneller, Fahrtwind). Q: Hinterrad hoch. H: Hupe. L: Licht. C: Kamera (Verfolger, nah, Fahrersicht mit Lenker, Tacho und Spiegeln).
- Kommt überall hin: Bordsteine, Treppen hinunter, Waldwege, Wiesen, Fußgängerzone. Nie hängen bleiben: Streifen an Wänden kostet Tempo, keinen Halt. Sturz nur bei hartem Aufprall, dann in höchstens 1,5 s wieder im Sattel.
- Passanten hüpfen zur Seite, niemand wird verletzt.

## Immer dabei
- **B** ruft die Schwalbe: sie steht nach einem Hupen ein paar Meter neben dir (freie, ebene Stelle, auch auf dem Turmvorplatz, am Ufer, nach dem Fallschirmsprung). Sie geht nie verloren, ist auf Karte und Minikarte markiert.
- Neues Spiel „Freie Stadt": Man **sitzt schon auf der Schwalbe** am Markt, Motor läuft, goldenes Licht.
- Farbe, Kilometerstand, Zubehör (Gepäckträger-Korb, Windschild, Fuchsschwanz, Fahne, Beiwagen später) werden gespeichert.
- Winter-Edition: Lichterkette, Filzgeweih mit roter Nase und Päckchen sind von Haus aus dran, dazu rote Pudelmütze oder Weihnachtsmütze (Telefon-App „Schwalbe“, Abschnitt Winterschmuck). Schneefahne hinter den Rädern, Spuren im Schnee, das Heck geht in Kurven etwas mit, Bremsweg fast wie im Sommer. Schneehaufen am Rand darf man plattfahren.
- Sozius: Leute am Straßenrand winken, sie steigen auf, reden unterwegs, halten sich in Kurven fest. Martin der Schwan sitzt manchmal auf dem Gepäckträger.

## Etwas zu tun beim Fahren
- **Fahrtwind**: Stilpunkte ohne Pause für knappes Vorbeifahren, Schräglage, Sprünge, Drift, Hinterrad, lange Fahrt ohne Bremsen. Kette, Anzeige dezent, Bestwerte.
- **Ausfahrten** (Minispiel `ausfahrt`, sieben Strecken auf echten Straßen, je 2 bis 5 Minuten): Altstadtrunde, Wallanlagen, Über die Elbe, Piesteritz und Werk, Hundertwasser und Norden, Nachtfahrt, Große Wittenberg-Runde. Tore, Zeit, Geisterfahrer der eigenen Bestzeit, freundliche Erzählerin (Käthe über Funk) zu dem, woran man vorbeifährt.
- 12 Aussichtspunkte und Rampen, die man nur mit der Schwalbe sinnvoll erreicht.

## Technik
`src/vehicles/schwalbe-modell.js` (Modell), `src/vehicles/schwalbe.js` (Typ, Fahrphysik; registriert `schwalbe` und überschreibt `moped` mit derselben Definition), `src/story/schwalbe.js` (System `ctx.schwalbe`: `mine` Fahrzeug, `call()`, `setColor(hex)`, `km`, `style`, `give()`), `src/minigames/games/ausfahrt.js`. Bausteine aus `bikes.js`/`physics.js` importieren, diese Dateien nicht ändern.
Beim Testen `SHOT_LOCK=schwalbe node tools/shot.mjs …` benutzen: eigene Spur ohne Warteschlange.
