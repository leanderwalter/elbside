// Wasser: alle Gewässer als ein Netz (ein Zeichenaufruf), Strömung aus der Elbe-Mittellinie, Tiefe aus der Geländetextur, Spiegelung aus Himmelskarte und Uferlinie.
// Winteredition: dünnes Eis am Ufer (Teiche fast bis zur Mitte, Bäche und Elbe nur ein Saum), mit Rissen, Luftblasen und verwehtem Schnee; eis(x, z) -> 0..1 sagt, wo es liegt. Der Morgendampf kommt aus life/peds-winter.js.
// ctx.water: wave(x,z,t) Höhenversatz für Boote · flow(x,z,out) Strömung in m/s · ripple(x,z,stärke) · wake(x,z,heading,speed) je Bild rufen · splash(x,y,z,größe)
import { X0, Z0 } from '../core/geo.js';
import { U } from '../gfx/welt.js';
import { BODEN_GLSL } from './terrain.js';
import { edition } from '../core/edition.js';

const FW = 640, FH = 480, FS = 16, MARKEN = 720, TROPFEN = 640; // Strömungsraster 16 m
const ART = { river: 0, lake: 1, pond: 2, stream: 3 };

/* ------------------------------------------------------------------ Wellen-Normalen: RG lange, BA kurze Wellen, nahtlos */
const WELLEN_FS = /* glsl */`
precision highp float; varying vec2 vUv;
float h1(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }
float vn(vec2 p, vec2 n){ vec2 i = floor(p), f = p - i; f = f*f*f*(f*(f*6. - 15.) + 10.); vec2 a = mod(i, n), b = mod(i + 1., n); return mix(mix(h1(a), h1(vec2(b.x, a.y)), f.x), mix(h1(vec2(a.x, b.y)), h1(b), f.x), f.y); }
// gerichtete Wellenzüge mit ganzen Perioden, verbogen durch Rauschen
float lang(vec2 u){ float w = (vn(u*3., vec2(3.)) + .5*vn(u*6. + 1.7, vec2(6.)))*1.9, h = 0.; h += sin(6.2832*(u.x*2. + u.y*3.) + w*2.1); h += .8*sin(6.2832*(u.x*-3. + u.y*4.) + w*2.7); h += .6*sin(6.2832*(u.x*5. + u.y*2.) - w*2.3); h += .42*sin(6.2832*(u.x*1. + u.y*-7.) + w*3.1); h += .3*sin(6.2832*(u.x*8. + u.y*5.) - w*3.); return h + 1.1*vn(u*9., vec2(9.)); }
float kurz(vec2 u){ float w = (vn(u*5., vec2(5.)) + .5*vn(u*11., vec2(11.)))*2.2, h = 0.; h += sin(6.2832*(u.x*5. + u.y*7.) + w*2.3); h += .8*sin(6.2832*(u.x*-8. + u.y*6.) + w*2.9); h += .7*sin(6.2832*(u.x*11. + u.y*3.) - w*2.); h += .5*sin(6.2832*(u.x*-4. + u.y*13.) + w*3.3); h = h*.8 + 1.6*vn(u*21., vec2(21.)); return h; }
void main(){ float e = 1./512.; float a = lang(vUv), b = kurz(vUv); vec2 g = vec2(lang(vUv + vec2(e, 0.)) - a, lang(vUv + vec2(0., e)) - a)/e*.016, k = vec2(kurz(vUv + vec2(e, 0.)) - b, kurz(vUv + vec2(0., e)) - b)/e*.0085; gl_FragColor = clamp(vec4(-g, -k)*.5 + .5, 0., 1.); }`;

