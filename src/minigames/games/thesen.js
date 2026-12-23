// Thesen: Blätter aus dem Wind fischen, an die Übungstür nageln, bevor die Menge es sich anders überlegt. Vorplatz der Schlosskirche, Türseite.
// Entscheidung pro Sekunde: noch ausholen (ein Schlag = Meisterschlag) oder loslassen? Lose Blätter nachnageln oder das nächste fangen? Oben zählt es halb so viel mehr, dafür zerrt dort der Wind; unten kommt der Plakatkleber hin.
// Fällt die Stimmung auf null, gibt es bis zu dreimal eine letzte Chance: ein Blatt aufhängen, bevor alle weg sind. In den letzten Sekunden kommt das goldene Blatt: ein Versuch, fünffach.
import { THESEN, LETZTE, GOLDENE, PLAKATE, PROSPEKTE, RUF } from '../lib/thesen-texte.js';
import { baueBuehne, Blatt, PLAETZE, BLATT, TUER, nagel, linkeHand, hammerHand, aermel, schwan, Teilchen } from '../lib/thesen-kulisse.js';
import { toene } from '../lib/thesen-ton.js';
import { Anzeige } from '../lib/thesen-anzeige.js';

const ORT = { x: -387.2, z: -12.8 }, A = 1.343, SA = Math.sin(A), CA = Math.cos(A); // Tür schaut nach Osten, die Morgensonne scheint drauf, dahinter steht der Turm
const DAUER = 90, FOV = 42, VM = 1.62, TAN = Math.tan(FOV * Math.PI / 360), EB = .2, MEDAILLEN = [5000, 25000, 55000], OBEN = 1.5, CHANCE = [9, 7.5, 6];
const zz = (n) => Math.round(n).toLocaleString('de-DE'), SCHMAL = '<style>.mg-card .mg-score{font-size:3.6em;white-space:nowrap}</style>'; // fünfstellig passt sonst nicht in eine Zeile
const { min, max, abs, sin, cos, hypot, random, PI } = Math, klemm = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, zuf = (a, b) => a + random() * (b - a), wahl = (l) => l[random() * l.length | 0], weich = (t) => t * t * (3 - 2 * t), misch = (a, b, t) => a + (b - a) * t;
const mische = (l) => { for (let i = l.length - 1; i > 0; i--) { const j = random() * (i + 1) | 0; [l[i], l[j]] = [l[j], l[i]]; } return l; };
/** Bühne (u, v, n) -> Welt */
const welt = (s, u, v, n, o) => o.set(ORT.x + u * CA + n * SA, s.y0 + v, ORT.z - u * SA + n * CA);

export default {
  id: 'thesen', cat: 'geschick',
  name: { de: 'Die Thesentür' }, desc: { de: 'Der Wind bringt die Blätter, du bringst den Hammer. Nagle die Thesen an die Übungstür, bevor die Menge es sich anders überlegt. An die echte darfst du nicht: Bronze, Denkmalschutz, Bolle.' },
  how: [{ keys: 'Maus / WASD', de: 'Hand führen, Blätter aus dem Wind fischen' }, { keys: 'Maus links / Leertaste', de: 'Halten zum Ausholen, im grünen Feld loslassen' }, { keys: 'Antippen', de: 'Fremde Plakate abreißen, Plakatkleber und Schwan verscheuchen' }, { keys: 'Oben', de: 'Zählt halb so viel mehr. Der Wind weiß das auch' }],
  place: { x: ORT.x + SA * 3.7, z: ORT.z + CA * 3.7, heading: A }, radius: 3, hour: 8, weather: 'clear', countdown: true,
  score: { unit: { de: 'Punkte' }, better: 'high', medals: MEDAILLEN, fmt: (v) => zz(v) + ' Punkte' },

  async load(g) {
    const s = g.s, { ctx, THREE } = g; toene(ctx.audio); s.story = !!g.opt.story; s.V = new THREE.Vector3(); s.V2 = new THREE.Vector3(); s.blick = new THREE.Vector3();
    if (s.story) ctx.sky.setHour?.(17.8); // Kapitel 8: kurz vor sechs, nicht acht Uhr morgens. Danach stellt der Ablauf die alte Zeit zurück
    let y = -1e9; for (const [u, n] of [[-2.5, -1], [2.5, -1], [-2.5, 1.6], [2.5, 1.6], [0, 0]]) y = max(y, g.world.height(ORT.x + u * CA + n * SA, ORT.z - u * SA + n * CA)); s.y0 = y + .36;
    const b = s.b = baueBuehne(!s.story); b.st.position.set(ORT.x, s.y0, ORT.z); b.st.rotation.y = A; g.add(b.st); g.collider({ type: 'box', x: ORT.x + .3 * SA, z: ORT.z + .3 * CA, w: 4.9, d: 2.8, rot: A, y0: y - 1, y1: s.y0 });
    Object.assign(s, { t: 0, plaetze: PLAETZE.map((p) => ({ ...p, ding: null })), luft: [], hand: null, kombo: 0, komboT: 0, laune: .72, cu: 0, cv: 1.4, hu: 0, hv: 1.4, ruck: 0, wind: 0, boe: null, boeT: 5, richt: 1, tempo: 1, stun: 0, klebt: null, dreh: null, stufe: 1, genagelt: 0, meister: 0, daumen: 0, krumme: 0, meisterTuer: true, tut: 0, spawnT: .1, ts: 1, tsT: 0, phase: 'vor', anf: 0, halt: true, blau: 0, hammer: { sw: .5, zu: .5 }, hn: .1, gesehen: new Set(), goldT: 13, rivT: 15, schwT: 34, letzterRuf: 0, chance: null, chancen: 0, wunsch: false });
    // Vorrat an Thesen: ungelesene zuerst (Thesenbuch), Nummern ohne Lücken
    const gel = new Set(ctx.save.get('thesen:gelesen', [])), neu = mische(THESEN.map((_, i) => i).filter((i) => !gel.has(i))), alt = mische([...gel].filter((i) => THESEN[i])); s.gelesen = gel; s.vorrat = [...neu, ...alt]; s.nr = s.story ? 84 : 1; s.rueck = [];
    // Hände, Hammer, Ziele
    s.li = linkeHand(); s.re = hammerHand(); s.al = aermel(); s.ar = aermel(); b.st.add(s.li.root, s.re.root, s.al.mesh, s.ar.mesh); s.teil = new Teilchen(); b.st.add(s.teil.mesh);
    const rg = new THREE.Shape(); const w = BLATT.w / 2 + .02, h = BLATT.h / 2 + .02; rg.moveTo(-w, -h); rg.lineTo(w, -h); rg.lineTo(w, h); rg.lineTo(-w, h); rg.closePath(); const lo = new THREE.Path(), e = .028; lo.moveTo(-w + e, -h + e); lo.lineTo(-w + e, h - e); lo.lineTo(w - e, h - e); lo.lineTo(w - e, -h + e); lo.closePath(); rg.holes.push(lo);
    s.rm = new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .8, depthWrite: false, toneMapped: false }); s.rahmen = new THREE.Mesh(new THREE.ShapeGeometry(rg), s.rm); s.rahmen.visible = false; s.rm2 = new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .34, depthWrite: false }); s.frei = new THREE.InstancedMesh(s.rahmen.geometry.clone(), s.rm2, 12); s.frei.frustumCulled = false; PLAETZE.forEach((p, i) => s.frei.setColorAt(i, new THREE.Color(p.reihe === 2 && !s.story ? '#ffc93c' : '#f6ead0'))); b.st.add(s.rahmen, s.frei);
    s.naegel = []; s.kn = nagel(true); s.kn.visible = false; b.st.add(s.kn);
    // Menge: links und rechts neben der Tür, folgt mit dem Blick den Blättern
    s.leute = [['stadtknecht', -3.12, -.2, 71, false], ['oma', -2.68, .62, 11, true], ['kind', 2.62, .72, 73, false], ['tourist', 2.86, -.12, 74, false], ['student', 3.42, -.55, 75, true]].map(([outfit, u, n, seed, female], i) => { const p = g.person({ outfit, seed, female, age: outfit === 'kind' ? 9 : outfit === 'oma' ? 78 : undefined }), v = welt(s, u, 0, n, s.V); v.y = g.y(v.x, v.z); p.object3d.position.copy(v); const L = { p, u, n, i, basis: 'idle', t: zuf(0, 3), gier: A + Math.atan2(u, n - 1.9) }; p.object3d.rotation.y = L.gier; p.play?.('idle'); p.setSpeed?.(0); return L; });
    const r = g.person({ outfit: 'anzug', seed: 44, color: '#6b2f7a' }); s.riv = { p: r, st: 'aus' }; r.object3d.visible = false;
    const sw = schwan(); sw.root.visible = false; sw.root.scale.setScalar(1.15); b.st.add(sw.root); s.schwan = { ...sw, st: 'aus', ph: 0 };
    s.anz = new Anzeige(g); s.oldFov = ctx.camera.fov; s.cursor = ctx.canvas.style.cursor; ctx.player.setVisible?.(false);
    const zeig = (ev) => { if (ev.pointerType !== 'touch') return; s.zeiger = [ev.clientX, ev.clientY]; }; g.listen(ctx.canvas, 'pointerdown', (ev) => { zeig(ev); if (ev.pointerType === 'touch') s.finger = true; }); g.listen(ctx.canvas, 'pointermove', zeig); for (const k of ['touchstart', 'touchend']) g.listen(ctx.canvas, k, (ev) => ev.preventDefault(), { passive: false }); for (const k of ['pointerup', 'pointercancel']) g.listen(window, k, (ev) => { if (ev.pointerType === 'touch') s.finger = false; });
    s.mx = g.input.mouse.x; s.my = g.input.mouse.y; haende(g, 0); b.update(.01, 0); for (const L of s.leute) L.p.update(.01); g.camera((c, dt) => kamera(g, c, dt));
  },

  start(g) {
    const s = g.s; s.phase = 'spiel'; s.anz.an(true); g.ctx.canvas.style.cursor = 'none'; g.ctx.audio.music('festival'); s.menge = g.loop('crowd', { vol: .22 }); if (!s.story) { punkte(g, 0); g.hud('kombo', { de: 'Kombo' }, '×1'); }
    if (s.story) g.hud('thesen', { de: 'These' }, '83'); else g.timer(DAUER, () => { if (s.ch || s.schlag) s.nach = 1.4; else ende(g, 'zeit'); }); // wer beim letzten Ton ausholt, darf noch zuschlagen
    neuesBlatt(g, { u: -.9 }); neuesBlatt(g, { u: 1.1 }); ruf(g, 'start', .9);
  },

  update(g, dt0) {
    const s = g.s; if (s.tsT > 0) { s.tsT -= dt0; if (s.tsT <= 0) s.ts = 1; } const dt = dt0 * s.ts; s.t += dt; const ph = s.phase, auf = s.story ? min(.3, g.time / 200) : klemm(g.time / DAUER), schluss = !s.story && ph === 'spiel' && (s.nach > 0 || g.left != null && g.left < 10); s.tempo = 1 + auf * .75;
    if (s.nach > 0 && ph === 'spiel' && ((s.nach -= dt) <= 0 || !s.ch && !s.schlag)) { s.nach = 0; ende(g, 'zeit'); } else if (ph === 'spiel') { eingabe(g, dt0); wetter(g, dt, auf, schluss); nachschub(g, dt, auf); stoerer(g, dt, auf); stimmung(g, dt, auf, schluss); } else if (ph !== 'finale') { s.wind *= Math.exp(-dt * 2); ausklang(g, dt); } else { eingabe(g, dt0); s.wind = sin(s.t * .8) * .05; }
    if (ph !== 'vor' && s.phase !== 'aus') { rivale(g, dt); flugSchwan(g, dt); }
    ausholen(g, dt); papier(g, dt); drehtuer(g, dt); s.fokus = s.ch || s.schlag || s.dreh || ph === 'ende' ? s.fokus && (s.ch || s.schlag) ? s.fokus : null : fokus(g); haende(g, dt); zeigeZiel(g); s.b.update(dt, s.wind); s.teil.update(dt, s.wind);
    if (abs(s.wind) > .25 && random() < dt * 26 * abs(s.wind)) s.teil.laub(s.wind);
    if (!s.story && ph === 'spiel') g.hud('kombo', { de: 'Kombo' }, '×' + mal(s)); menge(g, dt); tippe(g);
  },

  stop(g) {
    const s = g.s; if (!s.b) return; g.ctx.audio.music(null); g.ctx.canvas.style.cursor = s.cursor ?? ''; g.ctx.player.setVisible?.(true); g.ctx.camera.fov = s.oldFov; g.ctx.camera.updateProjectionMatrix(); s.anz?.weg(); s.teil?.weg();
    for (const p of s.plaetze) p.ding?.blatt?.weg(); for (const b of [...s.luft, s.hand, s.klebt?.b, ...(s.hinten ?? []).map((h) => h.ding), s.schwan?.beute, s.riv?.blatt && { blatt: s.riv.blatt }]) b?.blatt?.weg();
    for (const m of [...s.b.muell, ...s.li.mats, ...s.re.mats, s.al.m, s.ar.m, s.schwan.m, s.rm, s.rm2, s.frei]) m?.dispose?.();
  },
};

