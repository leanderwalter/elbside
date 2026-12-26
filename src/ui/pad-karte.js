// Der kleine Controller ohne Sticks (8BitDo Zero 2) zum Ansehen: eigene Zeichnung, bei der jeder Knopf einzeln leuchten kann, und was er in welcher Lage tut.
// Dazu die Karte beim Verbinden („Controller ist da“), die kurze Frage nach A und B und das Einrichten aller zwölf Eingänge. Gerufen von menu.js; Texte für die Hilfe holt sich hilfe.js hier.
// Übersetzt wird in core/klein-pad.js. Hier stehen die Knopfnamen ausnahmsweise fest, weil sie auf dem Gerät so stehen. Aussehen in pad-karte.css.
import './pad-karte.css';
import { anleitung } from './anleitung.js';

/** Eingänge in der Reihenfolge des Einrichtens: [Name, Aufforderung, wo er sitzt] */
export const EINGAENGE = [
  ['A', 'Drück A', 'Rechts außen von den vier runden.'], ['B', 'Drück B', 'Der untere von den vier runden.'], ['X', 'Drück X', 'Der obere von den vier runden.'], ['Y', 'Drück Y', 'Der linke von den vier runden.'],
  ['L', 'Drück L', 'Oben an der Kante, links.'], ['R', 'Drück R', 'Oben an der Kante, rechts.'], ['Select', 'Drück Select', 'In der Mitte, der linke.'], ['Start', 'Drück Start', 'In der Mitte, der rechte.'],
  ['hoch', 'Steuerkreuz hoch', 'Kurz antippen, dann loslassen.'], ['runter', 'Steuerkreuz runter', 'Kurz antippen, dann loslassen.'], ['links', 'Steuerkreuz links', 'Kurz antippen, dann loslassen.'], ['rechts', 'Steuerkreuz rechts', 'Kurz antippen, dann loslassen.'],
];
const RICHTUNG = ['hoch', 'runter', 'links', 'rechts'], esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const ARM = { hoch: 'M85 87V65Q85 60 90 60H106Q111 60 111 65V87L98 100Z', runter: 'M85 113V135Q85 140 90 140H106Q111 140 111 135V113L98 100Z', links: 'M85 87H63Q58 87 58 92V108Q58 113 63 113H85L98 100Z', rechts: 'M111 87H133Q138 87 138 92V108Q138 113 133 113H111L98 100Z' };
const SPITZE = { hoch: 'M98 66L103 74H93Z', runter: 'M98 134L103 126H93Z', links: 'M64 100L72 95V105Z', rechts: 'M132 100L124 95V105Z' };
/** Körper mit allen Knöpfen, 360 x 190. an: Map oder Objekt Name -> Farbklasse (a rot, b Messing, c grün, d Sand, ruf = blinkt); 'Steuerkreuz' färbt alle vier Arme */
function koerper(an) {
  const f = (k) => (an instanceof Map ? an.get(k) : an?.[k]) ?? '', arm = (k) => f(k) || f('Steuerkreuz'), rund = (k, x, y) => `<g class="kn ${f(k)}"><circle cx="${x}" cy="${y + 2.5}" r="17.500" class="u"/><circle cx="${x}" cy="${y}" r="17"/><text x="${x}" y="${y + 6.500}">${k}</text></g>`, mitte = (k, x) => `<g class="kn klein ${f(k)}"><rect x="${x - 15}" y="123" width="30" height="13" rx="6.500"/><text x="${x}" y="150">${k}</text></g>`;
  return `<g class="kn ober ${f('L')}"><path d="M44 46Q46 2 88 2H118Q126 2 126 11V46Z"/><text x="95" y="17.500">L</text></g><g class="kn ober ${f('R')}"><path d="M316 46Q314 2 272 2H242Q234 2 234 11V46Z"/><text x="265" y="17.500">R</text></g>`
    + `<rect class="schatten" x="14" y="27" width="332" height="156" rx="74"/><rect class="korp" x="14" y="22" width="332" height="156" rx="74"/><path class="glanz" d="M34 78Q48 31 98 29H262Q312 31 326 78Q306 42 260 40H100Q54 42 34 78Z"/><circle class="mulde" cx="98" cy="100" r="48"/>`
    + `<path class="kr-u" d="M85 63H111V89.500H138V115.500H111V142.500H85V115.500H58V89.500H85Z"/>${RICHTUNG.map((k) => `<g class="kn arm ${arm(k)}"><path d="${ARM[k]}"/><path class="sp" d="${SPITZE[k]}"/></g>`).join('')}<circle class="kr-m" cx="98" cy="100" r="7"/>`
    + rund('X', 262, 66) + rund('Y', 228, 100) + rund('A', 296, 100) + rund('B', 262, 134) + mitte('Select', 160) + mitte('Start', 200);
}
export const zeichnung = (an = {}, cls = '') => `<svg class="pz ${cls}" viewBox="8 -2 344 190" aria-hidden="true">${koerper(an)}</svg>`;
/** Steuerkreuz als kleines Zeichen für Tastenkappen, die gemeinten Arme hell. pfeile: „←→“, leer = alle */
export const kreuzZeichen = (pfeile = '') => { const P = { '↑': 'hoch', '↓': 'runter', '←': 'links', '→': 'rechts' }, z = [...pfeile].map((c) => P[c]).filter(Boolean); return `<svg class="kreuzz" viewBox="56 58 84 84" aria-hidden="true">${RICHTUNG.map((k) => `<path class="${!z.length || z.includes(k) ? 'an' : ''}" d="${ARM[k]}"/>`).join('')}</svg>`; };

