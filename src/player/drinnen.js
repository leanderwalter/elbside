// Gehen und Schauen in einem Haus mit mehreren Geschossen (innen.stock, also der Schule). Draußen und in Fahrzeugen läuft hiervon nichts.
//   haus(p)                   ist die Figur in so einem Haus? -> Innenform oder null
//   richtung(ix, iy)          Blickrichtung, auf die sich die Lauftasten beziehen. Solange dieselben Tasten liegen bleiben, bleibt auch die Richtung in der Welt, während der Blick hinter die Figur schwenkt: sonst liefe man mit A im Kreis
//   mitdrehen(p, sp, dt)      Blick hinter die Laufrichtung, im Flur auf seine Achse
//   stelle(cam, p, haus, dt)  Kamera genau hinter der Mitte der Figur; fehlt hinten Platz, steigt sie, statt an den Nacken zu rücken
//   fuehre(p, v, fx, fz, wand, dt)  zur Türmitte und an Kanten vorbei
// Hindernis sind Wände und Türen. Möbel unter 2,1 m sind keins: Über hohe hebt sich der Arm hinweg.
import { inside } from '../world/world.js';
const TAU = Math.PI * 2, wrap = (a) => a - TAU * Math.round(a / TAU), clamp = (v, a, b) => v < a ? a : v > b ? b : v, K = (k, dt) => 1 - Math.exp(-k * dt), ease = (t) => t * t * (3 - 2 * t);
export const HALB = .24; // m, Halbmesser der Figur drinnen
const RUHE = .35, SCHWENK = 2.1, NICKEN = .22, MOEBEL = 2.15, WEIT = 5.6; // s ohne Maus | rad/s | Neigung beim Gehen | bis zu dieser Höhe über dem Boden ein Möbel | m, Umkreis der gemerkten Körper
const FUEHLER = [0, .16, -.16];

export class Drinnen {
  constructor(ctx) { this.ctx = ctx; this.waende = []; this.platten = []; this.hoch = []; this.tick = 0; this.sx = 1e9; this.sz = this.sy = 0; this.H = 3; this.V = .8; this.neig = 0; this.blick = 0; this.w = 0; this.w0 = null; this.mit = 0; this.taste = null; this.bezug = this.anker = this.weg = this.still = null; this.vor = this.halt = this.seit = 0; this.phi = null; this.maus = false; this.steht = 0; this.tuer = null; this.ab = 0; this.form = null; this.zuletzt = -9; }
  /** Innenform, in der die Figur steht, sonst null. Zwischen zwei Formen (Flur und Treppenhaus) ist ein Spalt: darüber hilft die letzte hinweg */
  haus(p) { const { innen, time, world } = this.ctx, f = innen?.stock?.(p.x, p.y + 1, p.z) ?? null; if (f) { this.form = f; this.zuletzt = time.now; } else if (this.form && (time.now - this.zuletzt > .3 || !world.inGrube(p.x, p.z))) this.form = null; return this.form; }

