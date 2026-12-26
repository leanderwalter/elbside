// Zahlen, Orte und Texte für Rudis Hinterhof (waffenhandel.js) und die krummen Dinger (ganoven*.js). Alle Leute und Läden sind erfunden.
// Orte: x, z Mitte, h Blickrichtung (0 = Norden, positiv = links). Preise in Euro. Zum Vergleich: Eine Schicht bringt 6 bis 8,50 € je Minute, die Schwalbe kostet 1450 €.
/** Schuppen an der Lagerhauswand im Hafen Kleinwittenberg, Tresen nach Westen zur Straße */
export const HOF = { x: -1997.2, z: 312, h: 1.5, wo: 'Hafen Kleinwittenberg, der Schuppen hinterm Lagerhaus' };
/** Hofpunkt in Schuppenmaßen: u nach rechts, v nach hinten (vor dem Tresen ist v < -2.3) */
export const hof = (u, v) => { const s = Math.sin(HOF.h), c = Math.cos(HOF.h); return { x: HOF.x + u * c + v * s, z: HOF.z - u * s + v * c }; };
export const geld = (n) => `${Number.isInteger(n) ? n : n.toFixed(2).replace('.', ',')} €`;
export const RUDI = {
  name: 'Rudi Rohrbruch', laden: 'Rohr & Riegel',
  spruch: ['Offiziell verkauf ich Fallrohre. Inoffiziell auch, nur kürzer.', 'Rückgabe nur ungebraucht und ohne Zeugen.', 'Fragen kostet extra. Antworten hab ich keine.', 'Garantie? Garantiert laut.', 'Ich war das nicht, und du warst nicht hier. Was darf’s sein?', 'Quittung gibt’s. Steht aber „Dachrinne“ drauf.'],
  erst: ['Psst. Komm ran, aber guck normal. Noch normaler. Egal.', 'Rudi Rohrbruch, An- und Verkauf. Das da hinten sind Rohre. Manche haben Griffe.', 'Wenn du mal knapp bist: Mein Schwager Manni hat immer ein krummes Ding offen. Steht jetzt in deinem Handy.'],
  gekauft: ['Schönes Stück. Hat vorher einem Herrn gehört, der nie hier war.', 'Eingewickelt? In die Zeitung von gestern?', 'Nicht auf die Ente zielen. Die Ente gehört Manni.', 'Viel Spaß damit. Und wenn einer fragt: Klempnerbedarf.'],
  munition: ['Nicht alles auf einmal.', 'Das Zeug wird auch nicht billiger. Dafür sorg ich.', 'Bitte sehr. Kühl und trocken lagern, wie Knäckebrot.'], arm: ['Anschreiben? Bei mir? Mit deinem Gesicht?', 'Für das Geld kriegst du einen Dübel.'], voll: ['Mehr passt nicht in deine Jacke. Ich hab nachgemessen.'],
  alles: ['Einmal alles. Du bist der Grund, warum ich nachts wach liege. Vor Freude.', 'Volle Taschen, leeres Portemonnaie. So gehört sich das.', 'Sag deiner Hose, es tut mir leid.'],
  hinten: ['Hinterzimmer. Kopf einziehen, Klappe halten, nichts anlecken.', 'Hier hinten gibt’s keine Quittung. Hier hinten gibt’s nicht mal hier hinten.', 'Fass nur an, was du bezahlen kannst. Also erst mal nichts.', 'Das meiste ist gebraucht. Einmal. Danach wollte es keiner mehr zurückhaben.'],
  dazu: {
    tacker: 'Aber nicht an die Kirchentür. Da hängt schon was.', flammen: 'Grillen ist am Elbufer verboten. Stand auf dem Schild. Das Schild gibt’s nicht mehr.', minigun: 'Der Bauer sucht den noch. Fahr nicht durch Reinsdorf.', blitz: 'Gummistiefel hab ich keine. Brauchst du aber.',
    ofenrohr: 'Vorn ist da, wo es rauskommt. Merk dir das.', sauger: 'Beutel wechselt er selbst. Fragen stellt er keine.', gans: 'Nicht in die Augen gucken. Die merkt sich Gesichter.', luftschlag: 'Wenn’s rot raucht, lauf. Wenn du den Rauch nicht siehst, stehst du drin.',
  },
};
export const MANNI = {
  name: 'Manni', auto: ['Oh. Ein Auto. Ganz allein unterwegs, das arme.', 'Hübsch. Warm ist es auch noch. Also der Motor.', 'Hat das einen Besitzer? Halt, sag nichts.'], weg: ['Verkauft. Morgen ist das ein anderes Auto.', 'Den Kindersitz behalt ich. Für den Dackel.', 'Und jetzt lauf weg. Aber langsam, sonst fällt’s auf.'],
  nein: { krankenwagen: 'Einen Krankenwagen? Schäm dich. Bring den zurück, mit Blumen.', feuerwehr: 'Feuerwehr nehm ich nicht. Mein Schuppen ist aus Holz.', bus: 'Einen Bus? Wo soll ich den denn hinfalten?', tram: 'Nein.' }, dein: 'Das ist doch deiner. Ich nehm nur Autos, die keinem gehören. Also keinem hier.', platt: 'Das ist kein Auto mehr, das ist eine Meinung. Trag’s zum Schrott.', satt: 'Heute stehen mir genug Autos rum, die ich nie gesehen hab. Für das gibt’s nur noch Taschengeld.',
};
/** Hehler: Grundpreis je Typ, unversehrt. An guten Tagen sucht Manni zwei Typen und zahlt das Anderthalbfache */
export const PREIS = { trabant: 30, wartburg: 35, kleinwagen: 40, kombi: 45, limousine: 55, transporter: 60, pickup: 60, taxi: 50, muellwagen: 75, lkw: 80, traktor: 65, polizei: 90, sportwagen: 105, amg: 110 };
export const AUTO = { trabant: 'Trabant', wartburg: 'Wartburg', kleinwagen: 'Kleinwagen', kombi: 'Kombi', limousine: 'Limousine', transporter: 'Transporter', pickup: 'Pick-up', taxi: 'Taxi', muellwagen: 'Müllwagen', lkw: 'Laster', traktor: 'Traktor', polizei: 'Streifenwagen', sportwagen: 'Sportwagen', amg: 'dicker Sportkombi' };
export const SUCHT = ['kleinwagen', 'kombi', 'limousine', 'transporter', 'pickup', 'taxi', 'sportwagen', 'lkw'], STAFFEL = [1, 1, 1, .6, .6, .3];

