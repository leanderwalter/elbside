// Passanten: hält die Stadt um den Spieler herum belebt. Bis zu 45 Leute (nach Güte), auf Gehwegen, Plätzen, Bänken und in Gruppen; dazu Bewohner und kleine Ereignisse.
// Schnittstelle: list, count, near(x,z,r), nearest(x,z,r), setDensity(f), sperre({x,z,r}) -> aufheben(), schreck(x,z,r,text), treffbar(ped), faellt(ped,fx,fz,stoss?) (bleibt liegen, stoss: vom Fahrzeug, peds-umfahren.js, steht danach in tote statt in list), alarm(x,z,r) (alle rennen weg), akteur(opt) -> Ped, los(ped), ereignisse.start(id), bewohner, stats.
// Ereignisse auf dem Bus: ped:talk {ped}, ped:hit {ped,v,speed,player}, ped:dodge {ped,v}, ped:bewohner {id}, ereignis:start {id}, ereignis:end {id, ok}.
import * as THREE from 'three';
import { Ped } from './peds-figur.js';
import { Verhalten } from './peds-verhalten.js';
import { Umfahren } from './peds-umfahren.js';
import { Dinge } from './peds-dinge.js';
import { Gehnetz, PLAETZE, ORTE, WETTER, betrieb, clamp, TAU, PI } from './peds-netz.js';
import { waehle } from './peds-typen.js';
import { zeile, tageszeit, aus, REMPELN, HUPE, STAUNEN, NOCHMAL, GRUSS, SPIELTIPPS, PLAUSCH } from './dialoge.js';
import { klaenge } from './peds-klang.js';
import { Bewohner } from './peds-bewohner.js';
import { Ereignisse } from './peds-ereignisse.js';
import { Gruppen } from './peds-gruppen.js';
import { Winter } from './peds-winter.js';
import { edition } from '../core/edition.js';
import { WINTERGRUSS } from './dialoge-winter.js';
const SCHREIE = ['Weg hier!', 'Kopf runter!', 'Das war kein Silvesterböller!', 'Mutti!', 'Lauf, Gisela, lauf!', 'Ich bin gar nicht da!', 'Ruft doch mal einer den Bolle!', 'Hilfe! Ein Bekloppter!', 'Ich wollt eh nach Hause!', 'Meine Bandscheibe! Egal, ich renne!'], TOTE = 14, FERN = 70;
const V = new THREE.Vector3(), V2 = new THREE.Vector3(), BL = new THREE.Vector3(), S1 = { x: 0, z: 0, r: 0 }, T = { x: 0, z: 0, y: 0, h: 0 }, HIMMEL = ['Norden', 'Nordwesten', 'Westen', 'Südwesten', 'Süden', 'Südosten', 'Osten', 'Nordosten'];

/** Dinge, an denen man stehen bleibt: Schaufenster, Bänke, Denkmäler. Raster 24 m */
class Orte {
  constructor(world) {
    this.g = new Map(); for (const p of world.pois?.() ?? []) { const r = p.r ?? 0, fx = -Math.sin(r), fz = -Math.cos(r);
      if (['shop', 'food', 'bakery', 'pharmacy', 'museum'].includes(p.k)) this.dazu({ k: 'fenster', x: p.x, z: p.z, sx: p.x + fx * 1.15, sz: p.z + fz * 1.15, h: r + PI }); else if (p.k === 'bench') this.dazu({ k: 'bank', x: p.x, z: p.z, bx: p.x + fx * .02, bz: p.z + fz * .02, sx: p.x + fx * .75, sz: p.z + fz * .75, h: r }); }
    for (const [x, z, r] of [[-29, -8, 6], [-6, -8, 6], [-97, 74, 4], [102, -55, 4], [615, 245, 5]]) for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + .4, sx = x + Math.cos(a) * r, sz = z + Math.sin(a) * r; this.dazu({ k: 'blick', x: sx, z: sz, sx, sz, h: Math.atan2(-(x - sx), -(z - sz)) }); }
  }
  key(x, z) { return Math.floor(x / 24) * 4096 + Math.floor(z / 24); }
  dazu(o) { const k = this.key(o.x, o.z); if (!this.g.has(k)) this.g.set(k, []); this.g.get(k).push(o); }
  nah(x, z, r) { const L = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of this.g.get(this.key(x + i * 24, z + j * 24)) ?? []) if (Math.abs(o.x - x) < r && Math.abs(o.z - z) < r) L.push(o); return L; }
  im(x, z, r, k) { const L = [], n = Math.ceil(r / 24); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (const o of this.g.get(this.key(x + i * 24, z + j * 24)) ?? []) if (o.k === k && (o.x - x) ** 2 + (o.z - z) ** 2 < r * r) L.push(o); return L; }
}