const mal = (s) => 1 + min(3, s.kombo / 4 | 0);
function punkte(g, n) { g.points = (g.points ?? 0) + n; g.hud('points', { de: 'Punkte' }, zz(g.points)); }
const abstand = (g) => { const a = g.ctx.camera.aspect || 1.78; return max(5.25, 2.42 / (TAN * a)); };
/** Punkt der Bühne auf die Zielebene (n = EB) vom Auge aus geworfen: so fängt man, was man sieht */
const sicht = (g, v, n) => (g.s.D - EB) / (g.s.D - n), su = (g, u, n) => u * sicht(g, 0, n), sv = (g, v, n) => VM + (v - VM) * sicht(g, 0, n);
/** Bühnenpunkt -> Bildschirm */
function schirm(g, u, v, n) { const c = g.ctx.camera, p = welt(g.s, u, v, n, g.s.V2).project(c); return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight]; }
function zahl(g, u, v, text, farbe, gross = 1, klein) { const [x, y] = schirm(g, u, v, .2); g.s.anz.zahl(klemm(x, 90, innerWidth - 90), klemm(y, 110, innerHeight - 90), text, farbe, gross, klein); }
function klang(g, n, o) { g.sound('thesen:' + n, o); }
function zeitlupe(s, k, d) { s.ts = k; s.tsT = d; }

// --- Kamera ---
function kamera(g, c, dt) {
  const s = g.s, off = s.phase === 'vor' ? !g.ctx.ui.isOpen?.() && g.loaded : true; s.D = abstand(g); if (off) s.anf += min(dt || .016, .05) * (s.phase === 'vor' ? 1 : 2.4);
  const k = weich(klemm(s.anf / 2.5)), z = g.ctx.time.real ? performance.now() / 1000 : 0; s.kx = misch(s.kx ?? 0, s.cu * .07, .1); s.ky = misch(s.ky ?? 0, (s.cv - VM) * .06, .1); s.ruck *= Math.exp(-(dt || .016) * 9);
  let u = misch(sin(z * .13) * 1.6 - 2.6, s.kx, k), v = misch(.75, VM + .12 + s.ky, k), n = misch(15, s.D, k), lu = misch(-.5, s.kx * .4, k), lv = misch(8.4, VM + s.ky * .4, k), ln = misch(-6, 0, k);
  if (s.et != null) { const e = weich(klemm(s.et / 2.6)); u = misch(u, 1.7, e); v = misch(v, 1.25, e); n = misch(n, s.D + 3.4, e); lv = misch(lv, 2.35, e); }
  if (s.finT != null) { const e = weich(klemm(s.finT / .5)) - weich(klemm((s.finT - .9) / 1.3)) * 1.75; n *= 1 - (e > 0 ? .04 : .16) * e; v -= .16 * min(0, e); } // kaum heran, sonst liegt das „Pssst.“ der Oma außerhalb des Bildes
  const r = s.ruck * .09, a = z * 47; u += sin(a) * r; v += sin(a * 1.31 + 1) * r; if (c.fov !== FOV) { c.fov = FOV; c.updateProjectionMatrix(); }
  welt(s, u, v, n, c.position); c.lookAt(welt(s, lu, lv, ln, s.V)); c.rotateZ(sin(a * .9) * r * .25); c.updateMatrixWorld();
}

// --- Eingabe ---
function eingabe(g, dt) {
  const s = g.s, i = g.input, hh = s.D * TAN * (s.D - EB) / s.D, hw = hh * g.ctx.camera.aspect, ax = i.axis('x'), ay = i.axis('y');
  const auf = (x, y) => { s.cu = (x / innerWidth * 2 - 1) * hw; s.cv = VM + (1 - y / innerHeight * 2) * hh; s.maus = true; };
  if (s.zeiger) { auf(...s.zeiger); s.zeiger = null; } else if (abs(i.mouse.x - s.mx) + abs(i.mouse.y - s.my) > .5) { s.mx = i.mouse.x; s.my = i.mouse.y; auf(s.mx, s.my); }
  if (ax || ay) { s.maus = false; s.va = min(1, (s.va ?? 0) + dt * 5); const v = 3.3 * (.45 + .55 * s.va); s.cu += ax * v * dt; s.cv += ay * v * dt; } else s.va = 0;
  // ohne Maus hilft die Hand beim Greifen ein wenig mit
  if (!s.maus && !s.ch) { let z = null, d = .62; if (!s.hand) { for (const b of s.luft) { if (b.junk) continue; const u = su(g, b.u, b.n), v = sv(g, b.v, b.n), q = hypot(u - s.cu, v - s.cv); if (q < d) { d = q; z = [u, v]; } } } else if (!ax && !ay && s.fokus?.k === 'platz') z = [s.fokus.p.u, s.fokus.p.v + BLATT.nagel]; if (z) { const k = 1 - Math.exp(-dt * (s.hand ? 7 : 4)); s.cu += (z[0] - s.cu) * k; s.cv += (z[1] - s.cv) * k; } }
  s.cu = klemm(s.cu, -hw * .96, hw * .96); s.cv = klemm(s.cv, .1, 3.35);
  const da = i.down('fire') || i.down('jump') || !!s.finger, drin = da && !s.halt; s.halt = da; s.druecktLos = !da; if (drin) s.wunsch = true; if (!da) s.wunsch = false;
  if (s.stun > 0 || s.klebt || s.dreh || s.schlag || s.ch) { if (drin && s.klebt) { s.klebt.t -= .4; klang(g, 'papier', { vol: .6 }); s.teil.staub(s.hu, s.hv, .3, 4); } return; } if (s.wunsch) { s.wunsch = false; druck(g); } // zu früh gedrückt und gehalten: es geht los, sobald die Hände frei sind
}

function fokus(g) {
  const s = g.s, u = s.cu, v = s.cv, r = s.riv, w = s.schwan; if (s.stun > 0 || s.klebt) return null;
  if (r.st !== 'aus' && r.st !== 'flieht' && r.st !== 'fliegt' && abs(su(g, r.u, r.n) - u) < .34 && v < sv(g, 1.75, r.n) + .06) return { k: 'kusch' };
  if (w.st === 'kommt' || w.st === 'klaut') { if (hypot(su(g, w.u, w.n) - u, sv(g, w.v, w.n) - v) < .62) return { k: 'schwan' }; }
  let best = null, bd = s.hand ? .95 : .46;
  for (const p of s.plaetze) { const d = p.ding; if (s.hand ? d?.fest : !d || d.plakat || d.fest) continue; if (s.hand && d && !d.plakat) { const q = hypot(u - p.u, v - p.v - (p.ny ?? BLATT.nagel)); if (q < .3 && q < bd) { bd = q; best = { k: d.krumm ? 'krumm' : 'nagel', p }; } continue; } if (d?.plakat) { if (abs(u - p.u) < .36 && abs(v - p.v) < .43) { const q = hypot(u - p.u, v - p.v - BLATT.nagel); if (q < bd) { bd = q; best = { k: 'plakat', p }; } } continue; } const ny = p.ny ?? BLATT.nagel, q = hypot(u - p.u, v - p.v - ny); if (q < bd) { bd = q; best = s.hand ? { k: 'platz', p } : { k: d.krumm ? 'krumm' : 'nagel', p }; } }
  if (!s.hand && !best) for (const p of s.plaetze) if (p.ding?.plakat && abs(u - p.u) < .37 && abs(v - p.v) < .45) best = { k: 'plakat', p };
  return best;
}

