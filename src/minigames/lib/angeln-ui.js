// Angeln: Anzeigen über dem Bild. Tiefenlot, Schnurwaage, Tasten, Fangkarte, Fangbuch. Nutzt Farben und Klassen aus ui/ui.css (mit Rückfallwerten).
import * as THREE from 'three';
import { t } from '../../core/i18n.js';
import { FISCHE, MUELL, ORTE, TIEFEN, SELTEN, kgText, MONATE } from './angeln-fische.js';
import { fischGeo, fischMaterial, muellModell } from './angeln-modelle.js';
import { klemm } from './angeln-hilfen.js';
import { knoepfe } from '../../ui/touch-spiele.js';

const CSS = `
.angeln{--pp:var(--papier,#f3ead6);--gr:var(--gruen,#0f2f2e);--tt:var(--tinte,#14110f);--rt:var(--siegel,#b5392b);--ms:var(--messing,#d9a441);--pl:var(--schrift-plakat,"Avenir Next Condensed","Arial Narrow",sans-serif);--bu:var(--schrift-buch,Georgia,serif);position:absolute;inset:0;font:500 var(--ui,16px)/1.35 var(--schrift-text,"Avenir Next",Arial,sans-serif);color:var(--pp);overflow:hidden}
.angeln .weg{opacity:0!important;visibility:hidden;transition:opacity .2s,visibility .2s}
.an-pl{background:linear-gradient(180deg,rgb(24 62 58/.93),rgb(12 38 37/.93));box-shadow:inset 0 0 0 .07em rgb(243 234 214/.2),0 .2em .7em rgb(5 15 15/.38);border-radius:.2em}
.an-lot{position:absolute;left:1.3em;top:50%;transform:translateY(-58%);width:9.4em;padding:.7em .8em .75em;transition:opacity .2s}
.an-lot h4{margin:0 0 .45em;font:800 .9em/1 var(--pl);letter-spacing:.07em;text-transform:uppercase;opacity:.85}
.an-lot .saeule{position:relative;height:13em;border-radius:.15em;overflow:hidden;background:linear-gradient(#7fa08f,#3f6256 28%,#1d3833 66%,#0c1d1b)}
.an-lot .stufe{position:absolute;left:0;right:0;height:33.34%;display:flex;align-items:center;gap:.45em;padding-left:.5em;font:800 1.05em/1 var(--pl);letter-spacing:.03em;color:rgb(243 234 214/.6);border-top:.06em dashed rgb(243 234 214/.22);transition:color .15s,background .15s}
.an-lot .stufe.an{color:#fff;background:rgb(217 164 65/.3)}
.an-lot .stufe.tipp{color:#ffe2a0;animation:an-tipp .4s 5 alternate}@keyframes an-tipp{to{background:rgb(217 164 65/.65)}}
.an-lot .stufe small{display:block;font:600 .72em/1.1 var(--schrift-text,Arial,sans-serif);letter-spacing:0;opacity:.85;margin-top:.15em}
.an-lot .haken{position:absolute;right:.65em;top:0;width:1.5em;transition:height .22s cubic-bezier(.3,.8,.3,1.2);border-right:.09em solid #f7f2e2}.an-lot .haken svg{position:absolute;right:-.42em;bottom:-1.05em;width:1.1em;height:1.3em;overflow:visible}
.an-lot .fuss{display:flex;gap:.35em;align-items:center;margin-top:.55em;font-size:.86em;font-weight:600}
.an-tasten{position:absolute;right:1.3em;bottom:1.4em;display:flex;flex-direction:column;align-items:flex-end;gap:.45em;transition:opacity .2s}
.an-tasten div{display:flex;align-items:center;gap:.55em;font-weight:700;text-shadow:0 .06em .22em #000c,0 0 .5em #0008}
.angeln .taste{display:inline-grid;place-items:center;min-width:1.75em;height:1.75em;padding:0 .45em;font:800 .95em/1 var(--pl);color:var(--tt);background:linear-gradient(#fff8e8,#e7dabd);border-radius:.22em;box-shadow:0 .16em 0 #8f8263,0 .22em .3em rgb(0 0 0/.4);white-space:nowrap}
.an-ruf{position:absolute;left:50%;bottom:19.6em;transform:translateX(-50%);font:800 1.75em/1.05 var(--pl);letter-spacing:.01em;text-align:center;white-space:nowrap;text-shadow:0 .05em .2em #000d,0 0 .6em #0009;transition:opacity .15s;opacity:0}.an-ruf.da{opacity:1}.an-ruf.rot{color:#ffb09d}.an-ruf.gold{color:#ffd98a}
.an-drill{position:absolute;left:50%;bottom:7.6em;transform:translateX(-50%);display:flex;align-items:center;gap:.8em;transition:opacity .2s}
.an-mitte{width:29em;padding:.65em 1em .75em}.an-kopf{display:flex;justify-content:space-between;align-items:baseline;font:800 1.15em/1 var(--pl);letter-spacing:.03em;margin-bottom:.5em}.an-kopf b{font-variant-numeric:tabular-nums;font-size:1.25em}
.an-balken{position:relative;height:1.5em;border-radius:.2em;overflow:hidden;background:linear-gradient(90deg,#8a4a3c 0,#8a4a3c 11%,#75663a 17%,#4f7a4a 26%,#5d9552 40%,#5d9552 68%,#c79a35 78%,#c9562f 84%,#a92a1d 100%)}
.an-balken::after{content:"";position:absolute;inset:0;box-shadow:inset 0 .12em .3em rgb(0 0 0/.4)}
.an-balken .haar{position:absolute;inset:0;background:repeating-linear-gradient(90deg,transparent 0 calc(10% - .08em),rgb(10 20 18/.45) calc(10% - .08em) 10%)}
.an-nadel{position:absolute;top:-.3em;bottom:-.3em;left:0;width:.34em;margin-left:-.17em;background:#fffaf0;border-radius:.1em;box-shadow:0 0 0 .1em #14110f,0 0 .5em #000a;z-index:1}
.an-skala{display:flex;justify-content:space-between;font:700 .74em/1 var(--pl);letter-spacing:.06em;text-transform:uppercase;opacity:.72;margin:.32em 0 .5em}
.an-kraft{display:flex;align-items:center;gap:.6em;font:800 .92em/1 var(--pl);letter-spacing:.04em}.an-kraft>div{position:relative;flex:1;height:.62em;border-radius:.3em;background:rgb(0 0 0/.42);overflow:hidden}.an-kraft i{position:absolute;inset:0;transform-origin:0 50%;background:linear-gradient(90deg,#e7b84e,#f0d283)}
.an-kraft .kurz{flex:.5}.an-kraft i.s{background:linear-gradient(90deg,#d8492c,#f3ead6 45%)}
.an-riss{position:absolute;inset:0;box-shadow:inset 0 0 9em rgb(170 30 15/.75);opacity:0}
.an-pfeil{width:4.7em;height:4.7em;display:grid;place-items:center;border-radius:50%;opacity:.28;transition:opacity .12s,transform .12s;position:relative}.an-pfeil svg{width:2.7em;fill:var(--pp)}.an-pfeil.an{opacity:1;background:linear-gradient(#e3b155,#b77e24);transform:scale(1.14);box-shadow:0 .2em .7em #0008;animation:an-puls .45s infinite alternate}.an-pfeil.an svg{fill:#14110f}.an-pfeil.ok{opacity:1;background:linear-gradient(#6ba05c,#3f7440);animation:none}
@keyframes an-puls{to{transform:scale(1.26)}}
.an-karte{position:absolute;left:2.4em;top:50%;width:23.5em;transform:translateY(-52%) rotate(-1deg);color:var(--tt);background:linear-gradient(170deg,#f8f0de,#f3ead6 40%,#e6dabc);padding:1.15em 1.45em 1.05em;box-shadow:0 .2em .2em #1417,0 1em 2.2em rgb(5 12 12/.5);text-align:center}
.an-karte.neu{animation:an-rein .38s cubic-bezier(.2,.9,.25,1.12)}@keyframes an-rein{from{transform:translate(-16em,-52%) rotate(-9deg);opacity:0}}
.an-karte::after{content:"";position:absolute;inset:.5em;border:.13em solid rgb(20 17 15/.75);pointer-events:none}
.an-karte .oben{font:700 .82em/1 var(--pl);letter-spacing:.13em;text-transform:uppercase;color:var(--rt)}
.an-karte img,.an-karte .platz{width:100%;height:8.6em;object-fit:contain;display:block;margin:.35em 0 .1em}
.an-karte h3{margin:0;font:800 2.35em/.95 var(--pl);text-transform:uppercase;color:var(--gr)}
.an-karte .mass{display:flex;justify-content:center;gap:1.4em;margin:.5em 0 .45em;font:800 1.45em/1 var(--pl);font-variant-numeric:tabular-nums}
.an-karte .witz{margin:0;font:500 1em/1.36 var(--bu);text-wrap:pretty}
.an-karte .plus{display:inline-block;margin-top:.6em;padding:.24em .7em .2em;background:var(--gr);color:#ffe2a0;font:800 1.5em/1 var(--pl)}
.an-karte .zurueck{margin:.55em 0 0;font-weight:700;font-size:.88em;color:#4b6a2e}
.an-karte .mehr{color:var(--rt)}
.an-karte .stempel{position:absolute;right:-1.1em;top:-.9em;transform:rotate(11deg);padding:.3em .6em .24em;border:.16em solid currentColor;color:var(--rt);background:#f3ead6;font:800 1.15em/1 var(--pl);letter-spacing:.06em;z-index:1}
.an-karte .knoepfe{display:flex;justify-content:center;gap:1.2em;margin-top:.8em;font-weight:700;font-size:.9em}.an-karte .knoepfe span{display:flex;align-items:center;gap:.45em}
.an-legende{background:linear-gradient(170deg,#fff3cf,#eccf83 60%,#d8ad52)!important}
.an-ort{position:absolute;left:0;top:0;padding:.3em .6em .32em;background:rgb(12 38 37/.72);border-radius:.18em;text-align:center;white-space:nowrap;transition:opacity .2s;opacity:0;border-bottom:.14em solid rgb(243 234 214/.35)}.an-ort b{display:block;font:800 1em/1 var(--pl);letter-spacing:.02em}.an-ort small{font:600 .74em/1.15 var(--schrift-text,Arial,sans-serif);opacity:.85}.an-ort.an{background:rgb(183 126 36/.95);border-color:#ffe2a0}.an-ort.kf{background:linear-gradient(#e3b155,#a86f1c);color:#14110f}
.an-koeder{position:absolute;left:1.3em;top:50%;transform:translateY(11.2em);padding:.5em .8em;font:800 .95em/1 var(--pl);letter-spacing:.03em;color:#ffe2a0;transition:opacity .2s;opacity:0}
.an-pop{position:absolute;left:0;top:0;font:800 2.4em/1 var(--pl);color:#ffe2a0;text-shadow:0 .06em .2em #000c,0 0 .5em #0008;white-space:nowrap;will-change:transform,opacity}
.an-buch{position:absolute;inset:0;display:grid;place-items:center;background:rgb(7 17 17/.72);z-index:5}.an-buch>div{width:min(74em,96vw);max-height:94vh;color:var(--tt);background:linear-gradient(170deg,#f8f0de,#f3ead6 45%,#e6dabc);padding:1.2em 1.6em 1.1em;box-shadow:0 1.2em 2.6em #000a}
.an-buch header{display:flex;align-items:baseline;gap:1em;border-bottom:.17em solid var(--tt);padding-bottom:.4em;margin-bottom:.65em}.an-buch h2{margin:0;font:800 2.2em/.95 var(--pl);text-transform:uppercase;color:var(--gr)}.an-buch header p{margin:0;font:500 1em/1.2 var(--bu);flex:1}.an-buch header span{font-weight:700}
.an-gitter{display:grid;grid-template-columns:repeat(8,1fr);gap:.42em}.an-gitter div{padding:.3em .3em .35em;text-align:center;background:rgb(20 17 15/.05);min-width:0}.an-gitter div.da{background:rgb(255 252 240/.75);box-shadow:inset 0 0 0 .06em rgb(20 17 15/.25)}.an-gitter div.gold{background:linear-gradient(#ffe9ae,#e8c56e)}
.an-gitter img{width:100%;height:3.5em;object-fit:contain;display:block}.an-gitter div:not(.da) img{filter:brightness(0);opacity:.2}.an-gitter b{display:block;font:800 .92em/1.05 var(--pl);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.an-gitter small{display:block;font:600 .7em/1.2 var(--schrift-text,Arial);opacity:.75;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.angeln.finger .an-tasten{display:none}.angeln.finger .an-lot{top:.5em;transform:none;font-size:.88em}.angeln.finger .an-lot .saeule{height:9.4em}.angeln.finger .an-drill{font-size:.86em;bottom:9.3em}.angeln.finger .an-ruf{bottom:16.4em;font-size:1.45em}.angeln.finger .an-karte{font-size:.86em;left:1.2em}.angeln.finger .an-koeder{top:auto;bottom:.8em;left:auto;right:26em;transform:none}`;
const PFEIL = (l) => `<svg viewBox="0 0 24 24"><path d="${l ? 'M15.500 3.500v5H22v7h-6.500v5L2.500 12z' : 'M8.500 3.500v5H2v7h6.500v5L21.500 12z'}"/></svg>`;
const ORT_TIPP = { schilf: 'Hecht, Schleie, Karpfen', korb: 'Barsch und Fundstücke', kante: 'Brasse, Barbe', kolk: 'tief: Zander, Aal, Wels', ringe: 'flach: Rapfen, Döbel' };
const ZEIT = ['Winter', 'Frühling', 'Sommer', 'Herbst'];
export class Anzeige {
  constructor(g) {
    this.g = g; this.ctx = g.ctx; this.bilder = new Map();
    const d = this.el = g.html(`<style>${CSS}</style><div class="angeln"><div class="an-riss"></div>
<div class="an-lot an-pl weg"><h4>Tiefe</h4><div class="saeule">${TIEFEN.map((s, i) => `<div class="stufe" style="top:${i * 33.33}%"><span>${s}<small>${['bei Ringen', 'bei Schatten', 'bei Blasen'][i]}</small></span></div>`).join('')}<div class="haken"><svg viewBox="0 0 11 13"><path d="M8.500 0v8.200a3.600 3.600 0 0 1-7.200 0V6.500l2 2" fill="none" stroke="#f7f2e2" stroke-width="1.500" stroke-linecap="round" stroke-linejoin="round"/></svg></div></div><div class="fuss"></div></div>
<div class="an-koeder an-pl">Köderfisch am Haken</div><div class="an-tasten"></div><div class="an-ruf"></div>
<div class="an-drill weg"><div class="an-pfeil l">${PFEIL(1)}</div><div class="an-mitte an-pl"><div class="an-kopf"><span></span><b></b></div><div class="an-balken"><div class="haar"></div><div class="an-nadel"></div></div><div class="an-skala"><span>zu locker</span><span>gut so</span><span>reißt</span></div><div class="an-kraft"><span>Fisch</span><div><i class="k"></i></div><span>Schnur</span><div class="kurz"><i class="s"></i></div></div></div><div class="an-pfeil r">${PFEIL(0)}</div></div>
<div class="an-karte weg"></div><div class="an-buch weg"></div></div>`), q = (s) => d.querySelector(s);
    Object.assign(this, { riss: q('.an-riss'), lot: q('.an-lot'), stufen: [...(d.querySelectorAll?.('.stufe') ?? [])], haken: q('.haken'), lotFuss: q('.an-lot .fuss'), tasten: q('.an-tasten'), ruf: q('.an-ruf'), drill: q('.an-drill'), wer: q('.an-kopf span'), weit: q('.an-kopf b'), nadel: q('.an-nadel'), kraft: q('.an-kraft .k'), faden: q('.an-kraft .s'), pl: q('.an-pfeil.l'), pr: q('.an-pfeil.r'), karteEl: q('.an-karte'), buchEl: q('.an-buch'), koEl: q('.an-koeder'), wurzel: q('.angeln') }); this.pops = []; this.rufT = 0; this.tKey = ''; this.V = new THREE.Vector3();
  }
  /** Finger am Glas? Dann heißen die Tasten wie die Knöpfe im Bild, und die Liste rechts unten weicht den Daumen */
  get finger() { return !!this.ctx.touch?.on; }
  taste(a) { if (this.finger) { const k = knoepfe(this.g.spec)?.find(([x]) => x === a); return `<b class="taste">${k ? k[1].replace(/-(?=\p{Ll})/gu, '') : 'Stick'}</b>`; } const l = this.ctx.input.label?.(a); return `<b class="taste">${t(l ?? a)}</b>`; }
  /** [[aktion | [aktion, aktion], text], …] */
  hinweise(l) { const k = (this.ctx.input.lastDevice ?? '') + JSON.stringify(l); if (k === this.tKey) return; this.tKey = k; this.tasten.innerHTML = l.map(([a, s]) => `<div><span>${s}</span>${[a].flat().map((x) => this.taste(x)).join('')}</div>`).join(''); }
  zeige(el, an) { el.classList.toggle('weg', !an); }
  tiefe(i, an, tipp = null) { this.zeige(this.lot, an); const F = this.finger; if (F !== this.fingerS) { this.fingerS = F; this.wurzel.classList.toggle('finger', F); } if (!an) return; if (tipp !== this.lotT) { this.lotT = tipp; this.stufen.forEach((s, j) => s.classList.toggle('tipp', j === tipp)); } const k = i + (this.ctx.input.lastDevice ?? '') + F; if (this.lotI === k) return; this.lotI = k; this.stufen.forEach((s, j) => s.classList.toggle('an', j === i)); this.haken.style.height = `calc(${i * 33.33 + 16}% - .6em)`; this.lotFuss.innerHTML = F || this.ctx.input.lastDevice === 'gamepad' ? 'Stick hoch/runter' : `${this.taste('fwd')}${this.taste('back')} verstellen`; }
  rufe(s, sek = 1.4, art = '') { this.rufT = sek; if (s !== this.rufS) { this.rufS = s; this.ruf.textContent = s; } this.ruf.className = 'an-ruf da ' + art; }
  still() { this.rufT = 0; this.ruf.className = 'an-ruf'; this.rufS = ''; }
  drillen(D, an) {
    this.zeige(this.drill, an); if (!an) { this.riss.style.opacity = 0; return; } const T = klemm(D.T, 0, 1.12); this.nadel.style.left = (T / 1.12 * 100).toFixed(1) + '%'; this.kraft.style.transform = `scaleX(${klemm(D.E).toFixed(3)})`; this.faden.style.transform = `scaleX(${klemm(1 - D.riss).toFixed(3)})`; const m = D.d.toFixed(0) + ' m'; if (m !== this.wM) this.weit.textContent = this.wM = m; if (D.name !== this.wN) this.wer.textContent = this.wN = D.name;
    this.riss.style.opacity = klemm(D.riss * .9 + (T > .92 ? .2 : 0)); const z = D.soll; this.pl.className = 'an-pfeil l' + (z < 0 ? D.x < -.3 ? ' ok' : ' an' : ''); this.pr.className = 'an-pfeil r' + (z > 0 ? D.x > .3 ? ' ok' : ' an' : ''); this.drill.style.transform = `translateX(-50%) translate(${T > .92 ? (Math.random() - .5) * 7 : 0}px,${T > .92 ? (Math.random() - .5) * 5 : 0}px)`;
  }
  pop(text, pos, farbe = '#ffe2a0', gr = 1) { if (typeof document === 'undefined') return; const e = document.createElement('div'); e.className = 'an-pop'; e.textContent = text; e.style.color = farbe; e.style.fontSize = 2.4 * gr + 'em'; this.wurzel.append(e); this.pops.push({ e, pos: pos.clone(), t: 0 }); }
  /** Bild eines Fischs oder Fundstücks aus dem echten Modell */
  bild(f) {
    if (this.bilder.has(f.id)) return this.bilder.get(f.id); const R = this.ctx.renderer; if (!R?.readRenderTargetPixels) return ''; const W = 384, H = 192, rt = this.rt ??= new THREE.WebGLRenderTarget(W, H, { samples: 4 }), S = new THREE.Scene(), c = new THREE.OrthographicCamera(-.56, .56, .28, -.28, .01, 10); S.add(new THREE.HemisphereLight('#ffffff', '#b9ab90', 2.4)); const L = new THREE.DirectionalLight('#fff6e4', 2.6); L.position.set(-1, 2.4, 1.4); S.add(L);
    let o; if (f.form) { o = new THREE.Mesh(fischGeo(f.form), fischMaterial()); o.rotation.y = Math.PI / 2; if (f.form.wels || f.form.aal) o.rotation.x = 0; } else { o = muellModell(f.id); const b = new THREE.Box3().setFromObject(o), s = b.getSize(new THREE.Vector3()), k = Math.min(.95 / s.x, .5 / s.y); o.position.copy(b.getCenter(new THREE.Vector3())).multiplyScalar(-k); o.scale.setScalar(k); const h = new THREE.Group(); h.add(o); h.rotation.set(.25, .45, 0); o = h; }
    S.add(o); c.position.set(0, .12, 3); c.lookAt(0, 0, 0); const alt = R.getRenderTarget(), cc = R.getClearColor(new THREE.Color()), ca = R.getClearAlpha(), px = new Uint8Array(W * H * 4); let url = '';
    try { R.setRenderTarget(rt); R.setClearColor(0, 0); R.clear(); R.render(S, c); R.readRenderTargetPixels(rt, 0, 0, W, H, px); const k = document.createElement('canvas'); k.width = W; k.height = H; const g = k.getContext('2d'), I = g.createImageData(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = ((H - 1 - y) * W + x) * 4, b = (y * W + x) * 4, al = px[a + 3] / 255; for (let j = 0; j < 3; j++) { const v = al ? Math.min(1, px[a + j] / 255 / al) : 0; I.data[b + j] = 255 * (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055); } I.data[b + 3] = px[a + 3]; } g.putImageData(I, 0, 0); url = k.toDataURL(); } catch (e) { console.warn('[angeln] Bild', e); }
    R.setRenderTarget(alt); R.setClearColor(cc, ca); o.traverse((m) => m.geometry?.dispose()); this.bilder.set(f.id, url); return url;
  }
  karte(k) { // null = weg; {f, cm, kg, p, neu, rekord, zurueck, koeder, mal}
    this.zeige(this.karteEl, !!k); if (!k) return; const f = k.f, fisch = !!f.form, b = this.bild(f); this.karteEl.className = 'an-karte neu' + (f.sel === 6 ? ' an-legende' : ''); this.karteEl.innerHTML = `${k.neu ? '<div class="stempel">Neu im Buch</div>' : k.rekord ? '<div class="stempel">Größer als je</div>' : ''}<div class="oben">${fisch ? '★'.repeat(f.sel) + ' ' + SELTEN[f.sel] : 'Fundstück'}</div>${b ? `<img src="${b}" alt="">` : '<div class="platz"></div>'}<h3>${f.name}</h3>${fisch ? `<div class="mass"><span>${k.cm} cm</span><span>${kgText(k.kg)}</span></div>` : '<div style="height:.5em"></div>'}<p class="witz">${f.de}</p>${k.mehr ? `<p class="zurueck mehr">${k.mehr}</p>` : ''}${k.zurueck ? `<p class="zurueck">${k.zurueck}</p>` : ''}<div class="plus">+${k.p}${k.mal > 1 ? ` <small style="font-size:.62em">Serie ×${k.mal.toFixed(1).replace('.', ',')}</small>` : ''}</div><div class="knoepfe"><span>${this.taste('jump')} weiter</span>${k.koeder ? `<span>${this.taste('talk')} als Köderfisch nehmen</span>` : ''}</div>`;
  }
  /** Fangbuch: album {id: {n, cm, kg}} */
  buch(album, monat) {
    this.zeige(this.buchEl, !!album); if (!album) return; const da = FISCHE.filter((f) => album[f.id]).length, md = MUELL.filter((f) => album[f.id]).length;
    this.buchEl.innerHTML = `<div><header><h2>Fangbuch</h2><p>${MONATE[monat - 1]}. ${da} von ${FISCHE.length} Fischen, ${md} von ${MUELL.length} Fundstücken.</p><span>${this.taste('camera')} zurück zum Wasser</span></header><div class="an-gitter">${[...FISCHE, ...MUELL].map((f) => { const a = album[f.id], best = f.saison ? f.saison.indexOf(Math.max(...f.saison)) : 0; return `<div class="${a ? 'da' : ''}${a && f.sel === 6 ? ' gold' : ''}"><img src="${this.bild(f)}" alt=""><b>${a ? f.name : '???'}</b><small>${a ? f.form ? `${a.cm} cm · ${kgText(a.kg)} · ${a.n}×` : `${a.n}× gefunden` : f.form ? f.sel === 6 ? 'nur ein Gerücht' : f.sel > 4 ? 'sehr selten' : 'am besten im ' + ZEIT[best] : 'liegt noch unten'}</small></div>`; }).join('')}</div></div>`;
  }
  /** Namensschilder der Angelstellen */
  orte(o, sz, wahl, kf) {
    if (typeof document === 'undefined') return; this.schilder ??= Object.fromEntries(Object.keys(ORTE).filter((k) => k !== 'frei').map((k) => { const e = document.createElement('div'); e.className = 'an-ort'; e.innerHTML = `<b>${ORTE[k].name}</b><small>${ORT_TIPP[k]}</small>`; this.wurzel.prepend(e); return [k, e]; }));
    const c = this.ctx.camera, W = innerWidth, H = innerHeight, da = this.liegen ??= []; da.length = 0; const links = this.finger ? 0 : W * .165, banner = performance.now() < (this.ctx.ui._bannerBis ?? 0); // nichts unter die Tiefentafel, nichts übereinander
    for (const [k, e] of Object.entries(this.schilder)) { if (!o) { e.style.opacity = 0; continue; } sz.welt(o[k].u, o[k].v, k === 'schilf' ? 1.5 : 1.15, this.V).project(c); const an = this.V.z < 1 && Math.abs(this.V.x) < 1.05; e.style.opacity = an && !(banner && wahl !== k) ? wahl === k ? 1 : .8 : 0; e.classList.toggle('an', wahl === k); if (k === 'kolk' && kf !== this.kfS) { this.kfS = kf; e.classList.toggle('kf', !!kf); e.innerHTML = kf ? '<b>Der Kurfürst</b><small>Grund, am besten Köderfisch</small>' : `<b>${ORTE.kolk.name}</b><small>${ORT_TIPP.kolk}</small>`; e.breit = 0; } if (!an) continue;
      e.breit ||= e.offsetWidth || 130; e.hoch ||= e.offsetHeight || 46; const x = Math.max(links + e.breit / 2, (this.V.x * .5 + .5) * W); let y = (.5 - this.V.y * .5) * H; for (let i = 0; i < 4; i++) { const u = da.find((q) => Math.abs(q.x - x) < (q.b + e.breit) / 2 + 6 && Math.abs(q.y - y) < e.hoch + 4); if (!u) break; y = u.y - e.hoch - 5; } da.push({ x, y, b: e.breit }); e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`; }
  }
  koeder(an) { if (an !== this.koAn) { this.koAn = an; this.koEl.style.opacity = an ? 1 : 0; } }
  update(dt) {
    if (this.rufT > 0 && (this.rufT -= dt) <= 0) { this.ruf.className = 'an-ruf'; this.rufS = ''; }
    const c = this.ctx.camera; for (let i = this.pops.length - 1; i >= 0; i--) { const p = this.pops[i]; p.t += dt; if (p.t > 1.5) { p.e.remove(); this.pops.splice(i, 1); continue; } this.V.copy(p.pos); this.V.y += p.t * .9; this.V.project(c); const s = 1 + .5 * Math.max(0, .22 - p.t) / .22; p.e.style.transform = `translate(${((this.V.x * .5 + .5) * innerWidth).toFixed(0)}px,${((.5 - this.V.y * .5) * innerHeight).toFixed(0)}px) translate(-50%,-50%) scale(${s.toFixed(2)})`; p.e.style.opacity = this.V.z > 1 ? 0 : Math.min(1, (1.5 - p.t) * 2.5); }
  }
  weg() { this.rt?.dispose(); }
}
