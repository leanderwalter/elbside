// Baugrube der Hundertwasserschule: Der Boden des Untergeschosses liegt unter dem Gelände. Umriss in Fassadenmitte (örtlich), damit weder draußen ein Spalt noch drinnen Gras zu sehen ist. world.grube() macht den Rest (world.js, terrain-grube.js).
import { Y, AUSSENTUER } from './plan.js';
const M = .17; // halbe Wanddicke

/** ganzes Haus als ein Vieleck: Südflügel, Verbinder, Halle, Verbinder, Nordflügel mit den Schrägen des Nordostturms */
export const UMRISS = [
  [-28.42 + M, 31.35 - M], [-28.42 + M, 23.54 + M], [-3.63 + M, 23.54 + M], [-3.63 + M, 14.5 - M], [-14.76 + M, 14.5 - M], [-14.76 + M, -14.67 + M], [-3.63 + M, -14.67 + M], [-3.63 + M, -23.69 - M], [-28.42 + M, -23.69 - M], [-28.42 + M, -31.49 + M],
  [27.81, -31.49 + M], [30.14 - M, -29.13], [30.13 - M, -26.07], [27.73, -23.69 - M], [2.33 - M, -23.69 - M], [2.33 - M, -14.67 + M], [13.42 - M, -14.67 + M], [13.42 - M, 14.5 - M], [2.33 - M, 14.5 - M], [2.33 - M, 23.54 + M], [30.09 - M, 23.54 + M], [30.09 - M, 31.35 - M],
];
/** freie Stellen vor den Türen, Blick zur Tür: hierher setzen Karte und Teleport, wer mitten ins Haus will */
export const VOR = AUSSENTUER.map((t) => ({ sued: [1, 36.5], nord: [.85, -37], hof_no: [20.6, -18.6], hof_so: [5.6, 19.2] })[t.id]?.concat(Math.atan2(t.n[0], t.n[1]))).filter(Boolean);

/** b = Bau der Schule. -> entfernen() */
export const grabe = (b) => b.ctx.world.grube({ pts: UMRISS.map(([x, z]) => b.w(x, z)), y0: Y[0] - .04, y1: Y[1] - .02, name: 'Hundertwasserschule', vor: VOR.map(([x, z, h]) => { const [X, Z] = b.w(x, z); return { x: X, z: Z, h: b.a(h) }; }) }); // Sohle knapp unter, Oberkante knapp unter dem Estrich: Der Rohbau legt seine Böden als Körper darüber
