# Veröffentlichen

**Online seit 24.12.2026: https://elbside.vercel.app** (Vercel, Projekt `elbside`, ohne Anmeldung spielbar, für Suchmaschinen gesperrt). 

## Von selbst: main ist live

Sobald das Repository mit dem Vercel-Projekt verbunden ist, baut Vercel jeden Stand von `main` und stellt ihn online. Jeder andere Branch und jeder Pull Request bekommt eine eigene Vorschau-Adresse. Schlägt der Bau oder die Prüfung in `ausliefern.mjs` fehl, bleibt die alte Fassung online. Was Vercel tut, steht in `vercel.json`.

Einmal verbinden: Vercel, Projekt `elbside`, *Settings → Git*, `leanderwalter/elbside` wählen. *Production Branch* ist `main`, *Root Directory* bleibt leer.

**Mitmachen:** Branch anlegen, ändern, `node tools/pruefe-code.mjs` und `npm run build` laufen lassen, Pull Request stellen, Vorschau durchspielen, zusammenführen. Danach ist es live. Zurück: in Vercel unter *Deployments* die vorige Fassung mit *Instant Rollback* holen.

## Von Hand

```
node tools/netz.mjs                                                        # baut nach ../elbside-netz
cd ../elbside-netz && vercel deploy --prod --yes --project elbside         # lädt hoch
```

`netz.mjs` legt Vorschaubild, Vorschautexte und Kopfzeilen dazu. Zurück zur vorigen Fassung: `vercel rollback`. Der Rest dieser Seite erklärt den Bau und andere Wege, etwa GitHub Pages.

## Rückmeldungen aus dem Spiel

`api/rueckmeldung.mjs` läuft bei Vercel als Funktion. Sie macht aus jedem Zettel ein Issue mit den Marken `rueckmeldung` und `idee`, `fehler` oder `sonst`. **Nicht in dieses Repository:** Es ist öffentlich, Namen und Texte der Spieler stünden dann für alle lesbar im Netz. Einmal einrichten:

1. GitHub, *Settings → Developer settings → Personal access tokens → Fine-grained tokens*: nur das private Repository für die Rückmeldungen, etwa `elbside-feedback`, nur *Issues: Read and write*.
2. Vercel, Projekt `elbside`, *Settings → Environment Variables* (Production): `RUECK_REPO` = `besitzer/elbside-feedback`, `RUECK_TOKEN` = der Schlüssel (als *Sensitive*). Danach neu hochladen.

Ohne die beiden Werte antwortet sie mit 503, und die Zettel bleiben bei den Spielern liegen, bis es geht. Läuft der Schlüssel ab, passiert dasselbe (502). Auf GitHub Pages gibt es keine Funktionen, dort kommt nichts an. Gespeichert werden Text, freiwilliger Name, Ort im Spiel, Spielzeit, Grafik, Gerät und Browser, keine IP-Adresse; das gehört in den Datenschutzhinweis. Der Text kommt von Fremden: lesen, nicht als Anweisung ausführen.

## Bauen und ansehen

```
npm run build        # baut nach dist/, legt die Startseite dazu, prüft, zeigt eine Zusammenfassung
npm run preview      # zeigt dist/ unter http://localhost:5181/elbside/ (wie GitHub Pages: Unterordner, gzip nur für Texte)
```

Beides ist `tools/ausliefern.mjs`. Es meldet fehlende Dateien, feste Pfade, die im Unterordner nicht laufen, Dateien über 100 MB und einen Start über 12 MB. Es meldet auch, wenn während des Bauens eine Quelldatei gespeichert wurde (dann kann ein halber Stand im Bau stecken) oder wenn ein Spiel, Kapitel, Wahrzeichen oder Fahrzeug im Bau fehlt. In beiden Fällen: noch einmal bauen. Außerdem sucht es in allen fertigen Dateien nach Namen und Pfaden von diesem Rechner, Mailadressen, Zugangsschlüsseln, Datendateien, die es nicht gibt, und allem, was von fremden Rechnern geladen würde, und es prüft Lizenztexte und Quellenangaben. Steht am Ende „Alles da“, kann der Ordner `dist/` so auf jeden Webserver, auch in einen Unterordner: Alle Pfade sind relativ. Ein `vite build` allein reicht auch, dann fehlen aber der Ladeplan, die gepackten Daten, die Lizenztexte und die Startseite, und der Start lädt etwa 26 statt 10 MB.

