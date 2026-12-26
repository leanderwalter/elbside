import { lichtwerte, LICHT } from './stoffe.js';
export function* innenleben(ctx, b, haus, g) { g.add(haus.gruppe); yield; ctx.schule = { haus }; for (const q of haus.gruppen.values()) q.visible = true; return { update() { lichtwerte(ctx); } }; }
