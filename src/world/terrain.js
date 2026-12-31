// Gelände: 300 Kacheln (512 m) in einem einzigen BatchedMesh, Stufen 4/8/16/32/64 m mit gleitendem Übergang und Schürzen,
// dazu ein gespiegelter Rand bis zum Horizont. Ein Material: Luftbild als Grundfarbe, nah prozeduraler Belag je Bodenklasse.
// Nässe, Schnee, Nebel und Schattenkaskade kommen zentral aus gfx/welt.js. Für andere: ctx.terrain.{ u (Uniforms), boden (Normale xz, Höhe über Wasser, Mulden), detail (Textur-Feld), lv (Wasserspiegel je Knoten) }.
import { X0, X1, Z0, Z1, TILE, NTX, NTZ } from '../core/geo.js';
import { U } from '../gfx/welt.js';
import { takt } from '../core/takt.js';
import { bild as luftbild } from './terrain-bild.js';
import { pegel, boden } from './terrain-werk.js';
import { oderSelbst } from '../core/oder-selbst.js';
import { baumreihen } from './terrain-horizont.js';
import { flicken } from './terrain-grube.js';
import { HOF_FS, hofMap } from './terrain-hof.js';
import { HANDY } from '../core/handy.js';
import { einmal } from '../core/sparen.js';

const W = 2561, H = 1921, STEP = 4, N0 = 128, STUFEN = 5;
const RAUSCH = 8, SCHICHTEN = 9; // Schicht 8 des Textur-Feldes = vier Rauschfelder
// Reichweite je Stufe in m (nächster Punkt der Kachel), Belag-Sichtweite, Halme
const GUETE = [
  { r: [160, 420, 1100, 2600], nah: [25, 150], aniso: 2, halme: 0, ring: 0 },
  { r: [230, 600, 1500, 3400], nah: [45, 260], aniso: 4, halme: 84, ring: 11 },
  { r: [330, 900, 2200, 4600], nah: [70, 380], aniso: 8, halme: 110, ring: 13 },
];
// Bodenklassen: Schicht, Kachelgröße (m), Farbe A, Farbe B, Fotoanteil nah, Rauheit, Normale, gegen Wiederholung drehen, Kontrast, Farbwechsel, Halmhöhe (m)
const KL = [
  [0, 2.6, '#66813f', '#8f8b50', .42, 1, .6, 1, .7, 1, .22],       // 0 Wiese
  [1, 3.1, '#8d7354', '#a48e62', .62, 1, 1, 0, .9, .8, .3],          // 1 Acker (Farbe und Halmhöhe im Sommer je Feld, siehe FRUCHT)
  [2, 2.8, '#6b5a3e', '#5b6238', .3, 1, .8, 1, .9, 1, .22],          // 2 Wald
  [0, 2.2, '#617e3e', '#7f8548', .3, 1, .55, 1, .65, .9, .12],     // 3 Garten
  [3, 1.7, '#8f8a80', '#78746b', .24, .95, .8, 1, .75, .8, 0],       // 4 Schotter
  [4, 3.1, '#d2c096', '#bda980', .35, 1, .7, 1, .8, .7, 0],         // 5 Sand
  [5, 4.0, '#a49b8d', '#938b80', .1, .88, .7, 0, .85, .55, 0],      // 6 Pflaster
  [6, 3.4, '#77777a', '#68696c', .12, .92, .6, 1, .7, .7, 0],       // 7 Asphalt
  [4, 3.1, '#6e6549', '#565338', .1, .9, .7, 1, .8, .7, 0],         // 8 Gewässergrund
  [0, 2.0, '#68944a', '#7a9e55', .25, 1, .5, 1, .6, .5, .06],       // 9 Sportrasen
  [0, 2.4, '#5f7e3c', '#7e8447', .3, 1, .7, 1, .8, .9, .13],       // 10 Park
  [7, 2.4, '#90887c', '#7b746b', .08, .82, .9, 0, .95, .6, 0],      // 11 Kopfstein
  [3, 2.9, '#8c8174', '#74695e', .2, .95, .9, 1, .85, .6, 0],       // 12 Gleisschotter
  [0, 2.9, '#5c7c39', '#7f8748', .42, 1, .62, 1, .75, 1, .27],       // 13 Auwiese
];

// Was auf dem Feld steht: Farbe, Halmhöhe zur Grundhöhe .3, Bodenschicht (0 = dicht bewachsen, 1 = Furchen), Reihenabstand (m)
const FRUCHT = [
  ['#c0963c', 2.3, 0, 0],    // 0 Weizen, reif
  ['#b39a58', .42, 0, .28],  // 1 Stoppeln
  ['#4a7228', 1.05, 0, .42],  // 2 Rüben
  ['#3f6620', 2.9, 0, .5],  // 3 Mais
  ['#67863d', 1.2, 0, 0],    // 4 Klee und Gras
  ['#644a2e', 0, 1, 0],     // 5 frisch umgebrochen, dunkel
];

const url = (p) => new URL('data/' + p, document.baseURI).href;

/* ------------------------------------------------------------------ Belag-Texturen (einmal auf der Grafikkarte erzeugt) */
const RAUSCHEN = /* glsl */`
uvec3 pcg(uvec3 v){ v = v*1664525u + 1013904223u; v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y; v ^= v>>16u; v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y; return v; }
vec3 H3(vec2 c, vec2 per, float s){ vec2 i = mod(mod(c, per) + per, per); return vec3(pcg(uvec3(uint(i.x + .5), uint(i.y + .5), uint(s*17.) + 3u)))/4294967295.; }
float vn(vec2 p, vec2 per, float s){ vec2 c = floor(p), f = p - c; f = f*f*f*(f*(f*6. - 15.) + 10.); return mix(mix(H3(c, per, s).x, H3(c + vec2(1, 0), per, s).x, f.x), mix(H3(c + vec2(0, 1), per, s).x, H3(c + vec2(1, 1), per, s).x, f.x), f.y); }
float fbm(vec2 uv, float per, int n, float s){ float a = .5, r = 0., g = 0.; for (int i = 0; i < n; i++) { r += a*vn(uv*per, vec2(per), s + float(i)); g += a; a *= .5; per *= 2.; } return r/g; }
// Zellen: x = Abstand zum Kern, y = Abstand zum Rand, zw = Zufall der Zelle
vec4 zelle(vec2 p, vec2 per, float jit, float s){ vec2 c = floor(p), f = p - c; float a = 9., b = 9.; vec2 id = vec2(0.); for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(i, j); vec3 h = H3(c + g, per, s); vec2 d = g + .5 + (h.xy - .5)*jit - f; float l = dot(d, d); if (l < a) { b = a; a = l; id = H3(c + g, per, s + 7.).xy; } else if (l < b) b = l; } a = sqrt(a); b = sqrt(b); return vec4(a, b - a, id); }`;

