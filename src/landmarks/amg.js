// Fremde Garage in der Gustav-Adolf-Straße: hinter dem grünen Tor steht die Sportlimousine von Rocco (src/vehicles/amg.js; die Mission dazu: story/max.js), und der ist auch zum Klauen da. Gebaut wird in lib-amg.js, hier steht, was passiert.
//   Knacken   Benutzen vor dem Tor, gut eine Sekunde, dann schwingt es auf. Alarm und Warnblinker laufen ein paar Sekunden, am Haus gehen die Lichter an, aus dem Fenster ruft jemand, und Bolle bekommt eine Meldung (traffic-police.js, gemeldet): eine lockere Verfolgung, die man leicht abhängt.
//   Danach    Weit weg fällt das Tor zu. Vier Minuten, nachdem der Wagen hinaus ist, steht ein neuer da; bis dahin hängt ein Zettel am Tor. Wer den Wagen zurückbringt, kann ihn noch einmal klauen.
//   Ruhe      In Minispielen, Kapiteln und Aufträgen gibt es weder Knopf noch Marke. Wer dann drinnen steht, kommt trotzdem hinaus.
// ctx.amg = { offen 0..1, knacken(), auf(), zu(), drin() -> Fahrzeuge im Raum, wagen() -> alle Wagen dieser Art in der Stadt }
import * as THREE from 'three';
import { bauen, ORT, F, RAUM, TOR } from './lib-amg.js';
import { ersetze } from './lib-hundert.js';
import { edition } from '../core/edition.js';
import { HALLE } from '../vehicles/car-models.js';

const KNACK = 1.5, DAUER = .85, PLATZ = [0, 3.95], NAH = 75, WEG = 60, NEU = 240, ALARM = 7.5, C = Math.cos(ORT.rot), S = Math.sin(ORT.rot), TYP = 'amg', MARKE = 'amg:garage', RUFER = 'Aus dem Fenster';
const quer = (x, z) => (x - ORT.x) * C - (z - ORT.z) * S, tief = (x, z) => (x - ORT.x) * S + (z - ORT.z) * C /* Welt -> örtlich x und z */, welt = (x, z) => [ORT.x + x * C + z * S, ORT.z - x * S + z * C];
const NAME = { de: 'Roccos Sportlimousine (zum Klauen)' }, BLICK = new THREE.Vector3(welt(1.4, 0)[0], F + 1.2, welt(0, -6)[1]);
const RUFE = {
  tag: ['He! Der ist zum Angucken da, nicht zum Anfassen!', 'Die Garage hat eine Klingel! Einbrechen kann ja jeder!', 'Finger weg! Der gehört meinem Untermieter, und der wohnt da mit drin!', 'Hallo?! Wenn du schon klaust, nimm wenigstens den Müll mit runter!'],
  nacht: ['Weißt du, wie spät es ist? Klau gefälligst tagsüber!', 'Ruhe da unten! Ach so, Diebstahl. Dann bitte leise!', 'Ich steh hier im Nachthemd! Wehe, das lohnt sich nicht!', 'Mach wenigstens das Licht aus, wenn du fertig bist!'],
  winter: ['Der hat noch Sommerreifen drauf, du Weihnachtsmann!', 'Der Weihnachtsmann bringt was, der holt nichts ab!'],
};
const NACHRUF = ['Und tanken nicht vergessen! Super Plus!', 'Der Sitz war auf Rocco eingestellt! Der wird traurig!', 'Die Klorolle bleibt drin, hörst du? Die ist von Oma!', 'Um acht ist der wieder da! Rocco muss zum Chor!'], ZURUECK = ['Na also. Und? Getankt?', 'Zurückgebracht! Das hat hier noch keiner gemacht. Bäcker war auch offen?', 'Geht doch. Schuhe abgetreten, bevor du eingestiegen bist?'];
const LEER = ['„Leer! Danke auch. Der Neue kommt. Diesmal bitte klingeln.“', '„Leer!“ steht da. Und klein darunter: „Fahrrad ist auch weg. Das war aber ich.“'];
const stapel = new Map(), zieh = (L) => { let b = stapel.get(L); if (!b?.length) stapel.set(L, b = L.map((_, i) => i).sort(() => Math.random() - .5)); return { de: L[b.pop()] }; };

