// Kulisse und Anzeige für "reisegruppe": Bus, Schirm, Eiswagen, Fahrrad, echtes Polaroid aus der Szene, Gestaltung.
import * as THREE from 'three';
import { tint, join, trocken } from './reisegruppe-figuren.js';
const box = (a, b, c) => new THREE.BoxGeometry(a, b, c), cyl = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n);
let V; const lack = () => V ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: .05 });

/** Reisebus, 12 m, Front nach -z */
export function baueBus() {
  const g = new THREE.Group(), l = [], c = '#f1e3c3', r = '#b5392b', d = '#1c2a30';
  l.push(tint(box(2.5, 2.5, 11.8), c, [0, 1.85, 0]), tint(box(2.3, .3, 11.2), '#e6d5b0', [0, 3.2, .1]), tint(box(2.54, .42, 11.84), r, [0, 1.05, 0]), tint(box(2.54, .1, 11.84), '#d9a441', [0, 1.36, 0]), tint(box(2.56, .95, 10.4), d, [0, 2.35, .35]), tint(box(2.3, 1.35, .1), d, [0, 2.2, -5.9]), tint(box(2.1, .8, .1), d, [0, 2.4, 5.9]), tint(box(1.2, .45, 2.2), '#d8c69f', [0, 3.45, 1]));
  for (const z of [-3.9, 3.4]) for (const x of [-1.12, 1.12]) l.push(tint(cyl(.5, .5, .34, 16), '#17191b', [x, .5, z], [0, 0, Math.PI / 2]), tint(cyl(.24, .24, .36, 10), '#b9bec2', [x, .5, z], [0, 0, Math.PI / 2]));
  for (const x of [-.95, .95]) l.push(tint(box(.4, .22, .08), '#fff3cf', [x, .95, -5.93]), tint(box(.22, .4, .08), '#c22d22', [x, 1.2, 5.93]), tint(box(.12, .5, .3), '#22282c', [x * 1.45, 2.3, -5.95]));
  for (let i = -4; i <= 4; i++) l.push(tint(box(2.58, .97, .09), c, [0, 2.35, i * 1.15 + .35])); const m = new THREE.Mesh(join(l), lack()); m.castShadow = m.receiveShadow = true; g.add(m);
  const k = document.createElement('canvas'); k.width = 1024; k.height = 96; const x = k.getContext('2d'); x.fillStyle = r; x.fillRect(0, 0, 1024, 96); x.fillStyle = '#f8f0de'; x.font = 'italic 800 64px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Eilig-Reisen · 95 Städte in 7 Tagen', 512, 52); const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(6.4, .42), new THREE.MeshStandardMaterial({ map: t, roughness: .6 })); p.position.set(s * 1.285, 1.05, -.3); p.rotation.y = s * Math.PI / 2; g.add(p); } return g;
}
/** Schirm des Führers: groß, gelb-rot, obendrauf eine Ente */
export function baueSchirm() {
  const l = [], n = 8, R = 1.15, top = 2.95, rand = 2.52; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2, q = new THREE.BufferGeometry(), P = (w, r, y) => [Math.cos(w) * r, y, Math.sin(w) * r], A = P(a, R, rand), B = P(b, R, rand), C = P(a, R * .6, top - .1), D = P(b, R * .6, top - .1), T = [0, top, 0]; q.setAttribute('position', new THREE.Float32BufferAttribute([...A, ...C, ...B, ...B, ...C, ...D, ...C, ...T, ...D, ...A, ...B, ...C, ...B, ...D, ...C, ...C, ...D, ...T], 3)); q.computeVertexNormals(); l.push(tint(q, i % 2 ? '#e4382c' : '#ffd12e')); }
  l.push(tint(cyl(.022, .022, 1.75, 6), '#5b3a22', [0, 2.05, 0]), tint(new THREE.SphereGeometry(.16, 10, 7), '#ffc814', [0, top + .13, .03], null, [1, .8, 1.25]), tint(new THREE.SphereGeometry(.1, 9, 7), '#ffc814', [0, top + .33, -.1]), tint(new THREE.ConeGeometry(.045, .12, 6), '#f07b1c', [0, top + .32, -.22], [-Math.PI / 2, 0, 0]), tint(new THREE.SphereGeometry(.018, 5, 4), '#111', [.055, top + .36, -.17]), tint(new THREE.SphereGeometry(.018, 5, 4), '#111', [-.055, top + .36, -.17]));
  const m = new THREE.Mesh(join(l), S ??= trocken(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: .05 }))); m.castShadow = true; return m;
}
let S;
/** Eiswagen mit Riesenwaffel, die sich dreht. Im Winter: Glühweinstand mit Riesenbecher */
export function baueEiswagen(winter) {
  const g = new THREE.Group(), l = [tint(box(1.7, .85, .95), '#fff6ea', [0, .75, 0]), tint(box(1.76, .08, 1.02), '#ff9cc0', [0, 1.2, 0]), tint(box(1.72, .16, .97), '#ff9cc0', [0, .55, 0]), tint(cyl(.03, .03, 1.7, 6), '#d8d3c8', [-.6, 1.9, 0])]; for (const x of [-.6, .6]) l.push(tint(cyl(.3, .3, .08, 14), '#3a3a3a', [x, .3, .5], [Math.PI / 2, 0, 0]), tint(cyl(.3, .3, .08, 14), '#3a3a3a', [x, .3, -.5], [Math.PI / 2, 0, 0]));
  for (let i = 0; i < 8; i++) { const q = new THREE.ConeGeometry(1.35, .5, 1, 1, true, i / 8 * Math.PI * 2, Math.PI / 4); l.push(tint(q, i % 2 ? '#ff7fb0' : '#ffffff', [-.6, 2.85, 0])); }
  ['#7b4a2c', '#ffe08a', '#ff8fb0', '#bfe6c4'].forEach((c, i) => l.push(tint(new THREE.SphereGeometry(.13, 9, 6), c, [-.55 + i * .36, 1.27, .1]))); const m = new THREE.Mesh(join(l), wagen()); m.castShadow = m.receiveShadow = true; g.add(m);
  const e = new THREE.Mesh(join(winter ? [tint(cyl(.4, .33, .95, 16), '#b3262e', [0, .6, 0]), tint(cyl(.36, .36, .03, 16), '#4d0f1c', [0, 1.075, 0]), tint(new THREE.TorusGeometry(.24, .065, 8, 16), '#b3262e', [.45, .62, 0]), tint(cyl(.415, .405, .1, 16), '#f6ecd8', [0, .86, 0]), tint(new THREE.TorusGeometry(.13, .05, 6, 12), '#f0932e', [-.1, 1.1, .05], [Math.PI / 2, 0, 0])] : [tint(new THREE.ConeGeometry(.34, 1.05, 12), '#d9a055', [0, .52, 0], [Math.PI, 0, 0]), tint(new THREE.SphereGeometry(.38, 14, 9), '#fff4df', [0, 1.15, 0]), tint(new THREE.SphereGeometry(.31, 12, 8), '#ff8fb0', [.03, 1.55, 0]), tint(new THREE.SphereGeometry(.08, 8, 6), '#c4202b', [.03, 1.88, 0])]), lack()); e.position.set(.62, 1.25, 0); e.castShadow = true; g.add(e); g.userData.eis = e; return g;
}
let W; const wagen = () => W ??= trocken(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, side: THREE.DoubleSide }));
/** Fahrrad, Front nach -z */
export function baueRad() {
  const l = [], rohr = (a, b, r = .024, c = '#e8482f') => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), q = tint(cyl(r, r, d.length(), 6), c); q.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); q.translate(...A.add(B).multiplyScalar(.5).toArray()); l.push(q); };
  for (const z of [-.55, .52]) { l.push(tint(new THREE.TorusGeometry(.33, .028, 6, 20), '#17181a', [0, .35, z], [0, Math.PI / 2, 0]), tint(cyl(.045, .045, .1, 8), '#c9ced2', [0, .35, z], [0, 0, Math.PI / 2])); for (let i = 0; i < 4; i++) { const w = i * Math.PI / 4; rohr([0, .35 + Math.cos(w) * .32, z + Math.sin(w) * .32], [0, .35 - Math.cos(w) * .32, z - Math.sin(w) * .32], .006, '#c9ced2'); } }
  rohr([0, .35, .52], [0, .3, .05]); rohr([0, .3, .05], [0, .78, .2]); rohr([0, .35, .52], [0, .78, .2]); rohr([0, .3, .05], [0, .8, -.38]); rohr([0, .78, .18], [0, .85, -.36]); rohr([0, .35, -.55], [0, 1.02, -.36], .024, '#c9ced2'); rohr([-.27, 1.04, -.3], [.27, 1.04, -.3], .02, '#23262a'); rohr([0, .78, .2], [0, .9, .24], .018, '#c9ced2'); l.push(tint(box(.16, .06, .27), '#23262a', [0, .92, .24]), tint(box(.3, .22, .24), '#a9793f', [0, 1.0, -.62]), tint(box(.18, .1, .12), '#5a8f3c', [0, 1.14, -.62])); return join(l);
}