function druck(g) {
  const s = g.s, f = s.fokus = fokus(g);
  if (!f) { if (s.finger) return; s.klopf = .16; g.sound('wood', { vol: .5 }); klang(g, 'schlag', { vol: .35, rate: .8 }); s.teil.staub(s.cu, s.cv, .12, 3); if (random() < .35) ruf(g, 'klopf'); return; }
  if (f.k === 'kusch') return kusch(g); if (f.k === 'schwan') return schwanWeg(g);
  if (f.k === 'plakat') return reisse(g, f.p);
  if (f.k === 'platz') { const b = s.hand, p = f.p; s.hand = null; p.ding = b; b.p = p; b.tiefe = 0; b.schlaege = 0; b.fest = false; b.t0 = s.t; b.schief = zuf(-.05, .05); s.b.tuer.add(b.blatt.mesh); b.von = [s.hu, s.hv - b.blatt.ny]; b.an = 0; klang(g, 'papier', { vol: .7 }); nagelAn(s, b); }
  if (s.hand && f.k !== 'platz') { const b = s.hand; s.hand = null; zurueck(g, b, -s.richt * .5); } // zum Nachnageln braucht es beide Hände
  if (f.k === 'krumm') { const b = f.p.ding; b.krumm = false; b.tiefe = 0; s.kn.visible = false; b.kn?.removeFromParent(); b.kn = null; nagelAn(s, b); klang(g, 'zieh'); s.teil.neu(f.p.u, f.p.v + .31, .2, zuf(-1, 1), 2.4, 1.5, { c: '#b9bec3', s: .05, h: 3, l: .8, g: 7 }); zahl(g, f.p.u, f.p.v + .4, 'Neuer Nagel', '#e9dfc8', .75); }
  const b = f.p.ding, auf = s.story ? .15 : klemm(g.time / DAUER), gross = b.gross; s.ch = { b, p: f.p, zieh: f.k === 'krumm', t: f.k === 'krumm' ? -.18 : 0, T: gross ? 1.35 : misch(1.06, .7, auf) * (1 - .03 * mal(s)) * (s.genagelt < 2 && !s.krumme ? 1.18 : 1), ...ziel(g, b) }; b.c = null; s.fokus = { k: 'nagel', p: f.p };
}
/** grünes Feld für den nächsten Schlag auf dieses Blatt: Mitte und halbe Breite */
function ziel(g, b) { const s = g.s; return { c: b.gross ? .74 : b.c ??= zuf(.62, .81), w: b.gross ? .12 : misch(.088, .052, s.story ? .15 : klemm(g.time / DAUER)) * (b.finale ? .72 : 1) }; }
function nagelAn(s, b) { b.nagel ??= nagel(); b.nagel.visible = true; s.b.tuer.add(b.nagel); const ny = b.p.ny ?? BLATT.nagel; b.nagel.position.set(b.p.u, b.p.v + ny, TUER.dick / 2 + .01 - b.tiefe * .15); b.nagel.rotation.set(0, 0, 0); }

// --- Schlag ---
const feld = (s, c) => { const k = c.c + sin(s.t * 6.5) * abs(s.wind) * (c.p?.reihe === 2 ? .12 : .06); return [klemm(k - c.w, .3, .9), klemm(k + c.w, .35, .96)]; };
function ausholen(g, dt) {
  const s = g.s, c = s.ch; if (s.stun > 0) { s.stun -= dt; if (s.stun <= 0) s.stun = 0; } if (s.klopf > 0) s.klopf -= dt;
  if (c) { c.t += dt; const p = c.p_ = c.t / c.T, [a, b] = feld(s, c); if (p >= a && !c.pling) { c.pling = true; klang(g, 'klar', { vol: .55 }); } if (p > 1 && !c.warn) { c.warn = true; g.sound('squeak', { vol: .4 }); } if (c.zieh && s.druecktLos && c.t < .06) s.ch = null; else if (s.druecktLos && c.t > .02 || p > 1.17) { s.ch = null; s.schlag = { ...c, kraft: p, za: a, ze: b, t: 0 }; g.sound('whoosh', { vol: .3, rate: 1.4 }); } }
  const h = s.schlag; if (h) { h.t += dt; if (h.t >= .05 && !h.war) { h.war = true; treffer(g, h); } if (h.t > .17) s.schlag = null; }
}
function treffer(g, h) {
  const s = g.s, b = h.b, p = h.p, u = p.u, v = p.v + (p.ny ?? BLATT.nagel), k = h.kraft, ny = p.ny ?? BLATT.nagel; if (p.ding !== b) return; b.schlaege++;
  if (k > 1) { // Daumen
    s.daumen++; s.blau = 1; s.stun = 1.05; s.li.pflaster.visible = true; s.ruck = 1; zeitlupe(s, .25, .22); klang(g, 'aua'); klang(g, 'schlag', { vol: .6, rate: .6 }); setTimeout(() => g.running && klang(g, 'raunen', { vol: .8 }), 180); zahl(g, u - .1, v + .1, 'AUA!', '#ff6a55', 1.7, ['auf den Daumen', 'schon wieder der Daumen', 'der Daumen kündigt'][min(2, s.daumen - 1)]); s.teil.funken(u - .06, v - .02, .2, 16, .8); launeAuf(s, -.08); s.kombo = 0; reagiere(g, 'aua'); ruf(g, 'aua', .8); g.ctx.cam.shake?.(.4);
    if (b.finale) return verrissen(g, b); if (b.tiefe <= 0) zurueck(g, b, b.gross ? 0 : s.richt * .8); return;
  }
  if (k > h.ze + .055) { if (b.finale) { klang(g, 'krumm'); return verrissen(g, b); } s.krumme++; b.krumm = true; b.tiefe = .12; b.nagel.visible = false; b.kn = nagel(true); b.kn.position.set(u, v, TUER.dick / 2 + .01); b.kn.rotation.z = zuf(-.6, .5); s.b.tuer.add(b.kn); s.ruck = .6; klang(g, 'krumm'); s.teil.funken(u, v, .15, 8, .7); zahl(g, u, v, 'KRUMM!', '#ffb052', 1.15, 'noch mal ran'); launeAuf(s, -.05); s.kombo = s.kombo / 2 | 0; reagiere(g, 'krumm'); ruf(g, 'krumm', .7); return; }
  const voll = k >= h.za, sauber = k <= h.ze; b.tiefe = voll ? 1 : min(1, b.tiefe + .2 + .55 * (k / h.za) ** 1.6); b.nagel.position.z = TUER.dick / 2 + .01 - b.tiefe * .15; s.teil.staub(u, v, .12, 5);
  if (b.tiefe < .97) { if (b.finale) { klang(g, 'schlag', { vol: .7 }); return verrissen(g, b); } s.ruck = .22; klang(g, 'schlag', { vol: .8, rate: .85 + b.tiefe * .4 }); zahl(g, u, v + .05, k < .2 ? 'Zu lasch!' : k < h.za * .7 ? 'Fester!' : 'Fast!', '#f3ead6', .85); if (k < .2 && random() < .25) ruf(g, 'lasch'); return; }
  fest(g, b, p, voll && sauber && b.schlaege === 1 ? 3 : b.schlaege === 1 ? 2 : b.schlaege === 2 ? 1 : 0);
}

/** das goldene Blatt verzeiht nichts */
function verrissen(g, b) { const s = g.s, p = b.p; s.ruck = .6; klang(g, 'reissen'); klang(g, 'raunen', { vol: .7 }); if (p) { zahl(g, p.u, p.v + .1, 'VERRISSEN!', '#ff9a7a', 1.35, 'Das war die goldene'); s.teil.fetzen(p.u, p.v, .2, '#f0c95a', 22); } zurueck(g, b, s.richt * 1.4); ruf(g, 'goldweg', 1); reagiere(g, 'aua'); }
/** Blatt hängt. q: 3 Meisterschlag, 2 ein Hieb, 1 zwei Hiebe, 0 geklopft */
function fest(g, b, p, q) {
  const s = g.s, u = p.u, v = p.v + (p.ny ?? BLATT.nagel), alt = mal(s); b.fest = true; b.tiefe = 1; b.q = q; s.genagelt++; if (q === 3) { s.meister++; s.kombo++; } else { s.meisterTuer = false; s.kombo = max(0, s.kombo + [-2, -1, .5][q]); } s.komboT = 6.5; launeAuf(s, [.05, .075, .09, .115][q] * (b.gold ? 1.5 : 1));
  if (b.i != null) s.gelesen.add(b.i); klang(g, q >= 2 ? 'volltreffer' : 'schlag', { vol: q === 3 ? 1 : .8, rate: 1 + min(.5, s.kombo * .035) }); s.ruck = [.3, .35, .5, .75][q]; if (q === 3) { zeitlupe(s, .12, .085); s.teil.funken(u, v, .14, 22, 1.1); } else s.teil.funken(u, v, .12, 8, .7);
  if (b.gross) { g.hud('thesen', { de: 'These' }, '96'); return finale(g); }
  const schluss = !s.story && (s.nach > 0 || g.left != null && g.left < 10), oben = !s.story && p.reihe === 2, n = Math.round([60, 100, 120, 150][q] * mal(s) * (b.finale ? 5 : b.gold ? 3 : 1) * (schluss ? 2 : 1) * (oben ? OBEN : 1) / 10) * 10; if (!s.story) punkte(g, n); else { g.hud('thesen', { de: 'These' }, String(83 + s.genagelt)); }
  zahl(g, u, v - .1, s.story ? ['Hängt.', 'Sitzt.', 'Ein Hieb!', 'Meisterschlag!'][q] : '+' + zz(n), b.gold ? '#ffd24a' : q === 3 ? '#c9ff7d' : '#fff', q === 3 ? 1.35 : 1.05, s.story ? '' : ['geklopft ist auch genagelt', 'sitzt', 'ein Hieb!', 'MEISTERSCHLAG'][q] + (oben ? ' · oben +50 %' : '')); if (b.gold) { s.teil.konfetti(u, v, .2, 26, .7); g.sound('coin', { vol: .7 }); }
  s.anz.lies(b.nr, b.text, b.gold); vorlesen(g, b.text); if (s.chance) gerettet(g, q); if (b.finale) goldHaengt(g, p); g.ctx.audio.heat?.(min(1, .25 + s.kombo / 14)); reagiere(g, q === 3 ? 'meister' : 'gut'); if (b.ruf && random() < .8) ruf(g, b.ruf, .75, true); else if (random() < .45) ruf(g, q === 3 ? 'meister' : 'gut', .4);
  if (q === 3 && mal(s) > alt) { s.anz.gross('×' + mal(s), s.kombo >= 12 ? 'Die Menge klatscht im Takt' : s.kombo >= 8 ? 'Das hört man bis zum Markt' : 'Im Takt!', 850, '#ffd87a'); klang(g, 'jubel', { vol: .5 }); g.sound('applause', { vol: .4 }); }
  if (s.plaetze.every((o) => o.ding?.fest)) umdrehen(g);
}
/** der Stadtknecht liest vor (Brabbelstimme, falls das Tonsystem eine hat) */
function vorlesen(g, text) { const L = g.s.leute[0]; if (g.ctx.audio.voice) { g.s.stimme?.stop?.(.05); g.s.stimme = g.ctx.audio.voice({ seed: 71, outfit: 'stadtknecht' }, text.replaceAll('\u00ad', ''), { vol: .8, max: 2.4 }); } L.p.speak?.(2); }
const launeAuf = (s, d) => { s.laune = s.chance ? 0 : klemm(s.laune + d, s.story ? .3 : s.t < 35 ? min(s.laune, .14) : 0, 1); };

