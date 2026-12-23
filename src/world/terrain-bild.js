// Luftbilder auf der Grafikkarte klein halten. Ein fertig geladenes Bild (RGBA, 32 Bit je Punkt) wird dort selbst in BC1-Blöcke gepackt (4 Bit je Punkt), samt allen Mip-Stufen.
// Kann die Karte kein BC1 (Telefone), kommt stattdessen das halb so große Bild. Auf „hoch" bleibt alles, wie es ist.
//   bild(ctx, textur) -> Uniform {value}: wer später eine feinere Textur hineinsetzt (main.js, schaerfen), bekommt sie ebenfalls gepackt.
//   packe(ctx, textur, ruhig) -> Promise<Textur>
const FS = /* glsl */`
precision highp float; precision highp int; uniform sampler2D uB; uniform int uL; uniform ivec2 uG; layout(location = 0) out highp uvec4 aus;
vec3 srgb(vec3 c){ return mix(c*12.92, 1.055*pow(max(c, vec3(1e-5)), vec3(1./2.4)) - .055, step(vec3(.0031308), c)); }
uint r565(vec3 c){ uvec3 q = uvec3(clamp(c, 0., 1.)*vec3(31., 63., 31.) + .5); return q.r << 11 | q.g << 5 | q.b; }
vec3 a565(uint v){ return vec3(float(v >> 11 & 31u)/31., float(v >> 5 & 63u)/63., float(v & 31u)/31.); }
vec3 p[16];
/** Endpunkte -> zwei Wörter, Fehler und Ausgleichsrechnung für die nächste Runde */
uvec2 wort(vec3 a, vec3 b, out float fehler, out vec3 na, out vec3 nb){
  uint x = r565(a), y = r565(b); if (x < y) { uint t = x; x = y; y = t; } vec3 f0 = a565(x), f1 = a565(y), f2 = (2.*f0 + f1)/3., f3 = (f0 + 2.*f1)/3.; uint k = 0u; fehler = 0.; float aa = 0., bb = 0., ab = 0.; vec3 xa = vec3(0.), xb = vec3(0.);
  for (int i = 0; i < 16; i++) { vec3 d0 = p[i] - f0, d1 = p[i] - f1, d2 = p[i] - f2, d3 = p[i] - f3; float e0 = dot(d0, d0), e1 = dot(d1, d1), e2 = dot(d2, d2), e3 = dot(d3, d3), m = min(min(e0, e1), min(e2, e3)); uint n = m == e0 ? 0u : m == e1 ? 1u : m == e2 ? 2u : 3u; if (x == y) n = 0u; k |= n << uint(2*i); fehler += m;
    float w = n == 0u ? 1. : n == 1u ? 0. : n == 2u ? 2./3. : 1./3., v = 1. - w; aa += w*w; bb += v*v; ab += w*v; xa += w*p[i]; xb += v*p[i]; }
  float D = aa*bb - ab*ab; na = f0; nb = f1; if (abs(D) > 1e-4) { na = (xa*bb - xb*ab)/D; nb = (xb*aa - xa*ab)/D; } return uvec2(x | y << 16, k); }
uvec2 block(ivec2 b){
  vec3 m = vec3(0.); for (int i = 0; i < 16; i++) { p[i] = srgb(texelFetch(uB, min(b*4 + ivec2(i & 3, i >> 2), uG - 1), uL).rgb); m += p[i]; } m /= 16.;
  vec3 xx = vec3(0.), xy = vec3(0.); for (int i = 0; i < 16; i++) { vec3 d = p[i] - m; xx += d*d; xy += d*d.gbr; } vec3 v = xx + 1e-6; for (int i = 0; i < 5; i++) { v = vec3(dot(v, vec3(xx.r, xy.r, xy.b)), dot(v, vec3(xy.r, xx.g, xy.g)), dot(v, vec3(xy.b, xy.g, xx.b))); v /= max(max(abs(v.r), abs(v.g)), max(abs(v.b), 1e-9)); } v = normalize(v + 1e-9);
  float lo = 1e9, hi = -1e9; for (int i = 0; i < 16; i++) { float t = dot(p[i] - m, v); lo = min(lo, t); hi = max(hi, t); } float r = (hi - lo)/20.;
  float e, f, g; vec3 a, c, h, q; uvec2 w = wort(m + v*(hi - r), m + v*(lo + r), e, a, c), w2 = wort(a, c, f, h, q); if (f < e) { w = w2; e = f; w2 = wort(h, q, g, a, c); if (g < e) w = w2; } return w; }
void main(){ ivec2 q = ivec2(gl_FragCoord.xy); aus = uvec4(block(ivec2(q.x*2, q.y)), block(ivec2(q.x*2 + 1, q.y))); }`;