/** Was die Knöpfe tun: [Knopf, Farbe, kurzer Text an der Zeichnung, zweite Zeile] */
export const TUT = {
  fahren: [['Steuerkreuz', 'a', 'Lenken'], ['A', 'a', 'Gas'], ['B', 'a', 'Bremse, rückwärts'], ['L', 'b', 'Schneller'], ['R', 'b', 'Enge Kurve'], ['X', 'c', 'Absteigen'], ['Y', 'c', 'Hupe', 'halten: Pistole'], ['Select', 'd', 'Karte', 'halten: Handy'], ['Start', 'd', 'Pause']],
  flug: [['Steuerkreuz', 'a', 'Kurve'], ['A', 'a', 'Gas, vorwärts'], ['B', 'a', 'Weniger, zurück'], ['L', 'b', 'Runter'], ['R', 'b', 'Hoch'], ['X', 'c', 'Aussteigen']],
  fuss: [['Steuerkreuz', 'a', 'Laufen'], ['A', 'c', 'Reden, mitspielen', 'sonst springen'], ['B', 'b', 'Halten: rennen'], ['L', 'd', 'Umsehen links'], ['R', 'd', 'Umsehen rechts'], ['X', 'c', 'Aufsteigen, klauen', 'sonst Schwalbe rufen'], ['Y', 'b', 'Treten, werfen', 'halten: Pistole'], ['Select', 'd', 'Karte', 'halten: Handy'], ['Start', 'd', 'Pause']],
};
/** Steuerungsblatt je Lage: [[Knöpfe], Farbe, Text]. „Y halten“ und „Select + ↑“ stehen als Ganzes auf der Kappe */
const IMMER = [[['Select'], 'd', 'Karte'], [['Select halten'], 'd', 'Handy'], [['Start'], 'd', 'Pause']], ROLLT = [[['Steuerkreuz ←→'], 'a', 'Lenken'], [['A'], 'a', 'Gas'], [['B'], 'a', 'Bremsen, dann rückwärts']];
export const BLATT = {
  fuss: [[['Steuerkreuz'], 'a', 'Laufen'], [['B halten'], 'b', 'Rennen'], [['A'], 'c', 'Reden, benutzen, mitspielen. Sonst springen'], [['X'], 'c', 'Aufsteigen, einsteigen, Auto klauen'], [['X'], 'c', 'Nichts in der Nähe: Schwalbe rufen'], [['Y'], 'b', 'Treten, werfen'], [['Y halten'], 'b', 'Pistole ziehen, wegstecken'], [['L', 'R'], 'd', 'Umsehen'], ...IMMER, [['Select + ↑'], 'd', 'Auftrag']],
  schwalbe: [...ROLLT, [['R'], 'b', 'Kurve: Drift'], [['L'], 'b', 'Klein machen: schneller'], [['Steuerkreuz ↓'], 'b', 'Vorderrad hoch'], [['X'], 'c', 'Absteigen, bremst von allein'], [['Y'], 'c', 'Hupe, mit Pistole schießen'], [['Y halten', 'Select + Y'], 'b', 'Pistole ziehen, wegstecken'], ...IMMER, [['Select + ↓'], 'd', 'Licht'], [['Select + ←'], 'd', 'Andere Waffe, halten: Rad'], [['Select + →'], 'd', 'Kamera wechseln']],
  boot: [[['Steuerkreuz ←→'], 'a', 'Ruder'], [['A'], 'a', 'Schub. Beim Rudern: ziehen'], [['B'], 'a', 'Zurück. Bremsen gibt es nicht'], [['L'], 'b', 'Mehr Kraft'], [['R'], 'b', 'Haken schlagen, Jetski: hüpfen'], [['X'], 'c', 'Von Bord, möglichst am Ufer'], [['Y'], 'c', 'Schiffshorn'], ...IMMER, [['Select + →'], 'd', 'Kamera wechseln']],
  flug: [[['Steuerkreuz ←→'], 'a', 'Kurve fliegen'], [['A'], 'a', 'Mehr Gas'], [['B'], 'a', 'Weniger Gas'], [['R'], 'b', 'Hoch'], [['L'], 'b', 'Runter'], [['Y'], 'c', 'Rauch an, Hubschrauber: Haken'], [['X'], 'c', 'Aussteigen. Schirm nicht vergessen'], ...IMMER, [['Select + →'], 'd', 'Kamera wechseln']],
}; BLATT.auto = BLATT.schwalbe.filter((z) => z[2] !== 'Vorderrad hoch' && !z[2].startsWith('Pistole')).map((z) => z[2].startsWith('Hupe') ? [z[0], z[1], 'Hupe'] : z[2].startsWith('Andere Waffe') ? [z[0], z[1], 'Radio'] : z[2].startsWith('Kurve') ? [z[0], z[1], 'Drift, Handbremse'] : z[2].startsWith('Klein') ? [z[0], z[1], 'Schneller'] : z[2].startsWith('Abst') ? [z[0], z[1], 'Aussteigen, bremst von allein'] : z);
/** Kappe mit Knopfnamen; das Steuerkreuz als Zeichen */
export const padKappe = (k, f = '') => { const [a, ...b] = String(k).split(' '); return `<kbd class="${f}">${a === 'Steuerkreuz' ? kreuzZeichen(b[0]) : esc(k)}</kbd>`; };
export const blattFarben = (r) => { const m = new Map(); for (const [K, f] of BLATT[r]) for (const k of K) { const q = k.split(' ')[0]; if (!m.has(q) && (q !== 'Select' || !k.includes('+'))) m.set(q, f); } return m; };

