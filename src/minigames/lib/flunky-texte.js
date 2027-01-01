// Alles, was beim Flunkyball gesagt wird. [Name, Satz]. Anrede und Frage auf dem Hof stehen hier ebenfalls (story/klassentreffen.js).
export const SAY = {
  los: [['Nadine', 'Gäste fangen an. Steht so in der Schulordnung. Ich muss es wissen, ich arbeite hier.'], ['Steffen', 'Regeln: Wer umwirft, trinkt. Wer steht, rennt. Fragen? Keine. Danke.'], ['Marko', 'Ich hab mich aufgewärmt. Einmal. 2016.']],
  winter: [['Marko', 'Kalt genug ist es ja. Der Kühlschrank ist heute der ganze Hof.'], ['Nadine', 'Glühwein geht nicht. Hat Rico probiert. Der Schaum war heiß.']],
  treffer: [['Franzi', 'Liegt! Trinken, trinken, trinken!'], ['Rico', 'Sauber! Hoch die Pulle!'], ['Steffen', 'Zufall. Ich renn ja schon.'], ['Marko', 'Och nö. Mein Rücken.']],
  daneben: [['Rico', 'Knapp. Also knapp am Schulhof vorbei.'], ['Nadine', 'Setzen, vier minus.'], ['Franzi', 'Egal. Die nächste sitzt.'], ['Marko', 'Die Flasche hat nicht mal gezuckt.'], ['Steffen', 'Ballistik war elfte Klasse.']],
  kippelt: [['Franzi', 'Sie kippelt! Sie kippelt! Sie steht.'], ['Rico', 'Fall doch einfach um. Mach ich auch immer.'], ['Nadine', 'Kippeln ist verboten. Alte Hausregel.']],
  franziTrifft: [['Franzi', 'Handball, sieben Jahre. Trinkt!'], ['Rico', 'Franzi wieder. Die kann das im Schlaf.']],
  ricoTrifft: [['Rico', 'Ich hab getroffen? Ich hab getroffen!'], ['Franzi', 'Rico! Das hat noch nie geklappt!']],
  wirDaneben: [['Rico', 'Wind. Eindeutig Wind.'], ['Franzi', 'Der Ball ist rund. Das ist sein Problem.'], ['Rico', 'Ich wollte sie nur erschrecken.']],
  sieTreffen: [['Franzi', 'Renn! Flasche, Ball, Linie!'], ['Rico', 'Lauf, ich halt solange dein Getränk!'], ['Franzi', 'Los, die trinken schon!']],
  sieDaneben: [['Marko', 'Die Flasche stand vorhin woanders.'], ['Steffen', 'Rechnerisch war das ein Treffer.'], ['Nadine', 'Das zählt nicht. Ich hatte was im Auge.'], ['Marko', 'Aufwärmen war das. Aufwärmen.']],
  schaum: [['Steffen', 'Zu gierig. Schaum ist kein Getränk.'], ['Franzi', 'Absetzen! Der Schaum gewinnt sonst!'], ['Nadine', 'Das schreib ich nicht ins Klassenbuch. Das kleb ich rein.']],
  strafe: [['Steffen', 'Stopp heißt Stopp! Strafschluck!'], ['Nadine', 'Ich hab Stopp gerufen. Ich ruf das beruflich.']],
  schnell: [['Marko', 'Wo kommt der denn her? War der bei uns im Sportkurs?'], ['Nadine', 'Zu schnell. Ich hatte grad erst angesetzt.']],
  langsam: [['Marko', 'Nimm dir Zeit. Schmeckt grad.'], ['Steffen', 'Danke für die Trinkpause.']],
  patzer: [['Marko', 'Sie will nicht stehen. Kenn ich von montags.'], ['Steffen', 'Der Boden ist schief. Ich reiche das ein.']],
  leer: [['Franzi', 'Du bist leer? Dann schrei uns an!']],
  eng: [['Nadine', 'Letzte Schlucke. Jetzt wird das ernst. Also albern ernst.'], ['Marko', 'Ich seh den Boden. Von der Flasche.']],
};
export const STOPP = ['STOPP!', 'Stopp! Flaschen runter!', 'STOPP! Finger weg!'];
/** Zeile auf der Ergebniskarte */
export const ENDE = {
  sieg: ['Leer, und alle haben es gesehen. Der Jahrgang gibt sich geschlagen.', 'Gewonnen. Nadine will Revanche, Marko will sich hinlegen.', 'Drei leere Flaschen, ein voller Erfolg.'],
  verloren: ['Die anderen waren schneller leer. Man kann auch mit Würde verlieren. Oder mit Durst.', 'Verloren. Steffen führt eine Tabelle und hat sie jetzt laminiert.', 'Knapp war es. In der Tabelle steht: „bemüht“.'],
};
/** Wie man danach nach Hause kommt, je nach Getränk */
export const HEIMWEG = { sterni: 'Und danach wird gelaufen, nicht gefahren. Die Schwalbe findet auch morgen noch hin.', frei: 'Alkoholfrei: Du dürftest fahren. Aber Laufen steht dir auch.', brause: 'Brause: fahrtüchtig, aber überzuckert. Lauf lieber ein Stück.' };
export const WAHL = { frage: { sommer: 'Eine Flasche für jeden. Was darf es sein? Gewinnen kann man mit allem.', winter: 'Eine Flasche für jeden, der Glühwein ist nur für die Hände. Was darf es sein? Gewinnen kann man mit allem.' },
  opt: [['sterni', { sommer: 'Ein Sterni.', winter: 'Ein Sterni. Kalt ist es ja schon.' }], ['frei', { sommer: 'Alkoholfrei.', winter: 'Alkoholfrei.' }], ['brause', { sommer: 'Brause. Die rote.', winter: 'Brause. Die schmeckt nach Sommer.' }]] };

