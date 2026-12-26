// Stadtbusse: drei Ringlinien an den echten Haltestellen. Fern vom Spieler laufen sie nur als Zahl auf der Linie mit, in der Nähe als echter Wagen im Verkehr.
import { clamp } from './traffic-net.js';
import * as T from './traffic-texte.js';
const { aus } = T, PREIS = 2.1, TEMPO = 7.6, HALT = 9;
/** Wegpunkte = Haltestellen (Weltmeter); die Fahrbahnseite ergibt sich aus ihrer Lage */
const LINIEN = [
  { nr: '1', name: 'Piesteritz', farbe: '#b5392b', wagen: 3, via: [[1233, -227], [372, -189], [-36, -297], [-597, 1], [-2308, 14], [-2908, -110], [-3213, -475], [-3119, -1033], [-2764, -1167], [-807, -353], [101, -278], [364, -152]] },
  { nr: '2', name: 'Trajuhner Bach', farbe: '#2f6f9e', wagen: 2, via: [[1248, -249], [1158, -1066], [1539, -1447], [1711, -1808], [1671, -1744], [1108, -1079], [655, -906], [360, -188], [403, -43]] },
  { nr: '3', name: 'Elbbrücke und Pratau', farbe: '#3f7a4f', wagen: 2, via: [[1263, -270], [671, 72], [-134, 2584], [-1171, 2254], [-1228, 2246], [-135, 2572], [665, 58], [382, -215]] },
];
const kurz = (n) => (n || '').replace(/^Lutherstadt Wittenberg,?\s*/, '').replace(/^Wittenberg,?\s*/, '').replace(/\s*\(\d\)$/, '').replace(/ Bussteig \d+/, '').replace(/^Marktplatz.*/, 'Marktplatz');

