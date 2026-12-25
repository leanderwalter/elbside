// Was in der Schloßmühle geredet wird. RUNDEN: der Reihe nach, danach gemischt. In jeder Runde gibt Janik einen aus.
//   auf: Begrüßung · wahl: deine Antworten, ant: was er dazu sagt; brause: Nummer der Antwort, bei der es Fassbrause statt Sterni gibt · prost: Trinkspruch (Blase) · nach: hinterher
export const RUNDEN = [
  { auf: ['Ey! Rein mit dir, es zieht. Wir kennen uns nicht, aber du siehst durstig aus.', 'Ich bin Janik. Ich geb dir ein Sterni aus. Keine Widerrede, das ist hier Hausordnung.'],
    wahl: ['Da sag ich nicht nein.', 'Eins. Aber wirklich nur eins.', 'Fassbrause, bitte. Ich muss noch fahren.'], brause: 2,
    ant: ['Gute Antwort. Renate, zwei Sterni! Die kalten, nicht die historischen.', 'Nur eins. Genau so hat in Wittenberg noch jeder lange Abend angefangen.', 'Vernünftig. Steht dir. Renate, eine Fassbrause für die Straßenverkehrsordnung!'],
    prost: 'Prost! Auf die Mühle. Gemahlen wird hier nur noch Unsinn.', nach: ['Ah. Schmeckt wie früher. Ich war da noch gar nicht geboren, aber genau so.'] },
  { auf: ['Da bist du ja wieder! Renate, mein Lieblingsgast ist da. Wie heißt du noch mal?', 'Egal. Sterni?'],
    wahl: ['Ich dachte, du fragst nie.', 'Du gibst schon wieder einen aus?', 'Heute lieber Fassbrause.'], brause: 2,
    ant: ['Ich frag immer. Das ist mein einziges Hobby.', 'Ich hab gestern Pfand weggebracht. Ich bin quasi reich.', 'Fassbrause. Mutig. Hier drin trinkt das sonst nur die Topfpflanze.'],
    prost: 'Prost! Wer nicht in die Augen guckt, schiebt sieben Jahre.', nach: ['Siehst du den Automaten? Den Highscore hält Renate. Seit 1987.', 'Man spricht sie besser nicht darauf an.'] },
  { auf: ['Setz dich! Ach nee, ist ja ein Fass. Dann steh gemütlich.', 'Weißt du, was Luther an diese Tür genagelt hätte?'],
    wahl: ['Fünfundneunzig Bierdeckel?', 'Die Speisekarte?', 'Nichts. Er hätte Fassbrause bestellt.'], brause: 2,
    ant: ['Genau! Und auf jedem stünde: Janik zahlt.', 'Nummer eins: Die Soljanka ist gerecht allein aus Paprika.', 'Dafür geb ich dir eine aus. Und bete für dich.'],
    prost: 'Prost! Hier stehe ich. Ich kann auch anders, aber wozu?', nach: ['Reformation macht durstig. Hat mein Geschichtslehrer nie gesagt, aber er saß immer da drüben.'] },
  { auf: ['Psst. Nicht umdrehen. Am Stammtisch wird seit vierzig Minuten über einen einzigen Stich gestritten.', 'Trink was mit, dann wirken wir unbeteiligt.'],
    wahl: ['Gute Tarnung. Her damit.', 'Wer gewinnt denn?', 'Getarnt mit Fassbrause.'], brause: 2,
    ant: ['Unauffällig greifen. Sehr gut. Du warst bestimmt mal bei der Firma. Der Heizungsfirma.', 'Renate. Die spielt gar nicht mit, aber sie schreibt die Getränke auf.', 'Gelb auf Orange. Du bist praktisch unsichtbar.'],
    prost: 'Prost! Leise. Sonst müssen wir mitspielen.', nach: ['Achtzehn, zwanzig, weg. Mehr Skat kann ich nicht. Reicht fürs ganze Leben.'] },
  { auf: ['Du kommst genau richtig. Ich erklär gerade der Wand meine Geschäftsidee.', 'Eine Fahrschule nur fürs Schieben. Für hinterher. Verstehst du?'],
    wahl: ['Ich investiere ein Sterni.', 'Braucht man dafür einen Helm?', 'Ich bleib beim Fahren. Fassbrause!'], brause: 2,
    ant: ['Du investierst mein Sterni. So fängt jede große Firma an.', 'Zum Schieben nicht. Zum Umfallen schon.', 'Der erste Kunde, und schon verloren. Trotzdem: aufs Haus. Also auf mich.'],
    prost: 'Prost! Auf die Schiebeschule Janik, Inhaber: noch offen.', nach: ['Merk dir die erste Lektion: Lenker mit beiden Händen, Blick nach vorn, Würde ist freiwillig.'] },
  { auf: ['Warst du schon oben auf dem Kirchturm? Knapp dreihundert Stufen.', 'Ich war in der Mitte. Da wurde mir klar, dass die Mühle ebenerdig ist.'],
    wahl: ['Vernünftig. Prost darauf.', 'Von oben sieht man die Mühle.', 'Turm und Bier? Lieber Brause.'], brause: 2,
    ant: ['Auf alles, was ebenerdig ist!', 'Siehst du? Dann muss ich ja nicht mehr hoch. Du hast für mich geguckt.', 'Das nenn ich Höhenluft im Glas. Renate, eine Gelbe!'],
    prost: 'Prost! Möge der Weg nach Hause bergab gehen.', nach: ['In Wittenberg geht nichts bergab. Außer die Laune, wenn das Fass leer ist.'] },
];
export const WINTER = { auf: ['Frohes Fest! Tür zu, die Elbe kommt rein.', 'Janik, falls wir uns noch nicht hatten. Glühwein kann jeder. Ich geb dir ein kaltes Sterni aus.'],
  wahl: ['Kalt zu kalt. Klingt logisch.', 'Trägst du die Mütze freiwillig?', 'Fassbrause. Der Schlitten wartet.'], brause: 2,
  ant: ['Von innen und außen dieselbe Temperatur. Das schont den Körper, sagt meine Oma nicht.', 'Renate verteilt sie. Wer ohne kommt, spült.', 'Weihnachten mit Verantwortung. Selten geworden.'],
  prost: 'Prost! Auf dass der Baum länger steht als wir.', nach: ['Das ist Weihnachten: Licht an, Mütze schief, und irgendwer singt falsch. Heute bin ich dran.'] };
