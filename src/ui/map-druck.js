// Kachellager des Stadtplans: bestellt beim Worker (oder malt selbst in Häppchen), behält das Nötige, zeichnet Ausschnitte. Benutzt von map.js (große Karte) und über map.drawBase von der Minikarte.
import { KACHEL, STUFEN, Maler } from './map-maler.js';
import { X0, X1, Z0, Z1 } from '../core/geo.js';
const DUNKEL = '#10302e', PAPIER = '#f3ead6';

export class Druck {
  /** neu(): wird gerufen, wenn eine Kachel fertig ist */
  constructor({ k = 1, neu = () => {} } = {}) { this.neu = neu; this.lager = new Map(); this.liste = []; this.unterwegs = new Set(); this.gleichzeitig = 2; this.stand = 0; this.start(k); this.#abzug(); }
  /** Grober Abzug der ganzen Karte (tools/karte-grob.mjs): sofort etwas zu sehen, auch wenn der Maler auf einem vollen Rechner lange braucht. Fehlt er, geht es ohne */
  async #abzug() { try { const r = await fetch(new URL('data/karte-grob.webp', document.baseURI)); if (!r.ok || !/image/.test(r.headers.get('content-type') ?? '')) return; this.grob = await createImageBitmap(await r.blob()); this.neu('grob', true); } catch { /* ohne */ } }
  start(k) {
    this.k = k; this.lager.forEach((e) => e.b.close?.()); this.lager.clear(); this.unterwegs.clear(); this.liste = []; this.arbeiter?.terminate(); this.arbeiter = null; const n = ++this.stand;
    if (typeof Worker === 'function' && typeof OffscreenCanvas === 'function' && !Druck.ohneWorker) try {
      const w = this.arbeiter = new Worker(new URL('./map-worker.js', import.meta.url), { type: 'module' });
      w.onmessage = ({ data: d }) => { if (n !== this.stand) return; if (d.t === 'kachel') this.#da(d.key, d.b, d.fertig); else if (d.t === 'zuege') this._zuege?.(d.zuege); else { console.warn('[karte] Druckerei:', d.text); if (d.key) { this.unterwegs.delete(d.key); this.kaputt = (this.kaputt ?? 0) + 1; } this.#weiter(); } };
      w.onerror = (e) => { console.warn('[karte] Worker fällt aus, male selbst', e.message); if (n === this.stand && !this.lager.size) { Druck.ohneWorker = true; const z = this._zuege; this.start(k); if (z) this.maler.zuege().then(z); } };
      w.postMessage({ t: 'start', basis: document.baseURI, k }); return;
    } catch (e) { console.warn('[karte] kein Worker', e); }
    this.maler = new Maler({ basis: document.baseURI, k, atem: () => new Promise((r) => (globalThis.requestIdleCallback ? requestIdleCallback(r, { timeout: 120 }) : setTimeout(r, 16))) });
  }
  /** Straßenzüge für die Beschriftung */
  zuege() { return this.arbeiter ? new Promise((r) => { this._zuege = r; this.arbeiter.postMessage({ t: 'zuege' }); }) : this.maler.zuege(); }
  #da(key, b, fertig) { if (fertig) this.unterwegs.delete(key); const alt = this.lager.get(key); if (alt) { alt.b.close?.(); alt.b = b; alt.fertig = fertig; } else this.lager.set(key, { b, fertig, seit: performance.now() }); this.neu(key, fertig); if (fertig) this.#weiter(); }
  #weiter() {
    while (this.liste.length && this.unterwegs.size < (this.arbeiter ? this.gleichzeitig : 1)) {
      const [l, i, j] = this.liste.shift(), key = `${l}/${i}/${j}`; if (this.unterwegs.has(key) || this.lager.get(key)?.fertig) continue; this.unterwegs.add(key);
      if (this.arbeiter) this.arbeiter.postMessage({ t: 'kachel', key, l, i, j }); else { const n = this.stand; this.maler.kachel(l, i, j, (c) => n === this.stand && this.#da(key, c, false)).then((c) => n === this.stand && this.#da(key, c, true)); }
    }
  }
  /** höchstens so viele Kacheln behalten; die ältesten Zugriffe fliegen zuerst, grobe Stufen bleiben */
  aufraeumen(max) { if (this.lager.size <= max) return; for (const [key, e] of this.lager) { if (this.lager.size <= max) break; if (key[0] < '3') continue; e.b.close?.(); this.lager.delete(key); } }
  #nimm(key) { const e = this.lager.get(key); if (e) { this.lager.delete(key); this.lager.set(key, e); } return e; }
  static stufe(s) { let l = 0; while (l < STUFEN.length - 1 && STUFEN[l] * s > 1.36) l++; return l; }
  /** Zeichnet den Ausschnitt mit Mitte (cx,cz) in ein Feld W × H (Gerätepixel), s = Pixel je Meter. Fehlendes wird bestellt und so lange aus gröberen Stufen vergrößert. -> {offen: fehlende Kacheln, blende: noch am Einblenden} */
  zeichne(g, cx, cz, s, W, H, { eigen = true, blende = 200 } = {}) {
    const l = Druck.stufe(s), S = KACHEL * STUFEN[l], x0 = cx - W / 2 / s, z0 = cz - H / 2 / s, a = Math.max(0, Math.floor((x0 - X0) / S)), b = Math.min(Math.ceil((X1 - X0) / S) - 1, Math.floor((x0 + W / s - X0) / S)), c = Math.max(0, Math.floor((z0 - Z0) / S)), d = Math.min(Math.ceil((Z1 - Z0) / S) - 1, Math.floor((z0 + H / s - Z0) / S)), jetzt = performance.now(), will = []; let offen = 0, bl = false;
    g.fillStyle = DUNKEL; g.fillRect(0, 0, W, H); const px = (x) => (x - x0) * s, pz = (z) => (z - z0) * s, wx = px(X0), wz = pz(Z0); g.fillStyle = PAPIER; g.fillRect(wx, wz, (X1 - X0) * s, (Z1 - Z0) * s); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'medium';
    for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) {
      const key = `${l}/${i}/${j}`, e = this.#nimm(key), X = Math.round(px(X0 + i * S)), Y = Math.round(pz(Z0 + j * S)), w = Math.round(px(X0 + (i + 1) * S)) - X, h = Math.round(pz(Z0 + (j + 1) * S)) - Y, alt = e ? jetzt - e.seit : 0;
      if (!e?.fertig) { offen++; will.push([l, i, j, Math.hypot(X + w / 2 - W / 2, Y + h / 2 - H / 2)]); }
      if (!e || alt < blende) { let da = false; for (let q = 1; q <= (this.grob ? l - 2 : l) && !da; q++) { const p = this.#nimm(`${l - q}/${i >> q}/${j >> q}`); if (!p) continue; const n = KACHEL >> q, m = (1 << q) - 1; g.drawImage(p.b, (i & m) * n, (j & m) * n, n, n, X, Y, w, h); da = true; } if (!da && this.grob) { const n = S / (X1 - X0) * this.grob.width; g.drawImage(this.grob, i * n, j * n, n, n, X, Y, w, h); } }
      if (e) { if (alt < blende) { bl = true; g.globalAlpha = Math.max(.05, alt / blende); } g.drawImage(e.b, X, Y, w, h); g.globalAlpha = 1; }
    }
    if (will.length) { will.sort((u, v) => u[3] - v[3]); if (eigen) this.liste = will; else { const da = new Set(this.liste.map((q) => q.slice(0, 3).join('/'))); for (const q of will) if (!da.has(q.slice(0, 3).join('/'))) this.liste.push(q); if (this.liste.length > 60) this.liste.splice(0, this.liste.length - 60); } if (!this.grob && !this.lager.has('1/1/1')) this.liste.unshift([1, 1, 0], [1, 1, 1], [1, 0, 0], [1, 0, 1], [1, 2, 0], [1, 2, 1]); this.#weiter(); }
    return { offen, blende: bl };
  }
}
