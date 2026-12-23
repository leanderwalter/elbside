// Zubehör der Schwalbe (verdienen oder kaufen) und die Telefon-App „Schwalbe“: Farbe, Anbauten, Kilometer, Bestwerte, Mitfahrer, Plätze, Rufen.
//
// new Zubehoer(sys): liste() -> [{id, name, text, preis, tat, hat, an}], kaufe(id) -> bool, setze(id, an), pruefe() (Taten erfüllt?)
// app(sys) -> Eintrag für ctx.ui.phone.register       bild(sys.st, farbe) -> SVG der Schwalbe von der Seite
import { LEUTE } from './schwalbe-leute.js';
import { ORTE, VOGEL } from './schwalbe-orte.js';
import { ART, wert } from './schwalbe-fahrtwind.js';

export const ZUBEHOER = [
  { id: 'korb', name: 'Weidenkorb', preis: 20, tat: '3 Leute mitgenommen', geschafft: (s) => (s.fahrten ?? 0) >= 3, text: 'Für Brötchen, Bier und kleinere Schwäne.' },
  { id: 'fahne', name: 'Wimpel', preis: 15, tat: '6 Plätze gefunden', geschafft: (s) => Object.keys(s.orte).length >= 6, text: 'Flattert. Mehr kann er nicht, mehr soll er nicht.' },
  { id: 'fuchsschwanz', name: 'Fuchsschwanz', preis: 25, tat: 'Kette mit 2.000 Punkten', geschafft: (s) => (s.rek.kette ?? 0) >= 2000, text: 'Kunstfell. Der Fuchs hat unterschrieben.' },
  { id: 'windschild', name: 'Windschild', preis: 35, tat: '25 Kilometer gefahren', geschafft: (s) => s.km >= 25, text: 'Hält Fliegen ab. Die Fliegen sind dafür.' },
];
export class Zubehoer {
  constructor(sys) { this.sys = sys; this.ctx = sys.ctx; }
  liste() { const s = this.sys.st; return ZUBEHOER.map((z) => ({ ...z, hat: !!s.frei[z.id], an: !!s.an[z.id] })); }
  setze(id, an) { const s = this.sys.st; if (!s.frei[id]) return false; s.an[id] = !!an; this.sys.mine?.setZubehoer?.(id, !!an); this.sys.merken(); return true; }
  kaufe(id) { const z = ZUBEHOER.find((q) => q.id === id), { save } = this.ctx; if (!z || this.sys.st.frei[id] || (save.money ?? 0) < z.preis) return false; save.addMoney(-z.preis, 'zubehoer'); this.sys.st.frei[id] = 1; this.setze(id, true); return true; }
  pruefe() { const s = this.sys.st; for (const z of ZUBEHOER) if (!s.frei[z.id] && z.geschafft(s)) { s.frei[z.id] = 1; this.setze(z.id, true); this.ctx.ui.toast({ de: `Verdient: ${z.name}. Ist schon dran.` }, { icon: 'moped', ms: 5200 }); this.ctx.audio?.play?.('success', { vol: .45 }); this.ctx.bus.emit('schwalbe:zubehoer', { id: z.id }); return; } }
}

