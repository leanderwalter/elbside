// Die Schwalbe ist immer dabei: Besitz, Rufen (Taste B), freier Start im Sattel, Speichern, Hinweise. Bausteine: schwalbe-platz.js (Stellplatz), schwalbe-fahrtwind.js
// (Kette), schwalbe-sozius.js (Mitfahrer), schwalbe-orte.js (Plätze und Rampen), schwalbe-app.js (Telefon, Zubehör).
//
// ctx.schwalbe
//   mine                     das Fahrzeug oder null; faehrt = mine, solange der Spieler draufsitzt, sonst null; besitzt (bool)
//   call()                   pfeifen, sie kommt angefahren -> true, wenn sie kommt (oder schon da ist)
//   give({color, x, z, h, y, v, still})   gehört jetzt dem Spieler. v = vorhandenes Fahrzeug übernehmen (Geschichte), x/z = dort hinstellen, sonst neben den Spieler
//   setColor(id | Name | Hex | [Lack, Sitz])   setTuning(0..3)   farbe {id, name, lack, sitz}, farben [8]
//   km                       Kilometerstand (setzbar);   style {punkte, mal, laeuft, beste, summe, rekorde}
//   hol(x, z, h, y)          ohne Umstände hinstellen;  fahrtwind, sozius, orte, zubehoer = Teilsysteme
// Ereignisse: 'schwalbe:ruf' {art}, 'schwalbe:da' {v}, 'schwalbe:mein' {v}, dazu die der Bausteine
// Die Geschichte braucht nichts zu wissen: 'story:reward' {vehicle: 'moped' | 'schwalbe'} übergibt die Schwalbe des Kapitels, spätere Kapitel fahren automatisch mit Farbe und Anbauten des Spielers.
import * as THREE from 'three';
import { stellplatz, anlauf, passt, merkeHaeuser } from './schwalbe-platz.js';
import { Fahrtwind } from './schwalbe-fahrtwind.js';
import { Sozius } from './schwalbe-sozius.js';
import { Orte } from './schwalbe-orte.js';
import { Zubehoer, app } from './schwalbe-app.js';
import { ANIM } from '../life/people-anim.js';
import { obj, passend } from './shop-stand.js';
const { sin, cos, abs, min, max, hypot, sqrt, random } = Math, aus = (l) => l[random() * l.length | 0], klemm = (v, a, b) => max(a, min(b, v));

let STRAHL = null;
const START = { x: 4.6, z: 27.1, h: -1.774 }, GOLD = 19.1; // Markt, Blick die Collegienstraße hinunter
const START_W = { x: -57, z: 17.2, h: -1.748 }; // Winter: von der Schlossstraße her, der Weihnachtsmarkt liegt links voraus
const LEER = () => ({ hat: false, farbe: 'himmelblau', km: 0, tuning: 0, x: null, z: null, y: null, h: 0, sitzt: false, rek: {}, mit: {}, orte: {}, fahrten: 0, martin: 0, frei: {}, an: {}, tipps: {} });
let FARBEN = [['olivgruen', 'Olivgrün', '#5f6638', '#2a2520'], ['billardgruen', 'Billardgrün', '#17694a', '#d8cdb4'], ['tundragrau', 'Tundragrau', '#9da08f', '#6b3a2c'], ['himmelblau', 'Himmelblau', '#4f9fd0', '#d9d6cc'], ['saharabraun', 'Saharabraun', '#b07c48', '#33261d'], ['safrangelb', 'Safrangelb', '#e3a01c', '#222120'], ['bordeaux', 'Bordeaux', '#6d1524', '#d3c3a4'], ['mattschwarz', 'Mattschwarz', '#232427', '#7b4a2b']].map(([id, de, lack, sitz]) => ({ id, name: { de }, lack, sitz }));

const T = {
  keine: ['Du pfeifst. Es kommt keine. Du hast ja auch noch keine.', 'Niemand kommt. Am Bahnhof steht eine unter einer Plane, die hört dich noch nicht.'],
  sitzt: ['Du sitzt drauf.', 'Sie ist unter dir. Schon die ganze Zeit.', 'Näher geht es nicht.'],
  fremd: ['Erst aussteigen. Sie ist eifersüchtig.', 'Nicht, solange du fremdfährst.'],
  luft: ['Erst landen, dann pfeifen.', 'Fliegen kann sie nicht. Der Name täuscht.'],
  spiel: ['Gerade nicht. Sie wartet draußen.'],
  wasser: ['Schwimmen kann sie nicht. Sie wartet am Ufer.'],
  unten: ['Sie wartet unten. Treppen steigen lehnt sie ab.', 'Unten steht sie schon. Du musst nur noch runter.'],
  draussen: ['Hier drin wird nicht gefahren. Sie wartet vor der Tür.', 'Sie wartet draußen. Manieren hat sie.'],
  weit: ['Hier kommt sie nicht hin. Sie steht an der nächsten Straße.', 'Zu eng, zu nass oder zu wild. Sie wartet an der nächsten Straße.'],
  hinten: ['Hinter dir.', 'Dreh dich mal um.', 'Sie steht hinter dir. Und tut, als wäre nichts.'],
  hier: ['Steht doch da.', 'Sie blinkt schon.', 'Hinter dir. Oder davor. Jedenfalls da.'],
};

