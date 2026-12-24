// Stadtplan (Taste M): gestochene Karte der ganzen Welt, Zeichen, Beschriftung, roter Faden zum Ziel, Schnellreise.
//
// ctx.map: open({x,z,s,wahl}) close() isOpen
//   setRoute(x, z, {label, r, eigen}) clearRoute({alle})  Ziel der Aufgabe; eigen:true = Wegpunkt des Spielers (geht vor, bleibt von clearRoute() unberührt)
//   route -> {points:[{x,z}], x, z, label, dist, mode} | null   ziel -> {x,z,label,art}|null
//   add({id, art:'laden'|'leih'|'auftrag'|'fund'|'ritt'|…, x, z, name, text?, icon?, reise?:bool, da?:()=>bool}) -> entfernen()   eigene Zeichen anderer Systeme
//   drawBase(canvas|2d-Kontext, {x, z, m} | {x0,z0,x1,z1}, {warten}) -> true, wenn alles scharf ist. m = Meter je Pixel, x/z = Mitte. Norden oben, ohne Schrift. Fehlendes wird bestellt, danach kommt das Ereignis 'map:tiles'.
//   entdeckt(id), entdecke(id), reise(id) -> Promise<bool>, sperre(text|null) verbietet die Schnellreise
// Ereignisse: map:open, map:close, map:route {ziel}, map:arrive {ziel}, map:discover {id, name, art, n, von}, map:travel {id, preis}, map:tiles
// Dateien: map-druck.js (Kachellager), map-maler.js/map-worker.js (Zeichner), map-schrift.js (Namen), map-weg.js (Weg, Pfeile), map-zeichen.js, map-holz.js (Bilder), map-orte.js (Orte und Fakten)
import './ui.css';
import './map.css';
import { t } from '../core/i18n.js';
import { X0, X1, Z0, Z1, inWorld } from '../core/geo.js';
import { takt } from '../core/takt.js';
import { Druck } from './map-druck.js';
import { Schrift, ENG } from './map-schrift.js';
import { Weg } from './map-weg.js';
import { marke, bild, ARTEN, MEDAILLE, ROSE, PFEIL, KREUZ } from './map-zeichen.js';
import { icon, medal, seal } from './icons.js';
import { holz } from './map-holz.js';
import { ORTE, NOTIZEN, ORTSTEILE, RAND } from './map-orte.js';

const hyp = Math.hypot, klemm = (v, a, b) => v < a ? a : v > b ? b : v, esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), T = (x) => esc(t(x));
const el = (h) => { const d = document.createElement('div'); d.innerHTML = h.trim(); return d.firstElementChild; };
const weit = (d) => d < 950 ? `${Math.max(1, Math.round(d / 10) * 10)} m` : `${(d / 1000).toFixed(1).replace('.', ',')} km`, euro = (n) => `${Number.isInteger(n) ? n : n.toFixed(2).replace('.', ',')} €`;
const KAT = { stadt: 'turm', elbe: 'boot', strasse: 'auto', luft: 'ballon', sport: 'ball', geschick: 'hand' }, MAX = 5.5;
const FILTER = [
  { id: 'wahr', name: 'Wahrzeichen', arten: ['wahr'], z: { art: 'wahr', bild: 'schlosskirche' } }, { id: 'spiel', name: 'Minispiele', arten: ['spiel'], z: { art: 'spiel', icon: 'spiel' } }, { id: 'laden', name: 'Läden und Arbeit', arten: ['laden', 'auftrag', 'haus'], z: { art: 'laden', icon: 'brot' } },
  { id: 'leih', name: 'Fahrzeuge', arten: ['leih', 'auto'], z: { art: 'leih', icon: 'fahrrad' } }, { id: 'halt', name: 'Haltestellen', arten: ['halt'], z: { art: 'halt' } }, { id: 'fund', name: 'Fundstücke', arten: ['fund'], z: { art: 'fund' } }, { id: 'ritt', name: 'Für die Schwalbe', arten: ['ritt'], z: { art: 'ritt' } }, { id: 'notiz', name: 'Randnotizen', arten: ['notiz'], z: { art: 'notiz' } },
];
const ARTNAME = { wahr: 'Wahrzeichen', spiel: 'Minispiel', laden: 'Laden', haus: 'Adresse', leih: 'Zum Leihen', auto: 'Dein Fahrzeug', halt: 'Haltestelle', fund: 'Gefunden', ritt: 'Ausflug mit der Schwalbe', notiz: 'Randnotiz', auftrag: 'Arbeit', ziel: 'Aufgabe', hinweis: 'Gerade los' };
const RANG = { ziel: 0, auftrag: 1, wahr: 2, spiel: 3, auto: 4, hinweis: 4, leih: 5, ritt: 5, laden: 6, fund: 7, halt: 8, notiz: 9, haus: 10 }, AB = { spiel: 0, auftrag: 0, ziel: 0, auto: 0, hinweis: .2, leih: .1, ritt: .12, laden: .16, fund: .22, halt: .16, notiz: .75, haus: 1.5 };
const BUS = ['Der Bus war pünktlich. Das glaubt dir keiner.', 'Der Fahrer kannte eine Abkürzung. Es war keine.', 'Du hattest einen Fensterplatz und eine fremde Tasche auf dem Schoß.', 'Zwischendurch stieg ein Hund ein. Der hatte eine Monatskarte.', 'Einmal kurz eingenickt, schon da.'];
const TAXI = ['Das Taxi roch nach Tannenbaum. Im ganzen Jahr.', 'Der Fahrer hat dir sein Leben erzählt. Bis zur Lehre seid ihr gekommen.', 'Ankunft mit Restwürde. Trinkgeld war schon drin.'];

