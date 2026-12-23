// Ausfahrt: was an der Strecke steht. Schlanke Stangen mit Schwalbenschwanz-Wimpeln, große Tore mit Wimpelkette und Tuch (Start, Abschnitte, Ziel),
// gemalte Schwalben auf der Fahrbahn als Wegweiser, Milchflaschen auf der Ideallinie. Zusammen fünf Zeichenaufrufe, keine Kollision, Stangen weichen aus.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U } from '../../gfx/welt.js';
import { boden } from './ausfahrt-strecke.js';

/** Schwalbe von oben, Schnabel nach oben, Feld 0..100 (auch als Zeichen in den Karten) */
export const VOGEL = 'M50 5C53 9 55 15 56 22C68 24 86 33 99 58C85 47 71 43 60 45C58 52 56 58 55.500 63C60 73 65 84 69 97C62 90 55 82 50 74C45 82 38 90 31 97C35 84 40 73 44.500 63C44 58 42 52 40 45C29 43 15 47 1 58C14 33 32 24 44 22C45 15 47 9 50 5Z';
const klemm = (v, a, b) => v < a ? a : v > b ? b : v, C = new THREE.Color(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), N = new THREE.Vector3(), HOCH = new THREE.Vector3(0, 1, 0), EINS = new THREE.Vector3(1, 1, 1), NULL = new THREE.Vector3();
const FLASCHEN = 20;

