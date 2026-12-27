// Schulhof-Fassung des Geländematerials (define HOF): dieselben Beläge, dasselbe Licht, derselbe Schnee wie ringsum, aber die Stoffe kommen aus drei gemalten Masken (10 cm je Bildpunkt, landmarks/schule/hof-boden.js)
// statt aus dem 2-m-Raster der Bodenklassen, und die Neigung aus dem feinen Netz. Nur Schattierer-Text, eingesetzt von terrain.js.
/** vor main: Masken, Mosaik der Steine, Farbe je Stoff. A = Asphalt, Pflaster, Splitt; B = Erde, Gitter, Ziegel; C = Ton der Flicken, Pfützen, Wandnähe */
export const HOF_FS = /* glsl */`
uniform sampler2D uHofA, uHofB, uHofC; uniform vec4 uHofR, uHofL, uHofK; varying vec3 vNH;
/** Kleinpflaster: Segmentbögen von 1,3 m, um Rosette und Brunnen in Ringen */
vec2 bogen(vec2 q){ for (int i = 0; i < 2; i++) { vec2 d = q - (i == 0 ? uHofK.xy : uHofK.zw); float r = length(d); if (r < (i == 0 ? 7.6 : 3.3)) return vec2(atan(d.x, d.y)*(floor(r/1.1)*1.1 + .55), r); } float x = mod(q.x, 1.3) - .65; return vec2(q.x, q.y + sqrt(.9 - x*x)); }
/** Rasengitterstein: x Loch, y Fuge, zw Neigung am Lochrand */
vec4 gitter(vec2 q, float pix){ vec2 s = q/vec2(.3, .2); s.x += mod(floor(s.y), 2.)*.5; vec2 f = fract(s) - .5, a = abs(f)*vec2(.3, .2); float e = max(a.x - .098, a.y - .058), k = max(e, (a.x + a.y - .13)*.72), w = max(.012, pix); float l = smoothstep(w, -w, k), rand = smoothstep(.03, .0, abs(k))*(1. - smoothstep(.02, .08, pix));
  vec2 st = q/vec2(.6, .4), sf = abs(fract(st) - .5)*vec2(.6, .4); float fu = smoothstep(.012 + pix, .0, min(.3 - sf.x, .2 - sf.y)); return vec4(mix(l, .4, smoothstep(.06, .3, pix)), fu*(1. - smoothstep(.03, .12, pix)), sign(f)*rand*vec2(step(a.y*1.6, a.x), step(a.x, a.y*1.6))); }
void hofStoff(int s, vec2 P, vec2 q, vec2 gx, vec2 gy, vec3 foto, vec4 r0, vec4 r1, vec4 rf, vec3 m, float weich, float fern, float D, float pix, float innen, out vec3 c, out vec2 n, out float h, out float ra, out float ha){
  ha = 1.; ra = .92; float ton = (m.r - .5)*2.;
  if (s == 0) { lage(3, P, gx, gy, foto, r0, r1, fern, c, n, h); ha = 0.; ra = 1.; c = mix(c, c*vec3(1.34, 1.12, .86), smoothstep(.42, .7, r0.x*.55 + rf.w*.45)*.6*innen); c = mix(c, vec3(.16, .115, .07)*(.7 + .6*h), smoothstep(.34, .06, weich + (r0.w - .5)*.3 + (rf.y - .5)*.25)*.75); return; } // am Rand kahl getreten
  if (s == 4) { lage(2, P, gx, gy, foto, r0, r1, fern, c, n, h); c *= mix(vec3(1.05, .92, .8), vec3(.8, .98, .72), smoothstep(.55, .72, r0.x)*.8); ha = 0.; ra = 1.; return; }
  if (s == 1) { lage(7, P, gx, gy, foto, r0, r1, fern, c, n, h); c *= vec3(1.42, 1.17, .985)*(1. + .55*(r0.w - .5) + .4*(rf.y - .5)); c *= 1. + (h - .5)*.9*(1. - fern); c = mix(c, vec3(.23, .2, .165)*(.7 + .6*h), smoothstep(.6, .78, rf.x*.5 + r0.z*.5)*.3); // Körnung, Flecken, Sand in den Senken
    c = mix(c, vec3(dot(c, vec3(.33)))*(ton < 0. ? vec3(.62, .635, .67) : vec3(1.22, 1.17, 1.08)), min(1., abs(ton))*.9); n *= 1.7;
    float z = 1. - smoothstep(12., 40., D); if (z > 0.) { float w = .004 + pix*.55, r = 0.; // Risse: Höhenlinien des Rauschens, durch die Steigung geteilt, damit sie überall gleich fein sind
      for (int i = 0; i < 2; i++) { float f = i == 0 ? .061 : .17; vec2 q = (i == 0 ? P : P.yx + 7.7)*f; vec4 m0 = textureLod(uDetail, vec3(q, 8.), 0.); vec2 d = vec2(textureLod(uDetail, vec3(q + vec2(.002, 0.), 8.), 0.).w, textureLod(uDetail, vec3(q + vec2(0., .002), 8.), 0.).w) - m0.w; float g = length(d)/.002*f, a = abs(m0.w - .5)/max(g, .06) + (rf.y - .5)*.012; r = max(r, (1. - smoothstep(w*.5, w*1.5, a))*smoothstep(.1, .2, g)*(i == 0 ? smoothstep(.44, .56, r0.x) : smoothstep(.58, .66, r0.y)*.8)); }
      r *= z*min(1., .012/w + .25); c *= 1. - .6*r; h -= r*.4; } return; }
  if (s == 2) { vec2 p = bogen(q); float g = 1.28; lage(11, p*g, gx*g, gy*g, foto, r0, r1, fern, c, n, h); float f = textureLod(uDetail, vec3(P*.31, 8.), 0.).z; c *= mix(vec3(.98, 1.02, 1.12), vec3(1.18, 1.02, .92), smoothstep(.4, .62, f)); c *= 1.12; float lu = dot(c, vec3(.33)); c = ton < 0. ? mix(c, lu*vec3(1.02, .66, .55), min(1., -ton)) : mix(c, lu*vec3(1.75, 1.38, 1.05), min(1., ton)); ra = .8; return; }
  if (s == 3) { vec3 c2; vec2 n2; float h2; lage(4, P, gx, gy, foto, r0, r1, fern, c, n, h); lage(7, P, gx, gy, foto, r0, r1, fern, c2, n2, h2); float t = smoothstep(.3, .7, r0.x + (h - .4)*.6); c = mix(c2*vec3(2.0, 1.72, 1.45), c*vec3(1.5, 1.32, 1.12), t*.75); n = mix(n2, n*.55, t); h = mix(h2, h, t); ra = .97; return; }
  if (s == 5) { vec4 g = gitter(q, pix); vec3 c2; vec2 n2; float h2; lage(7, P*1.7, gx*1.7, gy*1.7, foto, r0, r1, fern, c, n, h); c *= vec3(1.75, 1.62, 1.5)*(.86 + .28*hash2(floor(q/vec2(.6, .4)))); lage(r0.y > .53 ? 3 : 2, P, gx, gy, foto, r0, r1, fern, c2, n2, h2); c *= 1. - .5*g.y; c = mix(c, c2*.72, g.x); n = mix(n, n2, g.x) - g.zw*.45; h = mix(.8, h2*.4, g.x); ra = mix(.92, 1., g.x); ha = 1. - g.x*.8; return; }
  vec2 st = q/vec2(.21, .105); st.x += mod(floor(st.y), 2.)*.5; vec2 e = min(fract(st), 1. - fract(st))*vec2(.21, .105); float z = 1. - smoothstep(.012, .06, pix), fu = (1. - smoothstep(.003, .008 + pix, min(e.x, e.y)))*z; lage(7, P*1.4, gx*1.4, gy*1.4, foto, r0, r1, fern, c, n, h); float lu = dot(c, vec3(.33)); c = mix(vec3(.36, .2, .155), vec3(.41, .275, .22), mix(.5, hash2(floor(st)), z))*(.72 + lu*1.6)*(1. - .55*fu)*(.86 + .3*rf.y); h = mix(.75, .2, fu); ra = .88; // Klinker 21 x 10,5 cm
  }
`;
/** ersetzt die Klassenwahl in main; setzt ca, na, ha, rau, hart, nah */
export const HOF_MAP = /* glsl */`
  float hPix = max(length(gx), length(gy)); vec2 dP = P - vec2(uHofL.x, uHofL.y), hq = vec2(dP.x*uHofL.z - dP.y*uHofL.w, dP.x*uHofL.w + dP.y*uHofL.z), hG = uHofR.zw, hu = (P - uHofR.xy)/hG;
  vec4 rf = textureLod(uDetail, vec3(P*.13, 8.), lg - 2.94); vec3 fe = textureLod(uHofA, hu, 3.).rgb, fb = textureLod(uHofB, hu, 3.).rgb; float genau = clamp((fe.g + fb.g + fb.b)*2.5, 0., 1.);
  vec2 hu2 = hu + ((rf.xy - .5)*.62 + (textureLod(uDetail, vec3(P*.83, 8.), lg - .3).xy - .5)*.2)*(1. - genau)/hG; vec3 wA = textureGrad(uHofA, hu2, gx/hG, gy/hG).rgb, wB = textureGrad(uHofB, hu2, gx/hG, gy/hG).rgb, wC = textureGrad(uHofC, hu, gx/hG, gy/hG).rgb;
  vec2 eR = min(P - uHofR.xy, uHofR.xy + hG - P); float innen = smoothstep(.3, 3.6, min(eR.x, eR.y) + (rf.x - .5)*1.6); wA *= innen; wB *= innen; // zum Rand hin Wiese, dort übernimmt das Gelände
  vec3 brA = textureLod(uHofA, hu, 4.6).rgb, brB = textureLod(uHofB, hu, 4.6).rgb; float festW = clamp(dot(brA, vec3(1.)) + brB.g + brB.b, 0., 1.), weich = 1. - festW;
  int a = 0, b = 0; float wa = 1. - clamp(dot(wA, vec3(1.)) + dot(wB, vec3(1.)), 0., 1.), wb = 0.;
#define WAHL(k, w) if (w > wa) { b = a; wb = wa; a = k; wa = w; } else if (w > wb) { b = k; wb = w; }
  WAHL(1, wA.r) WAHL(2, wA.g) WAHL(3, wA.b) WAHL(4, wB.r) WAHL(5, wB.g) WAHL(6, wB.b)
  float fern = smoothstep(20., 90., D), hr; vec3 ca; vec2 na; float ha; hofStoff(a, P, hq, gx, gy, foto, r0, r1, rf, wC, a == 0 ? 1. - festW : weich, fern, D, hPix, innen, ca, na, ha, rau, hart);
  if (wb > .03) { vec3 cb; vec2 nb; float hb, rb, kb; hofStoff(b, P, hq, gx, gy, foto, r0, r1, rf, wC, b == 0 ? 1. - festW : weich, fern, D, hPix, innen, cb, nb, hb, rb, kb); float br = .22 + .5*smoothstep(25., 140., D), t = smoothstep(-br, br, (wb - wa) + (hb - ha)*.5)*smoothstep(.03, .2, wb); float fu = 1. - abs(t*2. - 1.); ca = mix(ca, cb, t)*(1. - .3*fu*max(hart, kb)*(1. - fern)); na = mix(na, nb, t); rau = mix(rau, rb, t); hart = mix(hart, kb, t); }
  float schmutz = hart*smoothstep(.08, .5, weich + (rf.z - .5)*.35 + (r0.y - .5)*.25); ca = mix(ca, ca*vec3(.62, .52, .4) + vec3(.02, .014, .006), schmutz*.7); // Erde und Laub vom Rand
  ca *= 1. - wC.b*(.34 + .22*(rf.y - .5)); // Spritzwasser und Schatten am Mauerfuß
  float pf = clamp(wC.g*1.3 + (rf.y - .5)*.9*smoothstep(.02, .3, wC.g), 0., 1.)*hart, ring = smoothstep(.1, .3, pf)*(1. - smoothstep(.34, .7, pf)); ca *= 1. - .16*pf - .1*ring; rau = mix(rau, rau*.8, pf);
  if (welt[5].x > .02 && welt[4].z < .01) { float w = smoothstep(.45 - .4*welt[5].x, .62, pf + (r0.x - .5)*.1); ca *= 1. - .55*w; rau = mix(rau, .04, w); na *= 1. - w; }
  nah = max(nah, smoothstep(0., 9., min(eR.x, eR.y)));
`;
/** Schulhof-Fassung aus dem Kartenteil des Geländes: austauschen, was zwischen den Marken steht */
export const hofMap = (s) => s.replace(/\/\*KLASSEN>\*\/[\s\S]*?\/\*<KLASSEN\*\//, () => HOF_MAP).replace('/*NEIGUNG*/', 'nn = normalize(vNH).xz;').replace('if (nah > .003) {', 'if (!grund) {');
