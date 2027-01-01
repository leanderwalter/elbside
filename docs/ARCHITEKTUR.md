# Elbside: Bauplan und Schnittstellen

Offene Spielwelt im heutigen Wittenberg, im Browser. Vorbild in der Idee ist ruhrside.com (Mülheim). **Kein Code, kein Text, kein Bild und kein Modell von dort**, alles ist eigene Arbeit. Alles, was der Spieler liest oder hört, ist **deutsch** (du, locker, kurz, trocken-witzig, echte Umlaute). Texte als `{ de: '…' }`, `en` ist freiwillig.

**Wichtigstes Merkmal: mit der Schwalbe durch die ganze Stadt fahren.** Siehe `docs/SCHWALBE.md`. Im Zweifel hat das Vorrang vor allem anderen.

Ziel: Man startet, steht nach Sekunden in einer schönen, lebendigen, erkennbaren Stadt, und alle zwei Minuten passiert etwas, das Spaß macht. Ruhiges, warmes, leicht stilisiertes Bild (matte Farben, weiches Licht), kein Comic, kein Fotorealismus.

## Technik

- three.js r188, `WebGLRenderer`, Vite, reines JavaScript (ES-Module), JSDoc. Keine neuen Abhängigkeiten. Rapier nur in Minispielen über `g.rapier()`.
- Einheiten: Meter, Sekunden, Bogenmaß. `x` Ost, `z` Süd, `y` hoch.
- **Blickrichtung (`heading`)**: 0 = Norden (-z), positiv = gegen den Uhrzeigersinn (Westen = +π/2). Modelle schauen nach **-z**, dann gilt `object3d.rotation.y = heading`; vorwärts = `(-sin h, -cos h)`.
- Keine fremden Bilder, Töne, Modelle. Alles prozedural (Canvas-Texturen, Geometrie im Code, WebAudio-Synthese).
- Leistung (M1, 1280×720, mittel): 60 Bilder/s, in der Altstadt höchstens 280 Zeichenaufrufe und 1,1 Mio. Dreiecke, sonst ~400 und 1,5 Mio. Wiederholtes als `InstancedMesh`/`BatchedMesh` oder zusammengefasste Geometrie. Nichts pro Bild neu anlegen (Vektoren wiederverwenden). Weites ausblenden.
- Jedes System muss mit fehlenden anderen Systemen leben (`src/core/defaults.js` liefert Notfall-Fassungen).

## Regeln für die Zusammenarbeit

- Schreib **nur in die Dateien, die dir gehören**. Brauchst du etwas in fremden Dateien, nimm die Schnittstelle unten; fehlt etwas, schreib es in deinen Abschlussbericht.
- `src/main.js`, `src/systems.js`, `src/core/*`, `src/world/world.js`, `src/minigames/runner.js` gehören der Leitung. Echte Fehler darin darfst du minimal beheben (eine Stelle, im Bericht nennen).
- Kein `git commit`, kein Server starten, kein `npm install`. Der Server läuft auf Port 5180 (ohne Hot Reload).
- Testen mit `node tools/shot.mjs` (Optionen oben in der Datei). Höchstens zwei Browser laufen gleichzeitig, der Aufruf wartet in der Schlange, also sparsam und gezielt: `--only` lädt nur Kern + genannte Systeme, `--games id` nur ein Minispiel. Bilder nach `.shots/<dein-name>-*.png`, danach mit Read ansehen. Mindestens zwei Blickwinkel prüfen. Fehler in fremden Systemen ignorieren.
- Fertig heißt: läuft ohne Konsolenfehler, sieht im Bild gut aus, ist gespielt (per `--keys`/`--eval`), Ziele erreichbar.

## ctx (auch als `window.E` in der Konsole)

`THREE, renderer, scene, camera, canvas, uiRoot, bus, save, settings, input, t, query, time {now, dt, real, frame, scale}, paused, playing, quality (0|1|2), play(), pause(bool)` und jedes System unter seiner id.

System: `export default { id, init(ctx), update(dt, ctx) (nur wenn nicht pausiert), frame(real, ctx) (immer), late(dt, ctx) (nach allem; Kamera, Himmel) }`.

Start ohne Warten (alles freiwillig):

- `vorab(ctx)` im System läuft, sobald die Quelle da ist, lange vor `init`: Bilder holen, Worker starten. `await ctx.nach('world')` wartet auf den Aufbau eines anderen Systems. `init` darf das Ergebnis dann abholen.
- `startet = true` am System: Es baut noch etwas im Umkreis von 150 m um den Start. Das Ladebild bleibt, bis es wieder `false` ist, bis alles im Umkreis übersetzt und die kleine Karte gemalt ist (`tor()` in `main.js`). Geht es voran, wartet es bis zu 40 s, steht alles 8 s still, öffnet es ab 12 s. `E.timing.tor` zeigt, wer wie lange aufgehalten hat.
- `ctx.spaeter(fn)`: Arbeit, die niemand fürs erste Bild braucht (ab dem Ereignis `ready`). Kommt nach dem Start Stück für Stück, mit `?test` sofort. Ein Minispiel wartet hinter seiner Blende mit `await ctx.nachgeholt()`, bis alles da ist.
- `ctx.programme` (`gfx/programme.js`): Grafikprogramme werden nebenher übersetzt. Was in der Spielszene zum ersten Mal gezeichnet wird, fehlt für einige Bilder, statt das Bild anzuhalten. `await ctx.programme.fertig(ms)` hinter einer Blende wartet, bis alles Sichtbare fertig ist; `vorrat(objekt)` übersetzt auch noch Unsichtbares vorab. `ding(objekt)` hält Teile zusammen: Haus, Wahrzeichen, Fahrzeug erscheinen erst, wenn alle ihre Materialien fertig sind, bis dahin steht die Fern-Fassung da oder nichts. `?ohneprogramme` schaltet es zum Vergleich ab.

### world (Datei lesen: `src/world/world.js`)
`height(x,z)`, `ground(x,z,yHint,step) -> {y,kind,collider}` (inkl. Brücken, Dächer, begehbare Körper), `normal`, `surface(x,z)`, `waterLevel(x,z)|null`, `waterDepth`, `addCollider/removeCollider`, `collideCircle(x,z,r,y,h,step)`, `raycast(o,d,max)`, `near(x,z,r)`, `tileBuildings(tx,tz)`, `buildingAt`, `roads.nearest(x,z,max,filter)`, `roads.route(ax,az,bx,bz,'car'|'foot')`, `roads.at(edge,s)`, `roads.adj`, `roads.streetName(x,z)`, `rail`, `water`, `pois(kind)`, `nearestPoi`. Fertige Orte mit Koordinaten: `docs/recherche/orte.json`, Grundrisse der Wahrzeichen: `docs/recherche/wahrzeichen-grundrisse.json`.

### input
`down/pressed/released(a)`, `axis('x'|'y'|'throttle')`, `look {x,y}`, `wheel`, `label(a)` (Name der Taste, des Gamepadknopfs oder des Knopfs am Bildschirm, je nach Gerät; nie Tasten fest in Texte schreiben), `eat(a)`, Aktionen in `src/core/input.js` (`use` = F, `talk` = E, `jump` = Leertaste, `sprint`, `fire` = Maus links/X, `horn` = H, `camera` = C, `map` = M, `phone` = Tab, `pause` = Esc).

### player
`pos: Vector3, vel, heading, mode: 'foot'|'swim'|'vehicle'|'fall'|'chute'|'free', locked, vehicle, object3d, person`, `teleport(x,z,heading,y?)`, `lock(grund)/unlock(grund)`, `enter(vehicle)`, `exit(force?)`, `setVisible(bool)`, `launch(vx,vy,vz)`, `ragdoll(sek)`. Ereignisse: `player:teleport, player:enter, player:exit, player:land, player:splash`.