export class Busse {
  constructor(v) {
    this.v = v; this.ctx = v.ctx; this.linien = []; this.halte = []; this.busse = []; this.wartende = new Map(); this.tafel = null; const N = v.net, pois = this.ctx.world.pois('bus_stop');
    for (const L of LINIEN) { const e = L.via.map(([x, z]) => N.nearest(x, z, 60)).filter(Boolean); if (e.length < 3) continue; let list = null; for (let n = 0; n < 5 && !list && e.length > 2; n++) { list = []; for (let i = 0; i < e.length; i++) { const j = (i + 1) % e.length, r = N.route(e[i].d, e[j].d, { big: 1 }); if (!r) { e.splice(N.route(e[i].d, e[(i + 2) % e.length].d, { big: 1 }) ? j : i, 1); list = null; break; } list.push(...r.slice(0, -1)); } } if (!list?.length) { console.warn('[bus] Linie', L.nr, 'ohne Weg'); continue; }
      const cum = [0]; for (const d of list) cum.push(cum[cum.length - 1] + N.edge(d).len); const l = { ...L, list, cum, len: cum[cum.length - 1], halte: [] };
      const auf = new Map(); list.forEach((d, i) => { if (!auf.has(d)) auf.set(d, []); auf.get(d).push(i); }); const H = []; for (const p of pois) { const q = N.nearest(p.x, p.z, 26); if (!q || !p.n) continue; for (const i of auf.get(q.d) ?? []) H.push({ i, s: q.s, S: cum[i] + q.s, name: kurz(p.n), x: p.x, z: p.z, d: q.d, r: p.r }); } H.sort((a, b) => a.S - b.S);
      for (const h of H) { const o = l.halte[l.halte.length - 1]; if (o && (h.S - o.S < 170 || h.name === o.name && h.S - o.S < 400)) continue; l.halte.push(h); } if (l.halte.length > 1 && l.len - l.halte[l.halte.length - 1].S + l.halte[0].S < 170) l.halte.pop(); l.halte.forEach((h, k) => { h.k = k; h.line = l; }); if (l.halte.length < 3) continue; this.linien.push(l);
      for (let k = 0; k < L.wagen; k++) this.busse.push(new Bus(this, l, (k + .15) / L.wagen * l.len)); }
    // Haltestellen für alle Linien zusammen (Ort)
    for (const l of this.linien) for (const h of l.halte) { let o = this.halte.find((q) => Math.hypot(q.x - h.x, q.z - h.z) < 16); if (!o) this.halte.push(o = { name: h.name, x: h.x, z: h.z, linien: [] }); o.linien.push(h); h.ort = o; }
    const I = this.ctx.interact; if (!I?.add) return; this.tuer = { x: 1e6, z: 1e6, r: 2.6, prio: 3, key: 'use', label: () => ({ de: `Einsteigen: Linie ${this.nah?.l.nr} Richtung ${this.nah?.ziel}` }), enabled: () => !!this.nah, action: () => this.einsteigen(this.nah) }; I.add(this.tuer);
    this.pfahl = { x: 1e6, z: 1e6, r: 4.5, key: 'talk', label: () => { const b = this.pfahl.b; return { de: b ? `Auf Linie ${b.l.nr} Richtung ${b.richtung(this.pfahl.h)} warten (${Math.max(1, Math.round(b.min(this.pfahl.h)))} min)` : 'Fahrplan' }; }, enabled: () => !!this.pfahl.b, action: () => this.warten(this.pfahl.h, this.pfahl.b) }; I.add(this.pfahl);
  }
  /** nächster Bus zu einem Halt (Ort oder Linienhalt) */
  naechster(h) { let b = null, m = 1e9; for (const q of h?.linien ?? [h]) for (const o of this.busse) if (o.l === q?.line) { const t = o.min(q); if (t < m) { m = t; b = { bus: o, halt: q, min: t }; } } return b; }
  update(dt) {
    const p = this.ctx.player?.pos; if (!p) return; for (const b of this.busse) b.update(dt, p);
    if ((this.t = (this.t ?? 0) - dt) <= 0) { this.t = .25; this.umgebung(p); } if (this.nah) { const t = this.nah.tuer(0); this.tuer.x = t.x; this.tuer.z = t.z; } if (this.fahrt) this.fahren(dt);
  }
  /** Haltestelle und Bus in Reichweite, wartende Leute */
  umgebung(p) {
    let b = null, m = 4; for (const o of this.busse) if (o.c && o.offen) { const t = o.tuer(0), d = Math.hypot(t.x - p.x, t.z - p.z); if (d < m) { m = d; b = o; } } this.nah = b; if (!b) this.tuer.x = 1e6;
    let h = null; m = 6; for (const o of this.halte) { const d = Math.hypot(o.x - p.x, o.z - p.z); if (d < m) { m = d; h = o; } const w = this.wartende.get(o); if (d < 120 && !w) this.stellen(o, d); else if (d > 165 && w) { for (const f of w) if (!f.tot) this.v.leute.weg(f); this.wartende.delete(o); } }
    if (h && !b) { const n = this.naechster(h); this.pfahl.x = h.x; this.pfahl.z = h.z; this.pfahl.h = n?.halt; this.pfahl.b = n?.bus ?? null; } else { this.pfahl.b = null; this.pfahl.x = 1e6; }
  }
  /** wohin man sich an die Haltestelle stellt: neben den Mast, weg von der Fahrbahn */
  platz(h, i) { const q = this.v.net.r.nearest(h.x, h.z, 40, (e) => e.c <= 4), g = q?.heading ?? 0, dx = h.x - (q?.x ?? h.x), dz = h.z - (q?.z ?? h.z), l = Math.hypot(dx, dz) || 1, ab = Math.max(0, (q?.edge.w ?? 6) / 2 + 1.5 - l), u = (i % 2 ? 1 : -1) * (1 + (i >> 1) * .9); return { x: h.x + dx / l * ab - Math.sin(g) * u, z: h.z + dz / l * ab - Math.cos(g) * u, h: Math.atan2(dx, dz) }; }
  stellen(h, d) { const std = this.ctx.sky?.hour ?? 14, w = []; this.wartende.set(h, w); if (std < 5 || std > 23) return; const n = Math.random() * 3.4 | 0; for (let i = 0; i < n; i++) { const o = this.platz(h, i); if (d < 60 && !this.v.verdeckt(o.x, this.ctx.world.height(o.x, o.z) + 1, o.z, 20)) continue; const f = this.v.leute.add({ ...o, outfit: ['alltag', 'oma', 'student', 'opa', 'anzug', 'alltag', 'tourist'][Math.random() * 7 | 0], weg: 1e9, fest: true }); if (f) w.push(f); } }

