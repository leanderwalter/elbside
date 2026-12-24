// Kapitel 1: Ankunft. Bahnhof, Koffer kaputt, Fahrkarte weg, die Schwalbe unter der Plane, Fahrt in die Stadt, Käthe, Brötchen für den Reisebus, drei Bestellungen, Suppe für den Küster, Feierabend um acht, Abendrunde.
import { eck } from '../story-orte.js';
import { plane, schild, moped, antreten, pfeifen, topf, begleiter, legt, gehoertDir } from '../story-fahrten.js';
const HBF = { x: 1166, z: -118 };
/** hier wartet die Schwalbe, Nase Richtung Stadt; seit() rechnet rechts/vorn in Weltmeter um */
const SCHW = { x: 1147, z: -108, heading: 2.61 }, seit = (r, v) => ({ x: SCHW.x + Math.cos(SCHW.heading) * r - Math.sin(SCHW.heading) * v, z: SCHW.z - Math.sin(SCHW.heading) * r - Math.cos(SCHW.heading) * v });
/** hier platzt der Koffer: freies Pflaster zwischen Parkplatz und Plane */
const VORPLATZ = { x: 1151.8, z: -112 };
/** Rollkoffer an der rechten Hand, schräg auf seinen Rollen; wie schräg, ergibt die Höhe der Hand. Unterwegs quietscht er immer lauter. Rückgabe nimmt ihn weg */
function ziehkoffer(s) {
  const k = s.prop('koffer'), g = new s.T.Group(), M = .92, L = .98 * M, halter = s.player.person; k.scale.setScalar(M); g.add(k); g.userData.hang = true; halter?.hold?.(g, 'right'); let weg = 0, bei = 1.5, x = s.pos.x, z = s.pos.z;
  const takt = s.tick(() => { const y = halter?.hand?.('right')?.position.y ?? .8, a = .085 + Math.acos(Math.min(.99, Math.max(.3, (y / M - .04) / .943))); k.rotation.x = -a; k.position.set(.06, -L * Math.cos(a), L * Math.sin(a)); const d = Math.hypot(s.pos.x - x, s.pos.z - z); x = s.pos.x; z = s.pos.z; if (d < 1) weg += d; if (weg > bei) { bei = weg + 1.2 + Math.random() * .9; s.sound('squeak', { pos: s.pos, vol: Math.min(.4, .12 + weg * .02), rate: .8 + Math.random() * .3 }); } });
  return s.merke(() => { takt(); halter?.hold?.(null, 'right'); k.traverse((o) => o.geometry?.dispose()); });
}
/** Telefonat im Gehen: [[wer, text, entbehrlich?]…]. schnell() -> ab jetzt nur noch so lange, wie man zum Lesen braucht, Entbehrliches fällt weg */
function telefon(s, zeilen, schnell) { const p = (async () => { for (const [wer, text, kann] of zeilen) if (!kann || !schnell()) await s.say(wer, text, schnell() ? { ms: 600 + text.length * 42 } : {}); })(); p.catch(() => {}); return p; }
/** die Plane steht vom ersten Bild an auf dem Vorplatz */
const decke = (s) => { if (!s.decke) { s.decke = plane(s, SCHW); s.merke(() => { s.decke = null; }); s.merke(s.ctx.interact.add({ x: SCHW.x, z: SCHW.z, r: 2.8, prio: 2, key: 'use', label: 'Unter die Plane gucken', enabled: () => s.schritt !== 'schwalbe' && !s.lauf.schritte.includes('schwalbe'), action: () => s.say('du', s.wahl(['Chrom. Ein Reifen. Mehr sehe ich nicht. Mehr darf ich auch nicht.', '„Nicht anfassen. Außer du bist der Besuch.“ Ich bin der Besuch. Ich traue mich trotzdem nicht.'])).catch(() => {}) })); } return s.decke; };
/** Flugbahn der Kofferdinge: vom Koffer zum Liegeplatz */
function fliegen(s, dinge, von) {
  let n = 0; for (const d of dinge) { d.h0 = d.mesh.position.clone(); d.mesh.position.set(von.x, von.y + .5, von.z); s.wurzel.add(d.mesh); d.hoch = 1.6 + Math.random() * 1.6; }
  return s.pending((ok) => s.tick((dt) => { n = Math.min(1, n + dt * 1.15); for (const d of dinge) { const y1 = s.y(d.x, d.z) + .12; d.mesh.position.set(von.x + (d.x - von.x) * n, von.y + .5 + (y1 - von.y - .5) * n + Math.sin(n * Math.PI) * d.hoch, von.z + (d.z - von.z) * n); d.mesh.rotation.set(n * 9, n * 7, 0); } if (n >= 1) { for (const d of dinge) d.mesh.rotation.set(0, Math.random() * 6, 0); s.sound('thud', { pos: von }); ok(); } }), (ok) => { n = 1; ok(); });
}

/** Kordel an Messingpfosten, von Hauswand zu Hauswand, mit Lücke (Meter). Die Lücke ist für Fahrzeuge zu. O(quer, vor) -> Weltpunkt. Rückgabe räumt sie weg. */
function kordel(s, A, O, h, luecke) {
  const { T, ctx } = s, W = ctx.world, G = new T.Group(), messing = new T.MeshStandardMaterial({ color: '#c9a04a', roughness: .3, metalness: .8 }), rot = new T.MeshStandardMaterial({ color: '#8e1f26', roughness: .8 }), V = 1.7, weg = [], y = (p) => s.y(p.x, p.z), wand = (e) => { const p = O(0, V), q = O(e, V), w = s.wand(p.x, p.z, q.x - p.x, q.z - p.z, 13, .9); return Math.max(2.5, Math.hypot(w.x - p.x, w.z - p.z) - .25); };
  for (const e of [-1, 1]) { const a = luecke / 2, b = wand(e), n = Math.max(1, Math.round((b - a) / 2.3)); let vor = null; for (let i = 0; i <= n; i++) { const p = O(e * (a + (b - a) * i / n), V), Y = y(p), m = new T.Mesh(new T.CylinderGeometry(.028, .035, .95, 10).translate(0, .47, 0), messing), k = new T.Mesh(new T.SphereGeometry(.055, 12, 8), messing), f = new T.Mesh(new T.CylinderGeometry(.16, .18, .04, 18), messing); m.position.set(p.x, Y, p.z); k.position.set(p.x, Y + .97, p.z); f.position.set(p.x, Y + .02, p.z); m.castShadow = true; G.add(m, k, f); if (vor) { const M = new T.Vector3((p.x + vor.x) / 2, (Y + vor.Y) / 2 + .62, (p.z + vor.z) / 2); G.add(new T.Mesh(new T.TubeGeometry(new T.QuadraticBezierCurve3(new T.Vector3(vor.x, vor.Y + .88, vor.z), M, new T.Vector3(p.x, Y + .88, p.z)), 14, .022, 7), rot)); } vor = { ...p, Y }; }
    const m = O(e * (a + b) / 2, V); weg.push(s.collider({ type: 'box', x: m.x, z: m.z, w: b - a, d: .16, rot: h, y0: y(m) - .5, y1: y(m) + 1, kind: 'kordel' })); }
  s.wurzel.add(G); let riegel = null; const m = O(0, V), auf = () => { if (riegel) { W.removeCollider(riegel); riegel = null; } }, takt = s.tick(() => { const faehrt = !!s.player.vehicle; if (faehrt && !riegel) riegel = W.addCollider({ type: 'box', x: m.x, z: m.z, w: luecke, d: .16, rot: h, y0: y(m) - .5, y1: y(m) + 1, kind: 'kordel' }); else if (!faehrt) auf(); });
  return s.merke(() => { takt(); auf(); for (const f of weg) f(); G.removeFromParent(); G.traverse((o) => o.geometry?.dispose()); });
}

