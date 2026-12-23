// Adressen, Texte und Zahlen für "Wurf frei Haus" (paketbote). Wandpunkte und Richtungen aus public/data/buildings, werden beim Laden an der echten Wand eingemessen.
/** gelbe Briefkästen: wie viele, Punkte je Prospekt, Sekunden für die Kette */
export const KASTEN = { anzahl: 26, punkte: 40, kette: 8, sprueche: ['Direkt ins Altpapier.', 'Trotz Aufkleber.', 'Pizza-Flyer zugestellt.', 'Wieder ein Leser.'] };
export const DAUER = 150, KETTE_MAX = 16, WEIT = 27;
/** strasse, nr, Wandmitte x z, Richtung zur Straße nx nz, balkon, Ware, Fußmatte, Kundschaft */
export const ADRESSEN = [
  { strasse: 'Markt', nr: 5, x: 10.8, z: 35.5, nx: .17, nz: -.99, ware: 'Backformen', matte: 'Erst klingeln!', wer: { outfit: 'kellner', seed: 501 }, dank: ['Auf den Punkt!', 'Trinkgeld? Nächstes Mal.'] },
  { strasse: 'Collegienstraße', kurz: 'Collegienstr.', nr: 90, x: 93.3, z: 51.2, nx: .22, nz: -.98, balkon: 1, ware: 'Zwölf Paar Socken', matte: '', wer: { outfit: 'oma', seed: 502, female: true }, dank: ['Kind, du triffst ja!', 'Der Handballverein sucht noch!'] },
  { strasse: 'Collegienstraße', kurz: 'Collegienstr.', nr: 17, x: 198.4, z: 65.1, nx: -.23, nz: .97, ware: 'Kaffee, extra stark', matte: 'Bitte nicht werfen', wer: { outfit: 'student', seed: 503 }, dank: ['Die Hausarbeit war gestern fällig.', 'Du rettest mein Semester!'] },
  { strasse: 'Mittelstraße', kurz: 'Mittelstr.', nr: 51, x: 262.8, z: 63.6, nx: .23, nz: -.97, ware: 'Majoran, 5 Kilo', matte: 'Vorsicht, Stufe', wer: { outfit: 'koch', seed: 504 }, dank: ['Nu, das ging fix!', 'Die Suppe ist gerettet!'] },
  { strasse: 'Neustraße', nr: 13, x: 316.2, z: -41.8, nx: -.95, nz: -.32, balkon: 1, ware: 'Blockflöte', matte: '', wer: { outfit: 'musiker', seed: 505 }, dank: ['Genau im Takt!', 'Die Nachbarn werden weinen.'] },
  { strasse: 'Jüdenstraße', kurz: 'Jüdenstr.', nr: 28, x: 255.2, z: -85.7, nx: .02, nz: -1, ware: 'Aktenvernichter', matte: 'Keine Werbung', wer: { outfit: 'anzug', seed: 506 }, dank: ['Sie waren nie hier.', 'Das setze ich ab.'] },
  { strasse: 'Jüdenstraße', kurz: 'Jüdenstr.', nr: 8, x: 157.2, z: -87.9, nx: .11, nz: .99, balkon: 1, ware: 'Gebissreiniger', matte: '', wer: { outfit: 'opa', seed: 507 }, dank: ['Früher kam das zu Pferd.', 'Guter Arm! Meiner knackt nur.'] },
  { strasse: 'Bürgermeisterstraße', kurz: 'Bürgermeisterstr.', nr: 1, x: 69.1, z: -101.7, nx: 1, nz: -.06, ware: 'Dübel, 800 Stück', matte: 'Hier wohnt keiner', wer: { outfit: 'arbeiter', seed: 508 }, dank: ['Darauf wart ich seit Montag.', 'Ich wohn hier gar nicht. Danke!'] },
  { strasse: 'Juristenstraße', kurz: 'Juristenstr.', nr: 2, x: -73.8, z: -91.8, nx: 1, nz: -.1, balkon: 1, ware: 'Paragrafen, Band 3', matte: '', wer: { outfit: 'anzug', seed: 509, female: true }, dank: ['Zugestellt gemäß § 7. Danke!', 'Sie hören von mir. Lobend.'] },
  { strasse: 'Coswiger Straße', kurz: 'Coswiger Str.', nr: 30, x: -120.6, z: -48.6, nx: .12, nz: .99, ware: 'Eheringe', matte: 'Ja, ich will', wer: { outfit: 'braut', seed: 510, female: true }, dank: ['Die Ringe! Er wartet seit zehn!', 'Du kommst mit aufs Foto!'] },
  { strasse: 'Coswiger Straße', kurz: 'Coswiger Str.', nr: 22, x: -226.4, z: -37.2, nx: .09, nz: 1, ware: 'Quietscheente', matte: 'Schuhe aus!', wer: { outfit: 'kind', seed: 511 }, dank: ['Mama, die Post kann fliegen!', 'Noch mal! Noch mal!'] },
  { strasse: 'Schlossstraße', kurz: 'Schlossstr.', nr: 4, x: -119.4, z: 13.8, nx: .12, nz: -.99, ware: 'Selfie-Stick', matte: 'Willkommen, na ja', wer: { outfit: 'tourist', seed: 512 }, dank: ['Kannst du das noch mal machen? Hab nicht gefilmt.', 'Fünf Sterne!'] },
];
export const WARE = { huhn: 'Huhn, lebend', kugel: 'Bowlingkugel', tinte: 'Tintenfässer', tinteErsatz: 'Kugelschreiber (Ersatz)', kugelErsatz: 'Tischtennisball (Ersatz)' };
/** Schlafplätze der Dackel */
export const HUNDE = [{ x: 146, z: 57, h: 1.2, fell: '#8a4f2a', dunkel: '#5c3218', name: 'Waldi' }, { x: 206, z: -88, h: -1.6, fell: '#2b2522', dunkel: '#a0642f', name: 'Käthchen' }, { x: -160, z: -40.5, h: 1.5, fell: '#c18a4c', dunkel: '#8a5a2a', name: 'Doktor Martin' }, { x: -78, z: 13, h: -1.4, fell: '#6d4a35', dunkel: '#3c2619', name: 'Bruno' }];
export const PASSANTEN = [{ outfit: 'tourist', seed: 601 }, { outfit: 'alltag', seed: 602, female: true }, { outfit: 'anzug', seed: 603 }, { outfit: 'oma', seed: 604, female: true }, { outfit: 'luther', seed: 605 }, { outfit: 'student', seed: 606 }, { outfit: 'alltag', seed: 607 }, { outfit: 'moench', seed: 608 }, { outfit: 'sport', seed: 609, female: true }];
export const SPRUECHE = {
  weg: ['Ey!', 'Huch!', 'Radweg!', 'Mensch, Kinder!', 'Geht’s noch?', 'Hui!', 'War das ’n Huhn?'], um: ['Autsch!', 'Ich lag hier schon.', 'Schöne Aussicht.', 'Das gibt ’n Leserbrief!'], luther: ['Hier steh ich. Stand ich.', 'Das wird These 97!'], klingel: ['Ja doch!', 'Bin ja schon weg!', 'Immer mit der Ruhe!'], getroffen: ['Aua! Äh, danke?', 'Ist das für mich?', 'Unterschreib ich nicht!'],
  daneben: [['Daneben.', 'Neues Paket kommt. Woher? Frag nicht.'], ['Knapp vorbei.', 'Offiziell: „Beim Nachbarn abgegeben“.'], ['Danebengeworfen.', 'Sie waren leider nicht zu Hause.'], ['Daneben.', 'Die Rillen im Pflaster waren schuld.']],
  cafe: ['Terrasse geräumt.', 'War reserviert.', 'Ein Kännchen, umgekippt.', 'Zahlen, bitte!'],
  scheibe: ['Klirr. Das war offen.', 'Klirr. Lüften ist gesund.'], ladung: ['Paket über Bord!', 'Dreh um oder tu so, als wär nix.'],
  huhn: ['Gack.', 'Gack?', 'Gaaack!', 'Bock. Bock bock.', 'Gack (vorwurfsvoll).'], bolle: ['Einbahnstraße! Fuffzich!', 'Falsche Richtung! Auch fürs Huhn!'], bolleOk: ['Bezahlt ist bezahlt.', 'Mahlzeit.'],
};