/** Fluchtwagen (ganoven-flucht.js): Typen nach Schwierigkeit, Farben [männlich, weiblich], was Manni sagt */
export const FLUCHT = {
  typen: [['kleinwagen', 'kombi', 'wartburg', 'trabant'], ['kombi', 'limousine', 'taxi', 'transporter', 'pickup'], ['sportwagen', 'limousine', 'pickup', 'lkw', 'sportwagen']], sie: { limousine: 1 },
  farben: [['#a8261d', ['Roter', 'Rote']], ['#23498f', ['Blauer', 'Blaue']], ['#e9e7e0', ['Weißer', 'Weiße']], ['#1d1f22', ['Schwarzer', 'Schwarze']], ['#2f6b45', ['Grüner', 'Grüne']], ['#e0b13a', ['Gelber', 'Gelbe']], ['#9fc7dd', ['Hellblauer', 'Hellblaue']]],
  erst: 'Du suchst Arbeit? Ich hab Kunden mit Wünschen. Ein bestimmtes Auto, heil, und ohne Blaulicht dran.', wieder: ['Da bist du ja. Der Kunde ist König, und der König will ein Auto.', 'Neuer Wunschzettel. Der Weihnachtsmann kann nicht, der hat Bewährung.', 'Pass auf, ich les vor. Den Zettel esse ich dann.'],
  wartet: ['Na? Wo bleibt er? Du weißt noch, was?', 'Ich steh hier und lese die Zeitung zum dritten Mal.'], los: ['Und wenn einer fragt: Du bist vom Lieferdienst.', 'Fahr vorsichtig hin und schnell zurück. Nicht andersrum.', 'Bring ihn heil. Beulen zieh ich ab, Tempo leg ich drauf.'],
  ruf: ['HE! Das ist MEINER! Da liegt noch mein Kuchen drin!', 'Hilfe! Der fährt mit meinem Auto weg! Und besser als ich!', 'Polizei! Der klaut mein Auto! … Endlich! Nein! Polizei!', 'Halt! Der zweite Gang klemmt! … Ach, was sag ich ihm das!'],
  gut: ['Wie aus dem Laden. Also dem, aus dem er nicht ist.', 'Sauber. Der Kunde weint schon. Vor Freude, sagt er.', 'Hier, zähl nicht nach. Ich hab auch nicht gezählt.'], beule: ['Ich hab gesagt HEIL! Der sieht aus wie mein Schwager nach Himmelfahrt!', 'Was ist das? Kunst? Dafür gibt’s Abzug!'],
  ende: { auf: ['Abgeblasen. Manni sagt, er hat eh nie angerufen.', 'Auftrag weg. Manni fragt jetzt seinen Neffen.'], strafe: ['Fluchtwagen weg. Manni kennt dich nicht. Manni kennt überhaupt niemanden.'], kaputt: ['Der Wagen ist hin. Manni nimmt keine Einzelteile.'], spaet: ['Zu spät. Der Kunde hat sich ein Fahrrad gekauft.'], still: null, fertig: null },
};

