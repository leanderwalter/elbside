// Die Spielfigur: ein Mann mit echten Körpermaßen (rund 7,7 Köpfe). Körper, Kleidung und Gesicht sind Abstandsfelder (weich vereinigte Kapseln und Ellipsoide, held-feld.js), auf die Gitter projiziert werden.
// Schnittstelle wie people-build.js: makeBody(o) → Körpermaße mit demselben Skelett, personTeile(look, body, lod) in Häppchen, buildPerson(...), dazu stoffe(material, look) → Material.
// Teile: held-netz.js (Gitter, Gewichte), held-kopf.js, held-kleider.js. Die Normalen kommen aus dem Feld, nicht aus dem Netz.
// Eine Textur (1024 px, im Code gemalt, keine Farbe): R, G = Normale, B = Helligkeit der Eckpunktfarbe (0,5 = 1; ab 0,84 Nahtfarbe), A = Rauheit.
import * as THREE from 'three';
import { B, HC, makeBody as rigBody } from './people-rig.js';
import { Geo, C } from './people-geo.js';
import { ITEM, hat, headRings, foot, gewand } from './people-build.js';
import { YE, SH, kx, ky, kz, ss, treffer, TX, textur } from './held-feld.js';
import { Netz, WR } from './held-netz.js';
import { kopfNetz } from './held-kopf.js';
import { einmal } from '../core/sparen.js';
import { schnitt, oberteil, hosen, arme, schuhe, kette, eigenes, EIGEN } from './held-kleider.js';

export function makeBody(o = {}) {
  const b = rigBody({ ...o, female: false, fat: 0, hs: .74, sh: SH }), S = (i, X, Y, F) => { b.bind[i * 3] = kx(X); b.bind[i * 3 + 1] = ky(Y); b.bind[i * 3 + 2] = kz(F); };
  S(B.iris, 0, 0, 82); S(B.lids, 0, 8, 80); S(B.brR, 28, 22, 92); S(B.brL, -28, 22, 92); for (const k of [B.mUp, B.mLo, B.mCo]) S(k, 0, -71, 100); S(B.dyn, 0, 30, -90); b.held = 'b'; return b;
}

/** Beim Laufen Oberarme etwas abspreizen und Unterarme auswärts drehen, sonst fahren die Hände durch die Jacke. q Haltung (Quaternionen), v Tempo */
export function laufarme(q, v) {
  const r = ss(1.8, 3.2, Math.abs(v)); if (r) for (const s of [1, -1]) {
    const i = (s > 0 ? B.uaR : B.uaL) * 4, a = -s * .17 * r, b = s * .04 * r, c = Math.cos(a), n = Math.sin(a), C = Math.cos(b), N = Math.sin(b), [x, y, z, w] = q.subarray(i, i + 4);
    const X = x * c - z * n, Y = y * c + w * n, Z = z * c + x * n, W = w * c - y * n; q[i] = C * X - N * Y; q[i + 1] = C * Y + N * X; q[i + 2] = C * Z + N * W; q[i + 3] = C * W - N * Z;
  }
}

