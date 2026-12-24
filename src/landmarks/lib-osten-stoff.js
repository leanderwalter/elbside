// Gemeinsame Materialien, Schildertafel, Uhren, Möbel für Bahnhof und Osten. Alles wird erst beim ersten Bau angelegt und dann geteilt.
import * as THREE from 'three';
import { mat } from '../gfx/materials.js';
import { amStueck } from './lib-stueck.js';
import { Tafel, schrift, rund, lerp, clamp, zufall, rahmenWelt, TAU } from './lib-osten.js';

/** Bahnhofsrahmen: x = s am Gleis entlang (Nordosten), z = v zum Gleis (Südosten), Ursprung Westecke des Empfangsgebäudes */
export const RY = 57.21 / 180 * Math.PI, A = [1177.37, -104], R = rahmenWelt(...A, RY);

let S = null;
const LICHT = { value: .1 };
/** Innenraum: leuchtet aus sich heraus (Tag wenig, Nacht warm), Eckenfarbe */
function innenStoff() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75, side: THREE.DoubleSide }); m.defines = { ...m.defines, TROCKEN: '' }; m.name = 'innen';
  m.onBeforeCompile = (s) => { s.uniforms.uL = LICHT; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uL;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3( 1., .86, .66 ) * uL;'); };
  m.customProgramCacheKey = () => 'osten-innen'; return m;
}
/** Treppenlöcher: der Blick nach unten wird im Shader verfolgt (Stufen, Fliesenwände, Tunnel). Ecken tragen: o Anfang, m = Richtung x,z, Länge, Breite */
export const TIEFE = 4.05;
function tunnelStoff() {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .8 }); m.defines = { ...m.defines, TROCKEN: '' }; m.name = 'tunnel';
  m.onBeforeCompile = (s) => {
    s.uniforms.uL = LICHT; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 o; attribute vec4 m; varying vec3 tP; varying vec3 tC; varying vec3 tM;')
      .replace('#include <project_vertex>', `#include <project_vertex>
      { vec3 k = ( inverse( modelMatrix ) * vec4( cameraPosition, 1. ) ).xyz - o, p = position - o; tP = vec3( dot( p.xz, m.xy ), p.y, dot( p.xz, vec2( - m.y, m.x ) ) ); tC = vec3( dot( k.xz, m.xy ), k.y, dot( k.xz, vec2( - m.y, m.x ) ) ); tM = vec3( m.z, m.w, 0. ); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uL; varying vec3 tP; varying vec3 tC; varying vec3 tM; float tE;
      float tG( vec2 u, vec2 g ) { vec2 f = abs( fract( u / g ) - .5 ) * g; vec2 w = fwidth( u ) + .008; return max( 1. - smoothstep( 0., w.x, g.x * .5 - f.x ), 1. - smoothstep( 0., w.y, g.y * .5 - f.y ) ); }
      vec3 tief( vec3 p, vec3 d ) {
        float L = tM.x, B = tM.y, D = ${TIEFE.toFixed(2)}, N = 26., t = L / N, r = D / N, H = D - 2.45, best = 1e3, k; vec3 c = vec3( .5 ), q; float ao = 1.;
        // Seitenwände
        k = ( d.z > 0. ? B - p.z : - p.z ) / d.z; if ( k > 0. && k < best ) { best = k; q = p + d * k; c = mix( vec3( .56, .575, .55 ), vec3( .3, .3, .29 ), .6 * tG( q.xy, vec2( .3, .3 ) ) ); float lauf = abs( q.y + ( q.x / L ) * D - .9 ); c = mix( vec3( .32, .34, .35 ), c, smoothstep( .025, .04, lauf ) ); }
        // Stirnwand oben
        k = - p.x / d.x; if ( d.x < 0. && k > 0. && k < best ) { best = k; c = vec3( .62, .61, .58 ); }
        // Wand über dem Tunnel, dann der Tunnel
        k = ( L - p.x ) / d.x; if ( d.x > 0. && k < best ) { q = p + d * k; if ( q.y > - H ) { best = k; c = mix( vec3( .8, .81, .78 ), vec3( .5 ), .5 * tG( q.zy, vec2( .3 ) ) ); }
          else { float a = ( L + 4.6 - p.x ) / d.x, b = ( - D - p.y ) / d.y; if ( a < b ) { q = p + d * a; if ( a < best ) { best = a; c = mix( vec3( .8, .81, .78 ), vec3( .5 ), .5 * tG( q.zy, vec2( .3 ) ) ); } } } }
        // Boden
        k = ( - D - p.y ) / d.y; if ( k > 0. && k < best ) { q = p + d * k; if ( q.x > L - .01 ) { best = k; c = mix( vec3( .5, .48, .45 ), vec3( .3 ), .6 * tG( q.xz, vec2( .3 ) ) ); } }
        // Stufen
        for ( float i = 0.; i < 26.; i ++ ) { float x0 = i * t, y1 = - ( i + 1. ) * r; k = ( y1 - p.y ) / d.y; if ( k > 0. && k < best ) { q = p + d * k; if ( q.x >= x0 && q.x < x0 + t ) { best = k; c = vec3( .3, .295, .28 ); if ( q.x > x0 + t - .05 ) c = vec3( .62, .61, .56 ); } }
          k = ( x0 - p.x ) / d.x; if ( d.x < 0. && k > 0. && k < best ) { q = p + d * k; if ( q.y > y1 && q.y < y1 + r ) { best = k; c = vec3( .17, .165, .155 ); } } }
        q = p + d * best; ao = mix( .16, 1., smoothstep( - D - .6, .2, q.y ) ); ao *= mix( .75, 1., smoothstep( 0., .5, min( q.z, B - q.z ) ) ); if ( q.x > L ) ao *= .8; tE = smoothstep( - 1.2, - D, q.y ) * ( .35 + .65 * smoothstep( L - 3.5, L + 1., q.x ) ); return c * ao; }`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = tief( tP, normalize( tP - tC ) );').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3( 1., .95, .82 ) * tE * ( .8 + uL * 3. );');
  };
  m.customProgramCacheKey = () => 'osten-tunnel'; return m;
}

