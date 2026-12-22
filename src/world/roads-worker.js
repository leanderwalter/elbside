// Worker der Straßen: nimmt die Rohdaten einmal entgegen und baut Kacheln auf Zuruf.
import { Werk, puffer } from './roads-werk.js';
let werk = null; const raus = (art, d, nr) => postMessage({ art, d, nr }, [...puffer(d)]);
onmessage = ({ data }) => {
  try {
    if (data.art === 'start') { werk = new Werk(data.d); raus('bilder', werk.bilder()); raus('global', werk.global()); raus('texturen', werk.texturen()); }
    else if (data.art === 'kachel') raus('kachel', werk?.kachel(data.nr) ?? null, data.nr);
    else if (data.art === 'fern') raus('fern', werk?.fern() ?? []);
  } catch (e) { postMessage({ art: 'fehler', nr: data.nr, text: `${data.art} ${data.nr ?? ''}: ${e?.stack ?? e}` }); }
};
