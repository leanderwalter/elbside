// Ausfahrt: Anzeige während der Fahrt. Ein schmales Band oben: Schwalbe als Wegweiser, Uhr mit Abstand zur Bestzeit, Streckenband mit Abschnitten und Geist, Milch, Stil.
import { VOGEL } from './ausfahrt-tore.js';

const komma = (n, k = 1) => n.toFixed(k).replace('.', ',');
/** 134.27 -> 2:14,3 ; ganz = ohne Zehntel */
export const zeit = (t, ganz = false) => { if (t == null || !Number.isFinite(t)) return '–'; const z = ganz ? Math.round(t) * 10 : Math.round(t * 10), m = Math.floor(z / 600), s = (z - m * 600) / 10; return `${m}:${(ganz ? String(s) : komma(s)).padStart(ganz ? 2 : 4, '0')}`; };
export const abstand = (d) => (d < 0 ? '−' : '+') + komma(Math.abs(d));
export const vogel = (kl = '') => `<svg class="${kl}" viewBox="0 0 100 100" aria-hidden="true"><path d="${VOGEL}"/></svg>`;
export const flasche = (kl = '') => `<svg class="${kl}" viewBox="0 0 24 40" aria-hidden="true"><path d="M8 1h8v3.400h-.8v5.200c0 3.600 5.300 5.200 5.300 11.400V35.500c0 2-1.300 3.300-3.200 3.300H6.700c-1.900 0-3.200-1.300-3.200-3.300V21c0-6.200 5.300-7.800 5.300-11.400V4.400H8z"/></svg>`;