// ---------------------------------------------------------------- Zeichnung
/** Schwalbe von der Seite, Fahrtrichtung rechts. an = {korb, windschild, fuchsschwanz, fahne} */
export function bild({ lack, sitz }, an = {}) {
  const rad = (x) => `<circle cx="${x}" cy="114" r="21.500" fill="none" stroke="#1d1c1b" stroke-width="7.500"/><circle cx="${x}" cy="114" r="16.200" fill="none" stroke="#c8ccd0" stroke-width="2.400"/>${[0, 1, 2, 3, 4, 5].map((i) => { const a = i * Math.PI / 6, c = Math.cos(a) * 16, s = Math.sin(a) * 16; return `<path d="M${(x - c).toFixed(1)} ${(114 - s).toFixed(1)}L${(x + c).toFixed(1)} ${(114 + s).toFixed(1)}" stroke="#aeb3b7" stroke-width=".8"/>`; }).join('')}<circle cx="${x}" cy="114" r="6" fill="#b9bec2" stroke="#6d7276"/>`;
  return `<svg class="sws-bild" viewBox="0 -8 250 150" aria-hidden="true"><ellipse cx="124" cy="137" rx="98" ry="4" fill="#14110f" opacity=".2"/>
${an.fahne ? '<path d="M36 74L20 6" stroke="#8b9094" stroke-width="1.600"/><path d="M20 6C10 3 4 11-6 8L-3 21C6 24 13 16 23 19Z" fill="#b5392b"/>' : ''}${an.fuchsschwanz ? '<path d="M37 84C22 82 10 90 5 104C2 113 6 120 9 113C20 108 32 100 39 90Z" fill="#b8642c"/><path d="M5 104C2 113 6 120 9 113C11 110 10 106 5 104Z" fill="#f3ead6"/>' : ''}
${rad(65)}${rad(186)}<path d="M172 60L186 114" stroke="#9da2a6" stroke-width="6" stroke-linecap="round"/><path d="M30 127H92" stroke="#cdd1d4" stroke-width="7" stroke-linecap="round"/><path d="M92 127C104 127 106 118 112 114" stroke="#cdd1d4" stroke-width="4" fill="none"/>
<path d="M153 110C151 84 168 72 190 75C210 78 219 95 217 112C208 97 198 91 185 91C171 91 160 97 153 110Z" fill="var(--l)"/>
<path d="M33 100C33 76 52 67 82 66L122 67C128 82 124 104 112 118L93 119C92 99 80 88 65 88C49 88 39 95 33 108Z" fill="var(--l)"/><path d="M92 86H114M92 92H113M92 98H111" stroke="#14110f" stroke-opacity=".28" stroke-width="2"/>
<path d="M150 34C147 54 143 74 135 92C128 107 117 113 100 113V122H122C139 121 149 111 155 95C161 78 166 58 172 38Z" fill="var(--l)"/><path d="M150 34C147 54 143 74 135 92C130 103 122 109 112 111.500" stroke="#fff" stroke-opacity=".4" stroke-width="1.800" fill="none"/>
<path d="M42 62C58 53 98 53 124 58C131 60 129 67 122 68L48 69C39 69 37 65 42 62Z" fill="var(--s)"/><path d="M43 66.500H125" stroke="#f3ead6" stroke-opacity=".55" stroke-width="1.200"/>
<path d="M20 63H44M24 63L38 78" stroke="#c3c8cb" stroke-width="2.600" stroke-linecap="round"/><rect x="28" y="82" width="7" height="12" rx="3" fill="#b5392b"/>
${an.korb ? '<path d="M12 40H42L38 61H16Z" fill="#b98a4e"/><path d="M12 46H41M13 52H40M20 40L22 61M27 40V61M34 40L32 61" stroke="#7d5a2e" stroke-width="1.400"/>' : ''}
<path d="M150 22L140 4" stroke="#9da2a6" stroke-width="1.800"/><circle cx="138" cy="1" r="6" fill="#c8ccd0" stroke="#6d7276"/><path d="M155 24L139 21" stroke="#1d1c1b" stroke-width="6" stroke-linecap="round"/>
<path d="M148 20C158 14 176 18 182 27C184 36 174 44 162 43C150 42 143 28 148 20Z" fill="var(--l)"/><ellipse cx="180" cy="31" rx="5.500" ry="9" fill="#fff4cf" stroke="#c3c8cb" stroke-width="2.200"/>
${an.windschild ? '<path d="M160 18C154 4 150-3 143-7C156-8 170 2 175 21Z" fill="#cfe4ea" fill-opacity=".6" stroke="#8fa6ad" stroke-width="1.400"/>' : ''}
<g transform="translate(150 66) rotate(-14) scale(.13)"><path d="${VOGEL}" fill="#f3ead6"/></g></svg>`.replaceAll('var(--l)', lack).replaceAll('var(--s)', sitz);
}

