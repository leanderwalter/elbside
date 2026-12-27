# Hundertwasserschule von innen: Schnittstelle

Alles im örtlichen System von `hundertwasserschule.js` (x Osten, z Süden, y Welthöhe). **Maße nur aus `plan.js`.** Texte deutsch, du, trocken-witzig, echte Umlaute, keine echten Marken, keine Namen echter Personen aus der Schule. Tasten nie in Texte schreiben.

## Dateien
| Datei | Inhalt | wer |
|---|---|---|
| `plan.js` | Etagen, Räume, Flure, Treppen, Türen, Bäume (nur Daten) | fest |
| `haus.js` | Rohbau: Decken, Wände, Innenschale mit Fensterlöchern, Treppen, Flurwände mit Etagenfarben, Kollision, `ctx.innen`-Räume | Rohbau |
| `tueren.js` | alle Türen: schwingen von selbst auf, bevor man da ist; Kollider nur bei geschlossener Tür | Rohbau |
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
Farben kommen gedeckt aus `F_`, `BUNT`, `GESTELL` (`moebel-form.js`): `'rot'` ist das dunkelrote Gestell, `'grau'` das graue. Bitte keine Bonbonfarben von außen hineingeben.
Gebraucht wird vom Raum-Bau: `b.t(k)` → `{ m, p, n, c, u, i }` (gewöhnliche Felder), `b.T.has(k)`, `b.kasten`, `b.kreis`, `b.bild`, `b.extra`.
Freiwillig: Stoff `schatten` (`b.def('schatten', moebel.schattenStoff(), { noShadow: true })`) legt weiche Flecken unter alle Möbel, ein Aufruf je Raum. `b.ersatz = { papier: 'lack' }` legt Stoffe zusammen, wenn sechs nicht reichen.

