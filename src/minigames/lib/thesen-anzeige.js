// Anzeige zum Minispiel „Thesen“: Kraftring, Vorlesestreifen, Stimmung, Hinweise, hochspringende Zahlen.
const CSS = `
.els-karte,.els-ort,.els-marken{visibility:hidden!important} /* feste Kamera: Minikarte und Wegmarken lägen vor Tür und Menge */
.th{font:600 var(--ui,16px)/1.3 var(--schrift-text,"Avenir Next",Arial,sans-serif);color:#f3ead6;opacity:0;transition:opacity .35s;z-index:-1;overflow:hidden}
.th *{box-sizing:border-box}
.th-ring{position:absolute;left:0;top:0;width:8.6em;height:8.6em;margin:-4.3em 0 0 -4.3em;overflow:visible;display:none}
.th-ring circle{fill:none;stroke-linecap:butt}
.th-zahl{position:absolute;left:0;top:0;white-space:nowrap;font:900 1.7em/1 var(--schrift-plakat,"Arial Narrow",Impact,sans-serif);letter-spacing:.01em;text-align:center;text-shadow:0 .07em 0 rgb(20 12 6/.85),0 0 .35em rgb(20 12 6/.7);opacity:0;will-change:transform,opacity}
.th-zahl small{display:block;font-size:.62em;margin-top:.1em}
.th-lies{position:absolute;left:50%;bottom:.55em;width:min(52em,calc(100vw - 27.5em));transform:translate(-50%,130%);display:flex;align-items:center;gap:.8em;padding:.5em 1.2em .55em .9em;background:linear-gradient(170deg,#fbf4e2,#e9dcba);color:#1c1611;box-shadow:0 .5em 1.4em rgb(10 6 2/.45),inset 0 0 0 .16em #fbf4e2,inset 0 0 0 .24em #2a211a55;opacity:0}
.th-lies.gold{background:linear-gradient(170deg,#fff3c0,#e9bf52)}
.th-lies b{font:800 2em/1 var(--schrift-buch,Georgia,serif);color:#8f2f22;min-width:1.5em;text-align:center}
.th-lies span{font:700 1.35em/1.18 var(--schrift-buch,Georgia,serif);text-wrap:balance}
.th-laune{position:absolute;right:1.4em;bottom:.6em;width:11.5em;padding:.5em .7em .6em;background:rgb(15 38 37/.86);box-shadow:0 .2em .7em rgb(5 15 15/.4)}
.th-laune i{display:flex;justify-content:space-between;font:800 .82em/1.2 var(--schrift-plakat,"Arial Narrow",sans-serif);font-style:normal;letter-spacing:.05em;margin-bottom:.35em}
.th-laune u{display:block;height:.62em;background:rgb(243 234 214/.2);overflow:hidden}
.th-laune u b{display:block;height:100%;width:100%;transform-origin:0 50%;background:#8fc46a}
.th-laune.matt u b{background:#e0a13a}.th-laune.not u b{background:#d9493a}.th-laune.not{animation:th-puls .5s infinite alternate}
.th-tipp{position:absolute;left:0;top:0;padding:.4em .8em;background:rgb(15 38 37/.92);font:700 1.05em/1.2 var(--schrift-text,Arial,sans-serif);white-space:nowrap;opacity:0;transition:opacity .15s;box-shadow:0 .2em .7em rgb(5 15 15/.45)}
.th-tipp em{font-style:normal;color:#ffd87a}
.th-boe{position:absolute;top:44%;font:900 2.5em/1 var(--schrift-plakat,Impact,sans-serif);letter-spacing:.04em;text-shadow:0 .06em 0 rgb(20 12 6/.8),0 0 .5em rgb(20 12 6/.6);opacity:0}
.th-rand{position:absolute;inset:0;opacity:0;transition:opacity .4s;box-shadow:inset 0 0 9em 1.5em rgb(176 34 20/.75)}
.th-leise{position:absolute;inset:0;opacity:0;transition:opacity .5s;background:radial-gradient(ellipse at 50% 45%,rgb(12 14 22/.12) 30%,rgb(12 14 22/.78))}
.th-gross{position:absolute;left:50%;top:27%;transform:translate(-50%,0);font:900 4.6em/1 var(--schrift-plakat,Impact,sans-serif);letter-spacing:.01em;text-align:center;white-space:nowrap;opacity:0;text-shadow:0 .05em 0 rgb(20 12 6/.85),0 0 .4em rgb(20 12 6/.6)}
.th-gross small{display:block;font:italic 700 .36em/1.2 var(--schrift-buch,Georgia,serif);margin-top:.35em;letter-spacing:0}
@keyframes th-puls{to{box-shadow:0 0 0 .3em rgb(217 73 58/.7)}}
@media (max-width:700px){.th-lies{width:88vw;bottom:7.5em;padding:.5em .8em}.th-lies b{font-size:1.6em}.th-lies span{font-size:1.1em}.th-laune{bottom:auto;top:38%;width:8.4em;right:.4em}.th-gross{font-size:2.9em}}`;
export class Anzeige {
  constructor(g) {
    const el = this.el = g.html(`<style>${CSS}</style><div class="th-leise"></div><div class="th-rand"></div><svg class="th-ring" viewBox="-50 -50 100 100"><circle r="40" stroke="rgb(20 14 8/.72)" stroke-width="15" pathLength="100" stroke-dasharray="75.6 100" transform="rotate(134)"/><g transform="rotate(135)"><circle class="gut" r="40" stroke="#c98a2e" stroke-width="9" pathLength="100"/><circle class="rot" r="40" stroke="#a8321f" stroke-width="9" pathLength="100"/><circle class="ziel" r="40" stroke="#86e04e" stroke-width="13" pathLength="100"/><circle class="kraft" r="40" stroke="#fffaf0" stroke-width="4.5" pathLength="100"/><line class="nadel" x1="30" x2="50" y1="0" y2="0" stroke="#fff" stroke-width="4"/></g></svg><div class="th-tipp"></div><div class="th-boe"></div><div class="th-gross"></div><div class="th-laune"><i><span>STIMMUNG</span><span class="w"></span></i><u><b></b></u></div><div class="th-lies"><b></b><span></span></div>`);
    el.classList.add('th'); el.style.zIndex = -1; const q = (s) => el.querySelector(s); this.ring = q('.th-ring'); this.kreise = ['gut', 'rot', 'ziel', 'kraft', 'nadel'].map((k) => q('.' + k)); this.lies_ = q('.th-lies'); this.tipp_ = q('.th-tipp'); this.boe_ = q('.th-boe'); this.rand = q('.th-rand'); this.leise_ = q('.th-leise'); this.gross_ = q('.th-gross'); this.laune_ = q('.th-laune'); this.balken = q('.th-laune u b'); this.wort = q('.th-laune .w');
    this.zahlen = Array.from({ length: 10 }, () => { const d = document.createElement('div'); d.className = 'th-zahl'; el.append(d); return d; }); this.zi = 0; this.tippText = ''; this.launeStufe = '';
  }
  an(v) { this.el.style.opacity = v ? 1 : 0; }
  bogen(k, a, b) { this.kreise[k].setAttribute('stroke-dasharray', `${Math.max(.01, (b - a) * 75)} 200`); this.kreise[k].setAttribute('stroke-dashoffset', -a * 75); }
  /** p Kraft 0..1, [a, b] grünes Feld, über = Zittern */
  kraft(x, y, p, a, b, ueber) { const r = this.ring; if (p == null) { if (this.auf) { r.style.display = 'none'; this.auf = false; } return; } if (!this.auf) { r.style.display = 'block'; this.auf = true; } const z = ueber ? Math.random() * 5 - 2.5 : 0; r.style.transform = `translate(${x + z}px,${y - z}px)`; this.bogen(0, Math.max(0, a - .14), a); this.bogen(1, Math.min(1, b), 1); this.bogen(2, a, b); this.bogen(3, 0, Math.max(.004, Math.min(1, p))); this.kreise[4].setAttribute('transform', `rotate(${Math.min(1, p) * 270})`); const im = p >= a && p <= b; this.kreise[2].setAttribute('stroke', im ? '#d7ff8a' : '#86e04e'); this.kreise[2].setAttribute('stroke-width', im ? 17 : 13); }
  zahl(x, y, text, farbe = '#fff', gross = 1, klein = '') { const d = this.zahlen[this.zi = (this.zi + 1) % this.zahlen.length]; d.innerHTML = text + (klein ? `<small>${klein}</small>` : ''); d.style.color = farbe; const t = `translate(${x}px,${y}px) translate(-50%,-50%)`; d.getAnimations().forEach((a) => a.cancel()); d.animate([{ transform: t + ` scale(${.4 * gross})`, opacity: 0 }, { transform: t + ` translateY(-.9em) scale(${1.22 * gross})`, opacity: 1, offset: .16 }, { transform: t + ` translateY(-1.1em) scale(${gross})`, opacity: 1, offset: .62 }, { transform: t + ` translateY(-2.1em) scale(${gross})`, opacity: 0 }], { duration: 1050, easing: 'cubic-bezier(.2,.7,.3,1)' }); }
  lies(nr, text, gold, ms = 2600, tippen = false) { const l = this.lies_; l.classList.toggle('gold', !!gold); l.children[0].textContent = nr + '.'; const s = l.children[1]; s.textContent = text; l.getAnimations().forEach((a) => a.cancel()); clearInterval(this.schreib);
    if (tippen) { let i = 0; s.textContent = ' '; this.schreib = setInterval(() => { s.textContent = text.slice(0, ++i); if (i >= text.length) clearInterval(this.schreib); }, 1500 / text.length); }
    l.animate([{ transform: 'translate(-50%,130%) rotate(-1.5deg)', opacity: 0 }, { transform: 'translate(-50%,-6%) rotate(.4deg)', opacity: 1, offset: 180 / ms }, { transform: 'translate(-50%,0) rotate(-.4deg)', opacity: 1, offset: 300 / ms }, { transform: 'translate(-50%,0) rotate(-.4deg)', opacity: 1, offset: 1 - 260 / ms }, { transform: 'translate(-50%,40%) rotate(0)', opacity: 0 }], { duration: ms, fill: 'none' }); }
  /** letzte Chance: Bild dunkelt zum Rand hin ab */
  leise(v) { this.leise_.style.opacity = v ? 1 : 0; }
  laune(v, wort) { this.balken.style.transform = `scaleX(${v.toFixed(3)})`; const s = wort || v < .22 ? 'not' : v < .5 ? 'matt' : 'gut'; if (s !== this.launeStufe) { this.launeStufe = s; this.laune_.className = 'th-laune ' + s; } const w = wort ? wort : v > .85 ? 'tobt' : v > .6 ? 'dabei' : v > .4 ? 'höflich' : v > .22 ? 'gähnt' : 'geht gleich'; if (w !== this.w) this.wort.textContent = this.w = w; }
  tipp(x, y, html) { const t = this.tipp_; if (!html) { if (this.tippText) { t.style.opacity = 0; this.tippText = ''; } return; } if (html !== this.tippText) { t.innerHTML = this.tippText = html; t.style.opacity = 1; } t.style.transform = `translate(${x}px,${y}px) translate(-50%,0)`; }
  boe(dir, text = 'BÖE!') { const b = this.boe_; b.textContent = dir > 0 ? text + ' »' : '« ' + text; b.style.left = dir > 0 ? '3%' : ''; b.style.right = dir > 0 ? '' : '3%'; b.animate([{ transform: `translateX(${-dir * 60}px)`, opacity: 0 }, { transform: 'none', opacity: 1, offset: .2 }, { transform: `translateX(${dir * 10}px)`, opacity: 1, offset: .7 }, { transform: `translateX(${dir * 90}px)`, opacity: 0 }], { duration: 1300, easing: 'ease-out' }); }
  gross(text, klein = '', ms = 1500, farbe = '#fff6df') { const b = this.gross_; b.style.color = farbe; b.innerHTML = text + (klein ? `<small>${klein}</small>` : ''); b.getAnimations().forEach((a) => a.cancel()); const m = 'translate(-50%,0) '; b.animate([{ transform: m + 'scale(1.9) rotate(-4deg)', opacity: 0 }, { transform: m + 'scale(.96) rotate(-1deg)', opacity: 1, offset: Math.min(.3, 170 / ms) }, { transform: m + 'scale(1) rotate(-1.4deg)', opacity: 1, offset: .8 }, { transform: m + 'scale(1.04) rotate(-1.4deg)', opacity: 0 }], { duration: ms, easing: 'ease-out' }); }
  weg() { clearInterval(this.schreib); }
}
