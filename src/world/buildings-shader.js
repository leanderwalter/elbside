// Ein Material für alle Häuser: Fassaden, Dächer und Kleinteile entstehen im Shader aus wenigen Angaben je Wand (Format: buildings-build.js).
import * as THREE from 'three';

export const U = { uNoise: { value: null }, uGlyph: { value: null }, uNight: { value: 0 }, uLit: { value: .4 }, uShop: { value: 1 }, uHor: { value: new THREE.Color('#a9c9e0') }, uZen: { value: new THREE.Color('#5f8fc0') }, uAmb: { value: 1 }, uSnow: { value: 0 }, uWet: { value: 0 }, uAdvent: { value: 0 } /* Winteredition: Sterne und Lichterbögen in den Fenstern, setzt weihnachtsstadt.js */, uFade: { value: new THREE.Vector2(260, 310) } };

const VERT_HEAD = /* glsl */`
attribute vec4 aP, aN, aU, aM, aC;
varying vec4 bF, bM, bC, bW, bX; varying vec4 bP; varying vec4 bN;
`;
const VERT = /* glsl */`
{
  bP = vec4((modelMatrix * vec4(transformed, 1.)).xyz, aP.w * .01); bN = vec4(mat3(modelMatrix) * aN.xyz, aN.w * 31.75); bF = aU * .01; bM = aM;
  vec3 k = aC.rgb; bC = vec4(k * (k * (k * .305306011 + .682171111) + .012522878), aC.a);
  float s = aC.a, s1 = fract(s * 7.13 + .17), s2 = fract(s * 13.7 + .41), s3 = fract(s * 29.3 + .77), id = aM.x, L = bF.z, H = bF.w, sh = H / max(1., mod(aM.w, 2.) > .5 ? mod(aM.y, 32.) : aM.y), nc = max(1., aM.z);
  // Fensterbreite, -höhe, Brüstung, Fasche | Bogen, Sprossen quer, Sprossen hoch, Rahmen
  vec4 w = vec4(1.1, 1.3, .95, 0.), x = vec4(0., 1., 0., .055);
  if (id < .5) { w = vec4(1. + .55 * s1, 1.25 + .15 * s2, .9, s3 < .35 ? .1 : 0.); x.y = s1 > .3 ? 1. : 0.; }
  else if (id < 1.5) { w = vec4(1.08, 1.85, .8, .15); x = vec4(s2 < .4 ? .15 : 0., 1., 1., .06); }
  else if (id < 2.5) { w = vec4(1.6, 1.4, .9, 0.); }
  else if (id < 3.5) { w = vec4(.98, 1.5, .8, s2 < .8 ? .11 : 0.); x = vec4(s3 < .25 ? .1 : 0., 1., s1 < .65 ? 2. : 1., .055); }
  else if (id < 5.5) { w = vec4(1.75, 1.85, .85, s1 < .5 ? .1 : 0.); x = vec4(0., 2., 1., .06); }
  else if (id < 6.5) { w = vec4(1.35, sh * .55, sh * .24, .17); x = vec4(1., 2., 6., .04); }
  else if (id < 8.5) { w = vec4(2.2, .9, max(1.6, sh - 1.7), 0.); }
  else if (id < 9.5) { w = vec4(2.6, 2.5, 1.1, 0.); x = vec4(.22, 5., 5., .045); }
  else if (id < 11.5) { w = vec4(1.35 + .3 * s1, 1.4, .9, s3 < .3 ? .1 : 0.); }
  else if (id < 14.5) { w = vec4(L / nc - .4, H - .36, .18, 0.); }
  w.y = min(w.y, sh - w.z - .3); if (w.y < .7) { w.z = max(.2, sh - 1.2); w.y = max(.5, sh - w.z - .3); }
  w.x = min(w.x, (L - .6) / nc - .34); bW = w; bX = x;
}
`;
const HEAD = /* glsl */`
uniform sampler2D uNoise, uGlyph; uniform float uNight, uLit, uShop, uAmb, uSnow, uWet, uAdvent; uniform vec3 uHor, uZen; uniform vec2 uFade;
varying vec4 bF, bM, bC, bW, bX; varying vec4 bP; varying vec4 bN;
vec3 bE = vec3(0.), bT, bB; float bR = .92, bMt = 0.; vec2 bG = vec2(0.);
float h1(float p) { p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float ln(float x, float w, float p) { return clamp((w - abs(x)) / p + .5, 0., 1.) * min(1., 2. * w / p); }   // Strich |x|<w, sauber gefiltert
float ins(float d, float p) { return clamp(.5 - d / p, 0., 1.); }                                           // innen bei d<0
vec3 pick(float r, vec3 a, vec3 b, vec3 c, vec3 d) { return r < .25 ? a : r < .5 ? b : r < .75 ? c : d; }
vec3 bSky(vec3 r, float k) { // gespiegelter Himmel, darunter die Häuserzeile gegenüber
  vec3 s = mix(uHor, uZen, clamp(sqrt(max(r.y, 0.)) * 1.15, 0., 1.)); float a = atan(r.z, r.x) * 5.1 + k * 1.7, i = floor(a), h = .15 + .24 * h1(i + 11.) + .07 * (1. - 2. * abs(a - i - .5)) * step(.4, h1(i + 5.));
  vec3 g = uHor * pick(h1(i + 3.), vec3(.24, .205, .165), vec3(.19, .19, .175), vec3(.27, .235, .19), vec3(.125, .15, .10)); g *= .82 + .18 * smoothstep(-.3, h, r.y); return mix(g, s, smoothstep(h - .025, h + .025, r.y));
}
#ifndef FAR
vec3 bAdvent(vec2 p, vec2 w, float s, float r, float pm, inout float dunkel) { // Fensterschmuck: Lichterbogen mit sieben Kerzen oder Papierstern; p ab Mitte der Fensterbank, w Fenstergröße. Ein Drittel der Häuser macht nicht mit
  float a = fract(r * 63.7 + s * 5.1); if (h1(s * 47. + 3.) > .68 || w.x < .7 || w.y < .9) return vec3(0.);
  if (a < .4) { float R = min(.4, w.x * .37); vec2 d = vec2(p.x, p.y - .07); float l = length(d), t = (floor(atan(max(d.y, 0.), d.x) / 3.14159 * 6.999) + .5) / 7. * 3.14159, q = length(d - R * vec2(cos(t), sin(t)));
    dunkel = max(ln(l - R * .84, .016, pm) * step(0., d.y), ins(max(abs(p.x) - R - .06, abs(p.y - .045) - .035), pm)); return vec3(1., .64, .28) * uAdvent * (3.4 * ins(q - .02, max(pm, .014)) * min(1., .034 / pm) + .5 * exp(-q * q * 240.) + .3 * exp(-l * l * 8.)); }
  if (a < .6) { vec2 d = p - vec2(0., w.y * .6); float l = length(d), z = abs(fract(atan(d.y, d.x) * 1.27324 + .5) - .5) * 2., R = .22; vec3 c = pick(fract(a * 91.), vec3(1., .74, .34), vec3(1., .82, .5), vec3(1., .26, .12), vec3(1., .74, .34)); return c * uAdvent * (ins(l - mix(R, R * .4, z), pm) * (1. + 1.7 * max(0., 1. - l / R)) + .24 * exp(-l * l * 14.)); }
  return vec3(0.);
}
vec3 bunt(float t) { return .40 + .20 * cos(6.2832 * (t + vec3(0., .33, .67))); }
vec3 bRoom(vec2 p, vec2 c, vec3 d, float r, float lit, float shop) { // Zimmer hinter dem Fenster: Strahl gegen Kasten
  vec3 b = vec3(c.x * .5, c.y * .5 - .12, shop > .5 ? 5. : 3.4), o = vec3(p.x, p.y - c.y * .5, 0.); d = mix(vec3(1e-4), d, step(1e-4, abs(d)));
  vec3 t = vec3((sign(d.xy) * b.xy - o.xy) / d.xy, b.z / d.z); float m = min(t.x, min(t.y, t.z)); vec3 q = o + d * m, a;
  vec3 wa = pick(r, vec3(.72, .66, .54), vec3(.62, .66, .62), vec3(.70, .56, .46), vec3(.74, .73, .70));
  if (shop > 1.5 && m != t.y) { float X = m == t.z ? q.x : q.z + 7., y = q.y + b.y; a = wa; // Kleiderstangen, Bilder, Regale nur für Waren und Backwaren
    if (shop < 2.5) { float w = floor(X * 11.), h = h1(w + r * 53.); a = mix(a * .85, bunt(h1(w * 1.7 + r * 9.)) * (.7 + .3 * abs(sin(X * 34.6))), step(.75 + .35 * h, y) * step(y, 1.55)); a = mix(a, vec3(.12), step(abs(y - 1.6), .025)); }
    else if (shop < 3.5) { float f = fract(y * 2.4), w = floor(X * 4.3), e = h2(vec2(w, floor(y * 2.4))); vec2 z = vec2((fract(X * 4.3) - .5) / 4.3, (f - .3) / 2.4); a = mix(vec3(.42, .30, .19) * mix(.6, 1., step(.1, f)), vec3(.62, .38, .16) * (.6 + .6 * e), step(length(z * vec2(1., 1.5)), .1)); a = mix(a, wa, step(2.1, y)); }
    else if (shop < 4.5) { vec2 z = vec2((fract(X * .62) - .5) / .62, y - 1.55); float e = h1(floor(X * .62) + r * 31.); a = mix(a, vec3(.16, .11, .07), step(abs(z.x), .36) * step(abs(z.y), .27)); a = mix(a, bunt(e) * .8, step(abs(z.x), .31) * step(abs(z.y), .22)); a = mix(a * vec3(.55, .42, .32), a, step(.95, y)); }
    else { a = mix(vec3(.24, .36, .2), a, step(.9 + .5 * h1(floor(X * 6.) + r * 17.), y)); } }
  else if (shop > .5 && m != t.y) { float X = m == t.z ? q.x : q.z + 7., y = q.y + b.y, f = fract(y * 2.1), w = floor(X * 3.7), j = floor(y * 2.1); vec3 g = .16 + .42 * vec3(h2(vec2(w, j)), h2(vec2(w + 31., j)), h2(vec2(w + 7., j + 9.))); a = mix(wa * .8, mix(vec3(.20, .15, .10), mix(vec3(dot(g, vec3(.37, .34, .27))), g, .4), step(.14, f) * step(fract(X * 3.7), .9) * step(f, .5 + .4 * h2(vec2(w, j + 3.)))), step(y, r < .3 ? .95 : r < .65 ? 1.45 : 1.9) * step(m == t.z ? .0 : .45, h1(r * 77.))); }
  else if (m == t.z) { a = wa; float g = h1(floor(r * 97.)); { a = mix(a, vec3(.22, .16, .12), step(abs(q.x - (g - .5) * b.x), .42) * step(q.y, b.y - .55)); a = mix(a, vec3(g, .4, .35) * .7, step(abs(q.x + (g - .3) * b.x), .3) * step(abs(q.y - .15), .22)); } }
  else if (m == t.x) a = wa * .82; else a = q.y > 0. ? vec3(.8) : vec3(.36, .26, .18);
  float z = q.z / b.z; vec3 day = a * uHor * uAmb * (.24 * exp(-z * 2.2) + .025);
  vec3 lamp = vec3(0., b.y - .35, b.z * .5); float dl = length(q - lamp); vec3 warm = shop > .5 ? vec3(1., .88, .72) : h1(r * 53.) < .12 ? vec3(.55, .7, 1.) : mix(vec3(1., .73, .44), vec3(1., .86, .66), h1(r * 31.));
  return day + a * warm * lit * (.35 + 1.5 / (1. + dl * dl * .9));
}
/** Auslage dicht hinter dem Glas (flache Bilder auf einer Ebene 60 cm dahinter): q ab Mitte des Fensterfelds, y ab Boden; w = Deckung */
vec3 bAuslage(vec2 q, float art, float r, float pm, out float w) {
  vec3 c = vec3(0.); w = 0.; float o = ins(q.y - .62, pm); vec3 pod = mix(vec3(.50, .44, .36), vec3(.62, .61, .58), step(.5, fract(r * 7.7))) * mix(.45, 1., ins(.585 - q.y, pm));
  if (art < 1.5) { float i = floor(q.x / .42), e = h1(i * 3.1 + r * 91.), f = (fract(q.x / .42) - .5) * .42, h = .16 + .42 * e; w = ins(max(abs(f) - .13 - .05 * fract(e * 13.), q.y - .62 - h), pm); c = bunt(e * 5.3) * (.8 + .4 * step(fract((q.y - .62) / h * 2.), .5)); c = mix(c, vec3(.72, .70, .64), ins(max(abs(f) - .07, abs(q.y - .62 - h * .5) - .05), pm)); }
  else if (art < 2.5) { float i = floor(q.x / .92), e = h1(i * 5.7 + r * 73.), f = abs((fract(q.x / .92) - .5) * .92), y = q.y; o = 0.; float k = ins(max(f - mix(.13, .21, smoothstep(1.05, 1.46, y)), max(y - 1.53, 1.02 - y)), pm), b = ins(max(e < .5 ? f - mix(.27, .13, smoothstep(.5, 1.05, y)) : abs(f - .08) - .065, max(y - 1.04, .1 - y)), pm), kopf = ins(length(vec2(f, (y - 1.72) * .8)) - .085, pm), hals = ins(max(f - .04, max(y - 1.65, 1.5 - y)), pm); w = max(max(k, b), max(kopf, hals)); c = mix(vec3(.66, .62, .56), bunt(e * 7.1), k); c = mix(c, bunt(e * 3.3 + .4) * .8, b * (1. - k)); }
  else if (art < 3.5) { float y = q.y - .62, z = floor(y / .3), i = floor(q.x / .27 + z * .5), e = h2(vec2(i, z + r * 31.)); vec2 f = vec2((fract(q.x / .27 + z * .5) - .5) * .27, y - z * .3 - .075); float in3 = step(0., y) * step(y, .9); w = in3 * max(ins(length(f * vec2(1., 1.5)) - .085 - .025 * e, pm), ln(f.y + .075, .012, pm)); c = mix(vec3(.70, .44, .17), vec3(.40, .20, .08), e) * (1.05 - 2. * abs(f.y)); c = mix(c, vec3(.55), ln(f.y + .075, .012, pm)); }
  else if (art < 4.5) { float i = floor(q.x / 1.5), e = h1(i + r * 13.), f = (fract(q.x / 1.5) - .5) * 1.5, y = q.y; o = 0.; float ti = max(ins(max(abs(f) - .38, abs(y - .75) - .02), pm), ins(max(abs(f) - .025, y - .75), pm)), st = max(ins(max(abs(abs(f) - .6) - .02, max(y - .92, .1 - y)), pm), ins(max(abs(abs(f) - .5) - .12, abs(y - .47) - .02), pm)), la = ins(max(abs(f) - .17 + max(0., y - 2.02) * .9, abs(y - 2.1) - .09), pm), va = ins(length(vec2(f - .08, (y - .87))) - .06, pm); w = max(max(ti, st), max(la, va)); c = mix(vec3(.26, .16, .09), bunt(e), va); c = mix(c, vec3(.85, .62, .34), la); }
  else { float i = floor(q.x / .34), e = h1(i * 2.3 + r * 57.), f = (fract(q.x / .34) - .5) * .34, y = q.y - .62, h = .30 + .16 * e, ko = ins(length(vec2(f, y - h)) - .15, pm), bl = step(.45, h2(floor(vec2(q.x, q.y) * 26.) + r)), topf = ins(max(abs(f) - .08 - y * .15, max(y - .2, -y)), pm); w = max(ko, topf); c = mix(vec3(.12, .24, .08), mix(bunt(e * 9.), vec3(.8, .72, .62), step(.8, e)) * 1.25, bl); c = mix(c, vec3(.36, .37, .38), topf * (1. - ko)); }
  c = mix(c, pod, o); w = max(w, o); return c;
}
#endif
`;
const BODY = /* glsl */`
{
  float dist = length(cameraPosition - bP.xyz);
#ifdef DETAIL
  { float f = (dist - uFade.x) / (uFade.y - uFade.x); if (f > 0. && f > fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard; }
#endif
  vec3 N = normalize(bN.xyz), V = (cameraPosition - bP.xyz) / dist, c = bC.rgb; float hl = length(N.xz), id = floor(bM.x + .5), s = floor(bC.a * 255. + .5) / 255., u = bF.x, v = bF.y, L = floor(bF.z * 100. + .5) * .01, H = floor(bF.w * 100. + .5) * .01;
  bT = hl > .02 ? vec3(N.z, 0., -N.x) / hl : vec3(1., 0., 0.); bB = cross(N, bT);
  vec3 vt = vec3(dot(V, bT), dot(V, bB), max(dot(V, N), .05)); vec2 px = max(fwidth(bF.xy) * .8, vec2(1e-4)); float pm = max(px.x, px.y);
  float s1 = fract(s * 7.13 + .17), s2 = fract(s * 13.7 + .41), s3 = fract(s * 29.3 + .77), s4 = fract(s * 41.9 + .13), micro = 1. - smoothstep(12., 48., dist);
  float fl = floor(bM.w + .5), fin = floor(fl / 64.), rise = bN.w;
  vec4 n0 = texture2D(uNoise, vec2(u + L * 3.7 + s * 91., v) * .083), n1 = texture2D(uNoise, vec2(u + s * 17., v) * .71);
  if (id < 19.5) {
    // ---------- Wand
    bool plain = id > 9.5 && id < 10.5; float shop = mod(fl, 2.), art = shop > .5 ? floor((bM.y + .5) / 32.) : 0., n = max(1., floor(bM.y + .5) - 32. * art), nc = floor(bM.z + .5), sh = H / n, stuck = mod(floor(fl / 16.), 2.), fach = mod(floor(fl / 32.), 2.), gate = mod(floor(fl / 8.), 2.), face = plain ? 0. : 1.; vec3 base = c;
    // Putzkorn aus g und a: b sind senkrechte Fahnen, als Relief sähe Putz im Streiflicht wie Holz aus
    if (fin < .5) { c *= .93 + .14 * n0.r; c *= mix(1., .955 + .09 * n1.g, micro); bG += (n1.ga - .5) * .2 * micro; }
    else if (fin < 1.5) { // Ziegel 25 x 7,7 cm
      float row = floor(v / .077), x = u / .25 + mod(row, 2.) * .5, k = 1. - smoothstep(.12, .42, pm / .077), r = h2(vec2(floor(x), row)); float mo = max(ln(fract(x) - .5 - sign(fract(x) - .5) * .5, .022, px.x / .25), ln(fract(v / .077) - .5 - sign(fract(v / .077) - .5) * .5, .075, px.y / .077));
      c *= mix(.94, .78 + .42 * r, k) * (.88 + .24 * n0.r); c = mix(c, vec3(.52, .48, .42), mix(.16, mo * .75, k)); bG.y += k * micro * (fract(v / .077) - .5) * .25;
    } else if (fin < 2.5) { float k = 1. - smoothstep(.06, .2, px.x), q = sin(u * 20.94); bG.x += k * q * .55; c *= 1. - .12 * k * (.5 + .5 * cos(u * 20.94)); c *= .96 + .08 * n0.r; bR = .55; bMt = .25; c *= 1. - .25 * ln(fract(v / 3.1 + .5) - .5, .006, px.y / 3.1); }
    else { float b = u / .15, k = 1. - smoothstep(.04, .13, px.x); c *= mix(.95, .8 + .35 * h1(floor(b)), k); c *= 1. - .5 * k * ln(fract(b) - .5 - sign(fract(b) - .5) * .5, .05, px.x / .15); c *= .85 + .3 * texture2D(uNoise, vec2(u * 2.3, v * .13)).g; }
    // Schmutz, Regenfahnen, Schatten unter der Traufe
    if (face > .5) { float top = rise > .1 ? 1. : smoothstep(-.1, 1.1, H - v); c *= mix(.80, 1., top); c *= mix(vec3(.70, .69, .66), vec3(1.), smoothstep(-.4, 1.7, v + (n0.g - .5) * 1.6)); c *= 1. - .16 * smoothstep(.52, .85, n0.b) * smoothstep(H * .2, H, v); }
    if (id < 12. && !plain) {
      // Sockel, Gesimse, Eckquader
      if (id != 4. && id != 7.) { float so = id == 3. || id == 1. ? .55 : .35, k = ins(v - so, px.y); vec3 sc = fin == 1. ? base * .6 : id == 3. ? mix(base * .62, vec3(.36, .33, .29), .5) : mix(vec3(.30, .29, .28), base * .6, .4); c = mix(c, sc * (.85 + .3 * n1.g), k); c *= 1. + .25 * ln(v - so + .02, .025, px.y); }
      if (stuck > .5 && v > 0.) { float m = mod(v + .5 * sh, sh) - .5 * sh, g = step(.5 * sh, v) * step(v, H - .4), a = ln(m, .1, px.y); vec3 li = mix(base, vec3(.80, .77, .70), .45); c = mix(c, li, a * g * (v < sh * 1.4 ? 1. : .8 * step(.5, s4))); c *= 1. - .3 * g * clamp(1. - abs(m + .19) / .1, 0., 1.) * step(m, -.08); bG.y += a * g * .3; float gt = ins(-(v - H + .38), px.y) * (rise > .1 ? ins(v - H, px.y) : 1.); c = mix(c, li, gt); c *= 1. - .28 * clamp(1. - abs(v - H + .47) / .1, 0., 1.) * step(v, H - .38);
        if (id == 1. && fin < .5) { float q = ln(mod(v, .42) - .02, .018, px.y) * step(v, sh - .15) * step(.55, v); c *= 1. - .3 * q; bG.y -= q * .4; } }
      if (id == 2.) { // Platte: Fugen und farbige Tafeln
        float cw = nc > .5 ? (L - .6) / nc : 3.; vec3 ac = pick(s1, vec3(.62, .30, .16), vec3(.72, .52, .20), vec3(.26, .40, .50), vec3(.40, .48, .34)); float ci = floor((u - .3) / cw), band = s2 < .4 ? step(.68, h1(ci + s * 300.)) : s2 < .75 ? step(v, sh) : step(H - sh, v); c = mix(c, mix(c, ac, .62), band * step(0., v)); float j = max(ln(mod(u - .3 + cw * .5, cw) - cw * .5, .018, px.x), ln(mod(v + sh * .5, sh) - sh * .5, .018, px.y)); c *= 1. - .42 * j; }
      if (fach > .5 && v > sh) { float cw = max(1., (L - .6) / max(nc, 1.)) * .5, m = mod(u - .3 + cw * .5, cw) - cw * .5, y = mod(v, sh); vec2 q = vec2(mod(u - .3, cw * 2.) - cw, y); float b = max(ln(m, .07, px.x), max(ln(y - .08, .08, px.y), max(ln(y - sh * .5, .055, px.y), ln(y - sh + .07, .07, px.y)))); b = max(b, ln(abs(q.x) - q.y * .55, .07, pm) * step(q.y, sh * .5)); c = mix(c, vec3(.115, .078, .052) * (.75 + .5 * n1.g), b); }
    }
    // ---------- Fenster, Türen, Tore, Läden
    float cw = nc > .5 ? (L - .6) / nc : L, ci = floor((u - .3) / cw), sj = floor(v / sh); vec2 p = vec2(u - .3 - (ci + .5) * cw, v - sj * sh); vec4 W = bW, X = bX; bool open = nc > .5 && ci >= 0. && ci < nc && v > 0. && sj < n;
    float warm = smoothstep(.12, .55, uNight), litP = uLit; vec3 frame = id == 3. ? (s1 < .6 ? vec3(.80, .78, .73) : vec3(.20, .13, .08)) : id == 9. || id == 5. && s2 < .4 ? vec3(.10, .11, .12) : vec3(.80, .80, .78);
    if (nc > .5 && rise > .1 && v >= H && id != 6.) { sj = n; p.y = v - H; W.x = min(.85, W.x); W.y = 1.05; W.z = .55; W.w *= .8; X.x = 0.; float a = (1. - (W.z + W.y + .4) / rise) * L * .5; open = ci >= 0. && ci < nc && p.y < 2.2 && abs(u - p.x - L * .5) + W.x * .5 + .25 < a; }
    float r1 = h2(vec2(ci + s * 317., sj + L * 3.1)), r2 = fract(r1 * 57.31 + .37), dc = u - bP.w; bool door = bP.w > 0. && sj < .5 && abs(dc) < cw * .5 && v < sh;
    float far = smoothstep(.45, 1.15, max(px.x * 1.1 / max(W.x, .3), px.y * 1.1 / max(W.y, .3)));
#ifdef FAR
    far = max(far, smoothstep(700., 1000., dist));
#endif
    if (id == 8. && sj < .5 && mod(floor(fl / 2.), 2.) > .5) shop = 1.;
    if (gate > .5) { // Garagen- und Hallentore
      open = open && v < sh; float hw = id == 7. ? min(cw * .5 - .2, 1.3) : min(cw * .5 - .8, 2.1), ht = id == 7. ? min(2.15, H - .3) : min(4., H - 1.); float d = max(abs(p.x) - hw, v - ht); vec3 gc = id == 7. ? pick(s2, vec3(.78, .77, .74), vec3(.30, .22, .15), vec3(.24, .33, .27), vec3(.36, .37, .39)) : pick(s2, vec3(.66, .68, .69), vec3(.22, .33, .46), vec3(.45, .46, .46), vec3(.60, .24, .17));
      if (open && ci >= 0.) { float k = ins(d, pm), e = ins(d - .09, pm); c = mix(c, c * .55, e); float q = id == 7. ? .42 : .3; gc *= 1. - .3 * ln(mod(v, q) - .02, .02, px.y); gc *= .9 + .2 * n0.r; gc *= mix(.72, 1., smoothstep(0., .35, ht - v)); c = mix(c, gc, k); bR = mix(bR, .55, k); }
      if (id == 4. || id == 9.) { float y = H - v, k = ins(abs(y - 1.35) - .42, px.y) * ins(abs(u - L * .5) - L * .5 + .8, px.x); float m = ln(mod(u, 1.25) - .625, .04, px.x); vec3 R = reflect(-V, N); float F = .12 + .7 * pow(1. - vt.z, 4.); bE += k * (1. - m) * (bSky(R, floor(u / 1.25) * .13) * F + uHor * uAmb * .05 + vec3(1., .85, .6) * warm * step(h1(s * 77.), litP * .6) * .5); c = mix(c, mix(vec3(.02), vec3(.4), m), k); bR = mix(bR, .1, k * (1. - m)); }
    } else if (shop > .5 && v < sh && v > -.1 && nc > .5) {
      // Ladenfront: Pfeiler, Schaufenster, Tür, Blende für die Schrift
      float bn = max(1., floor((L - .3) / 2.7)), bw = (L - .3) / bn, bi = floor((u - .15) / bw), x = u - .15 - (bi + .5) * bw, y = v, ht = min(2.72, sh - .55); vec3 fc = id == 8. ? vec3(.20, .21, .22) : pick(s4, vec3(.050, .085, .068), vec3(.080, .034, .031), vec3(.055, .060, .068), vec3(.36, .31, .24)); bool dr = bi == floor(bn * .5) && bn > 1. || bn < 1.5 && x > bw * .5 - 1.25; float dx = bn < 1.5 ? x - bw * .5 + .72 : x, r = h1(bi + s * 91.);
      float gl = ins(max(abs(x) - bw * .5 + .16, max(.42 - y, y - ht)), pm), dd = ins(max(abs(dx) - .52, y - 2.25), pm); if (!dr) dd = 0.; float pil = 1. - ins(abs(x) - bw * .5 + .13, px.x);
      vec3 wc = mix(fc, c, max(pil * (id == 3. ? 1. : .3), ins(-(y - ht - .66), px.y))); wc = mix(wc, fc * 1.25, ins(-(y - ht - .06), px.y) * ins(y - ht - .62, px.y)); wc *= 1. - .3 * clamp(1. - abs(y - ht - .04) / .1, 0., 1.); wc *= 1. - .35 * ln(y - ht - .06, .03, px.y);
      float m = max(ln(x, .025, px.x), ln(y - ht + .5, .022, px.y)); m = mix(m, max(1. - ins(abs(dx) - .43, px.x), max(ln(y - 1., .03, px.y), 1. - ins(abs(y - 1.15) - 1.03, px.y))), dd); float g = max(gl * (1. - dd), dd) * (1. - m); c = mix(c, wc, ins(y - sh + .15, px.y)); c = mix(c, fc, max(gl, dd));
      vec3 R = reflect(-V, normalize(N + bT * (r - .5) * .05)); float F = .2 + .72 * pow(1. - vt.z, 4.), lt = warm * uShop * step(r, .93); vec3 inn = uHor * uAmb * .09 + vec3(1., .86, .68) * lt * .8;
#ifndef FAR
      if (dist < 70.) { // Laden nach Art des Geschäfts: Raum dahinter und Auslage hinter dem Glas
        if (art < .5) art = id == 8. ? 1. : 1. + floor(h1(s * 211. + 5.) * 2.99); float li = lt * .9 + uShop * (1. - uNight) * .10 * uAmb, da; vec2 qa = vec2(x, y) - vt.xy / vt.z * .6; vec3 rm = bRoom(vec2(x, y), vec2(bw, sh), vec3(-vt.xy, vt.z), h1(s * 37.), li, art), au = bAuslage(qa + vec2(bi * bw, 0.), art, h1(s * 59. + 1.), pm, da);
        da *= step(abs(qa.x), bw * .5) * step(qa.y, ht) * (dr ? 0. : 1.); rm = mix(rm, au * (uHor * uAmb * .30 + vec3(1., .88, .72) * li * 1.1), da); inn = mix(rm, inn, smoothstep(45., 70., dist)); }
#endif
      bE += g * mix(inn, bSky(R, r), F); c = mix(c, vec3(.012), g); bR = mix(bR, .06, g); bG *= 1. - max(g, .7 * max(gl, dd)); bE += (1. - g) * c * lt * vec3(1., .75, .45) * .5 * smoothstep(sh, ht, y) * step(ht, y);
      if (uAdvent > .001 && h1(s * 83. + 2.) < .72) { vec2 z = vec2((fract(u / .23) - .5) * .23, y - ht - .10 + .11 * abs(sin(u * 1.35))); float q = dot(z, z), na = 1. - smoothstep(.05, .15, px.x); bE += vec3(1., .66, .32) * uAdvent * (na * (3. * exp(-q * 2400.) + .3 * exp(-q * 110.)) + (1. - na) * .22 * exp(-z.y * z.y * 120.)); } // Lichterkette über dem Schaufenster
    } else if (open || door) {
      if (door) { p.x = dc; W = id == 3. || id == 1. ? vec4(1.25, 2.45, 0., W.w) : vec4(1.1, 2.15, 0., 0.); X.x = id == 3. && s3 < .5 ? .3 : 0.; W.y = min(W.y, sh - .25); }
      float hw = W.x * .5, ax = clamp(abs(p.x) / hw, 0., 1.4), top = W.z + W.y - (id == 6. ? hw * 1.6 * ax * ax * .8 : X.x * hw * 2. * ax * ax), sd = max(abs(p.x) - hw, max(W.z - p.y, p.y - top)), op = ins(sd, pm);
      if (id == 6.) c = mix(c, mix(base, vec3(.7, .64, .54), .5), ins(sd - .2, pm) * (1. - op));
      else if (W.w > .01) { vec3 fa = fin == 1. ? base * .72 : s4 < .5 ? mix(base, vec3(.86, .84, .78), .65) : base * .66; c = mix(c, fa, ins(sd - W.w, pm) * (1. - op)); if (id == 1. && !door) { float y = p.y - W.z - W.y - .24, k = ln(y, .07, px.y) * ins(abs(p.x) - hw - .22, px.x); c = mix(c, fa * 1.05, k); c *= 1. - .35 * clamp(1. - abs(y + .13) / .06, 0., 1.) * ins(abs(p.x) - hw - .2, px.x); } }
      // Fensterbank und Schatten darunter
      if (!door && id != 6.) { float y = p.y - W.z, k = ln(y + .035, .035, px.y) * ins(abs(p.x) - hw - .07, px.x); c = mix(c, fin == 1. ? vec3(.42, .38, .34) : vec3(.62, .61, .58), k * .9); c *= 1. - .35 * clamp(1. - abs(y + .13) / .07, 0., 1.) * ins(abs(p.x) - hw - .05, px.x) * step(y, -.06); c *= 1. - .12 * smoothstep(.5, .8, n0.b + n1.r * .2) * ins(abs(p.x) - hw, .2) * step(y, 0.) * smoothstep(-.9, 0., y); }
      if (id == 3. && !door && s2 > .62 && cw > W.x * 2. + .1) { // Klappläden
        float lw = W.x * .47, x = abs(p.x) - hw - lw * .5 - .03, k = ins(max(abs(x) - lw * .5, max(W.z - p.y, p.y - W.z - W.y)), pm); vec3 lc = pick(s3, vec3(.07, .16, .11), vec3(.17, .08, .05), vec3(.13, .165, .185), vec3(.30, .28, .22)); lc *= 1. - .3 * (1. - smoothstep(.02, .06, px.y)) * step(.5, fract(p.y / .07)); lc *= 1. - .4 * ln(abs(x) - lw * .5 + .05, .012, px.x); c = mix(c, lc, k); }
      // Leibung: Glas liegt 12 cm tiefer, Blickversatz ergibt echte Tiefe
      float dp = door ? .22 : id == 6. ? .3 : .13; vec2 q = p - vt.xy / vt.z * dp; float axq = clamp(abs(q.x) / hw, 0., 1.4), tq = W.z + W.y - (id == 6. ? hw * 1.28 * axq * axq : X.x * hw * 2. * axq * axq), sq = max(abs(q.x) - hw, max(W.z - q.y, q.y - tq)), gin = ins(sq, pm);
      vec3 rev = base * (q.y > tq ? .34 : q.y < W.z ? .95 : .62); c = mix(c, rev, op * (1. - gin)); float g = op * gin;
      if (door) { vec3 dcol = pick(s4, vec3(.16, .08, .04), vec3(.06, .13, .10), vec3(.09, .12, .17), vec3(.55, .53, .49)); if (id == 0. || id == 2. || id == 11.) dcol = pick(s4, vec3(.62, .62, .60), vec3(.14, .15, .16), vec3(.20, .11, .06), vec3(.24, .06, .05));
        float tr = W.y - .42, gx = abs(q.x); vec3 dd = dcol * (.88 + .24 * n1.g); dd *= 1. - .35 * ln(max(abs(gx - hw * .5) - hw * .3, abs(q.y - .62) - .36), .015, pm); dd = mix(dd, frame * .8, max(ln(sq + .04, .04, pm), ln(q.y - tr, .035, px.y))); float gg = max(ins(max(abs(q.x) - hw + .09, abs(q.y - W.y + .2) - .13), pm), ins(max(abs(q.x) - hw * .55, abs(q.y - tr * .72) - tr * .16), pm)); dd = mix(dd, vec3(.02), gg); bE += g * gg * mix(vec3(1., .7, .4) * warm * .9 * step(.35, s1) + uHor * uAmb * .05, bSky(reflect(-V, N), s), .12 + .6 * pow(1. - vt.z, 4.)); dd = mix(dd, vec3(.6, .55, .4), ins(length(q - vec2(hw - .14, 1.02)) - .035, pm)); if (uAdvent > .001 && h1(s * 29. + 1.) < .55) { vec2 k = q - vec2(0., 1.6); float l = length(k), ri = ins(abs(l - .175) - .052 - .012 * sin(atan(k.y, k.x) * 17.), pm), sl = ins(max(abs(k.x) - .035 - abs(k.y + .2) * .8, abs(k.y + .2) - .07), pm); dd = mix(mix(dd, vec3(.035, .10, .04) * (.7 + .8 * n1.a), ri), vec3(.42, .02, .03), sl); bE *= 1. - g * max(ri, sl); } c = mix(c, dd, g); bR = mix(bR, .5, g); }
      else {
        // Rahmen und Sprossen
        float fw = X.w, m = 1. - ins(sq + fw, pm), bx = X.y + 1., by = X.z + 1.; if (X.y > .5) m = max(m, ln((fract(q.x / W.x * bx + bx * .5 + .5) - .5) * W.x / bx, fw * (id == 3. || id == 0. || id == 1. ? .55 : .4), px.x) * step(abs(q.x), hw - W.x / bx * .5)); if (X.z > .5) { float yy = id == 1. ? q.y - W.z - W.y * .7 : (fract((q.y - W.z) / W.y * by + .5) - .5) * W.y / by; m = max(m, ln(yy, id == 1. ? .035 : .018, px.y)); }
        vec3 fr = frame * (.92 + .1 * n1.g); float roll = 0.; vec3 rc = vec3(.62, .62, .60);
        if (id == 0. || id == 2. || id == 11.) { float a = mix(.10, .5, uNight), rr = fract(r1 * 91.7); roll = rr < a ? (rr < a * .5 ? 1. : .25 + .5 * fract(r1 * 13.)) : 0.; float y = W.z + W.y - q.y; roll = ins(y - roll * W.y, px.y) * step(.01, roll); rc = pick(s3, vec3(.52), vec3(.48, .45, .39), vec3(.30, .31, .32), vec3(.56, .55, .52)) * (1. - .22 * (1. - smoothstep(.02, .05, px.y)) * step(.6, fract(q.y / .055))); }
        float lit = warm * step(r2, litP) * (id == 6. ? .5 : id == 5. || id == 8. || id == 9. ? step(h1(s * 71.), .6) * .8 : 1.), gk = g * (1. - m) * (1. - roll);
        vec3 R = reflect(-V, normalize(N + bT * (r1 - .5) * .05 + bB * (r2 - .5) * .035)); float F = .09 + .82 * pow(1. - vt.z, 4.), cu = 0.; vec3 inn, cuc = vec3(.72, .70, .65);
        inn = uHor * uAmb * vec3(.07, .072, .07) * (.6 + r2) + mix(vec3(1., .69, .38), vec3(1., .84, .62), r1) * lit * .85;
        if (id < 5.5 || id > 10.) { float sd2 = abs(q.x) / hw, t = fract(r1 * 23.); cu = t < .38 ? smoothstep(.45, .6, sd2 + .06 * sin(q.x * 60.)) : t < .62 ? ins(q.y - W.z - W.y * .5, px.y) * .85 : t < .72 ? .92 : 0.; cu *= .85; }
        if (id == 6.) { vec2 z = q / vec2(.22, .3); float k = h2(floor(z) + s * 9.); inn = mix(vec3(.10, .16, .25), vec3(.32, .14, .08), k) * uAmb * .16 + vec3(.9, .55, .25) * (.4 + k) * lit * .5; cu = 0.; }
#ifndef FAR
        else if (dist < 60.) inn = mix(bRoom(vec2(q.x, q.y), vec2(cw, sh), vec3(-vt.xy, vt.z), r1, lit, 0.), inn, smoothstep(32., 60., dist));
#endif
        inn = mix(inn, cuc * (uHor * uAmb * .30 * (.85 + .15 * sin(q.x * 55.)) + mix(vec3(1., .69, .38), vec3(1., .84, .62), r1) * lit * .55), cu);
        vec3 E = gk * mix(inn, bSky(R, r1), F);
#ifndef FAR
        if (uAdvent > .001 && id != 6. && far < .95) { float du = 0.; vec3 av = bAdvent(q - vec2(0., W.z), W.xy, s, r1, pm, du); E = E * (1. - .92 * du) + gk * av; }
#endif
        vec3 cc = mix(c, fr, g * m); cc = mix(cc, rc, g * roll); cc = mix(cc, vec3(.012), gk);
        if (far > 0.) { float cov = W.x * W.y / (cw * sh) * .85; vec3 mc = mix(base * .92, vec3(.10, .115, .13), cov); mc *= mix(1., .9, stuck); E = mix(E, cov * (bSky(R, .5) * F * .6 + vec3(1., .72, .42) * warm * litP * (.4 + 1.2 * h1(s * 191. + sj * 3. + floor(ci / 3.))) * .7), far); cc = mix(cc, mc, far); }
        c = cc; bE += E; bR = mix(bR, .06, gk * (1. - far)); }
      bG *= 1. - g;
    }
    // Lampe an der Haustür
    if (bP.w > 0. && gate < .5 && shop < .5) { vec2 q = vec2(abs(dc) - .85, v - 2.2); bE += base * vec3(1., .66, .34) * warm * step(.3, s3) * .55 * exp(-dot(q, q) * 1.1); }
  } else if (id < 29.5) {
    // ---------- Dach
    float moss = smoothstep(.55, .85, n0.g) * smoothstep(.2, -.6, N.z); vec4 n2 = texture2D(uNoise, vec2(u - s * 40., v) * .021); c *= .84 + .32 * n0.r; c *= .92 + .16 * n2.g;
    if (id < 22.5) { vec2 ts = id < 20.5 ? vec2(.24, .345) : id < 21.5 ? vec2(.18, .155) : vec2(.26, .2); float row = floor(v / ts.y), x = u / ts.x + (id > 20.5 ? mod(row, 2.) * .5 : 0.); vec2 f = vec2(fract(x), fract(v / ts.y)); float kv = 1. - smoothstep(.22, .8, px.y / ts.y), ku = 1. - smoothstep(.22, .8, px.x / ts.x), r = h2(vec2(floor(x), row));
      c *= 1. + (r - .5) * .24 * kv * ku; float rd = id < 20.5 ? f.y : f.y + (id < 21.5 ? .35 * (4. * (f.x - .5) * (f.x - .5)) : 0.); c *= 1. - kv * .42 * smoothstep(.74, 1., rd) + .06 * kv; bG.y -= kv * .22 * smoothstep(.3, .0, f.y);
      if (id < 20.5) { bG.x -= cos(f.x * 6.2832) * .42 * ku; c *= 1. - .26 * ku * smoothstep(.62, 1., abs(f.x - .5) * 2.); } else c *= 1. - .35 * ku * kv * ln(abs(f.x - .5) - .5, .04, px.x / ts.x);
      c = mix(c, vec3(.13, .15, .07), moss * .38); bR = id > 21.5 ? .62 : .82;
    } else if (id < 23.5) { float k = 1. - smoothstep(.1, .35, px.x), m = fract(u / .5) - .5; bG.x += k * sign(m) * smoothstep(.12, .02, abs(m)) * .8; c *= 1. - .22 * k * ln(m, .05, px.x / .5); c *= 1. - .16 * ln(fract(v / 6.) - .5, .004, px.y / 6.); float sl = step(.86, h1(floor(u / 5.) + s * 60.)) * step(8., H) * ins(abs(mod(u, 5.) - 2.5) - .55, px.x) * ins(abs(v - H * .5) - H * .34, px.y); c = mix(c, vec3(.60, .64, .62), sl); bE += sl * vec3(1., .85, .6) * smoothstep(.12, .55, uNight) * uLit * .25; bR = .5; bMt = .3; }
    else if (id < 24.5) { c = mix(c, c * .72, smoothstep(.45, .75, n2.r) * .7); c *= .86 + .28 * n1.g; c *= 1. - .22 * (1. - smoothstep(.05, .2, px.x)) * ln(fract(u) - .5, .02, px.x); float pf = smoothstep(.66, .72, n2.b); c *= 1. - .25 * pf; bR = mix(.95, .45, pf); bG += (n1.ga - .5) * .3 * micro; }
    else { float k = 1. - smoothstep(.05, .14, px.x); bG.x += k * sin(u * 35.5) * .6; c *= 1. - .16 * k * (.5 + .5 * cos(u * 35.5)); c = mix(c, vec3(.16, .17, .10), moss * .5); }
  } else {
    // ---------- Kleinteile
    vec3 R = reflect(-V, N); float F = .10 + .8 * pow(1. - vt.z, 4.);
    if (id == 30.) { float m = 1. - ins(max(abs(u - L * .5) - L * .5, abs(v - H * .5) - H * .5) + .07, pm); float lit = smoothstep(.12, .55, uNight) * step(h2(bP.xz * .3 + s), uLit * .7); bE += (1. - m) * mix(uHor * uAmb * .05 + vec3(1., .7, .4) * lit, bSky(R, s), F + .06); c = mix(vec3(.015), c * .5, m); bR = mix(.05, .5, m); }
    else if (id == 31.) { vec2 q = vec2(u / L * bM.z, v / H * bM.y), f = fract(q), pf = px * vec2(bM.z / L, bM.y / H); float m = max(ln(abs(f.x - .5) - .5, .025, pf.x), ln(abs(f.y - .5) - .5, .016, pf.y)), g = max(ln(fract(f.x * 6.) - .5, .03, pf.x * 6.), ln(fract(f.y * 10.) - .5, .03, pf.y * 10.)); c = mix(c * .55, vec3(.45), m); c += .02 * g; bE += (1. - m) * bSky(R, s) * F * .6; bR = .12; }
    else if (id == 32.) { float nr = floor(bM.y + .5) + floor(bM.z + .5) * 250., let_ = floor(bM.w + .5), dg = nr > 99.5 ? 3. : nr > 9.5 ? 2. : 1., tot = dg + (let_ > .5 ? 1. : 0.); float gw = min(.075, .26 / tot), x = (u - L * .5) / gw + tot * .5, y = (v - .03) / .16, i = floor(x); bool wh = c.b > .5; if (x > 0. && x < tot && y > 0. && y < 1.) { float d = i < dg ? mod(floor(nr / pow(10., dg - 1. - i) + .001), 10.) : 9. + let_; float a = textureGrad(uGlyph, (vec2(mod(d, 8.) + .06 + (x - i) * .88, 1. + floor(d / 8.) - y) ) / vec2(8., 4.), vec2(px.x / gw / 8., 0.), vec2(0., px.y / .16 / 4.)).r; c = mix(c, wh ? vec3(.03) : vec3(.85), a); } c = mix(c, wh ? vec3(.1) : vec3(.8), ln(max(abs(u - L * .5) - L * .5, abs(v - H * .5) - H * .5) + .012, .006, pm)); bR = .35; }
    else if (id == 36.) { float k = step(.5, fract(u / .36)); k = mix(k, .5, smoothstep(.1, .3, px.x)); c = mix(vec3(.56, .53, .46), c, k); c *= .92 + .12 * n1.g; if (N.y < 0.) c *= .6; }
    else { bMt = .55; bR = .45; c *= .9 + .15 * n1.g; }
  }
  // Wetter
#ifdef WELT
  if (N.y > .25) bE *= 1. - .95 * welt[5].y;
#else
  if (N.y > .25) { float k = uSnow * smoothstep(.3, .62, N.y) * smoothstep(-.1, .25, uSnow * 1.2 - .35 + n0.r * .5 + n1.g * .15); c = mix(c, vec3(.80, .84, .90), k); bG *= 1. - k; bR = mix(bR, .9, k); bMt *= 1. - k; bE *= 1. - k * .9; bR *= 1. - .5 * uWet; }
  c *= 1. - .16 * uWet;
#endif
  diffuseColor.rgb = c;
}
`;

