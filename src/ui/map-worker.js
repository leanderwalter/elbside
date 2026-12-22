// Druckerei im Hintergrund: malt Kacheln des Stadtplans, damit das Spiel nicht stockt. Gegenstück: Druck in map.js.
import { Maler } from './map-maler.js';
let maler = null;
onmessage = async ({ data: d }) => {
  try {
    if (d.t === 'start') maler = new Maler({ basis: d.basis, k: d.k });
    else if (d.t === 'zuege') postMessage({ t: 'zuege', zuege: await maler.zuege() });
    else if (d.t === 'kachel') {
      const weg = (c, fertig) => { const b = c.transferToImageBitmap(); postMessage({ t: 'kachel', key: d.key, b, fertig }, [b]); };
      weg(await maler.kachel(d.l, d.i, d.j, (c) => weg(c, false)), true);
    }
  } catch (e) { postMessage({ t: 'fehler', key: d.key, text: String(e?.stack ?? e) }); }
};
