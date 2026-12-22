// Requisiten für „rasen": Großflächenmäher vom Bauhof, Maulwurf, Regner, Liegestuhl, Kanister, Bälle, Tore, Bande. Blickrichtung -z.
import * as THREE from 'three';
import { Bau, tafel, schrift } from './rasen-werkzeug.js';

const OR = '#e8771e', OD = '#b9530f', SW = '#1d1e20', GR = '#3b3f43', HE = '#c9ccd0', GE = '#f4c531';

/** Mäher: Frontmähwerk 3 m breit, Vorderräder groß, hinten gelenkt. -> { group, deck, lenk, raeder, hinten, blink, sitz } */
export function maeher() {
  const g = new THREE.Group(), b = new Bau();
  // Rahmen, Motorhaube hinten, Trittbrett, Kotflügel
  b.box(.62, .22, 2.2, GR, 0, .48, .15).box(1.12, .08, .95, SW, 0, .56, -.38, { r: .03 }).box(1.02, .55, .98, OR, 0, .86, .92, { r: .14 }).box(.86, .14, .7, OD, 0, 1.17, .95, { r: .06 }).box(.9, .34, .05, SW, 0, .82, 1.42, { r: .02 });
  for (let i = 0; i < 5; i++) b.box(.78, .025, .03, HE, 0, .71 + i * .058, 1.452, { r: 0 });
  for (const s of [-1, 1]) { b.box(.3, .07, .8, OR, s * .66, 1.0, -.32, { r: .03 }).box(.3, .3, .06, OR, s * .66, .88, -.71, { r: .03 }).box(.05, .26, .9, OD, s * .5, .82, -.3, { r: .02 }); b.box(.1, .14, .02, '#b51f1a', s * .42, 1.04, 1.44, { r: 0 }).box(.05, .3, .34, HE, s * .535, .84, .92, { r: .02 }); }
  // Sitz, Bügel, Auspuff, Lenksäule
  b.box(.52, .13, .5, SW, 0, .98, .12, { r: .05 }).box(.5, .52, .12, SW, 0, 1.27, .38, { r: .05, rx: .14 }).box(.07, .06, .34, SW, -.3, 1.17, .14, { r: .02 }).box(.07, .06, .34, SW, .3, 1.17, .14, { r: .02 });
  b.rohr([[-.46, .9, .5], [-.46, 2.1, .56], [-.36, 2.24, .57], [.36, 2.24, .57], [.46, 2.1, .56], [.46, .9, .5]], .032, SW, { seg: 40, spannung: .1 }); b.zyl(.045, .045, .6, HE, .36, 1.42, 1.2).zyl(.055, .055, .08, SW, .36, 1.74, 1.2);
  b.box(.14, .5, .16, GR, 0, .86, -.66, { rx: -.32, r: .03 }).box(.44, .22, .1, SW, 0, 1.12, -.7, { rx: -.5, r: .04 }).box(.3, .1, .02, '#7fd6a5', 0, 1.145, -.643, { rx: -.5, r: 0 });
  b.zyl(.05, .06, .05, SW, 0, 2.29, .57); // Sockel der Rundumleuchte
  // Hubarme
  for (const s of [-1, 1]) b.box(.09, .1, .9, GR, s * .34, .42, -1.02, { rx: .14, r: .02 });
  const k = b.mesh({ roughness: .5, metalness: .12 }); g.add(k);
  const schild = tafel(.52, .12, 260, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = '#1b4aa0'; x.fillRect(0, 0, w * .09, h); schrift(x, 'WB · MÄH 96', w * .55, h * .54, w * .84, h * .82); }); schild.position.set(0, .62, 1.455); g.add(schild);
  const seite = tafel(.62, .2, 220, (x, w, h) => { x.fillStyle = OR; x.fillRect(0, 0, w, h); schrift(x, 'BAUHOF WITTENBERG', w / 2, h * .36, w * .94, h * .42, '#fff'); schrift(x, 'Mähen und mähen lassen', w / 2, h * .74, w * .9, h * .26, '#fff3', undefined, 600); }); for (const s of [-1, 1]) { const m = s < 0 ? seite : new THREE.Mesh(seite.geometry, seite.material); m.position.set(s * .568, .86, .92); m.rotation.y = s * Math.PI / 2; m.position.x = s * .565; g.add(m); }
  // Mähwerk
  const D = new Bau(); D.box(1.36, .2, .92, OR, 0, .2, 0, { r: .08 }).box(1.0, .1, .7, OD, 0, .33, 0, { r: .05 });
  for (const s of [-1, 1]) { D.box(.98, .2, .86, OR, s * 1.0, .2, .1, { r: .08 }).box(.7, .1, .62, OD, s * 1.0, .33, .1, { r: .05 }).box(.06, .16, .86, GE, s * 1.47, .22, .1, { r: .02 }).zyl(.15, .15, .1, SW, s * .98, .43, .1).zyl(.1, .1, .1, SW, s * 1.36, .1, -.42, { rz: Math.PI / 2 }).box(.05, .2, .1, GR, s * 1.36, .22, -.4, { r: .01 }); D.box(.03, .24, .05, '#d0312a', s * 1.47, .42, -.28, { r: 0 }); }
  D.zyl(.18, .18, .12, SW, 0, .43, 0).box(2.96, .1, .04, SW, 0, .1, -.42, { r: 0 }).box(2.9, .1, .04, SW, 0, .1, .5, { r: 0 }); for (let i = -7; i <= 7; i++) D.box(.1, .012, .04, i % 2 ? GE : SW, i * .1, .275, -.462, { r: 0 });
  const deck = D.mesh({ roughness: .5, metalness: .1 }); deck.position.z = -1.5; g.add(deck);
  // Räder
  const rad = (r, w) => { const R = new Bau(); R.add(new THREE.TorusGeometry(r - w * .34, w * .42, 10, 26), SW, { ry: Math.PI / 2, sx: w / (w * .84) }).zyl(r - w * .5, r - w * .5, w * .7, SW, 0, 0, 0, { rz: Math.PI / 2, n: 24 }).zyl(r * .56, r * .56, w * .78, GE, 0, 0, 0, { rz: Math.PI / 2 }).zyl(r * .2, r * .2, w * .9, GR, 0, 0, 0, { rz: Math.PI / 2 }); for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; R.box(w * .8, .05, .05, SW, 0, Math.cos(a) * r * .97, Math.sin(a) * r * .97, { rx: a, r: 0 }); } return R.mesh({ roughness: .85 }); };
  const raeder = [], hinten = []; for (const s of [-1, 1]) { const v = rad(.43, .28); v.position.set(s * .66, .43, -.32); g.add(v); raeder.push([v, .43]); const h = new THREE.Group(), q = rad(.3, .2); h.position.set(s * .55, .3, .98); h.add(q); g.add(h); hinten.push(h); raeder.push([q, .3]); }
  const L = new Bau(); L.ring(.18, .022, SW, 0, 0, 0).box(.32, .03, .03, SW, 0, 0, 0).kugel(.04, SW, 0, 0, 0); const lenk = L.mesh(); lenk.position.set(0, 1.26, -.5); lenk.rotation.x = -1.0; g.add(lenk);
  const blink = new THREE.Mesh(new THREE.CylinderGeometry(.065, .075, .13, 14), new THREE.MeshStandardMaterial({ color: '#ff9b1a', emissive: '#ff8a00', emissiveIntensity: .4, roughness: .3 })); blink.position.set(0, 2.38, .57); g.add(blink);
  return { group: g, deck, lenk, raeder, hinten, blink, sitz: { y: 1.045, z: .1 } };
}

