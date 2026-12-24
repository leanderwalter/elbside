// Bunkerberg (Gipfel 767/293): Stege aus Gitterrost mit außen verspiegelten Brüstungen und LED-Streifen, Kreuzdach auf Stützen, Sitzstufen, Cranach-Schlange.
// Lage nach OpenStreetMap und Oberflächenmodell. Drei Stege laufen im Westen übereinander aufeinander zu und berühren sich nie. Form der Schlange frei erfunden (nach Cranachs Zeichen).
import { Bau, TAU, lerp } from './lib-osten.js';
import { lichtflecken, sitzbank, eimer, raeume } from './lib-osten-stoff.js';
import { stoffeOst, nachtOst, steg, infotafel, streifen, stoffeOstS } from './lib-osten-ost.js';

const Y = 14.56, YS = 11.55, YU = 9.12, X = 762, Z = 296;
/**
 * Blendet die allgemeinen Fußbrücken aus roads.json aus, die hier falsche Höhen haben (Baumkronen im Höhenmodell) und doppelt zu den Stegen unten stünden.
 * Wirkt auf die fertigen Straßenmeshes (Dreiecke auf Fläche null); tut nichts, sobald die Kanten in roads.json kein br mehr tragen.
 */
export function brueckenWeg(ctx, merk) {
  const { world, roads } = ctx, l = roads?.gruppe?.children; if (!l) return 0; const kanten = merk.kanten ??= (world.roads?.edges ?? []).filter((e) => e.br && e.c === 9 && e.p.every((v, i) => (i % 2 ? v > 262 && v < 339 : v > 712 && v < 790))); if (!kanten.length) return 0; let weg = 0;
  const nah = (x, z) => { for (const e of kanten) for (let k = 2; k < e.p.length; k += 2) { const ax = e.p[k - 2], az = e.p[k - 1], dx = e.p[k] - ax, dz = e.p[k + 1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); if ((x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2 < 6.8) return true; } return false; };
  for (const m of l) { if (!m.isMesh || m.isInstancedMesh || merk.da.has(m) || !['strassenbau', 'gehweg', 'strasse', 'strassen-fern'].includes(m.name)) continue; merk.da.add(m); const g = m.geometry, p = g.attributes.position, ix = g.index; if (!ix) continue; if (!g.boundingSphere) g.computeBoundingSphere(); const s = g.boundingSphere, o = m.position; if (Math.hypot(s.center.x + o.x - 751, s.center.z + o.z - 300) > s.radius + 55) continue;
    const a = ix.array, bau = m.name === 'strassenbau'; let n = 0, ho = 0; const gut = (i) => { const x = p.getX(i) + o.x, z = p.getZ(i) + o.z; if (!(x > 708 && x < 794 && z > 258 && z < 343 && nah(x, z))) return false; ho += p.getY(i) + o.y - world.height(x, z); return true; }; for (let i = 0; i < a.length; i += 3) { ho = 0; if (gut(a[i]) && gut(a[i + 1]) && gut(a[i + 2]) && (bau || ho > 1)) { a[i + 1] = a[i + 2] = a[i]; n++; } } if (n) { ix.needsUpdate = true; weg += n; } }
  return weg;
}
const spots = {
  gipfel: { x: 767, z: 294.4, heading: 1.39, y: Y }, ost: { x: 786.9, z: 283.8, heading: -2.4, y: Y }, west: { x: 729, z: 318.8, heading: 1.11, y: Y }, elbe: { x: 744.6, z: 309.4, heading: 2.72, y: Y },
  sued: { x: 734.05, z: 305.8, heading: 1.2, y: YS }, kreuzdach: { x: 738.1, z: 266.2, heading: .55, y: YS }, unten: { x: 728, z: 313.4, heading: .9, y: YU }, sitzstufen: { x: 757, z: 308.6, heading: Math.PI, y: 12.4 },
};

export default {
  id: 'bunkerberg', x: 757, z: 298, radius: 46, spots,
  *build(ctx) {
    ctx.innen?.daecher([[737.82, 268.1, 6.9, 9.2, .471, 10.4, 13.85]]); // Unterstand
    for (const n of ['sitzstufen', 'gipfel']) spots[n].y = +ctx.world.height(spots[n].x, spots[n].z).toFixed(2);
    const M = yield* stoffeOstS(), f = M.feld2, { world } = ctx, H = (x, z) => world.height(x, z), K = [];
    const w = new Bau(X, Z); const S = (p, y, o) => steg(w, K, H, p, y, o);
    // Körper der allgemeinen Fußbrücken aus roads.json hier entfernen: ihre Höhen stimmen nicht (Baumkronen im Höhenmodell), die Stege unten ersetzen sie
    const frei = () => { for (const c of world.near?.(751, 300, 42) ?? []) if (['bridge', 'railing', 'pier'].includes(c.kind) && c.bb[0] > 711 && c.bb[2] < 791 && c.bb[1] > 261 && c.bb[3] < 340) world.removeCollider(c); }; frei(); ctx.roads?.ready?.then?.(frei);
    // --- Hauptsteg über den Gipfel ---
    S([[788, 283.1], [778, 289.1]], Y, { enden: [1, 0], stuetzen: [.22, .7] }); yield; S([[778, 289.1], [767, 295.8], [759.5, 300.4], [754.1, 303.6]], Y, { gel: [0, 0] }); S([[754.1, 303.6], [743.8, 309.9], [731.8, 317.1], [727.9, 319.5]], Y, { enden: [0, 1], stuetzen: [.3, .62, .92] });
    S([[757.5, 289.6], [765.9, 295.1]], Y - .02, { gel: [0, 0] }); S([[768.1, 296.5], [775.4, 301.4]], Y - .02, { gel: [0, 0] });
    // --- Südsteg, kurzer Steg, unterer Steg mit Gegenstück ---
    S([[735.8, 287], [735.5, 291.1], [733.9, 307]], YS, { enden: [0, 1], stuetzen: [.35, .72, .95] }); S([[723.4, 274.5], [714.1, 279.4]], 10.68, { enden: [0, 1], stuetzen: [.5, .88] });
    S([[745.6, 330.2], [731.8, 317.1], [727, 312.4]], [9.12, YU, YU], { enden: [0, 1], stuetzen: [.25, .55, .9] }); yield; S([[747.2, 331.7], [752.8, 337.1]], 9.0, { enden: [0, 1], stuetzen: [.6] });
    // Rampen vom Gelände auf die Stege
    const rampe = (ax, az, bx, bz, yb, br = 2.1) => { const l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l * br / 2, nz = (bx - ax) / l * br / 2, ya = H(ax, az) + .03; w.use('beton', '#b5b1a7').quad([ax + nx, ya, az + nz], [bx + nx, yb, bz + nz], [bx - nx, yb, bz - nz], [ax - nx, ya, az - nz]).quad([ax - nx, ya, az - nz], [bx - nx, yb, bz - nz], [bx + nx, yb, bz + nz], [ax + nx, ya, az + nz]); K.push({ type: 'poly', pts: [ax + nx, az + nz, bx + nx, bz + nz, bx - nx, bz - nz, ax - nx, az - nz], y0: Math.min(ya, yb) - .6, y1: Math.max(ya, yb), top: (x, z) => lerp(ya, yb, Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l / l))), walkable: true, kind: 'rampe' }); };
    rampe(735.95, 283.9, 735.8, 287, YS); rampe(725.4, 273.4, 723.4, 274.5, 10.68); rampe(747.1, 329.6, 745.6, 330.2, 9.12, 1.6);
    // --- Kreuzdach: Plattform, Dach mit gespiegelter Unterseite, Stützen ---
    const arme = [[734.6, 266.5, 741.4, 270.1], [738.4, 263.7, 737.7, 272.5]], arm = ([ax, az, bx, bz], y0, y1, br, oben, unten, rand) => { const l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l * br, nz = (bx - ax) / l * br, p = [[ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]]; w.use(rand, '#dfe3e2').prisma(p, y0, y1, { deckel: false }); w.use(oben, '#d6d9d6').flaeche(p, y1); w.use(unten).flaeche(p, y0, true); return p; };
    arme.forEach((a, i) => { const p = arm(a, YS - .2, YS - i * .004, 1.25, 'rost', 'lack', 'lack'); K.push({ type: 'poly', pts: p.flat(), y0: YS - .5, y1: YS, walkable: true, kind: 'steg', surface: 'metall' }); arm(a, 13.86 - i * .01, 14.08 + i * .008, 1.35, 'lack', 'spiegel', 'spiegel'); const [ax, az, bx, bz] = a, l = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l; for (const [t, s] of [[.4, 1], [.4, -1], [l - .4, 1], [l - .4, -1]]) { const x = ax + ux * t - uz * s * 1.1, z = az + uz * t + ux * s * 1.1; w.use('lack', '#c3c9ca').stab([x, H(x, z) - .5, z], [x, 13.88, z], .05, .05, 8, false); K.push({ type: 'circle', x, z, r: .12, y0: 9, y1: 13.8, kind: 'post' }); } w.use('lampe'); w.kiste((ax + bx) / 2 + ux * 1.6, 13.84, (az + bz) / 2 + uz * 1.6, .12, .02, 2.6, Math.atan2(ux, uz)).kiste((ax + bx) / 2 - ux * 1.6, 13.84, (az + bz) / 2 - uz * 1.6, .12, .02, 2.6, Math.atan2(ux, uz)); });
    for (const [a, c] of [[[737.3, 263.55], [739.6, 263.75]], [[733.9, 267.7], [735.1, 265.4]]]) { w.use('spiegel').quad([a[0], YS - .3, a[1]], [c[0], YS - .3, c[1]], [c[0], YS + 1.05, c[1]], [a[0], YS + 1.05, a[1]]).quad([c[0], YS - .3, c[1]], [a[0], YS - .3, a[1]], [a[0], YS + 1.05, a[1]], [c[0], YS + 1.05, c[1]]); K.push({ type: 'poly', pts: streifen(...a, ...c, .06), y0: YS - .5, y1: YS + 1.05, kind: 'wall' }); }
    for (const [a, c, y0] of [[[740.7, 269.8], [743.6, 271.2], YS], [[737.7, 272.2], [737.5, 274.6], YS]]) rampe(c[0], c[1], a[0], a[1], y0, 2.2);
    // --- Sitzstufen am Südhang: vier Reihen Blöcke ---
    const dx = -.61, dz = .79; for (let r = 0; r < 4; r++) for (let k = -1; k <= 1; k++) { const t = 12.2 + r * 1.75, x = 764.6 + dx * t - dz * k * 2.6, z = 298 + dz * t * .92 + dx * k * -2.6 * -1, y = H(x, z), ry = Math.atan2(dx, dz); w.use('beton', '#c9c5ba').kiste(x, y - .5, z, 2.3, .8, .5, ry, 'y'); w.use('balken', '#a37a4c').kiste(x, y + .3, z, 2.2, .05, .44, ry); const c = Math.cos(ry), s = Math.sin(ry), e = (u, v) => [x + u * c + v * s, z - u * s + v * c]; K.push({ type: 'poly', pts: [e(-1.15, -.25), e(1.15, -.25), e(1.15, .25), e(-1.15, .25)].flat(), y0: y - 1, y1: y + .35, walkable: true, kind: 'bank' }); } yield; // niedrig genug, um von unten Reihe für Reihe hochzusteigen
    // --- Cranach-Schlange: Rostband in Wellen, Fledermausflügel, Krone, Ring im Maul ---
    { const x = 774, z = 291.4, y = H(x, z), rost = '#7d4527'; w.in(x, y, z, 1.2, () => { w.use('stein', '#b9ab95').dreh(0, 0, [[1.05, -.3], [1.05, .22], [.9, .3], [0, .3]], 16, { hart: true }); const P = (t) => [lerp(-1.15, .95, t) + Math.sin(t * 9) * .1, .42 + t * t * 1.35 + Math.sin(t * TAU * 1.6 + .4) * .3 * (1 - t * .45), Math.cos(t * TAU * 1.6) * .13]; w.use('lack', rost); let v = P(0); for (let k = 1; k <= 26; k++) { const p = P(k / 26), r = .035 + .075 * Math.sin(Math.min(1, k / 20) * 1.7); w.stab(v, p, .035 + .075 * Math.sin(Math.min(1, (k - 1) / 20) * 1.7), r, 8, k === 1); v = p; }
      w.stab(v, [v[0] + .3, v[1] + .02, v[2]], .13, .05, 8); w.use('lack', '#c9952f'); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; w.stab([v[0] + Math.cos(a) * .09, v[1] + .1, v[2] + Math.sin(a) * .09], [v[0] + Math.cos(a) * .12, v[1] + .26, v[2] + Math.sin(a) * .12], .02, .004, 5); } for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, e = (k + 1) / 12 * TAU, c = [v[0] + .42, v[1] - .06, v[2]]; w.stab([c[0] + Math.cos(a) * .12, c[1] + Math.sin(a) * .12, c[2]], [c[0] + Math.cos(e) * .12, c[1] + Math.sin(e) * .12, c[2]], .016, .016, 5, false); }
      w.use('lack', '#8b4d2a'); for (const s of [-1, 1]) { const m = P(.52), S1 = [[0, 0, 0], [-.25, .95, .5], [-.62, .62, .62], [-.72, .28, .5], [-.42, .02, .22]].map(([a, h, t]) => [m[0] + a, m[1] + h, m[2] + t * s]); for (let k = 2; k < S1.length; k++) w.tri(S1[0], S1[k - 1], S1[k]).tri(S1[0], S1[k], S1[k - 1]); for (let k = 1; k < S1.length; k++) w.stab(S1[0], S1[k], .025, .01, 5, false); } }); K.push({ type: 'circle', x, z, r: 1.15, y0: y - 1, y1: y + 2.1, kind: 'statue' }); } yield;
    infotafel(w, f.iBunker, 771.4, H(771.4, 288.2), 288.2, 2.6); sitzbank(w, 762.4, H(762.4, 289), 289, .7, 3, '#8a6a48'); eimer(w, 760.4, H(760.4, 291), 291); K.push({ type: 'circle', x: 762.4, z: 289, r: .7, y0: 13, y1: 15, kind: 'bank' });
    const g = yield* w.fertigS(M, { balken: { maxDist: 220, far: false }, lampe: { maxDist: 500, flood: .5, noShadow: true, far: false }, schild2: { maxDist: 220, far: false }, stein: { maxDist: 250, far: false }, beton: { maxDist: 350 } });
    const T = lichtflecken([[735.4 - X, 264 - Z, 741 - X, 272 - Z, YS + .03, 2]]); T.userData.maxDist = 250; g.add(T);
    raeume(ctx, 738, 268, 5);
    const merk = { da: new WeakSet() }; let uhr = 0;
    return { object3d: g, colliders: K, maxDist: 2500, spots, update(dt, c, d) { nachtOst(c.sky.night); if (d < 900 && (uhr -= dt) < 0) { uhr = .6; brueckenWeg(c, merk); } } };
  },
};
