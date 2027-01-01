// Fluchtwagen für Manni: Er wünscht ein bestimmtes Auto, man klaut es, die Fahndung geht auf Stufe 2 oder 3 (life/traffic-fahndung.js), man hängt sie ab und liefert es heil und pünktlich auf dem Hof ab.
// ctx.ganoven.flucht = { phase null | 'holen' | 'bringen', o (Auftrag), v (Wagen), rede(telefon) Gespräch mit Manni, ende(art) , abgeben(), zeile() für die Handy-Apps }
// Schwierigkeit steigt mit der Serie (st.serie), ein Fehlschlag wirft um zwei zurück. Spielstand: ganoven.flucht { n, serie, best }. Ein laufender Auftrag wird nicht gespeichert.
// Ereignisse: ganoven:flucht {art: 'start'|'geklaut'|'fertig'|'strafe'|'kaputt'|'spaet'|'auf'|'still', lohn}
import { AUTO, MANNI, FLUCHT, hof, geld } from './ganoven-daten.js';
import { gestoert } from './waffenhandel.js';
const { hypot, round, max, min, random, cos, sin, PI, ceil } = Math, aus = (l) => l[random() * l.length | 0], weg = (a, b) => hypot(a.x - b.x, a.z - b.z);
const HOF_ = hof(0, -10), BEI = hof(-6.4, -3.25), M = 'flucht', PAUSE = 50;
export class Flucht {
  constructor(sys) {
    this.s = sys; this.ctx = sys.ctx; this.phase = null; this.o = this.v = null; this.pause = 0; this.zuletzt = []; const { bus, interact } = this.ctx;
    interact.add({ x: BEI.x, z: BEI.z, r: 2.6, prio: .07, key: 'talk', label: () => ({ de: this.phase ? 'Mit Manni reden' : 'Manni: Fluchtwagen-Auftrag' }), enabled: () => !!this.manni() && this.frei() && !this.redet, action: () => this.rede() });
    bus.on('player:enter', ({ v, vehicle }) => { if (this.phase === 'holen' && (v ?? vehicle) === this.v) this.geklaut(); }); bus.on('police:end', ({ art }) => { if (!this.phase) return; if (art === 'strafe' && this.phase === 'bringen') this.ende('strafe'); else if (art === 'entkommen' && this.phase === 'bringen') { this.ctx.ui.toast({ de: 'Abgehängt. Jetzt ab zu Manni, und fahr wie ein Rentner.' }, { icon: 'auto' }); this.ziel(true); } });
    bus.on('player:teleport', () => { if (this.phase === 'bringen' && this.ctx.player.vehicle === this.v && this.o.klaut) this.o.gesprungen = true; }); for (const e of ['minigame:start', 'story:start', 'save:reset']) bus.on(e, () => this.ende('still'));
  }
  get st() { return this.s.st.flucht; }
  manni() { return this.s.hehler.manni(); }
  frei() { const { ctx } = this; return !gestoert(ctx) && !(ctx.jobs?.active || ctx.fluege?.f || ctx.max?.m || ctx.rennen?.lauf || ctx.missionen?.lauf || ctx.menu?.kursLaeuft || ctx.traffic?.riding || this.s.foto.phase || this.s.inkasso.phase); }

