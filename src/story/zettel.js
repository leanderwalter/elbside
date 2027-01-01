// Zettel: immer drei kleine Aufträge im Telefon, die nebenbei mitzählen. Wer einen schafft, bekommt das Geld sofort und einen neuen. Jeder fünfte bringt den Stempel extra.
// Neuer Zettel = Zeile in ZETTEL: n so oft muss ereignis kommen (zaehlt(e, ctx) sagt, ob oder wie oft es zählt), geld in Euro (Maßstab: jobs-lohn.js), frei(ctx, rest) = geht das gerade, wenn noch rest fehlen?
// Spielstand 'zettel': { offen: [{id, n}], fertig, alt: [zuletzt erledigte ids] }. Ereignis: zettel:fertig {id, geld}
import { liste, obj, zahl } from './shop-stand.js';
import { STEMPEL } from './jobs-lohn.js';
import './jobs-shop.css';
const winter = (ctx) => ctx.edition.winter, meins = (e, ctx) => e.v === ctx.player.vehicle, offeneFunde = ({ collectibles: c }) => c ? c.list.filter((o) => !o.ernst && !c.found.has(o.id)).length : 0; // ernste Tafeln sind keine Arbeit und bringen kein Geld
/** @typedef {{ id: string, titel: string, text: string, n: number, geld: number, ereignis: string, zaehlt?: (e: any, ctx: any) => boolean | number, frei?: (ctx: any, rest: number) => boolean }} Zettel */
/** @type {Zettel[]} */
const ZETTEL = [
  { id: 'arbeit', titel: 'Erledige drei Aufträge bei der Arbeit', text: 'Egal, welcher Job. Der Chef zahlt, wir legen drauf.', n: 3, geld: 15, ereignis: 'job:auftrag', zaehlt: (e) => !e.extra },
  { id: 'kombo', titel: 'Schaff in einem Job Kombo ×1,5', text: 'Ohne Rempler geht es schneller. Haben sie in der Fahrschule auch gesagt.', n: 1, geld: 12, ereignis: 'job:kombo', zaehlt: (e) => e.mal >= 1.5 },
  { id: 'zeitung', titel: 'Trag fünf Zeitungen aus', text: 'Der Anzeiger hat Personal verloren. An den Schlaf.', n: 5, geld: 12, ereignis: 'job:auftrag', zaehlt: (e) => e.id === 'zeitung' && !e.extra },
  { id: 'medaille', titel: 'Hol eine Medaille in einem Minispiel', text: 'Bronze reicht. Bronze glänzt auch, man muss nur näher ran.', n: 1, geld: 10, ereignis: 'minigame:end', zaehlt: (e) => e.medal > 0 },
  { id: 'silber', titel: 'Hol Silber oder besser', text: 'In irgendeinem Minispiel. Wir sagen nicht, welches leicht ist.', n: 1, geld: 16, ereignis: 'minigame:end', zaehlt: (e) => e.medal > 1 },
  { id: 'funde', titel: 'Finde drei Fundstücke', text: 'Thesen, Tafeln, Zwerge. Was halt so rumsteht.', n: 3, geld: 10, ereignis: 'collect', zaehlt: (e) => !!e.art && !e.ernst, frei: (ctx, rest) => offeneFunde(ctx) >= rest },
  { id: 'orte', titel: 'Entdecke zwei neue Orte', text: 'Haltestellen zählen auch. Niemand hat gesagt, dass Orte schön sein müssen.', n: 2, geld: 12, ereignis: 'map:discover' },
  { id: 'tiere', titel: 'Streichle drei Tiere', text: 'Der Schwan zählt. Die Finger zählst du danach selbst.', n: 3, geld: 8, ereignis: 'animal:pet' },
  { id: 'reden', titel: 'Sprich fünf Leute an', text: 'Zuhören ist freiwillig.', n: 5, geld: 8, ereignis: 'ped:talk' },
  { id: 'fotos', titel: 'Mach drei Fotos', text: 'Die Tourist-Information braucht Nachschub. Daumen vor der Linse ist okay.', n: 3, geld: 8, ereignis: 'photo' },
  { id: 'bus', titel: 'Fahr mit dem Bus', text: 'Einer muss es ja tun.', n: 1, geld: 8, ereignis: 'bus:board' },
  { id: 'zug', titel: 'Fahr mit dem Zug', text: 'Er fährt pünktlich. Es ist ein Spiel.', n: 1, geld: 10, ereignis: 'train:board' },
  { id: 'trick', titel: 'Zeig drei Kunststücke auf zwei Rädern', text: 'Springen, Salto, Hinterrad. Krankenkasse vorher anrufen.', n: 3, geld: 9, ereignis: 'bike:trick', zaehlt: meins },
  { id: 'sozius', titel: 'Bring jemanden auf der Schwalbe ans Ziel', text: 'Wer winkt, will mit. Wer schreit, sitzt schon.', n: 1, geld: 8, ereignis: 'schwalbe:sozius', zaehlt: (e) => e.was === 'ab', frei: (ctx) => !!ctx.schwalbe?.besitzt },
  { id: 'landung', titel: 'Lande ein Flugzeug auf der Bahn', text: 'In einem Stück. Das Stück darf klein sein.', n: 1, geld: 20, ereignis: 'aircraft:land', zaehlt: (e, ctx) => e.onStrip && e.grade < 2 && meins(e, ctx) },
  { id: 'schirm', titel: 'Lande mit dem Fallschirm', text: 'Oben anfangen, unten aufhören. Die Reihenfolge ist wichtig.', n: 1, geld: 16, ereignis: 'player:land', zaehlt: (e) => e.chute },
  { id: 'turm', titel: 'Steig auf den Turm der Schlosskirche', text: 'Knapp dreihundert Stufen. Aufzug ist auch bestellt. Seit 1892.', n: 1, geld: 14, ereignis: 'schlosskirche:oben' },
  { id: 'pfand', titel: 'Gib sechsmal Pfand ab', text: 'Sechs Funde, auch auf einen Schlag. Steht überall am Straßenrand.', n: 6, geld: 8, ereignis: 'pfand:abgabe', zaehlt: (e) => e.n },
  { id: 'sitzen', titel: 'Setz dich auf eine Bank', text: 'Ja, wir bezahlen dich fürs Sitzen. Andere nennen das Büro.', n: 1, geld: 4, ereignis: 'furniture:sit' },
  { id: 'bolle', titel: 'Häng die Polizei ab', text: 'Wir kennen uns nicht.', n: 1, geld: 14, ereignis: 'police:end', zaehlt: (e) => e.art === 'entkommen' },
  { id: 'wette', titel: 'Gewinn eine Wette', text: 'Flunkyball, Skat, Boule, Tennis und so weiter. Einsatz steht auf der Startkarte.', n: 1, geld: 10, ereignis: 'minigame:end', zaehlt: (e) => e.gewinn > 0 },
  { id: 'inkasso', titel: 'Treib für Manni Schulden ein', text: 'Steht im Handy unter „Krumme Dinger“. Freundlich geht auch.', n: 1, geld: 12, ereignis: 'ganoven:inkasso', frei: (ctx) => !!ctx.ganoven?.st.frei },
  { id: 'umschlag', titel: 'Hol einen Umschlag ab, der keine Falle ist', text: 'Erst Beweisfoto, dann Brief, dann Herzklopfen.', n: 1, geld: 14, ereignis: 'ganoven:foto', zaehlt: (e) => !e.falle, frei: (ctx) => !!ctx.ganoven?.st.frei },
  { id: 'riesenrad', titel: 'Fahr zwei Runden Riesenrad', text: 'Kostet nichts. Aussteigen unterwegs kostet sehr viel.', n: 2, geld: 8, ereignis: 'weihnachtsmarkt:riesenrad', zaehlt: (e) => e.runden, frei: winter },
  { id: 'lied', titel: 'Sing auf dem Weihnachtsmarkt mit', text: 'Töne treffen wäre nett. Ist aber Advent, da verzeiht man.', n: 1, geld: 8, ereignis: 'weihnachtsmarkt:lied', zaehlt: (e) => e.treffer > 0, frei: winter },
  { id: 'schnee', titel: 'Triff fünf Leute mit Schneebällen', text: 'Wer trifft, wird auch getroffen. So will es das Gesetz.', n: 5, geld: 8, ereignis: 'weihnacht:schneeball', frei: winter },
  { id: 'rodeln', titel: 'Fahr einmal Schlitten', text: 'Bremsen ist was für unten.', n: 1, geld: 8, ereignis: 'weihnacht:rodeln', frei: winter },
];
const NACH = new Map(ZETTEL.map((z) => [z.id, z])), OFFEN = 3, PAUSE = 12; // PAUSE: so viele andere kommen erst, bevor derselbe wieder dran ist

