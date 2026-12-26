// Die allererste freie Fahrt: Käthe meldet sich nach fünf Sekunden und bietet eine Wette an, ein kurzes Rennen gegen die Uhr (annehmen, ablehnen oder überhören). Danach nennt sie genau ein nahes Ziel: Erst wartet jemand am Straßenrand und will mit, nach dem Absetzen schlägt sie das nächste Minispiel vor.
// Bis dahin zeigt das Bild nur Marken, die dazugehören (ui.nurMarken); Minikarte und Stadtplan bleiben vollständig. Beginnt der Spieler etwas anderes, hört sie auf. Nur während eines Rennens macht sie Pause.
// In der Winter-Edition steht man beim Losfahren mitten auf dem Weihnachtsmarkt: Da schickt Käthe zuerst zum Chor, dann aufs Karussell und zuletzt an ihren Stand. Erst danach klaut Martin den Stern (story/weihnachten.js wartet, solange menu.erste läuft).
// Läuft beim Losfahren der Schnellkurs, wartet sie, bis er durch ist.
// ersteFahrt(ctx) -> { frame(real), ende() }. Gerufen von menu.js nach dem ersten „Losfahren“; ende(true) lässt die Aufgabe offen.
// Spielstand 'erstefahrt': { st: Stelle, w: Wette erledigt, … } solange der Einstieg läuft (nach dem Neuladen geht es dort weiter, bis dahin wartet neu.js), 1 = durch.
import { t } from '../core/i18n.js';
import { BUEHNE, KAETHE, KARUSSELL } from '../world/weihnachtsmarkt-plan.js';
import { LEUTE } from '../story/schwalbe-leute.js';
import { STRECKEN } from '../net/rennen-strecken.js';

const weg = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), meter = (d) => `${Math.max(20, Math.round(d / 10) * 10)} Meter`;
const VOR = 5, GEDULD = 14, HOECHSTENS = 300, RUNDE = 'kaethe', FRIST = STRECKEN[RUNDE].ziel[2], LOHN = 10; // Sekunden bis zum ersten Wort, bis niemand mehr gesucht wird; Umkreis fürs Minispiel in Metern; Käthes Wette: Strecke, Sekunden, Euro