const CSS = `
.afh { position: absolute; left: 50%; top: 1.15em; transform: translateX(-50%); display: flex; align-items: stretch; height: 3.7em; animation: els-fall .35s cubic-bezier(.2, .9, .3, 1.1); white-space: nowrap; }
.afh.weg { opacity: 0; transition: opacity .3s; }
.afh > div { position: relative; display: flex; flex-direction: column; justify-content: center; padding: 0 .85em; }
.afh > div + div::before { content: ""; position: absolute; left: 0; top: 20%; bottom: 20%; width: .07em; background: rgb(243 234 214 / .28); }
.afh .kurs { width: 3.7em; padding: 0; align-items: center; } .afh .kurs svg { width: 2.35em; height: 2.35em; fill: var(--papier); transition: fill .25s; will-change: transform; } .afh.ab .kurs svg { fill: #ff9d7a; }
.afh .uhr b { display: block; font: 800 1.95em/1 var(--schrift-plakat); letter-spacing: .005em; min-width: 3.5em; text-align: left; } .afh .uhr i { font: 700 .92em/1 var(--schrift-plakat); letter-spacing: .02em; font-style: normal; margin-top: .22em; opacity: .75; } .afh .uhr i:empty { display: none; } .afh .uhr i.vorn { color: #bfe08a; opacity: 1; } .afh .uhr i.hinten { color: #ffab95; opacity: 1; }
.afh .band { width: 17.5em; } .afh .band .oben { display: flex; justify-content: space-between; gap: 1em; font: 700 .88em/1.3 var(--schrift-plakat); letter-spacing: .06em; text-transform: uppercase; margin-bottom: .5em; } .afh .band .oben span:first-child { overflow: hidden; text-overflow: ellipsis; } .afh .band .oben span:last-child { opacity: .72; }
.afh .gleis { position: relative; height: .3em; background: rgb(243 234 214 / .22); border-radius: 1em; } .afh .gleis .voll { position: absolute; inset: 0; background: var(--farbe); border-radius: 1em; transform-origin: 0 50%; } .afh .gleis u { position: absolute; top: -.18em; width: .12em; height: .66em; margin-left: -.06em; background: var(--papier); opacity: .8; }
.afh .gleis .wo { position: absolute; left: 0; top: 50%; width: 0; height: 0; will-change: transform; } .afh .gleis .wo svg { position: absolute; width: 1.5em; height: 1.5em; left: -.75em; top: -.75em; transform: rotate(90deg); fill: var(--papier); filter: drop-shadow(0 .06em .1em rgb(5 15 15 / .8)); } .afh .gleis .wo.geist svg { fill: #bfe3ff; opacity: .6; width: 1.15em; height: 1.15em; left: -.57em; top: -.57em; }
.afh .zahl span { min-width: 1.15em; text-align: right; } .afh .stil span { min-width: 1.75em; }
.afh .zahl { flex-direction: row; align-items: center; gap: .4em; font: 800 1.35em/1 var(--schrift-plakat); } .afh .zahl svg { width: .72em; height: 1.2em; fill: #fbf8ee; } .afh .zahl small { font-size: .6em; opacity: .7; margin-left: -.35em; align-self: center; } .afh .zahl .zeichen { width: 1em; height: 1em; color: var(--messing); fill: currentColor; }
.afh .hoch { animation: afh-hoch .4s cubic-bezier(.2, .9, .3, 1.3); } @keyframes afh-hoch { 0% { transform: scale(1.35); color: #f4cf7f; } }
.afh-meld { position: absolute; left: 50%; top: 5.35em; transform: translateX(-50%); display: flex; flex-direction: column; align-items: center; gap: .3em; pointer-events: none; }
.afh-meld > div { padding: .34em .9em .28em; font: 800 1.12em/1.1 var(--schrift-plakat); letter-spacing: .02em; animation: afh-da .3s cubic-bezier(.2, .9, .3, 1.2); transition: opacity .3s, transform .3s; } .afh-meld > div.fort { opacity: 0; transform: translateY(-.5em); } @keyframes afh-da { from { opacity: 0; transform: translateY(-.7em) scale(1.1); } }
.afh-meld b { margin-left: .55em; font-variant-numeric: tabular-nums; } .afh-meld .vorn { color: #bfe08a; } .afh-meld .hinten { color: #ffab95; } .afh-meld .stil { background: none; box-shadow: none; color: #f4cf7f; text-shadow: 0 .05em .1em rgb(5 15 15 / .9), 0 0 .6em rgb(5 15 15 / .7); padding: .1em; }
.afh-foto { position: absolute; right: 2.2em; top: 5.2em; width: 13em; padding: .5em .5em 1.7em; background: #fdf8ea; box-shadow: 0 .4em 1.2em rgb(5 15 15 / .55); transform: rotate(3deg); animation: afh-foto 3.6s both; pointer-events: none; } .afh-foto img { display: block; width: 100%; } .afh-foto span { position: absolute; left: 0; right: 0; bottom: .28em; text-align: center; color: #3b332b; font: italic 600 .92em/1 var(--schrift-buch); }
@keyframes afh-foto { 0% { opacity: 0; transform: translateX(6em) rotate(14deg); } 9%, 82% { opacity: 1; transform: rotate(3deg); } 100% { opacity: 0; transform: translateY(-2em) rotate(1deg); } }
.els.beruehrt .afh { top: .6em; font-size: .82em; } .els.beruehrt .afh .band { width: 10em; } .els.beruehrt .afh-meld { top: 4.6em; } @media (orientation: portrait) { .els.beruehrt .afh { left: auto; right: calc(58px * var(--et-z, 1) + .6em); transform: none; font-size: .68em; } }
.els-hud.ausfahrt .els-marke:not(.afh-m) { display: none; }
@media (max-width: 1000px) { .afh .band { width: 11em; } } @media (max-width: 760px) { .afh .band, .afh .stil { display: none !important; } }
@media (prefers-reduced-motion: reduce) { .afh, .afh-meld > div { animation: none; } .afh-foto { animation-duration: 3.6s; } }`;
export function stil(id, css) { if (document.getElementById(id)) return; const s = document.createElement('style'); s.id = id; s.textContent = css; document.head.append(s); }

