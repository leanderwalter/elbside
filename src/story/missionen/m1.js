// „Reife Leistung“: von der Schlosskirche zur Hundertwasserschule. Käthe, 78, macht heute Abitur, Bolle fährt hinterher, und nach der Hälfte dreht sich alles um.
// Ablauf, Text und Zahlen stehen verbindlich in docs/MISSION.md. Wer spricht, was B bis E können: Kopf von ../missionen.js.
import { Stopp } from '../story-szene.js';
import { LINIE } from './strecke-m1.js';
import { t } from '../../core/i18n.js';
const { abs, hypot, max, min, PI } = Math, still = () => {};

const ROLLEN = {
  kranz: { name: 'Kranz', outfit: 'polizei', female: true, seed: 77, age: 26, height: 1.7, ton: 1.24, tempo: 1.2 }, kalle: { name: 'Kalle', outfit: 'arbeiter', seed: 88, ton: .62, tempo: .7 },
  hausmeister: { name: 'Hausmeister', outfit: 'arbeiter', seed: 58, age: 61, ton: .8, tempo: .85 }, uhr: { name: 'Bolles Uhr', seed: 5, ton: 1.6, tempo: 1.4 },
  durchsage: { name: 'Durchsage', seed: 9, ton: 1.35, tempo: .9 }, gast: { name: 'Stadtgast', outfit: 'tourist', seed: 140 },
};
const HALTE = [
  { id: 'start', schritt: 'flucht', s: 0, bis: 760, weg: 830, name: 'Schlossplatz', uhr: 260 }, { id: 'kloster', schritt: 'versteck', s: 690, bis: 830, weg: 830, name: 'Klosterstraße', uhr: 500 },
  { id: 'wende', schritt: 'verdaechtig', s: 845, bis: 1990, weg: 2215, name: 'Mauerstraße', uhr: 540 }, { id: 'stern', schritt: 'staffel', s: 1806, bis: 2390, weg: 2215, name: 'Sternstraße', uhr: 665 },
  { id: 'linden', schritt: 'rechts', s: 2215, bis: LINIE.L, name: 'Lindenfeld', uhr: 710 }];
const ZIEL = { x: 957, z: -1059, r: 9 }, NEST = { x: 152, z: -246, r: 12 }, KREISEL = { x: 653.5, z: -1003.5 };
const START = { x: -383, z: -21, h: 1.35 }, FREMD = { x: -386, z: -24, h: 1.35 }; // Schwalbe, anderes Fahrzeug
const WORT = { hinterrad: 'Hinterrad', drift: 'Drift', hupe: 'Gehupt', blitz: 'Geblitzt', knapp: 'Knapp vorbei', rot: 'Rot gefahren', tempo: 'Zu schnell', sprung: 'Gesprungen', wiese: 'Quer übers Grün' };

// ------------------------------------------------------------------ Text (docs/MISSION.md, Abschnitt 4)
/** Zeile vom Rang r, dahinter die Antworten der Kette */
const Z = (rang, wer, text, o) => ({ rang, wer, text, ...o }), K1 = (z, ...kette) => ({ ...z, kette }), MEGA = { art: 'megafon' }, FUNK = { art: 'funk' };
const AUFTAKT = [
  ['tuer', 'kaethe', 'Klopf, klopf. Hallo? Ich bin die Prüfung!'], ['tuer', 'du', 'Käthe. Die Tür ist aus Bronze.'],
  ['einladung', 'kaethe', 'Abitur, mündlich. Thema: Reformation. Wo soll das denn sonst sein?'], ['einladung', 'du', 'Hundertwasserschule, steht da. Der Plattenbau mit den Bäumen in den Fenstern.'], ['einladung', 'kaethe', 'Plattenbau! Für Luther!'],
  ['gespraech', 'du', 'Warum machst du mit achtundsiebzig Abitur?'], ['gespraech', 'kaethe', 'Weil ich mit achtzehn keine Zeit hatte.'], ['gespraech', 'du', 'Und wann? Da ist dein Daumen drauf.'], ['gespraech', 'kaethe', 'Zehn nach neun. Jetzt ist es vier nach. Nu guck nicht, tritt!'],
  ['bolle', 'bolle', 'Frau Bornemann! Moment! Sie haben da was …'], ['bolle', 'uhr', 'Ihr Puls ist 118. Bitte setzen Sie sich hin.'], ['start', 'kaethe', 'Nicht umdrehen. Wenn der erst redet, ist Mittag.']];
const WENDE1 = [['still', 'kaethe', 'Dreh um.'], ['still', 'du', 'Was?'], ['kaethe', 'kaethe', 'Ich hab immer erzählt, 1966 ist Vatis Schwalbe nicht angesprungen. Am Prüfungstag.'], ['kaethe', 'du', 'Und?'],
  ['kaethe', 'kaethe', 'Die ist angesprungen. Erster Tritt. Ich bin bloß in die andere Richtung gefahren.'], ['kaethe', 'du', 'Wohin denn?'], ['kaethe', 'kaethe', 'Ostsee. Zwei Tage. Das Meer war da. Das Abitur nicht.']];
const WAHL1 = [['Zur Ostsee sind es dreihundert Kilometer. Zur Schule sind es zwei.', 'Rechnen kannst du. Dann muss ich das nicht auch noch.'], ['Gut, wir drehen um. Aber Jona sagst du es selbst. Der grillt seit sechs.', '… Fahr zur Schule.'], ['Hast du Angst?', 'Ich hatte sechzig Jahre Vorsprung. Jetzt holt sie auf.']];
const WENDE2 = [['zettel', 'kaethe', 'Ich hab ja meinen Spickzettel. Da steht alles drauf, was ich wissen muss.'], ['martin', 'kaethe', 'MARTIN!', { klaut: true }], ['martin', 'du', 'Jetzt weiß der Schwan mehr als du.'],
  ['telefon', 'jona', 'Die Wurst ist nur außen schwarz. Aber am Kühlschrank klebt: Ausweis nicht vergessen! Hast du den?', { art: 'telefon' }],
  ['tasche', 'kaethe', 'Klar hab ich den. Brille. Bonbons. Zange. Bratwurst …'], ['tasche', 'du', 'Du hast eine Bratwurst in der Handtasche?'], ['tasche', 'kaethe', 'Für Bolle. Man weiß ja nie.'], ['tasche', 'kaethe', 'Der ist weg. Ohne Ausweis keine Prüfung.'],
  ['groschen', 'du', 'Moment. „… weis! … weis!“ AUSWEIS! Er hat deinen Ausweis!'], ['groschen', 'kaethe', 'Dann muss der uns fangen! Fahr verdächtig!']];
const ANKUNFT = [['tuer', 'kaethe', 'Ich bin die Prüfung! Zehn nach! Hier, mein Ausweis!'], ['tuer', 'hausmeister', 'Die Prüfung? Um zehn nach zehn. Sie sind die Erste.'], ['alle', 'du', 'Zehn nach ZEHN?'], ['alle', 'bolle', 'Zehn … nach … zehn?'],
  ['kaethe', 'kaethe', 'Was denn? Hättest du dich sonst beeilt?'], ['kaethe', 'kaethe', 'Mit einer Stunde Zeit wär ich jetzt an der Ostsee.'], ['alle', 'uhr', 'Herzlichen Glückwunsch! Sie haben Ihr Tagesziel erreicht.']];
const WAHL2 = [['Dann fahr ich dich. Egal, in welche Richtung.', 'Das ist gemein. Jetzt muss ich ja rein.'], ['Dann gibt’s Bratwurst. Die hat jetzt Bolle.', 'Dann bleib ich drin.'], ['Du kommst nicht gleich wieder raus.', 'Sagt wer? … Na, dann.']];
const MAUER = [['reihe', 'bolle', 'Die Wurst ist gut. Sagt ihr das nicht.'], ['reihe', 'bolle', 'Vierunddreißig Dienstjahre, und heute werd ich verfolgt. Mensch, war das anstrengend!'], ['reihe', 'kranz', 'Chef, ich habe alle verfolgt. Wem gebe ich jetzt den Zettel?'], ['heraus', 'kaethe', 'Die wollten wissen, was so ein Zettel an einer Tür ausrichtet.', { heraus: true }], ['heraus', 'du', 'Und was hast du gesagt?'], ['heraus', 'kaethe', 'Nischt. Solange ihn keiner hinbringt.'],
  ['heraus', 'kaethe', 'Dreizehn Punkte. Zwei Abzug, ich hab der Prüferin den Kragen gerichtet.'], ['fenster', 'bolle', 'Ich hab immer gesagt, der Schwan guckt, als hätte er Abitur.'], ['fenster', 'kaethe', 'Hat er jetzt. Der hat mir die ganze Zeit den Spickzettel ans Fenster gehalten.'], ['fenster', 'du', 'Hast du abgeschrieben?'], ['fenster', 'kaethe', 'Guck drauf.', { faellt: true }]];
