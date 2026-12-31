// K: der Werkzeugkasten für die Szenen eines Coups (docs/MISSION-2.md). Jede Szene bekommt ihn als erstes Argument und benutzt daneben die Szene s aus story-szene.js (step, tick, pending, cut, until, wait, merke …).
// Alles, was über K entsteht (ding, wagen, ronny, jaeger, schwan, figur), ist bei der Szene angemeldet: Beim Scheitern, Überspringen und Abbrechen räumt es sich selbst weg, beim normalen Übergang in die nächste Szene bleibt es stehen und liegt in K.da.
//
// Zustand    ctx s W T(THREE) wurzel(Gruppe) fx(Feuer: spur, blitz, knall, bunt, rakete, seil) anzeige(balken, sterne, akt, lob)
//            da {name: Ding}   versuch (0 = erster Anlauf)   milde (1 → .45, sinkt mit jedem Anlauf; Schaden ist schon damit verrechnet)   leben 0..100   waffe: false | true (zu Fuß, Zug, Motorrad) | 'alles' (auch Jetski)   ruht (niemand schießt)   lebenName (Aufschrift des Lebensbalkens)   knoepfe [[aktion, Wort], …] | null (Fingerknöpfe der Szene, sonst die üblichen)   knoepfeFest: true = sie bleiben auch, solange die Figur kurz gesperrt ist
//            lauf { zeit, schuesse, treffer, schaden, ronnys, wagen, extra: {} }  Zählung für die Endkarte
// Körper     koerper() {x,y,z,vx,vz}   boden(x,z)   sicht(a,b)   treffer(n, von)   heile(n)   scheitern(wort, text)
// Welt       ding(name, objekt, weg)   weg(name)   wagen(type, x, z, h, o)   steige(v, {tempo})   ronny(o)   jaeger(o)   schwan()   figur(id, o)   strasse(punkte) → Weg   quer(weg, s)   licht(0..1)   verkehr(f)
// Erzählen   sag(wer, text, o)   reihum(liste)   ziel(text)   marke(id, m)   hinweis(text)   taste(aktion)   film(einstellungen)   zeitlupe(f, sek)   musik(name)   bis(fn, o)
import * as THREE from 'three';
import { Anzeige, Feuer } from './bild.js';
import { Ronny, Jaeger } from './ronny.js';
import { GoldSchwan } from './schwan.js';
import { Weg } from '../story-jagd.js';
import { MAX } from '../max-texte.js';
import { stelleWagen, Stopp } from '../story-szene.js';
import { t } from '../../core/i18n.js';
const { sin, cos, min, max, hypot } = Math, klemm = (v, a, b) => v < a ? a : v > b ? b : v, still = () => {}, A = new THREE.Vector3(), B = new THREE.Vector3();
/** Besetzung; Aussehen wie bei people.make */
export const LEUTE = {
  max: { ...MAX, name: 'Rocco', ton: .8 }, krause: { name: 'Krause', outfit: 'anzug', color: '#7d2f38', seed: 930, age: 61, female: false, fat: .85, hat: 'hut', beard: 'schnauz', glasses: 'pilot', height: 1.74 },
  ronny: { name: 'Ronny', outfit: 'sport', color: '#7a3fb0', seed: 501, age: 27, female: false, hat: 'cap' }, bolle: { name: 'Bolle' }, du: { name: 'Du' }, martin: { name: 'Martin' }, funk: { name: 'Polizeifunk' }, lok: { name: 'Lokführer' },
};

export class Werk {
  constructor(s, W) {
    this.s = s; this.W = W; this.ctx = s.ctx; this.T = THREE; this.wurzel = new THREE.Group(); this.wurzel.name = 'coup'; s.ctx.scene.add(this.wurzel); this.anzeige = new Anzeige(s.ctx); this.fx = new Feuer(s.ctx); this.da = {}; this.leute = new Set(); this.wagen_ = new Set(); this.ronnyNr = 0; this.leben = 100; this.ruhe = 9; this.versuch = 0; this.milde = 1; this.eile = 1; this.waffe = false; this.ruht = false; this.lauf = { zeit: 0, schuesse: 0, treffer: 0, schaden: 0, ronnys: 0, wagen: 0, extra: {} }; this.kp = { x: 0, y: 0, z: 0, vx: 0, vz: 0 };
    this.los = [s.ctx.bus.on('waffe:schuss', () => { this.lauf.schuesse++; })]; s.tick((dt) => this.#tick(dt));
  }
  #tick(dt) {
    if (dt > 0) { this.lauf.zeit += dt; this.ruhe += dt; } const film = this.W.kino.film; if (!film && this.ruhe > 5 && this.leben < 100) this.leben = min(100, this.leben + dt * 14); this.anzeige.balken('leben', this.zeigLeben || this.leben < 99.5 ? { name: this.lebenName ?? 'Leben', wert: this.leben / 100, farbe: '#6fae5c' } : null); this.anzeige.update(dt, film ? 1 : this.leben / 100);
    for (const j of [...this.wagen_]) j.update(dt); /* erst die Fahrzeuge, dann wer darauf steht */ for (const r of [...this.leute]) r.update(dt); this.fx.update(dt); this.da.schwan?.glanz(dt); if (this.zl && (this.zl.t -= this.ctx.time.real || .016) <= 0) { this.zl = null; if (!this.scheitert) this.ctx.time.scale = 1; }
  }
  /** beginnt jede Szene und jeden neuen Anlauf */
  neu(versuch) { this.versuch = versuch; this.milde = max(.45, 1 - .18 * versuch); this.leben = 100; this.ruhe = 9; this.scheitert = false; this.ruht = false; this.zeigLeben = false; this.waffe = false; this.eile = 1; this.zl = null; this.ctx.time.scale = 1; this.anzeige.klar(); this.anzeige.sterne(0); for (const k of [...this.anzeige.b.keys()]) if (k !== 'leben') this.anzeige.balken(k, null); }

