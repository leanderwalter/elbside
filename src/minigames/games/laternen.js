// Nachtwächter: 16 Gaslaternen der Altstadt anzünden, bevor es stockfinster ist.
// Idee: Rennen frisst die Flamme an der Stange, brennende Laternen geben sie zurück. Jede Laterne ist ein Ton der Spieluhr-Melodie, ausgeblasene fehlen hörbar.
// Entscheidung pro Sekunde: weiter rennen (Flamme!), Gas genau treffen, zurück zur flackernden Laterne, singen gehen oder den Lausbub jagen.
// Glühwürmchen (im Winter Funken) in den Gassen geben Flamme zurück: Wer ihrer Spur folgt, darf länger rennen. Kurz vor Schluss fegt die große Böe durch die ganze Stadt, nur windfeste Laternen bleiben sicher.
import * as THREE from 'three';
import { Funken, BILD } from '../lib/laternen-funken.js';
import { laterneGeo, lichtteppich, Leihlicht, Lichtstaffel, zuendstange, handlaterne, waechterKleid, kegel, broetchenkorb, feuerkorb, pantoffel, KOPF } from '../lib/laternen-kulisse.js';
import { edition } from '../../core/edition.js';
import { klaenge, ht, MELODIE, RUFE } from '../lib/laternen-klang.js';

const DAUER = 120, GRIFF = 3, WEITE_FEUER = 3.6, GEHEN = 5.2, RENNEN = 8.6, KETTE_T = 10, STURM_AB = 33, STURM_LOS = 22;
const GASSEN = ['Markt', 'Hinterm Rathaus', 'Jüdenstraße', 'Kirchplatz'];
// x, z, Gasse. Reihenfolge = Reihenfolge in der Melodie = guter Rundweg
const LAMPEN = [[34.6, 23, 0], [-14, 28.4, 0], [-57.5, 6, 0], [-57.6, -20, 0], [-50, -43, 1], [-8, -45.9, 1], [22.6, -51.6, 1], [28.2, -24, 1], [48.9, -8, 3], [60, -47, 3], [50, -69, 2], [84, -76.2, 2], [118, -80.2, 2], [127, -42, 2], [126, -4, 3], [92, 6.6, 3]];
// Wegenetz für Lausbub und Wind
const N = [[33.5, 5], [33, 22], [-8, 18], [-50, 12], [-50, -18], [-47, -46], [-8, -54], [20, -62], [24, -46], [29, -20], [49.6, 2.4], [49.6, -14], [48.2, -33], [57, -47], [75, -51], [77.5, -71], [60, 1.8], [84, 2.6], [105, 8], [121, 13], [124, -8], [124.5, -45], [122, -76], [46, -67.5], [60, -38], [82, -43.5]];
const KANTEN = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 0], [0, 10], [10, 11], [11, 12], [12, 13], [13, 14], [14, 15], [10, 16], [16, 17], [17, 18], [18, 19], [19, 20], [20, 21], [21, 22], [22, 15], [15, 23], [23, 7], [12, 24], [24, 25], [25, 21], [14, 25]];
const NACHBAR = N.map(() => []); for (const [a, b] of KANTEN) { NACHBAR[a].push(b); NACHBAR[b].push(a); }
const BOEEN = [{ wo: 'auf dem Markt', w: [5, 4, 3, 2, 1, 0] }, { wo: 'hinterm Rathaus', w: [4, 5, 6, 7, 8, 9] }, { wo: 'in der Jüdenstraße', w: [7, 23, 15, 22, 21] }, { wo: 'auf dem Kirchplatz', w: [19, 18, 17, 16, 10, 11, 12, 13] }, { wo: 'an der Kirche', w: [22, 21, 20, 19, 18, 17] }];
/** Weg der großen Böe: einmal an allen Laternen vorbei */
const ORKAN = [6, 5, 4, 3, 2, 1, 0, 9, 8, 7, 23, 15, 22, 21, 20, 19, 18, 17, 16, 10, 11, 12, 13];
const VERSTECKE = [[-56, -34], [8, -46.6], [54.5, -22], [68, -33.5], [104, -1], [125.5, -26], [98, -58], [-34, 27], [72, 5], [66, -62]];
const ECKEN = [{ x: 24, z: 13, wo: 'am Markt' }, { x: 107, z: -75, wo: 'in der Jüdenstraße' }, { x: -42, z: -38, wo: 'am Rathaus' }], ECK_T = [24, 55, 85];
const SPRUCH = {
  baecker: ['Psst! Die sind … für die Tauben.', 'Schwarzbäcker? Ich? Das ist Mehl!', 'Ich gehe nur mit dem Brot Gassi.', 'Der Teig kann auch nicht schlafen.'],
  paar: ['Wir … zählen Pflastersteine.', 'Licht aus! Also … an. Ach, egal.', 'Meine Mutter weiß davon nichts!', 'Wir üben nur für die Hochzeit.'],
  bub: ['Ist ja gut, ich geh ins Bett!', 'Ich wollte nur Geburtstag spielen!', 'Das war der Wind! Ehrlich!', 'Nicht der Mama sagen!'],
  hihi: ['Hihi!', 'Pffft!', 'Fang mich doch!', 'Puste ist gratis!'],
  gut: ['Schön gesungen! Gute Nacht!', 'Bravo! Jetzt aber leiser.', 'Endlich mal wer mit Stimme!'],
  schlecht: ['RUHE DA UNTEN!', 'Das war kein Lied, das war ein Unfall!', 'Ich hab um sechs Schicht!'],
  strom: ['Die ist elektrisch. Und der Strom ist aus.', 'Kein Gas, nur Kabel. Weiter.', 'Den Schalter dafür haben die Stadtwerke.'],
  allein: ['Flamme aus. Laufen darfst du trotzdem.', 'Ohne Feuer hast du nur noch einen Stock.'],
};
const pick = (l) => l[Math.random() * l.length | 0], klemm = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, wrap = (a) => a - Math.PI * 2 * Math.round(a / Math.PI / 2), hyp = Math.hypot, zu = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const naechster = (x, z) => { let b = 0, m = 1e9; N.forEach((n, i) => { const d = hyp(n[0] - x, n[1] - z); if (d < m) { m = d; b = i; } }); return b; };
/** kürzester Weg im Netz; meide = Punkt, um den ein Bogen gemacht wird */
function weg(von, nach, meide) { const d = N.map(() => 1e9), vor = N.map(() => -1), zuTun = new Set([von]); d[von] = 0; while (zuTun.size) { let u = -1; for (const k of zuTun) if (u < 0 || d[k] < d[u]) u = k; zuTun.delete(u); if (u === nach) break; for (const k of NACHBAR[u]) { let c = hyp(N[u][0] - N[k][0], N[u][1] - N[k][1]); if (meide) { const q = hyp(N[k][0] - meide.x, N[k][1] - meide.z); if (q < 26) c += (26 - q) * 8; } if (d[u] + c < d[k]) { d[k] = d[u] + c; vor[k] = u; zuTun.add(k); } } } const r = []; for (let k = nach; k >= 0; k = vor[k]) r.push({ x: N[k][0], z: N[k][1] }); return r.reverse(); }

/** für Prüfungen */
export const NETZ = { n: N, weg };

const CSS = `<style>
.lw{font-family:var(--font,system-ui,sans-serif);color:#ffeccb;text-shadow:0 1px 3px #000b}
.lw .fl{position:absolute;left:50%;bottom:34px;transform:translateX(-50%);display:flex;align-items:center;gap:12px;padding:8px 18px 8px 12px;background:#120e0ac0;border:1px solid #c39a4566;border-radius:999px}
.lw .fl i{width:30px;height:38px;display:block;position:relative}.lw .fl i:before,.lw .fl i:after{content:'';position:absolute;left:50%;bottom:2px;border-radius:50% 50% 50% 50%/64% 64% 36% 36%;transform:translateX(-50%) scale(var(--g,1));transform-origin:50% 100%}
.lw .fl i:before{width:24px;height:34px;background:radial-gradient(circle at 50% 75%,#ffe9a6 0 18%,#ffae3b 45%,#e4531c 85%);box-shadow:0 0 calc(22px*var(--g,1)) #ff9a3c}.lw .fl i:after{width:10px;height:15px;background:#fff6d8}
.lw .fl b{display:block;width:230px;height:12px;border-radius:8px;background:#0008;overflow:hidden;box-shadow:inset 0 0 0 1px #ffffff22}.lw .fl b u{display:block;height:100%;width:100%;transform-origin:0 50%;background:linear-gradient(90deg,#e4531c,#ffb23e 55%,#ffe9a6)}
.lw .fl s{text-decoration:none;font-size:13px;font-weight:600;min-width:58px;text-align:center}.lw .fl.aus{border-color:#7fa6c9;color:#b9d6ee}.lw .fl.warn{animation:lwz .28s infinite}
@keyframes lwz{50%{margin-left:3px;border-color:#ff6a3c}}
.lw .hi{position:absolute;left:50%;bottom:100px;transform:translateX(-50%);font-size:17px;font-weight:600;padding:7px 15px;border-radius:10px;background:#120e0ab8;white-space:nowrap;transition:opacity .15s}
.lw .hi kbd{font:700 14px/1 inherit;background:#ffeccb;color:#2b1d0e;border-radius:6px;padding:4px 8px;margin:0 3px;text-shadow:none;display:inline-block}
.lw .ke{position:absolute;left:calc(50% + 272px);bottom:32px;transform:translateX(-50%);text-align:center;opacity:0;transition:opacity .25s}@media (max-width:1150px){.lw .ke{left:50%;bottom:148px}}.lw .ke b{font-size:30px;font-weight:800;color:#ffd27a;display:inline-block}.lw .ke span{font-size:13px;display:block;letter-spacing:.06em}.lw .ke u{display:block;height:4px;width:130px;margin:5px auto 0;background:#ffd27a;border-radius:3px;transform-origin:50%}
.lw canvas{position:absolute;right:20px;bottom:22px;width:264px;height:170px;border-radius:12px;box-shadow:0 4px 18px #000a,0 0 0 2px #7a5a2c,0 0 0 5px #2b1d0e}
.lw .ri{position:absolute;left:0;top:0;width:76px;height:76px;margin:-38px;border-radius:50%;opacity:0;--p:0;background:conic-gradient(#ffcf6b calc(var(--p)*1turn),#0009 0);-webkit-mask:radial-gradient(circle,#0000 25px,#000 26px 37px,#0000 38px);mask:radial-gradient(circle,#0000 25px,#000 26px 37px,#0000 38px)}
.lw .rg{position:absolute;left:0;top:0;width:76px;height:76px;margin:-38px;opacity:0}.lw .rg svg{width:100%;height:100%;overflow:visible}
.lw .po{position:absolute;left:0;top:0;font-weight:800;font-size:24px;white-space:nowrap;pointer-events:none}
.lw .bl{position:absolute;left:0;top:0;pointer-events:none}.lw .bl p{margin:0;transform:translate(-50%,-100%);background:#fff7e6;color:#2b1d0e;text-shadow:none;font-weight:600;font-size:15px;line-height:1.25;padding:8px 13px;border-radius:14px;max-width:230px;width:max-content;box-shadow:0 3px 12px #0007;animation:lwb .18s ease-out}.lw .bl p:after{content:'';position:absolute;left:50%;bottom:-7px;margin-left:-7px;border:7px solid #0000;border-top-color:#fff7e6;border-bottom:0}
@keyframes lwb{from{transform:translate(-50%,-80%) scale(.7)}}
.lw .so{position:absolute;left:50%;bottom:120px;width:min(760px,92vw);height:104px;margin-left:calc(min(760px,92vw)/-2);background:linear-gradient(90deg,#120e0a00,#120e0ae0 12%,#120e0ae0 88%,#120e0a00);opacity:0;transition:opacity .2s;overflow:hidden}
.lw .so em{position:absolute;left:22%;top:50%;width:62px;height:62px;margin:-31px;border-radius:50%;border:4px solid #ffcf6b;box-shadow:0 0 18px #ff9a3c99,inset 0 0 14px #ff9a3c66}.lw .so em.ja{background:#ffcf6b88}.lw .so em.ne{border-color:#ff5a4a}
.lw .so p{position:absolute;top:50%;left:0;margin:-24px 0 0 -24px;width:48px;height:48px;border-radius:50%;background:#c39a45;color:#21160a;text-shadow:none;font-weight:800;font-size:16px;display:grid;place-items:center;box-shadow:0 0 0 3px #21160a,0 0 0 5px #ffcf6b}.lw .so p.ok{background:#fff3c4;box-shadow:0 0 22px #ffcf6b}.lw .so p.nö{background:#6b3b36;color:#e9b3a9}
.lw .so h4{position:absolute;right:26px;top:8px;margin:0;font-size:13px;font-weight:600;opacity:.8}
.em-finger .lw canvas{right:auto;bottom:auto;left:14px;top:12px;width:176px;height:113px}.em-finger .lw .fl{bottom:14px;left:46%;padding:5px 12px 5px 8px;gap:8px}.em-finger .lw .fl b{width:130px}.em-finger .lw .hi{bottom:66px;left:46%;font-size:14px;padding:6px 11px}.em-finger .lw .ke{left:250px;top:60px;bottom:auto}.em-finger .lw .so{bottom:auto;top:128px;height:92px}@media (orientation:portrait){.em-finger .els-karte{visibility:hidden}.em-finger .lw canvas{top:12px;width:132px;height:85px}.em-finger .lw .so{top:150px}.em-finger .lw .ke{top:76px}}
</style>`;

