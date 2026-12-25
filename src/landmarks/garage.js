// Garage an der Lünette: im Anbau rechts am Haus steht der Reformator 1517 (src/vehicles/reformator.js). Gebaut wird in lib-garage.js, hier steht, was passiert.
//   Tor       F davor oder drinnen: auf und zu. Kommt man mit einem Fahrzeug auf die Einfahrt, geht es von selbst auf, mit dem Reformator schon beim Heranrollen; weit weg geht es wieder zu. Es schließt nur, wenn nichts darunter steht, und dreht um, wenn doch noch etwas kommt.
//   Wagen     Beim Herankommen steht hinter dem geschlossenen Tor einer bereit, außer es steht schon etwas im Raum oder der letzte fährt heil in der Nähe herum. Nie zwei im Raum.
//   Ruhe      In Minispielen, Kapiteln und Aufträgen gibt es weder Knopf noch Marke noch Öffner. Wer dann drinnen steht, kommt trotzdem hinaus.
// ctx.garage = { offen 0..1, auf(), zu(), drin() -> Fahrzeuge im Raum, wagen() -> alle Reformatoren in der Stadt }
import * as THREE from 'three';
import { bauen, ORT, F, RAUM, TOR } from './lib-garage.js';
import { ersetze } from './lib-hundert.js';
import { edition } from '../core/edition.js';
import { HALLE } from '../vehicles/car-models.js';

const DAUER = 2.3, PLATZ = [0, 3.12], NAH = 70, WEG = 48, EINFAHRT = [-5, 2.9], C = Math.cos(ORT.rot), S = Math.sin(ORT.rot), TYP = 'reformator', MARKE = 'garage:wagen';
const quer = (x, z) => (x - ORT.x) * C - (z - ORT.z) * S, tief = (x, z) => (x - ORT.x) * S + (z - ORT.z) * C /* Welt -> örtlich x und z */, welt = (x, z) => [ORT.x + x * C + z * S, ORT.z - x * S + z * C];
const NAME = { de: 'Garage mit Sportwagen' };

function klaenge(audio) {
  const rausch = (ac, d) => { const b = ac.createBuffer(1, ac.sampleRate * d | 0, ac.sampleRate), x = b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; const s = ac.createBufferSource(); s.buffer = b; return s; };
  const g = (ac, out, l) => { const n = ac.createGain(), t = ac.currentTime; n.gain.setValueAtTime(0, t); for (const [a, v] of l) n.gain.linearRampToValueAtTime(v, t + a); n.connect(out); return n; }, fertig = (d, L) => ({ dur: d, stop() { for (const s of L) try { s.stop(); } catch { /* aus */ } } });
  // Antrieb: brummt an, Rollen klappern über die Schienenstöße, am Ende ein satter Schlag
  audio.register?.('garage:tor', (ac, out) => { const T = DAUER, t = ac.currentTime, L = [], an = (o, d = T + .4) => { o.start(t); o.stop(t + d); L.push(o); return o; }, tief = ac.createBiquadFilter(); tief.type = 'lowpass'; tief.frequency.value = 520; tief.connect(g(ac, out, [[.12, .34], [T - .25, .3], [T, 0]])); for (const [f, art] of [[98, 'sawtooth'], [147.6, 'triangle'], [49, 'square']]) { const o = ac.createOscillator(); o.type = art; o.frequency.setValueAtTime(f * .55, t); o.frequency.linearRampToValueAtTime(f, t + .22); o.frequency.setValueAtTime(f, t + T - .3); o.frequency.linearRampToValueAtTime(f * .6, t + T); const v = ac.createGain(); v.gain.value = .4; o.connect(v).connect(tief); an(o); }
    const r = rausch(ac, T), b = ac.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = 1300; b.Q.value = .8; r.connect(b).connect(g(ac, out, [[.1, .1], [T - .2, .08], [T, 0]])); an(r, T); for (let i = 1; i < 9; i++) { const k = rausch(ac, .05), f = ac.createBiquadFilter(), v = ac.createGain(), z = t + i * T / 9; f.type = 'bandpass'; f.frequency.value = 780 + (i % 3) * 260; f.Q.value = 5; v.gain.setValueAtTime(0, t); v.gain.setValueAtTime(.8, z); v.gain.exponentialRampToValueAtTime(.001, z + .05); k.connect(f).connect(v).connect(out); k.start(z); L.push(k); }
    const e = ac.createOscillator(), v = ac.createGain(), z = t + T - .04; e.type = 'sine'; e.frequency.setValueAtTime(105, z); e.frequency.exponentialRampToValueAtTime(44, z + .16); v.gain.setValueAtTime(0, t); v.gain.setValueAtTime(.9, z); v.gain.exponentialRampToValueAtTime(.001, z + .28); e.connect(v).connect(out); e.start(z); e.stop(z + .3); L.push(e); return fertig(T + .4, L); }, { ref: 7, max: 90, db: -12 });
  // Leuchtstoffröhre zündet
  audio.register?.('garage:licht', (ac, out, o = {}) => { const L = [], t = ac.currentTime; for (const [z, f] of [[0, 2600], [.11, 3100], [.34, 2200]]) { const k = rausch(ac, .02), b = ac.createBiquadFilter(), v = ac.createGain(); b.type = 'bandpass'; b.frequency.value = f * (o.rate ?? 1); b.Q.value = 9; v.gain.setValueAtTime(0, t); v.gain.setValueAtTime(.7, t + z); v.gain.exponentialRampToValueAtTime(.001, t + z + .02); k.connect(b).connect(v).connect(out); k.start(t + z); L.push(k); } const b = ac.createOscillator(); b.type = 'sawtooth'; b.frequency.value = 100; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 2; b.connect(f).connect(g(ac, out, [[.35, .05], [.9, .03], [1.6, 0]])); b.start(); b.stop(t + 1.7); L.push(b); return fertig(1.7, L); }, { ref: 5, max: 40, db: -20 });
}

