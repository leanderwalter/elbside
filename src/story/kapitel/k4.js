// Kapitel 4: Auf der Elbe. Tetzlaff flieht scheinbar mit dem Boot, Rike hilft, im Koffer sind nur Parkscheine.
import { werk, netz, Pfad, koffer, zettel, ORTE } from '../kapitel-werkzeug.js';
import { moped, vorZiel, weiter } from '../story-fahrten.js';

const KAI = { x: -2215, z: 350 };                     // Promenade am Schiffsanleger Kleinwittenberg
const BEIBOOT = { x: -2178, z: 396, h: -1.24 };       // Rikes Motorboot, Bug flussauf
const DAMPFER = { x: -2338, z: 396, h: -1.37 };       // MS Katharina am Anleger
const BUHNE = { x: -430, z: 848 };                    // Sandbucht am Nordufer
const FLUCHT = () => new Pfad([[-2178, 397], [-2120, 416], [-2040, 432], [-1900, 463], [-1750, 508], [-1600, 562], [-1444, 620], [-1257, 691], [-1042, 757], [-801, 824], [-560, 889], [-342, 945], [-100, 1003], [60, 1030], [200, 1046]]);

export default {
  id: 'k4', title: { de: 'Auf der Elbe' }, unter: { de: 'Ein Anzug, ein Koffer, viel Wasser' },
  teaser: { de: 'Tetzlaff will das Stadtfest kaufen. Käthe hat 26 PS und keine Lust auf Investoren.' },
  start: { x: ORTE.eck.x, z: ORTE.eck.z, heading: 0, hour: 6.7, weather: 'fog' },

  async run(s) {
    const w = werk(s), { ctx } = s, E = w.eck();

    /** Die echte MS Katharina liegt still am Anleger, solange die Geschichte sie braucht; weg = sie macht Platz für die Fahrt mit dir */
    const dampfer = (da) => { const { cruise: C, barge: B } = ctx.boats ?? {}; try { if (B?.ship) { B.paused = true; s.merke(() => { B.paused = false; }); } if (!C?.ship) { if (da) w.wagen('fahrgastschiff', DAMPFER.x, DAMPFER.z, DAMPFER.h); return; } const i = Math.max(0, C.stops.findIndex((q) => q.x < -1500)); C.goto(da ? i : 1 - i); C.paused = true; s.merke(() => { C.paused = false; }); } catch (e) { console.warn('[k4] Dampfer', e.message); } };

    await s.step('anruf', async () => {
      w.npc('kaethe', { ...E.o(0, 0, 1.2) }); s.swan({ ...E.o(-13, 9, 2), paper: true });
      await s.cut([
        { pos: [-1980, 14, 520], look: [-2150, 3, 400], bis: { pos: [-2060, 9, 500], look: [-2230, 3, 385] }, ms: 4600, name: '', text: 'Sechs Uhr vierzig. Die Elbe dampft. Irgendwo schwitzt ein Anzug.' },
        { pos: E.p(-7, 1.7, 5), look: E.p(0, 1.3, 0), ms: 2400 },
      ]);
      await s.approach('kaethe', 'Geh zu Käthe. Es riecht nach Kaffee.');
      await s.talk('kaethe', ['Na, Schlafmütze. Kaffee steht da. Der Löffel steht auch. Von alleine.', 'Dein Schnösel mit der App war heute schon auf. Um sechs. Mit Koffer.', 'Kein Mensch mit gutem Gewissen ist um sechs auf.'], { options: [
        { text: 'Du bist auch um sechs auf.', antwort: 'Ich hab Brötchen. Das ist was anderes. Brötchen sind ein Alibi.' },
        { text: 'Vielleicht joggt er nur?', antwort: 'Mit Koffer? Dann joggt er nach Hamburg.' }] });
      ctx.audio.play('chime', { rate: 1.4 }); s.objective('Dein Handy klingelt.'); await s.wait(.6);
      await w.rede([['rike', 'Rike Anker, MS Katharina. Bist du der Mensch, der das Papier sucht?'], ['rike', 'Hier unten in Kleinwittenberg lädt einer im Anzug einen Koffer in ein Motorboot.'], ['rike', 'Er trägt eine Schwimmweste. Über der Krawatte.']]);
      await s.talk('kaethe', ['KW. Kleinwittenberg! Und ich war bei Knackwurst.', 'Nimm die Schwalbe. Und fahr anständig. Also schnell. Aber anständig.']);
    });

    await s.step('zum_anleger', async (_, { versuch = 0 } = {}) => {
      const m = await moped(s, s.data.nebel ? {} : { ...w.abseits(E.o(-8, 6, 1.5)) }), start = { x: E.o(-8, 6).x, z: E.o(-8, 6).z };
      if (!s.data.nebel) { await w.hin(...E.l(-4, 3, 1.5)); await moped(s, { warten: true, text: 'Auf die Schwalbe (F).' }); w.funk('rike', 'Er pumpt gerade seinen Fender auf. Mit dem Mund. Du hast noch Zeit.'); s.objective('Fahr los, Richtung Kleinwittenberg.'); await s.until(() => s.player.vehicle === m && w.weit(start.x, start.z) > 48, { timeout: 75 }); s.data.nebel = true; s.sichern(); }
      // Die drei Kilometer Landstraße dazwischen erzählt ein Schnitt, die letzten elfhundert Meter gehören dir
      const q = vorZiel(s, start, KAI, 1100), b = w.wagen('motorboot', -2166, 401, -1.24, { color: '#b5392b' }), t = w.npc('tetzlaff', { x: -2168.4, z: 397.6, heading: -2.2, genau: true, y: s.y(-2168.4, 397.6), anim: 'kneel' }); w.stille(); await ctx.world.loadAround?.(KAI.x, KAI.z, 500);
      // Gegen die Uhr: In der Pflasterstraße hinunter zur Elbe parkten Autos genau in der Fahrspur, und an der Engstelle stand der Gegenverkehr. Heute früh nicht
      const V = ctx.traffic, dicht = V?.density, ruhe = [s.freieSpur(s.route(q, KAI, 'car'), true)]; if (V?.setDensity) { V.setDensity(.35); ruhe.push(s.merke(() => V.setDensity(dicht))); } if (V?.sperre) ruhe.push(s.merke(V.sperre({ x: -2390, z: 165, r: 80, sofort: true })));
      await weiter(s, m, q, { tempo: 12, schnitt: [{ pos: [-2181, 4.6, 380], look: [-2166, 1.6, 400], bis: { pos: [-2178.5, 3.6, 384], look: [-2166, 1.4, 400] }, ms: 4200, fov: 40, name: 'rike', text: versuch ? 'Er hat den Schlüssel wieder fallen lassen. Ins Wasser. Du hast noch mal Zeit.' : 'Fender ist drauf. Jetzt sucht er am Boot die Handbremse.' }] }); s.weg('tetzlaff'); void t;
      const ab = w.abschlepp(m, [['rike', 'Da treibt eine Schwalbe an mir vorbei. Ich hab sie dir wieder hingestellt.'], ['kaethe', 'Die Schwalbe kann nicht schwimmen. Ich hab’s auch mal probiert.']]), aus = w.rufe(KAI, [
        [620, 'rike', versuch ? 'Er angelt jetzt nach dem Schlüssel. Mit der Krawatte.' : 'Er fragt mich, ob das hier der Weg nach Hamburg ist. Ich hab gesagt: grundsätzlich ja.'],
        [250, 'rike', 'Er hat den Zündschlüssel gefunden. Jetzt hast du keine Zeit mehr.']]), uhr = s.frist(120 + 25 * versuch, 'Weg ist er. Er hat noch gewinkt. Rike sagt: mit beiden Händen.');
      await s.goto({ x: KAI.x + 6, z: KAI.z - 5, r: 13, label: 'Schiffsanleger', text: 'Zum Schiffsanleger, bevor er den Motor findet. Shift: flach machen.' }); uhr(); aus(); ab(); for (const f of ruhe) f(); b?.wegdamit?.();
    });

    await s.step('ablegen', async () => {
      await w.hin(KAI.x + 4, KAI.z - 3, Math.PI); dampfer(true);
      w.npc('rike', { x: KAI.x, z: KAI.z, heading: .4 }); const b = w.wagen('motorboot', -2166, 401, -1.24, { color: '#b5392b' }), t = w.npc('tetzlaff', { x: -2166, z: 401, y: 1.2, genau: true, heading: 1.4 });
      if (b) t.mitfahren(b, w.sitz(b, b.seat?.x)); const P = FLUCHT(), q = {}; let d = 16, v = 0; const aus = w.takt((dt) => { v = Math.min(17, v + dt * 5); d += v * dt; P.at(d, q); q.y = 0; if (b) w.fuehren(b, q, v, dt); if (d > 420) { aus(); b?.wegdamit?.(); } });
      w.ton('engine', { pos: { x: -2166, y: 1, z: 401 } });
      await s.cut([
        { pos: [-2181, 5.4, 377], look: [-2160, 1.4, 402], bis: { pos: [-2178, 5.2, 376], look: [-2060, 1.6, 430] }, ms: 3600, name: 'tetzlaff', text: 'Ich lege nicht ab! Ich verlagere den Firmensitz!' },
        { pos: s.p(KAI.x - 3, 1.8, KAI.z - 3), look: s.p(KAI.x, 1.5, KAI.z), ms: 2300, name: 'rike', text: 'So einer winkt beim Fliehen auch noch.' }]);
      await s.approach('rike', 'Sprich mit Rike.', { ruf: 'Hierher!' });
      await s.talk('rike', ['Mein Schiff ist lang und wendet wie der Kreistag.', 'Nimm das Beiboot. Es heißt Käthe. Frag nicht, wer da wen beleidigt hat.'], { options: [
        { text: 'Ich kann kein Boot fahren.', antwort: 'Vorne ist nass, hinten ist laut. Mehr ist das nicht.' },
        { text: 'Wo ist der Schlüssel?', antwort: 'Steckt. Ist die Elbe hier, nicht Berlin.' }] });
      await s.talk('rike', ['Er fährt flussauf, Richtung Brücke. Ich bleib am Funk.', 'Und wenn’s rumpelt: Das war ein Baum. Oder Politik.']);
      s.weg('tetzlaff');
    });

    await s.step('verfolgung', async () => {
      dampfer(true); const P = FLUCHT(), boot = await s.vehicle('motorboot', { x: BEIBOOT.x, z: BEIBOOT.z, heading: BEIBOOT.h, genau: true, warten: false, key: 'beiboot', color: '#f3ead6' });
      await s.fade(true); if (boot) { w.setze(boot, BEIBOOT); ctx.player.enter(boot); } await s.fade(false); w.musik('tense'); s.objective('Bleib an Tetzlaff dran. Akten und Baumstämme umfahren.');
      const r = await w.jagd({ pfad: P, boot, start: 0, vorsprung: 130, tempo: 16, schlingern: 9, fahrer: 'tetzlaff',
        treib: [[330, -14], [470, 18], [640, 2], [820, -20], [900, 12], [1080, -6], [1230, 22], [1390, -16], [1520, 6], [1690, -22], [1800, 15], [1950, -4], [2110, 20], [2230, -14]],
        wurf: { ab: .22, bis: .9, alle: 150 },
        rufe: [
          [.07, 'rike', 'Links kommt gleich die Hafeneinfahrt. Nicht reinfahren, da kommt man nur mit Papierkram wieder raus.'],
          [.17, 'tetzlaff', 'Ich fliehe nicht! Das ist eine Dienstreise!'],
          [.29, 'rike', 'Er wirft Ballast ab. Das sind Akten. Jede davon war mal ein Widerspruch.'],
          [.41, 'tetzlaff', 'Das ist mein Kielwasser! Privat!'],
          [.52, 'rike', 'Siehst du die Steinhaufen am Ufer? Buhnen. Die haben schon bessere Anzüge geschafft.'],
          [.64, 'tetzlaff', 'Können Sie bitte langsamer verfolgen? Mir wird schlecht!'],
          [.76, 'rike', 'Da vorn ist Elbe-Grand-Prix. Bojen, Boote, Bratwurst. Er fährt mitten rein.'],
          [.9, 'tetzlaff', 'Startnummer? Ja! Natürlich habe ich eine Startnummer!']],
        kisteText: ['Akte „Widerspruch, dritte Mahnung“ gerammt.', 'Das war ein Aktenordner. Buchstabe K.', 'Vorsicht, Umlaufmappe.', 'Volltreffer in die Ablage.'],
        holzText: ['Baumstamm. Er war zuerst da.', 'Treibholz. Rike hat es im Funk gehört.', 'Das war Politik.'],
        zurueck: [['rike', 'Boot ist das Trockene. Wasser ist das andere.'], ['rike', 'Ich hab dich rausgefischt. Das kostet dich einen Abwasch.']],
        abschleppen: [['rike', 'Ich hab dir eine Abkürzung gezeigt. Sprich nicht drüber, die steht in keiner Karte.'], ['rike', 'Schon wieder ein Stück geschenkt. Gas ist übrigens vorn. Da, wo du nicht drückst.'], ['rike', 'Ich zieh dich noch mal ran. Treiben ist auch eine Art zu reisen. Nur keine Verfolgung.'], ['rike', 'Er hat angehalten und nach dir gefragt. Mir war das unangenehm. Jetzt fahr.']] });
      w.musik(null); s.data.naehe = r.naehe; if (r.gegner) r.gegner.wegdamit?.(); s.weg('tetzlaff');
      await w.rede([['rike', 'Er versteckt sich im Starterfeld. In einer Regatta. Im Anzug.'], ['rike', 'Quer durch fährt da keiner, da fährt man mit. Regel ist Regel.'], ['rike', 'Der Letzte muss dem Ersten das Boot tragen. Mir reicht es, wenn du vor dem Anzug ankommst.']]);
      if (r.naehe > .75) s.reward({ money: 15, titel: 'Klette', text: 'Rike hat fürs Dranbleiben Trinkgeld gegeben' });
      await s.fade(true); await ctx.world.loadAround?.(BUHNE.x, BUHNE.z, 600); s.check(); if (ctx.player.vehicle) ctx.player.exit?.(true); ctx.player.teleport(BUHNE.x - 7, BUHNE.z - 3, -1.5); await s.fade(false); // an Land in der Bucht: mitten auf der Elbe ausgestiegen läge man im Wasser
    });

    await s.step('regatta', async () => { await s.game('bootsrennen', { medal: 0, wer: 'rike', verloren: 'Er war vor dir im Ziel. Im Anzug. Noch mal, das lassen wir so nicht stehen.', geschafft: 'Sauber durchs Ziel. Und der Anzug? Guck mal nach links.' }); });

    // ---- Am Ufer
    /** Sein Boot liegt mit dem Bug auf den Steinen, genau wie nach dem Aufprall */
    const liegt = () => { const v = s.fahrzeuge.get('gestrandet')?.v; if (!v) return; v.kinematic = true; v.enterable = false; v.pos.set(BUHNE.x + 12.2, w.wasser(BUHNE.x + 14, BUHNE.z + 13) + .45, BUHNE.z + 12.1); v.heading = 1.37; v.pitch = v.roll = .2; };
    /** Die Buhne: Steinreihe vom Ufer in den Fluss, der Kamm ein Stück über Wasser */
    let steine = null; const buhne = () => {
      liegt(); if (steine?.parent) return; const T = s.T, L = [], z = (n) => (Math.sin(n * 127.1) * 43758.5453 % 1 + 1) % 1, F = ['#7f7b72', '#8f8a7e', '#6c6961', '#9a9487'];
      for (let i = 0; i < 96; i++) { const u = z(i) * 19 - 1.5, quer = (z(i + 200) + z(i + 400) - 1) * 2, r = .42 + z(i + 600) * .42; L.push([new T.DodecahedronGeometry(r, 0).scale(1.15, .8, 1).rotateY(z(i + 800) * 6).rotateX(z(i + 900) * 1.4).translate(7.6 + u * .24 + quer, .34 - u * .025 - Math.abs(quer) * .42 - r * .35, 3.6 + u), F[i % 4]]); }
      steine = netz(L); w.stell(steine, BUHNE.x, BUHNE.z, 0, w.wasser(BUHNE.x + 14, BUHNE.z + 13));
    };
    /** Tetzlaff trifft sie. Zu sehen, nicht nur erzählt: von vorn heran, von der Seite drauf */
    const aufprall = async () => {
      const E0 = { x: BUHNE.x + 14, z: BUHNE.z + 13 }, P = new Pfad([[BUHNE.x + 120, BUHNE.z + 62], [BUHNE.x + 60, BUHNE.z + 36], [E0.x, E0.z], [E0.x - 13, E0.z - 6.5]]), dE = P.naechster(E0.x, E0.z).d, q = {}, V = 20; let d = Math.max(0, dE - 90), n = -1, von = null; P.at(d, q);
      const b = w.wagen('motorboot', q.x, q.z, q.h, { driver: 'npc', color: '#b5392b' }); if (!b) return; const t = w.npc('tetzlaff', { x: q.x, z: q.z, y: 1, genau: true }); t.mitfahren(b, w.sitz(b, b.seat?.x)); w.ton('engine', { pos: b.pos });
      const nass = (k) => (ctx.water ?? ctx.world.water)?.splash?.(b.pos.x - 2, w.wasser(E0.x, E0.z), b.pos.z - 1, k), aus = w.takt((dt) => {
        if (n < 0) { d = Math.min(P.laenge, d + V * dt); P.at(d, q); q.y = 0; w.fuehren(b, q, V, dt); if (b.pos.x > E0.x && d < P.laenge) return; n = 0; von = { x: b.pos.x, y: b.pos.y, z: b.pos.z, h: b.heading, p: b.pitch }; b.kinematic = true; w.ton('crash', { pos: b.pos }); w.ton('splash', { pos: b.pos }); nass(2.6); ctx.cam.shake?.(.7); w.papier(b.pos.x - 1.4, von.y + 1.6, b.pos.z - .7, 60, 6); }
        n += dt; const k = 1 - Math.exp(-n * 5.5), w2 = Math.exp(-n * 2.6) * Math.sin(n * 13); b.pos.set(von.x - Math.sin(von.h) * 1.9 * k, von.y + .42 * k + Math.max(0, Math.sin(Math.min(1, n / .55) * Math.PI)) * .5, von.z - Math.cos(von.h) * 1.9 * k); b.pitch = von.p + (.2 - von.p) * k + w2 * .14; b.roll = .2 * k + w2 * .12; b.heading = von.h + .26 * k; });
      await s.fade(false); const o = (x, h, z) => [E0.x + x, h, E0.z + z]; try { await s.cut([
        { pos: o(-9.6, 2.35, -4.2), look: o(24, 1.1, 12.4), bis: { pos: o(-8.6, 2.1, -3.8), look: o(14, 1.2, 7.4) }, ms: 3400, fov: 26, name: 'tetzlaff', text: 'Ich habe Vorfahrt! Ich bin ein Boot!' },
        { pos: o(7.4, 2.9, -10.6), look: o(-.6, 1.2, .2), ms: 2200, fov: 50, tun: () => { if (n < 0 && d < dE - 24) { d = dE - 24; P.at(d, q); w.setze(b, q); } } },
        { pos: o(4.6, 2.3, -7.6), look: o(-1.8, 1.5, -.6), hart: false, ms: 3500, fov: 46, name: 'rike', text: 'Das war die Buhne. Die hat noch nie jemandem Platz gemacht.' }]); } finally { aus(); }
      await s.fade(true); s.weg('tetzlaff'); b.wegdamit?.();
    };
    const strand = async () => {
      const k = koffer(true); w.stell(k, BUHNE.x + 3.2, BUHNE.z - .6, .5); k.name = 'aktenkoffer';
      const sx = BUHNE.x + 1.68, sz = BUHNE.z - 1.18, sy = s.y(sx, sz); w.stell(netz([[new s.T.DodecahedronGeometry(.5, 0).scale(1.15, .86, 1).rotateY(.7), '#8f8a7e']]), sx, sz, 0, sy + .04); s.collider({ type: 'circle', x: sx, z: sz, r: .42, y0: sy - .3, y1: sy + .42, kind: 'stein' }); /* darauf sitzt er */
      await s.vehicle('motorboot', { x: BUHNE.x + 14, z: BUHNE.z + 13, heading: 1.37, y: 1.05, genau: true, warten: false, key: 'gestrandet', color: '#b5392b' }); liegt();
      s.swan({ x: BUHNE.x - 24, z: BUHNE.z + 22, heading: -1, paper: true }); return k;
    };
    await s.step('koffer', async () => {
      await s.fade(true); if (ctx.player.vehicle) ctx.player.exit?.(true); await s.teleport(BUHNE.x - 7, BUHNE.z - 3, -1.5, { hart: true }); await s.hour(Math.min(11, Math.max(8.6, ctx.sky.hour))); /* nie zurück */ s.weather('clear'); buhne(); await aufprall();
      const k = await strand(), t = w.npc('tetzlaff', { x: BUHNE.x + 1.6, z: BUHNE.z - 1.2, heading: 1.4, anim: 'sit', genau: true }); await s.fade(false);
      await s.cut([
        { pos: s.p(BUHNE.x - 2.5, 2.4, BUHNE.z - 5.7), look: [BUHNE.x + 7.8, .6, BUHNE.z + 7.8], bis: { pos: s.p(BUHNE.x - 2, 2.2, BUHNE.z - 5), look: [BUHNE.x + 7.6, .7, BUHNE.z + 7.6] }, fov: 40, ms: 3200, name: 'tetzlaff', text: 'Die Elbe ist hier unerwartet … steinig.' },
        { pos: s.p(BUHNE.x - 1.6, 1.5, BUHNE.z + 2.6), look: s.p(BUHNE.x + 1.6, .9, BUHNE.z - 1.2), ms: 3400, name: 'tetzlaff', text: (s.data.naehe ?? 0) > .75 ? 'Sie waren so dicht dran, ich konnte Ihr Frühstück riechen.' : 'Ich hatte Sie abgehängt. Dann kam Deutschland.' }]);
      await s.approach('tetzlaff', 'Stell Tetzlaff zur Rede.');
      t.stelle({ x: BUHNE.x + 1, z: BUHNE.z - 1.3, heading: 1.4, anim: 'idle', genau: true });
      await s.talk('tetzlaff', ['Bevor Sie etwas sagen: Das ist alles völlig anders.', 'du: Was ist im Koffer?', 'Nichts. Geschäftliches. Luft.'], { options: [
        { text: 'Aufmachen.', antwort: 'Er ist schon auf. Er ist beim Aufprall aufgegangen. Wie ich.' },
        { text: 'Sieht nach viel Papier aus.', antwort: 'Papier ist ein großes Wort für so kleine Zettel.' }] });
      await s.use({ x: k.position.x, z: k.position.z, r: 2.6, label: 'In den Koffer schauen', text: 'Sieh nach, was im Koffer liegt.' });
      w.papier(k.position.x, k.position.y + .4, k.position.z, 40, 3); w.ton('whoosh'); 
      await s.cut([{ pos: [k.position.x - 1.1, k.position.y + 1.5, k.position.z + 1.3], look: [k.position.x, k.position.y + .15, k.position.z], bis: { pos: [k.position.x - .7, k.position.y + .95, k.position.z + .8], look: [k.position.x, k.position.y + .15, k.position.z] }, ms: 3400, fov: 38, name: 'du', text: 'Das sind … Parkscheine.' }]);
      await s.talk('tetzlaff', ['Viertausendeinhundertzwölf. Alle bezahlt. Alle ordnungsgemäß hinter die Scheibe gelegt.', 'du: Sie haben eine App, die Parksünden vergibt.', 'Und ich habe selbst noch nie falsch geparkt! Wissen Sie, was das mit der Marke macht?', 'Ich wollte sie verbrennen. Auf dem Wasser. Wegen Brandschutz.'], { options: [
        { text: 'Und die 96. These?', antwort: ['Welche These? Ich habe nur gehört, dass sie weg ist. Ich war erleichtert. Dann habe ich mich geschämt. Dann war es sechs Uhr.'] },
        { text: 'Sie sind ein Heuchler mit Quittung.', antwort: ['Das ist das Netteste, was man in Wittenberg zu mir gesagt hat.'] }] });
      await s.say('du', 'Er war’s nicht.'); 
    });

    await s.step('zettel', async () => {
      buhne(); await w.hin(BUHNE.x - 5, BUHNE.z - 3, -1.5, { max: 90 }); await w.rede([['tetzlaff', 'Der Wind! Meine Belege! Das ist Umweltverschmutzung mit Aktenzeichen!']]); w.papier(BUHNE.x + 3, 2.4, BUHNE.z, 50, 5); w.ton('wind', { vol: .6 });
      const L = [['Parkschein, 14.03., zwei Stunden. Er blieb nur eine.', -9, -9], ['Parkschein, Heiligabend. Er war einkaufen. Er hat gelöst.', -18, -15], ['Parkschein mit Zusatz: „War nur kurz“. Trotzdem bezahlt.', -30, -9], ['Parkschein vom eigenen Firmenparkplatz. Das tut schon weh.', -26, -27], ['Parkschein, gültig bis gestern. Der erste Makel.', -6, -26]];
      await s.collect(L.map(([text, x, z]) => ({ x: BUHNE.x + x, z: BUHNE.z + z, mesh: zettel(), text })), 'Sammle die fliegenden Parkscheine ein. Das hier ist schließlich ein Biosphärenreservat.', { zaehler: 'Parkscheine' });
      await s.collect([{ x: BUHNE.x - 17, z: BUHNE.z - 5, mesh: zettel('#e8dcb8'), label: 'Der da ist anders', text: 'Der hier hat einen Abdruck. Drei Zehen, dazwischen Haut. In Druckerfarbe.' }], 'Da liegt noch ein Zettel.', { zaehler: 'Seltsames' });
    });

    await s.step('abdruck', async () => {
      buhne(); await w.hin(BUHNE.x - 5, BUHNE.z - 5, -1.5, { max: 90 }); const b = w.npc('bolle', { x: BUHNE.x - 22, z: BUHNE.z - 30, heading: 2.6 }); b.hold(s.prop('broetchen'), 'right'); w.npc('tetzlaff', { x: BUHNE.x + 1.6, z: BUHNE.z - 1.2 });
      w.ton('siren', { vol: .15 }); w.funk('bolle', 'Polizei! Niemand bewegt sich! Ich auch gleich nicht mehr, ich bin gelaufen!'); await s.move('bolle', { x: BUHNE.x - 3, z: BUHNE.z - 5 }, { speed: 2.6, direkt: true });
      await s.approach('bolle', 'Zeig Bolle den Zettel mit dem Abdruck.');
      await s.talk('bolle', ['So. Wer hat hier was verbrochen, und hat jemand Senf?', 'du: Hier ist ein Abdruck auf dem Parkschein. In Druckerfarbe.', 'Zeig mal. Hm. Drei Zehen. Schwimmhaut.'], { options: [
        { text: 'Das ist ein Wasservogel.', antwort: 'Ein Vogel mit Tinte an den Füßen? Vögel schreiben nicht. Das ist ein Taucher. Mit kleinen Flossen.' },
        { text: 'Das ist ein sehr kleiner Taucher.', antwort: 'Endlich jemand, der mitdenkt. Ich schreib auf: Taucher, klein, linker Fuß.' }] });
      await w.rede([['tetzlaff', 'Ich möchte festhalten, dass meine Füße normal sind.'], ['bolle', 'Das entscheidet das Labor. Also ich. Nach dem Frühstück.']]);
      await s.talk('bolle', ['Papier ins Wasser werfen kostet fünfzig Euro.', 'tetzlaff: Kann man das … vergeben? Per App?', 'Nee. Per Überweisung.']);
      const m = s.martin; m?.zeig?.('stolz', 2); m?.fliege?.([{ x: BUHNE.x - 60, y: 9, z: BUHNE.z + 60 }, { x: BUHNE.x + 60, y: 16, z: BUHNE.z + 190 }], { weg: true }); 
      await s.say('du', 'Der Schwan da drüben hat doch auch Papier im Schnabel.'); await s.say('bolle', 'Der ist Stammgast. Der liest nur.');
    });

    await s.step('steuer', async () => {
      await w.rede([['rike', 'Hier Rike! Ich leg gleich da drüben an und nehm dich mit zurück.'], ['rike', 'Du steuerst. Ich mach Kaffee.']]);
      await s.fade(true); dampfer(false); s.weg('bolle'); s.weg('tetzlaff'); ctx.player.exit?.(true); const S = { x: -1840, z: 477, h: 1.29 }, schiff = await s.vehicle('fahrgastschiff', { x: S.x, z: S.z, heading: S.h, genau: true, warten: false, key: 'katharina' });
      await ctx.world.loadAround?.(S.x, S.z, 700); if (schiff) { w.setze(schiff, S); ctx.player.teleport(S.x, S.z, S.h, 3); ctx.player.enter(schiff); const r = w.npc('rike', { x: S.x, z: S.z, y: 3, genau: true }); r.mitfahren(schiff, w.sitz(schiff, (schiff.seat?.x ?? 0) + 1.1, -.2)); r.person.play('idle'); } else ctx.player.teleport(KAI.x + 120, KAI.z - 4, 1.4);
      await s.fade(false); w.musik('river'); s.toast('Schwer, breit, gutmütig. Früh bremsen. Früher.');
      const ziel = { x: -2236, z: 420 }, aus = w.rufe(ziel, [
        [385, 'rike', 'Siehst du, geht doch. Sie macht alles, was du willst. Nur später.'],
        [345, 'rike', 'Samstag ist Stadtfest. Luthers Hochzeit. Ganz Wittenberg in Verkleidung, und die Hälfte davon fährt auf meinem Schiff.'],
        [285, 'rike', 'Nur Käthe nicht. Die verkauft Würste, und um acht klappt sie den Laden zu und geht heim. Jedes Jahr.'],
        [215, 'du', 'Warum um acht?'],
        [195, 'rike', 'Musst du sie fragen. Ich hab’s einmal versucht. Ich hab ein Wurstbrot gekriegt und keine Antwort.'],
        [110, 'rike', 'So. Jetzt Gas weg. Ein Schiff hat keine Bremse, nur Hoffnung.']]), boje = { ...ziel, r: 38, label: 'Anleger', vehicle: schiff ? true : undefined, text: 'Steuere die MS Katharina zurück zum Anleger Kleinwittenberg.', ring: false };
      const bord = w.anBord(schiff, () => { const p = schiff.pos; return { x: p.x, y: p.y, z: p.z, h: schiff.heading }; }, [['rike', 'Über Bord ist die falsche Richtung.']]); await s.goto(boje); aus();
      s.objective('Langsam werden. Ganz langsam.'); await s.until(() => !schiff || Math.abs(schiff.speed ?? 0) < 2.4, { timeout: 14 }); bord(); w.stille(); w.ton('horn', { vol: .6, rate: .5 }); ctx.cam.shake?.(.2);
      await w.rede([['rike', 'Angelegt. Und der Anleger steht noch. Du bist eingestellt.']]);
    });

    await s.step('abend', async () => {
      w.musik(null); await s.fade(true); ctx.player.exit?.(true); await s.teleport(...E.l(-4, 3, -1.3), { hart: true }); await s.hour(18.4); w.npc('kaethe', { ...E.o(0, 0, 1.2) }); w.npc('philine', { ...E.o(-2.4, -1.6, 1.2) }); s.swan({ ...E.o(-15, 6, -1.4), paper: true }); await s.fade(false);
      await s.approach('kaethe', 'Berichte Käthe.');
      await s.talk('kaethe', ['Parkscheine. Der Mann wollte Parkscheine einäschern. Auf See.', 'philine: Dann hat jemand anders das Blatt. Und bis Samstag sind es noch drei Tage.', 'philine: Die Stadt hat die 96. These schon ins Festprogramm gedruckt. „Erstmals verlesen“. Ohne Blatt kein Höhepunkt.', 'Dann suchen wir weiter. Morgen.'], { options: [
        { text: 'Du hast „morgen“ gesagt, als täte es weh.', antwort: 'Mir tut das Knie weh. Iss dein Brötchen.' },
        { text: 'Wer hat denn sonst Tinte an den Füßen?', antwort: 'Jona. Aber der hat Schuhgröße 46 und hätte’s im selben Atemzug gestanden.' }] });
      s.reward({ money: 40, text: 'Bootspatent ehrenhalber und eine Tasse von der MS Katharina' });
    });
  },
};
