// Zwölf Plätze, die man mit der Schwalbe erreichen will: acht Aussichten und vier Schanzen. Geprüft gegen Gelände, Wasser, Häuser, Bäume und Wegenetz.
// Aussicht: anhalten, die Kamera schaut sich einmal um, ein Satz, ein paar Münzen. Schanze: drüberfliegen, die Weite wird gemerkt.
//
// ORTE [{id, art: 'aussicht' | 'schanze', name, x, z, h, text, blick?, auf? (Höhe der Kranfahrt, m)}]      new Orte(sys): zahl, liste(), hin(id), update(dt), late()
// Ereignis: 'schwalbe:ort' {id, name, n, von, weite?}
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { takt } from '../core/takt.js';
const { abs, min, max, hypot, sin, cos, atan2, PI, round, random } = Math, NAH = 230;

export const ORTE = [
  { id: 'bunkerberg', art: 'aussicht', auf: 17, name: 'Bunkerberg', x: 768.8, z: 292.9, blick: [556, 900], text: 'Zwei verspiegelte Stege kommen sich hier entgegen und treffen sich nie. Wie die beiden Elbbrücken da unten.' },
  { id: 'suedufer', art: 'aussicht', auf: 8, name: 'Südufer', x: 216.7, z: 1127.5, blick: [20, -10], text: 'Von hier drüben sieht die Stadt am schönsten aus. Die Pratauer sagen das seit Jahren. Sie haben leider recht.' },
  { id: 'faehre', art: 'aussicht', auf: 8, name: 'Fährstelle Juchtel', x: -2347, z: 355, blick: [-2360, 560], text: 'Bis 1954 setzte hier die Fähre „Juchtel“ über. Der letzte Fährmann verkaufte Bier. Die Elbe kam einem danach schmaler vor.' },
  { id: 'dach', art: 'aussicht', auf: 27, name: 'Dach der Stadt', x: 2029.9, z: -3755.2, blick: [300, -200], text: '124 Meter über dem Meer. In Wittenberg gilt das als Hochgebirge. Der Sauerstoff reicht.' },
  { id: 'amberg', art: 'aussicht', auf: 21, name: 'Am Berg', x: 35, z: -2531, blick: [-60, 0], text: 'Die Straße heißt „Am Berg“, und sie lügt nicht. 105 Meter. Unten liegt die Stadt und tut, als wäre nichts.' },
  { id: 'deich', art: 'aussicht', auf: 9, name: 'Elbdeich', x: 1583, z: 2250, blick: [500, 900], text: 'Auf der einen Seite gehört das Land der Elbe, auf der anderen den Leuten. Der Deich passt auf, dass es dabei bleibt.' },
  { id: 'werkblick', art: 'aussicht', auf: 29, name: 'Werkblick', x: -3442, z: -2261, blick: [-4100, -980], text: 'Da hinten wird aus Luft Dünger gemacht. Tags sieht es nach Arbeit aus, nachts nach Raumhafen. Komm im Dunkeln wieder.' },
  { id: 'winterhafen', art: 'aussicht', auf: 10, name: 'Winterhafen', x: -1744, z: 280, blick: [-1660, 360], text: 'Hier überwintern Schiffe. Im Dienstbuch eines Schiffers steht 1926 als Entlassungsgrund: „Winter“. Mehr musste man nicht sagen.' },
  { id: 'elbwiese', art: 'schanze', name: 'Elbwiesen-Schanze', x: 553.8, z: 713.1, h: .81, text: 'Sechs Bretter, zwei Strohballen, kein TÜV.' },
  { id: 'suedwiese', art: 'schanze', name: 'Südwiesen-Schanze', x: 871.8, z: 1434.2, h: 4.93, text: 'Der Bauer hat sie gebaut. Der Bauer weiß von nichts.' },
  { id: 'hafenkante', art: 'schanze', name: 'Hafenkante', x: -1535.7, z: 444.2, h: 1.4, text: 'Links Wasser, rechts Wasser, unter dir gleich nichts mehr.' },
  { id: 'volkspark', art: 'schanze', name: 'Volkspark-Schanze', x: -3306.3, z: -1364.5, h: 1.25, text: 'Die Fans haben Stehplätze. Du hast Flugzeit.' },
];
/** Schwalbe von oben im Flug, 100 × 100, für Schilder und Telefon */
export const VOGEL = 'M50 18C54 18 56.500 22 57 28C68 24 85 27 98 50C85 41 70 41 60 47C58.500 54 57.500 60 58.500 66L71 96L52.500 73L50 71L47.500 73L29 96L41.500 66C42.500 60 41.500 54 40 47C30 41 15 41 2 50C15 27 32 24 43 28C43.500 22 46 18 50 18Z';
const L = 5.8, B = 2.5, H = 1.28, hoch = (s) => H * (max(0, min(L, s)) / L) ** 1.3; // Schanze: Länge, Breite, Höhe

