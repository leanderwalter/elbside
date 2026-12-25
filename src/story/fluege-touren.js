// Alle Rundflüge: Strecken, Sehenswürdigkeiten und was Hartmut dazu über Funk erzählt. Nur Daten, geflogen wird in fluege.js.
// Fakten nur aus docs/recherche und src/story/fakten.js, hinter jedem Halt steht die Quelle. Höhen y wie überall: Meter über NHN minus 64.
// Ein Tor: { n: Name am Tor, x, z, y, text, ernst?: kein Witz dahinter }. Flugzeuge brauchen Platz: Tore mindestens 450 m auseinander, Kurven über 155 m Radius.
import { BAHN, ort } from '../vehicles/aircraft-platz.js';
import { HELIPLATZ } from '../landmarks/heliplatz.js';
import { JETPLATZ, JETFUSS, STARTPUNKT } from '../world/planum.js';

const kopf = (a, b) => Math.atan2(-(b.x - a.x), -(b.z - a.z)); /* Blick von a nach b */

export const STARTPLATZ = {
  teich: { name: 'Hubschrauber am Schwanenteich', kurz: 'Schwanenteich', icon: 'heli', x: HELIPLATZ.x, z: HELIPLATZ.z, text: 'Rundflüge über die Altstadt und die Elbe. Einsteigen, Tür zu, hoch.' },
  wiese: { name: 'Rundflüge ab Elbwiese', kurz: 'Elbwiese', icon: 'flugzeug', ...ort(-158, 47), text: 'Rundflüge im Sportflugzeug. Hartmut vom Verein ist am Funk und hat Zeit.' },
  horst: { name: 'Düsenhof: F-17', kurz: 'Düsenhof', icon: 'flugzeug', x: JETPLATZ.x, z: JETPLATZ.z, platz: { ...JETFUSS, zuFuss: true } /* mit dem Auto käme man sonst nur bis zur nächsten Straße */, direkt: 'f17-frei', nameAb: 0 /* Name steht schon auf der ganzen Karte dran */, text: 'Startbahn draußen vor der Stadt. Hier steht die F-17, vollgetankt. Der Schlüssel steckt, der Lärm auch.' },
};

