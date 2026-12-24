// Kapitel 6: Von oben. Turm der Schlosskirche, Fernrohr, Sprung mit Käthes Tischtüchern, dann im Doppeldecker einem Schwan hinterher.
import { werk, merk, nest, Pfad, ORTE } from '../kapitel-werkzeug.js';
import { moped, vorZiel, weiter } from '../story-fahrten.js';

const T = ORTE.turm, TUER = -.506;                             // Turmtür: Winkel um die Turmmitte (0 = Osten, positiv = Süden)
const VOR = { x: -396.4, z: -17.4 };                           // vor der Turmtür
const ZINNE = { x: -425.6, y: 41.2, z: 66.2 };                 // Südturm des Schlosses, Martins Aussichtspunkt
const BAHN = { x: -525.8, z: 1875.5, h: -.0672 };              // Anfang der Grasbahn, Flugplatz Elbwiese, Blick nach Norden auf den Turm
const HUETTE = { x: -472, z: 1797 };
const kreis = (x, z, y, r, n = 10) => Array.from({ length: n }, (_, i) => ({ x: x + Math.cos(i / n * 6.283) * r, y: y + Math.sin(i * 1.3) * 2, z: z + Math.sin(i / n * 6.283) * r }));
// Martins Runde: über die Elbe, am Turm vorbei, um die Stadtkirche, durch den Abend zur Elbbrücke, flussab zum Nest
const RUNDE = () => new Pfad([[-506, 1370, 42], [-486, 1120, 62], [-462, 800, 84], [-486, 380, 100], [-492, 20, 108], [-372, -190, 108], [-120, -214, 104], [120, -150, 98], [372, 40, 92], [566, 300, 84], [720, 610, 72], [742, 850, 58], [600, 992, 46], [270, 1066, 40], [20, 1024, 34], [-150, 1000, 27], [-262, 1012, 17]]);