/* ------------------------------------------------------------------ Oberfläche */
const WASSER_PARS = /* glsl */`
varying vec3 vW; varying vec3 vF; uniform sampler2D uWellen, uFluss, uStoer; uniform vec4 uStoerB; uniform float uZeit, uRegen, uEis; uniform vec2 uWind; uniform vec3 uHimmel; float eis = 0., eisSchnee = 0.;
${BODEN_GLSL}
vec4 wl(vec2 p){ return texture2D(uWellen, p)*2. - 1.; }
vec2 h2(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz)*q.zy); }
vec2 ringe(vec2 p, float t){ vec2 c = floor(p), s = vec2(0.); for (int j = 0; j <= 1; j++) for (int i = 0; i <= 1; i++) { vec2 g = c + vec2(i, j) - .5; g = floor(p - .5) + vec2(i, j); vec2 h = h2(g); float z = t + h.x*3.; h = h2(g + floor(z)*17.); float a = fract(z); vec2 d = p - g - .25 - h*.5; float l = length(d), q = (l - a*.62)*19.; s += d/max(l, .02)*sin(q*1.4)*exp(-q*q*.5)*(1. - a)*(1. - a)*step(.25, h.y + uRegen*.5); } return s; }
`;
const WASSER_MAP = /* glsl */`
vec2 P = vW.xz, dPx = dFdx(P), dPy = dFdy(P); vec3 zK = cameraPosition - vW; float D = length(zK); zK /= D; int art = int(vF.z + .5); const vec2 G = vec2(10240., 7680.);
float tief = max(0., 3. - texture2D(uBoden, ((P - WELT0)*.25 + .5)/vec2(2561., 1921.)).b*6.); vec4 fl = texture2D(uFluss, (P - WELT0)/G);
vec2 F = art == 0 ? (fl.xy*2. - 1.)*1.25 : art == 3 ? vF.xy*.45 : uWind*.03; float still = art == 0 ? 1. : art == 3 ? .5 : .42;
vec4 r0 = wl(P*.0031);
// zwei Phasen, damit die Wellen mit der Strömung wandern, ohne sich zu verziehen
float ph = uZeit*.13, p0 = fract(ph), p1 = fract(ph + .5), w0 = 1. - abs(1. - 2.*p0), w1 = 1. - w0, wn = inversesqrt(w0*w0 + w1*w1); vec2 o0 = P - F*(p0 - .5)/.13, o1 = P - F*(p1 - .5)/.13 + vec2(17.3, 9.1);
vec4 a0 = wl(o0*.083), a1 = wl(o1*.083), b0 = vec4(0.), b1 = vec4(0.), wi = wl(P*.027 - uWind*uZeit*.009 + r0.xy*.02);
if (D < 160.) { vec2 bx = dPx.yx*.31, by = dPy.yx*.31, bt = uZeit*vec2(.021, .013); b0 = textureGrad(uWellen, o0.yx*.31 + bt, bx, by)*2. - 1.; b1 = textureGrad(uWellen, o1.yx*.31 + bt, bx, by)*2. - 1.; }
vec2 s0 = ((a0.xy*w0 + a1.xy*w1)*.5 + (b0.zw*w0 + b1.zw*w1).yx*.62*(1. - smoothstep(20., 160., D)))*wn + wi.xy*.5*(.6 + .25*length(uWind));
float boe = smoothstep(-.25, .5, r0.x + r0.w*.6); vec2 hangW = s0*.105*still*mix(.55, 1.25, boe)*smoothstep(0., .35, tief + .06);
float schaum = 0.; if (uStoerB.w > .5) { vec2 q = (P - uStoerB.xy)/uStoerB.z + .5; if (q.x > 0. && q.y > 0. && q.x < 1. && q.y < 1.) { vec2 e = min(q, 1. - q); vec4 st = texture2D(uStoer, q)*smoothstep(0., .06, min(e.x, e.y)); hangW += clamp(st.xy, -.7, .7); schaum = st.z; } }
if (uRegen > .02) { float nr = 1. - smoothstep(14., 55., D); if (nr > 0.) hangW += (ringe(P*2.3, uZeit*1.3) + ringe(P.yx*3.7 + 5.3, uZeit*1.7)*.7)*nr*min(1., uRegen*1.4)*.33; hangW *= 1. + .35*uRegen; }
vec3 Nw = normalize(vec3(-hangW.x, 1., -hangW.y));
// Farbe: Elbe schlammig grünbraun, Teiche dunkel und klar
vec3 flach = art == 0 ? vec3(.215, .18, .098) : art == 3 ? vec3(.15, .135, .08) : vec3(.115, .12, .068), grund = art == 0 ? vec3(.062, .064, .034) : art == 3 ? vec3(.05, .054, .032) : vec3(.022, .032, .022);
float triib = art == 0 ? 2.3 : art == 3 ? 2.6 : 1.5, sicht = tief*(1. + .8*(1. - zK.y)); vec3 wf = mix(flach, grund, 1. - exp(-tief*1.05)); wf *= 1. + .16*r0.z + .1*wi.x; float al = 1. - exp(-sicht*triib); if (tief < .3) { float ukn = D < 90. ? textureLod(uDetail, vec3(P*.19, 8.), 0.).x*.6 + textureLod(uDetail, vec3(P*.61, 8.), 0.).y*.4 : 0.; al *= smoothstep(.0, .09, tief - .16*smoothstep(.35, .8, ukn)*smoothstep(90., 30., D)); }
// Schaum: Uferkante, Buhnenköpfe, Kielwasser
if ((tief < .95 || schaum > .01) && D < 420.) { float lf = max(0., log2(D*.3)); vec4 fa = textureLod(uDetail, vec3(o0*.35, 8.), lf), fb = textureLod(uDetail, vec3(o1*.35, 8.), lf); float fn = mix(fa.x, fb.y, w1), v = length(F); float kante = smoothstep(.17, .05, tief)*smoothstep(.015, .05, tief)*(.35 + .65*smoothstep(.45, .7, fn)); float bu = smoothstep(.9, .25, tief)*smoothstep(.35, .9, v)*smoothstep(.58, .74, fn); float sm = min(1., schaum), ks = smoothstep(.0, .12, schaum)*smoothstep(.78 - .55*sm, 1.02 - .4*sm, fn + .14*sm);
  float sf = clamp(kante*(art == 0 ? .42 : .16) + bu*.35*smoothstep(0., .08, tief) + ks*.9, 0., 1.)*(1. - smoothstep(180., 420., D)); wf = mix(wf, vec3(.6, .64, .63), sf); al = max(al, sf*.85); schaum = sf; } else schaum = 0.;
float rauW = mix(.075, .27, smoothstep(12., 420., D)) + uRegen*.08 + schaum*.6;
// Eis: wächst vom Ufer herein (Wassertiefe), in der Strömung kaum. Zellenmuster = Schollen, dazwischen Risse; oben drauf dünner Schnee
if (uEis > .5) { float lk = max(0., log2(D*.25)); vec4 e0 = textureLod(uDetail, vec3(P*.021, 8.), 0.), e1 = textureLod(uDetail, vec3(P*.11 + .3, 8.), max(0., lk - 1.)), e2 = textureLod(uDetail, vec3(P*.47, 8.), lk);
  float weit = art == 0 ? .8*(1. - smoothstep(.14, .5, length(F))) : art == 3 ? .1 : 1.25, kn = weit*(.45 + 1.1*e0.z) + (e1.x - .5)*.32*min(1., weit*2.) + (e2.y - .5)*.1, kb = max(fwidth(tief)*1.5, .035); eis = smoothstep(kn + kb, kn - kb, tief)*smoothstep(-.01, .03, kn);
  if (eis > .01) { vec2 cp = P*.62 + (e1.xy - .5)*1.6, ci = floor(cp), cf = cp - ci; float d1 = 9., d2 = 9.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(i, j), h = h2(ci + g); float d = length(g + h - cf); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
    float riss = (1. - smoothstep(.008, .05 + D*.0016, d2 - d1))*(1. - smoothstep(35., 110., D)), dick = smoothstep(0., .5, kn - tief), blase = smoothstep(.74, .8, e2.z)*(1. - smoothstep(10., 40., D)); eisSchnee = smoothstep(.44, .66, e1.y*.62 + e0.w*.5 + dick*.16 - .06)*.92;
    vec3 ef = mix(vec3(.2, .27, .31), vec3(.46, .55, .62), .3 + dick*.5 + (e2.x - .5)*.35); ef = mix(ef, vec3(.72, .8, .86), max(riss*.65, blase*.35)); ef = mix(ef, vec3(.78, .83, .9), eisSchnee); float saum = smoothstep(kn - .16, kn - .01, tief); ef = mix(ef, vec3(.68, .76, .82), saum*.4*(1. - eisSchnee));
    wf = mix(wf, ef, eis*mix(.86, 1., eisSchnee)); al = mix(al, max(al, mix(.8, 1., max(dick, eisSchnee))), eis); rauW = mix(rauW, mix(.2 + e2.x*.14, .9, eisSchnee), eis); hangW = mix(hangW, (e2.xy - .5)*.05 + (e1.xy - .5)*.03, eis); Nw = normalize(vec3(-hangW.x, 1., -hangW.y)); schaum *= 1. - eis; } }
diffuseColor = vec4(wf, al);
`;
// Himmel spiegelt sich über die Himmelskarte; flache Blicke treffen erst das andere Ufer: Strecke bis dorthin aus dem Abstandsfeld, Farbe aus dem Luftbild
const WASSER_SPIEGEL = /* glsl */`
{ vec3 Rw = reflect(-zK, Nw); Rw.y = max(Rw.y, .012);
  #ifndef ENVMAP_TYPE_PMREM
    vec3 hor = welt[0].w > .5 ? weltRand(normalize(vec3(Rw.x, 0., Rw.z))) :
    #ifdef USE_FOG
      fogColor;
    #else
      uHimmel;
    #endif
    radiance = mix(hor, uHimmel, smoothstep(0., .7, Rw.y));
  #endif
  // Deckel gegen grelle Einzelflecken in der Himmelskarte; die Sonne selbst glitzert über das gerichtete Licht
  if (welt[0].w > .5) { float mx = 1.35*max(dot(welt[1].rgb, vec3(.333)), dot(welt[2].rgb, vec3(.333))), rl = dot(radiance, vec3(.333)); radiance *= min(1., mx/max(rl, 1e-4)); }
  #ifdef UFERSPIEGEL
    vec2 rd = normalize(Rw.xz + 1e-4); vec3 Rf = reflect(-zK, normalize(vec3(Nw.x*.55, 1., Nw.z*.55))); float st = 0., ne = max(Rf.y, .012)/max(length(Rf.xz), .05); vec2 q = P; float d = fl.w*160.; if (art > 0) d = max(d, 7.);
    if (ne*d < 30.) { for (int i = 0; i < 4; i++) { float s = max(d, 5.); st += s; q += rd*s; d = texture2D(uFluss, (q - WELT0)/G).w*160.; }
    st += d; vec2 bz = q + rd*12.; float n = textureLod(uDetail, vec3(bz*.034, 8.), 2.).y, baum = texture2D(uFluss, (bz - WELT0)/G).z*22.*(.35 + 1.2*n) + .8;
    float um = 1. - smoothstep(.5, 1.25, ne*st/baum); um *= 1. - smoothstep(500., 1000., st);
    if (um > .003) { vec3 uf = textureLod(uOrtho, (q + rd*14. - WELT0)/G, 3.).rgb; uf = tonung(uf)*vec3(.36, .47, .29); radiance = mix(radiance, uf*(irradiance*RECIPROCAL_PI + directionalLights0()*.16), um*.8); } }
  #endif
}
`;