const ABFAHRT = [['sattel', 'du', 'Und jetzt?'], ['sattel', 'kaethe', 'Jetzt Ostsee.'], ['sattel', 'du', 'Das sind dreihundert Kilometer!'], ['weg', 'kaethe', 'Dann bis zur Elbe. Ist auch Wasser.']];

const T = {
  sitze: Z(2, 'bolle', 'Ich SITZE! Ich sitze doch jetzt im Auto!'),
  weiss: K1(Z(1, 'bolle', 'Frau Bornemann! Krrk … weis! Krrk … weis!', MEGA), Z(1, 'du', 'Was ruft er?'), Z(1, 'kaethe', 'Er ruft, er weiß was.'), Z(1, 'du', 'Und was weiß er?'), Z(1, 'kaethe', 'Keine Ahnung. Das wär das erste Mal.')),
  lernkarte: Z(2, 'kaethe', 'Da, meine Lernkarte! Die häng ich überall hin. Fahr mal dicht ran!'), lineal: Z(2, 'kaethe', 'Guck dir das an. Jona wendet meine Wurst mit dem Lineal!'), gast: Z(3, 'gast', 'Gibt es diese Rundfahrt auch in langsam?'),
  juedenstr: K1(Z(1, 'kranz', 'Polizeimeisterin Kranz! Die Jüdenstraße ist gesperrt! Das ist ein Hinweis!', MEGA), Z(1, 'du', 'Da vorn ist zu! Da ist nur noch die Ladenpassage!'), Z(1, 'kaethe', 'Die hat zwei Türen. Eine rein, eine raus. Was willst du denn noch?')),
  socken: K1(Z(1, 'durchsage', 'Der Halter {des} wird gebeten, nicht im Gebäude zu fahren. Socken sind heute im Angebot.', { art: 'durchsage' }), Z(2, 'kaethe', 'Fahr mal langsamer. Drei Paar für fünf Euro!'), Z(2, 'du', 'KÄTHE!'), Z(2, 'kaethe', 'Ich guck ja nur.')),
  spiegel: Z(2, 'kaethe', 'Spiegel einklappen! Und Bauch einziehen!'), halten: K1(Z(1, 'bolle', 'Frau … Borne … mann. Ihr … aus … aus …'), Z(1, 'kaethe', 'Was ist aus? Jetzt, fahr! Solange er atmet!')),
  gasse: Z(1, 'bolle', 'Ich kenn hier jede Gasse, Frau Bornemann!', { ...MEGA, sofort: true }), verloren: Z(1, 'bolle', 'Zentrale, ich hab sie verloren. Die sind einkaufen.', FUNK), dienstwagen: Z(1, 'bolle', 'Mit dem Dienstwagen fahr ich nicht einkaufen. Das muss ich alles aufschreiben.', FUNK),
  baeume: Z(1, 'kaethe', 'Da, unter die Bäume! Motor aus, Licht aus. Und nicht atmen, das hört der.'), leise: Z(1, 'kaethe', 'Leise! Du atmest nach Zweitakt!', { sofort: true }), leise2: Z(1, 'kaethe', 'Noch mal? Das hört der bis Dessau!', { sofort: true }), daneben: Z(1, 'kaethe', 'Noch ein Stück. Der sieht ja deinen Auspuff.', { sofort: true }), licht: Z(1, 'kaethe', 'Brav.', { sofort: true }), puls71: Z(2, 'uhr', 'Ihr Puls ist 71. Gut gemacht.'), essen: Z(1, 'bolle', 'Weg sind sie. Ich ess jetzt was.', FUNK),
  groesse: K1(Z(2, 'kranz', 'Chef, bei den Socken sind sie nicht. Ich hab jetzt aber welche.', FUNK), Z(2, 'bolle', 'Welche Größe?', FUNK)), arm: K1(Z(2, 'kaethe', 'Näher! Mein Arm war früher länger.'), Z(2, 'du', 'Arme schrumpfen nicht.'), Z(2, 'kaethe', 'Dann ist die Straße breiter geworden.')),
  dreissig: Z(1, 'kaethe', 'Dreißig Jahre steht der immer da, wo man ihn nicht braucht.'),
  hupt: K1(Z(1, 'kranz', 'Chef, hier {hupt}. Vorsätzlich.', FUNK), Z(1, 'bolle', 'Kollegin Kranz, ich habe eine Gabel in der Hand. Das ist eine Dienstpause.', FUNK), Z(1, 'kaethe', 'Mach was Verbotenes!')),
  rot: K1(Z(2, 'du', 'Ich bin gerade bei Rot gefahren!'), Z(2, 'kaethe', 'Das macht hier jeder! Mach was Besonderes!')), hinterrad: Z(3, 'kaethe', 'So bin ich zur Ostsee. Die ersten hundert Meter.'), drift: Z(3, 'kaethe', 'Schön quer! Das liest sich gut im Protokoll!'),
  tempo: Z(3, 'kaethe', 'Nu ruf doch einer die Polizei!'), knapp: Z(3, 'kaethe', 'Den hätt ich am Ohr ziehen können!'), blitzer: Z(1, 'kaethe', 'Da vorn, ein Blitzer! Gib Gas! Und lächeln!'), blitz: Z(1, 'kaethe', 'Das wird mein Passbild! Fehlt nur noch der Ausweis.'), brav: Z(2, 'kaethe', 'Zu langsam! Nicht mal der Blitzer will uns haben!'), hupe3: Z(3, 'kaethe', 'Hör auf zu hupen. Das ist hier ein Gruß.'),
  gabel: Z(1, 'bolle', 'Wie, verdächtig? … Wie sehr verdächtig? … Ich leg jetzt die Gabel weg.', FUNK), kommt: Z(1, 'bolle', 'Ich komme! … Moment. Erst anschnallen. … Jetzt komm ich!', { ...FUNK, sofort: true }), da: Z(1, 'kaethe', 'Da ist er! Dass ich mich mal so über Blaulicht freue!'),
  ausweis: K1(Z(1, 'bolle', 'Ihr AUSWEIS! Das Megafon hat einen Wackelkontakt!'), Z(1, 'du', 'Soll ich anhalten?'), Z(1, 'kaethe', 'Bloß nicht! Der braucht zum Aussteigen zwei Minuten!'), Z(1, 'kaethe', 'Arm raus, Bolle! Du warst doch mal Staffelläufer!'), Z(1, 'bolle', 'Das war 1979! Und ich hab den Stab fallen lassen!')),
  plausch: K1(Z(2, 'du', 'Was weißt du eigentlich über Luther?'), Z(2, 'kaethe', 'Der konnte auch nicht den Mund halten.'), Z(2, 'du', 'Das reicht nie für eine Prüfung.'), Z(2, 'kaethe', 'Ihm hat’s für fünfhundert Jahre gereicht.')), // nur wer Bolle früh angelockt hat, hat hier noch Zeit
  mett: K1(Z(1, 'kaethe', 'Das ist ein Mettbrötchen!'), Z(1, 'bolle', 'Falsche Hand!')), langsam: Z(3, 'bolle', 'Nicht so schnell! Der Wagen ist älter als die Kollegin!'),
  gepackt: Z(1, 'kaethe', 'Hab ihn! Und das ist für dich. Vorsicht, warm.'), geworfen: K1(Z(1, 'bolle', 'Ich werf jetzt! Nicht gucken!'), Z(1, 'kaethe', 'Hab ihn! Mit der Handtasche! Und da hast du deine Wurst!')),
  puls181: K1(Z(1, 'uhr', 'Ihr Puls ist 181. Der Rettungsdienst wurde verständigt.'), Z(1, 'bolle', 'Warum fährt der Krankenwagen denn hinter MIR her?', { reihe: true, bis: 2200 }), Z(2, 'kranz', 'Chef, Sie fahren neben den Flüchtigen her! Das steht so nicht in der Vorschrift! Ich verfolge jetzt alle!', { ...FUNK, bis: 2140 })), // vor dem Kreisel ist Ruhe
  links: K1(Z(1, 'kaethe', 'Links geht’s zur Ostsee.'), Z(1, 'du', 'Und rechts?')), rechts: Z(1, 'kaethe', '… Rechts, Kind. Fahr rechts.'), falsch: Z(1, 'kaethe', 'Das ist links. Ich sag nichts. Ich war da schon mal.'), umdrehen: Z(1, 'kaethe', 'Diesmal dreh ich um.'),
  sperre: K1(Z(1, 'kranz', 'Halt! Gesperrt!'), Z(1, 'bolle', 'Allgemeine Verkehrskontrolle! Einmal zurücksetzen!'), Z(2, 'kranz', 'Chef, das ist ein POLIZEIAUTO!', { bis: 2412 }), Z(2, 'bolle', 'Eben. Da guck ich doppelt hin.', { bis: 2426 })), // Schlagabtausch zwischen Kreisel und Rampe: wer schnell fährt, hört nur die ersten beiden, damit Kalle vor der Rampe zu lesen ist
  kalle: K1(Z(1, 'kalle', 'Straße ist weg. Drüber.'), Z(1, 'kaethe', 'GAS!')), luft: Z(1, 'kaethe', 'Jetzt weiß ich, was der Schwan hat!', { sofort: true }), gelandet: Z(2, 'kaethe', 'Nichts passiert! Die Frisur war vorher schon so.', { bis: 2600 }), aussen: Z(2, 'kaethe', 'Außen rum. Sehr vernünftig. Sag das keinem.'),
  frisur: K1(Z(2, 'kaethe', 'Wie seh ich aus?'), Z(2, 'du', 'Wie frisch geföhnt. Von der Bundesstraße.')), mut: Z(1, 'kaethe', 'Dann eben nicht. Fahr mich nach Hause.', { sofort: true }), spaet: Z(1, 'kaethe', 'Du … vielleicht soll es nicht sein.'), zu: Z(1, 'kaethe', 'Der macht zu! HALT! Ich komm ja schon!'),
};
/** Kranz am Funk zu jedem Kniff: Jede Untat steht sofort im Protokoll */
const PROTOKOLL = { hinterrad: 'Chef, die fahren jetzt auf einem Rad. Das andere ist aber noch dran.', drift: 'Chef, die fahren quer. Darf ich das als Parken aufschreiben?', rot: 'Chef, das war Rot. Dunkelrot. Fast Bordeaux.', tempo: 'Chef, die sind schneller als mein Stift.', knapp: 'Chef, haarscharf vorbei. Ich hab kurz die Augen zugemacht. Dienstlich.', sprung: 'Chef, die waren eben in der Luft. Sind wir da zuständig oder der Flughafen?', wiese: 'Chef, die fahren über die Wiese. Betreten verboten, steht da. Vom Befahren steht da nichts.', blitz: 'Chef, der Blitzer hat sie. Sie haben gewinkt.' };
for (const [k, x] of Object.entries(PROTOKOLL)) { const a = T[k], z = Z(a?.rang ?? 3, 'kranz', x, FUNK); T[k] = a ? { ...a, kette: [...a.kette ?? [], z] } : z; }
const KARTE = { 1: Z(2, 'kaethe', 'Fünfzehnhundertsiebzehn. Zettel an die Tür. An einem Sonnabend, da hat doch keiner Zeit zum Lesen.'), 2: Z(2, 'kaethe', 'Einundzwanzig, Worms. Er sollte sagen, es war nicht so gemeint. War es aber.'), 3: Z(2, 'kaethe', 'Zweiundzwanzig. In elf Wochen das Neue Testament übersetzt! Ich schaff im Urlaub kein Kreuzworträtsel.'), 4: Z(2, 'kaethe', 'Fünfundzwanzig. Er heiratet eine Käthe. Kluger Mann.'), 5: Z(1, 'kaethe', 'Vierunddreißig, ganze Bibel fertig! Er hat zwölf Jahre gebraucht! ICH SECHZIG!', { sofort: true }) };
const RUF = { person: 'Entschuldigung! Wir haben Prüfung!', auto: 'Der stand da schon. Hoffentlich.', wand: 'Die Frisur!', sturz: 'Ich lieg gut. Und du?', wasser: 'Abitur, nicht Seepferdchen!', fuss: 'Ich steig hier nicht ab. Ich hab Hüfte.', steht: 'Schön hier. Weiter!', fern: 'Eine schöne Straße. Leider die falsche.' };

