// Prüfstand (nur Entwicklung, wird vom Spiel nicht geladen). Rechnet Stücke und Mischungen mit OfflineAudioContext und misst sie:
//   node tools/shot.mjs --only audio --eval "import('/src/audio/probe.js').then(m => m.musik(['menu'], 40))"
import { Bank } from './bank.js';
import { buildGraph, lauf, musikPegel } from './graph.js';
import { Musik, Stück } from './music.js';
import { TRACKS } from './tracks.js';
import { Song } from './compose.js';
import { FX } from './fx.js';
import { DRUMS, zone } from './instruments.js';
import { Kit, loudness, peak } from './dsp.js';
const bank = new Bank({ limit: 1e9 });
export function messen(b) { // Spitze, mittlere Lautheit, Bänder, NaN, Übersteuerung, Mono-Verträglichkeit
  const L = b.getChannelData(0), R = b.numberOfChannels > 1 ? b.getChannelData(1) : L, sr = b.sampleRate; let e = 0, nan = 0, clip = 0, m = 0, s = 0; for (let i = 0; i < L.length; i++) { const l = L[i], r = R[i]; if (l !== l || r !== r) nan++; e += l * l + r * r; if (Math.abs(l) > .985 || Math.abs(r) > .985) clip++; m += (l + r) ** 2; s += (l - r) ** 2; }
  const k = new Kit(sr), rms = (x) => { let q = 0; for (const v of x) q += v * v; return 10 * Math.log10(q / x.length + 1e-12); }, B = { tief: rms(k.lp(L.slice(), 200)), mitte: rms(k.bp(L.slice(), 900, .5)), hoch: rms(k.hp(L.slice(), 5000)) }; for (const q in B) B[q] = +B[q].toFixed(1);
  return { sek: +(L.length / sr).toFixed(1), spitze: +Math.max(peak(L), peak(R)).toFixed(3), rms: +(10 * Math.log10(e / 2 / L.length + 1e-12)).toFixed(1), laut: +loudness(L, sr).toFixed(1), ...B, breite: +(s / (m + 1e-9)).toFixed(3), nan, clip };
}
async function ir(g, ...n) { for (const [k, a] of [['street', 'strasse'], ['plate', 'platte'], ['church', 'kirche']]) if (n.includes(k)) g[k].in.buffer = (await bank.load('ir:' + a, 'ir', [a])).buf; }
/** Stück offline: genau dieselben Klassen wie im Spiel */
export async function stück(id, sek = 40, { roh = false, vol = .5 } = {}) {
  const def = TRACKS[id], S = new Song(def, 1), n = Math.ceil(sek / S.dur) + 4, keys = new Map(); for (let i = 0; i < n; i++) for (const e of S.next() ?? []) { const z = DRUMS[e.ins] ? 0 : zone(e.ins, e.m); keys.set(`n:${e.ins}:${z}`, [e.ins, z]); } await Promise.all([...keys].map(([k, a]) => bank.load(k, 'note', a)));
  const ac = new OfflineAudioContext(2, sek * 44100, 44100), g = buildGraph(ac); g.master.gain.value = roh ? 1 : lauf(.8) * .84; g.ch.music.gain.value = musikPegel(vol); await ir(g, 'plate'); if (roh) { g.ch.music.disconnect(); g.ch.music.gain.value = 1; g.ch.music.connect(ac.destination); }
  const M = new Musik(ac, g, bank), st = new Stück(M, def, 1, g.music); st.start(.02, .01); await new Promise((r) => setTimeout(r, 60)); st.tick(0, sek); return ac.startRendering();
}
/** Belastung: alles gleichzeitig durch die Summe. Ergebnis darf nie über 1 kommen */
export async function summe(sek = 6) {
  const ac = new OfflineAudioContext(2, sek * 44100, 44100), g = buildGraph(ac); g.master.gain.value = .84; g.ch.music.gain.value = 2.2; await ir(g, 'street', 'plate'); const los = async (n, t, v, to, hold) => { const e = await bank.load((hold ? 'h:' : 'f:') + n + ':0', hold ? 'hold' : 'fx', [n, 0]), s = ac.createBufferSource(), q = ac.createGain(); s.buffer = e.buf; s.loop = e.loop; q.gain.value = v; s.connect(q); q.connect(to); s.start(t); };
  for (const [i, n] of ['crash', 'boom', 'thunder', 'horn_truck', 'siren', 'cheer', 'fanfare', 'hit', 'thud', 'glass', 'trainhorn', 'whistle', 'churchbell'].entries()) await los(n, .2 + i * .12, 1, g.world); for (const n of ['engine', 'rotor', 'skid']) await los(n, 0, 1, g.world); for (const n of ['rain', 'wind', 'river']) await los(n, 0, .7, g.amb);
  return messen(await ac.startRendering());
}
/** Klangbild: Spektrogramme und Pegel als Bild über das Spiel legen */
export function zeichne(list) {
  const W = 1280, H = 720, c = document.createElement('canvas'); c.width = W; c.height = H; c.style.cssText = 'position:fixed;inset:0;z-index:99;background:#111'; document.body.append(c); const g = c.getContext('2d'), h = Math.floor(H / list.length); g.font = '12px sans-serif';
  list.forEach(([label, b], q) => { const x = b.getChannelData(0), N = 1024, wm = 1200, hh = h - 34, sr = b.sampleRate, img = g.createImageData(wm, hh), re = new Float64Array(N), im = new Float64Array(N); let top = 1e-9; const M = []; for (let i = 0; i < wm; i++) { const o = Math.floor(i / wm * (x.length - N)); for (let k = 0; k < N; k++) { re[k] = x[o + k] * (.5 - .5 * Math.cos(6.2832 * k / N)); im[k] = 0; } fft(re, im); const m = new Float64Array(hh); for (let j = 0; j < hh; j++) { const f = 45 * (16000 / 45) ** (j / hh), a = f / sr * N, e = 45 * (16000 / 45) ** ((j + 1) / hh) / sr * N; for (let z = Math.floor(a); z <= Math.max(a, e) && z < N / 2; z++) m[j] = Math.max(m[j], Math.hypot(re[z], im[z])); top = Math.max(top, m[j]); } M.push(m); }
    for (let i = 0; i < wm; i++) for (let j = 0; j < hh; j++) { const v = Math.max(0, 1 + 20 * Math.log10(M[i][j] / top + 1e-9) / 70), p = ((hh - 1 - j) * wm + i) * 4; img.data[p] = Math.min(255, v * 340); img.data[p + 1] = Math.max(0, v - .4) * 420; img.data[p + 2] = v < .5 ? v * 260 : Math.max(0, v - .85) * 1500; img.data[p + 3] = 255; } g.putImageData(img, 70, q * h + 16); g.fillStyle = '#fff'; g.fillText(label, 6, q * h + 12); g.fillStyle = '#6c9'; for (let i = 0; i < wm; i++) { let m = 0; for (let k = Math.floor(i / wm * x.length); k < (i + 1) / wm * x.length; k += 7) m = Math.max(m, Math.abs(x[k])); g.fillRect(70 + i, q * h + h - 2 - m * 15, 1, m * 15); } });
}
function fft(re, im) { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } } for (let l = 2; l <= n; l <<= 1) { const a = -6.283185307 / l; for (let i = 0; i < n; i += l) for (let k = 0; k < l / 2; k++) { const c = Math.cos(a * k), s = Math.sin(a * k), p = i + k, q = p + l / 2, tr = re[q] * c - im[q] * s, ti = re[q] * s + im[q] * c; re[q] = re[p] - tr; im[q] = im[p] - ti; re[p] += tr; im[p] += ti; } } }
export async function musik(ids = Object.keys(TRACKS), sek = 30, bild = true) { const o = {}, L = []; for (const id of ids) { const b = await stück(id, sek); o[id] = messen(b); L.push([id + ' ' + JSON.stringify(o[id]), b]); } if (bild) zeichne(L.slice(0, 5)); return o; }
/** alle Geräusche durch den Worker */
export async function alle() { const bad = []; let n = 0; for (const [k, d] of Object.entries(FX)) for (let i = 0; i < (d.v ?? 1); i++) { try { const e = await bank.load(`f:${k}:${i}`, 'fx', [k, i]), p = peak(e.buf.getChannelData(0)); n++; if (!(p > .02 && p <= 1)) bad.push([k, i, p]); } catch (e) { bad.push([k, i, String(e)]); } } return { n, bad, mb: +(bank.bytes / 1e6).toFixed(1) }; }
