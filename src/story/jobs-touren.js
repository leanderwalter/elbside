// Jobs mit Menschen an Bord: Taxi, Linienbus, Flusstaxi, Rettungswagen.
// Jeder Job: { id, titel, icon, wo {x,z,h}, typen, anzeige (Text der Stellenanzeige), geld (Lohnangabe), regel (ein Satz), lauf(s) }
import { ZIELE } from './jobs-orte.js';
import { aus, wohin, LEUTE, TAXI, BUS, FLUSS, RETTUNG } from './jobs-texte.js';
import { uhr } from './jobs-kern.js';
import { LOHN } from './jobs-lohn.js';
const { hypot, abs, min, max, random, round, sin, cos, PI } = Math, prozent = (x) => `${round(x * 100)}\u00a0%`;
/** Fahrzeit in Sekunden: am Anfang gemütlich, später stramm */
const zeit = (s, weg, plus = 22, v0 = 7.2, v1 = 11.5) => weg / (v0 + (v1 - v0) * s.schwer) + plus - 8 * s.schwer;

/** Während der Fahrt: ein paar Sätze von hinten, ein Satz bei jedem Rempler */
function geplauder(s, name, mitte, rumms) { let t = 9 + random() * 8, n = 2, pause = 0; s.beiRumms = () => { if (pause > 0) return; pause = 7; s.sag(name, aus(rumms)); }; return (dt) => { pause -= dt; if (n > 0 && abs(s.v.speed) > 4 && (t -= dt) <= 0) { n--; t = 20 + random() * 16; pause = 4; s.sag(name, aus(mitte)); } }; }
/** Ziel aus der Ortsliste in einem Entfernungsband, sonst irgendein Straßenrand */
function ziel(s, von, bis, aus_ = []) {
  const p = s.v.pos, L = ZIELE.filter((z) => { const d = hypot(z.x - p.x, z.z - p.z); return d > von && d < bis && !aus_.includes(z.id); }); for (let n = 0; n < 6 && L.length; n++) { const z = L.splice(random() * L.length | 0, 1)[0], weg = s.strecke(p, z); if (weg != null && weg < bis * 2.4) return { ...z, weg }; } const b = s.bord(p.x, p.z, von, bis); return b ? { id: '', name: b.name === 'Straße ohne Namen' ? 'ein Haus um drei Ecken' : b.name, x: b.s.x, z: b.s.z, weg: b.weg } : null;
}