### cam
`yaw, pitch, mode ('third'|'first'|'far')`, `override(fn(camera, dt) | null)`, `shake(stärke 0..1)`, `setFov(f|null)`.

### people (`src/life/people.js`)
`make({ seed, outfit, color, height, hat, female, age }) -> { object3d, update(dt), play(anim, {once, speed}), setSpeed(m/s) (wählt stehen/gehen/laufen), lookAt(vec|null), hold(object3d|null, 'right'|'left'), say(text, sek) (Sprechblase), dispose() }`. `object3d` Ursprung an den Füßen, Blick nach -z, ~1,75 m. `make({…, fern: true})` beginnt mit dem groben Modell (halbe Bauzeit) und baut das feine erst, wenn die Kamera nah ist: für viele Figuren auf einmal.
Anims: `idle, walk, run, sit, drive, row, wave, cheer, clap, talk, point, throw, kick, hammer, carry, swim, fall, chute, dance, lean, fish, kneel, climb, bike, dead`.
Outfits: `alltag, tourist, regen, sport, arbeiter, warnweste, polizei, feuerwehr, koch, kellner, moench, luther, katharina, melanchthon, cranach, magd, bauer, stadtknecht, student, pilot, kapitaen, taucher, anzug, oma, opa, kind, schaffner, ruderer, musiker, braut`.
Der Aufrufer ruft `update(dt)` auf (Minispiele: `g.person()` räumt auf, `update` selbst rufen).

### vehicles (`src/vehicles/vehicles.js`)
`list, types, register(type, def), spawn(type, x, z, heading, {temp, driver, color, y}) -> Vehicle, remove(v), nearest(x,z,r)`.
Vehicle: `{ id, type, kind: 'car'|'truck'|'bus'|'bike'|'moto'|'boat'|'plane'|'heli'|'other', object3d, pos: Vector3, heading, pitch, roll, vel: Vector3, speed (m/s, Vorzeichen), driver: null|'player'|'npc', controls {throttle, steer, brake, handbrake, up, pitch, roll, yaw, horn, boost}, dims {l,w,h}, seat: Vector3, health, wheelsOnGround, update(dt), dispose() }`. `steer`: +1 = rechts.
Mitspielerfahrzeuge steuern: `v.driver = 'npc'` und `v.controls` setzen. Typen:
- `vehicles/cars.js` (über `register`): `kleinwagen, limousine, kombi, trabant, wartburg, transporter, sportwagen, pickup, taxi, polizei, feuerwehr, krankenwagen, muellwagen, lkw, bus, traktor, kehrmaschine, golfcart, seifenkiste`
- `vehicles/bikes.js`: `fahrrad, lastenrad, moped (= schwalbe, siehe `docs/SCHWALBE.md`), schwalbe, motorrad, escooter`
- `vehicles/boats.js`: `ruderboot, motorboot, kanu, tretboot, fahrgastschiff, floss, jetski`
- `vehicles/aircraft.js`: `sportflugzeug, doppeldecker, hubschrauber, ballon, gleiter`; dazu Fallschirm als Spielermodus `chute`
- `vehicles/rideables.js`: `pferd`, `draisine` (auf Gleisen)
Jede dieser Dateien exportiert `export default function register(ctx, vehicles)` und wird von `vehicles.js` geladen (fehlende Dateien überspringen, `import.meta.glob`). Fahrphysik: gemeinsame Basis in `vehicles/physics.js`.

### furniture (`src/world/furniture.js`)
`frei([{x, z, r}, …]) -> zurück()`: Korridor für eine Fahrt oder Szene freiräumen, Kreise dicht an dicht entlang des Wegs (Abstand höchstens r). Was darin steht, ist sofort unsichtbar und ohne Kollision, danach werden die Zellen in Zeitscheiben neu geplant (jede nur einmal, egal wie viele Kreise). Bachrinnen bleiben. `zurück()` stellt alles wieder hin, mehrere Aufrufe dürfen sich überlappen.
`clear(x, z, r) -> zurück()` dasselbe für einen Kreis; `nahe(x, z, r, fn(x, z, radius, y, höhe))` alles Lose ohne Kollision (Stühle, Tische, Kegel); `nearestSeat(x, z, r)`, `sit`, `knock(x, z, r, vx, vz)`, `lamps(x, z, r)`, `ready(x, z, r)`.
```js
const zurueck = ctx.furniture.frei(weg.map(([x, z]) => ({ x, z, r: 4 }))); // Szene spielen …
zurueck();
```
Räumt nur Stadtmöbel. Parkende Autos, Bäume und Wahrzeichen bleiben stehen.

### ui (`src/ui/ui.js`)
`toast(text, {icon})`, `banner(titel, unter, {big, ms})`, `subtitle(name, text, ms) -> Promise`, `dialog({name, text, options:[text], portrait}) -> Promise<index>`, `prompt(id, text|null, {key,label})`, `objective(text|null)`, `marker(id, {x,y,z,label,color,icon}|null)` (Welt, Minikarte, Karte), `hud(gruppe, [{label, value}]|null)`, `stat`, `fade(bool, ms) -> Promise`, `panel(element, {modal}) -> schliessen()`, `confirm({title, text, yes, no}) -> Promise<bool>`, `isOpen()` (modales Fenster offen).
Gestaltung: `src/ui/ui.css`, Farben/Schrift als CSS-Variablen dort. Klassen der Minispielkarten: `mg-card, mg-how, mg-medals, mg-best, mg-btns, mg-score, mg-pay`.