class Garage {
  constructor(ctx, m) { this.ctx = ctx; this.m = m; this.offen = 0; this.ziel = 0; this.hell = 0; this.anT = -1; this.t = 0; this.vor = null; this.gesehen = false; this.licht = null; this.uhr = 0; this.blitz = 0; this.fern = false; this.dAlt = 0; }
  frei() { const { minigames: M, story: G, missionen: A } = this.ctx; return !M?.active && !G?.active && !A?.lauf; }
  /** liegt der Punkt im Raum? */
  innen(p) { const x = quer(p.x, p.z), z = tief(p.x, p.z); return x > RAUM.x0 && x < RAUM.x1 && z > .3 && z < RAUM.z1 && Math.abs(p.y - F) < 2.3; }
  drin() { const L = this.L ??= []; L.length = 0; for (const v of this.ctx.vehicles?.list ?? []) if (Math.abs(v.pos.x - ORT.x) < 12 && this.innen(v.pos)) L.push(v); return L; }
  wagen() { return (this.ctx.vehicles?.list ?? []).filter((v) => v.type === TYP); }
  /** Steht oder fährt etwas unter dem Tor? */
  _darunter() {
    const { player, vehicles, peds } = this.ctx, W = TOR.w / 2 + .15, im = (x, z, a, b) => { const w = tief(x, z); return Math.abs(quer(x, z)) < W && w > a && w < b; };
    if (!player.vehicle && player.pos && Math.abs(player.pos.y - F) < 2.5 && im(player.pos.x, player.pos.z, -.55, .85)) return true;
    for (const v of vehicles?.list ?? []) { if (Math.abs(v.pos.x - ORT.x) > 14 || Math.abs(v.pos.z - ORT.z) > 14) continue; const s = Math.sin(v.heading), c = Math.cos(v.heading), { l, w } = v.dims; for (let i = 0; i <= 6; i++) for (const q of [-.5, 0, .5]) { const a = q * w, b = (i / 6 - .5) * l; if (im(v.pos.x + c * a + s * b, v.pos.z - s * a + c * b, -.18, .5)) return true; } }
    const [X, Z] = welt(0, .15); for (const p of peds?.near?.(X, Z, 3) ?? []) if (im(p.pos.x, p.pos.z, -.6, .9)) return true; return false;
  }
  auf(leise) {
    if (this.ziel === 1) return; if (this.offen === 0) this.bestuecken(); this.ziel = 1; const { audio, ui } = this.ctx, [x, z] = welt(0, .2), pos = { x, y: F + 2, z }; audio?.play?.('garage:tor', { pos, vol: .9 }); if (this.anT < 0) { this.anT = this.ctx.time.now; audio?.play?.('garage:licht', { pos, vol: .7 }); }
    const da = this.drin().some((v) => v.type === TYP); if (da) this.blitz = 2.4; if (!this.gesagt) { this.gesagt = true; this.ctx.save?.set?.('garage.hinweis', 1); } /* wer davorsteht, braucht keinen Hinweis mehr */ if (leise) return;
    if (da && !this.gesehen) { this.gesehen = true; ui.toast?.({ de: 'Reformator 1517. 1517 PS und kein einziger vernünftiger Grund.' }, { icon: 'auto' }); } else if (!this.drin().length) ui.toast?.({ de: 'Leer. Der Wagen steht noch da, wo du ihn gelassen hast.' }, { icon: 'auto' });
  }
  zu(leise) {
    if (this.ziel === 0) return; if (this._darunter()) { if (!leise) this.ctx.ui.toast?.({ de: 'So geht es nicht zu. Unter dem Tor steht noch etwas.' }, { icon: 'info' }); return; }
    this.ziel = 0; const [x, z] = welt(0, .2); this.ctx.audio?.play?.('garage:tor', { pos: { x, y: F + 2, z }, vol: .8 });
  }
  /** Hinter dem geschlossenen Tor: steht nichts im Raum und fährt keiner heil in der Nähe herum, kommt ein neuer hinein */
  bestuecken() {
    const { vehicles, player } = this.ctx, V = vehicles; if (!V?.types?.[TYP] || this.offen > 0) return; const p = player.pos;
    for (const v of [...this.drin()]) if (v.type === TYP && v !== player.vehicle && (v.health < 60 || v.sinking || v.U && v.U.y < .5 || player.vehicle?.type === TYP && !this.innen(p) /* du bringst selbst einen mit, etwa nach dem Neuladen */)) V.remove(v); if (this.drin().length) return;
    let da = false; for (const v of this.wagen()) { if (v === player.vehicle) { da = true; continue; } const heil = v.health > 25 && !v.sinking && !v._sunk && (!v.U || v.U.y > .5), weit = Math.hypot(v.pos.x - ORT.x, v.pos.z - ORT.z); if (heil && weit < 150) { da = true; continue; } if (Math.hypot(v.pos.x - p.x, v.pos.z - p.z) > 60) V.remove(v); else { v.loose = true; v.owned = false; } } // alte Wracks räumt der Fuhrpark weg, sobald keiner hinsieht
    if (da) return; const [x, z] = welt(...PLATZ), v = V.spawn(TYP, x, z, ORT.rot, { y: F, seed: 1517 }); if (!v) return; v.gefahren = true; /* gehört dazu: einsteigen, nicht klauen */ v.enterable = false; v.sleep?.();
  }
  /** Marke auf der kleinen Karte, Zeichen auf dem Stadtplan */
  _marke() {
    const { ui, map, vehicles } = this.ctx; if (!this.karte && map?.add) this.karte = map.add({ id: MARKE, art: 'leih', x: ORT.x, z: ORT.z, name: NAME, farbe: '#0f8d86', rang: 3.5, ab: 0, nameAb: .25, /* zwischen siebzig Fahrrädern sonst nicht zu finden */ text: { de: 'Rechts am Haus. Dahinter steht der Reformator 1517: Tor auf, einsteigen, festhalten.' }, icon: 'auto', da: () => this.frei() });
    const an = this.frei() && this.ctx.player.vehicle?.type !== TYP; if (an === this.markeAn || !ui?.marker || !ui.markers) return; this.markeAn = an; const [x, z] = welt(0, -.4); ui.marker(MARKE, an ? { x, y: F + 3.5, z, label: NAME, icon: 'auto', color: '#0f8d86', edge: false, minor: true, max: 170 } : null); void vehicles;
  }
  /** einmal im freien Spiel */
  _hinweis(dt) {
    const { ctx } = this, { save, ui, player } = ctx; if (this.gesagt ??= !!save.get('garage.hinweis')) return; if (!ctx.playing || ctx.paused || player.locked || ui.isOpen?.() || ui.nurMarken || ctx.menu?.kursLaeuft || !this.frei() || ctx.amg?.dran /* nebenan wird gerade eingebrochen */ || !['foot', 'vehicle'].includes(player.mode)) { this.uhr = Math.max(0, this.uhr - dt * .2); return; }
    this.uhr += dt; const d = Math.hypot(player.pos.x - ORT.x, player.pos.z - ORT.z); if (this.uhr < (d < 260 ? 6 : 100)) return; this.gesagt = true; save.set('garage.hinweis', 1); ui.toast?.({ de: 'An der Lünette steht hinter einem Garagentor etwas sehr Schnelles. Auf dem Stadtplan bei den Fahrzeugen.' }, { icon: 'auto', ms: 8000 });
  }
  /** Mitte, Nase oder Heck auf der Einfahrt? */
  _einfahrt(v) { const l = v.dims.l / 2, s = Math.sin(v.heading), c = Math.cos(v.heading); for (const k of [0, -l, l]) { const x = v.pos.x + s * k, z = v.pos.z + c * k, t = tief(x, z); if (t > EINFAHRT[0] && t < 0 && Math.abs(quer(x, z)) < EINFAHRT[1]) return true; } return false; }
  update(dt) {
    const { ctx, m } = this, { player, vehicles } = ctx, p = player?.pos; if (!p || !dt) return; const d = Math.hypot(p.x - ORT.x, p.z - ORT.z), jetzt = ctx.time.now; if ((this.t -= dt) <= 0) { this.t = .3; this._marke(); this._hinweis(.3); if (d < NAH && this.offen === 0 && this.ziel === 0 && this.frei()) this.bestuecken(); }
    for (const v of this.zuL ??= new Set()) if (v.removed || !this.innen(v.pos)) { v.enterable = undefined; v._garage = false; this.zuL.delete(v); } // hinter dem geschlossenen Tor weggeholt (Schwalbe gerufen): wieder zu benutzen
    if (d > 260 && this.offen === 0 && !this.hell) return; const darf = this.frei(), pv = player.vehicle, drinnen = this.innen(p), L = this.offen > 0 || this.ziel || d < 30 ? this.drin() : null;
    // von selbst: herein mit dem Wagen, hinaus aus dem Raum, hinter dir zu
    const tz = pv ? tief(pv.pos.x, pv.pos.z) : 0, zone = !!pv && pv.kind !== 'boat' && d < 14 && Math.abs(pv.pos.y - F) < 2 && this._einfahrt(pv); const klopft = zone && pv.controls && Math.abs(pv.speed) < 2 && pv.controls.throttle * Math.cos(pv.heading - ORT.rot) < -.3 /* steht schon davor und gibt Gas aufs Tor zu */; const heim = pv?.type === TYP && this.fern && d < 30 && d < this.dAlt - .01 && Math.abs(pv.speed) < 13; if (d > 34) this.fern = true; if (heim) this.fern = false; this.dAlt = d; /* der Reformator hat einen Handsender: das Tor geht schon auf, wenn man langsam auf das Haus zurollt */ if (this.ziel === 0) { if (pv && darf && (heim || klopft || zone && this.vor === false) || drinnen && (pv || !darf)) this.auf(true); } else if (d > WEG && this.offen === 1) this.zu(true); this.vor = pv ? zone : null; if (pv?.type === TYP) { const eng = tz > -9.5 && tz < 7 && Math.abs(quer(pv.pos.x, pv.pos.z)) < 4 && Math.abs(Math.cos(pv.heading - ORT.rot)) > .7; this.nach = eng ? .9 : Math.max(0, (this.nach ?? 0) - dt); pv.sanft = eng || this.nach > 0 && d < 16; } // rangieren mit Gefühl, sonst steht er beim ersten Antippen im Vorgarten gegenüber
    // Flügel; auf dem Weg nach unten dreht er um, sobald etwas darunter gerät
    if (this.offen !== this.ziel) { if (this.ziel === 0 && this._darunter()) { this.ziel = 1; const [x, z] = welt(0, .2); ctx.audio?.play?.('garage:tor', { pos: { x, y: F + 2, z }, vol: .7 }); } this.roh = Math.min(1, Math.max(0, (this.roh ?? 0) + (this.ziel ? dt : -dt) / DAUER)); this.offen = this.roh <= 0 ? 0 : this.roh >= 1 ? 1 : this.roh * this.roh * (3 - 2 * this.roh); m.stelle(this.offen); if (this.offen === 0) this._geschlossen(drinnen); }
    if (L) for (const v of L) { if (v === pv) continue; const e = this.offen > .75 || drinnen && darf; if (!e) { v.enterable = false; v._garage = true; this.zuL.add(v); } else if (v._garage || v.enterable === false && v.type === TYP) { v.enterable = undefined; v._garage = false; } }
    // Licht: zündet flackernd, bleibt an, solange offen ist oder jemand drin steht
    const an = this.offen > 0 || this.ziel === 1 || drinnen; if (an && this.anT < 0) this.anT = jetzt; if (!an) this.anT = -1; const s = an ? jetzt - this.anT : 0, soll = an ? s > .95 ? 1 : s < .12 ? 0 : Math.sin(s * 71) + Math.sin(s * 43) > .3 - s ? .35 + s * .6 : .04 : 0; const h = an ? soll : Math.max(0, this.hell - dt * 4); if (h !== this.hell) { this.hell = h; m.leuchte(h); } this._echt(d < 45 ? h : 0);
    const n = ctx.sky?.night ?? 0, k = h * this.offen * (.05 + .62 * n) * (ctx.quality < 1 ? .45 : 1) /* ohne Tonwertkurve wäre es dort gleißend */; HALLE.value = h > 0 && !this.licht?.parent && L?.some((v) => v.type === TYP) ? h * n * .3 : 0; m.schein.visible = k > .01; m.schein.material.opacity = k; m.nacht();
    // kleiner Auftritt: Lichthupe, wenn das Tor halb oben ist
    if (this.blitz > 0) { this.blitz -= dt; const v = L?.find((q) => q.type === TYP && q !== pv); if (v) { const b = 2.4 - this.blitz; v.lightMode = b > 1.15 && b < 1.3 || b > 1.45 ? 'on' : undefined; if (this.blitz <= 0) v.lightMode = undefined; } }
  }
  _geschlossen(drinnen) { for (const v of [...this.drin()]) { if (v.type !== TYP || v === this.ctx.player.vehicle) continue; v.repair?.(); v.owned = false; if (!drinnen) { const [x, z] = welt(...PLATZ); v.place(x, z, Math.cos(v.heading - ORT.rot) < 0 ? ORT.rot + Math.PI : ORT.rot, F); v.sleep?.(); } } } // hinter dem Tor steht er gerade und ist wieder heil
  /** Ein echtes Licht, damit auch der Lack etwas davon hat. Es tauscht mit einer Straßenlaterne am Spieler (core/lichter.js), die Lichterzahl bleibt gleich; ohne Laternenlichter (niedrige Güte) bleibt es weg */
  _echt(k) {
    const { ctx } = this, n = ctx.furniture?.licht?.echt?.length ?? 0; if (!this.licht) { if (!(k > 0) || !ctx.booted || ctx.quality < 1 || !n) return; const l = this.licht = new THREE.PointLight('#fff0d8', 0, 8.5, 1.5), [x, z] = welt(0, 2.9); l.position.set(x, F + 2.15, z); l.name = 'garage:lampe'; }
    const da = k > .02, l = this.licht; if (da && !l.parent) ctx.scene.add(l); else if (!da && l.parent) l.removeFromParent(); l.intensity = k * (7 + 7 * (ctx.sky?.night ?? 0));
  }
}

