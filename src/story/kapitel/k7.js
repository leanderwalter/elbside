// Kapitel 7: Das Nest. Gewitter, Deich, Nachtfahrt zur Schwaneninsel. Käthe erzählt, warum sie um acht immer geht.
import { werk, nest, stamm, netz, balken, Pfad, ORTE } from '../kapitel-werkzeug.js';
import { papier } from '../story-schwan.js';
import { moped, meine, pfeifen, vorZiel, weiter, fahrt } from '../story-fahrten.js';

const HUETTE = { x: -472, z: 1797 };                 // Flugleitung am Flugplatz Elbwiese
const N = ORTE.nest, UFER = { x: -308, z: 1023 };    // Buhne im Elbbogen: Nest auf dem Rücken, Landeplatz an der Spitze
// Vom Bootsclub flussab, unter beiden Brücken durch, bis vor die Buhne
const FLUSS = () => new Pfad([[1078, 606], [1030, 676], [950, 758], [850, 838], [741, 914], [600, 985], [450, 1034], [262, 1066], [130, 1045], [0, 1022], [-120, 1001], [-230, 989], [-330, 990]]);

export default {
  id: 'k7', title: { de: 'Das Nest' }, unter: { de: 'Wasser, Wind und ein Wurstbrot' },
  teaser: { de: 'Zehntausend Leute in Kostümen, ein Blatt Papier und eine Frau, die um acht immer geht.' },
  start: { x: HUETTE.x - 6, z: HUETTE.z - 8, heading: .1, hour: 19.95, weather: 'storm' },

  async run(s) {
    const w = werk(s), { ctx } = s, { THREE } = w, spiel = ctx.minigames?.byId?.sandsaecke?.place, D = spiel ? { x: spiel.x, z: spiel.z, h: spiel.heading ?? .39 } : { x: -47, z: 2320, h: .39 }, dx = Math.cos(D.h), dz = -Math.sin(D.h), am = (r, v) => ({ x: D.x + dx * r - Math.sin(D.h) * v, z: D.z + dz * r - Math.cos(D.h) * v }); // r Meter rechts, v Meter vor dem Platz am Deich
    const steht = () => { const { sky } = ctx, v = sky.speed; sky.speed = 0; return s.merke(() => { sky.speed = v; }); }; // um acht bleibt die Uhr stehen, bis die Säcke liegen: Das Spiel am Deich beginnt um 20.1, sonst liefe die Zeit dort rückwärts
    const abUhr = async (h) => { const j = ctx.sky.hour; if (j > 12 && j < h) await s.hour(h); }; // nur vorwärts: Wer lange braucht, für den ist es eben schon später (auch nach Mitternacht)

    await s.step('alarm', async () => {
      w.npc('kaethe', { x: HUETTE.x - 7.5, z: HUETTE.z - 11, heading: .1 }); w.npc('philine', { x: HUETTE.x - 1.6, z: HUETTE.z - 10, heading: .5 }); w.npc('tetzlaff', { x: HUETTE.x - 3.2, z: HUETTE.z - 11.6, heading: .3, anim: 'phone' }); s.swan({ x: HUETTE.x - 30, z: HUETTE.z - 40, heading: 2.8, paper: true });
      const laeuft = steht(), schlaege = (async () => { await s.wait(1.4); ctx.sky.setHour?.(20); for (let i = 0; i < 8; i++) { w.ton('churchbell', { vol: .45 }); await s.wait(i === 2 ? .8 : 1.5); if (i === 2) { w.ton('siren', { vol: .35 }); await s.wait(.7); } } })(); schlaege.catch(() => {}); // erst die Glocke, dann die Sirene. Wie damals
      await s.cut([
        { pos: [-505, 16, 1700], look: [-420, 3, 1240], bis: { pos: [-495, 10, 1735], look: [-430, 5, 1260] }, ms: 4600, fov: 52, name: '', text: 'Kurz vor acht. Der Himmel hat schlechte Laune, und die Elbe macht mit.' },
        { pos: s.p(HUETTE.x - 11, 1.7, HUETTE.z - 5), look: s.p(HUETTE.x - 5, 1.4, HUETTE.z - 10), ms: 3200, name: 'bolle', text: 'Hier Bolle, an alle. Am Deich bei Pratau drückt das Wasser durch. Wer Arme hat, kommt. Wer zwei hat, sofort.' }]);
      await s.approach('kaethe', 'Käthe steht schon halb im Auto.', { ruf: 'Einsteigen!' });
      await s.talk('kaethe', ['Acht Uhr. Natürlich. Wann denn sonst.', 'du: Was ist um acht?', 'Nichts. Zum Deich. Gerda steht drüben an der Bahn. Die ist dicht. Fast.', 'philine: Und das Blatt? Das liegt auf der Buhne! Im Nest!', 'Erst die Leute, dann das Papier. Sogar bei uns.'], { options: [
        { text: 'Bleib du lieber hier.', antwort: ['Kind. Ich hab schon Säcke gelegt, da warst du noch nicht mal eine schlechte Idee.'] },
        { text: 'Weißt du, wie man Säcke legt?', antwort: ['Versetzt. Wie Ziegel. Und nie den Rücken fragen, der sagt immer nein.'] }] });
      const v = await s.vehicle('trabant', { x: HUETTE.x - 20, z: HUETTE.z - 2, heading: -2.3, label: 'Gerda', text: 'Steig in Gerda ein.', color: '#9fc3c0', key: 'gerda' }); if (v) s.figuren.get('kaethe').mitfahren(v, w.sitz(v));
      const ab = w.abschlepp(v, [['kaethe', 'Noch nicht ins Wasser! Das kommt schon von alleine!'], ['kaethe', 'Gerda ist wieder trocken. Ich nicht.']]), aus = w.rufe(D, [[640, 'kaethe', 'Der Scheibenwischer geht nur links. Guck halt links.'], [480, 'tetzlaff', 'Ich fahre hinter Ihnen. Mein Wagen erkennt keine Straße. Er zeigt „Meer“ an.'], [300, 'kaethe', 'Hörst du den Regen? Früher hab ich das gemocht. Bis zu einem bestimmten Abend.'], [130, 'bolle', 'Ich seh euch! Fahrt auf das Blaulicht zu, das wackelt. Das wackelt, weil ich winke.']]);
      const tr = w.trail([[-486, 1803], [-472, 1810], [-444, 1814], [-430, 1834], [-420, 1872], [-380, 1916], [-320, 1976], [-260, 2036], [-200, 2072], [-152, 2132], [-128, 2192], [-92, 2252], [-66, 2296]], { art: 'fackel', alle: 26 }); await s.goto({ ...am(-16, -9), r: 24, vehicle: v ? true : undefined, label: 'Deich Pratau', text: 'Fahr mit Käthe zum Deich bei Pratau. Die Fackeln zeigen den trockenen Weg.' }); aus(); ab(); tr(); w.stille(); laeuft();
    });

    await s.step('kette', async () => {
      await s.fade(true); ctx.player.exit?.(true); const laeuft = steht(), p = am(-1, -5); await s.hour(20.1); if (w.weit(p.x, p.z) > 9) await s.teleport(p.x, p.z, D.h, { hart: true }); for (const f of ['philine', 'tetzlaff']) s.weg(f);
      const b = w.npc('bolle', { ...am(.6, -1.6), heading: D.h + Math.PI }), k = w.npc('kaethe', { ...am(-3.4, -2.4), heading: D.h + 2.6 }), r = w.npc('rike', { ...am(3.6, -2.6), heading: D.h + 3.4 }), j = w.npc('jona', { ...am(5, -4.4), heading: D.h + 3.9, anim: 'dig' }); s.swan({ ...am(17, 1), heading: D.h, paper: true }); await s.fade(false); void k; void r; void j;
      await s.approach('bolle', 'Melde dich bei Bolle.', { ruf: 'Hierher! Zwei Arme, sehr gut!' });
      await s.talk('bolle', ['Lage: Sand ist da. Säcke sind da. Leute sind da. Es fehlt jemand, der das zusammenbringt.', 'du: Und Sie?', 'Ich sichere die Versorgung. Käsebrötchen. Das ist auch Hochwasserschutz.', ['jona', 'Ich hab vierhundert Säcke gefüllt, und auf dreihundert steht noch „Stadtfest“, weil ich die Farbe nicht … also die sind gestempelt.']], { options: [
        { text: 'Wie viel Zeit haben wir?', antwort: [['rike', 'Der Scheitel kommt in einer Stunde. Er ist pünktlicher als mein Fahrplan.']] },
        { text: 'Versetzt legen, wie Ziegel.', antwort: [['kaethe', 'Hört auf das Kind. Das hat’s von mir.']] }] });
      await s.game('sandsaecke', { medal: 1, wer: 'bolle', verloren: 'Noch steht der Deich. Er steht nur schief. Noch mal, ich hab frische Brötchen.', geschafft: 'Er hält! Der Deich hält! Ich hab nicht geweint, das war der Käse.' }); laeuft();
    });

    await s.step('pause', async () => {
      await s.fade(true); ctx.player.exit?.(true); const p = am(-1.6, -7.2); await s.teleport(p.x, p.z, D.h, { hart: true }); await s.hour(22.2); s.weather('rain');
      const sitz = s.prop('kiste'), kp = am(-2.2, -4.4); s.spawn(sitz, { ...kp, heading: D.h }); const k = w.npc('kaethe', { ...kp, heading: D.h + Math.PI, genau: true, anim: 'sit' }); k.hold(s.prop('kaffee'), 'right'); w.npc('bolle', { ...am(1.8, -3.6), heading: D.h + 3.4, anim: 'eat' }).hold(s.prop('broetchen'), 'right'); w.npc('philine', { ...am(-4.6, -4.8), heading: D.h - 2.4 }); w.npc('tetzlaff', { ...am(3.4, -5), heading: D.h + 3.8, anim: 'lean', outfit: 'anzug' }); w.npc('rike', { ...am(.1, -2.9), heading: D.h + 3.1 }); w.npc('jona', { ...am(5, -6.4), heading: D.h + 4.1 });
      const la = w.laterne(18); s.spawn(la, { ...am(-.8, -5), y: s.y(am(-.8, -5).x, am(-.8, -5).z) }); s.swan({ ...am(-15, -10), heading: D.h - 1, paper: true }); await s.fade(false);
      await s.cut([{ pos: s.p(am(7, -12).x, 3.2, am(7, -12).z), look: s.p(am(0, -4).x, 1, am(0, -4).z), bis: { pos: s.p(am(2, -9.5).x, 1.8, am(2, -9.5).z), look: s.p(am(-1, -4).x, 1, am(-1, -4).z) }, ms: 5200, fov: 44, name: '', text: 'Zweiundzwanzig Uhr. Der Deich hält. Alle sitzen da, wo sie gerade umgefallen sind.' }]);
      await w.rede([['tetzlaff', 'Ich habe Sand an Stellen, die in keinen Geschäftsbedingungen vorkommen.'], ['bolle', 'Und? Wie war das Mitmachen ohne Beteiligung?'], ['tetzlaff', 'Erschreckend schön. Man bekommt nichts und friert.']]);
      await s.approach('rike', 'Rike schaut die ganze Zeit zum Fluss.');
      await s.talk('rike', ['Ich bin vorhin an der Buhne vorbei. Das Nest steht noch. In zwei Stunden ist das da eine Insel.', 'du: Und in vier?', 'In vier ist das da Elbe.', ['philine', 'Dann ist es weg. Fünfhundert Jahre Papier, und wir sitzen hier mit Käsebrot.'], ['kaethe', 'Rike. Gib mir den Schlüssel vom Beiboot.']]);
      k.play('idle'); k.anim = 'idle'; w.npc('kaethe', { ...am(-1.8, -5), heading: D.h + 2.9, anim: 'idle' });
      await s.talk('kaethe', [['bolle', 'Du fährst da nicht raus. Es ist Nacht, es ist Hochwasser, und du bist achtundsiebzig.'], 'Eben. So viele Nächte, in denen was los ist, krieg ich nicht mehr.', 'Das Kind fährt. Ich sag, wo’s langgeht.'], { options: [
        { text: 'Ich fahr allein. Das ist zu gefährlich.', antwort: ['Allein. Und wer schimpft dann? Siehste. DAS ist gefährlich.'] },
        { text: 'Hol deine Jacke.', antwort: ['Hab ich an. Drunter hab ich noch eine.'] }] });
      await w.rede([['tetzlaff', 'Nehmen Sie meine Schwimmweste. Sie ist … von der Flucht. Kaum benutzt.'], ['kaethe', 'Bist ein Guter, Gernot. Sag’s keinem.'], ['rike', 'Das Boot liegt oben am Bootsclub. Mit dem Strom runter, unter beiden Brücken durch. Nicht dagegen. Drunter durch.'], ['kaethe', 'Und hier, Wurstbrot. Ist in Zeitung gewickelt. Man weiß nie, wer unterwegs Hunger kriegt.']]);
      s.data.brot = true;
    });

    // ------------------------------------------------------------------ Gerda streikt: pfeifen, Käthe hinten drauf, durch den Regen zum Bootsclub
    await s.step('pfiff', async () => {
      const CLUB = { x: 1088, z: 516 }, g = am(-16, -9), pl = ctx.player; let k = null, m = null;
      if (!s.data.gepfiffen) {
        await s.fade(true); pl.exit?.(true); const p = am(-12.5, -10.5); await s.teleport(p.x, p.z, D.h + 1.2, { hart: true }); await abUhr(22.4); s.weather('storm'); const f = s.frei(g.x, g.z, 1.4, 8), auto = await s.vehicle('trabant', { x: f.x, z: f.z, heading: D.h - 1.3, genau: true, warten: false, color: '#9fc3c0', key: 'gerda' }); k = w.npc('kaethe', { ...am(-13.6, -8.4), heading: D.h + 2.6 }); if (auto) { auto.enterable = false; s.merke(() => { auto.enterable = true; }); } await s.fade(false);
        for (const r of [.7, .6]) { w.ton('engine', { pos: f, rate: r, vol: .5 }); await s.wait(.7); } w.ton('clank', { vol: .5 }); await s.approach('kaethe', 'Käthe steht an Gerda und redet ihr gut zu.');
        await s.talk('kaethe', ['Gerda will nicht. Die ist nass bis auf die Pappe.', 'du: Bis zum Bootsclub sind es vier Kilometer. Und das Wasser ist schon an der Zufahrt.', { text: 'Dann pfeif.', ms: 1700, anim: 'point' }]);
        await pfeifen(s, { text: `Pfeif nach der Schwalbe (${ctx.t(ctx.input.label('schwalbe'))}).` }); m = meine(s) ?? await moped(s, { ...s.frei(p.x + 3, p.z, 1.2, 8) }); if (m) m.lichtModus = 'an'; w.funk('kaethe', 'Siehste. Auf die ist Verlass. Auf die und auf Kalle.');
        await moped(s, { warten: true, text: 'Auf die Schwalbe (F). Käthe will hinten drauf.' }); if (m) k.mitfahren(m); w.funk('kaethe', 'Rück vor. Hinten drauf bin ich gut. Das verlernt man nicht.'); s.objective('Fahr los.'); await s.until(() => s.player.vehicle === m && w.weit(p.x, p.z) > 30, { timeout: 60 }); s.data.gepfiffen = true; s.sichern();
      } else { m = await moped(s); k = w.npc('kaethe', { x: s.pos.x + 1.4, z: s.pos.z + 1 }); if (m) m.lichtModus = 'an'; }
      w.stille(); s.weather('storm'); await weiter(s, m, vorZiel(s, { x: -47, z: 2320 }, CLUB, 760), { tempo: 11, schnitt: [{ pos: [1112, 7, 560], look: [1088, 2, 530], bis: { pos: [1106, 5.4, 552], look: [1086, 1.8, 540] }, ms: 3800, fov: 46, name: 'rike', text: 'Rike hier. Die Elbe steht an der Zufahrt zum Bootsclub. Noch anderthalb Minuten, dann ist das keine Zufahrt mehr.' }] }); if (m) k.mitfahren(m); w.musik('tense');
      const reden = [[3, 'Fünfzig Jahre hab ich nirgends mehr hinten draufgesessen. Fahr langsamer. Nee. Schneller.'], [20, 'So hat der Rolf mich immer nach Hause gefahren. Im Regen. Er hat gesungen, damit ich mich nicht fürchte.'], [36, 'Er konnte überhaupt nicht singen.']]; let seit = 0; const aus = w.takt((dt) => { if (pl.locked || pl.vehicle !== m) return; seit += dt; if (reden.length && seit > reden[0][0]) w.funk('kaethe', reden.shift()[1]); }); // nach Zeit, nicht nach Entfernung: Der Weg macht einen Bogen um den Bootsclub
      const rest = await fahrt(s, { ...CLUB, r: 11, sek: 88, mit: 'kaethe', auf: false, label: 'Bootsclub', text: 'Bring Käthe zum Bootsclub, bevor die Zufahrt weg ist.', verloren: 'Die Zufahrt ist jetzt Elbe. Noch mal, diesmal vor dem Wasser.', knapp: ['kaethe', 'Schneller! Ich hab die guten Schuhe an!'] }); aus(); w.stille(); if (rest > 30) s.reward({ money: 15, titel: 'Trockene Füße', text: 'Käthes gute Schuhe sind noch gut' });
      await s.say('kaethe', 'Hier. Das Beiboot. Und wehe, du erzählst einem, dass ich gelacht hab.'); await s.fade(true); pl.exit?.(true); k.mitfahren(null); if (m) m.lichtModus = 'auto'; w.musik(null);
    });

    // ------------------------------------------------------------------ Auf dem Wasser
    /** Boot, Käthe an Bord, Licht am Bug. d = Meter auf der Flusslinie */
    const insBoot = async (P, d) => {
      let v = ctx.player.vehicle?.type === 'motorboot' ? ctx.player.vehicle : null; const q = P.at(d, {}); if (!v) { await s.fade(true); ctx.player.exit?.(true); await ctx.world.loadAround?.(q.x, q.z, 700); v = await s.vehicle('motorboot', { x: q.x, z: q.z, heading: q.h, genau: true, warten: false, key: 'beiboot', color: '#f3ead6' }); if (v) { w.setze(v, q); ctx.player.enter(v); } else ctx.player.teleport(UFER.x, UFER.z, -1); } if (ctx.boats?.barge) { ctx.boats.barge.paused = true; s.merke(() => { ctx.boats.barge.paused = false; }); }
      const k = w.npc('kaethe', { x: v?.pos.x ?? UFER.x, z: v?.pos.z ?? UFER.z, y: 1.4, genau: true }); if (v) { k.mitfahren(v, w.sitz(v)); v.lightMode = 'on'; const S = ctx.vehicles?.spot; if (S) { const alt = [S.distance, S.angle, S.penumbra]; S.distance = 140; S.angle = .44; S.penumbra = .75; const aus = w.takt(() => { if (ctx.player.vehicle !== v || !v.local) return; v.local(0, 1.5, -2.5, S.position); v.local(0, .1, -26, S.target.position); S.target.updateMatrixWorld(); S.intensity = 640 * Math.max(.25, ctx.sky?.night ?? 1); }); /* Boote haben keinen eigenen Scheinwerfer, dieser hier ist der vom Auto */ s.merke(() => { aus(); [S.distance, S.angle, S.penumbra] = alt; }); } const la = w.laterne(9); la.position.set(.55, .95, -1.9); v.object3d.add(la); s.merke(() => { v.object3d.remove(la); }); }
      if (s.dunkel) await s.fade(false); return { v, k };
    };
    const vorBuhne = (P) => P.naechster(120, 1043).d;

    await s.step('nachtfahrt', async () => {
      const P = FLUSS(), E = vorBuhne(P); s.weather('storm'); await abUhr(22.8); const { v } = await insBoot(P, 6); if (!v) return; const m = s.swan({ x: -330, z: 990, heading: 1, paper: true }); void m;
      const ding = { stamm: () => stamm(4.6), tonne: () => { const g = netz([[new THREE.CylinderGeometry(.42, .42, 1.1, 14).rotateZ(1.5), '#2f5f8f'], [new THREE.CylinderGeometry(.435, .435, .07, 14).rotateZ(1.5).translate(.3, 0, 0), '#24486c'], [new THREE.CylinderGeometry(.435, .435, .07, 14).rotateZ(1.5).translate(-.3, 0, 0), '#24486c']]); return g; }, tor: () => netz([[new THREE.BoxGeometry(2.2, .08, 1.3), '#8a6a45'], [new THREE.BoxGeometry(.12, .12, 1.5).translate(-.9, .06, 0), '#6c5134'], [new THREE.BoxGeometry(.12, .12, 1.5).translate(.9, .06, 0), '#6c5134']]) }, ARTEN = ['stamm', 'tonne', 'stamm', 'tor', 'stamm', 'tonne'], q = {}, treib = [];
      const ring = new THREE.RingGeometry(.62, 1, 22).rotateX(-Math.PI / 2), gischt = new THREE.MeshBasicMaterial({ color: '#a9bdbd', transparent: true, opacity: .26, depthWrite: false }); s.merke(() => { ring.dispose(); gischt.dispose(); }); // heller Saum, damit man das Treibgut im Dunkeln früh genug sieht
      for (let i = 0; i < 26; i++) { const d = 120 + i * (E - 150) / 26 + (i * 37 % 20), art = ARTEN[i % 6], quer = ((i * 53 % 71) / 71 - .5) * 44, o = ding[art](), sch = new THREE.Mesh(ring, gischt); sch.scale.set(...{ stamm: [3, 1, 1.25], tonne: [1.2, 1, 1.2], tor: [1.9, 1, 1.5] }[art]); sch.position.y = .1; o.add(sch); P.at(d, q); w.stell(o, q.x + Math.cos(q.h) * quer, q.z - Math.sin(q.h) * quer, i * 1.3, w.wasser(q.x, q.z)); treib.push({ o, d, quer, art, r: art === 'stamm' ? 2.5 : 1.7, v: 1.6 + i % 4 * .5 }); }
      const TREFF = { stamm: ['Baumstamm. Der wohnt jetzt hier.', 'Halber Wald. Ganzer Schreck.', 'Holz auf Holz.'], tonne: ['Regentonne. Heute überqualifiziert.', 'Regentonne. Schon wieder voll.'], tor: ['Winklers Gartentor. Es stand immer offen.', 'Ein Gartentor. Irgendwem fehlt das jetzt.'] };
      let dicht = 1, ich = 0, n = 0, schoepf = 0; const ruf = [
        [.02, 'kaethe', 'So. Mit dem Strom. Und in die Mitte, da ist am meisten Fluss.'], [.12, 'rike', 'Rike hier. Von oben kommt Treibholz. Ein halber Wald und eine ganze Laube.'], [.24, 'kaethe', 'Links! Das andere Links!'], [.36, 'du', 'War das ein Gartenzwerg?'], [.42, 'kaethe', 'Der hat gewinkt. Wink zurück, sei nicht unhöflich.'], [.55, 'kaethe', 'Brücke. Pfeiler sind die Dinger, die nicht ausweichen.'], [.7, 'rike', 'Philine fragt, ob ihr auf das Blatt aufpasst. Ich hab gesagt: Die passen erst mal auf sich auf.'], [.84, 'kaethe', 'Gleich sind wir durch. Danach wird’s ruhig. Ist immer so: erst Krach, dann breit.']];
      w.musik('tense'); s.objective('Fahr mit dem Strom flussab. Weich dem Treibgut aus.'); w.marke('platz', { x: P.at(E, {}).x, y: 4, z: P.at(E, {}).z, label: 'Ruhiges Wasser', color: '#d9a441' });
      const bord = w.anBord(v, () => { const a = P.at(ich, {}); return a; }, [['kaethe', 'Hiergeblieben. Schwimmen kannst du im August.']]);
      await s.pending((ok) => w.takt((dt) => {
        const p = v.pos, e = P.naechster(p.x, p.z, ich, 260); if (e.d > ich) ich = e.d; const t = ctx.time.now; for (const k of treib) { if (Math.abs(k.d - ich) > 420) continue; k.d += k.v * dt; P.at(k.d, q); k.quer += Math.sin(t * .3 + k.d) * dt * .4; k.o.position.set(q.x + Math.cos(q.h) * k.quer, w.wasser(q.x, q.z) + Math.sin(t * 1.5 + k.quer) * .08 - (k.art === 'stamm' ? .1 : 0), q.z - Math.sin(q.h) * k.quer); k.o.rotation.y += dt * .12; k.o.rotation.z = Math.sin(t + k.quer) * .08; if (!(k.ruhe > t) && (k.o.position.x - p.x) ** 2 + (k.o.position.z - p.z) ** 2 < k.r * k.r) { k.ruhe = t + 3; n++; dicht = Math.max(0, dicht - .22); v.vel?.multiplyScalar(.35); ctx.cam.shake?.(.7); w.ton('wood', { pos: p }); w.ton('splash', { pos: p }); ctx.ui.toast(TREFF[k.art][n % TREFF[k.art].length]); if (dicht <= .12 && !schoepf) { schoepf = 5; w.funk('kaethe', 'Wir haben Elbe im Boot! Ich schöpf, du fährst!'); } } }
        if (schoepf > 0) { schoepf -= dt; v.vel?.multiplyScalar(1 - dt * .9); dicht = Math.min(1, dicht + dt * .16); if (schoepf <= 0) schoepf = 0; } else dicht = Math.min(1, dicht + dt * .006);
        while (ruf.length && ich / E > ruf[0][0]) { const [, a, b] = ruf.shift(); w.funk(a, b); } if (ctx.time.frame % 6 === 0) w.hud([{ label: 'Ruhiges Wasser', value: Math.max(0, Math.round(E - ich)) + ' m' }, { label: 'Boot', value: balken(dicht) }]); if (ich > E - 25) ok();
      }), (ok) => { ich = E; w.setze(v, P.at(E, {})); ok(); });
      bord(); w.hud(null); w.marke('platz', null); w.stille(); w.musik(null); if (!n) s.reward({ money: 25, titel: 'Trocken geblieben', text: 'Kein einziger Baumstamm hat dich gesehen' }); for (const k of treib) k.o.userData.weg();
    });

    await s.step('rolf', async () => {
      const P = FLUSS(), A = vorBuhne(P), { v, k } = await insBoot(P, A); s.weather('cloudy');
      if (v) { await w.rede([['kaethe', 'Nimm mal das Gas weg.'], ['du', 'Wir haben keine Zeit.'], ['kaethe', 'Doch. Der Fluss fährt schon. Mach mal aus.']]); s.objective('Lass das Gas los.'); await s.until(() => Math.abs(v.speed ?? 0) < 3.5, { timeout: 9 }); s.objective(null); }
      // Treiben lassen: das Boot folgt dem Strom, die Kamera bleibt bei den beiden
      const pl = ctx.player, q = {}, kopf = new THREE.Vector3(), C = new THREE.Vector3(), L = new THREE.Vector3(), z1 = new THREE.Vector3(), z2 = new THREE.Vector3(); let d = v ? P.naechster(v.pos.x, v.pos.z).d : A, t = 0, frisch = true; pl.lock('rolf'); ctx.ui.hide?.('rolf'); /* Tacho und Karte haben hier nichts zu sagen */ w.musik('melancholy'); const fluss = s.loop('river', { vol: .25 });
      const treib = w.takt((dt) => { if (!v) return; t += dt; d = Math.min(P.laenge - 60, d + 3.3 * dt); P.at(d, q); q.y = 0; w.fuehren(v, q, 3.3, dt); if (v.controls) Object.assign(v.controls, { throttle: 0, steer: 0, brake: 0 }); });
      if (v) ctx.cam.override((c, dt) => { const h = v.heading, a = h - .92 - Math.sin(t * .05) * .14, r = 3.4 - Math.min(1, t / 40) * .8; /* von Käthes Seite, neben der Scheibe vorbei */ k.object3d.getWorldPosition(kopf); kopf.y += 1.22; z1.set(kopf.x - Math.sin(a) * r, kopf.y + .3, kopf.z - Math.cos(a) * r); z2.set(kopf.x - Math.cos(h) * .25 - Math.sin(h) * .5, kopf.y - .1, kopf.z + Math.sin(h) * .25 - Math.cos(h) * .5); if (frisch) { C.copy(z1); L.copy(z2); frisch = false; } const e = 1 - Math.exp(-dt * 5); C.lerp(z1, e); L.lerp(z2, e); c.position.copy(C); c.lookAt(L); if (Math.abs(c.fov - 38) > .1) { c.fov = 38; c.updateProjectionMatrix(); } });
      try {
        await s.wait(1.6);
        await w.rede([
          ['kaethe', 'So hat das damals auch geklungen. Wenn der Regen Luft holt.'], ['du', 'Damals mit Rolf?'], ['kaethe', '… Bist ja doch nicht auf den Kopf gefallen.', { ms: 3200 }],
          ['kaethe', 'Rolf war Drucker. Drüben im Cranach-Hof. Hände wie der Jona, nur mit Ahnung.'], ['kaethe', 'Und er wollte mich heiraten. Und ich hatte keine Zeit. Ich hatte immer zu tun.'],
          ['kaethe', 'Eines Abends steht er vor mir, grinst und sagt nur: Sechsundneunzig.'], ['du', 'Und weiter?'], ['kaethe', 'Hab ich auch gefragt. Den Rest sag ich dir beim Fest, Käthe. Morgen. Damit du mal kommst.', { ms: 5400 }],
          ['kaethe', 'Er hat das Blatt im Hof in eine Nische gesteckt, damit es keiner wegräumt. In welche, wollte er mir auch morgen sagen.'],
          ['kaethe', 'Und um acht ging die Sirene. Hochwasser. So wie heute.'], ['kaethe', 'Er hat die halbe Nacht Säcke geschleppt. Kommt heim, nass bis auf die Haut, und lacht: Morgen, Käthe. Morgen feiern wir.', { ms: 6400 }],
          ['kaethe', 'Und dann ist er eingeschlafen.', { ms: 3000 }], ['kaethe', '…', { ms: 2200, stumm: true }], ['kaethe', 'Das Herz. Dreißig Jahre alt, und dann das Herz.', { ms: 4200 }]]);
        await s.wait(1.2);
        await w.rede([
          ['du', 'Deshalb gehst du um acht.'], ['kaethe', 'Wenn ich um acht gehe, kann um acht nichts passieren. Ist doch logisch.', { ms: 4600 }],
          ['du', 'Und du hast nie gesucht?'], ['kaethe', 'Fünfzig Jahre bin ich an dem Hof vorbeigelaufen. Ich hab gegrüßt. Reingeguckt hab ich nie.'], ['kaethe', 'Vielleicht steht ja was Wichtiges drauf. Oder gar nichts. Ich weiß nicht, was schlimmer wär.', { ms: 5600 }],
          ['du', 'Dann finden wir’s jetzt raus.'], ['kaethe', 'Hm.', { ms: 1500 }]]);
        w.ton('quack', { pos: { x: N.x, y: 5, z: N.z }, rate: .55, vol: .9 }); await s.wait(.7); await w.rede([['kaethe', 'Hörst du? Da schimpft einer. Er ist zu Hause.'], ['kaethe', 'So. Gas. Mir ist der Hintern eingeschlafen, und es wird rührselig.']]);
      } finally { treib(); fluss.stop?.(); if (!s.tot) { ctx.cam.override(null); ctx.camera.fov = ctx.settings.fov; ctx.camera.updateProjectionMatrix(); } ctx.ui.show?.('rolf'); pl.unlock('rolf'); }
      const spitze = { x: -334, z: 996 }, NN = nest(); w.stell(NN, N.x, N.z, .4); const la = w.laterne(26); w.stell(la, UFER.x - 4, UFER.z - 3, 0); s.swan({ x: N.x + 1.3, z: N.z + .6, heading: 1.2, paper: false, haltung: 'stolz' });
      if (v) { await s.goto({ ...spitze, r: 24, vehicle: true, label: 'Buhne', text: 'Leg an der Spitze der Buhne an. Vorsichtig, sie ist aus Stein.', y: 1, ring: false }); }
      await s.fade(true); pl.exit?.(true); k.mitfahren(null);
    });

    // ------------------------------------------------------------------ Die Insel
    /** Alles, was auf der Buhne steht; h = wie hoch das Nest schon liegt */
    const insel = (h = 0) => {
      const g = nest(), m = s.swan({ x: N.x + 1.5, z: N.z + .7, heading: 1.2, paper: false, haltung: 'stolz' }); w.stell(g, N.x, N.z, .4); g.position.y += h; s.collider({ type: 'circle', x: N.x, z: N.z, r: 1.35, y0: s.y(N.x, N.z) - 1, y1: s.y(N.x, N.z) + 1.1, kind: 'nest' }); /* sonst steht man beim Anheben mitten in den Küken */ const k = w.npc('kaethe', { x: UFER.x + 3, z: UFER.z + 1.5, heading: -1.2 }); const la = w.laterne(26); w.stell(la, UFER.x + 1.4, UFER.z + .4, 0); const l2 = w.laterne(20); w.stell(l2, N.x - 2.3, N.z - 1.6, 0);
      const boot = ctx.boats && s.fahrzeuge.get('beiboot')?.v; if (boot) w.setze(boot, { x: -338, z: 1000, h: -1.9 }); return { g, m, k };
    };
    const daheim = async () => { if (w.weit(UFER.x, UFER.z) > 90 || ctx.player.vehicle) { if (!s.dunkel) await s.fade(true); ctx.player.exit?.(true); await s.teleport(UFER.x, UFER.z, -1.3, { hart: true }); } if (s.dunkel) await s.fade(false); };

    await s.step('anschleichen', async () => {
      s.dunkel || await s.fade(true); ctx.player.exit?.(true); await s.teleport(UFER.x, UFER.z, -1.25, { hart: true }); await abUhr(23.4); const { m } = insel(); await s.fade(false);
      await s.cut([{ pos: [N.x - 34, 9, N.z - 26], look: [N.x, 5, N.z], bis: { pos: [N.x - 8, 6.6, N.z - 6], look: [N.x, 5.2, N.z] }, ms: 5200, fov: 44, name: 'du', text: 'Er hat sich eine Villa gebaut. Aus Akten.' }]);
      await s.talk('kaethe', ['Hier geht’s hoch. Links Wasser, rechts Wasser, in der Mitte ein Schwan.', 'Geh du. Mein Knie und der Vogel, das ist einer zu viel.'], { options: [
        { text: 'Wie geht man auf einen Schwan zu?', antwort: ['Wie auf einen Beamten. Langsam, freundlich, und nie, wenn er guckt.'] }, { text: 'Beißt der?', antwort: ['Der hat Bolles Strafzettel gefressen. Du bist weicher.'] }] });
      s.objective('Schleich zum Nest. Beweg dich nur, wenn Martin wegschaut.'); const r = await w.anschleichen({ martin: m, x: N.x, z: N.z, r: 2.9, rufe: [['kaethe', 'Er hat geguckt! Stehen bleiben heißt stehen bleiben!'], ['kaethe', 'So bist du als Kind auch zum Kühlschrank geschlichen. Auch so erfolgreich.'], ['kaethe', 'Atmen darfst du. Nur nicht vorwärts.'], ['kaethe', 'Jetzt tut ihm der Hals weh vom Gucken. Gleich gibt er auf.']] });
      if (r.oft === 0) s.reward({ money: 20, titel: 'Leisetreter', text: 'Martin hat dich erst bemerkt, als du schon da warst' });
    });

    await s.step('tausch', async () => {
      await daheim(); const { g, m } = insel(); if (Math.hypot(ctx.player.pos.x - N.x, ctx.player.pos.z - N.z) > 14) { const f = s.frei(N.x - 3.4, N.z - 2.2, .4, 4); ctx.player.teleport(f.x, f.z, -2.2); }
      await s.use({ x: N.x, z: N.z, y: s.y(N.x, N.z), r: 3.8, label: 'Ins Nest schauen', text: 'Schau ins Nest. Finger bei dir behalten.' }); const y = g.position.y, von = [N.x - 1.5, y + 1.75, N.z - 1.5], tief = [N.x, y + .35, N.z]; ctx.player.setVisible?.(false); const wieder = s.merke(() => ctx.player.setVisible?.(true)); // sonst steht man sich selbst im Bild
      await s.cut([
        { pos: von, look: tief, bis: { pos: [N.x - 1.1, y + 1.5, N.z - 1.1], look: tief }, ms: 3400, fov: 46, name: 'du', text: 'Drei Küken. Und das Stadtarchiv.' },
        { pos: [N.x - .9, y + 1.1, N.z - .5], look: [N.x + .3, y + .3, N.z + .3], ms: 3200, fov: 40, name: 'du', text: 'Meine Fahrkarte. Super-Sparpreis. Er hat sie umgeknickt.' },
        { pos: [N.x + .9, y + 1.1, N.z - .8], look: [N.x - .2, y + .3, N.z + .2], ms: 3600, fov: 40, name: 'du', text: 'Bolles Dienstplan. Philines Dissertation, Seite 214. Mit Schnabelnotizen.' },
        { pos: [N.x + .2, y + 1.3, N.z - 1], look: [N.x, y + .15, N.z + .1], ms: 3800, fov: 34, name: 'du', text: 'Und ganz unten, trocken und glatt: ein gefaltetes Blatt.' }]); wieder();
      await w.rede([['kaethe', 'Nicht ziehen! Wenn du unten ziehst, fällt oben alles um! Das ist wie beim Haushalt der Stadt!'], ['du', 'Das Wasser kommt. Er polstert. Er polstert mit allem, was er hat.'], ['kaethe', 'Dann hilf ihm. Wer einem das Haus hochhebt, den beißt man nicht. Meistens.']]);
      const buendel = () => { const T = []; for (let i = 0; i < 16; i++) T.push([new THREE.CylinderGeometry(.018, .03, 1.5, 5).rotateZ(1.5 + (i % 5 - 2) * .04).rotateY((i % 7 - 3) * .05).translate(0, .06 + i % 4 * .05, (i % 6 - 2.5) * .05), i % 3 ? '#a08a52' : '#7d6c3c']); T.push([new THREE.TorusGeometry(.15, .02, 5, 12).rotateY(1.57).translate(0, .14, 0), '#6a4a2a']); return netz(T); };
      await s.collect([[-13, -5.4], [-24, -9], [-34, -12.5], [9, 5], [-7, 3.4]].map(([x, z]) => ({ x: N.x + x, z: N.z + z, mesh: buendel(), hoch: .3 })), 'Sammle Schilfbündel auf der Buhne. Das Wasser kommt.', { zaehler: 'Schilf', bei: (i, n) => { w.ton('wood', { vol: .5 }); if (n === 3) w.funk('kaethe', 'Schneller! Der erste Stein ist schon weg!'); } });
      let hoch = 0; const heb = w.takt((dt) => { g.position.y += (y + hoch - g.position.y) * Math.min(1, dt * 3); }); await s.use({ x: N.x, z: N.z, y, r: 3.8, mal: 3, label: 'Nest anheben und Schilf drunter', text: 'Heb das Nest an. Mit Gefühl, da wohnt jemand.', bei: (n) => { hoch = n * .2; w.ton('wood'); m.zeig(n < 3 ? 'zisch' : 'stolz', 1.2); w.funk('du', ['Hoch. Noch hält es.', 'Die Küken finden das super.', 'So. Erster Stock.'][n - 1], { ms: 1500 }); } }); await w.ausgeredet(5); heb(); g.position.y = y + .6;
      const wahl = [{ t: 'Einen Fünfzig-Euro-Schein', a: 'Er nimmt ihn. Er deckt ein Küken damit zu. Das zählt nicht als Tausch.' }, { t: 'Einen von Tetzlaffs Parkscheinen', a: 'Er guckt aufs Datum. Er weiß, dass der abgelaufen ist.' }, { t: 'Käthes Zeitung, mit Wurstbrot', r: true }]; let rest = [...wahl], n = 0;
      for (;;) { const i = s.auto ? rest.findIndex((x) => x.r) : await s.frage(n ? 'Martin wartet. Was hast du noch?' : 'Martin sieht dich an. Dann das Blatt. Dann deine Taschen. Er will tauschen.', rest.map((x) => x.t), 'martin'), c = rest[i] ?? rest[0]; if (c.r) break; n++; rest = rest.filter((x) => x !== c); m.zeig('stolz', 1.5); await s.say('du', c.a); }
      { const p = s.frei(N.x + 2.3, N.z + 1.55, .3, 2); ctx.player.teleport(p.x, p.z, Math.atan2(p.x - m.x, p.z - m.z)); m.dreh(p); const l = Math.hypot(p.x - m.x, p.z - m.z) || 1; const zeitung = new THREE.Group(); for (const [dx, dw] of [[-.2, .12], [.2, -.1]]) { const b = papier(THREE, .42, .56); b.rotation.set(-Math.PI / 2, dw, 0); b.position.x = dx; zeitung.add(b); } s.spawn(zeitung, { x: m.x + (p.x - m.x) / l * .86, z: m.z + (p.z - m.z) / l * .86, heading: .5, hoch: .03 }); } // beide im Profil, niemand verdeckt den Schnabel
      m.zeig('fressen', 2.4); await s.cut([
        { pos: [N.x + 3.7, y + 1.35, N.z - 1.9], look: [N.x + 1.7, y + .1, N.z + .8], bis: { pos: [N.x + 3.3, y + 1.2, N.z - 1.5], look: [N.x + 1.8, y + .1, N.z + .9] }, ms: 3200, fov: 40, name: 'du', text: 'Er prüft. Er blättert. Er bleibt beim Lokalteil hängen.' },
        { pos: [N.x + 3.3, y + 1.1, N.z - 1.3], look: [N.x + 1.8, y + .5, N.z + .9], ms: 3400, fov: 34, name: 'du', text: '… Danke, Martin.', tun: () => { m.papier(true); m.dreh(ctx.player.pos); m.zeig('stolz', 3); w.ton('chime', { rate: .8 }); } }]);
      m.papier(false); s.data.blatt = true; s.toast('Du hast das Blatt. Es ist trocken. Es riecht nach Schwan.'); ctx.player.person?.hold?.(s.prop('blatt'), 'right'); s.merke(() => ctx.player.person?.hold?.(null, 'right'));
    });

    await s.step('lesen', async () => {
      await daheim(); const { g, k, m } = insel(.6); w.musik('night'); void g; k.stelle({ x: UFER.x + 3, z: UFER.z + 1.5, heading: -1.2 });
      await s.approach('kaethe', 'Bring Käthe das Blatt.'); ctx.player.person?.hold?.(null, 'right'); k.hold(s.prop('blatt'), 'both'); k.play('read'); k.anim = 'read'; const p = k.pos, h = k.heading, vor = (a, b, c) => [p.x - Math.sin(h + a) * b, p.y + c, p.z - Math.cos(h + a) * b];
      await s.cut([
        { pos: vor(.7, 1.9, 1.35), look: [p.x, p.y + 1.18, p.z], ms: 3000, fov: 40, name: 'kaethe', text: 'Gib mal her.' },
        { pos: vor(-.5, 1.35, 1.42), look: [p.x, p.y + 1.3, p.z], bis: { pos: vor(-.38, 1.05, 1.42), look: [p.x, p.y + 1.34, p.z] }, ms: 5200, fov: 36, tun: () => { w.stille(); } },
        { pos: vor(-.38, 1.05, 1.42), look: [p.x, p.y + 1.34, p.z], ms: 3400, fov: 34, name: 'kaethe', text: 'Das große M.' }]);
      k.play('idle'); k.anim = 'idle';
      await s.talk('kaethe', ['du: Was steht drauf?', '…', 'Das lesen wir beim Fest. Alle zusammen. So war das ausgemacht.'], { options: [
        { text: 'Ausgemacht? Mit wem?', antwort: ['Mit dem Drucker.'] },
        { text: 'Du lächelst.', antwort: ['Das ist Regen.', 'du: Es regnet nicht mehr.', 'Dann ist es eben alter Regen.'] }] });
      await s.talk('kaethe', ['du: Bleibst du morgen länger als acht?', '…', 'Frag mich um acht.']);
      w.funk('philine', 'Habt ihr es? Habt ihr es? Ich habe seit einer Stunde nicht geatmet!'); await s.wait(.4);
      m.zeig('stolz', 6); await s.cut([{ pos: [N.x - 4.4, s.y(N.x, N.z) + 1.5, N.z - 3], look: [N.x + .5, s.y(N.x, N.z) + .9, N.z + .3], bis: { pos: [N.x - 15, s.y(N.x, N.z) + 7, N.z - 12], look: [N.x + 2, s.y(N.x, N.z) + 1, N.z] }, ms: 6800, fov: 46, name: 'kaethe', text: 'Wir haben’s, Philine. Und deine Seite 214 bleibt hier. Die ist warm.' }]);
      s.reward({ money: 60, vehicle: 'motorboot', text: 'Rikes Beiboot „Käthe“. Leicht gebraucht, frisch gewässert' });
    });
  },
};
