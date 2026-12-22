// Schiebe-Logik des Parkplatz-Spiels, ohne Grafik: Brett lesen, Züge, Breitensuche. Ein Zug = ein Fahrzeug beliebig weit schieben.
// Brett: 36 Zeichen, Zeile für Zeile. '.' frei, '#' Baustelle (fest), 'A' eigenes Auto (Zeile 3, muss rechts hinaus), 'B'.. andere.
export const N = 6, ZIEL = 2;
/** -> { teile: [{ id, len, quer (true = Ost-West), bahn, pos }], fest: Set, start: [pos] } */
export function lies(brett) {
  const m = new Map(), fest = new Set();
  [...brett].forEach((c, i) => { if (c === '#') fest.add(i); else if (c !== '.') { if (!m.has(c)) m.set(c, []); m.get(c).push(i); } });
  const teile = [...m].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([id, f]) => { const quer = f[1] - f[0] === 1; return { id, len: f.length, quer, bahn: quer ? f[0] / N | 0 : f[0] % N, pos: quer ? f[0] % N : f[0] / N | 0 }; });
  return { teile, fest, start: teile.map((t) => t.pos) };
}
const feld = (t, k) => t.quer ? t.bahn * N + k : k * N + t.bahn;
/** Belegung als Feld von 36: -1 frei, -2 fest, sonst Teilnummer */
export function belegt(b, pos, out = new Int8Array(N * N)) { out.fill(-1); for (const f of b.fest) out[f] = -2; b.teile.forEach((t, i) => { for (let k = 0; k < t.len; k++) out[feld(t, pos[i] + k)] = i; }); return out; }
/** Wie weit kann Teil i zurück/vor? -> [min, max] der Position */
export function spanne(b, pos, i, occ = belegt(b, pos)) { const t = b.teile[i]; let a = pos[i], z = pos[i]; while (a > 0 && occ[feld(t, a - 1)] === -1) a--; while (z + t.len < N && occ[feld(t, z + t.len)] === -1) z++; return [a, z]; }
/** Was steht Teil i im Weg (Richtung -1/+1)? Teilnummer, -2 Baustelle, -1 nichts, -3 Rand */
export function hindernis(b, pos, i, dir, occ = belegt(b, pos)) { const t = b.teile[i], k = dir < 0 ? pos[i] - 1 : pos[i] + t.len; return k < 0 || k >= N ? -3 : occ[feld(t, k)]; }
export const frei = (b, pos) => pos[0] === N - b.teile[0].len;
const schl = (p) => { let k = 0; for (const v of p) k = k * 5 + v; return k; };
/** kürzeste Lösung ab pos: [{ i, von, nach }, ...] oder null */
export function loese(b, pos = b.start, grenze = 4e5) {
  if (frei(b, pos)) return []; const von = new Map([[schl(pos), null]]), q = [pos], occ = new Int8Array(N * N);
  for (let h = 0; h < q.length && h < grenze; h++) {
    const p = q[h]; belegt(b, p, occ);
    for (let i = 0; i < p.length; i++) { const [a, z] = spanne(b, p, i, occ);
      for (let k = a; k <= z; k++) { if (k === p[i]) continue; const n = p.slice(); n[i] = k; const s = schl(n); if (von.has(s)) continue; von.set(s, { p, i, von: p[i], nach: k });
        if (i === 0 && frei(b, n)) { const w = []; for (let v = von.get(s); v; v = von.get(schl(v.p))) w.push({ i: v.i, von: v.von, nach: v.nach }); return w.reverse(); }
        q.push(n); } }
  }
  return null;
}
