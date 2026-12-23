# Elbside: Bauplan und Schnittstellen

Offene Spielwelt im heutigen Wittenberg, im Browser. Vorbild in der Idee ist ruhrside.com (Mülheim). **Kein Code, kein Text, kein Bild und kein Modell von dort**, alles ist eigene Arbeit. Alles, was der Spieler liest oder hört, ist **deutsch** (du, locker, kurz, trocken-witzig, echte Umlaute). Texte als `{ de: '…' }`, `en` ist freiwillig.

**Wichtigstes Merkmal: mit der Schwalbe durch die ganze Stadt fahren.** Siehe `docs/SCHWALBE.md`. Im Zweifel hat das Vorrang vor allem anderen.

Ziel: Man startet, steht nach Sekunden in einer schönen, lebendigen, erkennbaren Stadt, und alle zwei Minuten passiert etwas, das Spaß macht. Ruhiges, warmes, leicht stilisiertes Bild (matte Farben, weiches Licht), kein Comic, kein Fotorealismus.

## Technik

- three.js r188, `WebGLRenderer`, Vite, reines JavaScript (ES-Module), JSDoc. Keine neuen Abhängigkeiten. Rapier nur in Minispielen über `g.rapier()`.
- Einheiten: Meter, Sekunden, Bogenmaß. `x` Ost, `z` Süd, `y` hoch.
- **Blickrichtung (`heading`)**: 0 = Norden (-z), positiv = gegen den Uhrzeigersinn (Westen = +π/2). Modelle schauen nach **-z**, dann gilt `object3d.rotation.y = heading`; vorwärts = `(-sin h, -cos h)`.
- Keine fremden Bilder, Töne, Modelle. Alles prozedural (Canvas-Texturen, Geometrie im Code, WebAudio-Synthese).
- Leistung (M1, 1280×720, mittel): 60 Bilder/s, zusammen höchstens ~700 Zeichenaufrufe und 2,5 Mio. Dreiecke. Wiederholtes als `InstancedMesh`/`BatchedMesh` oder zusammengefasste Geometrie. Nichts pro Bild neu anlegen (Vektoren wiederverwenden). Weites ausblenden.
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

### world (Datei lesen: `src/world/world.js`)
`height(x,z)`, `ground(x,z,yHint,step) -> {y,kind,collider}` (inkl. Brücken, Dächer, begehbare Körper), `normal`, `surface(x,z)`, `waterLevel(x,z)|null`, `waterDepth`, `addCollider/removeCollider`, `collideCircle(x,z,r,y,h,step)`, `raycast(o,d,max)`, `near(x,z,r)`, `tileBuildings(tx,tz)`, `buildingAt`, `roads.nearest(x,z,max,filter)`, `roads.route(ax,az,bx,bz,'car'|'foot')`, `roads.at(edge,s)`, `roads.adj`, `roads.streetName(x,z)`, `rail`, `water`, `pois(kind)`, `nearestPoi`. Fertige Orte mit Koordinaten: `docs/recherche/orte.json`, Grundrisse der Wahrzeichen: `docs/recherche/wahrzeichen-grundrisse.json`.

### input
`down/pressed/released(a)`, `axis('x'|'y'|'throttle')`, `look {x,y}`, `wheel`, `label(a)`, `eat(a)`, Aktionen in `src/core/input.js` (`use` = F, `talk` = E, `jump` = Leertaste, `sprint`, `fire` = Maus links/X, `horn` = H, `camera` = C, `map` = M, `phone` = Tab, `pause` = Esc).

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
### sky: `hour (0..24), setHour(h), weather ('clear'|'cloudy'|'rain'|'fog'|'storm'|'snow'), setWeather(w), sunDir, night (0..1), wind {x,z}`
Räume und Dächer: `ctx.innen.add({x,z,w,d,rot | pts | x,z,r, y0,y1, offen?, hall?, dumpf?, hell?}) -> entfernen()`, `at(x,y,z) -> bool`, `an` (0..1, Kamera im Raum). Darin bleibt es trocken und schneefrei (`src/gfx/innen.js`).
### save: `get(k, voreinstellung), set(k, v), money, addMoney(n, grund)`; interact: `add({x,z,y?,r,label,key:'use'|'talk',enabled?,action}) -> entfernen()`; bus: `on, once, emit`.
Weitere Ereignisse: `play, pause, ready, minigame:start {id}, minigame:end {id, score, medal, failed}, money, settings, tile:buildings, collect {id}, story:step {id}, job:done {id}, vehicle:crash {v, force}`.
### gfx: `mat(name, {color,…})` aus `src/gfx/materials.js` für alle Alltagsmaterialien (geteilt, nie verändern).

## Wahrzeichen (`src/landmarks/<datei>.js`)

`export default { id, x, z, radius, build(ctx) -> { object3d, colliders?, update?(dt) } }`. `object3d` steht schon in Weltkoordinaten. Kollision über `ctx.world.addCollider` (Mauern als Kästen/Polygone mit y0/y1, begehbare Böden/Treppen mit `walkable`, Rampen mit `top(x,z)`), damit man hineingehen und hinaufsteigen kann, wo es vorgesehen ist. Geometrie nach Material zusammenfassen (`mergeGeometries`), höchstens ~15 Zeichenaufrufe und 60 000 Dreiecke je Wahrzeichen, Fern-Fassung ab 900 m. `src/landmarks/index.js` lädt alles per Glob, blendet nach Entfernung.

- `await ctx.landmarks.whenBuilt(id)` hängt und wirft nie: Es liefert den Eintrag. Gebaut ist er nur mit `built`; sonst steht `failed`/`fehler` darin oder nach 60 s `haengt`. Unbekannte Kennung: `null`. Also immer `if (e?.built)` prüfen.
- Steht ein Minispiel mit eigener Kulisse an derselben Stelle: `ctx.landmarks.beiSpiel((id) => id === 'minigolf', (weg) => …)` räumt beim Start und stellt nach Ende oder Abbruch zurück, bevor der Spieler wieder laufen darf. `ctx.landmarks.verbirg(object3d, ja)` blendet Wahrzeichen samt Fern-Fassung aus. Für Wahrzeichen aus dem Bausatz macht `kulisse()` in `lib-hundert.js` beides samt Kollision.
- `ctx.landmarks.bericht()` nennt offene Dateien, Fehlschläge und was gerade gebaut wird (für Tests).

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

### Nachtrag: geteilter Rechner
Alle Testbrowser (auch eigene Playwright-Skripte) laufen jetzt durch eine gemeinsame Warteschlange mit drei Plätzen. Ein Browser wird nach fünf Minuten geschlossen. Also: mehrere Prüfungen in einem Seitenaufruf bündeln, kurze Läufe, reine Logik lieber in Node ohne Browser prüfen.