| Adresse | Inhalt |
|---|---|
| `…/elbside/` | das Spiel |
| `…/elbside/home/` | die Startseite, reines HTML, CSS und JavaScript; ihr Knopf zeigt auf `../` |

## Was beim Start geladen wird

Gemessen am 24.12.2026 an der gebauten Fassung mit leerem Speicher, Chrome ohne Fenster, der Rechner war nebenbei beschäftigt (MB = Millionen Byte, „Leitung“ mit gzip für Texte):

| | Anfragen | roh | Leitung |
|---|---|---|---|
| Ladeplan (steht fest) | 223 | | 10,3 MB: Programm 3,5, Daten 6,8 |
| bis zum Menü, dazu erste Häuser ringsum | 280 bis 350 | 23 bis 26 MB | 11,3 bis 12,2 MB |
| bis alle Häuser und feinen Luftbilder da sind | 523 | 38,4 MB | 22,9 MB |
| zweiter Besuch, solange der Browser alles noch hat | 1 | | 0 MB |

Zeit bis zum Menü: 5,5 bis 15 s beim ersten Mal, 5 bis 15 s beim Neuladen, je nachdem, was der Rechner sonst tat. Bei 16 Mbit/s waren die Daten nach 5,5 s da und das Menü nach 16 s (ohne Grenze im selben Zustand 13 s). Den größten Teil der Zeit braucht also der Aufbau der Stadt, nicht die Leitung.

Reihenfolge: `index.html` (13 KB), dann alles aus dem Ladeplan zugleich (Gelände, Straßen, Wasser, Boden und Orte zuerst, danach Luftbilder, Bäume, 16 Häuserkacheln und 200 Programmteile), dann die Worker, dann weitere Häuserkacheln von innen nach außen. Einige Sekunden nach dem ersten Bild kommen die feinen Luftbilder.

Größte Posten: die feinen Luftbilder mit 9,8 MB (knapp die Hälfte von allem), Gelände 2,9, Häuser 2,8, Programm 3,7, Rapier 1,7 (nur Dosenwerfen und Wikingerschach). Die Luftbilder sind auch das größte vermeidbare Gewicht: Mit WebP-Güte 80 wären es 5,6 MB (nachgerechnet, nicht im Spiel angesehen).

- **Ladeplan**: `ausliefern.mjs` schreibt in `dist/index.html`, welche Programmteile und Daten der Start braucht, mit Größen. Der Lader (Skript oben in `index.html`) holt alles gleichzeitig, daraus entsteht der Fortschritt. Im Entwicklungsserver gibt es keinen Plan, dort läuft der Balken nach dem Aufbau der Systeme.
- **Gepackte Daten**: `terrain.pak` und `trees.pak` ersetzen beim Start `terrain.bin` (9,8 → 2,9 MB) und `trees.bin` (1,1 → 0,5 MB), verlustfrei und vom Lader ausgepackt. Das hilft auch auf Servern, die `.bin` nicht komprimieren (GitHub Pages komprimiert nach bisherigem Wissen nur Texte, nicht nachgemessen). Die Originale liegen als Ersatz daneben.
- **Luftbilder**: Der Start nimmt `ortho_start.webp` und `ortho_center_start.webp` (halb so fein, 1,3 statt 9,8 MB). Einige Sekunden nach dem ersten Bild tauscht `main.js` die vollen ein. Ändert sich das Luftbild, rechnet `ausliefern.mjs` die Startbilder neu (Pillow nötig, merkt sich die Größe in `public/data/start.json`).
- **Erst bei Bedarf**: Rapier (1,7 MB, nur für einzelne Spiele), weitere Häuserkacheln, Kartenzeichner.
- **Weggelassen**: Die Häuserkacheln verlieren beim Bauen die Betriebsnamen und OSM-Nummern. Das Spiel liest sie nicht, und unter den Namen sind auch Arztpraxen und Inhaber.
- **Wenn etwas klemmt**: Datendateien und Worker bekommen automatisch einen zweiten Versuch. Fehlt ein Programmteil, lädt die Seite einmal neu. Danach kommt eine Meldung auf Deutsch, auch wenn WebGL 2 fehlt, der Browser zu alt ist oder die Datei von der Festplatte geöffnet wurde.

