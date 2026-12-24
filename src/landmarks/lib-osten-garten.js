// Luthergarten (Mitte −243/170): Lutherrose aus rotem Kies mit fünf Rasenblättern und fünf Linden, Ringweg, Hecken, Bänke, Namenstafeln an 293 Bäumen,
// darüber das Himmelskreuz: drei gestapelte Kreuze aus poliertem Edelstahl, nach oben größer, rund 15,6 × 11 m, Oberkante 4,6 m über dem Kies.
import { Bau, TAU, lerp, zufall } from './lib-osten.js';
import { lichtflecken, pflanze, raeume } from './lib-osten-stoff.js';
import { stoffeOst, nachtOst, infotafel, stoffeOstS } from './lib-osten-ost.js';
import { BLAETTER, HECKEN, BAEUME, FEHLT } from './lib-osten-daten.js';

const X = -243.3, Z = 170.5, Q = [-242.87, 169.42];
const spots = {
  kreuz: { x: -243.2, z: 176.4, heading: -.13, y: 4.5 }, ring: { x: -228.6, z: 178.2, heading: 1.05, y: 4.5 }, west: { x: -258.4, z: 166, heading: -1.75, y: 4.6 }, luft: { x: -222, z: 200, heading: .62, y: 26 },
};
/** Punktliste [x,z,...] -> [[x,z],...] */
const paare = (p) => { const o = []; for (let i = 0; i < p.length - 1; i += 2) o.push([p[i], p[i + 1]]); return o; };

