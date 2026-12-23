// Torwandschießen beim Sommerfest im Arthur-Lambert-Stadion: drei unten, drei oben, dann Elbwind, Platzwart Horst (mäht mit angehängter Torwand), Pappkeeper und der Goldene Schuss.
// Idee: Der Ball fliegt dahin, wo der Wisch endet, und genau so krumm, wie man wischt. Entscheidung pro Schuss: sofort und gerade, oder warten, vorhalten, außen herum.
import { TW, Flug, loese, ziel } from '../lib/torwand-physik.js';
import { Schnipsel, Dunst, Rufe, Publikum, fussballhaut, klemm, misch, weich, ziehe } from '../lib/torwand-effekte.js';
import { wand, pappkeeper, maeher, schwan, platz, windsack } from '../lib/torwand-kulisse.js';

const ORT = { x: 132, z: 236, h: .165 }, CH = Math.cos(ORT.h), SH = Math.sin(ORT.h);
const welt = (x, z) => [ORT.x + CH * x + SH * z, ORT.z - SH * x + CH * z];
const GUT = [.64, .92], UHR = 9;
const RUNDEN = [
  { id: 'unten', n: 3, titel: 'Drei unten', satz: 'Unten rechts. Ins Fass.', loch: 'unten', zittern: .024 },
  { id: 'oben', n: 3, titel: 'Drei oben', satz: 'Oben links. In die Turmuhr.', loch: 'oben', zittern: .036 },
  { id: 'wind', n: 2, titel: 'Elbwind', satz: 'Freie Lochwahl. Halt gegen den Wind.', wind: [2.6, 4.8], zittern: .045 },
  { id: 'horst', n: 3, titel: 'Horst mäht', satz: 'Er hat vergessen, die Torwand abzuhängen.', wand: { a: 1.05, w: .95 }, zittern: .045 },
  { id: 'pappe', n: 3, titel: 'Der Pappkeeper', satz: 'Karton-Karl hält alles. Schieß außen herum.', keeper: { a: 1, w: 1.15 }, wind: [0, 1.6], zittern: .055 },
  { id: 'gold', n: 1, titel: 'Der Goldene Schuss', satz: 'Alles auf einmal. Zählt dreifach.', wand: { a: .85, w: .9 }, keeper: { a: .95, w: 1.3 }, wind: [1.5, 3], mal: 3, zittern: .062 },
];
const WORTE = {
  start: ['Willkommen im Arthur-Lambert-Stadion! Der Rasen ist kurz, die Schlange am Grill lang.', 'Sommerfest beim SV Elbside! Wer trifft, bekommt Ruhm. Wurst kostet extra.'],
  treffer: ['Drin! Reingenagelt wie eine These.', 'Tor! Also Loch. Loch!', 'Der sitzt wie Käthes Dutt.', 'Sauber. Da applaudiert sogar die Bratwurst.', 'Treffer! In der Kreisliga würden sie dich jetzt schon duzen.', 'Rein damit! Der Kassenwart weint vor Glück.'],
  sauber: ['Ohne Anklopfen. Unhöflich gut.', 'Der hat den Rand nicht mal gegrüßt.', 'So glatt wie die Elbe um fünf Uhr früh.'],
  effet: ['Mit Effet! Der Ball hat unterwegs noch Brötchen geholt.', 'Was für ein Bogen! Der kam über Dessau.', 'Um die Ecke gedacht. Sehr reformatorisch.'],
  klapper: ['Rand, Rand, Rand, drin! Mein Herz.', 'Geklappert, gewackelt, gezählt!'],
  rand: ['Rand! Das hat man bis Piesteritz gehört.', 'Ooooh. Der wollte rein, durfte aber nicht.', 'Um Haaresbreite. Und Haare haben wir hier wenige.'],
  wand: ['Wand. Auch schön, aber zählt nicht.', 'Das Loch ist das Runde ohne Holz.', 'Volltreffer, nur halt daneben.', 'Die Wand steht noch. Danke der Nachfrage.'],
  vorbei: ['Weg ist er. Der Schwan sagt danke.', 'Der Ball liegt jetzt in einem Kleingarten. Dort gelten andere Gesetze.', 'Drüber! Horst, haben wir noch Bälle?', 'Das war ein Freistoß für die Elbe.'],
  lasch: ['Der Ball ist unterwegs eingeschlafen.', 'Ein bisschen mehr Anlauf, sonst wird das ein Rückpass.', 'Kullerball. Die Ameisen gehen beiseite.'],
  karton: ['Gehalten! Von einem Umzugskarton!', 'Karl steht. Karl steht immer.', 'Der Pappkeeper pariert und verzieht keine Miene.'],
  falsch: ['Schönes Loch. Falsches Loch.', 'Drin! Nur leider im falschen Stockwerk.'],
  pfiff: ['Zu lange überlegt. In der Zeit hat Luther ein halbes Testament übersetzt.', 'Pfiff! Hier wird geschossen, nicht meditiert.'],
  serie: ['{n} in Folge! Holt mehr Stühle!', 'Serie {n}! Das ist nicht mehr normal, das ist Bezirksliga.'],
  horst: 'Horst! HORST! Die Wand hängt noch dran!', karl: 'Und jetzt im Tor: Karl. Zwölf Kilo Wellpappe, null Nerven.', wind: 'Achtung, Wind von der Elbe. Der Windsack lügt nicht.', gold: 'Ein Schuss noch. Goldener Ball. Selbst der Grill hält den Atem an.',
  goldRein: 'GOLD! GOLD! Der Schwan tanzt, Horst weint, ich kündige!', goldRaus: 'Vorbei der Goldene. Trinken wir trotzdem einen.',
};
const SITZ = .37, TEMPO = (p) => TW.V * (.71 + .37 * p);