function make(defs) {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, metalness: 0 }); m.defines = { ...m.defines, ...defs }; m.name = 'haeuser';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_HEAD).replace('#include <project_vertex>', '#include <project_vertex>\n' + VERT);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <map_fragment>', BODY).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(bR, .04, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = bMt;')
      .replace('#include <normal_fragment_maps>', '{ vec3 t = (viewMatrix * vec4(bT, 0.)).xyz, b = (viewMatrix * vec4(bB, 0.)).xyz; normal = normalize(normal + t * bG.x + b * bG.y); }').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += bE;');
  };
  m.customProgramCacheKey = () => 'haeuser' + Object.keys(defs).join(); return m;
}

/** kachelbares Rauschen (RGBA, 256): r weich, g fein, b senkrechte Fahnen, a Korn */
function noise() {
  const n = 256, d = new Uint8Array(n * n * 4); let seed = 7; const rnd = () => (seed = Math.imul(seed, 48271) & 0x7fffffff) / 0x7fffffff;
  const lay = (gx, gy) => { const g = Float32Array.from({ length: gx * gy }, rnd), o = new Float32Array(n * n); for (let y = 0; y < n; y++) { const v = y / n * gy, j = v | 0, b = v - j, t = b * b * (3 - 2 * b), j1 = (j + 1) % gy; for (let x = 0; x < n; x++) { const u = x / n * gx, i = u | 0, a = u - i, s = a * a * (3 - 2 * a), i1 = (i + 1) % gx; o[y * n + x] = (g[j * gx + i] * (1 - s) + g[j * gx + i1] * s) * (1 - t) + (g[j1 * gx + i] * (1 - s) + g[j1 * gx + i1] * s) * t; } } return o; };
  const sum = (l) => { const o = new Float32Array(n * n); let a = 1e9, b = -1e9; for (const [f, w] of l) for (let i = 0; i < o.length; i++) o[i] += f[i] * w; for (const v of o) { a = Math.min(a, v); b = Math.max(b, v); } return o.map((v) => (v - a) / (b - a) * 255); };
  const c = [sum([[lay(4, 4), 1], [lay(8, 8), .6], [lay(16, 16), .4], [lay(32, 32), .25]]), sum([[lay(16, 16), .6], [lay(48, 48), .7], [lay(128, 128), .7]]), sum([[lay(32, 3), 1], [lay(64, 5), .7], [lay(10, 2), .8]]), sum([[lay(96, 96), 1], [lay(40, 40), .6]])]; for (let i = 0; i < n * n; i++) for (let k = 0; k < 4; k++) d[i * 4 + k] = c[k][i];
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
/** Ziffern 0-9 und a-v, 8 x 4 Felder */
function glyphs() { const c = document.createElement('canvas'); c.width = 256; c.height = 192; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 192); g.fillStyle = '#fff'; g.font = '700 46px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; [...'0123456789abcdefghijklmnopqrstuv'].forEach((s, i) => g.fillText(s, (i % 8 + .5) * 32, ((i / 8 | 0) + .5) * 48 + 2, 30)); const t = new THREE.CanvasTexture(c); t.flipY = false; t.minFilter = THREE.LinearMipmapLinearFilter; return t; }

export function materials() { U.uNoise.value = noise(); U.uGlyph.value = glyphs(); const det = make({ DETAIL: 1 }); det.polygonOffset = true; det.polygonOffsetFactor = -1; det.polygonOffsetUnits = -2; return { near: make({}), far: make({ FAR: 1 }), detail: det }; }

/** Felder aus dem Worker -> Mesh (28 Byte je Ecke); CPU-Kopien werden nach dem Hochladen freigegeben */
export function mesh(g, mat) {
  const q = new THREE.BufferGeometry(), free = function () { this.array = EMPTY; }, at = (a, n) => { const b = new THREE.BufferAttribute(a, 4, n); b.onUpload(free); return b; }, p = at(g.pos, false), n = at(g.nor, true);
  q.setAttribute('position', p); q.setAttribute('aP', p); q.setAttribute('normal', n); q.setAttribute('aN', n); q.setAttribute('aU', at(g.uv, false)); q.setAttribute('aM', at(g.m, false)); q.setAttribute('aC', at(g.c, true)); const i = new THREE.BufferAttribute(g.idx, 1); i.onUpload(free); q.setIndex(i);
  const S = g.S, s = g.sphere; q.boundingSphere = new THREE.Sphere(new THREE.Vector3((s[0] - g.ox) * S, s[1] * S, (s[2] - g.oz) * S), s[3] * S + S);
  const m = new THREE.Mesh(q, mat); m.position.set(g.ox, 0, g.oz); m.scale.setScalar(1 / S); m.matrixAutoUpdate = false; m.updateMatrix(); m.updateMatrixWorld(true); m.raycast = () => {}; m.tris = g.idx.length / 3; m.verts = g.n; return m;
}
const EMPTY = new Uint16Array(0);
