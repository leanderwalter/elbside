// Malt die Beschriftung des Stadtplans aus einer fertigen Liste (map-schrift.js, liste). Läuft im Worker: Jeder Buchstabe steht anders gedreht auf seiner Straße, das kostete den Hauptfaden 40 ms je Bild. Ohne Worker malt map-schrift.js damit selbst.
//   ['w', Deckkraft, Schrift, Größe, Fluss?, [Buchstabe, x, y, Drehung, Breite, …]]   Name auf der Straße
//   ['s', Deckkraft, Schrift, x, y, Breite, Höhe, Text]   Straßenschild    ['t', Deckkraft, Schrift, y, Text, [x, …]]   Ortsteil, gesperrt    ['p', Deckkraft, Schrift, x, y, Text, Farbe, ohne Rand?]   alles andere
const TINTE = '#14110f';
export function male(g, L, u, dpr) {
  g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.textAlign = 'left';
  for (const e of L) {
    g.globalAlpha = e[1]; g.font = e[2];
    if (e[0] === 'w') {
      const [, , , gr, fl, G] = e; for (const lauf of fl ? [1] : [0, 1]) for (let k = 0; k < G.length; k += 5) { const c = Math.cos(G[k + 3]), si = Math.sin(G[k + 3]); g.setTransform(dpr * c, dpr * si, -dpr * si, dpr * c, G[k + 1] * dpr, G[k + 2] * dpr); if (!lauf) { g.strokeStyle = 'rgba(250,244,228,.92)'; g.lineWidth = gr * .26; g.strokeText(G[k], -G[k + 4] / 2, gr * .34); } else { g.fillStyle = fl ? 'rgba(226,234,212,.82)' : TINTE; g.fillText(G[k], -G[k + 4] / 2, gr * .34); } } g.setTransform(dpr, 0, 0, dpr, 0, 0);
    } else if (e[0] === 's') { const [, , , x, y, w, h, n] = e; g.fillStyle = '#d9a441'; g.strokeStyle = TINTE; g.lineWidth = 1.3 * u; g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, 2.5 * u); g.fill(); g.stroke(); g.fillStyle = TINTE; g.fillText(n, x - w / 2 + 4.5 * u, y + 3.8 * u); }
    else if (e[0] === 't') { const [, , , y, n, q] = e; for (const lauf of [0, 1]) { let i = 0; for (const c of n) { if (lauf) { g.fillStyle = '#8f2a1f'; g.fillText(c, q[i++], y); } else { g.strokeStyle = 'rgba(248,241,224,.9)'; g.lineWidth = 4.5 * u; g.strokeText(c, q[i++], y); } } } }
    else { const [, , , x, y, n, farbe, ohne] = e; if (!ohne) { g.strokeStyle = 'rgba(248,241,224,.95)'; g.lineWidth = 3.6 * u; g.strokeText(n, x, y); } g.fillStyle = farbe; g.fillText(n, x, y); }
  }
  g.globalAlpha = 1;
}
