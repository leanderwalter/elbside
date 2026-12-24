// Strahl gegen Körper mit eigener Oberfläche top(x, z): world.raycast nimmt deren Seiten bis y1 als Wand, auch wo der Boden viel tiefer liegt (Pflaster von Höfen, Rampen, Brücken).
/** geht der Strahl (Treffer r, Richtung d) an der Trefferstelle über den Körper hinweg? */
export function drueber(r, d) { const c = r.collider; if (!c?.top) return false; const t = c.top(r.x + d.x * .06, r.z + d.z * .06) ?? c.top(r.x - d.x * .06, r.z - d.z * .06); return t == null || r.y > t + .05; }

// Sonnenschirme vor Cafés: Möbel ohne Körper, das Tuch hängt genau auf Kamerahöhe. Der Kameraarm taucht darunter durch.
/** Marktstand (Wochenmarkt): vier Pfosten, Auslage bis 1,3 m, Tuch ab 1,95 m über dem Boden. Dazwischen ist Luft, der Arm geht dort hindurch wie unter einem Schirm. */
const TUCH = 1.95;
export const stand = (c) => c.markt === 1;
/** bleibt ein Arm mit der Steigung s (Sinus) vom Drehpunkt o bis zur Länge l unter dem Tuch des Standes c? */
export const unterTuch = (c, o, s, l) => o.y + s * l < c.y0 + .4 + TUCH;
/** sammelt die stehenden Schirme (und im Umkreis des Marktes die Stände) rings um (x, z) in out: { x, z, r, u: Unterkante des Volants, o: Spitze } */
export function schirme(F, x, z, r, out, world) { out.length = 0; if (world && Math.abs(x + 8) < 96 && Math.abs(z) < 96) for (const c of world.near(x, z, r)) if (stand(c) && !c.ghost) for (const u of [-.65, .65]) out.push({ x: c.x + Math.cos(c.rot) * u, z: c.z - Math.sin(c.rot) * u, r: 1.55, u: c.y0 + .4 + TUCH - .25, o: c.y0 + 3.3 }); F?.nahe?.(x, z, r, (a, c, q, y, h) => { if (h > 2 && q < .6) { const s = h / 2.7; out.push({ x: a, z: c, r: 1.45 * s + .3, u: y + 1.89 * s - .3, o: y + 2.62 * s + .1 }); } }); return out; }
/** steilste Neigung bis w, bei der der Arm (Länge d, Drehpunkt o, Richtung nach hinten (sy, cy)) unter allen Schirmen bleibt. Wer von weit oben zusieht, behält seine Neigung. */
export function unterSchirm(l, o, cy, sy, w, d, tempo = 0) {
  const t = Math.tan(w), H = d * Math.cos(w); let r = w;
  for (const s of l) {
    const x = s.x - o.x, z = s.z - o.z, q = x * cy - z * sy, b2 = s.r * s.r - q * q; if (b2 <= 0 || o.y > s.u + .25) continue; const m = x * sy + z * cy, b = Math.sqrt(b2), a = m - b; // unter dem Tuch ist der Arm von a bis m + b
    if (m + b <= .05 || a > H + tempo * .2 || o.y + t * Math.min(H, m + b) <= s.u || a > 0 && o.y + t * a > s.u + .45 && o.y + t * Math.max(0, m) > s.o) continue;
    const n = Math.max(-.12, Math.atan((s.u - o.y) / Math.min(H, m + b))); if (w - n < .5 && n < r) r = n;
  }
  return r;
}