const farben = (l) => new Map(l.map(([k, f]) => [k, f]));
/** Linie vom Knopf zur Beschriftung: [Weg, Text x, y, Ausrichtung] im Bild 760 x 300, der Körper steht bei 200, 56 */
const ORT = {
  L: ['M256 68H190', 182, 68, 'end'], Steuerkreuz: ['M256 156H190', 182, 156, 'end'], Select: ['M360 193V262H350', 342, 262, 'end'], Start: ['M400 178V44', 400, 26, 'middle'],
  R: ['M504 68H570', 578, 68, 'start'], X: ['M480 122H498L526 106H570', 578, 106, 'start'], A: ['M514 156H570', 578, 156, 'start'], B: ['M480 190H498L526 206H570', 578, 206, 'start'], Y: ['M428 175V262H438', 446, 262, 'start'],
};
/** Zeichnung mit Beschriftung ringsum. lage: 'fahren' | 'fuss' */
export function beschriftet(lage) {
  const L = TUT[lage]; return `<svg class="pz schild" viewBox="4 4 752 288" role="img" aria-label="${esc(L.map(([k, , a, b]) => `${k}: ${a}${b ? ', ' + b : ''}`).join('. '))}"><g transform="translate(200 56)">${koerper(farben(L))}</g>${L.map(([k, f, a, b]) => { const [d, x, y, an] = ORT[k]; return `<path class="linie" d="${d}"/><circle class="punkt" cx="${d.match(/M([\d.]+)/)[1]}" cy="${d.match(/M[\d.]+ ([\d.]+)/)[1]}" r="3.500"/><text class="was ${f}" text-anchor="${an}" x="${x}" y="${y + (b ? 0 : 7)}">${esc(a)}</text>${b ? `<text class="zus" text-anchor="${an}" x="${x}" y="${y + 20}">${esc(b)}</text>` : ''}`; }).join('')}</svg>`;
}

