// "Wurf frei Haus": mit dem Lastenrad durch die echte Altstadt, Pakete im Fahren auf Stufen und Balkone werfen. Halten = Zeitlupe und wachsender Bogen, Loslassen = Wurf.
import * as THREE from 'three';
import { Bau, MATT, KISTE, SITZ, BALKON, baueRad, paketGeo, baueTinte, baueKugel, baueHuhn, baueHund, baueWagen, baueTuer, baueBalkon, baueSchild, baueKasten, schilderBild, flaeche, mergeGeometries } from '../lib/paketbote-modelle.js';
import { Hud } from '../lib/paketbote-hud.js';
import { DAUER, KETTE_MAX, WEIT, ADRESSEN, WARE, HUNDE, PASSANTEN, SPRUECHE, KASTEN } from '../lib/paketbote-daten.js';

const { PI, sin, cos, abs, min, max, hypot, atan2, sqrt, exp, round, floor, random } = Math, klemm = (v, a, b) => v < a ? a : v > b ? b : v, dreh = (a) => atan2(sin(a), cos(a)), aus = (l) => l[random() * l.length | 0], zuf = (a, b) => a + random() * (b - a), zu = (r, dt) => 1 - exp(-r * dt);
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), V2 = new THREE.Vector3(), S = new THREE.Vector3(), O = new THREE.Vector3(), D = new THREE.Vector3(), C = new THREE.Color(), NULL = new THREE.Matrix4().makeScale(0, 0, 0), Y = new THREE.Vector3(0, 1, 0);
const START = { x: 18.3, z: 14, h: -1.95 }, STUFE = .17, MAXP = 40;
const ton = (g, n, vol = 1, rate = 1, pos) => g.sound(n, { vol, rate, ...(pos ? { pos } : {}) });

export default {
  id: 'paketbote', cat: 'strasse', name: { de: 'Wurf frei Haus' }, desc: { de: 'Zwölf Pakete, 150 Sekunden, eine Altstadt. Käthes Kurier klingelt nicht, er wirft. Schnell hintereinander treffen gibt eine Kette, gelbe Kästen am Weg halten sie am Leben. Das Huhn hat Vorschläge.' },
  how: [{ keys: 'WASD', de: 'Treten, lenken, bremsen' }, { keys: 'Maus / X', de: 'Halten: Zeitlupe, der Bogen wächst. Loslassen: Wurf' }, { keys: 'Shift', de: 'Volle Pulle. Auf Kopfstein hüpft die Ladung' }, { keys: 'Leertaste', de: 'Klingeln, dann springen die Leute' }],
  place: { x: START.x, z: START.z, heading: START.h }, radius: 3, hour: 16.2, weather: 'clear',
  score: { unit: { de: 'Punkte' }, better: 'high', medals: [1000, 2750, 4200] },

  async load(g) {
    const s = g.s, { ctx, world } = g, eins = new THREE.InstancedMesh(paketGeo(), MATT(), MAXP); s.g = g; s.tex = []; s.mats = [];
    s.adr = ADRESSEN.map((a, i) => ({ ...a, i, kurz: `${a.kurz ?? a.strasse} ${a.nr}`, art: 'paket', versuch: 0, fertig: false, express: 0 }));
    // Besondere Fracht jedes Mal woanders: Kugel nur auf Stufen (Statik), Tinte nicht direkt am Start
    const frei = s.adr.slice(1), nimm = (f) => { const l = frei.filter(f), z = aus(l); frei.splice(frei.indexOf(z), 1); return z; };
    const setz = (z, art) => { z.art = z.sonder = art; z.ware = WARE[art]; }; setz(nimm((z) => !z.balkon), 'kugel'); setz(nimm((z) => z.balkon), 'huhn'); setz(nimm(() => true), 'tinte');

    // --- Ziele an echte Hauswände setzen ---
    const bau = new Bau(), tafel = [], bild = schilderBild(s.adr); s.tex.push(bild.tex);
    for (const z of s.adr) {
      const l = hypot(z.nx, z.nz); z.nx /= l; z.nz /= l; const y = world.ground(z.x + z.nx * 2, z.z + z.nz * 2, 60, 0).y; O.set(z.x + z.nx * 3.5, y + 1.6, z.z + z.nz * 3.5); D.set(-z.nx, 0, -z.nz); const h = world.raycast(O, D, 9, { noTerrain: true }); if (h) { z.x = h.x; z.z = h.z; const c = world.collideCircle(h.x + z.nx * .15, h.z + z.nz * .15, .4, y); if (c.hit && c.nx * z.nx + c.nz * z.nz > .9) { z.nx = c.nx; z.nz = c.nz; } }
      z.tx = z.nz; z.tz = -z.nx; z.y0 = world.height(z.x + z.nx * .9, z.z + z.nz * .9); const ry = atan2(z.nx, z.nz), basis = new THREE.Matrix4().makeRotationY(ry).setPosition(z.x, z.y0, z.z), tief = z.balkon ? .68 : .72; z.ry = ry;
      z.my = z.y0 + (z.balkon ? BALKON.y : STUFE); z.mx = z.x + z.nx * tief; z.mz = z.z + z.nz * tief; z.oben = z.my + (z.balkon ? 2.2 : 3.25);
      if (z.balkon) { baueBalkon(bau, basis, z.i, BALKON.y); g.collider({ type: 'box', x: z.x + z.nx * BALKON.d / 2, z: z.z + z.nz * BALKON.d / 2, w: BALKON.w, d: BALKON.d, rot: ry, y0: z.my - .16, y1: z.my, walkable: true, kind: 'balkon' }); } else { baueTuer(bau, basis, z.i, STUFE); g.collider({ type: 'box', x: z.x + z.nx * .62, z: z.z + z.nz * .62, w: 1.9, d: 1.36, rot: ry, y0: z.y0 - 1, y1: z.my, walkable: true, kind: 'stufe' }); }
      const m = (x, yy, zz, rx = 0) => new THREE.Matrix4().compose(V.set(x, yy, zz), Q.setFromEuler(E.set(rx, 0, 0)), S.set(1, 1, 1)).premultiply(basis); tafel.push(flaeche(1.5, .36, bild.uv(z.i, 0), z.balkon ? m(0, BALKON.y - .42, BALKON.d + .05) : m(0, 2.92 + STUFE, .27))); if (!z.balkon) tafel.push(flaeche(1.15, .62, bild.uv(z.i, 1), m(0, STUFE + .012, .74, -PI / 2)));
    }
    // Einbahnschilder an der Neustraße
    const ein = world.roads.edges.filter((e) => e.ow && world.roads.name(e) === 'Neustraße' && e.s === 1).sort((a, b) => a.p[1] - b.p[1]);
    if (ein.length) for (const [e, d, art] of [[ein[0], 5, 0], [ein[ein.length - 1], -4, 1]]) { const q = world.roads.at(e, d > 0 ? d : e.len + d), fx = -sin(q.heading), fz = -cos(q.heading), v = art ? 1 : -1; for (const sd of [1, -1]) { const x = q.x - fz * sd * 2.35, zz = q.z + fx * sd * 2.35; if (!world.collideCircle(x, zz, .1, world.height(x, zz)).hit) baueSchild(bau, new THREE.Matrix4().makeRotationY(atan2(fx * v, fz * v)).setPosition(x, world.height(x, zz), zz), art); } }
    s.kaesten = kaesten(g, bau);
    g.add(bau.netz()); const tm = new THREE.MeshStandardMaterial({ map: bild.tex, roughness: .7 }), tn = new THREE.Mesh(mergeGeometries(tafel), tm); tn.receiveShadow = true; g.add(tn); s.mats.push(tm);

    // --- Leuchtringe, Lichtsäulen, Wurfbogen, Kleinkram ---
    const licht = (o = {}) => { const m = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, ...o }); s.mats.push(m); return m; }, inst = (geo, mat, n, z = 3) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.renderOrder = z; for (let i = 0; i < n; i++) { m.setMatrixAt(i, NULL); m.setColorAt(i, C.set('#fff')); } m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); return g.add(m); };
    const rg = new THREE.RingGeometry(.86, 1, 44); rg.rotateX(-PI / 2); s.ringe = inst(rg, licht({ opacity: .95 }), s.adr.length * 2);
    const sg = new THREE.CylinderGeometry(.82, 1, 1, 28, 1, true); sg.translate(0, .5, 0); { const p = sg.attributes.position, a = new Float32Array(p.count * 4); for (let i = 0; i < p.count; i++) { a[i * 4] = a[i * 4 + 1] = a[i * 4 + 2] = 1; a[i * 4 + 3] = (1 - p.getY(i)) ** 1.5; } sg.setAttribute('color', new THREE.BufferAttribute(a, 4)); } s.saeulen = inst(sg, licht({ opacity: .3, vertexColors: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), s.adr.length, 4);
    s.punkte = inst(new THREE.SphereGeometry(1, 10, 8), licht({ opacity: .95, depthTest: false }), 30, 9); const zg = new THREE.RingGeometry(.62, 1, 32); zg.rotateX(-PI / 2); s.fleck = inst(zg, licht({ opacity: .95, depthTest: false }), 2, 9);
    s.zettel = inst(new THREE.PlaneGeometry(.3, .4), licht({ side: THREE.DoubleSide, opacity: 1, depthWrite: true }), max(1, s.kaesten.length), 3);
    s.flitter = inst(new THREE.PlaneGeometry(1, 1), licht({ side: THREE.DoubleSide, opacity: 1, depthWrite: true }), 220, 2); s.fl = Array.from({ length: 220 }, () => ({ t: 0 })); s.fi = 0;
    const kg = new THREE.CircleGeometry(1, 18); { const p = kg.attributes.position; for (let i = 1; i < p.count; i++) { const k = 1 + sin(i * 2.4) * .16 + sin(i * 5.1) * .1; p.setXY(i, p.getX(i) * k, p.getY(i) * k); } p.setXY(p.count - 1, p.getX(1), p.getY(1)); } s.klecks = inst(kg, licht({ color: '#16329c', opacity: .9, polygonOffset: true, polygonOffsetFactor: -4 }), 130, 1); s.ki = 0;
    eins.castShadow = eins.receiveShadow = true; eins.frustumCulled = false; for (let i = 0; i < MAXP; i++) { eins.setMatrixAt(i, NULL); eins.setColorAt(i, C.setHSL(.085 + (i % 5) * .006, .14, .84 + (i * 7 % 5) * .035)); } s.kisten = g.add(eins);

    // --- Rad, Fahrer, Fracht ---
    const r = s.rad = { x: START.x, z: START.z, y: world.ground(START.x, START.z, 60).y, h: START.h, v: 0, st: 0, w: 0, neig: 0, nick: 0, ph: 0, stoss: 0, hund: 0, ...baueRad() }; g.add(r.g); s.tex.push(...r.texturen); s.mats.push(...r.mats);
    s.fahrer = g.person({ seed: 1, outfit: 'alltag', hat: 'fahrrad' }); r.k.add(s.fahrer.object3d); s.fahrer.object3d.position.set(0, 0, SITZ); reite(s.fahrer);
    s.tinte = baueTinte(); s.kugel = baueKugel(); s.huhn = baueHuhn(); for (const o of [s.tinte, s.kugel, s.huhn.g]) { o.traverse((q) => { if (q.isMesh) q.castShadow = true; }); g.add(o); } s.huhn.g.scale.setScalar(1.12);
    s.pakete = s.adr.map((z, i) => ({ i, z, art: z.art, gr: [zuf(.3, .35), zuf(.2, .235), zuf(.24, .27)], ort: 'kiste', rx: 0, ry: zuf(-.05, .05), rz: 0 })); for (const p of s.pakete) p.z.paket = p; s.naechst = s.pakete.length;

    // --- Leute, Hunde, Konkurrenz ---
    s.kunden = s.adr.map((z) => { const p = g.person(z.wer), q = z.balkon ? .95 : 1.95; p.object3d.position.set(z.x + z.tx * q + z.nx * (z.balkon ? .5 : .55), z.balkon ? z.my : world.height(z.x + z.tx * q + z.nx * .55, z.z + z.tz * q + z.nz * .55), z.z + z.tz * q + z.nz * (z.balkon ? .5 : .55)); p.object3d.rotation.y = atan2(-z.nx, -z.nz); p.object3d.visible = false; z.person = p; return p; });
    s.leute = PASSANTEN.map((o) => ({ p: g.person(o), luther: o.outfit === 'luther', x: 0, z: 0, y: 0, art: 'geh', t: 0, nah: 9, vx: 0, vz: 0 })); s.leute.forEach((l, i) => stelle(g, l, 14 + i * 5, true));
    s.hunde = HUNDE.map((o) => { const m = baueHund(o.fell, o.dunkel); g.add(m.g); m.g.scale.setScalar(1.25); return { ...o, ...m, hx: o.x, hz: o.z, hh: o.h, y: world.height(o.x, o.z), wach: false, art: 'schlaf', t: random() * 9, v: 0, ph: 0, bell: 0 }; });
    s.bolle = g.person({ outfit: 'polizei', seed: 66 }); const bx = 276.5, bz = 58.5; s.bolle.object3d.position.set(bx, world.height(bx, bz), bz); s.bolle.object3d.rotation.y = -1.2; s.bolle.play('lean');
    const w = s.wagen = { ...baueWagen(), i: 0, d: 0, warte: 6, v: 0, x: 0, z: 0, h: 0, hup: 0 }; g.add(w.g); s.tex.push(...w.texturen); s.mats.push(...w.mats); w.weg = (world.roads.route(324, -78, 345, 83, 'car') ?? []).slice(1, -1).filter((p, i, a) => !i || hypot(p.x - a[i - 1].x, p.z - a[i - 1].z) > .3); w.g.visible = false;

    Object.assign(s, { zeit: 0, ziel: null, zielen: false, bereit: 0, r: 0, rd: 1, wackel: 0, kette: 0, ketteT: 0, ketteMax: KETTE_MAX, mal: 1, beste: 0, blick: START.h, nick: 0, frei: 0, tempo: 1, fov: 64, dist: 6, belag: 1, tB: 0, tZ: 0, falsch: 0, bussT: 0, kx: 0, kv: 0, spur: 0, exT: 28, gack: 3, letzte: 11, arm: 0, armS: 1, wurfT: 9, fertigT: 0, stat: { treffer: 0, weit: 0, volltreffer: 0, umgefahren: 0, daneben: 0, kasten: 0 }, ruck: 0, redeT: 0, moebelT: 0, schluss: 0 });
    s.hud = new Hud(g, s.adr); await s.hud.grundkarte(); s.hud.symbole(); s.altFov = ctx.camera.fov; ctx.player.setVisible(false); s.dichte = [ctx.peds?.faktor ?? 1, ctx.traffic?.density ?? 1]; ctx.peds?.setDensity?.(0); ctx.traffic?.setDensity?.(0); s.raeumen = ctx.peds?.sperre?.({ x: 48, z: -20, r: 460 }); // das Spiel bringt eigene Fußgänger mit, durch die der Stadt führe man hindurch
   
    ctx.audio.register?.('pb_gack', gackKlang, { ref: 7, max: 60 }); s.lauf = g.loop('rollen_kopf', { vol: 0 }); s.wind = g.loop('fahrtwind', { vol: 0 });
    zeige(g, 0); g.camera((c, dt) => kamera(g, c, g.running ? min(.05, ctx.time.real || dt) : dt || .016)); fracht(g, 0); lichter(g);
  },

  start(g) {
    const s = g.s; g.score(0); g.timer(DAUER, () => schlusswurf(g)); g.ctx.audio.music('race');
    s.hud.ruf('Zwölf Pakete an Bord', 'Rechts unten ist die Tour. Das nächste Ziel leuchtet schon.', 3200);
    g.listen(g.ctx.canvas, 'mousedown', () => g.running && g.ctx.input.lock());
  },

  update(g, dt) {
    const s = g.s, { ctx, input: I } = g, echt = min(.05, ctx.time.real || dt); s.zeit = (s.zeit ?? 0) + echt;
    // Zeitlupe: die Welt schläft fast, die Stoppuhr nicht
    const soll = s.zielen ? .27 : s.ruck > 0 ? .4 : 1; s.ruck -= echt; s.tempo += (soll - s.tempo) * zu(s.zielen ? 16 : 11, echt); if (abs(s.tempo - soll) < .01) s.tempo = soll; ctx.time.scale = s.tempo; if (g.left != null) g.left = max(0, g.left - max(0, echt - dt));
    fahre(g, dt, I); wirf(g, dt, echt, I); fluege(g, dt); hunde(g, dt); moebel(g, dt); leute(g, dt); wagen(g, dt); regeln(g, dt, echt); zeige(g, dt); fracht(g, dt); flitter(s, dt); lichter(g);
  },

  stop(g) {
    const s = g.s, { ctx } = g; ctx.time.scale = 1; ctx.audio.music(null); ctx.player.setVisible(true); if (s.altFov) { ctx.camera.fov = s.altFov; ctx.camera.updateProjectionMatrix(); } s.raeumen?.(); if (s.dichte) { ctx.peds?.setDensity?.(s.dichte[0]); ctx.traffic?.setDensity?.(s.dichte[1]); }
    s.tex?.forEach((t) => t.dispose()); s.mats?.forEach((m) => m.dispose()); for (const m of [s.ringe, s.saeulen, s.punkte, s.fleck, s.flitter, s.klecks, s.kisten, s.zettel]) m?.dispose?.();
  },
};

