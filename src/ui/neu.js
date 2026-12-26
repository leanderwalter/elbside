// „Neu in der Stadt“: erklärt Fahndung und Fluchtwagen, Tennis mit Lorenz, die Mission „Der goldene Schwan“, Wettrennen, Rampen, Waffenladen, Geldverdienen und Umfahren, mit den Knöpfen des Geräts, das gerade benutzt wird, und Knöpfen zum Gleich-Ausprobieren.
// Zu finden in der Pause, als App im Handy und in „So geht’s“. Einmal meldet es sich von selbst, sobald man frei in der Stadt steht (nicht bei Teststarts mit ?test oder ?auto, außer mit &neu).
// Neulinge (Spielstand 'neuling', gesetzt beim allerersten Laden) bekommen beim ersten Mal nur den jeweils ersten Absatz der drei Abschnitte in KURZ, und erst, wenn Käthes Einstieg durch ist (erste-fahrt.js).
// neu(ctx) -> ctx.neu = { zeig(), frame(), offen }. Gemerkt unter 'neu.stand' (Nummer STAND: hochzählen, wenn wieder etwas Großes dazukommt).
import './neu.css';
import { ARTEN } from '../player/waffen-arten.js';
import { HOF, hof } from '../story/ganoven-daten.js';
import { NAMEN, MAX } from '../story/schanzen-mass.js';
import { NAMEN as RENNEN, STRECKEN } from '../net/rennen-strecken.js';
const STAND = 7, LADEN = 'Rohr & Riegel', KAUF = ['senf', 'schrot', 'mp', 'fern', 'boeller'], VOR = { ...hof(0, -5), h: HOF.h - Math.PI }; // vor dem Tresen, Blick auf Rudi
const KURZ = ['schwan', 'rennen', 'bau'];

