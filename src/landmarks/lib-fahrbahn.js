// Festes Zubehör der Wahrzeichen (Poller, Laternen, Masten, Kübel) steht neben der Fahrbahn, nie darauf: Hier fährt die Schwalbe.
/** Rückt einen Kreis (Weltkoordinaten, Radius r) aus allen Fahrbahnen (Klassen 0 bis 6, dazu 0,3 m Luft) und aus der Mitte von Wegen. Gibt [x, z] zurück oder null, wenn er dafür weiter als weit m wandern müsste: dann weglassen. bis: höchste Klasse, die zählt */
export function abseits(world, x, z, r = .15, weit = 2.6, bis = 9) {
  const N = world?.roads; if (!N?.nearest) return [x, z]; const x0 = x, z0 = z, gut = new Set();
  for (let n = 0, q; (q = N.nearest(x, z, 14, (e) => e.c <= bis && !e.br && !gut.has(e)));) {
    const e = q.edge, d = r + (e.c < 7 ? e.w / 2 + .3 : Math.min(e.w / 2, 1.1) + .2); if (q.dist >= d) { gut.add(e); continue; }
    const nah = q.dist < .05, ux = nah ? Math.cos(q.heading) : (x - q.x) / q.dist, uz = nah ? -Math.sin(q.heading) : (z - q.z) / q.dist; x = q.x + ux * (d + .03); z = q.z + uz * (d + .03); gut.clear();
    if (++n > 10 || Math.hypot(x - x0, z - z0) > weit) return null;
  }
  return [x, z];
}