const BELAG_FS = /* glsl */`
precision highp float; precision highp int; uniform int uL; varying vec2 vUv;
${RAUSCHEN}
// Striche (Halme, Nadeln, Blätter): x Höhe, y Helligkeit, z Zufall
vec3 striche(vec2 uv, float per, float len, float br, float bieg, float s, vec3 alt, float stufe){
  vec2 p = uv*per, c = floor(p);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = c + vec2(i, j); vec3 h = H3(g, vec2(per), s), k = H3(g, vec2(per), s + 3.); float w = h.z*6.2832; vec2 q = p - g - h.xy; q = vec2(cos(w)*q.x + sin(w)*q.y, -sin(w)*q.x + cos(w)*q.y);
    float l = len*(.55 + .6*k.x), t = q.x/l; if (t < 0. || t > 1.) continue; float d = abs(q.y - (k.y - .5)*bieg*t*t), b = br*sin(3.1416*(.12 + .86*t)); if (d > b) continue;
    float hh = stufe + t*.45 + k.z*.4; if (hh > alt.x) alt = vec3(hh, (.42 + .4*t)*(.72 + .5*k.z)*(1. - .28*d/b), k.y); }
  return alt; }
// Ergebnis: x Höhe (m), y Helligkeit (Mittel um .5), z Maske
vec3 belag(vec2 uv){
  if (uL == 0) { // kurzes Gras
    vec3 a = vec3(0., .2 + .16*fbm(uv, 40., 2, 1.), .4); a = striche(uv, 30., .97, .07, .5, 11., a, .0); a = striche(uv, 37., .98, .07, .5, 21., a, .2); a = striche(uv, 45., .98, .075, .4, 31., a, .36); a = striche(uv, 41., .98, .07, .6, 41., a, .46);
    return vec3(a.x*.016, a.y*1.02, mix(a.z, fbm(uv, 5., 3, 5.), .6)); }
  if (uL == 1) { // Acker: Furchen längs v
    float w = (vn(uv*vec2(4., 6.), vec2(4., 6.), 2.) - .5)*.022, u = (uv.x + w)*6., f = abs(fract(u) - .5)*2., d = smoothstep(.08, .92, f); vec4 z = zelle(uv*vec2(62.), vec2(62.), .95, 4.), y = zelle(uv*vec2(23.), vec2(23.), .95, 9.);
    float kl = max(0., 1. - z.x*1.25)*(.4 + z.z), gr = max(0., 1. - y.x*1.5)*step(.62, y.z); vec3 st = striche(uv, 34., .95, .045, .3, 61., vec3(0.), .2);
    float hh = d*.05 + kl*.014 + gr*.028; float pf = smoothstep(.5, .9, d + (fbm(uv, 30., 2, 8.) - .5)*.7);
    return vec3(hh, .3 + .24*d + .16*kl + .1*gr + (st.x > 0. ? .13*st.y : 0.), pf*.75 + .25*step(.01, st.x)); }
  if (uL == 2) { // Waldboden: Laub, Nadeln, Zweige, Moos
    vec3 a = vec3(0., .26 + .2*fbm(uv, 30., 3, 1.), .35); a = striche(uv, 15., .62, .2, .3, 71., a, .0); a = striche(uv, 19., .55, .19, .3, 81., a, .2); a = striche(uv, 23., .5, .17, .3, 91., a, .35); vec3 n = striche(uv, 46., 1., .035, .2, 101., vec3(0.), .1), t = striche(uv, 6., .95, .022, .3, 111., vec3(0.), .1);
    if (n.x > .55) a = vec3(a.x + .05, .62*n.y + .16, .3); if (t.x > 0.) a = vec3(1.05, .3, .1); float m = smoothstep(.56, .7, fbm(uv, 6., 4, 3.));
    return vec3(mix(a.x*.03, .02 + .012*fbm(uv, 60., 2, 6.), m), mix(a.y, .42 + .22*fbm(uv, 80., 2, 6.), m), mix(a.z*.5, 1., m)); }
  if (uL == 3) { // Schotter
    vec4 a = zelle(uv*42., vec2(42.), .9, 1.), b = zelle(uv*71. + .3, vec2(71.), .9, 5.); float ha = sqrt(max(0., 1. - a.x*a.x*2.6))*smoothstep(.0, .16, a.y), hb = sqrt(max(0., 1. - b.x*b.x*2.8))*smoothstep(.0, .2, b.y)*.55; bool g = ha*(.55 + .6*a.z) > hb; float hh = max(ha*(.55 + .6*a.z), hb);
    return vec3(hh*.022, (.16 + .44*smoothstep(0., .5, hh))*(.68 + .62*(g ? a.w : b.w)), g ? a.z : b.z); }
  if (uL == 4) { // Sand
    float w = fbm(uv, 4., 3, 2.), r = .5 + .5*sin(6.2832*(uv.x*3. + uv.y*13. + w*2.6)), k = vn(uv*190., vec2(190.), 3.); return vec3(r*.012 + fbm(uv, 36., 3, 5.)*.014 + k*.0012, .4 + .09*r + .16*(k - .5) + .16*(fbm(uv, 24., 3, 9.) - .5) + (step(.93, H3(floor(uv*96.), vec2(96.), 4.).x))*.1, w); }
  if (uL == 5) { // Platten im Verband
    vec2 q = uv*vec2(7., 10.); float zei = floor(q.y); q.x += mod(zei, 2.)*.5 + (H3(vec2(0., zei), vec2(10.), 2.).x - .5)*.16; vec2 c = floor(q), f = q - c, m = vec2(4./7., .4); vec3 r = H3(vec2(mod(c.x, 7.), zei), vec2(7., 10.), 5.); vec2 d = min(f, 1. - f)*m; float e = min(d.x, d.y), fu = smoothstep(.004, .011, e + (vn(uv*90., vec2(90.), 1.) - .5)*.004), fl = fbm(uv, 26., 4, 7.);
    return vec3(fu*(.012 + .003*r.x) + smoothstep(.0, .035, e)*.003 + fl*.003, mix(.24, .43 + .17*(r.x - .5) + .2*(fl - .5) + .07*(vn(uv*240., vec2(240.), 8.) - .5), fu), r.y); }
  if (uL == 6) { // Asphalt
    vec4 a = zelle(uv*150., vec2(150.), .95, 1.); float k = smoothstep(.62, .2, a.x)*(.5 + .5*a.z), g = fbm(uv, 7., 4, 3.), ri = abs(fbm(uv + .013*vec2(vn(uv*30., vec2(30.), 9.), vn(uv*30., vec2(30.), 10.)), 3., 3, 6.) - .5), rs = (1. - smoothstep(.0012, .0045, ri))*smoothstep(.5, .6, fbm(uv, 4., 2, 13.));
    return vec3(k*.0035 - rs*.006, (.4 + .17*(a.w - .5)*k + .1*k + .16*(g - .5))*(1. - .4*rs), g); }
  if (uL == 7) { // Kopfsteine in Reihen
    vec2 q = uv*vec2(16., 20.); float zei = floor(q.y); q.x += mod(zei, 2.)*.5 + (H3(vec2(1., zei), vec2(20.), 2.).x - .5)*.5; q.x += (vn(vec2(q.x, zei), vec2(16., 20.), 12.) - .5)*.35; q.y += (vn(vec2(q.x*.5, zei*3.), vec2(8., 60.), 14.) - .5)*.16; vec2 c = vec2(floor(q.x), zei), f = vec2(fract(q.x), q.y - zei) - .5; vec3 r = H3(vec2(mod(c.x, 16.), c.y), vec2(16., 20.), 5.);
    f /= 1. - .14*vec2(r.x, r.y); vec2 d = abs(f)*2.; float e = pow(pow(d.x, 3.6) + pow(d.y, 3.6), 1./3.6), k = 1. - smoothstep(.76, .96, e), kup = sqrt(max(0., 1. - e*e*.82)), fl = fbm(uv, 48., 3, 7.);
    return vec3(k*(.012 + .02*kup) + fl*.004*k + .004*vn(uv*110., vec2(110.), 3.)*(1. - k), mix(.17 + .1*fl, (.36 + .16*kup)*(.74 + .5*r.z) + .16*(fl - .5), k), mix(.5, r.y, k)); }
  return vec3(0.); }
void main(){
  if (uL == ${RAUSCH}) { gl_FragColor = clamp((vec4(fbm(vUv, 5., 6, 1.), fbm(vUv, 7., 6, 11.), fbm(vUv, 9., 5, 21.), fbm(vUv, 4., 6, 31.)) - .5)*1.9 + .5, 0., 1.); return; }
  float m[8] = float[8](${KL_KACHEL()}); float e = 1./512.; vec3 a = belag(vUv), b = belag(vUv + vec2(e, 0.)), c = belag(vUv + vec2(0., e)); vec2 g = vec2(a.x - b.x, a.x - c.x)/(e*m[uL]);
  g = g/sqrt(1. + dot(g, g)); gl_FragColor = vec4(clamp(a.y, 0., 1.), g*.5 + .5, clamp(a.z, 0., 1.)); }`;
function KL_KACHEL() { return [2.4, 3.1, 2.8, 1.7, 3.1, 4, 3.4, 2.4].map((v) => v.toFixed(2)).join(','); }

/** Alle Beläge in ein Textur-Feld zeichnen */
function belaege(THREE, renderer, aniso) {
  const K = HANDY ? 256 : 512, rt = new THREE.WebGLArrayRenderTarget(K, K, SCHICHTEN, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: aniso });
  const m = new THREE.ShaderMaterial({ uniforms: { uL: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: BELAG_FS, depthTest: false, depthWrite: false });
  const s = new THREE.Scene(), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), c = new THREE.Camera(); q.frustumCulled = false; s.add(q);
  const alt = renderer.getRenderTarget(), ac = renderer.autoClear; renderer.autoClear = false;
  for (let i = 0; i < SCHICHTEN; i++) { m.uniforms.uL.value = i; m.uniformsNeedUpdate = true; renderer.setRenderTarget(rt, i); renderer.render(s, c); }
  renderer.setRenderTarget(alt); renderer.autoClear = ac; m.dispose(); q.geometry.dispose(); return rt.texture;
}

/* ------------------------------------------------------------------ gemeinsamer Bodenfarb-Teil (auch für die Halme) */
export const BODEN_GLSL = /* glsl */`
uniform sampler2D uOrtho, uMitte, uBoden, uKlasse; uniform highp sampler2DArray uDetail; uniform vec3 uFoto; uniform vec2 uNah; uniform sampler2D uAcker; uniform highp sampler2D uTab;
/** Kennwerte aus einer kleinen Tabelle (Spalte = Bodenklasse oder Frucht). Kein uniform-Feld: Bei veränderlichem Index kopiert der Treiber das ganze Feld je Bildpunkt */
vec4 tab(int i, int z){ return texelFetch(uTab, ivec2(i, z), 0); }
#define WELT0 vec2(-5120., -4096.)
#define WELT1 vec2(5120., 3584.)
vec3 tonung(vec3 c){ float y = dot(c, vec3(.2126, .7152, .0722)); c = max(vec3(0.), mix(vec3(y), c, uFoto.x)); return c*(uFoto.z*pow(max(y, .02)/.28, y < .28 ? uFoto.y : uFoto.y*.2)); }
int klasseBei(ivec2 i){ ivec2 g = textureSize(uKlasse, 0); if (g.x < 2) return 0; i = abs(i); i = g - 1 - abs(g - 1 - i); return int(texelFetch(uKlasse, clamp(i, ivec2(0), g - 1), 0).r*255. + .5); }
float zf1(float n){ return fract(sin(n*12.9898 + 4.1)*43758.5453); }
/** Feld an der Stelle P: x Frucht, y Meter bis zum Feldrand, z quer zur Reihe (m), w Zufall. Streifen von 150 m, darin 220 bis 420 m lange Schläge, Grenzen leicht geschwungen */
vec4 schlag(vec2 P){ vec2 q = vec2(.921*P.x + .389*P.y, .921*P.y - .389*P.x); q += 11.*sin(q.yx*.0057 + vec2(1., 2.3)); float z = floor(q.y/150.), L = 220. + 200.*zf1(z), x = q.x + 971.*zf1(z + 7.), s = floor(x/L), f = x - s*L, g = q.y - z*150., a = zf1(s*3.7 + z*17.3); return vec4(a < .34 ? 0. : a < .42 ? 1. : a < .59 ? 2. : a < .76 ? 3. : a < .95 ? 4. : 5., min(min(f, L - f), min(g, 150. - g)), g, zf1(s*1.9 + z*5.1)); }`;