class Karte {
  id = 'map'; isOpen = false;
  init(ctx) {
    this.ctx = ctx; this.v = { x: 0, z: 0, s: .5 }; this.z = null; this.extra = new Map(); this.objekte = []; this.tasten = new Set(); this.weg = new Weg(ctx); this.ziele = { nutzer: null, auftrag: null }; this.filter = { ...Object.fromEntries(FILTER.map((f) => [f.id, true])), ...ctx.save.get('karte.filter', {}) }; this.gefunden = { ...ctx.save.get('karte.entdeckt', {}) }; this.uhr = 0;
    this.halte = haltestellen(ctx.world?.pois?.('bus_stop') ?? []);
    ctx.bus.on('save:reset', () => { this.gefunden = {}; this.clearRoute({ alle: true }); }); ctx.bus.on('resize', () => { if (this.isOpen) { this.#mass(); this.schmutz = true; } });
    const z = ctx.save.get('karte.ziel', null); if (z) ctx.bus.once('play', () => this.setRoute(z.x, z.z, { label: z.label, eigen: true, still: true }));
  }
  // ------------------------------------------------------------------ Schnittstelle
  get route() { const w = this.weg; if (!w.ziel || !w.pts || !w.ort) return null; if (this._rAlt !== w.bis || this._rZiel !== w.pts) { this._rAlt = w.bis; this._rZiel = w.pts; this._r = { points: w.restPunkte(), x: w.ziel.x, z: w.ziel.z, label: w.ziel.label, dist: w.rest, mode: w.modus }; } return this._r; }
  get ziel() { return this.weg.ziel; }
  setRoute(x, z, { label, r, eigen = false, still = false } = {}) {
    const o = { x, z, r, label: label ?? '', art: eigen ? 'nutzer' : 'auftrag' }; this.ziele[o.art] = o; if (eigen) this.ctx.save.set('karte.ziel', { x, z, label: t(label) }); this.#ziel(); if (eigen && !still) this.#ton('pickup', .5);
  }
  clearRoute({ alle = false, eigen = false } = {}) { if (alle || !eigen) this.ziele.auftrag = null; if (alle || eigen) { this.ziele.nutzer = null; this.ctx.save.set('karte.ziel', null); } this.#ziel(); }
  #ziel() {
    const z = this.ziele.nutzer ?? this.ziele.auftrag; this.weg.setze(z); this.weg.update(0); this.schmutz = true; const n = this.ziele.nutzer; this.ctx.ui.marker('karte:ziel', n ? { x: n.x, z: n.z, label: n.label || { de: 'Dein Ziel' }, color: '#b5392b', icon: 'nadel' } : null); this.ctx.bus.emit('map:route', { ziel: z }); if (this.isOpen) this.#hilfe();
  }
  add(o) { const id = o.id ?? 'x' + (this.nr = (this.nr ?? 0) + 1); this.extra.set(id, { ...o, id }); if (this.isOpen) this.#sammle(); return () => { this.extra.delete(id); if (this.isOpen) this.#sammle(); }; }
  sperre(text) { this.gesperrt = text || null; }
  entdeckt(id) { return !!this.gefunden[id]; }
  entdecke(id) {
    if (this.gefunden[id]) return false; const o = ORTE.find((q) => 'o:' + q.id === id), h = this.halte.find((q) => q.id === id); if (!o && !h) return false; this.gefunden[id] = 1; this.ctx.save.set('karte.entdeckt', this.gefunden);
    const L = o ? ORTE.map((q) => 'o:' + q.id) : this.halte.map((q) => q.id), n = L.filter((q) => this.gefunden[q]).length; this.ctx.bus.emit('map:discover', { id, name: (o ?? h).name, art: o ? 'wahr' : 'halt', n, von: L.length }); if (o) { this.ctx.ui.toast({ de: `Entdeckt: ${o.name} (${n} von ${L.length})` }, { icon: 'karte' }); this.#ton('chime', .6); } else if (n <= 2) this.ctx.ui.toast({ de: n === 1 ? `Haltestelle gemerkt: ${h.name}. Auf der Karte kannst du dich jetzt hinfahren lassen.` : `Haltestelle gemerkt: ${h.name}` }, { icon: 'karte' });
    return true;
  }
  drawBase(ziel, rect, { warten = false } = {}) {
    const g = ziel.getContext ? ziel.getContext('2d') : ziel, W = rect.breite ?? g.canvas.width, H = rect.hoehe ?? g.canvas.height; let { x, z, m } = rect; if (rect.x0 != null) { x = (rect.x0 + rect.x1) / 2; z = (rect.z0 + rect.z1) / 2; m = Math.max((rect.x1 - rect.x0) / W, (rect.z1 - rect.z0) / H); } else if (rect.w != null && rect.h != null) { m = Math.max(rect.w / W, rect.h / H); x += rect.w / 2; z += rect.h / 2; }
    const r = this.#lager().zeichne(g, x, z, 1 / m, W, H, { eigen: false, blende: warten ? 0 : 200 }); this.druck.aufraeumen(this.isOpen ? 170 : 60); return !r.offen && !r.blende;
  }
  #lager() { if (!this.druck) { const k = klemm((devicePixelRatio || 1) * this.#u(), 1, 2); this.druck = new Druck({ k: Math.round(k * 4) / 4, neu: (key, fertig) => { this.schmutz = true; if (fertig && !this.isOpen) this.ctx.bus.emit('map:tiles', { key }); } }); this.druck.zuege().then((z) => { const w = this.ctx.world?.water; this.schrift.daten({ zuege: z, fluss: w?.river?.line, seen: gewaesser(w) }); this.schmutz = true; }); } return this.druck; }
  schrift = new Schrift();
  #u() { return this.root ? this.u : klemm((parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui')) || 6 + innerWidth * .003 + innerHeight * .0085) / 16, .8, 2.6); }
  #ton(n, vol = .5) { try { this.ctx.audio?.play?.(n, { vol }); } catch { /* stumm */ } }
  get wo() { const p = this.ctx.player; return p?.vehicle?.pos ?? p?.pos ?? { x: 0, y: 0, z: 0 }; }

  // ------------------------------------------------------------------ Spielablauf
  update(dt) {
    if (this.weg.ziel) { if (this.weg.update(dt)) { const z = this.weg.ziel; this.ctx.bus.emit('map:arrive', { ziel: z }); if (z.art === 'nutzer') { this.clearRoute({ eigen: true }); this.ctx.ui.toast({ de: z.label ? `Da wärst du: ${t(z.label)}.` : 'Da wärst du.' }, { icon: 'nadel' }); this.#ton('success', .4); } } } else this.weg.update(dt);
    if ((this.uhr -= dt) > 0) return; this.uhr = .5; const p = this.wo, hoch = this.ctx.player?.mode === 'vehicle' && p.y - (this.ctx.world?.height?.(p.x, p.z) ?? p.y) > 40; if (hoch || !this.ctx.playing || this.ctx.minigames?.active) return; // im Startmenü fliegt nur die Kamera durch die Stadt, das zählt nicht als Besuch
    for (const o of ORTE) if (!this.gefunden['o:' + o.id] && hyp(o.x - p.x, o.z - p.z) < o.r) { this.entdecke('o:' + o.id); break; }
    for (const o of this.halte) if (!this.gefunden[o.id] && o.orte.some((q) => hyp(q.x - p.x, q.z - p.z) < 28)) { this.entdecke(o.id); break; }
    if (!this.warm && this.ctx.time.now > 6 && this.ctx.playing) { this.warm = true; const d = Math.min(2, devicePixelRatio || 1); this.drawBase(document.createElement('canvas'), { x: p.x, z: p.z, m: 1 / .62 / d, breite: innerWidth * d, hoehe: innerHeight * d }); } // den Ausschnitt vormalen, mit dem die Karte zum ersten Mal aufgeht; den Überblick gibt der grobe Abzug (map-druck.js)
  }
  frame(real) {
    const { ctx } = this, i = ctx.input; if (!this.isOpen) { if (this.vorrat) this.#vorbereiten(real); if (i.pressed('map') && this.#darf()) { i.eat('map'); this.open(); } return; }
    i.enabled = false; this.#pad(real); if (!this.isOpen) return; this.#bewege(real); this.#zeige(real);
  }
  /** Damit die Karte beim ersten Öffnen nicht stockt: Rahmen, Zeichen, Beschriftung und Bilder entstehen einmal auf Vorrat, in kleinen Schritten (core/takt.js), höchstens einer je Bild. Im Startmenü, wo nur die Kamera fliegt; wer schneller losfährt, bei Stillstand */
  vorrat = this.#vorraete();
  *#vorraete() {
    if (!this.root) this.#bau(); yield; this.#mass(); yield; this.#lager(); yield;
    const s = this.ctx.save.get('stand') ?? { x: -2, z: 14 }; this.v = { x: s.x, z: s.z, s: klemm(.62, this.min, MAX) }; this.z = { ...this.v, anker: null }; yield* this.#sammeln(); yield; this.#setze(); yield;
    const { v, W, H, dpr, u } = this, S = this.setzung, neu = () => { this.schmutz = true; }; // jedes Zeichen kostet beim Laden gut 1 ms am Block (der Browser liest das SVG gleich nach dem Bild), darum eins nach dem anderen
    for (const o of S.bilder) { const q = o.gr ?? 26 * u; if (Math.abs(o.x - v.x) * v.s < W / 2 + q && Math.abs(o.z - v.z) * v.s < H / 2 + q && !bild(o, Math.round(q * 1.16 * dpr), neu)) yield; }
    yield* this.schrift.setzen(v, W, H, u, { belegt: S.belegt, punkte: S.namen, ortsteile: ORTSTEILE, zeichen: S.zeichen }); yield;
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0); this.#gitter(this.g, (x) => (x - v.x) * v.s + W / 2, (z) => (z - v.z) * v.s + H / 2); yield; this.#zeige(.016); yield; this.#zeige(.016); yield; this.#hilfe(); this.root.offsetWidth; this.setzung = null; this.schrift.stand = null; this.schrift.weg();
  }
  #vorbereiten(real) {
    const { ctx } = this, P = ctx.player, ruhe = ctx.booted && !ctx.minigames?.active && !ctx.story?.active && (ctx.menu?.open ? ctx.menu.fliegt && !ctx.menu.busy : ctx.playing && !ctx.paused && !ctx.missionen?.lauf && Math.abs(P?.vehicle?.speed ?? 0) + hyp(P?.vel?.x ?? 0, P?.vel?.z ?? 0) < .2);
    this.vorUhr = ruhe ? (this.vorUhr ?? 0) + real : Math.min(this.vorUhr ?? 0, 1.6); if (this.vorUhr < 2 || !takt.darf(ctx, 'karte', 3)) return; const t = performance.now();
    try { this.schmutz = true; if (this.vorrat.next().done) this.vorrat = null; } catch (e) { console.error('[karte] Vorrat', e); this.vorrat = null; } takt.nimm(ctx, performance.now() - t);
  }
  #darf() { const { ctx } = this; if (!ctx.playing || ctx.ui.isOpen?.()) return false; if (ctx.minigames?.active) { ctx.ui.toast({ de: 'Erst das Spiel, dann der Stadtplan.' }, { icon: 'karte' }); return false; } return !ctx.ui.imFilm() && ctx.menu?.open !== true; }

  // ------------------------------------------------------------------ Auf und zu
  open({ x, z, s, wahl } = {}) {
    if (this.isOpen) return; const { ctx } = this, p = this.wo; if (!this.root) this.#bau(); this.isOpen = true; this.vorrat = null; this.#mass(); this.#lager().gleichzeitig = 2; ctx.input.keys?.clear(); ctx.input.hit?.clear(); this.anAlt = ctx.input.enabled; ctx.input.enabled = false; this.fing = ctx.input.locked; ctx.input.unlock(); ctx.player?.lock?.('karte'); this.pausiert = !ctx.paused; if (this.pausiert) ctx.pause(true);
    const S = klemm(s ?? this.letzte ?? .62, this.min, MAX); this.v = { x: x ?? p.x, z: z ?? p.z, s: S * .82 }; this.z = { x: this.v.x, z: this.v.z, s: S, anker: null }; this.#grenzen(this.z); this.schwung = null; this.wahl = null; this.ueber = null; this.#sammle(); this.root.classList.add('auf'); this.root.removeAttribute('aria-hidden'); this.schmutz = true; this.#hilfe(); this.#kreuz(ctx.input.lastDevice === 'gamepad'); this.#ton('page', .5); ctx.bus.emit('map:open');
    if (wahl) { const o = this.objekte.find((q) => q.id === wahl); if (o) this.#waehle(o, true); } this.c.focus({ preventScroll: true }); clearTimeout(this._still); this._still = setTimeout(() => { if (this.isOpen) { this._render = ctx.render; ctx.render = this._stumm ??= () => {}; } }, 260); // die 3D-Welt ist jetzt verdeckt
  }
  close() {
    if (!this.isOpen) return; const { ctx } = this; this.isOpen = false; clearTimeout(this._still); if (ctx.render === this._stumm && this._stumm) ctx.render = this._render; this.letzte = this.z.s; this.root.classList.remove('auf', 'legende'); this.root.setAttribute('aria-hidden', 'true'); this.tasten.clear(); this.zettel.className = 'karte-zettel papier'; this.zettelFuer = null; ctx.input.enabled = this.anAlt !== false; ctx.input.update(); ctx.input.frisch(); if (this.pausiert) ctx.pause(false); ctx.player?.unlock?.('karte'); if (document.activeElement && this.root.contains(document.activeElement)) document.activeElement.blur();
    if (this.fing && ctx.playing) ctx.input.lock(); this.schrift.weg(); this.druck.gleichzeitig = 1; this.druck.liste = []; this.druck.aufraeumen(60); this.#ton('page', .4); ctx.bus.emit('map:close');
  }
  toggle() { this.isOpen ? this.close() : this.open(); }

  // ------------------------------------------------------------------ Aufbau
  #bau() {
    const r = this.root = el(`<div class="els karte" role="dialog" aria-label="Stadtplan Wittenberg" aria-hidden="true"><canvas tabindex="0" aria-label="Karte. Pfeiltasten schieben, Q und E zoomen, Tab springt zum nächsten Ort."></canvas><div class="karte-blatt"></div>
      <div class="karte-ich">${'<i></i>' + PFEIL}</div><div class="karte-kreuz">${KREUZ}</div>
      <div class="karte-kopf papier"><h2 class="druck">Wittenberg</h2><div class="unter kapital"><span>Stadtplan</span><span>für Zugezogene</span></div><div class="karte-mass"><span></span><i></i><div class="karte-feld"><b></b><small></small></div></div></div>
      <div class="karte-zettel papier" role="status"></div>
      <aside class="karte-legende papier" role="group" aria-label="Was die Karte zeigt"><h3 class="druck">Zeichen<small></small></h3>${FILTER.map((f, i) => `<button role="checkbox" data-f="${f.id}" aria-checked="true"><span class="z">${marke(f.z)}</span><span class="n">${f.name}</span><span class="m"></span><span class="t">${i + 1}</span></button>`).join('')}</aside>
      <div class="karte-rose">${ROSE}</div><div class="karte-quelle"></div>
      <div class="karte-zoom"><button class="knopf klein" data-t="nah" aria-label="Näher heran">${icon('plus')}</button><button class="knopf klein" data-t="fern" aria-label="Weiter weg">${icon('minus')}</button><button class="knopf klein" data-t="ich" aria-label="Zu mir">${icon('nadel')}</button><button class="knopf klein" data-t="legende" aria-label="Zeichen">${icon('aufgaben')}</button><button class="knopf rot klein" data-t="zu" aria-label="Karte schließen">${icon('kreuz')}</button></div>
      <div class="karte-hilfe platte"></div><div class="karte-melde platte" role="status"></div></div>`);
    this.ctx.uiRoot.append(r); const $ = (s) => r.querySelector(s); this.c = $('canvas'); this.g = this.c.getContext('2d'); this.zettel = $('.karte-zettel'); this.ich = $('.karte-ich'); this.ichPfeil = $('.karte-ich svg'); this.e = { mass: $('.karte-mass i'), massT: $('.karte-mass span'), feld: $('.karte-feld b'), strasse: $('.karte-feld small'), hilfe: $('.karte-hilfe'), melde: $('.karte-melde'), kreuz: $('.karte-kreuz'), leg: $('.karte-legende'), anz: $('.karte-legende h3 small') };
    $('.karte-quelle').innerHTML = '© OpenStreetMap-Mitwirkende<br>© GeoBasis-DE / LVermGeo ST, verändert'; if (matchMedia('(pointer: coarse)').matches) r.classList.add('beruehrt');
    this.#maus(); addEventListener('keydown', (e) => this.isOpen && this.#taste(e), true); addEventListener('keyup', (e) => this.tasten.delete(e.code), true); addEventListener('blur', () => this.tasten.clear());
    r.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; this.#ton('click', .5); if (b.dataset.f) this.#schalte(b.dataset.f); else if (b.dataset.k) this.#knopf(b.dataset.k); else this.#werkzeug(b.dataset.t); if (e.detail) this.c.focus({ preventScroll: true }); });
  }
  #werkzeug(k) { if (k === 'nah' || k === 'fern') this.#zoom(k === 'nah' ? 1.7 : 1 / 1.7); else if (k === 'ich') this.#zuMir(); else if (k === 'legende') { this.root.classList.toggle('legende'); this.#waehle(null); } else if (k === 'zu') this.close(); }
  #mass() { const d = this.dpr = Math.min(2, devicePixelRatio || 1), W = this.W = innerWidth, H = this.H = innerHeight; this.u = klemm(parseFloat(getComputedStyle(this.root).fontSize) / 16, .8, 2.6); this.c.width = Math.round(W * d); this.c.height = Math.round(H * d); this.min = Math.min(W / (X1 - X0), H / (Z1 - Z0)) * .94; const k = Math.round(klemm(d * this.u, 1, 2) * 4) / 4; if (this.druck && Math.abs(this.druck.k - k) > .3) { const z = this.druck._zuege; this.druck.start(k); void z; } this.schrift.stand = null; this.tafeln = ['.karte-kopf', '.karte-legende', '.karte-zoom', '.karte-rose'].map((q) => this.root.querySelector(q).getBoundingClientRect()).filter((q) => q.width); }
  /** Tastenkappe: am Gamepad der Knopf, sonst die Taste (Karte und Hinfahren folgen der eigenen Belegung) */
  #kappe(knopf, code) { const pad = this.ctx.input.lastDevice === 'gamepad'; return this.ctx.ui.taste(pad ? knopf : code === 'Enter' ? '↵' : this.ctx.input.name(code)); }
  #hilfe() { const { input } = this.ctx, pad = input.lastDevice === 'gamepad', B = input.bind, s = input.lastDevice + input.stand + !!this.ziele.nutzer; if (this._hilfe === s) return; this._hilfe = s; this.zettelFuer = null; this.e.hilfe.innerHTML = [[['LT', 'KeyQ'], ['RT', 'KeyE'], 'Zoom'], [['A', 'Enter'], 'Ziel setzen'], ...!pad && this.ziele.nutzer ? [[['', 'Entf'], 'Ziel löschen']] : [], [['X', B.use.k[0]], 'Hinfahren'], pad ? [['LB'], ['RB'], 'Nächster Ort'] : [['', 'Tab'], 'Nächster Ort'], [['Y', 'KeyR'], 'Zu mir'], [['B', B.map.k[0]], 'Zurück ins Spiel']].map((z) => `<span>${z.slice(0, -1).map((k) => this.#kappe(...k)).join('')}${z.at(-1)}</span>`).join(''); }
  #melde(s) { const m = this.e.melde; m.textContent = s; m.classList.add('da'); clearTimeout(this._melde); this._melde = setTimeout(() => m.classList.remove('da'), 2600); }
  #kreuz(an) { this.mitKreuz = an; this.e.kreuz.classList.toggle('da', !!an); }

  // ------------------------------------------------------------------ Was es zu sehen gibt
  #sammle() { const s = this.#sammeln(); while (!s.next().done); }
  /** in Teilen, damit #vorraete() dazwischen Bilder durchlassen kann */
  *#sammeln() {
    const { ctx } = this, L = [], G = this.gefunden, sp = ctx.minigames, p = this.wo, put = (o) => { if (o.x == null || !inWorld(o.x, o.z)) return; L.push(o); };
    for (const o of ORTE) { const da = !!G['o:' + o.id]; put({ id: 'o:' + o.id, art: 'wahr', x: o.x, z: o.z, name: o.name, kurz: o.kurz, bild: o.bild, blass: !da, da, rang: 2 + o.rang * .1, ab: [0, 0, .1, .26, .5][o.rang], ort: o, reise: da }); }
    for (const s of sp?.list ?? []) if (s.place) { const b = sp.best?.(s.id) ?? null; put({ id: 'm:' + s.id, art: 'spiel', x: s.place.x, z: s.place.z, name: t(s.name), text: s.desc, icon: KAT[s.cat] ?? 'spiel', medal: sp.medal?.(s, b) ?? 0, best: b, spiel: s }); }
    for (const h of this.halte) { const da = !!G[h.id]; put({ id: h.id, art: 'halt', x: h.x, z: h.z, name: h.name, da, blass: !da, reise: da, orte: h.orte, farbe: da ? undefined : '#8f8a78' }); }
    for (const q of ctx.shop?.shops ?? []) put({ id: 'laden:' + q.id, art: 'laden', was: q.art === 'heim' ? 'Zuhause' : undefined, x: q.x, z: q.z, name: t(q.name), text: q.desc, icon: q.icon });
    for (const q of ctx.jobs?.list ?? []) put({ id: 'auftrag:' + q.id, art: 'auftrag', x: q.place.x, z: q.place.z, name: t(q.title), text: q.teaser, icon: q.icon });
    yield; { // was herumsteht und mitgenommen werden darf: Stege, Radreihen, Pferde, Draisinen, Flugplatz
      const V = ctx.vehicles, D = ctx.zweiraeder?.dienst, tn = (k) => t(V?.types?.[k]?.name) || k, zahl = (A) => { const c = new Map(); for (const k of A) c.set(k, (c.get(k) ?? 0) + 1); return [...c].map(([k, n]) => (n > 1 ? n + ' × ' : '') + tn(k)).join(', '); }, leih = (id, o, name, icon, text, ab) => put({ id: 'l:' + id, art: 'leih', x: o.x, z: o.z, name, icon, text: { de: text }, ab });
      const halt = ctx.boats?.cruise?.stops ?? []; for (const g of ctx.boats?.stege ?? []) leih(g.id, g, g.name, 'boot', (g.o?.boats?.length ? `Am Steg: ${zahl(g.o.boats.map((b) => b[0]))}.` : 'Ein Steg, viel Elbe.') + (halt.some((h) => hyp(h.x - g.x, h.z - g.z) < 45) ? ' Hier legt auch die MS Katharina an.' : ''));
      (D?.reihen ?? []).forEach((g, i) => { // Wo die Reihe wirklich steht, entscheidet sich erst in der Nähe (bikes.js): bis dahin steht das Zeichen an der Straße statt im Haus, und wo keine Lücke war, gar nicht
        const W = ctx.world, da = D.plaetze.filter((p) => g.typen.includes(p.type) && !p.such && hyp(p.x - g.x, p.z - g.z) < 60).sort((a, b) => hyp(a.x - g.x, a.z - g.z) - hyp(b.x - g.x, b.z - g.z))[0] ?? (g.fertig && !D.sucht ? null : W?.buildingAt?.(g.x, g.z) ? W.roads?.nearest?.(g.x, g.z, 60, (q) => q.c <= 9) : g); if (!da || W?.buildingAt?.(da.x, da.z)) return;
        leih('rad' + i, da, g.typen.includes('escooter') ? 'Räder und Roller' : 'Abgestellte Räder', 'fahrrad', `${zahl(g.typen)}. ${g.typen.includes('escooter') ? 'Roller kosten 1 € plus 15 Cent je Minute, alles andere Überwindung.' : 'Nicht abgeschlossen, hier kennt man sich.'}`, .34); });
      const P = []; for (const p of D?.plaetze ?? []) if (p.type === 'pferd') { const g = P.find((q) => hyp(q.x - p.x, q.z - p.z) < 25); if (g) g.n.push(p.opt?.name); else P.push({ x: p.x, z: p.z, n: [p.opt?.name] }); } P.forEach((g, i) => { const n = g.n.filter(Boolean); leih('pferd' + i, g, n.length > 1 ? 'Pferdekoppel' : n[0] ?? 'Pferd', 'pferd', n.length > 1 ? `${n.slice(0, -1).join(', ')} und ${n.at(-1)} warten auf jemanden mit Zeit.` : 'Wartet auf jemanden mit Zeit.'); });
      (D?.plaetze ?? []).filter((p) => p.type === 'draisine').forEach((p, i) => leih('draisine' + i, p, tn('draisine'), 'zug', 'Pumpen statt Pendeln. Echte Züge haben Vorfahrt.'));
      for (const [k, h] of Object.entries(ctx.aircraft?.homes ?? {})) leih(k, h, tn(k), k === 'ballon' ? 'ballon' : k === 'hubschrauber' ? 'heli' : 'flugzeug', { sportflugzeug: 'Kleines Sportflugzeug am Flugplatz. Der Schlüssel steckt.', doppeldecker: 'Doppeldecker, offen. Kopftuch empfohlen.', gleiter: 'Segelflugzeug. Hoch zieht die Winde, runter kommst du allein.', hubschrauber: 'Hubschrauber mit Haken. Der Haken an der Sache ist also echt.', ballon: 'Heißluftballon. Wohin, entscheidet der Wind.' }[k] ?? 'Steht bereit.');
      for (const v of V?.list ?? []) if ((v.mine || v.owned) && ctx.player?.vehicle !== v) put({ id: 'v:' + v.id, art: 'auto', x: v.pos.x, z: v.pos.z, name: v === V.own ? 'Dein Auto' : t(v.def?.name ?? v.name ?? v.type), icon: { bike: 'fahrrad', moto: 'moped', boat: 'boot', plane: 'flugzeug', heli: 'heli' }[v.kind ?? v.def?.kind] ?? 'auto', text: { de: 'Steht noch da, wo du es gelassen hast.' } });
    }
    yield; for (const c of ctx.collectibles?.list ?? []) if (c.found) put({ id: 'c:' + c.id, art: 'fund', was: c.group, x: c.x, z: c.z, name: t(c.name), text: c.text, icon: c.icon });
    const belegt = new Set(ORTE.flatMap((o) => o.fakten ?? [])); for (const [id, n] of Object.entries(NOTIZEN)) if (!belegt.has(id)) put({ id: 'n:' + id, art: 'notiz', x: n.x, z: n.z, name: n.ort, notiz: n });
    yield; for (const q of ctx.world?.pois?.() ?? []) if (q.n && ['shop', 'food', 'pub', 'bakery', 'museum', 'hotel', 'pharmacy'].includes(q.k)) put({ id: 'p:' + q.x + q.z, art: 'haus', x: q.x, z: q.z, name: q.n, icon: { food: 'brot', bakery: 'brot', pub: 'bier', museum: 'buch', hotel: 'mond', pharmacy: 'kreuz' }[q.k] ?? 'geschenk' });
    yield; for (const o of this.extra.values()) if (!o.da || o.da()) put({ ...o, name: t(o.name), da: true, ...o.id.startsWith('schwalbe:') && { art: 'ritt', icon: 'moped', ...ctx.schwalbe?.st.orte[o.id.slice(9)] ? { was: 'Mit der Schwalbe, gefunden' } : { farbe: '#8f8a78' } } });
    const doppelt = (id) => /^(karte|mg):/.test(id) || this.extra.has(id) || id === 'auto' && ctx.vehicles?.own || id === 'schwalbe' && ctx.schwalbe?.mine; // steht schon als Fahrzeug oder Ort da
    for (const [id, m] of ctx.ui.markers) { if (doppelt(id)) continue; const o = m.object3d?.position ?? m.pos ?? m; put({ id: 'z:' + id, art: m.minor || m.max && m.max < 1000 ? 'hinweis' : 'ziel', x: o.x, z: o.z, name: t(m.label) || 'Hier geht es weiter', farbe: typeof m.color === 'string' && m.color.startsWith('#') ? m.color : undefined, icon: m.icon ?? 'ziel' }); }
    for (const o of L) { o.rang ??= RANG[o.art] ?? 6; o.ab ??= AB[o.art] ?? .2; o.weit = hyp(o.x - p.x, o.z - p.z); } this.objekte = L.sort((a, b) => a.rang - b.rang || a.weit - b.weit); this.setzung = null;
    yield; const zahl = { wahr: [ORTE.filter((o) => G['o:' + o.id]).length, ORTE.length], spiel: [L.filter((o) => o.medal).length, L.filter((o) => o.spiel).length], halt: [this.halte.filter((h) => G[h.id]).length, this.halte.length], fund: ((c) => c ? [c.n, c.von] : [0, 0])(ctx.collectibles?.anzahl?.()), ritt: [ctx.schwalbe?.orte?.zahl ?? 0, [...this.extra.keys()].filter((id) => id.startsWith('schwalbe:')).length] }; for (const b of this.e.leg.querySelectorAll('[data-f]')) { const k = b.dataset.f, z = zahl[k], n = L.filter((o) => FILTER.find((f) => f.id === k).arten.includes(o.art)).length, nn = L.filter((o) => o.art !== 'haus' && FILTER.find((f) => f.id === k).arten.includes(o.art)).length; b.querySelector('.m').textContent = z?.[1] ? `${z[0]}/${z[1]}` : nn || ''; b.setAttribute('aria-checked', String(!!this.filter[k])); b.hidden = !n && !(z?.[1]); }
    this.e.anz.textContent = `${sp?.list?.reduce((n, s) => n + (sp.medal?.(s, sp.best?.(s.id) ?? null) === 3 ? 1 : 0), 0) ?? 0} × Gold`; this.schmutz = true;
  }
  #an(o) { if (o.art === 'ziel') return true; const f = FILTER.find((q) => q.arten.includes(o.art)); return !f || this.filter[f.id]; }
  #schalte(id) { this.filter[id] = !this.filter[id]; this.ctx.save.set('karte.filter', this.filter); this.e.leg.querySelector(`[data-f=${id}]`)?.setAttribute('aria-checked', String(this.filter[id])); if (this.wahl && !this.#an(this.wahl)) this.#waehle(null); this.setzung = null; this.schmutz = true; }
  /** entscheidet je Maßstab: ganzes Zeichen, Punkt oder nichts */
  #setze() {
    const v = this.v, s = 2 ** (Math.round(Math.log2(v.s) * 3) / 3), key = s + '/' + this.u; if (this.setzung?.key === key) return; const u = this.u, B = [], P = [], K = [], R = new Map(), nah = (x, z, r) => { const i = Math.floor(x / 64), j = Math.floor(z / 64); for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const q of R.get(a * 8192 + b) ?? []) if (hyp(q[0] - x, q[1] - z) < (q[2] + r) * .82) return true; return false; };
    for (const o of this.objekte) { o.wie = null; if (!this.#an(o)) continue; const g = (ARTEN[o.art]?.g ?? 26) * u * (s < .16 ? .82 : 1), x = o.x * s, z = o.z * s; if (s < o.ab || nah(x, z, g / 2)) { if (o.art !== 'haus' && o.art !== 'notiz' && (o.art !== 'halt' || s > .3)) { o.wie = 'punkt'; P.push(o); } continue; } o.wie = 'bild'; o.gr = g; B.push(o); const k = Math.floor(x / 64) * 8192 + Math.floor(z / 64); if (!R.has(k)) R.set(k, []); R.get(k).push([x, z, g / 2]); K.push([x - g / 2, z - g / 2, x + g / 2, z + g / 2]); }
    const N = []; for (const o of B) { const f = { wahr: [.16, 12.5, 800], ziel: [0, 13, 800], auftrag: [.4, 12, 700], spiel: [.5, 12, 700], laden: [.8, 11.5, 700], leih: [.8, 11.5, 700], halt: [.95, 11, 600], haus: [2.4, 10.5, 600], ritt: [.8, 11.5, 700], auto: [.4, 11.5, 700] }[o.art]; if (!f || s < f[0]) continue; N.push({ id: o.id, x: o.x, z: o.z, text: o.kurz ?? o.name, dy: o.gr / 2 + 1.5 * u, gr: f[1], fett: f[2], farbe: o.blass ? '#54462f' : o.art === 'spiel' ? '#7d2016' : o.art === 'halt' ? '#1d5b45' : undefined }); }
    this.setzung = { key, bilder: B.reverse(), punkte: P, belegt: K, namen: N, zeichen: key + this.objekte.length + FILTER.map((f) => +this.filter[f.id]).join('') };
  }

  // ------------------------------------------------------------------ Bewegung
  #grenzen(z) { z.s = klemm(z.s, this.min, MAX); const rx = Math.max(0, (X1 - X0) / 2 - this.W / z.s * .28), rz = Math.max(0, (Z1 - Z0) / 2 - this.H / z.s * .28), mx = (X0 + X1) / 2, mz = (Z0 + Z1) / 2; z.x = klemm(z.x, mx - rx, mx + rx); z.z = klemm(z.z, mz - rz, mz + rz); }
  #welt(sx, sy, v = this.v) { return { x: v.x + (sx - this.W / 2) / v.s, z: v.z + (sy - this.H / 2) / v.s }; }
  #zoom(f, sx = this.W / 2, sy = this.H / 2) { const w = this.#welt(sx, sy); this.z.s = klemm(this.z.s * f, this.min, MAX); this.z.anker = { sx, sy, x: w.x, z: w.z }; this.schwung = null; this.schmutz = true; }
  #zuMir() { const p = this.wo; this.z = { x: p.x, z: p.z, s: Math.max(this.z.s, .7), anker: null }; this.schwung = null; this.schmutz = true; }
  #bewege(dt) {
    const { v, z } = this, k = this.tasten, h = (...a) => a.some((c) => k.has(c)) ? 1 : 0, X = klemm(h('KeyD', 'ArrowRight') - h('KeyA', 'ArrowLeft') + (this.padX ?? 0), -1, 1), Y = klemm(h('KeyS', 'ArrowDown') - h('KeyW', 'ArrowUp') + (this.padY ?? 0), -1, 1), Zz = h('KeyE', 'Equal', 'NumpadAdd', 'BracketRight', 'PageUp') - h('KeyQ', 'Minus', 'NumpadSubtract', 'Slash', 'PageDown') + (this.padZ ?? 0);
    if (X || Y) { const q = 820 * this.u * (h('ShiftLeft', 'ShiftRight') ? 2 : 1) * dt / v.s; z.anker = null; z.x += X * q; z.z += Y * q; this.#kreuz(true); this.schmutz = true; if (this.wahl && !this.zeigt) this.#waehle(null); } if (Zz) { this.#zoom(1 + Zz * dt * 2.6); }
    if (this.schwung && !this.greift) { const q = this.schwung; z.x -= q.x * dt / v.s; z.z -= q.y * dt / v.s; const d = Math.exp(-dt * 5); q.x *= d; q.y *= d; if (hyp(q.x, q.y) < 8) this.schwung = null; this.schmutz = true; }
    const f = 1 - Math.exp(-dt * 13), ls = Math.log(v.s), zs = Math.log(z.s); let regt = false; if (Math.abs(zs - ls) > .0008) { v.s = Math.exp(ls + (zs - ls) * f); regt = true; } else v.s = z.s;
    if (z.anker) { const a = z.anker; v.x = z.x = a.x - (a.sx - this.W / 2) / v.s; v.z = z.z = a.z - (a.sy - this.H / 2) / v.s; if (!regt) z.anker = null; const alt = z.s; z.s = v.s; this.#grenzen(z); z.s = alt; if (z.x !== v.x || z.z !== v.z) { v.x += (z.x - v.x) * .5; v.z += (z.z - v.z) * .5; if (z.anker) z.anker = regt ? { ...z.anker, x: z.anker.x + z.x - (a.x - (a.sx - this.W / 2) / v.s), z: z.anker.z + z.z - (a.z - (a.sy - this.H / 2) / v.s) } : null; } }
    else { this.#grenzen(z); const g = this.greift ? 1 : f, dx = z.x - v.x, dz = z.z - v.z; if (hyp(dx, dz) * v.s > .05) { v.x += dx * g; v.z += dz * g; regt = true; } else { v.x = z.x; v.z = z.z; } }
    if (regt) this.schmutz = true;
    if (this.mitKreuz && this.schmutz && !this.zeigt) this.#fahreUeber(this.W / 2, this.H / 2);
  }
  #zeige(real) {
    if (!this.schmutz) return; this.schmutz = false; const { g, v, W, H, dpr, u } = this, X = (x) => (x - v.x) * v.s + W / 2, Y = (z) => (z - v.z) * v.s + H / 2; g.setTransform(1, 0, 0, 1, 0, 0); const r = this.#lager().zeichne(g, v.x, v.z, v.s * dpr, this.c.width, this.c.height); if (r.blende) this.schmutz = true; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.#gitter(g, X, Y); this.#setze(); const S = this.setzung; if (this.schrift.setze(v, W, H, u, { belegt: S.belegt, punkte: S.namen, ortsteile: ORTSTEILE, zeichen: S.zeichen }, 5)) this.schmutz = true; this.#fadenMalen(g, X, Y); if (this.schrift.blatt(g, v, W, H, u, real, dpr, () => { this.schmutz = true; })) this.schmutz = true;
    for (const o of S.punkte) { const x = X(o.x), y = Y(o.z); if (x < -9 || y < -9 || x > W + 9 || y > H + 9) continue; g.beginPath(); g.arc(x, y, (o.art === 'wahr' ? 4.2 : 3.3) * u, 0, 7); g.fillStyle = o.medal ? MEDAILLE[o.medal] : o.farbe ?? { wahr: '#14110f', spiel: '#b5392b', halt: '#1d5b45', fund: '#b5392b' }[o.art] ?? '#0f2f2e'; g.fill(); g.lineWidth = 1.4 * u; g.strokeStyle = '#f8f0de'; g.stroke(); }
    const neu = () => { this.schmutz = true; }; let oben = null; const mal = (o, gross = 1) => { const x = X(o.x), y = Y(o.z), q = (o.gr ?? 26 * u) * gross; if (x < -q || y < -q || x > W + q || y > H + q) return; const b = bild(o, Math.round((o.gr ?? 26 * u) * 1.16 * dpr), neu); if (b) { const h = q * 66 / 64; g.drawImage(b, x - q / 2, y - q / 2, q, h); } }; for (const o of S.bilder) { if (o === this.wahl || o === this.ueber) { oben = o; continue; } mal(o); }
    if (this.wahl && this.#an(this.wahl) && this.wahl !== oben) mal(this.wahl, 1.22); if (oben) { mal(oben, 1.22); } if (this.wahl) { const o = this.wahl; g.beginPath(); g.arc(X(o.x), Y(o.z), ((o.gr ?? 26 * u) * .72 + 2) * 1.02, 0, 7); g.setLineDash([5 * u, 4 * u]); g.lineWidth = 2 * u; g.strokeStyle = '#b5392b'; g.stroke(); g.setLineDash([]); }
    this.#nadelMalen(g, X, Y); const p = this.wo, h = this.ctx.player?.vehicle?.heading ?? this.ctx.player?.heading ?? 0; this.ich.style.transform = `translate(${X(p.x).toFixed(1)}px,${Y(p.z).toFixed(1)}px)`; this.ichPfeil.style.transform = `rotate(${(-h).toFixed(3)}rad)`; if (this.zeigt && !this.mitKreuz && !this.greift) this.#fahreUeber(this.zeigt.x, this.zeigt.y); this.#zettelOrt(X, Y); this.#massstab(); this.#ortsangabe();
  }
  #gitter(g, X, Y) {
    const { W, H, u, v } = this, S = 512, x0 = X(X0), x1 = X(X1), y0 = Y(Z0), y1 = Y(Z1); g.lineWidth = 1; g.strokeStyle = 'rgba(20,17,15,.13)'; g.beginPath(); for (let i = 1; i < 20; i++) { const x = Math.round(X(X0 + i * S)) + .5; if (x > 0 && x < W) { g.moveTo(x, Math.max(0, y0)); g.lineTo(x, Math.min(H, y1)); } } for (let j = 1; j < 15; j++) { const y = Math.round(Y(Z0 + j * S)) + .5; if (y > 0 && y < H) { g.moveTo(Math.max(0, x0), y); g.lineTo(Math.min(W, x1), y); } } g.stroke();
    g.strokeStyle = '#14110f'; g.lineWidth = 5 * u; g.strokeRect(x0, y0, x1 - x0, y1 - y0); g.lineWidth = 1.4 * u; g.strokeRect(x0 - 7 * u, y0 - 7 * u, x1 - x0 + 14 * u, y1 - y0 + 14 * u);
    g.font = `800 ${11.5 * u}px ${ENG}`; g.textAlign = 'center'; g.lineJoin = 'round'; const z = (s, x, y) => { g.strokeStyle = 'rgba(248,241,224,.9)'; g.lineWidth = 3.4 * u; g.strokeText(s, x, y); g.fillStyle = 'rgba(20,17,15,.72)'; g.fillText(s, x, y); }; const oy = Math.max(11 * u, y0 + 14 * u), ox = Math.max(10 * u, x0 + 13 * u); for (let i = 0; i < 20; i++) { const x = X(X0 + (i + .5) * S); if (x > 0 && x < W && S * v.s > 16 && !this.#verdeckt(x, oy, 12 * u)) z(String.fromCharCode(65 + i), x, oy + 3 * u); } for (let j = 0; j < 15; j++) { const y = Y(Z0 + (j + .5) * S); if (y > 26 * u && y < H && !this.#verdeckt(ox, y, 12 * u)) z(j + 1, ox, y + 4 * u); }
    g.fillStyle = 'rgba(243,234,214,.85)'; g.font = `700 ${13 * u}px ${ENG}`; for (const r of RAND) { const x = X(r.x), y = Y(r.z), o = 20 * u; if (r.s === 'n' || r.s === 's') { const q = r.s === 'n' ? y - o : y + o + 6 * u; if (q > 8 && q < H - 4) g.fillText(r.name.toUpperCase(), x, q); } else { const q = r.s === 'w' ? x - o : x + o; if (q > 4 && q < W - 4) { g.save(); g.translate(q, y); g.rotate(r.s === 'w' ? -Math.PI / 2 : Math.PI / 2); g.fillText(r.name.toUpperCase(), 0, 4 * u); g.restore(); } } } g.textAlign = 'left';
  }
  #verdeckt(x, y, r) { return this.tafeln.some((t) => x > t.left - r && x < t.right + r && y > t.top - r && y < t.bottom + r); }
  #fadenMalen(g, X, Y) { // roter Faden: gestickte Linie
    const w = this.weg, P = w.ziel && (w.restPunkte?.() ?? null); if (!P || P.length < 2) return; const u = this.u, f = w.ziel.art === 'nutzer' ? '#b5392b' : '#c98a1f'; g.beginPath(); let lx = 1e9, ly = 1e9; P.forEach((q, i) => { const x = X(q.x), y = Y(q.z); if (i && i < P.length - 1 && hyp(x - lx, y - ly) < 1.5) return; if (i) g.lineTo(x, y); else g.moveTo(x, y); lx = x; ly = y; });
    g.lineJoin = g.lineCap = 'round'; g.strokeStyle = 'rgba(20,17,15,.85)'; g.lineWidth = 7.4 * u; g.stroke(); g.strokeStyle = '#fbf4e2'; g.lineWidth = 5.6 * u; g.stroke(); g.strokeStyle = f; g.lineWidth = 3.6 * u; g.setLineDash(w.gerade ? [2 * u, 8 * u] : [10 * u, 6.5 * u]); g.stroke(); g.setLineDash([]);
  }
  #nadelMalen(g, X, Y) { for (const [k, f] of [['auftrag', '#d9a441'], ['nutzer', '#b5392b']]) { const z = this.ziele[k]; if (!z || k === 'auftrag' && this.objekte.some((o) => o.art === 'ziel' && hyp(o.x - z.x, o.z - z.z) < 12)) continue; const x = X(z.x), y = Y(z.z), u = this.u; g.save(); g.translate(x, y); g.scale(u, u); g.fillStyle = 'rgba(20,17,15,.3)'; g.beginPath(); g.ellipse(5, 0, 8, 2.6, -.3, 0, 7); g.fill(); g.strokeStyle = '#14110f'; g.lineWidth = 2.6; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -20); g.stroke(); g.beginPath(); g.arc(0, -26, 8.5, 0, 7); g.fillStyle = f; g.fill(); g.lineWidth = 2; g.stroke(); g.beginPath(); g.arc(-2.6, -28.6, 2.3, 0, 7); g.fillStyle = 'rgba(255,240,220,.75)'; g.fill(); g.restore(); } }
  #massstab() { const s = this.v.s, u = this.u; let m = 20; for (const q of [20, 50, 100, 200, 500, 1000, 2000]) if (q * s <= 112 * u) m = q; const w = Math.round(m * s); if (this._mass !== w) { this._mass = w; this.e.mass.style.width = w + 'px'; } const tx = `${m < 1000 ? m + ' m' : m / 1000 + ' km'} · ${m < 1000 ? Math.round(m / .72 / 10) * 10 : (Math.round(m / 720) * 1000).toLocaleString('de-DE')} Schritte`; if (this._massT !== tx) this.e.massT.textContent = this._massT = tx; }
  #ortsangabe() { const q = this.zeigt && !this.mitKreuz ? this.#welt(this.zeigt.x, this.zeigt.y) : { x: this.v.x, z: this.v.z }, jetzt = performance.now(); if (jetzt - (this._oa ?? 0) < 70) { clearTimeout(this._oaT); this._oaT = setTimeout(() => this.isOpen && this.#ortsangabe(), 90); return; } this._oa = jetzt; const i = Math.floor((q.x - X0) / 512), j = Math.floor((q.z - Z0) / 512), da = i >= 0 && j >= 0 && i < 20 && j < 15; this.e.feld.textContent = da ? `${String.fromCharCode(65 + i)} ${j + 1}` : ''; let n = ''; if (da && this.v.s > .22) { const r = this.ctx.world?.roads, e = r?.nearest?.(q.x, q.z, 45, (k) => k.n >= 0); n = e ? r.name(e.edge) : ''; } this.e.strasse.textContent = n || (da ? '' : 'Hier endet der Plan'); }

  // ------------------------------------------------------------------ Zettel
  #treffer(x, y, r = 5) { const { v, W, H, u } = this; let b = null, m = 1e9; for (const o of this.objekte) { if (!o.wie || !this.#an(o)) continue; const d = hyp((o.x - v.x) * v.s + W / 2 - x, (o.z - v.z) * v.s + H / 2 - y), R = (o.wie === 'bild' ? o.gr / 2 : 5 * u) + r; if (d < R && d - (o.wie === 'bild' ? 6 : 0) < m) { m = d - (o.wie === 'bild' ? 6 : 0); b = o; } } return b; }
  #fahreUeber(x, y, r) { const o = this.#treffer(x, y, r); if (o === this.ueber) return; this.ueber = o; this.root.classList.toggle('zeigt', !!o); this.schmutz = true; if (o && !this.wahl) this.#ton('hover', .2); if (!this.wahl) this.#zettelFuellen(o); }
  #waehle(o, hin = false) { this.wahl = o; if (o && hin) { this.z.anker = null; this.z.x = o.x; this.z.z = o.z; this.z.s = Math.max(this.z.s, Math.min(1.1, (o.ab || .3) * 1.4)); this.schwung = null; } this.#zettelFuellen(o ?? this.ueber); this.zettel.classList.toggle('fest', !!o); this.schmutz = true; }
  #preis(o) { return o.art === 'halt' ? 2 : 6; }
  #zettelFuellen(o) {
    const z = this.zettel; if (!o) { z.classList.remove('da', 'fest'); this.zettelFuer = null; return; } if (this.zettelFuer !== o) {
      this.zettelFuer = o; const d = hyp(o.x - this.wo.x, o.z - this.wo.z), s = o.spiel, R = this.ctx.minigames; let n = o.notiz, tx = o.text ? t(o.text) : ''; if (o.ort?.fakten?.length && o.da) { const i = (this._reihe ??= {})[o.id] = ((this._reihe[o.id] ?? -1) + 1) % o.ort.fakten.length; n = NOTIZEN[o.ort.fakten[i]]; } else if (o.ort) tx = o.da ? t(o.ort.text) : 'Hier warst du noch nicht. Geh hin, dann verrät die Karte mehr.'; if (o.art === 'halt') tx = o.da ? 'Der Bus kennt den Weg.' : 'Einmal vorbeischauen, dann hält der Bus auch für dich.';
      const bildchen = o.art === 'wahr' ? (o.da ? holz(o.bild) : marke(o)) : s ? (o.medal ? medal(o.medal) : seal(o.icon)) : marke(o), hs = o.medal != null && s ? s.score?.medals : null;
      z.innerHTML = `<div class="kopf">${bildchen}<div><span class="art kapital">${esc(o.was ?? ARTNAME[o.art] ?? '')}${o.art === 'wahr' && !o.da ? ', unentdeckt' : ''}</span><h3 class="druck">${esc(o.name)}</h3></div></div>${n ? `<h4>${T(n.titel)}</h4><p>${T(n.text)}</p>` : tx ? `<p>${esc(tx)}</p>` : ''}${hs ? `<div class="medaillen ziffern">${hs.map((w, i) => `<span class="${o.medal > i ? 'hat' : ''}">${medal(i + 1)}${esc(R.fmt?.(s, w) ?? w)}</span>`).join('')}</div>` : ''}<div class="zeile ziffern"><span>${d < 15 ? 'Du stehst davor' : weit(d) + ' Luftlinie'}</span><span>${s ? o.best != null ? 'Rekord ' + esc(R.fmt?.(s, o.best) ?? o.best) : 'Noch nie gespielt' : o.reise ? (o.art === 'halt' ? 'Bus ' : 'Taxi ') + euro(this.#preis(o)) : 'Planquadrat ' + String.fromCharCode(65 + Math.floor((o.x - X0) / 512)) + ' ' + (Math.floor((o.z - Z0) / 512) + 1)}</span></div><div class="knoepfe"><button class="knopf rot" data-k="weg"></button>${o.reise ? `<button class="knopf" data-k="fahrt">Hinfahren ${this.#kappe('X', this.ctx.input.bind.use.k[0])}</button>` : ''}</div>`;
    }
    const n = this.ziele.nutzer, da = n && hyp(n.x - o.x, n.z - o.z) < 2, b = z.querySelector('[data-k=weg]'); if (b) b.innerHTML = da ? 'Ziel löschen' : 'Hierhin ' + this.#kappe('A', 'Enter'); z.classList.add('da'); this._zb = z.offsetWidth; this._zh = z.offsetHeight; const q = this.root.querySelector('.karte-hilfe').getBoundingClientRect(), e = 16 * this.u; this.hindernis = q.width ? [...this.tafeln, q, { left: this.W / 2 - 15 * e, right: this.W / 2 + 15 * e, top: this.H - 7.4 * e, bottom: this.H - 4.6 * e }] : this.tafeln; this.schmutz = true;
  }
  /** sucht die Seite, auf der der Zettel am wenigsten Tafeln und Weg verdeckt; bleibt dort, solange nichts deutlich besser ist */
  #zettelOrt(X, Y) {
    const o = this.zettelFuer; if (!o) return; const { W, H, u } = this, x = X(o.x), y = Y(o.z), w = this._zb, h = this._zh, r = (o.gr ?? 20) * .62 + 12 * u, m = 14 * u, faden = (this.weg.ziel && this.weg.restPunkte?.() || []).map((p) => [X(p.x), Y(p.z)]), innen = (p, a, b) => p[0] > a - 6 && p[0] < a + w + 6 && p[1] > b - 6 && p[1] < b + h + 6; let best = null, bw = 1e9;
    [[x + r, y - h * .42], [x - r - w, y - h * .42], [x - w / 2, y - r - h], [x - w / 2, y + r], ...(this.wahl === o ? [[m * 1.4, (this.tafeln[0]?.bottom ?? 0) + m]] : [])].forEach(([a, b], i) => {
      a = klemm(a, m, Math.max(m, W - w - m)); b = klemm(b, m, Math.max(m, H - h - m)); let q = (i === 4 ? .45 : i * .04) - (this._seite === i && this._seiteFuer === o ? .3 : 0) + (innen([x, y], a, b) ? 9 : 0); for (const t of this.hindernis ?? []) q += Math.max(0, Math.min(a + w, t.right) - Math.max(a, t.left)) * Math.max(0, Math.min(b + h, t.bottom) - Math.max(b, t.top)) / (w * h) * 6;
      let l = 0, g = 0; for (let k = 1; k < faden.length; k++) { const [p, e] = [faden[k - 1], faden[k]], d = hyp(e[0] - p[0], e[1] - p[1]), c = Math.min(12, Math.ceil(d / 40)); for (let j = 0; j < c; j++) { const z = [p[0] + (e[0] - p[0]) * j / c, p[1] + (e[1] - p[1]) * j / c]; if (z[0] < 0 || z[1] < 0 || z[0] > W || z[1] > H) continue; g += d / c; if (innen(z, a, b)) l += d / c; } } if (g) q += l / g * 2.5; if (q < bw) { bw = q; best = [a, b, i]; }
    }); this._seite = best[2]; this._seiteFuer = o; this.zettel.style.transform = `translate(${Math.round(best[0])}px,${Math.round(best[1])}px)`;
  }
  #knopf(k) { const o = this.wahl ?? this.zettelFuer; if (!o) return; if (k === 'weg') this.#zielAn(o.x, o.z, o.name); else if (k === 'fahrt') this.reise(o.id); }
  #zielWeg() { if (!this.ziele.nutzer) return; this.clearRoute({ eigen: true }); this.#ton('pop', .5); this.#melde('Ziel gelöscht.'); }
  /** Wegpunkt setzen oder, auf demselben Fleck, wieder löschen. bleibt: nur setzen (Enter bestätigt, gelöscht wird mit Entf) */
  #zielAn(x, z, label, bleibt) {
    const n = this.ziele.nutzer; if (n && hyp(n.x - x, n.z - z) < Math.max(2, label ? 2 : 14 / this.v.s)) { if (bleibt) { this.#ton('hover', .4); this.#melde(`Das Ziel steht schon hier, ${weit(this.weg.rest || hyp(x - this.wo.x, z - this.wo.z))} entfernt.`); } else this.#zielWeg(); } else { if (!inWorld(x, z, 4)) { this.#melde('So weit reicht der Plan nicht.'); return; } const s = label ?? (this.ctx.world?.roads?.streetName?.(x, z) || ''); this.setRoute(x, z, { label: s, eigen: true }); const d = this.weg.rest || hyp(x - this.wo.x, z - this.wo.z), v = this.weg.modus === 'car' ? 9 : this.weg.modus === 'luft' ? 14 : 2.6, min = Math.max(1, Math.round(d / v / 60)); this.#melde(`${weit(d)}, etwa ${min} ${min === 1 ? 'Minute' : 'Minuten'} ${this.weg.modus === 'foot' ? 'zu Fuß' : 'Fahrt'}. ${this.weg.gerade && d > 40 ? 'Ohne Weg, immer der Nase nach.' : 'Folge dem roten Faden.'}`); }
    if (this.wahl) this.#zettelFuellen(this.wahl); this.schmutz = true;
  }

  // ------------------------------------------------------------------ Eingaben
  #maus() {
    const c = this.c, Z = this.zeiger = new Map(); let weg = 0, lang = null; const ort = (e) => ({ x: e.clientX, y: e.clientY, t: e.timeStamp });
    c.addEventListener('pointerdown', (e) => { c.setPointerCapture(e.pointerId); if (e.pointerType === 'touch') { this.root.classList.add('beruehrt'); this.#kreuz(false); } Z.set(e.pointerId, ort(e)); if (Z.size === 1) { weg = 0; this.greift = e.button !== 2; this.schwung = null; this.v2 = { x: 0, y: 0 }; this.z.anker = null; this.z.x = this.v.x; this.z.z = this.v.z; if (e.pointerType === 'touch') { clearTimeout(lang); lang = setTimeout(() => { if (Z.size === 1 && weg < 8) { const w = this.#welt(e.clientX, e.clientY); weg = 99; this.#zielAn(w.x, w.z); } }, 520); } } });
    c.addEventListener('pointermove', (e) => {
      const a = Z.get(e.pointerId), q = ort(e); if (e.pointerType !== 'touch') { if (!this.zeigt || hyp(this.zeigt.x - q.x, this.zeigt.y - q.y) > 2) { this.zeigt = q; if (this.mitKreuz) this.#kreuz(false); } } if (!a) { this.#fahreUeber(q.x, q.y); this.#ortsangabe(); return; } const dx = q.x - a.x, dy = q.y - a.y; weg += Math.abs(dx) + Math.abs(dy);
      if (Z.size === 1) { if (weg < 5 && e.pointerType !== 'touch' || weg < 9 && e.pointerType === 'touch') { Z.set(e.pointerId, q); return; } this.root.classList.add('zieht'); this.z.x -= dx / this.v.s; this.z.z -= dy / this.v.s; this.#grenzen(this.z); const dt = Math.max(.004, (q.t - a.t) / 1000), k = Math.min(1, dt * 18); this.v2.x += (dx / dt - this.v2.x) * k; this.v2.y += (dy / dt - this.v2.y) * k; }
      else { const o = [...Z].find(([i]) => i !== e.pointerId)[1], v = hyp(a.x - o.x, a.y - o.y), n = hyp(q.x - o.x, q.y - o.y), mx = (q.x + o.x) / 2, my = (q.y + o.y) / 2, w = this.#welt((a.x + o.x) / 2, (a.y + o.y) / 2); this.v.s = this.z.s = klemm(this.v.s * n / Math.max(12, v), this.min, MAX); this.v.x = this.z.x = w.x - (mx - this.W / 2) / this.v.s; this.v.z = this.z.z = w.z - (my - this.H / 2) / this.v.s; this.z.anker = null; weg = 99; } Z.set(e.pointerId, q); this.schmutz = true;
    });
    const los = (e) => { const a = Z.get(e.pointerId); if (!a) return; clearTimeout(lang); Z.delete(e.pointerId); if (Z.size) return; this.greift = false; this.root.classList.remove('zieht'); if (e.type === 'pointercancel') return; if (weg >= (e.pointerType === 'touch' ? 9 : 5)) { if (weg < 99 && e.timeStamp - a.t < 60 && hyp(this.v2.x, this.v2.y) > 60) this.schwung = this.v2; return; }
      const o = this.#treffer(e.clientX, e.clientY, e.pointerType === 'touch' ? 14 : 5), w = this.#welt(e.clientX, e.clientY); if (e.button === 2) { this.#zielAn(w.x, w.z); return; } this.#ton('click', .4); if (o) { this.#waehle(o === this.wahl ? null : o); return; } if (this.wahl) { this.#waehle(null); return; } if (e.pointerType === 'touch') { if (this.root.classList.contains('legende')) this.root.classList.remove('legende'); return; } this.#zielAn(w.x, w.z); };
    c.addEventListener('pointerup', los); c.addEventListener('pointercancel', los); c.addEventListener('pointerleave', () => { this.zeigt = null; if (!Z.size) this.#fahreUeber(-999, -999); }); c.addEventListener('contextmenu', (e) => e.preventDefault());
    this.root.addEventListener('wheel', (e) => { e.preventDefault(); if (e.target.closest('.karte-legende') && this.e.leg.scrollHeight > this.e.leg.clientHeight) { this.e.leg.scrollTop += e.deltaY; return; } this.#kreuz(false); const d = klemm(e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY, -160, 160); this.#zoom(Math.exp(-d * (e.ctrlKey ? .012 : .0024)), e.clientX, e.clientY); }, { passive: false });
    this.root.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch') this.root.classList.remove('beruehrt'); });
  }
  #taste(e) {
    if (e.metaKey || e.ctrlKey && e.code !== 'ControlLeft') return; const c = e.code, a = document.activeElement, knopf = a?.tagName === 'BUTTON' && this.root.contains(a); e.stopImmediatePropagation(); if (this.ctx.input.lastDevice !== 'keyboard') { this.ctx.input.lastDevice = 'keyboard'; this.#hilfe(); }
    if ((c === 'Enter' || c === 'Space') && knopf) return; if (/^(Tab|Space|Arrow|Page|F[1-5]$)/.test(c) || c === 'Slash') e.preventDefault(); this.tasten.add(c); if (e.repeat) return; const z = /^(?:Digit|Numpad)([1-9])$/.exec(c);
    const B = this.ctx.input.bind; if (B.map.k.includes(c)) return this.close(); if (c === 'Escape') { if (this.wahl) this.#waehle(null); else this.close(); return; } if (z) { const f = [...this.e.leg.querySelectorAll('[data-f]')][z[1] - 1]; if (f && !f.hidden) { this.#schalte(f.dataset.f); this.#ton('click', .5); } return; }
    if (c === 'Tab') return this.#naechster(e.shiftKey ? -1 : 1); if (c === 'KeyR' || c === 'Home') return this.#zuMir(); if (c === 'Enter' || c === 'NumpadEnter' || c === 'Space') return this.#setzeHier(true); if (B.use.k.includes(c)) return this.#fahrHier(); if (c === 'Delete' || c === 'Backspace') { this.#zielWeg(); if (this.wahl) this.#zettelFuellen(this.wahl); } if (c === 'KeyL') { this.root.classList.toggle('legende'); }
  }
  #setzeHier(bleibt) { if (this.wahl) return this.#zielAn(this.wahl.x, this.wahl.z, this.wahl.name, bleibt); if (this.ueber) return this.#waehle(this.ueber); const w = this.zeigt && !this.mitKreuz ? this.#welt(this.zeigt.x, this.zeigt.y) : { x: this.v.x, z: this.v.z }; this.#zielAn(w.x, w.z, undefined, bleibt); }
  #fahrHier() { const o = this.wahl ?? this.ueber; if (!o) return this.#melde('Erst einen Ort auswählen, dann fahren.'); if (!o.reise) return this.#melde(o.da === false ? 'Da warst du noch nicht. Der Fahrer auch nicht.' : 'Dorthin fährt nichts. Nimm eine Haltestelle in der Nähe.'); this.reise(o.id); }
  #naechster(d) { const { v, W, H } = this, L = this.objekte.filter((o) => o.wie && this.#an(o) && Math.abs(o.x - v.x) * v.s < W * .48 && Math.abs(o.z - v.z) * v.s < H * .46 && o.art !== 'haus').sort((a, b) => a.x + a.z * .3 - b.x - b.z * .3); if (!L.length) return this.#melde('Hier ist nichts eingezeichnet. Auch schön.'); let i = L.indexOf(this.wahl); if (i < 0) { let m = 1e9; L.forEach((o, k) => { const q = hyp(o.x - v.x, o.z - v.z); if (q < m) { m = q; i = k; } }); } else i = (i + d + L.length) % L.length; this.#kreuz(false); this.#ton('hover', .3); this.#waehle(L[i]); }
  #pad(dt) {
    const g = this.ctx.input.gamepad, alt = this.padAlt ?? []; this.padX = this.padY = this.padZ = 0; if (!g) return; const an = g.buttons.map((b) => b.pressed), neu = (i) => an[i] && !alt[i], d = (v) => Math.abs(v) < .16 ? 0 : v; this.padAlt = an; this.padX = d(g.axes[0] ?? 0); this.padY = d(g.axes[1] ?? 0); this.padZ = (g.buttons[7]?.value ?? 0) - (g.buttons[6]?.value ?? 0) - d(g.axes[3] ?? 0); if (an.some(Boolean) || this.padX || this.padY) { this.ctx.input.lastDevice = 'gamepad'; this.#hilfe(); if (!this.mitKreuz && !this.wahl) this.#kreuz(true); }
    if (!alt.length) return; if (neu(0)) this.#setzeHier(); if (neu(2)) this.#fahrHier(); if (neu(3)) this.#zuMir(); if (neu(4)) this.#naechster(-1); if (neu(5)) this.#naechster(1); if (neu(1)) { if (this.wahl) this.#waehle(null); else return this.close(); } if (neu(8) || neu(9)) return this.close();
    if (neu(12) || neu(13)) { const L = [...this.e.leg.querySelectorAll('[data-f]')].filter((b) => !b.hidden), i = this.legI = ((this.legI ?? -1) + (neu(13) ? 1 : -1) + L.length) % L.length; L.forEach((b, k) => b.classList.toggle('fokus', k === i)); this.root.classList.add('legende'); this.#ton('hover', .3); } if ((neu(14) || neu(15)) && this.legI != null) { const L = [...this.e.leg.querySelectorAll('[data-f]')].filter((b) => !b.hidden); this.#schalte(L[this.legI]?.dataset.f); this.#ton('click', .5); }
  }

  // ------------------------------------------------------------------ Schnellreise
  async reise(id) {
    const { ctx } = this, P = ctx.player, o = this.objekte.find((q) => q.id === id) ?? this.#ortZu(id), sag = (s) => { this.isOpen ? this.#melde(s) : ctx.ui.toast({ de: s }, { icon: 'karte' }); return false; }; if (!o || this.faehrt) return false; const preis = this.#preis(o), bus = o.art === 'halt', p = this.wo, d = hyp(o.x - p.x, o.z - p.z);
    if (!this.gefunden[id]) return sag('Da warst du noch nicht. Der Fahrer auch nicht.'); if (ctx.minigames?.active) return sag('Erst das Spiel, dann die Reise.'); if (this.gesperrt) return sag(t(this.gesperrt)); if (['fall', 'chute', 'swim'].includes(P?.mode)) return sag('In deiner Lage hält kein Bus.'); if (d < 60) return sag('Da stehst du schon.'); if (ctx.save.money < preis) return sag(`Das kostet ${euro(preis)}. Du hast ${euro(ctx.save.money)}. Laufen ist kostenlos.`);
    this.faehrt = true; this.close(); try {
      P?.lock?.('reise'); this.#ton(bus ? 'horn' : 'door', .4); await ctx.ui.fade(true, 380); ctx.save.addMoney(-preis, 'fahrt'); if (P?.vehicle) P.exit?.(true); const z = this.#platz(o); await ctx.world?.loadAround?.(z.x, z.z, 700); P?.teleport?.(z.x, z.z, z.h); if (!ctx.story?.active && ctx.sky?.setHour) ctx.sky.setHour((ctx.sky.hour + d / 14000 + .03) % 24); await new Promise((r) => setTimeout(r, 350)); await ctx.ui.fade(false, 380);
      const L = bus ? BUS : TAXI; ctx.ui.toast({ de: L[this.fahrtNr = ((this.fahrtNr ?? Math.floor(Math.random() * 9)) + 1) % L.length] }, { icon: 'karte' }); ctx.bus.emit('map:travel', { id, preis }); return true;
    } catch (e) { console.error('[karte] Reise', e); ctx.ui.fade(false, 200); return false; } finally { P?.unlock?.('reise'); this.faehrt = false; }
  }
  #ortZu(id) { const o = ORTE.find((q) => 'o:' + q.id === id); if (o) return { ...o, id, art: 'wahr' }; const h = this.halte.find((q) => q.id === id); return h && { ...h, art: 'halt' }; }
  /** freier Fleck am Ziel: Haltestelle oder nächster Weg, Blick zum Ort */
  #platz(o) {
    const W = this.ctx.world, frei = (x, z) => { if (W.waterLevel?.(x, z) != null) return false; const y = W.ground?.(x, z, W.height(x, z) + .6)?.y ?? 0, c = W.collideCircle?.(x, z, .5, y + .2, 1.6, .4); return !c?.hit && !W.buildingAt?.(x, z); }, q = o.orte?.[0]; let x = q?.x ?? o.x, z = q?.z ?? o.z;
    if (!q) { const r = W.roads?.nearest?.(x, z, 260, (e) => [5, 9, 4, 3, 8].includes(e.c) && !e.tu && !e.br) ?? W.roads?.nearest?.(x, z, 400, (e) => e.c > 1 && !e.tu); if (r) { x = r.x; z = r.z; } } const h = q?.r != null ? q.r : Math.atan2(-(o.x - x), -(o.z - z)); for (let r = 0; r < 26; r += 1.5) for (let i = 0; i < (r ? 10 : 1); i++) { const w = i / 10 * 6.283, a = x + Math.cos(w) * r, b = z + Math.sin(w) * r; if (frei(a, b)) return { x: a, z: b, h: q?.r != null ? h : Math.atan2(-(o.x - a), -(o.z - b)) }; } return { x, z, h };
  }
}
export default new Karte();

/** Richtungsmasten mit gleichem Namen zu einer Haltestelle zusammenfassen */
function haltestellen(L) { const m = new Map(); for (const p of L) { const n = (p.n || 'Haltestelle').replace(/^Lutherstadt Wittenberg,\s*/, '').replace(/^Wittenberg,\s*/, ''); let g = m.get(n); if (g && !g.some((q) => hyp(q.x - p.x, q.z - p.z) < 320)) { m.set(n + '\u0000' + Math.round(p.x), [p]); continue; } if (!g) m.set(n, g = []); g.push(p); } return [...m].filter(([n]) => n !== 'Haltestelle').map(([n, g]) => ({ id: 'h:' + n.replace('\u0000', '#'), name: n.split('\u0000')[0], x: g.reduce((s, q) => s + q.x, 0) / g.length, z: g.reduce((s, q) => s + q.z, 0) / g.length, orte: g.map((q) => ({ x: q.x, z: q.z, r: q.r })) })); }
/** benannte Seen und Teiche: Mitte und Breite fürs Beschriften */
function gewaesser(w) { const m = new Map(); for (const b of w?.bodies ?? []) { if (!b.n || b.k === 'river' || b.k === 'stream') continue; let F = 0, x = 0, z = 0, a = 1e9, c = -1e9; const p = b.o; for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length, f = p[i] * p[j + 1] - p[j] * p[i + 1]; F += f; x += (p[i] + p[j]) * f; z += (p[i + 1] + p[j + 1]) * f; a = Math.min(a, p[i]); c = Math.max(c, p[i]); } if (!F) continue; const o = { n: b.n, x: x / 3 / F, z: z / 3 / F, w: c - a, F: Math.abs(F) }, q = m.get(b.n); if (!q || q.F < o.F) m.set(b.n, o); } return [...m.values()].sort((a, b) => b.F - a.F); }