// ---------------------------------------------------------------- Bauteile
const C = new THREE.Color();
function teil(geo, farbe, x, y, z, rx = 0, ry = 0, rz = 0, streu = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo, m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z); g.applyMatrix4(m); g.deleteAttribute('uv'); C.set(farbe); const n = g.attributes.position.count, c = new Float32Array(n * 3), f = 1 + (random() - .5) * streu; for (let i = 0; i < n; i++) { c[i * 3] = C.r * f; c[i * 3 + 1] = C.g * f; c[i * 3 + 2] = C.b * f; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
const kiste = (w, h, d, ...r) => teil(new THREE.BoxGeometry(w, h, d), ...r);
let MAT = null, BRETT = null, PFOSTEN = null;
const stoff = () => MAT ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .86 });
/** Schanze: Bretter quer über zwei gebogenen Holmen, Böcke darunter, rot-weiße Kante, zwei Strohballen. Anfahrt aus +z, Absprung bei -z. */
function schanzenGeo() {
  if (BRETT) return BRETT; const l = [], N = 15, holz = ['#b98f5c', '#a97f4e', '#c39c69', '#9f7647', '#b58a5a'], z0 = L / 2;
  for (let i = 0; i < N; i++) { const a = i / N * L, b = (i + 1) / N * L, m = (a + b) / 2, w = atan2(hoch(b) - hoch(a), b - a), t = hypot(b - a, hoch(b) - hoch(a)); l.push(kiste(B + (random() - .5) * .07, .045, t - .018, holz[i * 7 % 5], (random() - .5) * .03, hoch(m) - .024, z0 - m, w, 0, (random() - .5) * .006, .16)); }
  for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) { const a = i / 6 * L, b = (i + 1) / 6 * L, w = atan2(hoch(b) - hoch(a), b - a); l.push(kiste(.07, .13, hypot(b - a, hoch(b) - hoch(a)) + .02, '#7d5c3a', s * (B / 2 - .22), (hoch(a) + hoch(b)) / 2 - .11, z0 - (a + b) / 2, w, 0, 0, .1)); } for (const a of [2.6, 4.2, 5.62]) { const y = hoch(a) - .12; if (y > .1) { l.push(kiste(.1, y + .12, .1, '#6f5233', s * (B / 2 - .22), y / 2 - .06, z0 - a, 0, 0, 0, .12)); } } }
  for (const a of [4.2, 5.62]) { const y = hoch(a) - .16; l.push(kiste(hypot(B - .44, y * .8), .06, .035, '#8a6741', 0, y * .5, z0 - a + .06, 0, 0, atan2(y * .8, B - .44))); }
  for (let i = 0; i < 8; i++) l.push(kiste(B / 8, .075, .03, i % 2 ? '#f0e9da' : '#b5392b', -B / 2 + B / 16 + i * B / 8, H - .055, z0 - L - .012)); // Absprungkante
  for (const s of [-1, 1]) { l.push(kiste(.5, .46, .95, '#d2b262', s * (B / 2 + .52), .22, z0 - .9, 0, s * .12, 0, .1)); for (const q of [-.24, .24]) l.push(kiste(.515, .475, .02, '#8d6f3a', s * (B / 2 + .52), .22, z0 - .9 + q, 0, s * .12, 0)); }
  BRETT = mergeGeometries(l); return BRETT;
}
function pfostenGeo() { return PFOSTEN ??= mergeGeometries([kiste(.09, 2.5, .09, '#7a5b3a', 0, 1, 0), kiste(.13, .05, .13, '#5f4529', 0, 2.27, 0), teil(new THREE.CylinderGeometry(.355, .355, .022, 30), '#0f2f2e', 0, 1.86, 0, PI / 2), kiste(.74, .3, .02, '#0f2f2e', 0, 1.3, 0)]); }
function schildBild(o, unten) {
  const c = document.createElement('canvas'); c.width = 384; c.height = 576; const g = c.getContext('2d'); g.fillStyle = '#f3ead6'; g.beginPath(); g.arc(192, 192, 186, 0, 7); g.fill(); g.lineWidth = 15; g.strokeStyle = '#0f2f2e'; g.beginPath(); g.arc(192, 192, 166, 0, 7); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(192, 192, 150, 0, 7); g.stroke();
  g.save(); g.translate(192, 198); g.rotate(o.art === 'schanze' ? .5 : .28); g.scale(2.5, 2.5); g.translate(-50, -54); g.fillStyle = o.art === 'schanze' ? '#b5392b' : '#0f2f2e'; g.fill(new Path2D(VOGEL)); g.restore();
  g.fillStyle = '#f3ead6'; g.fillRect(4, 412, 376, 144); g.strokeStyle = '#0f2f2e'; g.lineWidth = 4; g.strokeRect(14, 422, 356, 124); g.fillStyle = '#14110f'; g.textAlign = 'center'; let s = 50; const f = (n) => `800 ${n}px "Avenir Next Condensed","Arial Narrow","Roboto Condensed",sans-serif`; do g.font = f(s--); while (g.measureText(o.name).width > 330 && s > 22); g.fillText(o.name, 192, 474); g.font = '500 27px Georgia,serif'; g.fillStyle = '#4a4036'; g.fillText(unten, 192, 522);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function schildGeo() { const l = [], f = (w, h, y, u0, v0, u1, v1, s) => { const g = new THREE.PlaneGeometry(w, h).toNonIndexed(), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u0 + u.getX(i) * (u1 - u0), v0 + u.getY(i) * (v1 - v0)); if (s < 0) g.rotateY(PI); g.translate(0, y, s * .0135 + (s > 0 ? .002 : -.002)); l.push(g); }; for (const s of [1, -1]) { f(.68, .68, 1.86, 0, 1 / 3, 1, 1, s); f(.72, .28, 1.3, .01, .035, .99, .285, s); } return mergeGeometries(l); }