/** Schluss mit Ausgeben: nach drei Bier an einem Abend */
export const SCHLUSS = [
  { auf: ['So. Drei sind ein Abend, vier sind eine Geschichte.', 'Ich geb dir was Besseres aus: eine Bockwurst und den guten Rat, jetzt zu laufen.'], wahl: ['Mit Senf?', 'Du bist ein guter Mensch, Janik.'], ant: ['Immer mit Senf. Wir sind ja keine Tiere.', 'Das sagst du nur, weil es stimmt. Komm morgen wieder.'] },
  { auf: ['Nee. Ich hab Renate versprochen, dass du auf deinen eigenen Füßen hier rausgehst.', 'Und die halten sich gerade gut. Lass uns das nicht riskieren.'], wahl: ['Na gut. Bis nächstes Mal.', 'Nicht mal einen Schluck?'], ant: ['Bis dahin steht das Fass. Und ich vermutlich auch.', 'Leitungswasser. Bester Jahrgang, frisch gezapft.'] },
];
export const RUFE = ['Hey! Hier drüben!', 'Da bist du ja! Komm rüber!', 'Ach, guck an! Hierher!', 'Tür zu, Durst auf! Hier bin ich!'], TSCHUESS = ['Bis denne! Und schieben, nicht fahren!', 'Mach’s gut! Grüß die Schwalbe!', 'Tschüssi! Deckel ist bezahlt.', 'Komm gut heim. Oder komm wieder.'], TSCHUESS_NUECHTERN = ['Bis denne!', 'Schon wieder weg? Du warst doch noch gar nicht da.', 'Tschüssi! Das Sterni läuft nicht weg. Ich auch nicht.'];
export const DANACH = ['Ein Sterni intus. Die Schwalbe hat jetzt Schiebepflicht.', 'Du gehst ab jetzt offiziell zu Fuß. Glückwunsch.', 'Geradeaus gehen klappt noch. Fahren ist trotzdem gestrichen.', 'Der Boden ist gerade. Du auch gleich wieder. Heute wird gelaufen.'], BRAUSE = ['Nüchtern, erfrischt, fahrtauglich. Renate nickt.', 'Fassbrause: null Promille, volle Punktzahl.'];
export const FAHREN = ['Janik hat „schieben“ gesagt. Ganz deutlich.', 'Erst Sterni, dann Straße? Lass sie lieber stehen und geh ein Stück.'];
export const RENATE = ['Soljanka ist aus. Seit 1989.', 'Hier wird nicht geklatscht, hier wird gezapft.', 'Der Automat ist nicht kaputt. Der ruht.', 'Sie werden platziert. Oder Sie stellen sich halt hin.', 'WC-Schlüssel gibt’s gegen Pfand. Der letzte hat sein Gebiss dagelassen.', 'Janik zahlt? Janik schreibt an. Das ist ein Unterschied.', 'Solei? Die sind von heute. Von irgendeinem Heute.'];
export const RENATE_WINTER = ['Die Lichterkette bleibt bis Ostern. Welches Jahr, sag ich nicht.', 'Glühwein ist drüben auf dem Markt. Hier gibt’s Bier und Ruhe.', 'Mütze auf oder spülen. Such’s dir aus.'];
export const GERAUNE = [[0, 'Achtzehn.'], [1, 'Zwanzig.'], [2, 'Passe. Wie jeden Donnerstag.'], [0, 'Wer hat hier die Zehn gelegt?'], [1, 'Früher war das Bier auch schon früher.'], [2, 'Contra! Und noch ein kleines, Renate.'], [0, 'Vierzehn Jahre hab ich auf den Trabi gewartet. Dann regnet’s rein.'], [3, 'Feierabend ist, wenn der Deckel voll ist.'], [1, 'Das war kein Stich, das war Notwehr.'], [3, 'Ich bin nur kurz hier. Seit Mittag.']];
