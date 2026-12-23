// Druckerei: Plakatmotive (Holzschnitt-Art, im Code gezeichnet), Druckform und Papierbogen als Materialien. Was der Spieler färbt, ist genau das, was auf dem Bogen steht.
export const W = 384, H = 480, GX = 12, GY = 15, VOLL = 1.7; // VOLL: höchster Farbwert, der in die Textur passt
export const FARBEN = [
  { id: 'schwarz', name: { de: 'Schwarz' }, hex: '#16130f', css: '#1d1a16', trocken: 5 },
  { id: 'rot', name: { de: 'Rot' }, hex: '#a51509', css: '#b3261a', trocken: 6 },
  { id: 'blau', name: { de: 'Blau' }, hex: '#0b3478', css: '#1f4f9c', trocken: 7 },
];
const F = '"Palatino Linotype", Palatino, "Book Antiqua", Georgia, "Times New Roman", serif';

function zeile(c, s, y, w, max, o = {}) {
  let g = max; const f = () => `${o.stil ?? ''} ${o.fett ?? 900} ${g}px ${F}`; c.font = f(); if ('letterSpacing' in c) c.letterSpacing = (o.sperr ?? 0) + 'px';
  const m = c.measureText(s).width; if (m > w) { g *= w / m; c.font = f(); } c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, W / 2 + (o.sperr ?? 0) / 2, y); if ('letterSpacing' in c) c.letterSpacing = '0px';
}
const weg = (c, f) => { c.save(); c.globalCompositeOperation = 'destination-out'; f(); c.restore(); };
const kreis = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 7); };
const zug = (c, ...p) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); };
/** Schraffur innerhalb des aktuellen Pfads, wie mit dem Stichel */
function schraffur(c, winkel, abstand, breite, raus = true) { c.save(); c.clip(); if (raus) c.globalCompositeOperation = 'destination-out'; c.translate(W / 2, H / 2); c.rotate(winkel); c.lineWidth = breite; for (let i = -400; i < 400; i += abstand) { c.beginPath(); c.moveTo(-400, i); for (let k = -400; k <= 400; k += 40) c.lineTo(k, i + Math.sin(k * .05 + i) * 1.6); c.stroke(); } c.restore(); }
function rahmen(c, art) {
  c.lineWidth = 9; c.strokeRect(10, 10, W - 20, H - 20); c.lineWidth = 2.5; c.strokeRect(21, 21, W - 42, H - 42);
  for (const [x, y] of [[21, 21], [W - 21, 21], [21, H - 21], [W - 21, H - 21]]) { weg(c, () => { kreis(c, x, y, 17); c.fill(); }); c.save(); c.translate(x, y); if (art) { c.rotate(Math.PI / 4); c.fillRect(-9, -9, 18, 18); weg(c, () => c.fillRect(-3.5, -3.5, 7, 7)); } else for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); c.beginPath(); c.ellipse(0, -7, 4, 7, 0, 0, 7); c.fill(); } c.restore(); }
}
const wellen = (c, y, n, a = 8) => { c.lineWidth = 6; for (let j = 0; j < n; j++) { c.beginPath(); for (let x = 40; x <= W - 40; x += 6) c.lineTo(x, y + j * 17 + Math.sin((x + j * 23) * .11) * a * (1 - j * .12)); c.stroke(); } };
const strahlen = (c, x, y, a, b, n) => { for (let i = 0; i < n; i++) { const w = i / n * Math.PI * 2, d = .035; zug(c, x + Math.cos(w - d) * a, y + Math.sin(w - d) * a, x + Math.cos(w) * (i % 2 ? b : b * .82), y + Math.sin(w) * (i % 2 ? b : b * .82), x + Math.cos(w + d) * a, y + Math.sin(w + d) * a); c.fill(); } };