function klaenge(audio) {
  const rausch = (ac, d) => { const b = ac.createBuffer(1, ac.sampleRate * d | 0, ac.sampleRate), x = b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; const s = ac.createBufferSource(); s.buffer = b; return s; }, fertig = (d, L) => ({ dur: d, stop() { for (const s of L) try { s.stop(); } catch { /* aus */ } } });
  const klack = (ac, out, L, z, f, v, d, q = 4) => { const k = rausch(ac, d), b = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(0, t); g.gain.setValueAtTime(v, t + z); g.gain.exponentialRampToValueAtTime(.001, t + z + d); k.connect(b).connect(g).connect(out); k.start(t + z); L.push(k); };
  const wumms = (ac, out, L, z, f, v, d) => { const e = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + z; e.frequency.setValueAtTime(f, t); e.frequency.exponentialRampToValueAtTime(f * .42, t + d * .6); g.gain.setValueAtTime(0, ac.currentTime); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); e.connect(g).connect(out); e.start(t); e.stop(t + d + .05); L.push(e); };
  audio.register?.('amg:knack', (ac, out) => { const L = []; for (const [z, f, v] of [[0, 2300, .6], [.22, 3100, .5], [.36, 2600, .6], [.66, 1900, .8], [.8, 3300, .5], [1.05, 2400, .7], [1.2, 1700, .9]]) { klack(ac, out, L, z, f, v, .05, 9); wumms(ac, out, L, z, 210, v * .25, .07); } return fertig(1.35, L); }, { ref: 5, max: 40, db: -14 });
  audio.register?.('amg:tor', (ac, out) => { const L = [], t = ac.currentTime, o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(); klack(ac, out, L, 0, 900, 1, .14, 1.2); wumms(ac, out, L, 0, 130, .9, .25); o.type = 'sawtooth'; o.frequency.setValueAtTime(310, t + .08); o.frequency.linearRampToValueAtTime(540, t + .5); o.frequency.linearRampToValueAtTime(390, t + .8); f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 6; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.22, t + .16); g.gain.linearRampToValueAtTime(.12, t + .6); g.gain.linearRampToValueAtTime(0, t + .84); o.connect(f).connect(g).connect(out); o.start(t); o.stop(t + .9); L.push(o); klack(ac, out, L, .84, 620, 1, .2, 1); wumms(ac, out, L, .84, 96, 1, .34); klack(ac, out, L, 1.05, 760, .4, .1, 2); return fertig(1.3, L); }, { ref: 7, max: 90, db: -9 });
  // Alarm: Hupe im Wechsel mit einem Zweitonheuler
  audio.register?.('amg:alarm', (ac, out) => { const L = [], t = ac.currentTime, h = ac.createBiquadFilter(), g = ac.createGain(), w = ac.createGain(); h.type = 'lowpass'; h.frequency.value = 2600; g.gain.value = w.gain.value = 0; g.connect(h).connect(out); w.connect(out); for (const f of [415, 523]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(g); o.start(t); o.stop(t + ALARM); L.push(o); } const s = ac.createOscillator(); s.type = 'triangle'; s.connect(w); for (let z = 0; z < ALARM - .1; z += .62) { g.gain.setValueAtTime(.2, t + z); g.gain.setValueAtTime(0, t + z + .31); w.gain.setValueAtTime(0, t + z); w.gain.setValueAtTime(.22, t + z + .33); s.frequency.setValueAtTime(980, t + z + .33); s.frequency.setValueAtTime(1310, t + z + .47); w.gain.setValueAtTime(0, t + z + .6); } s.start(t); s.stop(t + ALARM); L.push(s); return fertig(ALARM, L); }, { ref: 10, max: 160, db: -11 });
}

