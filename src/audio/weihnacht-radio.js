// Fünfter Radiosender, nur in der Winter-Edition: „Radio Elbe, Advent". Spielt eine Liste (Stücke aus weihnacht-stuecke.js), dazwischen spricht die Moderatorin. Eingetragen in radio.js.
import { festtag } from '../core/edition.js';
const UHR = (h) => { const m = Math.floor(h % 1 * 60 / 5) * 5; return `${Math.floor(h)}:${String(m).padStart(2, '0')} Uhr`; };
const WETTER = { clear: 'klar und kalt. Mütze auf, auch wenn die Frisur protestiert', cloudy: 'Wolken. Da oben wird noch gebacken', fog: 'Nebel. Die Kirchtürme sind da, sie sagen nur nichts', snow: 'Schnee. Endlich hält sich mal einer an den Kalender' };
export const ADVENT = { id: 'advent', name: 'Radio Elbe, Advent', stück: ['radio_advent', 'advent_turm', 'advent_schwalbe', 'advent_chor_ros', 'advent_tag', 'advent_orgel2', 'advent_chor_himmel', 'advent_nacht', 'advent_turm2'], stimme: { seed: 905, female: true }, sprüche: [
  'Radio Elbe, Advent. Wir spielen, bis der Baum nadelt.',
  'Das nächste Lied ist von Martin. Dem Luther. Nicht dem Schwan.',
  '„Vom Himmel hoch“ hat Luther für die eigenen Kinder geschrieben, heißt es. Fünfhundert Jahre später können es alle, nur die zweite Strophe nicht.',
  'Verkehr: Auf dem Marktplatz fahren Pferde und ein Schwan im Kreis. Mit Rückstau ist nicht zu rechnen, mit Quengeln schon.',
  'Gesucht wird ein linker Handschuh, rot, zuletzt gesehen am Glühweinstand. Der rechte wartet zu Hause und macht sich Sorgen.',
  'Wer seinen Wunschzettel vermisst: Martin war am Schwanenteich. Er hat jetzt auch Wünsche.',
  'Service: Eine Tasse Glühwein wärmt zwei Hände. Zwei Tassen wärmen auch den Heimweg. Zu Fuß, bitte.',
  'Polizeihauptmeister Bolle kontrolliert heute die Kreppelchen. Bis jetzt alle in Ordnung. Er kontrolliert weiter.',
  'Käthe Bornemann lässt ausrichten: Wer noch kein Geschenk hat, sie hat Senf. Mit Schleife.',
  'Tipp für die Schwalbe: im Schnee sanft anfahren, sanft bremsen, und lachen, wenn beides nicht klappt.',
  () => ({ advent: 'Es ist Advent. Wer sagt, er habe schon alle Geschenke, lügt oder heißt Käthe.', vorabend: 'Morgen ist Heiligabend. Wer jetzt noch „ganz in Ruhe“ einkaufen will, hat den schönsten Humor der Stadt.', heiligabend: 'Heute ist Heiligabend. Wer jetzt noch einkaufen will, hat den schönsten Humor der Stadt. Und noch ein bisschen Zeit.', fest: 'Frohe Weihnachten, Wittenberg! Wer jetzt noch isst: weitermachen. Wer nicht mehr kann: auch weitermachen.', danach: 'Willkommen zwischen den Jahren. Welcher Wochentag ist, weiß hier im Studio auch keiner.' })[festtag()],
  'Der Winterdienst meldet: Er ist da. Der Winter auch. Sie reden miteinander.',
  (c) => `Es ist ${UHR(c.hour)}. Das Wetter: ${WETTER[c.weather] ?? WETTER.clear}.`,
] };
