// 41 Erfolge. Alles läuft über Ereignisse auf ctx.bus, gezählt wird in save 'erfolge' = {da: {id: Zeit}, z: {zähler: Zahl}, m: {menge: {…}}}.
//
// ctx.achievements = { list: [{id, name, desc, icon, unlocked, stand, ziel, geheim}], unlock(id) -> bool, zahl, von, zaehler(name) }
// Jeder Erfolg bringt SIEGEL Euro, jede erste Medaille einer Stufe in einem Minispiel einen Aufschlag (MEDAILLE, beide in jobs-lohn.js).
// Ereignis: erfolg {id, name, n, von}.   Telefon-App „erfolge“.
import './jobs-shop.css';
import { obj, zahlen } from './shop-stand.js';
import { SIEGEL, MEDAILLE, REKORD, KOMBO } from './jobs-lohn.js';
const { min, hypot, abs, floor } = Math;
// zaehl: Name des Zählers, ziel: ab hier frei. geheim: Beschreibung erst nach dem Freischalten.
const E = [
  ['these1', 'Der erste Nagel', 'Finde einen Thesen-Zettel.', 'brief', 'these', 1], ['these25', 'Viertelwissen', 'Finde 25 Thesen.', 'brief', 'these', 25], ['these95', 'Fünfundneunzig, in Worten: fertig', 'Finde alle Thesen. Alle.', 'hammer', 'these', 95],
  ['tafel10', 'Besserwissen mit Abschluss', 'Lies zehn Tafeln.', 'info', 'tafel', 10], ['tafel40', 'Stadtführung wider Willen', 'Lies alle vierzig Tafeln.', 'info', 'tafel', 40], ['zwerg12', 'Zwergenaufstand', 'Begrüße alle zwölf Gartenzwerge.', 'person', 'zwerg', 12],
  ['schanze10', 'Luftkurort Wittenberg', 'Spring über alle zehn Schanzen.', 'flagge', 'schanze', 10], ['weite40', 'Außerplanmäßig gelandet', 'Spring vierzig Meter weit.', 'flagge', 'weite', 40], ['blick8', 'Weitsichtig', 'Schau durch alle acht Fernrohre.', 'stern', 'blick', 8],
  ['job1', 'Probearbeiten', 'Bring eine Schicht zu Ende.', 'taler', 'schicht', 1], ['jobAlle', 'Neun Berufe, kein Abschluss', 'Arbeite in jedem der neun Jobs.', 'aufgaben', 'berufe', 9], ['jobKombo', 'Doppelt kassiert hält besser', 'Fahr im Job den doppelten Lohn heraus.', 'krone', 'kombo', KOMBO], ['jobLang', 'Überstunden, unbezahlt', 'Schaff zwölf Aufträge in einer Schicht.', 'uhr', 'laenge', 12],
  ['geld500', 'Goldgulden aufwärts', 'Hab 500 Euro auf einmal in der Tasche.', 'muenze', 'besitz', 500], ['verdient', 'Cranachs Steuerklasse', 'Verdiene insgesamt 3.000 Euro.', 'muenze', 'verdient', 3000], ['pleite', 'Blank wie Kopfsteinpflaster', 'Hab weniger als einen Euro.', 'muenze', 'pleite', 1, 1],
  ['gold5', 'Goldene Hände', 'Hol fünfmal Gold in Minispielen.', 'pokal', 'gold', 5], ['mini25', 'Zwischen Angel und Amboss', 'Probier 25 verschiedene Minispiele.', 'spiel', 'spiele', 25], ['story1', 'Aller Anfang ist nass', 'Beende das erste Kapitel.', 'flagge', 'kapitel', 1], ['storyEnde', 'Und sie hing doch', 'Bring die Geschichte zu Ende.', 'feder', 'geschichte', 1],
  ['schwan', 'Bissfest', 'Lass dich vom Schwan zwicken.', 'schwan', 'zwick', 1, 1], ['tiere', 'Streichelzoo auf Beinen', 'Streichle 25 Tiere.', 'herz', 'tiere', 25], ['hupen', 'Wittenbergisch Nachtigall', 'Hupe fünfzigmal.', 'ton', 'hupen', 50],
  ['bus', 'Nicht mit dem Fahrer sprechen', 'Fahr dreimal Bus. Hinten.', 'weg', 'bus', 3], ['zug', 'Nächster Halt: egal', 'Steig in einen Zug.', 'zug', 'zug', 1], ['schiff', 'Leinen los, Hose nass', 'Fahr mit der MS Katharina.', 'boot', 'schiff', 1], ['bad', 'Elbabwärts ist auch ein Weg', 'Fall ins Wasser.', 'fisch', 'bad', 1, 1], ['versenkt', 'Tiefergelegt', 'Versenk ein Fahrzeug.', 'anker', 'versenkt', 1, 1],
  ['bolle', 'Stammplatz bei Bolle', 'Bezahl drei Strafzettel.', 'glocke', 'strafe', 3], ['flug', 'Bodenständig, mit Pausen', 'Starte und lande ein Fluggerät.', 'flugzeug', 'landung', 1], ['schirm', 'Von oben herab', 'Lande mit dem Fallschirm.', 'wolke', 'schirm', 1], ['turm', 'Knapp dreihundert Stufen', 'Steig auf den Turm der Schlosskirche.', 'turm', 'turm', 1], ['sterni', 'Auf ein Sterni', 'Stoß in der Schloßmühle mit Janik an.', 'bier', 'prost', 1],
  ['km', 'Luther ist gelaufen. Du nicht.', 'Leg fünfzig Kilometer in Fahrzeugen zurück.', 'auto', 'gefahren', 50], ['lauf', 'Zu Fuß nach Worms', 'Lauf zehn Kilometer. Worms ist weiter, aber der Wille zählt.', 'schuh', 'gelaufen', 10], ['nacht', 'Nachtwache ohne Vertrag', 'Sei nachts um drei zu Fuß unterwegs.', 'mond', 'nacht', 1], ['blitz', 'Blitzgescheit', 'Steh bei Gewitter draußen und merk dir das.', 'blitz', 'blitz', 1],
  ['garderobe', 'Kleider machen Leute, Leute machen Flecken', 'Hab fünf Outfits im Schrank.', 'person', 'outfits', 5], ['fuhrpark', 'Der Hof ist voll', 'Hab fünf Fahrzeuge in der Garage.', 'garage', 'garage', 5], ['bett', 'Zu Hause ist, wo der Wecker hängt', 'Schlaf in deiner Dachkammer.', 'haus', 'schlaf', 1], ['karte', 'Überall schon falsch abgebogen', 'Entdecke dreißig Orte.', 'karte', 'orte', 30],
];
const GRUPPE = [['Sammeln', 9], ['Arbeit und Geld', 7], ['Spiel und Geschichte', 4], ['Stadt, Tier und Unfall', 8], ['Unterwegs', 9], ['Zuhause', 4]];