## Rohbau im Betrieb (`haus.js`, `haus-treppen.js`, `tueren.js`, `raeume.js`)
- **`ctx.schule`** = `{ plan, haus, tueren, raeume, plaetze, nah, drinnen, etage, raum, raumBei(X, y, Z), zelle(id) }`, sobald die Schule gebaut ist. `raumBei` nimmt **Welt**koordinaten und liefert den Eintrag aus `RAUM`, `FLUR`, ein Treppenhaus (`typ: 'treppe'`) oder `null` (draußen). `drinnen`, `etage` (−1 draußen, sonst 0..6), `raum` gelten für die Figur; `nah` = höchstens 26 m weg. Ereignis `bus.on('schule:drin', ({ etage, raum }) => …)` bei jedem Raumwechsel, draußen `{ etage: -1, raum: null }`.
- **Raummodule** `raum-*.js` findet `raeume.js` selbst (nachgeladen, wenn die Figur am Haus ist). `typ` darf auch `flur`, `verbinder` und `treppe` sein, dann kommt der ganze Flur (Kästen aus `FLUR`) bzw. das Treppenhaus als `R`. Gebaut wird höchstens 2 ms je Bild, das Nächste zuerst, alles innerhalb von 45 m (Etagen zählen dreifach). Zu sehen ist ein Raum nur, wenn Kamera oder Figur darin sind oder seine Tür nicht ganz zu ist; Körper, `tu()` und `update(dt, abstand)` gelten bis etwa 6 m. `weg()` beim Abschalten. Wirft ein Modul, bleibt nur dieser Raum leer (`console.warn`).
- **Tempo:** Steht die Kamera im Haus, fragt `gfx/sicht.js` nach `raeume.js: tore()` und zeichnet von der Stadt nur, was durch Fenster und offene Türen zu sehen ist (Öffnungen: `plan.js: torlinie`, gesammelt in `haus.js` und `haus-treppen.js`; ein neues Loch nach draußen muss dort hinein). Deckendes im Haus zeichnet zuerst (`stoffe.js: zuerst`). Fertige Netze gehen einzeln auf die Karte (`_waermen`). Gebaut wird im gemeinsamen Zeitbudget (`core/takt.js`): In Bauschritten oft `yield`, auf eigenen Leinwänden nach jedem Text, und `"Lucida Grande"` in die Schriftliste, sonst sucht der Browser fehlende Zeichen lange.
- `b` im Modul: `b.K` ist das Licht des Raums (Fenster, Leuchten), jede Ecke bekommt es von selbst, auch hineinkopierte. `b.bild(name, x, y, z, ry, w, h, o)` ruft `bild` aus `bilder.js`. `b.r()` ist je Raum fest gewürfelt.
- `H.platz(o)` gibt den gemerkten Platz zurück: `{ …o, X, Z, heading (Welt), frei: true }`; `ctx.schule.plaetze` sammelt alle.
- **`leben.js`** wird geladen, wenn es da ist: `export function* leben(ctx, b, schule)` (oder gewöhnliche Funktion) läuft einmal, sobald alle Räume im Umkreis stehen; Rückgabe `{ update(dt) }`.
- **`baum.js`**: `haus.js` ruft `yield* nische(b, B)` je Baumraum selbst auf. `baum(b, B)` ruft der Außenbau.
- **`bilder.js`**: `raeume.js` hängt `textur()` an den Stoff `tafel` und zeichnet mit `zeichnen(ctx)` als Erstes. Raumschilder neben den Türen: `ctx.schule.tueren.liste` hat je Tür `{ id, R, x, z, y, n (zeigt in den Flur), b, h }`; ein Modul für `flur` kann sie mit `raumschild` aufhängen.
- **Türen** gehen auf, wenn die Figur auf .85 m heran ist oder darauf zugeht (ab 1,7 m, im Rennen bis 3,6 m), vom Kommenden weg. Für andere Figuren: `ctx.schule.tueren.anstossen(X, y, Z, dauer)` (Welt), kurz vor der Tür aufrufen. `kol` ist nur gesetzt, solange die Tür ganz zu ist.
- **Treppen**: `haus.treppen` = `TREPPE` mit `zA` (Kante zum Flur), `zE` (Rückwand), `s`, `tn` (Tiefe Geschosspodest), `run`, `U` (Lauf nach oben, x0..x1) und `V` (Lauf nach unten). Halbpodest auf `Y[e] + 1.65`. Weg nach oben: Flur, `U`, Podest, `V`, Flur. ST1 endet im Dach des Westturms (34,63), NT2 in der Turmstube, von dort `WENDEL` in die Sternwarte.
- Gegenüber der ersten Fassung von `plan.js`: Türen von S5A, S6A und N5F sitzen jetzt am Vorplatz (z 25,1 bzw. −25,2), dazu die Dachtüren `nt3_dach` und `west_dach` und die Vorplätze `FS5`, `FS6`, `FN5`.
- Die Fassade merkt sich `lauschen(b)` beim Bauen. Wer Fenster ändert, muss sonst nichts tun: Innenwand, Laibung, Fensterbank, Heizkörper und `R.fenster` folgen. Eine Türöffnung wählt man mit `tuer: '<id>'` am Fenster selbst.

## Gebäudeplan (`src/ui/schulplan.js`)
Liest `RAUM`, `FLUR`, `TREPPE`, `AUSSENTUER`, `DACHTUER`, `BAUM`. Neuer Raum oder andere Tür in `plan.js` erscheint von selbst auf kleiner und großer Karte; ein neuer `typ` bekommt seine Tönung in `ART`. Angetippte Räume betritt man 1,05 m hinter der ersten Tür (`stelle(R)`): dort nichts hinstellen.
## Hof und Park: was steht und wächst (`hof-park*.js`)
- `hof-park-plan.js` ist die einzige Quelle für Lagen (Zaun, Tor, Brunnen, Bänke, Laternen, Gehölze, Autos). `FREI` hält Auftragswege, Minispiele und Türen frei: neue Startplätze dort eintragen, dann wächst nichts darauf. Höhen kommen immer aus `world.height`.
- `hofpark(b)` liefert `{ *fertig(g), update(dt) }`. Hecken, Brunnen und krumme Treppe liegen in den Netzen des Hauses, Möbel in `hof:sued/nord` (Stoff der Stadtmöbel, sinken in der Ferne ein), Bäume pflanzt `vegetation.plant`, Autos hängen an den festen Plätzen von `parking`.
- Neues Möbel: Vorlage mit `Kit` bauen, `setz(vorlage, x, z, r, sichtweite)`, Kollider mit `b.kasten`/`b.kreis`. Im Winter blenden Blüten, Laub und Wasser über `material.visible` aus.

