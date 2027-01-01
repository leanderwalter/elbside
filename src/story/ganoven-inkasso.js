// Inkasso für Manni: Jemand schuldet ihm Geld, man findet ihn, erinnert ihn freundlich oder droht. Er zahlt, rennt weg (einholen bringt Aufschlag) oder ruft Bolle. Wer stattdessen Schweigegeld nimmt, verdient fast genauso gut, solange Manni nichts merkt.
// Phasen: null | 'suchen' | 'rede' | 'flucht'. Spielstand: ganoven.inkasso = so oft abkassiert, je Mal werden die Schulden um 5 % dicker (höchstens 50 %). Ereignis: ganoven:inkasso {geld, art: 'nett'|'drohung'|'flucht'|'schweigen'}
import { SCHULDNER, INKASSO, geld } from './ganoven-daten.js';
import { Auftrag } from './ganoven-auftrag.js';
const { hypot, random, round, max, min } = Math, aus = (l) => l[random() * l.length | 0], NIRGENDS = { x: 0, y: -999, z: 0 }, FASST = 1.7, VORSPRUNG = 2;
export class Inkasso extends Auftrag {
  constructor(sys) {
    super(sys, 'ganoven:inkasso', ['Mannis Schuldner']); const ich = this;
    this.ctx.interact.add({ object3d: { get position() { return ich.p?.pos ?? NIRGENDS; } }, r: 2.6, prio: 1.1, key: 'talk', label: () => ({ de: `${this.wer.name} an die Schulden erinnern` }), enabled: () => this.phase === 'suchen' && !!this.p?.aktiv && !this.ctx.player.vehicle, action: () => this.rede() });
  }
  start() {
    const { ctx } = this, { pos } = ctx.player, { ui } = ctx, o = this._stelle(pos.x, pos.z, 130, 300); if (!o) return void ui.toast({ de: 'Hier schuldet gerade keiner was. Versuch’s in der Stadt.' }, { icon: 'muenze' });
    const w = this.wer = this._wer(SCHULDNER); this.o = o; this.soll = round(w.soll * (1 + min(10, this.s.st.inkasso) * .05)); this.phase = 'suchen';
    ctx.map?.setRoute?.(o.x, o.z, { label: { de: 'Mannis Schuldner' } }); this._marke({ x: o.x, y: ctx.world.height(o.x, o.z) + 2.6, z: o.z, label: { de: w.name }, icon: 'muenze' }); this._aufgabe(`Finde ${w.name} und hol Mannis Geld`);
    ui.toast({ de: `${w.name}, ${w.was}. Dein Anteil: ${geld(this.soll)}.` }, { icon: 'muenze', ms: 7000 });
  }
  ende(pause) { this._geh(this.p); this.p = null; this.phase = null; this.pause = pause; this._marke(null); this._aufgabeWeg(); }
  _sagt(de) { this.p?.sage?.(de, 3.5); this.ctx.ui.subtitle(this.wer.name, { de }, 3400, { voice: false }); }