### map: `open(), close(), isOpen, setRoute(x, z, {label}), clearRoute()`
### audio (`src/audio/audio.js`)
`play(name, {pos: Vector3|{x,y,z}, vol, rate, loop}) -> {stop, setVolume, setRate, setPos}`, `engine(art) -> {setRpm(0..1), setLoad(0..1), setPos, setVolume, stop}`, `music(name|null)`, `register(name, (ac, out, opt) => {stop?})`, `setVolume(kanal, v)`.
Namen (weitere über `register` im eigenen Modul): `click, hover, count, go, success, fail, fanfare, coin, pickup, hit, thud, crash, splash, step, jump, land, whoosh, horn, bell, churchbell, hammer, press, cheer, crowd, applause, laugh, quack, bark, moo, birds, crickets, wind, rain, thunder, river, fire, spray, engine, rotor, propeller, train, trainhorn, siren, squeak, pop, zap, cut, saw, clank, chime, whistle, ball, bounce, net, glass, metal, wood, stone, door, card, dice, bite, sizzle, pour, bubble, rowing, sail`. Unbekannte Namen: leiser Klick, kein Fehler.
In der Winter-Edition (`src/audio/weihnacht*.js`, `audio.advent`): Schritte und Reifen klingen von selbst nach Schnee, Begleitmusik und Adventssender kommen dazu, auf dem Markt spielt immer nur eine Stelle (`advent.dran('orgel'|'chor'|'spieluhr'|'turm')` zieht sie vor, `advent.jetzt?.art` sagt, wer gerade spielt). Geräusche: `tassen, schneeball, schneedach, schellenband`, Schleifen `feuerkorb, schlittenglocken, karussell`. Noten und Quellen: `weihnacht-lieder.js`.
### sky: `hour (0..24), setHour(h), weather ('clear'|'cloudy'|'rain'|'fog'|'storm'|'snow'), setWeather(w), sunDir, night (0..1), wind {x,z}`
In der Winter-Edition: Schnee liegt immer (`snow` ab .92), `setWeather('rain'|'storm')` wird zu leichtem Schneefall, `flash()` tut nichts, `tagstunde(h)` rechnet eine Sommerstunde auf dieselbe Tageszeit im Dezember um (nutzt der Spieleleiter für `hour`).
### edition (`src/core/edition.js`)
`id: 'sommer' | 'weihnachten'`, `winter` (bool), `setze(id)` (gemerkt, ohne Neuladen), `leihe(id)`/`zurueck()` (vorübergehend). Ereignis `edition {id}`: Wer etwas Jahreszeitliches baut, baut oder räumt es darauf hin selbst. `festtag(datum)` -> `'advent'|'vorabend'|'heiligabend'|'fest'|'danach'` für Sätze, die nur an bestimmten Tagen stimmen. Voreinstellung: 23.11. bis 06.01. Weihnachten, sonst die letzte Wahl; `?edition=sommer|weihnachten` geht vor. **Mit `?test` ohne `?edition` ist immer Sommer.** Kapitel der Geschichte spielen im Juni: von `story:start` bis `story:end` ist geliehener Sommer.
Schnee auf eigenen Materialien: kommt von selbst auf alles, was nach oben zeigt. `defines.BEWEGT` hält ihn von Leuten, Zweirädern und Scheiben fern, `defines.TROCKEN` ganz. Eigene Shader können vor der Beleuchtung `weltDecke` (0..1, wie viel Schnee hier liegt) und `weltNass` setzen; Winter-Schalter in GLSL ist `welt[4].z`, als Uniform `U.winter` (`src/gfx/welt.js`).
Räume und Dächer: `ctx.innen.add({x,z,w,d,rot | pts | x,z,r, y0,y1, offen?, hall?, dumpf?, hell?}) -> entfernen()`, `at(x,y,z) -> bool`, `an` (0..1, Kamera im Raum). Darin bleibt es trocken und schneefrei (`src/gfx/innen.js`).
### sicht (`src/gfx/sicht.js`): nur zeichnen, was zu sehen ist
Hausgrundrisse ergeben rund um die Kamera einen Horizont. Jedes `Mesh` mit `frustumCulled = true`, dessen Kasten ganz dahinter liegt, fällt im Hauptbild von selbst weg (nicht im Schatten). Nichts zu tun, außer: `mesh.userData.immer = true` nimmt ein Netz aus; Netze, die ihre Punkte im Shader weit verschieben, brauchen eine passende `geometry.boundingBox`.
- `ctx.sicht.verdeckt(x0, y0, z0, x1, y1, z1) -> bool` für eigene Listen (Instanzen, Figuren).
- `fest(object3d)` für alles, was sich nie bewegt und Schatten wirft: wird nur in die Schattenkarte gezeichnet, wenn sie weiterrückt oder die Sonne wandert (spätestens nach 1,5 s). `ctx.sicht.neu()` erzwingt es sofort. Bewegtes nie als fest melden.
- `stueckeln(mesh, ordnen(punkte, weite, idx, feld))` für große feste Netze: ein Zeichenaufruf, aber nur die sichtbaren Teile (`src/gfx/stuecke.js`, läuft auch im Worker).
- Vergleich beim Testen: `?ohnesicht`, `?ohnespeicher` oder zur Laufzeit `E.sicht.an = false`, `E.sky.speicher.aus = true`. `E.sicht.stat.weg` = so viele Netze fielen im letzten Bild weg.
- Schlussbild (`src/gfx/post.js`): Die Szene wird in einem Ausschnitt fester Ziele gezeichnet, danach Tonwertkurve, Treppen glätten, schärfen, und zuletzt an den Kanten entlang auf die volle Auflösung des Bildschirms hochgerechnet. Die Leinwand ist dabei immer so fein wie der Bildschirm (höchstens doppelt), nur auf „Niedrig" zeichnet die Szene direkt darauf.
- Bildmaßstab (ebenda, `_regeln`): folgt auf allen Güten außer „Niedrig" der Rechenzeit der Grafikkarte, im Test nur mit `?skala`. `E.sky.post.{scale, gpu, fps, fein, knapp}` zeigt den Stand, 1 heißt 1,25 Bildpunkte je Seitenpunkt (Hoch: 1,6).
- Punkte (`gl_PointSize`): Wer ihre Größe in Bildpunkten rechnet, nimmt `renderer.bildHoehe` statt `renderer.domElement.height`. `PointsMaterial` stimmt von selbst.
### Winteredition: Natur und Leute
`ctx.edition.winter` (siehe `src/core/edition.js`) schaltet alles selbst um, auch im laufenden Spiel:
- `vegetation.jahreszeit(winter)`: kahle Bäume mit Schnee (`vegetation-winter.js`, Bilder in `vegetation-winter-malen.js`), Stroh statt Blumen. `water.eis(x, z)` -> 0..1.
- `people.make({ …, winter: true|false })` überstimmt die Winterkleidung aus `people-winter.js`; neue Hüte `zipfel, geweih, muff, ohrenmuetze`. Fertige Figuren ziehen sich beim Wechsel selbst um.
- `ctx.peds.winter`: `an`, `dunst.neu(x, y, z, {…})` (Atem, Dampf), `spuren.neu(x, y, z, richtung, art, {…})` (0 Schuh, 1 Reifen, 2 Pfote, 3 Vogel), `schnee(x, z)` -> 0..1, `schneeleute`. Im Sommer sind `dunst`, `spuren` und `schneeleute` `null`. Ereignisse: `schneemann:fertig {hut}`, `schneemann:gesehen {id}`, `schneemann:platzt {id}`.
- Passanten: Arten mit `winter: true` in `peds-typen.js`, Sätze in `dialoge-winter.js`. Tiere: `passt()` und `WINTERORTE` in `animals-winter.js`, `schal(bus)` für jeden Martin.
### weihnachtsmarkt (`src/world/weihnachtsmarkt.js`, nur im Winter aufgebaut)
Was wo steht, liegt als reine Daten in `weihnachtsmarkt-plan.js` (`HUETTEN, BAUM, KARUSSELL, PYRAMIDE, BUEHNE, KRIPPE, TOR, TISCHE, KOERBE, MASTEN`), dort auch die freizuhaltenden Wege. `ctx.weihnachtsmarkt`: `an`, `offen` (11 bis 19 Uhr), `licht` (0..1, bis 22 Uhr), `orte`, `fehlt(name) -> bool`, `weiche([{x, z, r}]) -> zurück()`. `furniture.frei()` ruft `weiche` mit: Wer für eine Fahrt oder Szene Platz schafft, räumt damit auch Hütten und Gäste, ohne eigenes Zutun. Minispiele, die auf dem Markt landen oder aufbauen, stehen in `WEICHT`. Trampelpfade im Schnee: `PFADE` im Plan, gemalt vom Marktpflaster selbst (`weihnachtsmarkt-pfade.js`, `zertreten(material)`, kein Zeichenaufruf). Sparsam: Auslagen werden nur vor der Theke gezeichnet, die Gäste (`people.crowd` mit `fern: Meter`) ab dort in grober Fassung. Rahmen auf „Mittel“: höchstens 60 Zeichenaufrufe und 250.000 Dreiecke mehr als im Sommer.
Leute: Plätze und Runden der Bummler als reine Zahlen in `weihnachtsmarkt-plaetze.js` (`gaeste()`, `wege()`, `luft(x, z)`). `leute.freiblick(von, nach)` räumt der Kamera die Sicht, `leute.jubel(sek)`. Mengen taktet `people.js`, nicht der Besitzer. `Crowd`: `ruhig: true` baut die Fassungen über den Generator `bauen()`, `punkt(i, knochen, v)` liefert einen Weltpunkt an einer Figur, Bewegung `sing`. Wer eine warm beschienene Menge braucht: `warmeMenge`, `saaten` aus `weihnachtsmarkt-leute.js`.
Licht: Lampen aus `nahLampen()` dürfen `kraft` (0..1) und `art: 1` (Bude) tragen, die drei echten Lichter dimmen danach. `weihnachtsmarkt.zeitlupe` (1 = normal) bremst am Winterabend die Uhr, solange man auf dem Markt ist. `weihnachtsmarkt.spiel.tasten` = `[[Handlung, Text], …] | null`: eigene Knöpfe auf dem Handy, etwa beim Mitsingen.
### weihnachtsstadt (`src/world/weihnachtsstadt*.js`, nur im Winter): der Schmuck außerhalb des Marktes
Jeder Ort ist ein Eintrag in `weihnachtsstadt-orte.js`: `{ id, x, z, r, nah, weit, fern, *bau(w, H) }`, `w` = Werkbank (`-bau.js`), `H` = Helfer (`boden, frei, leer, spanne, koerper, tun, weg, lebt`). Was über `H` angemeldet wird, verschwindet mit dem Ort. `w.dach = true` vor `farbe()`: steht unter einem Dach, bleibt schneefrei. `H.lebt({ update(dt), dispose() })`: Leute am Ort, Beispiel `Hofleute` im Cranach-Hof (`-hofleute.js`).
Riesenrad: Maße und Lage in `RAD` (Plan), Formen in `weihnachtsmarkt-rad-bau.js` (Gestell, Podest und Kasse stecken in den Netzen des Marktes), Lauf und Fahrt in `weihnachtsmarkt-rad.js`. `ctx.weihnachtsmarkt.rad`: `einsteigen()`, `aussteigen()`, `abbruch(aufsPodest)` (sofort, ohne Blende; bei Karte, Mission, Minispiel, Job und Polizei von selbst), `gast(mitspieler, figur)` setzt einen Mitspieler in eine freie Gondel (ohne Änderung am Protokoll), `tasten` wie bei `spiel`. Wer Hütten verschiebt: `pruefe()` im Plan rechnet Fahrlinien, Türen und das Rad mit.
Ereignisse: `weihnachtsmarkt:auf, :zu, :punsch {n}, :essen {was}, :geschenk {fuer, was}, :baum {fuer, was}, :karussell {ringe}, :lied {treffer}, :riesenrad {runden}`. Spielstand: `weihnacht.markt`.
### weihnachten (`src/story/weihnachten*.js`, nur im Winter): Dinge zu tun in der freien Stadt
`ctx.weihnachten`: `an`, `stern` (Suche nach dem Baumstern: `stufe` 0..5, `neu()` von vorn), `tuerchen` (24 Türchen an Hauswänden, `zahl`, Telefon-App „Advent“), `schnee` (Schneebälle mit `fire`, Schlacht an der Stadtkirche: `start()`, `stand`), `schlitten` (Käthes Schlitten am Start der Wichteltour). Bei Kapitel, Mission, Job oder Minispiel ruht alles von selbst. Spielstand: `weihnacht.stern`, `weihnacht.tuerchen`, `weihnacht.schnee`.
Ereignisse: `weihnacht:stern {was: 'weg'|'spur'|'da'|'fertig', n}`, `weihnacht:tuerchen {n, zahl}`, `weihnacht:alle24`, `weihnacht:schneeball {wen}`, `weihnacht:schlacht {du, sie}`. Minispiel dazu: `wichteltour` (nur im Winter sichtbar; Regeln ohne Grafik in `lib/wichteltour-regeln.js`, Probefahrer mit `?wichtel=neu|mittel|gut`).
### blut (`src/life/blut.js`, `blut-bild.js`): Treffer im Comicstil
- `ctx.blut.spritz(x, y, z, dx, dy, dz, stärke = 1)` für jeden, der Spritzer braucht (1 Schuss, 2 Aufprall). Dazu `fleck({…})`, `lache(wo, lebt)`, `ab(figur, 'kopf'|'armR'|'armL'|'beinR'|'beinL', vel, lebt)`, `haube(v, seite)`, `reifen(v)`, `leeren()`, `an`. Auf `waffe:treffer` hört es selbst, auch bei Gegnern mit Figur aus `waffe.gaeste`.
- Fest begrenzt: 260 Flecken, 190 Tropfen (je ein Aufruf), 8 Körperteile. Ein Körperteil ist die Figur selbst noch einmal, alles andere auf das Gelenk zusammengezogen: Stoff und Farbe stimmen von allein. Weggeräumte Figuren sind danach wieder heil.
- `settings.blut === false` (Einstellungen, Bild): Alle Aufrufe tun nichts, die Leute fallen nur um.
- Umfahren (`peds-umfahren.js`, `ctx.peds.umfahren`): ab 25 km/h, nur der Spieler, nur im freien Spiel (`frei()`). `peds.faellt(p, fx, fz, stoss)` mit `stoss` = Flug, Rutschen, Liegen; danach wie nach einem Schuss (`peds.tote`). Ob einer rechtzeitig springt, wird je Anfahrt einmal gewürfelt. Körperteile ab 60 km/h. Ereignis `ped:hit {…, tot: true}`, Bolle kommt mit dem Grund `fussgaenger`.
- **Nie zu überfahren**: Kinder, Eltern mit Kind (`peds.mitKind`), Rollen, Schulgelände. Die springen bei jedem Tempo weg, ebenso alle auf dem Weihnachtsmarkt.
- **Nie zu erschießen**: Kinder, wer ein Kleinkind schiebt oder zieht, Schulgelände, Fahrer. Alle anderen fallen: Passanten über `peds.faellt`, Leute rund ums Auto über `traffic.leute.faellt`, jede übrige erwachsene Figur (Rollen, Bewohner, Händler, Sitzende) über `player/waffe-statisten.js`. Die letzten liegen mit `Person.umwerfen()` fest (`person.flach`), ihr Besitzer lenkt sie ahnungslos weiter, und sie stehen auf, sobald der Spieler weit weg ist oder ein Spiel oder eine Geschichte beginnt.
- Marktgäste (`world/weihnachtsmarkt-panik.js`): Solange die Waffe gezogen ist, stehen erwachsene Gäste, Verkäufer und Chor in `waffe.gaeste` (im Cranach-Hof macht das `weihnachtsstadt-hofleute.js` selbst). Buden sind vorn offen: Körper mit `offen: [unten, oben]` lassen Schüsse von vorn hinein. Getroffene kippen als Instanz um (Haltungen `kipp`, `tot`, `duck` in `people-crowd.js`), andere rennen oder ducken sich, außer Sicht füllt sich der Markt wieder.

