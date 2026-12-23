// Kapitel 2: Der Fund. Frühstück für Jona, verschüttete Lettern, Plakate, die hohle Wand, Philines Leuchttisch, eine schlechte Nachtwache.
import { eck, HOF, inDenHof, ausDemHof } from '../story-orte.js';
import { leuchttisch } from '../story-raetsel.js';
import { spur } from '../story-spur.js';
import { malThese, bild } from '../story-requisiten.js';
const WORT = 'STADTFEST', LEUCOREA = { x: 460, z: 160 };
const PLAETZE = [[-84, 42], [-77, 44], [-81, 47], [-86, 50], [-78, 52], [-83, 53.5], [-88, 55], [-80, 59], [-85, 62.5], [-91, 63.5], [-82, 66], [-96, 69], [-88, 70], [-98, 75], [-91, 76], [-86, 80]];
/** Fünf Stellen an der Hofwand; nur eine klingt hohl */
const WANDZ = [53, 57, 61, 65, 69];

/** Werkbank im Hof: Tisch, Schublade, Setzkasten */
function werkbank(s) {
  if (s.bank) return s.bank; const p = s.frei(HOF.tisch.x + 1.4, HOF.tisch.z + .6, .8, 6), g = s.spawn(s.prop('tisch', { color: '#a9773f' }), p); g.scale.set(1.5, 1, 1.1); const k = s.spawn(s.prop('kiste', { flaschen: false, color: '#6d4523' }), { x: p.x + .1, z: p.z, hoch: 1.07 }); s.collider({ type: 'circle', x: p.x, z: p.z, r: .55, y0: s.y(p.x, p.z) - .5, y1: s.y(p.x, p.z) + 1.3, kind: 'tisch' });
  s.merke(() => { s.bank = null; }); return s.bank = { x: p.x, z: p.z, kiste: k };
}
/** die fünf Klopfstellen mit Wandnormale und Standplatz davor */
const stellen = (s) => WANDZ.map((z) => { const w = s.wand(-88 - (z - 45) * .22, z, .974, .229), p = s.frei(w.x + w.nx * 1.05, w.z + w.nz * 1.05, .35, 4); return { ...w, sx: p.x, sz: p.z }; });
/** Loch in der Wand als Bild mit Ziegelrand */
const loch = (s, w, gr = 1.15) => { const T = s.T, m = new T.Mesh(new T.PlaneGeometry(gr, gr), bild(s.T, 'loch', 256, 256, (c) => { c.clearRect(0, 0, 256, 256); c.fillStyle = '#7d4433'; c.beginPath(); for (let i = 0; i <= 18; i++) { const a = i / 18 * 6.283, r = 104 + (i * 53 % 23); c.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } c.fill(); c.strokeStyle = '#4f2a1e'; c.lineWidth = 5; for (let y = 24; y < 240; y += 26) { c.beginPath(); c.moveTo(20, y); c.lineTo(236, y); c.stroke(); } c.fillStyle = '#0c0908'; c.beginPath(); for (let i = 0; i <= 16; i++) { const a = i / 16 * 6.283, r = 76 + (i * 37 % 19); c.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } c.fill(); })); m.material.transparent = true; m.material.polygonOffset = true; m.material.polygonOffsetFactor = -4; m.position.set(w.x + w.nx * .05, s.y(w.sx, w.sz) + 1.25, w.z + w.nz * .05); m.rotation.y = Math.atan2(w.nx, w.nz); return m; };
/** Ziegel, die nach vorn aus der Wand springen */
function ziegelflug(s, w, n = 3) {
  for (let i = 0; i < n; i++) { const m = s.spawn(s.prop('ziegel'), { x: w.x + w.nx * .3, z: w.z + w.nz * .3, hoch: 1.2 }), v = { x: w.nx * s.rnd(1.6, 3.6) - w.nz * s.rnd(-1.4, 1.4), y: s.rnd(1.4, 3.4), z: w.nz * s.rnd(1.6, 3.6) + w.nx * s.rnd(-1.4, 1.4) }, g = s.y(w.sx, w.sz) + .02, dr = s.rnd(-7, 7); let auf = 0; const off = s.tick((dt) => { v.y -= 9.8 * dt; m.position.x += v.x * dt; m.position.y += v.y * dt; m.position.z += v.z * dt; m.rotation.x += dr * dt; m.rotation.z += dr * .7 * dt; if (m.position.y < g) { m.position.y = g; if (++auf > 2 || Math.abs(v.y) < 1) { m.rotation.x = m.rotation.z = 0; off(); } else { s.sound('stone', { pos: m.position, vol: .35 }); v.y *= -.3; v.x *= .5; v.z *= .5; } } }); }
}

