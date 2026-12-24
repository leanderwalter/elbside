// Wichteltour (nur Winter-Edition): mit Schwalbe und Schlitten durch die verschneite Altstadt, Päckchen im Vorbeifahren werfen, bis die Glocken um sechs läuten.
// Der Stern zeigt, wo das nächste Päckchen landet, der Ring, wohin es soll. Regeln und Punkte: lib/wichteltour-regeln.js (ohne Grafik, Bots eichen dort die Medaillen), Strecke, Ziele, Texte: -daten.js, Lage: -aufbau.js.
import * as THREE from 'three';
import { plane } from '../lib/ausfahrt-strecke.js';
import { STRECKE, ORT, SPRUCH, WER } from '../lib/wichteltour-daten.js';
import { Regeln } from '../lib/wichteltour-regeln.js';
import { stelle, HOCH, SCHLOT_DACH } from '../lib/wichteltour-aufbau.js';
import { Bau, MATT, tuer, balkon, huette, bogen, sternGeo, schneemannGeo, paketGeos, PAPIER, schlitten, SCHLITTEN, stapel, fleckBild, pulverBild } from '../lib/wichteltour-bau.js';
import { Hud } from '../lib/wichteltour-hud.js';
import { BAUM } from '../../world/weihnachtsmarkt-plan.js';
import { Wichtel, STUFEN } from '../lib/wichteltour-bot.js';

const { PI, sin, cos, abs, min, max, hypot, atan2, exp, round, floor, random } = Math, klemm = (v, a, b) => v < a ? a : v > b ? b : v, wickel = (a) => a - PI * 2 * round(a / PI / 2), zu = (r, dt) => 1 - exp(-r * dt), zuf = (a, b) => a + random() * (b - a), aus = (l) => l[random() * l.length | 0];
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), V = new THREE.Vector3(), W = new THREE.Vector3(), G = new THREE.Vector3(), C = new THREE.Color(), O = { x: 0, y: 0, z: 0 }, NULL = new THREE.Matrix4().makeScale(0, 0, 0), HEBE = { tuer: 1.05, balkon: .15, schlot: .5, bolle: .15 }, RING = { tuer: 1.25, balkon: 1.1, schlot: 1, bolle: 1 };
const MAXP = 96, STAPEL = 36, FLOCKEN = 170, STERNE = 90, PFEILE = 13, SICHT = 48, ERSTE = 7, TAUSEND = new Intl.NumberFormat('de-DE');
const GOLD = new THREE.Color('#ffd061'), GRUEN = new THREE.Color('#6dff86'), WEISS = new THREE.Color('#ffffff'), PULVER = new THREE.Color('#c9d8ea'), BLAU = new THREE.Color('#9fd0ff'), BLASS = new THREE.Color('#cdb27a'), EIS = new THREE.Color('#e6f4ff');
const ton = (g, n, vol = 1, rate = 1, pos) => g.sound(n, { vol, rate, ...(pos ? { pos } : {}) });
/** nur im Winter zu sehen; beim Laden (vor booted) immer, damit der Startplatz angemeldet wird */
const offen = () => { const e = globalThis.E; return !e?.booted || !!e.edition?.winter || e.minigames?.active?.spec?.id === 'wichteltour'; };