export default {
  id: 'zettel',
  init(ctx) {
    this.ctx = ctx; this.lade(); ctx.bus.on('save:reset', () => { this.lade(); this.auffuellen(); }); ctx.bus.on('edition', () => { if (!ctx.edition.eigen) this.auffuellen(); }); /* die Geschichte leiht sich nur kurz den Sommer */ ctx.bus.on('ready', () => { this.auffuellen(); ctx.ui.phone.register(this.app()); });
    for (const ereignis of new Set(ZETTEL.map((z) => z.ereignis))) ctx.bus.on(ereignis, (e) => this.melde(ereignis, e ?? {}));
  },
  lade() { const s = obj(this.ctx.save.get('zettel', {})), da = new Set(); this.offen = liste(s.offen).filter((q) => NACH.has(q?.id) && !da.has(q.id) && da.add(q.id)).slice(0, OFFEN).map((q) => ({ id: q.id, n: zahl(q.n) })); this.fertig = zahl(s.fertig); this.alt = liste(s.alt).filter((id) => NACH.has(id)).slice(-PAUSE); },
  merke() { this.ctx.save.set('zettel', { offen: this.offen, fertig: this.fertig, alt: this.alt }); },
  /** nimmt einen Zettel vom Stapel, der gerade geht, nicht schon hängt und nicht eben erst dran war */
  ziehe() { const weg = new Set([...this.offen.map((q) => q.id), ...this.alt]), l = ZETTEL.filter((z) => !weg.has(z.id) && this.geht(z)); return { id: l[Math.random() * l.length | 0].id, n: 0 }; },
  geht(z, n = 0) { return z.frei?.(this.ctx, z.n - n) ?? true; },
  /** hängt ab, was nicht mehr geht (Schlitten im Juni), und füllt auf drei auf */
  auffuellen() { this.offen = this.offen.filter((q) => this.geht(NACH.get(q.id), q.n)); while (this.offen.length < OFFEN) this.offen.push(this.ziehe()); this.merke(); },
  ablegen(q) { this.alt = [...this.alt, q.id].slice(-PAUSE); this.offen[this.offen.indexOf(q)] = this.ziehe(); this.merke(); },

  melde(ereignis, e) {
    const { ctx } = this, stand = []; for (const q of [...this.offen]) { const z = NACH.get(q.id), n = z.ereignis !== ereignis ? 0 : z.zaehlt ? +z.zaehlt(e, ctx) : 1; if (!(n > 0)) continue; q.n += n; if (q.n >= z.n) this.erledigt(q, z); else stand.push(`${z.titel} (${q.n} von ${z.n})`); }
    if (stand.length) { this.merke(); ctx.ui.toast({ de: `Zettel: ${stand.join(', ')}` }, { icon: 'brief', ms: 2400 }); } // eine Meldung für alle, am Handy ist nur Platz für zwei
  },
  erledigt(q, z) {
    const { save, ui, bus, audio } = this.ctx, voll = ++this.fertig % STEMPEL.jeder === 0, geld = z.geld + (voll ? STEMPEL.geld : 0); this.ablegen(q); save.addMoney(geld, 'zettel'); audio?.play?.('stamp', { vol: .5 });
    ui.toast({ de: `Zettel erledigt: ${z.titel}. ${ui.geld(z.geld)}${voll ? ` und ${ui.geld(STEMPEL.geld)} für die volle Stempelkarte` : ''}.` }, { icon: 'muenze', ms: 5200 }); bus.emit('zettel:fertig', { id: z.id, geld });
  },

  app() {
    return { id: 'zettel', title: { de: 'Zettel' }, icon: 'brief', order: 3.4, render: (el) => {
      const d = document.createElement('div'), { ui } = this.ctx, mal = () => {
        const P = this.ctx.pfand, karte = (titel, geld, text, rest) => `<div class="zettel"><b>${titel}</b><em>${ui.geld(geld)}</em><small>${text}</small>${rest}</div>`;
        d.innerHTML = `<p class="klein">Kleinkram gegen Kleingeld. Zählt nebenbei mit, Geld kommt sofort.</p>${this.offen.map((q) => { const z = NACH.get(q.id); return karte(z.titel, z.geld, z.text, `<span class="strich"><i style="width:${q.n / z.n * 100}%"></i></span><span class="fuss">${q.n} von ${z.n}<button class="knopf klein leise" data-neu="${q.id}">Anderer Zettel</button></span>`); }).join('')}
          ${karte('Stempelkarte', STEMPEL.geld, 'Jeder fünfte Zettel bringt das Geld obendrauf.', `<span class="stempel">${Array.from({ length: STEMPEL.jeder }, (_, i) => `<i class="${i < this.fertig % STEMPEL.jeder ? 'da' : ''}"></i>`).join('')}</span>`)}
          ${P ? karte('Pfand in der Tasche', P.wert, 'Flaschen und Kästen stehen am Straßenrand. Bäcker, Kiosk, Imbiss und Tankstelle nehmen sie zurück.', `<span class="fuss">${P.n} von ${P.platz}<button class="knopf klein" data-pfand>Weg zur Annahme</button></span>`) : ''}`;
      };
      d.className = 'jsh-app jsh-zettelapp'; mal(); el.append(d);
      d.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if ('pfand' in b.dataset) { ui.phone.close(); this.ctx.pfand.weg(); return; } const q = this.offen.find((o) => o.id === b.dataset.neu); if (q) { this.ablegen(q); mal(); d.querySelector('button')?.focus(); } });
    } };
  },
};
