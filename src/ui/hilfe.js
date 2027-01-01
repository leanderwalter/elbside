// „So geht’s“: erklärt Gas, Bremse, Lenken und den Rest für Laptop, Handy und Gamepad. Erster Reiter in den Einstellungen (menu.js).
// Dazu das Zahnrad dorthin: am Laptop immer unten links in der Ecke, am Handy oben rechts (touch.js). Bei gefangener Maus kommt man mit Esc hin, das steht daneben.
import { edition } from '../core/edition.js';
import { seiten } from './anleitung.js';
import { beschriftet, padKappe } from './pad-karte.js';

const RAD = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M10.300 2H13.700L14.300 4.700L16.200 5.500L18.500 4L20.900 6.400L19.400 8.700L20.200 10.600L23 11.200V14.600L20.200 15.200L19.400 17.100L20.900 19.400L18.500 21.800L16.200 20.300L14.300 21.100L13.700 23.800H10.300L9.700 21.100L7.800 20.300L5.500 21.800L3.100 19.400L4.600 17.100L3.800 15.200L1 14.600V11.200L3.800 10.600L4.600 8.700L3.100 6.400L5.500 4L7.800 5.500L9.700 4.700ZM12 9A3.900 3.900 0 1 0 12.100 9Z"/></svg>';
export const ZAHNRAD = RAD;
const HANDY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M7 2H17Q18.5 2 18.5 3.5V20.5Q18.5 22 17 22H7Q5.5 22 5.5 20.5V3.5Q5.5 2 7 2ZM7.5 4.5V18H16.5V4.5ZM12 19A1 1 0 1 0 12.1 19Z"/></svg>', PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4H10V20H6ZM14 4H18V20H14Z"/></svg>';
export const RADIO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M6 7L17 2L18 4L11 7H20Q22 7 22 9V19Q22 21 20 21H4Q2 21 2 19V9Q2 7 4 7ZM8 10A4 4 0 1 0 8.1 10ZM14 10V12H20V10ZM17 14A2 2 0 1 0 17.1 14Z"/></svg>', LICHT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 5Q22 5 22 12Q22 19 13 19Q10 12 13 5ZM2 6L10 7.500V9.500L2 8ZM1 11H9.500V13H1ZM2 16L10 14.500V16.500L2 18Z"/></svg>';
const rund = (s, rot) => `<i class="hi-k ${rot ? 'rot' : ''}">${s}</i>`, stick = (quer) => `<i class="hi-s ${quer ? '' : 'hoch'}">${quer ? '<b>◂</b><u></u><b>▸</b>' : '<b>▴</b><u></u><b>▾</b>'}</i>`, ecke = (s) => `<i class="hi-e">${s}</i>`, gelb = (s) => `<i class="hi-g">${s}</i>`;
/** [Überschrift, [Was, Farbe, Laptop [Aktionen, Text], Handy [Bild, Text], Gamepad [Knöpfe oder Aktionen, Text]]] */
const T = (ctx, a) => ctx.t(ctx.input.name?.(ctx.input.bind[a]?.k?.[0]) ?? a);
const EXTRAS = [ // [Was, Farbe, Laptop, Handy, Gamepad, kleiner Controller]: was es neu gibt; ausführlich im Blatt „Neu in der Stadt“ (neu.js)
  ['Waffen kaufen', 'd', 'map', 'Karte', 'Bei „Rohr & Riegel“ im Hafen Kleinwittenberg, ab 20 €. Das Grobe liegt im Hinterzimmer. Auf der Karte wählen, „Sofort hin“.'],
  ['Wettrennen', 'd', 'phone', 'Handy', 'App „Rennen“: Strecke wählen, schon stehst du am Start. Freunde lädst du über Pause, „Zusammen spielen“ ein.'],
  ['Geld machen', 'd', 'phone', 'Handy', '„Arbeit“ für Schichten, „Krumme Dinger“ für Autos, Schutzgeld und peinliche Fotos.'],
  ['Leute umfahren', 'b', 'fwd', 'Gas', 'Draufhalten. Danach kommt die Polizei. Blut lässt sich in den Einstellungen abschalten.'],
];
const blaetter = (ctx) => [
  ['Fahren', [
    ['Aufsteigen', 'c', [['use'], 'Neben die Schwalbe stellen und drücken.'], [gelb('Aufsteigen'), 'Erscheint, sobald du neben ihr stehst.'], [['use'], 'Neben die Schwalbe stellen und drücken.']],
    ['Absteigen', 'c', [['use'], 'Dieselbe Taste. Gebremst wird von allein.'], [rund('Ab&shy;steigen'), 'Im Auto „Aussteigen“. Gebremst wird von allein.'], [['use'], 'Derselbe Knopf. Gebremst wird von allein.']],
    ['Auto klauen', 'c', [['use'], 'Zu irgendeinem Auto gehen und drücken. Auch fahrende halten an.'], [gelb('Auto klauen'), 'Erscheint neben jedem Auto. Auch fahrende halten an.'], [['use'], 'Zu irgendeinem Auto gehen und drücken. Auch fahrende halten an.']],
    ['Schwalbe rufen', 'c', [['schwalbe'], 'Zu Fuß pfeifen. Sie kommt, egal wo du bist.'], [rund('Pfeifen'), 'Zu Fuß antippen. Sie kommt, egal wo du bist.'], [['schwalbe'], 'Zu Fuß pfeifen. Sie kommt, egal wo du bist.']],
    ['Gas geben', 'a', [['fwd'], 'Gedrückt halten. Loslassen, dann rollt sie aus.'], [rund('Gas', 1), 'Unten rechts. Gedrückt halten.'], ['RT', 'Durchziehen.']],
    ['Bremsen', 'a', [['back'], 'Gedrückt halten. Im Stand geht es rückwärts.'], [rund('Bremse'), 'Neben dem Gas. Im Stand geht es rückwärts.'], ['LT', 'Durchziehen. Im Stand geht es rückwärts.']],
    ['Lenken', 'a', [['left', 'right'], 'Links und rechts. Kurz tippen reicht oft.'], [stick(1), 'Unten links den Kreis zur Seite ziehen.'], ['Stick links', 'Zur Seite drücken.']],
    ['Driften', 'b', [['handbrake'], 'Halten und lenken. Gegenlenken macht den Bogen weiter. Beim Loslassen gibt es Schub.'], [rund('Drift'), 'Halten und lenken. Beim Loslassen gibt es Schub.'], [['handbrake'], 'Halten und lenken. Gegenlenken macht den Bogen weiter. Beim Loslassen gibt es Schub.']],
  ]],
  ['Zu Fuß', [
    ['Laufen', 'a', [['fwd', 'left', 'back', 'right'], 'Vor, zurück und zur Seite.'], [stick(0), 'Unten links den Kreis ziehen. Ganz raus: rennen.'], ['Stick links', 'In die Richtung drücken.']],
    ['Schneller', 'b', [['sprint'], 'Beim Laufen dazu halten. Hilft auch auf der Schwalbe.'], [rund('Klein machen'), 'Auf der Schwalbe halten, dann bremst der Wind weniger.'], [['sprint'], 'Beim Laufen dazu. Hilft auch auf der Schwalbe.']],
    ['Springen', 'b', [['jump'], 'Auch zum Klettern.'], [rund('Hüpfen'), 'Auch zum Klettern.'], [['jump'], 'Auch zum Klettern.']],
    ['Reden, mitspielen', 'c', [['talk', 'use'], 'Unten im Bild steht, wann es geht.'], [gelb('Reden'), 'Unten in der Mitte erscheint, was gerade geht.'], [['talk', 'use'], 'Unten im Bild steht, wann es geht.']],
    ['Schanze bauen', 'b', [['schanze'], () => `${T(ctx, 'jump')} ändert die Größe, ${T(ctx, 'yawL')} und ${T(ctx, 'yawR')} drehen. Steht auch in der Pause.`], [ecke(PAUSE), 'Pause, dann „Schanze bauen“. Oder im Handy die App.'], [['schanze'], 'Zu Fuß. A Größe, LB und RB drehen, Y baut, B fertig. Im Fahrzeug über die Pause.']],
    ...ctx.waffe?.arsenal?.mehrere ? [['Andere Waffe', 'b', [['waffenwahl'], 'Tippen: nächste. Halten: Rad mit allen, Maus hin, loslassen. Mausrad und Ziffern gehen auch.'], [rund('Wech&shy;seln'), 'Tippen: nächste. Halten: Rad mit allen. Hinziehen oder antippen.'], [['waffenwahl'], 'Mit Waffe in der Hand. Tippen: nächste. Halten: Rad mit allen, rechter Stick sucht aus.']]] : [],
    ['Pistole', 'b', [['waffe'], () => `Zieht sie. Linke Maustaste schießt, rechte oder ${T(ctx, 'zielen')} zielt. Kurz tippen: bleibt an. Nach links oder rechts wischen: nächstes Ziel.`], [rund('Pis&shy;tole'), 'Zieht sie. „Zielen“ holt den Nächsten ins Kreuz, noch mal tippen: aus. „Schuss“ geht auch direkt.'], [['aim', 'fire'], 'Der erste zieht sie und zielt, der zweite schießt. Sie steckt von allein weg. Auf der Schwalbe: RB zieht, X schießt.']],
  ]],
  ['Immer', [
    ['Umsehen', 'd', ['Maus', 'Ins Bild klicken, dann bewegen. Esc lässt die Maus frei.'], ['<i class="hi-w"><b>◂</b><b>▸</b></i>', 'Rechts über das Bild wischen.'], ['Stick rechts', 'In die Richtung drücken.']],
    ['Karte', 'd', [['map'], 'Ort auswählen, dann „Sofort hin“. Schon bist du da.'], [ecke('Karte'), 'Oben links antippen. Ort wählen, „Sofort hin“.'], [['map'], 'Ort auswählen, dann „Sofort hin“. Schon bist du da.']],
    ['Handy im Spiel', 'd', [['phone'], () => `Hier starten Aufträge, auch „Reife Leistung“${edition.winter ? '. Und der Adventskalender' : ''}.`], [ecke(HANDY), 'Oben rechts. Dort starten Aufträge, auch „Reife Leistung“.'], [['phone'], 'Hier starten Aufträge, auch „Reife Leistung“.']],
    ['Radio, Licht', 'd', null, [ecke(RADIO) + ecke(LICHT), 'Oben rechts, sobald du fährst. Radio: tippen wechselt, halten schaltet aus.'], null], // nur am Handy, sonst steht es bei den Tasten
    ['Feierabend', 'd', null, [ecke(HANDY), 'Im Handy unter „Arbeit“.'], null],
    ['Pause, Hilfe', 'd', ['Esc', 'Oder das Zahnrad unten links anklicken.'], [ecke(PAUSE) + ecke(RAD), 'Oben rechts. Das Zahnrad führt immer hierher.'], ['Menu', 'Dort steht auch diese Hilfe.']],
  ]],
  ['Neu', EXTRAS.map(([w, f, a, h, s]) => [w, f, [[a], s], [h === 'Gas' ? rund(h, 1) : ecke(h === 'Handy' ? HANDY : h), s], [a === 'fwd' ? 'RT' : [a], s]])],
];
export const GERAETE = [['tast', 'Laptop'], ['touch', 'Handy'], ['pad', 'Gamepad']];

