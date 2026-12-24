// Offiziersskat: Regeln und Wolfgangs Kopf. Reine Rechnung ohne Grafik, läuft auch in Node (Test).
// Karte 0..31 = Farbe * 8 + Rang. Farbe 0 Kreuz, 1 Pik, 2 Herz, 3 Karo. Rang 0 Sieben, 1 Acht, 2 Neun, 3 Dame, 4 König, 5 Zehn, 6 Ass, 7 Bube.
export const FARBEN = ['Kreuz', 'Pik', 'Herz', 'Karo', 'Grand'], RAENGE = ['7', '8', '9', 'D', 'K', '10', 'A', 'B'];
export const RANGNAMEN = ['Sieben', 'Acht', 'Neun', 'Dame', 'König', 'Zehn', 'Ass', 'Bube'], AUGEN = [0, 0, 0, 3, 4, 10, 11, 2];
export const GRAND = 4, LEER = -1, VERDECKT = -2;
export const farbe = (c) => c >> 3, rang = (c) => c & 7, augen = (c) => AUGEN[c & 7];
export const name = (c) => `${FARBEN[c >> 3]}-${RANGNAMEN[c & 7]}`;
/** Bedienklasse: 4 = Trumpf (Buben immer), sonst die Farbe */
export const klasse = (c, t) => (c & 7) === 7 || c >> 3 === t ? 4 : c >> 3;
/** Stärke innerhalb der Klasse */
export const kraft = (c, t) => (c & 7) === 7 ? 20 + 3 - (c >> 3) : c & 7;
/** sticht b (nachgespielt) die Karte a (ausgespielt)? */
export function sticht(a, b, t) { const A = klasse(a, t), B = klasse(b, t); return A === B ? kraft(b, t) > kraft(a, t) : B === 4; }
/** erlaubte Stapel: offene Karten; muss bedienen, wenn eine der offenen Karten zur Klasse passt */
export function erlaubt(offen, ausgespielt, t) {
  const alle = [], dazu = []; for (let i = 0; i < 8; i++) if (offen[i] >= 0) { alle.push(i); if (ausgespielt >= 0 && klasse(offen[i], t) === klasse(ausgespielt, t)) dazu.push(i); }
  return dazu.length ? dazu : alle;
}
export function mischen(n, rnd) { const a = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }
/** Gemischtes Spiel ohne völlig einseitige Verteilung: { offen: [mein[8], sein[8]], unter: [mein[8], sein[8]] } */
export function geben(rnd) {
  for (let v = 0; ; v++) {
    const k = mischen(32, rnd), g = { offen: [k.slice(0, 8), k.slice(8, 16)], unter: [k.slice(16, 24), k.slice(24, 32)] };
    const wert = (p) => [...g.offen[p], ...g.unter[p]].reduce((s, c) => s + [0, 0, 0, .3, .5, 1, 1.7, 1.8][c & 7], 0);
    if (Math.abs(wert(0) - wert(1)) < 3.2 || v > 40) return g;
  }
}