/** Alle geteilten Materialien {name: Material} */
export const stoffe = () => amStueck(stoffeS());
export function* stoffeS() {
  if (S) return S; const v = { vertexColors: true, color: '#ffffff' };
  const N = {
    ziegel: mat('brick', { color: '#403f45', joint: '#86807a', strength: 1.1 }), lack: mat('paint', { ...v, roughness: .5, metalness: .12 }), beton: mat('concrete', { ...v, local: true }), boden: mat('paving', { ...v, local: true }), klein: mat('cobble', { ...v, local: true }),
    holz: mat('wood', { ...v, local: true, turn: true, scale: .42, joint: '#3a2a1c' }), balken: mat('darkwood', { ...v }), blech: mat('metal', { ...v, local: true, metalness: .35, roughness: .55 }), kies: mat('gravel', { ...v, local: true }), putz: mat('plaster', { ...v }),
    glas: mat('glass', { color: '#9ab9bd', opacity: .3, side: THREE.DoubleSide }), dunkel: mat('darkglass', { color: '#31434d', lit: .55, strength: .1 }), gruen: mat('leaf', { ...v }), wiese: mat('grass', { ...v }), fliesen: mat('paving', { ...v, local: true, dry: true, scale: .5, roughness: .45, strength: .4 }),
    innen: innenStoff(), tunnel: tunnelStoff(), schild: null, lampe: new THREE.MeshStandardMaterial({ color: '#f3efe2', emissive: '#ffdda8', emissiveIntensity: .1, roughness: .4 }),
  }; N.lampe.name = 'lampe'; for (const v of [N.dunkel.wB, N.dunkel.wC, N.dunkel.wJ]) if (v) v.w = 0; /* ohne eigenes Muster steht hier 1 und zeichnet Rauten aufs Glas */ N.holz = N.holz.clone(); N.holz.emissive.set('#c07a35'); N.holz.emissiveIntensity = 0; N.unten = N.blech.clone(); N.unten.emissive.set('#8d8672'); N.unten.emissiveIntensity = 0; [N.schild, N.feld] = yield* tafel(); N.schild.name = 'schild'; return S ??= N;
}
/** Nachtwert auf alle geteilten Leuchtstoffe geben (mehrfacher Aufruf schadet nicht) */
export function nachtLicht(n) { if (!S || S.n === n) return; S.n = n; LICHT.value = lerp(.12, .62, n); S.lampe.emissiveIntensity = lerp(.06, 3.4, n * n); S.holz.emissiveIntensity = .42 * n; S.unten.emissiveIntensity = .3 * n; TEPPICH.opacity = .5 * n; TEPPICH.visible = n > .04; S.schild.emissiveIntensity = lerp(.16, 1.05, n); }