/** Buden fürs Schutzgeld. rate = Einnahme je Tag bei [Handeln fair, Drohen], angst/laune = Erfolg beim Drohen/Handeln, tut = was bei Misserfolg passiert */
export const BUDEN = [
  { id: 'gurke', name: 'Gurken-Gitte', wer: 'Gitte', x: -2124, z: 270, h: -.16, farbe: '#4f7a3c', dach: '#e9dfc4', outfit: 'magd', female: true, age: 58, seed: 5101, rate: [12, 20], angst: .8, laune: .85, tut: 'lacht', ware: 'gurke', zeile: 'Spreewälder. Fast.',
    hallo: ['Eine Gurke? Aus dem Fass oder aus Überzeugung?'], droh: 'Huch. Nimm’s Geld, aber lass die Fässer stehen.', handel: 'Versicherung gegen dich? Na ja. Billiger als gegen Hagel.', nein: 'Junge, ich hab drei Söhne und einen Gurkenhobel. Womit willst du mir drohen?' },
  { id: 'socke', name: 'Socken-Siggi', wer: 'Siggi', x: -1254, z: -50, h: -.27, farbe: '#7b4b94', dach: '#f0c75e', outfit: 'opa', female: false, age: 66, seed: 5102, rate: [14, 26], angst: .55, laune: .4, tut: 'lacht', ware: 'socke', zeile: 'Auch einzeln',
    hallo: ['Drei Paar fünf Euro. Vier Paar auch, aber dann fehlt eine.'], droh: 'Ist ja gut! Aber in kleinen Münzen. Und ich zähl laut mit.', handel: 'Na schön. Aber dafür passt du auch auf den Bollerwagen auf.', nein: 'Geld? Ich verkauf Socken im Freien. Sieht das aus, als hätte ich Geld?' },
  { id: 'los', name: 'Losbude Fortuna', wer: 'Madame Fortuna', x: 560, z: 217, h: -1.83, farbe: '#b5392b', dach: '#f3ead6', outfit: 'cranach', female: true, age: 47, seed: 5103, rate: [18, 28], angst: .35, laune: .7, tut: 'petzt', ware: 'los', zeile: 'Jedes zweite Los ist auch eins',
    hallo: ['Ich sehe eine Niete. Oh, Entschuldigung, das ist der Spiegel.'], droh: 'Ich hab’s kommen sehen. Leider erst eben.', handel: 'Die Karten sagen: Zahl den Spinner aus, dann hast du Ruhe.', nein: 'Ich seh was in deiner Zukunft. Es ist blau und hat eine Sirene.' },
  { id: 'kartoffel', name: 'Zur heißen Kartoffel', wer: 'Frau Knolle', x: 1084, z: -128, h: 2.67, farbe: '#c9842b', dach: '#17403d', outfit: 'koch', female: true, age: 53, seed: 5104, rate: [20, 34], angst: .25, laune: .6, tut: 'wirft', ware: 'kartoffel', zeile: 'Mit Quark oder ohne Widerrede',
    hallo: ['Pellkartoffel mit Quark. Was anderes gibt’s nicht. Was guckst du?'], droh: 'Hm. Du hast ja richtig schlechte Laune. Hier, und iss mal was.', handel: 'Dafür schleppst du mir auch die Säcke. Nein? Na, trotzdem.', nein: 'DU willst MIR drohen? Ich hab hier vierzig Kilo Munition, und die ist HEISS!' },
  { id: 'kaktus', name: 'Kakteen-Konrad', wer: 'Konrad', x: 192, z: -576, h: 2.23, farbe: '#2f7d74', dach: '#d98c7a', outfit: 'alltag', female: false, age: 41, seed: 5105, rate: [16, 24], angst: .7, laune: .5, tut: 'petzt', ware: 'kaktus', zeile: 'Bitte nicht streicheln',
    hallo: ['Pssst. Der Große schläft gerade.'], droh: 'Nicht die Kakteen! Nimm das Geld! Nimm auch einen Ableger!', handel: 'Und du gießt auch nicht? Versprochen? Dann gut.', nein: 'Moment, ich muss nur ganz kurz telefonieren. Nein, nicht wegen dir. Wie schreibt man deinen Namen?' },
];
/** Zielpersonen fürs Beweisfoto: was sie tun (anim), was sie nach außen sind */
export const PEINLICH = [
  { name: 'Dr. Ruhland', outfit: 'anzug', female: false, age: 57, anim: 'trumpet', was: 'Lärmschutzbeauftragter, übt heimlich Trompete', satz: 'Das ist beruflich! Ich messe!' },
  { name: 'Frau Sittsam', outfit: 'anzug', female: true, age: 52, anim: 'dance', was: 'Vorsitzende im Verein gegen Tanzen im Freien, tanzt im Freien', satz: 'Ich habe Krämpfe! Rhythmische!' },
  { name: 'Hausmeister Kruse', outfit: 'arbeiter', female: false, age: 61, anim: 'sleep', was: 'nennt sich „Wittenbergs wachsamster Wächter“, schläft', satz: 'Ich horche am Boden!' },
  { name: 'Coach Blitz', outfit: 'sport', female: false, age: 34, anim: 'eat', was: 'Fitnesstrainer, isst hinter der Ecke Bockwurst', satz: 'Das ist Protein! In Pelle!' },
  { name: 'Gartenfreund Pohl', outfit: 'opa', female: false, age: 69, anim: 'dig', was: 'Kleingarten-Vorstand, vergräbt den Zwerg vom Nachbarn', satz: 'Der wollte da rein! Der hat gefragt!' },
  { name: 'Oma Hildegard', outfit: 'oma', female: true, age: 78, anim: 'dance', was: 'krankgeschrieben beim Seniorensport, tanzt', satz: 'Das ist die Hüfte! Die macht das allein!' },
  { name: 'Bibliothekar Leisegang', outfit: 'melanchthon', female: false, age: 49, anim: 'sing', was: 'zischt sonst jeden an, singt aber laut Schlager', satz: 'Pssst! Also ich! Pssst!' },
];
export const RAUB = {
  gibt: ['Nimm! Aber der Bibliotheksausweis bleibt hier!', 'Mehr hab ich nicht, ich war gerade Socken kaufen.', 'Hier! Das Kleingeld auch! Endlich ist das weg!', 'Bitte sehr. Darf ich das von der Steuer absetzen?', 'Da ist aber noch ein Foto von meinem Hamster drin. Danke.'],
  rennt: ['HILFE! Ich hab nur Pfandbons!', 'Nö!', 'Meine Beine entscheiden das ohne mich!'], wehrt: ['Mit mir nicht, Freundchen! Ich mach Aqua-Fitness!', 'Handtasche! Kennste die? Jetzt schon!'],
  witz: ['Ich bin Student. Hast DU vielleicht zwei Euro?', 'Ich leb von Luft, Liebe und Bafög. Such dir was aus.', 'Ich zahl nur mit Karte.'], leer: 'Es spricht sich rum. Die Leute lassen das Geld heute zu Hause.',
};
