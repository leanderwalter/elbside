// Druckerei: Plakate drucken an bis zu drei Gutenberg-Pressen.
// Worum: färben, Bogen gerade anlegen, Bengel ziehen, trocknen lassen, ausliefern. Die Entscheidung pro Sekunde: welche Presse zuerst, und reicht die Farbe schon?
// Spannung: 1, 2, 3 Pressen, drei Farben, Fristen, Eilaufträge. Fehler: zu gierig (nass abgenommen, Bogen gerissen). Witz: Martin der Schwan klaut trockene Bögen durchs Fenster.
// Gold: alle drei Pressen laufen versetzt, fast nur Meisterdrucke, nichts verfällt.
const DAUER = 120, AUF = [40, 0, 16], ZIEHT = 2.6, KLEBT = 4.5, PLATZ = Array.from({ length: 6 }, (_, i) => -2.95 + i * 1.18);
const KUNDEN = {
  kaethe: { name: 'Käthe', fig: { outfit: 'oma', seed: 11, female: true, age: 78 }, motive: ['suppe', 'schwan'], gut: ['Mensch, Kinder! Das häng ich über den Herd.', 'Nu guck, wie gedruckt!'], schlecht: ['Nu ja. Die Suppe ist ja auch mal so, mal so.'], weg: 'Ich schreib’s mit Kreide!' },
  bolle: { name: 'Bolle', fig: { outfit: 'polizei', seed: 66 }, motive: ['parken'], gut: ['Vorbildlich. Fast amtlich.'], schlecht: ['Das kontrolliert eh keiner.'], weg: 'Ich hab Mittagspause.' },
  rike: { name: 'Rike', fig: { outfit: 'kapitaen', seed: 55, female: true }, motive: ['schiff'], gut: ['Volle Kraft voraus!'], schlecht: ['Sieht aus wie Nebel. Passt.'], weg: 'Ich leg jetzt ab!' },
  philine: { name: 'Philine', fig: { outfit: 'anzug', seed: 33, female: true }, motive: ['vortrag'], gut: ['Tadellos. Das gehört ins Archiv.'], schlecht: ['Interessant. Als Fehldruck.'], weg: 'Mein Vortrag beginnt. Ohne Publikum.' },
  tetzlaff: { name: 'Dr. Tetzlaff', fig: { outfit: 'anzug', seed: 44 }, motive: ['ablass'], gut: ['Exzellent. Schreiben Sie es auf die Rechnung.'], schlecht: ['Dafür müssten SIE Ablass zahlen.'], weg: 'Ich kaufe mir eine eigene Presse!' },
  braut: { name: 'Die Braut', fig: { outfit: 'braut', seed: 77, female: true }, motive: ['hochzeit'], gut: ['Ich heul gleich. Vor Glück!'], schlecht: ['Na gut. Ist ja nur die Hochzeit.'], weg: 'Dann laden wir halt keinen ein!' },
  spielmann: { name: 'Der Spielmann', fig: { outfit: 'musiker', seed: 88 }, motive: ['laute'], gut: ['Das klingt gut!'], schlecht: ['Leicht verstimmt, oder?'], weg: 'Ich spiel woanders!' },
};
const klemm = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, weich = (a, b, v) => { v = klemm((v - a) / (b - a)); return v * v * (3 - 2 * v); }, nah = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), wahl = (g, l) => l[Math.floor(g.rnd(0, l.length - .001))];
const CSS = `<style>.dr{font-family:var(--schrift-text,inherit);color:#2a1c10}.dr *{box-sizing:border-box}.dr>div{position:absolute;left:0;top:0;will-change:transform}
.dr-karte{width:236px;margin:-4px 0 0 -118px;padding:8px 10px 9px;display:flex;gap:10px;background:var(--papier,#f3ead6);border-radius:4px;box-shadow:0 5px 16px #0007;transition:opacity .25s;border:2px solid transparent}.dr-karte.an{border-color:#e0a030}.dr-karte.eil{background:#ffd9c4}.dr-karte.wackel{animation:drw .3s infinite}.dr-karte canvas{width:54px;height:67px;border-radius:2px;box-shadow:0 1px 4px #0005;flex:none}
.dr-karte b{display:block;font:800 18px/1.05 var(--schrift-plakat,inherit);letter-spacing:.01em}.dr-karte small{font-size:12px;opacity:.75;display:block;margin:2px 0 5px}.dr-karte i{display:inline-block;width:15px;height:19px;border:2px solid #6a5138;border-radius:2px;margin-right:4px;vertical-align:middle}.dr-karte i.nass{background:repeating-linear-gradient(45deg,#c9b48c 0 3px,#f7ecd2 3px 6px)}.dr-karte i.da{background:#4b8a3a;border-color:#2f6424}.dr-frist{height:7px;border-radius:4px;background:#0002;margin-top:6px;overflow:hidden}.dr-frist u{display:block;height:100%;width:100%;border-radius:4px;background:#4b8a3a;transform-origin:0 50%}
.dr-hin{transform-origin:50% 100%}.dr-hin span{position:absolute;transform:translate(-50%,-100%);white-space:nowrap;display:flex;gap:6px;align-items:center;background:#20150cf0;color:#fff3dc;padding:7px 12px;border-radius:18px;font-size:15px;font-weight:600;box-shadow:0 3px 12px #0006;pointer-events:auto;cursor:pointer}.dr-hin span.leise{opacity:.86;font-size:13px;padding:5px 10px}.dr-hin span.gut{background:#3f7f2f}.dr-hin span.heiss{background:#b8391d}.dr kbd{font:800 .95em 'Helvetica Neue',Arial,sans-serif;background:#fff3dc;color:#2a1c10;border-radius:5px;padding:1px 7px;box-shadow:0 2px 0 #b49a6c}.dr-ring{width:15px;height:15px;border-radius:50%;display:inline-block}
.dr-kl{width:30px;height:30px;margin:-15px 0 0 -15px;border-radius:50%;display:grid;place-items:center;box-shadow:0 2px 6px #0007}.dr-kl b{width:20px;height:20px;border-radius:50%;background:#20150c;color:#fff;display:grid;place-items:center;font-size:12px}.dr-kl.reif{animation:drp .7s infinite}.dr-kl.reif b{background:#3f8f2f}
.dr-kraft{width:220px;height:26px;margin-left:-110px;border-radius:13px;background:#20150cee;padding:4px;box-shadow:0 3px 12px #0007}.dr-kraft div{position:relative;height:100%;border-radius:9px;overflow:hidden;background:linear-gradient(90deg,#8a7a5e,#c9a24a 60%,#c2571f 84%,#a51d10)}.dr-kraft u{position:absolute;top:0;bottom:0;background:#59b23c;border:solid #eaffd8;border-width:0 2px}.dr-kraft s{position:absolute;top:-2px;bottom:-2px;width:5px;margin-left:-2px;background:#fff;border-radius:3px;box-shadow:0 0 6px #000}
.dr-pop{font-family:var(--schrift-plakat,inherit);font-weight:900;font-size:22px;z-index:6;color:#fff;text-shadow:0 2px 0 #20150c,0 0 8px #20150ccc;white-space:nowrap}.dr-pop span{display:block;transform:translate(-50%,-50%)}
.els-karte,.els-ort{display:none!important}.dr-unten{left:16px!important;top:16px!important;display:flex;gap:7px;align-items:center;background:#20150cdd;color:#fff3dc;border-radius:22px;padding:7px 13px 7px 9px;font-weight:700;font-size:14px;pointer-events:auto;cursor:pointer}.dr-unten em{width:24px;height:24px;border-radius:50%;border:3px solid #fff3dc44;transition:.15s}.dr-unten em.an{border-color:#fff3dc;transform:scale(1.18)}
.dr-tipp{width:300px;margin-left:-150px;background:var(--papier,#f3ead6);border-radius:4px;padding:9px 14px;font-size:15px;line-height:1.25;font-weight:650;box-shadow:0 5px 16px #0007;transition:opacity .3s;text-align:center;text-wrap:balance;z-index:2}.dr-tipp::after{content:'';position:absolute;left:50%;bottom:-9px;margin-left:-9px;border:9px solid transparent;border-bottom:0;border-top-color:var(--papier,#f3ead6)}
@keyframes drw{25%{translate:-2px 0}75%{translate:2px 0}}@keyframes drp{50%{scale:1.18}}</style>`;