  /** alle .1 s Spielzeit */
  takt(dt, still) {
    this.pause = max(0, this.pause - dt); if (!this.phase || this.phase === 'rede') return; const { ctx, o, wer: w } = this, { ui, peds, player: P } = ctx, q = P.vehicle?.pos ?? P.pos;
    if (still) { this.ende(20); return void ui.toast({ de: 'Mannis Geld muss warten. Du hast gerade Wichtigeres vor.' }, { icon: 'muenze' }); }
    if (!this.p) { const d = hypot(o.x - q.x, o.z - q.z); if (d > 700) { this.ende(20); ui.toast({ de: 'Zu weit weg. Die Schulden bleiben, du nicht.' }, { icon: 'muenze' }); } else if (d < 95) this.p = this._akteur(w, 5400 + this.alt, o); return; }
    const { p } = this, n = hypot(p.pos.x - q.x, p.pos.z - q.z);
    if (!p.aktiv || n > (this.phase === 'flucht' ? 70 : 700)) { this.ende(90); return void ui.toast({ de: `${w.name} ist weg. Mannis Geld auch.` }, { icon: 'muenze' }); }
    if (this.phase === 'suchen') return; this._marke({ x: p.pos.x, y: p.pos.y + 2.3, z: p.pos.z, label: { de: 'Hinterher!' }, icon: 'muenze' });
    if ((this.vorsprung -= dt) < 0 && !P.vehicle && n < FASST) return this._zahlt(round(this.soll * 1.25), aus(INKASSO.gefasst), 'flucht'); if (!p.luft && p.zustand !== 'liegt' && p.zustand !== 'flug') peds.verhalten.fliehen(p, q.x, q.z); // vom Auto erwischt: erst landen
  }
  async rede() {
    const { ctx, wer: w, p, soll } = this, { ui, player: P } = ctx, waffe = !!ctx.waffe?.an; this.phase = 'rede'; ctx.waffe?.weg?.(); P.lock('inkasso'); p.richte(P.pos.x, P.pos.z); p.spiel('talk');
    const wahl = [['nett', `Manni lässt grüßen. Es geht um ${geld(soll)}.`], ['drohung', waffe ? 'Wär schade um die Kniescheiben. (Du hast noch was in der Hand.)' : 'Wär schade um die Kniescheiben. (Drohen)'], ['schweigen', `Gib mir ${geld(round(soll * .8))}, und ich hab dich nie gesehen.`], ['nichts', 'Schönen Tag noch.']];
    const frag = async (de, L) => L[await ui.dialog({ name: w.name, voice: false, text: { de }, options: L.map(([, x]) => ({ de: x })) })]?.[0];
    try {
      let art = await frag(w.ausrede, wahl); if (art === 'nett') { if (random() < .85 - w.mut * .6) return this._zahlt(round(soll * .7), w.zahlt, 'nett'); art = await frag(w.nein, wahl.slice(1)); }
      if (this.phase !== 'rede') return; // inzwischen abgeräumt (Spielstand gelöscht)
      if (art === 'drohung') return random() < .9 - w.mut * .6 + (waffe ? .2 : 0) ? this._zahlt(soll, w.angst, 'drohung') : this._haut(p);
      if (art === 'schweigen') { this._zahlt(round(soll * .8), aus(INKASSO.schweigt), 'schweigen'); if (random() < .4) this.s.nach(25, () => this._merkt(round(soll * .4))); return; }
      this.ende(60); ui.toast({ de: 'Du lässt es gut sein. Manni sagt, aus dir wird nie was. Nett gemeint.' }, { icon: 'herz' });
    } finally { P.unlock('inkasso'); }
  }
  /** Drohen ging daneben: Er rennt, oder er hat Bolle auf Kurzwahl */
  _haut(p) {
    const { ctx, wer: w } = this, { pos } = ctx.player; this._sagt(w.weg); if (w.tut === 'petzt') { this.ende(150); p.spiel('phone'); if (ctx.traffic?.police?.gemeldet?.('klau', 12)) ctx.ui.toast({ de: 'Da hat jemand Bolle angerufen. Zeit für einen Spaziergang.' }, { icon: 'warnung' }); return; }
    this.phase = 'flucht'; this._aufgabeWeg(); this._aufgabe(`Hol ${w.name} ein, zu Fuß`); this.vorsprung = VORSPRUNG; ctx.peds.verhalten.fliehen(p, pos.x, pos.z); p.hast *= 1.35; // er hat geübt
  }
  _zahlt(n, satz, art) {
    const { ctx } = this, st = this.s.st; if (!this.phase) return; this._sagt(satz); this.ende(art === 'schweigen' ? 240 : 120); ctx.audio?.play?.('cash', { vol: .6 }); st.inkasso++; this.s.verdient(n, 'inkasso');
    ctx.ui.toast({ de: `${geld(n)} ${{ nett: 'eingetrieben, ganz ohne Geschrei', drohung: 'eingetrieben. Manni ist stolz', flucht: 'eingetrieben, mit Aufschlag fürs Rennen', schweigen: 'Schweigegeld. Manni darf das nie erfahren' }[art]}.` }, { icon: 'muenze' }); ctx.bus.emit('ganoven:inkasso', { geld: n, art });
  }
  _merkt(n) { this.ctx.save.addMoney(-n, 'inkasso'); this.ctx.ui.subtitle('Manni (am Telefon)', { de: aus(INKASSO.merkt) }, 4200, { voice: false }); this.ctx.ui.toast({ de: `Manni hat’s erfahren: −${geld(n)}.` }, { icon: 'warnung' }); }
  /** Zeile in der Handy-App */
  zeile() { return this.phase ? ['Läuft gerade', `${this.wer.name} schuldet Manni Geld. Antippen bricht ab.`] : this.pause > 0 ? ['Schulden eintreiben', `Erst mal unauffällig sein. Noch ${Math.ceil(this.pause / 60)} min.`] : ['Schulden eintreiben', 'Manni kennt Leute, die ihn nicht mehr kennen wollen. 20 bis 130 €.']; }
}
