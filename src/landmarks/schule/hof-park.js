// Außenanlagen der Hundertwasserschule: alles, was auf dem Hof und im Park am Trajuhnschen Bach steht und wächst. Lagen in hof-park-plan.js, Höhen immer von world.height, damit es auf jedem Boden steht.
//   const H = yield* hofpark(b); … const g = yield* b.fertigS(…); yield* H.fertig(g); update: H.update(dt)
// Große Teile (Brunnen, krumme Treppe, Hecken) liegen in den Netzen des Hauses, Hofmöbel in zwei eigenen Netzen mit dem Stoff der Stadtmöbel, die in der Ferne einsinken. Bäume pflanzt vegetation.
import * as THREE from 'three';
import { merge, lod } from '../../world/furniture-kit.js';
import { TREPPE, UNTERSTAENDE, AUTOS } from './hof-park-plan.js';
import { dinge, um } from './hof-park-dinge.js';
import { strasse } from './hof-park-strasse.js';
import { brunnen } from './hof-park-brunnen.js';
import { gruen, pflanzen } from './hof-park-gruen.js';
import { hofbilder } from './hof-park-bilder.js';

const PI = Math.PI;
/** Krumme Treppe im Garten: steigt in vier Knicken aus dem Gras auf ein rundes Podest. Keine Stufe gleicht der anderen */
function treppe(b) {
  const { x, z } = TREPPE, y = b.h(x, z), Z = ['#a8614c', '#8f5140', '#b8735a', '#97604a', '#7f4a3a'], P = [[-3.4, 1.9, 0], [-2.5, .7, .62], [-1.1, -.1, 1.24], [.5, .3, 1.86], [1.5, 1.6, 2.3]].map(([a, c, h]) => [x + a, z + c, y + h]);
  P[0][2] = Math.min(P[0][2], b.h(P[0][0], P[0][1])); for (let i = 1; i < P.length; i++) { const [a, c, h] = P[i - 1], [d, e, f] = P[i], L = Math.hypot(d - a, e - c), q = .25 / L; b.treppe('platten', a - (d - a) * q * (i > 1), c - (e - c) * q * (i > 1), h - (f - h) * q * (i > 1), d, e, f, 1.45 + (i % 2) * .2, Z[i], { massiv: true, unter: h - y + .7, stufe: .155 }); }
  const [px, pz, py] = [x + 1.9, z + 2.3, y + 2.3]; b.dreh('scherben', px, pz, Array.from({ length: 9 }, (_, j) => [1.44 - j * .028 + .03 * Math.sin(j * 1.9), j ? y - .2 + (py - .16 - y + .2) * j / 8 : y - .7]), 26, (j, i) => ['#a04a33', '#9a4730', '#a9482f', '#93503a', '#8b3b29', '#a04a33', '#b4553a', '#a65038'][(i * 5 + j * 3 + (i * j) % 3) % 8]); b.dreh('stein', px, pz, [[1.22, py - .16], [1.34, py - .1], [1.34, py + .01], [0, py + .012]], 22, (j, i) => j < 2 ? ['#d8d2c4', '#c4bcab', '#b9ad98', '#cfc8b8'][(i * 5) % 4] : '#cfc9ba'); b.kreis(px, pz, 1.34, y - 1, py + .01, { walkable: true });
  // gewelltes Geländer außen herum
  const G = []; for (let i = 0; i <= 15; i++) { const a = -.35 + i / 15 * 4.2; G.push([px + Math.cos(a) * 1.22, py + .95 + .09 * Math.sin(i * 1.3), pz + Math.sin(a) * 1.22]); } b.rohr('metall', G, .03, '#2d2b2a', 6); G.forEach(([a, h, c], i) => { if (i % 3 === 0) b.stab('metall', [a, py, c], [a, h, c], .02, '#2d2b2a', 5); if (i) b.mauer(G[i - 1][0], G[i - 1][2], a, c, .1, py - .2, py + 1.05, { kind: 'gelaender' }); });
}
/** Autos auf den Stellplätzen im Osten: gehören zu den festen Plätzen der Parkerei, lassen sich also fahren und machen Spielen Platz */
function autos(b) { const l = b.ctx.vehicles?.parking?.fest?.({ i: -1 }); if (!l || l.some((s) => s.key === 'schulhof0')) return !!l; AUTOS.forEach(([x, z, r, type, color], i) => { const [X, Z] = b.w(x, z); l.push({ x: X, z: Z, heading: b.a(r), type, color, key: 'schulhof' + i, r: 0, seed: i * 31 + 5, fest: true }); }); return true; }