/** Teile aus dem Baukasten der übrigen Figuren (people-build.js): Hüte, Taschen, Schals, lange Gewänder, Sandalen. O Schnitt des Oberteils oder null */
function fremdes(b, L, D, O) {
  const sandale = !SCHUH.includes(L.feet.k), beine = !O || ['skirt', 'none', 'hose'].includes(L.legs.k); if (!L.hat && !L.items?.length && O && !sandale && !beine) return; const g = new Geo(b.lod), f = O?.f, S = Array.from({ length: 15 }, (_, i) => { const h = .88 + i * .042, r = (x, z) => f ? treffer(f, 0, h, 0, x, 0, z, .36) + .003 : 0; return { h, x: r(1, 0), f: r(0, -1), b: r(0, 1) }; }), wr = (x, y) => WR(y), c = (h, s, m = 0) => C(h, m), o = { b: g, L: { ...L, held: 1 }, D: { ...D, hs: 1, fat: 0 }, hs: 1, H: headRings(1), y_: (h) => HC + h, T: S, S, col: c, hair: C(L.hair.c, .1), skin: C(L.skin, .12), top: C(L.top.c), F: (q, off, f2, x) => g.strip(S, q, off, f2, { w: wr, ...x }), dot() {} };
  hat(o); for (let i = 0; i < g.p.length; i += 3) { const eng = L.hat?.k === 'band' ? 1.06 : 1, hoch = L.hat?.k === 'regen' ? .014 : 0; g.p[i] *= .7 * eng; g.p[i + 1] = YE + hoch + (g.p[i + 1] - HC + .004) * .8; g.p[i + 2] = .008 + g.p[i + 2] * .8 * eng; }
  if (!O) gewand(g, L, D); else if (beine) gewand(g, L, D, true); else if (sandale) for (const s of [1, -1]) foot(g, s, s * D.hp, L, C(L.feet.c, .25), o.skin, o.skin, 1); for (const i of L.items ?? []) if (!O || !EIGEN.includes(i.k)) ITEM[i.k]?.(O ? o : { ...o, S: g.S ?? S }, i); else if (i.k === 'guertel') for (const s of [1, -1]) g.box(s * (S[2].x + .034), .915, s * -.015, .02, .048, .04, { col: C('#6b4a2c'), w: 0, r: .4 });
  const k = b.p.length / 3; for (let i = 0; i < g.p.length / 3; i++) { for (let e = 0; e < 3; e++) { b.p.push(g.p[i * 3 + e]); b.n.push(g.n[i * 3 + e]); } for (let e = 0; e < 4; e++) { const v = g.c[i * 4 + e]; b.c.push(e < 3 ? v * v : .24 + .68 * v); b.j.push(g.si[i * 4 + e]); b.g.push(g.sw[i * 4 + e]); } b.u.push((TX - 6) / TX, (TX - 6) / TX); b.m.push(0, 0, 0); } for (const i of g.i) b.i.push(k + i);
}
const SCHUH = ['sneaker', 'shoe', 'boot'];