export function maulwurf() {
  const g = new THREE.Group(), e = new Bau(); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = Math.sqrt(i / 26) * .72, h = .34 * (1 - (r / .78) ** 2); e.kugel(.17 + (i * 37 % 10) * .008, i % 3 ? '#5b3f27' : '#6d4d31', Math.cos(a) * r, h * .7 - .04, Math.sin(a) * r, { n: 7, m: 5, sy: .75 }); } const huegel = e.mesh({ roughness: 1, flatShading: true });
  const b = new Bau(), F = '#2f2b30', N = '#e79a94'; b.kugel(.24, F, 0, .2, 0, { sy: 1.25 }).kugel(.2, F, 0, .5, -.02).kugel(.13, F, 0, .46, -.17, { sz: 1.2 }).kugel(.055, N, 0, .47, -.33).kugel(.15, '#4b434b', 0, .2, -.13, { sy: 1.3 });
  for (const s of [-1, 1]) { b.kugel(.034, '#fff', s * .075, .56, -.175).kugel(.02, '#111', s * .078, .56, -.205).kugel(.09, N, s * .24, .3, -.12, { sy: 1.1, sz: .5 }); for (let i = -1; i <= 1; i++) b.kugel(.02, '#f6d9d2', s * .24 + i * .045, .4, -.14, { sy: 2 }); b.box(.012, .012, .1, '#999', s * .1, .45, -.28, { ry: s * .9, r: 0 }); }
  b.add(new THREE.SphereGeometry(.215, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), GE, { y: .56 }).zyl(.27, .27, .025, GE, 0, .565, -.02).box(.05, .05, .36, '#e0ae18', 0, .765, 0, { r: .02 }); // Schutzhelm
  const tier = b.mesh({ roughness: .75 }); g.add(huegel, tier); return { group: g, huegel, tier };
}