// ---------------------------------------------------------------- Fahrer: Radhaltung mit Wurfarm
function reite(p) {
  p.play('bike', { seat: .95, crankY: .29, crankZ: -.22, barY: 1.09, barZ: -.62, barX: .265, lean: .22 }); const c = p.cur; if (!c?.d?.f) return; const alt = c.d.f;
  c.d = { ...c.d, f(R, t, q) { alt(R, t, q); const a = q.ctl.arm ?? 0, w = q.ctl.wurf ?? 9, sd = q.ctl.seite ?? 1; if (a <= .01 && w > .4) return; const k = w < .4 ? min(1, w / .13) : 0, zur = w < .4 ? klemm((w - .16) / .24, 0, 1) : 0, m = (x, y) => x + (y - x) * zur, ho = w < .4 ? 1 : a, bx = .27 + (.36 - .27) * ho, by = 1.09 + (1.72 - 1.09) * ho, bz = -.62 + (.14 + .62) * ho; R.arm(sd, m(bx + (.3 - bx) * k, .265), m(by + (1.62 - by) * k, 1.09), m(bz + (-.5 - bz) * k, -.62), 1, -.4, .5, .3); R.hand(sd, k > .4 ? .1 : .7); } };
}

// ---------------------------------------------------------------- Fahren
function fahre(g, dt, I) {
  const s = g.s, r = s.rad, { world } = g, rueck = (s.rueck = (s.rueck ?? 0) - dt) > 0, tritt = s.fertigT || rueck ? 0 : I.axis('y'), lenk = s.fertigT ? 0 : I.axis('x'), voll = (I.down('sprint') || I.down('talk')) && tritt > 0, kugelAn = s.pakete.some((p) => p.art === 'kugel' && p.ort === 'kiste');
  if ((s.tB -= dt) <= 0) { s.tB = .12; const b = world.surface(r.x, r.z); s.belagName = b; s.belag = b === 'asphalt' || b === 'paving' ? 0 : b === 'cobble' ? 1 : .7; s.weich = ['grass', 'garden', 'park', 'meadow'].includes(b); }
  const vmax = (voll ? 13.2 : 9.2) * (kugelAn ? .94 : 1) * (s.weich ? .7 : 1) * (r.hund > 0 ? .5 : 1);
  if (tritt > 0) r.v += r.v < vmax ? (voll ? 7.5 : 6) * tritt * (1.05 - r.v / vmax * .75) * dt : -min(r.v - vmax, 4.5 * dt); else if (tritt < 0) r.v = r.v > .2 ? max(0, r.v - 12 * dt) : max(-2.4, r.v - 5 * dt); else r.v -= klemm(r.v, -1.2 * dt, 1.2 * dt);
  r.st += (lenk - r.st) * zu(11, dt); const a = abs(r.v), rate = a < 3 ? 1.5 + a * .28 : 2.35 - (a - 3) * .098; let w = -r.st * rate * (a < .15 && !tritt ? 0 : 1) * (r.v < -.1 && !rueck ? -1 : 1);
  // Bowlingkugel: rollt nach außen und zieht dorthin
  if (kugelAn) { s.kv += (w * r.v * .55 - s.kx * 2.4 + sin(g.time * 7.3) * s.belag * a * .12) * dt; s.kv *= exp(-.9 * dt); s.kx += s.kv * dt; if (abs(s.kx) > 1) { s.kx = Math.sign(s.kx); if (abs(s.kv) > .7) { ton(g, 'thud', .5, .8); s.wackel += .025 * abs(s.kv); g.ctx.cam.shake?.(.1); } s.kv *= -.3; } w -= s.kx * .5 * min(1, a / 7); }
  r.w = w; r.h = dreh(r.h + w * dt); const x0 = r.x, z0 = r.z; let wand = false; r.x -= sin(r.h) * r.v * dt; r.z -= cos(r.h) * r.v * dt;
  // Wände: vorn, Mitte, hinten
  for (const [off, R] of [[1.2, .34], [.2, .38], [-.65, .34]]) {
    const fx = -sin(r.h), fz = -cos(r.h), px = r.x + fx * off, pz = r.z + fz * off, c = world.collideCircle(px, pz, R, r.y + .1, 1.2, .4); if (!c.hit) continue; wand = true; const dx = c.x - px, dz = c.z - pz, q = (dx * cos(r.h) - dz * sin(r.h)); r.x += dx; r.z += dz; if (off !== .2) r.h = dreh(r.h - klemm(q / off, -.25, .25)); if (off > 1 && r.v > .5) { const k = -fx * c.nz + fz * c.nx < 0 ? -1 : 1, th = atan2(k * c.nz, -k * c.nx); let ab = dreh(th - r.h); if (abs(r.st) > .2 && ab * r.st > 0) { const um = dreh(ab + PI); ab = abs(um) < 2 ? um : abs(ab) < .6 ? ab : 0; } /* nie gegen den Lenker arbeiten */ r.h = dreh(r.h + ab * zu(abs(ab) < 1.25 ? 7 : 2.5, dt)); }
    const an = -(fx * c.nx + fz * c.nz) * r.v; if (r.stoss <= 0 && an > 2.2) { r.v *= 1 - .8 * min(1, an / abs(r.v)); r.stoss = .45; rums(g, an); }
  }
  // An der Wand zählt, was wirklich vorangeht. Wer festsitzt, rollt von selbst ein Stück zurück und dreht dabei dorthin, wohin gelenkt wird
  if (wand && dt > 0) { const vor = -((r.x - x0) * sin(r.h) + (r.z - z0) * cos(r.h)) / dt; if (r.v > 0 && vor < r.v) r.v += (max(0, vor) - r.v) * zu(4, dt); s.fest = tritt > 0 && hypot(r.x - x0, r.z - z0) / dt < .7 ? (s.fest ?? 0) + dt : 0; if (s.fest > .6) { s.fest = 0; s.rueck = .42; r.v = -3.4; ton(g, 'bump', .4); } } else s.fest = 0;
  r.stoss -= dt; r.hund -= dt; const y = world.ground(r.x, r.z, r.y + .5, .5).y; r.y += (y - r.y) * zu(15, dt); const f = world.height(r.x - sin(r.h), r.z - cos(r.h)), b = world.height(r.x + sin(r.h), r.z + cos(r.h)); r.nick += (klemm(atan2(f - b, 2), -.3, .3) - r.nick) * zu(8, dt); r.neig += (klemm(w * r.v * .038, -.42, .42) - r.neig) * zu(9, dt); r.ph += r.v * dt;
  // Ladung: Kopfstein und Tempo schütteln
  const grenze = 9.8, raus = s.belag * max(0, a - grenze) / 3.4; s.wackel += (raus > 0 ? raus * .27 * (1 + abs(r.st) * .3) : -(s.belag ? .15 : .3)) * dt; s.wackel = max(0, s.wackel); if (s.belag && s.wackel > .06 && (s.rassel = (s.rassel ?? 0) - dt * a) < 0) { s.rassel = zuf(2.2, 5); ton(g, 'wood', .05 + s.wackel * .3, zuf(.8, 1.5)); }
  if (s.wackel >= 1) verliere(g);
  // Reifen auf Kopfstein, Fahrtwind, Bremse
  s.lauf?.setVolume?.(klemm(a / 11, 0, 1) * (s.belag ? .75 : .22)); s.lauf?.setRate?.(.6 + a * .05); s.wind?.setVolume?.(klemm((a - 6) / 7, 0, 1) * .7);
  if (tritt < 0 && r.v > 6.5 && !s.quietscht) { s.quietscht = true; ton(g, 'skid', .35, 1.25); } else if (tritt >= 0) s.quietscht = false;
  if ((I.pressed('jump') || I.pressed('horn')) && !s.fertigT) { ton(g, 'bikebell', 1, 1); s.klingel = 1.1; s.hud.pop({ x: r.x, y: r.y + 2.1, z: r.z }, 'Kling!', ''); } s.klingel = (s.klingel ?? 0) - dt;
  s.fahrer.ctl && Object.assign(s.fahrer.ctl, { phase: -r.ph * 1.9 - PI / 2, steer: r.st, arm: s.arm, wurf: s.wurfT, seite: s.armS }); g.ctx.player.pos.set(r.x, r.y, r.z); g.ctx.player.heading = r.h;
}
function rums(g, an) { const s = g.s, r = s.rad; s.wackel += an * .045; ton(g, 'hit', min(1, an * .1)); if (an > 6) ton(g, 'crash', .35, 1.3); s.beben = min(.5, an * .05); staub(s, r.x - sin(r.h) * 1.4, r.y + .5, r.z - cos(r.h) * 1.4, 7, '#cbbd9f'); if (an > 7) s.hud.ruf('Rums.', aus(['Das Haus steht da seit 1540.', 'Fachwerk gewinnt. Immer.', 'Die Wand hatte Vorfahrt.']), 1500); }
/** Zu wild gefahren: Tinte läuft aus oder ein Paket hüpft auf die Straße */
function verliere(g) {
  const s = g.s, r = s.rad, t = s.pakete.find((p) => p.art === 'tinte' && p.ort === 'kiste'); s.wackel = .3;
  if (t) { t.z.art = t.art = 'paket'; t.z.ware = WARE.tinteErsatz; s.spur = 9; s.hud.symbole(); s.hud.ruf('Tinte läuft aus!', 'Kunde kriegt Kugelschreiber. Die Straße kriegt den Rest.', 2600); ton(g, 'glass', .9); ton(g, 'splash', .5, 1.4); return; }
  const l = s.pakete.filter((p) => p.ort === 'kiste' && p.art === 'paket'); if (l.length < 2) return; const p = aus(l.filter((q) => q.z !== s.ziel)) ?? l[0]; raus(g, p); p.b = g.ball({ x: r.x - sin(r.h) * .4, y: r.y + 1.3, z: r.z - cos(r.h) * .4, vx: -sin(r.h) * r.v * .55 + cos(r.h) * zuf(-1.6, 1.6), vy: 4.2, vz: -cos(r.h) * r.v * .55 - sin(r.h) * zuf(-1.6, 1.6), r: .13, bounce: .35, roll: 3, drag: 0 }); p.ort = 'strasse'; p.z.lose = p; p.t = 0; if (s.ziel === p.z) s.ziel = null; ton(g, 'pop', .8, .8); s.hud.ruf(...SPRUECHE.ladung, 2200);
}
function raus(g, p) { p.ort = 'luft'; p.t = 0; p.rx = p.rz = 0; }

