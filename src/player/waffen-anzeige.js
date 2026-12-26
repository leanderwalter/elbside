// Was man beim Wechseln und Zielen zusätzlich sieht: die Leiste mit den eigenen Waffen (kurz nach jedem Wechsel) und der Blick durchs Zielfernrohr. Beides entsteht erst, wenn man es braucht.
const el = (h) => { const d = document.createElement('div'); d.innerHTML = h; return d.firstElementChild; }, esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
/** Umriss von der Seite, Lauf nach rechts, 120 × 48. Auch für den Laden */
const BILD = {
  pistole: '<path d="M36 12h50v11H60l-3 8h-8l-3-6-4 19H28l6-24z"/>',
  schrot: '<path d="M2 18l28-5h12l70 0v5H82v2h22v5H78v4H52v-4h-8l-5 5h-7l-3-5-21 12H2z"/>',
  mp: '<path d="M4 14h20v-3h52v3h26v7H76v3H62l4 20H54l-4-19h-6l-2 4h-6l-6 15H20l5-19H8v14H4z"/><circle cx="26" cy="17" r="8" fill="none" stroke="currentColor" stroke-width="3"/>',
  fern: '<path d="M1 20l26-3h16l75 2v4H84v3H52l-6 6h-6l-4-6-12 3-22 9z"/><path d="M34 4h10v2h22V3h14v11H66v-3h-8v6h-5v-6h-9v2H34z"/>',
  boeller: '<path d="M8 6h84v22H58l-3 5h-7l-2-4-5 17H29l5-19H8z"/><path d="M95 8h9l10 9-10 9h-9z"/>',
  tacker: '',
  flammen: '',
  minigun: '',
  blitz: '',
  ofenrohr: '',
  sauger: '',
  gans: '',
  luftschlag: '',
  senf: '<path d="M8 23h16v-4h14V6h34v13h22v3h12v5H94v5H60l-3 5h-7l-2-5-5 14H31l5-17H24v-4H8z"/><path d="M50 2h10v4H50z"/>',
};
export const umriss = (id) => `<svg viewBox="0 0 120 48" aria-hidden="true" fill="currentColor">${BILD[id] || BILD.pistole}</svg>`;
export class Anzeige {
  constructor(ctx) { this.ctx = ctx; this.t = 0; }
  leiste(L, an, S) {
    if (!this.reihe) { this.reihe = el('<div class="wf wf-wahl" aria-hidden="true"></div>'); this.ctx.uiRoot.append(this.reihe); } this.t = 1.8; this.reihe.hidden = false; this.reihe.classList.remove('raus');
    this.reihe.innerHTML = `<div>${L.map((A, i) => `<span class="${A.id === an ? 'an' : ''}"><b>${i + 1}</b>${umriss(A.id)}<i>${A.ohneEnde ? '∞' : S.geladen(A.id) + S.vorrat(A.id)}</i></span>`).join('')}</div><p>${esc(L.find((A) => A.id === an)?.name ?? '')}</p>`;
  }
  rohr(an, fov) {
    if (!an) { if (this.glas && !this.glas.hidden) this.glas.hidden = true; return; } if (!this.glas) { this.glas = el('<div class="wf wf-rohr" hidden aria-hidden="true"><i></i><b></b></div>'); document.body.append(this.glas); /* unter Anzeige und Fingerknöpfen, sonst sieht man „Schuss“ nicht */ } if (this.glas.hidden) this.glas.hidden = false; const z = `${Math.round(75 / fov)}×`; if (this.z !== z) this.glas.lastElementChild.textContent = this.z = z;
  }
  update(dt) { if (this.t > 0 && (this.t -= dt) <= .3) { this.reihe.classList.add('raus'); if (this.t <= 0) this.reihe.hidden = true; } }
  /** L: [{ a (rad, links positiv, 0 = geradeaus), n (m) }], höchstens 4 */
  pfeile(L) {
    if (!L.length && !this.ring) return; if (!this.ring) { this.ring = el('<div class="wf wf-ring" aria-hidden="true"><i></i><i></i><i></i><i></i></div>'); this.ctx.uiRoot.append(this.ring); } const K = this.ring.children; for (let i = 0; i < 4; i++) { const q = L[i], e = K[i]; e.style.opacity = q ? Math.max(.7, 1 - q.n / 150) : 0; if (q) e.style.transform = `rotate(${(-q.a).toFixed(2)}rad) translateY(-8.5em)`; }
  }
  weg() { this.pfeile([]); this.rohr(false); if (this.reihe && this.t > .3) this.t = .3; }
}