export default {
  id: 'wichteltour', cat: 'strasse', name: { de: 'Wichteltour' },
  desc: { de: 'Käthes Schlitten ist voll, um sechs läuten die Glocken. Fahr durch die Altstadt und wirf die Päckchen im Vorbeifahren: vor Türen, auf Balkone, in Schornsteine und Bolle durchs Autofenster. Martin kommt auch mit. Ungefragt.' },
  how: [{ keys: 'WASD', de: 'Fahren' }, { keys: 'Maus links / X', de: 'Werfen, wenn der Stern im Ring sitzt' }, { keys: 'Shift', de: 'Klein machen, schneller sein' }, { keys: 'Leertaste', de: 'Heck herumwerfen' }],
  get place() { return offen() ? ORT : null; }, get hidden() { return !offen(); }, enabled: (ctx) => !!ctx.edition?.winter, radius: 3, hour: 17.3, weather: 'snow',
  score: { unit: { de: 'Punkte' }, better: 'high', medals: [6000, 42000, 76000], fmt: (v) => TAUSEND.format(v) + ' Punkte' },

  async load(g) {
    let uhr = performance.now(); const luft = async () => { if (performance.now() - uhr < 14) return; await new Promise((r) => setTimeout(r, 17)); uhr = performance.now(); }; // nach jedem längeren Stück ein Bild durchlassen, am Block stand es 180 ms
    const s = g.s, { ctx, world } = g, S = s.S = plane(world, STRECKE); if (!S) throw new Error('Strecke fehlt'); const A = stelle(world, S); if (ctx.edition?.winter) ctx.sky?.setHour?.(16.62); /* blaue Stunde: um sechs ist es dunkel */ s.mats = []; s.tex = []; s.ziele = A.ziele; s.maenner = A.maenner;
    // --- Weg frei ---
    const weg = []; for (let m = 0; m < S.L; m += 2.6) { const p = S.an(m); weg.push({ x: p.x, z: p.z, r: 2.9 }); } for (const z of A.ziele) if (z.bx != null) weg.push({ x: z.bx + z.nx * 1.1, z: z.bz + z.nz * 1.1, r: z.huette ? 2.6 : 1.9 }); { const z = ctx.furniture?.frei?.(weg); if (z) g.off.push(z); }
    const { peds, traffic } = ctx, dichte = [peds?.faktor ?? 1, traffic?.density ?? 1]; peds?.setDensity?.(dichte[0] * .4); traffic?.setDensity?.(0); g.off.push(() => { peds?.setDensity?.(dichte[0]); traffic?.setDensity?.(dichte[1]); });

    // --- Türen, Balkone, Hütten: je 90 m Strecke ein mattes und ein leuchtendes Netz ---
    const licht = (o = {}) => { const m = new THREE.MeshBasicMaterial({ ...o }); s.mats.push(m); return m; }, lm = licht({ vertexColors: true }); lm.color.setScalar(1.55); s.stuecke = [];
    const fach = new Map(), hol = (m) => { const k = floor(m / 90); let f = fach.get(k); if (!f) fach.set(k, f = { b: new Bau(), l: new Bau(), s: k * 90 + 45 }); return f; };
    for (const z of A.ziele) {
      await luft(); if (z.art === 'bolle') continue; const { b, l } = hol(z.s), basis = new THREE.Matrix4().makeRotationY(atan2(z.nx, z.nz)).setPosition(z.bx, z.by, z.bz);
      if (z.art === 'tuer') tuer(b, l, basis, z.i); else if (z.art === 'balkon') balkon(b, l, basis, z.i);
      else if (z.huette) { huette(b, l, basis, z.i); g.collider({ type: 'box', x: z.bx - z.nx * 1.05, z: z.bz - z.nz * 1.05, w: 2.8, d: 2.2, rot: atan2(z.nx, z.nz), y0: z.by - 1, y1: z.by + 2.9, kind: 'huette' }); }
      else { b.basis = l.basis = new THREE.Matrix4().makeRotationY(atan2(z.nx, z.nz)).setPosition(z.x, z.y - SCHLOT_DACH, z.z); b.box(.6, SCHLOT_DACH + .2, .6, 0, SCHLOT_DACH / 2 - .1, 0, '#8c4b39').box(.74, .13, .74, 0, SCHLOT_DACH - .08, 0, '#a65c46').box(.8, .08, .3, 0, SCHLOT_DACH + .02, -.24, '#f3f7fb').box(1.3, .12, 1.3, 0, .03, 0, '#f3f7fb'); l.box(.38, .02, .38, 0, SCHLOT_DACH, 0, '#ff8a3c'); b.basis = l.basis = null; }
    }
    { const p = S.an(S.L - 8), { b, l } = hol(S.L - 8); bogen(b, l, new THREE.Matrix4().makeRotationY(p.h).setPosition(p.x, p.y, p.z), 8.6); }
    for (const f of fach.values()) { await luft(); const n = [f.b.netz(MATT()), new THREE.Mesh(f.l.geo(), lm)]; for (const m of n) g.add(m); s.stuecke.push({ s: f.s, n }); }

    // --- Ringe, Stern, Wegpfeile, Lichtflecken, Teilchen ---
    await luft();
    const inst = (geo, mat, n, order = 3) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.renderOrder = order; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < n; i++) { m.setMatrixAt(i, NULL); m.setColorAt(i, WEISS); } g.off.push(() => m.dispose()); return g.add(m); }, klar = (o) => licht({ transparent: true, depthWrite: false, toneMapped: false, ...o });
    s.ringe = inst(new THREE.RingGeometry(.86, 1, 40), klar({ depthTest: false, side: THREE.DoubleSide, opacity: .95 }), A.ziele.length, 8);
    { const b = new Bau(); b.add(sternGeo(.56, .02), '#ffffff'); b.add(new THREE.RingGeometry(.66, .71, 40), '#ffffff'); s.stern = new THREE.Mesh(b.geo(), klar({ depthTest: false, side: THREE.DoubleSide, opacity: .95 })); s.stern.renderOrder = 9; s.stern.frustumCulled = false; s.stern.visible = false; g.add(s.stern); }
    { const f = new THREE.Shape([[-.62, .28], [0, -.34], [.62, .28], [.62, .66], [0, .06], [-.62, .66]].map((p) => new THREE.Vector2(...p))), q = new THREE.ShapeGeometry(f); q.rotateX(PI / 2); q.scale(1.05, 1, 2.1); s.pfeile = inst(q, klar({ side: THREE.DoubleSide, opacity: .8, polygonOffset: true, polygonOffsetFactor: -4 }), PFEILE, 2); }
    const fb = fleckBild(), pb = pulverBild(); s.tex.push(fb, pb); s.schein = inst(new THREE.PlaneGeometry(1, 1), klar({ map: fb, blending: THREE.AdditiveBlending }), A.ziele.length, 5);
    s.flocken = inst(new THREE.PlaneGeometry(3.4, 3.4), klar({ map: pb, opacity: .9, toneMapped: true }), FLOCKEN, 6); s.sterne = inst(sternGeo(1, .02), klar({ opacity: 1 }), STERNE, 7); s.fl = Array.from({ length: FLOCKEN }, () => ({ t: 0 })); s.sl = Array.from({ length: STERNE }, () => ({ t: 0 })); s.fi = s.si = 0;

    // --- Päckchen ---
    const [pa, sch] = paketGeos(), pm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55 }), sm = new THREE.MeshStandardMaterial({ color: '#efc65e', roughness: .4, emissive: '#6b4710' }); s.mats.push(pm, sm); s.papier = inst(pa, pm, MAXP, 0); s.schleife = inst(sch, sm, MAXP, 0); s.papier.castShadow = true;
    s.pk = stapel(STAPEL, () => g.rnd()).map((p, i) => ({ ...p, art: 'stapel', f: i % PAPIER.length })); s.oben = s.pk.length; s.frei = s.pk.length;
    // --- Schneemänner: ein Netz, umgefahren drei rollende Kugeln je Stück ---
    s.pins = A.maenner.flatMap((m) => m.pins); s.mann = inst(schneemannGeo(), MATT(), s.pins.length, 0); s.mann.castShadow = true; s.kugeln = inst(new THREE.IcosahedronGeometry(1, 2), matt(s, '#eef3f8'), s.pins.length * 3, 0); s.kg = [];
    { const b = new Bau(); for (const q of [-1, 1]) b.stab([q * .13, .5, 0], [q * .15, .1, 0], .07, '#3a4660').box(.14, .12, .3, q * .15, .06, -.05, '#5b3a26'); s.beine = b.netz(MATT()); s.beine.visible = false; g.add(s.beine); }

    // --- Schwalbe, Schlitten, Leute ---
    const ab = ctx.query.has('test') ? +(ctx.query.get('ab') ?? 3) : 3, q = { ...S.an(ab) }, v = s.v = g.vehicle('schwalbe', q.x, q.z, q.h, { y: q.y + .02, color: ctx.schwalbe?.farbe?.id ?? 'olivgruen' }) ?? g.vehicle('moped', q.x, q.z, q.h, { y: q.y + .02 }); if (!v) throw new Error('keine Schwalbe'); v.exitable = false; { const alt = v._kamera; v._kamera = function (dt, av) { alt?.call(this, dt, av); const k = klemm(av / 20, 0, 1); this.camRange = 7.3 + k * .9; this.camY = 1.85; this.camPitch = .2 - k * .03; }; v.camRange = 7.3; v.camY = 1.85; v.camPitch = .2; } // über den Schlitten hinweg
    const P = ctx.player; v.schonAn = true; P.pos.set(v.pos.x, v.pos.y, v.pos.z); P.object3d.position.copy(P.pos); P.enter(v); v.starten?.(true); setTimeout(() => { v.schonAn = false; }, 1500);
    { const d = schlitten(), o = s.schlitten = { g: new THREE.Group(), x: 0, z: 0, y: q.y, h: q.h, nick: 0, roll: 0, vy: 0 }; o.g.rotation.order = 'YXZ'; const m = new THREE.Mesh(d.matt, MATT()); m.castShadow = m.receiveShadow = true; o.g.add(m, new THREE.Mesh(d.licht, lm)); g.add(o.g); o.x = q.x + sin(q.h) * 2.4; o.z = q.z + cos(q.h) * 2.4; }
    { const b = new Bau(); b.box(.5, .36, .4, 0, 0, 0, '#f2cf63').box(.51, .37, .07, 0, 0, 0, '#b5342a').box(.08, .37, .41, 0, 0, 0, '#b5342a'); for (const k of [-1, 1]) b.ring(.1, .03, k * .1, .24, 0, '#b5342a', 0, 0, 9); s.gold = b.netz(); g.add(s.gold); s.goldBei = 'schlitten'; }
    s.balkone = A.ziele.filter((z) => z.art === 'balkon'); s.leute = WER.map((o) => { const p = g.person({ ...o, fern: true }); p.object3d.visible = false; return { p, z: null, t: 0 }; });
    { const p = S.an(S.L - 3.5, 2.9), k = s.kaethe = g.person({ outfit: 'oma', female: true, seed: 11, age: 78, height: 1.6 }); k.object3d.position.set(p.x, g.y(p.x, p.z), p.z); k.object3d.rotation.y = p.h + PI - .5; k.play('wave'); }
    s.bolle = A.ziele.filter((z) => z.art === 'bolle'); if (s.bolle.length) { const a = s.bolle[0].auto, c = s.wagen = g.vehicle('polizei', a.x, a.z, a.h, {}); if (c) { c.enterable = false; c.blueOn = true; const p = s.polizist = g.person({ outfit: 'polizei', seed: 66, age: 58, height: 1.78 }); c.object3d.add(p.object3d); const o = c.seat ?? c.def?.seat ?? [-.36, .3, -.1], ar = Array.isArray(o) ? o : [o.x, o.y, o.z]; p.object3d.position.set(ar[0], ar[1] - .3, ar[2]); p.play('drive', { seat: .3 }); s.bolleN = 0; } else for (const z of s.bolle) z.aus = true; }
    if (ctx.animals?.make) { const f = s.martin = ctx.animals.make('schwan', { scale: 1.2, name: 'Martin' }); g.add(f.object3d); f.object3d.visible = false; g.off.push(() => f.dispose()); ctx.animals.martin?.verstecken?.(true); g.off.push(() => ctx.animals.martin?.verstecken?.(false)); }

    s.r = new Regeln({ L: S.L, an: (m, seit) => S.an(m, seit), ziele: A.ziele, maenner: A.maenner, martin: s.martin ? A.martin : 1e9 }, (art, d) => ereignis(g, art, d)); Object.assign(s, { s: ab, seit: 0, wurfT: 9, wurfS: 1, takt: 0, rauch: 0, nach: 0, tick: 13, geworfen: 0, strikes: 0, redeT: 0, abT: 0, zeit: 0 }); s.hud = new Hud(g, { ziele: A.ziele, L: S.L });
    g.on('schwalbe:stil', (e) => { if (e.v !== v || !g.running || e.punkte < 6) return; const n = s.r.stil(min(60, e.punkte)); if (n && e.art === 'knapp') s.hud.pop({ x: v.pos.x, y: v.pos.y + 1.9, z: v.pos.z }, `Knapp! +${n}`, 'klein'); });
    g.on('schwalbe:sturz', (e) => { if (e.v !== v || !g.running) return; s.r.sturz(); s.hud.ruf('Hoppla', aus(SPRUCH.sturz), 1800); });
    const k = ctx.query.get('wichtel'); if (STUFEN[k]) { v.auto = true; s.bot = new Wichtel(v, S, s.r, STUFEN[k]); }
    anfahrt(g); zeige(g, 0); s.hud.zeige(0, s.r, ab); g.off.push(() => { s.tex.forEach((t) => t.dispose()); s.mats.forEach((m) => m.dispose()); });
  },

  start(g) {
    const s = g.s; g.free(); g.camera(null); g.ctx.audio.music?.('advent_schwalbe'); s.heim = g.sound('schlittenglocken', { vol: .35, loop: true, pos: s.v.pos }); g.off.push(() => s.heim?.stop?.()); s.hud.ruf('Los geht’s!', 'Sechs Uhr läuten die Glocken. Bis dahin ist der Schlitten leer.', 2600);
    g.listen(g.ctx.canvas, 'mousedown', () => g.running && g.ctx.input.lock());
  },

  update(g, dt) {
    const s = g.s, { S, v, r } = s, { ctx, input: I } = g, p = v.pos; if (v.removed) return g.quit(); s.zeit += dt;
    const q = S.suche(p.x, p.z, s.s, 42); s.s = q.s; s.seit = q.seit; if (q.d > 22) { if ((s.abT += dt) > 1.2) { const z = S.an(s.s + 5); g.marker('zurueck', { x: z.x, y: z.y + 1.4, z: z.z, label: 'Zurück auf Tour', icon: 'moped' }); } } else if (s.abT) { s.abT = 0; g.marker('zurueck', null); }
    let wurf = !r.ende && (I.pressed('fire') || I.pressed('talk')); if (s.bot && !r.ende) wurf = s.bot.update(dt, s.s, s.seit) || wurf; const R = s.R ??= {}; R.x = p.x; R.y = p.y; R.z = p.z; R.h = v.heading; R.v = v.speed; R.s = s.s; r.tick(dt, R, wurf);
    if (!r.ende && r.rest < s.tick - 1 && r.rest < 12) { s.tick = Math.ceil(r.rest); ton(g, 'count', .55, 1.1); }
    if (r.ende) { const c = v.controls; v.auto = true; c.throttle = 0; c.brake = v.speed > .4 ? .55 : 1; c.steer *= exp(-6.32 * dt); c.boost = 0; s.nach -= dt; if (s.nach <= 0) { const z = r.zahl, n = s.ziele.length; g.finish(r.punkte, { text: { de: `${z.treffer} von ${n} Päckchen zugestellt, ${z.voll} mitten in den Ring. ${z.martin ? 'Käthes Stollen ist gerettet.' : 'Den goldenen Stollen hat Martin.'}` } }); } }
    zieh(s, dt, ctx); fahrer(g); leute(g, dt); martin(g, dt); teilchen(g, dt); zeige(g, dt); s.hud.zeige(dt, r, s.s); hinweis(g); s.heim?.setPos?.(p); s.heim?.setVolume?.(klemm(abs(v.speed) / 12, 0, 1) * .4);
  },

  stop(g) { const s = g.s, { ctx } = g; ctx.audio.music?.(null); if (s.v) { s.v.auto = false; if (ctx.player.vehicle === s.v) ctx.player.exit(true, true); } ctx.cam.setFov?.(null); },
};
function matt(s, farbe) { const m = new THREE.MeshStandardMaterial({ color: farbe, roughness: .9 }); s.mats.push(m); return m; }
/** Kamerapunkt p so weit an den Fahrer heranholen, dass keine Hauswand dazwischensteht */
function vorWand(g, p) { const v = g.s.v.pos; V.set(v.x, v.y + 1.4, v.z); W.copy(p).sub(V); const l = W.length() || 1, h = g.world.raycast(V, W.divideScalar(l), l + .4, { skip: g.s.v.collider }); if (h && h.dist < l + .4) p.copy(V).addScaledVector(W, max(1.2, h.dist - .45)); return p; }

