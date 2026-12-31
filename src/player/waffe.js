// Waffen der Spielfigur: ziehen, wechseln, zielen, schießen, nachladen, treffen. Kennwerte je Art: waffen-arten.js, was man besitzt: waffen-arsenal.js, was fliegt und knallt: waffen-knall.js, Leiste und Fernrohr: waffen-anzeige.js. Modell, Mündungsfeuer, Löcher und Fadenkreuz: waffe-bild.js. Umfallen und Weglaufen: life/peds.js, Polizisten: life/traffic-leute.js, Bolle: life/traffic-police.js.
// Für andere Systeme (ctx.waffe): an (in der Hand), zielt, magazin (Pistole 0..12), laedt (0 = nein, sonst Fortschritt bis 1), darf() -> bool, zieh(id?), weg()
//   art (Eintrag aus waffen-arten.js), arsenal, wechsle(id) -> bool, visier (Ped in der Bildmitte oder null, solange sie in der Hand ist). In Geschichte, Missionen und Coups gibt es nur die Pistole, unverändert
// Ereignisse: waffe:an {an}, waffe:schuss {x, y, z}, waffe:treffer {art: 'ped'|'polizist'|'auto'|'tier'|'moebel'|'welt', ped|v, x, y, z}
// Treffen kann man alle Erwachsenen (wer keinen eigenen Umfaller hat: waffe-statisten.js), nie Kinder, wer ein Kleinkind schiebt oder zieht und wer auf dem Schulgelände steht: Die laufen weg oder ducken sich kurz. Wer das Spiel noch braucht, steht später wieder auf.
import * as THREE from 'three';
import { ARTEN } from './waffen-arten.js';
import { Arsenal } from './waffen-arsenal.js';
import { Statisten } from './waffe-statisten.js';
import { Flug } from './waffen-knall.js';
import { Anzeige } from './waffen-anzeige.js';
import { WaffenRad } from './waffen-rad.js';
const { sin, cos, hypot, atan2, asin, abs, min, max, exp, random, sqrt, PI } = Math, wk = (a) => atan2(sin(a), cos(a)), klemm = (v, a, b) => v < a ? a : v > b ? b : v;
const SCHULE = { x: 950, z: -1117, r: 130 };
const O = new THREE.Vector3(), D = new THREE.Vector3(), V = new THREE.Vector3(), W = new THREE.Vector3(), N = new THREE.Vector3(), MU = new THREE.Vector3(), ZI = new THREE.Vector3(), RI = new THREE.Vector3(0, 0, -1);
const HOLZ = /^(tree|baum|hecke|fence|zaun|bank|bench|tisch|moebel|wood|stand|tuer|kulisse|steg)$/, BLECH = /^(vehicle|boat|post|pole|mast|rail|gelaender|sign|metal|pfosten|furniture|car|truck|plane|heli|bike|moto)$/, VOGEL = /taube|spatz|ente|entin|gans|huhn|storch|kranich|schwan|rotkehl/;
const FEST = /^(sit|bike|moped|scooter|drive|row|paddle|ride|climb|swim|jump|fall|dive|skydive|chute|glide|dead|kneel|push|pull)$/, FAHRER = ['Der war frisch gewaschen!', 'Weg hier, weg hier, weg hier!', 'Jetzt zieht’s auch noch durch die Tür!', 'Das glaubt mir doch keine Versicherung!', 'Ich will nach Hause!'], aus = (l) => l[random() * l.length | 0];
/** Modell, Feuer, Löcher, Klänge. Fehlt es, schießt es sich unsichtbar */
const BILD = import.meta.glob('./waffe-bild.js')['./waffe-bild.js'];

/** Verhalten der groben Sachen (krass/LIES.md), geladen erst, wenn man eine besitzt */
const KRASS = import.meta.glob(['./krass/*.js', '!./krass/*-bau.js', '!./krass/lib*.js'], { import: 'default' });

/** Strahl O + D·t gegen eine stehende Säule (Fuß px,py,pz). -> t | null */
function saeule(px, py, pz, r, h) { const L = D.x * D.x + D.z * D.z; if (L < 1e-4) return null; const t = ((px - O.x) * D.x + (pz - O.z) * D.z) / L; if (t <= 0) return null; const q = hypot(O.x + D.x * t - px, O.z + D.z * t - pz); if (q > r) return null; const y = O.y + D.y * t; return y < py || y > py + h ? null : max(.05, t - sqrt((r * r - q * q) / L) * .8); }
/** gegen einen gedrehten Kasten im Fahrzeug: halbe Breite, unten, oben, halbe Länge, Mitte längs. -> t | null, setzt N */
function kasten(v, hw, y0, y1, hl, zm = 0) {
  const s = sin(v.heading), c = cos(v.heading), dx = O.x - v.pos.x, dz = O.z - v.pos.z, o = [dx * c - dz * s, O.y - v.pos.y, dx * s + dz * c - zm], d = [D.x * c - D.z * s, D.y, D.x * s + D.z * c], a = [-hw, y0, -hl], b = [hw, y1, hl]; let t0 = -1e9, t1 = 1e9, k = 0, g = 1;
  for (let i = 0; i < 3; i++) { if (abs(d[i]) < 1e-6) { if (o[i] < a[i] || o[i] > b[i]) return null; continue; } let u = (a[i] - o[i]) / d[i], w = (b[i] - o[i]) / d[i], e = -1; if (u > w) { [u, w] = [w, u]; e = 1; } if (u > t0) { t0 = u; k = i; g = e; } t1 = min(t1, w); } if (t0 > t1 || t0 <= .05) return null;
  if (k === 1) N.set(0, g, 0); else { const x = k === 0 ? g : 0, z = k === 2 ? g : 0; N.set(x * c + z * s, 0, -x * s + z * c); } return t0;
}

