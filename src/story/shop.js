// Läden, Garage und die Dachkammer am Markt. Echte Standorte, erfundene Namen (shop-orte.js), Ware in shop-waren.js.
//
// ctx.shop = {
//   shops: [{id, art, name, desc, icon, x, z}],  oeffne(id) -> bool,  heim() (Dachkammer),
//   garage: [{id, type, name, color, tuning}],  deliver(type|id|Nummer) -> Fahrzeug|null (stellt es neben dich), kaufe(typ, farbe) (Test), geben(typ, farbe) (Geschenk, z. B. aus der Geschichte)
//   unlock(typ) (Leihgabe aus der Geschichte: steht danach in der Garage, lässt sich nicht verkaufen; Fluggeräte warten am Flugplatz)
//   gib(warenId) (Wirkung ohne Bezahlen),  schutz() -> true, wenn der Schwarz-Weiß-Keks einen Rempler schluckt,  lohnfaktor(), trinkgeldfaktor(),  outfits: [id] }
// Ereignisse: laden:kauf {id, preis}, laden:outfit {id, n}, laden:garage {type, n}, heim:schlaf {stunde}
import * as THREE from 'three';
import { ARTEN, LAEDEN, HEIM } from './shop-orte.js';
import { WAREN, OUTFITS, WAGEN, TUNING } from './shop-waren.js';
import { bild } from './shop-bilder.js';
import { Schaufenster } from './shop-schaufenster.js';
import { Wirkung } from './shop-wirkung.js';
import { Heim } from './shop-heim.js';
import { fuege, kiste, ding, leinwand, passt, PLAKAT } from './collectibles-bau.js';
import { obj, liste, zahl } from './shop-stand.js';
import { rollen } from './shop-rollen.js';
import { takt } from '../core/takt.js';
import { STARTGELD } from '../core/save.js';
import './jobs-shop.css';
const { hypot, sin, cos, PI, round, random } = Math, esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), wahl = (l) => l[random() * l.length | 0];
/** Was die Geschichte verleiht oder schenkt: Name und Farbe wie im Kapitel. Moped und Schwalbe gehören ctx.schwalbe */
const GABEN = { trabant: { name: 'Gerda', farbe: '#9fc3b0', von: 'Gehört Käthe. Sie sagt „geliehen“ und meint „geschenkt“.' }, doppeldecker: { name: 'Rolf, der Doppeldecker', farbe: '#b5392b', von: 'Gehört Käthe. Rolf sieht das anders.' }, motorboot: { name: 'Beiboot „Käthe“', farbe: '#f3ead6', von: 'Von Rike. Rikes Sachen verkauft man nicht.' }, ballon: { name: 'Der Hochzeitsballon', von: 'Von Luthers Hochzeit. So was gibt man nicht zurück.' } };
const hexe = (c) => Array.isArray(c) ? c[0] : typeof c === 'number' ? '#' + c.toString(16).padStart(6, '0') : String(c).replace('!', '');

