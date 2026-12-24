// Wichteltour: Strecke, Ziele, Schneemänner, Texte. Orte in Weltmetern (x Ost, z Süd), an echten Hauswänden der Altstadt.
/** Wegpunkte für plane() aus ausfahrt-strecke.js: Markt, Schlossstraße, Schlossplatz, Coswiger und Jüdenstraße, am Chor der Stadtkirche vorbei, Collegienstraße, Markt */
export const STRECKE = { id: 'wichteltour', punkte: [[-8, 24], [-57, 14], [-190, 5], [-325, -1], [-335, -14], [-325, -26], [-190, -40], [-75, -50.5], [-45, -55], [-20, -59.5], [5, -63.5], [22, -66.5], [50, -70], [75, -73], [122, -77], [122.5, -40], [122, 0], [146, 30], [148, 50], [90, 45], [20, 30.5], [3, 27]], fuss: true, preis: { 9: 1.2, 8: 1.2 } };
/** Startplatz am Rand der Straße, rechts neben dem Tor zum Weihnachtsmarkt (das bleibt frei); dahinter steht Käthes Schlitten */
export const ORT = { x: 2.6, z: 23.3, heading: 1.37 };
/** [Art, x, z] ungefähr an der Wand, das Spiel sucht die Wand selbst. bolle: Standplatz des Streifenwagens [.., heading]. huette: Bretterhütte mit Schornstein, dazu Blickrichtung (Front) */
export const ZIELE = [
  ['tuer', -38.81, 25.78], ['tuer', -79.64, 2.68], ['balkon', -105.64, 15.09], ['tuer', -123.6, -2.8], ['tuer', -141.23, 11.87], ['balkon', -157.5, -6.2], ['tuer', -176.9, 9.4], ['tuer', -191.74, -8.35],
  ['balkon', -228.23, 4.4], ['tuer', -244.52, -8.46], ['tuer', -260.55, -7.14], ['tuer', -280.34, 7.01], ['schlot', -303.3, -9.55], ['tuer', -317.4, 2.8], ['bolle', -335.2, -12.5, 3.1],
  ['schlot', -300.5, -19.1], ['tuer', -286.98, -32.62], ['balkon', -267.5, -20.1], ['tuer', -251.3, -34.6], ['tuer', -230.02, -23.02],
  ['tuer', -211.54, -38.71], ['balkon', -195.65, -40.08], ['tuer', -174.3, -29.98], ['tuer', -151.93, -45.34], ['tuer', -126.68, -34.44], ['balkon', -108.12, -50.22], ['tuer', -86.54, -36.68],
  ['tuer', -33.86, -63.34], ['balkon', -10.04, -66.38], ['tuer', 13.73, -69.73], ['tuer', 27.7, -60], ['tuer', 45.56, -74.33], ['tuer', 62.94, -66.05], ['balkon', 81.63, -78.24], ['bolle', 101.5, -65.8, -1.5],
  ['tuer', 128.05, -62], ['huette', 114.2, -47, -1.57], ['tuer', 128.77, -39.6], ['balkon', 128.27, -19.37], ['huette', 114.6, -10.5, -1.57], ['tuer', 127.6, 1.5],
  ['tuer', 157.9, 44.5], ['tuer', 109.87, 54.93], ['tuer', 100.34, 38.55], ['balkon', 84.71, 35.74], ['tuer', 74.27, 46.73], ['tuer', 57.36, 29.82], ['tuer', 42.29, 43.26], ['tuer', 26.86, 39.26],
];
/** Schneemänner als Kegel: [x, z ungefähr auf der Strecke, Reihen, ist einer echt?] */
export const MAENNER = [[-206, -1.5, 3, false], [-66, -50, 4, false], [122, 9, 3, true]];
/** ab hier (Ort) wird Martin frech */
export const MARTIN_BEI = [-222, -30];
export const WER = [{ outfit: 'winter', female: true, seed: 901, age: 34 }, { outfit: 'oma', female: true, seed: 902, age: 74 }, { outfit: 'winter', seed: 903, age: 45 }, { outfit: 'opa', seed: 904, age: 71 }];

export const SPRUCH = {
  tuer: ['Klingeln kann er nicht, aber werfen.', 'Mutti, es hat gerumst!', 'Päckchen da. Tür noch dran. Danke!', 'Vor der Tür und nicht beim Nachbarn. Wunder gibt es.', 'Das ist ja schwerer als mein Mann.', 'Schleife sitzt sogar noch.'],
  balkon: ['Gefangen! Mit links!', 'Schon wieder ein Schal. Wie schön.', 'Weihnachtsmann, du hast abgenommen!', 'Zweiter Stock wäre mir lieber gewesen. Nein, Spaß.', 'Hach. Und so gut gezielt.', 'Fang ich seit 1974. Das erste Mal.'],
  schlot: ['Plopp. Zustellung nach alter Schule.', 'Hoffentlich ist das Feuer aus.', 'So macht man das. Seit Jahrhunderten.', 'Riecht gleich nach Marzipan.'],
  bolle: ['Anhalten, Polizei! Ach. Stollen. Weiterfahren.', 'Schon wieder Sie. Schon wieder Stollen. Ich halte Sie jetzt öfter an.'],
  bolleLeer: ['Bolle hatte das Fenster extra offen.', 'Bolle guckt traurig in den Schnee.'],
  frueh: ['Zu früh!'], spaet: ['Zu spät!'], leer: ['Für die Spatzen.', 'Schneewehe beschenkt.', 'Da wohnt keiner.'],
  strike: [['Alle umgelegt!', 'Morgen stehen sie wieder. Kinder sind zäh.'], ['Abgeräumt!', 'Zehn Möhren. Das gibt Suppe.'], ['Strike!', 'Fünf umgefahren, einer umgezogen.']],
  echt: ['Der hat Beine!', 'Herr Krause vom Theaterverein. Er probt nur.'],
  riss: { zeit: 'Kette kalt geworden', wurf: 'Kette gerissen', sturz: 'Kette im Schnee' },
  sturz: ['Weich gefallen. Schnee ist kostenlos.', 'Kurz den Boden geprüft: glatt.', 'Die Päckchen sagen, es war Absicht.'],
};