// ---------------------------------------------------------------- Zielen und Werfen
const hand = (s, out) => { const r = s.rad, sd = s.armS * .42; return out.set(r.x + cos(r.h) * sd + sin(r.h) * SITZ * .7, r.y + 1.78, r.z - sin(r.h) * sd + cos(r.h) * SITZ * .7); };
function bahn(z, art, d) { const h = art === 'huhn', gr = h ? 5.2 : 11; let T = z?.balkon ? 1.02 + d * .014 : .3 + d * .029; if (h) T *= 1.35; if (art === 'kugel') T = .34 + d * .045; return { T, gr }; }
/** Grün heißt Treffer. L = Landepunkt, u längs der Wand, n von der Wand weg. Balkon: übers Geländer; Tinte darf die Wand nicht berühren */
const UEBER = .95;
function gruen(z, L) { const x = L.x - z.mx, q = L.z - z.mz, u = x * z.tx + q * z.tz, n = x * z.nx + q * z.nz, t = z.art === 'tinte'; if (z.kasten) return hypot(u, n) < .8; if (z.balkon) return n < .46 && n > (t ? -.36 : -.9) && abs(u) < 1.12; return n > (t ? -.42 : -9) && hypot(u, n) < (z.art === 'kugel' ? 1.35 : 1.06); }
function wirf(g, dt, echt, I) {
  const s = g.s, r = s.rad, { world } = g, sicht = s.blick; s.wurfT += echt; s.bereit -= echt; if (s.fertigT) { s.zielen = false; s.arm = 0; s.ziel = null; return; }
  hand(s, O);
  if (!s.zielen && (s.tZ -= echt) <= 0) { s.tZ = .1; let best = null, m = 1e9; for (const z of s.adr) { if (z.fertig || z.lose || z.unterwegs) continue; const dx = z.mx - O.x, dz = z.mz - O.z, d = hypot(dx, dz), nah = d < 5.5 && !z.balkon, w = nah ? 0 : abs(dreh(atan2(-dx, -dz) - sicht)); if (d > (z.art === 'kugel' ? 15 : WEIT + 3) || w > 2.2) continue; const q = d + w * 7 - (z === s.ziel ? 3 : 0); if (q < m && (nah || freieBahn(g, z))) { m = q; best = z; } }
    m = min(m - 9, 24); for (const z of s.kaesten) { if (z.fertig || z.wartT > s.zeit) continue; const dx = z.mx - O.x, dz = z.mz - O.z, d = hypot(dx, dz), w = abs(dreh(atan2(-dx, -dz) - sicht)); if (d > 14 || w > 1.5) continue; const q = d + w * 5 - (z === s.ziel ? 2 : 0); if (q < m && freieBahn(g, z)) { m = q; best = z; } }
    if (best !== s.ziel && best) ton(g, 'hover', .3); s.ziel = best; }
  const z = s.ziel; if (z) z.weit = hypot(z.mx - O.x, z.mz - O.z);
  if (I.pressed('fire') && s.bereit <= 0) { s.zielen = true; s.rmin = z && z.weit < 5 ? min(.6, z.weit * .4) : 3; s.r = s.rmin; s.rd = 1; s.rmax = z ? max(z.weit + 5, 11) : 17; s.versatz = 0; s.zone = false; ton(g, 'whoosh', .35, .55); if (z) { const q = dreh(atan2(-(z.mx - r.x), -(z.mz - r.z)) - r.h); s.armS = q > .1 ? -1 : 1; } }
  if (s.zielen && I.pressed('aim')) { s.zielen = false; s.bereit = .15; }
  s.arm += ((s.zielen ? 1 : 0) - s.arm) * zu(15, echt);
  if (!s.zielen) return;
  // Reichweite wächst, bleibt im Ziel kurz kleben und kommt zurück
  s.versatz = klemm((s.versatz - I.look.x * .0016 * g.ctx.settings.sens) * exp(-1.1 * echt), -.6, .6); const vorher = s.zone, d = z?.weit ?? 0;
  s.r += s.rd * (z ? 15.5 : 13) * (z && abs(s.r - d) < 1.5 ? .36 : 1) * echt; if (s.r > s.rmax) { s.r = s.rmax; s.rd = -1; } else if (s.r < s.rmin) { s.r = s.rmin; s.rd = 1; }
  const zitter = s.belag * max(0, abs(r.v) - 5) / 8 * .028, ab = s.versatz + (sin(s.zeit * 23) + sin(s.zeit * 14.3)) * zitter, w = (z ? atan2(-(z.mx - O.x), -(z.mz - O.z)) : sicht) + ab, L = V.set(O.x - sin(w) * s.r, 0, O.z - cos(w) * s.r); L.y = z ? z.my + (z.balkon ? UEBER : .12) : world.ground(L.x, L.z, r.y + 2).y + .1;
  s.zone = !!z && gruen(z, L); if (s.zone && !vorher) ton(g, 'hover', .9, 1.6);
  const art = z?.art ?? 'prospekt', { T, gr } = bahn(z, art, s.r), vx = (L.x - O.x) / T, vz = (L.z - O.z) / T, vy = (L.y - O.y) / T + gr * T / 2; s.wurf = { x: O.x, y: O.y, z: O.z, vx, vy, vz, gr, T, art };
  // Bogen zeichnen
  const n = 30; let zuEnde = false; C.set(s.zone ? '#7dff6a' : z ? '#fff3cf' : '#cfe4ff'); for (let i = 0; i < n; i++) { const t = (i + 1) / n * T, x = O.x + vx * t, y = O.y + vy * t - gr * t * t / 2, zz = O.z + vz * t; if (!zuEnde && i > 3 && i < n - 3 && world.collideCircle(x, zz, .08, y - .08, .16, 0).hit) { zuEnde = true; s.block = true; } const k = zuEnde ? 0 : .032 + .055 * (i / n) * (.3 + s.r / 16); s.punkte.setMatrixAt(i, M.makeScale(k, k, k).setPosition(x, y, zz)); s.punkte.setColorAt(i, C); } if (!zuEnde) s.block = false;
  const p = 1 + sin(s.zeit * 14) * .08; s.fleck.setMatrixAt(0, zuEnde ? NULL : M.makeScale(.55 * p, 1, .55 * p).setPosition(L.x, z?.balkon ? z.my + .06 : L.y + .04, L.z)); s.fleck.setColorAt(0, C); s.fleckAn = true;
  if (!I.down('fire')) los(g, z);
}
function freieBahn(g, z) { const x = z.mx + z.nx * .4, y = z.balkon ? z.my + 1 : z.my + 1.2, zz = z.mz + z.nz * .4; D.set(x - O.x, y - O.y, zz - O.z); const l = D.length(); D.multiplyScalar(1 / l); return !g.world.raycast(O, D, l - .3, { noTerrain: true }); }
function los(g, z) {
  const s = g.s, w = s.wurf; s.zielen = false; s.bereit = .28; s.wurfT = 0; let p; if (z && !z.kasten) { p = z.paket; z.unterwegs = true; z.versuch++; s.ziel = null; } else { p = { i: s.naechst++ % (MAXP - 12) + 12, art: 'prospekt', gr: [.3, .03, .22], ry: 0 }; s.pakete.push(p); if (z) { p.kasten = z; z.wartT = s.zeit + 1.1; s.ziel = null; } }
  raus(g, p); p.von = { x: w.x, z: w.z }; p.T = w.T; p.v0 = abs(s.rad.v); p.dreh = [zuf(-7, 7), zuf(-4, 4), zuf(-7, 7)]; if (p.art === 'kugel') p.dreh = [-8, 0, 0]; p.lx = p.lz = 0; p.getroffen = null;
  const R = p.art === 'kugel' ? .17 : p.art === 'huhn' ? .2 : p.art === 'prospekt' ? .06 : .14; p.b = g.ball({ x: w.x, y: w.y, z: w.z, vx: w.vx, vy: w.vy, vz: w.vz, g: w.gr, r: R, bounce: p.art === 'kugel' ? .16 : .3, friction: .7, roll: p.art === 'kugel' ? .3 : 3, drag: 0 }); p.b.extra = (b) => pruefe(g, p, b);
  ton(g, 'whoosh', .8, p.art === 'kugel' ? .6 : 1.1); if (p.art === 'huhn') { gack(g, p.b, 1.2); ton(g, 'flap', .8); s.hud.pop(p.b, 'Gaaack!', ''); } for (const h of s.hunde) if (h.art === 'jagt' && hypot(h.x - s.rad.x, h.z - s.rad.z) < 16) { h.art = 'holt'; h.t = 0; h.beute = p; }
}
/** Abprall an einer senkrechten Fläche (Ball.bounce ist als Zahl belegt, daher selbst) */
function prall(b, nx, nz, art) { const k = b.vx * nx + b.vz * nz; if (k < 0) { b.vx -= 1.3 * k * nx; b.vz -= 1.3 * k * nz; } b.hits++; b.last = art; }
/** im Flug, je Teilschritt: Geländer, Zielzone, Hunde, Leute. true = Aufprall */
function pruefe(g, p, b) {
  const s = g.s, z = p.z, ka = p.kasten; if (p.ort !== 'luft') return false; if (ka && !ka.fertig && hypot(b.x - ka.mx, b.z - ka.mz) < .62 && abs(b.y - ka.my) < .55) { kastenVoll(g, p); return false; }
  if (z) {
    const ax = b.x - z.x, az = b.z - z.z, u = ax * z.tx + az * z.tz, q = ax * z.nx + az * z.nz;
    if (z.balkon) {
      const vn = b.vx * z.nx + b.vz * z.nz, h = b.y - z.my; if (abs(u) < BALKON.w / 2 && vn < 0 && q < BALKON.d + b.r && q > BALKON.d - .12 && h > -.1 && h < .84) { b.x += z.nx * (BALKON.d + b.r - q); b.z += z.nz * (BALKON.d + b.r - q); prall(b, z.nx, z.nz, 'gelaender'); return true; }
      if (abs(u) < BALKON.w / 2 && q > -.05 && q < BALKON.d + .05 && h <= UEBER && h > -.25 && b.vy <= .2) { treffer(g, p); return false; }
    } else if (hypot(b.x - z.mx, b.z - z.mz) < (p.art === 'kugel' ? 1.55 : 1.22) && b.y - b.r < z.my + (p.art === 'kugel' ? .16 : .06) && b.vy <= .5) { treffer(g, p); return false; }
  }
  for (const l of s.leute) if (l.art !== 'lieg' && p.getroffen !== l && hypot(l.x - b.x, l.z - b.z) < .42 && b.y > l.y && b.y < l.y + 1.75) { p.getroffen = l; if (p.art === 'kugel') { umwerfen(g, l, b.vx * .3, b.vz * .3); punkte(g, 50, l, 'Strike! +50'); ton(g, 'crash', .7); return false; } const n = hypot(b.x - l.x, b.z - l.z) || 1; l.p.say(aus(SPRUECHE.getroffen), 2.2); l.p.play('hit', { once: true }); ton(g, 'thud', .6); prall(b, (b.x - l.x) / n, (b.z - l.z) / n, 'mensch'); return true; }
  return false;
}
function fluege(g, dt) {
  const s = g.s, r = s.rad; for (let i = s.pakete.length - 1; i >= 0; i--) {
    const p = s.pakete[i], b = p.b; if (p.ort === 'kiste') continue; p.t += dt; if (p.ort === 'da') { if (p.t < 1 && p.art !== 'huhn') { const k = zu(12, dt); p.rx += (round(p.rx / PI) * PI - p.rx) * k; p.rz += (round(p.rz / PI) * PI - p.rz) * k; b.x += (p.gx - b.x) * k; b.z += (p.gz - b.z) * k; b.y += (p.z.my + (p.art === 'kugel' ? .17 : p.gr[1] / 2) - b.y) * k; } continue; }
    if (p.ort === 'heim') { huhnHeim(g, p, dt); continue; }
    if (p.art === 'huhn' && p.ort === 'luft' && !b.hits) { const q = p.t < p.T ? cos(p.t / p.T * 4 * PI) * 4.4 / p.T * dt : 0, n = hypot(b.vx, b.vz) || 1; /* flattert in Schlangenlinien, kommt aber an */ b.x += -b.vz / n * q; b.z += b.vx / n * q; if (random() < dt * 14) feder(s, b.x, b.y, b.z); }
    const v = hypot(b.vx, b.vy, b.vz), auf = !b.rest && b.step(dt); if (!b.hits || v > 1.5) { p.rx += p.dreh?.[0] * dt || 0; p.rz += p.dreh?.[2] * dt || 0; } else if (p.art !== 'kugel') { p.rx += (round(p.rx / PI) * PI - p.rx) * zu(14, dt); p.rz += (round(p.rz / PI) * PI - p.rz) * zu(14, dt); }
    if (p.ort === 'luft' && auf && v > 1.2) aufprall(g, p, v);
    if (p.ort === 'strasse') { if (p.t > .5 && hypot(b.x - r.x, b.z - r.z) < 1.9) { p.ort = 'kiste'; p.z.lose = null; p.b = null; p.rx = p.rz = 0; ton(g, 'pickup', .9); s.hud.pop({ x: r.x, y: r.y + 2, z: r.z }, 'Wieder da!', 'gut'); } continue; }
    if (p.ort === 'luft' && p.z && (b.rest || p.t > (p.art === 'kugel' ? 4.5 : 3) || b.hits && (p.nach = (p.nach ?? 0) + dt) > (p.art === 'kugel' ? 2.6 : .75))) daneben(g, p); else if (p.ort === 'luft' && !p.z && (b.rest || p.t > 4)) { p.ort = 'liegt'; p.t = 0; }
    if (p.ort === 'liegt' && p.t > 7) { p.weg = true; s.pakete.splice(i, 1); }
  }
}
function aufprall(g, p, v) {
  const s = g.s, b = p.b, art = b.last, laut = min(1, v / 12); if (p.art === 'huhn') return; if (p.art === 'kugel') { ton(g, 'thud', laut, .6); s.beben = max(s.beben ?? 0, .22); staub(s, b.x, b.y, b.z, 6, '#cbbd9f'); return; }
  if (p.art === 'tinte' && b.hits === 1) { tinteKaputt(g, p); return; }
  ton(g, p.art === 'prospekt' ? 'paper' : art === 'building' ? 'wood' : art === 'gelaender' ? 'clank' : 'thud', laut * .8, zuf(.85, 1.15)); staub(s, b.x, b.y, b.z, 4, '#d8cbb0');
  if (art === 'building' && p.z && b.y > p.z.y0 + 3.2 && !p.z.balkon && !p.klirr && random() < .6) { p.klirr = true; ton(g, 'glass', .8); s.hud.pop(b, aus(SPRUECHE.scheibe), 'schlecht'); }
}
function tinteKaputt(g, p) { const s = g.s, b = p.b, z = p.z, w = b.last === 'building', nah = z && hypot(b.x - z.mx, b.z - z.mz) < 2.4; ton(g, 'glass', 1); ton(g, 'splat', .9, .9); for (let i = 0; i < 26; i++) teil(s, b.x, b.y, b.z, zuf(-3, 3), zuf(1, 5), zuf(-3, 3), i % 3 ? '#1f3fae' : '#4d79ff', zuf(.05, .12), zuf(.5, 1)); if (w && z) klecks(s, z.x + z.nx * .3 + z.tx * ((b.x - z.x) * z.tx + (b.z - z.z) * z.tz), b.y, z.z + z.nz * .3 + z.tz * ((b.x - z.x) * z.tx + (b.z - z.z) * z.tz), .75, z); klecks(s, b.x, g.y(b.x, b.z), b.z, .9);
  z.art = p.art = 'paket'; z.ware = WARE.tinteErsatz; s.hud.symbole(); if (nah) { zustellen(g, p, { halb: true, text: 'Großflächig geliefert' }); return; } p.ort = 'kiste'; p.b = null; p.nach = 0; z.unterwegs = false; s.stat.daneben++; s.ketteT = max(0, s.ketteT - 5); s.hud.ruf('Alles blau.', 'Kunde kriegt jetzt einen Kugelschreiber.', 2300); }