let SCHILD = null;

export class Orte {
  constructor(sys) { this.sys = sys; this.ctx = sys.ctx; this.bau = new Map(); this.uhr = 0; this.flug = null; this.blick = null; this.steht = 0; this.ctx.bus.on('ready', () => { for (const o of ORTE) this.ctx.map?.add?.({ id: 'schwalbe:' + o.id, art: 'fund', x: o.x, z: o.z, name: { de: o.name }, icon: o.art === 'schanze' ? 'luft' : 'stern', text: { de: o.art === 'schanze' ? 'Schanze. Am besten mit Anlauf.' : 'Aussicht. Am besten mit der Schwalbe.' }, da: () => !!this.sys.st.orte[o.id] || this.sys.st.hat }); }); }
  get zahl() { return ORTE.filter((o) => this.sys.st.orte[o.id]).length; }
  liste() { const p = this.ctx.player?.vehicle?.pos ?? this.ctx.player?.pos ?? { x: 0, z: 0 }; return ORTE.map((o) => ({ ...o, da: !!this.sys.st.orte[o.id], weite: this.sys.st.orte[o.id]?.weite, d: hypot(o.x - p.x, o.z - p.z) })); }
  hin(id) { const o = ORTE.find((q) => q.id === id); if (o) this.ctx.map?.setRoute?.(o.x, o.z, { label: { de: o.name }, eigen: true }); return o; }

