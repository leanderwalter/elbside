// Was die Leute in Wittenberg so sagen. Reine Daten plus Auswahl, keine Grafik.
// Zeile: { de, typ?, ort?, zeit?, wetter?, tipp? }. Filter sind Text oder Liste; je genauer eine Zeile passt, desto lieber wird sie genommen.
// typ = Art des Passanten (peds-typen.js), ort = Gegend (peds-netz.js, zone()), zeit = frueh|tag|abend|nacht, wetter = wie sky.weather.
// tipp: { spiel: 'angeln' } oder { ort: 'schwanenteich' } -> Angebot, den Weg auf der Karte zu zeigen.
import { WINTERZEILEN, SOMMERLICH, winterlich } from './dialoge-winter.js';
import { edition } from '../core/edition.js';
const G = (filter, zeilen) => zeilen.map((z) => typeof z === 'string' ? { de: z, ...filter } : { de: z[0], ...filter, tipp: z[1] });

export const ZEILEN = [
  ...WINTERZEILEN, // nur in der Winteredition: lage.edition === 'winter'
  // --- überall ---
  ...G({}, [
    'Tach.', 'Na, ooch unterwegs?', 'Morgen. Oder was gerade ist.', 'Ich geh nur gucken. Kaufen tu ich im Kopf.',
    'Hier kennt jeder jeden. Dich noch nicht. Gib dem Ganzen zehn Minuten.', 'Mein Schrittzähler ist heute sehr stolz auf mich.',
    'Neulich hab ich 95 Dinge aufgeschrieben, die mich stören. Dann war das Blatt voll.', 'Schönen Gruß zu Hause. Falls du eins hast.',
    'Ich hab’s eilig. Also setz ich mich gleich erst mal hin.', 'Nu. Mehr sag ich dazu nicht.', 'Nüscht Neues. Und das seit 1517.',
    'Entschuldigung, ich grüße sonst nur Leute mit Hund.', 'Wenn du was suchst: Es ist meistens links. Oder beim Bäcker.',
    'Berlin? Vierzig Minuten mit dem Zug. Wir reden trotzdem nicht drüber.', 'Mein Schwager sagt, ich rede zu viel. Mein Schwager redet gar nicht. Such’s dir aus.',
    'Alles in Laufweite hier. Man muss nur loofen.', 'Kann ich dir helfen? Nein? Gut, ich hätte auch nicht gewusst, wie.',
    'Du siehst aus, als hättest du heute noch was vor.', 'Ich warte auf meine Frau. Seit dem Schuhladen.', 'Weißt du noch, was du gerade wolltest? Ich nämlich nicht.',
  ]),
  // --- Tageszeit ---
  ...G({ zeit: 'frueh' }, [
    'Um die Zeit gehört die Stadt den Bäckern und den Krähen.', 'Sprich mich nach dem zweiten Kaffee noch mal an.', 'Früher Vogel. Ich nicht. Ich muss zur Schicht.',
    ['Riechst du das? Frische Brötchen. Da wird immer jemand zum Austragen gesucht.', { spiel: 'broetchen' }], 'Wer jetzt schon joggt, dem ist nicht zu helfen.', 'Die Sonne ist da. Ich noch nicht.',
  ]),
  ...G({ zeit: 'tag' }, [
    'Mittagspause. Die wichtigste Zeit zwischen Vormittag und Feierabend.', 'Bis zwölf hab ich gute Laune. Danach lohnt sich’s nicht mehr.', 'Der Tag ist jung. Ich hab ihn trotzdem schon satt.',
    'Heute ist ganz schön was los. Drei Leute auf einmal hab ich gezählt.',
  ]),
  ...G({ zeit: 'abend' }, [
    'Feierabend ist das schönste deutsche Wort. Kannst du nachschlagen.', 'Jetzt noch ein Bier auf dem Markt, dann ist der Tag gerettet.', 'Abends werden die Türme immer so golden. Kostet nicht mal Eintritt.',
    'Um acht klappen sie hier die Bürgersteige hoch. Also Beeilung.', 'Ich dreh nur noch eine Runde, damit der Hund … ach Mist, der Hund.',
  ]),
  ...G({ zeit: 'nacht' }, [
    'Pst. Die Stadt schläft. Also eigentlich immer, aber jetzt richtig.', 'Wer nachts hier rumläuft, hat entweder Dienst oder Thesen.', 'Ich kann nicht schlafen. Die Glocke sagt mir ja auch jede Viertelstunde, wie lange schon.',
    'Um diese Zeit sind nur noch Igel und Schichtarbeiter unterwegs. Du bist kein Igel, oder?', 'Kein Licht am Rad, aber Hauptsache, ein Lied auf den Lippen.', 'Hast du auch was hämmern gehört? Nein? Dann ist ja gut.',
  ]),
  // --- Wetter ---
  ...G({ wetter: ['rain', 'storm'] }, [
    'Schönes Wetter. Für Enten.', 'Der Schirm ist geliehen. Die nassen Füße gehören mir.', 'Bei Regen läuft hier das Wasser wieder in der Rinne wie früher. Nur überall.',
    'Ich steh hier nicht unter. Ich denke nach.', 'Das bisschen Regen. Das ist nur Luftfeuchtigkeit mit Ehrgeiz.', 'Der Garten freut sich. Der Garten muss ja auch nicht raus.',
  ]),
  ...G({ wetter: 'storm' }, [
    'Donner! In der Gegend überlegt man sich da zweimal, ob man was gelobt.', ['Wenn das so weitergeht, brauchen die am Fluss wieder Leute für die Sandsäcke.', { spiel: 'sandsaecke' }], 'Mein Schirm wohnt jetzt in Pratau.',
  ]),
  ...G({ wetter: 'snow' }, [
    'Schnee! Zieht euch warm an, die Straßenbahn fällt aus. Wir haben gar keine? Na bitte.', 'Unter dem Schnee sieht es überall aus wie frisch gestrichen.', 'Kopfsteinpflaster plus Schnee. Das ist kein Gehen, das ist Verhandeln.', 'Ich hab Streusalz in der Tasche. Man weiß ja nie.',
  ]),
  ...G({ wetter: 'fog' }, [
    'Heute ist der Turm wieder nur ein Gerücht.', 'Bist du echt oder Nebel? Sag mal was.', 'Bei dem Nebel hab ich eben eine Laterne gegrüßt. Sie war höflicher als du.', 'Typisch Elbe. Kommt nicht selber, schickt den Dunst.',
  ]),
  ...G({ wetter: 'clear', zeit: ['tag', 'abend'] }, [
    'So ein Himmel, und keiner hat ihn bestellt.', 'Sonne! Da muss man raus, sonst fragt nachher einer.', 'Bei dem Wetter ist die Eisschlange länger als die Schlosskirche.', ['Bei dem Wetter müsste man aufs Wasser.', { ort: 'elbe' }],
  ]),
  ...G({ wetter: 'cloudy' }, ['Grau ist auch eine Farbe. Meine Schwägerin hat das ganze Haus so.', 'Regnet’s noch oder schon wieder nicht?']),
  // --- Orte ---
  ...G({ ort: 'markt' }, [
    'Luther und Melanchthon stehen hier seit dem 19. Jahrhundert und reden kein Wort miteinander.', 'Treffpunkt „unterm Luther“. Es gibt zwei Denkmäler. Rate mal, wie oft das schiefgeht.', 'Das Rathaus ist Renaissance. Die Formulare auch.',
    'Vom Markt aus ist alles in fünf Minuten erreichbar. Außer ein Parkplatz.', 'Samstags riecht’s hier nach Bratwurst. Montags nur noch nach Hoffnung.', 'Siehst du die Taube auf Luthers Kopf? Die sitzt da jeden Tag. Die hat auch eine Meinung.',
    ['In der Stadtkirche suchen sie Leute mit Gefühl für Glocken. Und mit Ohrstöpseln.', { spiel: 'glocken' }], 'Wer hier dreimal ums Denkmal läuft, ist entweder Tourist oder hat seine Kinder verloren.',
  ]),
  ...G({ ort: 'schlossstrasse' }, [
    'Immer geradeaus, dann stößt du auf die Schlosskirche. Nicht wörtlich, bitte.', 'Der Bach in der Straße ist Absicht. Die Leute, die reintreten, nicht.', 'Ich zähl die Touristen, die in die Rinne treten. Heute: vier. Es ist noch früh.',
    ['Im Cranach-Hof drucken sie noch von Hand. Da geht mehr Farbe auf den Lehrling als aufs Papier.', { spiel: 'druckerei' }], 'Lucas Cranach war Maler, Apotheker, Weinhändler, Drucker und Bürgermeister. Und ich schaff nicht mal den Abwasch.',
    'Vorne Kirche, hinten Kirche, dazwischen Eis. So plant man eine Stadt.',
  ]),
  ...G({ ort: 'collegienstrasse' }, [
    'Die Collegienstraße ist so lang, da wird man unterwegs älter und klüger.', 'Hier haben sie früher studiert. Heute vergleichen sie Schuhe.', 'Achtung, Rinne! … Wollte ich nur mal gesagt haben.',
    'Am Ende steht das Lutherhaus. Wenn du an der Ampel bist, warst du zu begeistert.', 'Früher Universität von Weltrang, heute Fußgängerzone von Rang. Auch schön.', ['Da hinten sammelt sich wieder so eine Reisegruppe. Die laufen jedem nach, der einen Schirm hochhält.', { spiel: 'reisegruppe' }],
    'Drei Bäcker auf hundert Meter. Wittenberg nimmt das mit dem täglich Brot ernst.',
  ]),
  ...G({ ort: 'schlosskirche' }, [
    'Die Tür ist aus Bronze. Da nagelt keiner mehr was dran. Wurde alles versucht.', 'Der Turm hat knapp 300 Stufen. Ich hab bei 40 beschlossen, dass die Aussicht unten auch gut ist.', '„Ein feste Burg ist unser Gott“ steht da oben rundherum. Man muss nur ziemlich lange im Kreis laufen.',
    'Kein Foto mit Hammer, bitte. Das machen alle.', ['Wer oben auf dem Turm steht, kommt auf dumme Ideen. Sehr dumme. Sehr hohe.', { spiel: 'turmsprung' }], 'Ob er die Thesen nun selber angeschlagen hat oder nicht: Der Mann hatte ein Händchen für Orte.',
    ['Wer schnell hämmern kann, ist hier goldrichtig.', { spiel: 'thesen' }],
  ]),
  ...G({ ort: 'lutherhaus' }, [
    'Eigentlich hat hier Katharina den Laden geschmissen. Er hat geredet, sie hat gebraut.', 'Kinder, Studenten, Gäste und ein Hausherr mit Meinung. Die arme Frau.', 'Das Lutherhaus wird gerade saniert. Der Luther ist umgezogen. Ein Haus weiter.', 'Der Zar Peter hat hier mal was an die Wand gekritzelt. Heute ist das Denkmalschutz. Bei mir war’s Taschengeld.', 'Unter dem Haus haben sie Luthers Klo ausgegraben. Weltgeschichte beginnt im Kleinen.', 'Früher Kloster, dann Familie. Der Garten hat beides überlebt.',
  ]),
  ...G({ ort: 'wall' }, [
    'Wo jetzt der Park ist, war früher die Festung. Heute verteidigen ihn die Hundebesitzer.', 'Einmal um den Wall ist genau ein Eis weg.', ['Am Schwanenteich fehlt wieder was. Bestimmt Papier. Frag nicht mich, frag den Schwan.', { ort: 'schwanenteich' }], 'Hier im Grünen vergisst man glatt, dass man eigentlich zum Amt wollte.',
    ['Nachts sollen hier welche um den Wall rasen. Hab ich gehört. Von mir selbst, ich lag wach.', { spiel: 'strassenrennen' }],
  ]),
  ...G({ ort: 'schwanenteich' }, [
    'Der eine Schwan heißt Martin. Protestiert gegen alles.', 'Halt dein Papier fest. Ernsthaft. Fahrschein, Stadtplan, Butterbrot, egal.', 'Füttern verboten. Er nimmt sich’s eh selber.', 'Letzte Woche hat er meine Einkaufsliste gefressen. War auch nicht viel drauf.', 'Er guckt schon wieder. Nicht hinschauen. Und nicht rascheln.',
  ]),
  ...G({ ort: 'elbe' }, [
    'Die Elbe hat Zeit. Nimm dir ein Beispiel.', 'Am Pegel sagen sie: Unter einem Meter schimpfen die Schiffer. Über sechs Meter schimpfen alle.', ['Der da am Ufer angelt seit Stunden. Er sagt, es geht nicht um den Fisch. Das sagen alle ohne Fisch.', { spiel: 'angeln' }], 'Elberadweg: rechts Hamburg, links Dresden. Dazwischen Gegenwind, in beide Richtungen.',
    'Der Deich ist der höchste Punkt weit und breit. Nicht runterfallen.', ['Am Wasser machen sie wieder Rennen. Mit Booten. Der Letzte paddelt nach Hause.', { spiel: 'bootsrennen' }], 'Wenn du eine Flaschenpost findest: Die ist von mir. Bitte ungelesen zurück.',
  ]),
  ...G({ ort: 'bahnhof' }, [
    'Der Zug ist pünktlich. Nur halt nicht heute.', 'Gleis 2, Gleis 3 … am Ende stehst du sowieso am falschen.', 'Mit dem ICE ist man in einer halben Stunde in Leipzig. Wenn er hält. Er hält meistens.', 'Ich hol nur wen ab. Seit vorhin. Vorhin war gestern.', 'Hier steigen sie aus und fragen nach Luther. Als ob der sie abholt.',
    ['Fahrkarte gut festhalten, sonst freut sich der Schwan.', { ort: 'schwanenteich' }],
  ]),
  ...G({ ort: 'piesteritz' }, [
    'Willkommen in der Werkssiedlung. Hier wohnt man seit über hundert Jahren wie auf der Modelleisenbahn.', 'Autos bleiben draußen. Steht da. Lies.', 'Jedes Haus ein bisschen anders. Nur die Hecken, die sind gleich. Wehe.', 'Bei uns hört man nachts die Rosen wachsen. Und Herrn Lehmann schnarchen.',
  ]),
  ...G({ ort: 'garten' }, [
    'Hecke: ein Meter fünfundzwanzig. Ich hab einen Zollstock dabei.', 'Zucchini? Nimm. Bitte. Nimm viele.', 'Mittagsruhe ist von eins bis drei. Atmen ist erlaubt.', 'Mein Gartenzwerg ist weg. Der Nachbar grinst. Ich schreib alles auf.', 'Radieschen brauchen vier Wochen. Mein Rasenmäher braucht seit März.',
  ]),
  ...G({ ort: 'siedlung' }, [
    'Bei uns in der Straße passiert nischt. Und alle gucken zu.', 'Die Post war schon da. Bei allen. Ich hab’s gesehen.', 'Wenn du hier parkst, kennt um fünf jeder dein Kennzeichen.', 'Dienstag ist Papiertonne. Gib’s weiter.', 'Der Bus kommt gleich. Gleich ist hier eine Himmelsrichtung.', 'Hier draußen ist es ruhig. Bis einer den Laubbläser findet.',
  ]),
  ...G({ ort: 'land' }, [
    'Wenn du hier wen triffst, dann mit Absicht.', 'Da hinten: Kraniche. Davor: ich. Dazwischen: Feld.', 'Netz gibt’s hier keins. Dafür Rehe.', 'Zur Stadt? Immer auf die zwei Türme zu. Hat vor fünfhundert Jahren auch schon geklappt.',
  ]),
  ...G({ ort: 'hafen' }, [
    'In Kleinwittenberg riecht’s nach Fluss und Diesel. Also nach Urlaub.', 'Die Kähne werden weniger. Die Geschichten länger.', 'Früher hieß es Hafen, heute heißt es Aussicht.',
  ]),
  // --- Oma und Opa ---
  ...G({ typ: 'oma' }, [
    'Kindchen, du bist ja ganz dünn. Hast du gegessen? Wirklich?', 'Meine Tasche ist schwer, aber da sind Kartoffeln drin, also ist es gut.', 'Zu meiner Zeit hat man noch zurückgegrüßt. Ach, hast du ja.', 'Ich fahr nicht Bus. Der Fahrer war mal mein Schüler.',
    'Wer rennt, verpasst die Nachbarn.', 'Das Knie sagt Regen. Das Knie irrt sich nie.', 'Nimm ein Bonbon. Ist nur ein bisschen angelutscht. Vom Papier!', 'Ich war 43 Jahre in derselben Straße. Die Straße heißt jetzt anders. Ich nicht.',
  ]),
  ...G({ typ: 'opa' }, [
    'Früher war hier alles Baustelle. Heute auch, aber mit Schildern.', 'Ich guck nur, ob die das richtig machen. Machen sie nicht.', 'Mein Trabant ist von achtundachtzig. Hat nie was gehabt. Außer Rost, Blech und Motor.', 'Junger Mensch, das Pflaster hab ich mit verlegt. Den schiefen da auch.',
    'Dreißig Jahre Schicht im Werk. Jetzt hab ich Freischicht. Lebenslang.', 'Skat ist kein Spiel. Skat ist Außenpolitik.', 'Ich hab das Handy dabei. Aus. Für Notfälle.', 'Ruhestand heißt nicht, dass man stillhält. Sag das mal meinem Rücken.',
  ]),
  ...G({ typ: 'kind' }, [
    'Bist du berühmt?', 'Ich darf nur bis zur Laterne. Aber welche, hat keiner gesagt.', 'Ich hab einen Zahn verloren. Weißt du, wo?', 'Wetten, ich bin schneller? Ha! Du hast geblinzelt!', 'Wenn ich groß bin, werd ich Schwan.', 'Luther hat Zettel an die Tür geklebt. Ich darf das nicht.',
    'Ich hab Martin eine Mathearbeit gegeben. Weg ist weg.', 'Mein Eis ist runtergefallen. Es war Schlumpf.',
  ]),
  ...G({ typ: 'student' }, [
    'Ich schreib meine Arbeit über Ablasshandel. Abgabe war gestern. Kennst du jemanden, der was erlässt?', 'Luther hatte 95 Thesen. Ich brauch eine. Eine!', 'Kaffee ist auch eine Fachrichtung.', 'Meine WG ist im Altbau. Der Putz wohnt inzwischen im Bett.', 'Ich bin fürs Lernen hergezogen. Und wegen der Miete. Wegen der Miete.',
    ['Unten am Markt hab ich gestern Pfandflaschen für drei Euro gefunden. Größter Tag des Semesters.', { ort: 'markt' }],
  ]),
  ...G({ typ: 'arbeiter' }, [
    'Wir reißen das nur kurz auf. Kurz ist ein Fachbegriff.', 'Unter jedem Stein hier liegt ein älterer Stein. Und dann kommt der Archäologe.', 'Frühstück um neun. Sonst stimmt die Statik nicht.', 'Das alte Röhrwasser läuft seit dem 16. Jahrhundert. Aus Holz. Und mein Wasserhahn tropft nach zwei Jahren.', 'Nicht treten, das ist frisch. … Na, jetzt hat’s Charakter.',
  ]),
  ...G({ typ: 'anzug' }, [
    'Ich hab gleich einen Termin. Ich hab immer gleich einen Termin.', 'Können wir das bilateral klären? Also: Tach.', 'Ich arbeite in Berlin und wohne hier. Oder umgekehrt, ich seh das nur im Kalender.', 'Diese App mit den Parksünden? Da hab ich schon eine Zehnerkarte.', 'Mein Schuh steckt im Pflaster. Tun Sie, als wäre nichts.',
  ]),
  ...G({ typ: 'sport' }, [
    'Kann nicht … reden … Puls!', 'Noch zwei Runden um den Wall. Das hab ich vor zwei Runden auch gesagt.', 'Bestzeit! Also für mich. Also heute.', 'Dehnen wird überschätzt. Au.', 'Ich lauf nicht weg. Ich lauf im Kreis. Das ist was anderes.',
  ]),
  ...G({ typ: 'tourist' }, [
    'Entschuldigung, ist das hier das Heidelberg?', 'Sind Sie von hier? Dürfen wir Sie fotografieren?', 'Wo genau ist die Tür? Ich hab extra einen Hammer … nein, Spaß. Nein, wirklich. Wo?', 'Im Reiseführer steht „beschaulich“. Ich hab jetzt alles beschaut.', 'Wir machen Europa in neun Tagen. Luther hat bis elf Uhr Zeit.',
    'Ich hab schon 400 Fotos. 380 davon sind die Tür.', 'Sehr schön, sehr alt. Gibt es auch was mit Rolltreppe?', 'Meine Füße protestieren. Das ist hier ja erlaubt.', 'Ist der Luther aus Plastik im Laden der echte?', 'Nur eine Frage: Wo ist die nächste Toilette? Es ist keine theologische Frage.',
  ]),
  ...G({ typ: 'hund' }, [
    'Der tut nix. Der kann auch nix.', 'Er heißt Doktor. Doktor Pfote. Fragen Sie nicht, die Kinder.', 'Er zieht nicht, er schlägt vor.', 'Sie mag dich. Sie mag auch Mülltonnen, bild dir nichts ein.', 'Tüte? Hab ich. Immer. Siehst du? Tüte. Zwei Tüten.',
  ]),
  ...G({ typ: 'kinderwagen' }, [
    'Pssst! Eine Stunde Kopfsteinpflaster hat das gedauert.', 'Er schläft nur, wenn ich gehe. Ich gehe seit Dienstag.', 'Gegen das Pflaster hilft nur Federung. Und Liebe. Vor allem Federung.', 'Wie alt? Elf Monate. Oder hundert. Je nach Nacht.',
  ]),
  ...G({ typ: 'rad' }, [
    'Klingeling! … Die richtige ist kaputt.', 'Fahrrad ist das schnellste Verkehrsmittel der Altstadt. Gleich nach Gerüchten.', 'Kopfsteinpflaster ist gut für die Bandscheiben. Sagt mein Orthopäde, der hat ein Boot.',
  ]),
  ...G({ typ: 'lieferung' }, [
    'Paket für Lehmann? Bist du Lehmann? Willst du Lehmann sein?', 'Dritter Stock, kein Aufzug, Hantelset. Ich liebe meinen Beruf.', 'Ich war da. Sie waren nicht da. So beginnt jede meiner Geschichten.', 'Die Pizza ist noch warm. Der Rest von mir auch.',
  ]),
  ...G({ typ: 'moench' }, [
    'Gott zum Gruße! Kostümführung, zwölf Euro, ermäßigt acht.', 'Die Kutte kratzt. Historisch korrekt, sagt die Chefin.', 'Ich hab die Thesen dabei. Laminiert.', 'Unter der Kutte: Turnschuhe. Verrat mich nicht.',
  ]),
  ...G({ typ: 'guide' }, [
    'Bitte zusammenbleiben. Letztes Mal hab ich zwei in Dessau wiedergefunden.', 'Rechts sehen Sie Geschichte. Links auch. Unten: die Rinne. Zu spät.', 'Der Schirm ist oben, damit Sie mich finden. Nicht, weil ich pessimistisch bin.',
  ]),
  // --- Ortskunde (aus docs/recherche/alltag-humor.md); Mundart nur bei Alten, Marktleuten, Fischern ---
  ...G({ ort: ['markt', 'schlossstrasse', 'collegienstrasse', 'altstadt'] }, [
    'Unser altes Bier hieß Kuckuck. Die Studenten sagten, der ruft hier das ganze Jahr. Vor allem nach Nachschub.', '1524 sollte die Welt untergehen. Der Bürgermeister ist mit einem Viertel Bier auf den Dachboden. Guter Mann.', 'Hamlet hat hier studiert. Hat dann abgebrochen. Sein oder Nichtsein, Regelstudienzeit.', 'Faust soll hier auch gewohnt haben. Schlechter Nachbar, gute Geschichten.',
    'Luther steht hier in Bronze. 2010 stand er achthundertmal da. In Plastik. In vier Farben. Mein Nachbar hat den grünen.', 'Die Schildbürger sollen von hier kommen. Beweisen kann ich nichts. Aber hast du die Ampelschaltung gesehen?', '172 Häuser haben hier mal selber Bier gebraut. Das waren noch Nachbarschaften.', 'Nudeln mit Luther drauf, Socken mit Luther drauf. Nur Luther mit Socken, das gibt’s nicht.', 'Unsere Kennzeichen fangen mit WB an. Weltbekannt. Oder wohl beinahe.',
    'Der Bus kommt einmal die Stunde. Dafür dann richtig.',
  ]),
  ...G({ ort: 'bahnhof' }, ['Im Warteraum sind 24 Sitzplätze. Ich kenn sie alle.', 'Bus kommt Minute 58, Zug fährt Minute 48. Wer das geplant hat, fährt Auto.', 'Der ICE hat 95 Minuten Verspätung. Wir bitten um Ablass.', 'Das Klo spült hier mit Regenwasser. Bei Trockenheit bitte beten.']),
  ...G({ ort: 'piesteritz' }, ['Größte autofreie Siedlung Deutschlands. Und trotzdem find ich nie einen Parkplatz. Ach so. Deshalb.', 'Grün-Weiß spielt am Wochenende. Ich brüll schon mal warm.']),
  ...G({ ort: 'elbe' }, ['Im Stadtwappen schwimmt ein Lachs. Gesehen hat den lange keiner. Der weiß, warum.', 'Ein Biber wohnt hier irgendwo. Fleißiger Kerl. Alles ohne Baugenehmigung.', 'E-e-e-elberadweg, h-h-haben sie gesagt. K-k-kein Wort von Kopfstein.']),
  ...G({ ort: 'hafen' }, ['Früher fuhr hier die Fähre. Der Fährmann hat nebenbei Bier verkauft. Oder umgekehrt.', 'Ich warte uffs Schiff. Wann das kommt? Das weiß mer nich.']),
  ...G({ ort: 'schlosskirche' }, ['Die Holztür ist 1760 verbrannt. Die aus Bronze hält. Man lernt ja dazu.', 'Vielleicht hat er die Thesen auch nur geklebt. Klingt halt nicht so gut im Film.', '95 Thesen an die Tür, und keiner hatte ’ne Genehmigung.']),
  ...G({ typ: 'opa' }, ['Mir wissen ooch was. Mir sagen’s bloß nich.', 'Harrejeh, is das heite wieder voll hier. Fünf Leite!', 'Liewer loofe ich. In so ein Ding setz ich mich nich nin.', 'Was zu viel is, is zu viel. Aber gut war’s schon.']),
  ...G({ typ: 'oma' }, ['Nee, awwer so teier alles! Fürs Brötchen. Fürs BRÖTCHEN!', 'Nu joa. Es muss ja. Und wenn’s nich muss, dann ooch.', 'Der Kuchen is von heite. Der Klatsch is von gestern, aber gut durchgezogen.', 'Loof nich so schnell, Kindchen. Die Kirche steht noch.']),
  ...G({ typ: 'tourist', ort: ['lutherhaus', 'markt', 'schlossstrasse'] }, ['Entschuldigung, wo ist die Tür? Welche? Na, DIE Tür!', 'Milchreis mit Bratwurst. Die haben mir Milchreis mit Bratwurst gebracht. Und es war gut. Ich bin verwirrt.']),
  ...G({ typ: 'kind', ort: ['markt', 'schlossstrasse', 'lutherhaus'] }, ['Beim Umzug bin ich die Käthe. Dann hab ich hier das Sagen.']),
  ...G({ typ: 'rad', ort: ['schlossstrasse', 'collegienstrasse', 'markt', 'schlosskirche'] }, ['K-k-kopf-st-stein-pf-pflaster!']),
  // --- Mischungen ---
  ...G({ typ: 'oma', wetter: ['rain', 'storm'] }, ['Kind, setz dir was auf! Du holst dir den Tod, und dann hab ich wieder keinen zum Reden.']),
  ...G({ typ: 'opa', wetter: 'fog' }, ['Bei Nebel ist die Stadt am schönsten. Da sieht man die Neubauten nicht.']),
  ...G({ typ: 'kind', wetter: 'snow' }, ['Schneeball auf Luther gibt zehn Punkte. Sagt mein Bruder. Mein Bruder hat Hausarrest.']),
  ...G({ typ: 'kind', zeit: ['abend', 'nacht'] }, ['Ich muss um sieben zu Hause sein. Wie spät … oh.']),
  ...G({ typ: 'tourist', wetter: ['rain', 'storm'] }, ['Im Prospekt war die Stadt trocken.', 'Der Regen ist inklusive, sagt der Reiseleiter.']),
  ...G({ typ: 'tourist', zeit: 'nacht' }, ['Unser Hotel war eben noch genau hier.']),
  ...G({ typ: 'tourist', ort: 'schlosskirche' }, ['Da! Die Tür! Halt mal den Selfie-Stick. Und den Mann.', 'Fünfhundert Jahre alt! … Neunzehntes Jahrhundert? Egal, lächeln!', 'Können Sie ein Foto machen? Tür ganz drauf, Bauch nicht.']),
  ...G({ typ: 'tourist', ort: 'markt' }, ['Welcher von beiden ist jetzt der Luther? Der mit dem Buch? Die haben beide ein Buch!']),
  ...G({ typ: 'student', zeit: 'nacht' }, ['Um die Zeit bin ich am produktivsten. Ich hab gerade ein Komma gelöscht.']),
  ...G({ typ: 'sport', wetter: ['rain', 'storm', 'snow'] }, ['Es gibt kein schlechtes Wetter, nur … nee, es ist schlecht.']),
  ...G({ typ: 'anzug', ort: 'bahnhof' }, ['Verspätung ist auch nur Homeoffice im Stehen.']),
  ...G({ typ: 'hund', ort: ['wall', 'schwanenteich'] }, ['Vom Schwan hält er Abstand. Der hat ihm mal die Leine geklaut. Aus Papier war die nicht mal.']),
  ...G({ typ: 'arbeiter', zeit: 'frueh' }, ['Sechs Uhr dreißig, Presslufthammer. Der Klang der Heimat.']),
];

