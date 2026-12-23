# Veröffentlichen

**Noch nichts ist veröffentlicht, und nichts geht von allein ins Netz.** Diese Seite erklärt, wie man die fertige Fassung baut, ansieht und auf einen Webserver oder auf GitHub Pages bringt.

## Bauen und ansehen

```
npm run build        # baut nach dist/, legt die Startseite dazu, prüft, zeigt eine Zusammenfassung
npm run preview      # zeigt dist/ unter http://localhost:5181/elbside/ (wie GitHub Pages: Unterordner, gzip nur für Texte)
```

Beides ist `tools/ausliefern.mjs`. Es meldet fehlende Dateien, feste Pfade, die im Unterordner nicht laufen, Dateien über 100 MB und einen Start über 12 MB. Es meldet auch, wenn während des Bauens eine Quelldatei gespeichert wurde (dann kann ein halber Stand im Bau stecken) oder wenn ein Spiel, Kapitel, Wahrzeichen oder Fahrzeug im Bau fehlt. In beiden Fällen: noch einmal bauen. Steht am Ende „Alles da“, kann der Ordner `dist/` so auf jeden Webserver, auch in einen Unterordner: Alle Pfade sind relativ. Ein `vite build` allein reicht auch, dann fehlen aber der Ladeplan, die gepackten Daten und die Startseite, und der Start lädt etwa 26 statt 10 MB.

| Adresse | Inhalt |
|---|---|
| `…/elbside/` | das Spiel |
| `…/elbside/home/` | die Startseite, reines HTML, CSS und JavaScript; ihr Knopf zeigt auf `../` |

## Was beim Start geladen wird

Gemessen am 23.12.2026 an der gebauten Fassung, bis zum ersten Bild im Spiel (MB = Millionen Byte, „Leitung“ mit gzip für Texte):

| | Anfragen | roh | Leitung |
|---|---|---|---|
| vorher (`vite build` allein) | 208 | 34,8 MB | 26,0 MB |
| jetzt (`npm run build`) | 184 bis 204 | 18,1 bis 19,2 MB | 9,7 bis 10,0 MB |

Davon sind rund 2,9 MB Programm (gut 150 Dateien) und 6,7 MB Daten: Gelände 2,9, Luftbilder 1,3, Bodenklassen 0,7, Häuser am Markt 0,5, Bäume 0,5, Straßen 0,4, Rest 0,4.

- **Ladeplan**: `ausliefern.mjs` schreibt in `dist/index.html`, welche Programmteile und Daten der Start braucht, mit Größen. Der Lader (Skript oben in `index.html`) holt alles gleichzeitig, daraus entsteht der Fortschritt. Im Entwicklungsserver gibt es keinen Plan, dort läuft der Balken nach dem Aufbau der Systeme.
- **Gepackte Daten**: `terrain.pak` und `trees.pak` ersetzen beim Start `terrain.bin` (9,8 → 2,9 MB) und `trees.bin` (1,1 → 0,5 MB), verlustfrei und vom Lader ausgepackt. Das hilft auch auf Servern, die `.bin` nicht komprimieren (GitHub Pages komprimiert nach bisherigem Wissen nur Texte, nicht nachgemessen). Die Originale liegen als Ersatz daneben.
- **Luftbilder**: Der Start nimmt `ortho_start.webp` und `ortho_center_start.webp` (halb so fein, 1,3 statt 9,8 MB). Einige Sekunden nach dem ersten Bild tauscht `main.js` die vollen ein. Ändert sich das Luftbild, rechnet `ausliefern.mjs` die Startbilder neu (Pillow nötig, merkt sich die Größe in `public/data/start.json`).
- **Erst bei Bedarf**: Rapier (1,7 MB, nur für einzelne Spiele), weitere Häuserkacheln, Kartenzeichner.
- **Wenn etwas klemmt**: Datendateien und Worker bekommen automatisch einen zweiten Versuch. Fehlt ein Programmteil, lädt die Seite einmal neu. Danach kommt eine Meldung auf Deutsch, auch wenn WebGL 2 fehlt, der Browser zu alt ist oder die Datei von der Festplatte geöffnet wurde.