export function ersteFahrt(ctx) {
  const { ui, bus, save, map, missionen: Auftraege, schwalbe } = ctx, S = schwalbe?.sozius, los = []; let stufe = 'anfang', uhr = 0, wer = null, ziel = null, text = null, aus = false, pause = false, liegt = null, wette = null;
  let alt = save.get('erstefahrt'); if (typeof alt !== 'object') alt = null; let w = !!alt?.w, gruss = alt ? 'Da bist du ja wieder. ' : 'Käthe am Apparat. '; const merk = (o) => save.set('erstefahrt', { ...o, w }), hallo = () => { const g = gruss; gruss = ''; return g; };
  const wo = () => ctx.player?.vehicle?.pos ?? ctx.player?.pos, name = (l) => t(l.name).split(',')[0];
  // Weggeräumt wird nur der eigene Auftrag, und zwar immer: Hat inzwischen ein Spiel, ein Kapitel oder eine Schicht etwas hingeschrieben, bleibt das stehen.
  const aufgabe = (s) => { if (s || text && ui._ziel?.[0] === text) ui.objective(s); text = s; }, sagt = (s, sofort) => { ui.subtitle('kaethe', s, undefined, { sofort }); };
  // Der neue Auftrag meldet sich sonst im selben Augenblick und nennt ein zweites Ziel: Er ist gleich danach dran.
  const zurueck = !!Auftraege && !Auftraege.gerufen; if (zurueck) Auftraege.gerufen = true;
  if (S && alt?.st !== 'halt') S.naechst = Math.min(S.naechst, 0); // jetzt gleich darf jemand winken, nicht erst nach 40 s
  const nur = ui.nurMarken = (id) => /^(erste:|kurs:|klau\d|sozius:ziel|schwalbe$|karte:ziel|freund:)/.test(id); if (!alt) merk({ st: 'anfang' });

  let fragt = false; const fragen = (an) => { if (an === fragt) return; fragt = an; ui.prompt('erste:ja', an ? { de: 'Wette annehmen' } : null, { key: 'talk' }); ui.prompt('erste:nein', an ? { de: 'Lieber nicht' } : null, { key: 'skip' }); };
  const raeum = () => { if (ui.nurMarken === nur) ui.nurMarken = null; ui.marker('erste:ziel', null); fragen(false); aufgabe(null); if (ziel && map?.ziel === ziel.weg) map.clearRoute(); };
  const ende = (offen) => {
    if (aus) return; aus = true; for (const f of los) f(); raeum(); if (!offen) save.set('erstefahrt', 1);
    if (zurueck && !Auftraege.lauf) { Auftraege.gerufen = false; Auftraege.seit = null; }
  };
  /** Mitfahrer passen nur auf die Schwalbe. Wer gerade zu Fuß ist oder im Auto sitzt, liest zuerst, wie er zu ihr kommt */
  const abholen = (l) => { const { player: P, input } = ctx, v = P?.vehicle, m = schwalbe?.mine, n = name(l), L = (a) => t(input.label(a)); return v?.pillion ? `Nimm ${n} mit. Einfach daneben anhalten.` : v ? `Für ${n} brauchst du die Schwalbe. Steig mit ${L('use')} aus.` : m && !m.removed && weg(m.pos, P.pos) < 9 ? `Steig auf die Schwalbe und hol ${n} ab.` : `Ruf mit ${L('schwalbe')} die Schwalbe und hol ${n} ab.`; };
  const hin = (p, label, icon) => { ui.marker('erste:ziel', { x: p.x, y: p.y != null ? p.y + 2.35 : undefined, z: p.z, label, icon, color: '#d9a441' }); map?.setRoute?.(p.x, p.z, { label }); ziel = { x: p.x, z: p.z, weg: map?.ziel, neu: () => hin(p, label, icon) }; };
  /** Im Rennen gehört das Bild dem Rennen: alles weg, danach steht es wieder da */
  const ruhe = () => { pause = true; const s = text; raeum(); liegt = s; }, weiter = () => { pause = false; ui.nurMarken ||= nur; if (wette) { stufe = 'danach'; uhr = 0; return; } if (liegt) aufgabe(liegt); if (stufe === 'halt') { if (!S.warten.includes(wer)) wer = S.stelle(wer.l, wer.q); /* der Teleport zum Start hat ihn weggeschickt */ wer.nah = null; } if (/^(spiel|halt)$/.test(stufe) || stufe === 'markt' && !geschafft) ziel?.neu(); };
  const spiel = (vorher, id) => {
    const p = wo(), l = (ctx.minigames?.list ?? []).filter((s) => s.place && !s.hidden && !s.enabled && s.name).map((s) => ({ s, d: weg(s.place, p) })).sort((a, b) => a.d - b.d), n = l.find((q) => q.s.id === id) ?? l[0]; if (!n || n.d > HOECHSTENS * 4) return ende();
    stufe = 'spiel'; uhr = 0; merk({ st: 'spiel', id: n.s.id }); const titel = t(n.s.name); sagt(`${vorher} „${titel}“, ${meter(n.d)} von dir. Folg dem roten Faden.`); aufgabe(`Fahr zu „${titel}“ und spiel mit.`); hin(n.s.place, n.s.name, 'spiel');
  };
  const halt = (q, vorher) => { wer = q; stufe = 'halt'; uhr = 0; const { x, y, z, h, sx, sz } = q.q; merk({ st: 'halt', wer: q.l.id, q: { x, y, z, h, sx, sz } }); sagt(`${vorher}Um die Ecke steht ${name(q.l)} und will mit. Halt einfach daneben an.`); aufgabe(abholen(q.l)); hin(q.q, q.l.name, 'hand'); };
  const bieten = () => { stufe = 'wette'; uhr = 0; merk({ st: 'wette' }); sagt(`${hallo()}Wetten, du schaffst meine Runde um den Block nicht in ${FRIST} Sekunden? Gibt ${LOHN} Euro.`); aufgabe(`Käthes Wette: eine Runde in ${FRIST} Sekunden, ${LOHN} €.`); };
  const antwort = (ja, s) => { w = true; merk({ st: 'anfang' }); fragen(false); aufgabe(null); stufe = 'anfang'; uhr = VOR - 4; if (s) sagt(s, true); if (ja) { ui.subtitle('kaethe', ''); wette = { ms: 0 }; if (ctx.rennen.ruf(RUNDE) === false) wette = null; } };
  /** nach dem Neuladen: dieselbe Aufgabe noch einmal hinstellen -> true, wenn es sie noch gibt */
  const wieder = (a, p) => {
    if (a.st === 'markt' && MARKT[a.i] && ctx.edition?.winter && ctx.weihnachtsmarkt?.offen && weg(MARKT[a.i].ort, p) < 150) { gruss = ''; markt(a.i); return true; } if (a.st === 'danke') { spiel(`${hallo()}Hier gibt’s`); return true; }
    if (a.st === 'spiel') { spiel(`${hallo()}Offen ist noch`, a.id); return true; } const l = a.st === 'halt' && LEUTE.find((q) => q.id === a.wer); if (l && S && a.q && weg(a.q, p) < 400) { halt(S.warten.find((q) => q.l === l) ?? S.stelle(l, a.q), hallo()); return true; } return false;
  };
  for (const n of ['story:start', 'minigame:start', 'job:start']) los.push(bus.on(n, () => ende())); for (const n of ['save:reset', 'edition']) los.push(bus.on(n, () => ende(true)));
  los.push(bus.on('schwalbe:sozius', ({ was }) => {
    if (was === 'auf') { stufe = 'fahrt'; uhr = 0; ui.marker('erste:ziel', null); const M = S.mit; aufgabe(`Bring ${name(M.l)} hin: ${t(M.l.ziel)}.`); return; }
    stufe = was === 'ab' ? 'danke' : 'allein'; uhr = 0; merk({ st: 'danke' }); aufgabe(liegt = null);
  }));

  // --- Winter: drei Stationen auf dem Markt. fertig = Ereignis, dann = was Käthe danach sagt ---
  const MARKT = [
    { id: 'lied', ort: { x: BUEHNE.x, z: BUEHNE.z + 4.8 }, sagt: 'Hörst du das? Vorn am Rathaus singen sie. Stell die Schwalbe ab und sing mit. Falsch ist egal, laut ist wichtig.', auf: 'Geh zur Bühne und sing mit.', name: 'Adventssingen', icon: 'note', fertig: 'weihnachtsmarkt:lied' },
    { id: 'karussell', ort: { x: KARUSSELL.x, z: KARUSSELL.z + KARUSSELL.r + 1.2 }, sagt: 'Na siehste. Ich hab bis hier Gänsehaut, und das ist nich nur die Kälte. Jetzt ab aufs Karussell! Da hängt ein goldener Ring, den greifst du dir.', auf: 'Fahr eine Runde Karussell.', name: 'Karussell', icon: 'pferd', fertig: 'weihnachtsmarkt:karussell' },
    { id: 'punsch', ort: { x: KAETHE.x + .2, z: KAETHE.z + 2.9 }, sagt: 'Du hast mir beim Vorbeifahren zugewunken. Oder dich festgehalten. Komm rüber an mein Eck, der Punsch ist heiß.', auf: 'Wärm dich bei Käthe auf.', name: 'Käthes Punsch', icon: 'herz', fertig: 'weihnachtsmarkt:punsch' },
  ];
  let station = -1, geschafft = false, fern = 150; const markt = (i) => { station = i; geschafft = false; stufe = 'markt'; uhr = 0; merk({ st: 'markt', i }); const h = MARKT[i]; fern = Math.max(150, weg(h.ort, wo()) + 80); sagt((i ? '' : hallo()) + h.sagt); aufgabe(h.auf); hin({ ...h.ort, y: ctx.world?.height?.(h.ort.x, h.ort.z) }, h.name, h.icon); };
  for (const h of MARKT) los.push(bus.on(h.fertig, () => { if (stufe !== 'markt') return; const i = MARKT.indexOf(h); if (i < station) return; station = i; geschafft = true; uhr = 0; if (MARKT[i + 1]) merk({ st: 'markt', i: i + 1 }); ui.marker('erste:ziel', null); if (ziel && map?.ziel === ziel.weg) map.clearRoute(); aufgabe(null); }));

  return { ende, get stufe() { return stufe; }, frame(real) {
    if (aus) return false; if (ctx.menu?.open && ctx.menu.fliegt) { ende(true); return false; } if (ctx.missionen?.lauf || ctx.jobs?.active || ctx.story?.active || ctx.minigames?.active) { ende(); return false; }
    const R = ctx.rennen, rennt = !!(R?.lauf || ctx.max?.m); if (rennt !== pause && (rennt || !ctx.player?.locked)) rennt ? ruhe() : weiter(); if (rennt || pause) { if (wette && R.id === RUNDE && R.phase === 'tafel' && R.fertig) wette.ms = Math.min(wette.ms || 1e9, R.fertig); return true; }
    if (ctx.menu?.kursLaeuft) { if (S) S.naechst = Math.max(S.naechst, .5); return true; } /* erst die Handgriffe (schnellkurs.js), dann Käthe */ if (!ctx.playing || ctx.paused || ui.isOpen?.() || map?.isOpen) return true; uhr += real; const p = wo(); if (!p) return true;
    if (stufe === 'markt') {
      if (geschafft) { if (uhr > 5.5 && !ctx.player?.locked) { if (station < MARKT.length - 1) markt(station + 1); else { sagt('So. Jetzt kennst du den Markt. Und behalt den Baum im Auge, da oben sitzt was Glänzendes, und Martin guckt schon so.'); ende(); } } }
      else if (uhr > 200 || weg(MARKT[station].ort, p) > fern || !ctx.weihnachtsmarkt?.offen) ende(); // wer lieber fahren will, fährt
      return !aus;
    }
    if (stufe === 'wette') {
      const frei = R?.frei() && !R.raum && !ctx.player?.locked; if (!frei || uhr > 40) { antwort(false); return true; } const da = ui.aufforderungen().some((q) => q.key === 'talk' && q.id !== 'erste:ja'); fragen(!da); if (da) return true; // auf der Taste liegt gerade etwas Näheres
      if (ctx.input.pressed('talk')) { ctx.input.eat('talk'); antwort(true); } else if (ctx.input.pressed('skip')) { ctx.input.eat('skip'); antwort(false, 'Auch gut. Meine Runde läuft nicht weg, die steht im Handy unter „Rennen“.'); } return true;
    }
    if (stufe === 'danach') {
      if (uhr < 1.6 || ctx.player?.locked) return true; const { ms } = wette, sek = Math.floor(ms / 1000), ja = ms && ms <= FRIST * 1000; wette = null; stufe = 'anfang'; uhr = VOR - 8; if (ja) save.addMoney?.(LOHN, 'kaethe');
      sagt(ja ? `${sek} Sekunden! Na gut, ${LOHN} Euro für dich. Wettschulden sind Ehrenschulden.` : ms ? `${sek} Sekunden. Nicht ganz, das Geld bleibt bei mir. Üben kannst du im Handy unter „Rennen“.` : 'Keine Lust mehr? Macht nichts. Meine Runde steht im Handy unter „Rennen“.'); return true;
    }
    if (stufe === 'anfang') {
      if (uhr < (alt ? 2.5 : VOR)) return true; if (alt) { const a = alt; alt = null; if (wieder(a, p) || aus) return !aus; } if (!w && R?.frei() && !R.raum && !ctx.player?.locked) { bieten(); return true; } if (ctx.edition?.winter && ctx.weihnachtsmarkt?.offen && !ctx.weihnachtsmarkt.fehlt('buehne') && weg(MARKT[0].ort, p) < (w ? 350 : 70) /* nach der Wette steht man vielleicht noch an der Strecke */) { markt(0); return true; } const q = S?.warten.slice().sort((a, b) => weg(a.q, p) - weg(b.q, p))[0];
      if (q) halt(q, hallo());
      else if (uhr > GEDULD || !S) spiel(`${hallo()}Fahr mal wo hin. Hier gibt’s`); else if (S.naechst > 1) S.naechst = 0;
    } else if (stufe === 'halt') {
      const a = abholen(wer.l); if (a !== text) aufgabe(a); const nah = weg(wer.q, p) < 34; if (nah !== wer.nah) { wer.nah = nah; if (nah) ui.marker('erste:ziel', null); else hin(wer.q, wer.l.name, 'hand'); } // die Sprechblase braucht den Platz
      if (!S.warten.includes(wer) && !S.mit || uhr > 240) spiel('Na gut, dann ohne Mitfahrt. Hier gibt’s');
    } else if (stufe === 'danke' && uhr > 4.5) spiel('Siehste, geht doch. Und jetzt was für dich:');
    else if (stufe === 'allein' && uhr > 4.5) spiel('Macht nichts, die laufen auch gern. Probier was anderes:');
    else if (stufe === 'spiel') { if (uhr > 240) ende(); else if (weg(ziel, p) < 9) { stufe = 'da'; uhr = 0; ui.marker('erste:ziel', null); aufgabe(ctx.player?.vehicle ? 'Steig ab und spiel mit.' : 'Geh hin und spiel mit.'); } }
    else if (stufe === 'da' && (uhr > 45 || weg(ziel, p) > 60)) ende();
    return !aus;
  } };
}