function treffer(g, p) {
  const { b, z } = p, s = g.s; let e = hypot(b.x - z.mx, b.z - z.mz); if (z.balkon) e *= .8; const bande = b.hits > 0; if (p.art === 'tinte' && bande) return tinteKaputt(g, p); zustellen(g, p, { voll: !bande && e < .5, bande, weit: hypot(p.von.x - z.mx, p.von.z - z.mz) });
}
function daneben(g, p) {
  const s = g.s, { z, b } = p, d = hypot(b.x - z.mx, b.z - z.mz), unten = !z.balkon || b.y > z.my - 1; p.nach = 0;
  if (p.art === 'huhn') { p.ort = 'heim'; p.nachHaus = d < 9; p.t = 0; p.b.x0 = b.x; if (p.nachHaus) s.hud.pop(b, 'Läuft selbst hin', 'gut'); else s.hud.pop(b, 'Kommt zurück!', 'schlecht'); return; }
  if (d < 2.7 && unten) return zustellen(g, p, { halb: true, text: 'Fast! Wird reingeholt' });
  s.stat.daneben++; s.ketteT = max(0, s.ketteT - 5); if (s.schluss) s.fertigT = min(s.fertigT, 1.1); ton(g, 'fail', .45, 1.2); z.unterwegs = false; const alt = { ...p, ort: 'liegt', t: 0, z: null, i: s.naechst++ % (MAXP - 12) + 12 }; if (p.art === 'kugel') { z.art = p.art = 'paket'; z.ware = WARE.kugelErsatz; s.hud.symbole(); s.hud.ruf('Kugel ist weg.', 'Kunde kriegt einen Tischtennisball. Merkt der nie.', 2300); s.liegtKugel = alt; } else s.hud.ruf(...aus(SPRUECHE.daneben), 2000); s.pakete.push(alt); alt.b.extra = null; p.ort = 'kiste'; p.b = null; p.rx = p.rz = 0; z.person?.play('wave', { once: true, hand: 'right' });
}
function huhnHeim(g, p, dt) { const s = g.s, r = s.rad, b = p.b, z = p.z, tx = p.nachHaus ? z.mx : r.x - sin(r.h) * .5, ty = p.nachHaus ? z.my + .1 : r.y + 1.1, tz = p.nachHaus ? z.mz : r.z - cos(r.h) * .5, dx = tx - b.x, dy = ty - b.y, dz = tz - b.z, d = hypot(dx, dy, dz), v = (p.nachHaus ? 4.5 : 9 + abs(r.v)) * dt; b.vx = dx; b.vz = dz; if (random() < dt * 9) feder(s, b.x, b.y, b.z); if (d < max(.35, v)) { if (p.nachHaus) zustellen(g, p, { halb: true, text: 'Huhn hat sich selbst zugestellt' }); else { p.ort = 'kiste'; p.b = null; z.unterwegs = false; gack(g, r, 1); s.stat.daneben++; } return; } b.x += dx / d * v; b.y += dy / d * v + sin(p.t * 16) * .02; b.z += dz / d * v; }