const TERRAIN_FS = /* glsl */`
varying vec3 vW;
${BODEN_GLSL}
vec3 fotoAn(vec2 P, vec2 gx, vec2 gy, float weich, float D){
  float f = max(1., weich/max(max(length(gx), length(gy)), 1e-4)); gx *= f; gy *= f; const vec2 G = vec2(10240., 7680.), M = vec2(2048., 1536.);
  vec3 c = textureGrad(uOrtho, (P - WELT0)/G, gx/G, gy/G).rgb; vec2 e = M*.5 - abs(P); float w = smoothstep(0., 50., min(e.x, e.y))*(1. - smoothstep(900., 1700., D))*smoothstep(25., 60., D);
  if (w > 0.) c = mix(c, textureGrad(uMitte, P/M + .5, gx/M, gy/M).rgb, w); return tonung(c); }
float strichF(float x, float w, float aa) { aa = max(aa, .02); return clamp((min(x + aa*.5, w*.5) - max(x - aa*.5, -w*.5))/aa, 0., 1.); }
const mat2 DREH = mat2(.7986, .6018, -.6018, .7986);
vec4 feld = vec4(-1.);
float hash2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }
float gewicht(vec3 w, int i) { return i == 0 ? w.x : i == 1 ? w.y : w.z; }
void lage(int k, vec2 P, vec2 gx, vec2 gy, vec3 foto, vec4 r0, vec4 r1, float fern, out vec3 c, out vec2 n, out float h){
  vec4 K = tab(k, 0), M = tab(k, 1); float s = K.y; vec2 q = P*s; vec4 t;
  if (k == 1) { q = DREH*P; q.x += (r1.y - .5)*2.2; q *= s; t = textureGrad(uDetail, vec3(q, K.x), DREH*gx*s, DREH*gy*s); t.yz = (transpose(DREH)*(t.yz*2. - 1.))*.5 + .5; }
  else t = textureGrad(uDetail, vec3(q, K.x), gx*s, gy*s);
  if (k == 1 && feld.x > -.5 && tab(int(feld.x), 5).y < .5) { K.x = 0.; q = P*.45; t = textureGrad(uDetail, vec3(q, 0.), gx*.45, gy*.45); M.x *= .8; } else if (k == 1 && feld.x > -.5) M.x *= .6; // bewachsen statt Furchen
  vec2 tn = t.yz*2. - 1.;
  if (M.y > .5 && fern < .98) { vec2 q2 = DREH*q*1.17 + .37; vec4 u = textureGrad(uDetail, vec3(q2, K.x), DREH*gx*s*1.17, DREH*gy*s*1.17); float w = smoothstep(.4, .6, r0.w + (u.x - t.x)*.3); t = mix(t, u, w); tn = mix(tn, transpose(DREH)*(u.yz*2. - 1.), w); }
  float grob = textureLod(uDetail, vec3(P*s*.143 + .21, K.x), log2(max(max(length(gx), length(gy)), 1e-4)*s*73.2)).x;
  float v = clamp(.5 + M.w*((r1.x - .5)*1.1 + (r0.z - .5)*.8) + (t.w - .5)*.8, 0., 1.);
  c = mix(tab(k, 2).rgb, tab(k, 3).rgb, v); float fa = K.z;
  if (k == 1 && feld.x > -.5) { c = foto; float rw = tab(int(feld.x), 5).z; if (rw > 0.) { float ph = (feld.z + (r1.y - .5)*.6)/rw, st = smoothstep(.55, .92, abs(fract(ph) - .5)*2.), sb = 1. - smoothstep(rw*.2, rw*.7, max(length(gx), length(gy))); c *= mix(1., mix(1.04, .8, st), sb); } }
  else if (k == 1) { float gr = smoothstep(-.01, .05, foto.g - max(foto.r, foto.b)*.97); c = mix(c, foto*vec3(1.05, 1.02, .98), mix(fa, .92, gr*t.w)); c = mix(c, c*vec3(.8, .72, .62), gr*(1. - t.w)*.6); }
  else c = mix(c, K.x < .5 ? foto*vec3(.9, 1.03, .84) : foto, fa);
  if (k == 9) c *= 1. + .07*sign(sin(P.x*.5236 + P.y*.11)); // Mähstreifen
  c *= mix(1., .42 + 1.16*t.x, M.z)*mix(.84 + .32*grob, .7 + .6*grob, fern)*(.9 + .2*r1.z); n = tn*M.x; h = t.x*.6 + t.w*.4; }
`;

