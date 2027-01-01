// Offiziersskat gegen Opa Wolfgang im Biergarten am Schwanenteich. Zwei von drei Runden. Punkte: eigene Augen, 50 je gewonnener Runde, 60 für ein 2:0; bei Kontra zählt der Sieger doppelt, der Verlierer halb.
// Idee: Unter jeder offenen Karte liegt eine verdeckte, die nach dem Stich aufgeht. Dazu „Prost!": Solange Wolfgang trinkt, darf man unter eine Karte spicken, bis er ein Auge aufmacht. Jedes Bier macht ihn leichtsinniger. Und er schummelt zurück: „Guck mal, ein Schwan!“
// Regeln und Wolfgangs Kopf: lib/skat-regeln.js · Karten: skat-karten.js · Tisch: skat-tisch.js · Garten, Wolfgang: skat-garten.js · Anzeigen: skat-anzeige.js · Sprüche: skat-worte.js
import * as THREE from 'three';
import { geben, erlaubt, sticht, klasse, augen, rang, farbe, FARBEN, RANGNAMEN, GRAND, LEER, VERDECKT, Kopf, schaetze, ansage } from '../lib/skat-regeln.js';
import { Tisch, TH, CW, CH, REIHE, platz } from '../lib/skat-tisch.js';
import { Garten, Wolfgang, HZ } from '../lib/skat-garten.js';
import { Anzeige } from '../lib/skat-anzeige.js';
import { WORTE, TIPPS } from '../lib/skat-worte.js';
import { anschreiben, svg } from '../lib/skat-karten.js';

const ORT = { x: 179, z: -243, h: -.45 }, BAUM = { x: 176, z: -245.6 }, STUNDE = [17.4, 19.3, 20.7];
const RUNDE = 50, ZUNULL = 60, PEGEL = 5; // Punkte je Rundensieg und für ein 2:0, höchster angezeigter Pegel
const { sin, cos, abs, max, min, PI } = Math, klemm = (v, a, b) => max(a, min(b, v)), wahl = (l) => l[Math.random() * l.length | 0];
const ANSAGEPLATZ = { x: .84, z: -.08, tx: 0, gr: 1.12 }, STAPEL = .6, HAUFEN = [{ x: -.85, z: .405 }, { x: -.85, z: -.1 }], KNALL = ['Zack!', 'Rumms!', 'Batz!', 'Da!'];
const KAM = { // Kameralagen in Tischkoordinaten: Ort, Blick, Winkel, Tempo
  tisch: [[0, 1.9, 1.2], [0, .934, -.13], 53, 5], ansage: [[0, 1.86, 1.14], [0, 1, .02], 51, 5], prost: [[0, 1.66, 1.32], [0, .92, -.13], 50, 4], wolfgang: [[.2, 1.44, .5], [.06, 1.09, -.8], 44, 5], zettel: [[-.6, 1.42, .52], [-.8, .76, .06], 38, 6], weit: [[2.2, 2.05, 3.3], [-.25, .98, -.9], 46, 2.4], anflug: [[2.4, 2, 3.2], [1.84, 1.35, -.8], 46, 1.5], karte: [[1.9, 1.75, 2.4], [1.5, 1.3, -.8], 46, 2.4], // links von der Start- und der Ergebniskarte sitzt Wolfgang
};

