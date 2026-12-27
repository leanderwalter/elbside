// Bauplan der Hundertwasserschule: Etagen, Achsen, Räume, Türen. Nur Daten und Rechnen, kein three.js. Alle Teile (Rohbau, Räume, Leben, Außenbau) fragen hier, niemand schreibt eigene Maße.
// Örtliches System wie in hundertwasserschule.js: x nach Osten, z nach Süden, y = Welthöhe. Grundlage: Typenbau Erfurt TS 69 als Doppelschule (Geschoss 3,30 m, Achsen 7,2 | 3 | 7,2 | 7,2 | 3 | 3 | 3 | 7,2 | 7,2 | 3 | 7,2),
// abgeglichen mit den Außenmaßen. Belegt: Typ, Geschosse, Etagenfarben (Themen), Baumräume, Aula „im Zentrum“, Fachräume. Frei gewählt: genaue Raumbelegung, Reihenfolge der Farben, durchgehende Hofflure auf allen Etagen.

/** Fertigfußboden je Etage. 0 Untergeschoss, 1 Erdgeschoss, 2 bis 4 Obergeschosse (4 nur Flügel), 5 Türme, 6 offene Loggia im Westturm */
export const Y = [11.3, 14.6, 17.9, 21.2, 24.5, 27.8, 31.1], GESCHOSS = 3.3, LICHT = 2.98, DECKE = .3, EINGANG = 12.95; // EINGANG: Zwischenpodest hinter Süd- und Nordtür, halb zwischen 0 und 1
// Farben zurückgenommen wie in einer gewöhnlichen Schule: oben weißer Rauputz, unten ein matter Sockel mit gerader Kante, ruhige Türen und Böden
export const ETAGE = [
  { id: 0, name: 'Untergeschoss', thema: 'Erde', sockel: '#a3a89a', streifen: '#8b917f', tuer: '#4a5a50', boden: '#807e79', nr: 0 },
  { id: 1, name: 'Erdgeschoss', thema: 'Sonne', sockel: '#c6b899', streifen: '#aa9b80', tuer: '#3f6b52', boden: '#7e7b75', nr: 1 },
  { id: 2, name: '1. Obergeschoss', thema: 'Feuer', sockel: '#bcaaa0', streifen: '#a08f85', tuer: '#8a7a58', boden: '#bfae88', nr: 2 },
  { id: 3, name: '2. Obergeschoss', thema: 'Wasser', sockel: '#9fb0bf', streifen: '#8295a8', tuer: '#465c7d', boden: '#7f8d9c', nr: 3 },
  { id: 4, name: '3. Obergeschoss', thema: 'Regenbogen', sockel: '#aea6b3', streifen: '#958c9c', tuer: '#5c5268', boden: '#c2b495', nr: 4 },
  { id: 5, name: 'Turm', thema: 'Luft', sockel: '#dcdedd', streifen: '#c3c7c8', tuer: '#465c7d', boden: '#a8977a', nr: 5 },
];
/** Trennwände (Mitten) der Flügel und Achsnamen dazwischen */
export const AX = [-28.25, -21.06, -18.06, -10.86, -3.66, -.66, 2.35, 5.35, 12.55, 19.75, 22.75, 29.9], ACHSE = ['A', 'T1', 'B', 'C', 'm1', 'T2', 'm2', 'D', 'E', 'T3', 'F'];
export const DW = .2; // Innenwand
/** lichte Tiefen der Flügel: Außenwand innen, Flurwand (Mitte), Hofwand innen */
export const SUED = { aussen: 31.01, flur: 26.37, hof: 23.88, s: 1 }, NORD = { aussen: -31.15, flur: -26.5, hof: -24.03, s: -1 };
/** Mittelbau: Wandmitten. Flur x -0.64..2.36 durchgehend, westlich davon Treppen und Nebenräume */
export const MX = [-14.42, -3.64, -.64, 2.36, 13.08], MZ = [14.16, 7.1, -.1, -7.3, -14.33];
/** Verbinder (drei Etagen 0..3): x innen, z innen */
export const VERB = { x0: -3.29, x1: 1.99, sued: [14.5, 23.88], nord: [-24.03, -14.67] };