// --- Papier ---
function neuesBlatt(g, o = {}) {
  const s = g.s; let d; if (o.finale) { d = { nr: s.nr++, text: wahl(GOLDENE), gold: true, finale: true, ruf: null }; d.blatt = new Blatt({ ...d, mal: 5 }); d.blatt.m.emissiveIntensity = 1.3; } else if (o.junk) d = { junk: true, blatt: new Blatt({ plakat: wahl(PROSPEKTE) }) }; else if (o.gross) d = { nr: 96, text: LETZTE, gross: true, blatt: new Blatt({ nr: 96, text: LETZTE, gross: true }) };
  else { const r = s.rueck.shift(); if (r) d = r; else { if (s.story && s.nr > 95) return null; if (!s.vorrat.length) s.vorrat = mische(THESEN.map((_, i) => i)); const i = s.vorrat.shift(), [text, zuruf] = THESEN[i], gold = !!o.gold; d = { nr: s.nr++, i, text, ruf: zuruf, gold }; } d.blatt = new Blatt(d); }
  const seite = -s.richt; Object.assign(d, { u: o.u ?? seite * zuf(3.4, 4), v: o.v ?? zuf(1.2, 2.9), n: zuf(.34, .55), vu: s.richt * zuf(1, 2), vv: 0, ph: zuf(0, 9), a: zuf(0, 6), b: zuf(0, 6), alter: 0, leben: s.genagelt < 2 || o.finale ? 60 : zuf(9, 13) - (o.junk ? 3 : 0), rx: 0, ry: 0, rz: zuf(-.4, .4), fest: false, krumm: false, tiefe: 0 }); s.b.st.add(d.blatt.mesh); s.luft.push(d); if (o.gold) g.sound('chime', { vol: .5 }); return d;
}
/** Blatt fliegt (wieder) in die Luft */
function zurueck(g, b, stoss) { const s = g.s, p = b.p; if (p) { p.ding = null; Object.assign(b, { u: p.u, v: p.v, n: .2 }); b.p = null; } b.nagel && (b.nagel.visible = false); b.kn?.removeFromParent(); b.kn = null; Object.assign(b, { vu: stoss * 2.2, vv: .8, alter: 0, leben: b.gross ? 1e9 : b.finale ? 0 : zuf(5, 8), krumm: false, tiefe: 0, fest: false, sperr: .35 }); s.b.st.add(b.blatt.mesh); s.luft.push(b); }
function verlieren(g, b) { const s = g.s; b.blatt.weg(); if (b.nagel) { b.nagel.removeFromParent(); b.nagel = null; } if (!b.junk && !b.gross && !b.finale) { const { nr, i, text, ruf, gold } = b; s.rueck.push({ nr, i, text, ruf, gold }); } }
function papier(g, dt) {
  const s = g.s, W = s.wind;
  for (let k = s.luft.length - 1; k >= 0; k--) { const b = s.luft[k], m = b.blatt.mesh, v = s.tempo * (b.finale ? .8 : b.gold ? 1.5 : b.gross ? .5 : 1) * (s.chance && !b.junk ? .7 : 1); b.alter += dt; b.ph += dt * v; if (b.sperr > 0) b.sperr -= dt; if (b.finale && random() < dt * 26) s.teil.neu(b.u + zuf(-.3, .3), b.v + zuf(-.35, .35), b.n + .05, zuf(-.4, .4), zuf(-.1, .7), zuf(0, .4), { c: random() < .5 ? '#ffe27a' : '#fff3b0', s: .035, l: .8, g: .6 });
    let zu, zv, f = 2.4; if (b.gross && (b.herab = (b.herab ?? 0) + dt) < 3.2) { zu = sin(b.herab * 1.7) * .5; zv = misch(4.6, 1.9, weich(klemm(b.herab / 3.2))); b.v = max(b.v, zv - .2); } else if (b.alter < b.leben && s.phase !== 'ende') { zu = sin(b.ph * .83 + b.a) * 1.55; zv = 1.62 + sin(b.ph * 1.21 + b.b) * .92; } else { zu = s.richt * 7; zv = 4.5; f = 1.6; }
    if (b.gold && !s.hand && b.alter < b.leben) { const dx = su(g, b.u, b.n) - s.cu, dy = sv(g, b.v, b.n) - s.cv, q = hypot(dx, dy); if (q < .8 && q > .01) { zu += dx / q * 1.1; zv += dy / q * .7; } }
    b.vu += ((zu - b.u) * f - b.vu * 1.5 + W * 5 * (.6 + .4 * sin(b.ph * 3))) * dt * v; b.vv += ((zv - b.v) * f - b.vv * 1.6 + sin(b.ph * 4.4 + b.a) * 2.2) * dt * v; b.u += b.vu * dt; b.v += b.vv * dt; if (b.v < .35) { b.v = .35; b.vv = abs(b.vv) * .7; } b.n += ((b.gross ? .5 : .42) + klemm((abs(b.u) - 1.35) * .7, 0, .34) + sin(b.ph * 1.6) * .12 - b.n) * min(1, dt * 4); // am Steinrahmen weiter vorn, sonst schneidet er das Blatt an
    b.rz += (klemm(-b.vu * .22, -.75, .75) + sin(b.ph * 2.1) * .16 - b.rz) * min(1, dt * 5); b.rx = klemm(b.vv * .16, -.6, .6) + sin(b.ph * 2.7) * .16; b.ry = klemm(b.vu * .14, -.6, .6) + sin(b.ph * 1.9 + 1) * .2; m.position.set(b.u, b.v, b.n); m.rotation.set(b.rx, b.ry, b.rz); b.blatt.biegen('flug', b.ph, W);
    if (abs(b.u) > 5.4 || b.v > 4.9 && b.alter > b.leben) { s.luft.splice(k, 1); verlieren(g, b); continue; }
    const faengt = !s.hand && !s.ch && !s.schlag && !s.klebt && s.stun <= 0 && !(b.sperr > 0) && (s.phase === 'spiel' || s.phase === 'finale') && !(b.gross && b.herab < 1.6);
    if (faengt && hypot(su(g, b.u, b.n) - s.hu, sv(g, b.v, b.n) - s.hv) < (b.gross ? .6 : b.finale ? .46 : .36)) { s.luft.splice(k, 1); klang(g, 'papier'); if (b.junk) { s.klebt = { b, t: .95 }; zahl(g, s.hu, s.hv, 'Werbung!', '#ff9ec2', 1, 'klebt an der Hand'); s.gesehen.add('junk'); reagiere(g, 'krumm', .3); } else { s.hand = b; b.fang = 0; s.tut = max(s.tut, 1); s.teil.staub(b.u, b.v, b.n, 3); } } }
  const h = s.hand; if (h) { h.fang = min(1, h.fang + dt * 9); const m = h.blatt.mesh, e = weich(h.fang), sw = klemm((s.hu - (s.huAlt ?? s.hu)) / max(dt, .001) * .06, -.5, .5); s.schwing = misch(s.schwing ?? 0, -sw - W * .25, min(1, dt * 10)); const ny = h.blatt.ny; m.rotation.set(misch(h.rx, 0, e), misch(h.ry, 0, e), misch(h.rz, s.schwing, e)); const x = s.hu + sin(m.rotation.z) * ny, y = s.hv - cos(m.rotation.z) * ny; h.u = misch(h.u, x, e); h.v = misch(h.v, y, e); h.n = misch(h.n, h.gross ? .44 : .26, e); m.position.set(h.u, h.v, h.n); h.blatt.biegen('hand', s.t, W); } s.huAlt = s.hu;
  if (s.klebt) { const q = s.klebt, m = q.b.blatt.mesh; q.t -= dt; m.position.set(s.hu + .05 + sin(s.t * 42) * .05, s.hv - .12, .3); m.rotation.set(.1, sin(s.t * 42) * .25, sin(s.t * 38) * .3); q.b.blatt.biegen('flug', s.t * 3, 1); if (q.t <= 0) { s.klebt = null; Object.assign(q.b, { u: s.hu, v: s.hv, n: .4, vu: s.richt * 5, vv: 3, leben: 0, alter: 1, sperr: 9 }); s.luft.push(q.b); g.sound('whoosh', { vol: .5 }); } }
  for (const p of s.plaetze) { const b = p.ding; if (!b?.blatt) continue; const m = b.blatt.mesh, ny = p.ny ?? BLATT.nagel;
    if (b.plakat) { b.blatt.biegen(b.risse ? 'lose' : 'fest', s.t, W); continue; } b.an = min(1, (b.an ?? 1) + dt * 14); const e = weich(b.an), los = !b.fest, z = los ? (b.schief ?? 0) + sin(s.t * 2.3 + p.u) * .03 * (1 + abs(W) * 4) + W * .16 : (b.schief ?? 0) * .7; m.rotation.set(0, 0, z); const x = p.u + sin(z) * ny, y = p.v + ny - cos(z) * ny; m.position.set(b.von ? misch(b.von[0], x, e) : x, b.von ? misch(b.von[1], y, e) : y, TUER.dick / 2 + (b.gross ? .08 : .035)); b.blatt.biegen(los ? 'lose' : 'fest', s.t, W, 1 - b.tiefe);
    if (los && s.boe && s.ch?.b !== b && s.schlag?.b !== b && s.boe.t > s.boe.d * .35) { b.zerr = (b.zerr ?? 0) + dt * max(0, abs(W) - (b.krumm ? .1 : b.tiefe * .7)) * (p.reihe === 2 ? 5 : 2.6); if (b.zerr > 1) { b.zerr = 0; const q = p; zurueck(g, b, Math.sign(W)); klang(g, 'reissen', { vol: .8 }); zahl(g, q.u, q.v, 'Weggeweht!', '#ffb8a0', .95); s.teil.fetzen(q.u, q.v + .3, .15, '#e9dcba', 5); launeAuf(s, -.04); s.kombo = max(0, s.kombo - 1); ruf(g, 'weg', .8); reagiere(g, 'aua', .5); s.gesehen.add('weg'); } } }
}
function nachschub(g, dt, auf) {
  const s = g.s; if (s.nach > 0) return; const gut = s.luft.filter((b) => !b.junk && b.alter < b.leben).length, soll = s.story ? 2 : 1 + (s.genagelt > 1) + (auf > .4) + (auf > .8);
  if (!s.story && !s.finale && g.left != null && g.left < 8) { s.finale = true; neuesBlatt(g, { finale: true, u: -s.richt * 2.4, v: 2.7 }); s.anz.gross('DAS GOLDENE BLATT', 'Ein Versuch. Zählt fünffach.', 1500, '#ffd24a'); g.sound('chime', { vol: .8 }); klang(g, 'raunen', { vol: .6 }); ruf(g, 'gold', 1); } s.spawnT -= dt; s.goldT -= dt;
  if (gut < soll && s.spawnT <= 0) { s.spawnT = gut === 0 ? .25 : zuf(.8, 1.5); neuesBlatt(g, s.goldT <= 0 && s.genagelt >= 3 && !s.rueck.length ? (s.goldT = zuf(10, 15), { gold: true }) : {}); }
  if (!s.story && auf > .3 && !s.chance && !s.finale && !s.luft.some((b) => b.junk) && (s.junkT = (s.junkT ?? 1) - dt) <= 0) { s.junkT = zuf(6, 10) - auf * 3; neuesBlatt(g, { junk: true }); }
}