/** Zeilen je Gerät: k = Kappen, sonst Text. Der kleine Controller heißt je Lage anders, darum stehen seine Namen hier fest */
function knoepfe(ctx) {
  const I = ctx.input, L = (a) => ctx.t(I.label(a));
  if (I.finger) return { auf: [['Pause'], 'dann „Schanze bauen“'], groesse: null, dreh: null, bau: null, fertig: null, zieh: [['Pistole'], 'zieht die Waffe'], schuss: [['Schuss'], 'zielt von selbst; darauf ziehen dreht den Blick'], wechsel: [['Wechseln'], 'nimmt die nächste'], rede: 'den gelben Knopf' };
  if (I.klein) return { auf: [['Start'], 'dann „Schanze bauen“ und A'], groesse: [['A'], 'andere Größe'], dreh: [['L', 'R'], 'drehen'], bau: [['X'], 'hinbauen'], fertig: [['Y'], 'fertig'], zieh: [['Y halten'], 'Waffe ziehen und wegstecken. Auf der Schwalbe steckt Select + Y sie weg, Y schießt'], schuss: [['L', 'R'], 'L halten und zielen, R schießt'], wechsel: [['Select + ←'], 'nächste Waffe'], rede: 'X' };
  if (I.lastDevice === 'gamepad') return { auf: [['LB'], 'zu Fuß. Im Fahrzeug: Pause, „Schanze bauen“'], groesse: [['A'], 'andere Größe'], dreh: [['LB', 'RB'], 'drehen'], bau: [['Y'], 'hinbauen'], fertig: [['B'], 'fertig'], zieh: [['LT'], 'zieht die Waffe und zielt, auf der Schwalbe RB'], schuss: [['RT'], 'schießt'], wechsel: [['Kreuz ←'], 'nächste Waffe'], rede: 'Y' };
  return { auf: [[L('schanze')], 'zu Fuß oder im stehenden Auto'], groesse: [[L('jump')], 'andere Größe'], dreh: [[L('yawL'), L('yawR')], 'drehen, Mausrad geht auch'], bau: [[L('use')], 'hinbauen'], fertig: [[L('schanze')], 'fertig'], zieh: [[L('waffe')], 'Waffe ziehen und wegstecken'], schuss: [['Maus links'], 'schießt, rechts zielt'], wechsel: [[L('waffenwahl')], 'nächste Waffe, Mausrad geht auch'], rede: L('use') };
}
const stand = (ctx) => { const I = ctx.input; return `${I.lastDevice}|${!!I.finger}|${!!I.klein}`; };
function html(ctx) {
  const K = knoepfe(ctx), I = ctx.input, zeile = (z) => z ? `<li><span class="k">${z[0].map((k) => I.finger ? `<b class="nw-finger">${k}</b>` : ctx.ui.taste(k)).join('')}</span><span>${z[1]}</span></li>` : '', A = KAUF.map((id) => ARTEN[id]).filter(Boolean);
  return `<section class="nw-breit"><h4 class="druck">Fahndung mit Sternen</h4><p>Wer es übertreibt, bekommt mehr als Bolle: bis zu vier Sterne, mit Straßensperren, Hubschrauber und dem SEK aus Dessau. Bleib außer Sicht, dann fallen die Sterne einzeln.</p><p>Solange sie hinter dir her sind, ist Teleportieren gesperrt. Keine Lust mehr? Pause, „Sich stellen“.</p></section>
<section class="nw-breit"><h4 class="druck">Fluchtwagen für Manni</h4><p>Manni am Hafen Kleinwittenberg bestellt ein Auto: klauen, Polizei abhängen, heil auf den Hof. Ab 150 €, mit jeder Lieferung wird es schwerer. Geht auch im Handy unter „Arbeit“.</p></section>
<section class="nw-breit"><h4 class="druck">Frisch gedruckt</h4><p>${I.finger ? 'Auf dem Handy passt jetzt alles ins Bild, und „Schuss“ zielt von selbst.' : I.klein ? 'Mit dem kleinen Controller schießt R sofort. Auf der Schwalbe schießt Y, und Select + Y steckt die Waffe weg.' : 'Wer im Rennen abhaut, hat verloren.'} Käthe wettet um 10 €, dass du ihre Runde im Trabi nicht schaffst.</p><p>Im Volkspark steht ein richtiges Stadion, Kaufland hat endlich Parkplätze, und Büsche gehen zur Seite, wenn sie dir die Sicht nehmen. Die Bäume auf dem Schuldach haben gemerkt, wann Winter ist.</p></section>
<section class="nw-breit"><h4 class="druck">Tennis mit Lorenz</h4><p>Beim TC Wittenberg in Piesteritz ist der Sand jetzt orange, und Lorenz wartet am Platz. Wer zuerst zwei Spiele holt, gewinnt. Nach jedem Sieg spielt Lorenz besser.</p><p>Zieht sich der Ring um den Ball zusammen, schlag zu. Mit der Richtung zielst du in die Ecke.</p><div class="nw-kn"><button class="knopf rot" data-n="tennis">Gleich spielen</button></div></section>
<section class="nw-breit"><h4 class="druck">Große Mission: Der goldene Schwan</h4><p>Jemand hat den goldenen Schwan vom Markt geklaut. Mit Max hinterher: Motorrad, Güterzug, Hubschrauber, Fallschirm, Jetski und A.M.G., gut zehn Minuten, 1500 €. Max wartet am Markt.</p><p>Zu zweit oder zu dritt: Einer startet, die anderen im Raum bekommen eine Einladung. Umgehauene Gegner fallen bei allen um, und an zwei Stellen wartet ihr aufeinander.</p><div class="nw-kn"><button class="knopf rot" data-n="schwan">Mission starten</button></div></section>
<section class="nw-breit"><h4 class="druck">Wettrennen gegen Freunde</h4><p>Bis zu drei Leute, jeder an seinem Gerät: „Zusammen spielen“ öffnen, Link schicken, Strecke antippen. Du stehst sofort am Start, wer annimmt, kommt dazu. Platz eins bringt 100 €.</p><p>Im Schwalbenrennen flattert allen eine DDR-Fahne am Rücken. Zur Wahl: ${RENNEN.map((n) => STRECKEN[n].name).join(', ')}. Am kürzesten ist Käthes Runde im Trabi, Gold gibt es unter 1:12. Die Startplätze stehen auf der Karte, eine Fahne im Kreis. Allein fährst du gegen die Uhr, die Bestenliste merkt sich alle Zeiten, und in der Pause steht die Uhr. Beim „Düsenring“ fliegt ihr mit F-17 durch 14 Ringe.</p><p>Eure Siege zählen den ganzen Abend mit: „Anna 2 : 1 Ben“. Wer aussteigt, hat verloren. Kommt einer nicht, siehst du warum und fährst einfach ohne ihn los. Neustart für alle: drei Sekunden halten.</p><div class="nw-kn"><button class="knopf rot" data-n="freunde">Freunde einladen</button><button class="knopf" data-n="rennen">Strecken ansehen</button></div></section>
<section><h4 class="druck">Rampe bauen</h4><p>Hinstellen, Anlauf nehmen, drüberfliegen. ${NAMEN.length} Größen, bis zu ${MAX} Stück, kostet nichts.</p><ul>${[K.auf, K.groesse, K.dreh, K.bau, K.fertig].map(zeile).join('')}</ul>${I.finger ? '<p>Die Knöpfe zum Drehen und Bauen erscheinen dann im Bild.</p>' : ''}<button class="knopf rot" data-n="bau">Gleich bauen</button></section>
<section><h4 class="druck">Waffen kaufen</h4><p>Bei Rudi, „${LADEN}“, im Hafen Kleinwittenberg. Auf der Karte die rote Pistole. Hingehen und ${K.rede} drücken. Munition gibt’s auch dort.</p><dl>${A.map((a) => `<dt>${a.sorte}</dt><dd>${a.preis} €</dd>`).join('')}</dl><ul>${[K.zieh, K.schuss, K.wechsel].map(zeile).join('')}</ul><div class="nw-kn"><button class="knopf rot" data-n="laden">Sofort hin</button><button class="knopf" data-n="weg">Weg zeigen</button></div></section>
<section><h4 class="druck">Geld machen</h4><p><b>Ehrlich:</b> Schichten im Handy unter „Arbeit“, dazu Medaillen und Fundsachen.</p><p><b>Krumm:</b> Im Handy unter „Krumme Dinger“, sobald du einmal bei Rudi warst. Geklaute Autos an Manni verkaufen, Buden um Schutzgeld bitten, peinliche Fotos machen.</p><p><b>Frech:</b> Aus der Nähe auf Erwachsene zielen, dann rücken sie die Brieftasche raus. Bolle hört mit.</p><button class="knopf" data-n="geld">Krumme Dinger öffnen</button></section>
<section><h4 class="druck">Leute umfahren</h4><p>Geht mit jedem Fahrzeug. Je schneller, desto weiter fliegen sie. Danach kommt die Polizei, und je mehr du triffst, desto mehr Sterne.</p><p>Kinder sind immer sicher. Auf dem Weihnachtsmarkt weichen alle deinem Auto aus.</p><p>Zu viel Blut? Einstellungen, „Blut“ aus.</p></section>
<section><h4 class="druck">Besser zielen</h4><p>${I.finger ? 'Zieh den Stick zweimal kurz nach unten' : `Tippe zweimal kurz auf ${ctx.ui.taste(ctx.t(I.label('back')))}`}, und du drehst dich um. Beim Laufen mit Waffe geht der Blick von selbst mit.</p><p>Will dir jemand was, zeigt ein roter Pfeil hin. Zielen schwenkt gleich zu ihm, auch nach hinten.</p></section>
<section><h4 class="druck">Autos gehen kaputt</h4><p>Zehnmal richtig hart gegen die Wand, dann brennt die Kiste. Sechs Sekunden später fliegt sie in die Luft, also raus da.</p><p>Dein eigenes Auto kommt danach heil aus der Werkstatt. In Rennen und Missionen hält alles.</p></section>
<section><h4 class="druck">Bequemer</h4>${I.finger ? '<p><b>Finger:</b> Radio und Licht sitzen oben rechts, sobald du fährst. Radio halten heißt Ruhe. In den Einstellungen unter „Finger“ machst du die Knöpfe größer oder tauschst die Seiten.</p>' : ''}${I.klein ? '<p><b>Karte:</b> Select + ← → springt zum nächsten Ort, Select + ↑ ↓ blendet Zeichen aus.</p><p><b>Fernrohr:</b> B zoomt.</p>' : ''}<p><b>Strom sparen:</b> Einstellungen, „Bild“: 30 Bilder pro Sekunde. Der Akku dankt, die Schwalbe fährt genauso schnell.</p></section>`;
}