export const MOTIVE = {
  suppe: (c) => { rahmen(c); zeile(c, 'SUPPE', 84, 300, 100); zeile(c, 'heute. morgen auch.', 146, 280, 30, { stil: 'italic', fett: 700 });
    c.lineWidth = 9; c.lineCap = 'round'; for (const x of [140, 192, 244]) { c.beginPath(); c.moveTo(x, 256); c.bezierCurveTo(x - 26, 232, x + 26, 212, x, 182); c.stroke(); }
    c.beginPath(); c.moveTo(72, 286); c.bezierCurveTo(78, 392, 142, 404, 192, 404); c.bezierCurveTo(242, 404, 306, 392, 312, 286); c.closePath(); c.fill(); schraffur(c, .5, 13, 3.4);
    c.beginPath(); c.ellipse(192, 286, 122, 25, 0, 0, 7); c.fill(); weg(c, () => { c.beginPath(); c.ellipse(192, 284, 106, 16, 0, 0, 7); c.fill(); }); for (const [x, y] of [[150, 284], [190, 291], [228, 282], [256, 288], [170, 276]]) { kreis(c, x, y, 6); c.fill(); }
    c.save(); c.translate(300, 262); c.rotate(.55); c.fillRect(-6, -76, 12, 92); c.restore(); zeile(c, 'KÄTHES ECK · AM MARKT', 436, 300, 25, { sperr: 1 }); },
  schwan: (c) => { rahmen(c, 1); zeile(c, 'GESUCHT', 76, 306, 84); zeile(c, 'wegen Papierdiebstahl', 128, 290, 28, { stil: 'italic', fett: 700 });
    c.beginPath(); c.moveTo(82, 326); c.bezierCurveTo(98, 382, 262, 386, 300, 314); c.bezierCurveTo(318, 286, 322, 268, 330, 252); c.bezierCurveTo(286, 262, 232, 246, 190, 282); c.bezierCurveTo(172, 296, 158, 292, 152, 270); c.bezierCurveTo(146, 240, 186, 226, 178, 190); c.bezierCurveTo(170, 160, 128, 158, 116, 184); c.bezierCurveTo(112, 196, 116, 206, 128, 208); c.bezierCurveTo(146, 200, 154, 208, 142, 228); c.bezierCurveTo(118, 262, 74, 284, 82, 326); c.closePath(); c.fill();
    c.save(); c.beginPath(); c.moveTo(196, 292); c.bezierCurveTo(240, 262, 290, 270, 322, 262); c.bezierCurveTo(306, 306, 276, 340, 206, 340); c.closePath(); schraffur(c, -.35, 12, 3.4); c.restore();
    zug(c, 118, 184, 84, 200, 120, 206); c.fill(); weg(c, () => { kreis(c, 134, 184, 5); c.fill(); }); c.save(); c.translate(76, 218); c.rotate(-.28); c.fillRect(-25, -8, 46, 58); weg(c, () => { c.fillRect(-20, -3, 36, 48); }); c.lineWidth = 3; for (let i = 0; i < 5; i++) { zug(c, -15, 6 + i * 9, 11, 6 + i * 9); c.stroke(); } c.restore();
    wellen(c, 372, 2); zeile(c, 'hört auf MARTIN. Selten.', 434, 300, 28); },
  parken: (c) => { rahmen(c, 1); zeile(c, 'HALT!', 84, 290, 104); c.lineWidth = 20; kreis(c, 192, 254, 100); c.stroke(); c.lineWidth = 5; kreis(c, 192, 254, 80); c.stroke(); c.lineWidth = 12; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + .2; zug(c, 192 + Math.cos(a) * 20, 254 + Math.sin(a) * 20, 192 + Math.cos(a) * 90, 254 + Math.sin(a) * 90); c.stroke(); }
    kreis(c, 192, 254, 28); c.fill(); weg(c, () => { kreis(c, 192, 254, 10); c.fill(); }); weg(c, () => { c.lineWidth = 50; zug(c, 106, 340, 278, 168); c.stroke(); }); c.lineWidth = 28; zug(c, 100, 346, 284, 162); c.stroke();
    zeile(c, 'PARKVERBOT', 388, 310, 58); zeile(c, 'gilt auch für Kutschen', 434, 290, 27, { stil: 'italic', fett: 700 }); },
  schiff: (c) => { rahmen(c); zeile(c, 'FLUSSFAHRT', 80, 312, 70); zeile(c, 'Rückweg inklusive', 126, 270, 29, { stil: 'italic', fett: 700 });
    zug(c, 58, 290, 336, 290, 306, 346, 88, 346); c.fill(); weg(c, () => { c.lineWidth = 4; zug(c, 74, 304, 322, 304); c.stroke(); }); c.fillRect(112, 244, 158, 40); weg(c, () => { for (let i = 0; i < 6; i++) c.fillRect(121 + i * 25, 253, 15, 17); }); c.fillRect(138, 212, 74, 28); weg(c, () => { for (let i = 0; i < 3; i++) c.fillRect(145 + i * 22, 218, 15, 13); }); zug(c, 226, 244, 232, 178, 260, 178, 256, 244); c.fill(); weg(c, () => c.fillRect(226, 192, 40, 9));
    for (const [x, y, r] of [[250, 164, 13], [272, 152, 17], [298, 150, 21], [322, 160, 14]]) { kreis(c, x, y, r); c.fill(); } weg(c, () => { for (const [x, y, r] of [[250, 164, 7], [272, 152, 10], [298, 150, 14], [322, 160, 8]]) { kreis(c, x, y, r); c.fill(); } }); zug(c, 86, 290, 86, 196, 128, 214, 90, 228); c.lineWidth = 5; c.stroke(); c.fill();
    wellen(c, 356, 3); zeile(c, 'RIKE & ELBE · TÄGLICH', 436, 306, 27, { sperr: 1 }); },
  vortrag: (c) => { rahmen(c, 1); zeile(c, 'VORTRAG', 78, 306, 82); zeile(c, 'drei Stunden, eine Pause', 126, 300, 27, { stil: 'italic', fett: 700 });
    c.beginPath(); c.ellipse(192, 256, 66, 88, 0, 0, 7); c.fill(); zug(c, 134, 210, 128, 154, 176, 184); c.fill(); zug(c, 250, 210, 256, 154, 208, 184); c.fill(); weg(c, () => { kreis(c, 164, 218, 25); c.fill(); kreis(c, 220, 218, 25); c.fill(); }); c.lineWidth = 4; for (const x of [164, 220]) { kreis(c, x, 218, 19); c.stroke(); kreis(c, x, 219, 10); c.fill(); } weg(c, () => { zug(c, 192, 228, 182, 246, 192, 262, 202, 246); c.fill(); c.lineWidth = 5; for (let j = 0; j < 4; j++) for (let i = -2 + (j > 2); i <= 2 - (j > 2); i++) { c.beginPath(); c.arc(192 + i * 21 + (j % 2 ? 10 : 0) - 5, 274 + j * 15, 8, .2, 2.9); c.stroke(); } });
    c.beginPath(); c.moveTo(192, 366); c.bezierCurveTo(150, 334, 96, 336, 62, 350); c.lineTo(62, 398); c.bezierCurveTo(100, 384, 152, 386, 192, 408); c.bezierCurveTo(232, 386, 284, 384, 322, 398); c.lineTo(322, 350); c.bezierCurveTo(288, 336, 234, 334, 192, 366); c.closePath(); c.fill(); weg(c, () => { c.lineWidth = 4; zug(c, 192, 368, 192, 402); c.stroke(); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(192 + s * 16, 366 + i * 11); c.quadraticCurveTo(192 + s * 70, 344 + i * 11, 192 + s * 116, 354 + i * 11); c.stroke(); } });
    zeile(c, 'LEUCOREA · SAAL LINKS', 436, 300, 25, { sperr: 1 }); },
  ablass: (c) => { rahmen(c, 1); zeile(c, 'ABLASS 2.0', 80, 312, 74); strahlen(c, 192, 198, 56, 98, 24); kreis(c, 192, 198, 48); c.fill(); weg(c, () => { c.lineWidth = 4; kreis(c, 192, 198, 40); c.stroke(); zeile(c, '€', 200, 80, 66); });
    c.beginPath(); c.roundRect(122, 268, 140, 200, 20); c.save(); c.clip(); c.fillRect(0, 0, W, 384); c.restore(); weg(c, () => { c.fillRect(150, 280, 84, 11); c.beginPath(); c.roundRect(136, 304, 112, 70, 6); c.fill(); }); zeile(c, 'PARKSÜNDE', 326, 100, 22); zeile(c, 'BEZAHLT ✓', 352, 100, 20); zeile(c, 'jetzt ohne schlechtes Gewissen', 412, 306, 27, { stil: 'italic', fett: 700 }); zeile(c, 'DIE APP VON DR. TETZLAFF', 440, 300, 20, { sperr: 1 }); },
  hochzeit: (c) => { rahmen(c); zeile(c, 'HOCHZEIT', 82, 308, 84); zeile(c, 'die ganze Stadt feiert', 132, 290, 29, { stil: 'italic', fett: 700 }); strahlen(c, 192, 262, 108, 142, 32);
    c.lineWidth = 17; kreis(c, 154, 280, 52); c.stroke(); weg(c, () => { c.lineWidth = 25; c.beginPath(); c.arc(230, 280, 52, 2.4, 4.4); c.stroke(); }); kreis(c, 230, 280, 52); c.stroke(); weg(c, () => { c.lineWidth = 25; c.beginPath(); c.arc(154, 280, 52, .35, .95); c.stroke(); }); c.beginPath(); c.arc(154, 280, 52, .25, 1.05); c.stroke();
    c.beginPath(); c.moveTo(192, 226); c.bezierCurveTo(158, 200, 150, 172, 172, 164); c.bezierCurveTo(184, 160, 190, 168, 192, 176); c.bezierCurveTo(194, 168, 200, 160, 212, 164); c.bezierCurveTo(234, 172, 226, 200, 192, 226); c.fill(); zeile(c, 'MARTIN & KATHARINA', 394, 306, 34); zeile(c, 'Freibier, bis es alle ist', 434, 280, 25, { stil: 'italic', fett: 700 }); },
  fest: (c) => { rahmen(c); zeile(c, 'STADTFEST', 80, 312, 84); zeile(c, 'aufgeräumt wird morgen', 130, 290, 29, { stil: 'italic', fett: 700 }); for (const [x, y, q, n] of [[192, 222, 74, 14], [88, 236, 44, 10], [298, 230, 48, 10]]) { c.lineWidth = 6; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + .2, l = i % 2 ? q : q * .72; zug(c, x + Math.cos(a) * q * .26, y + Math.sin(a) * q * .26, x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); kreis(c, x + Math.cos(a) * (l + 5), y + Math.sin(a) * (l + 5), 5.5); c.fill(); } kreis(c, x, y, q * .13); c.fill(); }
    for (const x of [148, 212]) { c.fillRect(x, 316, 26, 92); c.beginPath(); c.moveTo(x - 3, 318); c.quadraticCurveTo(x + 13, 302, x + 13, 282); c.quadraticCurveTo(x + 13, 302, x + 29, 318); c.fill(); weg(c, () => { c.fillRect(x + 9, 330, 8, 14); c.fillRect(x + 9, 356, 8, 14); }); } c.fillRect(170, 340, 46, 68); for (const [x, w, h] of [[44, 52, 40], [98, 48, 54], [240, 54, 52], [296, 46, 36]]) { c.fillRect(x, 408 - h, w, h); zug(c, x - 5, 408 - h, x + w / 2, 384 - h, x + w + 5, 408 - h); c.fill(); weg(c, () => { for (let i = 0; i < 3; i++) c.fillRect(x + 8 + i * (w - 14) / 3, 418 - h, 6, 10); }); }
    zeile(c, 'AUF DEM MARKT · BIS ES HELL WIRD', 436, 306, 24, { sperr: 1 }); },
  laute: (c) => { rahmen(c); zeile(c, 'KONZERT', 80, 306, 84); zeile(c, 'für Laute. Und Leise.', 130, 280, 31, { stil: 'italic', fett: 700 }); c.save(); c.translate(192, 288); c.rotate(.62); c.beginPath(); c.moveTo(-11, -46); c.bezierCurveTo(-30, -30, -74, 4, -72, 48); c.bezierCurveTo(-70, 98, -30, 110, 0, 110); c.bezierCurveTo(30, 110, 70, 98, 72, 48); c.bezierCurveTo(74, 4, 30, -30, 11, -46); c.closePath(); c.fill(); c.fillRect(-11, -142, 22, 100); c.save(); c.translate(0, -140); c.rotate(-1.15); c.fillRect(-9, -54, 18, 56); for (let i = 0; i < 4; i++) c.fillRect(-20, -50 + i * 13, 40, 5); c.restore();
    weg(c, () => { c.lineWidth = 2.6; for (let i = -2; i <= 2; i++) { zug(c, i * 3.6, -140, i * 6, 84); c.stroke(); } c.fillRect(-26, 82, 52, 6); c.lineWidth = 5; kreis(c, 0, 26, 21); c.stroke(); for (let i = 0; i < 4; i++) c.fillRect(-11, -128 + i * 22, 22, 3); }); kreis(c, 0, 26, 12); c.fill(); c.restore();
    c.lineWidth = 6; for (const [x, y, s] of [[86, 232, 1], [306, 344, 1], [84, 366, .8]]) { c.beginPath(); c.ellipse(x, y, 12 * s, 9 * s, -.4, 0, 7); c.fill(); zug(c, x + 10 * s, y, x + 10 * s, y - 44 * s, x + 28 * s, y - 32 * s); c.stroke(); } zeile(c, 'HEUTE IM HOF · EINTRITT FREI', 436, 302, 24, { sperr: 1 }); },
};

