// Thesenzettel des Tackers: ein Netz für alle, erst im Flug, dann festgenagelt in Wand, Boden, Blech oder Ärmel. Der älteste macht dem neuesten Platz.
//   wirf(von, nach, sek, gr) -> Zettel    fliegt, Endgröße gr m; danach steck(z, {...}) oder los(z)
//   steck(z, { x, y, z, nx, ny, nz, g, an?, lebt?, dauer?, oben? })   an = Object3D: fährt mit · lebt() falsch: fällt ab · oben = Richtung der Oberkante am Boden
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const { PI, sin, cos, min, max, random } = Math, V = THREE.Vector3, N = 95, BLEIBT = 40, SP = 5, ZE = 4, NAGEL = SP * ZE - 1, rr = (a, b) => a + random() * (b - a);
const _m = new THREE.Matrix4(), _n = new THREE.Matrix4(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _a = new V(), _b = new V(), _c = new V(), _s = new V(), NULL = new THREE.Matrix4().makeScale(0, 0, 0), VORN = new V(0, 0, 1);
/** [Nummer, Text, Papier]. Zeilen mit | getrennt, höchstens drei, damit man sie im Vorbeigehen lesen kann */
export const THESEN = [[1, 'ERST|KAFFEE'], [4, 'MEHR|BÄNKE!', 'gelb'], [7, 'RAD GEHT|VOR', 'blau'], [12, 'PARKEN IST|GLÜCK'], [17, 'WER BOHRT,|BRINGT|KUCHEN', 'gelb'], [23, 'MONTAG|WEG!', 'rosa'], [29, 'SOLJANKA|FÜR ALLE'], [31, 'SENF IST|GEMÜSE', 'gelb'], [38, 'ICH WAR|ZUERST DA', 'blau'], [41, 'BAUSTELLE|IST KUNST'], [44, 'PFAND IST|AUCH GELD', 'rosa'], [52, 'HIER HING|NOCH NIX'], [56, 'STORCH|HAT|VORFAHRT', 'blau'], [63, 'HÄLT|SCHON'], [70, 'RASEN BITTE|BETRETEN', 'gelb'], [77, 'DER BUS|KOMMT.|MORGEN.'], [88, 'NICHT|ABREISSEN', 'rosa'], [95, 'SCHLUSS|JETZT'], [96, 'ZÄHLEN|IST|SCHWER', 'blau']];
const PAPIER = { creme: ['#f7eed6', '#e6d6b0'], gelb: ['#ffe27a', '#ecc246'], blau: ['#cfe8f2', '#a5cbdc'], rosa: ['#ffcfc4', '#ecaa9c'] };
function bogen() {
  const B = 232, H = 256, c = document.createElement('canvas'); c.width = B * SP; c.height = H * ZE; const g = c.getContext('2d'); let k = 5; const r = () => (k = k * 16807 % 2147483647) / 2147483647;
  THESEN.forEach(([nr, text, art], i) => {
    const [hell, dunkel] = PAPIER[art ?? 'creme'], x0 = i % SP * B, y0 = (i / SP | 0) * H, w = B - 16, h = H - 14; g.save(); g.beginPath(); g.rect(x0, y0, B, H); g.clip(); g.translate(x0 + 8, y0 + 7);
    g.beginPath(); g.moveTo(1, 3); for (let x = 0; x <= w; x += 18) g.lineTo(x, r() * 3); for (let y = 0; y <= h; y += 22) g.lineTo(w - r() * 3, y); for (let x = w; x >= 0; x -= 11) g.lineTo(x, h - r() * 9); for (let y = h; y >= 0; y -= 22) g.lineTo(r() * 3, y); g.closePath(); const v = g.createLinearGradient(0, 0, w * .3, h); v.addColorStop(0, hell); v.addColorStop(.7, hell); v.addColorStop(1, dunkel); g.fillStyle = v; g.fill(); g.lineWidth = 9; g.strokeStyle = '#1d1712'; g.lineJoin = 'round'; g.stroke();
    g.textAlign = 'center'; g.fillStyle = '#b3261a'; g.font = '900 34px Georgia, "Times New Roman", serif'; g.fillText('THESE ' + nr, w / 2, 66, w - 34); g.fillRect(22, 77, w - 44, 4);
    const Z = text.split('|'), px = Z.length > 2 ? 40 : 48, ab = 84 + (h - 84 - 26) / 2 - (Z.length - 1) * px * .53 + px * .36; g.fillStyle = '#17120e'; g.font = `900 ${px}px "Arial Black", "Helvetica Neue", Arial, sans-serif`; Z.forEach((t, j) => { g.save(); g.translate(w / 2, ab + j * px * 1.06); g.rotate((r() - .5) * .05); g.fillText(t, 0, 0, w - 26); g.restore(); }); g.restore();
  });
  { const x0 = (SP - 1) * B, y0 = (ZE - 1) * H, v = g.createLinearGradient(x0, 0, x0 + B, 0); v.addColorStop(0, '#5a6066'); v.addColorStop(.4, '#eef2f4'); v.addColorStop(1, '#6b7278'); g.fillStyle = v; g.fillRect(x0, y0, B, H); } // Stahl für den Nagel
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/** Blatt 1 breit, 1,1 hoch, Ursprung am Nagel, Vorderseite nach +z; unten rollt es sich auf */
function form() {
  const p = new THREE.PlaneGeometry(1, 1.1, 4, 6).translate(0, -.42, 0), P = p.attributes.position, K = (g, k) => g.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(k), 1)); for (let i = 0; i < P.count; i++) { const t = max(0, .02 - P.getY(i)), x = P.getX(i); P.setZ(i, .015 + .17 * t * t + .1 * max(0, t - .5) * max(0, x) * 2 + .03 * x * x); } p.computeVertexNormals();
  const kopf = new THREE.CylinderGeometry(.062, .062, .034, 10).rotateX(PI / 2).translate(0, 0, .075), stift = new THREE.CylinderGeometry(.021, .021, .2, 6).rotateX(PI / 2).translate(0, 0, -.03); K(p, 0); K(kopf, 1); K(stift, 1); return mergeGeometries([p, kopf, stift]);
}
function stoff() {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), bild = { value: bogen() }, uT = { value: 0 }; m.name = 'tacker:zettel'; m.defines = { ...m.defines, BEWEGT: '', TROCKEN: '' }; m.userData.uT = uT; m.userData.bild = bild.value;
  m.onBeforeCompile = (s) => {
    s.uniforms.bild = bild; s.uniforms.uT = uT;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iD; attribute float aK; uniform float uT; varying vec3 vU;').replace('#include <begin_vertex>', `#include <begin_vertex>
      float fz = iD.x, ti = max( 0., - position.y ) * ( 1. - aK ); if ( iD.w < 0. ) transformed.z *= .2; transformed.z += max( iD.w, 0. ) * ti * ( .05 + .05 * sin( uT * 7.3 + iD.y + position.x * 2. ) + .035 * sin( uT * 17. + iD.y * 3. + position.y * 5. ) );
      if ( aK > .5 ) fz = ${NAGEL}.; vec2 uz = aK > .5 ? vec2( .5 + position.x * 5., .5 ) : vec2( position.x + .5, ( position.y + .97 ) / 1.1 ); vU = vec3( ( mod( fz, ${SP}. ) + uz.x ) / ${SP}., 1. - ( floor( fz / ${SP}. ) + 1. - uz.y ) / ${ZE}., aK );`)
      .replace('#include <project_vertex>', '#include <project_vertex>\nfloat weg = length( mvPosition.xyz ); mvPosition.xyz *= 1. - iD.z * clamp( weg * .12, .4, 2. ) / max( weg, .5 ); gl_Position = projectionMatrix * mvPosition;'); // Vorzug zum Auge wie bei den Einschusslöchern
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D bild; varying vec3 vU;').replace('#include <map_fragment>', 'vec4 tb = texture2D( bild, vU.xy ); if ( tb.a < .5 ) discard; diffuseColor = vec4( gl_FrontFacing || vU.z > .5 ? tb.rgb : vec3( .72, .66, .52 ), 1. );').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * .05;'); // auch im Schatten noch lesbar
  }; m.customProgramCacheKey = () => 'tacker:zettel'; return m;
}

export class Zettel {
  constructor(ctx) {
    this.ctx = ctx; const g = form(), m = this.m = stoff(), o = this.netz = new THREE.InstancedMesh(g, m, N); this.iD = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('iD', this.iD); o.name = 'tacker:zettel'; o.frustumCulled = false; o.castShadow = false; o.receiveShadow = true; o.raycast = () => {}; o.count = 0; o.visible = false; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    ctx.scene.add(o); ctx.programme?.vorrat?.(o); this.l = Array.from({ length: N }, (_, i) => ({ i, t: -1, m: new THREE.Matrix4(), von: new V(), nach: new V() })); this.i = 0; this.misch = []; this.lebt = false;
  }
  _text() { if (!this.misch.length) { this.misch = THESEN.map((_, i) => i); for (let i = this.misch.length - 1; i > 0; i--) { const j = random() * (i + 1) | 0; [this.misch[i], this.misch[j]] = [this.misch[j], this.misch[i]]; } } return this.misch.pop(); }
  _neu() { let i = this.i; for (let k = 0; k < N && this.l[i].t >= 0; k++) i = (i + 1) % N; if (this.l[i].t >= 0) i = this.i; /* voll: der nächste im Ring weicht */ this.i = (i + 1) % N; const z = this.l[i]; z.nr = (z.nr ?? 0) + 1; z.an = z.lebt = null; z.ab = 0; z.t = 0; this.netz.count = max(this.netz.count, i + 1); this.netz.visible = this.lebt = true; return z; }
  /** freier Platz mit neuem Text, zum gleichen Bild gehört ein steck() */
  _neuText() { const z = this._neu(); z.zelle = this._text(); return z; }
  wirf(von, nach, sek, gr = .4) { const z = this._neu(); z.art = 0; z.fg = gr; z.von.copy(von); z.nach.copy(nach); z.T = max(.01, sek); z.dreh = rr(-.6, .6); this.iD.setXYZW(z.i, z.zelle = this._text(), random() * 6, 0, 2.6); this.iD.needsUpdate = true; this._flug(z); return z; }
  _flug(z) { const k = min(1, z.t / z.T); _a.subVectors(z.von, z.nach); const l = _a.length() || 1; _a.divideScalar(l); _b.lerpVectors(z.von, z.nach, k); this._achsen(_a, 0, 1, 0, z.dreh * (1 - k)); this._leg(z.i, _m.compose(_b, _q, _s.setScalar(.14 + (z.fg - .14) * min(1, z.t * 11)))); }
  /** Drehung nach _q: Vorderseite nach n, Oberkante möglichst nach (ox, oy, oz) */
  _achsen(n, ox, oy, oz, dreh) { _s.set(ox, oy, oz).addScaledVector(n, -(ox * n.x + oy * n.y + oz * n.z)); if (_s.lengthSq() < 1e-4) _s.set(n.y, n.z, n.x).addScaledVector(n, -(n.x * n.y + n.y * n.z + n.z * n.x)); _s.normalize(); _c.crossVectors(_s, n); _q.setFromRotationMatrix(_n.makeBasis(_c, _s, n)).multiply(_r.setFromAxisAngle(VORN, dreh)); }
  _leg(i, m) { this.netz.setMatrixAt(i, m); this.netz.instanceMatrix.needsUpdate = true; }
  steck(z, o) {
    if (o.nr != null && z.nr !== o.nr) z = this._neuText(); const n = _a.set(o.nx, o.ny, o.nz).normalize(), boden = n.y > .75, ob = o.oben; this._achsen(n, boden ? ob?.x ?? 0 : 0, boden ? 0 : 1, boden ? ob?.z ?? -1 : 0, o.dreh ?? rr(-.3, .3)); Object.assign(z, { art: 1, t: 0, g: o.g ?? .4, an: o.an ?? null, lebt: o.lebt ?? null, dauer: o.dauer ?? BLEIBT, ab: 0 });
    z.m.compose(_b.set(o.x, o.y, o.z), _q, _s.setScalar(z.g)); if (z.an) { z.an.updateWorldMatrix(true, false); z.m.premultiply(_n.copy(z.an.matrixWorld).invert()); } this._stapel(z); this.iD.setXYZW(z.i, z.zelle, random() * 6, z.an ? .012 : boden ? .14 : .03, o.wind ?? (boden ? .5 : 1)); this.iD.needsUpdate = true; this._steht(z); return z;
  }
  /** Zettel auf Zettel: Der neue liegt obenauf, die darunter drückt er platt. Sonst stechen die Rollen der alten durch */
  _stapel(z) {
    const e = z.m.elements, s = Math.hypot(e[8], e[9], e[10]) || 1, nx = e[8] / s, ny = e[9] / s, nz = e[10] / s; z.rang = 0; for (let i = 0; i < this.netz.count; i++) { const o = this.l[i]; if (o === z || o.t < 0 || !o.art || o.an !== z.an) continue; const f = o.m.elements, dx = e[12] - e[4] * .42 - f[12] + f[4] * .42, dy = e[13] - e[5] * .42 - f[13] + f[5] * .42, dz = e[14] - e[6] * .42 - f[14] + f[6] * .42, d = dx * nx + dy * ny + dz * nz; if (d > .14 || d < -.14 || dx * dx + dy * dy + dz * dz > (z.g + o.g) ** 2 * .36 || (f[8] * nx + f[9] * ny + f[10] * nz) / o.g < .5) continue; z.rang = max(z.rang, min(13, o.rang + 1)); if (this.iD.getW(i) >= 0) this.iD.setW(i, -1); }
    const h = .012 + z.rang * .0065; e[12] += nx * h; e[13] += ny * h; e[14] += nz * h;
  }
  los(z) { if (z) { z.t = -1; z.an = z.lebt = null; this._leg(z.i, NULL); } }
  _steht(z) {
    let k = z.t < .16 ? 1 + .55 * (1 - z.t / .16) ** 2 : 1; if (z.ab > 0) k *= max(0, 1 - z.ab / .45); if (z.an) { let v = z.an.visible; for (let q = z.an.parent; q && v; q = q.parent) v = q.visible; if (!v) { this._leg(z.i, NULL); return; } z.an.updateWorldMatrix(true, false); _m.multiplyMatrices(z.an.matrixWorld, z.m); } else _m.copy(z.m); // Klatsch: erst zu groß, dann richtig
    if (k !== 1) _m.scale(_s.set(k, k, k)); if (z.ab > 0) _m.elements[13] -= z.ab * z.ab * 3; this._leg(z.i, _m);
  }
  update(dt) {
    if (!this.lebt) return; this.m.userData.uT.value = (this.m.userData.uT.value + dt) % 600; let hoch = 0; for (let i = 0; i < this.netz.count; i++) { const z = this.l[i]; if (z.t < 0) continue; const alt = z.t; z.t += dt; hoch = i + 1; if (!z.art) { if (z.t > z.T + .5) this.los(z); else this._flug(z); continue; }
      if (!z.ab && (z.t > z.dauer || z.lebt && !z.lebt() || z.an && !z.an.parent)) { if (z.an && !z.an.parent) { this.los(z); continue; } z.ab = .001; } if (z.ab && (z.ab += dt) > .45) { this.los(z); continue; } if (alt < .16 || z.ab || z.an) this._steht(z); } this.netz.count = hoch; this.lebt = this.netz.visible = hoch > 0;
  }
  leeren() { for (const z of this.l) this.los(z); this.netz.count = 0; this.netz.visible = this.lebt = false; }
}