/* ------------------------------------------------------------------ Störungen (Ringe, Kielwasser, Schaum) in eine Textur um die Kamera */
const STOER_VS = /* glsl */`
attribute vec4 aA, aB, aC; uniform vec4 uB; uniform float uZeit; varying vec2 q; varying vec4 vA; varying vec2 vD; varying float vR;
void main(){ float alt = uZeit - aA.z, t = alt/max(aA.w, .01); if (alt < 0. || t >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float r = aB.y + aB.z*alt; vec2 m = aA.xy + aC.zw*alt; vec2 o = position.xy*r; if (aB.x > 1.5) o = aC.xy*position.x*r + vec2(-aC.y, aC.x)*position.y*max(.7, r*.62); q = position.xy; vR = r; vD = aC.xy; vA = vec4(aB.x, t, aB.w, fract(aA.z*7.13 + aA.x)); gl_Position = vec4((m + o - uB.xy)/uB.z*2., 0., 1.); }`;
const STOER_FS = /* glsl */`
varying vec2 q; varying vec4 vA; varying vec2 vD; varying float vR;
void main(){ float l = length(q), t = vA.y, s = vA.z, aus = (1. - t)*(1. - t); vec4 c = vec4(0.);
  if (vA.x < .5) { if (l > 1.) discard; float x = (l - .78)*vR, w = .16 + .1*vR, e = exp(-x*x/(w*w)*1.2); c.xy = q/max(l, .01)*sin(x/w*3.4)*e*aus*s; c.z = 0.; }
  else if (vA.x < 1.5) { if (l > 1.) discard; float e = smoothstep(1., .15, l); c.z = e*aus*s*smoothstep(0., .05, t); vec2 g = q*9. + vA.w*40.; c.xy = vec2(sin(g.x + 2.*sin(g.y)), cos(g.y + 2.*sin(g.x)))*.12*e*aus*s; }
  else { vec2 n = vec2(-vD.y, vD.x); float y = q.y, e = exp(-y*y*5.)*smoothstep(1., .35, abs(q.x)); c.xy = n*sin(y*5.2)*e*(1. - t)*smoothstep(0., .06, t)*s*.6; c.z = max(0., .55 - abs(y + .1)*1.6)*e*s*.6*smoothstep(.35, .0, t); }
  gl_FragColor = c; }`;

