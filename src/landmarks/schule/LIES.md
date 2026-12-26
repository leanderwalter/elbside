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

## Last
Zeichenaufrufe: außen 0 dazu, innen höchstens +60. Je Raum höchstens 8 000 Dreiecke (Klasse eher 4 000) und 6 Stoffe. Kein neues Licht (`PointLight`, `SpotLight`), Helligkeit steckt in Eckenfarben und `lampe`. Kein `ctx.nurRaum`.

## Grube, Geschosse, Kamera (gebaut, `grube.js`, `world.js`, `terrain-grube.js`, `innen.js`, `camera.js`)
**Was der Rohbau dafür tun muss, sonst nichts:**
1. Die Grube ist schon ausgehoben: `hundertwasserschule.js` ruft `grabe(b)`. Umriss = H der Schule, Sohle 11,26, Oberkante 14,58. Darunter gibt es im Haus kein Gelände, kein Gras, keinen Schnee, keine Wege, weder im Bild noch bei `ground()`, `raycast()` und der Kamera. `height()` bleibt, wie es ist: **im Haus nie `height()` als Boden nehmen**, sondern `R.y`, `world.ground(x, z, y + .5, .5).y` oder `world.boden(x, z, y)`. Kellerboden (11,30) und Außenwände unter Gelände baut der Rohbau als Körper und Flächen, von außen sieht man sonst durch die Fenster des Untergeschosses ins Leere.
2. Je Trakt und Etage eine Innenform: `ctx.innen.add({ pts, y0: E.y - .3, y1: E.y + LICHT, etage: 0..5, name: 'Hundertwasserschule', ort: E.name, hall: .35, dumpf: .8, hell: 1.1 })`. `etage` muss dabei sein (oder die Form liegt über einer Grube): daran erkennt die Kamera das mehrstöckige Haus. `ort` steht unten neben der kleinen Karte. **Derselbe Trakt hat auf jeder Etage dieselben `pts`**, dann werden die Etagen für den Schneeschatten zu einem Kasten zusammengefasst. Treppenhäuser, Kuppel und Sternwarte bis unter ihr Dach angeben, das Flachdach nicht.
3. Decken und Podeste als begehbare Körper mit richtiger Unterkante (`y0`). Danach richtet sich die Kamera: .3 unter jeder Platte, .25 über jedem Boden. Treppenläufe in 4 bis 6 Stücke teilen, jedes mit eigenem `y0` und gemeinsamem `top(x, z)`; ein einziger Keil mit `y0` ganz unten sperrt den Raum unter der Treppe. Geländer und Pfosten `thin: true`, dann stören sie den Arm nicht. Außenwände auch auf Höhe der Decke durchgehen lassen.
4. Kein `ctx.nurRaum`, keine eigene Kamera.

**Neu in `ctx.world`** (allgemein, nicht nur für die Schule):
- `grube({ pts, y0, y1, vor: [{ x, z, h }], name }) -> entfernen()`; `inGrube(x, z, y?) -> Grube|null` (ohne y zählt nur der Umriss); `boden(x, z, y)`; `decke(x, z, y) -> Unterkante darüber|Infinity`
- `vorTuer(x, z, von?) -> { x, z, h }|null`: freie Stelle draußen vor der nächsten Tür. `schwelle(x0, z0, x1, z1)`: Schritt von draußen ins Haus. Ereignis `world:grube { g, weg? }`.

**`ctx.innen.stock(x, y, z)`** -> Innenform des mehrstöckigen Hauses oder null (y etwa 1 m über den Füßen). Damit fragt man „ist jemand in der Schule?“.

**Was schon darauf hört:** Teleport und Karte ohne Höhe landen vor der Tür (mit Höhe auf der Etage: `player.teleport(x, z, h, y)`). Spielstand merkt sich den Platz vor der Tür. Auswegsuche (`hof.js`) ruht. Schneebälle, Klassentreffen und die Tafel draußen gehen drinnen nicht. Ziele außerhalb des Hauses werden drinnen nicht angezeigt. Passanten und Bolle gehen nicht hinein: Er wartet vor der Tür und gibt nach etwa 15 s auf, eine Fahndung wird zur Suche und läuft ab. **Figuren aus `leben.js`** drinnen aufstellen (`y` angeben), dann laufen sie auch drinnen; von draußen kommt keine Figur durch die Tür.