### rueckmeldung (`src/ui/rueckmeldung.js`): Ideen und Fehler von Spielern
- `ctx.rueckmeldung.zeig(anlass)` öffnet den Zettel (Welt hält an), sonst unten in der Pause („Idee oder Fehler?“). `offen`, `fragt`.
- Von selbst fragt es einmal je Sitzung (kommt sofort etwas dazwischen, noch ein zweites Mal): ab 12 Minuten Spielzeit, wenn man nach einem Minispiel, einer Schicht, einem Kapitel oder einer Mission 3 s ruhig steht, ohne Anlass erst ab 27 Minuten. Nie bei Polizei, gezogener Waffe, Rennen, Mitfahrt, im Flugzeug, im Fotomodus, offenem Fenster, Untertitel oder Käthes Einstieg (`frei()`). Kein Fenster, keine Pause, nach 14 s weg. Zweimal abgelehnt oder überhört: nie wieder. Regeln: `frageRegeln`, `nachNein`, `nachJa`. Mit `?test` und `?auto` still, außer mit `&rueck`.
- Ziel ist `api/rueckmeldung` (`api/rueckmeldung.mjs`, legt ein GitHub-Issue an). Was nicht ankommt, liegt in localStorage `elbside.rueck.post` und geht beim nächsten Start noch einmal raus. Einrichten: docs/VEROEFFENTLICHEN.md.