  // --- Spieler fährt mit ---
  async warten(h, b) {
    if (this.warte || !h || !b) return; this.warte = true; const { ui, sky, player } = this.ctx, m = b.min(h); player.lock?.('bus'); try { if (m > .5) { await ui.fade?.(true, 450); b.naheZu(h, 95); sky?.setHour?.(((sky.hour ?? 12) + Math.min(m, 25) / 60) % 24); await new Promise((r) => setTimeout(r, 250)); await ui.fade?.(false, 500); } ui.toast?.({ de: m > .5 ? 'Du hast gewartet. Der Fahrplan auch.' : 'Kommt gleich. Sagt der Plan.' }); } finally { player.unlock?.('bus'); this.warte = false; }
  }
  einsteigen(b) {
    if (!b?.c || this.v.riding) return; const jagd = this.v.police.f.sperrt(true); if (jagd) return void this.ctx.ui.toast({ de: jagd }, { icon: 'auto' }); const { ui, save, audio } = this.ctx, geld = (save.money ?? 0) >= PREIS; if (geld) save.addMoney(-PREIS, { de: 'Busfahrkarte' }); audio.play('coin', { vol: .5 }); this.v.einsteigen(b.c, [.72, 1.02, -1.2], 'bus'); this.fahrt = { b, wunsch: null, wort: 0, ansage: null }; b.dwell = Math.max(b.dwell, 2.2); this.anzeige(); ui.subtitle?.('Busfahrer', aus(geld ? T.BUS_GRUSS : T.BUS_SCHWARZ), 3200); this.ctx.bus.emit('bus:board', { bus: b, line: b.l.nr });
  }
  fahren(dt) {
    const F = this.fahrt, { input, audio, ui } = this.ctx, b = F.b, c = b.c; if (!c) { this.v.fahrtEnde(true); return; } F.t = (F.t ?? 0) + dt; const h = b.naechsterHalt();
    if (F.ansage !== h && b.offen === false && F.t > 4) { F.ansage = h; audio.play('chime', { vol: .45 }); ui.subtitle?.('Ansage', `Nächster Halt: ${h.name}.`, 2600); }
    if (F.t > .7 && input.pressed('use') && !ui.isOpen?.()) { input.eat('use'); if (c.u < .4) this.raus(b.offen ? T.BUS_ENDE : T.BUS_NOT); else if (!F.wunsch) { F.wunsch = h; audio.play('chime', { vol: .6, rate: 1.25 }); } else { F.not = true; c.stop = true; } }
    if (this.fahrt && F.not && c.u < .4) this.raus(T.BUS_NOT); else if (this.fahrt && F.wunsch && b.offen && b.stand === F.wunsch) this.raus(T.BUS_ENDE); else if (this.fahrt && input.pressed('talk') && !ui.isOpen?.() && F.t > 1.5 && !this.warte) { input.eat('talk'); this.vorspulen(); }
    if ((this.at = (this.at ?? 0) - dt) <= 0) { this.at = .3; this.anzeige(); }
  }
  async vorspulen() { const F = this.fahrt, b = F?.b, { ui, sky } = this.ctx; if (!b) return; this.warte = true; try { const h = b.naechsterHalt(), m = b.min(h); await ui.fade?.(true, 350); if (this.fahrt !== F) return; b.naheZu(h, 70, true); sky?.setHour?.(((sky.hour ?? 12) + Math.min(m, 20) / 60) % 24); await this.ctx.world.loadAround?.(h.x, h.z, 500); await new Promise((r) => setTimeout(r, 200)); } finally { await ui.fade?.(false, 450); this.warte = false; } }
  raus(l) { const b = this.fahrt.b; b.c.stop = false; this.ctx.ui.subtitle?.('Busfahrer', aus(l), 2600); this.ctx.audio.play('door', { pos: b.c.v.pos, vol: .5 }); this.v.aussteigen(); }
  ausgestiegen(r) { if (r.art !== 'bus') return; const b = this.fahrt?.b; if (b?.c) { b.c.stop = false; b.c.fest = true; } this.fahrt = null; this.tafel?.remove(); this.tafel = null; this.ctx.bus.emit('bus:leave', { bus: b }); }
  verloren(c) { const b = this.busse.find((q) => q.c === c); if (b) { b.c = null; b.offen = false; } }
  /** Leuchtanzeige im Bus: Linie, nächster Halt, die zwei danach */
  anzeige() {
    const F = this.fahrt; if (!F) return; if (!document.getElementById('verkehr-stil')) { const s = document.createElement('style'); s.id = 'verkehr-stil'; s.textContent = `.vk-tafel{position:absolute;left:50%;top:1.1em;transform:translateX(-50%);display:grid;grid-template-columns:auto 1fr;gap:0 .8em;align-items:center;min-width:21em;max-width:92vw;padding:.55em .9em .6em;font:600 var(--ui,15px)/1.25 "Menlo","Consolas","DejaVu Sans Mono",monospace;color:#ffb43c;background:repeating-linear-gradient(0deg,rgb(0 0 0/.28) 0 1px,transparent 1px 3px),#15110c;border-radius:.3em;box-shadow:inset 0 0 0 .14em #3a332a,0 .3em .9em rgb(5 15 15/.45);text-shadow:0 0 .45em rgb(255 150 30/.55);pointer-events:none;z-index:4}.vk-tafel b{grid-row:1/3;font-size:1.9em;line-height:1;padding:.18em .34em;border-radius:.16em;color:#fff6e2;text-shadow:none}.vk-tafel .n{font-size:1.18em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.vk-tafel .d{font-size:.74em;opacity:.72;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.vk-tafel .w{grid-column:1/3;margin-top:.4em;padding-top:.36em;border-top:1px solid rgb(255 180 60/.25);font-size:.74em;display:flex;justify-content:space-between;gap:1.4em}.vk-tafel .w.an{color:#ff5a3c}`; document.head.append(s); }
    if (!this.tafel) { this.tafel = document.createElement('div'); this.tafel.className = 'vk-tafel'; this.ctx.uiRoot.append(this.tafel); } const b = F.b, H = b.l.halte, h = b.naechsterHalt(), i = H.indexOf(h), f = this.ctx.input.label('use'), e = this.ctx.input.label('talk'), k = (x) => this.ctx.t(x); const html = `<b style="background:${b.l.farbe}">${b.l.nr}</b><span class="n">${b.offen ? b.stand.name : h.name}</span><span class="d">${b.offen ? 'Dieser Halt · dann' : 'danach'} ${b.offen ? h.name : H[(i + 1) % H.length].name} · ${H[(i + 2) % H.length].name}</span><span class="w${F.wunsch ? ' an' : ''}"><span>${F.wunsch ? `WAGEN HÄLT · noch mal [${k(f)}] = sofort raus` : `[${k(f)}] ${b.offen ? 'Aussteigen' : 'Stopp-Knopf'}`}</span><span>[${k(e)}] Vorspulen</span></span>`; if (this._h !== html || !this.tafel.firstChild) this.tafel.innerHTML = this._h = html;
  }
}