export default {
  id: 'druckerei', cat: 'geschick',
  name: { de: 'Die Druckerei' }, desc: { de: 'Drei Pressen, sechs Wäscheklammern, eine Stadt voller eiliger Leute. Drucke Plakate wie zu Cranachs Zeiten. Nur schneller.' },
  how: [{ keys: 'W / S', de: 'Abwechselnd: Form einfärben. Oder Maus halten und kreisen' }, { keys: 'Leertaste', de: 'Bogen anlegen, Bengel ziehen (halten!), öffnen' }, { keys: 'A / D', de: 'Presse wechseln (oder anklicken)' }, { keys: 'E', de: 'Trockenen Bogen abnehmen, Schwan verscheuchen' }, { keys: 'Q', de: 'Farbe wechseln' }],
  place: { x: -87.75, z: 87.2, heading: -1.657 }, radius: 3, // Druckerstube im Hof Schlossstraße 1 (Wahrzeichen cranachhof, spots.druckerei)
  score: { unit: { de: 'Punkte' }, better: 'high', medals: [1500, 2450, 3100] }, hour: 11, weather: 'clear',

  async load(g) {
    const [set, mo] = await Promise.all([import('../lib/druckerei-set.js'), import('../lib/druckerei-motive.js')]), T = g.THREE, { ctx } = g, pl = g.spec.place, O = new T.Vector3(pl.x, g.world.height(pl.x, pl.z) - 16, pl.z);
    const hof = ctx.landmarks?.byId?.cranachhof, tuer = (hof?.spots ?? hof?.result?.spots ?? hof?.spec?.spots)?.druckerei; if (tuer?.y != null) { if (g.back && g.back.y == null) Object.assign(g.back, { x: tuer.x, z: tuer.z, h: tuer.heading, y: tuer.y }); ctx.player.teleport(tuer.x, tuer.z, tuer.heading, tuer.y); } // drinnen stehen, nicht auf dem Dach
    if (!ctx.query.has('test')) g.seed = g.seed + Math.floor(Math.random() * 1e9) >>> 0; // jede Schicht andere Kunden
    const W = set.baue(g, O), s = g.s = { set, mo, W, O, t: 0, farbe: 0, aktiv: 1, serie: 0, best: 0, gedruckt: 0, meister: 0, geklaut: 0, makulatur: 0, geliefert: 0, verpasst: 0, alben: [], pops: [], tipps: new Set(), wackel: 0, camX: 0, nah: 0, schwan: { z: 'weg', t: 24, k: 0 }, ballen: { x: -.86, z: .78, y: .3, druck: 0, dreh: 0 }, maus: { x: 0, y: 0, da: false }, stur: 0, kundeZuletzt: [], leine: Array(6).fill(null) };
    // Bögen: fester Vorrat, wird immer wieder benutzt
    const geo = new T.PlaneGeometry(1, 1.25, 12, 18); s.leer = new T.DataTexture(new Uint8Array(4), 1, 1); s.leer.needsUpdate = true; W.muell.push(s.leer);
    s.boegen = Array.from({ length: 15 }, () => { const feld = mo.farbfeld(T), m = mo.bogenMaterial(T, s.leer), mesh = new T.Mesh(geo, m); m.userData.U.uInk.value = feld.tex; mesh.castShadow = mesh.receiveShadow = true; mesh.visible = false; W.root.add(mesh); W.muell.push(feld.tex, m); return { mesh, U: m.userData.U, feld, z: 'frei' }; });
    s.liegt = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(-1, 0, 0), new T.Vector3(0, 0, -1), new T.Vector3(0, -1, 0))); s.haengt = new T.Quaternion();
    const formG = new T.PlaneGeometry(1, 1.25).rotateX(-Math.PI / 2), boxG = new T.BoxGeometry(1.5, 1.9, 2.1).translate(0, 1.05, .1), boxM = new T.MeshBasicMaterial({ visible: false }); W.muell.push(boxM);
    s.pressen = W.pressen.map((v, i) => { const feld = mo.farbfeld(T), m = mo.formMaterial(T, feld.tex, W.motive.suppe.tex), form = new T.Mesh(formG, m); form.position.y = .062; form.receiveShadow = true; v.karren.add(form); W.muell.push(m, feld.tex); const box = new T.Mesh(boxG, boxM); v.gruppe.add(box); form.userData.presse = box.userData.presse = i; return { i, v, x: set.PX[i], feld, form, U: m.userData.U, box, z: 'zu', frei: false, auftrag: null, bogen: null, kraft: 0, t: 0, rein: 1, tief: 0, tuch: 0, dichte: 0, satt: 0, zuviel: 0, farbe: 0, pause: 0 }; });
    // Leute
    s.du = g.person({ ...(ctx.player?.look ?? { outfit: 'alltag', seed: 1 }) }); s.duX = -1.0; s.du.object3d.position.set(O.x - 1, O.y, O.z + .95);
    s.leute = Object.entries(KUNDEN).map(([id, k]) => { const p = g.person(k.fig); p.object3d.visible = false; p.object3d.position.copy(O); return { id, ...k, p, x: 7, ziel: 7, z: 'frei', t: 0, h: 0 }; });
    s.strahl = new T.Raycaster(); s.v = new T.Vector3(); s.v2 = new T.Vector3(); s.q = new T.Quaternion(); s.eb = new T.Plane();
    // Oberfläche
    s.ui = g.html(`${CSS}<div class="dr" style="position:absolute;inset:0;overflow:hidden">${[0, 1, 2].map(() => '<div class="dr-karte" style="opacity:0"><canvas width="108" height="134"></canvas><section style="flex:1;min-width:0"><b></b><small></small><p style="margin:0;height:20px"></p><div class="dr-frist"><u></u></div></section></div>').join('')}${[0, 1, 2].map((i) => `<div class="dr-hin" data-p="${i}"></div>`).join('')}${PLATZ.map(() => '<div class="dr-kl" style="display:none"><b></b></div>').join('')}<div class="dr-kraft" style="display:none"><div><u></u><s></s></div></div><div class="dr-hin" data-schwan></div><div class="dr-unten"><kbd>Q</kbd>${mo.FARBEN.map((f) => `<em style="background:${f.css}"></em>`).join('')}<span>Farbe</span></div><div class="dr-tipp" style="opacity:0"></div></div>`);
    const el = s.ui.querySelector('.dr'), al = (q) => [...el.querySelectorAll(q)]; Object.assign(s, { el, karten: al('.dr-karte'), hin: al('.dr-hin[data-p]'), kl: al('.dr-kl'), kraftEl: el.querySelector('.dr-kraft'), schwanEl: el.querySelector('[data-schwan]'), farbEl: el.querySelector('.dr-unten'), proben: al('.dr-unten em'), tippEl: el.querySelector('.dr-tipp') }); for (const k of s.karten) Object.assign(k, { frist: k.querySelector('u'), felder: k.querySelector('p') });
    g.listen(el, 'pointerdown', (e) => { if (!g.running) return; const h = e.target.closest('.dr-hin span'); if (h) { e.preventDefault(); const p = h.parentElement.dataset.p; if (p == null) nimm(g); else { waehle(g, +p); if (!h.dataset.nur || s.pressen[+p].z === 'zug') { druecke(g, true); s.maus.zieht = true; } } } else if (e.target.closest('.dr-unten')) wechsleFarbe(g); });
    s.griff = { waehle: (i) => waehle(g, i), tupfe: (h) => tupfe(g, h), taste: (an) => druecke(g, an), nimm: (i) => nimm(g, i), farbe: (i) => wechsleFarbe(g, i) }; toene(ctx); maus(g);
    // Kamera: ruhiges Teleobjektiv, zieht sacht zur aktiven Presse
    s.fov = ctx.camera.fov; const c = ctx.canvas; s.stil = [c.style.cursor, c.style.touchAction]; c.style.touchAction = 'none';
    ctx.cam.override((cam, dt) => { const r = Math.min(.05, dt || .016); s.camX = nah(s.camX, [-.56, 0, .26][s.aktiv], 5, r); s.wackel = Math.max(0, s.wackel - r * 1.6); s.nah = nah(s.nah, s.t > DAUER - 10 ? 1 : 0, 1.2, r); const asp = Math.max(1.15, cam.aspect), D = Math.max(6.6, 3.8 / (.2773 * asp)) * (1 - .035 * s.nah), w = s.wackel * s.wackel * .07, n = ctx.time.now + performance.now() * .001, a = .455;
      cam.position.set(O.x + s.camX * 1.15 + Math.sin(n * 51) * w, O.y + 1.36 + Math.sin(a) * D + Math.sin(n * 43) * w, O.z - .45 + Math.cos(a) * D); cam.lookAt(O.x + s.camX, O.y + 1.36, O.z - .45); if (cam.fov !== 31) { cam.fov = 31; cam.updateProjectionMatrix(); } }, { blend: 0 }); // harter Schnitt: die Werkstatt liegt unter dem Hof
    oeffne(g, 1, true); this.zeige(g, 0);
  },

  start(g) { g.score(0); g.timer(DAUER, () => ende(g)); g.ctx.audio.music('festival'); tipp(g, 'farbe', 'Erst Farbe: W und S im Wechsel, bis die Form satt glänzt. Oder Maus halten und kreisen.', 7); },

  update(g, dt) {
    const s = g.s, I = g.input; s.t += dt;
    // Eingaben: Tasten, Stick (Kante), Maus kommt über Zeigerereignisse
    const vx = (I.gamepad?.axes[0] ?? 0) + (I.virt?.get('axisX') ?? 0), vy = (I.gamepad?.axes[1] ?? 0) - (I.virt?.get('axisY') ?? 0);
    const sx = Math.abs(vx) > .6 ? Math.sign(vx) : Math.abs(vx) < .3 ? 0 : s.sx ?? 0, sy = Math.abs(vy) > .55 ? Math.sign(vy) : Math.abs(vy) < .3 ? 0 : s.sy ?? 0;
    if (I.pressed('left') || sx < 0 && s.sx !== sx) schritt(g, -1); if (I.pressed('right') || sx > 0 && s.sx !== sx) schritt(g, 1);
    if (I.pressed('fwd') || sy < 0 && s.sy !== sy) tupfe(g, 1); if (I.pressed('back') || sy > 0 && s.sy !== sy) tupfe(g, -1); s.sx = sx; s.sy = sy;
    if (I.pressed('jump')) druecke(g, true); if (I.released('jump')) druecke(g, false);
    if (I.pressed('talk') || I.pressed('use')) nimm(g); if (I.pressed('yawL')) wechsleFarbe(g); for (const k of I.keysTyped ?? []) if (/^Digit[123]$/.test(k)) wechsleFarbe(g, +k[5] - 1);
    this.zeige(g, dt);
  },

  /** alles, was sich bewegt (läuft auch einmal vor dem Start) */
  zeige(g, dt) {
    const s = g.s, rest = DAUER - s.t;
    for (let i = 0; i < 3; i++) if (!s.pressen[i].frei && s.t >= AUF[i]) oeffne(g, i);
    for (const p of s.pressen) presse(g, p, dt); mausFaerben(g, dt); boegen(g, dt); kunden(g, dt); schwan(g, dt); figur(g, dt); s.W.schwan.lauf(dt);
    if (rest < 20 && !s.eilig) { s.eilig = true; g.ctx.audio.music('race'); tipp(g, 'ende', 'Noch 20 Sekunden! Alles, was trocken ist, runter von der Leine!', 3.5); }
    if (rest < 10 && Math.ceil(rest) !== s.takt) { s.takt = Math.ceil(rest); g.sound('count', { vol: .7 }); }
    g.ctx.audio.heat?.(klemm(.3 + s.pressen.filter((p) => p.frei).length * .12 + s.serie * .025 + (rest < 20 ? .3 : 0)));
    const f = 1 + Math.sin(s.t * 13) * .03 + Math.sin(s.t * 7.3) * .03; s.W.lampe.intensity = 16 * f; s.W.staub.position.x = Math.sin(s.t * .11) * .3; s.W.staub.position.y = Math.sin(s.t * .17) * .12;
    anzeige(g, dt);
  },

  stop(g) { const s = g.s, { ctx } = g; ctx.time.scale = 1; ctx.audio.music(null); clearTimeout(s.lupe); ctx.cam.override(null, { blend: 0 }); if (s.fov) { ctx.camera.fov = s.fov; ctx.camera.updateProjectionMatrix(); } if (s.stil) [ctx.canvas.style.cursor, ctx.canvas.style.touchAction] = s.stil; s.knarz?.stop?.(); s.W?.weg(); },
};