/** Kurze Rufe beim Zur-Seite-Springen */
export const AUSWEICHEN = [
  'Mensch, Kinder!', 'Hoppla!', 'Ey! Das ist ein Gehweg!', 'Sachma!', 'Huch!', 'Fußgängerzone! Fuß! Gänger!', 'Links ist auch noch frei!', 'Mein Eis!', 'Heiliger Bimbam!', 'Achtung, Rinne! Und Auto!', 'Führerschein im Lotto?',
  'Bremse ist die in der Mitte!', 'Ich hab Vorfahrt! Moralisch!', 'Holla, die Elbe!', 'Meine Kartoffeln!', 'Nu mach aber mal halblang!', 'Das war mein guter Fuß!', 'Tempo dreißig! DREISSIG!', 'Uff!', 'Junge, Junge!', 'Ich spring hier nicht zum Spaß!', 'Geht’s noch?!',
];
/** Schimpfen nach dem Aufstehen */
export const SCHIMPFEN = [
  'Haben Sie Tomaten auf den Scheinwerfern?', 'Alles gut. Nix passiert. Ich bin trotzdem beleidigt.', 'Das schreib ich auf! These 98!', 'Fünfhundert Jahre Pflaster überlebt, und dann du.', 'Nichts gebrochen. Außer meinem Vertrauen.', 'Ich kenn deine Oma! Ich kenn hier ALLE Omas!',
  'Die Hose war neu! Also, neu für mich.', 'Das gibt einen Leserbrief. Mit Ausrufezeichen!', 'So. Und jetzt noch mal in langsam.', 'Ich bin weich gefallen. Auf den Einkauf. Du schuldest mir Quark.', 'Wo hast du fahren gelernt? Autoscooter?', 'Da hört sich ja wohl alles auf!', 'Meine Brille! … Ach, auf der Nase.', 'In Dessau hätte es das nicht gegeben!',
  'Ich zähl jetzt bis zehn. Lateinisch.', 'Puh. Einmal Pflaster zum Mitnehmen.',
];
/** wenn der Spieler jemanden zu Fuß anrempelt */
export const REMPELN = ['Na, na, na.', 'Entschuldigung. Also du dich bei mir.', 'Hier ist Platz für zwei. Nebeneinander.', 'Hey! Ich bin doch kein Drehkreuz.', 'Obacht.', 'Haben wir’s eilig, ja?', 'Rempeln ist kein Hallo.', 'Autsch. Mein Ellenbogen kennt dich jetzt.', 'Schulter an Schulter. Fast romantisch.', 'Du hast da einen Menschen übersehen.'];
/** wenn gehupt wird */
export const HUPE = ['Selber!', 'Ich hör noch gut, danke!', 'Hupen macht auch keinen Parkplatz.', 'Ja, ja. Tröt.', 'Musik! Endlich!', 'Die Glocken sind schöner.'];
/** schaut dem Spieler beim Springen, Fallen, Schwimmen zu */
export const STAUNEN = ['Hast du das gesehen?!', 'Das ist doch nicht mehr normal.', 'Das filmt mir keiner. Das glaubt mir keiner.', 'Applaus! Und jetzt zum Arzt.', 'So was hätten wir früher auch gemacht. Haben wir aber nicht.'];
/** Kinderfragen beim Schaufenster, vor sich hin gesagt */
export const SCHAUFENSTER = ['Brauch ich das? Nein. Will ich das? Ja. Mist.', 'Luther-Socken. Luther-Nudeln. Luther-Quietscheente. Fehlt nur Luther-Ruhe.', 'Das hatte ich doch schon. In Größe jung.', 'Im Schaufenster seh ich aus wie mein Vater.', '„Sonderposten“. So fühl ich mich auch.', 'Zu teuer. Aber gucken ist gratis.'];
export const FOTO = ['Und jetzt alle mal protestantisch gucken!', 'Noch eins. Du hast geblinzelt.', 'Die Tür ein Stück nach links, bitte.', 'Ist die Kappe noch drauf? Die Kappe ist noch drauf.', 'Bitte recht freundlich. Bitte überhaupt freundlich.', 'Das wird mein Profilbild. Für immer.'];