/** Kamera auf Augenhöhe vor das Motiv stellen und in das kleine Ziel zeichnen (ohne Pfeile, Ringe und Umrisse) */
const PW = 208, PH = 156;
function knips(g, s, o) {
  const { ctx } = g, R = ctx.renderer, rt = s.rt ??= new THREE.WebGLRenderTarget(PW, PH, { samples: 4, type: THREE.HalfFloatType }), cam = s.pc ??= new THREE.PerspectiveCamera(56, PW / PH, .2, 1500), dx = o.x - o.tx, dz = o.z - o.tz, l = Math.hypot(dx, dz) || 1; let q = 7.5; for (; q > 4; q -= .5) { const p = g.world.collideCircle(o.x + dx / l * q, o.z + dz / l * q, .4, o.y); if (!p.hit) break; }
  cam.position.set(o.x + dx / l * q, o.y + 2.5, o.z + dz / l * q); cam.lookAt(o.tx, o.y + Math.min(o.ty, 4.5), o.tz); const weg = [s.pfeil, s.zeichen.group, s.welle, s.schirmX, s.schar.geist, s.trupp.geist, s.halt?.ring, s.halt?.voll, ...(s.ziele ?? []).flatMap((z) => z ? [z.ring, z.voll] : [])].filter(Boolean).map((m) => [m, m.visible]), auto = R.shadowMap.autoUpdate, alt = R.getRenderTarget();
  try { for (const [m] of weg) m.visible = false; R.shadowMap.autoUpdate = false; R.setRenderTarget(rt); R.clear(); R.render(ctx.scene, cam); } finally { R.setRenderTarget(alt); R.shadowMap.autoUpdate = auto; for (const [m, v] of weg) m.visible = v; } return rt;
}
/** Beim ersten Blick quer durch die Stadt lädt die Grafikkarte Häuser und Farben nach, das stand sonst mitten im Spiel sekundenlang still. Deshalb im Dunkeln vor dem Start einmal alle Motive anschauen */
export async function probefotos(g, s, orte) {
  if (!(g.ctx.quality > 0)) return; const t = performance.now(), b = new Uint16Array(4), R = g.ctx.renderer;
  for (const o of orte) { try { knips(g, s, o); R.readRenderTargetPixels(s.rt, 0, 0, 1, 1, b); } catch (e) { console.warn('[reisegruppe] Probefoto', e); return; } await new Promise((f) => setTimeout(f)); if (performance.now() - t > 9000) break; }
}
/** rendert das Motiv mit der Gruppe wirklich aus Augenhöhe und klebt es als Sofortbild an den Rand. Das Auslesen wartet nicht auf die Grafikkarte: das Bild entwickelt sich, sobald es da ist */
export function polaroid(g, s, o) {
  const { ctx } = g, d = document.createElement('div'); d.className = 'rg-pol'; d.innerHTML = '<canvas></canvas><p></p><small></small>'; d.children[1].textContent = o.name; d.children[2].textContent = o.text; const c = d.children[0]; c.width = PW; c.height = PH; const x = c.getContext('2d'); x.fillStyle = ctx.quality > 0 ? '#4a4038' : '#9fb6bd'; x.fillRect(0, 0, PW, PH);
  s.el.fotos.append(d); while (s.el.fotos.childElementCount > 3) s.el.fotos.firstChild.remove(); if (!(ctx.quality > 0)) return;
  try { const b = new Uint16Array(PW * PH * 4); ctx.renderer.readRenderTargetPixelsAsync(knips(g, s, o), 0, 0, PW, PH, b).then(() => { entwickle(x, b); c.className = 'da'; }).catch((e) => console.warn('[reisegruppe] Polaroid', e)); } catch (e) { console.warn('[reisegruppe] Polaroid', e); }
}
/** Belichten wie ein Automat: Schnee und Sonne dürfen nicht ausfransen, deshalb richtet sich die Helligkeit nach den hellen Stellen. b sind Halbzahlen (16 Bit), H übersetzt sie */
let H; const LUT = new Uint8ClampedArray(65536);
export function belichtung(b) { H ??= Float32Array.from({ length: 65536 }, (_, i) => { const h = THREE.DataUtils.fromHalfFloat(i); return h > 0 ? Math.min(h, 60) : 0; }); const l = []; for (let i = 1; i < b.length; i += 28) l.push(H[b[i]]); l.sort((u, v) => u - v); return Math.min(1.35, .92 / Math.max(.2, l[l.length * .9 | 0])); }
function entwickle(x, b) {
  const e = belichtung(b); for (let i = 0; i <= 31744; i++) { const v = H[i] * e; LUT[i] = 255 * Math.min(1, (v / (1 + v * .22)) ** (1 / 2.2)); } const L = LUT; const im = x.createImageData(PW, PH); for (let j = 0; j < PH; j++) for (let i = 0; i < PW; i++) { const p = ((PH - 1 - j) * PW + i) * 4, k = (j * PW + i) * 4; im.data[k] = L[b[p]] * .98 + 6; im.data[k + 1] = L[b[p + 1]] * .97 + 3; im.data[k + 2] = L[b[p + 2]] * .9; im.data[k + 3] = 255; } x.putImageData(im, 0, 0);
}