### waffe (`src/player/waffe.js`) und Waffenhandel (`src/story/waffenhandel.js`)
- Karte: eigene Art `waffen` (großes rotes Zeichen, in jeder Zoomstufe sichtbar), auf der Minikarte zeichnet `ui.js` es selbst.
- Kennwerte je Art in `player/waffen-arten.js` (`ARTEN`, `FOLGE`): neue Waffe = Eintrag dort, Modell in `waffen-modelle.js`, Umriss in `waffen-anzeige.js`, Klang in `audio/waffen-klang.js`. Besitz, Vorrat, Magazin: `ctx.waffe.arsenal` (`waffen-arsenal.js`, Spielstand `waffen`, fehlt er, gibt es nur die Pistole). Wurf, Knall: `waffen-knall.js`.
- `ctx.waffe`: `an, zielt, magazin, laedt, darf(), zieh(id?), weg(), wechsle(id), art, visier` (Ped in der Bildmitte). In Geschichte, Missionen, Coups und Minispielen gibt es nur die Pistole, unverändert (`_nurPistole()`); `gaeste` und `ctx.coup.waffe` wie bisher.
- Ereignisse dazu: `waffe:knall {x, y, z, r}`, `waffen:neu {id}`. Knall und Kugeln verschonen Kinder und das Schulgelände.
- Rudis Schuppen steht in `story/ganoven-daten.js` (`HOF`, `hof(u, v)` rechnet Hofmaße in Weltpunkte), Modell in `ganoven-bau.js`. `ctx.waffenhandel.oeffne()` öffnet die Theke. Leute und Modell gibt es nur in der Nähe.

### ganoven (`src/story/ganoven*.js`): krumme Dinger
- Zu Fuß: `-schutz` (fünf Buden, täglich kassieren), `-foto` (Beweisfoto, Umschlag, manchmal Falle, danach Nachfordern), `-inkasso` (Schuldner finden, bitten, drohen oder Schweigegeld nehmen; beide erben von `-auftrag`), `-beute` (Brieftasche per Waffe, nur `peds.treffbar`), `-hehler` (fremde Autos auf Rudis Hof). Zahlen und Texte in `ganoven-daten.js`, Handy-App „Krumme Dinger“ in `ganoven.js`. Schutzgeld, Foto und Inkasso erst nach dem ersten Besuch bei Rudi.
- Ein Tag zählt nur mit mindestens acht gespielten Minuten. Alles ruht, solange `gestoert(ctx)` (Geschichte, Mission, Coup, Minispiel, Haus). Polizei immer über `traffic.police.report/gemeldet('klau')`.
- Prüfen ohne Browser: `node .shots/waffenhandel/trocken.mjs` (Modelle und Abläufe mit falschem ctx), Orte suchen: `ort-node.mjs` lädt `world.js` in Node.

### zusammen (`src/net/*.js`): bis zu drei Leute in derselben Stadt
`oeffne()`, `trittBei(code)`, `verlasse()`, `hin(id)`, `winke()`; `an`, `leute` (Map id -> Mitspieler mit `name, farbe, pos, heading, da, sicht, v, tut`), `liste()`, `link()`. Vor dem Tippen auf „Neues Spiel öffnen“ oder „Mitspielen“ gibt es keine Verbindung und keinen nachgeladenen Quelltext.
- `transport.js` ist die Leitung (trystero: WebRTC direkt zwischen den Browsern, Vermittlung über Nostr-Relays; Test ohne Netz: `?test=1&netz=lokal`, dazu `&verzug=80`), `raum.js` führt die Liste (ein Wirt, höchstens drei), `paket.js` prüft alles, was von außen kommt, `mitspieler.js` zeigt die anderen, `zusammen-blatt.js` ist das Blatt im Menü. Ändert sich das Paket, `FASSUNG` hochzählen.
- Fahrzeuge von Mitspielern stehen in `vehicles.gaeste`, nie in `vehicles.list`: kein Klauen, kein Beschuss, kein Speichern. Zusammenstoßen können sie nur mit dem eigenen Wagen (`vehicles._gastPaare`); verschoben wird dabei nur der eigene, siehe Kopf von `net/mitspieler.js`. Wer dem eigenen Zustand etwas Sichtbares hinzufügt, ergänzt `#zustand` in `zusammen.js` und `mitspieler.js`.
- Prüfungen: `.shots/netz/` (`raumtest.mjs lokal|echt [firefox|webkit]`, `messung.mjs`, `drei.mjs`, `alle.mjs`, `blatt.mjs`, `echt.mjs`).

### rennen (`src/net/rennen*.js`): Wettrennen für bis zu drei Leute, allein gegen die Uhr
- Neue Strecke = Eintrag in `rennen-strecken.js` (Name, Wagen, Start, Treff, Wegpunkte, Runden, Medaillenzeiten). Karte, Handy und Neu-Blatt nehmen sie von selbst auf. Beide fahren dieselbe Strecke; `raus()` verlässt das Rennen ganz, `ctx.rennen.lauf` ist gesetzt, solange eins läuft.
- `flug: true` (Düsenring): Ringe statt Straße, `rennen-luft.js`. Verpasster Ring kostet 3 s, nach einem Absturz geht es 260 m weiter hinten in der Luft weiter.

- `rennen-fahne.js`: DDR-Fahne am Rücken der Schwalbenfahrer (Knochen Brust), nur während des Schwalben-Cups.

### Tennis (`src/landmarks/tennisplatz.js`, `src/minigames/games/tennis.js`, `lib/tennis-kern.js`)
- Anlage des TC Wittenberg in Piesteritz: Plätze, Ballfangzäune, Schilder. `PLATZ` ist Henriks Platz, `PLATZ.vorn` (Südzaun mit Tor und Kugel) blendet das Spiel aus, weil die Kamera dahinter steht. Henrik wartet dort als `peds.akteur`, sobald man näher als 95 m ist.
- `tennis-kern.js` ist reine Rechnung (Ballflug, Regeln, Gegner in vier Stufen), prüfbar in Node: `.shots/drei/tennis-bot.mjs anfaenger|mittel|gut`. Die Stufe folgt den Siegen, Speicher `tennis.siege`.
- Der Schlag nutzt `ANIM.tischtennis` mit `reich` und `weit` in `tt`.

### Hundertwasserschule von innen (`src/landmarks/schule/`): `ctx.schule`
- Vollständige Schnittstelle in `src/landmarks/schule/LIES.md`. Maße, Räume, Türen und Bäume stehen nur in `plan.js`; `haus.js` baut den Rohbau, `raeume.js` lädt `raum-*.js` und baut jeden Raum erst, wenn man in der Nähe ist.
- Unter dem Haus ist das Gelände ausgehoben (`world.grube`). Im Haus nie `world.height()` als Boden nehmen, sondern `world.ground(x, z, y + .5, .5)` oder `world.boden(x, z, y)`.
- **Gebäudeplan** (`ui/schulplan.js`, `ui/map-schule.js`): Grundriss nur aus `plan.js`, nichts doppelt eintragen. Drinnen zeigt ihn die kleine runde Karte (ein Blatt je Etage auf Vorrat, je Bild nur verschoben), auf der großen Karte heißt er Schulplan: `ctx.map.schulplan(etage?)`. Solange er offen ist (`ctx.map.plan` 0 bis 5), rechnet die Karte im örtlichen System der Schule. `stelle(R)` = Platz hinter der Tür eines Raums. Die Ortszeile zeigt drinnen Etage und Raum, der große Ortsname wartet bis draußen.
- Belegt sind Etagenfarben, Aula, Türen, Baumzimmer und einzelne Räume. Welcher Raum wo liegt und die Reihenfolge der Farben sind sonst angenommen, ein Raumplan lag nicht vor.

