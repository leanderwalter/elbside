// Der Platz des goldenen Schwans auf dem Markt: Steinsockel mit Schild und Staubrand, in Sommer und Weihnachtsmarkt frei. Dazu die Regie für Filme mit bewegter Kamera (drehe) und der freie Platz drumherum.
//   SOCKEL { x, z, h (so herum gehört der Schwan: Blick nach Süden zu den Leuten), hoch }
//   sockel(K, leer = true) -> K.da.sockel { oben: y der Standfläche, leer(bool): Staubrand zeigen }
//   platz(K)               räumt Stadtmöbel und Passanten von der Bühne, bis die Szene aufgeräumt wird -> zurück()
//   drehe(K, [{ sek, bild(t, T) -> { p: [x,y,z], l: [x,y,z], fov? }, tun?() }]) -> true, wenn abgebrochen. t läuft 0..1 weich, T in Sekunden. Weiter-Taste: nächste Einstellung, Esc: Film aus. K.film kann das nur zwischen festen Punkten.
import * as THREE from 'three';
const { sin, cos, PI, random, hypot } = Math, still = () => {};
export const SOCKEL = { x: -4, z: 3.5, h: PI, hoch: 1.18 };

function bild(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const STAUB = () => bild(256, 320, (g, w, h) => {
  g.fillStyle = '#8f8778'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { const v = 118 + random() * 60 | 0; g.fillStyle = `rgba(${v},${v - 7},${v - 20},.35)`; g.fillRect(random() * w, random() * h, 1 + random() * 4, 1 + random() * 3); }
  g.save(); g.translate(w / 2, h / 2 + 4); g.scale(1, 1.35); g.beginPath(); g.arc(0, 0, 96, 0, 7); g.fillStyle = '#e6decb'; g.fill(); g.lineWidth = 7; g.strokeStyle = '#4f483c'; g.stroke(); g.lineWidth = 2; g.strokeStyle = '#c9a13a'; g.beginPath(); g.arc(0, 0, 88, 0, 7); g.stroke(); g.restore();
  g.strokeStyle = 'rgba(70,62,50,.75)'; g.lineWidth = 5; for (const x of [70, 112, 158, 190]) { g.beginPath(); g.moveTo(x, h * .72); g.lineTo(x + 7, h); g.stroke(); } // Kratzer: hier wurde gezogen
});
const SCHILD = () => bild(640, 256, (g, w, h) => {
  g.fillStyle = '#c39a3c'; g.fillRect(0, 0, w, h); g.fillStyle = '#2b2313'; g.fillRect(10, 10, w - 20, h - 20); g.textAlign = 'center'; g.fillStyle = '#f0cf78'; g.font = '700 64px Georgia, serif'; g.fillText('Der goldene Schwan', w / 2, 100, w - 60); g.font = '400 34px Georgia, serif'; g.fillStyle = '#e8d9b0'; g.fillText('Innen hohl. Außen unbezahlbar.', w / 2, 156, w - 60); g.fillText('Bitte nicht mitnehmen.', w / 2, 206, w - 60);
});

export function sockel(K, leer = true) {
  if (K.da.sockel) { K.da.sockel.leer(leer); return K.da.sockel; } const { s } = K, g = new THREE.Group(), y = s.y(SOCKEL.x, SOCKEL.z), H = SOCKEL.hoch, M = [], T = [], G = [];
  const stoff = (o, trocken) => { const m = new THREE.MeshStandardMaterial(o); if (trocken) m.defines = { ...m.defines, TROCKEN: '' }; M.push(m); return m; }, stein = stoff({ color: '#b9b1a2', roughness: .9 }), dunkel = stoff({ color: '#8d8576', roughness: .92 });
  const box = (b, h, t, yy, m) => { const q = new THREE.BoxGeometry(b, h, t), k = new THREE.Mesh(q, m); G.push(q); k.position.y = yy; k.castShadow = k.receiveShadow = true; g.add(k); return k; };
  box(2.5, .36, 3.1, .02, dunkel); box(2.1, H - .36, 2.7, .2 + (H - .36) / 2, stein); box(2.3, .16, 2.9, H - .08, dunkel);
  const staub = STAUB(), schild = SCHILD(); T.push(staub, schild); const pg = new THREE.PlaneGeometry(2.1, 2.7).rotateX(-PI / 2), o = new THREE.Mesh(pg, stoff({ map: staub, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }, true)), sg = new THREE.PlaneGeometry(1.5, .6), t = new THREE.Mesh(sg, stoff({ map: schild, roughness: .4, metalness: .35 }, true)); G.push(pg, sg); o.position.y = H + .006; o.receiveShadow = true; t.position.set(0, .64, 1.36); g.add(o, t);
  g.position.set(SOCKEL.x, y, SOCKEL.z); g.name = 'sockel'; K.wurzel.add(g); const col = K.ctx.world.addCollider({ type: 'box', x: SOCKEL.x, z: SOCKEL.z, w: 2.3, d: 2.9, rot: 0, y0: y - .4, y1: y + H, walkable: true, kind: 'stein' });
  o.visible = leer; return K.ding('sockel', { oben: y + H, leer: (v) => { o.visible = v; }, o3: g }, () => { K.ctx.world.removeCollider(col); g.removeFromParent(); for (const q of [...M, ...T, ...G]) q.dispose(); });
}

export function platz(K) {
  const { ctx, s } = K, winter = !!ctx.edition?.winter, L = [{ x: -4, z: 4, r: winter ? 6 : 11 }, { x: -10.6, z: 11.4, r: 2 }]; for (let x = -36; x <= 32; x += 3) L.push({ x, z: 7.6, r: winter ? 1.5 : 4 });
  const { peds } = ctx, Z = [{ x: -4, z: 6, r: 17 }, { x: 14, z: 8, r: 8 }, { x: -22, z: 7, r: 14 }], auf = [ctx.furniture?.frei?.(L, winter) ?? still,
    // Weihnachtsmarkt: Hütten bleiben stehen, nur Feuerkorb, Stehtische und Tannen in den beiden Fahrspuren gehen weg, dazu wer dort steht
    winter && ctx.weihnachtsmarkt?.weiche?.([[-15, 9.7, 1.4], [-13.4, 11.9, 1.2], [-16.4, 11.6, .7], [-11.5, 12.7, .4], [12.3, 6.4, .6], ...[13, 16, 19, 22, 25, 28].map((x) => [x, 7.9, 1]), ...[-19, -22, -25, -28, -31].map((x) => [x, 9.2 + (x + 19) * .15, 1])].map(([x, z, r]) => ({ x, z, r }))) || still, ...Z.map((o) => peds?.sperre?.(o) ?? still)];
  // Eine Sperre hält nur neue Leute fern. Wer von außen hereinspaziert, geht beim Kameraschnitt (alle) oder sobald ihn niemand sieht
  const fege = (alle) => { for (const p of [...peds?.list ?? []]) if (!p.fremd && !p.bewohner && !p.offen && !p.beiTalk && Z.some((o) => hypot(p.pos.x - o.x, p.pos.z - o.z) < o.r) && (alle || peds.sicht(p.pos.x, p.pos.y + 1, p.pos.z))) peds.entlassen(p); }; let t = 0; K.fege = fege; auf.push(s.tick((dt) => { if ((t -= dt) < 0) { t = .8; fege(false); } }), () => { if (K.fege === fege) K.fege = null; });
  return s.merke(() => { for (const f of auf) f(); });
}

const weich = (x) => x * x * (3 - 2 * x);
export async function drehe(K, l) {
  const { s, W, ctx } = K, { cam, player, input, camera, world } = ctx; let q = null, T = 0, aus = false, frisch = false; s.check(); W.kino.film = true; player.lock('story'); s.karten.balken(true, 1, true); s.redet = (s.redet ?? 0) + 1;
  cam.override((c) => { if (!q) return; const b = q.bild(weich(Math.min(1, T / q.sek)), T), [x, y, z] = b.p; c.position.set(x, Math.max(y, world.height(x, z) + .3), z); c.lookAt(...b.l); const f = b.fov ?? 45; if (c.fov !== f) { c.fov = f; c.updateProjectionMatrix(); } });
  try { for (const e of l) { if (aus) break; q = e; T = 0; frisch = true; K.fege?.(true); e.tun?.(); const sek = s.auto ? .06 : e.sek; await s.pending((ok) => s.tick((dt) => { if (frisch) { frisch = false; return; } T += dt; if (input.pressed('pause') || input.pressed('cancel')) { input.eat('pause'); input.eat('cancel'); aus = true; ok(); return; } if (T > sek || T > .35 && ['jump', 'enter', 'fire'].some((a) => input.pressed(a))) { for (const a of ['jump', 'enter', 'fire']) input.eat(a); ok(); } })); } return aus; }
  finally { s.redet--; W.kino.film = false; if (!s.tot) { s.karten.balken(false); cam.override(null); camera.fov = ctx.settings.fov; camera.updateProjectionMatrix(); player.unlock('story'); if (!(s.spricht > 0)) s.karten.leer(); } }
}
/** Punkt h Meter über dem Boden */
export const punkt = (K, x, h, z) => [x, K.s.y(x, z) + h, z];
/** Kamerafahrt zwischen zwei Lagen */
export const fahrt = (a, b, la, lb = la, fov) => (t) => ({ p: a.map((v, i) => v + (b[i] - v) * t), l: la.map((v, i) => v + (lb[i] - v) * t), fov });
/** großes Feuerwerk: n Raketen aus p, danach der bunte Himmel. gier = Streuung am Boden */
export function feuerwerk(K, p, n = 16, takt = .14, { hoch = [14, 34], weit = 16, gr = 1.4 } = {}) {
  let i = 0, t = 0; const ab = K.s.tick((dt) => { t -= dt; while (t <= 0 && i < n) { t += takt * (.6 + random() * .8); i++; const a = random() * 6.283, r = random() * weit, z = { x: p.x + cos(a) * r, y: p.y + hoch[0] + random() * (hoch[1] - hoch[0]), z: p.z + sin(a) * r }; K.fx.rakete({ von: { x: p.x + random() - .5, y: p.y, z: p.z + random() - .5 }, ziel: z, v: 26 + random() * 10, wende: .8, streu: .35, dauer: 1.6, r: 3, gr }); } if (i >= n) ab(); }); return ab;
}