class Partie {
  constructor(g) {
    this.g = g; this.ctx = g.ctx; this.uhr = 0; this.warter = []; this.frei = []; this.tempo = 1; this.siege = [0, 0]; this.summe = 0; this.zeilen = []; this.phase = ''; this.wahl = { p: 0, i: 3 }; this.zuletzt = []; this.rnd = Math.random; this.maus = { x: -1, y: -1, da: false }; this.klick = this.halt = false; this.stillT = 0; this.schwips = 0; this.achse = 0; this.offen = [Array(8).fill(LEER), Array(8).fill(LEER)]; this.unter = [Array(8).fill(LEER), Array(8).fill(LEER)]; this.pts = [0, 0]; this.weg = new Set(); this.kennt = [new Set(), new Set()]; this.hebt = null; this.getippt = new Set(); this.tippAn = this.ctx.save.get('skat.tipps', true); this.v = new THREE.Vector3(); this.v2 = new THREE.Vector3(); this.kp = new THREE.Vector3(); this.kl = new THREE.Vector3(); this.kf = 48;
  }
  async laden() {
    const { g, ctx } = this, y0 = Math.max(g.y(ORT.x, ORT.z), g.y(ORT.x + .6, ORT.z + .6), g.y(ORT.x - .6, ORT.z - .6)) + .02, R = this.root = new THREE.Group(); R.position.set(ORT.x, y0, ORT.z); R.rotation.y = ORT.h; g.add(R); R.updateMatrixWorld(true);
    // Gras unter dem Kies weg, der große Baum links hinten bleibt stehen und gibt Schatten
    try { const frei = [[0, 0, 3.6]]; for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; frei.push([cos(a) * 4, sin(a) * 3.8 - .6, 2.4]); } for (const [x, z, r] of frei) { const p = R.localToWorld(this.v.set(x, 0, z)); if ((p.x - BAUM.x) ** 2 + (p.z - BAUM.z) ** 2 < (r + .25) ** 2) continue; const w = ctx.vegetation?.clear?.(p.x, p.z, r); if (typeof w === 'function') g.off.push(w); } } catch { /* ohne Bewuchs */ }
    { const frei = ctx.innen?.add?.({ x: ORT.x, z: ORT.z, w: 3.5, d: 2.7, rot: ORT.h, y0: y0 + .32, y1: y0 + 3, offen: true }); if (typeof frei === 'function') g.off.push(frei); } // im Winter fegt Wolfgang den Tisch: weiße Karten auf Schnee sieht keiner
    // Die feinen Halme des Geländes meiden alles Begehbare: Der Kiesplatz meldet sich als solches an
    { const p = R.localToWorld(this.v.set(0, 0, -.6)), hx = p.x, hz = p.z, neu = () => ctx.terrain?._halmeNeu?.(hx - 7, hz - 7, 14); g.off.push(neu); g.collider({ type: 'circle', x: p.x, z: p.z, r: 5.7, y0: y0 - 2, y1: y0 + 1, top: (x, z) => ctx.world.height(x, z) + .02, walkable: true, kind: 'kies' }); neu(); }
    this.t = new Tisch(this.frei, ctx.quality); R.add(this.t.root); this.garten = new Garten(g, R, this.t, y0); this.h = new Wolfgang(g, R, this.t); await this.h.bereit(); await this.garten.leute(); this.h.beiHieb = () => this.knall(1, .25, -.3, false);
    this.t.oben = (i) => this.offen[0][i] >= 0 ? this.t.karten[this.offen[0][i]] : null; this.a = new Anzeige(g, this.t.blatt.image); this.schreib(); ctx.player.setVisible?.(false); g.off.push(() => ctx.player.setVisible?.(true)); this.skyTempo = ctx.sky.speed;
    const C = ctx.canvas; C.style.cursor = 'default'; g.off.push(() => { C.style.cursor = ''; }); g.listen(C, 'pointerdown', (e) => { if (e.button) return; this.maus.x = e.clientX; this.maus.y = e.clientY; this.maus.da = true; this.klick = this.halt = true; this.tippt = e.pointerType !== 'mouse'; }); g.listen(window, 'pointerup', () => { this.halt = false; }); g.listen(window, 'pointercancel', () => { this.halt = false; }); g.listen(window, 'pointermove', (e) => { if (abs(e.clientX - this.maus.x) + abs(e.clientY - this.maus.y) > 1) { this.maus.x = e.clientX; this.maus.y = e.clientY; this.maus.da = true; } });
    this.a.e.prost.addEventListener('click', () => { this.willProst = true; }); this.kam('anflug', true); g.camera((c, dt) => this.kamera(c, dt)); for (let c = 0; c < 32; c++) this.stapelLage(c); ctx.audio.music('river');
    // Leben auch hinter der Start- und der Ergebniskarte
    let alt = performance.now(); const lauf = (j) => { if (this.tot) return; const dt = min(.05, (j - alt) / 1000); alt = j; if (!g.running && !ctx.paused) this.leben(dt); requestAnimationFrame(lauf); }; requestAnimationFrame(lauf);
  }
  ende() { this.tot = true; const { ctx } = this; ctx.audio.music(null); ctx.sky.speed = this.skyTempo ?? 1; for (const x of this.frei) x.dispose?.(); for (const n of ['schatten', 'rahmen', 'krumen']) this.t?.[n].dispose(); }

  // --- Zeit, Ton, Reden ---
  warte(sek) { return new Promise((res) => this.warter.push({ t: sek, res })); }
  ton(n, o) { return this.g.sound(n, o); }
  /** Wolfgang sagt etwas aus dem Vorrat; p = Wahrscheinlichkeit */
  sag(art, p = 1, v = {}, o = {}) {
    if (Math.random() > p || this.redet > .6 && !o.wichtig) return; const l = Array.isArray(art) ? art : WORTE[art]; let s = l.filter((x) => !this.zuletzt.includes(x)); if (!s.length) s = l; s = wahl(s); this.zuletzt.push(s); if (this.zuletzt.length > 24) this.zuletzt.shift(); s = s.replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m); const sek = 1.3 + s.length * .052; this.a.blase(s, sek); this.redet = sek; this.h.p.speak?.(sek * .7); if (!o.ohneBlick) { this.h.schauDich(); this.blickT = sek; }
    try { this.stimme?.stop?.(); this.stimme = this.ctx.audio.voice?.(1944, s, { pos: this.h.mund(new THREE.Vector3()), vol: .9 }); } catch { /* stumm */ }
  }
  tipp(k, v = {}) { if (!this.tippAn || this.getippt.has(k)) return; this.getippt.add(k); const nr = Object.keys(TIPPS).indexOf(k) + 1; let [a, b] = TIPPS[k]; b = b.replace(/\{(\w+)\}/g, (m, q) => v[q] ?? m); this.a.tipp(nr, a, b, 'H'); this.tippT = 4 + b.length * .062; this.ton('notify', { vol: .4 }); }
  kam(n, hart) { this.kn = n; this.kz = KAM[n]; if (hart) { this.kp.set(...this.kz[0]); this.kl.set(...this.kz[1]); this.kf = this.kz[2]; } }
  kamera(c, dt) {
    const [p, l, f, v] = this.kz, k = 1 - Math.exp(-v * min(.05, dt || .016)), P = this.kp, L = this.kl, nah = this.kn === 'tisch' ? this.drang ?? 0 : 0, mx = this.maus.da ? this.maus.x / innerWidth - .5 : 0, my = this.maus.da ? this.maus.y / innerHeight - .5 : 0, s = this.schwips; P.x += (p[0] - P.x) * k; P.y += (p[1] - nah * .09 - P.y) * k; P.z += (p[2] - nah * .07 - P.z) * k; L.x += (l[0] - L.x) * k; L.y += (l[1] - L.y) * k; L.z += (l[2] - L.z) * k; this.kf += (f - this.kf) * k;
    this.root.localToWorld(c.position.set(P.x + mx * .1 + sin(this.uhr * 1.1) * .035 * s, P.y - my * .04 + sin(this.uhr * 1.7) * .02 * s, P.z)); c.up.set(sin(this.uhr * .9) * .03 * s, 1, 0); c.lookAt(this.root.localToWorld(this.v.set(L.x + mx * .05, L.y, L.z))); c.up.set(0, 1, 0); const F = 2 * Math.atan(Math.tan(this.kf * PI / 360) * max(1, 1.62 / c.aspect)) * 180 / PI; if (abs(c.fov - F) > .01) { c.fov = F; c.updateProjectionMatrix(); }
  }
  welt(x, y, z) { return this.root.localToWorld(this.v2.set(x, y, z)); }
  schreib() { anschreiben(this.t.zettel, this.zeilen, this.siege); this.t.zettelTex.needsUpdate = true; }
  knall(w, x, z, bild = true) { this.t.knall(w, x, z); if (w > .35) { this.ton('thud', { vol: .35 + w * .55, rate: 1.25 - w * .35 }); this.ctx.cam.shake?.(w * .3); } if (w > .6) { this.garten.schreck(); this.ton('glass', { vol: .18 * w, rate: 1.5 }); } if (bild && w > .84) this.a.flug(wahl(KNALL), this.welt(x, TH + .12, z), 'knall'); }

  zeile() { this.a.unter(`${this.r + 1} von 3`, this.trumpf, this.kontra, this.summe, min(PEGEL, this.h.pegel)); }

  // --- Lage der Karten ---
  streu(c, k = 1) { return ((c * 7919 % 97) / 97 - .5) * k; }
  /** Karte liegt im Geberstapel */
  stapelLage(c, z = -.02, n = c, x = 0) { const m = this.t.karten[c]; m.visible = true; m.userData.zielton = m.userData.ton = 1; this.t.setze(m, { stapel: n, x: x + this.streu(c, .004), y: TH + .0014 + n * .0023, z, ry: .04 + this.streu(c, .02), tx: 0, fl: PI }); }
  ziel(p, i, oben, c) { const q = platz(p, i); return { x: q.x + this.streu(c, .006), y: TH + (oben ? .0046 : .0016), z: q.z + this.streu(c + 5, .008), ry: this.streu(c + 11, .05), tx: 0 }; }

  // --- Ablauf ---
  async spiele() {
    const { g } = this; this.a.zeig(); this.a.e.zettel.classList.add('sk-aus'); this.a.e.prost.classList.add('sk-aus'); this.a.augen([0, 0], false); this.a.frage(''); this.kam('wolfgang'); const alt = g.runner.best?.('skat') != null; await this.warte(.35); const pech = this.ctx.save.get('skat.pech', 0); this.h.pegel = min(3, pech); // nach Niederlagen trinkt er schon mal vor und spielt lockerer
    this.sag(pech > 1 ? 'vorgetrunken' : alt ? 'noch' : this.ctx.edition?.winter ? 'winter' : 'gruss'); await this.warte(1.7);
    for (let r = 0; r < 3 && max(...this.siege) < 2; r++) await this.runde(r);
    await this.schluss();
  }
  async runde(r) {
    const { t: T, a: A, h: H } = this, geber = r % 2 ? 0 : 1, an = 1 - geber; this.r = r; this.nr = -1; this.an = an; this.trumpf = null; this.kontra = 1; this.pts = [0, 0]; this.stiche = [0, 0]; this.weg = new Set(); this.kennt = [new Set(), new Set()]; this.prosts = 1; this.zahl = [0, 0]; this.e61 = false; this.eng = false; this.drang = 0; this.schlucke = 0; this.offen = [Array(8).fill(LEER), Array(8).fill(LEER)]; this.unter = [Array(8).fill(LEER), Array(8).fill(LEER)]; A.augen([0, 0], false); this.tempo = 1; this.nachschub = false; this.schwanNr = r === 1 || Math.random() < .5 ? 4 + (Math.random() * 5 | 0) : 99; this.zeile(); A.zettel(null); A.prost('', false); this.a.e.prost.classList.add('sk-aus');
    if (r) { this.sag(r === 1 ? 'runde2' : 'runde3', 1, {}, { wichtig: true }); this.abendZiel = STUNDE[r]; this.ton('pour', { vol: .5 }); T.kruege[0].ziel = T.kruege[1].ziel = 1; await this.sammeln(geber); } else { this.kam('tisch'); this.sag('geben', .9); T.kruege[0].ziel = T.kruege[1].ziel = 1; }
    await this.mischen(geber); const G = this.blatt = geben(this.rnd), dz = geber ? -.02 : .02, los = []; let n = 31; const reihe = (p) => p ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7], folge = [];
    // Geberstapel: egal, welche Karte wo lag, sie sehen von hinten gleich aus
    const gib = (p, i, offen) => { const c = offen ? G.offen[p][i] : G.unter[p][i]; folge.push(c); los.push([p, i, offen, c]); }; const teil = (a, b) => { for (let k = a; k < b; k++) for (const p of [an, geber]) gib(p, reihe(p)[k], false); }, auf = (p, a, b) => { for (let k = a; k < b; k++) gib(p, reihe(p)[k], true); };
    teil(0, 4); auf(an, 0, 4); const e1 = los.length; auf(geber, 0, 4); const e2 = los.length; teil(4, 8); auf(an, 4, 8); auf(geber, 4, 8); folge.forEach((c) => this.stapelLage(c, dz, n--, STAPEL)); const lege = async (von, bis, d) => { const w = []; for (let k = von; k < bis; k++) { const [p, i, offen, c] = los[k], m = T.karten[c]; w.push(T.weg(m, { ...this.ziel(p, i, offen, c), fl: offen ? 0 : PI, dauer: .27, bogen: .06, warte: (k - von) * d, start: () => this.ton('card', { vol: .42, rate: .92 + Math.random() * .2 }) }).then(() => { (offen ? this.offen : this.unter)[p][i] = c; })); } await Promise.all(w); };
    await lege(0, e1, .058); // Ansager sieht seine ersten vier
    if (an === 0) await this.ansageDu(); else await this.ansageEr(); await lege(e1, e2, .07); await this.kontraFrage(geber); await lege(e2, 32, .05);
    A.zettel(this.trumpf, (c) => this.wo(c)); this.a.e.prost.classList.remove('sk-aus'); this.kam('tisch'); let vor = an; for (let s = 0; s < 16; s++) { this.nr = s; vor = await this.stich(vor); } await this.rundenEnde(geber);
  }
  wo(c) { return this.weg.has(c) || this.liegt === c ? 'weg' : this.offen[0].includes(c) ? 'mein' : this.offen[1].includes(c) ? 'sein' : ''; }
  async sammeln(geber) { const w = []; this.kam('tisch'); for (let c = 0; c < 32; c++) w.push(this.t.weg(this.t.karten[c], { x: this.streu(c, .004), y: TH + .0014 + c * .0023, z: geber ? -.02 : .02, ry: .04, tx: 0, fl: PI, stapel: c, dauer: .42, bogen: .1, warte: (c % 16) * .012 })); this.ton('whoosh', { vol: .25, rate: 1.3 }); this.t.weg(this.t.deckel[this.alterTrumpf], { y: TH + .5, x: 1.6, dauer: .4 }).then(() => { this.t.deckel[this.alterTrumpf].visible = false; }); await Promise.all(w); await this.warte(.25); }
  async mischen(geber) { const T = this.t, z = geber ? -.02 : .02; for (let k = 0; k < 2; k++) { const w = []; for (let c = 0; c < 32; c++) { const l = c % 2 ? 1 : -1; w.push(T.weg(T.karten[c], { x: l * .1, ry: l * .16, y: TH + .0014 + (c >> 1) * .0023, z, stapel: c >> 1, dauer: .13, art: 'beide' }).then(() => T.weg(T.karten[c], { x: this.streu(c, .004), ry: .04, y: TH + .0014 + c * .0023, stapel: c, dauer: .16, warte: (c >> 1) * .008, bogen: .015, art: 'beide' }))); } this.ton('card', { vol: .5 }); this.warte(.16).then(() => { for (let i = 0; i < 4; i++) this.ton('card', { vol: .28, rate: 1.3 + i * .08, delay: i * .035 }); }); await Promise.all(w); } await Promise.all(T.karten.map((m) => T.weg(m, { x: m.userData.x + STAPEL, stapel: m.userData.c, dauer: .24, art: 'beide' }))); }

  // --- Trumpf ansagen ---
  async ansageDu() {
    const { t: T, a: A } = this; this.kam('ansage'); this.sag('du_ansage', .9); this.tipp('trumpf'); await Promise.all(T.deckel.map((m, i) => { m.visible = true; T.setze(m, { x: 1.5, y: TH + .3, z: -.4, ry: 1, tx: 0, gr: 1.12 }); this.ton('card', { vol: .2, rate: .7, delay: i * .06 }); return T.weg(m, { x: (i - 2) * .2, y: TH + .003, z: 0, ry: 0, dauer: .34, bogen: .12, warte: i * .055 }); }));
    let b = 0, w = -1; const meine = this.offen[0].filter((c) => c >= 0); for (let t = 0; t < 4; t++) { const v = meine.reduce((s, c) => s + (klasse(c, t) === 4 ? 1 : 0), 0); if (v > w) { w = v; b = t; } } this.wahlT = b; this.phase = 'ansage'; this.frisch(); const t = this.auto ? (await this.warte(.1), ansage(this.sicht(0).offen, 0, this.rnd, 40).t) : await new Promise((res) => { this.entscheid = res; }); this.phase = ''; this.trumpf = t; this.ton('success', { vol: .35 }); A.lupe(null); this.a.frage('');
    const w2 = []; T.deckel.forEach((m, i) => { if (i === t) w2.push(T.weg(m, { ...ANSAGEPLATZ, y: TH + .003, ry: PI * 2 - .2, dauer: .45, bogen: .16 }).then(() => this.knall(.3, ANSAGEPLATZ.x, ANSAGEPLATZ.z, false))); else T.weg(m, { x: m.userData.x + (i < t ? -1.4 : 1.4), y: TH + .3, dauer: .4, art: 'rein' }).then(() => { m.visible = false; }); }); this.alterTrumpf = t; for (const m of T.karten) m.userData.zielton = 1; T.glanzZiel.fill(0); this.zeile(); this.kam('tisch'); this.sag(WORTE.deins[t], .8, {}, { wichtig: true }); await Promise.all(w2);
  }
  async ansageEr() {
    const { t: T, a: A, h: H } = this; A.frage('Wolfgang sagt an …'); H.denkt = true; H.schau(0, TH, -.36); await this.warte(1.1); const { t } = ansage(this.sicht(1).offen, 1, this.rnd, 90); H.denkt = false; this.trumpf = this.alterTrumpf = t; const m = T.deckel[t]; m.visible = true; T.setze(m, { x: .25, y: TH + .25, z: -.6, ry: 2, tx: .3, gr: 1.12 }); H.greif(m); await T.weg(m, { x: .1, y: TH + .003, z: -.02, ry: 0, tx: 0, dauer: .34, bogen: .08, art: 'knall' }); H.los(); this.knall(.72, .1, 0, false); this.sag(WORTE.meins[t], 1, {}, { wichtig: true }); A.frage(''); this.zeile(); await this.warte(1.0); await T.weg(m, { ...ANSAGEPLATZ, y: TH + .003, ry: -.2, dauer: .4, bogen: .08 });
  }
  async kontraFrage(geber) {
    const A = this.a; if (geber === 1) { const v = schaetze(this.sicht(1).offen, this.trumpf, 0, 1, this.rnd, 140); if (v > 7) { this.h.hauen(); await this.warte(.34); this.sag('kontra', 1, {}, { wichtig: true }); await this.kontraAn(); } return; }
    if (this.auto) return; this.phase = 'kontra'; A.frage('Du gibst. Traust du dich?', [['Leertaste', 'Weiter', 'n'], ['E', 'Kontra! Doppelt oder nur halb', 'j', 1]], (v) => this.entscheid?.(v === 'j')); const j = await new Promise((res) => { this.entscheid = res; }); this.phase = ''; A.frage(''); if (j) { this.sag('dein_kontra', 1, {}, { wichtig: true }); this.knall(.8, 0, .1, false); await this.kontraAn(); }
  }
  async kontraAn() { this.kontra = 2; this.zeile(); this.a.flug('Kontra ×2', this.welt(0, TH + .1, 0), 'knall'); await this.warte(.8); }

  // --- Stich ---
  /** was p sehen darf */
  sicht(p) { const t = this.trumpf ?? 0, deck = (q) => this.unter[q].map((c, i) => c < 0 ? LEER : this.kennt[p].has(c) ? c : VERDECKT); return { t, offen: this.offen.map((a, q) => a.map((c, i) => this.trumpf == null && c < 0 ? VERDECKT : c)), unter: [deck(0), deck(1)], weg: this.weg, dran: p, liegt: this.liegt ?? LEER, slot: this.liegtSlot ?? -1 }; }
  async stich(vor) {
    const { t: T, a: A } = this, zwei = 1 - vor; this.liegt = LEER; this.liegtSlot = -1; const eins = await this.zug(vor); const c1 = this.offen[vor][eins]; await this.legen(vor, eins, false); this.liegt = c1; this.liegtSlot = eins; A.zettel(this.trumpf, (c) => this.wo(c));
    const drauf = await this.zug(zwei), c2 = this.offen[zwei][drauf], win = sticht(c1, c2, this.trumpf) ? zwei : vor, n = augen(c1) + augen(c2); await this.legen(zwei, drauf, win === zwei, n); this.weg.add(c1).add(c2); this.liegt = LEER; A.zettel(this.trumpf, (c) => this.wo(c));
    await this.warte(n > 14 ? .42 : .3); this.stiche[win]++; this.pts = this.pts.map((v, i) => v + (i === win ? n : 0)); A.augen(this.pts); if (n) A.flug('+' + n, this.welt(0, TH + .06, win ? -.16 : .16), win ? 'er' : 'du'); this.ton(win ? n > 14 ? 'boo' : 'card' : n > 14 ? 'coin' : 'pickup', { vol: win ? .2 : n > 14 ? .7 : .4 }); this.rede(win, n, c1, c2, vor);
    const p = HAUFEN[win], k = this.stiche[win] * 2; await Promise.all([c1, c2].map((c, i) => T.weg(T.karten[c], { x: p.x + this.streu(c, .012), y: TH + .0012 + (k - 2 + i) * .0024, z: p.z + this.streu(c + 3, .012), ry: PI / 2 + this.streu(c, .22) - PI / 2, tx: 0, fl: PI, stapel: k - 2 + i, dauer: .3, bogen: .1, warte: i * .05, art: 'beide' })));
    if (!win && n >= 20 && !this.nachschub && this.nr < 12) { this.nachschub = true; this.prosts++; this.a.flug('Noch ein Prost!', this.welt(.5, TH + .1, .3), 'du klein'); this.sag('nachschub', 1, { n: this.wort(n) }, { wichtig: true }); }
    if (win === 1 && n >= 18 && this.schlucke < 2 && !this.h.trinkt && T.kruege[1].voll > .3) { this.schlucke++; this.h.trink({ dauer: .9, schluck: .2, ansatz: () => this.ton('bubble', { vol: .25 }), ende: () => this.zeile() }); }
    await this.umdrehen([[vor, eins], [zwei, drauf]]); if (!this.e61 && max(...this.pts) > 60) { this.e61 = true; const w = this.pts[0] > 60; A.flug('61!', this.welt(0, TH + .15, 0), 'knall'); this.ton(w ? 'cheer' : 'crowd', { vol: w ? .4 : .2, dur: 1.4 }); this.sag(w ? 'du61' : 'er61', 1, {}, { wichtig: true }); this.h.miene(w ? -.5 : 1, { braue: w ? .8 : .4 }); await this.warte(.5); this.tempo = 1.3; }
    if (this.nr === 11 && !this.e61) { this.eng = true; this.sag('eng', .8); if (this.r === 2 || abs(this.siege[0] - this.siege[1]) === 1) this.ctx.audio.music('tense'); } this.drang = this.eng || this.nr > 10 ? klemm((this.nr - 10) / 5, 0, 1) : 0; return win;
  }
  async zug(p) {
    const zuege = erlaubt(this.offen[p], this.liegt, this.trumpf), rest = this.offen[p].filter((c) => c >= 0).length; if (rest === 1) { await this.warte(.28); return zuege[0]; }
    if (p === 1) { const H = this.h; H.schau(0, TH, -.3); H.denkt = zuege.length > 1 && !H.trinkt; const s = this.sicht(1), P = H.pegel, k = this.kopf = new Kopf(s, { rnd: this.rnd, welten: max(10, 20 - P * 2), tiefe: 1, wackel: 24 + min(PEGEL, P) * 5, endspiel: P > 1 ? 3 : 4 }), t0 = this.uhr, soll = zuege.length < 2 ? .3 : .5 + Math.random() * .45; this.phase = 'er'; while (!(k.fertig && this.uhr - t0 >= soll) && this.uhr - t0 < 1.7 || !k.n && zuege.length > 1) await this.warte(.05); this.kopf = null; H.denkt = false; this.phase = ''; const w = k.wahl(); this.meinung = w.wert; return w.slot; }
    this.stillT = 0; this.phase = 'zug'; this.ok = zuege; if (!zuege.includes(this.wahl.i) || this.wahl.p) this.wahl = { p: 0, i: zuege.reduce((b, i) => abs(i - this.wahl.i) < abs(b - this.wahl.i) ? i : b, zuege[0]) }; if (this.liegt >= 0) { const kl = klasse(this.liegt, this.trumpf); if (zuege.length < rest || klasse(this.offen[0][zuege[0]], this.trumpf) === kl) this.tipp('bedienen', { F: kl === 4 ? 'Trumpf' : FARBEN[kl] }); } if (!this.getippt.has('bedienen') || this.liegt < 0) this.tipp('rang'); if (this.nr > 2 && this.liegt < 0) this.tipp('prost'); this.frisch();
    const i = this.auto ? (await this.warte(.05), this.auto(this.sicht(0))) : await new Promise((res) => { this.entscheid = res; }); this.phase = ''; this.a.lupe(null); this.a.frage(''); for (const m of this.t.karten) m.userData.zielton = 1; this.t.glanzZiel.fill(0); return i;
  }
  async legen(p, i, gewinnt, n = 0) {
    const T = this.t, c = this.offen[p][i], m = T.karten[c], bube = rang(c) === 7, w = gewinnt && n >= 20 ? 1 : gewinnt && bube && n > 3 ? .9 : bube ? .7 : gewinnt && n >= 10 ? .62 : augen(c) > 9 ? .45 : .22, x = p ? .092 : -.092, z = p ? -.028 : .028; this.offen[p][i] = LEER; if (p) { this.h.greif(m); await this.warte(.1); } else this.h.schau(m.userData.x, TH, .3); if (w > .6) this.ton('whoosh', { vol: .3 }); const u = m.userData;
    if (w >= .9) await T.weg(m, { x: (u.x + x) / 2, y: TH + .3, z: (u.z + z) / 2, tx: p ? -.35 : .35, dauer: .2, art: 'raus' }); await T.weg(m, { x, y: TH + .0022, z, ry: (p ? .1 : -.09) + this.streu(c, .16), tx: 0, dauer: w >= .9 ? .12 : .24, bogen: w >= .9 ? 0 : .07 + w * .1, art: w > .4 ? 'knall' : 'beide' }); this.ton('card', { vol: .45 + w * .4, rate: 1.08 - w * .25 }); this.knall(w, x, z); this.h.los();
    if (c === 7) this.sag(p ? 'mein_alter' : 'alter', .85);
  }
  async umdrehen(l) {
    const T = this.t, w = []; let k = 0; for (const [p, i] of l) { const c = this.unter[p][i]; if (c < 0) continue; const m = T.karten[c]; this.unter[p][i] = LEER; w.push(T.weg(m, { ...this.ziel(p, i, true, c), fl: 0, dauer: .3, bogen: .1, warte: k++ * .1, art: 'beide', start: () => this.ton('card', { vol: .4, rate: 1.25 }) }).then(() => { this.offen[p][i] = c; this.kennt[0].delete(c); this.a.merk(`${p}${i}`, null); if (augen(c) >= 10 || rang(c) === 7) { this.a.flug(rang(c) === 7 ? 'Bube!' : RANGNAMEN[rang(c)] + '!', this.welt(m.userData.x, TH + .05, m.userData.z), p ? 'er klein' : 'du klein'); if (!p) this.ton('sparkle', { vol: .4 }); this.sag(p ? 'glueck' : 'dein_glueck', .3); if (p) this.h.miene(1, { braue: .7 }); } else if (p && !augen(c) && rang(c) === 0) { this.sag('pech', .3); this.h.miene(-.4, { braue: -.3 }); } })); }
    if (w.length) { this.tipp('drehen'); await Promise.all(w); this.a.zettel(this.trumpf, (c) => this.wo(c)); }
  }
  rede(win, n, c1, c2, vor) {
    const H = this.h, d = { n: this.wort(n) }; if (win) { if (n >= 14) { H.miene(1, { braue: .5 }); if (n >= 20) H.lachen(1.3); this.sag('er_gross', .75, d); } else if (!n) this.sag('er_null', .3); else this.sag('er_klein', .22); } else if (n >= 14) { H.miene(-.7, { braue: .9, zorn: -.4 }); this.sag('du_gross', .75, d); } else this.sag('du_klein', .22);
  }
  wort(n) { return ['Null', 'Ein', 'Zwei', 'Drei', 'Vier', 'Fünf', 'Sechs', 'Sieben', 'Acht', 'Neun', 'Zehn', 'Elf', 'Zwölf', 'Dreizehn', 'Vierzehn', 'Fünfzehn', 'Sechzehn', 'Siebzehn', 'Achtzehn', 'Neunzehn', 'Zwanzig', 'Einundzwanzig', 'Zweiundzwanzig'][n] ?? String(n); }

  // --- Prost: anstoßen, spicken, erwischt werden ---
  prost() {
    if (this.prosts < 1 || this.h.trinkt || this.phase !== 'zug') return; this.prosts--; this.ok2 = this.ok; this.phase = 'prost'; const { a: A, h: H, t: T } = this, mein = T.kruege[0]; this.t.glanzZiel.fill(0); A.lupe(null); A.frage(''); A.tipp(0); this.kam('prost'); this.sag('prost', 1, {}, { wichtig: true }); mein.frei = true; this.meinKrug = { t: 0 }; 
    H.trink({ anstossen: true, dauer: 2.3 + Math.random() * 1.5, schluck: .34, klirr: () => { this.ton('glass', { vol: .8 }); this.ctx.cam.shake?.(.1); for (let i = 0; i < 12; i++) T.krume(0, 1.16, -.1, .8, '#fffaf0', .005); mein.ziel = max(.06, mein.voll - .3); },
      ansatz: () => { this.spick = true; this.ton('bubble', { vol: .5 }); A.auge('Er trinkt! Karte antippen und halten', false); }, warnung: () => { A.auge('Ein Auge ist offen!', true); this.ton('squeak', { vol: .35, rate: 1.4 }); }, ende: () => { A.auge(null); this.spick = false; this.zeile(); this.a.flug('Pegel +1', this.welt(-.3, TH + .3, -.5), 'du klein'); const e = this.hebt && this.hebt.k > .12; this.schwips = 1; A.schaum(true); this.warte(.9).then(() => A.schaum(false)); this.ton('bubble', { vol: .35, rate: .7 }); if (e) this.erwischt().catch((x) => console.error('[skat]', x)); else this.warte(.5).then(() => { this.sag('danach', 1, {}, { wichtig: true }); this.zurueckZumZug(); }); } });
  }
  zurueckZumZug() { this.kam('tisch'); this.ok = this.ok2; this.phase = 'zug'; this.wahl.p = 0; if (!this.ok.includes(this.wahl.i)) this.wahl.i = this.ok[0]; this.frisch(); }
  async erwischt() {
    const H = this.h; this.phase = 'erwischt'; this.kam('wolfgang'); H.hauen(); H.miene(-.9, { zorn: 1, braue: -.6, t: 3 }); this.ton('whistle', { vol: .25 }); await this.warte(.33); this.sag('erwischt', 1, {}, { wichtig: true }); this.a.flug('Erwischt!', this.welt(0, TH + .2, 0), 'knall'); await this.warte(1.15); this.kam('prost');
    const l = []; for (const p of [0, 1]) for (let i = 0; i < 8; i++) if (this.unter[p][i] >= 0 && !this.kennt[1].has(this.unter[p][i])) l.push([p, i]); if (l.length) { const m = l.filter((x) => !x[0]), [p, i] = wahl(m.length ? m : l); this.erHebt = { p, i, k: 0, t: 0 }; H.schau(platz(p, i).x, TH, platz(p, i).z); H.nah = true; this.ton('card', { vol: .5 }); await this.warte(1.15); this.kennt[1].add(this.unter[p][i]); H.nah = false; H.miene(1, { braue: .8 }); H.lachen(.8); await this.warte(.35); } this.zurueckZumZug();
  }
  /** Wolfgang lenkt ab und spickt selbst. Wer rechtzeitig „Finger weg!" ruft, darf bei ihm nachsehen. */
  async schwan() {
    const H = this.h, A = this.a, l = []; this.schwanNr = 99; for (let i = 0; i < 8; i++) if (this.unter[0][i] >= 0 && !this.kennt[1].has(this.unter[0][i])) l.push(i); if (!l.length) return;
    this.ok2 = this.ok; this.phase = 'schwan'; this.greift = false; this.t.glanzZiel.fill(0); for (const m of this.t.karten) m.userData.zielton = 1; A.lupe(null); A.frage(''); A.tipp(0); this.sag(this.ctx.edition?.winter && Math.random() < .5 ? 'schwan_eis' : 'schwan', 1, {}, { wichtig: true, ohneBlick: true }); H.denkt = false; H.schau(2.4, 1.3, -1.6); this.ton('notify', { vol: .3 }); await this.warte(.9 + Math.random() * .5);
    const i = wahl(l), c = this.unter[0][i], q = platz(0, i); this.erHebt = { p: 0, i, k: 0, t: 0, d: 1.35 }; this.greift = true; H.greif(this.t.karten[this.offen[0][i] >= 0 ? this.offen[0][i] : c]); H.nah = true; this.ton('card', { vol: .55, rate: .8 }); A.auge(this.g.input.finger ? 'Er spickt! Schnell antippen!' : 'Er spickt bei dir!', true); const da = await new Promise((res) => { this.stopp = res; this.warte(1.35).then(() => res(false)); }); this.stopp = null; this.greift = false; A.auge(null); H.los(); H.nah = false;
    if (da) { if (this.erHebt) this.erHebt.t = max(this.erHebt.t, this.erHebt.d); this.knall(.75, q.x, .15, false); this.ton('whistle', { vol: .3 }); A.flug('Ertappt!', this.welt(0, TH + .2, 0), 'knall'); H.miene(-.5, { braue: 1, t: 2.4 }); this.sag('ertappt', 1, {}, { wichtig: true }); await this.warte(.7); let b = -1, w = -1; for (let k = 0; k < 8; k++) { const x = this.unter[1][k]; if (x >= 0 && !this.kennt[0].has(x)) { const v = augen(x) + (rang(x) === 7 ? 12 : 0); if (v > w) { w = v; b = k; } } }
      if (b >= 0) { const x = this.unter[1][b]; this.erHebt = { p: 1, i: b, k: 0, t: 0, d: 1.3, dir: 1 }; this.ton('card', { vol: .5 }); await this.warte(.35); this.kennt[0].add(x); A.lupe(x); this.ton('sparkle', { vol: .5 }); await this.warte(1.2); A.lupe(null); } }
    else { this.kennt[1].add(c); H.miene(1, { braue: .8, t: 2 }); H.lachen(.9); this.sag('schwan_ok', 1, {}, { wichtig: true }); this.ton('laugh', { vol: .2 }); await this.warte(.6); }
    this.zurueckZumZug();
  }
  /** Stapel (p,i) um den fernen (dir 1) oder nahen (dir -1) Rand hochklappen */
  klappe(p, i, k, dir = 1) {
    const c = this.unter[p][i], o = this.offen[p][i]; if (c < 0) return; const a = k * 2.02, q = platz(p, i), zf = q.z - dir * CH / 2; for (const [x, dy] of [[c, .0016], [o, .0046]]) { if (x < 0) continue; const m = this.t.karten[x], u = m.userData; if (u.weg) continue; if (k < .004) { this.t.setze(m, { ...this.ziel(p, i, x === o, x), fl: x === o ? 0 : PI }); u.ohneSchatten = false; continue; } u.ohneSchatten = k > .5; this.t.setze(m, { x: q.x, y: TH + dy * max(.2, cos(a)) + CH / 2 * sin(a), z: zf + dir * (CH / 2 * cos(a) - dy * sin(a)), tx: -a * dir, ry: 0 }); }
  }
  heben(dt) {
    const w = this.wahl, H = this.hebt; if (this.spick && this.halt2 && this.unter[w.p]?.[w.i] >= 0 && (!H || H.p === w.p && H.i === w.i || H.k <= 0)) { if (!H || H.k <= 0) this.hebt = { p: w.p, i: w.i, k: 0 }; const h = this.hebt; if (!h.k) this.ton('card', { vol: .4, rate: .8 }); h.k = min(1, h.k + dt / .42); h.auf = true; } else if (H) { H.auf = false; H.k -= dt / .2; if (H.k < .7) this.a.lupe(null); if (H.k <= 0) { this.klappe(H.p, H.i, 0); this.hebt = null; this.ton('card', { vol: .35 }); } }
    const h = this.hebt; if (h) { const e = h.k * h.k * (3 - 2 * h.k); this.klappe(h.p, h.i, e); if (h.k > .7) { const c = this.unter[h.p][h.i]; if (!this.kennt[0].has(c)) { this.kennt[0].add(c); this.ton('sparkle', { vol: .5 }); } this.a.lupe(c); } }
    const E = this.erHebt; if (E) { E.t += dt; const D = E.d ?? .9; E.k = E.t < D ? min(1, E.t / .3) : max(0, 1 - (E.t - D) / .2); this.klappe(E.p, E.i, E.k * E.k * (3 - 2 * E.k), E.dir ?? -1); if (E.t > D + .22) { this.klappe(E.p, E.i, 0); this.erHebt = null; } }
  }

  // --- Runden- und Spielende ---
  async rundenEnde(geber) {
    const [d, e] = this.pts, A = this.a, H = this.h, du = d > 60 || d === 60 && geber === 0, k = this.kontra, plus = du ? (d + RUNDE) * k : k > 1 ? Math.round(d / 2) : d; this.siege[du ? 0 : 1]++; this.summe += plus; this.tempo = 1; this.zeilen.push([d, e, this.kontra > 1]); this.a.e.prost.classList.add('sk-aus'); A.tipp(0); A.zettel(null); await this.warte(.3); this.kam('zettel'); await this.warte(.45); this.schreib(); this.ton('cut', { vol: .25, rate: 1.6 }); A.siege(this.siege); await this.warte(.55); this.schwips = 0;
    this.zeile(); A.flug(`+${plus} Punkte`, this.welt(-.56, TH + .02, .2), du ? 'du' : 'er'); this.ton(du ? 'success' : 'fail', { vol: .6 }); await this.warte(.35); if (du || k > 1) A.flug(du ? `${k > 1 ? 'Kontra doppelt! ' : ''}Runde +${RUNDE}` : 'Kontra: nur halb', this.welt(-.56, TH + .02, .34), du ? 'du klein' : 'er klein'); await this.warte(.8); this.kam('wolfgang'); this.ctx.audio.music('river'); this.drang = 0; if (du) { H.miene(-.6, { braue: .6, t: 3 }); this.sag(!this.stiche[1] ? 'schwarz' : e < 30 ? 'du_schneider' : 'du_runde', 1, {}, { wichtig: true }); } else { H.miene(1, { braue: .4, t: 3 }); H.lachen(1.4); this.sag(!this.stiche[0] ? 'schwarz' : d < 30 ? 'er_schneider' : 'er_runde', 1, {}, { wichtig: true }); } await this.warte(2.3);
  }
  async schluss() {
    const du = this.siege[0] > this.siege[1], H = this.h, null2 = du && !this.siege[1]; if (null2) this.summe += ZUNULL; this.kam('weit'); this.a.e.oben.classList.add('sk-aus'); if (du) { this.ton('applause', { vol: .5 }); this.garten.jubel?.(); for (let i = 0; i < 54; i++) this.warte(i * .02).then(() => this.t.krume((Math.random() - .5) * 1.5, TH + .05, (Math.random() - .5) * .8, 2.6, wahl(['#d9a441', '#b5392b', '#2b7049', '#f3ead6', '#3f7fa0']), .017)); H.miene(.2, { braue: .9, t: 6 }); } else { H.miene(1, { t: 6 }); H.lachen(2); if (H.t.kruege[1].voll > .2) H.trink({ dauer: 1.2, schluck: .5 }); } this.sag(du ? 'du_partie' : 'er_partie', 1, {}, { wichtig: true }); this.ctx.save.set('skat.tipps', this.tippAn && !this.gelernt()); this.ctx.save.set('skat.pech', du ? 0 : this.ctx.save.get('skat.pech', 0) + 1); await this.warte(2.6);
    const [a, b] = this.siege, s = this.summe, z = `${a}:${b} nach Runden${null2 ? `, dafür ${ZUNULL} Punkte extra` : ''}.`; this.phase = 'aus'; this.kam('karte'); this.a.e.blase.classList.remove('an'); this.g.finish(s, { text: { de: `${z} ${du ? null2 ? 'Wolfgang sucht seine Brille und eine Ausrede.' : 'Wolfgang will Revanche. Und seine Brille.' : b === 2 && a ? 'Knapp. Wolfgang nennt das Erfahrung.' : 'Wolfgang erzählt es schon der Kellnerin.'}` }, siege: [a, b], won: du });
  }
  gelernt() { return this.getippt.size >= 4; }

  // --- Eingabe ---
  /** Welche Karte, welcher Deckel liegt unter dem Zeiger? */
  treffer() {
    const c = this.ctx.camera, v = this.v.set(this.maus.x / innerWidth * 2 - 1, 1 - this.maus.y / innerHeight * 2, .5).unproject(c), o = this.root.worldToLocal(this.v2.copy(c.position)), ox = o.x, oy = o.y, oz = o.z; this.root.worldToLocal(v); const dy = v.y - oy; if (dy > -1e-5) return null; const k = (TH + .004 - oy) / dy, x = ox + (v.x - ox) * k, z = oz + (v.z - oz) * k;
    if (this.phase === 'ansage') { for (let i = 0; i < 5; i++) if ((x - (i - 2) * .2) ** 2 + z * z < .0095) return { t: i }; return null; } for (const p of [0, 1]) if (abs(z - (p ? -REIHE : REIHE)) < CH / 2 + .03) { const i = Math.round(x / .163 + 3.5); if (i >= 0 && i < 8 && abs(x - platz(p, i).x) < .082) return { p, i }; } return null;
  }
  eingabe(dt) {
    const I = this.g.input, A = this.a, an = (a) => I.pressed(a); if (I.locked) I.unlock(); const ph = this.phase, tr = this.maus.da && ph ? this.treffer() : null, bewegt = this.maus.x !== this.maus.ax || this.maus.y !== this.maus.ay || this.klick; this.maus.ax = this.maus.x; this.maus.ay = this.maus.y; const klick = this.klick; this.klick = false; if (klick) this.klickT = .2; this.klickT = max(0, (this.klickT ?? 0) - dt);
    let sx = 0, sy = 0; const x = I.axis('x'), y = I.axis('y'), r = abs(x) > .55 ? Math.sign(x) : 0, ry = abs(y) > .55 ? Math.sign(y) : 0; if (r) { if (r !== this.rx) { sx = r; this.rt = .3; } else if ((this.rt -= dt) < 0) { sx = r; this.rt = .11; } } this.rx = r; if (ry && ry !== this.ry) sy = ry; this.ry = ry; if (sx || sy) this.maus.da = false;
    const ok = an('jump') || an('enter') || an('use') || an('fire') && !this.klickT, haelt = I.down('jump') || I.down('enter') || I.down('use') || this.halt && (tr || this.hebt); this.halt2 = haelt; if (an('horn')) { this.tippAn = !this.tippAn; this.ctx.save.set('skat.tipps', this.tippAn); this.getippt.clear(); if (!this.tippAn) A.tipp(0); this.g.toast(this.tippAn ? 'Tipps sind an.' : 'Tipps sind aus. Wolfgang nickt anerkennend.'); this.ton('click'); }
    if (ph === 'schwan') { const E = this.erHebt; this.zeiger(this.greift); if (this.greift && (an('talk') || this.willProst || klick && (this.tippt || !tr || tr.p === 0 && tr.i === E?.i))) this.stopp?.(true); } else if (ph === 'ansage') {
      let n = this.wahlT; const vor = n; if (sx) n = (n + sx + 5) % 5; if (tr && bewegt) n = tr.t; if (n !== this.wahlT) { this.wahlT = n; this.ton('hover', { vol: .5 }); this.frisch(); } if (ok || klick && tr && !(this.tippt && vor !== tr.t)) { this.ton('click'); this.entscheid(this.wahlT); } this.zeiger(!!tr);
    } else if (ph === 'kontra') { this.zeiger(false); if (an('talk')) this.entscheid(true); else if (ok) this.entscheid(false); }
    else if (ph === 'zug') {
      this.stillT += dt; if (this.nr >= this.schwanNr && this.nr < 12 && this.stillT > 1.1 && !this.h.trinkt && !this.hebt && !klick && !ok) { this.schwan().catch((e) => { console.error('[skat]', e); this.zurueckZumZug(); }); return; }
      if (this.stillT > 14) { this.stillT = 0; this.sag('warten', 1); this.h.denkt = false; }
      const w = this.wahl, vor = w.i; let n = vor; if (sx) { for (let k = 0; k < 8; k++) { n = (n + sx + 8) % 8; if (this.offen[0][n] >= 0) break; } } if (tr && bewegt && !tr.p && this.offen[0][tr.i] >= 0) n = tr.i; if (n !== w.i) { w.i = n; this.ton('hover', { vol: .5 }); this.frisch(); } this.zeiger(tr && !tr.p && this.ok.includes(tr.i)); A.lupe(tr && this.offen[tr.p][tr.i] >= 0 && (tr.p || !this.maus.da) ? this.offen[tr.p][tr.i] : null);
      if ((an('talk') || this.willProst) && this.prosts > 0 && !this.h.trinkt) { this.willProst = false; this.prost(); return; }
      if (ok || klick && tr && !tr.p && this.offen[0][tr.i] >= 0 && !(this.tippt && vor !== tr.i)) { // Finger: erst wählen, dann legen
        if (this.ok.includes(w.i)) { this.ton('click', { vol: .4 }); this.entscheid(w.i); } else { const k = klasse(this.liegt, this.trumpf); A.wackel(`Du musst ${k === 4 ? 'Trumpf' : FARBEN[k]} bedienen!`); this.ruettel = { c: this.offen[0][w.i], t: .3 }; this.ton('wood', { vol: .5, rate: .8 }); this.sag('bedienen', .3); this.warte(1.5).then(() => { if (this.phase === 'zug') this.frisch(); }); } }
    } else if (ph === 'prost') { const w = this.wahl; if (!this.hebt) { if (sx) w.i = (w.i + sx + 8) % 8; if (sy) w.p = sy > 0 ? 1 : 0; if (tr && bewegt) { w.p = tr.p; w.i = tr.i; } } this.zeiger(this.spick && tr && this.unter[tr.p][tr.i] >= 0); }
    else this.zeiger(false);
    this.willProst = false; const P = this.prosts > 0; const S = ph === 'schwan'; A.prost(`<kbd>${this.taste('talk')}</kbd>${S ? 'Finger weg!' : this.prosts > 1 ? `Prost! ×${this.prosts}` : 'Prost!'}`, S ? this.greift : P && ph === 'zug' && !this.h.trinkt, S ? this.greift : P && ph === 'zug' && this.nr > 3);
  }
  taste(a) { const l = this.g.input.label(a); return typeof l === 'object' ? l.de : l; }
  zeiger(an) { const s = an ? 'pointer' : 'default'; if (this.zs !== s) { this.zs = s; this.ctx.canvas.style.cursor = s; } }
  /** Hervorhebungen und Zeile unten neu setzen */
  frisch() {
    const T = this.t, A = this.a; if (this.phase === 'ansage') { const t = this.wahlT, l = this.offen[0], n = l.filter((c) => c >= 0 && klasse(c, t) === 4).length; for (let i = 0; i < 8; i++) { const c = l[i], an = c >= 0 && klasse(c, t) === 4; T.glanzZiel[i] = an ? 1 : 0; if (c >= 0) T.karten[c].userData.zielton = an ? 1 : .62; } A.frage(`${svg(t, 22, t > 1 && t < 4 ? '#ff8b72' : '#f7efdd')} ${t === GRAND ? 'Grand: nur die Buben' : FARBEN[t]} · ${n === 0 ? 'kein Trumpf' : n === 1 ? 'ein Trumpf' : n + ' Trümpfe'} in Sicht`, [[this.g.input.lastDevice === 'gamepad' ? 'A' : 'Leertaste', 'Ansagen', 'j', 1]], () => this.entscheid?.(this.wahlT)); return; }
    if (this.phase !== 'zug') return; for (let i = 0; i < 8; i++) { const c = this.offen[0][i], ok = this.ok.includes(i); T.glanzZiel[i] = ok ? i === this.wahl.i ? 1.5 : .5 : 0; if (c >= 0) T.karten[c].userData.zielton = ok ? 1 : .5; } const k = this.liegt >= 0 ? klasse(this.liegt, this.trumpf) : -1, muss = k >= 0 && klasse(this.offen[0][this.ok[0]], this.trumpf) === k; A.frage(k < 0 ? 'Du kommst raus' : muss ? `${k === 4 ? 'Trumpf' : FARBEN[k]} bedienen` : 'Nichts zu bedienen: stechen oder abwerfen');
  }

  // --- jedes Bild ---
  leben(dt) {
    this.uhr += dt; const { t: T, h: H, a: A, ctx } = this, sky = ctx.sky; if (this.abendZiel) { if (sky.hour < this.abendZiel && sky.hour > 12) sky.speed = 95; else { sky.speed = this.skyTempo ?? 1; this.abendZiel = null; } } const ab = klemm(1 - ((sky.sunDir?.y ?? .6) - .02) / .36, 0, 1); T.abend = ab;
    this.redet = max(0, (this.redet ?? 0) - dt); if (this.blickT > 0) { this.blickT -= dt; if (this.blickT <= 0) H.schau(0, TH, .1); } this.schwips = max(0, this.schwips - dt / 7); if (this.tippT > 0) { this.tippT -= dt; if (this.tippT <= 0) A.tipp(0); }
    // gewählte Karte hebt sich
    for (let i = 0; i < 8; i++) { const c = this.offen[0][i]; if (c < 0) continue; const m = T.karten[c], u = m.userData; if (u.weg || this.hebt && !this.hebt.p && this.hebt.i === i || this.erHebt) continue; const an = this.phase === 'zug' && this.wahl.i === i || this.phase === 'ansage' && T.glanzZiel[i] > 0, ok = an && (this.phase === 'ansage' || this.ok.includes(i)), y = TH + .0046 + (ok ? .03 : an ? .006 : 0), k = 1 - Math.exp(-18 * dt), z = this.ziel(0, i, true, c); u.y += (y - u.y) * k; u.tx += ((ok ? .2 : 0) - u.tx) * k; u.x = z.x; if (this.ruettel?.c === c) { this.ruettel.t -= dt; u.x += sin(this.ruettel.t * 60) * .008 * max(0, this.ruettel.t) / .3; if (this.ruettel.t <= 0) this.ruettel = null; } T.setze(m, {}); }
    if (this.phase === 'ansage') T.deckel.forEach((m, i) => { const u = m.userData; if (u.weg) return; const an = i === this.wahlT, k = 1 - Math.exp(-16 * dt); u.y += (TH + (an ? .05 : .003) - u.y) * k; u.tx += ((an ? .5 : 0) - u.tx) * k; u.gr += ((an ? 1.3 : 1.12) - u.gr) * k; T.setze(m, {}); });
    if (this.phase === 'prost' && this.spick) { const w = this.wahl; for (let i = 0; i < 8; i++) T.glanzZiel[i] = !w.p && w.i === i && this.unter[0][i] >= 0 ? 1.2 : 0; } this.heben(dt); this.krug(dt); T.update(dt, dt); H.update(dt, this.uhr); this.garten.update(dt, this.uhr, ab); A.update(dt, H.mund(this.v2));
    for (const p of [0, 1]) for (let i = 0; i < 8; i++) { const c = this.unter[p][i]; if (c >= 0 && this.kennt[0].has(c) && !(this.hebt?.p === p && this.hebt.i === i)) { const q = platz(p, i); A.merk(`${p}${i}`, c, this.welt(q.x, TH + .01, q.z + (p ? .145 : -.145))); } else if (A.merker.size) A.merk(`${p}${i}`, null); }
  }
  /** eigener Krug: anstoßen, Schluck, abstellen */
  krug(dt) {
    const k = this.t.kruege[0], K = this.meinKrug; if (!K) return; K.t += dt; const t = K.t; let x = k.x, y = TH, z = k.z, th = 0; if (t > .15 && t < 1.0) { x = .065; y = 1.0; z = -.03; } else if (t >= 1.0 && t < 1.75) { x = .5; y = 1.28; z = .5; th = -.9; } const a = 1 - Math.exp(-11 * dt), g = k.g; g.position.x += (x - g.position.x) * a; g.position.y += (y - g.position.y) * a; g.position.z += (z - g.position.z) * a; K.th = (K.th ?? 0) + (th - (K.th ?? 0)) * a; g.rotation.set(-K.th, k.ry, 0); if (t > 2.5) { this.meinKrug = null; k.frei = false; g.position.set(k.x, TH, k.z); g.rotation.set(0, k.ry, 0); this.ton('wood', { vol: .3 }); }
  }
  update(dt) {
    for (const w of this.warter) w.t -= dt * this.tempo; const f = this.warter.filter((w) => w.t <= 0); if (f.length) { this.warter = this.warter.filter((w) => w.t > 0); for (const w of f) w.res(); } this.kopf?.schritt(this.tempo > 2 ? 12 : 4.5); this.eingabe(dt); this.leben(dt * this.tempo);
  }
}