/** Treppenhäuser. lauf: Achse der Läufe ('z'), Podest am Geschoss auf der Seite `an`, Zwischenpodest gegenüber (1,2 m tief, halbe Höhe). x0..x1, z0..z1 licht. von..bis = Etagen */
export const TREPPE = [
  { id: 'ST1', trakt: 'S', achse: 'T1', x0: -20.96, x1: -18.16, z0: 26.49, z1: 31.01, an: 'z0', von: 0, bis: 6, dach: 'weiter durch den Ziegelturm aufs Dach des Westturms (34,63)' },
  { id: 'ST2', trakt: 'S', achse: 'T2', x0: -.56, x1: 2.25, z0: 26.49, z1: 31.01, an: 'z0', von: 0, bis: 5, eingang: true, dach: 'Kuppel: Tür nach Norden aufs Flügeldach (28,09)' },
  { id: 'ST3', trakt: 'S', achse: 'T3', x0: 19.85, x1: 22.65, z0: 26.49, z1: 31.01, an: 'z0', von: 0, bis: 4 },
  { id: 'NT1', trakt: 'N', achse: 'T1', x0: -20.96, x1: -18.16, z0: -31.15, z1: -26.62, an: 'z1', von: 0, bis: 5, dach: 'Tür nach Osten/Süden aufs Flügeldach' },
  { id: 'NT2', trakt: 'N', achse: 'T2', x0: -.56, x1: 2.25, z0: -31.15, z1: -26.62, an: 'z1', von: 0, bis: 5, eingang: true, dach: 'weiter zur Sternwarte (30,33)' },
  { id: 'NT3', trakt: 'N', achse: 'T3', x0: 19.85, x1: 22.65, z0: -31.15, z1: -26.62, an: 'z1', von: 0, bis: 5 },
  { id: 'MS', trakt: 'M', x0: -3.54, x1: -.74, z0: 7.2, z1: 14.06, an: 'z0', von: 0, bis: 3 }, // die ersten 1,9 m am Podest sind Durchgang vom Flur zur Tür von W1
  { id: 'MN', trakt: 'M', x0: -3.54, x1: -.74, z0: -14.23, z1: -7.4, an: 'z1', von: 0, bis: 3 },
];

/** Türen von außen: x, z in der Fassade, y Schwelle, Blick nach außen (heading örtlich), Breite, Höhe */
export const AUSSENTUER = [
  { id: 'sued', x: 1, z: 31.35, y: EINGANG, b: 1.9, h: 2.5, n: [0, 1], haupt: true },
  { id: 'nord', x: .85, z: -31.49, y: EINGANG, b: 2.1, h: 2.4, n: [0, -1], haupt: true },
  { id: 'hof_no', x: 20.6, z: -23.69, y: Y[1], b: 1.2, h: 2.2, n: [0, 1] }, // Ziegeltreppe am Nordostturm steht schon
  { id: 'hof_so', x: 2.33, z: 19.2, y: Y[1], b: 1.6, h: 2.3, n: [1, 0] },   // Hofeingang im Südosthof (belegt: Vorbau mit drei Bögen)
];
/** Türen nach draußen auf Terrassen und Dächer */
export const DACHTUER = [
  { id: 'terr_sw', etage: 4, x: -16.1, z: 26.6, n: [0, 1], b: 1.1, h: 2.15, ziel: 25 },    // vom Flur 3. OG auf die Südwestterrasse
  { id: 'terr_so', etage: 4, x: 22.76, z: 26.35, n: [1, 0], b: 1, h: 2.15, ziel: 24.9 },  // auf die Südostterrasse, neben der Holztreppe (deren Rampe endet bei z 25,4)
  { id: 'terr_no', etage: 4, x: 17.9, z: -26.5, n: [0, -1], b: 1.1, h: 2.15, ziel: 25 },
  { id: 'terr_nw', etage: 4, x: -21.25, z: -26.4, n: [-1, 0], b: 1, h: 2.15, ziel: 24.98 }, // ebenso
  { id: 'hallendach_s', etage: 4, x: -.66, z: 23.54, n: [0, -1], b: 1.1, h: 2.15, ziel: 24.79 }, // Verbinderdach, Dachwiese der Halle
  { id: 'hallendach_n', etage: 4, x: -.74, z: -23.69, n: [0, 1], b: 1.1, h: 2.15, ziel: 24.79 },
  { id: 'kuppel', etage: 5, x: .95, z: 25.63, n: [0, -1], b: 1.05, h: 1.95, ziel: 28.09 },
  { id: 'nt1_dach', etage: 5, x: -19.54, z: -25.7, n: [0, 1], b: 1.05, h: 2.05, ziel: 28.09 }, // Südseite des Treppenturms
  { id: 'nt3_dach', etage: 5, x: 19.5, z: -25.95, n: [-1, 0], b: .9, h: 2.05, ziel: 28.09 },  // vom Tulpenturm auf das Flügeldach
  { id: 'west_dach', etage: 5, x: -17.8, z: 25.1, n: [1, 0], b: 1.05, h: 2.1, ziel: 28.09 },   // vom Westturm auf das Flügeldach
];