const TROPF_VS = /* glsl */`
attribute vec4 aP, aV; uniform float uZeit, uSkala; varying float vL; varying float vN;
void main(){ float t = uZeit - aP.w; vec3 p = aP.xyz + vec3(aV.xyz)*t; p.y -= 4.9*t*t; float gr = abs(aV.w), dau = gr > .3 ? .9 : 1.7; vL = 1. - t/dau; vN = step(.3, gr); vec4 m = modelViewMatrix*vec4(p, 1.); gl_Position = projectionMatrix*m; gl_PointSize = min(160., gr*(1. + vN*t*2.2)*uSkala/max(.2, -m.z)); if (t < 0. || t > dau || p.y < aP.y - .25) gl_Position = vec4(2., 2., 2., 1.); }`;
const TROPF_FS = /* glsl */`
uniform vec3 uLicht; varying float vL; varying float vN;
void main(){ vec2 p = gl_PointCoord*2. - 1.; float l = dot(p, p); if (l > 1.) discard; float a = mix(smoothstep(1., .3, l)*.85, (1. - l)*(1. - l)*.26, vN)*smoothstep(0., .35, vL); gl_FragColor = vec4(uLicht*(1. + .35*(-p.y)*(1. - vN)), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export default {
  id: 'water', _bis: -1, _tbis: -1,

  async init(ctx) {
    this.ctx = ctx; const { THREE, scene, world, renderer } = ctx, tu = ctx.terrain?.u; if (!tu) { console.warn('[wasser] ohne Gelände kein Wasser'); return; }
    const baeume = await fetch(new URL('data/trees.bin', document.baseURI)).then((r) => (r.ok && !/html/.test(r.headers.get('content-type') ?? '') ? r.arrayBuffer() : null)).then((b) => b && new Int16Array(b, 0, b.byteLength >> 1)).catch(() => null);
    this._fluss(THREE, world, baeume); const geo = this._netz(THREE, world); if (!geo) return;
    // Wellentextur einmal zeichnen
    const rt = new THREE.WebGLRenderTarget(512, 512, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: [1, 2, 4][ctx.quality] }), wm = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: WELLEN_FS, depthTest: false, depthWrite: false });
    const s1 = new THREE.Scene(), kam = this.kam = new THREE.Camera(), q1 = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), wm); q1.frustumCulled = false; s1.add(q1); const alt = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(s1, kam); renderer.setRenderTarget(alt); wm.dispose();
    const u = this.u = { uWellen: { value: rt.texture }, uFluss: { value: this.flT }, uStoer: { value: null }, uStoerB: { value: new THREE.Vector4(0, 0, 160, 0) }, uZeit: { value: 0 }, uRegen: U.rain, uEis: { value: +edition.winter }, uWind: { value: new THREE.Vector2(1, .3) }, uHimmel: U.skyColor };
    this._stoerung(THREE); u.uStoer.value = this.st.rt.texture; this._tropfen(THREE);
    const m = this.material = new THREE.MeshStandardMaterial({ transparent: true, depthWrite: true, roughness: .1, metalness: 0, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4, defines: { STANDARD: '', TROCKEN: '', ...(ctx.quality ? { UFERSPIEGEL: '' } : {}) } });
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, tu, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aF; varying vec3 vW; varying vec3 vF;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 1., 0.);').replace('#include <begin_vertex>', 'vec3 transformed = position; vW = transformed; vF = aF;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + WASSER_PARS).replace('#include <map_fragment>', WASSER_MAP).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rauW;')
        .replace('void main() {', 'vec3 directionalLights0() {\n#if NUM_DIR_LIGHTS > 0\nreturn directionalLights[0].color;\n#else\nreturn vec3(0.);\n#endif\n}\nvoid main() {')
        .replace('#include <normal_fragment_begin>', 'float faceDirection = gl_FrontFacing ? 1. : -1.; vec3 normal = normalize((viewMatrix*vec4(Nw*faceDirection, 0.)).xyz), nonPerturbedNormal = normalize((viewMatrix*vec4(0., faceDirection, 0., 0.)).xyz);')
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor = vec3(mix(.021, .03*(1. - eisSchnee), eis)); material.specularF90 = mix(.94, .5*(1. - eisSchnee), eis);')
        .replace('#include <lights_fragment_end>', WASSER_SPIEGEL + '#include <lights_fragment_end>')
        .replace('#include <opaque_fragment>', 'if (!gl_FrontFacing) { outgoingLight = totalDiffuse*1.6; diffuseColor.a = .75; } else { float fz = pow(1. - max(0., dot(zK, Nw)), 5.)*(1. - eis*.8); diffuseColor.a = max(diffuseColor.a, min(.9, fz)*smoothstep(0., .1, tief)); }\n#include <opaque_fragment>'); };
    const w = this.mesh = new THREE.Mesh(geo, m); w.name = 'wasser'; w.receiveShadow = true; w.renderOrder = -10; w.frustumCulled = false; w.matrixAutoUpdate = false; w.raycast = () => {}; scene.add(w); ctx.bus.on('edition', () => { u.uEis.value = +edition.winter; });
    ctx.bus.on('player:splash', (e) => { const p = e?.x != null ? e : e?.pos ?? ctx.player?.pos; if (p) this.splash(p.x, p.y ?? world.waterLevel(p.x, p.z) ?? 0, p.z, e?.size ?? 1); });
  },

  /* ---- alle Polygone zu einem Netz; Punktdaten: Fließrichtung (Bäche) und Art */
  _netz(THREE, world) {
    const pos = [], aF = [], idx = [], V = (p) => { const r = []; for (let i = 0; i < p.length; i += 2) r.push(new THREE.Vector2(p[i], p[i + 1])); return r; };
    for (const b of world.water?.bodies ?? []) {
      if (!b.o || b.o.length < 6) continue; const art = ART[b.k] ?? 1, o = V(b.o), hs = (b.h ?? []).filter((h) => h.length >= 6).map(V), n0 = pos.length / 3; let f = [0, 0]; if (art === 3) { const h = Math.max(1, (o.length >> 1) - 1), dx = o[h].x - o[0].x, dz = o[h].y - o[0].y, l = Math.hypot(dx, dz) || 1; f = [dx / l, dz / l]; }
      let tri; try { tri = THREE.ShapeUtils.triangulateShape(o, hs); } catch { continue; } const alle = [o, ...hs].flat(); // triangulateShape entfernt doppelte Endpunkte selbst
      for (const p of alle) { pos.push(p.x, b.y, p.y); aF.push(f[0], f[1], art); }
      for (const [a, c, d] of tri) { const A = alle[a], B = alle[c], C = alle[d]; if ((B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x) > 0) idx.push(n0 + a, n0 + d, n0 + c); else idx.push(n0 + a, n0 + c, n0 + d); }
    }
    if (!idx.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aF', new THREE.Float32BufferAttribute(aF, 3)); g.setIndex(idx); g.computeBoundingSphere(); this.dreiecke = idx.length / 3; return g;
  },

  /* ---- Raster 16 m: RG Strömung, B Höhe der Uferkulisse (Bäume, /22 m), A Abstand zum Ufer (0..160 m) */
  _fluss(THREE, world, baeume) {
    const d = new Uint8Array(FW * FH * 4), nah = new Float32Array(FW * FH).fill(1e9), l = world.water?.river?.line ?? [], br = world.water?.river?.width ?? []; for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = 128;
    for (let k = 2; k < l.length; k += 2) { const ax = l[k - 2], az = l[k - 1], ex = l[k] - ax, ez = l[k + 1] - az, L = Math.hypot(ex, ez) || 1, w = br[k / 2] ?? 110, mx = ax + ex / 2, mz = az + ez / 2, R = 20, ci = Math.round((mx - X0) / FS), cj = Math.round((mz - Z0) / FS);
      for (let j = Math.max(0, cj - R); j <= Math.min(FH - 1, cj + R); j++) for (let i = Math.max(0, ci - R); i <= Math.min(FW - 1, ci + R); i++) { const x = X0 + (i + .5) * FS, z = Z0 + (j + .5) * FS, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (L * L))), q = Math.hypot(x - ax - ex * t, z - az - ez * t), o = j * FW + i; if (q < nah[o]) { nah[o] = q; const v = Math.max(0, Math.min(1, 1.25 - q / (w * .5))); const f = 127 * (.07 + .93 * v * v * (3 - 2 * v)); d[o * 4] = 127.5 + f * ex / L; d[o * 4 + 1] = 127.5 + f * ez / L; } } }
    // Abstand zum Ufer (Chamfer) aus den Wasserknoten
    const a = new Float32Array(FW * FH).fill(0), W = 2561; for (const n of this.ctx.terrain?.gross ?? []) { const i = ((n % W) / 4) | 0, j = ((n / W) / 4) | 0; if (i < FW && j < FH) a[j * FW + i] = 1e3; }
    const m = (o, p, c) => { if (a[p] + c < a[o]) a[o] = a[p] + c; };
    for (let j = 1; j < FH - 1; j++) for (let i = 1; i < FW - 1; i++) { const o = j * FW + i; if (a[o]) { m(o, o - 1, 16); m(o, o - FW, 16); m(o, o - FW - 1, 22.6); m(o, o - FW + 1, 22.6); } }
    for (let j = FH - 2; j > 0; j--) for (let i = FW - 2; i > 0; i--) { const o = j * FW + i; if (a[o]) { m(o, o + 1, 16); m(o, o + FW, 16); m(o, o + FW + 1, 22.6); m(o, o + FW - 1, 22.6); } }
    for (let o = 0; o < a.length; o++) d[o * 4 + 3] = Math.min(255, a[o] / 160 * 255);
    // Uferkulisse: höchster Baum je Zelle, etwas verteilt
    const b = new Float32Array(FW * FH); if (baeume) for (let k = 0; k + 3 < baeume.length; k += 4) { const i = Math.floor((baeume[k] / 5 - X0) / FS), j = Math.floor((baeume[k + 1] / 5 - Z0) / FS); if (i >= 0 && j >= 0 && i < FW && j < FH) b[j * FW + i] = Math.max(b[j * FW + i], baeume[k + 2] / 10); }
    for (let j = 1; j < FH - 1; j++) for (let i = 1; i < FW - 1; i++) { const o = j * FW + i, h = b[o] * .5 + (b[o - 1] + b[o + 1] + b[o - FW] + b[o + FW]) * .16; d[o * 4 + 2] = Math.min(255, h / 22 * 255); }
    this.fl = d; const t = this.flT = new THREE.DataTexture(d, FW, FH); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  },

  _stoerung(THREE) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = MARKEN;
    const at = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MARKEN * 4).fill(-99), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }, A = at('aA'), B = at('aB'), C = at('aC');
    const m = new THREE.ShaderMaterial({ vertexShader: STOER_VS, fragmentShader: STOER_FS, uniforms: { uB: this.u.uStoerB, uZeit: this.u.uZeit }, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, side: THREE.DoubleSide, toneMapped: false });
    const o = new THREE.Mesh(g, m), s = new THREE.Scene(); o.frustumCulled = false; s.add(o); this.st = { rt: new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }), s, A, B, C, n: 0, spur: [] };
  },
  _tropfen(THREE) {
    const g = new THREE.BufferGeometry(), at = (n) => { const a = new THREE.BufferAttribute(new Float32Array(TROPFEN * 4).fill(-99), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }; this.tr = { P: at('aP'), V: at('aV'), n: 0 }; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TROPFEN * 3), 3));
    const m = new THREE.ShaderMaterial({ vertexShader: TROPF_VS, fragmentShader: TROPF_FS, uniforms: { uZeit: this.u.uZeit, uSkala: { value: 600 }, uLicht: { value: new THREE.Color(1, 1, 1) } }, transparent: true, depthWrite: false }); const p = this.tropf = new THREE.Points(g, m); p.frustumCulled = false; p.visible = false; p.raycast = () => {}; p.name = 'spritzer'; this.ctx.scene.add(p);
  },
  /** Marke eintragen: art 0 Ring, 1 Schaum, 2 Wellenkamm */
  _marke(art, x, z, dauer, r0, wachs, kraft, dx = 1, dz = 0, vx = 0, vz = 0, spaet = 0) {
    const s = this.st; if (!s) return; const i = s.n * 4, t = this.ctx.time.now + spaet; s.n = (s.n + 1) % MARKEN; s.A.array.set([x, z, t, dauer], i); s.B.array.set([art, r0, wachs, kraft], i); s.C.array.set([dx, dz, vx, vz], i); s.neu = true; this._bis = Math.max(this._bis, t + dauer);
  },

  /** kleiner Höhenversatz der Oberfläche in m (Boote schaukeln lassen) */
  wave(x, z, t = this.ctx?.time.now ?? 0) { const a = this._amp ?? .035; return a * (.5 * Math.sin(x * .35 + z * .21 - t * 1.1) + .3 * Math.sin(-x * .23 + z * .52 - t * 1.5) + .2 * Math.sin(x * .9 + z * .7 - t * 2.3)); },
  /** Trägt es? Nein. Aber es liegt da: 0 = offenes Wasser, 1 = Eis (Näherung für Tiere und Boote) */
  eis(x, z) { if (!edition.winter) return 0; const t = this.ctx.world.waterDepth(x, z); if (!t) return 0; const f = this.flow(x, z), weit = Math.hypot(f.x, f.z) > .02 ? .55 : .9; return Math.max(0, Math.min(1, (weit - t) / (weit * .4))); },
  /** Strömung in m/s, 0 abseits der Elbe */
  flow(x, z, out = { x: 0, z: 0 }) { const i = Math.floor((x - X0) / FS), j = Math.floor((z - Z0) / FS); out.x = out.z = 0; if (this.fl && i >= 0 && j >= 0 && i < FW && j < FH) { const o = (j * FW + i) * 4; out.x = (this.fl[o] - 127.5) / 127 * 1.1; out.z = (this.fl[o + 1] - 127.5) / 127 * 1.1; } return out; },
  /** Ringwelle, stärke 0..1+ */
  ripple(x, z, strength = .5) { const s = Math.min(1.6, strength); this._marke(0, x, z, 1.6 + s * 1.6, .12 + s * .15, .75 + s * .55, .22 + s * .25); },
  /** Kielwasser: jedes Bild mit Heckposition, Blickrichtung und Tempo (m/s) rufen */
  wake(x, z, heading, speed) {
    const v = Math.abs(speed); if (!this.st || v < .35) return; const t = this.ctx.time.now, sp = this.st.spur; let e = null; for (const q of sp) if ((q.x - x) ** 2 + (q.z - z) ** 2 < 36 && t - q.t < 1.5) { e = q; break; }
    if (!e) { e = sp.length > 24 ? sp.shift() : {}; e.x = x; e.z = z; sp.push(e); } const d = Math.hypot(x - e.x, z - e.z); e.t = t; if (d < .55 + v * .07) return; e.x = x; e.z = z;
    const k = Math.min(1, v / 7), r = speed < 0 ? Math.PI : 0, h = heading + r, fx = -Math.sin(h), fz = -Math.cos(h), b = .35 + k * .5, zu = (Math.random() - .5) * .3;
    this._marke(1, x + zu, z - zu, 2.5 + k * 7, .4 + b, .14 + k * .26, .16 + k * .42); if (v > 1.2) for (const s of [-1, 1]) { const c = Math.cos(.34), n = Math.sin(.34) * s, dx = fx * c - fz * n, dz = fz * c + fx * n, q = v * .33 * s; this._marke(2, x + fx * .6 - fz * b * s, z + fz * .6 + fx * b * s, 3 + k * 5, .9 + d * .8 + k * .4, .2, .3 + k * .75, dx, dz, -fz * q, fx * q); }
  },
  /** Wasser spritzt: größe 1 = Mensch springt hinein, 3 = Auto */
  splash(x, y, z, size = 1) {
    const T = this.tr, t = this.ctx.time.now; if (!T) return; if (this._sp && t - this._sp[2] < .25 && Math.hypot(x - this._sp[0], z - this._sp[1]) < 1.5) return; this._sp = [x, z, t];
    const n = Math.min(110, Math.round(22 + size * 30)), w = Math.sqrt(Math.max(.1, size)); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, nebel = i % 6 === 0, s = (.5 + Math.random() * 1.5) * w, k = T.n * 4; T.n = (T.n + 1) % TROPFEN; T.P.array.set([x + Math.cos(a) * .25 * w, y + .03, z + Math.sin(a) * .25 * w, t + Math.random() * .06], k); T.V.array.set([Math.cos(a) * s * (nebel ? .7 : 1.1), (nebel ? 1.6 : 2 + Math.random() * 3.2) * w, Math.sin(a) * s * (nebel ? .7 : 1.1), nebel ? .5 * w + .3 : (.03 + Math.random() * .055) * Math.min(1.6, w)], k); }
    T.P.needsUpdate = T.V.needsUpdate = true; this._tbis = t + 2; this._marke(1, x, z, 2.5 + size, .3 * w, .55 * w, .9); this._marke(0, x, z, 2.6, .3 * w, 1.1 + .3 * w, .6); this._marke(0, x, z, 2.8, .1, .9 + .3 * w, .5, 1, 0, 0, 0, .28); this._marke(0, x, z, 3, .1, .8 + .2 * w, .35, 1, 0, 0, 0, .6);
  },

  late(dt, ctx) {
    const u = this.u; if (!u || !this.mesh) return; const t = ctx.time.now, w = ctx.sky?.wind, wx = w?.x ?? U.wind.value.x, wz = w?.z ?? U.wind.value.y, l = Math.hypot(wx, wz) || 1, st = Math.min(2.4, .5 + l * .22); u.uZeit.value = t; u.uWind.value.set(wx / l * st, wz / l * st); this._amp = .022 + .012 * Math.min(8, l);
    // Störungskarte nur, solange etwas lebt
    const an = t < this._bis, S = this.st, c = ctx.camera; u.uStoerB.value.w = an ? 1 : 0;
    if (an) { const r = ctx.renderer, e = c.matrixWorld.elements, h = Math.max(0, c.position.y - (ctx.world.height(c.position.x, c.position.z))), gr = h > 60 ? 420 : 160, tx = gr / 512, k = gr * .33, fl = Math.hypot(e[8], e[10]) || 1; u.uStoerB.value.set(Math.round((c.position.x - e[8] / fl * k) / tx) * tx, Math.round((c.position.z - e[10] / fl * k) / tx) * tx, gr, 1);
      if (S.neu) { S.A.needsUpdate = S.B.needsUpdate = S.C.needsUpdate = true; S.neu = false; }
      const rt = r.getRenderTarget(), ac = r.autoClear, al = r.getClearAlpha(), sm = r.shadowMap.autoUpdate; r.getClearColor(this._cc ??= new ctx.THREE.Color()); r.autoClear = true; r.shadowMap.autoUpdate = false; r.setClearColor(0, 0); r.setRenderTarget(S.rt); r.render(S.s, this.kam); r.setRenderTarget(rt); r.setClearColor(this._cc, al); r.autoClear = ac; r.shadowMap.autoUpdate = sm; }
    this.tropf.visible = t < this._tbis; if (this.tropf.visible) { const m = this.tropf.material.uniforms; m.uSkala.value = ctx.renderer.domElement.height / (2 * Math.tan(c.fov * Math.PI / 360)); const n = U.night.value; m.uLicht.value.copy(U.horizonColor.value).lerp(U.skyColor.value, .06); const g = m.uLicht.value, q = (g.r + g.g + g.b) / 3; g.setRGB(q + (g.r - q) * .4, q + (g.g - q) * .4, q + (g.b - q) * .4).multiplyScalar(1.15 - .3 * n); }
  },
};