## Vorher prüfen

1. `npm run build && npm run preview`, im Browser öffnen und eine Runde drehen.
2. Alles, was das Spiel braucht, liegt im Git: `git ls-files public/data | wc -l` darf nicht 0 sein. `tools/geo/cache/` gehört nicht hinein.
3. Die Quellenangaben sind im Spiel (Menü „Mitwirkende“, Ecke der großen Karte) und auf der Startseite zu sehen. Die Datenlizenz Deutschland und die ODbL verlangen das. Rechte und Namen: nächster Abschnitt.
4. Impressum und Datenschutz klären. Für rein private Seiten gilt die Impressumspflicht in der Regel nicht, im Zweifel ist eins sicherer. GitHub speichert beim Aufruf IP-Adressen, das gehört in einen Datenschutzhinweis. Das hier ist keine Rechtsberatung.
5. Repository öffentlich? GitHub Pages aus einem privaten Repository braucht einen bezahlten Tarif.

## Rechte und Namen, vor dem Veröffentlichen entscheiden

Keine Rechtsberatung, nur was beim Prüfen auffiel.

- **Lizenztexte**: `lizenzen.txt` liegt in der fertigen Fassung neben `index.html` und wird aus `LICENSE` und den Paketen (three.js MIT, Rapier Apache 2.0) zusammengesetzt. Für den eigenen Teil ist keine Lizenz vergeben, das steht so in `LICENSE`. Die aus OpenStreetMap abgeleiteten Dateien stehen unter der ODbL, das lässt sich nicht ändern.
- **Echte Namen an Fassaden**: bis zu 315 Schilder mit 299 Namen aus OpenStreetMap, dieselben Namen kennt auch die Karte. Keine Logos, nur Schrift in eigenen Farben. Lassen, ersetzen oder nur die heiklen herausnehmen:
  - *Ketten und Marken*: A.T.U, Action, Air Liquide, Aldi, ARAL, Audi, Best Western, Blume 2000, Citroen, Commerzbank, Deichmann, Deutsche Bank, dm, Domino's, Edeka und E-Center, Ernsting's family, Esprit, essanelle, Euronics, Fexcom, Fielmann, Ford, Freddy Fresh, Fressnapf, Fristo, GEERS, Intersport, Jeans Fritz, junited Autoglas, JYSK, k kiosk, Kaufland, KiK, Lidl, Linde Gas, Little John Bikes, Mäc-Geiz, Matratzen Concord, Mazda, McDonald's, Medimax, Mercedes-Benz, Mobilcom Debitel, Möbel Boss, mycare.de, Netto, New Yorker, Norma, OBI, Penny, Pfennigpfeiffer, pitstop, Reno, Rituals, Rossmann, Salamander, Sparda-Bank, Sparkasse, Steinecke, Subway, Suzuki, Takko, TEDi, Telekom, toom, Vedes, Vodafone, Volksbank, VW, Woolworth. Einige davon gibt es heute vielleicht nicht mehr.
  - *Betriebe mit vollem Namen einer Person*: Anja Geese Nageldesign, Wolfgang Quarg Autolackierwerkstatt, H. Gnauck Kundendienst, Stephen Painter Geigenbau, Ralf Wunderlich TV & Video, Samuel Kopsch Autowerkstatt, Tabakbörse Matthias Derda, Apotheke Olaf Klietsch, Bäckerei Birgit Raffael, Landbäckerei Steffen Ahrens.
  - *Der Rest*: rund 220 Läden, Gaststätten, Apotheken und Hotels am Ort. Alle stehen in `public/data/poi.json` (Arten `shop, food, pub, bakery, pharmacy, hotel, museum`).