export const taxi = {
  id: 'taxi', titel: 'Taxi', icon: 'auto', wo: { x: 1412.5, z: -113.3, h: -1.32 }, typen: ['taxi'], geld: '4 € plus Strecke plus Laune',
  anzeige: 'Taxi sucht Hintern für Fahrersitz. Du redest nicht viel, das übernehmen die Fahrgäste.', regel: 'Hol Leute am Straßenrand ab und bring sie rechtzeitig ans Ziel. Sanft fahren gibt mehr Trinkgeld.',
  async lauf(s) {
    await s.dienstwagen(this.typen, { wo: this.wo, text: 'Hol dir das Taxi.' }); let letztes = [];
    for (;;) {
      const p = s.v.pos, b = s.bord(p.x, p.z, 90, 230 + 330 * s.schwer) ?? s.bord(p.x, p.z, 60, 800); if (!b) { await s.warte(2); continue; } const [name, outfit] = aus(LEUTE), f = s.figur({ x: b.x, z: b.z, h: b.h, outfit }); if (!f) { await s.warte(2); continue; } f.p.play?.('wave');
      const r = await s.hin({ x: b.s.x, z: b.s.z, r: 9, label: name, text: `Ein Fahrgast wartet: ${name}, ${b.name}.`, zeit: zeit(s, b.weg, 45), abbruch: 25, icon: 'person' }); if (r.weg) { s.weg(f); s.patzer('Der Fahrgast ist gelaufen.'); continue; }
      f.p.play?.('idle'); await s.rein(f); const wunsch = s.runde < 1 || random() < .5 ? 'an' : random() < .5 ? 'eile' : 'sanft', bis = 500 + 420 * min(s.runde, 9), Z = ziel(s, 260 + 90 * min(s.runde, 8), bis + 400, letztes); if (!Z) { s.raus(f); await s.warte(2); continue; } letztes = [Z.id, ...letztes].slice(0, 5);
      s.neu(); s.empfindlich = wunsch === 'sanft' ? 3.6 : 5.4; s.sag(name, aus(TAXI[wunsch], wohin(Z.name)), 4600); const T = zeit(s, Z.weg, 30) * (wunsch === 'eile' ? .84 : wunsch === 'sanft' ? 1.3 : 1.08), rede = geplauder(s, name, TAXI.mitte, TAXI.rumms); let hz = 0;
      const e = await s.hin({ x: Z.x, z: Z.z, r: 12, label: Z.name, text: `Fahr zum Ziel: ${Z.name}.${wunsch === 'eile' ? ' Der Fahrgast hat es eilig.' : wunsch === 'sanft' ? ' Ganz sanft, bitte.' : ''}`, zeit: T, abbruch: 40, bei: (dt) => { rede(dt); if ((hz -= dt) <= 0) { hz = .3; s.zeile('laune', { label: { de: wunsch === 'sanft' ? 'Fracht' : 'Laune' }, value: prozent(s.ruhe), bar: s.ruhe, warn: s.ruhe < .4 }); } } }); s.zeile('laune', null); s.beiRumms = null; s.empfindlich = null;
      if (e.weg) { s.sag(name, aus(TAXI.weg)); s.raus(f); s.patzer('Fahrgast ausgestiegen, ohne zu zahlen.'); await s.warte(2.5); continue; }
      const gut = !e.spaet && s.ruhe > .45, eil = wunsch === 'eile' ? 1.35 : wunsch === 'sanft' ? 1.25 : 1; s.raus(f, null, null); s.sag(name, aus(e.spaet ? TAXI.spaet : gut ? TAXI.gut : TAXI.rumms)); s.gut({ titel: Z.name, lohn: (LOHN.taxi.fest + Z.weg / 1000 * LOHN.taxi.km) * eil * (e.spaet ? .6 : 1), trink: e.spaet ? 0 : max(0, s.ruhe - .35) * (LOHN.taxi.laune + Z.weg / 500) * eil }); await s.warte(2.8);
    }
  },
};

