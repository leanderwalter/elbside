// Zusammen spielen: bis zu drei Leute in derselben Stadt, jeder an seinem Gerät. ctx.zusammen
//   Der Raum (raum.js) sagt, wer dabei ist; mitspieler.js zeigt die anderen; zusammen-blatt.js ist das Blatt im Menü. Verkehr, Passanten, Polizei, Geld und Aufträge hat jeder für sich.
//   oeffne(), trittBei(code), verlasse(), hin(id), winke(); an (verbunden oder dabei), leute: Map id -> Mitspieler, liste() fürs Menü und den Stadtplan
// Solange niemand auf „Neues Spiel öffnen“ oder „Mitspielen“ getippt hat, tut dieses System nichts: keine Verbindung, kein nachgeladener Quelltext, kein Aufwand je Bild.
import './zusammen.css';
import { neuerCode, codeAus, istCode, packe, leer, POSEN, F, name, fahrzeug, teileVon, farbe } from './paket.js';
import { html as blattHtml, da as blattDa } from './zusammen-blatt.js';
import { FOLGE } from '../player/waffen-arten.js';

const klemm = (v, a, b) => v < a ? a : v > b ? b : v, wrap = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2)), wait = (ms) => new Promise((r) => setTimeout(r, ms)), t = (s) => typeof s === 'string' ? s : s?.de ?? '', ROLLT = ['car', 'truck', 'bus', 'moto', 'bike'], TAKT = .0635, TAKT_NAH = .0315 /* Fahrzeuge nah beieinander: doppelt so oft, damit Stöße auf beiden Seiten zusammenpassen */, WARTEN = 25;
const NAMEN = ['Kurvenkarl', 'Gurkenlutz', 'Elbratte', 'Brezelberta', 'Butterbrot', 'Knalltüte', 'Pfützenpaul', 'Käsekuchen', 'Thesenthea', 'Schraubenuwe', 'Bockwurst', 'Kleingeld', 'Möwenmoni', 'Zündkerze', 'Senfglas', 'Moped-Mandy'];
const GRUND = { spiel: 'spielt', mission: 'hat einen Auftrag', rennen: 'fährt ein Rennen', kapitel: 'steckt in der Geschichte', menue: 'ist im Menü', bus: 'fährt Bus', taxi: 'fährt Taxi', zug: 'fährt Zug', haus: 'ist drinnen', pause: 'macht Pause' }, Q = new URLSearchParams(location.search), TEST = Q.has('test');
const merk = { get() { try { return JSON.parse(sessionStorage.getItem('elbside.raum')); } catch { return null; } }, set(v) { try { v ? sessionStorage.setItem('elbside.raum', JSON.stringify(v)) : sessionStorage.removeItem('elbside.raum'); } catch { /* dann eben nicht */ } } };

