// Was Arbeit, Funde und Siegel bringen, alles an einer Stelle. Maßstab: rund 8 Euro je gespielte Minute, egal womit (Rechnung und Tabelle: docs/ARCHITEKTUR.md, „Geld“).
/** Kombo: weiter steigt der Lohn nicht. Eine saubere lange Schicht bringt doppelt so viel wie der erste Auftrag */
export const KOMBO = 2;
// Jobs: fest = Euro je Auftrag, km = Euro je Kilometer. Mal Kombo, Trinkgeld obendrauf.
export const LOHN = {
  taxi: { fest: 5, km: 7, laune: 3 },
  bus: { fest: 3, ein: .8, an: .3, plan: 2.5, runde: 15 },
  fluss: { fest: 4, km: 9 },
  rettung: { fest: 5, km: 3.7, sanft: 9 },
  paket: { rad: 3.5, radKm: 14, wagen: 3.5, wagenKm: 6, schwalbe: 4.5, schwalbeKm: 7, heil: 1.2, tour: 4, je: 1 },
  essen: { fest: 4.5, km: 7.5, heiss: 3, lau: 1 },
  abschlepp: { fest: 10, km: 9, heil: 7 },
  kehr: { fest: 5, m: .055, blank: 3 },
  zeitung: { fest: 1.5, km: 6.5, wurf: .5, tour: 2, je: .4 },
  tour: { fest: 2.5, km: 6, richtig: 2, serie: 3 },
};
/** Fundstücke: Euro je Stück, stufe = Zugabe bei so vielen Thesen, ganz = Zugabe für alle einer Art, weite = Euro je Meter neuer Bestweite */
export const FUND = { these: 4, tafel: 5, zwerg: 8, blick: 8, weite: .5, stufe: { 10: 15, 25: 40, 50: 80, 75: 120, 95: 300 }, ganz: { tafel: 120, zwerg: 100, schanze: 120, blick: 50 } };
/** Pfand: Euro je Fund, platz Funde in der Tasche, voll = Zugabe für die volle, pause = Sekunden, bis der nächste Fund liegt (hält den Stundenlohn im Maßstab) */
export const PFAND = { dosen: .5, beutel: 1.5, kasten: 3.1, platz: 12, voll: 3, pause: 9 };
/** Zettel (Löhne stehen bei den Zetteln selbst): jeder wievielte bringt geld obendrauf */
export const STEMPEL = { jeder: 5, geld: 20 };
/** Prämien in den Aufträgen: je Eins im Zeugnis, je geschafftem Ziel auf der Endkarte */
export const PRAEMIE = { eins: 8, ziel: 20 };
/** Siegelgeld je Erfolg. MEDAILLE: Aufschlag für die erste Medaille einer Stufe in einem Minispiel (Bronze, Silber, Gold; was runner.js zahlt, kommt dazu). REKORD: neue Bestleistung ohne neue Medaille */
export const SIEGEL = 10, MEDAILLE = [0, 9, 20, 34], REKORD = 4;