/** Gespräche zu zweit, die man im Vorbeigehen aufschnappt: abwechselnd A, B, A … */
export const PLAUSCH = [
  ['Hast du gehört? Lehmanns haben jetzt einen Mähroboter.', 'Und?', 'Der ist abgehauen.'],
  ['Wie geht’s?', 'Muss ja.', 'Und selber?', 'Muss auch.'],
  ['Die wollen den Markt neu pflastern.', 'Schon wieder?', 'Noch immer.'],
  ['Mein Enkel studiert jetzt.', 'Was denn?', 'Lange.'],
  ['Der Schwan hat gestern einen Strafzettel gefressen.', 'Von wem?', 'Von mir. Ich hab ihm danke gesagt.'],
  ['Gehen wir noch ein Eis essen?', 'Es sind acht Grad.', 'Zwei Kugeln.'],
  ['Weißt du, was ein Brötchen jetzt kostet?', 'Sag’s nicht.', 'Ich sag’s.', 'Sag’s nicht!'],
  ['Ich hab jetzt so eine Uhr, die sagt mir, wann ich schlafen soll.', 'Das macht bei mir die Tagesschau.'],
  ['Kommst du mit auf den Turm?', 'Wie viele Stufen?', 'Knapp dreihundert.','Ich winke dir.'],
  ['Stell dir vor, die haben ein Blatt gefunden. Die 96.', 'Die 96. was?', 'These!', 'Bestimmt was mit Parken.'],
  ['Meine Zucchini sind explodiert.', 'Die Ernte?', 'Nein. Explodiert.'],
  ['Zum Stadtfest geh ich als Melanchthon.', 'Du bist eins neunzig.', 'Dann eben als sein Denkmal.'],
  ['Hörst du die Glocke?', 'Welche?', 'Siehste. Deshalb sollst du zum Ohrenarzt.'],
  ['Wir hätten da vorne links gemusst.', 'Ich weiß.', 'Und warum …', 'Weil du recht hattest.'],
  ['In der Elbe soll ein Wels sein, so groß wie ein Moped.', 'Wer sagt das?', 'Der mit dem Moped.'],
  ['Schön ruhig heute.', 'Ja.', '…', 'Fast zu ruhig.', 'Jetzt hast du’s kaputt gemacht.'],
  ['Mein Mann repariert den Wasserhahn selbst.', 'Oh. Und wo wohnt ihr jetzt?'],
  ['Hast du abgenommen?', 'Nein, nur ausgeatmet.'],
];
/** Fremdenführer vor der Schlosskirche */
export const FUEHRUNG = [
  'Meine Herrschaften, hier an dieser Tür begann es. Bitte nicht anlehnen, die ist aus Bronze und Sie sind müde.', 'Der Turm ist 88 Meter hoch. Wer raufgeht, kommt verändert zurück. Vor allem in den Waden.', 'Die ursprüngliche Holztür ist 1760 verbrannt. Nein, Sie können sie trotzdem nicht im Shop kaufen.',
  'Folgen Sie dem Schirm! Der Schirm kennt den Weg! Ich folge ihm auch nur.', 'Wer die Audioguides wieder auf Italienisch gestellt hat: Danke. Das war sehr unterhaltsam.', 'Auf diesem Platz haben schon Kaiser gestanden. Und Reisebusse. Die Busse waren im Weg.', 'Drinnen bitte leise. Draußen eigentlich auch.', 'Fragen? … Nein, der Souvenirladen kommt später. Ja. Versprochen.',
  'Und jetzt alle nach oben gucken. Und jetzt wieder nach unten: Die Rinne!', 'Zählen wir kurz durch. Zweiundzwanzig. Vorhin waren wir achtzehn. Herzlich willkommen!',
];
/** Straßenmusik, wenn man vorbeigeht */
export const APPLAUS = ['Zugabe!', 'Schön! Kennt keiner, aber schön.', 'Der spielt besser als mein Radio.', 'Lauter! Meine Schwiegermutter wohnt da oben!'];
/** ganz kurze Antworten, wenn man dieselbe Person noch mal anspricht */
/** im Vorbeigehen, ungefragt */
export const GRUSS = { morgen: ['Morjen!', 'Moin.', 'Guten Morgen. Also, Morgen jedenfalls.', 'Na, ooch schon wach?'], tag: ['Tach.', 'Na?', 'Tachchen!', 'Hallöchen.', 'Und? Muss, ne?', 'Schönes Wetter. Noch.'], abend: ['’n Abend.', 'Na, ooch noch unterwegs?', 'Schön’n Feierabend!', 'Nabend!'], nacht: ['Pst.', 'Du ooch nich im Bett?', 'Nacht.'], regen: ['Sauwetter!', 'Von oben nass, von unten auch.', 'Heute wächst der Rasen.'] };
export const NOCHMAL = ['Wir hatten doch gerade.', 'Schon wieder du? Na gut: Tach.', 'Mehr weiß ich nicht. Das war schon viel.', 'Ich hab jetzt alles gesagt, was ich sagen wollte. Heute.', 'Du bist hartnäckig. Politik wäre was für dich.', 'Frag den Nächsten, ich hab Pause.', 'Okay, ein Geheimnis: Ich hab keins.'];
/** allgemeine Tipps, {name} = Minispiel, {weg} = "400 m Richtung Westen" */
export const SPIELTIPPS = [
  'Langeweile? „{name}“, {weg}. Mein Neffe redet von nichts anderem.', 'Bei „{name}“ suchen sie noch Leute. {weg}, kannst du nicht verfehlen.', 'Warst du schon bei „{name}“? {weg}. Ich hab da Silber geholt. Na ja. Fast Bronze.', 'Psst: „{name}“. {weg}. Aber von mir hast du das nicht.', 'Hinten, {weg}, da läuft „{name}“. Da lachen alle. Nur der Letzte nicht.',
];

