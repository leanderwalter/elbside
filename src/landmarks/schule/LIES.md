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

## Baummieter und Außenbau (`baum-form.js`, `baum.js`, `hundertwasserschule.js`)
`baum-form.js` rechnet nur (kein three.js), das dürfen auch Mission und Weihnachtsschmuck fragen. `baum.js` baut und reicht alles weiter.
```js
import { baum, nische, oeffnung, rutsche, krone, stammpunkt, sohle, mieter, FORM } from './baum.js';
yield* nische(b, B)      // innen, aus raeume.js für jeden Raum mit R.baum (B = R.baum), b = InnenBau dieses Raums. Stoffe: wand, holz, metall, glas; 196 Dreiecke; Kollider R.y - .05 .. R.y + 2.1
yield* baum(b, B)        // außen, ruft garten() auf: ganzer Baum samt Stamm im Trog, Lavaerde, Rahmen, Gitter
rutsche(B, boden)        // [[x, y, z]…] örtlich: Trog -> Stamm -> Ast (.sitz = Stelle des Sitzplatzes) -> Boden (sonst 12,5 / 12,6). Für fahrt() mit b.w() nach Welt umrechnen, boden am besten b.h(x, z)
krone(B)                 // { x, y, z, r, h, q } Mitte, Halbmesser entlang der Wand, halbe Höhe, Halbmesser nach außen
stammpunkt(B, t)         // [x, y, z], t 0..1 vom Trog zur Spitze
sohle(B, seite = 1)      // [x, y, z] Standplatz auf der Sohlbank neben dem Stamm (dort steht Martin in der Mission)
mieter('S3')             // Eintrag aus BAUM
```
- **Nische:** 1,15 m tief (`NISCHE`), so breit wie das Fenster + 48 cm, reicht der Platz bis zur Trennwand nicht für ein Stück Wand, geht sie ganz bis dorthin. Davor Brüstung (Oberkante B.y - .12) mit Bord 26 cm tief, darüber drei Felder Glas. Der Flügel auf der dem Stamm abgewandten Seite steht offen und ragt rund 60 cm ins Zimmer, durch ihn hängen Zweige bis 80 cm herein. Möbel und Bilder deshalb erst ab 2,1 m hinter der Fassade. Decke, Boden und Seiten des Raums baut weiter der Rohbau.
- Trog, Stamm und Laub stehen nur einmal, im Außenbau: Wer die Fassade ausblendet, blendet die Bäume mit aus. Die hintere Scheibe zeigt nur nach außen und ist vom Zimmer aus unsichtbar.
- **Merker in den Fensterlisten:** `tuer: id` (Tür aus plan.js, Stelle und Maß), `baum: id` (offenes Baumfenster), `blind: 1` (Ziegelfeld, keine Öffnung), `leer: 1` (wirklich offen). Fast alle `tuer` sind im Außenbau noch zugemalt (`voll`), `hof_so` ist offen.
- **Loggia (S6A):** Öffnungen Süd, West, Nord wirklich offen (`pfad`, `leer`). Außen stehen Boden 31,06, Decke 34,02, Turmwand x -21,1 und die Geländer samt Kollision; der Innenausbau legt sich davor (31,1 / unter 34,0).
- **Hofeingang (`vorbau`):** Podest 14,6 von x 2,33 bis 5,75, drei Bögen, Stufen (z 18,85) und Rampe (z 21,75 bis 23,05), Dachgarten 17,8. Kollision ist drin. Vor x 2,33 nichts weiter bauen.
- **Blattkarten:** Stoff `baumlaub`, Tafel 3 × 2 Felder, `blattKarte(b, { p, a, s, n, l, w }, feld, farbe)`: 0 Linde, 1 Rotdorn, 2 Feldahorn, 3 Birke, 4 Ährengras, 5 Drahtgitter. Im Winter tauscht das Ereignis `edition` die Tafel gegen verschneites Reisig.