export default {
  id: 'torwand', cat: 'sport', name: { de: 'Torwandschießen' }, desc: { de: 'Drei unten, drei oben, wie im Fernsehen. Danach kommen Wind, ein mähender Platzwart und ein Torwart aus Pappe.' },
  how: [{ keys: 'Maus', de: 'Am Ball drücken, zum Loch wischen, loslassen. Krumm gewischt fliegt krumm.' }, { keys: '← ↑ ↓ →', de: 'Zielen, mit Q und E Effet geben' }, { keys: 'Leertaste', de: 'Halten = Anlauf, im grünen Bereich loslassen' }],
  place: { x: +welt(.9, 3.4)[0].toFixed(2), z: +welt(.9, 3.4)[1].toFixed(2), heading: ORT.h }, radius: 3.2,
  score: { unit: { de: 'Punkte' }, better: 'high', medals: [1500, 2500, 3100] }, hour: 15.6, weather: 'clear',

  async load(g) {
    const { THREE } = g, s = g.s, weg = s.weg = []; s.merk = {}; const frei = g.ctx.furniture?.clear?.(...welt(0, -3), 11); if (frei) g.off.push(frei); let y0 = -1e9; for (let x = -2; x <= 2; x += 1) for (let z = -9.5; z <= 1.6; z += 1) y0 = Math.max(y0, g.y(...welt(x, z))); s.y0 = y0 += .025;
    const feld = s.feld = new THREE.Group(); feld.position.set(ORT.x, y0, ORT.z); feld.rotation.y = ORT.h; g.add(feld); const hoehe = s.hoehe = (x, z) => g.y(...welt(x, z)) - y0;
    feld.add(platz(weg, hoehe).root); const W = s.W = wand(weg); W.root.position.z = -TW.D; feld.add(W.root); const K = s.K = pappkeeper(weg); K.root.position.set(3.2, 0, TW.kz); K.kipp.rotation.x = -Math.PI / 2; K.root.visible = false; feld.add(K.root);
    const M = s.M = maeher(weg); s.mx = 7.6; M.root.position.set(s.mx, hoehe(5, -7), -7.05); feld.add(M.root); const S = s.S = schwan(weg); S.root.position.set(-3, hoehe(-3, -5), -5.2); S.root.rotation.y = -2; feld.add(S.root); const sack = s.sack = windsack(weg); sack.root.position.set(3.1, hoehe(3.1, -5.4), -5.6); feld.add(sack.root); s.wind = s.windZ = 0; sack.setze(0, 0);
    // Bälle: einer im Spiel, der Rest liegt im Netz
    const haut = fussballhaut(), bm = new THREE.MeshStandardMaterial({ map: haut, roughness: .5 }), gold = new THREE.MeshStandardMaterial({ map: fussballhaut(['#e8bb4c', '#9a6a1c', '#6d4a14'], 256), roughness: .28, metalness: .75, emissive: '#5a3a08', emissiveIntensity: .5 }); weg.push(haut, bm, gold.map, gold); s.bm = bm; s.gold = gold; s.ball = new THREE.Mesh(new THREE.SphereGeometry(TW.r, 36, 24), bm); s.ball.castShadow = true; feld.add(s.ball);
    const liegt = new THREE.InstancedMesh(new THREE.SphereGeometry(TW.r, 20, 14), bm, 9), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(); weg.push(liegt); [[2.5, .1], [2.72, .16], [2.6, -.1], [2.84, -.04], [2.5, .34], [2.75, .4], [2.95, .2], [2.65, .13, 1], [2.78, .3, 1]].forEach(([x, z, o], i) => liegt.setMatrixAt(i, m4.compose(new THREE.Vector3(x, hoehe(x, z) + TW.r + (o ? .17 : 0), z), q.setFromEuler(new THREE.Euler(i * 2.1, i * 1.3, i)), new THREE.Vector3(1, 1, 1)))); liegt.castShadow = true; liegt.frustumCulled = false; feld.add(liegt);
    // Fadenkreuz, Flugvorschau
    const km = new THREE.MeshBasicMaterial({ color: '#fff7d8', transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }); weg.push(km); s.kreuz = new THREE.Group(); for (const [a, b] of [[.1, .118], [.012, .026]]) s.kreuz.add(new THREE.Mesh(new THREE.RingGeometry(a === .012 ? 0 : a, b, 40), km)); for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(.075, .014), km); p.position.set(Math.cos(i * Math.PI / 2) * .155, Math.sin(i * Math.PI / 2) * .155, 0); p.rotation.z = i * Math.PI / 2; s.kreuz.add(p); } s.kreuz.renderOrder = 9; s.kreuz.children.forEach((c) => { c.renderOrder = 9; }); s.kreuz.visible = false; feld.add(s.kreuz); s.kmat = km;
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * 18), 3)); s.spur = new THREE.InstancedMesh(new THREE.SphereGeometry(.028, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff7d8', transparent: true, opacity: .75, depthWrite: false, toneMapped: false }), 16); pg.dispose(); weg.push(s.spur, s.spur.material); s.spur.frustumCulled = false; s.spur.visible = false; feld.add(s.spur);
    s.konf = new Schnipsel(320); s.konf.boden = .01; feld.add(s.konf.mesh); s.dunst = new Dunst(420); feld.add(s.dunst.mesh); weg.push({ dispose: () => { s.konf.weg(); s.dunst.weg(); } });
    // Leute
    const L = []; for (const [x, z] of [[-4.5, -1.9], [-4.9, -2.7], [-4.7, -3.6], [-5.1, -4.4], [-4.9, -5.3], [-5.4, -6.1], [-5.2, -7], [-5.9, -7.5], [-5.6, -3.1], [-5.9, -5], [-6.1, -2.2], [-6.4, -6.4], [5.5, -.8], [5.9, -1.6], [5.8, -2.6], [6.2, -3.4], [6.1, -4.3], [6.7, -1.1], [6.8, -2.3], [6.9, -4.6], [7.2, -3.3]]) { const [X, Z] = [x + (g.rnd() - .5) * .3, z + (g.rnd() - .5) * .3]; L.push({ x: X, y: hoehe(X, Z), z: Z, h: Math.atan2(X, Z + 4.5) + (g.rnd() - .5) * .5, g: g.rnd() < .22 ? .68 + g.rnd() * .1 : .93 + g.rnd() * .13 }); } s.leute = new Publikum(L, 31); feld.add(s.leute.root); weg.push({ dispose: () => s.leute.weg() });
    const fig = (o, x, z, h, anim, y = null) => { const p = g.person(o), [X, Z] = welt(x, z); p.object3d.position.set(X, y == null ? g.y(X, Z) : y, Z); p.object3d.rotation.y = ORT.h + h; p.play(anim); return p; };
    s.ich = fig({ seed: 1, outfit: 'sport', color: '#b8443a' }, -1.3, 2.4, -.5, 'idle'); s.manni = fig({ seed: 71, outfit: 'anzug' }, -4.35, .75, -1.05, 'talk'); s.kaethe = fig({ seed: 11, outfit: 'oma', female: true }, -4.6, 2.5, -.95, 'idle'); s.horst = fig({ seed: 58, outfit: 'arbeiter', hat: 'stroh' }, 0, 0, -Math.PI / 2, 'drive'); s.horst.play('drive', { wheelY: .57, wheelZ: -.34, wheelR: .14 }); s.kind = fig({ seed: 93, outfit: 'kind', height: 1.25 }, 3.2, .75, .85, 'idle'); g.ctx.player.setVisible(false);
    const mk = new THREE.Mesh(new THREE.SphereGeometry(.045, 10, 8), new THREE.MeshStandardMaterial({ color: '#22252a', roughness: .6 })); weg.push(mk.material); s.manni.hold?.(mk, 'right');
    s.rufe = new Rufe(g, 'tw'); s.ui = g.html(`<style>
.tw-oben{position:absolute;top:84px;left:50%;transform:translateX(-50%);display:grid;gap:7px;justify-items:center}.tw-tafel{position:relative;display:flex;gap:10px;align-items:flex-end;padding:9px 14px 10px;border-radius:12px;background:rgba(20,28,32,.62);backdrop-filter:blur(5px);font-size:11px;letter-spacing:.03em}
.tw-r{display:grid;gap:5px;justify-items:center;opacity:.5;transition:opacity .3s}.tw-r.an{opacity:1}.tw-r span{color:#f3ead2;font-weight:600}.tw-r div{display:flex;gap:4px}.tw-r i{width:13px;height:13px;border-radius:50%;background:rgba(255,255,255,.14);box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.4);transition:transform .25s}.tw-r i.ja{background:#6fbf5a;box-shadow:none;transform:scale(1.12)}.tw-r i.nein{background:#cf4a3c;box-shadow:none}.tw-r i.jetzt{box-shadow:inset 0 0 0 2.5px #ffd65a}
.tw-uhr{position:absolute;left:14px;right:14px;bottom:3px;height:3px;border-radius:2px;background:rgba(255,255,255,.12);overflow:hidden}.tw-uhr b{display:block;height:100%;background:#ffd65a;transform-origin:0 50%}
.tw-wind{display:flex;align-items:center;gap:9px;padding:5px 13px;border-radius:99px;background:rgba(20,28,32,.62);color:#dff1f4;font-weight:700;font-size:14px;transition:opacity .3s}.tw-wind svg{height:17px;overflow:visible}
.tw-kraft{position:absolute;left:50%;bottom:max(126px,15vh);width:min(330px,70vw);transform:translateX(-50%);transition:opacity .2s}.tw-kraft div{position:relative;height:15px;border-radius:8px;background:rgba(20,28,32,.66);overflow:hidden;box-shadow:0 0 0 2px rgba(255,255,255,.18)}.tw-kraft em{position:absolute;top:0;bottom:0;left:${GUT[0] / 1.25 * 100}%;width:${(GUT[1] - GUT[0]) / 1.25 * 100}%;background:#5da54c}.tw-kraft b{position:absolute;top:0;bottom:0;left:0;background:linear-gradient(90deg,#f4efe0,#ffd65a);opacity:.85;border-right:3px solid #fff}.tw-kraft u{display:flex;justify-content:space-between;text-decoration:none;font-size:11px;font-weight:600;margin-top:4px;color:#f3ead2;text-shadow:0 1px 3px #000a}
.tw-tipp{order:3;padding:7px 15px;border-radius:9px;background:rgba(20,28,32,.66);color:#f6efdc;font-size:14px;white-space:nowrap;transition:opacity .3s;max-width:94vw;overflow:hidden;text-overflow:ellipsis}
.tw-linie{position:absolute;inset:0;width:100%;height:100%}</style>
<svg class="tw-linie"><polyline fill="none" stroke="#fff7d8" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/></svg>
<div class="tw-oben"><div class="tw-tafel">${RUNDEN.map((r) => `<div class="tw-r"><span>${{ unten: 'Unten', oben: 'Oben', wind: 'Wind', horst: 'Horst', pappe: 'Pappe', gold: 'Gold' }[r.id]}</span><div>${'<i></i>'.repeat(r.n)}</div></div>`).join('')}<div class="tw-uhr"><b></b></div></div>
<div class="tw-wind"><svg viewBox="-40 -9 80 18"><path fill="#bfe6ee"/></svg><span></span></div>
<div class="tw-tipp"></div></div>
<div class="tw-kraft"><div><em></em><b></b></div><u><span>lasch</span><span>Wumms</span></u></div>`);
    const $ = (q) => s.ui.querySelector(q); s.el = { linie: $('polyline'), tafel: [...s.ui.querySelectorAll('.tw-r')], uhr: $('.tw-uhr b'), wind: $('.tw-wind'), pfeil: $('.tw-wind path'), wtext: $('.tw-wind span'), kraft: $('.tw-kraft'), balken: $('.tw-kraft b'), tipp: $('.tw-tipp') }; s.el.kraft.style.opacity = s.el.wind.style.opacity = 0;
    // Zustand
    Object.assign(s, { phase: 'vor', t: 0, r: -1, i: 0, wa: 0, wA: 0, ka: 0, kA: 0, wphi: 0, kphi: 0, wx: 0, kx: 0, serie: 0, treffer: 0, beste: 0, ziel: { x: 0, y: 1.05 }, zv: { x: 0, y: 0 }, c: 0, p: 0, lauf: 0, wackel: 0, wippe: 0, wippeV: 0, kw: 0, kwV: 0, netz: { unten: 0, oben: 0 }, modus: 'wisch', tipps: 3, ergebnisse: [], zeitlupe: 1, fov: 33, stand: 0 });
    s.kam = { p: new THREE.Vector3(1.6, 2.4, 9), l: new THREE.Vector3(0, .5, -7) }; s.v1 = new THREE.Vector3(); s.v2 = new THREE.Vector3(); s.strahl = new THREE.Raycaster(); s.dreh = new THREE.Quaternion(); s.achse = new THREE.Vector3(); this.zeiger(g); g.camera((c, dt) => this.kamera(g, c, dt)); this.ballHin(g, true); this.figuren(g, 0);
  },

  start(g) { g.ctx.audio.music('festival'); g.s.menge = g.loop('crowd', { vol: .22 }); g.score(0); this.sag(g, ziehe(WORTE.start, g.s.merk), 3200); this.runde(g, 0); },
  stop(g) { const s = g.s; g.ctx.audio.music(null); g.ctx.player.setVisible(true); s.motor?.stop?.(); for (const w of s.weg ?? []) try { w.dispose(); } catch { /* egal */ } },

  // --- Ablauf ---
  sag(g, text, ms = 2600, v) { const s = g.s; if (v) for (const k in v) text = text.replace(`{${k}}`, v[k]); s.satz = text; g.ctx.ui.subtitle?.({ de: 'Manni am Mikro' }, { de: text }, ms); s.manni.play('talk'); s.redet = ms / 1000; },
  runde(g, r) {
    const s = g.s, R = RUNDEN[r]; s.r = r; s.i = 0; s.R = R; s.phase = 'umbau'; s.t = 0; s.umbauT = r ? 1.75 : 1.1; g.ctx.ui.banner({ de: R.titel }, { de: R.satz }, { big: R.id === 'gold', ms: 1700 }); s.el.tafel.forEach((e, i) => e.classList.toggle('an', i === r));
    if (r) g.sound('whistle', { vol: .5 }); if (R.id === 'horst') { this.sag(g, WORTE.horst); s.horstDa = true; s.motor = g.ctx.audio.engine('traktor'); s.motor?.setVolume?.(.3); s.piep = 1.4; } if (R.id === 'pappe') this.sag(g, WORTE.karl); if (R.id === 'wind') this.sag(g, WORTE.wind); if (R.id === 'gold') { this.sag(g, WORTE.gold, 3200); g.ctx.audio.music('tense'); s.menge?.setVolume?.(.4); }
    if (R.keeper && !s.K.root.visible) { s.K.root.visible = true; g.sound('boing', { vol: .6 }); g.sound('card', { vol: .6 }); } if (R.id === 'gold') g.sound('drumroll', { vol: .5 }); this.ballHin(g, !r); this.wetter(g);
  },
  wetter(g) { const s = g.s, w = s.R.wind; let v = 0; if (w) { v = misch(w[0], w[1], g.rnd()) * (g.rnd() < .5 ? -1 : 1); if (Math.sign(v) === Math.sign(s.windZ) && g.rnd() < .6) v = -v; } s.windZ = v; const e = s.el; e.wind.style.opacity = Math.abs(v) > .4 ? 1 : 0; const l = 9 + Math.abs(v) * 5; e.pfeil.setAttribute('d', `M${-l} -3H${l - 9}V-9L${l} 0L${l - 9} 9V3H${-l}Z`); e.pfeil.setAttribute('transform', v < 0 ? 'scale(-1 1)' : ''); e.wtext.textContent = `Wind ${Math.abs(v).toFixed(0)}`; if (Math.abs(v) > .4) g.sound('wind', { vol: .25 + Math.abs(v) * .06 }); },
  ballHin(g, sofort) { const s = g.s; s.ball.material = s.R?.id === 'gold' ? s.gold : s.bm; s.rollt = sofort ? 1 : 0; s.f = null; s.p = 0; s.c = 0; s.lauf = 0; s.schuss = null; s.ziel.x = 0; s.ziel.y = 1.05; s.zv.x = s.zv.y = 0; if (sofort) s.ball.position.set(0, TW.r, 0); else { s.kind.play('kick', { once: true }); g.sound('ball', { vol: .35 }); } },
  bereit(g) { const s = g.s; s.phase = 'bereit'; s.t = 0; s.erg = null; s.uhr = UHR; this.punkte(g); },
  punkte(g) { const s = g.s; let k = 0; s.el.tafel.forEach((e, r) => [...e.querySelectorAll('i')].forEach((p, i) => { const x = s.ergebnisse[k++]; p.className = x == null ? (r === s.r && i === s.i && s.phase !== 'ende' ? 'jetzt' : '') : x ? 'ja' : 'nein'; })); g.hud('serie', { de: 'Serie' }, s.serie ? `${s.serie}${this.faktor(s.serie + 1) > 1 ? ' · ×' + this.faktor(s.serie + 1) : ''}` : null); },
  faktor: (n) => n >= 7 ? 3 : n >= 4 ? 2 : 1,

  // --- Eingabe ---
  /** Bildpunkt -> Stelle auf der Wandebene (Feldmaß) */
  aufWand(g, x, y) { const s = g.s, r = s.strahl; r.setFromCamera({ x: x / innerWidth * 2 - 1, y: 1 - y / innerHeight * 2 }, g.ctx.camera); const o = s.feld.worldToLocal(s.v1.copy(r.ray.origin)), d = s.v2.copy(r.ray.direction).applyQuaternion(s.dreh.copy(s.feld.quaternion).invert()); if (d.z > -.01) return null; const t = (-TW.D - o.z) / d.z; return { x: o.x + d.x * t, y: o.y + d.y * t }; },
  zeiger(g) {
    const s = g.s, frei = (e) => g.running && !g.ctx.paused && !g.ctx.ui.isOpen?.() && !e.target?.closest?.('button,input,a,.mg-card'), P = (e) => ({ x: e.clientX, y: e.clientY, t: performance.now() });
    g.listen(window, 'pointerdown', (e) => { if (!frei(e) || e.button > 0 || s.phase !== 'bereit' || s.wisch) return; s.modus = 'wisch'; s.wisch = { id: e.pointerId, l: [P(e)] }; s.phase = 'wisch'; g.sound('step', { vol: .4 }); }, true);
    g.listen(window, 'pointermove', (e) => { const w = s.wisch; if (!w || e.pointerId !== w.id) return; for (const q of e.getCoalescedEvents?.() ?? [e]) w.l.push(P(q)); if (w.l.length > 400) w.l.splice(1, 1); }, true);
    const los = (e) => { const w = s.wisch; if (!w || e.pointerId !== w.id) return; s.wisch = null; if (s.phase !== 'wisch') return; w.l.push(P(e)); this.wische(g, w.l); }; g.listen(window, 'pointerup', los, true); g.listen(window, 'pointercancel', los, true);
  },
  /** Wischweg auswerten: Ende = Ziel, Tempo = Kraft, Bauch = Effet */
  wische(g, l) {
    const s = g.s, a = l[0], b = l[l.length - 1], sx = b.x - a.x, sy = b.y - a.y, L = Math.hypot(sx, sy), H = innerHeight; if (L < H * .09 || sy > -H * .03) { s.phase = 'bereit'; s.lauf = 0; this.tipp(g, sy > H * .03 ? 'Andersrum: nach vorn wischen, Richtung Torwand' : 'Länger wischen, bis aufs Loch', 2.2); return; }
    let weg = 0, i = l.length - 1; while (i > 0 && b.t - l[i].t < 130) { weg += Math.hypot(l[i].x - l[i - 1].x, l[i].y - l[i - 1].y); i--; } const v = weg / H / Math.max(.016, (b.t - l[i].t) / 1000), p = klemm(.79 + .2 * Math.log2(Math.max(.05, v) / 1.7), .25, 1.22);
    let bauch = 0; for (const q of l) { const h = ((q.x - a.x) * -sy + (q.y - a.y) * sx) / L; if (Math.abs(h) > Math.abs(bauch)) bauch = h; } const c = klemm(bauch / L * 4.2, -1, 1), z = this.aufWand(g, b.x, b.y); if (!z) { s.phase = 'bereit'; return; } this.abschuss(g, z, p, Math.abs(c) < .09 ? 0 : c);
  },
  tipp(g, text, sek = 3) { const s = g.s; s.el.tipp.textContent = text; s.tippT = sek; },

  // --- Schuss ---
  wandX(s, t) { return s.wa * Math.sin(s.wphi + (s.wW ?? 0) * t); }, wandV(s, t) { return s.wa * (s.wW ?? 0) * Math.cos(s.wphi + (s.wW ?? 0) * t); },
  keepX(s, t) { return s.ka * Math.sin(s.kphi + (s.kW ?? 0) * t); }, keepV(s, t) { return s.ka * (s.kW ?? 0) * Math.cos(s.kphi + (s.kW ?? 0) * t); },
  abschuss(g, z, p, c) { const s = g.s; s.phase = 'schuss'; s.t = 0; s.schuss = { x: klemm(z.x, -4, 4), y: klemm(z.y, -.4, 4.2), p, c }; s.el.balken.style.width = `${Math.min(1.25, p) / 1.25 * 100}%`; s.el.kraft.style.opacity = 1; s.ich.play('kick', { once: true, speed: 2.5, fade: .05 }); s.lauf0 = s.lauf; },
  feuer(g) {
    const s = g.s, q = s.schuss, R = s.R, tempo = TEMPO(q.p); let x = q.x, y = q.y; const roh = loese(x, Math.max(.2, y), tempo, q.c, 0), an = ziel(roh.v, q.c, s.wind) ?? { x, y, t: .6 }; x += an.x - q.x; const T = an.t, neben = q.p < GUT[0] ? -(GUT[0] - q.p) * 2.6 : q.p > GUT[1] ? (q.p - GUT[1]) * 5.2 : 0; y += neben; // zu lasch = zu tief, zu viel = zu hoch
    const wx = this.wandX(s, T), hilfe = s.modus === 'wisch' ? .88 : .85; let best = null; for (const L of R.loch ? [R.loch] : ['unten', 'oben']) { const dx = x - wx - TW[L].x, dy = y - TW[L].y, d = Math.hypot(dx, dy); if (d < .52 && (!best || d < best.d)) best = { L, d, dx, dy }; } if (best) { x = wx + TW[best.L].x + best.dx * hilfe; y = TW[best.L].y + best.dy * hilfe; } // leichte Zielhilfe
    const v = loese(x, y, tempo, q.c, s.wind).v; s.f = new Flug(v, q.c, s.wind); s.phase = 'flug'; s.t = 0; s.erg = null; s.kontakt = 0; s.wphi0 = s.wphi; s.kphi0 = s.kphi; s.umfeld = { wand: (t) => ({ x: s.wa * Math.sin(s.wphi0 + s.wW * t), v: s.wa * s.wW * Math.cos(s.wphi0 + s.wW * t) }), keeper: (t) => s.kDa ? { x: s.ka * Math.sin(s.kphi0 + s.kW * t), v: s.ka * s.kW * Math.cos(s.kphi0 + s.kW * t) } : null };
    g.sound('ball', { vol: .9, rate: .85 + q.p * .25 }); g.sound('hit', { vol: .35 + q.p * .3, rate: 1.1 }); if (Math.abs(q.c) > .3 || q.p > GUT[1]) g.sound('whoosh', { vol: .5 }); s.wackel = Math.max(s.wackel, .12 + q.p * .12); s.konf.wurf(0, .05, .05, { n: 14, farben: ['#5f8f45', '#3f6b2f', '#83ab58'], tempo: 1.6, hoch: 2.1, groesse: .035, leben: .8, g: 7, dir: [0, -1.4] });
  },
  /** art: treffer | falsch | rand | wand | vorbei | lasch | karton | pfiff */
  ergebnis(g, art, loch) {
    const s = g.s; if (s.erg) return; s.erg = art; s.phase = 'ergebnis'; s.t = 0; const R = s.R, f = s.f, gold = R.id === 'gold', q = s.schuss; s.ergebnisse.push(art === 'treffer'); let warte = 1.15;
    if (art === 'treffer') {
      s.serie++; s.treffer++; s.beste = Math.max(s.beste, s.serie); const m = this.faktor(s.serie), sauber = f.rand === 0, effet = Math.abs(q.c) > .42, basis = 100 + (loch === 'oben' && !R.loch ? 50 : 0) + (sauber ? 50 : 0) + (effet ? 50 : 0), n = basis * m * (R.mal ?? 1), L = TW[loch], X = s.wx + L.x; g.score(n);
      s.rufe.neu(...this.w3(s, X, L.y + .25, -TW.D + .2), `+${n}`, { px: gold ? 62 : 44, farbe: '#ffd65a', leben: 1.5, hoch: .55 }); const zus = [sauber && 'Sauber', effet && 'Effet', loch === 'oben' && !R.loch && 'Oben', m > 1 && `Serie ×${m}`, gold && 'Gold ×3'].filter(Boolean).join(' · '); if (zus) s.rufe.neu(...this.w3(s, X, L.y - .28, -TW.D + .2), zus, { px: 21, leben: 1.5, hoch: .3 });
      g.sound('cheer', { vol: .75 }); g.sound(m > 1 ? 'chime' : 'coin', { vol: .7, rate: 1 + Math.min(8, s.serie) * .06 }); s.leute.juble(sauber || gold ? 1 : .8); s.ich.play('cheer', { once: true }); s.kaethe.play('clap'); s.kind.play('cheer'); s.freude = 1.6; s.konf.wurf(X, L.y, -TW.D + .25, { n: gold ? 150 : 34 + m * 14, tempo: 1.9 + m * .5, hoch: 2.6, dir: [0, 1.8], farben: gold ? ['#ffd65a', '#f2b632', '#fff3c4', '#d98e1f'] : undefined }); s.wackel = .3; s.stoss = 1; s.W.ringe[loch].blitz = 1;
      this.sag(g, gold ? WORTE.goldRein : s.serie >= 5 && s.serie % 2 ? ziehe(WORTE.serie, s.merk) : ziehe(effet ? WORTE.effet : f.rand > 1 ? WORTE.klapper : sauber && s.serie % 2 === 0 ? WORTE.sauber : WORTE.treffer, s.merk), 2600, { n: s.serie }); if (gold) { warte = 2.4; g.sound('fanfare', { vol: .8 }); s.flattern = 3; }
    } else {
      const X = f ? f.p.x : 0; s.serie = 0; s.leute.stoehne(art === 'rand' || gold ? 1 : .6); if (art === 'falsch') { g.score(25); s.rufe.neu(...this.w3(s, X, TW[loch].y + .2, -TW.D + .2), '+25 Trost', { px: 28, farbe: '#d8e6e0' }); }
      g.sound(art === 'vorbei' ? ['quack', 'glass', 'splash', 'bark', 'meow'][Math.random() * 5 | 0] : art === 'lasch' ? 'squeak' : 'gasp', { vol: .5 }); g.sound('ooh', { vol: art === 'rand' || gold ? .8 : .45 }); const w = { rand: 'Rand!', wand: 'Holz', vorbei: f && f.p.y > TW.H ? 'Drüber' : 'Vorbei', lasch: 'Zu lasch', karton: 'Gehalten!', falsch: 'Falsches Loch', pfiff: 'Zeit!' }[art]; if (w) s.rufe.neu(...this.w3(s, klemm(X, -1.9, 1.9), klemm(f?.p.y ?? 1.4, .7, 2.3) + (art === 'falsch' ? -.3 : .15), art === 'karton' ? TW.kz : -TW.D + .3), w, { px: 30, farbe: '#ffb39c' });
      this.sag(g, gold ? WORTE.goldRaus : ziehe(WORTE[art], s.merk)); s.stoss = .3; if (gold) warte = 2;
    }
    s.warte = warte; this.punkte(g);
  },
  weiter(g) { const s = g.s; if (++s.i < s.R.n) { this.ballHin(g); this.wetter(g); this.bereit(g); return; } if (s.r + 1 < RUNDEN.length) return this.runde(g, s.r + 1); s.phase = 'ende'; this.punkte(g); const n = s.treffer; g.finish(g.points, { text: { de: `${n} von 15 im Loch, beste Serie ${s.beste}. ${n >= 14 ? 'Das Fernsehen ruft an. Käthe geht nicht ran.' : n >= 10 ? 'Manni will ein Autogramm. Auf der Wurst.' : n >= 6 ? 'Für die Bratwurst hat es gereicht.' : 'Horst sagt, der Rasen war schuld.'}` } }); },
  w3(s, x, y, z) { const v = s.v1.set(x, y, z); s.feld.localToWorld(v); return [v.x, v.y, v.z]; },

  update(g, dt) {
    const s = g.s, I = g.input, zl = s.zeitlupe, d = dt * zl; s.t += dt; s.stand += dt;
    // Bewegung von Wand, Mäher, Pappkeeper: Takt läuft in Spielzeit, Ausschlag ändert sich nur beim Umbau
    const R = s.R ?? RUNDEN[0]; if (s.phase === 'umbau') { s.wA = R.wand?.a ?? 0; s.kA = R.keeper?.a ?? 0; if (R.wand) s.wW = R.wand.w; if (R.keeper) s.kW = R.keeper.w; const k = Math.min(1, s.t / s.umbauT); s.wa = misch(s.waAlt ?? 0, s.wA, weich(.35, 1, k)); s.ka = misch(s.kaAlt ?? 0, s.kA, weich(.35, 1, k)); if (k >= 1) { s.waAlt = s.wa = s.wA; s.kaAlt = s.ka = s.kA; s.kDa = !!R.keeper; } }
    s.wW ??= .95; s.kW ??= 1.1; if (s.f && s.umfeld && s.phase !== 'umbau') { s.wphi = s.wphi0 + s.wW * s.f.t; s.kphi = s.kphi0 + s.kW * s.f.t; } else { s.wphi += s.wW * d; s.kphi += s.kW * d; }
    const wx = this.wandX(s, 0), fahrt = (wx - s.wx) / Math.max(1e-4, dt); s.wx = wx; s.kx = this.keepX(s, 0); s.wind += (s.windZ - s.wind) * Math.min(1, dt * 4); if (['bereit', 'wisch', 'anlauf', 'schuss'].includes(s.phase) && Math.abs(s.wind - s.windZ) < .15) s.wind = s.windZ;
    if (s.phase === 'umbau' && s.t > s.umbauT) this.bereit(g);
    if (s.phase === 'bereit' || s.phase === 'anlauf' || s.phase === 'wisch') this.zielen(g, dt);
    if (s.phase === 'schuss') { s.lauf = misch(s.lauf0, 1, Math.min(1, s.t / .11)); if (s.t >= .135) this.feuer(g); } // Fuß trifft den Ball
    if (s.f) this.flieg(g, d);
    if (s.phase === 'ergebnis' && s.t > s.warte) this.weiter(g);
    // Zeitlupe kurz vor dem Rand
    let zz = 1; if (s.phase === 'flug' && s.f) { const p = s.f.p, n = p.z + TW.D; if (n < 1.15 && n > -.3 && s.f.v.z < 0) { let m = 9; for (const L of ['unten', 'oben']) m = Math.min(m, Math.abs(Math.hypot(p.x - s.wx - TW[L].x, p.y - TW[L].y) - TW.R + .06)); if (m < .22 || R.id === 'gold') zz = R.id === 'gold' ? .22 : .34; } } s.zeitlupe += (zz - s.zeitlupe) * Math.min(1, dt * (zz < 1 ? 22 : 7));
    this.figuren(g, dt, fahrt); this.deko(g, dt);
  },
  zielen(g, dt) {
    const s = g.s, I = g.input, R = s.R; if (s.rollt < 1) { s.rollt = Math.min(1, s.rollt + dt * 2.6); const k = 1 - (1 - s.rollt) ** 2, x = 2.6 * (1 - k); s.ball.position.set(x, TW.r + Math.abs(Math.sin(k * 7)) * .12 * (1 - k), .25 * (1 - k)); s.ball.rotateOnWorldAxis(s.achse.set(0, 0, 1), dt * 14 * (1 - k)); }
    const ax = I.axis('x'), ay = I.axis('y'), q = (I.down('yawR') ? 1 : 0) - (I.down('yawL') ? 1 : 0); if ((ax || ay || q || I.down('jump')) && s.phase !== 'wisch') s.modus = 'tasten';
    if (s.modus === 'tasten') {
      const tr = s.phase === 'anlauf' ? .55 : 1, k = Math.min(1, dt * 11); s.zv.x += (ax * 1.75 * tr - s.zv.x) * k; s.zv.y += (ay * 1.55 * tr - s.zv.y) * k; s.ziel.x = klemm(s.ziel.x + s.zv.x * dt, -2.6, 2.6); s.ziel.y = klemm(s.ziel.y + s.zv.y * dt, .1, 2.6); s.c = klemm(s.c + q * dt * 1.7, -1, 1); const z = R.zittern * (s.phase === 'anlauf' ? 1.5 : 1), t = s.stand; s.zx = s.ziel.x + (Math.sin(t * 2.3) + Math.sin(t * 3.7 + 1)) * z; s.zy = s.ziel.y + (Math.sin(t * 2.9 + 2) + Math.sin(t * 4.3)) * z;
      if (s.phase === 'bereit' && I.pressed('jump')) s.vor = true; if (!I.down('jump')) s.vor = false; // zu früh gedrückt zählt, sobald der Ball liegt
      if (s.phase === 'bereit' && s.vor && s.rollt >= .85) { s.vor = false; s.phase = 'anlauf'; s.p = 0; s.el.kraft.style.opacity = 1; g.sound('step', { vol: .5 }); }
      if (s.phase === 'anlauf') { s.p += dt / .92; s.lauf = Math.min(.82, s.p * .82); s.el.balken.style.width = `${Math.min(1, s.p / 1.25) * 100}%`; const sch = Math.floor(s.p * 5); if (sch !== s.schritt) { s.schritt = sch; g.sound('step', { vol: .35 + s.p * .3, rate: 1 + s.p * .2 }); } if (!I.down('jump') || s.p > 1.25) this.abschuss(g, { x: s.zx, y: s.zy }, Math.min(1.25, s.p), Math.abs(s.c) < .06 ? 0 : s.c); }
    } else if (s.phase === 'wisch') s.lauf = Math.min(.8, s.lauf + dt * 3.2);
    if (s.phase === 'bereit') s.lauf = Math.max(0, s.lauf - dt * 3);
    const alt = s.uhr; s.uhr -= dt; if (s.uhr < 3 && Math.ceil(s.uhr) !== Math.ceil(alt)) g.sound('count', { vol: .4 }); if (s.uhr <= 0 && (s.phase === 'bereit' || s.phase === 'wisch' && s.uhr < -2)) { s.wisch = null; g.sound('whistle', { vol: .8 }); this.ergebnis(g, 'pfiff'); }
    if (!s.tippT || s.tippT <= 0) { const n = s.r === 0 || s.r === 1 && s.i === 0; s.el.tipp.textContent = s.modus === 'tasten' ? 'Pfeile zielen · Q/E Effet · Leertaste halten, im Grünen loslassen' : 'Am Ball drücken, zum Loch wischen, loslassen'; s.el.tipp.style.opacity = n ? 1 : 0; if (R.keeper && s.i === 0) { s.el.tipp.textContent = s.modus === 'tasten' ? 'Mit Q/E außen um Karl herum, oder auf die Lücke warten' : 'Im Bogen wischen: außen um Karl herum'; s.el.tipp.style.opacity = 1; } if (R.wind && !R.keeper) { s.el.tipp.textContent = 'Der Wind schiebt den Ball. Ziel ein Stück dagegen.'; s.el.tipp.style.opacity = 1; } if (R.id === 'horst') { s.el.tipp.textContent = 'Ziel dahin, wo das Loch gleich ist'; s.el.tipp.style.opacity = s.i ? 0 : 1; } }
  },
  flieg(g, d) {
    const s = g.s, f = s.f, p = f.p, vor = f.ev.length; if (!d) return; f.schritt(d, s.umfeld); s.ball.position.set(p.x, p.y, p.z); const v = f.v, sp = Math.hypot(v.x, v.y, v.z); if (sp > .05) { s.achse.set(v.z, 0, -v.x).normalize(); s.ball.rotateOnWorldAxis(s.achse, sp / TW.r * d * .35); s.ball.rotateOnWorldAxis(s.achse.set(0, 1, 0), f.spin * d); }
    if (s.phase === 'flug' && !f.beruehrt) { const gold = s.R.id === 'gold'; s.dunst.wurf(p.x, p.y, p.z, { n: gold ? 4 : 1, farbe: gold ? '#ffd65a' : '#fffaf0', ende: gold ? '#e07a1f' : '#fffaf0', groesse: gold ? .2 : .13, wuchs: gold ? .3 : -.4, tempo: gold ? .5 : .02, leben: gold ? .5 : .42, alpha: gold ? .8 : .3, glut: gold ? .9 : .3, streu: gold ? .12 : .02 }); }
    const E = f.ev.splice(0); void vor; for (const e of E) {
      if (e.art === 'boden') { g.sound('bounce', { vol: klemm(e.kraft * .09, .08, .5) }); if (e.kraft > 2) s.konf.wurf(p.x, .04, p.z, { n: 5, farben: ['#5f8f45', '#83ab58'], tempo: .9, hoch: 1.2, groesse: .03, leben: .6, g: 7 }); }
      else if (e.art === 'rand') { g.sound('metal', { vol: klemm(e.kraft * .07, .2, .8), rate: 1.1 }); g.sound('wood', { vol: klemm(e.kraft * .06, .15, .7) }); s.wippeV -= e.kraft * .05; s.wackel = Math.max(s.wackel, .22); s.kontakt ||= f.t; s.randLoch = e.loch; s.dunst.wurf(e.x, e.y, -TW.D + .08, { n: 9, farbe: '#ffe7a0', ende: '#e88a2a', tempo: 1.9, g: 5, groesse: .055, wuchs: -.5, glut: 1, leben: .4 }); }
      else if (e.art === 'wand' || e.art === 'kante') { g.sound('wood', { vol: klemm(e.kraft * .08, .2, 1), rate: .8 }); if (e.kraft > 4) g.sound('thud', { vol: .6 }); s.wippeV -= e.kraft * .09; s.wackel = Math.max(s.wackel, klemm(e.kraft * .02, 0, .3)); s.kontakt ||= f.t; s.dunst.wurf(e.x, e.y, -TW.D + .1, { n: 10, farbe: '#e6d6b2', tempo: 1.1, groesse: .16, leben: .6, alpha: .45 }); }
      else if (e.art === 'karton') { g.sound('card', { vol: .9, rate: .7 }); g.sound('thud', { vol: .5, rate: 1.3 }); s.kwV -= klemm(e.kraft * .55, 1, 7); s.wackel = Math.max(s.wackel, .2); s.dunst.wurf(e.x, e.y, TW.kz + .1, { n: 12, farbe: '#d2b184', tempo: 1.3, groesse: .16, leben: .6, alpha: .5 }); s.karlTraf = true; s.kontakt ||= f.t; }
      else if (e.art === 'loch' && s.phase === 'flug') { this.ergebnis(g, !s.R.loch || s.R.loch === e.loch ? 'treffer' : 'falsch', e.loch); }
      else if (e.art === 'netz') { g.sound('net', { vol: .9 }); s.netz[f.drin] = 1; }
      else if (e.art === 'vorbei' && s.phase === 'flug') this.ergebnis(g, s.karlTraf ? 'karton' : 'vorbei');
    }
    if (s.phase === 'flug') { const weg = f.t - s.kontakt; if (s.kontakt && (f.v.z > .1 && weg > .16 || weg > .9)) this.ergebnis(g, s.karlTraf ? 'karton' : f.rand ? 'rand' : 'wand'); else if (f.ruht || f.t > 2.1) this.ergebnis(g, s.karlTraf ? 'karton' : 'lasch'); }
    if (s.phase !== 'flug') s.karlTraf = false; if (s.phase !== 'flug' && f.t > 3.4) s.f = null;
  },

  // --- Bild ---
  figuren(g, dt, fahrt = 0) {
    const s = g.s, setz = (p, x, z, h, y) => { const [X, Z] = welt(x, z); p.object3d.position.set(X, y ?? s.y0 + Math.max(0, s.hoehe(x, z)), Z); if (h != null) p.object3d.rotation.y = ORT.h + h; };
    const u = s.lauf ?? 0, nach = s.phase === 'flug' ? Math.min(1, s.t * 3.2) : s.phase === 'ergebnis' || s.phase === 'umbau' ? 1 : 0, zur = s.phase === 'ergebnis' ? weich(.55, 1.1, s.t) : s.phase === 'umbau' ? 1 : 0; // Anlauf schräg von links, danach Schritt nach vorn und zurück
    let x = misch(-1.22, -.27, u), z = misch(2.35, .17, u); if (nach && u >= 1) { x = misch(x, -.3, nach); z = misch(z, -.45, nach); x = misch(x, -1.22, zur); z = misch(z, 2.35, zur); if (zur >= 1) s.lauf = 0; } setz(s.ich, x, z, zur > 0 && zur < 1 ? .9 : -.42 * (1 - nach)); if (s.phase === 'bereit' || s.phase === 'umbau') { if (s.pose !== 'idle') s.ich.play(s.pose = 'idle'); } else if (s.phase === 'anlauf' || s.phase === 'wisch') { if (s.pose !== 'run') s.ich.play(s.pose = 'run', { speed: s.phase === 'wisch' ? 1.4 : 1 }); } else s.pose = '';
    if (s.redet > 0 && (s.redet -= dt) <= 0) s.manni.play('idle'); if (s.freude > 0 && (s.freude -= dt) <= 0) { s.kaethe.play('idle'); s.kind.play('idle'); }
    // Horst und sein Mäher: rückwärts heran, dann hängt die Wand dran
    const soll = s.horstDa ? s.wx + 2.98 : 7.6, alt = s.mx; s.mx = s.horstDa && s.angehaengt ? soll : s.mx + klemm(soll - s.mx, -dt * 4.4, dt * 4.4); if (s.horstDa && !s.angehaengt && Math.abs(s.mx - soll) < .06) { s.angehaengt = true; g.sound('clank', { vol: .8 }); s.wippeV -= .5; } const dv = s.mx - alt; s.M.root.position.x = s.mx; s.M.root.position.y = Math.max(0, s.hoehe(Math.min(s.mx, 7), -7.05)) + (s.horstDa ? Math.sin(s.stand * 41) * .004 : 0); for (const r of s.M.raeder) r.rotation.z -= dv / r.userData.r; s.W.raeder.forEach((r) => { r.rotation.z -= fahrt * dt / .15; }); s.motor?.setRpm?.(.25 + Math.min(.5, Math.abs(fahrt) * .4)); s.motor?.setLoad?.(.4); if (s.piep > 0 && dt) { const a = s.piep; s.piep -= dt; if (Math.ceil(a / .35) !== Math.ceil(s.piep / .35)) g.sound('beep', { vol: .3 }); }
    setz(s.horst, s.mx - .3, -7.05, -Math.PI / 2, s.y0 + s.M.root.position.y + SITZ); if (s.horstDa && Math.random() < dt * 9) s.dunst.wurf(s.mx + .75, .5, -6.75, { n: 1, farbe: '#7d7d78', groesse: .1, wuchs: 3, tempo: .2, hoch: .6, leben: .9, alpha: .35 }); if (s.horstDa && Math.abs(fahrt) > .3 && Math.random() < dt * 24) s.konf.wurf(s.mx - .9, .35, -6.4, { n: 1, farben: ['#5f8f45', '#83ab58', '#3f6b2f'], tempo: .9, hoch: 1.2, groesse: .035, leben: 1, g: 5 });
    for (const p of [s.ich, s.manni, s.kaethe, s.horst, s.kind]) p.update(dt);
  },
  deko(g, dt) {
    const s = g.s, e = s.el, t = s.stand; s.W.root.position.x = s.wx; s.wippeV += (-s.wippe * 190 - s.wippeV * 7) * dt; s.wippe += s.wippeV * dt; s.W.brett.rotation.x = klemm(s.wippe, -.2, .2) * .55; s.kwV += (-s.kw * 85 - s.kwV * 4.2) * dt; s.kw += s.kwV * dt; const auf = s.K.root.visible ? 1 : 0; s.kAuf = klemm((s.kAuf ?? 0) + (auf ? dt * 1.6 : 0), 0, 1); s.K.root.position.x = s.kx; const el = s.kAuf < 1 ? 1 - Math.cos(s.kAuf * Math.PI * 2.5) * (1 - s.kAuf) : 1; s.K.kipp.rotation.x = -Math.PI / 2 * (1 - el) + klemm(s.kw * .16, -.9, .5); s.K.root.rotation.z = Math.sin(t * 9) * .012 * Math.min(1, s.ka);
    const darf = s.R?.loch, puls = .5 + .5 * Math.sin(t * 5); for (const L of ['unten', 'oben']) { const r = s.W.ringe[L], an = (!darf || darf === L) && ['bereit', 'wisch', 'anlauf', 'umbau'].includes(s.phase); r.blitz = Math.max(0, (r.blitz ?? 0) - dt * 1.3); r.gl.a.value += ((an ? .28 + puls * .42 : 0) + r.blitz * 2 - r.gl.a.value) * Math.min(1, dt * 12); r.m.scale.setScalar(1 + (an ? puls * .05 : 0) + r.blitz * .5); s.netz[L] *= Math.exp(-3.4 * dt); const n = s.netz[L]; s.W.netze[L].scale.set(1 - n * .18, 1 + n * .1, 1 + Math.sin(n * 9) * n * .45); }
    s.sack.setze(s.wind, t); if (Math.abs(s.wind) > .8 && Math.random() < dt * Math.abs(s.wind) * 2.2) s.konf.wurf(-Math.sign(s.wind) * (3.5 + Math.random() * 2), .6 + Math.random() * 2, -1 - Math.random() * 6, { n: 1, farben: ['#a8b15a', '#c9a14a', '#7f9a4c'], tempo: .4, hoch: .5, g: .7, zug: 1.1, groesse: .06, leben: 2.6, dir: [s.wind, 0] }); s.konf.update(dt, { x: s.wind * .9, z: 0 }); s.dunst.update(dt, g.ctx.renderer.domElement.height); s.rufe.update(dt); s.leute.update(dt);
    // Martin watschelt; beim Goldenen Schuss sitzt er auf der Torwand
    const S = s.S; s.flattern = Math.max(0, (s.flattern ?? 0) - dt); if (s.R?.id === 'gold') { const k = weich(.1, 1, Math.min(1, (s.schwanT = (s.schwanT ?? 0) + dt) / 1.3)); S.root.position.set(misch(-3, s.wx + .45, k), misch(0, TW.H + .12, k) + Math.sin(k * Math.PI) * .7, misch(-5.2, -TW.D - .02, k)); S.root.rotation.y = misch(-2, -3.1, k); if (k < 1) s.flattern = .25; } else { const a = t * .16; S.root.position.set(-3.05 + Math.sin(a) * .35, Math.max(0, s.hoehe(-3, -5)) + Math.abs(Math.sin(t * 3)) * .012, -4.6 + Math.cos(a) * 1.3); S.root.rotation.y = -a - Math.PI / 2 - .3; S.root.rotation.z = Math.sin(t * 3) * .05; } for (const f of S.fl) f.rotation.z = f.userData.s * (s.flattern > 0 ? .9 + Math.sin(t * 24) * .8 : .04);
    // Fadenkreuz und Vorschau (nur Tastatur), Wischspur, Anzeigen
    const zeig = s.modus === 'tasten' && (s.phase === 'bereit' || s.phase === 'anlauf'); s.kreuz.visible = s.spur.visible = zeig; if (zeig) { s.kreuz.position.set(s.zx ?? 0, s.zy ?? 1, -TW.D + .09); s.kreuz.scale.setScalar(s.phase === 'anlauf' ? 1 + Math.abs(s.p - .78) * .9 : 1.2); s.kmat.color.set(s.phase === 'anlauf' && s.p > GUT[0] && s.p < GUT[1] ? '#9be07c' : '#fff7d8'); const pts = s.pts ??= []; pts.length = 0; const { v } = loese(s.zx ?? 0, s.zy ?? 1, TEMPO(.78), s.c, 0); ziel(v, s.c, 0, pts); const n = pts.length / 3, M = s.m4 ??= new g.THREE.Matrix4(); for (let i = 0; i < 16; i++) { const k = Math.min(n - 1, Math.floor((i + 1.5) / 19 * n)) * 3, q = 1.15 - i * .035; M.makeScale(q, q, q).setPosition(pts[k], pts[k + 1], pts[k + 2]); s.spur.setMatrixAt(i, M); } s.spur.instanceMatrix.needsUpdate = true; }
    if (s.wisch) { e.linie.setAttribute('points', s.wisch.l.map((q) => `${q.x.toFixed(0)},${q.y.toFixed(0)}`).join(' ')); e.linie.style.opacity = .85; s.linieT = .35; } else if (s.linieT > 0) { s.linieT -= dt; e.linie.style.opacity = Math.max(0, s.linieT / .35) * .85; }
    if (s.phase === 'umbau' || s.phase === 'bereit' && s.modus === 'wisch') e.kraft.style.opacity = 0; else if (s.phase === 'bereit') e.kraft.style.opacity = .55; if (s.phase === 'bereit' && s.modus === 'tasten') e.balken.style.width = '0%'; const uz = ['bereit', 'anlauf', 'wisch'].includes(s.phase) ? Math.max(0, s.uhr / UHR) : 1; e.uhr.style.transform = `scaleX(${uz.toFixed(3)})`; e.uhr.style.background = uz < .34 ? '#e0563f' : '#ffd65a'; if (s.tippT > 0) { s.tippT -= dt; e.tipp.style.opacity = 1; } else if (!['bereit', 'wisch', 'anlauf'].includes(s.phase)) e.tipp.style.opacity = 0;
  },
  kamera(g, c, dt) {
    const s = g.s, k = s.kam, P = s.phase, f = s.f?.p; let px = .95, py = 2, pz = 6.7, lx = -.05, ly = .2, lz = -TW.D, fov = 33, w = 3.2; s.stoss = Math.max(0, (s.stoss ?? 0) - dt * 1.4);
    if (P === 'umbau' && s.r > 0) { const u = s.t / s.umbauT; if (u < .62) { px = s.R.id === 'pappe' ? 1.9 : 3.3; py = 1.5; pz = s.R.id === 'pappe' ? .6 : 1.6; lx = s.R.id === 'pappe' ? 0 : 1.1; ly = .55; fov = 40; w = 5; } else w = 6; } else if (P === 'flug' && f) { const u = klemm(-f.z / TW.D, 0, 1); px = misch(.95, .55, u); pz = misch(6.3, 2.9, u); py = misch(2, 1.7, u); lx = misch(0, f.x * .45, u); ly = misch(.2, .55 + f.y * .15, u); fov = misch(33, 30, u); w = 5; } else if (P === 'ergebnis') { pz = s.t < s.warte - .45 ? 3.1 : 6; px = .6; py = 1.7; ly = s.t < s.warte - .45 ? .65 : .2; lx = klemm(s.wx * .5, -.6, .6); fov = 30; w = 4; if (s.t > s.warte - .45) { fov = 33; w = 6; } }
    if (s.R?.id === 'gold' && ['bereit', 'wisch', 'anlauf'].includes(P)) { pz -= .4; fov = 31.5; } const q = 1 - Math.exp(-w * dt), T = s.v1.set(px, py, pz); if (P !== 'wisch') { k.p.lerp(T, q); k.l.lerp(s.v2.set(lx, ly, lz), q); s.fov = misch(s.fov, fov, q); } // beim Wischen steht das Bild still, sonst verfehlt man
    s.wackel *= Math.exp(-6 * dt); const a = P === 'wisch' ? 0 : s.wackel * .12, t = s.stand; c.position.copy(k.p).add(s.v1.set(Math.sin(t * 61) * a, Math.sin(t * 53 + 1) * a, 0)); s.feld.localToWorld(c.position); c.lookAt(s.feld.localToWorld(s.v2.copy(k.l))); const F = s.fov * (1 - s.stoss * .05) * (c.aspect < 1.2 ? 1.2 / c.aspect * .9 : 1); if (Math.abs(c.fov - F) > .01) { c.fov = F; c.updateProjectionMatrix(); }
  },
};
