// Handy-App „Schanzen“: bauen, abbauen, hinfinden, Bestweiten, Zeitlupe an und aus. new app(sys) -> Eintrag für ctx.ui.phone.register
import { GROESSEN, NAMEN, MAX, punkt } from './schanzen-mass.js';
const z = (v) => v.toFixed(1).replace('.', ',');
/** Rampe von der Seite */
const bild = (g) => { const G = GROESSEN[g], k = 3.1, h = G.H * k * 1.5, l = G.L * k, p = Array.from({ length: 9 }, (_, i) => `${(2 + l * i / 8).toFixed(1)} ${(22 - h * (i / 8) ** G.e).toFixed(1)}`); return `<svg viewBox="0 0 56 24" aria-hidden="true"><path d="M2 22L${p.join('L')}V22Z" fill="#b98f5c" stroke="#5f4529" stroke-width="1.2" stroke-linejoin="round"/><path d="M${(2 + l).toFixed(1)} ${(22 - h).toFixed(1)}v3.200" stroke="#b5392b" stroke-width="2.200"/></svg>`; };
export function app(sys) {
  return { id: 'schanzen', title: 'Schanzen', icon: 'hammer', order: 5, render(el, { ui, phone, ctx }) {
    el.classList.add('sz-app'); const m = (n) => n < 950 ? `${Math.round(n / 10) * 10} m` : `${(n / 1000).toFixed(1).replace('.', ',')} km`;
    const mal = () => {
      const P = ctx.player.pos, L = sys.liste, lupe = ctx.settings.schanzenLupe !== false, t = ctx.input.finger || ctx.input.klein ? '' : ` Taste ${ctx.t(ctx.input.label('schanze'))} geht auch.`;
      el.innerHTML = `<button class="knopf rot breit" data-bau ${L.length >= MAX ? 'disabled' : ''}>${L.length >= MAX ? 'Alle Bretter verbaut' : 'Schanze bauen'}</button><p class="klein">Kostet nichts, das Holz lag rum. Stell dich hin, dreh sie, bau sie.${t}</p>
<h4>Deine Schanzen: ${L.length} von ${MAX}</h4>${L.length ? L.map((o, i) => `<div class="sz-zeile">${bild(o.g)}<span><b>${GROESSEN[o.g].n}</b><small>${m(Math.hypot(o.x - P.x, o.z - P.z))} weg · ${o.b ? `Bestweite ${z(o.b)} m` : 'noch nicht gesprungen'}</small></span><button class="knopf klein" data-hin="${i}">Hin</button><button class="knopf klein" data-weg="${i}">Abbauen</button></div>`).join('') + (L.length > 1 ? '<button class="knopf breit" data-alle>Alle abbauen</button>' : '') : '<p class="klein">Noch keine. Die Stadt wirkt sehr flach.</p>'}
<h4>Bestweiten</h4>${NAMEN.map((g) => `<div class="sz-zeile">${bild(g)}<span><b>${GROESSEN[g].n}</b><small>${GROESSEN[g].w}</small></span><b class="ziffern">${sys.best[g] ? z(sys.best[g]) + ' m' : '–'}</b></div>`).join('')}
<h4>Zeitlupe</h4><div class="sz-zeile"><span><b>Bei großen Sprüngen</b><small>Kurz langsamer, damit du was davon hast. Mit Mitspielern immer aus.</small></span><span class="schalter"><button data-lupe="1" class="${lupe ? 'an' : ''}">An</button><button data-lupe="0" class="${lupe ? '' : 'an'}">Aus</button></span></div>`;
    };
    const klick = (e) => {
      const b = e.target.closest('button'); if (!b) return; const D = b.dataset, oben = el.scrollTop, eltern = el.parentElement?.scrollTop; if ('bau' in D) { phone.close(); setTimeout(() => sys.an(), 160); return; }
      if (D.hin) { const o = sys.liste[D.hin]; if (o) { const [x, y] = punkt(o, -6, 0); ctx.map?.setRoute?.(x, y, { label: 'Deine Schanze', eigen: true }); ui.toast({ de: 'Weg eingezeichnet.' }, { icon: 'weg' }); } phone.close(); return; }
      if (D.weg) sys.weg(sys.liste[D.weg]); else if ('alle' in D) sys.alleWeg(); else if (D.lupe) ctx.settings.set('schanzenLupe', D.lupe === '1'); else return; mal(); el.scrollTop = oben; if (el.parentElement) el.parentElement.scrollTop = eltern;
    }; mal(); el.addEventListener('click', klick); return () => el.removeEventListener('click', klick);
  } };
}
