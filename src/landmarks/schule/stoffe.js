// Stoffe der Hundertwasserschule von innen und der Baukasten dazu. Alles hier ist trocken, wirft keinen Schatten und bekommt sein Licht aus den Ecken (Attribut aL), nicht von der Sonne:
//   aL = (Tageslicht, Lampenlicht, Merker, Höhe über dem Fußboden). Merker: Etage + 1 = farbiger Wandsockel mit gerader Kante und schmalem Streifen; −1 = nur schwarze Sockelleiste; −2 = Terrazzo ohne Fugen (Treppen); −3 = Leuchtenraster; 0 = nichts.
// Wände mit Merker bekommen am Fuß von selbst Kontaktschatten, Schmutz und Abrieb.
// Fehlt aL (fremdes Netz), gilt ein mittleres Licht. Ein Shaderprogramm für alles, dazu je eins für Glas, Bilder, Laub und Instanzen.
//   stoff(name)                     Material nach Schlüssel (Liste in LIES.md)
//   new InnenBau(ctx, b, K)         Bau mit diesen Stoffen im Hausystem. K = Licht des Raums { box:[x0,z0,x1,z1], y, h, fenster:[{p,n,A}], lampen:[{p,s}], grund:[Tag, Lampe] }; sammelt Körper (kol) und Aktionen (taten), statt sie einzutragen
//   lichtwerte(ctx, real)           je Bild: Helligkeit von Tag und Lampen setzen
import * as THREE from 'three';
import { mat, WeltMaterial } from '../../gfx/materials.js';
import { Bau, M } from '../lib-hundert.js';
import { ETAGE } from './plan.js';

const FARBE = (k) => ({ value: [...ETAGE, ETAGE[5]].map((e) => new THREE.Color(e[k])) });
/** gemeinsame Werte: Farbe des Tageslichts, der Lampen, Glanz, Fuß der Figur (dunkler Fleck darunter) */
export const LICHT = { sTag: { value: new THREE.Color(.8, .85, .9) }, sLampe: { value: new THREE.Color(.3, .27, .2) }, sGlanz: { value: .5 }, sFuss: { value: new THREE.Vector4(0, -99, 0, 0) }, sSockel: FARBE('sockel'), sStreifen: FARBE('streifen') };

