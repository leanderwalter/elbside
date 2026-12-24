// Turmbesteigung der Schlosskirche: kurze Kamerafahrt durch die Wendeltreppe (drei Ausschnitte, Stufenzähler), dann steht die Figur in der Türmerstube.
// Überspringen mit Leertaste, F oder Esc. runter() ist der schnelle Weg zurück.
import * as THREE from 'three';
import { mat } from '../gfx/materials.js';
import { Bau, flut } from './lib-schloss.js';

const TAU = Math.PI * 2, STUFEN = 289, JE = 16, HOCH = 2.82, UNTEN = 7, RA = 1.75, RI = .24; // Stufen je Umdrehung, Ganghöhe
const SPRUECHE = [
  [['Drehkreuz, Münze, los.', 'Knapp 300 Stufen, sagt der Reiseführer.', 'Der Reiseführer steht unten.'], ['Stufe 140. Die Wade meldet sich.', 'Umkehren ginge. Wären aber auch 140.'], ['Fast oben. Das hast du vor 80 Stufen auch gedacht.']],
  [['Du schon wieder.', 'Die Stufen sind nicht weniger geworden.'], ['Halbzeit. Dein Stolz geht weiter, du musst mit.'], ['Gleich kommt Luft.']],
  [['Eintritt drei Euro, Muskelkater gratis.'], ['Hier oben gibt es keinen Aufzug. Unten auch nicht.'], ['Licht! Und Wind.']],
];

