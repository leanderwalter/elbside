// Minigolf: Ball mit Schatten und Schweif, Ziellinie, Schläger, Funken, Kraftbalken und Punktekarte.
import * as THREE from 'three';
import { DT, R, schlag, schritt } from './minigolf-physik.js';
const { min, max, sin, cos, hypot, PI, random } = Math, V = new THREE.Vector3(), W = new THREE.Vector3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), C = new THREE.Color(), NULL = new THREE.Matrix4().makeScale(0, 0, 0);

function scheibe() { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(0,0,0,.75)'); g.addColorStop(.45, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }

/** Der Ball lebt im Bahnkoordinatensystem (Kind der Bahngruppe) */
export class Kugel {
  constructor() {
    const g = new THREE.SphereGeometry(R, 28, 20), p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const x = p.getX(i) / R, y = p.getY(i) / R, z = p.getZ(i) / R, a = Math.atan2(z, x); C.set(Math.abs(y) < .2 ? '#d23a2d' : Math.abs(y) > .86 ? '#2f5f95' : Math.abs(Math.abs(y) - .3) < .06 ? '#fff' : (Math.floor(a / PI * 3 + 6) & 1) && Math.abs(y) < .6 ? '#ffe9ad' : '#fffdf4'); c.set([C.r, C.g, C.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    this.mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .28, emissive: '#fff', emissiveIntensity: .06 })); this.mesh.castShadow = true; this.tex = scheibe();
    this.schatten = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); this.schatten.renderOrder = 2;
    this.n = 34; this.schweif = new THREE.InstancedMesh(new THREE.SphereGeometry(R, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff6d8', transparent: true, opacity: .3, depthWrite: false }), this.n); this.schweif.frustumCulled = false; this.schweif.renderOrder = 3; this.weg = Array.from({ length: this.n }, () => ({ x: 0, y: 0, z: 0, k: 0 })); this.wi = 0; this.g = new THREE.Group(); this.g.add(this.mesh, this.schatten, this.schweif); this.q = this.mesh.quaternion; this.lx = this.lz = 0; this.platt = 1;
  }
  leeren() { for (const w of this.weg) w.k = 0; }
  setze(b, B, dt) {
    const m = this.mesh, dx = b.x - this.lx, dz = b.z - this.lz, d = hypot(dx, dz); if (d > 1e-5 && d < .6) { V.set(dz / d, 0, -dx / d); Q.setFromAxisAngle(V, d / R); this.q.premultiply(Q).normalize(); } this.lx = b.x; this.lz = b.z; m.position.set(b.x, b.y, b.z);
    const z = b.platt ? .16 : 1; this.platt += (z - this.platt) * min(1, dt * (b.platt ? 40 : 14)); if (this.platt < .97) { m.scale.set(1 + (1 - this.platt) * .75, this.platt, 1 + (1 - this.platt) * .75); m.position.y -= R * (1 - this.platt); if (b.platt) this.q.identity(); } else m.scale.setScalar(1);
    const h = b.imLoch || b.rohr ? null : B.hoehe(b.x, b.z, b.y + .02), a = h == null ? 9 : b.y - R - h; this.schatten.visible = a < 1.6; if (this.schatten.visible) { this.schatten.position.set(b.x, h + .004, b.z); const e = .012, gx = (B.hoehe(b.x + e, b.z, b.y + .05) - h) / e, gz = (B.hoehe(b.x, b.z + e, b.y + .05) - h) / e; if (Math.abs(gx) + Math.abs(gz) < 2) this.schatten.quaternion.setFromUnitVectors(UP, V.set(-gx, 1, -gz).normalize()); this.schatten.scale.setScalar(.19 + max(0, a) * .16); this.schatten.material.opacity = .85 / (1 + max(0, a) * 3); }
    const v = hypot(b.vx, b.vy, b.vz); this.t = (this.t ?? 0) + dt; if (this.t > .018) { this.t = 0; const w = this.weg[this.wi = (this.wi + 1) % this.n]; w.x = b.x; w.y = b.y; w.z = b.z; w.k = b.rohr || b.imLoch ? 0 : min(1, max(0, (v - 1.6) / 3)); }
    for (let i = 0; i < this.n; i++) { const w = this.weg[i]; w.k = max(0, w.k - dt * 2.1); if (w.k > .02) M.compose(V.set(w.x, w.y, w.z), Q.identity(), S.setScalar(.25 + .6 * w.k)); this.schweif.setMatrixAt(i, w.k > .02 ? M : NULL); } this.schweif.instanceMatrix.needsUpdate = true;
  }
  weg_() { this.tex.dispose(); for (const m of [this.mesh, this.schatten, this.schweif]) { m.geometry.dispose(); m.material.dispose(); } this.schweif.dispose(); }
}

/** Ziellinie: rechnet den Schlag ein kurzes Stück voraus und legt Punkte auf den Filz */
export class Ziellinie {
  constructor() { this.n = 26; this.m = new THREE.InstancedMesh(new THREE.CircleGeometry(.026, 14).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), this.n); this.m.frustumCulled = false; this.m.renderOrder = 4; const s = new THREE.Shape(); s.moveTo(-.07, 0); s.lineTo(0, .13); s.lineTo(.07, 0); s.lineTo(0, .035); this.pfeil = new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd35c', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); this.pfeil.renderOrder = 5; this.g = new THREE.Group(); this.g.add(this.m, this.pfeil); this.b = {}; this.pt = Array.from({ length: this.n }, () => [0, 0, 0]); for (let i = 0; i < this.n; i++) this.m.setColorAt(i, C.set('#fff')); }
  /** p: Kraft oder null (dann Vorschau mit mittlerer Kraft); weit: Länge in m */
  zeige(B, b, a, p, T, weit) {
    this.g.visible = true; const g = Object.assign(this.b, b, { ende: null, rohr: null, halt: 0, imLoch: false, los: null, platt: false }); schlag(g, a, p ?? .55); let s = 0, k = 0, next = .17, x = g.x, z = g.z; const step = weit / this.n;
    for (let i = 0; i < 900 && k < this.n; i++) { schritt(B, g, T + i * DT); const d = hypot(g.x - x, g.z - z); s += d; x = g.x; z = g.z; if (g.ende || g.rohr || g.halt || d < 1e-5) break; if (s >= next) { this.pt[k][0] = g.x; this.pt[k][1] = g.y - R + .006; this.pt[k++][2] = g.z; next += step; } } B.stelle(T);
    for (let i = 0; i < this.n; i++) { if (i < k) { const u = i / this.n, q = (1 - u) * (1 - u); M.compose(V.set(...this.pt[i]), Q.identity(), S.setScalar(.45 + .75 * q)); this.m.setMatrixAt(i, M); this.m.setColorAt(i, C.setHSL(.13 - .11 * (p ?? 0) , p == null ? 0 : .95, p == null ? 1 : .6)); } else this.m.setMatrixAt(i, NULL); } this.m.instanceMatrix.needsUpdate = true; this.m.instanceColor.needsUpdate = true;
    const l = .16 + .1 * (p ?? 0); this.pfeil.position.set(b.x - sin(a) * l, B.hoehe(b.x - sin(a) * l, b.z - cos(a) * l, b.y + .1) + .008, b.z - cos(a) * l); this.pfeil.rotation.y = a; this.pfeil.scale.setScalar(1 + .5 * (p ?? 0));
  }
  aus() { this.g.visible = false; }
  weg_() { for (const m of [this.m, this.pfeil]) { m.geometry.dispose(); m.material.dispose(); } this.m.dispose(); }
}

/** Schläger: hängt an einem Drehpunkt in Brusthöhe des Spielers und pendelt in Schlagrichtung */
export class Schlaeger {
  constructor() { const t = this.g = new THREE.Group(), m = (g, f, r = .4, me = .3) => { const q = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: f, roughness: r, metalness: me })); q.castShadow = true; t.add(q); return q; }; this.stiel = m(new THREE.CylinderGeometry(.009, .007, 1, 8).translate(0, -.5, 0), '#c9ced2', .3, .6); this.griff = m(new THREE.CylinderGeometry(.017, .013, .26, 10).translate(0, -.1, 0), '#1f2225', .9, 0); this.kopf = m(new THREE.BoxGeometry(.13, .055, .045), '#c23b30', .35, .2); this.sohle = m(new THREE.BoxGeometry(.132, .02, .046).translate(0, -.03, 0), '#e8e4da', .4, .1); }
  /** hand: Weltpunkt, kopf: Weltpunkt, h: Weltkurs des Schlags */
  setze(hand, kopf, h) { this.stiel.position.copy(hand); V.copy(hand).sub(kopf); const l = V.length(); this.stiel.scale.y = l; Q.setFromUnitVectors(UP, V.normalize()); this.stiel.quaternion.copy(Q); this.griff.position.copy(hand).addScaledVector(V, .06); this.griff.quaternion.copy(Q); this.kopf.position.copy(kopf); this.kopf.position.y += .012; this.kopf.rotation.y = h; this.sohle.position.copy(this.kopf.position); this.sohle.rotation.y = h; }
  weg_() { this.g.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); }
}