// --- Wind ---
function wetter(g, dt, auf, schluss) {
  const s = g.s, b = s.boe; if (schluss && !s.sturm) { s.sturm = true; s.anz.rand.style.opacity = .55; s.anz.gross('LETZTE GLOCKE', 'Alles zählt doppelt!', 1500, '#ffd87a'); g.ctx.audio.music('tense'); s.glocke = 0; }
  if (s.sturm) { s.glocke -= dt; if (s.glocke <= 0) { s.glocke = 2; g.sound('churchbell', { vol: .8 }); } }
  if (b) { b.t += dt; if (b.t < 0) { s.wind = misch(s.wind, b.dir * .12, dt * 3); if (random() < dt * 14) s.teil.laub(b.dir); } else { const k = klemm(b.t / b.d); s.wind = b.dir * b.st * sin(PI * min(1, k * 1.02)) ** .6; if (k >= 1) { s.boe = null; s.boeT = misch(8.5, 4.5, auf) * zuf(.8, 1.2); } } }
  else { s.wind = misch(s.wind, s.sturm ? s.richt * .22 : 0, dt * 3); s.boeT -= dt; if (s.boeT <= 0) { if (random() < .5) s.richt *= -1; s.boe = { t: -.85, d: zuf(1.5, 2.3), st: misch(.5, 1, auf) * zuf(.9, 1.05), dir: s.richt }; s.anz.boe(s.richt, s.sturm ? 'STURM!' : 'BÖE!'); g.sound('wind', { vol: .55 + auf * .3 }); if (random() < .5) ruf(g, 'wind', .4); reagiere(g, 'wind', .35); } }
}
function stimmung(g, dt, auf, schluss) {
  const s = g.s; if (s.genagelt || g.time > 14) launeAuf(s, -dt * (s.story ? .008 : misch(.018, .044, auf)) * (schluss ? .5 : 1)); if (s.chance) s.anz.laune(s.chance.t / s.chance.T, 'gehen gerade'); else s.anz.laune(s.laune); if (s.kombo) { s.komboT -= dt; if (s.komboT <= 0) { s.kombo = max(0, s.kombo - 3); s.komboT = 3; } }
  s.menge?.setVolume?.(s.chance ? .03 : .12 + s.laune * .25); if (s.laune < .3 && !s.chance && s.t - s.letzterRuf > 3) ruf(g, 'lau');
  if (s.chance) { const c = s.chance; if (!s.ch && !s.schlag) c.t -= dt; if (c.t <= 0) ende(g, 'laune'); else if ((c.puls -= dt) <= 0) { c.puls = c.t < 3 ? .5 : 1; g.sound('count', { vol: .45, rate: .7 }); } } else if (s.laune <= 0) { if (s.genagelt && s.chancen < CHANCE.length) letzteChance(g); else ende(g, 'laune'); }
  if (s.story && g.time > 150 && !s.dreh) { ruf(g, 'voll'); umdrehen(g); } // die Menge hilft nach, niemand bleibt hier hängen
}

/** Stimmung auf null: alle drehen sich um. Ein Blatt, das jetzt hängt, holt sie zurück */
function letzteChance(g) {
  const s = g.s, T = CHANCE[s.chancen++]; s.chance = { t: T, T, puls: .5 }; s.laune = 0; s.anz.leise(true); s.anz.gross('LETZTE CHANCE', 'Ein Blatt an die Tür, sonst gehen alle Eis essen', 1900, '#ffd0b8'); g.ctx.audio.music(null); klang(g, 'raunen'); for (const L of s.leute) { L.warte = 0; L.was = null; L.t = 3; L.p.lookAt?.(null); L.p.play?.('idle'); } ruf(g, 'lau');
  if (!s.hand && !s.luft.some((b) => !b.junk && abs(b.u) < 1.6)) neuesBlatt(g, { u: s.cu > 0 ? .9 : -.9, v: 2.2 }); // eins ist immer in Reichweite
}
function gerettet(g, q) { const s = g.s, m = q === 3, n = m ? 500 : 150; s.chance = null; s.laune = [.4, .42, .5, .66][q]; s.anz.leise(false); punkte(g, n); s.anz.gross(m ? 'ALLE WIEDER DA!' : 'PUH. SIE BLEIBEN.', `+${n}`, 1500, '#c9ff7d'); klang(g, 'jubel'); g.sound('applause', { vol: .6 }); g.ctx.audio.music(s.sturm ? 'tense' : 'festival'); reagiere(g, 'voll', 1); ruf(g, 'gerettet', 1); s.teil.konfetti(-1.6, 2.4, .4, 18); s.teil.konfetti(1.6, 2.4, .4, 18); }
function goldHaengt(g, p) { const s = g.s; s.goldDran = true; s.anz.gross('DIE GOLDENE HÄNGT!', 'Das erzählen sie sich noch beim Bäcker', 2000, '#ffd24a'); klang(g, 'jubel'); g.sound('applause', { vol: .8 }); g.sound('cheer', { vol: .7 }); zeitlupe(s, .15, .16); s.ruck = 1; for (const u of [-1.6, p.u, 1.6]) s.teil.konfetti(u, 2.5, .4, 40, 1.1); reagiere(g, 'voll', 1); }

