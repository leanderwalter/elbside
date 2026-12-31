// Worker der Welt: entpackt die Bodenkarte (ein Byte je Punkt) und hört dann auf.
onmessage = async ({ data: { blob, W, H, sparsam } }) => {
  if (sparsam) try { const out = await zeilenweise(blob, W, H); return postMessage(out, [out.buffer]); } catch (e) { console.warn('[boden] zeilenweise geht nicht:', e.message); }
  const b = await createImageBitmap(blob, { colorSpaceConversion: 'none' }), out = new Uint8Array(W * H), n = 480, c = new OffscreenCanvas(W, n), g = c.getContext('2d', { willReadFrequently: true });
  for (let y = 0; y < H; y += n) { g.drawImage(b, 0, -y); const d = g.getImageData(0, 0, W, n).data; for (let i = 0, k = y * W; i < d.length; i += 4) out[k++] = d[i]; } b.close(); postMessage(out, [out.buffer]);
};

/** Handy: Als Bild ausgepackt braucht die Karte 80 MB, weil der Browser vier Bytes je Punkt anlegt. Hier wird das PNG (8 Bit Grau, nicht verschachtelt) selbst gelesen, Zeile für Zeile ins fertige Feld */
export async function zeilenweise(blob, W, H) {
  const b = new Uint8Array(await blob.arrayBuffer()), v = new DataView(b.buffer), teile = [];
  for (let p = 8; p + 8 <= b.length;) { const n = v.getUint32(p), art = v.getUint32(p + 4); if (art === 0x49484452 /* IHDR */ && (v.getUint32(p + 8) !== W || v.getUint32(p + 12) !== H || v.getUint32(p + 16) !== 0x08000000 || b[p + 20])) throw new Error('anderes Format'); if (art === 0x49444154 /* IDAT */) teile.push(b.subarray(p + 8, p + 8 + n)); p += 12 + n; }
  const out = new Uint8Array(W * H), leser = new Blob(teile).stream().pipeThrough(new DecompressionStream('deflate')).getReader(); let y = 0, x = -1, f = 0;
  for (;;) {
    const { done, value } = await leser.read(); if (done) break;
    for (let i = 0; i < value.length && y < H;) {
      if (x < 0) { f = value[i++]; x = 0; continue; } const n = Math.min(W - x, value.length - i), o = y * W; out.set(value.subarray(i, i + n), o + x); x += n; i += n; if (x < W) continue;
      if (f > 4) throw new Error('Filter ' + f); if (f) for (let k = o; k < o + W; k++) { const a = k > o ? out[k - 1] : 0, u = y ? out[k - W] : 0; let d = a; if (f === 2) d = u; else if (f === 3) d = a + u >> 1; else if (f === 4) { const c = k > o && y ? out[k - W - 1] : 0, q = a + u - c, qa = Math.abs(q - a), qu = Math.abs(q - u), qc = Math.abs(q - c); d = qa <= qu && qa <= qc ? a : qu <= qc ? u : c; } out[k] += d; }
      x = -1; y++;
    }
  }
  if (y < H) throw new Error('zu kurz'); return out;
}