export function regner() { const b = new Bau(); b.zyl(.1, .13, .1, '#22313a', 0, .05, 0).zyl(.05, .05, .5, '#8d979c', 0, .3, 0).zyl(.09, .07, .12, '#27506e', 0, .58, 0); for (const s of [-1, 1]) b.zyl(.028, .035, .26, '#8d979c', s * .1, .66, 0, { rz: -s * .95 }); return b.mesh({ metalness: .3, roughness: .45 }); }
export function kanister() { const b = new Bau(), R = '#c8241e'; b.box(.5, .56, .26, R, 0, .3, 0, { r: .05 }).box(.3, .05, .07, R, .02, .66, 0, { r: .02 }).box(.05, .1, .07, R, -.12, .62, 0, { r: .01 }).box(.05, .1, .07, R, .16, .62, 0, { r: .01 }).zyl(.05, .05, .12, SW, -.2, .62, 0, { rz: .5 }).box(.3, .05, .01, '#fff', 0, .3, -.135, { r: 0, rz: .8 }).box(.3, .05, .01, '#fff', 0, .3, -.135, { r: 0, rz: -.8 }).box(.3, .05, .01, '#fff', 0, .3, .135, { r: 0, rz: .8 }).box(.3, .05, .01, '#fff', 0, .3, .135, { r: 0, rz: -.8 }); return b.mesh({ roughness: .4 }); }

/** Bälle: klassisch gefleckt, dazu Farben, die man im hohen Gras gerade noch sieht */
export function baelle() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d'), t = [];
  for (const [a, d] of [['#fbfbf7', '#17181a'], ['#ffdf2e', '#14389c'], ['#ff7b2e', '#fff']]) { const k = document.createElement('canvas'); k.width = 128; k.height = 64; const y = k.getContext('2d'); y.fillStyle = a; y.fillRect(0, 0, 128, 64); y.fillStyle = d; for (const [u, v] of [[0, 0], [16, 22], [48, 22], [80, 22], [112, 22], [0, 42], [32, 42], [64, 42], [96, 42], [128, 42], [20, 64], [60, 64], [100, 64], [64, 0]]) { y.beginPath(); for (let i = 0; i < 5; i++) { const w = i * 1.2566; y.lineTo(u + Math.cos(w) * 8, v + Math.sin(w) * 6.5); } y.fill(); } const q = new THREE.CanvasTexture(k); q.colorSpace = THREE.SRGBColorSpace; t.push(q); }
  void x; const g = new THREE.SphereGeometry(.2, 20, 14), M = t.map((map) => new THREE.MeshStandardMaterial({ map, roughness: .45 })); return { mach: (i) => { const m = new THREE.Mesh(g, M[i % 3]); m.castShadow = true; return m; }, weg() { g.dispose(); M.forEach((m) => { m.map.dispose(); m.dispose(); }); } };
}

export function tor(w = 5, h = 2.05) {
  const g = new THREE.Group(), b = new Bau(), W = '#f4f4f0', t = 1.3; for (const s of [-1, 1]) b.zyl(.055, .055, h, W, s * w / 2, h / 2, 0).rohr([[s * w / 2, h, 0], [s * w / 2, h * .96, t * .35], [s * w / 2, .05, t]], .025, W); b.zyl(.055, .055, w + .11, W, 0, h, 0, { rz: Math.PI / 2 }).zyl(.025, .025, w, W, 0, .05, t, { rz: Math.PI / 2 }); g.add(b.mesh({ roughness: .4 }));
  const p = [], L = (a, c) => p.push(...a, ...c), n = Math.round(w / .18), q = [[h, 0], [h * .96, t * .35], [h * .5, t * .7], [.03, t]]; for (let i = 0; i <= n; i++) { const x = -w / 2 + i / n * w; for (let k = 0; k < 3; k++) L([x, q[k][0], q[k][1]], [x, q[k + 1][0], q[k + 1][1]]); } for (let i = 0; i <= 13; i++) { const u = i / 13 * 2.999, k = u | 0, f = u - k, y = q[k][0] + (q[k + 1][0] - q[k][0]) * f, z = q[k][1] + (q[k + 1][1] - q[k][1]) * f; L([-w / 2, y, z], [w / 2, y, z]); if (z > .05) for (const s of [-1, 1]) L([s * w / 2, y, 0], [s * w / 2, y, z]); }
  const net = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)), new THREE.LineBasicMaterial({ color: '#fff', transparent: true, opacity: .55 })); g.add(net); return g;
}