export default {
  id: 'peds', list: [], stats: {}, zaehler: { sprung: 0, sturz: 0, rempler: 0, geredet: 0 }, faktor: 1, zeit: 0,
  async init(ctx) {
    this.ctx = ctx; this.root = new THREE.Group(); this.root.name = 'peds'; ctx.scene.add(this.root); let s = 7919; this.rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    this.netz = new Gehnetz(ctx.world); this.orte = new Orte(ctx.world); this.dinge = new Dinge(ctx); this.dinge.vorbereiten(); this.verhalten = new Verhalten(this); this.umfahren = new Umfahren(this); this.pool = []; this.list = []; this.tote = []; this.querend = new Set(); this.sperren = new Set(); this.autos = []; this.teilchen = []; this.spielerKopf = new THREE.Vector3(); this.frischBis = 2.5; this.kandidaten = null; this.gebaut = 0; this.nass = false; this.dichteAlt = null; this.letztesGespraech = 0;
    klaenge(ctx); this.gruppen = new Gruppen(this); this.bewohner = new Bewohner(this); this.ereignisse = new Ereignisse(this); this.winter = new Winter(this); // Atem, Spuren, Schneeleute: nur in der Winteredition
    ctx.bus.on('player:teleport', () => { this.frischBis = this.zeit + 1.6; this.kandidaten = null; this.neuStreuen = true; });
    ctx.bus.on('minigame:start', () => { const m = ctx.minigames?.active?.spec?.place; this.spielSperre?.(); if (m) this.spielSperre = this.sperre({ x: m.x, z: m.z, r: 16 }); }); ctx.bus.on('minigame:end', () => { this.spielSperre?.(); this.spielSperre = null; });
    ctx.bus.on('player:land', (d) => { const p = ctx.player?.pos; if (p && (d?.speed ?? d?.fall ?? 0) > 9) this.staunen(p.x, p.z, 18); }); ctx.bus.on('vehicle:crash', (d) => { const v = d?.v; if (v?.pos && (d.force ?? 0) > 4) this.staunen(v.pos.x, v.pos.z, 20); });
    // ein einziger Ansprechpunkt, der immer beim nächsten Menschen liegt
    this.naechster = null; ctx.interact?.add({ x: 0, z: 0, r: 2.7, key: 'talk', object3d: { position: this.ansprech = new THREE.Vector3(0, -999, 0) }, enabled: () => !!this.naechster && !this.offen, label: () => this.naechster?.name ? { de: `Mit ${this.naechster.name} reden` } : { de: this.naechster?.stimmung === 'sauer' ? 'Entschuldigen' : 'Ansprechen' }, action: () => this.ansprechen(this.naechster) });
    // Vorrat an Figuren: ein paar gleich, der Rest nach und nach
    for (let i = 0; i < [8, 14, 20][ctx.quality]; i++) this.bauen(waehle(this.lage(0, 4), this.rnd));
  },

  // --- Grundlagen ---
  get max() { return Math.round([22, 36, 45][this.ctx.quality] * Math.min(1.25, this.faktor)); },
  get count() { return this.list.length; },
  setDensity(f) { this.faktor = clamp(f ?? 1, 0, 2); this.kandidaten = null; },
  lage(x, z) { const s = this.ctx.sky; return { ort: this.netz.zone(x, z), zeit: tageszeit(s?.hour ?? 14), wetter: s?.weather ?? 'clear', edition: edition.winter ? 'winter' : 'sommer' }; },
  spielerPunkt() { const p = this.ctx.player; return p?.vehicle?.pos ?? p?.pos; },
  /** Höhe von Pflaster oder Gehweg über dem Gelände */
  belag(x, z) { const r = this.ctx.roads?.height?.(x, z); return r > 0 && r < .5 ? r : 0; },
  nahAmSpieler(p, r) { const s = this.spielerPunkt(); return !!s && (s.x - p.pos.x) ** 2 + (s.z - p.pos.z) ** 2 < r * r && Math.abs(s.y - p.pos.y) < 8; },
  /** steht jemand zwischen Kamera und Spieler im Bild? */
  imBild(p) { const s = this.spielerPunkt(), { camera: k, cam } = this.ctx; if (!s || cam?.fn || cam?.photo) return false; const x = s.x - k.position.x, z = s.z - k.position.z, l = Math.hypot(x, z); if (l < 1.5 || l > 12) return false; const a = p.pos.x - k.position.x, b = p.pos.z - k.position.z, t = (a * x + b * z) / l; return t > -.6 && t < l - .5 && Math.abs(a * z - b * x) / l < .35 + .35 * Math.max(0, t) / l + p.r && Math.abs(p.pos.y - s.y) < 2.5; },
  near(x, z, r) { return this.list.filter((p) => !p.figur.flach && (p.pos.x - x) ** 2 + (p.pos.z - z) ** 2 < r * r); },
  nearest(x, z, r = 1e9, filter) { let b = null, m = r * r; for (const p of this.list) { const d = (p.pos.x - x) ** 2 + (p.pos.z - z) ** 2; if (d < m && !p.figur.flach && (!filter || filter(p))) { m = d; b = p; } } return b; },
  /** Bereich freihalten (Minispiele, Szenen); gibt aufheben() zurück */
  sperre(o) { this.sperren.add(o); for (const p of this.list) if (!p.fremd && (p.pos.x - o.x) ** 2 + (p.pos.z - o.z) ** 2 < o.r * o.r) this.entlassen(p); this.kandidaten = null; return () => this.sperren.delete(o); },
  gesperrt(x, z) { for (const o of this.sperren) if ((x - o.x) ** 2 + (z - o.z) ** 2 < o.r * o.r) return true; return false; },
  ton(n, p, vol = .6, rate = 1) { return this.ctx.audio?.play?.(n, { pos: { x: p.pos.x, y: p.pos.y + 1.3, z: p.pos.z }, vol, rate }); },
  /** Angesprochene reden mit der großen Stimme, alle anderen murmeln nur nebenbei */
  stimme(p, text) { if (!this.nahAmSpieler(p, 24)) return; if (p.zustand === 'reden' && this.ctx.audio?.voice) { this.ctx.audio.voice({ seed: p.figur.seed ?? 5, female: p.weiblich, age: p.alter }, text, { pos: { x: p.pos.x, y: p.pos.y + 1.5, z: p.pos.z }, vol: .9 }); return; } this.ctx.audio?.play?.('peds-stimme', { pos: { x: p.pos.x, y: p.pos.y + 1.5, z: p.pos.z }, vol: .34, rate: p.stimme, silben: clamp(Math.round(text.length / 7), 1, 9), frage: /\?/.test(text), laut: /!/.test(text) }); },
  staub(pos, n, g = 1) { for (let i = 0; i < n && this.teilchen.length < 88; i++) { const a = this.rnd() * TAU, v = .6 + this.rnd() * 1.4; this.teilchen.push({ k: 'staub', x: pos.x, y: pos.y + .1, z: pos.z, vx: Math.cos(a) * v, vy: .5 + this.rnd(), vz: Math.sin(a) * v, t: 0, d: .5 + this.rnd() * .3, s: (.5 + this.rnd() * .6) * g, g: 0 }); } },
  /** kleine Freuden: 'note', 'herz', 'melonenstueck', 'stern' */
  wirbel(k, pos, n, farbe, o = {}) { for (let i = 0; i < n; i++) { const a = this.rnd() * TAU, v = (o.v ?? 1) * (.4 + this.rnd()); this.teilchen.push({ k, x: pos.x, y: pos.y + (o.h ?? 1), z: pos.z, vx: Math.cos(a) * v, vy: (o.vy ?? 1.6) * (.6 + this.rnd() * .6), vz: Math.sin(a) * v, t: 0, d: (o.d ?? 1.4) * (.8 + this.rnd() * .4), s: (o.s ?? 1) * (.7 + this.rnd() * .5), g: o.g ?? .6, farbe: Array.isArray(farbe) ? farbe[this.rnd() * farbe.length | 0] : farbe, dreh: this.rnd() * 9 - 4.5, boden: o.boden }); } },

  // --- Vorrat ---
  bauen(typ, opt) { const p = new Ped(this, typ, this.rnd, opt); this.gebaut++; if (!opt?.extra) this.pool.push(p); return p; },
  holen(typ) { let b = null; for (const p of this.pool) if (!p.aktiv && !p.reserviert) { if (p.typ === typ) { b = p; break; } b ??= p; } if (b?.typ === typ) return b; if (this.pool.length < this.max + 4 + this.tote.length && !this.gebautJetzt) { this.gebautJetzt = true; return this.bauen(typ); } return b; },
  entlassen(p) { this.verhalten.freigeben(p); const i = this.list.indexOf(p); if (i >= 0) { this.list[i] = this.list[this.list.length - 1]; this.list.pop(); } p.fuehrer = null; p.partner = null; p.gruppe = null; p.stimmung = null; p.weg(); if (this.naechster === p) this.naechster = null; if (p.extra) { p.entsorgen(); } },
  /** eigene Figur für Ereignisse/Bewohner: { typ?, outfit?, name?, x, z, h, anim? }; Zustand 'fremd', gehorcht p.auftrag. Freigeben mit los(p). */
  akteur(o) { const p = this.bauen(o.typ ?? 'akteur', { ...o, extra: true, dinge: o.dinge ?? {} }); p.extra = true; p.fremd = true; p.start(o.x, o.z, o.h ?? 0, o.y); p.fremd = true; p.zustand = 'fremd'; if (o.anim) p.spiel(o.anim, o.animo); this.list.push(p); return p; },
  /** Akteur geht als normaler Passant seiner Wege und verschwindet, wenn keiner hinschaut */
  los(p) { if (!p.aktiv) return; p.fremd = false; p.fest = false; p.auftrag = null; p.fort = true; p.hochschirm = false; this.verhalten.zurueck(p); },

  // --- Auffüllen ---
  sicht(x, y, z) { // 0 = im Bild und frei, 1 = verdeckt oder außerhalb
    const c = this.ctx.camera; V.set(x, y, z); const d = V.distanceTo(c.position); if (d > 125) return 1; V2.copy(V).project(c); if (V2.z > 1 || Math.abs(V2.x) > 1.12 || Math.abs(V2.y) > 1.25) return 1; if (d < 14) return 0; V.sub(c.position).normalize(); const r = this.ctx.world.raycast(c.position, V, d - .6); return r && r.dist < d - .8 ? 1 : 0;
  },
  sammeln(sx, sz, R) {
    const L = [], K = [...this.netz.kanten(sx, sz, R)], ort = this.netz.zone(sx, sz), wohnt = ['siedlung', 'piesteritz', 'hafen'].includes(ort) || ort === 'land' && K.reduce((a, e) => a + (e.sw && (e.c === 3 || e.c === 2) ? e.len : 0), 0) > 120; let sum = 0, menge = 0; for (const e of K) { const m = this.netz.dichte(e), x = (e.p[0] + e.p[e.p.length - 2]) / 2, z = (e.p[1] + e.p[e.p.length - 1]) / 2, d = Math.hypot(x - sx, z - sz); if (d > R + e.len / 2) continue; const n = m * Math.min(e.len, 160), g = n * (d > R ? .4 : d < R * .5 ? wohnt ? 2.6 : 1.7 : 1); L.push({ e, g }); sum += g; menge += n * (d > R ? .4 : d < R * .5 ? 1.7 : 1); }
    for (const b of PLAETZE) { const d = Math.hypot(b.x - sx, b.z - sz); if (d < R + 20) { L.push({ b, g: b.n }); sum += b.n; menge += b.n; } } for (const o of this.orte.im(sx, sz, R, 'bank')) { const g = .3; L.push({ o, g }); sum += g; menge += g; } return { L, sum, menge: wohnt && L.length > 2 ? Math.max(menge, 14) : menge, x: sx, z: sz, R }; // wo gewohnt wird, ist tags immer jemand auf der Straße
  },
  auffuellen(dt) {
    const s = this.spielerPunkt(); if (!s) return; const sky = this.ctx.sky, tempo = this.ctx.player?.vehicle ? Math.abs(this.ctx.player.vehicle.speed ?? 0) : 0, R = clamp(74 + tempo * 3, 74, 135); this.R = R; const frisch = this.zeit < this.frischBis;
    if (!this.kandidaten || this.zeit > this.kandidaten.bis || Math.hypot(s.x - this.kandidaten.x, s.z - this.kandidaten.z) > 22) { this.kandidaten = this.sammeln(s.x, s.z, R); this.kandidaten.bis = this.zeit + 6; }
    const k = this.kandidaten, will = Math.min(this.max, k.menge * betrieb(sky?.hour ?? 14, edition.winter) * (edition.winter ? Math.max(.9, WETTER[sky?.weather] ?? 1) : WETTER[sky?.weather] ?? 1) * this.faktor); let ist = 0; for (const p of this.list) if (!p.fremd) ist++; this.stats = { will: Math.round(will), ist, gesamt: this.list.length, vorrat: this.pool.length };
    if (this.neuStreuen) { this.neuStreuen = false; for (const p of [...this.list]) if (!p.fremd && Math.hypot(p.pos.x - s.x, p.pos.z - s.z) > R + 12) this.entlassen(p); }
    if (ist < Math.round(will)) for (let i = frisch ? 7 : 2; i > 0 && ist < will; i--) if (this.erscheinen(k, s, frisch)) ist++;
    // abräumen: zu weit weg oder zu viele, nie vor den Augen des Spielers
    if (this.ctx.time.frame % 6 === 0) for (let i = this.list.length - 1; i >= 0; i--) { const p = this.list[i]; if (p.fremd) continue; const d = Math.hypot(p.pos.x - s.x, p.pos.z - s.z); if (d > R + 34 || (d > R * .7 && p.fort || p.fort && d > 26 || ist > will + 3 && d > 30 || d > R + 14) && this.sicht(p.pos.x, p.pos.y + 1, p.pos.z)) { if (p.gruppe && !p.fort) continue; this.entlassen(p); ist--; } }
  },
  erscheinen(k, s, frisch) {
    let r = this.rnd() * k.sum, c = null; for (const q of k.L) if ((r -= q.g) <= 0) { c = q; break; } if (!c) return false; const { netz, rnd, ctx } = this; let x, z, h = rnd() * TAU, dir = rnd() < .5 ? 1 : -1, off = 0, sk = 0, y;
    if (c.e) { sk = rnd() * c.e.len; off = netz.versatz(c.e, dir, rnd); netz.punkt(c.e, sk, off, T); x = T.x; z = T.z; y = T.y; h = T.h + (dir > 0 ? 0 : PI); } else if (c.b) { const q = this.verhalten.platzPunkt(c.b); x = q.x; z = q.z; } else { if (c.o.besetzt?.aktiv || this.nass) return false; x = c.o.sx; z = c.o.sz; }
    const d = Math.hypot(x - s.x, z - s.z); if (d > k.R || d < (frisch ? 5 : 16) || this.gesperrt(x, z)) return false; for (const p of this.list) if ((p.pos.x - x) ** 2 + (p.pos.z - z) ** 2 < 1.6) return false;
    const w = ctx.world, g = w.ground(x, z, y != null ? y + .5 : w.height(x, z) + 1.2, .6); if (g.kind === 'building' || w.waterDepth(x, z) > .1 && g.kind !== 'bridge') return false; const q = w.collideCircle(x, z, .32, g.y, 1.6, .45); if (Math.hypot(q.x - x, q.z - z) > .9 || !c.o && this.kram(q.x, q.z, .3, g.y)) return false; x = q.x; z = q.z; if (!frisch && !this.sicht(x, g.y + 1.1, z)) return false;
    const L = this.lage(x, z), typ = c.o ? (rnd() < .5 ? 'opa' : rnd() < .5 ? 'oma' : 'alltag') : waehle(L, rnd), p = this.holen(typ); if (!p) return false; if (c.o && (p.dinge.rad || p.dinge.kinderwagen || p.dinge.paket || p.dinge.baum || p.dinge.schlitten)) return false; p.start(x, z, h, g.y + .4); p.eile = this.nass && rnd() < .6; this.schirmen(p); this.list.push(p); p.pause = 1 + rnd() * 5;
    if (c.e) { this.verhalten.aufKante(p, c.e, sk, dir, off); const v = p.tempo; p.vx = -Math.sin(h) * v; p.vz = -Math.cos(h) * v; if (!p.T.allein && rnd() < .36) this.begleiter(p); if (p.partner && !p.dinge.hund && p.partner.typ !== 'kind' && p.typ !== 'kind' && !this.nass && (c.e.c === 5 || c.e.c === 4 || c.e.c >= 8 || c.e.c === 3 || c.e.c === 2 && c.e.sw) && rnd() < .42) { const q = p.partner; q.fuehrer = null; p.partner = null; this.verhalten.plausch(p, q, 18 + rnd() * 50); } } else if (c.b) { p.platz = c.b; p.kante = null; p.ziel = this.verhalten.platzPunkt(c.b); if (rnd() < .35) this.verhalten.beginne(p, rnd() < .5 ? 'handy' : 'gucken', 4 + rnd() * 10); } else { c.o.besetzt = p; this.verhalten.setzen(p, c.o); p.t = rnd() * 10; } return true;
  },
  /** Paare: Erwachsene nebeneinander, oder ein Kind an der Seite */
  begleiter(p) { const typ = p.typ === 'kind' ? (this.rnd() < .5 ? 'alltag' : 'kind') : this.rnd() < .22 && p.alter > 24 ? 'kind' : p.typ, q = this.holen(typ); if (!q || q === p || q.T.allein && q.typ !== typ || this.list.length >= this.max) return; const s = this.rnd() < .5 ? 1 : -1; q.start(p.pos.x + Math.cos(p.h) * s * .7, p.pos.z - Math.sin(p.h) * s * .7, p.h, p.pos.y + .4); q.fuehrer = p; q.reihe = { q: s * (q.typ === 'kind' ? .55 : .72), v: q.typ === 'kind' ? .15 : 0 }; p.partner = q; q.tempo = p.tempo; this.schirmen(q); this.list.push(q); q.schwatz = 3 + this.rnd() * 8; },
  schirmen(p) { const w = this.ctx.sky?.weather, n = w === 'rain' || w === 'storm'; p.schirm = n && p.typ !== 'regen' && p.typ !== 'arbeiter' && !p.dinge.rad && !p.dinge.kinderwagen && !p.dinge.paket && !p.dinge.hund && p.art !== 'sport' && (w === 'rain' ? p.seedS ??= this.rnd() : 1) > (w === 'storm' ? .75 : .22); if (['geh', 'warte', 'quer', 'aus'].includes(p.zustand)) p.stille(); },

  // --- Gefahr, Rücksicht ---
  /** bewegte Fahrzeuge in der Nähe einmal je Bild vorbereiten */
  fahrzeuge(s) {
    let n = 0; const add = (v) => { const P = v.pos ?? v; if (!P || (P.x - s.x) ** 2 + (P.z - s.z) ** 2 > 19600) return; const sp = v.vel ? Math.hypot(v.vel.x, v.vel.z) : Math.abs(v.speed ?? v.v ?? 0); if (['plane', 'heli', 'boat'].includes(v.kind) && P.y - this.ctx.world.height(P.x, P.z) > 3) return; const a = this.autos[n] ??= {}; n++; const h = v.heading ?? v.h ?? 0, vor = (v.speed ?? 1) >= 0 ? 1 : -1; if (sp > 1 && v.vel) { a.fx = v.vel.x / sp; a.fz = v.vel.z / sp; } else { a.fx = -Math.sin(h) * vor; a.fz = -Math.cos(h) * vor; } a.x = P.x; a.y = P.y; a.z = P.z; a.v = sp; a.w = v.dims?.w ?? v.w ?? 1.8; a.l = v.dims?.l ?? v.l ?? 4.3; a.v0 = v; a.spieler = v.driver === 'player'; a.r2 = (a.l / 2 + 3 + sp * 2.7) ** 2; a.hupt = !!v.controls?.horn; (a.kopf ??= new THREE.Vector3()).set(P.x, P.y + 1.2, P.z); };
    for (const v of this.ctx.vehicles?.list ?? []) add(v); const tr = this.ctx.traffic, L = tr?.cars ?? tr?.list; if (Array.isArray(L) && L !== this.ctx.vehicles?.list) for (const c of L) if (!c.vehicle) add(c); this.autos.length = n;
  },
  /** Loses ohne Kollision (Stuhl, Tisch, Schirm) am Punkt (x,z) mit Radius r? */
  kram(x, z, r, y) { let b = null; this.ctx.furniture?.nahe?.(x, z, r + .5, (a, c, q, h, hoch) => { if (hoch > .3 && Math.abs(h - y) < 1.2 && (a - x) ** 2 + (c - z) ** 2 < (q + r) ** 2) { b ??= S1; b.x = a; b.z = c; b.r = q; } }); return b; },
  /** Was steht auf den nächsten 2,4 m im Weg? Ergibt einen seitlichen Schub (p.sx, p.sz), alle paar Bilder neu. Geländer und lange Zäune: am nahen Ende vorbei, sonst gleitet man daran entlang. */
  voraus(p) {
    p.sx = p.sz = 0; const v = Math.hypot(p.vx, p.vz); if (v < .25 || p.sitz || p.fest || p.luft || !['geh', 'quer', 'hin', 'fremd', 'flieht'].includes(p.zustand)) return; const fx = p.vx / v, fz = p.vz / v, x = p.pos.x, z = p.pos.z, y = p.pos.y, w = this.ctx.world, Z = p.zustand === 'hin' ? { x: p.ort?.sx ?? 1e9, z: p.ort?.sz ?? 1e9 } : p.auftrag ?? (p.platz ? p.ziel : null); let a = 0;
    const kreis = (cx, cz, R) => { if (Z && Math.hypot(cx - Z.x, cz - Z.z) < R + .5) return; const dx = cx - x, dz = cz - z, t = dx * fx + dz * fz; if (t < -.15 || t > 2.4 + R) return; const q = dz * fx - dx * fz, eng = R + p.r + .14 - Math.abs(q); if (eng > 0) a += (q >= 0 ? -1 : 1) * Math.min(2.4, .5 + eng * 2) * (1 - Math.max(0, t - R) / 3); };
    for (const q of this.tote) if (Math.abs(q.mx - x) < 4 && Math.abs(q.mz - z) < 4 && Math.abs(q.pos.y - y) < 1.5) kreis(q.mx, q.mz, .75); // um Liegende herum
    for (const q of this.ctx.schanzen?.steine ?? []) if (Math.abs(q.x - x) < 6 && Math.abs(q.z - z) < 6 && Math.abs(q.y - y) < 2) kreis(q.x, q.z, q.r + .3); // selbst gebaute Schanzen (story/schanzen.js)
    this.ctx.furniture?.nahe?.(x + fx * 1.2, z + fz * 1.2, 1.9, (cx, cz, R, h, hoch) => { if (hoch > .3 && Math.abs(h - y) < 1.2) kreis(cx, cz, R); });
    for (const c of w.near(x + fx * 1.2, z + fz * 1.2, 1.5)) { if (c.ghost || c.kind !== 'furniture' && c.kind !== 'fence' && c.kind !== 'bach' || c.y1 < y + .45 || c.y0 > y + 1.6) continue; if (c.type === 'circle') { kreis(c.x, c.z, c.r); continue; }
      if (Math.max(c.w, c.d) < 3.4) { kreis(c.x, c.z, Math.hypot(c.w, c.d) * .42); continue; }
      const C = Math.cos(c.rot), D = Math.sin(c.rot), dx = c.x - x, dz = c.z - z, u = dx * C - dz * D, n = dx * D + dz * C, fu = fx * C - fz * D, fn = fx * D + fz * C; if (Math.abs(fn) < .25) continue; const t = n / fn; if (t < -.1 || t > 2.6) continue; const s = fu * t - u, H = c.w / 2 + p.r; if (Math.abs(s) > H || H - Math.abs(s) > 3) continue; const g = s >= 0 ? 1 : -1; a += (g * C * -fz + g * -D * fx) >= 0 ? 1.8 : -1.8; }
    a = clamp(a, -2.4, 2.4); p.sx = -fz * a; p.sz = fx * a;
  },
  /** kommt in den nächsten t Sekunden etwas an (x,z) vorbei? */
  autoKommt(x, z, breite, t, streng = 1) { for (const a of this.autos) { if (a.v < .6) continue; const dx = x - a.x, dz = z - a.z, f = dx * a.fx + dz * a.fz, q = Math.abs(dx * a.fz - dz * a.fx); if (f > -a.l / 2 - .8 && f < a.l / 2 + a.v * t * streng + 2 && q < breite / 2 + a.w / 2 + .6) return true; } return false; },
  ausweichen(dt) {
    const L = this.list, n = L.length, pl = this.ctx.player, zuFuss = pl && !pl.vehicle && pl.mode !== 'free' ? pl.pos : null, pv = pl?.vel ? Math.hypot(pl.vel.x, pl.vel.z) : 0;
    const f6 = this.ctx.time.frame; for (let i = 0; i < n; i++) { const p = L[i]; if ((f6 + i) % 6 === 0) this.voraus(p); p.ax = p.sx ?? 0; p.az = p.sz ?? 0; }
    for (let i = 0; i < n; i++) { const p = L[i], bp = p.sitz || p.fest || p.luft || p.zustand === 'liegt';
      for (let j = i + 1; j < n; j++) { const q = L[j], dx = q.pos.x - p.pos.x, dz = q.pos.z - p.pos.z; if (dx > 3 || dx < -3 || dz > 3 || dz < -3 || Math.abs(q.pos.y - p.pos.y) > 2) continue; const d = Math.hypot(dx, dz) || .01, nah = (p.fuehrer === q || q.fuehrer === p || p.gegen === q) ? .5 : .8, bq = q.sitz || q.fest || q.luft || q.zustand === 'liegt'; let fx = 0, fz = 0;
        if (d < nah) { const k = (nah - d) * 3.4; fx = -dx / d * k; fz = -dz / d * k; } // Abstand
        if (p.fuehrer !== q && q.fuehrer !== p) { const rx = q.vx - p.vx, rz = q.vz - p.vz, rr = rx * rx + rz * rz; if (rr > .2) { const t = -(dx * rx + dz * rz) / rr; if (t > 0 && t < 1.9) { const cx = dx + rx * t, cz = dz + rz * t, m = Math.hypot(cx, cz); if (m < .85) { const s = (-(rz) * dx + rx * dz) >= 0 ? 1 : -1, l = Math.sqrt(rr), k = (1 - t / 1.9) * 1.5; fx += -rz / l * s * -k; fz += rx / l * s * -k; } } } } // vorausschauend aneinander vorbei
        if (!bp) { p.ax += fx; p.az += fz; } if (!bq) { q.ax -= fx; q.az -= fz; } }
      if (zuFuss && !bp) { const dx = zuFuss.x - p.pos.x, dz = zuFuss.z - p.pos.z, d = Math.hypot(dx, dz) || .01; if (d < 3 && Math.abs(zuFuss.y - p.pos.y) < 1.6) { const o = .62 - d; if (o > 0) { p.pos.x -= dx / d * o; p.pos.z -= dz / d * o; if (pv > 3.6 && p.gemieden <= 0 && !p.fremd) this.rempeln(p, dx / d, dz / d, pv); else if (pv > .6 && p.gemieden <= 0 && !p.fremd && p.zustand !== 'reden') { p.gemieden = 5; if (this.rnd() < .5) p.sage(aus(REMPELN)); } } else if (p.zustand === 'geh' || p.zustand === 'quer') { const k = (1 - d / 3) * 1.3, v = dx * p.vx + dz * p.vz; if (v > 0) { const s = dx * p.vz - dz * p.vx > 0 ? 1 : -1; p.ax += dz / d * -s * -k; p.az += -dx / d * -s * -k; } if (d < 2.8 && p.guck == null) { p.guck = 1.4; p.blick(this.spielerKopf); if (this.zeit > (this.grussAb ?? 0) && p.sagt <= 0 && this.rnd() < .22) { this.grussAb = this.zeit + 7 + this.rnd() * 9; p.sage(aus(edition.winter && this.rnd() < .45 ? WINTERGRUSS : this.nass ? GRUSS.regen : GRUSS[tageszeit(this.ctx.sky?.hour ?? 14)] ?? GRUSS.tag), 1.8); if (this.rnd() < .4) p.spiel('nod', { once: true }); } } } } }
      p.gemieden -= dt; if (p.guck != null && (p.guck -= dt) < -4) p.guck = null; else if (p.guck != null && p.guck < 0 && p.guck + dt >= 0 && p.zustand !== 'reden') p.blick(null); }
  },
  rempeln(p, nx, nz, v) { p.gemieden = 4; this.zaehler.rempler++; this.verhalten.freigeben(p); p.vx = -nx * 2.6; p.vz = -nz * 2.6; p.zustand = 'schimpf'; p.t = 0; p.dauer = 2; p.stimmung = 'sauer'; p.spiel('stumble', { once: true }); p.sage(aus(REMPELN), 2.4); this.ton('thud', p, .35, 1.4); this.ctx.bus.emit('ped:rempler', { ped: p, v }); },
  /** alle im Umkreis erschrecken/weglaufen lassen */
  schreck(x, z, r, text) { let n = 0; for (const p of this.near(x, z, r)) if (!p.fest && !p.luft) { const d = Math.hypot(p.pos.x - x, p.pos.z - z) || 1; this.verhalten.springen(p, (p.pos.x - x) / d, (p.pos.z - z) / d, 1.6, { w: 1, fx: 0, fz: 0, spieler: false, v0: null }); if (text && !n++) p.sage(text); } },
  /** Kinder und wer ein Kleinkind schiebt oder zieht trifft man nicht, auf dem Schulgelände niemanden. Wer eine Rolle im Spiel hat, fällt nach anderen Regeln: player/waffe-statisten.js */
  schule(x, z) { return (x - 950) ** 2 + (z + 1117) ** 2 < 130 * 130; },
  treffbar(p) { return p.aktiv && !this.schule(p.pos.x, p.pos.z) && !p.tot && !p.fremd && !p.extra && !p.bewohner && !p.beiTalk && !p.offen && p.typ !== 'kind' && p.alter >= 16 && !p.dinge.kinderwagen && !p.dinge.schlitten; },
  /** ein Kind an der Hand? Den überfährt und beraubt man nicht */
  mitKind(p) { return p.fuehrer?.typ === 'kind' || this.list.some((q) => q.fuehrer === p && q.typ === 'kind'); },
  /** getroffen (Stoß in Richtung fx, fz): fällt um und bleibt liegen. Raus aus list, damit ihn niemand mehr anspricht, auffüllt oder umkurvt; tot() zeichnet ihn weiter, aufraeumen() holt ihn in den Vorrat zurück */
  faellt(p, fx, fz, stoss) {
    if (!this.treffbar(p)) return false; const o = p.sitz && p.ort; this.verhalten.freigeben(p); if (o) { p.pos.x = o.sx; p.pos.z = o.sz; } for (const q of this.list) { if (q.fuehrer === p) q.fuehrer = null; if (q.partner === p) q.partner = null; } const i = this.list.indexOf(p); if (i >= 0) { this.list[i] = this.list[this.list.length - 1]; this.list.pop(); } if (this.naechster === p) this.naechster = null; if (this.schnack && (this.schnack.p === p || this.schnack.f === p)) this.schnack = null;
    Object.assign(p, { tot: true, fuehrer: null, partner: null, gruppe: null, auftrag: null, platz: null, via: null, stimmung: null, luft: false, vy: 0, ax: 0, az: 0, sterne: 0, tiltX: 0, tiltZ: 0, hoch: 0, mx: p.pos.x, mz: p.pos.z, liegen: { t: 0, ruht: false, lauf: 0, rest: 0, da: [], hund: p.dinge.hund ?? null } }); p.blick(null); p.stumm(); this.tote.push(p); if (stoss) this.umfahren.los(p, stoss); else this.verhalten.getroffen(p, fx, fz); return true;
  },
  /** Liegende: fallen, ablegen, was sie in der Hand hatten, dann reglos. Kostet danach fast nichts mehr */
  tot(p, dt) {
    const L = p.liegen, c = this.ctx.camera.position, D = this.dinge, d = Math.hypot(p.pos.x - c.x, p.pos.z - c.z); L.t += dt; if (L.flug) this.umfahren.fliegen(p, dt); else if (!L.ruht) this.verhalten.liegenBleiben(p, dt); else if ((L.rest += dt) > .25 && d < 60) { p.figur.update?.(.01); L.rest = 0; }
    const vis = d < 130; if (p.o3.visible !== vis) p.o3.visible = vis; const sch = d < 30; if (p.schatten !== sch) { p.schatten = sch; for (const m of p.meshes) m.castShadow = sch; } if (d < 42) D.fleck(p.mx, p.pos.y, p.mz, p.h, .46, 1, Math.abs(p.pos.y - this.ctx.world.height(p.mx, p.mz)) < .3 ? this.ctx.world.normal(p.mx, p.mz, V2) : null);
    if (d < 80) for (const q of L.da) D.frei(...q); const h = L.hund; if (h && L.t < 9) { const v = 5.2; h.h = Math.atan2(-L.hx, -L.hz); h.x += L.hx * v * dt; h.z += L.hz * v * dt; h.f += v * dt * 7.5 / h.s; h.y = this.ctx.world.ground(h.x, h.z, (h.y || p.pos.y) + .4, .7).y; D.hund(h.x, h.y, h.z, h.h, h.f, 1, h, this.zeit, false); } // der Hund läuft nach Hause
  },
  /** erst wenn der Spieler weit weg ist und nicht hinsieht; über TOTE hinaus der älteste, sobald er außer Sicht ist */
  aufraeumen(s) { for (let i = 0; i < this.tote.length; i++) { const p = this.tote[i], viel = this.tote.length > TOTE && i === 0; if (!viel && Math.hypot(p.pos.x - s.x, p.pos.z - s.z) < (p.liegen.weit ?? FERN) || p.liegen.t < 2 || !this.sicht(p.pos.x, p.pos.y + .5, p.pos.z)) continue; this.tote.splice(i--, 1); p.tot = false; p.liegen = null; p.tiltX = 0; p.weg(); } },
  /** Schuss gefallen: Alle ohne Rolle rennen weg (die mit Rolle duckt waffe.js). Höchstens zwei rufen etwas */
  alarm(x, z, r = 25) { let n = this.zeit < (this.schreiAb ?? 0) ? 2 : 0; for (const p of this.near(x, z, r)) { if (p.fest || p.luft || p.offen || p.fremd || p.extra || p.bewohner || p.beiTalk || p.zustand === 'liegt' || p.zustand === 'flug') continue; const neu = p.zustand !== 'flieht'; this.verhalten.fliehen(p, x, z); if (neu && n < 2 && this.nahAmSpieler(p, 22) && !this.sicht(p.pos.x, p.pos.y + 1.4, p.pos.z)) { n++; this.schreiAb = this.zeit + 3.5; p.sage(aus(SCHREIE), 1.9); } } },
  staunen(x, z, r) { let n = 0; for (const p of this.near(x, z, r)) { if (p.fremd || p.luft || !['geh', 'steh'].includes(p.zustand)) continue; p.richte(x, z); if (p.zustand === 'geh') { this.verhalten.beginne(p, 'gucken', 2.4 + this.rnd() * 1.5); p.richte(x, z); } if (n++ < 2) p.sage(aus(STAUNEN)); } },

  // --- Reden ---
  ansprechen(p) {
    if (!p || this.offen) return; const { player } = this.ctx; this.zaehler.geredet++; this.letztesGespraech = this.zeit; player.person?.play?.('wave', { once: true }); if (player.object3d) { player.heading = Math.atan2(-(p.pos.x - player.pos.x), -(p.pos.z - player.pos.z)); }
    if (p.bewohner) return this.bewohner.gespraech(p); if (p.beiTalk) return p.beiTalk(p);
    const sauer = p.stimmung === 'sauer'; if (p.zustand !== 'reden') { if (p.zustand === 'fremd') p.danach = 'fremd'; p.partnerStand = p.zustand; if (!p.sitz) this.verhalten.freigeben(p); p.zustand = 'reden'; } p.t = 0; this.ctx.bus.emit('ped:talk', { ped: p }); p.angesprochen++;
    if (sauer) { p.stimmung = null; const t = aus(['Na gut. Vergeben. Ganz ohne Zettel.', 'Entschuldigung angenommen. Aber ich guck dich noch eine Weile streng an.', 'Schon gut. Luther hätte jetzt was Gröberes gesagt.', 'Schwamm drüber. Aber geh mal zum Optiker.'], this.rnd); p.spiel('nod', { once: true }); p.sage(t); p.dauer = 3; return; }
    if (p.angesprochen > 2) { p.sage(aus(NOCHMAL)); p.spiel('shrug', { once: true }); p.dauer = 2.6; return; }
    const L = this.lage(p.pos.x, p.pos.z); L.typ = p.art; const tipp = this.ctx.map?.setRoute && this.rnd() < .2 ? this.spieltipp(p) : null, z = tipp ?? zeile(L, this.rnd); if (!p.sitz && !p.dinge.rad && !p.beladen) p.spiel('talk', {}); p.sage(z.de, 2.2 + z.de.length * .06); p.dauer = 2.6 + z.de.length * .06; if (z.tipp) this.anbieten(p, z.tipp);
  },
  /** Ziel eines Tipps auflösen -> {x, z, label} | null */
  zielVon(t) { if (!t) return null; if (t.x != null) return t; if (t.ort) { const o = ORTE[t.ort]; return o && { x: o.x, z: o.z, label: o.name }; } const s = this.ctx.minigames?.byId?.[t.spiel]; return s?.place ? { x: s.place.x, z: s.place.z, label: s.name?.de ?? t.spiel } : null; },
  spieltipp(p) { const L = (this.ctx.minigames?.list ?? []).filter((s) => s.place && this.ctx.minigames.best(s.id) == null && Math.hypot(s.place.x - p.pos.x, s.place.z - p.pos.z) < 1100 && Math.hypot(s.place.x - p.pos.x, s.place.z - p.pos.z) > 25); if (!L.length) return null; const s = L[this.rnd() * L.length | 0]; return { de: aus(SPIELTIPPS).replace('{name}', s.name.de).replace('{weg}', this.weg(p.pos, s.place)), tipp: { spiel: s.id } }; },
  weg(a, b) { const d = Math.hypot(b.x - a.x, b.z - a.z), h = Math.atan2(-(b.x - a.x), -(b.z - a.z)), i = Math.round(((h + TAU) % TAU) / (PI / 4)) % 8; return `${d > 950 ? (d / 1000).toFixed(1).replace('.', ',') + ' Kilometer' : Math.max(50, Math.round(d / 50) * 50) + ' Meter'} Richtung ${HIMMEL[i]}`; },
  /** Hinweis: Weg auf der Karte zeigen? */
  async anbieten(p, tipp) { const o = this.zielVon(tipp); if (!o || Math.hypot(o.x - p.pos.x, o.z - p.pos.z) < 30) return; this.offen = p.offen = true; const w = Math.min(2600, 900 + (p.sagt ?? 1) * 350); await new Promise((r) => setTimeout(r, w)); if (!p.aktiv || !this.nahAmSpieler(p, 7) || this.ctx.ui?.isOpen?.()) { this.offen = p.offen = false; return; }
    this.ctx.player.lock?.('peds'); try { const i = await this.ctx.ui.dialog({ name: p.name ?? this.anrede(p), text: `${o.label}: ${this.weg(this.ctx.player.pos, o)}.`, options: ['Zeig’s mir auf der Karte', 'Ein andermal'] }); if (i === 0) { this.ctx.map.setRoute(o.x, o.z, { label: o.label }); this.ctx.ui.toast(`Auf der Karte: ${o.label}`); this.ctx.audio?.play?.('chime', { vol: .5 }); p.sage?.('Viel Spaß!'); } } finally { this.ctx.player.unlock?.('peds'); this.offen = p.offen = false; p.t = 0; p.dauer = 1.6; } },
  anrede(p) { return { oma: 'Ältere Dame', opa: 'Älterer Herr', kind: 'Kind', tourist: 'Touristin', student: p.weiblich ? 'Studentin' : 'Student', sport: p.weiblich ? 'Joggerin' : 'Jogger', arbeiter: 'Bauarbeiter', anzug: p.weiblich ? 'Dame im Anzug' : 'Herr im Anzug', lieferung: 'Paketbote', moench: 'Mönch (Kostüm)', guide: 'Stadtführer', hund: 'Hundebesitzer', kinderwagen: p.weiblich ? 'Mutter' : 'Vater', rad: 'Radfahrer' }[p.art === 'tourist' && !p.weiblich ? 'x' : p.art] ?? (p.art === 'tourist' ? 'Tourist' : p.weiblich ? 'Passantin' : 'Passant'); },

  // --- Ablauf ---
  update(dt, ctx) {
    this.zeit += dt; this.gebautJetzt = false; const s = this.spielerPunkt(); if (!s) return; const P = ctx.player; if (P.vehicle) this.spielerKopf.set(s.x, s.y + 1.1, s.z); else this.spielerKopf.set(s.x, s.y + 1.6, s.z);
    const w = ctx.sky?.weather, nass = w === 'rain' || w === 'storm'; if (nass !== this.nass || w !== this.wetterAlt) { this.nass = nass; this.wetterAlt = w; for (const p of this.list) { this.schirmen(p); p.eile = nass && this.rnd() < .6; } }
    if (this.pool.length < Math.min(this.max, (this.stats.will ?? 20) + 4) + this.tote.length && ctx.time.frame % 5 === 0) { this.gebautJetzt = true; this.bauen(waehle(this.lage(s.x, s.z), this.rnd)); }
    this.fahrzeuge(s); this.umfahren.update(); this.auffuellen(dt); this.gruppen.update(dt, s); this.bewohner.update(dt, s); this.ausweichen(dt); this.hupen(s);
    const D = this.dinge, cam = ctx.camera, blick = cam.getWorldDirection(BL); D.anfang(); let best = null, bd = 2.3;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i]; if (!p) continue; if (p.figur.flach) { p.vx = p.vz = p.v = 0; p.figur.update?.(dt); continue; } /* mit Rolle, erschossen: liegt */ const dx = p.pos.x - cam.position.x, dz = p.pos.z - cam.position.z, dc = Math.hypot(dx, dz), sicht = dc < 26 ? 0 : dc < 50 ? 1 : dc < 85 ? 2 : 3; this.verhalten.gefahr(p, this.autos, dt); if (p.tot) continue; /* eben umgefahren */ this.verhalten.lauf(p, dt, sicht); if (p.fuehrer && p.schwatz != null) this.schwatzen(p, dt); p.schritt(dt, sicht < 1 || p.luft || (p.takt + i) % (sicht + 1) === 0);
      const vis = dc < 130; if (p.o3.visible !== vis) p.o3.visible = vis; const sch = dc < 14 || dc < 38 && dx * blick.x + dz * blick.z > -2 && !ctx.sicht?.verdeckt(p.pos.x - 3, p.pos.y, p.pos.z - 3, p.pos.x + 3, p.pos.y + 2, p.pos.z + 3); if (p.schatten !== sch) { p.schatten = sch; for (const m of p.meshes) m.castShadow = sch; } p.zeichnen(dt, sicht); if (dc < 42) this.erden(p); if (p.sterne) this.sternchen(p); if (p.blitz > 0) { p.blitz -= dt; D.frei('blitz', p.pos.x - Math.sin(p.h) * .42, p.pos.y + p.groesse * .89, p.pos.z - Math.cos(p.h) * .42, 0, p.h, 0, null, 1.2); } if (p.dinge.rad) this.klingeln(p, s, dt);
      if (!P.vehicle && !['flug', 'liegt', 'sprung', 'flieht'].includes(p.zustand) && !(p.dinge.rad && p.v > 1) && p.stummAuf !== true) { const d = Math.hypot(p.pos.x - s.x, p.pos.z - s.z) - (p.bewohner || p.beiTalk ? 1 : 0), vorn = -Math.sin(P.heading) * (p.pos.x - s.x) - Math.cos(P.heading) * (p.pos.z - s.z) > -.4 ? 0 : .8; if (d + vorn < bd && Math.abs(p.pos.y - s.y) < 1.8) { bd = d + vorn; best = p; } }
    }
    for (const p of this.tote) this.tot(p, dt); if (this.tote.length && ctx.time.frame % 20 === 0) this.aufraeumen(s);
    this.naechster = best; if (best) this.ansprech.set(best.pos.x, best.pos.y, best.pos.z); else this.ansprech.y = -999; if (best) { const d = Math.hypot(best.pos.x - s.x, best.pos.z - s.z); if (d > 2.6) this.ansprech.set(s.x + (best.pos.x - s.x) / d * 2.5, best.pos.y, s.z + (best.pos.z - s.z) / d * 2.5); }
    this.bewohner.zeichnen(); this.ereignisse.update(dt, s); this.winter.update(dt, s); this.fliegen(dt); this.spielerErden(P); D.ende();
  },
  /** Fleck unter den eigenen Füßen: der Schattenwurf beginnt wegen des Versatzes gegen Streifen erst rund 15 cm neben der Sohle, ohne Fleck schwebt man über der Wiese */
  spielerErden(P) { if (P.vehicle || P.mode !== 'foot' || P.seat || P.object3d?.visible === false) return; const p = P.pos, w = this.ctx.world, g = w.ground(p.x, p.z, p.y + .3, .6), y = g.y + (g.kind === 'terrain' ? this.belag(p.x, p.z) : 0), h = p.y - y; if (h > 2.5 || h < -.6 || w.waterDepth(p.x, p.z) > .1 && g.kind !== 'bridge') return; const k = .4 * (1 - Math.max(0, h) * .3); this.dinge.fleck(p.x, y, p.z, P.heading ?? 0, k, k, g.kind === 'terrain' ? w.normal(p.x, p.z, V2) : null); },
  erden(p) { const y = p.luft ? p.boden : p.pos.y; if (y == null || p.pos.y - y > 1.4) return; const k = p.luft ? .7 : 1, l = p.zustand === 'liegt'; this.dinge.fleck(p.pos.x, y, p.pos.z, p.h, (l ? .46 : p.dinge.rad ? .3 : .37) * k, (l ? 1 : p.dinge.rad ? .95 : .37) * k, Math.abs(y - this.ctx.world.height(p.pos.x, p.pos.z)) < .3 ? this.ctx.world.normal(p.pos.x, p.pos.z, V2) : null); },
  hupen(s) { for (const a of this.autos) if (a.hupt && a.spieler) { if (!a.v0.__hup || this.zeit - a.v0.__hup > 2.2) { a.v0.__hup = this.zeit; let n = 0; for (const p of this.near(a.x, a.z, 15)) { if (p.fremd || p.luft) continue; const f = (p.pos.x - a.x) * a.fx + (p.pos.z - a.z) * a.fz, q = (p.pos.x - a.x) * -a.fz + (p.pos.z - a.z) * a.fx; if (f > 0 && Math.abs(q) < 2.2 && f < 13) { const g = q >= 0 ? 1 : -1; this.verhalten.freigeben(p); this.verhalten.springen(p, -a.fz * g, a.fx * g, 2.6 - Math.abs(q), a); } else if (n++ < 1 && this.rnd() < .8) { p.blick(this.spielerKopf); p.guck = 2; p.sage(aus(HUPE)); } } } } },
  klingeln(p, s, dt) { if ((p.klingel = (p.klingel ?? 0) - dt) > 0 || p.v < 1.5) return; const dx = s.x - p.pos.x, dz = s.z - p.pos.z, d = Math.hypot(dx, dz); if (d < 9 && (dx * p.vx + dz * p.vz) / d / p.v > .93) { p.klingel = 7; this.ton('bikebell', p, .7, 1); if (this.rnd() < .4) p.sage('Klingeling!'); } },
  schwatzen(p, dt) { if ((p.schwatz -= dt) > 0 || p.zustand !== 'geh') return; p.schwatz = 14 + this.rnd() * 18; const f = p.fuehrer; if (f?.zustand === 'geh' && this.nahAmSpieler(p, 13) && !p.luft) this.schnack = { p, f, s: null, i: 0, w: 0 }; },
  sternchen(p) { const a = this.zeit * 4.5; for (let i = 0; i < 4; i++) { const w = a + i / 4 * TAU; this.dinge.frei('stern', p.pos.x + Math.cos(w) * .34 - Math.sin(p.h) * -.75, p.pos.y + .5 + Math.sin(a * 1.7 + i) * .05, p.pos.z + Math.sin(w) * .34 - Math.cos(p.h) * -.75, 0, w, a); } },
  fliegen(dt) {
    const D = this.dinge, L = this.teilchen; for (let i = L.length - 1; i >= 0; i--) { const q = L[i]; q.t += dt; if (q.t > q.d) { L[i] = L[L.length - 1]; L.pop(); continue; } const u = q.t / q.d; q.vy -= q.g * 9.8 * dt * (q.k === 'staub' ? 0 : 1); if (q.k === 'staub') { q.vx *= 1 - 3 * dt; q.vz *= 1 - 3 * dt; q.vy *= 1 - 3 * dt; } q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.boden != null && q.y < q.boden) { q.y = q.boden; q.vy *= -.35; q.vx *= .6; q.vz *= .6; } const s = q.s * (q.k === 'staub' ? .5 + u * 1.6 : 1) * (u > .7 ? (1 - u) / .3 : 1); D.frei(q.k, q.x, q.y, q.z, q.k === 'melonenstueck' ? q.t * q.dreh : 0, q.k === 'note' || q.k === 'herz' ? Math.atan2(this.ctx.camera.position.x - q.x, this.ctx.camera.position.z - q.z) : q.t * (q.dreh ?? 2), 0, q.farbe ?? null, Math.max(.01, s)); }
    const g = this.schnack; if (g) { if ((g.w -= dt) <= 0) { g.s ??= aus(PLAUSCH); if (g.i >= g.s.length || !g.p.aktiv || !g.f.aktiv || g.p.zustand !== 'geh') this.schnack = null; else { const a = g.i % 2 ? g.f : g.p, l = g.s[g.i++]; a.sage(l); g.w = 1.5 + l.length * .055; } } }
  },
};