export default {
  id: 'laternen', cat: 'stadt', name: { de: 'Der Nachtwächter' },
  get desc() { return { de: edition.winter ? 'Stromausfall in der Altstadt. Der Weihnachtsschmuck hängt am Notstrom, man hat Prioritäten. Den Rest zündest du an: sechzehn Gaslaternen, eine Flamme am Stock und ein Lausbub mit sehr guter Lunge.' : 'Stromausfall in der Altstadt. Nur die alten Gaslaternen gehen noch, und nur, wenn du sie anzündest. Sechzehn Laternen, eine Flamme am Stock und ein Lausbub mit sehr guter Lunge.' }; },
  get how() { return [{ keys: 'WASD + Maus', de: 'Laufen und umsehen' }, { keys: 'Shift', de: `Rennen. Der Fahrtwind frisst deine Flamme, ${edition.winter ? 'Funken' : 'Glühwürmchen'} füttern sie` }, { keys: 'F / Leertaste', de: 'An der Laterne halten, im goldenen Bereich loslassen. Eine ganze Gasse ist windfest' }, { keys: 'Leertaste', de: 'An Glockenecken im Takt die Stunde singen: Singen schützt vor Wind' }, { keys: 'Lichtkegel', de: 'Bäcker, Liebespaare und den Lausbub anleuchten' }]; },
  place: { x: 31, z: 9, heading: Math.PI / 2 }, radius: 3, hour: 21.15, weather: 'clear', countdown: true,
  score: { unit: { de: 'Punkte' }, better: 'high', medals: [2400, 10000, 13500] },

  async load(g) {
    const { ctx } = g, w = g.world; klaenge(ctx); await w.loadAround(30, -25, 260);
    const wi = edition.winter, s = g.s = { winter: wi, phase: 'spiel', flamme: 1, kette: 0, ketteT: 0, takt: 0, schritt: 0, punkte: 0, sauber: 0, sang: 0, ertappt: 0, erwischt: 0, zeit: 0, pops: [], blasen: [], stufe: 0, halt: 0, halteLampe: null, stumm: 0, broetchen: 0, boe: null, boeT: 17, eck: null, eckI: 0, sing: null, hinweisT: 0, tuck: 0, tipp: {} };
    // --- Laternen ---
    s.lampen = LAMPEN.map(([x, z, gasse], i) => { const c = w.collideCircle(x, z, .45, w.height(x, z) + .1); x = c.x; z = c.z; return { i, x, z, y: w.height(x, z), gasse, an: false, hell: 0, sturm: false, flacker: 0, echt: 0, je: false, puls: 0 }; });
    s.gassen = GASSEN.map((name, i) => ({ name, i, fertig: false, l: s.lampen.filter((l) => l.gasse === i) }));
    const { gestell, glas } = laterneGeo(), M = new THREE.Matrix4(), n = s.lampen.length; s.mats = [new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: .45 }), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .55, side: THREE.DoubleSide, depthWrite: false })];
    const eisen = new THREE.InstancedMesh(gestell, s.mats[0], n); s.glas = new THREE.InstancedMesh(glas, s.mats[1], n); eisen.castShadow = true; s.lampen.forEach((l, i) => { M.makeRotationY(i * 1.3).setPosition(l.x, l.y, l.z); eisen.setMatrixAt(i, M); s.glas.setMatrixAt(i, M); s.glas.setColorAt(i, new THREE.Color('#31424c')); }); eisen.computeBoundingSphere(); s.glas.computeBoundingSphere(); s.glas.renderOrder = 5; g.add(eisen); g.add(s.glas);
    s.teppich = lichtteppich(w, s.lampen); g.add(s.teppich.mesh); { // echte Lichter: die der Straßenlaternen und Scheinwerfer ausleihen (die sind ja gerade ohne Strom), eigene nur, wenn es keine gibt
      const da = ctx.furniture?.licht?.echt ?? [], auto = ctx.vehicles?.spot; s.leih = []; const leihe = (l, o) => { const q = new Leihlicht(l, o); s.leih.push(q); return q; }, punkt = (o) => { const l = new THREE.PointLight(o.farbe, 0, o.distance, o.decay); g.add(l); return l; }, NAH = { farbe: '#ffab5c', distance: 9, decay: 1.8 }, LAT = { farbe: '#ffa552', distance: 19, decay: 1.7 }, KEG = { farbe: '#ffc37a', distance: 24, decay: 1.35, angle: .52, penumbra: .85 };
      s.nah = da[0] ? leihe(da[0], NAH) : punkt(NAH); s.licht = new Lichtstaffel(da.length > 1 ? da.slice(1).map((l) => leihe(l, LAT)) : ctx.quality ? [punkt(LAT), punkt(LAT)] : [], { kraft: 34 });
      if (auto?.isSpotLight) s.spot = leihe(auto, KEG); else { s.spot = new THREE.SpotLight(KEG.farbe, 0, KEG.distance, KEG.angle, KEG.penumbra, KEG.decay); g.add(s.spot, s.spot.target); } }
    s.f = new Funken(900); g.add(s.f.object3d); s.f2 = new Funken(160, 30); s.f2.mat.depthTest = false; g.add(s.f2.object3d);
    for (const l of s.lampen) { l.schein = s.f.dauer({ x: l.x, y: l.y + KOPF, z: l.z, s: 5, a: 0, c: '#ff9a45' }); l.kern = s.f.dauer({ x: l.x, y: l.y + KOPF - .02, z: l.z, s: .5, a: 0, c: '#fff0c0', bild: BILD.glut }); l.punkt = s.f2.dauer({ x: l.x, y: l.y + 4.9, z: l.z, s: .5, a: 0, add: .4, c: '#9cc8e8', bild: BILD.tropfen }); l.motte = Math.random() * 9; }
    // --- Glühwürmchen: eine lockere Spur durch jede Gasse ---
    s.glueh = []; for (const [a, b] of KANTEN) { const A = N[a], B = N[b], L = hyp(B[0] - A[0], B[1] - A[1]), n = Math.max(1, Math.round(L / 11)); for (let i = 0; i < n; i++) { const t = (i + .5) / n, q = Math.sin(i * 2.1 + a) * .9, X = A[0] + (B[0] - A[0]) * t - (B[1] - A[1]) / L * q, Z = A[1] + (B[1] - A[1]) * t + (B[0] - A[0]) / L * q, c = w.collideCircle(X, Z, .5, w.height(X, Z) + .1); if (hyp(c.x - X, c.z - Z) > 2.5) continue; const y = w.height(c.x, c.z) + 1.15; s.glueh.push({ x: c.x, z: c.z, y, weg: 0, ph: Math.random() * 9, hof: s.f.dauer({ x: c.x, y, z: c.z, s: 1.1, a: 0, c: wi ? '#ffb347' : '#b6ff4a' }), kern: s.f.dauer({ x: c.x, y, z: c.z, s: wi ? .3 : .2, a: 0, c: wi ? '#ffe9b0' : '#f2ffc0', bild: wi ? BILD.stern : BILD.glut }) }); } }
    // --- Kleine Bäume direkt an einer Laterne räumen (sonst steht die Kamera im Laub), am Ende kommen sie zurück ---
    s.gruen = []; const veg = ctx.vegetation; if (veg?.each && veg.clear) try { const l = new Map(); for (const q of s.lampen) veg.each(q.x, q.z, 7, (i) => { const b = veg.info(i); if (b.h < 9) l.set(i, b); }); for (const b of l.values()) s.gruen.push(veg.clear(b.x, b.z, .3)); } catch (e) { console.warn('[laternen] Bäume', e); }
    // --- Feuerkorb am Start ---
    const fx = 36.2, fz = 8.6, fc = w.collideCircle(fx, fz, .6, w.height(fx, fz) + .1); s.korb = { x: fc.x, z: fc.z, y: w.height(fc.x, fc.z) }; const fk = feuerkorb(); fk.position.set(s.korb.x, s.korb.y, s.korb.z); g.add(fk); s.korb.schein = s.f.dauer({ x: s.korb.x, y: s.korb.y + 1, z: s.korb.z, s: 4.5, a: .4, c: '#ff8a38' });
    // --- Nachtwächter ---
    const p = s.p = { fig: g.person({ seed: 1517, outfit: 'bauer', color: '#4a4f5e', height: 1.82, beard: 'voll', hat: { k: 'hut', c: '#33271f' }, items: [{ k: 'umhang', c: '#27324f', h: .3 }] }), x: this.place.x, z: this.place.z, y: 0, h: Math.atan2(-(s.lampen[0].x - this.place.x), -(s.lampen[0].z - this.place.z)), vx: 0, vz: 0, v: 0, schwung: 0 }; p.o = p.fig.object3d;
    s.stange = zuendstange(); s.hand = handlaterne(); p.fig.hold?.(s.stange, 'right'); if (!s.stange.parent) { s.stange.position.set(.34, .95, -.12); s.stange.rotation.x = -.12; p.o.add(s.stange); s.frei = true; } p.fig.hold?.(s.hand, 'left'); if (!s.hand.parent) { s.hand.position.set(-.36, 1.02, -.24); p.o.add(s.hand); s.handFrei = true; }
    const kleid = waechterKleid(); s.umhang = kleid.userData.umhang; s.hut = kleid.userData.hut; if (!p.fig.hands) { p.o.add(kleid); s.hut.position.y = 1.76; p.o.add(s.hut); } // echte Figuren bringen Hut und Umhang selbst mit
    s.docht = s.f.dauer({ s: .34, a: 1, c: '#ffd27a', bild: BILD.glut }); s.dochtS = s.f.dauer({ s: 1.6, a: .5, c: '#ff8a30' }); s.handS = s.f.dauer({ s: 1.1, a: .35, c: '#ffb45e' });
    s.kegel = kegel(); g.add(s.kegel);
    // --- Lausbub, Bäcker, Liebespaar ---
    const bub = s.bub = { fig: g.person({ seed: 77, outfit: 'kind', height: 1.25, hat: 'cap' }), an: false, t: 21, zustand: 'weg', x: 0, z: 0, h: 0, weg: [], ziel: null, puste: 0 }; bub.fig.object3d.visible = false;
    const wer = (o) => { const f = g.person(o); f.object3d.visible = false; return f; };
    s.heim = [{ art: 'baecker', figs: [wer({ seed: 31, outfit: 'koch', height: 1.72 })], t: 9, an: false }, { art: 'paar', figs: [wer({ seed: 5, outfit: 'student', height: 1.8 }), wer({ seed: 6, outfit: 'alltag', female: true, height: 1.66, color: '#a8344a' })], t: 26, an: false }];
    const korb = broetchenkorb(); s.heim[0].figs[0].hold?.(korb, 'right'); if (!korb.parent) { korb.position.set(0, 1, -.36); s.heim[0].figs[0].object3d.add(korb); }
    s.latsche = pantoffel(); s.latsche.visible = false; g.add(s.latsche);
    // --- Bild am Schirm ---
    const d = s.d = g.html(CSS + `<div class="lw"><div class="ke"><span></span><b></b><u></u></div><div class="hi"></div><div class="fl"><i></i><b><u></u></b><s></s></div><canvas width="528" height="340"></canvas><div class="ri"></div><div class="rg"><svg viewBox="0 0 76 76"><circle cx="38" cy="38" r="31.5" fill="none" stroke="#fff3c4" stroke-width="13" stroke-dasharray="${(2 * Math.PI * 31.5 * .27).toFixed(1)} 999" transform="rotate(${(.6 * 360 - 90).toFixed(1)} 38 38)" opacity=".85"/></svg></div><div class="so"><h4></h4><em></em></div></div>`), q = (k) => d.querySelector('.lw ' + k); s.ui = { wurzel: d.querySelector('.lw'), ke: q('.ke'), hi: q('.hi'), fl: q('.fl'), cv: q('canvas'), ri: q('.ri'), rg: q('.rg'), so: q('.so'), ziel: q('.so em') }; s.ui.keT = s.ui.ke.querySelector('span'); s.ui.keB = s.ui.ke.querySelector('b'); s.ui.keU = s.ui.ke.querySelector('u'); s.ui.flU = s.ui.fl.querySelector('u'); s.ui.flS = s.ui.fl.querySelector('s'); s.ui.flI = s.ui.fl.querySelector('i'); s.ui.x = s.ui.cv.getContext('2d'); this.karteGrund(s);
    // --- Stromausfall: elektrische Laternen und Fensterlicht der Stadt bleiben aus, solange das Spiel läuft ---
    try { s.wahr = ctx.landmarks?.night?.value != null ? ctx.landmarks.night : null; s.moebel = (await import('../../world/furniture-kit.js')).U; } catch { /* ohne Möbel */ } try { s.haus = (await import('../../world/buildings-shader.js')).U; } catch { /* ohne Häuser */ } const li = ctx.furniture?.licht; if (li?.frame) { const alt = li.frame; li.frame = (a, b, c, d) => alt.call(li, a, b, c, d, 0); s.stromAn = () => { delete li.frame; }; }
    // Kirche und Rathaus hängen am selben Netz: ihr Flutlicht kommt erst mit den Laternen zurück
    const LM = ctx.landmarks, himmel = Object.create(ctx.sky, { night: { get: () => (ctx.sky.night ?? 0) * s.strom } }), trueb = Object.create(ctx, { sky: { value: himmel } }), um = new Map(); s.strom = .05; s.verdunkle = () => { for (const e of LM?.list ?? []) { const q = e.result; if (e.built && q?.update && !um.has(q) && hyp(e.x - 34, e.z + 25) < 420) { const f = q.update; um.set(q, f); q.update = (dt, c, d) => f.call(q, dt, trueb, d); } } }; s.verdunkle(); s.hellMachen = () => { for (const [q, f] of um) if (q.update) q.update = f; };
    // --- Umgebung ruhig stellen ---
    ctx.player.setVisible?.(false); s.dichte = ctx.peds?.faktor ?? ctx.peds?.density; ctx.peds?.setDensity?.(0); ctx.audio.music?.('aus'); /* die Laternen selbst sind die Musik */ s.wind = g.loop('wind', { vol: .12 }); if (!wi) g.loop('crickets', { vol: .14 });
    g.listen(ctx.canvas, 'mousedown', () => { if (g.running && !ctx.input.locked) ctx.input.lock(); });
    s.cam = { yaw: p.h, pitch: .2, d: 6, mausT: 9, pos: new THREE.Vector3(), blick: new THREE.Vector3(), fov: 62, neu: true }; this.setze(g, 0); g.camera((c, dt) => this.kamera(g, c, dt)); this.anzeigen(g, .016); this.licht(g, .016);
  },

  start(g) { const { s } = g; g.hud('laternen', { de: 'Laternen' }, '0/16'); g.score(0); g.timer(DAUER, () => this.finale(g, false)); s.los = true; this.blase(g, s.p.o, 'Sechzehn Laternen. Ein Stock. Na dann.', 2.6); this.zielTakt(g, 9); g.sound('gaszuendung', { vol: .6 }); },

  update(g, dt) {
    const { s } = g; for (let r = Math.min(dt, .25); r > 1e-5; r -= 1 / 45) this.takt(g, Math.min(r, 1 / 45)); this.anzeigen(g, dt); this.licht(g, dt);
    if ((s.himmel = (s.himmel ?? 0) - dt) <= 0) { s.himmel = .25; s.verdunkle?.(); const k = klemm(s.zeit / DAUER); g.ctx.sky.setHour(21.15 + 1.6 * Math.pow(k, .8)); }
  },

  takt(g, dt) {
    const { s } = g, inp = g.input; s.zeit += dt; const tun = inp.down('use') || inp.down('jump') || inp.down('fire'), druck = (inp.pressed('use') || inp.pressed('jump') || inp.pressed('fire')) && !s.tat; s.tat = tun;
    if (s.phase === 'finale') return this.finaleTakt(g, dt);
    this.laufen(g, dt, tun); if (s.sing) this.singen(g, dt, druck); else this.zuenden(g, dt, tun, druck); if (s.phase === 'finale') return;
    this.lampenTakt(g, dt); this.boeTakt(g, dt); this.bubTakt(g, dt); this.heimTakt(g, dt); this.eckTakt(g, dt); this.gluehTakt(g, dt); this.zielTakt(g, dt); this.spieluhr(g, dt);
    if (s.kette && !s.sing && (s.ketteT -= dt) <= 0) { s.kette = 0; }
    if (s.broetchen > 0) s.broetchen -= dt;
  },

  // --- Laufen ---
  laufen(g, dt, tun) {
    const { s } = g, p = s.p, inp = g.input, c = s.cam, w = g.world; s.stumm = Math.max(0, s.stumm - dt);
    let x = inp.axis('x'), y = inp.axis('y'), l = hyp(x, y); if (l > 1) { x /= l; y /= l; l = 1; } if (s.sing || s.stumm > 0) x = y = l = 0;
    const renn = inp.down('sprint') && l > .3 && !s.halteLampe, soll = l * (s.halteLampe ? 1.4 : renn ? RENNEN : GEHEN) * (s.broetchen > 0 ? 1.1 : 1), sx = Math.sin(c.yaw), cx = Math.cos(c.yaw), wx = (x * cx - y * sx), wz = (-x * sx - y * cx), k = 1 - Math.exp(-(l > .05 ? 9 : 13) * dt);
    p.vx += ((l > .05 ? wx / l * soll : 0) - p.vx) * k; p.vz += ((l > .05 ? wz / l * soll : 0) - p.vz) * k; p.x += p.vx * dt; p.z += p.vz * dt; p.renn = renn;
    for (const q of [...s.lampen, s.korb]) { const dx = p.x - q.x, dz = p.z - q.z, d = hyp(dx, dz), r = q === s.korb ? .78 : .5; if (d < r && d > .001) { p.x = q.x + dx / d * r; p.z = q.z + dz / d * r; } }
    const q = w.collideCircle(p.x, p.z, .34, p.y); if (q.hit) { const n = p.vx * q.nx + p.vz * q.nz; if (n < 0) { p.vx -= n * q.nx; p.vz -= n * q.nz; } p.x = q.x; p.z = q.z; }
    p.x = klemm(p.x, -118, 168); p.z = klemm(p.z, -120, 74); p.y = zu(p.y, w.ground(p.x, p.z, p.y + .1).y, 18, dt); p.v = hyp(p.vx, p.vz);
    const zielH = s.sing ? p.h : s.halteLampe ? Math.atan2(-(s.halteLampe.x - p.x), -(s.halteLampe.z - p.z)) : p.v > .5 ? Math.atan2(-p.vx, -p.vz) : c.mausT < .4 ? c.yaw : p.h, dh = wrap(zielH - p.h); p.h = wrap(p.h + dh * (1 - Math.exp(-12 * dt))); p.neig = zu(p.neig ?? 0, klemm(dh * 2, -.25, .25) * Math.min(1, p.v / 5), 8, dt);
    this.setze(g, dt);
    // Flamme: Fahrtwind frisst, Gehen und Laternen geben zurück
    const warm = this.feuerNah(s, p.x, p.z), vor = s.flamme; if (warm) s.flamme = Math.min(1, s.flamme + dt * (s.flamme <= 0 ? 1 : .42)); else if (s.flamme > 0) s.flamme = klemm(s.flamme + (renn && s.broetchen <= 0 ? -.108 : l > .1 ? .03 : .05) * dt, 0, 1);
    if (vor > 0 && s.flamme <= 0) { g.sound('auspusten', { vol: .8 }); this.blase(g, p.o, pick(SPRUCH.allein), 2.4); this.rauch(s, this.spitze(s), 8); s.flamme = 0; s.leer = 0; }
    if (vor <= 0 && s.flamme > 0) { g.sound('gaszuendung', { vol: .7 }); this.pop(g, p.x, p.y + 2.7, p.z, 'Feuer!', '#ffb23e'); }
    if (p.v > 1.2) { p.schritt = (p.schritt ?? 0) + p.v * dt; if (p.schritt > (renn ? 2.1 : 1.35)) { p.schritt = 0; g.sound('step', { vol: renn ? .4 : .22, rate: .9 + Math.random() * .2, pos: p.o.position }); if (renn) s.f.schwall(2, { x: p.x, y: p.y + .08, z: p.z, s: .3, s1: .7, a: .14, add: 0, c: '#8b8272', bild: BILD.rauch, t: .5 }, .5, .3); } }
    c.mausT += dt;
  },
  setze(g, dt) { const { s } = g, p = s.p; if (!dt) p.y = g.world.ground(p.x, p.z, 1e9).y > g.world.height(p.x, p.z) + 2 ? g.world.height(p.x, p.z) : g.world.ground(p.x, p.z).y; p.o.position.set(p.x, p.y, p.z); p.o.rotation.set(0, p.h, 0); p.o.rotation.z = p.neig ?? 0; g.ctx.player.pos.set(p.x, p.y, p.z); g.ctx.player.heading = p.h; },
  feuerNah(s, x, z) { if (hyp(x - s.korb.x, z - s.korb.z) < WEITE_FEUER) return s.korb; for (const l of s.lampen) if (l.an && hyp(x - l.x, z - l.z) < WEITE_FEUER) return l; return null; },
  spitze(s) { return s.stange.userData.spitze.getWorldPosition(s.v ??= new THREE.Vector3()); },

  // --- Anzünden: Gas auf (halten), im goldenen Bereich loslassen ---
  zuenden(g, dt, tun, druck) {
    const { s } = g, p = s.p; let l = null, m = GRIFF; for (const q of s.lampen) { const d = hyp(q.x - p.x, q.z - p.z); if (d < m && (!q.an || q.flacker > 0)) { m = d; l = q; } } s.nahLampe = l;
    if (s.halteLampe) { const h = s.halteLampe;
      if (hyp(h.x - p.x, h.z - p.z) > GRIFF + .8 || s.stumm > 0) return this.gasZu(s);
      if (h.an) { if (h.flacker <= 0) return this.gasZu(s); if (!tun) return this.gasZu(s); s.halt += dt / .4; if (s.halt >= 1) { h.flacker = 0; h.sturm = true; this.gasZu(s); this.punkte(g, 50, h, 'Gerettet!', true); g.sound('laternenton', { ton: ht(MELODIE[h.i] + 12), vol: .8 }); } return; }
      if (s.flamme <= 0) return this.gasZu(s);
      if (tun) { s.halt += dt / .92; if (Math.random() < dt * 20) s.f.neu({ x: h.x, y: h.y + KOPF + .3, z: h.z, vx: (Math.random() - .5) * .3, vy: .5, s: .3, s1: .7, a: .12 + s.halt * .1, add: .3, c: '#9fd0c8', bild: BILD.rauch, t: .7 }); if (s.halt >= 1.08) { const r = h; this.gasZu(s); this.brenne(g, r, 'wumms'); } return; }
      const v = s.halt; this.gasZu(s); if (v < .3) { this.pop(g, h.x, h.y + 4.3, h.z, 'Gas halten!', '#9cc8e8'); g.sound('auspusten', { vol: .25 }); } else this.brenne(g, h, v >= .6 && v <= .87 ? 'perfekt' : v < .6 ? 'frueh' : 'spaet'); return; }
    if (!l) { if (druck && s.hinweisT <= 0) { s.hinweisT = 1.2; g.sound('whoosh', { vol: .2 }); if (g.ctx.furniture?.lamps?.(p.x, p.z, 2.8).length) { s.hinweisT = 2.4; g.sound('wood', { vol: .5 }); this.blase(g, p.o, pick(SPRUCH.strom), 2.2); } } s.hinweisT -= dt; return; }
    if (druck) { if (!l.an && s.flamme <= 0) { g.sound('fail', { vol: .25 }); this.blase(g, p.o, 'Ohne Feuer kein Licht.', 1.4); return; } s.halteLampe = l; s.halt = 0; s.gas?.stop?.(); s.gas = l.an ? null : g.sound('gaszischen', { vol: .8, loop: true }); p.fig.play?.('point', { once: false }); s.pose = 'point'; s.zurueck = 0; this.stangeFrei(g, true); }
  },
  /** beim Zünden zielt die Stange von der Hand zur Flamme, sonst hängt sie an der Hand */
  stangeFrei(g, frei) { const { s } = g, st = s.stange; if (frei) { s.griff ??= { o: st.parent, p: st.position.clone(), q: st.quaternion.clone() }; g.root.attach(st); s.stFrei = true; } else if (s.stFrei) { s.griff.o.add(st); st.position.copy(s.griff.p); st.quaternion.copy(s.griff.q); s.stFrei = false; } },
  gasZu(s) { s.zurueck = .34; s.halteLampe = null; s.halt = 0; s.gas?.stop?.(); s.gas = null; s.pose = null; },
  brenne(g, l, wie) {
    const { s } = g, neu = !l.je; l.an = true; l.je = true; l.flacker = 0; l.puls = 1; l.sturm = wie === 'perfekt'; const pf = wie === 'perfekt'; s.flamme = Math.min(1, s.flamme + (pf ? .5 : .22));
    this.kette(s); const basis = neu ? 100 : 50; this.punkte(g, basis + (pf ? 50 : 0), l, pf ? 'Perfekt!' : wie === 'wumms' ? 'WUMMS!' : wie === 'frueh' ? 'Etwas zaghaft' : 'Etwas üppig'); if (pf) s.sauber++;
    g.sound('gaszuendung', { vol: wie === 'wumms' ? 1 : .8, wucht: wie === 'wumms' ? 1.7 : 1 }); g.sound('laternenton', { ton: ht(MELODIE[l.i]), vol: 1 }); if (pf) g.sound('laternenton', { ton: ht(MELODIE[l.i] + 12), vol: .7 });
    s.f.schwall(pf ? 26 : 14, { x: l.x, y: l.y + KOPF, z: l.z, s: .13, a: 1, c: ['#ffd27a', '#ff9a3c', '#fff3c4'], bild: BILD.funke, g: 2.4, k: 1.2, t: .9 }, pf ? 2.6 : 1.7, 2.2); s.f.neu({ x: l.x, y: l.y + KOPF, z: l.z, s: .6, s1: 7, a: .55, c: '#ffb45e', bild: BILD.ring, t: .5 }); s.f.neu({ x: l.x, y: l.y + KOPF, z: l.z, s: 7, s1: 3, a: .8, c: '#ffb45e', t: .45 });
    if (wie === 'wumms') { g.ctx.cam.shake?.(.5); s.wackel = .5; s.stumm = .75; this.rauch(s, { x: l.x, y: l.y + KOPF, z: l.z }, 16); this.blase(g, s.p.o, pick(['Augenbrauen? Wachsen nach.', 'Hust. Leuchtet doch.', 'Das war Absicht.']), 1.8); } else s.wackel = pf ? .12 : .05;
    const an = s.lampen.filter((q) => q.an).length, ga = s.gassen[l.gasse]; g.hud('laternen', { de: 'Laternen' }, `${an}/16`);
    const fehlt = ga.l.filter((q) => !q.an).length; if (fehlt === 1 && !ga.fertig) this.meld(g, `${ga.name}: noch eine, dann ist sie windfest.`, '#ffe9a6');
    if (!ga.fertig && !fehlt) { ga.fertig = true; for (const q of ga.l) { q.puls = 1.4; q.flacker = 0; q.sicher = true; } const v = Math.round(250 * this.mal(s) / 10) * 10; g.score(v); s.punkte += v; s.bannerT = 1.7; g.sound('laternenakkord', { ton: [1, .749, .841, .667][ga.i], vol: .8 }); g.ctx.ui.banner({ de: ga.name }, { de: 'leuchtet komplett. Hier bläst keiner mehr was aus. +' + v }, { ms: 1500 }); }
    if (an === 16) this.finale(g, true);
  },
  kette(s) { s.kette++; s.ketteT = KETTE_T; s.ketteJ = 1; },
  mal(s) { return Math.min(3, 1 + Math.max(0, s.kette - 1) * .4); },
  punkte(g, n, o, text, ohneMal, dy) { const { s } = g, v = Math.round(n * (ohneMal ? 1 : this.mal(s)) / 10) * 10; g.score(v); s.punkte += v; this.pop(g, o.x, (o.y ?? s.p.y) + (dy ?? (o.i != null ? 4.4 : o.figur ? .9 : 2.5)), o.z, `${text ? text + ' ' : ''}+${v}`, '#ffd27a', n >= 200 ? 30 : 23); return v; },
  rauch(s, q, n) { s.f.schwall(n, { x: q.x, y: q.y, z: q.z, s: .35, s1: 1.1, a: .3, add: 0, c: '#8d95a0', bild: BILD.rauch, t: 1.5, k: 1.2 }, .5, 1.1); },

  lampenTakt(g, dt) {
    const { s } = g; for (const l of s.lampen) { l.puls = Math.max(0, l.puls - dt * 1.6); const fl = l.an && l.flacker > 0; l.hell = zu(l.hell, l.an ? fl ? .18 + .5 * Math.abs(Math.sin(s.zeit * 21 + l.i) * Math.sin(s.zeit * 7.3)) : 1 : 0, l.an ? 7 : 12, dt);
      if (fl) { l.flacker -= dt; if (l.flacker <= 0) this.aus(g, l); } }
  },
  aus(g, l) { const { s } = g; s.nAus = (s.nAus ?? 0) + 1; l.an = false; l.flacker = 0; l.sturm = false; if (s.halteLampe === l) this.gasZu(s); g.sound('auspusten', { vol: .9, pos: { x: l.x, y: l.y + KOPF, z: l.z } }); this.rauch(s, { x: l.x, y: l.y + KOPF, z: l.z }, 10); this.pop(g, l.x, l.y + 4.4, l.z, 'Aus!', '#8fb6d6'); s.gassen[l.gasse].aus = true; g.hud('laternen', { de: 'Laternen' }, `${s.lampen.filter((q) => q.an).length}/16`); },

  // --- Glühwürmchen: ein Happen Licht im Vorbeirennen ---
  gluehTakt(g, dt) {
    const { s } = g, p = s.p, z = s.zeit, nacht = .3 + .7 * klemm(z / 45); s.gluehK = Math.max(0, (s.gluehK ?? 0) - dt); if (!s.gluehK) s.gluehF = 0;
    for (const q of s.glueh) { if (q.weg > 0) { q.weg -= dt; q.hof.a = q.kern.a = 0; continue; } const d = hyp(q.x - p.x, q.z - p.z), a = (.62 + .38 * Math.sin(z * 2.3 + q.ph)) * nacht * klemm((75 - d) / 25), zug = klemm((3.2 - d) / 2) * .5; q.hof.x = q.kern.x = q.x + Math.sin(z * .9 + q.ph) * .3 + (p.x - q.x) * zug; q.hof.z = q.kern.z = q.z + Math.cos(z * .7 + q.ph * 2) * .3 + (p.z - q.z) * zug; q.hof.y = q.kern.y = q.y + Math.sin(z * 1.4 + q.ph) * .22; q.hof.a = a * .38; q.kern.a = Math.min(1, a * 1.3);
      if (d < 1.7 && !s.sing) { q.weg = 24; q.hof.a = q.kern.a = 0; s.gluehN = (s.gluehN ?? 0) + 1; s.gluehF++; s.gluehK = 3.2; if (s.flamme > 0) s.flamme = Math.min(1, s.flamme + .075); if (s.kette) s.ketteT = Math.min(KETTE_T, s.ketteT + 1.2); g.score(10); s.punkte += 10; g.sound('laternenton', { ton: ht([0, 2, 4, 7, 9][(s.gluehF - 1) % 5] + 12 * Math.min(1, Math.floor((s.gluehF - 1) / 5))), vol: .45 }); s.f.schwall(7, { x: q.hof.x, y: q.hof.y, z: q.hof.z, vx: p.vx * .6, vz: p.vz * .6, s: .09, a: 1, c: s.winter ? ['#ffb347', '#ffe9b0'] : ['#d8ff6a', '#f2ffc0'], bild: BILD.funke, k: 1.5, t: .7 }, 1.2, 1.4);
        if (!s.tipp.glueh) { s.tipp.glueh = 1; this.meld(g, s.winter ? 'Funken aus dem Feuerkorb! Sie füttern deine Flamme.' : 'Glühwürmchen! Sie füttern deine Flamme.', s.winter ? '#ffdf9a' : '#d8ff9a'); } if (s.gluehN % 12 === 0) { s.flamme = 1; this.punkte(g, 100, p, s.winter ? 'Zwölf Funken gesammelt!' : 'Zwölf Glühwürmchen gesammelt!', true); g.sound('success', { vol: .5 }); } } }
  },
  /** Marke an der nächsten sinnvollen Laterne: erst retten, dann Feuer holen, dann zünden. Angefangene Gassen gehen vor */
  zielTakt(g, dt) {
    const { s } = g, p = s.p; if ((s.zielT = (s.zielT ?? 0) - dt) > 0) return; s.zielT = .3; const d = (q) => hyp(q.x - p.x, q.z - p.z); let z = null, art = '';
    const fl = s.lampen.filter((l) => l.an && l.flacker > 0 && d(l) < 4 + l.flacker * 7).sort((a, b) => d(a) - d(b))[0];
    if (fl && s.flamme > 0) { z = fl; art = 'rett'; } else if (s.flamme <= 0) { z = [s.korb, ...s.lampen.filter((l) => l.an)].sort((a, b) => d(a) - d(b))[0]; art = 'feuer'; }
    else { const w = (l) => d(l) - (s.gassen[l.gasse].l.some((q) => q.an) ? 14 : 0) - (l === s.ziel ? 6 : 0); z = s.lampen.filter((l) => !l.an).sort((a, b) => w(a) - w(b))[0]; art = 'zuend'; }
    s.ziel = z; if (s.sing || z && d(z) < 4.2) z = null; const k = z ? art + (z.i ?? 'k') : ''; if (k === s.zielK) return; s.zielK = k;
    g.marker('ziel', z ? { x: z.x, y: z.y + (art === 'feuer' && z === s.korb ? 2.2 : 5.1), z: z.z, label: { de: { rett: 'Flackert!', feuer: 'Feuer holen', zuend: 'Gaslaterne' }[art] }, color: { rett: '#e4531c', feuer: '#e08a1e', zuend: '#3f7fa8' }[art], icon: 'sonne' } : null);
  },

  // --- Spieluhr: jede brennende Laterne ist ein Ton ---
  spieluhr(g, dt) { const { s } = g, rest = DAUER - s.zeit; if ((s.takt -= dt) > 0) return; s.takt += rest < 12 ? .22 : rest < 30 ? .27 : .32; const l = s.lampen[s.schritt = (s.schritt + 1) % 16]; if (s.sing) return; if (l.an) { l.puls = Math.max(l.puls, .45); g.sound('laternenton', { ton: ht(MELODIE[l.i]) / 2, vol: l.flacker > 0 ? .12 : .32 }); } if (rest < 12 && s.schritt % 4 === 0) g.sound('laternenton', { ton: .25, vol: .6 }); },

  // --- Wind ---
  boeTakt(g, dt) {
    const { s } = g; if (!s.boe) { const rest = DAUER - s.zeit;
      if (!s.orkan && rest < STURM_AB) { s.orkan = 1; s.boeT = 99; s.bannerT = 2.3; g.ctx.ui.banner({ de: 'Die große Böe kommt!' }, { de: 'Ganze Gassen, perfekte Laternen und Gesang halten sie aus.' }, { ms: 2300 }); g.sound('thunder', { vol: .6 }); g.sound('wind', { vol: .6 }); }
      if (s.orkan === 1 && rest < STURM_LOS) { s.orkan = 2; const w = Math.random() < .5 ? ORKAN : [...ORKAN].reverse(); s.boe = { wo: '', w, v: 64, gross: 1, warn: .5, k: 0, x: N[w[0]][0], z: N[w[0]][1], an: new Set() }; this.meld(g, 'Die große Böe! Rette, was flackert!', '#a9d3ee'); s.boeTon = g.sound('wind', { vol: 1, pos: { x: s.boe.x, y: s.p.y + 3, z: s.boe.z }, loop: true }); return; }
      if (s.orkan || (s.boeT -= dt) > 0) return; const l = BOEEN.map((b, i) => ({ b, i, n: s.lampen.filter((q) => q.an && !q.sicher && b.w.some((k) => hyp(N[k][0] - q.x, N[k][1] - q.z) < 14)).length + Math.random() * 1.4 - (i === s.letzte ? 3 : 0) })).sort((a, b) => b.n - a.n)[0]; s.letzte = l.i; const w = Math.random() < .5 ? l.b.w : [...l.b.w].reverse(); s.boe = { wo: l.b.wo, w, warn: 2.4, k: 0, x: N[w[0]][0], z: N[w[0]][1], an: new Set() }; this.meld(g, `Böe ${l.b.wo}!`, '#a9d3ee'); s.boeTon = g.sound('wind', { vol: .7, pos: { x: s.boe.x, y: s.p.y + 3, z: s.boe.z }, loop: true }); return; }
    const b = s.boe, n = N[b.w[b.k + 1]]; const y = g.world.height(b.x, b.z);
    if (b.warn > 0) { b.warn -= dt; if (Math.random() < dt * 14) s.f.neu({ x: b.x + (Math.random() - .5) * 6, y: y + .3, z: b.z + (Math.random() - .5) * 6, vy: 1, s: .16, a: .8, add: 0, c: pick(['#a86a2c', '#8c7a35']), bild: BILD.blatt, wirbel: 2.5, dreh: 5, t: 1.4 }); return; }
    if (!n) { s.boe = null; s.boeTon?.stop?.(); s.boeT = Math.max(7.5, 14 - s.zeit * .055) + Math.random() * 3; return; }
    const dx = n[0] - b.x, dz = n[1] - b.z, d = hyp(dx, dz), v = b.v ?? 11.5, st = Math.min(d, v * dt); b.dx = dx / (d || 1); b.dz = dz / (d || 1); b.x += b.dx * st; b.z += b.dz * st; if (d - st < .05) b.k++; s.boeTon?.setPos?.({ x: b.x, y: y + 2, z: b.z });
    for (let i = 0; i < (b.gross ? 7 : 3); i++) if (Math.random() < dt * 34) { const q = (Math.random() - .5) * 9, r = Math.random(); s.f.neu({ x: b.x - b.dz * q, y: y + .3 + Math.random() * 4.2, z: b.z + b.dx * q, vx: b.dx * (10 + r * 4), vz: b.dz * (10 + r * 4), vy: (Math.random() - .4) * 1.6, wirbel: 2, s: r < .5 ? .22 : .5, a: r < .5 ? .85 : .16, add: r < .5 ? 0 : .5, c: r < .5 ? pick(s.winter ? ['#ffffff', '#e3edf5', '#cfdde8'] : ['#a86a2c', '#8c7a35', '#6d5a2a']) : '#cfe2f0', bild: r < .5 ? s.winter ? BILD.funke : BILD.blatt : BILD.rauch, dreh: 9, t: 1 }); }
    for (const l of s.lampen) if (l.an && !b.an.has(l) && hyp(l.x - b.x, l.z - b.z) < 10.5) { b.an.add(l); if (l.sicher || s.schutz > 0 && l.schutz) { this.pop(g, l.x, l.y + 4.4, l.z, 'Hält!', '#ffe9a6', 18); continue; } if (l.sturm) { l.sturm = false; this.pop(g, l.x, l.y + 4.4, l.z, 'Hält stand!', '#ffe9a6', 18); l.puls = .8; } else { l.flacker = b.gross ? 6 : 7; g.sound('laternenton', { ton: ht(MELODIE[l.i] - 12), vol: .4, pos: { x: l.x, y: l.y + 3, z: l.z } }); } }
    const p = s.p; if (!b.ich && hyp(p.x - b.x, p.z - b.z) < 5) { b.ich = true; g.sound('whoosh', { vol: .7 }); s.wackel = .2; if (s.flamme > 0 && !this.feuerNah(s, p.x, p.z)) { s.flamme = Math.max(.001, s.flamme - .35); this.pop(g, p.x, p.y + 2.6, p.z, 'Huiii!', '#a9d3ee'); } }
  },
  meld(g, text, c) { const { s } = g; s.meldung = { text, c, t: 2.6 }; },

  // --- Figur einen Weg entlang ---
  geh(g, o, v, dt) {
    const z = o.weg[0]; if (!z) { o.v = 0; return true; } const dx = z.x - o.x, dz = z.z - o.z, d = hyp(dx, dz); if (d < .5) { o.weg.shift(); return !o.weg.length; }
    o.x += dx / d * Math.min(d, v * dt); o.z += dz / d * Math.min(d, v * dt); const c = g.world.collideCircle(o.x, o.z, .25, o.y ?? g.world.height(o.x, o.z)); o.x = c.x; o.z = c.z; o.h = wrap((o.h ?? 0) + wrap(Math.atan2(-dx, -dz) - (o.h ?? 0)) * (1 - Math.exp(-10 * dt))); o.v = v; o.klemm = c.hit ? (o.klemm ?? 0) + dt : 0; if (o.klemm > 1.2) { o.klemm = 0; o.x = z.x; o.z = z.z; } return false;
  },
  stelle(g, o) { const f = o.fig.object3d; o.y = g.world.height(o.x, o.z); f.position.set(o.x, o.y, o.z); f.rotation.y = o.h; },
  gesehen(g, x, z, y, weit, winkel) { const { s } = g, p = s.p, dx = x - p.x, dz = z - p.z, d = hyp(dx, dz); if (d > weit) return false; if (d > 1.2 && Math.abs(wrap(Math.atan2(-dx, -dz) - p.h)) > winkel) return false; if (d < 1.5) return true; const o = s.r1 ??= new THREE.Vector3(), r = s.r2 ??= new THREE.Vector3(); o.set(p.x, p.y + 1.4, p.z); r.set(dx, y + 1.1 - o.y, dz).normalize(); const t = g.world.raycast(o, r, d); return !t || t.dist > d - .7; },

  // --- Lausbub ---
  bubTakt(g, dt) {
    const { s } = g, b = s.bub, p = s.p, f = b.fig, d = hyp(b.x - p.x, b.z - p.z); b.t -= dt;
    if (b.zustand === 'weg') { if (b.t > 0) return; const ziel = this.bubZiel(s); if (!ziel) { b.t = 2; return; } const ab = N.map((n, i) => ({ i, d: hyp(n[0] - p.x, n[1] - p.z), e: hyp(n[0] - ziel.x, n[1] - ziel.z) })).filter((e) => e.d > 32).sort((x, y) => x.e - y.e); const n = ab[Math.min(ab.length - 1, 1 + (Math.random() * 3 | 0))]?.i ?? 0; b.x = N[n][0]; b.z = N[n][1]; b.zustand = 'geht'; b.ziel = ziel; b.weg = [...weg(n, naechster(ziel.x, ziel.z)), this.davor(ziel)]; f.object3d.visible = true; this.stelle(g, b); g.sound('kichern', { vol: .8, pos: f.object3d.position }); if (!s.tipp.bub) { s.tipp.bub = 1; this.meld(g, 'Der Lausbub ist wach. Anleuchten und fangen!', '#ffb0a0'); } }
    if (b.zustand === 'geht') { if (!b.ziel.an || b.ziel.sicher) { b.ziel = this.bubZiel(s); if (!b.ziel) { b.zustand = 'flieht'; b.t = 1; } else b.weg = [...weg(naechster(b.x, b.z), naechster(b.ziel.x, b.ziel.z)), this.davor(b.ziel)]; } if (b.ziel && this.geh(g, b, 4.7, dt)) { b.zustand = 'pustet'; b.puste = 0; f.play?.('point'); b.v = 0; this.meld(g, `Der Lausbub pustet: ${GASSEN[b.ziel.gasse]}!`, '#ffb0a0'); g.sound('kichern', { vol: .7 }); } }
    if (b.zustand === 'pustet') { const l = b.ziel; b.h = Math.atan2(-(l.x - b.x), -(l.z - b.z)); b.v = 0; if (!l.an || l.sicher) { b.zustand = 'geht'; } else { b.puste += dt / (l.sturm || s.schutz > 0 && l.schutz ? 5.5 : 2.9); if (Math.random() < dt * 9) s.f.neu({ x: b.x, y: b.y + 1.25, z: b.z, vx: (l.x - b.x) * 1.4, vz: (l.z - b.z) * 1.4, vy: 2.9, s: .2, s1: .6, a: .35, add: 0, c: '#dfe9f0', bild: BILD.rauch, t: .7 }); l.flacker = Math.max(l.flacker, .5); if (Math.random() < dt * 1.6) g.sound('auspusten', { vol: .4, pos: f.object3d.position }); if (b.puste >= 1) { this.aus(g, l); this.blase(g, f.object3d, pick(SPRUCH.hihi), 1.4, 1.6); g.sound('kichern', { vol: .9, pos: f.object3d.position }); f.play?.('cheer', { once: true }); b.zustand = 'geht'; b.ziel = l; } } }
    if (b.zustand !== 'erwischt' && b.zustand !== 'flieht' && (d < 5 || this.gesehen(g, b.x, b.z, b.y, 11, .5))) { b.zustand = 'flieht'; b.t = 7; b.weg = []; this.blase(g, f.object3d, 'Uiuiui!', 1, 1.6); g.sound('squeak', { vol: .5, pos: f.object3d.position }); if (b.ziel?.flacker > 0 && b.ziel.flacker < 1) b.ziel.flacker = 0; }
    if (b.zustand === 'flieht') {
      if (!b.weg.length) { const n = naechster(b.x, b.z); let best = n, m = -1e9; for (const k of [n, ...NACHBAR[n]]) { const q = hyp(N[k][0] - p.x, N[k][1] - p.z) - hyp(N[k][0] - b.x, N[k][1] - b.z) * .35 + Math.random() * 4 + (NACHBAR[k].length > 2 ? 3 : 0); if (k !== b.letzter && q > m) { m = q; best = k; } } b.letzter = n; b.weg = [{ x: N[best][0], z: N[best][1] }]; }
      this.geh(g, b, 6.5, dt); if (Math.random() < dt * 6) s.f.schwall(1, { x: b.x, y: b.y + .1, z: b.z, s: .3, s1: .7, a: .2, add: 0, c: '#8b8272', bild: BILD.rauch, t: .5 }, .4, .3);
      if (d < 1.75) { b.zustand = 'erwischt'; b.t = 2.3; b.v = 0; b.marke = false; g.marker('bub', null); this.kette(s); s.erwischt++; this.punkte(g, 200, { x: b.x, y: b.y, z: b.z, figur: 1 }, 'Erwischt!'); this.blase(g, f.object3d, pick(SPRUCH.bub), 2.3, 1.6); f.play?.('wave', { once: true }); g.sound('success', { vol: .6 }); s.wackel = .2; s.f.schwall(18, { x: b.x, y: b.y + 1.2, z: b.z, s: .22, a: 1, c: ['#ffd27a', '#ff8f6b'], bild: BILD.stern, g: 4, t: .9, dreh: 5 }, 2.4, 3); s.flamme = Math.min(1, s.flamme + .3); }
      else if (b.t <= 0 && d > 14) { b.zustand = 'geht'; b.ziel = this.bubZiel(s); if (!b.ziel) { b.zustand = 'flieht'; b.t = 3; } else b.weg = [...weg(naechster(b.x, b.z), naechster(b.ziel.x, b.ziel.z), p), this.davor(b.ziel)]; } }
    if (b.zustand === 'erwischt') { b.v = 0; b.h = Math.atan2(-(p.x - b.x), -(p.z - b.z)); if (b.t <= 0) { b.zustand = 'weg'; b.t = 17; f.object3d.visible = false; s.f.schwall(14, { x: b.x, y: b.y + .7, z: b.z, s: .5, s1: 1.1, a: .4, add: 0, c: '#c9d3dc', bild: BILD.rauch, t: .8 }, 1.2, .8); g.sound('pop', { vol: .5 }); return; } }
    this.stelle(g, b); f.setSpeed?.(b.v ?? 0); f.update?.(dt);
    const zeig = b.zustand === 'pustet' || b.zustand === 'flieht' && d < 30 || b.zustand === 'geht' && d < 22; if (zeig !== !!b.marke) { b.marke = zeig; g.marker('bub', zeig ? { object3d: f.object3d, dy: 2, label: { de: 'Lausbub' }, color: '#d4502f', icon: 'person' } : null); }
  },
  bubZiel(s) { const l = s.lampen.filter((q) => q.an && !q.sicher && hyp(q.x - s.p.x, q.z - s.p.z) > 17); return l.length ? l.sort((a, b) => (hyp(a.x - s.bub.x, a.z - s.bub.z) + (a.sturm ? 30 : 0)) - (hyp(b.x - s.bub.x, b.z - s.bub.z) + (b.sturm ? 30 : 0)))[Math.min(l.length - 1, Math.random() * 3 | 0)] : null; },
  davor(l) { const n = N[naechster(l.x, l.z)], dx = n[0] - l.x, dz = n[1] - l.z, d = hyp(dx, dz) || 1; return { x: l.x + dx / d * 1.3, z: l.z + dz / d * 1.3 }; },

  // --- Heimliche: Bäcker und Liebespaar ---
  heimTakt(g, dt) {
    const { s } = g, p = s.p;
    for (const h of s.heim) { h.t -= dt;
      if (!h.an) { if (h.t > 0) continue; const o = VERSTECKE.filter(([x, z]) => { const d = hyp(x - p.x, z - p.z); return d > 20 && d < 95 && !s.lampen.some((l) => l.an && hyp(l.x - x, l.z - z) < 13) && !s.heim.some((q) => q.an && hyp(q.x - x, q.z - z) < 12); }); if (!o.length) { h.t = 3; continue; } const q = o.map((e) => ({ e, d: hyp(e[0] - p.x, e[1] - p.z) + Math.random() * 40 })).sort((a, b) => a.d - b.d)[0].e, c = g.world.collideCircle(q[0], q[1], .6, g.world.height(q[0], q[1])); Object.assign(h, { an: true, x: c.x, z: c.z, x0: c.x, z0: c.z, y: g.world.height(c.x, c.z), t: 26, licht: 0, ertappt: 0, sag: 0, h: Math.random() * 6 }); for (const f of h.figs) f.object3d.visible = true; if (h.art === 'baecker') h.figs[0].setSpeed?.(0); else { h.figs[0].play?.('lean'); h.figs[1].play?.('idle'); } }
      if (h.ertappt > 0) { h.ertappt -= dt; if (h.ertappt <= 0) { h.an = false; h.t = 14; for (const f of h.figs) f.object3d.visible = false; s.f.schwall(12, { x: h.x, y: h.y + .8, z: h.z, s: .5, s1: 1, a: .35, add: 0, c: '#c9d3dc', bild: BILD.rauch, t: .7 }, 1.2, .7); continue; } }
      else if (h.t <= 0) { h.an = false; h.t = 6; for (const f of h.figs) f.object3d.visible = false; continue; }
      if (h.art === 'baecker') { const f = h.figs[0]; if (h.ertappt <= 0) { const a = s.zeit * .45, zx = h.x0 + Math.sin(a) * 2.4, zz = h.z0 + Math.sin(a) * .8, dx = zx - h.x, dz = zz - h.z, v = hyp(dx, dz) / Math.max(dt, .001); const c = g.world.collideCircle(zx, zz, .3, h.y); if (v > .05) h.h = Math.atan2(-dx, -dz); h.x = c.x; h.z = c.z; f.setSpeed?.(Math.min(1.4, v)); } f.object3d.position.set(h.x, h.y, h.z); f.object3d.rotation.y = h.ertappt > 0 ? Math.atan2(-(p.x - h.x), -(p.z - h.z)) : h.h; f.update?.(dt); }
      else h.figs.forEach((f, i) => { const q = i ? 1 : -1; f.object3d.position.set(h.x + Math.cos(h.h) * .28 * q, h.y, h.z - Math.sin(h.h) * .28 * q); f.object3d.rotation.y = h.ertappt > 0 ? Math.atan2(-(p.x - h.x), -(p.z - h.z)) : h.h + (i ? Math.PI / 2 : -Math.PI / 2); f.update?.(dt); });
      if (h.ertappt <= 0) { if ((h.sag -= dt) <= 0) { h.sag = h.art === 'paar' ? .9 : 1.5; s.f.neu({ x: h.x + (Math.random() - .5) * .4, y: h.y + 2, z: h.z, vy: .5, s: .34, a: .85, add: .35, c: h.art === 'paar' ? '#ff6f8a' : '#e9c58c', bild: h.art === 'paar' ? BILD.herz : BILD.kruemel, wirbel: .3, t: 1.7 }); }
        h.licht = this.gesehen(g, h.x, h.z, h.y, 9, .48) ? h.licht + dt : 0; if (h.licht > .22) this.ertappt(g, h); } }
  },
  ertappt(g, h) {
    const { s } = g; h.ertappt = 2.8; s.ertappt++; this.kette(s); this.blase(g, h.figs[0].object3d, pick(SPRUCH[h.art]), 2.7); for (const f of h.figs) f.play?.(h.art === 'paar' ? 'wave' : 'cheer', { once: true }); g.sound('zap', { vol: .15 }); g.sound('laugh', { vol: .4, pos: h.figs[0].object3d.position });
    this.punkte(g, 150, { x: h.x, y: h.y, z: h.z, figur: 1 }, 'Ertappt!'); s.f.schwall(14, { x: h.x, y: h.y + 1.7, z: h.z, s: .26, a: 1, c: h.art === 'paar' ? ['#ff6f8a', '#ffc2cf'] : ['#e9c58c', '#ffd27a'], bild: h.art === 'paar' ? BILD.herz : BILD.stern, g: 2, t: 1.1, dreh: 2 }, 2, 2.6);
    if (h.art === 'baecker') { s.broetchen = 8; s.flamme = Math.min(1, s.flamme + .4); g.sound('bite', { vol: .6 }); this.meld(g, 'Bestechungsbrötchen! 8 Sekunden rennen ohne Flammenverlust.', '#ffe0a8'); }
    else { const l = s.lampen.filter((q) => !q.an).sort((a, b) => hyp(a.x - h.x, a.z - h.z) - hyp(b.x - h.x, b.z - h.z))[0]; if (l && s.lampen.filter((q) => q.an).length < 15) { const v = s.flamme; this.brenne(g, l, 'frueh'); s.flamme = v; this.meld(g, 'Schweigegeld: Das Paar zündet dir eine Laterne an.', '#ffc2cf'); } }
  },

  // --- Die Stunde singen ---
  eckTakt(g, dt) {
    const { s } = g, p = s.p; if (s.schutz > 0) s.schutz -= dt;
    if (!s.eck && s.eckI < 3 && s.zeit > ECK_T[s.eckI]) { const e = ECKEN[s.eckI]; const c = g.world.collideCircle(e.x, e.z, .8, g.world.height(e.x, e.z)); s.eck = { ...e, x: c.x, z: c.z, y: g.world.height(c.x, c.z), ruf: RUFE[s.eckI], t: 26, i: s.eckI }; s.eckI++; for (let i = 0; i < 3; i++) setTimeout(() => g.running && g.sound('churchbell', { vol: .7, pos: { x: 62, y: 40, z: -15 } }), i * 900); this.meld(g, `${s.eck.ruf.titel}! Sing die Stunde ${e.wo}.`, '#ffe9a6'); g.marker('ecke', { x: c.x, y: s.eck.y + 3, z: c.z, label: { de: 'Stunde singen' }, color: '#ffd27a', icon: '🔔' }); }
    const e = s.eck; if (!e) return; if (s.sing) return; e.t -= dt; if (Math.random() < dt * 7) { const a = Math.random() * 6.28; s.f.neu({ x: e.x + Math.cos(a) * 1.5, y: e.y + .1, z: e.z + Math.sin(a) * 1.5, vy: 1.1, s: .3, a: .8, c: '#ffd27a', bild: BILD.note, wirbel: .4, t: 1.5 }); }
    if (e.t <= 0 || DAUER - s.zeit < 9) { const still = e.t > 0; s.eck = null; g.marker('ecke', null); if (!still) this.meld(g, 'Stunde verpasst. Merkt hoffentlich keiner.', '#a9b8c4'); return; }
    if (hyp(p.x - e.x, p.z - e.z) < 2 && !s.halteLampe) this.singStart(g);
  },
  singStart(g) {
    const { s } = g, e = s.eck, r = e.ruf, sg = s.sing = { t: -1.25, noten: r.text.map(([text, v, h, b, d]) => ({ text, v, f: 196 * ht(h), t: b * r.schlag, d: d * r.schlag * .92, an: 0, el: null })), schlag: r.schlag, treffer: 0, i: 0, zug: 0 }; g.marker('ecke', null); sg.ende = sg.noten.at(-1).t + sg.noten.at(-1).d + .25; s.p.vx = s.p.vz = 0;
    s.ui.so.querySelectorAll('p').forEach((q) => q.remove()); for (const n of sg.noten) { n.el = document.createElement('p'); n.el.textContent = n.text; n.el.style.opacity = 0; s.ui.so.append(n.el); } s.ui.so.querySelector('h4').textContent = `${r.titel}: Leertaste oder F im Takt`; s.ui.so.style.opacity = 1; s.p.fig.play?.('talk'); s.pose = 'talk'; g.sound('horn', { vol: .25, rate: .7 });
    // Kamera: freie Seite suchen, von schräg vorn
    let best = 0, m = -1; for (const a of [.5, -.5, 1.1, -1.1, 2, -2, Math.PI]) { const o = new THREE.Vector3(s.p.x, s.p.y + 1.5, s.p.z), h = s.p.h + a, d = new THREE.Vector3(-Math.sin(h), .05, -Math.cos(h)).normalize(), t = g.world.raycast(o, d, 7)?.dist ?? 7; const q = Math.min(7, t) - Math.abs(a) * .4; if (q > m) { m = q; best = a; } } sg.cam = { h: s.p.h + best, d: Math.max(2.4, Math.min(5.2, m)) };
  },
  singen(g, dt, druck) {
    const { s } = g, q = s.sing, vor = q.t; q.t += dt; if (vor < -.02 && Math.floor(vor / q.schlag) !== Math.floor(q.t / q.schlag)) g.sound('wood', { vol: .5 });
    if (druck) { const n = q.noten.filter((e) => !e.an).sort((a, b) => Math.abs(a.t - q.t) - Math.abs(b.t - q.t))[0], d = n ? Math.abs(n.t - q.t) : 9; if (d < .17) { const top = d < .085; n.an = 1; q.treffer += top ? 1 : .6; q.zug = 1; n.el.className = 'ok'; g.sound('waechterstimme', { f: n.f, d: n.d, v: n.v, schief: top ? 0 : .3, vol: 1 }); s.ui.ziel.className = 'ja'; const o = s.p.o.position; s.f.schwall(top ? 5 : 2, { x: o.x, y: o.y + 1.9, z: o.z, s: .3, a: 1, c: top ? '#ffd27a' : '#c9b48a', bild: BILD.note, t: 1.3, wirbel: .5 }, 1.2, 1.8); } else if (q.t > -.4) { g.sound('waechterstimme', { f: 150 + Math.random() * 90, d: .22, v: pick(['ä', 'o']), schief: 1, vol: .9 }); q.treffer -= .35; s.ui.ziel.className = 'ne'; s.wackel = .08; } setTimeout(() => { if (s.ui) s.ui.ziel.className = ''; }, 110); }
    for (const n of q.noten) if (!n.an && q.t > n.t + .17) { n.an = -1; n.el.className = 'nö'; }
    const b = s.ui.so.clientWidth || 700; for (const n of q.noten) { const x = b * .22 + (n.t - q.t) * 235; n.el.style.transform = `translateX(${x.toFixed(1)}px) scale(${n.an > 0 ? 1.15 : 1})`; n.el.style.opacity = x < 20 ? 0 : 1; }
    if (q.t > q.ende) this.singEnde(g);
  },
  singEnde(g) {
    const { s } = g, q = s.sing, e = s.eck, k = klemm(q.treffer / q.noten.length); s.sing = null; s.eck = null; s.ui.so.style.opacity = 0; s.pose = null; s.p.fig.play?.('idle'); s.cam.neu = true;
    const fenster = this.fassaden(g, e.x, e.z, 26); if (k >= .55) { s.sang++; s.kette++; s.ketteT = KETTE_T; this.punkte(g, k > .9 ? 400 : 250, s.p, k > .9 ? 'Opernreif!' : 'Schön gesungen!'); s.schutz = 30; let n = 0; for (const l of s.lampen) if (l.schutz = hyp(l.x - e.x, l.z - e.z) < 75) { if (l.an) { l.flacker = 0; l.puls = 1; n++; } } g.sound('applause', { vol: .4 }); this.meld(g, 'Kerzen in den Fenstern: 30 Sekunden Windschutz ringsum.', '#ffe9a6');
      fenster.slice(0, 26).forEach((f, i) => { const o = s.f.dauer({ x: f.x, y: f.y, z: f.z, s: 1.3, a: 0, c: '#ffab52' }), d = s.f.dauer({ x: f.x, y: f.y - .1, z: f.z, s: .2, a: 0, c: '#fff0c0' }); (s.kerzen ??= []).push({ o, d, t: -i * .09, i }); }); const f = fenster[2] ?? fenster[0]; if (f) this.blase(g, { position: new THREE.Vector3(f.x, f.y - 1.6, f.z) }, pick(SPRUCH.gut), 2.6); }
    else { this.punkte(g, 50, s.p, 'Na ja.', true); const f = fenster[1] ?? fenster[0]; if (f) { this.blase(g, { position: new THREE.Vector3(f.x, f.y - 1.6, f.z) }, pick(SPRUCH.schlecht), 2.6); s.wurf = { t: 0, a: f, b: { x: s.p.x + (Math.random() - .5), y: s.p.y + 1.7, z: s.p.z + (Math.random() - .5) } }; s.latsche.visible = true; g.sound('whoosh', { vol: .5 }); } }
  },
  /** Punkte an Hauswänden (Fensterhöhe) nahe (x,z), nächste zuerst */
  fassaden(g, x, z, R) { const l = []; for (const c of g.world.near(x, z, R)) { if (c.kind !== 'building') continue; const p = c.pts; let fl = 0; for (let k = 0, j = p.length - 2; k < p.length; j = k, k += 2) fl += p[j] * p[k + 1] - p[k] * p[j + 1]; for (let k = 0, j = p.length - 2; k < p.length; j = k, k += 2) { const dx = p[k] - p[j], dz = p[k + 1] - p[j + 1], n = hyp(dx, dz); if (n < 2.5) continue; const s = fl > 0 ? 1 : -1, nx = dz / n * s, nz = -dx / n * s; if ((x - p[j]) * nx + (z - p[j + 1]) * nz < 1) continue; for (let u = 1.4; u < n - .8; u += 2.7) { const X = p[j] + dx * u / n + nx * .22, Z = p[j + 1] + dz * u / n + nz * .22, d = hyp(X - x, Z - z); if (d < R && !g.world.buildingAt(X + nx * .5, Z + nz * .5)) for (const h of [1.9, 5]) if (g.world.height(X, Z) + h < c.data.h - .6) l.push({ x: X, z: Z, y: g.world.height(X, Z) + h, d: d + h * .6 + Math.random() * 8 }); } } } return l.sort((a, b) => a.d - b.d); },

  // --- Schluss: hinauf über die Dächer, Laternen zählen ---
  finale(g, alle) { const { s } = g; if (s.phase === 'finale') return; if (s.sing) this.singEnde(g); s.phase = 'finale'; s.f0 = { t: 0, i: 0, alle, rest: alle ? Math.max(0, DAUER - s.zeit) : 0 }; for (const e of [s.ui.fl, s.ui.cv, s.ui.hi, s.ui.ke]) e.style.display = 'none'; g.left = null; g.hud('time', { de: 'Zeit' }, null); this.gasZu(s); s.p.vx = s.p.vz = 0; s.boeTon?.stop?.(); for (const m of ['ecke', 'ziel', 'bub']) g.marker(m, null); s.bub.marke = false; for (const q of s.glueh) q.hof.a = q.kern.a = 0; s.cam.neu = false; if (alle) { g.ctx.ui.banner({ de: 'Ganz Wittenberg leuchtet!' }, { de: 'Sogar der Mond guckt neidisch.' }, { big: true, ms: 2600 }); g.sound('fanfare', { vol: .6 }); } else { g.ctx.ui.banner({ de: 'Stockfinster!' }, { de: 'Mal sehen, was noch brennt.' }, { ms: 1800 }); g.sound('churchbell', { vol: .7 }); } s.bub.fig.object3d.visible = false; for (const h of s.heim) for (const f of h.figs) f.object3d.visible = false; },
  finaleTakt(g, dt) {
    const { s } = g, f = s.f0; f.t += dt; this.setze(g, dt); for (const l of s.lampen) { l.flacker = 0; l.puls = Math.max(0, l.puls - dt * 1.3); l.hell = zu(l.hell, l.an ? 1 : 0, 8, dt); }
    const an = s.lampen.filter((l) => l.an); if (f.t > 1.7 && f.i < an.length) { f.n = (f.n ?? 0) - dt; if (f.n <= 0) { f.n = .13; const l = an[f.i++]; l.puls = 1.6; g.score(100); s.punkte += 100; this.pop(g, l.x, l.y + 9, l.z, '+100', '#ffd27a', 20); g.sound('laternenton', { ton: ht([0, 2, 4, 7, 9][f.i % 5] + 12 * Math.floor(f.i / 5) - 12), vol: .9 }); s.f.neu({ x: l.x, y: l.y + 4, z: l.z, s: 2, s1: 16, a: .5, c: '#ffb45e', bild: BILD.ring, t: .7 }); } }
    else if (f.t > 1.7 && !f.bonus) { f.bonus = true; f.ende = f.t + 1.7; if (f.alle) { const v = 500 + Math.round(f.rest) * 15; g.score(v); s.punkte += v; g.ctx.ui.banner({ de: `Stadt komplett: +${v}` }, { de: `${Math.round(f.rest)} Sekunden vor der Finsternis` }, { ms: 1800 }); g.sound('laternenakkord', { ton: 1, vol: 1 }); } }
    if (f.bonus && f.t > f.ende) { const n = an.length; g.finish(g.points ?? 0, { text: { de: `${n} von 16 Laternen brennen, ${s.sauber}-mal perfekt gezündet, ${s.ertappt + s.erwischt} ${s.ertappt + s.erwischt === 1 ? 'Heimlichkeit' : 'Heimlichkeiten'} beleuchtet. ${n > 13 ? 'Die Stadt schläft warm.' : n > 8 ? 'Der Rest tastet sich an der Wand lang.' : 'Morgen gibt es viele blaue Zehen.'}` } }); }
  },

  // --- Kamera ---
  /** je mehr Laternen brennen, desto mehr Fenster trauen sich */
  dunkel(s, nacht) { const an = s.lampen.reduce((a, l) => a + l.hell, 0) / 16; if (s.moebel?.uNight) s.moebel.uNight.value = 0; if (s.haus?.uLit) s.haus.uLit.value = .03 + .42 * an; if (s.haus?.uShop) s.haus.uShop.value *= .12 + .5 * an; s.strom = s.f0?.alle ? 1 : .05 + .6 * an; if (s.wahr) s.wahr.value = nacht * s.strom; },
  kamera(g, c, dt) {
    this.dunkel(g.s, g.ctx.sky.night ?? 0); for (const q of g.s.leih) q.halte(); const { s } = g, k = s.cam, p = s.p, inp = g.input, V = s.k1 ??= new THREE.Vector3(), L = s.k2 ??= new THREE.Vector3(), se = g.ctx.settings; if (g.ctx.paused) dt = 0; s.wackel = Math.max(0, (s.wackel ?? 0) - dt * .9);
    if (s.phase === 'finale') { const f = s.f0, e = klemm(f.t / 2.2), q = e * e * (3 - 2 * e), a = f.t * .05; V.set(34 + Math.sin(a) * 50, p.y + 92, 92 - f.t * 3); L.set(34, p.y - 6, -22); if (!f.von) f.von = [k.pos.clone(), k.blick.clone()]; k.p2 ??= new THREE.Vector3(); c.position.lerpVectors(f.von[0], V, q); c.lookAt(k.p2.lerpVectors(f.von[1], L, Math.min(1, q * 1.3))); this.fov(c, 62); return; }
    const lx = g.ctx.paused ? 0 : inp.look?.x ?? 0, ly = g.ctx.paused ? 0 : inp.look?.y ?? 0;
    if ((lx || ly) && g.running) { k.yaw = wrap(k.yaw - lx * .0026 * (se.sens ?? 1)); k.pitch = klemm(k.pitch + ly * .0022 * (se.sens ?? 1) * (se.invertY ? -1 : 1), -.12, .85); k.mausT = 0; }
    if (k.mausT > 1.1 && p.v > .8 && !s.sing) { const d = wrap(p.h - k.yaw), r = Math.abs(d) > 2.2 ? .25 : 1; k.yaw = wrap(k.yaw + d * r * (1 - Math.exp(-(p.renn ? 2.1 : 1.7) * dt))); k.pitch = zu(k.pitch, .2, 1, dt); }
    let yaw = k.yaw, pitch = k.pitch, d = 5.6 + (p.renn ? .7 : 0), hy = p.y + 1.75; if (s.halteLampe) { pitch = .08; d = 5; if (k.hl !== s.halteLampe) { k.hl = s.halteLampe; k.seit = this.freieSicht(g, L.set(p.x, hy, p.z), yaw, d); } } else { k.hl = null; k.seit = 0; } k.seitW = k.neu ? k.seit : zu(k.seitW ?? 0, k.seit, 5, dt); yaw += k.seitW;
    if (s.sing) { yaw = s.sing.cam.h + Math.PI + s.sing.t * .035; pitch = -.02; d = s.sing.cam.d; yaw += Math.PI; hy = p.y + 1.55; }
    const cp = Math.cos(pitch), dir = V.set(Math.sin(yaw) * cp, Math.sin(pitch) + .12, Math.cos(yaw) * cp).normalize(); if (s.sing) dir.set(-Math.sin(s.sing.cam.h + s.sing.t * .03), .04, -Math.cos(s.sing.cam.h + s.sing.t * .03)).normalize(); L.set(p.x, hy, p.z);
    const t = g.world.raycast(L, dir, d + .4), frei = Math.max(1.2, Math.min(d, (t?.dist ?? 99) - .35)); k.d = k.neu ? frei : frei < k.d ? zu(k.d, frei, 24, dt) : zu(k.d, frei, 4, dt); const ziel = (s.k3 ??= new THREE.Vector3()).copy(L).addScaledVector(dir, k.d); ziel.y = Math.max(ziel.y, g.world.height(ziel.x, ziel.z) + .35); const eng = s.sing || s.halteLampe ? 0 : klemm((2.9 - k.d) / 1.6); ziel.y += eng * .5; // eng an der Wand: über die Schulter nach vorn statt in den Hut
    const blick = (s.k4 ??= new THREE.Vector3()).copy(L); if (s.halteLampe) { const h = s.halteLampe; blick.set(L.x + (h.x - L.x) * .5, L.y + .75, L.z + (h.z - L.z) * .5); } else if (!s.sing) { blick.y += .25; blick.x += p.vx * .06; blick.z += p.vz * .06; if (eng) { blick.x -= Math.sin(yaw) * eng * 4; blick.z -= Math.cos(yaw) * eng * 4; } } else blick.y += .15;
    const f = k.neu ? 1 : 1 - Math.exp(-14 * dt), f2 = k.neu ? 1 : 1 - Math.exp(-(s.halteLampe || s.sing ? 6 : 12) * dt); k.pos.lerp(ziel, f); k.blick.lerp(blick, f2); k.neu = false; c.position.copy(k.pos); if (s.wackel > 0) { const w = s.wackel * .25; c.position.x += (Math.random() - .5) * w; c.position.y += (Math.random() - .5) * w; } c.lookAt(k.blick); k.fov = zu(k.fov, s.sing ? 50 : p.renn ? 70 : 62, 4, dt); this.fov(c, k.fov);
  },
  /** Steht hinter dir eine Wand oder ein Stand, schwenkt die Kamera beim Zünden zur nächsten freien Seite */
  freieSicht(g, o, yaw, d) { const r = g.s.k6 ??= new THREE.Vector3(); let best = 0, m = 0; for (const a of [0, .5, -.5, 1, -1, 1.5, -1.5]) { const w = g.world.raycast(o, r.set(Math.sin(yaw + a), .2, Math.cos(yaw + a)).normalize(), d)?.dist ?? 99; if (w > d - .4) return a; if (w > m + .4) { m = w; best = a; } } return best; },
  fov(c, f) { if (Math.abs(c.fov - f) > .02) { c.fov = f; c.updateProjectionMatrix(); } },

  // --- Licht und Teilchen je Bild ---
  licht(g, dt) {
    const { s } = g, p = s.p, C = s.farb ??= new THREE.Color(), kalt = s.kalt ??= new THREE.Color('#31424c'), warm = s.warm ??= new THREE.Color('#ffc46b'), z = s.zeit;
    const fin = s.phase === 'finale' ? klemm(s.f0.t / 2) : 0; s.licht.update(dt, s.lampen, p); for (const l of s.lampen) { const fl = .94 + .06 * Math.sin(z * 11 + l.i * 2.1) * Math.sin(z * 17 + l.i), h = l.hell * fl; s.teppich.setze(l.i, h * (1 - .72 * l.echt) * (1 + l.puls * .5) * (.55 + .45 * (g.ctx.sky.night ?? 1) + fin * 1.6)); l.schein.a = h * (.34 + l.puls * .2 + fin * .2); l.schein.s = 4.6 + l.puls * 2.4 + fin * 6; l.kern.a = h; l.kern.s = .55 + l.puls * .3 + Math.sin(z * 13 + l.i) * .03; s.glas.setColorAt(l.i, C.copy(kalt).lerp(warm, h).multiplyScalar(1 + h * .9 + l.puls * .6));
      const d = hyp(l.x - p.x, l.z - p.z), dr = l.an && l.flacker > 0; l.punkt.a = s.phase === 'finale' || s.sing ? 0 : l.an ? dr ? .5 + .5 * Math.sin(z * 12) : 0 : klemm((d - 4) / 10) * .75; l.punkt.c = dr ? '#ff7a4a' : '#a8d4f2'; l.punkt.s = klemm(d * .021, .28, 2.2); l.punkt.y = l.y + 4.7 + l.punkt.s * .4 + Math.sin(z * 2 + l.i) * .08;
      if (l.hell > .7 && d < 32 && Math.random() < dt * 1.1) { const a = z * 3 + l.motte; s.f.neu({ x: l.x + Math.cos(a) * .45, y: l.y + KOPF + Math.sin(a * 1.7) * .3, z: l.z + Math.sin(a) * .45, vx: -Math.sin(a) * .9, vz: Math.cos(a) * .9, s: .045, a: .9, c: '#ffe9c4', bild: BILD.funke, wirbel: 1.4, t: 1.4 }); } } s.glas.instanceColor.needsUpdate = true;
    const k = s.korb; k.schein.a = .3 + .08 * Math.sin(z * 9) * Math.sin(z * 5.3); if (Math.random() < dt * 26) s.f.neu({ x: k.x + (Math.random() - .5) * .3, y: k.y + .75, z: k.z + (Math.random() - .5) * .3, vy: 1.3, s: .42, s1: .08, a: .75, c: Math.random() < .5 ? '#ff8a30' : '#ffc060', bild: BILD.glut, t: .55, wirbel: .3 }); if (Math.random() < dt * 5) s.f.neu({ x: k.x, y: k.y + 1.1, z: k.z, vy: 1.8, vx: (Math.random() - .5) * .6, vz: (Math.random() - .5) * .6, s: .05, a: 1, c: '#ffb45e', bild: BILD.funke, wirbel: .8, t: 1.5 });
    // Figur, Stange, Handlaterne
    const f = p.fig; if (!s.pose && !(s.zurueck > 0 && p.v < 1)) f.setSpeed?.(p.v); f.update?.(dt);
    s.umhang.rotation.x = zu(s.umhang.rotation.x, klemm(p.v * .035, 0, .3), 6, dt); s.umhang.position.z = p.v * .012; s.umhang.scale.x = 1 + Math.sin(z * 9) * .012 * p.v; if (s.frei) { const h = s.halteLampe, a = h ? -.35 : -.12 - Math.min(.3, p.v * .03); s.stange.rotation.x = zu(s.stange.rotation.x, a, 9, dt); s.stange.position.y = zu(s.stange.position.y, h ? 1.75 : .95 + Math.abs(Math.sin(z * p.v * 1.4)) * .05, 9, dt); }
    if (s.zurueck > 0 && !s.halteLampe && (s.zurueck -= dt) <= 0) { this.stangeFrei(g, false); if (!s.pose) f.play?.('idle'); }
    p.o.updateWorldMatrix(true, true); if (s.stFrei && s.halteLampe) { const h = s.halteLampe, z1 = (s.k6 ??= new THREE.Vector3()).set(h.x, h.y + KOPF - .12, h.z), a = (s.k9 ??= new THREE.Vector3()).set(p.x - Math.sin(p.h - .5) * .45, p.y + 1.25, p.z - Math.cos(p.h - .5) * .45), r = z1.clone().sub(a).normalize(); s.sq ??= new THREE.Quaternion(); s.sq.setFromUnitVectors(s.hoch ??= new THREE.Vector3(0, 1, 0), r); s.stange.quaternion.slerp(s.sq, 1 - Math.exp(-16 * dt)); s.stange.position.lerp(z1.addScaledVector(r, -1.86), 1 - Math.exp(-16 * dt)); s.stange.updateMatrixWorld(true); }
    const q = this.spitze(s), fl = s.flamme; s.docht.x = s.dochtS.x = q.x; s.docht.y = q.y + .05; s.dochtS.y = q.y; s.docht.z = s.dochtS.z = q.z; s.docht.a = fl > 0 ? 1 : 0; s.docht.s = .16 + fl * .3 + Math.sin(z * 23) * .02; s.dochtS.a = fl > 0 ? .15 + fl * .35 : 0; s.dochtS.s = .8 + fl * 1.3; if (fl > 0 && Math.random() < dt * (p.renn ? 34 : 14)) s.f.neu({ x: q.x, y: q.y + .05, z: q.z, vx: -p.vx * .12, vz: -p.vz * .12, vy: .8, s: .2 * (.4 + fl), s1: .04, a: .8, c: Math.random() < .5 ? '#ff9a3c' : '#ffd27a', t: .35 });
    const fx = -Math.sin(p.h), fz = -Math.cos(p.h), hw = s.hand.getWorldPosition(s.k7 ??= new THREE.Vector3()); if (s.sing || s.phase === 'finale') s.hell = zu(s.hell ?? 1, .3, 5, dt); else s.hell = zu(s.hell ?? 1, 1, 5, dt); s.handS.x = hw.x; s.handS.y = hw.y - .25; s.handS.z = hw.z; s.spot.position.set(hw.x, hw.y + .15, hw.z); s.spot.target.position.set(p.x + fx * 9, p.y + .5, p.z + fz * 9); s.spot.intensity = (30 + 45 * (g.ctx.sky.night ?? 1)) * s.hell; s.kegel.position.set(hw.x, hw.y - .2, hw.z); s.kegel.rotation.set(-.09, p.h, 0, 'YXZ'); s.kegel.material.uniforms.uA.value = .16 * s.hell; s.nah.position.set(q.x, q.y, q.z); s.nah.intensity = (1.5 + fl * 6) * (.93 + .07 * Math.sin(z * 19));
    for (const e of s.kerzen ?? []) { e.t += dt; const a = klemm(e.t * 2) * klemm((30 - e.t) / 3); e.o.a = a * (.42 + .06 * Math.sin(z * 8 + e.i * 3)); e.d.a = a; } if (s.kerzen?.[0]?.t > 34) { const weg = new Set(s.kerzen.splice(0, s.kerzen.length).flatMap((e) => [e.o, e.d])); s.f.fest = s.f.fest.filter((o) => !weg.has(o)); }
    if (s.wurf) { const w = s.wurf, l = s.latsche; w.t += dt / .8; const t = Math.min(1, w.t), a = w.a, b = w.b; l.position.set(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t + Math.sin(t * Math.PI) * 1.6, a.z + (b.z - a.z) * t); l.rotation.set(w.t * 9, w.t * 5, 0); if (w.t >= 1 && !w.da) { w.da = true; g.sound('thud', { vol: .7 }); s.wackel = .3; s.stumm = .4; s.f.schwall(8, { x: b.x, y: b.y + .2, z: b.z, s: .25, a: 1, c: '#ffd27a', bild: BILD.stern, t: .8, dreh: 6, g: 3 }, 1.6, 2); w.b = { x: b.x + .6, y: g.world.height(b.x, b.z) + .06, z: b.z + .4 }; w.a = { ...b }; w.t = .5; w.zu = true; } if (w.zu && w.t >= 1) { s.wurf = null; l.rotation.set(0, 1, 0); } }
    s.f.update(dt, innerHeight); s.f2.update(dt, innerHeight);
  },

  // --- Anzeige ---
  pop(g, x, y, z, text, c = '#fff', px = 22) { const { s } = g; const el = document.createElement('div'); el.className = 'po'; el.textContent = text; el.style.color = c; el.style.fontSize = px + 'px'; s.ui.wurzel.append(el); s.pops.push({ el, x, y, z, t: 0 }); if (s.pops.length > 14) s.pops.shift().el.remove(); },
  blase(g, o3d, text, sek = 2, hoch = 2.15) { const { s } = g; s.blasen = s.blasen.filter((b) => b.o !== o3d || (b.el.remove(), false)); const el = document.createElement('div'); el.className = 'bl'; el.innerHTML = '<p></p>'; el.firstChild.textContent = text; s.ui.wurzel.append(el); s.blasen.push({ el, o: o3d, t: sek, hoch }); },
  schirm(g, x, y, z) { const c = g.ctx.camera, v = (g.s.k8 ??= new THREE.Vector3()).set(x, y, z).project(c); return v.z > 1 ? null : { x: (v.x * .5 + .5) * innerWidth, y: (.5 - v.y * .5) * innerHeight }; },
  anzeigen(g, dt) {
    const { s } = g, u = s.ui, p = s.p, inp = g.input;
    const da = [], oben = s.bannerT ? 300 : 112; for (const q of s.pops) { q.t += dt; const r = this.schirm(g, q.x, q.y + q.t * .9, q.z), e = q.t; if (!r || e > 1.5) q.el.style.opacity = 0; else { if (s.phase !== 'finale') { r.y = klemm(r.y, oben, innerHeight - 150); for (const o of da) if (Math.abs(o.y - r.y) < 27 && Math.abs(o.x - r.x) < 190) r.y = o.y + 28; da.push(r); } q.el.style.opacity = Math.min(1, (1.5 - e) * 2.5); q.el.style.transform = `translate(${r.x.toFixed(1)}px,${r.y.toFixed(1)}px) translate(-50%,-50%) scale(${(e < .12 ? .5 + e * 6 : 1 + Math.max(0, .22 - (e - .12)) * .9).toFixed(3)})`; } } if (s.pops[0]?.t > 1.5) s.pops.shift().el.remove();
    for (const b of s.blasen) { b.t -= dt; const o = b.o.position, r = this.schirm(g, o.x, o.y + b.hoch, o.z); b.el.style.opacity = r && b.t > 0 ? Math.min(1, b.t * 5) : 0; if (r) b.el.style.transform = `translate(${klemm(r.x, 130, innerWidth - 130).toFixed(1)}px,${klemm(r.y, 150, innerHeight - 130).toFixed(1)}px)`; } s.blasen = s.blasen.filter((b) => b.t > 0 || (b.el.remove(), false));
    const fl = s.flamme; u.flU.style.transform = `scaleX(${fl.toFixed(3)})`; u.flI.style.setProperty('--g', (fl > 0 ? .35 + fl * .65 + Math.sin(s.zeit * 14) * .04 : 0).toFixed(3)); u.fl.className = 'fl' + (fl <= 0 ? ' aus' : fl < .25 ? ' warn' : ''); const st = s.broetchen > 0 ? `Brötchen ${Math.ceil(s.broetchen)}` : fl <= 0 ? 'Aus!' : p.renn ? 'Fahrtwind' : 'Flamme'; if (st !== s.flT) u.flS.textContent = s.flT = st;
    s.bannerT = Math.max(0, (s.bannerT ?? 0) - dt); const ke = s.kette >= 2 && s.phase === 'spiel' && !s.bannerT; u.ke.style.opacity = ke ? 1 : 0; if (ke) { s.ketteJ = Math.max(0, (s.ketteJ ?? 0) - dt * 4); const m = '×' + this.mal(s).toFixed(1).replace('.', ',').replace(',0', ''); if (m + s.kette !== s.keT) { s.keT = m + s.kette; u.keB.textContent = m; u.keT.textContent = `Lichterkette ${s.kette}`; } u.keB.style.transform = `scale(${1 + s.ketteJ * .45})`; u.keU.style.transform = `scaleX(${klemm(s.ketteT / KETTE_T).toFixed(3)})`; }
    // Hinweiszeile
    let t = ''; const lab = (a) => `<kbd>${g.ctx.t(inp.label(a))}</kbd>`, h = s.halteLampe; if (s.meldung) { s.meldung.t -= dt; if (s.meldung.t <= 0) s.meldung = null; }
    if (s.phase === 'finale' || s.sing) t = ''; else if (h && !h.an) t = s.halt < .6 ? 'Gas strömt …' : s.halt <= .87 ? '<b style="color:#ffd27a">Jetzt loslassen!</b>' : 'Zu viel Gas!'; else if (h) t = 'Abschirmen …'; else if (s.nahLampe?.flacker > 0) t = `${lab('use')} halten: Flamme abschirmen`; else if (s.nahLampe && fl > 0) t = `${lab('use')} halten, bei Gold loslassen`; else if (fl <= 0) t = 'Deine Flamme ist aus. Hol dir Feuer an einer brennenden Laterne oder am Feuerkorb.'; else if (s.meldung) t = `<span style="color:${s.meldung.c}">${s.meldung.text}</span>`; else if (fl < .25 && p.renn) t = 'Langsamer! Die Flamme geht gleich aus.';
    if (s.meldung && t.startsWith('<kbd')) t += ''; if (t !== s.hiT) { s.hiT = t; u.hi.innerHTML = t; u.hi.style.opacity = t ? 1 : 0; }
    // Gasring
    const ring = h && !h.an ? this.schirm(g, h.x, h.y + KOPF, h.z) : null; u.ri.style.opacity = ring ? 1 : 0; u.rg.style.opacity = ring ? 1 : 0; if (ring) { const T = `translate(${ring.x.toFixed(1)}px,${ring.y.toFixed(1)}px)`; u.ri.style.transform = u.rg.style.transform = T + (s.halt > .6 && s.halt < .87 ? ' scale(1.14)' : ''); u.ri.style.setProperty('--p', klemm(s.halt).toFixed(3)); u.ri.style.filter = s.halt > .87 ? 'hue-rotate(-35deg) saturate(2)' : ''; }
    if ((s.kt = (s.kt ?? 0) - dt) <= 0) { s.kt = .09; this.karte(g); }
  },
  /** Stadtplan auf Pergament: fester Grund einmal gemalt */
  karteGrund(s) {
    const c = document.createElement('canvas'); c.width = 528; c.height = 340; const x = c.getContext('2d'); const v = x.createRadialGradient(264, 170, 40, 264, 170, 330); v.addColorStop(0, '#e5cf9f'); v.addColorStop(1, '#b98f56'); x.fillStyle = v; x.fillRect(0, 0, 528, 340); x.globalAlpha = .06; for (let i = 0; i < 260; i++) { x.fillStyle = i % 2 ? '#5a3510' : '#fff'; x.beginPath(); x.arc(Math.random() * 528, Math.random() * 340, Math.random() * 13, 0, 7); x.fill(); } x.globalAlpha = 1;
    s.k = (X, Z) => [34 + (X + 66) * 2.36, 40 + (Z + 92) * 2.12]; x.lineCap = x.lineJoin = 'round'; const wege = (w, col) => { x.strokeStyle = col; x.lineWidth = w; for (const [a, b] of KANTEN) { x.beginPath(); x.moveTo(...s.k(...N[a])); x.lineTo(...s.k(...N[b])); x.stroke(); } }; x.fillStyle = '#8a5a2c33'; for (const [a, b, e, d] of [[-24, -45, 21, -26], [59, -30, 120, -3]]) { const [X, Z] = s.k(a, b), [X1, Z1] = s.k(e, d); x.fillRect(X, Z, X1 - X, Z1 - Z); x.strokeStyle = '#6b4320'; x.lineWidth = 2; x.strokeRect(X, Z, X1 - X, Z1 - Z); } wege(20, '#7a5226'); wege(15, '#f0dfb6'); { const [X, Z] = s.k(-44, -20), [X1, Z1] = s.k(26, 14); x.fillStyle = '#f0dfb6'; x.fillRect(X, Z, X1 - X, Z1 - Z); }
    x.fillStyle = '#5a3a1a'; x.font = 'italic 700 19px Georgia,serif'; x.textAlign = 'center'; const [mx, mz] = s.k(-9, -3); x.fillText('Markt', mx, mz + 6); x.font = 'italic 700 16px Georgia,serif'; const [rx, rz] = s.k(-1.5, -34); x.fillText('Rathaus', rx, rz + 3); const [kx, kz] = s.k(90, -15); x.fillText('St. Marien', kx, kz); s.grund = c;
  },
  karte(g) {
    const { s } = g, x = s.ui.x, k = s.k, z = s.zeit; x.drawImage(s.grund, 0, 0); const nacht = klemm(z / DAUER) * .42; x.fillStyle = `rgba(20,22,48,${nacht})`; x.fillRect(0, 0, 528, 340);
    x.globalCompositeOperation = 'lighter'; for (const l of s.lampen) if (l.hell > .1) { const [a, b] = k(l.x, l.z), r = 30 + l.puls * 12, q = x.createRadialGradient(a, b, 0, a, b, r); q.addColorStop(0, `rgba(255,150,50,${.75 * l.hell})`); q.addColorStop(1, 'rgba(255,120,30,0)'); x.fillStyle = q; x.fillRect(a - r, b - r, r * 2, r * 2); } x.globalCompositeOperation = 'source-over';
    if (s.boe) { const b = s.boe, bl = b.warn > 0 ? .5 + .5 * Math.sin(z * 14) : 1; x.strokeStyle = `rgba(120,190,235,${.85 * bl})`; x.lineWidth = 7; x.setLineDash([12, 9]); x.lineDashOffset = -z * 60; x.beginPath(); x.moveTo(...k(b.x, b.z)); for (let i = b.k + 1; i < b.w.length; i++) x.lineTo(...k(...N[b.w[i]])); x.stroke(); x.setLineDash([]); }
    for (const l of s.lampen) { const [a, b] = k(l.x, l.z), fl = l.an && l.flacker > 0; x.beginPath(); x.arc(a, b, fl ? 9 + Math.sin(z * 16) * 2.5 : 7.5, 0, 7); x.fillStyle = l.an ? fl ? '#ff5a2a' : l.sicher ? '#fff6d0' : '#ffd36b' : ['#4a62b8', '#3f8a5a', '#8c52a8', '#a84a3c'][l.gasse]; x.fill(); x.lineWidth = l.sicher ? 4 : 2.5; x.strokeStyle = l.sicher ? '#d9902a' : l.an ? '#7a3d06' : '#14161c'; x.stroke(); }
    if (s.eck) { const [a, b] = k(s.eck.x, s.eck.z); x.font = '700 30px system-ui'; x.textAlign = 'center'; x.fillStyle = '#6a2b8f'; const q = 1 + Math.sin(z * 6) * .15; x.save(); x.translate(a, b); x.scale(q, q); x.beginPath(); x.arc(0, 0, 15, 0, 7); x.fillStyle = '#ffe9a6'; x.fill(); x.strokeStyle = '#5a3a1a'; x.lineWidth = 3; x.stroke(); x.fillStyle = '#5a3a1a'; x.font = '700 22px system-ui'; x.fillText('♪', 0, 8); x.restore(); }
    const b = s.bub; if (b.fig.object3d.visible && b.zustand !== 'erwischt') { const [a, c] = k(b.x, b.z); x.fillStyle = '#c8261c'; x.beginPath(); x.arc(a, c, 8, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = '900 13px system-ui'; x.textAlign = 'center'; x.fillText('!', a, c + 5); }
    const [a, c] = k(s.p.x, s.p.z); x.save(); x.translate(a, c); x.rotate(-s.p.h); const q = x.createLinearGradient(0, 0, 0, -46); q.addColorStop(0, 'rgba(255,240,190,.75)'); q.addColorStop(1, 'rgba(255,240,190,0)'); x.fillStyle = q; x.beginPath(); x.moveTo(0, 0); x.lineTo(-20, -46); x.lineTo(20, -46); x.fill(); x.beginPath(); x.moveTo(0, -13); x.lineTo(9, 10); x.lineTo(0, 5); x.lineTo(-9, 10); x.closePath(); x.fillStyle = '#1c5b3a'; x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2.5; x.stroke(); x.restore();
  },

  stop(g) { const { s } = g, { ctx } = g; s.stromAn?.(); s.hellMachen?.(); for (const f of s.gruen ?? []) f?.(); for (const q of s.leih ?? []) q.zurueck(); s.gas?.stop?.(); s.boeTon?.stop?.(); ctx.player.setVisible?.(true); if (s.dichte != null) ctx.peds?.setDensity?.(s.dichte); else ctx.peds?.setDensity?.(1); ctx.audio.music?.(null); this.fov(ctx.camera, ctx.settings.fov ?? 60); s.f?.dispose(); s.f2?.dispose(); s.teppich?.mat.dispose(); for (const m of s.mats ?? []) m.dispose(); ctx.input.unlock?.(); },
};
