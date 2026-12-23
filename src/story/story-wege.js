// Wege der Geschichte: das Straßennetz ohne Kanten, die durch feste Häuser und Mauern führen. Geprüft wird jede Kante genau einmal gegen die Körper der Welt, sobald ihre Kachel geladen ist.
//
// const w = new Wege(ctx)
//   w.route(a, b, 'foot' | 'car') -> [{x, z}, …]        wie world.roads.route, umgeht gesperrte Kanten (sie kosten das 25-Fache, sind also nie eine Sackgasse) und rückt Ecken von Hauswänden ab
//   w.zu(kante, 'foot' | 'car') -> bool                 Kante versperrt? (Kacheln, die noch fehlen, gelten als frei und werden später geprüft)
//   w.sperren('foot') -> [{kante, x, z, meter}]         alles bisher Gefundene, auch für die Karte. Kanten tragen dazu e.zu = 1 (nur Autos) | 2 (auch zu Fuß)
//   await w.pruefe(x, z, r)                             lädt die Kacheln ringsum und prüft alle Kanten darin, in Häppchen
const { hypot: hyp, floor, max, min } = Math, R = { foot: .32, car: .95 }, LANG = { foot: 1.4, car: 1.4 }, ERLAUBT = { foot: (e) => e.c > 0 || e.sw, car: (e) => e.c <= 6 };
const X0 = -5120, Z0 = -4096, TILE = 512, NTX = 20;

export class Wege {
  constructor(ctx) { this.ctx = ctx; this.gut = { foot: new Map(), car: new Map() }; this.da = new Set(); }
  get w() { return this.ctx.world; }
  /** Häuser an dieser Stelle schon geladen? Kacheln melden sich selbst, sobald sie da sind */
  geladen(x, z) { const id = floor((z - Z0) / TILE) * NTX + floor((x - X0) / TILE); if (this.da.has(id)) return true; const p = this.w.tiles?.get?.(id); if (!p) return !this.w.tileBuildings; if (!p.gemerkt) { p.gemerkt = true; p.then?.(() => this.da.add(id), () => {}); } return false; }
  /** wie weit steht hier etwas Festes im Weg? 0 = frei */
  eng(x, z, r) {
    const w = this.w, y = w.ground?.(x, z, w.height(x, z) + 2.5, .3)?.y ?? w.height(x, z), k = w.collideCircle(x, z, .05, y, 1.7, .5); if (k.hit && k.collider?.kind === 'building' && w.buildingAt(x, z)) return 9;
    const c = w.collideCircle(x, z, r, y, 1.7, .5); return c.hit && !['person', 'tisch'].includes(c.collider?.kind) ? hyp(c.x - x, c.z - z) : 0;
  }
  zu(e, mode = 'foot') {
    const M = this.gut[mode], alt = M.get(e.i); if (alt !== undefined) return alt > 0; if (e.br) { M.set(e.i, 0); return false; } const r = R[mode], p = e.p; let fehlt = false, lauf = 0, best = 0;
    for (let k = 2; k < p.length; k += 2) { const ax = p[k - 2], az = p[k - 1], dx = p[k] - ax, dz = p[k + 1] - az, l = hyp(dx, dz); for (let t = .4; t < l; t += .7) { const x = ax + dx * t / l, z = az + dz * t / l; if (!this.geladen(x, z)) { fehlt = true; continue; } if (this.eng(x, z, r) > r * 1.15 + .15) { lauf += .7; if (lauf > best) { best = lauf; if (!e.zuBei || best > LANG[mode]) e.zuBei = [x, z]; } } else lauf = 0; } }
    if (best > LANG[mode]) { M.set(e.i, best); e.zu = max(e.zu ?? 0, mode === 'foot' ? 2 : 1); return true; } if (!fehlt) M.set(e.i, 0); return false;
  }
  sperren(mode = 'foot') { return [...this.gut[mode]].filter(([, m]) => m > 0).map(([i, m]) => { const e = this.w.roads.edges[i]; return { kante: i, x: Math.round(e.zuBei[0]), z: Math.round(e.zuBei[1]), meter: +m.toFixed(1) }; }); }
  async pruefe(x, z, r = 500) { await this.w.loadAround?.(x, z, r); for (let i = floor((x - r - X0) / TILE); i <= floor((x + r - X0) / TILE); i++) for (let j = floor((z - r - Z0) / TILE); j <= floor((z + r - Z0) / TILE); j++) if (i >= 0 && j >= 0) this.da.add(j * NTX + i); let n = 0; for (const e of this.w.roads.edges) if (hyp(e.p[0] - x, e.p[1] - z) < r) { this.zu(e, 'foot'); if (ERLAUBT.car(e)) this.zu(e, 'car'); if (++n % 60 === 0) await new Promise((ok) => setTimeout(ok, 0)); } return this.sperren(); }

