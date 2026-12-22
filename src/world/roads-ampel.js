// Ampeln: echte Standorte (OSM) auf Knoten des Netzes abbilden, Phasen planen. Reine Rechnung, läuft im Worker (Bau) und im Hauptfaden (ctx.roads.signal) gleich.
import { AMPEL, FUSSAMPEL } from './roads-osm.js';

/** Liefert { anlagen: [{id, x, z, Z, versatz, anfahrt: [{i, n, vor, arm, g}], knoten: Set, fuss: [[x, z, g]], gruppen: [[ab, bis], ...]}], an: Map 'n:i' -> [Anlage, Gruppe], knoten: Set } */
export function ampeln(net) {
  const P = []; for (let k = 0; k < AMPEL.length; k += 2) P.push([AMPEL[k], AMPEL[k + 1], 1]); for (let k = 0; k < FUSSAMPEL.length; k += 2) P.push([FUSSAMPEL[k], FUSSAMPEL[k + 1], 0]);
  const gr = P.map((_, i) => i), f = (i) => { while (gr[i] !== i) i = gr[i] = gr[gr[i]]; return i; }; for (let i = 0; i < P.length; i++) for (let j = 0; j < i; j++) if (Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]) < 34) gr[f(i)] = f(j);
  const H = new Map(); P.forEach((p, i) => { const k = f(i); if (!H.has(k)) H.set(k, []); H.get(k).push(p); });
  const N = new Map(), z = (x, y) => Math.floor(x / 32) * 4096 + Math.floor(y / 32); for (let n = 0; n < net.nodes.length / 2; n++) { const k = z(net.nodes[n * 2], net.nodes[n * 2 + 1]); if (!N.has(k)) N.set(k, []); N.get(k).push(n); }
  const anlagen = [], an = new Map(), alle = new Set(), nah = (x, y, r) => { const o = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const n of N.get(z(x + i * 32, y + j * 32)) ?? []) if (Math.hypot(net.nodes[n * 2] - x, net.nodes[n * 2 + 1] - y) < r) o.push(n); return o; };
  for (const Q of H.values()) {
    const kern = new Set(), auto = (n) => net.arms(n).filter((a) => a.c <= 5 && !a.zufahrt);
    for (const p of Q) for (const n of nah(p[0], p[1], 19)) { const a = auto(n); if (a.length >= 3 && a.some((q) => q.c <= 3)) kern.add(n); }
    const nur = !kern.size; if (nur) { let b = null, d = 12; for (const p of Q) for (const n of nah(p[0], p[1], 12)) if (auto(n).length === 2 && auto(n)[0].c <= 4) { const q = Math.hypot(net.nodes[n * 2] - p[0], net.nodes[n * 2 + 1] - p[1]); if (q < d) { d = q; b = n; } } if (b == null) continue; kern.add(b); }
    // Innenkanten und Überwege bis zur Haltlinie mitnehmen
    const K = new Set(kern); for (let w = 0; w < 4; w++) for (const n of [...K]) for (const a of auto(n)) { const m = a.vor ? a.e.b : a.e.a, l = net.frame(a.i).len; if (K.has(m)) continue; const x = net.nodes[m * 2], y = net.nodes[m * 2 + 1], zu = auto(m).length === 2, pkt = Q.some((p) => Math.hypot(p[0] - x, p[1] - y) < 5); if (zu && l < 24 && pkt || l < 9 && zu && net.arms(m).some((q) => !q.fahr)) K.add(m); else if (auto(m).length > 2 && l < 26 && Q.length > 2 && a.c <= 2 && Q.some((p) => Math.hypot(p[0] - x, p[1] - y) < 16)) K.add(m); }
    const anfahrt = []; for (const n of K) for (const a of auto(n)) { const m = a.vor ? a.e.b : a.e.a; if (K.has(m)) continue; if (a.e.ow && a.vor) continue; anfahrt.push({ i: a.i, n, vor: a.vor, arm: a, phi: a.phi, g: 0 }); }
    if (!anfahrt.length) continue; const A = { id: anlagen.length, x: Q.reduce((s, p) => s + p[0], 0) / Q.length, z: Q.reduce((s, p) => s + p[1], 0) / Q.length, anfahrt, knoten: K, fuss: [], nur }, haupt = anfahrt.reduce((p, q) => q.arm.c < p.arm.c || q.arm.c === p.arm.c && q.arm.hw > p.arm.hw ? q : p).phi;
    for (const a of anfahrt) { let d = Math.abs(a.phi - haupt) % Math.PI; if (d > Math.PI / 2) d = Math.PI - d; a.g = nur || d < Math.PI / 4 ? 0 : 1; } const zwei = anfahrt.some((a) => a.g);
    if (nur || !zwei) { A.Z = 48; A.gruppen = [[2, 30], [36, 44]]; } else { const c1 = Math.min(...anfahrt.filter((a) => a.g).map((a) => a.arm.c)), lang = c1 <= 2 ? 22 : 16; A.Z = 32 + lang + 12; A.gruppen = [[2, 32], [38, 38 + lang]]; }
    A.versatz = Math.abs(Math.round(A.x * .07 + A.z * .05)) % A.Z; for (const p of Q) if (!p[2]) { let g = 0, d = 1e9; for (const e of [...K].flatMap((n) => auto(n))) { const q = net.lage(net.frame(e.i), p[0], p[1]); if (q.d < d) { d = q.d; let w = Math.abs(e.phi - haupt) % Math.PI; if (w > Math.PI / 2) w = Math.PI - w; g = nur || w < Math.PI / 4 ? 0 : 1; A.f = e; } } if (d < 6) A.fuss.push([p[0], p[1], g, A.f.i]); }
    for (const n of K) { alle.add(n); for (const a of auto(n)) an.set(n + ':' + a.i, [A, -1]); } for (const a of anfahrt) an.set(a.n + ':' + a.i, [A, a.g]); anlagen.push(A);
  }
  return { anlagen, an, knoten: alle };
}
/** Zustand einer Gruppe: 'green' | 'yellow' | 'red' */
export function zustand(A, g, t) { const u = (((t + A.versatz) % A.Z) + A.Z) % A.Z, [a, b] = A.gruppen[g]; return u >= a && u < b ? 'green' : u >= b && u < b + 3 ? 'yellow' : 'red'; }
