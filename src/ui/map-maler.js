// Zeichnet die Kacheln des Stadtplans (ohne Schrift, ohne Zeichen). Läuft im Worker (map-worker.js) oder, wo es keinen gibt, in kleinen Häppchen im Hauptfaden.
// Stil: alter Kupferstich, neu gedruckt. Papier, Tinte, flussgrüne Flächen mit Uferlinien, Schraffuren statt Farben.
import { X0, X1, Z0, Z1, TILE, NTX, NTZ } from '../core/geo.js';
import { boeden } from '../world/plaetze.js';

/** Kantenlänge einer Kachel in Gerätepixeln */
export const KACHEL = 512;
/** Meter je Gerätepixel, grob nach fein */
export const STUFEN = [16, 8, 4, 2, 1, .5, .25, .125];
const GW = 5120, GH = 3840, KE = 256, TINTE = '#14110f', PAPIER = '#f3ead6', FLUSS = '#17413d', ROT = '#b5392b', MESSING = '#d9a441';
// Bodenklassen (docs/DATEN.md) -> Papierton. 255 = außerhalb.
const TON = [[232, 230, 200], [243, 231, 199], [203, 213, 178], [243, 234, 214], [229, 219, 197], [247, 237, 208], [250, 245, 232], [236, 227, 210], [23, 65, 61], [213, 222, 182], [215, 222, 184], [250, 245, 232], [224, 213, 193], [212, 220, 187]];
// Klassen mit gleicher Zahl bekommen keine Tintenlinie zwischen sich
const RAND = [1, 2, 3, 0, 0, 4, 5, 0, 6, 7, 3, 5, 0, 3];
const WIESE = 0, ACKER = 1, WALD = 2, SAND = 5, WASSER = 8, SPORT = 9, PARK = 10, AUE = 13;

const hash = (a, b) => { let h = Math.imul(a, 374761393) + Math.imul(b, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const flaeche = (w, h, o) => { const c = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h }); return [c, c.getContext('2d', o)]; };

