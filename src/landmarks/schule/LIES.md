# Hundertwasserschule von innen: Schnittstelle

Alles im örtlichen System von `hundertwasserschule.js` (x Osten, z Süden, y Welthöhe). **Maße nur aus `plan.js`.** Texte deutsch, du, trocken-witzig, echte Umlaute, keine echten Marken, keine Namen echter Personen aus der Schule. Tasten nie in Texte schreiben.

## Dateien
| Datei | Inhalt | wer |
|---|---|---|
| `plan.js` | Etagen, Räume, Flure, Treppen, Türen, Bäume (nur Daten) | fest |
| `haus.js` | Rohbau: Decken, Wände, Innenschale mit Fensterlöchern, Treppen, Flurwände mit Etagenfarben, Kollision, `ctx.innen`-Räume | Rohbau |
| `tueren.js` | alle Türen: schwingen von selbst auf, wenn man auf 1,5 m herankommt; Kollider nur bei geschlossener Tür | Rohbau |
| `stoffe.js` | die festen Stoffe des Hauses, einmal angelegt und vorgewärmt | Rohbau |
| `raeume.js` | sammelt `raum-*.js`, baut Räume erst, wenn man in der Nähe ist, schaltet sie an/aus | Rohbau |
| `moebel.js` | Möbelbaukasten | Möbel |
| `bilder.js` | eine gemeinsame Bildtafel (Atlas 2048): Tafeln, Poster, Schülerbilder, Schilder, Stundenplan | Bilder |
| `baum.js` | Baummieter (6 Gestalten), Nische von innen und außen | Außen |
| `raum-*.js` | Einrichtung je Raumtyp | Räume |
| `leben.js` | Figuren, Aktionen, Klingel, Sammelstück | Leben |

## Raummodul
```js
// raum-klasse.js
export const typen = {
  *klasse(b, R, H) {          // Generator, yield spätestens alle ~3 ms
    moebel.tischreihe(b, x, R.y, z, Math.PI / 2); yield;
    b.bild('poster_mathe', x, y, z, ry, w, h);
    return { update(dt, nah) {}, weg() {} };   // freiwillig; update nur solange der Raum an ist
  },
};
```
- `b` ist ein `Bau` (lib-hundert.js) **im Hausystem** (man nimmt die Zahlen aus `plan.js` direkt), aber: nur Stoffe aus `stoffe.js` (Schlüssel unten), Kollider (`b.kasten`, `b.kreis`, `b.mauer`, `b.poly3`) werden gesammelt und nur eingetragen, solange der Raum an ist; `b.tu(x, z, y, text, fn, o)` ebenso (**y = R.y**, `r` 1 bis 1,3). Immer y0/y1 angeben: `R.y - .05 .. R.y + Höhe`. Tische, Schränke `walkable: true`.
- `R` = Eintrag aus `RAUM` plus `R.fenster` = [{ seite:'z1', a0, a1, y0, y1 }] (Öffnungen an diesem Raum, a = x oder z) und `R.E` = `ETAGE[...]`.
- `H` = { ctx, ETAGE, zufall(seed), platz(o), licht } ; `H.platz({ raum: R.id, art: 'schueler'|'lehrer'|'steh'|'sitz', x, y, z, h, seat })` meldet Sitz- und Standplätze für `leben.js`.
- Boden, Wände, Decke, Fensterrahmen, Leuchten und Türen baut der Rohbau. Raummodule stellen nur hinein (und dürfen Wandflächen überkleben, 1 bis 3 cm Abstand).
- Vor jeder Tür 1,2 m frei, Gänge mindestens 0,9 m, damit man überall durchkommt. Nie Kollider über 2,1 m Höhe quer im Raum (Kamera).

## Stoffe (`b.quad('wand', …)`; alle mit Eckenfarben, trocken, ohne Schattenwurf)
`wand` Rauputz · `glatt` matt gestrichen · `lack` seidenglänzend (Türen, Schränke) · `holz` · `metall` · `boden` Linoleum, leicht glänzend · `platten` Terrazzo 40×40 · `fliese` kleine Wandfliesen · `keramik` Hochglanzglasur · `stoff` Vorhang, Polster · `glas` durchsichtig (sparsam) · `lampe` leuchtet · `tafel` Bild aus dem Atlas · `laub` · `gold` · `papier`

