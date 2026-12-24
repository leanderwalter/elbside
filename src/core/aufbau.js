// Wartezeit beim Start eines Minispiels. Hinter der geschlossenen Blende wird die Kulisse gebaut und übersetzt; beim ersten Mal dauert das auf langsamen Rechnern viele Sekunden. Niemand soll dabei ins Dunkle schauen:
//   mit Startkarte    liegt sie sofort über der Blende (karte). Wer schon „Los geht’s“ drückt, ist vorgemerkt, wer nicht will, kommt gleich zurück (nein)
//   ohne Startkarte   (Geschichte, noch einmal, Spiele mit eigener Auswahl) kommt nach gut einer Sekunde ein Zettel mit Namen, Satz und Druckwalze
// Bewegt werden nur transform und opacity: Das läuft im Browser weiter, auch wenn der Hauptfaden gerade am Block rechnet. Darum hängt der Zettel von Anfang an im Bild und blendet sich erst nach einer Weile per CSS ein.
import { t } from './i18n.js';

/** Abschnitte: Umgebung laden, Kulisse bauen, Grafikprogramme übersetzen. [Anfang, Länge, Millisekunden bis rund zwei Drittel, wenn man den Stand nicht kennt] */
const TEILE = [[0, .1, 700], [.1, .35, 1800], [.45, .55, 6000]];
const TEXT = {
  erst: { de: '<span>Die Kulisse wird aufgebaut.</span> <span class="mehr">Beim ersten Mal dauert das etwas.</span>', en: '<span>Setting the stage.</span> <span class="mehr">The first time takes a moment.</span>' },
  wieder: { de: 'Die Kulisse wird aufgebaut.', en: 'Setting the stage.' },
  gemerkt: { de: 'Alles klar. Es geht los, sobald die Kulisse steht.', en: 'Got it. We start as soon as the stage is set.' },
  weg: { de: 'Schon gut. Die Kulisse wird wieder abgebaut.', en: 'Fair enough. Taking the stage down again.' },
};
const STIL = `
.bau-zettel { position: absolute; inset: 0; z-index: 92; display: grid; place-content: center; justify-items: center; padding: 1em; text-align: center; pointer-events: none; color: var(--papier); animation: bau-da .35s 1.1s backwards; }
.bau-zettel b { font: 800 2.9em/.95 var(--schrift-plakat); font-stretch: condensed; text-transform: uppercase; text-wrap: balance; } .bau-zettel p { margin: .7em 0 .5em; font: 500 1.15em/1.4 var(--schrift-buch); color: var(--papier-2); text-wrap: balance; }
.bau-gleis { position: relative; width: 16em; height: 2.3em; } .bau-gleis::before { content: ""; position: absolute; inset: auto 0 0; height: .26em; background: rgb(243 234 214 / .22); } .bau-gleis i { position: absolute; inset: auto 0 0; height: .26em; background: #d2523f; }
.bau-gleis svg { position: absolute; left: 0; bottom: .3em; width: 2em; height: 1.8em; fill: currentColor; animation: bau-rollt 1.5s ease-in-out infinite alternate; }
.mg-card.bau { padding-bottom: 2.95em; }
.bau-fuss { position: absolute; left: .62em; right: .62em; bottom: .62em; height: .34em; overflow: hidden; background: #d8ccb0; box-shadow: 0 0 0 .1em var(--tinte); animation: bau-da .25s .35s backwards; } .bau-fuss i { position: absolute; inset: 0; background: var(--siegel); } .bau-fuss i, .bau-gleis i { transform-origin: 0 0; transform: scaleX(0); transition: transform .3s linear; }
.bau-fuss s { position: absolute; top: 0; bottom: 0; left: 0; width: 20%; background: linear-gradient(90deg, #fff0, #fff8d8b0, #fff0); animation: bau-zieht 1.5s ease-in-out infinite alternate; }
.bau-satz { position: absolute; left: 1em; right: 1em; bottom: 1.42em; font: 600 .86em/1.1 var(--schrift-text); color: var(--tinte); white-space: nowrap; animation: bau-da .25s .35s backwards; }
.bau-fuss, .bau-satz { transition: opacity .3s; } .mg-card.steht .bau-fuss, .mg-card.steht .bau-satz { opacity: 0; } .mg-card.steht .bau-fuss s { animation: none; }
.mg-card.bau .mg-btns [data-v=ok] { transition: opacity .2s, transform .09s; } .mg-card.bau:not(.steht) .mg-btns [data-v=ok] { opacity: .58; } .mg-card.bau.gemerkt:not(.steht) .mg-btns [data-v=ok] { transform: translateY(.18em); }
@keyframes bau-da { from { opacity: 0; } } @keyframes bau-rollt { to { transform: translateX(14em); } } @keyframes bau-zieht { from { transform: translateX(-100%); } to { transform: translateX(500%); } }
@media (max-width: 700px) { .mg-card.bau .bau-satz .mehr { display: none; } } @media (prefers-reduced-motion: reduce) { .bau-gleis svg, .bau-fuss s { animation-duration: 6s; } }`;
const WALZE = '<svg viewBox="0 0 40 36" aria-hidden="true"><path d="M17 0h6v13h-6zM5 11h30v3H5zM5 11h3v14H5zM32 11h3v14h-3z"/><rect x="2" y="18" width="36" height="17" rx="3.500"/></svg>';