const TERRAIN_MAP = /* glsl */`
vec2 P = vW.xz; float D = length(vViewPosition); vec2 gx = dFdx(P), gy = dFdy(P); vec2 inn = step(WELT0, P)*step(P, WELT1); float drin = inn.x*inn.y;
vec4 bd = texture2D(uBoden, ((P - WELT0)*.25 + .5)/vec2(2561., 1921.)); vec2 nn = bd.xy*2. - 1.; nn *= abs(nn); nn *= mix(vec2(-1.), vec2(1.), inn); /*NEIGUNG*/
float ueber = bd.z*6. - 3., mulde = (bd.w - .5)*2., Ny = sqrt(max(.05, 1. - dot(nn, nn)));
float lg = log2(max(max(length(gx), length(gy)), 1e-4)*512.); // Rauschen mit einfacher Filterung: spart gegenüber anisotrop den Großteil
vec4 r0 = textureLod(uDetail, vec3(P*.019, ${RAUSCH}.), lg - 5.72), r1 = textureLod(uDetail, vec3(P*.0041 + .3, ${RAUSCH}.), lg - 7.93);
float nah = 1. - smoothstep(uNah.x, uNah.y, D + (r0.x - .5)*40.); bool grund = drin > .5 && ueber < -2.2; // tief unter Wasser sieht man nichts: billig färben
if (grund) nah = 0.; vec3 foto = grund ? vec3(.06, .055, .035) : fotoAn(P, gx, gy, 9.*(1. - smoothstep(14., 75., D)), D), col = foto; float rau = 1., hart = 0., spitze = 0., fugen = 0., fleck = r0.y; vec2 dn = vec2(0.);
if (!grund && welt[4].z < .01) { // Ackerschläge: Frucht statt nackter Boden. Nah gilt die genaue Bodenklasse, fern eine weich gemittelte Karte; wo ein Bildpunkt ganze Felder überdeckt, ihr Mittel
  float pix = max(length(gx), length(gy)), na = 1. - smoothstep(90., 220., D), ak = na < .999 ? smoothstep(.2, .6, textureLod(uAcker, (P - WELT0)/vec2(10240., 7680.), clamp(log2(pix/16.), 0., 2.5)).r) : 0.; if (na > .001) ak = mix(ak, klasseBei(ivec2(floor((P - WELT0)*.5 + (r0.xy - .5)*1.3))) == 1 ? 1. : 0., na); if (drin < .5) ak = 1.; // jenseits des Kartenrands nur Felder und Wiesen, keine gespiegelten Höfe und Gleise
  if (ak > .01) { vec4 fe = schlag(P); int f = int(fe.x); vec3 fc = tab(f, 4).rgb*(.86 + .28*fe.w)*(.8 + .4*r0.y); float gasse = f == 5 || f == 4 ? 0. : strichF(abs(fract(fe.z/24.) - .5)*24. - .9, .42, pix)*(1. - smoothstep(60., 260., D)); fc *= 1. - .45*gasse; // Fahrgassen alle 24 m
    float rain = 1. - smoothstep(1.2, 2.6, fe.y + (r0.x - .5)*1.6); fc = mix(fc, vec3(.115, .15, .045), rain*(1. - smoothstep(2., 9., pix))); fc = mix(fc, vec3(.2, .185, .072), smoothstep(45., 190., pix));
    float lu = dot(foto, vec3(.2126, .7152, .0722)), gr = smoothstep(-.01, .05, foto.g - max(foto.r, foto.b)*.97); if (na > .001 && rain < .5) feld = fe; foto = mix(foto, fc*clamp(.7 + lu*1.1, .8, 1.15), ak*(1. - .8*gr)); col = foto; }
}
if (nah > .003) {
/*KLASSEN>*/
  vec4 rf = textureLod(uDetail, vec3(P*.13, ${RAUSCH}.), lg - 2.94); vec2 cp = (P - WELT0)*.5 + (r0.xy - .5)*1.3 + (rf.xy - .5)*1.1; ivec2 ci = ivec2(floor(cp)); vec2 cf = cp - vec2(ci) - .5;
  // weiche Klassengrenze: 3 x 3 Nachbarn mit quadratischer Gewichtung, dann die zwei stärksten Klassen
  vec3 wx = vec3(.5*(.5 - cf.x)*(.5 - cf.x), .75 - cf.x*cf.x, .5*(.5 + cf.x)*(.5 + cf.x)), wy = vec3(.5*(.5 - cf.y)*(.5 - cf.y), .75 - cf.y*cf.y, .5*(.5 + cf.y)*(.5 + cf.y)); uint kn = 0u; int a = klasseBei(ci), b = a, k8 = 0; float wa = 0., wb = 0.;
  for (int j = 0; j < 9; j++) { ivec2 o = ivec2(j % 3, j / 3); int k = klasseBei(ci + o - 1); if (j < 8) kn |= uint(k) << (j*4); else k8 = k; if (k == a) wa += gewicht(wx, o.x)*gewicht(wy, o.y); } // je Nachbar vier Bit: spart ein Feld im Speicher
  if (wa < .985) { for (int j = 0; j < 9; j++) { int k = j < 8 ? int(kn >> (j*4) & 15u) : k8; if (k == a) continue; float s = 0.; for (int m = j; m < 9; m++) if ((m < 8 ? int(kn >> (m*4) & 15u) : k8) == k) s += gewicht(wx, m % 3)*gewicht(wy, m / 3); if (s > wb) { wb = s; b = k; } } }
  if (drin > .5 && ueber + (rf.x - .5)*.3 + (r0.y - .5)*.3 < -.02) { a = b = 8; wa = 1.; wb = 0.; } // unter Wasser: Schlick statt Wiese
  if (drin < .5 && (a == 3 || a == 4 || a == 6 || a == 7 || a > 10 && a < 13)) { a = b = 1; wa = 1.; wb = 0.; }
  float fern = smoothstep(20., 90., D); vec3 ca; vec2 na; float ha; lage(a, P, gx, gy, foto, r0, r1, fern, ca, na, ha); rau = tab(a, 0).w; hart = step(.5, float(tab(a, 0).x > 4.5));
  if (wb > .04) { vec3 cb; vec2 nb; float hb; lage(b, P, gx, gy, foto, r0, r1, fern, cb, nb, hb); float br = .13 + .5*smoothstep(25., 140., D), t = smoothstep(-br, br, (wb - wa) + (hb - ha)*.4); t *= smoothstep(.04, .16, wb); ca = mix(ca, cb, t); na = mix(na, nb, t); rau = mix(rau, tab(b, 0).w, t); hart = mix(hart, step(.5, float(tab(b, 0).x > 4.5)), t); }
/*<KLASSEN*/
  if (welt[4].z > .01) { spitze = smoothstep(.56, .8, ha + (rf.y - .5)*.35)*(1. - fern*.7); fugen = smoothstep(.42, .2, ha); fleck = r0.y*.42 + r0.w*.1 + rf.z*.42 + textureLod(uDetail, vec3(P*.47, 8.), lg - 1.09).x*.1 + (.4 - ha)*.12; } col = mix(foto, ca, nah); dn = na*nah; rau = mix(1., rau, nah); hart *= nah;
}
float mw = 1. - smoothstep(350., 1100., D); if (mw > 0. && D > 8.) { float r2 = textureLod(uDetail, vec3(P.yx*.071 + .4, 8.), lg - 3.82).x; col *= 1. + ((r0.y - .5)*.32 + (r0.w - .5)*.16 + (r2 - .5)*.3)*smoothstep(8., 50., D)*mw*(1. - hart*.7); }
float hang = smoothstep(.035, .2, 1. - Ny)*(1. - hart); col *= mix(vec3(1.), vec3(1.04, .93, .78), hang*.7); col *= 1. - clamp(mulde, -.4, 1.)*.22;
if (drin > .5) { float rd = ueber + (r0.y - .5)*.35; float ufer = 1. - smoothstep(.02, .5, rd); col = mix(col, mix(col, vec3(.13, .112, .072), .45), ufer); col *= mix(1., .62, ufer); rau = mix(rau, .55, ufer*(1. - smoothstep(-.1, .0, -ueber))*.8); dn *= 1. - .5*ufer; col *= mix(1., .55, smoothstep(0., -1.6, ueber)); }
else if (ueber < .3) { col = foto*.8; rau = .25; }
if (welt[4].z > .01 && !grund) { // Winter-Edition: nah gucken Furchen und Halme heraus, fern bleiben Hecken, Gräben und Kronen dunkler
  float lu = dot(foto, vec3(.2126, .7152, .0722)), k = mix(clamp(.72 + lu*1.6, .72, 1.), .985 - .5*spitze, nah); weltDecke = mix(k, .05 + .22*smoothstep(.42, .52, fleck) + .64*smoothstep(.515, .575, fleck) + .25*fugen, hart); weltNass = hart*.6; if (ueber < .02 && drin > .5) weltDecke = 0.;
}
diffuseColor.rgb = col; vec3 Ng = vec3(nn.x, Ny, nn.y), Nw = normalize(vec3(nn.x + dn.x, Ny, nn.y + dn.y));
`;