  // ---------------------------------------------------------------- Auf- und abbauen
  _bau(o) {
    const w = this.ctx.world, g = new THREE.Group(); g.name = 'schwalbe:' + o.id; const b = { o, g, cols: [] }, T = this._unten(o); b.tex = schildBild(o, T); b.mat = new THREE.MeshStandardMaterial({ map: b.tex, roughness: .5 });
    const post = new THREE.Mesh(pfostenGeo(), stoff()), sch = new THREE.Mesh(SCHILD ??= schildGeo(), b.mat); post.castShadow = true; const mast = new THREE.Group(); mast.add(post, sch); g.add(mast); b.mast = mast;
    if (o.art === 'schanze') {
      const fx = -sin(o.h), fz = -cos(o.h), y = max(w.height(o.x + fx * -L / 2, o.z + fz * -L / 2), w.height(o.x, o.z)) + .01, m = new THREE.Mesh(schanzenGeo(), stoff()); m.position.set(o.x, y, o.z); m.rotation.y = o.h; m.castShadow = m.receiveShadow = true; g.add(m); b.y = y; b.fx = fx; b.fz = fz;
      const ecke = (s, q) => [o.x + fx * s - fz * q, o.z + fz * s + fx * q], pts = [...ecke(-L / 2, -B / 2), ...ecke(-L / 2, B / 2), ...ecke(L / 2, B / 2), ...ecke(L / 2, -B / 2)]; b.cols.push(w.addCollider({ type: 'poly', pts, y0: y - 1, y1: y + H, walkable: true, kind: 'rampe', top: (x, z) => y + hoch((x - o.x) * fx + (z - o.z) * fz + L / 2), data: { schwalbe: o.id } }));
      b.frei = [-2, 1.6].flatMap((k) => [this.ctx.vegetation, this.ctx.furniture].map((q) => q?.clear?.(o.x + fx * k, o.z + fz * k, 2.6))); // kein Gras durch das flache Ende
      for (const s of [-1, 1]) { const [x, z] = ecke(-L / 2 + .9, s * (B / 2 + .52)); b.cols.push(w.addCollider({ type: 'box', x, z, w: .5, d: .95, rot: o.h, y0: y - 1, y1: y + .45, kind: 'stroh' })); } const [mx, mz] = ecke(-L / 2 - 1.6, B / 2 + 1.5); mast.position.set(mx, w.height(mx, mz), mz); mast.rotation.y = o.h;
    } else { const h = atan2(-(o.blick[0] - o.x), -(o.blick[1] - o.z)); let best = null; for (let i = 0; i < 16; i++) { const a = h + PI + .9 + i / 16 * 2 * PI, x = o.x - sin(a) * 3.1, z = o.z - cos(a) * 3.1, y = w.height(x, z), e = w.roads.nearest(x, z, 6), c = w.collideCircle(x, z, .5, y, 2, .2).hit || w.waterLevel(x, z) != null || e && e.dist < e.edge.w / 2 + .3 || abs(cos(a - h)) > .93; if (!c) { best = [x, y, z]; break; } best ??= [x, y, z]; } mast.position.set(...best); mast.rotation.y = atan2(o.x - best[0], o.z - best[2]); b.h = h; }
    b.cols.push(w.addCollider({ type: 'circle', x: mast.position.x, z: mast.position.z, r: .08, y0: mast.position.y - 1, y1: mast.position.y + 2.2, kind: 'pfosten' })); this.ctx.scene.add(g); this.bau.set(o.id, b); return b;
  }
  _unten(o) { const s = this.sys.st.orte[o.id]; return o.art === 'schanze' ? s?.weite ? `Bestweite ${s.weite.toFixed(1).replace('.', ',')} m` : 'Bestweite: noch frei' : s ? 'Gern noch mal gucken' : 'Anhalten und schauen'; }
  _neuesSchild(b) { const t = schildBild(b.o, this._unten(b.o)); b.tex.dispose(); b.tex = t; b.mat.map = t; b.mat.needsUpdate = true; }
  _ab(id) { const b = this.bau.get(id); if (!b) return; for (const c of b.cols) this.ctx.world.removeCollider(c); for (const f of b.frei ?? []) f?.(); b.g.removeFromParent(); b.mat.dispose(); b.tex.dispose(); this.bau.delete(id); this.ctx.ui.marker('schwalbe:' + id, null); }