/** Baummieter: Mitte der Öffnung (örtlich), Sohle y, Maße, Form, Rahmenfarbe, Raum dahinter, Baumart. nische = Tiefe des Pflanztrogs mit innerer Glaswand davor */
export const BAUM = [
  { id: 'S1', x: -22.1, z: 31.35, n: 1, y: 25.7, b: 1.3, h: 1.45, k: 'arch', band: 'B', etage: 4, raum: 'S4A', art: 'birke', krone: 1.8 },
  { id: 'S2', x: -12.1, z: 31.35, n: 1, y: 15.9, b: 1.3, h: 1.6, k: 'arch', band: null, etage: 1, raum: 'S1B', art: 'rotdorn', krone: 2 },
  { id: 'S3', x: 13.85, z: 31.35, n: 1, y: 18.8, b: 1.7, h: 1.85, k: 'arch', band: 'G', etage: 2, raum: 'S2E', art: 'linde', krone: 2.3, haupt: true },
  { id: 'N1', x: 4, z: -31.49, n: -1, y: 18.8, b: 1.75, h: 1.85, k: 'rr', band: 'R', etage: 2, raum: 'N2m2', art: 'ahorn', krone: 2.4 },
  { id: 'N2', x: -2.3, z: -31.49, n: -1, y: 18.75, b: 2, h: 1.95, k: 'rr', band: 'B', etage: 2, raum: 'N2m1', art: 'ahorn', krone: 2.7 },
  { id: 'N3', x: 24.3, z: -31.49, n: -1, y: 25.2, b: 1.35, h: 1.6, k: 'arch', band: 'B', etage: 4, raum: 'N4F', art: 'birke', krone: 1.9 },
];
export const NISCHE = 1.15;