const RECHT = { frueh: [5, 9], tag: [9, 18], abend: [18, 22], nacht: [22, 5] };
export function tageszeit(h) { for (const [k, [a, b]] of Object.entries(RECHT)) if (a < b ? h >= a && h < b : h >= a || h < b) return k; return 'tag'; }
const passt = (f, v) => f == null ? 0 : (Array.isArray(f) ? f.includes(v) : f === v) ? 1 : -1;
const zuletzt = [];
/** Eine passende Zeile, möglichst speziell und lange nicht gehört. lage: { typ, ort, zeit, wetter, ohneTipp? } */
export function zeile(lage, rnd = Math.random) {
  let summe = 0; const L = [];
  for (const z of ZEILEN) {
    if (z.tipp && lage.ohneTipp || z.edition && z.edition !== lage.edition || lage.edition === 'winter' && !z.edition && SOMMERLICH.test(z.de) || z.wenn && !z.wenn()) continue; let n = z.edition ? z.frisch ? 1.7 : .8 : 0, ok = true;
    for (const k of ['typ', 'ort', 'zeit', 'wetter']) { const p = passt(z[k], lage[k]); if (p < 0) { ok = false; break; } n += p; }
    if (!ok) continue; const i = zuletzt.lastIndexOf(z), g = (1 + n * n * 2.2) * (i < 0 ? 1 : .002 * (zuletzt.length - i)); L.push([z, g]); summe += g;
  }
  let r = rnd() * summe; for (const [z, g] of L) if ((r -= g) <= 0) { merken(z); return z; } return L[0]?.[0] ?? ZEILEN[0];
}
function merken(z) { zuletzt.push(z); if (zuletzt.length > 90) zuletzt.shift(); }
const beutel = new Map();
/** Zufallszeile aus einer Liste, ohne Wiederholung, bis alle dran waren */
export function aus(liste, rnd = Math.random) { if (edition.winter) liste = winterlich(liste); let b = beutel.get(liste); if (!b?.length) { b = liste.map((_, i) => i); for (let i = b.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [b[i], b[j]] = [b[j], b[i]]; } beutel.set(liste, b); } return liste[b.pop()]; }