/** Kleiner Controller ohne Sticks: was neben der Zeichnung noch zu sagen ist. [Überschrift, [Was, Farbe, Kappen, Satz]] */
const KLEIN = (ctx) => [
  ['Fahren', [
    ['Aufsteigen', 'c', ['X'], 'Neben die Schwalbe stellen und drücken.'], ['Absteigen', 'c', ['X'], 'Derselbe Knopf. Gebremst wird von allein.'], ['Auto klauen', 'c', ['X'], 'Zu irgendeinem Auto gehen und drücken. Auch fahrende halten an.'], ['Schwalbe rufen', 'c', ['X'], 'Zu Fuß, wenn nichts zum Einsteigen in der Nähe ist. Sie kommt, egal wo du bist.'],
    ['Driften', 'b', ['R'], 'Halten und lenken, beim Loslassen gibt es Schub. In der Luft geht es hoch.'], ['Schneller', 'b', ['L'], 'Halten, dann machst du dich klein. In der Luft geht es runter.'], ['Rückwärts', 'a', ['B'], 'Erst bremst es, im Stand geht es rückwärts.'], ['Licht, Radio', 'd', ['Select + ↓', '←'], 'Select festhalten, dazu das Steuerkreuz.'],
  ]],
  ['Zu Fuß', [
    ['Reden, mitspielen', 'c', ['A'], 'Unten im Bild steht, wann es geht. Sonst springst du damit.'], ['Schneller', 'b', ['B halten'], 'Beim Laufen dazu.'], ['Schanze bauen', 'b', ['Start'], 'Dann „Schanze bauen“ und A. A Größe, L und R drehen, X baut, Y oder B fertig.'], ['Zuschlagen, werfen', 'b', ['Y'], edition.winter ? 'Treten. Liegt Schnee, fliegt ein Schneeball.' : 'Treten oder werfen, was du in der Hand hast.'],
    ...ctx.waffe ? [['Pistole', 'b', ['Y halten'], 'Ziehen und wegstecken. L zielt, dazu das Steuerkreuz, R schießt. Auf der Schwalbe schießt Y.'], ['Wegstecken', 'b', ['Select + Y'], 'Geht immer, auch im Sattel.'], ['Andere Waffe', 'b', ['Select + ←'], 'Nächste. Beides halten: Rad mit allen. ←→ sucht aus, Select loslassen nimmt sie.']] : [],
  ]],
  ['Immer', [
    ['Umsehen', 'd', ['L', 'R'], 'Zu Fuß. Beim Laufen schwenkt die Kamera von allein mit.'], ['Karte', 'd', ['Select'], 'Ziele, Spiele, Läden. L und R zoomen, Select + ←→ springt von Ort zu Ort, Select + ↑↓ blendet Zeichen aus.'], ['Handy im Spiel', 'd', ['Select halten'], `Hier starten Aufträge, auch „Reife Leistung“${edition.winter ? '. Und der Adventskalender' : ''}.`], ['Pause, Hilfe', 'd', ['Start'], 'Dort steht auch diese Hilfe.'],
    ['Auftrag', 'd', ['Select + ↑'], 'Select festhalten, dazu das Steuerkreuz nach oben.'], ['Andere Sicht', 'd', ['Select + →'], 'Kamera näher, weiter oder von oben.'], ['Im Menü', 'c', ['Steuerkreuz', 'A', 'B'], 'Wählen, bestätigen, zurück. L und R blättern die Reiter durch.'],
  ]],
  ['Neu', EXTRAS.map(([w, f, a, , s]) => [w, f, [{ map: 'Select', phone: 'Select halten', fwd: 'A' }[a]], s])],
];
/** Verbinden steht unten, ohne verbundenen Controller gleich unter der Zeichnung */
const VERBINDEN = `<h3>Ver&shy;binden</h3><div class="hi-an"><div><p><b>So verbindest du ihn mit dem Mac</b></p><ol><li>A und Start zusammen drücken. Die Lampe blinkt dreimal je Runde.</li><li>Select drei Sekunden halten, bis sie schnell blinkt.</li><li>Am Mac unter Systemeinstellungen, Bluetooth „Wireless Controller“ verbinden.</li><li>Zurück ins Spiel und einen Knopf drücken.</li></ol><p>Beim nächsten Mal reicht Start.</p></div><div><p><b>Android:</b> mit B und Start einschalten, Select drei Sekunden halten, dann „8BitDo Zero 2 gamepad“ verbinden.</p><p><b>iPhone:</b> nicht versprochen. 8BitDo nennt es für dieses Modell nicht.</p><p><b>USB:</b> Laden geht damit, spielen nicht.</p><div class="em-reihe"><button class="em-kn grau" data-f data-a="padneu">Belegung stimmt nicht? Neu einrichten</button><button class="em-kn grau" data-f data-a="padtausch">A und B tauschen</button></div></div></div>`;
const kleinBlatt = (ctx) => `<div class="hi-zwei"><figure data-f tabindex="0"><figcaption>Fahren</figcaption>${beschriftet('fahren')}</figure><figure data-f tabindex="0"><figcaption>Zu Fuß</figcaption>${beschriftet('fuss')}</figure></div><div class="hi hi-pad">${ctx.input.gamepad ? '' : VERBINDEN}${KLEIN(ctx).map(([n, l]) => `<h3>${n}</h3><ul data-f tabindex="0">${l.map(([was, f, K, s]) => `<li><span class="hi-b">${K.map((k) => padKappe(k, 'em-k-' + f)).join('')}</span><b>${was}</b><p>${s}</p></li>`).join('')}</ul>`).join('')}${ctx.input.gamepad ? VERBINDEN : ''}</div>`;

