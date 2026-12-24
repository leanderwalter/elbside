// Werkzeug für Wikingerschach und Boule: weiche Kamera, Partikel, hochspringende Zahlen, Sprechblasen, Kraftbogen, Zeitlupe. const K = makeKit(g); K.frame(dt) einmal je Bild nach der Physik.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mat } from '../../gfx/materials.js';
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
export const ease = (t) => (t = clamp(t, 0, 1), t * t * (3 - 2 * t)), out3 = (t) => 1 - (1 - clamp(t, 0, 1)) ** 3, TAU = Math.PI * 2;
/** Beutel ohne Wiederholung: const f = bag(rnd, [a, b, c]); f() */
export function bag(rnd, list) { let l = []; return () => { if (!l.length) { l = [...list]; for (let i = l.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [l[i], l[j]] = [l[j], l[i]]; } } return l.pop(); }; }

const ICON = { klotz: 'M-4.500-8h9v16h-9z', hut: 'M-12 1c0-7 6-9 12-9s12 2 12 7c0 3-4 3.500-4 3.500v4.500h-16v-4.500s-4 0-4-1.500z', sau: 'M0-7a7 7 0 1 0 .01 0z', ziel: 'M0-9a9 9 0 1 0 .01 0zM0-4.500a4.500 4.500 0 1 1-.01 0z' };
const CSS = `
.kb{position:absolute;inset:0;overflow:hidden;pointer-events:none;color:var(--papier,#f3ead6);font:600 16px/1.25 var(--schrift-text,"Avenir Next",sans-serif)}
.kb>*{position:absolute}
.kb-pop{left:0;top:0;white-space:nowrap;font-family:var(--schrift-plakat,sans-serif);font-weight:800;letter-spacing:.01em;text-shadow:0 .06em 0 #14110f99,0 .1em .4em #14110f99;will-change:transform,opacity}
.kb-bub{left:0;top:0;max-width:19em;background:var(--papier,#f3ead6);color:var(--tinte,#14110f);padding:.5em .85em .6em;border-radius:.3em;font-size:17px;line-height:1.27;font-weight:600;box-shadow:0 .3em 1.1em #14110f66,inset 0 0 0 .06em #14110f33;opacity:0;transition:opacity .14s;will-change:transform}
.kb-bub b{display:block;font:800 .72em/1.2 var(--schrift-plakat,sans-serif);letter-spacing:.08em;text-transform:uppercase;color:var(--siegel,#b5392b)}
.kb-bub i{position:absolute;left:50%;bottom:-6px;width:14px;height:14px;margin-left:-7px;background:var(--papier,#f3ead6);transform:rotate(45deg)}
.kb-hint{left:50%;bottom:12px;transform:translateX(-50%);background:rgb(12 38 37/.88);box-shadow:inset 0 0 0 .07em rgb(243 234 214/.2);padding:.5em 1em;border-radius:.2em;font-size:16px;white-space:nowrap;opacity:0;transition:opacity .2s}
.kb-hint kbd{display:inline-block;background:var(--papier,#f3ead6);color:var(--tinte,#14110f);border-radius:.18em;padding:0 .5em;margin:0 .25em;font:800 .92em/1.5 var(--schrift-plakat,sans-serif)}
.kb-big{left:50%;top:27%;transform:translate(-50%,-50%);text-align:center;font:800 58px/1.02 var(--schrift-plakat,sans-serif);text-shadow:0 .05em 0 #14110faa,0 .06em .5em #14110fcc;opacity:0;white-space:nowrap}
.kb-big small{display:block;font:600 21px/1.3 var(--schrift-text,sans-serif);margin-top:.4em;text-shadow:0 1px 3px #14110f,0 0 14px #14110faa}
.kb-bars{left:0;right:0;height:9%;background:#0f0d0b;transition:transform .35s}
@media (max-width:700px){.kb-big{font-size:36px;white-space:normal;width:90%}.kb-big small{font-size:16px}.kb-hint{white-space:normal;width:88%;text-align:center;bottom:10px;font-size:14px}.kb-bub{max-width:14em;font-size:14px}}
`;