## Last
Zeichenaufrufe: außen 0 dazu, innen höchstens +60. Je Raum höchstens 8 000 Dreiecke (Klasse eher 4 000) und 6 Stoffe. Kein neues Licht (`PointLight`, `SpotLight`), Helligkeit steckt in Eckenfarben und `lampe`. Kein `ctx.nurRaum`.

## Bildtafel (`bilder.js`, gezeichnet in `bilder-tafeln/kunst/karten/poster/aushang/schilder.js`)
Ein Atlas 2048 × 2048, 270 Bilder, zu 95 % voll. Plätze stehen sofort fest: Räume dürfen bauen, bevor gezeichnet ist (bis dahin hellgrau).
- `textur()` → sofort benutzbare Textur für den Stoff `tafel` (`map: textur()`, `vertexColors`, undurchsichtig, kein alphaTest nötig). `yield* zeichnen(ctx)` beim Betreten der Schule, 74 Scheiben, darf mehrfach laufen; `bereit()`.
- `bild(b, name, x, y, z, ry, w, h, o)`: Mitte auf der Wandfläche, `ry` = Blickrichtung (0 = +z/Süden, Pi/2 = +x/Osten). `h` weglassen = Seitenverhältnis. `o`: `rahmen` Farbe, `rb` Breite (.025), `tief` (.02), `rk` Rahmenstoff (`lack`), `ab` Abstand (.012), `kipp`, `hell` Eckenfarbe, `rund`, `k` anderer Stoff mit derselben Textur, `hier: [x, z]`.
- `raumschild(b, R, x, y, z, ry, o)` 40 × 10 cm · `liegend(b, name, x, y, z, ry, w, h)` für Teppich, Teller, Blatt, Schachbrett · `kacheln(b, 'raute'|'mosaik_1'|'mosaik_2', x, y, z, ry, w, h)` · `uv(name)`, `seite(name)`, `namen('kunst_')`.
- Fluchtpläne (`flucht_0..5`, 5 = Türme) setzen den roten Punkt „Sie sind hier“ selbst an den Ort des Schilds. Runde Bilder (`uhr` ohne Zeiger, `zahl_*`, `speise_*`, `teppich_2`, `poster_farbkreis`, `poster_sternkarte`) werden als Scheibe gebaut. `zahl_0..5` = erste Ziffer der Raumnummern.
- Namen: `tafel_` mathe deutsch geschichte geografie englisch bio chemie physik musik vertretung abi galgen (2:1), fürs Whiteboard `whiteboard` `wb_mathe` `wb_vokabeln` · `kunst_*` (25) · `karte_` welt europa deutschland wittenberg · `poster_` periodensystem formeln skelett muskeln optik vokabeln instrumente zeitstrahl hundertwasser farbkreis sternkarte · `portraet_` luther melanchthon katharina · `buehnenbild` `aquarium` · `hausordnung` `stundenplan` `vertretungsplan` `speiseplan` `erste_hilfe` · `ag_` schach imker flunky theater garten astro chor · `fundsachen` `zettel_` nachhilfe katze party · `plakat_` band theater · `zeitung_1..3` · `monitor_` code tabelle pong update anmeldung · `tastatur` · `buecher_1..2` `ordner` · `glas_1..4` · `teppich_1..2` · `speise_` nudeln suppe fisch eierkuchen auflauf pudding · `blatt_` klausur heft karo · `schachbrett` · `wegweiser_0..5` · `notausgang` `notausgang_l` `notausgang_r` `sammelplatz` `feuerloescher` `strom` · `wc_` m j lehrer haende papier · Hinweise: `raucher willkommen baummieter nicht_giessen nicht_rennen rechts_gehen kopierer sekretariat schulleitung lehrerzimmer essen_verboten schutzbrille ruhe server kein_aufzug tafeldienst aufs_dach schuhe handy garderobe aula mensa`.

