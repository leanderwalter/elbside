// Szene „luft“: mit dem goldenen Schwan am Haken quer durch die Stadt. Drei Dinge: der Schwan als Abrissbirne auf den Dächern (und im Feuerwerkslaster), zwischen den Türmen der Stadtkirche hindurch, und am Ende eine Rakete, die im Heck stecken bleibt und den Hubschrauber auf 900 m schiebt.
// Übernimmt K.da.heli und K.da.schwan im Flug, übergibt sie ohne Blende an sprung.js: Spieler im freien Fall über (0, 1010), K.fall = { warm: true }.
// Fliegen: W vor, A/D, Leertaste/Shift. Wer nichts lenkt, wird sanft zum nächsten Ring gedreht und auf dessen Höhe gehalten (hilf). Häuser voraus heben den Hubschrauber von selbst an. Anstoßen kostet Leben, ist aber kein Absturz.
import * as THREE from 'three';
import { langsam, Ringe, Raketen, rohr, restposten, steckrakete, weg3, rr, klemm } from './luft-helfer.js';
const { sin, cos, atan2, hypot, min, max, abs } = Math, wk = (a) => atan2(sin(a), cos(a)), still = () => {};
const SEIL = 7.5, SCHLEPP = 1.25, V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3();
// Ringe: x, z, y (Flughöhe), r, v (m/s). dach: Schwan auf Dachhöhe; tor: Türme; ab: hier darf ein neuer Anlauf beginnen
const TORE = [
  { x: 1400, z: -748, y: 40, r: 15, v: 58 }, { x: 1154, z: -686, y: 28.4, r: 14, v: 36, dach: 1 }, { x: 1078, z: -500, y: 40, r: 15, v: 52, ab: 1 }, { x: 1016, z: -308, y: 31.4, r: 14, v: 36, dach: 2 },
  { x: 880, z: -130, y: 48, r: 16, v: 54, ab: 1 }, { x: 610, z: -44, y: 58, r: 16, v: 60 }, { x: 330, z: -20, y: 66, r: 14, v: 54 }, { x: 66.3, z: -18.1, y: 65.2, r: 6.6, v: 35, tor: 1 },
  { x: -150, z: 6, y: 56, r: 15, v: 52, ab: 1 }, { x: -300, z: 95, y: 48, r: 16, v: 48 }, { x: -318, z: 270, y: 34, r: 16, v: 54 }, { x: -240, z: 460, y: 20, r: 15, v: 54 }, { x: -140, z: 640, y: 14.6, r: 14, v: 40, laster: 1 },
  { x: 0, z: 800, y: 44, r: 16, v: 36, ab: 1 }, { x: 70, z: 905, y: 72, r: 17, v: 30 }, { x: 105, z: 1012, y: 98, r: 18, v: 28 }];
// Nester der Ronnys: ab welchem Ring sie stehen, wo, wie weit sie schießen
const NESTER = [
  { ab: 0, bis: 3, art: 'dach', p: [[1164, -688.5], [1154, -686], [1144, -683.5]] }, { ab: 2, bis: 5, art: 'dach', p: [[1019, -317], [1016, -308], [1013, -299]] },
  { ab: 4, bis: 7, p: [[728, 58], [733, 62]] }, { ab: 6, bis: 9, p: [[86, -86], [74, 70]] }, { ab: 8, bis: 11, p: [[-364, 64]] }, { ab: 10, bis: 16, art: 'laster', p: [[-134, 636], [-146, 645]] }];

