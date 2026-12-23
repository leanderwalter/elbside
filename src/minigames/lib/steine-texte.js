// Sprüche fürs Steinhüpfen: Horst (Vereinsmeister 1961), Mia mit dem Maßband, Kapitän der Kartoffel, Frau Krause.
export const HORST = {
  start: ['Einundsechzig Meter, 1961. Barfuß. Aber mach du mal.', 'Früher haben wir das mit Backsteinen gemacht. Und die Elbe war breiter.', 'Alles Handgelenk. Der Rest vom Menschen ist Dekoration.'],
  stein: { schiefer: ['Schiefer. Die sichere Bank. Langweilig, aber gut.'], pizza: ['Der ist ja größer als mein erstes Auto.'], teller: ['Ist das Käthes guter Teller? Ich hab nichts gesehen.'], kiesel: ['Der macht, was er will. Wie mein Dackel.'], ziegel: ['Denkmalgeschützt. Wirf vorsichtig weg.'], klops: ['Das ist kein Stein, das ist ein Mittagessen.'] },
  super: ['Rückenwind. Eindeutig Rückenwind.', 'Kann man machen.', 'Nicht schlecht. Für den Anfang. Von irgendwem.', 'Ich hab was im Auge. Das ist nur der Fluss.'],
  gut: ['Ordentlich. Nicht großartig. Ordentlich.', 'Der hatte Manieren.', 'Da war schon Handgelenk dabei.'],
  mau: ['Der war müde.', 'Meine Enkelin wirft weiter. Die ist vier.', 'Er wollte wohl nach Hause.'],
  schlecht: ['Das war kein Wurf, das war ein Entsorgen.', 'Plumps. Poesie in einem Wort.', 'Die Elbe sagt danke.'],
  drall: ['Kein Drall! Zieh einen Bogen, sonst taucht er wie ein U-Boot.', 'Das Handgelenk, das Ding zwischen Arm und Stein!'],
  rumms: ['Der Kahn war größer als der Stein. Steiler, oder warten.'],
  steil: ['Hüpfen, nicht senken!', 'Zu steil. Das ist eine Bombe, kein Kiesel.'],
  rekord: ['Vereinsrekord. Ich gehe jetzt nach Hause und sage kein Wort.', 'Gut. Die Seite im Buch ist deine. Aber mein Foto bleibt drin.'],
  geschlagen: ['Weiter als ich? Das Maßband ist bestimmt eingelaufen.', 'Glückswurf. Kommt alle fünfzig Jahre vor.', 'Moment. Das zählt nicht. Doch? Moment.'],
  konter: ['So. Jetzt reicht es. Halt mal einer mein Eierbrötchen.', 'Mach mal Platz. Opa muss arbeiten.', 'Die Schulter ist neu. Die hat die Kasse bezahlt.', 'Barfuß war ich besser. Aber gut.'],
  aufgabe: ['Weiter kann ich nicht. Weiter konnte ich nie. Sag das keinem.'],
  ente: ['Enten haben auf der Elbe Vorfahrt. Paragraf eins.', 'Die Ente nimmt Bestellungen entgegen. Beschwerden auch.'],
  knapp: ['Die hat den Fahrtwind gespürt!', 'Haarscharf. Die Ente hat jetzt einen Scheitel.'],
  gewichen: ['Einmal um die Ente rum! Das gab es 1961 nicht.'],
  deck: ['Auf den Kahn! Der hat bestimmt keine Hüpfgenehmigung.'],
  drueber: ['ÜBER DEN KAHN! Halt mein Eierbrötchen!', 'Drüber! Das glaubt mir im Verein keiner.'],
  rumpf: ['Klong. Tiefgang getestet.'],
  fracht: ['Der fährt jetzt nach Hamburg. Schreib ihm mal.'],
  tonne: ['Treffer! Die Tonne war eh schon beleidigt.'],
  ring: ['Durch den Ring! Seepferdchen bestanden.'],
  brett: ['Entschuldigung, Frau Krause! Das war Physik!'],
  ufer: ['Der liegt DRÜBEN! Da brauchst du jetzt einen Reisepass.'],
  rampe: ['Über die Welle wie ein Delfin. Nur in Stein.'],
  finale: ['Letzter Stein. Zählt doppelt. Kein Druck. Doch, Druck.'],
  zoegern: ['Der Stein ist jetzt gut abgehangen.', 'Ich bin 84. Wirf, bevor ich 85 bin.'],
  mut: ['Trau dich. Der Stein beißt nicht.'],
};
export const MIA = [(m, h) => `${m} Meter, ${h} Hopser. Steht im Heft.`, (m, h) => `${h}-mal gehüpft! ${m} Meter!`, (m) => `Gemessen: ${m}. Horst guckt schon komisch.`];
export const MIA_KAHN = ['Drüber oder warten?', 'Steil drüber! Oder warten, bis er weg ist!'], MIA_MARKE = [(m) => `${m} Meter! Mit neuer Schulter!`, (m) => `${m}! Opa Horst ist jetzt Weltmeister von hier!`, (m) => `${m} Meter. Jetzt wieder du!`];
/** Tipp nach einem missratenen Wurf: Ursache → Satz */
export const RAT = { bogen: 'Mehr Bogen! Zieh ein großes U, dann dreht er sich und bleibt oben.', ring: 'Im Ring noch mal tippen, genau wenn er sitzt. Das gibt den Drall.', schwung: 'Schneller hochschnippen, dann fliegt er weiter.', kraft: 'Länger halten, bis der Kraftbogen gelb wird.', steil: 'Flacher werfen, so um die 6 Grad.', hopp: 'Beim Aufsetzen „Hopp!“ rufen hält ihn oben.', kahn: 'Grün am Winkel heißt: geht über den Kahn.' };
export const KAPITAEN = { deck: ['EY! Das Deck ist frisch gestrichen!', 'Hier wird nicht gehüpft, hier wird gefahren!'], rumpf: ['Hallo?! Ich bin ein Schiff!', 'Wer klopft?'], haus: ['Die Scheibe zahlst du!'], drueber: ['Hast du … über MICH … Respekt.'] };
export const KRAUSE = { huch: ['Ich atme. Ich atme. Was war das?!'], brett: ['Ich war GERADE im Baum!'] };
export const ENDE = [
  (b) => `${b} m war dein bester. Horst hat dir trotzdem ein halbes Eierbrötchen angeboten. Die untere Hälfte.`,
  (b) => `${b} m war dein bester. Mia hat „ganz okay“ ins Heft geschrieben und einen Smiley gemalt. Einen kleinen.`,
  (b) => `${b} m war dein bester. Horst nickt. Das hat er zuletzt 1989 gemacht.`,
  (b) => `${b} m war dein bester. Horst überreicht dir feierlich seinen Klappstuhl. Zum Tragen.`,
];