export default {
  id: 'shop', shops: [], garage: [], outfits: ['held'],
  init(ctx) {
    this.ctx = ctx; this.lade(); ctx.bus.on('save:reset', () => { this.lade(); for (const v of this.steht.values()) if (!ctx.aircraft?.fleet || !Object.values(ctx.aircraft.fleet).includes(v)) ctx.vehicles?.remove?.(v); this.steht.clear(); }); this.steht = new Map(); this.w = new Wirkung(ctx, this); this.schau = new Schaufenster(ctx); this.zuhause = new Heim(ctx, this); this.takt = 0; this.schilder = new Map();
    this.shops = LAEDEN.map((l) => ({ ...l, name: { de: ARTEN[l.art].name }, desc: { de: `${ARTEN[l.art].art}, ${l.wo}` }, icon: ARTEN[l.art].icon })); this.shops.push({ id: 'heim', art: 'heim', x: HEIM.x, z: HEIM.z, h: HEIM.h, name: { de: 'Deine Dachkammer' }, desc: { de: 'Bett, Schrank, Garage. Vier Treppen hoch, gleich neben Käthe.' }, icon: 'haus' });
    for (const s of this.shops) ctx.interact.add({ x: s.x, z: s.z, r: 2.5, prio: .06, label: s.art === 'heim' ? { de: 'Nach Hause gehen' } : { de: `${ARTEN[s.art].art} „${ARTEN[s.art].kurz}“` }, action: () => s.art === 'heim' ? this.heim() : this.oeffne(s.id) });
    this.grp = new THREE.Group(); this.grp.name = 'laeden'; ctx.scene.add(this.grp); ctx.bus.on('player:enter', ({ v, vehicle }) => { this.letztes = v ?? vehicle; }); ctx.bus.on('ready', () => { ctx.ui.phone?.register?.(this.zuhause.app()); const T = ctx.vehicles?.types; if (T && Object.keys(T).length > 5) this.garage = this.garage.filter((e) => T[e.type]); for (const typ of liste(ctx.save.get('fahrzeuge', []))) this.unlock(typ); if (this.garage.length) ctx.bus.emit('laden:garage', { n: this.garage.length }); });
  },
  lade() {
    const { save } = this.ctx, s = obj(save.get('laden', {})); if (!Number.isFinite(save.money)) save.set('money', STARTGELD);
    this.garage = liste(s.garage).filter((e) => typeof e?.type === 'string').map((e, i) => ({ id: typeof e.id === 'string' ? e.id : 'g' + i, type: e.type, name: typeof e.name === 'string' ? e.name : this.titel(e.type), color: e.color ?? null, tuning: Math.max(0, Math.min(3, zahl(e.tuning) | 0)), ...(e.gabe ? { gabe: 1 } : null) })); this.outfits = [...new Set(['held', ...liste(s.outfits).filter((id) => OUTFITS.some((o) => o.id === id))])]; this.zahl = zahl(s.zahl);
  },
  merke() { this.ctx.save.set('laden', { garage: this.garage, outfits: this.outfits, zahl: this.zahl }); },
  schutz() { if (!this.w.nimm('schutz')) return false; this.ctx.ui.toast({ de: 'Der Keks hat’s abgefangen. Krümel im Handschuhfach.' }, { icon: 'herz' }); return true; }, lohnfaktor() { return this.w.hat('lohn') || 1; }, trinkgeldfaktor() { return this.w.hat('trinkgeld') || 1; },
  bezahle(preis, wofuer) { const { save, ui, audio } = this.ctx; if (save.money + 1e-6 < preis) { audio?.play?.('error', { vol: .4 }); ui.toast({ de: wahl(['Reicht nicht. Arbeit findest du im Handy.', 'Dein Portemonnaie macht ein leises, leeres Geräusch.', 'Anschreiben geht hier nicht. Ging 1524 schon nicht.']) }, { icon: 'muenze' }); return false; } if (preis) { save.addMoney(-preis, wofuer); audio?.play?.('cash', { vol: .5 }); } return true; },

  // --- Wirkungen ---
  gib(id) {
    const g = WAREN.find((q) => q.id === id), w = g?.w, { collectibles: c, ui } = this.ctx; if (!g) return false; const v = this.meins();
    if (w.art === 'plan') return c?.tafelkarte?.() ?? false; if (w.art === 'pfeife') return c?.pfeife?.() ?? false; if (w.art === 'reparatur') { v?.repair?.(); this.ctx.audio?.play?.('hammer', { vol: .6 }); return true; } if (w.art === 'lupe') c?.lupe?.(w.dauer);
    if (w.art === 'motor') { const s = this.ctx.schwalbe; s?.setTuning?.(w.wert); s?._schreib?.(); this.ctx.audio?.play?.('hammer', { vol: .6 }); return true; } // gleich mitschreiben: das Geld ist es auch schon
    this.w.an(w.art, w.dauer, w.wert, w.art === 'schub' ? { v } : null); void ui; return true;
  },
  /** das Fahrzeug, mit dem man gerade gekommen ist */
  meins() { const p = this.ctx.player, v = p?.vehicle ?? this.letztes; return v && !v.removed && hypot(v.pos.x - p.pos.x, v.pos.z - p.pos.z) < 45 ? v : null; },
  nehmen(g) {
    const v = this.meins(), { ui, player, audio } = this.ctx; if ((g.w.art === 'schub' || g.w.art === 'reparatur') && !v) { ui.toast({ de: 'Dafür müsstest du mit einem Fahrzeug hier sein. Fußgänger beult Uwe nicht aus.' }, { icon: 'auto' }); return false; } if (g.w.art === 'plan' && !this.ctx.collectibles?.naechste?.('tafel') || g.w.art === 'lupe' && !this.ctx.collectibles?.naechste?.('these')) { ui.toast({ de: 'Brauchst du nicht mehr. Du hast ja schon alles gefunden.' }, { icon: 'haken' }); return false; }
    if (g.w.art === 'motor') { const s = this.ctx.schwalbe, da = s?.st?.tuning ?? 0, n = !s?.besitzt ? 'Dafür müsste Uwe erst mal eine Schwalbe sehen.' : g.w.wert <= da ? 'Ist schon drin. Uwe schraubt nichts zweimal fest.' : g.w.wert > da + 1 ? 'Eins nach dem anderen, sagt Uwe. Erst die Schraube, dann der Vergaser.' : ''; if (n) { ui.toast({ de: n }, { icon: 'hammer' }); return false; } }
    if (!this.bezahle(g.preis, 'laden')) return false; this.zahl++; this.merke(); this.gib(g.id); this.ctx.bus.emit('laden:kauf', { id: g.id, preis: g.preis }); if (g.mund) { audio?.play?.(g.mund === 'eat' ? 'bite' : 'gulp', { vol: .7 }); this.kaut = g.mund; } void player; return true;
  },

  // --- Outfits ---
  frei(o) { if (!o.ab) return true; const [a, n] = Object.entries(o.ab)[0]; return (this.ctx.collectibles?.anzahl?.(a)?.n ?? 0) >= n; },
  anziehen(id) { const p = this.ctx.player; if (p?.look?.outfit === id) return; p?.restyle?.({ outfit: id }); this.ctx.audio?.play?.('whoosh', { vol: .3 }); },
  outfitKauf(o) { if (this.outfits.includes(o.id)) { this.anziehen(o.id); return true; } if (!this.frei(o) || !this.bezahle(o.preis, 'outfit')) return false; this.outfits.push(o.id); this.merke(); this.anziehen(o.id); this.ctx.bus.emit('laden:outfit', { id: o.id, n: this.outfits.length }); return true; },

  // --- Fahrzeuge ---
  farben(typ) { const d = this.ctx.vehicles?.types?.[typ], l = d?.colors ?? d?.farben ?? []; return l.filter((c) => c != null).slice(0, 8); },
  titel(typ) { const n = this.ctx.vehicles?.types?.[typ]?.name; return n ? this.ctx.t(n) : typ; },
  geben(typ, farbe, mehr) { const e = { id: 'g' + Date.now().toString(36) + this.garage.length + typ.slice(0, 2), type: typ, name: this.titel(typ), color: farbe ?? this.farben(typ)[0] ?? null, tuning: 0, ...mehr }; this.garage.push(e); this.merke(); this.ctx.bus.emit('laden:garage', { type: typ, n: this.garage.length }); return e; },
  /** Leihgabe aus der Geschichte, jede nur einmal. Beim Start holt ready nach, was ältere Spielstände schon verdient haben */
  unlock(typ) { const g = GABEN[typ]; if (!g || !this.ctx.vehicles?.types?.[typ]) return null; const da = this.garage.find((e) => e.gabe && e.type === typ); if (da) return da; const e = this.geben(typ, g.farbe, { name: g.name, gabe: 1 }); return e; },
  gabe(e) { return e?.gabe ? GABEN[e.type]?.von ?? 'Gehört dir nicht ganz.' : null; },
  /** fliegt es? Dann bleibt es am Flugplatz stehen */
  luft(e) { const a = this.ctx.aircraft; return ['plane', 'heli'].includes(this.ctx.vehicles?.types?.[e?.type]?.kind) && a?.reset ? a : null; },
  kaufe(typ, farbe, wo) { const w = WAGEN.find((q) => q.typ === typ); if (!w || !this.ctx.vehicles?.types?.[typ] || !this.bezahle(w.preis, 'fahrzeug')) return null; const e = this.geben(typ, farbe); this.liefern(e, wo); return e; },
  eintrag(k) { return typeof k === 'number' ? this.garage[k] : this.garage.find((e) => e.id === k) ?? this.garage.find((e) => e.type === k); },
  deliver(k) { const e = this.eintrag(k); if (!e) return null; const v = this.liefern(e); if (v && !this.luft(e)) this.ctx.ui.toast({ de: v.boat || v.kind === 'boat' ? `${e.name} liegt am nächsten Steg.` : `${e.name} steht bereit.` }, { icon: v.kind === 'boat' ? 'boot' : 'auto' }); return v; },
  /** stellt ein Fahrzeug aus der Garage hin: an den nächsten Parkplatz, Boote an den nächsten Steg */
  liefern(e, wo) {
    const { vehicles, player, boats, world, ui } = this.ctx, def = vehicles?.types?.[e.type]; if (!def) return null; const p = wo ?? player.pos; let o = null; const alt = this.steht.get(e.id); if (alt && alt === player.vehicle) return alt;
    const luft = this.luft(e); if (luft) { let v = luft.fleet?.[e.type]; if (v && v === player.vehicle) return v; if (!v || v.removed || !v.driver) v = luft.reset(e.type); if (!v) return null; this.steht.set(e.id, v); this.zeiger(v, e); this.ctx.map?.setRoute?.(v.pos.x, v.pos.z, { label: { de: e.name }, eigen: true }); ui.toast({ de: `${e.name} steht am Flugplatz auf der Elbwiese. Am Markt landet es sich schlecht.` }, { icon: 'flugzeug' }); return v; }
    if (def.kind === 'boat') { const g = boats?.berth?.(p.x, p.z); if (g) { const E = g.end ?? g, l = hypot(E.x - g.x, E.z - g.z) || 1, fx = (E.x - g.x) / l, fz = (E.z - g.z) / l; for (const [a, b] of [[2.6, 0], [-1, 2.6], [-1, -2.6], [3.5, 3], [3.5, -3], [6, 0], [-4, 2.8], [-4, -2.8]]) { const x = E.x + fx * a - fz * b, z = E.z + fz * a + fx * b; if (world.waterDepth(x, z) > .5 && !vehicles.nearest(x, z, 2.4, (v) => v !== alt)) { o = { x, z, heading: Math.atan2(-fx, -fz) }; break; } } } if (!o) { ui.toast({ de: 'Hier ist kein Steg mit Platz. Boote mögen Wasser.' }, { icon: 'boot' }); return null; } }
    else if (wo?.plaetze) { for (const q of wo.plaetze) if (!vehicles.nearest(q.x, q.z, 3, (v) => v !== alt)) { o = { x: q.x, z: q.z, heading: q.h }; break; } } if (!o) { const r = vehicles.parking?.spotNear?.(p.x, p.z, 90); if (r && !vehicles.nearest(r.x, r.z, 2.2, (v) => v !== alt)) o = r; } if (!o) { const r = world.roads.nearest(p.x, p.z, 90, (q) => q.c <= 6); if (r) { const s = r.edge.w / 2 - .9; for (const k of [1, -1]) { const x = r.x + cos(r.heading) * s * k, z = r.z - sin(r.heading) * s * k; if (!vehicles.nearest(x, z, 3)) { o = { x, z, heading: r.heading }; break; } } } } o ??= { x: p.x + 3, z: p.z, heading: 0 };
    if (alt && !alt.removed) vehicles.remove(alt); const v = vehicles.spawn(e.type, o.x, o.z, o.heading ?? 0, { color: e.color ?? undefined, parked: true }); if (!v) return null; v.owned = true; v.garage = e.id; v.stufe = e.tuning; this.steht.set(e.id, v); this.zeiger(v, e); return v;
  },
  zeiger(v, e) { this.ctx.ui.marker?.('garage', { x: v.pos.x, y: v.pos.y + (v.dims?.h ?? 1.5) + .8, z: v.pos.z, label: { de: e.name }, icon: v.kind === 'boat' ? 'boot' : 'auto', color: '#d9a441', edge: true }); this.zeigt = v; },
  tunen(e) { const n = e.tuning + 1; if (n > 3 || this.luft(e) || !this.bezahle(TUNING[n].preis, 'tuning')) return false; e.tuning = n; this.merke(); const v = this.steht.get(e.id); if (v) v.stufe = n; this.ctx.audio?.play?.('ratchet', { vol: .6 }); return true; },
  verkaufen(e) { if (e.gabe || !this.garage.includes(e)) return 0; /* Doppelklick */ const w = WAGEN.find((q) => q.typ === e.type), geld = round((w?.preis ?? 40) * .5); const v = this.steht.get(e.id); if (v) { if (this.ctx.player.vehicle === v) this.ctx.player.exit?.(true); this.ctx.vehicles.remove(v); this.steht.delete(e.id); } this.garage.splice(this.garage.indexOf(e), 1); this.merke(); this.ctx.save.addMoney(geld, 'verkauf'); return geld; },

  /** Doppelklick auf einen Knopf, der Geld kostet? fest() nach jedem Kauf, danach zählt der Knopf erst wieder nach 600 ms ohne Klick */
  fest() { this.sperre = performance.now(); return true; }, doppelt() { return performance.now() - (this.sperre ?? -1e9) < 600 && this.fest(); },
  // --- Ladentheke ---
  heim() { return this.zuhause.auf(); },
  oeffne(id) { const s = this.shops.find((q) => q.id === id) ?? this.shops.find((q) => q.art === id); if (!s || this.offen) return false; if (s.art === 'heim') return this.heim(); const A = ARTEN[s.art]; this.ctx.audio?.play?.('bell', { vol: .35 }); this.theke({ s, A, art: s.art === 'mode' ? 'outfit' : ['rad', 'auto', 'boot'].includes(s.art) ? 'wagen' : 'ware' }); return true; },
  theke({ s, A, art, schrank }) {
    const { ui, ctx } = { ui: this.ctx.ui, ctx: this.ctx }, d = document.createElement('div'), geld = () => ui.geld?.(ctx.save.money) ?? ctx.save.money.toFixed(2) + ' €', pr = (n) => n ? (ui.geld?.(n) ?? `${n} €`) : 'gehört dir'; d.className = `jsh-laden papier ${art}`; d.style.setProperty('--laden', A.farbe); let w = 0, farbe = null, sicher = false; // sicher: hat schon nach dem zweiten gleichen gefragt
    const L = art === 'ware' ? WAREN.filter((q) => q.wo.includes(s.art)) : art === 'outfit' ? OUTFITS.filter((o) => !schrank || this.outfits.includes(o.id)) : WAGEN.filter((q) => q.wo === s.art && ctx.vehicles?.types?.[q.typ]); if (L.length > 6) d.classList.add('voll'); if (art === 'outfit') w = Math.max(0, L.findIndex((o) => o.id === ctx.player?.look?.outfit));
    d.innerHTML = `<div class="markise"></div><header><div><span class="kapital">${esc(A.art)}${s?.wo ? ', ' + esc(s.wo) : ''}</span><h2 class="druck">${esc(A.kurz)}</h2></div><b class="kasse druck"></b></header><p class="spruch"><b>${esc(A.wer)}:</b> <span>${esc(wahl(A.spruch))}</span></p><div class="innen"></div><footer><button class="knopf leise" data-zu>${schrank ? 'Schrank zu' : 'Tschüss'}</button></footer>`; const innen = d.querySelector('.innen'), spruch = (t) => { d.querySelector('.spruch span').textContent = t; }, kasse = () => { d.querySelector('.kasse').textContent = geld(); };
    const mal = (fokus) => {
      kasse(); if (art === 'ware') { innen.innerHTML = `<div class="waren">${L.map((g, i) => `<button class="ware" data-k="${i}" ${ctx.save.money < g.preis ? 'data-arm' : ''}>${bild(g.bild)}<b>${esc(g.name)}</b><small>${esc(g.text)}</small><i>${pr(g.preis)}</i></button>`).join('')}</div>`; }
      else {
        const o = L[w], ou = art === 'outfit', hat = ou && this.outfits.includes(o.id), an = ou && ctx.player?.look?.outfit === o.id, zu = ou && !this.frei(o), F = ou ? [] : this.farben(o.typ); if (!ou && !F.includes(farbe)) farbe = F[0] ?? null; const nn = (q) => ou ? q.name : this.titel(q.typ);
        innen.innerHTML = `<div class="buehne"><div class="fenster"></div><div class="info"><b class="druck">${esc(nn(o))}</b><p>${esc(o.text)}</p>${F.length > 1 ? `<div class="toene">${F.map((c, i) => `<button data-f="${i}" class="${c === farbe ? 'an' : ''}" style="--c:${hexe(c)}" aria-label="Farbe ${i + 1}"></button>`).join('')}</div>` : ''}<button class="knopf rot" data-kauf ${zu || an ? 'disabled' : ''}>${an ? 'Hast du an' : zu ? `Erst mit ${Object.values(o.ab)[0]} Thesen` : hat ? 'Anziehen' : `${sicher ? 'Noch mal kaufen' : 'Kaufen'}, ${pr(o.preis)}`}</button></div></div><div class="regal">${L.map((q, i) => `<button data-w="${i}" class="${i === w ? 'an' : ''}"><b>${esc(nn(q))}</b><i>${ou ? this.outfits.includes(q.id) ? '✓' : this.frei(q) ? pr(q.preis) : 'gesperrt' : pr(q.preis)}</i></button>`).join('')}</div>`;
        innen.querySelector('.fenster').append(this.schau.canvas); const key = ou ? o.id : o.typ + farbe; if (key !== this.schauKey) { this.schauKey = key; this.schau.zeige(ou ? { ...ctx.player?.look, outfit: o.id } : { typ: o.typ, farbe }); }
      } rollen(innen.querySelector('.waren, .regal')); if (fokus) d.querySelector(fokus)?.focus({ preventScroll: true });
    };
    const ende = () => { if (!this.offen) return; this.offen = null; zu(); this.schau.leer(); this.schauKey = null; if (this.kaut) { ctx.player?.anim?.(this.kaut, { once: true }); this.kaut = null; } if (schrank) this.heim(); }; d.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return; if ('zu' in b.dataset) return ende(); if (('kauf' in b.dataset || b.dataset.k != null) && this.doppelt()) return; if (!('kauf' in b.dataset)) sicher = false; if (b.dataset.w != null) { w = +b.dataset.w; farbe = null; ui.sound?.('click', .3); mal(`[data-w="${w}"]`); const r = innen.querySelector('.regal'), a = r?.querySelector('.an'); if (a) r.scrollTop = a.offsetTop - r.clientHeight / 2; } else if (b.dataset.f != null) { farbe = this.farben(L[w].typ)[+b.dataset.f]; mal(`[data-f="${b.dataset.f}"]`); }
      else if (b.dataset.k != null) { const g = L[+b.dataset.k]; if (this.nehmen(g)) { this.fest(); spruch(g.w.art === 'motor' ? 'Die ersten fünf Minuten nicht bremsen. Sonst denkt sie, du meinst das nicht so.' : wahl(['Bitte sehr. Wer kommt dran?', 'Stimmt so? Nee, ne?', 'Guter Griff.', 'Hab ich dir das Letzte gegeben? Egal.', 'Lass es dir schmecken. Oder was man damit halt macht.'])); b.classList.add('weg'); setTimeout(() => mal(`[data-k="${b.dataset.k}"]`), 260); } else spruch('Tja.'); }
      else if ('kauf' in b.dataset) { const o = L[w]; if (art === 'outfit') { if (this.outfitKauf(o)) { spruch(schrank ? 'Passt noch. Gerade so.' : 'Steht dir. Und das sag ich nicht nur, weil bezahlt ist.'); mal('[data-kauf]'); } } else if (!sicher && ctx.save.money >= o.preis && this.garage.some((e) => e.type === o.typ && !e.gabe)) { sicher = this.fest(); spruch('So was steht schon in deiner Garage. Noch mal dasselbe?'); mal('[data-kauf]'); } else { const e2 = this.kaufe(o.typ, farbe, s); sicher = false; if (e2) { this.fest(); spruch(s.art === 'boot' ? 'Liegt am Steg. Festhalten, dann loslassen, in der Reihenfolge.' : 'Steht vor der Tür. Schlüssel steckt, so machen wir das hier.'); mal('[data-kauf]'); } } } });
    this.offen = s ?? { id: 'schrank' }; mal(); const zu = ui.panel(d, { modal: true, eigen: true, onEsc: ende, fokus: d.querySelector(art === 'ware' ? '[data-k]' : '[data-w].an') ?? d.querySelector('[data-w]') }); requestAnimationFrame(() => { const r = innen.querySelector('.regal'), a = r?.querySelector('.an'); if (a) r.scrollTop = a.offsetTop - r.clientHeight / 2; });
  },

  // --- Aufsteller vor den Läden ---
  aufsteller(s) {
    const w = this.ctx.world, g = new THREE.Group(), q = s.mitte ? 0 : 1.25, x = s.x + cos(s.h) * q, z = s.z - sin(s.h) * q, y = w.ground(x, z, w.height(s.x, s.z) + .8).y, A = s.schild ?? ARTEN[s.art] ?? { kurz: 'Dachkammer', art: 'Zuhause', farbe: '#17403d' }; this.gestell ??= fuege([kiste(.66, .95, .025, '#6f5233', 0, .5, -.16, -.3), kiste(.66, .95, .025, '#6f5233', 0, .5, .16, .3), kiste(.7, .03, .06, '#4a3524', 0, .96, 0)]); this.blende ??= (() => { const a = new THREE.PlaneGeometry(.6, .86).rotateY(PI).rotateX(-.3).translate(0, .5, -.177), b = new THREE.PlaneGeometry(.6, .86).rotateX(.3).translate(0, .5, .177); return [a, b]; })();
    const t = leinwand(256, 368, (c, W, H) => { c.fillStyle = '#f3ead6'; c.fillRect(0, 0, W, H); c.fillStyle = A.farbe; c.fillRect(0, 0, W, 84); c.fillStyle = '#f3ead6'; c.textAlign = 'center'; passt(c, A.art, W - 28, 52, 18, (n) => `800 ${n}px ${PLAKAT}`); c.fillText(A.art, W / 2, 58); c.fillStyle = '#14110f'; const T = A.kurz.replace(/„|“/g, '').split(' '), Z = T.length > 2 ? [T.slice(0, -1).join(' '), T.at(-1)] : T, sz = Math.min(...Z.map((r) => passt(c, r, W - 34, 74, 20, (n) => `800 ${n}px ${PLAKAT}`))); Z.forEach((r, i) => { c.font = `800 ${sz}px ${PLAKAT}`; c.fillText(r, W / 2, 158 + i * (sz + 4)); }); c.fillStyle = '#b5392b'; c.fillRect(24, 262, W - 48, 5); c.fillStyle = '#14110f'; c.font = `700 30px ${PLAKAT}`; c.fillText(A.unten ?? (s.art === 'heim' ? 'Vierter Stock' : 'Komm rein'), W / 2, 318); }), m = new THREE.MeshStandardMaterial({ map: t, roughness: .85 });
    g.add(ding(this.gestell), new THREE.Mesh(this.blende[0], m), new THREE.Mesh(this.blende[1], m)); g.position.set(x, y, z); g.rotation.y = s.h + .25; g.karte = t; this.grp.add(g); return g;
  },
  update(dt, ctx) {
    this.w.update(dt); const p = ctx.player, P = p?.vehicle?.pos ?? p?.pos; if (!P) return; if (this.zeigt && (this.zeigt.removed || p.vehicle === this.zeigt || hypot(P.x - this.zeigt.pos.x, P.z - this.zeigt.pos.z) < 3)) { this.zeigt = null; ctx.ui.marker?.('garage', null); }
    if ((this.takt -= dt) <= 0) { this.takt = .6; for (const s of this.shops) { const d = hypot(s.x - P.x, s.z - P.z), g = this.schilder.get(s.id); if (d < 130) { if (g) g.visible = true; else if (takt.darf(ctx, 'schilder', 4)) { const t0 = performance.now(); this.schilder.set(s.id, this.aufsteller(s)); takt.nimm(ctx, performance.now() - t0); } else this.takt = .04; } else if (g) { if (d > 400) { g.removeFromParent(); g.karte.dispose(); this.schilder.delete(s.id); } else g.visible = false; } } }
    // Tankstelle: auch vom Fahrersitz aus
    const v = p.vehicle; let t = null; if (v && !ctx.traffic?.riding && !ctx.minigames?.active && v.kind !== 'boat' && Math.abs(v.speed ?? 0) < 1.6 && !ctx.ui.isOpen?.()) for (const s of this.shops) if (s.art === 'tanke' && hypot(s.x - P.x, s.z - P.z) < 15) t = s; if (t !== this.saeule) { this.saeule = t; ctx.ui.prompt?.('tanke', t ? { de: 'Uwe heranwinken' } : null, { key: 'talk', label: { de: 'Uwe heranwinken' } }); } if (t && ctx.input.pressed('talk')) { ctx.input.eat('talk'); this.oeffne(t.id); }
  },
  frame(real) { if (this.offen) this.schau.frame(real); },
};
