// Die Spielfigur: ein Mann mit echten Körpermaßen (rund 7,7 Köpfe). Körper, Kleidung und Gesicht sind Abstandsfelder (weich vereinigte Kapseln und Ellipsoide, held-feld.js), auf die Gitter projiziert werden.
// Schnittstelle wie people-build.js: makeBody(o) → Körpermaße mit demselben Skelett, personTeile(look, body, lod) in Häppchen, buildPerson(...), dazu stoffe(material, look) → Material.
// Teile: held-netz.js (Gitter, Gewichte), held-kopf.js, held-kleider.js. Die Normalen kommen aus dem Feld, nicht aus dem Netz.
// Eine Textur (1024 px, im Code gemalt, keine Farbe): R, G = Normale, B = Helligkeit der Eckpunktfarbe (0,5 = 1; ab 0,84 Nahtfarbe), A = Rauheit.
import * as THREE from 'three';
import { B, HC, makeBody as rigBody } from './people-rig.js';
import { Geo, C } from './people-geo.js';
import { ITEM, hat, headRings } from './people-build.js';
import { YE, SH, kx, ky, kz, ss, lies, T_JACKE, TX, textur } from './held-feld.js';
import { Netz, WR } from './held-netz.js';
import { kopfNetz } from './held-kopf.js';
import { oberteil, hosen, arme, schuhe, kette } from './held-kleider.js';

export function makeBody(o = {}) {
  const b = rigBody({ ...o, female: false, fat: 0, hs: .74, sh: SH }), S = (i, X, Y, F) => { b.bind[i * 3] = kx(X); b.bind[i * 3 + 1] = ky(Y); b.bind[i * 3 + 2] = kz(F); };
  S(B.iris, 0, 0, 82); S(B.lids, 0, 8, 80); S(B.brR, 28, 22, 92); S(B.brL, -28, 22, 92); for (const k of [B.mUp, B.mLo, B.mCo]) S(k, 0, -71, 100); S(B.dyn, 0, 30, -90); b.held = 'b'; return b;
}

/** Hüte und Beiwerk der übrigen Figuren (people-build.js), auf diesen Kopf und diese Jacke umgerechnet */
function fremdes(b, L, D) {
  if (!L.hat && !L.items?.length) return; const g = new Geo(b.lod), S = Array.from({ length: 15 }, (_, i) => { const h = .88 + i * .042, q = (k) => lies(T_JACKE, h, k) + .006; return { h, x: q(0) + .012 * ss(1.2, 1.35, h), f: q(1), b: q(2) }; }), wr = (x, y) => WR(y), c = (h, s, m = 0) => C(h, m), o = { b: g, L, D: { ...D, hs: 1, fat: 0 }, hs: 1, H: headRings(1), y_: (h) => HC + h, T: S, S, col: c, hair: C(L.hair.c, .1), skin: C(L.skin, .12), top: C(L.top.c), F: (q, off, f, x) => g.strip(S, q, off, f, { w: wr, ...x }), dot() {} };
  hat(o); for (let i = 0; i < g.p.length; i += 3) { g.p[i] *= .7; g.p[i + 1] = YE + (g.p[i + 1] - HC + .004) * .8; g.p[i + 2] = .008 + g.p[i + 2] * .8; } for (const i of L.items ?? []) ITEM[i.k]?.(o, i);
  const k = b.p.length / 3; for (let i = 0; i < g.p.length / 3; i++) { for (let e = 0; e < 3; e++) { b.p.push(g.p[i * 3 + e]); b.n.push(g.n[i * 3 + e]); } for (let e = 0; e < 4; e++) { const v = g.c[i * 4 + e]; b.c.push(e < 3 ? v * v : .24 + .68 * v); b.j.push(g.si[i * 4 + e]); b.g.push(g.sw[i * 4 + e]); } b.u.push((TX - 6) / TX, (TX - 6) / TX); b.m.push(0, 0, 0); } for (const i of g.i) b.i.push(k + i);
}