/** Inhalt des Reiters. ger: tast | touch | pad */
export function hilfe(ctx, ger, { kappe, PAD, klein = false }) {
  const I = ctx.input, art = GERAETE.findIndex(([k]) => k === ger), taste = (f, s) => `<kbd class="em-k-${f}">${s}</kbd>`;
  const bild = (w, f, faehrt) => ger === 'touch' || typeof w === 'string' ? (ger === 'touch' ? w : taste(f, w)) : w.map((a) => ger === 'pad' ? (I.knopf(a, faehrt) == null ? '' : taste(f, PAD[I.knopf(a, faehrt)] + (I.bind[a].lang ? ' halten' : ''))) : kappe(I.bind[a]?.k?.[0], f)).join('');
  return `<div class="hi-kopf"><p>Womit spielst du?</p><div class="em-wahl">${GERAETE.map(([k, n]) => `<button data-f data-a="geraet:${k}" class="${k === ger ? 'an' : ''}">${n}</button>`).join('')}</div>${ger === 'pad' ? `<div class="em-wahl hi-wahl2">${[['klein', 'Kleiner ohne Sticks (8BitDo Zero 2)'], ['gross', 'Mit Sticks']].map(([k, n]) => `<button data-f data-a="padart:${k}" class="${(k === 'klein') === klein ? 'an' : ''}">${n}</button>`).join('')}</div>` : ''}</div>${ger === 'pad' && klein ? kleinBlatt(ctx) : `<div class="hi hi-${ger}">${blaetter(ctx).map(([n, l], i) => `<h3>${n}</h3><ul class="${l.length === 5 ? 'fuenf' : ''}">${l.map((z) => { const w = z[2 + art], b = w && bild(w[0], z[1], !i); return b ? `<li><span class="hi-b ${ger === 'tast' && w[0].length === 4 && Array.isArray(w[0]) ? 'kreuz' : ''}">${b}</span><b>${z[0]}</b><p>${art === 1 ? seiten(w[1]) : typeof w[1] === 'function' ? w[1]() : w[1]}</p></li>` : ''; }).join('')}</ul>`).join('')}</div>`}`;
}