export function* hofpark(b) {
  const { ctx } = b, teile = [[], []], stueck = (tpl, x, y, z, r, weit, o) => { const q = { x, y, z, rot: r, code: lod(0, weit), ...o }, t = teile[(q.cz ?? z) > 21 ? 0 : 1]; for (const k of ['fest', 'cut']) if (tpl[k]) t.push({ ...q, k, tpl: tpl[k] }); };
  /** Vorlage auf den Boden stellen, gibt die Bodenhöhe zurück */
  const setz = (tpl, x, z, r, weit, o = {}) => { const y = b.h(x, z); stueck(tpl, x, y - (o.tief ?? .02), z, r, weit, { s: o.s, tint: o.tint, cy: y - .06, cx: x, cz: z }); return y; };
  setz.frei = (kit, x, z, weit) => stueck(kit.done(), 0, 0, 0, 0, weit, { cx: x, cy: b.h(x, z) - .06, cz: z });
  const wasser = brunnen(b, setz); yield; yield* strasse(b, setz); yield; yield* dinge(b, setz); yield; const jahr = yield* gruen(b); yield; treppe(b); yield;
  b.def('hofbild', new THREE.MeshStandardMaterial({ map: hofbilder(), roughness: .7, name: 'hofbilder' }), { uv: true, far: false, noShadow: true, maxDist: 160 }); yield;
  for (const [x, z, r, B] of UNTERSTAENDE) { const y = b.h(x, z) + .22; [-1, 1].forEach((s, i) => { for (const q of [-1, 1]) { const u = s * 1.7 + q * .03, e = q > 0 ? [.74, -.74] : [-.74, .74], P = (v, h) => { const [a, c] = um(x, z, r, u, v); return [a, y + h, c]; }, f = B[q > 0 ? i : 1 - i]; b.quad('hofbild', P(e[0], 0), P(e[1], 0), P(e[1], 2.2), P(e[0], 2.2), '#ffffff', [f / 4 + .002, .01, (f + 1) / 4 - .002, .99]); } }); }
  let gepflanzt = false, geparkt = false, uhr = 0; const bereit = () => !!(ctx.vegetation?.ground?.masks && ctx.vegetation.free && ctx.vegetation.models), los = () => { if (gepflanzt || !bereit()) return; gepflanzt = true; for (const _ of pflanzen(b)); };
  return {
    *fertig(g) {
      for (let i = 0; !ctx.furniture?.mat && i < 400; i++) yield new Promise((f) => setTimeout(f, 50)); const mat = ctx.furniture?.mat; // der Stoff gehört den Stadtmöbeln, beim Start kommen sie kurz nach den Wahrzeichen
      if (mat) for (const [i, l] of teile.entries()) for (const k of ['fest', 'cut']) { const geo = yield* merge(l.filter((q) => q.k === k), { x: 0, y: 0, z: 0 }); if (!geo) continue; const m = new THREE.Mesh(geo, mat[k]); m.name = `hof:${i ? 'nord' : 'sued'}:${k}`; m.castShadow = k === 'fest'; m.receiveShadow = true; if (k === 'fest') m.customDepthMaterial = mat.tiefe; else m.renderOrder = 2; Object.assign(m.userData, { far: false, maxDist: k === 'cut' ? 110 : 330 }); g.add(m); yield; }
      teile.length = 0; if (!gepflanzt && bereit()) { gepflanzt = true; yield* pflanzen(b); } else ctx.bus.once('ready', los);
    },
    update(dt) { wasser(dt); jahr(); if (geparkt && gepflanzt || (uhr -= dt) > 0) return; uhr = 1; geparkt ||= autos(b); los(); },
  };
}
