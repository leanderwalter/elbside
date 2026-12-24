// Käthes Eck: Sprechblasen, Bestellzeichen, springende Zahlen. Alles HTML über dem Bild, Maße in "Bildpunkten bei 720 Zeilen" (--k).
const svg = (i, v = '0 0 40 40') => `<svg viewBox="${v}" aria-hidden="true">${i}</svg>`;
const kutte = (haut, mehr, vor = '') => svg(`${vor}<path d="M5 40c0-9 6-13 15-13s15 4 15 13z" fill="#6b4a30"/><circle cx="20" cy="18" r="11.5" fill="${haut}"/><path d="M8.3 17C8 8 13 4.500 20 4.500S32 8 31.700 17c-1.500-5-4-7-6-7.400-3-.8-8.400-.8-11.400 0-2 .4-4.500 2.400-6 7.400z" fill="#5b3a20"/><ellipse cx="20" cy="7.300" rx="6" ry="2.600" fill="${haut}"/>${mehr}`);
const auge = '<circle cx="16" cy="17.500" r="1.500"/><circle cx="24" cy="17.500" r="1.500"/>';
export const ZEICHEN = {
  wurst: svg('<path d="M4 24c0-5 4-7 8-6 5 1.500 11 1.500 16 0 4-1 8 1 8 6s-6 8-16 8-16-3-16-8z" fill="#e0ab63"/><path d="M4 22c-2.500-3.500-.5-7.500 3.500-7 8 1.700 17 1.700 25 0 4-.5 6 3.500 3.500 7-3 3.500-9 4.500-16 4.500S7 25.500 4 22z" fill="#a4501c"/><path d="M11 16.500l3 7M18 17l3 7M25 16.500l3 7" stroke="#5a2408" stroke-width="2" stroke-linecap="round"/><path d="M7 27c7 3 19 3 26 0" stroke="#f3cf92" stroke-width="2" fill="none" stroke-linecap="round"/>'),
  ohne: svg('<path d="M4 24c0-8 7-12 16-12s16 4 16 12c0 5-6 8-16 8S4 29 4 24z" fill="#e0ab63"/><path d="M7 22c7 3 19 3 26 0" stroke="#f6e4bd" stroke-width="3" fill="none"/><path d="M9 32L31 9" stroke="#c8342b" stroke-width="4" stroke-linecap="round"/><path d="M8 14c8 2 16 2 24 0" stroke="#a4501c" stroke-width="5" stroke-linecap="round" opacity=".45"/>'),
  senf: svg('<path d="M15 15h10l2 5v14c0 2-1 3-3 3h-8c-2 0-3-1-3-3V20z" fill="#e6b11e"/><path d="M17.500 14.500L20 4l2.500 10.500z" fill="#b97f0c"/><rect x="13" y="22" width="14" height="8" fill="#fff6dc"/><path d="M15 27c1.500-3 2.500 1 4-1s2.500 2 5-1" stroke="#d09a10" stroke-width="1.800" fill="none"/>'),
  ketchup: svg('<path d="M15 15h10l2 5v14c0 2-1 3-3 3h-8c-2 0-3-1-3-3V20z" fill="#c42f1d"/><path d="M17.500 14.500L20 4l2.500 10.500z" fill="#f3ead6"/><rect x="13" y="22" width="14" height="8" fill="#fff6dc"/><circle cx="20" cy="26" r="2.800" fill="#c42f1d"/><path d="M18 23.500l2 1 2-1" stroke="#4f7a2a" stroke-width="1.500" fill="none"/>'),
  zwiebel: svg('<g fill="none" stroke-width="3.400" stroke-linecap="round"><path d="M8 26c2-6 8-7 10-2" stroke="#8b4a17"/><path d="M17 31c2-6 9-6 11-1" stroke="#c9852f"/><path d="M20 21c2-6 9-5 11 0" stroke="#a5601f"/><path d="M11 17c2-6 8-6 10-1" stroke="#dba24c"/><path d="M24 13c2-3 6-3 7 1" stroke="#8b4a17"/><path d="M7 33c1-3 4-4 6-2" stroke="#dba24c"/></g>'),
  gurke: svg('<circle cx="15" cy="17" r="10.500" fill="#4f7a2a"/><circle cx="15" cy="17" r="8" fill="#bcd37e"/><circle cx="26" cy="26" r="10.500" fill="#4f7a2a"/><circle cx="26" cy="26" r="8" fill="#c6dc8a"/><g fill="#eef5cf"><circle cx="26" cy="22" r="1.300"/><circle cx="22.500" cy="26" r="1.300"/><circle cx="29.500" cy="26" r="1.300"/><circle cx="26" cy="30" r="1.300"/></g>'),
  limo: svg('<path d="M10 8h20l-2.500 28h-15z" fill="#e9f3f4" stroke="#8fa9ad" stroke-width="1.500"/><path d="M11 15h18l-1.800 19.500H12.800z" fill="#f3b524"/><path d="M23 15L27 2" stroke="#c8342b" stroke-width="2.600" stroke-linecap="round"/><circle cx="17" cy="24" r="1.300" fill="#fff"/><circle cx="21.500" cy="29" r="1.300" fill="#fff"/><circle cx="22" cy="20" r="1" fill="#fff"/>'),
  bier: svg('<path d="M28 15h5c3 0 4 2 4 5s-1 9-4 9h-5" fill="none" stroke="#b9c9cb" stroke-width="3"/><path d="M8 12h21v23c0 1.500-1 2-2 2H10c-1 0-2-.5-2-2z" fill="#a4521a"/><path d="M13 18v14M18.500 18v14M24 18v14" stroke="#d98a3e" stroke-width="2"/><path d="M6.500 13c-1.500-4 2-6 4-5 1-4 7-4 8.500-1.500C22 4 27 5 27 8c4 0 4.500 5 1.500 6.500H9c-1 0-2-.5-2.500-1.500z" fill="#fff6e2"/>'),
  // Pantomime des Mönchs
  p_wurst: kutte('#e6b48c', `${auge}<path d="M16 23c2.500 2 5.500 2 8 0" stroke="#5b2b18" stroke-width="1.800" fill="none"/><path d="M3 31v-9M37 31v-9" stroke="#e6b48c" stroke-width="5" stroke-linecap="round"/><path d="M8 34h24M8 34l3-2.500M8 34l3 2.500M32 34l-3-2.500M32 34l-3 2.500" stroke="#fff6dc" stroke-width="1.700" fill="none"/>`),
  p_senf: kutte('#e2603c', '<path d="M13.500 15.500l4 2-4 1.500M26.500 15.500l-4 2 4 1.500" stroke="#3a1208" stroke-width="1.700" fill="none"/><path d="M15.500 22h9v2.500c0 6-9 6-9 0z" fill="#5a1408"/><path d="M18 25h4.500v5c0 3-4.500 3-4.500 0z" fill="#ff8f86"/><path d="M4 12c0-3 3-3 2-7 3 2 4 5 2 8M33 13c0-3 3-3 2-7 3 2 4 5 2 8" fill="#ffb52e"/>'),
  p_ketchup: kutte('#dd4027', '<path d="M12.500 16.500c1.500-1.500 3.500-1.500 5 0M22.500 16.500c1.500-1.500 3.500-1.500 5 0" stroke="#3a1208" stroke-width="1.700" fill="none"/><circle cx="20" cy="23.500" r="1.800" fill="#5a1408"/><path d="M20 6l-7-3 3.500 5.500L12 11l6.500-1.500L20 13l1.500-3.500L28 11l-4.500-2.500L27 3z" fill="#4f8a2a"/>'),
  p_zwiebel: kutte('#e6b48c', '<path d="M13 16l4.500 1.500M27 16l-4.500 1.500" stroke="#3a1208" stroke-width="1.800"/><path d="M16 25c2-2.500 6-2.500 8 0" stroke="#5b2b18" stroke-width="1.800" fill="none"/><path d="M14.500 19c-3 5-3 7 0 7s3-2 0-7zM25.500 19c-3 5-3 7 0 7s3-2 0-7z" fill="#53b4e6"/><path d="M11 28c-2 3.500-2 5 0 5s2-1.500 0-5zM29 28c-2 3.500-2 5 0 5s2-1.500 0-5z" fill="#53b4e6"/>'),
  p_gurke: kutte('#e6b48c', '<circle cx="15" cy="17" r="5" fill="#4f7a2a"/><circle cx="15" cy="17" r="3.700" fill="#c6dc8a"/><circle cx="25" cy="17" r="5" fill="#4f7a2a"/><circle cx="25" cy="17" r="3.700" fill="#c6dc8a"/><path d="M15.500 24c3 2.500 6 2.500 9 0" stroke="#5b2b18" stroke-width="1.800" fill="none"/>'),
  p_limo: kutte('#e6b48c', `${auge}<circle cx="20" cy="24" r="1.800" fill="#5b2b18"/><path d="M20 24l9 7" stroke="#c8342b" stroke-width="2.300" stroke-linecap="round"/><path d="M26 29h11l-1.500 11h-8z" fill="#f3b524"/>`),
  p_bier: kutte('#e6b48c', '<path d="M13 16h5M22 18.500h5" stroke="#3a1208" stroke-width="1.900"/><circle cx="20" cy="20.500" r="2.800" fill="#d8432c"/><path d="M15 25c3 2.500 5-1 10 .5" stroke="#5b2b18" stroke-width="1.800" fill="none"/><circle cx="32" cy="10" r="2.500" fill="none" stroke="#fff6dc" stroke-width="1.500"/><circle cx="36" cy="4.500" r="1.800" fill="none" stroke="#fff6dc" stroke-width="1.400"/><circle cx="29" cy="5" r="1.300" fill="none" stroke="#fff6dc" stroke-width="1.300"/>'),
  p_ohne: kutte('#e6b48c', `${auge}<path d="M15 24h10" stroke="#5b2b18" stroke-width="1.800"/><path d="M7 37L33 27M7 27l26 10" stroke="#c8342b" stroke-width="3.500" stroke-linecap="round"/>`),
  frage: svg('<circle cx="20" cy="20" r="15" fill="none" stroke="#b59d74" stroke-width="2.500" stroke-dasharray="5 5"/><path d="M15 16c0-7 10-7 10-.5 0 4-5 4-5 8.500" stroke="#7a6240" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="20" cy="29" r="2" fill="#7a6240"/>'),
};
const CSS = `
.els-karte,.els-ort,.els-ziel,.els-marken{display:none!important}
.bk{position:absolute;inset:0;pointer-events:none;overflow:hidden;font-family:"Avenir Next","Helvetica Neue",Arial,sans-serif;color:#2b2118;--k:1px;user-select:none;-webkit-user-select:none}
.bk>*{position:absolute;left:0;top:0;will-change:transform}
.bk-b{width:0;height:0;transition:opacity .16s}
.bk-b.aus{opacity:0}
.bk-i{position:absolute;left:0;bottom:0;transform:translateX(-50%);transform-origin:50% 100%;background:#fffaf0;border-radius:calc(var(--k)*15);padding:calc(var(--k)*7) calc(var(--k)*9) calc(var(--k)*8);box-shadow:0 calc(var(--k)*3) calc(var(--k)*12) #0005;width:max-content;max-width:calc(var(--k)*222);text-align:center;outline:calc(var(--k)*3) solid transparent;transition:outline-color .1s,scale .12s}
.bk-i:after{content:"";position:absolute;left:50%;bottom:calc(var(--k)*-9);margin-left:calc(var(--k)*-9);border:calc(var(--k)*9) solid transparent;border-bottom:0;border-top-color:#fffaf0}
.bk-b.neu .bk-i{animation:bk-auf .28s cubic-bezier(.2,1.7,.4,1)}
.bk-b.wahl .bk-i{outline-color:#ffce4a;scale:1.05}
.bk-b.passt .bk-i{background:#fff0b8}.bk-b.passt .bk-i:after{border-top-color:#fff0b8}
.bk-b.eilig .bk-i{animation:bk-zitter .32s infinite}
.bk-b.nein .bk-i{animation:bk-nein .4s}
.bk.tasten .bk-b:not(.gut) .bk-i:before{content:attr(data-n);position:absolute;left:calc(var(--k)*-7);top:calc(var(--k)*-8);width:calc(var(--k)*20);height:calc(var(--k)*20);border-radius:50%;background:#2f5d4c;color:#fff6df;font-size:calc(var(--k)*13);font-weight:800;line-height:calc(var(--k)*20)}
.bk-z{display:flex;align-items:center;justify-content:center;gap:calc(var(--k)*1)}
.bk-z+.bk-z{margin-top:calc(var(--k)*3);padding-top:calc(var(--k)*3);border-top:1px dashed #d9c7a3}
.bk-z svg{width:calc(var(--k)*42);height:calc(var(--k)*42);display:block;transition:opacity .2s,scale .2s}
.bk-l.eng .bk-z svg{width:calc(var(--k)*34);height:calc(var(--k)*34)}
.bk-z u{text-decoration:none;font-size:calc(var(--k)*15);color:#b59d74;font-weight:800;margin:0 calc(var(--k)*-1)}
.bk-z s{text-decoration:none;width:1px;height:calc(var(--k)*28);background:#d9c7a3;margin:0 calc(var(--k)*5)}
.bk-z span{position:relative;border-radius:calc(var(--k)*9)}
.bk-z span.da{background:#ffdf86}
.bk-z span.weg svg{opacity:.22;scale:.86}.bk-z span.weg:after{content:"✓";position:absolute;inset:0;display:grid;place-items:center;font-weight:900;font-size:calc(var(--k)*23);color:#3d8b45}
.bk-z span.jetzt{animation:bk-puls .5s infinite alternate}
.bk-t{font-size:calc(var(--k)*13.5);line-height:1.2;font-weight:600;max-width:calc(var(--k)*180);margin:0 auto calc(var(--k)*3)}
.bk-t:empty{display:none}
.bk-g{height:calc(var(--k)*6);border-radius:9px;background:#e4d6b8;margin-top:calc(var(--k)*6);overflow:hidden;min-width:calc(var(--k)*74)}
.bk-g i{display:block;height:100%;width:100%;border-radius:9px;transform-origin:0 50%;background:#4c9b52}
.bk-k{top:auto!important;bottom:calc(var(--k)*12);left:50%!important;transform:translateX(-50%);background:#2f5d4cf2;color:#fff6df;padding:calc(var(--k)*6) calc(var(--k)*18);border-radius:99px;font-size:calc(var(--k)*17);font-weight:600;white-space:nowrap;box-shadow:0 calc(var(--k)*3) calc(var(--k)*12) #0006;transition:opacity .2s}
.bk-k.aus{opacity:0}.bk-k.neu{animation:bk-hop .3s cubic-bezier(.2,1.7,.4,1)}
.bk-k b{font-size:calc(var(--k)*12);letter-spacing:.09em;text-transform:uppercase;color:#ffd76a;margin-right:calc(var(--k)*9)}
.em-finger .bk-k{font-size:max(calc(var(--k)*17),13px)}.em-finger .bk-k b{font-size:max(calc(var(--k)*12),10.5px)}@media (orientation:portrait){.em-finger .bk-k{bottom:calc(var(--et-unten,118px) + 10px);width:max-content;max-width:94vw;padding:7px 14px;white-space:normal;text-align:center;border-radius:14px}} /* Handy: Käthes Ansage lesbar, hochkant über dem Knopf */
.bk-pf{transition:opacity .15s}.bk-pf.aus{opacity:0}.bk-pf svg{position:absolute;width:calc(var(--k)*38);height:calc(var(--k)*38);left:calc(var(--k)*-19);bottom:0;animation:bk-pfeil .45s infinite alternate ease-in;filter:drop-shadow(0 calc(var(--k)*2) calc(var(--k)*3) #0008)}
.bk-p{font-weight:900;white-space:nowrap;text-shadow:0 calc(var(--k)*2) 0 #0008,0 0 calc(var(--k)*8) #000a;color:#fff}
.bk-p span{display:block;transform:translate(-50%,-50%);animation:bk-hoch 1.15s cubic-bezier(.15,.8,.3,1) forwards}
.bk-tat{width:0;height:0}.bk-tat div{position:absolute;transform:translateX(-50%);background:#1a1714e0;color:#fff6df;font-weight:700;font-size:calc(var(--k)*13.5);padding:calc(var(--k)*3) calc(var(--k)*9);border-radius:99px;white-space:nowrap}
.bk-tat i{font-style:normal;color:#ffd76a}
.bk-s div{position:absolute;transform:translate(-50%,-100%);background:#c8342b;color:#fff;font-weight:900;font-size:calc(var(--k)*17);padding:calc(var(--k)*5) calc(var(--k)*12);border-radius:99px;white-space:nowrap;animation:bk-puls .22s infinite alternate;box-shadow:0 0 0 calc(var(--k)*3) #fff8}
.bk-s kbd{font:inherit;background:#fff;color:#c8342b;border-radius:calc(var(--k)*5);padding:0 calc(var(--k)*6);margin-left:calc(var(--k)*4)}
.bk-r{width:100%;height:100%;box-shadow:inset 0 0 calc(var(--k)*130) #d8301c;opacity:0}
.bk-r.an{animation:bk-rot 1s infinite}
.bk-p{z-index:3}.bk-m small{display:block;font-size:.42em;color:#fff;margin-top:.1em}
.bk-b.gold .bk-i{background:#ffdf6b;box-shadow:0 0 0 calc(var(--k)*3) #b9860f,0 0 calc(var(--k)*26) #ffc93a}.bk-b.gold .bk-i:after{border-top-color:#ffdf6b}.bk-b.gold .bk-g{background:#a87d1c}.bk-b.gold.gut .bk-i{background:#fffaf0}.bk-b.gold.passt .bk-i{background:#fff7cf}
.bk-m{width:100%;top:41%!important;z-index:4;text-align:center;font-weight:900;font-size:calc(var(--k)*46);color:#fff;text-shadow:0 calc(var(--k)*3) 0 #0009,0 0 calc(var(--k)*24) #000c;animation:bk-gross 1.5s forwards}
@keyframes bk-hop{from{scale:.7;opacity:0}}
@keyframes bk-pfeil{to{translate:0 calc(var(--k)*-13)}}
@keyframes bk-auf{from{scale:.3;opacity:0}}
@keyframes bk-zitter{0%,100%{rotate:-1.4deg}50%{rotate:1.6deg}}
@keyframes bk-nein{0%,100%{translate:0}20%,60%{translate:calc(var(--k)*-9)}40%,80%{translate:calc(var(--k)*9)}}
@keyframes bk-puls{from{scale:1}to{scale:1.13}}
@keyframes bk-hoch{0%{scale:.4;opacity:0;translate:0 0}14%{scale:1.25;opacity:1}28%{scale:1}70%{opacity:1}100%{translate:0 calc(var(--k)*-62);opacity:0}}
@keyframes bk-rot{0%,100%{opacity:.25}15%{opacity:.75}}
@keyframes bk-gross{0%{scale:2.2;opacity:0}14%{scale:1;opacity:1}78%{opacity:1}100%{scale:.94;opacity:0}}
`;
export class Tafel {
  constructor(g) { this.d = g.html(`<style>${CSS}</style><div class="bk"></div>`).lastElementChild; this.rot = this._neu('bk-r'); this.wahl = this._neu('bk-tat'); this.wahl.innerHTML = '<div></div>'; this.warn = this._neu('bk-s'); this.pfeil = this._neu('bk-pf aus'); this.pfeil.innerHTML = '<svg viewBox="0 0 40 40"><path d="M13 4h14v14h9L20 37 4 18h9z" fill="#ffce4a" stroke="#3a2a12" stroke-width="2.5" stroke-linejoin="round"/></svg>'; this.kaethe = this._neu('bk-k aus'); this.kaethe.innerHTML = '<b>Käthe</b><span></span>'; this.k = 1; }
  _neu(c) { const d = document.createElement('div'); d.className = c; this.d.append(d); return d; }
  mass(k) { if (k !== this.k) { this.k = k; this.d.style.setProperty('--k', k + 'px'); } }
  /** Blase einer Kundin. b: { zeilen: [{was:[..zeichen], getraenk}] } */
  blase(n = 0) { const d = this._neu('bk-b neu aus'); d.innerHTML = '<div class="bk-i" data-n="' + (n + 1) + '"><div class="bk-t"></div><div class="bk-l"></div><div class="bk-g"><i></i></div></div>'; const [i] = d.children; return { d, t: i.children[0], l: i.children[1], g: i.children[2].firstChild, key: '' }; }
  /** liste: [[{z, cls, pfeil?, strich?}]] */
  fuelle(b, liste) { const h = liste.map((r) => `<div class="bk-z">${r.map((q) => (q.strich ? '<s></s>' : q.pfeil ? '<u>›</u>' : '') + `<span class="${q.cls ?? ''}">${ZEICHEN[q.z]}</span>`).join('')}</div>`).join(''); if (h !== b.key) { b.key = h; b.h = 0; b.l.innerHTML = h; b.l.classList.toggle('eng', liste.length > 1 || (liste[0]?.length ?? 0) > 4); } }
  /** Höhe der Blase in Bildpunkten, nur nach einer Änderung neu gemessen */
  hoehe(b) { return b.h ||= b.d.firstChild.offsetHeight; }
  text(b, t) { if (b.tx !== t) { b.tx = t; b.h = 0; b.t.textContent = t; } }
  geduld(b, f) { const q = Math.round(f * 100); if (b.q === q) return; b.q = q; b.g.style.transform = `scaleX(${f})`; b.g.style.background = f > .55 ? '#4c9b52' : f > .28 ? '#e0a21c' : '#d3392a'; }
  setze(d, x, y, an) { if (d._x !== x || d._y !== y) { d._x = x; d._y = y; d.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; } if (an !== undefined && d._an !== an) { d._an = an; d.classList.toggle('aus', !an); } }
  stoss(b, c) { b.d.classList.remove(c); void b.d.offsetWidth; b.d.classList.add(c); clearTimeout(b.tm); b.tm = setTimeout(() => b.d.classList.remove(c), 420); }
  /** fleck: je Stelle nur eine Meldung, die neue ersetzt die alte */
  zahl(x, y, t, farbe = '#fff', groesse = 24, fleck) { const d = this._neu('bk-p'); if (fleck) { const F = this.flecken ??= {}; F[fleck]?.remove(); F[fleck] = d; } d.style.cssText = `transform:translate(${x.toFixed(0)}px,${y.toFixed(0)}px);color:${farbe};font-size:calc(var(--k)*${groesse})`; const s = document.createElement('span'); s.textContent = t; d.append(s); setTimeout(() => d.remove(), 1200); }
  gross(t, farbe = '#fff', unter = '') { this._gross?.remove(); const d = this._gross = this._neu('bk-m'); d.textContent = t; d.style.color = farbe; if (unter) { const s = document.createElement('small'); s.textContent = unter; d.append(s); } setTimeout(() => d.remove(), 1550); }
  tat(x, y, t) { const e = this.wahl.firstChild; if (this._t !== t) { this._t = t; e.innerHTML = t; e.style.display = t ? '' : 'none'; } if (t) this.setze(this.wahl, x, y); }
  warnung(x, y, t) { if (this._w !== t) { this._w = t; this.warn.innerHTML = t ? `<div>${t}</div>` : ''; } if (t) this.setze(this.warn, x, y); }
  still() { this.kaethe.classList.add('aus'); }
  sagt(t) { const s = this.kaethe.querySelector('span'); s.textContent = t; this.kaethe.classList.remove('neu', 'aus'); void this.kaethe.offsetWidth; this.kaethe.classList.add('neu'); }
}
