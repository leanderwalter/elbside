// Fingerbedienung der Minispiele, eine Zeile je Spiel. Gelesen von touch.js (Knöpfe) und anleitung.js (Startkarte: Tasten in der Sprache des Geräts).
// k:     Knöpfe [Aktion oder Tastencode, Beschriftung, 'links' für den linken Daumen]. Hat ein Spiel ein eigenes Feld touch, gilt dessen Liste. Bindestrich = erlaubter Umbruch.
// stick: 'voll' (beide Achsen), 'lenk' (nur links/rechts), false (kein Stick)
// bild:  was ein Finger auf dem Bild tut: 'maus' = Maus mit gedrückter Taste, 'zeig' = nur zeigen, 'blick' = umsehen (Voreinstellung)
// zahl:  das Spiel fragt einzelne Richtungen ab (pressed('left')): der Stick meldet sie zusätzlich als Tasten
// gas:   am Gamepad sind W und S hier RT und LT. klick: „Maus" in der Anleitung meint die Taste, nicht das Zeigen
// satz: [Stelle im Satz, { pad, finger }]: was für diese Geräte anders heißen muss
// tast, pad, finger: Text der Anleitung -> Ersatz für dieses Gerät, null = Zeile weglassen. klein, kleinDazu: dasselbe und zusätzliche Zeilen für den kleinen Controller ohne Sticks (Belegung je Spiel: core/klein-pad.js)
export const SPIELE = {
  angeln: { k: [['jump', 'Wurf, Kurbel'], ['back', 'Schnur geben'], ['camera', 'Fang-buch'], ['talk', 'Köder']], stick: 'voll', zahl: 1, bild: 'zeig', satz: [['Am Fisch gibt S Schnur', { pad: 'Am Fisch gibt Stick ↓ Schnur', finger: 'Am Fisch lockert „Schnur geben“ den Zug' }]] },
  apfelernte: { k: [['jump', 'Rütteln'], ['talk', 'Korb werfen']], stick: 'voll', klick: 1 },
  armbrust: { stick: 'voll', bild: 'maus', pad: { Maus: 'Stick' }, finger: { Maus: 'Finger ziehen' } },
  ausfahrt: { k: [['gas', 'Gas'], ['rueck', 'Bremse'], ['jump', 'Drift'], ['sprint', 'Klein machen'], ['horn', 'Hupe']], stick: 'lenk', gas: 1, pad: { 'W A S D': 'Stick, RT, LT' }, finger: { 'W A S D': 'Stick, Gas, Bremse' } },
  ballon: { k: [['jump', 'Brenner'], ['sprint', 'Ventil'], ['use', 'Post ab'], ['talk', 'Anderes Ziel'], ['camera', 'Blick runter'], ['horn', 'Hupe']], stick: 'lenk' },
  basketball: { k: [['jump', 'Wurf']], stick: 'voll', klick: 1 },
  biber: { k: [['use', 'Nagen'], ['sprint', 'Tauchen'], ['jump', 'Klatscher']], stick: 'voll', klick: 1 },
  bootsrennen: { stick: 'voll', gas: 1 },
  boule: { k: [['jump', 'Wurf'], ['sprint', 'Schießen']], stick: 'voll', zahl: 1, bild: 'zeig', klein: { 'Maus / ← →': 'Steuerkreuz ←→', 'A D': 'L / R' }, pad: { 'Maus / ← →': 'Stick rechts' }, finger: { 'Maus / ← →': 'Finger ziehen' } },
  broetchen: { k: [['talk', 'Klatschen']], stick: false, bild: 'maus', pad: { Maus: 'Stick + A', Halten: 'A halten', 'WASD + Leertaste': null }, finger: { Maus: 'Antippen', 'WASD + Leertaste': null } },
  dosen: { k: [], stick: false, bild: 'maus', finger: { 'Maus · WASD': 'Finger ziehen', 'Maus links · Leertaste': 'Finger halten' } },
  draisine: { k: [['right', 'Ziehen'], ['left', 'Drücken', 'links'], ['jump', 'Kohle'], ['fwd', 'Weiche'], ['back', 'Bremse', 'links'], ['talk', 'Pfeifen']], stick: false, klein: { 'A / D': 'L / R' } },
  druckerei: { k: [['jump', 'Bengel'], ['talk', 'Bogen ab'], ['yawL', 'Farbe']], stick: false, bild: 'maus', finger: { 'W / S': 'Finger kreisen', 'A / D': 'Presse antippen' } },
  feuerwehr: { k: [['aim', 'Sprüh-strahl'], ['use', 'Hydrant, Leiter'], ['talk', 'Ronny'], ['camera', 'Wärme-bild'], ['sprint', 'Rennen']], stick: 'voll', bild: 'maus', finger: { 'Maus links': 'Finger halten' }, kleinDazu: [['Steuerkreuz', 'Beim Spritzen zielst du damit. Mit L zielst du ohne Wasser']] },
  flunky: { k: [['jump', 'Wurf']], stick: 'voll', bild: 'zeig', klein: { 'Maus / ← →': 'Steuerkreuz ←→' }, pad: { 'Maus / ← →': 'Stick ←→', 'Leertaste / Maus links': 'A' }, finger: { 'Maus / ← →': 'Finger, Stick', 'Leertaste / Maus links': 'Knopf rechts', Leertaste: 'Knopf rechts' } }, // Aufschrift des Knopfs wechselt im Spiel (spec.touch)
  glocken: { k: [], stick: false, roh: 1, tast: { Gamepad: null, Finger: null }, pad: { 'A S D F, später J K': '← ↑ → X Y B', Gamepad: null }, finger: { 'A S D F, später J K': 'Seil antippen', Leertaste: 'Bildrand', Finger: null, Gamepad: null } },
  hafenkran: { k: [['use', 'Los-lassen'], ['up', 'Haken hoch'], ['downw', 'Haken runter'], ['camera', 'Seiten-blick']], stick: 'voll', pad: { 'Leertaste / Shift': 'RB / LB' }, finger: { 'Leertaste / Shift': 'Haken hoch / runter' } },
  helikopter: { stick: 'voll', hub: 1, bild: 'blick', pad: { 'Leertaste / Shift': 'RT / LT', F: 'Y' } },
  hochzeit: { k: [['jump', 'Fest-halten'], ['sprint', 'Rennen']], stick: 'voll' },
  kaercher: { stick: 'voll', bild: 'maus', klein: { 'Maus + links': 'Steuerkreuz + A', 'A / D, W / S': 'L + Steuerkreuz', 'Rechte Maustaste': 'X' }, pad: { 'Maus + links': 'Stick rechts + RT', '1 2 3 / Mausrad': 'RB' }, finger: { 'Maus + links': 'Finger ziehen', '1 2 3 / Mausrad': 'Düse', 'Rechte Maustaste': 'Schmutzbrille' } },
  laternen: { k: [['use', 'Anzünden'], ['sprint', 'Rennen'], ['jump', 'Singen']], stick: 'voll', pad: { 'WASD + Maus': 'Beide Sticks' }, finger: { 'WASD + Maus': 'Stick, rechts wischen', 'F / Leertaste': 'Anzünden' } },
  luftrennen: { k: [['jump', 'Hoch'], ['sprint', 'Runter'], ['yawL', 'Kippen links'], ['yawR', 'Kippen rechts'], ['fwd', 'Lach-gas'], ['back', 'Bremse'], ['camera', 'Kamera']], stick: 'lenk', gas: 1, klein: { '↑ ↓': null }, kleinDazu: [['Steuerkreuz ↓ / ↑', 'Hochziehen, runterdrücken']], pad: { '↑ ↓': 'Stick ↑↓' }, finger: { '↑ ↓': null, 'Q E': 'Kippen' } },
  minigolf: { k: [['jump', 'Schlag'], ['camera', 'Von oben'], ['sprint', 'Fein zielen']], stick: 'voll', bild: 'zeig', pad: { 'Maus / A D': 'Stick' }, finger: { 'Maus / A D': 'Finger, Stick' } },
  paketbote: { k: [['fire', 'Wurf'], ['sprint', 'Volle Pulle'], ['jump', 'Klingel']], stick: 'voll', klick: 1, klein: { WASD: 'A / B, Steuerkreuz' } },
  parkplatz: { k: [], stick: false, bild: 'zeig', roh: 1, pad: { Maus: null, 'Z / R': 'B / R3', T: 'X', H: 'L3' }, finger: { Maus: 'Finger', WASD: null, 'Q / E': null, 'Z / R': 'Knöpfe unten', T: null, H: null } },
  rasen: { k: [['jump', 'Heck rum'], ['sprint', 'Mähwerk hoch']], stick: 'voll' },
  reisegruppe: { k: [['jump', 'Pfeifen'], ['sprint', 'Rennen']], stick: 'voll' },
  rudern: { k: [['jump', 'Durch-ziehen'], ['sprint', 'Zehn Schläge']], stick: 'voll' },
  sandsaecke: { k: [['jump', 'Sack legen'], ['fire', 'Sack werfen'], ['talk', 'Kette rufen'], ['sprint', 'Rennen']], stick: 'voll', klick: 1 },
  schwan: { k: [['sprint', 'Spurt'], ['jump', 'Köder']], stick: 'voll', klein: { 'W A S D': 'A / B, Steuerkreuz' } },
  seifenkiste: { k: [['right', 'Rechts'], ['left', 'Links', 'links'], ['jump', 'Auf-springen'], ['fwd', 'Ducken'], ['back', 'Bremse', 'links']], stick: false },
  simsontrial: { k: [['fwd', 'Gas'], ['back', 'Bremse'], ['jump', 'Hüpfer'], ['use', 'Zur Fahne'], ['horn', 'Hupe']], stick: 'lenk', gas: 1 },
  skat: { k: [['talk', 'Prost'], ['horn', 'Tipps']], stick: false, bild: 'maus', pad: { 'Maus / ← →': 'Stick ←→', 'Klick / Leertaste': 'A' }, finger: { 'Maus / ← →': 'Antippen', 'Klick / Leertaste': 'Noch mal tippen' } },
  steine: { k: [['jump', 'Kraft, Hopp!'], ['talk', 'Anderer Stein']], stick: 'voll', zahl: 1, bild: 'maus', pad: { Maus: null }, finger: { Maus: 'Finger' }, satz: [['Oder so: halten', { pad: 'Halten', finger: 'Oder so: halten' }]] },
  strassenrennen: { k: [['fwd', 'Gas'], ['back', 'Bremse'], ['jump', 'Drift'], ['sprint', 'Schub'], ['use', 'Zurück'], ['horn', 'Hupe'], ['camera', 'Kamera'], ['yawL', 'Rück-blick']], stick: 'lenk', zahl: 1, gas: 1 },
  stunt: { k: [['fwd', 'Gas'], ['jump', 'Sprung, Türen'], ['sprint', 'Zündung']], stick: 'voll', gas: 1, pad: { 'W A D': 'RT, Stick' }, finger: { 'W A D': 'Gas, Stick', 'W S A D': 'Stick' } },
  thesen: { k: [], stick: false, bild: 'maus', finger: { 'Maus / WASD': 'Finger ziehen', 'Maus links / Leertaste': 'Finger halten' } },
  tintenfass: { k: [['sprint', 'Ruhige Hand']], stick: false, bild: 'maus', finger: { 'Maus · WASD': 'Finger ziehen', 'Maus links · Leertaste': 'Finger halten' } },
  tennis: { k: [['jump', 'Top-spin'], ['talk', 'Slice'], ['use', 'Volles Rohr']], stick: 'voll', pad: { 'W A S D': 'Stick' }, klein: { 'W A S D': 'Steuerkreuz' }, finger: { 'W A S D': 'Stick' }, satz: [['Mit S zusammen', { pad: 'Mit Stick ↓ zusammen', finger: 'Mit Stick ↓ zusammen' }]] },
  tischtennis: { k: [['jump', 'Top-spin'], ['talk', 'Slice'], ['use', 'Schmet-tern']], stick: 'voll' },
  torwand: { k: [], stick: false, bild: 'zeig', pad: { Maus: null, '← ↑ ↓ →': 'Stick, LB, RB' }, finger: { Maus: 'Finger', '← ↑ ↓ →': null, Leertaste: null } },
  turmspringen: { k: [['jump', 'Anlauf, Absprung']], stick: 'voll' },
  turmsprung: { k: [['jump', 'Absprung, Schirm']], stick: 'voll' },
  wichteltour: { k: [['gas', 'Gas'], ['rueck', 'Bremse'], ['fire', 'Wurf'], ['sprint', 'Klein machen'], ['jump', 'Drift']], stick: 'lenk', gas: 1, pad: { WASD: 'Stick, RT, LT', 'Maus links / X': 'X' }, finger: { WASD: 'Stick, Gas, Bremse', 'Maus links / X': 'Wurf' } },
  wikingerschach: { k: [['jump', 'Wurf'], ['sprint', 'Über-schlag']], stick: 'voll', bild: 'zeig', pad: { 'Maus / ← →': 'Stick rechts' }, finger: { 'Maus / ← →': 'Finger ziehen' } },
  zielspringen: { k: [['jump', 'Raus, Schirm'], ['sprint', 'Sturz']], stick: 'voll' },
  zugdach: { k: [['jump', 'Springen'], ['fwd', 'Rennen'], ['back', 'Ducken']], stick: 'lenk' },
};
/** Knöpfe eines Spiels: eigenes Feld touch zuerst, sonst die Tabelle; null = Tabelle kennt das Spiel nicht */
export const knoepfe = (spec) => Array.isArray(spec.touch) ? spec.touch : SPIELE[spec.id]?.k ?? null;
