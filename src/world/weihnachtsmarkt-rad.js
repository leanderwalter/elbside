// Riesenrad auf dem Weihnachtsmarkt (vor der Stadtkirche, Maße in weihnachtsmarkt-plan.js: RAD). ctx.weihnachtsmarkt.rad, gebaut und abgebaut mit dem Markt, im Sommer gibt es davon nichts.
// Gestell und Podest stecken als Stück 'rad' in den Netzen des Marktes, hier leben Laufrad, Gondeln (instanziert), Birnen (ein Punktnetz, Muster im Shader, keine echten Lampen) und Fahrgäste. Die Gruppe hängt an der Szene, damit das Rad auch von weitem über den Dächern steht.
// Von außen: fahrt (läuft gerade eine Fahrt?), einsteigen(), aussteigen() sofort und sicher aufs Podest, abbruch(stell) ohne Blende, gast(mitspieler, object3d) setzt Mitfahrer in eine Gondel, tasten für ui/touch.js, stand() für Tests.
// Wird man woanders hingestellt (Karte, Mission, Minispiel, Job, Polizei, Fassung gewechselt), endet die Fahrt sofort. Ereignis: weihnachtsmarkt:riesenrad { runden }.
import * as THREE from 'three';
import { RAD } from './weihnachtsmarkt-plan.js';
import { birnen, GONDEL, gondel, laufrad } from './weihnachtsmarkt-rad-bau.js';
import { ground } from './weihnachtsmarkt-boden.js';
import { UM } from './weihnachtsmarkt-bau.js';
import { saaten, warmeMenge } from './weihnachtsmarkt-leute.js';
const { sin, cos, PI, abs, min, max, sqrt, hypot } = Math, TAU = PI * 2, STUFE = TAU / RAD.n, wrap = (a) => a - TAU * Math.round(a / TAU), klemm = (x, a, b) => x < a ? a : x > b ? b : x, C = cos(RAD.rot), S = sin(RAD.rot), welt = (x, z) => [RAD.x + x * C + z * S, RAD.z - x * S + z * C], PREIS = 3;
/** Aufs Podest, vor dem Ausstieg, Blick zur Treppe: so steht die Kamera über der Rampe und nicht im Rad */
const AUS = [.5, -2.45], TEMPO = .2, BREMSE = .06, RUNDEN = 2, OBEN = [9, 6];
const SPRUCH = [[.5, 'Festhalten. Oder winken. Beides gleichzeitig wird eng.'], [1.5, 'Der Markt wird kleiner. Der Glühwein nicht, der kostet von hier oben dasselbe.'], [2.6, 'Links die Stadt, rechts die Stadt, unten die Leute, die auf den Bus warten.'], [3.7, 'Da drüben, der dicke Turm: die Schlosskirche. Thesen sind von hier aus nicht zu lesen.'], [5.2, 'Käthe winkt. Nein. Käthe scheucht eine Taube.'], [7.4, 'Zweite Runde. Du kennst jetzt jedes Dach und zwei Schornsteine beim Vornamen.'], [8.8, 'Das Rathaus sieht von oben aus wie von unten, nur ohne Behörde.'], [10.6, 'Gleich unten. Tu so, als wäre dir die Höhe gar nicht aufgefallen.']];
const GIPFEL = [['Oben. Fünfundzwanzig Meter. Der Wind riecht nach Mandeln.', 'Hinter dir stehen die Türme der Stadtkirche. Sie sind höher. Sie sagen aber nichts.'], ['Noch mal oben. Die Gondel schaukelt nur, wenn man daran denkt.']];

