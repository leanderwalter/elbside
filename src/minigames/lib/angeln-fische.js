// Angeln: Fische der Mittelelbe, Beifang ohne Kiemen, Erwins Sprüche. Reine Daten, keine Grafik.
// Gewicht = k * Länge(cm)^3 / 100000 (Korpulenzfaktor). saison = Beißlust [Winter, Frühling, Sommer, Herbst]. laich = Monate, in denen der Fisch zurück ins Wasser geht.
// tiefe = Gewichte für flach / Mitte / Grund. ort = Gewichte je Angelstelle. biss: so verrät ihn die Pose. sel 1 (häufig) bis 6 (Legende).
export const FISCHE = [
  { id: 'ukelei', name: 'Ukelei', cm: [11, 19], k: .8, sel: 1, zaeh: .6, tiefe: [1, .1, 0], ort: { ringe: 5, kante: 1, schilf: 1 }, biss: 'zittert', saison: [.6, 1, 1.3, 1], laich: [5, 6], de: 'Silbern, nervös, kaum größer als ein Bleistift. Früher machte man aus den Schuppen falsche Perlen.',
    form: { h: .2, w: .1, kopf: .2, ruecken: '#5d7f86', flanke: '#dfe8ea', bauch: '#f7f8f5', flosse: '#b9c2be', rf: [[.56, .68, .11]], af: [[.62, .82, .1]], schwanz: 'gabel' } },
  { id: 'ploetze', name: 'Plötze', cm: [16, 36], k: 1.25, sel: 1, zaeh: .8, tiefe: [.3, 1, .4], ort: { schilf: 3, kante: 3, korb: 2, ringe: 1 }, biss: 'zieht', saison: [1, 1.2, 1, 1.1], laich: [4, 5], de: 'Rote Augen wie nach der Museumsnacht. Beißt trotzdem pünktlich.',
    form: { h: .29, w: .13, kopf: .2, ruecken: '#5a6b5a', flanke: '#cdd3cf', bauch: '#f4f1e6', flosse: '#c9623c', auge: '#d8492c', muster: 'schuppen', rf: [[.44, .6, .15]], af: [[.66, .8, .1]], schwanz: 'gabel' } },
  { id: 'rotfeder', name: 'Rotfeder', cm: [16, 36], k: 1.4, sel: 2, zaeh: .8, tiefe: [1, .5, 0], ort: { schilf: 5, ringe: 1 }, biss: 'zieht', saison: [.4, 1, 1.4, .8], laich: [5, 6], de: 'Knallrote Flossen, schaut gern nach oben. Die Plötze sagt, sie sei nicht verwandt.',
    form: { h: .32, w: .13, kopf: .19, ruecken: '#5b6f3f', flanke: '#d6b765', bauch: '#f3ead0', flosse: '#d63a22', auge: '#d9a23a', muster: 'schuppen', rf: [[.5, .64, .15]], af: [[.66, .8, .11]], schwanz: 'gabel' } },
  { id: 'barsch', name: 'Flussbarsch', cm: [17, 46], k: 1.45, sel: 2, zaeh: 1.1, tiefe: [.4, 1, .6], ort: { korb: 6, schilf: 1, kolk: 1 }, biss: 'zittert', saison: [.9, 1, 1, 1.4], laich: [4, 5], de: 'Gestreift wie ein Sträfling und genauso misstrauisch. Wohnt im Einkaufswagen.',
    form: { h: .3, w: .15, kopf: .26, ruecken: '#4c5b2c', flanke: '#a9a955', bauch: '#f1ead2', flosse: '#d8542a', auge: '#dfa53a', muster: 'streifen', n: 7, rf: [[.3, .56, .17, 1], [.59, .73, .13]], af: [[.62, .74, .11]], schwanz: 'kerbe' } },
  { id: 'kaulbarsch', name: 'Kaulbarsch', cm: [9, 19], k: 1.3, sel: 1, zaeh: .5, tiefe: [0, .3, 1], ort: { kolk: 2, kante: 1, korb: 2 }, biss: 'zittert', saison: [1.3, 1, .9, 1.1], laich: [3, 4, 5], de: 'Klein, stachlig, schlecht gelaunt. Wie ein Montag mit Flossen.',
    form: { h: .27, w: .16, kopf: .29, ruecken: '#6d6338', flanke: '#b3a468', bauch: '#ece4cb', flosse: '#a89a6c', auge: '#7b6fa8', muster: 'flecken', rf: [[.3, .72, .16, 1]], af: [[.62, .74, .1]], schwanz: 'kerbe' } },
  { id: 'grundel', name: 'Schwarzmundgrundel', cm: [9, 20], k: 1.45, sel: 1, zaeh: .5, tiefe: [0, .1, 1], ort: { korb: 3, kante: 1, kolk: 1 }, biss: 'zittert', saison: [.7, 1, 1.2, 1], laich: [5, 6], de: 'Kam im Ballastwasser vom Schwarzen Meer. Fand die Steine hier gut. Blieb.',
    form: { h: .21, w: .19, kopf: .29, ruecken: '#5b5143', flanke: '#95866a', bauch: '#d9cfb6', flosse: '#8d8168', auge: '#c9b36a', muster: 'flecken', rf: [[.3, .42, .13], [.45, .82, .12]], af: [[.52, .82, .08]], schwanz: 'rund', punkt: 1 } },
  { id: 'guester', name: 'Güster', cm: [15, 34], k: 1.35, sel: 1, zaeh: .7, tiefe: [0, .6, 1], ort: { kante: 3, schilf: 2, kolk: 1 }, biss: 'hebt', saison: [.6, 1, 1.2, 1], laich: [5, 6], de: 'Wird ständig mit der Brasse verwechselt. Hat aufgehört, es richtigzustellen.',
    form: { h: .35, w: .11, kopf: .18, ruecken: '#66706a', flanke: '#cfd5d3', bauch: '#f3f2ea', flosse: '#a98a78', auge: '#d6cfae', muster: 'schuppen', rf: [[.46, .58, .19]], af: [[.6, .84, .13]], schwanz: 'gabel' } },
  { id: 'brasse', name: 'Brasse', cm: [32, 68], k: 1.3, sel: 1, zaeh: .75, tiefe: [0, .5, 1], ort: { kante: 6, kolk: 1, schilf: 2 }, biss: 'hebt', saison: [.5, 1, 1.3, 1.1], laich: [5, 6], de: 'Flach wie ein Tablett und mit ähnlich viel Kampfgeist. Hebt die Pose an, statt sie zu ziehen.',
    form: { h: .4, w: .12, kopf: .19, ruecken: '#4d4a35', flanke: '#a4926a', bauch: '#ddd3b4', flosse: '#5a5648', auge: '#cdb469', muster: 'schuppen', rf: [[.46, .57, .22]], af: [[.58, .86, .14]], schwanz: 'gabel' } },
  { id: 'aland', name: 'Aland', cm: [28, 58], k: 1.2, sel: 2, zaeh: 1, tiefe: [1, .7, .1], ort: { ringe: 4, kante: 3, schilf: 1 }, biss: 'zieht', saison: [.8, 1.3, 1, 1.1], laich: [3, 4], de: 'Der Elbfisch schlechthin. Wer ihn erkennt, bekommt von Erwin ein Nicken. Ein kleines.',
    form: { h: .27, w: .14, kopf: .2, ruecken: '#4f5b58', flanke: '#c3c6b8', bauch: '#f2eedd', flosse: '#b8523c', auge: '#dcb74c', muster: 'schuppen', rf: [[.46, .59, .15]], af: [[.66, .79, .11]], schwanz: 'gabel' } },
  { id: 'doebel', name: 'Döbel', cm: [28, 60], k: 1.2, sel: 2, zaeh: 1.1, tiefe: [1, .6, .1], ort: { ringe: 4, kante: 3, korb: 1 }, biss: 'wandert', saison: [1.1, 1, 1, 1], laich: [4, 5, 6], de: 'Frisst Würmer, Kirschen, Brot und angeblich mal ein Eis am Stiel. Heißt „Dickkopf“ und ist einer.',
    form: { h: .24, w: .16, kopf: .23, ruecken: '#4a4f3c', flanke: '#b6ae84', bauch: '#efe8cf', flosse: '#b4553a', auge: '#cfb75c', muster: 'schuppen', rf: [[.5, .62, .14]], af: [[.67, .79, .11]], schwanz: 'kerbe' } },
  { id: 'schleie', name: 'Schleie', cm: [25, 56], k: 1.6, sel: 3, zaeh: 1.3, tiefe: [0, .5, 1], ort: { schilf: 5 }, biss: 'hebt', saison: [.1, 1, 1.5, .7], laich: [5, 6, 7], de: 'Olivgrün und glitschig wie ein Versprechen im Wahlkampf. Galt früher als Doktor der Fische.',
    form: { h: .3, w: .17, kopf: .23, ruecken: '#3d4a24', flanke: '#7f8338', bauch: '#c9b35d', flosse: '#3f4526', auge: '#d9502a', bart: 2, rf: [[.46, .6, .17]], af: [[.68, .8, .12]], schwanz: 'rund' } },
  { id: 'barbe', name: 'Barbe', cm: [35, 78], k: 1, sel: 3, zaeh: 1.6, tiefe: [0, .1, 1], ort: { kante: 3, kolk: 3 }, biss: 'wandert', saison: [.4, 1, 1.3, 1], laich: [5, 6], de: 'Reiner Muskel mit Schnurrbart. Hält die Strömung für einen Vorschlag.',
    form: { h: .2, w: .15, kopf: .24, maul: -1, ruecken: '#6b5f3a', flanke: '#b99d62', bauch: '#ece1c4', flosse: '#b86a45', auge: '#c9a350', muster: 'schuppen', bart: 4, rf: [[.42, .54, .16]], af: [[.7, .8, .12]], schwanz: 'gabel' } },
  { id: 'rapfen', name: 'Rapfen', cm: [42, 92], k: .95, sel: 3, zaeh: 1.3, springt: 1, tiefe: [1, .2, 0], ort: { ringe: 3, kante: 1 }, biss: 'wandert', saison: [.2, .9, 1.5, 1], laich: [4, 5], de: 'Der Raubfisch unter den Karpfenfischen. Klingt beim Rauben wie ein Kühlschrank im Wasser.',
    form: { h: .22, w: .12, kopf: .24, ruecken: '#4d6a74', flanke: '#d5dde0', bauch: '#f8f8f4', flosse: '#8d7f7a', auge: '#d9cf9a', rf: [[.5, .62, .17]], af: [[.66, .81, .14]], schwanz: 'gabel', gr: 1.2 } },
  { id: 'aal', name: 'Aal', cm: [45, 96], k: .17, sel: 3, zaeh: 2.4, tiefe: [0, .1, 1], ort: { kolk: 3, korb: 2, schilf: 1 }, biss: 'zittert', saison: [.1, 1, 1.4, 1], laich: [], schutz: 0, de: 'Schwimmt zum Laichen bis in die Sargassosee. Aber über die Autobahn schimpfen wir.',
    form: { aal: 1, h: .065, w: .06, kopf: .14, ruecken: '#38402c', flanke: '#6f6f44', bauch: '#d8cf9b', flosse: '#4a4c33', auge: '#c8b45a', rf: [[.28, 1, .035]], af: [[.42, 1, .03]], schwanz: 'spitz' } },
  { id: 'quappe', name: 'Quappe', cm: [30, 68], k: .85, sel: 3, zaeh: .9, tiefe: [0, 0, 1], ort: { kolk: 3, korb: 2, kante: 1 }, biss: 'zieht', saison: [4, .5, 0, .9], laich: [1, 2], de: 'Der einzige Dorsch im Süßwasser. Wird erst munter, wenn du friert.',
    form: { h: .17, w: .16, kopf: .24, ruecken: '#4b3f28', flanke: '#8c7443', bauch: '#ddd0a8', flosse: '#5e4f31', auge: '#b99a4d', muster: 'marmor', bart: 1, rf: [[.36, .44, .09], [.47, .93, .09]], af: [[.52, .93, .08]], schwanz: 'rund' } },
  { id: 'karpfen', name: 'Karpfen', cm: [42, 94], k: 1.85, sel: 3, zaeh: 1.35, tiefe: [.2, .5, 1], ort: { schilf: 4, kolk: 1 }, biss: 'wandert', saison: [.2, 1, 1.4, 1.1], laich: [5, 6], de: 'Schwer, schlau, gemütlich. Schiebt durchs Schilf wie ein Bus durch die Collegienstraße.',
    form: { h: .35, w: .19, kopf: .24, ruecken: '#4f4526', flanke: '#a8843f', bauch: '#e4cf95', flosse: '#7a5e35', auge: '#c89a3a', muster: 'schuppen', gross: 1, bart: 4, rf: [[.38, .74, .15]], af: [[.72, .82, .12]], schwanz: 'gabel' } },
  { id: 'hecht', name: 'Hecht', cm: [48, 122], k: .75, sel: 3, zaeh: 1, springt: 1, tiefe: [.6, 1, 0], ort: { schilf: 5, korb: 1 }, biss: 'wandert', saison: [1.2, .7, .8, 1.5], laich: [2, 3, 4], raub: 1, de: 'Siebenhundert Zähne und keine Geduld. Steht im Schilf wie ein Blitzer.',
    form: { h: .17, w: .11, kopf: .3, schnabel: 1, ruecken: '#3f5228', flanke: '#7f8d43', bauch: '#efe9cb', flosse: '#9a6a3c', auge: '#d8c04a', muster: 'tupfen', rf: [[.72, .85, .14]], af: [[.74, .86, .12]], schwanz: 'gabel' } },
  { id: 'zander', name: 'Zander', cm: [45, 103], k: .92, sel: 3, zaeh: 1.05, tiefe: [0, .4, 1], ort: { kolk: 5, korb: 1, kante: 1 }, biss: 'zieht', saison: [.8, .8, 1, 1.5], laich: [4, 5], raub: 1, de: 'Augen wie Taschenlampen, Zähne wie Reißzwecken. Kommt gern, wenn man gerade einpackt.',
    form: { h: .2, w: .13, kopf: .27, ruecken: '#5a6350', flanke: '#aab09a', bauch: '#f1efe2', flosse: '#8f9079', auge: '#dfe3d0', muster: 'streifen', n: 9, blass: 1, rf: [[.31, .52, .14, 1], [.55, .74, .12]], af: [[.6, .72, .1]], schwanz: 'kerbe' } },
  { id: 'wels', name: 'Wels', cm: [85, 172], k: .72, sel: 4, zaeh: 1.05, grund: 1, tiefe: [0, .3, 1], ort: { kolk: 4 }, biss: 'wandert', saison: [.2, .9, 1.6, .9], laich: [5, 6], raub: 1, de: 'Maul wie ein Briefkasten, Bart wie ein Professor. Frisst alles, was in die Elbe passt.',
    form: { wels: 1, h: .16, w: .17, kopf: .2, ruecken: '#33352b', flanke: '#5f5f49', bauch: '#c9c2a6', flosse: '#3e3d33', auge: '#a8935a', muster: 'marmor', bart: 6, rf: [[.27, .31, .06]], af: [[.44, .95, .08]], schwanz: 'rund' } },
  { id: 'lachs', name: 'Lachs', cm: [68, 98], k: 1, sel: 5, zaeh: 1.4, springt: 2, tiefe: [1, .5, 0], ort: { kante: 1, ringe: .5 }, biss: 'wandert', saison: [.8, .4, .5, 1.6], laich: [10, 11, 12], schutz: 1, de: 'Der aus dem Stadtwappen! War jahrzehntelang weg und wird in der Elbe wieder angesiedelt. Natürlich darf er weiter.',
    form: { h: .23, w: .13, kopf: .21, ruecken: '#46606c', flanke: '#cfd6d6', bauch: '#f6f4ee', flosse: '#6b7478', auge: '#d8c98a', muster: 'punkte', fett: 1, rf: [[.44, .56, .13]], af: [[.7, .79, .1]], schwanz: 'gabel', gr: 1.05 } },
  { id: 'stoer', name: 'Stör', cm: [60, 118], k: .52, sel: 5, zaeh: 1.5, tiefe: [0, 0, 1], ort: { kante: .8, kolk: .7 }, biss: 'hebt', saison: [.5, 1, 1.1, 1], laich: [], schutz: 1, de: 'Gab es schon, als hier noch Dinosaurier tranken. Trägt bis heute Rüstung. Wird mit Verbeugung entlassen.',
    form: { stoer: 1, h: .15, w: .14, kopf: .24, maul: -1, ruecken: '#5a5a4e', flanke: '#8d8a76', bauch: '#ece7d6', flosse: '#77756a', auge: '#b79f5a', bart: 4, rf: [[.76, .86, .1]], af: [[.78, .86, .07]], schwanz: 'hai' } },
  { id: 'kurfuerst', name: 'Der Kurfürst', cm: [218, 246], k: .72, sel: 6, zaeh: 1.15, grund: 1, tiefe: [0, 0, 1], ort: {}, biss: 'wandert', saison: [1, 1, 1, 1], laich: [], schutz: 1, raub: 1, de: 'Der Wels, von dem alle reden und den keiner gesehen hat. Alt, breit, unbestechlich. Du hast ihn gesehen. Er dich auch.',
    form: { wels: 1, h: .17, w: .19, kopf: .21, ruecken: '#2f2a1f', flanke: '#7a6432', bauch: '#d6c287', flosse: '#4a3d23', auge: '#e0b34a', muster: 'marmor', bart: 6, rf: [[.27, .31, .06]], af: [[.44, .95, .08]], schwanz: 'rund' } },
];
export const ORTE = {
  schilf: { name: 'Schilfkante', grund: 1.8, strom: .04 }, korb: { name: 'Einkaufswagen', grund: 2.4, strom: .06 }, kante: { name: 'Strömungskante', grund: 3.6, strom: .34 }, kolk: { name: 'Buhnenkolk', grund: 6.8, strom: .1 }, ringe: { name: 'Ringe', grund: 3.4, strom: .16 }, frei: { name: 'Freiwasser', grund: 3.4, strom: .28 },
};
/** Beifang ohne Kiemen. p = Punkte, kg nur für den Drill. */
export const MUELL = [
  { id: 'rad', name: 'Rad vom Trabant', p: 25, kg: 9, de: 'Bestellt 1976. Geliefert heute.' },
  { id: 'papierboot', name: 'Papierboot', p: 15, kg: .1, de: 'Gefaltet aus einem Plakat mit den Thesen 1 bis 47. Der Rest schwimmt noch.' },
  { id: 'tinte', name: 'Tintenfass', p: 20, kg: 1, de: 'Nach dem Teufel geworfen, die Elbe getroffen. Fünf Jahrhunderte später: noch halb voll.' },
  { id: 'stiefel', name: 'Gummistiefel, links', p: 10, kg: 2, de: 'Größe 44. Der rechte beißt morgen.' },
  { id: 'pfand', name: 'Pfandflasche', p: 10, kg: .4, de: '25 Cent. Der beste Stundenlohn heute früh.' },
  { id: 'schloss', name: 'Fahrradschloss', p: 15, kg: 1.4, de: 'Abgeschlossen. Fahrrad fehlt. Also: hat gehalten.' },
  { id: 'luther', name: 'Plastik-Luther', p: 30, kg: 1.8, de: 'Nummer 801. Die anderen 800 fuhren 2010 nach Hause, der hier wollte ans Wasser.' },
  { id: 'post', name: 'Flaschenpost', p: 25, kg: .6, de: '„Liebes Hamburg, hier ist Dresden. Seid ihr noch da?“ Du wirfst sie wieder rein. Porto ist bezahlt.' },
  { id: 'handy', name: 'Altes Handy', p: 15, kg: .3, de: 'Seit 2003 auf Grund. Akku: 71 Prozent. Drei verpasste Anrufe, alle von Mutti.' },
  { id: 'rute', name: 'Erwins Angel', p: 35, kg: 1.6, de: 'Verloren am 12. Mai 1987. Erwin guckt in die andere Richtung und pfeift.' },
];
export const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
export const TIEFEN = ['Flach', 'Mitte', 'Grund'];
export const SELTEN = ['', 'häufig', 'gern gesehen', 'begehrt', 'selten', 'sehr selten', 'Legende'];
const SPRUECHE = {
  start: ['Morgen. Setz dich. Red nicht. Wirf.', 'Halb sieben und schon wach. Respekt. Oder Schlafstörung.', 'Die Elbe dampft. Heißt: Sie hat Appetit.', 'Nu, da bist du ja. Der Fisch war schon da.'],
  winter: ['Winter und kein Eis. Ich stell keine Fragen. Wirf.', 'Um die Jahreszeit beißt nur, wer nicht schlafen kann. Quappen und Rentner.'],
  lesen: ['Ringe heißt flach. Schatten heißt Mitte. Blasen heißt Grund. Der Rest ist Geduld.'],
  zupfer: ['Noch nicht … der zupft nur … warte …', 'Ruhig. Erst wenn die Pose wirklich weg ist.'],
  warten: ['Angeln ist Rumsitzen mit Ausrede.', 'Die Fische sehen dich. Die lachen.', '1978 hat hier einer einen Zander gefangen, so lang. Der eine war ich.', 'Meine Frau sagt, ich red zu viel. Den Fischen ist das egal.', 'Schön ruhig hier. Bis du kamst. War ein Spaß. War keiner.', 'Der Zug auf der Brücke hat Verspätung. Der Fisch auch.', 'Früher war mehr Fisch. Früher war aber auch mehr früher.', 'Zieh die Pose mal ein Stück. Würmer, die liegen, sind verdächtig.'],
  leer: ['Heute beißt nischt. Gestern ooch nich. Morgen sieht’s jut aus.', 'Da ist nix. Da war auch 1978 nix.', 'Freies Wasser. Sehr frei. Wirf dahin, wo was wackelt.'],
  kopf: ['Genau auf den Kopf. Der hat jetzt Migräne und du keinen Fisch.', 'Neben den Fisch, nicht auf den Fisch.'],
  frueh: ['Zu früh. Der hat nur höflich gefragt.', 'Das war ein Zupfer, kein Vertrag.', 'Geduld. Die Elbe läuft morgen auch noch.', 'Warte, bis die Pose weg ist. Weg heißt weg.'],
  spaet: ['Zu spät. Der frühstückt jetzt woanders.', 'Wurm weg, Fisch weg. Alle satt außer dir.', 'Da hättste ziehen müssen. Hätte, hätte, Angelkette.'],
  perfekt: ['Sauberer Anhieb.', 'Der sitzt. Lehrbuch, Seite drei.'],
  riss: ['Zack. Fünf Kilo Schnur, zehn Kilo Ehrgeiz.', 'Ist eine Angel, kein Tauziehen.', 'Wenn’s knarzt: loslassen. Gilt auch für Möbel.'],
  schlupf: ['Schnur locker, Fisch weg. So einfach, so traurig.', 'Straff halten! Wie eine Wäscheleine, nicht wie Spaghetti.'],
  sprungweg: ['Wenn er springt: Schnur geben. Der verneigt sich nicht, der haut ab.'],
  sprung: ['Sauber gegeben! Der hat sich umsonst schick gemacht.', 'So macht man das. Hoch der Fisch, runter der Puls.'],
  hindernis: ['Der will nach Hause! Halt gegen!', 'Nicht in den Kram lassen, da kommt der nie wieder raus!'],
  klein: ['Den nimmt nicht mal die Katze.', 'Für die Suppe zu klein, fürs Herz genau richtig.', 'Der ist noch in der Ausbildung.'],
  gut: ['Nu, das ist ein Fisch.', 'Sauber. Hätt ich genauso gemacht. Nur schneller.', 'Schönes Tier. Der Fisch auch.', 'Weitermachen. Nicht grinsen, das merken die.'],
  gross: ['Mensch, Kinder! Das ist kein Fisch, das ist ein Mitbewohner.', 'Den erzählst du noch deinen Enkeln. Mit zehn Zentimetern extra.', 'Mach mal ein Foto. Mir glaubt ja keiner mehr.', 'Meiner war größer. Hat bloß keiner gesehen.'],
  muell: ['Auch ein Fang. Die Elbe sagt danke.', 'Kein Fisch, aber wehrt sich weniger.', 'Leg’s zu den anderen. Wir machen ein Museum auf.'],
  neu: ['Kommt ins Fangbuch. Ordentlich schreiben.'],
  koeder: ['Toter Köderfisch an den Haken. Jetzt kommen die mit Zähnen.', 'Klein gegen groß tauschen. So fing die Hanse auch an.'],
  raub: ['Hinter deinem Fisch ist noch einer. Ein größerer.', 'Kleiner Fisch, großer Schatten. Überleg dir was.', 'Der da hinten hat noch nicht gefrühstückt.'],
  raubzack: ['Fisch im Fisch. Zwei zum Preis von einem.', 'Der wollte frühstücken. Jetzt frühstückst du.', 'So hat’s mein Vater gemacht. Und dessen Vater hat’s verboten.'],
  beisszeit: ['Letzte Minute. Jetzt frühstücken alle. Auch du.'],
  kurfuerst: ['Der Schatten im Kolk da … das ist kein Baumstamm. Das ist der Kurfürst. Ganz runter auf Grund, am besten mit Köderfisch.'],
  kfhaken: ['Du hast ihn. DU HAST IHN. Ganz ruhig. Ich bin auch ruhig. ICH BIN RUHIG!'],
  kffang: ['Vierzig Jahre wart ich auf den. Dann kommst du. Schönen Dank auch.'],
  kfweg: ['Den kriegt keiner. Genau deswegen sitz ich ja hier.'],
  kfzug: ['Der steht am Grund und denkt nach. Schnur straff, dann überlegt er sich’s anders.'],
  steg: ['Er hat den Steg gesehen! Jetzt gibt er noch mal alles!'],
  wette: ['Hundert Punkte. Bitte. Ich hab dich gewinnen lassen.', 'Na gut. Die Wette war sowieso nur zum Aufwärmen.', 'Verloren. Ich. Gegen dich. Das erzählst du keinem.'],
  ende: ['Feierabend. Die Fische wollen auch mal.', 'Schluss für heute. Morgen selbe Elbe, anderes Wasser.'],
  nachspiel: ['Zeit ist um, aber der hängt noch. Den machst du fertig!'],
};
/** Erwins Wette: eine je Runde, 100 Punkte. stand(s) sieht den Fang schon mitgezählt und gibt [erreicht, nötig] oder true/false */
export const WETTEN = [
  { kurz: 'über 3 kg', satz: 'Hundert Punkte, dass du heute keinen über drei Kilo kriegst.', stand: (s) => s.faenge.some((c) => c.f.form && c.kg > 3) },
  { kurz: 'Arten', satz: 'Fünf verschiedene an einem Morgen? Hundert Punkte dagegen.', stand: (s) => [new Set(s.faenge.filter((c) => c.f.form).map((c) => c.f.id)).size, 5] },
  { kurz: 'am Stück', satz: 'Fünf am Stück, ohne dass dir einer abhaut? Hundert Punkte: schaffst du nicht.', stand: (s) => [s.serie, 5] },
  { kurz: 'mit Zähnen', satz: 'Einen mit Zähnen? Du? Hundert Punkte dagegen.', stand: (s) => s.faenge.some((c) => c.f.raub) },
];
/** Sprüche der Reihe nach gemischt, damit sich nichts sofort wiederholt */
export function sprecher() {
  const rest = new Map();
  return (art) => { let l = rest.get(art); if (!l?.length) { l = [...(SPRUECHE[art] ?? [])].sort(() => Math.random() - .5); rest.set(art, l); } return l.pop() ?? ''; };
}
export const jahreszeit = (monat) => monat <= 2 || monat === 12 ? 0 : monat <= 5 ? 1 : monat <= 8 ? 2 : 3;
export const gewicht = (f, cm) => f.k * cm ** 3 / 1e5;
/** Punkte: Seltenheit plus Gewicht */
export const punkte = (f, kg) => f.sel === 6 ? 650 + Math.round((kg - 90) / 5) * 10 : Math.round([0, 20, 32, 60, 110, 200][f.sel] + 10 * kg ** .8);
export const kgText = (kg) => kg < 1 ? `${Math.max(10, Math.round(kg * 100) * 10)}\u00a0g` : `${kg.toFixed(1).replace('.', ',')}\u00a0kg`;
export const byId = Object.fromEntries([...FISCHE, ...MUELL].map((f) => [f.id, f]));
