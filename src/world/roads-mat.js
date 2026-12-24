// Materialien für Straßen, Gleise und Kunstbauten. Ein Shader malt Beläge (Texturstapel), Markierungen, Flicken und Risse. Nässe, Schnee und Nebel kommen zentral aus gfx/welt.js.
import * as THREE from 'three';
import { EBENEN } from './roads-tex.js';
export const uni = { uFarbe: { value: null }, uNor: { value: null }, uBild: { value: null }, uZeit: { value: 0 }, uNacht: { value: 0 }, uMaske: { value: null } };

const KOPF = /* glsl */`
uniform highp sampler2DArray uFarbe, uNor; uniform sampler2D uBild;
varying vec2 vU; varying vec3 vW; flat varying vec4 fA, fB;
const float KACHEL[10] = float[10](${EBENEN.map((e) => (1 / e.m).toFixed(5)).join(', ')});
float zf(float a, float b) { vec2 p = fract(vec2(a, b) * vec2(.1031, .11369)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
/** Abdeckung einer Linie der Breite w, Abstand x, über den Pixel aa gemittelt */
float strich(float x, float w, float aa) { aa = max(aa, 1e-4); return clamp((min(x + aa * .5, w * .5) - max(x - aa * .5, -w * .5)) / aa, 0., 1.); }
float summe(float x, float P, float D) { float q = floor(x / P); return q * D + min(x - q * P, D); }
/** Takt der Periode P mit Länge D, gemittelt */
float takt(float s, float P, float D, float aa) { aa = max(aa, 1e-4); return clamp((summe(s + aa * .5, P, D) - summe(s - aa * .5, P, D)) / aa, 0., 1.); }
vec2 belagN; float belagR, belagWelt;
`;
const FARBE = /* glsl */`
{
  int lay = int(fA.x + .5), st = int(fA.y + .5), mk = int(fB.x + .5); float hw = fA.z * .1, ton = fA.w / 128., alter = fB.z / 255., u = vU.x, s = vU.y, deck = 1.; vec2 aa = fwidth(vU);
  vec4 G = texture(uNor, vec3(vW.xz * .041, 9.)), M = texture(uNor, vec3(vW.xz * .125 + .37, 9.)); vec3 col; float rau = .9; vec2 n = vec2(0.); belagWelt = 0.;
  if (lay < 10) {
    bool welt = lay == 0 || lay >= 6; belagWelt = welt ? 1. : 0.; vec2 q = (welt ? vW.xz : vU) * KACHEL[lay]; vec4 t = texture(uFarbe, vec3(q, float(lay))), o = texture(uNor, vec3(q, float(lay)));
    col = t.rgb * ton * (.84 + .3 * G.g) * mix(.9, 1.08, M.b) * mix(1., o.a, .6); n = o.rg * 2. - 1.; rau = o.b; float rand = hw > 0. ? hw - abs(u) : 9.;
    if (lay == 0) {
      col *= mix(.86, 1.2, alter); col = mix(col, vec3(dot(col, vec3(.333))) * vec3(1.03, 1., .95), .5);
      if (hw > 2.2) { float lu = abs(abs(abs(u) - hw * .5) - .8), sp = smoothstep(.5, .05, lu); col *= 1. - .07 * sp; rau -= .08 * sp; }
      if (hw > 1.6 && alter > .18) { // Flicken: rechteckig herausgeschnitten, mit Bitumennaht
        float z = floor(s / 19.), h = zf(z + fA.w, hw * 7. + 3.), h2 = zf(z * 1.7 + 5., fA.w + 1.); if (h < alter * .75) { float l = 1.2 + 6. * h2 * h2, b = min(hw * .92, .5 + 1.7 * fract(h * 37.)), us = (fract(h2 * 13.) - .5) * 2. * (hw - b * .5 - .15), ds = abs(s - (z + .5) * 19. - (h2 - .5) * 9.) - l * .5, du = abs(u - us) - b * .5, d = max(ds, du), w = max(aa.x, aa.y); float innen = clamp(.5 - d / w, 0., 1.); col = mix(col, col * (fract(h * 91.) > .35 ? .74 : 1.16), innen); col *= 1. - .5 * strich(d, .05, w); } }
      float ri = texture(uNor, vec3(vW.zx * .125, 9.)).r * smoothstep(.12, .75, alter + (G.g - .5) * .5); col *= 1. - .55 * ri; rau -= .25 * ri * step(.5, G.b);
      if (hw > 2. && (st & 3) == 0) col *= 1. - .22 * alter * strich(u + (M.b - .5) * .08, .035, aa.x);
      if (hw > 0.) { col = mix(col, vec3(.13, .115, .09), .38 * smoothstep(.75, .0, rand) * M.a); if ((u > 0. ? mk & 1 : mk & 2) != 0 && rand < .3) { vec4 k = texture(uFarbe, vec3(vU * KACHEL[4], 4.)); float a = clamp((.27 - rand) / max(aa.x, .004) + .5, 0., 1.); col = mix(col, k.rgb * .82, a); n *= 1. - a; rau = mix(rau, .85, a); } else if ((u > 0. ? mk & 64 : mk & 128) != 0) { float a = strich(rand - .07, .13, aa.x); col = mix(col, vec3(.33, .325, .31) * (.8 + .4 * M.a), a); } }
    } else if (lay == 8 && st == 1) { // Gleis aus der Ferne: Schwellen und Schienen im Belag
      float sw = takt(s - .17, .6, .26, aa.y) * clamp((1.3 - abs(u)) / max(aa.x, .01) + .5, 0., 1.); col = mix(col, vec3(.29, .28, .265) * (.8 + .4 * M.b), sw * .92); float d = abs(u) - .7525; col = mix(col, vec3(.085, .055, .04), strich(d, .15, aa.x)); col = mix(col, vec3(.42, .41, .40), strich(d, .06, aa.x)); col *= mix(.72, 1., smoothstep(.0, .5, abs(abs(u) - .5) + M.a * .4));
    }
    if ((mk & 32) != 0) col = mix(col, vec3(dot(col, vec3(.4, .4, .2))) * vec3(1.28, .66, .52), .85);
    if ((mk & 16) != 0) col *= 1. - .6 * takt(s, .34, .05, aa.y);
    if ((mk & 4) != 0 && hw > 0.) { float f = min(.4, hw * .4); deck = smoothstep(0., f, rand + (M.b - .5) * f * 2.2 - .02); if (lay < 6) deck = smoothstep(.0, .1, rand + (M.b - .5) * .16); }
    if ((mk & 8) != 0) deck *= 1. - .82 * smoothstep(.5, .28, abs(u) + (M.b - .5) * .5) * smoothstep(.2, .55, G.g + .2);
    if (st > 0 && lay == 0) {
      int mitte = st & 3, auf = (st >> 4) & 3; bool aus = (st & 8) != 0; float w = 0., leit = aus ? takt(s, 12., 4., aa.y) : takt(s, 9., 3., aa.y), art = mitte == 1 ? leit : mitte == 3 ? takt(s, 9., 6., aa.y) : mitte == 2 ? 1. : 0.;
      if (auf == 0) w = art * strich(u, .13, aa.x);
      else if (auf == 1) { float b = 2. * hw / max(1., fB.y), x = (u + hw) / b, r = floor(x + .5); if (r > .5 && r < fB.y - .5) w = art * strich((x - r) * b, .13, aa.x); }
      else if (auf == 2) w = max(sign(float(mitte)) * strich(u + hw / 3., .13, aa.x), art * strich(u - hw / 3., .13, aa.x));
      else w = max(sign(float(mitte)) * strich(abs(u) - .13, .12, aa.x), art * strich(abs(u) - hw * .5, .13, aa.x));
      if ((st & 4) != 0) w = max(w, strich(rand - (aus ? .22 : .42), aus ? .15 : .12, aa.x)); if ((st & 128) != 0) w = max(w, takt(s, 2., 1., aa.y) * strich(rand - 1.55, .13, aa.x));
      w *= mix(1., smoothstep(.02, .42, M.a), .3 + .55 * alter); col = mix(col, vec3(.7, .69, .65), w); rau = mix(rau, .62, w); n *= 1. - .5 * w;
    }
  } else if (lay == 20) { float w = 1.; if (st == 1) w = takt(u, .75, .5, aa.x); else if (st == 2) w = takt(u, .7, .5, aa.x); else if (st == 3) w = takt(u + .25, 1., .5, aa.x); else if (st == 4) w = takt(s, .7, .5, aa.y); deck = w * smoothstep(.0, .4, M.a + .12); col = vec3(.7, .69, .65); rau = .62; }
  else if (lay == 22) { vec4 t = texture(uBild, vU); col = t.rgb; deck = t.a * (fB.y > .5 ? 1. : smoothstep(.0, .4, M.a + .12)); rau = .6; }
  else { col = vec3(.36, .1, .065) * (.8 + .4 * M.a); deck = .72 * smoothstep(.0, .3, M.a + .1); }
  if (welt[4].z > .01) { // Winter-Edition: Fahrbahnen geräumt und nass, Schnee am Rand und zwischen den Spuren, auf Gehwegen eine getretene Bahn
    float fuge = lay == 1 || lay == 4 ? smoothstep(.75, .3, texture(uNor, vec3((belagWelt > .5 ? vW.xz : vU) * KACHEL[lay], float(lay))).a) : .3, R1 = G.g * .42 + M.b * .33 + texture(uNor, vec3(vW.xz * .43 + .2, 9.)).b * .25 + (fuge - .3) * .1, k = 1.; weltNass = .5; // Schneereste mit ausgefranstem Rand, in den Fugen halten sie länger
    if (lay == 0 || lay == 1 || lay == 4 || (lay < 4 && hw > 1.6)) {
      bool ecke = (st & 64) != 0; /* an Kreuzungen: Band mit Versatz fB.y in cm, Ecke mit Randweite fB.y in dm */ float ab = hw > 0. ? hw - abs(u) + (ecke ? fB.y * .01 : 0.) + (R1 - .5) * 1.9 : ecke ? fB.y * .1 - abs(u) + (R1 - .5) * 1.9 : 9., saum = smoothstep(.78, .5, ab), spur = hw > 2.2 ? smoothstep(.5, .85, abs(abs(abs(u) - hw * .5) - .8)) : hw > 0. ? smoothstep(.35, .9, abs(u)) : .5;
      k = max(saum * .97, spur * (.16 * smoothstep(.4, .52, R1) + .72 * smoothstep(.51, .58, R1))); if (lay != 0) k = max(k, fuge * .5 * smoothstep(.34, .56, R1 + spur * .1)); k = max(k, .34 * smoothstep(1.5, .7, ab)); /* grauer Matsch neben dem Schneesaum */ weltNass = mix(.72, .4, saum); if (lay == 0) { col = mix(col, vec3(.17, .175, .185), .5); weltNass *= .75; } /* Asphalt: grau vom Streusalz */
    } else if (lay == 2 || lay == 3 || lay == 5) { float bahn = lay == 5 ? .35 : hw > 0. ? smoothstep(.25, .8, abs(u) / hw) : smoothstep(.25, .6, abs(vU.x - .95)); k = mix(.12 + .3 * smoothstep(.42, .5, R1) + .5 * smoothstep(.49, .56, R1), .97, bahn); weltNass = .42; }
    else if (lay >= 20) { k = .06 + .7 * smoothstep(.55, .6, R1); weltNass = .6; }
    else { float tritt = hw > 0. && hw < 3. ? smoothstep(.95, .3, abs(u) / hw + (R1 - .5) * .7) : 0.; k = mix(.98, .62, tritt); weltNass = 0.; if (lay == 8 && st == 1) k *= mix(1., .35, smoothstep(.16, .05, abs(abs(u) - .7525))); }
    weltDecke = k;
  }
  belagN = n; belagR = clamp(rau, .04, 1.); diffuseColor.rgb = col; diffuseColor.a = deck;
}
`;
const NORMALE = /* glsl */`
{ float w = fB.w * .02463994; vec2 d = belagWelt > .5 ? belagN : vec2(-sin(w), cos(w)) * belagN.x + vec2(cos(w), sin(w)) * belagN.y; vec3 auf = (viewMatrix * vec4(0., 1., 0., 0.)).xyz; normal = normalize(normal + (viewMatrix * vec4(d.x, 0., d.y, 0.)).xyz * .85 * max(0., dot(normal, auf))); }
`;
/** art: 'flach' (überblendet, ohne Tiefe), 'hoch' (Borde, Gehwege, Schotter), 'fern' */
export function belag(art) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }); m.name = 'belag-' + art; if (art !== 'hoch') { m.blending = THREE.CustomBlending; m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; m.depthWrite = false; }
  m.onBeforeCompile = (p) => {
    Object.assign(p.uniforms, uni);
    p.vertexShader = p.vertexShader.replace('#include <common>', `#include <common>\nattribute vec2 aUv; attribute vec4 aA, aB; varying vec2 vU; varying vec3 vW; flat varying vec4 fA, fB;`)
      // Zur Kamera hin versetzt schreiben: siegt auf jede Entfernung gegen das (gröbere) Gelände, ohne sichtbaren Versatz
      .replace('#include <project_vertex>', `#include <project_vertex>\nvU = aUv; fA = aA; fB = aB; vW = (modelMatrix * vec4(transformed, 1.)).xyz; { float e = min(.012, 2.5e-4 - mvPosition.z * 1.7e-6)${art === 'hoch' ? ' * (aA.x == 8. ? .12 : 1.35)' : art === 'fern' ? ' * 1.15' : ''}; vec4 q = projectionMatrix * vec4(mvPosition.xyz * (1. - e), 1.); gl_Position.z = q.z / (1. - e); }`);
    p.fragmentShader = p.fragmentShader.replace('#include <common>', '#include <common>\n' + (art === 'fern' ? 'uniform sampler2D uMaske;\n' : '') + KOPF).replace('#include <map_fragment>', (art === 'fern' ? 'if (texture(uMaske, (vW.xz - vec2(-5120., -4096.)) / vec2(10240., 7680.)).r > .5) discard;\n' : '') + FARBE)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = belagR;').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + NORMALE);
  };
  m.customProgramCacheKey = () => 'belag-' + art; return m;
}
/** Kunstbauten: Vertexfarbe, A = Glanz (über .6 Metall) */
export function bau() {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, vertexColors: true }); m.name = 'strassenbau';
  m.onBeforeCompile = (p) => { Object.assign(p.uniforms, { uNor: uni.uNor }); p.vertexShader = p.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', `#include <project_vertex>
#ifdef USE_INSTANCING
vW = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;
#else
vW = (modelMatrix * vec4(transformed, 1.)).xyz;
#endif`);
    p.fragmentShader = p.fragmentShader.replace('#include <common>', '#include <common>\nuniform highp sampler2DArray uNor; varying vec3 vW;')
      .replace('#include <color_fragment>', 'float glanz = vColor.a; vec4 fl = texture(uNor, vec3(vec2(vW.x + vW.z, vW.y * .6 + (vW.x - vW.z) * .25) * .17, 9.)); diffuseColor.rgb = pow(vColor.rgb, vec3(2.2)) * mix(.87 + .2 * fl.g * mix(.85, 1.15, fl.a), 1., glanz * .7);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.93, .28, glanz);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = smoothstep(.55, .8, glanz) * .85;'); };
  m.customProgramCacheKey = () => 'strassenbau'; return m;
}
export function tafel(map) { const m = new THREE.MeshStandardMaterial({ map, roughness: .55, metalness: 0, alphaTest: .4, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: .05 }); m.name = 'schilder'; return m; }
/** Ampellampen: Zustand folgt allein aus der Zeit (gleiche Rechnung wie ctx.roads.signal). aS = [Versatz, Farbe 0 rot 1 gelb 2 grün, Grünbeginn, Grünende], aZ = Umlauf */
export function lampen() {
  const m = new THREE.MeshBasicMaterial({ color: '#fff', side: THREE.FrontSide }); m.name = 'ampellampen';
  m.onBeforeCompile = (p) => { p.uniforms.uZeit = uni.uZeit; p.uniforms.uNacht = uni.uNacht; p.uniforms.uMaske = uni.uMaske; p.vertexShader = p.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aS; attribute float aZ; varying vec3 vL; uniform float uZeit; uniform sampler2D uMaske;').replace('#include <project_vertex>', `#include <project_vertex>
      if (distance(cameraPosition, position) < 450. && texelFetch(uMaske, ivec2((position.xz + vec2(5120., 4096.)) / 512.), 0).r < .5) gl_Position = vec4(2., 2., 2., 1.); // Mast noch nicht geladen
      { float t = mod(uZeit + aS.x, aZ), g0 = aS.z, g1 = aS.w, an = 0.; bool fuss = aS.y > 2.5; if (fuss) { an = aS.y > 3.5 ? (t >= g0 && t < g1 ? 1. : 0.) : (t >= g0 && t < g1 ? 0. : 1.); vL = aS.y > 3.5 ? mix(vec3(.01, .05, .03), vec3(.1, 1.6, .65), an) : mix(vec3(.06, .008, .006), vec3(1.9, .1, .05), an); }
      else { bool gruen = t >= g0 && t < g1, gelb = t >= g1 && t < g1 + 3., rg = t >= g0 - 1.5 && t < g0 || t >= g0 - 1.5 + aZ; if (aS.y < .5) { an = !gruen && !gelb ? 1. : 0.; vL = mix(vec3(.06, .008, .006), vec3(1.9, .1, .05), an); } else if (aS.y < 1.5) { an = gelb || rg ? 1. : 0.; vL = mix(vec3(.06, .035, .005), vec3(1.9, .95, .1), an); } else { an = gruen ? 1. : 0.; vL = mix(vec3(.01, .05, .03), vec3(.1, 1.6, .65), an); } } }`);
    p.fragmentShader = p.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL; uniform float uNacht;').replace('#include <map_fragment>', 'diffuseColor.rgb = vL * mix(1., 1.6, uNacht);'); };
  m.customProgramCacheKey = () => 'ampellampen'; return m;
}
export function draht() { const m = new THREE.LineBasicMaterial({ color: '#2b2e30', transparent: true, opacity: .75, depthWrite: false }); m.onBeforeCompile = (p) => { p.vertexShader = p.vertexShader.replace('#include <common>', '#include <common>\nvarying float vD;').replace('#include <project_vertex>', '#include <project_vertex>\nvD = -mvPosition.z;'); p.fragmentShader = p.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vD;').replace('#include <opaque_fragment>', 'diffuseColor.a *= clamp(26. / vD, .0, 1.) * smoothstep(420., 260., vD);\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'fahrdraht'; return m; }
