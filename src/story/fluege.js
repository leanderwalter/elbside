// Rundflüge: Hubschrauber ab Schwanenteich, Sportflugzeug ab Elbwiese, dazu „Frei fliegen“. Keine Uhr, keine Wertung. Strecken und Texte in fluege-touren.js, Blatt im Menü in fluege-blatt.js.
//   Start     Menü (Rundflüge), Stadtplan (Knopf am Zeichen, F), Tafel am Startplatz (F). Man sitzt gleich drin: auf Tour schwebt oder fliegt die Maschine schon, frei steht sie am Boden.
//   Tour      Ringe von Halt zu Halt, eine Kette aus Pfeilen zeigt hin, Hartmut erzählt über Funk. Wer den Ring verfehlt, bekommt den Halt trotzdem. Ohne Druck auf Hoch und Runter hält die Maschine die Höhe des nächsten Rings.
//   Absturz   Man bleibt sitzen und fliegt am letzten Ring weiter (v.home, vehicles/aircraft.js).
//   Ende      Geld, dann landen, absetzen lassen oder weiterfliegen. Aussteigen, Minispiel, Kapitel und Auftrag beenden jeden Flug.
// ctx.fluege = { touren, aktiv, starte(id) -> Promise<bool>, absetzen(), beenden(), auswahl(platz), frei(), f: laufender Flug { T, v, i, phase: 'tor'|'heim'|'frei' } }
import * as THREE from 'three';
import './fluege.css';
import { t } from '../core/i18n.js';
import { TOUREN, STARTPLATZ, tour, kopf } from './fluege-touren.js';
import { HELIPLATZ } from '../landmarks/heliplatz.js';
import { PLAETZE, BAHN, ort } from '../vehicles/aircraft-platz.js';
import { gebaut } from '../vehicles/aircraft-modelle.js';
import { HORST, JETPLATZ, JETFUSS, punkt } from '../world/planum.js';
import { html as blattHtml, da as blattDa } from './fluege-blatt.js';

const HARTMUT = 'Hartmut, am Funk', TOR = 'flug:tor', ZIEL = 'flug:ziel', GOLD = '#d9a441', wait = (ms) => new Promise((r) => setTimeout(r, ms)), hyp = Math.hypot, klemm = (v, a, b) => v < a ? a : v > b ? b : v, aus = (l) => l[Math.random() * l.length | 0];
/** r Ringradius, weit ab hier erzählt Hartmut, nah so weit daneben zählt noch, weg so viel weiter weg gilt als vorbei, kette Abstand der Pfeile */
const ART = { heli: { r: 17, weit: 200, nah: 140, weg: 45, kette: 34, pfeil: 1.1, tief: 11, icon: 'heli' }, plane: { r: 34, weit: 430, nah: 340, weg: 100, kette: 70, pfeil: 2.2, tief: 17, icon: 'flugzeug' }, f17: { r: 62, weit: 1000, nah: 620, weg: 260, kette: 130, pfeil: 4.6, tief: 26, icon: 'flugzeug' } }, art = (v) => ART[v.type] ?? ART[v.kind], platzVon = (v) => v.type === 'hubschrauber' ? HELIPLATZ : v.type === 'f17' ? JETPLATZ : PLAETZE[v.type];
/** solange geführt wird, stehen nur diese Marken im Bild */
const NUR = (id) => /^(flug:|karte:ziel)/.test(id);
const DANEBEN = ['Knapp vorbei. Zählt trotzdem.', 'Der Ring stand auch wirklich ungünstig. Weiter.', 'Daneben, aber schön geflogen. Weiter zum nächsten.', 'Gesehen ist gesehen. Weiter.'];
const WIEDER = ['Weiter geht es am letzten Halt. Hartmut hat nichts gesehen.', 'Neue Maschine, gleicher Pilot. Du bist wieder am letzten Halt.', 'Schon wieder heil. Weiter vom letzten Halt aus.'];
/** Tasten je Gerät: [Aktionen, Text] */
const HILFE = {
  heli: { titel: 'Hubschrauber', z: [[['fwd'], 'nach vorn'], [['left', 'right'], 'drehen'], [['jump'], 'höher'], [['sprint'], 'tiefer']], satz: 'Loslassen: Er bleibt in der Luft stehen.' },
  plane: { titel: 'Flugzeug', z: [[['left', 'right'], 'Kurve'], [['jump'], 'höher'], [['sprint'], 'tiefer'], [['fwd'], 'mehr Gas'], [['back'], 'weniger']], satz: 'Loslassen: Es fliegt geradeaus weiter.' },
  f17: { titel: 'F-17', z: [[['left', 'right'], 'Kurve, mit Bremse enger'], [['yawL', 'yawR'], 'fein lenken'], [['jump'], 'höher'], [['sprint'], 'tiefer'], [['fwd'], 'Gas, ganz durch: Nachbrenner'], [['back'], 'bremsen'], [['horn'], 'Landehilfe']], satz: 'Loslassen: Sie fliegt geradeaus weiter.' },
};