/** Kamera beim Anzählen: tief von vorn um Schlitten und Schwalbe herum */
function anfahrt(g) { let t = 0; const { v } = g.s; g.camera((c, dt) => { t += dt; const u = klemm(t / 3, 0, 1), k = u * u * (3 - 2 * u), a = v.heading + PI * (.8 - .8 * k), d = 4.2 + 2.2 * k; c.position.set(v.pos.x + sin(a) * d + sin(v.heading) * 1.1, v.pos.y + .9 + 1.7 * k, v.pos.z + cos(a) * d + cos(v.heading) * 1.1); vorWand(g, c.position); c.lookAt(v.pos.x + sin(v.heading) * (1.1 - k), v.pos.y + .85 + .3 * k, v.pos.z + cos(v.heading) * (1.1 - k)); if (c.fov !== 52) { c.fov = 52; c.updateProjectionMatrix(); } }); }
/** Schlusskamera: am Ziel steht der große Baum hinter dem Fahrer, unterwegs geht es einmal um ihn herum */
function schluss(g) {
  let t = 0; const { v } = g.s, dx = v.pos.x - BAUM.x, dz = v.pos.z - BAUM.z, l = hypot(dx, dz) || 1, amBaum = l < 60, a0 = v.heading + PI * .1;
  g.camera((c, dt) => {
    t += dt; if (amBaum) { const a = atan2(v.pos.x - BAUM.x, v.pos.z - BAUM.z) + .5 - min(.34, t * .06), d = 5.4 + min(1, t * .2); G.set(v.pos.x + sin(a) * d, v.pos.y + 1.75 + min(.5, t * .1), v.pos.z + cos(a) * d); } else { const a = a0 + t * .34, d = 6.6 - min(1.4, t * .3); G.set(v.pos.x + sin(a) * d, v.pos.y + 1.6 + t * .16, v.pos.z + cos(a) * d); }
    vorWand(g, G); if (t < .1) c.position.copy(G); c.position.lerp(G, zu(4, dt)); if (amBaum) c.lookAt(v.pos.x + (BAUM.x - v.pos.x) * .3, v.pos.y + 2.5, v.pos.z + (BAUM.z - v.pos.z) * .3); else c.lookAt(v.pos.x, v.pos.y + 1.25, v.pos.z);
  });
}