  // --- Auftrag ausdenken ---
  /** Ein Auto in passender Entfernung am Straßenrand; nicht zweimal hintereinander derselbe Typ oder dieselbe Ecke */
  angebot() {
    const { ctx } = this, { vehicles, world, traffic, ui } = ctx, g = min(6, this.st.serie), P = ctx.player.pos, T = FLUCHT.typen[g < 2 ? 0 : g < 4 ? 1 : 2].filter((t) => vehicles.types[t] && t !== this.zuletzt[0]), typ = aus(T), [farbe, F] = aus(FLUCHT.farben); let b = null;
    for (let i = 0; i < 40 && !b; i++) { const a = random() * 2 * PI, r = 550 + g * 110 + random() * (650 + g * 120), x = HOF_.x + cos(a) * r, z = HOF_.z + sin(a) * r, p = vehicles.parking?.spotNear?.(x, z, 170); if (!p || weg(p, P) < 90 || i < 20 && this.ecke && weg(p, this.ecke) < 350 || ctx.peds?.schule?.(p.x, p.z) || world.waterLevel?.(p.x, p.z) != null) continue; const N = traffic?.net, q = N?.nearest(p.x, p.z, 40), e = N?.nearest(HOF_.x, HOF_.z, 120), R = q && e && N.route(q.d, e.d); if (!R) continue; let l = 0; for (const d of R) l += N.edge(d).len; if (l < 450 || l > 3600) continue; b = { ...p, l }; }
    if (!b) return null; const stufe = g < 2 ? 2 : g > 4 || random() < .5 ? 3 : 2, zeit = round((b.l / (12 + g * .5) + 60 + stufe * 20) / 5) * 5, lohn = round((150 + g * 22 + (stufe > 2 ? 35 : 0)) / 5) * 5, strasse = world.roads.streetName?.(b.x, b.z) || '', teil = ui.ortsteil?.(b.x, b.z)?.name ?? '';
    return { typ, farbe, F, x: b.x, z: b.z, h: b.heading, l: b.l, stufe, zeit, lohn, wo: strasse && teil && strasse !== teil ? `${strasse}, ${teil}` : strasse || teil || 'da hinten' };
  }
  satz(o) { const m = o.zeit / 60; return `${o.F[FLUCHT.sie[o.typ] ?? 0]} ${AUTO[o.typ]}, ${o.wo}. ${['Zwei', 'Drei', 'Vier', 'Fünf', 'Sechs', 'Sieben', 'Acht'][max(0, min(6, round(m) - 2))]} Minuten, keine Beule.`; }
  async rede(telefon = false) {
    const { ctx } = this, { ui, player: P } = ctx; if (this.redet) return; const sag = (de) => { if (!telefon) this.manni()?.sage?.(de, 3.6); ui.subtitle?.(telefon ? 'Manni (am Telefon)' : MANNI.name, { de }, 3600); };
    if (!this.frei()) return void ui.toast({ de: 'Erst das andere zu Ende bringen.' }, { icon: 'auto' }); if (telefon && P.vehicle && Math.abs(P.vehicle.speed ?? 0) > 2.5) return void ui.toast({ de: 'Am Steuer telefonieren? Dafür gibt’s Punkte. Erst anhalten.' }, { icon: 'auto' });
    this.redet = true; P.lock('flucht'); try {
      if (this.phase) { const k = await ui.dialog({ name: MANNI.name, text: { de: this.phase === 'holen' ? `${aus(FLUCHT.wartet)} ${this.satz(this.o)}` : 'Du hast ihn doch schon! Was telefonierst du? FAHR!' }, options: [{ de: 'Bin dran' }, { de: 'Ich lass es' }] }); if (k === 1) this.ende('auf'); return; }
      if (ctx.traffic?.police?.active || ctx.traffic?.police?.f?.warnt()) return sag('Mit der Polizei im Rücken red ich nicht. Ich bin gar nicht da. Das hier ist ein Anrufbeantworter.'); if (this.pause > 0) return sag(`Erst mal Gras wachsen lassen. Frag in ${ceil(this.pause / 10) * 10} Sekunden noch mal.`);
      let erst = true; for (;;) { const o = this.angebot(); if (!o) return sag('Heute steht nichts rum, was ich brauchen könnte. Komm später wieder.'); const n = this.st.serie, k = await ui.dialog({ name: MANNI.name, text: [...(erst ? [{ de: this.st.n ? aus(FLUCHT.wieder) : FLUCHT.erst }] : []), { de: `${this.satz(o)} ${geld(o.lohn)} bar, für Tempo leg ich was drauf. ${o.stufe > 2 ? 'Der hat Alarm. Da kommt mehr als Bolle.' : 'Bolle bringt bestimmt wen mit.'}${n > 1 ? ` Ist dein ${n + 1}. am Stück.` : ''}` }], options: [{ de: `Mach ich (${'★'.repeat(o.stufe)})` }, { de: 'Hast du was anderes?' }, { de: 'Was suchst du sonst so?' }, { de: 'Nee, lass mal' }] }); erst = false; if (k === 0) { this.start(o); sag(aus(FLUCHT.los)); return; } if (k === 1) continue; if (k === 2) sag(this.s.hehler.wunsch()); return; }
    } finally { P.unlock('flucht'); this.redet = false; }
  }
  start(o) { this.o = o; this.phase = 'holen'; this.t = this.fern = 0; this.v = null; this.ecke = { x: o.x, z: o.z }; this.zuletzt = [o.typ]; this.ctx.map?.setRoute?.(o.x, o.z, { label: { de: AUTO[o.typ] } }); this.karte?.(); this.karte = this.ctx.map?.add?.({ id: M, art: 'auftrag', x: o.x, z: o.z, name: { de: `Fluchtwagen: ${AUTO[o.typ]}` }, icon: 'auto', farbe: '#b5392b', rang: 0, text: { de: `${this.satz(o)} Manni zahlt ${geld(o.lohn)}.` } }); this.takt = 0; this.ctx.bus.emit('ganoven:flucht', { art: 'start', stufe: o.stufe }); }
  /** Er sitzt drin: Uhr an, und irgendwo geht ein Fenster auf */
  geklaut() {
    const { ctx } = this, { o } = this, { ui } = ctx; if (o.klaut) return; o.klaut = true; this.phase = 'bringen'; o.rest = o.zeit; o.h0 = this.v.health ?? 100; this.karte?.(); this.karte = null; ui.subtitle?.(aus(['Frau im Fenster', 'Herr auf dem Balkon', 'Besitzer im Bademantel']), { de: aus(FLUCHT.ruf) }, 3200); ctx.audio?.play?.('horn', { pos: this.v.pos, vol: .7, rate: 1.2 }); this.s.nach(1.2, () => { if (this.phase === 'bringen' && this.o === o) ctx.traffic?.police?.f?.verlange(o.stufe, 'klau'); }); this.ziel(); this.takt = 0; ctx.bus.emit('ganoven:flucht', { art: 'geklaut' });
  }
  ziel() { this.ctx.map?.setRoute?.(HOF_.x, HOF_.z, { label: { de: 'Mannis Hof' } }); }
  verfolgt() { const B = this.ctx.traffic?.police; return !!B && (B.active || B.f.warnt()); }