const CSS = `
.sws-app .sws-kopf { position: relative; padding: .4em .8em .3em; margin-bottom: .7em; background: linear-gradient(#f6e2b4, #f0cf8f 62%, #cdb98d 62%, #c4ae80); box-shadow: inset 0 0 0 .08em rgb(20 17 15 / .35); } .sws-app .sws-bild { display: block; width: 100%; height: 9.4em; }
.sws-app .km { display: flex; justify-content: flex-end; gap: .09em; margin: -.2em 0 .28em; font: 800 1.02em/1 var(--schrift-plakat); font-variant-numeric: tabular-nums; } .sws-app .km i { font-style: normal; background: #14110f; color: #f3ead6; padding: .26em .22em .2em; border-radius: .08em; } .sws-app .km i:nth-last-child(2) { background: #f3ead6; color: #14110f; } .sws-app .km small { align-self: end; margin-left: .25em; font-weight: 700; }
.sws-app .farben { display: grid; grid-template-columns: repeat(4, 1fr); gap: .42em; } .sws-app .farben button { appearance: none; border: 0; cursor: pointer; padding: 0 0 .32em; background: rgb(255 252 243 / .7); color: var(--tinte); font: 700 .74em/1.1 var(--schrift-plakat); box-shadow: inset 0 0 0 .1em rgb(20 17 15 / .2); } .sws-app .farben i { display: block; height: 2.5em; margin-bottom: .36em; background: linear-gradient(105deg, transparent 38%, rgb(255 255 255 / .28) 46%, transparent 56%), linear-gradient(var(--f) 74%, var(--g) 74%); } .sws-app .farben button.an { box-shadow: inset 0 0 0 .2em var(--siegel); }
.sws-app .teil { display: grid; grid-template-columns: 1fr auto; gap: .2em .7em; align-items: center; padding: .5em .2em; border-bottom: .06em solid rgb(20 17 15 / .25); } .sws-app .teil b { font: 800 1.08em/1.1 var(--schrift-plakat); } .sws-app .teil small { display: block; font-size: .84em; line-height: 1.28; color: var(--tinte-2); margin-top: .12em; } .sws-app .teil .knopf { white-space: nowrap; }
.sws-app .werte { display: grid; grid-template-columns: 1fr 1fr; gap: .42em; } .sws-app .werte div { padding: .45em .6em .38em; background: rgb(255 252 243 / .75); box-shadow: inset 0 0 0 .08em rgb(20 17 15 / .22); } .sws-app .werte b { display: block; font: 800 1.5em/1 var(--schrift-plakat); font-variant-numeric: tabular-nums; } .sws-app .werte small { font-size: .8em; color: var(--tinte-2); }
.sws-app .plaetze button { appearance: none; border: 0; width: 100%; display: flex; justify-content: space-between; gap: .6em; padding: .46em .2em; background: none; color: inherit; cursor: pointer; font: 700 1em/1.15 var(--schrift-plakat); text-align: left; border-bottom: .06em solid rgb(20 17 15 / .2); } .sws-app .plaetze button:hover { background: rgb(20 17 15 / .06); } .sws-app .plaetze i { font-style: normal; font-weight: 600; font-variant-numeric: tabular-nums; color: var(--tinte-2); white-space: nowrap; } .sws-app .plaetze .da b::before { content: '✓ '; color: var(--siegel); }
.sws-app p.klein { margin: .1em 0 .6em; font: italic 500 .96em/1.36 var(--schrift-buch); color: var(--tinte-2); } .sws-app .teil + p.klein { margin-top: .6em; } .sws-app .knopf.breit { width: 100%; margin-bottom: .2em; }`;

