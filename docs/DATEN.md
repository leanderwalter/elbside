# Datenformate (verbindlich)

Alles unter `public/data/`. Erzeugt von Python-Skripten in `tools/geo/`. Rohdaten liegen in `tools/geo/cache/` (nicht im Git).

## Koordinaten

- Ursprung: Marktplatz Wittenberg, `lat0 = 51.8664`, `lon0 = 12.6436`.
- Lokale transversale Mercator-Projektion (Ellipsoid GRS80, Zentralmeridian lon0, Maßstab 1, Ursprung lat0). proj: `+proj=tmerc +lat_0=51.8664 +lon_0=12.6436 +k=1 +x_0=0 +y_0=0 +ellps=GRS80 +units=m`.
- **x = Ost, z = Süd (also z = -Nordwert), y = Höhe über NHN minus 64 m.** Einheit Meter. Rechtshändig wie three.js.
- Gemeinsames Modul: `tools/geo/geo.py` (`to_local(lat, lon) -> x, z`, `utm32_to_local(E, N)`, `local_to_utm32(x, z)`, Konstanten). Client: `src/core/geo.js`.
- Weltgrenzen: `x ∈ [-5120, 5120]`, `z ∈ [-4096, 3584]`. Kachel 512 m: `tx = 0..19` (x = -5120 + tx*512), `tz = 0..14` (z = -4096 + tz*512).

## terrain.bin (Gelände, aus DGM1)

Little-endian Int16, Zeilen von Norden nach Süden (z aufsteigend), in der Zeile x aufsteigend. Raster 4 m: 2561 × 1921 Werte. Wert = y in **Zentimetern**. In Gewässern ist das Bett eingetieft (Elbe bis 4 m unter Wasserspiegel, weiche Ufer; Teiche 1,5 m). Unter Brücken steht das echte Gelände (kein Damm unter Brückendecks). An Brückenenden, Bahnübergängen und in Unterführungen ist es von fahrbahn_frei.py an die Fahrbahn angeglichen.

## ortho.webp (Luftbild, aus DOP)

2 m je Pixel, 5120 × 3840, Norden oben, Pixel (0,0) = Ecke x=-5120, z=-4096. Farblich leicht entsättigt und aufgehellt, Schatten abgemildert. Höchstens 6 MB. Zusätzlich `ortho_center.webp`: 0,5 m je Pixel, 4096 × 3072 (x ∈ [-1024,1024], z ∈ [-768,768]), höchstens 5 MB.

## ground.png (Bodenklassen)

8-Bit-Graustufen, 2 m je Pixel, 5120 × 3840, gleiche Lage wie ortho. Werte:
0 Wiese, 1 Acker, 2 Wald, 3 Siedlung/Garten, 4 Gewerbe/Schotter, 5 Sand/Strand, 6 Pflaster/Platz, 7 Asphaltfläche/Parkplatz, 8 Gewässer, 9 Sportrasen, 10 Friedhof/Park, 11 Kopfsteinpflaster (Altstadtstraßen), 12 Gleisschotter, 13 Auwald/Feuchtwiese.

## buildings/{tx}_{tz}.json

`{ "b": [ B, ... ] }`, Gebäude gehört zur Kachel seines Schwerpunkts. Koordinaten ganzzahlig in **Dezimetern relativ zur Kachelecke**, Höhen in Dezimetern absolut (y).
```
B = {
  i: fortlaufende Nummer (weltweit eindeutig),
  p: [x,z, x,z, ...]      Grundriss, gegen den Uhrzeigersinn von oben gesehen (Norden oben), ohne Wiederholung des ersten Punkts
  q: [[x,z,...], ...]     Löcher (optional)
  g: Bodenhöhe, h: Traufhöhe (absolut), r: Firsthöhe (absolut)
  t: Dachform  0 flach, 1 Sattel, 2 Walm, 3 Pult, 4 Mansarde, 5 Zelt, 6 Rund
  a: Firstrichtung in Grad (0 = Ost-West, 90 = Nord-Süd)
  k: Art  0 Wohnhaus, 1 Mehrfamilienhaus, 2 Plattenbau, 3 Altstadthaus, 4 Gewerbe/Halle, 5 öffentlich, 6 Kirche, 7 Garage/Schuppen, 8 Laden/Markt, 9 Industrie
  w: Wandfarbe "rrggbb", d: Dachfarbe "rrggbb" (aus dem Luftbild gemittelt, geglättet)
  l: Geschosse, n: Name (optional), s: Adresse "Straße Nr" (optional), o: OSM-Id (optional)
  f: [[typ, x,y,z, x,y,z, ...], ...]  echte LoD2-Flächen, typ 0 = Wand, 1 = Dach (optional; nur wenn verlässlich)
  x: 1 = von einem handgebauten Wahrzeichen ersetzt (nicht zeichnen, Kollision macht das Wahrzeichen)
  u: Durchfahrt unter dem Haus (optional, setzt fahrbahn_frei.py):
     { y: Deckenhöhe (absolut, dm),
       r: [Ring, ...]              Öffnungen im Grundriss,
       c: [Ring, ...]              Körper neben den Öffnungen, größter zuerst (nur diese stehen auf dem Boden),
       w: [[x0,z0,x1,z1], ...]     Innenwände, Normale (-dz, dx) zeigt in die Öffnung,
       p: [[x0,z0,x1,z1], ...]     Tore: Stücke der Außenwand, die bis zur Decke offen sind,
       f: 1 = Dach auf Stützen ohne Innenwände }
}
```
Häuser mit `u` bekommen in `world.js` je Ring in `c` eine Kollision und je Ring in `r` eine, die erst an der Decke beginnt. Die erste ist `b.collider`, die übrigen stehen in `b.collider.mit` und verschwinden mit ihr (`removeCollider`).