  // ---------------------------------------------------------------- Ablauf
  update(dt) {
    const { player, ui, minigames, story } = this.ctx, v = this.sys.faehrt, p = v?.pos ?? player?.pos; if (!p) return;
    if ((this.uhr -= dt) < 0) { this.uhr = .5; for (const o of ORTE) { const d = hypot(o.x - p.x, o.z - p.z), da = this.bau.has(o.id); if (!da && d < NAH) { if (d > 90 && !takt.darf(this.ctx, 'schilder', 4)) { this.uhr = .04; continue; } const t0 = performance.now(); this._bau(o); takt.nimm(this.ctx, performance.now() - t0); } else if (da && d > NAH + 50) this._ab(o.id); if (this.bau.has(o.id)) { const neu = !this.sys.st.orte[o.id] && !!v && d > 14 && !minigames?.active && !story?.active; ui.marker('schwalbe:' + o.id, neu ? { x: o.x, z: o.z, y: p.y > -50 ? this.bau.get(o.id).mast.position.y + 2.7 : undefined, label: { de: o.name }, icon: o.art === 'schanze' ? 'luft' : 'stern', color: '#0f2f2e', edge: false, max: 230 } : null); } } }
    if (this.blick) return this._schaut(dt); if (minigames?.active) return; if (v) this._springt(v, dt); if (story?.active) return; const steht = v ? abs(v.speed) < .7 : false; let hier = null; if (steht) for (const b of this.bau.values()) if (b.o.art === 'aussicht' && hypot(b.o.x - p.x, b.o.z - p.z) < 8 && abs(p.y - b.mast.position.y) < 4) hier = b;
    if (!hier) { this.steht = 0; this.gesehen = null; return; } if (this.gesehen === hier) return; if ((this.steht += dt) > .7) { this.gesehen = hier; this._aussicht(hier, v); }
  }
  _aussicht(b, v) {
    const { o } = b, erst = !this.sys.st.orte[o.id], { ui, audio, cam } = this.ctx; if (erst) this._gefunden(o, 4); ui.banner({ de: o.name }, { de: erst ? `Platz ${this.zahl} von ${ORTE.length}` : 'Immer noch schön' }, { ms: 3200 }); setTimeout(() => ui.subtitle('', { de: o.text }, 6200), 900); audio?.play?.('chime', { vol: .45 }); if (erst) this._neuesSchild(b);
    // Kranfahrt: hinter der Schwalbe hoch, im Wald bis über die Kronen, dabei langsam über die Aussicht schwenken
    const P0 = v.pos.clone(), auf = o.auf ?? 7, dur = auf > 12 ? 9.5 : 8, w = this.ctx.world; this.blick = { b, t: 0, dur }; cam?.override?.((k) => {
      const B2 = this.blick; if (!B2) return; const s = min(1, B2.t / dur), q = max(0, min(1, (s - .1) / .55)), e = q * q * q * (q * (6 * q - 15) + 10), h = b.h + .42 - .84 * s, d = 4.4 + e * auf * .16, x = P0.x + sin(b.h) * d + cos(b.h) * .9 * (1 - e), z = P0.z + cos(b.h) * d - sin(b.h) * .9 * (1 - e), n = .07 + e * (auf > 12 ? .13 : .05);
      k.position.set(x, max(P0.y + 1.75 + e * (auf - 1.75), w.height(x, z) + 1), z); k.lookAt(x - sin(h) * 100, k.position.y - 100 * n, z - cos(h) * 100);
    }, { blend: .9 });
  }
  _schaut(dt) { const B2 = this.blick, i = this.ctx.input; B2.t += dt; if (B2.t > B2.dur || B2.t > .8 && ['fwd', 'back', 'left', 'right', 'use', 'jump', 'schwalbe'].some((a) => i.down(a)) || this.ctx.player.mode !== 'vehicle') { this.blick = null; this.ctx.cam?.override?.(null, { blend: .8 }); } }
  _springt(v, dt) {
    const p = v.pos, F = this.flug; for (const b of this.bau.values()) if (b.o.art === 'schanze') { const dx = p.x - b.o.x, dz = p.z - b.o.z, s = dx * b.fx + dz * b.fz, q = abs(dx * -b.fz + dz * b.fx); if (q < B / 2 + .2 && s > L * .1 && s < L / 2 + .6 && p.y > b.y + .3 && v.vel.x * b.fx + v.vel.z * b.fz > 3) { this.flug = { b, t: 0, luft: 0, x: b.o.x + b.fx * L / 2, z: b.o.z + b.fz * L / 2 }; return; } }
    if (!F) return; F.t += dt; if ((v.luft ?? 0) > 0) F.luft = max(F.luft, v.luft); else if (F.luft > .28) { this.flug = null; if (!v.liegt) this._gelandet(F, hypot(p.x - F.x, p.z - F.z)); return; } if (F.t > 6) this.flug = null;
  }
  _gelandet(F, weite) {
    const { o } = F.b, alt = this.sys.st.orte[o.id], W = `${weite.toFixed(1).replace('.', ',')} Meter`; if (!alt) { this._gefunden(o, 5, { weite: +weite.toFixed(1) }); this.ctx.ui.banner({ de: W }, { de: `${o.name}, ${this.zahl} von ${ORTE.length}` }, { ms: 2800 }); setTimeout(() => this.ctx.ui.subtitle('', { de: o.text }, 3600), 700); this._neuesSchild(F.b); }
    else if (weite > (alt.weite ?? 0) + .2) { alt.weite = +weite.toFixed(1); this.sys.merken(); this.ctx.ui.toast({ de: `${o.name}: neue Bestweite, ${W}` }, { icon: 'stern' }); this.ctx.audio?.play?.('chime', { vol: .5 }); this._neuesSchild(F.b); this.ctx.bus.emit('schwalbe:ort', { id: o.id, name: o.name, weite, n: this.zahl, von: ORTE.length }); } else this.ctx.ui.toast({ de: `${W}. Bestweite: ${String(alt.weite).replace('.', ',')} m` }, { icon: 'luft' });
  }
  _gefunden(o, euro, mehr = {}) {
    this.sys.st.orte[o.id] = { am: round(Date.now() / 1000), ...mehr }; this.ctx.save.addMoney(euro, 'schwalbe'); const n = this.zahl; this.sys.merken(); this.ctx.ui.marker('schwalbe:' + o.id, null); this.ctx.bus.emit('schwalbe:ort', { id: o.id, name: o.name, n, von: ORTE.length, ...mehr }); this.sys.zubehoer?.pruefe();
    if (n === ORTE.length) setTimeout(() => { this.ctx.save.addMoney(40, 'schwalbe'); this.ctx.audio?.play?.('fanfare', { vol: .6 }); this.ctx.ui.banner({ de: 'Alle zwölf!' }, { de: 'Mehr Aussicht hat die Stadt nicht. 40 € und Hochachtung.' }, { big: true, ms: 4200 }); }, 4200);
  }
}
