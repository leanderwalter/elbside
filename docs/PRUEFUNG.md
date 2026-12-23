# Prüfrunde: Maßstab für alle Prüfer

Auftrag des Spielers: „make sure its exciting and runs through smoothly". Das Spiel muss also Spaß machen und ohne Haken durchlaufen. Wer prüft, hat das Geprüfte nicht gebaut und glaubt keinem Bericht, sondern nur dem, was er selbst gesehen oder gemessen hat.

## So wird geprüft
1. **Unvoreingenommen starten.** Erst Startkarte und die ersten 20 Sekunden erleben wie jemand, der nichts weiß. Notieren: Was soll ich tun? Wusste ich es nach 10 Sekunden? Wann war der erste schöne Moment?
2. **Mit echten Eingaben spielen** (`--keys` in `tools/shot.mjs` oder eigenes Skript über `playwright-core`), nicht nur über interne Funktionen. Einmal ungeschickt, einmal ordentlich, einmal gar nichts tun, einmal wild drücken, einmal mittendrin abbrechen, zweimal hintereinander starten.
3. **Bilder ansehen**: Start, nach 15 Sekunden, Mitte, Höhepunkt, Ende, Ergebniskarte. In voller Größe, kritisch: Lesbarkeit bei 1280×720, verdeckte Anzeigen, schwebende oder durchdringende Teile, Kamera in Wänden.
4. **In der vollen Welt** mindestens ein Lauf ohne `--only`.
5. Der Rechner ist geteilt und langsam. Bildraten zählen deshalb nicht; gewertet werden Zeichenaufrufe, Dreiecke, Speicherwachstum und Zeitspitzen im eigenen Code. Zeiten in Spielzeit (`E.time.now`) messen. Höchstens rund acht Browserläufe je Spiel, dafür gut vorbereitet.

## Noten (1 bis 10)
- **Klarheit**: Ziel und Tasten nach 10 Sekunden verstanden, ohne die Karte ein zweites Mal zu lesen.
- **Spannung**: Es steigert sich, es gibt eine echte Entscheidung, Risiko lohnt sich, das Ende ist ein Höhepunkt. Keine tote Zeit über 5 Sekunden.
- **Gefühl**: Jede Eingabe hat sofort eine sichtbare und hörbare Antwort. Kamera ruhig.
- **Optik**: sieht fertig aus, passt zur Welt, keine Platzhalter.
- **Witz und Wittenberg**: Texte trocken, warm, auf Deutsch mit Umlauten, duzen, richtige Fakten. Der Ort spielt eine Rolle.
- **Technik**: kein Fehler in der Konsole, sauberer Abbruch, nichts bleibt liegen, zweiter Start wie der erste.
- **Noch mal?**: Würde ich sofort noch einmal spielen?

8 heißt: könnte so in einem guten gekauften Spiel stehen. Unter 7 ist ein Mangel und braucht einen Vorschlag.

## Medaillen (gilt für alle Spiele, ersetzt frühere Richtwerte)
- **Bronze** schafft ein ungeschickter Erstspieler in mindestens vier von fünf Runden, wenn er bis zum Ende mitspielt. Nichtstun bringt nie Bronze.
- **Silber** entspricht dem Mittelwert eines mittleren Spielers.
- **Gold** erreicht ein guter Spieler in etwa jeder zweiten Runde.
Wer Medaillen ändert, misst mit Bots für alle drei Stufen, je mindestens fünf Runden.

## Schwere
- **blocker**: Spiel bricht ab, hängt, ist nicht zu gewinnen oder nicht zu verstehen.
- **major**: nimmt spürbar Spaß, sieht kaputt aus, falsche Texte oder Fakten.
- **minor**: Feinschliff.

## Für alle, die nachbessern
Erst alle blocker und major an der Ursache beheben, dann die drei Vorschläge umsetzen, die am meisten Spannung bringen. Danach dieselben Läufe wie der Prüfer noch einmal machen und die Bilder ansehen. Nichts umbauen, was gut ist.