const LAGEN = { fahren: 'Beim Fahren', flug: 'Beim Fliegen', fuss: 'Zu Fuß', menue: 'Im Menü', spiel: 'In diesem Spiel' }, MENUE = [['Steuerkreuz', 'a', 'Wählen'], ['A', 'c', 'Bestätigen'], ['B', 'b', 'Zurück'], ['L', 'd', 'Reiter davor'], ['R', 'd', 'Reiter danach']];
const zeile = (k, s) => `<li><span>${k}</span>${esc(s)}</li>`;
const fingerDa = () => matchMedia('(pointer: coarse)').matches;

// main.js hält beim Trennen selbst an und meldet „Gamepad ist weg“. Beim kleinen sagt das unsere Karte. Dafür müssen wir vor main.js dran sein: am Fenster zählt die Reihenfolge des Anmeldens, also schon beim Laden
let getrennt = null; globalThis.addEventListener?.('gamepaddisconnected', (x) => getrennt?.(x));

export class PadKarte {
  constructor(ctx, menu) {
    Object.assign(this, { ctx, menu, id: null, klein: false, fragt: null, tok: 0 });
    const e = this.e = document.createElement('div'); e.className = 'pk'; e.setAttribute('role', 'status'); const v = this.v = document.createElement('div'); v.className = 'pk-voll'; v.hidden = true; document.body.append(e, v);
    ctx.input.onPad?.((x) => setTimeout(() => this._pad(x), 0)); /* kommt mitten aus input.update */ addEventListener('keydown', (x) => this._taste(x), true);
    getrennt = (x) => { if (this.klein && (!x.gamepad || x.gamepad.id === this.id)) this._pad({ art: 'weg' }); };
    v.addEventListener('click', (x) => { const b = x.target.closest('[data-p]'); if (b) this.los?.({ tu: b.dataset.p }); else if (x.target === v && this.fragt === 'ab') this.los?.({ tu: 'ende' }); });
  }
  get offen() { return !!this.fragt; }
  _pad({ art, klein, id, sicher }) {
    if (art === 'weg') { const eben = this.klein && (this.ctx.input.lastDevice === 'gamepad' || this.fragt || this.e.classList.contains('an')); this.klein = false; this.los?.({ tu: 'weg' }); clearTimeout(this.ft); if (eben) { this.ctx.input.lastDevice = 'keyboard'; /* damit main.js nicht noch einmal meldet */ setTimeout(() => this._weg(), 0); /* erst räumt sich ein offenes Blatt weg */ } return; }
    clearTimeout(this.ft); this.klein = !!klein; this.id = id; if (!klein) { this.los?.({ tu: 'weg' }); return this._zu(); } /* hat doch Sticks */ if (sicher !== false) return this.karte(); this.ft = setTimeout(() => this._frage(id), 900); // ein großer verrät sich in der Zeit meist schon mit einem Stick
  }
  _weg() { const { ctx, menu } = this; ctx.input.lastDevice = 'keyboard'; if (menu.open) { menu.root.dataset.pad = ''; menu._fuss(); } else if (ctx.booted && ctx.playing && !ctx.paused) menu.pause(); this._zeig(`<div class="pk-t"><b>Controller ist weg.</b><p>Weiter mit ${fingerDa() ? 'den Fingern' : 'der Tastatur'}.</p></div>`, 6000, 'weg'); }
  /** Lage, in der man gerade ist, für die Karte */
  _lage() { const { ctx, menu } = this; if (!menu.open && document.querySelector('.mg-card')) return 'start'; if (menu.open && /^(steuerung|einstellungen)$/.test(menu.screen)) return 'blatt'; if (ctx.map?.isOpen) return 'plan'; /* der Stadtplan nennt seine Knöpfe unten, rechts steht die Zeichenerklärung */ return menu.open || !ctx.playing || ctx.ui?.isOpen?.() ? 'menue' : ctx.minigames?.active ? 'spiel' : ctx.player?.vehicle ? /^(plane|heli)$/.test(ctx.player.vehicle.kind) ? 'flug' : 'fahren' : 'fuss'; }
  /** kurze Karte: hält nichts an, geht von allein */
  karte(titel = 'Controller ist da', ms = 7500) {
    let l = this._lage(), h; const da = l, bis = performance.now() + ms, mit = () => { const j = this._lage(); if (/start|blatt|plan/.test(j)) this._zu(); else if (j !== da) this.karte(titel, Math.max(2500, bis - performance.now())); }; // aufgestiegen, Pause: Karte zieht mit
    if (/start|blatt|plan/.test(l)) return this._zeig(`<div class="pk-t"><b>${titel}</b><p>Welcher Knopf was macht, steht ${l === 'plan' ? 'unten' : 'auf dem Blatt'}.</p></div>`, 4000, ''); // nur kurz am Rand, sonst liegt sie auf den Erklärungen
    if (l === 'spiel') { const z = anleitung(this.ctx, this.ctx.minigames.active.spec).slice(0, 5); if (z.length) h = zeichnung() + `<ul class="weit">${z.map((x) => zeile(`<kbd>${esc(x.k)}</kbd>`, x.s)).join('')}</ul>`; else l = 'fuss'; }
    if (!h) { const L = l === 'menue' ? MENUE : TUT[l], faehrt = l === 'fahren' || l === 'flug'; h = zeichnung(farben(L)) + `<ul>${L.filter(([k]) => !(faehrt ? /^(Select|Start|Y)$/ : /^(Select|Start|R)$/).test(k)).map(([k, f, a]) => zeile(padKappe(k, f) + (k === 'L' && !faehrt ? padKappe('R', f) : ''), k === 'L' && !faehrt ? l === 'menue' ? 'Blättern' : 'Umsehen' : a)).join('')}</ul>`; }
    this._zeig(`<div class="pk-t"><b>${titel}</b><p>${LAGEN[l]}${l === 'menue' ? '' : '. Mehr steht in der Pause.'}</p></div>${h}`, ms, '', mit);
  }
  _zeig(html, ms, cls, mit) { const { e } = this; e.className = 'pk ' + cls; e.innerHTML = `<div class="pk-z">${html}</div>`; this._platz(); void e.offsetWidth; e.classList.add('an'); clearInterval(this.ki); this.ki = setInterval(() => { this._platz(); mit?.(); }, 250); clearTimeout(this.kt); this.kt = setTimeout(() => this._zu(), ms); }
  /** rechts in der Mitte, aber unter den Meldungen und nie auf dem Untertitel (auf dem Handy wird es eng) */
  _platz() {
    const { e } = this, { width: b, height: h } = e.getBoundingClientRect(), H = innerHeight; let oben = 8, unten = H - 8; if (!this.menu.open) for (const q of document.querySelectorAll('.els-toast:not(.raus), .els-ut:not([hidden])')) { const k = q.getBoundingClientRect(); if (!k.width || k.right < innerWidth - b - 40) continue; if (q.matches('.els-ut')) unten = Math.min(unten, k.top - 20); else oben = Math.max(oben, k.bottom + 8); }
    const l = this._lage(), y = l === 'start' ? 8 : l === 'blatt' || l === 'plan' ? H - 8 - h : Math.min(Math.max((H - h) / 2, oben), unten - h); e.style.top = (y + h / 2) / H * 100 + '%'; e.classList.toggle('eng', y < 0);
  }
  _zu() { clearInterval(this.ki); clearTimeout(this.kt); this.e.classList.remove('an'); }

