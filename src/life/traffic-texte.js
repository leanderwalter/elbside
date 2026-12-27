// Alles, was Leute am Steuer sagen. Jede Liste läuft wie ein Kartenstapel durch, damit sich nichts sofort wiederholt.
const stapel = new Map();
export function aus(l) { let b = stapel.get(l); if (!b?.length) { b = l.map((_, i) => i); for (let i = b.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [b[i], b[j]] = [b[j], b[i]]; } stapel.set(l, b); } return l[b.pop()]; }
/** Du stehst zu Fuß im Weg */
export const IM_WEG = ['Ist das jetzt ein Sitzstreik?', 'Hallo? Grüner wird’s nicht.', 'Zebra seh ich hier keins.', 'Ich hab Feierabend. Du anscheinend auch.', 'Schön, dass wir uns mal unterhalten. Und jetzt weg da.', 'Junge Dame, junger Mann, irgendwer: Straße!', 'Ich fahr hier seit dreißig Jahren. Noch nie stand da einer.', 'Beweg dich, meine Bockwurst wird kalt!', 'Die Straße ist zum Fahren da. Steht so nirgends, ist aber so.', 'Ich kann warten. Ich will nur nicht.'];
/** Dein Auto steht im Weg */
export const PARKT_DOOF = ['Parken kann ja jeder. Fast jeder.', 'Ist das Kunst oder kann das weg?', 'Zweite Reihe, erste Sahne.', 'Falschparker! Ich schreib mir das auf!', 'Fährst du, oder sammelst du Aussicht?', 'Warnblinker ist kein Parkschein.', 'Super Stelle. Wirklich. Super.'];
/** Du sitzt im Sattel oder am Steuer und stehst mitten in der Spur */
export const STEHT_DA = ['Na, Sprit alle?', 'Links ist Gas. Nee, rechts. Einfach drehen!', 'Fahren wir heute noch, oder zelten wir?', 'Ich will ja nicht drängeln. Doch, will ich.', 'Schönes Moped. Bewegt sich das auch?', 'Träumst du, oder ist das schon Parken?', 'Von hinten auch hübsch. Aber jetzt los!'];
/** nach einem Zusammenstoß */
export const GERAMMT = ['Mein Kotflügel! Der war noch von Oma!', 'Hast du deinen Führerschein im Lotto gewonnen?', 'Das war’s, ich fahr nur noch Bus!', 'Ich hab das gesehen! Ich hab das genau gesehen!', 'Autoscooter ist auf dem Rummel!', 'Hilfe! Ein Bekloppter!', 'Weg hier, weg hier, weg hier!', 'Das kriegt meine Versicherung zu hören! Und deine Mutter!', 'Nicht schon wieder dienstags!'];
export const LEICHT = ['He! Lack kostet Geld!', 'Man grüßt auch anders.', 'Abstand! Schon mal gehört?', 'Na, na, na!'];
/** Du hältst ihn zu Fuß an: Vollbremsung */
export const ANGEHALTEN = ['Huch! Wo kommst du denn her?', 'He! Hier fährt man!', 'Meine Bremsen! Mein Herz!', 'Bist du noch zu retten?', 'Ist das jetzt Trampen, oder was?', 'Na, das nenn ich eine Vollbremsung!', 'Der Kaffee! Jetzt ist er im Schoß!', 'Was soll das denn werden?'];
/** Fahrer wird höflich hinausgebeten */
export const AUSGESTIEGEN = ['Na gut. Aber vollgetankt zurück, ja?', 'Ich soll eh mehr laufen. Sagt mein Arzt.', 'Der zweite Gang klemmt. Viel Spaß.', 'Unterm Sitz liegt noch ein Brötchen. Von wann, weiß ich nicht.', 'Nimm ihn. Der TÜV ist nächste Woche.', 'Ach, das ist jetzt so üblich? Na dann.', 'Radio nur linksrum drehen. Rechtsrum explodiert’s.', 'Bring ihn heil wieder. Oder gar nicht, je nachdem.', 'Mensch, frag doch einfach! Ach, hast du ja.', 'Ich steh auch gern mal am Straßenrand. Schöne Luft.'];
export const AUSGESTIEGEN_ART = {
  trabant: ['Vorsicht, zwölf Jahre hab ich auf den gewartet!', 'Erst anschieben, dann beten. Nicht andersrum.'], wartburg: ['Drei Zylinder. Mit Glück laufen heute alle.'], traktor: ['Der kann vierzig. Bergab.', 'Hinten hängt noch der halbe Acker dran.'], lkw: ['Zwölf Tonnen Dünger. Bitte nicht wackeln.'],
  polizei: ['Das … das meld ich! Sobald ich mein Funkgerät wiederhabe. Das liegt da drin.'], muellwagen: ['Dann bring du doch den Müll raus!'], taxi: ['Die Uhr läuft aber weiter!'], krankenwagen: ['Hinten ist zum Glück gerade keiner drin.'], feuerwehr: ['Finger weg von der Drehleiter!'], sportwagen: ['Kratzer sind extra. Und du siehst nach Kratzern aus.'],
};
/** Bus */
export const BUS_GRUSS = ['Tach. Hinten durchgehen, vorne ist auch schön.', 'Einmal festhalten. Ich hab heute Schwung.', 'Moin. Nicht mit dem Fahrer sprechen. Ich red zu gern.', 'Rein in die gute Stube.', 'Der Sitz über dem Rad ist geheizt. Kostet nichts extra.'];
export const BUS_SCHWARZ = ['Kein Geld? Setz dich. Ich hab nichts gesehen, ich fahr ja.', 'Zahlst du nächstes Mal. Sagen alle.'];
export const BUS_NOT = ['Mitten auf der Strecke? Na gut. Hast du nicht von mir.', 'Ausnahmsweise. Und nur, weil heute heute ist.', 'Tür auf, Tür zu, zack zack.'];
export const BUS_ENDE = ['Tschüss! Tasche nicht vergessen!', 'Schönen Tag noch. Oder was davon übrig ist.', 'Bis zum nächsten Halt!'];
/** Taxi */
export const TAXI_GRUSS = ['Wo soll’s hingehen? Ich kenn alle Wege. Auch die falschen.', 'Steig ein, der Sitz ist noch warm vom Bürgermeister.', 'Na, Füße platt?', 'Ziel nennen, anschnallen, Meinung zum Verkehr anhören.'];
export const TAXI_FAHRT = ['Die Baustelle hier? Die war schon, da hieß das noch gar nicht Baustelle.', 'Weißt du, wen ich mal gefahren hab? Darf ich nicht sagen. Martin, den Schwan.', 'Früher war hier alles Straße. Heute ist hier auch noch Straße.', 'Ich fahr nicht schnell, ich fahr zielstrebig.', 'Luther ist ja gelaufen. Kein Wunder, dass der so geschimpft hat.'];
export const TAXI_ENDE = ['So. Macht {n} Euro. Stimmt so, sag ich mal.', 'Da wären wir. {n} Euro, und nicht an die Tür knallen.', '{n} Euro. Quittung? Nee, ne?'];
export const TAXI_PLEITE = ['Leere Taschen? Dann putzt du nächstes Mal die Scheiben.'];
/** Bolle */
export const BOLLE_START = ['Polizeihauptmeister Bolle hier! Rechts ran, sonst wird mein Kaffee kalt!', 'Halt! Im Namen des Gesetzes und meiner Bandscheibe!', 'Anhalten! Ich hab gerade erst abgebissen!', 'Rechts ranfahren! Das ist kein Vorschlag, das ist ein Megafon!'];
export const BOLLE_EINBRUCH = ['Bolle hier! Mir wurde eine Garage gemeldet. Beziehungsweise, was drin war!', 'Rechts ran! Die Dame will ihre Klorolle wiederhaben. Den Wagen auch!', 'Halt! Der Wagen ist zu laut, und außerdem nicht deiner!'];
export const BOLLE_LAUF = ['Nu mach langsam, ich hab Kartoffelsalat im Auto!', 'Das wird mit jeder Kurve teurer!', 'Ich weiß, wo deine Tante wohnt!', 'Mensch, Kinder, das ist doch hier keine Rennstrecke!', 'Meine Thermoskanne ist umgekippt! DAS AUCH NOCH!'];
export const BOLLE_AUF = ['Ach, was soll’s. Pause ist Pause.', 'Da geht Post raus. Und ich geh Kuchen holen.', 'Verloren. Sag ich halt, es war Nebel.', 'Bolle hat die Verfolgung wegen Bratwurst eingestellt.'];
export const BOLLE_GRUND = {
  tempo: ['Du warst so schnell, mir ist das Radarfoto verwackelt.', 'Hundert in der Stadt! Luther hätt’s in seinem Leben nicht auf hundert gebracht. Zusammengerechnet!'], unfall: ['Autofahren ist, wenn man sich NICHT berührt.', 'Das sah aus wie Kegeln. Mit dir als Kugel.'], rot: ['Rot heißt stehen. Gelb heißt gleich stehen. Dunkelgelb gibt’s nicht.'], fussgaenger: ['Fußgänger sind keine Slalomstangen. Slalomstangen beschweren sich nämlich nicht bei mir.'], polizei: ['Du hast MEIN Auto angefahren. Da war ein Mettbrötchen drin!'], einbruch: ['Eine Garage knacken. Am helllichten … na, jedenfalls hab ich’s gemerkt!', 'Den Wagen kenn ich! Der steht sonst jeden Mittwoch beim Bäcker. Quer.'], klau: ['Das ist ein Streifenwagen. Das Blaulicht oben hätte dir ein Hinweis sein können.'],
};
export const BOLLE_AUSREDE = [
  { frage: '„Meine Tante hat Geburtstag!“', gut: 'Welche Tante? … Käthe? Mensch, sag das doch. Halber Preis, und grüß schön.', schlecht: 'Deine Tante hatte letzte Woche schon Geburtstag. Und davor die Woche auch.' },
  { frage: '„Ein Schwan hat mein Lenkrad geklaut.“', gut: 'Der Martin? Schon wieder? Na dann … halber Preis. Der hat mir den Strafzettelblock gefressen.', schlecht: 'Und womit lenkst du dann gerade?' },
  { frage: '„Zu Luthers Zeiten gab’s auch kein Tempolimit.“', gut: 'Ha! Den merk ich mir fürs Revier. Halber Preis.', schlecht: 'Der hatte auch nur EINE Pferdestärke. Und die hat Heu gefressen.' },
  { frage: '„Riechst du auch Bratwurst?“', gut: 'Wo?! … Halber Preis, aber schnell, ich muss los.', schlecht: 'Das bin ich. Das ist meine Dienstjacke.' },
];
/** Fahndung ab Stufe 2 (traffic-fahndung.js) */
/** Bolle über die groben Waffen (player/waffen-arten.js, art 'krass') */
export const GROB = {
  tacker: ['Hör auf zu tackern! Ich hab eine These am Mantel!', 'Das war MEIN Hut! Der hängt jetzt am Baum!'],
  flammen: ['Mach das aus! Hier ist Grillverbot! Ich hab das Schild selbst gemalt!', 'Meine Augenbrauen! Die waren noch gut!'],
  minigun: ['Was IST das? Ich hab EINE Pistole und die klemmt!', 'Das ist ein Mähdrescher! Den meldest du sofort beim Bauernverband ab!'],
  blitz: ['Bei mir zu Hause ist der Strom weg! Die Kühltruhe, du Unmensch!', 'Ich krieg nur noch Funkeln rein im Funk!'],
  ofenrohr: ['Eine RAKETE? In der Tempo-30-Zone?', 'Alle runter! Er hat ein Ofenrohr! Nein, kein normales!'],
  sauger: ['Meine Mütze! Der saugt mir die Mütze weg!', 'Mach den Sauger aus, es ist Mittagsruhe!'],
  gans: ['Die Gans verfolgt mich! Ruf die Gans zurück!', 'Zentrale, hier greift Geflügel an. Nein. Ich hab nichts getrunken.'],
  luftschlag: ['Wer hat hier FLUGZEUGE bestellt?', 'Dessau! Dessau, seid ihr das da oben? Nicht? Dann kommt her!'],
};
export const FAHNDUNG = {
  stufe: { 2: ['Zwei Streifen. Bolle hat seinen Schwager mit.', 'Bolle fährt nicht mehr allein.'], 3: ['Straßensperren. Die Kegel sind von der Fahrschule geliehen.', 'Sie rammen jetzt. Mit Formular.'], 4: ['Das SEK aus Dessau kommt. Mit Navi.', 'Dessau schickt sein SEK. Wittenberg hat nicht gefragt.'] },
  start: { 2: ['Schwager, der meint das ernst! Fahr du links, ich fahr richtig!', 'Zentrale, ich brauch Verstärkung! Und ein neues Brötchen!'], 3: ['Alles absperren! Nein, nicht den Bäcker! Die STRASSE!', 'So! Jetzt wird gerammt! Einer muss die Beule ja anfangen!'], 4: ['Hier SEK Dessau. Wir sind gleich da. Wo ist da?', 'SEK Dessau hier. Alle Mann bereit. Bis auf Uwe, der parkt.'] },
  bolle: ['Fahr rechts ran! Oder links! Hauptsache ran!', 'Das wird mit jeder Kurve teurer!', 'Mein Schwager hat Rücken! Halt an!', 'Ich hab den Block voll! Ich schreib schon auf den Handrücken!', 'Du fährst wie mein Dackel! Der hat keinen Führerschein!'],
  zuFuss: ['Stehen bleiben! Ich hab Einlagen drin!', 'Du kannst nicht ewig rennen! Ich auch nicht! Also bleib stehen!', 'Schwager, der läuft! Zu FUSS! Mach die Tür auf!', 'Hier geblieben! Mein Arzt hat gesagt: höchstens spazieren!'],
  sek: ['Zugriff in fünf Minuten. Nee, in sechs. Uwe muss noch mal.', 'Hier SEK. Ist die Altstadt eine Umweltzone? Dann warten wir draußen.', 'Wir tragen Sturmhauben, damit uns in Dessau keiner fragt, was wir hier machen.', 'SEK an Bolle: Wer von den beiden seid ihr? Hier blinkt alles.', 'Achtung, Zugriff! … Moment, die Schiebetür klemmt.'],
  heli: ['Hubschrauber an alle: Von oben sieht das ganz ordentlich aus.', 'Hier Libelle. Ich seh dich. Ich seh auch den Bäcker. Hat noch auf.'],
  tanken: ['Libelle an alle: Muss tanken. Die Rechnung geht an Dessau.', 'Hier Libelle. Der Zeiger ist auf rot. Ich bin gleich wieder da.'],
  haus: ['Der ist in die Schule. Da geh ich nicht rein, ich hab da noch eine Fünf offen.', 'Alle warten draußen! Irgendwann klingelt es, und dann kommt er raus.', 'In die Schule? Freiwillig? Schwager, das glaubt uns keiner.'],
  weg: ['Wo ist er hin? Schwager, guck mal hinten!', 'Weg. Eben war er noch da. Ich hatte ihn fast!', 'Alle Einheiten: Er ist … weg. Bitte aus dem Fenster gucken.'],
  da: ['DA! Da ist er! Ich wusste es! Also jetzt!', 'Gefunden! Schwager, wach auf!', 'Hab ihn! Hinterher!'],
  sinkt: ['Dessau fährt heim. Die haben um fünf Feierabend.', 'Die Sperre muss zurück. Die Fahrschule braucht ihre Kegel.', 'Der Schwager hat Hunger. Er dreht um.'],
  entkommen: ['Verloren. Im Bericht steht: Nebel.', 'Fahndung beendet wegen Abendbrot.', 'Er ist weg. Ich hab ihn aber gesehen. Zählt das?'],
  post: ['Post von Bolle: ein leerer Umschlag. Hinten steht: „Beim nächsten Mal.“', 'Bolle hat dein Kennzeichen notiert. Auf einer Serviette. Dann kam die Suppe.', 'Bolles Bericht: „Täter schnell. Ich auch, aber woanders.“'],
  band: ['Nagelband. Alle Reifen haben jetzt eine eigene Meinung.', 'Zisch. Fährt sich wie ein Einkaufswagen.'],
  gewechselt: ['Fremder Reifen, neues Glück: Es rollt wieder.', 'Die Reifen haben sich erholt. Frag nicht.'],
  gestellt: ['Hab ich dich! Schwager, mach ein Foto!', 'Ende Gelände! Hände aufs Dach. Auf DEIN Dach!', 'So. Und jetzt atmen wir alle mal durch. Vor allem ich.'],
  puste: ['Moment … Seitenstechen …', 'Puh … gleich … ich hab dich gleich …'],
  wache: ['Guten Morgen. Den Kakao hab ich mit auf die Rechnung geschrieben.', 'So, raus mit dir. Und nimm die Zeitung mit, da stehst du drin.', 'Zelle eins ist die mit dem guten Kissen. Beschwer dich nicht.', 'Du schnarchst. Steht jetzt auch in der Akte.'],
  leer: ['Mehr war nicht drin. Bolle hat trotzdem eine Quittung geschrieben.'],
  mitfahren: ['„Mit dem Blaulicht da hinten? Nee. Ich hab Familie.“', '„Such dir einen anderen. Der da winkt schon mit Handschellen.“'],
  reise: ['Mit Blaulicht im Nacken hält kein Taxi. Erst abhängen.', 'Teleportieren vor der Polizei? Das gibt Punkte. Erst abhängen.', 'Zack, weg? Nicht solange Bolle guckt.'],
};