  // --- Körper
  /** Spieler oder sein Fahrzeug, mit Geschwindigkeit in der Welt */
  koerper() { const P = this.ctx.player, v = P.vehicle, k = this.kp, p = v?.pos ?? P.pos, u = v?.vel ?? P.vel; k.x = p.x; k.y = p.y; k.z = p.z; k.vx = (u?.x ?? 0) + (v ? 0 : P.platform?.velocity?.x ?? 0); k.vz = (u?.z ?? 0) + (v ? 0 : P.platform?.velocity?.z ?? 0); return k; }
  boden(x, z) { return this.s.y(x, z); }
  /** freie Schusslinie zwischen zwei Punkten? Fahrzeuge zählen nicht als Deckung */
  sicht(a, b) { A.set(a.x, a.y, a.z); B.set(b.x, b.y, b.z).sub(A); const l = B.length(); if (l < 1) return true; const r = this.ctx.world.raycast(A, B.divideScalar(l), l - .7); return !r || r.kind === 'vehicle'; }
  /** Schaden am Spieler; von: Ort des Schützen (roter Pfeil). Bei 0: scheitern('ERLEDIGT') oder das, was K.tod sagt */
  treffer(n, von) {
    if (this.W.kino.film || this.scheitert || this.sicher > this.s.zeit) return; n *= this.milde; this.leben = max(0, this.leben - n); this.ruhe = 0; this.lauf.schaden += n; const { cam, audio } = this.ctx, k = this.koerper(); let w = 0; if (von) { this.ctx.camera.getWorldDirection(A); const a = Math.atan2(-A.x, -A.z), b = Math.atan2(-(von.x - k.x), -(von.z - k.z)); w = Math.atan2(sin(b - a), cos(b - a)); } this.anzeige.treffer(w, klemm(n / 9, .5, 2)); cam?.shake?.(klemm(n * .03, .12, .6)); audio?.play?.('hit', { vol: .55, rate: .9 + Math.random() * .2 }); if (this.leben <= 0) this.scheitern(...(this.tod ?? ['Erledigt', this.reihum(['Rocco sagt, das sah besser aus als es war.', 'Kurz hinlegen. Dann noch mal.', 'Einer der Ronnys ruft: „Ich hab wen getroffen!“ Alle sind überrascht.'])]));
  }
  heile(n = 100) { this.leben = min(100, this.leben + n); }
  /** Zeitlupe, graues Bild, großes Wort, dann beginnt die Szene neu */
  scheitern(wort = 'Gescheitert', text = '') { const s = this.s; if (this.scheitert || s.tot || s.stopp) return; this.scheitert = true; this.ctx.time.scale = .22; this.ctx.audio?.play?.('fail', { vol: .7 }); const mit = this.gemeinsam?.voraus()[0]; this.anzeige.aus(t(wort).toUpperCase(), mit ? `${mit.name} ist schon weiter und zieht dich mit.` : text); setTimeout(() => { if (s.tot || !this.scheitert) return; this.ctx.time.scale = 1; if (mit && this.gemeinsam.voraus().length) s.brich(new Stopp('weiter')); else s.fail(); }, this.s.auto ? 50 : 2300); }