class Fremd {
  constructor(ctx, m) { this.ctx = ctx; this.m = m; this.offen = this.roh = this.ziel = this.hell = 0; this.anT = -1; this.t = this.uhr = 0; this.knack = null; this.tat = -1; this.wach = 0; this.weg = -1; this.nr = 0; this.leer = false; this.vor = null; this.licht = null; this.wer = null; }
  frei() { const { minigames: M, story: G, missionen: A } = this.ctx; return !M?.active && !G?.active && !A?.lauf; }
  /** liegt der Punkt im Raum? */
  innen(p) { const x = quer(p.x, p.z), z = tief(p.x, p.z); return x > RAUM.x0 && x < RAUM.x1 && z > .3 && z < RAUM.z1 && Math.abs(p.y - F) < 2.3; }
  drin() { const L = this.L ??= []; L.length = 0; for (const v of this.ctx.vehicles?.list ?? []) if (Math.abs(v.pos.x - ORT.x) < 12 && this.innen(v.pos)) L.push(v); return L; }
  /** Läuft hier gerade etwas, bei dem kein anderer Hinweis stören soll? */
  get dran() { return !!this.knack || this.tat >= 0; }
  wagen() { return (this.ctx.vehicles?.list ?? []).filter((v) => v.type === TYP); }
  /** Steht oder fährt etwas unter dem Tor? */
  _darunter() {
    const { player, vehicles, peds } = this.ctx, W = TOR.w / 2 + .15, im = (x, z, a, b) => { const w = tief(x, z); return Math.abs(quer(x, z)) < W && w > a && w < b; }; if (!player.vehicle && Math.abs(player.pos.y - F) < 2.5 && im(player.pos.x, player.pos.z, -.9, .9)) return true;
    for (const v of vehicles?.list ?? []) { if (Math.abs(v.pos.x - ORT.x) > 14 || Math.abs(v.pos.z - ORT.z) > 14) continue; const s = Math.sin(v.heading), c = Math.cos(v.heading), { l, w } = v.dims; for (let i = 0; i <= 6; i++) for (const q of [-.5, 0, .5]) { const a = q * w, b = (i / 6 - .5) * l; if (im(v.pos.x + c * a + s * b, v.pos.z - s * a + c * b, -.5, .6)) return true; } }
    const [X, Z] = welt(0, .15); for (const p of peds?.near?.(X, Z, 3) ?? []) if (im(p.pos.x, p.pos.z, -.6, .9)) return true; return false;
  }
  _pos(y = 1.2) { const [x, z] = welt(0, .1); return { x, y: F + y, z }; }
  /** Einbruch: die Figur stellt sich ans Schloss, gut eine Sekunde, dann springt es auf */
  knacken() { const { player, audio } = this.ctx; if (this.knack || this.ziel || !this.frei() || player.vehicle) return; player.lock('amg'); this.knack = { t: 0, x: player.pos.x, z: player.pos.z, h: player.heading, ton: audio?.play?.('amg:knack', { pos: this._pos(), vol: .9 }) }; }
  _knacken(dt) {
    const { player, ui } = this.ctx, k = this.knack; k.t += dt; const [x, z] = welt(0, -.52), s = Math.min(1, k.t / .22), ende = () => { this.knack = null; ui.progress?.('amg', null); player.unlock('amg'); }; if (!this.frei() || player.vehicle) { k.ton?.stop?.(); return ende(); }
    const zu = ORT.rot + Math.PI, d = Math.atan2(Math.sin(zu - k.h), Math.cos(zu - k.h)); player.pos.x = k.x + (x - k.x) * s; player.pos.z = k.z + (z - k.z) * s; player.pos.y = Math.max(player.pos.y, this.ctx.world.ground(player.pos.x, player.pos.z, F + .4, .4).y); player.heading = k.h + d * s; if (k.t > .12) player.anim('work'); ui.progress?.('amg', { label: { de: 'Schloss knacken' }, value: Math.min(1, k.t / KNACK), icon: 'auto', color: '#d08a2c' });
    if (k.t < KNACK) return; ende(); player.anim('idle'); this.auf(); this._alarm();
  }
  auf(leise) { if (this.ziel) return; if (!this.offen) this.bestuecken(); this.ziel = 1; this.schief = leise ? 0 : .032; this.ctx.audio?.play?.('amg:tor', { pos: this._pos(2), vol: leise ? .5 : 1 }); if (!this.gesagt) { this.gesagt = true; this.ctx.save?.set?.('amg.hinweis', 1); } }
  zu() { if (!this.ziel || this._darunter()) return; this.ziel = 0; this.ctx.audio?.play?.('amg:tor', { pos: this._pos(2), vol: .5 }); }
  /** Was nach dem Aufbrechen von selbst abläuft, steht in _tat */
  _alarm() { const n = this.ctx.sky?.night ?? 0, W = this.ctx.edition?.winter; this.tat = 0; this.wach = 1; this.schritt = 0; this.alarm = ALARM; this.ton = this.ctx.audio?.play?.('amg:alarm', { pos: this._pos(2.3), vol: .9 }); this.ruf = zieh(W && Math.random() < .5 ? RUFE.winter : n > .5 ? RUFE.nacht : RUFE.tag); this.nachT = 0; }
  _tat(dt, pv) {
    const { ctx, m } = this, { ui } = ctx; this.tat += dt; const t = this.tat, frei = this.frei();
    if (this.schritt === 0 && t > 1.3) { this.schritt = 1; this._leute(true); if (frei) ui.subtitle?.(RUFER, this.ruf, 3800); }
    if (this.schritt === 1 && t > 2.8) { this.schritt = 2; if (frei && ctx.traffic?.police?.gemeldet?.('einbruch', 8)) ui.toast?.({ de: 'Da hat jemand bei Bolle angerufen. Er sucht noch seinen Schlüssel.' }, { icon: 'info', ms: 5000 }); }
    { const P = ctx.traffic?.police; if (ctx.max?.redet && P?.rufgrund === 'einbruch' && P.anruf > 0) P.anruf = Math.max(P.anruf, 4); } // solange Rocco redet (story/max.js), kann keiner weglaufen: Bolle sucht weiter
    if (this.schritt === 2 && pv?.type === TYP && !this.innen(pv.pos)) { this.schritt = 3; this.nachT = t; this.wer?.p.play('wave', { once: true }); if (frei) ui.subtitle?.(RUFER, zieh(NACHRUF), 3200); }
    if (this.alarm > 0) { if (pv?.type === TYP) this.alarm = Math.min(this.alarm, .8); if ((this.alarm -= dt) <= 0) this._still(); }
    const an = this.alarm > 0 && t % .62 < .31; m.blinker.emissiveIntensity = an ? 5 : 0; m.hof.visible = an; for (const v of this.alarm > 0 ? this.wagen() : []) if (v !== pv && this.innen(v.pos)) { v.blink = 2; v.lightMode = an ? 'on' : 'off'; }
    const e = Math.max(26, this.nachT + 14); if (t > e) this._leute(false); if (t > e + 9) this.tat = -1;
  }
  _still() { this.alarm = 0; this.ton?.stop?.(); this.ton = null; this.m.blinker.emissiveIntensity = 0; this.m.hof.visible = false; for (const v of this.wagen()) { v.blink = undefined; v.lightMode = undefined; } }
  /** Wer da oben ruft: entsteht erst beim ersten Alarm, lehnt aus dem Fenster und geht wieder schlafen */
  _leute(an) {
    const { ctx, m } = this; if (!an) { if (this.wer) this.wer.g.visible = false; m.stube.visible = false; return; } m.stube.visible = true; if (!this.wer) { let p; try { p = ctx.people.make({ seed: 1111, winter: false /* sie steht in der warmen Stube, ohne Mütze und Handschuhe */, female: true, age: 64, outfit: 'alltag', hair: 'locken', hairColor: '#b9b3ac', height: 1.66, fat: .5, aussehen: { top: { k: 'pulli', c: '#c9738a', sleeve: 'long', fit: .009, hem: .86 }, legs: { k: 'pants', c: '#6a5f6e' }, items: [], hat: null, glasses: 'round' } }); } catch { return; } const g = new THREE.Group(), r = m.ruf; g.name = 'amg:fenster'; g.position.set(r.x, r.y, r.z); g.rotation.set(-.44, r.h, 0, 'YXZ'); g.add(p.object3d); ctx.scene.add(g); this.wer = { p, g }; }
    this.wer.g.visible = true; this.wer.p.play('angry'); this.wer.p.speak?.(3.6); this.wer.p.lookAt?.(BLICK);
  }
  /** Lichter am Haus gehen nacheinander an und nach der Aufregung nacheinander wieder aus */
  _haus(dt) { const { m, tat } = this, n = this.ctx.sky?.night ?? 0, an = tat >= 0, e = Math.max(26, (this.nachT ?? 0) + 14); let w = 0; m.scheiben.forEach((s, i) => { const soll = an && tat > .55 + [.5, 1.5, 0][i] && tat < e + [2.5, 5, 7.5][i] ? .5 + .42 * n : 0, o = s.material.opacity, q = o + Math.sign(soll - o) * Math.min(Math.abs(soll - o), dt * 6); s.material.opacity = q; s.visible = q > .01; w = Math.max(w, q); }); m.stube.material.color.setScalar(.62 + .3 * n); this.wach = an ? 1 : w; }
  /** Hinter dem geschlossenen Tor: war noch keiner da oder ist der letzte lange genug weg, kommt ein neuer hinein */
  bestuecken() {
    const { vehicles: V, player, time } = this.ctx; if (!V?.types?.[TYP] || this.offen > 0) return; const L = this.drin(); if (L.length) { this.leer = false; return; } /* auch ein fremder Wagen muss wieder herauszuholen sein, sonst hinge vor ihm nur der Zettel */ this.leer = true; if (this.weg >= 0 && time.now - this.weg < NEU) return;
    const p = player.pos; let n = 0; for (const v of this.wagen().reverse()) { if (v === player.vehicle || v.person || v.health > 25 && !v.sinking && ++n < 2) continue; if (Math.hypot(v.pos.x - p.x, v.pos.z - p.z) > 60) V.remove(v); else { v.owned = false; v.loose = true; } } // der letzte darf stehen bleiben, ältere und Wracks verschwinden, wenn keiner hinsieht
    const [x, z] = welt(...PLATZ), v = V.spawn(TYP, x, z, ORT.rot, { y: F, seed: this.nr++ }); if (!v) return; v.enterable = false; v._garage = true; v.sleep?.(); this.leer = false; this.weg = -1;
  }
  _geschlossen() { this.schief = 0; for (const v of [...this.drin()]) { if (v.type !== TYP || v === this.ctx.player.vehicle) continue; v.repair?.(); v.owned = v.gefahren = false; if (this.innen(this.ctx.player.pos)) continue; const [x, z] = welt(...PLATZ); v.place(x, z, ORT.rot, F); v.sleep?.(); } } // heil, mit der Nase zur Straße und wieder zum Klauen da
  /** Marke auf der kleinen Karte, Zeichen auf dem Stadtplan */
  _marke() {
    const { ui, map, player } = this.ctx; if (!this.karte && map?.add) this.karte = map.add({ id: MARKE, art: 'leih', x: ORT.x, z: ORT.z, name: NAME, farbe: '#3d5a48', rang: 3.4, ab: 0, nameAb: .25, text: { de: 'Hinter dem grünen Tor steht die Sportlimousine von Rocco. Stell dich davor, knack das Schloss, steig ein und fahr los. Bolle kommt dann allerdings auch.' }, icon: 'auto', da: () => this.frei() });
    const an = this.frei() && player.vehicle?.type !== TYP && !this.ctx.max?.markeAn; /* sonst verdeckt sie die Marke von Rocco, der hier wohnt (story/max.js) */ if (an === this.markeAn || !ui?.marker || !ui.markers) return; this.markeAn = an; const [x, z] = welt(0, -.4); ui.marker(MARKE, an ? { x, y: F + 3.4, z, label: NAME, icon: 'auto', color: '#3d5a48', edge: false, minor: true, max: 170 } : null);
  }
  /** einmal im freien Spiel, wenn man in der Gegend ist */
  _hinweis(dt, d) {
    const { ctx } = this, { save, ui, player } = ctx; if (this.gesagt ??= !!save.get('amg.hinweis')) return; if (d > 150 || !ctx.playing || ctx.paused || player.locked || ui.isOpen?.() || ui.nurMarken || ctx.menu?.kursLaeuft || !this.frei() || !['foot', 'vehicle'].includes(player.mode)) { this.uhr = Math.max(0, this.uhr - dt * .2); return; }
    if ((this.uhr += dt) < 18) return; this.gesagt = true; save.set('amg.hinweis', 1); ui.toast?.({ de: 'Hier in der Nähe steht eine Sportlimousine hinter einem sehr müden Garagenschloss. Nur so als Information.' }, { icon: 'auto', ms: 8000 });
  }
  /** Bug oder Heck auf der Einfahrt? */
  _einfahrt(v) { const l = v.dims.l / 2, s = Math.sin(v.heading), c = Math.cos(v.heading); for (const k of [0, -l, l]) { const x = v.pos.x + s * k, z = v.pos.z + c * k, t = tief(x, z); if (t > -5.4 && t < 0 && Math.abs(quer(x, z)) < 2.6) return true; } return false; }
  update(dt) {
    const { ctx, m } = this, { player } = ctx, p = player?.pos; if (!p || !dt) return; const d = Math.hypot(p.x - ORT.x, p.z - ORT.z), jetzt = ctx.time.now, pv = player.vehicle, faehrt = pv?.type === TYP;
    if ((this.t -= dt) <= 0) { this.t = .3; this._marke(); this._hinweis(.3, d); if (this.offen === 0 && !this.ziel && d < NAH && this.frei() && !this.knack) this.bestuecken(); m.papier.visible = this.leer && this.offen === 0; }
    for (const v of this.zuL ??= new Set()) if (v.removed || !this.innen(v.pos)) { v.enterable = undefined; v._garage = false; this.zuL.delete(v); } // hinter dem geschlossenen Tor weggeholt (Schwalbe gerufen): wieder zu benutzen
    if (faehrt && !this.innen(pv.pos)) { this.weg = jetzt; this.leer = true; this.geklaut = true; } if (d > 260 && this.offen === 0 && !this.hell && this.tat < 0 && !this.wach) return; if (this.knack) this._knacken(dt);
    const darf = this.frei(), drinnen = this.innen(p), L = this.offen > 0 || this.ziel || d < 30 ? this.drin() : null;
    if (faehrt) { const z = tief(pv.pos.x, pv.pos.z), eng = z > -8.5 && z < 8.5 && Math.abs(quer(pv.pos.x, pv.pos.z)) < 3.6 && Math.abs(Math.cos(pv.heading - ORT.rot)) > .7; this.nach = eng ? .7 : Math.max(0, (this.nach ?? 0) - dt); pv.sanft = eng || this.nach > 0 && d < 16; } // rangieren mit Gefühl
    // von selbst: hinaus aus dem Raum, mit dem eigenen Handsender herein, hinter dir zu
    const zone = faehrt && d < 14 && Math.abs(pv.speed) < 13 && this._einfahrt(pv); if (!this.ziel) { if (faehrt && darf && zone && this.vor === false || drinnen && (pv || !darf)) this.auf(true); } else if (d > WEG && this.offen === 1) this.zu(); this.vor = faehrt ? zone : null;
    if (this.geklaut && !pv && L?.some((v) => v.type === TYP)) { this.geklaut = false; this.weg = -1; this.leer = false; if (darf) { this._leute(true); if (this.tat < 0) { this.tat = 20; this.schritt = 3; this.nachT = 0; } ctx.ui.subtitle?.(RUFER, zieh(ZURUECK), 3600); } }
    if (this.roh !== this.ziel) { if (!this.ziel && this._darunter()) this.ziel = 1; this.roh = Math.min(1, Math.max(0, this.roh + (this.ziel ? dt : -dt) / DAUER)); const r = this.roh; this.offen = r <= 0 ? 0 : r >= 1 ? 1 : r * r * (3 - 2 * r); m.stelle(this.offen, (this.schief ?? 0) * r); if (r === 0) this._geschlossen(); }
    if (L) for (const v of L) { if (v === pv) continue; if (!(this.offen > .7 || drinnen && darf)) { v.enterable = false; v._garage = true; this.zuL.add(v); } else if (v._garage) { v.enterable = undefined; v._garage = false; this.zuL.delete(v); } }
    if (this.tat >= 0) this._tat(dt, pv); if (this.tat >= 0 || this.wach) this._haus(dt); if (this.wer?.g.visible) this.wer.p.update(dt);
    // Licht im Raum: zündet flackernd, bleibt an, solange offen ist oder jemand drin steht
    const an = this.offen > 0 || !!this.ziel || drinnen; if (an && this.anT < 0) { this.anT = jetzt; ctx.audio?.play?.('garage:licht', { pos: this._pos(2), vol: .7 }); } if (!an) this.anT = -1; const s = an ? jetzt - this.anT : 0, h = an ? s > .95 ? 1 : s < .12 ? 0 : Math.sin(s * 71) + Math.sin(s * 43) > .3 - s ? .35 + s * .6 : .04 : Math.max(0, this.hell - dt * 4); if (h !== this.hell) { this.hell = h; m.leuchte(h); } this._echt(d < 45 ? h : 0);
    const n = ctx.sky?.night ?? 0, k = h * this.offen * (.05 + .62 * n) * (ctx.quality < 1 ? .45 : 1); m.schein.visible = k > .01; m.schein.material.opacity = k; m.nacht(); this.halle = h > 0 && !this.licht?.parent && L?.some((v) => v.type === TYP) ? h * n * .3 : 0;
  }
  /** nach der ersten Garage, die HALLE in jedem Bild setzt */
  late() { if (this.halle > 0) HALLE.value = Math.max(HALLE.value, this.halle); }
  /** Ein echtes Licht im Tausch gegen eine Straßenlaterne, siehe garage.js */
  _echt(k) {
    const { ctx } = this, n = ctx.furniture?.licht?.echt?.length ?? 0; if (!this.licht) { if (!(k > 0) || !ctx.booted || ctx.quality < 1 || !n) return; const l = this.licht = new THREE.PointLight('#ffe9c8', 0, 8.5, 1.5), [x, z] = welt(0, 3.4); l.position.set(x, F + 2.15, z); l.name = 'amg:lampe'; }
    const da = k > .02, l = this.licht; if (da && !l.parent) ctx.scene.add(l); else if (!da && l.parent) l.removeFromParent(); l.intensity = k * (7 + 7 * (ctx.sky?.night ?? 0));
  }
}