// ---------------------------------------------------------------- Gelbe Kästen, Schlusswurf, Straßencafés
/** Briefkästen zwischen den Adressen: an echte Hauswände der Tourstraßen, weit genug von Türen und Möbeln */
function kaesten(g, bau) {
  const s = g.s, { world, ctx } = g, namen = new Set(s.adr.map((z) => z.strasse)), L = []; let k = 0;
  for (const e of world.roads.edges) { if (L.length >= KASTEN.anzahl) break; if (e.c > 6 || e.len < 10 || !namen.has(world.roads.name(e))) continue;
    for (let d = 5; d < e.len - 3; d += 7) { const q = world.roads.at(e, d); if (q.x < -245 || q.x > 330 || q.z < -118 || q.z > 92) continue; k++; for (const sd of k % 2 ? [1, -1] : [-1, 1]) {
      if (L.some((o) => hypot(o.x - q.x, o.z - q.z) < 27) || s.adr.some((o) => hypot(o.x - q.x, o.z - q.z) < 15)) break; const dx = cos(q.heading) * sd, dz = -sin(q.heading) * sd, y = world.height(q.x, q.z); O.set(q.x, y + 1.3, q.z); D.set(dx, 0, dz); const h = world.raycast(O, D, 9, { noTerrain: true }); if (!h || h.dist < 2.6 || h.kind !== 'building') continue;
      const c = world.collideCircle(h.x - dx * .15, h.z - dz * .15, .4, y); if (!c.hit || -(c.nx * dx + c.nz * dz) < .93) continue; const nx = c.nx, nz = c.nz, y0 = world.height(h.x + nx * .5, h.z + nz * .5); if (world.collideCircle(h.x + nx * .75, h.z + nz * .75, .5, y0).hit) continue; let voll = false; ctx.furniture?.nahe?.(h.x + nx * .6, h.z + nz * .6, 1.3, () => { voll = true; }); if (voll) continue;
      const ry = atan2(nx, nz); baueKasten(bau, new THREE.Matrix4().makeRotationY(ry).setPosition(h.x, y0, h.z), L.length); L.push({ kasten: true, i: 100 + L.length, art: 'prospekt', kurz: 'Gelber Kasten', ware: 'Werbeprospekt', x: h.x, z: h.z, nx, nz, tx: nz, tz: -nx, ry, y0, my: y0 + 1.32, mx: h.x + nx * .2, mz: h.z + nz * .2, versuch: 0, fertig: false, wartT: 0 }); break; } } }
  return L;
}
function kastenVoll(g, p) {
  const s = g.s, z = p.kasten, P = { x: z.mx, y: z.my - .6, z: z.mz }; z.fertig = true; p.kasten = null; p.ort = 'liegt'; p.t = 99; s.stat.kasten++; punkte(g, KASTEN.punkte * s.mal, P, null, 'gross'); ton(g, 'paper', .9, 1.2); ton(g, 'coin', .6, 1.25); s.ruck = max(s.ruck, .08);
  if (s.kette) { s.ketteT = min(s.ketteMax, s.ketteT + KASTEN.kette); s.hud.puls(); } s.hud.pop(P, s.kette ? 'Kette hält!' : aus(KASTEN.sprueche), 'gut', 1); for (let i = 0; i < 16; i++) teil(s, z.mx, z.my + .2, z.mz, zuf(-1.6, 1.6) + z.nx * 1.2, zuf(1, 4), zuf(-1.6, 1.6) + z.nz * 1.2, aus(['#fff6e2', '#ffd34d', '#ffffff']), zuf(.07, .13), zuf(.7, 1.3), 5, 2);
  if (s.stat.kasten === 1) s.hud.ruf('Prospekt zugestellt', 'Auf dem Kasten stand „Keine Werbung“. Die Kette freut’s.', 2300);
}
/** Die Uhr ist aus. Was noch fliegt (oder gerade in der Hand liegt), darf landen und zählt doppelt */
function schlusswurf(g) {
  const s = g.s; if (s.zielen && s.ziel && !s.ziel.kasten && s.wurf) los(g, s.ziel); s.zielen = false; if (!s.pakete.some((p) => p.ort === 'luft' && p.z)) return ende(g, false);
  s.schluss = 1; s.fertigT = 3.4; s.hud.ruf('Schlusswurf …', 'Die Uhr ist aus. Das Paket nicht.', 1900); s.ruck = 1.1; ton(g, 'churchbell', .6, 1.2);
}
/** Stühle, Tische und Schirme der Cafés fliegen, wenn man hindurchfährt. Der Schirm hinge sonst quer vor der Kamera */
function moebel(g, dt) {
  const s = g.s, r = s.rad, F = g.ctx.furniture; if ((s.moebelT -= dt) > 0 || !F?.knock || abs(r.v) < 1.5) return; s.moebelT = .06; const fx = -sin(r.h), fz = -cos(r.h), vx = fx * r.v * .85, vz = fz * r.v * .85; let n = 0; for (const o of [1.1, .1]) n += F.knock(r.x + fx * o, r.z + fz * o, .5, vx, vz) ?? 0;
  g.ctx.peds?.schreck?.(r.x + fx * (1.5 + r.v * .28), r.z + fz * (1.5 + r.v * .28), 1.9); // Stadtführungen laufen trotz Sperre weiter: sie springen beiseite
  // Schirme am Weg klappen zur Seite, bevor sie zwischen Kamera und Rad hängen
  const weg = [], K = g.ctx.camera.position, ax = r.x + fx * 2.5, az = r.z + fz * 2.5, kx = K.x - ax, kz = K.z - az, kl = kx * kx + kz * kz || 1; F.nahe?.(ax + kx / 2, az + kz / 2, 7, (x, z, R, y, h) => { if (h < 1.9) return; const t = klemm(((x - ax) * kx + (z - az) * kz) / kl, 0, 1.12), qx = x - ax - kx * t, qz = z - az - kz * t, d = hypot(qx, qz); if (d < 2.1) weg.push(d > .05 ? [x, z, qx / d, qz / d] : [x, z, -fz, fx]); }); for (const [x, z, qx, qz] of weg) F.knock(x, z, .05, qx * 7, qz * 7);
  if (!n) return; r.v *= 1 - min(.3, n * .07); s.wackel += .03 * n; s.beben = max(s.beben ?? 0, .16); if ((s.cafeT ?? -9) < s.zeit) { s.cafeT = s.zeit + 7; s.hud.pop({ x: r.x, y: r.y + 1.6, z: r.z }, aus(SPRUECHE.cafe), 'schlecht'); }
}

// ---------------------------------------------------------------- Punkte
function punkte(g, n, pos, text, cls = 'gut') { const s = g.s; n = max(round(n / 5) * 5, -(g.points ?? 0)); g.score(n); s.hud.pop({ x: pos.x, y: (pos.y ?? 0) + 2, z: pos.z }, text ?? (n > 0 ? '+' : '') + n, cls); return n; }
function zustellen(g, p, o) {
  const s = g.s, z = p.z; if (z.fertig) return; z.fertig = true; z.unterwegs = false; z.lose = null; if (s.ziel === z) s.ziel = null; p.ort = p.art === 'huhn' || p.art === 'kugel' || p.b ? 'da' : 'kiste'; const b = p.b; if (b) { p.t = 0; const rr = z.balkon ? .5 : .8, n = hypot(b.x - z.mx + b.vx * .06, b.z - z.mz + b.vz * .06), q = n > rr ? rr / n : 1; p.gx = p.lagx = z.mx + (b.x - z.mx + b.vx * .06) * q; p.gz = p.lagz = z.mz + (b.z - z.mz + b.vz * .06) * q; b.rest = true; b.vx = b.vy = b.vz = 0; }
  s.kette = s.ketteT > 0 ? s.kette + 1 : 1; s.beste = max(s.beste, s.kette); s.ketteT = s.ketteMax = max(10, KETTE_MAX - (s.kette - 1) * .35); s.mal = min(3, 1 + (s.kette - 1) * .25); s.stat.treffer++; s.hud.puls();
  let n = (z.balkon ? 150 : 100) + (z.sonder && z.art === z.sonder ? 100 : 0), teile = []; const P = { x: z.mx, y: z.my + .4, z: z.mz };
  if (o.halb) n *= .5; if (o.voll) { n += 50; teile.push('Volltreffer'); s.stat.volltreffer++; } if (o.bande) { n += 25; teile.push('Über Bande'); } const w = o.weit ?? 0; if (w > 9) { n += min(100, (w - 9) * 6); if (w > 14) teile.push(`${round(w)}-Meter-Wurf`); s.stat.weit = max(s.stat.weit, w); } if (p.v0 > 10.4) { n += 25; teile.push('Vollgas'); } if (z.versuch > 1) n *= .7; if (z.express) { n *= 2; teile.unshift('Express ×2'); s.hud.ruf('Express geschafft!', 'Doppelte Punkte. Käthe ist kurz stolz.', 2000); }
  if (s.schluss) { n *= 2; teile.unshift('Schlusswurf ×2'); s.fertigT = 1.7; s.hud.ruf('Drin!', 'Mit dem Gong. Käthe hat’s genau gesehen.', 1700); }
  n = punkte(g, n * s.mal, P, null, 'gross'); if (o.text) teile.unshift(o.text); teile.slice(0, 3).forEach((t, i) => setTimeout(() => g.running && s.hud.pop(P, t, 'gut', i + 1), 130 + i * 170)); z.express = 0;
  ton(g, 'coin', .9, .9 + min(10, s.kette) * .07); ton(g, 'success', .55, 1 + s.kette * .02); s.ruck = .13; s.beben = max(s.beben ?? 0, .12); for (let i = 0; i < (o.voll ? 60 : 34); i++) teil(s, P.x, P.y, P.z, zuf(-2.4, 2.4) + z.nx * 1.4, zuf(2, 6), zuf(-2.4, 2.4) + z.nz * 1.4, aus(['#f2b632', '#c23a2c', '#1c8f86', '#fff3d6', '#5b8fd8']), zuf(.05, .1), zuf(.9, 1.7));
  z.person?.play(aus(['cheer', 'clap', 'wave']), {}); danke(g, z); z.person?.face?.('froh', 4); s.hud.besonders();
  if (p.art === 'huhn') setTimeout(() => g.running && s.hud.pop(P, 'Gack. (Danke.)', '', 4), 900);
  if (s.adr.every((q) => q.fertig) && !s.schluss) { s.fertigT = 1.6; const rest = floor(g.left ?? 0); s.hud.ruf('Feierabend!', `Alle zwölf zugestellt. ${rest} Sekunden übrig, das macht +${rest * 20}.`, 4000); g.score(rest * 20); ton(g, 'cheer', .8); }
}
/** Dank der Kundschaft als Blase im Bild (eine 3D-Blase steckt so nah an der Hauswand halb im Mauerwerk) */
function danke(g, z) { const p = z.person?.object3d.position, t = aus(z.dank); if (!p) return; const o = { x: p.x, y: p.y + 2.05, z: p.z }; setTimeout(() => { if (!g.running) return; g.s.hud.sag(o, t); z.person.speak?.(1.8); g.ctx.audio.voice?.(z.wer, t, { pos: o, max: 1.8, vol: .8 }); }, 950); } // erst die Punkte, dann der Dank
function ende(g, alle) {
  const s = g.s, n = s.stat.treffer; g.ctx.time.scale = 1; g.ctx.audio.music(null); s.zielen = false; s.arm = 0; s.lauf?.setVolume?.(0); s.wind?.setVolume?.(0); s.hud.rand.style.opacity = 0; lichter(g); const huhn = s.adr.find((z) => z.sonder === 'huhn'), t = n === 12 ? 'Alle zwölf zugestellt. Käthe sagt: „Nu, geht doch.“' : `${n} von 12 zugestellt${n < 4 ? '. Der Rest lag „beim Nachbarn“' : ''}.`;
  g.finish(g.points ?? 0, { text: { de: `${t} Längste Kette: ${s.beste}. ${huhn.fertig ? 'Das Huhn gibt vier Sterne.' : 'Das Huhn wohnt jetzt bei dir.'}` } });
}