export function app(sys) {
  return { id: 'schwalbe', title: 'Schwalbe', icon: 'moped', order: 4, badge: () => sys.zubehoer?.liste().some((z) => !z.hat && z.geschafft(sys.st)) ? '!' : '', render(el, { ui, phone, ctx }) {
    if (!sys.css) { sys.css = document.createElement('style'); sys.css.textContent = CSS; document.head.append(sys.css); } el.classList.add('sws-app'); const zahl = (n) => new Intl.NumberFormat('de-DE').format(Math.round(n)), m = (n) => n < 950 ? `${Math.round(n / 10) * 10} m` : `${(n / 1000).toFixed(1).replace('.', ',')} km`;
    const mal = () => {
      const s = sys.st; if (!sys.besitzt) { el.innerHTML = `<div class="sws-kopf">${bild({ lack: '#8f8a80', sitz: '#6d6961' })}</div><div class="leer">Noch hast du keine. Am Bahnhof steht eine unter einer Plane, im Halteverbot, und wartet auf dich.</div>`; return; }
      const f = sys.farbe, km = Math.floor(s.km * 10).toString().padStart(6, '0').slice(-6), r = s.rek, leute = LEUTE.filter((l) => s.mit[l.id]).length, faehrt = ctx.player?.vehicle === sys.mine && !!sys.mine, pos = ctx.player?.pos, d = sys.mine && pos ? Math.hypot(sys.mine.pos.x - pos.x, sys.mine.pos.z - pos.z) : 0;
      const W = [['Beste Kette', r.kette ? zahl(r.kette) : '–', 'Punkte Fahrtwind'], ['Tempo', r.tempo ? `${r.tempo} km/h` : '–', 'laut Tacho'], [ART.sprung.de, wert('sprung', r.sprung, 's') || '–', 'in der Luft'], [ART.hinterrad.de, wert('hinterrad', r.hinterrad, 'm') || '–', 'auf einem Rad'], [ART.schraeglage.de, wert('schraeglage', r.schraeglage, 's') || '–', 'am Stück'], [ART.knapp.de, wert('knapp', r.knapp, 'm') || '–', 'war noch Platz']];
      el.innerHTML = `<div class="sws-kopf">${bild(f, s.an)}<div class="km" title="Kilometerstand">${[...km].map((c) => `<i>${c}</i>`).join('')}<small>km</small></div></div>
<button class="knopf rot breit" data-ruf ${faehrt ? 'disabled' : ''}>${faehrt ? 'Du sitzt gerade drauf' : 'Ruf sie her'}</button><p class="klein">${faehrt ? 'Näher kommt sie nicht. Handy weg, dann geht es weiter.' : sys.mine && d > 12 ? `Steht ${m(d)} entfernt und wartet. Taste ${ctx.t(ctx.input.label('schwalbe'))} geht auch.` : `Taste ${ctx.t(ctx.input.label('schwalbe'))} geht auch. Sie kommt überallhin, wo Boden ist.`}</p>
<h4>Farbe</h4><div class="farben">${sys.farben.map((q) => `<button data-farbe="${q.id}" class="${q.id === f.id ? 'an' : ''}" style="--f:${q.lack};--g:${q.sitz}"><i></i>${ctx.t(q.name)}</button>`).join('')}</div>
<h4>Anbauten</h4>${sys.zubehoer.liste().map((z) => `<div class="teil"><span><b>${z.name}</b><small>${z.text}${z.hat ? '' : ` Gibt es für: ${z.tat}. Oder für Geld.`}</small></span>${z.hat ? `<span class="schalter"><button data-an="${z.id}" data-w="1" class="${z.an ? 'an' : ''}">Dran</button><button data-an="${z.id}" data-w="0" class="${z.an ? '' : 'an'}">Ab</button></span>` : `<button class="knopf klein" data-kauf="${z.id}" ${(ctx.save.money ?? 0) < z.preis ? 'disabled' : ''}>${z.preis} €</button>`}</div>`).join('')}<p class="klein">${s.tuning ? `Motor: ${[80, 88, 97, 110][s.tuning]} km/h. Uwe war dran.` : 'Motor: Serie. Mehr gibt es bei Uwe an der Tankstelle.'}</p>
<h4>Bestwerte</h4><div class="werte">${W.map(([a, b, c]) => `<div><small>${a}</small><b>${b}</b><small>${c}</small></div>`).join('')}</div>
<h4>Mitfahrer: ${leute} von ${LEUTE.length}</h4><p class="klein">${leute ? `${s.fahrten === 1 ? 'Eine Fahrt' : `${s.fahrten ?? leute} Fahrten`}, keine Beschwerden.${s.martin ? ` Martin, der Schwan, fuhr ${s.martin === 1 ? 'einmal' : `${s.martin}-mal`} mit. Gefragt hat er nie.` : ''}` : 'Am Straßenrand winkt manchmal jemand. Anhalten, aufsteigen lassen, zuhören.'}</p>
<h4>Plätze: ${sys.orte.zahl} von ${ORTE.length}</h4><div class="plaetze">${sys.orte.liste().sort((a, b) => a.da - b.da || a.d - b.d).map((o) => `<button data-ort="${o.id}" class="${o.da ? 'da' : ''}"><b>${o.name}</b><i>${o.weite ? `${String(o.weite).replace('.', ',')} m weit · ` : ''}${m(o.d)}</i></button>`).join('')}</div>`;
    };
    const klick = (e) => {
      const b = e.target.closest('button'); if (!b) return; const D = b.dataset, oben = el.scrollTop, eltern = el.parentElement?.scrollTop;
      if ('ruf' in D) { phone.close(); setTimeout(() => sys.call(), 120); return; } if (D.ort) { const o = sys.orte.hin(D.ort); ui.toast({ de: `Weg eingezeichnet: ${o.name}.` }, { icon: 'weg' }); phone.close(); return; }
      if (D.farbe) { sys.setColor(D.farbe); ui.sound?.('spray', .4); } else if (D.kauf) { if (sys.zubehoer.kaufe(D.kauf)) ui.sound?.('coin', .6); } else if (D.an) { sys.zubehoer.setze(D.an, D.w === '1'); ui.sound?.('metal', .35); } else return; mal(); el.scrollTop = oben; if (el.parentElement) el.parentElement.scrollTop = eltern;
    };
    el.addEventListener('click', klick); mal(); (el.querySelector('[data-ruf]:not(:disabled)') ?? el.querySelector('.farben .an'))?.focus({ preventScroll: true }); return () => el.removeEventListener('click', klick);
  } };
}