export function makeKit(g, extra = '') {
  const { THREE, ctx } = g, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
  const root = document.createElement('div'); root.className = 'kb'; g.html('').append(root); const st = document.createElement('style'); st.textContent = CSS + extra; root.append(st);
  const mk = (cls, html = '') => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; root.append(d); return d; }, tmp = V(), tmp2 = V();
  const K = { V, root, mk, slowT: 0, slowS: 1 };

  // --- Kamera: weiche Fahrt zwischen Einstellungen, dazu Wackeln ---
  const c = K.cam = { pos: V(0, 5, 0), look: V(), P: V(0, 5, 0), L: V(), fov: 45, F: 45, k: 5, sh: 0, init: false, roll: 0 };
  /** Einstellung ansteuern; k = Zügigkeit (groß = schneller), cut = harter Schnitt */
  K.view = (p, l, { fov = 45, k = 5, cut = false } = {}) => { c.P.copy(p); c.L.copy(l); c.F = fov; c.k = k; if (cut || !c.init) { c.pos.copy(p); c.look.copy(l); c.fov = fov; c.init = true; } };
  K.shake = (a) => { c.sh = Math.min(1, Math.max(c.sh, a)); };
  K.useCam = () => g.camera((cam, dt) => {
    const r = ctx.time.real || dt; if (ctx.paused) dt = 0; const d = ctx.paused ? 0 : r; c.pos.x = damp(c.pos.x, c.P.x, c.k, d); c.pos.y = damp(c.pos.y, c.P.y, c.k, d); c.pos.z = damp(c.pos.z, c.P.z, c.k, d); c.look.x = damp(c.look.x, c.L.x, c.k * 1.25, d); c.look.y = damp(c.look.y, c.L.y, c.k * 1.25, d); c.look.z = damp(c.look.z, c.L.z, c.k * 1.25, d); c.fov = damp(c.fov, c.F, c.k, d);
    c.sh = Math.max(0, c.sh - d * 2.2); const s = c.sh * c.sh * .12, t = performance.now() / 1000; cam.position.set(c.pos.x + Math.sin(t * 47) * s, c.pos.y + Math.sin(t * 61 + 1) * s, c.pos.z + Math.sin(t * 53 + 2) * s); cam.lookAt(c.look); const f = c.fov * (innerWidth < innerHeight ? 1.35 : 1); if (Math.abs(cam.fov - f) > .01) { cam.fov = f; cam.updateProjectionMatrix(); } cam.updateMatrixWorld(); overlay(d);
  });
  g.off.push(() => { ctx.camera.fov = ctx.settings.fov; ctx.camera.updateProjectionMatrix(); ctx.time.scale = 1; ctx.ui.show?.('kb'); });
  K.project = (v, o = {}) => { tmp2.copy(v).project(ctx.camera); o.x = (tmp2.x * .5 + .5) * innerWidth; o.y = (-tmp2.y * .5 + .5) * innerHeight; o.ok = tmp2.z < 1; return o; };

  // --- Zeitlupe ---
  K.slow = (scale, sec) => { K.slowS = scale; K.slowT = Math.max(K.slowT, sec); };

  // --- Zahlen und Sprechblasen ---
  const pops = [], bubs = new Map(), pr = {};
  K.pop = (text, pos, { color = '#ffe08a', size = 34, ms = 1100, rise = 90 } = {}) => { const d = mk('kb-pop', text); d.style.color = color; d.style.fontSize = size + 'px'; pops.push({ d, p: V().copy(pos), t: 0, T: ms / 1000, rise }); if (pops.length > 14) pops.shift().d.remove(); };
  /** Sprechblase über einer Figur. who = {name, obj (Object3D, Füße) oder pos, h} */
  K.say = (who, text, sec = Math.max(1.8, text.length * .055 + .9)) => { let b = bubs.get(who); if (!b) { const d = mk('kb-bub'); b = { d, who, t: 0 }; bubs.set(who, b); } b.d.innerHTML = `<b>${who.name}</b>${text}<i></i>`; b.t = sec; b.d.style.opacity = 1; b.w = b.d.offsetWidth; b.h = b.d.offsetHeight; who.fig?.speak?.(sec * .7); for (const o of bubs.values()) if (o !== b) o.t = Math.min(o.t, .15); };
  K.hush = () => { for (const b of bubs.values()) b.t = Math.min(b.t, .01); };
  K.talking = () => [...bubs.values()].some((b) => b.t > 0);
  const hint = mk('kb-hint'), big = mk('kb-big'); let bigT = 0, bigD = 1, hintS = '';
  K.hint = (html) => { if (html === hintS) return; hintS = html ?? ''; if (html) hint.innerHTML = html; hint.style.opacity = html ? 1 : 0; };
  K.big = (text, sub = '', sec = 1.6, color = '#fff') => { big.innerHTML = text + (sub ? `<small>${sub}</small>` : ''); big.style.color = color; bigT = bigD = sec; };
  let bars = null; K.bars = (on) => { ctx.ui[on ? 'hide' : 'show']?.('kb'); /* die Balken schnitten sonst durch Karte und Anzeigetafel */ if (!bars) { if (!on) return; bars = [mk('kb-bars'), mk('kb-bars')]; bars[0].style.cssText = 'top:0;transform:translateY(-100%)'; bars[1].style.cssText = 'top:91%;transform:translateY(100%)'; bars[0].offsetHeight; } bars[0].style.transform = on ? 'none' : 'translateY(-100%)'; bars[1].style.transform = on ? 'none' : 'translateY(100%)'; };
  function overlay(d) {
    for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i]; p.t += d; const k = p.t / p.T; if (k >= 1) { p.d.remove(); pops.splice(i, 1); continue; } K.project(p.p, pr); const s = k < .15 ? .4 + k / .15 * .8 : 1.2 - Math.min(.2, (k - .15) * 2); p.d.style.transform = `translate(${pr.x.toFixed(1)}px,${(pr.y - out3(k) * p.rise).toFixed(1)}px) translate(-50%,-50%) scale(${s.toFixed(3)})`; p.d.style.opacity = pr.ok ? k > .7 ? (1 - k) / .3 : 1 : 0; }
    for (const b of bubs.values()) { if (b.t <= 0) continue; b.t -= d; if (b.t <= 0) { b.d.style.opacity = 0; continue; } const w = b.who; if (w.obj) { tmp.setFromMatrixPosition(w.obj.matrixWorld); tmp.y += w.h ?? 1.95; } else tmp.copy(w.pos); K.project(tmp, pr); const fern = !pr.ok || pr.x < -40 || pr.x > innerWidth + 40; if (fern) { pr.x = -999; pr.y = 160; } b.d.lastChild.style.display = fern ? 'none' : ''; const x = clamp(pr.x, b.w / 2 + 10, innerWidth - b.w / 2 - (innerWidth > 760 ? w.rand ?? 10 : 10)), y = clamp(pr.y - 12, b.h + 74, innerHeight * .72); b.d.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`; b.d.lastChild.style.marginLeft = clamp(pr.x - x, -b.w / 2 + 24, b.w / 2 - 24) - 8 + 'px'; }
    if (bigT > 0) { bigT -= d; const k = 1 - bigT / bigD; big.style.opacity = bigT <= 0 ? 0 : k > .8 ? (1 - k) / .2 : Math.min(1, k * 9); big.style.transform = `translate(-50%,-50%) scale(${(k < .12 ? 1.5 - k / .12 * .5 : 1).toFixed(3)})`; }
  }

  // --- Partikel: weicher Staub und kleine Krümel ---
  const N = 90, pos = new Float32Array(N * 3), col = new Float32Array(N * 4), pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('color', new THREE.BufferAttribute(col, 4));
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; { const x = cv.getContext('2d'), q = x.createRadialGradient(32, 32, 0, 32, 32, 31); q.addColorStop(0, '#fff'); q.addColorStop(.5, '#fff8'); q.addColorStop(1, '#fff0'); x.fillStyle = q; x.fillRect(0, 0, 64, 64); }
  const soft = K.soft = new THREE.CanvasTexture(cv), pm = new THREE.PointsMaterial({ size: .42, map: soft, vertexColors: true, transparent: true, depthWrite: false, sizeAttenuation: true }), pts = g.add(new THREE.Points(pg, pm)); pts.frustumCulled = false; pts.renderOrder = 3;
  const dust = Array.from({ length: N }, () => ({ l: 0 })); let di = 0; const cc = new THREE.Color();
  K.dust = (p, { n = 8, color = '#cbbf9d', v = .8, up = .6, life = .8, a = .5, r = .05 } = {}) => { cc.set(color); for (let i = 0; i < n; i++) { const d = dust[di], k = di; di = (di + 1) % N; const w = rnd(0, TAU), s = rnd(.3, 1) * v; d.l = d.L = life * rnd(.6, 1.2); d.a = a; d.vx = Math.cos(w) * s; d.vz = Math.sin(w) * s; d.vy = rnd(.2, 1) * up; pos[k * 3] = p.x + Math.cos(w) * r; pos[k * 3 + 1] = p.y + .04; pos[k * 3 + 2] = p.z + Math.sin(w) * r; col[k * 4] = cc.r; col[k * 4 + 1] = cc.g; col[k * 4 + 2] = cc.b; } };
  const M = 70, chipM = new THREE.MeshStandardMaterial({ roughness: .9 }), chips = g.add(new THREE.InstancedMesh(new THREE.BoxGeometry(.028, .012, .05), chipM, M)), CH = Array.from({ length: M }, () => ({ l: 0, p: V(), v: V(), e: new THREE.Euler(), w: V(), s: 1 })), Q = new THREE.Quaternion(), MX = new THREE.Matrix4(), S = V(); let ci = 0; chips.frustumCulled = false; chips.castShadow = false;
  for (let i = 0; i < M; i++) { chips.setMatrixAt(i, MX.makeScale(0, 0, 0)); chips.setColorAt(i, cc.set('#fff')); }
  K.chips = (p, { n = 10, colors = ['#c9a56e', '#8d6b3f'], v = 2, up = 2.4, life = .9, size = 1, floor = p.y } = {}) => { for (let i = 0; i < n; i++) { const o = CH[ci]; chips.setColorAt(ci, cc.set(colors[i % colors.length])); ci = (ci + 1) % M; o.l = o.L = life * rnd(.6, 1.3); o.p.set(p.x + rnd(-.04, .04), p.y + rnd(0, .06), p.z + rnd(-.04, .04)); const w = rnd(0, TAU), s = rnd(.2, 1) * v; o.v.set(Math.cos(w) * s, rnd(.3, 1) * up, Math.sin(w) * s); o.w.set(rnd(-14, 14), rnd(-14, 14), rnd(-14, 14)); o.s = size * rnd(.6, 1.4); o.f = floor; } chips.instanceColor.needsUpdate = true; };
  K.confetti = (p, n = 60) => K.chips(p, { n, colors: ['#e2574c', '#f1c34a', '#4a90c2', '#6fb35a', '#f6f1e4'], v: 2.8, up: 6.5, life: 2.6, size: 1.7, floor: g.y(p.x, p.z) });

  // --- je Bild, nach der Physik ---
  K.frame = (dt) => {
    const real = ctx.time.real; if (K.slowT > 0) { K.slowT -= real; ctx.time.scale = K.slowT > 0 ? K.slowS : 1; if (K.slowT <= 0) K.slowS = 1; }
    let live = false; for (let i = 0; i < N; i++) { const d = dust[i]; if (d.l <= 0) { col[i * 4 + 3] = 0; continue; } live = true; d.l -= dt; const f = Math.exp(-3 * dt); d.vx *= f; d.vz *= f; d.vy *= f; pos[i * 3] += d.vx * dt; pos[i * 3 + 1] += d.vy * dt; pos[i * 3 + 2] += d.vz * dt; col[i * 4 + 3] = d.a * clamp(d.l / d.L, 0, 1); }
    pts.visible = live; if (live) { pg.attributes.position.needsUpdate = true; pg.attributes.color.needsUpdate = true; }
    let any = false; for (let i = 0; i < M; i++) { const o = CH[i]; if (o.l <= 0) { if (o.on) { chips.setMatrixAt(i, MX.makeScale(0, 0, 0)); o.on = false; any = true; } continue; } any = o.on = true; o.l -= dt; o.v.y -= 9.8 * dt * (o.s > 1.3 ? .5 : 1); o.p.addScaledVector(o.v, dt); if (o.p.y < o.f + .01) { o.p.y = o.f + .01; o.v.set(o.v.x * .4, 0, o.v.z * .4); o.w.multiplyScalar(.3); } o.e.x += o.w.x * dt; o.e.y += o.w.y * dt; o.e.z += o.w.z * dt; const s = o.s * Math.min(1, o.l / o.L * 3); chips.setMatrixAt(i, MX.compose(o.p, Q.setFromEuler(o.e), S.set(s, s, s))); } if (any) chips.instanceMatrix.needsUpdate = true;
  };
  g.off.push(() => { soft.dispose(); pm.dispose(); chipM.dispose(); chips.dispose(); });

  // --- Arm der Spielfigur (hängt an der Kamera): {arm, fist}. Ursprung = Schulter, Faust bei y -0.67; in der Faust liegt der Griff entlang z ---
  K.arm = (color, rad = .036) => {
    const arm = new THREE.Group(), fist = new THREE.Group(), F = (geo) => { const q = geo.index ? geo.toNonIndexed() : geo; for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k); return q; }, join = (l) => mergeGeometries(l.map(F)), T = rad + .009, skin = mat('skin', { dry: true });
    const fing = [new RoundedBoxGeometry(.066, .026, .082, 3, .0125).rotateZ(-.18).translate(.004, T + .006, .004)]; for (let i = 0; i < 4; i++) { const q = .0102 - Math.abs(i - 1.3) * .0005; fing.push(new THREE.TorusGeometry(T, q, 8, 16, 3.9).rotateZ(2.35).translate(0, 0, -.031 + i * .0208), new THREE.SphereGeometry(q * 1.18, 8, 6).translate(-T * .7, T * .72, -.031 + i * .0208)); } fing.push(new THREE.TorusGeometry(T + .003, .0112, 8, 12, 1.9).rotateZ(-.75).rotateX(-.3).translate(0, .003, -.044)); // Handrücken, vier Finger mit Knöcheln, Daumen
    const hand = new THREE.Mesh(join(fing), skin), low = new THREE.Mesh(join([new THREE.CylinderGeometry(.052, .031, .36, 16, 1).translate(0, -.42, 0), new THREE.SphereGeometry(.0325, 12, 10).translate(0, -.602, 0)]), skin), sleeve = new THREE.Mesh(join([new THREE.CylinderGeometry(.088, .068, .26, 18).translate(0, -.15, 0), new THREE.TorusGeometry(.066, .008, 6, 20).rotateX(Math.PI / 2).translate(0, -.278, 0)]), mat('fabric', { color, dry: true }));
    fist.position.set(-.012, -.655 - rad * .4, -.012); fist.rotation.x = -.85; fist.add(hand); arm.add(low, sleeve, fist); arm.visible = false; ctx.camera.add(arm); g.off.push(() => { arm.removeFromParent(); for (const m of [hand, low, sleeve]) m.geometry.dispose(); }); return { arm, fist };
  };

  // --- Leinwand-Textur ---
  K.canvas = (w, h, draw, { srgb = true, repeat } = {}) => { const e = document.createElement('canvas'); e.width = w; e.height = h; draw(e.getContext('2d'), w, h); const x = new THREE.CanvasTexture(e); if (srgb) x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; if (repeat) { x.wrapS = x.wrapT = THREE.RepeatWrapping; x.repeat.set(...repeat); } g.off.push(() => x.dispose()); return x; };
  /** eigenes Material, wird am Ende entsorgt. trocken: im Winter bleibt kein Schnee darauf liegen (alles, was fliegt, rollt oder kippt) */
  K.mat = ({ trocken, ...o }, C = THREE.MeshStandardMaterial) => { const m = new C(o); if (trocken) m.defines = { ...m.defines, TROCKEN: '' }; g.off.push(() => m.dispose()); return m; };

  // --- Kraftbogen unten: K.gauge.set({p, marks:[{p, icon, on}], label}), K.gauge.show(bool) ---
  K.gauge = (() => {
    const W = 380, H = 104, R = 300, A = .6, d = mk('', `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="display:block;overflow:visible"></svg>`); d.style.cssText = `left:50%;bottom:50px;margin-left:${-W / 2}px;opacity:0;transition:opacity .15s;filter:drop-shadow(0 3px 5px #0006)`; const svg = d.firstChild, NS = 'http://www.w3.org/2000/svg', el = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); svg.append(e); return e; };
    const at = (p, r = R) => { const a = -A + 2 * A * p; return [W / 2 + Math.sin(a) * r, 24 + R - Math.cos(a) * r]; }, arc = (a, b) => { const [x, y] = at(a), [X, Y] = at(b); return `M${x} ${y}A${R} ${R} 0 0 1 ${X} ${Y}`; };
    el('path', { d: arc(0, 1), stroke: '#17140fcc', 'stroke-width': 20, fill: 'none', 'stroke-linecap': 'round' }); const zone = el('path', { stroke: '#8fd06a', 'stroke-width': 12, fill: 'none', opacity: .9 }), fill = el('path', { stroke: '#f3b53f', 'stroke-width': 8, fill: 'none', 'stroke-linecap': 'round' }), mk2 = el('g', {}), nd = el('circle', { r: 11, fill: '#fff', stroke: '#17140f', 'stroke-width': 3 }); let key = '';
    return { el: d, show(v) { d.style.opacity = v ? 1 : 0; }, set({ p, marks, zone: z }) {
      const k = JSON.stringify([marks, z]); if (k !== key) { key = k; mk2.innerHTML = ''; for (const m of marks) { const [x, y] = at(m.p, R - 13), [X, Y] = at(m.p, R + 13), [u, v] = at(m.p, R + 26); const l = document.createElementNS(NS, 'path'); l.setAttribute('d', `M${x} ${y}L${X} ${Y}`); l.setAttribute('stroke', m.color ?? '#fff'); l.setAttribute('stroke-width', m.on ? 4 : 2); mk2.append(l); const t = document.createElementNS(NS, 'path'); t.setAttribute('d', ICON[m.icon] ?? ICON.klotz); t.setAttribute('transform', `translate(${u} ${v - 1}) scale(${m.size ?? 1})`); t.setAttribute('fill', m.color ?? '#fff'); t.setAttribute('stroke', '#14110f'); t.setAttribute('stroke-width', 1.5); mk2.append(t); } if (z) { zone.setAttribute('d', arc(clamp(z[0], 0, 1), clamp(z[1], 0, 1))); zone.style.display = ''; } else zone.style.display = 'none'; }
      const [x, y] = at(clamp(p, 0, 1)); nd.setAttribute('cx', x.toFixed(1)); nd.setAttribute('cy', y.toFixed(1)); fill.setAttribute('d', arc(0, Math.max(.001, clamp(p, 0, 1)))); } };
  })();
  return K;
}
/** meldet die Bewegung „unterhand" bei den Figuren an: play('unterhand', {sw: {a}}), a = Armwinkel in rad, - hinten, + vorn */
export async function underhand() { const A = await import('../../life/people-anim.js').catch(() => null); if (A?.ANIM?.idle) A.ANIM.unterhand ??= { loop: 2, f(R, t, c) { swing(R, t, c, A); } }; }
function swing(R, t, c, A) {
  A.ANIM.idle.f(R, t, c); const a = c.o?.sw?.a ?? 0, f = clamp(a, -1.3, 1.5), l = clamp(-f, 0, 1), d = c.o?.tief ?? .06;
  try { R.hips(0, -d - l * d * .8, -f * .05, -.16 - f * .06, 0, 0); R.foot(-1, .1, 0, -.26, 0, .1); R.foot(1, .12, 0, .17, -.15, .25); R.rot(1, -.1 + f * .06, -l * .12); R.rot(2, -.05 + f * .06, -l * .1); R.rot(4, .22); R.arm(1, .2, 1.36 - d - l * d * .8 - Math.cos(f) * .485, -Math.sin(f) * .485 - .02, .4, -.4, 1, 0, -1); R.hand(1, .8); R.arm(-1, .32, .98, .1 + f * .12, .8, -.4, .4); } catch { /* andere Fassung der Figuren */ }
}