// ---------------------------------------------------------------- Rechenkern
// Ein Zustand sind flache Felder, damit tausende Verläufe je Bild durchlaufen. Werte sind Augendifferenzen aus Sicht von Spieler 1 (Wolfgang).
const K = new Int8Array(32 * 5), P = new Int8Array(32), A = new Int8Array(32); // Klasse je Trumpf, Kraft, Augen
for (let c = 0; c < 32; c++) { P[c] = kraft(c, 0); A[c] = AUGEN[c & 7]; for (let t = 0; t < 5; t++) K[t * 32 + c] = klasse(c, t); }
const O = new Int8Array(16), U = new Int8Array(16), RO = new Int8Array(16), RU = new Int8Array(16); let T = 0;
/** einfache Spielweise für schnelle Verläufe: hoch stechen, wenn es lohnt, sonst klein abwerfen */
function griff(o, p, lead) {
  const b = p * 8; let best = -1, w = -1e9;
  if (lead < 0) {
    const g = 8 - b; for (let i = b; i < b + 8; i++) { const c = o[i]; if (c < 0) continue; const k = K[T + c], q = P[c]; let hoch = false, da = false, tr = false;
      for (let j = g; j < g + 8; j++) { const d = o[j]; if (d < 0) continue; const kd = K[T + d]; if (kd === 4) tr = true; if (kd === k) { da = true; if (P[d] > q) hoch = true; } }
      const v = hoch || !da && tr && k !== 4 ? -A[c] * 1.5 - q * .08 - (k === 4 ? 3 : 0) : 4 + A[c] * (k === 4 ? .3 : 1) + (k === 4 ? 1 : 0); if (v > w) { w = v; best = i; } }
    return best;
  }
  const kl = K[T + lead], ql = P[lead], al = A[lead]; let muss = false; for (let i = b; i < b + 8; i++) if (o[i] >= 0 && K[T + o[i]] === kl) { muss = true; break; }
  for (let i = b; i < b + 8; i++) { const c = o[i]; if (c < 0) continue; const k = K[T + c]; if (muss && k !== kl) continue; const win = k === kl ? P[c] > ql : k === 4;
    const v = win ? al + A[c] * (k === 4 ? .35 : 1) - (k === 4 ? 2.5 + (P[c] >= 20 ? 1.5 : 0) + P[c] * .05 : 0) + 2 : -A[c] * 1.2 - P[c] * .1 - (k === 4 ? 4 : 0); if (v > w) { w = v; best = i; } }
  return best;
}
function verlauf(p, lead, leadSlot) {
  RO.set(O); RU.set(U); let d = 0;
  for (;;) { let a, ca; if (lead >= 0) { a = leadSlot; ca = lead; lead = -1; } else { a = griff(RO, p, -1); if (a < 0) return d; ca = RO[a]; }
    const q = 1 - p, b = griff(RO, q, ca); if (b < 0) return d; const cb = RO[b], ka = K[T + ca], kb = K[T + cb], win = (ka === kb ? P[cb] > P[ca] : kb === 4) ? q : p, w = A[ca] + A[cb];
    RO[a] = RU[a]; RU[a] = LEER; RO[b] = RU[b]; RU[b] = LEER; d += win ? w : -w; p = win; }
}
let knoten = 0;
/** Alpha-Beta über volle Stiche, danach schneller Verlauf. p = Ausspieler */
function suche(p, stiche, al, be) {
  knoten++; if (stiche <= 0) return verlauf(p, -1, 0); const b = p * 8; let best = p ? -1e9 : 1e9, any = false;
  for (let i = b; i < b + 8; i++) { const c = O[i]; if (c < 0 || zwilling(b, i, c)) continue; any = true; const v = antwort(p, i, c, stiche, al, be);
    if (p) { if (v > best) best = v; if (v > al) al = v; } else { if (v < best) best = v; if (v < be) be = v; } if (al >= be) break; }
  return any ? best : 0;
}
/** gleichwertige Nachbarkarte (z. B. 7 und 8 derselben Farbe, beide ohne verdeckte darunter) nur einmal prüfen */
function zwilling(b, i, c) { if (U[i] !== LEER || A[c]) return false; for (let j = b; j < i; j++) { const d = O[j]; if (d >= 0 && U[j] === LEER && !A[d] && K[T + d] === K[T + c] && Math.abs(P[d] - P[c]) === 1) return true; } return false; }
function antwort(p, i, c, stiche, al, be) {
  const q = 1 - p, b = q * 8, kl = K[T + c]; let muss = false, best = q ? -1e9 : 1e9; for (let j = b; j < b + 8; j++) if (O[j] >= 0 && K[T + O[j]] === kl) { muss = true; break; }
  for (let j = b; j < b + 8; j++) { const d = O[j]; if (d < 0) continue; const k = K[T + d]; if (muss && k !== kl || zwilling(b, j, d)) continue;
    const win = (k === kl ? P[d] > P[c] : k === 4) ? q : p, w = (A[c] + A[d]) * (win ? 1 : -1), ui = U[i], uj = U[j];
    O[i] = ui; U[i] = LEER; O[j] = uj; U[j] = LEER; const v = w + suche(win, stiche - 1, al - w, be - w); O[i] = c; U[i] = ui; O[j] = d; U[j] = uj;
    if (q) { if (v > best) best = v; if (v > al) al = v; } else { if (v < best) best = v; if (v < be) be = v; } if (al >= be) break; }
  return best;
}

/**
 * Wolfgang denkt. Er sieht nur, was auf dem Tisch liegt: sicht = { t, offen: [[8],[8]], unter: [[8],[8]] mit VERDECKT für Unbekanntes, weg: Menge gespielter Karten, dran: 0|1, liegt: Karte|-1, slot }.
 * schritt(ms) rechnet in Häppchen weiter, wahl() nennt den besten Stapel.
 */