// --- Drehtür ---
function umdrehen(g) {
  const s = g.s; s.dreh = { t: 0 }; s.ch = null; s.meisterTuer &&= s.plaetze.every((p) => p.ding?.fest); const m = s.meisterTuer, n = 400 + 200 * s.stufe + (m ? 1000 : 0); if (!s.story) { punkte(g, n); setTimeout(() => g.running && zahl(g, 0, 1.2, '+' + zz(n), '#ffd24a', 1.8), 650); } s.stufe++; launeAuf(s, .3); klang(g, 'drehtuer'); klang(g, 'jubel', { vol: .8 }); s.anz.gross(m ? 'MEISTERTÜR!' : 'TÜR VOLL!', s.story ? 'Eine Seite ist noch frei …' : 'Umdrehen, hinten ist noch Platz', 1500, '#ffe9b0'); reagiere(g, 'voll'); ruf(g, 'voll', .9); s.meisterTuer = true; s.teil.konfetti(-1.6, 2.6, .3, 24); s.teil.konfetti(1.6, 2.6, .3, 24);
  s.hinten = []; const zahlP = s.story ? 0 : min(3, s.stufe - 1); for (const p of mische([...s.plaetze.filter((q) => q.reihe < 2)]).slice(0, zahlP)) { const d = plakatDing(); d.blatt.mesh.position.set(-p.u, p.v, -(TUER.dick / 2 + .03)); d.blatt.mesh.rotation.y = PI; s.b.tuer.add(d.blatt.mesh); s.hinten.push({ p, ding: d }); }
  const r = s.riv; if (r.st !== 'aus' && r.st !== 'flieht' && abs(r.u) < 2.1) schleudern(g);
}
function plakatDing() { const t = wahl(PLAKATE), blatt = new Blatt({ plakat: t }); return { plakat: true, blatt, risse: 0, farbe: t[2] }; }
function drehtuer(g, dt) {
  const s = g.s, d = s.dreh; if (!d) return; d.t += dt; const k = klemm(d.t / 1.12), c = 1.4, x = k - 1, e = 1 + (c + 1) * x * x * x + c * x * x; s.b.tuer.rotation.y = PI * e;
  if (k >= 1) { s.dreh = null; s.b.tuer.rotation.y = 0; s.ruck = .5; for (const p of s.plaetze) { const b = p.ding; if (b) { b.blatt.weg(); b.nagel?.removeFromParent(); b.kn?.removeFromParent(); p.ding = null; } } for (const { p, ding } of s.hinten ?? []) { ding.blatt.mesh.position.set(p.u, p.v, TUER.dick / 2 + .03); ding.blatt.mesh.rotation.y = 0; p.ding = ding; } s.hinten = [];
    if (s.story) { s.phase = 'finale'; s.boe = null; for (const b of s.luft) b.leben = 0; if (s.hand) { const b = s.hand; s.hand = null; Object.assign(b, { u: s.hu, v: s.hv, vu: 4, vv: 2, leben: 0, alter: 1, sperr: 9 }); s.luft.push(b); } s.plaetze = [{ u: 0, v: 1.42, reihe: 1, ny: BLATT.h * 1.85 / 2 - .09 * 1.85, ding: null, gross: true }]; g.ctx.audio.music(null); g.sound('chime', { vol: .7 }); s.anz.gross('Nummer 96', 'Es wird still auf dem Platz', 2600); s.anz.laune(1); neuesBlatt(g, { gross: true, u: 0, v: 4.6 }); if (s.riv.st === 'kommt' || s.riv.st === 'klebt') { s.riv.blatt?.weg(); s.riv.blatt = null; s.riv.st = 'geht'; s.riv.t = 0; } if (s.schwan.st !== 'aus') s.schwan.st = 'weg'; } }
}

// --- Störer: Plakatkleber und Schwan ---
function stoerer(g, dt, auf) {
  const s = g.s; if (s.dreh || s.chance || s.finale) return; s.rivT -= dt; s.schwT -= dt;
  if (s.rivT <= 0 && s.riv.st === 'aus') { const frei = s.plaetze.filter((p) => !p.ding && p.reihe < 2); if (!frei.length) s.rivT = 2; else { const r = s.riv, seite = random() < .5 ? 1 : -1; Object.assign(r, { st: 'kommt', p_: wahl(frei), seite, u: seite * 5, n: .78, hoehe: -.35, t: 0, dreh: 0 }); r.p.object3d.visible = true; r.p.setSpeed?.(2.2 + auf); r.p.play?.('walk'); s.rivT = misch(17, 9, auf) * zuf(.85, 1.2) * (s.story ? 1.4 : 1); klang(g, 'troete', { vol: .35 }); ruf(g, 'plakat', .8); } }
  if (s.schwT <= 0 && s.schwan.st === 'aus') { const w = s.schwan, dir = -s.richt; Object.assign(w, { st: 'kommt', dir, u: -dir * 5.4, v: 2.7, n: .85, vv: 0, beute: null }); w.root.visible = true; s.schwT = misch(30, 19, auf) * zuf(.85, 1.2) * (s.story ? 3 : 1); g.sound('quack', { vol: .7, rate: .7 }); ruf(g, 'schwan', .9); }
}
function rivale(g, dt) {
  const s = g.s, r = s.riv, o = r.p.object3d; if (r.st === 'aus') return; r.t += dt; const lauf = (ziel, v) => { const d = Math.sign(ziel - r.u); r.u += d * min(abs(ziel - r.u), v * dt); r.gier = A - d * PI / 2; return abs(ziel - r.u) < .03; };
  if (r.st === 'kommt') { const p = r.p_; if (p.ding && p.ding !== r.ding) { const f = s.plaetze.filter((q) => !q.ding && q.reihe < 2 && abs(q.u - r.u) < 4); if (f.length && !s.dreh) r.p_ = f[0]; else { r.st = 'geht'; r.p.say?.('Alles voll hier!', 1.6); } } else if (lauf(p.u + r.seite * .3, 1.9 * s.tempo)) { r.st = 'klebt'; r.t = 0; r.d = misch(2.4, 1.5, klemm(g.time / DAUER)); r.gier = A + r.seite * .25; r.p.setSpeed?.(0); r.p.play?.('hammer', { speed: 1.6, wall: true }); r.ding = plakatDing(); r.blatt = r.ding.blatt; r.blatt.mesh.position.set(p.u, p.v, TUER.dick / 2 + .06); s.b.tuer.add(r.blatt.mesh); } }
  else if (r.st === 'klebt') { const p = r.p_, k = klemm(r.t / r.d); r.blatt.mesh.scale.y = max(.04, k); r.blatt.mesh.position.y = p.v + BLATT.h / 2 * (1 - k); if (p.ding) { r.blatt.weg(); r.blatt = null; r.st = 'geht'; r.p.play?.('talk'); r.p.say?.('He! Da wollte ich hin!', 1.6); } else if (k >= 1) { r.blatt.mesh.position.set(p.u, p.v, TUER.dick / 2 + .03); r.blatt.mesh.scale.y = 1; r.ding.blatt = r.blatt; p.ding = r.ding; r.blatt = null; r.st = 'geht'; r.t = 0; klang(g, 'klatsch'); zahl(g, p.u, p.v, 'Zugeklebt!', '#ff9ec2', .95); launeAuf(s, -.03); reagiere(g, 'krumm', .5); s.gesehen.add('plakat'); } }
  else if (r.st === 'geht') { if (r.t > .1) { if (!r.lief) { r.lief = true; r.p.play?.('walk'); r.p.setSpeed?.(1.8); } if (lauf(-r.seite * 5.2, 2.1)) r.st = 'aus'; } }
  else if (r.st === 'flieht') { if (lauf(r.weg * 5.4, 5.2)) r.st = 'aus'; }
  else if (r.st === 'fliegt') { r.u += r.vu * dt; r.vv -= 9 * dt; r.hoehe += r.vv * dt; r.dreh += dt * 9 * r.weg; if (r.t > 1.5) r.st = 'aus'; }
  if (r.st === 'aus') { o.visible = false; o.rotation.set(0, 0, 0); r.lief = false; r.blatt?.weg(); r.blatt = null; return; }
  if (r.st !== 'fliegt') r.hoehe += ((abs(r.u) < 2.75 ? 0 : -.35) - r.hoehe) * min(1, dt * 14); welt(s, r.u, r.hoehe, r.n, o.position); o.rotation.y = r.gierJ = (r.gierJ ?? r.gier) + Math.atan2(sin(r.gier - (r.gierJ ?? r.gier)), cos(r.gier - (r.gierJ ?? r.gier))) * min(1, dt * 10); o.rotation.z = r.st === 'fliegt' ? r.dreh : 0; r.p.update(dt);
}
function kusch(g) { const s = g.s, r = s.riv; if (r.blatt) { r.blatt.weg(); s.teil.fetzen(r.p_.u, r.p_.v, .2, r.ding.farbe, 12); r.blatt = null; klang(g, 'reissen', { vol: .5 }); } r.st = 'flieht'; r.t = 0; r.weg = Math.sign(r.u) || r.seite; r.p.play?.('run'); r.p.setSpeed?.(5.2); r.p.say?.(wahl(['Schon gut, schon gut!', 'Ich hab eine Genehmigung! Zu Hause!', 'Kulturbanausen!', 'Das ist Guerilla-Marketing!']), 1.8); s.klopf = .16; klang(g, 'kusch'); klang(g, 'schlag', { vol: .5, rate: .7 }); s.ruck = .3; const n = 80 * mal(s); if (!s.story) punkte(g, n); zahl(g, r.u, 1.7, 'KUSCH!', '#c9ff7d', 1.2, s.story ? '' : '+' + n); launeAuf(s, .06); reagiere(g, 'gut'); ruf(g, 'kusch', .6); s.gesehen.add('kusch'); }
function schleudern(g) { const s = g.s, r = s.riv; r.blatt?.weg(); r.blatt = null; r.st = 'fliegt'; r.t = 0; r.weg = Math.sign(r.u) || 1; r.vu = r.weg * 5; r.vv = 4.4; r.dreh = 0; r.p.play?.('fall'); r.p.say?.('Drehtüüüür!', 1.4); if (!s.story) punkte(g, 250); zahl(g, r.u, 1.6, 'DREHTÜR!', '#ffd24a', 1.3, s.story ? '' : '+250'); g.sound('hit', { vol: .8 }); g.sound('laugh', { vol: .7 }); }
function reisse(g, p) { const s = g.s, d = p.ding; d.risse++; s.klopf = .12; s.wisch = .22; klang(g, 'reissen'); s.teil.fetzen(p.u, p.v, .15, d.farbe, d.risse > 1 ? 18 : 8); s.ruck = .2; if (d.risse > 1) { d.blatt.weg(); p.ding = null; const n = 20 * mal(s); if (!s.story) punkte(g, n); zahl(g, p.u, p.v, 'Ratsch!', '#fff', .95, s.story ? '' : '+' + n); launeAuf(s, .02); } else { d.blatt.mesh.scale.set(1, .62, 1); d.blatt.mesh.position.y = p.v + .15; d.blatt.mesh.rotation.z = zuf(-.14, .14); } }
function flugSchwan(g, dt) {
  const s = g.s, w = s.schwan; if (w.st === 'aus') return; w.ph += dt * (w.st === 'weg' ? 17 : 10); w.fluegel(w.ph); const lose = (b) => b && !b.junk && !b.gross; let zv = 2.65;
  if (w.st === 'kommt') { let z = null, d = 1e9; for (const b of s.luft) if (lose(b) && (b.u - w.u) * w.dir > 0) { const q = hypot(b.u - w.u, b.v - w.v); if (q < d) { d = q; z = b; } } for (const p of s.plaetze) { const b = p.ding; if (b && !b.plakat && !b.fest && s.ch?.b !== b && (p.u - w.u) * w.dir > 0) { const q = hypot(p.u - w.u, p.v - w.v); if (q < d) { d = q; z = b; } } }
    if (z && d < 2.6) { const bu = z.p ? z.p.u : z.u, bv = z.p ? z.p.v : z.v; zv = bv - .18; if (hypot(bu - w.u - w.dir * 1.1, bv - w.v - .2) < .42) { if (z.p) { z.p.ding = null; z.p = null; if (z.nagel) z.nagel.visible = false; z.kn?.removeFromParent(); z.kn = null; } else s.luft.splice(s.luft.indexOf(z), 1); w.beute = z; w.st = 'klaut'; s.b.st.add(z.blatt.mesh); klang(g, 'papier'); g.sound('quack', { vol: .8, rate: .75 }); zahl(g, w.u, w.v, 'Geklaut!', '#ffb8a0', 1.1, 'von Martin'); launeAuf(s, -.02); reagiere(g, 'aua', .5); s.gesehen.add('schwan'); } } }
  const v = w.st === 'weg' ? 5.5 : w.st === 'klaut' ? 2.3 : 2.5 * s.tempo ** .5; if (w.st !== 'kommt') zv = 5; w.u += w.dir * v * dt; w.vv += ((zv - w.v) * (w.st === 'klaut' ? 1.2 : 6) - w.vv * 3.2) * dt; w.v += w.vv * dt; w.root.position.set(w.u, w.v + sin(w.ph) * -.05, w.n); w.root.rotation.set(0, w.dir > 0 ? 0 : PI, w.vv * .16);
  if (w.beute) { const m = w.beute.blatt.mesh; m.position.set(w.u + w.dir * 1.32, w.v - .2, w.n); m.rotation.set(.2, 0, -w.dir * .5 + sin(s.t * 7) * .1); w.beute.blatt.biegen('flug', s.t * 1.6, .5); }
  if (abs(w.u) > 5.8) { if (w.beute) { verlieren(g, w.beute); w.beute = null; } w.st = 'aus'; w.root.visible = false; }
}
function schwanWeg(g) { const s = g.s, w = s.schwan, n = 200 * mal(s); s.teil.federn(w.u, w.v, w.n); s.klopf = .16; g.sound('quack', { vol: 1, rate: .9 }); klang(g, 'kusch'); s.ruck = .3; if (w.beute) { const b = w.beute; w.beute = null; Object.assign(b, { u: w.u + w.dir, v: w.v, n: w.n, p: null }); zurueck(g, b, -w.dir * .4); } w.st = 'weg'; if (!s.story) punkte(g, n); zahl(g, w.u, w.v, 'MARTIN, AUS!', '#c9ff7d', 1.15, s.story ? '' : '+' + n); launeAuf(s, .06); reagiere(g, 'gut'); ruf(g, 'kusch', .5); }