## Grube, Geschosse, Kamera (gebaut, `grube.js`, `world.js`, `terrain-grube.js`, `innen.js`, `camera.js`)
**Was der Rohbau dafür tun muss, sonst nichts:**
1. Die Grube ist schon ausgehoben: `hundertwasserschule.js` ruft `grabe(b)`. Umriss = H der Schule, Sohle 11,26, Oberkante 14,58. Darunter gibt es im Haus kein Gelände, kein Gras, keinen Schnee, keine Wege, weder im Bild noch bei `ground()`, `raycast()` und der Kamera. `height()` bleibt, wie es ist: **im Haus nie `height()` als Boden nehmen**, sondern `R.y`, `world.ground(x, z, y + .5, .5).y` oder `world.boden(x, z, y)`. Kellerboden (11,30) und Außenwände unter Gelände baut der Rohbau als Körper und Flächen, von außen sieht man sonst durch die Fenster des Untergeschosses ins Leere.
2. Je Trakt und Etage eine Innenform: `ctx.innen.add({ pts, y0: E.y - .3, y1: E.y + LICHT, etage: 0..5, name: 'Hundertwasserschule', ort: E.name, hall: .35, dumpf: .8, hell: 1.1 })`. `etage` muss dabei sein (oder die Form liegt über einer Grube): daran erkennt die Kamera das mehrstöckige Haus. `ort` steht unten neben der kleinen Karte. **Derselbe Trakt hat auf jeder Etage dieselben `pts`**, dann werden die Etagen für den Schneeschatten zu einem Kasten zusammengefasst. Treppenhäuser, Kuppel und Sternwarte bis unter ihr Dach angeben, das Flachdach nicht.
3. Decken und Podeste als begehbare Körper mit richtiger Unterkante (`y0`). Danach richtet sich die Kamera (`player/drinnen.js`): .2 unter jeder Platte, .3 über jedem Boden. Treppenläufe in 4 bis 6 Stücke teilen, jedes mit eigenem `y0` und gemeinsamem `top(x, z)`; ein einziger Keil mit `y0` ganz unten sperrt den Raum unter der Treppe. Geländer und Pfosten `thin: true`, dann stören sie den Arm nicht. Außenwände auch auf Höhe der Decke durchgehen lassen.
4. Kein `ctx.nurRaum`, keine eigene Kamera.
5. Kamera und Gehen im Haus (`player/drinnen.js`, nur solange `innen.stock` etwas liefert): Der Blick dreht sich genau um die Figur, schwenkt nach .35 s ohne Maus hinter die Laufrichtung und rastet in `typ` `flur`, `verbinder`, `treppe` auf die Hausachse ein. Den Arm halten nur `kind: 'wand'` und `'tuer'` und Körper auf, die über 2,15 m reichen; Möbel ab 1,35 m überfliegt er, niedrigere zählen nicht. Türmitte und Sturz kommen aus `tueren.liste` (`x, z, n, r, b, h`). Halbmesser der Figur drinnen .24 statt .3, Tempo ohne Rennen 3,4 m/s.