/** Zahnrad am Laptop. auf() öffnet die Hilfe */
export class Zahnrad {
  constructor(ctx, auf) {
    this.ctx = ctx; const e = this.e = document.createElement('button'); e.className = 'em-rad'; e.type = 'button'; e.tabIndex = -1; e.hidden = true; e.setAttribute('aria-label', 'Hilfe und Einstellungen'); e.innerHTML = `${RAD}<span>Hilfe und Einstellungen</span><kbd>Esc</kbd>`; document.body.append(e);
    e.addEventListener('pointerdown', (v) => v.preventDefault()); e.addEventListener('click', () => { e.blur(); auf(); });
  }
  frame() {
    if (this.n = (this.n ?? 0) + 1 & 7) return; const { ctx, e } = this, zu = !ctx.booted || !ctx.playing || !!ctx.menu?.open || !!ctx.touch?.on || !!ctx.map?.isOpen || !!document.querySelector('.mg-card,.els-modal'), film = !!ctx.ui?.imFilm?.();
    if (!zu) { const s = ctx.t(ctx.input.label('pause')); if (s !== this.s) e.lastChild.textContent = this.s = s; } if (zu !== e.hidden) e.hidden = zu; if (film !== this.film) e.classList.toggle('film', this.film = film);
  }
}