/** Motive als Texturen: { suppe: { tex, bild } } */
export function motivTexturen(THREE) {
  const out = {}; for (const [id, f] of Object.entries(MOTIVE)) { const k = document.createElement('canvas'); k.width = W; k.height = H; const c = k.getContext('2d'); c.lineJoin = 'round'; f(c);
    c.globalCompositeOperation = 'destination-out'; let a = 7; const z = () => (a = a * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 240; i++) { c.globalAlpha = .25 + z() * .5; c.fillRect(z() * W, z() * H, 1 + z() * 2.5, 1 + z() * 2); } c.globalAlpha = 1; // Holz ist nie ganz glatt
    const tex = new THREE.CanvasTexture(k); tex.anisotropy = 4; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; out[id] = { tex, bild: k }; } return out;
}
/** Farbfeld: wie viel Farbe wo auf der Form liegt */
export function farbfeld(THREE) { const n = GX * GY, d = new Uint8Array(n * 4), tex = new THREE.DataTexture(d, GX, GY); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true; return { wert: new Float32Array(n), d, tex }; }
export function feldZeigen(f) { for (let i = 0; i < f.wert.length; i++) f.d[i * 4] = Math.min(255, f.wert[i] / VOLL * 255); f.tex.needsUpdate = true; }

const NOISE = 'float dh(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float dn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(dh(i), dh(i+vec2(1,0)), f.x), mix(dh(i+vec2(0,1)), dh(i+vec2(1,1)), f.x), f.y); }';
function eigen(m, key, U, vert, frag) { // Standardmaterial mit eigener Farbmischung
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); const u = Object.keys(U).map((k) => `uniform ${U[k].typ} ${k};`).join('\n');
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec2 vB; ${vert ? 'uniform float uT, uWeh, uRoll;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvB = uv; ${vert ?? ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vB; ${u.replace(/uniform float (uT|uWeh|uRoll);/g, '')} ${NOISE}`).replace('#include <map_fragment>', '#include <map_fragment>\n' + frag).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .16, glanz);'); };
  m.customProgramCacheKey = () => key; m.userData.U = U; return m;
}
/** Material der Druckform: spiegelverkehrte Bleilettern, darauf die Farbe */
export function formMaterial(THREE, feld, motiv) {
  const U = { uMask: { value: motiv, typ: 'sampler2D' }, uInk: { value: feld, typ: 'sampler2D' }, uCol: { value: new THREE.Color('#16130f'), typ: 'vec3' } };
  return eigen(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .5, metalness: .15 }), 'druck-form', U, null, `
    vec2 q = vec2((.5 - vB.x) / .92 + .5, (vB.y - .5) / .92 + .5); float inn = step(0., q.x) * step(q.x, 1.) * step(0., q.y) * step(q.y, 1.);
    float m = texture2D(uMask, q).a * inn, r = m - texture2D(uMask, q + vec2(.007, .007)).a * inn; float n = dn(vB * vec2(90., 110.));
    vec3 blei = mix(vec3(.20, .165, .125), vec3(.62, .585, .52), smoothstep(.2, .7, m)) * (.9 + .2 * n) + r * .22;
    float k = texture2D(uInk, vB).r * ${VOLL.toFixed(2)}, d = smoothstep(.04, .8, k + (n - .5) * .22);
    diffuseColor.rgb = mix(blei, uCol * (1. + .35 * r), d * mix(.72, .97, m)); float glanz = d * (.65 + .35 * m) + smoothstep(1.2, 1.6, k) * .3;`);
}
/** Material eines Bogens. Uniforms in material.userData.U */
export function bogenMaterial(THREE, leer) {
  const f = (v) => ({ value: v, typ: 'float' }), U = { uMask: { value: leer, typ: 'sampler2D' }, uInk: { value: leer, typ: 'sampler2D' }, uCol: { value: new THREE.Color('#16130f'), typ: 'vec3' }, uSchief: f(0), uNass: f(0), uSchmier: f(0), uKraft: f(0), uAn: f(0), uRiss: f(0), uT: f(0), uWeh: f(0), uRoll: f(0) };
  return eigen(new THREE.MeshStandardMaterial({ color: '#efe2c4', roughness: .93, side: THREE.DoubleSide }), 'druck-bogen', U, `
    float hang = 1. - uv.y; transformed.z += uWeh * hang * (sin(uT * 2.1 + position.x * 2.2 + uv.y * 2.) * .055 + sin(uT * 3.7 + position.x * 5.) * .02 + .03); transformed.z += uRoll * (uv.y - .5) * (uv.y - .5) * .9; transformed.y -= uRoll * .1 * abs(uv.y - .5);`, `
    float glanz = 0.; vec2 p = vB - .5; float rs = sin(uSchief), rc = cos(uSchief); p.y *= 1.25; p = mat2(rc, -rs, rs, rc) * p; p.y /= 1.25; vec2 q = p / .88 + .5; float n = dn(vB * vec2(120., 150.));
    diffuseColor.rgb *= .955 + .06 * n - .09 * uNass; if (uRiss != 0.) { float ri = vB.y - .5 + (dn(vec2(vB.x * 14., 3.)) - .5) * .16; if (ri * uRiss < 0.) discard; }
    if (uAn > .5 && q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) {
      float k = texture2D(uInk, vec2(1. - q.x, q.y)).r * ${VOLL.toFixed(2)}, m = 0., st = .6 + .8 * dn(vec2(vB.y * 46., 7.)); for (int i = 0; i < 9; i++) m = max(m, texture2D(uMask, q - vec2(.24, .05) * uSchmier * st * float(i) / 8.).a * (1. - float(i) * .085 * step(.01, uSchmier)));
      float fett = max(uKraft, smoothstep(1.2, 1.6, k)); m = mix(m, smoothstep(.1, .34, texture2D(uMask, q, 3.).a), clamp(fett, 0., 1.) * .9);
      float blass = max(-uKraft, 0.); m *= 1. - blass * (.45 + .75 * n); float d = smoothstep(.05, .72, k + (n - .5) * .3 * (1. - smoothstep(.5, .9, k)));
      m = max(m * d, smoothstep(1.32, 1.62, k + (dn(vB * 26.) - .5) * .5) * .92); if (!gl_FrontFacing) m *= .13; diffuseColor.rgb = mix(diffuseColor.rgb, uCol, clamp(m, 0., 1.) * .96); glanz = m * uNass * .9; }`);
}
/** Kleines Bild eines fertigen Bogens (für die Ergebniskarte) */
export function bogenBild(motiv, d, breite = 120) {
  const s = breite / W, k = document.createElement('canvas'), h = breite * 1.25; k.width = breite; k.height = h; const c = k.getContext('2d'); c.fillStyle = '#efe2c4'; c.fillRect(0, 0, breite, h);
  const t = document.createElement('canvas'); t.width = breite; t.height = h; const x = t.getContext('2d'); x.globalAlpha = d.kraft < 0 ? 1 + d.kraft * .6 : 1; for (let i = d.schmier > .05 ? 7 : 0; i >= 0; i--) { x.globalAlpha *= i ? .8 : 1; x.drawImage(motiv, i * d.schmier * 4, i * d.schmier, W * s, H * s); } if (d.kraft > .3) { x.globalAlpha = .7; for (const o of [-1.5, 1.5]) x.drawImage(motiv, o, o, W * s, H * s); }
  const a = document.createElement('canvas'); a.width = GX; a.height = GY; const y = a.getContext('2d'), im = y.createImageData(GX, GY); for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) im.data[(j * GX + i) * 4 + 3] = Math.min(255, d.feld[(GY - 1 - j) * GX + GX - 1 - i] / .75 * 255); y.putImageData(im, 0, 0);
  x.globalAlpha = 1; x.globalCompositeOperation = 'destination-in'; x.imageSmoothingEnabled = true; x.drawImage(a, 0, 0, breite, h); x.globalCompositeOperation = 'source-in'; x.fillStyle = d.css; x.fillRect(0, 0, breite, h);
  c.translate(breite / 2, h / 2); c.rotate(d.schief); c.scale(.88, .88); c.drawImage(t, -breite / 2, -h / 2); return k.toDataURL('image/png');
}