**Reihenfolge der Geoskripte:** roads.py, terrain.py, rail.py und gleise_frei.py, buildings.py, danach immer **fahrbahn_frei.py** (macht jede Fahrbahn der Klassen 0 bis 6 befahrbar: Durchfahrten, Brückenenden, Bahnübergänge, Unterführungen; ändert roads.json, terrain.bin und buildings/). Prüfen mit `fahrbahn_pruefen.py`, Soll sind 0 Funde. Ganz am Ende, nach wege_frei.py, folgt **haus_frei.py** (volle Fahrbahnbreite gegen Hauswände, Torbögen, Blockhöfe, Sackgassen, offene Dächer, Löcher, Stege); Kontrolle mit `fahrbahn_pruefen.py --breit`. Geteilte Kanten behalten ihre Nummer, neue hängen hinten an. Dazwischen läuft **wege_frei.py** (Klassen 7 bis 9 und schiefe Fahrbahnen, geprüft im echten Spielzustand mit allen Körpern): `node tools/schwalbe-netz.mjs --teil netz,wege`, dann `tools/geo/.venv/bin/python tools/geo/wege_frei.py`, das Ganze zweimal. Handgemachte Linien, Torfahrten und Steghöhen stehen oben in `wege_frei.py` mit Kantennummern und gelten nur für die jetzige `roads.json`: Nach einem neuen Lauf von roads.py neu zuordnen. Jede Straße wirklich abfahren: `--teil fahrt --jede 0-6`. Ganz zuletzt `node tools/geo/tueren.mjs` (Haustüren) und `node tools/geo/baeume_frei.mjs` (Bäume aus Wasser, Häusern, Wegen und von Türen weg); beide auch dann, wenn sich später Wege, Häuser oder Wasser ändern.

## roads.json

```
{ names: ["Collegienstraße", ...],
  nodes: [x,z, x,z, ...]                (Meter, 1 Nachkommastelle, flach)
  edges: [ { a, b: Knotennummern; p: [x,z,...] inkl. Endpunkte (m, 1 Stelle); w: Breite m; c: Klasse;
             n: Namensindex|-1; ln: Spuren gesamt; ow: 0|1 (Richtung a->b); v: km/h; s: Belag 0 Asphalt 1 Kopfstein 2 Pflaster 3 Schotter/Erde;
             br: 1 = Brücke, dann y: [Deckhöhe je Punkt]; tu: 1 = Tunnel; sw: Gehweg 0 keiner,1 rechts,2 links,3 beide; } ] }
```
Klassen c: 0 Bundesstraße/primary, 1 secondary, 2 tertiary, 3 Wohnstraße/unclassified, 4 verkehrsberuhigt, 5 Fußgängerzone, 6 service, 7 Feldweg/track, 8 Radweg, 9 Fußweg, 10 Treppe. Kanten sind an jeder Kreuzung geteilt. `tu: 1` ohne `y` heißt Durchfahrt oder Unterführung auf Geländehöhe. Brückendecks reichen landseitig so weit, bis sie bündig auf dem Gelände liegen.

## rail.json

`{ lines: [ { p: [x,y,z, ...], n: Name, e: elektrifiziert 0|1, br: 0|1, k: "main"|"siding"|"industrial" } ], platforms: [ { p:[x,z,...], h: 0.55, y } ], main: [ [x,y,z,...] ] }`, `main` sind durchgehende, geglättete Strecken von Kartenrand zu Kartenrand für fahrende Züge (Berlin-Halle/Leipzig mit Halt Hbf und Elbbrücke; Richtung Dessau; Richtung Falkenberg).

## water.json

`{ bodies: [ { n: Name, k: "river"|"lake"|"pond"|"stream", y: Wasserspiegel, o: [x,z,...], h: [[x,z,...]], } ], river: { line: [x,z,...] Elbe-Mittellinie flussabwärts, width: [m,...] } }`

## trees.bin

Int16, je Baum 4 Werte: x in dm / 2 (also Meter*5), z ebenso, Höhe in dm, Art (0 Laub rund, 1 Laub hoch, 2 Nadel, 3 Pappel, 4 Weide, 5 Busch, 6 Obstbaum; plus 8 = `vegetation.js` setzt im Wald keinen zweiten Baum daneben, weil der in Wasser oder Haus stünde). Sortiert nach Kacheln; `trees.json`: `{ count, tiles: [startIndex je Kachel tz*20+tx, ... , count] }`. Höchstens 140 000, echte Lage aus DOM1 minus DGM1 plus OSM. Keine Bäume auf Straßen, Gebäuden, Gleisen, Wasser (nach `baeume_frei.mjs`).

## tueren.bin

Int16, je Haustür 2 Werte: x*5, z*5 (Punkt 0,6 m vor der Wand), nach x sortiert. Gleiche Türen wie in `buildings-build.js`. Abfrage: `tuerNah` in `src/world/furniture-frei.js`; dort stehen auch die gemeinsamen Regeln, wo Möbel, Hecken und parkende Fahrzeuge stehen dürfen.

## poi.json

`{ poi: [ { k: Art, n: Name, x, z, r: Blickrichtung rad (optional), b: Gebäudenummer (optional) } ] }`; k: `shop, food, pub, hotel, museum, church, school, bus_stop, bench, lamp, playground, pitch, pitch_basketball, pitch_tennis, table_tennis, parking, fuel, bin, fountain, monument, info, pier, slipway, viewpoint, postbox, atm, hydrant, allotment, pharmacy, bakery`.