/** Funken, Spritzer, Konfetti: ein InstancedMesh für alles */
export class Funken {
  constructor(n = 260) { this.n = n; this.m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), n); this.m.frustumCulled = false; this.p = Array.from({ length: n }, () => ({ t: 0 })); this.i = 0; for (let i = 0; i < n; i++) { this.m.setMatrixAt(i, NULL); this.m.setColorAt(i, C.set('#fff')); } }
  stoss(x, y, z, n, farben, o = {}) { const v = o.v ?? 1.5; for (let i = 0; i < n; i++) { const q = this.p[this.i = (this.i + 1) % this.n], a = random() * PI * 2, e = random(); Object.assign(q, { x, y, z, vx: cos(a) * v * e + (o.dx ?? 0), vz: sin(a) * v * e + (o.dz ?? 0), vy: (o.hoch ?? 1.5) * (.4 + random()), t: (o.t ?? .7) * (.6 + .6 * random()), g: o.g ?? 6, s: (o.s ?? .02) * (.6 + random() * .8), k: o.konfetti ? 1 : 0, r: random() * 6, w: (random() - .5) * 12 }); q.T = q.t; this.m.setColorAt(this.i, C.set(farben[random() * farben.length | 0])); } this.m.instanceColor.needsUpdate = true; }
  lauf(dt) { let any = false; for (let i = 0; i < this.n; i++) { const q = this.p[i]; if (q.t <= 0) { if (q.an) { this.m.setMatrixAt(i, NULL); q.an = false; any = true; } continue; } any = q.an = true; q.t -= dt; q.vy -= q.g * dt; const d = Math.exp(-(q.k ? 2.2 : .8) * dt); q.vx *= d; q.vz *= d; if (q.k) q.vy = max(q.vy, -1.1); q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.r += q.w * dt; Q.setFromAxisAngle(V.set(.6, .5, .62), q.r); const f = min(1, q.t / q.T * 2.5) * q.s; M.compose(W.set(q.x, q.y, q.z), Q, q.k ? S.set(f, f * .12, f * .7) : S.setScalar(f)); this.m.setMatrixAt(i, M); } if (any) this.m.instanceMatrix.needsUpdate = true; }
  weg_() { this.m.geometry.dispose(); this.m.material.dispose(); this.m.dispose(); }
}