// --- Hände ---
function haende(g, dt) {
  const s = g.s, c = s.ch, h = s.schlag, l = s.li, r = s.re, H = s.hammer; let zu = s.cu, zv = s.cv; const f = c ?? h; if (f) { zu = f.p.u; zv = f.p.v + (f.p.ny ?? BLATT.nagel); } if (s.phase === 'ende' || s.finT > .7) { zu = .4; zv = -1.6; } const k = 1 - Math.exp(-dt * (f ? 38 : s.phase === 'ende' || s.finT != null ? 5 : 30)); s.hu += (zu - s.hu) * k; s.hv += (zv - s.hv) * k;
  // Hammer: Schwung 0 = Kopf am Nagel, positiv = ausgeholt (zur Kamera)
  const tief = f ? f.b.tiefe : 0, kopf = TUER.dick / 2 + .22 - tief * .15; if (c) { const p = klemm(c.p_ ?? 0, 0, 1.2); H.sw = .3 + p * 1.05 + (p > .95 ? sin(s.t * 70) * .05 : 0); } else if (h) H.sw = h.t < .05 ? misch(.3 + h.kraft * 1.05, h.kraft > 1.0 ? .05 : 0, (h.t / .05) ** 2) : misch(0, .4, klemm((h.t - .08) / .09)); else if (s.klopf > 0) H.sw = .55 * abs(cos(s.klopf / .16 * PI)); else H.sw += ((s.hand ? .62 : .5) + sin(s.t * 2.2) * .04 - H.sw) * min(1, dt * 12);
  const th = .62, L = r.len, zit = s.stun > 0 ? sin(s.t * 60) * .018 * s.stun : 0, off = c || h || s.klopf > 0 ? 0 : 1; s.offH = misch(s.offH ?? 1, off, min(1, dt * 22)); const o = s.offH, bx = s.hu + .3 * o, by = s.hv - .1 * o - (s.stun > 0 ? .3 * min(1, s.stun * 2) : 0), bn = f ? kopf : .3; s.hn = misch(s.hn, bn, min(1, dt * 26)); r.root.rotation.set(H.sw, 0, th, 'ZXY'); r.root.position.set(bx + sin(th) * L, by - cos(th) * L, s.hn + r.face + (H.sw > .3 ? (H.sw - .3) * .1 : 0));
  const fx = r.root.position.x, fy = r.root.position.y, fz = r.root.position.z; s.ar.stelle(fx + .125, fy - .085, fz + .085, .62, -.72, .5, 1.05);
  // linke Hand: hält Nagel und Blatt, wischt, zuckt nach dem Daumentreffer
  const griff = !!(s.hand || f) && s.stun <= 0; l.pose(griff ? 'griff' : 'offen'); const w = s.wisch > 0 ? (s.wisch -= dt, sin(s.wisch / .22 * PI)) : 0, ll = l.root; s.lz = misch(s.lz ?? 0, griff ? 0 : 1, min(1, dt * 16)); const e = s.lz; ll.position.set(s.hu - .06 * e - w * .3 + zit * 2, s.hv + .02 * e - w * .35 - (s.stun > 0 ? .12 * min(1, s.stun * 2) : 0), (f ? TUER.dick / 2 + .07 : .24) + e * .05 + (s.stun > 0 ? .25 * min(1, s.stun * 3) : 0) + (h && h.kraft <= 1 && h.t < .08 ? .02 : 0)); ll.rotation.set(-.12 * e, 0, -.5 + e * .12 + zit * 6 + w * .5);
  s.blau = max(0, s.blau - dt * (s.blau > .5 ? .25 : .05)); const b = s.blau, gr = 1 + b * .75 + (s.stun > 0 ? sin(s.t * 18) * .16 : 0); l.daumen.scale.set(gr, 1 + (gr - 1) * .4, gr); l.dm.color.setRGB(1, 1 - b * .68, 1 - b * .66); l.dm.emissive.setRGB(b * .35, 0, 0);
  const C = cos(ll.rotation.z), S = sin(ll.rotation.z), wx = -.156, wy = -.36; s.al.stelle(ll.position.x + wx * C - wy * S, ll.position.y + wx * S + wy * C, ll.position.z + .015, -.34, -.86, .42, 1);
  if (s.stun > .2 && random() < dt * 14) s.teil.neu(ll.position.x + .05, ll.position.y + .1, .4, zuf(-.5, .5), zuf(.4, 1), .3, { c: '#ffe27a', s: .05, l: .6, g: 0 });
}
function zeigeZiel(g) {
  const s = g.s, f = s.fokus, m = s.rahmen; s.frei.visible = !!s.hand && s.phase === 'spiel' && !s.dreh; if (s.frei.visible) { const M = s.M ??= new g.THREE.Matrix4(); s.plaetze.forEach((p, i) => { const k = p.ding ? 0 : 1; s.frei.setMatrixAt(i, M.makeScale(k, k, k).setPosition(p.u, p.v, .105)); }); s.frei.instanceMatrix.needsUpdate = true; }
  if (!f || !f.p || s.ch || s.schlag) { m.visible = false; } else { m.visible = true; const q = 1 + sin(s.t * 9) * .025, k = f.p.gross ? 1.85 : 1; m.position.set(f.p.u, f.p.v, f.k === 'platz' ? .11 : .16); m.scale.set(q * k, q * k, 1); s.rm.color.set(f.k === 'platz' ? '#c9ff7d' : f.k === 'plakat' ? '#ff7a6a' : '#ffc35a'); s.rm.opacity = .75 + sin(s.t * 9) * .2; }
  const c = s.ch; if (c && s.phase !== 'ende') { const [x, y] = schirm(g, c.p.u, c.p.v + (c.p.ny ?? BLATT.nagel), .15), [a, b] = feld(s, c); s.anz.kraft(x, y, max(0, c.p_ ?? 0), a, b, (c.p_ ?? 0) > .97); } else if (s.hand && f?.k === 'platz' && s.genagelt < 3 && !s.dreh) { const [x, y] = schirm(g, f.p.u, f.p.v + (f.p.ny ?? BLATT.nagel), .15), [a, b] = feld(s, ziel(g, s.hand)); s.anz.kraft(x, y, 0, a, b, false); } else s.anz.kraft(0, 0, null); // am Anfang schon vor dem Ausholen zeigen, wo Grün liegt
}
/** Hinweise, nur solange man sie braucht */
function tippe(g) {
  const s = g.s, T = s.anz, pad = g.input.lastDevice === 'gamepad', fing = !!g.ctx.touch?.on, L = g.input.label('jump'), k = pad ? 'A' : fing ? 'Finger' : s.maus ? 'Maustaste' : L.de ?? L, tipp = fing ? 'Antippen' : k; let t = null, u = s.hu, v = s.hv - .62; if (s.schlag || s.phase !== 'spiel' && s.phase !== 'finale') return T.tipp();
  const zu = !s.ch && !s.dreh && s.plaetze.every((p) => p.ding?.fest || p.ding?.plakat) && s.plaetze.find((p) => p.ding?.plakat); // Tür hängt nur noch an Plakaten
  if (s.fokus?.k === 'krumm' && !s.ch) t = `<em>${fing ? 'Finger halten' : k}</em>: Nagel ziehen und neu ansetzen`; else if (s.fokus?.k === 'kusch' && !s.gesehen.has('kusch')) t = `<em>${tipp}</em>: Kusch!`; else if (s.fokus?.k === 'plakat' && s.stufe < 3) t = `<em>${tipp}</em>: abreißen`; else if (s.fokus?.k === 'schwan') t = `<em>${tipp}</em>: Martin verscheuchen`;
  else if (s.hand?.finale && !s.ch) t = `<em>Ein Versuch!</em> ${k} halten`; else if (s.klebt) t = `<em>${tipp}</em>: abschütteln`;
  else if (s.chance && !s.ch) t = s.hand ? `<em>Schnell an die Tür!</em>` : s.fokus?.k === 'nagel' ? `<em>${k} halten</em>` : '<em>Fang ein Blatt!</em>';
  else if (zu) { t = 'Kein Platz mehr? <em>Plakat abreißen!</em>'; u = zu.u; v = zu.v - .5; }
  else if (s.genagelt < 2 || s.phase === 'finale') { if (s.ch) { t = (s.ch.p_ ?? 0) < feld(s, s.ch)[0] ? 'Halten …' : '<em>Loslassen!</em>'; v = s.hv - .5; } else if (s.hand) t = s.fokus?.k === 'platz' ? `<em>${k} halten</em>, bei Grün loslassen` : 'Zur Tür damit'; else if (s.fokus?.k === 'nagel') t = `Hängt nur halb. <em>${k} halten</em>`; else if (!s.klebt && s.stun <= 0) t = 'Fang ein Blatt!'; } else if (s.fokus?.k === 'nagel' && !s.ch && !s.hand && s.genagelt < 6) t = 'Nachnageln, sonst holt’s der Wind';
  if (!t) return T.tipp(); const [x, y] = schirm(g, u, v, .2); T.tipp(klemm(x, 150, innerWidth - 150), klemm(y, 90, innerHeight - 150), t);
}