/** Schlitten an der Deichsel: folgt dem Heck, schwenkt nach, wippt auf dem Pflaster */
function zieh(s, dt, ctx) {
  const o = s.schlitten, v = s.v, h = v.heading, hx = v.pos.x + sin(h) * .82, hz = v.pos.z + cos(h) * .82, L = SCHLITTEN.deichsel; let dx = o.x - hx, dz = o.z - hz; const l = hypot(dx, dz) || 1; if (l > 9) { dx = sin(h) * L; dz = cos(h) * L; o.x = hx + dx; o.z = hz + dz; } else { o.x = hx + dx / l * L; o.z = hz + dz / l * L; }
  const h0 = o.h; o.h = atan2(o.x - hx, o.z - hz); const w = ctx.world, fx = -sin(o.h), fz = -cos(o.h), y1 = w.ground(o.x + fx * .8, o.z + fz * .8, v.pos.y + .4, .5).y, y2 = w.ground(o.x - fx * .8, o.z - fz * .8, v.pos.y + .4, .5).y, u = abs(v.speed), ziel = (y1 + y2) / 2 + max(0, sin(s.zeit * 31)) * .016 * min(1, u / 6); o.y += (ziel - o.y) * zu(18, dt || 1); o.nick += (atan2(y1 - y2, 1.6) - o.nick) * zu(10, dt); if (dt) o.roll += (klemm(wickel(o.h - h0) / dt * u * .016, -.2, .2) - o.roll) * zu(7, dt);
  o.g.position.set(o.x, o.y, o.z); o.g.rotation.set(o.nick, o.h, o.roll + sin(s.zeit * 17) * .006 * min(1, u / 8)); o.g.updateMatrixWorld(true);
  if (dt && u > 5) for (const k of [-1, 1]) if (random() < dt * u * 1.5) flocke(s, o.x - fx * .9 + fz * k * .42, o.y + .06, o.z - fz * .9 - fx * k * .42, zuf(-.5, .5) - fx * u * .1, zuf(.5, 1.6), zuf(-.5, .5) - fz * u * .1, zuf(.05, .12), zuf(.3, .6), PULVER, 5);
}
/** Wurfarm: über die Fahrhaltung gelegt, bis die Hand wieder am Lenker ist */
function fahrer(g) {
  const s = g.s, c = g.ctx.player.person?.cur; if (!c?.d?.f || c.d === s.eigen) return; const alt = c.d.f, mix = (a, b, k) => a + (b - a) * k;
  s.eigen = c.d = { ...c.d, f(R, t, q) { alt(R, t, q); const w = s.wurfT; if (w > .46 || !R.arm) return; const k = w < .13 ? w / .13 : 1, z = klemm((w - .24) / .22, 0, 1), sd = s.wurfS; R.arm(sd, mix(mix(.42, .74, k), .32, z), mix(mix(1.62, 1.36, k), 1.03, z), mix(mix(.12, -.42, k), -.51, z), 1, -.4, .4, .3); R.hand?.(sd, k > .5 ? .1 : .7); } };
}