// ---------------------------------------------------------------------------------------------------------------------
// Die 14 Bewohner. ort: Schlüssel in peds-bewohner.js. Knoten: { text, wahl: [{ t, zu?, geld?, tipp?, merke?, tat? }] }, ohne wahl = Ende.
// start kann eine Funktion (stand) => Knotenname sein; stand = gespeicherter Zustand dieser Person { male, ...merke }.
export const BEWOHNER = [
  { id: 'egon', name: 'Egon Krawutzke', rolle: 'Kleingärtner', ruf: ['Betreten auf eigene Gefahr! Und zwar meine Gefahr!', 'Wer pfeift hier in der Mittagsruhe?'],
    start: (s) => s.samen ? 'danach' : s.male ? 'wieder' : 'a', knoten: {
      a: { text: 'Halt. Zollstock. Deine Schuhe stehen vier Zentimeter auf meiner Parzelle.', wahl: [{ t: 'Einen Schritt zurücktreten', zu: 'brav' }, { t: '„Ihre Hecke ist aber auch zu hoch.“', zu: 'hecke' }, { t: '„Was wächst denn hier Schönes?“', zu: 'samen' }] },
      brav: { text: 'Siehste. Geht doch. So einen Nachbarn hätte ich gern. Meiner hat einen Laubbläser und keine Seele.', wahl: [{ t: '„Haben Sie Ärger?“', zu: 'samen' }, { t: 'Leise weitergehen' }] },
      hecke: { text: 'Eins-fünfundzwanzig! Auf den Millimeter! Ich hab sie heute früh gekämmt!', wahl: [{ t: '„Respekt. Wirklich.“', zu: 'samen' }, { t: '„Eins-sechsundzwanzig.“', zu: 'messen' }] },
      messen: { text: '… Eins-sechsundzwanzig. Wegen dem Regen. Du hast ein Auge, Mensch. Hier, zwei Euro, und du hast nischt gesehen.', wahl: [{ t: 'Nichts gesehen haben', geld: 2, merke: 'samen' }] },
      samen: { text: 'Mir klaut einer die Samentüten. Nur die aus Papier. Möhre, Dill, alles weg. Und überall so große, weiße Federn.', wahl: [{ t: '„Ich kenn da einen Schwan …“', zu: 'schwan' }, { t: '„Vielleicht der Laubbläser.“', zu: 'blaeser' }] },
      schwan: { text: 'Martin?! Der sitzt am Schwanenteich und tut, als könnte er kein Wässerchen trüben. Guck mal nach dem Rechten. Und nimm kein Papier mit.', wahl: [{ t: '„Zeigen Sie mir den Weg.“', tipp: { ort: 'schwanenteich' }, merke: 'samen' }, { t: '„Ich seh, was ich tun kann.“', merke: 'samen' }] },
      blaeser: { text: 'Ha! Der ist gut. Dem trau ich alles zu. Hier, eine Zucchini. Nein? Dann eben zwei Euro. Aber die Zucchini bleibt ein Angebot.', wahl: [{ t: 'Geld nehmen, Zucchini nicht', geld: 2, merke: 'samen' }] },
      wieder: { text: 'Du wieder. Schuhe gut, Abstand gut. Was willste?', wahl: [{ t: '„Was gibt’s Neues im Garten?“', zu: 'samen' }, { t: '„Nur mal gucken.“' }] },
      danach: { text: 'Der Dill ist wieder da. Mit Bissspuren. Ich hab jetzt Tüten aus Plastik, da guckt er aber, der Herr Schwan.' } } },

  { id: 'lindner', name: 'Frau Siebert', rolle: 'wartet auf den ICE', ruf: ['Sehr geehrte Fahrgäste, ich warte.', 'Heute umgekehrte Wagenreihung. Bei mir auch.'],
    start: (s) => s.male ? 'wieder' : 'a', knoten: {
      a: { text: 'Mein Zug hat fünf Minuten Verspätung. Seit Donnerstag.', wahl: [{ t: '„Wo wollen Sie denn hin?“', zu: 'hin' }, { t: '„Nehmen Sie doch den nächsten.“', zu: 'naechster' }, { t: 'Mitfühlend nicken', zu: 'nick' }] },
      hin: { text: 'Leipzig. Zu meiner Schwester. Inzwischen hat sie geheiratet, glaube ich.', wahl: [{ t: '„Es gibt doch auch den Bus.“', zu: 'bus' }, { t: '„Haben Sie Hunger?“', zu: 'hunger' }] },
      naechster: { text: 'Das IST der nächste. Der übernächste kommt pünktlich, aber von gestern.', wahl: [{ t: '„Und wenn Sie laufen?“', zu: 'laufen' }, { t: '„Haben Sie Hunger?“', zu: 'hunger' }] },
      nick: { text: 'Danke. Endlich sagt mal jemand nicht „Da kann man nichts machen“.', wahl: [{ t: '„Da kann man nichts machen.“', zu: 'aua' }, { t: '„Haben Sie Hunger?“', zu: 'hunger' }] },
      aua: { text: '… Gehen Sie. Bitte. Gehen Sie einfach.' },
      bus: { text: 'Der Bus kommt. Der Bus kommt immer. Das ist mir unheimlich.', wahl: [{ t: '„Haben Sie Hunger?“', zu: 'hunger' }, { t: 'Alles Gute wünschen' }] },
      laufen: { text: 'Siebzig Kilometer? Hm. Dann wäre ich vor dem Zug da. Verlockend.', wahl: [{ t: '„Haben Sie Hunger?“', zu: 'hunger' }, { t: 'Alles Gute wünschen' }] },
      hunger: { text: 'Ich lebe vom Snackautomaten. Wir duzen uns. Aber wenn Sie ein frisches Brötchen sehen, denken Sie an mich. Der Bäcker sucht übrigens Leute zum Austragen.', wahl: [{ t: '„Wo ist das?“', tipp: { spiel: 'broetchen' } }, { t: '„Ich denk an Sie.“', geld: 1 }] },
      wieder: { text: 'Noch da. Ich hab jetzt eine Postadresse. „Gleis 3, Bank links“.', wahl: [{ t: '„Haben Sie Hunger?“', zu: 'hunger' }, { t: '„Halten Sie durch!“' }] } } },

  { id: 'manne', name: 'Manne', rolle: 'Elbangler', ruf: ['Pssst. Er denkt nach. Der Fisch.', 'Heute beißen sie. Gestern hieß es auch heute.'],
    start: (s) => s.male ? 'wieder' : 'a', knoten: {
      a: { text: 'Leise. Da unten ist einer, der ist so groß, der hat ’ne eigene Postleitzahl.', wahl: [{ t: '(flüstern) „Wie lange sitzen Sie schon?“', zu: 'lange' }, { t: '(laut) „ECHT?“', zu: 'laut' }, { t: '„Womit angeln Sie?“', zu: 'womit' }] },
      lange: { text: 'Seit neunundachtzig. Mit Unterbrechung. Die Unterbrechung war ’ne Ehe.', wahl: [{ t: '„Kann ich das auch lernen?“', zu: 'lernen' }, { t: 'Zusammen schweigen', zu: 'schweigen' }] },
      laut: { text: '… Jetzt ist er in Magdeburg. Danke auch.', wahl: [{ t: 'Sich entschuldigen', zu: 'lernen' }, { t: 'Leise verschwinden' }] },
      womit: { text: 'Käse. Der Wels ist Feinschmecker. Der Käse ist von mir, also vom Geruch her.', wahl: [{ t: '„Kann ich das auch lernen?“', zu: 'lernen' }, { t: 'Etwas Abstand nehmen' }] },
      schweigen: { text: '…  …  … Gutes Gespräch. Hier, die zwei Euro hingen neulich am Haken. Bring’s unter die Leute.', wahl: [{ t: 'Nicken', geld: 2 }] },
      lernen: { text: 'Klar. Rute, Geduld, Klappe halten. Zwei von dreien kann man leihen.', wahl: [{ t: '„Wo geht das?“', tipp: { spiel: 'angeln' } }, { t: '„Ein andermal. Petri Heil!“', zu: 'petri' }] },
      petri: { text: 'Petri Dank. Und tritt nicht auf den Käse.' },
      wieder: { text: 'Er war wieder da. Hat geguckt. Wir verstehen uns.', wahl: [{ t: 'Zusammen schweigen', zu: 'schweigen2' }, { t: '„Kann ich das auch lernen?“', zu: 'lernen' }] },
      schweigen2: { text: '…  …  … Mit dir kann man reden.' } } },

  { id: 'fehling', name: 'Volkmar Fehling', rolle: 'Stadtführer (geprüft, durchgefallen)', ruf: ['Und hier sehen wir den Kölner Dom! Fast.', 'Alles, was ich sage, ist wahr oder klingt so.'],
    start: (s) => s.kluger ? 'danach' : 'a', knoten: {
      a: { text: 'Willkommen in Wittenberg! An dieser Tür hat Martin Luther 1517 seine 59 Thesen angeschraubt. Mit einem Akkuschrauber.', wahl: [{ t: '„Es waren 95. Und ein Hammer.“', zu: 'b1' }, { t: '„Faszinierend. Weiter!“', zu: 'b0' }] },
      b0: { text: 'Nicht wahr? Und der Turm ist 88 Kilometer hoch. Bei gutem Wetter sieht man von oben die Unterseite vom Mond.', wahl: [{ t: '„88 Meter, Herr Fehling.“', zu: 'c1' }, { t: '„Und Melanchthon?“', zu: 'c0' }] },
      b1: { text: '95? Dann hing das Blatt bei mir verkehrt rum. Aber der Turm, der hat 300 Stockwerke, das weiß ich genau!', wahl: [{ t: '„Knapp 300 Stufen.“', zu: 'c1' }, { t: '„Mit Aufzug?“', zu: 'c0' }] },
      c0: { text: 'Melanchthon war Luthers Hund. Ein sehr belesener Hund. Deshalb steht er auch auf dem Markt.', wahl: [{ t: '„Luthers Hund hieß Tölpel.“', zu: 'd1' }, { t: '„Guter Junge.“', zu: 'd0' }] },
      c1: { text: 'Stufen, Stockwerke, Meter, Meilen … Sie sind ja schlimmer als die Prüfungskommission. Und Melanchthon war kein Hund?', wahl: [{ t: '„Professor für Griechisch.“', zu: 'd1' }, { t: '„Doch, ein Dackel.“', zu: 'd0' }] },
      d1: { text: 'Darf ich mir das aufschreiben? … Auf Papier? Lieber nicht, der Schwan. Hier, fünf Euro. Mein Trinkgeld von heute. Sie haben es verdient, ich nicht.', wahl: [{ t: 'Trinkgeld annehmen', geld: 5, merke: 'kluger' }, { t: '„Behalten Sie’s. Für ein Buch.“', zu: 'buch', merke: 'kluger' }] },
      d0: { text: 'Sehen Sie! Endlich jemand mit Allgemeinbildung. Sie sollten auch Führungen machen. Wirklich.', wahl: [{ t: '„Wo fängt man da an?“', tipp: { spiel: 'reisegruppe' } }, { t: '„Lieber nicht.“' }] },
      buch: { text: 'Ein Buch! Dass da noch keiner drauf gekommen ist. In dieser Stadt!' },
      danach: { text: 'Ich hab geübt: 95 Thesen, 88 Meter, knapp 300 Stufen. Und Luther war verheiratet mit … Katharina der Großen!', wahl: [{ t: '„… von Bora.“', zu: 'bora' }, { t: 'Es einfach gut sein lassen' }] },
      bora: { text: 'Bora Bora! Natürlich! Südsee! Deshalb das Bier!' } } },

  { id: 'emil', name: 'Emil', rolle: 'sucht seinen Fußball', ruf: ['Hast du meinen Ball gesehen?', 'Er ist rund. Falls das hilft.'],
    start: (s) => s.fertig ? 'danach' : s.sucht ? 'sucht' : 'a', knoten: {
      a: { text: 'Mein Ball ist weg. Ich hab geschossen wie im Finale, und dann war er … woanders.', wahl: [{ t: '„Ich such ihn dir.“', zu: 'los' }, { t: '„Wohin ist er geflogen?“', zu: 'wohin' }, { t: '„Und jetzt?“', zu: 'jetzt' }] },
      wohin: { text: 'Hoch. Dann weiter. Dann hat jemand „Au“ gesagt.', wahl: [{ t: '„Ich such ihn dir.“', zu: 'los' }, { t: '„Viel Glück.“' }] },
      jetzt: { text: 'Jetzt spiel ich ohne Ball. Ich gewinn grad acht zu null.', wahl: [{ t: '„Ich such ihn dir.“', zu: 'los' }, { t: '„Weiter so.“' }] },
      los: { text: 'Echt? Er ist gelb und heißt Günter. Irgendwo da hinten. Und bring auch die Luft drin wieder mit!', wahl: [{ t: '„Bin gleich zurück.“', merke: 'sucht', tat: 'ball' }] },
      sucht: { text: 'Hast du Günter? Nein? Ich warte. Ich kann gut warten. Fünf Sekunden sind um.' , wahl: [{ t: '„Wo war das noch mal?“', tat: 'ball' }, { t: '„Bin dran.“' }] },
      danach: { text: 'Günter und ich üben jetzt flach. Also er liegt, und ich gucke.' } } },

  { id: 'hanne', name: 'Hannelore Piep', rolle: 'zählt Schwäne', ruf: ['… vier, fünf … nein, das ist eine Tüte.', 'Nicht reden! Ich zähle!'],
    start: (s) => s.gezaehlt ? 'danach' : 'a', knoten: {
      a: { text: 'Drei, vier, fünf … Mensch, jetzt bin ich raus. Du kannst doch zählen: Ein Schwan am Ufer, drei auf dem Wasser, zwei streiten sich, und einer klaut. Macht?', wahl: [{ t: '„Sechs.“', zu: 'sechs' }, { t: '„Sieben.“', zu: 'sieben' }, { t: '„Acht.“', zu: 'acht' }] },
      sechs: { text: 'Den Dieb vergisst man leicht. Damit rechnet er ja. Noch mal!', wahl: [{ t: '„Dann sieben.“', zu: 'sieben' }, { t: '„Ich geb auf.“' }] },
      acht: { text: 'Acht? Danke, sehr schmeichelhaft, aber ich hab mich noch nicht als Schwan gemeldet.', wahl: [{ t: '„Dann sieben.“', zu: 'sieben' }, { t: '„Ich geb auf.“' }] },
      sieben: { text: 'Sieben! Und gestern waren es auch sieben. Aber einer hatte da noch einen Kassenbon im Schnabel. Einen von meinen.', wahl: [{ t: '„Wo bringt er das alles hin?“', zu: 'nest' }, { t: '„Wer zahlt Sie dafür?“', zu: 'lohn' }] },
      nest: { text: 'Übers Wasser. Richtung Elbe, immer abends. Ich sag dir: Der baut da was. Und zwar kein Vogelhaus. Hier, fürs Zählen. Und gib’s keinem Vogel!', wahl: [{ t: 'Geldstück gut verstecken', geld: 3, merke: 'gezaehlt' }] },
      lohn: { text: 'Zahlen? Das ist ein Ehrenamt! Man wird nicht reich, aber man weiß Bescheid.', wahl: [{ t: '„Wo bringt er das alles hin?“', zu: 'nest' }, { t: '„Respekt.“', merke: 'gezaehlt' }] },
      danach: { text: 'Sechseinhalb heute. Einer taucht gerade. Ich lass das so stehen.' } } },

  { id: 'ulf', name: 'Nachtwächter Ulf', rolle: 'Nachtwächter', ruf: ['Hört, ihr Leut, und lasst euch sagen: Die Uhr hat … Moment.', 'Bewahrt das Feuer und den Akku!'],
    start: (s) => s.male ? 'wieder' : 'a', knoten: {
      a: { text: 'Halt! Wer da? Ach so. Bürger, Tourist oder Gespenst? Ich muss das hier eintragen.', wahl: [{ t: '„Bürger.“', zu: 'buerger' }, { t: '„Tourist.“', zu: 'tourist' }, { t: '„Gespenst.“', zu: 'geist' }] },
      buerger: { text: 'Dann ab ins Bett. Steht so in der Ordnung von 1504. Ich drück ein Auge zu, das andere guckt.', wahl: [{ t: '„Schon was Verdächtiges gesehen?“', zu: 'verdacht' }, { t: '„Gute Wacht.“' }] },
      tourist: { text: 'Führung kostet neun Euro. Weglaufen ist kostenlos. Die meisten nehmen das.', wahl: [{ t: '„Schon was Verdächtiges gesehen?“', zu: 'verdacht' }, { t: 'Weglaufen' }] },
      geist: { text: 'Endlich! Seit elf Jahren mach ich das, und nie kommt eins. Hier, ein Taler. Na ja, zwei Euro. Spuk schön.', wahl: [{ t: '„Buh.“', geld: 2 }] },
      verdacht: { text: 'Einen mit weißem Mantel, langem Hals und Papier im Mund. Ist watschelnd Richtung Wallanlagen entkommen.', wahl: [{ t: '„Ich geh dem nach.“', tipp: { ort: 'schwanenteich' } }, { t: '„Das glaubt Ihnen keiner.“', zu: 'keiner' }] },
      keiner: { text: 'Deshalb schreib ich’s auf. Auf Pergament. Das ist ihm zu zäh.' },
      heino: { text: 'Der Heino? Kollege von mir. Er läuft die Straßen ab, ich bewache den Markt. Wenn ihm die Füße wehtun, hält er Mopeds an.', wahl: [{ t: '„Gute Wacht.“' }] },
      wieder: { text: 'Alles ruhig. Zwei Katzen, ein Igel, du. Die Katzen haben sich besser benommen.', wahl: [{ t: '„Machen Sie das ganz allein?“', zu: 'heino' }, { t: '„Schon was Verdächtiges gesehen?“', zu: 'verdacht' }, { t: '„Gute Wacht.“' }] } } },

  { id: 'kalle', name: 'Kehr-Kalle', rolle: 'Straßenreiniger und Philosoph', ruf: ['Man fegt nie zweimal dieselbe Straße.', 'Konfetti! Wer hat hier 2019 mit Konfetti …'],
    start: (s) => s.male ? 'wieder' : 'a', knoten: {
      a: { text: 'Weißt du, was vom Tage übrig bleibt? Ich. Mit dem Besen.', wahl: [{ t: '„Was findet man da so?“', zu: 'fund' }, { t: '„Klingt weise.“', zu: 'weise' }] },
      fund: { text: 'Kronkorken, Knöpfe, einen Ehering, den hab ich zurückgegeben, da war was los. Und neuerdings Papierfetzen mit alter Schrift. Druckerschwärze, ganz frisch.', wahl: [{ t: '„Alte Schrift? Wo?“', zu: 'schrift' }, { t: '„Nicht zu fassen.“' }] },
      schrift: { text: 'Beim Cranach-Hof um die Ecke. Die drucken da ja noch wie Anno dunnemals. Frag mal, ob die einen Lehrling brauchen.', wahl: [{ t: '„Zeig mir den Weg.“', tipp: { spiel: 'druckerei' } }, { t: '„Danke, Kalle.“', geld: 1 }] },
      weise: { text: 'Hab ich vom Besen. Der hat auch nur einen Stiel und kommt trotzdem überall rum.', wahl: [{ t: '„Was findet man da so?“', zu: 'fund' }, { t: 'Den Satz sacken lassen' }] },
      wieder: { text: 'Pass auf, wo du hintrittst. Nicht wegen dir. Wegen meinem Haufen.', wahl: [{ t: '„Was Neues gefunden?“', zu: 'fund' }, { t: 'Einen Bogen machen', zu: 'bogen' }] },
      bogen: { text: 'So einen Bogen hat hier noch keiner gemacht. Ich bin gerührt.' } } },

  { id: 'mandy', name: 'Peggy', rolle: 'Bäckereiverkäuferin in der Pause', ruf: ['Pause! Ich verkaufe gerade NICHTS.', 'Wer noch einmal „zwei Schrippen“ sagt, kriegt Knäcke.'],
    start: (s) => s.male ? 'wieder' : 'a', knoten: {
      a: { text: 'Drei Minuten Pause noch. Wenn du jetzt was bestellst, wein ich.', wahl: [{ t: '„Ich wollte nur Tach sagen.“', zu: 'nett' }, { t: '„Zwei Schrippen, bitte.“', zu: 'schrippe' }, { t: '„Langer Tag?“', zu: 'tag' }] },
      nett: { text: 'Tach. Mensch, bist du nett. Hier, ein Euro Wechselgeld, der war über. Die Kasse und ich reden da nicht drüber.', wahl: [{ t: '„Unter uns.“', geld: 1 }, { t: '„Braucht ihr Hilfe?“', zu: 'hilfe' }] },
      schrippe: { text: 'BRÖTCHEN! Es heißt BRÖTCHEN! Schrippen gibt’s zwei Bahnstunden weiter nördlich!', wahl: [{ t: '„Es sind vierzig Minuten.“', zu: 'schlau' }, { t: '„Verzeihung. Brötchen.“', zu: 'hilfe' }] },
      schlau: { text: 'Mit DEM Zug? Träum weiter.' },
      tag: { text: 'Seit halb drei wach. Ich hab heute schon vierhundert Reformationsbrötchen gesegnet. Mit Zuckerguss.', wahl: [{ t: '„Braucht ihr Hilfe?“', zu: 'hilfe' }, { t: '„Halt durch.“' }] },
      hilfe: { text: 'Und wie! Der Austräger hat sich den Fuß in der Rinne verknackst. Früh, schnell, und die Tüten bitte nicht in den Bach.', wahl: [{ t: '„Bin dabei. Wo?“', tipp: { spiel: 'broetchen' } }, { t: '„Früh? Oh. Nein.“' }] },
      wieder: { text: 'Zweite Pause. Es ist kompliziert.', wahl: [{ t: '„Braucht ihr Hilfe?“', zu: 'hilfe' }, { t: 'Solidarisch schweigen' }] } } },

  { id: 'horst', name: 'Opa Horst', rolle: 'Eisenbahner im Ruhestand', ruf: ['Da! Das ist eine 101! Oder ein Reiher.', 'Pünktlich wie die Eisenbahn. Das war mal ein Kompliment!'],
    start: (s) => s.male ? 'wieder' : 'a', knoten: {
      a: { text: 'Vierzig Jahre Stellwerk. Ich hör am Geräusch, ob der Lokführer gefrühstückt hat.', wahl: [{ t: '„Und? Hat er?“', zu: 'hat' }, { t: '„Vermissen Sie es?“', zu: 'vermiss' }, { t: '„Kann man hier auch selbst fahren?“', zu: 'selbst' }] },
      hat: { text: 'Leberwurst. Eindeutig. Der bremst so weich.', wahl: [{ t: '„Kann man hier auch selbst fahren?“', zu: 'selbst' }, { t: '„Beeindruckend.“' }] },
      vermiss: { text: 'Die Züge nicht, die kommen ja noch. Die Durchsagen. Zu Hause sag ich jetzt immer den Kaffee an. Sieben Minuten später.', wahl: [{ t: '„Kann man hier auch selbst fahren?“', zu: 'selbst' }, { t: '„Und Ihre Frau?“', zu: 'frau' }] },
      frau: { text: 'Die sagt dann: „Dieser Kaffee endet hier.“ Seit vierundvierzig Jahren verheiratet. Kein einziger Signalausfall.' },
      selbst: { text: 'Mit der Draisine, wenn eine rumsteht. Günter und ich fahren da gegen jeden, der sich traut. Aber horch vorher! Der ICE diskutiert nicht.', wahl: [{ t: '„Ich horche.“', geld: 1 }, { t: '„Zum Bahnhof geht’s wo lang?“', tipp: { ort: 'bahnhof' } }] },
      wieder: { text: 'Wink mal, wenn einer kommt. Die Hälfte winkt zurück. Die andere Hälfte lenkt.', wahl: [{ t: '„Kann man hier auch selbst fahren?“', zu: 'selbst' }, { t: 'Schon mal üben: winken', zu: 'wink' }] },
      wink: { text: 'Mehr Handgelenk. Ja. So hält dir jeder an.' } } },

  { id: 'thijs', name: 'Thijs', rolle: 'Radtourist aus den Niederlanden', ruf: ['Hallo! Wo ist hier der Berg? Ich möchte einmal einen sehen.', 'Der Wind war im Internet anders.'],
    start: (s) => s.male ? 'wieder' : 'a', knoten: {
      a: { text: 'Hallo! Ich folge dem Fluss seit Dresden. Er ist sehr nett, er geht immer bergab. Ist das hier schon Hamburg?', wahl: [{ t: '„Wittenberg. Noch 400 Kilometer.“', zu: 'weit' }, { t: '„Ja, herzlich willkommen!“', zu: 'hh' }] },
      weit: { text: '400! Mooi. Dann esse ich zuerst einen Kuchen. Was muss ich hier sehen, wenn ich nur zwanzig Minuten habe?', wahl: [{ t: '„Die Schlosskirche.“', zu: 'kirche' }, { t: '„Den Schwanenteich.“', zu: 'teich' }, { t: '„Die Rinne in der Straße.“', zu: 'rinne' }] },
      hh: { text: 'Fantastisch! Der Hafen ist kleiner als gedacht. Und wo ist die Elbphilharmonie?', wahl: [{ t: 'Auf einen Schuppen zeigen', zu: 'schuppen' }, { t: '„War ein Witz. Wittenberg.“', zu: 'weit' }] },
      schuppen: { text: 'Aha! Sehr … Akustik. Danke! Hier, zwei Euro, für die Führung. Mein Freund sagt immer, ich glaube alles.', wahl: [{ t: 'Schlechtes Gewissen einstecken', geld: 2 }] },
      kirche: { text: 'Mit der Tür! Ja! Meine Oma hat die auf einem Teller.', wahl: [{ t: '„Gute Fahrt!“', geld: 1 }] },
      teich: { text: 'Ein Schwan, der Papier stiehlt? Dann verstecke ich die Karte. Ach nein. Ich habe keine. Deshalb bin ich hier.' },
      rinne: { text: 'Ein Kanal! Mitten in der Straße! Ich bin zu Hause!', wahl: [{ t: '„Gute Fahrt!“', geld: 1 }] },
      wieder: { text: 'Ich bin noch hier. Der Kuchen war sehr gut. Jetzt bin ich zu schwer für den Gegenwind.' } } },

  { id: 'lale', name: 'Lale', rolle: 'malt die Stadtkirche', ruf: ['Nicht bewegen! Nein, nicht du. Der Turm.', 'Das Blau stimmt nicht. Der Himmel ist falsch.'],
    start: (s) => s.male ? 'wieder' : 'a', knoten: {
      a: { text: 'Sei ehrlich. Aber freundlich. Aber ehrlich. Was siehst du?', wahl: [{ t: '„Die Stadtkirche. Beide Türme.“', zu: 'kirche' }, { t: '„Zwei Salzstreuer im Gespräch.“', zu: 'salz' }, { t: '„Licht.“', zu: 'licht' }] },
      kirche: { text: 'Oh. Man erkennt es? Mist. Der Professor sagt, Erkennen ist die kleine Schwester vom Fotografieren.', wahl: [{ t: '„Mir gefällt es.“', zu: 'gut' }, { t: '„Mal noch einen Schwan rein.“', zu: 'schwan' }] },
      salz: { text: 'JA! Danke! Endlich! „Zwei Salzstreuer im Gespräch“. So heißt es jetzt. Du bist Mitautor. Zwei Euro Vorschuss.', wahl: [{ t: 'Künstlerisch nicken', geld: 2 }] },
      licht: { text: 'Uff. Du bist gefährlich. Das schreib ich in den Katalog und geb es als meins aus.', wahl: [{ t: '„Gern geschehen.“', geld: 1 }, { t: '„Mal noch einen Schwan rein.“', zu: 'schwan' }] },
      gut: { text: 'Das sagt meine Mutter auch. Die hat aber auch meine Vase behalten.' },
      schwan: { text: 'Der stand hier schon. Hat drei Skizzen gefressen. Die guten. Wenn du ihn siehst: Der blaue Fleck am Schnabel ist Kobalt, achtzehn Euro die Tube.', wahl: [{ t: '„Wo wohnt der?“', tipp: { ort: 'schwanenteich' } }, { t: '„Kunstkenner.“' }] },
      wieder: { text: 'Neue Phase. Ich mal jetzt nur noch, was der Schwan übrig lässt.', wahl: [{ t: '„Und, was siehst du?“', zu: 'gut2' }, { t: '„Viel Erfolg.“' }] },
      gut2: { text: 'Zwei Salzstreuer. Seit neulich seh ich nichts anderes mehr. Vielen Dank auch.' } } },

  { id: 'wenzel', name: 'Wenzel', rolle: 'Parkbank-Denker', ruf: ['These 97: Bänke sind Betten für Gedanken.', 'Setz dich. Aber nicht auf These 112.'],
    start: (s) => s.male ? 'wieder' : 'a', knoten: {
      a: { text: 'Bei 95 hat er aufgehört, der Doktor. Ich mach weiter. Bin bei 131. Willst du eine hören?', wahl: [{ t: '„Eine über das Leben.“', zu: 'leben' }, { t: '„Eine über Essen.“', zu: 'essen' }, { t: '„Lieber die Nummer 96.“', zu: 'n96' }] },
      leben: { text: 'These 104: Wer zuletzt kommt, hat wenigstens nicht gewartet.', wahl: [{ t: '„Noch eine!“', zu: 'essen' }, { t: '„Stark. Für die Sammlung.“', zu: 'spende' }] },
      essen: { text: 'These 118: Ein Brötchen ist ein Weg. Zwei Brötchen sind ein Ziel.', wahl: [{ t: '„Noch eine!“', zu: 'frech' }, { t: '„Stark. Für die Sammlung.“', zu: 'spende' }] },
      frech: { text: 'These 131: Wer dreimal fragt, soll selber eine schreiben. Los. „Man soll …“', wahl: [{ t: '„… öfter mal Danke sagen.“', zu: 'spende' }, { t: '„… nicht vor acht hupen.“', zu: 'spende' }, { t: '„… Schwäne ernst nehmen.“', zu: 'spende' }] },
      spende: { text: 'Das kommt rein. Mit Namen. Und hier: zwei Euro Autorenhonorar. Mehr kriegt man für Thesen nicht, frag den Luther.', wahl: [{ t: 'Honorar annehmen', geld: 2 }] },
      n96: { text: 'Die 96 lass ich frei. Die ist weg. Oder kommt noch. Wer weiß. Ich hab da so ein Rascheln gehört, nachts, am Wall.', wahl: [{ t: '„Ein Rascheln?“', zu: 'raschel' }, { t: '„Dann eine über Essen.“', zu: 'essen' }] },
      raschel: { text: 'Papier. Und Watscheln. Papier watschelt nicht von allein, das ist fast schon eine These.', wahl: [{ t: '„Wohin ist es gewatschelt?“', tipp: { ort: 'schwanenteich' } }, { t: '„Gute Nacht, Wenzel.“' }] },
      wieder: { text: 'Heute drei neue. Eine davon ist nur ein Seufzer, aber ein guter.', wahl: [{ t: '„Eine über Essen.“', zu: 'essen' }, { t: '„Eine über das Leben.“', zu: 'leben' }, { t: 'Mitseufzen' }] } } },

  { id: 'gitti', name: 'Gurken-Gitti', rolle: 'Marktfrau', ruf: ['Gurken! Saure Gurken! Süßer wird’s heute nicht!', 'Melonen! So rund, die rollen von selber!'],
    start: (s) => s.male ? 'wieder' : 'a', knoten: {
      a: { text: 'Komm ran, junges Gemüse! Eine Gurke gibt’s, wenn du mir sagst, was die alle hier so gucken.', wahl: [{ t: '„Die suchen Luther.“', zu: 'luther' }, { t: '„Die suchen Schatten.“', zu: 'schatten' }, { t: '„Was kostet eine Melone?“', zu: 'melone' }] },
      luther: { text: 'Steht doch da. Aus Bronze. Kauft nischt, meckert nischt. Mein liebster Kunde.', wahl: [{ t: 'Gurke entgegennehmen', zu: 'gurke' }, { t: '„Und der andere?“', zu: 'mela' }] },
      mela: { text: 'Der Philipp? Der rechnet. Seit hundertfuffzig Jahren rechnet der, ob sich das Kilo lohnt.', wahl: [{ t: 'Gurke entgegennehmen', zu: 'gurke' }] },
      schatten: { text: 'Den hab ich unterm Schirm. Fünf Minuten zwei Gurken. Geschäft ist Geschäft.', wahl: [{ t: 'Gurke entgegennehmen', zu: 'gurke' }, { t: '„Zu teuer.“' }] },
      melone: { text: 'Kommt drauf an. Vor dem Kullern vier Euro. Danach musst du die Straße mitbezahlen.', wahl: [{ t: '„Vor dem Kullern?“', zu: 'kuller' }, { t: 'Gurke entgegennehmen', zu: 'gurke' }] },
      kuller: { text: 'Mein Wagen hat keine Bremse. Nur eine Meinung. Wenn hier was mit Melonen die Straße runterrollt: festhalten! Gibt Finderlohn.', wahl: [{ t: '„Ich halt die Augen offen.“', geld: 1 }] },
      gurke: { text: 'Und? … Siehste. Da zieht’s einem die Socken aus, was? Selbst eingelegt. In was, verrat ich nicht.', wahl: [{ t: 'Tapfer lächeln', geld: 1 }] },
      wieder: { text: 'Na, wieder Appetit? Heute sind sie noch saurer. Wie ich.', wahl: [{ t: 'Gurke entgegennehmen', zu: 'gurke' }, { t: '„Lieber nicht.“' }] } } },
];