/** {des}, {hupt}: womit die beiden gerade unterwegs sind */
const womit = (text, v) => { const [des, hupt] = !v || /schwalbe/.test(v.type) ? ['der Schwalbe', 'hupt eine Schwalbe'] : /trabant/.test(v.type) ? ['des Trabants', 'hupt ein Trabant'] : v.kind === 'bike' ? ['des Fahrrads', 'klingelt ein Fahrrad'] : v.type === 'moped' ? ['des Mopeds', 'hupt ein Moped'] : v.kind === 'moto' ? ['des Motorrads', 'hupt ein Motorrad'] : ['des Autos', 'hupt ein Auto']; return text.replace('{des}', des).replace('{hupt}', hupt); };
/** Note 1 bis 5: g = Obergrenzen für 1, 2, 3, 4 */
const note = (w, g) => { const i = g.findIndex((x) => w <= x); return i < 0 ? 5 : i + 1; };

export default {
  id: 'schlosskirche-schule', titel: { de: 'Reife Leistung' }, unter: { de: 'Käthe, 78, hat heute einen Termin.' }, kurz: { de: 'Bring Käthe von der Schlosskirche zur Hundertwasserschule. Bolle hat etwas dagegen. Oder dafür.' },
  marke: { x: -379, z: -19.5 }, start: { x: -374.6, z: -16.4, heading: .5, hour: 9.07, weather: 'clear' }, linie: LINIE, weg: [[424, 'Markt'], [526, 'Ladenpassage', 510] /* die Marke steht an der Tür */, [680, 'Klosterstraße'], [1121, 'Lutherstraße'], [1428, 'Geschwister-Scholl-Straße'], [1799, 'Sternstraße'], [2205, 'Geradeaus']], breit: [[1790, 2360, 6.4], [2400, 2664, 5]], eng: [[484, 540]], weit: [[492, 516, .75], [690, 712, .6]], rollen: ROLLEN, halte: HALTE, schritte: ['auftakt', 'flucht', 'versteck', 'verdaechtig', 'staffel', 'rechts', 'schule'],

  async run(s, W) {
    const { fahrt, uhr, wagen, zaehler, runde, fahndung: F, kulisse: K, kino: C, anzeige: M } = W, { ctx } = s, { bus, player, audio } = ctx, { gehoert } = runde;
    const D = { karten: new Set(), versteck: false, griffe: 0, rampe: false, links: false }, ton = (n, o) => audio.play(n, o); const unterwegs = (ja) => { faehrt = W.unterwegs = ja; }; let hitze = null, bogen = null, faehrt = false, stumm = false, gezeigt = false, stand = 0, halt = HALTE[0], scheitert = false, geguckt = -9;

    // --- Sprechen: Rang 2 und 3 gibt es je Anlauf nur einmal ---
    const merk = (z) => ({ ...z, tun: (x) => { gehoert.add(z.text); z.tun?.(x); } }), neu = (z) => (z.rang ?? 2) === 1 || !gehoert.has(z.text);
    const S7 = this.schritte, nr = () => S7.indexOf(s.schritt); // was im Fahren liegen blieb, gilt noch im nächsten Abschnitt, aber nie im Film und nie in der Schule
    const sag = (z) => { if (!neu(z)) return Promise.resolve(false); const i = nr(), passt = (q) => ({ ...merk(q), text: womit(q.text, fahrt.v), gilt: () => { const k = nr(); return !C.film && (k === i || k === i + 1 && k < 6) && (!q.gilt || q.gilt()) && !(fahrt.s > q.bis); }, ...q.reihe && { tun: () => { gehoert.add(q.text); if (fahrt.s < 2190) C.blick('polonaise', { sek: 2 }).catch(still); } } }), q = passt(z); if (z.kette) q.kette = z.kette.filter(neu).map(passt); return M.sag(q); };
    /** Zeile bei s; wer daran vorbeigesprungen ist, hört sie nicht mehr */
    const bei = (m, z, o) => fahrt.bei(m, () => { if (fahrt.s - m < 45) sag(o ? { ...z, ...o } : z).catch(still); });
    const ruhig = (sek = 14) => s.until(() => !M.redet, { timeout: sek }), warte = (ms) => s.wait(ms / 1000), auftrag = (x, neben) => M.auftrag(x, neben ? { neben } : undefined);
    const film = async (name, zeilen, tun = {}, mehr = []) => { auftrag(null); M.puls(null); const p = C.zeige(name, { zeilen: [...mehr, ...zeilen].map(([b, wer, text, o = {}]) => { const { art, ...rest } = o, w = Object.keys(rest).find((k) => tun[k]); return { bei: b, wer, text, art, rang: 1, tun: w && tun[w] }; }), sag: (z) => M.sag(z), wer: Object.fromEntries(s.figuren), ding: Object.fromEntries(['einladung', 'ausweis', 'spickzettel', 'handtasche', 'bratwurst', 'megafon'].map((n) => [n, K.ding(n)])) }); if (s.dunkel) { p.catch(still); if (!s.auto) await s.until(() => ctx.cam.fn || !C.film, { timeout: .8 }); await s.fade(false, 300); } return p; }; // erst steht das erste Bild, dann geht der Vorhang auf
    const stell = (id, p, o = {}) => { const q = typeof p === 'string' ? K.punkt(p) : p; return s.npc(id, { ...ROLLEN[id], x: q.x, z: q.z, heading: q.h, genau: true, ...o }); }, kaethe = () => s.figuren.get('kaethe') ?? stell('kaethe', 'kaethe');
    const rufe_ = (art) => sag(Z(2, 'kaethe', RUF[art])).catch(still); W.ruf = (art) => { if (!RUF[art] || stumm || W.alleine) return; if (art === 'fuss') s.wait(.7).then(() => { if (!player.vehicle && faehrt && !stumm && !W.alleine) rufe_(art); }).catch(still); else rufe_(art); };

    // --- läuft immer mit ---
    const rueck = platzImBild(ctx); s.tick((dt) => rueck(faehrt && !C.film ? fahrt.v : null, dt)); s.merke(() => rueck(null, 1));
    s.tick((dt) => {
      const frei = !player.locked && !C.film, aus = F.art === 'aus'; M.uhr(uhr.frei || C.film || s.schritt === 'schule' ? null : uhr.jetzt); M.puls(aus || C.film ? null : F); M.griff(F.griffStand); audio.heat?.(hitze ?? (F.puls - 62) / 118);
      const v = fahrt.v; stand = faehrt && frei && v && abs(v.speed ?? 0) < .6 && !W.stopp ? stand + dt : 0; if (stand > 8) { stand = -20; W.ruf('steht'); } if (faehrt && fahrt.fern > 6 && !D.links) W.ruf('fern');
      if (uhr.jetzt >= 780 && !uhr.frei && faehrt && !scheitert && frei && !F.griffStand && fahrt.s < 2335) /* wer schon rechts abgebogen ist, kommt auch an */ { scheitert = true; scheitern().catch((e) => { if (!(e instanceof Stopp)) console.error('[mission] scheitern', e); }); }
    });
    for (const [ev, fn] of [
      ['mission:karte', ({ nr }) => { D.karten.add(nr); M.karten(K.karten); ton('pickup', { vol: .7 }); if (nr === 5) D.fuenf = true; if (KARTE[nr]) sag({ geduld: 10, ...KARTE[nr] }).catch(still); }],
      ['mission:stueck', ({ art, punkte }) => { M.stueck(WORT[art] ?? art, punkte); if (s.schritt !== 'verdaechtig') return; const p = s.pos; if (ctx.time.now - geguckt > 3) { geguckt = ctx.time.now; ctx.peds?.staunen?.(p.x, p.z, 24); K.jubel(.5); ton('cheer', { vol: .22 }); } if (T[art] && art !== 'hupe' && art !== 'blitz' && !(art === 'rot' && M.redet)) sag(T[art]).catch(still); }], // die Stadt guckt, Käthe freut sich, Kranz schreibt mit
      ['mission:stufe', ({ stufe, vorher }) => { if (stufe > vorher && s.schritt === 'flucht' && stufe >= 3) ctx.cam.shake?.(.08); }]]) s.merke(bus.on(ev, fn));
    uhr.bei(570, () => sag(Z(2, 'kaethe', 'Eine halbe Minute!')).catch(still)); uhr.bei(600, () => { ton('schoolbell', { vol: .22 }); sag(Z(2, 'kaethe', 'Zehn nach. Fahr einfach weiter. Mir sind schon ganz andere Türen wieder aufgegangen.')).catch(still); }); uhr.bei(735, () => { if (fahrt.s < 2300) sag(T.spaet).catch(still); });

    /** 9:13 Uhr: Käthe verlässt der Mut. Einziges Scheitern der Mission */
    const scheitern = async () => {
      uhr.an(false); unterwegs(false); M.leer(); auftrag(null); await sag(T.mut); if (!scheitert || s.schritt === 'schule') return; runde.mal++; const w = await M.nochmal({ grund: '9:13 Uhr. Zu spät, Käthe hat der Mut verlassen.', halt: halt.name, mal: runde.mal, ohneUhr: runde.mal >= 2 });
      if (w === 'stadt') return W.ende(); if (w === 'vorn') return W.vonVorn('start'); if (w === 'ohneUhr') uhr.frei = runde.frei = true; s.fail().catch(still);
    };
    /** Wer aus einem Film heraus losrollt, hat die ersten Meter für sich: kein Taxi, das ihm im selben Augenblick entgegenkommt */
    const leer = (m, sek) => { const T = ctx.traffic, L = []; for (let i = 0; i < 4; i++) { const q = LINIE.an(m + i * 38); L.push(T?.sperre?.({ x: q.x, z: q.z, r: 30, sofort: true })); } const auf = s.merke(() => { for (const f of L) f?.(); }); if (sek) s.wait(sek).then(auf).catch(still); };
    /** Beginn eines Fahrabschnitts: Fortschritt, Uhr, Sitzordnung. Wiederholung, Einstieg am Halt und nach dem Wendepunkt: man rollt schon */
    const los = async (id, versuch, rollen = false) => {
      const h = halt = HALTE.find((x) => x.id === id), erst = W.halt?.id === id; W.halt = null; scheitert = false; runde.begonnen.add(s.schritt); hitze = bogen = null; stumm = true; if (versuch) M.leer(); W.stopp = null; M.schweig(false); M.griff(null); C.aus(); kaethe(); s.kurz = false;
      if (erst) uhr.jetzt = h.uhr; else if (versuch) uhr.jetzt = min(uhr.jetzt, h.uhr); if (erst && W.start) wagen.nimm(W.start);
      if (erst || versuch || rollen) { leer(h.s, 7); await wagen.rolle({ ...LINIE.an(h.s) }, { blende: !versuch && !erst, tempo: id === 'start' ? 5 : 8 }); if (s.dunkel) await s.fade(false, 300); } else if (s.weit(LINIE.an(h.s)) > 60) await wagen.rolle({ ...LINIE.an(h.s) }, { blende: true }); /* der Abschnitt davor wurde übersprungen */ else if (fahrt.v) wagen.kaethe(fahrt.v);
      fahrt.von(h.s, h.bis); W.weg.bis = h.weg ?? null; player.unlock('mission'); uhr.an(true); unterwegs(true); stumm = false; M.karten(K.karten); if (!erst && !versuch && id !== 'start') M.halt(h.name); bus.emit('mission:halt', { id: W.m.id, halt: id, s: h.s });
    };
    const platzDa = (x, z, r) => { const auf = ctx.peds?.sperre?.({ x, z, r }); if (auf) s.merke(auf); }; // Passanten laufen nicht durch den Film
    const fertig = (id) => runde.gefahren.add(id), geblaettert = (g) => { if (g === 'geblaettert' || g?.geblaettert) runde.geblaettert = true; return g; }; // was nicht wirklich gefahren wurde, steht im Zeugnis
    const auto = () => fahrt.art === 'auto', seite = () => auto() ? 1 : -1, marke = (id, p, label, icon = 'ziel') => s.marker(id, p && { x: p.x, z: p.z, label, icon });
    K.kartenNeu([]); ctx.sky.setHour?.(9.07); ctx.sky.setWeather?.('clear'); s.merke(() => audio.heat?.(.7));

    // ================================================================ 1 Auftakt an der Thesentür
    await s.step('auftakt', async () => {
      const S = this.start, fremd = W.start && wagen.sitz(W.start); uhr.an(false); uhr.jetzt = 260; if (player.vehicle) player.exit(true); await ctx.world.loadAround?.(S.x, S.z, 700); s.check(); K.akt('start'); platzDa(-375.4, -9, 7);
      if (W.start && fremd?.art) wagen.nimm(W.start); const v = wagen.hol(/schwalbe|moped/.test(wagen.v?.type ?? 'schwalbe') ? START : FREMD); if (fremd?.rad) uhr.jetzt = 200; v.motorAn = false;
      const du = K.punkt('du'); player.teleport(du.x, du.z, du.h ?? S.heading); player.vel?.set?.(0, 0, 0); const k = stell('kaethe', 'kaethe', { anim: 'idle' }); k.hold(K.ding('handtasche'), 'left'); stell('bolle', 'bolle'); audio.music('aus');
      const aufsitzen = () => { k.hold(null, 'left'); K.ding('handtasche').removeFromParent(); wagen.auf(v, false); };
      const zeilen = AUFTAKT.map((z) => z[0] === 'start' ? [...z, { auf: true }] : z); if (fremd?.zeile) zeilen.push(['start', 'kaethe', fremd.zeile]); const titel = () => { if (gezeigt) return; gezeigt = true; M.titel({ titel: this.titel, unter: this.unter }).catch(still); }, ab = s.merke(bus.on('schwalbe:start', () => { if (player.vehicle === v) titel(); }));
      await film('auftakt', zeilen, { auf: aufsitzen }); ab(); titel(); if (player.vehicle !== v) aufsitzen();
    });

    // ================================================================ 2 Flucht durch die Altstadt
    await s.step('flucht', async (_, { versuch }) => {
      if (!versuch && !W.halt && (!player.vehicle || abs(player.vehicle.speed ?? 0) < 1)) { const q = LINIE.an(0), v = wagen.hol({ ...q }); wagen.auf(v, false); if (ctx.cam) { ctx.cam.yaw = q.h; ctx.cam.snap?.(true); } v.starten?.(); } // sonst rollt sie nach dem Film schon
      await los('start', versuch); K.akt('altstadt'); audio.music('race'); F.starte('abhaengen', { puls: 95, min: 95, max: 139, zuVon: 456, zuBis: 700 }); auftrag('Bring Käthe zur Hundertwasserschule.'); if (runde.mal || ctx.missionen?.stand?.[this.id]?.mal) tasten(s, [['fwd', 'Gas'], ['sprint', 'Ducken, schneller']]); else { tasten(s, [['fwd', 'Gas'], ['left', 'Lenken', 'right'], ['back', 'Bremsen, rückwärts']], 11); s.wait(11.2).then(() => { if (s.schritt === 'flucht') tasten(s, [['sprint', 'Ducken, schneller']], 5); }).catch(still); }
      fahrt.bei(6, () => F.zufuss(true)); fahrt.bei(60, () => F.zufuss(false)); fahrt.bei(110, () => { auftrag('Häng Bolle ab.'); F.grenzen(122, 159); s.until(() => fahrt.s > 285 || F.sieht && F.abstand < 26 && C.platz(1.7)).then(() => fahrt.s <= 285 && C.blick('zurueck', { sek: 1.7, ziel: F.wagen('bolle') })).catch(still); }); // das Blaulicht ist an, sobald er hinter ihnen klebt, und der Blick zurück wartet auf ein gerades Stück
      fahrt.bei(268, () => F.schiesst('bolle', { von: 300, bis: 350 }).then((ja) => { if (ja) sag(T.gasse).catch(still); }).catch(still)); // am Markt schneidet er ihnen den Weg ab
      platzDa(31.9, -73, 5); fahrt.bei(480, () => K.akt('passage')); fahrt.bei(505, () => F.grenzen(62, 159)); fahrt.bei(524, () => C.blick('passage', { sek: 1.6 }).catch(still));
      fahrt.bei(190, () => { stell('jona', 'jona', { anim: 'stir' }); F.stelle('kranz', { x: 41, z: -69, h: 0, licht: true }); stell('kranz', { x: 37.2, z: -70.6, h: PI / 2 }, { anim: 'point' }); }); fahrt.bei(640, () => { s.weg('jona'); s.weg('kranz'); });
      bei(45, T.sitze); bei(80, T.weiss); bei(236, T.lernkarte, { gilt: () => fahrt.s < 270 }); bei(370, T.lineal); bei(430, T.juedenstr); if (auto()) bei(505, T.spiegel); fahrt.bei(536, () => ton('ding', { vol: .6 })); bei(540, T.socken);
      s.tick((dt) => einfaedeln(ctx, fahrt, dt)); let steht = 0, einmal = false, gast = -9; s.tick((dt) => { const v = fahrt.v, sp = abs(v?.speed ?? 0); if (!einmal && !player.locked && fahrt.s < 450 && fahrt.s > 25) { steht = sp < 1 && F.abstand < 14 ? steht + dt : 0; if (steht > 2.5) { einmal = true; sag(T.halten).catch(still); } } if (fahrt.s > 330 && fahrt.s < 424 && sp > 7 && !gehoert.has(T.gast.text) && ctx.time.now - gast > 3 && nah(ctx, s, 2.6)) { gast = ctx.time.now; sag(T.gast).catch(still); } });
      await fahrt.bis(690); fertig('flucht');
    });

    // ================================================================ 3 Versteck und Wendepunkt
    await s.step('versteck', async (_, { versuch }) => {
      const frisch = versuch || W.halt || fahrt.gesprungen; await los('kloster', versuch); if (frisch) F.starte('abhaengen', { puls: 100, min: 62, max: 159 }); K.akt('versteck'); platzDa(NEST.x, NEST.z, 13); let gebremst = false; audio.music('tense'); hitze = .3; auftrag('Unter die Bäume.', 'Anhalten und keinen Mucks.'); s.weg('bolle');
      bei(690, auto() ? T.dienstwagen : T.verloren); bei(745, T.baeume); bei(784, T.groesse, { bis: 822, gilt: () => abs(fahrt.v?.speed ?? 0) > 1.2 }); marke('ziel', NEST, 'Unter die Bäume'); const ring = kreis(s, NEST); W.stopp = NEST;
      let ruhe = 0, war = false, ruhig71 = false; const auf = [s.merke(bus.on('mission:daneben', () => { ruhe = 0; sag(T.daneben).catch(still); })), s.merke(bus.on('mission:licht', () => sag(T.licht).catch(still))), s.tick(() => { if (!gebremst && !player.locked && s.weit(NEST) < 25 && abs(fahrt.v?.speed ?? 0) > 1) { gebremst = true; tasten(s, [['back', 'Anhalten']], 5); } }), s.merke(bus.on('mission:verraten', ({ mal }) => { ruhe = 0; sag(mal > 1 ? T.leise2 : T.leise).catch(still); })), s.tick((dt) => { const v = fahrt.v; if (s.weit(NEST) < NEST.r && v && abs(v.speed) < .6) { if (ruhe === 0 && v.motorAn && !(v.controls.throttle > .1)) { v.motorAn = false; ton('clank', { vol: .2, pos: v.pos }); } ruhe += dt; if (ruhe > .8 && !war) { war = true; auftrag('Still sein.'); C.blick('lauer', { sek: 4.6, ziel: { x: 131.5, z: -267 } }).catch(still); } if (ruhe > 2 && F.puls < 71.6 && !ruhig71) { ruhig71 = true; sag({ ...T.puls71, gilt: () => ruhe > 0 && F.puls < 72 }).catch(still); } } else ruhe = 0; })];
      const r = geblaettert(await F.versteckt({ ...NEST, sek: 6, gilt: () => !W.alleine })); for (const f of auf) f(); ring(); marke('ziel', null); W.stopp = null; D.versteck = !r?.entdeckt; fertig('versteck'); F.setze(71); uhr.an(false); unterwegs(false); player.lock('mission'); if (fahrt.v?.controls) Object.assign(fahrt.v.controls, { throttle: 0, brake: 1, steer: 0 }); hitze = .15;
      await sag(T.essen); F.halt(); auftrag(null);
      if (!player.vehicle && wagen.v) wagen.auf(wagen.v, false); if (fahrt.v) { wagen.nimm(fahrt.v); wagen.hol({ x: NEST.x, z: NEST.z, h: -2.36 }); wagen.kaethe(); wagen.v.motorAn = false; await s.wait(.05); } // zwei Bilder später sitzen beide auch sichtbar dort: Der Film misst seine erste Einstellung an ihnen aus
      leer(845); await film('wende1', WENDE1); await s.until(() => !ctx.input.down('enter') && !ctx.input.down('jump'), { timeout: 1 }); C.senk(.08); const n = await M.wahl(WAHL1.map((w) => w[0]), { wer: 'kaethe' }), k = kaethe(); C.senk(0);
      await film('wende2', WENDE2, { klaut: () => K.martin('klaut') }, [['kaethe', 'kaethe', (WAHL1[n] ?? WAHL1[0])[1]]]); k.hold(null, 'right');
    });

    // ================================================================ 4 Fahr verdächtig
    await s.step('verdaechtig', async (_, { versuch }) => {
      await los('wende', versuch, true); K.akt('verdacht'); audio.music('festival'); F.starte('anlocken', { puls: 71, ziel: 150, sek: 35 }); auftrag('Fahr verdächtig.', auto() ? 'Hupen, Querstellen, rote Ampel, Blitzer.' : 'Hupen, Querstellen, Hinterrad, rote Ampel, Blitzer.'); const zeigt = tasten(s, [['horn', 'Hupe'], ...auto() ? [] : [['yawL', 'Hinterrad']], ['handbrake', 'Querstellen']], 60), html = document.documentElement.classList, kniff = s.merke(() => { zeigt?.(); html.remove('ma-kniff'); }); html.add('ma-kniff'); s.until(() => s.schritt !== 'verdaechtig').then(kniff, still); s.merke(bus.on('mission:stueck', ({ art }) => { if (art === 'drift' || art === 'hinterrad') kniff(); })); // die Tasten stehen da, bis der erste Kniff mit Taste sitzt
      const box = nische(ctx, 930, 975); if (box) { F.stelle('kranz', { ...box.wagen, licht: false }); stell('kranz', box.sie, { anim: 'idle' }).setVisible(true); fahrt.bei(1090, () => s.weg('kranz')); } // Kranz steht am Straßenrand und meldet, was sie sieht
      let gekommen = false, hupen = 0, funk = false, gabel = false, da = false, ruft = false;
      const gehupt = () => { if (!funk) { funk = true; sag(T.hupt).catch(still); } }; s.merke(bus.on('vehicle:horn', ({ v }) => { if (v !== fahrt.v || s.schritt !== 'verdaechtig' || da) return; if (++hupen === 3) sag(T.hupe3).catch(still); gehupt(); })); bei(850, T.dreissig); fahrt.bei(1060, () => marke('blitzer', K.blitzOrt, 'Blitzer', 'blitz')); bei(1090, T.blitzer, { gilt: () => fahrt.s < 1192 }); s.merke(bus.on('mission:blitz', ({ zuSchnell }) => { marke('blitzer', null); if (!da) sag(zuSchnell ? { ...T.blitz, sofort: true, gilt: () => !da } : T.brav).catch(still); /* sofort: Zwölf Sekunden später weiß keiner mehr, welches Foto sie meint */ })); fahrt.bei(box ? box.s - 26 : 930, () => { if (fahrt.s < 1200) { s.figuren.get('kranz')?.play?.('point'); gehupt(); } });
      const kommt = () => { if (da || s.schritt !== 'verdaechtig') return; da = true; kniff(); if (F.puls < 150) F.setze(150); F.starte('kolonne', {}); hitze = .6; auftrag('Lass Bolle herankommen.');
        const jubel = () => { if (gekommen) return; gekommen = true; audio.music('race'); hitze = .9; ton('cheer', { vol: .25 }); sag({ ...T.da, sofort: true }).catch(still); };
        sag(T.kommt).catch(still); ton('siren', { vol: .3, rate: .94, dur: 1.2 }); const v = max(6, abs(fahrt.v?.speed ?? 0));
        F.schiesst('bolle', { von: fahrt.s + max(26, v * 2.4), bis: fahrt.s + max(60, v * 5), hinten: 26 }).then(async (ja) => { if (!ja) { await s.until(() => F.wagen('bolle') && F.abstand < 38 && (W.spiegel?.stat.an || F.sieht), { timeout: 5 }); C.blick('zurueck', { sek: 1.6, warte: 3, ziel: F.wagen('bolle') }).catch(still); } await s.until(() => M.redet !== 'bolle', { timeout: 1.6 }); jubel(); }).catch(still); }; // er schießt vor ihnen aus der nächsten Seitenstraße; gibt es hier keine, kommt er von hinten um die Ecke. Musik und Satz warten auf das Bild
      fahrt.bei(1440, kommt); fahrt.bei(1850, () => F.folge('kranz', { s: 1795, abstand: 26 }));
      const rufe = () => { if (ruft || !gekommen) return; ruft = true; sag(T.ausweis).catch(still); if (s.schritt === 'verdaechtig') auftrag('Weiter zur Sternstraße.', 'Da ist Platz für zwei.'); /* er ist längst da: sonst bremst man 40 s lang für nichts */ }; fahrt.bei(1610, rufe); /* erst „Da ist er!“, dann der Ausweis */ bei(1625, T.plausch, { gilt: () => fahrt.s < 1690 }); let t = 0; s.tick((dt) => { if (s.schritt !== 'verdaechtig') return; if (!da) { if (!gabel && F.puls >= 120) { gabel = true; sag({ ...T.gabel, gilt: () => !da }).catch(still); /* kommt er schon, ist die Gabel längst weg */ } if (F.puls >= 150) kommt(); } else if (gekommen && !ruft && (t += dt) > 3.4 && F.abstand < 13) rufe(); });
      await fahrt.bis(1799); fertig('verdaechtig');
    });

    // ================================================================ 5 Staffellauf auf der Sternstraße
    await s.step('staffel', async (_, { versuch }) => {
      const frisch = versuch || W.halt || fahrt.gesprungen; await los('stern', versuch); marke('blitzer', null); K.akt('staffel'); audio.music('race'); hitze = .95; if (frisch) { F.setze(165); F.starte('kolonne', {}); F.folge('bolle', { s: 1790, abstand: 11 }); D.griffe = 0; } else F.setze(max(160, F.puls)); F.starte('staffel', { seite: seite() }); auftrag('Bleib neben Bolle.', '30 bis 60 km/h');
      fahrt.bei(1990, () => F.folge('rettung', { s: max(1840, fahrt.s - 80), abstand: 34 })); fahrt.bei(1850, () => F.folge('kranz', { s: 1795, abstand: 26 })); const flott = s.tick(() => { if (abs(fahrt.v?.speed ?? 0) > 18.1 && fahrt.s > 1840) { flott(); sag(T.langsam).catch(still); } });
      let weg = false; const vorbei = (...L) => { if (!weg && s.schritt !== 'schule') return false; for (const o of L) o.removeFromParent(); M.griff(null); return true; }; // übersprungen: Der Staffellauf läuft nicht im nächsten Abschnitt weiter
      const griffe = async () => {
        const k = kaethe(), mett = K.ding('mettbroetchen'), aus = K.ding('ausweis'), wurst = K.ding('bratwurst'); await ruhig(8); if (fahrt.s < 1880 && s.schritt === 'staffel') sag(T.arm).catch(still); await s.until(() => fahrt.s >= 1826, { hilf: still }); if (vorbei()) return; C.blick('seite', { sek: 1.7 }).catch(still);
        if (geblaettert(await F.griff({ ding: mett, zurueck: null, bis: 1930 })) === 'gepackt') D.griffe++; if (vorbei(mett)) return; ton('pop', { vol: .8 }); k.hold(mett, 'right'); await sag(T.mett); if (vorbei(mett)) return; s.wait(1.5).then(() => { k.hold(null, 'right'); mett.removeFromParent(); }).catch(still); auftrag('Noch mal. Jetzt den Ausweis.', '30 bis 60 km/h');
        const g = geblaettert(await F.griff({ ding: aus, zurueck: wurst, bis: 2050 })); if (g === 'gepackt') D.griffe++; if (vorbei(aus, wurst)) return; ton('success', { vol: .8 }); k.hold(aus, 'right'); D.ausweis = true; F.starte('kolonne', {}); auftrag('Weiter geradeaus.'); F.schlange(); await sag(g === 'gepackt' ? T.gepackt : T.geworfen); if (vorbei(aus)) return; F.setze(181); F.schlange(); ton('notify', { vol: .4 }); sag(T.puls181).catch(still); s.wait(3).then(() => { k.hold(null, 'right'); aus.removeFromParent(); }).catch(still);
      };
      const g = griffe(); g.catch(still); await fahrt.bis(2215); weg = !!fahrt.gesprungen; fertig('staffel'); // wer trödelt, bekommt den Ausweis spätestens hier: Der nächste Abschnitt wechselt die Fahrweise, dann wirft Bolle
    });

    // ================================================================ 6 Rechts, Kind
    await s.step('rechts', async (_, { versuch }) => {
      const frisch = versuch || W.halt || fahrt.gesprungen; await los('linden', versuch); K.akt('lindenfeld'); platzDa(957, -1069, 13); audio.music('aus'); hitze = 0; M.schweig(true); if (frisch) { F.setze(170); F.starte('kolonne', {}); F.folge('bolle', { s: 2195, abstand: 12 }); F.folge('rettung', { s: 2170, abstand: 34 }); } D.links = !!D.links; D.rampe = false; const p0 = KREISEL; let offen = false, gesagt = false, weit = false, wen = false;
      auftrag('Rechts oder links?'); marke('ziel', null); F.fort('kranz'); fahrt.bei(2222, () => F.sperre({ x: 684, z: -1002, h: PI })); // der Weg wird erst gezeigt, wenn sie sich entschieden hat
      let klar = false; const rechts = () => { if (klar || s.schritt !== 'rechts') return; klar = true; M.schweig(false); sag({ ...T.rechts, sofort: true }).catch(still); audio.music('race'); hitze = 1; auftrag('Zur Schule!'); W.weg.bis = LINIE.L; marke('ziel', ZIEL, 'Hundertwasserschule'); }; // Satz, Musik, Auftrag und Marke in einem Augenblick
      fahrt.bei(2225, () => { M.schweig(false); sag({ ...T.links, sofort: true }).then(() => { if (klar || s.schritt !== 'rechts') return; M.schweig(true); return warte(900); }).then(rechts).catch(still); }); fahrt.bei(2288, rechts); // bis dahin nur Fahrtwind und das Schild zur Ostsee. Wer schnell ist, hört es trotzdem vor der Ausfahrt
      const oeffne = () => { if (offen) return; offen = true; F.oeffne().catch(still); }; fahrt.bei(2335, () => { rechts(); if (fahrt.s < 2420) sag(T.sperre).catch(still); }); fahrt.bei(2398, oeffne); // aufmachen tut er sonst selbst, sobald sie nah genug sind
      fahrt.bei(2300, () => stell('kalle', 'kalle', { anim: 'arms' })); bei(2442, T.kalle, { gilt: () => fahrt.s < 2490, tun: () => s.figuren.get('kalle')?.play('point') }); bei(2540, T.frisur, { bis: 2600 }); fahrt.bei(2575, () => C.blick('kuppeln', { sek: 1.6 }).catch(still)); fahrt.bei(2540, () => { K.akt('schule'); W.stopp = ZIEL; });
      const LEUTE = [['bolle', -1.6, 7.5, 7.6], ['kranz', 1.7, 9, 7.9], ['sani1', .2, 11.5, 7.4, { name: 'Sanitäterin', outfit: 'warnweste', female: true, seed: 311, age: 34 }], ['sani2', -3.1, 12.5, 7.1, { name: 'Sanitäter', outfit: 'warnweste', seed: 312, age: 41 }]];
      const rennen = (zurueck) => { for (const [w, seit, d, v, o] of LEUTE) { const m = max(2470, (zurueck ? 2486 : fahrt.s) - d), f = stell(w, LINIE.an(m, seit), { anim: 'idle', ...o }); f.setVisible(true); s.move(w, [20, 50, 90, 140].map((e) => LINIE.an(min(2656, m + e), seit)), { speed: v, direkt: true }).catch(still); } };
      fahrt.bei(2514, () => { F.halt(); hitze = 1; ton('schoolbell', { vol: .5 }); s.until(() => fahrt.s > 2562 || !(bogen && !bogen.zu) && C.platz(1.7)).then(() => fahrt.s <= 2562 && C.blick('verfolgt', { sek: 1.7, beginn: () => rennen() })).then((ja) => { if (!ja) rennen(true); }).catch(still); }); // die Wagen müssen vor der Baugrube bleiben. Also rennen sie
      fahrt.bei(2556, () => { const f = stell('hausmeister', { x: 955.4, z: -1069.5, h: PI }, { anim: 'idle' }); f.setVisible(true); s.until(() => s.weit({ x: 953.2, z: -1080 }) < 46, { timeout: 30 }).then(() => { sag(T.zu).catch(still); return s.move('hausmeister', [{ x: 955, z: -1076 }, { x: 953.4, z: -1080 }], { speed: 1.25, direkt: true }); }).catch(still); }); // er guckt auf die Uhr und geht zuschließen
      let aussen = false; const zieht = (e) => { if (e.was === 'vorbei') { if (!D.rampe && !bogen) { aussen = true; sag(T.aussen).catch(still); } } else { D.rampe = true; if (bogen) bogen.sprung = true; } }; s.merke(bus.on('mission:rampe', zieht)); D.fuenf = false;
      s.tick((dt) => {
        const v = fahrt.v, p = s.pos, m = fahrt.s;
        if (p.x < 632 && abs(p.z + 1003) < 34 && m > 2320) { if (!gesagt) { gesagt = true; D.links = true; sag(T.falsch).catch(still); } if (!weit && hypot(p.x - p0.x, p.z - p0.z) > 170) { weit = true; sag(T.umdrehen).catch(still); auftrag('Dreh um. Zur Schule!'); } } else if (weit && !wen && p.x > 640) { wen = true; auftrag('Zur Schule!'); }
        // Rampe: ab der Kante Zeitlupe, Martin fliegt mit
        if (!v || !D) return; const luft = v.luft > .02 || v.luft == null && v.wheelsOnGround === 0; if (!bogen) { if (m < 2490) aussen = false; /* wer außen herum fuhr und über den Sandhaufen hopst, ist nicht gesprungen */ if (luft && !aussen && m > 2494 && m < 2516 && abs(fahrt.seit) < 2.4 && abs(v.speed) > 5.5) { bogen = { t: 0, sagt: false }; D.rampe = true; K.martin('fliegt'); ton('whoosh', { vol: .8 }); ton('gasp', { vol: .5 }); C.zeitlupe(.35, 1.7, { fov: 72 }).catch(still); C.blick('sprung', { sek: 1.7 }).catch(still); } }
        else if (!bogen.zu) { bogen.t += dt; if (!bogen.sagt && (D.fuenf || m > 2508)) { bogen.sagt = true; if (!D.fuenf && !D.karten.has(5)) sag(T.luft).catch(still); } if (!luft && bogen.t > .15) { bogen.zu = true; ton('thud', { pos: v.pos, vol: .7 }); ctx.cam.shake?.(.35); K.jubel(1); s.wait(.8).then(() => sag(T.gelandet)).catch(still); } }
      });
      await s.pending((ok) => s.tick(() => { const sp = player.vehicle ? abs(player.vehicle.speed ?? 0) : 0; if (s.weit(ZIEL) < ZIEL.r && sp < 1.5 && !W.alleine) ok(); }), s.sys.faehrt ? undefined : async (ok) => { if (!s.auto) runde.geblaettert = true; await wagen.rolle({ x: ZIEL.x, z: ZIEL.z, h: 0 }, { blende: !s.auto, tempo: 0 }); ok(); }); fertig('rechts');
    });

    // ================================================================ 7 Zehn nach zehn
    const z = { id: this.id, uhr: Math.round(uhr.jetzt), frei: !!uhr.frei, rempler: zaehler.rempler, stuerze: zaehler.stuerze, karten: [...D.karten].sort(), versteck: D.versteck, griffe: D.griffe, rampe: D.rampe, links: D.links, geblaettert: runde.geblaettert || [...runde.begonnen].some((x) => !runde.gefahren.has(x)) };
    await s.step('schule', async () => {
      M.leer(); uhr.an(false); unterwegs(false); fahrt.von(LINIE.L); fahrt.leer(); M.schweig(false); W.weg.bis = null; W.wachsam = false; W.stopp = null; s.kurz = true; player.lock('mission'); marke('ziel', null); auftrag(null); M.griff(null); F.halt(); K.akt('schule'); hitze = 0; s.weg('kalle'); await s.fade(true, 220);
      // Die Plätze sucht sich der Film selbst, hier stehen alle nur bereit
      if (player.vehicle) player.exit(true); if (wagen.v) { wagen.hol({ x: ZIEL.x, z: ZIEL.z, h: .2 }); wagen.v.motorAn = false; } player.teleport(956.6, -1074.4, .3); const k = stell('kaethe', { x: 955, z: -1078.9, h: PI }); k.setVisible(true); k.hold(K.ding('ausweis'), 'right'); stell('hausmeister', 'hausmeister').setVisible(true);
      for (const [id, x, z, o] of [['bolle', 958.7, -1073.6], ['kranz', 960.3, -1072.4], ['sani1', 957.9, -1071.4, { name: 'Sanitäterin', outfit: 'warnweste', female: true, seed: 311, age: 34 }], ['sani2', 961.6, -1074.2, { name: 'Sanitäter', outfit: 'warnweste', seed: 312, age: 41 }]]) stell(id, { x, z, h: .4 }, o).setVisible(true);
      await film('ankunft', ANKUNFT); k.hold(null, 'right'); player.unlock('mission');
      const da = s.approach('kaethe', '', { r: 3.4, label: 'Mit Käthe reden' }); s.objective(null); auftrag('Geh zu Käthe.'); await da; auftrag(null);
      player.lock('mission'); player.heading = Math.atan2(-(k.x - player.pos.x), -(k.z - player.pos.z)); k.dreh(player.pos); ctx.input.eat?.('talk'); const frage = 'Und wenn ich gleich wieder rauskomme?'; await film('frage', [['kaethe', 'kaethe', frage]]); C.senk(.08); const n = await M.wahl(WAHL2.map((w) => w[0]), { wer: 'kaethe', frage }); C.senk(0); k.person?.face?.('froh', 5); await M.sag({ rang: 1, wer: 'kaethe', text: (WAHL2[n] ?? WAHL2[0])[1] }); C.aus();
      k.fest = undefined; await s.move('kaethe', [{ x: 953.8, z: -1080.4 }], { speed: 1.5, direkt: true }); s.weg('kaethe'); ton('door', { vol: .6 }); await warte(400);

      // Zeitraffer auf elf Uhr: die ganze Verfolgung auf einer Bank
      await s.fade(true, 300); K.akt('mauer'); hitze = .1; s.weg('hausmeister'); ['bolle', 'kranz', 'sani1', 'sani2'].forEach((id, i) => { const f = stell(id, 'bank' + (i + 1), { anim: 'sit' }); f.setVisible(true); if (id === 'bolle') f.hold(K.ding('bratwurst'), 'right'); });
      const platz = K.punkt('bank5'); player.teleport(platz.x, platz.z, platz.h, platz.y); player.sit?.({ x: platz.x, z: platz.z, y: platz.y, heading: platz.h }); F.stelle('bolle', { x: 958, z: -1044, h: 1.2 }); F.stelle('rettung', { x: 948, z: -1043, h: 1.2 }); F.stelle('kranz', { x: 968, z: -1041, h: 1.2 }); K.martin('fenster');
      await film('mauer', MAUER, { heraus: () => k.setVisible(true), faellt: () => { K.martin('laesstfallen'); ton('paper', { vol: .6 }); } });
      ctx.sky.setHour?.(11);

      // Zu zweit davon, darüber das Zeugnis
      await s.fade(true, 250); player.stand?.(); k.hold(null, 'left'); K.ding('handtasche').removeFromParent(); if (!wagen.v || wagen.v.removed) wagen.hol({ x: ZIEL.x, z: ZIEL.z, h: 1.25 }); wagen.auf(); const q = [[z.rempler, [1, 3, 6, 9]], [z.uhr, [500, 530, 565, 600]], [z.stuerze, [0, 1, 2, 4]]], punkte = z.karten.length + z.versteck + z.griffe + z.rampe;
      z.noten = { betragen: note(...q[0]), fleiss: z.frei ? null : note(...q[1]), ordnung: note(...q[2]), mitarbeit: punkte >= 7 ? 1 : punkte >= 5 ? 2 : punkte >= 3 ? 3 : punkte >= 2 ? 4 : 5 }; const N = Object.values(z.noten).filter((x) => x != null); z.schnitt = Math.round(N.reduce((a, b) => a + b, 0) / N.length * 100) / 100; z.praedikat = z.schnitt <= 1.25 ? 'mit Auszeichnung' : z.schnitt <= 2.25 ? 'gut' : 'bestanden'; W.fertig(z);
      audio.music('victory'); hitze = .5; await film('abfahrt', ABFAHRT);
      player.lock('mission'); const w = await M.zeugnis(z); if (w === 'nochmal') W.weiter = 'ganz'; await s.fade(true, 250); C.aus(); const da_ = LINIE.an(2648, -1.6); wagen.hol({ x: da_.x, z: da_.z, h: da_.h + PI }); ctx.sky.setHour?.(11); if (ctx.cam) { ctx.cam.yaw = da_.h + PI; ctx.cam.snap?.(true); } /* am Straßenrand vor der Schule, Blick zurück in die Stadt */ if (w !== 'nochmal') ctx.ui.toast('Käthe sitzt schon bei Bolle im Streifenwagen. Zur Elbe. Mit Blaulicht.', { icon: 'auto', ms: 6000, mission: true });
    });
    return z;
  },
};