export function neu(ctx) {
  const { ui, save } = ctx, N = { offen: false }; let warte = 0;
  const frei = () => ctx.playing && !ctx.paused && !ctx.nurRaum && !ctx.coup && !ctx.rennen?.lauf && !ctx.minigames?.active && !ctx.story?.active && !ctx.missionen?.aktiv && !ctx.missionen?.lauf && !ctx.jobs?.active && !ctx.max?.m && !ctx.fluege?.f;
  const gelesen = () => save.set('neu.stand', STAND);
  /** Knöpfe im Blatt. zu() schließt, was gerade offen ist */
  const tun = (was, zu) => {
    zu(); setTimeout(() => {
      if (was === 'rennen') { ui.phone.open('rennen'); return; } if (was === 'freunde') { ctx.menu.pause(); setTimeout(() => ctx.menu.show('zusammen'), 120); return; } if (was === 'geld') { ui.phone.open('ganoven'); return; } if (!frei()) { ui.toast({ de: 'Erst das andere zu Ende bringen.' }, { icon: 'info' }); return; }
      if (was === 'tennis') ctx.minigames?.start?.('tennis'); else if (was === 'schwan') ctx.missionen?.start?.('m2'); else if (was === 'bau') ctx.schanzen?.an(); else if (was === 'laden') ctx.map?.sofort?.({ ...VOR, platz: VOR, zuFuss: true, name: LADEN }); else if (was === 'weg') ctx.map?.setRoute?.(HOF.x, HOF.z, { label: { de: LADEN }, eigen: true });
    }, 200);
  };
  /** füllt el, hält die Knopfnamen aktuell, wenn das Gerät wechselt; gibt das Aufräumen zurück */
  const fuelle = (el, zu, kurz) => {
    let s = null; const mal = () => { const n = stand(ctx); if (n === s) return; s = n; const war = el.contains(document.activeElement) ? document.activeElement.dataset.n : null, oben = el.scrollTop; el.innerHTML = html(ctx); if (kurz) for (const a of [...el.children]) if (!KURZ.some((k) => a.querySelector(`[data-n="${k}"]`))) a.remove(); else for (const p of a.querySelectorAll('p ~ p')) p.remove(); el.scrollTop = oben; if (war) el.querySelector(`[data-n="${war}"]`)?.focus({ preventScroll: true }); }; mal();
    const klick = (e) => { const b = e.target.closest('[data-n]'); if (b) tun(b.dataset.n, zu); }, u = setInterval(mal, 300); el.addEventListener('click', klick); return () => { clearInterval(u); el.removeEventListener('click', klick); };
  };
  N.zeig = (selbst) => {
    if (N.offen) return; const kurz = !!selbst && !!save.get('neuling') && save.get('neu.stand') == null; N.offen = true; gelesen(); const d = document.createElement('div'); d.className = 'nw papier'; d.innerHTML = '<header><h3 class="druck">Neu in der Stadt</h3><button class="knopf klein" data-zu>Los geht’s</button></header><div class="nw-inhalt"></div><p class="nw-fuss">' + (kurz ? 'Mehr davon steht in der Pause und im Handy unter „Neu“.' : 'Steht auch in der Pause und im Handy.') + '</p>';
    const ende = () => { if (!N.offen) return; N.offen = false; weg(); zu(); }, weg = fuelle(d.querySelector('.nw-inhalt'), ende, kurz), zu = ui.panel(d, { modal: true, eigen: true, onEsc: ende, fokus: d.querySelector(selbst ? '[data-zu]' : '[data-n]') }); d.querySelector('[data-zu]').onclick = ende;
  };
  ui.phone.register({ id: 'neu', title: 'Neu', icon: 'info', order: 0, badge: () => save.get('neu.stand') >= STAND ? null : '!', render(el, { phone }) { gelesen(); el.classList.add('nw-app'); return fuelle(el, () => phone.close()); } });
  const Q = new URLSearchParams(location.search), aus = (Q.has('test') || Q.has('auto')) && !Q.has('neu');
  if (['stand', 'story', 'schnellkurs', 'erstefahrt', 'neu.stand', 'neuling'].every((k) => save.get(k) == null)) save.set('neuling', 1);
  /** von selbst nur, wenn wirklich nichts anderes läuft: keine erste Fahrt, kein Schnellkurs, kein Fenster, Tempo null */
  N.frame = (real) => {
    if (aus || N.offen || save.get('neu.stand') >= STAND) return; const P = ctx.player, v = P?.vehicle, M = ctx.menu;
    if (!frei() || M?.open || M?.busy || M?.kursLaeuft || M?.erste || M?._offen() || !save.get('schnellkurs') || P.locked || ui.isOpen?.() || ui.imFilm?.() || ctx.map?.isOpen || v && Math.hypot(v.vel.x, v.vel.z) > 1.5) { warte = 0; return; } if ((warte += real) > 2.5) N.zeig(true);
  };
  return ctx.neu = N;
}