export default {
  id: 'k6', title: { de: 'Von oben' }, unter: { de: 'Knapp 300 Stufen und ein Tischtuch' },
  teaser: { de: 'Der Schwan wohnt am Wasser. Das Wasser zieht gerade bei ihm ein.' },
  start: { x: -354, z: -22, heading: 1.5, hour: 8.5, weather: 'clear' },

  async run(s) {
    const w = werk(s), { ctx } = s, E = w.eck(), oben = (a, r = 4.3) => ({ x: T.x + Math.cos(a) * r, z: T.z + Math.sin(a) * r });
    /** Boden der Türmerstube, falls das Wahrzeichen (noch) keinen hat */
    const stube = async () => { const L = ctx.landmarks?.byId?.schlosskirche; if (L && !L.built) await Promise.race([ctx.landmarks.whenBuilt('schlosskirche'), new Promise((r) => setTimeout(r, s.auto ? 300 : 6000))]); const g = ctx.world.ground(T.x + 4, T.z, T.plattform + 1.5, .3); if (g.kind === 'terrain' || Math.abs(g.y - T.plattform) > 3) s.collider({ type: 'circle', x: T.x, z: T.z, r: 6.2, y0: T.plattform - 1, y1: T.plattform, walkable: true, kind: 'turm' }); };

    /** Doppeldecker in die Luft setzen, mit Fahrt */
    let imFlug = false; const heben = (v, x, z, y, h = BAHN.h) => { w.setze(v, { x, y, z, h }); if (!v.place) { v.vel?.set(-Math.sin(h) * 36, 0, -Math.cos(h) * 36); v.object3d.rotation.set(0, h, 0); } if (v.controls) v.controls.throttle = .8; };
    /** Käthes Doppeldecker ist der, der ohnehin am Platz steht */
    const rolf = () => { const v = ctx.aircraft?.fleet?.doppeldecker; if (!v || v.removed || s.fahrzeuge.has('rolf')) return; s.fahrzeuge.set('rolf', { v, type: 'doppeldecker', o: {} }); v.eject = false; s.merke(() => { s.fahrzeuge.delete('rolf'); v.eject = true; v.home = { x: -518.2, z: 1851.9, h: BAHN.h }; }); };

    await s.step('muenze', async () => {
      w.npc('philine', { x: VOR.x + 2.2, z: VOR.z - 2.6, heading: -1.4 }).hold(s.prop('buch'), 'left'); w.npc('bolle', { x: VOR.x + 5, z: VOR.z - .6, heading: 1.2 }).hold(s.prop('broetchen'), 'right'); const te = w.npc('tetzlaff', { x: VOR.x + .4, z: VOR.z - .2, heading: 1.1 }); s.swan({ x: -372, z: -44, heading: 1.8, paper: true });
      await s.cut([
        { pos: s.p(-338, 2.4, -28.5), look: [-404, 46, -12], bis: { pos: s.p(-350.5, 2.6, -27), look: [-406, 70, -11] }, ms: 4600, fov: 58, name: '', text: 'Halb neun. Der Turm steht noch. Er sieht heute länger aus.' },
        { pos: s.p(VOR.x + 7.5, 1.7, VOR.z - 5), look: s.p(VOR.x + 1, 1.5, VOR.z - .5), ms: 3000, name: 'tetzlaff', text: 'Ich habe die App. Ich halte die App dran. Es reagiert nicht auf die App.', anim: 'phone' }]);
      await s.approach('philine', 'Philine wartet an der Turmtür.', { ruf: 'Hier drüben!' });
      await s.talk('philine', ['Guten Morgen. 88 Meter, knapp 300 Stufen, kein Fahrstuhl.', 'du: Warum kein Fahrstuhl?', 'Weil 1892 noch niemand gefragt hat. Und ein Drehkreuz, das nur Wertmünzen nimmt.', 'tetzlaff: Ich biete ihm gerade eine Partnerschaft an.', ['bolle', 'Ich hab noch eine Einkaufswagenmünze.']], { options: [
        { text: 'Geht die denn?', antwort: [['bolle', 'Die geht überall. Damit hab ich schon mal ein Ruderboot gemietet.']] },
        { text: 'Ist das nicht Betrug?', antwort: [['bolle', 'Das ist Amtshilfe. Betrug ist, wenn’s einer merkt.']] }] });
      const wort = ['Klemmt.', 'Klemmt anders.', 'Klonk.']; await s.use({ x: VOR.x - 2, z: VOR.z + 1.2, r: 3.4, label: 'Münze einwerfen', mal: 3, text: 'Überzeuge das Drehkreuz.', bei: (n) => { w.ton('metal', { rate: .8 + n * .15 }); w.funk('du', wort[n - 1], { ms: 1000 }); } });
      await w.ausgeredet(4); te.play('sad'); await w.rede([['tetzlaff', 'Eine Blechmünze. Und ich habe dreißig Leute in der Entwicklung.'], ['bolle', 'Ich bleib unten. Einer muss ja hochgucken.'], ['philine', 'Nach dir. Ich bin direkt hinter dir. Also emotional.']]);
    });

    await s.step('aufstieg', async () => {
      w.stille(); await s.fade(true); s.weg('philine'); await Promise.race([ctx.landmarks?.whenBuilt?.('schlosskirche'), s.wait(8)]); const m = s.martin ?? s.swan({ x: VOR.x + 20, z: VOR.z - 20, paper: true }); let flug = 0;
      const lauf = w.treppe({ huelle: 'schlosskirche', x: T.x, z: T.z, y0: T.boden, y1: T.plattform, von: TUER, text: 'Steig den Turm hinauf. Einfach weitergehen, er hört irgendwann auf.', fenster: [.13, .27, .4, .53, .66, .79, .91],
        rufe: [
          [.05, 'philine', 'Geh ruhig vor! Ich zähle mit. Zehn. Elf. Elf.'],
          [.17, 'philine', 'Wusstest du, dass der Turm 1760 gebrannt hat? Heute … brennt … nur meine Lunge.'],
          [.31, 'navi', 'Käthe hier. Bist du schon oben? Ich seh dich gar nicht. Wink mal.'],
          [.45, 'du', 'Da war was am Fenster. Was Weißes.'],
          [.55, 'philine', 'Was? Ich sehe hier nur … Stufe.'],
          [.68, 'philine', 'Ich mache kurz … ein Kapitel Pause. Es ist ein langes Kapitel.'],
          [.82, 'navi', 'Rolf hat das mal in vier Minuten geschafft. Mit Bierkasten.'],
          [.93, 'du', 'Luft. Ich seh Luft.']],
        bei: (u, st) => { if (flug < 1 && u > .36) { flug = 1; const p = st.wo(.53), P = kreis(T.x, T.z, p.y + 1.3, 11.5, 14); m.setze({ x: P[0].x, z: P[0].z, y: P[0].y, mode: 'fliegen', paper: true }); m.fliege(P, { speed: 9.5, loop: true }); } else if (flug === 1 && u > .74) { flug = 2; m.fliege([{ x: -418, y: 55, z: 20 }, { x: ZINNE.x, y: ZINNE.y + 6, z: ZINNE.z - 8 }], { speed: 12, weg: true }); } } });
      await s.fade(false); const st = await lauf; w.stille(); await s.fade(true); st.weg(); await stube(); const p = oben(-1.1); ctx.player.teleport(p.x, p.z, -.4, T.plattform + .1); if (ctx.cam) ctx.cam.yaw = -.9; await s.fade(false);
    });

    await s.step('fernrohr', async () => {
      await stube(); const p = oben(-1.1); if (ctx.player.pos.y < T.plattform - 3 || w.weit(T.x, T.z) > 9) { ctx.player.exit?.(true); await ctx.world.loadAround?.(T.x, T.z, 500); ctx.player.teleport(p.x, p.z, -.4, T.plattform + .1); }
      const q = oben(-.45, 4.6); w.npc('philine', { ...q, y: T.plattform, genau: true, heading: 1.2, anim: 'lean' });
      await s.cut([{ pos: [T.x + 24, 66, T.z - 20], look: [T.x, 60, T.z], bis: { pos: [T.x + 34, 74, T.z + 10], look: [T.x - 60, 20, T.z + 260] }, ms: 5200, fov: 60, name: 'philine', text: 'Schön … hier. Sag nichts. Ich … genieße … die Aussicht. Mit geschlossenen Augen.' }]);
      await s.talk('philine', ['So. Da steht das Fernrohr. Nimmt keine Münzen, nur Geduld.', 'Wir suchen etwas Weißes, das fliegen kann. Alles andere gucken wir uns privat an.']);
      // was man sonst noch Weißes findet
      const la = new w.THREE.Group(), stoff = new w.THREE.MeshStandardMaterial({ color: '#f7f4ec', side: w.THREE.DoubleSide, roughness: .9 }), holz = new w.THREE.MeshStandardMaterial({ color: '#7a5a3a' }); for (const x of [-5, 0, 5]) { const a = new w.THREE.Mesh(new w.THREE.CylinderGeometry(.05, .06, 2.4, 6).translate(x, 1.2, 0), holz); la.add(a); } const tuch = [-3.7, -1.4, 1.5, 3.8].map((x) => { const a = new w.THREE.Mesh(new w.THREE.PlaneGeometry(1.9, 1.7, 6, 4).translate(0, -.85, 0), stoff); a.position.set(x, 2.25, 0); a.castShadow = true; la.add(a); return a; }); w.stell(la, -468, 22, .5); w.takt(() => { tuch.forEach((a, i) => { a.rotation.x = .18 + Math.sin(ctx.time.now * 1.8 + i) * .22; }); });
      const b = w.npc('bolle', { x: -374, z: -24, heading: 1.4 }); b.hold(s.prop('blatt'), 'right'); b.play('wave'); const m = s.swan({ x: ZINNE.x, z: ZINNE.z, y: ZINNE.y, heading: 1.6, mode: 'gehen', haltung: 'stolz', paper: true }), schiff = ctx.boats?.cruise?.ship;
      await w.fernrohr({ von: { x: T.x, y: 59.7, z: T.z }, radius: 7.9, blick: -1.9, stufen: [
        { auftrag: 'Zum Üben: Such die Stadtkirche. Zwei Türme, dazwischen eine kleine Brücke.', ziele: [{ x: 91, y: 56, z: -19, r: 2.4, treffer: true, name: 'Stadtkirche', text: [['navi', 'Siehst du mich? Ich wink vom Stand!'], ['du', 'Ich seh die Kirche.'], ['navi', 'Dann siehst du mich fast.']] }] },
        { auftrag: 'Jetzt die Elbe. Südosten, bei der großen Brücke.', ziele: [{ x: 575, y: 9, z: 960, r: 1.8, treffer: true, name: 'Elbbrücke', text: [['philine', 'Das Wasser steht höher als gestern.'], ['du', 'Viel höher?'], ['philine', 'Eine Handbreit. Das ist nicht viel. Außer sie macht das jeden Tag.']] }] },
        { auftrag: 'Und nun: was Weißes, das fliegen kann. Fang beim Schloss an.', ziele: [
          { x: -468, y: 7.4, z: 22, r: 2.6, name: 'Wäsche', text: [['philine', 'Das sind Bettlaken. Die fliegen nur bei Westwind.']] },
          { x: -374, y: 8.4, z: -24, r: 2.2, name: 'Bolle', text: [['bolle', 'Ich winke! Siehst du mich? Das ist die Serviette!']] },
          ...(schiff ? [{ wo: () => ({ x: schiff.pos.x, y: schiff.pos.y + 3, z: schiff.pos.z }), r: 1.4, name: 'MS Katharina', text: [['rike', 'Falls ihr mich meint: Ich bin noch nie geflogen. Einmal fast.']] }] : []),
          { wo: () => ({ x: m.x, y: m.pos.y + .7, z: m.z }), r: 1.5, treffer: true, name: 'Oha', text: [
            ['du', 'Auf dem Schlossturm. Weiß. Federn. Und ein Blatt im Schnabel.'], ['philine', 'Gib mal her. … Das ist ein Schwan.'],
            ...(merk(ctx, 'schwan') ? [['du', 'Hab ich gestern gesagt.'], ['philine', 'Ja. Es war gestern albern, und es ist heute albern. Nur jetzt stimmt es auch noch.']] : [['du', 'Also kein Kind im Bettlaken.'], ['philine', 'Ich streiche: Kind, Laken, Taucher, Gespenst. Meine Liste war länger als mein Leben.']]),
            ['philine', 'Fünfhundert Jahre Forschung. Und dann ein Vogel.']],
            danach: async (z, zu) => { m.fliege([{ x: -440, y: 52, z: 96 }, { x: -470, y: 48, z: 210 }, { x: -500, y: 44, z: 420 }, { x: -505, y: 44, z: 800 }], { speed: 21, weg: true }); let n = 0; w.funk('philine', 'Er fliegt! Dran bleiben! Nach Süden, über die Elbe!'); await s.pending((ok) => w.takt((dt) => { n += dt; zu({ x: m.x, y: m.pos.y + .6, z: m.z }); z.fov += (5 + n * 1.2 - z.fov) * Math.min(1, dt * 2); if (n > 6) ok(); }), (ok) => ok()); } }] }] });
    });

    await s.step('sprung', async () => {
      await stube(); const p = oben(-1.1); if (ctx.player.pos.y < T.plattform - 3) { await ctx.world.loadAround?.(T.x, T.z, 500); ctx.player.teleport(p.x, p.z, -.4, T.plattform + .1); } w.npc('philine', { ...oben(-.45, 4.6), y: T.plattform, genau: true, heading: 1.2 });
      await s.talk('philine', ['Die Treppe runter dauert acht Minuten. Bei mir eine Woche. Dann ist er in Hamburg.', ['navi', 'Käthe hier. Hinter der Tür hängt ein Sack. Da sind meine alten Tischtücher drin. Zusammengenäht.'], 'du: Wofür?', ['navi', 'Zum Fliegen.']], { options: [
        { text: 'Wer näht denn so was?', antwort: [['navi', 'Zwei, die mal sehr jung waren. Arme breit und an was Schönes denken.']] },
        { text: 'Ist das geprüft?', antwort: [['navi', 'Einmal. Hat gehalten. Der Pflaumenbaum nicht.']] }] });
      await w.rede([['philine', 'Ich möchte wissenschaftlich festhalten, dass ich dagegen bin.'], ['philine', 'Aber die Naht ist gut.']]);
      await s.game('turmsprung', { medal: 0, wer: 'navi', verloren: 'Macht nichts. Die Wäsche hing schon schlimmer. Noch mal, die Naht hält.', geschafft: 'Ich hab dich fliegen sehen! Der halbe Markt hat den Kuchen fallen lassen!' });
    });

    await s.step('flugplatz', async () => {
      const KOPF = { x: 136, z: 1449 }, WIESE = [[136, 1449], [60, 1484], [36, 1540], [-24, 1546], [-84, 1534], [-144, 1543], [-204, 1534], [-264, 1592], [-324, 1652], [-384, 1712], [-444, 1772], [HUETTE.x, HUETTE.z]], start = E.o(-8, 5, 1.3); let m = null, t = null;
      const martin = () => s.swan({ x: -480, z: 1700, y: 46, mode: 'fliegen', paper: true }).fliege(kreis(-480, 1690, 46, 60), { speed: 12, loop: true });
      if (!s.data.bruecke) {
        await s.fade(true); ctx.player.exit?.(true); await s.teleport(start.x, start.z, start.heading, { hart: true }); await s.hour(15.4); s.weather('cloudy'); s.weg('philine'); s.weg('bolle'); t = w.npc('tetzlaff', { ...E.o(-12, 6.4, -1.2) }); await s.vehicle('sportwagen', { ...w.abseits(E.o(-15, 10, 1.4)), warten: false, key: 'flunder', color: '#b5392b' }); m = await moped(s, { ...w.abseits(E.o(-6, 8, 1.5)) }); martin(); await s.fade(false);
        await s.approach('tetzlaff', 'Tetzlaff steht neben seinem Wagen und hält dir die Tür auf. Freiwillig.');
        await s.talk('tetzlaff', ['Sie sind heute Vormittag an meinem Büro vorbeigeflogen. In einem Tischtuch.', 'Seitdem suche ich den Schwan. Jetzt hat ihn Kamera 38: Er kreist über dem Flugplatz. Darunter Frau Bornemann, die ein Flugzeug mit dem Fuß tritt.', 'Mein Wagen steht bereit. Er installiert gerade ein Update. Noch vierzig Minuten.', 'du: Meine Schwalbe hat kein Update.', 'Das ist ein Mofa.'], { options: [
          { text: 'Das ist eine Schwalbe. Rauf da.', antwort: ['Und wo schnalle ich mich an?', 'du: An mir.'] },
          { text: 'Dann warte hier. Vierzig Minuten.', antwort: ['… Ich setze mich hinten drauf. Das bleibt unter uns. Und meinem Anwalt.'] }] }); t.lookAt(null);
        await moped(s, { warten: true, text: 'Auf die Schwalbe (F). Tetzlaff will mit.' }); if (m) t.mitfahren(m); w.funk('tetzlaff', 'Es gibt keine Rückenlehne. Wo ist die Rückenlehne?'); s.objective('Fahr los, zur Elbbrücke.'); await s.until(() => s.player.vehicle === m && w.weit(start.x, start.z) > 52, { timeout: 75 }); s.data.bruecke = true; s.sichern();
      } else { await s.hour(Math.max(15.7, ctx.sky.hour)); s.weather('cloudy'); /* nach einem Fehlversuch stünde sonst der Vormittag am Himmel */ m = await moped(s); t = w.npc('tetzlaff', { x: s.pos.x + 1.4, z: s.pos.z + 1 }); martin(); }
      const tr = w.trail(WIESE); w.stille(); await weiter(s, m, vorZiel(s, start, KOPF, 1180), { tempo: 15, schnitt: [{ pos: [505, 24, 700], look: [560, 14, 860], bis: { pos: [520, 19, 760], look: [545, 13, 960] }, ms: 4000, fov: 50, name: 'tetzlaff', text: 'Ich habe eine Fliege verschluckt. Sie war regional.' }] }); if (m) t.mitfahren(m); w.musik('race');
      const ab = w.abschlepp(m, [['tetzlaff', 'Wir waren kurz ein U-Boot. Ich habe das nicht gebucht.'], ['tetzlaff', 'Mein Anzug hat jetzt Fische.']]), aus = w.rufe(HUETTE, [[1250, 'tetzlaff', 'Schneller! Nein! Langsamer! Nein! Was sagt man da?'], [960, 'tetzlaff', 'Ist das normal, dass das Wasser so nah an der Wiese steht?'], [430, 'tetzlaff', 'Das ist keine Straße. Das ist Gras. Mein Rücken kennt kein Gras.'], [190, 'tetzlaff', 'Er kennt es jetzt.']]), uhr = s.frist(150, 'Martin hat noch eine Ehrenrunde gedreht. Dann war ihm langweilig.');
      await s.goto({ ...KOPF, r: 24, vehicle: true, label: 'Brückenkopf', text: 'Über die Elbbrücke, dann am Brückenkopf rechts ab. Martin kreist nicht ewig.' }); w.funk('tetzlaff', 'Da stecken rote Fähnchen in der Wiese. Frau Bornemann hat ausgeflaggt. Für uns. Ich bin gerührt und besorgt.');
      await s.goto({ x: HUETTE.x, z: HUETTE.z, r: 34, vehicle: true, label: 'Flugplatz Elbwiese', text: 'Folge den roten Fähnchen über die Wiese zum Flugplatz.' }); uhr(); tr(); aus(); ab(); w.stille(); w.musik(null); await s.say('tetzlaff', 'Noch mal. Also: Nie wieder. Aber: noch mal.'); await s.fade(true); t.mitfahren(null);
    });

    await s.step('doppeldecker', async () => {
      s.dunkel || await s.fade(true); ctx.player.exit?.(true); await s.teleport(BAHN.x + 9, BAHN.z + 1, 1.3, { hart: true }); await s.hour(Math.max(16.6, ctx.sky.hour)); w.npc('tetzlaff', { x: BAHN.x + 14, z: BAHN.z - 4, heading: 1.2 }); rolf();
      const v = await s.vehicle('doppeldecker', { x: BAHN.x, z: BAHN.z, heading: BAHN.h, genau: true, warten: false, key: 'rolf', color: '#b5392b' }), k = w.npc('kaethe', { x: BAHN.x + 4.6, z: BAHN.z - 2.4, heading: -1.2, hat: 'pilot' });
      const m = s.swan({ x: -470, z: 1720, y: 38, mode: 'fliegen', paper: true }); m.fliege(kreis(-500, 1700, 40, 52), { speed: 12, loop: true }); await s.fade(false);
      await s.cut([{ pos: s.p(BAHN.x + 11, 1.5, BAHN.z - 9), look: s.p(BAHN.x + 1, 1.7, BAHN.z), bis: { pos: s.p(BAHN.x + 8, 1.6, BAHN.z - 6), look: s.p(BAHN.x + 2, 1.7, BAHN.z - 1) }, ms: 3600, name: 'kaethe', text: 'Anspringen sollst du, nicht nachdenken!', tun: () => k.play('kick', { once: true }) }]);
      await s.approach('kaethe', 'Geh zu Käthe. Sie trägt eine Fliegerbrille.');
      await s.talk('kaethe', ['Da bist du ja. Tischtuch noch ganz?', 'du: Fast.', 'Das hier ist Rolf.', 'du: Da steht „Rote Katharina“ dran.', 'Das ist der Künstlername.'], { options: [
        { text: 'Wer ist Rolf?', antwort: ['Das Flugzeug.', '…', 'Steig ein, bevor ich’s mir anders überlege.'] },
        { text: 'Kannst du fliegen?', antwort: ['Nee. Du. Ich sitz vorne und schimpfe. Das ist der wichtigere Platz.'] }] });
      await s.talk('kaethe', ['Gas rein, geradeaus, und warten, bis das Gras aufhört zu rumpeln. Dann ziehen.', 'Der Schwan wartet da drüben. Das ist kein Dieb. Das ist ein Angeber.', 'tetzlaff: Ich komme nicht mit. Ich habe unten noch … Boden.']);
      if (!v) { await w.rede([['kaethe', 'Er will nicht. Dann gucken wir eben von hier.']]); return; }
      await s.vehicle('doppeldecker', { label: 'Rolf', text: 'Steig in den Doppeldecker.', key: 'rolf' }); k.mitfahren(v, w.sitz(v, 0, -1.15));
      s.objective('Vollgas nach Norden. Zieh hoch, wenn Rolf schnell genug ist.'); w.funk('kaethe', 'Rolf mag keinen Seitenwind und keine Diskussionen.'); const hoch = await w.flug(v, (a, h) => ctx.player.vehicle === a && h > 16, { sek: 70, hilf: () => heben(v, -500, 1500, 60) }); if (!hoch) { await s.fade(true); if (ctx.player.vehicle !== v) { ctx.player.exit?.(true); ctx.player.enter(v); } heben(v, -500, 1500, 60); await s.fade(false); w.funk('kaethe', 'Ich hab mal kurz am Knüppel gezogen. Sag’s keinem, ich hab keinen Schein.'); }
    });

    await s.step('luftspur', async () => {
      let v = ctx.player.vehicle; const P = RUNDE(), q = {}; rolf(); if (!v || v.type !== 'doppeldecker') { v = await s.vehicle('doppeldecker', { x: -506, z: 1480, y: 60, heading: BAHN.h, genau: true, warten: false, key: 'rolf', color: '#b5392b' }); if (v) { await s.fade(true); heben(v, -506, 1480, 60); ctx.player.enter(v); await s.fade(false); } }
      const N = nest(); w.stell(N, ORTE.nest.x, ORTE.nest.z, .4);
      if (!v) { const m = s.swan({ x: -506, z: 1370, y: 42, mode: 'fliegen', paper: true }); m.fliege([{ x: -400, y: 40, z: 1200 }, { x: ORTE.nest.x, y: 9, z: ORTE.nest.z + 14 }], { speed: 26 }); await s.cut([{ pos: [-540, 14, 1420], look: [-400, 34, 1180], bis: { pos: [-420, 26, 1180], look: [ORTE.nest.x, 5, ORTE.nest.z] }, ms: 6000, name: 'kaethe', text: 'Da ist er. Und da ist … ach du liebes bisschen.' }]); return; }
      w.musik('race'); s.objective('Bleib Martin auf den Fersen. Flieg durch die Federn.'); const k = s.figuren.get('kaethe') ?? w.npc('kaethe', { x: v.pos.x, z: v.pos.z, hat: 'pilot' }); if (!k.sitz) k.mitfahren(v, w.sitz(v, 0, -1.15));
      v.eject = false; let ich = 0; const bord = w.takt(() => { ich = Math.max(ich, P.naechster(v.pos.x, v.pos.z, ich, 400).d); P.at(Math.max(0, ich - 40), q); v.home = { x: q.x, z: q.z, h: q.h, y: q.y + 22 }; }), an = w.anBord(v, () => { P.at(Math.max(0, ich - 60), q); return { x: q.x, y: q.y + 26, z: q.z, h: q.h }; }, [['kaethe', 'Aussteigen kannst du unten!'], ['kaethe', 'Rolf hat das nicht gemerkt. Wir sagen’s ihm nicht.']], (a) => { a.controls && (a.controls.throttle = .8); });
      const r = await w.luftspur({ pfad: P, tempo: 27, federn: 16, vorsprung: 170, rufe: [
        [.05, 'kaethe', 'Hinterher! Und nicht so zappeln, ich hab Kaffee dabei!'],
        [.16, 'kaethe', 'Da unten ist die Elbe. Die ist breiter als heute Morgen. Das gefällt mir nicht.'],
        [.28, 'kaethe', 'Turm! TURM! … Danke.'],
        [.38, 'bolle', 'Luftraum, hier Bolle. Ihr fliegt über mein Abendbrot.'],
        [.47, 'kaethe', 'Guck, mein Stand. Da steht einer an. Der soll warten.'],
        [.58, 'philine', 'Philine hier! Ich bin auf Stufe hundertvierzig! Abwärts! Seht ihr das Blatt?'],
        [.68, 'kaethe', 'Von hier oben sieht die Stadt aus wie aufgeräumt. Wenn man’s nicht besser wüsste.'],
        [.78, 'kaethe', 'Er dreht zur Elbe. Er geht runter. Ich glaub, der wohnt da.'],
        [.9, 'kaethe', 'Langsam jetzt. Langsam. Auch Schwäne parken.']] }); bord(); an(); w.musik(null);
      s.data.federn = r.federn; const m = r.martin; m.fliege([{ x: ORTE.nest.x - 6, y: 9, z: ORTE.nest.z - 8 }, { x: ORTE.nest.x + 1, y: 5.6, z: ORTE.nest.z }], { speed: 12, danach: 'gehen' });
      await w.rede([['du', 'Da! Auf der Buhne! Ein Nest!'], ['kaethe', 'Und was für eins. Da ist ja das halbe Rathaus drin verbaut.']]); if (r.federn >= r.von * .7) s.reward({ money: 30, titel: 'Federführend', text: `${r.federn} Federn aus der Luft gesammelt` }); imFlug = true;
    });

    await s.step('landung', async (_, { versuch } = {}) => {
      rolf(); let v = ctx.player.vehicle; if (!imFlug || versuch || v?.type !== 'doppeldecker') { /* fortgesetzt: der gespeicherte Platz liegt über der Elbe, ohne Fahrt fiele Rolf ins Wasser */ v = await s.vehicle('doppeldecker', { x: BAHN.x, z: BAHN.z, heading: BAHN.h, genau: true, warten: false, key: 'rolf', color: '#b5392b' }); if (v) { await s.fade(true); heben(v, -300, 900, 70, 2.86); if (ctx.player.vehicle !== v) { ctx.player.exit?.(true); ctx.player.enter(v); } const k = s.figuren.get('kaethe') ?? w.npc('kaethe', { x: v.pos.x, z: v.pos.z, hat: 'pilot' }); if (!k.sitz) k.mitfahren(v, w.sitz(v, 0, -1.15)); await s.fade(false); } }
      if (!ctx.scene.getObjectByName?.('nest6')) { const N = nest(); N.name = 'nest6'; w.stell(N, ORTE.nest.x, ORTE.nest.z, .4); } s.weather('rain'); w.ton('thunder', { vol: .5 });
      await w.rede([['kaethe', 'Mit dem Flugzeug kommen wir da nicht ran. Und guck mal nach Westen.'], ['kaethe', 'Die Wolke da meint uns persönlich. Runter mit uns.']]);
      if (v?.type === 'doppeldecker') {
        s.objective('Lande auf der Grasbahn am Flugplatz. Oder auf irgendwas mit Gras.'); w.marke('platz', { x: -510, y: 6, z: 1640, label: 'Flugplatz', color: '#d9a441' }); ctx.map?.setRoute?.(-510, 1640, { label: 'Flugplatz' }); let raus = 0, bruch = false; v.eject = false; v.home = { x: BAHN.x, z: BAHN.z, h: BAHN.h }; const ohr = s.merke(ctx.bus.on('aircraft:crash', (e) => { if (e.v === v) bruch = true; })); const lv = w.rufe({ x: -510, z: 1640 }, [[560, 'kaethe', 'Gas raus. Noch mehr raus. Und jetzt so tun, als wär’s Absicht.'], [240, 'kaethe', 'Nase ein bisschen hoch. Wie eine Dame beim Umsteigen.']]);
        const gut = await w.flug(v, (a, h) => { const p = ctx.player; raus = p.vehicle === a ? 0 : raus + 1; return p.vehicle === a ? !a.airborne && !a.wrack && h < 3.4 && Math.abs(a.speed ?? 0) < 5 && !(ctx.world.waterDepth(a.pos.x, a.pos.z) > .4) : raus > 240; }, { sek: 170 }); lv(); w.marke('platz', null); ohr(); ctx.map?.clearRoute?.();
        w.stille(); if (ctx.player.vehicle === v && gut && !bruch) await w.rede([['kaethe', 'Alle Räder dran. Rolf ist stolz auf dich. Ich auch, aber leiser.']]); else await w.rede([['kaethe', gut ? 'Unten ist unten. Den Rest machen wir mit Leim.' : 'So. Jetzt lande ich. Augen zu, hab ich auch.']]);
      }
      await s.fade(true); ctx.player.exit?.(true); await s.teleport(HUETTE.x - 6, HUETTE.z - 8, .1, { hart: true }); await s.hour(Math.min(19.4, Math.max(18.7, ctx.sky.hour))); s.weather('storm'); const vv = s.fahrzeuge.get('rolf')?.v; if (vv) { w.setze(vv, { x: -490, z: 1816, h: 1.2 }); if (vv.controls) vv.controls.throttle = 0; }
      const k = w.npc('kaethe', { x: HUETTE.x - 7.5, z: HUETTE.z - 11, heading: .1 }); w.npc('tetzlaff', { x: HUETTE.x - 3, z: HUETTE.z - 11.6, heading: .3 }); w.npc('philine', { x: HUETTE.x - 1.6, z: HUETTE.z - 10, heading: .5, anim: 'lean' }); await s.fade(false);
      await s.approach('kaethe', 'Käthe steht im Regen und schaut zur Elbe.');
      await s.talk('kaethe', ['philine: Pegel plus sechzig seit heute früh. Und in Böhmen regnet es seit gestern. Das kommt alles hier vorbei.', 'tetzlaff: Meine App sagt: Überflutungswahrscheinlichkeit „spannend“.', 'du: Käthe?', '…', 'So hat das damals auch ausgesehen.', 'du: Wann damals?', 'Vor dem Fest.'], { options: [
        { text: 'Welches Fest?', antwort: ['Komm. Es gibt zu tun.'] }, { text: 'Das Nest liegt direkt am Wasser.', antwort: ['Ich weiß. Und mein Blatt liegt mittendrin.', 'philine: „Mein“ Blatt?', 'Unser. Hab ich gesagt. Unser.'] }] });
      w.ton('thunder', { vol: .9 }); ctx.cam.shake?.(.3); await s.cut([{ pos: [-420, 9, 1190], look: [ORTE.nest.x, 4.6, ORTE.nest.z], bis: { pos: [-318, 7, 1078], look: [ORTE.nest.x, 5, ORTE.nest.z] }, ms: 5200, fov: 42, name: 'kaethe', text: 'Die Elbe steigt.' }]);
      s.reward({ money: 50, vehicle: 'doppeldecker', text: 'Käthe leiht dir Rolf. Er steht am Flugplatz' });
    });
  },
};