  // --- läuft ---
  takten(dt) {
    this.pause = max(0, this.pause - dt); if (!this.phase) return; const { ctx, o } = this, { ui, player: P } = ctx, p = P.vehicle?.pos ?? P.pos; if (!this.frei() && !this.redet) return this.ende(ctx.rennen?.lauf ? 'auf' : 'still');
    if (this.phase === 'holen') {
      const d = weg(o, p); if (!this.v && d < 230) this.stelle(); if (this.v && (this.v.removed || this.v.wrack)) return this.ende('kaputt'); const v = this.v; ui.marker(M, { x: v?.pos.x ?? o.x, y: v ? v.pos.y + 2.2 : undefined, z: v?.pos.z ?? o.z, label: { de: AUTO[o.typ] }, icon: 'auto', color: '#b5392b' }); ui.objective({ de: `Hol für Manni: ${o.F[FLUCHT.sie[o.typ] ?? 0]} ${AUTO[o.typ]}, ${o.wo}` }, { title: { de: 'Fluchtwagen' } }); this.eigen = true; return;
    }
    const v = this.v; if (!v || v.removed || v.wrack || v.health <= 0 || (v.sinking ?? 0) > 3) return this.ende('kaputt'); if (!this.redet) o.rest -= dt; if (o.rest < -90) return this.ende('spaet'); const drin = P.vehicle === v, jagd = this.verfolgt(); if (!drin && weg(v.pos, p) > 350) return this.ende('auf');
    ui.marker(M, drin ? { x: HOF_.x, z: HOF_.z, label: { de: 'Mannis Hof' }, icon: 'muenze', color: '#7b4b94' } : { x: v.pos.x, y: v.pos.y + 2.2, z: v.pos.z, label: { de: 'Dein Fluchtwagen' }, icon: 'auto', color: '#b5392b' });
    ui.objective({ de: !drin ? 'Zurück in den Wagen' : jagd ? 'Häng die Polizei ab. Manni macht mit Blaulicht nicht auf.' : weg(p, HOF_) < 14 ? 'Anhalten und Manni den Wagen geben' : 'Bring den Wagen heil zu Mannis Hof' }, { title: { de: 'Fluchtwagen' } }); this.eigen = true; const s = max(0, ceil(o.rest)), b = this.beulen();
    ui.hud(M, [{ label: { de: 'Zeit' }, value: o.rest > 0 ? `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}` : 'zu spät', warn: o.rest < 20 }, { label: { de: 'Lohn' }, value: `${this.lohn().summe} €` }, { label: { de: 'Zustand' }, value: b < 6 ? 'wie neu' : b < 25 ? 'Kratzer' : b < 55 ? 'Beulen' : 'oje', bar: 1 - b / 100, warn: b > 55 }]); this.tafel = true;
  }
  stelle() { const { o } = this, W = this.ctx.world, v = this.v = this.ctx.vehicles.spawn(o.typ, o.x, o.z, o.h, { color: o.farbe, y: W.ground?.(o.x, o.z, W.height(o.x, o.z) + 1.2, .8)?.y }); if (v) { v.fluchtwagen = true; v.parked = true; } }
  beulen() { return max(0, min(100, (this.o.h0 ?? 100) - (this.v?.health ?? 100))); }
  lohn() { const { o } = this, beule = round(o.lohn * .5 * min(1, max(0, this.beulen() - 4) / 65) / 5) * 5, tempo = o.gesprungen ? 0 : round(max(0, min(1, o.rest / o.zeit * 1.6)) * 80 / 5) * 5, spaet = o.rest < 0 ? round(o.lohn * .4 / 5) * 5 : 0; return { beule, tempo, spaet, summe: max(20, o.lohn - beule + tempo - spaet) }; }
  /** Auf dem Hof (Hehler.gib) */
  async abgeben() {
    const { ctx } = this, { ui, player: P, vehicles, audio, save } = ctx, { v, o } = this, sag = (de) => { this.manni()?.sage?.(de, 3.6); ui.subtitle?.(MANNI.name, { de }, 3600); }; if (this.verfolgt()) return sag('Mit Blaulicht im Schlepptau? Fahr weiter! Ich kenn dich nicht!'); if (this.phase !== 'bringen' || this.redet) return;
    const L = this.lohn(); this.phase = 'fertig'; this.redet = true; P.lock('flucht'); try { P.unlock('flucht'); P.exit?.(true, true); ui.prompt('hehler', null); this.s.hehler.v = null; vehicles.remove(v); audio?.play?.('door', { vol: .7 }); this.st.n++; this.st.serie++; const neu = L.summe > this.st.best; if (neu) this.st.best = L.summe; this.s.verdient(L.summe, 'Fluchtwagen'); void save;
      ui.banner?.({ de: `${L.summe} €` }, { de: [`Lohn ${o.lohn} €`, L.tempo ? `Tempo +${L.tempo} €` : '', L.beule ? `Beulen −${L.beule} €` : '', L.spaet ? `zu spät −${L.spaet} €` : ''].filter(Boolean).join(' · ') }, { ms: 4200 }); sag(o.gesprungen ? 'Wie bist du denn so schnell … Weißt du was, ich will’s nicht wissen. Tempo zahl ich dafür nicht.' : L.beule > o.lohn * .25 ? aus(FLUCHT.beule) : L.spaet ? 'Zu spät! Der Kunde ist mit dem Bus gefahren. Mit dem BUS!' : aus(FLUCHT.gut)); } finally { this.redet = false; } this.ende('fertig', L.summe);
  }
  ende(art, lohn = 0) {
    if (!this.phase) return; const { ctx, v, o } = this, { ui, map } = ctx; this.phase = null; this.o = this.v = null; this.karte?.(); this.karte = null; map?.clearRoute?.(); ui.marker(M, null); ui.hud(M, null); if (this.eigen && !ctx.missionen?.lauf && !ctx.minigames?.active && !ctx.story?.active) ui.objective(null); this.eigen = false; if (v && !v.removed) { v.fluchtwagen = false; v.warVerkehr = true; if (ctx.player.vehicle !== v) ctx.traffic?.waisen?.push?.(v); }
    this.pause = art === 'fertig' ? PAUSE : art === 'auf' || art === 'still' ? 15 : 30; if (['strafe', 'kaputt', 'spaet'].includes(art)) this.st.serie = max(0, this.st.serie - 2); this.s.merke(); const t = FLUCHT.ende[art]; if (t) (art === 'strafe' ? (f) => this.s.nach(6, f) : (f) => f())(() => ui.toast({ de: aus(t) }, { icon: 'auto', ms: 5000 })); ctx.bus.emit('ganoven:flucht', { art, lohn, stufe: o?.stufe });
  }
  /** Zeile für „Krumme Dinger“ und „Arbeit“ */
  zeile() { const { o } = this; return this.phase ? ['Fluchtwagen: läuft', `${this.phase === 'holen' ? this.satz(o) : 'Unterwegs zu Manni.'} Antippen: reden oder aufgeben.`] : ['Fluchtwagen für Manni', this.pause > 0 ? `Gras wächst noch ${ceil(this.pause / 10) * 10} Sekunden.` : `Auto klauen, Polizei abhängen, heil abliefern. 150 bis 400 €.${this.st.best ? ` Bestes: ${this.st.best} €.` : ''}`]; }
}