// ---------------------------------------------------------------- Meldungen der Regeln: Bild, Ton, Text
function ereignis(g, art, d) {
  const s = g.s, { hud, v } = s, zahl = (n) => '+' + TAUSEND.format(n);
  if (art === 'wurf') { s.wurfT = 0; s.wurfS = d.seite; s.geworfen++; ton(g, 'whoosh', .7, zuf(1.05, 1.2)); const k = nimm(s); k.art = 'luft'; k.p = d; k.dreh = [zuf(-9, 9), zuf(-5, 5), zuf(-9, 9)]; k.rx = k.ry = k.rz = 0; d.k = k; return; }
  if (art === 'gruen') return void ton(g, 'hover', .55, 1.7);
  if (art === 'treffer') {
    const z = d.ziel, o = { x: z.x, y: z.y + HEBE[z.art] + .5, z: z.z }, k = d.p.k; hud.ziel(z, 'da'); hud.pop(o, `${d.voll ? 'Volltreffer ' : ''}${zahl(d.punkte)}`, d.voll ? 'voll' : 'gut'); if (d.eil) hud.pop({ ...o, y: o.y - .7 }, 'Eilpost', 'klein'); if (d.voll) hud.puls();
    ton(g, 'pop', .8, 1.05); ton(g, d.voll ? 'sparkle' : 'chime', d.voll ? .6 : .4, .85 + min(12, s.r.kette) * .04); funkel(s, z.x + z.nx * .3, z.y + .3, z.z + z.nz * .3, d.voll ? 16 : 8, z.nx, z.nz); g.ctx.cam.shake?.(d.voll ? .1 : .05); z.glueht = .01;
    if (z.art === 'tuer') { lege(k, z.x + zuf(-.2, .2), z.boden + .19, z.z + zuf(-.15, .15), atan2(z.nx, z.nz) + zuf(-.4, .4)); ton(g, 'thud', .5, 1.2, z); if (s.redeT <= 0 && random() < .5) rede(s, { x: z.bx + z.nx * .5, y: z.boden + 2.5, z: z.bz + z.nz * .5 }, 'tuer'); }
    else if (z.art === 'balkon') { const m = s.leute.find((q) => q.z === z); lege(k, z.x, z.y - .3, z.z, atan2(z.nx, z.nz)); if (m) { m.p.play('cheer'); m.t = 3; m.da = true; } rede(s, { x: z.x, y: z.y + 1.3, z: z.z }, 'balkon'); }
    else if (z.art === 'schlot') { k.art = 'weg'; z.husten = 1.1; ton(g, 'thud', .7, .6, z); if (s.redeT <= 0) rede(s, { x: z.x, y: z.y + .6, z: z.z }, 'schlot'); }
    else { k.art = 'weg'; hud.sag({ x: z.x, y: z.y + 1.1, z: z.z }, SPRUCH.bolle[min(1, z.nr)]); s.redeT = 2.6; ton(g, 'horn', .5, 1.1, z); s.polizist?.play?.('drive', { seat: .3 }); }
    return;
  }
  if (art === 'daneben') { const k = d.k, z = d.ziel, f = max(3, d.v * .45); hud.pop({ x: d.x1, y: d.y1 + .9, z: d.z1 }, d.art === 'leer' ? aus(SPRUCH.leer) : SPRUCH[d.art][0], 'schlecht'); Object.assign(k, { art: 'rollt', x: d.x1, y: d.y1, z: d.z1, vx: -sin(v.heading) * f * .5, vz: -cos(v.heading) * f * .5, vy: 2.4, n: 0 }); ton(g, 'thud', .55, .85, { x: d.x1, y: d.y1, z: d.z1 }); puff(s, d.x1, d.y1, d.z1, 9); void z; return; }
  if (art === 'vorbei') { hud.ziel(d.ziel, 'weg'); if (d.ziel.art === 'bolle' && s.redeT <= 0) { hud.pop({ x: d.ziel.x, y: d.ziel.y + 1, z: d.ziel.z }, SPRUCH.bolleLeer[d.ziel.nr % 2], 'klein'); s.redeT = 1.5; } return; }
  if (art === 'mal') { ton(g, 'coin', .45, .8 + d.mal * .1); hud.puls(); return; }
  if (art === 'riss') { hud.pop({ x: v.pos.x, y: v.pos.y + 1.8, z: v.pos.z }, SPRUCH.riss[d.grund], 'schlecht'); ton(g, 'crack', .3, .8); return; }
  if (art === 'mann') { const m = d.mann; umfahren(s, m, v); ton(g, 'schneeball', .9, zuf(.8, 1.1), m); ton(g, 'thud', .5, zuf(.9, 1.3)); puff(s, m.x, m.y + .7, m.z, 10); g.ctx.cam.shake?.(.16); hud.pop({ x: m.x, y: m.y + 1.6, z: m.z }, zahl(d.punkte), ''); v.vel.multiplyScalar(.985); return; }
  if (art === 'strike') { const [a, b] = SPRUCH.strike[min(2, d.gruppe.nr ??= s.strikes++)]; hud.ruf(`${a} ${zahl(d.punkte)}`, b, 2300); ton(g, 'fanfare', .5); funkel(s, d.mann.x, d.mann.y + 1, d.mann.z, 22, 0, 0); return; }
  if (art === 'echt') { ton(g, 'laugh', .6, 1.2, d.mann); hud.pop({ x: d.mann.x, y: d.mann.y + 2, z: d.mann.z }, SPRUCH.echt[0], 'klein'); s.echt = d.mann; s.echtT = 0; return; }
  if (art === 'martin') { martinSagt(g, d); return; }
  if (art === 'ende') ende(g, d);
}
function rede(s, p, art) { const l = SPRUCH[art], n = (s.n ??= {})[art] = ((s.n[art] ?? floor(random() * l.length)) + 1) % l.length; s.hud.sag(p, l[n]); s.redeT = 2.6; }
/** oberstes Päckchen vom Stapel; ist er fast leer, wächst unten eins nach (der Schlitten hat ein Geheimfach) */
function nimm(s) { const f = floor(random() * PAPIER.length); let k; if (s.oben > 8) { k = s.pk[--s.oben]; k.art = 'luft'; } else { k = { w: .36, h: .28, d: .32, f }; const alt = s.pk.length >= MAXP ? s.pk.findIndex((q) => q.art === 'liegt' || q.art === 'weg') : -1; if (alt >= 0) s.pk[alt] = k; else s.pk.push(k); } return k; }
function lege(k, x, y, z, ry) { Object.assign(k, { art: 'liegt', x, y: y + k.h / 2, z, rx: 0, ry, rz: 0 }); }