// ---------------------------------------------------------------- Regeln: Kette, Express, Einbahnstraße, Endspurt
/** Kundschaft und Bolle bewegen sich, auch noch im Schlussbild */
function kundschaft(g, dt) {
  const s = g.s, r = s.rad;
  for (const z of s.adr) { const p = z.person, d = hypot(z.mx - r.x, z.mz - r.z); if (!p) continue; const an = d < 75; if (p.object3d.visible !== an) { p.object3d.visible = an; if (an && !z.fertig) p.play('wave', {}); } if (an) { if (!z.fertig) p.lookAt?.(s.rad.g); p.update(dt); } } s.bolle.object3d.visible = hypot(276 - r.x, 58 - r.z) < 90; if (s.bolle.object3d.visible) s.bolle.update(dt);
}
function regeln(g, dt, echt) {
  kundschaft(g, dt);
  const s = g.s, r = s.rad, { world } = g; if (s.fertigT) { s.fertigT -= echt; if (s.fertigT <= 0) ende(g, true); return; }
  if (s.kette) { s.ketteT -= dt; if (s.ketteT <= 0) { if (s.kette > 2) s.hud.pop({ x: r.x, y: r.y + 2, z: r.z }, 'Kette gerissen', 'schlecht'); s.kette = 0; s.mal = 1; } }
  // Eilauftrag
  for (const z of s.adr) if (z.express) { z.express -= dt; if (z.express <= 0 || z.fertig) z.express = 0; } if ((s.exT -= dt) <= 0) { s.exT = 34; const l = s.adr.filter((z) => !z.fertig && !z.lose && !z.unterwegs && hypot(z.mx - r.x, z.mz - r.z) > 55 && hypot(z.mx - r.x, z.mz - r.z) < 230); if (l.length && g.left > 24) { const z = aus(l), d = hypot(z.mx - r.x, z.mz - r.z); z.express = min(30, 9 + d * .13); s.hud.ruf(`Eilauftrag: ${z.kurz}`, `Doppelte Punkte, wenn du es in ${round(z.express)} Sekunden schaffst.`, 2600); ton(g, 'chime', .8); } }
  // Einbahnstraße
  if ((s.tE = (s.tE ?? 0) - dt) <= 0) { s.tE = .15; const q = world.roads.nearest(r.x, r.z, 5, (e) => e.c <= 6), ow = q?.edge.ow && q.edge.len > 12 && cos(q.heading - r.h) < -.5 && r.v > 2; s.falsch = ow ? s.falsch + .15 : max(0, s.falsch - .08); if (s.falsch > .7 && s.bussT <= 0) { s.bussT = 25; punkte(g, -50, { x: r.x, y: r.y, z: r.z }, '−50 Verwarngeld', 'schlecht'); ton(g, 'whistle', .9); s.hud.ruf('Einbahnstraße!', 'Macht fuffzich Punkte. Jetzt isses bezahlt, fahr durch.', 2300); s.bolle.play('wave', { once: true }); s.bolle.say(aus(SPRUECHE.bolle), 3); } } s.bussT -= dt;
  // Huhn meckert
  const h = s.pakete.find((p) => p.art === 'huhn' && p.ort === 'kiste'); if (h && (s.gack -= dt) <= 0) { s.gack = zuf(5, 11); gack(g, r, .6); s.huhnRuck = .5; s.hud.pop({ x: r.x - sin(r.h) * .5, y: r.y + 1.6, z: r.z - cos(r.h) * .5 }, aus(SPRUECHE.huhn), ''); } s.huhnRuck = max(0, (s.huhnRuck ?? 0) - dt);
  // Tintenspur
  if (s.spur > 0) { s.spur -= dt; if ((s.spurD = (s.spurD ?? 0) + r.v * dt) > .55) { s.spurD = 0; klecks(s, r.x + zuf(-.2, .2) + sin(r.h) * .9, r.y, r.z + zuf(-.2, .2) + cos(r.h) * .9, zuf(.1, .24)); } }
  // Endspurt
  const L = g.left ?? 99; if (L < 20 && !s.glocke) { s.glocke = true; ton(g, 'churchbell', .7); s.hud.ruf('Es läutet!', 'Noch zwanzig Sekunden bis Feierabend.', 2200); g.ctx.audio.music('tense'); } if (L < 10) { if (floor(L) < s.letzte) { s.letzte = floor(L); ton(g, 'count', .8, 1 + (10 - L) * .03); if (s.letzte % 3 === 0) ton(g, 'churchbell', .5); } s.hud.rand.style.opacity = (.45 + .4 * abs(sin(L * PI))).toFixed(2); }
}

// ---------------------------------------------------------------- Dackel
function hunde(g, dt) {
  const s = g.s, r = s.rad, { world } = g, huhn = s.pakete.some((p) => p.art === 'huhn' && p.ort === 'kiste');
  for (const h of s.hunde) {
    const dx = r.x - h.x, dz = r.z - h.z, d = hypot(dx, dz); h.t += dt; h.g.visible = d < 110; if (d > 130 && h.art !== 'schlaf') { Object.assign(h, { x: h.hx, z: h.hz, h: h.hh, art: 'schlaf', wach: false, v: 0 }); } let ziel = 0, tx = r.x, tz = r.z;
    if (h.art === 'schlaf') { if (h.t > 0 && d < (huhn ? 24 : 11) && abs(r.v) > 2 && !s.fertigT) { h.art = 'auf'; h.t = 0; h.wach = true; ton(g, 'bark', .9, 1.2, { x: h.x, y: h.y, z: h.z }); s.hud.pop({ x: h.x, y: h.y + 1, z: h.z }, huhn ? 'Huhn?!' : 'Wuff!', ''); } }
    else if (h.art === 'auf') { h.h += dreh(atan2(-dx, -dz) - h.h) * zu(12, dt); if (h.t > .4) { h.art = 'jagt'; h.t = 0; } }
    else if (h.art === 'jagt') { ziel = h.t < 6 ? huhn ? 11.2 : 10.4 : 7.5; if ((h.bell -= dt) <= 0) { h.bell = zuf(.5, 1.1); if (d < 40) ton(g, 'bark', .6, zuf(1.1, 1.4), { x: h.x, y: h.y, z: h.z }); } if (d < 1.5 && r.hund <= -1.5 && !s.fertigT) { h.art = 'haengt'; h.t = 0; r.hund = 1.8; s.wackel += .22; s.hud.ruf(`${h.name} hat dein Hosenbein!`, huhn ? 'Eigentlich wollte er das Huhn.' : 'Tipp: Prospekt werfen, dann apportiert er.', 1900); ton(g, 'bark', 1, 1.3); ton(g, 'squeak', .5); } if (h.t > 9 || d > 60) { h.art = 'heim'; h.t = 0; } }
    else if (h.art === 'haengt') { h.x = r.x + sin(r.h) * 1.35 + cos(r.h) * .3; h.z = r.z + cos(r.h) * 1.35 - sin(r.h) * .3; h.h = r.h + sin(h.t * 22) * .2; ziel = abs(r.v); if (h.t > 1.8) { h.art = 'heim'; h.t = 0; s.hud.pop({ x: h.x, y: h.y + .9, z: h.z }, 'Stoff erbeutet', ''); } }
    else if (h.art === 'holt') { const b = h.beute?.b; if (!b || h.t > 6) { h.art = 'heim'; h.t = 0; } else { tx = b.x; tz = b.z; const q = hypot(tx - h.x, tz - h.z); ziel = q > .7 ? 10 : 0; if (q < .8 && !h.hatIhn) { h.hatIhn = true; s.hud.pop({ x: h.x, y: h.y + 1, z: h.z }, 'Braver Hund!', 'gut'); ton(g, 'bark', .5, 1.5); } } }
    if (h.art === 'heim') { tx = h.hx; tz = h.hz; h.hatIhn = false; const q = hypot(tx - h.x, tz - h.z); ziel = q > .6 ? 3.2 : 0; if (q < .6 || h.t > 25) { h.art = 'schlaf'; h.wach = false; h.t = -8; } }
    if (h.art !== 'haengt') { h.v += (ziel - h.v) * zu(ziel > h.v ? 4 : 9, dt); if (ziel) { h.h += dreh(atan2(-(tx - h.x), -(tz - h.z)) - h.h) * zu(7, dt); const c = world.collideCircle(h.x - sin(h.h) * h.v * dt, h.z - cos(h.h) * h.v * dt, .3, h.y, .5, .3); h.x = c.x; h.z = c.z; } }
    if (!h.g.visible) continue; h.y = world.ground(h.x, h.z, h.y + 1).y; const sch = h.art === 'schlaf', gal = klemm(h.v / 7, 0, 1); h.ph += dt * (4 + h.v * 1.7) * (h.v > .3 || h.art === 'haengt' ? 1 : 0); h.g.position.set(h.x, h.y + (sch ? -.17 : abs(sin(h.ph)) * .16 * gal), h.z); h.g.rotation.y = h.h; h.leib.rotation.x = sin(h.ph) * .16 * gal; h.leib.scale.z = 1 + sin(h.ph) * .06 * gal; h.beine.forEach((q, i) => { q.rotation.x = sin(h.ph + (i > 1 ? PI * .85 : 0) + (i % 2) * .5) * .95 * min(1, h.v / 3); q.visible = !sch; }); h.kopf.rotation.x += ((sch ? -.3 : h.art === 'auf' ? .35 : 0) - h.kopf.rotation.x) * .15; h.kopf.position.y = sch ? .33 : .4; h.mund.rotation.x = sch ? .12 : -.15 - (h.wach ? max(0, sin(g.time * 17)) * .4 : 0); h.schwanz.rotation.set(-.5, sin(g.time * (h.wach ? 19 : 2)) * .6, 0); if (sch && random() < dt * .5 && d < 30) s.hud.pop({ x: h.x, y: h.y + .8, z: h.z }, 'Zzz', '');
  }
}

