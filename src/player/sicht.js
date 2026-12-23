// Strahl gegen Körper mit eigener Oberfläche top(x, z): world.raycast nimmt deren Seiten bis y1 als Wand, auch wo der Boden viel tiefer liegt (Pflaster von Höfen, Rampen, Brücken).
/** geht der Strahl (Treffer r, Richtung d) an der Trefferstelle über den Körper hinweg? */
export function drueber(r, d) { const c = r.collider; if (!c?.top) return false; const t = c.top(r.x + d.x * .06, r.z + d.z * .06) ?? c.top(r.x - d.x * .06, r.z - d.z * .06); return t == null || r.y > t + .05; }
