// Bolle im Nacken: macht den Verfolger sichtbar, solange er hinter einem fährt und man selbst nach vorn schaut. Drei Dinge, alle ohne Einfluss auf das Fahren.
//
// const S = spiegel(s, { W })     W = { fahndung, kino, unterwegs, … } aus missionen.js, räumt sich mit der Szene selbst weg
//   1. Rückspiegel: runder Schwalbenspiegel über dem Tacho mit echtem Bild nach hinten und dem Abstand in Metern. Geht von selbst auf, sobald ein Verfolger näher als NAH ist und nicht ohnehin im Bild steht.
//   2. Blaulicht: Fächer aus Strahlen vom Verfolger auf Pflaster und Hauswände. Zwei Balken laufen gegeneinander um, dazu sein Fernlicht mit eurem Schatten darin. Ein Zeichenaufruf.
//   3. Passanten vor euch sehen an euch vorbei nach hinten und zeigen auf ihn.
//   S.stat { ms, je, n, an, seite }   ms = Kosten eines Spiegelbilds, je = umgelegt auf jedes Bild des Spiels, n = Zeichenaufrufe, seite = Pixel
//
// Kosten: Das Spiegelbild ist klein, reicht nur WEIT Meter und wird nur alle paar Bilder gezeichnet. Der Takt richtet sich nach der gemessenen Zeit, damit es je Bild unter KONTO Millisekunden bleibt.
// Schatten, Weltmatrizen und Häuserhorizont rechnet es nicht neu. Es benutzt dieselben Grafikprogramme wie das Hauptbild (gleiche Art Ziel), deshalb wird nichts zusätzlich übersetzt.
import * as THREE from 'three';
import { U, GLSL_WELT, pass, blit } from '../gfx/welt.js';

const { sin, cos, abs, min, max, hypot, atan2, PI, round, sign } = Math, still = () => {}, klemm = (v, a, b) => v < a ? a : v > b ? b : v, wk = (a) => atan2(sin(a), cos(a));
const NAH = 62, WEIT = 95, KONTO = 1, FAEHRT = new Set(['folgt', 'hinter', 'neben', 'schiesst']), RUND = 2 * PI * .5; // Umlauf des Blaulichts: jeder Balken streicht einmal je Sekunde nach vorn, zusammen unter drei Blitzen
const el = (h) => { const d = document.createElement('template'); d.innerHTML = h.trim(); return d.content.firstElementChild; };

const GLAS = GLSL_WELT + /* glsl */`
#include <tonemapping_pars_fragment>
varying vec2 vUv; uniform sampler2D t; uniform vec4 o; // roh (Farben sind schon fertig), Deckung, Blaulicht, Zeit
void main() {
	vec2 q = vUv * 2. - 1.; float d = dot( q, q ); if ( d > 1. ) discard;
	vec2 u = q * ( .9 + .1 * d ); vec3 c = texture2D( t, vec2( .5 - u.x * .5, .5 + u.y * .5 ) ).rgb; if ( o.x < .5 ) c = CustomToneMapping( c );
	c = mix( c * .97 + vec3( .01, .014, .016 ), vec3( .02, .05, .06 ), smoothstep( .62, 1., d ) * .6 ); c += vec3( .05, .2, .6 ) * o.z * smoothstep( .3, 1., d ) * .5; c += .1 * smoothstep( .1, 0., abs( q.x * .7 + q.y - .62 ) ) * smoothstep( 1., .5, d );
	gl_FragColor = vec4( c, o.y * smoothstep( 1., .97, d ) );
	if ( o.x < .5 ) { gl_FragColor = linearToOutputTexel( gl_FragColor ); }
}`;
const LICHT_V = /* glsl */`attribute vec2 aG; varying vec3 vP; varying vec2 vG; void main() { vP = position; vG = aG; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1. ); }`;
const LICHT_F = /* glsl */`uniform vec4 uW, uL; uniform vec3 uS; varying vec3 vP; varying vec2 vG; // uW: x, z, Blick, Blaulicht | uL: Winkel der beiden Balken, Fernlicht, Helligkeit | uS: Spieler x, z, halbe Breite
void main() {
	vec2 d = vP.xz - uW.xy; float l = length( d ), a = atan( - d.x, - d.y ) - uW.z; a -= 6.2831853 * floor( a / 6.2831853 + .5 );
	float f = smoothstep( 1.8, 5., l ) * smoothstep( 47., 34., l ) / ( 1.45 + l * l / 400. ), h = exp( - max( vG.y - 3., 0. ) * .24 ), b = pow( abs( cos( .5 * ( a - uL.x ) ) ), 90. ) + pow( abs( cos( .5 * ( a - uL.y ) ) ), 90. );
	vec3 c = vec3( .03, .19, 1. ) * ( b * 1.5 + .07 ) * f * h * uW.w * mix( .26, 1., vG.y > .001 ? 1. : 0. );
	vec2 p = uS.xy - uW.xy; float lp = length( p ), ap = atan( - p.x, - p.y ) - uW.z, s = a - ap; s -= 6.2831853 * floor( s / 6.2831853 + .5 ); s = l > lp - .3 ? smoothstep( uS.z, uS.z + .3, abs( s ) * lp ) : 1.;
	float w = exp( - a * a * 26. ) + .7 * exp( - ( abs( a ) - .1 ) * ( abs( a ) - .1 ) * 240. ); c += vec3( 1., .84, .58 ) * w * smoothstep( 2.6, 7., l ) * smoothstep( 44., 22., l ) / ( 1. + l * l / 260. ) * exp( - vG.y * .8 ) * uL.z * mix( .06, 1., s );
	gl_FragColor = vec4( c * vG.x * uL.w, 1. );
}`;