  // --- Laufrichtung und Mitdrehen ---
  richtung(ix, iy) {
    const { cam, input } = this.ctx, a = Math.abs(ix), b = Math.abs(iy); if (a + b < .1) { this.taste = this.bezug = this.anker = this.phi = null; this.maus = false; return cam.yaw; } this.phi = Math.atan2(-ix, iy);
const stick = !!input.finger || input.lastDevice === 'gamepad' && !input.klein; /* Tasten und Steuerkreuz kennen nur acht Richtungen */ if (cam.quiet < RUHE) this.maus = true;
    if (cam.wende > 0) { this.taste = this.bezug = this.anker = null; return cam.yaw + cam.wende - (iy < 0 ? Math.PI : 0); } /* der Blick kehrt gerade um: „zurück“ läuft geradeaus weiter, alles andere gilt schon für den neuen Blick */
    if (cam.mode === 'first' || !cam.follow || cam.quiet < RUHE || cam.kehrt) { this.taste = this.bezug = this.anker = null; return cam.yaw; } if (stick) return this._stick(this.phi, cam.yaw); this.anker = null;
    const t = Math.round(this.phi / TAU * 8); if (t !== this.taste) { this.taste = t; this.bezug = cam.yaw; this.seit = 0; } return this.bezug;
  }
  /** Stick und Finger wie Tasten, nur stufenlos: Zur Seite gedrückt bleibt die Richtung in der Welt stehen. Wandert der Daumen weiter (meist zurück nach vorn), gilt die alte Richtung, bis er zur Ruhe kommt */
  _stick(phi, yaw) {
    const jetzt = this.ctx.time.now, vorn = Math.abs(phi) < .35; this.taste = null;
    if (this.anker != null) { if (Math.abs(wrap(phi - this.anker)) < .35) { this.weg = null; this.halt = phi; return this.bezug; } this.weg ??= jetzt; if (this.still == null || Math.abs(wrap(phi - this.vor)) > .12) { this.vor = phi; this.still = jetzt; } if (jetzt - this.still < .1 && jetzt - this.weg < .5) { this.phi = this.halt; return this.bezug + this.halt - phi; } }
    this.weg = this.still = null; if (vorn) { this.anker = this.bezug = null; return yaw; } this.anker = this.halt = phi; this.seit = 0; return this.bezug = yaw;
  }
  /** Achse des Flurs oder Treppenhauses, wenn die Richtung h höchstens 20 Grad davon abweicht, sonst null */
  achse(h) { const S = this.ctx.schule, t = S?.raum?.typ; if (t !== 'flur' && t !== 'verbinder' && t !== 'treppe') return null; const r = S.tueren.b.rot, q = r + Math.round((h - r) / (TAU / 4)) * TAU / 4; return Math.abs(wrap(q - h)) < .35 ? q : null; }
  mitdrehen(p, sp, dt) {
    const { cam } = this.ctx; let soll = 0; this.seit += dt; const phi = this.phi, geht = phi != null && sp > .6 && !p.locked; this.steht = phi != null && sp < .6 ? this.steht + dt : 0; if (this.steht > .3) { this.steht = 0; this.taste = this.anker = null; } /* steckt vor einer Wand: ab jetzt gilt wieder, was man gerade sieht */
    if (geht && cam.follow && cam.quiet > RUHE && !(cam.wende > 0)) {
      const zurueck = Math.abs(phi) > 2.9, fest = this.bezug != null, h = fest ? this.bezug + phi : cam.yaw, A = zurueck || this.maus && cam.quiet < 1.1 ? null : this.achse(h); // wer mit der Maus schaut, darf auch schräg über den Flur
      if (!zurueck && (fest || Math.abs(phi) < .35)) { const z = A ?? h; if (fest) { this.bezug = wrap(this.bezug + wrap(z - h) * K(4, dt)); } if (phi === 0 || this.seit > .16 || !fest) soll = clamp(wrap(z - cam.yaw) * 2.8, -SCHWENK, SCHWENK) * (Math.abs(phi) > 2 ? .65 : 1); }
      soll *= Math.min(1, sp / 2); cam.pitch += ((p.slide ? .4 : NICKEN) - cam.pitch) * K(.9, dt);
    }
    this.mit += (soll - this.mit) * K(soll ? 7 : 10, dt); if (cam.quiet < RUHE) this.mit = 0; /* die Maus gewinnt sofort */ if (Math.abs(this.mit) > .001) cam.yaw = wrap(cam.yaw + this.mit * dt);
  }

