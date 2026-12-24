// Edition: dieselbe Stadt im Sommer oder im Winter mit Weihnachtsmarkt.
// ctx.edition = { id: 'sommer' | 'weihnachten', winter: bool, saison: bool, setze(id) }, Ereignis 'edition' {id} auf ctx.bus. Umschalten geht im laufenden Spiel, ohne Neuladen.
// Wer entscheidet, von oben nach unten:
//   1. Adresse: ?edition=sommer oder ?edition=weihnachten
//   2. ?test ohne ?edition: immer Sommer, damit Prüfbilder nicht vom Datum abhängen. Wer den Winter prüft, schreibt ?edition=weihnachten dazu.
//   3. 23. November bis 6. Januar: Weihnachten, außer der Spieler hat in genau dieser Saison selbst etwas anderes gewählt
//   4. sonst die letzte Wahl des Spielers, ohne Wahl der Sommer
// Kapitel der Geschichte spielen im Juni: Von story:start bis story:end leiht sich das Spiel den Sommer (leihe/zurueck, wird nicht gemerkt), danach liegt wieder Schnee. Minispiele, Fahrten und Aufträge laufen in der gewählten Edition.
// Steht schon beim Laden des Moduls fest (Ladebild und Vorarbeit der Systeme dürfen importieren: import { edition } from '../core/edition.js').
const IDS = ['sommer', 'weihnachten'], SCHLUESSEL = 'elbside.edition';
const Q = new URLSearchParams(globalThis.location?.search ?? '');
/** Jahr, in dem die Weihnachtszeit begonnen hat, oder 0 außerhalb */
export function saison(d = new Date()) { const m = d.getMonth(), t = d.getDate(); return m === 11 || m === 10 && t >= 23 ? d.getFullYear() : m === 0 && t <= 6 ? d.getFullYear() - 1 : 0; }
/** Wo im Fest wir gerade sind: 'advent' (bis 22.12.), 'vorabend' (23.12., gilt auch außerhalb der Saison), 'heiligabend', 'fest' (25. und 26.12.), 'danach' (bis 6.1.). Für alles, was „morgen ist Heiligabend“ sagt */
export function festtag(d = new Date()) { const t = d.getDate(); if (!saison(d)) return 'vorabend'; if (d.getMonth() !== 11) return d.getMonth() ? 'advent' : 'danach'; return t < 23 ? 'advent' : t < 24 ? 'vorabend' : t < 25 ? 'heiligabend' : t < 27 ? 'fest' : 'danach'; }
/** gemerkt: { id, jahr } (jahr = Saison der Wahl, 0 = außerhalb) */
export function waehle(url, test, gemerkt, d = new Date()) {
  if (IDS.includes(url)) return url; if (test || !globalThis.location) return 'sommer'; /* auch in Prüfskripten ohne Browser */ const s = saison(d), g = IDS.includes(gemerkt?.id) ? gemerkt : null;
  return s ? (g && g.jahr === s ? g.id : 'weihnachten') : g?.id ?? 'sommer';
}
const lies = () => { try { return JSON.parse(localStorage.getItem(SCHLUESSEL)); } catch { return null; } };

export const edition = {
  id: waehle(Q.get('edition'), Q.has('test'), lies()),
  get winter() { return this.id === 'weihnachten'; },
  get saison() { return saison() > 0; },
  /** Edition wechseln. Alle Systeme hören auf 'edition' und räumen selbst auf. -> true, wenn sich etwas geändert hat */
  setze(id) {
    if (!IDS.includes(id)) return false; const neu = id !== this.id; this.id = id; this.eigen = null; this.ctx?.save.set('edition', { id, jahr: saison() });
    if (Q.has('edition')) { Q.set('edition', id); try { history.replaceState(history.state, '', '?' + Q + location.hash); } catch { /* egal: gilt dann nur bis zum Neuladen */ } }
    if (neu) this.ctx?.bus.emit('edition', { id }); return neu;
  },
  eigen: null,
  /** vorübergehend eine andere Edition; zurueck() stellt die gewählte wieder her */
  leihe(id) { if (!IDS.includes(id) || id === this.id) return; this.eigen ??= this.id; this.id = id; this.ctx?.bus.emit('edition', { id }); },
  zurueck() { const id = this.eigen; this.eigen = null; if (id && id !== this.id) { this.id = id; this.ctx?.bus.emit('edition', { id }); } },
  init(ctx) {
    this.ctx = ctx; ctx.bus.on('story:start', () => this.leihe('sommer'));
    ctx.bus.on('story:end', () => setTimeout(() => { if (!ctx.story?.active) this.zurueck(); }, 80)); // folgt gleich das nächste Kapitel, bleibt es Sommer
  },
};
export default edition;