  // --- Fragen und Einrichten: großes Blatt mit Zeichnung, die Welt steht so lange ---
  _auf(art) { const { ctx, menu } = this; this.fragt = art; this._zu(); this.halt = ctx.playing && !ctx.paused && !menu.open; this.fest = this.halt && ctx.input.warFest?.(); if (this.halt) ctx.pause(true); ctx.input.unlock?.(); this.davor = document.activeElement; this.v.hidden = false; document.documentElement.classList.add('pk-auf'); }
  _ende() { const { ctx } = this, I = ctx.input; if (!this.fragt) return; this.fragt = null; this.tok++; this.los = null; I.kleinpad?.abbruch?.(); I.frisch?.(); this.menu.padAlt = null; this.v.hidden = true; this.v.innerHTML = ''; document.documentElement.classList.remove('pk-auf'); this.davor?.focus?.({ preventScroll: true }); if (this.halt) { ctx.pause(false); if (this.fest && !ctx.touch?.on) I.lock?.(); } this.halt = false; }
  /** wartet auf den nächsten Knopf am Controller oder eine Schaltfläche: { roh } oder { tu } */
  _warte(ohne) { const tok = ++this.tok, K = this.ctx.input.kleinpad; return new Promise((ok) => { const fertig = this.los = (x) => { if (tok !== this.tok) return; this.tok++; this.los = null; if (x.tu) K?.abbruch?.(); ok(x); }; if (!ohne) Promise.resolve(K?.lerne?.() ?? new Promise(() => {})).then((roh) => { if (roh != null) fertig({ roh }); }, () => {}); }); }
  _male({ titel, satz, an, knoepfe, punkte, rot }) {
    const f = document.activeElement?.dataset?.p; this.v.innerHTML = `<div class="pk-b" role="dialog" aria-label="${esc(titel)}"><h3>${esc(titel)}</h3><p class="${rot ? 'rot' : ''}">${esc(satz)}</p>${zeichnung(an, 'gross')}${punkte ? `<div class="pk-p">${punkte}</div>` : ''}<div class="pk-k">${knoepfe.map(([a, s, cls = '']) => `<button type="button" data-p="${a}" class="${cls}">${s}</button>`).join('')}</div></div>`; if (f) this.v.querySelector(`[data-p="${f}"]`)?.focus();
  }
  /** einmal je Gerät, wenn nicht feststeht, welcher Knopf A und welcher B ist */
  _frage(id) {
    clearTimeout(this.ft); const { ctx, menu } = this; if (!this.klein || this.id !== id || this.fragt) return; if (!ctx.booted || menu.busy || !(menu.open || menu._darfPause(true))) { this.ft = setTimeout(() => this._frage(id), 700); return; } // im Film, im Gespräch und beim 3-2-1 warten wir
    this._ab(id);
  }
  async _ab(id) {
    if (this.fragt || !this.klein) return; const K = this.ctx.input.kleinpad, gleich = (a, b) => [b].flat().includes(a); if (!K?.lerne) return; this._auf('ab'); const B = K.belegung?.(id) ?? {}, r = []; let mal = 0, hin = '';
    while (r.length < 2) {
      const i = r.length, x = await (this._male({ titel: i ? 'Und jetzt B (unten)' : 'Drück A (rechts)', satz: hin || (i ? 'Dann weiß das Spiel Bescheid.' : 'Der Controller ist da. Zwei Knöpfe, dann sitzt alles.'), rot: !!hin, an: { [i ? 'B' : 'A']: 'ruf' }, knoepfe: [['ende', 'Überspringen']] }), this._warte()); if (x.tu) return this._ende();
      if (i && gleich(x.roh, r[0])) { hin = 'Das war noch mal A. B sitzt ganz unten.'; continue; } if (B.A != null && !gleich(x.roh, B.A) && !gleich(x.roh, B.B) && mal++ < 2) { hin = `Das war ein anderer. ${i ? 'B ist der untere' : 'A ist der rechte'} der vier runden.`; continue; } hin = ''; r.push(x.roh);
    }
    if (B.A == null || gleich(r[0], B.A) && gleich(r[1], B.B)) K.setze(id, {}); else if (gleich(r[0], B.B) && gleich(r[1], B.A)) K.tausche(id); else { this._ende(); return this.einrichten(); } this._ende(); this.karte('Passt');
  }
  /** alle zwölf Eingänge der Reihe nach. Aus der Hilfe gerufen (menu.js) */
  async einrichten() {
    if (this.fragt) return; const I = this.ctx.input; this._auf('neu');
    while (!I.gamepad) { this._male({ titel: 'Noch kein Controller da', satz: 'Verbinde ihn und drück einen Knopf. Dann geht es los.', an: {}, knoepfe: [['ende', 'Abbrechen']] }); const x = await Promise.race([this._warte(true), new Promise((ok) => { const u = setInterval(() => { if (I.gamepad || !this.fragt) { clearInterval(u); ok({}); } }, 200); })]); if (x.tu || !this.fragt) return this._ende(); }
    const K = I.kleinpad, { id } = I.gamepad, neu = {}; if (!K?.lerne) return this._ende(); let i = 0, hin = '';
    while (i < EINGAENGE.length) {
      const [k, titel, satz] = EINGAENGE[i], an = { [k]: 'ruf' }; for (const q of Object.keys(neu)) if (q !== k) an[q] = 'c';
      this._male({ titel, satz: hin || satz, rot: !!hin, an, punkte: EINGAENGE.map(([q], j) => `<i class="${j === i ? 'jetzt' : neu[q] ? 'da' : ''}"></i>`).join(''), knoepfe: [['zurueck', 'Zurück', i ? '' : 'aus'], ['weiter', 'Überspringen'], ['tausch', 'A und B tauschen'], ['ende', 'Abbrechen']] });
      const x = await this._warte(); hin = ''; if (x.tu === 'ende' || x.tu === 'weg') return this._ende(); if (x.tu === 'tausch') { K.tausche(id); this._ende(); return this.karte('A und B getauscht'); } if (x.tu === 'zurueck') { if (i) delete neu[EINGAENGE[--i][0]]; continue; } if (x.tu) { delete neu[k]; i++; continue; }
      const s = JSON.stringify(x.roh), schon = EINGAENGE.find(([q]) => q !== k && neu[q] != null && JSON.stringify(neu[q]) === s)?.[0]; if (schon) { hin = `Das war schon ${RICHTUNG.includes(schon) ? 'das Steuerkreuz ' + schon : schon}. Noch mal.`; continue; } neu[k] = x.roh; i++;
    }
    if (Object.keys(neu).length) { K.setze(id, neu); } this._ende(); this.karte(Object.keys(neu).length ? 'Sitzt alles' : 'Alles wie vorher');
  }
  tausche() { const { gamepad: g, kleinpad: K } = this.ctx.input; if (!g || !K) return this.einrichten(); K.tausche(g.id); this.karte('A und B getauscht'); }
  _taste(e) {
    if (!this.fragt || e.metaKey || e.ctrlKey) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; const L = [...this.v.querySelectorAll('button:not(.aus)')], i = L.indexOf(document.activeElement);
    if (e.code === 'Escape') this.los?.({ tu: 'ende' }); else if (/^(Enter|NumpadEnter|Space)$/.test(e.code)) (L[i] ?? L.find((b) => b.dataset.p === 'weiter') ?? L[0])?.click(); else if (/^(Tab|Arrow)/.test(e.code)) L[(i + (e.shiftKey || /Left|Up/.test(e.code) ? -1 : 1) + L.length * 2) % L.length]?.focus();
  }
}