export default {
  id: 'luthergarten', x: X, z: Z, radius: 60, spots,
  *build(ctx) {
    ctx.innen?.daecher([[-242.38, 171.47, 5, 9, .305, 3.5, 7.7]]); // Laubengang
    for (const s of [spots.kreuz, spots.ring, spots.west]) s.y = +ctx.world.height(s.x, s.z).toFixed(2);
    const M = yield* stoffeOstS(), f = M.feld2, { world } = ctx, H = (x, z) => world.height(x, z), b = new Bau(X, Z), K = [], r = zufall(500), kreis = (x, z, q, n = 44) => Array.from({ length: n }, (_, k) => [x + Math.cos(k / n * TAU) * q, z + Math.sin(k / n * TAU) * q]); yield;
    // --- Boden: Ringweg hell, Blätter Rasen, Mitte rotbraun ---
    b.use('kies', '#cbbb9d').decke(kreis(-243.2, 170.3, 18.6), H, .07); yield; b.use('wiese', '#8aa35a').decke(paare(BLAETTER).slice(0, -1), H, .1); yield; b.use('kies', '#a8664a').decke(kreis(-243.1, 170.9, 8.3), H, .13); const y0 = H(...Q) + .13;
    b.use('lack', '#6b5a4c'); { const p = kreis(-243.1, 170.9, 8.36, 40); for (let k = 0; k < 40; k++) { const a = p[k], c = p[(k + 1) % 40]; b.stab([a[0], H(...a) + .13, a[1]], [c[0], H(...c) + .13, c[1]], .025, .025, 4, false); } } yield;
    // --- Himmelskreuz ---
    const laengs = [[-242.15, 163.95], [-244.2, 179.4]], quer = [[-237.45, 170.15], [-248.35, 168.6]], ex = (() => { const a = [laengs[1][0] - laengs[0][0], laengs[1][1] - laengs[0][1]], l = Math.hypot(...a); return [a[0] / l, a[1] / l]; })();
    const platte = (s, y, hoch) => { const B = 1.17 * (.55 + .45 * s), ende = [laengs[0], quer[0], laengs[1], quer[1]].map((p) => [Q[0] + (p[0] - Q[0]) * s, Q[1] + (p[1] - Q[1]) * s]), P = (u, v, h) => [Q[0] + u, y + h, Q[1] + v];
      const ecken = [0, 1, 2, 3].map((k) => { const a = [ende[k][0] - Q[0], ende[k][1] - Q[1]], c = [ende[(k + 1) % 4][0] - Q[0], ende[(k + 1) % 4][1] - Q[1]], la = Math.hypot(...a), lc = Math.hypot(...c); return [(a[0] / la + c[0] / lc) * B, (a[1] / la + c[1] / lc) * B]; });
      const beide = (p, q, t, u) => { b.use('spiegel').quad(p, q, t, u); b.quad(...[u, t, q, p].map((v) => [v[0], v[1] - .07, v[2]])); }, kant = (p, q) => { if (s === .86) b.use('lampe'); else b.use('lack', '#e4e8e8'); /* Kanten des mittleren Kreuzes leuchten nachts */ const a = [p[0], p[1] - .07, p[2]], c = [q[0], q[1] - .07, q[2]]; b.quad(a, c, q, p).quad(c, a, p, q); };
      for (let k = 0; k < 4; k++) { const e = ende[k], d = [e[0] - Q[0], e[1] - Q[1]], l = Math.hypot(...d), n = [-d[1] / l * B, d[0] / l * B], c0 = ecken[(k + 3) % 4], c1 = ecken[k], m = P(0, 0, 0), Am = P(d[0], d[1], hoch * .55), Al = P(d[0] - n[0], d[1] - n[1], hoch * 1.55), Ar = P(d[0] + n[0], d[1] + n[1], hoch * 1.55), L0 = P(c0[0], c0[1], hoch), R0 = P(c1[0], c1[1], hoch), oben = (p, q, t, u) => { const nY = (q[2] - p[2]) * (t[0] - p[0]) - (q[0] - p[0]) * (t[2] - p[2]); nY > 0 ? beide(p, q, t, u) : beide(p, u, t, q); };
        oben(m, L0, Al, Am); oben(m, Am, Ar, R0); kant(Al, Am); kant(Am, Ar); kant(L0, Al); kant(R0, Ar); } };
    platte(1, y0 + 4.18, .24); platte(.86, y0 + 3.72, .2); platte(.72, y0 + 3.3, .16); yield;
    // zehn schlanke Stützen, leicht schräg
    const st = []; for (const [e, t] of [[laengs[0], .72], [laengs[1], .46], [laengs[1], .82], [quer[0], .62], [quer[1], .62]]) for (const s of [-1, 1]) { const dx = (e[0] - Q[0]) * t, dz = (e[1] - Q[1]) * t, l = Math.hypot(dx, dz), nx = -dz / l * s, nz = dx / l * s; st.push([Q[0] + dx + nx * .42, Q[1] + dz + nz * .42, Q[0] + dx + nx * .8, Q[1] + dz + nz * .8]); }
    for (const [x, z, u, v] of st) { b.use('lack', '#c3cacb').stab([x, y0 - .5, z], [u, y0 + 4.2, v], .055, .045, 9, false).dreh(x, z, [[.17, y0 - .02], [.17, y0 + .03], [.06, y0 + .04]], 10); K.push({ type: 'circle', x, z, r: .16, y0: y0 - 1, y1: y0 + 4.2, kind: 'post' }); b.use('lampe').kiste(x + ex[0] * .34, y0, z + ex[1] * .34, .16, .035, .16); } yield;
    b.use('lampe'); for (const e of [...laengs, ...quer]) { const a = [Q[0] + (e[0] - Q[0]) * .1, Q[1] + (e[1] - Q[1]) * .1], c = [Q[0] + (e[0] - Q[0]) * .66, Q[1] + (e[1] - Q[1]) * .66]; b.stab([a[0], y0 + 3.21, a[1]], [c[0], y0 + 3.27, c[1]], .018, .018, 4, false); }
    // --- Hecken ---
    const hecke = (p, h = .95, w = .36) => { b.use('gruen', '#4a6a34'); for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], [bx, bz] = p[i], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / .8)); for (let k = 0; k < n; k++) { const x0 = lerp(ax, bx, k / n), z0 = lerp(az, bz, k / n), x1 = lerp(ax, bx, (k + 1) / n), z1 = lerp(az, bz, (k + 1) / n), y = H((x0 + x1) / 2, (z0 + z1) / 2); b.use('gruen', ['#4a6a34', '#53753a', '#446130'][k % 3]).kiste((x0 + x1) / 2, y - .15, (z0 + z1) / 2, l / n + .06, h + .15 + r() * .06, w * 2 + r() * .05, Math.atan2(-(z1 - z0), x1 - x0), 'y'); } const nx = -(bz - az) / l * w, nz = (bx - ax) / l * w; K.push({ type: 'poly', pts: [ax + nx, az + nz, bx + nx, bz + nz, bx - nx, bz - nz, ax - nx, az - nz], y0: 2, y1: H(ax, az) + h, kind: 'hecke' }); } }; for (const h of HECKEN) { hecke(paare(h)); yield; }
    // --- vier lange Bänke aus hellem Stein, Infotafel, Papierkörbe ---
    for (const w of [-2.15, -.62, .72, 2.35]) for (const u of [-.085, .085]) { const x = X + Math.cos(w + u) * 18.0, z = Z + Math.sin(w + u) * 18.0, y = H(x, z), ry = -(w + u) - Math.PI / 2; b.use('beton', '#ddd9cf').kiste(x, y - .3, z, 2.7, .72, .52, ry, 'y'); b.use('balken', '#a4835c').kiste(x, y + .42, z, 2.5, .045, .46, ry); K.push({ type: 'circle', x, z, r: .7, y0: y - 1, y1: y + .5, kind: 'bank' }); }
    infotafel(b, f.iGarten, -227.2, H(-227.2, 181.6), 181.6, 2.3, 1.3);
    // --- Namenstafeln: schräge Platte auf kurzem Pfosten vor jedem Baum ---
    yield; for (let i = 0; i < BAEUME.length; i += 3) { const x = BAEUME[i], z = BAEUME[i + 1], w = Math.atan2(X - x, Z - z) + (r() - .5) * .8, px = x + Math.sin(w) * .85, pz = z + Math.cos(w) * .85, y = H(px, pz); b.in(px, y, pz, w, () => { b.use('lack', '#7d776b').box(-.02, -.15, -.02, .02, .36, .02, 'yY'); b.quad([-.17, .33, .05], [.17, .33, .05], [.17, .45, -.1], [-.17, .45, -.1]).quad([.17, .3, .05], [-.17, .3, .05], [-.17, .42, -.1], [.17, .42, -.1]); const [u0, v0, u1, v1] = f['baum' + i / 3 % 8]; b.use('schild2').quad([-.16, .338, .052], [.16, .338, .052], [.16, .452, -.094], [-.16, .452, -.094], null, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]); }); yield; } yield;
    // --- Bäume: Ring frei räumen, fünf Linden, dazu die Bäume, die im Datensatz fehlen ---
    raeume(ctx, -243.2, 170.4, 18.4);
    const wald = []; for (let i = 0; i < BAEUME.length; i += 3) if (Math.hypot(BAEUME[i] - X, BAEUME[i + 1] - Z) < 18) wald.push({ x: BAEUME[i], z: BAEUME[i + 1], h: 6.6 + r() * .8, kind: 0, name: 'linde' }); for (let i = 0; i < FEHLT.length; i += 2) wald.push({ x: FEHLT[i], z: FEHLT[i + 1], h: 4.2 + r() * 2.6, kind: r() < .5 ? 0 : 1 });
    pflanze(ctx, wald, () => { for (const t of wald) { const y = H(t.x, t.z); b.use('balken', '#6e5a45').stab([t.x, y - .2, t.z], [t.x, y + t.h * .5, t.z], .06, .04, 5, false); b.use('gruen', '#6d8f3f').dreh(t.x, t.z, [[.1, y + t.h * .3], [t.h * .2, y + t.h * .5], [t.h * .15, y + t.h * .8], [0, y + t.h]], 7); } }); yield;
    const g = yield* b.fertigS(M, { lack: { maxDist: 1500 }, schild2: { maxDist: 90, far: false }, kies: { maxDist: 900, far: false }, wiese: { maxDist: 900, far: false }, gruen: { maxDist: 500 }, balken: { maxDist: 220, far: false }, beton: { maxDist: 260, far: false }, lampe: { far: false, noShadow: true, maxDist: 400 }, spiegel: { maxDist: 2500 } }); g.add(lichtflecken([[-7, -8, 7, 9, (x, z) => H(x + X, z + Z) + .17, 5]])); yield;
    return { object3d: g, colliders: K, maxDist: 2500, spots, update(dt, c) { nachtOst(c.sky.night); } };
  },
};