export class Anzeige {
  constructor(g, S, { farbe, marken, milch, geist }) {
    stil('ausfahrt-hud', CSS); const { ui } = g.ctx, H = ui.e?.hud ?? ui.root ?? g.ctx.uiRoot; this.g = g; this.ui = ui; this.S = S; const d = this.d = document.createElement('div'); d.className = 'afh platte'; d.style.setProperty('--farbe', farbe);
    d.innerHTML = `<div class="kurs">${vogel()}</div><div class="uhr"><b class="ziffern">0:00,0</b><i class="ziffern"></i></div><div class="band"><div class="oben"><span></span><span class="ziffern"></span></div><div class="gleis"><div class="voll"></div>${marken.slice(0, -1).map((s) => `<u style="left:${(s / S.L * 100).toFixed(2)}%"></u>`).join('')}${geist ? `<div class="wo geist">${vogel()}</div>` : ''}<div class="wo ich">${vogel()}</div></div></div><div class="zahl milch">${flasche()}<span class="ziffern">0</span><small>/${milch}</small></div><div class="zahl stil">${ui.icon?.('stern') ?? ''}<span class="ziffern">0</span></div>`;
    const m = this.m = document.createElement('div'); m.className = 'afh-meld'; H.append(d, m); H.classList.add('ausfahrt'); /* fremde Marken ruhen so lange */ g.off.push(() => { H.classList.remove('ausfahrt'); d.remove(); m.remove(); this.f?.remove(); }); const $ = (s) => d.querySelector(s);
    this.e = { kurs: $('.kurs svg'), uhr: $('.uhr b'), ab: $('.uhr i'), name: $('.oben span'), rest: $('.oben span + span'), voll: $('.voll'), ich: $('.ich'), geist: $('.wo.geist'), gleis: $('.gleis'), milch: $('.milch span'), stil: $('.stil span') }; this.w = {}; this.k = 0; this.breite = 0;
  }
  _t(n, s) { if (this.w[n] !== s) { this.w[n] = s; this.e[n].textContent = s; return true; } return false; }
  /** o: {t, delta, s, sGeist, name, milch, stil, kurs (Winkel zur Blickrichtung, links +), ab (m zur Strecke oder null)} */
  zeige(dt, o) {
    const { e, S } = this; this._t('uhr', zeit(o.t)); const ab = o.ab != null; if (this.w.weg !== ab) { this.w.weg = ab; this.d.classList.toggle('ab', ab); }
    let dk = o.kurs - this.k; dk -= Math.PI * 2 * Math.round(dk / Math.PI / 2); this.k += dk * Math.min(1, dt * 7); e.kurs.style.transform = `rotate(${(-this.k * 57.3).toFixed(1)}deg)`;
    if (o.delta != null) { if (this._t('ab', abstand(o.delta))) e.ab.className = 'ziffern ' + (o.delta < 0 ? 'vorn' : 'hinten'); } this._t('name', ab ? 'Zurück zur Strecke' : o.name); this._t('rest', ab ? Math.max(5, Math.round(o.ab / 5) * 5) + ' m' : komma(Math.max(0, S.L - o.s) / 1000) + ' km');
    if (!this.breite || this.fw !== innerWidth) { this.fw = innerWidth; this.breite = e.gleis.clientWidth; } const p = Math.min(1, Math.max(0, o.s / S.L)); e.voll.style.transform = `scaleX(${p.toFixed(4)})`; e.ich.style.transform = `translateX(${(p * this.breite).toFixed(1)}px)`; if (e.geist && o.sGeist != null) e.geist.style.transform = `translateX(${(Math.min(1, o.sGeist / S.L) * this.breite).toFixed(1)}px)`;
    if (this._t('milch', String(o.milch)) && o.milch) this._hoch(e.milch); if (this._t('stil', String(Math.round(o.stil))) && o.stil) this._hoch(e.stil);
  }
  _hoch(x) { x.classList.remove('hoch'); void x.offsetWidth; x.classList.add('hoch'); }
  /** Meldung unter dem Band; delta färbt */
  melde(text, wert = '', { delta = null, art = 'platte', ms = 2600 } = {}) { const x = document.createElement('div'); x.className = art; x.textContent = text; if (wert) { const b = document.createElement('b'); b.textContent = wert; if (delta != null) b.className = delta < 0 ? 'vorn' : 'hinten'; x.append(b); } while (this.m.children.length > 2) this.m.firstChild.remove(); this.m.append(x); setTimeout(() => { x.classList.add('fort'); setTimeout(() => x.remove(), 320); }, ms); }
  foto(src) { const f = this.f = document.createElement('div'); f.className = 'afh-foto'; f.innerHTML = '<img alt=""><span>Für die Pinnwand</span>'; f.firstChild.src = src; this.d.parentNode.append(f); setTimeout(() => f.remove(), 3700); }
  fort() { this.d.classList.add('weg'); }
}