// ------------------------------------------------------------------ Kleinigkeiten
/** ist gerade jemand zum Greifen nah? */
function nah(ctx, s, r) { const p = s.pos; for (const q of ctx.peds?.list ?? []) { const o = q.pos ?? q.object3d?.position ?? q; if (abs(o.x - p.x) < r && abs(o.z - p.z) < r) return true; } return false; }
/** Tastenhinweise für die ersten Sekunden eines Abschnitts, nicht auf dem Bildschirm mit Fingern */
function tasten(s, L, sek = 6) { const { ui, input } = s.ctx; if (input.finger || s.auto) return; for (const [k, l, k2] of L) { const a = t(input.label(k)), b = k2 && t(input.label(k2)); ui.prompt('mission:' + k, `[${k2 ? a.startsWith('Stick') ? 'Stick' : a.startsWith('Steuerkreuz') ? 'Steuerkreuz ←→' : `${a} ${b}` : k}] ${l}`, k2 ? { label: l } : { key: k, label: l }); } const weg = s.merke(() => { for (const [k] of L) ui.prompt('mission:' + k, null); }); s.wait(sek).then(weg).catch(still); const hier = s.schritt; s.until(() => s.schritt !== hier).then(weg, still); return weg; }
/** freie Stelle am Straßenrand zwischen zwei Metern der Linie: dort steht Kranz neben ihrem Wagen */
function nische(ctx, von, bis) {
  const w = ctx.world, frei = (q, r) => !w.collideCircle(q.x, q.z, r, w.height(q.x, q.z) + .2, 1.4, .4).hit && !ctx.vehicles.list.some((v) => v.pos && hypot(v.pos.x - q.x, v.pos.z - q.z) < 5.5); for (let s = von; s <= bis; s += 3) for (const m of [4.4, -4.4, 5.2, -5.2]) { const a = LINIE.an(s - 2.2, m), b = LINIE.an(s, m), c = LINIE.an(s + 2.2, m), p = LINIE.an(s - 3.6, m - Math.sign(m) * .6); if ([a, b, c].every((q) => frei(q, 1)) && frei(p, .4)) return { s, wagen: { x: b.x, z: b.z, h: b.h + (m < 0 ? PI : 0) }, sie: { x: p.x, z: p.z, h: p.h + PI } }; } return null;
}
/** Eingang der Ladenpassage (3 m breit, nach einer S-Kurve): Wer schräg oder zu schnell kommt, wird davor von selbst langsamer, die Nase dreht sanft zur Tür, und niemand stürzt. Wer dagegenhält, dem hilft es kaum, wer rückwärts fährt, dem gar nicht. Nur Zweiräder */
function einfaedeln(ctx, fahrt, dt) {
  const v = fahrt.v, q = v?.s, m = fahrt.s; if (m < 478 || m > 520 || !(dt > 0) || typeof v?.teil !== 'function' || !q || v.liegt || ctx.player.locked) return; const { x, z } = v.pos, T = { x: 31.95, z: -73 }, d = hypot(x - T.x, z - T.z), drin = z < -73.4 && x > 29.6 && x < 34.6; if (d > 25 && !drin) return;
  if ('schon' in v) v.schon = max(v.schon ?? 0, .2); const V = v.vel, n = hypot(V.x, V.z), grenze = drin ? 9 : 5.6 + max(0, d - 2.5) * .62; if (n > grenze) { const k = max(grenze, n - 8 * dt) / n; V.x *= k; V.z *= k; }
  const c = v.controls; if (c.throttle < 0 || (v.speed ?? 0) < -.3) { v.hilft = 0; return; } const nah = hypot(x - T.x, z + 71.2) < 1.7 || z < -72.2 && abs(x - T.x) < 1.6 || drin, a = drin ? LINIE.an(max(m, 512) + 7) : z > -61 ? LINIE.an(m + 6) : nah ? { x: T.x, z: -78 } : { x: T.x + max(-.5, min(.5, (T.x - x) * .1)), z: -71.2 }; // um die Hausecke, vor die Tür, dann hinein
  const e = Math.atan2(Math.sin(Math.atan2(-(a.x - x), -(a.z - z)) - q.h), Math.cos(Math.atan2(-(a.x - x), -(a.z - z)) - q.h)), st = c.steer ?? 0, gegen = abs(st) > .3 && Math.sign(st) === Math.sign(e) && abs(e) > .12; /* links lenken = -1, links drehen = + */
  v.hilft = n < 1.3 && c.throttle > .1 ? (v.hilft ?? 0) + dt : max(0, (v.hilft ?? 0) - dt * 3); const fest = v.hilft > .45; if (fest) { v.wand = v.wandS = v.blockT = v.blockS = 0; v.wandF = false; } // hängt sie an der Wand, stellt man die Füße auf den Boden und dreht sie um
  const r = max(-1, min(1, e * 2.2)) * (fest ? 2.6 : gegen ? .3 : drin ? .8 : 1.5) * dt; if (abs(e) < .03) return; q.h += r; if (!fest && n > .5) { const S = Math.sin(r), C = Math.cos(r), vx = V.x; V.x = vx * C + V.z * S; V.z = V.z * C - vx * S; } else if (fest && abs(e) < .7 && n < 2.2) { V.x += (a.x - x) / (hypot(a.x - x, a.z - z) || 1) * 4 * dt; V.z += (a.z - z) / (hypot(a.x - x, a.z - z) || 1) * 4 * dt; }
}
/** An engen Ecken füllte eine Hauswand das halbe Bild: Steht sie der Kamera auf einer Seite näher als 2,8 m und ist drüben mehr Platz, rückt der Drehpunkt weich bis zu 1,1 m hinüber. Zwei Strahlen alle drei Bilder, die Kamera selbst prüft wie immer, dass sie nicht in der Wand landet */
function platzImBild(ctx) {
  let n = 0, soll = 0, ist = 0; const o = new ctx.THREE.Vector3(), d = new ctx.THREE.Vector3(); return (v, dt) => {
    const cam = ctx.cam; if (!cam?.cast || !cam.off) return; if (!v || cam.fn || cam.mode === 'first' || v.liegt) soll = 0; else if (++n % 3 === 0) { const c = ctx.camera.position, x = Math.cos(cam.yaw), z = -Math.sin(cam.yaw), frei = (k) => { const r = cam.cast(o.set((c.x + v.pos.x) / 2 - x * ist, c.y, (c.z + v.pos.z) / 2 - z * ist), d.set(x * k, 0, z * k), 4); return r ?? 4; }, re = frei(1), li = frei(-1), eng = min(re, li); soll = eng < 2.8 && abs(re - li) > .4 ? max(-1.1, min(1.1, (re - li) * .5)) : 0; }
    const alt = ist; ist += (soll - ist) * (1 - Math.exp(-(abs(soll) > abs(ist) ? 7 : 2.5) * min(dt, .1))); if (abs(ist) < .01 && !soll) { ist = 0; if (!alt) return; } cam.off.set(Math.cos(cam.yaw) * ist, 0, -Math.sin(cam.yaw) * ist);
  };
}
/** goldener Ring am Boden */
function kreis(s, { x, z, r }) {
  const T = s.T, g = new T.RingGeometry(r * .93, r, 64).rotateX(-PI / 2), m = new T.MeshBasicMaterial({ color: '#d9a441', transparent: true, opacity: .6, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 }), o = new T.Mesh(g, m), a = g.attributes.position; for (let i = 0; i < a.count; i++) a.setY(i, s.y(x + a.getX(i), z + a.getZ(i)) + .08); a.needsUpdate = true; g.computeBoundingSphere(); o.position.set(x, 0, z); s.wurzel.add(o);
  let n = 0; const t = s.tick((dt) => { n += dt; m.opacity = .45 + .25 * Math.sin(n * 3); }); return s.merke(() => { t(); o.removeFromParent(); g.dispose(); m.dispose(); });
}