export default { async spiel(K, s) {
  const { ctx } = K, { player, cam, input, world, vehicles, ui, audio } = ctx, winter = !!ctx.edition?.winter, ab = [], w = (a) => K.taste(a), F = { i: 0, los: false };
  const warm = K.versuch === 0 && K.da.heli && !K.da.heli.removed && player.vehicle === K.da.heli; if (K.versuch === 0) K.luftAb = 0; K.fall = null;
  let v = null, ganz = false;
  try {
    // --- hinstellen
    if (warm) { v = K.da.heli; F.i = 0; const h = v.pos; while (F.i < 3 && hypot(TORE[F.i].x - h.x, TORE[F.i].z - h.z) > hypot(TORE[F.i + 1].x - h.x, TORE[F.i + 1].z - h.z)) F.i++; K.licht(.42, 9000)?.catch?.(still); }
    else {
      await s.fade(true, 200); K.weg('heli'); K.weg('schwan'); F.i = K.luftAb; const q = TORE[F.i], a = F.i ? TORE[F.i - 1] : { x: 1720, z: -800, y: 38 }, l = hypot(q.x - a.x, q.z - a.z), x = F.i ? a.x : a.x, z = a.z, h = atan2(-(q.x - x), -(q.z - z)); await K.licht(.42); await world.loadAround?.(x, z, 600);
      v = K.wagen('hubschrauber', x, z, h, { name: 'heli', y: a.y + 2 }); const g = K.schwan(); g.o3.rotation.set(0, h, 0); g.o3.position.set(x, a.y + 2 - SEIL - 1.5, z); v.vel.set(-sin(h) * 22, 0, -cos(h) * 22); K.steige(v); v.starten?.(); void l;
    }
    const g = K.schwan(), hk = v.hook; if (hk.load?.object3d !== g.o3) { if (hk.load) hk.release(); g.o3.position.copy(v.pos); g.o3.position.y -= SEIL + 1.5; hk.attach(g.o3, 170, { h: 1.42, r: .75, sling: .45 }); hk.vel.copy(v.vel); } hk.setLength(SEIL);
    const max_ = s.figuren.get('max') ?? K.figur('max', { x: v.pos.x, z: v.pos.z, y: v.pos.y, genau: true }); max_.setVisible(true).mitfahren(v, { x: .42, y: .74, z: .28 }); max_.play('sit');
    const nester = NESTER.map((n) => ({ ...n, l: [], t: rr(.6, 1.4), da: false })), leute = [];
    const bau = (n) => { const { x, z, k } = n; const y = n.boden ? K.boden(x, z) : world.ground(x, z, 999, 0).y, r = K.ronny({ wo: () => ({ x, y, z }), waffe: null, anim: 'point', leben: 1, faellt: 'fliegt', weit: 400, traeger: () => ({ x: hk.vel.x * .7, z: hk.vel.z * .7 }), look: { seed: 501 + k * 11, hat: k % 3 ? 'cap' : 'muetze', beard: k % 2 ? 'schnauz' : false, fern: true } }); r.person.hold(rohr(), 'right'); return r; };
    let k = 0; for (const n of nester) if (n.bis > F.i) for (const [x, z] of n.p) leute.push({ n, x, z, boden: n.art === 'laster', k: k++ });
    const stell = () => { const e = leute.shift(); if (!e) return; const r = bau(e); r.o3.visible = false; K.leute.delete(r); e.n.l.push(r); }; if (!warm) while (leute.length) stell();
    const zeig = (n) => { n.da = true; for (const r of n.l) if (!r.fort) { r.o3.visible = true; K.leute.add(r); } }, raeum = (n) => { n.fort = true; for (const r of n.l) if (!r.tot) r.weg(); };
    // --- Hubschrauber zähmen: kein Aussteigen, kein Ausklinken, kein Totalschaden, Hilfen
    const hebt = Object.getPrototypeOf(v).input ?? v.input, lade = hk.release; let handX = 0, handY = 0, prall = 0; v.eject = false; v._hud = 1e9; v._hudAn = false; ui.hud?.('flieger', null); /* Steigen und Haken: am Handy genau unter den Balken, hier ohne Nutzen */ v.schlepp = SCHLEPP; v.assist = true; player.canExit = false; hk.release = () => null; void lade;
    v.absturz = (kraft, grund, x, y, z) => { if (prall > 0) return; prall = .9; v.vel.x *= -.3; v.vel.z *= -.3; v.vel.y = grund === 'wasser' ? 10 : 7; v.p.y += .5; K.treffer(20, { x, y, z }); audio?.play?.('crash', { pos: { x, y, z }, vol: .8 }); vehicles.fx?.sparks(x, y, z, 0, 0, 24, 8); if (!F.rums) { F.rums = true; K.sag('max', 'Das Haus stand gestern noch woanders.'); } };
    v.input = (I, dt, frei) => { hebt.call(v, I, dt, frei); if (!v.assist) v.assist = true; if (frei && !F.ritt) { hilf(I, dt); kurve(dt); } };
    /** Mit Last dreht er sonst wie ein Möbelwagen: in dieser Szene kommt er flotter herum */
    const kurve = (dt) => { const a = -v.controls.steer * klemm((hypot(v.vel.x, v.vel.z) - 10) / 16, 0, 1) * .45, c = cos(a * dt), e = sin(a * dt), x = v.vel.x, z = v.vel.z; if (abs(a) < .02) return; v.w.y += a * 6 * dt; v.vel.x = x * c + z * e; v.vel.z = z * c - x * e; };
    ab.push(() => { delete v.absturz; delete v.input; delete hk.release; delete v.schlepp; player.canExit = null; v.eject = true; v._hud = 0; });
    const quer = (q, a) => { const h = a ? atan2(-(q.x - a.x), -(q.z - a.z)) : v.heading; return { h, o: (v.pos.x - q.x) * cos(h) - (v.pos.z - q.z) * sin(h), l: (v.pos.x - q.x) * -sin(h) + (v.pos.z - q.z) * -cos(h) }; };
    /** der nächste Ronny auf dem Dach, noch vor einem */
    const opfer = (q) => { const n = nester[q.dach - 1], p = v.pos; let b = null, m = 240; for (const r of n.l) if (!r.tot && !r.fort) { const x = r.pos.x - p.x, z = r.pos.z - p.z, d = hypot(x, z); if (d < m && x * -sin(v.heading) + z * -cos(v.heading) > 2) { m = d; b = r.pos; } } return b; };
    function hilf(I, dt) {
      const c = v.controls, q = TORE[min(F.i, TORE.length - 1)], p = v.pos, opf = q.dach ? opfer(q) : null, zi = opf ?? q, dx = zi.x - p.x, dz = zi.z - p.z, d = hypot(dx, dz), dh = wk(atan2(-dx, -dz) - v.heading), V = hypot(v.vel.x, v.vel.z), st = I.axis('x'), gas = c.throttle, a = q.tor ? TORE[F.i - 1] : null, m = quer(zi, a);
      handX = abs(st) > .15 || c.yaw ? 0 : handX + dt; handY = c.up ? 0 : handY + dt; const kx = klemm((handX - .15) * 1.4, 0, 1), ky = klemm((handY - .25) * 1.2, 0, 1);
      if (kx) { c.steer = -klemm(dh * 1.5, -1, 1) * kx; if (d < 260 && (q.tor || d < 110)) c.yaw = klemm(-m.o * (q.tor ? .075 : .04), -.8, .8) * kx; }
      const voll = min(1, q.v / (50 * SCHLEPP)), weit = d > 800 && F.i < 2 ? 1.35 : 1, kurve = kx ? 1 - .5 * klemm((abs(dh) - .4) / .9, 0, 1) : 1; v.schlepp = SCHLEPP * weit; c.throttle = gas > 0 ? gas * (weit > 1 ? 1 : voll) * kurve : gas < 0 ? gas : .62 * voll;
      if (ky) c.up = klemm((q.y - p.y) * .14, -1, 1) * ky; if (abs(c.up) < .05) c.up = 0;
      // Dächer voraus: rechtzeitig höher. Zwischen den Türmen gilt das nicht, wenn man sauber in der Gasse liegt
      if (q.tor && d < 190 && abs(m.o) < 4.6) return; let hoch = -99; const s0 = max(0, 9 - V), ux = v.vel.x - sin(v.heading) * s0, uz = v.vel.z - cos(v.heading) * s0; /* wer vor einer Wand steht, schaut trotzdem voraus und kommt drüber */ for (const t of [0, .5, 1.1, 1.8]) hoch = max(hoch, world.ground(p.x + ux * t, p.z + uz * t, p.y + 45, 0).y, world.waterLevel(p.x + ux * t, p.z + uz * t) ?? -9); const u = hoch + (q.dach || q.laster ? 8.4 : 11.5); if (p.y < u) c.up = max(c.up, klemm((u - p.y) * .3, .1, 1));
    }
    // --- Raketen
    const mitte = () => ({ x: v.pos.x, y: v.pos.y + 1.2, z: v.pos.z, vx: v.vel.x, vy: v.vel.y, vz: v.vel.z }); let knapp = 0, gelockt = 0;
    const R = new Raketen(K, mitte, { treffer: (p) => { v.vel.x += rr(-6, 6); v.vel.y += 3; v.w.z += rr(-1.4, 1.4); K.fx.knall(p, .5, { leise: true }); if (!F.hit) { F.hit = true; K.sag('max', 'Nur ein Loch. Gibt Zugluft.'); } }, knapp: (p, m) => { if (m > 15) return; knapp++; if (knapp % 3 === 1) K.anzeige.lob('Ausgewichen'); if (knapp === 5) K.extra('kunst'); }, koeder: () => { gelockt++; } });
    const ringe = new Ringe(K, 2), funk = []; let kerzen = 0; K.knoepfe = [['hoch', 'Hoch'], ['runter', 'Runter'], ['fire', 'Wunder-kerzen']]; ab.push(() => { K.knoepfe = null; });
    const kerze = () => { if (kerzen > 0) { audio?.play?.('click', { vol: .4 }); return; } kerzen = 1; const P = [0, 1, 2, 3].map((i) => { const a = v.heading + Math.PI + (i - 1.5) * .6; return { x: v.pos.x, y: v.pos.y + .4, z: v.pos.z, vx: v.vel.x * .5 - sin(a) * 13, vy: 6 - i * 1.5, vz: v.vel.z * .5 - cos(a) * 13, t: 0 }; }); funk.push(...P); audio?.play?.('sparkle', { pos: v.pos, vol: .9 }); const n = R.koeder(P); if (n) K.anzeige.lob(n > 1 ? 'Beide abgelenkt' : 'Abgelenkt'); if (!F.k1) { F.k1 = true; K.sag('max', 'Wunderkerzen! Darauf fliegt jede Rakete.'); } };
    const tor = (i) => { const q = TORE[i], a = TORE[i - 1] ?? v.pos, n = TORE[i + 1]; ringe.setze(0, q, V1.set(q.x - a.x, 0, q.z - a.z), q.r, 1); if (n) ringe.setze(1, n, V1.set(n.x - q.x, 0, n.z - q.z), n.r, .3); else ringe.aus(1); K.marke('tor', { x: q.x, y: q.y, z: q.z, label: q.laster ? 'Feuerwerkslaster' : q.dach ? 'Ronnys auf dem Dach' : q.tor ? 'Zwischen den Türmen' : 'Hier lang', icon: q.laster || q.dach ? 'ziel' : 'heli' }); };
    const dq0 = (q) => hypot(q.x - v.pos.x, q.z - v.pos.z), sage = (id, wer, text) => { if (F['s' + id]) return; F['s' + id] = true; K.sag(wer, text); };
    // --- Laster auf der Elbwiese
    let laster = null; const stellLaster = () => { laster = K.wagen('lkw', -140, 640, 1.2, { name: 'laster', color: '#8d2f3a' }); const o = restposten(); o.position.set(0, 1.25, 1); laster.object3d.add(o); laster.ladung = o; }; if (!warm && F.i < 13) stellLaster();
    const sprengt = () => { const p = laster.pos.clone(); K.extra('kunst'); K.anzeige.lob('Restposten geräumt'); K.lauf.wagen++; K.fx.knall(p, 1.8); K.zeitlupe(.35, .55); for (const r of nester[5].l) if (!r.tot) { K.lauf.ronnys++; r.faelle(p.x < r.pos.x ? 1 : -1, .4); } if (laster.ladung) weg3(laster.ladung); K.weg('laster'); laster = null; F.boom = 2.6; F.bp = p; sage('l', 'max', winter ? 'Damit ist Silvester erledigt.' : 'Schönes Feuerwerk. Fast schade drum.'); };

    // --- los
    K.lebenName = 'Libelle'; K.zeigLeben = true; K.tod = ['Abgeschossen', K.versuch ? 'Rocco sagt, beim nächsten Mal bitte links von der Rakete.' : 'Der Hubschrauber war nur geliehen. Von wem, sagt Rocco nicht.']; ab.push(() => { K.lebenName = null; K.tod = null; }); K.musik('race'); K.verkehr(.5); langsam(ctx, ab); { const b = ui._bannerBis; ui._bannerBis = performance.now() + 9e5; ab.push(() => { ui._bannerBis = b; }); } /* Ortsnamen lägen mitten auf den Ringen */
    K.leiste = [[['fwd'], 'Vor'], [['left', 'right'], 'Lenken'], [['jump'], 'Hoch'], [['sprint'], 'Runter'], [['fire'], 'Wunderkerzen']]; ab.push(() => { K.leiste = null; });
    if (!warm) await s.fade(false, 300); K.anzeige.akt('Vierter Akt', 'Über der Elbe', 'Rocco fliegt mit. Du fliegst.'); K.ziel('Folge den Ringen zur Elbe.'); K.hinweis(input.finger ? 'Stick fliegt und lenkt. „Hoch“ und „Runter“ für die Höhe.' : `${w('fwd')} vor, ${w('left')} und ${w('right')} lenken, ${w('jump')} hoch, ${w('sprint')} runter.`, 7000); tor(F.i);
    import('./sprung.js').catch(still); let n0 = 0, fern = 0, rast = 0, bauT = 1.2, rauch = 0, pf = null;
    ab.push(s.tick((dt) => {
      if (!(dt > 0) || F.ritt || K.scheitert) { if (K.scheitert && !F.tot) { F.tot = true; R.weg(); if (K.leben <= 0) { K.fx.knall(v.pos, 1); v.health = 0; } } return; }
      n0 += dt; prall -= dt; kerzen = max(0, kerzen - dt / 4.5); v.health = 100; ringe.update(dt); R.update(dt); const p = v.pos, q = TORE[F.i], gp = V1.copy(g.o3.position); gp.y += .9;
      if ((bauT -= dt) < 0) { bauT = .35; if (leute.length) stell(); else if (!laster && !F.lda && F.i < 11) { F.lda = true; stellLaster(); } } if (laster) F.lda = true;
      if (!W_film()) { if (input.pressed('fire') || v.taste(input, 'fire')) kerze(); } K.anzeige.balken('kerzen', { name: `Wunderkerzen ${kerzen || input.finger ? '' : w('fire')}`, wert: 1 - kerzen, farbe: '#ffc94a', warn: false });
      // Schwan beruhigen: immer etwas, vor Dach und Laster stark, dann hängt er gerade und trifft
      if (hk.warm) hk.vel.lerp(v.vel, 1 - Math.exp(-dt * ((q.dach || q.laster) && dq0(q) < 220 ? q.laster ? 3 : 2.2 : .35)));
      // Wunderkerzen fallen und sprühen
      for (let i = funk.length - 1; i >= 0; i--) { const f = funk[i]; f.t += dt; f.vy -= 7 * dt; f.vx *= 1 - .8 * dt; f.vz *= 1 - .8 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; for (let j = 0; j < 2; j++) vehicles.fx?.puff({ x: f.x, y: f.y, z: f.z, vx: rr(-5, 5), vy: rr(-4, 5), vz: rr(-5, 5), life: rr(.2, .55), s0: .34, s1: .05, color: j ? '#fff4cf' : '#ffd36b', a: 1, add: true, glow: 5, g: 4 }); if (f.t > 2.6) funk.splice(i, 1); }
      // Ringe
      const m = quer(q, F.i ? TORE[F.i - 1] : null), dq = hypot(q.x - p.x, q.z - p.z), durch = !(q.dach && dq < 45 && opfer(q)) /* erst das ganze Dach, dann abdrehen */ && (m.l > 0 && dq < (q.tor || q.dach || q.laster ? 95 : 170) || dq < q.r * .7); if (durch) {
        const sauber = dq < q.r + 9 && abs(p.y - q.y) < q.r + 6; if (sauber) { ringe.funken(0); audio?.play?.('chime', { vol: .5, rate: .9 + F.i * .03 }); }
        if (q.tor && p.y < 72.5 && abs(p.z - q.z) < 6) { K.extra('kunst'); K.anzeige.lob('Zwischen den Türmen durch'); K.zeitlupe(.4, .5); sage('t', 'max', 'Passt. Gemessen habe ich nicht.'); } else if (q.tor) sage('t', 'max', 'Oben drüber. Auch gut. Langweilig, aber gut.');
        if (q.ab) K.luftAb = F.i; F.i++; fern = 0; if (F.i >= TORE.length) { F.fertig = true; return; } tor(F.i);
      } else { fern = dq > 420 && F.i > 1 || dq > 2600 ? fern + dt : 0; if (fern > 7) sage('f' + F.i, 'max', 'Andere Richtung. Da, wo es golden leuchtet.'); if (fern > 28) return K.scheitern('Verflogen', 'Die Elbe ist die große nasse Linie im Süden.'); }
      // Nester
      nester.forEach((n, i) => { if (!n.da && F.i >= n.ab && n.l.length) zeig(n); if (n.da && !n.fort && F.i >= n.bis) raeum(n); void i; });
      for (const n of nester) { if (!n.da || n.fort) continue; for (const r of n.l) { if (r.tot) continue; const d = hypot(r.pos.x - gp.x, r.pos.z - gp.z) || .1; if (d < (n.art ? 7.5 : 4) && abs(r.pos.y + 1 - gp.y) < 7) { K.lauf.ronnys++; r.faelle((r.pos.x - gp.x) / d, (r.pos.z - gp.z) / d); audio?.play?.('gong', { pos: r.pos, vol: .7, rate: 1.4 }); audio?.play?.('hit', { pos: r.pos, vol: .8 }); cam.shake?.(.35); n.um = (n.um ?? 0) + 1; sage('d1', 'max', 'Zwei Meter Gold. Schlägt jedes Argument.'); if (n.art === 'dach' && n.um === n.l.length) { K.anzeige.lob('Dach geräumt'); if (!F.dach) { F.dach = true; K.extra('kunst'); } } else K.anzeige.lob('Abgeräumt'); K.zeitlupe(.45, .3); } } }
      if (laster && hypot(laster.pos.x - gp.x, laster.pos.z - gp.z) < 10 && gp.y < laster.pos.y + 11) sprengt();
      if (F.boom > 0) { F.boom -= dt; if ((F.bt = (F.bt ?? 0) - dt) < 0) { F.bt = .16; K.fx.bunt({ x: F.bp.x + rr(-26, 26), y: F.bp.y + rr(8, 46), z: F.bp.z + rr(-26, 26) }, rr(.9, 1.5)); } }
      // Schüsse: reihum aus dem nächsten Nest, höchstens zwei Raketen gleichzeitig
      if (!W_film() && !K.ruht && (rast -= dt) <= 0 && R.l.size < 2 && n0 > 3.5 && !((q.dach || q.laster) && dq < 200)) { let b = null, bd = 1e9; for (const n of nester) if (n.da && !n.fort) for (const r of n.l) if (!r.tot) { const d = hypot(r.pos.x - p.x, r.pos.z - p.z); if (d > 125 && d < 420 && d < bd) { bd = d; b = r; } } if (b) { const o = b.mund(p).clone(); o.y += .3; R.schiess(o, { v: 60, schaden: 13 }); rast = rr(3, 4.2) + (K.leben < 45 ? 3.5 : 0); } else if (F.i > 13) { const a = rr(0, 6.28); V2.set(p.x + cos(a) * 130, 0, p.z + sin(a) * 130); V2.y = max(world.height(V2.x, V2.z), 1) + 1.5; R.schiess(V2.clone(), { v: 62, schaden: 13 }); rast = rr(3, 4) + (K.leben < 45 ? 3 : 0); } }
      if (R.l.size && !F.hin) { F.hin = true; K.hinweis(`Rakete im Anflug? Ausweichen, sobald es schnell piept. ${w('fire')} lenkt sie ab.`, 7500); }
      // Sprüche und Rauch
      if (n0 > 2.5) sage('a', 'max', warm ? 'Quer durch die Stadt. Ganz unauffällig.' : 'Quer durch die Stadt zur Elbe. Ganz unauffällig.'); if (F.i === 1 && dq < 330) sage('b', 'max', winter ? 'Ronnys mit Raketen. Die üben für Silvester.' : 'Ronnys mit Silvesterraketen. Im Sommer. Restposten.'); if (F.i === 3 && dq < 200) sage('c', 'max', 'Schwenk den Schwan. Ich schau nicht hin.'); if (F.i === 7 && dq < 230) sage('d', 'max', 'Zwischen den Türmen durch. Das spart Sprit.'); if (F.i === 9) sage('e', 'max', 'Rechts die Schlosskirche. Thesen hängen unten.'); if (F.i === 12) sage('g', 'max', 'Da steht ihr Laster. Gib ihm den Schwan.'); if (F.i === 14) sage('h', 'max', 'Und jetzt hoch. Sehr hoch. Frag nicht.');
      if (F.i !== pf) { pf = F.i; const q = TORE[F.i]; if (q.laster) K.ziel('Triff den Feuerwerkslaster mit dem Schwan.'); else if (q.dach) K.ziel('Räum das Dach mit dem Schwan ab.'); else if (q.tor) K.ziel('Flieg zwischen den Türmen durch.'); else if (F.i > 12) K.ziel('Steig über die Elbe.'); else K.ziel('Folge den Ringen zur Elbe.'); }
      if (K.leben < 62 && (rauch -= dt) <= 0) { rauch = .05; v.local(0, 2.4, 1.5, V3); vehicles.fx?.puff({ x: V3.x, y: V3.y, z: V3.z, vx: v.vel.x * .4, vy: 2, vz: v.vel.z * .4, life: 1.6, s0: .5, s1: 3, color: K.leben < 35 ? '#2b2826' : '#8b8782', a: .5 }); }
    }));
    const W_film = () => K.W.kino.film;
    await K.bis(() => F.fertig);
    for (const n of nester) if (n.da && !n.fort) raeum(n); R.weg(); ringe.weg(); K.marke('tor', null); K.ziel(null); K.anzeige.balken('kerzen', null); K.zeigLeben = false; K.leben = 100;
    await ritt(K, s, v, g, F, ab, max_); ganz = true;
  } finally { for (const f of ab.reverse()) try { f(); } catch (e) { console.error('[luft]', e); } K.anzeige.balken('kerzen', null); cam.override(null); K.weg('laster'); if (!ganz) { K.weg('heli'); s.figuren.get('max')?.mitfahren(null)?.setVisible(false); } if (K.versuch === 0 && ganz) K.luftAb = 0; }
} };

