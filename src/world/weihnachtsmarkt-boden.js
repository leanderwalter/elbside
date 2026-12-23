// Bodenhöhe auf dem Markt: Gelände plus Pflasterbelag, ohne die Kollision des Markts selbst.
export const BELAG = .025;
export const ground = (ctx, x, z) => ctx.world.height(x, z) + BELAG;
