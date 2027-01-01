// Schichten in Wittenberg: zehn Jobs ohne Ende, mit Kombo, Trinkgeld und Feierabend. Ablauf und Helfer: jobs-kern.js, die Jobs: jobs-touren.js (Menschen) und jobs-waren.js (Ladung), Sprüche: jobs-texte.js.
//
// ctx.jobs = {
//   list: [{id, title, desc, icon, place:{x,z}}],  active: null | {id, runde, lohn, trink, kombo, fehler, v},
//   start(id) -> bool,  cancel() (ohne Abrechnung, z. B. wenn eine Geschichte beginnt),  feierabend() (mit Lohnzettel),  tafel() (Stellenanzeigen, Taste T),  rekord(id) -> {lohn, runden, kombo} }
// Ereignisse: job:start {id}, job:auftrag {id, runde, lohn, extra (Zugabe, kein Auftrag)}, job:kombo {mal}, job:done {id, runden, lohn, kombo, why}
import { taxi, bus, fluss, rettung } from './jobs-touren.js';
import { paket, zeitung, essen, abschlepp, kehr, tour } from './jobs-waren.js';
import { Schicht } from './jobs-kern.js';
import { jobBild } from './jobs-bilder.js';
import { obj, zahl } from './shop-stand.js';
import { rollen } from './shop-rollen.js';
import { takt } from '../core/takt.js';
import './jobs-shop.css';
const { hypot, round, max } = Math, esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), JOBS = [taxi, bus, paket, zeitung, essen, abschlepp, fluss, kehr, tour, rettung], FARBE = { taxi: '#8a6414', bus: '#b5392b', paket: '#7a5a34', zeitung: '#2f4766', essen: '#b5392b', abschlepp: '#17403d', fluss: '#2f4766', kehr: '#8a5a14', tour: '#17403d', rettung: '#b5392b' };
const meter = (m) => m < 10 ? 'gleich hier' : m < 950 ? `${round(m / 10) * 10} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`;