/** Die Rakete steckt im Heck und schiebt: in sechs Sekunden auf 900 Meter, dann Knall, Schwerelosigkeit, Absprung */
async function ritt(K, s, v, g, F, ab, max_) {
  const { ctx } = K, { cam, player, vehicles, audio, input } = ctx, fx = vehicles.fx, W = K.W; F.ritt = true; W.kino.film = true; player.lock('story'); s.karten.balken(true, 1, true); let t = 0, stufe = 0, y0 = v.pos.y, w = 0, kw = v.heading + 2.4, knall = false, wo = 0; const heck = new THREE.Vector3(), zu = new THREE.Vector3(), warn = audio?.play?.('flieger:warnton', { vol: .5, loop: true }), aus = []; aus.push(() => warn?.stop?.()); ab.push(() => aus.forEach((f) => f()));
  const blick = (c, dt) => { // drei Einstellungen: Einschlag seitlich, von unten in die Funken, von oben auf die schrumpfende Stadt
    kw += dt * (stufe === 2 ? .5 : .25); const p = v.pos; if (stufe === 0) c.position.set(p.x + sin(kw) * 13, p.y + 1.5, p.z + cos(kw) * 13); else if (stufe === 1) c.position.set(p.x + sin(kw) * 9, p.y - 13, p.z + cos(kw) * 9); else c.position.set(p.x + sin(kw) * 12, p.y + 14, p.z + cos(kw) * 12); c.lookAt(p.x, p.y + (stufe === 2 ? -4 : .5), p.z); const f = stufe === 1 ? 74 : stufe === 2 ? 66 : 52; if (c.fov !== f) { c.fov = f; c.updateProjectionMatrix(); } }; cam.override(blick, { blend: 0 }); const steck = steckrakete(); steck.position.set(0, 2, 5); v.object3d.add(steck); aus.push(() => weg3(steck));
  audio?.play?.('whoosh', { vol: 1, rate: 1.3 }); K.sag('max', 'Da steckt was im Heck.');
  await s.pending((ok) => s.tick((dt) => {
    if (!(dt > 0)) return; t += dt; const p = v.pos; if (t > 1.6 && (input.pressed('jump') || input.pressed('cancel')) && t < 7) { if (p.y < 700) { v.p.y += 760 - p.y; v.hook.warm = false; g.o3.position.y += 700 - p.y; v.hook.pos.y += 760 - p.y; } t = max(t, 7); }
    v.local(0, 2, 5.4, heck); zu.set(v.B.x, v.B.y, v.B.z); const hx = Math.sin(v.heading), hz = Math.cos(v.heading);
    if (t < 1.25) { if (!knall) { knall = true; audio?.play?.('clank', { pos: p, vol: 1 }); cam.shake?.(.6); fx?.sparks(heck.x, heck.y, heck.z, 0, 0, 26, 8); } v.vel.x *= 1 - 1.5 * dt; v.vel.z *= 1 - 1.5 * dt; v.vel.y = 2.5; stufe = 0; }
    else if (t < 7) { if (!wo) { wo = 1; audio?.play?.('whoosh', { vol: 1, rate: .6 }); audio?.play?.('firework', { vol: .9 }); K.sag('max', 'Das ist Teil des Plans.'); } const u = min(1, (t - 1.25) / 1.1), rest = max(0, 905 - p.y); v.vel.y = min(150, rest * 1.5 + 6) * u * u; const kx = -p.x, kz = 1010 - p.z; v.vel.x += (klemm(kx * .4, -14, 14) - v.vel.x) * min(1, dt * 2); v.vel.z += (klemm(kz * .4, -14, 14) - v.vel.z) * min(1, dt * 2); w = min(3.4, w + dt * 1.6); v.w.y = w; cam.shake?.(.09); stufe = t < 2.9 ? 1 : 2; if (p.y > 890 && t > 5) t = 7; if (p.y > 380 && p.y < 640) for (let i = 0; i < 2; i++) fx?.puff({ x: p.x + rr(-26, 26), y: p.y + rr(20, 60), z: p.z + rr(-26, 26), life: 1.5, s0: 9, s1: 17, color: '#f4e6dc', a: .22 }); }
    else { if (wo < 2) { wo = 2; F.ab = 0; K.fx.knall(heck, 1.5); for (let i = 0; i < 3; i++) K.fx.bunt({ x: p.x + rr(-9, 9), y: p.y + rr(-3, 12), z: p.z + rr(-9, 9) }, 1.3); K.zeitlupe(.35, 1.1); K.sag('max', 'Es gibt einen Fallschirm. Nimm du ihn.'); kw = v.heading + 1.1; stufe = 3; cam.override((c, d) => { kw += d * .3; c.position.set(v.pos.x + sin(kw) * 15, v.pos.y + 1.5, v.pos.z + cos(kw) * 15); c.lookAt(v.pos.x, v.pos.y + 2.5, v.pos.z); if (c.fov !== 60) { c.fov = 60; c.updateProjectionMatrix(); } }, { blend: 0 }); } F.ab += dt; v.vel.y += (-6 - v.vel.y) * min(1, dt * 1.6); v.w.y = 1.6; if (F.ab > 1.15) ok(); }
    if (t > .1 && wo < 2) for (let i = 0; i < 8; i++) { const j = i / 8 * dt; fx?.puff({ x: heck.x - v.vel.x * j, y: heck.y - .5 - v.vel.y * j, z: heck.z - v.vel.z * j, vx: hx * 5 + rr(-4, 4), vy: v.vel.y * .35 - (wo ? 26 : 5) + rr(-4, 4), vz: hz * 5 + rr(-4, 4), life: rr(.35, .95), s0: 1.25, s1: .2, color: ['#ffd45a', '#ff5a3c', '#fff1c4', '#58d06b'][i % 4], a: 1, add: true, glow: 5 }); }
    if (wo && Math.random() < .7) fx?.puff({ x: heck.x, y: heck.y - 1, z: heck.z, vy: v.vel.y * .3, life: 2, s0: 1, s1: 6, color: wo < 2 ? '#dcd4ca' : '#34302d', a: .5 });
  }));
  // Übergabe: Schwan los, Spieler springt, Rocco fliegt brennend davon
  delete v.hook.release; v.hook.release(); ctx.aircraft?.fallen?.delete(g.o3); v.hook.out(false); const p = v.pos.clone(); player.canExit = null; player.exit(true, true); player.pos.set(p.x - sin(kw) * -3.2, p.y - 1.5, p.z - cos(kw) * -3.2); player.vel.set(0, -8, 0); player.heading = -Math.PI / 2; player.grounded = false; player.unlock('story'); player.chuteAllowed = false; player.chute.top = p.y; player.chute.fall(); player.last.copy(player.pos);
  s.karten.balken(false); W.kino.film = false; cam.yaw = -Math.PI / 2; cam.pitch = .95; cam.override(null, { blend: .9 }); cam.yaw = -Math.PI / 2; cam.pitch = .95; ctx.camera.fov = ctx.settings.fov; v.driver = 'npc'; Object.assign(v.controls, { throttle: 1, steer: .25, up: -.5, yaw: 0 }); delete v.input; let n = 0;
  const flieht = s.tick((dt) => { n += dt; if (v.removed || n > 9) { flieht(); max_?.mitfahren(null); max_?.setVisible(false); K.weg('heli'); return; } v.controls.throttle = 1; v.controls.steer = .3 * sin(n * 2); v.controls.up = -.2; v.health = 100; if (Math.random() < .8) { v.local(0, 2.2, 3.4, heck); fx?.puff({ x: heck.x, y: heck.y, z: heck.z, vy: 2, life: 2.4, s0: .7, s1: 5, color: '#34302d', a: .5 }); fx?.puff({ x: heck.x, y: heck.y, z: heck.z, vy: 1, life: .4, s0: 1, s1: .3, color: '#ff8a2a', a: .9, add: true, glow: 3 }); } });
  K.fall = { warm: true };
}
