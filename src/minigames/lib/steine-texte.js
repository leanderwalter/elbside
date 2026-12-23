// Sprüche fürs Steinhüpfen: Horst (Vereinsmeister 1961), Mia mit dem Maßband, Kapitän der Kartoffel, Frau Krause.
export const HORST = {
  start: ['Einundsechzig Meter, 1961. Barfuß. Aber mach du mal.', 'Früher haben wir das mit Backsteinen gemacht. Und die Elbe war breiter.', 'Alles Handgelenk. Der Rest vom Menschen ist Dekoration.'],
  stein: { schiefer: ['Schiefer. Die sichere Bank. Langweilig, aber gut.'], pizza: ['Der ist ja größer als mein erstes Auto.'], teller: ['Ist das Käthes guter Teller? Ich hab nichts gesehen.'], kiesel: ['Der macht, was er will. Wie mein Schwager.'], ziegel: ['Denkmalgeschützt. Wirf vorsichtig weg.'], klops: ['Das ist kein Stein, das ist ein Mittagessen.'] },
  super: ['Rückenwind. Eindeutig Rückenwind.', 'Kann man machen.', 'Nicht schlecht. Für den Anfang. Von irgendwem.', 'Ich hab was im Auge. Das ist nur der Fluss.'],
  gut: ['Ordentlich. Nicht großartig. Ordentlich.', 'Der hatte Manieren.', 'Da war schon Handgelenk dabei.'],
  mau: ['Der war müde.', 'Meine Enkelin wirft weiter. Die ist vier.', 'Er wollte wohl nach Hause.'],
  schlecht: ['Das war kein Wurf, das war ein Entsorgen.', 'Plumps. Poesie in einem Wort.', 'Die Elbe sagt danke.'],
  drall: ['Kein Drall! Zieh einen Bogen, sonst taucht er wie ein U-Boot.', 'Das Handgelenk, das Ding zwischen Arm und Stein!'],
  steil: ['Hüpfen, nicht senken!', 'Zu steil. Das ist eine Bombe, kein Kiesel.'],
  rekord: ['Mehr als einundsechzig? Das Maßband ist bestimmt eingelaufen.', 'Neuer Rekord. Ich gehe jetzt nach Hause und sage kein Wort.'],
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
  zoegern: ['Der Stein wird nicht besser, wenn du ihn anguckst.', 'Ich bin 84. Ich hab nicht ewig.'],
  mut: ['Trau dich. Der Stein beißt nicht.'],
};
export const MIA = [(m, h) => `${m} Meter, ${h} Hopser. Steht im Heft.`, (m, h) => `${h}-mal gehüpft! ${m} Meter!`, (m) => `Gemessen: ${m}. Horst guckt schon komisch.`];
export const KAPITAEN = { deck: ['EY! Das Deck ist frisch gestrichen!', 'Hier wird nicht gehüpft, hier wird gefahren!'], rumpf: ['Hallo?! Ich bin ein Schiff!', 'Wer klopft?'], haus: ['Die Scheibe zahlst du!'], drueber: ['Hast du … über MICH … Respekt.'] };
export const KRAUSE = { huch: ['Ich atme. Ich atme. Was war das?!'], brett: ['Ich war GERADE im Baum!'] };
export const ENDE = [
  (b) => `${b} m war dein bester. Horst hat dir trotzdem ein halbes Eierbrötchen angeboten. Die untere Hälfte.`,
  (b) => `${b} m war dein bester. Mia hat „ganz okay“ ins Heft geschrieben und einen Smiley gemalt. Einen kleinen.`,
  (b) => `${b} m war dein bester. Horst nickt. Das hat er zuletzt 1989 gemacht.`,
  (b) => `${b} m war dein bester. Horst überreicht dir feierlich seinen Klappstuhl. Zum Tragen.`,
];