export default {
  id: 'amg', x: ORT.x, z: ORT.z, radius: 10,
  *build(ctx) {
    ersetze(ctx, [[-68.6, -985]], true); const m = yield* bauen(ctx, edition.winter); klaenge(ctx.audio ?? {});
    const G = ctx.amg = new Fremd(ctx, m), ding = (x, z, r, wo, label, an, action) => { const [X, Z] = welt(x, z); ctx.interact?.add?.({ x: X, y: F, z: Z, r, key: 'use', label, enabled: () => G.frei() && !G.ziel && G.offen === 0 && !G.knack && !ctx.player.vehicle && G.innen(ctx.player.pos) === wo && an(), action }); };
    const warte = () => { if (!ctx.interact) return setTimeout(warte, 400); ding(0, -1.1, 2.6, false, { de: 'Roccos Sportlimousine klauen' }, () => !G.leer, () => G.knacken()); ding(0, -1.1, 2.6, false, { de: 'Zettel lesen' }, () => G.leer, () => ctx.ui.toast?.(zieh(LEER), { icon: 'info', ms: 6000 })); ding(0, 2.6, 3.6, true, { de: 'Garage öffnen' }, () => true, () => G.auf(true)); }; warte();
    ctx.systems.push({ id: 'amg', update: (dt) => G.update(dt), late: () => G.late() }); ctx.bus.on('player:enter', ({ v }) => { if (v?.type === TYP) { v.owned = true; v.blink = v.lightMode = v.enterable = undefined; v._garage = false; } }); // jetzt gehört er dir, die Karte merkt sich, wo er steht
    { const [x, z] = welt(0, -3.4); (ctx.geraeumt ??= []).push({ x, z }); } // kein Schneehaufen vor der Einfahrt
    // Freie Bahn, sobald Bewuchs und Möbel da sind (wie in garage.js)
    const weg = {}, raeumen = () => { const { vegetation: V, furniture: M, terrain: T } = ctx, orte = [[0, -1.4, 2.7], [0, -3.6, 2.7], [0, 3.6, 4.7]].map(([x, z, r]) => [...welt(x, z), r]); if (V?.ground?.masks && !weg.v) { weg.v = true; for (const o of orte) V.clear(...o); const K = V.ground.kahl ??= []; for (let z = -.4; z > -5; z -= .9) for (const x of [-1.75, 0, 1.75]) K.push([...welt(x, z), 1.05]); T?._halmeNeu?.(ORT.x - 6, ORT.z - 6, 12); } if (M?.clear && !weg.m) { weg.m = true; for (const o of [...orte.slice(0, 2), [...welt(-3.1, -2.4), 2]]) M.clear(...o); /* auch das Zaunstück, das am Anbau stand */ } }; raeumen(); if (!weg.v || !weg.m) ctx.bus.once('ready', raeumen);
    return { object3d: m.g, lodDist: 170, maxDist: 1600 };
  },
};
