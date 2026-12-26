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
