// Beschriftung des Stadtplans: Straßennamen laufen auf der Straße, Fluss kursiv auf dem Wasser, Ortsteile gesperrt. Was sich in die Quere kommt, bleibt weg.
import { male } from './map-schrift-maler.js';
const TINTE = '#14110f';
export const ENG = '"Avenir Next Condensed","HelveticaNeue-CondensedBold","Roboto Condensed","Arial Narrow",sans-serif', BUCH = '"Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif';
//            0     1     2    3    4    5   6   7    8   9   10    ab welchem Maßstab (px je m) die Klasse beschriftet wird
const AB = [.085, .11, .16, .42, .55, .5, .9, .9, 1.1, 1.1, 1.6], GR = [13.5, 13, 12.5, 12, 11.5, 12, 11, 11, 10.5, 10.5, 10.5];

export class Schrift {
  constructor() { this.zuege = []; this.m = document.createElement('canvas').getContext('2d'); this.breiten = new Map(); this.da = new Map(); this.schilder = []; this.stand = null; }
  #breite(font, c) { let b = this.breiten.get(font); if (!b) this.breiten.set(font, b = new Map()); let w = b.get(c); if (w == null) { this.m.font = font; b.set(c, w = this.m.measureText(c).width); } return w; }
  weite(font, s, sperr = 0) { let w = 0; for (const c of s) w += this.#breite(font, c) + sperr; return w; }
  /** zuege: vom Maler; fluss: water.river.line; seen: [{n,x,z,w}] */
  daten({ zuege = [], fluss = null, seen = [] }) {
    this.zuege = zuege.map((z, i) => ({ id: 'w' + i, ...z, bund: /^(B|L|K|A) ?\d+$/.test(z.n), bb: kasten(z.p) })); this.seen = seen; if (fluss?.length > 4) { let l = 0; for (let i = 2; i < fluss.length; i += 2) l += Math.hypot(fluss[i] - fluss[i - 2], fluss[i + 1] - fluss[i - 1]); this.fluss = { id: 'elbe', n: 'Elbe', c: -1, p: Float32Array.from(fluss), l, bb: kasten(fluss), fluss: true }; } this.stand = null;
  }
  /** Punkt bei Strecke t (m) */
  #bei(p, t, o) { let i = o.i ?? 2, a = o.a ?? 0; if (t < a) { i = 2; a = 0; } for (; i < p.length; i += 2) { const l = Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); if (t <= a + l || i === p.length - 2) { const f = l ? Math.min(1, Math.max(0, (t - a) / l)) : 0; o.i = i; o.a = a; o.x = p[i - 2] + (p[i] - p[i - 2]) * f; o.z = p[i - 1] + (p[i + 1] - p[i - 1]) * f; return o; } a += l; } return o; }
  /** höchstens ms je Aufruf, dann beim nächsten weiter -> true, solange noch etwas fehlt. Verteilt Namen neu, wenn Maßstab oder Ausschnitt es verlangen. belegt: [[x0,y0,x1,y1] in px bei Maßstab s um (0,0)=Weltursprung] schon vergebene Flächen; punkte: [{id,x,z,text,dy,gr,fett,farbe}] Ortsnamen unter Zeichen */
  setze(v, W, H, u, was, ms = 1e9) { const s = this.lauf ??= this.setzen(v, W, H, u, was), t = performance.now(); let r; do r = s.next(); while (!r.done && performance.now() - t < ms); if (r.done) this.lauf = null; return !r.done; }
  /** dasselbe in Scheiben (das erste Ausmessen der Buchstaben dauert), für den Vorrat in map.js */
  *setzen(v, W, H, u, { belegt = [], punkte = [], ortsteile = [], zeichen = '' }) {
    const s = 2 ** (Math.round(Math.log2(v.s) * 3) / 3), rx = W / v.s * .8, rz = H / v.s * .8, st = this.stand;
    if (st && st.s === s && st.u === u && st.zeichen === zeichen && Math.abs(st.x - v.x) < rx * .35 && Math.abs(st.z - v.z) < rz * .35) return false;
    this.stand = { s, u, zeichen, x: v.x, z: v.z }; const R = [v.x - rx, v.z - rz, v.x + rx, v.z + rz], K = new Feld(belegt), neu = new Map(), frei = (b) => K.frei(b); let n = 0;
    const drin = (x, z) => x > R[0] && x < R[2] && z > R[1] && z < R[3], put = (id, o) => { o.a = this.da.get(id)?.a ?? 0; o.soll = 1; neu.set(id, o); };
    if (this.fluss && s > .06) this.#weg(this.fluss, s, u, R, K, frei, put); yield;
    for (const o of ortsteile) { if (!drin(o.x, o.z) || s > [0, 1.1, .9, .75][o.g] || s < [0, .13, .085, 0][o.g]) continue; const gr = [0, 12, 14.5, 18][o.g] * u, font = `800 ${gr}px ${ENG}`, sp = gr * .2, n = o.name.toUpperCase(), w = this.weite(font, n, sp); for (const dy of [0, -1.6, 1.6, 3, -3, 4.4]) { const b = [o.x * s - w / 2, o.z * s + (dy - .6) * gr, o.x * s + w / 2, o.z * s + (dy + .6) * gr]; if (frei(b)) { K.push(b); put('t' + o.name, { art: 'teil', x: o.x, z: o.z, dy: dy * gr, n, font, sp, w }); break; } } }
    yield; for (const o of punkte) { if (!drin(o.x, o.z)) continue; if (++n % 12 === 0) yield; const gr = (o.gr ?? 12) * u, font = `${o.fett ?? 700} ${gr}px ${ENG}`, w = this.weite(font, o.text); for (const y of [o.dy, -o.dy - gr * 1.25]) { const b = [o.x * s - w / 2 - 2, o.z * s + y, o.x * s + w / 2 + 2, o.z * s + y + gr * 1.15]; if (frei(b)) { K.push(b); put('p' + o.id, { art: 'punkt', x: o.x, z: o.z, dy: y + gr * .92, n: o.text, font, w, farbe: o.farbe ?? TINTE }); break; } } }
    yield; for (const o of this.seen ?? []) { if (!drin(o.x, o.z)) continue; const gr = 12 * u, font = `italic 600 ${gr}px ${BUCH}`, w = this.weite(font, o.n, .4); if (o.w * s < w * .55 || s < .2) continue; const b = [o.x * s - w / 2, o.z * s - gr * .6, o.x * s + w / 2, o.z * s + gr * .6], innen = o.w * s > w * 1.1; if (!frei(b)) continue; K.push(b); put('s' + o.n + (o.x | 0), { art: 'see', x: o.x, z: o.z, dy: gr * .3, n: o.n, font, w, innen }); }
    for (const z of this.zuege) { if (s < AB[z.c]) continue; if (z.bb[0] > R[2] || z.bb[2] < R[0] || z.bb[1] > R[3] || z.bb[3] < R[1]) continue; if (++n % 12 === 0) yield; this.#weg(z, s, u, R, K, frei, put); }
    for (const [id, o] of this.da) if (!neu.has(id) && o.a > .02) { o.soll = 0; neu.set(id, o); } this.da = neu; return true;
  }
  #weg(z, s, u, R, K, frei, put) {
    const gr = (z.fluss ? Math.min(34, 13 + 30 * s) : GR[z.c]) * u, font = z.fluss ? `italic 600 ${gr}px ${BUCH}` : `${z.c <= 2 ? 700 : 600} ${gr}px ${ENG}`, sp = z.fluss ? gr * .55 : gr * .035, L = z.l * s, o = {};
    if (z.bund) { if (L < 70) return; const w = this.weite(`800 ${10.5 * u}px ${ENG}`, z.n) + 9 * u, h = 15 * u, n = Math.max(1, Math.round(L / (620 * u))); for (let i = 0; i < n; i++) { const p = this.#bei(z.p, z.l * (i + .5) / n, {}); if (p.x < R[0] || p.x > R[2] || p.z < R[1] || p.z > R[3]) continue; const b = [p.x * s - w / 2 - 3, p.z * s - h / 2 - 3, p.x * s + w / 2 + 3, p.z * s + h / 2 + 3]; if (!frei(b)) continue; K.push(b); put(z.id + '-' + i, { art: 'schild', x: p.x, z: p.z, n: z.n, font: `800 ${10.5 * u}px ${ENG}`, w, h }); } return; }
    const w = this.weite(font, z.n, sp); if (L < w * (z.c >= 3 ? 1.02 : 1.25) + 6) return; const abst = (z.fluss ? 900 : 520) * u, n = Math.max(1, Math.floor(L / abst)), hm = w / 2 / s;
    for (let i = 0; i < n; i++) {
      const mitte = z.l * (i + .5) / n, spiel = Math.max(0, Math.min(z.l / n / 2, z.l / 2) - hm); let best = null;
      for (const f of [0, .35, -.35, .7, -.7, 1, -1]) {
        const t = mitte + f * spiel; if (t - hm < -.5 || t + hm > z.l + .5) continue; const q = []; let kr = 0, la = null, gut = true; o.i = 2; o.a = 0; const N = Math.max(3, Math.min(12, Math.ceil(w / (gr * 1.4))));
        for (let k = 0; k <= N; k++) { this.#bei(z.p, t - hm + hm * 2 * k / N, o); q.push(o.x, o.z); if (k) { const an = Math.atan2(o.z - q[k * 2 - 1], o.x - q[k * 2 - 2]); if (la != null) { let d = Math.abs(an - la); if (d > Math.PI) d = 2 * Math.PI - d; kr += d; if (d > .62) gut = false; } la = an; } }
        if (!gut || kr > 1.5) continue; const mx = q[N & ~1], mz = q[(N & ~1) + 1]; if (mx < R[0] || mx > R[2] || mz < R[1] || mz > R[3]) continue;
        const B = []; for (let k = 0; k < N; k++) { const h = gr * .62; B.push([Math.min(q[k * 2], q[k * 2 + 2]) * s - h, Math.min(q[k * 2 + 1], q[k * 2 + 3]) * s - h, Math.max(q[k * 2], q[k * 2 + 2]) * s + h, Math.max(q[k * 2 + 1], q[k * 2 + 3]) * s + h]); } if (!B.every(frei)) continue;
        if (!best || kr + Math.abs(f) * .15 < best.k) best = { k: kr + Math.abs(f) * .15, t, B, um: q[N * 2] < q[0] - .01 || Math.abs(q[N * 2] - q[0]) < .01 && q[N * 2 + 1] > q[1] }; if (kr < .08) break;
      }
      if (!best) continue; for (const b of best.B) K.push([b[0] + 1, b[1] + 1, b[2] - 1, b[3] - 1]); if (!z.fluss) { const [a, , , d] = [best.B[0], 0, 0, best.B.at(-1)], mx = (a[0] + d[2]) / 2, mz = (a[1] + d[3]) / 2; if (K.namen?.some(([nn, x, y]) => nn === z.n && Math.hypot(x - mx, y - mz) < 190 * u)) continue; (K.namen ??= []).push([z.n, mx, mz]); }
      put(z.id + '-' + i + '-' + n, { art: 'weg', z, t: best.t, um: best.um, font, gr, sp, w });
    }
  }
  /** Zeichnet alles; g steht in CSS-Pixeln. -> true, solange etwas ein- oder ausblendet */
  zeichne(g, v, W, H, u, dt) { const { L, regt } = this.#liste(v, W, H, u, dt); male(g, L, u, g.getTransform().a); return regt; }
  /** Dasselbe, aber ein Worker malt auf ein eigenes Blatt (map-schrift-worker.js). Bis das neue da ist, wandert das alte mit. neu(): ein Blatt ist fertig, bitte noch einmal zeichnen */
  blatt(g, v, W, H, u, dt, dpr, neu) {
    if (this.arbeiter === undefined) this.#anstellen(); if (!this.arbeiter) return this.zeichne(g, v, W, H, u, dt); this.neu = neu; this.zu = false; this.dt = Math.min(.1, (this.dt ?? 0) + dt);
    const key = `${v.x} ${v.z} ${v.s} ${W} ${H} ${u} ${dpr}`; if (!this.bestellt && (key !== this.blattKey || this.da !== this.blattDa || this.regt)) { const { L, regt } = this.#liste(v, W, H, u, this.dt); this.dt = 0; this.regt = regt; this.blattKey = key; this.blattDa = this.da; this.bestellt = { x: v.x, z: v.z, s: v.s, W, H }; this.arbeiter.postMessage({ L, u, dpr, w: Math.round(W * dpr), h: Math.round(H * dpr) }); }
    const q = this.bl; if (q) { const k = v.s / q.s; g.drawImage(q.b, (q.x - v.x) * v.s + (W - q.W * k) / 2, (q.z - v.z) * v.s + (H - q.H * k) / 2, q.W * k, q.H * k); } return false; // weiter geht es, wenn das Blatt kommt
  }
  #anstellen() {
    this.arbeiter = null; if (typeof Worker !== 'function' || typeof OffscreenCanvas !== 'function') return; try {
      const w = this.arbeiter = new Worker(new URL('./map-schrift-worker.js', import.meta.url), { type: 'module' }); w.onmessage = ({ data: b }) => { this.bl?.b.close(); this.bl = this.zu ? b.close() : { ...this.bestellt, b }; this.bestellt = null; this.neu?.(); };
      w.onerror = (e) => { console.warn('[karte] Beschriftung ohne Worker', e.message); w.terminate(); this.arbeiter = this.bestellt = this.bl = null; this.neu?.(); };
    } catch { this.arbeiter = null; }
  }
  /** Karte zu: das Blatt (18 MB) freigeben */
  weg() { this.zu = true; this.bl?.b.close(); this.bl = null; this.blattKey = ''; }
  /** Was gerade zu sehen ist, als Liste für map-schrift-maler.js. Schreibt auch das Ein- und Ausblenden fort */
  #liste(v, W, H, u, dt) {
    let regt = false; const L = [], X = (x) => (x - v.x) * v.s + W / 2, Y = (z) => (z - v.z) * v.s + H / 2, f = Math.min(1, dt * 7), o = {};
    for (const [id, e] of this.da) {
      if (e.a !== e.soll) { e.a += (e.soll - e.a) * f; if (Math.abs(e.soll - e.a) < .03) e.a = e.soll; else regt = true; if (!e.a && !e.soll) { this.da.delete(id); continue; } }
      if (e.art === 'weg') {
        const p = e.z.p, hm = e.w / 2 / v.s, a = p.length, fl = e.z.fluss; if (X(e.z.bb[2]) < -20 || X(e.z.bb[0]) > W + 20 || Y(e.z.bb[3]) < -20 || Y(e.z.bb[1]) > H + 20 || !a) continue; let t = e.t - hm * (e.um ? -1 : 1); const d = e.um ? -1 : 1, G = []; o.i = 2; o.a = 0; let sicht = false;
        for (const c of e.z.n) { const cw = this.#breite(e.font, c) + e.sp, m = t + d * cw / 2 / v.s, h = Math.max(cw * .7, e.gr * .6) / v.s, q = this.#bei(p, Math.max(0, m - h), o), x = q.x, z = q.z; const r = this.#bei(p, Math.min(e.z.l, m + h), o), w = Math.atan2((r.z - z) * d, (r.x - x) * d), k = this.#bei(p, Math.min(e.z.l, Math.max(0, m)), o), sx = X((k.x * 2 + x + r.x) / 4), sy = Y((k.z * 2 + z + r.z) / 4); G.push(c, sx, sy, w, cw); if (sx > -30 && sx < W + 30 && sy > -30 && sy < H + 30) sicht = true; t += d * cw / v.s; }
        if (sicht) L.push(['w', e.a, e.font, e.gr, !!fl, G]); continue;
      }
      const x = X(e.x), y = Y(e.z); if (x < -200 || x > W + 200 || y < -60 || y > H + 60) continue;
      if (e.art === 'schild') L.push(['s', e.a, e.font, x, y, e.w, e.h, e.n]);
      else if (e.art === 'teil') { let q = x - e.w / 2 + e.sp / 2; const O = []; for (const c of e.n) { O.push(q); q += this.#breite(e.font, c) + e.sp; } L.push(['t', e.a, e.font, y + e.dy + parseFloat(e.font.slice(4)) * .34, e.n, O]); }
      else { const innen = e.art === 'see' && e.innen; L.push(['p', e.a, e.font, x - e.w / 2, y + e.dy, e.n, innen ? 'rgba(226,234,212,.92)' : e.art === 'see' ? '#17413d' : e.farbe, innen]); }
    }
    return { L, regt };
  }
}
/** belegte Rechtecke in einem 96er-Raster */
class Feld {
  constructor(l) { this.m = new Map(); this.namen = null; for (const b of l) this.push(b); }
  #z(b, f) { for (let i = Math.floor(b[0] / 96); i <= Math.floor(b[2] / 96); i++) for (let j = Math.floor(b[1] / 96); j <= Math.floor(b[3] / 96); j++) if (f(i * 65536 + j)) return true; return false; }
  push(b) { this.#z(b, (k) => { const l = this.m.get(k); if (l) l.push(b); else this.m.set(k, [b]); }); }
  frei(b) { return !this.#z(b, (q) => this.m.get(q)?.some((k) => b[0] < k[2] && b[2] > k[0] && b[1] < k[3] && b[3] > k[1])); }
}
function kasten(p) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); c = Math.max(c, p[i]); b = Math.min(b, p[i + 1]); d = Math.max(d, p[i + 1]); } return [a, b, c, d]; }