// --- Aufträge ---
function oeffne(g, i, still) { const s = g.s, p = s.pressen[i]; p.frei = true; p.z = 'leer'; p.t = still ? 99 : 0; p.pause = still ? 0 : .5; if (still) { p.tuch = 1; p.rein = 0; p.v.tuch.visible = false; return; } g.sound('druck:tuch'); g.ctx.ui.banner({ de: i === 2 ? 'Zweite Presse!' : 'Dritte Presse!' }, { de: i === 2 ? 'Und es gibt jetzt rote Farbe.' : 'Blau ist auch da. Viel Glück.' }, { ms: 1800 }); s.bannerT = 2; g.sound('bell', { vol: .6 }); }
function auftrag(g, p) {
  const s = g.s, rest = DAUER - s.t; if (rest < 11.5) return; const frei = s.leute.filter((k) => k.z === 'frei' && !s.kundeZuletzt.includes(k.id)), k = wahl(g, frei.length ? frei : s.leute.filter((q) => q.z === 'frei')); if (!k) return;
  const erste = s.t < 2, eil = rest < 26, n = erste || eil ? 1 : s.t < AUF[0] ? 1 + (g.rnd() < .65) : g.rnd() < .15 ? 1 : rest < 38 || g.rnd() < .62 ? 2 : 3, max = eil ? rest - .4 : Math.min(rest - .4, [0, 28, 42, 56][n] * (s.t > 75 ? .9 : 1)), arten = s.t < AUF[2] ? 1 : s.t < AUF[0] ? 2 : 3; let farbe = Math.floor(g.rnd(0, arten - .001)); if (arten > 1 && farbe === s.letzteFarbe && g.rnd() < .5) farbe = (farbe + 1) % arten; s.letzteFarbe = farbe;
  const a = p.auftrag = { kunde: k, motiv: erste ? 'suppe' : wahl(g, k.motive), farbe, n, gedruckt: 0, geliefert: 0, qs: [], rest: max, max, eil, p }; if (erste) { const ka = s.leute[0]; a.kunde = ka; } const u = a.kunde; u.z = 'kommt'; u.a = a; u.ziel = s.set.KX[p.i]; u.x = erste ? u.ziel : 5.6; s.kundeZuletzt = [u.id, ...s.kundeZuletzt].slice(0, 2);
  p.U.uMask.value = s.W.motive[a.motiv].tex; p.feld.wert.fill(0); s.mo.feldZeigen(p.feld); p.z = 'farbe'; p.t = 0; p.tupf = 0; messe(p); malKarte(s, p);
  if (!erste) { g.sound(eil ? 'bell' : 'door', { vol: .5 }); if (eil) pop(g, s.v.set(p.x, 1.5, -1), 'EILAUFTRAG ×2', '#ffb38a', 26); } if (farbe) tipp(g, 'bunt', `${s.mo.FARBEN[farbe].name.de} bestellt! Q wechselt die Farbe an deinen Ballen.`, 5);
}
function malKarte(s, p) { const a = p.auftrag, k = s.karten[p.i], c = k.querySelector('canvas'), x = c.getContext('2d'), f = s.mo.FARBEN[a.farbe], b = s.W.motive[a.motiv].bild; x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, 108, 134); x.drawImage(b, 5, 6, 98, 122); x.globalCompositeOperation = 'source-in'; x.fillStyle = f.css; x.fillRect(0, 0, 108, 134); x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#fbf4e2'; x.fillRect(0, 0, 108, 134); k.classList.toggle('eil', a.eil); k.querySelector('b').textContent = a.kunde.name; k.querySelector('small').innerHTML = `${a.n}× in <b style="display:inline;color:${f.css}">${f.name.de}</b>${a.eil ? ' · EILT!' : ''}`; }
function fertigAuftrag(g, a) {
  const s = g.s, q = a.qs.reduce((x, y) => x + y, 0) / a.qs.length, gut = q > .72, zeit = klemm(a.rest / a.max), plus = Math.round((40 * a.n * (gut ? 1 : .4) + 60 * zeit * (gut ? 1 : .3)) / 5) * 5 * (a.eil ? 2 : 1), k = a.kunde; g.score(plus); pop(g, s.v.set(s.set.KX[a.p.i], 1.5, -2), `+${plus} Trinkgeld`, '#ffd86b', 24); g.sound('coin'); g.sound(gut ? 'cheer' : 'laugh', { vol: .5 });
  spricht(k, wahl(g, gut ? k.gut : k.schlecht)); k.z = 'froh'; k.t = 0; k.p.play?.(gut ? 'cheer' : 'shrug'); k.p.face?.(gut ? 'froh' : 'skeptisch', 4); a.zu = true; if (a.p.auftrag === a) { a.p.auftrag = null; a.p.z = 'leer'; a.p.t = 0; a.p.pause = s.t > DAUER - 36 ? .2 : .6; }
}
function platzt(g, a) { // Frist vorbei
  const s = g.s, p = a.p; a.zu = true; s.verpasst++; s.serie = 0; g.sound('fail', { vol: .7 }); pop(g, s.v.set(s.set.KX[p.i], 1.5, -2), 'Zu spät!', '#ff9a7a', 26); spricht(a.kunde, a.kunde.weg); a.kunde.z = 'sauer'; a.kunde.t = 0; a.kunde.p.play?.('angry'); a.kunde.p.face?.('wuetend', 5);
  for (const b of s.boegen) if (b.a === a && b.z !== 'frei' && b.z !== 'abflug') { for (let i = 0; i < 6; i++) if (s.leine[i] === b) s.leine[i] = null; b.z = 'faellt'; b.t = 0; b.dreh = g.rnd(-2, 2); } p.bogen = null; p.kraft = 0; p.haelt = false; p.auftrag = null; p.z = 'leer'; p.t = 0; p.pause = .8;
}
const spricht = (k, x) => k.p.say?.(x, 3);