/** Das Wegeraster braucht Möbel, Bäche und Bäume des ganzen Kastens. Die Systeme stellen deren Körper aber nur nah am Spieler hin, deshalb kommen sie hier kurz alle. Rückgabe: aufräumen() */
export async function hindernisse({ world, furniture: F, vegetation: V, landmarks: L }, [x0, z0, x1, z1]) {
  const l = [], geist = [], cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, r = Math.max(x1 - x0, z1 - z0) / 2;
  try {
    const orte = (L?.list ?? []).filter((e) => !e.built && !e.failed && e.x > x0 - e.radius && e.x < x1 + e.radius && e.z > z0 - e.radius && e.z < z1 + e.radius); if (orte.length && L.whenBuilt) await Promise.race([Promise.all(orte.map((e) => L.whenBuilt(e.id))), new Promise((f) => setTimeout(f, 8000))]); // gleich nach dem Laden fehlen noch Höfe und Kirchen
    if (F?.zellen && F._koerper && F.ready) {
      const t = performance.now(); while (!F.ready(cx, cz, r) && performance.now() - t < 5000) { F._weiter(24); await new Promise((f) => setTimeout(f)); } const tags = Object.create(F, { tag: { value: 1 } }); // der Markt steht um elf, auch wenn er gerade erst aufgebaut wird
      for (const Z of F.zellen.values()) { if (Z.x < x0 - 40 || Z.x > x1 + 40 || Z.z < z0 - 40 || Z.z > z1 + 40) continue; if (Z.nah) { for (const c of Z.nah.koerper) if (c.markt && c.ghost) { c.ghost = false; geist.push(c); } } else { const N = { koerper: [] }; F._koerper.call(tags, Z, N); l.push(...N.koerper); } }
    }
    if (V?.each && V.T && V.models) V.each(cx, cz, Math.hypot(x1 - x0, z1 - z0) / 2, (i) => { const T = V.T, m = V.models[T.v[i]]; if (m?.col && !V.cols?.has(i)) l.push(world.addCollider({ type: 'circle', x: T.x[i], z: T.z[i], r: Math.max(.12, Math.min(.65, m.col * T.sx[i])), y0: T.y[i] - 1, y1: T.y[i] + T.h[i] * .85, kind: 'tree' })); });
  } catch (e) { console.warn('[reisegruppe] Hindernisse', e); }
  return () => { for (const c of l) world.removeCollider(c); for (const c of geist) c.ghost = true; };
}