/** Ringe und Pfeile: drei Ringe aus einer Form, die Pfeile ein Zeichenaufruf. Entsteht beim ersten Rundflug */
class Tore {
  constructor(ctx) {
    this.ctx = ctx; const g = this.g = new THREE.Group(); g.name = 'rundflug'; const ring = new THREE.TorusGeometry(1, .062, 10, 72), c = new Float32Array(ring.attributes.position.count * 3), A = new THREE.Color('#d8432f'), B = new THREE.Color('#fff6df'), n = 73; for (let i = 0; i < c.length / 3; i++) { const q = Math.floor((i % n) / 72 * 11.999) % 2 ? A : B, s = .74 + .26 * klemm(.5 + ring.attributes.normal.getY(i) * .7, 0, 1); c[i * 3] = q.r * s; c[i * 3 + 1] = q.g * s; c[i * 3 + 2] = q.b * s; } ring.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const mat = (o) => new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, ...o }); this.M = [mat({ opacity: 1 }), mat({ opacity: .42, depthWrite: false }), mat({ opacity: 0, depthWrite: false })]; this.R = this.M.map((m) => { const r = new THREE.Mesh(ring, m); r.visible = false; r.renderOrder = 3; g.add(r); return r; });
    const V = new THREE.Shape([[0, 2.1], [2.2, -.5], [2.2, -2.1], [0, .5], [-2.2, -2.1], [-2.2, -.5]].map((q) => new THREE.Vector2(...q))), k = new THREE.ExtrudeGeometry(V, { depth: .5, bevelEnabled: false }).rotateX(-Math.PI / 2 + .75); k.deleteAttribute('uv'); /* Pfeilspitze nach -z, vorn hochgekippt: von hinten sieht man einen Pfeil statt einer Kante */ const f = new Float32Array(k.attributes.position.count * 3), G = new THREE.Color('#ffc32b'); for (let i = 0; i < f.length / 3; i++) { const s = k.attributes.normal.getY(i) > .6 ? 1 : .5; f[i * 3] = G.r * s; f[i * 3 + 1] = G.g * s; f[i * 3 + 2] = G.b * s; } k.setAttribute('color', new THREE.BufferAttribute(f, 3));
    const p = this.P = new THREE.InstancedMesh(k, mat({ transparent: false }), 9); p.frustumCulled = false; p.count = 0; g.add(p); this.m4 = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.a = new THREE.Vector3(); this.b = new THREE.Vector3(); this.s = new THREE.Vector3(); this.puff = 0; g.traverse((o) => { o.castShadow = o.receiveShadow = false; o.userData.noShadow = true; }); ctx.scene.add(g);
  }
  stelle(jetzt, dann, r) { const [a, b] = this.R; for (const [m, o] of [[a, jetzt], [b, dann]]) { m.visible = !!o; if (o) { m.position.set(o.x, o.y, o.z); m.scale.setScalar(r); m.rotation.y = o.dreh ?? 0; } } }
  /** der durchflogene Ring geht auf und verschwindet */
  blitz(o, r, rot) { const m = this.R[2]; m.position.set(o.x, o.y, o.z); m.rotation.y = rot; this.puff = .7; this.pr = r; m.visible = true; }
  weg() { for (const r of this.R) r.visible = false; this.P.count = 0; this.puff = 0; }
  update(dt, p, g, A) {
    if (this.puff > 0) { this.puff -= dt; const k = 1 - Math.max(0, this.puff) / .7, m = this.R[2]; m.scale.setScalar(this.pr * (1 + k * .7)); this.M[2].opacity = (1 - k) * .9; if (this.puff <= 0) m.visible = false; }
    if (!g) { this.P.count = 0; return; } const dx = p.x - g.x, dy = p.y - g.y, dz = p.z - g.z, d = hyp(dx, dy, dz), R = this.R[0]; if (hyp(dx, dz) > A.r * 1.6) R.rotation.y = Math.atan2(dx, dz); /* immer von vorn zu sehen */ const s = 1 + Math.sin(this.ctx.time.now * 3.2) * .025; R.scale.setScalar(A.r * s);
    let n = 0; if (d > A.kette * 1.5) { this.b.set(-dx, -dy, -dz).normalize(); this.q.setFromUnitVectors(this.a.set(0, 0, -1), this.b); const k1 = Math.floor((d - A.kette * .9) / A.kette); for (let k = k1; k > 0 && n < 9; k--) { const w = k * A.kette; if (w < A.r * 1.3) break; this.a.set(g.x + dx / d * w, g.y + dy / d * w - A.tief * w / d, g.z + dz / d * w); /* unter der Maschine beginnend, sonst stünden alle hintereinander */ const nah = klemm((d - w - A.kette * .8) / (A.kette * .6), 0, 1); this.s.setScalar(A.pfeil * nah * (1 - n * .04)); this.P.setMatrixAt(n++, this.m4.compose(this.a, this.q, this.s)); } } this.P.count = n; if (n) this.P.instanceMatrix.needsUpdate = true;
  }
}