// --- Handgriffe ---
function waehle(g, i) { const s = g.s, p = s.pressen[i]; if (!p?.frei || i === s.aktiv) return false; druecke(g, false); s.aktiv = i; g.sound('step', { vol: .5 }); return true; }
function schritt(g, d) { const s = g.s; for (let i = s.aktiv + d; i >= 0 && i < 3; i += d) if (s.pressen[i].frei) return waehle(g, i); s.ballen.dreh += d * .5; g.sound('hover'); }
function wechsleFarbe(g, i) { const s = g.s, n = s.t < AUF[2] ? 1 : s.t < AUF[0] ? 2 : 3; i ??= (s.farbe + 1) % n; if (i >= n || i === s.farbe) return; s.farbe = i; s.ballen.druck = 1; s.ballen.klecks = 1; g.sound('druck:platsch'); }
/** Farbe auf die Form: x, z in Formkoordinaten (-.5...5, -.625...625) */
function farbeDrauf(g, p, x, z, menge, r) {
  const s = g.s, { GX, GY, VOLL } = s.mo, f = p.feld.wert; if (p.farbe !== s.farbe) { p.farbe = s.farbe; for (let i = 0; i < f.length; i++) f[i] *= .25; }
  for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) { const dx = (i + .5) / GX - .5 - x, dz = .625 - (j + .5) / GY * 1.25 - z, d = Math.hypot(dx, dz) / r; if (d < 1) { const k = j * GX + i; f[k] = Math.min(VOLL, f[k] + menge * (1 - d * d * d) * (f[k] > .8 ? .17 : 1)); } } p.neu = true;
}
/** eine Bewegung mit der Tastatur: beide Ballen wandern Reihe für Reihe über die Form */
function tupfe(g, hoch) {
  const s = g.s, p = s.pressen[s.aktiv]; if (p.z !== 'farbe') { if (p.z !== 'fahren') { s.ballen.druck = .4; g.sound('hover', { vol: .5 }); } return; }
  if (hoch === s.letzterTupf) { g.sound('druck:tock'); if (++s.stur > 2) { tipp(g, 'wechsel', 'Immer abwechselnd: W, S, W, S.', 3); s.stur = 0; } return; } s.letzterTupf = hoch; s.stur = 0; const jetzt = s.t, tempo = klemm((jetzt - (s.tupfZeit ?? -1)) / .13, .35, 1); s.tupfZeit = jetzt;
  const n = p.tupf = (p.tupf ?? 0) + 1, k = (n - 1) % 4, x = (hoch > 0 ? -1 : 1) * .24 + g.rnd(-.035, .035), z = -.48 + k * .32 + g.rnd(-.03, .03); for (const u of [x, -x]) farbeDrauf(g, p, u, z, .43 * tempo * g.rnd(.88, 1.1), .37); Object.assign(s.ballen, { fx: 0, fz: z, breit: .24, druck: 1, dreh: s.ballen.dreh + hoch * .6, zeit: .35 }); g.sound('druck:tupf', { rate: .9 + g.rnd() * .25, vol: .45 + tempo * .4 }); satt(g, p);
}
function satt(g, p) { messe(p); const s = g.s; if (p.satt > .93 && !p.klang) { p.klang = true; g.sound('chime', { vol: .5 }); funken(g, p, 5); tipp(g, 'papier', 'Satt! Jetzt den Bogen: Leertaste, wenn er gerade liegt.', 4.5); } if (p.zuviel > .3 && !p.klecks) { p.klecks = true; pop(g, s.v.set(p.x, 1.15, .7), 'Klecks! Das reicht.', '#ffb38a', 20); } }
/** Güte der Färbung: satt 0..1 (gleichmäßig genug), dichte (Mittel), zuviel */
function messe(p) { const f = p.feld.wert; let q = 0, m = 0, u = 0; for (let i = 0; i < f.length; i++) { const v = f[i]; m += v; q += v < 1.2 ? weich(.1, .72, v) : 1 - (v - 1.2) * 1.5; if (v > 1.4) u++; } p.satt = q / f.length; p.dichte = m / f.length; p.zuviel = u / f.length; }
function funken(g, p, n) { for (let i = 0; i < n; i++) pop(g, g.s.v.set(p.x + g.rnd(-.5, .5), 1.05, .55 + g.rnd(-.5, .5)), '✦', '#ffe59a', 14 + g.rnd(0, 14), .7); }
/** die große Taste: je nach Stand Bogen holen, anlegen, ziehen, öffnen */
function druecke(g, an) {
  const s = g.s, p = s.pressen[s.aktiv]; p.vorab = an && p.z === 'fahren'; if (!an) { if (p.haelt) loslassen(g, p); return; }
  if (p.z === 'farbe') { if (p.dichte < .16) { g.sound('druck:tock'); pop(g, s.v.set(p.x, 1.2, .6), p.dichte < .02 ? 'Ohne Farbe? Mutig.' : 'Mehr Farbe!', '#ffd9a0', 20); s.wackel = Math.max(s.wackel, .25); return; } const b = holBogen(g, p); if (!b) return; p.bogen = b; p.z = 'bogen'; p.t = 0; p.phase = g.rnd(0, 6.28); g.sound('druck:papier'); tipp(g, 'gerade', 'Der Bogen schwingt. Leertaste, wenn er grün leuchtet!', 4); return; }
  if (p.z === 'bogen') { if (p.t < .16) return; const w = p.schief, gr = Math.abs(w) * 57.3; p.bogen.schief = gr < 1.6 ? 0 : w; p.z = 'fahren'; p.t = 0; p.bogen.gerade = gr < 1.6 ? 1 : klemm(1 - (gr - 1.6) / 11); g.sound('druck:papier', { rate: .7 }); pop(g, s.v.set(p.x, 1.25, .5), gr < 1.6 ? 'Kerzengerade!' : gr < 4 ? 'Fast gerade.' : 'Schief. Hat Charakter.', gr < 1.6 ? '#b9f59a' : '#ffe0b0', gr < 1.6 ? 24 : 19); tipp(g, 'zug', 'Jetzt der Bengel: Leertaste HALTEN, im grünen Bereich loslassen.', 5); return; }
  if (p.z === 'zug') { p.haelt = true; p.kraft = 0; s.knarz?.stop?.(); s.knarz = g.sound('druck:knarz'); return; }
  if (p.z === 'druck') { g.sound('druck:tock'); pop(g, s.v.set(p.x, 1.5, 0), 'Zieht noch ein …', '#ffe0b0', 17); return; }
  if (p.z === 'fertig') return oeffnen(g, p);
  if (p.z === 'wartet') { pop(g, s.v.set(p.x, 1.2, .5), 'Alles gedruckt. Nur noch trocknen.', '#ffe0b0', 17); return; } if (p.z === 'leer') g.sound('hover');
}
function loslassen(g, p) {
  const s = g.s, k = p.kraft, b = p.bogen; p.haelt = false; s.knarz?.stop?.(); s.knarz = null; if (!b) return; if (k < .2) { p.zurueck = true; pop(g, s.v.set(p.x, 1.6, 0), 'Halten, nicht streicheln!', '#ffe0b0', 19); return; }
  const m = p.zone, d = k < m - .075 ? (k - m + .075) : k > m + .075 ? k - m - .075 : 0; b.kraft = d < 0 ? klemm(d / .34, -1, 0) : klemm(d / .16, 0, 1); b.druck = d === 0 ? 1 : klemm(1 - Math.abs(b.kraft) * .85); b.mitte = klemm(1 - Math.abs(k - m) / .075);
  p.z = 'druck'; p.t = 0; g.sound('press'); g.sound('druck:rumms', { vol: d === 0 ? 1 : .6 }); s.wackel = Math.max(s.wackel, d === 0 ? .55 : .35); pop(g, s.v.set(p.x, 1.65, 0), d === 0 ? 'Volle Pressung!' : d < 0 ? 'Etwas zaghaft.' : 'Puh, knapp vorm Riss.', d === 0 ? '#b9f59a' : '#ffe0b0', d === 0 ? 24 : 19); tipp(g, 'zieht', 'Der Druck zieht drei Sekunden ein. Zeit für eine andere Presse. Wenn du eine hast.', 4.5);
}
function reisst(g, p) { // zu viel Kraft
  const s = g.s, b = p.bogen; p.haelt = false; s.knarz?.stop?.(); s.knarz = null; s.wackel = 1; s.serie = 0; s.makulatur++; g.sound('druck:riss'); g.sound('thud'); pop(g, s.v.set(p.x, 1.6, .2), 'RATSCH! Zu viel Schmalz.', '#ff9a7a', 26); for (let i = 0; i < 7; i++) pop(g, s.v.set(p.x + g.rnd(-.4, .4), 1.1, g.rnd(-.3, .5)), wahl(g, [...'ABEGKMRSTWß&']), '#d8d2c4', 16 + g.rnd(0, 14), 1.1, true);
  const c = holBogen(g, p, true); for (const [q, v] of [[b, 1], [c, -1]]) if (q) { q.mesh.position.set(p.x, TISCHY + .1, .1); q.mesh.quaternion.copy(s.liegt); q.U.uRiss.value = v; q.z = 'faellt'; q.t = 0; q.dreh = v * 3; q.hopp = 2.4; } p.bogen = null; p.z = 'farbe'; p.t = 0; p.klang = p.klecks = false; for (let i = 0; i < p.feld.wert.length; i++) p.feld.wert[i] *= .55; p.neu = true; messe(p);
}
const TISCHY = .98;
function oeffnen(g, p) {
  const s = g.s, b = p.bogen, frei = [2, 3, 1, 4, 0, 5].find((i) => !s.leine[i]); if (frei == null) { g.sound('druck:tock'); pop(g, s.v.set(p.x, 1.5, .1), 'Leine voll! Erst abnehmen (E).', '#ff9a7a', 21); return; }
  const a = p.auftrag, spaet = klemm((p.t - KLEBT) / 5), f = s.mo.FARBEN[p.farbe]; b.feld.wert.set(p.feld.wert); s.mo.feldZeigen(b.feld); b.farbe = p.farbe; const U = b.U; U.uMask.value = s.W.motive[a.motiv].tex; U.uCol.value.set(f.hex); U.uSchief.value = b.schief; U.uKraft.value = b.kraft; U.uAn.value = 1; U.uNass.value = 1; b.klebt = spaet;
  messe(p); b.satt = p.satt; b.q = Math.pow(klemm(p.satt), 1.1) * (.28 + .27 * b.gerade + .45 * b.druck) * (1 - .35 * spaet); if (p.farbe !== a.farbe) { b.q *= .5; b.falsch = true; } if (b.q > .955) b.q = 1; if (spaet > .1) U.uSchmier.value = spaet * .25;
  b.platz = frei; s.leine[frei] = b; b.z = 'flug'; b.t = 0; b.von = b.mesh.position.clone(); b.vq = b.mesh.quaternion.clone(); b.trocken = 0; a.gedruckt++; s.gedruckt++; p.bogen = null; for (let i = 0; i < p.feld.wert.length; i++) p.feld.wert[i] *= .3; p.neu = true; p.klang = p.klecks = false; messe(p); p.z = a.gedruckt >= a.n ? 'wartet' : 'farbe'; p.t = 0;
  g.sound('druck:papier', { rate: 1.2 }); g.sound('whoosh', { vol: .5 }); const [w, c, n] = b.falsch ? ['Falsche Farbe! Fällt kaum auf.', '#ff9a7a', 22] : b.q >= .93 ? ['MEISTERDRUCK!', '#ffe27a', 30] : b.q >= .8 ? ['Sauber!', '#b9f59a', 25] : b.q >= .6 ? ['Geht so.', '#fff3dc', 21] : spaet > .3 ? ['Festgeklebt!', '#ff9a7a', 22] : ['Moderne Kunst.', '#ffb38a', 21]; pop(g, s.v.set(p.x, 1.12, .3), w, c, n, 1.3); if (b.q >= .93) { s.meister++; s.du.face?.('froh', 2); g.sound('chime'); funken(g, p, 12); lupe(g); }
  tipp(g, 'nass', 'Nass! Erst abnehmen (E), wenn der Ring grün blinkt. Sonst schmiert’s.', 5.5);
}
function lupe(g) { const s = g.s, { time } = g.ctx; time.scale = .35; clearTimeout(s.lupe); s.lupe = setTimeout(() => { time.scale = 1; }, 170); }
/** E: Schwan verscheuchen oder den trockensten Bogen abnehmen; Klick: genau diesen */
function nimm(g, i) {
  const s = g.s; if (i == null && (s.schwan.z === 'kommt' || s.schwan.z === 'zupft')) return kusch(g); if (i == null) { let b = -1; s.leine.forEach((q, k) => { if (q?.z === 'leine' && q.trocken > b) { b = q.trocken; i = k; } }); } const b = s.leine[i]; if (!b || b.z !== 'leine') { g.sound('hover'); return; }
  const a = b.a, nass = 1 - klemm(b.trocken); s.leine[i] = null; let q = b.q; if (nass > .02) { b.schmier = .25 + nass * .75; b.U.uSchmier.value = Math.max(b.U.uSchmier.value, b.schmier); q *= 1 - .3 - .5 * nass; b.verschmiert = true; g.sound('druck:schmier'); } else g.sound('druck:papier', { rate: 1.4 });
  b.z = 'abflug'; b.t = 0; b.von = b.mesh.position.clone(); a.geliefert++; a.qs.push(q); s.geliefert++; s.serie = q >= .8 ? s.serie + 1 : 0; s.best = Math.max(s.best, s.serie); const bonus = Math.min(10, Math.max(0, s.serie - 1)) * 5, n = (Math.max(5, Math.round(q * 20) * 5) + bonus) * (a.eil ? 2 : 1); g.score(n); g.hud('serie', { de: 'Serie' }, s.serie > 1 ? '×' + s.serie : null);
  pop(g, s.v.copy(b.mesh.position).setY(2.35), `+${n}`, nass > .02 ? '#ffb38a' : q >= .93 ? '#ffe27a' : '#ffffff', 26 + Math.min(10, s.serie) * 1.2); if (nass > .02) pop(g, s.v.setY(2.1), nass > .5 ? 'Verschmiert! War ja klar.' : 'Leicht verwischt.', '#ff9a7a', 20, 1.3); else if (s.serie > 2) pop(g, s.v.setY(2.1), `Serie ×${s.serie}`, '#ffd86b', 18); g.sound('coin', { vol: .5, rate: 1 + Math.min(10, s.serie) * .05 });
  s.alben.push({ q, motiv: a.motiv, feld: Float32Array.from(b.feld.wert), schief: b.schief, kraft: b.kraft, schmier: b.verschmiert ? b.schmier : 0, css: s.mo.FARBEN[b.farbe].css }); if (a.geliefert >= a.n) fertigAuftrag(g, a);
}
function holBogen(g, p, still) { const s = g.s, b = s.boegen.find((q) => q.z === 'frei') ?? s.boegen.find((q) => q.z === 'faellt'); if (!b) return null; const U = b.U; U.uAn.value = U.uNass.value = U.uSchmier.value = U.uRiss.value = U.uWeh.value = U.uRoll.value = U.uSchief.value = 0; Object.assign(b, { z: 'presse', a: p.auftrag, p, t: 0, schief: 0, kraft: 0, gerade: 1, druck: 1, klebt: 0, trocken: 0, falsch: false, verschmiert: false, schmier: 0, q: 0, hopp: 0, dreh: 0 }); b.mesh.visible = true; b.mesh.scale.setScalar(1); b.mesh.quaternion.copy(s.liegt); if (!still) b.mesh.position.set(p.x + .98, .85, .3); return b; }

