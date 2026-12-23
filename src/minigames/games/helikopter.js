// „Die Dicke Hummel": Kranhubschrauber mit Last am schwingenden Seil. Fünf Lieferungen quer durch die Stadt.
// Idee: Tempo macht Punkte, Tempo macht aber auch Schwung. Jede Sekunde: Gas geben oder der Last hinterherfliegen, bis sie ruhig hängt? Steigerung: leichte Laube, zappelige Kuh, zerbrechlicher Gips,
// Dach als Segel, träge Torte mit Kerzen gegen Sonnenuntergang. Typischer Fehler: zu spät bremsen, die Last überholt. Gold: ruhige Hand auf ganzer Strecke und Absetzen auf dem Punkt.
// Teile: lib/helikopter-physik (Flug, Pendel), -daten (Aufträge, Wertung, Texte), -modelle, -orte, -bild (Marken, Teilchen, Anzeige), -bau (Baukasten), -blueten (Sammelbares unterwegs).
import * as THREE from 'three';
import { Kran, wrap } from '../lib/helikopter-physik.js';
import { AUFTRAG, PAD, START, TIPPS, ZEIT, wertung } from '../lib/helikopter-daten.js';
import { buehnendach, haken, hubschrauber, kuh, laube, luther, torte, werkstoffe } from '../lib/helikopter-modelle.js';
import { orte } from '../lib/helikopter-orte.js';
import { Blueten } from '../lib/helikopter-blueten.js';
import { Anzeige, Flammen, Marken, Seil, Teilchen, Windstriche } from '../lib/helikopter-bild.js';
const cl = (v, a, b) => v < a ? a : v > b ? b : v, st = (v, a, b) => { v = cl((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, mix = (a, b, k) => a + (b - a) * k, R = Math.random, PI = Math.PI;
const V = new THREE.Vector3(), V2 = new THREE.Vector3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), HOLEN = [null, 'kuh', 'gips', 'lager', 'backstube'], BRINGEN = ['garten', 'weide', 'sockel', 'buehne', 'markt'], GRUEN = '#8fe6a0', GELB = '#ffd45c', ROT = '#ff8a6c';

export default {
  id: 'helikopter', cat: 'luft', name: { de: 'Die Dicke Hummel' }, desc: { de: 'Laube, Kuh, Luther, Bühnendach, Torte: Alles hängt an dir und einem Seil. Wer hetzt, der schunkelt.' },
  how: [{ keys: 'WASD', de: 'Fliegen (im Schweben: seitwärts mit A, D)' }, { keys: 'Leertaste / Shift', de: 'Steigen / Sinken' }, { keys: 'Q / E', de: 'Drehen' }, { keys: 'F', de: 'Last loslassen (Anhaken geht von selbst)' }],
  touch: [['jump', 'Hoch'], ['sprint', 'Runter'], ['use', 'Los-lassen'], ['yawL', 'Drehen ↺'], ['yawR', 'Drehen ↻']],
  place: { ...START }, radius: 3, score: { unit: { de: 'Punkte' }, better: 'high', medals: [1200, 2500, 2700] }, hour: AUFTRAG[0].stunde, weather: 'clear',

  async load(g) {
    const s = g.s, { ctx, world } = g, W = s.W = werkstoffe(); W.linie = W.merke(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); W.wasser = W.merke(new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, roughness: .1, metalness: .15, depthWrite: false }));
    Object.assign(s, { i: 0, phase: 'holen', rest: ZEIT, t: 0, kt: 0, nah: 0, heil: 100, beulen: 0, boeT: 0, cy: PAD.h, mx: 0, my: 0, mw: 9, schein: [], trumm: [], funk: [], funkBis: 0, tipps: new Set(), fehl: 0, lupe: 0, pruef: 0, laut: 0, warnT: 0, blend: 0, lt: 0, stumm: false });
    // Umgebung der weiter entfernten Orte schon jetzt laden, damit unterwegs nichts aufpoppt
    await Promise.all(AUFTRAG.map((a) => world.loadAround(a.nach.x, a.nach.z, 200)));
    s.O = orte(g, W, AUFTRAG); s.leute = Object.values(s.O).flatMap((o) => o.leute ?? []);
    s.h = hubschrauber(W); g.add(s.h.o); s.hk = haken(W); g.add(s.hk); s.seil = new Seil(W.matt); g.add(s.seil.m);
    const bau = { laube, kuh, luther, dach: buehnendach, torte }; s.last = AUFTRAG.map((a) => { const m = bau[a.id](W), o = new THREE.Group(); m.o.position.y = -a.H; o.add(m.o); g.add(o); const gy = world.ground(a.von.x, a.von.z).y, l = { ...a, m: a.m, x: a.von.x, y: gy + a.H, z: a.von.z, vx: 0, vy: 0, vz: 0, yaw: a.von.h, yr: 0, ux: 0, uy: 1, uz: 0, ruht: true, heil: 100, mo: m, o, geschirr: null, unter: gy }; o.traverse((x) => { if (x.name === 'geschirr') l.geschirr = x; }); return l; });
    const k5 = s.last[4]; k5.kerzen = k5.mo.kerzen; s.flammen = new Flammen(k5.mo.o, k5.kerzen, W);
    const boden = (x, z) => world.height(x, z); s.krume = new Teilchen(new THREE.DodecahedronGeometry(1, 0), W.merke(new THREE.MeshStandardMaterial({ roughness: .85 })), 240, boden); s.funke = new Teilchen(new THREE.OctahedronGeometry(1, 0), W.merke(new THREE.MeshBasicMaterial({ toneMapped: false })), 420, null); const weich = W.merke(new THREE.MeshStandardMaterial({ roughness: 1, transparent: true, opacity: .34, depthWrite: false })); weich.onBeforeCompile = (q) => { q.fragmentShader = q.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n diffuseColor.a *= pow(abs(dot(normal, normalize(vViewPosition))), 2.4);'); }; // Staub mit weichem Rand
    s.dunst = new Teilchen(new THREE.IcosahedronGeometry(1, 2), weich, 90, null); for (const p of [s.krume, s.funke, s.dunst]) g.add(p.m);
    s.marken = new Marken(g, W); s.marken.aus(); s.wind = new Windstriche(W); g.add(s.wind.m); s.bl2 = new Blueten(g, W); s.az = new Anzeige(g); s.az.hk.style.opacity = 0;
    const y = world.ground(PAD.x, PAD.z).y + 2.1; s.k = new Kran(world, PAD.x, y, PAD.z, PAD.h, (n, d) => this.vorfall(g, n, d)); s.k.haken.y = y - 1.9; s.k.L = 1.2; s.k.Lz = 1.2;
    try { ctx.player.setVisible?.(false); if ('mode' in ctx.player) ctx.player.mode = 'free'; } catch (e) { console.warn('[helikopter]', e); }
    s.alt = { speed: ctx.sky.speed }; if ('speed' in ctx.sky) ctx.sky.speed = 0; this.stelle(g, 0); g.camera((c, dt) => this.bild(g, c, dt));
    g.off.push(() => this.weg(g));
  },

  start(g) {
    const s = g.s, k = s.k; s.laeuft = true; s.az.hk.style.opacity = 1; k.Lz = 10; g.ctx.audio.music('festival'); s.rotor = g.loop('rotor', { vol: .42 }); s.fahrt = g.loop('wind', { vol: 0 }); g.hud('fracht', { de: 'Fracht' }, '1/5'); this.zeit(g); g.points = 0; g.hud('points', { de: 'Punkte' }, 0); this.wert(g);
    s.marken.hol(s.last[0]); this.ziel(g); this.funk(g, AUFTRAG[0].an, 5200); this.funk(g, TIPPS.start, 5000, () => s.phase === 'holen');
  },

  // --- Hilfen ---
  /** Käthe am Funk; Meldungen kommen nacheinander. gilt() = false: überholt, wird verschluckt */
  funk(g, text, ms, gilt) { g.s.funk.push({ text, ms: ms ?? 1500 + text.length * 48, gilt }); if (g.s.funk.length > 3) g.s.funk.splice(0, g.s.funk.length - 3); },
  tipp(g, id) { const s = g.s; if (s.tipps.has(id)) return; s.tipps.add(id); this.funk(g, TIPPS[id], null, id === 'hoch' ? () => s.warn : () => s.phase === 'tragen'); },
  /** Wert oben im Bild, mit Balken oder Warnfarbe */
  zeile(g, k, label, value, o) { g.rows.set(k, { label: { de: label }, value, ...o }); g.ctx.ui.hud('minigame', [...g.rows.values()]); },
  zeit(g) { const s = g.s, r = Math.max(0, Math.ceil(s.rest)); if (r === s._r) return; s._r = r; this.zeile(g, 'zeit', 'Zeit', `${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}`, { warn: r <= 30 }); if (r <= 10 && s.laeuft && s.finale == null) g.sound('count', { vol: .5, rate: 1 + (10 - r) * .03 }); },
  wert(g) { const s = g.s, l = s.last[s.i], v = Math.round(l.heil), n = l.kerzen ? l.kerzen.filter((k) => k.an).length : -1, neu = `${l.id}${v}/${n}`; if (s._w === neu) return; s._w = neu; if (s._wl !== l.id) { s._wl = l.id; g.hud('wert'); } this.zeile(g, 'wert', l.wert, v, { bar: v / 100, warn: v < 40 }); if (n >= 0) this.zeile(g, 'kerzen', 'Kerzen', n); },
  ziel(g) { const s = g.s, l = s.last[s.i]; s.fahne = true; if (!l) return g.marker('ziel', null); if (s.phase === 'holen') { s.ziel = { x: l.x, z: l.z }; g.marker('ziel', { x: l.x, y: l.y + 1.6, z: l.z, label: { de: l.ab }, color: '#c98a1e', icon: 'ziel' }); } else { s.ziel = { x: l.nach.x, z: l.nach.z }; g.marker('ziel', { x: l.nach.x, y: this.ebene(g, l) + (l.winkel ? 3 : 4.5), z: l.nach.z, label: { de: l.ziel }, color: '#2f7f5a', icon: 'flagge' }); } },
  /** Höhe der Absetzfläche */
  ebene(g, l) { return g.world.ground(l.nach.x, l.nach.z).y; },
  stelle(g, dt) { // Körper an die Rechenwerte setzen
    const s = g.s, k = s.k, h = s.h.o; h.position.set(k.x, k.y, k.z); h.rotation.set(k.pitch, k.h, k.roll, 'YXZ'); if (s.laeuft && !k.unten) { h.position.y += Math.sin(s.kt * 2.1) * .06; h.rotation.x += Math.sin(s.kt * 1.7) * .008; h.rotation.z += Math.sin(s.kt * 1.3 + 1) * .01; }
    for (const l of s.last) { Q.setFromUnitVectors(UP, V.set(l.ux, l.uy, l.uz).normalize()); Q2.setFromAxisAngle(UP, l.yaw); l.o.quaternion.copy(Q).multiply(Q2); l.o.position.set(l.x, l.y, l.z); }
    const p = k.p; s.hk.position.set(p.x, p.y + (k.last ? .22 : 0), p.z); s.hk.quaternion.setFromUnitVectors(UP, V.set(p.ux, Math.max(.3, p.uy), p.uz).normalize()); V.set(0, -1.45, 0).applyEuler(h.rotation).add(h.position); s.seil.zieh(V.x, V.y, V.z, p.x, p.y + (k.last ? .85 : .65), p.z, k.L - .5, s.zittern ?? 0, s.kt); s.zittern = Math.max(0, (s.zittern ?? 0) - dt * .25); void dt;
  },
  weg(g) { const s = g.s, { ctx } = g; ctx.time.scale = 1; if (s.alt?.speed != null) ctx.sky.speed = s.alt.speed; ctx.audio.music(null); ctx.ui.prompt('mg-heli', null); ctx.ui.vignette?.('mg-heli', null); s.O?.weg?.(); try { ctx.player.setVisible?.(true); if (ctx.player.mode === 'free') ctx.player.mode = 'foot'; } catch { /* egal */ } s.W?.dispose(); },
  stop(g) { g.ctx.time.scale = 1; g.ctx.ui.prompt('mg-heli', null); if (g.s.laeuft) g.ctx.ui.subtitle(null, ''); },

  // --- Ablauf ---
  eingabe(g) {
    const { input: i } = g, s = g.s, p = i.lastDevice === 'gamepad' ? i.gamepad : null, e = s.e ??= {}; if (s.bot) return s.bot(g, e); e.x = i.axis('x'); e.y = i.axis('y'); if (p) { e.up = (p.buttons[7]?.value ?? 0) - (p.buttons[6]?.value ?? 0); e.yaw = (p.buttons[5]?.pressed ? 1 : 0) - (p.buttons[4]?.pressed ? 1 : 0); } else { e.up = (i.down('up') || i.down('jump') ? 1 : 0) - (i.down('downw') || i.down('sprint') ? 1 : 0); e.yaw = (i.down('yawR') ? 1 : 0) - (i.down('yawL') ? 1 : 0); }
    e.los = i.pressed('use') || !!p && i.pressed('jump'); if (e.los) i.eat('use'); e.weit = 1 - s.nah; return e;
  },
  update(g, dt) {
    const s = g.s, { ctx, world } = g, k = s.k; s.t += dt; s.lt += dt; s.boeT += dt; if (s.finale != null) return this.finale(g, dt);
    s.rest -= dt; this.zeit(g); if (s.rest <= 0) return this.ende(g, false); if (s.rest < 45 && !s.eng) { s.eng = true; ctx.audio.music('tense'); this.funk(g, 'Noch eine Dreiviertelminute, dann fängt das Fest an!'); } if (s.rest < 12) ctx.ui.vignette?.('mg-heli', { color: 'rgb(150 30 20 / .7)', strength: .35 + .25 * Math.sin(s.t * 8) });
    const l = s.last[s.i], a = l, e = this.eingabe(g), w = a.wind, t = s.boeT, bo = Math.max(0, Math.sin(t * .53 + s.i) * .7 + Math.sin(t * .91 + 2) * .5) * w[1], ri = w[2] + Math.sin(t * .17) * .35, v0 = w[0] * (.9 + .1 * Math.sin(t * .4)); k.wind.x = Math.cos(ri) * (v0 + bo); k.wind.z = Math.sin(ri) * (v0 + bo); k.wind.bx = Math.cos(ri) * bo; k.wind.bz = Math.sin(ri) * bo; if (bo > w[1] * .85 && w[1] > 1 && t - (s.boeTon ?? -9) > 5) { s.boeTon = t; g.sound('whoosh', { vol: .25, rate: .6 }); }
    k.hilf = s.phase === 'tragen' && s.nah > .7 ? l.nach : null; k.step(dt, e); k.pendel(s.pe ??= {}); const w0 = s.pe.w; ctx.player.pos.set(k.x, k.y, k.z); ctx.player.heading = k.h;
    if (s.phase === 'holen') this.holen(g, l, dt); else if (s.phase === 'tragen') this.tragen(g, l, dt, e, w0); else if (s.phase === 'fallen') this.fallen(g, l, dt);
    // Uhr der Stadt läuft mit den Lieferungen: am Ende brennen die Kerzen in der Dämmerung
    if ('speed' in ctx.sky && s.alt?.speed != null) { const n = AUFTRAG[s.i + 1]?.stunde ?? a.stunde, f = s.phase === 'holen' ? 0 : cl(1 - (s.dmin ?? 1) / (s.d0 ?? 1), 0, 1), z = s.i === 4 ? a.stunde : mix(a.stunde, n, f * .9), d = z - ctx.sky.hour; ctx.sky.speed = d > 0 && d < 12 ? cl(d * 30, 0, 34) : 0; }
    this.blueten(g); // Dächer voraus?
    if ((s.warnT -= dt) < 0) { s.warnT = .2; const p = k.p, u = p.y - p.H, sp = Math.hypot(k.vx, k.vz); let zu = 0; if (sp > 6) for (let q = .5; q <= 2.4; q += .35) { const y = world.ground(p.x + k.vx * q, p.z + k.vz * q).y + 1 - (u + k.vy * q * .5); if (y > 0 && s.nah < .6) zu = Math.max(zu, y); } if (zu && !s.warn) { this.tipp(g, 'hoch'); s.az.pop('ZIEH HOCH!', k.x, k.y + 2.5, k.z, ROT, 1.1); g.sound('squeak', { vol: .25, rate: 1.5 }); } s.warn = zu > 0; }
    this.wert(g);
  },
  /** Hummeln sammeln: leer 10 Punkte, mit Last am Seil 20, der ganze Strauß extra */
  blueten(g) {
    const s = g.s, B = s.bl2, q = B.fang(s.k); if (!q) return; const n = B.last ? 20 : 10, voll = B.kette === B.soll; g.score(n); s.az.pop(`+${n}`, q.x, q.y + 1, q.z, GELB, 1.15); g.sound('collect', { vol: .6, rate: .95 + B.kette * .09 }); s.funke.wolke(q.x, q.y, q.z, 26, 7, ['#ffd45c', '#fff4d6', '#ff8fb8'], { leben: .9, gr: .13, g: 3, zieh: 1.2, r: 2.4 });
    if (voll) { const b = B.last ? 40 : 25; g.score(b); g.sound('chime', { vol: .6 }); s.az.pop(`Strauß komplett! +${b}`, s.k.x, s.k.y + 3, s.k.z, GRUEN, 1.2); s.straeusse = (s.straeusse ?? 0) + 1; }
  },
  holen(g, l, dt) {
    const s = g.s, k = s.k, h = k.haken, dx = l.x - h.x, dy = l.y - h.y, dz = l.z - h.z, d = Math.hypot(dx, dz); if (s.sperre > 0) { s.sperre -= dt; return; }
    if (d < 4.5 && Math.abs(dy) < 5) { const f = 7 * dt * (1 - d / 6); h.vx += dx * f; h.vz += dz * f; h.vy += cl(dy, -2, 2) * f; } // der Haken findet die Öse gern
    const auf = k.L > 5 && (d < 1.5 && Math.abs(dy) < 1.9 || Math.hypot(l.x - k.x, l.z - k.z) < 2.4 && k.ay - l.y < 9 && k.ay - l.y > 0 && d < 2.6); if (!auf) return;
    k.anhaken(l); if (l.winkel) l.off = Math.abs(l.off) > PI / 2 ? PI * Math.sign(l.off) : 0; s.phase = 'tragen'; s.lt = 0; s.d0 = s.dmin = Math.hypot(l.nach.x - l.x, l.nach.z - l.z); if (!s.neuAn) { s.r = { t: 0, weg: 0, ruhig: 0, d: 0, winkel: 0, heil: 100 }; } if (!s.neuAn) s.bl2.haenge(l, l.nach, true); s.neuAn = false; l.boden = true;
    g.sound('clank', { pos: l, vol: .8 }); g.sound('chime', { vol: .35 }); s.az.pop('Hängt!', l.x, l.y + 1, l.z, GELB); s.funke.wolke(l.x, l.y, l.z, 22, 5, ['#ffd45c', '#fff4d6'], { leben: .6, gr: .09, g: 5 }); g.ctx.cam.shake?.(.12); s.marken.bring(l, this.ebene(g, l)); this.ziel(g); this.tipp(g, 'dran'); if (l.id === 'kuh') g.sound('moo', { pos: l, vol: .8 });
  },
  /** Lage zur Zielmarke: -1 außerhalb, 0 Zone, 1 gut, 2 perfekt */
  guete(l) { const d = l.zd = Math.hypot(l.x - l.nach.x, l.z - l.nach.z); l.zw = l.winkel ? Math.abs(wrap(2 * (l.yaw - l.nach.h))) * 28.65 : 0; const w = l.winkel; if (d > l.zone || w && l.zw > w[0]) return -1; if (d <= l.perf * 1.15 && (!w || l.zw <= w[1] * 1.2)) return 2; return d <= l.gut && (!w || l.zw <= 13) ? 1 : 0; },
  tragen(g, l, dt, e, wp) {
    const w0 = l.boden || g.s.lt < 1.2 ? 0 : wp, s = g.s, k = s.k, { ctx } = g, r = s.r; r.t += dt; const d = Math.hypot(l.x - l.nach.x, l.z - l.nach.z), q = s.gu = this.guete(l), unten = l.y - l.H - l.unter; if (l.winkel) l.off += cl((Math.abs(l.off) > PI / 2 ? PI * Math.sign(l.off) : 0) - l.off, -dt * .4, dt * .4);
    if (d < s.dmin) { const m = s.dmin - d; if (d > 14) { r.weg += m; if (w0 < .35) r.ruhig += m; } s.dmin = d; } // Ruhe: Anteil der Strecke unter 20 Grad
    if (d < 13 === s.fahne) { if (s.fahne) { g.marker('ziel', null); s.fahne = false; } else this.ziel(g); } // Fahne weg, wenn die Marke am Boden groß genug ist
    if (w0 > .45) this.tipp(g, 'pendel'); if (d < 34) this.tipp(g, 'zone');
    // Eigenheiten der Lasten
    if (l.schwindel) { l.unruhe = mix(l.unruhe ?? 0, st(w0, .35, .9), Math.min(1, dt * 3)); if (w0 > .77) { this.schaden(g, l, dt * 5, null, true); if ((s.muh = (s.muh ?? 0) - dt) < 0) { s.muh = 2.2; g.sound('moo', { pos: l, vol: .7, rate: 1.15 }); s.az.pop(['Muh!', 'Muuuh!', 'Mir ist schlecht!'][R() * 3 | 0], l.x, l.y - 2, l.z, '#fff'); } } }
    if (l.mo.zwerg && !s.zwergWeg && (w0 > .9 || l.heil < 50)) { s.zwergT = (s.zwergT ?? 0) + dt; if (s.zwergT > .3) { s.zwergWeg = true; this.ab(g, l, l.mo.zwerg, '#c8342b'); s.az.pop('Zwerg über Bord!', l.x, l.y - 3, l.z, ROT); g.sound('whistle', { vol: .4, rate: .7 }); } }
    if (l.kerzen) { const lu = Math.hypot(l.vx - k.wind.x * .5, l.vz - k.wind.z * .5); s.puste = lu > 16.7; s.pu = Math.max(0, (s.pu ?? 0) + (s.puste ? .5 + (lu - 16.7) * .16 : -.35) * dt); if (s.pu > 1) { s.pu = 0; const c = l.kerzen.filter((x) => x.an); if (c.length) { const x = c[R() * c.length | 0]; x.an = false; V.set(x.x, x.y, x.z); l.mo.o.localToWorld(V); s.dunst.wolke(V.x, V.y + .2, V.z, 6, .6, '#d8d4cc', { leben: 1.4, gr: .16, g: -1, wachs: 1.5 }); g.sound('whoosh', { vol: .4, rate: 1.7 }); s.az.pop('Pff!', V.x, V.y + .6, V.z, '#d5e6f2'); if (c.length === 8) this.funk(g, 'Langsamer! Eine Kerze ist aus!'); } } }
    // Loslassen oder von selbst absetzen
    const fest = l.boden && k.Lz > 0 && Math.hypot(l.vx, l.vz) < .7 && s.lt > 2.5, richtig = !l.podest || l.auf === l.podest; ctx.ui.prompt('mg-heli', q >= 0 && unten < 6 ? { de: 'Loslassen' } : null, { key: 'use' });
    if (fest && richtig && q >= 1) { s.pruef += dt; if (s.pruef > .4) return this.los(g, l); } else s.pruef = 0;
    if (fest && richtig && q === 0) { if ((s.steht = (s.steht ?? 0) + dt) > 3.5) { s.steht = 0; return this.los(g, l); } } else s.steht = 0; // wer nur dasteht, will wohl loslassen
    if (fest && richtig && q === 0 && !s.genauer) { s.genauer = true; s.az.pop('Geht noch genauer', l.x, l.y - 1, l.z, GELB); }
    if (e.los && s.lt > .6) { if (l.winkel && l.auf === l.podest && l.boden && q < 0) { s.az.pop(l.zw > l.winkel[0] ? `Noch ${Math.round(l.zw)}° schief` : 'Passt noch nicht', l.x, l.y - 1, l.z, ROT); g.sound('fail', { vol: .35 }); } else this.los(g, l); }
  },
  los(g, l) { const s = g.s; s.k.loesen(); l.ruhe = 0; s.phase = 'fallen'; s.lt = 0; s.pruef = 0; g.sound('clank', { pos: l, vol: .55, rate: 1.3 }); g.ctx.ui.prompt('mg-heli', null); s.marken.punkt.visible = s.marken.tupfer.visible = false; },
  fallen(g, l) {
    const s = g.s; if (!((l.ruhe ?? 0) > .3 || s.lt > 6)) return; l.ruht = true; const q = this.guete(l), ok = q >= 0 && (l.podest ? l.auf === l.podest : l.auf !== 'wasser' && l.y - l.H < g.world.height(l.x, l.z) + 1.6); if (ok) return this.geliefert(g, l);
    s.fehl++; s.phase = 'holen'; s.neuAn = true; s.sperre = 1.4; s.marken.hol(l); this.ziel(g); g.sound('fail', { vol: .4 }); s.az.pop('Daneben!', l.x, l.y, l.z, ROT, 1.2); this.funk(g, s.fehl > 1 ? 'Wieder daneben. Haken drüber und noch mal, die läuft ja nicht weg.' : l.auf === 'wasser' ? 'Die schwimmt! Haken drüber, wir fischen sie raus.' : 'Knapp daneben. Haken drüber und noch ein Stück.');
  },
  geliefert(g, l) {
    const s = g.s, r = s.r, i = s.i, O = s.O[BRINGEN[i]], { ctx } = g; r.d = l.zd; r.winkel = l.zw; r.heil = l.heil; const w = wertung(l, r); let sum = w.summe; const Z = [['Angekommen', '100'], [`Genau (${r.d.toFixed(1).replace('.', ',')} m${l.winkel ? `, ${Math.round(r.winkel)}°` : ''})`, w.genau], [`${l.wert} (${Math.round(l.heil)} %)`, w.heil], [`Flott (${Math.round(r.t)} s)`, w.flott], ['Ruhige Hand', w.ruhig]];
    if (l.mo.zwerg && !s.zwergWeg) { sum += 50; Z.push(['Zwerg noch an Bord', 50]); } if (l.kerzen) { const n = l.kerzen.filter((k) => k.an).length; sum += n * 25; Z.push([`${n} von 8 Kerzen an`, n * 25]); } const perfekt = w.genau >= 95 && w.heil >= 90; if (perfekt) { sum += 50; Z.push(['Bilderbuchlandung', 50]); } const guete = sum / 500, tx = guete > .8 ? l.gutText : l.heil > 45 || guete > .6 ? l.soso : l.schlecht;
    s.schein.push({ id: l.id, ...w, sum, d: r.d, t: r.t, winkel: r.winkel }); g.score(sum); s.az.schein(i + 1, `${l.name} → ${l.ziel}`, tx, Z, sum, perfekt ? 'PERFEKT' : guete > .8 ? 'SAUBER' : guete > .6 ? 'ANGENOMMEN' : 'NA JA', perfekt ? '#2f7f5a' : guete > .6 ? '#b5392b' : '#6b5a48'); this.funk(g, tx, 3400);
    if (l.geschirr) l.geschirr.visible = false; const y = l.y - l.H; if (perfekt) { s.lupe = .4; s.az.pop('AUF DEN PUNKT!', l.x, l.y + .5, l.z, GRUEN, 1.5); } else s.az.pop('+' + sum, l.x, l.y, l.z, GELB, 1.3); s.funke.wolke(l.x, y + 1.5, l.z, perfekt ? 90 : 45, 9, ['#ffd45c', '#f3ead6', '#e05a45', '#5fb3a8'], { leben: 1.8, gr: .13, g: 7, zieh: 1.4, flach: true, hoch: .9, r: 2 });
    g.sound('success', { vol: .7 }); g.sound(guete > .6 ? 'cheer' : 'laugh', { pos: l, vol: .7 }); ctx.cam.shake?.(.1); O.da?.(guete); (O.leute ?? []).forEach((f, n) => { try { f.p.play?.(guete > .6 ? n % 2 ? 'clap' : 'cheer' : 'wave'); f.jubel = 7; f.p.face?.(guete > .6 ? 'froh' : 'staunen', 5); } catch { /* egal */ } });
    if (l.mo.an) { l.mo.an.visible = true; g.sound('zap', { pos: l, vol: .5 }); try { O.leute[0]?.p.play?.('dance'); O.leute[1]?.p.play?.('dance'); O.leute[0].jubel = O.leute[1].jubel = 999; } catch { /* egal */ } } s.gu = -1; s.marken.aus(); s.dmin = s.d0 = 1;
    if (i === 4) return this.beginneFinale(g); s.i++; s.phase = 'holen'; s.sperre = 0; s.genauer = false; s.neuAn = false; const n = s.last[s.i]; s.marken.hol(n); this.ziel(g); s.bl2.haenge(s.k, n, false); if (s.i === 1) this.funk(g, TIPPS.blueten, null, () => s.bl2.l.some((q) => q.da)); g.hud('fracht', { de: 'Fracht' }, `${s.i + 1}/5`); this.funk(g, n.an, 5600);
  },

  // --- Schäden ---
  vorfall(g, n, d) {
    const s = g.s, l = d.last, k = s.k; if (!s.laeuft || s.finale != null) return;
    if (n === 'boden' && l.haken) { if (d.v > 2.5) g.sound('metal', { pos: l, vol: .2 }); return; }
    if (n === 'boden') { const y = l.y - l.H; if (d.v > .8) { g.sound('thud', { pos: l, vol: cl(d.v * .16, .15, 1), rate: 1.1 - l.m * .3 }); s.dunst.wolke(l.x, y + .3, l.z, 5 + d.v * 3 | 0, 2 + d.v * .8, '#cbbf9f', { leben: 1, gr: .5, g: -.3, zieh: 2.5, wachs: 1.6, r: l.r, hoch: .15 }); g.ctx.cam.shake?.(cl((d.v - 1.5) * .09, 0, .5)); } if (d.v > l.weich) this.schaden(g, l, (d.v - l.weich) * l.stoss, l); return; }
    if (n === 'platsch') { if (d.v > 1) { g.sound('splash', { pos: l, vol: .8 }); s.dunst.wolke(l.x, l.y - l.H + .5, l.z, 14, 5, '#dfeef2', { leben: .9, gr: .3, g: 9, r: l.r, hoch: .8 }); } return; }
    if (n === 'wand') { this.schaden(g, l, Math.min(38, (d.v - .5) * l.stoss * .55), { x: l.x - d.nx * l.r, y: l.y - l.H + l.body * .6, z: l.z - d.nz * l.r }); g.sound('crash', { pos: l, vol: cl(d.v * .1, .2, .8) }); g.ctx.cam.shake?.(cl(d.v * .06, .1, .5)); return; }
    if (n === 'straff') { s.zittern = .2; g.sound('squeak', { pos: l, vol: .3, rate: .6 }); if (d.v > 6) this.schaden(g, l, (d.v - 6) * 1.5, l); return; }
    if (n === 'beule') { if (s.t - (s.beuleT ?? -9) < 1.2) return; s.beuleT = s.t; s.beulen++; g.sound('crash', { pos: k, vol: .6 }); g.sound('metal', { vol: .5 }); g.ctx.cam.shake?.(.55); s.krume.wolke(k.x - d.nx * 4, k.y, k.z - d.nz * 4, 12, 5, ['#f0b323', '#1e1d20', '#9aa1a6'], { gr: .13, leben: 1.3 }); const m = Math.min(20, g.points); if (m) g.score(-m); s.az.pop('Lackschaden −20', k.x, k.y + 2, k.z, ROT); if (s.beulen === 1 || s.beulen === 4) this.funk(g, s.beulen === 1 ? 'Das war der Lack. Den zieh ich dir ab.' : 'Mensch, die Hummel soll fliegen, nicht anklopfen!'); }
  },
  schaden(g, l, p, wo, still) {
    const s = g.s; if (p < .05 || s.phase === 'fertig') return; const alt = l.heil; l.heil = Math.max(0, l.heil - p); if (!still && p > .8) { s.az.pop(`−${Math.max(1, Math.round(p))} %`, l.x, l.y - l.H * .4, l.z, ROT, .9 + p * .015); g.sound(l.klang, { pos: l, vol: cl(.3 + p * .03, .3, 1) }); if (l.id === 'luther') g.sound('stone', { pos: l, vol: .6 }); s.krume.wolke(wo?.x ?? l.x, (wo?.y ?? l.y) - (wo === l ? l.H - .5 : 0), wo?.z ?? l.z, 6 + p | 0, 4, [l.bau, '#8a7a66'], { gr: .13, leben: 1.2, r: 1 }); }
    for (const t of l.mo.teile) if (!t.userData.los && l.heil < t.userData.ab) { this.ab(g, l, t, t.userData.farbe); if (l.id === 'luther' && t.userData.ab === 85) { this.funk(g, 'Da war die Nase. Sag dem Kurator nichts.'); s.az.pop('Die Nase!', l.x, l.y - 1, l.z, ROT); } } if (alt > 0 && l.heil <= 0) s.az.pop('Totalschaden mit Charme', l.x, l.y - 2, l.z, ROT, 1.1);
  },
  /** Teil abfallen lassen */
  ab(g, l, t, farbe) { const s = g.s; t.userData.los = true; g.root.attach(t); s.trumm.push({ m: t, vx: l.vx * .7 + (R() - .5) * 4, vy: 2 + R() * 3, vz: l.vz * .7 + (R() - .5) * 4, a: (R() - .5) * 9, b: (R() - .5) * 9, t: 0 }); s.krume.wolke(t.position.x, t.position.y, t.position.z, 10, 3, farbe ?? l.bau, { gr: .1 }); g.sound('pop', { pos: l, vol: .5, rate: .8 }); },

  // --- Schluss ---
  beginneFinale(g) { const s = g.s, { ctx } = g; s.finale = 0; s.bl2.aus(); s.raket = .5; s.az.hk.style.opacity = 0; s.k.pilot = true; g.marker('ziel', null); ctx.ui.vignette?.('mg-heli', null); ctx.audio.music('festival'); g.sound('fanfare', { vol: .7 }); g.sound('crowd', { vol: .4 }); s.rotor?.setVolume?.(.16); const O = s.O.markt; O.leute.forEach((f, i) => { f.jubel = 99; try { f.p.play?.(i < 2 ? 'dance' : i % 2 ? 'cheer' : 'clap'); } catch { /* egal */ } }); try { O.leute[2]?.p.say?.('Mensch, Kinder!', 4); } catch { /* egal */ } s.phase = 'ende'; },
  finale(g, dt) {
    const s = g.s, k = s.k, a = s.last[4], f = s.finale += dt, e = s.e ??= {}; const dx = a.x + Math.sin(f * .4) * 20 - k.x, dz = a.z + 24 + Math.cos(f * .4) * 8 - k.z, S = Math.sin(k.h), C = Math.cos(k.h); e.y = cl((-dx * S - dz * C) * .03, -.5, .5); e.x = cl((dx * C - dz * S) * .05, -.6, .6); e.up = cl((a.y + 22 - k.y) * .2, -1, 1); e.yaw = .3; e.weit = 0; k.step(dt, e); // Hummel dreht eine Ehrenrunde
    if ((s.raket -= dt) < 0 && f < 7) { s.raket = .28 + R() * .4; const x = a.x + (R() - .5) * 46, z = a.z - 14 - R() * 26, y = a.y + 14 + R() * 16, F = [['#ffd45c', '#fff4d6'], ['#ff7a5c', '#ffd45c'], ['#8fd0ff', '#f3ead6'], ['#9fe6a8', '#ffd45c']][R() * 4 | 0]; for (let i = 0; i < 46; i++) { const u = R() * 2 - 1, w = R() * 6.283, q = Math.sqrt(1 - u * u), v = 9 + R() * 3; s.funke.neu(x, y, z, Math.cos(w) * q * v, u * v, Math.sin(w) * q * v, F[i % 2], { leben: 1.3 + R() * .5, gr: .17, g: 3, zieh: 1.1 }); } g.sound('pop', { pos: { x, y, z }, vol: .9, rate: .5 }); }
    if (f > 7.6 || f > 1.8 && (g.input.pressed('use') || g.input.pressed('jump'))) this.ende(g, true);
  },
  ende(g, ganz) {
    const s = g.s, z = Object.fromEntries(s.schein.map((x) => [x.id, x])), n = s.schein.length; let t; if (!ganz) t = n ? `Das Fest hat angefangen, ${n} von 5 Fuhren sind da. ${n === 4 ? 'Die Torte kreist noch.' : 'Der Rest kommt mit der Post.'}` : 'Das Fest hat angefangen. Ohne Laube, ohne Kuh, ohne Dach. Aber mit Rotorwind.';
    else { const K = s.last[4].kerzen.filter((k) => k.an).length; t = z.luther.heil < 40 ? 'Der Gips-Luther ist jetzt ein Puzzle.' : z.kuh.heil >= 95 ? 'Elfriede fragt, wann ihr wieder fliegt.' : K === 8 ? 'Alle acht Kerzen an. Käthe hat kurz geweint, sagt aber, das war der Rotor.' : K === 0 ? 'Torte ohne Kerzen. Das Brautpaar pustet trotzdem.' : 'Alles da, fast alles heil. In Wittenberg heißt das Punktlandung.'; t += ` Ruhigste Fuhre: ${s.schein.reduce((a, b) => b.ruhig > a.ruhig ? b : a).ruhig} %.${s.bl2.zahl > 3 ? ` Und ${s.bl2.zahl} Blüten bestäubt.` : ''}`; }
    if (!ganz && !n) return g.fail({ de: t }); g.finish(g.points, { text: { de: t } });
  },

  // --- Bild: läuft auch vor dem Start (Kamerafahrt) ---
  bild(g, cam, dt) {
    const s = g.s, k = s.k, { ctx, world } = g, real = ctx.time.real ?? dt; s.kt += dt; if (s.lupe > 0) { s.lupe -= real; ctx.time.scale = s.lupe > 0 ? .3 : 1; }
    // Rotor, Blinklicht
    s.dreh = Math.min(1, (s.dreh ?? .25) + dt * .5); s.h.rotor.rotation.y -= dt * 31 * s.dreh; s.h.heck.rotation.x += dt * 44 * s.dreh; s.h.blink.visible = s.kt % 1.1 < .12; this.stelle(g, dt); const p = k.p, sp = Math.hypot(k.vx, k.vz), l = s.last[s.i];
    if (s.laeuft) { s.rotor?.setRate?.(.92 + .1 * (k.iu ?? 0) + sp * .003); s.fahrt?.setVolume?.(cl((sp - 6) * .012, 0, .3)); }
    // Abwind am Boden
    const gy = world.ground(k.x, k.z, k.y).y, ho = k.y - gy; if (ho < 15 && dt && (s.wirbel = (s.wirbel ?? 0) + dt * (18 - ho)) > .5) { s.wirbel = 0; const a = R() * 6.283, r = 3 + R() * 3; s.dunst.neu(k.x + Math.cos(a) * r, gy + .25, k.z + Math.sin(a) * r, Math.cos(a) * 7, .5, Math.sin(a) * 7, '#c9c3a4', { leben: .9, gr: .34, g: -.4, zieh: 1.6, wachs: 1.5 }); if (R() < .5) s.krume.neu(k.x + Math.cos(a) * r, gy + .2, k.z + Math.sin(a) * r, Math.cos(a) * 6 - Math.sin(a) * 3, 1.5 + R() * 2, Math.sin(a) * 6 + Math.cos(a) * 3, R() < .5 ? '#7c9a4a' : '#b7a878', { leben: 1, gr: .06, g: 5, flach: true }); }
    s.bl2.schritt(dt, s.laeuft ? k : null); for (const q of [s.krume, s.funke, s.dunst]) q.schritt(dt); s.wind.schritt(dt, k); if (s.last[4].o.visible) { const c = s.last[4], a = c.yaw, wx = -(c.vx - k.wind.x), wz = -(c.vz - k.wind.z); s.flammen.schritt(s.kt, wx * Math.cos(a) - wz * Math.sin(a), wx * Math.sin(a) + wz * Math.cos(a), dt); }
    for (const t of s.trumm) { t.t += dt; if (t.still) { if (t.t > 9) t.m.visible = false; continue; } t.vy -= 11 * dt; t.m.position.x += t.vx * dt; t.m.position.y += t.vy * dt; t.m.position.z += t.vz * dt; t.m.rotation.x += t.a * dt; t.m.rotation.z += t.b * dt; const y = world.ground(t.m.position.x, t.m.position.z, t.m.position.y).y + .12; if (t.m.position.y < y) { t.m.position.y = y; if (Math.abs(t.vy) < 1.5) t.still = true; t.vy *= -.35; t.vx *= .5; t.vz *= .5; t.a *= .5; t.b *= .5; } }
    // Figuren und Tiere nur in der Nähe
    for (const f of s.leute) { const d = Math.hypot(f.x - k.x, f.z - k.z), an = d < 230; f.p.object3d.visible = an; if (!an || !dt) continue; if (d < 60 && (f.blick = (f.blick ?? 0) - dt) < 0) { f.blick = .5; try { f.p.lookAt?.(d < 45 ? V2.set(p.x, p.y - p.H + 1, p.z).clone() : null); } catch { /* Notfigur */ } } if (f.jubel > 0 && (f.jubel -= dt) <= 0) try { f.p.play?.('idle'); } catch { /* egal */ } if (d < 150) f.p.update?.(dt); }
    for (const o of Object.values(s.O)) { if (typeof o !== 'object') continue; const d = Math.hypot(o.x - k.x, o.z - k.z); o.o.visible = d < 620; if (d < 260) { o.tick?.(dt, s.kt); o.sack?.(k.wind, s.kt); } } for (const q of s.last) { q.o.visible = Math.hypot(q.x - k.x, q.z - k.z) < 700; q.mo.tick?.(dt, k.last === q && !q.boden ? 1 : 0, q.unruhe ?? 0); if (k.last !== q && q.unruhe) q.unruhe *= Math.exp(-dt); }
    // Funk der Reihe nach
    while (s.funk.length && s.funk[0].gilt?.() === false) s.funk.shift();
    if (s.laeuft && s.funk.length && s.kt > s.funkBis && !(s.nah > .6 && s.phase === 'tragen')) { const m = s.funk.shift(); s.funkBis = s.kt + m.ms / 1000 + .25; ctx.ui.subtitle('Käthe', { de: m.text }, m.ms); }
    this.kamera(g, cam, dt, real, l, sp); if (s.laeuft) { s.marken.schritt(k, s.kt, s.nah, s.gu ?? -1); s.az.schritt(dt, k, s.finale != null ? null : s.ziel, s.puste && s.phase === 'tragen'); } cam.updateMatrixWorld(); s.az.popSchritt(real, cam); s.az.uhr(dt);
  },
  kamera(g, c, dt, real, l, sp) {
    const s = g.s, k = s.k, { world, input } = g, F = 1 - Math.exp(-Math.min(.1, real) * 6); let fov = 60; if (s.finale != null) { // Festtafel umkreisen
      const a = s.last[4], w = s.finale * .22 + .5, r = 15 - Math.min(3, s.finale * .5); V.set(a.x + Math.sin(w) * r, a.y - 1.5 + s.finale * .25, a.z + Math.cos(w) * r); c.position.lerp(V, 1 - Math.exp(-real * 2.2)); s.bl ??= new THREE.Vector3(k.x, k.y - 6, k.z); s.bl.lerp(V2.set(a.x, a.y - 2.6, a.z), 1 - Math.exp(-real * 3)); c.lookAt(s.bl); this.sicht(c, 56); return; }
    if (!s.laeuft) { const w = 2.25 + s.kt * .12; c.position.set(k.x + Math.sin(w + k.h) * 17, k.y + 2.2 + Math.sin(s.kt * .3) * .6, k.z + Math.cos(w + k.h) * 17); c.lookAt(k.x + 3 * Math.cos(k.h), k.y + .6, k.z - 3 * Math.sin(k.h)); this.sicht(c, 52); s.bl = null; return; }
    const z = s.ziel ?? k, p = k.p, d = Math.hypot(z.x - p.x, z.z - p.z), hb = p.y - p.H - (p.unter ?? 0); s.nah += (st(d, 48, 17) * st(hb, 34, 16) - s.nah) * Math.min(1, dt * 2.2); const n = s.nah;
    if (input.look && (input.locked || input.mouse?.buttons & 1 || input.lastDevice === 'gamepad') && Math.abs(input.look.x) + Math.abs(input.look.y) > .5) { s.mx = cl(s.mx - input.look.x * .004, -2.6, 2.6); s.my = cl(s.my + input.look.y * .003, -.5, .7); s.mw = 0; } s.mw += dt; if (s.mw > 1.2) { const f = Math.exp(-dt * 2.5); s.mx *= f; s.my *= f; }
    s.cy = wrap(s.cy + wrap(k.h - s.cy) * (1 - Math.exp(-dt * 3))); const y = s.cy + s.mx, br = l?.winkel ? 1 : 0, back = mix(22, 19 + br * 5, n), hoch = mix(5.5, 8.5 + br * 2.5, n) + s.my * 18, X = k.x + Math.sin(y) * back, Z = k.z + Math.cos(y) * back; let Y = k.y + hoch; Y = Math.max(Y, world.ground(X, Z, k.y + 6, 0).y + 2.2);
    // nah am Ziel: von oben, Hubschrauber und Marke beide im Bild
    const lx = mix(k.x - Math.sin(s.cy) * 5, mix(p.x, z.x, .3), n), lz = mix(k.z - Math.cos(s.cy) * 5, mix(p.z, z.z, .3), n), zy = (s.zyT !== s.i + s.phase ? (s.zyT = s.i + s.phase, s.zy = s.phase === 'holen' && l ? l.y - l.H * .7 : world.ground(z.x, z.z).y) : s.zy), wH = Math.atan2(Y - k.y, back), wZ = Math.atan2(Y - Math.min(zy, k.y - 6), back), wM = Math.max((wH + wZ) / 2, wZ - .3), ly = mix(k.y - 7, Y - Math.tan(Math.min(wM, 1.25)) * Math.hypot(lx - X, lz - Z), n); V.set(X, Y, Z); V2.set(lx, ly, lz); if (!s.bl) { s.bl = new THREE.Vector3().copy(V2); s.blend = 1; s.von = c.position.clone(); } s.bl.lerp(V2, F * 1.2 > 1 ? 1 : F * 1.2);
    if (s.blend > 0) { s.blend = Math.max(0, s.blend - real / 1.3); const e = s.blend * s.blend * (3 - 2 * s.blend); s.kp ??= V.clone(); s.kp.copy(V); c.position.lerpVectors(V, s.von, e); } else { s.kp.lerp(V, 1 - Math.exp(-Math.min(.1, real) * 7)); c.position.copy(s.kp); } c.lookAt(s.bl); fov = mix(58, 55, n) + cl(sp - 8, 0, 26) * .5; this.sicht(c, mix(c.fov, fov, Math.min(1, real * 3)));
  },
  sicht(c, f) { if (Math.abs(c.fov - f) > .02) { c.fov = f; c.updateProjectionMatrix(); } },
};