/** Lichtflecken am Boden (nur nachts): Felder [x0, z0, x1, z1, y, Rand] im Rahmen der Gruppe, weich auslaufend; waende = angestrahlte Wände [ax, az, bx, bz, y0, y1, [r, g, b], Stärke bei a, Stärke bei b], a links von außen gesehen */
const TEPPICH = new THREE.MeshBasicMaterial({ color: '#ffd59a', vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); TEPPICH.name = 'licht'; TEPPICH.visible = false;
export function lichtflecken(felder, waende = [], maxDist = 380) {
  const p = [], c = [], I = []; for (const [x0, z0, x1, z1, y, r = 2] of felder) { const X = [x0, x0 + r * .5, x0 + r, x1 - r, x1 - r * .5, x1], Z = [z0, z0 + r * .5, z0 + r, z1 - r, z1 - r * .5, z1], H = [0, .32, .75, .75, .32, 0], n = p.length / 3, Y = typeof y === 'function' ? y : () => y; for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) { p.push(X[i], Y(X[i], Z[j]), Z[j]); const k = H[i] * H[j]; c.push(k, k, k); if (i && j) { const a = n + (j - 1) * 6 + i - 1; I.push(a, a + 6, a + 1, a + 1, a + 6, a + 7); } } }
  for (const [ax, az, bx, bz, y0, y1, f, ka = 1, kb = ka] of waende) { const n = p.length / 3, H = [[0, .75], [.1, 1], [.28, .72], [.52, .36], [.78, .12], [1, 0]]; H.forEach(([h, s], j) => { const y = y0 + (y1 - y0) * h; p.push(ax, y, az, bx, y, bz); for (const k of [ka, kb]) c.push(f[0] * s * k, f[1] * s * k, f[2] * s * k); if (j) { const a = n + j * 2 - 2; I.push(a, a + 1, a + 3, a, a + 3, a + 2); } }); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, TEPPICH); m.name = 'licht'; m.userData.noShadow = true; m.userData.far = false; m.userData.maxDist = maxDist; m.renderOrder = 2; return m;
}
/** Vegetation nutzen, sobald sie da ist (Wahrzeichen können vor ihr gebaut werden); ohne Vegetation (Test) sofort sonst() */
function gruenDa(ctx, fn, sonst, k = 0) { const v = ctx.vegetation; if (v?.plant && v.T) { try { fn(v); } catch (e) { console.warn('[osten] Vegetation', e); } return true; } if (ctx.renderer && !ctx.booted && k < 120) { setTimeout(() => gruenDa(ctx, fn, null, k + 1), 500); return true; } sonst?.(); return false; }
/** Bäume: echte aus der Vegetation, sonst Ersatz über fn. liste: [{x, z, h, kind, y?}] in der Welt */
export const pflanze = (ctx, liste, ersatz) => gruenDa(ctx, (v) => v.plant(liste), ersatz);
/** Bäume und Gras im Kreis entfernen */
export const raeume = (ctx, x, z, r) => gruenDa(ctx, (v) => v.clear(x, z, r));