### Totalschaden (`src/vehicles/feuer.js`): `vehicles.feuer`
- Aufpralle ab 9 m/s Tempoänderung zählen (`v.kracher`), nur wenn der Spieler fährt und weder Rennen, Mission, Auftrag noch Minispiel läuft. Beim zehnten `zuende(v)`: `v.brennt` zählt 6 s herunter, dann Knall und `v.wrack`. Rund um die Schule geht der Wagen nur aus. Das eigene Auto kommt heil an den Straßenrand zurück, fremde Wracks verschwinden. Mitspieler sehen Feuer und Knall, abbekommen können sie nichts.

### Ansichten im Fahrzeug (`player/camera.js`)
- `cam.mode`: zu Fuß `third | far | first`, im Fahrzeug dazu `oben` und `vorn` (Tabelle `SICHT`: Winkel zur Fahrtrichtung, Abstand, Neigung, Vorausschau). `cam.wechsle(modus)` schwenkt in 0,9 s im Bogen hinüber, auch im Stand. Wer den Blick selbst über 120° herumdreht, landet in `vorn` und bleibt dort, bis er zurückdreht. Beim Aussteigen gilt wieder `third`.
### Übersicht zu Fuß mit Waffe (`player/camera.js`, `player/waffe.js`)
- Zweimal kurz zurück dreht den Blick um (`cam.umdrehen`), beim Laufen geht er mit. Anlegen schwenkt auf den, der einem etwas will (`waffe._droht`: Coup-Gegner, Polizei im Einsatz), rundum; Passanten nur vorn und nur ohne Maus. Rote Pfeile zeigen Gegner außerhalb des Bildes. Mit dem Steuerkreuz drehen links und rechts den Blick, wenn beim Zielen kein Ziel da ist (`waffe.dreht`).

### save: `get(k, voreinstellung), set(k, v), money, addMoney(n, grund)`; interact: `add({x,z,y?,r,label,key:'use'|'talk',enabled?,action}) -> entfernen()`; bus: `on, once, emit`.
Unlesbares oder Unpassendes im Spielstand zählt als nicht vorhanden (Original unter `elbside.kaputt.<k>`), `set` gibt `true`, wenn es wirklich gespeichert ist, sonst Ereignis `save:voll`. Neuer Aufbau eines Spielstands: `STAND` und `UMZUG` in `core/save.js`. Steht die Figur direkt an einem freien Zweirad, gehört F dem Aufsteigen und das Ding daneben (prio ≤ 1) bekommt E.
Weitere Ereignisse: `play, pause, ready, minigame:start {id}, minigame:end {id, score, medal, failed, won?, gewinn?}, money, settings, tile:buildings, collect {id}, story:step {id}, job:done {id}, vehicle:crash {v, force}`.
### gfx: `mat(name, {color,…})` aus `src/gfx/materials.js` für alle Alltagsmaterialien (geteilt, nie verändern).

## Geld (`src/story/jobs-lohn.js`: alle Löhne an einer Stelle)

Maßstab: rund 6 bis 8,5 Euro je gespielte Minute, egal womit. Wer einen Preis oder Lohn ändert, rechnet mit `node .shots/naht-nebenaufgaben/geld.mjs` nach.

| Womit | Euro je Minute | Woher die Zahl |
|---|---|---|
| Geschichte | 7,0 | 567 € in 8 Kapiteln, dazu Medaillen; 13,3 min je Kapitel (Bot 11,6, mal 1,15) |
| Jobs | 8 bis 8,5 | Zielwert für eine Schicht mit wachsender Kombo (höchstens 2). Gemessen in den ersten vier Minuten mit einem Testfahrer, der höchstens 48 km/h fährt: Essen 6,3, Pakete auf der Schwalbe 6,9, Rundfahrt 7,5, Bus 6,4; daraus gerechnet Taxi 5,8 und Abschleppen 8,1. Kehren, Rettung und Flusstaxi sind nur gerechnet |
| Minispiel, erstes Mal / noch mal | 6,6 / 6,0 | Medaille 5, 10, 20 € (`runner.js`), Aufschlag 9, 20, 34 € je neue Stufe, Bestleistung 4 € |
| Funde | 6,2 | Thesen 4 €, Tafeln 5 €, Zwerge und Fernrohre 8 €, Zugaben bei Stufen und vollem Satz |
| Schwalbe (Mitfahrer und Fahrtwind) | 5,8 | 3 bis 12 € je Fahrgast, 1 € je 220 m, bis 6 € für Stil |
| Zeitung austragen | rund 8 | gerechnet, nicht gemessen: 200 m Weg je Zeitung bei 20 km/h |
| Pfand (`story/pfand.js`) | rund 6 | gerechnet: höchstens alle 9 s ein Fund, im Schnitt 1,29 €, dazu der Weg zur Annahme |
| Zettel (`story/zettel.js`) | obendrauf | 4 bis 20 € je Zettel, jeder fünfte 20 € extra; zählen neben allem anderen mit |
| Wetten (`minigames/runner.js`, `wette: true` im Spiel) | je Runde | 5 bis 50 € auf Sieg, sonst weg; Flunkyball, Skat, Boule, Tennis, Tischtennis, Wikingerschach; Straßenrennen bis 100 € in der eigenen Wahl |
| Schulden eintreiben (`story/ganoven-inkasso.js`) | 3 bis 5 min | 20 bis 130 €, danach 2 bis 4 min Pause |
| Prämien in Aufträgen | obendrauf | 8 € je Eins im Zeugnis, 20 € je geschafftem Ziel beim goldenen Schwan (`PRAEMIE`) |

Dazu 10 € je Erfolg. Beste durch schwächste Tätigkeit: 1,46 (Ziel höchstens 1,5).

| Spielertyp | Stand nach 1, 3, 8 Stunden | Lastenrad (110 €) | Sportwagen (1.900 €, das Teuerste) |
|---|---|---|---|
| nur Geschichte | 268, 897, 1.667 € | nach 16 min | nach mehr als 8 h |
| gemischt | 368, 1.022, 2.688 € | nach 14 min | nach 5,8 h |
| Sammler | 368, 989, 2.430 € | nach 12 min | nach 6,2 h |

Alles zusammen (Fahrzeuge und Kleider) kostet 9.144 €, dazu 560 € für drei Motorstufen der Schwalbe.

### takt: gemeinsames Zeitkonto fürs Nachladen (`src/core/takt.js`)
Wer unterwegs etwas baut, einhängt oder hochlädt (Kachel, Modell, Schild, Textur), fragt vorher: zusammen höchstens 4 ms und 2,5 MB neue Puffer je Bild, reihum. Im Ladebild gibt es keine Grenze, im Menü 6 ms, in den ersten 24 Bildern nach dem Losfahren 2 ms, kurz nach einem Ortswechsel 9 ms.
```js
import { takt } from '../core/takt.js';
if (takt.darf(ctx, 'schilder', 4)) { const t0 = performance.now(); baue(); takt.nimm(ctx, performance.now() - t0); } // ein Stück am Block; bei Nein im nächsten Bild wieder fragen
const ms = takt.zeit(ctx, 'moebel', 3), t0 = performance.now(); if (ms) { arbeiteHoechstens(ms); takt.nimm(ctx, performance.now() - t0); } // Arbeit in Scheiben
```
Kollisionskörper, die der Spieler gleich erreicht, warten nie: bauen und nur `nimm()` buchen.

