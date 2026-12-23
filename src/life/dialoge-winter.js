// Was die Leute in der Weihnachtszeit sagen. Gleicher Aufbau wie in dialoge.js, gilt nur in der Winteredition (core/edition.js). Gescherzt wird über Glühwein, Kälte, Geschenke und den Schwan, nicht über den Glauben.
const G = (filter, zeilen) => zeilen.map((z) => typeof z === 'string' ? { de: z, edition: 'winter', ...filter } : { de: z[0], edition: 'winter', ...filter, tipp: z[1] });
export const WINTERZEILEN = [
  ...G({}, [
    'Morgen ist Heiligabend. Ich hab schon alles. Also alles, was ich noch brauche, aufgeschrieben.', 'Handschuhe? Hab ich. Zwei linke. Von zwei verschiedenen Omas.', 'Mir ist nicht kalt. Ich zittere nur vor Vorfreude.',
    'Dieses Jahr schenken wir uns nichts. Das sagt sie jedes Jahr. Ich hab trotzdem was. Ich bin ja nicht lebensmüde.', 'Riechst du das? Mandeln. Ich wollte eigentlich nur einen Brief einwerfen.', 'Schnee im Dezember! Dass wir das noch erleben. Meine Tochter hält es für Puderzucker.',
    'Ich hab die Lichterkette in vier Minuten entwirrt. Bitte sag das weiter.', 'Zu Hause steht der Baum. Schief. Wir haben jetzt den Fußboden im Verdacht.', 'Was schenkt man jemandem, der alles hat und nichts davon findet?', 'Der Atem dampft, die Nase läuft. Einer von uns beiden ist also in Bewegung.',
    'Der Schwan trägt einen Schal. Einen roten. Ich hab aufgehört, Fragen zu stellen.', 'Pass auf dein Geschenkpapier auf. Es gibt hier einen Vogel, der hat eine Sammlung.', 'Frohe Weihnachten! Zu früh? Dann heb’s dir bis morgen auf.',
  ]),
  ...G({ ort: ['markt', 'collegienstrasse', 'schlossstrasse'] }, [
    'Erst der Glühwein, dann die Bratwurst. Andersrum ist es nur Abendbrot.', 'Kreppelchen! Sechs Stück. Die sind für alle. Ich bin heute alle.', 'Der Glühwein wärmt von innen. Von außen hab ich ihn jetzt auch.',
    'Ich steh in der Schlange. Wofür, weiß ich nicht. Aber sie ist lang, das muss gut sein.', 'Der dritte Becher ist wegen dem Pfand. Rein rechnerisch.', 'Mein Mann fährt Karussell. Er ist vierundfünfzig. Lass ihn.', 'Nur mal gucken, haben wir gesagt. Das war um elf.',
    'Die Pyramide dreht sich, der Markt dreht sich. Ich glaub, ich nehm mal ein Wasser.',
  ]),
  ...G({ ort: ['schlosskirche', 'lutherhaus', 'stadtkirche'] }, [
    '„Vom Himmel hoch“, das hat Luther für seine eigenen Kinder geschrieben. Hier in der Stadt. Das sing ich seit fünfzig Jahren falsch und laut.', 'Morgen um die Zeit ist die Kirche voll bis unters Dach. Ich komm eine Stunde früher. Der Trick ist: Das wissen alle.', 'Hör mal. Da probt ein Chor. Da bleibt man stehen, ob man will oder nicht.',
    'Meine Enkelin ist morgen im Krippenspiel ein Schaf. Sie hat einen Satz. Er ist kurz und sie kann ihn sehr gut.', 'Ein Lied, das fast fünfhundert Jahre hält. Meine Winterstiefel haben zwei geschafft.',
  ]),
  ...G({ ort: 'schwanenteich' }, ['Noch trägt das Eis nicht. Den Schwan auch nicht, aber der diskutiert das gerade.', 'Am Rand ist schon Eis. Bitte nicht drauf. Ich hab den nassen Hosenboden von 1986 noch in Erinnerung.', 'Die Kinder haben dem Schneemann mehr Charakter gegeben als mein Chef je hatte.', 'Siehst du das Rotkehlchen? Bleibt den Winter über hier und singt. Ohne Heizung. Und ich beschwer mich.']),
  ...G({ ort: ['elbe', 'land'] }, ['Hörst du die? Gänse. Kommen aus dem hohen Norden und finden es bei uns schön warm.', 'Die Störche sind in Afrika. Kluge Tiere. Meine Schwägerin auch.', 'So still ist die Elbe nur bei Schnee. Und wenn drüben Fußball läuft.']),
  ...G({ ort: ['siedlung', 'garten', 'wall'] }, ['Schneeschippen bis sieben, so steht es in der Satzung. Mein Nachbar schippt ab fünf. Zu mir rüber.', 'Wir haben den Wall für uns. Der Rest steht am Glühwein.', 'Ich such noch einen Baum. Einen kleinen. Nicht so einen wie letztes Jahr, der steht noch im Flur.']),
  ...G({ zeit: 'abend' }, ['Um vier ist es dunkel. Dafür leuchtet jetzt alles. Fairer Tausch.', 'In jedem Fenster ein Schwibbogen. Man könnte die Laternen sparen.', 'Jetzt noch ein Becher, und dann pack ich ein. Die Geschenke, nicht mich.']),
  ...G({ zeit: 'frueh' }, ['Kalt genug, dass die Tür zugefroren ist. Leider von innen, ich war schon draußen.', 'Frisch gefallen und noch keiner drübergelaufen. Ich steh hier seit zehn Minuten und trau mich nicht.']),
  ...G({ zeit: 'nacht' }, ['Schnee schluckt alles. Sogar meine Nachbarn. Herrlich.']),
  ...G({ typ: 'kind' }, ['Ich hab einen Schneeball in der Tasche. Für später. Meine Tasche ist jetzt nass.', 'Morgen kommt der Weihnachtsmann! Papa muss da immer kurz in den Keller.', 'Ich bin im Krippenspiel der dritte Hirte. Der wichtigste. Der mit der Lampe.', 'Mama sagt, noch eine Nacht. Das hat sie gestern auch gesagt, aber mit zwei.', 'Der Schneemann hat meine Mütze. Er darf sie behalten, der hat ja sonst nichts.', 'Wenn man die Zunge rausstreckt, schmeckt es nach nichts. Aber nach ganz viel nichts!']),
  ...G({ typ: ['oma', 'opa'] }, ['Kind, du bist ja viel zu dünn angezogen! Hier, nimm wenigstens den guten Rat.', 'Früher lag der Schnee bis hier. Oder ich war kleiner. Eins von beiden.', 'Kartoffelsalat und Würstchen. Heiligabend gibt’s Kartoffelsalat und Würstchen. Da wird nicht diskutiert.', 'Ich hab acht Paar Socken gestrickt. Sieben sind verplant. Welche Größe hast du?', 'Mein Stollen liegt seit November. Der wird jetzt langsam zutraulich.']),
  ...G({ typ: 'tourist' }, ['Wir sind nur wegen dem Weihnachtsmarkt hier. Und jetzt haben wir vier Kirchen gesehen und drei Becher Pfand.', 'Entschuldigung, der Schwan hat unseren Stadtplan. Ist das hier so üblich?']),
  ...G({ typ: 'student' }, ['Ich fahr morgen heim. Mit einer Tasche Wäsche und ohne Hausarbeit. Mama freut sich über beides.', 'Glühwein zählt als Obst. Steht so in keiner Studie.']),
  ...G({ typ: 'anzug' }, ['Weihnachtsfeier. Der Chef singt. Ich bin kurz telefonieren. Seit vierzig Minuten.', 'Ich brauch noch ein Geschenk. Für heute. Für jetzt gleich, um ehrlich zu sein.']),
  ...G({ typ: 'arbeiter' }, ['Streuen, schippen, streuen, schippen. Und dann kommt einer mit der Schwalbe und fährt genau durch.', 'Drei Strumpfhosen übereinander. Sag es keinem auf dem Bau.']),
  ...G({ typ: 'sport' }, ['Bewegung! Ist! Wärme! Und! Ich! Hasse! Sie!']),
  ...G({ typ: 'hund' }, ['Er heißt Krümel und hält Schnee für einen persönlichen Angriff.', 'Der Pullover ist von meiner Schwester. Der Hund trägt ihn mit Fassung.']),
  ...G({ typ: 'baum' }, ['Achtung, Baum von links! … Und jetzt von rechts!', 'Er sah kleiner aus. Im Wald sehen die alle kleiner aus.', 'Zwei Meter zehn. Unsere Decke ist bei zwei Meter. Wir reden nachher darüber.', 'Ich trage ihn, meine Frau hat ihn ausgesucht. So arbeiten wir seit neunzehn Jahren.']),
  ...G({ typ: 'schlitten' }, ['Schneller, Papa! Hat er gesagt. Seit dem Bahnhof sagt er das.', 'Ich bin das Pferd. Man gewöhnt sich dran.', 'Bergab wollte er lenken. Wittenberg hat keinen Berg. Glück gehabt.']),
  ...G({ typ: 'gluehwein' }, ['Vorsicht, heiß! Hab ich mir auch gesagt.', 'Der mit Schuss ist der mit der roten Tasse. Oder umgekehrt. Ich teste das noch.', 'Prost! Beziehungsweise: Wärme dich!', 'Ich halt den Becher nur zum Händewärmen. Leer wird er von allein.']),
  ...G({ typ: 'geschenke' }, ['Nicht schütteln! Es tickt. Es ist eine Uhr. Hoffe ich.', 'Frag nicht, was drin ist. Ich hab’s vor vier Tagen eingepackt und selbst vergessen.', 'Noch drei Läden, dann hab ich’s. Oder die Läden haben mich.']),
];
export const WINTERGRUSS = ['Frohe Weihnachten!', 'Schöne Feiertage!', 'Kalt, ne?', 'Frohes Fest!', 'Rutsch nicht aus!', 'Tach! Schönen Advent noch!'];
/** Sommersätze, die im Schnee keiner sagt */
export const SOMMERLICH = /\bEis\b|Rasenmäher|Radieschen|Schatten|Straßenbahn fällt aus|sitzen (jetzt )?draußen|Sonnen(creme|brand|brille)|Blumen/;