/** Liegestuhl mit gestreiftem Stoff, daneben Thermoskanne und Radio */
export function liege() {
  const b = new Bau(), H = '#b98a55'; for (const s of [-1, 1]) b.box(.05, .05, 1.75, H, s * .34, .42, .02, { rx: -.42, r: .01 }).box(.05, .05, 1.15, H, s * .3, .32, .1, { rx: .62, r: .01 }); b.box(.74, .05, .05, H, 0, .77, .8, { r: .01 }).box(.74, .05, .05, H, 0, .08, -.76, { r: .01 });
  for (let i = 0; i < 6; i++) b.box(.112, .015, 1.6, i % 2 ? '#f3ead6' : '#2f7d5b', -.28 + i * .112, .34 + 0, .02, { rx: -.42, r: 0 });
  b.zyl(.06, .06, .26, '#3a6ea5', .62, .13, -.1).zyl(.05, .06, .07, HE, .62, .29, -.1).box(.34, .22, .12, '#7a4a2a', -.66, .11, .1, { r: .03 }).zyl(.07, .07, .02, '#d9c79a', -.72, .12, .035, { rx: Math.PI / 2 }).zyl(.008, .008, .5, HE, -.52, .42, .12, { rz: -.4 }); return b.mesh({ roughness: .8 });
}
export function harke() { const b = new Bau(); b.zyl(.018, .018, 1.7, '#b98a55', 0, .2, 0).box(.6, .04, .04, '#b98a55', 0, -.65, 0, { r: .01 }); for (let i = 0; i < 10; i++) b.box(.015, .1, .015, '#b98a55', -.27 + i * .06, -.71, 0, { r: 0 }); return b.mesh(); }

/** Bandenwerbung (alles erfunden) */
export const BANDE = [['KÄTHES ECK', 'Bockwurst. Seit immer.', '#b5392b', '#fff6dc'], ['ABLASS 2.0', 'Sünden? 4,99 im Monat', '#111b3a', '#f4c531'], ['ELBE-WASSER', 'Jetzt neu: nass', '#1f6f8b', '#e8f6f4'], ['BAUHOF', 'Wir mähen, also sind wir', '#e8771e', '#fff'], ['MARTIN DER SCHWAN', 'nimmt auch Kleingeld', '#f3ead6', '#14110f'], ['95 FLIESEN', 'Türen auf Anfrage', '#0f2f2e', '#d9a441'], ['FAHRSCHULE GEMACH', 'Durchgefallen? Willkommen!', '#e9c22e', '#14110f'], ['DRUCKEREI KRÜGER', 'Eindruck seit 1508', '#f6f2e6', '#b5392b']];
export function bande(liste) { const h = 128, w = 768, c = document.createElement('canvas'); c.width = w; c.height = h * 8; const x = c.getContext('2d'); BANDE.forEach(([a, b, bg, fg], i) => { x.fillStyle = bg; x.fillRect(0, i * h, w, h); schrift(x, a, w / 2, i * h + h * .4, w * .92, h * .62, fg); schrift(x, b, w / 2, i * h + h * .82, w * .9, h * .24, fg, undefined, 600); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const L = 5.6, H = .93, p = [], u = [], n = [], ix = [], bau = new Bau();
  liste.forEach(({ x: X, y, z, rot }, i) => { const s = Math.sin(rot), k = Math.cos(rot), o = p.length / 3, v = 1 - (i % 8) / 8; for (const [a, b] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { p.push(X + a * L / 2 * k, y + .06 + b * H, z - a * L / 2 * s); n.push(s, 0, k); u.push(a * .5 + .5, v - (1 - b) / 8); } ix.push(o, o + 1, o + 2, o, o + 2, o + 3); bau.add(new THREE.BoxGeometry(L, H, .06), '#d8d8d2', { x: X - s * .036, y: y + .06 + H / 2, z: z - k * .036, ry: rot }); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); const G = new THREE.Group(), a = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, roughness: .55 })); a.receiveShadow = true; G.add(a, bau.mesh()); return G; }