## Möbel (`moebel.js`, vollständige Liste am Dateianfang)
`moebel.name(b, x, y, z, rot, o)` → `{ plaetze: [{ x, y, z, h, art, seat }], teile }`. `rot` = heading der Vorderseite: Blickrichtung des Schülers bei Tisch und Stuhl, bei Wandmöbeln „in den Raum" (x, z liegt dann auf der Wand). Plätze stehen im System von `b` und gehen unverändert an `H.platz({ raum: R.id, ...p })`. Bilder: `o.bild` = Schlüssel aus dem Atlas, ruft `b.bild(k, x, y, z, ry, w, h)` mit `ry` 0 = schaut nach +z.
`o.beweglich: true` liefert Drehteile als eigene Gruppen (`teile.kugel`, `teile.deckel`, `teile.arm` …) an `b.extra`; `moebel.drehe(gruppe, winkel)` stellt sie.
Gebraucht wird vom Raum-Bau: `b.t(k)` → `{ m, p, n, c, u, i }` (gewöhnliche Felder), `b.T.has(k)`, `b.kasten`, `b.kreis`, `b.bild`, `b.extra`.
Freiwillig: Stoff `schatten` (`b.def('schatten', moebel.schattenStoff(), { noShadow: true })`) legt weiche Flecken unter alle Möbel, ein Aufruf je Raum. `b.ersatz = { papier: 'lack' }` legt Stoffe zusammen, wenn sechs nicht reichen.

## Last
Zeichenaufrufe: außen 0 dazu, innen höchstens +60. Je Raum höchstens 8 000 Dreiecke (Klasse eher 4 000) und 6 Stoffe. Kein neues Licht (`PointLight`, `SpotLight`), Helligkeit steckt in Eckenfarben und `lampe`. Kein `ctx.nurRaum`.

## Bildtafel (`bilder.js`, gezeichnet in `bilder-tafeln/kunst/karten/poster/aushang/schilder.js`)
Ein Atlas 2048 × 2048, 270 Bilder, zu 95 % voll. Plätze stehen sofort fest: Räume dürfen bauen, bevor gezeichnet ist (bis dahin hellgrau).
- `textur()` → sofort benutzbare Textur für den Stoff `tafel` (`map: textur()`, `vertexColors`, undurchsichtig, kein alphaTest nötig). `yield* zeichnen(ctx)` beim Betreten der Schule, 74 Scheiben, darf mehrfach laufen; `bereit()`.
- `bild(b, name, x, y, z, ry, w, h, o)`: Mitte auf der Wandfläche, `ry` = Blickrichtung (0 = +z/Süden, Pi/2 = +x/Osten). `h` weglassen = Seitenverhältnis. `o`: `rahmen` Farbe, `rb` Breite (.025), `tief` (.02), `rk` Rahmenstoff (`lack`), `ab` Abstand (.012), `kipp`, `hell` Eckenfarbe, `rund`, `k` anderer Stoff mit derselben Textur, `hier: [x, z]`.
- `raumschild(b, R, x, y, z, ry, o)` 40 × 10 cm · `liegend(b, name, x, y, z, ry, w, h)` für Teppich, Teller, Blatt, Schachbrett · `kacheln(b, 'raute'|'mosaik_1'|'mosaik_2', x, y, z, ry, w, h)` · `uv(name)`, `seite(name)`, `namen('kunst_')`.
- Fluchtpläne (`flucht_0..5`, 5 = Türme) setzen den roten Punkt „Sie sind hier“ selbst an den Ort des Schilds. Runde Bilder (`uhr` ohne Zeiger, `zahl_*`, `speise_*`, `teppich_2`, `poster_farbkreis`, `poster_sternkarte`) werden als Scheibe gebaut. `zahl_0..5` = erste Ziffer der Raumnummern.
- Namen: `tafel_` mathe deutsch geschichte geografie englisch bio chemie physik musik vertretung abi galgen (2:1), `whiteboard` · `kunst_*` (25) · `karte_` welt europa deutschland wittenberg · `poster_` periodensystem formeln skelett muskeln optik vokabeln instrumente zeitstrahl hundertwasser farbkreis sternkarte · `portraet_` luther melanchthon katharina · `buehnenbild` `aquarium` · `hausordnung` `stundenplan` `vertretungsplan` `speiseplan` `erste_hilfe` · `ag_` schach imker flunky theater garten astro chor · `fundsachen` `zettel_` nachhilfe katze party · `plakat_` band theater · `zeitung_1..3` · `monitor_` code tabelle pong update anmeldung · `tastatur` · `buecher_1..2` `ordner` · `glas_1..4` · `teppich_1..2` · `speise_` nudeln suppe fisch eierkuchen auflauf pudding · `blatt_` klausur heft karo · `schachbrett` · `wegweiser_0..5` · `notausgang` `notausgang_l` `notausgang_r` `sammelplatz` `feuerloescher` `strom` · `wc_` m j lehrer haende papier · Hinweise: `raucher willkommen baummieter nicht_giessen nicht_rennen rechts_gehen kopierer sekretariat schulleitung lehrerzimmer essen_verboten schutzbrille ruhe server kein_aufzug tafeldienst aufs_dach schuhe handy garderobe aula mensa`.
