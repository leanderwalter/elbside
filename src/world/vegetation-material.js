// Shader für alle Pflanzen: Wind, Rütteln, Blattkarten, weiches Licht mit Durchlicht, gerasterte Überblendung. Baut auf MeshLambertMaterial auf, damit Licht, Schatten und Nebel des Himmels gelten.
import * as THREE from 'three';
import { LAYER } from './vegetation-textures.js';

/** gemeinsame Uniforms aller Pflanzenmaterialien */
export const U = {
  uLeaf: { value: null }, uTime: { value: 0 }, uWind: { value: new THREE.Vector4(1, 0, .6, 0) }, uEye: { value: new THREE.Vector3() },
  uLod: { value: new THREE.Vector4(68, 82, 250, 290) },
  uAuge0: { value: new THREE.Vector4(0, 0, 0, 250) }, uAuge1: { value: new THREE.Vector4(0, 0, 0, 250) }, uAugeM: { value: 0 }, // zwei Augenpunkte (w = Wechselentfernung zum Fernbild), zwischen denen über die Zeit geblendet wird, siehe vegetation.js fernwechsel()
  uShake: { value: [new THREE.Vector4(0, 0, -99, 0), new THREE.Vector4(0, 0, -99, 0), new THREE.Vector4(0, 0, -99, 0)] },
  uFall: { value: Array.from({ length: 10 }, () => new THREE.Vector4()) }, // umgefahrene Bäume: x, z, Richtung, Winkel (0 = frei), siehe vegetation-umsturz.js
  uWinter: { value: 0 }, // 1: kahle Zweige lassen kein Licht durch und werden nicht grün getönt
  uFrei: { value: new THREE.Vector4(0, 0, 0, 0) }, uFreiR: { value: new THREE.Vector4(1, .3, 0, 0) }, // Sicht auf die Figur: Weltpunkt + Stärke | Radius dort, Abstand vor der Linse, ab dem Blätter wieder ganz da sind; siehe vegetation.js freiblick()
  uImpC: { value: null }, uImpN: { value: null }, uImpG: { value: new THREE.Vector4(16, 17, 96, 0) },
};
const HEAD = /* glsl */`
uniform float uTime; uniform vec4 uWind; uniform vec4 uLod; uniform vec3 uEye; uniform vec4 uShake[3]; uniform vec4 uAuge0; uniform vec4 uAuge1; uniform float uAugeM;
float vegFern(vec3 p, float z){ float j = (z - .5) * 10.; return mix(step(uAuge0.w, distance(uAuge0.xyz, p) + j), step(uAuge1.w, distance(uAuge1.xyz, p) + j), uAugeM); } // 0 = Baum aus Karten, 1 = Fernbild; im Stand immer genau eins von beiden
`;
const DITHER = /* glsl */`float vegIgn(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
`;
// Was zwischen Kamera und Figur wächst, rastert weich weg: ein Kegel von der Linse zur Figur, dazu alles, was an der Linse klebt. Der Schatten bleibt, die Pflanze ist ja noch da
const FREI = /* glsl */`
uniform vec4 uFrei; uniform vec4 uFreiR;
float vegFrei(vec3 p){ float l = length(p), k = smoothstep(uFreiR.y * .4, uFreiR.y, l); if (uFrei.w > .004) { vec3 z = (viewMatrix * vec4(uFrei.xyz, 1.)).xyz; float t = dot(p, z) / dot(z, z), r = .22 + uFreiR.x * t; k = min(k, mix(1., max(smoothstep(r * .62, r * 1.2, length(p - z * t)), smoothstep(.84, 1.02, t)), uFrei.w)); } return k; }
`;
// Baum- und Kleinpflanzen-Ecken. iPos: xyz + Drehung, iPar: Maßstab xz, y, Tönung -1..1, Zufall 0..1
const PLANT_PARS = /* glsl */`
attribute vec3 aOff; attribute vec4 aDat; attribute vec4 iPos; attribute vec4 iPar;
#ifndef SMALL
attribute float iFade;
#endif
varying vec3 vLeaf; varying vec4 vVeg; varying vec2 vTint;
${HEAD}
vec2 vegRot(vec2 p, float s, float c){ return vec2(p.x * c + p.y * s, -p.x * s + p.y * c); }
#ifndef SMALL
uniform vec4 uFall[10]; vec4 vFall = vec4(0.);
vec3 vegKipp(vec3 p){ if (vFall.w <= 0.) return p; vec3 d = vec3(cos(vFall.z), 0., sin(vFall.z)); float s = sin(vFall.w), c = cos(vFall.w), a = dot(p, d); return p + d * (a * (c - 1.) + p.y * s) + vec3(0., p.y * (c - 1.) - a * s, 0.); } // um den Fuß kippen
#endif
`;
const PLANT_POS = /* glsl */`
float vS = sin(iPos.w), vC = cos(iPos.w), vSc = iPar.x; float vT = uTime, vPh = iPar.w * 6.283 + dot(iPos.xz, vec2(.013, .017));
#ifdef SMALL
  // Kleinpflanzen wachsen beim Näherkommen aus dem Boden. Breite und Höhe wachsen zusammen: ein flach gedrücktes Kärtchen zeigt sonst einzelne dunkle Blütenmitten als schwarze Punkte
  float vDist = distance(uEye.xz, iPos.xz), vGrow = 1. - smoothstep(FADE0, FADE1, vDist + iPar.w * (FADE1 - FADE0) * .5); vSc *= mix(SCHMAL, 1., vGrow);
#else
  float vDist = distance(uEye, iPos.xyz); const float vGrow = 1.;
#endif
vec3 vCt = position * vec3(vSc, iPar.y * vGrow, vSc); vCt.xz = vegRot(vCt.xz, vS, vC);
vec3 vOf = aOff * vec3(vSc, iPar.y * vGrow, vSc); vOf.xz = vegRot(vOf.xz, vS, vC);
float vHh = max(0., vCt.y); vec3 vW = vCt + iPos.xyz;
#ifdef VEG_DEPTH
  vec3 vTo = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
#else
  vec3 vTo = isOrthographic ? vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]) : normalize(cameraPosition - vW);
#endif
if (aDat.y > 0.) { // zur Kamera gedrehte Karte, Schräglage je Karte verschieden
  float vSz = length(aOff) * vSc * 1.4142; vec3 vR = normalize(cross(vec3(.13, 1., .07), vTo)), vU = cross(vTo, vR); float vA = fract(dot(position, vec3(3.17, 7.31, 5.77))) * 1.4 - .7; vec2 vQ = (uv - .5) * vSz; vQ = vec2(vQ.x * cos(vA) - vQ.y * sin(vA), vQ.x * sin(vA) + vQ.y * cos(vA));
  vOf = mix(vOf, vR * vQ.x + vU * vQ.y, aDat.y);
}
// Wind: Böen laufen über das Land, Wipfel biegen sich, Blätter flattern
float vGust = .55 + .45 * sin(vT * .55 - dot(iPos.xz, uWind.xy) * .035 + sin(iPos.x * .011) * 2.), vWs = uWind.z * vGust;
#ifdef SMALL
  float vTop = clamp(uv.y, 0., 1.) * aDat.z; vOf.xz += (uWind.xy * (vWs * .55 + sin(vT * 2.4 + vPh) * .22 * vWs) + vec2(sin(vT * 3.7 + vPh * 1.7), cos(vT * 3.1 + vPh)) * .05 * uWind.z) * vTop * vTop * iPar.y * vGrow;
#else
  float vSway = (sin(vT * 1.05 + vPh) * .55 + sin(vT * 2.2 + vPh * 1.9) * .22 + .45) * vWs * min(vHh * vHh * .0011, .8);
  vW.xz += uWind.xy * vSway + vec2(-uWind.y, uWind.x) * sin(vT * .8 + vPh * 1.3) * vSway * .4;
  float vFl = aDat.z * (.35 + vWs); vec3 vJ = vec3(sin(vT * 2.9 + vW.x * 1.7 + vPh), sin(vT * 3.3 + vW.z * 1.9) * .7, cos(vT * 2.5 + vW.y * 2.1 + vPh));
  for (int i = 0; i < 3; i++) if (distance(iPos.xz, uShake[i].xy) < .5) { float a = vT - uShake[i].z; if (a >= 0. && a < 3.) { float e = exp(-a * 1.9) * uShake[i].w; vW.xz += e * vec2(sin(a * 21.), cos(a * 17.)) * min(vHh * .022, .4); vFl += e * 5. * step(.01, aDat.z); } }
  vW += vJ * .035 * vFl; vOf += vec3(-vOf.y, vOf.x, vOf.y) * vJ.x * .055 * vFl;
#endif
vec3 transformed = vW + vOf;
#ifdef SMALL
  if (vGrow < .05) transformed = iPos.xyz; // noch nicht zu sehen: entartet, kostet keine Pixel
  float vLy = floor(iPar.z + .5), vLay = aDat.x + vLy; // Ebene kann je Instanz verschoben sein
#else
  for (int i = 0; i < 10; i++) if (uFall[i].w > 0. && distance(iPos.xz, uFall[i].xy) < .05) vFall = uFall[i];
  transformed = iPos.xyz + vegKipp(transformed - iPos.xyz);
  float vLay = aDat.x;
#endif
vLeaf = vec3(uv, vLay);
`;
const PLANT_TINT = /* glsl */`
vVeg = vec4(1., 1., aDat.w, step(${(LAYER.linden - .5).toFixed(1)}, vLay));
#ifdef VEG_NEAR
  vVeg.x = iFade; // zeitlich überblendet, siehe lists()
#endif
#ifdef VEG_MID
  vVeg.x = iFade; vVeg.y = 1. - vegFern(iPos.xyz, iPar.w);
#endif
#ifdef SMALL
  vTint = vec2((iPar.z - vLy) * 2.6, fract(iPar.w * 7.13));
#else
  vTint = vec2(iPar.z, fract(iPar.w * 7.13));
#endif
`;
const TINT = /* glsl */`
uniform float uWinter;
vec3 vegTint(vec3 c, float t, float b, float leaf){ leaf *= 1. - .85 * uWinter; vec3 m = t > 0. ? mix(vec3(1.), vec3(1.17, 1.05, .8), t) : mix(vec3(1.), vec3(.8, .93, .98), -t); return c * mix(vec3(1.), m, leaf) * (.88 + b * .24); }
`;
// weiches Licht: Halbschatten um den Rand, Durchlicht gegen die Sonne
const LAMBERT = /* glsl */`
varying vec3 vViewPosition; float vegLeaf = 1.;
struct LambertMaterial { vec3 diffuseColor; float specularStrength; };
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
  float nl = dot( geometryNormal, directLight.direction ), wrap = mix( saturate( nl ), saturate( ( nl + .45 ) / 1.45 ), vegLeaf );
  #ifdef SMALL
    const float dk = .45;
  #else
    const float dk = 1.;
  #endif
  float back = saturate( dot( - geometryViewDir, directLight.direction ) ); back *= back; back *= back;
  vec3 c = material.diffuseColor, thru = c * vec3( 1.25, 1.25, .55 ) * ( back * 1.1 + .22 * saturate( .5 - nl ) ) * vegLeaf * dk * ( 1. - uWinter );
  #ifdef VEG_IMP
    float sh = mix( 1., .12 + .88 * smoothstep( -.05, .6, nl ), vegLeaf ); c *= sh; thru *= sh; // Selbstschatten der Krone, nah macht das die Schattenkarte
  #endif
  reflectedLight.directDiffuse += directLight.color * RECIPROCAL_PI * ( c * wrap + thru );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) { reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor ) * mix( vec3( 1. ), mix( vec3( 1.5, 1.5, 1.15 ), vec3( 1.12 ), uWinter ), vegLeaf ); } // Laub streut viel Licht weiter
#define RE_Direct RE_Direct_Lambert
#define RE_IndirectDiffuse RE_IndirectDiffuse_Lambert
`;
const NORMAL_F = `float faceDirection = 1.; vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;`;
const LOD_ALPHA = /* glsl */`float vegLodA(vec2 px, float a){ float d = max(dot(dFdx(px), dFdx(px)), dot(dFdy(px), dFdy(px))); return a * (1. + clamp(.5 * log2(max(d, 1.)), 0., 5.) * mix(.3, .02, uWinter)); }
`;
const rep = (s, a, b) => { if (!s.includes(a)) console.warn('[pflanzen] Shaderbaustein fehlt:', a); return s.replace(a, b); };