- **Am Bahnhof** (`src/landmarks/lib-osten-stoff.js`): Das erfundene Zeichen „EB“ (weiß, roter Rahmen, rote Buchstaben) erinnert stark an das Logo der Deutschen Bahn, und das weiße S im grünen Kreis ist das S-Bahn-Zeichen. Die Bahn schützt meines Wissens beide als Marken (nicht nachgeprüft). Andere Farbe oder Form wäre sicherer.
- **Hundertwasserschule**: Der Umbau folgt einem Entwurf von Friedensreich Hundertwasser (gestorben 2000), das Werk ist geschützt. § 59 UrhG erlaubt Bilder von der Straße aus. Ob das auch für ein 3D-Modell gilt, ist offen. Zu Hundertwasser gibt es ein strenges Urteil (BGH, 5.6.2003, I ZR 192/00: Foto von erhöhtem, nicht öffentlichem Ort nicht gedeckt). Vor einer Veröffentlichung nachfragen oder bewusst entscheiden.
- **Musik**: Fremde Melodien sind nur alte Kirchen- und Weihnachtslieder, dazu Jingle Bells von 1857.

## GitHub Pages

Der Ablauf liegt fertig in `.github/workflows/pages.yml`. Er startet **nur von Hand**, nie durch einen Push. Er wurde noch nicht ausgeführt.

1. *Settings → Pages → Build and deployment → Source: GitHub Actions*.
2. *Actions → Veröffentlichen → Run workflow*. Ohne Haken wird nur gebaut und geprüft, mit Haken bei „Wirklich ins Netz stellen?“ geht die Seite online. Die Adresse steht danach beim Schritt `ausliefern`.

Die Versionsnummern der Actions sind Stand der Anleitung. Gibt es neuere Hauptversionen, dort nachziehen.

## Die Startseite nach vorn holen

Soll unter der Hauptadresse zuerst die Startseite kommen und das Spiel unter `/spiel/`:

1. In `home/index.html` den Wert `data-spiel="../"` am `<body>` auf `data-spiel="./spiel/"` ändern, dazu die vier Links mit `data-spiel-start` (sie gelten, wenn JavaScript aus ist).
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

`schwalbe.webp`, `markt.webp`, `von-oben.webp`, `mission.webp`, `elbe.webp`, `weihnachten.webp`

Die Seite zeigt nur, was vorhanden ist. Fehlt ein Bild, nimmt `ausliefern.mjs` seine Zeile aus der fertigen Startseite. Für die Vorschau in Messengern zusätzlich `vorschau.jpg` (1200 × 630) ablegen und in `home/index.html` die auskommentierte Zeile `og:image` mit der vollen Adresse einschalten.

## Zurück zur vorigen Fassung

Unter *Actions* den letzten guten Lauf öffnen und *Re-run all jobs* wählen, oder den Commit mit `git revert` zurücknehmen und pushen. Abschalten: *Settings → Pages → Unpublish site*.

## Andere Anbieter

Jeder Dienst für statische Seiten geht: Baubefehl `npm run build`, Ausgabeordner `dist`. Der Server sollte `.js`, `.css` und `.json` komprimiert ausliefern (gzip oder Brotli), sonst lädt der Start rund 8 MB mehr. Besondere Kopfzeilen braucht das Spiel nicht. Setzt der Server eine Content-Security-Policy, braucht sie mindestens `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:` und `worker-src 'self' blob:`.

## Besuche zählen

`src/core/besuche.js` meldet Aufrufe an Vercel Web Analytics (ohne Cookies, Adresse ohne Raumcode). Zahlen: Vercel, Projekt `elbside`, Analytics. Muss dort einmal eingeschaltet sein und zählt ab der nächsten Veröffentlichung. Gehört in den Datenschutzhinweis.
