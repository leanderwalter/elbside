// Worker der Pflanzen: malt einmal den Blattstapel und hört dann auf.
import { malen } from './vegetation-malen.js';
onmessage = async ({ data: { k } }) => { const r = await malen(null, k); postMessage(r, [r.data.buffer]); };
