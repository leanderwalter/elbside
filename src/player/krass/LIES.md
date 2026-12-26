# Grobe Waffen

Kennwerte in `../waffen-arten.js` (art 'krass'), Umriss in `../waffen-anzeige.js` (BILD, 120 x 48, Lauf nach rechts), Klänge in `src/audio/waffen-klang-*.js`.

- `<id>-bau.js`: `export default () => ({ fest: [...], zug?, mag?, lauf: [x, y, z] m, auswurf, hub })`, gebaut mit `profil, klotz, rolle, FARBE` aus `../waffe-bild.js` wie in `../waffen-modelle.js` (dort steht das Achsensystem). Listen zurückgeben, `fertig()` ruft waffen-modelle auf.
- `<id>.js`: `export default class { constructor(ctx, waffe) }`, geladen erst, wenn man die Waffe besitzt.
  - `schuss({ von, nach, richtung, H, A, p, v })` ein Schuss. Takt, Magazin, Streuung, Rückstoß, Alarm bei Passanten hat waffe.js schon erledigt. von = Mündung, nach = Punkt in der Bildmitte, H = Treffer laut `_ziel` ({art, ped, v, t, stoff, nx, ny, nz}), p = Ort der Figur, v = Fahrzeug im Sattel. Vektoren sind geliehen: kopieren, was länger lebt.
  - `vor(dt, ab)` jedes Bild, solange sie in der Hand ist; ab = Abzug gedrückt und Schuss da. `false` = noch nicht schießen (Anlaufen).
  - `aktiv` (Getter) und `update(dt)`: läuft auch weiter, wenn sie weggesteckt ist, solange noch etwas fliegt oder brennt.
  - `weg()` weggesteckt oder gewechselt (Dauertöne aus!). `leer()` Minispiel, Geschichte oder Mission beginnt: alles sofort weg.
- `lib*.js` sind gemeinsame Helfer, keine Waffen.
