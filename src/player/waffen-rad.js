// Waffenrad: waffenwahl antippen = nächste Waffe, gedrückt halten = Rad mit allen eigenen. Solange es offen ist, läuft die Stadt in Zeitlupe (nicht mit Mitspielern), loslassen nimmt die markierte.
// Maus: Richtung, Klick oder Mausrad. Großes Gamepad: rechter Stick. Kleiner Controller: Es bleibt offen, solange Select gedrückt ist (Lage 'rad' in core/klein-pad.js), das Steuerkreuz sucht aus. Finger: Daumen vom Knopf auf die Waffe ziehen, oder loslassen und antippen.
// waffe.js ruft je Bild schritt(I, L) -> 'offen' (alles andere schweigt) | 'kurz' (angetippt) | null; zu() räumt ab, darf immer
import './waffen-rad.css';
import { umriss } from './waffen-anzeige.js';
const { sin, cos, hypot, atan2, round, min, max, PI } = Math, HALTEN = 250, KNAPP = 200, TRAEGE = .12, STILL = ['waffenwahl', 'winken', 'radio', 'fire', 'aim', 'zielen', 'waffe', 'map', 'photo', 'camera', 'phone', 'schwalbe', 'job', 'lights', 'skip', 'horn', 'use', 'talk', 'enter', 'cancel', 'schanze'];
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]), INNEN = 47, AUSSEN = 99; // Halbmesser in Hundertsteln des Rads
const RAD = { radLinks: -1, radRechts: 1, radHoch: 0, radRunter: 0 };
export class WaffenRad {
  constructor(ctx, W) { this.ctx = ctx; this.W = W; this.offen = false; this.t0 = 0; this.sperre = false; this.w = 0; }
  /** Schuss und Zielen schweigen: solange das Rad offen ist und bis der Klick darauf wieder los ist */
  get still() { return this.offen || this.sperre; }
  schritt(I, L) {
    if (this.sperre && !I.down('fire')) this.sperre = false; const jetzt = performance.now(), F = I.finger && this.ctx.touch?.finger, an = F ? [...F.values()].some((f) => f.akt?.includes('waffenwahl')) /* der Knopf selbst bleibt nach dem Loslassen zwei Bilder gedrückt */ : I.down('waffenwahl');
    if (!this.offen) {
      if (I.pressed('waffenwahl') && (this.W.an || I.lastDevice !== 'gamepad' && !I.finger) /* am Gamepad winkt der Knopf sonst */) { this.t0 = jetzt; for (const a of ['waffenwahl', 'winken', ...I.lastDevice === 'gamepad' ? ['radio'] : []]) I.eat(a); return null; }
      if (!this.t0) return null; if (!an) { this.t0 = 0; return 'kurz'; } if (jetzt - this.t0 < HALTEN) return null; this.t0 = 0; if (L.length < 2) return null; this._auf(I, L);
    }
    this._waehlt(I, jetzt); const k = I.pressed('fire'), weg = I.pressed('cancel') || I.tat?.has('radWeg') || this.weg; let ok = I.tat?.has('radOk') || k && !I.finger; for (const c of I.keysTyped ?? []) { const z = /^Digit([1-9])$/.exec(c); if (z && this.L[z[1] - 1]) { this._an(z[1] - 1); ok = true; } } for (const a of STILL) I.eat(a); if (I.look) I.look.x = I.look.y = 0; I.wheel = 0; if (k) this.sperre = true;
    if (this.w && this.ctx.time.scale !== this.w) this.w = 0; // jemand anders hat an der Uhr gedreht: gehört jetzt ihm
    if (weg) this.zu(); else if (ok || this.tipp) this._nimm(); else if (!an && !this.fest) { if (this.sel === this.von && !this.gezogen && jetzt - this.aufT < KNAPP) { this.zu(); return 'kurz'; } /* gemächlich getippt oder ein Ruckler dazwischen: trotzdem die nächste */ if (I.finger && !this.gezogen) { this.fest = true; this._hinweis(I); } else this._nimm(); } return 'offen';
  }
  _auf(I, L) {
    const { ctx, W } = this, T = ctx.time; this.offen = true; this.L = L; this.fest = this.gezogen = this.tipp = this.weg = false; this.sel = max(0, L.findIndex((A) => A.id === (W.an ? W.art.id : W.arsenal.an))); this.von = this.sel; this.aufT = performance.now(); this.maus = { x: 0, y: 0, ax: I.mouse.x, ay: I.mouse.y, los: false }; this.kreuz = new Map(); this.id = null;
    if (T.scale === 1 && !ctx.zusammen?.an) T.scale = this.w = TRAEGE; W._merke(); if (W.anzeige.reihe) { W.anzeige.reihe.hidden = true; W.anzeige.t = 0; } this._bau(I); ctx.audio?.play?.('click', { vol: .35 }); navigator.vibrate?.(12);
    if (I.finger) { for (const [id, f] of ctx.touch?.finger ?? []) if (f.akt?.includes('waffenwahl')) this.id = id; this.daum = null; this.hoert = new AbortController(); const o = { signal: this.hoert.signal }; addEventListener('pointermove', (e) => { if (e.pointerId !== this.id) return; this.daum ??= [e.clientX, e.clientY]; if (this.gezogen ||= hypot(e.clientX - this.daum[0], e.clientY - this.daum[1]) > 22) this._punkt(e.clientX, e.clientY); }, o);
      this.el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (this.id != null && !this.fest) return; const i = this._ort(e.clientX, e.clientY); if (i < 0) { this.weg = true; return; } this._an(i); this.tipp = true; }, o); this.el.addEventListener('touchstart', (e) => e.preventDefault(), { ...o, passive: false }); }
  }
  _bau(I) {
    const n = this.L.length, S = this.W.arsenal, b = 2 * PI / n, P = (r, a) => `${(sin(a) * r).toFixed(2)} ${(-cos(a) * r).toFixed(2)}`, el = this.el = document.createElement('div'); el.className = 'wf-rad' + (I.finger ? ' finger' : ''); el.style.setProperty('--n', n); const R = min(innerHeight * .46, innerWidth * .44, 21 * parseFloat(getComputedStyle(this.ctx.uiRoot).fontSize || 16) + 60), bogen = R * (INNEN + AUSSEN) / 100 * PI / n; el.style.setProperty('--r', `${R.toFixed(1)}px`); if (bogen > 84) el.classList.add('namen');
    const luecke = .7 / AUSSEN, teile = this.L.map((A, i) => { const a = i * b - b / 2 + luecke, z = i * b + b / 2 - luecke, g = b > PI ? 1 : 0; return `<path d="M${P(INNEN, a)}L${P(AUSSEN, a)}A${AUSSEN} ${AUSSEN} 0 ${g} 1 ${P(AUSSEN, z)}L${P(INNEN, z)}A${INNEN} ${INNEN} 0 ${g} 0 ${P(INNEN, a)}Z"/>`; }).join('');
    el.innerHTML = `<div class="r"><svg class="s" viewBox="-100 -100 200 200" aria-hidden="true">${teile}</svg>${this.L.map((A, i) => { const m = (INNEN + AUSSEN) / 2, v = A.ohneEnde ? '∞' : S.geladen(A.id) + S.vorrat(A.id); return `<span class="${v === 0 ? 'leer' : ''}" style="left:${(50 + sin(i * b) * m / 2).toFixed(2)}%;top:${(50 - cos(i * b) * m / 2).toFixed(2)}%">${umriss(A.id)}<em${A.name.length > 13 && !A.name.includes(' ') ? ' class="lang"' : ''}>${esc(A.name)}</em><i>${v === 0 ? 'leer' : v}</i></span>`; }).join('')}<div class="m"></div></div>`;
    document.body.append(el); this.teile = [...el.querySelectorAll('.s path')]; this.felder = [...el.querySelectorAll('.r > span')]; this.mitte = el.querySelector('.m'); this._mal(); this._hinweis(I);
  }
  _mal() {
    this.teile.forEach((e, i) => e.classList.toggle('an', i === this.sel)); this.felder.forEach((e, i) => e.classList.toggle('an', i === this.sel)); const A = this.L[this.sel], S = this.W.arsenal, g = S.geladen(A.id), v = S.vorrat(A.id);
    this.mitte.innerHTML = `${umriss(A.id)}<b${A.name.length > 13 && !A.name.includes(' ') ? ' class="lang"' : ''}>${esc(A.name)}</b><small>${esc(A.sorte ?? 'Immer dabei')}</small><u class="${!A.ohneEnde && !(g + v) ? 'leer' : ''}">${A.ohneEnde ? 'Geht nie aus' : g + v ? `${g} drin, ${v} dabei` : 'Leer. Rudi hat Nachschub'}</u><p>${esc(this.satz ?? '')}</p>`;
  }
  _hinweis(I) { this.satz = I.finger ? this.fest ? 'Tipp eine an' : 'Ziehen und loslassen' : I.klein ? 'Steuerkreuz sucht aus, Select loslassen nimmt' : I.lastDevice === 'gamepad' ? 'Rechter Stick, dann loslassen' : `Maus hin, ${I.label('waffenwahl')} loslassen`; this.mitte.lastElementChild.textContent = this.satz; }
  _an(i) { const n = this.L.length; i = (i % n + n) % n; if (i === this.sel) return; this.sel = i; this._mal(); this.ctx.ui?.sound?.('hover', .35); }
  _winkel(x, y) { this._an(round(atan2(x, -y) / (2 * PI / this.L.length))); }
  /** Feld unter einem Punkt des Bildes: außerhalb des Rads und in der Mitte keins */
  _ort(x, y) { const dx = x - innerWidth / 2, dy = y - innerHeight / 2, r = parseFloat(this.el.style.getPropertyValue('--r')), h = hypot(dx, dy) / r * 100, n = this.L.length; return h < INNEN * .85 || h > 118 ? -1 : (round(atan2(dx, -dy) / (2 * PI / n)) + n) % n; }
  /** Zeiger oder gezogener Daumen: Die Richtung von der Mitte aus zählt, auch neben dem Rad */
  _punkt(x, y) { const dx = x - innerWidth / 2, dy = y - innerHeight / 2; if (hypot(dx, dy) > parseFloat(this.el.style.getPropertyValue('--r')) * .15) this._winkel(dx, dy); }
  _waehlt(I, jetzt) {
    const G = I.gamepad?.axes, M = this.maus; for (const [a, d] of Object.entries(RAD)) { if (!I.tat?.has(a)) { this.kreuz.delete(a); continue; } const k = this.kreuz.get(a); if (k && jetzt < k) continue; this.kreuz.set(a, jetzt + (k ? 120 : 380)); if (d) this._an(this.sel + d); else { const s = cos(this.sel * 2 * PI / this.L.length) > 0; if (s === (a === 'radRunter')) this._an(round(this.sel + this.L.length / 2)); } } // ←→ gehen reihum, ↑↓ springen auf die andere Seite
    if (I.finger || I.klein) return; if (G && hypot(G[2] ?? 0, G[3] ?? 0) > .5) return this._winkel(G[2], G[3]); if (I.lastDevice === 'gamepad') return; if (I.wheel) this._an(this.sel + Math.sign(I.wheel));
    if (I.locked) { const x = M.x + (I.look?.x ?? 0), y = M.y + (I.look?.y ?? 0), h = hypot(x, y), k = h > 70 ? 70 / h : 1; if (I.look?.x || I.look?.y) { M.x = x * k; M.y = y * k; if (h > 22) this._winkel(M.x, M.y); } } else if (M.los ||= hypot(I.mouse.x - M.ax, I.mouse.y - M.ay) > 6) { if (I.mouse.x !== M.lx || I.mouse.y !== M.ly) this._punkt(M.lx = I.mouse.x, M.ly = I.mouse.y); }
  }
  _nimm() { const { W } = this, id = this.L[this.sel].id; this.zu(); if (!W.an || W.art.id !== id) W.wechsle(id); }
  zu() {
    this.t0 = 0; if (!this.offen) return; this.offen = false; this.hoert?.abort(); this.hoert = null; if (this.w && this.ctx.time.scale === this.w) this.ctx.time.scale = 1; this.w = 0; const e = this.el; this.el = null; e.classList.add('weg'); setTimeout(() => e.remove(), 130);
  }
}
