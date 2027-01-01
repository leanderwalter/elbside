// Krumme Dinger: sechs wiederholbare Wege zu Geld. Schutzgeld (ganoven-schutz.js), Beweisfoto (ganoven-foto.js), Schulden eintreiben (ganoven-inkasso.js), Brieftasche (ganoven-beute.js), Autos für Manni (ganoven-hehler.js), Fluchtwagen auf Bestellung (ganoven-flucht.js). Texte, Orte und Preise: ganoven-daten.js. Dazu die Handy-App.
// ctx.ganoven = { st (Spielstand 'ganoven': {frei, tag, bude, auto, raub, summe}), schutz, foto, inkasso, beute, hehler, app(), verdient(n, wofuer), nach(sek, fn) }
// Schutzgeld, Foto und Inkasso gibt es, sobald man bei Rudi war. Ein Tag zählt, wenn die Uhr über Mitternacht springt und mindestens acht Minuten gespielt sind (sonst druckt das Bett Geld).
// In Geschichte, Missionen, Coups, Minispielen und Häusern ruht alles. Ereignisse: ganoven:bude, ganoven:foto, ganoven:inkasso, ganoven:raub, ganoven:auto
import { Schutz } from './ganoven-schutz.js';
import { Foto } from './ganoven-foto.js';
import { Inkasso } from './ganoven-inkasso.js';
import { Beute } from './ganoven-beute.js';
import { Hehler } from './ganoven-hehler.js';
import { Flucht } from './ganoven-flucht.js';
import { HOF, AUTO, geld } from './ganoven-daten.js';
import { gestoert } from './waffenhandel.js';
const obj = (v) => v && typeof v === 'object' && !Array.isArray(v) ? v : {}, zahl = (v) => typeof v === 'number' && Number.isFinite(v) ? v : 0, esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const TAG = 480, beschaeftigt = (ctx) => !!(ctx.jobs?.active || ctx.fluege?.f || ctx.max?.m); // Schicht, Rundflug, Fahrt mit Rocco: haben ihre eigene Aufgabe im Bild
export default {
  id: 'ganoven',
  init(ctx) {
    this.ctx = ctx; this.warte = []; this.lies(); this.schutz = new Schutz(this); this.foto = new Foto(this); this.inkasso = new Inkasso(this); this.beute = new Beute(this); this.hehler = new Hehler(this); this.flucht = new Flucht(this); this.t = 0; this.uhr = null;
    ctx.bus.on('save:reset', () => { this.lies(); this.warte = []; for (const a of [this.foto, this.inkasso]) a.ende(0); }); ctx.bus.on('waffenhandel:erst', () => { this.st.frei = 1; this.merke(); }); ctx.bus.on('minigame:start', () => { for (const a of [this.foto, this.inkasso]) if (a.phase) a.ende(20); });
    ctx.bus.on('ready', () => { ctx.ui.phone?.register?.(this.app()); if (ctx.waffenhandel?.war) this.st.frei = 1; const m = (id, x, z, name, text) => ctx.map?.add?.({ id: 'bude:' + id, art: 'laden', x, z, name: { de: name }, farbe: '#7b4b94', rang: 2, icon: 'muenze', text: { de: text }, da: () => !!this.st.frei }); for (const o of this.schutz.buden) m(o.b.id, o.x, o.z, o.b.name, 'Eine Bude mit Laufkundschaft und wenig Schutz. Noch.'); });
  },
  lies() { const s = obj(this.ctx.save.get('ganoven', {})), B = obj(s.bude), bude = {}; for (const [k, b] of Object.entries(B)) if (b && typeof b === 'object') bude[k] = { st: ['zahlt', 'stur'].includes(b.st) ? b.st : 'neu', rate: Math.max(0, Math.min(60, zahl(b.rate))), kasse: Math.max(0, Math.min(120, zahl(b.kasse))), bis: zahl(b.bis), angst: !!b.angst }; this.st = { frei: s.frei ? 1 : 0, tag: Math.max(0, zahl(s.tag) | 0), bude, auto: s.auto && typeof s.auto === 'object' ? { tag: zahl(s.auto.tag), n: zahl(s.auto.n) } : null, raub: s.raub && typeof s.raub === 'object' ? { tag: zahl(s.raub.tag), n: zahl(s.raub.n) } : null, summe: zahl(s.summe), fotos: zahl(s.fotos), inkasso: Math.max(0, zahl(s.inkasso) | 0), spiel: zahl(s.spiel), flucht: { n: Math.max(0, zahl(obj(s.flucht).n)), serie: Math.max(0, Math.min(99, zahl(obj(s.flucht).serie))), best: Math.max(0, zahl(obj(s.flucht).best)) } }; },
  merke() { this.ctx.save.set('ganoven', this.st); },
  verdient(n, wofuer) { this.ctx.save.addMoney(n, wofuer); this.st.summe = Math.round((this.st.summe + n) * 100) / 100; this.merke(); },
  /** in s Sekunden Spielzeit */
  nach(s, f) { this.warte.push({ s, f }); },
  update(dt, ctx) {
    if (!ctx.playing || !(dt > 0)) return; if (this.warte.length) this.warte = this.warte.filter((w) => { if ((w.s -= dt) > 0) return true; try { w.f(); } catch (e) { console.error('[ganoven]', e); } return false; });
    const still = gestoert(ctx) || !!ctx.traffic?.riding; this.beute.update(dt, still); this.schutz.update(dt); this.foto.update(); this.hehler.update(); this.st.spiel += dt; if ((this.t -= dt) > 0) return; const lang = .1 - this.t; this.t = .1;
    const P = ctx.player?.vehicle?.pos ?? ctx.player?.pos; if (!P) return; const ruht = still || beschaeftigt(ctx); this.foto.takt(lang, ruht); this.inkasso.takt(lang, ruht); this.hehler.takt(!still); this.flucht.takten(lang); if ((this.n = (this.n ?? 0) + 1) % 4 === 0) this.schutz.takt(P, gestoert(ctx));
    const h = ctx.sky?.hour; if (h != null) { if (this.uhr != null && h < this.uhr - .5 && !still) this._tag(); this.uhr = h; }
  },
  _tag() { if (this.st.spiel < TAG) return; this.st.spiel = 0; this.st.tag++; const n = this.schutz.tag(); this.merke(); if (n > 0) this.ctx.ui.toast({ de: `Neuer Tag, neue Kassen: ${geld(n)} Schutzgeld warten auf dich.` }, { icon: 'muenze' }); },
  app() {
    return { id: 'ganoven', title: 'Krumme Dinger', icon: 'schloss', order: 5.5, badge: () => this.schutz.offen().filter((o) => o.s.st === 'zahlt' && o.s.kasse > 0).length || null, render: (el, { ui, phone }) => {
      const { ctx } = this, f = this.foto, K = this.inkasso, zeile = (d, ic, a, b, aus_) => `<button class="zeile" data-t="${d}" ${aus_ ? 'disabled' : ''}>${ui.icon?.(ic) ?? ''}<span><b>${esc(a)}</b><small>${esc(b)}</small></span><i></i></button>`; el.classList.add('jsh-app', 'gn-app');
      if (!this.st.frei) el.innerHTML = `<div class="leer">Noch nichts Krummes in Sicht. Im Hafen Kleinwittenberg soll einer Rohre verkaufen, die keine sind.</div><div class="knoepfe"><button class="knopf klein" data-t="rudi">Weg zu den Rohren</button></div>`;
      else {
        const [a, b] = this.hehler.sucht(), F = f.phase ? ['Läuft gerade', f.phase === 'umschlag' ? 'Der Umschlag wartet. Antippen bricht ab.' : `Gesucht: ${f.wer?.name}. Antippen bricht ab.`] : f.pause > 0 ? ['Beweisfoto', `Gras muss wachsen. Noch ${Math.ceil(f.pause / 60)} min.`] : ['Beweisfoto', 'Jemanden bei etwas Peinlichem erwischen, dann einen Brief schreiben. Und noch einen. Ab 35 €.'];
        el.innerHTML = `<div class="stand"><span>Bisher krumm verdient</span><span>${geld(this.st.summe)}</span></div>${zeile('foto', 'foto', F[0], F[1], !f.phase && f.pause > 0)}${zeile('inkasso', 'hand', ...K.zeile(), !K.phase && K.pause > 0)}${zeile('flucht', 'auto', ...this.flucht.zeile(), !this.flucht.phase && this.flucht.pause > 0)}${zeile('manni', 'auto', 'Autos für Manni', `Heute anderthalbfach: ${AUTO[a]} und ${AUTO[b]}. Heute abgegeben: ${this.hehler.st.n}.`)}${zeile('raub', 'hand', 'Brieftaschen', 'Aus der Nähe auf Erwachsene zielen. Kleingeld, und Bolle hört mit.', true)}<h4>Schutzgeld</h4>${this.schutz.offen().map((o) => zeile('b:' + o.b.id, 'muenze', o.b.name, o.s.st === 'zahlt' ? o.s.kasse > 0 ? `${geld(o.s.kasse)} liegen bereit` : `zahlt ${geld(o.s.rate)} am Tag, morgen wieder` : o.s.st === 'stur' ? 'ist heute bockig' : 'zahlt noch nicht')).join('')}<div class="knoepfe"><button class="knopf klein" data-t="rudi">Weg zu Rudi</button></div>`;
      }
      const klick = (e) => { const t = e.target.closest('[data-t]')?.dataset.t; if (!t) return; const weg = (x, z, de) => { ctx.map?.setRoute?.(x, z, { label: { de }, eigen: true }); }; if (t === 'raub') return; phone?.close?.(); if (t === 'rudi') return weg(HOF.x, HOF.z, 'Rohr & Riegel'); if (t === 'flucht') return void setTimeout(() => this.flucht.rede(true), 60); if (t === 'manni') { const z = this.hehler.ziel(); return weg(z.x, z.z, 'Mannis Hof'); } const ding = { foto: f, inkasso: K }[t]; if (ding) { if (ding.phase) { ding.ende(30); return void ui.toast({ de: ding === f ? 'Abgeblasen. Das Leben ist auch so peinlich genug.' : 'Abgeblasen. Schulden verjähren. Manni nicht.' }, { icon: 'hand' }); } if (gestoert(ctx) || beschaeftigt(ctx) || f.phase || K.phase || this.flucht.phase) return void ui.toast({ de: 'Erst das andere zu Ende bringen.' }, { icon: 'hand' }); return void ding.start(); } const o = this.schutz.buden.find((q) => 'b:' + q.b.id === t); if (o) weg(o.x, o.z, o.b.name); }; el.addEventListener('click', klick); return () => el.removeEventListener('click', klick);
    } };
  },
};