/** Material für echte Blattgeometrie. kind: 'near' | 'mid' | 'small'; nur für small: fade [von, bis], schmal = Anteil der Breite, mit dem das Wachsen beginnt; frei = gibt den Blick auf die Figur frei */
export function plantMaterial(kind, { fade = [55, 72], a2c = true, side = THREE.DoubleSide, schmal = .6, frei = kind === 'near' } = {}) {
  const m = new THREE.MeshLambertMaterial({ side, alphaTest: .42, alphaToCoverage: a2c }); m.defines = { ...m.defines, ['VEG_' + kind.toUpperCase()]: '' }; if (kind === 'small') Object.assign(m.defines, { SMALL: '', FADE0: fade[0].toFixed(1), FADE1: fade[1].toFixed(1), SCHMAL: schmal.toFixed(2) });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U); s.vertexShader = PLANT_PARS + s.vertexShader; let v = s.vertexShader, f = s.fragmentShader;
    v = rep(v, '#include <beginnormal_vertex>', PLANT_POS + 'vec3 objectNormal = normal; objectNormal.xz = vegRot(objectNormal.xz, vS, vC);' + (kind === 'small' ? '' : ' objectNormal = vegKipp(objectNormal);')); v = rep(v, '#include <begin_vertex>', PLANT_TINT);
    // Schattenprobe ein Stück nach außen, sonst rauscht die Krone gegen sich selbst
    v = rep(v, '#include <shadowmap_vertex>', `#ifdef USE_SHADOWMAP\n worldPosition.xyz += objectNormal * vVeg.w * ${kind === 'small' ? '.0' : '.55'};\n#endif\n#include <shadowmap_vertex>`);
    f = 'uniform sampler2DArray uLeaf; varying vec3 vLeaf; varying vec4 vVeg; varying vec2 vTint;\n' + DITHER + TINT + LOD_ALPHA + f;
    f = rep(f, '#include <map_fragment>', /* glsl */`float vIg = vegIgn(gl_FragCoord.xy);${frei ? '\n      if (vIg >= vegFrei(- vViewPosition)) discard;' : ''}
      #ifdef VEG_NEAR
        if (vIg > vVeg.x) discard;
      #endif
      #ifdef VEG_MID
        if (vIg <= 1. - vVeg.x || vIg > vVeg.y) discard;
      #endif
      vec4 vTx = texture(uLeaf, vLeaf); vegLeaf = vVeg.w; diffuseColor.a = vegLeaf > .5 ? vegLodA(vLeaf.xy * float(textureSize(uLeaf, 0).x), vTx.a) : 1.; diffuseColor.rgb = vegTint(vTx.rgb, vTint.x, vTint.y, ${kind === 'small' ? 'vegLeaf' : `vLeaf.z > ${LAYER.hedge - .5} ? 1. : vegLeaf`}) * vVeg.z;
      // Schnee auf den Karten ist gemalt; von oben kommt nur ein Hauch dazu, sonst sieht man das Reisig nicht mehr. Stämme, Äste und Hecken: überall, wo es eben ist (gfx/welt.js)
      if (uWinter > .5 && vegLeaf > .5) weltDecke = vLeaf.z > ${LAYER.hedge - .5} && vLeaf.z < ${LAYER.hedge + .5} ? -1. : vLeaf.z > ${LAYER.hedge + .5} ? .12 : vLeaf.z > ${LAYER.needle - .5} && vLeaf.z < ${LAYER.spruce + .5} ? .42 : ${kind === 'mid' ? '.06' : '.14'};`);
    f = rep(f, '#include <lights_lambert_pars_fragment>', LAMBERT + (frei ? FREI : '')); f = rep(f, '#include <normal_fragment_begin>', NORMAL_F); s.vertexShader = v; s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'veg-' + kind + fade.join() + schmal + frei; return m;
}
/** Tiefenmaterial (Schatten) */
export function depthMaterial(kind = 'near', { fade = [55, 72] } = {}) {
  const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide, alphaTest: .4 }); m.defines = { VEG_DEPTH: '' }; if (kind === 'small') Object.assign(m.defines, { SMALL: '', FADE0: fade[0].toFixed(1), FADE1: fade[1].toFixed(1), SCHMAL: '.60' });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U); s.vertexShader = rep(PLANT_PARS + s.vertexShader, '#include <begin_vertex>', PLANT_POS + 'vVeg = vec4(1., 0., 0., step(3.5, vLay));');
    s.fragmentShader = rep('uniform sampler2DArray uLeaf; varying vec3 vLeaf; varying vec4 vVeg; varying vec2 vTint;\n' + s.fragmentShader, '#include <map_fragment>', 'diffuseColor.a = vVeg.w > .5 ? texture(uLeaf, vLeaf).a : 1.;');
  };
  m.customProgramCacheKey = () => 'vegdepth-' + kind + fade.join(); return m;
}
/** Material zum Backen der Fernbilder: Farbe (Wurzel) und Normale + Laubanteil, je Bildziel */
export function bakeMaterial() {
  return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { uLeaf: U.uLeaf, uWinter: U.uWinter }, vertexShader: /* glsl */`
    in vec3 aOff; in vec4 aDat; out vec3 vLeaf; out vec3 vN; out float vAo;
    void main(){ vec3 to = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]), of = aOff; if (aDat.y > 0.) { float sz = length(aOff) * 1.4142; vec3 r = normalize(cross(vec3(.13, 1., .07), to)), u = cross(to, r); vec2 q = (uv - .5) * sz; of = mix(of, r * q.x + u * q.y, aDat.y); }
      vLeaf = vec3(uv, aDat.x); vN = mat3(viewMatrix) * normal; vAo = aDat.w; gl_Position = projectionMatrix * viewMatrix * vec4(position + of, 1.); }`, fragmentShader: /* glsl */`
    precision highp sampler2DArray; uniform sampler2DArray uLeaf; uniform float uWinter; in vec3 vLeaf; in vec3 vN; in float vAo; layout(location = 0) out vec4 oC; layout(location = 1) out vec4 oN;
    void main(){ vec4 t = texture(uLeaf, vLeaf); float leaf = step(3.5, vLeaf.z); if (uWinter > .5) { vec2 px = vLeaf.xy * float(textureSize(uLeaf, 0).x); t.a *= 1. + clamp(.5 * log2(max(max(dot(dFdx(px), dFdx(px)), dot(dFdy(px), dFdy(px))), 1.)), 0., 5.) * .03; } if (leaf > .5 && t.a < .42) discard; oC = vec4(sqrt(t.rgb * vAo), 1.); oN = vec4(normalize(vN) * .5 + .5, leaf); }` });
}
// Fernbild-Ecke: Karte steht senkrecht zum Blick (bzw. zum Licht im Schattendurchgang), Bild je nach Höhenwinkel
const IMP_PARS = 'attribute vec4 iPos; attribute vec4 iPar; varying vec4 vUvs; varying vec4 vVeg; varying vec2 vTint; uniform vec4 uImpG;\n' + HEAD;
const IMP_POS = /* glsl */`
  float vDist = distance(uEye, iPos.xyz), vKeep = clamp(1. - (vDist - 1500.) / 5200., .42, 1.), vRk = smoothstep(0., .05, vKeep - iPar.w * .999 + .001), vH = iPos.w, vSz = vRk * mix(1.22, 1., (vKeep - .42) / .58);
  vec3 vCt = iPos.xyz + vec3(0., vH * .5, 0.);
  #ifdef VEG_DEPTH
    float vIn = 1.; vec3 vTo = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
  #else
    float vIn = vegFern(iPos.xyz, iPar.w); vec3 vTo = cameraPosition - vCt;
  #endif
  vTo.y = max(vTo.y, 0.); vTo = normalize(vTo + vec3(1e-4, 0., 0.)); vec3 vR = normalize(vec3(vTo.z, 0., -vTo.x)), vU = cross(vTo, vR); float vEl = asin(clamp(vTo.y, 0., 1.)), vSe = sin(vEl), vCe = cos(vEl);
  // Ansichten bei 0, 20, 46, 77 Grad
  float vF = vEl < .35 ? vEl / .35 : vEl < .8 ? 1. + (vEl - .35) / .45 : min(3., 2. + (vEl - .8) / .55), vF0 = min(2., floor(vF)), vFr = smoothstep(.2, .8, vF - vF0);
  vec2 vHalf = vec2(iPar.x, vH * .5 * vCe + iPar.x * vSe) * 1.04 * vSz; float vRow = floor(iPar.y / 4.), vCol = mod(iPar.y, 4.) * 4. + vF0;
  vec3 transformed = vCt + vR * (uv.x * 2. - 1.) * vHalf.x + vU * ((uv.y * 2. - 1.) * vHalf.y) - vec3(0., vH * .5 * (1. - vSz), 0.);
  if (vIn <= 0. || vRk <= 0. || vH <= 0.) transformed = vCt; // zu nah oder ausgedünnt: entartet, kein Bild
  vec2 vI = vec2(1.2 / uImpG.z); vUvs = vec4((vec2(vCol, vRow) + mix(vI, 1. - vI, uv)) / uImpG.xy, 1. / uImpG.x, vFr); vVeg = vec4(vIn, 1., 1., 1.); vTint = vec2(iPar.z, fract(iPar.w * 7.13));
`;
/** Fernbild-Material. iPos: xyz + Höhe, iPar: Radius, Bildzeile * 4 + Ansicht, Tönung, Rang 0..1 */
export function impostorMaterial() {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, alphaTest: .4, alphaToCoverage: true }); m.defines = { ...m.defines, VEG_IMP: '' };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U); let v = IMP_PARS + 'varying vec3 vAxR; varying vec3 vAxU;\n' + s.vertexShader, f = s.fragmentShader; v = rep(v, '#include <beginnormal_vertex>', IMP_POS + 'vec3 objectNormal = vTo; vAxR = mat3(viewMatrix) * vR; vAxU = mat3(viewMatrix) * vU;'); v = rep(v, '#include <begin_vertex>', '');
    f = 'uniform sampler2D uImpC; uniform sampler2D uImpN; uniform vec4 uImpG; varying vec4 vUvs; varying vec4 vVeg; varying vec2 vTint; varying vec3 vAxR; varying vec3 vAxU; vec4 vegNm;\n' + DITHER + TINT + LOD_ALPHA + f;
    f = rep(f, '#include <map_fragment>', /* glsl */`if (vegIgn(gl_FragCoord.xy) <= 1. - vVeg.x) discard;
      vec2 vU1 = vUvs.xy + vec2(vUvs.z, 0.); vec4 vTx = mix(texture2D(uImpC, vUvs.xy), texture2D(uImpC, vU1), vUvs.w); vegNm = mix(texture2D(uImpN, vUvs.xy), texture2D(uImpN, vU1), vUvs.w); vegLeaf = vegNm.a;
      diffuseColor.a = vegLodA(vUvs.xy * uImpG.xy * uImpG.z, vTx.a); diffuseColor.rgb = vegTint(vTx.rgb * vTx.rgb, vTint.x, vTint.y, vegLeaf); if (uWinter > .5 && vegLeaf > .5) weltDecke = .1;`);
    f = rep(f, '#include <lights_lambert_pars_fragment>', LAMBERT); f = rep(f, '#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 vNb = vegNm.xyz * 2. - 1.; vec3 normal = normalize( vAxR * vNb.x + vAxU * vNb.y + normalize( vNormal ) * vNb.z ); vec3 nonPerturbedNormal = normal;');
    s.vertexShader = v; s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'veg-imp'; return m;
}
/** Schatten der Fernbilder (ferne Schattenkarte) */
export function impostorDepth() {
  const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide, alphaTest: .4 }); m.defines = { VEG_DEPTH: '' };
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.vertexShader = rep(IMP_PARS + s.vertexShader, '#include <begin_vertex>', IMP_POS); s.fragmentShader = rep('uniform sampler2D uImpC; varying vec4 vUvs;\n' + s.fragmentShader, '#include <map_fragment>', 'diffuseColor.a = mix(texture2D(uImpC, vUvs.xy).a, texture2D(uImpC, vUvs.xy + vec2(vUvs.z, 0.)).a, vUvs.w);'); };
  m.customProgramCacheKey = () => 'veg-impdepth'; return m;
}
