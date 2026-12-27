// Platz machen und freie Sicht: Leute im Haus treten zur Seite, wenn die Figur kommt, und wer ihr den Blick verstellt, verblasst. Alles im Haussystem, ohne Körper: Niemand kann die Figur festhalten oder einsperren, niemand wird umgerannt.
//   P.vor(dt, px, py, pz)    einmal je Bild: Tempo der Figur, Ort der Kamera
//   P.weiche(a, dt, vx, vz)  a = { x, y, z, ox, oz }: verschiebt nur ox, oz (Abstand vom eigenen Weg oder Platz); gibt das Tempo des Schritts zurück. a.eng: kein Platz zum Ausweichen
//   P.verdeckt(a, hoch, war) steht a vor der Kamera oder zwischen ihr und der Figur?
const { hypot, min, max, abs } = Math, ABST = .6, KNAPP = .48, WEIT = 3.4, HALB = .19;

export class Platz {
  constructor(ctx, b) { this.ctx = ctx; this.b = b; this.px = this.pz = this.py = 1e9; this.vx = this.vz = 0; this.k = [1e9, 0, 1e9]; this.nah = 1.3; }
  vor(dt, px, py, pz) {
    if (dt > 0) { let vx = (px - this.px) / dt, vz = (pz - this.pz) / dt; if (hypot(vx, vz) > 11) vx = vz = this.vx = this.vz = 0; const q = min(1, dt * 14); this.vx += (vx - this.vx) * q; this.vz += (vz - this.vz) * q; } this.px = px; this.py = py; this.pz = pz;
    const c = this.ctx.camera?.position, k = this.k; if (c) { [k[0], k[2]] = this.b.l(c.x, c.z); k[1] = c.y; } this.lx = px - k[0]; this.lz = pz - k[2]; this.l = hypot(this.lx, this.lz);
  }
  /** nächste Stelle, an der a mit seinem Umfang stehen kann (Wände, Möbel), oder null */
  _frei(X, Z, y) { const [wx, wz] = this.b.w(X, Z), q = this.ctx.world.collideCircle(wx, wz, HALB, y + .02, 1.5, .2); if (!q.hit) return [X, Z]; if (hypot(q.x - wx, q.z - wz) > .3) return null; return this.b.l(q.x, q.z); }
  weiche(a, dt, vx = 0, vz = 0) {
    const ox = a.ox ?? 0, oz = a.oz ?? 0, da = ox || oz, X = a.x + ox, Z = a.z + oz, sx = X - this.px, sz = Z - this.pz, d = hypot(sx, sz), fern = d > WEIT || abs(a.y - this.py) > 1.4; if (fern && !da) { a.eng = false; return 0; }
    let tx = -ox, tz = -oz, v = 1.15, not = false; a.eng = false;
    if (!fern) {
      const ux = this.vx - vx, uz = this.vz - vz, uu = ux * ux + uz * uz, t = uu > .04 ? max(0, min(.75, (sx * ux + sz * uz) / uu)) : 0, qx = sx - ux * t, qz = sz - uz * t, m = hypot(qx, qz);
      if (m < ABST) { // gleich wird es eng: quer zum Weg der Figur beiseite, zur näheren freien Seite
        let nx, nz; const u = Math.sqrt(uu); if (m > .1) { nx = qx / m; nz = qz / m; } else if (u > .2) { nx = -uz / u; nz = ux / u; } else { nx = d > .02 ? sx / d : 1; nz = d > .02 ? sz / d : 0; } if (a.seite && a.bis > 0 && nx * a.seite[0] + nz * a.seite[1] < 0) { nx = -nx; nz = -nz; }
        const g = nx * qx + nz * qz, L = [[nx, nz, ABST - g], [-nx, -nz, ABST + g], [nx, nz, KNAPP - g], [-nx, -nz, KNAPP + g]]; if (u > .3 && !vx && !vz) L.push([ux / u, uz / u, .5]); let w = null; for (const [ax, az, l] of L) { if (l <= 0) continue; const p = this._frei(X + ax * l, Z + az * l, a.y); if (p && hypot(p[0] - X - ax * l, p[1] - Z - az * l) < .12) { w = p; if (l < 1.1) { a.seite = [ax, az]; a.bis = .5; } break; } }
        if (w) { tx = w[0] - X; tz = w[1] - Z; v = d < .85 ? 2.2 + u * .55 : 1.9 + u * .2; not = true; } else { a.eng = true; return 0; }
      } else if (da) { const hx = a.x - this.px, hz = a.z - this.pz, t2 = uu > .04 ? max(0, min(1.1, (hx * ux + hz * uz) / uu)) : 0; if (min(hypot(hx - ux * t2, hz - uz * t2), hypot(hx, hz)) < ABST + .08) return 0; } // der eigene Platz ist noch besetzt
    } if ((a.bis = (a.bis ?? 0) - dt) < 0) a.seite = null; const l = hypot(tx, tz); if (l < .004) { if (!not) a.ox = a.oz = 0; return 0; }
    const s = min(l, v * dt), p = this._frei(X + tx / l * s, Z + tz / l * s, a.y); if (!p) { if (!not) { a.ox -= ox * min(1, dt * 3); a.oz -= oz * min(1, dt * 3); } return 0; } a.ox = p[0] - a.x; a.oz = p[1] - a.z; return dt > 0 ? s / dt : 0;
  }
  verdeckt(a, hoch, war) {
    const [kx, ky, kz] = this.k, x = a.x + (a.ox ?? 0), z = a.z + (a.oz ?? 0), dx = x - kx, dz = z - kz, m = war ? .12 : 0, l = this.l; if (abs(dx) + abs(dz) > l + 2 || ky < a.y - .4 || a.y > this.py + 1.6) return false; const dc = hypot(dx, dz), oben = a.y + hoch;
    if (hypot(x - this.px, z - this.pz) < .44 && !a.sitzt) return true; if (dc < .42 + m && ky < oben + .25) return true; if (l < .5) return false; const t = (dx * this.lx + dz * this.lz) / (l * l); if (t > 1 - .22 / l) return false; if (dc < this.nah + m && ky < oben + 1.3) return true; if (t < 0) return false;
    return abs(dx * this.lz - dz * this.lx) / l < .24 + .3 * t + m && ky + (this.py + .1 - ky) * t < oben + .15;
  }
}