class Bus {
  constructor(B, l, S) { this.B = B; this.l = l; this.S = S; this.c = null; this.offen = false; this.stand = null; this.dwell = 0; this.k = l.halte.findIndex((h) => h.S > S); if (this.k < 0) this.k = 0; this.x = this.z = 0; this.ort(); }
  get nr() { return this.l.nr; } get line() { return this.l; } get vehicle() { return this.c?.v ?? null; } get next() { return this.naechsterHalt(); } get ziel() { return this.richtung(this.naechsterHalt()); }
  naechsterHalt() { return this.l.halte[this.k]; }
  /** grobes Fahrtziel ab einem Halt */
  richtung(h) { const H = this.l.halte, i = h?.k ?? this.k; return H[(i + Math.max(2, Math.round(H.length * .4))) % H.length].name; }
  /** Minuten bis zum Halt (Spielminuten ≈ Sekunden / 60) */
  min(h) { let d = h.S - this.S; if (d < -5) d += this.l.len; let n = 0; for (const o of this.l.halte) { let q = o.S - this.S; if (q < -5) q += this.l.len; if (q < d) n++; } return Math.max(0, d) / TEMPO / 60 + n * HALT / 60; }
  /** Kante und Rest zu S */
  kante(S) { const c = this.l.cum; let a = 0, b = c.length - 2; S = ((S % this.l.len) + this.l.len) % this.l.len; while (a < b) { const m = a + b + 1 >> 1; if (c[m] <= S) a = m; else b = m - 1; } return { i: a, d: this.l.list[a], s: S - c[a] }; }
  ort() { const q = this.kante(this.S), e = this.B.v.net.edge(q.d), p = this.B.v.net.r.at(e, q.d & 1 ? e.len - q.s : q.s); this.x = p.x; this.z = p.z; return q; }
  /** Tür i (0 vorn, 1 Mitte) auf der rechten Seite */
  tuer(i) { const v = this.c.v, s = Math.sin(v.heading), k = Math.cos(v.heading), a = v.dims.w / 2 + .75, z = i ? .6 : -v.dims.l / 2 + 1.5; return { x: v.pos.x + k * a + s * z, z: v.pos.z - s * a + k * z }; }
  update(dt, p) {
    const V = this.B.v, N = V.net; if (this.c && (this.c.off || this.c.v.removed)) { this.c = null; this.offen = false; }
    if (!this.c) { // nur als Zahl unterwegs
      if (this.dwell > 0) this.dwell -= dt; else { const h = this.naechsterHalt(), v = TEMPO * dt; let d = h.S - this.S; if (d < -this.l.len / 2) d += this.l.len; if (d <= v && d > -60) { this.S = h.S; this.dwell = HALT; this.k = (this.k + 1) % this.l.halte.length; } else this.S = (this.S + v) % this.l.len; }
      if ((this.t = (this.t ?? Math.random()) - dt) > 0) return; this.t = .5; const q = this.ort(), D = Math.hypot(this.x - p.x, this.z - p.z), y = this.B.ctx.world.height(this.x, this.z) + 1.5; if (D < 430 && D > 85 && V.density > 0 && V.verdeckt(this.x, y, this.z, 70)) this.werden(q); return;
    }
    const c = this.c; this.x = c.F.x; this.z = c.F.z; const d = c.seg.d, r = c.route; if (r && !c.seg.turn) { let i = r.list[r.i] === d ? r.i : -1; for (let q = 1; i < 0 && q < 9; q++) { const w = (r.i - q + r.list.length) % r.list.length; if (r.list[w] === d) i = w; } if (i >= 0 && r.loop) this.S = this.l.cum[i] + c.s; }
    const D = Math.hypot(this.x - p.x, this.z - p.z); if (D > 560 && V.riding?.car !== c) { const S = this.S; V.remove(c); this.c = null; this.offen = false; this.S = S; return; }
    // Halt anfahren
    const h = this.naechsterHalt(); if (this.offen) { this.dwell -= dt; if (this.dwell <= 0) this.zu(); return; }
    if ((this.ht = (this.ht ?? 0) - dt) <= 0) { this.ht = .2; c.hold = null; for (let j = c.i; j < c.path.length; j++) { const L = c.path[j]; if (L.turn || L.d !== h.d) continue; const s = clamp(N.project(L, h.x, h.z).s - 1.2, 1.5, Math.max(1.6, L.len - c.fo - .6)); if (j === c.i && s < c.s - 2.5) { this.k = (this.k + 1) % this.l.halte.length; break; } c.hold = { L, s }; if (j === c.i && c.u < .15 && Math.abs(c.s - s) < 1.6) this.auf(h); break; } let q = h.S - this.S; if (q < -this.l.len / 2) q += this.l.len; if (q < -40 && q > -this.l.len / 2) this.k = (this.k + 1) % this.l.halte.length; }
    if (c.wait > 45 && c.why !== 'rot' && c.why !== 'schranke' && V.riding?.car !== c && V.verdeckt(c.F.x, c.F.y + 1, c.F.z, 40)) { const S = this.S; V.remove(c); this.c = null; this.S = (S + 60) % this.l.len; }
  }
  /** aus der Zahl wird ein Wagen */
  werden(q, s) {
    const V = this.B.v, N = V.net, L = N.lane(q.d, 0), S = s ?? clamp(q.s, 1, L.len); if (L.len < 8 || !V.sim.free(L, S, 12)) return false; const c = V.bauen('bus', { color: undefined }); if (!c) return false; c.fest = true; c.route = { list: this.l.list, i: q.i, loop: true }; this.c = c; c.bus = this; V.stellen(c, q.d, 0, S); c.route.i = q.i; V.sim.replan(c); this.offen = false; this.dwell = 0; return true;
  }
  /** kurz vor einen Halt setzen (Warten, Vorspulen); mit = der Wagen mit dem Fahrgast */
  naheZu(h, vor, mit) {
    const V = this.B.v, N = V.net; this.k = h.k; this.S = ((h.S - vor) % this.l.len + this.l.len) % this.l.len; this.offen = false; this.dwell = 0; const frei = (q) => { const L = N.lane(q.d, 0); for (const c of [...V.cars]) if (c !== this.c && !c.fest && Math.hypot(c.F.x - this.x, c.F.z - this.z) < 26) V.remove(c); return L; };
    for (let t = 0; t < 12; t++) { const q = this.ort(), L = frei(q); if (L.len < 9) { this.S = (this.S - 12 + this.l.len) % this.l.len; continue; } const s = clamp(q.s, 1, L.len - 1); if (this.c && mit) { V.sim.lift(this.c); this.c.route = { list: this.l.list, i: q.i, loop: true }; V.stellen(this.c, q.d, 0, s, 6); this.c.route.i = q.i; V.sim.replan(this.c); return; } if (this.c) { V.remove(this.c); this.c = null; } if (this.werden(q, s)) return; this.S = (this.S - 15 + this.l.len) % this.l.len; }
  }
  auf(h) {
    const { audio, bus, player } = this.B.ctx, V = this.B.v, c = this.c; this.offen = true; this.stand = h; this.dwell = 6; audio.play('door', { pos: c.v.pos, vol: .6, rate: .7 }); bus.emit('bus:stop', { bus: this, stop: h }); this.k = (this.k + 1) % this.l.halte.length; const p = player?.pos; if (p && Math.hypot(p.x - h.x, p.z - h.z) < 30) this.dwell = 11;
    const w = this.B.wartende.get(h.ort) ?? []; let n = 0; for (const f of w) if (!f.tot) { const t = this.tuer(n % 2); f.fest = false; V.leute.gehe(f, t, (q) => V.leute.weg(q), 1.6); f.warten = f.t + n * .6; n++; } this.B.wartende.set(h.ort, []); this.dwell = Math.max(this.dwell, 5 + n * 1.3);
    if (p && Math.hypot(p.x - c.F.x, p.z - c.F.z) < 90) for (let i = Math.random() * 2.6 | 0; i > 0; i--) { const t = this.tuer(1), g = c.v.heading, a = Math.random() < .5 ? 1 : -1, o = 2.2 + Math.random(); V.leute.add({ x: t.x, z: t.z, y: c.F.y, h: g - Math.PI / 2, outfit: ['alltag', 'student', 'oma', 'anzug'][Math.random() * 4 | 0], warten: .4 + i * .9, weg: 16, ziel: { x: t.x + Math.cos(g) * o - Math.sin(g) * a * 24, z: t.z - Math.sin(g) * o - Math.cos(g) * a * 24 } }); }
  }
  zu() { if (this.B.nah === this && this.B.ctx.player?.mode === 'foot' && this.dwell > -6 && !this.B.v.riding && Math.hypot(this.tuer(0).x - this.B.ctx.player.pos.x, this.tuer(0).z - this.B.ctx.player.pos.z) < 2.2) return; this.offen = false; if (this.c) { this.c.hold = null; this.B.ctx.audio.play('door', { pos: this.c.v.pos, vol: .5, rate: .8 }); } }
}