function ende(g, d) {
  const s = g.s, { hud, v } = s, ziel = d.wie === 'ziel'; s.nach = 6.2; schluss(g); g.ctx.audio.music?.(null); s.heim?.setVolume?.(0);
  for (let i = 0; i < 5; i++) setTimeout(() => g.ctx.minigames.active === g && ton(g, 'churchbell', .75, i % 2 ? .84 : 1), 200 + i * 1150);
  if (ziel) { hud.ruf(d.bonus ? `Vor sechs! +${TAUSEND.format(d.bonus)}` : d.rest > 2 ? 'Vor sechs!' : 'Punkt sechs!', s.r.zahl.treffer < 10 ? 'Käthe: „Pünktlich. Aber der Schlitten ist ja noch voll.“' : 'Käthe: „Pünktlich. Jetzt Punsch. Keine Widerrede.“', 4600); s.kaethe.play('cheer'); ton(g, 'applause', .5); for (let i = 0; i < 40; i++) stern(s, v.pos.x + zuf(-5, 5), v.pos.y + zuf(3, 7), v.pos.z + zuf(-5, 5), zuf(-.4, .4), zuf(-1, 0), zuf(-.4, .4), zuf(.05, .13), zuf(2, 4.5), i % 3 ? GOLD : WEISS, .5); }
  else hud.ruf('Sechs Uhr!', 'Die Glocken läuten. Der Rest kommt morgen, sagen alle Zusteller.', 4600);
  // die erste Zeile von Luthers Weihnachtslied, mit Glöckchen
  [12, 11, 9, 11, 7, 9, 11, 12].forEach((n, i) => setTimeout(() => g.ctx.minigames.active === g && ton(g, 'bell', .34, 2 ** ((n - 5) / 12)), 900 + i * 500));
}

// ---------------------------------------------------------------- Martin
function martinSagt(g, { was, punkte }) {
  const s = g.s, { hud } = s, f = s.martin; if (!f) return; const p = f.object3d.position;
  if (was === 'stoesst') { const v = s.v, h = v.heading; p.set(v.pos.x + sin(h) * 14 + cos(h) * 7, v.pos.y + 11, v.pos.z + cos(h) * 14 - sin(h) * 7); s.mA = p.clone(); f.object3d.visible = true; f.play?.('fly'); ton(g, 'quack', .9, .7, p); hud.ruf('Achtung, Schwan!', '', 1100); }
  else if (was === 'klaut') { s.goldBei = 'martin'; hud.ruf('Martin hat den Stollen!', 'Das goldene Päckchen. Fahr hinterher und hol es dir!', 2600); ton(g, 'fail', .5, 1.2); g.ctx.animals?.feathers?.(p.x, p.y, p.z, '#f4f1ea', 8); }
  else if (was === 'gefangen') { s.goldBei = 'zurueck'; s.goldT = 0; s.goldV = s.gold.position.clone(); hud.ruf(`Stollen zurück! +${TAUSEND.format(punkte)}`, 'Martin sagt, er wollte nur mal riechen.', 2400); ton(g, 'success', .7); g.ctx.animals?.feathers?.(p.x, p.y, p.z, '#f4f1ea', 14); s.mW = 0; }
  else { hud.ruf('Weg ist er', 'Der Schwanenteich isst heute Stollen.', 2200); ton(g, 'quack', .8, .8); s.mW = 0; }
}
function martin(g, dt) {
  const s = g.s, f = s.martin, m = s.r.martin, o = s.schlitten; V.set(0, .95 + .12 * (s.oben > 14 ? 1 : 0), .55).applyMatrix4(o.g.matrixWorld);
  if (f?.object3d.visible) {
    const p = f.object3d.position;
    if (m.zust === 'stoesst') { const u = klemm(m.t / 1.15, 0, 1), k = u * u * (3 - 2 * u); p.lerpVectors(s.mA, W.copy(V).setY(V.y + .5), k); f.object3d.rotation.y = s.v.heading; }
    else if (m.zust === 'flieht') { const u = min(1, m.t / .8); p.lerp(W.set(m.x, m.y, m.z), u >= 1 ? 1 : zu(6, dt)); f.object3d.rotation.y = m.h - cos(m.t * 1.1) * .16; g.marker('martin', { x: p.x, y: p.y + .9, z: p.z, label: 'Stollen', icon: 'stern', color: '#e0b04a' }); }
    else if (s.mW != null) { g.marker('martin', null); s.mW += dt; const h = f.object3d.rotation.y += dt * .7; p.x -= sin(h) * 11 * dt; p.z -= cos(h) * 11 * dt; p.y += 5.5 * dt; if (s.mW > 5) { f.object3d.visible = false; s.mW = null; } }
    if (dt) f.update(dt);
  }
  const q = s.gold; if (s.goldBei === 'schlitten') { q.position.copy(V); q.rotation.set(o.nick, o.h, o.roll); }
  else if (s.goldBei === 'martin') { const p = f.object3d.position; if (m.zust === 'weg' && s.mW == null) q.visible = false; q.position.set(p.x - sin(f.object3d.rotation.y) * .3, p.y - .42 + sin(s.zeit * 8) * .04, p.z - cos(f.object3d.rotation.y) * .3); q.rotation.set(sin(s.zeit * 5) * .2, f.object3d.rotation.y, sin(s.zeit * 6) * .2); if (dt && random() < dt * 14) stern(s, q.position.x, q.position.y, q.position.z, zuf(-.6, .6), zuf(-.8, .2), zuf(-.6, .6), .06, .7, GOLD, 1); }
  else { s.goldT += dt / .45; q.position.lerpVectors(s.goldV, V, min(1, s.goldT)); q.position.y += sin(min(1, s.goldT) * PI) * 1.2; if (s.goldT >= 1) s.goldBei = 'schlitten'; }
}