export default {
  id: 'k1', title: { de: 'Ankunft' }, unter: { de: 'Ein Koffer, ein Sommer, ein Vogel' },
  teaser: { de: 'Jona braucht Hilfe beim Drucken. Hinter der Wand im Cranach-Hof wartet etwas, das älter ist als seine Ausreden.' },
  start: { x: 1162.5, z: -120.5, heading: 2.2, hour: 10, weather: 'clear' } /* Blick zur Plane, das Beet mit der Birke liegt links */,

  async run(s) {
    const { ctx } = s; if (s.lauf.schritte.includes('schwalbe')) gehoertDir(s); // fortgesetzt: B soll wieder gehen

    // ------------------------------------------------------------------ Bahnhof
    await s.step('bahnhof', async () => {
      decke(s); const los = ziehkoffer(s); s.sound('trainhorn', { vol: .5 }); s.swan({ x: HBF.x - 22, z: HBF.z - 26, heading: 2.4 }); const D = s.pos.clone();
      await s.cut([
        { pos: s.p(1118, 26, -166), look: s.p(1192, 4, -118), bis: { pos: s.p(1136, 13, -146), look: s.p(1186, 4, -118) }, ms: 4400, name: '', text: 'Lutherstadt Wittenberg. 45.000 Einwohner, 95 Thesen, sechs Gleise.' },
        { pos: s.p(D.x - 4.8, 1.5, D.z - 1.6), look: s.p(D.x, 1.15, D.z), bis: { pos: s.p(D.x - 3.5, 1.6, D.z - 1.1), look: s.p(D.x, 1.2, D.z) }, ms: 3400, name: 'du', anim: 'idle' /* sonst hebt die Redegeste den Koffer vom Boden */, text: 'Den ganzen Sommer bei Großtante Käthe. Was soll da schon passieren.' }]);
      // Ab hier frei: Käthe telefoniert, während man den Koffer zieht. Wer schon da ist, hört den Rest im Lesetempo und ohne die Zeilen mit 1
      s.sound('chime', { vol: .5 }); let da = false; const anruf = telefon(s, [['navi', 'Na? Biste da?'], ['du', 'Gerade ausgestiegen. Auf die Minute pünktlich.'], ['navi', 'Dann isses der falsche Bahnhof.'], ['navi', 'Dass das klar ist: Ich brauch keine Hilfe. Das hat deine Mutter erfunden.'], ['du', 'Sie hat gesagt, dass du das sagst.'], ['navi', 'Ich hab dir was hingestellt. Damit du nicht laufen musst.', 1], ['du', 'Das unter der Plane? Das hat Ohren. Oder Spiegel.', 1]], () => da);
      await s.goto({ ...VORPLATZ, r: 2.4, label: 'Vorplatz', text: 'Käthe ist dran. Geh schon mal los. Vorsichtig, der Koffer hört mit.', erinnerung: 'Laufen: WASD. Umsehen: Maus. Der Koffer rollt nicht von allein. Noch nicht.' }); da = true; s.objective('Hör Käthe zu Ende zu. Sie merkt es sonst.'); await anruf;
      await telefon(s, [['navi', 'Und pass auf den Koffer auf. Den hab ich ’86 bis nach Ungarn geschleppt.'], ['du', 'Er macht so ein Geräusch.'], ['navi', 'Der macht kein Geräusch. Der redet. Hör halt nicht hin.']], () => da);
      // Koffer platzt
      if (s.player.vehicle) s.player.exit?.(true); s.sound('crash', { vol: .7 }); ctx.cam.shake?.(.35); los(); const p = s.pos.clone(), h = s.player.heading, L = [['rolle', 'Kofferrolle', 'Die Rolle. Rollt jetzt besser als vorher.'], ['socke', 'Linke Socke', 'Linke Socke. Die rechte ist seit 2019 verreist.'], ['buch', 'Reiseführer', '„Wittenberg in 90 Minuten“. Ich bleibe drei Monate. Ich lese dann langsam.'], ['buerste', 'Zahnbürste', 'Zahnbürste. Wir reden nicht darüber, wo sie lag.'], ['loeffel', 'Kochlöffel', 'Kochlöffel für Käthe. Blumen wären auch gegangen.'], ['ente', 'Badeente', 'Badeente. Der einzige Vogel hier mit Benehmen.']];
      const dinge = L.map(([art, label, text], i) => { const a = h + .6 + i / L.length * 5.6, d = 4 + i % 3 * 1.7, q = s.frei(p.x - Math.sin(a) * d, p.z - Math.cos(a) * d, .35), mesh = s.prop(art); mesh.scale.setScalar(1.5); return { x: q.x, z: q.z, label, text, mesh, genau: true, r: 1.7 }; }), k2 = s.spawn(s.prop('koffer', { kaputt: true }), { x: p.x - Math.sin(h + 1.57) * .8, z: p.z - Math.cos(h + 1.57) * .8 }); k2.rotation.z = 1.45; k2.position.y += .15; k2.name = 'koffer-kaputt'; k2.traverse((o) => { o.userData.keep = true; });
      s.player.ragdoll?.(.9); s.say('navi', 'Das war der Koffer, oder?').catch(() => {}); await fliegen(s, dinge, { x: k2.position.x, y: k2.position.y, z: k2.position.z }); await s.say('du', 'Ungarn hat er überlebt. Mich nicht.');
      await s.collect(dinge, 'Sammle deine Sachen ein. Würde: optional.', { zaehler: 'Sachen' }); await s.wait(1.2);
      s.data.koffer = { x: p.x, z: p.z };
    });

    // ------------------------------------------------------------------ Martin nimmt die Fahrkarte
    await s.step('fahrkarte', async () => {
      decke(s); const f = s.frei(HBF.x - 14, HBF.z - 14, .5), karte = s.spawn(s.prop('fahrkarte'), { x: f.x, z: f.z, hoch: .06 }); karte.rotation.x = -1.4; karte.scale.setScalar(1.6); const m = s.swan({ x: f.x - 9, z: f.z - 5, heading: -1.5, paper: false });
      await s.goto({ x: f.x, z: f.z, r: 3.6, label: 'Deine Fahrkarte', text: 'Da liegt noch deine Fahrkarte.' });
      s.player.lock('story'); m.laufe([{ x: f.x - .75, z: f.z - .1 }], { speed: 3.4 }); m.dreh(karte.position); const gx = f.x - .75;
      await s.cut([
        { pos: [f.x + 2.6, s.y(f.x, f.z) + .7, f.z + 1.6], look: [gx, s.y(f.x, f.z) + .75, f.z], ms: 3000, name: 'du', text: 'Oh. Ein Schwan. Wie schön.' },
        { pos: [f.x + 1.5, s.y(f.x, f.z) + .55, f.z + .7], look: [gx, s.y(f.x, f.z) + .85, f.z], ms: 1300, tun: () => m.zeig('fressen', 1.2) },
        { pos: [f.x + 1.5, s.y(f.x, f.z) + .55, f.z + .7], look: [gx, s.y(f.x, f.z) + .85, f.z], ms: 2600, name: 'du', text: 'Nein. Nein, nein. Die brauche ich noch.', tun: () => { karte.visible = false; m.papier(true); m.zeig('stolz', 2.4); s.sound('pickup'); } },
        { pos: [f.x + 4.6, s.y(f.x, f.z) + 1.5, f.z + 3], look: [gx - 1, s.y(f.x, f.z) + .7, f.z - .5], ms: 1500, tun: () => m.rufe() }]);
      const r = await s.chase({ wer: 'martin', path: [[gx, f.z], [HBF.x - 20, HBF.z - 20], [HBF.x - 25, HBF.z - 10], [HBF.x - 17, HBF.z - 2], [HBF.x - 8, HBF.z - 10], [HBF.x - 2, HBF.z - 22], [HBF.x - 12, HBF.z - 24], [HBF.x - 22, HBF.z - 12], [HBF.x - 12, HBF.z + 4]].map(([x, z]) => s.frei(x, z, .4)), speed: 4.7, dauer: 11, fang: 1.9, sofort: 3, verloren: 70, text: 'Hol dir die Fahrkarte zurück. Shift: rennen.', label: 'Martin', laut: true, takt: 6, zeilen: ['Das ist ein Super-Sparpreis! Der ist nicht übertragbar!', 'Stehen bleiben! Im Namen der … Tierliebe!'] });
      const a = m.pos.clone(), g = s.y(a.x, a.z); m.fliege([{ x: a.x + 3, y: g + 2.2, z: a.z - 5 }, { x: a.x + 14, y: g + 9, z: a.z - 14 }, { x: 1200, y: g + 17, z: -132 }, { x: 1290, y: g + 30, z: -260 }], { weg: true, speed: 9 });
      await s.cut([{ pos: [a.x - 5, g + 1.2, a.z + 5], look: [a.x + 1, g + 1.4, a.z - 2], bis: { pos: [a.x - 5, g + 1.6, a.z + 5], look: [a.x + 24, g + 13, a.z - 26] }, ms: 3800, name: 'du', text: r.gefangen ? 'Fast. Ich habe eine Feder. Er hat die Fahrkarte.' : 'Er kann ja auch fliegen. Alles, was mir bleibt, ist eine Feder am Ärmel.' }]);
    });

    // ------------------------------------------------------------------ Bolle
    await s.step('bolle', async () => {
      decke(s); const b = s.npc('bolle', { x: HBF.x - 26, z: HBF.z - 4 }), br = s.prop('broetchen'); b.hold(br, 'right'); b.say('Moment mal!', 3); await s.move('bolle', [{ x: s.pos.x - 1.8, z: s.pos.z - .6 }], { speed: 2.5 });
      const n = await s.talk('bolle', ['So. Guten Tag. Bolle. Die Fahrkarte, bitte.', 'du: Hier draußen?', { text: 'Wer am Bahnhof rennt, hat keine. Das ist kein Vorurteil, das sind 34 Dienstjahre.', anim: 'point' }], { frage: 'Also?', options: ['Die hat ein Schwan.', 'Die ist im Koffer. Also, war.', 'Ich bin gar nicht Bahn gefahren.'] });
      if (n === 0) await s.talk('bolle', ['Weiß? Langer Hals? Guckt, als hätte er Abitur? Das ist Martin.', 'Der hat mir im März den Dienstplan gefressen. Vier Tage frei. Ich sag nichts gegen den.']);
      else if (n === 1) await s.talk('bolle', ['Und der Koffer?', 'du: Ist jetzt eher eine Idee.', 'Und die Feder am Ärmel? Ach so. Martin. Sag das doch gleich.']);
      else await s.talk('bolle', ['Am Bahnhof. Mit Feder am Ärmel.', 'du: … Es war ein Schwan.', 'Martin. Der wieder. Da ist sogar die Wahrheit die bessere Ausrede.']);
      await s.talk('bolle', ['du: Ich muss zu Käthe Bornemann. Am Markt.', { text: 'Du bist der Besuch! Dann ist das da drüben für dich. Das unter der Plane.', anim: 'point' }]); b.hold(br, 'right');
    });

    // ------------------------------------------------------------------ Die Schwalbe: enthüllen, antreten, reinlegen
    await s.step('schwalbe', async () => {
      const D = decke(s), boden = ctx.world.height(SCHW.x, SCHW.z), P = (r, h, v) => { const q = seit(r, v); return [q.x, boden + h, q.z]; }, g = seit(-1.3, 0); /* feste Höhe: weder Plane noch Fahrzeug dürfen die Kamera anheben */ if (!s.figuren.has('bolle')) s.npc('bolle', { x: HBF.x - 22, z: HBF.z + 2 }).hold(s.prop('broetchen'), 'right'); s.move('bolle', [seit(2.4, 2.2)], { speed: 2.4, direkt: true }).catch(() => {});
      let auf = false; (async () => { for (const z of ['Steht seit sechs Uhr im Halteverbot. Ich hab’s bewacht. Also danebengestanden und gegessen.', 'Und das mit der Fahrkarte müsste ich eigentlich aufnehmen. Auf Papier. Bei dem Vogel.']) if (!auf) await s.say('bolle', z); })().catch(() => {}); // auf dem Weg, bis die Plane fällt
      await s.use({ x: g.x, z: g.z, r: 2.7, label: 'Plane abziehen', marke: 'Plane', text: 'Schau nach, was unter der Plane steht.' }); auf = true;
      const weg = D.ziehen(1.7), v = await moped(s, { ...SCHW, genau: true }); const zettel = schild(['Nur geliehen.', 'Treten, nicht bitten.', 'Käthe'], .2, .15, true); if (v?.object3d) { zettel.position.set(-.012, 1.022, -.468); zettel.rotation.x = -.34; /* klemmt vor dem Tacho an der Lampenmaske */ v.object3d.add(zettel); s.merke(() => zettel.removeFromParent()); } weg.catch(() => {}); const lack = ctx.t(ctx.schwalbe?.farbe?.name ?? 'Himmelblau');
      // Wer die Plane abzieht, steht links neben ihr, mitten in der Kamerafahrt: für die Vorstellung tritt er rechts hinter die Maschine
      if (!s.player.vehicle) { const q = seit(1.7, -1.75); s.player.teleport(q.x, q.z, Math.atan2(q.x - SCHW.x, q.z - SCHW.z)); }
      s.sound('chime', { vol: .5 }); await s.cut([
        { pos: P(-2.5, .8, 2.5), look: P(0, .7, .1), bis: { pos: P(-2.7, .95, 1.7), look: P(0, .6, 0) }, ms: 2300, fov: 44 },
        { pos: P(-1.45, .55, 2.75), look: P(.05, .52, .3), bis: { pos: P(-2.75, .85, -.6), look: P(0, .52, -.1) }, ms: 4200, fov: 42, name: 'bolle', text: `Eine Schwalbe. Baujahr 83. ${lack}. Da kriegen Leute feuchte Augen, die nicht mal bei Zwiebeln weinen.`, tun: () => s.sound('fanfare', { vol: .45 }) },
        { pos: P(-.3, 1.42, -.5), look: P(-.02, .96, .4), ms: 3600, fov: 36, name: 'du', text: '„Nur geliehen. Treten, nicht bitten. Käthe.“' }]);
      s.reward({ vehicle: 'moped', text: 'Geliehen. Bis heute Abend.', titel: 'Käthes Schwalbe' });
      const ostsee = s.say('bolle', 'Dreimal Ostsee und zweimal zurück. Einmal hat Käthe den Zug genommen. Da war sie beleidigt. Also die Schwalbe.'); ostsee.catch(() => {});
      const ab = s.tick(() => { if (s.player.vehicle) { zettel.removeFromParent(); ab(); } });
      await antreten(s, v, { wer: 'bolle', vor: () => ostsee, hilft: ['Rutsch mal, ich tret einmal mit. Das ist Amtshilfe.', 'Noch mal Amtshilfe. Dafür gibt’s ein Formular. Das hat der Schwan.'], spruch: (n, gut, fehl) => { const text = gut ? ['', 'Sie hustet. Das ist ein gutes Zeichen.', 'Jetzt überlegt sie.', ''][n] : ['Das war die Fußraste.', 'Nich streicheln. Treten.', 'Red ihr gut zu. Aber leise, ich steh hier in Uniform.', 'Käthes Neffe Manfred hat neun gebraucht. Kein Druck.'][fehl - 1]; return text && { text, frist: 2.4 }; /* wer schnell tritt, hört den laufenden Satz zu Ende, alte Sprüche entfallen */ } });
      s.say('bolle', 'Läuft! Hörst du? Zweitakt. Andere zahlen dafür Eintritt.').catch(() => {}); const n = legt(s, v);
      await s.gates([[2.1, 9], [-2.2, 18], [2.1, 27]].map(([r, w]) => seit(r, w)), { breite: 4.6, text: 'W ist Gas, S ist Bremse. Mit A und D reinlegen, einmal durch die Kegel.', erinnerung: `Gas ist ${s.ctx.t(s.ctx.input.label('fwd'))}. Sie beißt nicht. Sie ruckelt.`, bei: (i) => { if (i === 1) s.say('bolle', 'Reinlegen! Nicht lenken, reinlegen!', { frist: 2.5 }).catch(() => {}); } }); n.aus();
      const grad = Math.round(Math.max(n.links, n.rechts)); s.say('bolle', grad > 24 ? `${grad} Grad! Da schleift ja gleich die Fußraste. Ich hab nichts gesehen.` : grad > 11 ? 'Geht doch. Noch zehn Grad mehr, dann mag sie dich.' : 'Das war jetzt eher Rollator. Aber sicher. Ich notiere: sicher.').catch(() => {});
    });

    // ------------------------------------------------------------------ Erste Fahrt: zum Markt, Schnipsel einsammeln, Martin fliegt mit
    await s.step('fahrt', async () => {
      const ziel = { x: 336, z: 111 }, O = [{ x: 1121, z: -78 }, { x: 826, z: 276 }, { x: 608, z: 195 }, ziel], W = O.slice(1).flatMap((q, i) => s.route(O[i], q, i < 2 ? 'car' : 'foot').slice(i ? 1 : 0)); if (!s.player.vehicle) await moped(s, { warten: true, text: 'Auf die Schwalbe (F).' });
      // Wer mittendrin aufhört, fährt da weiter, wo er war: alle 60 m und bei jedem Schnipsel ein Zwischenstand
      const F = s.data.funde ??= [], vor = F.length; let stand = { x: s.pos.x, z: s.pos.z }; const merker = s.tick(() => { const v = s.player.vehicle; if (v && !v.airborne && !s.player.locked && s.weit(stand) > 60) { stand = { x: s.pos.x, z: s.pos.z }; s.sichern(); } });
      s.unterwegs([{ x: 1121, z: -40, r: 26, text: 'Hör ich da Zweitakt? Immer Richtung Altstadt. Kommst du an Kopfsteinpflaster und die Zähne klappern: richtig.' }, { x: 1036, z: 106, r: 30, wer: 'du', tun: () => s.sichern(), text: 'Da liegt ein Stück von meiner Platzkarte. Die hat er also auch. Er frisst sie gar nicht. Er dekoriert.' }, { x: 924, z: 252, r: 30, tun: () => s.sichern(), text: 'Shift, dann machste dich flach. Sieht albern aus. Hilft aber.' }, { x: 868, z: 270, r: 26, text: 'Rechts die Luthereiche. Christnacht 1904 hat die einer angesägt. Den Täter hat keiner gefunden. Bolle sagt, er ist dran.' }, { x: 700, z: 226, r: 26, tun: () => s.sichern(), text: 'Links das Lutherhaus. Er hat gepredigt, sie hat das Bier gebraut und die Rechnungen bezahlt. Rat mal, wer müder war.' }, { x: 410, z: 137, r: 22, wer: 'du', text: 'Rechts die Nummer 31. Eine Tafel für Faust. Der mit dem Teufel. Und ich mach mir Sorgen um einen Koffer.' }]);
      begleiter(s, W, { von: { x: 600, z: 193 }, meter: 170, zeilen: [['du', 'Ist das … Der fliegt neben mir her.'], ['du', 'Er guckt rüber. Er guckt auf den Tacho.'], ['navi', 'Fährste ein Rennen mit dem Schwan? Lass dich nicht reizen, der kennt die Abkürzungen.']] });
      // Schnipsel auf dem Weg: Punkte auf der Fahrbahn (nicht dem Fußweg daneben), zwei davon in der Collegienstraße
      const schn = ['Platz', 'karte, ', 'Wagen 9', ', Platz', ' 96,', ' Fens', 'ter'], G = []; let sum = 0, nx = 105; for (let i = 1; i < W.length && G.length < schn.length; i++) { const l = Math.hypot(W[i].x - W[i - 1].x, W[i].z - W[i - 1].z); while (sum + l > nx && G.length < schn.length) { const k = (nx - sum) / l, m = s.prop('blatt'); m.scale.setScalar(1.7); G.push({ nr: G.length, x: W[i - 1].x + (W[i].x - W[i - 1].x) * k, z: W[i - 1].z + (W[i].z - W[i - 1].z) * k, mesh: m, r: 3.6, hoch: .8 }); nx += 150; } sum += l; }
      let da = false; const sam = s.collect(G.filter((g) => !F.includes(g.nr)), null, { still: true, marken: false, zaehler: 'Platzkarte', bis: () => da, bei: (it) => { F.push(it.nr); s.data.schnipsel = F.length; s.toast(`„${schn[F.length - 1]}“`); s.sichern(); }, stand: (k) => schn.slice(0, vor + k).join('') || '…' });
      // Zwischenziele halten die Pfeile auf der Straße mit den Schnipseln; wer schon weiter ist (fortgesetzt, andere Straße), muss nicht zurück
      for (const z of [{ x: 826, z: 276, label: 'Richtung Altstadt', text: 'Fahr Richtung Altstadt. Unterwegs liegt deine Platzkarte, in Raten.' }, { x: 608, z: 195, label: 'Collegienstraße', text: 'Am Lutherhaus vorbei in die Collegienstraße.' }]) if (s.pos.x > z.x) await s.goto({ ...z, r: 30, ring: false, vorbei: () => s.pos.x < z.x - 40 });
      await s.goto({ ...ziel, x: ziel.x + 22, z: ziel.z + 6, r: 9, route: s.weit({ x: 480, z: 165 }) < 190 ? false : undefined, label: 'Altstadt', text: 'Immer geradeaus. Die Schnipsel kennen den Weg.' }); da = true; merker(); await sam; s.data.schnipsel = F.length;
    });

    // ------------------------------------------------------------------ Reisegruppe steht im Weg: absteigen, durchgehen, pfeifen
    await s.step('gruppe', async () => {
      const A = s.strasse(330, 109, true), h = A.heading, qx = Math.cos(h), qz = -Math.sin(h), vx = -Math.sin(h), vz = -Math.cos(h), sinn = (s.pos.x - A.x) * vx + (s.pos.z - A.z) * vz > 0 ? 1 : -1, farbe = ['tourist', 'tourist', 'oma', 'opa', 'tourist', 'regen'], L = [], O = (q, v) => ({ x: A.x + qx * q + vx * v * sinn, z: A.z + qz * q + vz * v * sinn });
      for (let i = 0; i < 6; i++) L.push(s.npc('t' + i, { name: 'Reisegruppe', outfit: farbe[i], seed: 200 + i * 7, female: i % 2 === 0, ...O((i - 2.5) * 1.2, -(i % 2) * .9), heading: h + (sinn > 0 ? Math.PI : 0), wach: false, genau: true }));
      const F = s.npc('fuehrerin', { name: 'Gästeführerin', outfit: 'katharina', female: true, seed: 71, ...O(.4, -2.6), heading: h + (sinn > 0 ? 0 : Math.PI), genau: true, wach: false, anim: 'point' }); s.swan({ ...O(2.6, -7), heading: h, paper: true });
      const zu = kordel(s, A, O, h, 1.5); // Absperrung quer über die Straße, in der Mitte offen für Fußgänger
      await s.goto({ ...O(0, 8), r: 5, label: 'Stau', text: 'Weiter zum Markt. Da vorn steht jemand. Viele Jemande.' }); if (s.player.vehicle) s.player.vehicle.vel?.multiplyScalar?.(.2);
      await s.say('fuehrerin', 'Und hier, meine Damen und Herren: ein Gullydeckel. 1987. Original.'); await s.say('t2', 'Ooooh.');
      let n = 0; const taste = () => s.player.vehicle ? 'horn' : 'talk', worte = [['t0', 'Haben Sie das gehört? Ein echtes Stadtgeräusch!'], ['t3', 'Nicht bewegen! Sonst läuft es weg!'], ['fuehrerin', 'Ein junger Mensch in Eile. Bitte zur Seite, der ist nicht original. Fußgänger durch die Mitte, Fahrzeuge nach der Fragerunde.']]; s.objective('Mach dich bemerkbar.'); let frei = false;
      const knipsen = () => { for (const f of L) f.dreh(s.pos).play('cheer', { once: true }); s.sound('click', { vol: .8 }); };
      let alt = ''; const prompt = () => { const k = n + taste(); if (k === alt) return; alt = k; ctx.ui.prompt('story', n < 3 ? `[${ctx.t(ctx.input.label(taste()))}] ${s.player.vehicle ? 'Hupen' : '„Entschuldigung?“'}` : null, { key: taste(), label: 'Bemerkbar machen' }); };
      await s.until(() => { if (n >= 3) return true; const d = s.weit(A); if (d > 30) { if (alt) { alt = ''; ctx.ui.prompt('story', null); } return false; } prompt(); if (!frei && (ctx.input.pressed('horn') || ctx.input.pressed('talk')) && d < 16) { frei = true; n++; if (!s.player.vehicle) s.player.person?.say?.('Entschuldigung?', 1.6); knipsen(); const [w, t] = worte[n - 1]; s.say(w, t).then(() => { frei = false; }, () => {}); } return false; }, { hilf: () => { n = 3; } }); ctx.ui.prompt('story', null);
      L.forEach((f, i) => { const e = i < 3 ? -1 : 1, p = O(e * (2.3 + i % 3 * .8), -(1 + i % 2 * 1.1)), q = s.frei(p.x, p.z, .35, 3); s.move('t' + i, [q], { speed: 1.7, direkt: true }).then(() => { const m = O(0, -1.5); f.dreh(m); }, () => {}); }); s.move('fuehrerin', [s.frei(O(-3.6, -3.4).x, O(-3.6, -3.4).z, .35, 3)], { speed: 1.7, direkt: true }).catch(() => {}); s.martin?.rufe();
      await s.goto({ ...O(0, -11), r: 3.4, label: 'Durch die Mitte', text: 'Steig ab (F) und geh zu Fuß durch die Gruppe.', erinnerung: 'Mit der Schwalbe lassen sie dich nicht durch. F zum Absteigen.' }); zu();
      if (s.player.vehicle) await s.say('fuehrerin', 'Und das, meine Damen und Herren, nennt man eine Umgehungsstraße.');
      else {
        s.say('navi', 'Hast du sie stehen lassen? Pfeif mal. Zwei Finger, einmal kräftig. Die hört auf mich, die hört auch auf dich.').catch(() => {}); await pfeifen(s, { text: `Die Schwalbe steht noch drüben. Pfeif nach ihr (${ctx.t(ctx.input.label('schwalbe'))}).` });
        for (const f of L) f.dreh(s.pos).play('cheer', { once: true }); s.sound('click', { vol: .8 }); s.sound('cheer', { pos: F.pos, vol: .5 }); await s.say('t0', 'Die fährt von allein! Ist die elektrisch?'); await s.say('du', 'Nee. Erzogen.'); await s.say('fuehrerin', 'Und das, meine Damen und Herren, steht nicht im Reiseführer.');
      }
      s.say('t4', 'Schauen Sie, ein Schwan! Mit Prospekt!').catch(() => {});
    });

    // ------------------------------------------------------------------ Käthe
    await s.step('kaethe', async () => {
      const E = eck(s), k = s.npc('kaethe', { ...E.p(2.6, -1.9), anim: 'wave' }), z = E.p(-1.8, -6); s.spawn(s.prop('tafel', { text: ['HEUTE', 'Bratwurst', 'Milchreis', 'Milchreis mit', 'Bratwurst', '(kein Witz)'] }), { ...E.p(-2.5, -1.6), heading: E.heading + .4 });
      s.unterwegs([{ x: 200, z: 72, r: 24, text: 'Ich hör dich schon! Nee. Das ist der Müllwagen.' }, { x: 80, z: 42, r: 22, text: 'Jetzt aber. Winkewinke. Und nicht vors Rathaus stellen, da gucken sie.' }]); s.swan({ ...E.p(-13, -12), heading: 1, paper: true });
      await s.approach('kaethe', 'Such Käthe am Markt. Folge dem Bratwurstgeruch.', { ruf: 'Hierher! Du mit meiner Schwalbe!', marke: 'Käthe', r: 3.4 }); if (s.player.vehicle) { s.player.exit?.(true); }
      const n = await s.talk('kaethe', [{ text: 'Da isses ja, das Kind. Lass dich angucken. Dünn.', anim: 'clap' }, 'du: Ich hab gerade gegen einen Schwan verloren.', 'Gegen Martin verliert jeder. Das Ordnungsamt hat’s mal mit einem Formular versucht.', 'du: Und?', 'Das Formular war lecker. Und die Schwalbe hat dich behalten? Gut. Die ist wählerischer als ich.', { text: 'Und wo ist mein Koffer?', anim: 'point' }], { options: [
        { text: 'Der kommt nach. In Teilen.', antwort: ['Der hat den Balaton überlebt, den Zoll und deinen Onkel Manfred. Und dann kommst du.'] },
        { text: 'Welcher Koffer?', antwort: ['Aha. So eine Sorte bist du. Gut. Ich mag Leute, die schnell denken. Abgewaschen wird trotzdem.'] },
        { text: 'Ich hab dir einen Kochlöffel mitgebracht.', antwort: ['Einen Kochlöffel. Andere bringen Blumen.', { text: 'Der ist gut. Der liegt gut in der Hand. Der bleibt.', ms: 2800 }] }] }); s.data.koffer = n;
      if ((s.data.schnipsel ?? 0) >= 5) { await s.talk('kaethe', ['Was hast’n da für Schnipsel?', 'du: Meine Platzkarte. Wagen 9, Platz 96.', { text: 'Sechsundneunzig.', ms: 2200 }, 'du: Fenster.', 'Na dann. Hier, für die Mühe.']); s.reward({ money: 10, titel: 'Puzzeln lohnt sich', text: s.data.schnipsel >= 7 ? 'Platzkarte vollständig' : 'Platzkarte fast vollständig' }); }
      await s.talk('kaethe', ['Also. Dein Zimmer ist oben, das Klo auf halber Treppe, und die Arbeit steht hier.', 'du: Jetzt gleich?', { text: 'Nee. Vorhin.', ms: 1900 }]); void z;
    });

    // ------------------------------------------------------------------ Brötchen: das erste Minispiel, gleich nach der Begrüßung
    await s.step('broetchen', async () => {
      const E = eck(s); s.npc('kaethe', { ...E.p(2.6, -1.9) }); if (s.player.vehicle) s.player.exit?.(true); s.sound('horn', { vol: .5, rate: .6 }); if (s.weit(s.figuren.get('kaethe')) > 4.5) await s.approach('kaethe', 'Käthe winkt mit einer Zange.', { ruf: 'Ansturm!' }); else await s.wait(.9);
      await s.talk('kaethe', ['Hörste? Der Reisebus. Vierzig Leute, alle Hunger, keiner Kleingeld.', 'du: Was soll ich machen?', { text: 'Brötchen. Bis es aufhört.', ms: 2200 }, 'Und lass den Schwan nicht an die Wurst.']);
      const r = await s.game('broetchen', { medal: 0, wer: 'kaethe', verloren: 'Der Bus ist noch da. Die Leute auch. Und jetzt sind sie hungrig und enttäuscht.' }); // jeder zu Ende gespielte Lauf zählt, Gold hat den besten Satz
      if (!r.skipped && !r.fehlt) await s.say('kaethe', ['Die Hälfte ist satt. Die andere Hälfte kommt morgen wieder. Das nennt man Stammkundschaft.', 'Alle versorgt, keiner verletzt. Das hatten wir auch schon anders.', 'Nu guck an. Vierzig Leute, und keiner hat gemeckert. Ich mach mir Sorgen.', 'Kind. Das war schneller als ich. Sag das keinem.'][r.medal ?? 0]);
    });

    // ------------------------------------------------------------------ Drei Bestellungen
    await s.step('kellnern', async () => {
      const E = eck(s), T = [E.p(-3.6, -5.2), E.p(.4, -7.2), E.p(4.6, -5.4)], theke = { ...E.p(0, -1.9), r: 2 }; s.npc('kaethe', { ...E.p(2.6, -1.9) }); s.martin?.setVisible(true); T.forEach((t) => { const f = s.frei(t.x, t.z, .6, 6); t.x = f.x; t.z = f.z; s.spawn(s.prop('tisch'), t); s.collider({ type: 'circle', x: t.x, z: t.z, r: .38, y0: s.y(t.x, t.z) - .5, y1: s.y(t.x, t.z) + 1.08, kind: 'tisch' }); });
      const gast = (id, i, o) => s.npc(id, { ...o, ...s.frei(T[i].x + .1, T[i].z - .95, .35, 3), anim: 'lean', heading: undefined });
      const bringe = async (id, i, text) => { const f = s.figuren.get(id), t = s.prop('teller'); t.scale.setScalar(1.25); s.player.person?.hold?.(t, 'right'); s.sound('sizzle', { vol: .6 }); await s.goto({ x: T[i].x, z: T[i].z, r: 2.1, label: f.name, text, ring: false }); s.player.person?.hold?.(null, 'right'); t.removeFromParent(); s.spawn(t, { x: T[i].x, z: T[i].z, hoch: 1.07 }); s.sound('wood', { vol: .4 }); };
      /** eine gemerkte Bestellung aufsagen, bis sie stimmt. richtig = Nummer; jeder Fehler kostet Trinkgeld */
      let patzer = 0; const merk = async (frage, l, richtig, falsch) => { for (;;) { s.player.lock('story'); const n = await s.frage(frage, l, 'kaethe'); s.player.unlock('story'); if (n === richtig || s.auto) return; patzer++; await s.talk('kaethe', falsch[n] ?? ['Nee.']); } };
      await s.talk('kaethe', ['Der Bus ist durch. Jetzt kommen die, die sitzen. Beziehungsweise lehnen.', 'Drei Tische, drei Leute. Und immer genau das, was die meinen. Nicht das, was die sagen.', 'Alle drei auf einmal. Merken, nicht aufschreiben. Papier frisst hier der Schwan.']);
      // 1: wie immer
      gast('kalle', 0, { name: 'Kalle', outfit: 'arbeiter', seed: 88 }); gast('touri', 1, { name: 'Frau aus Kiel', outfit: 'tourist', female: true, seed: 95 }); await s.approach('kalle', 'Nimm die erste Bestellung auf.', { label: 'Bestellung aufnehmen' });
      await s.talk('kalle', ['Einmal wie immer.', 'du: Ich bin heute den ersten Tag hier.', 'Dann einmal wie immer, aber mit Geduld.']); await s.say('kaethe', 'Kalle! Wurst im Brötchen, Senf drunter! Nie drüber! Drüber gab’s 2014 Streit!');
      // 2: Milchreis mit Bratwurst
      await s.approach('touri', 'Nächster Tisch.', { label: 'Bestellung aufnehmen' }); await s.talk('touri', ['Entschuldigung, auf der Tafel steht „Milchreis mit Bratwurst“. Zusammen?', 'Das ist doch ein Druckfehler. In der Lutherstadt! Wie peinlich.', 'Ich nehme das, was gemeint ist.']);
      // 3: Tetzlaff
      const te = gast('tetzlaff', 2, {}); te.say('Bedienung? Gibt es hier eine App?', 4); await s.approach('tetzlaff', 'Der Herr im Anzug winkt. Mit einem Telefon.', { label: 'Bestellung aufnehmen' });
      const n = await s.talk('tetzlaff', ['Tetzlaff. Doktor Tetzlaff. Einen doppelten Espresso. Ich zahle per App.', 'du: Hier zahlt man mit Geld.', { text: 'Wie rustikal. Wissen Sie, dass dieser Imbiss im eingeschränkten Halteverbot steht? Seit 1991?', anim: 'point' }, 'Ablass 2.0. Meine App. Sie parken falsch, Sie zahlen 4,80, Ihnen ist vergeben. Vollautomatisch.'], { options: [
        { text: 'Hatten wir das nicht schon mal? Mit Kasten?', antwort: ['Der Kasten hatte Potenzial. Es fehlte die Benutzerführung.'] },
        { text: 'Und wer vergibt da?', antwort: ['Ein Server in Bitterfeld.'] },
        { text: 'Ich hole mal den Kaffee.', antwort: ['Espresso.', 'du: Ich hole mal den Kaffee.'] }] }); s.data.tetz = n;
      // An der Theke alle drei aus dem Kopf, danach wird verteilt
      await s.use({ ...theke, label: 'Drei Bestellungen aufsagen', marke: 'Theke', text: 'Alle drei im Kopf? Dann ab an die Theke.' });
      await merk('Einmal wie immer, für Kalle.', ['Wurst im Brötchen, Senf drüber', 'Wurst im Brötchen, Senf drunter', 'Milchreis, zum Reden'], 1, [['Drüber? Willste, dass 2014 wieder losgeht?'], null, ['Kalle redet nicht. Kalle baggert.']]);
      await merk('Sie nimmt, „was gemeint ist“.', ['Milchreis', 'Bratwurst', 'Milchreis mit Bratwurst'], 2, [['Halb richtig. Und wo ist die Wurst?'], ['Halb richtig. Und worauf liegt die?'], null]);
      await merk('Ein doppelter Espresso, bitte.', ['Kaffee, klein', 'Kaffee, zweimal klein', 'Leitungswasser mit Haltung'], 1, [['Doppelt hat er gesagt. Doppelt ist zweimal.'], null, ['Schöne Idee. Aber der zahlt ja.']]);
      await s.say('kaethe', patzer ? 'Na also. Irgendwann stimmt’s immer.' : 'Alles gemerkt. Dann merkste dir ja auch, wo der Abwasch steht.');
      await bringe('kalle', 0, 'Bring Kalle seine Wurst.'); await s.talk('kalle', [{ text: 'Senf drunter.', ms: 1800 }, { text: 'Du bleibst.', ms: 1800, anim: 'clap' }]);
      await bringe('touri', 1, 'Bring ihr den Druckfehler.'); await s.talk('touri', ['Das kann man doch nicht … Oh.', { text: 'Oh. Oh nein. Das ist ja gut.', anim: 'cheer' }, 'Das darf in Kiel niemand erfahren.']);
      await bringe('tetzlaff', 2, 'Bring ihm zweimal klein.'); s.martin?.setze({ ...s.frei(T[2].x + 2.2, T[2].z - 1.6, .4), paper: false }); await s.talk('tetzlaff', ['Das sind zwei Kaffee.', 'du: Doppelt.', 'Hm. Logisch. Hier, meine Karte. Falls Sie mal sündigen.', { text: 'Wo ist denn … Eben lag sie noch hier.', tun: () => { s.martin?.papier(true).zeig('stolz', 4); s.sound('quack', { rate: .6, vol: .5 }); }, ms: 3400 }]);
      s.move('tetzlaff', [E.p(16, -16)], { speed: 1.7 }).then(() => s.weg('tetzlaff'), () => {}); await s.say('kaethe', 'Der Schwan hat Geschmack. Karten von dem frisst er alle.'); s.reward({ money: Math.max(3, 15 - 3 * patzer), titel: 'Trinkgeld', text: 'Drei Tische, keine Schlägerei' });
    });

    // ------------------------------------------------------------------ Suppe für den Küster: ruhig hin, schnell zurück
    await s.step('suppe', async () => {
      const E = eck(s), platz = s.frei(E.p(6.8, -5.4).x, E.p(6.8, -5.4).z, 1.2, 8); s.npc('kaethe', { ...E.p(5.2, -3.6) }); if (s.player.vehicle) s.player.exit?.(true); const v = await moped(s, { ...platz, heading: E.heading + Math.PI / 2 }), kue = s.npc('kuester', { name: 'Küster', outfit: 'opa', seed: 312, age: 66, ...s.frei(-352, -13, .5), anim: 'wave' });
      await s.approach('kaethe', 'Käthe steht mit einem Topf neben der Schwalbe.', { ruf: 'Haste ’ne ruhige Hand?', label: 'Topf ansehen' });
      await s.talk('kaethe', ['Kartoffelsuppe. Für den Küster, drüben an der Schlosskirche. Der hat’s mit dem Magen.', 'du: Und die kommt …', 'Hinten drauf. Der Deckel ist mehr so eine Idee.'], { options: [
        { text: 'Klar kann ich das.', antwort: ['Das hat dein Onkel Manfred auch gesagt. Der Zaun steht heute noch schief.'] },
        { text: 'Ich hatte vorhin meine erste Fahrstunde.', antwort: ['Bei Bolle? Der hat selber keinen Schein. Der hat nur die Mütze.'] }] });
      await s.talk('kaethe', ['Merk dir eins: Reinlegen ist gut, da bleibt sie im Topf. Vollbremsen ist schlecht, da ist sie Pflaster.']);
      const T = topf(s, v, { rufe: [['du', 'Huch. Das war ein Esslöffel. Höchstens zwei.', { frist: 1.5 }], ['navi', 'Ich hör’s bis hier schwappen!', { frist: 1.5 }], ['du', 'Die Schlossstraße riecht jetzt nach Majoran.', { frist: 1.5 }]], leer: 'Der Topf ist leer. Die Tauben sind satt, der Küster nicht.' });
      await moped(s, { warten: true, text: 'Steig auf (F). Der Topf sitzt schon.' }); s.unterwegs([{ x: -190, z: 1, r: 18, wer: 'du', text: 'Die Schlossstraße. Am Ende steht eine Kirche mit einer sehr bekannten Tür.' }]);
      const hin = await s.gates([[-62, 14], [-112, 8], [-160, 3], [-215, 0], [-275, 0], [-326, -8]], { strasse: true, breite: 5.4, zeit: 13, text: 'Bring die Suppe zur Schlosskirche. Bremse antippen, nicht reinhauen.', verloren: 'Kalt. Kalte Kartoffelsuppe heißt Tapetenkleister.' });
      await s.approach('kuester', 'Halt beim Küster an.', { label: 'Suppe übergeben', ruf: 'Ist das Majoran?' }); const rest = Math.round(T.rest()); s.data.suppe = rest; T.aus();
      await s.talk('kuester', [rest > 75 ? 'Heiß. Und voll. Das hat Manfred in elf Jahren nicht geschafft.' : rest > 40 ? 'Zwei Drittel. Den Rest hol ich mir von der Straße.' : 'Oh. Ein Topf. Mit Erinnerung an Suppe.', 'Käthe hat eben angerufen. Da rollt der nächste Reisebus an. Sie hat noch was gesagt, aber das sage ich hier nicht laut.', { text: 'Fahr hintenrum. Und jetzt darfst du.', anim: 'point' }]); if (rest > 75) s.reward({ money: 8, titel: 'Trinkgeld', text: 'Suppe vollständig' });
      if (!s.player.vehicle) await moped(s, { warten: true, text: 'Auf die Schwalbe, und zurück. Diesmal schnell.' }); s.swan({ ...s.strasse(-250, -29, true), heading: 0, paper: true, mode: 'gehen' }); s.martin.setze({ x: s.martin.x, z: s.martin.z + 4.2, heading: 0 }); s.unterwegs([{ x: -245, z: -30, r: 16, wer: 'du', text: 'Hallo, Martin. Ich sehe, du liest.' }]);
      const zurueck = await s.gates([[-300, -26], [-245, -30], [-180, -36], [-112, -44], [-58, -48], [-51, -18]], { strasse: true, breite: 5.4, zeit: 9, text: 'Vor dem zweiten Reisebus zurück bei Käthe sein. Shift: flach machen.', verloren: 'Der Bus war schneller. Vierzig Leute gegen eine Käthe. Die vierzig tun mir leid.' }); s.data.runde = Math.round(hin + zurueck);
      await s.goto({ ...E.p(3, -7), r: 6, label: 'Käthe', text: 'Zurück zu Käthe. Bremsen nicht vergessen.' }); await s.say('kaethe', zurueck < 34 ? `${Math.round(zurueck)} Sekunden. Manfred hat zwei Tage gebraucht. Mit Bergung.` : `${Math.round(zurueck)} Sekunden. Gründlich. Ich sag mal gründlich.`); await s.say('du', 'Und der Bus?'); await s.say('kaethe', 'Vorbeigefahren. Der wollte nach Torgau.'); void kue;
    });

    // ------------------------------------------------------------------ Feierabend
    await s.step('feierabend', async () => {
      await s.fade(true); const E = eck(s), k = s.npc('kaethe', { ...E.p(-1.4, -4.4), heading: E.heading + 2.6 }), st = [E.p(-1.4, -4.4), E.p(.4, -4.9)].map((p) => s.frei(p.x, p.z, .5, 4)); s.weg('kalle'); s.weg('touri'); s.weg('tetzlaff'); s.weg('kuester'); s.npc('bolle', { ...E.p(3.4, -4.2), anim: 'lean' }).hold(s.prop('broetchen'), 'right'); await s.hour(17.5); await moped(s, { ...s.frei(E.p(5.4, -7.4).x, E.p(5.4, -7.4).z, 1.2, 8), heading: E.heading + 1.2 });
      k.stelle({ ...st[0], heading: E.heading + 1.9, anim: 'idle' }); await s.teleport(st[1].x, st[1].z, E.heading - 1.3, { hart: true }); const m = s.swan({ x: st[1].x - 9, z: st[1].z - 7, heading: E.heading + 3, paper: true }); await s.fade(false);
      const y = s.y(E.x, E.z); s.hour(19.4, { ms: 6500 }).catch(() => {}); await s.cut([{ pos: [E.p(-13, -17).x, y + 7, E.p(-13, -17).z], look: [E.x, y + 1.6, E.z], bis: { pos: [E.p(-6, -13).x, y + 3, E.p(-6, -13).z], look: [E.x, y + 1.3, E.z] }, ms: 6600, name: '', text: 'Vierzig Brötchen, eine Schwalbe und ein halber Sonnenbrand später.' }]);
      const n = await s.talk('kaethe', ['So. Jetzt sitzen. Beziehungsweise stehen, die Stühle hat Bolle.', { wer: 'bolle', text: 'Beweismittel.' }, 'Das mit der Hilfe hat deine Mutter trotzdem erfunden.', 'Aber haste gut gemacht heute. Sag ich nur einmal.'], { options: [
        { text: 'Danke, Käthe.', antwort: ['Nu werd nicht weich. Morgen wird’s schlimmer.'] },
        { text: 'Kannst du das noch mal sagen?', antwort: [{ text: 'Nee.', ms: 1500 }] },
        { text: 'Was ist das eigentlich für ein Fest, von dem alle reden?', antwort: ['Stadtfest. Drei Tage, ganz Wittenberg verkleidet sich, und am Ende weint einer an der Bratwurst.', { wer: 'bolle', text: 'Das war einmal. Und es war Rauch.' }] }] }); void n;
      await s.talk('kaethe', ['Morgen gehste rüber in den Cranach-Hof. Der Jona muss die Plakate fürs Fest drucken und kommt nicht nach.', 'du: Ich kann nicht drucken.', 'Du konntest heute früh auch noch kein Moped.', 'So. Und jetzt den Schlüssel.', 'du: Ach so. Klar. War ja nur geliehen.', { text: 'Mich hat sie heute früh zweimal abgeworfen. Dich hat sie behalten.', anim: 'think' }, 'Steck ihn wieder ein. Und den Zettel schmeißte weg.']);
      s.reward({ money: 20, vehicle: 'moped', titel: 'Die Schwalbe', text: 'Nicht geliehen. Deine.' }); await s.wait(1.6);
      await s.talk('kaethe', ['du: Soll ich dich heimfahren? Hinten ist Platz.', { text: 'Hinten.', ms: 1700 }, { text: '…', ms: 1600, stumm: true }, 'Nee. Hinten sitz ich nicht. Frag nicht.']);
      // Acht Uhr: Käthe geht. Warum, erzählt erst Kapitel 7
      if (ctx.sky.hour < 20) s.hour(20, { ms: 4000 }).catch(() => {}); const K = { x: k.x, z: k.z }, L = (v) => { const l = Math.hypot(v.x - K.x, v.z - K.z) || 1; return [(v.x - K.x) / l, (v.z - K.z) / l]; }, [dx, dz] = L(s.pos), hin = { x: 35.4, z: 14.2 } /* Haustür an der Ostseite des Markts */, [wx, wz] = L(hin), o = dz * wx - dx * wz > 0 ? -1 : 1, seite = Math.hypot(K.x - dz - E.x, K.z + dx - E.z) > Math.hypot(K.x + dz - E.x, K.z - dx - E.z) ? 1.9 : -1.9;
      const vor = (f) => [K.x + (dx * 2.9 - dz * seite) * f, y + 1.5, K.z + (dz * 2.9 + dx * seite) * f], kk = [K.x, y + 1.3, K.z], nach = { pos: [K.x - wx * 2.6 - wz * .9 * o, y + 1.9, K.z - wz * 2.6 + wx * .9 * o], look: [K.x + wx * 9, y + 1, K.z + wz * 9] };
      await s.cut([{ pos: vor(1), look: kk, bis: { pos: vor(.7), look: kk }, ms: 4500, tun: () => { k.dreh(s.pos); (async () => { for (let i = 0; i < 3; i++) { s.sound('churchbell', { vol: .7 }); await s.wait(1.5); } })().catch(() => {}); } }, { pos: vor(.7), look: kk, ms: 2400, name: 'kaethe', text: 'Acht. Feierabend.' },
        { ...nach, ms: 2600, name: 'du', text: 'Warum um acht?', tun: () => { s.move('kaethe', [hin], { speed: 1.5, direkt: true }).then(() => { s.weg('kaethe'); s.sound('door', { pos: { x: hin.x, y: y + 1, z: hin.z }, vol: .7 }); }, () => {}); } }, { ...nach, hart: false, ms: 8000, name: 'bolle', text: 'Jeden Abend, auf den Schlag. Hab ich in 34 Dienstjahren nicht ermittelt. Und ich hab gefragt.' }]); const a = m.pos.clone(), g = s.y(a.x, a.z);
      await s.cut([{ pos: [a.x + 2.4, g + .8, a.z + 1.9], look: [a.x, g + .85, a.z], ms: 3400, name: 'du', text: 'Der hat immer noch meine Fahrkarte.', tun: () => m.zeig('stolz', 5) }, { pos: [a.x + 3.4, g + 1.1, a.z + 2.8], look: [a.x, g + .9, a.z], bis: { pos: [a.x + 6, g + 1.6, a.z + 5], look: [a.x - 8, g + 9, a.z - 14] }, ms: 3600, name: 'bolle', text: 'Der sammelt. Frag nicht, was er damit baut.', tun: () => m.fliege([{ x: a.x - 3, y: g + 2, z: a.z - 4 }, { x: a.x - 14, y: g + 12, z: a.z - 22 }, { x: a.x - 50, y: g + 26, z: a.z - 90 }], { weg: true }) }]);
    });

    // ------------------------------------------------------------------ Abendrunde: keine Uhr, kein Topf, freiwillig. Danach fällt im leeren Hof ein Stein aus der Wand
    await s.step('runde', async () => {
      const R = [[-62, 14], [-160, 3], [-275, 0], [-326, -8, 1.45], [-300, -26], [-180, -36], [-58, -48], [-51, -18]]; if (!s.figuren.get('kaethe')?.weg) s.weg('kaethe');
      if (await s.frage('Der Schlüssel ist noch warm.', ['Eine Runde. Nur so.', 'Morgen. Ich kann nicht mehr stehen.']) === 0) {
        await moped(s, { warten: true, text: 'Auf die Schwalbe (F). Diesmal ohne Grund.' }); const h0 = ctx.sky.hour, h1 = Math.max(h0, 21.6); let n = 0; const abend = s.tick((dt) => { n = Math.min(1, n + dt / 45); ctx.sky.setHour?.(h0 + (h1 - h0) * n); if (n >= 1) abend(); });
        const flug = begleiter(s, R.map(([x, z]) => ({ x, z })), { von: { x: -112, z: 8 }, meter: 190, zeilen: [['du', 'Du schon wieder. Hast du auch Feierabend?'], ['du', 'Er blinkt nicht. Aber er hält Abstand.']] });
        s.unterwegs([{ x: -300, z: -26, r: 22, wer: 'du', text: 'Heute früh hatte ich einen Koffer. Jetzt hab ich eine Schwalbe. Guter Tausch.' }]);
        await s.gates(R, { strasse: true, breite: 6, kegel: false, text: 'Keine Uhr, kein Topf. Fahr einfach.' }); abend(); flug();
      }
      await s.fade(true); if (s.player.vehicle) s.player.exit?.(true); s.weg('bolle'); s.weg('kaethe'); if (ctx.sky.hour < 21.5) await s.hour(21.6);
      const w = s.wand(-92.6, 66, .974, .229), a = { x: w.x + w.nx * 3.2 - w.nz * 1.4, z: w.z + w.nz * 3.2 + w.nx * 1.4 }, y = s.y(a.x, a.z), st = s.spawn(s.prop('ziegel'), { x: w.x + w.nx * .35, z: w.z + w.nz * .35, hoch: 2.1 }), m = s.swan({ ...a, heading: 0, paper: true }); st.visible = false; m.dreh({ x: w.x, z: w.z }); await s.wait(.2); m.setVisible(false); // erst im letzten Bild ist jemand da
      const faellt = () => { let vy = 0; st.visible = true; s.sound('thud', { vol: .8 }); ctx.cam.shake?.(.35); const off = s.tick((dt) => { vy -= 9.8 * dt; st.position.y = Math.max(y + .03, st.position.y + vy * dt); if (st.position.y <= y + .03) { off(); s.sound('stone', { pos: st.position, vol: .8 }); } }); };
      await s.fade(false); await s.cut([
        { pos: [w.x + w.nx * 8, y + 2.1, w.z + w.nz * 8], look: [w.x, y + 1.2, w.z], bis: { pos: [w.x + w.nx * 6.4, y + 1.7, w.z + w.nz * 6.4], look: [w.x, y + 1.1, w.z] }, ms: 3800, name: '', text: 'Zur selben Zeit im Cranach-Hof. Hier ist um diese Uhrzeit niemand.' },
        { pos: [w.x + w.nx * 6.4, y + 1.7, w.z + w.nz * 6.4], look: [w.x, y + 1.1, w.z], ms: 2300, tun: faellt },
        { pos: [a.x + w.nx * 2.2, y + .9, a.z + w.nz * 2.2], look: [a.x, y + .85, a.z], ms: 3000, name: '', text: 'Fast niemand.', tun: () => { m.setVisible(true); m.zeig('stolz', 3); } }]);
    });
  },
};