class Fluege {
  constructor(ctx) {
    this.ctx = ctx; this.touren = TOUREN; this.plaetze = STARTPLATZ; this.f = null; this.laedt = false; this.t = 0; this.heli = null; this.blatt = { html: (m, H) => blattHtml(this, m, H), da: (m, plan, male) => blattDa(this, m, plan, male) }; const { bus } = ctx;
    bus.on('player:exit', ({ v }) => { if (this.f?.v === v && !this.laedt) this._ende('raus'); }); for (const e of ['minigame:start', 'story:start', 'mission:start', 'job:start']) bus.on(e, () => this._ende('anderes'));
    bus.on('aircraft:land', (e) => this._gelandet(e)); bus.on('aircraft:respawn', ({ v }) => { const f = this.f; if (f?.v !== v) return; f.min = 1e9; f.hand = 0; ctx.cam?.snap?.(); ctx.ui.toast({ de: f.phase === 'frei' ? 'Alles wieder heil. Du stehst am Startplatz, als wäre nichts gewesen.' : f.i ? aus(WIEDER) : 'Schon wieder heil. Alles auf Anfang, der erste Ring wartet noch.' }, { icon: art(v).icon, ms: 5000 }); });
    bus.once('ready', () => this._bereit());
  }
  get aktiv() { return !!this.f || this.laedt; }
  /** Zeit und Platz für einen Flug? Nie mitten in Spiel, Kapitel, Auftrag, Arbeit oder Film */
  frei() { const { minigames: M, story: S, missionen: A, jobs: J, ui, traffic } = this.ctx; return !M?.active && !S?.active && !A?.lauf && !J?.active && !ui.imFilm?.() && !traffic?.riding && !this.laedt; }
  stand(id) { return this.ctx.save.get('fluege', {})?.[id] ?? { mal: 0 }; }
  _bereit() {
    const { ctx } = this, { map, interact, world } = ctx, P = STARTPLATZ; if (ctx.query.has('noflug')) return;
    for (const [id, o] of Object.entries(P)) map?.add?.({ id: 'flug:' + id, art: 'flug', x: o.x, z: o.z, name: o.name, icon: o.icon, text: { de: o.text }, platz: o.platz, nameAb: o.nameAb, da: () => this.frei(), knoepfe: TOUREN.filter((q) => q.platz === id && q.id !== o.direkt).map((q) => ({ id: q.id, text: q.frei ? q.name.replace('Frei fliegen: ', 'Frei: ') : q.name, fn: () => { map.close(); this.starte(q.id); } })), tu: () => { map.close(); if (o.direkt) this.starte(o.direkt); else setTimeout(() => this.auswahl(id), 60); }, tuName: o.direkt ? tour(o.direkt).name : 'Rundflüge' });
    const T = HELIPLATZ.tafel, s = Math.sin(T.rot), c = Math.cos(T.rot), schild = (x, z, r, id) => interact?.add?.({ x, z, y: world.height(x, z), r, key: 'use', label: { de: 'Rundflüge' }, enabled: () => this.frei() && !this.f, action: () => this.auswahl(id) });
    schild(T.x + s * 1.3, T.z + c * 1.3, 3.4, 'teich'); schild(P.wiese.x, P.wiese.z, 3.2, 'wiese');
  }
  // --- Auswahl am Startplatz ---
  async auswahl(platz) {
    const { ui } = this.ctx, l = TOUREN.filter((q) => q.platz === platz); if (this.f || ui.isOpen?.()) return; const i = await ui.dialog({ name: 'Hartmut', portrait: 'flugzeug', text: platz === 'teich' ? 'Einmal hoch? Der Hubschrauber ist warm. Zuschauen kostet nichts, mitfliegen auch nicht.' : 'Einmal hoch? Die Bahn ist frei und die Kühe sind es gewohnt.', options: [...l.map((q) => `${q.name}${q.frei ? '' : `, ${q.min} Minuten`}`), 'Lieber unten bleiben'] }); if (l[i]) await this.starte(l[i].id);
  }
  // --- Menü: Zeile, Blatt und Knöpfe (ui/menu.js) ---
  menue(m, x, tipp) {
    if (x === 'heim' || x === 'aus') { m.resume(); return void (x === 'heim' ? this.absetzen() : this.beenden()); } if (x === 'los') x = this.gewaehlt ?? TOUREN[0].id; if (tipp && this.vorTipp !== x) return this.zeige?.(x); /* Finger: erst zeigen, der zweite Tipp fliegt los */ const vorn = m.fliegt; m.modus = 'frei';
    m.begin(async () => { if (vorn) { const w = this.ctx.edition?.winter; this.ctx.sky?.setHour?.(w ? 14 : 15.5); this.ctx.sky?.setWeather?.('clear'); this.ctx.jobs?.cancel?.(); for (let i = 0; i < 30 && this.ctx.jobs?.active; i++) await wait(50); /* wer aus dem Startmenü kommt, lässt die Schicht liegen */ } await this.starte(x, { vorhang: true }); }); /* aus dem Startmenü bei Tageslicht, sonst sieht man von der Stadt nichts */
  }
  // --- Los geht es ---
  /** setzt den Spieler in die Maschine. vorhang: das Menü hat das Bild schon verdeckt */
  async starte(id, { vorhang = false } = {}) {
    const T = tour(id), { ctx } = this, { ui, player: P, world: W, cam } = ctx; if (!T || this.laedt) return false; if (!this.frei()) { ui.toast({ de: 'Erst zu Ende bringen, was du gerade machst. Der Himmel wartet.' }, { icon: 'flugzeug' }); return false; } const jagd = !vorhang && ctx.traffic?.police?.f?.sperrt(); if (jagd) { ui.toast({ de: jagd }, { icon: 'flugzeug' }); return false; }
    this._ende('neu'); ctx.menu?.fahrt1?.ende?.(); /* Käthes erste Fahrt schriebe sonst ihren Auftrag über den Ring */ this.laedt = true; P.lock?.('flug'); let f = null; try {
      if (!vorhang) await ui.fade(true, 300); if (P.vehicle) P.exit(true, true); const s = T.start; P.teleport(s.x, s.z, s.h); await Promise.race([W.loadAround?.(s.x, s.z, 700), wait(2500)]); if (!this._ruhig()) return false;
      const v = this._maschine(T.typ); if (!v) return false; v.repair?.(); v.auto = null; v.ohneHilfe = true; v.eject = false; v.place(s.x, s.z, s.h, s.y); v.home = { x: s.x, z: s.z, h: s.h, y: s.y }; P.enter(v); if (cam) { cam.yaw = s.h; cam.pitch = v.def.cam?.[2] ?? .2; cam.snap?.(); }
      if (!T.frei) ui.nurMarken = NUR; ui.root?.classList.add('fl-an'); f = this.f = { T, v, A: art(v), i: 0, min: 1e9, gesagt: -1, hand: 0, zeit: 0, phase: T.frei ? 'frei' : 'tor', daneben: 0 }; await wait(vorhang ? 60 : 120);
    } catch (e) { console.error('[fluege]', e); this._ende('fehler'); return false; } finally { this.laedt = false; P.unlock?.('flug'); if (!vorhang) ui.fade(false, 300); }
    this._karte(true); ui.subtitle(HARTMUT, { de: T.los }); if (!T.frei) { ui.banner({ de: T.name }, { de: `${T.tore.length} Halte, keine Uhr, kein Druck` }, { ms: 3000 }); this._tor(); } return true;
  }
  _ruhig() { const { minigames: M, story: S, missionen: A } = this.ctx; return !M?.active && !S?.active && !A?.lauf; }
  /** Maschinen der Elbwiese gibt es nur einmal, die nimmt auch die Tour. Der Hubschrauber am Teich ist ein eigener */
  _maschine(typ) { const { vehicles: V, aircraft: B } = this.ctx; if (typ !== 'hubschrauber') return B?.reset?.(typ); if (!this.heli || this.heli.removed) this._hinstellen(); return this.heli; }
  _hinstellen() { const { x, z, h } = HELIPLATZ, v = this.heli; if (v && !v.removed) { v.repair?.(); v.home = { x, z, h }; v.place(x, z, h); return v; } return this.heli = this.ctx.vehicles.spawn('hubschrauber', x, z, h) ?? null; }
  /** Der Hubschrauber am Teich steht bereit, sobald man in die Nähe kommt, und findet nach Hause, wenn man ihn irgendwo stehen lässt */
  _pflege() {
    this._marke();
    const { player: P, vehicles: V, minigames, query } = this.ctx, p = P?.pos, v = this.heli; if (!p || !V || query.has('noflug') || this.f?.v === v && v) return; const d = hyp(p.x - HELIPLATZ.x, p.z - HELIPLATZ.z);
    if (!v || v.removed) { if (d < 700 && gebaut('hubschrauber') && !minigames?.active) this._hinstellen(); return; } if (v.driver || v.wrack || v.airborne) return; const weg = hyp(v.pos.x - HELIPLATZ.x, v.pos.z - HELIPLATZ.z), dv = hyp(v.pos.x - p.x, v.pos.z - p.z);
    if (d > 1500 && dv > 900) { V.remove(v); this.heli = null; } else if (weg > 20 && dv > 235 && d > 90) this._hinstellen();
  }
  /** Marken über den Startplätzen, nur im freien Spiel und in der Nähe */
  _marke() { const { ui, world } = this.ctx, an = this.frei() && !this.f; if (an === this.markeAn || !world?.height) return; this.markeAn = an; for (const [id, o] of [['teich', HELIPLATZ.tafel], ['wiese', STARTPLATZ.wiese], ['horst', punkt(66, -150)]]) ui.marker('flug:' + id, an ? { x: o.x, y: world.height(o.x, o.z) + 3.7, z: o.z, label: { de: STARTPLATZ[id].direkt ? STARTPLATZ[id].name : 'Rundflüge' }, icon: STARTPLATZ[id].icon, color: '#2f6e8a', edge: false, minor: true, max: 190 } : null); }
  // --- unterwegs ---
  _tor() {
    const { f, ctx } = this, { ui } = ctx, L = f.T.tore, g = L[f.i], n = L[f.i + 1]; this.bild ??= new Tore(ctx); f.min = 1e9; if (n) n.dreh = kopf(g, n); this.bild.stelle({ ...g, dreh: kopf(f.v.pos, g) }, n, f.A.r); ui.marker(TOR, { x: g.x, y: g.y, z: g.z, label: { de: g.n }, icon: f.A.icon, color: '#c8402c' }); ui.objective({ de: `Zum Ring: ${g.n}` }, { title: { de: `Rundflug, Halt ${f.i + 1} von ${L.length}` }, progress: f.i / L.length });
  }
  _weiter(treffer) {
    const { f, ctx } = this, { ui, audio } = ctx, L = f.T.tore, g = L[f.i], n = L[f.i + 1]; if (f.gesagt < f.i) { f.gesagt = f.i; ui.subtitle(HARTMUT, { de: g.text }); }
    if (treffer) { audio?.play?.('collect', { vol: .7, rate: 1 + f.i * .05 }); this.bild.blitz(g, f.A.r, this.bild.R[0].rotation.y); } else { audio?.play?.('pop', { vol: .5 }); if (f.daneben++ < 4) ui.toast({ de: DANEBEN[(f.daneben - 1) % DANEBEN.length] }, { icon: 'flugzeug', ms: 3000 }); }
    f.v.home = { x: g.x, z: g.z, y: g.y, h: n ? kopf(g, n) : f.v.heading }; f.i++; this._karte(false); if (n) this._tor(); else this._geschafft();
  }
  _geschafft() {
    const { f, ctx } = this, { ui, save, audio } = ctx, T = f.T, s = { ...save.get('fluege', {}) }, mal = (s[T.id]?.mal ?? 0) + 1, geld = T.lohn[mal > 1 ? 1 : 0]; f.phase = 'heim'; f.zeit = 0; this.bild.stelle(null, null, 1); s[T.id] = { mal }; save.set('fluege', s); save.addMoney(geld, 'rundflug'); audio?.play?.('success', { vol: .8 });
    ui.banner({ de: 'Rundflug geschafft' }, { de: `${T.name}. ${geld} € Trinkgeld vom Verein.` }, { ms: 4200 }); const heim = this._heim(f.v); f.heim = { x: heim.x, z: heim.z, y: ctx.world.height(heim.x, heim.z) + (f.v.kind === 'heli' ? 6 : 10) }; ui.marker(TOR, null); ui.marker(ZIEL, { x: heim.x, y: ctx.world.height(heim.x, heim.z) + 3, z: heim.z, label: { de: f.v.kind === 'heli' ? 'Landeplatz' : 'Landebahn' }, icon: f.A.icon, color: '#2f6e8a' });
    if (ui.nurMarken === NUR) ui.nurMarken = null; ui.objective({ de: 'Landen oder einfach weiterfliegen' }, { title: { de: 'Rundflug fertig' } }); ui.prompt('flug:heim', { de: 'Absetzen lassen' }, { key: 'skip', label: { de: 'Absetzen lassen' } });
  }
  /** wo es heimgeht: Hubschrauber aufs H, Flugzeug an den Anfang der Bahn, der gerade näher liegt */
  _heim(v) { if (v.type === 'hubschrauber') return HELIPLATZ; const jet = v.type === 'f17', a = jet ? punkt(HORST.length / 2 - 110) : ort(BAHN.length / 2 - 30, 0), b = jet ? punkt(110 - HORST.length / 2) : ort(30 - BAHN.length / 2, 0); return hyp(v.pos.x - a.x, v.pos.z - a.z) < hyp(v.pos.x - b.x, v.pos.z - b.z) ? a : b; }
  /** Aufgesetzt ist noch nicht gelandet: Es zählt, wo die Maschine zum Stehen kommt */
  _gelandet({ v, grade }) { const f = this.f; if (f?.v === v) { f.note = grade; f.steht = 0; } }
  _steht(dt, f, v) {
    if (f.note == null) return; if (v.airborne || v.agl > 1.5) { f.steht = 0; if (v.agl > 4) f.note = f.anders = null; return; } if (hyp(v.vel.x, v.vel.z) > 3 || (f.steht += dt) < .5) return; const { ui, save, audio } = this.ctx, dx = v.pos.x - BAHN.x, dz = v.pos.z - BAHN.z, s = Math.sin(BAHN.heading), c = Math.cos(BAHN.heading), da = v.kind === 'heli' ? hyp(v.pos.x - HELIPLATZ.x, v.pos.z - HELIPLATZ.z) < 14 : v.type === 'f17' ? v.aufBahn(20) : Math.abs(dx * s + dz * c) < BAHN.length / 2 + 25 && Math.abs(dx * c - dz * s) < BAHN.width / 2 + 9;
    if (!da) { if (!f.anders) { f.anders = true; ui.subtitle(HARTMUT, { de: 'Auch eine Art Landeplatz. Heb noch mal ab, oder lass alles stehen, ich hole es später.' }); } return; }
    save.addMoney(5, 'rundflug'); audio?.play?.('fanfare', { vol: .5 }); ui.subtitle(HARTMUT, { de: f.note < 1 ? 'Butterweich, und genau auf den Punkt. Fünf Euro extra. Komm bald wieder.' : 'Unten, und sogar am richtigen Platz. Fünf Euro extra.' }); this._ende('gelandet');
  }
  /** Bild kurz dunkel, dann steht man neben der Maschine am Startplatz */
  async absetzen() {
    const f = this.f, { ctx } = this, { ui, player: P, world: W, aircraft: B, cam } = ctx; if (!f || this.laedt) return; this.laedt = true; P.lock?.('flug'); try {
      await ui.fade(true, 300); const v = f.v, heli = v.type === 'hubschrauber', z = platzVon(v), jet = v.type === 'f17'; if (P.vehicle === v) P.exit(true, true); this._ende('heim'); jet ? P.teleport(JETFUSS.x, JETFUSS.z, JETFUSS.h) : P.teleport(z.x + Math.cos(z.h) * (heli ? 9 : 7), z.z - Math.sin(z.h) * (heli ? 9 : 7), z.h + Math.PI / 2); await Promise.race([W.loadAround?.(z.x, z.z, 500), wait(2000)]); if (heli) this._hinstellen(); else B.reset(v.type); if (cam) { cam.yaw = jet ? JETFUSS.h : z.h + Math.PI / 2; cam.snap?.(); } await wait(120);
    } finally { this.laedt = false; P.unlock?.('flug'); ui.fade(false, 300); }
  }
  /** Tour aus, aber weiterfliegen */
  beenden() { const v = this.f?.v; if (!v) return; this._ende('aus'); this.ctx.ui.toast({ de: 'Rundflug beendet. Flieg, wohin du willst.' }, { icon: art(v).icon }); }
  _ende(warum) {
    const { f, ctx } = this, { ui } = ctx; if (!f) return; this.f = null; const v = f.v; v.eject = true; v.ohneHilfe = false; const h = platzVon(v); if (h) v.home = { x: h.x, z: h.z, h: h.h }; v._weg = ctx.time.now;
    if (ui.nurMarken === NUR) ui.nurMarken = null; ui.root?.classList.remove('fl-an'); this.bild?.weg(); ui.marker(TOR, null); ui.marker(ZIEL, null); ui.prompt('flug:heim', null); if (warum !== 'gelandet') ui.subtitle(null, ''); this._karte(false); if (!f.T.frei && warum !== 'neu') ui.objective(null); if (warum === 'raus' && f.phase === 'tor') ui.toast({ de: 'Ausgestiegen. Der Rundflug läuft dir nicht weg.' }, { icon: 'flugzeug' });
  }
  /** Bleibt die Finger von Hoch und Runter, geht es von selbst auf die Höhe des nächsten Rings */
  _hoehe(dt, f, v, g) { const c = v.controls; f.hand = Math.abs(c.up ?? 0) > .05 || Math.abs(c.pitch ?? 0) > .05 ? 3.5 : f.hand - dt; if (f.hand > 0 || v.auto || !v.airborne || v.agl < 6) return; v.halt = g.y; }
  update(dt) {
    if (!dt) return; if ((this.t -= dt) <= 0) { this.t = 1; if (this.ctx.booted) this._pflege(); } const { f, ctx } = this; this.bild?.update(dt, f?.v.pos, null, null); if (!f || this.laedt) return; const { v, A } = f, p = v.pos; f.zeit += dt; if (ctx.player.vehicle !== v) return this._ende('raus'); this._karteFrisch(); if (f.zeit > (f.T.frei ? 16 : 22)) this._karte(false);
    if (f.phase === 'heim') { const h = f.heim, dh = hyp(p.x - h.x, p.z - h.z); if (v.airborne && dh < (v.kind === 'heli' ? 400 : v.type === 'f17' ? 2600 : 900)) this.bild.update(0, p, h, A); /* in der Nähe zeigen die Pfeile hinunter zum Platz */ if (ctx.input.pressed('skip')) { ctx.input.eat('skip'); return void this.absetzen(); } return this._steht(dt, f, v); } if (f.phase !== 'tor' || v.crashed) return;
    const L = f.T.tore, g = L[f.i], n = L[f.i + 1], d = hyp(p.x - g.x, p.z - g.z); this.bild.update(0, p, g, A); this._hoehe(dt, f, v, g); if (d < A.weit && f.gesagt < f.i) { f.gesagt = f.i; ctx.ui.subtitle(HARTMUT, { de: g.text }); }
    f.min = Math.min(f.min, d); if (d < A.r * 1.1 && Math.abs(p.y - g.y) < A.r * 1.15) this._weiter(true); else if (f.min < A.nah && d > f.min + A.weg || n && hyp(p.x - n.x, p.z - n.z) < A.nah * .7) this._weiter(false);
  }
  // --- kleine Karte mit den Tasten ---
  _karte(an) { if (!an) { const e = this.zettel; if (e) { this.zettel = null; e.classList.add('weg'); setTimeout(() => e.remove(), 400); } return; } if (this.zettel) return; this.zettel = document.createElement('div'); this.zettel.className = 'fl-hilfe platte'; this.zettelS = ''; this.ctx.ui.root.append(this.zettel); this._karteFrisch(); }
  _karteFrisch() {
    const e = this.zettel, { input: I, ui } = this.ctx, H = this.f && (HILFE[this.f.v.type] ?? HILFE[this.f.v.kind]); if (!e || !H) return; const finger = !!this.ctx.touch?.on, z = (finger ? H.z.filter(([A]) => !/jump|sprint|back|horn|yaw/.test(A[0]) && (A[0] !== 'fwd' || H !== HILFE.plane)) /* die Knöpfe sind beschriftet */ : H.z).map(([A, s]) => { const k = [...new Set(A.map((a) => String(t(I.label(a)))))]; return [k.length > 1 && k.every((x) => x.startsWith('Stick')) ? ['Stick ←→'] : k, s]; }), sig = I.lastDevice + JSON.stringify(z); if (sig === this.zettelS) return; this.zettelS = sig;
    e.innerHTML = `<b class="kapital">So fliegst du</b><ul>${z.map(([k, s]) => `<li><span>${k.map((x) => ui.taste(x)).join('')}</span>${s}</li>`).join('')}</ul><p>${H.satz}${this.f.T.frei ? '' : ' Die Höhe hält Hartmut.'}</p>`;
  }
}

export default { id: 'fluege', init(ctx) { this.F = ctx.fluege = new Fluege(ctx); }, update(dt) { this.F.update(dt); } };