const BLAU = '#14246b', WEISS = '#f6f6f2', ROT = '#c8202c';
function* tafel() {
  const T = new Tafel(2048, 1536), F = T.f, r = zufall(95), leer = (g, w, h, c) => { g.fillStyle = c; g.fillRect(0, 0, w, h); };
  // --- Schriften, die frei stehen (durchsichtiger Grund) ---
  T.neu('hbf', 1010, 190, (g, w, h) => schrift(g, 'Hauptbahnhof', w / 2, h / 2, 160, '#fbfbf7', 'bold', w - 8), .9); yield;
  T.neu('logo', 300, 214, (g, w, h) => { g.fillStyle = WEISS; rund(g, 2, 2, w - 4, h - 4, 34); g.fill(); g.strokeStyle = ROT; g.lineWidth = 24; rund(g, 20, 20, w - 40, h - 40, 24); g.stroke(); schrift(g, 'EB', w / 2, h / 2 + 8, 138, ROT, '900'); }, .9);
  T.neu('s', 214, 214, (g, w, h) => { g.fillStyle = '#2f8f3e'; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 3, 0, TAU); g.fill(); g.strokeStyle = '#e9efe6'; g.lineWidth = 5; g.stroke(); schrift(g, 'S', w / 2, h / 2 + 10, 176, '#fff', '900'); }, .9);
  T.neu('auge', 214, 150, (g, w, h) => { const p = (k, c) => { g.fillStyle = c; g.beginPath(); for (const [a, b] of [[.5, 0], [.25, .5], [-.25, .5], [-.5, 0], [-.25, -.5], [.25, -.5]]) g.lineTo(w / 2 + a * w * k, h / 2 + b * h * k); g.fill(); }; p(.99, '#e9e7dc'); p(.86, '#54585c'); p(.66, '#d9c34a'); g.fillStyle = '#54585c'; g.beginPath(); g.arc(w / 2, h / 2, 34, 0, TAU); g.fill(); g.fillStyle = '#f4f1e2'; g.beginPath(); g.arc(w / 2, h / 2, 19, 0, TAU); g.fill(); }, .6);
  T.neu('uhr', 214, 214, (g, w) => { const c = w / 2; g.fillStyle = '#23282c'; g.beginPath(); g.arc(c, c, c - 1, 0, TAU); g.fill(); g.fillStyle = '#f8f7f0'; g.beginPath(); g.arc(c, c, c - 11, 0, TAU); g.fill(); g.fillStyle = '#17181a'; for (let i = 0; i < 60; i++) { g.save(); g.translate(c, c); g.rotate(i / 60 * TAU); const k = i % 5 === 0; g.fillRect(k ? -5 : -1.6, -c + 17, k ? 10 : 3.2, k ? 28 : 9); g.restore(); } }, 1); yield;
  // --- Bahnsteig ---
  T.neu('name', 1000, 118, (g, w, h) => { leer(g, w, h, BLAU); schrift(g, 'Lutherstadt Wittenberg Hbf', w / 2, h / 2 + 4, 78, '#fff', '500', w - 30); }, .55);
  for (const [k, z, n] of [['1', 'Leipzig', 'S 2'], ['2', 'Berlin', 'RE 3'], ['3', 'Halle', 'S 8'], ['4', 'Dessau', 'RB 51'], ['5', 'Falkenberg', 'RB 51']]) T.neu('zug' + k, 460, 132, (g, w, h) => { leer(g, w, h, '#10205f'); g.fillStyle = '#fff'; g.fillRect(w - 78, 8, 70, h - 16); schrift(g, k, w - 43, h / 2 + 6, 92, '#10205f', 'bold'); g.textAlign = 'left'; schrift(g, n, 16, 34, 34, '#fff', 'bold'); schrift(g, 'gleich', 150, 34, 30, '#ffd34d', 'bold'); schrift(g, z, 16, 88, 56, '#fff', 'bold', 350); g.textAlign = 'center'; }, 1); yield;
  for (const k of 'ABCDEF') T.neu('ab' + k, 64, 64, (g, w, h) => { leer(g, w, h, BLAU); schrift(g, k, w / 2, h / 2 + 4, 52, '#fff'); }, .5);
  for (const k of '123456') T.neu('gl' + k, 64, 64, (g, w, h) => { leer(g, w, h, BLAU); schrift(g, k, w / 2, h / 2 + 4, 56, '#fff'); }, .6);
  T.neu('treppe', 128, 64, (g, w, h) => { leer(g, w, h, BLAU); g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.moveTo(10, 14); for (let i = 0; i < 4; i++) { g.lineTo(24 + i * 13, 14 + i * 12); g.lineTo(24 + i * 13, 26 + i * 12); } g.stroke(); schrift(g, '↓', 98, 34, 50, '#fff'); }, .6); yield;
  T.neu('aufzug', 64, 64, (g, w, h) => { leer(g, w, h, BLAU); g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeRect(10, 22, 44, 36); schrift(g, '▲▼', 32, 12, 16, '#fff'); for (const x of [22, 32, 42]) { g.fillStyle = '#fff'; g.beginPath(); g.arc(x, 32, 3.4, 0, TAU); g.fill(); g.fillRect(x - 3.4, 37, 6.8, 16); } }, .6);
  T.neu('warn', 64, 64, (g) => { g.fillStyle = '#1b1b1b'; g.beginPath(); g.moveTo(32, 2); g.lineTo(63, 60); g.lineTo(1, 60); g.fill(); g.fillStyle = '#f2c313'; g.beginPath(); g.moveTo(32, 11); g.lineTo(55, 56); g.lineTo(9, 56); g.fill(); g.fillStyle = '#1b1b1b'; g.beginPath(); g.moveTo(35, 20); g.lineTo(25, 38); g.lineTo(32, 37); g.lineTo(28, 52); g.lineTo(40, 33); g.lineTo(33, 34); g.fill(); });
  T.neu('gelb', 128, 180, (g, w, h) => { leer(g, w, h, '#f6d64a'); schrift(g, 'Abfahrt', w / 2, 18, 24, '#1a1a1a'); g.fillStyle = '#3a3326'; for (let y = 36; y < h - 6; y += 6) { g.fillRect(8, y, 16, 2.4); g.fillRect(30, y, 30 + r() * 60, 2.4); } }); yield;
  T.neu('weiss', 128, 180, (g, w, h) => { leer(g, w, h, '#f4f3ec'); schrift(g, 'Ankunft', w / 2, 18, 24, '#1a1a1a'); g.fillStyle = '#55534c'; for (let y = 36; y < h - 6; y += 6) { g.fillRect(8, y, 16, 2.4); g.fillRect(30, y, 30 + r() * 60, 2.4); } });
  T.neu('bus', 64, 64, (g, w) => { g.fillStyle = '#f0c419'; g.beginPath(); g.arc(32, 32, 31, 0, TAU); g.fill(); g.fillStyle = '#1f7a3c'; g.beginPath(); g.arc(32, 32, 27, 0, TAU); g.fill(); g.fillStyle = '#f0c419'; g.beginPath(); g.arc(32, 32, 21, 0, TAU); g.fill(); schrift(g, 'H', w / 2, 35, 32, '#1f7a3c'); }, .3);
  // --- große Tafel und Werbung ---
  yield; T.neu('abfahrt', 620, 330, (g, w, h) => { leer(g, w, h, '#0c1a52'); g.textAlign = 'left'; schrift(g, 'Abfahrt', 18, 30, 34, '#fff'); const Z = [['gleich', 'S 2', 'Leipzig', '1'], ['bald', 'RE 3', 'Berlin', '2'], ['bald', 'S 8', 'Halle', '3'], ['nachher', 'RB 51', 'Dessau', '4'], ['später', 'RE 14', 'Falkenberg', '5'], ['irgendwann', 'EF 95', 'München', '3']]; Z.forEach(([t, n, z, gl], i) => { const y = 74 + i * 43; g.fillStyle = i % 2 ? '#14266e' : '#101f60'; g.fillRect(8, y - 20, w - 16, 40); schrift(g, t, 18, y + 2, 25, '#ffd34d'); schrift(g, n, 176, y + 2, 26, '#fff'); schrift(g, z, 290, y + 2, 30, '#fff'); schrift(g, gl, w - 48, y + 2, 32, '#fff'); }); g.textAlign = 'center'; }, 1); yield;
  T.neu('w1', 200, 290, (g, w, h) => { leer(g, w, h, '#b7362c'); schrift(g, '95', w / 2, 88, 130, '#fff3dc', '900'); schrift(g, 'Gründe, Bahn zu fahren.', w / 2, 178, 24, '#fff3dc', 'bold', 180); schrift(g, 'Grund 1: Du stehst schon hier.', w / 2, 210, 17, '#fff3dc', '500', 180); schrift(g, 'ELBFLITZ', w / 2, 262, 26, '#ffd34d', '900'); }, .8); yield;
  T.neu('w2', 200, 290, (g, w, h) => { leer(g, w, h, '#2b6b73'); g.fillStyle = '#e9c46a'; g.beginPath(); g.arc(140, 80, 40, 0, TAU); g.fill(); g.fillStyle = '#163e44'; g.fillRect(0, 170, w, 120); g.fillStyle = '#4b9aa3'; for (let i = 0; i < 6; i++) g.fillRect(0, 178 + i * 9, w, 3); schrift(g, 'Die Elbe.', w / 2, 34, 34, '#fff'); schrift(g, 'Fließt auch ohne dich.', w / 2, 250, 19, '#fff', '500', 185); schrift(g, 'Komm trotzdem.', w / 2, 272, 19, '#fff', '500', 185); }, .8);
  T.neu('w3', 200, 290, (g, w, h) => { leer(g, w, h, '#e8dcc0'); g.fillStyle = '#5b3a22'; rund(g, 52, 56, 96, 150, 46); g.fill(); g.fillStyle = '#f7f2e4'; g.fillRect(76, 96, 48, 62); g.fillStyle = '#777'; for (let i = 0; i < 9; i++) g.fillRect(81, 102 + i * 6, 38, 2); schrift(g, 'Hier hängt was', w / 2, 26, 26, '#5b3a22'); schrift(g, 'an der Tür.', w / 2, 232, 26, '#5b3a22'); schrift(g, 'Lutherstadt Wittenberg', w / 2, 268, 17, '#5b3a22', '500', 180); }, .8);
  T.neu('automat', 128, 240, (g, w, h) => { leer(g, w, h, '#a9201f'); g.fillStyle = '#20242a'; g.fillRect(14, 34, 100, 84); g.fillStyle = '#7fb4d6'; g.fillRect(18, 38, 92, 76); g.fillStyle = '#fff'; for (let i = 0; i < 4; i++) g.fillRect(24, 46 + i * 17, 60, 10); schrift(g, 'Fahrkarten', w / 2, 18, 20, '#fff'); g.fillStyle = '#d8d9d6'; g.fillRect(14, 126, 46, 46); g.fillRect(68, 126, 46, 20); g.fillStyle = '#17181a'; g.fillRect(22, 196, 84, 26); }, .55);
  T.neu('snack', 128, 240, (g, w, h) => { leer(g, w, h, '#23282e'); const c = ['#e2b23b', '#c9452f', '#3e8f5a', '#e8e2cf', '#7b4aa0', '#3b74b8']; for (let j = 0; j < 7; j++) for (let i = 0; i < 6; i++) { g.fillStyle = c[Math.floor(r() * 6)]; g.fillRect(10 + i * 14, 26 + j * 24, 10, 17); } g.fillStyle = '#58626b'; g.fillRect(98, 60, 22, 60); g.fillStyle = '#111'; g.fillRect(12, 204, 80, 24); schrift(g, 'Hunger?', 50, 13, 17, '#ffd34d'); }, .7); yield;
  T.neu('faecher', 256, 200, (g, w, h) => { leer(g, w, h, '#8f979b'); for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i * 7 + j * 3) % 5 ? '#c3c9cb' : '#d3a13a'; g.fillRect(i * 42 + 4, j * 49 + 4, 37, 44); g.fillStyle = '#3c4347'; g.fillRect(i * 42 + 33, j * 49 + 22, 5, 9); } });
  T.neu('brot', 300, 170, (g, w, h) => { leer(g, w, h, '#4b3523'); for (let j = 0; j < 3; j++) { g.fillStyle = '#7b5836'; g.fillRect(0, j * 56 + 48, w, 7); for (let i = 0; i < 9; i++) { g.fillStyle = ['#c98a45', '#b8743a', '#d7a65e', '#a9632d'][Math.floor(r() * 4)]; g.beginPath(); g.ellipse(18 + i * 33, j * 56 + 36, 15, 11 + r() * 5, 0, 0, TAU); g.fill(); g.fillStyle = '#ffffff30'; g.fillRect(10 + i * 33, j * 56 + 29, 15, 2); } } }, .5);
  T.neu('buch', 300, 170, (g, w, h) => { leer(g, w, h, '#ded7c8'); for (let j = 0; j < 4; j++) { let x = 3; while (x < w - 8) { const b = 6 + r() * 16; g.fillStyle = `hsl(${r() * 360},${25 + r() * 45}%,${32 + r() * 38}%)`; g.fillRect(x, j * 42 + 5 + r() * 6, b, 33); x += b + 1.5; } g.fillStyle = '#8d8576'; g.fillRect(0, j * 42 + 38, w, 4); } }, .45);
  T.neu('lbaecker', 420, 76, (g, w, h) => { leer(g, w, h, '#7a3d1d'); schrift(g, 'Bäckerei Thesenkringel', w / 2, h / 2 + 3, 36, '#ffe9bd', 'bold', w - 20); }, .9); yield;
  T.neu('lbuch', 420, 76, (g, w, h) => { leer(g, w, h, '#1e4d3a'); schrift(g, 'Lesestoff & Lakritz', w / 2, h / 2 + 3, 36, '#f4ecd2', 'bold', w - 20); }, .9);
  T.neu('lreise', 420, 76, (g, w, h) => { leer(g, w, h, ROT); schrift(g, 'Reisezentrum', w / 2, h / 2 + 3, 42, '#fff', 'bold', w - 20); }, .9);
  T.neu('zugl', 420, 76, (g, w, h) => { leer(g, w, h, BLAU); schrift(g, '← Gleise 1–6', w / 2, h / 2 + 3, 42, '#fff', 'bold', w - 20); }, .8);
  T.neu('gleise', 420, 76, (g, w, h) => { leer(g, w, h, BLAU); schrift(g, 'Zu den Gleisen 1–6', w / 2, h / 2 + 3, 38, '#fff', 'bold', w - 20); }, .8); yield;
  T.neu('ausgang', 420, 76, (g, w, h) => { leer(g, w, h, '#f1c62b'); schrift(g, 'Ausgang Stadt · Busse', w / 2, h / 2 + 3, 36, '#1b1b1b', 'bold', w - 20); }, .8);
  T.neu('taxi', 160, 64, (g, w, h) => { leer(g, w, h, '#efc52b'); schrift(g, 'TAXI', w / 2, h / 2 + 4, 48, '#191919', '900'); }, .7);
  T.neu('pv', 200, 122, (g, w, h) => { leer(g, w, h, '#d7dbdd'); for (let i = 0; i < 10; i++) for (let j = 0; j < 6; j++) { const x = 4 + i * 19.3, y = 4 + j * 19.2; g.fillStyle = `rgb(${24 + r() * 10},${40 + r() * 12},${92 + r() * 22})`; g.beginPath(); g.moveTo(x + 3, y); g.lineTo(x + 15, y); g.lineTo(x + 18, y + 3); g.lineTo(x + 18, y + 15); g.lineTo(x + 15, y + 18); g.lineTo(x + 3, y + 18); g.lineTo(x, y + 15); g.lineTo(x, y + 3); g.fill(); } });
  T.neu('bild1', 170, 122, (g, w, h) => { leer(g, w, h, '#86a9c4'); g.fillStyle = '#6f7f52'; g.fillRect(0, 84, w, 40); g.fillStyle = '#cdbf9d'; g.fillRect(58, 40, 26, 60); g.fillRect(88, 40, 26, 60); g.fillStyle = '#4a5d62'; for (const x of [71, 101]) { g.beginPath(); g.arc(x, 40, 15, Math.PI, 0); g.fill(); g.fillRect(x - 1.5, 10, 3, 20); } }, .3);
  T.neu('busplan', 128, 180, (g, w, h) => { leer(g, w, h, '#f1efe6'); g.fillStyle = '#1f7a3c'; g.fillRect(0, 0, w, 30); schrift(g, 'Busbahnhof', w / 2, 17, 20, '#fff'); schrift(g, '300 Altstadt', w / 2, 48, 15, '#222'); schrift(g, '301 Lindenfeld', w / 2, 68, 15, '#222'); schrift(g, '302 Piesteritz', w / 2, 88, 15, '#222'); g.fillStyle = '#888'; for (let y = 104; y < h - 6; y += 7) for (let x = 8; x < w - 14; x += 18) g.fillRect(x, y, 12, 3); }, .35); yield;
  return [T.material({ alphaTest: .5 }), F];
}

