// Kapitel 5: Ablass 2.0. Tetzlaff will das Fest kaufen, Käthe wettet dagegen. Er verliert und hilft, widerwillig und ziemlich gut.
import { werk, merk, ORTE } from '../kapitel-werkzeug.js';
import { spur } from '../story-spur.js';
import { moped, fahrt } from '../story-fahrten.js';

const STAND = { x: 12, z: -4.5, h: 0 };       // Tetzlaffs Aktionsstand vor dem Rathaus, zwischen Lutherdenkmal und Marktständen
const BOLLE = { x: -318, z: -12 };            // Bank am Schlossplatz
const GARAGE = { x: -22, z: 128, h: 1.62 };   // Parkplatz an der Wallstraße
const JONA = { x: -64.3, z: 60.6 };             // Elbstraße, Rückseite Cranach-Hof
const PHILINE = { x: 436, z: 262 };           // Wallstraße hinter der Leucorea
const ZIEL = { x: -326.2, z: 196.2, h: 2.81 }; // Start und Ziel des Rennens (place im Minispiel): Hier steht Gerda nach dem Sieg

export default {
  id: 'k5', title: { de: 'Ablass 2.0' }, unter: { de: '612 PS gegen 26 und eine Seele' },
  teaser: { de: 'Knapp 300 Stufen, ein Fernrohr und eine sehr schlechte Idee mit Fallschirm.' },
  start: { x: ORTE.eck.x, z: ORTE.eck.z, heading: .6, hour: 10.7, weather: 'clear' },

  async run(s) {
    const w = werk(s), { ctx } = s, E = w.eck(); let feier = null; // räumt die Siegesfeier ab, sobald das Bild dunkel ist
    const stand = () => { const g = s.spawn(new w.THREE.Group(), { x: STAND.x, z: STAND.z, heading: 0 }), a = w.aufsteller(['ABLASS 2.0', 'Falsch geparkt?', 'Einmal zahlen,', 'gut schlafen.', 'Jetzt mit Jahresabo']), b = s.prop('tisch'), c = s.prop('schirm'); a.position.set(-1.5, 0, -.4); a.scale.setScalar(1.5); b.position.set(1.2, 0, 0); c.position.set(1.2, 0, .2); g.add(a, b, c); return g; };
    const leute = (n = 16) => w.menge({ x: STAND.x, z: STAND.z, r0: 4.5, r: 9, n, von: -2.7, bis: -.4, blick: STAND, outfits: ['alltag', 'tourist', 'oma', 'alltag', 'student', 'opa', 'arbeiter', 'kind'] });

    await s.step('angebot', async () => {
      stand(); const M = leute(); w.npc('kaethe', { x: STAND.x + 5.4, z: STAND.z - 3.4, heading: .9 }); w.npc('philine', { x: STAND.x + 6.8, z: STAND.z - 4.8, heading: .9 }); const T = w.npc('tetzlaff', { x: STAND.x, z: STAND.z - 1.6, heading: 0, genau: true }); s.swan({ x: STAND.x - 10, z: STAND.z - 6.6, heading: -.6, paper: true });
      await s.cut([
        { pos: s.p(STAND.x + 11, 5.2, STAND.z - 10.5), look: s.p(STAND.x, 1.2, STAND.z), bis: { pos: s.p(STAND.x + 4, 2.6, STAND.z - 8), look: s.p(STAND.x, 1.5, STAND.z - 1) }, ms: 4200, name: 'tetzlaff', text: 'Liebe Wittenbergerinnen und Wittenberger! Fehler passieren. Mir zum Beispiel: gestern. Einmalig.', anim: 'talk' },
        { pos: s.p(STAND.x - 2.4, 1.9, STAND.z - 4.6), look: s.p(STAND.x, 1.6, STAND.z - 1.6), ms: 4000, name: 'tetzlaff', text: 'Mit Ablass 2.0 parken Sie falsch, zahlen einmal und schlafen gut. Seelenheil im Jahresabo.', anim: 'point' },
        { pos: s.p(STAND.x + 3.2, 1.8, STAND.z - 10.2), look: s.p(STAND.x - 1, 1.4, STAND.z - 6), ms: 2600, name: 'Frau mit Einkaufsbeutel', text: 'Gibt’s das auch für Schwiegersöhne?' },
        { pos: s.p(STAND.x - 1.6, 1.75, STAND.z - 3.6), look: s.p(STAND.x, 1.6, STAND.z - 1.6), ms: 4600, name: 'tetzlaff', text: 'Und weil die 96. These leider fehlt, rette ich das Stadtfest. Ich kaufe es. „Luthers Hochzeit, präsentiert von Ablass 2.0.“', anim: 'cheer' }]);
      M.anim('talk'); await s.approach('kaethe', 'Käthe hat dazu eine Meinung. Hör sie dir an.');
      await s.talk('kaethe', ['Er kauft das Fest. Und die Braut?', 'philine: Wird gescannt, steht im Kleingedruckten. Ich hab’s gelesen. Es war sehr klein.', 'philine: Der Vertrag ist echt. Taucht das Blatt bis heute Abend nicht auf, gehört ihm der Samstag.', 'Achtundsiebzig Jahre bin ich jetzt. Ich hab Hochwasser gesehen und Karottendiät. Aber das nicht.'], { options: [
        { text: 'Dann reden wir mit ihm.', antwort: 'Reden kann er selber. Den muss man bei der Ehre packen. Falls er die dabeihat.' },
        { text: 'Was macht er am liebsten?', antwort: 'Gewinnen. Hat er mir erzählt. Beim Senfholen. Ungefragt.' }] });
      T.lookAt(null); s.data.stand = true;
    });

    await s.step('wette', async () => {
      await w.hin(STAND.x - 2, STAND.z - 7, Math.PI); await s.approach('tetzlaff', 'Fordere Tetzlaff heraus.');
      const i = await s.talk('tetzlaff', ['Ah, die Verfolgung von gestern. Nichts für ungut. Ich habe Ihnen eine Rechnung geschickt.'], { options: [
        { text: 'Wir wetten um das Fest.', antwort: 'Ich wette nicht. Ich gewinne. Das ist juristisch etwas anderes.' },
        { text: 'Was kostet es, dass Sie gehen?', antwort: 'Mehr, als in Ihrer Kaffeekasse ist. Ich habe hineingesehen. Da war ein Knopf drin.' },
        { text: 'Ich sag nur: Parkscheine.', antwort: ['Viertausendeinhundertzwölf. Erzählen Sie es ruhig. Meine Presseabteilung nennt das seit heute früh „gelebte Haftung“.', 'du: Wer ist Ihre Presseabteilung?', 'Ich.'] }] });
      await s.talk('tetzlaff', [['kaethe', 'Ein Rennen. Rund um die Wallanlagen. Du mit deiner Flunder, wir mit meiner Gerda.'], 'Wer ist Gerda?', ['kaethe', 'Mein Trabant. Baujahr achtundachtzig.'], 'Mein Wagen hat 612 PS.', ['kaethe', 'Gerda hat sechsundzwanzig. Und eine Seele.'], ...(i === 1 ? ['Ein Knopf gegen ein Fest. Sie gefallen mir.'] : []), 'Einverstanden. Verliere ich, hilft Ihnen meine gesamte Technik beim Suchen. Gewinne ich, trägt die Braut mein Logo.']);
      await w.rede([['philine', 'Rennen in der Altstadt sind verboten. Sehr sogar.'], ['kaethe', 'Dann heißt es eben anders. Fahr zu Bolle. Der kennt für alles ein anderes Wort.'], ['kaethe', 'Aber fix. Um zwölf hat der Mittag, und dann ist Wittenberg bis zwei ohne Gesetz.']]);
    });

    await s.step('genehmigung', async () => {
      const b = w.npc('bolle', { x: BOLLE.x, z: BOLLE.z, heading: -1.5 }); b.hold(s.prop('teller'), 'right'); s.swan({ x: BOLLE.x - 16, z: BOLLE.z - 8, heading: -1.2, paper: true });
      const q = w.abseits(E.o(-8, 6, 1.5)); if (w.weit(BOLLE.x, BOLLE.z) > 60) {
        await moped(s, { ...q }); const rest = await fahrt(s, { x: BOLLE.x + 9, z: BOLLE.z + 4, r: 12, sek: 72, auf: 'Auf die Schwalbe (F). Bolle packt schon den Teller aus.', label: 'Bolle', text: 'Vor zwölf bei Bolle am Schlossplatz sein.', verloren: 'Zwölf Uhr. Bolle isst. Bis zwei gibt es in Wittenberg kein Gesetz.', knapp: ['bolle', 'Ich hab die Gabel schon in der Hand!'], zeilen: [{ x: BOLLE.x, z: BOLLE.z, r: 230, wer: 'bolle', text: 'Hier Bolle. In der Altstadt ist jemand sehr zügig. Ich guck da jetzt nicht hin, ich hab Klöße.' }] });
        s.data.puenktlich = Math.round(rest); } await s.approach('bolle', 'Hol dir bei Bolle eine Genehmigung.', { ruf: 'Mahlzeit!' }); await s.hour(11.98); // „Elf Uhr neunundfünfzig“
      const n = await w.knobeln('bolle', ['Elf Uhr neunundfünfzig. Ich bin beeindruckt. Und ich hab Hunger.', 'So. Was willst du auf meinen Straßen?'], [
        { text: 'Ein Rennen fahren.', antwort: ['Nein. Nächste Frage.', 'Sag noch mal, was du willst. Und diesmal so, dass ich es abheften kann.'] },
        { text: 'Einen kulturhistorischen Umzug mit Motor.', antwort: ['Umzüge brauchen eine Kapelle, zwei Toiletten und mich zu Pferd. Ich fall da immer runter.', 'Was hast du noch?'] },
        { text: 'Einen Verkehrsversuch mit zwei Teilnehmern und Zeitnahme.', richtig: true, antwort: ['… Verkehrsversuch.', 'Das ist ja Stadtentwicklung. Da gibt’s sogar Fördermittel.'] }], 'Also? Was genau wird das?');
      if (!n) await s.say('bolle', 'Gleich beim ersten Mal. Hast du Verwaltung gelernt, oder ist das angeboren?');
      await s.talk('bolle', ['Ein Verkehrsversuch braucht drei Dinge: ein zugelassenes Fahrzeug, gut lesbare Startnummern und eine wissenschaftliche Zeitnahme.', 'Fahrzeug steht bei Käthe hinten an der Wallstraße. Nummern druckt Jona. Wissenschaft macht Philine.', 'Und ich hab nichts gesehen. Das unterschreib ich dir auch.']);
    });

    await s.step('gerda', async () => {
      w.npc('kaethe', { x: GARAGE.x + 3, z: GARAGE.z - 2.4, heading: 1 }); const v = await s.vehicle('trabant', { x: GARAGE.x, z: GARAGE.z, heading: GARAGE.h, label: 'Gerda', text: 'Hol Gerda ab. Käthe wartet an der Wallstraße.', color: '#9fc3c0' });
      await w.rede([['kaethe', 'Das ist Gerda. Erst Benzinhahn auf, dann Choke, dann gut zureden.'], ['kaethe', 'Nicht schimpfen. Sie merkt sich das.']]);
      await s.kick({ mal: 3, titel: 'Zündschlüssel mit Gefühl', wer: 'kaethe', spruch: (n, gut, f) => gut ? ['Sie hustet. Das ist ein Ja.', 'Hörst du? Zweitakt. Klingt wie Omas Nähmaschine, nur zuversichtlicher.', 'Da ist sie. Guten Morgen, meine Alte.'][n - 1] : ['Nicht so. Du drehst ja wie am Kaugummiautomaten.', 'Mit Gefühl. Du hast doch eins.', 'Gerda schämt sich gerade für dich.'][Math.min(2, f - 1)] });
      w.ton('engine', { pos: v?.pos }); w.papier(GARAGE.x, 2, GARAGE.z + 2, 4, 1); await w.ausgeredet(4);
      await s.say('kaethe', 'Und jetzt zu Jona. Der steht hinten am Cranach-Hof und redet mit einer Druckmaschine.');
    });

    await s.step('nummern', async () => {
      const j = w.npc('jona', { x: JONA.x, z: JONA.z, heading: -1.5 }); j.hold(s.prop('blatt'), 'left'); await s.approach('jona', 'Hol bei Jona die Startnummern ab.', { ruf: 'Hier! Ich hab ein Problem! Ich hab zwei Probleme!' });
      await s.talk('jona', ['Also die Nummern sind fertig, aber ich hab deine falsch herum eingespannt, und jetzt steht sie auf dem Kopf, und das Papier ist alle, und …', 'du: Zeig mal.', 'Da. Ganz falsch.'], { options: [
        { text: 'Das ist eine 96.', antwort: ['Ja, aber falsch herum!', 'du: Falsch herum ist auch 96.', '…', 'Das ist das Unheimlichste, was mir in der Ausbildung passiert ist.'] },
        { text: 'Dreh sie um.', antwort: ['Hab ich schon. Dann steht da wieder 96. Egal, wie oft. Ich hab’s elfmal probiert.', 'du: Jona.', 'Zwölfmal.'] }] });
      await s.talk('jona', ['Und Tetzlaff hat Nummer 1 bestellt. In Gold. Ich hatte nur noch Senfgelb.', 'Ich klebe euch die an die Türen. Nicht über sechzig fahren, sonst kommt der Kleister ins Grübeln.']);
      w.ton('press'); s.toast('Startnummer 96 klebt. Beidseitig richtig herum.'); s.data.nummer = true;
    });

    await s.step('zeitnahme', async () => {
      w.npc('philine', { x: PHILINE.x, z: PHILINE.z, heading: 1.5 }).hold(s.prop('buch'), 'left');
      const ab = w.abschlepp(s.fahrzeuge.get('trabant')?.v, [['kaethe', 'Gerda ist aus Pappe. Pappe und Wasser, das hast du doch in der Schule gehabt.'], ['kaethe', 'Ich hab sie abgetrocknet. Mit dem guten Handtuch.']]), aus = w.rufe(PHILINE, [[330, 'kaethe', 'Käthe hier. Hörst du das Klappern? Wenn’s aufhört, halt an. Dann fehlt was.'], [130, 'kaethe', 'Der Tacho geht bis hundertzwanzig. Gerda nicht.']]);
      await s.goto({ x: PHILINE.x, z: PHILINE.z, r: 13, vehicle: true, label: 'Leucorea', text: 'Fahr mit Gerda zu Philine an die Leucorea.' }); aus(); ab(); await s.approach('philine', 'Frag Philine nach der Zeitnahme.');
      await s.talk('philine', ['Wer für Käthe Rennen fährt, muss mich nicht siezen. Philine. Das biete ich etwa einmal pro Jahrhundert an.', 'du: Dann nehm ich’s, bevor es abläuft.', 'Zur Sache. Ich habe eine Sanduhr von 1560. Original. Sie geht ungefähr.', 'du: Wie ungefähr?', 'Auf eine Reformation genau.'], { options: [
        { text: 'Reicht dein Telefon nicht?', antwort: 'Mein Telefon hat vier Prozent. Seit Ostern. Ich lebe gefährlich.' },
        { text: 'Hauptsache, wir gewinnen.', antwort: 'Historisch betrachtet gewinnen die Kleinen selten. Aber wenn, dann schreibt man fünfhundert Jahre darüber.' }] });
      await s.talk('philine', ['Übrigens: Wenn Tetzlaff gewinnt, sagt Käthe nichts. Das ist das Schlimme. Sonst sagt sie immer was.', 'Ihr liegt an diesem Fest mehr, als sie zugibt. Frag mich nicht, warum. Ich bin nur Historikerin.']);
    });

    await s.step('rennen', async (_, { versuch = 0 } = {}) => {
      if (!s.data.sieg) { // Gewonnen ist gewonnen: Wer in der Siegesfeier aufhört, muss nicht noch einmal fahren
        const kurz = versuch > 0 || s.data.angesagt; s.data.angesagt = true; w.musik('race'); await w.rede(kurz ? [['kaethe', 'Alles wie vorhin. Zwei Runden, und zählen tut nur, wer von euch zweien vorn ist.']] : [['bolle', 'Achtung, Achtung. Der Verkehrsversuch hat sich herumgesprochen. Es sind jetzt sechs Teilnehmer.'], ['tetzlaff', 'Sechs? Ich hatte exklusiv gebucht.'], ['kaethe', 'Zählt nur, wer von euch zweien vorn ist. Zwei Runden. Und wenn du in der Kurve Angst kriegst: Gerda hat auch welche. Die geht trotzdem rum.']]);
        const r = await s.game('strassenrennen', { medal: 0, wer: 'kaethe', verloren: 'Er war vor dir da. Er hat schon ein Foto davon. Gerda sagt, sie kann noch.' }); w.musik(null); if (r.skipped || r.fehlt) return; s.data.sieg = true; s.sichern();
      }
      // Siegesfeier: Gerda steht mit ihrer Startnummer auf der Ziellinie, der Halbkreis davor bleibt für die Kamera frei
      const { startnummer } = await import('../../minigames/games/strassenrennen.js'), o = (vor, links) => ({ x: ZIEL.x - Math.sin(ZIEL.h) * vor - Math.cos(ZIEL.h) * links, z: ZIEL.z - Math.cos(ZIEL.h) * vor + Math.sin(ZIEL.h) * links }), p = (vor, hoch, links) => { const q = o(vor, links); return s.p(q.x, hoch, q.z); };
      await s.fade(true); const auf = s.merke(ctx.traffic?.sperre?.({ x: ZIEL.x, z: ZIEL.z, r: 55, sofort: true }) ?? (() => {})), ich = o(-2.4, 2.2), kae = o(-1.1, 1.35); await s.teleport(ich.x, ich.z, ZIEL.h - .6, { hart: true }); // Käthe steht hinter der Tür, damit die 96 zu sehen bleibt
      const gerda = await s.vehicle('trabant', { x: ZIEL.x, z: ZIEL.z, heading: ZIEL.h, warten: false, genau: true, color: '#9fc3c0' }); if (gerda?.object3d) { const n = startnummer(); gerda.object3d.add(n); s.merke(n.userData.weg); }
      const k = w.npc('kaethe', { ...kae, heading: ZIEL.h + .35 }); w.npc('philine', { ...o(1.1, -1.7), heading: ZIEL.h - .5 }); const M = w.menge({ x: -326, z: 196, r0: 5, r: 10, n: 16, von: 2.75, bis: 7 }); feier = () => { auf(); M.weg(); feier = null; };
      await s.fade(false); M.jubel(6); w.papier(ZIEL.x, 3.2, ZIEL.z, 26, 3);
      await s.cut([
        { pos: p(7.6, 2.5, 4.2), look: p(0, .9, 0), bis: { pos: p(5, 1.8, 4.2), look: p(-.2, .95, .6) }, ms: 4200, fov: 48, name: 'kaethe', text: 'Startnummer 96 gewinnt. Egal, wie rum man sie liest.', anim: 'cheer' },
        { pos: p(3.4, 1.5, 3.2), look: p(-.5, 1.1, .95), ms: 5200, fov: 42, name: 'kaethe', text: 'Na, meine Alte. Das war schnell für eine, die heute früh noch gehustet hat.', tun: () => { w.npc('kaethe', { ...kae, heading: ZIEL.h - .45 }); k.play('lean'); } },
        { pos: p(4.4, 1.6, -2.9), look: p(1, 1.35, -1.4), ms: 3600, fov: 40, name: 'philine', text: 'Sanduhr sagt: 1560. Ich runde auf Sieg.' }]);
    });

    await s.step('verlierer', async () => {
      await s.fade(true); feier?.(); ctx.player.exit?.(true); await s.teleport(...E.l(-7, 3, -1.4), { hart: true }); await s.hour(17.2); w.npc('kaethe', { ...E.o(0, 0, 1.2) }); const b = w.npc('bolle', { ...E.o(-12.5, 8.5, .2) }); w.npc('philine', { ...E.o(-2, -2, 1.2) });
      const wagen = await s.vehicle('sportwagen', { ...E.o(-15, 10, 1.4), warten: false, key: 'flunder', color: '#b5392b' }), T = w.npc('tetzlaff', { ...E.o(-11, 6.6, 2.6) }); s.swan({ ...E.o(-22, 2, -1), paper: true }); await s.fade(false);
      await s.cut([{ pos: E.p(-8, 1.7, 12.5), look: E.p(-12, 1.2, 7.6), ms: 3600, name: 'bolle', text: 'Halteverbot, Feuerwehrzufahrt, und die Reifen stehen auf einem Denkmal. Macht fünfundfünfzig Euro.' }, { pos: E.p(-8.6, 1.7, 5), look: E.p(-11, 1.6, 6.6), ms: 3400, name: 'tetzlaff', text: 'Ich habe noch nie falsch geparkt. Ich habe auch noch nie verloren. Was macht man da?' }]);
      await s.move('tetzlaff', { ...E.o(-2.6, 2.2) }, { speed: 1.5, direkt: true }); await s.approach('tetzlaff', 'Sieh nach Tetzlaff. Er sieht aus wie ein nasses Prospekt.');
      await s.talk('tetzlaff', [['kaethe', 'Hinsetzen. Bratwurst. Geht vorbei.'], 'Ich esse kein …', ['kaethe', 'Bratwurst.'], 'Danke.', '…', 'Die ist ja gut.', ['kaethe', 'Siehste. Verlieren macht Hunger. Gewinnen macht nur Fotos.']], { options: [
        { text: 'Eine Wette ist eine Wette.', antwort: 'Ich weiß. Ich halte Verträge ein. Das ist mein peinlichstes Geheimnis nach den Parkscheinen.' },
        { text: 'Du darfst auch einfach mitmachen.', antwort: 'Mitmachen. Ohne Beteiligung? … Interessantes Modell.' }] });
      await s.talk('tetzlaff', ['Den Kaufvertrag habe ich zerrissen.', 'du: Per App?', 'Von Hand. Ich musste ihn dafür erst ausdrucken.', ['kaethe', 'Siehste. Papier kann eben doch was.'], 'Also gut. Meine App hat vierzig Parkraumkameras in der Altstadt. Sie filmen nur Nummernschilder.', 'Und in der Nacht, in der das Blatt verschwand, waren sie an.', ['philine', 'Und das sagen Sie JETZT?'], 'Es hat mich niemand gefragt. Man hat mich nur verfolgt.']);
    });

    await s.step('kamera', async () => {
      const el = w.html('<div style="position:absolute;inset:0;background:radial-gradient(ellipse at center,#0f2f2e00 40%,#06100fd0 100%),repeating-linear-gradient(0deg,#00000038 0 2px,#0000 2px 4px)"></div><div style="position:absolute;inset:calc(11vh + 1.6vmin) 4vmin;border:2px solid #cfe8c055"></div><div data-k style="position:absolute;left:6.5vmin;top:calc(11vh + 3.6vmin);color:#dff2cf;font:700 clamp(14px,2.6vmin,40px)/1.4 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.06em;white-space:pre"></div><div style="position:absolute;right:6.5vmin;top:calc(11vh + 3.6vmin);color:#ff5a45;font:700 clamp(14px,2.6vmin,40px)/1.4 ui-monospace,Menlo,Consolas,monospace">● REC</div>'), kopf = el.querySelector('[data-k]'); let sek = 0, was = ''; const uhr = w.takt((dt) => { sek += dt; const q = Math.floor(sek) + 82322; /* 22:52:02, passt zu Kapitel 2 und 3 */ kopf.textContent = `${was}\n${Math.floor(q / 3600)}:${String(Math.floor(q / 60) % 60).padStart(2, '0')}:${String(q % 60).padStart(2, '0')}`; });
      const alt = ctx.sky.hour; await s.fade(true); const steht = ['kaethe', 'philine', 'bolle', 'tetzlaff']; for (const f of steht) s.weg(f); ctx.player.setVisible?.(false); const wieder = s.merke(() => ctx.player.setVisible?.(true)); /* gemerkt: Wer schon in der Überblendung überspringt, blieb sonst danach unsichtbar */ await w.uhr(22.87); s.weather('clear'); await s.fade(false);
      try {
        was = 'ABLASS 2.0 · KAMERA 07 · MARKT'; let m = s.swan({ x: -26, z: 10, paper: true, path: [{ x: -26, z: 10 }, { x: -44, z: 5 }], speed: 1.5 });
        await s.cut([{ pos: s.p(-33, 7.5, 24), look: s.p(-35, .4, 7), ms: 3600, fov: 58, name: 'tetzlaff', text: 'Da. 22 Uhr 52. Etwas Weißes.' }, { pos: s.p(-33, 7.5, 24), look: s.p(-38, .4, 6), hart: false, ms: 3000, fov: 40, name: 'bolle', text: 'Das ist Nebel.' }, { pos: s.p(-33, 7.5, 24), look: s.p(-41, .4, 6), hart: false, ms: 3000, fov: 34, name: 'philine', text: 'Nebel trägt kein Papier. Das ist ein Kind. In einem Bettlaken.' }]);
        was = 'ABLASS 2.0 · KAMERA 19 · SCHLOSSSTRASSE'; m = s.swan({ x: -178, z: 1.6, paper: true, path: [{ x: -178, z: 1.6 }, { x: -196, z: .4 }], speed: 1.5 }); const tinte = spur(s, [{ x: -160, z: 2.6 }, { x: -179, z: 1.6 }], { breite: .62, schritt: .6, weit: 60, kraft: .97 });
        await s.cut([{ pos: s.p(-198, 5.8, 6), look: s.p(-179, .5, 1.8), ms: 3200, fov: 46, name: 'bolle', text: 'Es watschelt. Das Kind hat Hüfte.' }, { pos: s.p(-198, 5.8, 6), look: s.p(-184, .3, 1.4), hart: false, ms: 3600, fov: 34, name: 'philine', text: 'Und da sind die Tintenabdrücke. Es ist mitten durch Jonas Farbwanne gelaufen.' }]);
        tinte.weg(); was = 'ABLASS 2.0 · KAMERA 31 · SCHLOSSPLATZ'; m = s.swan({ x: -351, z: -17.6, paper: true, heading: 1.3, path: [{ x: -351, z: -17.6 }, { x: -359, z: -19.8 }], speed: 1.6 }); const flug = s.wait(3.4).then(() => m.fliege([{ x: -366, y: 13, z: -22 }, { x: -394, y: 38, z: -29 }, { x: -430, y: 62, z: -8 }], { speed: 10, weg: true })).catch(() => {});
        await s.cut([{ pos: s.p(-340.5, 5.6, -14), look: s.p(-355, 1, -18.6), ms: 3400, fov: 52, name: 'tetzlaff', text: 'Jetzt geht es zur Kirche. Und dann …' }, { pos: s.p(-340.5, 5.6, -14), look: [-372, 22, -26], hart: false, ms: 3400, fov: 56, name: 'bolle', text: '… nach oben. Wie auf dem Arsenalplatz.' }, { pos: s.p(-340.5, 5.6, -14), look: [-404, 44, -20], hart: false, ms: 3700, fov: 60, name: 'philine', text: 'Nicht irgendwohin. Zum Turm der Schlosskirche.' }]); void flug;
      } finally { uhr(); el.weg(); wieder(); }
      await s.fade(true); await w.uhr(Math.max(alt, 18.6)); for (const f of steht) s.figuren.get(f)?.setVisible(true); s.swan({ ...E.o(-14, 4, -1.3), paper: true }); await s.fade(false); if (w.weit(E.x, E.z) > 25) await s.teleport(...E.l(-5, 3, -1.4));
      const f = await s.talk('philine', ['Fassen wir zusammen. Weiß. Klein. Watschelt. Kann fliegen. Interessiert sich für Papier.', 'Was ist das?'], { options: [
        { text: 'Ein Schwan.', antwort: ['bolle: Hahaha. Ein Schwan. Mit was denn, mit den Händen?', 'philine: Das wäre ja albern.', ['kaethe', 'Ich sag nichts. Aber ich hab’s gehört.']] },
        { text: 'Eine Drohne.', antwort: ['tetzlaff: Endlich. Technik. Weiß, klein, fliegt, instabiler Gang. Das ist eine Drohne vom Vorjahr.'] },
        { text: 'Ein Gespenst.', antwort: ['bolle: Gespenst ist nicht meine Abteilung. Das macht der Landkreis.'] }] });
      merk(ctx, 'schwan', f === 0); await s.talk('philine', ['Was immer es ist: Es kommt von oben. Also suchen wir von oben. Morgen früh, Turm der Schlosskirche.', 'Zieh flache Schuhe an. Und iss wenig.']);
    });

    await s.step('feierabend', async () => {
      await s.hour(19.95, { ms: 2600 }); for (const [id, x, z] of [['philine', -30, 20], ['bolle', -46, -6], ['tetzlaff', 20, 34]]) { if (s.figuren.has(id)) s.move(id, { x, z }, { speed: 1.4, direkt: true }).then(() => s.weg(id), () => {}); }
      const k = w.npc('kaethe', { ...E.o(0, 0, 1.2) }); for (let i = 0; i < 3; i++) { w.ton('churchbell', { vol: .7 }); await s.wait(1.5); }
      await s.say('kaethe', 'Acht. Feierabend.'); await s.approach('kaethe', 'Hilf Käthe beim Zumachen.');
      await s.talk('kaethe', ['Lass. Die Stühle kenn ich. Die lassen sich nur von mir zusammenklappen.'], { options: [
        { text: 'Rike sagt, du gehst auch beim Fest um acht.', antwort: ['Rike redet viel für jemanden, der allein auf einem Schiff wohnt.', '…', 'Ja. Um acht. Seit fünfzig Jahren.'] },
        { text: 'Bleib doch noch auf ein Bier.', antwort: ['Ich hab das Bier gebraut, als du noch ein Gerücht warst.', '…', 'Heute nicht.'] }] });
      await s.talk('kaethe', ['Weißt du, früher hat hier einer immer gesagt: Morgen, Käthe. Morgen feiern wir richtig.', 'du: Und?', 'Und dann war morgen Montag.', 'Geh schlafen. Knapp dreihundert Stufen warten. Die gehen nicht weg.']);
      k.play('wave', { once: true }); s.move('kaethe', { ...E.o(6, 26) }, { speed: 1.1 }).catch(() => {}); await s.wait(2.2); s.reward({ money: 60, vehicle: 'trabant', text: 'Käthe leiht dir Gerda. Dauerhaft. Sagt aber „leiht“' });
    });
  },
};