export default {
  id: 'jobs', list: [], active: null, orte: [],
  init(ctx) {
    this.ctx = ctx; this.zettel = null; this.takt = 0; this.schilder = new Map(); this.reste = new Set();
    this.list = JOBS.map((j) => ({ id: j.id, title: { de: j.titel }, name: { de: j.titel }, desc: { de: j.regel }, teaser: { de: j.anzeige }, icon: j.icon, place: this.wo(j) ?? { x: 0, z: 0 }, job: j }));
    ctx.bus.on('ready', () => { this.stelleAuf(); ctx.ui.phone?.register?.(this.app()); this.nachreichen(); }); ctx.bus.on('save:reset', () => { if (this.active) this.active.s.verworfen = true; this.cancel(); });
    ctx.bus.on('job:auftrag', () => { const s = this.active?.s; if (s) ctx.save.set('jobs', { ...this.stand(), lauf: { id: s.job.id, runden: s.runde, lohn: s.verdient, kombo: s.beste } }); });
  },
  wo(j) { return j.wo ?? (j.platz ? j.platz(this.ctx) : null); },
  /** Dienststellen: F startet die Schicht. Das Flusstaxi hat einen Aufsteller an jedem Steg */
  stelleAuf() {
    const { interact } = this.ctx, neu = (j, x, z, h, r = 3.2) => { this.orte.push({ id: j.id + '@' + round(x), j, x, z, h }); interact.add({ x, z, r, prio: .3, key: 'talk', label: { de: `Schicht anfangen: ${j.titel}` }, enabled: () => !this.active && !this.belegt(), action: () => this.start(j.id) }); };
    for (const j of JOBS) if (j.stege) { for (const g of j.stege(this.ctx)) { const l = hypot(g.end.x - g.x, g.end.z - g.z) || 1, fx = (g.end.x - g.x) / l, fz = (g.end.z - g.z) / l; neu(j, g.x - fx * 2.2, g.z - fz * 2.2, Math.atan2(fx, fz)); } const p = j.platz(this.ctx), e = this.list.find((q) => q.id === j.id); if (p && e) e.place = { x: p.x, z: p.z }; } else { const w = j.wo, k = 2.6; neu(j, w.x + Math.cos(w.h) * k, w.z - Math.sin(w.h) * k, w.h); }
  },
  /** hält die Welt an, solange am Steuer ein Fenster offen ist (wie beim Handy) -> wieder(). Zu Fuß geht alles weiter */
  anhalten() { const c = this.ctx; if (!c.player?.vehicle || c.paused) return () => {}; c.pause(true); let an = true; return () => { if (an) { an = false; c.pause(false); } }; },
  belegt() { const c = this.ctx; return c.story?.active || c.minigames?.active || c.traffic?.riding || c.player?.locked; },
  /** Spielstand, immer in brauchbarer Form: {gesamt, kennt: {id: 1}, rekord: {id: {lohn, runden, kombo}}} */
  stand() { const s = obj(this.ctx.save.get('jobs', {})), R = {}; for (const [k, r] of Object.entries(obj(s.rekord))) if (zahl(r?.lohn) > 0) R[k] = { lohn: r.lohn, runden: zahl(r.runden), kombo: zahl(r.kombo, 1) }; return { ...s, gesamt: zahl(s.gesamt), kennt: obj(s.kennt), rekord: R }; },
  rekord(id) { return this.stand().rekord[id] ?? null; },

  // --- Ablauf ---
  start(id) {
    const j = JOBS.find((q) => q.id === id), { ui, bus } = this.ctx; if (!j) return false; const jagd = this.ctx.traffic?.police?.f?.sperrt(true); if (jagd) { ui.toast({ de: jagd }, { icon: 'auto' }); return false; } if (this.active) { if (this.active.id === id) return true; this.active.s.ende('wechsel'); setTimeout(() => this.start(id), 40); return true; } if (this.belegt()) { ui.toast({ de: 'Erst das eine, dann das andere. So hält es der Chef auch mit den Pausen.' }, { icon: 'uhr' }); return false; }
    const s = new Schicht(this, j), self = this; this.active = { id, s, get runde() { return s.runde; }, get lohn() { return s.lohn; }, get trink() { return s.trink; }, get kombo() { return s.kombo; }, get fehler() { return s.fehler; }, get v() { return s.v; }, cancel: () => self.cancel() }; bus.emit('job:start', { id }); this.ctx.audio?.play?.('stamp', { vol: .5 }); const da = this.stand(); if (!da.kennt?.[id]) { this.ctx.save.set('jobs', { ...da, kennt: { ...da.kennt, [id]: 1 } }); ui.toast({ de: j.regel }, { icon: 'info', ms: 8000 }); } this.ctx.story?.marke?.(false); /* solange gearbeitet wird, zeigt nur der Auftrag den Weg */ s.los(); return true;
  },
  cancel() { this.active?.s.ende('story'); }, feierabend() { this.active?.s.ende('feierabend'); },
  /** ruft die Schicht auf, wenn sie zu Ende ist */
  vorbei(s) {
    if (this.active?.s === s) this.active = null; const { bus, ui } = this.ctx, art = s.schluss?.art ?? 'feierabend', id = s.job.id, lohn = s.verdient, alt = this.rekord(id)?.lohn ?? 0, st = this.ctx.story; if (!this.active && st && !st.active) st.marke?.(); if (s.v && !s.v.removed && !s.eigen) this.reste.add(s.v);
    if (s.runde > 0) { if (!s.verworfen) this.buche({ id, runden: s.runde, lohn, kombo: s.beste }, art); if (art !== 'story' && art !== 'wechsel') this.abrechnung(s, lohn, alt > 0 && lohn > alt, art); } else { bus.emit('job:done', { id, runden: 0, lohn: 0, kombo: 1, why: art }); if (art === 'feierabend') ui.toast({ de: 'Kürzeste Schicht des Jahres. Der Chef wollte gerade nach deinem Namen fragen.' }, { icon: 'uhr' }); else if (art === 'patzer') ui.toast({ de: 'Drei Patzer. Der Chef bittet um den Schlüssel.' }, { icon: 'warnung' }); }
  },
  /** Schicht in die Statistik: Aufträge, Rekord, Berufe */
  buche({ id, runden, lohn, kombo }, why) { const { lauf, ...d } = this.stand(), a = d.rekord[id] ?? {}; void lauf; this.ctx.save.set('jobs', { ...d, gesamt: d.gesamt + runden, rekord: { ...d.rekord, [id]: { lohn: max(a.lohn ?? 0, lohn), runden: max(a.runden ?? 0, runden), kombo: max(a.kombo ?? 1, kombo) } } }); this.ctx.bus.emit('job:done', { id, runden, lohn, kombo, why }); },
  /** Wer mitten in der Schicht das Fenster schließt, bekommt den Lohnzettel beim nächsten Start (das Geld hatte er schon) */
  nachreichen() {
    const { save, bus, ui } = this.ctx, { lauf, ...d } = this.stand(), l = obj(lauf), j = JOBS.find((q) => q.id === l.id), n = zahl(l.runden); if (!lauf) return; if (!j || n < 1) return void save.set('jobs', d);
    this.buche({ id: j.id, runden: n, lohn: zahl(l.lohn), kombo: zahl(l.kombo, 1) }, 'weg'); bus.once('play', () => ui.toast({ de: `Lohnzettel nachgereicht: ${j.titel}, ${n} ${n === 1 ? 'Auftrag' : 'Aufträge'}, ${ui.geld?.(zahl(l.lohn)) ?? zahl(l.lohn) + ' €'}. Das Geld hattest du schon.` }, { icon: 'uhr', ms: 6000 }));
  },
  knopf() {
    const { ui } = this.ctx; if (!this.active) return void this.tafel(); const s = this.active.s, g = ui.geld?.(s.lohn + s.trink) ?? s.lohn + s.trink + ' €'; if (this.fragt) return; this.fragt = true; const wieder = this.anhalten(); Promise.resolve(ui.confirm({ title: { de: 'Feierabend?' }, text: { de: s.runde ? `Du hast ${g} verdient. Der angefangene Auftrag bleibt liegen, das kennt man hier.` : 'Du hast noch nichts gemacht. Das wäre eine sehr ehrliche Schicht.' }, yes: { de: 'Feierabend' }, no: { de: 'Weiterarbeiten' } })).then((ja) => { this.fragt = false; wieder(); if (ja) { if (!this.stand().kannT) this.ctx.save.set('jobs', { ...this.stand(), kannT: 1 }); this.feierabend(); } }, () => { this.fragt = false; wieder(); });
  },

  // --- Stellenanzeigen ---
  tafel() {
    if (this.offen) return; const { ui, player } = this.ctx; if (this.belegt()) { ui.toast({ de: 'Gerade nicht. Du hast schon was vor.' }, { icon: 'uhr' }); return; } const p = player.pos, v = player.vehicle, L = this.list.map((e) => { const w = e.job.platz ? e.job.platz(this.ctx) : e.job.wo; return { e, j: e.job, d: w ? hypot(w.x - p.x, w.z - p.z) : 0, sitzt: v && e.job.typen.includes(v.type), r: this.rekord(e.id) }; }); L.sort((a, b) => (b.sitzt ? 1 : 0) - (a.sitzt ? 1 : 0));
    const d = document.createElement('div'), n = this.stand().gesamt; d.className = 'jsh-stellen papier'; d.innerHTML = `<header><span class="kapital">Elbside-Anzeiger, Seite 95</span><h2 class="druck">Stellenanzeigen</h2><span class="kapital rechts">${n ? `Aufträge erledigt: ${n}` : 'Noch nie gearbeitet'}</span></header><div class="rolle"><div class="spalten">${L.map(({ j, d: m, sitzt, r }) => `<button class="anz${sitzt ? ' passt' : ''}" data-j="${j.id}" style="--f:${FARBE[j.id]}"><span class="bild">${jobBild(j.id)}</span><b class="druck">${esc(j.titel)}</b><p>${esc(j.anzeige)}</p><small><i>${esc(j.geld)}</i><em>${sitzt ? `Du sitzt schon ${/bike|moto/.test(v.kind) ? 'drauf' : 'drin'}` : meter(m)}${r ? `, Rekord ${esc(ui.geld?.(r.lohn) ?? r.lohn)}` : ''}</em></small></button>`).join('')}</div></div><footer><span>Der Dienstwagen steht in der Nähe, egal, wo du anfängst. Kombo gibt’s fürs Heilbleiben.</span><button class="knopf leise" data-zu>Lieber nicht</button></footer>`;
    const wieder = this.anhalten(), ende = () => { if (!this.offen) return; this.offen = null; zu(); wieder(); }; d.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if ('zu' in b.dataset) return ende(); ende(); this.start(b.dataset.j); }); this.offen = d; this.ctx.audio?.play?.('paper', { vol: .5 }); const zu = ui.panel(d, { modal: true, eigen: true, onEsc: ende, fokus: d.querySelector('[data-j]') }); rollen(d.querySelector('.spalten'));
  },
  // --- Lohnzettel ---
  abrechnung(s, lohn, neu, art) {
    const { ui, audio } = this.ctx, g = (n) => ui.geld?.(n) ?? n + ' €', d = document.createElement('div'), G = { feierabend: 'Feierabend', patzer: 'Drei Patzer, Feierabend', weg: 'Dienstwagen verschollen', fehler: 'Schicht beendet' }[art] ?? 'Feierabend', W = lohn > 220 ? 'Der Chef hat kurz geweint. Vor Freude, sagt er.' : lohn > 110 ? 'Der Chef hat genickt. Das macht er sonst nur bei Kuchen.' : lohn > 18 ? 'Ordentlich. Es reicht für Bratwurst und Würde.' : 'Es reicht für ein Brötchen. Ohne was drauf.';
    d.className = 'jsh-lohn papier'; d.innerHTML = `<span class="kapital">Lohnzettel, ${esc(s.job.titel)}</span><h2 class="druck">${G}</h2><dl><dt>Aufträge</dt><dd>${s.runde}</dd><dt>Lohn</dt><dd>${g(s.lohn)}</dd><dt>Trinkgeld</dt><dd>${g(s.trink)}</dd>${neu ? '<dt>Neuer Rekord</dt><dd>ja, deiner</dd>' : ''}<dt>Beste Kombo</dt><dd>×${String(s.beste).replace('.', ',')}</dd><dt>Patzer</dt><dd>${s.fehler || 'keiner'}</dd></dl><div class="summe"><span>Ausgezahlt</span><b class="druck">${g(lohn)}</b></div><p>${W}</p>${neu ? `<div class="rekord">${ui.seal?.('krone', { seed: 9 }) ?? ''}</div>` : ''}<footer><button class="knopf leise" data-w="0">Feierabend</button><button class="knopf rot" data-w="1">Noch eine Schicht</button></footer>`;
    let auf = true; const wieder = this.anhalten(), ende = (k) => { if (!auf) return; auf = false; zu(); wieder(); if (k) this.start(s.job.id); }; d.addEventListener('click', (e) => { const b = e.target.closest('[data-w]'); if (b) ende(b.dataset.w === '1'); }); audio?.play?.(neu ? 'success' : 'stamp', { vol: .5 }); const zu = ui.panel(d, { modal: true, eigen: true, onEsc: () => ende(false), fokus: d.querySelector('[data-w="1"]') });
  },
  app() { return { id: 'arbeit', title: { de: 'Arbeit' }, icon: 'hammer', order: 3.5, render: (el) => {
    const d = document.createElement('div'), { ui, save, phone } = { ui: this.ctx.ui, save: this.ctx.save, phone: this.ctx.ui.phone }, S = this.stand(), a = this.active, krumm = this.ctx.ganoven?.flucht /* nicht gemeldet, aber bezahlt */; void save; void phone; d.className = 'jsh-app jsh-arbeit'; d.innerHTML = `${a ? `<div class="jetzt"><b>${esc(this.list.find((q) => q.id === a.id).job.titel)}</b><p>Aufträge: ${a.runde},${esc(ui.geld?.(a.lohn + a.trink) ?? '')}</p><button class="knopf rot" data-aus>Feierabend machen</button></div>` : `<p class="klein">${S.gesamt ? `Aufträge bisher: ${S.gesamt}. Der Lebenslauf wird länger, die Pausen kürzer.` : 'Zehn Stellen frei. In dieser Stadt ist der Lebenslauf egal, Hauptsache, du kannst rückwärts einparken.'}</p>`}${this.list.map((e) => { const r = this.rekord(e.id); return `<button class="zeile" data-j="${e.id}"><span class="bild">${jobBild(e.id)}</span><b>${esc(e.job.titel)}</b><small>${r ? `Rekord ${esc(ui.geld?.(r.lohn) ?? r.lohn)}, Aufträge: ${r.runden}` : esc(e.job.geld)}</small></button>`; }).join('')}${a || !krumm ? '' : `<button class="zeile" data-flucht><span class="bild">${jobBild('taxi')}</span><b>${esc(krumm.zeile()[0])}</b><small>${esc(krumm.zeile()[1])}</small></button>`}`;
    d.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const zu = () => { ui.phone?.close?.(); }; if ('flucht' in b.dataset) { zu(); setTimeout(() => krumm.rede(true), 60); } else if ('aus' in b.dataset) { zu(); setTimeout(() => this.feierabend(), 60); } else { zu(); setTimeout(() => this.start(b.dataset.j), 60); } }); el.append(d);
  } }; },

  update(dt, ctx) {
    const s = this.active?.s; s?.update(dt); if (s && !s.gesagt && (s.runde || s.fehler || s.zeit > 90) && (s.sagT = (s.sagT ?? 7) - dt) <= 0) { s.gesagt = true; if (!this.stand().kannT) ctx.ui.toast({ de: `Feierabend machst du ${ctx.input?.finger ? 'im Handy unter „Arbeit“' : `mit ${ctx.input?.label?.('job') ?? 'T'}`}, wann du willst.` }, { icon: 'uhr' }); } const p = ctx.player?.pos; if (!p) return; if (ctx.input.pressed('job') && !ctx.minigames?.active && !ctx.ui.isOpen?.() && !this.offen) { ctx.input.eat?.('job'); this.knopf(); }
    if ((this.takt -= dt) > 0) return; this.takt = .7; for (const v of this.reste) { if (v.removed || v === this.active?.v) { this.reste.delete(v); continue; } if (ctx.player.vehicle === v) { v.jobT = 90; continue; } if ((v.jobT = (v.jobT ?? 90) - .7) <= 0 && hypot(v.pos.x - p.x, v.pos.z - p.z) > 90) { this.reste.delete(v); ctx.vehicles.remove(v); } }
    for (const o of this.orte) { const m = hypot(o.x - p.x, o.z - p.z), g = this.schilder.get(o.id); if (m < 130) { if (!g && ctx.shop?.aufsteller) { if (!takt.darf(ctx, 'schilder', 4)) this.takt = .04; else try { const t0 = performance.now(); this.schilder.set(o.id, ctx.shop.aufsteller({ x: o.x, z: o.z, h: o.h, schild: { kurz: o.j.titel, art: 'Stelle frei', farbe: FARBE[o.j.id], unten: 'Ab sofort' }, mitte: true })); takt.nimm(ctx, performance.now() - t0); } catch { /* egal */ } } else if (g) g.visible = true; } else if (g) { if (m > 400) { g.removeFromParent(); g.karte?.dispose(); this.schilder.delete(o.id); } else g.visible = false; } }
  },
};