/** Bahnhofsuhren: Zeiger aller Uhren eines Wahrzeichens in einem Aufruf */
export class Uhren {
  constructor() { this.m = []; }
  /** b = Bau (Rahmen zeigt mit +z zum Betrachter) */
  neu(b, x, y, z, r, dunkel = false) { const p = b.welt(x, y, z), w = b.winkel(); this.m.push([new THREE.Matrix4().makeRotationY(w).setPosition(p[0] - b.O[0], p[1], p[2] - b.O[2]), r, dunkel]); return this; }
  fertig(g) { if (!this.m.length) return this; const G = new THREE.BoxGeometry(1, 1, 1).translate(0, .36, 0); this.i = new THREE.InstancedMesh(G, mat('paint', { color: '#ffffff', roughness: .5, metalness: 0 }), this.m.length * 2); this.i.name = 'zeiger'; this.i.userData.maxDist = 160; this.i.userData.far = false; const C = new THREE.Color(); this.m.forEach(([, , d], k) => { C.set(d ? '#d5d6d2' : '#141517'); this.i.setColorAt(k * 2, C); this.i.setColorAt(k * 2 + 1, C); }); this.i.frustumCulled = false; g.add(this.i); this.t = -1; this.stell(10.17); return this; }
  stell(h) { const t = Math.floor(h * 60); if (!this.i || t === this.t) return; this.t = t; const A = new THREE.Matrix4(), B = new THREE.Matrix4(); this.m.forEach(([M, r], k) => { for (const [j, w, l, b] of [[0, t / 60 * TAU, .8, .07], [1, t / 720 * TAU, .54, .1]]) { A.makeRotationZ(-w).multiply(B.makeScale(r * b, r * l, .02)); A.setPosition(0, 0, j ? .014 : .03); this.i.setMatrixAt(k * 2 + j, B.multiplyMatrices(M, A)); } }); this.i.instanceMatrix.needsUpdate = true; }
}