/** Eine Textur je Schnitt (Farben stehen in den Eckpunkten, dieselbe Jacke in Rot braucht keine neue). Höchstens VIELE bleiben im Speicher */
const VIELE = 4, STOFFE = new Map(), BILDER = new Map(); let LEER = null;
const schluessel = (L) => [L.held === 'held' ? L.ruecken === false ? 'glatt' : 'held' : '', L.top.k, L.top.sleeve, L.top.hem, L.top.fit, L.top.stepp, L.top.hood, L.top.lapel, L.legs.k, L.legs.len, L.legs.sockH, L.legs.check, L.legs.patch && 1, L.feet.k, L.feet.h, L.feet.gloss, L.gloves && 1, ['alltag', 'student', 'held', 'taucher'].includes(L.held) ? L.held : ''].join('/');
/** Material: dasselbe wie bei allen Figuren (material aus people.js), dazu die eine Textur, Metall und weicher Hautschatten */
export function stoffe(material, L) {
  const k = schluessel(L); let e = STOFFE.get(k); if (e) { STOFFE.delete(k); STOFFE.set(k, e); return e.M; } if (!LEER) { LEER = new THREE.DataTexture(new Uint8Array([128, 128, 128, 128]), 1, 1); LEER.needsUpdate = true; }
  const M = material(function held(s) {
    s.uniforms.hNaht = { value: new THREE.Color('#b98d5a') }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 stoff; varying vec3 vStoff;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vStoff = stoff.xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vStoff; uniform vec3 hNaht;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor *= 1. - .3 * vStoff.z; material.specularF90 *= 1. - .7 * vStoff.z;')
      .replace('#include <color_fragment>', 'vec4 hT = texture2D( normalMap, vNormalMapUv ); float hD = hT.b * 2.; diffuseColor.rgb = mix( vColor.rgb * hD * hD, hNaht, smoothstep( .83, .95, hT.b ) ); if ( ! gl_FrontFacing ) diffuseColor.rgb *= vec3( .5, .36, .3 );')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp( hT.a * 2. * vColor.a, .04, 1. );').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vStoff.y;')
      .replace('#include <normal_fragment_maps>', 'vec3 hN = vec3( hT.xy * 2. - 1., 0. ); hN.z = sqrt( max( .05, 1. - dot( hN.xy, hN.xy ) ) ); normal = normalize( tbn * hN ); { vec3 hV = normalize( vViewPosition ); float hd = dot( normal, hV ); if ( hd < 0. ) normal -= 2. * hd * hV; } /* bei hoch erhobenem Arm kippen die Normalen in der Achsel */')
      .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', 'vec3 irradiance = mix( vec3( dotNL ), saturate( ( dot( geometryNormal, directLight.direction ) + vec3( .05, - .005, - .02 ) ) / vec3( 1.05, .995, .98 ) ), vStoff.x ) * directLight.color;'));
  });
  M.normalMap = LEER; M.side = THREE.DoubleSide; M.shadowSide = THREE.BackSide; M.name = 'held'; // beidseitig: man sieht in die offene Jacke und unter die Arme
  STOFFE.set(k, e = { M, T: null, malt: false }); while (STOFFE.size > VIELE) { const [a, q] = STOFFE.entries().next().value; q.T?.dispose(); STOFFE.delete(a); } malen(k); return M;
}
const merke = (k, bilder) => { BILDER.delete(k); BILDER.set(k, bilder); if (BILDER.size > 12) BILDER.delete(BILDER.keys().next().value); malen(k); };
/** es gibt eine dritte, ganz grobe Fassung für die Ferne */
export const WEIT = true;
/** Textur einmal malen, im Worker; bis dahin gelten die Eckpunktfarben. Ohne Worker nebenher in kleinen Schritten */
let W = null, nr = 0, ruhe = 0; const offen = new Map();
function malen(k) {
  const e = STOFFE.get(k), bilder = BILDER.get(k); if (!e || !bilder || e.malt || typeof document === 'undefined') return; e.malt = true;
  const an = (d) => { const n = new THREE.DataTexture(d, TX, TX); n.generateMipmaps = true; n.minFilter = THREE.LinearMipmapLinearFilter; n.magFilter = THREE.LinearFilter; n.anisotropy = 8; n.needsUpdate = true; einmal(n); e.M.normalMap = e.T = n; };
  const selbst = () => { const it = textur(bilder), los = () => { const t = performance.now(); let r; do r = it.next(); while (!r.done && performance.now() - t < 6); if (r.done) an(r.value); else setTimeout(los, 0); }; los(); };
  try {
    if (!W) { W = new Worker(new URL('./held-feld.js', import.meta.url), { type: 'module', name: 'held' }); W.onmessage = ({ data: { id, D } }) => { offen.get(id)?.an(D); offen.delete(id); clearTimeout(ruhe); if (!offen.size) ruhe = setTimeout(() => { if (!offen.size) { W?.terminate(); W = null; } }, 20e3); }; W.onerror = (f) => { console.warn('[held] Worker', f.message); W?.terminate(); W = null; for (const o of offen.values()) o.selbst(); offen.clear(); }; }
    offen.set(++nr, { an, selbst }); W.postMessage({ id: nr, bilder });
  } catch { offen.delete(nr); selbst(); }
}

/** Bauen in Häppchen; lod 0 nah, 1 mittel, 2 fern */
export function* personTeile(L, D, lod = 0, nur) {
  const b = new Netz(lod), ja = (k) => !nur || nur.includes(k), O = schnitt(L), ab = !O ? L.top.sleeve === 'short' ? .15 : .43 : O.leder ? .288 : O.bis < .25 ? .15 : .43; if (ja('k')) yield* kopfNetz(b, L, O); yield; if (O && ja('o')) yield* oberteil(b, L, O); yield; if (O && ['pants', 'shorts'].includes(L.legs.k) && ja('h')) yield* hosen(b, L, O); yield; if (ja('a')) yield* arme(b, L, ab); yield; if (SCHUH.includes(L.feet.k) && ja('s')) yield* schuhe(b, L); yield; if (O?.leder && ja('o') && L.kette !== false && !L.items.some((i) => i.k === 'schal')) kette(b); if (O && ja('o')) eigenes(b, L, O); fremdes(b, L, D, O); yield; const g = b.bauen(); if (!lod) { merke(schluessel(L), b.bilder); if (typeof document === 'undefined') Object.assign(g.userData, { bilder: b.bilder, zahl: b.zahl }); } return g;
}
export function buildPerson(L, D, lod = 0, nur) { const it = personTeile(L, D, lod, nur); let r; while (!(r = it.next()).done); return r.value; }