export class Maler {
  /** basis: Ordner mit data/ davor; k: Strichstärke (Gerätepixel je CSS-Pixel, 1 bis 2); atem(): gibt im Hauptfaden zwischen den Schritten die Kontrolle ab */
  constructor({ basis, k = 1, atem = null }) { Object.assign(this, { basis, k, atem, haeuser: new Map(), baeume: null, kl: null }); this.#stempel(); }
  async #hol(p, art) { try { const r = await fetch(new URL('data/' + p, this.basis)); if (!r.ok || /html/.test(r.headers.get('content-type') ?? '')) return null; return await r[art](); } catch { return null; } }
  /** Lädt Straßen, Wasser, Gleise und Bodenklassen. Was fehlt, fehlt eben auf der Karte. */
  laden() {
    return this.bereit ??= (async () => {
      const [r, w, g] = await Promise.all([this.#hol('roads.json', 'json'), this.#hol('water.json', 'json'), this.#hol('rail.json', 'json')]);
      this.strassen = r ?? { names: [], nodes: [], edges: [] }; this.wasser = w ?? { bodies: [] }; this.gleise = g ?? { lines: [], platforms: [] };
      for (const b of this.wasser.bodies) b.bb = kasten(b.o);
      this.netz = new Map(); this.schienen = new Map();
      this.strassen.edges.forEach((e) => { e.bb = kasten(e.p); this.#ein(this.netz, e); });
      for (const l of this.gleise.lines) { l.q = l.p.filter((_, i) => i % 3 !== 1); l.bb = kasten(l.q); this.#ein(this.schienen, l); }
      if (this.atem) await this.atem(); await this.#boden();
    })();
  }
  #ein(m, e) { for (let i = Math.floor(e.bb[0] / KE); i <= Math.floor(e.bb[2] / KE); i++) for (let j = Math.floor(e.bb[1] / KE); j <= Math.floor(e.bb[3] / KE); j++) { const k = i * 4096 + j; if (!m.has(k)) m.set(k, []); m.get(k).push(e); } }
  #aus(m, x0, z0, x1, z1) { const s = new Set(); for (let i = Math.floor(x0 / KE); i <= Math.floor(x1 / KE); i++) for (let j = Math.floor(z0 / KE); j <= Math.floor(z1 / KE); j++) for (const e of m.get(i * 4096 + j) ?? []) if (e.bb[0] <= x1 && e.bb[2] >= x0 && e.bb[1] <= z1 && e.bb[3] >= z0) s.add(e); return s; }
  async #boden() {
    const b = await this.#hol('ground.png', 'blob'); if (!b) return;
    try {
      const im = await createImageBitmap(b, { colorSpaceConversion: 'none' }), n = 240, [, g] = flaeche(GW, n, { willReadFrequently: true }), a = new Uint8Array(GW * GH);
      for (let y = 0; y < GH; y += n) { g.drawImage(im, 0, -y); const d = g.getImageData(0, 0, GW, n).data; for (let i = 0, k = y * GW; i < d.length; i += 4) a[k++] = d[i]; if (this.atem) await this.atem(); }
      im.close(); boeden(a); const kl = [a]; let W = GW, H = GH, q = a;
      for (let s = 0; s < 3; s++) { const w = W >> 1, h = H >> 1, o = new Uint8Array(w * h); for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * 2 * W + x * 2, A = q[i], B = q[i + 1], C = q[i + W], D = q[i + W + 1]; o[k++] = A === B || A === C || A === D ? A : B === C || B === D ? B : C === D ? C : x + y & 1 ? A : D; } kl.push(o); q = o; W = w; H = h; if (this.atem) await this.atem(); }
      this.kl = kl;
    } catch (e) { console.warn('[karte] ground.png', e); }
  }
  /** Bodenklasse an Weltpunkt */
  klasse(x, z) { if (!this.kl) return 3; const i = (x - X0) / 2 | 0, j = (z - Z0) / 2 | 0; return i < 0 || j < 0 || i >= GW || j >= GH ? 255 : this.kl[0][j * GW + i]; }

  // --- Häuser: je Datenkachel einmal laden, kompakt halten ---
  #haus(tx, tz) {
    const id = tz * NTX + tx, h = this.haeuser.get(id); if (h) return h; const e = { da: false, n: 0 };
    e.p = this.#hol(`buildings/${tx}_${tz}.json`, 'json').then((d) => {
      const L = d?.b ?? [], ox = X0 + tx * TILE, oz = Z0 + tz * TILE, off = [0]; let n = 0; for (const b of L) n += b.p.length;
      const P = new Float32Array(n), K = new Uint8Array(L.length), D = new Uint8Array(L.length), A = new Float32Array(L.length), loch = []; let k = 0;
      L.forEach((b, i) => { for (let q = 0; q < b.p.length; q += 2) { P[k++] = ox + b.p[q] / 10; P[k++] = oz + b.p[q + 1] / 10; } off.push(k); K[i] = b.x ? 10 : b.k ?? 0; D[i] = b.t ?? 0; A[i] = b.a ?? 0; if (b.q) loch[i] = b.q.map((r) => Float32Array.from(r, (v, q) => v / 10 + (q % 2 ? oz : ox))); });
      Object.assign(e, { P, K, D, A, off, loch, n: L.length, da: true });
    }); this.haeuser.set(id, e); return e;
  }
  #hausKacheln(x0, z0, x1, z1) { const l = [], f = (v, o, n) => Math.max(0, Math.min(n, Math.floor((v - o) / TILE))); for (let a = f(x0, X0, NTX - 1); a <= f(x1, X0, NTX - 1); a++) for (let b = f(z0, Z0, NTZ - 1); b <= f(z1, Z0, NTZ - 1); b++) l.push(this.#haus(a, b)); return l; }
  async #baum() { if (this.baeume) return this.baeume; const [b, j] = await Promise.all([this.#hol('trees.bin', 'arrayBuffer'), this.#hol('trees.json', 'json')]); return this.baeume = b && j?.tiles ? { a: new Int16Array(b, 0, b.byteLength >> 1), t: j.tiles } : { a: null }; }

  // --- Kachel ---
  /** Zeichnet Kachel (i,j) der Stufe l. entwurf(canvas) wird gerufen, wenn die Häuser noch laden (grobe Stufen), damit schon etwas zu sehen ist. */
  async kachel(l, i, j, entwurf) {
    await this.laden(); const m = STUFEN[l], S = KACHEL * m, x0 = X0 + i * S, z0 = Z0 + j * S, r = Math.max(24 * m, 12), Q = [x0 - r, z0 - r, x0 + S + r, z0 + S + r];
    const h = this.#hausKacheln(...Q), t = m <= .5 ? this.#baum() : null; if (!h.every((e) => e.da) && entwurf) { entwurf(await this.#bild(l, i, j, m, x0, z0, Q, [], null)); }
    await Promise.all(h.map((e) => e.p)); return this.#bild(l, i, j, m, x0, z0, Q, h, await t);
  }
  async #bild(l, i, j, m, x0, z0, Q, h, t) {
    const [c, g] = flaeche(KACHEL, KACHEL), atem = this.atem, k = this.k; this.#grund(g, l, i, j, m); if (atem) await atem();
    g.save(); g.setTransform(1 / m, 0, 0, 1 / m, -x0 / m, -z0 / m); g.lineJoin = 'round'; const px = m * k; // px = ein CSS-Pixel in Metern
    this.#wasserMalen(g, Q, px, m); this.#bewuchs(g, m, x0, z0, px); if (atem) await atem();
    const E = this.#aus(this.netz, ...Q); this.#wege(g, E, px, m); this.#gleiseMalen(g, Q, px, m, 0); if (atem) await atem();
    this.#haeuserMalen(g, h, Q, px, m); if (t?.a) this.#baeumeMalen(g, t, Q, px); if (atem) await atem();
    this.#bruecken(g, E, px, m); this.#gleiseMalen(g, Q, px, m, 1); g.restore(); return c;
  }
  /** Papierton je Bodenklasse, weiche Grenzen, Furchen und Mähstreifen */
  #grund(g, l, i, j, m) {
    const N = KACHEL, im = g.createImageData(N, N), o = new Uint32Array(im.data.buffer), k = this.k;
    if (!this.kl) { o.fill(255 << 24 | 214 << 16 | 234 << 8 | 243); g.putImageData(im, 0, 0); return; }
    const mi = Math.max(0, Math.min(3, Math.round(Math.log2(m / 2)))), r = 2 << mi, W = GW >> mi, H = GH >> mi, K = this.kl[mi], q = m / r, aa = Math.min(1, 2 * q), lw = Math.min(.8, 1.5 * k * q), w = new Float32Array(256);
    const cx = new Int32Array(N), a0 = new Float32Array(N), a1 = new Float32Array(N), a2 = new Float32Array(N), sp = 5 * k, si = [[.94, .34], [.42, .91], [-.5, .87], [.99, -.12], [.77, -.64]];
    for (let x = 0; x < N; x++) { const u = (i * N + x + .5) * q, f = u - (cx[x] = Math.floor(u)); a0[x] = .5 * (1 - f) * (1 - f); a2[x] = .5 * f * f; a1[x] = 1 - a0[x] - a2[x]; }
    for (let y = 0; y < N; y++) {
      const v = (j * N + y + .5) * q, cy = Math.floor(v), f = v - cy, b0 = .5 * (1 - f) * (1 - f), b2 = .5 * f * f, b1 = 1 - b0 - b2, wz = Z0 + (j * N + y) * m, gy = j * N + y;
      for (let x = 0, p = y * N; x < N; x++, p++) {
        const X = cx[x]; if (X < 0 || cy < 0 || X >= W || cy >= H) { o[p] = 0; continue; }
        const xa = X ? X - 1 : 0, xb = X < W - 1 ? X + 1 : X, R0 = (cy ? cy - 1 : 0) * W, R1 = cy * W, R2 = (cy < H - 1 ? cy + 1 : cy) * W, c = K[R1 + X];
        const k0 = K[R0 + xa], k1 = K[R0 + X], k2 = K[R0 + xb], k3 = K[R1 + xa], k5 = K[R1 + xb], k6 = K[R2 + xa], k7 = K[R2 + X], k8 = K[R2 + xb];
        let A = c, T = TON[c] ?? TON[3], R = T[0], G = T[1], B = T[2], ink = 0;
        if (k0 !== c || k1 !== c || k2 !== c || k3 !== c || k5 !== c || k6 !== c || k7 !== c || k8 !== c) {
          const u0 = a0[x], u1 = a1[x], u2 = a2[x]; w[k0] += u0 * b0; w[k1] += u1 * b0; w[k2] += u2 * b0; w[k3] += u0 * b1; w[c] += u1 * b1; w[k5] += u2 * b1; w[k6] += u0 * b2; w[k7] += u1 * b2; w[k8] += u2 * b2;
          let b = c, wb = -1, d = c, wd = 0; for (const e of [k0, k1, k2, k3, c, k5, k6, k7, k8]) { const s = w[e]; if (s > wb) { if (b !== e) { d = b; wd = wb; } b = e; wb = s; } else if (e !== b && s > wd) { d = e; wd = s; } }
          w[k0] = w[k1] = w[k2] = w[k3] = w[c] = w[k5] = w[k6] = w[k7] = w[k8] = 0; const df = wb - Math.max(0, wd), s = df < aa ? .5 + .5 * df / aa : 1, U = TON[b] ?? TON[3], V = TON[d] ?? TON[3]; A = b;
          R = U[0] * s + V[0] * (1 - s); G = U[1] * s + V[1] * (1 - s); B = U[2] * s + V[2] * (1 - s);
          if (m <= 4 && RAND[b] !== RAND[d] && b !== WASSER && d !== WASSER && df < lw) ink = (b === WALD || d === WALD || b === AUE || d === AUE ? .34 : .2) * (1 - df / lw);
        }
        if (A === ACKER) { const wx = X0 + (i * N + x) * m, h = hash(Math.floor((wx + 46 * Math.sin(wz / 190)) / 250), Math.floor((wz + 38 * Math.sin(wx / 230)) / 180)), d = si[h * 5 | 0], s = ((i * N + x) * d[0] + gy * d[1]) / sp, e = Math.abs(s - Math.floor(s) - .5) * 2; ink += e > .72 ? (e - .72) * .62 : 0; if (h > .55) { R *= .985; G *= .975; B *= .93; } }
        else if (A === SPORT && m <= 1) { if (Math.floor((X0 + (i * N + x) * m) / 6) & 1) { R *= .965; G *= .975; B *= .95; } }
        const n = (hash(i * N + x, gy) - .5) * (A === WASSER ? 5 : 7), t = 1 - ink; // Papierkorn
        o[p] = 255 << 24 | Math.max(0, Math.min(255, B * t + 26 * ink + n)) << 16 | Math.max(0, Math.min(255, G * t + 40 * ink + n)) << 8 | Math.max(0, Math.min(255, R * t + 34 * ink + n));
      }
    }
    g.putImageData(im, 0, 0);
  }
  #wasserMalen(g, Q, px, m) {
    const D = m >= 8 ? [2.5, 6] : [2.5, 6.5, 12, 19.5, 29], duenn = new Path2D(), haar = new Path2D(); let n1 = 0, n2 = 0; g.lineCap = 'round';
    for (const b of this.wasser.bodies) {
      if (b.bb[0] > Q[2] || b.bb[2] < Q[0] || b.bb[1] > Q[3] || b.bb[3] < Q[1]) continue; const dick = (b.dick ??= dicke(b.o)) / px; // mittlere Breite in CSS-Pixeln
      if (dick < 1.6) { if (m >= 8 && (!b.n || /[Gg]raben/.test(b.n)) || Math.max(b.bb[2] - b.bb[0], b.bb[3] - b.bb[1]) < 3 * px && m > 1) continue; if (m >= 4) { ring(haar, b.o); n2++; } else { ring(duenn, b.o); n1++; } continue; }
      const p = new Path2D(); ring(p, b.o); for (const h of b.h ?? []) ring(p, h); g.fillStyle = FLUSS; g.fill(p, 'evenodd');
      if (dick > 5) { g.save(); g.clip(p, 'evenodd'); D.filter((d) => d < dick * .9).reverse().forEach((d, n, A) => { g.strokeStyle = `rgba(214,226,200,${.56 - .1 * (A.length - 1 - n)})`; g.lineWidth = (2 * d + 1) * px; g.stroke(p); g.strokeStyle = FLUSS; g.lineWidth = (2 * d - 1) * px; g.stroke(p); }); g.restore(); }
      g.strokeStyle = TINTE; g.lineWidth = Math.min(1.3, .4 + dick / 14) * px; g.stroke(p);
    }
    g.fillStyle = g.strokeStyle = FLUSS; if (n1) { g.lineWidth = .9 * px; g.fill(duenn); g.stroke(duenn); } if (n2) { g.globalAlpha = .6; g.lineWidth = .7 * px; g.stroke(haar); g.globalAlpha = 1; }
  }
  /** kleine gestochene Bäume, Grasbüschel, Schilf und Grabkreuze; auf festem Raster, damit Kacheln nahtlos passen */
  #bewuchs(g, m, x0, z0, px) {
    if (!this.kl) return; const st = (m <= .5 ? 17 : 11.5) * px, S = KACHEL * m, r = 9 * px, G = this.st, fein = m <= .5 && this.baeume?.a; g.globalAlpha = 1;
    for (let b = Math.floor((z0 - r) / st); b * st <= z0 + S + r * 2; b++) for (let a = Math.floor((x0 - r) / st); a * st <= x0 + S + r; a++) {
      const h = hash(a, b), h2 = hash(b + 77, a - 31), x = (a + .15 + h * .7) * st, z = (b + .15 + h2 * .7) * st, c = this.klasse(x, z); let s = null, gr = 1;
      if (c === WALD) { if (h < .9 && !fein) s = G[h2 < .45 ? 'nadel' : 'laub']; gr = .82 + h * .4; } else if (c === AUE) { if (h < .16 && !fein) s = G.laub; else if (h < .42) s = G.schilf; } else if (c === PARK) { if (h < .3 && !fein) s = G.laub; else if (h > .93 && m <= 2) s = G.gras; gr = .8 + h; } else if (c === WIESE) { if (h < .13) s = G.gras; } else if (c === SAND) { if (h < .6) s = G.punkt; } else if (c === 3 && m >= 2 && h < .05 && !fein) { s = G.laub; gr = .7; }
      if (!s) continue; const w = s[1] * px * gr, y = s[2] * px * gr; g.drawImage(s[0], x - w / 2, z - y * .86, w, y);
    }
  }
  #stempel() {
    const k = Math.max(2, this.k * 2), mach = (w, h, f) => { const [c, g] = flaeche(w * k, h * k); g.scale(k, k); g.lineCap = g.lineJoin = 'round'; f(g); return [c, w, h]; }, T = '#1d3a30';
    this.st = {
      laub: mach(12, 13, (g) => { g.strokeStyle = g.fillStyle = T; g.globalAlpha = .28; g.beginPath(); g.ellipse(7.6, 11.6, 4, 1, 0, 0, 7); g.fill(); g.globalAlpha = .9; g.lineWidth = 1; g.beginPath(); g.moveTo(6, 11.6); g.lineTo(6, 8.4); g.stroke(); g.beginPath(); for (const [x, y, r] of [[4, 6.2, 2.3], [7.9, 6.2, 2.4], [6, 3.7, 2.7]]) { g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); } g.fillStyle = '#b9c89c'; g.fill(); g.lineWidth = .8; g.beginPath(); g.arc(4, 6.2, 2.4, 1.2, 4.2); g.stroke(); g.beginPath(); g.arc(6, 3.7, 2.8, 3.2, 6.1); g.stroke(); g.beginPath(); g.arc(7.9, 6.2, 2.5, -1.2, 2); g.stroke(); g.lineWidth = .7; g.beginPath(); g.moveTo(8.6, 4.2); g.lineTo(7.2, 6.6); g.moveTo(9.7, 5.2); g.lineTo(8, 8.1); g.moveTo(7.6, 2.6); g.lineTo(6.6, 4.6); g.stroke(); }),
      nadel: mach(9, 14, (g) => { g.fillStyle = T; g.globalAlpha = .28; g.beginPath(); g.ellipse(5.8, 12.6, 3, .9, 0, 0, 7); g.fill(); g.globalAlpha = .9; g.fillStyle = '#a9bd92'; g.strokeStyle = T; g.lineWidth = .8; g.beginPath(); g.moveTo(4.5, .8); g.lineTo(7.8, 11.4); g.lineTo(1.2, 11.4); g.closePath(); g.fill(); g.stroke(); g.fillStyle = T; g.beginPath(); g.moveTo(4.5, .8); g.lineTo(7.8, 11.4); g.lineTo(5, 11.4); g.closePath(); g.fill(); g.beginPath(); g.moveTo(4.5, 11.4); g.lineTo(4.5, 13); g.stroke(); }),
      gras: mach(8, 5, (g) => { g.strokeStyle = '#4e5b34'; g.globalAlpha = .6; g.lineWidth = .8; g.beginPath(); g.moveTo(4, 4.6); g.lineTo(4, 1); g.moveTo(3, 4.6); g.lineTo(1.6, 2.2); g.moveTo(5, 4.6); g.lineTo(6.4, 2.2); g.stroke(); }),
      schilf: mach(11, 6, (g) => { g.strokeStyle = '#2c4a3a'; g.globalAlpha = .65; g.lineWidth = .8; g.beginPath(); g.moveTo(.8, 5.2); g.lineTo(10.2, 5.2); g.moveTo(3, 5); g.lineTo(3, 2.2); g.moveTo(5.4, 5); g.lineTo(5.4, .8); g.moveTo(7.8, 5); g.lineTo(7.8, 2.2); g.stroke(); }),
      punkt: mach(2, 2, (g) => { g.fillStyle = '#7d6a45'; g.globalAlpha = .7; g.beginPath(); g.arc(1, 1, .6, 0, 7); g.fill(); }),
      krone: mach(20, 20, (g) => { g.fillStyle = 'rgba(29,42,30,.3)'; g.beginPath(); g.arc(11.4, 11.6, 7.6, 0, 7); g.fill(); g.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; g.moveTo(9.6 + Math.cos(a) * 5.6 + 2.4, 9.6 + Math.sin(a) * 5.6); g.arc(9.6 + Math.cos(a) * 5.6, 9.6 + Math.sin(a) * 5.6, 2.4, 0, 7); } g.arc(9.6, 9.6, 6, 0, 7); g.strokeStyle = T; g.lineWidth = 1.5; g.stroke(); g.fillStyle = '#b9c89c'; g.fill(); g.lineWidth = .9; g.strokeStyle = 'rgba(29,58,48,.75)'; g.beginPath(); g.arc(9.6, 9.6, 6, -.6, 1.9); g.moveTo(13.2, 8.4); g.arc(9.6, 9.6, 3.8, -.3, 1.6); g.moveTo(10.4, 9.6); g.arc(9.6, 9.6, .5, 0, 7); g.stroke(); }),
      busch: mach(12, 12, (g) => { g.fillStyle = '#c3cfa4'; g.strokeStyle = 'rgba(29,58,48,.8)'; g.lineWidth = 1; g.beginPath(); g.arc(6, 6, 4.3, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.arc(6, 6, 2.4, 0, 1.8); g.stroke(); }),
    };
    this.st.fichte = mach(20, 20, (g) => { g.fillStyle = 'rgba(29,42,30,.3)'; g.beginPath(); g.arc(11.2, 11.4, 7, 0, 7); g.fill(); g.beginPath(); for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283, r = i % 2 ? 5 : 8; g.lineTo(9.6 + Math.cos(a) * r, 9.6 + Math.sin(a) * r); } g.closePath(); g.fillStyle = '#9db487'; g.strokeStyle = T; g.lineWidth = 1; g.fill(); g.stroke(); g.lineWidth = .7; g.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; g.moveTo(9.6, 9.6); g.lineTo(9.6 + Math.cos(a) * 6.4, 9.6 + Math.sin(a) * 6.4); } g.stroke(); });
  }
  #baeumeMalen(g, t, Q, px) {
    const { krone, fichte, busch } = this.st, x0 = Q[0], z0 = Q[1], x1 = Q[2], z1 = Q[3]; g.globalAlpha = .94;
    for (let tz = Math.max(0, Math.floor((z0 - Z0) / TILE)); tz <= Math.min(NTZ - 1, Math.floor((z1 - Z0) / TILE)); tz++) for (let tx = Math.max(0, Math.floor((x0 - X0) / TILE)); tx <= Math.min(NTX - 1, Math.floor((x1 - X0) / TILE)); tx++) {
      const a = t.t[tz * NTX + tx] ?? 0, b = t.t[tz * NTX + tx + 1] ?? a; for (let n = a; n < b; n++) { const x = t.a[n * 4] / 5, z = t.a[n * 4 + 1] / 5; if (x < x0 || x > x1 || z < z0 || z > z1) continue; const h = t.a[n * 4 + 2] / 10, k = t.a[n * 4 + 3] & 7, r = Math.max(3.2 * px, k === 5 ? 1.1 : k === 2 || k === 3 ? 1 + h * .1 : 1.4 + h * .19), s = k === 5 ? busch : k === 2 ? fichte : krone; g.drawImage(s[0], x - r * 1.2, z - r * 1.2, r * 2.4, r * 2.4); }
    }
    g.globalAlpha = 1;
  }
  // --- Straßen ---
  #breite(e, px) { return Math.max([3.4, 3, 2.4, 1.7, 1.5, 1.8, .9, .7, .8, .6, 1][e.c] * px, e.w ?? 4); }
  #wege(g, E, px, m) {
    const an = m >= 16 ? 1 : m >= 8 ? 2 : m >= 4 ? 4 : m >= 2 ? 7 : 10, L = Array.from({ length: 11 }, () => new Map()), fein = [];
    for (const e of E) { if (e.c > an && !(m >= 8 && e.c === 3) || e.br || e.tu) continue; if (e.c >= 7 || m >= 8 && e.c === 3) { fein.push(e); continue; } const w = Math.round(this.#breite(e, px) / px * 2) / 2; let P = L[e.c].get(w); if (!P) L[e.c].set(w, P = new Path2D()); zug(P, e.p); }
    g.lineCap = 'butt';
    for (const [k, farbe, w, d] of [[3, 'rgba(20,17,15,.38)', .6, []], [7, '#6d5230', 1.1, [6, 3.5]], [8, '#2d6a55', 1.2, [5, 2.5]], [9, '#6d5230', .95, [2.2, 2.6]], [10, '#3a2f22', 2.4, [1.2, 1.4]]]) { const l = fein.filter((e) => e.c === k); if (!l.length) continue; g.beginPath(); for (const e of l) zug(g, e.p); if (k > 3 && m <= 1) { g.setLineDash([]); g.strokeStyle = 'rgba(250,245,232,.85)'; g.lineWidth = (w + 1.8) * px; g.stroke(); } g.setLineDash(d.map((v) => v * px)); g.strokeStyle = farbe; g.lineWidth = w * px; g.stroke(); }
    g.setLineDash([]); g.lineCap = 'round'; const r = m >= 4 ? 1.1 : 1.5;
    for (const c of [6, 4, 3, 5, 2, 1, 0]) for (const [w, P] of L[c]) { g.strokeStyle = c === 6 ? 'rgba(20,17,15,.55)' : 'rgba(20,17,15,.86)'; g.lineWidth = (w + (c === 6 ? 1.1 : c <= 1 ? r + .5 : r)) * px; g.stroke(P); }
    const F = [MESSING, '#e6bf6c', '#f4deaa', '#fffaf0', '#fffaf0', '#fdf3dc', '#fbf4e4']; for (const c of [6, 4, 3, 5, 2, 1, 0]) for (const [w, P] of L[c]) { g.strokeStyle = F[c]; g.lineWidth = w * px; g.stroke(P); if (c === 5 && m <= .5) { g.save(); g.setLineDash([.1 * px, 4 * px]); g.strokeStyle = 'rgba(109,82,48,.45)'; g.lineWidth = 1.2 * px; g.stroke(P); g.restore(); } }
  }
  #bruecken(g, E, px, m) {
    const an = m >= 8 ? 2 : m >= 4 ? 4 : 10, l = [...E].filter((e) => e.br && e.c <= an).sort((a, b) => b.c - a.c); if (!l.length) return; g.lineCap = 'butt';
    for (const e of l) { const P = new Path2D(), w = this.#breite(e, px); zug(P, e.p); g.strokeStyle = TINTE; g.lineWidth = w + 3.6 * px; g.stroke(P); g.strokeStyle = PAPIER; g.lineWidth = w + 1.6 * px; g.stroke(P); }
    g.lineCap = 'round'; for (const e of l) { const P = new Path2D(); zug(P, e.p); g.strokeStyle = [MESSING, '#e6bf6c', '#f4deaa', '#fffaf0', '#fffaf0', '#fdf3dc', '#fbf4e4', '#e8d9b8', '#cfe0d2', '#efe2c6', '#e8d9b8'][e.c]; g.lineWidth = this.#breite(e, px); g.stroke(P); }
  }
  #gleiseMalen(g, Q, px, m, br) {
    const L = [...this.#aus(this.schienen, ...Q)].filter((l) => !!l.br === !!br && (m < 4 || l.k === 'main')); if (!L.length && br) return; g.lineCap = 'butt';
    if (!br && m <= 1) for (const p of this.gleise.platforms ?? []) { if (!p.p?.length) continue; g.beginPath(); ring(g, p.p); g.fillStyle = '#d8ccb4'; g.fill(); g.strokeStyle = TINTE; g.lineWidth = .8 * px; g.stroke(); }
    if (!L.length) return; const P = new Path2D(); for (const l of L) zug(P, l.q);
    if (br) { g.strokeStyle = TINTE; g.lineWidth = Math.max(7, 7.5 * px); g.stroke(P); g.strokeStyle = PAPIER; g.lineWidth = Math.max(7, 7.5 * px) - 2 * px; g.stroke(P); }
    if (m <= .25) { g.setLineDash([.28, .5]); g.strokeStyle = '#7b6a4e'; g.lineWidth = 2.5; g.stroke(P); g.setLineDash([]); g.strokeStyle = TINTE; g.lineWidth = 1.7; g.stroke(P); g.strokeStyle = '#d5c8ae'; g.lineWidth = 1.7 - 1.4 * px; g.stroke(P); g.setLineDash([.28, .5]); g.strokeStyle = 'rgba(90,72,48,.65)'; g.lineWidth = 1.4; g.stroke(P); g.setLineDash([]); return; }
    const w = m >= 4 ? 2.6 : 3; g.strokeStyle = TINTE; g.lineWidth = w * px; g.stroke(P); g.strokeStyle = PAPIER; g.lineWidth = (w - 1.5) * px; g.setLineDash([6 * px, 6 * px]); g.stroke(P); g.setLineDash([]);
  }
  // --- Häuser ---
  #haeuserMalen(g, H, Q, px, m) {
    const grob = m >= 4, F = ['#cdb58c', '#c2aa83', '#b9a27e', '#c39a6c', '#b8a88b', '#8f9d86', ROT, '#dccaa6', '#c7a66f', '#a89a80', '#a8452f'], T = '#4b4033', P = F.map(() => null), S = new Path2D(), D = new Path2D(), Z = new Path2D(), hell = ['#5f5341', '#544938', '#4b4233', '#4a3c2c', '#7b705c', '#3f4a40', ROT, '#8d8068', '#5b4a33', '#6b614f', ROT];
    let da = false; const versatz = Math.min(1.7 * px, 2.2);
    for (const e of H) for (let i = 0; i < e.n; i++) {
      const a = e.off[i], b = e.off[i + 1], p = e.P; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let q = a; q < b; q += 2) { const x = p[q], z = p[q + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
      if (x1 < Q[0] || x0 > Q[2] || z1 < Q[1] || z0 > Q[3]) continue; const k = e.K[i]; if (m >= 8 && k === 7) continue; const R = P[k] ??= new Path2D(); da = true;
      R.moveTo(p[a], p[a + 1]); for (let q = a + 2; q < b; q += 2) R.lineTo(p[q], p[q + 1]); R.closePath(); for (const h of e.loch[i] ?? []) ring(R, h); if (grob) continue;
      if (m <= 1) { S.moveTo(p[a] + versatz, p[a + 1] + versatz); for (let q = a + 2; q < b; q += 2) S.lineTo(p[q] + versatz, p[q + 1] + versatz); S.closePath(); }
      if (m <= .5) this.#dach(D, Z, p, a, b, e.D[i], e.A[i], px, m, k);
    }
    if (!da) return; if (grob) { P.forEach((p, k) => { if (!p) return; g.fillStyle = hell[k]; g.globalAlpha = k === 6 || k === 10 ? 1 : m >= 8 ? .6 : .78; g.fill(p, 'evenodd'); }); g.globalAlpha = 1; return; }
    if (m <= 1) { g.fillStyle = 'rgba(20,17,15,.5)'; g.fill(S); }
    P.forEach((p, k) => { if (p) { g.fillStyle = F[k]; g.fill(p, 'evenodd'); } }); if (m <= .5) { g.strokeStyle = 'rgba(40,30,20,.42)'; g.lineWidth = .7 * px; g.stroke(D); g.strokeStyle = 'rgba(30,22,15,.8)'; g.lineWidth = .9 * px; g.stroke(Z); }
    P.forEach((p, k) => { if (p) { g.strokeStyle = k === 6 || k === 10 ? TINTE : T; g.lineWidth = (m >= 2 ? .7 : k === 7 ? .7 : 1) * px; g.stroke(p); } });
  }
  /** Firstlinie und Schraffur der lichtabgewandten Dachseite */
  #dach(D, Z, p, a, b, t, w, px, m, k) {
    if (!t || t === 6) return; let cx = 0, cz = 0, F = 0, L = 0, lx = 1, lz = 0; const n = b - a;
    for (let q = 0; q < n; q += 2) { const x = p[a + q], z = p[a + q + 1], r = (q + 2) % n, X = p[a + r], Zz = p[a + r + 1], f = x * Zz - X * z, l = Math.hypot(X - x, Zz - z); F += f; cx += (x + X) * f; cz += (z + Zz) * f; if (l > L) { L = l; lx = (X - x) / l; lz = (Zz - z) / l; } }
    if (Math.abs(F) < 24) return; cx /= 3 * F; cz /= 3 * F; const o = w * Math.PI / 180; let dx = Math.cos(o), dz = -Math.sin(o); const gut = (u, v) => { const s = Math.abs(u * lx + v * lz); return Math.max(s, 1 - s); }; if (gut(dx, -dz) > gut(dx, dz) + .02) dz = -dz;
    let nx = -dz, nz = dx; if (nx + nz < 0) { nx = -nx; nz = -nz; } // Normale zur Schattenseite (Südost)
    const schnitt = (ox, oz, ux, uz, von) => { const s = []; for (let q = 0; q < n; q += 2) { const x = p[a + q], z = p[a + q + 1], r = (q + 2) % n, X = p[a + r], Y = p[a + r + 1], A = (x - ox) * uz - (z - oz) * ux, B = (X - ox) * uz - (Y - oz) * ux; if (A < 0 === B < 0) continue; const f = A / (A - B); s.push((x + (X - x) * f - ox) * ux + (z + (Y - z) * f - oz) * uz); } s.sort((u, v) => u - v); const e = []; for (let q = 0; q + 1 < s.length; q += 2) { const u = Math.max(s[q], von), v = s[q + 1]; if (v > u) e.push(u, v); } return e; };
    if (t !== 3) { const f = schnitt(cx, cz, dx, dz, -1e9), k2 = t === 2 || t === 5 ? .72 : 1; for (let q = 0; q < f.length; q += 2) { const M = (f[q] + f[q + 1]) / 2, h = (f[q + 1] - f[q]) / 2 * k2; Z.moveTo(cx + dx * (M - h), cz + dz * (M - h)); Z.lineTo(cx + dx * (M + h), cz + dz * (M + h)); } }
    const st = Math.max(2.6 * px, .5), R = Math.hypot(L, Math.abs(F) / L) + 2; for (let s = -Math.ceil(R / st) * st; s < R; s += st) { const ox = cx + dx * s, oz = cz + dz * s, e = schnitt(ox, oz, nx, nz, t === 3 ? -1e9 : 0); for (let q = 0; q < e.length; q += 2) { D.moveTo(ox + nx * e[q], oz + nz * e[q]); D.lineTo(ox + nx * e[q + 1], oz + nz * e[q + 1]); } }
  }

  // --- Schrift: Straßenzüge zu Linien verbinden, damit der Name durchläuft ---
  /** -> [{n: Name, c: Klasse, p: Float32Array [x,z,...], l: Länge}] */
  async zuege() {
    await this.laden(); const { names, edges } = this.strassen, by = new Map(); for (const e of edges) if (e.n >= 0) { if (!by.has(e.n)) by.set(e.n, []); by.get(e.n).push(e); } const out = [];
    for (const [n, l] of by) {
      const an = new Map(), frei = new Set(l); for (const e of l) for (const k of [e.a, e.b]) { if (!an.has(k)) an.set(k, []); an.get(k).push(e); }
      const richt = (e, k) => { const p = e.p, N = p.length; const [x, z, X, Y] = e.a === k ? [p[0], p[1], p[2], p[3]] : [p[N - 2], p[N - 1], p[N - 4], p[N - 3]], q = Math.hypot(X - x, Y - z) || 1; return [(X - x) / q, (Y - z) / q]; };
      for (const s of l) { if (!frei.has(s)) continue; frei.delete(s); let P = s.p.slice(), c = s.c, w = s.len ?? 0;
        for (const vorn of [false, true]) { let k = vorn ? s.a : s.b, e = s; for (;;) { const r = richt(e, k); let best = null, m = -.35; for (const f of an.get(k) ?? []) { if (!frei.has(f)) continue; const d = richt(f, k), g = -(r[0] * d[0] + r[1] * d[1]); if (g > m) { m = g; best = f; } } if (!best) break; frei.delete(best); const q = best.a === k ? best.p : umdrehen(best.p); if (vorn) P = [...umdrehen(q).slice(0, -2), ...P]; else P.push(...q.slice(2)); k = best.a === k ? best.b : best.a; e = best; } }
        let L = 0; for (let i = 2; i < P.length; i += 2) L += Math.hypot(P[i] - P[i - 2], P[i + 1] - P[i - 1]); if (L > 12) out.push({ n: names[n], c, l: L, p: Float32Array.from(P) }); }
    }
    return out.sort((a, b) => a.c - b.c || b.l - a.l);
  }
}
const umdrehen = (p) => { const o = []; for (let i = p.length - 2; i >= 0; i -= 2) o.push(p[i], p[i + 1]); return o; };
/** mittlere Breite eines länglichen Umrisses: 2 F / U */
function dicke(p) { let F = 0, U = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { F += p[j] * p[i + 1] - p[i] * p[j + 1]; U += Math.hypot(p[i] - p[j], p[i + 1] - p[j + 1]); } return U ? Math.abs(F) / U : 0; }
function kasten(p) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); c = Math.max(c, p[i]); b = Math.min(b, p[i + 1]); d = Math.max(d, p[i + 1]); } return [a, b, c, d]; }
function ring(P, p) { P.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) P.lineTo(p[i], p[i + 1]); P.closePath(); }
function zug(P, p) { P.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) P.lineTo(p[i], p[i + 1]); }
export { X0, X1, Z0, Z1 };