// --- Möbel --------------------------------------------------------------------------------------------------------------------------------
/** Sitzreihe aus Latten, n Plätze, Blick nach +z */
export function sitzbank(b, x, y, z, ry, n = 5, farbe = '#a2492f') {
  b.in(x, y, z, ry, () => { const w = .56, L = n * w; b.use('balken', farbe); for (let i = 0; i < n; i++) { const a = -L / 2 + i * w + .02, e = a + w - .05; for (let k = 0; k < 4; k++) b.box(a, .43, -.02 + k * .115, e, .46, .075 + k * .115, 'xX'); for (let k = 0; k < 4; k++) b.box(a, .52 + k * .1, -.1 - k * .016, e, .6 + k * .1, -.075 - k * .016, 'xX'); }
    b.use('lack', '#5d6468').box(-L / 2, .34, .1, L / 2, .42, .22).box(-L / 2, .34, -.13, L / 2, .42, -.06); for (const u of n > 2 ? [-L / 2 + .3, 0, L / 2 - .3] : [-L / 2 + .2, L / 2 - .2]) b.box(u - .05, 0, .1, u + .05, .34, .2).box(u - .16, 0, -.05, u + .16, .03, .34); for (let i = 0; i <= n; i++) b.box(-L / 2 + i * w - .012, .4, -.1, -L / 2 + i * w + .012, .64, .34, 'y'); }); return b;
}
export function eimer(b, x, y, z, c = '#555c61') { b.use('lack', c); b.dreh(x, z, [[.21, y], [.23, y + .82], [.19, y + .9], [.0, y + .92]], 10); return b; }
/** Schild mit zwei Seiten in einem Rahmen; Mitte x, Unterkante y, Ebene z */
export function tafelBox(b, f, x, y, z, w, h, d = .12, c = '#2b3032', nurVorn = false, f2 = f) { b.use('lack', c).box(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2); b.use('schild'); b.bild(f, x, y + .03, z + d / 2 + .008, w - .06, h - .06); if (!nurVorn) b.in(x, y, z, Math.PI, () => b.bild(f2, 0, .03, d / 2 + .008, w - .06, h - .06)); return b; }
/** Bahnsteigleuchte in T-Form */
export function leuchteT(b, x, y, z, ry, h = 4.6, zwei = true) { b.in(x, y, z, ry, () => { b.use('lack', '#9aa1a4').stab([0, -.4, 0], [0, 1.1, 0], .085, .085, 8, false).stab([0, 1.1, 0], [0, h, 0], .055, .045, 8, false).box(-.05, h - .06, zwei ? -.62 : -.05, .05, h, .62).box(-.16, h, .2, .16, h + .09, .86); if (zwei) b.box(-.16, h, -.86, .16, h + .09, -.2); b.use('lampe').box(-.13, h - .015, .24, .13, h + .001, .82, 'Y'); if (zwei) b.box(-.13, h - .015, -.82, .13, h + .001, -.24, 'Y'); }); return b; }
/** Geländer aus Edelstahl entlang von Punkten [[x,z],...] auf y (Zahl oder fn) */
export function gelaender(b, pts, y, { h = 1, q = 2, c = '#a9b0b3', stab = 1.6 } = {}) { const Y = typeof y === 'function' ? y : () => y; b.use('lack', c); for (let i = 1; i < pts.length; i++) { const A = pts[i - 1], B = pts[i], l = Math.hypot(B[0] - A[0], B[1] - A[1]), n = Math.max(1, Math.round(l / stab)), P = (t, k) => { const x = lerp(A[0], B[0], t), z = lerp(A[1], B[1], t); return [x, Y(x, z) + k, z]; }; for (let k = i === 1 ? 0 : 1; k <= n; k++) b.stab(P(k / n, -.1), P(k / n, h), .024, .024, 6, false); b.stab(P(0, h), P(1, h), .027, .027, 6); for (let k = 1; k <= q; k++) b.stab(P(0, h * k / (q + 1)), P(1, h * k / (q + 1)), .014, .014, 5, false); } return b; }