// --- Maus und Finger ---
function maus(g) {
  const s = g.s, c = g.ctx.canvas, hol = (e) => { const r = c.getBoundingClientRect(); s.maus.x = (e.clientX - r.left) / r.width * 2 - 1; s.maus.y = -(e.clientY - r.top) / r.height * 2 + 1; s.strahl.setFromCamera(s.maus, g.ctx.camera); };
  g.listen(c, 'pointermove', (e) => { hol(e); s.maus.da = true; });
  g.listen(c, 'pointerdown', (e) => { if (!g.running || g.ctx.paused) return; hol(e); if (e.button === 2) { wechsleFarbe(g); return; } if (e.button) return; const sw = s.schwan.z !== 'weg' && s.strahl.intersectObject(s.W.schwan.gruppe, true)[0]; if (sw) return kusch(g); const pr = s.strahl.intersectObjects(s.pressen.map((p) => p.box))[0], bl = s.strahl.intersectObjects(s.leine.filter(Boolean).map((b) => b.mesh))[0];
    if (bl && (!pr || s.strahl.ray.at(bl.distance, s.v).y - s.O.y > 1.95)) return nimm(g, s.leine.findIndex((b) => b?.mesh === bl.object)); if (!pr) return; const i = pr.object.userData.presse, p = s.pressen[i]; if (!p.frei) return; const neu = waehle(g, i), aufForm = formPunkt(g, p); if (p.z === 'farbe' && aufForm) { s.maus.malt = true; s.maus.lx = null; c.setPointerCapture?.(e.pointerId); return; } if (!neu || p.z === 'fertig') { druecke(g, true); s.maus.zieht = true; } });
  g.listen(window, 'pointerup', () => { s.maus.malt = false; if (s.maus.zieht) { s.maus.zieht = false; druecke(g, false); } });
}
/** Zeiger auf der Form? -> {x, z} in Formkoordinaten */
function formPunkt(g, p) { const s = g.s, f = p.form; f.updateWorldMatrix(true, false); s.v2.set(0, 1, 0).transformDirection(f.matrixWorld); s.eb.setFromNormalAndCoplanarPoint(s.v2, s.v.setFromMatrixPosition(f.matrixWorld)); const q = s.strahl.ray.intersectPlane(s.eb, s.v); if (!q) return null; f.worldToLocal(q); return Math.abs(q.x) < .62 && Math.abs(q.z) < .74 ? { x: klemm(q.x, -.5, .5), z: klemm(q.z, -.625, .625) } : null; }
function mausFaerben(g, dt) {
  const s = g.s, m = s.maus, p = s.pressen[s.aktiv]; if (!m.da || !g.running) return; s.strahl.setFromCamera(m, g.ctx.camera); const q = p.z === 'farbe' ? formPunkt(g, p) : null, cu = q ? 'none' : 'pointer'; if (s.cur !== cu) g.ctx.canvas.style.cursor = s.cur = cu;
  if (!q) { m.lx = null; return; } const B = s.ballen; if (m.malt || B.zeit <= 0) { B.fx = q.x; B.fz = q.z; B.breit = .1; B.zeit = Math.max(B.zeit ?? 0, .12); }
  if (!m.malt) { m.lx = null; return; } B.druck = 1; const d = m.lx == null ? .05 : Math.hypot(q.x - m.lx, q.z - m.lz); if (d > .004) { farbeDrauf(g, p, q.x - .08, q.z, Math.min(.5, d * 1.55), .25); farbeDrauf(g, p, q.x + .08, q.z, Math.min(.5, d * 1.55), .25); B.dreh += d * 5; m.weg = (m.weg ?? 0) + d; if (m.weg > .34) { m.weg = 0; g.sound('druck:tupf', { rate: .8 + g.rnd() * .3, vol: .45 }); } satt(g, p); } m.lx = q.x; m.lz = q.z;
}

