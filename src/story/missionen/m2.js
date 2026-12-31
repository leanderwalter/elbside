// „Der goldene Schwan“: ein Coup mit sieben Szenen und sechs Fortbewegungsmitteln. Drehbuch, Orte und Texte stehen verbindlich in docs/MISSION-2.md, der Ablauf in ../coup/coup.js, die Werkzeuge in ../coup/werk.js.
const zeit = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export default {
  id: 'm2', coup: true, titel: 'Der goldene Schwan', unter: 'Motorrad, Güterzug, Hubschrauber, Fallschirm, Jetski, Sportlimousine',
  kurz: 'Jemand hat den goldenen Schwan vom Markt geklaut. Er fährt gerade mit dem Güterzug weg, und Bolle hält dich für den Dieb. Rocco hat einen Plan. Er nennt es jedenfalls so.',
  menue: 'Der große Zugüberfall', ort: 'am Markt', marke: { x: -4.6, z: 7.6 }, zurueck: { x: -5.9, z: 7.4, h: -.45 }, lohn: [1500, 150],
  schild: (b) => ({ gold: 'Gold', silber: 'Silber', bronze: 'Bronze' })[b.medaille] + `, ${b.punkte} %`, bestes: (b) => `Beste Wertung ${({ gold: 'Gold', silber: 'Silber', bronze: 'Bronze' })[b.medaille]}, ${b.punkte} % in ${zeit(b.zeit)}.`,
  ruf: (weg) => `Rocco hat ein Ding für dich: „Der goldene Schwan“. Er wartet am Markt, ${weg} von hier.`,
  szenen: [
    { id: 'auftakt', name: 'Am Markt', lade: () => import('../coup/auftakt.js') }, { id: 'strasse', treff: true, name: 'Auf der B 2', lade: () => import('../coup/strasse.js') }, { id: 'zug', name: 'Auf dem Güterzug', lade: () => import('../coup/zug.js') }, { id: 'luft', name: 'Über der Elbe', lade: () => import('../coup/luft.js') },
    { id: 'sprung', name: 'Am Fallschirm', lade: () => import('../coup/sprung.js') }, { id: 'wasser', name: 'Auf der Elbe', lade: () => import('../coup/wasser.js') }, { id: 'flucht', treff: true, name: 'Quer durch die Stadt', lade: () => import('../coup/flucht.js') }, { id: 'finale', name: 'Zurück am Markt', lade: () => import('../coup/finale.js') }],
  /** Endkarte: fünf Ziele zu je 20 Punkten, knapp daneben zählt anteilig */
  abrechnung(l) {
    const q = l.schuesse ? l.treffer / l.schuesse : 0, teil = (x) => Math.max(0, Math.min(1, x)), Z = [
      { name: 'Zeit', wert: zeit(l.zeit), soll: 'unter 12:00', ok: l.zeit < 720, k: teil((1080 - l.zeit) / 360) }, { name: 'Eingesteckt', wert: `${Math.round(l.schaden)}`, soll: 'unter 150', ok: l.schaden < 150, k: teil((450 - l.schaden) / 300) },
      { name: 'Treffer', wert: `${Math.round(Math.min(1, q) * 100)} %`, soll: 'über 50 %', ok: q > .5, k: teil(q / .5) }, { name: 'Ronnys umgehauen', wert: `${l.ronnys}`, soll: 'mindestens 12', ok: l.ronnys >= 12, k: teil(l.ronnys / 12) }, { name: 'Kunststücke', wert: `${l.extra.kunst ?? 0}`, soll: 'mindestens 5', ok: (l.extra.kunst ?? 0) >= 5, k: teil((l.extra.kunst ?? 0) / 5) }];
    return { punkte: Math.round(Z.reduce((a, z) => a + (z.ok ? 20 : z.k * 16), 0)), zeilen: Z.map(({ k, ...z }) => (void k, z)) };
  },
};