const KOPF = /* glsl */`
uniform vec3 sTag, sLampe, sSockel[ 7 ], sStreifen[ 7 ]; uniform float sGlanz, sArt; uniform vec4 sFuss; varying vec4 vL; float sMatt = 0.;
float sFuge( vec2 p, float w ) { vec2 f = abs( fract( p ) - .5 ), a = fwidth( p ) + 1e-4; vec2 k = smoothstep( .5 - w - a, .5 - w + a * .5, f ); return max( k.x, k.y ) * ( 1. - smoothstep( .25, .7, max( a.x, a.y ) ) ); }
`, FARB = /* glsl */`
{
	vec3 n = abs( vWN ); vec2 q = n.y > .6 ? vWP.xz : n.x > n.z ? vWP.zy : vWP.xy;
	if ( vL.z > - 1.5 && abs( vL.z ) > .5 ) { // Wandfuß: Sockel, Abrieb, Leiste
		float h = vL.w, g = fwidth( h ) + .002, d = h - 1.34, f = weltRausch( q * vec2( 1.7, 2.6 ) );
		if ( vL.z > 0. ) { int i = int( vL.z + .001 ) - 1; diffuseColor.rgb = mix( mix( diffuseColor.rgb, sStreifen[ i ] * diffuseColor.g * 1.18, 1. - smoothstep( .035 - g, .035 + g, d ) ), sSockel[ i ] * diffuseColor.g * 1.18, 1. - smoothstep( - .035 - g, - .035 + g, d ) ); }
		if ( h < 1.25 ) {
			float s = weltRausch( q * vec2( 9., 61. ) + 5. ) * weltRausch( q * vec2( 1.7, 3.1 ) );
			diffuseColor.rgb *= mix( vec3( 1. ), vec3( .8, .76, .7 ), ( 1. - smoothstep( .08, .35 + .8 * f, h ) ) * .75 );
			diffuseColor.rgb *= 1. - .13 * smoothstep( .42, .62, s ) * smoothstep( 1., .3, h );
		}
		diffuseColor.rgb *= 1. - .3 * exp( - h * 7. ); diffuseColor.rgb = mix( vec3( .02 ), diffuseColor.rgb, smoothstep( .085, .09 + g, h ) );
	}
	if ( sArt > .5 && sArt < 1.5 ) { // Terrazzo: graue Masse, helle und dunkle Körner in zwei Größen, Platten 40 x 40 mit schmaler Fuge, Laufspuren
		vec2 k = q * 88.; float w = max( fwidth( k.x ), fwidth( k.y ) ), nah = 1. - smoothstep( .35, 1.3, w ), r = weltHash( floor( k ) + 3. ), r2 = weltHash( floor( k ) + 11. ), korn = 1. - smoothstep( .3 + .22 * r2, .42 + .22 * r2, length( ( fract( k ) - .5 + ( r2 - .5 ) * .25 ) * vec2( .75 + .5 * r2, 1.2 - .45 * r2 ) ) ), m = weltRausch( q * 1.1 ), z = weltRausch( q * 23. );
		diffuseColor.rgb *= ( .86 + .2 * m ) * ( .94 + .12 * z ); diffuseColor.rgb *= 1. + nah * korn * ( step( .8, r ) * vec3( .62, .58, .5 ) - step( r, .3 ) * vec3( .42, .44, .48 ) );
		if ( vL.z > - 1.5 ) { diffuseColor.rgb *= .95 + .1 * weltHash( floor( q / .4 ) + 7. ); diffuseColor.rgb *= 1. - .42 * sFuge( q / .4, .006 ); } sMatt = .5 + .5 * m;
	} else if ( sArt > 1.5 && sArt < 2.5 ) { vec2 i = floor( q / .15 ); diffuseColor.rgb *= .95 + .1 * weltHash( i + 1. ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .42, .41, .39 ), sFuge( q / .15, .02 ) ); // Wandfliesen 15 x 15
	} else if ( sArt > 2.5 && sArt < 3.5 ) { // Linoleum: fein marmoriert, matt, mit stumpfen Laufspuren und ein paar Absatzstrichen
		float m = weltRausch( q * .9 + 3. ), s = weltRausch( q * vec2( 5., 13. ) + weltRausch( q * 3.1 ) * 1.6 ), t = weltRausch( q * vec2( 37., 61. ) ), a = weltRausch( q * vec2( 2.3, 31. ) + 9. ) * weltRausch( q.yx * vec2( 1.9, 6. ) + 2. );
		diffuseColor.rgb *= ( .9 + .11 * s + .06 * t ) * ( .93 + .12 * m ); diffuseColor.rgb *= 1. - .09 * smoothstep( .6, .8, a ); sMatt = .22 + .3 * m;
	} else if ( sArt > 3.5 && sArt < 4.5 ) { // Rauputz: feines Korn, ganz schwache Flecken
		vec2 k = q * 130.; float w = max( fwidth( k.x ), fwidth( k.y ) ), r = weltRausch( k ) * .6 + weltRausch( k * .43 + 7. ) * .4; diffuseColor.rgb *= 1. + ( r - .5 ) * .3 * ( 1. - smoothstep( .5, 1.6, w ) ); diffuseColor.rgb *= .97 + .05 * weltRausch( q * .8 );
	} else if ( sArt > 8.5 && vL.z < - 2.5 ) { vec2 k = abs( fract( vWP.xz / .11 ) - .5 ); diffuseColor.rgb *= 1. - .34 * smoothstep( .36, .44, max( k.x, k.y ) ); } // Rasterleuchte
}
`, LICHTAUS = /* glsl */`
{
	vec2 l = vL.xy; if ( l.x + l.y < .001 ) l = vec2( .5, .5 ); vec3 g = l.x * sTag * mix( vec3( .97, .995, 1.02 ), vec3( 1.07, 1., .9 ), smoothstep( .2, .95, l.x ) ) + l.y * sLampe; float rel = 1. + dot( normal - nonPerturbedNormal, vec3( .25, .7, .35 ) ) * .85; // am Fenster warm, hinten kühl
	if ( sFuss.w > 0. && vWN.y > .6 ) { vec3 P = ( vec4( - vViewPosition, 0. ) * viewMatrix ).xyz + cameraPosition - sFuss.xyz; if ( abs( P.y ) < .35 ) g *= 1. - sFuss.w * ( 1. - smoothstep( .08, .52, length( P.xz ) ) ); }
	reflectedLight.directDiffuse = reflectedLight.indirectDiffuse = reflectedLight.directSpecular = vec3( 0. ); reflectedLight.indirectSpecular *= sGlanz * ( .25 + .75 * min( 1., l.x + l.y * .5 ) );
	if ( sMatt > 0. ) { reflectedLight.indirectSpecular *= .1; float F = 1. - clamp( dot( nonPerturbedNormal, geometryViewDir ), 0., 1. ); F *= F; totalEmissiveRadiance += g * sMatt * F * F * .5; } // Böden spiegeln die hellen Wände, nicht den Himmel
	totalEmissiveRadiance += sArt > 8.5 ? diffuseColor.rgb * ( sLampe * 3.2 + .28 ) : diffuseColor.rgb * g * rel * ( 1. - .45 * metalness );
}
`, KURZ = /* glsl */`
vec3 geometryPosition = - vViewPosition, geometryNormal = normal, geometryViewDir = isOrthographic ? vec3( 0., 0., 1. ) : normalize( vViewPosition ), geometryClearcoatNormal = vec3( 0. ), iblIrradiance = vec3( 0. ), irradiance = vec3( 0. ), radiance = vec3( 0. ), clearcoatRadiance = vec3( 0. );
`; // Sonne, Schatten und Himmelslicht fallen weg: drinnen steckt das Licht in den Ecken

