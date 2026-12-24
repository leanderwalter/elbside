// Zertretener Schnee: Trampelpfade auf dem Pflaster des Marktplatzes, nur solange der Weihnachtsmarkt steht. Kein eigenes Netz, kein Zeichenaufruf: der Belag malt sie selbst.
//   zertreten(material)      hängt die Pfade an ein WeltMaterial (landmarks/markt.js tut das mit Pflaster und Platten)
//   pfade(liste, feld)       liste: [[x0, z0, x1, z1], …] höchstens 18, feld: [x0, z0, x1, z1] umschließt alle; ohne Angaben: weg damit
import * as THREE from 'three';
const N = 18, uP = { value: Array.from({ length: N }, () => new THREE.Vector4()) }, uF = { value: new THREE.Vector4() };

export function pfade(liste, feld) { uF.value.set(0, 0, 0, 0); if (!liste) return; uP.value.forEach((v, i) => v.set(...(liste[i] ?? liste[0]))); uF.value.set(...feld); }

export function zertreten(m) {
  const alt = m.onBeforeCompile; m.onBeforeCompile = function (s, r) {
    alt.call(this, s, r); s.uniforms.uPfade = uP; s.uniforms.uPfadFeld = uF;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec4 uPfade[ ${N} ], uPfadFeld;`).replace('#include <lights_physical_fragment>', /* glsl */`
if ( welt[ 4 ].z > .01 && vWP.x > uPfadFeld.x && vWP.z > uPfadFeld.y && vWP.x < uPfadFeld.z && vWP.z < uPfadFeld.w ) {
  float d = 99.; for ( int i = 0; i < ${N}; i ++ ) { vec4 a = uPfade[ i ]; vec2 l = a.zw - a.xy, q = vWP.xz - a.xy; d = min( d, length( q - l * clamp( dot( q, l ) / dot( l, l ), 0., 1. ) ) ); }
  if ( d < 4.5 ) {
    float grob = weltRausch( vWP.xz * .8 + 3.1 ), nah = clamp( 1.4 - length( vViewPosition ) * .03, 0., 1. ), r1 = grob * .4 + weltRausch( vWP.xz * 2.6 ) * .35 + mix( .5, weltRausch( vWP.xz * 8.5 ), nah ) * .25, t = smoothstep( 3., .8, d + ( grob - .5 ) * 3.4 );
    float k = .24 + .22 * smoothstep( .4, .47, r1 ) + .5 * smoothstep( .5, .56, r1 ) + .4 * ( 1. - wTex.a );
    weltDecke = mix( 1., min( k, 1. ), t ); weltNass = .55 * t;
  }
}
#include <lights_physical_fragment>`);
  };
  m.customProgramCacheKey = () => 'welt-pfade'; return m;
}