/** Zeilen von Kennwerten als Textur aus Gleitkommazahlen, siehe tab() im Shader */
function tabelle(THREE, zeilen) { const w = Math.max(...zeilen.map((z) => z.length)), d = new Float32Array(w * zeilen.length * 4); zeilen.forEach((z, j) => z.forEach((v, i) => d.set(v, (j * w + i) * 4))); const t = new THREE.DataTexture(d, w, zeilen.length, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; }

/** Anteil Acker je 16 m, mit Verkleinerungsstufen: ferne Felder flimmern sonst an ihren Rändern */
function ackerKarte(THREE, kl) {
  const w = 640, h = 480, d = new Uint8Array(w * h); if (kl) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let n = 0; for (let b = 1; b < 8; b += 2) for (let a = 1; a < 8; a += 2) if (kl[(j * 8 + b) * 5120 + i * 8 + a] === 1) n++; d[j * w + i] = n * 255 / 16; }
  const t = new THREE.DataTexture(d, w, h, THREE.RedFormat); t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

/* ------------------------------------------------------------------ System */
export default {
  id: 'terrain',

  /** Luftbilder gleich beim Laden der Seite holen und entpacken; sobald die Höhen da sind, rechnet ein Worker Wasserspiegel und Bodentextur */
  vorab(ctx) { if (!this.frueh) { this.frueh = { bilder: this._bilder(ctx), boden: this._boden(ctx) }; this.frueh.boden.catch(() => {}); } return this.frueh; },
  _bilder(ctx) {
    const maxT = ctx.renderer.capabilities.maxTextureSize, bild = async (p, w, h) => { try { const r = await fetch(url(p)); if (!r.ok || /html/.test(r.headers.get('content-type') ?? '')) throw new Error(r.status); const o = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }; if (w > maxT) Object.assign(o, { resizeWidth: w / 2, resizeHeight: h / 2 }); return await createImageBitmap(await r.blob(), o); } catch (e) { console.warn('[gelände] fehlt:', p, e.message); return null; } };
    return Promise.all([bild('ortho.webp', 5120, 3840), bild('ortho_center.webp', 4096, 3072)]);
  },
  /** {lv: Wasserspiegel je Knoten (cm, 32767 = keiner), gross: Knoten großer Gewässer, d: Bodentextur} */
  async _boden(ctx) {
    await ctx.nach?.('world'); const { h, water } = ctx.world, bodies = (water?.bodies ?? []).map(({ o, h, y, k }) => ({ o, h, y, k }));
    return new Promise((ok, no) => { const w = new Worker(new URL('./terrain-worker.js', import.meta.url), { type: 'module', name: 'gelaende' }), a = h.slice(); w.onmessage = ({ data }) => { w.terminate(); ok(data); }; w.onerror = (e) => no(new Error(e.message ?? 'Worker')); w.postMessage({ h: a, bodies }, [a.buffer]); });
  },
  async init(ctx) {
    this.ctx = ctx; const { THREE, renderer, world } = ctx, g = this.guete = GUETE[ctx.quality], frueh = this.vorab(ctx), [ortho, mitte] = await frueh.bilder; this.frueh = null;
    const alsTextur = (b, wrap) => { const t = b ? new THREE.Texture(b) : new THREE.DataTexture(new Uint8Array([140, 150, 110, 255]), 1, 1); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.wrapS = t.wrapT = wrap; t.generateMipmaps = !!b; t.minFilter = b ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = g.aniso; if (b) t.onUpdate = () => { b.close(); t.onUpdate = null; }; t.needsUpdate = true; return t; };
    const kl = world.classes, kt = new THREE.DataTexture(kl ?? new Uint8Array(1), kl ? 5120 : 1, kl ? 3840 : 1, THREE.RedFormat); kt.unpackAlignment = 1; kt.needsUpdate = true;
    this.detail = belaege(THREE, renderer, g.aniso);
    const [uOrtho, uMitte] = await Promise.all([luftbild(ctx, alsTextur(ortho, THREE.MirroredRepeatWrapping)), luftbild(ctx, alsTextur(mitte, THREE.ClampToEdgeWrapping))]);
    const { lv, gross, d } = await oderSelbst(frueh.boden, 400, () => { const p = pegel(world.water?.bodies ?? []); return { ...p, d: boden(world.h, p.lv) }; });
    this.lv = lv; this.gross = gross; { const t = this.boden = new THREE.DataTexture(d, W, H); t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; einmal(t); } this._pyramide();
    const farbe = (s) => new THREE.Color(s);
    this.u = {
      uOrtho, uMitte, uBoden: { value: this.boden }, uKlasse: { value: kt }, uDetail: { value: this.detail },
      uTab: { value: tabelle(THREE, [KL.map((k) => [k[0], 1 / k[1], k[4], k[5]]), KL.map((k) => [k[6], k[7], k[8], k[9]]), KL.map((k) => farbe(k[2]).toArray()), KL.map((k) => farbe(k[3]).toArray()), FRUCHT.map((f) => farbe(f[0]).toArray()), FRUCHT.map((f) => [f[1], f[2], f[3]])]) }, uAcker: { value: ackerKarte(THREE, kl) },
      uFoto: { value: new THREE.Vector3(1.32, .42, .69) }, uNah: { value: new THREE.Vector2(...g.nah) }, uR: { value: [...g.r, 1e9] },
    };
    this._netz(THREE); if (g.halme) this._halme(THREE); baumreihen(ctx, this._aussen);
    ctx.bus.on('tile:buildings', ({ tx, tz }) => this._halmeNeu(X0 + tx * TILE, Z0 + tz * TILE, TILE)); ctx.bus.on('settings', ({ k }) => { if (k === 'quality') this._stelle(); });
    // Startbereich sofort fein
    const c = ctx.camera.position; for (let i = 0; i < 40 && this._stufen(c, 1e3); i++);
  },

  /** Güte im laufenden Spiel: Reichweiten; Halme an/aus */
  _stelle() { const g = this.guete = GUETE[this.ctx.quality]; g.r.forEach((v, i) => { this.u.uR.value[i] = v; }); this.u.uNah.value.set(...g.nah); if (this.halme) this.halme.visible = !!g.halme; else if (g.halme) this._halme(this.ctx.THREE); this.alt = null; },

  /* ---- gröbere Höhengitter; unter großen Gewässern bleibt auch die grobe Fläche sicher unter dem Spiegel */
  _pyramide() {
    const h = this.ctx.world.h; this.hk = [{ a: h, w: W, h: H }];
    for (let k = 1; k < STUFEN; k++) { const s = 1 << k, w = (W - 1) / s + 1, hh = (H - 1) / s + 1, a = new Int16Array(w * hh); for (let j = 0; j < hh; j++) for (let i = 0; i < w; i++) a[j * w + i] = h[j * s * W + i * s]; this.hk.push({ a, w, h: hh });
      if (k > 1) for (const n of this.gross) { const i = n % W, j = (n / W) | 0, y = this.lv[n] - 60, i1 = Math.min(w - 1, Math.ceil((i + 1) / s)), j1 = Math.min(hh - 1, Math.ceil((j + 1) / s)); for (let J = Math.max(0, Math.floor((j - 1) / s)); J <= j1; J++) for (let I = Math.max(0, Math.floor((i - 1) / s)); I <= i1; I++) if (a[J * w + I] > y) a[J * w + I] = y; } }
  },

  /** Geländematerial; hof = Masken des Schulhofs (Uniforms), dann mit deren Stoffen und den Normalen des Netzes (terrain-hof.js) */
  _stoff(THREE, hof = null) {
    const mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4 }); if (hof) { mat.name = 'schulhof'; mat.defines = { ...mat.defines, HOF: 1 }; }
    mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, this.u, hof);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec2 aM; uniform float uR[5]; varying vec3 vW;${hof ? ' varying vec3 vNH;' : ''}`)
        .replace('#include <begin_vertex>', `vec3 transformed = position; { float d = distance(cameraPosition, position), r = uR[int(aM.y + .5)]; transformed.y += aM.x*smoothstep(r*.7, r*.97, d) - max(0., d - 350.)*.0005; } vW = transformed;${hof ? ' vNH = normal;' : ''}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + TERRAIN_FS + (hof ? HOF_FS : '')).replace('#include <map_fragment>', hof ? hofMap(TERRAIN_MAP) : TERRAIN_MAP).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rau;')
        .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize((viewMatrix*vec4(Nw, 0.)).xyz), nonPerturbedNormal = normalize((viewMatrix*vec4(Ng, 0.)).xyz);'); };
    if (hof) mat.customProgramCacheKey = () => 'schulhof'; return mat;
  },
  /** Schulhof einhängen (landmarks/schule/hof-boden.js): netze = feine Netze über world.fein, u = Uniforms der Masken. Solange die Kachel in der feinsten Stufe steht, zeichnen sie statt ihrer eigenen Felder; getauscht wird erst, wenn das Programm fertig ist */
  hofAn(netze, u) {
    const { THREE, world, scene, programme } = this.ctx, F = world.fein, tx = Math.floor((F.x0 - X0) / TILE), tz = Math.floor((F.z0 - Z0) / TILE), felder = [], g = new THREE.Group(), stoff = this._stoff(THREE, u); g.name = 'schulhof';
    for (let j = (F.z0 - Z0) / STEP; j < (F.z1 - Z0) / STEP; j++) for (let i = (F.x0 - X0) / STEP; i < (F.x1 - X0) / STEP; i++) felder.push(i - tx * N0 + (j - tz * N0) * N0);
    for (const n of netze) { const m = new THREE.Mesh(n, stoff); m.name = 'schulhof'; m.receiveShadow = true; m.renderOrder = .5; m.raycast = () => {}; m.matrixAutoUpdate = false; g.add(m); }
    this.hof = { g, t: tz * NTX + tx, felder, da: false, grob: false }; scene.add(g); programme?.ding(g);
  },
  /** je Bild: sichtbar nur mit der feinsten Stufe, ab 70 m Abstand die groben Dreiecke */
  _hof(c) {
    const H = this.hof, F = this.ctx.world.fein, pr = this.ctx.programme, d = Math.hypot(Math.max(F.x0 - c.x, 0, c.x - F.x1), Math.max(F.z0 - c.z, 0, c.z - F.z1)), grob = d > (H.grob ? 65 : 70); H.g.visible = this.kachel[H.t].ist === 0;
    if (grob !== H.grob) { H.grob = grob; for (const { geometry: g } of H.g.children) grob ? g.setDrawRange(g.userData.fein, g.userData.grob) : g.setDrawRange(0, g.userData.fein); }
    if (!H.da && H.g.visible && (!pr?.kann || pr.steht(H.g))) { H.da = true; this._gruben(); }
  },
  /* ---- Netz: Stufen 2-4 liegen immer bereit, 0 und 1 in Plätzen, die mit der Kamera wandern */
  _netz(THREE) {
    const vz = (k) => { const n = N0 >> k; return (n + 1) * (n + 1) + 4 * (n + 1); }, iz = (k) => { const n = N0 >> k; return n * n * 6 + 4 * n * 6; }, nT = NTX * NTZ, plaetze = [12, 36];
    const rand = this._rand(THREE), nv = plaetze[0] * vz(0) + plaetze[1] * vz(1) + nT * (vz(2) + vz(3) + vz(4)) + rand.reduce((s, r) => s + r.attributes.position.count, 0) + 6000 /* Flicken um Gruben */, ni = plaetze[0] * iz(0) + plaetze[1] * iz(1) + nT * (iz(2) + iz(3) + iz(4)) + rand.reduce((s, r) => s + r.index.count, 0) + 8000;
    const mat = this.material = this._stoff(THREE);
    const m = this.mesh = new THREE.BatchedMesh(1024, nv, ni, mat); m.name = 'gelaende'; m.receiveShadow = true; m.castShadow = false; m.frustumCulled = false; m.renderOrder = .5; m.raycast = () => {}; m.matrixAutoUpdate = false; // nach Häusern (spart Füllrate), vor den Straßenbelägen (1, 2)
    // Vorlage je Stufe: Dreiecke gleich, nur die Punkte wechseln
    const vorl = []; for (let k = 0; k < STUFEN; k++) { const n = N0 >> k, z = n + 1, idx = [], e = z * z, v = n / 4; for (let b = 0; b < 16; b++) for (let j = (b >> 2) * v; j < ((b >> 2) + 1) * v; j++) for (let i = (b & 3) * v; i < ((b & 3) + 1) * v; i++) { const a = j * z + i; idx.push(a, a + z, a + 1, a + 1, a + z, a + z + 1); } // in 4 x 4 Stücken hintereinander, siehe _auswahl
      for (let i = 0; i < n; i++) { const kant = (a, b, A, B, f) => (f ? idx.push(a, b, A, b, B, A) : idx.push(a, A, b, b, A, B)); kant(i, i + 1, e + i, e + i + 1, true); kant(n * z + i, n * z + i + 1, e + z + i, e + z + i + 1, false); kant(i * z, (i + 1) * z, e + 2 * z + i, e + 2 * z + i + 1, false); kant(i * z + n, (i + 1) * z + n, e + 3 * z + i, e + 3 * z + i + 1, true); }
      const g = new THREE.BufferGeometry(), c = vz(k); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(c * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(c * 4), 4, true)); g.setAttribute('aM', new THREE.BufferAttribute(new Float32Array(c * 2), 2)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1)); g.boundingSphere = new THREE.Sphere(); g.boundingBox = new THREE.Box3(); vorl.push(g); }
    this.platz = [[], []]; this.kachel = [];
    for (let k = 0; k < 2; k++) for (let s = 0; s < plaetze[k]; s++) { const id = m.addGeometry(vorl[k]), q = m.getGeometryRangeAt(id); this.platz[k].push({ id, t: -1, v: q.vertexStart, i: q.indexStart }); }
    const M4 = new THREE.Matrix4();
    for (let t = 0; t < nT; t++) { const tx = t % NTX, tz = (t / NTX) | 0, geo = [-1, -1]; for (let k = 2; k < STUFEN; k++) { geo[k] = m.addGeometry(vorl[k]); this._fuelle(k, tx, tz, geo[k], m.getGeometryRangeAt(geo[k]).vertexStart); } const inst = m.addInstance(geo[4]); m.setMatrixAt(inst, M4); this.kachel.push({ geo, inst, ist: 4, x: X0 + tx * TILE, z: Z0 + tz * TILE, y0: this._mm[0], y1: this._mm[1], tx, tz, d: 0 }); }
    for (const r of rand) m.setMatrixAt(m.addInstance(m.addGeometry(r)), M4); m.customSort = this._auswahl(THREE);
    for (const a of Object.values(m.geometry.attributes)) { a.clearUpdateRanges(); a.setUsage(THREE.DynamicDrawUsage); } m.geometry.index.clearUpdateRanges(); m.updateMatrixWorld(true); this.ctx.scene.add(m); const graben = () => this._gruben(); this.ctx.bus.on('world:grube', graben); if (this.ctx.world.gruben?.length) graben();
  },
  /* ---- Gruben (world.grube): In der feinsten Stufe fallen die Felder weg, die den Umriss berühren, dafür zeichnet ein Flicken im selben Netz nur, was außerhalb liegt. Kein discard, kein zweiter Aufruf, alle anderen Kacheln bleiben, wie sie sind. */
  _gruben() {
    const m = this.mesh, { THREE, world } = this.ctx; for (const p of this.platz[0]) this._loch(p, null); for (const q of this.kachel) if (q.flick) { if (q.flick.geo != null) { m.deleteInstance(q.flick.inst); m.deleteGeometry(q.flick.geo); } q.flick = null; }
    const F = this.hof?.da ? world.fein : null, gruben = F ? world.gruben.filter((g) => !(g.bb[0] > F.x0 && g.bb[2] < F.x1 && g.bb[1] > F.z0 && g.bb[3] < F.z1)) : world.gruben; // im Schulhof schneidet das feine Netz die Grube selbst aus
    for (const f of flicken(THREE, world, this.hk[1], gruben)) { const q = this.kachel[f.tz * NTX + f.tx]; if (!q) continue; try { const geo = m.addGeometry(f.g), inst = m.addInstance(geo); m.setMatrixAt(inst, new THREE.Matrix4()); m.setVisibleAt(inst, q.ist === 0); q.flick = { geo, inst, felder: f.felder }; } catch (e) { console.warn('[gelände] kein Platz für die Grube', e); } }
    if (F) { const q = this.kachel[this.hof.t]; if (q.flick) q.flick.felder = [...new Set([...q.flick.felder, ...this.hof.felder])]; else q.flick = { felder: this.hof.felder }; }
    for (const p of this.platz[0]) if (p.t >= 0 && this.kachel[p.t].flick) this._loch(p, this.kachel[p.t].flick.felder);
  },
  /** Felder (i + j * 128) eines Platzes der feinsten Stufe leeren, vorher geleerte wieder füllen */
  _loch(p, felder) {
    if (!p.loch && !felder) return; const I = this.mesh.geometry.index, a = I.array, v = N0 / 4, z = N0 + 1, setze = (f, zu) => { const i = f % N0, j = f / N0 | 0, o = p.i + (((j / v | 0) * 4 + (i / v | 0)) * v * v + (j % v) * v + i % v) * 6, b = p.v + j * z + i; (zu ? [b, b, b, b, b, b] : [b, b + z, b + 1, b + 1, b + z, b + z + 1]).forEach((n, k) => { a[o + k] = n; }); I.addUpdateRange(o, 6); };
    for (const f of p.loch ?? []) setze(f, false); for (const f of felder ?? []) setze(f, true); p.loch = felder; I.needsUpdate = true;
  },
  _mm: [0, 0],
  /** Reihenfolge und Auswahl je Bild: von vorn nach hinten, ohne das, was Häuser verdecken (gfx/sicht.js); die zwei feinsten Stufen in Stücken von 128 m statt ganzer Kacheln */
  _auswahl(THREE) {
    const vorrat = [], neu = [], fr = new THREE.Frustum(), M = new THREE.Matrix4(), B = new THREE.Box3(), nT = this.kachel.length, E = TILE / 4, tief = (a, b) => a.z - b.z; let n = 0;
    const rein = (q, start, count) => { const s = vorrat[n] ??= { start: 0, count: 0, z: 0, index: 0 }; n++; s.start = start; s.count = count; s.z = q.z; s.index = q.index; neu.push(s); };
    return (liste, cam) => {
      liste.sort(tief); const S = this.ctx.sicht; if (!S?.offen || !S.an) return; n = neu.length = 0; fr.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), cam.coordinateSystem, cam.reversedDepth);
      for (const q of liste) {
        const k = this.kachel[q.index]; if (!k || q.index >= nT) { rein(q, q.start, q.count); continue; } const { x, z, y0, y1 } = k; if (S.verdeckt(x, y0, z, x + TILE, y1, z + TILE)) continue; if (k.ist > 1) { rein(q, q.start, q.count); continue; }
        const v = N0 >> k.ist >> 2, je = v * v * 6; let ab = -1; for (let b = 0; b <= 16; b++) { let da = false; if (b < 16) { const X = x + (b & 3) * E, Z = z + (b >> 2) * E; B.min.set(X, y0 - 3, Z); B.max.set(X + E, y1 + 1, Z + E); da = fr.intersectsBox(B) && !S.verdeckt(X, y0, Z, X + E, y1, Z + E); } if (da && ab < 0) ab = b; else if (!da && ab >= 0) { rein(q, q.start + ab * je, (b - ab) * je); ab = -1; } }
        rein(q, q.start + 16 * je, q.count - 16 * je); // Schürzen
      }
      liste.length = 0; for (const s of neu) liste.push(s);
    };
  },
  /** Punkte einer Kachel in ihren Platz schreiben (Stufe 0: ~1 ms) */
  _fuelle(k, tx, tz, id, start) {
    const m = this.mesh, P = m.geometry.attributes.position, NO = m.geometry.attributes.normal, AM = m.geometry.attributes.aM, p = P.array, no = NO.array, am = AM.array, h = this.ctx.world.h, n = N0 >> k, s = 1 << k, { a, w } = this.hk[k], g = this.hk[k + 1], i0 = tx * n, j0 = tz * n, z = n + 1; let v = start, lo = 1e9, hi = -1e9;
    const ox = X0 + tx * TILE, oz = Z0 + tz * TILE, dm = s * STEP;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++, v++) {
      const I = i0 + i, J = j0 + j, y = a[J * w + I]; let c = y; if (g) { const q = (J >> 1) * g.w + (I >> 1); c = I & 1 ? (J & 1 ? (g.a[q + 1] + g.a[q + g.w]) / 2 : (g.a[q] + g.a[q + 1]) / 2) : J & 1 ? (g.a[q] + g.a[q + g.w]) / 2 : g.a[q]; }
      p[v * 3] = ox + i * dm; p[v * 3 + 1] = y / 100; p[v * 3 + 2] = oz + j * dm; am[v * 2] = (c - y) / 100; am[v * 2 + 1] = k; if (y < lo) lo = y; if (y > hi) hi = y;
      const q = J * s * W + I * s, l = I > 0 ? 1 : 0, r = I * s < W - 1 ? 1 : 0, o = J > 0 ? W : 0, u = J * s < H - 1 ? W : 0, nx = (h[q - l] - h[q + r]) / ((l + r) * 400), nz = (h[q - o] - h[q + u]) / ((o + u) / W * 400), L = 127 / Math.sqrt(1 + nx * nx + nz * nz); no[v * 4] = nx * L; no[v * 4 + 1] = L; no[v * 4 + 2] = nz * L;
    }
    const tief = 1.5 + s * .9; for (let e = 0; e < 4; e++) for (let i = 0; i <= n; i++, v++) { const q = start + (e === 0 ? i : e === 1 ? n * z + i : e === 2 ? i * z : i * z + n); p[v * 3] = p[q * 3]; p[v * 3 + 1] = p[q * 3 + 1] - tief; p[v * 3 + 2] = p[q * 3 + 2]; am[v * 2] = am[q * 2]; am[v * 2 + 1] = k; no[v * 4 + 1] = 127; }
    const c = v - start; P.addUpdateRange(start * 3, c * 3); NO.addUpdateRange(start * 4, c * 4); AM.addUpdateRange(start * 2, c * 2); P.needsUpdate = NO.needsUpdate = AM.needsUpdate = true;
    lo = lo / 100 - tief; hi /= 100; this._mm[0] = lo; this._mm[1] = hi; const inf = m._geometryInfo[id], { Sphere, Box3 } = this.ctx.THREE; inf.boundingSphere ??= new Sphere(); inf.boundingBox ??= new Box3(); inf.boundingSphere.center.set(ox + 256, (lo + hi) / 2, oz + 256); inf.boundingSphere.radius = Math.hypot(256, 256, (hi - lo) / 2 + 3); inf.boundingBox.min.set(ox, lo - 3, oz); inf.boundingBox.max.set(ox + TILE, hi + 1, oz + TILE);
  },
  /** Welt jenseits des Kartenrands: gespiegelte Höhen, 64 m am Rand, nach außen gröber */
  _rand(THREE) {
    const g = this.hk[4], aus = [0, 64, 128, 256, 448, 704, 1088, 1664, 2560, 3840, 5760, 7600], S = STEP * 16, nx = (X1 - X0) / S, nz = (Z1 - Z0) / S, lv = this.lv;
    const hoehe = (x, z) => { let i = Math.round((x - X0) / S), j = Math.round((z - Z0) / S); i = Math.abs(i); j = Math.abs(j); i = nx - Math.abs(nx - i); j = nz - Math.abs(nz - j); i = Math.max(0, Math.min(nx, i)); j = Math.max(0, Math.min(nz, j)); const l = lv[j * 16 * W + i * 16], y = g.a[j * g.w + i], drau = x < X0 || x > X1 || z < Z0 || z > Z1; return (drau && l !== 32767 ? Math.max(y, l) : y) / 100; };
    this._aussen = { hoehe: (x, z) => hoehe(x, z), nass: (x, z) => { let i = Math.abs(Math.round((x - X0) / STEP)), j = Math.abs(Math.round((z - Z0) / STEP)); i = Math.min(W - 1, W - 1 - Math.abs(W - 1 - i)); j = Math.min(H - 1, H - 1 - Math.abs(H - 1 - j)); return i < 0 || j < 0 || lv[j * W + i] !== 32767; } };
    const innen = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n), li = aus.map((d) => X0 - d).reverse(), re = aus.map((d) => X1 + d), ob = aus.map((d) => Z0 - d).reverse(), un = aus.map((d) => Z1 + d);
    const teile = [[li, ob], [re, ob], [li, un], [re, un]]; for (let t = 0; t < 4; t++) { const x = innen(X0 + t * 2560, X0 + (t + 1) * 2560, 40); teile.push([x, ob], [x, un]); } for (let t = 0; t < 3; t++) { const z = innen(Z0 + t * 2560, Z0 + (t + 1) * 2560, 40); teile.push([li, z], [re, z]); }
    return teile.map(([xs, zs]) => { const w = xs.length, n = w * zs.length, p = new Float32Array(n * 3), no = new Int8Array(n * 4), am = new Float32Array(n * 2), idx = []; let v = 0; for (const z of zs) for (const x of xs) { p[v * 3] = x; p[v * 3 + 1] = hoehe(x, z); p[v * 3 + 2] = z; no[v * 4 + 1] = 127; am[v * 2 + 1] = 4; v++; }
      for (let j = 0; j + 1 < zs.length; j++) for (let i = 0; i + 1 < w; i++) { const a = j * w + i; idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
      const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(p, 3)); q.setAttribute('normal', new THREE.BufferAttribute(no, 4, true)); q.setAttribute('aM', new THREE.BufferAttribute(am, 2)); q.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1)); q.computeBoundingSphere(); q.computeBoundingBox(); return q; });
  },

  /** Stufen wählen und höchstens `ms` lang fehlende Kacheln bauen. true = es fehlt noch etwas */
  _stufen(c, ms) {
    const r = this.guete.r, m = this.mesh, fehlt = [];
    for (let t = 0; t < this.kachel.length; t++) { const q = this.kachel[t], dx = Math.max(q.x - c.x, 0, c.x - q.x - TILE), dz = Math.max(q.z - c.z, 0, c.z - q.z - TILE), dy = Math.max(q.y0 - c.y, 0, c.y - q.y1); q.d = Math.sqrt(dx * dx + dz * dz + dy * dy); let k = 0; while (k < 4 && q.d >= r[k]) k++; q.soll = k; if (k < 2 && q.geo[k] < 0) fehlt.push(t); }
    if (fehlt.length) { fehlt.sort((a, b) => this.kachel[a].soll - this.kachel[b].soll || this.kachel[a].d - this.kachel[b].d); const t0 = performance.now(); let n = 0;
      for (const t of fehlt) { if (n && performance.now() - t0 > ms) break; const q = this.kachel[t], k = q.soll; let best = null, bd = -1; for (const p of this.platz[k]) { if (p.t < 0) { best = p; break; } const o = this.kachel[p.t]; if (o.soll !== k && o.ist !== k && o.d > bd) { bd = o.d; best = p; } } if (!best) { n++; continue; } if (best.t >= 0) this.kachel[best.t].geo[k] = -1; best.t = t; q.geo[k] = best.id; this._fuelle(k, q.tx, q.tz, best.id, best.v); if (k === 0 && (best.loch || q.flick)) this._loch(best, q.flick?.felder ?? null); q.frisch = true; n++; } }
    for (const q of this.kachel) { let k = q.soll; if (q.geo[k] < 0) k = q.geo[q.ist] >= 0 && q.ist < 2 ? q.ist : k === 0 && q.geo[1] >= 0 ? 1 : 2; if (k !== q.ist || q.frisch) { q.ist = k; q.frisch = false; m.setGeometryIdAt(q.inst, q.geo[k]); if (q.flick?.geo != null) m.setVisibleAt(q.flick.inst, k === 0); } }
    return fehlt.length > 0 && this.kachel.some((q) => q.soll < 2 && q.geo[q.soll] < 0);
  },

  /* ---- Halme: Zellen von 5 m wandern mit der Kamera, ein Zeichenaufruf */
  _halme(THREE) {
    const { halme: M, ring: R } = this.guete, n = R * R * M, B = 9, pos = [], nor = [], idx = []; let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let b = 0; b < B; b++) { const w = rnd() * 6.283, r = .015 + rnd() * .13, a = rnd() * 6.283, x = Math.cos(a) * r, z = Math.sin(a) * r, br = .0065 + rnd() * .0045, k = .08 + rnd() * .26, hh = .45 + rnd() * .55, v = pos.length / 3; for (const [t, q] of [[0, 1], [0, -1], [1, 0]]) { pos.push(x + Math.cos(a) * k * t + Math.cos(w) * br * q, t * hh, z + Math.sin(a) * k * t + Math.sin(w) * br * q); nor.push(0, t, 0); } idx.push(v, v + 1, v + 2); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); this.halmD = new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(-9999), 4); this.halmD.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aI', this.halmD); g.instanceCount = 0;
    const u = this.hu = { uZeit: { value: 0 }, uWind: { value: new THREE.Vector2(1, .4) }, uSpieler: { value: new THREE.Vector3() }, uHH: { value: KL.map((k) => k[10]) }, uWeit: { value: R * 2.5 - 2 } };
    const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    mat.onBeforeCompile = (q) => { Object.assign(q.uniforms, this.u, u); const kopf = 'varying vec3 vF;\n';
      q.vertexShader = q.vertexShader.replace('#include <common>', `#include <common>\n${kopf}attribute vec4 aI; uniform vec4 welt[ 8 ]; uniform float uZeit, uHH[14], uWeit; uniform vec2 uWind; uniform vec3 uSpieler;\n${BODEN_GLSL}`)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 1., 0.);')
        .replace('#include <begin_vertex>', /* glsl */`int kl = int(floor(aI.w)); float zu = fract(aI.w), D = distance(cameraPosition.xz, aI.xz), an = 1. - smoothstep(uWeit*.55, uWeit, D + zu*uWeit*.35); float t = normal.y, fh = 1.; vec4 fe = vec4(-1.); if (kl == 1) { if (welt[4].z > .01) fh = 0.; else { fe = schlag(aI.xz); fh = fe.y < 2. ? .8 : tab(int(fe.x), 5).x; } } float hh = uHH[clamp(kl, 0, 13)]*fh*(.55 + .85*fract(zu*37.3))*an; if (welt[4].z > .01) hh *= .62; if (hh > .004) hh *= .45 + 1.25*smoothstep(.3, .75, textureLod(uDetail, vec3(aI.xz*.043, 8.), 0.).z); if (aI.y < -500. || kl > 13) hh = 0.;
          float w = zu*6.2832*13., cw = cos(w), sw = sin(w); vec3 p = position; float sp = min(1., hh*7.); p.xz = mat2(cw, sw, -sw, cw)*p.xz*(sp*vec2(.7 + .5*zu)); p.xz *= mix(1., min(1., hh*3.2), t); p.y *= hh; vec3 transformed = p + aI.xyz;
          float bo = sin(dot(aI.xz, uWind)*.35 - uZeit*2.1)*.5 + .5, zi = sin(uZeit*5.3 + zu*40. + aI.x)*.25; transformed.xz += uWind*(bo + zi)*t*t*hh*.42; vec2 v = aI.xz - uSpieler.xz; float dr = max(0., 1. - length(v)/.75)*step(abs(uSpieler.y - aI.y), 1.); transformed.xz += normalize(v + 1e-3)*dr*t*hh*.9; transformed.y -= dr*t*hh*.7;
          if (hh < .004) transformed = vec3(0., -9999., 0.);
          vF = vec3(0.); if (hh > .004) { const vec2 G = vec2(10240., 7680.); vec3 f = tonung(textureLod(uOrtho, (aI.xz - WELT0)/G, 2.6).rgb); vec4 a = textureLod(uDetail, vec3(aI.xz*.019, ${RAUSCH}.), 0.), b = textureLod(uDetail, vec3(aI.xz*.0041 + .3, ${RAUSCH}.), 0.); int k = kl == 1 ? 0 : clamp(kl, 0, 13); float vv = clamp(.5 + tab(k, 1).w*((b.x - .5)*1.1 + (a.z - .5)*.8) + (fract(zu*91.7) - .5)*.7, 0., 1.); vF = mix(k == 2 ? mix(tab(13, 2).rgb, tab(2, 3).rgb, vv) : mix(tab(k, 2).rgb, tab(k, 3).rgb, vv), f*vec3(.9, 1.03, .84), tab(k, 0).z)*(.9 + .2*b.z)*mix(.62, 1.16 + .3*fract(zu*53.1), t); if (kl == 1 && fe.y >= 2.) vF = tab(int(fe.x), 4).rgb*(.86 + .28*fe.w)*mix(.6, 1.25 + .35*fract(zu*53.1), t); }`);
      q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\n' + kopf).replace('#include <map_fragment>', 'diffuseColor.rgb = vF; if (welt[4].z > .01) { diffuseColor.rgb = vec3(dot(vF, vec3(.4, .5, .1)))*vec3(1.35, 1.12, .78); weltDecke = .5; }').replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal), nonPerturbedNormal = normal;'); };
    const m = this.halme = new THREE.Mesh(g, mat); m.name = 'halme'; m.frustumCulled = false; m.receiveShadow = true; m.raycast = () => {}; this.ctx.scene.add(m);
    this.halmM = M; this.halmR = R; this.halmZ = new Float64Array(R * R).fill(NaN); this.halmV = new Float32Array(n * 4); this.halmN = new Uint16Array(R * R); this.halmO = new Array(R * R * 2).fill(0); // je Platz: Zelle, Vorrat, Zahl, Mitte
    this.halmF = { f: new THREE.Frustum(), k: new THREE.PerspectiveCamera(), m: new THREE.Matrix4(), s: new THREE.Sphere(new THREE.Vector3(), 4.6), d: new THREE.Vector3(), alt: new THREE.Vector3(), ort: new THREE.Vector3(1e9, 0, 0) };
  },
  /** Zellen in einem Quadrat neu bepflanzen (dort stehen jetzt Häuser) */
  _halmeNeu(x0, z0, s) { const O = this.halmO; if (O) for (let i = 0; i < this.halmZ.length; i++) if (O[i * 2] > x0 - 5 && O[i * 2] < x0 + s + 5 && O[i * 2 + 1] > z0 - 5 && O[i * 2 + 1] < z0 + s + 5) this.halmZ[i] = NaN; },
  /** Eine 5-m-Zelle neu bepflanzen: nur Grasklassen, nicht auf Straßen, Gebäuden, Wasser und nicht in die Büschel und Blumen aus vegetation-ground.js. false = die stehen dort noch nicht */
  _pflanze(slot, cx, cz) {
    const w = this.ctx.world, M = this.halmM, d = this.halmV, S = 5, x0 = cx * S, z0 = cz * S, kanten = [], bu = this.ctx.vegetation?.ground?.bueschel?.(x0, z0, S); if (bu === null) return false; let q = slot * M * 4; let s = ((cx * 73856093 ^ cz * 19349663) & 0x7fffffff) % 2147483646 + 1; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    w.roads?.nearest(x0 + 2.5, z0 + 2.5, 12, (e) => { if (!e.br && !(e.tu && e.y)) kanten.push(e); return false; });
    const seg = []; for (const e of kanten) { const r = e.w / 2 + (e.sw ? 2.1 : .25), p = e.p; for (let k = 2; k < p.length; k += 2) if (Math.max(p[k], p[k - 2]) > x0 - r && Math.min(p[k], p[k - 2]) < x0 + S + r && Math.max(p[k + 1], p[k - 1]) > z0 - r && Math.min(p[k + 1], p[k - 1]) < z0 + S + r) seg.push(p[k - 2], p[k - 1], p[k] - p[k - 2], p[k + 1] - p[k - 1], r * r); }
    for (let i = 0; i < M; i++) {
      const x = x0 + rnd() * S, z = z0 + rnd() * S, z1 = rnd(), zu = rnd(), k = w.classAt(x, z); if (!KL[k]?.[10] || k === 2 && z1 > .4) continue; let frei = true; if (bu) for (let e = 0; e < bu.length && frei; e += 3) frei = (x - bu[e]) ** 2 + (z - bu[e + 1]) ** 2 > bu[e + 2]; if (!frei) continue;
      for (let e = 0; e < seg.length && frei; e += 5) { const a = seg[e + 2], b = seg[e + 3], t = Math.max(0, Math.min(1, ((x - seg[e]) * a + (z - seg[e + 1]) * b) / (a * a + b * b || 1))), dx = x - seg[e] - a * t, dz = z - seg[e + 1] - b * t; frei = dx * dx + dz * dz > seg[e + 4]; } if (!frei) continue;
      const g = w.ground(x, z); if (g.collider && !['bridge'].includes(g.kind)) continue; const y = w.height(x, z); if (g.kind === 'bridge' && g.y - y < .7) continue; /* flache Brückendecks */ const l = this.lv[Math.round((z - Z0) / STEP) * W + Math.round((x - X0) / STEP)]; if (l !== 32767 && y < l / 100 + .12) continue;
      d[q] = x; d[q + 1] = y - .01; d[q + 2] = z; d[q + 3] = k + Math.min(.999, zu); q += 4;
    }
    this.halmN[slot] = q / 4 - slot * M; this.halmO[slot * 2] = x0 + 2.5; this.halmO[slot * 2 + 1] = z0 + 2.5; return true;
  },
  _wiese(c, ctx) {
    const m = this.halme; if (!m || !this.guete.halme) return; const R = this.halmR, hoch = c.y - ctx.world.height(c.x, c.z); m.visible = hoch < 45 && U.snow.value < .6; if (!m.visible) return; // unter dem Schnee sieht man die kurzen Halme nicht
    const F = this.halmF, S = 5, weit = this.hu.uWeit.value, ci = Math.floor(c.x / S - R / 2 + .5), cj = Math.floor(c.z / S - R / 2 + .5), offen = this.halmL ??= []; offen.length = 0; let neu = false;
    for (let j = 0; j < R; j++) for (let i = 0; i < R; i++) { const x = ci + i, z = cj + j, s = ((z % R) + R) % R * R + ((x % R) + R) % R, k = x * 65536 + z; if (this.halmZ[s] === k) continue; const dx = Math.max(0, Math.abs(x * S + 2.5 - c.x) - 2.5), dz = Math.max(0, Math.abs(z * S + 2.5 - c.z) - 2.5), d = dx * dx + dz * dz; if (d < (weit + 3) ** 2) offen.push([d, s, x, z, k]); }
    if (offen.length) { offen.sort((a, b) => a[0] - b[0]); const t0 = performance.now(), ms = takt.zeit(ctx, 'halme', 1); if (ms) for (const [, s, x, z, k] of offen) { if (this._pflanze(s, x, z)) { this.halmZ[s] = k; neu = true; } if (performance.now() - t0 > ms) break; } takt.nimm(ctx, performance.now() - t0); }
    // gezeichnet wird nur, was wächst, in Reichweite und im Bild steht
    ctx.camera.getWorldDirection(F.d); if (neu || F.ort.distanceToSquared(c) > 1.4 || F.d.dot(F.alt) < .9976) {
      F.ort.copy(c); F.alt.copy(F.d); const K = F.k, cam = ctx.camera; K.copy(cam, false); K.fov = Math.min(150, cam.fov + 12); K.aspect = cam.aspect * 1.12; K.near = .1; K.far = 60; K.updateProjectionMatrix(); F.f.setFromProjectionMatrix(F.m.multiplyMatrices(K.projectionMatrix, F.m.copy(cam.matrixWorld).invert())); let n = 0; const D = this.halmD.array, V = this.halmV, M = this.halmM;
      for (let s = 0; s < R * R; s++) { const k = this.halmN[s]; if (!k) continue; const x = this.halmO[s * 2], z = this.halmO[s * 2 + 1]; if ((x - c.x) ** 2 + (z - c.z) ** 2 > (weit + 4.8) ** 2) continue; F.s.center.set(x, V[s * M * 4 + 1], z); if (!F.f.intersectsSphere(F.s)) continue; D.set(V.subarray(s * M * 4, (s * M + k) * 4), n * 4); n += k; }
      this.halmD.clearUpdateRanges(); if (n) { this.halmD.addUpdateRange(0, n * 4); this.halmD.needsUpdate = true; } m.geometry.instanceCount = n; } if (!m.geometry.instanceCount) { m.visible = false; return; }
    const u = this.hu, w = ctx.sky?.wind ?? { x: U.wind.value.x, z: U.wind.value.y }, p = ctx.player?.pos; u.uZeit.value = ctx.time.now; const wx = w.x ?? .8, wz = w.z ?? .4, l = Math.hypot(wx, wz) || 1, st = Math.min(1.5, .55 + l * .12); u.uWind.value.set(wx / l * st, wz / l * st); if (p) u.uSpieler.value.copy(p);
  },

  late(dt, ctx) {
    const c = ctx.camera.position; if (!Number.isFinite(c.x)) return;
    if (this.offen || !this.alt || this.alt.distanceToSquared(c) > 36) { const ms = takt.zeit(ctx, 'gelaende', 3), t0 = performance.now(); if (ms) { (this.alt ??= new ctx.THREE.Vector3()).copy(c); this.offen = this._stufen(c, ms); takt.nimm(ctx, performance.now() - t0); } }
    if (this.hof) this._hof(c);
    this._wiese(c, ctx);
  },
};
