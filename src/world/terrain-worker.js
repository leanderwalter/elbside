// Worker des Geländes: rechnet einmal Wasserspiegel und Bodentextur aus und hört dann auf.
import { pegel, boden } from './terrain-werk.js';
onmessage = ({ data: { h, bodies } }) => { const p = pegel(bodies), d = boden(h, p.lv); postMessage({ ...p, d }, [p.lv.buffer, p.gross.buffer, d.buffer]); };