export const bus = {
  id: 'bus', titel: 'Linienbus', icon: 'uhr', wo: { x: 1244, z: -244.7, h: -2.19 }, typen: ['bus'], schritt: .15, geld: '4 € je Halt, pünktlich mehr',
  anzeige: 'Bus da, Lenkrad frei. Der Plan ist gedruckt, die Stadt ist aus Kopfstein. Einer von beiden gibt nach.', regel: 'Halte an jeder Haltestelle und fahr nach Plan ab. Zu früh ist auch falsch.',
  async lauf(s) {
    const T = s.ctx.traffic, L = (T?.lines ?? []).filter((l) => l.halte?.length > 2); let linie = L[0]; if (L.length > 1) { const i = await s.frage({ name: 'Leitstelle', text: 'Welche Linie willst du? Die Fahrgäste sind überall gleich, nur die Kurven sind anders.', options: L.map((l) => ({ de: `Linie ${l.nr}: ${l.name}, ${l.halte.length} Halte` })) }); linie = L[i] ?? L[0]; }
    linie ??= (() => { const w = this.wo, H = s.ctx.world.pois('bus_stop').filter((p) => p.n && hypot(p.x - w.x, p.z - w.z) < 2200); let a = w; const R = []; while (H.length && R.length < 10) { H.sort((p, q) => hypot(p.x - a.x, p.z - a.z) - hypot(q.x - a.x, q.z - a.z)); a = H.find((p) => hypot(p.x - a.x, p.z - a.z) > 200) ?? H[0]; H.splice(H.indexOf(a), 1); R.push({ name: String(a.n).replace(/^(Lutherstadt )?Wittenberg,?\s*/, ''), x: a.x, z: a.z }); } return { nr: '9', name: 'Ersatzverkehr', halte: R }; })(); if (!linie.halte.length) throw new Error('keine Haltestellen');
    await s.dienstwagen(this.typen, { wo: this.wo, text: `Hol dir den Bus. Linie ${linie.nr}, ${linie.name}.`, farbe: undefined }); const H = linie.halte, v = s.v; let k = 0, m = 1e9; H.forEach((h, i) => { const d = hypot(h.x - v.pos.x, h.z - v.pos.z); if (d < m) { m = d; k = i; } }); const an = []; let plan = s.zeit, voll = 0; s.empfindlich = 4.2; s.neu();
    const platz = [[.72, 1.02, .4], [-.72, 1.02, 1.3], [.72, 1.02, 2.2], [-.72, 1.02, .2], [.72, 1.02, -1.2], [-.72, 1.02, 2.6]]; const tafel = () => { const d = plan - s.zeit; s.zeile('plan', { label: { de: d >= 0 ? 'Abfahrt in' : 'Verspätung' }, value: uhr(abs(d)), warn: d < -20, bar: d >= 0 ? min(1, d / 60) : 0 }); }; let pause = 0; s.beiRumms = () => { if (an.length && s.zeit > pause) { pause = s.zeit + 7; s.sag('Von hinten', aus(BUS.rumms)); } };
    for (;;) {
      const h = H[k], n = H[(k + 1) % H.length], weg = s.strecke(v.pos, h) ?? hypot(h.x - v.pos.x, h.z - v.pos.z) * 1.4; plan = max(plan, s.zeit) + weg / (6.4 + 3.4 * s.schwer) + 14 - 5 * s.schwer; const D = this.steig(s, h), W = []; for (let i = 0, z = 1 + (random() * (1.6 + 1.4 * s.schwer) | 0); i < z; i++) { const f = s.figur({ x: D.x + D.tx * (i * .9 - .6), z: D.z + D.tz * (i * .9 - .6), h: D.h, outfit: aus(LEUTE)[1] }); if (f) W.push(f); } let hz = 0;
      const r = await s.hin({ x: D.sx, z: D.sz, r: 8.5, label: h.name, text: `Linie ${linie.nr}: nächster Halt ${h.name}, danach ${n.name}.`, icon: 'uhr', bei: (dt) => { if ((hz -= dt) <= 0) { hz = .4; tafel(); } }, abbruch: 1e9 }); void r; const diff = s.zeit - plan; plan = min(plan, s.zeit + 20);
      if (diff > 75) { s.sag('An der Haltestelle', aus(BUS.spaet)); for (const f of W) s.weg(f); plan = s.zeit; k = (k + 1) % H.length; s.patzer(`${round(diff)} Sekunden zu spät. Der Takt ist hin.`); s.neu(); continue; }
      // Türen auf: aussteigen, einsteigen
      s.ctx.audio?.play?.('door', { pos: v.pos, vol: .6, rate: .7 }); for (const f of an.filter(() => random() < .45 || an.length > 5)) { an.splice(an.indexOf(f), 1); s.raus(f, { x: D.x, z: D.z }); await s.warte(.5); } let ein = 0; for (const f of W) { const q = platz.find((p) => !an.some((g) => g.platz === p)); if (!q) { f.p.say?.('Voll? Dann nehm ich den nächsten.', 3); s.leute.gehe(f, { x: D.x + D.tx * 9, z: D.z + D.tz * 9 }); f.fest = false; f.weg = 6; f.t = 0; continue; } f.platz = q; an.push(f); ein++; await s.rein(f, q, 2.2); } if (ein && random() < .55) s.sag('Fahrgast', aus(BUS.rein)); voll += ein;
      // nach Plan abfahren: vorher losfahren ist frech
      const frueh = plan - s.zeit; let zuFrueh = false; if (frueh > 2) { s.ctx.ui.objective?.({ text: { de: 'Du bist vor dem Plan. Warte mit offenen Türen, bis die Uhr auf null steht.' }, title: { de: s.job.titel } }); await s.bis((dt) => { tafel(); void dt; if (hypot(v.pos.x - D.sx, v.pos.z - D.sz) > 14) { zuFrueh = true; return true; } return s.zeit >= plan; }); }
      const spaet = diff > 18; if (zuFrueh) s.sag('Fahrgast', aus(BUS.frueh)); else s.sag('Fahrgast', aus(spaet ? BUS.spaet : BUS.gut)); s.gut({ titel: h.name, lohn: LOHN.bus.fest + ein * LOHN.bus.ein + an.length * LOHN.bus.an + (zuFrueh || spaet ? 0 : LOHN.bus.plan), trink: s.ruhe > .7 && !zuFrueh && !spaet ? 1 + random() * 1.5 : 0, text: zuFrueh ? 'Zu früh abgefahren, kein Pünktlichkeitsgeld.' : spaet ? 'Zu spät, kein Pünktlichkeitsgeld.' : null }); if (zuFrueh) s.kombo = max(1, s.kombo - .5);
      k = (k + 1) % H.length; if (s.runde % H.length === 0) { s.gut({ titel: `Runde ${s.runde / H.length} auf Linie ${linie.nr}`, lohn: LOHN.bus.runde }); s.runde--; }
    }
  },
  /** Haltepunkt auf der Straße und Platz der Wartenden am Rand */
  steig(s, h) { const { world } = s.ctx, q = world.roads.nearest(h.x, h.z, 40, (e) => e.c >= 2 && e.c <= 6 && e.w > 3.4); if (!q) return { x: h.x, z: h.z, sx: h.x, sz: h.z, h: 0, tx: 1, tz: 0 }; const dx = h.x - q.x, dz = h.z - q.z, k = (dx * cos(q.heading) - dz * sin(q.heading)) >= 0 ? 1 : -1, w = q.edge.w / 2, nx = cos(q.heading) * k, nz = -sin(q.heading) * k; let o = w + 1.5; for (const e of [w + 1.5, w + 1, w + 2.4, w + 3.2]) if (!world.collideCircle(q.x + nx * e, q.z + nz * e, .4, world.height(q.x + nx * e, q.z + nz * e), 1.7, .3).hit) { o = e; break; } return { x: q.x + nx * o, z: q.z + nz * o, sx: q.x + nx * max(0, w - 1.6), sz: q.z + nz * max(0, w - 1.6), h: Math.atan2(nx, nz), tx: -sin(q.heading), tz: -cos(q.heading) }; },
};