## Wahrzeichen (`src/landmarks/<datei>.js`)

`export default { id, x, z, radius, build(ctx) -> { object3d, colliders?, update?(dt) } }`. `object3d` steht schon in Weltkoordinaten. Kollision über `ctx.world.addCollider` (Mauern als Kästen/Polygone mit y0/y1, begehbare Böden/Treppen mit `walkable`, Rampen mit `top(x,z)`), damit man hineingehen und hinaufsteigen kann, wo es vorgesehen ist. Geometrie nach Material zusammenfassen (`mergeGeometries`), höchstens ~15 Zeichenaufrufe und 60 000 Dreiecke je Wahrzeichen, Fern-Fassung ab 900 m. `src/landmarks/index.js` lädt alles per Glob, blendet nach Entfernung.

- `await ctx.landmarks.whenBuilt(id)` hängt und wirft nie: Es liefert den Eintrag. Gebaut ist er nur mit `built`; sonst steht `failed`/`fehler` darin oder nach 60 s `haengt`. Unbekannte Kennung: `null`. Also immer `if (e?.built)` prüfen.
- Steht ein Minispiel mit eigener Kulisse an derselben Stelle: `ctx.landmarks.beiSpiel((id) => id === 'minigolf', (weg) => …)` räumt beim Start und stellt nach Ende oder Abbruch zurück, bevor der Spieler wieder laufen darf. `ctx.landmarks.verbirg(object3d, ja)` blendet Wahrzeichen samt Fern-Fassung aus. Für Wahrzeichen aus dem Bausatz macht `kulisse()` in `lib-hundert.js` beides samt Kollision.
- `ctx.landmarks.bericht()` nennt offene Dateien, Fehlschläge und was gerade gebaut wird (für Tests).

## Schanzen selbst bauen (`src/story/schanzen.js`)

Baumodus zu Fuß oder aus dem stehenden Fahrzeug (Aktion `schanze`, Pausenmenü, Handy-App „Schanzen“, am Handy ein Knopf, sobald eine eigene in der Nähe steht). Höchstens 8, kostenlos, gespeichert unter `schanzen`, auf der Karte als `bau:<nr>`. Die zehn festen Schanzen zum Sammeln gehören weiter zu `collectibles.js`.

- `schanzen-mass.js`: Größen, Profil, Körper, Kreise, Flughilfe. Ohne three.js, darum prüft `node .shots/schanze/physik.mjs [typen] [m/s,…] [größen]` die echte Fahrphysik in Sekunden ohne Browser (`QUER=1`: von hinten, von der Seite, schief). Wer am Profil dreht, lässt das laufen.
- Fahrfläche = `ghost` + `walkable` mit `top(x, z)`: trägt Räder und Füße, hält nichts auf. Rückwand und Wangen sind eigene Körper mit niedriger Oberkante, sonst bliebe der Bug daran hängen (`physics.js`, `_wall`: Wand ist, was .32 m über der Wagenmitte endet).
- `schanzen-modell.js`: ein Zeichenaufruf je Schanze, gezeichnet und angemeldet erst unter 240 m. Das Bild ist in den Hang geschert, genau wie der Körper.
- Läuft Minispiel, Geschichte oder Auftrag, sind alle Schanzen samt Körpern weg und kommen danach wieder.
- Verkehr: `schanzen.obst` in `traffic.js`, `hindernisse()`; Passanten: `schanzen.steine` in `peds.js`, `voraus()`.
- Zusammen spielen: Nachricht `{ k: 'schanzen', l: [[x, z, h, größe], …] }` alle 4 s und nach Änderungen. Der Empfänger prüft alles neu (`_lies`, `_ort`), höchstens 8 je Person; wer geht, nimmt seine mit.
- Das System steht vor `interact` und `player`: Im Baumodus sieht so niemand sonst dieselben Tasten. Nur Esc fängt es schon beim Tastendruck ab, weil `menu.js` dort sonst Pause machte.
- Im Winter bleibt kein Schnee auf den Brettern (`BEWEGT`), sonst sähe man sie vom Anlauf aus nicht.
- Ereignis `schanzen:sprung` {weite, hoehe, luft, drehungen, landung, rekord}. Zeitlupe über `ctx.time.scale`, nur wenn sie gerade 1 ist; Einstellung `settings.schanzenLupe`.

## Minispiele (`src/minigames/games/<id>.js`)

```js
export default {
  id: 'angeln', cat: 'elbe',            // stadt | elbe | strasse | luft | sport | geschick
  name: { de: 'Angeln an der Elbe' }, desc: { de: 'Ein, zwei Sätze mit Witz.' },
  how: [{ keys: 'Leertaste', de: 'Auswerfen' }],
  place: { x, z, heading }, radius: 3,  // echter, freier Ort am Boden (orte.json), Start per F
  score: { unit: 's' | { de: 'Punkte' }, better: 'high' | 'low', medals: [bronze, silber, gold] },
  hour: 8, weather: 'clear', countdown: true,   // alles freiwillig
  async load(g) {}, start(g) {}, update(g, dt) {}, stop(g) {},
};
```
`g` siehe Klasse `Game` in `src/minigames/runner.js`: `g.add, g.collider, g.person, g.vehicle, g.ball, g.rapier, g.hud, g.score, g.timer, g.finish, g.fail, g.camera, g.free, g.marker, g.toast, g.html, g.sound, g.loop, g.tick, g.rnd, g.s, g.time, g.y(x,z)`. Der Spieler ist gesperrt, bis `g.free()`; mit Fahrzeug: `v = g.vehicle(...)`, `ctx.player.enter(v)`, `g.free()`.

Güte: in 5 Sekunden verstanden, 40 bis 120 Sekunden lang, eine klare, steigende Spannung (Tempo, Kombo, Risiko gegen Ertrag), sofortiges Feedback (Ton, Partikel, Kamerawackler, Zahl, die hochspringt), ein eigener Wittenberg-Witz, Bronze für jeden, Gold nur mit Übung. Kein Weichzeichner von „Drücke Taste im Takt" ohne eigene Idee. Eigene liebevolle Kulisse am echten Ort, 1 bis 5 Figuren, die reagieren. Muss mit Tastatur/Maus und mit Gamepad-Aktionen (`g.input`) spielbar sein.

Fingerknöpfe: Zeile in `src/ui/touch-spiele.js` oder Feld `touch: [['jump', 'Wurf'], …]` im Spiel. Läuft ein Kapitel, gehen seine Ziele vor: siehe `vorrang()` in `src/minigames/runner.js`.

### Nachtrag: geteilter Rechner
Alle Testbrowser (auch eigene Playwright-Skripte) laufen jetzt durch eine gemeinsame Warteschlange mit drei Plätzen. Ein Browser wird nach fünf Minuten geschlossen. Also: mehrere Prüfungen in einem Seitenaufruf bündeln, kurze Läufe, reine Logik lieber in Node ohne Browser prüfen.

## Nachtrag 26.12.2026