export default {
  id: 'skat', cat: 'stadt', wette: true,
  name: { de: 'Skat mit Opa Wolfgang', en: 'Skat with Grandpa Wolfgang' }, desc: { de: 'Offiziersskat zu zweit im Biergarten. Wolfgang ist seit 1971 ungeschlagen, behauptet er. Zwei Rundensiege reichen. Deine Augen sind deine Punkte, jeder Rundensieg bringt 50 dazu.', en: 'Two-player Skat in the beer garden. Best of three rounds, every card point counts.' },
  how: [{ keys: 'Maus / ← →', de: 'Karte wählen', en: 'Choose a card' }, { keys: 'Klick / Leertaste', de: 'Ausspielen', en: 'Play it' }, { keys: 'E', de: 'Prost! Er trinkt, du spickst. Sonst: Finger weg!', en: 'Cheers! He drinks, you peek' }, { keys: 'H', de: 'Tipps an und aus', en: 'Hints on and off' }],
  place: { x: +(ORT.x + sin(ORT.h) * 2.6).toFixed(1), z: +(ORT.z + cos(ORT.h) * 2.6).toFixed(1), heading: ORT.h }, radius: 3, hour: STUNDE[0], weather: 'clear', countdown: false,
  score: { unit: { de: 'Punkte', en: 'points' }, better: 'high', medals: [80, 250, 305] },
  async load(g) { g.s = new Partie(g); await g.s.laden(); },
  start(g) { g.s.spiele().catch((e) => { console.error('[skat]', e); if (!g.s.tot) g.fail({ de: 'Der Tisch hat gewackelt. Karten überall.', en: 'The table wobbled. Cards everywhere.' }); }); },
  update(g, dt) { g.s.update(dt); },
  stop(g) { g.s.ende?.(); },
};
