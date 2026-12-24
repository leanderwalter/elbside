// Verkleinert Texturen für die Fern-Fassungen (index.js, klein). Das Auslesen einer gemalten Zeichenfläche wartet auf die Grafikkarte; hier wartet nur der Worker.
const N = 64, k = new OffscreenCanvas(N, N), g = k.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high';
onmessage = ({ data: { nr, bild } }) => { let d = null; try { g.clearRect(0, 0, N, N); g.drawImage(bild, 0, 0, N, N); d = g.getImageData(0, 0, N, N).data; } catch { /* nicht lesbar */ } bild.close(); postMessage({ nr, d }, d ? [d.buffer] : []); };