export default {
  id: 'achievements', list: [], von: E.length,
  init(ctx) {
    this.ctx = ctx; this.lade(); const S = this;
    this.list = E.map(([id, name, desc, icon, z, ziel, geheim]) => ({ id, name: { de: name }, desc: { de: desc }, icon: icon === 'taler' ? 'muenze' : icon, z, ziel, geheim: !!geheim, get unlocked() { return !!S.st.da[id]; }, get stand() { return S.st.z[z] ?? 0; } }));
    this.nachZ = {}; for (const a of this.list) (this.nachZ[a.z] ??= []).push(a); this.reihe = []; this.weg = { x: 0, z: 0, ok: false }; this.takt = 1; this.flog = null;
    const { bus } = ctx, plus = (z, n = 1) => this.setze(z, (this.st.z[z] ?? 0) + n), hoch = (z, n) => { if (n > (this.st.z[z] ?? 0)) this.setze(z, n); }, menge = (m, k, z) => { const q = this.st.m[m] ??= {}; if (!q[k]) { q[k] = 1; this.setze(z, Object.keys(q).length); } };
    const fort = () => { if (this.schmutz) this.merke(); }; addEventListener('pagehide', fort); document.addEventListener('visibilitychange', () => { if (document.hidden) fort(); }); /* sonst fehlt, was in den letzten Sekunden dazukam */ bus.on('save:reset', () => this.lade()); bus.on('collect', (e) => { if (!e.ernst || e.art !== 'tafel') hoch(e.art, e.n); else { this.spaeter = () => hoch(e.art, e.n); this.warte = 30; } }); /* nach einer ernsten Tafel bleibt es erst einmal still */ bus.on('schanze:weite', (e) => hoch('weite', floor(e.weite)));
    bus.on('job:done', (e) => { if (!e?.runden) return; plus('schicht'); if (e?.id) menge('berufe', e.id, 'berufe'); hoch('laenge', e?.runden ?? 0); hoch('kombo', e?.kombo ?? 0); }); bus.on('job:kombo', (e) => hoch('kombo', e?.mal ?? 0));
    bus.on('money', ({ delta, total, why }) => { hoch('besitz', total); if (delta > 0 && why !== 'verkauf') this.setze('verdient', Math.round(((this.st.z.verdient ?? 0) + delta) * 100) / 100); else if (total < 1) hoch('pleite', 1); });
    bus.on('minigame:end', (e) => { if (!e?.id || e.quit) return; menge('spiele', e.id, 'spiele'); const m = +e.medal || 0; if (m === 3) plus('gold'); if (!e.failed) this.praemie(e.id, m, e.record); }); bus.on('story:end', (e) => { if (!e?.done) return; hoch('kapitel', 1); if ((ctx.story?.progress?.percent ?? 0) >= 100) hoch('geschichte', 1); });
    bus.on('animal:zwick', (e) => { if (e?.martin) hoch('zwick', 1); }); bus.on('animal:pet', () => plus('tiere')); bus.on('vehicle:horn', (e) => { const v = e?.v ?? e; if (ctx.player?.vehicle && (v === ctx.player.vehicle || !v?.pos)) { const j = ctx.time.now, neu = j - (this.hupT ?? -9) > .3; this.hupT = j; if (neu) plus('hupen'); } }); /* Zweiräder melden jede Hupe doppelt, gehaltene Hupen dauernd */
    bus.on('bus:board', () => plus('bus')); bus.on('train:board', () => hoch('zug', 1)); bus.on('cruise:board', () => hoch('schiff', 1)); bus.on('player:splash', () => hoch('bad', 1)); bus.on('vehicle:sunk', (e) => { if (!e?.v || e.v === ctx.player?.vehicle || e.v.owned || e.v.mine || e.v === this.zuletzt) hoch('versenkt', 1); }); bus.on('player:exit', (e) => { this.zuletzt = e?.v ?? e?.vehicle; });
    bus.on('police:fine', () => plus('strafe')); bus.on('aircraft:takeoff', (e) => { if (e?.v === ctx.player?.vehicle) this.flog = e.v; }); bus.on('aircraft:land', (e) => { if (this.flog && e?.v === this.flog && ctx.player?.vehicle === this.flog) { this.flog = null; hoch('landung', 1); } }); bus.on('player:land', (e) => { if (e?.chute) hoch('schirm', 1); }); bus.on('schlosskirche:oben', () => hoch('turm', 1));
    bus.on('sky:lightning', () => { if (ctx.player?.mode === 'foot' && ctx.playing) hoch('blitz', 1); }); bus.on('map:discover', (e) => hoch('orte', e?.n ?? 0)); bus.on('laden:outfit', (e) => hoch('outfits', e.n)); bus.on('laden:garage', (e) => hoch('garage', e.n)); bus.on('heim:schlaf', () => hoch('schlaf', 1)); bus.on('schlossmuehle:prost', () => hoch('prost', 1));
    bus.on('ready', () => { for (const a of this.list) if (a.stand >= a.ziel && !a.unlocked) this.unlock(a.id); /* ältere Spielstände, deren Zähler schon reicht */ for (const g of ['these', 'tafel', 'zwerg', 'schanze', 'blick']) hoch(g, ctx.collectibles?.anzahl?.(g)?.n ?? 0); ctx.ui.phone?.register?.(app(this)); });
  },
  lade() { const s = obj(this.ctx.save.get('erfolge', {})), da = zahlen(s.da, (id) => E.some((a) => a[0] === id)), m = {}; for (const [k, v] of Object.entries(obj(s.m))) m[k] = zahlen(v); this.st = { da, z: zahlen(s.z), m }; this.schmutz = false; },
  merke() { this.schmutz = false; this.ctx.save.set('erfolge', this.st); },
  get zahl() { return Object.keys(this.st.da).length; }, zaehler(n) { return this.st.z[n] ?? 0; },
  setze(z, n) { this.st.z[z] = n; this.schmutz = true; for (const a of this.nachZ[z] ?? []) if (n >= a.ziel && !this.st.da[a.id]) this.unlock(a.id); },
  unlock(id) { const a = this.list.find((q) => q.id === id); if (!a || this.st.da[id]) return false; this.st.da[id] = Date.now(); this.merke(); this.reihe.push(a); this.ctx.save.addMoney(SIEGEL, 'siegel'); this.ctx.bus.emit('erfolg', { id, name: this.ctx.t(a.name), n: this.zahl, von: E.length }); return true; },
  /** Aufschlag, wenn es in diesem Spiel zum ersten Mal für diese Medaille reicht, sonst ein Taler für die neue Bestleistung */
  praemie(id, m, rekord) { const q = this.st.m.medaille ??= {}, alt = q[id] ?? 0, geld = m > alt ? (MEDAILLE[m] ?? 0) - (MEDAILLE[alt] ?? 0) : 0; if (geld > 0) { q[id] = m; this.merke(); this.ctx.save.addMoney(geld, 'medaille'); this.lohn = `${['', 'Bronze', 'Silber', 'Gold'][m]} zum ersten Mal in diesem Spiel. Philine legt ${geld} Euro dazu.`; } else if (rekord) { this.ctx.save.addMoney(REKORD, 'rekord'); this.lohn = `Neue Bestleistung. Philine schiebt dir ${REKORD} Euro rüber und tut, als wäre nichts.`; } },

  update(dt, ctx) {
    if (this.lohn && !ctx.minigames?.active && !ctx.ui.isOpen?.()) { ctx.ui.toast({ de: this.lohn }, { icon: 'muenze', ms: 5200 }); this.lohn = null; }
    const p = ctx.player, P = p?.vehicle?.pos ?? p?.pos; if (!P) return; if ((this.takt -= dt) > 0) return; this.takt = 1; if (this.spaeter && !ctx.ui.isOpen?.() && --this.warte < 0) { const f = this.spaeter; this.spaeter = null; f(); }
    const W = this.weg, d = hypot(P.x - W.x, P.z - W.z); if (W.ok && d < 95 && d > .4 && ctx.playing) { const rit = !!ctx.traffic?.riding; if (p.vehicle && !rit) this.setze('gefahren', (this.st.z.gefahren ?? 0) + d / 1000); else if (p.mode === 'foot' && d < 9) this.setze('gelaufen', (this.st.z.gelaufen ?? 0) + d / 1000); } W.x = P.x; W.z = P.z; W.ok = true;
    const h = ctx.sky?.hour ?? 12; if (h >= 3 && h < 4 && p.mode === 'foot' && d > .8 && ctx.playing) this.setze('nacht', 1); if (this.schmutz && (this.sicher = (this.sicher ?? 0) + 1) > 12) { this.sicher = 0; this.merke(); }
  },
  frame(real, ctx) {
    if (this.karte) { if ((this.karte.t -= real) < 0) { const d = this.karte.d; this.karte = null; d.classList.add('weg'); setTimeout(() => d.remove(), 460); } return; } if (!this.reihe.length || ctx.ui.isOpen?.() || ctx.minigames?.active) return;
    const a = this.reihe.shift(), d = document.createElement('div'); d.className = 'jsh-erfolg'; d.setAttribute('role', 'status'); d.innerHTML = `<div class="tx papier"><span class="kapital">Erfolg ${this.zahl} von ${E.length}, ${SIEGEL} € von Philine</span><b class="druck"></b><small></small></div><div class="stempel">${siegel(ctx, a.icon)}</div>`; d.querySelector('b').textContent = ctx.t(a.name); d.querySelector('small').textContent = ctx.t(a.desc); (ctx.ui.root ?? document.body).append(d); this.karte = { d, t: this.reihe.length ? 3.6 : 5.6 };
    ctx.audio?.play?.('paper', { vol: .4 }); setTimeout(() => ctx.audio?.play?.('stamp', { vol: .8 }), 430); setTimeout(() => ctx.audio?.play?.('levelup', { vol: .4 }), 620);
  },
};
void min; void abs;
const siegel = (ctx, ic, farbe) => { const { ui } = ctx; try { return ui.seal?.(ic, farbe ? { farbe } : {}) ?? ''; } catch { return ''; } };
const app = (S) => ({
  id: 'erfolge', title: 'Erfolge', icon: 'pokal', order: 4.5, badge: () => '', render(el, { ctx }) {
    el.classList.add('jsh-app', 'jsh-erfolge'); let i = 0; const L = S.list, z = (n) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 }).format(n), esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    el.innerHTML = `<div class="stand"><b class="druck">${S.zahl}<small>/${E.length}</small></b><p>${S.zahl === 0 ? 'Noch ganz sauber, das Blatt. Wart ab.' : S.zahl < 15 ? 'Es geht los. Erste Siegel, erste Ausreden.' : S.zahl < E.length ? 'Das sieht langsam nach einem Lebenslauf aus.' : 'Alle. Philine hat den Stempel in den Ruhestand geschickt.'}</p></div>` + GRUPPE.map(([g, n]) => `<h4>${g}</h4>` + L.slice(i, i += n).map((a) => { const da = a.unlocked, v = min(1, a.stand / a.ziel); return `<div class="erf ${da ? 'da' : ''}"><div class="sg">${da ? siegel(ctx, a.icon) : `<span>${ctx.ui.icon?.(a.geheim ? 'frage' : a.icon) ?? ''}</span>`}</div><div><b>${esc(ctx.t(a.name))}</b><small>${da || !a.geheim ? esc(ctx.t(a.desc)) : 'Passiert von allein. Früher oder später.'}</small>${!da && a.ziel > 1 && a.stand > 0 ? `<div class="strich"><i style="width:${(v * 100).toFixed(1)}%"></i></div><em>${z(min(a.stand, a.ziel))} / ${z(a.ziel)}</em>` : ''}</div></div>`; }).join('')).join('');
  },
});
