// Große feste Netze (Häuser und Straßen einer 512-m-Kachel) in räumliche Stücke ordnen, damit je Bild nur die sichtbaren gezeichnet werden (Zeichnen: stueckeln in gfx/sicht.js). Ohne three.js, läuft auch im Worker.
/** Sortiert die Dreiecke in idx nach Feldern der Kantenlänge feld (Einheit wie pos), innerhalb eines Feldes bleibt ihre Reihenfolge. weite: Zahlen je Punkt in pos.
 *  lagen: Stellen in idx, an denen eine neue Malschicht beginnt; Schichten bleiben in ihrer Folge (für Beläge, die übereinander gemalt werden).
 *  -> Float32Array, je Stück 8 Werte: Anfang in idx, Zahl, kleinste Ecke x y z, größte Ecke x y z */
export function ordnen(pos, weite, idx, feld, lagen = null) {
  const n = idx.length / 3, stueck = new Uint32Array(n), nr = new Map(), zahl = [], L = lagen ?? []; let l = 0;
  for (let t = 0; t < n; t++) { while (l < L.length && L[l] <= t * 3) l++; const a = idx[t * 3] * weite, k = (l * 4096 + Math.floor(pos[a + 2] / feld) + 2048) * 4096 + Math.floor(pos[a] / feld) + 2048; let i = nr.get(k); if (i === undefined) { i = zahl.length; nr.set(k, i); zahl.push(0); } stueck[t] = i; zahl[i]++; }
  const folge = [...nr].sort((a, b) => a[0] - b[0]), out = new Float32Array(zahl.length * 8), rang = new Uint32Array(zahl.length), ab = new Uint32Array(zahl.length); let s = 0; folge.forEach(([, i], r) => { rang[i] = r; ab[i] = s; const o = r * 8; out[o] = s; out[o + 1] = zahl[i] * 3; out[o + 2] = out[o + 3] = out[o + 4] = 1e9; out[o + 5] = out[o + 6] = out[o + 7] = -1e9; s += zahl[i] * 3; });
  const neu = new idx.constructor(idx.length); for (let t = 0; t < n; t++) { const i = stueck[t], o = rang[i] * 8; for (let j = 0; j < 3; j++) { const p = idx[t * 3 + j], a = p * weite; neu[ab[i]++] = p; for (let q = 0; q < 3; q++) { const v = pos[a + q]; if (v < out[o + 2 + q]) out[o + 2 + q] = v; if (v > out[o + 5 + q]) out[o + 5 + q] = v; } } }
  idx.set(neu); return out;
}