## Vorher prüfen

1. `npm run build && npm run preview`, im Browser öffnen und eine Runde drehen.
2. Alles, was das Spiel braucht, liegt im Git: `git ls-files public/data | wc -l` darf nicht 0 sein. `tools/geo/cache/` gehört nicht hinein.
3. Die Quellenangaben sind im Spiel und auf der Startseite zu sehen. Die Datenlizenz Deutschland und die ODbL verlangen das.
4. Impressum und Datenschutz klären. Für rein private Seiten gilt die Impressumspflicht in der Regel nicht, im Zweifel ist eins sicherer. GitHub speichert beim Aufruf IP-Adressen, das gehört in einen Datenschutzhinweis. Das hier ist keine Rechtsberatung.
5. Repository öffentlich? GitHub Pages aus einem privaten Repository braucht einen bezahlten Tarif.

## GitHub Pages

Der Ablauf liegt fertig in `.github/workflows/pages.yml`. Er startet **nur von Hand**, nie durch einen Push. Er wurde noch nicht ausgeführt.

1. *Settings → Pages → Build and deployment → Source: GitHub Actions*.
2. *Actions → Veröffentlichen → Run workflow*. Ohne Haken wird nur gebaut und geprüft, mit Haken bei „Wirklich ins Netz stellen?“ geht die Seite online. Die Adresse steht danach beim Schritt `ausliefern`.

Die Versionsnummern der Actions sind Stand der Anleitung. Gibt es neuere Hauptversionen, dort nachziehen.

## Die Startseite nach vorn holen

Soll unter der Hauptadresse zuerst die Startseite kommen und das Spiel unter `/spiel/`:

1. In `home/index.html` den Wert `data-spiel="../"` am `<body>` auf `data-spiel="./spiel/"` ändern, dazu die beiden Links mit `data-spiel-start` (sie gelten, wenn JavaScript aus ist).
2. Im Ablauf nach `npm run build` diesen Schritt einfügen:

```yaml
      - name: Startseite nach vorn, Spiel nach /spiel/
        run: |
          mkdir seite
          mv dist seite/spiel
          cp -R home/. seite/
```

und bei `upload-pages-artifact` den Pfad `dist` durch `seite` ersetzen.

## Eigene Domain

*Settings → Pages → Custom domain* eintragen und beim Anbieter setzen: für `www.beispiel.de` einen CNAME auf `<name>.github.io`, für `beispiel.de` ohne Unterdomain die A-Einträge aus der GitHub-Anleitung. Danach *Enforce HTTPS* einschalten. Am Code ändert sich nichts.

## Bilder für die Startseite

Bildschirmfotos aus dem Spiel als WebP, 1600 × 900, höchstens 200 KB, nach `home/img/`:

`markt.webp`, `elbe.webp`, `schwalbe.webp`, `von-oben.webp`

Die Seite zeigt nur, was vorhanden ist. Fehlen alle vier, blendet sie den Abschnitt aus. Für die Vorschau in Messengern zusätzlich `vorschau.jpg` (1200 × 630) ablegen und in `home/index.html` die auskommentierte Zeile `og:image` mit der vollen Adresse einschalten.

## Zurück zur vorigen Fassung

Unter *Actions* den letzten guten Lauf öffnen und *Re-run all jobs* wählen, oder den Commit mit `git revert` zurücknehmen und pushen. Abschalten: *Settings → Pages → Unpublish site*.

## Andere Anbieter

Jeder Dienst für statische Seiten geht: Baubefehl `npm run build`, Ausgabeordner `dist`. Der Server sollte `.js`, `.css` und `.json` komprimiert ausliefern (gzip oder Brotli), sonst lädt der Start rund 8 MB mehr. Besondere Kopfzeilen braucht das Spiel nicht. Setzt der Server eine Content-Security-Policy, braucht sie mindestens `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:` und `worker-src 'self' blob:`.