// --- Ablauf an der Presse ---
function presse(g, p, dt) {
  const s = g.s, v = p.v, a = p.auftrag; p.t += dt; if (p.frei && p.tuch < 1) { p.tuch = Math.min(1, p.tuch + dt * 1.1); const k = p.tuch * p.tuch; v.tuch.position.set(k * 1.5, k * 3.4, k * .8); v.tuch.rotation.z = -k * 1.1; v.tuch.scale.set(1 - k * .5, 1 + k * .35, 1 - k * .4); if (p.tuch >= 1) v.tuch.visible = false; }
  if (a && !a.zu && g.running) { a.rest -= dt; if (a.rest < 8 && !a.warn) { a.warn = true; g.sound('bell', { vol: .5, rate: 1.4 }); a.kunde.p.face?.('staunen', 8); } if (a.rest <= 0) platzt(g, a); }
  if (p.frei && p.z === 'leer' && p.t > p.pause) auftrag(g, p); if (p.z === 'wartet' && a && a.gedruckt < a.n) { p.z = 'farbe'; p.t = 0; }
  if (p.z === 'bogen') { const w = 2.5 + Math.min(.9, s.t / 130), A = .19 * (1 - .12 * Math.min(2, p.t / 3)); p.schief = A * Math.sin(p.t * w + p.phase) + A * .33 * Math.sin(p.t * w * 2.3 + p.phase * 2); }
  if (p.z === 'fahren' && p.t > .34) { p.z = 'zug'; p.t = 0; p.kraft = 0; p.zone = .6 + .22 * g.rnd(); g.sound('clank', { vol: .45 }); s.wackel = Math.max(s.wackel, .2); if (p.vorab && p.i === s.aktiv) druecke(g, true); p.vorab = false; } // schon gedrückt: gleich ziehen
  if (p.z === 'zug') { if (p.haelt) { p.kraft += dt * (.42 + p.kraft * .95); s.knarz?.setRate?.(.8 + p.kraft * .9); if (p.kraft > p.zone + .075) s.wackel = Math.max(s.wackel, .22); if (p.kraft >= 1.06) reisst(g, p); } else p.kraft = Math.max(0, p.kraft - dt * 2.5); }
  if (p.z === 'druck' && p.t > ZIEHT) { p.z = 'fertig'; p.t = 0; g.sound('druck:fertig'); }
  if (p.z === 'fertig' && p.t > KLEBT && !p.gewarnt) { p.gewarnt = true; g.sound('squeak', { vol: .5 }); } if (p.z !== 'fertig') p.gewarnt = false; if (p.neu) { p.neu = false; s.mo.feldZeigen(p.feld); } p.U.uCol.value.set(s.mo.FARBEN[p.farbe].hex);
  // Mechanik
  const drin = p.z === 'zug' || p.z === 'druck' || p.z === 'fertig' || p.z === 'fahren', unten = p.z === 'druck' || p.z === 'fertig'; p.rein = klemm(p.rein + (drin || p.z === 'zu' ? dt / .32 : -dt / .26)); const r = p.rein * p.rein * (3 - 2 * p.rein); v.karren.position.z = .56 - 1.06 * r; v.karren.rotation.x = .3 * (1 - r); v.karren.position.y = TISCHY - .05 + .13 * (1 - r);
  const zug = p.z === 'zug' ? p.kraft : unten ? Math.max(.12, .8 - p.t * 2.2) : 0; p.zg = nah(p.zg ?? 0, zug, 22, dt); p.tief = nah(p.tief, p.z === 'zug' ? Math.min(1, p.kraft * 1.7) : unten ? 1 : 0, 16, dt); v.tiegel.position.y = 1.2 - .185 * p.tief; v.spindel.position.y = 1.28 - .185 * p.tief; v.bengel.position.y = 1.43 - .185 * p.tief; v.spindel.rotation.y = v.bengel.rotation.y = -1.25 + 1.35 * p.zg; if (p.haelt && p.kraft > p.zone + .06) v.bengel.rotation.y += Math.sin(s.t * 70) * .012;
  // Bogen auf dem Karren
  const b = p.bogen; if (b) { const m = b.mesh; v.karren.updateWorldMatrix(true, false); if (p.z === 'bogen') { const k = Math.min(1, p.t / .16), hoch = .2 + Math.sin(p.t * 3) * .015; s.v.set(0, .062 + hoch, 0); s.q.copy(v.karren.quaternion).multiply(s.dq ??= new g.THREE.Quaternion()).multiply(s.liegt); s.v.applyQuaternion(v.karren.quaternion).add(v.karren.position); s.v.x += p.x; m.position.set(p.x + .98, .85, .3).lerp(s.v, k); s.dq2 ??= new g.THREE.Quaternion(); s.dq2.setFromAxisAngle(s.v2.set(0, 0, 1), p.schief); m.quaternion.copy(s.liegt).slerp(s.q, k).multiply(s.dq2); b.U.uRoll.value = nah(b.U.uRoll.value, .35, 9, dt); m.material.emissive.setRGB(...(Math.abs(p.schief) * 57.3 < 2 ? [.1, .3, .04] : [0, 0, 0])); }
    else { s.v.set(0, .062 + .02 + .18 * (1 - klemm(p.t / .12)) * (p.z === 'fahren' ? 1 : 0), 0).applyQuaternion(v.karren.quaternion).add(v.karren.position); s.v.x += p.x; m.position.copy(s.v); s.dq2 ??= new g.THREE.Quaternion(); s.dq2.setFromAxisAngle(s.v2.set(0, 0, 1), b.schief); m.quaternion.copy(v.karren.quaternion).multiply(s.liegt).multiply(s.dq2); b.U.uRoll.value = nah(b.U.uRoll.value, 0, 14, dt); m.material.emissive.setRGB(0, 0, 0); } }
  v.bengel.visible = p.z !== 'zu';
  // Kerze: brennt mit der Frist herunter
  const kz = a && !a.zu ? klemm(a.rest / a.max) : 0; v.kerze.visible = p.frei && !!a; v.wachs.scale.y = .12 + .88 * kz; v.flamme.position.y = .26 * v.wachs.scale.y; v.flamme.scale.setScalar(1 + Math.sin(s.t * 21 + p.i) * .14 + (kz < .25 ? Math.sin(s.t * 37) * .3 : 0));
}

// --- Bögen auf der Leine und in der Luft ---
function boegen(g, dt) {
  const s = g.s; for (const b of s.boegen) { if (b.z === 'frei') continue; const m = b.mesh, U = b.U; b.t += dt; U.uT.value = s.t + (b.platz ?? 0) * 1.7;
    if (b.z === 'flug') { const k = Math.min(1, b.t / .55), e = k * k * (3 - 2 * k), x = PLATZ[b.platz], y = s.set.leineY(x); s.v.set(x, y - .4, s.set.LEINE_Z + .02); m.position.copy(b.von).lerp(s.v, e); m.position.y += Math.sin(k * Math.PI) * .55; m.position.z += Math.sin(k * Math.PI) * .5; m.quaternion.copy(b.vq).slerp(s.haengt, e); m.scale.setScalar(1 - .36 * e); U.uRoll.value = Math.sin(k * Math.PI) * .9; if (k >= 1) { b.z = 'leine'; b.t = 0; b.schwung = 1.6; U.uRoll.value = 0; g.sound('druck:klammer'); } }
    else if (b.z === 'leine') { const vor = b.trocken; b.trocken += dt / s.mo.FARBEN[b.farbe].trocken; U.uNass.value = 1 - klemm(b.trocken); b.schwung = nah(b.schwung ?? 0, .5, 1.6, dt); U.uWeh.value = b.schwung; if (vor < 1 && b.trocken >= 1) { g.sound('druck:trocken'); b.schwung = 1.3; } }
    else if (b.z === 'abflug') { const k = Math.min(1, b.t / .5), a = b.a; s.v.set(s.set.KX[a.p.i], 1.55, -2.4); m.position.copy(b.von).lerp(s.v, k * k); m.position.y += Math.sin(k * Math.PI) * .35; m.rotation.set(-k * 1.1, k * 6.28, 0); m.scale.setScalar(.64 * (1 - .55 * k)); if (k >= 1) { b.z = 'frei'; m.visible = false; } }
    else if (b.z === 'faellt') { b.hopp = (b.hopp ?? 0) - dt * 4.2; if (b.hopp < -1.1) b.hopp = -1.1; m.position.y += b.hopp * dt; m.position.x += Math.sin(b.t * 5 + b.dreh) * dt * .8; m.position.z += dt * .5; m.rotateX(dt * 1.6); m.rotateZ(b.dreh * dt * .5); U.uWeh.value = 1.4; if (m.position.y < .05 || b.t > 3) { b.z = 'frei'; m.visible = false; m.material.emissive.setRGB(0, 0, 0); } }
    else if (b.z === 'geklaut') { m.position.copy(s.W.schwan.spitze); m.position.y -= .22; m.rotation.set(0, 0, .35 + Math.sin(s.t * 9) * .12); if (s.schwan.z === 'weg') { b.z = 'frei'; m.visible = false; } } }
}

// --- Martin ---
function schwan(g, dt) {
  const s = g.s, h = s.schwan, S = s.W.schwan; h.t -= dt; const ziel = s.v; const sitzt = () => { let k = -1; for (let i = 0; i < 6; i++) if (s.leine[i]?.z === 'leine') { k = i; break; } return k; };
  if (h.z === 'weg') { h.k = Math.max(0, h.k - dt * 2.2); if (h.t < 0 && s.t > 34 && s.t < DAUER - 7) { if (sitzt() >= 0) { h.z = 'kommt'; h.t = 3.4; h.k = .001; g.sound('druck:schwan'); tipp(g, 'schwan', 'Martin! Der Schwan klaut Papier. E drücken: Kusch!', 4); } else h.t = 1.5; } }
  if (h.z === 'kommt') { const i = sitzt(); if (i < 0) { h.z = 'weg'; h.t = 6; } else { h.ziel = i; h.k = Math.min(1, h.k + dt / 2.5); if (h.k >= 1) { h.z = 'zupft'; h.t = 1.15; g.sound('druck:schwan', { rate: 1.2 }); } } }
  if (h.z === 'zupft') { const b = s.leine[h.ziel]; if (!b || b.z !== 'leine') { h.z = 'kommt'; h.k = .8; } else { b.schwung = 2.2; if (h.t < 0) { s.leine[h.ziel] = null; b.z = 'geklaut'; s.geklaut++; s.serie = 0; g.hud('serie', { de: 'Serie' }, null); const a = b.a; a.gedruckt--; g.sound('quack'); g.sound('druck:papier'); pop(g, s.v2.set(PLATZ[h.ziel], 2.2, -1), 'Geklaut! Ab ins Nest damit.', '#ff9a7a', 23, 1.5); h.z = 'weg'; h.t = g.rnd(13, 19); } } }
  if (h.z === 'scheu') { h.k = Math.max(0, h.k - dt * 3.2); if (h.k <= 0) { h.z = 'weg'; h.t = g.rnd(11, 17); } }
  const x = h.ziel != null ? PLATZ[h.ziel] : -3; ziel.set(x - .62, s.set.leineY(x) - .62, s.set.LEINE_Z + .22); S.setze(ziel, h.k * h.k * (3 - 2 * h.k), s.t); S.unten.rotation.z = -Math.PI / 2 - .3 - (h.z === 'scheu' || h.z === 'zupft' ? .3 + Math.sin(s.t * 26) * .2 : 0);
}
function kusch(g) { const s = g.s, h = s.schwan; if (h.z !== 'kommt' && h.z !== 'zupft') return; h.z = 'scheu'; g.score(25); g.sound('quack'); g.sound('druck:schwan', { rate: 1.5 }); s.W.schwan.federn(s.W.schwan.kopf.position); pop(g, s.v2.copy(s.W.schwan.kopf.position).setY(2.5), 'KUSCH! +25', '#b9f59a', 26); s.wackel = Math.max(s.wackel, .3); }

