# Veröffentlichen

Anleitung für GitHub Pages über GitHub Actions. **Noch nichts davon ist eingerichtet.** Jeder Push auf `main` stellt danach die neue Fassung ins Netz.

## Was am Ende wo liegt

| Adresse | Inhalt |
|---|---|
| `https://<name>.github.io/elbside/` | das Spiel |
| `https://<name>.github.io/elbside/home/` | die Startseite |

Das geht ohne weitere Einstellungen, weil `vite.config.js` mit `base: './'` alle Pfade relativ hält. Es darf auch in jedem anderen Unterordner oder auf einer eigenen Domain liegen.

Vite baut nur `index.html`, also das Spiel. Die Startseite ist reines HTML, CSS und JavaScript und wird im Ablauf unten einfach nach `dist/home/` kopiert. Ihr Knopf zeigt auf `../`, das stimmt lokal und im Netz.

## Vorher prüfen

1. `npm ci && npm run build && npm run preview`, dann <http://localhost:5181/> öffnen und eine Runde drehen. In der fertigen Fassung liegen Pfade anders als im Entwicklungsserver. Bleibt etwas leer, in der Konsole nach 404 suchen: Weltdaten müssen relativ geladen werden (`import.meta.env.BASE_URL` oder `./data/…`, nicht `/data/…`).
2. Alles, was das Spiel braucht, liegt im Git: `git ls-files public/data | wc -l` darf nicht 0 sein. `tools/geo/cache/` gehört nicht hinein.
3. Größe: Keine Datei über 100 MB (Grenze von GitHub), die ganze Seite unter 1 GB (Grenze von Pages). Zurzeit sind es rund 36 MB Daten.
4. Die Quellenangaben sind im Spiel und auf der Startseite zu sehen. Die Datenlizenz Deutschland und die ODbL verlangen das.
5. Impressum und Datenschutz klären. Für rein private Seiten gilt die Impressumspflicht in der Regel nicht, im Zweifel ist eins sicherer. GitHub speichert beim Aufruf IP-Adressen, das gehört in einen Datenschutzhinweis. Das hier ist keine Rechtsberatung.
6. Repository öffentlich? GitHub Pages aus einem privaten Repository braucht einen bezahlten Tarif.

## Einrichten

1. Datei `.github/workflows/pages.yml` anlegen:

```yaml
name: Veröffentlichen
on:
  push:
    branches: [main]
  workflow_dispatch:
permissions:
  contents: read
  pages: write
  id-token: write
concurrency:
  group: pages
  cancel-in-progress: true
jobs:
  bauen:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npm run build
      - name: Startseite dazulegen
        run: cp -R home dist/home
      - uses: actions/configure-pages@v5
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist
  ausliefern:
    needs: bauen
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.pages.outputs.page_url }}
    steps:
      - id: pages
        uses: actions/deploy-pages@v4
```

2. Auf GitHub: *Settings → Pages → Build and deployment → Source: GitHub Actions*.
3. Datei committen und pushen. Unter *Actions* läuft der Ablauf durch, die Adresse steht danach beim Schritt `ausliefern`.

Die Versionsnummern der Actions sind Stand der Anleitung. Gibt es neuere Hauptversionen, dort nachziehen. Der Ablauf wurde noch nicht ausgeführt.

## Die Startseite nach vorn holen

Soll unter der Hauptadresse zuerst die Startseite kommen und das Spiel unter `/spiel/`:

1. In `home/index.html` den Wert `data-spiel="../"` am `<body>` auf `data-spiel="./spiel/"` ändern, dazu die beiden Links mit `data-spiel-start` (sie gelten, wenn JavaScript aus ist).
2. Im Ablauf den Schritt „Startseite dazulegen“ ersetzen:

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

Jeder Dienst für statische Seiten geht: Baubefehl `npm run build && cp -R home dist/home`, Ausgabeordner `dist`. Der Server sollte `.json` und `.bin` komprimiert ausliefern (gzip oder Brotli), das verkürzt den ersten Start. Besondere Kopfzeilen braucht das Spiel nicht.