// ---------------------------------------------------------------- Fußgänger
function stelle(g, l, weit, nah) {
  const s = g.s, r = s.rad, { world } = g, w0 = r.h; for (let n = 0; n < 24; n++) {
    const a = w0 + (nah ? zuf(-PI, PI) : zuf(-1.1, 1.1)), d = nah ? weit + random() * 26 : zuf(38, 72), px = r.x - sin(a) * d, pz = r.z - cos(a) * d, q0 = world.roads.nearest(px, pz, 18, (e) => e.c >= 3 && e.c <= 5 && e.len > 10); if (!q0) continue; const e = q0.edge, o = world.roads.at(e, q0.s), seit = zuf(-.4, .4) * min(e.w + 2, 9), x = o.x + cos(o.heading) * seit, z = o.z - sin(o.heading) * seit, dr = hypot(x - r.x, z - r.z); if (dr < (nah ? 9 : 34) || world.collideCircle(x, z, .5, world.height(x, z)).hit || s.adr.some((q) => hypot(q.mx - x, q.mz - z) < 2.6)) continue;
    const quer = random() < .3; Object.assign(l, { x, z, y: world.ground(x, z, 60).y, h: quer ? o.heading + PI / 2 * (random() < .5 ? 1 : -1) : o.heading + (random() < .5 ? 0 : PI), art: 'geh', v: zuf(1, 1.6), t: 0, ow: zuf(4, 9), vx: 0, vz: 0, nah: 9, quer }); l.p.object3d.visible = true; l.p.play('idle'); l.p.setSpeed(l.v); setzPerson(l); return true;
  } l.p.object3d.visible = false; l.t = 0; l.art = 'weg'; return false;
}
const setzPerson = (l) => { l.p.object3d.position.set(l.x, l.y, l.z); l.p.object3d.rotation.y = l.h; };
function umwerfen(g, l, vx, vz) { l.art = 'lieg'; l.t = 0; l.vx = vx; l.vz = vz; l.p.play('dead', { once: true }); l.p.say(aus(l.luther ? SPRUECHE.luther : SPRUECHE.um), 2.8); }
function leute(g, dt) {
  const s = g.s, r = s.rad, { world } = g, fx = -sin(r.h), fz = -cos(r.h);
  for (const l of s.leute) {
    l.t += dt; if (l.art === 'weg') { if (l.t > .7) stelle(g, l); continue; } const dx = l.x - r.x, dz = l.z - r.z, d = hypot(dx, dz), vor = dx * fx + dz * fz, seit = dx * cos(r.h) - dz * sin(r.h);
    if (d > 85 || vor < -26) { stelle(g, l); continue; }
    if (l.art === 'geh') {
      l.x -= sin(l.h) * l.v * dt; l.z -= cos(l.h) * l.v * dt; if (l.t > l.ow) { l.t = 0; l.h += l.quer ? PI : zuf(-.3, .3); } const c = world.collideCircle(l.x, l.z, .4, l.y); if (c.hit) { l.x = c.x; l.z = c.z; l.h = atan2(-c.nx, -c.nz) + zuf(-.8, .8); l.t = 0; }
      const kommt = vor > 0 && vor < (s.klingel > 0 ? 17 : 3 + abs(r.v) * .42) && abs(seit) < (s.klingel > 0 ? 2.6 : 1.15) && r.v > 2.5; if (kommt) { l.art = 'spring'; l.t = 0; const w = seit >= 0 ? 1 : -1, k = s.klingel > 0 ? 4.6 : 3.7; l.vx = cos(r.h) * w * k; l.vz = -sin(r.h) * w * k; l.p.play('jump', { once: true }); if (random() < .75 && s.redeT < s.zeit) { s.redeT = s.zeit + .9; l.p.say(aus(s.klingel > 0 ? SPRUECHE.klingel : l.luther ? SPRUECHE.luther.slice(1) : SPRUECHE.weg), 1.8); } }
    } else if (l.art === 'spring') { const c = world.collideCircle(l.x + l.vx * dt, l.z + l.vz * dt, .35, l.y); l.x = c.x; l.z = c.z; l.h += dreh(atan2(dx, dz) - l.h) * zu(9, dt); if (l.t > .55) { l.art = 'guck'; l.t = 0; l.p.play('idle'); l.p.setSpeed(0); } } else if (l.art === 'guck') { l.h += dreh(atan2(dx, dz) - l.h) * zu(6, dt); if (l.t > 1.6) { l.art = 'geh'; l.t = 0; l.p.setSpeed(l.v); } } else if (l.art === 'lieg') { l.x += l.vx * dt; l.z += l.vz * dt; l.vx *= exp(-5 * dt); l.vz *= exp(-5 * dt); if (l.t > 2.6) { l.art = 'guck'; l.t = 0; l.p.play('idle'); l.p.setSpeed(0); } }
    // Kontakt und Haarscharf
    if (l.art !== 'lieg') { const sg = klemm(vor, -.9, 1.3), ab = hypot(dx - fx * sg, dz - fz * sg); if (ab < .62 && abs(r.v) > 1.5 && !s.fertigT) { umwerfen(g, l, fx * r.v * .5 + (seit > 0 ? 1 : -1) * cos(r.h), fz * r.v * .5 - (seit > 0 ? 1 : -1) * sin(r.h)); r.v *= .5; s.wackel += .24; s.stat.umgefahren++; s.beben = .3; ton(g, 'hit', .8); punkte(g, -25, l, '−25 Entschuldigung', 'schlecht'); s.ketteT -= 2; } else if (ab < l.nah) l.nah = ab; if (vor < -1.2 && l.nah < 1.5 && !l.gez) { l.gez = true; if (r.v > 7) { punkte(g, 10, l, 'Haarscharf +10'); if (s.kette) s.ketteT = min(s.ketteMax, s.ketteT + 1.2); ton(g, 'whoosh', .4, 1.5); } } if (d > 12) { l.gez = false; l.nah = 9; } }
    l.y += (world.ground(l.x, l.z, l.y + .8).y - l.y) * zu(12, dt); setzPerson(l); if (l.art === 'spring') l.p.object3d.position.y += sin(min(1, l.t / .55) * PI) * .35; l.p.update(dt);
  }
}

// ---------------------------------------------------------------- "Blitz & Weg": Lieferwagen in der Einbahnstraße
function wagen(g, dt) {
  const s = g.s, w = s.wagen, r = s.rad, W = w.weg; if (W.length < 2) return; w.warte -= dt; if (w.warte > 0) return;
  const a = W[w.i], b = W[w.i + 1]; if (!b) { w.i = 0; w.d = 0; w.warte = 7; w.g.visible = false; return; } const l = hypot(b.x - a.x, b.z - a.z) || .01, dx = r.x - w.x, dz = r.z - w.z, lx = dx * cos(w.h) - dz * sin(w.h), lz = -(dx * sin(w.h) + dz * cos(w.h)), dir = atan2(-(b.x - a.x), -(b.z - a.z)); // lz: vor dem Wagen
  const blockiert = lz > 0 && lz < 11 && abs(lx) < 2; w.v += ((blockiert ? 2.2 : 6.5) - w.v) * zu(2.5, dt); w.hup -= dt; if (blockiert && w.hup <= 0) { w.hup = 2.2; ton(g, 'horn', .7, .9, { x: w.x, y: 2, z: w.z }); s.hud.pop({ x: w.x, y: g.y(w.x, w.z) + 2.6, z: w.z }, 'Möööp!', ''); } w.d += w.v * dt; if (w.d >= l) { w.d -= l; w.i++; } const t = min(1, w.d / l); w.x = a.x + (b.x - a.x) * t; w.z = a.z + (b.z - a.z) * t; if (!w.g.visible) { w.h = dir; w.g.visible = true; } w.h += dreh(dir - w.h) * zu(4, dt); w.g.position.set(w.x, g.world.height(w.x, w.z), w.z); w.g.rotation.y = w.h;
  if (abs(lx) < 1.4 && abs(lz) < 3.3 && r.stoss <= 0 && hypot(dx, dz) < 5) { const sd = abs(lx) / 1.4 > abs(lz) / 3.3; r.stoss = .6; const an = abs(r.v) + w.v; if (sd) { r.x += cos(w.h) * Math.sign(lx) * (1.45 - abs(lx)); r.z -= sin(w.h) * Math.sign(lx) * (1.45 - abs(lx)); r.v *= .6; } else { r.v = -r.v * .3; r.x -= sin(w.h) * Math.sign(lz) * .5; r.z -= cos(w.h) * Math.sign(lz) * .5; } rums(g, min(7, an * .6)); s.hud.ruf('Blitz & Weg', '„Wir waren da. Sie standen im Weg.“', 1700); }
}

