// Bildschirm und Feuerwerk für die großen Coups (GTA-artige Missionen): Leben, Balken, Sterne, Treffer, Aktnamen, „Erledigt“, „Mission erfüllt“, Leuchtspuren, Explosionen, Raketen, Seil.
// Benutzt wird das alles über K (werk.js). Aussehen: bild.css (Klassen „co-“, Farben und Schriften aus ui.css).
import './bild.css';
import * as THREE from 'three';
import { t } from '../../core/i18n.js';
const { sin, cos, atan2, hypot, min, max, random, PI } = Math, rr = (a, b) => a + random() * (b - a), klemm = (v, a, b) => v < a ? a : v > b ? b : v;
const el = (html) => { const d = document.createElement('template'); d.innerHTML = html.trim(); return d.content.firstElementChild; }, esc = (x) => String(x ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const STERN = '<svg viewBox="0 0 24 24"><path d="M12 1.600l3.200 6.900 7.500.9-5.600 5.100 1.500 7.400L12 18.200l-6.600 3.700 1.500-7.400L1.300 9.400l7.500-.9z"/></svg>', zeit = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Alles aus DOM. Räumt sich mit weg() ab */
export class Anzeige {
  constructor(ctx) {
    this.ctx = ctx; const r = this.root = el('<div class="co"><div class="co-saeule"></div><div class="co-sterne" hidden></div><div class="co-pfeile"></div><div class="co-akt" hidden></div><div class="co-rot"></div></div>'), q = (c) => r.querySelector(c); ctx.ui.root.append(r); this.e = { saeule: q('.co-saeule'), sterne: q('.co-sterne'), pfeile: q('.co-pfeile'), akt: q('.co-akt'), rot: q('.co-rot') }; this.b = new Map(); this.st = 0; this.rot = 0; this.pf = []; this.uhren = [];
  }
  /** Balken über der Karte: balken('leben', { name, wert 0..1, farbe, warn }) | null entfernt ihn */
  balken(id, o) {
    let b = this.b.get(id); if (!o) { b?.remove(); this.b.delete(id); return; } if (!b) { b = el('<div class="co-balken"><span></span><div><i class="weiss"></i><i class="ist"></i></div></div>'); this.b.set(id, b); this.e.saeule.append(b); b.alt = 1; }
    const n = t(o.name ?? ''), w = klemm(o.wert ?? 0, 0, 1); if (b.n !== n) { b.n = n; b.firstElementChild.textContent = n; } if (b.w !== w) { b.w = w; b.querySelector('.ist').style.transform = `scaleX(${w.toFixed(3)})`; b.querySelector('.weiss').style.transform = `scaleX(${w.toFixed(3)})`; } if (o.farbe && b.f !== o.farbe) { b.f = o.farbe; b.style.setProperty('--f', o.farbe); } const e = o.warn ?? w < .28; if (e !== b.e) { b.e = e; b.classList.toggle('eng', e); }
  }
  /** Fahndungssterne 0..5; blinkt = man ist fast entwischt */
  sterne(n, blinkt = false) { const s = this.e.sterne; if (n === this.st && blinkt === this.bl) return; const mehr = n > this.st; this.st = n; this.bl = blinkt; s.hidden = !n; s.classList.toggle('blinkt', blinkt); s.innerHTML = Array.from({ length: 5 }, (_, i) => `<b class="${i < 5 - n ? '' : 'an'}">${STERN}</b>`).join(''); if (mehr) s.animate([{ transform: 'scale(1.5)' }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.9,.3,1.2)' }); }
  /** Treffer aus Richtung w (rad, 0 = von vorn, positiv = links) */
  treffer(w, k = 1) { this.rot = min(1, this.rot + .35 * k); const p = el('<i></i>'); p.style.transform = `rotate(${(-w * 180 / PI).toFixed(0)}deg)`; this.e.pfeile.append(p); p.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 900, easing: 'ease-in' }).onfinish = () => p.remove(); }
  /** Name des Akts unten rechts, wie auf einem Filmplakat */
  akt(nr, titel, unter = '') { const a = this.e.akt; a.innerHTML = `<small>${esc(t(nr))}</small><b>${esc(t(titel))}</b>${unter ? `<em>${esc(t(unter))}</em>` : ''}`; a.hidden = false; a.getAnimations().forEach((x) => x.cancel()); a.animate([{ opacity: 0, transform: 'translateX(2.5em)' }, { opacity: 1, transform: 'none', offset: .1 }, { opacity: 1, transform: 'none', offset: .86 }, { opacity: 0, transform: 'translateX(-.6em)' }], { duration: 4600, easing: 'ease-out' }).onfinish = () => { a.hidden = true; }; }
  /** kurzes Lob in der Mitte: „Sauber getroffen +50“ */
  lob(text, punkte) { const p = el(`<div class="co-lob"><b>${esc(t(text))}</b>${punkte ? `<span>+${punkte}</span>` : ''}</div>`); this.root.querySelector('.co-lob')?.remove(); this.root.append(p); p.animate([{ opacity: 0, transform: 'translate(-50%,.6em) scale(.8)' }, { opacity: 1, transform: 'translate(-50%,0) scale(1.06)', offset: .12 }, { opacity: 1, transform: 'translate(-50%,0)', offset: .75 }, { opacity: 0, transform: 'translate(-50%,-.8em)' }], 1500).onfinish = () => p.remove(); }
  /** Das große Wort beim Scheitern („ERLEDIGT“, „VERHAFTET“). Das Bild wird grau, die Zeit zäh */
  aus(wort, text) { const c = this.ctx.canvas; c.style.transition = 'filter .5s'; c.style.filter = 'grayscale(.92) contrast(1.12) brightness(.8)'; const a = this.wort = el(`<div class="co-aus"><b>${esc(t(wort))}</b><p>${esc(t(text ?? ''))}</p></div>`); this.root.append(a); a.animate([{ opacity: 0 }, { opacity: 1 }], 260); a.firstElementChild.animate([{ letterSpacing: '.3em', transform: 'scale(1.35)' }, { letterSpacing: '.04em', transform: 'none' }], { duration: 700, easing: 'cubic-bezier(.1,.8,.2,1)' }); }
  klar() { const c = this.ctx.canvas; c.style.filter = ''; this.wort?.remove(); this.wort = null; this.rot = 0; this.e.rot.style.opacity = 0; this.e.pfeile.replaceChildren(); }
  /** Endkarte. z: { titel, medaille: 'gold'|'silber'|'bronze', punkte (0..100), zeit, neu, geld, zeilen: [{ name, wert, soll, ok }] } -> Promise 'stadt' | 'nochmal' */
  ende(z) {
    const { ui, input } = this.ctx, W = { gold: 'Gold', silber: 'Silber', bronze: 'Bronze' }; input.unlock?.();
    const n = el(`<div class="co-ende ${z.medaille}"><small>${esc(t(z.titel))}</small><h2>Mission erfüllt</h2><div class="kopf"><b class="medaille"><i>${STERN}</i>${W[z.medaille]}</b><b class="ziffern">${z.punkte} %</b><b class="ziffern">${zeit(z.zeit)}</b></div><ul>${z.zeilen.map((q) => `<li class="${q.ok ? 'ok' : ''}"><i>${q.ok ? '<svg viewBox="0 0 24 24"><path d="M4 12.500l5.500 5.500L20 6.500"/></svg>' : ''}</i><span>${esc(t(q.name))}</span><b>${esc(t(q.wert))}</b><em>${esc(t(q.soll ?? ''))}</em></li>`).join('')}</ul><p>${z.neu ? '<b>Neuer Bestwert.</b> ' : ''}${z.geld ? `+ ${z.geld} €` : ''}${z.praemie ? `, davon ${z.praemie} € für geschaffte Ziele` : ''}</p><div class="knoepfe"><button class="knopf rot" data-v="ok">Weiter</button><button class="knopf" data-n>Noch mal von vorn</button></div></div>`);
    return new Promise((res) => { const zu = ui.panel(n, { modal: true, eigen: true, onEsc: () => ab('stadt'), cls: 'co-modal' }), ab = (v) => { zu(); res(v); }; this.endeZu = () => ab('stadt'); n.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) ab('n' in b.dataset ? 'nochmal' : 'stadt'); }); [...n.querySelectorAll('li')].forEach((li, i) => li.animate([{ opacity: 0, transform: 'translateX(-1.4em)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: 700 + i * 170, fill: 'backwards', easing: 'ease-out' })); this.ctx.audio?.play?.('fanfare', { vol: .8 }); });
  }
  update(dt, leben = 1) { this.rot = max(0, this.rot - dt * .9); const r = max(this.rot, leben < .35 ? (.35 - leben) * 1.7 + .1 * sin(performance.now() / 160) : 0), s = klemm(r, 0, 1).toFixed(2); if (s !== this.rs) { this.rs = s; this.e.rot.style.opacity = s; } }
  weg() { this.klar(); this.endeZu?.(); this.root.remove(); }
}

const Y = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3(), B = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), NULL = new THREE.Matrix4().makeScale(0, 0, 0), C = new THREE.Color();
const RAKETE = ['#ff5a3c', '#58d06b', '#ffd45a', '#6fb4ff', '#ff7ad9'];
/** Leuchtspuren, Explosionen, Raketen, Seile. Zwei Zeichenaufrufe, der Rest läuft über ctx.vehicles.fx */
export class Feuer {
  constructor(ctx) {
    this.ctx = ctx; this.n = 64; const m = new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }); this.netz = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 5, 1), m, this.n); this.netz.frustumCulled = false; this.netz.name = 'coup-spuren'; for (let i = 0; i < this.n; i++) { this.netz.setMatrixAt(i, NULL); this.netz.setColorAt(i, C.set('#fff')); } this.netz.renderOrder = 7; ctx.scene.add(this.netz);
    this.sp = []; this.frei = Array.from({ length: this.n }, (_, i) => i); this.ra = []; this.seile = new Set(); this.seilM = new THREE.MeshStandardMaterial({ color: '#c9b48a', roughness: .9 });
  }
  get fx() { return this.ctx.vehicles.fx; }
  #stab(i, a, b, r) { S.subVectors(b, a); const l = S.length() || .01; Q.setFromUnitVectors(Y, S.divideScalar(l)); M.compose(A.addVectors(a, b).multiplyScalar(.5), Q, S.set(r, l, r)); this.netz.setMatrixAt(i, M); this.netz.instanceMatrix.needsUpdate = true; }
  /** Leuchtspur von a nach b, {farbe, v m/s, dick}; dazu Mündungsfeuer bei a */
  spur(a, b, { farbe = '#ffc46a', v = 230, dick = .013, blitz = true } = {}) { const i = this.frei.pop(); if (blitz) this.blitz(a); if (i == null) return; this.netz.setColorAt(i, C.set(farbe).multiplyScalar(2.4)); this.netz.instanceColor.needsUpdate = true; const l = hypot(b.x - a.x, b.y - a.y, b.z - a.z); this.sp.push({ i, a: new THREE.Vector3().copy(a), b: new THREE.Vector3().copy(b), l, t: 0, v, dick }); }
  blitz(p, k = 1) { for (let i = 0; i < 3; i++) this.fx?.puff({ x: p.x, y: p.y, z: p.z, vx: rr(-1, 1), vy: rr(-.4, 1), vz: rr(-1, 1), life: .07, s0: .24 * k, s1: .1 * k, color: '#ffb347', a: 1, add: true, glow: 6 }); this.fx?.puff({ x: p.x, y: p.y, z: p.z, vy: .5, life: .6, s0: .08, s1: .5 * k, color: '#cfcac2', a: .22 }); }
  /** Explosion der Größe gr (1 = Auto). leise: kein Ton. Rückstoß aufs Kamerabild je nach Entfernung */
  knall(p, gr = 1, { farbe = null, leise = false } = {}) {
    const f = this.fx, { audio, cam, camera } = this.ctx; if (f) {
      for (let i = 0; i < 9; i++) f.puff({ x: p.x + rr(-.7, .7) * gr, y: p.y + rr(.1, 1) * gr, z: p.z + rr(-.7, .7) * gr, vx: rr(-5, 5) * gr, vy: rr(1, 6) * gr, vz: rr(-5, 5) * gr, life: rr(.3, .62), s0: 1.3 * gr, s1: rr(3, 5) * gr, color: farbe ?? (i % 3 ? '#ff8a2a' : '#ffe09a'), a: .95, add: true, glow: 3.2, drag: 3 });
      for (let i = 0; i < 12; i++) f.puff({ x: p.x + rr(-1, 1) * gr, y: p.y + rr(.4, 1.8) * gr, z: p.z + rr(-1, 1) * gr, vx: rr(-3, 3) * gr, vy: rr(1.5, 5) * gr, vz: rr(-3, 3) * gr, life: rr(1.6, 3.2), s0: .9 * gr, s1: rr(4, 7) * gr, color: i % 2 ? '#2d2a28' : '#55504b', a: .6, drag: 1.3 }); f.sparks(p.x, p.y + .5 * gr, p.z, 0, 0, 26, 11 * gr); f.debris(p.x, p.y + .4, p.z, 14, '#2a2c2e', 9 * gr); }
    if (!leise) audio?.play?.('boom', { pos: p, vol: min(1, .7 + gr * .3) }); const d = camera.position.distanceTo(A.set(p.x, p.y, p.z)); if (d < 90) cam?.shake?.(klemm(1.3 * gr * (1 - d / 90), .05, 1.2));
  }
  /** Silvesterrakete zerplatzt bunt */
  bunt(p, gr = 1, farbe = RAKETE[random() * 5 | 0], leise = false) { const f = this.fx; if (f) for (let i = 0, n = 46 * min(1.4, gr) | 0; i < n; i++) { const a = rr(0, 6.283), h = Math.acos(rr(-1, 1)), v = rr(7, 11) * gr; f.puff({ x: p.x, y: p.y, z: p.z, vx: sin(h) * cos(a) * v, vy: cos(h) * v, vz: sin(h) * sin(a) * v, life: rr(.7, 1.4), s0: .3 * gr, s1: .06, color: i % 5 ? farbe : '#fff3cf', a: 1, add: true, glow: 4, g: 3.2, drag: 1.5 }); } if (!leise) this.ctx.audio?.play?.('firework', { pos: p, vol: .9 }); const d = this.ctx.camera.position.distanceTo(A.set(p.x, p.y, p.z)); if (d < 40) this.ctx.cam?.shake?.(.7 * (1 - d / 40)); }
  /** Rakete: { von, ziel: () => {x,y,z} | Punkt, v = 42 m/s, wende = 1.1 rad/s (Nachlauf), dauer = 4 s, r = 3 (Zündabstand), farbe, bei(treffer: bool, p), stoert(p) => bool } -> { p, aus } */
  rakete(o) { const z = typeof o.ziel === 'function' ? o.ziel : () => o.ziel, p = new THREE.Vector3().copy(o.von), q = z(), d = new THREE.Vector3(q.x - p.x, q.y - p.y, q.z - p.z).normalize(); if (o.streu) d.set(d.x + rr(-1, 1) * o.streu, d.y + rr(-.6, 1) * o.streu, d.z + rr(-1, 1) * o.streu).normalize(); const r = { o, z, p, d, t: 0, v: o.v ?? 42, farbe: o.farbe ?? RAKETE[random() * 5 | 0], aus: false }; this.ra.push(r); this.ctx.audio?.play?.('whoosh', { pos: p, vol: .7, rate: 1.4 }); return r; }
  /** Seil aus 12 Stücken: { setze(a, b, durchhang m), weg() } */
  seil(dick = .035) { const n = 12, m = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 5, 1), this.seilM, n); m.frustumCulled = false; m.castShadow = false; this.ctx.scene.add(m); const P = Array.from({ length: n + 1 }, () => new THREE.Vector3()), s = { setze: (a, b, hang = 0) => { for (let i = 0; i <= n; i++) { const k = i / n; P[i].lerpVectors(a, b, k); P[i].y -= hang * 4 * k * (1 - k); } for (let i = 0; i < n; i++) { S.subVectors(P[i + 1], P[i]); const l = S.length() || .01; Q.setFromUnitVectors(Y, S.divideScalar(l)); M.compose(A.addVectors(P[i], P[i + 1]).multiplyScalar(.5), Q, S.set(dick, l * 1.02, dick)); m.setMatrixAt(i, M); } m.instanceMatrix.needsUpdate = true; m.visible = true; }, sicht: (v) => { m.visible = v; }, weg: () => { m.removeFromParent(); m.geometry.dispose(); m.dispose(); this.seile.delete(s); } }; this.seile.add(s); return s; }
  update(dt) {
    for (let k = this.sp.length - 1; k >= 0; k--) { const s = this.sp[k]; s.t += dt * s.v; const l = min(9, s.l * .5); if (s.t - l > s.l) { this.netz.setMatrixAt(s.i, NULL); this.netz.instanceMatrix.needsUpdate = true; this.frei.push(s.i); this.sp.splice(k, 1); continue; } const a = klemm((s.t - l) / s.l, 0, 1), b = klemm(s.t / s.l, 0, 1); this.#stab(s.i, B.lerpVectors(s.a, s.b, a).clone(), new THREE.Vector3().lerpVectors(s.a, s.b, max(b, a + .001)), s.dick); }
    for (let k = this.ra.length - 1; k >= 0; k--) {
      const r = this.ra[k], { o, p, d } = r; if (!r.aus) { r.t += dt; const q = r.z(); if (q) { S.set(q.x - p.x, q.y - p.y, q.z - p.z); const l = S.length(); if (l < (o.r ?? 3)) { r.aus = true; this.bunt(p, o.gr ?? 1, r.farbe); o.bei?.(true, p); } else if (o.wende !== 0) { S.divideScalar(l); const w = d.angleTo(S), u = min(1, (o.wende ?? 1.1) * dt / (w || 1)); d.lerp(S, u).normalize(); } } }
      if (!r.aus) { p.addScaledVector(d, r.v * dt); const f = this.fx; for (let i = 0; i < 2; i++) f?.puff({ x: p.x - d.x * i * .4, y: p.y - d.y * i * .4, z: p.z - d.z * i * .4, vx: -d.x * 6 + rr(-1, 1), vy: -d.y * 6 + rr(-1, 1), vz: -d.z * 6 + rr(-1, 1), life: rr(.2, .5), s0: .26, s1: .05, color: i ? r.farbe : '#ffe9b0', a: 1, add: true, glow: 4, g: 2 }); if ((r.q = !r.q)) f?.puff({ x: p.x, y: p.y, z: p.z, life: 1.3, s0: .15, s1: .9, color: '#d9d5cd', a: .28 }); if (r.t > (o.dauer ?? 4) || o.stoert?.(p) || p.y < this.ctx.world.height(p.x, p.z) + .2) { r.aus = true; this.bunt(p, o.gr ?? 1, r.farbe); o.bei?.(false, p); } }
      if (r.aus) this.ra.splice(k, 1);
    }
  }
  weg() { for (const s of [...this.seile]) s.weg(); this.netz.removeFromParent(); this.netz.geometry.dispose(); this.netz.material.dispose(); this.netz.dispose(); this.seilM.dispose(); this.ra.length = this.sp.length = 0; }
}