// ---------------------------------------------------------------- Leute
function leute(g, dt) {
  const s = g.s, { ctx } = g; s.redeT -= dt; const pos = s.v.pos;
  if ((s.takt -= dt) < 0) { s.takt = .3; for (let j = 0; j < s.leute.length; j++) { const m = s.leute[j]; let z = null; for (let i = j; i < s.balkone.length; i += s.leute.length) if (s.balkone[i].s > s.s - 24) { z = s.balkone[i]; break; } if (z && z !== m.z) { m.z = z; m.da = false; const o = m.p.object3d; o.position.set(z.bx + z.nx * .5, z.boden + HOCH, z.bz + z.nz * .5); o.rotation.y = atan2(-z.nx, -z.nz); m.p.play('wave'); } m.p.object3d.visible = !!m.z && hypot(m.p.object3d.position.x - pos.x, m.p.object3d.position.z - pos.z) < 75; }
    // Bolle ist schon wieder da: nach dem ersten Platz steht er am zweiten
    const b = s.bolle[1]; if (s.wagen && b && !s.bolleN && s.s > s.bolle[0].s + 90) { s.bolleN = 1; s.wagen.place(b.auto.x, b.auto.z, b.auto.h); }
    if (s.wagen) s.polizist.object3d.visible = hypot(s.wagen.pos.x - pos.x, s.wagen.pos.z - pos.z) < 60; }
  for (const m of s.leute) if (m.p.object3d.visible) { if (m.t > 0 && (m.t -= dt) <= 0) m.p.play('clap'); m.p.lookAt?.(ctx.player.object3d); m.p.update(dt); } if (s.polizist?.object3d.visible) s.polizist.update(dt); const k = s.kaethe, d = hypot(k.object3d.position.x - pos.x, k.object3d.position.z - pos.z); k.object3d.visible = d < 90; if (d < 90) k.update(dt);
}

// ---------------------------------------------------------------- Teilchen
function flocke(s, x, y, z, vx, vy, vz, r, dauer, farbe, g = 3) { const f = s.fl[s.fi++ % FLOCKEN]; Object.assign(f, { x, y, z, vx, vy, vz, r, t: dauer, d: dauer, g, w: random() * 6 }); f.c = farbe; }
function stern(s, x, y, z, vx, vy, vz, r, dauer, farbe, g = 3) { const f = s.sl[s.si++ % STERNE]; Object.assign(f, { x, y, z, vx, vy, vz, r, t: dauer, d: dauer, g, w: random() * 6 }); f.c = farbe; }
function puff(s, x, y, z, n) { for (let i = 0; i < n; i++) flocke(s, x + zuf(-.2, .2), y + zuf(0, .3), z + zuf(-.2, .2), zuf(-2, 2), zuf(1, 3.4), zuf(-2, 2), zuf(.1, .3), zuf(.35, .75), PULVER, 6); }
function funkel(s, x, y, z, n, nx, nz) { for (let i = 0; i < n; i++) stern(s, x, y, z, zuf(-2.2, 2.2) + nx * 1.4, zuf(1, 4.4), zuf(-2.2, 2.2) + nz * 1.4, zuf(.06, .15), zuf(.5, 1.1), i % 3 ? GOLD : WEISS, 5); }
function umfahren(s, m, v) { const i = s.pins.indexOf(m), u = max(4, v.speed), fx = -sin(v.heading), fz = -cos(v.heading), q = klemm((m.x - v.pos.x) * -fz + (m.z - v.pos.z) * fx, -1, 1); [[.4, .36], [.3, .92], [.21, 1.33]].forEach(([r, h], k) => { s.kg[i * 3 + k] = { x: m.x, y: m.y + h, z: m.z, r: r * m.gr, vx: fx * u * zuf(.5, .95) - fz * (q * 3 + zuf(-1.4, 1.4)), vy: zuf(1.4, 3.2) + k * 1.1, vz: fz * u * zuf(.5, .95) + fx * (q * 3 + zuf(-1.4, 1.4)), y0: m.y, t: 2.6 }; }); }
function teilchen(g, dt) {
  const s = g.s; if (!dt) return; const c = g.ctx.camera.quaternion;
  const lauf = (L, mesh, dreht) => { for (let i = 0; i < L.length; i++) { const f = L[i]; if (!(f.t > 0)) { if (f.an) { f.an = false; mesh.setMatrixAt(i, NULL); } continue; } f.t -= dt; f.vy -= f.g * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; f.an = true; const k = f.t / f.d, r = f.r * (dreht ? min(1, k * 2.5) : f.g < 0 ? 1.9 - k : .5 + k * .6); if (dreht) Q.copy(c).multiply(Q2.setFromAxisAngle(V.set(0, 0, 1), f.w + f.t * 4)); else Q.copy(c).multiply(Q2.setFromAxisAngle(V.set(0, 0, 1), f.w)); if (f.t <= 0) M.copy(NULL); else M.compose(V.set(f.x, f.y, f.z), Q, W.setScalar(max(.001, r))); mesh.setMatrixAt(i, M); mesh.setColorAt(i, f.c); } mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; };
  if ((s.rauch -= dt) < 0) { s.rauch = .16; for (const z of s.ziele) if (z.art === 'schlot' && abs(z.s - s.s) < 60) { const h = z.husten > 0; flocke(s, z.x + zuf(-.1, .1), z.y + .1, z.z + zuf(-.1, .1), zuf(-.15, .15) + .25, h ? 2.6 : zuf(.7, 1), zuf(-.15, .15), h ? .3 : .17, h ? 1.6 : 2, h ? GRAU2 : GRAU, -.05); if (h) { z.husten -= .16; stern(s, z.x, z.y + .2, z.z, zuf(-1, 1), zuf(2, 4), zuf(-1, 1), .07, .8, GOLD, 4); } } }
  lauf(s.fl, s.flocken, false); lauf(s.sl, s.sterne, true); let da = false; for (let i = 0; i < s.kg.length; i++) { const b = s.kg[i]; if (!b) continue; da = true; b.t -= dt; b.vy -= 11 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < b.y0 + b.r && b.vy < 0) { b.y = b.y0 + b.r; b.vy *= -.32; b.vx *= .72; b.vz *= .72; } const k = klemm(b.t / .5, 0, 1); if (b.t <= 0) { s.kg[i] = null; s.kugeln.setMatrixAt(i, NULL); } else s.kugeln.setMatrixAt(i, M.makeScale(b.r * k, b.r * k, b.r * k).setPosition(b.x, b.y, b.z)); } if (da) s.kugeln.instanceMatrix.needsUpdate = true;
}
const GRAU = new THREE.Color('#b9c0cc'), GRAU2 = new THREE.Color('#5c5a60');