// --- Leute ---
function kunden(g, dt) {
  const s = g.s, O = s.O; for (const k of s.leute) { if (k.z === 'frei') continue; k.t += dt; let geht = 0; if (k.z === 'kommt') { const d = k.ziel - k.x; if (Math.abs(d) > .04) { k.x += Math.sign(d) * Math.min(Math.abs(d), dt * 3.6); geht = 3.6; k.h = d < 0 ? Math.PI / 2 : -Math.PI / 2; } else { k.z = 'da'; k.t = 0; k.p.play?.('idle'); k.p.lookAt?.(s.du); } }
    if (k.z === 'da') { k.h = nah(k.h, Math.PI, 8, dt); if (k.a && k.a.rest < 8 && k.t > 2.4) { k.t = 0; k.p.play?.('wave', { once: true }); } }
    if (k.z === 'froh' && k.t > 1.7 || k.z === 'sauer' && k.t > 1.3) { k.z = 'geht'; k.p.lookAt?.(null); } if (k.z === 'geht') { k.x += dt * 3.8; geht = 3.8; k.h = -Math.PI / 2; if (k.x > 5.8) { k.z = 'frei'; k.p.object3d.visible = false; k.a = null; continue; } }
    const o = k.p.object3d; o.visible = true; o.position.set(O.x + k.x, O.y + s.set.STUFE, O.z - (geht && k.z === 'geht' ? 3.15 : k.z === 'kommt' ? 3.0 : 2.75)); o.rotation.y = k.h; if (k.g !== geht) { k.g = geht; k.p.setSpeed?.(geht); if (!geht) k.p.play?.('idle'); } k.p.update(dt); }
}
function figur(g, dt) { const s = g.s, p = s.pressen[s.aktiv], o = s.du.object3d, zx = p.x - 1.2, d = zx - s.duX, l = Math.abs(d) > .05; s.duX += Math.sign(d) * Math.min(Math.abs(d), dt * 9); o.position.set(s.O.x + s.duX, s.O.y, s.O.z + (l ? 1.0 : .55)); o.rotation.y = nah(o.rotation.y, l ? (d > 0 ? -Math.PI / 2 : Math.PI / 2) : -Math.PI / 2 + .25, 14, dt); const tut = l ? 'lauf' : p.haelt ? 'press' : p.z === 'farbe' && s.ballen.zeit > 0 ? 'stir' : 'idle'; if (s.duTut !== tut) { s.duTut = tut; s.du.setSpeed?.(l ? 5 : 0); s.du.play?.(l ? 'idle' : tut, tut === 'press' ? { once: true, speed: 1.7 } : {}); } s.du.update(dt);
  const B = s.ballen, v = p.v.karren, [a, b] = s.W.ballen; B.zeit = (B.zeit ?? 0) - dt; B.druck = nah(B.druck, 0, 11, dt); const dran = p.z === 'farbe' && B.zeit > 0; v.updateWorldMatrix(true, false); for (const [q, sg] of [[a, -1], [b, 1]]) { if (dran) s.v.set(B.fx + sg * (B.breit ?? .2), .075 + .16 * (1 - B.druck), B.fz).applyQuaternion(v.quaternion).add(v.position).setX(s.v.x + p.x); else s.v.set(p.x - .86, .9 + B.druck * .06, .78 + sg * .15); if (dran) s.v.x = B.fx + sg * (B.breit ?? .2) + p.x; q.position.lerp(s.v, 1 - Math.exp(-(dran ? 32 : 13) * (dt || 1))); q.rotation.set(dran ? .3 : 0, B.dreh * sg, dran ? sg * -.22 : 0); q.scale.set(1 + B.druck * .06, 1 - B.druck * .12, 1 + B.druck * .06); }
  s.W.ballenM.color.lerp((s.kf ??= new g.THREE.Color()).set(s.mo.FARBEN[s.farbe].hex), 1 - Math.exp(-14 * (dt || 1)));
}

