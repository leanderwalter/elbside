// Worker der Welt: entpackt die Bodenkarte (ein Byte je Punkt) und hört dann auf.
onmessage = async ({ data: { blob, W, H } }) => {
  const b = await createImageBitmap(blob, { colorSpaceConversion: 'none' }), out = new Uint8Array(W * H), n = 480, c = new OffscreenCanvas(W, n), g = c.getContext('2d', { willReadFrequently: true });
  for (let y = 0; y < H; y += n) { g.drawImage(b, 0, -y); const d = g.getImageData(0, 0, W, n).data; for (let i = 0, k = y * W; i < d.length; i += 4) out[k++] = d[i]; } b.close(); postMessage(out, [out.buffer]);
};