export function* turmsteigen(ctx, { welt, blick, TUERM, GALERIE, M }) {
  const group = new THREE.Group(); group.name = 'wendeltreppe'; group.visible = false; const u = { value: .5 };
  { const b = new Bau(M), n = JE * 3; b.to('t', '#cdbfa4'); // drei Umdrehungen, die Gruppe rückt mit
    for (let i = -JE; i < n - JE; i++) { const a = i / JE * TAU, c = (i + 1) / JE * TAU, y = (i + 1) / JE * HOCH, P = (r, w, h) => [r * Math.cos(w), h, r * Math.sin(w)]; b.col(i % 2 ? '#b8a98c' : '#c3b598').quad(P(RI, a, y), P(RA, a, y), P(RA, c, y), P(RI, c, y), null, Array(4).fill([0, 1, 0])); b.col('#9c8d72').quad(P(RI, a, y - HOCH / JE), P(RA, a, y - HOCH / JE), P(RA, a, y), P(RI, a, y), null, Array(4).fill([Math.sin(a), 0, -Math.cos(a)])); b.col('#8f8168').quad(P(RI, a, y - .3), P(RI, c, y - .3 + HOCH / JE), P(RA, c, y - .3 + HOCH / JE), P(RA, a, y - .3), null, Array(4).fill([0, -1, 0])); }
    b.col('#d9cdb4').lathe([[RI, -HOCH], [RI, HOCH * 2]], 12); b.col('#e3dac6').lathe([[RA, -HOCH], [RA, HOCH * 2]], 32, { flip: true });
    for (let k = -1; k < 2; k++) for (const [a, y] of [[1.1, 1.9], [4.2, 3.35]]) { b.to('l', '#dfe9f2'); b.at(0, y + k * HOCH, 0, 0, () => b.ring(RA - .03, a, () => b.quad([.13, -.3, 0], [-.13, -.3, 0], [-.13, .45, 0], [.13, .45, 0]))); b.to('t', '#a89a80').at(0, y + k * HOCH, 0, 0, () => b.ring(RA - .02, a, () => { for (const [x0, y0, x1, y1] of [[-.22, -.4, -.13, .55], [.13, -.4, .22, .55], [-.13, -.4, .13, -.3], [-.13, .45, .13, .55]]) b.quad([x1, y0, -.04], [x0, y0, -.04], [x0, y1, -.04], [x1, y1, -.04]); })); } yield;
    for (let i = -JE; i < n - JE; i++) { const P = (r, w, h) => [r * Math.cos(w), h, r * Math.sin(w)], a = i / JE * TAU, c = (i + 1) / JE * TAU, y = i / JE * HOCH + 1.05, z = y + HOCH / JE; b.to('e', '#2a2623').quad(P(RA - .07, c, z), P(RA - .07, a, y), P(RA - .07, a, y + .05), P(RA - .07, c, z + .05), null, Array(4).fill([-Math.cos(a), 0, -Math.sin(a)])).quad(P(RA - .07, a, y + .05), P(RA, a, y + .05), P(RA, c, z + .05), P(RA - .07, c, z + .05), null, Array(4).fill([0, 1, 0])); }
    const H = { u, color: '#ffe0b5', y0: 0, y1: 60, top: 1 }; for (const [k, m] of [['t', flut(['sandstone', { color: '#ffffff', vertexColors: true, joint: '#8f8064', dry: true, strength: .5 }], H)], ['l', new THREE.MeshBasicMaterial({ vertexColors: true })], ['e', mat('black', { vertexColors: true, color: '#ffffff' })]]) { const q = b.mesh(k, m, { cast: false, uv: false }); q.userData.far = false; group.add(q); if (k === 'l') var licht = m; } } yield;

  const [CX, CZ] = welt(0, 0), hx = welt(1, 0), dreh = Math.atan2(hx[1] - CZ, hx[0] - CX); let fahrt = null, mal = 0, el = null;
  const TEILE = [[2, .95], [139, .95], [262, 1]]; // Stufe am Anfang, Umdrehungen
  const zeig = (t) => { if (!el) { el = document.createElement('div'); el.style.cssText = 'position:fixed;left:50%;top:9%;transform:translateX(-50%);z-index:20;font:600 22px/1.2 system-ui,sans-serif;color:#f4ecdb;text-shadow:0 1px 6px #000a;letter-spacing:.02em;font-variant-numeric:tabular-nums;pointer-events:none'; document.body.append(el); } el.textContent = t; el.style.display = t ? 'block' : 'none'; };
  function kamera(cam) {
    const f = fahrt; if (!f) return; const [s0, um] = TEILE[f.i], t = Math.min(1, f.t / f.dauer), e = t, st = s0 + e * um * JE, w = st / JE * TAU, y = UNTEN + st / STUFEN * (GALERIE - UNTEN);
    const g = Math.floor(st / JE), lok = (st / JE - g) * HOCH; group.position.y = y - lok - .02; const r = 1.12, a = w + dreh, h = y + 1.62 + Math.sin(st * TAU / 2) * .018; cam.position.set(CX + Math.cos(a) * r, h, CZ + Math.sin(a) * r); const b = a + .92; cam.lookAt(CX + Math.cos(b) * .98, h - .2, CZ + Math.sin(b) * .98); // schräg auf die Stufen voraus
  }
  const fertig = () => { const f = fahrt; if (!f) return; fahrt = null; group.visible = false; zeig(''); ctx.cam.override(null); ctx.player.setVisible(true); ctx.player.unlock('turm'); oben(); };
  function oben() { const a = 0, [x, z] = welt(Math.cos(a) * 4.6, Math.sin(a) * 4.6); ctx.player.teleport(x, z, blick(1, 0), GALERIE + .02); ctx.audio?.play?.('bell', { pos: { x, y: 63, z }, vol: .12 }); if (mal === 1) ctx.ui.toast({ de: 'Türmerstube. Die ganze Altstadt liegt vor dir, die Elbe rechts dahinter. Runter geht es an der Tür in der Mitte.' }); ctx.bus.emit('schlosskirche:oben', { mal }); }
  return {
    group, get aktiv() { return !!fahrt; },
    hoch() { if (fahrt) return; mal++; const S = SPRUECHE[(mal - 1) % SPRUECHE.length]; ctx.player.lock('turm'); ctx.player.setVisible(false); fahrt = { i: 0, t: 0, dauer: 4.2, S, sagt: -1, schritt: 0 }; group.visible = true; ctx.cam.override(kamera); ctx.audio?.play?.('door', { vol: .5 }); },
    runter() { if (fahrt) return; const [x, z] = welt(Math.cos(TUERM) * 9.4, Math.sin(TUERM) * 9.4); const tun = () => { ctx.player.teleport(x, z, blick(Math.cos(TUERM), Math.sin(TUERM))); ctx.bus.emit('schlosskirche:unten', {}); }; const f = ctx.ui.fade?.(true, 350); if (f?.then) f.then(() => { tun(); ctx.ui.fade(false, 500); ctx.ui.subtitle?.('', { de: 'Knapp 300 Stufen später. Abwärts zählt keiner.' }, 3000); }); else tun(); },
    update(dt) {
      const f = fahrt; if (!f) return; if (ctx.paused) return; f.t += dt; const [s0, um] = TEILE[f.i], st = Math.min(STUFEN, Math.floor(s0 + Math.min(1, f.t / f.dauer) * um * JE)); zeig(`Stufe ${f.i === 2 && f.t > f.dauer * .97 ? STUFEN : st}`); const L = f.S[f.i], k = Math.min(L.length - 1, Math.floor(f.t / f.dauer * L.length)); if (f.sagt !== f.i * 10 + k) { f.sagt = f.i * 10 + k; ctx.ui.subtitle?.('', { de: L[k] }, f.dauer / L.length * 1000 - 100); }
      if (st !== f.schritt) { f.schritt = st; ctx.audio?.play?.('step', { vol: .35 }); } const i = ctx.input, ab = i?.pressed?.('jump') || i?.pressed?.('use') || i?.pressed?.('cancel') || i?.pressed?.('enter'); if (ab && f.i + f.t > .4) return fertig(); if (f.t >= f.dauer) { f.i++; f.t = 0; if (f.i >= TEILE.length) fertig(); }
    },
  };
}