// --- Menge ---
function menge(g, dt) {
  const s = g.s, z = s.hand ?? s.luft.find((b) => !b.junk); const [bu, bv, bn] = s.stun > 0 ? [s.hu, s.hv, .4] : s.finT != null ? [0, 1.42, .1] : s.schwan.st !== 'aus' ? [s.schwan.u, s.schwan.v, .8] : z ? [z.u, z.v, z.n] : [s.hu, s.hv, .3]; welt(s, bu, bv, bn, s.V); s.blick.lerp(s.V, min(1, dt * 6)); s.blickT = (s.blickT ?? 0) - dt; const neu = s.blickT <= 0; if (neu) s.blickT = .12;
  for (const L of s.leute) { L.t -= dt; if (L.geht) { const o = L.p.object3d; L.u += Math.sign(L.u) * dt * L.geht; L.n += dt * .5; const v = welt(s, L.u, 0, L.n, s.V); v.y = g.world.height(v.x, v.z); o.position.copy(v); o.rotation.y += Math.atan2(sin(L.zielG - o.rotation.y), cos(L.zielG - o.rotation.y)) * min(1, dt * 5); L.p.update(dt); continue; }
    if (s.phase === 'spiel' || s.art === 'zeit') { const o = L.p.object3d.rotation, z = L.gier + (s.chance ? (L.u < 0 ? 1 : -1) * (1.9 + L.i % 3 * .3) : 0), d = Math.atan2(sin(z - o.y), cos(z - o.y)); if (abs(d) > .01) o.y += d * min(1, dt * (s.chance ? 2.2 : 7)); if (s.chance) { L.p.update(dt); continue; } }
    if (L.warte > 0) { L.warte -= dt; if (L.warte <= 0) { L.p.play?.(L.was, { once: true, speed: L.tempo ?? 1 }); L.t = 1.3; L.was = null; } } else if (L.t <= 0 && s.phase !== 'ende') { L.t = zuf(2, 4.5); const m = mal(s), a = s.laune < .3 ? (L.p.face?.('muede', 4), 'idle') : m >= 3 ? wahl(['cheer', 'dance', 'clap']) : m >= 2 ? wahl(['clap', 'idle', 'talk']) : wahl(['idle', 'talk', 'idle', 'point']); L.p.play?.(a); }
    if (neu) L.p.lookAt?.(s.phase !== 'ende' && s.laune < .25 && L.i % 2 ? null : s.blick); L.p.update(dt); }
}
function reagiere(g, art, teil = .8) { const an = { gut: ['clap', 'cheer', 'clap'], meister: ['cheer', 'clap', 'cheer'], aua: ['point', 'wave', 'point'], krumm: ['point', 'talk', 'idle'], wind: ['wave', 'point'], voll: ['cheer', 'dance', 'cheer'] }[art] ?? ['idle']; for (const L of g.s.leute) if (!L.geht && random() < teil) { L.was = wahl(an); L.warte = zuf(.02, .28); L.tempo = zuf(1, 1.35); L.p.face?.({ aua: 'staunen', krumm: 'traurig', wind: 'staunen' }[art] ?? 'froh', 2.2); } }
/** Zuruf als Sprechblase */
function ruf(g, was, chance = 1, direkt = false) { const s = g.s; if (random() > chance || s.t - s.letzterRuf < (direkt ? .5 : 1.1) && s.letzterRuf) return; s.letzterRuf = s.t; const l = s.leute.filter((L) => !L.geht), L = l.length && wahl(l.length > 1 ? l.filter((q) => q !== s.sprach) : l); if (!L) return; s.sprach = L; L.p.say?.(direkt ? was : wahl(RUF[was]), 1.9); }

// --- Ende ---
function ende(g, art) {
  const s = g.s; if (s.phase === 'ende') return; s.phase = 'ende'; s.et = 0; s.art = art; g.left = null; s.ch = s.schlag = s.chance = null; s.fokus = null; s.anz.leise(false); s.anz.rand.style.opacity = 0; s.anz.tipp(); s.menge?.stop?.(); if (s.hand) { zurueck(g, s.hand, s.richt); s.hand = null; } for (const L of s.leute) { L.warte = 0; L.was = null; }
  g.ctx.save.set('thesen:gelesen', [...s.gelesen]);
  if (art === 'laune') { klang(g, 'raunen'); s.anz.gross('Alle weg.', 'Die Menge hat es sich anders überlegt', 2600, '#ffd0b8'); s.leute.forEach((L, i) => { setTimeout(() => { if (!g.running) return; L.geht = zuf(1.1, 1.6); L.zielG = A - Math.sign(L.u) * PI / 2 - Math.sign(L.u) * -.45; L.p.lookAt?.(null); L.p.play?.('walk'); L.p.setSpeed?.(1.3); if (i === 1) L.p.say?.('Komm, wir gehen Eis essen.', 2.2); }, i * 230); }); }
  else { g.sound('churchbell', { vol: .9 }); g.sound('applause', { vol: .7 }); klang(g, 'jubel'); s.anz.gross(s.genagelt === 1 ? '1 These!' : s.genagelt + ' Thesen!', s.goldDran ? 'Und die goldene obendrauf' : s.genagelt > 24 ? 'Die Tür ist jetzt schwerer als vorher' : s.genagelt > 10 ? 'Und keine einzige über Kirchensteuer' : 'Der Rest kommt per Post', 2700); s.leute.forEach((L) => { L.p.play?.(wahl(['cheer', 'clap', 'dance'])); L.p.face?.('froh', 5); L.t = 9; }); ruf(g, 'ende', 1); for (const u of [-1.7, 1.7]) s.teil.konfetti(u, 2.4, .5, 50, 1.2); }
}
function ausklang(g, dt) {
  const s = g.s; if (s.et == null) return; s.et += dt; if (s.art === 'zeit' && s.et < 1.6 && random() < dt * 5) s.teil.konfetti(zuf(-1.9, 1.9), 2.6, .5, 12); if (s.et > 2.75 && !s.fertig) { s.fertig = true; s.anz.an(false); const p = g.points ?? 0, buch = `${s.genagelt ? s.genagelt === 1 ? 'Eine These hängt' : s.genagelt + ' Thesen hängen' : 'Keine einzige These hängt'}${s.genagelt > 1 && s.meister ? `, ${s.meister === 1 ? 'eine' : s.meister} davon mit einem Schlag` : s.meister ? ', mit einem Schlag' : ''}${s.goldDran ? ', die goldene auch' : ''}. ${s.chancen && s.art === 'zeit' ? `${['', 'Einmal', 'Zweimal', 'Dreimal'][s.chancen]} waren alle schon fast beim Eis. ` : ''}Daumen: ${s.daumen ? s.daumen + '× blau' : 'heil'}. Thesenbuch: ${s.gelesen.size} von ${THESEN.length} gelesen.${SCHMAL}`;
    if (s.story) g.finish(null, { text: 'Die 96. hängt. Gelesen hat sie noch keiner.' }); else if (s.art === 'laune' && p < MEDAILLEN[0]) g.fail('Die Menge hat es sich anders überlegt und ist Eis essen gegangen. ' + buch); else g.finish(p, { text: s.art === 'laune' ? 'Die Menge ist Eis essen, aber was hängt, das hängt. ' + buch : buch }); }
}
/** Story: die 96. hängt und bleibt zu. Glocke, dann Stille; gelesen und gejubelt wird erst danach in Kapitel 8 */
function finale(g) {
  const s = g.s; s.phase = 'haengt'; s.finT = 0; s.kombo = 0; zeitlupe(s, .15, .3); s.ruck = 1; g.sound('churchbell', { vol: 1 }); s.menge?.setVolume?.(.05); const dran = (ms, f) => setTimeout(() => g.running && f(), ms);
  for (const L of s.leute) { L.warte = 0; L.was = null; L.t = 12; L.p.play?.('idle'); } [[700, 1], [1500, 2]].forEach(([ms, i], k) => dran(ms, () => { s.leute[i].p.say?.(RUF.zu[k], 1.9); s.leute[i].p.face?.('staunen', 3); })); // die Oma, dann das Kind
  g.tick((dt) => { if (s.finT != null) s.finT += dt; }); dran(2600, () => { s.genagelt = max(1, s.genagelt); s.art = 'story'; s.phase = 'ende'; s.et = 0; g.ctx.save.set('thesen:gelesen', [...s.gelesen]); });
}