- **Finger**: Sicherer Rand `--si-l/-r/-t/-b` (ui.css, aus `env(safe-area-inset-*)`), zum Prüfen am html-Element überschreiben und `resize` auslösen. touch.js setzt `--et-k` (Knopfgröße), `--et-mitte` (Versatz von Tacho, Angeboten, Untertiteln, bei Linkshändern negativ), `--et-satz` (Oberkante der Coup-Blase) und die Klasse `em-links`. Neue Anzeigen rechts oben halten `var(--et-rand) + var(--si-r)` Abstand. Einstellungen `fingerGroesse`, `linkshaender`. `seiten(text)` in anleitung.js tauscht links und rechts in Hinweisen. „Schuss“ schwenkt mit Finger zum Ziel, der erste Schuss wartet höchstens 0,35 s.
- **Controller**: `input.hat(a)`: Gibt es für die Aktion am benutzten Gerät einen Knopf? Wenn nein, die Zeile weglassen, denn `label()` nennt dann die Taste. `zoomNah`, `zoomFern` nur am Gamepad im Fernrohr. `waffe` liegt am großen Pad im Fahrzeug auf RB (nur angetippt), am kleinen auf Select + Y. klein-pad.js: `kombi` darf je Lage eigene Knöpfe haben (Karte).
- **Rennen**: `andere` (Map id -> q): `nein` = Grund, `lief` = losgefahren, `raus` = ausgestiegen oder Verbindung weg (bleibt auf der Tafel, zählt als geschlagen), `weg` = nicht mehr im Raum. `zuMehreren`: Neustart gilt für alle. `gegenUhr`: niemand mehr, gegen den die Uhr läuft, dann steht sie in der Pause. Nachricht `los` darf negativ sein (Nachzügler bis 12 s), `stand` {g} = eigene Siege im Raum, `da` trägt g mit. Siege in localStorage `elbside.siege` je Raumcode und Name. `zusammen.js #sagNetz`: gescheiterte Verbindung einmal als Meldung. `tastenleiste.js _knapp` kürzt die Leiste im Rennen und erwartet, dass der Text auf „halten: Neustart“ endet.
- **Einstieg** (`ui/erste-fahrt.js`): Spielstand `erstefahrt` = `{ st: anfang|wette|markt|halt|danke|spiel, w, … }`, solange er läuft, `1` = durch. `neuling` = 1 beim allerersten Laden, `ui/neu.js` zeigt dann einmal die Kurzfassung. `missionen.liste[].halt` = Zwischenhalt `{ id, name }` | null, `stand.coup` = zuletzt in dieser Mission. Käthes Wette nimmt die Bronzezeit der Strecke `kaethe` als Frist. Randmarken weichen Minikarte, Ortstafel, Tippzettel und Finger-Knöpfen aus.
- **Bildtakt** (main.js): `settings.strom` schaltet auf 30 Bilder/s, `ctx.time.soll` ist 30 oder 60. Zeitabhängiges immer mit dt/real rechnen, nie je Bild. `input.look` enthält den Stick schon nach Zeit. `ruht()` gilt für jedes `ctx.paused` (5 Bilder/s), ohne Menü nur ohne Mitspieler.
- **Nachladen**: Der Plan in index.html hat neben `daten` und `js` die Liste `spaeter` (tools/ausliefern.mjs). `Lader.spaeter()` holt sie 2,5 s nach dem ersten Bild. Schlägt ein `import()` später fehl, fragt main.js (`vite:preloadError`) die Startseite nach einer neuen Fassung und zeigt eine Meldung.
- **Handy** (`core/handy.js`, erkannt im Lader als `Lader.handy`, zum Prüfen `?handy=1`/`?handy=0`): Vorgabe Niedrig und 30 Bilder/s (einmalig auch für alte Spielstände, Marke `settings.handy`), Leinwand bis 1,5 Punkte je Seitenpunkt, `Bildmass` macht sie bei Rucklern gröber. Kein `Lader.spaeter()`, keine vollen Luftbilder (außer auf Hoch), Startbilder bleiben ohne BC1 ungeteilt. Dazu Vollbild (Android), Wachhalten, Home-Bildschirm (`public/app/`). Am Rechner ist `HANDY` false und alles wie vorher: Neues fürs Handy immer dahinter.
- **Rocco**: Die Mitfahrt nimmt den kürzesten Weg (`BLOCK` in max.js, zwei Kanten). **Flasche**: `ANIM.flasche` in lib-schlossmuehle.js führt den Hals an den Mund, `SCHLUCKE` = Sekunden der Schlucke.
- **Fahndung** (`life/traffic-fahndung.js`, `ctx.traffic.police.f`): Stufen 1 bis 4, Verfolger, Sperren, Hubschrauber, Sternanzeige. `verlange(n, grund)` = mindestens Stufe n, `sperrt()` = Satz oder null (vor jedem Teleport fragen), `ergeben()`, `insMenue()`, `frei()` = eskaliert nur im freien Spiel. Ereignis `police:stufe` {stufe, alt}, `police:end` trägt `stufe`. Stufe 1 bleibt in traffic-police.js.
- **Fluchtwagen** (`story/ganoven-flucht.js`, `ctx.ganoven.flucht`): Auftrag null | holen | bringen, Ereignis `ganoven:flucht`, Spielstand `ganoven.flucht` {n, serie, best}. Ein laufender Auftrag wird nicht gespeichert.
- **Plätze** (`world/plaetze.js`): Daten und reine Rechnung für Volkspark, Reinsdorf und Kaufland (Einebnen, Bodenklassen, Stellplätze). Der Kartenmaler nutzt sie auch, darum ohne three.js halten. `landmarks/lib-platz.js` = gemalte Flächen, Hindernisse, Schilder.
- **Freie Sicht**: `vegetation.late()` setzt nach der Bewegung `uFrei`/`uFreiR`, der Pflanzen-Shader rastert Laub zwischen Kamera und Figur aus (Option `frei`). `lib-hundert.js`: Laubkarten folgen dem Ereignis `edition` (Winter kahl).
- **Waffenrad** (`player/waffen-rad.js`, `ctx.waffe.rad`): `waffenwahl` antippen = nächste, ab 250 ms gehalten = Rad. `schritt(I, L)` läuft in `waffe._rad`, solange es `'offen'` meldet, schweigt alles andere (`rad.still` sperrt Schuss und Zielen). Zeitlupe nur, wenn `time.scale` 1 ist und kein Raum offen; zurückgestellt wird nur der eigene Wert. Kleiner Controller: Lage `rad` in klein-pad.js, Select hält es offen, das Kreuz meldet `radLinks/radRechts/radHoch/radRunter` in `input.tat`.
- **Hinterzimmer** (`story/waffenhandel.js`): zwei Reiter (`art: 'krass'` liegt hinten), `fuelleAlle()` füllt reihum, soweit das Geld reicht, Ereignis `waffenhandel:munition` dann mit `id: 'alle'`. Sprüche je Waffe: `RUDI.dazu` in ganoven-daten.js. Fehlt ein Modell, steht der Umriss auf der Bühne.
- **Fahndung und Grobes**: `police.f.treffer(g)`, `knallt(e)`, `grob()`. Treffer mit `art: 'krass'` zählen 1,6-fach, höchstens 1,7 Punkte je 2 s, Knall unter Leuten (120 m) auch ohne Treffer, Luftschlag gleich Stufe 4. `waffe:knall` trägt `auto` (Wagen explodiert, keine Tat). Sprüche: `GROB` in traffic-texte.js. Ziehen allein zählt nie.
- **Mitspieler**: Paket Byte 48 = Waffe (Platz in `FOLGE` + 1), 49 = im Anschlag, 50 = Neigung; ältere Fassungen senden dort 0. Neue Waffen in `FOLGE` nur hinten anfügen. `knall` darf `r` tragen (3 bis 14), höchstens vier je 2 s gesendet, fünf angenommen, immer nur Bild und Ton.