export const CSS = `
.els-marke{display:none!important}
.rg-pfeile,.rg-pop,.rg-fotos,.rg-blitz{position:absolute;inset:0;font:700 var(--ui,16px)/1.15 var(--schrift-text,system-ui,sans-serif)}
.rg-tag{position:absolute;left:0;top:0;display:flex;align-items:center;gap:.4em;padding:.22em .6em .22em .3em;border-radius:1.2em;background:rgb(12 34 33/.88);color:var(--papier,#f3ead6);white-space:nowrap;font-size:.86em;box-shadow:0 0 0 .12em var(--c),0 .2em .6em rgb(0 0 0/.35);will-change:transform}
.rg-tag em{font:800 1.12em/1 var(--schrift-plakat,sans-serif);font-style:normal;background:var(--c);color:#14110f;padding:.22em .45em;border-radius:1em}
.rg-tag.aus span{display:none}.rg-tag.aus{padding:.28em}.rg-zeiger{display:none}
.rg-tag.aus .rg-zeiger{display:block;position:absolute;left:50%;top:50%;width:0;height:0;transform:translate(-50%,-50%) rotate(var(--w)) translateX(2.15em);border-left:.62em solid var(--c);border-top:.45em solid transparent;border-bottom:.45em solid transparent}
.rg-tag.bus em{background:#f3ead6}.rg-tag.bus.los em{background:var(--c)}.rg-tag.bus.los{font-size:1.08em;animation:rg-puls .45s infinite alternate}
.rg-oben{position:absolute;left:50%;top:6.4em;transform:translateX(-50%);display:flex;align-items:baseline;gap:.7em;padding:.34em 1em .4em;border-radius:.3em;background:rgb(12 34 33/.93);color:#f8f0de;font:600 var(--ui,16px)/1.1 var(--schrift-text,system-ui,sans-serif);white-space:nowrap;box-shadow:0 0 0 .1em #d9a441,0 .25em .8em rgb(0 0 0/.4);opacity:0;transition:opacity .25s}.rg-oben.an{opacity:1;animation:rg-rein .3s cubic-bezier(.2,.9,.3,1.3)}.rg-oben b{font:800 1.55em/1 var(--schrift-plakat,sans-serif);color:#ffd76a}@keyframes rg-rein{from{translate:0 -1em;scale:.85}}
@media (max-width:760px){.rg-oben{flex-direction:column;align-items:center;gap:.2em;white-space:normal;text-align:center}}
.rg-tag.rad{animation:rg-puls .35s infinite alternate}@keyframes rg-puls{to{box-shadow:0 0 0 .34em var(--c),0 0 1.4em var(--c)}}
.rg-p{position:absolute;transform:translate(-50%,-50%);font-weight:800;font-size:1.05em;color:#fff;text-shadow:0 .08em 0 rgb(0 0 0/.55),0 0 .5em rgb(0 0 0/.5);animation:rg-hoch 1.25s cubic-bezier(.2,.9,.3,1) forwards;white-space:nowrap}
.rg-p.gross{font:900 3.4em/1 var(--schrift-plakat,sans-serif);-webkit-text-stroke:.03em #14110f}.rg-p.plus{font:800 1.7em/1 var(--schrift-plakat,sans-serif);color:#b9f28a}.rg-p.minus{font:900 3em/1 var(--schrift-plakat,sans-serif);color:#ff6a55;-webkit-text-stroke:.03em #14110f}.rg-p.knapp{font:800 1.9em/1 var(--schrift-plakat,sans-serif);color:#9fe6ff}.rg-p.eis{color:#ffc1d8;font-size:1.4em}
@keyframes rg-hoch{0%{opacity:0;transform:translate(-50%,-20%) scale(.4)}14%{opacity:1;transform:translate(-50%,-60%) scale(1.18)}26%{transform:translate(-50%,-70%) scale(1)}72%{opacity:1}100%{opacity:0;transform:translate(-50%,-230%) scale(.95)}}
.rg-blitz{background:#fff;opacity:0}.rg-blitz.an{animation:rg-blitz .45s ease-out}@keyframes rg-blitz{0%{opacity:.85}100%{opacity:0}}
.rg-pol{position:absolute;right:1.6em;bottom:1.6em;width:13.4em;padding:.55em .55em .6em;background:#fbf6ea;color:#2a241e;box-shadow:0 .4em 1.2em rgb(0 0 0/.42);transform:rotate(-4deg);animation:rg-pol 5.2s cubic-bezier(.2,.9,.3,1) forwards;font-size:.92em}
.rg-pol:nth-child(even){transform:rotate(3deg)}.rg-pol canvas{width:100%;display:block}.rg-pol canvas.da{animation:rg-ent 1.1s ease-out}.rg-pol p{margin:.5em .1em .15em;font:italic 700 1.02em/1.1 var(--schrift-buch,Georgia,serif)}.rg-pol small{display:block;font:500 .76em/1.25 var(--schrift-text,sans-serif);color:#5c5146}
@keyframes rg-ent{0%{filter:brightness(2.4) saturate(0) sepia(.6)}100%{filter:none}}
@keyframes rg-pol{0%{opacity:0;translate:16em 3em;scale:.7}9%{opacity:1;translate:0 0;scale:1}88%{opacity:1;translate:0 0}100%{opacity:0;translate:12em 2em}}
.rg-balken{position:absolute;left:50%;bottom:1.4em;transform:translateX(-50%);display:flex;gap:.8em;font:700 var(--ui,16px)/1 var(--schrift-text,sans-serif);color:var(--papier,#f3ead6)}
.rg-b{position:relative;width:11.5em;height:2em;border-radius:.25em;overflow:hidden;background:rgb(12 34 33/.82);box-shadow:inset 0 0 0 .08em rgb(243 234 214/.28),0 .2em .7em rgb(0 0 0/.35)}
.rg-b i{position:absolute;inset:0;transform-origin:left;transform:scaleX(var(--v,1));background:linear-gradient(#5f9f8e,#3d7f70)}.rg-b[data-k=pfiff] i{background:linear-gradient(#e6b352,#bd862b);opacity:.6}.rg-b.voll i{opacity:1}.rg-b.leer i{background:linear-gradient(#d2604d,#a93a2b)}
.rg-b span{position:relative;display:flex;align-items:center;justify-content:space-between;height:100%;padding:0 .7em;text-shadow:0 .06em .15em rgb(0 0 0/.7)}.rg-b kbd{font:800 .74em/1 var(--schrift-plakat,sans-serif);background:#f3ead6;color:#14110f;padding:.28em .5em;border-radius:.25em;text-shadow:none}
`;