export class Riesenrad {
  constructor(m, F) {
    const { ctx } = m; this.m = m; this.ctx = ctx; this.w = 0; this.v = 0; this.ziel = null; this.ruhe = 0; this.zeit = 0; this.fahrt = null; this.gaeste = new Map(); this.tasten = null; this.weg = []; this.y0 = ground(ctx, RAD.x, RAD.z); this.nabe = this.y0 + RAD.nabe;
    const G = this.G = new THREE.Group(); G.name = 'riesenrad'; G.position.set(RAD.x, this.nabe, RAD.z); G.rotation.y = RAD.rot; const L = this.rotor = new THREE.Mesh(laufrad(F), m.stoff.fest); L.name = 'riesenrad:laufrad'; const K = this.koerbe = new THREE.InstancedMesh(gondel(F), m.stoff.fest, RAD.n); K.name = 'riesenrad:gondeln'; K.instanceMatrix.setUsage(THREE.DynamicDrawUsage); K.frustumCulled = false; for (const q of [L, K]) { q.receiveShadow = true; q.userData.immer = true; G.add(q); } L.frustumCulled = false;
    this._birnen(); ctx.scene.add(G); this.schwung = Array.from({ length: RAD.n }, (_, i) => ({ a: 0, v: 0, ph: i * 2.4 })); this.besetzt = Array.from({ length: RAD.n }, (_, i) => i % 3 ? 1 + (i * 7 % 5 < 3 ? 1 : 0) : 0); // jede dritte Gondel bleibt frei: für dich und wer noch mitkommt
    this._leute(); const [ex, ez] = welt(0, -2.6); this.ort = { x: ex, z: ez }; this.weg.push(ctx.interact.add({ x: ex, z: ez, r: 3.4, key: 'use', label: { de: `Riesenrad fahren · ${PREIS} €` }, enabled: () => !m.spiel?.beschaeftigt && !this.fahrt && this.offen, action: () => this.einsteigen() }));
    const on = (n, f) => this.weg.push(ctx.bus.on(n, f)); on('player:teleport', () => { if (this.fahrt && !this.selbst) this.abbruch(false); }); for (const n of ['mission:start', 'story:start', 'minigame:start', 'job:start', 'police:start', 'player:enter']) on(n, () => { if (this.fahrt) this.abbruch(n !== 'player:enter'); });
    this._karte(); this._stelle();
  }
  get offen() { const m = this.m; return m.an && m.sichtbar && m.licht > .5 && !m.fehlt('rad'); }