export class Aufbau {
  /** erst: dieses Spiel wird zum ersten Mal in dieser Sitzung aufgebaut */
  constructor(ctx, name, erst = true) {
    this.ctx = ctx; this.name = name; this.satz = erst ? TEXT.erst : TEXT.wieder; this.p = 0; this.max = 0; this.n = 0; this.t = performance.now(); this.steht = false; this.balken = []; this.aus = new Promise((r) => { this._aus = r; });
    if (!document.getElementById('bau-stil')) document.head.append(Object.assign(document.createElement('style'), { id: 'bau-stil', textContent: STIL }));
  }
  /** nächster Abschnitt (siehe TEILE) */
  weiter(n) { this.n = n; this.t = performance.now(); }
  /** je Bild: Der Balken geht nur vorwärts und steht nie ganz still */
  bild() {
    if (this.ende) return; const [von, um, ms] = TEILE[this.n], z = 1 - Math.exp(-(performance.now() - this.t) / ms); let teil = z * .9;
    if (this.n === 2) { const w = this.ctx.programme?.wartend ?? 0; this.max = Math.max(this.max, w); teil = z * .5 + (this.max ? (1 - w / this.max) * .46 : 0); } // die letzten paar Programme brauchen oft am längsten: Zeit und Anzahl zählen je zur Hälfte
    this._zeige(von + um * teil); if (this.karteWeg || this.steht) return; const zu = this.ctx.ui._dunkel; if (zu && !this.zettel) this._zettel(); else if (!zu && this.zettel) this._zettelWeg(); // manche Spiele machen beim Laden selbst auf und wieder zu (Streckenwahl)
  }
  _zeige(p) { if (p <= this.p + .004 && p < 1) return; this.p = Math.min(1, p); for (const b of this.balken) b.style.transform = `scaleX(${this.p.toFixed(3)})`; }
  _balken(b) { b.style.transform = `scaleX(${this.p.toFixed(3)})`; this.balken.push(b); }
  _zettel() {
    const d = this.zettel = document.createElement('div'); d.className = 'bau-zettel'; d.setAttribute('role', 'status'); d.innerHTML = `<b>${t(this.name)}</b><p>${t(this.satz)}</p><div class="bau-gleis"><i></i>${WALZE}</div>`;
    (this.ctx.ui.root ?? this.ctx.uiRoot).append(d); this._balken(d.querySelector('i'));
  }
  _zettelWeg() { this.zettel?.remove(); this.zettel = null; this.balken = this.balken.filter((b) => b.isConnected); }

  // --- Startkarte über der Blende ---
  /** Fußzeile der Karte (steht schon im HTML, damit die Karte gleich richtig eingepasst wird) */
  fuss() { return `<div class="bau-satz" role="status">${t(this.satz)}</div><div class="bau-fuss" aria-hidden="true"><i></i><s></s></div>`; }
  /** Karte d ist offen, weg(antwort) schließt sie */
  karte(d, weg) { this._zettelWeg(); this.karteAuf = d; this.karteWeg = weg; this.fenster = d.closest('.els-modal'); if (this.fenster) this.fenster.style.zIndex = 92; this._balken(d.querySelector('.bau-fuss i')); }
  /** „Los geht’s“ vor der Zeit: f läuft, sobald alles steht */
  merken(f) { this.los = f; this.karteAuf.classList.add('gemerkt'); const s = this.karteAuf.querySelector('.bau-satz'); if (s) s.textContent = t(TEXT.gemerkt); }
  /** Karte ist beantwortet oder weg */
  karteZu() { this.karteWeg = null; }
  /** doch nicht (Lieber nicht, Kapitel beginnt, Hauptmenü): niemand wartet mehr auf das Übersetzen */
  nein() { if (this.ende) return; const k = this.karteWeg; this.karteWeg = null; k?.('no'); this.satz = TEXT.weg; this._aus(); }

  /** alles fertig, gleich geht die Blende auf */
  voll() { this._zeige(1); this._zettelWeg(); this.karteAuf?.classList.add('steht'); }
  /** Blende ist auf: Karte in die normale Ebene, Knopf gilt */
  offen() { this.steht = true; if (this.fenster) this.fenster.style.zIndex = ''; this.los?.(); }
  /** aufräumen, egal wie es ausging */
  weg() { if (this.ende) return; const k = this.karteWeg; this.karteWeg = null; this.ende = true; k?.('no'); this._zettelWeg(); }
}