**Neu in `ctx.world`** (allgemein, nicht nur für die Schule):
- `grube({ pts, y0, y1, vor: [{ x, z, h }], name }) -> entfernen()`; `inGrube(x, z, y?) -> Grube|null` (ohne y zählt nur der Umriss); `boden(x, z, y)`; `decke(x, z, y) -> Unterkante darüber|Infinity`
- `vorTuer(x, z, von?) -> { x, z, h }|null`: freie Stelle draußen vor der nächsten Tür. `schwelle(x0, z0, x1, z1)`: Schritt von draußen ins Haus. Ereignis `world:grube { g, weg? }`.

**`ctx.innen.stock(x, y, z)`** -> Innenform des mehrstöckigen Hauses oder null (y etwa 1 m über den Füßen). Damit fragt man „ist jemand in der Schule?“.

**Was schon darauf hört:** Teleport und Karte ohne Höhe landen vor der Tür (mit Höhe auf der Etage: `player.teleport(x, z, h, y)`). Spielstand merkt sich den Platz vor der Tür. Auswegsuche (`hof.js`) ruht. Schneebälle, Klassentreffen und die Tafel draußen gehen drinnen nicht. Ziele außerhalb des Hauses werden drinnen nicht angezeigt. Passanten und Bolle gehen nicht hinein: Er wartet vor der Tür und gibt nach etwa 15 s auf, eine Fahndung wird zur Suche und läuft ab. **Figuren aus `leben.js`** drinnen aufstellen (`y` angeben), dann laufen sie auch drinnen; von draußen kommt keine Figur durch die Tür.

## Hofboden (`hof-plan.js`, `hof-boden-form.js`, `hof-boden.js`, `world/terrain-hof.js`)

- **Plan:** Alle Lagen stehen örtlich in `hof-plan.js` (`FLAECHEN`, `BAENDER`, `INSELN`, `BORDE`, `KUPPEN`, `MULDEN`, `RUHE`, `FELDER`, `FLICKEN`, `DECKEL`). Was dort später steht, liegt oben; was nirgends steht, ist Rasen. `stoffBei(x, z)` sagt, worauf man steht.
- **Form:** `world.fein` hat im Ausschnitt `RAHMEN` alle 1 m eine Höhe und alle 50 cm eine Bodenklasse. `world.height`, `ground`, `classAt` lesen es, also immer mit `b.h(x, z)` stellen und nie feste Höhen nehmen. Neue Tür, Treppe oder Spielfläche: Stelle in `RUHE` eintragen, dann bleibt es dort eben.
- **Bild:** vier Netze mit dem Geländestoff in der Fassung `HOF`, dazu drei gemalte Masken (10 cm, niedrig 14 cm). `terrain.hofAn` tauscht sie erst gegen die 4-m-Felder, wenn ihr Programm fertig ist, und nimmt ab 70 m Abstand die groben Dreiecke. Bordsteine und Deckel liegen in den Netzen des Hauses. Kosten: höchstens vier Aufrufe und rund 30 000 Dreiecke.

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

## Flure, Treppen, WC
- `raum-flur.js` (flur, verbinder, treppe, galerie): `stelle()` setzt Stücke aus `DING` in die freien Wandstrecken (`frei()`/`sperre()`), nie vor Türen und Durchgänge. Neues Wandstück = Eintrag in `DING` mit Breite `w` und Ausladung `tief`.
- `flur-bilder.js`: eigene Bildtafel der Flure (Stoff `flurtafel`): Wegweiser aus `plan.js`, Etagen- und Treppenschilder, Schriftzüge über Durchgängen, Schülerarbeiten in Schwarz-Weiß, Schautafel. `b.def('flurtafel', yield* flurtafel(), { uv: true })`, dann `haenge(b, name, x, y, z, ry, w, o)`.
- `flur-teile.js`: Lichtschalter, Steckdosen, Rauchmelder, Kabelkanal, Bilderleiste.
- `haus.js: _durchgaenge()` baut Pfeilerpaare mit Unterzug und offen stehende Brandschutztüren; `haus.stellen` nennt ihre Plätze, `raum-flur.js` lässt sie frei.
- Sockel: gerade Kante auf 1,34 m im Shader (`stoffe.js`), samt Streifen, schwarzer Leiste, Kontaktschatten und Abrieb. `b.sock = { z: Etage + 1, y }`, im Treppenhaus `f(p)` statt `y`: dann läuft die Kante gerade die Treppe mit.
- `raum-wc.js`: vier Toiletten (weiße Fliesen, graue Kabinen), Kritzeleien als eigenes kleines Bild.