export default {
  id: 'k2', title: { de: 'Der Fund' }, unter: { de: 'Eine Wand hustet' },
  teaser: { de: 'Tintenspuren führen durch die ganze Altstadt. Bolle ermittelt. Er sucht einen Taucher.' },
  start: { x: 20, z: 9.5, heading: 0, hour: 8.5, weather: 'clear' },

  async run(s) {
    const { ctx } = s;

    // ------------------------------------------------------------------ Frühstück
    await s.step('fruehstueck', async () => {
      const E = eck(s), y = s.y(E.x, E.z); s.npc('kaethe', { ...E.p(2.6, -1.9) }); s.swan({ ...E.p(-9, -11), heading: 1.2, paper: true });
      await s.cut([{ pos: [E.p(-15, -19).x, y + 9, E.p(-15, -19).z], look: [E.x, y + 1.6, E.z], bis: { pos: [E.p(-8, -15).x, y + 4, E.p(-8, -15).z], look: [E.x, y + 1.4, E.z] }, ms: 4400, name: '', text: 'Halb neun am Markt. Ein Fahrrad fällt um. Mehr Verkehr ist nicht.' }]);
      await s.approach('kaethe', 'Hol dir bei Käthe Frühstück. Oder Arbeit.', { ruf: 'Mahlzeit!' });
      await s.talk('kaethe', ['Na. Auch schon wach.', 'du: Es ist halb neun.', 'Sag ich ja. Fast Mittag.', { text: 'Hier. Zwei Brötchen, ein Kaffee. Für Jona drüben im Cranach-Hof. Der vergisst das Essen, wenn er redet.', anim: 'point' }, 'du: Und wann redet er?', 'Beim Ausatmen. Das Einatmen macht er sonntags.'], { options: [
        { text: 'Was druckt der denn?', antwort: ['Die Plakate fürs Stadtfest. Dreihundert Stück, bis gestern.'] },
        { text: 'Warum kommt er nicht her?', antwort: ['Der hat Angst vor Martin.', 'du: Und Martin?', 'Martin hat Angst vor nüscht. Der war mal im Standesamt drin.'] }] });
      s.player.person?.hold?.(s.prop('tuete'), 'right'); s.merke(() => s.player.person?.hold?.(null, 'right')); await s.say('kaethe', 'Und wenn der Schwan fragt: Das ist Vollkorn. Vollkorn mag er nicht.');
      s.unterwegs([{ x: -8, z: 22, r: 14, wer: 'du', text: 'Guten Morgen, Martin. Das ist Vollkorn. Ganz fürchterliches Vollkorn.' }, { x: -56, z: 16, r: 14, text: 'Cranach hat da gemalt, gedruckt und eine Apotheke gehabt. Und Bürgermeister war er auch noch. Du trägst eine Tüte. Jeder fängt mal klein an.' }]);
      await inDenHof(s, 'Bring Jona das Frühstück in den Cranach-Hof, Schlossstraße 1.');
    });

    // ------------------------------------------------------------------ Jona
    await s.step('jona', async () => {
      const b = werkbank(s), j = s.npc('jona', { ...HOF.jona, heading: undefined, anim: 'talk' }); s.swan({ ...s.frei(-90, 66, .5), heading: -2, paper: true }); const y = s.y(j.x, j.z);
      await s.cut([{ pos: [j.x - 4.6, y + 1.5, j.z + 7], look: [j.x, y + 1.3, j.z], bis: { pos: [j.x - 2.2, y + 1.5, j.z + 3.6], look: [j.x, y + 1.4, j.z] }, ms: 4600, name: 'jona', text: '… und dann hab ich zu der Presse gesagt, hör mal, wir sind doch beide nicht mehr die Jüngsten, also ich schon, aber du nicht …' }]);
      await s.approach('jona', 'Unterbrich Jona. Falls das geht.', { label: 'Einfach reinreden' }); s.player.person?.hold?.(null, 'right'); const t = s.prop('tuete'); s.spawn(t, { x: b.x - .35, z: b.z, hoch: 1.07 });
      await s.talk('jona', [{ text: 'Ah, du bist der Besuch, Käthe hat angerufen, also gerufen, die hört man ja bis hier, ich bin Jona, das ist die Presse, die klemmt, und das da sind dreihundert Plakate, also noch nicht, das ist Papier, aber es weiß schon Bescheid.', ms: 7600 }, 'du: Hol mal Luft.', { text: 'Sonntag.', ms: 1500 }, 'Ist das Leberwurst? Ich hatte seit gestern nur Farbe. Also angefasst. Größtenteils.'], { options: [
        { text: 'Wobei brauchst du Hilfe?', antwort: ['Beim Setzen. Also nicht hinsetzen. Buchstaben setzen. Warte, ich hole den Setzkasten.'] },
        { text: 'Warum nimmst du keinen Computer?', antwort: ['Mein Drucker zu Hause sagt seit März, er sei offline. Die hier war noch nie online. Die ist einfach da. Das ist eine Haltung.', 'Warte, ich hole den Setzkasten.'] }] });
      // Jona holt den Kasten und trifft den Schwan
      const kasten = s.prop('kiste', { flaschen: false, color: '#6d4523' }), f = s.frei(-85.5, 56.5, .5, 5); j.hold(kasten, 'right'); s.martin.setze({ ...s.frei(f.x - 1.1, f.z + .5, .3, 3), heading: -1.4, paper: true }); s.player.lock('story'); s.move('jona', [f], { speed: 2.1, direkt: true }).catch(() => {}); const g = s.y(f.x, f.z);
      await s.cut([{ pos: [f.x + 5, g + 1.4, f.z - 4.4], look: [f.x, g + 1, f.z], ms: 3000, name: 'jona', text: 'So, das sind sie, alle Buchstaben, sortiert, das hat nur vier Wochen gedauert, und …' }, { pos: [f.x + 1.6, g + .5, f.z - 2], look: [f.x - 1, g + .9, f.z + .4], ms: 1700, name: '', text: '…', tun: () => { s.martin.dreh(j); s.martin.zeig('zisch', 1.6); } }]);
      j.halt(); j.hold(null, 'right'); j.play('fall', { once: true }); s.sound('crash', { vol: .8, pos: j.pos }); ctx.cam.shake?.(.4); s.data.lettern = true; await s.wait(.5); await s.say('jona', 'Vier Wochen.', { ms: 1600 });
    });

    // ------------------------------------------------------------------ Lettern sammeln, Martin hat das letzte T
    await s.step('lettern', async () => {
      const b = werkbank(s), j = s.npc('jona', { ...s.frei(b.x + 1.6, b.z - 1.5, .4), anim: 'idle' }), A = [...'STADFES', 'T', 'Q', 'Ö', 'X', 'ß', 'W', 'K', '&', 'Y'], P = PLAETZE.map((p) => s.frei(p[0], p[1], .35, 3)), m = s.swan({ ...s.frei(-90, 66, .5), heading: .6, paper: false }); for (let i = P.length - 1; i > 0; i--) { const k = Math.random() * (i + 1) | 0; [P[i], P[k]] = [P[k], P[i]]; }
      await s.talk('jona', ['Das Wort heißt STADTFEST. Hol die Buchstaben, bitte der Reihe nach. Ich kann nicht rückwärts setzen, wenn ich weine.', 'du: Der Reihe nach?', 'S, T, A, D. Du kennst das System.']);
      const dinge = A.map((z, i) => ({ x: P[i].x, z: P[i].z, b: z, mesh: s.prop('letter', { text: z }), r: 1.35, hoch: .15, genau: true })); for (const d of dinge) d.mesh.scale.setScalar(1.55);
      const falsch = { Q: 'Q. Für „Qualität“. Haben wir dieses Jahr nicht.', Ö: 'Ö. Steht für Überraschung. In der falschen Schreibweise.', X: 'X. Braucht man für „Xylofon“ und sonst für nichts.', ß: 'Ein ß. Das gehört nach Meißen.', W: 'W wie Wurst. Das ist Käthes Plakat.', K: 'K. Das wäre dann ein Kstadtfest. Schwierig.', '&': 'Ein „Und“. Es fehlt links was. Und rechts auch.', Y: 'Y. Das ist nur ein müdes T.' }; let n = 0;
      await s.collect(dinge, 'Sammle die Lettern für STADTFEST, der Reihe nach.', { marken: false, zaehler: 'Gesetzt', stand: (k) => WORT.slice(0, k) + '·'.repeat(WORT.length - k), passt: (i, k) => i.b === WORT[k], bei: (i, k) => { n = k; s.toast(k < 8 ? `${i.b}. Weiter mit ${WORT[k]}.` : 'STADTFES.'); }, falsch: (i, k) => { s.say('jona', falsch[i.b] ?? (WORT.includes(i.b) ? `Ein ${i.b}. Kommt noch. Jetzt fehlt ${WORT[k]}.` : 'Der nicht.')).catch(() => {}); }, bis: () => n >= WORT.length - 1 });
      const T1 = s.prop('letter', { text: 'T' }); T1.scale.setScalar(.8); m.trage(T1); const g = s.y(m.x, m.z);
      await s.talk('jona', ['STADTFES. Da fehlt ein T.', 'du: „Stadtfes“ klingt nach einem Ort bei Bitterfeld.', { text: 'Oh nein.', ms: 1500, anim: 'point' }]); await s.cut([{ pos: [m.x + 2, g + .9, m.z - 1.8], look: [m.x, g + .9, m.z], ms: 2600, name: 'du', text: 'Martin. Das ist Blei. Das schmeckt nicht mal nach Vollkorn.', tun: () => m.zeig('stolz', 3) }]);
      const r = await s.chase({ wer: 'martin', path: [[m.x, m.z], [-96, 71], [-97, 77], [-89, 78], [-84, 72], [-83, 64], [-80, 56], [-79, 48], [-84, 45], [-86, 52], [-88, 60], [-92, 68]].map(([x, z]) => s.frei(x, z, .35, 3)), speed: 4.1, dauer: 9, fang: 1.8, sofort: 2.5, verloren: 60, takt: 5, laut: true, text: 'Hol dir das T zurück.', label: 'T', zeilen: ['Gib das T her. Ich brauche nur ein T.', 'Du kannst das Q haben. Niemand will das Q.'] });
      if (!r.gefangen) { m.zeig('stolz', 60); await s.say('jona', 'Nicht rennen. Handeln. Der ist wie das Finanzamt, der will nur sein Brötchen.'); await s.use({ x: b.x, z: b.z, r: 2.6, label: 'Brötchen nehmen', text: 'Nimm ein Brötchen von der Werkbank.' }); s.player.person?.hold?.(s.prop('broetchen'), 'right'); await s.goto({ x: m.x, z: m.z, r: 2.2, label: 'Martin', text: 'Tausche Brötchen gegen T.', ring: false }); s.player.person?.hold?.(null, 'right'); m.zeig('fressen', 2.2); await s.say('du', 'Er hat geprüft, ob es Vollkorn ist. Geprüft. Vor meinen Augen.'); }
      else await s.say('du', 'Er hat losgelassen. Ich glaube, aus Mitleid.');
      m.trage(null); s.sound('metal', { vol: .5 }); m.papier(true); await s.goto({ x: b.x, z: b.z, r: 2.4, label: 'Werkbank', text: 'Bring das T zur Werkbank.' }); await s.talk('jona', ['STADTFEST. Neun Buchstaben, kein Fehler. Das hatten wir seit der Wende nicht.', 'Vor drei Jahren stand da STADTFETT. Ist keinem aufgefallen. Es war ein gutes Fest.']); void j;
    });

    // ------------------------------------------------------------------ Plakate drucken
    await s.step('plakate', async () => {
      const b = werkbank(s); s.npc('jona', { ...s.frei(b.x + 1.6, b.z - 1.5, .4) }); await s.approach('jona', 'Jona steht an der Presse und redet mit ihr.', { label: 'Drucken' });
      await s.talk('jona', ['Jetzt kommen die Kunden. Alle auf einmal. Farbe drauf, Papier rein, ziehen, aufhängen.', 'du: Und wenn eins schief wird?', 'Dann ist es Kunst und kostet mehr.']);
      const r = await s.game('druckerei', { medal: 1, wer: 'jona', verloren: 'Die Hälfte hängt, die andere Hälfte klebt an mir. Noch ein Versuch?', geschafft: 'Fertig. Alle dreihundert. Ich habe ungefähr dreihundertmal „Stadtfest“ gelesen. Es klingt jetzt falsch.' });
      s.reward({ money: r.medal >= 3 ? 40 : 25, titel: 'Druckerlohn', text: 'Dreihundert Plakate' }); await s.wait(1);
    });

    // ------------------------------------------------------------------ Die Wand
    await s.step('wand', async () => {
      const b = werkbank(s), j = s.npc('jona', { ...s.frei(b.x + 1.6, b.z - 1.5, .4) }), W = stellen(s), hohl = 2; s.martin?.setze({ ...s.frei(-95, 72, .5), heading: -1, paper: true });
      s.sound('thud', { vol: .9 }); ctx.cam.shake?.(.5); await s.wait(.8); s.sound('stone', { vol: .5, pos: W[hohl] });
      await s.talk('jona', ['Das war nicht die Presse.', 'du: Was war es dann?', 'Die Wand. Die Wand hat gehustet.', { text: 'Da ist was dahinter. Klopf mal ab. Ich halte so lange die Leiter.', anim: 'point' }, 'du: Da ist keine Leiter.', 'Umso leichter.']);
      // frei wählbare Stellen, warm und kalt
      s.objective('Klopfe die Hofwand ab. Such die hohle Stelle.'); let mal = 0; const spr = ['Dumpf. Das ist Wand. Durch und durch Wand.', 'Schon weniger dumpf. Die Wand denkt nach.', 'Dumpf, aber freundlich.', 'Da hat jemand „Jonas war hier“ reingeritzt. Bist du das?'];
      await s.pending((ok) => { const auf = W.map((w, i) => { s.marker('w' + i, { x: w.x, y: s.y(w.sx, w.sz) + 1.1, z: w.z, label: 'Klopfen' }); const off = ctx.interact.add({ x: w.sx, z: w.sz, y: s.y(w.sx, w.sz), r: 1.9, prio: 5, key: 'use', label: 'Klopfen', action: () => { const d = Math.abs(i - hohl); s.player.person?.play?.('point', { once: true }); s.sound('knock', { pos: w }); s.sound(d ? 'stone' : 'wood', { vol: .8, rate: d ? .7 + .12 * (4 - d) : .55, pos: w }); if (!d) return ok(); mal++; s.marker('w' + i, null); off(); const z = d === 1 ? spr[1] : spr[[0, 3, 2][Math.min(2, mal - 1)]]; s.say('du', z).then(() => z === spr[3] && s.say('jona', 'Nein. Jona. Ohne s. Darunter leide ich bis heute.')).catch(() => {}); } }); return off; }); return [...auf, ...W.map((_, i) => () => s.marker('w' + i, null)), s.wacht(() => W[hohl])]; }, (ok) => ok());
      const w = W[hohl]; s.data.wand = { x: w.x, z: w.z, nx: w.nx, nz: w.nz, sx: w.sx, sz: w.sz }; await s.say('du', 'Hohl. Ganz hohl. Hier ist was dahinter.'); await s.move('jona', [s.frei(w.sx - 1.5, w.sz + 1.7, .4, 4)], { speed: 2.6, direkt: true });
      await s.talk('jona', ['Hier. Hammer.', 'du: Darf man das? Das Haus steht doch unter Denkmalschutz.', 'Das Haus ja. Die Wand nicht. Die hat mein Vorgänger gemauert. 1994, an einem Freitag. Guck dir die Fugen an.', { text: 'Ich übernehme die Verantwortung. Also, ich trage sie kurz rüber und stelle sie da ab.', anim: 'nod' }]);
      const h = s.prop('hammer'); h.scale.setScalar(1.6); s.player.person?.hold?.(h, 'right'); s.merke(() => s.player.person?.hold?.(null, 'right')); s.npc('bolle', { x: HOF.innen.x + .8, z: HOF.innen.z + .4, heading: 3, sichtbar: false }); const L = loch(s, w); L.scale.setScalar(.2); L.visible = false; s.spawn(L);
      await s.use({ x: w.sx, z: w.sz, r: 2.3, mal: 6, label: 'Zuschlagen', text: 'Schlag die Wand ein. Mit Gefühl. Also fest.', bei: (n) => { s.player.person?.play?.('hammer', { once: true }); s.sound('hammer', { vol: .8, pos: w }); s.sound('stone', { vol: .7, pos: w }); ctx.cam.shake?.(.25 + n * .05); ziegelflug(s, w, 1 + (n > 2) + (n > 4)); L.visible = true; L.scale.setScalar(.2 + n * .135); const z = { 2: ['jona', 'Vorsicht. Da könnte was Wertvolles drin sein. Oder mein Vorgänger.'], 3: ['bolle', 'Alles in Ordnung da drin? Klingt nach Hammer.'], 4: ['jona', 'Wir drucken! Kräftig!'], 5: ['bolle', 'Na dann. Kräftig ist gut. Weitermachen.'] }[n]; if (z) s.say(...z).catch(() => {}); } });
      s.player.person?.hold?.(null, 'right'); s.weg('bolle'); const y = s.y(w.sx, w.sz), blatt = s.spawn(s.prop('these'), { x: w.x + w.nx * .12, z: w.z + w.nz * .12, hoch: 0 }); blatt.position.y = y + 1.2; blatt.rotation.y = Math.atan2(w.nx, w.nz); blatt.rotation.z = .3;
      await s.cut([{ pos: [w.x + w.nx * 2.6 - w.nz * .8, y + 1.5, w.z + w.nz * 2.6 + w.nx * .8], look: [w.x, y + 1.22, w.z], bis: { pos: [w.x + w.nx * 1.1, y + 1.3, w.z + w.nz * 1.1], look: [w.x, y + 1.22, w.z] }, ms: 3600, name: 'jona', text: 'Da ist was. Da ist wirklich was. Ich sag jetzt nichts mehr.' }]); blatt.visible = false; s.sound('page', { vol: .6 });
      await s.zeige(malThese, [['du', 'Papier. Altes Papier. „96. Man soll …“'], ['jona', 'Sechsundneunzig? Es sind fünfundneunzig. Das weiß jedes Kind. Das steht hier auf den Tassen.'], ['du', 'Vielleicht fiel ihm auf dem Heimweg noch was ein.'], ['jona', 'Und was soll man? Man kann doch nicht „Man soll“ schreiben und dann ist da ein Fleck.'], ['du', 'Käthe macht das auch immer. Mitten im Satz ist sie weg.']]);
      await s.talk('jona', ['Das muss Philine sehen. Dr. Schwarzer, Leucorea, Collegienstraße. Die kann Flecken lesen.', 'Wir brauchen was Sauberes zum Einpacken.', { text: 'Wir haben eine Brötchentüte.', ms: 2400 }]);
    });

    // ------------------------------------------------------------------ Zu Philine
    await s.step('philine', async () => {
      const j = s.npc('jona', { ...s.frei(s.pos.x + 1.4, s.pos.z + 1, .4) }), f = s.data.wand; if (f) { const L = loch(s, f); s.spawn(L); } s.follow('jona', true); s.player.person?.hold?.(s.prop('tuete'), 'right'); s.merke(() => s.player.person?.hold?.(null, 'right')); await ausDemHof(s, 'Raus aus dem Hof. Jona kommt mit.');
      const v = await s.vehicle('moped', { x: -70, z: 13, heading: -1.6, label: 'Schwalbe', key: 'simson', text: 'Steig auf die Schwalbe. Jona nimmt den Rücksitz.', behalten: true }); if (v) { j.folge(false); j.mitfahren(v); await s.say('jona', 'Ich halte mich an dir fest, das ist jetzt nicht persönlich, das ist Physik.'); }
      s.unterwegs([{ x: 30, z: 33, r: 24, wer: 'jona', text: 'Also wenn das echt ist, dann kommt das Fernsehen, und ich habe nichts anzuziehen, …' }, { x: 122, z: 52, r: 24, wer: 'jona', text: '… und wenn das Fernsehen kommt, dann kommt auch meine Mutter, und die fragt dann, was ich beruflich mache, …' }, { x: 235, z: 80, r: 26, wer: 'jona', text: '… und dann sage ich „Drucker“, und sie sagt, so einer steht bei ihr auch, der geht auch nie, …' }, { x: 337, z: 112, r: 26, wer: 'jona', text: '… und deswegen glaube ich, es wäre einfacher, wenn es gefälscht ist. So. Jetzt hab ich Luft geholt.' }]);
      const p = s.npc('philine', { ...s.frei(LEUCOREA.x, LEUCOREA.z, .5), heading: undefined }); await s.goto({ ...LEUCOREA, r: 7, label: 'Leucorea', text: 'Fahr mit Jona zur Leucorea in der Collegienstraße.' }); if (s.player.vehicle) s.player.exit?.(true); j.mitfahren(null); j.stelle({ ...s.frei(p.x - 1.7, p.z - 1, .4) });
      await s.approach('philine', 'Sprich mit Dr. Schwarzer. Atme dabei nicht auf das Papier.'); s.player.person?.hold?.(null, 'right');
      await s.talk('philine', ['Nicht hochhalten. Nicht knicken. Nicht atmen.', { text: 'Warum ist das in einer Brötchentüte?', anim: 'shrug' }, 'du: Das war das Sauberste, was wir hatten.', 'Das ist das Traurigste, was ich diese Woche gehört habe. Und ich war auf einer Tagung.', 'Bevor ich das anfasse: drei Fragen. Ich möchte wissen, mit wem ich es zu tun habe.']); let gut = 0;
      const a = await s.talk('philine', [{ text: 'Erstens. Luther und die 95 Thesen. Wann war das?', ms: 2600 }], { options: [
        { text: '1571', antwort: ['Da war er 25 Jahre tot. Aber er hätte es Ihnen zugetraut.'] }, { text: '1517', antwort: [{ text: 'Korrekt. Und langweilig. Weiter.', anim: 'nod' }] },
        { text: 'An einem Samstag', antwort: ['Das … stimmt. Der 31. Oktober 1517 war ein Samstag.', { text: 'Ich hasse es, wenn jemand aus Versehen recht hat.', anim: 'think' }] }] }); gut += a > 0;
      const c = await s.talk('philine', [{ text: 'Zweitens. Lucas Cranach war Hofmaler. Und außerdem?', ms: 2800 }], { options: [
        { text: 'Apotheker', antwort: ['Apotheker, Drucker, Bürgermeister. Der Mann hatte vier Berufe und keinen Kalender.'] }, { text: 'Zahnarzt', antwort: ['Nein. Wobei die Porträts das vermuten lassen.'] }, { text: 'Influencer', antwort: ['Er hat ein einziges Gesicht hundertfach unters Volk gebracht. Ich muss das gelten lassen.'] }] }); gut += c !== 1;
      const e = await s.talk('philine', [{ text: 'Drittens. Wie hieß Philipp Melanchthon wirklich?', ms: 2800 }], { options: [
        { text: 'Melanie Thon', antwort: ['Ich schreibe das auf. Für die Weihnachtsfeier.'] }, { text: 'Schwartzerdt', antwort: ['Richtig. Er hat sich ins Griechische übersetzt. Das machte man damals so. Heute nennt man sich „Wurstfan84“ und bewertet Hotels.'] }, { text: 'Philipp halt', antwort: ['Das ist nicht falsch. Es ist nur sehr wenig.'] }] }); gut += e === 1; s.data.quiz = gut;
      await s.talk('philine', [['Null Punkte. Sie drehen gleich die Pausen. Das Denken übernehme ich.', 'Einer von drei. Sie drehen gleich die Pausen. Ohne Eigeninitiative.', 'Zwei von drei. Sie drehen gleich die Pausen. Und Sie dürfen atmen.', 'Drei von drei. Haben Sie Zeit für eine Doktorarbeit? Es gibt kein Geld. Es gibt aber Kaffee.'][gut]]); if (gut === 3) s.reward({ money: 15, titel: 'Klugscheißerprämie', text: 'Drei von drei' });
    });

    // ------------------------------------------------------------------ Leuchttisch, Tetzlaff bietet mit
    await s.step('pruefung', async () => {
      const p = s.npc('philine', { ...s.frei(LEUCOREA.x, LEUCOREA.z, .5) }), j = s.npc('jona', { ...s.frei(p.x - 1.7, p.z - 1, .4) }); await s.talk('philine', ['Wir halten es gegen das Licht. Altes Papier hat ein Wasserzeichen. Das ist wie ein Personalausweis, nur schöner.', 'Ich habe drei Pausen. Drehen Sie, bis die Linien sich decken.']);
      await leuchttisch(s, [
        { zeichen: 'ochse', start: 2.1, danach: ['Ein Ochsenkopf. Verbreitet, unauffällig, stur. Passt zeitlich.', ['jona', 'Der guckt wie meine Presse.']] },
        { zeichen: 'krug', start: -2.6, soll: .35, umgekehrt: true, titel: 'Diese Pause liegt falsch herum. Alles dreht andersherum', danach: ['Ein Krug. Zweite Papiermühle. Jemand hat gespart. Auch das passt zeitlich.', ['du', 'Und zu Käthe.']] },
        { zeichen: 'hand', start: 2.7, soll: -.2, zittern: 1, titel: 'Jona hält die Lampe. Jona hat Kaffee getrunken', bei: () => { if (Math.random() < .5) s.say('jona', s.wahl(['Entschuldigung.', 'Ich halte still. Das ist still.', 'Das war der Tisch.'])).catch(() => {}); }, danach: ['Eine Hand. Mit erhobenen Fingern. Als wollte das Papier etwas sagen.', ['jona', 'Man soll …']] },
      ]);
      await s.talk('philine', ['Papier: um 1517. Tinte: ebenso. Handschrift: in Eile.', 'du: Also ist es echt?', 'Ich bin Historikerin. „Echt“ sagen wir frühestens nach drei Gutachten und einem Streit.', 'Lesbar ist nur „96. Man soll“. Der Rest ist Dreck. Historischer Dreck, aber Dreck. Den nehme ich morgen um acht herunter.', ['jona', 'Und bis dahin?'], 'Unser Archiv hat seit gestern Wasser. Für Fische gut, für Papier nicht. Es bleibt bei Ihnen im Hof. Eine Nacht. Verschlossen.', 'du: Was soll da schon passieren.', { text: 'Dieser Satz steht in sehr vielen Akten.', anim: 'no' }]);
      // Tetzlaff mischt sich ein
      const te = s.npc('tetzlaff', { ...s.frei(p.x + 9, p.z - 5, .5) }); await s.move('tetzlaff', [s.frei(s.pos.x + 1.7, s.pos.z - .6, .4, 4)], { speed: 2.2, direkt: true }); s.martin?.setze({ ...s.frei(p.x + 6, p.z - 7, .5), heading: 1.2, paper: true });
      await s.talk('tetzlaff', ['Verzeihung. Ich habe zufällig zwanzig Minuten gelauscht. Ein Unikat? Ich biete fünftausend.', ['philine', 'Das ist Kulturgut.'], 'Alles ist Kulturgut, bis jemand ein Angebot macht. Sechstausend. Per App.'], { frage: 'Sechstausend. Was sagen Sie?', options: [
        { text: 'Es gehört uns nicht.', antwort: ['Wie altmodisch. Das merke ich mir. In der App.'] }, { text: 'Was wollen Sie damit?', antwort: ['Man soll … was? Zahlen, vermutlich. Stellen Sie sich das als Werbung vor. Vom Chef persönlich.'] }, { text: 'Sie haben da was am Kragen.', antwort: ['Das ist der Kragen.', { wer: 'du', text: 'Ah.', ms: 1200 }] }] });
      await s.talk('philine', ['Schließen Sie es gut weg. Und passen Sie auf, wer Interesse zeigt. Interesse ist selten ein gutes Zeichen.']); s.move('tetzlaff', [s.frei(p.x + 14, p.z - 7, .5)], { speed: 1.7, direkt: true }).then(() => s.weg('tetzlaff'), () => {}); await s.say('jona', 'Ich mag sie. Sie macht Pausen beim Reden.'); void te; void j;
    });

    // ------------------------------------------------------------------ Nachtwache
    await s.step('nachtwache', async () => {
      await s.fade(true); s.weg('philine'); s.weg('tetzlaff'); const b = werkbank(s), T = s.T, jp = s.frei(b.x + 2, b.z - 1.2, .4), j = s.npc('jona', { ...jp }); if (s.data.wand) s.spawn(loch(s, s.data.wand)); s.spawn(s.prop('laterne'), { x: b.x - .45, z: b.z + .1, hoch: 1.07 }).scale.setScalar(1.15); b.kiste.visible = true;
      const schein = new T.Sprite(new T.SpriteMaterial({ map: bild(T, 'schein', 128, 128, (c) => { c.clearRect(0, 0, 128, 128); const g = c.createRadialGradient(64, 64, 2, 64, 64, 62); g.addColorStop(0, '#ffe2a0ee'); g.addColorStop(.25, '#ffc86a66'); g.addColorStop(1, '#ffb04000'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }).map, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); schein.scale.setScalar(3.6); s.spawn(schein, { x: b.x - .45, z: b.z + .1, hoch: 1.25 }); let ft = 0; s.tick((dt) => { ft += dt; schein.material.opacity = .82 + .12 * Math.sin(ft * 9) * Math.sin(ft * 2.3); });
      const sp = s.frei(b.x + .6, b.z - 2, .4); s.martin?.setVisible(false); await s.teleport(sp.x, sp.z, 0, { hart: true }); await s.hour(19.5); await s.fade(false); const y = s.y(b.x, b.z); s.hour(22.6, { ms: 5600 }).catch(() => {}); s.loop('crickets', { vol: .35 });
      await s.cut([{ pos: [b.x + 7, y + 5.5, b.z + 9], look: [b.x, y + 1, b.z], bis: { pos: [b.x + 3.6, y + 2, b.z + 4.6], look: [b.x, y + 1.1, b.z] }, ms: 5800, name: '', text: 'Das Blatt liegt in der Schublade. Die Schublade liegt im Hof. Der Hof liegt im Dunkeln.' }]);
      await s.talk('jona', ['Ich bleibe die ganze Nacht wach. Ich hatte vier Kaffee. Ich bin so wach, ich könnte die ganze …', { text: 'Chrrr.', ms: 1700 }]); j.stelle({ ...jp, anim: 'sleep', genau: true }); const schnarch = s.loop('snore', { vol: .5, pos: { x: jp.x, y: y + .5, z: jp.z } }); await s.say('du', 'Mitten im Satz. Er macht das wie das Papier.');
      const sehen = (text) => s.use({ x: b.x, z: b.z, r: 2.5, label: 'Nach dem Blatt sehen', text, marke: 'Schublade' }), laut = (x, z, ton, o) => { const q = s.frei(x, z, .4, 4); s.sound(ton, { pos: { x: q.x, y: s.y(q.x, q.z) + .5, z: q.z }, vol: 1, ...o }); return q; };
      let q = laut(-96, 71, 'wood', { rate: .8 }); await s.wait(.8); await s.use({ x: q.x, z: q.z, label: 'Nachsehen', text: 'Da hinten hat etwas geraschelt. Sieh nach.', r: 2.6 }); await s.say('du', 'Ein Igel. Er frisst das Etikett vom Leimeimer. Jeder, wie er mag.');
      await sehen('Zurück zur Schublade. Ist das Blatt noch da?'); await s.say('du', 'Noch da. „Man soll …“ Ja, was denn.'); await s.wait(1);
      // Bolle auf Streife
      q = laut(HOF.innen.x, HOF.innen.z + 1.5, 'knock'); s.npc('bolle', { x: q.x, z: q.z, anim: 'idle' }); await s.approach('bolle', 'Am Tor steht jemand.', { ruf: 'Halt! Wer da?', marke: '?', label: 'Antworten' });
      await s.talk('bolle', ['du: Ich. Ich passe auf.', 'Worauf?', 'du: Auf ein Blatt Papier.', 'Allein?', 'du: Jona schläft.', 'Dann passt jetzt einer auf, und einer schläft. Das ist Schichtdienst. Vorbildlich.'], { options: [
        { text: 'Wollen Sie mit aufpassen?', antwort: ['Mach ich. Von zu Hause aus. Im Liegen.'] }, { text: 'Haben Sie jemanden gesehen?', antwort: ['Einen Vornehmen. Ganz in Weiß. Hat nicht gegrüßt. Also zugezogen.'] }] }); s.move('bolle', [{ x: HOF.innen.x + .4, z: HOF.innen.z - 1 }], { speed: 1.6, direkt: true }).then(() => { s.weg('bolle'); }, () => {});
      await sehen('Zurück zur Schublade. Nur zur Sicherheit.'); await s.say('jona', 'Mama, das ist ein richtiger Beruf …'); await s.wait(.8);
      q = laut(-91, 78, 'metal', { rate: .7 }); await s.wait(.6); await s.use({ x: q.x, z: q.z, label: 'Nachsehen', text: 'Hinten im Hof ist etwas umgefallen.', r: 2.6 }); await s.say('du', 'Der Farbeimer. Umgekippt. Und eine Feder. Groß, weiß. Hier rupft jemand nachts Kissen.');
      // Der Schatten
      const w = stellen(s)[3], hs = new T.Mesh(new T.PlaneGeometry(3.4, 4.2), new T.MeshBasicMaterial({ map: bild(T, 'schatten', 340, 420, (c) => { c.clearRect(0, 0, 340, 420); c.strokeStyle = c.fillStyle = '#05080a'; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.ellipse(210, 330, 104, 62, -.18, 0, 7); c.fill(); c.lineWidth = 34; c.beginPath(); c.moveTo(136, 318); c.bezierCurveTo(60, 270, 178, 170, 128, 96); c.bezierCurveTo(116, 60, 84, 58, 76, 82); c.stroke(); c.beginPath(); c.moveTo(66, 70); c.lineTo(22, 98); c.lineTo(72, 104); c.fill(); c.save(); c.translate(26, 116); c.rotate(.2); c.fillRect(-26, -10, 58, 44); c.restore(); }).map, transparent: true, opacity: .62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6 })), rx = -w.nz, rz = w.nx, wy = s.y(w.sx, w.sz); hs.rotation.y = Math.atan2(w.nx, w.nz); s.spawn(hs); hs.position.set(w.x + w.nx * .07 + rx * 5, wy + 2, w.z + w.nz * .07 + rz * 5); let sn = 0; const wandert = s.tick((dt) => { sn += dt; const k = 5 - sn * 1.5; hs.position.x = w.x + w.nx * .07 + rx * k; hs.position.z = w.z + w.nz * .07 + rz * k; hs.position.y = wy + 2 + Math.abs(Math.sin(sn * 5)) * .07; hs.rotation.z = Math.sin(sn * 5) * .05; }); s.sound('whoosh', { vol: .4, rate: .5 });
      await s.cut([{ pos: [w.x + w.nx * 8, wy + 1.7, w.z + w.nz * 8], look: [w.x, wy + 1.9, w.z], ms: 3300, name: 'du', text: 'Da. An der Wand. Ein Mann. Riesig. Dünn. Und dieser Hals.' }, { pos: [w.x + w.nx * 6 + rx * 2, wy + 1.2, w.z + w.nz * 6 + rz * 2], look: [w.x - rx * 1.6, wy + 2, w.z - rz * 1.6], ms: 3000, name: 'du', text: 'Er trägt etwas im … Er trägt das Blatt.' }]); wandert(); hs.visible = false;
      b.kiste.rotation.z = .5; await sehen('Schnell. Die Schublade.'); s.sound('wood', { vol: .7 }); await s.say('du', 'Leer.', { ms: 1500 }); schnarch.stop(); j.stelle({ ...jp, anim: 'idle' }); s.sound('fail', { vol: .4 });
      const S = spur(s, [{ x: q.x, z: q.z }, { x: b.x - .4, z: b.z + 1.3 }, s.frei(HOF.jona.x + 1.5, HOF.jona.z + 3, .3), { x: HOF.innen.x + .4, z: HOF.innen.z - 2 }]), m = S.at(S.laenge * .55), my = s.y(m.x, m.z);
      await s.talk('jona', [{ text: 'Ich war die ganze Zeit wach.', anim: 'shrug' }, 'du: Es ist weg, Jona.', { text: 'Weg? Was heißt weg? Wie weit weg?', ms: 2300 }]);
      await s.cut([{ pos: [m.x + 2.4, my + 1.9, m.z + 2.6], look: [m.x, my, m.z], bis: { pos: [m.x + 1.2, my + .9, m.z + 1.5], look: [m.x - .2, my, m.z - 1] }, ms: 4200, name: 'du', text: 'Druckerfarbe. Frisch. Jemand ist hindurchgelaufen und dann durchs Tor.' }, { pos: [m.x + .7, my + .75, m.z + .5], look: [m.x, my, m.z], ms: 3600, name: 'jona', text: 'Das sind aber breite Schuhe.' }]);
    });
  },
};