class Zusammen {
  id = 'zusammen'; an = false; raum = null; leute = new Map(); code = ''; eingabe = ''; meldung = ''; vergangen = new Map();
  init(ctx) {
    this.ctx = ctx; this.z = leer(); this.fest = leer(); this.blatt = { html: (m, H) => blattHtml(this, m, H), da: (m) => blattDa(this, m) }; this.nummern = new WeakMap(); this.naechsteNr = 1; this.uhr = 0; this.acc = 0; this.tutS = ''; this.fzS = ''; this.mitName = new Map();
    const g = merk.get(), u = codeAus(Q.get('raum')); this.angebot = istCode(u) ? { code: u, wieder: g?.code === u, wirt: g?.code === u && !!g.wirt } : istCode(g?.code) ? { code: g.code, wieder: true, wirt: !!g.wirt } : null; if (this.angebot) this.eingabe = this.angebot.code;
    const { bus } = ctx, weiter = () => { this.z.sprung = this.z.sprung + 1 & 255; }; bus.on('player:teleport', weiter); bus.on('play', () => { this.platzda = performance.now() + 12000; }); bus.on('vehicle:rescue', ({ v }) => { if (v === ctx.player?.vehicle) weiter(); }); this.knalle = []; bus.on('waffe:knall', (e) => this.#knallt(e)); bus.on('edition', () => { if (!this.an) return; this.#adresse(); this.raum?.melde(); this.#neu(); });
    document.addEventListener('visibilitychange', () => { if (this.an && document.hidden) this.#lebenszeichen(); });
  }
  get ich() { let n = this.ctx.save.get('zusammen.name'); if (!n) this.ctx.save.set('zusammen.name', n = NAMEN[Math.random() * NAMEN.length | 0]); return name(n); }
  set ich(n) { n = name(n, ''); if (!n || n === this.ich) return; this.ctx.save.set('zusammen.name', n); this.raum?.melde(); }
  wuerfle() { const alt = this.ich; let n = alt; while (n === alt) n = NAMEN[Math.random() * NAMEN.length | 0]; this.ich = n; return n; }
  get edition() { const e = this.ctx.edition; return e.eigen ?? e.id; }
  /** Einladungslink: diese Adresse, dazu Raum und Edition */
  link() { const q = new URLSearchParams({ raum: this.code, edition: this.edition }); if (TEST) for (const k of ['test', 'netz', 'q', 'verzug']) if (Q.has(k)) q.set(k, Q.get(k)); return `${location.origin}${location.pathname}?${q}`; }

  // ---------------------------------------------------------------- Rein und raus
  oeffne() { return this.#los(neuerCode(), true); }
  trittBei(c, wirt = false) { c = codeAus(c); if (!istCode(c)) return this.#sag('Der Code hat sechs Zeichen. Da fehlt noch was.'); return this.#los(c, wirt); }
  async #los(code, wirt) {
    if (this.an) await this.verlasse(true); this.an = true; this.code = code; this.meldung = ''; this.netz = this.netzS = null; this.seit = performance.now(); this.warWer = false; merk.set({ code, wirt }); this.#adresse(); this.leise = performance.now() + 1500; const nr = this.lauf = (this.lauf ?? 0) + 1; this.#neu();
    try { const [{ Raum }, M] = await Promise.all([import('./raum.js'), import('./mitspieler.js'), this.abschied]); if (nr !== this.lauf || !this.an) return; this.M = M;
      const R = this.raum = new Raum({ code, wirt, wieder: !!this.angebot?.wirt && this.angebot.code === code, wiederda: !!this.angebot?.wieder && this.angebot.code === code, lokal: TEST && Q.get('netz') === 'lokal', verzug: TEST ? klemm(+Q.get('verzug') || 0, 0, 1000) : 0, wer: () => ({ n: this.ich, ed: this.edition }), zeit: () => this.#zeitAn(), an: { liste: () => R === this.raum && this.#abgleich(), name: (id) => R === this.raum && this.#umbenannt(id), post: (id, d) => R === this.raum && this.#post(id, d), phase: (p) => R === this.raum && this.#phase(p), netz: (a) => { if (R === this.raum) { this.netz = a; this.#neu(); } } } }); await R.los();
    } catch (e) { console.warn('[zusammen]', e); if (nr === this.lauf) { this.meldung = 'Das hat nicht geklappt. Ist das Internet da?'; this.verlasse(true); } }
  }
  async verlasse(still = false) {
    const R = this.raum; this.lauf = (this.lauf ?? 0) + 1; this.raum = null; this.an = false; for (const m of this.leute.values()) m.dispose(); this.leute.clear(); this.mitName.clear(); this.vergangen.clear(); this.tutS = this.fzS = ''; this.#keinWink(); clearInterval(this.puls); this.puls = 0; if (!still || !this.meldung) { merk.set(null); this.angebot = null; } this.code = ''; this.#adresse(); this.#neu(); await (this.abschied = R?.weg());
  }
  #sag(s) { this.meldung = s; this.#neu(); }
  #adresse() { try { const q = new URLSearchParams(location.search), alt = q.get('raum'); if (this.code) { q.set('raum', this.code); q.set('edition', this.edition); } else q.delete('raum'); if (alt !== q.get('raum')) history.replaceState(history.state, '', (q.size ? '?' + q : location.pathname) + location.hash); } catch { /* nur Bequemlichkeit */ } }
  #phase(p) {
    if (p === 'voll' || p === 'alt') { this.meldung = p === 'voll' ? 'Da sind schon drei Leute drin, mehr passen nicht in die Stadt. Macht einfach ein zweites Spiel auf.' : 'Ihr habt verschiedene Fassungen vom Spiel. Ladet beide die Seite neu, dann passt es.'; this.ctx.ui.toast({ de: this.meldung }, { icon: 'person', ms: 7000 }); const s = this.meldung; this.verlasse(true).then(() => { if (!this.an) { merk.set(null); this.angebot = null; this.meldung = s; this.#neu(); } }); return; }
    if (p === 'fehler') { const a = this.raum?.fehler; this.meldung = a === 'unsicher' ? 'Zusammen spielen geht nur über eine sichere Adresse, also mit https am Anfang.' : a === 'alt' ? 'Dieser Browser kann keine Direktverbindung. Mit einem aktuellen Chrome, Firefox oder Safari geht es.' : 'Keine Verbindung ins Internet. Schau kurz nach dem WLAN und versuch es noch mal.'; const s = this.meldung; this.verlasse(true).then(() => { this.meldung = s; this.#neu(); }); return; } if (p === 'drin') this.puls ||= setInterval(() => { if (document.hidden) this.#lebenszeichen(); }, 1000); this.#neu();
  }

  // ---------------------------------------------------------------- Wer ist da
  #abgleich() {
    const R = this.raum, { ui } = this.ctx; if (!R || !this.M) return; const da = new Set(); for (const q of R.phase === 'drin' ? R.liste : []) { if (q.id === R.ich) { this.platz = q.platz; continue; } const P = R.person(q.id); if (!P || P.name == null) continue; da.add(q.id); const m = this.leute.get(q.id); if (m) { m.umfaerben(q.platz); continue; }
      const n = new this.M.Mitspieler(this.ctx, q.id, this.#eindeutig(P.name), q.platz); this.leute.set(q.id, n); this.warWer = true; this.netz = null; const w = this.vergangen.get(P.name), kurz = w && performance.now() - w < 60000; this.vergangen.delete(P.name); if (this.angebot) this.angebot = null; ui.toast({ de: performance.now() < this.leise ? `${n.name} ist auch da.` : kurz ? `${n.name} ist wieder da.` : `${n.name} ist da.` }, { icon: 'person' }); this.ctx.audio?.play?.('chime', { vol: .5 }); this.fzS = this.tutS = ''; this.acc = 1; }
    for (const [id, m] of this.leute) if (!da.has(id)) { this.vergangen.set(R.person(id)?.name ?? m.name, performance.now()); m.dispose(); this.leute.delete(id); ui.toast({ de: `${m.name} ist weg.` }, { icon: 'person' }); } if (!this.leute.size) this.#keinWink(); this.#neu();
  }
  #eindeutig(n) { const h = new Set([this.ich, ...[...this.leute.values()].map((m) => m.name)]); if (!h.has(n)) return n; for (let i = 2; i < 9; i++) { const s = `${[...n].slice(0, 12).join('')} ${i}`; if (!h.has(s)) return s; } return n; }
  #umbenannt(id) { const m = this.leute.get(id), P = this.raum?.person(id); if (m && P?.name) { if (m.name !== P.name && !m.name.startsWith(P.name + ' ')) m.name = this.#eindeutig(P.name); this.#neu(); } else this.#abgleich(); }
  /** fürs Blatt: [{ id, name, farbe, zeile, ich, da }] */
  liste() { const R = this.raum; if (R?.phase !== 'drin') return []; return R.liste.map((q) => { const ich = q.id === R.ich, m = this.leute.get(q.id), P = R.person(q.id); return { id: q.id, ich, name: ich ? this.ich : m?.name ?? P?.name ?? 'Jemand', platz: q.platz, farbe: this.M.FARBEN[q.platz].c, da: ich || !!m, wirt: q.id === R.wirt, ed: ich ? this.edition : P?.ed, coup: !ich && !!m && !!this.ctx.missionen?.gemeinsam?.partner(null).some((x) => x.id === q.id && x.i < this.ctx.missionen.alle.get(x.m).szenen.length - 1), zeile: ich ? 'Das bist du' : m ? this.#wasTut(m) : 'Verbindung wird aufgebaut' }; }); }
  /** andere Edition als der, der das Spiel geöffnet hat? -> dessen Edition, sonst null */
  get falscheEdition() { const R = this.raum; if (R?.phase !== 'drin') return null; const w = R.wirt === R.ich ? null : R.person(R.wirt)?.ed; return w && w !== this.edition ? w : null; }
  #wasTut(m) { const T = m.tut; if (T?.a) return T.text; if (m.S?.f & F.pause) return GRUND.pause; if (!m.da) return 'gerade nicht zu sehen'; const v = m.S.art === 1 ? m.v : null; return v ? `unterwegs: ${t(v.def?.name ?? v.name)}` : 'zu Fuß unterwegs'; }
  #neu() { const m = this.ctx.menu; if (m?.open && m.screen === 'zusammen') this.auffrischen?.(); }

  // ---------------------------------------------------------------- Post
  #post(id, d) {
    const m = this.leute.get(id); if (!m) return; if (d instanceof Uint8Array) return void m.nimm(d);
    if (d.k === 'knall') { const L = (m.knalle ??= []); while (L.length && L[0] < performance.now() - 2000) L.shift(); if (L.length >= 5 || ![d.x, d.y, d.z].every(Number.isFinite) || Math.hypot(d.x - this.ctx.player.pos.x, d.z - this.ctx.player.pos.z) > 600) return; L.push(performance.now()); const r = Number.isFinite(d.r) ? klemm(d.r, 3, 14) : 7; this.ctx.waffe?.flug?.bumm?.({ x: d.x, y: d.y, z: d.z }, r, d.r > 0 && r < 8 ? 'boeller' : 'boom'); return; } /* sein Auto oder seine Rakete: hier nur zu sehen und zu hören, höchstens fünf je 2 s */
    if (d.k === 'fz') { const b = fahrzeug(d, this.ctx.vehicles.types); if (b) m.beschr = b; } else if (d.k === 'wink') { const j = performance.now(); if (j < (m.winkAb ?? 0)) return; m.winkAb = j + 1200; m.winkt(); if (m.dist < 120) this.ctx.audio?.play?.('whistle', { pos: m.pos, vol: .4 }); } else if (d.k === 'hin') { if (Number.isFinite(d.t)) this.raum.sende({ k: 'her', t: d.t }, id); } else if (d.k === 'her') m.echo(performance.now() - d.t); else if (d.k === 'stoss') m.stossRein(d, this.fzNr); else if (d.k === 'tut') this.#tut(m, d); else if (d.k === 'coup') this.ctx.missionen?.gemeinsam?.post(id, m, d); else if (d.k === 'rennen') this.ctx.rennen?.post?.(id, m, d); else if (d.k === 'schanzen') this.ctx.schanzen?.vonAndern?.(id, m, d);
  }
  /** großer Knall aus der eigenen Waffe: Die anderen sehen und hören ihn (Autos melden sich in vehicles/feuer.js selbst). Beim Luftschlag reichen vier je 2 s */
  #knallt(e) { if (!this.an || e.auto || !this.leute.size) return; const j = performance.now(), L = this.knalle; while (L.length && L[0] < j - 2000) L.shift(); if (L.length >= 4) return; L.push(j); const z = (v) => +v.toFixed(1); this.raum?.sende?.({ k: 'knall', x: z(e.x), y: z(e.y), z: z(e.z), r: z(e.r) }); }
  #tut(m, d) {
    const { ctx } = this, a = typeof d.a === 'string' && Object.hasOwn(GRUND, d.a) ? d.a : '', id = typeof d.id === 'string' && d.id.length < 40 ? d.id : ''; let text = a ? GRUND[a] : '', was = ''; if (a === 'spiel') { was = t(ctx.minigames?.byId?.[id]?.name); text = was ? `spielt gerade ${was}` : 'spielt ein Minispiel'; } else if (a === 'kapitel') { was = t(ctx.story?.chapters?.find?.((q) => q.id === id)?.title); text = was ? `spielt gerade „${was}“` : GRUND.kapitel; } else if (a === 'mission') { was = t(ctx.missionen?.liste?.find?.((q) => q.id === id)?.titel); if (was) text = `hat einen Auftrag: ${was}`; }
    const alt = m.tut; m.tut = a ? { a, text } : null; const j = performance.now(); if (/spiel|kapitel/.test(a) && alt?.text !== text && was && j > (m.sagAb ?? 0)) { m.sagAb = j + 8000; ctx.ui.toast({ de: `${m.name} ${text}.` }, { icon: a === 'spiel' ? 'spiel' : 'buch' }); } this.#neu();
  }

  // ---------------------------------------------------------------- Eigener Zustand
  #wasTueIch() {
    const { ctx } = this, g = ctx.minigames?.active, fahrt = ctx.traffic?.riding ?? ctx.trains?.riding; if (ctx.menu?.fliegt || !ctx.playing) return ['menue', '']; if (g) return ['spiel', g.spec?.id ?? '']; if (ctx.nurRaum || ctx.schlossmuehle?.drin) return ['haus', '']; if (ctx.coup) return ['mission', ctx.missionen.aktiv ?? '']; if (ctx.story?.active) return ['kapitel', ctx.story.current?.id ?? '']; if (ctx.max?.m) return ['mission', '']; if (ctx.rennen?.lauf) return ['rennen', '']; if (ctx.missionen?.lauf) return ['mission', ctx.missionen.aktiv ?? '']; if (fahrt) return [fahrt.art === 'bus' ? 'bus' : fahrt.art === 'taxi' ? 'taxi' : 'zug', '']; return ['', ''];
  }
  #nummer(v) { const s = `${v.type}|${JSON.stringify(v.farbe ?? v.color ?? null)}|${JSON.stringify(teileVon(v.zubehoer))}`; let q = this.nummern.get(v); if (!q || q.s !== s) { q = { s, nr: this.naechsteNr }; this.naechsteNr = this.naechsteNr % 255 + 1; this.nummern.set(v, q); } return q.nr; }
  /** füllt z mit dem, was die anderen von mir sehen sollen */
  #zustand(a) {
    const { ctx } = this, P = ctx.player, z = this.z, e = z.e, v = P.vehicle, still = !ctx.time.dt; e.fill(0); z.lenk = z.gas = z.dreh = 0; z.pose = 0; z.f = ctx.paused ? F.pause : 0; z.art = 0; z.vx = z.vy = z.vz = 0;
    if (a === 'spiel' || a === 'haus') { const q = this.fest; if (!this.hatFest) z.f |= F.weg; z.x = q.x; z.y = q.y; z.z = q.z; z.h = q.h; z.n = z.r = 0; z.f |= F.boden; return z; } // steht da, wo das Spiel angefangen hat
    if (a === 'menue' || a === 'bus' || a === 'taxi' || a === 'zug') z.f |= F.weg; const T = ctx.vehicles.types;
    if (v && v.core && Object.hasOwn(T, v.type) && !v.wrack) {
      const c = v.controls, w = v.vel; z.art = 1; z.fz = this.fzNr = this.#nummer(v); this.fzV = v; z.x = v.pos.x; z.y = v.pos.y; z.z = v.pos.z; z.h = v.heading; z.n = v.pitch ?? 0; z.r = v.roll ?? 0; if (!still) { z.vx = w.x; z.vy = w.y; z.vz = w.z; } z.lenk = v.wheeled ? v.steerAngle / (v.P.steer || .6) : c.steer || 0; z.gas = c.throttle || 0; z.dreh = v.rpm || 0; const b = v.blink ?? v._bl ?? 0;
      if (v.lit) z.f |= F.licht; if (c.brake > .05 || v.bremst) z.f |= F.bremse; if (c.horn) z.f |= F.hupe; if (v.siren) z.f |= F.sirene; if (v.brennt > 0) z.f |= F.brennt; if (c.handbrake) z.f |= F.handbremse; if (b < 0 || b === 2) z.f |= F.links; if (b > 0) z.f |= F.rechts;
      if (v.boat) { z.f |= F.boden; e[0] = v.thr ?? 0; e[1] = v.steerS ?? 0; e[2] = (v.uf ?? 0) / 30; e[3] = v.wet ?? 1; e[4] = v.aft ?? 1; e[5] = v.gleitet ?? 0; e[7] = v.bo > 1 ? 1 : 0; }
      else if (v.model?.u && v.agl != null) { if (v.wheelsOnGround || !v.airborne && v.agl < 1.5) z.f |= F.boden; if (v.liegt > 0) z.f |= F.liegt; if (v.rauch) z.f |= F.rauch; e[0] = v.rH ?? 0; e[1] = v.rS ?? 0; e[2] = v.rQ ?? 0; e[3] = v.kl ?? 0; e[4] = v.nb ?? v.flamme ?? 0; e[5] = v.fw ?? 1; e[6] = v.schirm ?? 0; e[7] = klemm(v.agl / 60, 0, 1); }
      else { if (v.wheelsOnGround || v.type === 'pferd' || v.type === 'draisine') z.f |= F.boden; const m = v.mk; if (m) { e[0] = m.dir / 4; e[1] = m.stufe / 4; e[2] = m.turbo > 0 ? m.art / 4 : 0; } if (v.wheeled) { let s = 0; for (const r of v.wheels) if (!r.front && r.on) s = Math.max(s, r.slip); e[3] = Math.min(1, s); } } this.#merkeOrt(z); return z;
    }
    if (v) z.f |= F.weg; const o = P.object3d.position, C = P.chute, k = P.tumble ? 'taumel' : P.mode === 'swim' ? 'swim' : P.mode === 'fall' ? 'skydive' : P.mode === 'chute' ? 'chute' : P.climb ? 'climb' : P.seat ? 'sit' : ['jump', 'fall', 'sit', 'dead'].includes(P.animName) ? P.animName : 'geht', luft = k === 'taumel' || k === 'skydive' || k === 'chute', q = luft ? P.pos : o; z.pose = POSEN.indexOf(k); z.x = q.x; z.y = q.y; z.z = q.z; z.h = P.off ? P.object3d.rotation.y : P.heading; z.n = luft ? C.tilt : P.pitch || 0; z.r = luft ? C.bank : P.lean || 0; if (k === 'taumel') z.n = z.r = 0;
    if (P.grounded) z.f |= F.boden; const W = ctx.waffe; z.wa = z.wz = z.wn = 0; if (W?.an) { z.f |= F.waffe; z.wa = FOLGE.indexOf(W.art?.id) + 1; if (W.zielt || W.anschlag > 0) { z.wz = 1; z.wn = W.bild?.s?.pitch ?? 0; } } if (!still && !P.locked) { z.vx = P.vel.x; z.vy = P.grounded ? 0 : P.vel.y; z.vz = P.vel.z; } if (k === 'geht') { const m = P.moveV ?? 0; e[0] = still ? 0 : klemm(m / 12, 0, 1); } else if (k === 'taumel') { const T = P.tumble, a = T.lie ? (T.a0 ?? 0) * (1 - Math.min(1, T.lie)) : T.a; e[1] = wrap(a) / Math.PI; } else if (k === 'chute') { e[2] = C.open; z.lenk = P.person.ctl?.steer ?? 0; z.gas = C.brake; } this.#merkeOrt(z); return z;
  }
  #merkeOrt(z) { if (z.f & F.weg) return; const q = this.fest, y = z.f & F.boden ? z.y : this.ctx.world.ground(z.x, z.z, z.y, .3).y; q.x = z.x; q.y = y; q.z = z.z; q.h = z.h; this.hatFest = true; }
  #senden() {
    const R = this.raum, [a, id] = this.#wasTueIch(), z = this.#zustand(a), s = a + ':' + id; if (s !== this.tutS) { this.tutS = s; R.sende({ k: 'tut', a, id }); } if (z.art === 1) { const v = this.fzV, k = `${z.fz}`; if (k !== this.fzS) { this.fzS = k; R.sende({ k: 'fz', nr: z.fz, typ: v.type, farbe: v.color === '#f6f4ee!' ? v.color : farbe(v.farbe) ?? farbe(v.color), teile: teileVon(v.zubehoer) }); } } z.t = this.uhr; R.sende(packe(z)); this.gesendet = (this.gesendet ?? 0) + 1;
  }
  /** Karteikarte im Hintergrund: Es gibt keine Bilder mehr, aber die anderen sollen sehen, dass du noch da bist */
  #lebenszeichen() { if (this.raum?.phase !== 'drin' || !this.raum.andere.length) return; const z = this.z; z.f |= F.pause; z.vx = z.vy = z.vz = 0; z.e[0] = z.art === 0 ? 0 : z.e[0]; this.uhr = Math.max(this.uhr + 1, performance.now()); z.t = this.uhr; this.raum.sende(packe(z)); }

  // ---------------------------------------------------------------- Uhrzeit und Wetter: der Wirt gibt vor
  #ruhe() { const { ctx } = this; return !!(ctx.minigames?.active || ctx.missionen?.lauf || ctx.max?.m || ctx.story?.active || ctx.nurRaum || ctx.menu?.fliegt || !ctx.playing || ctx.edition.eigen); }
  #zeitAn() { const s = this.ctx.sky; return { h: +(s.hour % 24).toFixed(3), w: s.weather, r: this.#ruhe() ? 1 : 0 }; }
  #himmel(real) {
    const Z = this.raum.gast ? this.raum.zeit : null, s = this.ctx.sky; if (!Z || Z.r || Z.ed !== this.edition || performance.now() - Z.t > 8000 || this.#ruhe() || this.ctx.paused) return; if (Z.h != null) { const d = ((Z.h - s.hour + 36) % 24) - 12; if (Math.abs(d) > .03) s.hour = (s.hour + klemm(d * real * .6, -real * 1.4, real * 1.4) + 24) % 24; } // höchstens anderthalb Spielstunden je Sekunde: ein Zeitraffer, kein Sprung
    if (Z.w && Z.w !== s.weather && (this.wT = (this.wT ?? 0) - real) <= 0) { this.wT = 15; s.setWeather(Z.w, 12); } if (s.frei < 30) s.frei = 30;
  }

  // ---------------------------------------------------------------- Miteinander
  winke() { const { player: P } = this.ctx, j = performance.now(); if (P.mode !== 'foot' || !P.grounded || P.locked || P.tumble || j < (this.winkAb ?? 0)) return; this.winkAb = j + 1300; P.anim('wave', { once: true }); this.raum.sende({ k: 'wink' }); const s = this.ctx.save, n = s.get('zusammen.gewinkt', 0); if (n < 4) s.set('zusammen.gewinkt', n + 1); }
  #keinWink() { this.zeigt = false; this.ctx.ui.prompt('winken', null); }
  #gruss() {
    const { ctx } = this, P = ctx.player, frei = ctx.playing && !ctx.paused && P.mode === 'foot' && !P.locked && !ctx.minigames?.active && !ctx.ui.isOpen?.(); if (frei && ctx.input.pressed('winken')) this.winke(); let nah = false; if (frei) for (const m of this.leute.values()) if (m.da && m.sicht && Math.hypot(m.pos.x - P.pos.x, m.pos.y - P.pos.y, m.pos.z - P.pos.z) < 26) nah = true; const zeig = nah && (ctx.touch?.on || ctx.save.get('zusammen.gewinkt', 0) < 4); if (zeig !== this.zeigt) { this.zeigt = zeig; ctx.ui.prompt('winken', zeig ? { de: 'Winken' } : null, { key: 'winken' }); }
  }
  /** zum Mitspieler springen: daneben, nie hinein; mit rollendem Fahrzeug auf die Straße dahinter */
  async hin(id) {
    const { ctx } = this, m = this.leute.get(id), M = ctx.menu, nein = (s) => { ctx.ui.toast({ de: s }, { icon: 'person' }); if (M?.open) M._zettel?.(s); return false; }; if (!m) return false; if (!m.n) return nein(`${m.name} ist noch nicht richtig da. Gleich noch mal versuchen.`); if (m.S.f & F.weg && /menue|^$/.test(m.tut?.a ?? '')) return nein(`${m.name} steht noch im Menü. Einen Moment.`);
    const p = m.pos, fuss = m.S.art === 0, boden = !!(m.S.f & F.boden), nass = ctx.world.waterLevel(p.x, p.z) != null, h = m.heading, sx = -Math.sin(h), sz = -Math.cos(h);
    if (M?.open) { if (M.fliegt) { M.modus = 'frei'; return M.begin(async () => { const q = this.#daneben(m, 2.4), W = ctx.world, r = !boden || nass || W.buildingAt?.(q.x, q.z) ? W.roads?.nearest?.(p.x, p.z, 900, (e) => e.c >= 2 && !e.tu && !e.br) ?? q : q; await M.stelle(r.x, r.z, Math.atan2(-(p.x - r.x), -(p.z - r.z))); this.zeigt = false; }); } M.resume(); await wait(80); }
    const v = ctx.player.vehicle, mit = v && ROLLT.includes(v.kind) && !ctx.story?.active, r = mit ? ctx.world.roads?.nearest?.(p.x, p.z, 900, (e) => e.c >= 1 && e.c <= 6 && !e.tu && !e.br) : null, weit = mit && !(r && Math.hypot(r.x - p.x, r.z - p.z) < 180); /* mitten auf der Elbe: lieber zu Fuß ans Ufer als mit dem Wagen einen halben Kilometer daneben */ if (mit && !weit) { const d = (v.dims?.l ?? 4) / 2 + (m.v?.dims?.l ?? 2) / 2 + 3 + Math.min(12, Math.hypot(m.vel.x, m.vel.z) * .5); return ctx.map.sofort({ x: p.x - sx * d, z: p.z - sz * d, name: m.name }); }
    if (!boden || nass || !fuss && m.v && !m.v.setFahrer && !m.v.wheeled && m.pos.y - ctx.world.height(p.x, p.z) > 4) return ctx.map.sofort({ x: p.x, z: p.z, name: m.name, zuFuss: weit }); const q = this.#daneben(m, fuss ? 2 : (m.v?.dims?.w ?? 1.5) / 2 + 1.6); return ctx.map.sofort({ x: q.x, z: q.z, name: m.name, platz: ctx.innen?.stock?.(p.x, p.y + 1, p.z) ? { x: p.x - sx * .9, z: p.z - sz * .9, y: p.y, h } /* im Schulhaus zählt das Geschoss */ : q, zuFuss: weit });
  }
  /** Alle starten auf demselben Fleck am Markt: Wer nach „Losfahren“ in jemandem drinsteht, rückt einen Schritt zur Seite. Kommen zwei zugleich, rückt nur einer (der mit dem höheren Platz) */
  #ruecke(j) {
    const { ctx } = this, P = ctx.player, v = P.vehicle; if (j > this.platzda || ctx.paused || P.locked || P.mode !== 'foot' && !v || v && !['moto', 'bike', 'car'].includes(v.kind) || (v ?? P).vel.lengthSq() > 1 || ctx.minigames?.active || ctx.story?.active) return; const p = v ? v.pos : P.pos;
    for (const m of this.leute.values()) { if (!m.da || !m.sicht || Math.hypot(m.pos.x - p.x, m.pos.z - p.z) > 1.5 || Math.abs(m.pos.y - p.y) > 2 || this.platz < m.platz && j - m.seit < 3000) continue; const q = this.#daneben(m, 2.3), h = v ? v.heading : P.heading; this.platzda = 0; if (v) { v.place(q.x, q.z, h); P.last?.copy(v.pos); P.safe?.copy(v.pos); ctx.bus.emit('player:teleport', { x: q.x, y: v.pos.y, z: q.z }); } else P.teleport(q.x, q.z, h); return; }
  }
  /** freie Stelle neben ihm, Blick zu ihm */
  #daneben(m, d) { const W = this.ctx.world, p = m.pos; let erste = null; for (const w of [Math.PI / 2, -Math.PI / 2, Math.PI, Math.PI * .75, -Math.PI * .75, 0]) for (const k of [1, 1.6]) { const a = m.heading + w, x = p.x - Math.sin(a) * d * k, z = p.z - Math.cos(a) * d * k, q = { x, z, h: Math.atan2(-(p.x - x), -(p.z - z)) }, y = W.ground(x, z, p.y + .6, .6).y; erste ??= q; if (Math.abs(y - p.y) < 1.2 && W.waterLevel(x, z) == null && !W.collideCircle(x, z, .4, y + .1, 1.7, .4).hit) return q; } return erste; }
  wechsleEdition() { const e = this.falscheEdition, { ctx } = this; if (!e) return; if (ctx.story?.active || ctx.minigames?.active) return this.#sag('Erst fertig spielen, dann die Jahreszeit wechseln.'); ctx.edition.setze(e); ctx.ui.toast({ de: e === 'weihnachten' ? 'Es schneit. Jetzt habt ihr beide Winter.' : 'Der Schnee ist weg. Jetzt habt ihr beide Sommer.' }, { icon: e === 'weihnachten' ? 'schnee' : 'sonne' }); }

  /** Wer schon spielt, sieht das Blatt nicht: dass niemand durchkommt, steht dann einmal im Spiel, mit dem Ausweg */
  #sagNetz(R, stufe) {
    const { ctx } = this; if (this.leute.size) { this.netzS = null; return; } if (!ctx.playing || ctx.menu?.open || ctx.ui.imFilm?.()) return;
    const s = this.netz === 'strengesNetz' ? 'Ihr findet nicht zueinander: Das Netz hier lässt keine Direktverbindung zu. Am Handy-Hotspot klappt es meist: Einer macht ihn auf, der andere geht rein und lädt neu. Läuft ein VPN? Aus damit.' : this.netz === 'vermittlung' && R.L?.stand?.().relais === 0 ? 'Zusammen spielen klappt gerade nicht: Dieses Netz sperrt die Vermittlung. Am Handy-Hotspot klappt es meist, danach neu laden.' : stufe === 2 && R.phase === 'sucht' && !R.binWirt ? 'Im Raum meldet sich keiner. Stimmt der Code, und ist der andere noch da? Wenn ja: Am Handy-Hotspot klappt es meist.' : '';
    if (s && s !== this.netzS) { this.netzS = s; ctx.ui.toast({ de: s }, { icon: 'warnung', ms: 15000 }); }
  }

  // ---------------------------------------------------------------- Je Bild
  frame(real) {
    if (!this.an || !this.raum) return; const j = performance.now(), R = this.raum; this.uhr += real * 1000; const f = j - this.uhr; this.uhr += Math.abs(f) > 150 ? f : klemm(f * real, -real * 40, real * 40); if (this.uhr < (this.z.t ?? 0) && this.z.t - this.uhr < 1000) this.uhr = this.z.t + 1;
    if (this.leute.size) { this.acc += real; let T = TAKT; for (const m of this.leute.values()) if (m.da && m.nah) T = TAKT_NAH; if (this.acc >= (this.ctx.paused ? .4 : T)) { this.acc = Math.min(T * .5, Math.max(0, this.acc - T)); if (R.andere.length) this.#senden(); } for (const [id, m] of this.leute) { m.bild(real); const s = m.stossRaus(); if (s) R.sende(s, id); if (m.nah && j > (m.hinAb ?? 0)) { m.hinAb = j + 1000; R.sende({ k: 'hin', t: j }, id); } } if (this.platzda > j) this.#ruecke(j); this.#gruss(); this.#himmel(real); }
    if ((this.hT = (this.hT ?? 0) - real) > 0) return; this.hT = 1; if ((this.nochmal = (this.nochmal ?? 0) + 1) % 3 === 0) this.fzS = this.tutS = ''; /* Fahrzeug und Beschäftigung alle drei Sekunden noch einmal sagen: Geht die eine Nachricht verloren, wäre der andere sonst dauerhaft unsichtbar */ const s = (j - this.seit) / 1000, stufe = R.phase === 'sucht' || R.phase === 'drin' && !this.warWer ? s > WARTEN ? 2 : 1 : 0; if (stufe !== this.stufe) { this.stufe = stufe; this.#neu(); } this.#sagNetz(R, stufe); const fe = this.falscheEdition; if (fe && fe !== this.feS) this.ctx.ui.toast({ de: fe === 'weihnachten' ? 'Drüben liegt Schnee, bei dir ist Sommer. Umschalten geht im Menü unter „Zusammen spielen“.' : 'Drüben ist Sommer, bei dir liegt Schnee. Umschalten geht im Menü unter „Zusammen spielen“.' }, { icon: 'schnee', ms: 8000 }); this.feS = fe; for (const m of this.leute.values()) m.zeile = m.tut?.text ?? (m.S.f & F.pause ? GRUND.pause : ''); if (this.ctx.menu?.open) this.#neu();
  }
  late() { if (!this.an || !this.leute.size) return; const { ctx } = this, still = !ctx.playing || ctx.paused || !!ctx.minigames?.active || !!ctx.ui.imFilm?.() || !!ctx.map?.isOpen; for (const m of this.leute.values()) m.schild(innerWidth, innerHeight, still); }
  /** Knöpfe des Blatts (ui/menu.js: data-a="zus:…") */
  menue(m, x, y) {
    if (x === 'los') { m.modus = 'frei'; return m.ortStart(0); } if (x === 'hin') return this.hin(y); if (x === 'mit') { const G = this.ctx.missionen?.gemeinsam; if (!m.fliegt) { m.resume(); setTimeout(() => G?.mitmachen(y), 80); return; } m.modus = 'frei'; return m.begin(() => { setTimeout(() => G?.mitmachen(y), 80); }, { offen: true }); } if (x === 'rennen') { if (!m.fliegt) { m.resume(); setTimeout(() => this.ctx.rennen?.ruf(y), 80); return; } m.modus = 'frei'; return m.begin(async () => { await wait(300); this.ctx.rennen?.ruf(y); }); } if (x === 'neu') return this.oeffne(); if (x === 'bei') return this.trittBei(this.eingabe); if (x === 'wieder') return this.trittBei(this.angebot?.code, this.angebot?.wirt); if (x === 'weg') return this.verlasse(); if (x === 'edition') return this.wechsleEdition(); if (x === 'name') { this.wuerfle(); return this.#neu(); } if (x === 'link') return this.teile(m); if (x === 'z') { if (this.eingabe.length < 6) this.eingabe = codeAus(this.eingabe + y); return this.auffrischen?.('feld'); } if (x === 'zweg') { this.eingabe = this.eingabe.slice(0, -1); return this.auffrischen?.('feld'); } if (x === 'mitspielen') { this.eingabe = this.angebot?.code ?? this.eingabe; if (!m.fliegt || m.screen !== 'zusammen') m.show('zusammen'); return this.trittBei(this.eingabe, this.angebot?.wirt); }
  }
  async teile(m) { const url = this.link(), s = 'Komm mit nach Wittenberg! Tipp auf den Link, dann auf „Mitspielen“.'; if (this.ctx.touch?.on && navigator.share) { try { await navigator.share({ title: 'Elbside', text: s, url }); return; } catch (e) { if (e?.name === 'AbortError') return; } } try { await navigator.clipboard.writeText(url); m._zettel('Link kopiert. Ab damit an deine Leute.'); } catch { this.zeigLink = true; this.auffrischen?.(); m._zettel('Kopieren geht hier nicht von selbst. Der Link steht jetzt da, zum Markieren.'); } }
}
export default new Zusammen();