export const fluss = {
  id: 'fluss', titel: 'Flusstaxi', icon: 'boot', wo: null, typen: ['motorboot'], geld: '4 € plus Fahrt, trocken mehr',
  anzeige: 'Flusstaxi braucht Steuermann oder Steuerfrau. Keine Ampeln, kein Stau, dafür Enten mit Vorfahrt.', regel: 'Bring Leute von Steg zu Steg. Wellen und Rempler machen nasse Füße, und nasse Füße zahlen nicht.',
  stege(ctx) { return (ctx.boats?.stege ?? []).filter((g) => !/teich|schwan/i.test(g.id + g.name)); },
  platz(ctx) { const L = this.stege(ctx), p = ctx.player?.pos ?? { x: 0, z: 700 }; let b = null, m = 1e9; for (const g of L) { const d = hypot(g.x - p.x, g.z - p.z); if (d < m) { m = d; b = g; } } return b ? { x: b.x, z: b.z, h: b.heading } : null; },
  anleger(ctx, g) { const E = g.end, l = hypot(E.x - g.x, E.z - g.z) || 1, fx = (E.x - g.x) / l, fz = (E.z - g.z) / l; let q = { x: E.x + fx * 4, z: E.z + fz * 4 }; for (const [a, b] of [[3.4, 0], [5, 0], [0, 3.6], [0, -3.6], [7, 0]]) { const x = E.x + fx * a - fz * b, z = E.z + fz * a + fx * b; if (ctx.world.waterDepth(x, z) > .6) { q = { x, z }; break; } } return { ...q, y: ctx.world.waterLevel(q.x, q.z) ?? 0, px: E.x - fx * 1.2, pz: E.z - fz * 1.2, h: Math.atan2(-fx, -fz) }; },
  async lauf(s) {
    const { ctx } = s, L = this.stege(ctx); if (L.length < 2) { ctx.ui.toast({ de: 'Heute ist kein Steg frei. Der Fluss hat sich krankgemeldet.' }); return; } const pv = ctx.player.pos; let hier = L.reduce((a, g) => hypot(g.x - pv.x, g.z - pv.z) < hypot(a.x - pv.x, a.z - pv.z) ? g : a);
    if (!(ctx.player.vehicle?.type === 'motorboot')) { const A = this.anleger(ctx, hier), da = ctx.vehicles.nearest(A.x, A.z, 26, (v) => v.type === 'motorboot' && !v.driver); s.nimmt(da ?? ctx.vehicles.spawn('motorboot', A.x, A.z, A.h + PI / 2, { color: '#d9a441' })); await s.steigEin(s.v, `Dein Flusstaxi liegt am Steg ${hier.name}.`); } else await s.dienstwagen(this.typen); s.empfindlich = 6.5;
    for (;;) {
      if (s.runde || hypot(hier.x - s.v.pos.x, hier.z - s.v.pos.z) > 60) { const N = L.filter((g) => g !== hier).sort((a, b) => hypot(a.x - s.v.pos.x, a.z - s.v.pos.z) - hypot(b.x - s.v.pos.x, b.z - s.v.pos.z)); hier = N[random() * min(2 + (s.runde > 3), N.length) | 0] ?? hier; } const A = this.anleger(ctx, hier), [name, outfit] = aus(LEUTE), f = s.figur({ x: A.px, z: A.pz, y: hier.y, h: A.h + PI, outfit }); f?.p.play?.('wave'); const d0 = hypot(A.x - s.v.pos.x, A.z - s.v.pos.z);
      const r = await s.hin({ ...A, r: 6.5, label: `${name}, ${hier.name}`, text: `Ein Fahrgast wartet: ${name}, ${hier.name}.`, zeit: d0 * 1.2 / (6 + 4 * s.schwer) + 45, abbruch: 30, icon: 'boot', weg: false }); if (r.weg) { s.weg(f); s.patzer('Dem Fahrgast war das Warten zu nass.'); continue; } f?.p.play?.('idle'); await s.rein(f, null, 1.5);
      const F = L.filter((g) => g !== hier && hypot(g.x - hier.x, g.z - hier.z) > 60).sort((a, b) => hypot(a.x - hier.x, a.z - hier.z) - hypot(b.x - hier.x, b.z - hier.z)), Z = F[random() * min(F.length, 2 + (s.runde / 2 | 0)) | 0]; if (!Z) { s.raus(f); return; } const B = this.anleger(ctx, Z), weg = hypot(B.x - A.x, B.z - A.z) * 1.2; s.neu(); s.sag(name, aus(FLUSS.an, wohin(Z.name)), 4600); const rede = geplauder(s, name, FLUSS.mitte, FLUSS.nass); let hz = 0;
      const e = await s.hin({ ...B, r: 6.5, label: Z.name, text: `Leg an: ${Z.name}. Trocken, wenn’s geht.`, zeit: weg / (6.5 + 4.5 * s.schwer) + 35 - 10 * s.schwer, abbruch: 40, icon: 'boot', weg: false, bei: (dt) => { rede(dt); if ((hz -= dt) <= 0) { hz = .3; s.zeile('laune', { label: { de: 'Trocken' }, value: prozent(s.ruhe), bar: s.ruhe, warn: s.ruhe < .4 }); } } }); s.zeile('laune', null); s.beiRumms = null; hier = Z;
      if (e.weg) { s.sag(name, aus(TAXI.spaet)); this.aus(s, f, B, Z); s.patzer('Der Fahrgast ist ausgestiegen und nimmt nächstes Mal den Bus.'); await s.warte(2.5); continue; } this.aus(s, f, B, Z); s.sag(name, aus(s.ruhe > .5 ? FLUSS.gut : FLUSS.nass)); s.gut({ titel: Z.name, lohn: (LOHN.fluss.fest + weg / 1000 * LOHN.fluss.km) * (e.spaet ? .6 : 1), trink: e.spaet ? 0 : max(0, s.ruhe - .4) * (3 + weg / 500) }); await s.warte(2.8);
    }
  },
  aus(s, f, B, Z) { if (!f?.sitzt) return; s.raus(f, { x: Z.x, z: Z.z }); Object.assign(f, { x: B.px, z: B.pz, y: Z.y, yt: Z.y }); s.leute.stellen(f); },
};