## Säle, Ämter, Bibliothek, Türme
- `saal-wand.js`: `wandkleid(b, R, { h, c, c2, k: 'fliese', sockel: false, kanal, haus })` streicht oder fliest den Sockel mit gerader Kante und setzt Lichtschalter, Steckdosen, Rauchmelder; Räume mit schrägen Ecken brauchen `haus: H.haus`. `pfeiler()` baut eckige Pfeiler mit Körper.
- `saalzeug.js` (Aula, Fundus, Mensa, Küche) und `amt-hilfe.js` (Ämter, Bibliothek, Türme) legen Stoffe zusammen, damit ein Raum mit sechs auskommt.
- Stil: helle Platten auf grauem oder dunkelrotem Stahl, Buche `#b99a72`, schwarze Rahmen, graue Töpfe; Farbe nur in wenigen Schülerarbeiten. Bühne der Aula in der Mitte frei lassen (`leben-rollen.js`). Hauptwege mindestens 1,1 m.
- Fassadenöffnungen für Flure stehen in `GANG` (haus.js). Stoßen dort zwei Fassadenstücke aneinander, braucht jedes seinen eigenen Eintrag, sonst bleibt die Wand zu.
## Fachräume, Werkstätten, Keller
- `fach-teile.js` (Klasse `Zimmer`, Maße ab Tafelwand) für Natur, Technik, Musik; `werk-hilfe.js` (Klasse `Raum`, Hausmaße) für Kunst, Werkstätten, Keller. Gedeckte Farben: `BUNT` (Hefte, Dosen, Kisten) und `GLASUR` (Töpfe) von dort nehmen, nicht aus `moebel-form.js`.
- `fach-wand.js`: `Z.kleid({ kanal })` baut den matten Sockel in der Etagenfarbe mit gerader Kante, dazu Lichtschalter, Steckdosen, Rauchmelder, Schleifspuren und auf Wunsch einen Kabelkanal; `Z.beton()` Schaltafeln mit Fugen (Fahrradkeller, Heizung). Fenster, Türen und `R.umriss` spart es selbst aus. Einmal je Raum aufrufen, kostet höchstens einen Zeichenaufruf (Stoff `wand`).
- Bilder an der Wand: schwarzer Rahmen `#1b1c1e`.
- Wege: hinter jeder Tür 1,1 m frei, Hauptweg ab Tür 1,1 m, zwischen Sitzreihen 0,8 m. In Klassen hält `Lage.weg` (`raum-klasse-lage.js`) die Türgasse frei von Tischen; das Papierkorb-Trio liegt flach an der Wand (Kasten, kein Kreis mehr).
- Farben: Möbel, Hefte, Dosen, Kissen gedeckt halten (Buntheit höchstens etwa .3, Holz .34). Kräftig bleiben nur Feuerlöscher, Notausgang, Erste Hilfe, Not-Aus, Verkehrszeichen. Bilder dämpft `MATT` in `bilder.js` beim Zeichnen des Atlas.
## Leben im Haus (`leben.js`, `leben-*.js`)
`ctx.schule.leben` läuft nur drinnen, ab 26 m Abstand und während Missionen, Minispielen und Filmen ist alles abgebaut. Der Betrieb hängt nur an `ctx.sky.hour`, der Plan steht in `leben-plan.js` (Unterricht mit Pausen 8 bis 14, AGs bis 17, Hausmeister und Reinigung bis 22; ab Heiligabend Ferien in der Winteredition).
- **Was Räume liefern müssen:** `H.platz` mit `seat` für jeden Stuhl (`schueler`, `sitz`), dazu `lehrer` ohne `seat` vor der Tafel. Klassen füllen nur `schueler`. `p.frei` und `p.wer` gehören dem Leben, „Hinsetzen“ kommt für jeden freien Platz von selbst: kein eigenes `b.tu` dafür.
- Leute laufen auf einem Raster von 32 cm mit 17 cm Halbmesser um die Körper herum zur ersten Tür des Raums. Ist ein Stuhl so nicht zu erreichen, bleibt man dort sitzen.
- Auf Fluren stehen Grüppchen an der Hoffensterseite (im Mittelbau Osten), gelaufen wird in der anderen Hälfte: dort 90 cm frei lassen.
- Ereignisse: `schule:gong {art}`, `schule:rechner {n, von}`, `schule:baum {id}`, `schule:gerutscht {id}`, `schule:mathe {gut}`. Spielstand `schule` = `{ rechner: { raum: 1 } }`; Fundorte in `leben-dinge.js` (`ORTE`), die genaue Stelle sucht sich der Rechner im fertigen Raum selbst.
- `leben-kleider.js`: Kleidung nur für das Haus, gedeckte Farben (`FARBEN` = Farbtafel der Schar, `schueler(k)` = acht Fassungen, `lehrkraft`, `ROLLE`). Farben wirken im Spiel kräftiger als im Code, deshalb fast grau halten.
- `leben-platz.js`: Leute haben **keine Körper**, sie treten der Figur aus dem Weg (`ox`, `oz` = Abstand vom eigenen Platz, Abstand 60 cm, im Engen 48) und können sie deshalb nie einsperren; in Türen wartet man, geht es im Flur nicht vorbei, kehren sie um. Wer näher als 1,3 m vor der Kamera oder zwischen ihr und der Figur steht, verblasst (`crowd`-Option `blende`, `set(i, { sicht })`), Lehrkräfte und Hausmeister werden kurz ausgeblendet. Ort einer Person ist immer `x + ox`, `z + oz`.
- Prüfen: `ctx.schule.leben.zwang = true | false` erzwingt Ferien oder Schulzeit, `ctx.schule.leben.schar.stand` zählt die Leute.
## Big-Band-Probenraum (N5F, `typ: 'bigband'`)
Unter der blauen Tulpe auf dem Nordostturm, über NT3 und den Vorplatz FN5. Decke mit Achteck und Tulpenfuß gehören dem Rohbau (`haus-tulpe.js`), die Einrichtung samt zwölf Jugendlichen und Frau Quint steht in `raum-bigband.js`.
- **Ablauf** in `bigband.js`: `ctx.schule.band` = `{ an, art, s (Schlag), pegel, titel, … }`. Probe von 9 bis 20 Uhr, dazwischen Pausen mit Sprüchen; danach liegen nur die Instrumente da, und es ist still. Während Missionen, Minispielen und Filmen schweigt die Band, ab 85 m ist alles freigegeben. `dumpf()` regelt Lautstärke und Tiefpass nach Ort (Raum, Vorplatz, Treppe, Haus, draußen).
- **Stücke** in `bigband-noten.js` („Linoleum in B“ im Sommer, „Streusalz“ im Winter), `bigband-worker.js` rechnet daraus mit `bigband-klang.js` drei Spuren (Holz, Blech, Rhythmus). Das dauert je nach Rechner 10 Sekunden bis über eine Minute, so lange ist Pause. Die Uhr der Bewegung ist die des Tons, ohne Ton läuft sie stumm weiter.
- **Haltung** in `bigband-leute.js`, Netze und Griffpunkte in `bigband-instrumente.js`. Ein neues Instrument braucht `l`, `r` (Griffe), `spiel`, `ruhe`, `ab` und `nacht`.
- **Last:** Mit Leuten rund 62 000 Dreiecke und 39 Netze, das ist die Ausnahme von der Grenze oben. Zu sehen nur, wenn der Raum zu sehen ist.
