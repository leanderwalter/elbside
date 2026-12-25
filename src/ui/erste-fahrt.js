// Die allererste freie Fahrt: Käthe meldet sich nach fünf Sekunden und nennt genau ein nahes Ziel. Erst wartet jemand am Straßenrand und will mit, nach dem Absetzen schlägt sie das nächste Minispiel vor.
// Bis dahin zeigt das Bild nur Marken, die dazugehören (ui.nurMarken); Minikarte und Stadtplan bleiben vollständig. Beginnt der Spieler etwas anderes, hört sie auf.
// In der Winter-Edition steht man beim Losfahren mitten auf dem Weihnachtsmarkt: Da schickt Käthe zuerst zum Chor, dann aufs Karussell und zuletzt an ihren Stand. Erst danach klaut Martin den Stern (story/weihnachten.js wartet, solange menu.erste läuft).
// Läuft beim Losfahren der Schnellkurs, wartet sie, bis er durch ist.
// ersteFahrt(ctx) -> { frame(real), ende() }. Gerufen von menu.js nach dem ersten „Losfahren“; gemerkt wird es unter 'erstefahrt', sobald Käthe gesprochen hat.
import { t } from '../core/i18n.js';
import { BUEHNE, KAETHE, KARUSSELL } from '../world/weihnachtsmarkt-plan.js';

const weg = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), meter = (d) => `${Math.max(20, Math.round(d / 10) * 10)} Meter`;
const VOR = 5, GEDULD = 14, HOECHSTENS = 300; // Sekunden bis zum ersten Wort, bis niemand mehr gesucht wird; Umkreis fürs Minispiel in Metern