// ---------------------------------------------------------------- Pfeifen: zwei Finger an den Mund, Kopf leicht zurück
ANIM.pfeifen ??= { up: 1, dur: 1.15, loop: 1.15, f(R, t, c) {
  ANIM.idle?.f ? ANIM.idle.f(R, t, c) : 0; const e = (a, b) => { const k = klemm((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }, u = e(0, .2) * (1 - e(.92, 1.15)), b = e(.26, .34) * (1 - e(.84, .92));
  R.arm(1, .2 + (.045 - .2) * u, 1.0 + (1.475 - 1.0) * u, -.1 + (-.185 + .1) * u, .9, -.9 + .2 * u, .1, .5 * u); R.hand(1, .35 + .45 * u); R.face(.1, .22 * b, .5 * b);
} };

export default {
  id: 'schwalbe', mine: null, cache: {}, farben: FARBEN,

  init(ctx) {
    this.ctx = ctx; { const roh = obj(ctx.save.get('schwalbe', {})); this.st = passend(LEER(), roh); if (Array.isArray(roh.farbe) && roh.farbe.every((f) => typeof f === 'string') && roh.farbe.length) this.st.farbe = roh.farbe; } this.uhr = 0; this.ruht = 0; this.zuletzt = -99; this.gut = null; this.fahrt = 0; this.tippT = 9; this.auftritt = null; this.wartet = null; const { bus } = ctx;
    this.fahrtwind = new Fahrtwind(this); this.sozius = new Sozius(this); this.orte = new Orte(this); this.zubehoer = new Zubehoer(this);
    import('./schwalbe-ueberraschungen.js').then((m) => m.start(this)).catch((e) => console.error('[überraschungen]', e)); // Szenen und Schilder am Wegrand
    import('../vehicles/schwalbe-modell.js').then((m) => { if (m.FARBEN?.length) this.farben = FARBEN = m.FARBEN.map((f) => ({ ...f })); }).catch(() => {});
    ctx.audio?.register?.('schwalbe:pfiff', { v: 2, db: -17, ref: 9, max: 160, render: (k, i) => { const h = i ? 1.06 : 1, x = k.osc(.66, (t) => h * (t < .27 ? 1480 + 1050 * (t / .27) ** 1.7 : 1750 + 1250 * Math.sin(min(1, (t - .27) / .3) * 2.1)) + 14 * Math.sin(t * 90)); k.env(x, (t) => t < .24 ? min(1, t / .03) * min(1, (.24 - t) / .03) : t < .29 ? 0 : min(1, (t - .29) / .025) * min(1, (.66 - t) / .12)); k.add(x, k.env(k.bp(k.noise(.66), 2300, 2.5), (t) => (t < .24 || t > .29) ? min(1, (.66 - t) / .1) : 0), 0, .1); return k.fade(x, .01, .04); } });
    for (const k of ctx.world?.tiles?.values?.() ?? []) k.then?.(merkeHaeuser).catch(() => {}); bus.on('tile:buildings', ({ list }) => merkeHaeuser(list));
    bus.on('ready', () => { ctx.ui?.phone?.register?.(app(this));
      // Muster, das nie zu sehen ist: Seine Grafikprogramme sind übersetzt, bevor die echte zum ersten Mal im Bild steht. Sonst sitzt man die ersten Augenblicke auf Luft
      if (ctx.programme?.vorrat) import('../vehicles/schwalbe-modell.js').then((m) => { const f = this.farbe; this.muster = m.baueSchwalbe(0, [f.lack, f.sitz], { zubehoer: { ...this.st.an } }); this.muster.setZubehoer(ctx.weihnachtsstadt?.schwalbe?.teile?.() ?? {}); /* beide Ausstattungen liegen dann fertig gerechnet bereit, sonst 30 ms beim Aufsteigen */ ctx.programme.vorrat(this.muster.object3d, true); }).catch((e) => { this.muster ??= {}; console.warn('[schwalbe] Muster', e); });
    });
    bus.on('play', () => { this.spielt = true; const q = ctx.query; if (q.has('auto') || q.has('x') || q.has('game')) return; if (ctx.menu?.modus === 'frei') this.wartet = { t: 0, stand: ctx.save.get('stand') }; });
    bus.on('save:reset', () => { this._ab(); this.st = LEER(); this.cache = {}; });
    bus.on('story:start', ({ id }) => { this.wartet = null; this.kapitel = id; this.bekommen = id !== 'k1'; if (!this.bekommen) this._ab(); });
    // Fahrt von der Schlosskirche zur Hundertwasserschule: goldene Marke in der freien Stadt. Sobald es die große Mission gibt (ctx.missionen), übernimmt deren Marke.
    let schule = null; const S0 = { x: -383, z: -21 }, da = () => this.spielt && !ctx.missionen && !ctx.story?.active && !ctx.minigames?.active; ctx.bus.on('play', () => {
      if (schule || ctx.missionen) return; schule = ctx.interact.add({ x: S0.x, z: S0.z, r: 5, key: 'talk', prio: 2, label: { de: 'Zur Hundertwasserschule fahren' }, enabled: da, action: () => ctx.minigames.start('ausfahrt', { strecke: 'schule' }) });
      setInterval(() => ctx.ui?.marker?.('schwalbe:schule', da() ? { x: S0.x, y: ctx.world.height(S0.x, S0.z) + 2.4, z: S0.z, label: 'Fahrt zur Hundertwasserschule', color: '#d9a441', icon: 'moped' } : null), 1500);
    });
    bus.on('story:reward', (e) => { if (['moped', 'schwalbe', 'simson'].includes(e?.vehicle)) this.give({ v: this._ausGeschichte(), still: true }); });
    bus.on('story:end', ({ id, done }) => { if (id === 'k1' && done && !this.bekommen) this.give({ v: this._ausGeschichte(), still: true }); this.kapitel = null; });
    bus.on('player:exit', ({ v }) => { if (v !== this.mine || !v) return; this.st.sitzt = false; this._merkeOrt(); this.merken(); this.ruht = 0; if (v.nachSturz) { this._marke(true); this.eben = ctx.time.now + 12; } /* nach dem Sturz zeigt sie, wo sie liegt, und F gehört ihr wie nach dem Pfiff: Wer fliegt, landet gut 4 m vor ihr, sie liegt dann hinter der Kamera */ else if (this.rufMarke) this._marke(false); });
    bus.on('player:enter', ({ v }) => { if (v !== this.mine || !v) return; this.st.sitzt = true; this.fahrt0 = this.fahrt; this._marke(false); this.merken(); this.neuGepfiffen = 0; });
    bus.on('minigame:start', () => { this.auftritt && this._fertig(true); this._marke(false); });
    addEventListener('pagehide', () => { if (this.mine) { this._merkeOrt(); this._schreib(); } });
  },

  /** Das Ladebild wartet (main.js), bis ihr Muster gebaut ist und sie, wenn es ohne Menü losgeht, daneben steht (findet sie keinen Platz, nicht länger als drei Spielsekunden) */
  get startet() { const { ctx } = this; return !ctx.booted && (!!ctx.programme?.kann && !this.muster || !!this.spielt && ctx.time.now < 3 && !this.mine && !this.wartet && !ctx.story?.active && !ctx.minigames?.active && !ctx.query.has('test') && !ctx.menu?.open); },

  // ---------------------------------------------------------------- Zustand
  get km() { return this.st.km; }, set km(n) { this.st.km = +n || 0; if (this.mine) this.mine.km = this.st.km; this.merken(); },
  get faehrt() { const v = this.mine; return v && this.ctx.player?.vehicle === v ? v : null; },
  /** im ersten Kapitel bekommt man sie erst noch */
  get besitzt() { return this.st.hat && (!this.ctx.story?.active || this.kapitel !== 'k1' || this.bekommen); },
  get farbe() { const f = this.st.farbe; return Array.isArray(f) ? { id: 'eigen', name: { de: 'Eigener Ton' }, lack: f[0], sitz: f[1] ?? '#2a2520' } : this.farben.find((q) => q.id === f) ?? this.farben[3]; },
  get style() { const k = this.fahrtwind.kette, r = this.st.rek; return { punkte: k ? Math.round(k.roh) : 0, mal: k ? Math.floor(k.mal) : 1, laeuft: !!k, beste: r.kette ?? 0, summe: r.summe ?? 0, rekorde: r }; },
  setColor(c) {
    let f = c; if (typeof c === 'number') f = '#' + c.toString(16).padStart(6, '0'); if (c?.id) f = c.id; const s = String(f).toLowerCase(), q = !Array.isArray(f) && this.farben.find((x) => x.id === s || this.ctx.t(x.name).toLowerCase() === s || x.lack.toLowerCase() === s);
    if (!q && !Array.isArray(f) && !/^#[0-9a-f]{3,8}$/.test(s)) return this.farbe; this.st.farbe = q ? q.id : Array.isArray(f) ? f.map(String) : [s, '#2a2520']; const z = this.farbe; this.mine?.setColor?.([z.lack, z.sitz]); this.merken(); this.ctx.bus.emit('schwalbe:farbe', { farbe: z }); return z;
  },
  setTuning(n) { this.st.tuning = klemm(n | 0, 0, 3); this.mine?.setTuning?.(this.st.tuning); this.merken(); return this.st.tuning; },
  merken() { this.neu = true; },
  _schreib() { this.neu = false; this.ctx.save.set('schwalbe', this.st); },
  _merkeOrt() { const v = this.mine, s = this.st; if (!v || v.removed) return; s.x = +v.pos.x.toFixed(1); s.z = +v.pos.z.toFixed(1); s.y = +v.pos.y.toFixed(1); s.h = +v.heading.toFixed(2); s.sitzt = this.ctx.player?.vehicle === v; },

  // ---------------------------------------------------------------- Fahrzeug
  _ab() { this.auftritt = null; this._marke(false); const v = this.mine; if (!v) return; this._merkeOrt(); this.mine = null; if (!v.removed) this.ctx.vehicles.remove(v); },
  /** macht aus einem Fahrzeug die Schwalbe des Spielers */
  _nimm(v) {
    if (this.mine === v || !v) return v; const alt = this.mine; this.mine = v; if (alt && !alt.removed) this.ctx.vehicles.remove(alt); v.mine = v.owned = true; const f = this.farbe, s = this.st; v.setColor?.([f.lack, f.sitz]); v.setTuning?.(s.tuning); v.setZubehoer?.({ ...s.an, ...this.ctx.weihnachtsstadt?.schwalbe?.teile() }); v.km = s.km; this.ctx.bus.emit('schwalbe:mein', { v }); return v;
  },
  /** ohne Umstände hinstellen (holt sie aus dem Schuppen, falls sie gerade nicht in der Welt ist) */
  hol(x, z, h = 0, y) {
    const f = this.farbe, s = this.st, { vehicles } = this.ctx; if (this.mine && !this.mine.removed) { this.mine.liegt = 0; this.mine.place(x, z, h, y); return this.mine; }
    this.mine = null; const v = vehicles.spawn('schwalbe', x, z, h, { y, color: [f.lack, f.sitz], km: s.km, tuning: s.tuning, zubehoer: { ...s.an, ...this.ctx.weihnachtsstadt?.schwalbe?.teile() } }) ?? vehicles.spawn('moped', x, z, h, { y }); return v ? this._nimm(v) : null;
  },
  give(o = {}) {
    const neu = !this.st.hat; this.st.hat = true; this.bekommen = true; if (o.color) this.setColor(o.color); const { player } = this.ctx;
    if (o.v) this._nimm(o.v); else if (o.x != null) this.hol(o.x, o.z, o.h ?? 0, o.y); else if (!this.mine) { const p = player.vehicle?.pos ?? player.pos, q = this._platz({ x: p.x, y: p.y, z: p.z, blick: player.heading }) ?? { ...START, y: undefined }; this.hol(q.x, q.z, q.h, q.y); }
    this._merkeOrt(); this._schreib(); if (neu && !o.still) this.ctx.ui.toast({ de: `Sie gehört dir. ${this._taste('schwalbe')} pfeift sie her.` }, { icon: 'moped', ms: 5000 }); return this.mine;
  },
  _ausGeschichte() { const p = this.ctx.player?.vehicle; if (p?.type === 'schwalbe') return p; const m = this.ctx.story?.szene?.fahrzeuge; for (const k of ['simson', 'schwalbe', 'moped']) { const v = m?.get?.(k)?.v; if (v?.type === 'schwalbe' && !v.removed && !v.driver) return v; } return null; },
  _taste(n) { return this.ctx.t(this.ctx.input.label(n)); },

  /** freie Stelle neben {x, y, z, blick}, nie unter dem Dach eines Wahrzeichens (deren Innenräume stehen nicht in den Stadtdaten) */
  _platz(o) { const zu = []; for (let i = 0; i < 9; i++) { const q = stellplatz(this.ctx, { ...o, belegt: zu.length ? (X, Z) => zu.some((b) => hypot(b.x - X, b.z - Z) < 2.8) : null }); if (!q || !this._ueberdacht(q)) return q ?? zu[0] ?? null; zu.push(q); } return zu[0]; },
  _ueberdacht(q) {
    const { ctx } = this, w = ctx.world, nah = (ctx.landmarks?.list ?? []).filter((e) => e.built && e.object3d && hypot(e.x - q.x, e.z - q.z) < e.radius + 25); if (!nah.length) return false;
    // ringsum Mauern eines Wahrzeichens (keine gewöhnlichen Häuser): dann ist es ein Innenraum
    let frei = 0, mauer = 0; const o = { x: q.x, y: q.y + 1.1, z: q.z }; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2 + .05, h = w.raycast(o, { x: cos(a), y: 0, z: sin(a) }, 42, { noTerrain: true }); if (!h) frei++; else if (h.kind !== 'building') mauer++; } if (frei <= 2 && mauer >= 8) return true;
    const R = STRAHL ??= new THREE.Raycaster(); R.far = 78; R.camera = ctx.camera; R.ray.origin.set(q.x, q.y + 80, q.z); R.ray.direction.set(0, -1, 0); for (const e of nah) try { if (R.intersectObject(e.object3d, true).some((h) => h.point.y > q.y + 1.3)) return true; } catch { /* Modell lässt sich nicht abtasten */ } return false;
  },

  // ---------------------------------------------------------------- Rufen
  call(o = {}) {
    const { ctx } = this, { player: P, ui, audio, world: w } = ctx, sag = (k, icon = 'moped') => { ui.toast({ de: aus(T[k]) }, { icon, ms: 3200 }); return false; };
    if (!P || P.locked && !o.still || ctx.time.now - this.zuletzt < 1.1) return false; if (ctx.minigames?.active) return sag('spiel'); const frei = !ctx.story?.active || this.kapitel !== 'k1'; // nur vor der Übergabe in Kapitel 1 gibt es noch keine
    if (!this.besitzt && !frei) { this.zuletzt = ctx.time.now; this._pfeif(); return sag('keine'); }
    if (P.vehicle && P.vehicle !== this.mine) return sag('fremd'); if (['fall', 'chute'].includes(P.mode) || P.mode === 'foot' && !P.grounded && P.pos.y - w.ground(P.pos.x, P.pos.z, P.pos.y + .3).y > 4) return sag('luft');
    const jetzt = ctx.time.now, nochmal = jetzt - this.zuletzt < 6; this.zuletzt = jetzt; if (this.st.tipps) this.st.tipps.ruf = 1; /* weiß er schon */ if (!this.st.hat) { this.st.hat = true; this.merken(); }
    if (this.faehrt) { const v = this.mine; if (abs(v.speed) > 2 && !v.liegt) return sag('sitzt'); if (!nochmal) { ui.toast({ de: `Hängt sie fest? Noch einmal ${this._taste('schwalbe')}, dann steht sie auf der Straße.` }, { icon: 'moped' }); return true; } return this._befreie(v); }
    const p = P.pos, v = this.mine, da = v && !v.removed && !v.liegt && !this.auftritt && hypot(v.pos.x - p.x, v.pos.z - p.z) < 7 && abs(v.pos.y - p.y) < 1.6; this._pfeif(); if (this.auftritt) return true;
    if (da && !nochmal) { this.eben = jetzt + 12; this._gruss(.55); if (random() < .5) sag('hier'); return true; }
    const q = this._platz({ x: p.x, y: p.y, z: p.z, blick: P.mode === 'swim' ? P.heading : ctx.cam?.yaw ?? P.heading }) ?? (this.gut && { ...this.gut, art: 'strasse', d: 999 }) ?? { ...START, y: w.height(START.x, START.z), art: 'strasse', d: 999 };
    const weit = hypot(q.x - p.x, q.z - p.z); this.auftritt = { q, t: 0, ph: 'pfiff', weit }; ctx.bus.emit('schwalbe:ruf', { art: q.art }); if (P.mode === 'swim') sag('wasser'); else if (q.art === 'unten') sag('unten'); else if (q.art === 'draussen') sag('draussen'); else if (weit > 45) sag('weit'); return true;
  },
  _pfeif() { const { player: P, audio } = this.ctx; if (P.mode === 'foot' && !P.vehicle && !(P.vel && hypot(P.vel.x, P.vel.z) > 4.5)) P.anim?.('pfeifen', { once: true }); setTimeout(() => audio?.play?.('schwalbe:pfiff', { pos: P.pos, vol: .8 }), P.mode === 'foot' ? 230 : 0); },
  _befreie(v) { const p = v.pos, q = this._platz({ x: p.x, y: p.y, z: p.z, blick: v.heading }) ?? this.gut; if (!q) return false; v.liegt = 0; v.place(q.x, q.z, q.h, q.y); this.ctx.cam?.snap?.(true); this._wolke(v, 5); return true; },
  /** zwei kurze Huper, Warnblinken: hier bin ich */
  _gruss(ab = 0) { this.gruss = { t: -ab }; },
  _wolke(v, n = 4) { const f = this.ctx.vehicles?.fx, x = v.pos.x + sin(v.heading) * .8, z = v.pos.z + cos(v.heading) * .8; for (let i = 0; i < n; i++) f?.puff?.({ x: x + random() * .5 - .25, y: v.pos.y + .3, z: z + random() * .5 - .25, vx: random() - .5, vy: .4 + random() * .5, vz: random() - .5, life: .9 + random() * .7, s0: .2, s1: .9 + random() * .7, color: '#c4cdd6', a: .3, drag: 1.4 }); },
  _auftritt(dt) {
    const A = this.auftritt, { ctx } = this, { player: P, world: w } = ctx; if (!A) return; A.t += dt; const q = A.q;
    if (A.ph === 'pfiff') {
      if (A.t < .62) return; A.t = 0; if (P.vehicle) { this.auftritt = null; return; } const nah = A.weit < 30, a = nah && q.art === 'neben' ? anlauf(ctx, q, P.pos, 9) : null, fx = -sin(q.h), fz = -cos(q.h); let v;
      if (a) { v = this.hol(a.x, a.z, q.h, a.y); if (!v) return void (this.auftritt = null); v.driver = 'geist'; v.vel.set(fx * min(5.2, sqrt(5.2 * a.m)), 0, fz * min(5.2, sqrt(5.2 * a.m))); v.wake?.(); A.ph = 'rollt'; this._wolke(v, 3); }
      else { v = this.hol(q.x, q.z, q.h, q.y + (nah ? .32 : .02)); if (!v) return void (this.auftritt = null); A.ph = 'steht'; if (nah) this._wolke(v, 7); this._gruss(.1); }
      A.v = v; this._marke(true); return;
    }
    const v = A.v; if (!v || v.removed) return void (this.auftritt = null); if (A.ph === 'steht') { if (A.t > .3) this._fertig(); return; }
    if (v.driver !== 'geist') return void (this.auftritt = null); // jemand ist schon aufgestiegen
    const fx = -sin(v.heading), fz = -cos(v.heading), rest = (q.x - v.pos.x) * fx + (q.z - v.pos.z) * fz, quer = (q.x - v.pos.x) * -fz + (q.z - v.pos.z) * fx, sp = v.vel.x * fx + v.vel.z * fz, soll = min(5.2, sqrt(max(0, 2 * 2.3 * (rest - .1)))), c = v.controls;
    c.throttle = klemm((soll - sp) * .7, 0, .7); c.brake = klemm((sp - soll) * .55, 0, 1); c.steer = klemm(quer * .5, -.35, .35); c.handbrake = c.boost = c.pitch = 0; if (!A.hup && rest < 2.6) { A.hup = 1; this._gruss(0); }
    if (rest < .16 || A.t > .8 && abs(sp) < .22 || A.t > 4.2) { if (A.t > 4.2 || hypot(quer, rest) > 1.6) v.place(q.x, q.z, q.h, q.y); this._fertig(); }
  },
  _fertig(hart) { const A = this.auftritt; this.auftritt = null; const v = A?.v; if (!v || v.removed) return; const c = v.controls; c.throttle = c.steer = 0; c.brake = 1; if (v.driver === 'geist') v.driver = null; if (hart) v.place(A.q.x, A.q.z, A.q.h, A.q.y); this.eben = this.ctx.time.now + 12; /* bis dahin gehört F ihr, auch wenn ein Auto näher steht (player.js) */ this._merkeOrt(); this.merken(); this.ctx.bus.emit('schwalbe:da', { v });
    const { player: P, cam, ui } = this.ctx, dx = v.pos.x - P.pos.x, dz = v.pos.z - P.pos.z, a = cam?.yaw ?? P.heading; if (!hart && !P.vehicle && A.q.art === 'neben' && hypot(dx, dz) < 9 && -sin(a) * dx - cos(a) * dz < -.6) ui.toast({ de: aus(T.hinten) }, { icon: 'moped', ms: 2600 }); // nicht im Bild: sonst sucht man sie
  },
  _grussLauf(dt) {
    const G = this.gruss, v = this.mine, { audio } = this.ctx; if (!G) return; if (!v || v.removed) { this.gruss = null; return; } const a = G.t; G.t += dt; if (a < 0 && G.t >= 0 || a === 0) v.blink = 2;
    for (const t of [0, .2]) if (a <= t && G.t > t) { const h = audio?.play?.('horn_moped', { pos: v.pos, vol: .6, loop: true }); setTimeout(() => h?.stop?.(.04), t ? 210 : 95); }
    if (G.t > 2.2) { if (v.blink === 2) v.blink = null; this.gruss = null; }
  },
  /** Auf der Minikarte immer; im Bild nur, solange man sie nach dem Rufen sucht (max: .5 = im Bild unsichtbar) */
  _marke(an) { this.rufMarke = an ? this.ctx.time.now : 0; if (!an) this._zeichen(); },
  _zeichen() {
    const v = this.mine, { ui, player: P, time, minigames } = this.ctx; if (!ui?.marker || !P) return; if (!v || v.removed || P.vehicle === v || minigames?.active) { if (this.zeigt) { this.zeigt = ''; ui.marker('schwalbe', null); } return; }
    const d = hypot(v.pos.x - P.pos.x, v.pos.z - P.pos.z, v.pos.y - P.pos.y), t = time.now - this.rufMarke; if (this.rufMarke && (d < 4 && t > 1.5 || t > (d > 40 ? 240 : 25))) this.rufMarke = 0; const an = !!this.rufMarke, k = `${an}${d > 14}${v.pos.x.toFixed(1)}${v.pos.z.toFixed(1)}`; if (k === this.zeigt) return; this.zeigt = k;
    ui.marker('schwalbe', { x: v.pos.x, y: v.pos.y + 1.75, z: v.pos.z, label: an && d > 14 ? 'Schwalbe' : undefined, icon: 'moped', color: '#d9a441', edge: true, max: an ? 0 : .5 });
  },

  // ---------------------------------------------------------------- Freie Stadt: man sitzt schon drauf
  _start(dt) {
    const W = this.wartet, { ctx } = this, { menu, player: P, sky, cam } = ctx; if (!W) return; W.t += dt; if (menu?.busy && W.t < 14) return; this.wartet = null; if (ctx.story?.active || ctx.minigames?.active || menu?.modus !== 'frei') return;
    const p = P.pos, S = W.stand, weiter = S && hypot((P.vehicle?.pos ?? p).x - S.x, (P.vehicle?.pos ?? p).z - S.z) < 1.5; this.st.hat = true; const auf = (v) => { v.schonAn = true; P.pos.set(v.pos.x, v.pos.y, v.pos.z); P.object3d.position.copy(P.pos); P.enter(v); v.starten?.(true); cam && (cam.yaw = v.heading, cam.pitch = .17); cam?.snap?.(true); setTimeout(() => { v.schonAn = false; }, 1500); };
    if (weiter) { const s = this.st; if (s.x != null && (s.sitzt || /^(schwalbe|moped)$/.test(S.v?.typ ?? '')) && hypot(s.x - S.x, s.z - S.z) < 30) { /* der Weg ins Startmenü setzt ab, das Blatt weiß noch, dass man fuhr */ const v = this.hol(S.x, S.z, S.h, S.y); if (v) auf(v); } else if (s.x != null) this.hol(s.x, s.z, s.h, s.y); else this._daneben(); this._schreib(); return; }
    const leih = P.vehicle; if (leih?.type === 'schwalbe' && leih !== this.mine) { const { x, y, z } = leih.pos, h = leih.heading; P.exit(true, true); ctx.vehicles.remove(leih); const v = this.hol(x, z, h, y); if (v) auf(v); }
    else if (!leih && hypot(p.x + 2, p.z - 14) < 30) { const S = ctx.edition?.winter ? START_W : START, q = passt(ctx, S.x, S.z, S.h, ctx.world.height(S.x, S.z) + .3) ? S : this._platz({ ...S, y: ctx.world.height(S.x, S.z), blick: S.h }) ?? S; if (menu?.zeit === undefined) sky?.setHour?.(ctx.edition?.winter ? 16.5 : GOLD); const v = this.hol(q.x, q.z, S.h); if (v) { auf(v); this._schwenk(v); } }
    else if (leih) { const s = this.st.x != null && this._trocken(this.st) ? this.st : START; this.hol(s.x, s.z, s.h, s.y ?? undefined); } // fährt gerade etwas anderes: sie bleibt, wo sie war
    else this._daneben(); this._merkeOrt(); this._schreib();
  },
  /** einmal um die Maschine herum, von vorn nach hinten; wer Gas gibt, bricht ab */
  _schwenk(v) {
    const { cam, input, ui } = this.ctx; if (!cam?.override) return; const L = 3.6, w = this.ctx.world; let T = 0, zu = false; const frei = () => { this.schwenkt = null; ui?.show?.('schwenk'); }; ui?.hide?.('schwenk'); // erst das Bild, dann Tacho, Ortsname und Hinweise
    cam.override(this.schwenkt = (k, dt) => {
      T += dt || 0; if (v.stufe) { v.camD = 2.5; v.stufen?.(); } /* eben stand die Kamera noch weit weg: das Modell sofort zeigen */ const e = klemm(T / L, 0, 1), u = e * e * (3 - 2 * e), a = -.62 - 2.5 * u, r = 2.5 + 1.75 * u, fx = -sin(v.heading), fz = -cos(v.heading), x = v.pos.x + (fx * cos(a) - fz * sin(a)) * r, z = v.pos.z + (fz * cos(a) + fx * sin(a)) * r;
      k.position.set(x, max(v.pos.y + .62 + 1.25 * u, w.height(x, z) + .3), z); k.lookAt(v.pos.x + fx * (.25 + .9 * u), v.pos.y + .78 + .42 * u, v.pos.z + fz * (.25 + .9 * u));
      if (!zu && (e >= 1 || T > .3 && (abs(input.axis('y')) > .2 || abs(input.axis('throttle')) > .2) || this.ctx.player.vehicle !== v)) { zu = true; frei(); cam.yaw = v.heading; cam.pitch = .17; cam.override(null, { blend: .7 }); }
    }, { blend: 0 });
  },
  _daneben() { const P = this.ctx.player, p = P.vehicle?.pos ?? P.pos, q = this._platz({ x: p.x, y: p.y, z: p.z, blick: P.heading }) ?? this.gut; if (q) this.hol(q.x, q.z, q.h, q.y); },

  // ---------------------------------------------------------------- Hinweise auf der ersten Fahrt, einer nach dem anderen und immer nur eine Taste
  tipp(id, text) { const s = this.st.tipps; if (s[id]) return false; s[id] = 1; this.merken(); if (text || TIPPS[id]) this.ctx.ui.toast({ de: text ?? TIPPS[id](this) }, { icon: 'moped', ms: 6200 }); this.tippT = 22; return true; },
  /** Gerade liest oder hört man schon etwas anderes: Lernkarte, Fenster, Gespräch, eine andere Meldung */
  _beschaeftigt() { const { ctx } = this, k = document.documentElement.classList; return !!(ctx.minigames?.active || ctx.player.locked || ctx.menu?.hwAkt || ctx.ui?.isOpen?.() || ctx.ui?.e?.toasts?.childElementCount || k.contains('st-redet') || k.contains('ma-redet')); },
  /** Jeder Hinweis kommt dann, wenn man ihn gerade brauchen kann, und nur, wenn man die Taste noch nicht von selbst gefunden hat. Die Lernkarten (menu.js) gehen vor: Zwischen zweien liegen 3,5 s, darum erst nach 5 ruhigen Sekunden */
  _tipps(dt) {
    const { ctx } = this, s = this.st.tipps, v = this.faehrt, c = v?.controls; if (this.fahrtwind.kette?.n > 1 && !s.kette) this.nachKette = true;
    if (v) { if (c.boost && v.speed > 9) s.ducken = 1; if (c.pitch && v.speed > 3) s.rad = 1; if (c.handbrake && abs(c.steer) > .3 && v.speed > 5) s.quer = 1; if (c.horn) s.hupe = 1; }
    this.stille = this._beschaeftigt() ? 0 : (this.stille ?? 0) + dt; if (ctx.touch?.on /* dort steht es auf den Knöpfen */ || ctx.menu?.kursLaeuft /* sagt gerade dasselbe */ || (this.tippT -= dt) > 0 || this.stille < 5) return;
    if (!v) { if (this.mine && !ctx.player.vehicle && ctx.player.mode === 'foot' && this.fahrt > 8 && hypot(ctx.player.pos.x - this.mine.pos.x, ctx.player.pos.z - this.mine.pos.z) > 9) this.tipp('ruf'); return; }
    const u = v.speed, L = abs(c.steer), f = this.fahrt; for (const [id, jetzt] of [['quer', f > 8 && u > 6 && u < 15 && L > .3], ['ducken', f > 18 && u > 12.5 && L < .2], ['rad', f > 50 && u > 4 && u < 12 && L < .2], ['hupe', f > 80 && u > 3], ['kette', this.nachKette && !this.fahrtwind.kette]]) if (jetzt && !s[id]) return void this.tipp(id);
  },

  // ---------------------------------------------------------------- Takt
  update(dt) {
    const { ctx } = this, P = ctx.player; if (!P || !this.spielt || !dt) return; const v = this.faehrt, spiel = !!ctx.minigames?.active;
    if (ctx.input.pressed('schwalbe') && ctx.playing && !ctx.ui?.isOpen?.()) this.call();
    if (v) { this.eben = 0; this.fahrt += dt * min(1, abs(v.speed) / 3); this.st.km = v.km ?? this.st.km; } this._auftritt(dt); this._grussLauf(dt);
    if (!spiel) { this.sozius.update(dt); this.orte.update(dt); this.fahrtwind.update(dt); this._tipps(dt); } else this.fahrtwind.update(dt);
    if ((this.uhr += dt) < .5) return; const d = this.uhr; this.uhr = 0; this._zeichen(); this._huete(d); if ((this.sich = (this.sich ?? 0) + d) > 5) { this.sich = 0; if (this.mine && !spiel) { this._merkeOrt(); if (v && abs(v.speed) > .5) this.neu = true; this.zubehoer.pruefe(); } if (this.neu) this._schreib(); }
  },
  frame(real) { this._start(real); if (this.schwenkt && this.ctx.cam.fn !== this.schwenkt) { this.schwenkt = null; this.ctx.ui?.show?.('schwenk'); } }, // jemand anders hat die Kamera genommen: Anzeigen zurück
  /** nie verloren: verschwunden, versunken oder umgefallen wird leise geheilt; Fahrzeuge der Geschichte werden zur eigenen */
  _huete() {
    const { ctx } = this, { player: P, world: w, story } = ctx; if (ctx.save.get('schwalbe.hilfe') === 0) { ctx.save.set('schwalbe.hilfe', 1); this.st.tipps = {}; this.merken(); } /* im Menü „Hinweise noch mal zeigen“ gewählt */ if (this.spielt && !this.st.hat && !story?.active && !this.wartet && !ctx.minigames?.active && !ctx.query.has('test') && !ctx.menu?.open) { this.give({ still: true }); this._marke(true); if (!ctx.menu?.kursLaeuft) /* sonst zeigt es der Schnellkurs */ ctx.ui.toast({ de: `Käthe leiht dir ihre Schwalbe. ${ctx.touch?.on ? '„Aufsteigen“ setzt dich drauf, „Absteigen“ wieder ab. „Pfeifen“' : `${this._taste('use')} steigt auf und auch wieder ab. ${this._taste('schwalbe')}`} ruft sie, egal, wo du bist.` }, { icon: 'moped', ms: 7500 }); }
    if (!this.besitzt || ctx.minigames?.active) return;
    if (story?.active) { const e = this._ausGeschichte(); if (e && e !== this.mine) { const m = this.faehrt; if (!m) this._nimm(e); else if (hypot(m.pos.x - e.pos.x, m.pos.z - e.pos.z) < 25) { const { x, y, z } = m.pos, h = m.heading, a = m.vel.clone(); P.exit(true, true); e.place(x, z, h, y); e.schonAn = true; e.vel.copy(a); this._nimm(e); P.enter(e); setTimeout(() => { e.schonAn = false; }, 1500); } return; } }
    const v = this.mine; if (!v || v.removed) { this.mine = null; if (this.auftritt) return; const s = this.st, p = P.vehicle?.pos ?? P.pos; if (s.x == null) this._daneben(); else if (hypot(s.x - p.x, s.z - p.z) > 3 && this._trocken(s)) this.hol(s.x, s.z, s.h, s.y); else this._daneben(); return; }
    if (this.faehrt) { if (v.water < .05 && !v.liegt && !v.luft && abs(v.speed) > 2 && (this.gutT = (this.gutT ?? 0) + 1) % 4 === 0) { const e = w.roads?.nearest(v.pos.x, v.pos.z, 8); if (e && e.dist < e.edge.w / 2) this.gut = { x: v.pos.x, y: v.pos.y, z: v.pos.z, h: v.heading }; } return; }
    if (this.auftritt || v.driver) return; const weg = v.water > .4 || v.pos.y < w.height(v.pos.x, v.pos.z) - 3; this.nassT = weg ? (this.nassT ?? 0) + 1 : 0; if (this.nassT > 5) { this.nassT = 0; const q = this._platz({ x: v.pos.x, y: max(v.pos.y, w.height(v.pos.x, v.pos.z)), z: v.pos.z, blick: v.heading }) ?? this.gut; if (q) this.hol(q.x, q.z, q.h, q.y); }
  },
  _trocken(s) { const w = this.ctx.world, l = w.waterLevel(s.x, s.z); return l == null || w.ground(s.x, s.z, (s.y ?? 0) + .5).y > l - .1; },
};
const TIPPS = {
  ducken: (s) => `${s._taste('sprint')} halten: flach machen. Sieht albern aus, ist aber schneller.`,
  quer: (s) => `${s._taste('handbrake')} halten und lenken: Dann driftet sie. Beim Loslassen gibt es Schub.`,
  hupe: (s) => `${s._taste('horn')} hupt, ${s._taste('lights')} schaltet das Licht. Mehr Schalter hat sie nicht.`,
  rad: (s) => `${s._taste('yawL')} halten: Vorderrad hoch. Gas weg, und es kommt wieder runter.`,
  ruf: (s) => `Geh ruhig. ${s._taste('schwalbe')} pfeift sie wieder her, egal, wo du bist.`,
  kette: () => 'Mehrere Kunststücke hintereinander zählen mehr. Das heißt hier Fahrtwind.',
  sozius: (s) => `Da will jemand mit. Daneben anhalten und ${s._taste('talk')} drücken.`,
};