/** Fahrräder als Instanzen. orte: [[x,y,z,ry],...] im Rahmen der Gruppe */
export function* raederS(orte, seed = 7) {
  const p = [], n = [], add = (g) => { g = g.toNonIndexed(); p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); }, rohr = (a, b, r = .02) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B), g = new THREE.CylinderGeometry(r, r, L, 5, 1, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); add(g); };
  const F = []; for (const z of [-.52, .52]) { add(new THREE.TorusGeometry(.33, .022, 4, 14).rotateY(Math.PI / 2).translate(0, .34, z)); yield; } const rad = p.length / 3; // Räder dunkel
  for (const q of [[[0, .34, .52], [0, .56, .12]], [[0, .34, .52], [0, .3, .05]], [[0, .3, .05], [0, .82, .22]], [[0, .3, .05], [0, .74, -.34], .024], [[0, .72, .19], [0, .82, -.36], .022], [[0, .34, -.52], [0, .98, -.33]]]) { rohr(...q); yield; } const rahm = p.length / 3;
  rohr([-.27, 1, -.26], [.27, 1, -.26], .016); yield; add(new THREE.BoxGeometry(.13, .06, .26).translate(0, .87, .24)); yield; add(new THREE.BoxGeometry(.14, .02, .3).translate(0, .7, .55)); yield; rohr([0, .34, .52], [0, .7, .6], .012); yield; for (let i = 0; i < p.length / 3; i++) { const d = i < rad ? [.09, .09, .1] : i < rahm ? [1, 1, 1] : [.13, .12, .12]; F.push(...d); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(F, 3)); yield;
  const m = new THREE.InstancedMesh(G, mat('paint', { color: '#ffffff', vertexColors: true, roughness: .4, metalness: .2 }), orte.length), r = zufall(seed), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), C = new THREE.Color(), one = new THREE.Vector3(1, 1, 1), V = new THREE.Vector3(), f = ['#2f3b46', '#8a2f2b', '#3b5d7c', '#c7c9c4', '#4a6b4d', '#1f2022', '#b98a2e', '#6d4f7a', '#d3d0c2', '#27606b'];
  orte.forEach(([x, y, z, w], i) => { E.set(0, w + (r() - .5) * .1, (r() - .5) * .16); Q.setFromEuler(E); const s = .94 + r() * .12; M.compose(V.set(x, y, z), Q, one.setScalar(s)); m.setMatrixAt(i, M); m.setColorAt(i, C.set(f[Math.floor(r() * f.length)])); }); m.name = 'raeder'; m.userData.maxDist = 170; m.userData.far = false; return m;
}
/** Gebäude aus den Stadtdaten ausblenden (samt Körper), deren Mitte in einem der Kreise [x, z, r] liegt */
export async function ersetze(ctx, kreise) {
  const { world, buildings } = ctx; for (const [x, z, r] of kreise) { const l = await world.tileBuildings?.(Math.floor((x + 5120) / 512), Math.floor((z + 4096) / 512)); for (const b of l ?? []) { if (b.x || !b.pts) continue; let a = 0, c = 0; const n = b.pts.length / 2; for (let i = 0; i < n; i++) { a += b.pts[i * 2] / n; c += b.pts[i * 2 + 1] / n; } if (Math.hypot(a - x, c - z) > r) continue; buildings?.setHidden?.(b.i); if (b.collider) { world.removeCollider(b.collider); b.collider = null; } } }
}
export { mat, clamp, THREE };