export function ersteFahrt(ctx) {
  const { ui, bus, save, map, missionen: Auftraege, schwalbe } = ctx, S = schwalbe?.sozius, los = []; let stufe = 'anfang', uhr = 0, wer = null, ziel = null, text = null, aus = false;
  const wo = () => ctx.player?.vehicle?.pos ?? ctx.player?.pos, name = (l) => t(l.name).split(',')[0];
  // Weggeräumt wird nur der eigene Auftrag, und zwar immer: Hat inzwischen ein Spiel, ein Kapitel oder eine Schicht etwas hingeschrieben, bleibt das stehen.
  const aufgabe = (s) => { if (s || text && ui._ziel?.[0] === text) ui.objective(s); text = s; }, sagt = (s) => { ui.subtitle('kaethe', s); save.set('erstefahrt', 1); };
  // Der neue Auftrag meldet sich sonst im selben Augenblick und nennt ein zweites Ziel: Er ist gleich danach dran.
  const zurueck = !!Auftraege && !Auftraege.gerufen; if (zurueck) Auftraege.gerufen = true;
  if (S) S.naechst = Math.min(S.naechst, 0); // jetzt gleich darf jemand winken, nicht erst nach 40 s
  ui.nurMarken = (id) => /^(erste:|kurs:|klau\d|sozius:ziel|schwalbe$|karte:ziel|freund:)/.test(id);

  const ende = () => {
    if (aus) return; aus = true; for (const f of los) f(); ui.nurMarken = null; ui.marker('erste:ziel', null); aufgabe(null);
    if (ziel && map?.ziel === ziel.weg) map.clearRoute(); if (zurueck && !Auftraege.lauf) { Auftraege.gerufen = false; Auftraege.seit = null; }
  };
  /** Mitfahrer passen nur auf die Schwalbe. Wer gerade zu Fuß ist oder im Auto sitzt, liest zuerst, wie er zu ihr kommt */
  const abholen = (l) => { const { player: P, input } = ctx, v = P?.vehicle, m = schwalbe?.mine, n = name(l), L = (a) => t(input.label(a)); return v?.pillion ? `Nimm ${n} mit. Einfach daneben anhalten.` : v ? `Für ${n} brauchst du die Schwalbe. Steig mit ${L('use')} aus.` : m && !m.removed && weg(m.pos, P.pos) < 9 ? `Steig auf die Schwalbe und hol ${n} ab.` : `Ruf mit ${L('schwalbe')} die Schwalbe und hol ${n} ab.`; };
  const hin = (p, label, icon) => { ui.marker('erste:ziel', { x: p.x, y: p.y != null ? p.y + 2.35 : undefined, z: p.z, label, icon, color: '#d9a441' }); map?.setRoute?.(p.x, p.z, { label }); ziel = { x: p.x, z: p.z, weg: map?.ziel }; };
  const spiel = (vorher) => {
    const p = wo(), l = (ctx.minigames?.list ?? []).filter((s) => s.place && !s.hidden && !s.enabled && s.name).map((s) => ({ s, d: weg(s.place, p) })).sort((a, b) => a.d - b.d), n = l[0]; if (!n || n.d > HOECHSTENS * 4) return ende();
    stufe = 'spiel'; uhr = 0; const titel = t(n.s.name); sagt(`${vorher} „${titel}“, ${meter(n.d)} von dir. Folg dem roten Faden.`); aufgabe(`Fahr zu „${titel}“ und spiel mit.`); hin(n.s.place, n.s.name, 'spiel');
  };
  for (const n of ['story:start', 'minigame:start', 'job:start', 'save:reset', 'edition']) los.push(bus.on(n, ende));
  los.push(bus.on('schwalbe:sozius', ({ was }) => {
    if (was === 'auf') { stufe = 'fahrt'; uhr = 0; ui.marker('erste:ziel', null); const M = S.mit; aufgabe(`Bring ${name(M.l)} hin: ${t(M.l.ziel)}.`); return; }
    stufe = was === 'ab' ? 'danke' : 'allein'; uhr = 0; aufgabe(null);
  }));

  // --- Winter: drei Stationen auf dem Markt. fertig = Ereignis, dann = was Käthe danach sagt ---
  const MARKT = [
    { id: 'lied', ort: { x: BUEHNE.x, z: BUEHNE.z + 4.8 }, sagt: 'Käthe am Apparat. Hörst du das? Vorn am Rathaus singen sie. Stell die Schwalbe ab und sing mit. Falsch ist egal, laut ist wichtig.', auf: 'Geh zur Bühne und sing mit.', name: 'Adventssingen', icon: 'note', fertig: 'weihnachtsmarkt:lied' },
    { id: 'karussell', ort: { x: KARUSSELL.x, z: KARUSSELL.z + KARUSSELL.r + 1.2 }, sagt: 'Na siehste. Ich hab bis hier Gänsehaut, und das ist nich nur die Kälte. Jetzt ab aufs Karussell! Da hängt ein goldener Ring, den greifst du dir.', auf: 'Fahr eine Runde Karussell.', name: 'Karussell', icon: 'pferd', fertig: 'weihnachtsmarkt:karussell' },
    { id: 'punsch', ort: { x: KAETHE.x + .2, z: KAETHE.z + 2.9 }, sagt: 'Du hast mir beim Vorbeifahren zugewunken. Oder dich festgehalten. Komm rüber an mein Eck, der Punsch ist heiß.', auf: 'Wärm dich bei Käthe auf.', name: 'Käthes Punsch', icon: 'herz', fertig: 'weihnachtsmarkt:punsch' },
  ];
  let halt = -1, geschafft = false; const markt = (i) => { halt = i; geschafft = false; stufe = 'markt'; uhr = 0; const h = MARKT[i]; sagt(h.sagt); aufgabe(h.auf); hin({ ...h.ort, y: ctx.world?.height?.(h.ort.x, h.ort.z) }, h.name, h.icon); };
  for (const h of MARKT) los.push(bus.on(h.fertig, () => { if (stufe !== 'markt') return; const i = MARKT.indexOf(h); if (i < halt) return; halt = i; geschafft = true; uhr = 0; ui.marker('erste:ziel', null); if (ziel && map?.ziel === ziel.weg) map.clearRoute(); aufgabe(null); }));

  return { ende, get stufe() { return stufe; }, frame(real) {
    if (aus) return false; if (ctx.menu?.open && ctx.menu.fliegt || ctx.missionen?.lauf || ctx.jobs?.active || ctx.story?.active || ctx.minigames?.active) { ende(); return false; }
    if (ctx.menu?.kursLaeuft) { if (S) S.naechst = Math.max(S.naechst, .5); return true; } /* erst die Handgriffe (schnellkurs.js), dann Käthe */ if (!ctx.playing || ctx.paused || ui.isOpen?.() || map?.isOpen) return true; uhr += real; const p = wo(); if (!p) return true;
    if (stufe === 'markt') {
      if (geschafft) { if (uhr > 5.5 && !ctx.player?.locked) { if (halt < MARKT.length - 1) markt(halt + 1); else { sagt('So. Jetzt kennst du den Markt. Und behalt den Baum im Auge, da oben sitzt was Glänzendes, und Martin guckt schon so.'); ende(); } } }
      else if (uhr > 200 || weg(MARKT[halt].ort, p) > 150 || !ctx.weihnachtsmarkt?.offen) ende(); // wer lieber fahren will, fährt
      return !aus;
    }
    if (stufe === 'anfang') {
      if (uhr < VOR) return true; if (ctx.edition?.winter && ctx.weihnachtsmarkt?.offen && !ctx.weihnachtsmarkt.fehlt('buehne') && weg(MARKT[0].ort, p) < 70) { markt(0); return true; } const w = S?.warten.slice().sort((a, b) => weg(a.q, p) - weg(b.q, p))[0];
      if (w) { wer = w; stufe = 'halt'; uhr = 0; sagt(`Käthe am Apparat. Na, läuft die Schwalbe? Um die Ecke steht ${name(w.l)} und will mit. Halt einfach daneben an.`); aufgabe(abholen(w.l)); hin(w.q, w.l.name, 'hand'); }
      else if (uhr > GEDULD || !S) spiel('Käthe am Apparat. Na, läuft die Schwalbe? Dann fahr mal wo hin. Hier gibt’s'); else if (S.naechst > 1) S.naechst = 0;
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