  // --- Umgebung ---
  _sammle(p) {
    if (this.tick++ % 8 && Math.abs(p.x - this.sx) + Math.abs(p.z - this.sz) < .8 && Math.abs(p.y - this.sy) < .5) return; this.sx = p.x; this.sz = p.z; this.sy = p.y; const W = this.waende, P = this.platten, M = this.hoch; W.length = P.length = M.length = 0;
    for (const c of this.ctx.world.near(p.x, p.z, WEIT)) { if (c.y1 < p.y - 4 || c.y0 > p.y + 6 || c.kind === 'vehicle' || c.thin) continue; if (c.walkable && c.kind) P.push(c); else if (c.kind === 'wand' || c.kind === 'tuer' || c.y1 > p.y + MOEBEL && c.y0 < p.y + 1.5) { if (!schmal(c)) W.push(c); } else if (c.y1 > p.y + 1.35 && c.y0 < p.y + 1) M.push(c); }
  }
  /** Boden (Decken, Podeste, Läufe) höchstens bis y */
  _boden(x, z, y) { let b = null; for (const c of this.platten) if (c.cells.length && inside(c, x, z)) { const t = c.top?.(x, z) ?? c.y1; if (t <= y && (b == null || t > b)) { b = t; this.auf = c; } } return b; }
  /** Boden am nächsten Punkt des Arms: Stufen gehen mit, ein Treppenauge zählt nicht, und was seitlich höher liegt (der andere Lauf), nur unter dem Strahl (Höhe h) */
  _weiter(x, z, b, h) { const t = this._boden(x, z, Math.max(b + .5, h - .25)); return t == null || t < b - .8 ? b : t; }
  /** wie weit (0..1) der gerade Arm bis (H, V) frei von Decken und Läufen ist. Sie sind dünn, darum in Schritten von 15 cm */
  _durch(ox, oy, oz, sy, cy, H, V) { const n = Math.ceil(Math.hypot(H, V) / .15), zu = (q) => { const x = ox + sy * H * q, y = oy + V * q, z = oz + cy * H * q; for (const c of this.platten) if (y > c.y0 - .1 && inside(c, x, z) && y < (c.top?.(x, z) ?? c.y1) + .1) return true; return false; }; let frei = false; for (let i = 0; i <= n; i++) { if (!zu(i / n)) frei = true; else if (frei) { let a = (i - 1) / n, b = i / n; for (let k = 0; k < 4; k++) { const m = (a + b) / 2; if (zu(m)) b = m; else a = m; } return a; } } return 1; }
  _decke(x, z, y) { let u = 1e9; for (const c of this.platten) if (c.y0 > y && c.y0 < u && inside(c, x, z)) u = c.y0; return u; }
  /** freie Strecke von (x, z) in Richtung (dx, dz) gegen die Liste l; der Strahl beginnt auf y und steigt um st je m */
  _strahl(l, x, z, dx, dz, max, y, st) {
    let b = max; this.treffer = null; for (const c of l) { if (c.ghost || !c.cells.length) continue; let s = 1e9; if (c.type === 'circle') { const fx = x - c.x, fz = z - c.z, B = fx * dx + fz * dz, D = B * B - fx * fx - fz * fz + c.r * c.r; if (D > 0) { const q = -B - Math.sqrt(D); if (q > 0) s = q; } }
      else { const p = c.pts; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const ex = p[i] - p[j], ez = p[i + 1] - p[j + 1], q = dx * ez - dz * ex; if (Math.abs(q) < 1e-9) continue; const t = ((p[j] - x) * ez - (p[j + 1] - z) * ex) / q, u = ((p[j] - x) * dz - (p[j + 1] - z) * dx) / q; if (u >= 0 && u <= 1 && t > 0 && t < s) s = t; } }
      if (s < b) { const h = y + st * s; if (h > c.y0 - .1 && h < c.y1 + .1) { b = s; this.treffer = c; } } } return b;
  }

  // --- Kamera ---
  /** neu: Kamera steht gerade anderswo (Eintritt, Sprung), dann ohne Übergang */
  stelle(cam, c, p, haus, dt, neu) {
    this._sammle(p.pos); const f = cam.f, y0 = p.pos.y, ox = f.x + cam.off.x, oy = f.y + cam.off.y, oz = f.z + cam.off.z, sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw);
    // Drehtempo des Blicks: Der Arm sieht voraus, wohin er gleich schwenkt, und wird schon vor der Ecke kürzer
    const w = this.w0 == null || neu || !dt ? 0 : clamp(wrap(cam.yaw - this.w0) / dt, -7, 7); this.w0 = cam.yaw; this.w += (w - this.w) * K(14, dt);
    // Treppe: Blick folgt der Steigung in Blickrichtung, hinauf nach oben, hinunter nach unten
    let st = 0; { const v = this._boden(ox - sy * .7, oz - cy * .7, y0 + .75), a = this.auf, h = this._boden(ox + sy * .7, oz + cy * .7, y0 + .75), b = this.auf; if (v != null && h != null && (a.kind === 'treppe' || b.kind === 'treppe') && v > y0 - .8 && h > y0 - .8) st = clamp((v - h) / 1.4, -.7, .7); } this.neig += (-.55 * Math.atan(st) - this.neig) * (neu ? 1 : K(3, dt));
    const P = clamp(cam.pitch + this.neig, -.75, 1.35), tp = Math.tan(P), D = cam.dist * (P < 0 ? 1 + Math.sin(P) * .45 : 1), Hw = D * Math.cos(P);
    // waagerecht: Wände hinter der Figur, dazu die Türen (ihr Sturz hat keinen Körper, und eine zufallende Tür gibt es als Körper erst, wenn sie zu ist)
    let frei = 1e9; for (const a of FUEHLER) frei = Math.min(frei, this._strahl(this.waende, ox + cy * a, oz - sy * a, sy, cy, Hw + .4, oy, Math.min(tp, .3)));
    let ziel = Math.min(Hw, frei - .24); if (Math.abs(this.w) > .15 || p.vel.x || p.vel.z) for (const t of [.12, .24, .36]) { const q = cam.yaw + clamp(this.w * t, -.75, .75), g = Math.min(t, this._strahl(this.waende, ox, oz, p.vel.x / 9, p.vel.z / 9, .3, oy, 0) * 9 * .1); ziel = Math.min(ziel, (this._strahl(this.waende, ox + p.vel.x * g, oz + p.vel.z * g, Math.sin(q), Math.cos(q), Hw + .4, oy, .1) - .24) * (1 + t)); }
    let sturz = 1e9, zu = 1e9; const T = this.ctx.schule?.tueren; if (T) { const [lx, lz] = T.b.l(ox, oz), [mx, mz] = T.b.l(ox + sy, oz + cy), ux = mx - lx, uz = mz - lz; for (const t of T.liste) { if (Math.abs(t.y - y0) > 1.2) continue; const dn = ux * t.n[0] + uz * t.n[1]; if (Math.abs(dn) < .1) continue; const s = ((t.x - lx) * t.n[0] + (t.z - lz) * t.n[1]) / dn; if (s < .02 || s > Hw + .3) continue; const l = (lx + ux * s - t.x) * t.r[0] + (lz + uz * s - t.z) * t.r[1]; if (Math.abs(l) > t.b / 2 + .1) continue; sturz = Math.min(sturz, (t.y + t.h - .16 - oy) / Math.max(s, .12)); if (t.aussen) ziel = Math.min(ziel, s - .24 + 1.4 * (1 - ease(clamp((s - .2) / 1.5, 0, 1)))); /* Haustür: Der Blick kommt mit herein, statt draußen vor der Lampe zu hängen */ if (t.offen < 1 && t.bis <= T.zeit) zu = Math.min(zu, s - .24); } }
    ziel = Math.max(.06, ziel); this.H = neu ? ziel : this.H + (ziel - this.H) * K(ziel < this.H ? 15 : 3.4, dt); if (zu < this.H) this.H += (Math.max(.06, zu) - this.H) * K(7, dt); this.H = Math.max(.05, Math.min(this.H, frei - .12));
    // senkrecht: Je enger es hinten ist, desto höher; darüber hinaus über hohe Möbel hinweg
    const H = this.H, eng = 1 - ease(clamp((H - .3) / 1.6, 0, 1)); let V = H * tp; V = Math.max(V, V + (1.12 - V) * eng); const m = this._strahl(this.hoch, ox, oz, sy, cy, H, oy - .2, 0); if (this.treffer) V = Math.max(V, (this.treffer.y1 + .14 - oy) * H / Math.max(m, .45));
    const dach = (b) => haus.y1 > Math.max(oy + .5, b + 1) ? haus.y1 : 1e9; /* auf Podesten zwischen zwei Etagen gehört die Form der unteren */ let o = Math.max(.2, sturz) * H, u = -1e9, by = y0, L = H; const n = Math.max(2, Math.ceil(H / .45)); for (let i = 1; i <= n; i++) { // Boden und Decke entlang des Arms, vom Boden der Figur aus weitergetastet
      const s = H * i / n, x = ox + sy * s, z = oz + cy * s; by = this._weiter(x, z, by, oy + this.V * i / n); const d = Math.min(this._decke(x, z, by + .7), dach(by)), a = (d - .2 - oy) * H / s, b = (by + .3 - oy) * H / s; if (Math.max(u, b) > Math.min(o, a) && i > 1) { L = H * (i - 1) / n; break; } o = Math.min(o, a); u = Math.max(u, b); }
    V = clamp(V, Math.min(u, o), o); { const q = this._durch(ox, oy, oz, sy, cy, L, V); if (q < 1) { L *= q; V *= q; } } if (L < H) this.H += (L - this.H) * K(12, dt); this.V = neu ? V : this.V + (V - this.V) * K(7, dt);
    // hart: nie in Decke oder Boden
    const X = ox + sy * this.H, Z = oz + cy * this.H, bo = this._weiter(X, Z, by, oy + this.V), de = Math.min(this._decke(X, Z, bo + .7), dach(bo)); this.V = clamp(this.V, bo + .14 - oy, Math.max(bo + .15, de - .12) - oy);
    { const q = this._durch(ox, oy, oz, sy, cy, this.H, this.V); if (q < 1) { this.H *= q; this.V *= q; } }
    c.position.set(ox + sy * this.H, oy + this.V, oz + cy * this.H); this.ab = Math.hypot(this.H, this.V); const e = Math.atan2(this.V, Math.max(this.H, .12)), z = (e - P) * (e > P ? .62 : .55); this.blick = neu ? z : this.blick + clamp((z - this.blick) * K(9, dt), -3 * dt, 3 * dt); return P + this.blick;
  }

  // --- Gehen ---
  /** fx, fz: gewünschte Richtung (Länge 1); wand = woran die Figur im letzten Bild stieß */
  fuehre(p, v, fx, fz, wand, dt) {
    const T = this.ctx.schule?.tueren, w = this.ctx.world; let an = null; if (T) { const [x, z] = T.b.l(p.x, p.z), [ax, az] = T.b.l(p.x + fx, p.z + fz), gx = ax - x, gz = az - z;
      for (const t of T.liste) { if (Math.abs(t.y - p.y) > .7) continue; const dx = x - t.x, dz = z - t.z, dn = dx * t.n[0] + dz * t.n[1], dl = dx * t.r[0] + dz * t.r[1], g = gx * t.n[0] + gz * t.n[1]; if (Math.abs(dn) > 1.5 || Math.abs(g) < .8 || dn * g > 0 && Math.abs(dn) > .3 || Math.abs(dl) > t.b / 2 - HALB + .22) continue;
        an = t; if (this.tuer !== t) { this.tuer = t; this.mitte = dl - clamp(dl, -.25, .25); } const [rx, rz] = T.b.w(t.r[0], t.r[1]), [nx, nz] = T.b.w(0, 0), X = rx - nx, Z = rz - nz, q = v.x * X + v.z * Z, k = clamp((this.mitte - dl) * 4.5, -1.3, 1.3) - q; const s = K(9, dt); v.x += X * k * s; v.z += Z * k * s; break; } } this.tuer = an;
    if (an || !wand || v.x * fx + v.z * fz > 1.4) return; // hängt an einer Kante: die nächste freie Seite suchen, höchstens 40 cm daneben
    for (const s of [.1, .2, .3, .4]) for (const e of [1, -1]) { const X = p.x - fz * s * e, Z = p.z + fx * s * e; if (w.collideCircle(X, Z, HALB - .02, p.y, 1.78, .5).hit || w.collideCircle(X + fx * .3, Z + fz * .3, HALB - .02, p.y, 1.78, .5).hit) continue; const k = 1.7 * K(16, dt); v.x -= fz * e * k; v.z += fx * e * k; return; }
  }
}
/** Pfosten und schmale Stützen verdecken nichts Wichtiges */
function schmal(c) { const b = c.bb; return c.kind !== 'tuer' && c.kind !== 'wand' && b[2] - b[0] < .7 && b[3] - b[1] < .7; }