export default {
  id: 'garage', x: ORT.x, z: ORT.z, radius: 10,
  *build(ctx) {
    ersetze(ctx, [[8, -918]], true); const m = yield* bauen(ctx, edition.winter); klaenge(ctx.audio ?? {});
    const G = ctx.garage = new Garage(ctx, m), text = () => ({ de: G.ziel ? 'Garage schließen' : 'Garage öffnen' }), tun = () => (G.ziel ? G.zu() : G.auf()), ding = (x, z, r, wo) => { const [X, Z] = welt(x, z); ctx.interact?.add?.({ x: X, y: F, z: Z, r, key: 'use', label: text, enabled: () => G.frei() && !ctx.player.vehicle && G.innen(ctx.player.pos) === wo, action: tun }); };
    const warte = () => { if (!ctx.interact) return setTimeout(warte, 400); ding(0, -1.3, 2.9, false); ding(-2, 2.6, 3.2, true); ding(2, 2.6, 3.2, true); }; warte(); ctx.systems.push({ id: 'garage', update: (dt) => G.update(dt) });
    ctx.bus.on('player:enter', ({ v }) => { if (v?.type === TYP) { v.owned = true; v.lightMode = undefined; v.enterable = undefined; } }); // jetzt gehört er dir, die Karte merkt sich, wo er steht
    { const [x, z] = welt(0, -4.2); (ctx.geraeumt ??= []).push({ x, z }); } // kein Schneehaufen vor der Einfahrt
    // Freie Bahn. Bewuchs und Möbel stehen beim Bau vielleicht noch nicht, und 'ready' kann schon vorbei sein: beides einmal, sobald es da ist
    const weg = {}, raeumen = () => { const { vegetation: V, furniture: M, terrain: T } = ctx, orte = [[0, -1.6, 2.7], [0, -3.8, 2.9], [0, 3, 4.4]].map(([x, z, r]) => [...welt(x, z), r]); if (V?.ground?.masks && !weg.v) { weg.v = true; for (const o of orte) V.clear(...o); const K = V.ground.kahl ??= []; for (let z = -.4; z > -5; z -= .9) for (const x of [-1.75, 0, 1.75]) K.push([...welt(x, z), 1.05]); T?._halmeNeu?.(ORT.x - 6, ORT.z - 6, 12); } if (M?.clear && !weg.m) { weg.m = true; for (const o of orte.slice(0, 2)) M.clear(...o); } }; raeumen(); if (!weg.v || !weg.m) ctx.bus.once('ready', raeumen);
    return { object3d: m.g, lodDist: 170, maxDist: 1600 };
  },
};