// ---------------------------------------------------------------- Bild
function zeige(g, dt) {
  const s = g.s, { r, S, v } = s, c = g.ctx.camera, qc = c.quaternion, T = s.zeit; s.wurfT += dt;
  for (const f of s.stuecke) { const n = abs(f.s - s.s) < 175 || s.s > S.L - 60 && f.s > S.L - 120; for (const m of f.n) m.visible = n; }
  // Ringe und Lichtschein
  const st = r.stern; for (const z of s.ziele) {
    const i = z.i, d = z.s - s.s, an = z === st.ziel; let k = 0; if (!z.fertig && !z.vorbei && !z.aus && d < SICHT && d > -9 && !r.ende) { k = RING[z.art] * klemm((SICHT - d) / 12, 0, 1) * (an ? 1 + (st.gut ? .06 * sin(T * 22) : 0) : .82); C.copy(an ? st.voll ? WEISS : st.gut ? GRUEN : GOLD : z.art === 'bolle' ? BLAU : BLASS); } s.ringe.setMatrixAt(i, k > 0 ? M.compose(V.set(z.x, z.y + HEBE[z.art], z.z), qc, W.setScalar(k)) : NULL); if (k > 0) s.ringe.setColorAt(i, C);
    if (z.glueht) { z.glueht = min(1, z.glueht + dt * 4); const p = .8 + .2 * sin(T * 3 + i), y = z.art === 'tuer' ? z.boden + 1.35 : z.y + .2; C.set('#ffb24d').multiplyScalar(.62 * z.glueht * p); s.schein.setMatrixAt(i, z.art === 'bolle' ? NULL : M.compose(V.set(z.x + z.nx * .25, y, z.z + z.nz * .25), Q.setFromAxisAngle(W.set(0, 1, 0), atan2(z.nx, z.nz)), G.set(4.4, 4.2, 1))); s.schein.setColorAt(i, C); }
  } for (const m of [s.ringe, s.schein]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
  const z = st.ziel; s.stern.visible = !!z && !r.ende && st.e < 26; if (s.stern.visible) { s.stern.position.set(st.x, st.y + HEBE[z.art], st.z); s.stern.quaternion.copy(qc); s.stern.scale.setScalar(RING[z.art] * (st.gut ? 1.05 : 1)); s.stern.material.color.copy(st.gut ? GRUEN : EIS).multiplyScalar(st.voll ? 1.6 : 1.1); }
  // Wegpfeile im Schnee
  const s0 = Math.ceil(s.s / 5.5) * 5.5; for (let i = 0; i < PFEILE; i++) { const m = s0 + 5.5 * (i + 1), p = S.an(min(S.L - 1, m)), d = m - s.s; if (m > S.L - 6 || r.ende) { s.pfeile.setMatrixAt(i, NULL); continue; } const k = klemm(d / 14, .35, 1) * klemm((78 - d) / 18, 0, 1); s.pfeile.setMatrixAt(i, M.compose(V.set(p.x, p.y + .07, p.z), Q.setFromAxisAngle(W.set(0, 1, 0), p.h), G.setScalar(max(.001, k)))); s.pfeile.setColorAt(i, C.copy(GOLD).multiplyScalar(.5 + .5 * sin(T * 5 - i * .75) ** 2)); } s.pfeile.instanceMatrix.needsUpdate = true; s.pfeile.instanceColor.needsUpdate = true;
  // Päckchen: Stapel auf dem Schlitten, im Flug, liegend
  const mw = s.schlitten.g.matrixWorld; for (let i = 0; i < MAXP; i++) {
    const k = s.pk[i]; if (!k || k.art === 'weg') { M.copy(NULL); } else if (k.art === 'stapel') M.compose(V.set(k.x, k.y, k.z), Q.setFromAxisAngle(W.set(0, 1, 0), k.r), G.set(k.w, k.h, k.d)).premultiply(mw);
    else { if (k.art === 'luft') { r.ort(k.p, O); k.x = O.x; k.y = O.y; k.z = O.z; k.rx += k.dreh[0] * dt; k.ry += k.dreh[1] * dt; k.rz += k.dreh[2] * dt; if (dt && k.p.art === 'voll') stern(s, O.x, O.y, O.z, 0, 0, 0, .05, .3, GOLD, 0); }
      else if (k.art === 'rollt') { k.vy -= 11 * dt; k.x += k.vx * dt; k.y += k.vy * dt; k.z += k.vz * dt; k.rx += 7 * dt; const y = k.boden ??= g.y(k.x, k.z); if (k.y < y + k.h * .4 && k.vy < 0) { k.y = y + k.h * .4; k.vy *= -.35; k.vx *= .5; k.vz *= .5; if (++k.n > 2) { k.art = 'liegt'; k.rx = .2; k.rz = .12; } } }
      M.compose(V.set(k.x, k.y, k.z), Q.setFromEuler(E.set(k.rx, k.ry ?? 0, k.rz ?? 0)), G.set(k.w, k.h, k.d)); }
    s.papier.setMatrixAt(i, M); s.schleife.setMatrixAt(i, M); if (k) s.papier.setColorAt(i, C.set(PAPIER[k.f])); } s.papier.instanceMatrix.needsUpdate = s.schleife.instanceMatrix.needsUpdate = s.papier.instanceColor.needsUpdate = true;
  // Schneemänner; der echte hüpft auf zwei Beinen beiseite
  s.pins.forEach((m, i) => { if (m.um || abs(m.x - v.pos.x) + abs(m.z - v.pos.z) > 130) return void s.mann.setMatrixAt(i, NULL); const h = m.echt ? sin(min(1, m.weg) * PI) * .5 + (m.weg > 0 ? .34 : 0) : 0, x = m.echt ? m.x + m.nx * m.weg * 2 : m.x, zz = m.echt ? m.z + m.nz * m.weg * 2 : m.z; s.mann.setMatrixAt(i, M.compose(V.set(x, m.y + h, zz), Q.setFromAxisAngle(W.set(0, 1, 0), m.dreh), G.setScalar(m.gr))); if (m.echt && m.weg > 0) { s.beine.visible = true; s.beine.position.set(x, m.y + h - .34, zz); s.beine.rotation.y = m.dreh; } }); s.mann.instanceMatrix.needsUpdate = true;
}
/** Hilfe unten: anfangs erklären, beim Stern im Ring „Jetzt!“ */
function hinweis(g) { const s = g.s, { r, hud } = s, st = r.stern, taste = g.input.label('fire'), t = typeof taste === 'string' ? taste : taste.de; if (r.ende) return hud.hinweis('', ''); if (r.zahl.treffer >= ERSTE || !st.ziel || st.e > 30) return hud.hinweis('', r.zahl.treffer >= 1 || r.t > 3 ? '' : 'Folge den Pfeilen im Schnee'); if (st.gut) return hud.hinweis(t, 'Jetzt werfen!', true); return hud.hinweis(t, r.zahl.treffer < 2 ? 'Wirf, wenn der Stern im Ring sitzt' : 'Stern in den Ring'); }