export class InnenMaterial extends WeltMaterial {
  constructor(p) { super(p); this.sArt = 0; this.defines = { ...this.defines, TROCKEN: '' }; }
  copy(s) { super.copy(s); this.sArt = s.sArt ?? 0; return this; }
  onBeforeCompile(sh) {
    super.onBeforeCompile(sh); Object.assign(sh.uniforms, LICHT, { sArt: { value: this.sArt } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aL; varying vec4 vL;').replace('#include <project_vertex>', 'vL = aL;\n#include <project_vertex>');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>').replace('varying vec3 vWP; varying vec3 vWN;', 'varying vec3 vWP; varying vec3 vWN;' + KOPF).replace('#include <color_fragment>', '#include <color_fragment>' + FARB).replace('#include <lights_fragment_begin>', KURZ).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>' + LICHTAUS);
  }
  customProgramCacheKey() { return 'schule-innen'; }
}

// Schlüssel -> [Muster aus materials.js oder null, Angaben, Rauheit, Metall, Art]
const LISTE = {
  wand: ['plaster', { scale: .4, strength: 1.5 }, .95, 0, 4], glatt: ['white', { scale: 1, strength: .6 }, .8, 0, 0], lack: ['white', { scale: 1.4, strength: .25 }, .34, 0, 0], holz: ['darkwood', { strength: .5 }, .62, 0, 0], metall: ['metal', { strength: .6 }, .42, .35, 0],
  boden: ['white', { strength: .2 }, .36, 0, 3], platten: ['white', { strength: .1 }, .3, 0, 1], fliese: ['white', { strength: .1 }, .22, 0, 2], keramik: ['white', { strength: .3 }, .12, 0, 0], stoff: ['fabric', { strength: .9 }, .95, 0, 0], papier: ['white', { strength: .15 }, .9, 0, 0],
  gold: ['metal', { strength: .3 }, .28, .7, 0], lampe: [null, {}, .6, 0, 9], glas: [null, {}, .06, 0, 0], tafel: [null, {}, .7, 0, 0], laub: [null, {}, .9, 0, 0],
};
const MUSTER = new Map(), da = new Map();
/** Material nach Schlüssel. 'tafel' bekommt sein Bild von bilder.js: stoff('tafel').map = …; bis dahin eine graue Fläche */
export function stoff(k) {
  let m = da.get(k); if (m) return m; const [p, o, r, me, art] = LISTE[k] ?? LISTE.glatt; m = new InnenMaterial(); m.name = 'schule-' + k; m.vertexColors = true; m.color.set('#ffffff'); m.roughness = r; m.metalness = me; m.sArt = art;
  if (p) { let v = MUSTER.get(p + JSON.stringify(o)); if (!v) MUSTER.set(p + JSON.stringify(o), v = mat(p, { color: '#ffffff', vertexColors: true, local: true, ...o })); m.wA.copy(v.wA); m.wB.copy(v.wB); m.wC.copy(v.wC); m.wC.x = 1; m.wJ.copy(v.wJ); m.wB.w *= .6; } else { m.wA.set(0, 1, 1, 0); m.wC.x = 1; }
  if (k === 'glas') { m.transparent = true; m.opacity = .16; m.depthWrite = false; }
  if (k === 'laub') { const l = M.laub(); m.map = l.userData.voll ?? l.map; m.alphaTest = .4; m.side = THREE.DoubleSide; }
  if (k === 'tafel') { const c = document.createElement('canvas'); c.width = c.height = 4; const g = c.getContext('2d'); g.fillStyle = '#c9c6bd'; g.fillRect(0, 0, 4, 4); m.map = new THREE.CanvasTexture(c); m.map.colorSpace = THREE.SRGBColorSpace; }
  da.set(k, m); return m;
}
export const STOFFE = Object.keys(LISTE);
/** Wände und Möbel vor allem anderen zeichnen: Was sie verdecken (halbe Stadt, Wiese, Bäume), muss die Grafikkarte dann nicht mehr ausmalen */
export const zuerst = (m) => { if (!m.material.transparent && !m.renderOrder) m.renderOrder = -20; };

const c1 = new THREE.Color();
/** je Bild: Tageslicht folgt dem Himmel, Lampen brennen tags gedimmt */
export function lichtwerte(ctx) {
  const s = ctx.sky, n = s?.night ?? 0, h = s?.hemi?.color, L = LICHT; if (h) { L.sTag.value.copy(h).multiplyScalar(.57).add(c1.copy(s.sun?.color ?? c1.setRGB(0, 0, 0)).multiplyScalar(.052)); const T = L.sTag.value, g = T.r * .3 + T.g * .55 + T.b * .15; T.lerp(c1.setRGB(g * 1.03, g, g * .94), .6 - .3 * n); } // Himmelsblau zurücknehmen: helle Wände färben das Licht im Haus um
  const l = .36 + .5 * n; L.sLampe.value.setRGB(l, l * .93, l * .8); L.sGlanz.value = .55 - .25 * n;
}

const leer = { box: [-1e3, -1e3, 1e3, 1e3], y: 0, h: 1e3, fenster: [], lampen: [], grund: [.5, .5] };
/** Baukasten für drinnen: jede Ecke bekommt beim Anlegen ihr Licht aus this.K, ihren Merker aus this.sock ({ z, y } oder { z, f(p) -> Fußboden }) */
export class InnenBau extends Bau {
  constructor(ctx, b, K, seed = 7) { super(ctx, { x: b.x, z: b.z, rot: b.rot, seed }); this.K = K ?? leer; this.sock = null; this.kol = []; this.taten = []; for (const k of STOFFE) this.def(k, stoff(k), k === 'tafel' || k === 'laub' ? { uv: true } : undefined); for (const e of this.T.values()) e.a = []; }
  t(k) { return this.T.get(k) ?? this.T.get('glatt'); }
  def(k, m, d) { super.def(k, m, d); this.T.get(k).a = []; return this; }
  /** Ecken nachtragen, die jemand ohne _v angehängt hat (kopierte Möbel): Licht nach Lage und Richtung */
  _nach(b) { const a = b.a, m = b.p.length / 3; for (let i = a.length / 4; i < m; i++) { const j = i * 3, l = this.licht([b.p[j], b.p[j + 1], b.p[j + 2]], [b.n[j], b.n[j + 1], b.n[j + 2]]); a.push(l[0], l[1], 0, 0); } }
  _v(b, p, n, c, u, v) { if (b.a.length / 4 < b.p.length / 3) this._nach(b); const l = this.licht(p, n), s = this.sock; b.a.push(l[0], l[1], s ? s.z : 0, s ? p[1] - (s.f ? s.f(p) : s.y) : 0); return super._v(b, p, n, c, u, v); }
  /** Tages- und Lampenlicht an einer Ecke: Fenster als leuchtende Flächen, Leuchten als Punkte, dunklere Ecken */
  licht(p, n) {
    const K = this.K, [x0, z0, x1, z1] = K.box; let t = K.grund[0], l = K.grund[1];
    for (const f of K.fenster) { const dx = f.p[0] - p[0], dy = f.p[1] - p[1], dz = f.p[2] - p[2], q = dx * dx + dy * dy + dz * dz + .02, r = Math.sqrt(q), cw = -(dx * f.n[0] + dz * f.n[1]) / r; if (cw <= 0) continue; const cn = (dx * n[0] + dy * n[1] + dz * n[2]) / r; t += 1.25 * f.A * (.25 + .75 * cw) * (cn > 0 ? .3 + .7 * cn : .3 + .3 * cn) / (2.4 * q + f.A); }
    for (const f of K.lampen) { const dx = f.p[0] - p[0], dy = f.p[1] - p[1], dz = f.p[2] - p[2], q = dx * dx + dy * dy + dz * dz + .05, cn = (dx * n[0] + dy * n[1] + dz * n[2]) / Math.sqrt(q); l += (f.s ?? 1) * (cn > 0 ? .25 + .75 * cn : .25 + .2 * cn) * 1.5 / (1.6 + q); }
    const e = (d, w) => w > .5 ? 1 : 1 - .38 * Math.exp(-Math.max(0, d) * 3.6), ax = Math.abs(n[0]), ay = Math.abs(n[1]), az = Math.abs(n[2]), ao = e(p[1] - K.y, ay) * e(K.y + K.h - p[1], ay) * e(p[0] - x0, ax) * e(x1 - p[0], ax) * e(p[2] - z0, az) * e(z1 - p[2], az);
    return [Math.min(1.35, t) * ao, Math.min(1.5, l) * ao];
  }
  k(c) { this.kol.push(c); return c; }
  tu(x, z, y, label, action, o = {}) { const [X, Z] = this.w(x, z), t = { x: X, z: Z, y, r: 1.3, label: typeof label === 'string' ? { de: label } : label, key: 'use', action, ...o }; this.taten.push(t); return t; }
  /** fertige Gruppe im Hausystem (ohne eigene Lage: sie hängt unter dem Wahrzeichen) */
  *fertigS(name) {
    for (const b of this.T.values()) if (b.a.length / 4 < b.p.length / 3) { this._nach(b); yield; }
    const A = new Map([...this.T].map(([k, b]) => [k, b.a])), g = yield* super.fertigS(name); g.position.set(0, 0, 0); g.rotation.y = 0;
    for (const m of g.children) { const a = A.get(m.name.slice(name.length + 1)); if (!m.isMesh || !a) continue; m.geometry.setAttribute('aL', new THREE.Float32BufferAttribute(a, 4)); Object.assign(m.userData, { noShadow: true, far: false }); m.castShadow = m.receiveShadow = false; zuerst(m); }
    return g;
  }
}
