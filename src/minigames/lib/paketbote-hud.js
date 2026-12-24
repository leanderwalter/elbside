// Anzeige für "Wurf frei Haus" (paketbote): Tourenkarte, Ladung, Kette, Wurfkarte, Zeichen an den Adressen, hochspringende Zahlen.
export const ZEICHEN = {
  paket: ['#a9713c', 'M3 7.2 12 3l9 4.2v9.6L12 21l-9-4.2z', 'M3 7.2l9 4.2 9-4.2M12 11.400V21M7.500 5.100l9 4.200v3.200'],
  huhn: ['#d8483c', 'M3.500 12.500c1.200.900 2.400.800 3.700.200C8 7 9.800 3.500 13.500 3.500c2.200 0 3.600 1.400 3.700 3.300l3.300 1.500-3.200.900c-.1 2.300 1.200 3.500 1.200 5.900 0 3.600-3 5.900-7 5.900-4.600 0-7.600-3.300-8-8.500z', 'M14.600 6.900h.1M8.500 14.500c1.500 1.600 3.600 1.800 5.300.4'],
  kugel: ['#6a35c9', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M10 7.500h.1M13.600 7.300h.1M12.200 10.500h.1'],
  prospekt: ['#e0a91c', 'M5 3h11l4 4v14H5z', 'M8.500 9.500h8M8.500 13h8M8.500 16.500h5'],
  tinte: ['#2450c8', 'M9 3h6v4.300l3.500 3.700V21h-13V11L9 7.300z', 'M9 6h6M8.500 14h7'],
};
const svg = (k, s = 1.5) => `<svg viewBox="0 0 24 24" style="width:${s}em;height:${s}em"><path d="${ZEICHEN[k][1]}" fill="${ZEICHEN[k][0]}" stroke="#fff6e2" stroke-width="1.3" stroke-linejoin="round"/><path d="${ZEICHEN[k][2]}" fill="none" stroke="#fff6e2" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const CSS = `
.els-karte,.els-tacho,.els-marken{visibility:hidden!important}.els-ort{display:none!important}
.pb{position:absolute;inset:0;overflow:hidden;font:600 var(--ui,16px)/1.2 var(--schrift-text,"Avenir Next",Arial,sans-serif);color:var(--papier,#f3ead6);--pl:var(--schrift-plakat,"Avenir Next Condensed","Arial Narrow",sans-serif)}
.pb-platte{position:absolute;background:linear-gradient(180deg,rgb(24 62 58/.94),rgb(12 38 37/.94));box-shadow:inset 0 0 0 .07em rgb(243 234 214/.22),0 .2em .7em rgb(5 15 15/.4);border-radius:.18em}
.pb-karte{right:1.1em;bottom:1.1em;width:21.6em;padding:.35em .35em .3em}.pb-karte canvas{display:block;width:100%;border-radius:.1em}
.pb-karte p{display:flex;justify-content:space-between;margin:.3em .35em .1em;font:800 .92em/1 var(--pl);letter-spacing:.04em;text-transform:uppercase}.pb-karte p i{font-style:normal;color:var(--messing,#d9a441)}
.pb-lad{left:1.1em;bottom:1.1em;width:15em;padding:.6em .8em .7em}body:has(.em-rad:not([hidden])) .pb-lad{bottom:2.9em}.pb-lad b,.pb-hand small{font:800 .82em/1 var(--pl);letter-spacing:.09em;text-transform:uppercase;opacity:.85}
.pb-lad .bk{position:relative;height:.72em;margin-top:.4em;background:rgb(243 234 214/.16);border-radius:.1em;overflow:hidden}.pb-lad .bk i{position:absolute;inset:0;transform-origin:0 50%;background:#7fbf6a}
.pb-lad.eng{animation:pb-zitter .11s infinite}.pb-lad ul{list-style:none;margin:.5em 0 0;padding:0;display:grid;gap:.28em}.pb-lad li{display:flex;align-items:center;gap:.5em;font-size:.88em;line-height:1.1}.pb-lad li.weg{opacity:.38;text-decoration:line-through}
@keyframes pb-zitter{25%{transform:translate(.09em,-.06em)}50%{transform:translate(-.08em,.05em)}75%{transform:translate(.05em,.08em)}}
.pb-hand{left:50%;bottom:1.1em;transform:translateX(-50%);display:flex;align-items:center;gap:.75em;padding:.5em 1em .5em .7em;transition:opacity .15s,box-shadow .1s;white-space:nowrap}.pb-hand strong{display:block;font:800 1.45em/1.05 var(--pl);letter-spacing:.01em}.pb-hand em{font:800 1.5em/1 var(--pl);color:var(--messing,#d9a441);min-width:2.6em;text-align:right}.pb-hand.gut{box-shadow:inset 0 0 0 .16em #8fe07a,0 .2em .7em #0008}
.pb-kette{left:50%;top:6.1em;transform:translateX(-50%);padding:.3em .95em .5em;text-align:center;background:var(--siegel,#b5392b);transition:opacity .2s}.pb-kette b{font:800 1.5em/1.05 var(--pl);letter-spacing:.02em}.pb-kette b i{font-style:normal;color:#ffdf8a;margin-left:.35em}.pb-kette div{height:.32em;background:rgb(0 0 0/.3);margin-top:.22em;min-width:10em}.pb-kette div i{display:block;height:100%;background:#ffdf8a;transform-origin:0 50%}.pb-kette.puls{animation:pb-puls .28s}
@keyframes pb-puls{40%{transform:translateX(-50%) scale(1.24)}}
.pb-ruf{position:absolute;left:50%;top:21.5%;transform:translateX(-50%);text-align:center;width:90%;transition:opacity .25s}.pb-ruf b{display:block;font:800 2.5em/1 var(--pl);text-transform:uppercase;letter-spacing:.01em;text-shadow:.035em .028em 0 var(--siegel,#b5392b),0 .05em .3em rgb(9 20 20/.7)}.pb-ruf span{font:italic 600 1.12em/1.35 var(--schrift-buch,Georgia,serif);text-shadow:0 .06em .16em #000c,0 0 .7em #000a}
.pb-ruf.neu b{animation:pb-stempel .22s cubic-bezier(.2,.8,.3,1)}@keyframes pb-stempel{from{transform:scale(1.35);opacity:0}}
.pb-pop{position:absolute;left:0;top:0;will-change:transform;pointer-events:none}.pb-pop span{display:block;transform:translate(-50%,-50%);white-space:nowrap;font:800 1.5em/1 var(--pl);text-shadow:.05em .05em 0 #14110fcc,0 0 .35em #000a;animation:pb-hoch 1.35s cubic-bezier(.15,.8,.3,1) forwards}.pb-pop.gross span{font-size:2.6em;color:#ffdf8a}.pb-pop.schlecht span{color:#ff9d8c}.pb-pop.gut span{color:#b9ec9f}
.pb-pop.sag span{font:600 1.02em/1.3 var(--schrift-text,"Avenir Next",Arial,sans-serif);color:#2a2320;background:#fff6e2;padding:.42em .8em;border-radius:.75em;text-shadow:none;box-shadow:0 .15em .5em #0007;transform:translate(-50%,-115%);animation:pb-sag 3s forwards}.pb-pop.sag span::after{content:'';position:absolute;left:50%;top:99%;border:.42em solid transparent;border-top-color:#fff6e2;transform:translateX(-50%)}
@keyframes pb-sag{0%{transform:translate(-50%,-90%) scale(.5);opacity:0}6%{transform:translate(-50%,-115%) scale(1.05);opacity:1}9%,92%{transform:translate(-50%,-115%);opacity:1}100%{transform:translate(-50%,-125%);opacity:0}}
@keyframes pb-hoch{0%{transform:translate(-50%,-10%) scale(.5);opacity:0}14%{transform:translate(-50%,-70%) scale(1.18);opacity:1}26%{transform:translate(-50%,-70%) scale(1)}72%{opacity:1}100%{transform:translate(-50%,-190%);opacity:0}}
.pb-z{position:absolute;left:0;top:0;will-change:transform;transition:opacity .2s}.pb-z>div{position:absolute;transform:translate(-50%,-100%);display:flex;flex-direction:column;align-items:center}.pb-z .m{width:2.35em;height:2.35em;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:var(--siegel,#b5392b);box-shadow:0 0 0 .12em #fff6e2,0 .15em .5em #000a;display:grid;place-items:center}.pb-z .m svg{transform:rotate(45deg)}
.pb-z .n{margin-bottom:.45em;padding:.16em .5em .12em;background:rgb(12 34 33/.86);font:700 .92em/1.15 var(--pl);white-space:nowrap;border-radius:.12em}.pb-z .n i{font-style:normal;color:#ffd77a;margin-left:.3em}.pb-z.fern .n{display:none}.pb-z.fern .m{font-size:.68em;opacity:.8}.pb-z.an .m{background:#3f8f3a}.pb-z.express .m{background:#d99a1c;animation:pb-ex .5s infinite alternate}@keyframes pb-ex{to{box-shadow:0 0 0 .3em #ffe39a,0 0 1.2em #ffd45a}}.pb-z.rand .m{border-radius:50%}.pb-z.ziel{opacity:0}.pb-z.li>div{transform:translate(-1.18em,-100%);align-items:flex-start}.pb-z.re>div{transform:translate(calc(-100% + 1.18em),-100%);align-items:flex-end}.pb-z.stumm .n{visibility:hidden}.pb-z.lose .m{background:#2a2622;animation:pb-ex .4s infinite alternate}
.pb-rand{position:absolute;inset:0;opacity:0;box-shadow:inset 0 0 9em 2em rgb(181 40 28/.75)}.pb-zeit{position:absolute;inset:0;opacity:0;transition:opacity .12s;background:radial-gradient(ellipse 75% 70% at 50% 50%,transparent 55%,rgb(14 40 60/.62))}
.pb-hand .hilf{color:#ffdf8a;opacity:1}
@media(max-width:900px){.pb-karte{width:15em}.pb-lad{width:11em}.pb-lad ul{display:none}.pb-hand strong{font-size:1.15em}}
/* Finger: rechts unten sitzen die Knöpfe, links unten der Stick. Karte und Ladung wandern nach links oben */
.em-finger .pb-karte{right:auto;bottom:auto;left:.7em;top:.7em;width:13em}.em-finger .pb-karte p{font-size:.74em}.em-finger .pb-lad{left:.7em;bottom:auto;top:8.6em;width:13em;box-sizing:border-box;padding:.4em .7em .5em}.em-finger .pb-lad ul{display:none}.em-finger .pb-hand{bottom:.5em}.em-finger .pb-kette{top:5.4em}
`;
const X0 = -252, X1 = 348, Z0 = -152, Z1 = 112;
export class Hud {
  constructor(g, ziele) {
    this.g = g; this.ziele = ziele; this.V = new g.THREE.Vector3(); this.pops = []; this.el = g.html(`<style>${CSS}</style><div class="pb"><div class="pb-zeit"></div><div class="pb-rand"></div><div class="pb-zz"></div>
<div class="pb-ruf" style="opacity:0"><b></b><span></span></div><div class="pb-platte pb-kette" style="opacity:0"><b></b><div><i></i></div></div>
<div class="pb-platte pb-lad"><b>Ladung</b><div class="bk"><i></i></div><ul></ul></div><div class="pb-platte pb-hand"><span class="ic"></span><div><small></small><strong></strong></div><em></em></div>
<div class="pb-platte pb-karte"><canvas></canvas><p><span>Tour</span><i></i></p></div></div>`);
    const q = (s) => this.el.querySelector(s); Object.assign(this, { pb: q('.pb'), zz: q('.pb-zz'), rufEl: q('.pb-ruf'), kette: q('.pb-kette'), lad: q('.pb-lad'), hand: q('.pb-hand'), karte: q('.pb-karte canvas'), rest: q('.pb-karte p i'), rand: q('.pb-rand'), zeit: q('.pb-zeit') });
    this.balken = this.lad.querySelector('.bk i'); this.kb = this.kette.querySelector('b'); this.ki = this.kette.querySelector('div i'); this.hS = this.hand.querySelector('small'); this.hB = this.hand.querySelector('strong'); this.hE = this.hand.querySelector('em'); this.hI = this.hand.querySelector('.ic'); this.alt = {};
    for (const z of ziele) { const d = document.createElement('div'); d.className = 'pb-z'; d.innerHTML = `<div><span class="n"></span><span class="m"></span></div>`; this.zz.append(d); z.dom = d; z.domN = d.querySelector('.n'); z.domM = d.querySelector('.m'); }
    this.tK = 0;
  }
  setze(k, v, f) { if (this.alt[k] !== v) { this.alt[k] = v; f(v); } }
  symbole() { for (const z of this.ziele) z.domM.innerHTML = svg(z.art); this.besonders(); }
  /** Liste der besonderen Pakete an Bord */
  besonders() { const T = { huhn: 'Huhn: lockt Hunde an', kugel: 'Kugel: zieht das Rad', tinte: 'Tinte: hasst Stöße' }; this.lad.querySelector('ul').innerHTML = this.ziele.filter((z) => T[z.sonder]).map((z) => `<li class="${z.fertig || z.art !== z.sonder ? 'weg' : ''}">${svg(z.sonder, 1.35)}<span>${T[z.sonder]}</span></li>`).join(''); }
  ruf(a, b = '', ms = 1900) { this.rufEl.querySelector('b').textContent = a; this.rufEl.querySelector('span').textContent = b; this.rufEl.style.opacity = 1; this.rufEl.classList.remove('neu'); void this.rufEl.offsetWidth; this.rufEl.classList.add('neu'); this.rufT = ms / 1000; }
  pop(p, text, cls = '', zeile = 0) { const d = document.createElement('div'); d.className = 'pb-pop ' + cls; const s = document.createElement('span'); s.textContent = text; d.append(s); this.pb.append(d); this.pops.push({ d, x: p.x, y: p.y + (zeile ? 2 : 0), z: p.z, t: 1.35, zeile, fest: cls === 'gross' || zeile > 0 }); if (this.pops.length > 9) this.pops.shift().d.remove(); }
  /** Sprechblase, bleibt im Bild und vor der Wand */
  sag(p, text, sek = 3) { const d = document.createElement('div'), s = document.createElement('span'); d.className = 'pb-pop sag'; s.textContent = text; d.append(s); this.pb.append(d); this.pops.push({ d, x: p.x, y: p.y, z: p.z, t: sek, sag: true }); }
  puls() { this.kette.classList.remove('puls'); void this.kette.offsetWidth; this.kette.classList.add('puls'); }

  // --- Karte ---
  async grundkarte() {
    const { world } = this.g, k = 3, W = (X1 - X0) * k, H = (Z1 - Z0) * k, c = this.basis = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), T = (p, i) => [(p[i] - X0) * k, (p[i + 1] - Z0) * k];
    x.fillStyle = '#e4d8ba'; x.fillRect(0, 0, W, H); x.lineCap = x.lineJoin = 'round';
    const linie = (e, f, w) => { x.strokeStyle = f; x.lineWidth = w; x.beginPath(); for (let i = 0; i < e.p.length; i += 2) x[i ? 'lineTo' : 'moveTo'](...T(e.p, i)); x.stroke(); }, nah = (e) => { for (let i = 0; i < e.p.length; i += 2) if (e.p[i] > X0 - 60 && e.p[i] < X1 + 60 && e.p[i + 1] > Z0 - 60 && e.p[i + 1] < Z1 + 60) return true; return false; }, E = world.roads.edges.filter((e) => e.c <= 6 && nah(e));
    x.fillStyle = '#c8b48c'; for (let tx = Math.floor((X0 + 5120) / 512); tx <= Math.floor((X1 + 5120) / 512); tx++) for (let tz = Math.floor((Z0 + 4096) / 512); tz <= Math.floor((Z1 + 4096) / 512); tz++) for (const b of await world.tileBuildings(tx, tz)) { if (b.pts[0] < X0 - 40 || b.pts[0] > X1 + 40 || b.pts[1] < Z0 - 40 || b.pts[1] > Z1 + 40) continue; x.fillStyle = b.x || b.k === 6 ? '#a98c5e' : '#c8b48c'; x.beginPath(); for (let i = 0; i < b.pts.length; i += 2) x[i ? 'lineTo' : 'moveTo'](...T(b.pts, i)); x.fill(); }
    for (const e of E) linie(e, '#8f7f62', (e.c <= 5 ? 8.6 : 5) * k * .62 + 5); for (const e of E) linie(e, e.s === 1 ? '#fbf3df' : '#cfe3ea', (e.c <= 5 ? 8.6 : 5) * k * .62);
    x.fillStyle = '#b5281c'; for (const e of E) if (e.ow && e.len > 9) for (let s = Math.min(9, e.len / 2); s < e.len; s += 26) { const a = world.roads.at(e, s), [u, v] = T([a.x, a.z], 0); x.save(); x.translate(u, v); x.rotate(-a.heading); x.beginPath(); x.moveTo(0, -15); x.lineTo(9.5, 8); x.lineTo(0, 3); x.lineTo(-9.5, 8); x.fill(); x.restore(); }
    x.fillStyle = '#5d4c33'; x.textAlign = 'center'; x.font = '700 24px "Avenir Next Condensed","Arial Narrow",sans-serif'; for (const [n, a, b] of [['MARKT', 0, 14]]) x.fillText(n, (a - X0) * k, (b - Z0) * k);
    this.karte.width = 720; this.karte.height = Math.round(720 * H / W); this.pf = Object.fromEntries(Object.entries(ZEICHEN).map(([n, v]) => [n, [v[0], new Path2D(v[1]), new Path2D(v[2])]]));
  }
  zeichneKarte(s) {
    const c = this.karte, x = c.getContext('2d'), k = c.width / (X1 - X0), T = (a, b) => [Math.max(10, Math.min(c.width - 10, (a - X0) * k)), Math.max(10, Math.min(c.height - 10, (b - Z0) * k))], t = this.g.time; x.drawImage(this.basis, 0, 0, c.width, c.height);
    for (const z of this.ziele) if (z.fertig) { const [u, v] = T(z.mx, z.mz); x.fillStyle = '#4f8a3e'; x.beginPath(); x.arc(u, v, 8, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2.6; x.beginPath(); x.moveTo(u - 4, v); x.lineTo(u - 1, v + 3.5); x.lineTo(u + 4.5, v - 3.5); x.stroke(); }
    for (const z of this.ziele) if (!z.fertig) { const w = z.lose, [u, v] = w ? T(w.b.x, w.b.z) : T(z.mx, z.mz), [f, a, b] = this.pf[z.art], gr = (z === s.ziel ? 1.5 : 1.18) * (z.express ? 1.15 + Math.sin(t * 9) * .15 : 1); if (z.express || w) { x.fillStyle = w ? '#2a262288' : '#ffc93388'; x.beginPath(); x.arc(u, v, 19 + Math.sin(t * 9) * 4, 0, 7); x.fill(); } x.save(); x.translate(u, v); x.scale(gr, gr); x.translate(-12, -12); x.lineJoin = 'round'; x.strokeStyle = z === s.ziel ? '#fff' : '#fff6e2'; x.lineWidth = 5; x.stroke(a); x.fillStyle = f; x.fill(a); x.strokeStyle = '#fff6e2'; x.lineWidth = 1.6; x.stroke(b); x.restore(); }
    x.lineWidth = 1.5; x.strokeStyle = '#7a5a10'; x.fillStyle = '#f2c22e'; for (const q of s.kaesten ?? []) if (!q.fertig) { const [u, v] = T(q.mx, q.mz); x.fillRect(u - 4, v - 4, 8, 8); x.strokeRect(u - 4, v - 4, 8, 8); }
    x.fillStyle = '#6b3a20'; for (const h of s.hunde) if (h.wach) { const [u, v] = T(h.x, h.z); x.beginPath(); x.arc(u, v, 6, 0, 7); x.fill(); }
    const [u, v] = T(s.rad.x, s.rad.z); x.save(); x.translate(u, v); x.rotate(-s.rad.h); x.beginPath(); x.moveTo(0, -17); x.lineTo(11.5, 12); x.lineTo(0, 6); x.lineTo(-11.5, 12); x.closePath(); x.fillStyle = '#0f6d66'; x.strokeStyle = '#fff'; x.lineWidth = 4; x.stroke(); x.fill(); x.restore();
  }

  // --- je Bild (Kamera ist fertig) ---
  bild(s, cam, dt) {
    if ((this.tM = (this.tM ?? 0) - dt) <= 0) { this.tM = .7; this.mass = [this.pb.clientWidth, this.pb.clientHeight, parseFloat(getComputedStyle(this.pb).fontSize) || 16]; } const [w, h, u] = this.mass, V = this.V; let best = [];
    for (const z of this.ziele) if (!z.fertig) { z.d2 = Math.hypot((z.lose ? z.lose.b.x : z.mx) - s.rad.x, (z.lose ? z.lose.b.z : z.mz) - s.rad.z); best.push(z); } best.sort((a, b) => a.d2 - b.d2); const kasten = this.kasten ??= []; kasten.length = 0; const reihe = [...best.filter((z) => z === s.ziel || z.express || z.lose), ...best.filter((z) => z !== s.ziel && !z.express && !z.lose)];
    for (const z of this.ziele) if (z.fertig) this.setze('z' + z.i, 'aus', () => { z.dom.style.display = 'none'; });
    for (const z of reihe) {
      if (z.fertig) { this.setze('z' + z.i, 'aus', () => { z.dom.style.display = 'none'; }); continue; }
      const L = z.lose, rang = best.indexOf(z), an = z === s.ziel, wichtig = rang < 3 || an || z.express; V.set(L ? L.b.x : z.mx, L ? L.b.y + .9 : z.oben, L ? L.b.z : z.mz).project(cam); let x = (V.x * .5 + .5) * w, y = (-V.y * .5 + .5) * h, hinten = V.z > 1, rand = hinten || x < u * 2.2 || x > w - u * 2.2 || y < 0 || y > h;
      if (hinten) { x = w - x; y = h * .6; }
      if (rand) { const m = u * 2.2; if (hinten) x = x < w / 2 ? m : w - m; x = Math.max(m, Math.min(w - m, x)); y = Math.max(u * 8.4, Math.min(h - m * 6, y)); }
      const zeig = !rand || wichtig && rang < 4; this.setze('z' + z.i, zeig ? 'an' : 'aus', (v) => { z.dom.style.display = v === 'an' ? '' : 'none'; }); if (!zeig) continue;
      // Schilder bleiben ganz im Bild und decken sich nicht zu: am Rand rückt das fernere nach unten, im Bild schweigt es
      const seite = x < u * 8 ? ' li' : x > w - u * 8 ? ' re' : '', bw = wichtig ? ((z.domN.textContent.length || 14) * .47 + 1.2) * u : 0, bx = seite === ' li' ? x - u * 1.2 : seite ? x + u * 1.2 - bw : x - bw / 2; let stumm = '';
      if (wichtig) { const hoch = rand ? 4.3 : 1.7, oben = () => y - u * 4.2, trifft = () => kasten.find((k) => bx < k.x + k.w && k.x < bx + bw && oben() < k.y + k.h && k.y < oben() + hoch * u); let k = trifft(); if (rand) for (let n = 0, ab = y < h * .5; k && n < 4; n++) { y = ab ? k.y + k.h + u * 4.4 : k.y - u * .4; k = trifft(); } if (k) stumm = ' stumm'; else kasten.push({ x: bx, y: oben(), w: bw, h: hoch * u }); }
      z.dom.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; const cls = 'pb-z' + (wichtig ? '' : ' fern') + (an && s.zone ? ' an' : '') + (z.express ? ' express' : '') + (rand ? ' rand' : '') + (L ? ' lose' : '') + (an && s.zielen ? ' ziel' : '') + seite + stumm; this.setze('c' + z.i, cls, (v) => { z.dom.className = v; });
      if (wichtig) this.setze('t' + z.i, (L ? 1e6 : z.express ? 1e5 + Math.ceil(z.express) * 1e3 : 0) + Math.round(z.d2 / 2) * 2, () => { z.domN.innerHTML = (L ? 'Verloren! ' : z.kurz) + (z.express ? `<i>Express ${Math.ceil(z.express)} s</i>` : '') + `<i>${Math.round(z.d2 / 2) * 2} m</i>`; });
    }
    for (const p of this.pops) { p.t -= dt; V.set(p.x, p.y, p.z).project(cam); const hinten = V.z > 1, ok = !hinten || p.fest, nah = p.fest || Math.abs(V.x) < 1.25; if (hinten) { V.x = -V.x; V.y = .3; } /* Trefferzahlen bleiben im Bild, auch wenn das Haus schon hinter dir liegt */ p.d.style.display = ok ? '' : 'none'; if (ok) p.d.style.transform = `translate(${(p.sag || nah ? Math.max(u * 8, Math.min(w - u * 8, (V.x * .5 + .5) * w)) : (V.x * .5 + .5) * w).toFixed(1)}px,${(Math.max(p.fest ? u * 11 : h * .16, Math.min(h * .74, (-V.y * .5 + .5) * h)) + (p.zeile ? .9 + p.zeile * 1.65 : 0) * u).toFixed(1)}px)`; if (p.t <= 0) p.d.remove(); } this.pops = this.pops.filter((p) => p.t > 0);
    if (this.rufT != null && (this.rufT -= dt) <= 0) { this.rufEl.style.opacity = 0; this.rufT = null; }
    // Ladung, Kette, Hand
    const l = s.wackel; this.balken.style.transform = `scaleX(${l.toFixed(3)})`; this.setze('lf', l > .7 ? 2 : l > .4 ? 1 : 0, (v) => { this.balken.style.background = ['#7fbf6a', '#e6b13c', '#e2533c'][v]; this.lad.classList.toggle('eng', v === 2); });
    this.setze('k', s.kette > 0 ? s.kette : 0, (v) => { this.kette.style.opacity = v ? 1 : 0; if (v) this.kb.innerHTML = `Kette ${v}<i>×${String(s.mal).replace('.', ',')}</i>`; }); if (s.kette) this.ki.style.transform = `scaleX(${Math.max(0, s.ketteT / s.ketteMax).toFixed(3)})`;
    const z = s.ziel; const hilf = z && s.stat.treffer + s.stat.kasten < 2 ? s.zielen ? 2 : 1 : 0; this.setze('h', (z ? z.i + z.art + z.versuch : 'w') + '/' + hilf, () => { this.hI.innerHTML = svg(z ? z.art : 'prospekt', 2.3); this.hS.classList.toggle('hilf', hilf > 0); this.hS.textContent = hilf === 2 ? 'Loslassen, wenn es grün wird' : hilf ? `${this.g.ctx.touch?.on ? '„Wurf“' : this.g.ctx.input.lastDevice === 'gamepad' ? this.g.ctx.input.label('fire') : 'X oder Maus'} gedrückt halten` : z ? z.ware : 'Kein Ziel in Wurfweite'; this.hB.textContent = z ? `${z.kurz}${z.balkon ? ', Balkon' : ''}` : 'Werbeprospekt'; this.hand.style.opacity = z ? 1 : .55; });
    this.setze('hd', z ? Math.round(z.weit) : -1, (v) => { this.hE.textContent = v >= 0 ? v + ' m' : ''; }); this.setze('hg', !!(s.zielen && s.zone), (v) => this.hand.classList.toggle('gut', v)); this.setze('sl', !!s.zielen, (v) => { this.zeit.style.opacity = v ? 1 : 0; this.rufEl.style.filter = v ? 'opacity(.3)' : ''; });
    this.setze('n', this.ziele.filter((q) => q.fertig).length, (v) => { this.rest.textContent = `${v} von ${this.ziele.length} zugestellt`; });
    if ((this.tK -= dt) <= 0) { this.tK = .06; this.zeichneKarte(s); }
  }
}
