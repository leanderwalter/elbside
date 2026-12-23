# Die 96. These (Story-Modus)

Ton: warm, trocken, schnell. Kurze Sätze, echte Alltagssprache, leichte mitteldeutsche Färbung bei Käthe und Bolle ("nu", "ne", "Mensch, Kinder"). Kein Klamauk über Glauben, keine echten lebenden Personen, keine echten Firmen als Bösewichte. Religion und Judenverfolgung werden nie als Witz benutzt.

## Figuren (alle erfunden)

| id | Name | Wer | Aussehen (people.make) |
|---|---|---|---|
| kaethe | Käthe Bornemann, 78 | Großtante, Imbiss „Käthes Eck" am Markt, fährt Schwalbe, braute früher Bier | outfit oma, seed 11 |
| jona | Jona Krüger, 24 | Druckerlehrling im Cranach-Hof, redet schnell | outfit alltag, seed 22 |
| philine | Philine Schwarzer, 36 | Historikerin an der Leucorea, weiß alles, schläft nie | outfit anzug, female, seed 33 |
| tetzlaff | Dr. Gernot Tetzlaff, 52 | „Ablass 2.0": App, die Parksünden gegen Geld vergibt; Sportwagen; eitel, nicht böse | outfit anzug, seed 44 |
| rike | Rike Anker, 41 | Kapitänin der „MS Katharina" | outfit kapitaen, female, seed 55 |
| bolle | Polizeihauptmeister Bolle, 58 | gemütlich, isst immer | outfit polizei, seed 66 |
| martin | Martin | der Schwan vom Schwanenteich. Klaut alles aus Papier | Tier |
| du | Spielfigur | zieht für einen Sommer zu Käthe | outfit alltag, seed 1 |

## Handlung in 8 Kapiteln (je 6 bis 12 Minuten, jedes zeigt eine neue Spielmöglichkeit)

1. **Ankunft**: Hauptbahnhof, Koffer kaputt, E-Scooter/zu Fuß zum Markt. Käthe. Schwalbe fahren lernen (Fahrzeugtyp `schwalbe`). Minispiel `broetchen`. Belohnung: Käthes Schwalbe gehört dir.
2. **Der Fund**: Im Cranach-Hof hinter einer Wand liegt ein Blatt: eine 96. These. Minispiel `druckerei` (Plakate fürs Fest). Philine prüft das Blatt, man darf nur den Anfang lesen: „96. Man soll …". Nachts ist es weg.
3. **Spur der Tinte**: Fußspuren aus Druckertinte durch die Altstadt, Zeugen befragen, `reisegruppe` als Tarnung, alles deutet auf Tetzlaff.
4. **Auf der Elbe**: Tetzlaff flieht scheinbar mit dem Boot. Rike hilft. Verfolgung, `bootsrennen`. Im Koffer sind nur Parkscheine.
5. **Ablass 2.0**: Tetzlaff will das Fest kaufen, falls das Blatt nicht auftaucht. Wette: `strassenrennen` um die Wallanlagen. Er verliert, hilft widerwillig mit.
6. **Von oben**: Turm der Schlosskirche hinauf, Fernrohr: ein Schwan mit Papier im Schnabel. `turmsprung`, dann mit dem Doppeldecker hinterher.
7. **Das Nest**: Gewitter, die Elbe steigt. `sandsaecke`. Mit dem Boot zur Schwaneninsel, Tausch: Zeitung gegen These.
8. **Luthers Hochzeit**: Stadtfest. `thesen`: Die 96. wird angeschlagen, gelesen wird sie erst danach auf der Bühne: „96. Man soll auch mal feiern." `glocken` (in der Geschichte ein Lied), Umzug, Ballonfahrt zum Abspann.

Nebenrolle durch alle Kapitel: Martin der Schwan ist in jeder Szene irgendwo im Hintergrund zu sehen, mit Papier im Schnabel (Kapitel 1 klaut er deine Fahrkarte).

## Kapitel-Skripte (`src/story/kapitel/k1.js` … `k8.js`)

```js
export default { id: 'k1', title: { de: 'Ankunft' }, teaser: { de: '…' }, start: { x, z, heading, hour: 10, weather: 'clear' },
  async run(s) {
    await s.step('bahnhof', async () => { ... });   // fertige Schritte werden gespeichert und beim Fortsetzen übersprungen
  } };
```
`s` stellt `src/story/story.js`: `s.ctx`, `s.step(id, fn)`, `s.npc(id, {x,z,heading,anim}) -> Figur` (bleibt bis Kapitelende, zweimaliger Aufruf versetzt sie), `s.say(id|name, text)` (Untertitel, wartet), `s.talk(id, [zeilen], {options})` (Dialog mit Blickkontakt, gibt Auswahl zurück), `s.approach(id, text)` (warten, bis man die Figur anspricht), `s.goto({x,z,r,label,vehicle?})` (Ziel mit Marke, Route), `s.vehicle(type,{x,z,heading,label})` (hinstellen, auf Einsteigen warten), `s.game(id, {medal: 0..3, again: true})`, `s.collect([{x,z,y?,label,mesh?}], text)`, `s.until(fn, {timeout})`, `s.wait(sek)`, `s.objective(text)`, `s.cut([{pos:[x,y,z], look:[x,y,z], ms, name, text}])` (Kamerafahrt mit Balken), `s.move(id, [{x,z}...], {speed})`, `s.chase({...})`, `s.fade(bool)`, `s.hour(h)`, `s.weather(w)`, `s.spawn(obj3d)`, `s.swan({x,y,z,heading,path?})`, `s.reward({money, vehicle, text})`, `s.fail(text)` (Schritt neu starten). Alles, was `s` anlegt, räumt es am Ende auf.