/** Material: dasselbe wie bei allen Figuren (material aus people.js), dazu die eine Textur, Metall und weicher Hautschatten */
let M = null, T = null;
export { stoff as stoffe };
/** es gibt eine dritte, ganz grobe Fassung für die Ferne */
export const WEIT = true;
export function stoff(material) {
  if (M) return M;
  M = material(function heldB(s) {
    s.uniforms.hNaht = { value: new THREE.Color('#b98d5a') }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 stoff; varying vec3 vStoff;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vStoff = stoff.xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vStoff; uniform vec3 hNaht;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor *= 1. - .3 * vStoff.z; material.specularF90 *= 1. - .7 * vStoff.z;')
      .replace('#include <color_fragment>', 'vec4 hT = texture2D( normalMap, vNormalMapUv ); float hD = hT.b * 2.; diffuseColor.rgb = mix( vColor.rgb * hD * hD, hNaht, smoothstep( .83, .95, hT.b ) ); if ( ! gl_FrontFacing ) diffuseColor.rgb *= vec3( .5, .36, .3 );')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp( hT.a * 2. * vColor.a, .04, 1. );').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vStoff.y;')
      .replace('#include <normal_fragment_maps>', 'vec3 hN = vec3( hT.xy * 2. - 1., 0. ); hN.z = sqrt( max( .05, 1. - dot( hN.xy, hN.xy ) ) ); normal = normalize( tbn * hN ); { vec3 hV = normalize( vViewPosition ); float hd = dot( normal, hV ); if ( hd < 0. ) normal -= 2. * hd * hV; } /* bei hoch erhobenem Arm kippen die Normalen in der Achsel */')
      .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', 'vec3 irradiance = mix( vec3( dotNL ), saturate( ( dot( geometryNormal, directLight.direction ) + vec3( .05, - .005, - .02 ) ) / vec3( 1.05, .995, .98 ) ), vStoff.x ) * directLight.color;'));
  });
  if (!T) { T = new THREE.DataTexture(new Uint8Array([128, 128, 128, 128]), 1, 1); T.needsUpdate = true; } M.normalMap = T; M.side = THREE.DoubleSide; M.shadowSide = THREE.BackSide; return M; // beidseitig: man sieht in die offene Jacke und unter die Arme
}
/** Textur einmal malen, im Worker; bis dahin gelten die Eckpunktfarben. Ohne Worker nebenher in kleinen Schritten */
let malt = false;
function malen(bilder) {
  if (malt || typeof document === 'undefined') return; malt = true;
  const an = (d) => { const n = new THREE.DataTexture(d, TX, TX); n.generateMipmaps = true; n.minFilter = THREE.LinearMipmapLinearFilter; n.magFilter = THREE.LinearFilter; n.anisotropy = 4; n.needsUpdate = true; if (M) { M.normalMap = n; T.dispose(); } T = n; };
  const selbst = () => { const it = textur(bilder), los = () => { const t = performance.now(); let r; do r = it.next(); while (!r.done && performance.now() - t < 6); if (r.done) an(r.value); else setTimeout(los, 0); }; los(); };
  try { const w = new Worker(new URL('./held-feld.js', import.meta.url), { type: 'module', name: 'held' }); w.onmessage = ({ data }) => { w.terminate(); an(data); }; w.onerror = (e) => { console.warn('[held] Worker', e.message); w.terminate(); selbst(); }; w.postMessage(bilder); } catch { selbst(); }
}

/** Bauen in Häppchen; lod 0 nah, 1 mittel, 2 fern */
export function* personTeile(L, D, lod = 0, nur) {
  const b = new Netz(lod), ja = (k) => !nur || nur.includes(k); if (ja('k')) yield* kopfNetz(b, L); yield; if (ja('o')) yield* oberteil(b, L); yield; if (ja('h')) yield* hosen(b, L); yield; if (ja('a')) yield* arme(b, L); yield; if (ja('s')) yield* schuhe(b, L); yield; if (ja('o')) kette(b); fremdes(b, L, D); yield; const g = b.bauen(); if (!lod) { malen(b.bilder); if (typeof document === 'undefined') Object.assign(g.userData, { bilder: b.bilder, zahl: b.zahl }); } return g;
}
export function buildPerson(L, D, lod = 0, nur) { const it = personTeile(L, D, lod, nur); let r; while (!(r = it.next()).done); return r.value; }