const bahnAnfang = ort(-180, 0);
export const TOUREN = [
  {
    id: 'altstadt', platz: 'teich', typ: 'hubschrauber', name: 'Altstadt von oben', kurz: 'Kirchen, Schloss, Hundertwasser', min: 2, lohn: [20, 12],
    text: 'Einmal um die Türme, über das Lutherhaus und raus zur Hundertwasserschule.', los: 'Hartmut hier, Bodenstation. Die Höhe halte ich dir, du musst nur nach vorn.',
    start: { x: HELIPLATZ.x, z: HELIPLATZ.z, y: 34, h: Math.PI },
    tore: [
      { n: 'Stadtkirche', x: 60, z: -105, y: 66, text: 'Vor dir die Stadtkirche. 1547 kamen die Turmspitzen ab, damit oben Kanonen stehen konnten. Bis 1945 haben da Leute gewohnt.' }, // stadtkirche-tuerme
      { n: 'Schlosskirche', x: -292, z: -75, y: 78, text: 'Links der Turm der Schlosskirche, 88 Meter. Oben läuft ein Liedtext rundherum: „Ein feste Burg ist unser Gott“.' }, // schlossturm
      { n: 'Luthergarten', x: -246, z: 172, y: 80, text: 'Unter dir der Luthergarten, 500 Bäume aus aller Welt. Aus der Luft ergeben sie zusammen eine Lutherrose.' }, // luthergarten
      { n: 'Marktplatz', x: -8, z: 66, y: 64, text: 'Der Markt. Im Sommer 2010 standen hier 800 Luther aus Kunststoff. Vier Wochen lang, dann zogen sie in alle Welt.' }, // plastikluther
      { n: 'Lutherhaus', x: 585, z: 205, y: 58, text: 'Rechts das Lutherhaus. Katharina von Bora führte hier Haus, Hof und Brauerei. Luther nannte sie „Herr Käthe“.' }, // kaethe-braut
      { n: 'Hundertwasserschule', x: 900, z: -1010, y: 56, text: 'Voraus die Hundertwasserschule: ein Plattenbau mit Bäumen in den Fenstern. Sie heißen Baummieter. Hundertwasser hat sie nie gesehen.' }, // hundertwasser
      { n: 'Schwanenteich', x: 120, z: -470, y: 44, text: 'Da vorn ist unser Platz am Schwanenteich. Du kannst landen. Oder noch eine Weile so tun, als hättest du ihn nicht gesehen.' },
    ],
  },
  {
    id: 'elbe', platz: 'teich', typ: 'hubschrauber', name: 'Die Elbe entlang', kurz: 'Brücken, Hafen, Kleinwittenberg', min: 3, lohn: [22, 13],
    text: 'Raus zu den Brücken, dann den Fluss hinunter bis Kleinwittenberg.', los: 'Hartmut hier. Heute geht es ans Wasser. Die Höhe halte ich, du bleibst bitte darüber.',
    start: { x: HELIPLATZ.x, z: HELIPLATZ.z, y: 34, h: Math.PI + .4 },
    tore: [
      { n: 'Elbbrücken', x: 440, z: 850, y: 52, text: 'Links zwei Brücken: vorn die Straße mit einem einzigen Bogen in der Mitte, dahinter die Bahn. Beide Brücken sind seit dem Jahr 2000 fertig.' }, // aussenviertel.md 5.1, 5.2
      { n: 'Pegelhaus', x: 130, z: 1010, y: 36, ernst: true, text: 'Links am Ufer das kleine Pegelhaus. Am 18. August 2002 stand die Elbe bei 7,06 Metern. Bei Pratau und Seegrehna brachen die Deiche.' }, // pegel
      { n: 'Elbwiesen', x: -330, z: 960, y: 32, text: 'Strand, Wiesen, Buhnen: Das gehört hier zum Biosphärenreservat Mittelelbe. Bitte niemanden wecken, der einen Schnabel hat.' }, // aussenviertel.md 6
      { n: 'Hafen', x: -1240, z: 400, y: 42, text: 'Rechts der Hafen. Im Stadtwappen schwimmt übrigens ein Lachs. Den gab es früher reichlich in der Elbe.' }, // lachs
      { n: 'Kleinwittenberg', x: -2060, z: 400, y: 42, text: 'Kleinwittenberg. Bis 1954 fuhr hier die Fähre „Juchtel“. Der letzte Fährmann verkaufte in seiner Hütte auch Bier und Schnaps.' }, // juchtel
      { n: 'Christuskirche', x: -2215, z: 60, y: 66, text: 'Links die Christuskirche, geweiht 1908. Ab hier geht es zurück. Rechts herum, immer der Nase nach.' }, // aussenviertel.md 4
      { n: 'Wikana', x: -1240, z: 95, y: 54, text: 'Rechts die Keksfabrik. Wikana heißt Wittenberg, Kant und Nadena. Etwa 5000 Tonnen Gebäck im Jahr. Fenster auf und riechen.' }, // wikana
      { n: 'Schwanenteich', x: -120, z: -330, y: 44, text: 'Geradeaus ist unser Platz am Schwanenteich. Landen, wann du magst. Der Sprit ist bezahlt.' },
    ],
  },
  {
    id: 'stadtrunde', platz: 'wiese', typ: 'sportflugzeug', name: 'Große Stadtrunde', kurz: 'Türme, Schule, Bahnhof', min: 2, lohn: [22, 13],
    text: 'Über die Elbe zur Schlosskirche, weiter zur Hundertwasserschule und am Lutherhaus vorbei zurück.', los: 'Hartmut am Funk. Du bist schon oben, das Schwerste ist erledigt. Einfach den Ringen nach.',
    start: { x: -470, z: 1230, y: 96 },
    tore: [
      { n: 'Elbe', x: -420, z: 760, y: 100, text: 'Unter dir die Elbe, vorn die Altstadt. Die Bahn hinter dir zeigt genau auf den Schlossturm. Das war ich, mit einer Schnur.' }, // aircraft-platz.js
      { n: 'Schlosskirche', x: -318, z: 60, y: 104, text: 'Links der Turm der Schlosskirche, 88 Meter hoch. Um die Haube läuft ein Kirchenlied von Luther, in Mosaik.' }, // schlossturm
      { n: 'Hundertwasserschule', x: 840, z: -1010, y: 82, text: 'Voraus die Hundertwasserschule. Früher Plattenbau, Typ Erfurt II. Heute wachsen Bäume aus den Fenstern.' }, // hundertwasser
      { n: 'Hauptbahnhof', x: 1330, z: -330, y: 84, text: 'Der Hauptbahnhof von 2016. Er versorgt sich selbst mit Energie. Im Warteraum gibt es 24 Sitzplätze, also früh da sein.' }, // hauptbahnhof
      { n: 'Lutherhaus', x: 720, z: 330, y: 84, text: 'Rechts das Lutherhaus. In der Lutherstube haben Besucher an die Wand geschrieben. Der berühmteste: Zar Peter der Große.' }, // lutherstube
      { n: 'Stadtkirche', x: 90, z: 170, y: 86, text: 'Rechts die Stadtkirche. Auf den beiden Türmen standen 1547 Kanonen. Die achteckigen Hauben kamen erst 1556.' }, // stadtkirche-tuerme
      { n: 'Luthergarten', x: -390, z: 330, y: 88, text: 'Der Luthergarten: 500 Bäume, gestiftet von Kirchen aus aller Welt. Aus der Luft ergeben sie eine Lutherrose.' }, // luthergarten
      { n: 'Elbwiese', x: -478, z: 990, y: 50, text: 'Da vorn liegt die Bahn. Gas weg und sanft runter, kurz vor dem Boden fängt sie sich selbst. Oder du bleibst noch oben.' },
    ],
  },
  {
    id: 'westen', platz: 'wiese', typ: 'sportflugzeug', name: 'Der wilde Westen', kurz: 'Hafen, Piesteritz, Chemiewerk', min: 3, lohn: [25, 15],
    text: 'Den Fluss hinunter nach Piesteritz, um den hohen Schornstein herum und über die Keksfabrik zurück.', los: 'Hartmut am Funk. Heute geht es nach Westen. Da ist mehr Platz und mehr Dampf.',
    start: { x: -640, z: 900, y: 96 },
    tore: [
      { n: 'Hafen', x: -1240, z: 440, y: 90, text: 'Rechts der Hafen. 1422 bekamen die Wittenberger Fischer sogar ihre eigene Ordnung. Und im Stadtwappen schwimmt ein Lachs.' }, // lachs
      { n: 'Kleinwittenberg', x: -2140, z: 220, y: 92, text: 'Kleinwittenberg, rechts die Christuskirche. Unten am Ufer fuhr bis 1954 die Fähre „Juchtel“.' }, // juchtel, aussenviertel.md 4
      { n: 'Werkssiedlung', x: -3130, z: -420, y: 100, text: 'Die Werkssiedlung Piesteritz: 363 Häuser und keine Autos. Sie gilt als größte autofreie Wohnsiedlung Deutschlands.' }, // piesteritz
      { n: 'Stickstoffwerk', x: -3760, z: -1010, y: 140, text: 'Links das Stickstoffwerk. Der Schornstein ist 119 Meter hoch. Keiner in Deutschland macht mehr Ammoniak und AdBlue.' }, // aussenviertel.md 3
      { n: 'Volkspark', x: -3240, z: -1600, y: 112, text: 'Das Stadion im Volkspark. Stickstoffarbeiter haben hier 1919 den 1. FC Wacker Piesteritz gegründet. Etwa 4000 Stehplätze.' }, // volkspark
      { n: 'Christuskirche', x: -2230, z: -150, y: 92, text: 'Rechts die Christuskirche, geweiht 1908. Halbzeit war vorhin schon, ich habe nur vergessen, es zu sagen.' }, // aussenviertel.md 4
      { n: 'Wikana', x: -1230, z: 130, y: 86, text: 'Hier wird gebacken: Wikana, etwa 5000 Tonnen Gebäck im Jahr. Angefangen hat es 1906 als Schokoladenfabrik.' }, // wikana
      { n: 'Elbwiese', x: -505, z: 960, y: 50, text: 'Rechts voraus liegt die Bahn. Gas weg und sanft runter, kurz vor dem Boden fängt sie sich selbst.' },
    ],
  },
  {
    id: 'f17', platz: 'horst', typ: 'f17', name: 'F-17 über Wittenberg', kurz: 'Start, Altstadt, zurück', min: 2, lohn: [30, 17],
    text: 'Vom Düsenhof über Bahnhof und Altstadt bis nach Piesteritz und zurück. Mit dem Bus dauert das den halben Tag.', los: 'Hartmut am Funk. Ja, hier mache ich das auch. Die Altstadt liegt geradeaus. Bitte alle Kirchtürme stehen lassen.',
    start: { x: 2880, z: 1205, y: 150 },
    tore: [
      { n: 'Elbbrücken', x: 620, z: 760, y: 135, text: 'Links die Elbbrücken, voraus die Altstadt. In einem Wimpernschlag bist du drüber. Bitte nicht wimpern.' }, // aussenviertel.md 5.1, 5.2
      { n: 'Schlosskirche', x: -430, z: 120, y: 150, text: 'Rechts die Altstadt mit der Schlosskirche. Der Turm ist 88 Meter hoch, du bist höher. Bleib dabei.' }, // schlossturm
      { n: 'Christuskirche', x: -2160, z: 140, y: 150, text: 'Kleinwittenberg, unter dir die Christuskirche, geweiht 1908. Für so viel Lärm war sie nicht gedacht.' }, // aussenviertel.md 4
      { n: 'Stickstoffwerk', x: -3560, z: -1150, y: 210, text: 'Links das Stickstoffwerk, der Schornstein hat 119 Meter. Jetzt rechts herum, sonst ist die Karte zu Ende.' }, // aussenviertel.md 3
      { n: 'Volkspark', x: -2500, z: -2150, y: 210, text: 'Volkspark, Stadion, große Kurve. Wer jetzt noch weiß, wo oben ist, darf Pilot werden.' }, // volkspark
      { n: 'Hundertwasserschule', x: 760, z: -1010, y: 150, text: 'Die Hundertwasserschule. Unterricht fällt gerade aus, alle stehen am Fenster. Neben den Bäumen.' }, // hundertwasser
      { n: 'Hauptbahnhof', x: 1420, z: -330, y: 140, text: 'Der Hauptbahnhof. Du bist pünktlich. Das irritiert hier alle.' }, // hauptbahnhof
      { n: 'Düsenhof', x: 2650, z: 700, y: 120, text: 'Rechts voraus liegt der Düsenhof. Gas weg und runter, oder du lässt die Landehilfe arbeiten. Ich nehme immer die Landehilfe.' },
    ],
  },
  { id: 'f17-frei', platz: 'horst', typ: 'f17', frei: true, name: 'F-17 fliegen', kurz: 'Start vom Düsenhof', text: 'Du sitzt in der F-17 am Anfang der Startbahn. Gas geben, abheben, die Altstadt liegt geradeaus.', los: 'Hartmut am Funk. Bahn frei, Luft frei, Ohren zu. Nach dem Start einfach geradeaus, da kommt Wittenberg.', start: STARTPUNKT },
  { id: 'heli-frei', platz: 'teich', typ: 'hubschrauber', frei: true, name: 'Frei fliegen: Hubschrauber', kurz: 'Ohne Ziel, ohne Uhr', text: 'Du startest am Schwanenteich und fliegst, wohin du willst.', los: 'Hartmut hier. Der Himmel gehört dir. Bring ihn heil zurück. Den Hubschrauber auch.', start: { x: HELIPLATZ.x, z: HELIPLATZ.z, h: HELIPLATZ.h } },
  { id: 'flugzeug-frei', platz: 'wiese', typ: 'sportflugzeug', frei: true, name: 'Frei fliegen: Sportflugzeug', kurz: 'Start auf der Grasbahn', text: 'Du stehst am Anfang der Bahn. Gas geben, abheben, aussuchen.', los: 'Hartmut am Funk. Die Bahn ist frei. Gas geben, der Rest kommt fast von allein.', start: { ...bahnAnfang, h: BAHN.heading } },
  { id: 'doppeldecker-frei', platz: 'wiese', typ: 'doppeldecker', frei: true, name: 'Frei fliegen: Doppeldecker', kurz: 'Für Loopings', text: 'Die Rote Katharina kann Loopings. Ob du das kannst, ist die andere Frage.', los: 'Hartmut am Funk. Die Rote Katharina will spielen. Mach vorher die Taschen leer.', start: { ...bahnAnfang, h: BAHN.heading } },
];
for (const t of TOUREN) t.start.h ??= kopf(t.start, t.tore[0]);
export const tour = (id) => TOUREN.find((t) => t.id === id);
export { kopf };