// --- Anzeige ---
function pop(g, o, text, farbe = '#fff', gr = 22, dauer = 1, wild) { const s = g.s, d = document.createElement('div'); d.className = 'dr-pop'; d.innerHTML = '<span></span>'; d.firstChild.textContent = text; d.style.color = farbe; d.style.fontSize = gr + 'px'; s.el.append(d); s.pops.push({ d, x: o.x, y: o.y, z: o.z, t: 0, dauer, vx: wild ? g.rnd(-1.6, 1.6) : 0, vy: wild ? g.rnd(1.4, 3) : .5, wild }); if (s.pops.length > 34) s.pops.shift().d.remove(); }
function tipp(g, id, text, sek) { const s = g.s; if (s.tipps.has(id)) return; s.tipps.add(id); s.tippEl.textContent = text; s.tippT = sek; }
function ort(g, x, y, z) { const s = g.s, c = g.ctx.canvas, v = s.v.set(s.O.x + x, s.O.y + y, s.O.z + z).project(g.ctx.camera); return [(v.x * .5 + .5) * c.clientWidth, (-v.y * .5 + .5) * c.clientHeight]; }
const setz = (e, k, v) => { if (e['_' + k] !== v) { e['_' + k] = v; if (k === 'html') e.innerHTML = v; else if (k === 'klasse') e.className = v; else e.style[k] = v; } };
function anzeige(g, dt) {
  const s = g.s, I = g.input, L = (a) => { const x = I.label(a); return typeof x === 'string' ? x : x.de; }, lang = g.ctx.canvas.clientHeight; if (s.bannerT > 0) { s.bannerT -= dt; s.tippEl.style.opacity = 0; } else if (s.tippT > 0) { s.tippEl.style.opacity = (s.tippT -= dt) > 0 ? 1 : 0; const [x, y] = ort(g, s.pressen[s.aktiv].x, 2.02, -.3); s.tippEl.style.transform = `translate(${klemm(x, 162, g.ctx.canvas.clientWidth - 162).toFixed(1)}px,${y.toFixed(1)}px) translateY(-34px)`; } const T = L('jump'), pad = I.lastDevice === 'gamepad';
  for (const p of s.pressen) { const a = p.auftrag, k = s.karten[p.i], an = p.i === s.aktiv, [x, y] = ort(g, p.x, .42, 1.3), ky = Math.min(y + 6, lang - 104), kx = klemm(x, 124, g.ctx.canvas.clientWidth - 124); k.style.transform = `translate(${kx.toFixed(1)}px,${ky.toFixed(1)}px)`; setz(k, 'opacity', a ? '1' : '0');
    if (a) { const r = klemm(a.rest / a.max); setz(k, 'klasse', `dr-karte${an ? ' an' : ''}${a.eil ? ' eil' : ''}${a.rest < 8 ? ' wackel' : ''}`); const u = k.frist; u.style.transform = `scaleX(${r.toFixed(3)})`; setz(u, 'background', r > .5 ? '#4b8a3a' : r > .25 ? '#d9912b' : '#c2351d'); setz(k.felder, 'html', Array.from({ length: a.n }, (_, i) => `<i class="${i < a.geliefert ? 'da' : i < a.gedruckt ? 'nass' : ''}"></i>`).join('')); }
    // Hinweis an der Presse
    let h = ''; const fz = p.z; if (a && fz === 'farbe') h = an ? (p.farbe !== a.farbe && p.dichte > .1 || s.farbe !== a.farbe ? `<span class="heiss" data-nur="1"><kbd>${pad ? 'LB' : 'Q'}</kbd>${s.mo.FARBEN[a.farbe].name.de} nehmen!</span>` : p.satt > .62 ? `<span class="${p.satt > .9 ? 'gut' : ''}"><kbd>${T}</kbd>Bogen holen · Farbe ${Math.round(p.satt * 100)} %</span>` : `<span data-nur="1"><kbd>${pad ? '↑' : 'W'}</kbd><kbd>${pad ? '↓' : 'S'}</kbd>färben · ${Math.round(p.satt * 100)} %</span>`) : `<span class="leise" data-nur="1">${p.satt > .4 ? `Farbe ${Math.round(p.satt * 100)} %` : 'Farbe fehlt'}</span>`;
    else if (fz === 'bogen') h = an ? `<span class="${Math.abs(p.schief) * 57.3 < 2 ? 'gut' : ''}"><kbd>${T}</kbd>gerade anlegen</span>` : '<span class="leise" data-nur="1">Bogen wackelt</span>'; else if (fz === 'zug') h = an ? (p.haelt ? '' : `<span data-nur="1"><kbd>${T}</kbd>halten: Bengel ziehen</span>`) : '<span class="leise" data-nur="1">Bengel ziehen</span>';
    else if (fz === 'druck') h = `<span class="leise" data-nur="1"><i class="dr-ring" style="background:conic-gradient(#ffd86b ${Math.round(p.t / ZIEHT * 36) * 10}deg,#fff3dc33 0)"></i>zieht ein</span>`; else if (fz === 'fertig') h = `<span class="${p.t > KLEBT ? 'heiss' : 'gut'}">${an ? `<kbd>${T}</kbd>` : ''}${p.t > KLEBT ? 'Klebt fest! Öffnen!' : 'Fertig! Öffnen'}</span>`; else if (fz === 'wartet' && a) h = '<span class="leise" data-nur="1">trocknet …</span>';
    const e = s.hin[p.i]; setz(e, 'html', h); const [hx, hy] = ort(g, p.x, drinnen(p) ? .98 : .93, drinnen(p) ? .75 : 1.32); e.style.transform = `translate(${klemm(hx, 122, g.ctx.canvas.clientWidth - 122).toFixed(1)}px,${Math.min(hy + 6, a ? ky - 9 : 1e4).toFixed(1)}px)`; setz(e, 'zIndex', an ? '3' : '1'); }
  for (let i = 0; i < 6; i++) { const b = s.leine[i], e = s.kl[i]; if (b?.z !== 'leine') { setz(e, 'display', 'none'); continue; } setz(e, 'display', 'grid'); const x = PLATZ[i], [px, py] = ort(g, x, s.set.leineY(x) + .03, s.set.LEINE_Z), r = b.trocken >= 1; e.style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px)`; setz(e, 'klasse', 'dr-kl' + (r ? ' reif' : '')); setz(e, 'background', r ? '#8fe06a' : `conic-gradient(#8fe06a ${Math.round(b.trocken * 60) * 6}deg,#ffffff55 0)`); setz(e.firstChild, 'html', r ? '✓' : '💧'); }
  const p = s.pressen[s.aktiv]; if (p.z === 'zug') { setz(s.kraftEl, 'display', 'block'); const [x, y] = ort(g, p.x, 1.62, .1); s.kraftEl.style.transform = `translate(${x.toFixed(1)}px,${(y - 20).toFixed(1)}px)`; const [u, n] = s.kraftEl.firstChild.children; setz(u, 'left', ((p.zone - .075) / 1.06 * 100).toFixed(1) + '%'); setz(u, 'width', (.15 / 1.06 * 100).toFixed(1) + '%'); n.style.left = (Math.min(1, p.kraft / 1.06) * 100).toFixed(1) + '%'; } else setz(s.kraftEl, 'display', 'none');
  const h = s.schwan, da = h.z === 'kommt' || h.z === 'zupft'; setz(s.schwanEl, 'html', da ? `<span class="heiss"><kbd>${pad ? 'X' : 'E'}</kbd>Kusch!</span>` : ''); if (da) { const q = s.W.schwan.kopf.position, [x, y] = ort(g, Math.max(-3.3, q.x), q.y + .22, q.z); s.schwanEl.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; }
  const n = s.t < AUF[2] ? 1 : s.t < AUF[0] ? 2 : 3; setz(s.farbEl, 'display', n > 1 ? 'flex' : 'none'); s.proben.forEach((e, i) => { setz(e, 'klasse', i === s.farbe ? 'an' : ''); setz(e, 'display', i < n ? '' : 'none'); });
  for (const q of s.pops) { q.t += dt; const k = q.t / q.dauer; q.x += q.vx * dt; q.y += q.vy * dt; if (q.wild) q.vy -= 5 * dt; const [x, y] = ort(g, q.x, q.y, q.z), z = q.t < .12 ? .5 + q.t / .12 * .7 : Math.max(1, 1.2 - (q.t - .12) * 2); q.d.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${z.toFixed(2)})`; q.d.style.opacity = k > .7 ? (1 - k) / .3 : 1; if (k >= 1) q.d.remove(); } s.pops = s.pops.filter((q) => q.t < q.dauer);
}
const drinnen = (p) => p.z === 'zug' || p.z === 'druck' || p.z === 'fertig' || p.z === 'fahren';

function ende(g) {
  const s = g.s, al = [...s.alben].sort((a, b) => b.q - a.q), bild = (a, u) => `<figure style="display:inline-block;margin:6px 10px;text-align:center"><img alt="" src="${s.mo.bogenBild(s.W.motive[a.motiv].bild, a)}" style="width:104px;box-shadow:0 3px 10px #0006;transform:rotate(${u ? 2.5 : -2}deg)"><figcaption style="font-size:12px;opacity:.75;margin-top:5px">${u ? 'dein mutigstes' : 'dein schönstes Blatt'}</figcaption></figure>`;
  const t = `${s.geliefert === 1 ? 'Ein Blatt' : s.geliefert + ' Blätter'} ausgeliefert, davon ${s.meister === 1 ? 'ein Meisterdruck' : (s.meister || 'keine') + ' Meisterdrucke'}.${s.best > 2 ? ` Längste Serie: ${s.best}.` : ''}${s.geklaut ? ` Martin baut aus ${s.geklaut === 1 ? 'einem Plakat' : s.geklaut + ' Plakaten'} ein Nest.` : ''}${s.verpasst ? ` ${s.verpasst === 1 ? 'Ein Kunde schreibt' : s.verpasst + ' Kunden schreiben'} jetzt mit Kreide.` : ''}`;
  g.finish(g.points ?? 0, { text: { de: t + (al.length ? `<br>${bild(al[0])}${al.length > 1 && al.at(-1).q < .75 ? bild(al.at(-1), 1) : ''}` : '') } });
}

// --- eigene Töne (WebAudio) ---
function toene(ctx) {
  const A = ctx.audio, reg = (n, f) => A.register?.('druck:' + n, f), rausch = (ac, d) => { const b = ac.createBuffer(1, ac.sampleRate * d, ac.sampleRate), x = b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; const q = ac.createBufferSource(); q.buffer = b; return q; };
  const stoss = (ac, out, o, d, f, typ, laut, f2) => { const t = ac.currentTime, q = rausch(ac, d), b = ac.createBiquadFilter(), v = ac.createGain(), r = o?.rate ?? 1; b.type = typ; b.frequency.setValueAtTime(f * r, t); b.frequency.exponentialRampToValueAtTime((f2 ?? f) * r, t + d); b.Q.value = 1.1; v.gain.setValueAtTime(laut, t); v.gain.exponentialRampToValueAtTime(.001, t + d); q.connect(b).connect(v).connect(out); q.start(); return { stop() { try { q.stop(); } catch { /* schon aus */ } } }; };
  const ton = (ac, out, o, typ, a, b, d, laut, ab = 0) => { const t = ac.currentTime + ab, q = ac.createOscillator(), v = ac.createGain(), r = o?.rate ?? 1; q.type = typ; q.frequency.setValueAtTime(a * r, t); q.frequency.exponentialRampToValueAtTime(b * r, t + d); v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(laut, t + .012); v.gain.exponentialRampToValueAtTime(.001, t + d); q.connect(v).connect(out); q.start(t); q.stop(t + d + .02); return { stop() { try { q.stop(); } catch { /* schon aus */ } } }; };
  reg('tupf', (ac, out, o) => { ton(ac, out, o, 'sine', 170, 70, .1, .5); return stoss(ac, out, o, .11, 900, 'lowpass', .6, 250); }); reg('tock', (ac, out, o) => ton(ac, out, o, 'triangle', 240, 150, .07, .35)); reg('platsch', (ac, out, o) => { ton(ac, out, o, 'sine', 320, 760, .13, .3); return stoss(ac, out, o, .2, 700, 'bandpass', .7, 1500); });
  reg('papier', (ac, out, o) => { stoss(ac, out, o, .09, 3200, 'bandpass', .5, 5200); return stoss(ac, out, o, .24, 2200, 'highpass', .22, 5000); }); reg('riss', (ac, out, o) => { for (let i = 0; i < 6; i++) setTimeout(() => stoss(ac, out, o, .06, 2600 + i * 300, 'bandpass', .8), i * 38); return stoss(ac, out, o, .3, 1800, 'highpass', .4, 4200); });
  reg('schmier', (ac, out, o) => { ton(ac, out, o, 'sawtooth', 260, 95, .3, .12); return stoss(ac, out, o, .3, 500, 'bandpass', .8, 180); }); reg('rumms', (ac, out, o) => { ton(ac, out, o, 'sine', 130, 42, .32, .9); return stoss(ac, out, o, .14, 420, 'lowpass', .8, 90); }); reg('klammer', (ac, out, o) => ton(ac, out, o, 'square', 1500, 900, .03, .12)); reg('fertig', (ac, out, o) => { ton(ac, out, o, 'triangle', 660, 660, .12, .3); return ton(ac, out, o, 'triangle', 990, 990, .22, .3, .11); });
  reg('trocken', (ac, out, o) => ton(ac, out, o, 'sine', 1180, 1560, .16, .22)); reg('tuch', (ac, out, o) => stoss(ac, out, o, .7, 300, 'bandpass', 1, 1900)); reg('schwan', (ac, out, o) => { ton(ac, out, o, 'sawtooth', 300, 420, .16, .22); return ton(ac, out, o, 'sawtooth', 390, 240, .3, .26, .17); });
  reg('knarz', (ac, out, o) => { const q = ac.createOscillator(), f = ac.createBiquadFilter(), v = ac.createGain(), m = ac.createOscillator(), mg = ac.createGain(); q.type = 'sawtooth'; q.frequency.value = 46; m.type = 'square'; m.frequency.value = 13; mg.gain.value = 16; m.connect(mg).connect(q.frequency); f.type = 'bandpass'; f.frequency.value = 620; f.Q.value = 5; v.gain.value = .5; q.connect(f).connect(v).connect(out); q.start(); m.start(); q.frequency.linearRampToValueAtTime(120, ac.currentTime + 1.4); f.frequency.linearRampToValueAtTime(1500, ac.currentTime + 1.4); q.stop(ac.currentTime + 3); m.stop(ac.currentTime + 3); return { stop() { try { q.stop(); m.stop(); } catch { /* schon aus */ } }, setRate() {} }; });
}