// ---------------------------------------------------------------- Räume
// Schlüssel: Trakt S|N|M + Etage + Achse, z. B. 'S2E'. typ entscheidet, welches Raummodul einrichtet (LIES.md). tag: Zusatz für das Modul.
const T = {
  // Unter den Foyers (m1, m2 im Untergeschoss) ist nichts: dort liegt der Eingangsboden auf 12,95
  S0A: ['Keramikwerkstatt', 'keramik'], S0B: ['Kunstraum', 'kunst'], S0C: ['Druckwerkstatt', 'druck'], S0D: ['Schachraum', 'schach'], S0E: ['Medienwerkstatt', 'medien'], S0F: ['Schülerclub', 'club'],
  N0A: ['Archiv', 'archiv'], N0B: ['Klasse 5c', 'klasse', 'kunst'], N0C: ['Schülerzeitung', 'zeitung'], N0D: ['Klasse 5d', 'klasse', 'englisch'], N0E: ['Bandraum', 'band'], N0F: ['Textilwerkstatt', 'textil'],
  M0W1: ['Hausmeisterwerkstatt', 'hausmeister'], M0W2: ['Mensa', 'mensa'], M0W4: ['Schulküche', 'kueche'], M0O1: ['Fahrradkeller', 'fahrrad'], M0O2: ['Werkraum', 'werken'], M0O3: ['Bewegungsraum', 'sport'], M0O4: ['Heizungskeller', 'heizung'],

  S1A: ['Klasse 5a', 'klasse', 'deutsch'], S1B: ['Baumzimmer 5b', 'klasse', 'baum'], S1C: ['Klasse 6a', 'klasse', 'mathe'], S1m1: ['Foyer West', 'foyer'], S1m2: ['Foyer Ost', 'foyer'], S1D: ['Hundertwasser-Raum', 'hundertwasser'], S1E: ['Klasse 6b', 'klasse', 'geschichte'], S1F: ['Klasse 6c', 'klasse', 'raute'],
  N1A: ['Klasse 7a', 'klasse', 'geografie'], N1B: ['Klasse 7b', 'klasse', 'mathe'], N1C: ['Klasse 7c', 'klasse', 'englisch'], N1m1: ['Foyer Nord', 'foyer'], N1m2: ['Foyer Nord', 'foyer'], N1D: ['Schülerbibliothek', 'bibliothek'], N1E: ['Ruheraum', 'ruhe'], N1F: ['Klasse 7d', 'klasse', 'deutsch'],
  M1W1: ['Theaterfundus', 'fundus'], M1W2: ['Aula', 'aula'], M1W4: ['Klasse 8a', 'klasse', 'raute'], M1O1: ['Mädchen-WC', 'wc', 'm'], M1O2: ['Klasse 8b', 'klasse', 'geschichte'], M1O3: ['Klasse 8c', 'klasse', 'mathe'], M1O4: ['Jungen-WC', 'wc', 'j'],

  S2A: ['Klasse 8d', 'klasse', 'englisch'], S2B: ['Sekretariat', 'sekretariat'], S2C: ['Schulleitung', 'direktor'], S2m1: ['Kopierraum', 'kopierer'], S2m2: ['Krankenzimmer', 'kranken'], S2D: ['Beratungsraum', 'beratung'], S2E: ['Baumzimmer 9a', 'klasse', 'baum'], S2F: ['Klasse 9b', 'klasse', 'deutsch'],
  N2A: ['Klasse 9c', 'klasse', 'raute'], N2B: ['Klasse 9d', 'klasse', 'geografie'], N2C: ['Klasse 10a', 'klasse', 'mathe'], N2m1: ['Baumkammer West', 'baumkammer'], N2m2: ['Baumkammer Ost', 'baumkammer'], N2D: ['Klasse 10b', 'klasse', 'geschichte'], N2E: ['Klasse 10c', 'klasse', 'englisch'], N2F: ['Religion und Ethik', 'klasse', 'ethik'],
  M2W1: ['Lehrerzimmer', 'lehrer'], M2W2: ['Sprachkabinett', 'klasse', 'englisch'], M2W3: ['Geografie', 'klasse', 'geografie'], M2W4: ['Geschichte', 'klasse', 'geschichte'], M2O1: ['Mädchen-WC', 'wc', 'm'], M2O2: ['Klasse 10d', 'klasse', 'raute'], M2O3: ['Klasse 11', 'klasse', 'deutsch'], M2O4: ['Jungen-WC', 'wc', 'j'], M2K2: ['Kartenraum', 'karten'], M2K3: ['Lehrmittel', 'lager'],

  S3A: ['Informatik 1', 'informatik'], S3B: ['Klasse 11a', 'klasse', 'mathe'], S3C: ['Klasse 11b', 'klasse', 'raute'], S3m1: ['Leseecke', 'ruhe'], S3m2: ['Serverraum', 'server'], S3D: ['Klasse 11c', 'klasse', 'deutsch'], S3E: ['Klasse 11d', 'klasse', 'englisch'], S3F: ['Informatik 2', 'informatik'],
  N3A: ['Klasse 11e', 'klasse', 'mathe'], N3B: ['Klasse 11f', 'klasse', 'ethik'], N3C: ['Klasse 11g', 'klasse', 'geschichte'], N3m1: ['Pflanzenzimmer', 'pflanzen'], N3m2: ['Lager', 'lager'], N3D: ['Klasse 11h', 'klasse', 'englisch'], N3E: ['Klasse 11i', 'klasse', 'raute'], N3F: ['Zeichensaal', 'kunst'],
  M3W1: ['Biologie-Hörsaal', 'bio', 'hoersaal'], M3W2: ['Biologie', 'bio'], M3W3: ['Physik 1', 'physik'], M3W4: ['Physik 2', 'physik'], M3O1: ['Chemie 1', 'chemie'], M3O2: ['Chemie 2', 'chemie'], M3O3: ['Physikpraktikum', 'physik', 'praktikum'], M3O4: ['Musikraum', 'musik'], M3K2: ['Bio-Sammlung', 'sammlung', 'bio'], M3K3: ['Physik-Sammlung', 'sammlung', 'physik'],

  S4A: ['Baumzimmer 12a', 'klasse', 'baum'], S4C: ['Klasse 12b', 'klasse', 'deutsch'], S4m1: ['Vorraum', 'galerie'], S4m2: ['Vorraum', 'galerie'], S4D: ['Rautenzimmer', 'klasse', 'raute'], S4E: ['Klasse 12d', 'klasse', 'mathe'],
  N4B: ['Informatik 3', 'informatik'], N4C: ['Atelier', 'kunst'], N4m1: ['Vorraum', 'galerie'], N4m2: ['Vorraum', 'galerie'], N4D: ['Astronomie', 'astro'], N4F: ['Baumzimmer 12c', 'klasse', 'baum'],
  S5A: ['Turmzimmer', 'turmzimmer'], S6A: ['Fliegendes Klassenzimmer', 'loggia'], N5F: ['Big-Band-Probenraum', 'bigband'], N5T2: ['Sternwarte', 'sternwarte'],
};
const r2 = (v) => Math.round(v * 1000) / 1000;
/** Alle Räume: { id, name, typ, tag, trakt, etage, y, h, x0, z0, x1, z1 (licht), nr, vorn ('x0'|'x1'|'z0'|'z1' = Tafelwand), licht ('z0'|'z1'|'x0'|'x1' = Fensterseite), tueren: [{ x, z, n:[nx,nz] (zeigt in den Flur), b, h, art }], baum? } */
export const RAUM = [];
(() => {
  const zahl = [0, 0, 0, 0, 0, 0, 0];
  for (const [id, [name, typ, tag]] of Object.entries(T)) {
    const trakt = id[0], etage = +id[1], a = id.slice(2), y = Y[etage], R = { id, name, typ, tag, trakt, etage, y, h: LICHT, tueren: [] };
    if (trakt === 'M') {
      const k = +a[1], [zO, zU] = [MZ[k - 1] - DW / 2, MZ[k] + DW / 2]; R.z0 = zU; R.z1 = zO;
      if (a[0] === 'W') { R.x0 = MX[0]; R.x1 = MX[1] - DW / 2; R.licht = 'x0'; const tz = k === 1 ? 8.15 : k === 2 ? .6 : k === 3 ? -.8 : -8.35; R.tueren.push({ x: MX[1], z: tz, n: [1, 0], b: 1.12, h: 2.1, art: 'zimmer' }); }
      else if (a[0] === 'O') { R.x0 = MX[3] + DW / 2; R.x1 = MX[4]; R.licht = 'x1'; R.tueren.push({ x: MX[3], z: r2((zO + zU) / 2 + (k % 2 ? 2 : -2)), n: [-1, 0], b: 1.12, h: 2.1, art: 'zimmer' }); }
      else { R.x0 = MX[1] + DW / 2; R.x1 = MX[2] - DW / 2; R.z0 = k === 2 ? 1.3 : MZ[3] + DW / 2; R.z1 = k === 2 ? MZ[1] - DW / 2 : -1.5; R.tueren.push({ x: MX[2], z: r2((R.z0 + R.z1) / 2), n: [1, 0], b: 1.05, h: 2.1, art: 'zimmer' }); }
      if (typ === 'aula' || typ === 'mensa') { R.z0 = MZ[3] + DW / 2; R.z1 = MZ[1] - DW / 2; R.x1 = MX[2] - DW / 2; R.tueren = [{ x: MX[2], z: 3.6, n: [1, 0], b: 1.9, h: 2.15, art: 'doppel' }, { x: MX[2], z: -3.8, n: [1, 0], b: 1.9, h: 2.15, art: 'doppel' }]; }
      R.vorn = a[0] === 'W' ? 'z0' : a[0] === 'O' ? 'z1' : 'z0';
      if (etage === 3) R.sheddach = a[0] === 'W' ? { x0: -9.72, x1: -3.62, y0: 26.6, y1: 24.5 } : a[0] === 'O' ? { x0: 2.29, x1: 8.55, y0: 24.5, y1: 26.6 } : null; // Decke steigt zum Oberlichtband (x -9,72 bzw. 8,55), davor flach auf 24,2
    } else {
      const F = trakt === 'S' ? SUED : NORD, i = ACHSE.indexOf(a), voll = a === 'A' || a === 'F'; R.x0 = AX[i] + DW / 2; R.x1 = AX[i + 1] - DW / 2; if (a === 'A') R.x0 = -28.08; if (a === 'F') R.x1 = trakt === 'S' ? 29.72 : 29.8;
      const innen = voll ? F.hof : F.flur + F.s * .12; R.z0 = Math.min(innen, F.aussen); R.z1 = Math.max(innen, F.aussen); R.licht = F.s > 0 ? 'z1' : 'z0'; R.vorn = i < 5 ? 'x0' : 'x1'; if (a === 'A' || a === 'F') R.vorn = a === 'A' ? 'x0' : 'x1';
      if (voll) R.tueren.push({ x: a === 'A' ? AX[1] : AX[10], z: r2((F.hof + F.flur) / 2), n: [a === 'A' ? 1 : -1, 0], b: 1.12, h: 2.1, art: 'zimmer' });
      else { const m = (R.x0 + R.x1) / 2, w = R.x1 - R.x0; R.tueren.push({ x: r2(w > 5 ? (R.vorn === 'x0' ? R.x0 + 1.1 : R.x1 - 1.1) : m), z: F.flur, n: [0, -F.s], b: w > 5 ? 1.12 : 1.02, h: 2.1, art: 'zimmer' }); }
      if (trakt === 'N' && a === 'F') R.umriss = [[R.x0, F.aussen], [27.74, F.aussen], [29.81, -29.04], [29.79, -26.12], [27.67, F.hof], [R.x0, F.hof]]; // Eckschrägen des Nordostturms
      if (typ === 'foyer') { R.y = EINGANG; R.h = Y[2] - DECKE - EINGANG; R.tueren = []; R.offen = true; } // liegt auf Höhe des Eingangspodests, seitlich zum Treppenhaus offen
      if (typ === 'galerie') { R.tueren = []; R.offen = true; } // ohne Flurwand
      if (typ === 'turmzimmer') { R.tueren = [{ x: AX[1], z: 25.1, n: [1, 0], b: 1.12, h: 2.1, art: 'zimmer' }]; R.z0 = 23.88; R.h = 2.95; }
      if (typ === 'loggia') { R.tueren = [{ x: AX[1], z: 25.1, n: [1, 0], b: 1.12, h: 2.1, art: 'zimmer' }]; R.h = 2.9; }
      if (typ === 'bigband') { R.tueren = [{ x: 21.85, z: -25.2, n: [-1, 0], b: 1, h: 2.1, art: 'zimmer' }]; R.umriss = [...R.umriss.slice(0, 5), [21.95, F.hof], [21.95, -26.2], [R.x0, -26.2]]; R.innen = R.x0; R.x0 = 21.95; } // Der Probenraum bekommt ein Stück vom Vorplatz (Eingangsnische), oben geht er in den Fuß der blauen Tulpe weiter (haus-tulpe.js)
      if (typ === 'sternwarte') Object.assign(R, { x0: -1.15, x1: 2.85, z0: -29.44, z1: -25.44, y: 30.33, h: 2.4, rund: { x: .85, z: -27.44, r: 1.95 }, tueren: [] });
    }
    if (typ !== 'schach' && etage === 0 && zahl[0] === 9) zahl[0]++; R.nr = typ === 'schach' ? '0010' : `${etage}${String(++zahl[etage]).padStart(3, '0')}`; const B = BAUM.find((q) => q.raum === id); if (B) R.baum = B; RAUM.push(R); // 0010 ist belegt der Schachraum
  }
})();
export const raum = (id) => RAUM.find((r) => r.id === id);
/** Flure je Etage: { id, etage, trakt, x0, z0, x1, z1, y, h } */
export const FLUR = [];
for (let e = 0; e < 5; e++) {
  FLUR.push({ id: 'FS' + e, trakt: 'S', etage: e, x0: -20.96, x1: 22.65, z0: SUED.hof, z1: SUED.flur - .12, y: Y[e], h: LICHT }, { id: 'FN' + e, trakt: 'N', etage: e, x0: -20.96, x1: 22.65, z0: NORD.flur + .12, z1: NORD.hof, y: Y[e], h: LICHT });
  if (e < 4) FLUR.push({ id: 'FM' + e, trakt: 'M', etage: e, x0: MX[2] + .1, x1: MX[3] - .1, z0: MZ[4], z1: MZ[0], y: Y[e], h: LICHT }, { id: 'VS' + e, trakt: 'V', etage: e, x0: VERB.x0, x1: VERB.x1, z0: VERB.sued[0], z1: VERB.sued[1], y: Y[e], h: LICHT }, { id: 'VN' + e, trakt: 'V', etage: e, x0: VERB.x0, x1: VERB.x1, z0: VERB.nord[0], z1: VERB.nord[1], y: Y[e], h: LICHT });
}
for (const e of [5, 6]) FLUR.push({ id: 'FS' + e, trakt: 'S', etage: e, x0: -20.96, x1: -18.16, z0: SUED.hof, z1: SUED.flur - .12, y: Y[e], h: e === 6 ? 2.9 : LICHT }); // Vorplätze im Westturm
FLUR.push({ id: 'FN5', trakt: 'N', etage: 5, x0: 19.85, x1: 21.75, z0: NORD.flur + .12, z1: NORD.hof, y: Y[5], h: LICHT }); // und im Tulpenturm
/** Etage zu einer Höhe (Füße oder Kamera), -1 = nicht im Haus */
export const etage = (y) => { for (let e = 6; e >= 0; e--) if (y > Y[e] - .25) return e; return -1; };
/** Öffnung nach draußen in einer Wand (Anfang p, Richtung r, Kasten k = [s0, y0, s1, y1]) als [x0, z0, x1, z1, y0, y1]: Von drinnen sieht man die Stadt nur durch solche (raeume.js: tore, gfx/sicht.js) */
export const torlinie = (p, r, k) => [p[0] + r[0] * k[0], p[1] + r[1] * k[0], p[0] + r[0] * k[2], p[1] + r[1] * k[2], k[1], k[3]];