const groesse = (t) => [t.image?.width ?? 0, t.image?.height ?? 0], naechstesBild = () => new Promise((r) => setTimeout(r, 20));

function flaeche(THREE, m) { const s = new THREE.Scene(), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; s.add(q); return { s, k: new THREE.Camera(), weg() { q.geometry.dispose(); m.dispose(); } }; }
function zeichne(r, rt, f) { const alt = r.getRenderTarget(), ac = r.autoClear, sa = r.shadowMap.autoUpdate; r.autoClear = false; r.shadowMap.autoUpdate = false; r.setRenderTarget(rt); r.render(f.s, f.k); r.setRenderTarget(alt); r.autoClear = ac; r.shadowMap.autoUpdate = sa; }

/** ruhig: im laufenden Spiel in Streifen packen, zwischen den Bildern Luft lassen */
export async function packe(ctx, tex, ruhig = false) {
  const { THREE, renderer } = ctx, [w, h] = groesse(tex), bc = renderer.extensions.has('WEBGL_compressed_texture_s3tc') && renderer.extensions.has('WEBGL_compressed_texture_s3tc_srgb'), wie = (t) => { for (const k of ['colorSpace', 'flipY', 'wrapS', 'wrapT', 'magFilter', 'anisotropy']) t[k] = tex[k]; t.minFilter = THREE.LinearMipmapLinearFilter; t.packt = true; return t; };
  renderer.initTexture(tex);
  if (!bc || w % 8 || h % 8) { // halb so groß
    const f = flaeche(THREE, new THREE.ShaderMaterial({ uniforms: { uB: { value: tex } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 v; uniform sampler2D uB; void main(){ gl_FragColor = textureLod(uB, v, 1.); }', depthTest: false, depthWrite: false, toneMapped: false })), rt = new THREE.WebGLRenderTarget(w >> 1, h >> 1, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, colorSpace: tex.colorSpace, wrapS: tex.wrapS, wrapT: tex.wrapT, anisotropy: tex.anisotropy }); rt.texture.internalFormat = 'SRGB8_ALPHA8';
    zeichne(renderer, rt, f); f.weg(); const t = wie(rt.texture); t.addEventListener('dispose', () => rt.dispose()); return t;
  }
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { uB: { value: tex }, uL: { value: 0 }, uG: { value: new THREE.Vector2() } }, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: FS, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false }), f = flaeche(THREE, m), stufen = [];
  for (let l = 0, W = w, H = h; W % 8 === 0 && H >= 4; l++, W >>= 1, H >>= 1) {
    const bw = W / 8, bh = Math.ceil(H / 4), rt = new THREE.WebGLRenderTarget(bw, bh, { depthBuffer: false, format: THREE.RGBAIntegerFormat, type: THREE.UnsignedIntType, internalFormat: 'RGBA32UI', minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }), d = new Uint32Array(bw * bh * 4), n = ruhig ? Math.ceil(bw * bh / 8e4) : 1; m.uniforms.uL.value = l; m.uniforms.uG.value.set(W, H); m.uniformsNeedUpdate = true;
    if (n > 1) { rt.scissorTest = true; for (let i = 0; i < n; i++) { const y = Math.floor(bh * i / n); rt.scissor.set(0, y, bw, Math.floor(bh * (i + 1) / n) - y); zeichne(renderer, rt, f); await naechstesBild(); } } else zeichne(renderer, rt, f);
    await renderer.readRenderTargetPixelsAsync(rt, 0, 0, bw, bh, d); rt.dispose(); stufen.push({ data: new Uint8Array(d.buffer), width: W, height: H });
  }
  f.weg(); const t = wie(new THREE.CompressedTexture(stufen, w, h, THREE.RGB_S3TC_DXT1_Format, THREE.UnsignedByteType)); t.needsUpdate = true; renderer.initTexture(t); t.mipmaps = stufen.map(({ width, height }) => ({ data: null, width, height })); return t; // die Karte hat die Daten, der Hauptspeicher kann sie vergessen
}

/** Uniform, die jedes große Bild packt, das man hineinsetzt */
export async function bild(ctx, tex) {
  let jetzt = tex; const voll = (t) => ctx.quality < 2 && t?.isTexture && !t.packt && groesse(t)[0] >= 1024;
  const tausch = async (t, ruhig) => { try { const n = await packe(ctx, t, ruhig); if (jetzt !== t) return n.dispose(); jetzt = n; t.dispose(); } catch (e) { console.warn('[gelände] Luftbild bleibt ungepackt:', e.message); } };
  if (voll(tex)) await tausch(tex, false);
  return { get value() { return jetzt; }, set value(t) { jetzt = t; if (voll(t)) tausch(t, true); } };
}