/** Farbe, Wehen (0 fest .. 1 Spitze) und Leuchten (0/1) an eine Geometrie hängen */
function faerbe(g, farbe, wehen = 0, licht = 0) {
  if (g.index) g = g.toNonIndexed(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); const n = g.attributes.position.count, c = new Float32Array(n * 3), w = new Float32Array(n), l = new Float32Array(n).fill(licht), p = g.attributes.position;
  for (let i = 0; i < n; i++) { C.set(typeof farbe === 'function' ? farbe(p.getX(i), p.getY(i), p.getZ(i)) : farbe).toArray(c, i * 3); w[i] = typeof wehen === 'function' ? wehen(p.getX(i), p.getY(i), p.getZ(i)) : wehen; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aW', new THREE.BufferAttribute(w, 1)); g.setAttribute('aG', new THREE.BufferAttribute(l, 1)); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); return g;
}
/** Wimpel mit Schwalbenschwanz in der Ebene x/y, Mast bei x = 0, l lang, h hoch, Streifen in zwei Farben */
function wimpel(l, h, y, a, b, n = 7) {
  const p = [], c = [], w = [], nr = [], uv = [], reihe = (u) => { const hh = h * (1 - u * .18) / 2; return [[u * l, y + hh], [Math.min(u, .7) * l, y], [u * l, y - hh]]; }, tri = (A, B, D, f) => { for (const q of [A, B, D]) { p.push(q[0], q[1], 0); nr.push(0, 0, 1); C.set(f).toArray(c, c.length); w.push(q[0] / l); uv.push(0, 0); } };
  for (let i = 0; i < n; i++) { const r = reihe(i / n), s = reihe((i + 1) / n); for (const [o, u, f] of [[0, 1, a], [1, 2, b]]) { tri(r[u], s[u], s[o], f); tri(r[u], s[o], r[o], f); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nr, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('aW', new THREE.Float32BufferAttribute(w, 1)); g.setAttribute('aG', new THREE.Float32BufferAttribute(new Float32Array(w.length), 1)); return g;
}
function wehend(m, u, schluessel) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute float aW; attribute float aG; uniform float uZeit; varying float vG; varying float vZ;
#ifdef USE_INSTANCING
attribute vec3 iBieg;
#endif`).replace('#include <begin_vertex>', `#include <begin_vertex>
{ float ph = 0.; vZ = 0.; vG = aG;
#ifdef USE_INSTANCING
ph = instanceMatrix[ 3 ].x * .7 + instanceMatrix[ 3 ].z * .4; vZ = iBieg.z;
#else
ph = position.x * .33 + position.z * .27;
#endif
float w = aW; transformed += objectNormal * w * ( sin( uZeit * 5.1 + ph - w * 5. ) * .12 + sin( uZeit * 8.7 + ph * 1.7 - w * 9. ) * .035 ); transformed.y -= w * w * ( .05 + .03 * sin( uZeit * 2.3 + ph ) );
#ifdef USE_INSTANCING
float q = pow( max( transformed.y, 0. ) / 2.3, 1.7 ); transformed.xz += iBieg.xy * q; transformed.y -= dot( iBieg.xy, iBieg.xy ) * .22 * q;
#endif
}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uZeit; uniform float uNacht; varying float vG; varying float vZ;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += diffuseColor.rgb * ( vG * ( .3 + uNacht * 3.4 ) + ( 1. - vG ) * uNacht * .16 + max( vZ, 0. ) * ( .5 + .28 * sin( uZeit * 6. ) ) * ( .45 + .55 * uNacht ) );`);
  };
  m.customProgramCacheKey = () => 'ausfahrt-' + schluessel; return m;
}

export class Schmuck {
  constructor(g, S, { farbe = '#c8553d', namen = [] } = {}) {
    this.g = g; this.S = S; this.farbe = farbe; this.u = { uZeit: { value: 0 }, uNacht: U.night, uS: { value: 0 } }; this.naechste = 0; this.puls = 0;
    this.stoff = wehend(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .62, metalness: 0 }), this.u, 'stoff');
    this._tore(namen); this._schwalben(); this._flaschen();
  }
  y(s, seit) { const q = this.S.an(s, seit), e = this.S.kante[Math.round(klemm(s / 2, 0, this.S.n - 1))]; return e?.br ? q.y : boden(this.g.world, q.x, q.z, null); }
  weite(s) { return klemm(this.S.b[Math.round(klemm(s / 2, 0, this.S.n - 1))] + .45, 1.35, 2.3); }

  // ------------------------------------------------------------ Tore
  _tore(namen) {
    const { S, farbe } = this, creme = '#f1e6cc', messing = '#d9a441', holz = '#ece2cc';
    this.tore = namen.map(([name, s], i) => ({ s, name, art: i === 0 ? 'start' : i === namen.length - 1 ? 'ziel' : 'abschnitt', durch: false })); const gross = this.tore.map((t) => t.s), klein = [];
    for (let i = 1; i < gross.length; i++) { const a = gross[i - 1], b = gross[i], n = Math.max(1, Math.round((b - a) / 105)); for (let k = 1; k < n; k++) klein.push({ s: a + (b - a) * k / n, durch: false }); } this.klein = klein;
    // kleine Tore: zwei Stangen
    const stange = mergeGeometries([faerbe(new THREE.CylinderGeometry(.013, .024, 2.28, 7, 1).translate(0, 1.14, 0), holz), faerbe(new THREE.CylinderGeometry(.05, .15, .06, 12).translate(0, .03, 0), '#2b2f2c'), faerbe(new THREE.SphereGeometry(.047, 10, 8).translate(0, 2.31, 0), messing, 0, 1), faerbe(new THREE.CylinderGeometry(.027, .027, .1, 7).translate(0, .62, 0), farbe), faerbe(new THREE.CylinderGeometry(.026, .026, .1, 7).translate(0, .8, 0), farbe), wimpel(.92, .36, 2.03, farbe, creme)]);
    const n = klein.length * 2, m = this.stangen = new THREE.InstancedMesh(stange, this.stoff, Math.max(1, n)); m.count = n; m.frustumCulled = false; this.bieg = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, n) * 3), 3); this.bieg.setUsage(THREE.DynamicDrawUsage); stange.setAttribute('iBieg', this.bieg); this.v = new Float32Array(n * 2);
    this.ort = new Float32Array(n * 3); klein.forEach((t, i) => { const hw = this.weite(t.s); for (const s of [0, 1]) { const seit = s ? hw : -hw, q = S.an(t.s, seit), k = i * 2 + s; Q.setFromAxisAngle(HOCH, q.h + (s ? 0 : Math.PI) - (s ? .35 : -.35)); P.set(q.x, this.y(t.s, seit) - .02, q.z); this.ort[k * 3] = P.x; this.ort[k * 3 + 1] = P.z; this.ort[k * 3 + 2] = q.h + (s ? 0 : Math.PI) - (s ? .35 : -.35); m.setMatrixAt(k, M.compose(P, Q, EINS)); } }); this.g.add(m);
    // große Tore: hohe Masten, Wimpelkette, Tuch mit Namen
    const T = [], tuch = [], zeilen = this.tore.length + 1; this.tore.forEach((t, i) => {
      const hw = Math.min(3.1, this.weite(t.s) + .95), q = S.an(t.s), h = q.h, ziel = t.art === 'ziel', c = Math.cos(h), s = Math.sin(h), y0 = this.y(t.s, -hw), y1 = this.y(t.s, hw), H = 4.7, ort = (g, seit, y) => g.applyMatrix4(M.compose(P.set(S.an(t.s).x + c * seit, y, S.an(t.s).z - s * seit), Q.setFromAxisAngle(HOCH, h), EINS)), x = S.an(t.s).x, z = S.an(t.s).z;
      for (const [seit, y] of [[-hw, y0], [hw, y1]]) { T.push(ort(faerbe(new THREE.CylinderGeometry(.03, .052, H, 10, 1).translate(0, H / 2, 0), (a, b) => b < 1 || !(b * 2 % 1 > .5) ? holz : holz), seit, y - .03)); T.push(ort(faerbe(new THREE.CylinderGeometry(.09, .24, .1, 14).translate(0, .05, 0), '#2b2f2c'), seit, y - .03)); T.push(ort(faerbe(new THREE.SphereGeometry(.085, 12, 9).translate(0, H + .04, 0), messing, 0, 1), seit, y - .03)); for (const b of [.7, .95, 1.2]) T.push(ort(faerbe(new THREE.CylinderGeometry(.053, .053, .11, 10).translate(0, b, 0), ziel ? messing : farbe), seit, y - .03)); const w = wimpel(1.5, .5, 3.9, ziel ? messing : farbe, creme, 9); if (seit < 0) w.rotateY(Math.PI); T.push(ort(w, seit, y - .03)); }
      const ya = y0 + H - .2, yb = y1 + H - .2, seil = []; for (let k = 0; k <= 14; k++) { const u = k / 14, d = -hw + 2 * hw * u, y = ya + (yb - ya) * u - .3 * 4 * u * (1 - u); seil.push(new THREE.Vector3(x + c * d, y, z - s * d)); if (k && k < 14) { const g = wimpelchen(k % 3 === 0 ? messing : k % 3 === 1 ? farbe : creme); g.applyMatrix4(M.compose(P.set(x + c * d, y, z - s * d), Q.setFromAxisAngle(HOCH, h), EINS)); T.push(g); } } T.push(faerbe(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(seil), 20, .008, 4), '#3a332a'));
      const B = Math.min(3.9, hw * 1.72), hh = B * .17; for (const vor of [1, 0]) { const g = new THREE.PlaneGeometry(B, hh, 10, 1), zeile = vor ? i : zeilen - 1, uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - (zeile + 1 - uv.getY(k)) / zeilen); const p = g.attributes.position, w = new Float32Array(p.count); for (let k = 0; k < p.count; k++) w[k] = p.getY(k) < 0 ? .42 : 0; g.setAttribute('aW', new THREE.BufferAttribute(w, 1)); g.setAttribute('aG', new THREE.BufferAttribute(new Float32Array(p.count), 1)); if (!vor) { g.rotateY(Math.PI); g.translate(0, 0, -.012); } g.applyMatrix4(M.compose(P.set(x, (ya + yb) / 2 - .68 - hh / 2, z), Q.setFromAxisAngle(HOCH, h), EINS)); tuch.push(g); }
      for (const seit of [-B / 2 + .05, B / 2 - .05]) { const u = (seit + hw) / (2 * hw), oben = ya + (yb - ya) * u - .3 * 4 * u * (1 - u), unten = (ya + yb) / 2 - .68; T.push(faerbe(new THREE.CylinderGeometry(.007, .007, Math.max(.02, oben - unten), 4).translate(x + c * seit, (oben + unten) / 2, z - s * seit), '#3a332a')); }
    });
    this.gross = this.g.add(new THREE.Mesh(mergeGeometries(T), this.stoff)); const bild = this._tuchbild(zeilen); this.tuchStoff = wehend(new THREE.MeshStandardMaterial({ map: bild, roughness: .8 }), this.u, 'tuch'); this.g.add(new THREE.Mesh(mergeGeometries(tuch), this.tuchStoff));
  }
  _tuchbild(zeilen) {
    const W = 1024, Z = 174, c = Object.assign(document.createElement('canvas'), { width: W, height: Z * zeilen }), g = c.getContext('2d'), v = new Path2D(VOGEL), vogel = (x, y, k, f, r = 0) => { g.save(); g.translate(x, y); g.rotate(r); g.scale(k, k); g.translate(-50, -50); g.fillStyle = f; g.fill(v); g.restore(); };
    for (let i = 0; i < zeilen; i++) { const y = i * Z, t = this.tore[i], hell = '#f3ead2', ziel = t?.art === 'ziel', grund = !t ? hell : ziel ? '#0f2f2e' : hell, schrift = ziel ? '#f3d58a' : '#1c2a27'; g.fillStyle = grund; g.fillRect(0, y, W, Z); g.strokeStyle = ziel ? '#d9a441' : this.farbe; g.lineWidth = 7; g.strokeRect(13, y + 13, W - 26, Z - 26); g.lineWidth = 2; g.strokeRect(24, y + 24, W - 48, Z - 48);
      if (!t) { for (let k = 0; k < 5; k++) vogel(W / 2 + (k - 2) * 170, y + Z / 2, .8 - Math.abs(k - 2) * .14, k === 2 ? this.farbe : '#1c2a27', Math.PI / 2 * 0); continue; }
      const txt = (t.art === 'start' ? 'Start' : t.name).toUpperCase(); g.fillStyle = schrift; g.textAlign = 'center'; g.textBaseline = 'middle'; let px = 112; do { g.font = `800 ${px}px "Avenir Next Condensed","HelveticaNeue-CondensedBlack","Roboto Condensed","Arial Narrow",Impact,sans-serif`; px -= 4; } while (g.measureText(txt).width > W - 300 && px > 30); try { g.letterSpacing = '5px'; } catch { /* alt */ } g.fillText(txt, W / 2, y + Z / 2 + 5); vogel(95, y + Z / 2, .82, ziel ? '#d9a441' : this.farbe, .5); vogel(W - 95, y + Z / 2, .82, ziel ? '#d9a441' : this.farbe, -.5);
      if (ziel) for (let k = 0; k < 2; k++) for (let j = 0; j < 3; j++) for (let q = 0; q < 2; q++) { g.fillStyle = (j + q) % 2 ? '#0f2f2e' : '#f3ead2'; g.fillRect(k ? W - 178 + q * 17 : 144 + q * 17, y + 61 + j * 17, 17, 17); } }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; this.g.off.push(() => t.dispose()); return t;
  }

  // ------------------------------------------------------------ gemalte Schwalben
  _schwalben() {
    const { S } = this, c = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), g = c.getContext('2d'); g.translate(8, 8); g.scale(1.12, 1.12); g.fillStyle = '#fff'; g.fill(new Path2D(VOGEL)); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 240; i++) { g.globalAlpha = Math.random() * .5; g.beginPath(); g.arc(Math.random() * 100, Math.random() * 100, Math.random() * 1.5, 0, 7); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; const A = 11, n = Math.floor((S.L - 26) / A), geo = new THREE.PlaneGeometry(1.25, 2.1).rotateX(-Math.PI / 2), iS = new Float32Array(n), stoff = new THREE.MeshStandardMaterial({ map: t, color: '#f6efdd', transparent: true, depthWrite: false, roughness: .75, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -6 });
    const u = this.u; stoff.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float iS; uniform float uS; uniform float uZeit; varying float vA; varying float vP;').replace('#include <begin_vertex>', `#include <begin_vertex>
float d = iS - uS; vA = smoothstep( -9., -1., d ) * ( 1. - smoothstep( 66., 118., d ) ); vP = pow( .5 + .5 * sin( d * .13 - uZeit * 5. ), 8. ); if ( vA < .01 ) transformed *= 0.;`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNacht; varying float vA; varying float vP;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a *= vA * ( .62 + .38 * vP );').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * ( .03 + uNacht * ( .26 + .5 * vP ) );'); }; stoff.customProgramCacheKey = () => 'ausfahrt-vogel';
    const m = this.voegel = new THREE.InstancedMesh(geo, stoff, n); m.frustumCulled = false; m.renderOrder = 2; const X = new THREE.Vector3(), Z = new THREE.Vector3(); for (let i = 0; i < n; i++) { const s = 16 + i * A, a = S.an(s - 1), ax = a.x, ay = a.y, az = a.z, b = S.an(s + 1), dy = (b.y - ay) / 2; Z.set(Math.sin(b.h), -dy, Math.cos(b.h)).normalize(); X.set(Math.cos(b.h), 0, -Math.sin(b.h)); N.crossVectors(Z, X).normalize(); M.makeBasis(X, N, Z); P.set((ax + b.x) / 2, (ay + b.y) / 2 + .035, (az + b.z) / 2); M.setPosition(P); m.setMatrixAt(i, M); iS[i] = s; }
    geo.setAttribute('iS', new THREE.InstancedBufferAttribute(iS, 1)); this.g.add(m); this.g.off.push(() => { t.dispose(); stoff.dispose(); this.stoff.dispose(); this.tuchStoff.dispose(); this.glas?.dispose(); });
  }

  // ------------------------------------------------------------ Milchflaschen
  _flaschen() {
    const { S } = this, prof = [[0, 0], [.15, 0], [.165, .02], [.165, .3], [.15, .37], [.09, .47], [.078, .53], [.088, .55], [.088, .585], [.072, .595]].map(([x, y]) => new THREE.Vector2(x, y)), k = mergeGeometries([faerbe(new THREE.LatheGeometry(prof, 18), (x, y) => y > .49 ? '#dfe8e6' : y > .13 && y < .24 ? this.farbe : '#fbf8ee'), faerbe(new THREE.CylinderGeometry(.093, .096, .03, 16).translate(0, .605, 0), '#d9a441', 0, 0), faerbe(new THREE.SphereGeometry(.089, 14, 5, 0, 7, 0, 1.2).scale(1, .3, 1).translate(0, .612, 0), '#e6b85a'), faerbe(new THREE.TorusGeometry(.4, .014, 6, 36).rotateX(Math.PI / 2).translate(0, -.42, 0), '#f1cf7c', 0, 1)]);
    this.glas = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .22 }); const u = this.u; this.glas.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float iN; attribute float aG; uniform float uZeit; varying float vG;').replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
float dr = uZeit * 1.7 + instanceMatrix[ 3 ].x; mat2 R2 = mat2( cos( dr ), sin( dr ), - sin( dr ), cos( dr ) ); objectNormal.xz = R2 * objectNormal.xz;`).replace('#include <begin_vertex>', `#include <begin_vertex>
vG = aG; transformed.xz = R2 * transformed.xz; if ( aG < .5 ) { transformed.x += transformed.y * .22; transformed.y += .07 * sin( uZeit * 2.6 + instanceMatrix[ 3 ].z ); } else transformed.xz *= .86 + .14 * sin( uZeit * 3. );
transformed *= ( 1. - iN ) * smoothstep( 1.4, 3.4, distance( cameraPosition, instanceMatrix[ 3 ].xyz ) ); transformed.y += iN * 1.1;`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNacht; varying float vG;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * ( vG * ( .7 + uNacht * 1.5 ) + .1 + uNacht * .3 );'); }; this.glas.customProgramCacheKey = () => 'ausfahrt-milch';
    const m = this.milch = new THREE.InstancedMesh(k, this.glas, FLASCHEN); m.frustumCulled = false; this.nimm = new THREE.InstancedBufferAttribute(new Float32Array(FLASCHEN), 1); k.setAttribute('iN', this.nimm); this.flaschen = [];
    const paare = FLASCHEN / 2, a = 70, b = S.L - 90; for (let j = 0; j < paare; j++) for (const d of [0, 9]) { const s = a + (b - a) * (j + .5) / paare + d, i = Math.round(s / 2), kr = S.k[klemm(i + 3, 0, S.n - 1)], frei = Math.max(0, S.b[klemm(i, 0, S.n - 1)] - .75), seit = Math.abs(kr) > .012 ? (kr > 0 ? -1 : 1) * Math.min(.8, frei) : (j % 2 ? 1 : -1) * Math.min(.75, frei) * (d ? .6 : 1), q = S.an(s, seit), f = { s, seit, x: q.x, z: q.z, y: this.y(s, seit), da: false, t: 0 }; this.flaschen.push(f); }
    this.flaschen.sort((p, q) => p.s - q.s); this.flaschen.forEach((f, i) => { M.makeTranslation(f.x, f.y + .5, f.z); m.setMatrixAt(i, M); }); this.g.add(m); this.gesammelt = 0;
  }

  /** pos: Spieler, s: Streckenlänge. Meldet: kleinTor(i, tor), flasche(f, n) */
  update(dt, pos, s, vor, melde = {}) {
    this.u.uZeit.value += dt; this.u.uS.value = s; const { klein, v, bieg, ort } = this, B = bieg.array; let i = this.naechste; while (i < klein.length && klein[i].s < s) { if (vor != null && klein[i].s > vor - .01) { klein[i].durch = true; melde.kleinTor?.(i, klein[i]); } i++; } while (i > 0 && klein[i - 1].s > s + 30) i--; this.naechste = i;
    for (let k = Math.max(0, i * 2 - 6), e = Math.min(klein.length * 2, i * 2 + 6); k < e; k++) { // Stangen weichen dem Moped aus und federn zurück
      const dx = ort[k * 3] - pos.x, dz = ort[k * 3 + 1] - pos.z, d = Math.hypot(dx, dz), a = ort[k * 3 + 2], c = Math.cos(a), q = Math.sin(a); if (d < .95) { const f = (.95 - d) * 90 * dt / (d || 1), wx = dx * f, wz = dz * f; v[k * 2] += wx * c - wz * q; v[k * 2 + 1] += wx * q + wz * c; }
      for (const j of [0, 1]) { const o = k * 3 + j, w = k * 2 + j; v[w] += (-B[o] * 60 - v[w] * 3.2) * Math.min(dt, .03); B[o] = klemm(B[o] + v[w] * dt, -1.5, 1.5); } const z = (k >> 1) === i ? 1 : 0; B[k * 3 + 2] += (z - B[k * 3 + 2]) * Math.min(1, dt * 6);
    } bieg.needsUpdate = true;
    let neu = false; for (let j = 0; j < this.flaschen.length; j++) { const f = this.flaschen[j]; if (f.da) { if (f.t < 1) { f.t = Math.min(1, f.t + dt * 4.5); this.nimm.array[j] = f.t * f.t; neu = true; } continue; } const dx = f.x - pos.x, dz = f.z - pos.z; if (dx * dx + dz * dz < 2.6 && Math.abs(f.y - pos.y) < 2.5) { f.da = true; this.gesammelt++; melde.flasche?.(f, this.gesammelt); } } if (neu) this.nimm.needsUpdate = true;
  }
}
function wimpelchen(f) { const g = new THREE.BufferGeometry(), a = .13, h = .3; g.setAttribute('position', new THREE.Float32BufferAttribute([-a, 0, 0, 0, -h * .68, 0, a, 0, 0, -a, 0, 0, -a * .55, -h, 0, 0, -h * .68, 0, a, 0, 0, 0, -h * .68, 0, a * .55, -h, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: 9 }, () => [0, 0, 1]).flat(), 3)); return faerbe(g, f, (x, y) => -y / h * .55); }
export const MILCH = FLASCHEN;
