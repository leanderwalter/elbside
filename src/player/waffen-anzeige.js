// Was man beim Wechseln und Zielen zusätzlich sieht: die Leiste mit den eigenen Waffen (kurz nach jedem Wechsel), der Blick durchs Zielfernrohr, die Klammern ums Ziel und das Wort unter dem Kreuz, wenn einer umfällt. Fadenkreuz, Trefferzeichen und Munition: waffe-bild.js. Beides entsteht erst, wenn man es braucht.
import { Bubble } from '../life/people-bubble.js';
const el = (h) => { const d = document.createElement('div'); d.innerHTML = h; return d.firstElementChild; }, esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
/** Umriss von der Seite, Lauf nach rechts, 120 × 48. Auch für den Laden */
const BILD = {
  pistole: '<path d="M36 12h50v11H60l-3 8h-8l-3-6-4 19H28l6-24z"/>',
  schrot: '<path d="M2 18l28-5h12l70 0v5H82v2h22v5H78v4H52v-4h-8l-5 5h-7l-3-5-21 12H2z"/>',
  mp: '<path d="M4 14h20v-3h52v3h26v7H76v3H62l4 20H54l-4-19h-6l-2 4h-6l-6 15H20l5-19H8v14H4z"/><circle cx="26" cy="17" r="8" fill="none" stroke="currentColor" stroke-width="3"/>',
  fern: '<path d="M1 20l26-3h16l75 2v4H84v3H52l-6 6h-6l-4-6-12 3-22 9z"/><path d="M34 4h10v2h22V3h14v11H66v-3h-8v6h-5v-6h-9v2H34z"/>',
  boeller: '<path d="M8 6h84v22H58l-3 5h-7l-2-4-5 17H29l5-19H8z"/><path d="M95 8h9l10 9-10 9h-9z"/>',
  tacker: '<path d="M12 9h6V6h46v3h14l16 5h12l3-3v3h4v8h-4v3l-3-3H94l-8 3-28 22H40v-6l-2 5H16l7-19h-5V24h-6z"/><circle cx="44" cy="15" r="9.5" fill="none" stroke="#0006" stroke-width="2.5"/><path d="M60 0l17 2-1 9-17-2z"/>',
  flammen: '<path d="M2 15h4l1 4h16v-5l5-3h31v-6h22v5h2v3h9l9-5v16l-9-5h-9v4l-3 1v5h-7v-8H63v3h-3v18H46V27h-6l-3 5h-6l-2-4-5 14H15l5-16-4-3H7l-1 7H2z"/><path d="M84 3h2v30h-2zM103 13c3-4 7-3 8-7 5 4 7 8 4 12-3 3-8 2-12-1z"/>',
  minigun: '<path d="M4 9h8V3h26v6h5v3h5v1h70v3H52v2h66v3H52v2h66v3H52v3h-6v11h-7V27h-3v17H20V27h-4l-3 14H3l4-16-3-3z"/><path d="M62 10h4v18h-4zM84 10h4v18h-4zM108 9h5v20h-5z"/><path d="M14 0h4v7h-4z"/>',
  blitz: '<path d="M2 17h3l26-4 8 4h12v14h-8l-6 13h-7l2-12-12 1L3 37H2z"/><path d="M53 14l3 20h3l2-20zM61 14l2 20h3l2-20zM69 14l2 20h3l2-20z"/><path d="M47 34h9v13h-9zM77 16h20v14H77z"/><path d="M81 15v16M85 15v16M89 15v16M93 15v16" stroke="#0006" stroke-width="1.6"/><path d="M98 12h4v22h-4zM102 14c5-6 9-6 13 1M102 32c5 6 9 6 13-1M102 23h13" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="116" cy="16" r="2.6"/><circle cx="117" cy="23" r="2.6"/><circle cx="116" cy="30" r="2.6"/><path d="M45 13h2V9c-4 0-6-2-7-7l5 3h6l2-4 3 1-1 3 2 1-3 1-3 4h-2v2h2z"/>',
  ofenrohr: '<path d="M4 6l10 5h16V7h34v4h28v12H64v4H52l5 17H46l-5-17H30v-4H14L4 28z"/><path d="M95 10h10l12 7-12 7H95z"/><path d="M68 23h7v13h-7z"/><path d="M36 13h12v8H36z" fill="#000" opacity=".45"/>',
  sauger: '<path d="M3 24c0-7 8-12 17-12 7 0 12 4 15 8h3v8h-3c-3 4-8 8-15 8-9 0-17-5-17-12z"/><path d="M8 17l24 13M8 31l24-13M19 12v24" stroke="#0005" stroke-width="2" fill="none"/><path d="M40 16c3-4 8-5 15-5h11c7 0 11 2 13 6v13c-2 4-6 6-13 6H55c-7 0-12-1-15-5z"/><path d="M48 12V7c0-3 2-4 5-4h12c3 0 5 1 5 4v5h-4V7H52v5z"/><circle cx="60" cy="24" r="6" fill="none" stroke="#0007" stroke-width="2"/><path d="M48 35h8l-3 12h-8zM81 20h5c10-1 18-5 24-14l3 1v34l-3 1c-6-9-14-13-24-14h-5z"/><path d="M114 6h4v36h-4z" opacity=".65"/>',
  gans: '<path d="M10 22h76c-2 11-12 15-24 15h-5l4 10H50l-5-10H34C20 37 12 33 10 22z"/><path d="M4 20h8v4H4zM84 20h8v4h-8zM28 19c4-9 18-11 32-7 8 2 14 0 17-6 3-5 12-7 17-3 2 2 3 4 3 5l15 4-15 3c-3 3-9 2-11 4-3 3-6 5-10 5H28z"/><path d="M40 1h12v6h-4v4h-4V7h-4z"/><circle cx="90" cy="6.5" r="2.4" fill="#000" opacity=".6"/>',
  luftschlag: '<path d="M24 5l6-3 6 5h50V4h13v24H86v-3H56l-4 7h-9l-7 14H15l11-24-6-6z"/><circle cx="66" cy="15" r="6.5" fill="none" stroke="#0006" stroke-width="2.5"/><path d="M103 10l8-7 2 2-6 8zM104 14.500h14v3h-14zM103 21l4-2 6 8-2 2z"/>',
  senf: '<path d="M8 23h16v-4h14V6h34v13h22v3h12v5H94v5H60l-3 5h-7l-2-5-5 14H31l5-17H24v-4H8z"/><path d="M50 2h10v4H50z"/>',
};
export const umriss = (id) => `<svg viewBox="0 0 120 48" aria-hidden="true" fill="currentColor">${BILD[id] || BILD.pistole}</svg>`;
const WORT = { ped: 'Erwischt', polizist: 'Polizist erwischt', gegner: 'Erledigt' }, SERIE = 2.6; // s: Wer in dieser Zeit noch einen erwischt, bekommt ×2, ×3 …
export class Anzeige {
  constructor(ctx) { this.ctx = ctx; this.t = 0; this.wT = 0; this.serie = 0; this.v = null; ctx.bus.on('waffe:treffer', (e) => this.treffer(e)); }
  /** jede Waffe meldet ihre Treffer über den Bus. Trefferzeichen im Kreuz: groß und rot, wer umfällt; klein und weiß, was nur getroffen ist */
  treffer(e) {
    const W = this.ctx.waffe; if (!W?.an || e.feuer && this.wT > SERIE - .5 || e.art === 'welt' || e.art === 'moebel') return; const g = e.gast, um = e.art === 'gegner' ? g && (g.tot ?? true) : e.art === 'ped' || e.art === 'polizist'; W.bild?.trifft?.(um ? 2 : 1); this.ctx.audio?.play?.('tick', um ? { vol: .9, rate: .62 } : { vol: .5, rate: 1.25 }); if (!um) return;
    this.serie = this.wT > 0 ? this.serie + 1 : 1; this.wT = SERIE; if (!this.wort) { this.wort = el('<div class="wf wf-wort" aria-hidden="true"><p></p></div>'); this.ctx.uiRoot.append(this.wort); } const p = this.wort.firstElementChild; p.innerHTML = `${g?.wort ?? WORT[e.art] ?? WORT.ped}${this.serie > 1 ? ` <b>×${this.serie}</b>` : ''}`; this.wort.hidden = false; p.style.animation = 'none'; void p.offsetWidth; p.style.animation = '';
  }
  /** beim Zielen treten Schilder, Blasen und Tastenleiste zurück */
  ruhe(an) { if (an === this.still) return; this.still = an; document.documentElement.classList.toggle('wf-zielt', an); Bubble.zart = an ? .1 : 1; }
  /** vier Ecken um q (Ped, Polizist, Gegner, Auto), droht: rot. null = keine */
  klammer(q, droht) {
    if (!q) { if (this.ecken && !this.ecken.hidden) this.ecken.hidden = true; this.kq = null; return; } if (!this.ecken) { this.ecken = el('<div class="wf wf-klammer" hidden aria-hidden="true"><div><i></i><i></i><i></i><i></i><b></b></div></div>'); this.ctx.uiRoot.append(this.ecken); }
    const { ctx } = this, c = ctx.camera, v = this.v ??= new ctx.THREE.Vector3(), H = innerHeight, W = innerWidth, h = q.groesse ?? q.dims?.h ?? 1.7, b = q.groesse ? .62 : (q.dims?.w ?? 1.8) * 1.15; c.updateMatrixWorld(); v.set(q.pos.x, q.pos.y + h / 2, q.pos.z).project(c); if (v.z > 1) { this.ecken.hidden = true; return; } const n = Math.max(.5, Math.hypot(q.pos.x - c.position.x, q.pos.y + h / 2 - c.position.y, q.pos.z - c.position.z)), px = H / 2 / Math.tan(c.fov * Math.PI / 360) / n, k = this.ecken.firstElementChild, w = Math.max(26, b * px + 14), g = Math.max(40, h * px + 12), P = ctx.player.pos;
    k.style.width = w.toFixed(1) + 'px'; k.style.height = g.toFixed(1) + 'px'; k.style.transform = `translate3d(${((v.x + 1) * W / 2 - w / 2).toFixed(1)}px,${((1 - v.y) * H / 2 - g / 2).toFixed(1)}px,0)`; const m = `${Math.round(Math.hypot(q.pos.x - P.x, q.pos.z - P.z))} m`; if (this.km !== m) k.lastElementChild.textContent = this.km = m; if (this.kd !== droht) k.classList.toggle('droht', this.kd = droht); if (this.kq !== q) { this.kq = q; k.classList.remove('neu'); void k.offsetWidth; k.classList.add('neu'); } if (this.ecken.hidden) this.ecken.hidden = false;
  }
  leiste(L, an, S) {
    if (!this.reihe) { this.reihe = el('<div class="wf wf-wahl" aria-hidden="true"></div>'); this.ctx.uiRoot.append(this.reihe); } this.t = 1.8; this.reihe.hidden = false; this.reihe.classList.remove('raus'); this.reihe.classList.toggle('viel', L.length > 8);
    this.reihe.innerHTML = `<div style="max-width:${(L.length > 8 ? Math.ceil(L.length / 2) : 8) * 6.8}em">${L.map((A, i) => `<span class="${A.id === an ? 'an' : ''}"><b>${i < 9 ? i + 1 : ''}</b>${umriss(A.id)}<i>${A.ohneEnde ? '∞' : S.geladen(A.id) + S.vorrat(A.id)}</i></span>`).join('')}</div><p>${esc(L.find((A) => A.id === an)?.name ?? '')}</p>`;
  }
  rohr(an, fov) {
    if (!an) { if (this.glas && !this.glas.hidden) this.glas.hidden = true; return; } if (!this.glas) { this.glas = el('<div class="wf wf-rohr" hidden aria-hidden="true"><i></i><b></b></div>'); document.body.append(this.glas); /* unter Anzeige und Fingerknöpfen, sonst sieht man „Schuss“ nicht */ } if (this.glas.hidden) this.glas.hidden = false; const z = `${Math.round(75 / fov)}×`; if (this.z !== z) this.glas.lastElementChild.textContent = this.z = z;
  }
  update(dt) { if (this.wT > 0 && (this.wT -= dt) <= SERIE - 1.3 && this.wort && !this.wort.hidden) this.wort.hidden = true; if (this.t > 0 && (this.t -= dt) <= .3) { this.reihe.classList.add('raus'); if (this.t <= 0) this.reihe.hidden = true; } }
  /** L: [{ a (rad, links positiv, 0 = geradeaus), n (m) }], höchstens 4 */
  pfeile(L) {
    if (!L.length && !this.ring) return; if (!this.ring) { this.ring = el('<div class="wf wf-ring" aria-hidden="true"><i></i><i></i><i></i><i></i></div>'); this.ctx.uiRoot.append(this.ring); } const K = this.ring.children; for (let i = 0; i < 4; i++) { const q = L[i], e = K[i]; e.style.opacity = q ? Math.max(.7, 1 - q.n / 150) : 0; if (q) e.style.transform = `rotate(${(-q.a).toFixed(2)}rad) translateY(-8.5em)`; }
  }
  weg() { this.ruhe(false); this.klammer(null); this.pfeile([]); this.rohr(false); if (this.reihe && this.t > .3) this.t = .3; }
}