  // --- Bild ---
  _birnen() {
    const { ort, dat } = birnen(), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(ort, 3)); g.setAttribute('aDat', new THREE.BufferAttribute(dat, 4)); this.u = { uW: { value: 0 }, uT: { value: 0 }, uAn: { value: 0 }, uPx: { value: 700 }, uNebel: { value: 0 } };
    const s = new THREE.ShaderMaterial({ name: 'riesenrad-licht', uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      vertexShader: `attribute vec4 aDat; uniform float uW, uT, uAn, uPx, uNebel; varying vec3 vC; void main() { vec3 p = position; float a = aDat.z, r = aDat.y, t = uT; if (aDat.x > .5) { p.x += sin(a + uW) * ${RAD.r.toFixed(2)}; p.y -= cos(a + uW) * ${RAD.r.toFixed(2)}; } else { float c = cos(uW), s = sin(uW); p.xy = vec2(p.x * c - p.y * s, p.x * s + p.y * c); }
        // vier Muster, je 14 Sekunden, weich überblendet: Welle nach außen, Windmühle, Wechsellicht, Funkeln
        float m = mod(t / 14., 4.), f = smoothstep(.8, 1., fract(m)), nr = floor(m), nn = mod(nr + 1., 4.), arm = floor(a / ${(TAU / RAD.n).toFixed(5)} + .01), b[4]; b[0] = .5 + .5 * sin(r * 8. - t * 1.7); b[1] = .5 + .5 * sin(a * 3. + r * 2.6 - t * 1.1); b[2] = .5 + .5 * sin(mod(arm, 2.) * 3.1416 + r * 1.5 + t * 1.3); float h = fract(sin(dot(position.xy, vec2(12.9, 78.2))) * 43758.5); b[3] = .5 + .5 * sin(t * (1.1 + h) + h * 40.);
        float k = 0., l = 0.; for (int i = 0; i < 4; i++) { if (abs(float(i) - nr) < .5) k = b[i]; if (abs(float(i) - nn) < .5) l = b[i]; } k = mix(k, l, f); k = .26 + .74 * k * k; vec3 warm = vec3(1., .74, .4), rot = vec3(1., .13, .06), gold = vec3(1., .47, .1); vC = r > .97 ? warm : r > .7 ? gold : aDat.x > .5 ? warm : mod(arm, 3.) < .5 ? rot : mod(arm, 3.) < 1.5 ? gold : warm; if (aDat.x > .5) k = .8;
        vec4 q = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * q; float d = length(q.xyz), roh = uPx * aDat.w / max(d, .5); gl_PointSize = clamp(roh, 2.6, 60.); vC *= k * uAn * smoothstep(.7, 3.5, d) * min(1., roh / 2. * .85 + .12) * exp(-d * mix(.00016, .011, uNebel)); if (uAn < .01) gl_Position = vec4(2., 2., 2., 1.); }`,
      fragmentShader: `varying vec3 vC; void main() { float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard; gl_FragColor = vec4(vC * (pow(1. - r, 2.4) * .85 + exp(-r * r * 26.) * 1.), 1.); }` });
    const P = this.licht = new THREE.Points(g, s); P.name = 'riesenrad:birnen'; P.frustumCulled = false; P.renderOrder = 20; P.raycast = () => {}; P.visible = false; this.G.add(P);
  }
  /** Fahrgäste (nur aus der Nähe), dazu die Kassiererin und der Mann am Hebel */
  _leute() {
    if (!this.ctx.people?.crowd) return; const L = []; this.besetzt.forEach((n, i) => { for (let k = 0; k < n; k++) L.push({ g: i, kind: k, a: k ? -PI / 2 + .5 : PI / 2 + (i % 2) * .6, anim: ['sit', 'sitclap', 'sit'][(i + k) % 3] }); }); this.L = L; const M = this.menge = warmeMenge(this.ctx, this.m.leute?.warm ?? { value: 0 }, L.length + 2, ['winter', 'kind', 'alltag'], 3, { seed: 71 }), klein = saaten(M, 1), gross = saaten(M, null, 1); this.G.parent.add(M.object3d);
    L.forEach((p, j) => M.set(j, { x: RAD.x, y: this.y0, z: RAD.z, anim: p.anim, seed: (p.kind ? klein : gross)(j + 3) })); const [kx, kz] = welt(-5.2, -2.45), [hx, hz] = welt(-1.75, -1.35); M.set(L.length, { x: kx, y: this.y0 + .12, z: kz, heading: RAD.rot, anim: 'idle', seed: gross(90) }); M.set(L.length + 1, { x: hx, y: this.y0 + RAD.deck, z: hz, heading: RAD.rot - .7, anim: 'arms', seed: gross(97) });
  }
  /** Punkt in Gondel i: lokal u (Radebene), h über dem Boden der Gondel, t nach vorn (zum Markt, negativ). Die Gondel pendelt um ihre Achse */
  punkt(i, u, h, t, aus = new THREE.Vector3()) { const a = this.w + i * STUFE, s = this.schwung[i].a, y = GONDEL.boden + h, x = u * cos(s) - y * sin(s), yy = u * sin(s) + y * cos(s), X = sin(a) * RAD.r + x; aus.set(RAD.x + X * C + t * S, this.nabe - cos(a) * RAD.r + yy, RAD.z - X * S + t * C); return aus; }
  _stelle() {
    this.rotor.rotation.z = this.w; const M = new THREE.Matrix4(), a = this.koerbe.instanceMatrix.array; for (let i = 0; i < RAD.n; i++) { const w = this.w + i * STUFE; M.makeRotationZ(this.schwung[i].a).setPosition(sin(w) * RAD.r, -cos(w) * RAD.r, 0).toArray(a, i * 16); } this.koerbe.instanceMatrix.needsUpdate = true; this.u.uW.value = this.w;
  }

  // --- Lauf ---
  /** nächste Stellung, an der Gondel i (oder irgendeine) unten bzw. bei Winkel wo steht, mindestens vor rad voraus */
  _halt(i, wo = 0, vor = 0) { let z = wo - i * STUFE; while (z < this.w + vor) z += TAU; return z; }
  _lauf(dt) {
    const an = this.offen || !!this.fahrt; if (this.ruhe > 0) { this.ruhe -= dt; this.v = 0; return; } const F = this.fahrt; if (!F && this.fuehrt) return; // ein Mitspieler fährt: gast() dreht das Rad nach ihm
    if (this.ziel == null) { if (!an && this.v < .001) return; const vor = this.v * this.v / 2 / BREMSE + .02; this.ziel = F ? F.plan() : Math.ceil((this.w + vor + (an ? 1.4 : 0)) / STUFE) * STUFE; }
    const rest = this.ziel - this.w, soll = min(F ? TEMPO : .16, sqrt(2 * BREMSE * max(0, rest))); this.v = min(this.v + BREMSE * dt, soll); if (rest < .0006 || this.v * dt >= rest) { this.w = this.ziel; this.v = 0; this.ziel = null; if (F) F.da(); else this.ruhe = an ? 4.5 : .5; } else this.w += max(this.v, .004) * dt;
    if (!F && this.w > TAU) { this.w -= TAU; if (this.ziel != null) this.ziel -= TAU; }
  }
  update(dt) {
    const { m, ctx } = this, c = ctx.camera.position, fern = this.fern = hypot(c.x - RAD.x, c.z - RAD.z), da = m.an && m.sichtbar && !m.fehlt('rad'); if (this.fahrt && !da) this.abbruch(true); this.G.visible = da && fern < 2200; this.zeit += dt; const v0 = this.v; if (da) this._lauf(dt); const acc = dt > 0 ? (this.v - v0) / dt : 0;
    if (da && fern < 500) for (let i = 0; i < RAD.n; i++) { const s = this.schwung[i], a = this.w + i * STUFE, ax = cos(a) * RAD.r * acc - sin(a) * RAD.r * this.v * this.v; s.v += (-6.2 * s.a - 1.1 * s.v - ax * .34 + sin(this.zeit * 1.9 + s.ph) * .05) * min(dt, .05); s.a = klemm(s.a + s.v * min(dt, .05), -.2, .2); }
    this.takt?.(dt); if (this.fahrt) this._sitzen(); this.fuehrt = false; for (const [q, g] of this.gaeste) if (this.zeit - g.t > .5) this.gaeste.delete(q);
  }
  frame() {
    const { m, ctx } = this; if (!this.G.visible) { if (this.menge) this.menge.object3d.visible = false; return; } if (this.fern < 900 || (this.bild = (this.bild ?? 0) + 1) % 4 === 0) this._stelle(); const dunkel = UM.uDunkel.value, u = this.u; u.uT.value = UM.uZeit.value; u.uAn.value = m.licht * dunkel; this.licht.visible = u.uAn.value > .02; const H = ctx.furniture?.licht?.halo?.material?.uniforms; if (H?.uPx) { u.uPx = H.uPx; u.uNebel = H.uNebel ?? u.uNebel; this.licht.material.uniforms.uPx = u.uPx; this.licht.material.uniforms.uNebel = u.uNebel; }
    this.rotor.castShadow = this.koerbe.castShadow = ctx.quality > 0 && this.fern < 60 && dunkel < .6; const M = this.menge; if (!M) return; const da = this.fern < 95; M.object3d.visible = da; if (!da) return; const p = this.P ??= new THREE.Vector3(); this.L.forEach((q, j) => { const k = GONDEL.kreis; this.punkt(q.g, sin(q.a) * k, GONDEL.sitz - (q.kind ? .22 : .42), cos(q.a) * k, p); M.set(j, { x: p.x, y: p.y, z: p.z, heading: RAD.rot + q.a }); });
  }

  // --- Fahrt ---
  /** Sitzplatz: hinten in der Gondel, Blick zum Markt */
  _sitzen() { const F = this.fahrt, { player } = this.ctx; if (!F?.sitzt) return; const p = this.punkt(F.g, 0, GONDEL.sitz - .5, GONDEL.kreis, F.p); player.pos.copy(p); player.heading = RAD.rot; player.object3d.position.copy(p); player.object3d.rotation.set(0, RAD.rot, 0); }
  async einsteigen() {
    const { ctx, m } = this, { player, ui, cam, input, audio, bus } = ctx, sp = m.spiel; if (this.fahrt || !sp || player.mode !== 'foot' || !sp.zahlen(PREIS, 'riesenrad')) return; const F = this.fahrt = { g: 0, p: new THREE.Vector3(), t: 0, n: 0, runde: 0, aus: false, teil: 0, sitzt: false }; sp.beschaeftigt = true; player.lock('riesenrad'); this.ruhe = 99; this.ziel = null; F.plan = () => this.w; F.da = () => { this.ruhe = 99; }; const p0 = player.pos.clone(), h0 = player.heading; this.takt = () => { player.pos.copy(p0); player.heading = h0; };
    await ui.fade(true, 240); if (F.aus) return void ui.fade(false, 200);
    // freie Gondel nach unten holen, solange das Bild dunkel ist
    const frei = this.besetzt.map((n, i) => n || [...this.gaeste.values()].some((g) => g.i === i) ? -1 : i).filter((i) => i >= 0); F.g = frei.reduce((b, i) => this._halt(i) < this._halt(b) ? i : b, frei[0] ?? 0); this.w = this._halt(F.g) % TAU; this.v = 0; for (const s of this.schwung) s.a = s.v = 0; F.w0 = this.w; F.sitzt = true; this.takt = null; this._sitzen(); this._stelle(); player.anim('sit', { seat: .5 });
    this._kamera(F); this.tasten = [['camera', 'Blick'], ['use', 'Aus-steigen']]; await ui.fade(false, 320); if (F.aus) return; audio?.play?.('latch', { vol: .4 }); audio?.play?.('chime', { vol: .35, rate: .8 }); ui.objective?.({ de: ctx.touch?.on ? 'Umsehen: wischen. Aussteigen geht jederzeit.' : `Umsehen mit der Kamera, Ich-Ansicht mit ${ctx.t(input.label('camera'))}. Aussteigen mit ${ctx.t(input.label('use'))}.` });
    // Haltepunkte: oben, oben, unten
    F.plan = () => F.w0 + (F.n < RUNDEN ? PI + F.n * TAU : RUNDEN * TAU); F.da = () => { if (F.n < RUNDEN) { this.ruhe = OBEN[F.n]; F.oben = F.n; GIPFEL[F.n].forEach((s, i) => F.rufe.push([F.t + .6 + i * 4.2, s])); F.n++; } else { this.ruhe = 99; F.fertig = true; } }; F.rufe = []; this.ruhe = 1.2; let nr = 0;
    this.takt = (dt) => { F.t += dt; const weg = this.w - F.w0; if (nr < SPRUCH.length && weg > SPRUCH[nr][0]) this._sagt(SPRUCH[nr++][1]); if (F.rufe.length && F.t > F.rufe[0][0]) this._sagt(F.rufe.shift()[1]); F.runde = Math.floor(weg / TAU + .001); if (F.t > .6 && input.pressed('use')) { input.eat?.('use'); this.aussteigen(); } else if (F.fertig) { F.fertig = false; this.aussteigen(true); } };
  }
  _sagt(s) { this.ctx.ui.subtitle?.(null, { de: s }, 4000); }
  _kamera(F) {
    const { cam, player, settings, input } = this.ctx, Z = new THREE.Vector3(), B = new THREE.Vector3(); let yaw = RAD.rot, pitch = .1, weit = 4.4; F.ich = cam.mode === 'first'; const zeig = () => player.setVisible?.(!F.ich); zeig();
    cam.override((c) => { if (F.aus) return null; const set = settings ?? this.ctx.settings ?? {}, s = .0024 * (set.sens ?? 1) * (c.fov / 60), l = input.look ?? { x: 0, y: 0 }; yaw = wrap(yaw - l.x * s); pitch = klemm(pitch + l.y * s * (set.invertY ? -1 : 1), F.ich ? -1.1 : -.5, 1.25); if (input.wheel) weit = klemm(weit * (1 + Math.sign(input.wheel) * .12), 2.4, 9);
      if (input.pressed('camera')) { F.ich = !F.ich; zeig(); } const cp = cos(pitch), sp = sin(pitch); B.set(-sin(yaw) * cp, -sp, -cos(yaw) * cp);
      if (F.ich) { this.punkt(F.g, 0, 1.36, -.12, Z); c.position.copy(Z); c.lookAt(Z.add(B)); } else { this.punkt(F.g, 0, 1.15, 0, Z); c.position.copy(Z).addScaledVector(B, -weit); const g = ground(this.ctx, c.position.x, c.position.z) + .4; if (c.position.y < g) c.position.y = g; c.lookAt(Z); } }, { blend: 0 });
  }
  /** Fahrt beenden: Blende, aufs Podest, Kamera zurück */
  async aussteigen(ganz = false) {
    const F = this.fahrt; if (!F || F.geht) return; F.geht = true; const { ui, bus, audio } = this.ctx, runden = ganz ? RUNDEN : F.runde; this.takt = null; await ui.fade(true, 220); if (this.fahrt !== F) return void ui.fade(false, 200); this.abbruch(true); await ui.fade(false, 300); audio?.play?.('latch', { vol: .3 }); bus.emit('weihnachtsmarkt:riesenrad', { runden }); if (!this.m.an) return; ui.banner({ de: ganz ? 'Wieder unten' : 'Ausgestiegen' }, { de: ganz ? 'Zwei Runden, einmal alles gesehen. Der Boden bewegt sich jetzt noch ein bisschen weiter.' : runden ? 'Eine Runde reicht. Der Mann am Hebel hat dafür Verständnis und kein Kleingeld.' : 'Kürzeste Fahrt des Tages. Die Aussicht läuft nicht weg.' }, { ms: 3600 });
  }
  /** Sofort Schluss. stell: aufs Podest setzen, sonst bleibt man, wo man gerade hingestellt wurde */
  abbruch(stell = true) {
    const F = this.fahrt; if (!F) return; const { ui, player, cam } = this.ctx; F.aus = true; this.fahrt = null; this.takt = this.tasten = null; this.ziel = null; this.ruhe = 3; if (this.w > TAU) this.w %= TAU; cam.override(null, { blend: 0 }); player.setVisible?.(true); player.person?.play?.('idle'); player.unlock('riesenrad'); if (stell && F.sitzt && !player.vehicle) { const [x, z] = welt(...AUS); this.selbst = true; try { player.teleport(x, z, RAD.rot + PI / 2, this.y0 + RAD.deck + .02); } finally { this.selbst = false; } }
    if (this.m.spiel) this.m.spiel.beschaeftigt = false; ui.objective?.(null); ui.subtitle?.(null, null);
  }

  // --- Zu mehreren ---
  /** Sitzt ein Mitspieler (auf seinem Rechner) im Rad, bekommt er hier eine eigene Gondel. Fahre ich nicht selbst, dreht sich mein Rad so, wie er es meldet. true = Figur ist gesetzt */
  gast(q, o) {
    const y = q.pos.y - this.y0, dx = q.pos.x - RAD.x, dz = q.pos.z - RAD.z, t = dx * S + dz * C, u = dx * C - dz * S; if (!this.G.visible || abs(t - GONDEL.kreis) > .9 || hypot(u, y - RAD.nabe - GONDEL.boden) > RAD.r + 1.2 || hypot(u, y - RAD.nabe - GONDEL.boden) < RAD.r - 1.2) return false; const a = Math.atan2(u, -(y - RAD.nabe - GONDEL.boden)); let g = this.gaeste.get(q);
    if (!g) { let b = -1, d = 9; for (let i = 0; i < RAD.n; i++) if (!this.besetzt[i] && this.fahrt?.g !== i && ![...this.gaeste.values()].some((e) => e.i === i)) { const e = abs(wrap(this.w + i * STUFE - a)); if (e < d) { d = e; b = i; } } if (b < 0) return false; this.gaeste.set(q, g = { i: b, t: 0 }); } g.t = this.zeit;
    if (!this.fahrt && !this.fuehrt) { this.fuehrt = true; const f = wrap(a - this.w - g.i * STUFE); this.w += abs(f) > 1 ? f : f * .12; this.ziel = null; this.ruhe = .4; if (this.w < 0) this.w += TAU; else if (this.w > TAU) this.w -= TAU; } this.punkt(g.i, 0, GONDEL.sitz - .5, GONDEL.kreis, o.position); return true;
  }

  _karte() { const [x, z] = welt(-4.6, -4.2), f = () => { this.weg.push(this.ctx.map?.add?.({ id: 'riesenrad', art: 'leih', x: RAD.x, z: RAD.z, name: { de: 'Riesenrad' }, was: 'Weihnachtsmarkt', icon: 'riesenrad', farbe: '#a5262b', rang: 1.5, ab: 0, nameAb: .25, text: { de: `„Schöne Aussichten“, 25 Meter hoch, direkt vor der Stadtkirche. Zwei Runden für ${PREIS} Euro, oben hält es kurz an. Fährt, solange die Lichter brennen: 11 bis 22 Uhr.` }, reise: true, platz: { x, z, h: RAD.rot - PI + .6 }, da: () => this.m.an && !this.m.fehlt('rad') }) ?? (() => {})); }; if (this.ctx.map?.add) f(); else this.weg.push(this.ctx.bus.on('ready', f)); }
  stand() { const F = this.fahrt; return { w: +this.w.toFixed(3), v: +this.v.toFixed(3), fahrt: !!F, gondel: F?.g, runde: F?.runde, ruhe: +this.ruhe.toFixed(1), hoehe: F ? +(F.p.y - this.y0).toFixed(2) : null, gaeste: this.gaeste.size }; }
  dispose() { this.abbruch(true); for (const f of this.weg) f?.(); this.menge?.dispose(); this.G.removeFromParent(); this.rotor.geometry.dispose(); this.koerbe.geometry.dispose(); this.koerbe.dispose(); this.licht.geometry.dispose(); this.licht.material.dispose(); }
}