const KH = ZIELE.find((z) => z.id === 'krankenhaus') ?? { x: 887.4, z: -427.4, name: 'Krankenhaus' };
export const rettung = {
  id: 'rettung', titel: 'Rettungswagen', icon: 'herz', wo: { x: -200.8, z: -486.3, h: 1.93 }, typen: ['krankenwagen'], geld: '5 € plus Strecke, sanft mehr',
  anzeige: 'Rettungswagen sucht ruhige Hände. Es ist nie schlimm. Aber es ist immer laut.', regel: 'Blaulicht an, Patient holen, ins Krankenhaus fahren. Schnell hin, sanft zurück. Die Hupe schaltet die Sirene aus.',
  async lauf(s) {
    await s.dienstwagen(this.typen, { wo: this.wo, text: 'Hol dir den Rettungswagen.' });
    for (;;) {
      const p = s.v.pos, m = 380 + 2300 * s.schwer, b = s.bord(p.x, p.z, 220, m) ?? s.bord(KH.x, KH.z, 200, 1400); if (!b) { await s.warte(2); continue; } const [text, outfit] = aus(RETTUNG.not), f = s.figur({ x: b.x, z: b.z, h: b.h, outfit }); f?.p.play?.('wave'); s.v.siren = true; s.ctx.bus.emit('vehicle:siren', { v: s.v, on: true }); s.sag('Leitstelle', text, 5200);
      const r = await s.hin({ x: b.s.x, z: b.s.z, r: 10, label: 'Patient', text: `Einsatz: ${b.name}.`, zeit: zeit(s, b.weg, 34, 8.5, 14), abbruch: 40, icon: 'herz', farbe: '#b5392b' }); if (r.weg) { s.weg(f); s.v.siren = false; s.patzer('Die Nachbarin war schneller. Mit einem Pflaster.'); continue; } f?.p.play?.('idle'); await s.halte(1.6, 'Trage raus'); await s.rein(f, null, 1.3);
      const weg = s.strecke(s.v.pos, KH) ?? 1500; s.neu(); s.empfindlich = 3.9; const rede = geplauder(s, 'Patient', RETTUNG.mitte, RETTUNG.rumms); let hz = 0; const e = await s.hin({ ...KH, y: undefined, r: 14, label: 'Krankenhaus', text: 'Jetzt sanft ins Krankenhaus. Der Patient zählt die Kurven mit.', zeit: zeit(s, weg, 40, 7.6, 12), abbruch: 60, icon: 'herz', farbe: '#b5392b', bei: (dt) => { rede(dt); if ((hz -= dt) <= 0) { hz = .3; s.zeile('laune', { label: { de: 'Patient' }, value: s.ruhe > .75 ? 'summt' : s.ruhe > .45 ? 'brummt' : 'jammert', bar: s.ruhe, warn: s.ruhe < .4 }); } } }); s.zeile('laune', null); s.beiRumms = null; s.empfindlich = null; s.v.siren = false;
      s.raus(f); if (e.weg) { s.patzer('Der Patient ist unterwegs von selbst gesund geworden. Aus Langeweile.'); await s.warte(2.5); continue; } s.sag('Patient', aus(s.ruhe > .5 ? RETTUNG.gut : RETTUNG.rumms)); s.gut({ titel: 'Patient abgeliefert', lohn: (LOHN.rettung.fest + (b.weg + weg) / 1000 * LOHN.rettung.km) * (e.spaet ? .6 : 1), trink: max(0, s.ruhe - .4) * LOHN.rettung.sanft }); await s.warte(2.8);
    }
  },
};