  /** kürzester Weg über das Netz; gleiche Regeln wie world.roads.path */
  kanten(ax, az, bx, bz, mode) {
    const N = this.w.roads, ok = ERLAUBT[mode] ?? ERLAUBT.foot, A = N.nearest(ax, az, 400, ok), B = N.nearest(bx, bz, 400, ok); if (!A || !B) return null; if (A.edge === B.edge) return [];
    const ziel = B.s < B.edge.len / 2 ? B.edge.a : B.edge.b, ab = A.s < A.edge.len / 2 ? A.edge.a : A.edge.b, G = N.node(ziel), g = new Map([[ab, 0]]), von = new Map(), H = [[0, ab]], fertig = new Set();
    const rein = (v) => { H.push(v); let i = H.length - 1; while (i) { const p = i - 1 >> 1; if (H[p][0] <= H[i][0]) break; [H[p], H[i]] = [H[i], H[p]]; i = p; } }, raus = () => { const r = H[0], l = H.pop(); if (H.length) { H[0] = l; for (let i = 0; ;) { let c = 2 * i + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[i][0] <= H[c][0]) break; [H[c], H[i]] = [H[i], H[c]]; i = c; } } return r; };
    while (H.length) { const [, u] = raus(); if (u === ziel) { const r = []; for (let k = u; von.has(k);) { const f = von.get(k); r.push(f); k = f.dir > 0 ? f.e.a : f.e.b; } return r.reverse(); } if (fertig.has(u)) continue; fertig.add(u);
      for (const l of N.adj[u]) { if (!ok(l.e) || mode === 'car' && l.e.ow && l.dir < 0 || fertig.has(l.to)) continue; const c = g.get(u) + l.e.len / (mode === 'car' ? (l.e.v || 30) / 50 : 1) * (this.zu(l.e, mode) ? 25 : 1) + (l.e.zu && this.gut[mode].get(l.e.i) > 0 ? 120 : 0); if (c < (g.get(l.to) ?? 1e12)) { g.set(l.to, c); von.set(l.to, l); const n = N.node(l.to); rein([c + hyp(n.x - G.x, n.z - G.z) * .5, l.to]); } } }
    return null;
  }
  route(a, b, mode = 'foot') {
    const K = this.kanten(a.x, a.z, b.x, b.z, mode); if (!K) return null; const L = [{ x: a.x, z: a.z }], dazu = (x, z) => { const v = L[L.length - 1]; if (hyp(v.x - x, v.z - z) > .05) L.push({ x, z }); };
    for (const { e, dir } of K) for (let k = 0; k < e.p.length; k += 2) { const j = dir > 0 ? k : e.p.length - 2 - k; dazu(e.p[j], e.p[j + 1]); } dazu(b.x, b.z);
    // Anfang und Ende: nicht erst zur Kreuzung zurücklaufen
    while (L.length > 2 && hyp(L[2].x - L[0].x, L[2].z - L[0].z) < hyp(L[1].x - L[0].x, L[1].z - L[0].z) && this.frei(L[0], L[2], R[mode])) L.splice(1, 1); while (L.length > 2 && hyp(L.at(-3).x - L.at(-1).x, L.at(-3).z - L.at(-1).z) < hyp(L.at(-2).x - L.at(-1).x, L.at(-2).z - L.at(-1).z) && this.frei(L.at(-3), L.at(-1), R[mode])) L.splice(-2, 1);
    return this.abruecken(L, mode);
  }
  /** freie Gerade? */
  frei(a, b, r) { const l = hyp(b.x - a.x, b.z - a.z); for (let t = .6; t < l; t += .8) if (this.eng(a.x + (b.x - a.x) * t / l, a.z + (b.z - a.z) * t / l, r) > .05 || this.w.waterDepth(a.x + (b.x - a.x) * t / l, a.z + (b.z - a.z) * t / l) > .3) return false; return true; }
  /** Stellen, an denen die Linie eine Wand streift, zur freien Seite schieben (höchstens 3 m) */
  abruecken(L, mode) {
    const r = R[mode] + (mode === 'car' ? .35 : .12), w = this.w, aus = [L[0]]; let gerade = true;
    for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i], l = hyp(b.x - a.x, b.z - a.z), n = max(1, Math.ceil(l / 2)); for (let k = 1; k <= n; k++) { const x = a.x + (b.x - a.x) * k / n, z = a.z + (b.z - a.z) * k / n, letzter = i === L.length - 1 && k === n; if (letzter) { aus.push(b); break; }
      if (!this.geladen(x, z) || !this.eng(x, z, r)) { if (k === n || !gerade) aus.push({ x, z }); gerade = true; continue; } let q = null; const y = w.ground?.(x, z, w.height(x, z) + 2.5, .3)?.y ?? w.height(x, z), ux = -(b.z - a.z) / (l || 1), uz = (b.x - a.x) / (l || 1);
      for (let d = .4; d <= 3 && !q; d += .4) for (const s of [d, -d]) if (!this.eng(x + ux * s, z + uz * s, r)) { q = { x: x + ux * s, z: z + uz * s }; break; } if (!q) { const c = w.collideCircle(x, z, r, y, 1.7, .5); q = hyp(c.x - x, c.z - z) < 3 ? { x: c.x, z: c.z } : { x, z }; } aus.push(q); gerade = false; } }
    return aus;
  }
}
void min;