export class Kopf {
  constructor(sicht, o = {}) {
    this.s = sicht; this.rnd = o.rnd ?? Math.random; this.tiefe = o.tiefe ?? 2; this.welten = o.welten ?? 60; this.wackel = o.wackel ?? 0; this.n = 0; this.p = sicht.dran;
    const bekannt = new Set(sicht.weg); for (const q of [0, 1]) for (let i = 0; i < 8; i++) { if (sicht.offen[q][i] >= 0) bekannt.add(sicht.offen[q][i]); if (sicht.unter[q][i] >= 0) bekannt.add(sicht.unter[q][i]); } if (sicht.liegt >= 0) bekannt.add(sicht.liegt);
    this.pool = []; for (let c = 0; c < 32; c++) if (!bekannt.has(c)) this.pool.push(c); this.loch = []; for (const q of [0, 1]) for (let i = 0; i < 8; i++) if (sicht.unter[q][i] === VERDECKT) this.loch.push(q * 8 + i);
    this.zuege = erlaubt(sicht.offen[this.p], sicht.liegt, sicht.t); this.wert = this.zuege.map(() => 0); const rest = sicht.offen[1 - this.p].concat(sicht.unter[1 - this.p]).filter((c) => c !== LEER).length + (sicht.liegt >= 0 && false ? 1 : 0); this.rest = rest; if (rest <= (o.endspiel ?? 5)) this.tiefe = 9;
  }
  get fertig() { return this.zuege.length < 2 || this.n >= this.welten || !this.loch.length && this.n >= 1 && this.tiefe === 9; }
  welt() {
    const { s, pool, rnd } = this; for (let i = pool.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0, x = pool[i]; pool[i] = pool[j]; pool[j] = x; }
    for (let q = 0; q < 2; q++) for (let i = 0; i < 8; i++) { O[q * 8 + i] = s.offen[q][i]; U[q * 8 + i] = s.unter[q][i]; } this.loch.forEach((l, i) => { U[l] = pool[i]; }); T = s.t * 32;
  }
  schritt(ms = 4) { const bis = performance.now() + ms; while (!this.fertig) { this.welt(); this.runde(); if (performance.now() > bis) break; } return this.fertig; }
  runde() {
    const { s, p } = this, b = p * 8;
    this.zuege.forEach((z, k) => { const i = b + z, c = O[i]; let v;
      if (s.liegt >= 0) { const l = s.liegt, sl = (1 - p) * 8 + s.slot, win = sticht(l, c, s.t) ? p : 1 - p, w = (A[l] + A[c]) * (win ? 1 : -1), ui = U[i], us = U[sl], os = O[sl]; O[i] = ui; U[i] = LEER; O[sl] = us; U[sl] = LEER; v = w + suche(win, this.tiefe - 1, -1e9, 1e9); O[i] = c; U[i] = ui; O[sl] = os; U[sl] = us; }
      else v = antwort(p, i, c, this.tiefe, -1e9, 1e9);
      this.wert[k] += p ? v : -v; });
    this.n++;
  }
  /** -> { slot, wert (erwartete Differenz aus eigener Sicht), sicher (Abstand zum Zweitbesten) } */
  wahl() { if (this.zuege.length === 1) return { slot: this.zuege[0], wert: 0, sicher: 99 }; const n = Math.max(1, this.n); let b = 0, m = -1e9, z = -1e9; this.wert.forEach((v, k) => { const w = v / n + (this.wackel ? (this.rnd() + this.rnd() - 1) * this.wackel : 0); if (w > m) { z = m; m = w; b = k; } else if (w > z) z = w; }); return { slot: this.zuege[b], wert: m, sicher: m - z }; }
}
/** Erwartete Augendifferenz für Spieler p, wenn er (dran) mit Trumpf t beginnt. offen darf Lücken (VERDECKT) haben; fehlende Karten werden zufällig ergänzt. */
export function schaetze(offen, t, dran, p, rnd = Math.random, n = 60) {
  const da = new Set(offen.flat().filter((c) => c >= 0)), pool = []; for (let c = 0; c < 32; c++) if (!da.has(c)) pool.push(c); let s = 0; T = t * 32;
  for (let k = 0; k < n; k++) { for (let i = pool.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [pool[i], pool[j]] = [pool[j], pool[i]]; } let m = 0; for (let i = 0; i < 16; i++) { const c = offen[i >> 3][i & 7]; O[i] = c >= 0 ? c : pool[m++]; U[i] = pool[m++]; } s += verlauf(dran, -1, 0); }
  return s / n * (p ? 1 : -1);
}
/** beste Ansage für p aus dem, was offen liegt -> { t, wert, alle: [5 Werte] } */
export function ansage(offen, p, rnd = Math.random, n = 120) { const alle = [0, 1, 2, 3, 4].map((t) => schaetze(offen, t, p, p, rnd, n)); let t = 0; alle.forEach((v, i) => { if (v > alle[t]) t = i; }); return { t, wert: alle[t], alle }; }