/** Kraftbalken, Karte, Wiederholungsrahmen */
export class Anzeige {
  constructor(g, bahnen) {
    this.d = g.html(`<style>
.mgf{position:absolute;inset:0;font:500 var(--ui,16px)/1.3 var(--schrift-text,sans-serif);color:var(--papier,#f3ead6);overflow:hidden}
.mgf .kb{position:absolute;left:50%;bottom:4.6em;width:27em;margin-left:-13.5em;padding:.55em .8em .6em;border-radius:.3em;opacity:0;transform:translateY(1em);transition:opacity .16s,transform .16s;background:linear-gradient(#18443ff2,#0c2625f2);box-shadow:inset 0 0 0 .07em #f3ead633,0 .2em .8em #0007}
.mgf .kb.an{opacity:1;transform:none}.mgf .kb p{display:flex;justify-content:space-between;margin:0 0 .3em;font:700 .74em/1 var(--schrift-plakat,sans-serif);letter-spacing:.1em;text-transform:uppercase}
.mgf .bahn{position:relative;height:1.25em;background:#0008;border-radius:.2em;overflow:hidden}.mgf .bahn i{position:absolute;inset:0;transform-origin:0 50%;transform:scaleX(0);background:linear-gradient(90deg,#6db35d,#d9c441 48%,#e8923a 74%,#c8392b);background-size:27em 100%}
.mgf .bahn b{position:absolute;top:0;bottom:0;width:.1em;background:#f3ead655}.mgf .bahn u{position:absolute;top:-.1em;bottom:-.1em;width:.22em;margin-left:-.11em;background:#fff;box-shadow:0 0 .4em #000;opacity:0}
.mgf .kt{position:absolute;left:50%;top:15%;transform:translate(-50%,-1.5em) rotate(-.6deg);opacity:0;transition:opacity .22s,transform .3s cubic-bezier(.2,.9,.3,1.2);background:linear-gradient(170deg,#f8f0de,#eadfc4);color:var(--tinte,#14110f);padding:.8em 1.1em 1em;box-shadow:0 .5em 2em #0008;border-radius:.15em}
.mgf .kt.an{opacity:1;transform:translate(-50%,0) rotate(-.6deg)}.mgf .kt h3{margin:0 0 .45em;font:800 1.35em/1 var(--schrift-plakat,sans-serif);text-transform:uppercase;letter-spacing:.02em;display:flex;justify-content:space-between;gap:2em}.mgf .kt h3 span{color:var(--siegel,#b5392b)}
.mgf table{border-collapse:collapse;font:700 1.02em/1 var(--schrift-plakat,sans-serif)}.mgf td{width:2.35em;height:2.05em;text-align:center;border:.07em solid #14110f55}.mgf td:first-child{width:4.6em;text-align:left;padding-left:.5em;font-size:.8em;letter-spacing:.06em;text-transform:uppercase}.mgf td.jetzt{background:#d9a44166}.mgf tr.par td{color:#4c4238;font-weight:600;height:1.6em;font-size:.86em}
.mgf td em{display:inline-grid;place-items:center;width:1.62em;height:1.62em;font-style:normal;font-size:1.12em}.mgf td em.u{border-radius:50%;box-shadow:inset 0 0 0 .1em var(--siegel,#b5392b);color:var(--siegel,#b5392b)}.mgf td em.ass{border-radius:50%;background:var(--siegel,#b5392b);color:#fff3e0}.mgf td em.o{box-shadow:inset 0 0 0 .08em #14110f77}.mgf td em.neu{animation:mgn .5s cubic-bezier(.2,.9,.3,1.3)}@keyframes mgn{from{transform:scale(3) rotate(-25deg);opacity:0}}
.mgf .wh{position:absolute;inset:0;opacity:0;transition:opacity .2s}.mgf .wh.an{opacity:1}.mgf .wh::before,.mgf .wh::after{content:"";position:absolute;left:0;right:0;height:10%;background:#07100f}.mgf .wh::before{top:0}.mgf .wh::after{bottom:0}.mgf .wh span{position:absolute;z-index:1;left:3%;bottom:2.9%;font:800 1.5em/1 var(--schrift-plakat,sans-serif);letter-spacing:.06em;text-transform:uppercase}.mgf .wh span::before{content:"";display:inline-block;width:.6em;height:.6em;margin-right:.45em;border-radius:50%;background:#e0402f;animation:mgb 1s steps(2) infinite}.mgf .wh small{position:absolute;z-index:1;right:3%;bottom:3.4%;font-weight:600;opacity:.8}@keyframes mgb{50%{opacity:.15}}
</style><div class="mgf"><div class="wh"><span>Ass! Wiederholung</span><small></small></div><div class="kb"><p><span>Kraft</span><span class="z"></span></p><div class="bahn"><i></i><b style="left:25%"></b><b style="left:50%"></b><b style="left:75%"></b><u></u></div></div><div class="kt"><h3>Punktekarte<span></span></h3><table></table></div></div>`);
    const q = (s) => this.d.querySelector(s); this.kb = q('.kb'); this.f = q('.bahn i'); this.u = q('.bahn u'); this.z = q('.kb .z'); this.kt = q('.kt'); this.tab = q('table'); this.sum = q('.kt h3 span'); this.wh = q('.wh'); this.whs = q('.wh small'); this.bahnen = bahnen;
  }
  kraft(an, p = null, alt = null, text = '') { this.kb.classList.toggle('an', an); this.f.style.transform = `scaleX(${p ?? 0})`; this.u.style.opacity = alt == null ? 0 : .9; if (alt != null) this.u.style.left = alt * 100 + '%'; const s = p == null ? text : Math.round(p * 100) + ' %'; if (this.zt !== s) this.z.textContent = this.zt = s; }
  karte(an, erg = [], neu = -1, text = '') { this.kt.classList.toggle('an', an); if (!an) return; const B = this.bahnen, sum = erg.reduce((a, v) => a + v, 0); this.sum.textContent = text; this.tab.innerHTML = `<tr class="par"><td>Bahn</td>${B.map((_, i) => `<td class="${i === erg.length - 1 ? 'jetzt' : ''}">${i + 1}</td>`).join('')}<td>Summe</td></tr><tr class="par"><td>Par</td>${B.map((b) => `<td>${b.par}</td>`).join('')}<td>${B.reduce((a, b) => a + b.par, 0)}</td></tr><tr><td>Du</td>${B.map((b, i) => `<td class="${i === erg.length - 1 ? 'jetzt' : ''}">${erg[i] == null ? '' : `<em class="${erg[i] === 1 ? 'ass' : erg[i] < b.par ? 'u' : erg[i] > b.par ? 'o' : ''} ${i === neu ? 'neu' : ''}">${erg[i]}</em>`}</td>`).join('')}<td>${sum || ''}</td></tr>`; }
  wiederholung(an, text = '') { this.wh.classList.toggle('an', an); this.whs.textContent = text; }
}