/** Fächer aus N Strahlen: je Lücke zwischen zwei Strahlen ein Streifen am Boden und einer an der Wand. Je Bild werden nur ein paar Strahlen neu gemessen */
class Faecher {
  constructor(ctx, wurzel) {
    this.ctx = ctx; const n = this.n = 41, R = this.R = 5, H = this.H = [0, 2.2, 5, 9], K = R + H.length, m = n - 1; this.K = K; this.W = Array.from({ length: n }, (_, i) => { const u = (i / m) * 2 - 1; return sign(u) * abs(u) ** 1.7 * 1.75; }); this.T = Array.from({ length: n }, () => null); this.V = new Float32Array(n - 1); this.i = 0;
    const g = this.g = new THREE.BufferGeometry(), idx = []; this.p = new Float32Array(m * 2 * K * 3); this.a = new Float32Array(m * 2 * K * 2); for (let j = 0; j < m; j++) for (let k = 0; k < K - 1; k++) { if (k === R - 1) continue; const a = j * 2 * K + k, b = a + K; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aG', new THREE.BufferAttribute(this.a, 2).setUsage(THREE.DynamicDrawUsage)); g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    this.u = { uW: { value: new THREE.Vector4() }, uL: { value: new THREE.Vector4() }, uS: { value: new THREE.Vector3() } }; const mat = this.mat = new THREE.ShaderMaterial({ vertexShader: LICHT_V, fragmentShader: LICHT_F, uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -12 }); mat.name = 'verfolgerlicht';
    const o = this.o = new THREE.Mesh(g, mat); o.name = 'verfolgerlicht'; o.frustumCulled = false; o.matrixAutoUpdate = false; o.renderOrder = 4; o.raycast = still; o.visible = false; wurzel.add(o); this.v = new THREE.Vector3(); this.d = new THREE.Vector3();
  }
  /** nächste Hauswand von (x, y, z) in Richtung a: { x, z, l, c } oder am Ende des Lichts */
  strahl(x, y, z, a) { const dx = -sin(a), dz = -cos(a); let l = 0; for (let k = 0; k < 3; k++) { const r = this.ctx.world.raycast(this.v.set(x + dx * l, y, z + dz * l), this.d.set(dx, 0, dz), 46 - l, { noTerrain: true }); if (!r) break; l += r.dist; if (r.collider && r.collider.type !== 'circle' && r.kind !== 'vehicle' && r.kind !== 'person' && r.collider.y1 - y > 1.6) return { x: x + dx * (l - .09), z: z + dz * (l - .09), l, c: r.collider }; l += .5; if (l > 44) break; } return { x: x + dx * 46, z: z + dz * 46, l: 46, c: null }; }
  spalte(j, r, T, y0, hoehe, x, z) { const { p, a, K, R, H } = this; let o = (j * 2 + r) * K; for (let k = 0; k < R; k++, o++) { const q = [.05, .2, .42, .7, 1][k], X = x + (T.x - x) * q, Z = z + (T.z - z) * q; p[o * 3] = X; p[o * 3 + 1] = (T.y ??= [])[k] ??= hoehe(X, Z) + .05; p[o * 3 + 2] = Z; a[o * 2] = 1; a[o * 2 + 1] = 0; } for (let k = 0; k < H.length; k++, o++) { p[o * 3] = T.x; p[o * 3 + 1] = T.y[R - 1] + H[k]; p[o * 3 + 2] = T.z; a[o * 2 + 1] = H[k]; } }
  /** gehört die Wand zwischen zwei Treffern zusammen? Sonst hinge dort ein Vorhang aus Licht in der Luft */
  wand(j) { const A = this.T[j], B = this.T[j + 1], da = A?.c && B?.c && (A.c === B.c ? abs(A.l - B.l) < 9 + max(A.l, B.l) * .3 : hypot(A.x - B.x, A.z - B.z) < 4.5) ? 1 : 0; this.V[j] = da; for (let i = max(0, j - 1); i <= min(this.n - 2, j + 1); i++) for (let r = 0; r < 2; r++) { const s = this.V[i] * (this.V[i + (r ? 1 : -1)] ?? 0); for (let k = this.R; k < this.K; k++) this.a[((i * 2 + r) * this.K + k) * 2] = s; } }
  miss(w, hoehe, zahl) {
    const y = w.v.pos.y + 1.3, m = this.n - 1; for (let q = 0; q < zahl; q++) { const i = this.i = (this.i + 1) % this.n, T = this.T[i] = this.strahl(w.x, y, w.z, w.h + this.W[i]); if (i > 0) { this.spalte(i - 1, 1, T, y, hoehe, w.x, w.z); this.wand(i - 1); } if (i < m) { this.spalte(i, 0, T, y, hoehe, w.x, w.z); if (this.T[i + 1]) this.wand(i); } } this.g.attributes.position.needsUpdate = this.g.attributes.aG.needsUpdate = true;
  }
  weg() { this.o.removeFromParent(); this.g.dispose(); this.mat.dispose(); }
}

export function spiegel(s, { W }) {
  const { ctx } = s, { ui, player, camera, scene, renderer: r } = ctx, F = W.fahndung, hud = ui.root.querySelector('.els-hud'), stat = { ms: 0, je: 0, n: 0, an: false, seite: 0, bilder: 0 };
  const rahmen = el(`<div class="ma-spiegel" hidden aria-hidden="true"><svg viewBox="0 0 120 150"><defs><linearGradient id="ma-chrom" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#fbf6ea"/><stop offset=".3" stop-color="#8d9694"/><stop offset=".5" stop-color="#e9e6da"/><stop offset=".72" stop-color="#5b6664"/><stop offset="1" stop-color="#c9ccc3"/></linearGradient></defs><path d="M69 112q7 18 3 38" class="k1"/><path d="M69 112q7 18 3 38" class="k2"/><circle cx="60" cy="60" r="55" class="r1"/><circle cx="60" cy="60" r="55" class="r2"/><circle cx="60" cy="60" r="50.500" class="r3"/></svg><i class="glas"></i><b class="ziffern"></b></div>`), glas = rahmen.querySelector('.glas'), zahl = rahmen.querySelector('b'); hud.append(rahmen);
  const kam = new THREE.PerspectiveCamera(22, 1, 1.9, WEIT), mat = pass(GLAS, { t: { value: null }, o: { value: new THREE.Vector4(0, 1, 0, 0) }, toneMappingExposure: { value: 1 } }, { transparent: true, blending: THREE.NormalBlending }), f = new Faecher(ctx, s.wurzel), farbe = new THREE.Color(), gross = new THREE.Vector2(), E = new Float32Array(24), v3 = new THREE.Vector3(), hoehe = (x, z) => F.hoehe(x, z);
  let ziel = null, k = 0, im = 0, tot = false, rt = null, roh = null, warte = 0, bilder = 0, gierig = 0, fov = 24, kreis = null, kreisT = 0, frisch = false, gaff = 1, t0 = 0, an0 = null, marke = ''; const hell = new Set();

  /** wer sitzt uns im Nacken? Bolle zuerst, sonst der Nächste */
  const wer = () => { let b = null; const p = s.pos; for (const w of F.W.values()) { if (!FAEHRT.has(w.art) && !(w.art === 'wartet' && w.u > 1)) continue; const d = hypot(w.x - p.x, w.z - p.z) - (w.wer === 'bolle' ? 40 : 0); if (!b || d < b.d) b = { w, d }; } return b?.w ?? null; };
  /** wessen Blaulicht flackert über die Wände? Auch wer noch hinter der Hausecke wartet, verrät sich */
  const lampe = () => { if (ziel) return ziel; for (const w of F.W.values()) if (w.art === 'lauert' || w.art === 'sperrt') return w; return null; };
  /** steht er im Hauptbild? */
  const imBild = (w) => { v3.set(w.x, w.v.pos.y + .9, w.z).project(camera); return v3.z < 1 && v3.z > -1 && abs(v3.x) < .93 && abs(v3.y) < .9 && (w.x - camera.position.x) * -camera.matrixWorld.elements[8] + (w.z - camera.position.z) * -camera.matrixWorld.elements[10] > 0; };

  s.tick((dt) => {
    const film = W.kino?.film, w = ziel = film || !W.unterwegs ? null : wer(), p = s.pos, v = player.vehicle, d = w ? max(0, hypot(w.fx - p.x, w.fz - p.z) - w.nase - (v?.dims?.l ?? 1.8) / 2) : 999;
    if (w && !ctx.cam.fn) im = klemm(im + (imBild(w) ? dt * 2.2 : -dt * 3), 0, 1); const an = !!w && !ctx.cam.fn && v && d < NAH && !player.locked && (stat.an ? im < .95 : im < .05); stat.an = an; k = klemm(k + (an ? dt * 4.2 : -dt * 5.5), 0, 1); if (!an && ctx.cam.fn) k = 0;
    if (w && d < NAH) { const m = `${round(d)} m`; if (m !== marke) { marke = m; zahl.textContent = m; } rahmen.classList.toggle('nah', d < 13); }
    // Fernlicht: Wer dicht auffährt, blendet auf
    if (w) { const auf = d < 17 && F.art === 'abhaengen' && (ctx.time.now % 3.4) < .9 && (ctx.time.now * 5 % 1) < .5; w.v.lightMode = 'on'; hell.add(w.v); f.u.uL.value.z = d < NAH ? auf ? .5 : .27 : 0; }
    const q = film || !W.unterwegs ? null : lampe(), weit = q ? hypot(q.x - camera.position.x, q.z - camera.position.z) : 999, blau = !!q && !!q.v.blueOn && weit < 105; f.o.visible = !!q && (blau || w && d < 40); if (q !== an0) { an0 = q; frisch = false; if (!w) f.u.uL.value.z = .27; }
    if (f.o.visible) { const t = ctx.time.now, u = f.u; f.miss(q, hoehe, frisch ? 5 : f.n); frisch = true; u.uW.value.set(q.x, q.z, q.h, blau ? 1 : 0); u.uL.value.x = t * RUND * 2; u.uL.value.y = -t * RUND * 2 + PI; u.uL.value.w = (ctx.quality === 0 ? .7 : 1.15) * (1 - .4 * (U.night.value ?? 0)) * (q.art === 'neben' ? .55 : 1); u.uS.value.set(p.x, p.z, v ? max(.34, (v.dims?.w ?? .7) / 2) : .3); } else frisch = false;
    if (blau && w && (gaff -= dt) <= 0) { gaff = .7; gaffen(w, p); }
  });
  /** Passanten vor euch sehen dem Verfolger entgegen, zwei zeigen mit dem Finger */
  const gaffen = (w, p) => { const P = ctx.peds, fx = -sin(player.heading), fz = -cos(player.heading); if (!P?.near) return; let n = 0; for (const q of P.near(p.x + fx * 19, p.z + fz * 19, 17)) { if (q.fremd || q.luft || q.sitz || !['geh', 'steh'].includes(q.zustand) || (q.gafft ?? -9) > ctx.time.now) continue; q.gafft = ctx.time.now + 5; if (q.zustand === 'geh') P.verhalten?.beginne?.(q, 'gucken', 2.6); q.richte(w.x, w.z); if (n++ % 2 === 0 && !q.dinge?.hund && !q.dinge?.rad) q.spiel('point', { once: true }); } };

  /** Bild nach hinten, vor dem Hauptbild gezeichnet (danach stellt der Himmel Horizont und Blickfeld ohnehin neu) */
  const male = (w) => {
    const v = player.vehicle, p = v?.pos ?? player.pos, h = v?.heading ?? player.heading, S = ctx.sicht, seit = -((v?.dims?.w ?? .7) / 2 + .28), x = p.x + cos(h) * seit - sin(h) * .35, z = p.z - sin(h) * seit - cos(h) * .35, d = hypot(w.x - x, w.z - z), a = klemm(wk(atan2(-(w.x - x), -(w.z - z)) - h - PI), -.62, .62), t = ctx.time.now, sp = abs(v?.speed ?? 0), soll = klemm(2 * Math.atan(1.75 / max(d, 3)) * 57.3, 13, 38), neu = t - t0 > .6; t0 = t;
    gierig = neu ? a : gierig + wk(a - gierig) * .45; fov = neu ? soll : fov + (soll - fov) * .3; kam.fov = fov; kam.position.set(x, p.y + (v?.kind === 'moto' || v?.kind === 'bike' ? 1.28 : 1.15), z); kam.rotation.set(-.035 + klemm((w.v.pos.y - p.y) / max(d, 6), -.12, .12) + sin(t * 31) * sp * .00012, h + PI + gierig + sin(t * 23) * sp * .0001, -(v?.roll ?? 0) * .35, 'YXZ'); kam.updateProjectionMatrix(); kam.updateMatrixWorld();
    const an = performance.now(), post = ctx.sky?.post?.rt, direkt = ctx.quality === 0, n = stat.seite, alt = { sm: r.shadowMap.render, auto: scene.matrixWorldAutoUpdate, ac: r.autoClear, al: r.getClearAlpha(), rt: r.getRenderTarget(), c0: r.info.render.calls, hg: f.o.visible }; r.getClearColor(farbe);
    if (!direkt && (!rt || rt.width !== n || rt.samples !== (post?.samples ?? 4))) { rt?.dispose(); rt = new THREE.WebGLRenderTarget(n, n, { type: THREE.HalfFloatType, samples: post?.samples ?? 4, depthBuffer: true }); } if (direkt && (!roh || roh.image.width !== n)) { roh?.dispose(); roh = new THREE.FramebufferTexture(n, n); roh.minFilter = roh.magFilter = THREE.LinearFilter; }
    const weg = rauch(); for (const o of weg) o.visible = false; r.shadowMap.render = still; scene.matrixWorldAutoUpdate = false; r.autoClear = false; if (S?.E) { ebenen(kam, E); S.E.set(E); S.bereit = false; S.offen = true; }
    try {
      r.setRenderTarget(direkt ? null : rt); if (direkt) { const q = r.getPixelRatio(); r.setViewport(0, 0, n / q, n / q); r.setScissor(0, 0, n / q, n / q); r.setScissorTest(true); } r.setClearColor(U.horizonColor.value, 1); r.clear(); r.render(scene, kam); if (direkt) r.copyFramebufferToTexture(roh); mat.uniforms.t.value = direkt ? roh : rt.texture;
    } finally { for (const o of weg) o.visible = true; r.shadowMap.render = alt.sm; scene.matrixWorldAutoUpdate = alt.auto; r.autoClear = alt.ac; if (S) S.offen = false; if (direkt) { r.setScissorTest(false); ganz(); } r.setRenderTarget(alt.rt); r.setClearColor(farbe, alt.al); }
    const ms = performance.now() - an; stat.n = r.info.render.calls - alt.c0; stat.ms += (min(ms, 12) - stat.ms) * (stat.bilder++ ? .15 : 1);
  };
  /** Der Auspuff der Schwalbe qualmt genau vor dem Spiegel: Rauch und Atemwolken bleiben im Spiegelbild weg */
  const dunst = []; let gesucht = -9; const rauch = () => { if (ctx.time.now - gesucht > 5) { gesucht = ctx.time.now; dunst.length = 0; const e = scene.getObjectByName('fahrzeug-effekte')?.children[0], w = scene.getObjectByName('winter:dunst'); if (e) dunst.push(e); if (w) dunst.push(w); } return dunst.filter((o) => o.visible); };
  const ganz = () => { r.getSize(gross); r.setViewport(0, 0, gross.x, gross.y); };
  /** sechs Ebenen des Spiegelblickfelds für die Stücke großer Netze (gfx/sicht.js) */
  const ebenen = (c, E) => { const e = c.matrixWorld.elements, ty = Math.tan(c.fov * PI / 360), P = c.position, ein = (i, x, y, z, d = 0) => { E[i] = x; E[i + 1] = y; E[i + 2] = z; E[i + 3] = d - (x * P.x + y * P.y + z * P.z); }, X = [e[0], e[1], e[2]], Y = [e[4], e[5], e[6]], V = [-e[8], -e[9], -e[10]]; let i = 0; for (const A of [X, Y]) for (const q of [1, -1]) { ein(i, V[0] * ty + A[0] * q, V[1] * ty + A[1] * q, V[2] * ty + A[2] * q); i += 4; } ein(16, V[0], V[1], V[2]); ein(20, -V[0], -V[1], -V[2], WEIT); };
  /** Glas auf die Leinwand, genau unter den Rahmen */
  const zeige = () => {
    const g = 1 - (1 - k) ** 2 * (1 - k * 1.6), H = r.domElement; r.getSize(gross); const mx = kreis.x + kreis.w / 2, my = kreis.y + kreis.w / 2, q = kreis.w * g, zx = gross.x / (H.clientWidth || gross.x), zy = gross.y / (H.clientHeight || gross.y), o = mat.uniforms.o.value; if (q < 2) return; o.set(ctx.quality === 0 ? 1 : 0, min(1, k * 3), ziel?.v.blueOn && (ctx.time.now * 2 % 1) < .4 ? 1 : 0, 0); mat.uniforms.toneMappingExposure.value = r.toneMappingExposure;
    const alt = r.getRenderTarget(); r.setRenderTarget(null); r.setViewport((mx - q / 2) * zx, gross.y - (my + q / 2) * zy, q * zx, q * zy); blit(r, mat, null); ganz(); r.setRenderTarget(alt);
  };
  /** Mitte des Rahmens und Durchmesser des Glases in Bildpunkten der Seite; der Rahmen wächst um die Mitte des Glases */
  const messen = () => { const t = rahmen.style.transform; rahmen.style.transform = 'none'; const b = glas.getBoundingClientRect(), c = r.domElement.getBoundingClientRect(); rahmen.style.transform = t; kreis = { x: b.left - c.left, y: b.top - c.top, w: b.width }; kreisT = ctx.time.frame; stat.seite = klemm(round(b.width * r.getPixelRatio() * .8 / 16) * 16, 96, 208); };
  const neu = () => { kreis = null; }; addEventListener('resize', neu); let altK = -1, sicht = true;
  const alt = ctx.render, mein = (real) => {
    if (tot || !alt) return alt?.(real); const zu = k <= 0 || !ziel; if (rahmen.hidden !== zu) { rahmen.hidden = zu; altK = -1; if (!zu) { kreis = null; mat.uniforms.t.value = null; warte = 0; } } if (zu) { stat.je *= .99; return alt(real); }
    if (k !== altK) { altK = k; rahmen.style.transform = k < 1 ? `scale(${(1 - (1 - k) ** 2 * (1 - k * 1.6)).toFixed(3)})` : 'none'; rahmen.style.opacity = min(1, k * 3).toFixed(2); } if (!kreis || ctx.time.frame - kreisT > 90) messen(); if (ctx.time.frame % 6 === 0) sicht = rahmen.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true;
    let t = 0; if (kreis.w > 8 && sicht && --warte <= 0 && !ctx.paused) { const a = performance.now(); try { male(ziel); } catch (e) { console.error('[spiegel]', e); tot = true; rahmen.hidden = true; } t = performance.now() - a; warte = klemm(Math.ceil(stat.ms / KONTO), 3, 12); } // selten genug, dass es im Schnitt unter dem Konto bleibt
    alt(real); if (tot) return; const b = performance.now(); if (mat.uniforms.t.value && kreis.w > 8 && sicht) zeige(); stat.je += (t + performance.now() - b - stat.je) * .02;
  };
  if (alt) ctx.render = mein;
  const S = { stat, faecher: f, vorher: alt, weg() { if (tot === 'weg') return; tot = 'weg'; if (ctx.render === mein) ctx.render = alt; removeEventListener('resize', neu); rahmen.remove(); f.weg(); rt?.dispose(); roh?.dispose(); mat.dispose(); for (const v of hell) v.lightMode = 'auto'; } }; s.merke(() => S.weg()); return S;
}