// ---------------------------------------------------------------- Bild: Rad, Fracht, Lichter, Teilchen, Kamera
const gack = (g, p, v) => ton(g, 'pb_gack', .7 * v, zuf(.92, 1.12));
/** Hühnerstimme: drei kurze "gock", dann ein langes "gaaack" */
function gackKlang(ac, out, o) {
  const t0 = o.t ?? ac.currentTime, k = o.rate ?? 1, bp = ac.createBiquadFilter(), b2 = ac.createBiquadFilter(), sum = ac.createGain(), alle = []; bp.type = b2.type = 'bandpass'; bp.frequency.value = 1150 * k; bp.Q.value = 2.2; b2.frequency.value = 2700 * k; b2.Q.value = 3; bp.connect(sum); b2.connect(sum); sum.gain.value = 1.5; sum.connect(out);
  for (const [t, d, f0, f1, v] of [[0, .07, 430, 330, .55], [.13, .07, 450, 340, .6], [.26, .3, 520, 900, 1]]) { const s = ac.createOscillator(), e = ac.createGain(), a = t0 + t / k, l = d / k; s.type = 'sawtooth'; s.frequency.setValueAtTime(f0 * k, a); s.frequency.exponentialRampToValueAtTime(f1 * k, a + l * .35); s.frequency.exponentialRampToValueAtTime(f0 * .85 * k, a + l); e.gain.setValueAtTime(0, a); e.gain.linearRampToValueAtTime(v * .5, a + .012); e.gain.setValueAtTime(v * .5, a + l * .55); e.gain.exponentialRampToValueAtTime(.001, a + l + .03); s.connect(e); e.connect(bp); e.connect(b2); s.start(a); s.stop(a + l + .05); alle.push(s); }
  return { dur: .65 / k, stop: (z = 0) => alle.forEach((s) => { try { s.stop(ac.currentTime + z); } catch { /* schon still */ } }) };
}
function zeige(g, dt) {
  const s = g.s, r = s.rad, a = abs(r.v), h = s.belag * min(1, a / 9), t = g.time; r.g.position.set(r.x, r.y + (sin(t * 47) * .5 + sin(t * 31)) * .011 * h, r.z); r.g.rotation.set(r.nick, r.h, 0); r.k.rotation.z = r.neig + sin(t * 39) * .008 * h; r.k.rotation.x = sin(t * 43) * .006 * h;
  r.rv.rotation.x = -r.ph / .25; r.rh.rotation.x = -r.ph / .33; r.kurbel.rotation.x = -r.ph * 1.9; r.lenker.rotation.y = r.gabel.rotation.y = -r.st * .5 * klemm(1.3 - a / 16, .3, 1); r.wimpel.rotation.y = sin(t * (6 + a)) * .22 + r.st * .3; r.wimpel.rotation.z = -.5 * (1 - min(1, a / 5)); s.fahrer.update(dt);
}
function fracht(g, dt) {
  const s = g.s, r = s.rad, K = KISTE; r.g.updateMatrixWorld(true); const B = r.k.matrixWorld; let n = 0, kugel = false, huhn = false, tinte = false;
  const zeigen = s.zielen && s.ziel?.paket; for (const p of s.pakete) {
    if (p.art === 'kugel') { kugel = true; if (p === zeigen) inHand(s, s.kugel); else if (p.ort === 'kiste') { V.set(s.kx * .19, K.y + .17, K.z - .27).applyMatrix4(B); s.kugel.position.copy(V); s.kugel.rotation.set(r.nick, r.h, -s.kx * 1.4); } else { s.kugel.position.set(p.b.x, p.b.y, p.b.z); s.kugel.rotation.x += hypot(p.b.vx, p.b.vz) / .17 * dt * -1; } s.kisten.setMatrixAt(p.i, NULL); continue; }
    if (p.art === 'huhn') { huhn = true; s.hP = p; s.kisten.setMatrixAt(p.i, NULL); continue; } if (p.art === 'tinte') { tinte = true; if (p === zeigen) inHand(s, s.tinte); else if (p.ort === 'kiste') { V.set(-.16, K.y + .02, K.z - .28 + (abs(s.kx) > 9 ? 0 : 0)); const f = Math.floor(n / 4), e = n % 4; V.set(e % 2 ? .18 : -.18, K.y + .02 + f * .235, K.z + (e > 1 ? .29 : .02)); n++; V.y += huepf(s, 5) * .7; V.applyMatrix4(B); s.tinte.position.copy(V); s.tinte.quaternion.setFromRotationMatrix(B); } else { s.tinte.position.set(p.b.x, p.b.y - .14, p.b.z); s.tinte.rotation.set(p.rx * .4, p.ry, p.rz * .4); } s.tinte.scale.setScalar(.84); s.kisten.setMatrixAt(p.i, NULL); continue; }
    if (p.weg) continue; const [w, h, l] = p.gr; if (p === zeigen) { handOrt(s, V); Q.setFromAxisAngle(Y, r.h + .3); } else if (p.ort === 'kiste') { const f = floor(n / 4), e = n % 4; V.set(e % 2 ? .18 : -.18, K.y + h / 2 + .01 + f * .235, K.z + (e > 1 ? .29 : .02)); V.y += huepf(s, p.i); n++; V.applyMatrix4(B); Q.setFromRotationMatrix(B); Q.multiply(Q2.setFromEuler(E.set(huepf(s, p.i + 3) * 1.6, p.ry, huepf(s, p.i + 7) * 1.6))); } else { V.set(p.b.x, p.b.y + (p.b.rest ? h / 2 - p.b.r : 0), p.b.z); Q.setFromEuler(E.set(p.rx, p.ry, p.rz)); }
    s.kisten.setMatrixAt(p.i, M.compose(V, Q, S.set(w, h, l)));
  } for (const i of s.alteI ?? []) if (!s.pakete.some((p) => p.i === i)) s.kisten.setMatrixAt(i, NULL); s.alteI = s.pakete.map((p) => p.i); s.kisten.instanceMatrix.needsUpdate = true; s.kugel.visible = kugel; s.tinte.visible = tinte;
  // Huhn
  const H = s.huhn, p = s.hP; H.g.visible = huhn; if (huhn) { let fl = 0, k = 0; const t = g.time; if (p === zeigen) { inHand(s, H.g); H.g.position.y -= .3; H.g.rotation.y = r.h; fl = 1; } else if (p.ort === 'kiste') { V.set(0, K.y + .03 + Math.ceil(n / 4) * .235 + huepf(s, 2) * 1.5, K.z + .16).applyMatrix4(B); H.g.position.copy(V); H.g.quaternion.setFromRotationMatrix(B); H.g.rotateY(sin(t * .7) * .5); fl = s.wackel * .8 + s.huhnRuck; k = sin(t * 2.3) * .4; } else if (p.ort === 'da') { H.g.position.set(p.lagx ?? p.z.mx, p.z.my, p.lagz ?? p.z.mz); H.g.rotation.set(0, p.z.ry + PI + sin(t * .8) * .8, 0); k = max(0, sin(t * 3)) * .6; } else { H.g.position.set(p.b.x, p.b.y - .2, p.b.z); H.g.rotation.set(-.2, atan2(-p.b.vx, -p.b.vz), 0); fl = 1; } H.kopf.rotation.set(k * .4 + sin(t * 9) * .08, k, 0); H.kopf.position.z = -.18 - abs(sin(t * 4.5)) * .03; H.flueg.forEach((f, i) => { f.rotation.z = (i ? -1 : 1) * (.08 + fl * (.8 + sin(t * 34) * .8)); }); }
}
const huepf = (s, i) => max(0, sin(s.zeit * 26 + i * 2.1)) * .085 * klemm(s.wackel - .12, 0, 1);
function handOrt(s, out) { const h = s.fahrer.hand?.(s.armS > 0 ? 'right' : 'left'); if (h) { h.getWorldPosition(out); out.y += .12; } else hand(s, out); return out; }
function inHand(s, o) { handOrt(s, o.position); o.rotation.set(0, s.rad.h, 0); }
function lichter(g) {
  const s = g.s, t = s.zeit ?? 0; for (const z of s.adr) { const i = z.i, an = z === s.ziel, aus2 = z.fertig || z.lose; if (aus2) { s.ringe.setMatrixAt(i, NULL); s.ringe.setMatrixAt(i + s.adr.length, NULL); s.saeulen.setMatrixAt(i, NULL); continue; } const R = z.balkon ? .62 : 1.12, p = (t * .8 + i * .3) % 1, d = hypot(z.mx - s.rad.x, z.mz - s.rad.z), nah = klemm(d / 45, .35, 1); C.set(an ? s.zone && s.zielen ? '#6dff5a' : '#fff0c4' : z.express ? '#ffc21a' : z.sonder && z.art === z.sonder ? { huhn: '#ff7d5a', kugel: '#b58aff', tinte: '#5e92ff' }[z.art] : '#ffd34d'); const k = R * (an ? 1 + sin(t * 9) * .06 : 1); s.ringe.setMatrixAt(i, M.makeScale(k, 1, k).setPosition(z.mx, z.my + .05, z.mz)); s.ringe.setColorAt(i, C); const q = R * (.2 + p * .9); s.ringe.setMatrixAt(i + s.adr.length, M.makeScale(q, 1, q).setPosition(z.mx, z.my + .045, z.mz)); s.ringe.setColorAt(i + s.adr.length, C); const h = (z.balkon ? 6 : 9) * nah * (1 + sin(t * 2 + i) * .05); s.saeulen.setMatrixAt(i, M.makeScale(R * .95, h, R * .95).setPosition(z.mx, z.my + .05, z.mz)); s.saeulen.setColorAt(i, C); }
  s.kaesten.forEach((z, i) => { const d = hypot(z.mx - s.rad.x, z.mz - s.rad.z); if (z.fertig || d > 90) { s.zettel.setMatrixAt(i, NULL); return; } const an = z === s.ziel, k = (an ? 1.45 : 1) * klemm(d / 16, 1, 2.6), y = z.my + .42 + .14 * k + sin(t * 3.4 + i) * .07; Q.setFromAxisAngle(Y, atan2(s.rad.x - z.mx, s.rad.z - z.mz) + sin(t * 2.2 + i) * .5); s.zettel.setMatrixAt(i, M.compose(V.set(z.mx + z.nx * .1, y, z.mz + z.nz * .1), Q, S.set(k, k, k))); s.zettel.setColorAt(i, C.set(an ? s.zone && s.zielen ? '#6dff5a' : '#ffffff' : '#ffe07a')); });
  for (const m of [s.ringe, s.saeulen, s.zettel]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } s.punkte.visible = s.fleck.visible = !!s.zielen; if (s.zielen) for (const m of [s.punkte, s.fleck]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
}
function teil(s, x, y, z, vx, vy, vz, farbe, gr, T, g = 9, wid = 1.2) { const i = s.fi = (s.fi + 1) % s.fl.length; Object.assign(s.fl[i], { x, y, z, vx, vy, vz, gr, t: T, T, g, wid, a: random() * 6, b: random() * 6, w: zuf(-9, 9), boden: y - 4 }); s.flitter.setColorAt(i, C.set(farbe)); s.flitter.instanceColor.needsUpdate = true; }
const staub = (s, x, y, z, n, f) => { for (let i = 0; i < n; i++) teil(s, x, y, z, zuf(-1.6, 1.6), zuf(.4, 2), zuf(-1.6, 1.6), f, zuf(.05, .13), zuf(.3, .6), 3, 3); }, feder = (s, x, y, z) => teil(s, x, y, z, zuf(-1, 1), zuf(-.2, 1), zuf(-1, 1), '#f7efdf', .09, 1.6, 1.2, 2.4);
function klecks(s, x, y, z, gr, wand) { const i = s.ki = (s.ki + 1) % 130; if (wand) Q.setFromEuler(E.set(0, wand.ry, random() * 6, 'YXZ')); else Q.setFromEuler(E.set(-PI / 2, random() * 6, 0, 'YXZ')); E.order = 'XYZ'; s.klecks.setMatrixAt(i, M.compose(V2.set(x, wand ? y : y + .025 + (i % 7) * .002, z), Q, S.set(gr, gr, 1))); s.klecks.instanceMatrix.needsUpdate = true; }
function flitter(s, dt) { let an = false; for (let i = 0; i < s.fl.length; i++) { const q = s.fl[i]; if (q.t <= 0) { if (!q.leer) { q.leer = true; s.flitter.setMatrixAt(i, NULL); an = true; } continue; } q.leer = false; an = true; q.t -= dt; const d = exp(-q.wid * dt); q.vx *= d; q.vz *= d; q.vy = q.vy * d - q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.a += q.w * dt; q.b += q.w * .7 * dt; const k = q.gr * min(1, q.t / q.T * 3); s.flitter.setMatrixAt(i, M.compose(V2.set(q.x, q.y, q.z), Q.setFromEuler(E.set(q.a, q.b, 0)), S.set(k, k * .65, k))); } if (an) s.flitter.instanceMatrix.needsUpdate = true; }

function kamera(g, c, dt) {
  const s = g.s, r = s.rad, { world, input: I, ctx } = g, z = s.ziel, ziel = s.zielen; if (!s.hud) return; const L = I.look ?? { x: 0, y: 0 };
  if (ziel) { const w = z ? atan2(-(z.mx - r.x), -(z.mz - r.z)) + s.versatz * .6 : s.blick; s.blick = dreh(s.blick + dreh(w - s.blick) * zu(7.5, dt)); s.frei = 0; } else { if (abs(L.x) > .5 && g.running) { s.blick -= L.x * .0024 * ctx.settings.sens; s.frei = .9; s.nickM = klemm((s.nickM ?? 0) + L.y * .0018, -.25, .45); } s.frei -= dt; const w = r.h - r.st * .22 * min(1, abs(r.v) / 6) + (r.v < -.6 ? 0 : 0); if (s.frei <= 0) { s.blick = dreh(s.blick + dreh(w - s.blick) * zu(s.wurfT < .5 ? 2.2 : 4.6, dt)); s.nickM = (s.nickM ?? 0) * exp(-2 * dt); } }
  const schnell = klemm((abs(r.v) - 8.5) / 4.5, 0, 1), dist = ziel ? 5.7 : 5.6 + schnell * .8, hoch = ziel ? (z?.balkon ? 2.5 : 3.15) : 2.8 + (s.nickM ?? 0) * 6, seit = ziel ? 1.75 : 0, fx = -sin(s.blick), fz = -cos(s.blick), rx = cos(s.blick), rz = -sin(s.blick); s.kSeit = (s.kSeit ?? 0) + (seit - (s.kSeit ?? 0)) * zu(8, dt); s.kHoch = (s.kHoch ?? hoch) + (hoch - (s.kHoch ?? hoch)) * zu(7, dt); s.kDist = (s.kDist ?? dist) + (dist - (s.kDist ?? dist)) * zu(6, dt);
  // Strahl vom Rad zur Kamera. Steht eine Wand im Rücken, schwenkt die Kamera zur Seite, statt sich von oben aufs Rad zu drücken
  const px = r.x, py = r.y + 1.75, pz = r.z, ox = -fx * s.kDist + rx * s.kSeit, oz = -fz * s.kDist + rz * s.kSeit, l = hypot(ox, s.kHoch - 1.75, oz); O.set(px, py, pz); const richte = (w) => D.set((ox * cos(w) + oz * sin(w)) / l, (s.kHoch - 1.75) / l, (oz * cos(w) - ox * sin(w)) / l), platz = (w) => { richte(w); let h = world.raycast(O, D, l + .35, { noTerrain: true }); if (h?.collider?.type === 'circle' && h.collider.r < .4) h = world.raycast(O, D, l + .35, { noTerrain: true, skip: h.collider }); /* Laternen und Poller reißen sie nicht nach vorn */ return h ? max(1.1, h.dist - .4) : l; };
  if ((s.kT = (s.kT ?? 0) - dt) <= 0) { s.kT = .12; let w = 0, m = platz(0); if (m < l * .62) for (const q of [.5, -.5, .95, -.95, 1.35, -1.35]) { const k = platz(q) - abs(q) * 1.15 + (q === s.kSoll ? .7 : 0); if (k > m + .4) { m = k; w = q; } } s.kSoll = w; } s.kDreh = (s.kDreh ?? 0) + ((s.kSoll ?? 0) - (s.kDreh ?? 0)) * zu(ziel ? 6 : 3.5, dt);
  let k = platz(s.kDreh); s.kFrei = s.kFrei == null || k < s.kFrei ? k : s.kFrei + (k - s.kFrei) * zu(4, dt); k = min(l, s.kFrei); c.position.set(px + D.x * k, py + D.y * k + (l - k) * .3, pz + D.z * k); c.position.y = max(c.position.y, world.height(c.position.x, c.position.z) + .5);
  const zy = ziel && z ? (z.my + .5 - py) * .55 : 0; s.kZy = (s.kZy ?? 0) + (zy - (s.kZy ?? 0)) * zu(7, dt); const eng = klemm(k / l, .2, 1), voraus = 5 * eng; /* Wand im Rücken: höher und steiler, das Rad bleibt im Bild */ V2.set(px + fx * voraus + rx * s.kSeit * .6, py + .1 + s.kZy - (1 - eng) * 1.3, pz + fz * voraus + rz * s.kSeit * .6);
  s.beben = max(0, (s.beben ?? 0) - dt * .9); const b = s.beben + s.belag * schnell * .035 + s.wackel * .02, t = s.zeit ?? 0; if (b > 0) { c.position.x += sin(t * 61) * b * .18; c.position.y += sin(t * 53 + 1) * b * .22; V2.y += sin(t * 47) * b * .14; } c.lookAt(V2); c.rotateZ(r.neig * .16 * (ziel ? 0 : 1)); const fov = ziel ? 48 : 63 + schnell * 10; s.fov += (fov - s.fov) * zu(ziel ? 9 : 5, dt); if (abs(c.fov - s.fov) > .02) { c.fov = s.fov; c.updateProjectionMatrix(); } c.updateMatrixWorld(); s.hud.bild(s, c, dt);
}