/** Auf dem Hof, ohne Spiel */
export const HOF = {
  fern: ['Hallo! Hier hinten, auf dem Schulhof! Uns fehlt noch einer!', 'Ey! Hinten auf dem Hof! Hast du kurz Zeit?'],
  ruf: { sommer: ['Ey, du da! Komm mal rüber!', 'Hallo! Hast du kurz Zeit? Uns fehlt einer!'], winter: ['Ey, du da! Komm rüber, hier wird man warm!', 'Hallo! Dir ist doch auch kalt! Uns fehlt einer!'] },
  frage: { sommer: ['Klassentreffen, zehn Jahre Abi. Der Hausmeister weiß Bescheid und schaut weg. Uns fehlt einer, Kevin hat keinen Babysitter gekriegt. Spielst du eine Runde Flunkyball mit?'], winter: ['Klassentreffen, zehn Jahre Abi, im Schnee. Drinnen wäre warm, aber drinnen ist Schule. Uns fehlt einer, Kevin hat keinen Babysitter gekriegt. Spielst du eine Runde Flunkyball mit?'] },
  wieder: ['Na, doch noch Durst bekommen? Wir sind immer noch einer zu wenig. Eine Runde Flunkyball?', 'Du schon wieder. Gut. Kevin kommt nämlich wirklich nicht mehr. Spielst du mit?'],
  revanche: ['Nadine redet seit vorhin von Revanche. Tust du ihr den Gefallen?', 'Die Flaschen sind nachgefüllt. Noch eine Runde Flunkyball?'],
  spaeter: ['Kein Stress. Wir stehen hier noch. Wir haben früher auch schon hier rumgestanden.', 'Alles klar. Falls du es dir überlegst: Wir sind die mit dem Kasten.'],
  ja: 'Ja, ich bin dabei.', geld: 'Ja. Aber wir spielen um Geld.', nein: 'Später.',
  plausch: [['nadine', 'Ich unterrichte jetzt hier. Mathe. Ich hatte vier Punkte.'], ['marko', 'Da drüben hab ich nachgesessen. Schöne Aussicht.'], ['steffen', 'Ich komm direkt aus dem Büro. Sieht man das?'], ['rico', 'Der Baum war damals kleiner. Ich auch.'], ['franzi', 'Zehn Jahre. Und keiner hat den Taschenrechner zurückgegeben.'], ['marko', 'Früher hieß das Pausenaufsicht. Heute heißt das Klassentreffen.'], ['nadine', 'Wenn jetzt ein Schüler vorbeikommt, bin ich nicht da.'], ['rico', 'Kevin schreibt, das Baby schläft. Kevin auch.']],
};