  // --- Dinge
  /** meldet ein Ding an: liegt unter K.da[name], bis weg(name), Scheitern oder Abbruch */
  ding(name, objekt, weg = () => objekt.weg?.()) { this.weg(name); this.da[name] = objekt; const ab = this.s.merke(() => { if (this.da[name] === objekt) delete this.da[name]; weg(objekt); }); (this.ab ??= new Map()).set(name, ab); return objekt; }
  weg(name) { const f = this.ab?.get(name); this.ab?.delete(name); if (f && this.da[name]) f(); }
  /** Fahrzeug hinstellen, liegt unter K.da[o.name ?? type]. o: { name, color, y, driver } */
  wagen(type, x, z, h, o = {}) { const { vehicles, player } = this.ctx, v = vehicles.spawn(type, x, z, h, { temp: true, color: o.color, y: o.y, driver: o.driver }); if (!v) throw new Error('Fahrzeug fehlt: ' + type); v.wach = true; return this.ding(o.name ?? type, v, () => { if (player.vehicle === v) player.exit?.(true); vehicles.remove(v); }); }
  /** Spieler sofort ans Steuer, Motor an, rollt mit tempo m/s */
  steige(v, { tempo = 0, motor = true } = {}) { const { player, cam } = this.ctx; if (player.vehicle !== v) { if (player.vehicle) player.exit?.(true); v.schonAn = motor; player.enter(v); v.schonAn = false; } v.starten?.(true); if (tempo) { v.vel?.set?.(-sin(v.heading) * tempo, v.vel.y ?? 0, -cos(v.heading) * tempo); if ('speed' in v) try { v.speed = tempo; } catch { /* nur lesbar */ } } if (cam) { cam.yaw = v.heading; cam.snap?.(true); } return v; }
  setze(v, x, z, h, y) { stelleWagen(v, x, z, h, y); }
  ronny(o) { const r = new Ronny(this, o); this.leute.add(r); this.gemeinsam?.teile(this, 'r', r, 'faelle'); this.s.merke(() => r.weg()); return r; }
  jaeger(o) { const j = new Jaeger(this, o); this.wagen_.add(j); this.gemeinsam?.teile(this, 'j', j, 'knall'); this.s.merke(() => j.weg()); return j; }
  schwan() { return this.da.schwan ?? this.ding('schwan', new GoldSchwan(this.ctx)); }
  /** Figur der Besetzung (LEUTE) in die Szene stellen, wie s.npc */
  figur(id, o = {}) { return this.s.npc(id, { ...LEUTE[id], ...o }); }
  /** Weg über das Straßennetz durch die Punkte [[x,z],…] (genau: true = gerade durch die Punkte) */
  strasse(p, { genau = false, mode = 'car' } = {}) { const l = p.map((q) => Array.isArray(q) ? { x: q[0], z: q[1] } : q); if (genau) return new Weg(l); const r = []; for (let i = 1; i < l.length; i++) { const e = this.s.route(l[i - 1], l[i], mode); r.push(...(i > 1 ? e.slice(1) : e)); } return new Weg(r.filter((q, i) => !i || hypot(q.x - r[i - 1].x, q.z - r[i - 1].z) > .5)); }
  /** Abstand des Spielers quer zum Weg bei s, rechts positiv */
  quer(weg, s) { const q = weg.at(s), k = this.koerper(); return (k.x - q.x) * cos(q.heading) - (k.z - q.z) * sin(q.heading); }
  /** Tageslicht des Coups: 0 = goldener Abend, .6 = Dämmerung, 1 = blaue Nacht (Winter entsprechend früher) */
  licht(k, ms) { const w = !!this.ctx.edition?.winter, a = w ? 14.9 : 20.05, b = w ? 17.6 : 22.4; return this.s.hour(a + (b - a) * k, ms ? { ms } : {}); }
  /** Verkehrsdichte 0..1 bis zum Ende der Szene */
  verkehr(f) { const T = this.ctx.traffic; if (!T) return still; const alt = T.spiel; T.spiel = f; return this.s.merke(() => { T.spiel = alt; }); }

  // --- Erzählen
  /** Untertitel, ohne Stimme und ohne das Spiel anzuhalten. frist: verfällt nach so vielen Sekunden Wartezeit */
  sag(wer, text, o = {}) { const p = this.s.say(LEUTE[wer]?.name && !this.s.figuren.has(wer) && !['bolle', 'du', 'martin'].includes(wer) ? LEUTE[wer].name : wer, text, { stumm: true, frist: 5, ...o }); p?.catch?.(still); return p; }
  /** nächster Eintrag einer Liste, der Reihe nach, ohne sofortige Wiederholung */
  reihum(l) { const m = this.rm ??= new Map(), i = m.get(l) ?? (Math.random() * l.length | 0); m.set(l, (i + 1) % l.length); return l[i % l.length]; }
  ziel(text) { this.s.objective(text); }
  marke(id, m) { this.s.marker(id, m); }
  /** kleiner Hinweis oben rechts (alle anderen schweigen im Coup) */
  hinweis(text, ms) { this.ctx.ui.toast(text, { mission: true, ms }); }
  taste(a) { return t(this.ctx.input.label(a)); }
  /** Kamerafilm wie s.cut; niemand schießt, die Uhr der Gegner steht */
  async film(l) { this.W.kino.film = true; try { await this.s.cut(l); } finally { this.W.kino.film = false; } }
  zeitlupe(f = .3, sek = .8) { this.ctx.time.scale = f; this.zl = { t: sek }; }
  musik(n) { return this.s.musik(n); }
  /** wartet, bis fn() wahr ist. o.hilf: was beim Überspringen und im Selbsttest passieren soll */
  bis(fn, o) { return this.s.until(fn, o); }
  extra(name, n = 1) { this.lauf.extra[name] = (this.lauf.extra[name] ?? 0) + n; }
  dispose() { this.ctx.waffe?.weg?.(); /* die Pistole kommt nicht mit in die freie Stadt */ for (const f of this.los) f?.(); this.anzeige.weg(); this.fx.weg(); this.wurzel.removeFromParent(); this.ctx.time.scale = 1; }
}

