# Elbside

Eine offene Spielwelt im heutigen Wittenberg, direkt im Browser. Auf der Schwalbe, zu Fuß, im Ruderboot oder im Doppeldecker, dazu 45 Minispiele an echten Orten und eine Geschichte in acht Kapiteln über eine 96. These und einen Schwan, der Papier klaut.

- **Reife Leistung**: eine Mission für sich. Mit Großtante Käthe auf dem Sozius geht es knapp 2,7 km von der Schlosskirche zur Hundertwasserschule, die Polizei hinterher. Start über die gleichnamige Zeile im Startmenü oder an der goldenen Marke auf dem Schlossplatz.
- **Zwei Editionen**: Sommer und Weihnachtsmarkt. Vom 23. November bis 6. Januar liegt von allein Schnee, umschalten geht im Startmenü oder mit `?edition=weihnachten` und `?edition=sommer` in der Adresse.

Gelände, Gebäude, Straßen, Gleise und Gewässer kommen aus offenen Geodaten. Modelle, Muster, Geräusche und Texte entstehen im Code. Gebaut mit Claude Code, die Idee stammt von [Ruhrside](https://ruhrside.com) von Felix Rieseberg.

## Starten

Voraussetzung: Node.js 20 ab 20.19 oder 22.12 und neuer (das verlangt Vite 8) und ein Browser mit WebGL 2.

```bash
npm install
npm run dev
```

- Spiel: <http://localhost:5180/>
- Startseite: <http://localhost:5180/home/>

`npm run build` legt die fertige Fassung in `dist/` ab, `npm run preview` zeigt sie unter <http://localhost:5181/elbside/>. Ins Netz stellen: [docs/VEROEFFENTLICHEN.md](docs/VEROEFFENTLICHEN.md).

## Steuerung

| Aktion | Tastatur und Maus | Gamepad |
|---|---|---|
| Laufen, lenken, Gas und Bremse | WASD oder Pfeiltasten | linker Stick, im Fahrzeug RT / LT |
| Umsehen | Maus | rechter Stick |
| Springen, Handbremse | Leertaste | A |
| Rennen, auf der Schwalbe klein machen | Shift | L3 |
| Langsam gehen | Alt | linker Stick, nur ein Stück |
| Einsteigen, benutzen, Minispiel starten | F | Y |
| Reden | E | X |
| Steigen, sinken (Fluggeräte) | R oder Leertaste, Shift oder C | RB, LB |
| Vorderrad hoch (Schwalbe) | Q | LB |
| Treten, werfen, schießen | Maus links oder X | RT |
| Genau hinsehen, zielen | Maus rechts | LT |
| Hupen | H | B |
| Licht, Radio | L, R | ↓, ← |
| Kamera wechseln (im Fahrzeug: nah, weit, von oben, von vorn, innen) | C | R3 |
| Schwalbe rufen | B | → |
| Karte | M | View |
| Handy | Tab | View halten |
| Stellenanzeigen | T | ↑ |
| Abkürzen, wenn es angeboten wird | N | ↓ |
| Foto | P | |
| Pause | Esc | Menu |

Maßgeblich ist `ACTIONS` in `src/core/input.js`. Minispiele zeigen ihre eigenen Tasten vor dem Start.

## Aufbau

```
index.html            das Spiel
home/                 Startseite, reines HTML, CSS und JavaScript ohne Bauschritt
  img/                Bilder aus dem Spiel (höchstens 200 KB je Stück; fehlt eins, fällt es weg)
src/main.js           Start und Hauptschleife
src/systems.js        alle Systeme in Lade- und Ablaufreihenfolge
src/core/             Eingabe, Spielstand, Ereignisse, Koordinaten, Notfall-Fassungen
src/gfx/              Materialien, Schatten, Nachbearbeitung
src/world/            Gelände, Wasser, Straßen, Gebäude, Pflanzen, Himmel
src/landmarks/        einzeln nachgebaute Wahrzeichen
src/life/             Menschen, Verkehr, Züge, Tiere
src/vehicles/         Fahrzeuge und Fahrphysik
src/player/           Spielfigur und Kamera
src/minigames/        Läufer (runner.js) und ein Spiel je Datei in games/
src/story/            Geschichte, Aufträge, Laden, Sammelsachen
src/ui/, src/audio/   Oberfläche und Klang
public/data/          fertige Weltdaten
tools/                Bildschirmfotos, Rauchtest, Datenaufbereitung
docs/                 Bauplan, Datenformate, Geschichte, Recherche
LICENSE               Rechte und Lizenzen, geht als lizenzen.txt mit in die fertige Fassung
```

Jedes System darf fehlen, der Rest läuft weiter. Schnittstellen: [docs/ARCHITEKTUR.md](docs/ARCHITEKTUR.md).

## Prüfen

Die erste Zeile läuft für sich, der Rest braucht den laufenden Entwicklungsserver und ein installiertes Google Chrome.

```bash
node tools/pruefe-code.mjs                                          # Syntax und Importe aller Quelltexte
node tools/shot.mjs --at 0,20,0 --hour 14 --out .shots/markt.png    # Bild aus dem Spiel
node tools/shot.mjs --page home/index.html --out .shots/start.png   # Bild der Startseite
npm run check                                                       # alle Minispiele kurz anspielen
```

Alle Optionen stehen oben in `tools/shot.mjs` und `tools/check.mjs`.

## Weltdaten neu bauen

Nur nötig, wenn sich an den Daten etwas ändern soll. Die fertigen Dateien gehören nach `public/data/`, Formate stehen in [docs/DATEN.md](docs/DATEN.md). Die Rohdaten landen in `tools/geo/cache/` (gut 1 GB, nicht im Git).

```bash
cd tools/geo
python3 -m venv .venv && source .venv/bin/activate
pip install numpy scipy shapely pyproj rasterio pillow requests lxml osmium

python osm_fetch.py             # OpenStreetMap-Ausschnitt
python terrain.py --laden       # Höhenmodell holen
python ortho.py                 # Luftbild
python water.py                 # Gewässer
python terrain.py               # Gelände mit Flussbett
python roads.py                 # Straßen und Wege
python rail.py                  # Gleise
python gleise_frei.py           # Gleise und Gelände aufeinander abstimmen
python buildings.py             # Gebäude, startet fehlende Vorstufen selbst
python buildings_landmarks.py   # Grundrisse der Wahrzeichen
python fahrbahn_frei.py         # Straßen befahrbar machen: Brücken, Durchfahrten, Bahnübergänge
python ground.py                # Bodenklassen
python trees.py                 # Bäume
python poi.py                   # Orte und Kleinobjekte
python orte.py                  # Ortsverzeichnis für Entwickler
```

Danach die Nacharbeit, aus dem Hauptordner und mit laufendem Entwicklungsserver:

```bash
node tools/schwalbe-netz.mjs --teil netz,wege         # Wege im echten Spiel prüfen
tools/geo/.venv/bin/python tools/geo/wege_frei.py     # Wege freiräumen; beide Zeilen zweimal
tools/geo/.venv/bin/python tools/geo/haus_frei.py     # volle Straßenbreite gegen Hauswände
tools/geo/.venv/bin/python tools/geo/fahrbahn_pruefen.py --breit   # Kontrolle
node tools/geo/tueren.mjs                             # Haustüren
node tools/geo/baeume_frei.mjs                        # Bäume weg von Türen, Wegen und Wasser
```

In `wege_frei.py` stehen von Hand gesetzte Linien mit Kantennummern. Nach einem neuen Lauf von `roads.py` müssen sie neu zugeordnet werden.

Die Reihenfolge folgt den Ein- und Ausgabedateien der Skripte und docs/DATEN.md, ein kompletter Lauf von null ist so noch nicht getestet. Was ein Skript braucht, steht in seinem Kopf.

## Ein Minispiel hinzufügen

1. `src/minigames/games/<id>.js` anlegen. Die Datei wird von selbst gefunden.
2. Den Vertrag erfüllen:

```js
export default {
  id: 'kirschkern', cat: 'geschick',
  name: { de: 'Kirschkernspucken' },
  desc: { de: 'Weit, weiter, Käthe.' },
  how: [{ keys: 'Leertaste', de: 'Halten, dann spucken' }],
  place: { x: 12, z: 30, heading: 0 }, radius: 3,
  score: { unit: { de: 'Meter' }, better: 'high', medals: [4, 8, 12] },
  start(g) { g.timer(60); },
  update(g, dt) { if (g.input.pressed('jump')) g.score(1); },
};
```

3. Alles über `g` anlegen (`g.add`, `g.person`, `g.vehicle`, `g.collider` …), dann räumt der Läufer am Ende auf.
4. Ansehen: `node tools/shot.mjs --game kirschkern --games kirschkern --out .shots/kirschkern.png`

Vollständig beschrieben in [docs/ARCHITEKTUR.md](docs/ARCHITEKTUR.md), Abschnitt Minispiele.

## Lizenzen und Quellen

| Was | Quelle | Lizenz |
|---|---|---|
| Geländemodell (DGM1), Oberflächenmodell (DOM1), 3D-Gebäude (LoD2), Luftbild (DOP), Tatsächliche Nutzung (ALKIS) | © GeoBasis-DE / LVermGeo ST, Daten verändert | [Datenlizenz Deutschland, Namensnennung 2.0](https://www.govdata.de/dl-de/by-2-0) |
| Straßen, Gleise, Gewässer, Flächen, Orte, Gebäudenamen | © [OpenStreetMap-Mitwirkende](https://www.openstreetmap.org/copyright) | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) |
| three.js | [threejs.org](https://threejs.org/) | MIT |
| Rapier | [rapier.rs](https://rapier.rs/) | Apache 2.0 |
| Vite, Playwright (nur Entwicklung) | | MIT, Apache 2.0 |

Beide Quellenangaben müssen sichtbar bleiben, wo das Spiel veröffentlicht wird. Aus OpenStreetMap abgeleitete Dateien in `public/data/` (vor allem `roads.json`, `rail.json`, `water.json`, `poi.json`, `trees.bin` und `buildings/`) stehen selbst unter der ODbL.

Die Schrift „Elbdruck“ auf der Startseite ist für dieses Projekt gezeichnet.

Für den eigenen Teil (Programm, Texte, Modelle, Klänge) ist keine Lizenz vergeben, alle Rechte sind vorbehalten. Alles Weitere steht in [LICENSE](LICENSE).

## Hinweis

Elbside ist ein privates, unabhängiges Projekt. Es hat keine Verbindung zur Lutherstadt Wittenberg, zu den dargestellten Kirchen, Museen und Betrieben, zu Ruhrside oder zu dessen Autor. Alle Figuren und die Handlung sind erfunden.