export default {
  id: 'waffe', gaeste: new Set() /* Gegner aus den Coups (story/coup/ronny.js): { gast, pos, groesse, p }; Dinge ohne Figur dazu rund: Halbmesser (Fässer) */, an: false, zielt: false, art: ARTEN.pistole, visier: null, magazin: ARTEN.pistole.magazin, laedt: 0, bild: null,
  async init(ctx) {
    this.ctx = ctx; Object.assign(this, { takt: 0, anschlag: 0, blueh: 0, rueck: 0, treffT: 0, heb: 0, ruheT: 0, freiT: 0, hierT: 0, warnT: 0, zornT: 0, klick: false, vonLT: false, geht: false, seh: 0, geduckt: [], geister: [], kaputt: 0, ruhig: 0, leerT: 0, rohr: false, rohrAn: false, nach: null }); this.arsenal = new Arsenal(ctx); this.flug = new Flug(ctx, this); this.anzeige = new Anzeige(ctx); this.rad = new WaffenRad(ctx, this); this.statisten = new Statisten(this); this.krass = new Map(); for (const A of this.arsenal.liste()) this._krass(A.id); for (const e of ['minigame:start', 'story:start', 'mission:start']) ctx.bus.on(e, () => { for (const k of this.krass.values()) k.leer?.(); }); ctx.bus.on('waffen:neu', ({ id } = {}) => { if (id) this._krass(id);  if (!this.arsenal.hat(this.art.id)) this.weg(); }); ctx.bus.on('photo:on', () => { this._rohr(false); this.rohrAn = false; for (const k of this.krass.values()) k._still?.(); }); /* im Fotomodus steht die Zeit, update() läuft nicht */
    /** steht in player.fireHandler, solange die Pistole in der Hand ist: Tritt und Schneeball schweigen */ this.nichts = () => {};
    for (const e of ['minigame:start', 'story:start', 'pause']) ctx.bus.on(e, (v) => v !== false && this.weg()); // in der Pause läuft update() nicht
    try { const m = await BILD?.(); if (m?.WaffenBild) this.bild = new m.WaffenBild(ctx); } catch (e) { console.warn('[waffe] ohne Bild', e); }
  },
  darf() { return !this._grund(); },
  /** lädt das Verhalten einer groben Waffe, einmal */
  async _krass(id) { const f = KRASS[`./krass/${id}.js`]; if (!f || ARTEN[id]?.art !== 'krass' || this.krassLaedt?.has(id)) return; (this.krassLaedt ??= new Set()).add(id); try { const K = await f(); this.krass.set(id, new K(this.ctx, this)); } catch (e) { this.krassLaedt.delete(id); console.error('[waffe]', id, e); } },
  _k(n, ...a) { const k = this.art.art === 'krass' ? this.krass.get(this.art.id) : null; if (!k?.[n]) return; try { return k[n](...a); } catch (e) { if (this.kaputt++ < 5) console.error('[waffe]', this.art.id, n, e); } },
  /** warum gerade nicht? null = darf · 'kurz' = gleich wieder · 'hier' = an diesem Ort nicht · 'nein' = steckt weg */
  _grund() {
    const { ctx } = this, P = ctx.player, v = P.vehicle; if (!ctx.playing || ctx.minigames?.active || ctx.cam?.fn || P.mode === 'free') return 'nein'; const coup = ctx.coup?.waffe; if (ctx.nurRaum || !coup && (ctx.story?.active || ctx.missionen?.aktiv) || this._schule(P.pos.x, P.pos.z)) return 'hier';
    if (v) { if (v.kind !== 'moto' && coup !== 'alles' || ctx.traffic?.riding) return 'hier'; if (v.liegt || v.sturzT > 0) return 'kurz'; } else if (P.mode !== 'foot') return 'nein'; if (P.locked || ctx.paused || ctx.menu?.open || ctx.ui?.isOpen?.()) return 'nein';
    return ctx.cam?.photo || P.climb || P.tumble || P.entering || P.seat ? 'kurz' : null;
  },
  /** alle, die man treffen kann: Passanten, Leute rund ums Auto und die Gäste. Gäste zuletzt: Sie gelten vor dem Eintrag derselben Figur in peds.list (_strahl) */
  _ziele() { const { peds, traffic } = this.ctx; return [...peds?.list ?? [], ...(traffic?.leute?.l ?? []).filter((f) => !f.liegt), ...this.gaeste]; },
  _trifft(q) { return q.gast ? q.gast.treffbar() : q.leute ? this.ctx.traffic.leute.treffbar(q) : this.ctx.peds.treffbar(q); },
  _schule(x, z) { return hypot(x - SCHULE.x, z - SCHULE.z) < SCHULE.r; },
  _nicht() { if (this.hierT > 0) return; this.hierT = 4; this.ctx.ui?.toast?.({ de: 'Hier nicht.' }); },
  _b(n, ...a) { if (!this.bild?.[n] || this.kaputt > 40) return; try { return this.bild[n](...a); } catch (e) { if (this.kaputt++ < 3) console.error('[waffe] Bild', n, e); } },

  /** Geschichte, Missionen und Coups sind auf die Pistole abgestimmt */
  _nurPistole() { const { ctx } = this; return !!(ctx.coup || ctx.story?.active || ctx.missionen?.aktiv || ctx.minigames?.active); },
  _nimm(id) { this._k('weg'); this._krass(id); const A = this.art = ARTEN[id]; this.magazin = A.ohneEnde ? A.magazin : this.arsenal.geladen(id); this.laedt = 0; this.ruhig = 0; this.nach = null; this._b('waehle', A); },
  /** andere Waffe in die Hand, zieht auch gleich */
  wechsle(id) {
    if (!this.arsenal.hat(id) || this._nurPistole() || this.an && this.art.id === id) return false; if (!this.an) { this.arsenal.waehle(id); return this.zieh(id) && (this.anzeige.leiste(this.arsenal.liste(), id, this.arsenal), true); }
    this._rohr(false); this.rohrAn = false; this._merke(); this.arsenal.waehle(id); this._nimm(id); this.takt = .38; this.anschlag = this.blueh = this.rueck = 0; this.visier = null; this.ctx.audio?.play?.('pistole_raus', { vol: .7, pos: this.ctx.player.pos }); this.anzeige.leiste(this.arsenal.liste(), id, this.arsenal); return true;
  },
  _merke() { if (!this.art.ohneEnde) this.arsenal.setze(this.art.id, this.magazin); this.arsenal.ruhe(); },
  /** Ziffern, Mausrad, Knopf (gehalten: waffen-rad.js): nur wenn man mehr als die Pistole hat */
  _rad(I, g) {
    if (!this.arsenal.mehrere || g || this._nurPistole()) return this.rad.zu(); const L = this.arsenal.liste(), R = this.rad.schritt(I, L); if (R === 'offen') return; for (const c of I.keysTyped ?? []) { const z = /^Digit([1-9])$/.exec(c), A = z && L[z[1] - 1]; if (A) { this.wechsle(A.id); return; } } if (!this.an) return;
    let d = 0; if (I.wheel && !this.rohr) { d = Math.sign(I.wheel); I.wheel = 0; } if (R === 'kurz') d = 1; if (d && L.length > 1) this.wechsle(L[(L.indexOf(this.art) + d + L.length) % L.length].id);
  },
  /** Blick durchs Zielfernrohr: solange die Ich-Ansicht, das Mausrad zoomt. Am Gamepad Steuerkreuz ↑↓ stufenlos, am kleinen Controller B in drei Stufen */
  _rohr(an, dt = 0) {
    const { cam, input: I } = this.ctx, Z = this.art.zoom; if (an && !this.rohr) { this.rohr = true; this.vorher = cam.mode; cam.mode = 'first'; this.fov = Z[0]; this._b('fernrohr', true); } else if (!an && this.rohr) { this.rohr = false; if (cam.mode === 'first') cam.mode = this.vorher ?? 'third'; cam.setFov(null); this._b('fernrohr', false); this.anzeige.rohr(false); }
    if (!this.rohr) return; I.now.delete('camera'); /* Ansicht wechseln geht erst nach dem Absetzen */ if (I.wheel) { this.fov = klemm(this.fov * (1 + Math.sign(I.wheel) * .16), Z[1], Z[2]); I.wheel = 0; }
    if (I.lastDevice === 'gamepad') { if (I.klein) { if (I.pressed('zoomNah')) { this.fov = [Z[0], sqrt(Z[0] * Z[1]), Z[1]].find((f) => f < this.fov - .3) ?? Z[0]; this.ctx.audio?.play?.('click', { vol: .3 }); } } else { const q = (I.down('zoomNah') ? 1 : 0) - (I.down('zoomFern') ? 1 : 0); if (q) this.fov = klemm(this.fov * exp(-q * 1.1 * dt), Z[1], Z[2]); } for (const a of ['job', 'lights', 'skip']) I.eat(a); /* liegen auf denselben Knöpfen */ }
    cam.setFov(this.fov); this.anzeige.rohr(true, this.fov);
  },

  zieh(id) {
    if (this.an || this._grund()) return false; const { player: P, cam, bus } = this.ctx; this._nimm(this._nurPistole() ? 'pistole' : this.arsenal.hat(id) ? id : this.arsenal.an); this.an = true; this.takt = .3; this.ruheT = 0; this.vonLT = false; P.fireHandler = this.nichts; this.heb = cam?.mode !== 'first' && cam?.pitch > .1 ? .4 : 0;
    this._b('zeigen', true); bus.emit('waffe:an', { an: true }); return true;
  },
  weg() {
    this.rad.zu(); if (!this.an) return; const { player: P, bus } = this.ctx; this._k('weg'); this._rohr(false); this.rohrAn = false; this._merke(); this.anzeige.weg(); this.visier = this.nach = null; this.an = this.zielt = this.vonLT = false; this.laedt = this.anschlag = this.treffT = 0; if (P.fireHandler === this.nichts) P.fireHandler = null; /* der Schneeball meldet sich im nächsten Bild selbst zurück */ this._langsam(false);
    this._b('zeigen', false); this._b('fadenkreuz', { sichtbar: false, zielt: false, streuung: 0, treffer: false }); bus.emit('waffe:an', { an: false });
  },
  /** beim Zielen geht man Schritt */
  _langsam(an) { if (an === this.geht) return; this.geht = an; this.ctx.input.virtual('walk', an ? 1 : 0); },

  // --- Ablauf ---
  update(dt) {
    const { ctx } = this, { input: I, player: P, cam } = ctx, g = this._grund(), pad = I.lastDevice === 'gamepad', virt = abs(I.virt.get('fire') ?? 0) > .5; this.hierT -= dt; this.warnT -= dt; this.zornT -= dt; this._ducken(dt); this.statisten.update(dt); this._hinweis(dt, g); if (this.flug.aktiv) this.flug.update(dt); for (const [id, k] of this.krass) if (k.aktiv) try { k.update(dt); } catch (e) { if (this.kaputt++ < 5) console.error('[waffe]', id, e); } this.anzeige.update(dt);
    if (this.an && (g === 'nein' || g === 'hier')) { this.weg(); if (g === 'hier' && this._schule(P.pos.x, P.pos.z)) this._nicht(); }
    if (this.an && this.art.id !== 'pistole' && this._nurPistole()) this.weg();
    if (I.pressed('waffe') && !(P.vehicle && pad && !I.klein && (g === 'hier' || P.vehicle.airborne || P.vehicle.luft > .1)) /* RB: im Flugzeug Ruder, im Sprung Salto */) { I.eat('waffe'); if (this.an) this.weg(); else if (!g) this.zieh(); else if (g === 'hier') this._nicht(); } else if (!this.an && !g && pad && !P.vehicle && I.pressed('aim') && this.zieh()) this.vonLT = true;
    this._rad(I, g); if (!this.an) return;
    // Der erste Klick ohne gefangene Maus fängt nur die Maus ein
    const taste = I.bind.fire.k?.some((k) => I.keys.has(k)); if (I.pressed('fire')) this.klick = !taste && !pad && !virt && !I.finger && !I.locked; if (!I.down('fire')) this.klick = false; const ab = I.down('fire') && !this.klick && !g && !this.rad.still; if (I.finger && I.pressed('fire') && !g && !P.vehicle) { this.daumT = .75; this.zielT = this.selbstT = 0; this.vor = this.visier ? 0 : .35; } I.eat('fire'); // Finger: Der Druck auf „Schuss“ schwenkt zum Gegner, der erste Schuss wartet kurz darauf
    if (I.finger && this.art.zoom && I.pressed('aim')) this.rohrAn = !this.rohrAn; /* am Handy schaltet der Knopf um, der Daumen muss ja noch zielen */ if (P.vehicle) this.rohrAn = false; /* im Sattel gibt es den Knopf nicht */ this.zielt = !g && !this.rad.still && (I.down('aim') && (I.locked || pad || !!I.finger) || this.rohrAn && !!I.finger); this._rohr(this.zielt && !!this.art.zoom && !P.vehicle && !this.laedt, dt); if (this.rohr && cam) { const n = ctx.time.now; cam.yaw += cos(n * 1.3) * .0016 * dt; cam.pitch += cos(n * 2.1) * .0014 * dt; } /* Atem */ this._langsam(this.zielt && !P.vehicle); if (cam) this._haftet(dt); if (ctx.time.frame % 3 === 0) this._pfeile(); if (ab || this.zielt) this.ruheT = 0; else if ((this.ruheT += dt) > 5 && this.vonLT) return this.weg(); // mit LT gezogen: steckt von allein wieder weg
    this.takt -= dt; this.anschlag = max(0, this.anschlag - dt); this.treffT = max(0, this.treffT - dt); this.blueh *= exp(-5 * dt);
    if (this.nach && (this.nach.t -= dt) <= 0) { ctx.audio?.play?.(this.nach.n, { vol: .9, pos: P.pos }); this.nach = null; } this._laden(dt, ab); const bereit = this.art.art !== 'krass' || this.krass.has(this.art.id) && this._k('vor', dt, ab && !this.laedt && this.magazin > 0) !== false;
    if (this.rueck > 0 && cam) { const q = this.rueck * (1 - exp(-7 * dt)); this.rueck -= q; cam.pitch += q; if (this.rueck < 2e-4) this.rueck = 0; } if (this.heb > 0 && cam) { this.heb -= dt; if (I.look?.y) this.heb = 0; else cam.pitch += (.05 - cam.pitch) * (1 - exp(-9 * dt)); }
    let los = false; if (this.vor > 0) { this.vor -= dt; if (!this.haft || this.vor <= 0 || abs(this.haftA) < .07) { this.vor = 0; los = !g; } }
    if ((los || ab && !(this.vor > 0)) && this.takt <= 0 && !this.laedt && this.magazin > 0 && bereit) this._schuss(); else if (this.zielt || this.anschlag > 0 || ctx.time.frame % 4 === 0) this.visier = this._ziel(0).ped ?? null;
    if (!P.vehicle && !g && (this.zielt || this.anschlag > 0)) P.heading = wk(P.heading + wk(atan2(-RI.x, -RI.z) - P.heading) * (1 - exp(-18 * dt)));
    this._b('fadenkreuz', { sichtbar: !g && !this.rad.offen, zielt: this.zielt, streuung: this._streu(), treffer: this.treffT > 0 });
  },
  _laden(dt, ab) {
    const A = this.art, S = this.arsenal, da = S.vorrat(A.id); if (this.laedt) {
      if (A.einzel && ab && this.magazin > 0) { this.laedt = 0; return; } // Patrone für Patrone: Wer drückt, schießt
      if ((this.laedt = min(1, this.laedt + dt / A.laden)) >= 1) { this.laedt = 0; if (A.ohneEnde) this.magazin = A.magazin; else { this.magazin += S.lade(A.id, A.einzel ? 1 : A.magazin - this.magazin); S.setze(A.id, this.magazin); } } return;
    }
    if (A.ohneEnde) { if (this.magazin <= 0 && this.takt < .08) this.laedt = .001; return; } this.ruhig = ab ? 0 : this.ruhig + dt; this.leerT -= dt;
    if (!da) { if (ab && this.magazin <= 0 && this.takt <= 0) { this.takt = .4; this.ctx.audio?.play?.('pistole_leer', { vol: .9, pos: this.ctx.player.pos }); if (this.leerT <= 0) { this.leerT = 9; this.ctx.ui?.toast?.({ de: `${A.name} ist leer. Nachschub gibt’s bei Rudi im Hafen.` }); } } return; }
    if (this.magazin <= 0 && this.takt < .08 || this.magazin < A.magazin && this.takt <= 0 && this.ruhig > (A.einzel ? .8 : 3.5) && !this.rohr) this.laedt = .001; // in Ruhe füllt sie sich von allein auf
  },
  late(dt) { this.statisten.late(dt); if (this.rad.offen && this._grund()) this.rad.zu(); /* läuft auch, wenn update() steht */ if (!this.bild || !(dt > 0)) return; const P = this.ctx.player; this._b('update', dt, { an: this.an && !P.climb && !P.tumble && !P.entering && !P.seat, zielt: this.zielt || this.anschlag > 0, laedt: this.laedt, richtung: RI, fahrt: !!P.vehicle }); },
  _streu() { const P = this.ctx.player, v = P.vehicle, sp = v ? 0 : hypot(P.vel.x, P.vel.z); return (this.zielt ? this.art.streu[0] : this.art.streu[1] + (v ? .001 : 0)) + this.blueh * (this.zielt ? .5 : 1) + min(.014, sp * .002); },

  // --- Zielen ---
  /** will einem gerade etwas: Gegner im Coup und Polizei im Einsatz */
  _droht(q) { return q.gast ? !!this.ctx.coup && !q.rund : !!q.polizist && !!this.ctx.traffic?.police?.active; },
  /** Beim Anlegen schwenkt der Blick von selbst auf ein Ziel, damit man sich nicht um die eigene Achse drehen muss: wer einem etwas will, zählt rundum; Passanten nur vor einem und nur ohne Maus. Maus, Stick und Finger haben danach freie Hand.
   *  Mit dem Steuerkreuz bleibt er am Ziel; fällt es um, kommt das nächste. Ohne Ziel drehen links und rechts den Blick (dreht, siehe camera.js) */
  _haftet(dt) {
    const { ctx } = this, { input: I, cam, camera: c, player: P } = ctx, G = I.gamepad?.axes ?? [], kl = !!I.klein, maus = !kl && !I.finger && I.lastDevice !== 'gamepad'; const daum = !!I.finger && (this.daumT = I.down('fire') ? .75 : (this.daumT ?? 0) - dt) > 0; /* am Finger zielt schon „Schuss“, für jede Waffe */ this.dreht = false; if (!this.zielt && !daum || P.vehicle || this.rohr && !kl) { this.haft = null; this.zielT = this.selbstT = 0; return; } this.zielT += dt;
    if (abs(G[2] ?? 0) + abs(G[3] ?? 0) > .1 || !kl && abs(I.look?.x ?? 0) + abs(I.look?.y ?? 0) > (maus ? 7 : 1.5)) { this.haft = null; this.zielT = 1; this.selbstT = .22; return; } if ((this.selbstT -= dt) > 0 || !kl && this.zielT > .75) { this.haft = null; return; }
    const hin = (q) => { const y = q.groesse ? q.pos.y + q.groesse * .7 : q.pos.y + q.dims.h * .55, dx = q.pos.x - c.position.x, dz = q.pos.z - c.position.z, n = hypot(dx, dz); return { n, y, a: wk(atan2(-dx, -dz) - cam.yaw), p: atan2(c.position.y - y, n) - cam.pitch }; }, darf = (q) => q.groesse ? this._trifft(q) : !q.removed;
    if (this.haft) { const h = hin(this.haft), um = !darf(this.haft); if (um || h.n > 48 || abs(h.a) > .7 && this.zielT > .6) { this.haft = null; this.zielT = um && (kl || daum) ? 0 : 1; } }
    if (!this.haft && (ctx.time.frame % 4 === 0 || daum && this.zielT <= dt) && !this._schule(P.pos.x, P.pos.z)) {
      const neu = this.zielT < .5; let m = 1e9, A = null; for (const [L, zu] of [[this._ziele(), 0], [maus ? null : ctx.vehicles?.list, .22]]) for (const q of L ?? []) {
        if (!q.pos || !q.groesse && (!q.dims || q.kind !== 'car' && q.kind !== 'bus' && q.kind !== 'truck' || !q.driver || q.driver === 'player')) continue; const droht = this._droht(q), weit = !neu ? .09 : droht ? 4 : maus ? 0 : daum && !this.zielt ? zu ? 0 : .22 : zu || !kl ? .6 : 1.5; if (!weit) continue;
        const h = hin(q), k = abs(h.a) + h.n * .005 + (neu ? zu - (droht ? 4 : 0) /* wer schießt, geht vor */ : 0); if (h.n < 3 || h.n > 42 || abs(h.a) > weit || k >= m || !darf(q)) continue; O.copy(P.pos); O.y += 1.5; W.set(q.pos.x, h.y, q.pos.z).sub(O); const l = W.length(); if (this._welt(W.normalize(), l - 1)) continue; m = k; A = q;
      }
      if (A && maus && abs(hin(A).a) < .3) this.zielT = 1; /* steht schon fast im Kreuz: Den Rest macht die Maus */ else this.haft = A;
    }
    if (this.haft) { const h = hin(this.haft); this.haftA = h.a; const k = 1 - exp(-(this.zielT < .6 ? 10 : 6) * dt); cam.yaw = wk(cam.yaw + h.a * k); cam.pitch += klemm(h.p, -.5, .5) * k; cam.quiet = 0; } this.dreht = kl && !this.haft && this.zielT > .12;
  },
  /** Pfeile rund ums Fadenkreuz: wer einem etwas will und gerade nicht im Bild ist */
  _pfeile() {
    const { ctx } = this, { cam, player: P } = ctx, L = []; if (this.gaeste.size && ctx.coup || ctx.traffic?.police?.active) { const p = P.pos, rein = (q) => { const dx = q.x - p.x, dz = q.z - p.z, n = hypot(dx, dz), a = wk(atan2(-dx, -dz) - cam.yaw); if (n < 60 && abs(a) > .55) L.push({ n, a }); }; for (const q of this._ziele()) if (this._droht(q) && this._trifft(q)) rein(q.pos); for (const c of ctx.traffic?.cars ?? []) if (c.kind === 'polizei' && !c.off && c.v?.driver && ctx.traffic.police.active) rein(c.v.pos); L.sort((x, y) => x.n - y.n); }
    this.anzeige.pfeile(L.slice(0, 4));
  },
  /** Was liegt in der Bildmitte? setzt O, D, ZI (Punkt), RI (Richtung ab Schulter). streu in rad. -> {art, t, stoff, …, nx, ny, nz} */
  _ziel(streu) {
    const { ctx } = this, { camera: c, player: P, world: w } = ctx, v = P.vehicle, p = v?.pos ?? P.pos, pad = ctx.input.lastDevice === 'gamepad' || !!ctx.input.finger; c.getWorldDirection(D); O.copy(c.position);
    O.addScaledVector(D, max(0, (p.x - O.x) * D.x + (p.z - O.z) * D.z + (v ? .9 : .35))); // erst ab der Figur, was hinter ihr steht, zählt nicht
    // Zielhilfe: klein mit der Maus, groß mit Stick und Finger, im Sattel zählt vor allem die Seite
    const yaw = atan2(D.x, D.z), neig = asin(klemm(D.y, -1, 1)), kegel = max(ctx.input.klein ? v ? .34 : this.zielt ? .1 : .3 : pad ? v ? .16 : .11 : v ? .07 : .016, v && ctx.coup?.zielhilfe || 0 /* Coup: mehr Hilfe im Sattel, rad */) * (this.rohr ? this.fov / 75 : 1) /* im Fernrohr zählt, was im Kreuz ist */, hoch = v ? .35 : pad ? .5 : 1; let A = null, m = kegel;
    if (!this._schule(p.x, p.z)) for (const q of this._ziele()) { const dx = q.pos.x - O.x, dz = q.pos.z - O.z, n = hypot(dx, dz); if (n < .4 || n > (pad ? 45 : 70)) continue; const a = max(0, abs(wk(atan2(dx, dz) - yaw)) - .2 / n); if (a >= m) continue; const y = klemm(O.y + D.y * n, q.pos.y + .5, q.pos.y + q.groesse * .82), k = hypot(a, (atan2(y - O.y, n) - neig) * hoch); if (k < m && this._trifft(q) && !this._schule(q.pos.x, q.pos.z)) { m = k; A = q; V.set(q.pos.x, v || pad ? q.pos.y + q.groesse * .68 : y, q.pos.z); } }
    if (A) { W.copy(V).sub(O); const l = W.length(), h = this._welt(W.normalize(), l); if (!h) D.copy(W); else A = null; }
    if (streu) { const a = random() * PI * 2, r = sqrt(random()) * streu * (A && pad ? .5 : 1); W.set(D.z, 0, -D.x).normalize(); V.crossVectors(W, D); D.addScaledVector(W, cos(a) * r).addScaledVector(V, sin(a) * r).normalize(); }
    const H = this._strahl(p); ZI.copy(O).addScaledVector(D, H.t); if (H.art === 'welt' && H.belag) ZI.y += H.belag;
    // Von der Schulter aus frei? Sonst trifft es, was davor steht (Hausecke neben der Figur)
    V.set(p.x, p.y + (v ? 1.35 : 1.42), p.z); RI.copy(ZI).sub(V); const l = RI.length() || 1; RI.divideScalar(l); if (l > 1.5) { O.copy(V); const e = this._welt(RI, l - .7); if (e) { Object.assign(H, { ped: null, v: null, w: null, martin: null, figur: null }, e); D.copy(RI); ZI.copy(O).addScaledVector(D, e.t); if (e.belag) ZI.y += e.belag; } } return H;
  },
  /** Welt ohne Fahrzeuge (die prüft _strahl genauer) entlang d ab O */
  /** trifft der Strahl die offene Vorderseite (lokal -z) einer Bude? c.offen = [unten, oben] über c.y0 */
  _offen(r, d) { const c = r.collider, o = c?.offen; if (!o || r.y < c.y0 + o[0] || r.y > c.y0 + o[1]) return false; const s = sin(c.rot ?? 0), k = cos(c.rot ?? 0); return d.x * s + d.z * k > .3 && (r.x - c.x) * s + (r.z - c.z) * k < .1 - c.d / 2; },
  _welt(d, max_) {
    const { world: w, roads, edition } = this.ctx, G = this.geister; let r = null, bude = null; for (let i = 0; i < 9; i++) { r = w.raycast(O, d, max_); const offen = r && this._offen(r, d); if (!r?.collider || r.kind !== 'vehicle' && !offen) break; if (offen) bude ??= { ...r, dist: r.dist + r.collider.d - .3 }; r.collider.ghost = true; G.push(r.collider); r = null; } while (G.length) G.pop().ghost = false;
    if (bude && bude.dist < (r?.dist ?? max_)) r = bude; /* über den Tresen hinein, an der Rückwand ist Schluss */ if (!r) return null;
    const H = { art: 'welt', t: r.dist, stoff: 'mauer', belag: 0, nx: -d.x, ny: 0, nz: -d.z }, c = r.collider;
    if (!c) { w.normal(r.x, r.z, N); H.nx = N.x; H.ny = N.y; H.nz = N.z; const b = roads?.height?.(r.x, r.z); H.belag = b > 0 && b < .5 ? b : 0; H.stoff = edition?.winter && !H.belag ? 'schnee' : 'boden'; const l = w.waterLevel(r.x, r.z); if (l != null && l > r.y + .05) { H.stoff = 'wasser'; H.belag = 0; H.t = max(.1, H.t - (l - r.y) / max(.02, -d.y)); } return H; }
    H.stoff = c.kind === 'schneemauer' ? 'schnee' : c.kind === 'furniture' && /bank|baum|tisch|stand|huette|kuebel/.test(c.data?.t ?? '') || HOLZ.test(c.kind ?? '') ? 'holz' : BLECH.test(c.kind ?? '') ? 'metall' : 'mauer'; if (r.top) { H.nx = H.nz = 0; H.ny = 1; return H; }
    let nx = 0, nz = 0; if (c.type === 'circle') { nx = r.x - c.x; nz = r.z - c.z; } else { const q = c.pts; let b = 1e9; for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) { const ex = q[i] - q[j], ez = q[i + 1] - q[j + 1], L = hypot(ex, ez) || 1, u = ((r.x - q[j]) * ex + (r.z - q[j + 1]) * ez) / L; if (u < -.05 || u > L + .05) continue; const e = abs((r.x - q[j]) * ez - (r.z - q[j + 1]) * ex) / L; if (e < b) { b = e; nx = ez / L; nz = -ex / L; } } }
    const L = hypot(nx, nz); if (L > 1e-4) { const s = nx * d.x + nz * d.z > 0 ? -1 : 1; H.nx = nx / L * s; H.nz = nz / L * s; } return H;
  },
  _strahl(p) {
    const { ctx } = this, eig = ctx.player.vehicle, schule = this._schule(p.x, p.z); let H = this._welt(D, this.art.weit) ?? { art: null, t: this.art.weit, stoff: null, belag: 0, nx: 0, ny: 1, nz: 0 };
    for (const v of ctx.vehicles?.list ?? []) { if (v === eig || !v.dims || !v.pos || v.removed) continue; const dx = v.pos.x - O.x, dz = v.pos.z - O.z, f = dx * D.x + dz * D.z, R = v.dims.l * .6; if (f < -R || f > H.t + R || abs(dx * D.z - dz * D.x) > R + .2) continue; const { l, w, h } = v.dims, rad = v.kind === 'moto' || v.kind === 'bike', kurz = v.kind === 'car'; // Karosserie unten, Kabine darüber
      for (const q of rad ? [[w * .22, .1, h * .85, l * .48]] : kurz ? [[w * .48, .18, h * .58, l * .49], [w * .4, h * .58, h * .97, l * .26, l * .04]] : [[w * .48, .2, h * .97, l * .49]]) { const t = kasten(v, ...q); if (t != null && t < H.t) H = { art: 'auto', v, t, stoff: 'metall', belag: 0, nx: N.x, ny: N.y, nz: N.z }; } }
    const wer = this._wer ??= new Map(); wer.clear(); for (const q of this._ziele()) wer.set(q.figur ?? q.p, q); const ich = ctx.player.person; let fig = null; // fig: wer nicht zu treffen ist, duckt sich, der Schuss geht vorbei
    for (const f of ctx.people?.all ?? []) { if (f === ich || !f.object3d.visible || f.gone || this._kind(f)) continue; const e = f.object3d.matrixWorld.elements, q = wer.get(f), x = q?.pos.x ?? e[12], y = q?.pos.y ?? e[13], z = q?.pos.z ?? e[14]; if (abs(x - p.x) + abs(z - p.z) > 200 || eig && hypot(x - p.x, z - p.z) < 1.3) continue; const t = saeule(x, y, z, .31, f.height ?? 1.75); if (t == null || t >= H.t) continue; const trifft = q && !schule && !this._schule(x, z) && this._trifft(q); if (trifft) H = { art: 'ped', ped: q, t, stoff: 'stoff', belag: 0, nx: -D.x, ny: 0, nz: -D.z }; else if (!q || this._braucht(q)) fig = { f, t }; }
    for (const q of this.gaeste) if (q.rund) { const t = saeule(q.pos.x, q.pos.y, q.pos.z, q.rund, q.groesse); if (t != null && t < H.t && this._trifft(q)) H = { art: 'ped', ped: q, t, stoff: 'metall', belag: 0, nx: -D.x, ny: 0, nz: -D.z }; }
    const A = ctx.animals, M = A?.martin; if (M?.object3d.visible) { const o = M.object3d.position, t = saeule(o.x, o.y - .1, o.z, .5, 1.25); if (t != null && t < H.t) H = { art: 'tier', martin: M, t, stoff: null, belag: 0, nx: 0, ny: 1, nz: 0, name: 'martin' }; }
    if (A?.gruppen && !A.weg) for (const g of A.gruppen.values()) { if (!g || hypot(g.x - p.x, g.z - p.z) > (g.r ?? 30) + 90) continue; for (const w of g.l) { if (w.aus || !w.sicht) continue; const t = saeule(w.t.x, w.t.y - .05, w.t.zz, .16 + w.r * .5, .35 + w.r * .9); if (t != null && t < H.t) H = { art: 'tier', w, t, stoff: null, belag: 0, nx: 0, ny: 1, nz: 0, name: w.t.id }; } }
    const F = ctx.furniture; if (F?.nahe) { const E = min(H.t, 45); for (let s = .6; s < E; s += 1.4) { const x = O.x + D.x * s, z = O.z + D.z * s; F.nahe(x, z, .9, (a, b, R, h, hoch) => { const t = saeule(a, h, b, max(.16, R * .8), hoch); if (t != null && t < H.t - .05) H = { art: 'moebel', t, stoff: 'holz', belag: 0, nx: -D.x, ny: 0, nz: -D.z }; }); if (H.t < s) break; } } if (fig && fig.t < H.t) H.figur = fig.f; return H;
  },
  _kind(f) { return f.age < 16 || /kind/.test(f.outfit ?? ''); },
  _braucht(q) { return !!(q.statist || q.leute && !q.polizist || q.fremd || q.extra || q.bewohner || q.beiTalk); },

  // --- Schuss ---
  _schuss() {
    const { ctx } = this, { player: P, cam, bus, peds } = ctx, A = this.art, v = P.vehicle, p = v?.pos ?? P.pos, H = this._ziel(A.art === 'schrot' ? 0 : this._streu()); this.magazin--; this.takt = A.takt; this.anschlag = 1.1; this.blueh = min(A.hoechst, this.blueh + A.auf); if (A.nachklang && (this.magazin > 0 || !A.einzel)) this.nach = { n: A.nachklang[0], t: A.nachklang[1] };
    MU.set(p.x + RI.x * .6, p.y + (v ? 1.35 : 1.42), p.z + RI.z * .6); this._b('muendung', MU); this._b('schuss', MU, ZI);
    if (A.art === 'krass') this._k('schuss', { von: MU, nach: ZI, richtung: RI, H, A, p, v });
    if (A.art === 'wurf' || A.art === 'senf') { // dicht vor einer Wand steckt die Mündung schon dahinter: dann von der Schulter aus. Im Sattel kommt das eigene Tempo dazu
      V.set(p.x, p.y + (v ? 1.35 : 1.42), p.z); const n = V.distanceTo(ZI); if (n < 1.6) MU.copy(V).addScaledVector(RI, klemm(n - .15, .03, .6)); const B = v ? { ...A, tempo: A.tempo + max(0, v.vel.x * RI.x + v.vel.y * RI.y + v.vel.z * RI.z) } : A; if (A.art === 'wurf') this.flug.wirf(MU, ZI, B); else this.flug.spritz(MU, ZI, B); }
    if (cam) { const k = (this.zielt ? A.stoss[0] : A.stoss[1]) * (.8 + random() * .4); cam.pitch -= k; this.rueck += k * .8; cam.yaw += (random() - .5) * k * .5; cam.quiet = 0; if (A.wackel) cam.shake?.(A.wackel); } if (A.leise) return; bus.emit('waffe:schuss', { x: p.x, y: p.y, z: p.z }); if (A.art === 'schrot') this._schrot(A); else if (A.art === 'strahl') this._treffer(H);
    peds?.alarm?.(p.x, p.z, A.laerm); if (H.art && hypot(ZI.x - p.x, ZI.z - p.z) > 12) peds?.alarm?.(ZI.x, ZI.z, 11); this._alle(p); if (H.art) this._alle(ZI, 5);
    if (this.warnT <= 0) { this.warnT = .5; ctx.animals?.scare?.(p.x, p.z, 45, p.y); if (H.art) ctx.animals?.scare?.(ZI.x, ZI.z, 14, ZI.y); for (const c of ctx.traffic?.cars ?? []) if (!c.off && !c.fest && c.kind !== 'polizei' && c.kind !== 'bus' && hypot(c.F.x - p.x, c.F.z - p.z) < 32) c.panic = max(c.panic, 5); }
  },
  /** viele Kugeln auf einmal: jede fliegt für sich, jedes Ziel zählt nur einmal */
  _schrot(A) {
    const P = this.ctx.player, p = P.vehicle?.pos ?? P.pos, o = new THREE.Vector3(p.x, p.y + (P.vehicle ? 1.35 : 1.42), p.z), d = RI.clone() /* von der Schulter zum Punkt in der Bildmitte; D zeigt ab der Kamera */, u = new THREE.Vector3(d.z, 0, -d.x).normalize(), w = new THREE.Vector3().crossVectors(u, d), da = new Set(), st = this.zielt ? A.streu[0] : A.streu[1];
    for (let i = 0; i < A.kugeln; i++) { const a = random() * PI * 2, r = i ? sqrt(random()) * st : 0; O.copy(o); D.copy(d).addScaledVector(u, cos(a) * r).addScaledVector(w, sin(a) * r).normalize(); const H = this._strahl(p); ZI.copy(O).addScaledVector(D, H.t); if (H.art === 'welt' && H.belag) ZI.y += H.belag; if (i) this._b('spur', ZI); const q = H.ped ?? H.v; if (q && da.has(q)) { if (H.v) { N.set(H.nx, H.ny, H.nz); this._b('einschlag', ZI, N, 'metall', H.v.object3d); } continue; } if (q) da.add(q); this._treffer(H); if (H.v && H.t < 16) this.flug.stoss(H.v, D.x * 1.6 * min(1, 1300 / (H.v.mass || 1300)), .3, D.z * 1.6 * min(1, 1300 / (H.v.mass || 1300)), ZI.x, ZI.y, ZI.z); }
  },
  _treffer(H) {
    if (H.figur) this._duck(H.figur); if (!H.art) return; const { ctx } = this, pos = { x: ZI.x, y: ZI.y, z: ZI.z }, e = { art: H.art, ...pos }; N.set(H.nx, H.ny, H.nz); if (N.lengthSq() < .01) N.set(0, 1, 0); N.normalize();
    if (H.stoff === 'wasser') { ctx.player.fx?.splash?.(pos.x, pos.y, pos.z, .12); ctx.audio?.play?.('splash', { pos, vol: .25, rate: 1.5 }); return; }
    if (H.art === 'tier') { this._tier(H, pos); ctx.bus.emit('waffe:treffer', e); return; }
    if (H.art === 'ped' && H.ped.gast) { const { gast } = H.ped; this.treffT = .22; this._b('einschlag', ZI, N, 'stoff', gast.o3); e.gast = gast; e.art = 'gegner'; gast.getroffen(D, ZI); }
    else if (H.art === 'ped') { const f = H.ped; e.ped = f; if (f.polizist) e.art = 'polizist'; if (!(f.leute ? ctx.traffic.leute : ctx.peds).faellt(f, D.x, D.z)) return; this.treffT = .22; this._b('einschlag', ZI, N, 'stoff', f.o3 ?? f.p.object3d); }
    else if (H.art === 'auto') { e.v = H.v; this.treffT = .12; this._b('einschlag', ZI, N, 'metall', H.v.object3d); this._auto(H.v); }
    else { this._b('einschlag', ZI, N, H.stoff); ctx.furniture?.knock?.(pos.x, pos.z, H.art === 'moebel' ? .7 : .45, D.x * 2.6, D.z * 2.6); }
    ctx.bus.emit('waffe:treffer', e);
  },
  /** Fahrer erschrickt: haut ab oder steigt erst mal in die Eisen */
  _auto(v) { const T = this.ctx.traffic, c = T?.carOf?.(v); if (!c || c.off || c.kind === 'polizei') return; T.ton?.(c, .55); if (c.fest || c.kind === 'bus') return; if (random() < .4 && abs(v.speed ?? c.u) > 2 && v.takeable) T.anhalten?.(v, 1.3); c.panic = 9; T.rede?.(c, aus(FAHRER), 2.6); },
  _tier(H, pos) {
    const { animals: A, ui } = this.ctx; if (H.martin) { H.martin.ruf?.(); A.feathers?.(pos.x, pos.y, pos.z, '#f4f1ea', 5); if (this.zornT <= 0) { this.zornT = 20; ui?.toast?.({ de: 'Martin merkt sich das. Martin merkt sich alles.' }, { icon: 'schwan' }); H.martin.attack?.('player', { timeout: 9 }); } return; }
    if (VOGEL.test(H.name)) A.feathers?.(pos.x, pos.y, pos.z, /taube/.test(H.name) ? '#9aa2ab' : '#e9e4d8', 5); A.scare?.(pos.x, pos.z, 16, pos.y); // Federn lassen, mehr nicht
  },

  // --- Wer das Spiel braucht, geht kurz in Deckung und macht danach weiter wie vorher ---
  _alle(p, r = 11) { const wer = this._wer, ich = this.ctx.player.person; for (const f of this.ctx.people?.all ?? []) { if (f === ich || f.gone || !f.object3d.visible || this._kind(f)) continue; const q = wer?.get(f); if (q && !this._braucht(q)) continue; const e = f.object3d.matrixWorld.elements; if (hypot(e[12] - p.x, e[14] - p.z) < r && abs(e[13] - p.y) < 5) this._duck(f); } },
  _duck(f) { if (!f || f.gone || f.liegt || f.flach || this.ctx.coup) return; const g = this.geduckt.find((q) => q.f === f); if (g) { g.t = max(g.t, 1.8); return; } if (f.cur?.d.seat != null || f.base || abs(f.v) > .3 || f.cur && FEST.test(f.cur.name)) return void f.face?.('staunen', 2.5); /* sitzt, fährt oder läuft: nur große Augen */ const c = f.cur && !f.cur.once ? { n: f.cur.name, o: f.cur.o } : null; f.play('kneel'); f.face?.('staunen', 2.5); this.geduckt.push({ f, t: 2 + random() * .8, c }); },
  _ducken(dt) { const L = this.geduckt; for (let i = L.length - 1; i >= 0; i--) { const g = L[i]; if (!g.f.gone && (g.t -= dt) > 0) continue; L[i] = L[L.length - 1]; L.pop(); if (!g.f.gone && g.f.cur?.name === 'kneel') g.f.play(g.c?.n ?? 'idle', g.c?.o ?? {}); } },

  // --- einmal sagen, dass es sie gibt ---
  _hinweis(dt, g) {
    if (this.gesagt) return; const { menu, save, ui, input: I, t } = this.ctx; if (save?.get?.('waffe.hinweis', 0)) { this.gesagt = true; return; } if (this.an) { save?.set?.('waffe.hinweis', 1); this.gesagt = true; return; }
    if (g || menu?.open || menu?.kursLaeuft || menu?.erste || this.ctx.rennen?.lauf || this.ctx.max?.m || this.ctx.jobs?.active || I.finger && !I.finger.waffe) { this.freiT = 0; return; } if ((this.freiT += dt) < 14) return; const L = (a) => t(I.label(a)), pad = I.lastDevice === 'gamepad';
    ui?.toast?.({ de: pad && this.ctx.player.vehicle ? `${L('waffe')} zieht die Pistole. Dann schießt ${I.klein ? I.padName(2, { lage: 'steuer', w: { an: true } }) : L('fire')}.` : I.klein ? `${L('waffe')}: Pistole ziehen und wegstecken. Dann ${I.padName(6, 'pistole')} halten zum Zielen, ${I.padName(7, 'pistole')} schießt.` : pad ? `${L('aim')} zieht die Pistole und zielt, ${L('fire')} schießt.` : I.finger ? `Der Knopf ${L('waffe')} zieht deine Pistole. „Schuss“ zielt gleich mit. Zieh darauf, dann drehst du dich.` : `${L('waffe')} zieht die Pistole und steckt sie weg. Schießen mit der linken Maustaste oder ${L('fire')}.` }, { ms: 8000 }); save?.set?.('waffe.hinweis', 1); this.gesagt = true;
  },
};
