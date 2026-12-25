// „Auf der B 2“: Motorradjagd neben dem fahrenden Güterzug, drei Wellen, Sprung über die unfertige Auffahrt aufs Zugdach. Bauten: strasse-bau.js, Zug: zug-bau.js.
// Alles zählt in Wegmetern w der B 2 (Richtung Norden): 330 Brücke über das Gleis · ab 1400 liegt das Gleis 24 m rechts · 2850 Schanze. Am Ende steht der Spieler auf dem Dach von Wagen 10, K.da.zug fährt weiter.
import * as THREE from 'three';
import { zugHolen } from './zug-bau.js';
import { b2Weg, schanze, blitzer, Ladung, Kreise } from './strasse-bau.js';
const { sin, cos, atan2, hypot, min, max, abs, random, exp } = Math, klemm = (v, a, b) => v < a ? a : v > b ? b : v, wk = (a) => atan2(sin(a), cos(a)), rr = (a, b) => a + random() * (b - a), G = 9.8, V = new THREE.Vector3(), U = new THREE.Vector3();
const START = 318, WELLE = [520, 1330, 2080, 2700], RAMPE = 2832, WAGEN = 10, PLATZ = new THREE.Vector3(0, 0, -3);

export default {
  async spiel(K, s) {
    const { ctx } = K, { player, cam, input, audio, world, trains, traffic } = ctx, nochmal = K.versuch > 0, ab = [], tu = (f) => { ab.push(s.merke(f)); return f; }, tick = (f) => ab.push(s.tick(f));
    await s.fade(true, 200); await K.licht(.12); const weg = b2Weg(ctx), q0 = weg.neben(START, 1.6); await world.loadAround?.(q0.x, q0.z, 600);

    // --- Straße frei, Gegengleis frei, Zug auf die Schiene
    ab.push(K.verkehr(0)); for (let w = 100; w < weg.len; w += 380) { const q = weg.at(w); ab.push(s.merke(traffic?.sperre?.({ x: q.x, z: q.z, r: 330, sofort: true }) ?? (() => {}))); }
    const zug = zugHolen(K, { s: 735, speed: 27, neu: true }); let leerT = 0; const gegengleis = () => { for (const z of [...trains.list]) if (z !== zug && z.line === 0 && !z.temp) trains.entferne(z); for (const p of trains.plan ?? []) if (p.line === 0) p.t = max(p.t, trains.zeit + 12); }; gegengleis();
    const S = schanze(K, weg, RAMPE), kasten = blitzer(K, weg, 1235), ladung = new Ladung(K), kreise = new Kreise(K); tu(() => { S.weg(); kasten.weg(); ladung.dispose(); kreise.dispose(); });

    // --- Motorrad. Gas und Lenker laufen über diese Szene: Der Lenker hält sanft die Spur, mit dem Finger gibt es von selbst Gas
    const v = K.wagen('motorrad', q0.x, q0.z, q0.h, { name: 'motorrad', color: ['#23262a', '#c2873a'] }); v.fest = true; v.auto = true; v.exitable = false; v.tempo = 37; K.steige(v, { tempo: 24 });
    const ich = { w: START, d: 1.6, v: 24, soll: 1.6, still: 0, daneben: 0 }, Z = { phase: 'film', welle: 0, anlauf: null, zeit: 0, hinten: 0, hin: 0 }; K.waffe = false; K.sicher = s.zeit + 3; K.zielhilfe = .16; K.knoepfe = [['fire', 'Schuss'], ['rueck', 'Bremse'], ['sprint', 'Klein machen']]; tu(() => { K.knoepfe = null; K.anzeige.root.classList.remove('co-rad'); K.zielhilfe = 0; input.bremse = 0; ctx.ui.prompt('story', null); });
    if (!s.figuren.has('max')) K.figur('max', { x: q0.x, z: q0.z, y: 400, genau: true, sichtbar: false }); // nur für sein Gesicht neben den Sätzen
    K.anzeige.root.classList.add('co-rad'); // Handy: Tacho weg, Sätze ganz unten
    K.tod = null; const miss = (m) => K.sag('max', m);

    let krT = 0, stoss = false; // Rempler nehmen Tempo, aber nie die Fahrt
    const orte = () => { const k = v.pos; for (let i = 0; i < 3; i++) { const q = weg.at(ich.w), f = (k.x - q.x) * -sin(q.heading) + (k.z - q.z) * -cos(q.heading); ich.w = klemm(ich.w + f, 0, weg.len); if (abs(f) < .3) break; } const q = weg.at(ich.w); ich.d = (k.x - q.x) * cos(q.heading) - (k.z - q.z) * sin(q.heading); ich.h = q.heading; ich.v = hypot(v.vel.x, v.vel.z); if (stoss) { stoss = false; const f = -v.vel.x * sin(v.heading) - v.vel.z * cos(v.heading), m = max(f, ich.alt * .74); v.vel.set(-sin(v.heading) * m, v.vel.y, -cos(v.heading) * m); if (v.w) v.w.y *= .3; ich.v = m; } ich.alt = ich.v; };
    const zurueck = () => { const q = weg.neben(ich.w + 6, 1.7); v.place(q.x, q.z, q.h); v.vel.set(-sin(q.h) * 17, 0, -cos(q.h) * 17); ich.soll = 1.7; ich.still = ich.daneben = 0; K.sicher = s.zeit + 2.2; cam.yaw = q.h; cam.snap?.(true); audio.play('swoosh', { vol: .5 }); K.sag('max', K.reihum(['Die Straße ist das Graue. Weiter!', 'Abkürzung? Nein. Zurück auf die Bahn!'])); };
    /** Rand der Fahrbahn wie eine weiche Leitplanke: Wer hinausgerät, wird samt Fahrtrichtung zurückgeschoben */
    const halten = (dt, li, re) => {
      const q = weg.at(ich.w), y = world.ground(q.x, q.z, (ich.deck ?? v.pos.y) + 1.5, 1).y; ich.deck = y; if (v.pos.y < y - .9) { const d = klemm(ich.d, li, re) - ich.d; v.pos.x += cos(q.heading) * d; v.pos.z -= sin(q.heading) * d; v.pos.y = y + .1; v.vel.y = 0; ich.d += d; } // von der Brücke gerutscht: zurück auf die Fahrbahn, sonst fährt man im Damm weiter
      const a = ich.d > re + .7 ? ich.d - re - .7 : ich.d < li - .7 ? ich.d - li + .7 : 0; v.geist = !!a; /* Leitplanken gelten nur von innen: Wer durchgerutscht ist, kommt wieder herein */ if (!a) return; const m = abs(a), s = Math.sign(a) * min(m, max(min(m * 2.2, 7) * dt, min(m - 1.3, 16 * dt))), dreh = wk(ich.h + klemm(a * .07, -.28, .28) - v.heading); v.pos.x -= cos(ich.h) * s; v.pos.z += sin(ich.h) * s; if (dreh * a > 0) { const b = dreh * min(1, dt * 3.5), c = cos(b), e = sin(b), x = v.vel.x, z = v.vel.z; v.heading = wk(v.heading + b); v.vel.x = x * c + z * e; v.vel.z = z * c - x * e; }
    };
    /** Kamera im Sattel: Wer weder Maus noch rechten Stick anfasst, blickt nach vorn, beim Schießen zum nächsten Gegner. Der Rückstoß schöbe sie sonst nach und nach in den Asphalt */
    let blickT = 9; const blick = (dt) => {
      const g = input.gamepad, st = g && !g.klein ? max(abs(g.axes[2] ?? 0), abs(g.axes[3] ?? 0)) : 0; if (abs(input.look.x) + abs(input.look.y) > 1 || st > .16) blickT = 0; else blickT += dt; if (blickT < (input.locked ? 1.6 : .7)) return; let soll = v.heading;
      if (ctx.waffe?.anschlag > 0) { let best = 1.05; for (const q of ctx.waffe.gaeste) { if (!q.gast.treffbar()) continue; const x = q.pos.x - v.pos.x, z = q.pos.z - v.pos.z, l = hypot(x, z); if (l < 4 || l > 75) continue; const a = wk(atan2(-x, -z) - v.heading), n = abs(a) + l * .004; if (n < best) { best = n; soll = v.heading + klemm(a, -.7, .7); } } }
      cam.yaw = wk(cam.yaw + wk(soll - cam.yaw) * (1 - exp(-3.2 * dt))); cam.pitch += (.1 - cam.pitch) * (1 - exp(-3 * dt));
    };
    const lenken = (dt) => {
      const c = v.controls, frei = !player.locked && !ctx.ui.isOpen?.() && input.enabled, film = Z.phase === 'film', x = frei && !film ? input.axis('x') : 0; let gas = film ? .45 : frei ? klemm(input.axis('throttle') || input.axis('y'), -1, 1) : 0; if (input.finger && frei && gas > -.2 && !input.down('back')) gas = max(gas, 1); // Finger: Gas von selbst
      if (Z.gas) gas = max(gas, .8); // vor der Schanze
      const vor = weg.at(ich.w + 6 + ich.v * .35), hv = wk(vor.heading - v.heading), schanzt = Z.welle >= 4, li = schanzt ? klemm((ich.w - RAMPE + 190) / 120, 0, 1) * 3.6 - 3.5 : -3.5, re = 3.5; if (abs(x) > .12) ich.soll = klemm(ich.d, li + .6, re - .4); if (schanzt) ich.soll += (2.6 - ich.soll) * min(1, dt * 1.4);
      const ziel = klemm(ich.soll, li, re), e = klemm((ich.d - ziel) * .055, -.2, .2), fehl = wk(hv + e); let st = klemm(-fehl * 3.4 - (v.w?.y ?? 0) * -.16, -1, 1); const dp = ich.d + ich.v * sin(wk(ich.h - v.heading)) * .42, rand = dp > re ? (dp - re) / 1.2 : dp < li ? (li - dp) / 1.2 : 0, raus = dp > re ? x > -.2 : x < .2, halt = max(1 - min(1, abs(x) * 1.4), rand > 0 && raus ? min(1, rand) : 0, schanzt ? .55 : 0);
      st = st * halt + x * (1 - halt) * klemm(1.05 - ich.v * .011, .55, 1); c.steer = klemm(st, -1, 1); c.throttle = gas; c.brake = 0; c.handbrake = frei && !input.finger && input.down('handbrake') ? 1 : 0; c.boost = frei && input.down('sprint') ? 1 : 0; c.pitch = frei && input.down('yawL') && ich.v < 40 ? 1 : 0; c.yaw = 0; c.horn = frei && input.down('horn');
      if (film) return; ich.still = ich.v < 3.5 ? ich.still + dt : 0; ich.daneben = abs(ich.d) > 6.5 ? ich.daneben + dt : 0; halten(dt, li, re); if (ich.daneben > 1.4 || ich.still > 4.5 && gas > .1) zurueck();
    };

    // --- Gummiband des Zugs: mittlere Wagen neben dem Spieler, vor der Schanze Wagen 10
    let zv = zug.vmax; const ps = () => weg.gleis(ich.w), zugfahrt = (dt) => {
      let w; if (Z.phase === 'flug' || Z.phase === 'dach') w = Z.phase === 'flug' ? zv : 17; else if (Z.welle >= 4) { const rest = max(.4, (RAMPE + S.l - ich.w) / max(14, ich.v)), an = S.gleis + zug.cars[WAGEN].ab + 36 - 1.5 * zv; w = klemm((an - zug.s) / rest, 9, 39); } else w = klemm(ich.v + (ps() + 128 - zug.s) * .22, 9, 39);
      zv += klemm(w - zv, -7 * dt, 7 * dt); zug.vmax = zv; if ((leerT -= dt) <= 0) { leerT = 1.5; gegengleis(); trains.redet = max(trains.redet ?? 0, trains.zeit + 3); /* keine Bahnhofsansage quer über die Fahrbahn */ }
    };
    S.gleis = weg.gleis(RAMPE + 17);

    // --- Schrammen und Rempler
    tu(ctx.bus.on('vehicle:crash', (e) => { if (e.v !== v && e.other !== v || Z.phase !== 'jagd') return; stoss = true; if (krT > 0) return; krT = .5; if (e.force > 2.2) K.treffer(min(16, e.force * 1.3), { x: e.x, y: e.y, z: e.z }); }));
    // --- Gegner. Autos sind auch Ziele, nicht nur wer darin steht
    const autos = new Set(), jaeger = (o) => { const j = K.jaeger({ weg, ziel: () => ich.w, ...o }); if (j.v) { const g = { gast: { treffbar: () => !j.tot && !j.v.removed }, pos: j.v.pos, groesse: 1.3, p: { auto: j } }; ctx.waffe?.gaeste?.add(g); j.gastWeg = tu(() => ctx.waffe?.gaeste?.delete(g)); autos.add(j); } return j; };
    const luke = (j, o = {}) => K.ronny({ auf: j.v, lokal: new THREE.Vector3(o.x ?? 0, o.y ?? .56, o.z ?? .15), leben: 2, weit: 48, takt: 2.1, salve: 2, genau: .42, schaden: 6, faellt: 'fliegt', traeger: () => ({ x: v.vel.x, z: v.vel.z }), ...o });
    const los = [], knapp = (t) => { K.extra('kunst'); K.anzeige.lob(t); audio.play('swoosh', { vol: .6, rate: 1.2 }); }; 
    ladung.stoss = (f) => { if (f.art === 'rot') return; K.treffer(f.art === 'blau' ? 9 : 6, f.p); v.vel.multiplyScalar(.86); audio.play(f.art === 'blau' ? 'metal' : 'bounce', { pos: f.p, vol: 1 }); };
    ladung.vorbei = (f) => { if (f.art === 'rot') audio.play('swoosh', { pos: f.p, vol: .7 }); };
    ladung.bei = (f, geschossen) => { const k = K.koerper(), d = hypot(k.x - f.p.x, k.z - f.p.z); if (d < 6) K.treffer(geschossen ? 8 : 20, f.p); for (const j of autos) if (!j.tot && hypot(j.v.pos.x - f.p.x, j.v.pos.z - f.p.z) < 7.5) { j.schade(52); if (geschossen) { knapp(j.tot ? 'Eigentor' : 'Volltreffer'); } } for (const o of [...ladung.liste]) if (o !== f && o.da && o.art === 'rot' && o.p.distanceTo(f.p) < 4.5) setTimeout(() => { if (o.da && !s.tot) ladung.knall(o, geschossen); }, 130); };

    // Welle 1: zwei Limousinen überholen, bremsen vorn aus, schießen aus dem Schiebedach
    const welle1 = () => {
      K.ziel('Häng die zwei Limousinen ab'); miss('Zwei Limousinen. Das sind Ronny und Ronny.'); for (let i = 0; i < 2; i++) { let t = i * 3.2, rammt = 0; const seite = i ? 1 : -1, j = jaeger({ type: 'limousine', farbe: i ? '#2a2c31' : '#5a2d8a', s: max(20, ich.w - 34 - i * 16), d: seite * 2.2, u: ich.v + 8, tempo: 47, leben: 85, breite: 2.7, soll: () => { if (Z.welle > 1) return { s: -90, d: seite * 2.4 }; const nah = Z.zeit - Z.beginn < 4 + i * 2.5; if (nah) return { s: 2, d: ich.d + seite * 2.7 }; const p = (t % 9) / 9; return p < .62 ? { s: 15 + i * 8, d: seite * 1.9 } : { s: rammt ? 5.5 : 11, d: klemm(ich.d + seite * (p < .8 ? 2.4 : 1.2), -4, 4) }; }, bei: () => { los.push(1); } });
        if (!j.v) continue; j.uhr = (dt) => { t += dt; rammt = t % 9 > 7.2 ? 1 : 0; }; j.r = luke(j, { takt: 2.2 + i * .5 }); j.r.o.traeger = () => ({ x: j.v.vel.x, z: j.v.vel.z }); Z.w1.push(j); }
      audio.play('horn', { vol: .7 });
    };
    // Welle 2: Pickup voraus, Ronny wirft Fässer und Reifen
    const welle2 = () => {
      let t = 1.5, n = 0, halt = null; const folge = ['reifen', 'rot', 'blau', 'rot', 'reifen', 'rot', 'rot', 'blau']; K.ziel('Weich der Ladung aus, schieß auf die roten Fässer'); miss('Vor dir! Ronny räumt auf. Rote Fässer mögen keine Kugeln.');
      const j = Z.pickup = jaeger({ type: 'pickup', farbe: '#b98d3e', s: ich.w + 95, d: 1.6, u: ich.v - 6, tempo: 44, leben: 100, panzer: 2, breite: 1.9, soll: () => ({ s: Z.welle > 2 ? 46 : 27, d: Math.sin(Z.zeit * .55) * 2.1 + .1 }), bei: () => { if (halt?.halter) ladung.knall(halt); knapp('Ladung gesichert'); } }); if (!j.v) return;
      const r = j.r = K.ronny({ auf: j.v, lokal: new THREE.Vector3(.1, .74, 1.35), leben: 3, waffe: null, faellt: 'fliegt', traeger: () => ({ x: j.v.vel.x * .8, z: j.v.vel.z * .8 }), bei: () => { knapp('Runter von der Ladung'); if (halt?.halter) ladung.wirf(halt, V.set(j.v.vel.x * .7, 1, j.v.vel.z * .7)); } }); const heck = () => { V.set(.1, r.tot ? 1.1 : 2.05, 2.1); return U.copy(V).applyMatrix4(j.v.object3d.matrixWorld); };
      j.uhr = (dt) => { if (j.tot || r.tot && !halt) return; t -= dt; if (!halt && t < .85) { halt = ladung.neu(folge[n++ % folge.length], heck); if (halt) r.person.play('throw', { once: true }); } if (halt && !halt.da) { halt = null; t = 1.4; } if (halt && t <= 0) { const h = j.v.heading, k = .52, zu = klemm((ich.d - j.d) * .55, -2.4, 2.4) + rr(-.6, .6); ladung.wirf(halt, V.set(j.v.vel.x * k + cos(h) * zu, 2.2, j.v.vel.z * k - sin(h) * zu)); audio.play('swoosh', { pos: j.v.pos, vol: .8 }); halt = null; t = 1.55 * rr(.85, 1.2) / K.eile + (nochmal ? .3 : 0); } };
    };
    // Welle 3: Geisterfahrer und Raketen vom Zug
    const geister = [], welle3 = () => {
      K.ziel('Weich den Falschfahrern und den roten Kreisen aus'); K.sag('funk', 'Achtung, B 2 Richtung Wittenberg: Ein Falschfahrer!'); setTimeout(() => { if (Z.welle === 3 && !s.tot && !s.stopp) miss('Einer? Das sind alle!'); }, 2600); audio.play('trainhorn', { vol: .4 }); let w = max(ich.w + 170, WELLE[2] + 150), sp = -1;
      for (let i = 0; i < 7 && w < 3080; i++) { const g = Z.vorrat[i]; if (!g) break; Object.assign(g, { w: w + (w - ich.w) * .62, d: sp * 1.9, u: 19, an: true }); if (abs(g.w - ich.w) > 1500) g.an = false; g.v.object3d.visible = true; sp = i === 3 ? sp : -sp; w += 78; }
    };
    const geisterfahrt = (dt) => { for (const g of geister) { if (!g.an) continue; g.w -= g.u * dt; if (g.frei) { if ((g.frei -= dt) <= 0) g.an = false; continue; } const q = weg.neben(max(2, g.w), g.d), y = world.ground(q.x, q.z, (g.y ?? 50) + 1, 1).y, vx = sin(q.h) * g.u, vz = cos(q.h) * g.u; g.y = y; g.v.pos.set(q.x, y, q.z); g.v.heading = wk(q.h + Math.PI); g.v.vel?.set(vx, 0, vz); const l = g.w - ich.w, s_ = abs(g.d - ich.d); if (!g.hupt && l < 75 && l > 0) { g.hupt = true; audio.play(g.v.type === 'transporter' ? 'horn_truck' : 'honk_car', { pos: g.v.pos, vol: 1 }); }
      if (!g.vorbei && l < 1.5) { g.vorbei = true; if (l > -6 && Z.phase === 'jagd') { if (s_ < 1.25) { K.treffer(29, g.v.pos); K.fx.knall(g.v.pos, .6); g.v.kinematic = false; g.v.knocked = 9; g.v.vel.set(vx * .4, 6, vz * .4); g.v.w?.set?.(rr(-3, 3), rr(-2, 2), rr(-3, 3)); g.frei = 5; v.vel.multiplyScalar(.7); ich.soll = -g.d; } else if (s_ < 2.75) knapp('Knapp vorbei'); } } const p = Z.pickup; if (p && !p.tot && abs(g.w - p.s) < 5) { p.d = g.d; p.knall(); K.fx.knall(g.v.pos, 1); g.v.kinematic = false; g.v.knocked = 9; g.v.vel.set(vx * .3, 7, vz * .3); g.frei = 5; } if (g.w < ich.w - 90) { g.an = false; g.v.object3d.visible = false; g.v.pos.y = -60; } } };
    // Raketen: roter Kreis dort, wo du gleich bist
    const schuetzen = []; let raT = 2.2, raN = 0; const raketen = (dt) => {
      if (Z.welle !== 3 || Z.phase !== 'jagd') return; if ((raT -= dt * K.eile) > 0) return; const L = schuetzen.filter((r) => !r.tot); if (!L.length) { if (!Z.ruhig) { Z.ruhig = true; knapp('Zugdach geräumt'); } return; } const T = 1.75; if (geister.some((g) => g.an && !g.frei && abs((g.w - ich.w) / (g.u + ich.v) - T) < .65)) { raT = .15; return; } /* nie Rakete und Falschfahrer im selben Moment: ein Ausweg bleibt */ const r = L[raN++ % L.length]; raT = (raN % 3 ? 1.25 : 2.3) + (nochmal ? .4 : 0);
      const wz = ich.w + ich.v * T, q = weg.neben(wz, klemm(ich.d + (raN % 3 === 2 ? -Math.sign(ich.d || 1) * 1.6 : 0), -3, 3)), y = world.ground(q.x, q.z, v.pos.y + 3, 3).y + (ctx.roads?.height?.(q.x, q.z) ?? .05) + .05, R = 2.9; if (wz > RAMPE - 60) return; kreise.neu(q.x, y, q.z, R, T); r.person.play('point'); const von = r.mund({ x: q.x, y, z: q.z }).clone(), D = hypot(q.x - von.x, y - von.y, q.z - von.z);
      los.push(s.wait(max(.05, T - D / 62)).then(() => { if (r.tot || r.fort) return; const m = r.mund({ x: q.x, y, z: q.z }).clone(), d = hypot(q.x - m.x, y - m.y, q.z - m.z); K.fx.rakete({ von: m, ziel: { x: q.x, y: y + .3, z: q.z }, v: max(40, d / max(.3, D / 62)), wende: 9, r: 2.2, dauer: 2.5, bei: () => { K.fx.knall({ x: q.x, y, z: q.z }, .55); const k = K.koerper(), e = hypot(k.x - q.x, k.z - q.z); if (Z.phase === 'jagd') { if (e < R + .5) { K.treffer(14, { x: q.x, y, z: q.z }); v.vel.multiplyScalar(.85); } else if (e < R + 2.6) knapp('Ausgewichen'); } } }); }, () => {}));
    };

    // --- Vorrat hinter der Blende bauen, damit unterwegs nichts stockt
    Z.w1 = []; Z.vorrat = geister; for (const [i, type] of ['transporter', 'limousine', 'kombi', 'pickup', 'limousine', 'transporter', 'kombi'].entries()) { const q = weg.neben(2300 + i * 40, 40), g = { v: ctx.vehicles.spawn(ctx.vehicles.types[type] ? type : 'limousine', q.x, q.z, q.h, { temp: true, driver: 'npc' }), an: false }; if (!g.v) continue; g.v.kinematic = true; g.v.solid = false; g.v.canSleep = false; g.v.object3d.visible = false; g.v.pos.y = -60; geister.push(g); } tu(() => { for (const g of geister) ctx.vehicles.remove(g.v); });
    for (const [i, z] of [[3, 5.4], [5, -6], [6, 5.8]]) { const car = zug.cars[i], w = V.set(rr(-.4, .4), 0, z); w.y = car.aufDach.top(w.x, w.z) ?? car.roofY; schuetzen.push(K.ronny({ auf: car, lokal: w, waffe: 'rakete', aktiv: false, leben: 2, faellt: 'fliegt', anim: 'point', traeger: () => ({ x: car.velocity.x, z: car.velocity.z }) })); }

    let markT = 0, funkeT = 0; const ablauf = (dt) => {
      if (!(dt > 0)) return; Z.zeit += dt; krT -= dt; S.blink(Z.zeit); if (Z.phase !== 'flug' && Z.phase !== 'dach') { if (Z.phase !== 'anlauf') { orte(); lenken(dt); } geisterfahrt(dt); } zugfahrt(dt); kreise.update(dt); ladung.update(dt, K.koerper(), v.heading); for (const j of autos) if (!j.tot) j.uhr?.(dt); if (Z.phase !== 'jagd') return; blick(dt);
      if (K.waffe && !ctx.waffe?.an && ctx.waffe?.darf?.() && !Z.gezogen) { Z.gezogen = true; ctx.waffe.zieh(); }
      if ((markT -= dt) <= 0) { markT = .12; const p = Z.welle < 4 ? zug.ort(1, V.set(0, 5.4, -6)) : S.kante; ctx.ui.marker('story:hin', Z.welle < 4 ? { x: p.x, y: p.y, z: p.z, label: 'Schwan', color: '#d9a441', icon: 'schwan' } : { x: p.x, y: p.y + 1.6, z: p.z, label: 'Schanze', color: '#e0632a', icon: 'ziel' }); }
      // Wellen: nach Metern, oder früher, wenn alles erledigt ist
      const W = Z.welle, frei1 = W === 1 && Z.w1.length && Z.w1.every((j) => j.tot), frei2 = W === 2 && Z.pickup?.tot; if (W < 1 && ich.w > WELLE[0]) { Z.welle = 1; Z.beginn = Z.zeit; welle1(); } else if (W === 1 && (ich.w > WELLE[1] || frei1 && ich.w > 1240)) { Z.welle = 2; K.heile(35); welle2(); } else if (W === 2 && (ich.w > WELLE[2] || frei2 && ich.w > 1900)) { Z.welle = 3; K.heile(35); welle3(); } else if (W === 3 && ich.w > WELLE[3] - 40) { Z.welle = 4; endspurt(); }
      if (W >= 1 && frei1 && !Z.lob1) { Z.lob1 = true; miss('Sauber. Ronnys Mutter hat noch sieben davon.'); } raketen(dt);
      for (const j of [...autos]) if (j.fort || !j.tot && Z.welle > 1 && Z.w1.includes(j) && j.s < ich.w - 55) { autos.delete(j); j.gastWeg?.(); j.r?.weg(); j.weg(); }
      if (!Z.blitz && ich.w > kasten.w - 5) { Z.blitz = true; ctx.ui.vignette?.('blitz', { color: '#ffffff', strength: .9 }); setTimeout(() => ctx.ui.vignette?.('blitz', null), 110); K.fx.blitz({ x: kasten.p.x, y: kasten.p.y + 2, z: kasten.p.z }, 3); audio.play('shutter', { vol: 1 }); if (ich.v > 22) K.anzeige.lob(`Geblitzt: ${Math.round(ich.v * 3.6)} km/h`); }
      const weit = zug.s - zug.length - ps(); if (weit > 40 && !(Z.hin > 0)) { Z.hin = 9; miss('Der Zug fährt nach Berlin, nicht nach Gefühl. Gas!'); } Z.hin -= dt; Z.hinten = weit > 170 ? Z.hinten + dt : 0; if (Z.hinten > 2.5) K.scheitern('Verpasst', 'Der Schwan ist jetzt Berliner. Es gibt Schlimmeres. Aber nicht viel.');
      if ((funkeT -= dt) <= 0 && Z.welle >= 1) { funkeT = 20; if (Z.zeit > 30 && Z.zeit < 60 && !Z.krause) { Z.krause = true; K.sag('krause', 'Das ist MEIN Schwan! Ich hab ihn zuerst geklaut!'); } }
      if (Z.welle >= 4 && ich.w > RAMPE - 74) anlauf();
    };
    const endspurt = () => { K.ziel('Über die Schanze auf den Zug'); miss('Da vorn fehlt ein Stück Auffahrt. Genau das brauchen wir. Gas!'); Z.gas = true; for (const j of autos) if (!j.tot) { j.r?.tot || j.r?.faelle(); j.knall(); } K.ruht = true; K.heile(40); };

    // --- Anlauf: der Lenker gehört jetzt der Schanze
    const A = { t: 0 }, anlauf = () => {
      Z.phase = 'anlauf'; K.sicher = s.zeit + 30; for (const g of geister) if (g.an && g.w - ich.w < 110) { g.an = false; g.v.object3d.visible = false; g.v.pos.y = -60; }
      A.p0 = new THREE.Vector3(v.pos.x, v.pos.y, v.pos.z); A.v = max(24, ich.v); A.z = 30; const d = A.p0.distanceTo(S.fuss); A.d = d; A.t0 = new THREE.Vector3(v.vel.x, 0, v.vel.z).normalize().multiplyScalar(d); A.t1 = new THREE.Vector3(S.fx, 0, S.fz).multiplyScalar(d); A.u = 0; A.h = v.heading; v.kinematic = true; v.geist = true; ctx.waffe?.weg?.(); K.waffe = false; audio.play('drumroll', { vol: .5 });
    };
    const anlaufen = (dt) => {
      A.v += klemm(A.z - A.v, -8 * dt, 8 * dt); const x0 = v.pos.x, z0 = v.pos.z, y0 = v.pos.y;
      if (A.u < 1) { A.u = min(1, A.u + A.v * dt / A.d); const u = A.u, a = 2 * u ** 3 - 3 * u * u + 1, b = u ** 3 - 2 * u * u + u, c = -2 * u ** 3 + 3 * u * u, d = u ** 3 - u * u; V.set(0, 0, 0).addScaledVector(A.p0, a).addScaledVector(A.t0, b).addScaledVector(S.fuss, c).addScaledVector(A.t1, d); V.y = A.u > .9 ? max(S.y0, world.ground(V.x, V.z, y0 + 1, 1).y) : world.ground(V.x, V.z, y0 + 1, 1).y; if (A.u >= 1) A.r = 0; }
      else { A.r = min(1, A.r + A.v * dt / S.l); S.ort(A.r, V); }
      const st = A.u < 1 ? 0 : atan2(4.7 * 1.45 * max(.001, A.r) ** .45, S.l); v.pos.set(V.x, V.y, V.z); const h = A.u < 1 ? atan2(-(V.x - x0) || S.fx * -1e-3, -(V.z - z0) || -S.fz * 1e-3) : S.h; v.heading = wk(v.heading + wk(h - v.heading) * min(1, dt * 14)); v.pitch = st; v.vel.set(-sin(h) * A.v, 0, -cos(h) * A.v); v.controls.throttle = 1; if (A.u >= 1 && A.r >= 1) absprung();
    };

    // --- Flug: Motorrad und Figur zusammen, dann Absprung auf Wagen 10
    const F = { t: 0, T: 1.62, p: new THREE.Vector3(), v: new THREE.Vector3(), r: 0, fertig: false }; const landung = () => { const c = zug.cars[WAGEN]; PLATZ.y = c.aufDach.top(0, PLATZ.z) ?? c.roofY; return zug.ort(WAGEN, PLATZ, U); };
    const absprung = () => {
      Z.phase = 'flug'; F.p.copy(v.pos); F.von = v.pos.clone(); K.zeitlupe(.3, 1.7); audio.play('whoosh', { vol: 1, rate: .7 }); audio.play('gasp', { vol: .5 }); cam.shake?.(.5); ctx.ui.marker('story:hin', null); ctx.ui.prompt('story', { de: 'Abspringen' }, { key: 'jump', label: 'Abspringen!' }); K.knoepfe = [['jump', 'Ab-springen']];
      F.vb = new THREE.Vector3(S.fx * A.v, A.v * S.steig * .93, S.fz * A.v); for (let i = 0; i < 14; i++) ctx.vehicles.fx?.dust(v.pos.x, v.pos.y, v.pos.z, v.vel.x * .4, v.vel.z * .4, 1.3, '#b9a585');
      F.cam = tu(() => cam.override(null)); cam.override((c) => { const e = klemm(F.t / F.T, 0, 1), g = e * e * (3 - 2 * e), m = F.aus ? player.pos : v.pos, h = zug.cars[WAGEN].heading; const l = 6.4 - 5.4 * g, b = 4.6 + 1.6 * g, o = .4 + 2.2 * g; V.set(m.x - cos(h) * l + sin(h) * b, m.y + o + .6, m.z + sin(h) * l + cos(h) * b); c.position.copy(V); U.set(m.x + cos(h) * 2.4 * (1 - g) - sin(h) * 5 * g, m.y + 1.1 - .3 * g, m.z - sin(h) * 2.4 * (1 - g) - cos(h) * 5 * g); c.lookAt(U); const f = 62 - 6 * sin(e * 3.14); if (abs(c.fov - f) > .05) { c.fov = f; c.updateProjectionMatrix(); } }, { blend: .22 });
    };
    const fliegen = (dt) => {
      F.t += dt; const rest = F.T - F.t; // Motorrad
      if (!F.rad) { if (!F.aus) { schritt(dt, rest); v.pos.copy(F.p); v.pitch = klemm(atan2(F.v.y, 26), -.5, .7) + .12; v.vel.set(F.v.x, F.v.y, F.v.z); if (F.t > .3 && F.t < .62 && input.pressed('jump')) F.gut = true; if (F.gut || F.t > .72 || F.t > .3 && input.pressed('jump')) runter(); } else { F.vb.y -= G * dt; v.pos.addScaledVector(F.vb, dt); v.pitch += dt * 2.6; v.roll = (v.roll ?? 0) + dt * 1.7; v.vel.copy(F.vb); const b = world.height(v.pos.x, v.pos.z); if (v.pos.y < b + .3) { F.rad = true; const p = v.pos.clone(); K.fx.knall(p, 1.5); K.fx.knall({ x: p.x + 2, y: p.y + 1.5, z: p.z - 2 }, .9, { leise: true }); K.weg('motorrad'); } } }
      if (F.aus && Z.phase === 'flug') { schritt(dt, rest); player.pos.copy(F.p); player.heading = wk(player.heading + wk(zug.cars[WAGEN].heading - player.heading) * min(1, dt * 5)); if (rest <= 0) gelandet(); }
    };
    /** Bahn, die in der restlichen Zeit genau auf dem fahrenden Dach endet */
    const schritt = (dt, rest) => { const r = max(rest, .016), c = zug.cars[WAGEN], z = landung(), tx = z.x + c.velocity.x * r, ty = z.y + c.velocity.y * r, tz = z.z + c.velocity.z * r; F.v.set((tx - F.p.x) / r, (ty - F.p.y + .5 * G * r * r) / r, (tz - F.p.z) / r); const h = min(dt, r); F.p.x += F.v.x * h; F.p.z += F.v.z * h; F.p.y += F.v.y * h - .5 * G * h * h; if (rest <= 0) F.p.copy(z); };
    const runter = () => { F.aus = true; player.lock('strasse'); F.lock = tu(() => player.unlock('strasse')); ctx.ui.prompt('story', null); F.vb.set(F.v.x * 1.4 + cos(S.h) * 4, F.v.y + 4.5, F.v.z * 1.4 - sin(S.h) * 4); player.exit(true); player.anim('jump'); v.driver = null; player.heading = S.h; player.pos.copy(F.p); audio.play('jump', { vol: .7 }); if (F.gut) knapp('Perfekter Absprung'); };
    const gelandet = () => {
      Z.phase = 'dach'; K.zl = null; ctx.time.scale = 1; const c = zug.cars[WAGEN]; landung(); F.lock(); K.knoepfe = null; player.tumble = null; trains.fahrt.steigEin(c, 'dach', PLATZ.clone()); player.heading = c.heading; player.anim('idle'); player.person?.play?.('land', { once: true }); cam.yaw = c.heading; cam.pitch = .12; F.cam(); cam.yaw = c.heading; cam.pitch = .12; cam.shake?.(.7); audio.play('land', { vol: 1 }); audio.play('metal', { vol: .7, rate: .7 }); for (let i = 0; i < 10; i++) ctx.vehicles.fx?.dust(player.pos.x + rr(-.6, .6), player.pos.y + .2, player.pos.z + rr(-.6, .6), c.velocity.x * .8, c.velocity.z * .8, .8, '#8b8378'); K.extra('sprung');
      miss(F.gut ? 'Das Motorrad war übrigens geliehen.' : 'Elegant ist anders. Aber du bist oben. Teil des Plans.'); F.dach = s.zeit;
    };
    tick((dt) => { ablauf(dt); if (dt > 0) { if (Z.phase === 'anlauf') anlaufen(dt); else if (Z.phase === 'flug' || Z.phase === 'dach' && !F.rad) fliegen(dt); } });

    if (import.meta.env?.DEV) { // nur für die Prüfskripte in .shots/coup
      window.__strasse = () => { const r = (x) => +x.toFixed(1), k = v.pos ?? player.pos, gef = [...ladung.liste.filter((f) => !f.halter).map((f) => [f.p, 0]), ...kreise.l.filter((q) => q.g.visible).map((q) => [q.g.position, 1]), ...geister.filter((g) => g.an && g.w - ich.w < 75).map((g) => [g.v.pos, 0])].map(([p, a]) => { const q = weg.at(ich.w), x = (p.x - k.x) * -sin(q.heading) + (p.z - k.z) * -cos(q.heading), y = (p.x - q.x) * cos(q.heading) - (p.z - q.z) * sin(q.heading); return { x, y, a }; }).filter((o) => o.x > 0 && o.x < 75).sort((a, b) => a.x - b.x)[0]; let gefahr = null; if (gef && abs(gef.y - ich.d) < (gef.a ? 4.6 : 2.6)) gefahr = gef.y > 0 ? gef.y - (gef.a ? 4.4 : 2.9) : gef.y + (gef.a ? 4.4 : 2.9); const vorn = [...(ctx.waffe?.gaeste ?? [])].some((g) => { const x = g.pos.x - k.x, z = g.pos.z - k.z, n = hypot(x, z); return n > 2 && n < 60 && abs(wk(atan2(-x, -z) - v.heading)) < .2; }); return { phase: Z.phase, welle: Z.welle, w: r(ich.w), d: r(ich.d), v: r(ich.v), zugvor: r(zug.s - ps()), zugv: r(zug.v), gefahr, schuss: vorn, flug: F.t, rad: F.rad, gut: !!F.gut, autos: autos.size, st: r(v.controls.steer * 10), x: input.axis('x'), hd: r(wk(ich.h - v.heading) * 57), wy: r(v.w?.y ?? 0), m: v.s?.m, y: r(v.pos.y), liegt: v.liegt, tief: r((ich.deck ?? k.y) - k.y), cp: +cam.pitch.toFixed(2), cy: +wk(cam.yaw - v.heading).toFixed(2), cl: r(cam.len ?? 0), fr: ctx.time.frame, kr: K.lauf.ronnys + '/' + K.lauf.wagen }; }; tu(() => { delete window.__strasse; });
    }

    // --- Los geht’s
    K.musik('race'); orte(); K.anzeige.akt('Akt 2', 'Auf der B 2', 'Der Schwan fährt Bahn. Du nicht.'); tu(() => ctx.ui.marker('story:hin', null));
    const klebt = () => { let t = 0; const a = new THREE.Vector3(), b = new THREE.Vector3(); cam.override((c, dt) => { t += dt; const u = min(1, t / 2.3); zug.ort(1, V.set(-4.6 + 1.2 * u, 6.6 - .5 * u, -17 + 4.5 * u), a); zug.ort(1, V.set(.2, 4.5, -4), b); c.position.copy(a); c.lookAt(b); if (c.fov !== 46) { c.fov = 46; c.updateProjectionMatrix(); } }); };
    if (nochmal) await s.fade(false, 250); else { const p = zug.ort(1, V.set(-5, 7, -16)).toArray(), f = K.film([{ pos: p, look: zug.ort(1, V.set(0, 4.5, -5)).toArray(), ms: 2300, tun: klebt }]); f.catch(() => {}); await s.fade(false, 250); await f; }
    Z.phase = 'jagd'; K.waffe = true; K.sicher = s.zeit + 2; K.ziel('Fahr dem Güterzug nach'); cam.yaw = v.heading; cam.pitch = .1; if (!nochmal) miss('Der Schwan steht auf dem ersten Wagen. Fahr dem Zug nach!'); K.hinweis(input.finger ? 'Gas läuft von selbst. Lenk mit dem Stick, „Schuss“ zielt mit.' : `${K.taste('fire')} schießt und zielt mit. Rammen hilft auch.`, 6000);
    await K.bis(() => Z.phase === 'dach' && s.zeit - F.dach > 2.4 && F.rad);
    // --- Übergabe: nur der Zug bleibt
    for (const r of schuetzen) r.weg(); for (const j of autos) { j.r?.weg(); j.weg(); } K.weg('motorrad'); zug.vmax = 17; for (const f of ab.reverse()) f?.(); K.zielhilfe = 0; K.ruht = false; K.sicher = s.zeit + 1.5;
  },
};
