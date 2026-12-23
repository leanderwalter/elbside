// Worker der Pflanzen: malt einmal den Blattstapel und hört dann auf.
import { malen } from './vegetation-malen.js';
onmessage = async ({ data: { k, winter } }) => { const r = await malen(null, k, winter); postMessage(r, [r.data.buffer]); };
